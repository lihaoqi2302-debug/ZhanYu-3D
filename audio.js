import bank from './soundbank.json'
/* 《斩域》 audio.js —— 全程序化音效 + 程序化背景音乐（Web Audio API，零素材、零外部请求）
 * 公开接口（单例 ZY.Audio）：init / resume / play(name, opts) / setMusic(scene, intensity) / setVolume(kind, v) / duck(seconds)
 * 所有公开方法内部吞掉异常：AudioContext 不可用、节点创建失败或未 init 时静默降级，绝不外抛。 */
(function () {
  'use strict';
  const ZY = (window.ZY = window.ZY || {});
  const AC = window.AudioContext || window.webkitAudioContext;
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const clamp01 = (v) => { v = +v; return v > 0 ? (v > 1 ? 1 : v) : 0; };
  const MASTER_MAX = 0.9, MUSIC_BUS = 0.32, MUSIC_OPEN = 16000, DUCK_FREQ = 450; // 主音量上限 / 音乐总线基准 / 低通全开 / duck 截止频率
  const A = {}, vol = { master: 1, music: 1, sfx: 1 };
  let ctx = null, ready = false, noiseBuf = null, resumeWall = 0;
  let comp = null, master = null, sfxBus = null, musicIn = null, musicLP = null, musicGain = null;
  let hidden = !!(typeof document !== 'undefined' && document.hidden);

  /* ================= 合成基元（音效与音乐共用） =================
   * c = { t: 起始时刻(绝对 ctx 时间), pm: 半音移调倍率, out: 汇入节点, trk: 音乐调度时登记（切场景可立刻停止） }
   * tone 选项 o = { att, flat, rel, lp, q, detune, vib, vibAmt }：默认 att 秒升到 peak，再指数衰减到 0.0001（delay+dur 结束）；
   *   flat 为缓起 → 保持 → 末尾 rel 秒释放（持续音 / 号角 / 长笛）。nz 选项 o = { att, flat, rel }，噪声取自共享白噪声缓冲。 */
  function tone(c, type, f0, f1, delay, dur, peak, o) {
    if (!(peak > 0) || !(dur > 0)) return null;
    o = o || {};
    const t = c.t + delay, end = t + dur, att = Math.max(0.001, Math.min(o.att == null ? 0.004 : o.att, dur * 0.9));
    const a = Math.max(20, f0 * c.pm), b = Math.max(20, (f1 == null ? f0 : f1) * c.pm);
    const os = ctx.createOscillator(), g = ctx.createGain();
    os.type = type; os.frequency.setValueAtTime(a, t);
    if (Math.abs(b - a) > 0.5) os.frequency.exponentialRampToValueAtTime(b, t + dur);
    if (o.detune) os.detune.setValueAtTime(o.detune, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att);
    if (o.flat) { const r = Math.min(o.rel == null ? dur * 0.3 : o.rel, (dur - att) * 0.9); g.gain.setValueAtTime(peak, end - r); }
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    let head = os;
    if (o.lp) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(12000, o.lp * c.pm), t); lp.Q.value = o.q || 0.7; os.connect(lp); head = lp; }
    head.connect(g); g.connect(c.out); os.start(t); os.stop(end + 0.03);
    if (o.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vibAmt || 14; l.connect(lg); lg.connect(os.detune); l.start(t); l.stop(end + 0.03); if (c.trk) mus.voices.push({ n: l, e: end + 0.05 }); }
    if (c.trk) mus.voices.push({ n: os, e: end + 0.05 });
    return os;
  }
  function nz(c, delay, dur, peak, type, f0, f1, q, o) {
    if (!(peak > 0) || !(dur > 0)) return null;
    o = o || {};
    const t = c.t + delay, end = t + dur, att = Math.max(0.001, Math.min(o.att == null ? 0.004 : o.att, dur * 0.9));
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q || 0.8;
    f.frequency.setValueAtTime(Math.min(14000, Math.max(20, f0 * c.pm)), t);
    if (f1 != null && Math.abs(f1 - f0) > 0.5) f.frequency.exponentialRampToValueAtTime(Math.min(14000, Math.max(20, f1 * c.pm)), end);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att);
    if (o.flat) { const r = Math.min(o.rel == null ? dur * 0.3 : o.rel, (dur - att) * 0.9); g.gain.setValueAtTime(peak, end - r); }
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    s.connect(f); f.connect(g); g.connect(c.out); s.start(t, Math.random() * 1.6); s.stop(end + 0.03);
    if (c.trk) mus.voices.push({ n: s, e: end + 0.05 });
    return s;
  }
  // 钟磬音色（基音 + 八度 + 2.76× 非谐泛音）
  function bell(c, f, dl, g, dur) {
    tone(c, 'sine', f, f, dl, dur, g, { att: 0.003 }); tone(c, 'sine', f * 2, f * 2, dl + 0.002, dur * 0.6, g * 0.2, { att: 0.003 });
    tone(c, 'sine', f * 2.76, f * 2.76, dl, dur * 0.42, g * 0.22, { att: 0.003 });
  }
  // 和太鼓（音效用：正弦下滑鼓身 + 低频噪声鼓皮 + 短促鼓边）
  function drum(c, dl, g, f0, dur) {
    const f = f0 || 120;
    tone(c, 'sine', f, f * 0.36, dl, dur || 0.28, g, { att: 0.003 }); tone(c, 'triangle', 185, 82, dl, 0.09, g * 0.32, { att: 0.002 });
    nz(c, dl, 0.11, g * 0.42, 'lowpass', 620, 130, 0.8, { att: 0.002 });
  }

  /* ================= 音效库（36 个；每个音效都是独立节点链，可任意叠加、互不打断） ================= */
  function flesh(c,weight){
    tone(c,'sine',202,44,0,.16+weight*.09,.45,{att:.002});
    nz(c,0,.044,.42,'bandpass',5400,960,.83,{att:.001});
    nz(c,.006,.17,.46,'lowpass',2160,150,.96,{att:.003});
    for(let i=0;i<6+weight*3;i++){
      const d=.011+i*.012+Math.random()*.006,f=650+Math.random()*1500;
      nz(c,d,.021+Math.random()*.041,.18,'bandpass',f,f*.21,2.1,{att:.002});
      tone(c,'triangle',f*.39,96,d,.032,.056,{att:.002});
    }
    if(weight)tone(c,'sine',98,32,.043,.31,.36,{att:.007});
    if(weight===2){
      nz(c,.11,.32,.33,'bandpass',3100,280,1.3,{att:.009});
      tone(c,'sine',162,39,.126,.44,.39,{att:.002});
      tone(c,'sine',1220,1140,.139,.63,.048,{att:.003});
    }
  }
  const SFX = {
    redTell(c) {
      tone(c,'triangle',245,91,0,.36,.39,{att:.012});
      tone(c,'sine',492,205,.035,.28,.15,{att:.015});
      nz(c,0,.34,.34,'bandpass',480,2300,1.8,{att:.036});
      tone(c,'triangle',327,144,.145,.19,.24,{att:.005});
    },
    guardPing(c) {
      tone(c,'triangle',566,370,0,.088,.21,{att:.001});
      nz(c,0,.078,.25,'bandpass',3140,980,1.65,{att:.002});
      tone(c,'sine',1786,1612,.006,.13,.088,{att:.002});
    },
    edge(c) {
      tone(c,'sine',1640,1480,0,.106,.12,{att:.001});
      tone(c,'sine',2460,2200,.005,.086,.064,{att:.002});
    },
    pulse(c) {
      tone(c,'triangle',153,55,0,.125,.28,{att:.002});
      nz(c,0,.064,.18,'lowpass',1780,480,1.1,{att:.003});
    },
    slice(c){flesh(c,0)},chop(c){flesh(c,1)},execute(c){flesh(c,2)},
    ui(c) { // 界面按钮：木鱼轻点
      tone(c, 'triangle', 820, 520, 0, 0.085, 0.26, { att: 0.002 }); tone(c, 'sine', 1240, 980, 0, 0.045, 0.12, { att: 0.002 });
      nz(c, 0, 0.028, 0.1, 'bandpass', 2600, 1900, 2.2, { att: 0.002 });
    },
    confirm(c) { // 确认：上扬双音 D5 → A5
      tone(c, 'triangle', 587.33, 587.33, 0, 0.16, 0.26, { att: 0.003, lp: 3200 }); tone(c, 'sine', 1174.66, 1174.66, 0, 0.12, 0.07, { att: 0.003 });
      tone(c, 'triangle', 880, 880, 0.085, 0.32, 0.28, { att: 0.003, lp: 3600 }); tone(c, 'sine', 1760, 1760, 0.085, 0.22, 0.07, { att: 0.003 });
    },
    uiBack(c) { // 返回：下行双音 A4 → D4
      tone(c, 'triangle', 440, 440, 0, 0.13, 0.22, { att: 0.004, lp: 2000 }); tone(c, 'triangle', 293.66, 293.66, 0.075, 0.24, 0.22, { att: 0.004, lp: 1500 });
    },
    whiff(c) { // 玩家挥空：带通噪声快速上扫 + 回扫 + 细微刀啸
      nz(c, 0, 0.17, 0.62, 'bandpass', 500, 3600, 1.25, { att: 0.025 }); nz(c, 0.06, 0.13, 0.34, 'bandpass', 3200, 900, 1.15, { att: 0.012 });
      tone(c, 'sine', 2600, 4200, 0.01, 0.09, 0.07, { att: 0.02 });
    },
    whiffEnemy(c) { // 敌人挥空：更低沉、更慢
      nz(c, 0, 0.2, 0.62, 'bandpass', 240, 1500, 1.1, { att: 0.03 }); nz(c, 0.05, 0.17, 0.3, 'lowpass', 1100, 320, 0.9, { att: 0.02 });
    },
    telegraph(c) { // 敌人出招预警「出鞘」：明亮金属上滑泛音 + 高频噪声（弹反 / 闪避的核心听觉提示）
      nz(c, 0, 0.02, 0.12, 'highpass', 5000, 6500, 0.7, { att: 0.002 }); tone(c, 'triangle', 1480, 3720, 0, 0.26, 0.55, { att: 0.008 });
      tone(c, 'sine', 2960, 6300, 0.015, 0.22, 0.28, { att: 0.008 }); tone(c, 'sine', 4440, 8800, 0.03, 0.15, 0.1, { att: 0.01 });
      nz(c, 0, 0.22, 0.13, 'bandpass', 2300, 7200, 2.2, { att: 0.03 }); nz(c, 0.1, 0.16, 0.07, 'highpass', 5200, 6000, 0.7, { att: 0.02 });
    },
    chargeReady(c) { // 太刀蓄力完成：清亮钟磬
      bell(c, 1174.66, 0, 0.24, 0.7); tone(c, 'sine', 1760, 1760, 0.012, 0.42, 0.1, { att: 0.003 });
      tone(c, 'triangle', 587.33, 587.33, 0, 0.3, 0.1, { att: 0.004, lp: 1800 });
    },
    dodge(c) { // 闪避：短促风声
      nz(c, 0, 0.15, 0.4, 'bandpass', 700, 3400, 1.05, { att: 0.02 }); nz(c, 0.01, 0.1, 0.15, 'highpass', 3000, 4500, 0.7, { att: 0.015 });
    },
    jump(c) { // 跳跃：轻推气声
      nz(c, 0, 0.13, 0.36, 'bandpass', 300, 900, 0.85, { att: 0.025 }); tone(c, 'sine', 230, 340, 0, 0.09, 0.1, { att: 0.015 });
    },
    land(c) { // 落地：闷响
      tone(c, 'sine', 135, 52, 0, 0.17, 0.36, { att: 0.003 }); nz(c, 0, 0.12, 0.22, 'lowpass', 420, 130, 0.8, { att: 0.003 });
      nz(c, 0, 0.02, 0.07, 'bandpass', 1200, 800, 1.5, { att: 0.002 });
    },
    bounce(c) { // 弹跳板：弹性上滑音（带弹簧颤音）
      tone(c, 'triangle', 190, 640, 0, 0.3, 0.3, { att: 0.006, lp: 2600, vib: 17, vibAmt: 50 }); tone(c, 'sine', 380, 1280, 0.01, 0.24, 0.11, { att: 0.006 });
      nz(c, 0, 0.05, 0.1, 'bandpass', 900, 2200, 1.5, { att: 0.004 });
    },
    hit(c) { // 命中击杀：低频冲击 + 金属泛音
      tone(c, 'sine', 150, 42, 0, 0.24, 0.44, { att: 0.003 }); nz(c, 0, 0.13, 0.24, 'lowpass', 2400, 220, 0.9, { att: 0.002 });
      tone(c, 'triangle', 1700, 980, 0, 0.1, 0.11, { att: 0.002 }); tone(c, 'sine', 2380, 2280, 0.005, 0.26, 0.075, { att: 0.002 });
      tone(c, 'sine', 3310, 3140, 0.01, 0.18, 0.055, { att: 0.002 });
    },
    superHit(c) { // 斩返 / 处决击杀：更重更长，带 D 小三和弦高潮
      tone(c, 'sine', 175, 36, 0, 0.7, 0.46, { att: 0.004 }); nz(c, 0, 0.26, 0.26, 'lowpass', 3600, 160, 0.9, { att: 0.003 });
      nz(c, 0, 0.2, 0.16, 'bandpass', 1300, 280, 1.2, { att: 0.01 });
      [146.83, 220, 293.66, 349.23, 440, 587.33].forEach((f, i) => tone(c, 'sawtooth', f, f, 0.035 + i * 0.012, 1.15 - i * 0.06, 0.065, { att: 0.02, lp: 1700 + i * 260, detune: i % 2 ? 7 : -6 })); // 高潮和弦：逐音错开起音
      tone(c, 'sine', 1174.66, 1174.66, 0.06, 0.8, 0.07, { att: 0.01 }); tone(c, 'sine', 1760, 1760, 0.09, 0.6, 0.045, { att: 0.01 });
      nz(c, 0.05, 0.7, 0.045, 'highpass', 4200, 5200, 0.7, { att: 0.12 });
    },
    double(c) { // 双斩：双音叠加斩击 + 低沉锣
      nz(c, 0, 0.13, 0.27, 'bandpass', 1100, 5200, 1.8, { att: 0.012 }); tone(c, 'sine', 1900, 2950, 0, 0.09, 0.1, { att: 0.006 });
      nz(c, 0.075, 0.13, 0.24, 'bandpass', 1500, 6400, 1.8, { att: 0.012 }); tone(c, 'sine', 2350, 3500, 0.075, 0.09, 0.1, { att: 0.006 });
      tone(c, 'sine', 98, 86, 0.02, 1.05, 0.3, { att: 0.008 }); tone(c, 'sine', 146.83, 134, 0.02, 0.9, 0.15, { att: 0.01 });
      tone(c, 'sine', 207.65, 196, 0.03, 0.75, 0.09, { att: 0.01 }); tone(c, 'sine', 311, 290, 0.03, 0.5, 0.045, { att: 0.01 });
    },
    parry(c) { // 弹反成功：清脆响亮的金属 clang（非谐高频泛音 + 高频噪声 + 短促低频）
      tone(c, 'sine', 175, 66, 0, 0.14, 0.34, { att: 0.003 }); nz(c, 0, 0.045, 0.18, 'bandpass', 5200, 3400, 1.1, { att: 0.002 });
      [[2093, 0.2, 0.72], [3136, 0.18, 0.6], [4186, 0.13, 0.48], [5274, 0.085, 0.36], [6272, 0.055, 0.26]].forEach((p, i) => { // [基频, 增益, 衰减]
        tone(c, 'triangle', p[0], p[0] * 0.982, 0, p[2], p[1], { att: 0.002, detune: i * 3 });
      });
      tone(c, 'sine', 1046.5, 1046.5, 0, 0.3, 0.08, { att: 0.003 }); nz(c, 0.01, 0.13, 0.07, 'highpass', 6000, 7200, 0.7, { att: 0.004 });
    },
    perfect(c) { // 完美闪避：反向吸纳的上扬音 + 钟磬
      nz(c, 0, 0.3, 0.16, 'bandpass', 450, 5200, 1.6, { att: 0.25 }); tone(c, 'sine', 293.66, 1174.66, 0, 0.32, 0.18, { att: 0.26 });
      tone(c, 'triangle', 587.33, 2349.3, 0, 0.32, 0.08, { att: 0.26 });
      bell(c, 1174.66, 0.27, 0.24, 0.95); bell(c, 880, 0.27, 0.1, 1.05); bell(c, 1568, 0.36, 0.11, 0.85);
      tone(c, 'sine', 293.66, 293.66, 0.27, 1.05, 0.08, { att: 0.08, flat: 1, rel: 0.55 }); nz(c, 0.27, 0.7, 0.035, 'highpass', 5200, 6400, 0.7, { att: 0.08 });
    },
    death(c) { // 玩家被斩：低沉下坠轰鸣 + 收尾余响
      nz(c, 0, 0.16, 0.2, 'bandpass', 3200, 420, 1.2, { att: 0.006 }); tone(c, 'sine', 330, 30, 0, 1.15, 0.46, { att: 0.01 });
      tone(c, 'sawtooth', 180, 38, 0.02, 1.05, 0.2, { att: 0.02, lp: 520, detune: -8 }); nz(c, 0, 0.85, 0.26, 'lowpass', 2400, 70, 0.9, { att: 0.03 });
      tone(c, 'sine', 65.41, 65.41, 0.4, 1.5, 0.22, { att: 0.06, flat: 1, rel: 0.9 }); tone(c, 'triangle', 98, 92, 0.4, 1.2, 0.11, { att: 0.05 });
    },
    pickup(c) { // 拾取物资：短促悦耳二音 G5 → C6
      tone(c, 'triangle', 783.99, 783.99, 0, 0.14, 0.22, { att: 0.003, lp: 4000 }); tone(c, 'sine', 1567.98, 1567.98, 0, 0.1, 0.06, { att: 0.003 });
      tone(c, 'triangle', 1046.5, 1046.5, 0.06, 0.26, 0.24, { att: 0.003, lp: 4200 }); tone(c, 'sine', 2093, 2093, 0.06, 0.17, 0.06, { att: 0.003 });
    },
    pickupWeapon(c) { // 拾取 / 换武器：金属摩擦 + 清音
      nz(c, 0, 0.2, 0.16, 'bandpass', 1500, 4400, 3.2, { att: 0.05 }); tone(c, 'triangle', 2100, 3000, 0, 0.15, 0.08, { att: 0.02 });
      bell(c, 880, 0.13, 0.2, 0.55); tone(c, 'triangle', 1318.5, 1318.5, 0.19, 0.32, 0.12, { att: 0.004, lp: 3600 });
    },
    crate(c) { // 木箱碎裂
      tone(c, 'sine', 145, 68, 0, 0.13, 0.28, { att: 0.003 }); nz(c, 0, 0.1, 0.2, 'bandpass', 950, 420, 1.2, { att: 0.003 });
      tone(c, 'triangle', 260, 150, 0.03, 0.08, 0.18, { att: 0.003 }); nz(c, 0.055, 0.09, 0.15, 'bandpass', 1500, 620, 1.5, { att: 0.003 });
      tone(c, 'triangle', 195, 120, 0.09, 0.085, 0.13, { att: 0.003 }); nz(c, 0.11, 0.15, 0.11, 'lowpass', 1900, 300, 0.9, { att: 0.004 });
    },
    break(c) { // 掩体 / 平台斩断碎裂：更沉、碎片更多
      tone(c, 'sine', 125, 44, 0, 0.24, 0.38, { att: 0.003 }); nz(c, 0, 0.24, 0.27, 'lowpass', 2800, 240, 0.9, { att: 0.004 });
      tone(c, 'triangle', 205, 108, 0.05, 0.1, 0.15, { att: 0.003 }); nz(c, 0.07, 0.13, 0.15, 'bandpass', 1800, 680, 1.4, { att: 0.004 });
      nz(c, 0.16, 0.17, 0.11, 'bandpass', 1100, 420, 1.2, { att: 0.006 }); tone(c, 'sine', 92, 50, 0.13, 0.22, 0.18, { att: 0.004 });
    },
    crash(c) { // 枪刃撞墙：闷响
      tone(c, 'sine', 112, 46, 0, 0.26, 0.4, { att: 0.002 }); nz(c, 0, 0.19, 0.28, 'lowpass', 1200, 170, 0.9, { att: 0.002 });
      tone(c, 'triangle', 430, 290, 0, 0.1, 0.14, { att: 0.002, lp: 900 }); nz(c, 0, 0.03, 0.11, 'bandpass', 2200, 1400, 1.4, { att: 0.002 });
    },
    sub(c) { // 替身符触发：木头断裂 + 轻铃
      tone(c, 'triangle', 540, 180, 0, 0.09, 0.25, { att: 0.002 }); nz(c, 0, 0.075, 0.2, 'bandpass', 1600, 700, 1.5, { att: 0.002 });
      tone(c, 'sine', 130, 68, 0.015, 0.12, 0.18, { att: 0.003 }); bell(c, 1318.5, 0.08, 0.16, 0.65); bell(c, 1975.5, 0.1, 0.06, 0.5);
    },
    throw(c) { // 飞刀 / 回旋刃掷出：破风
      nz(c, 0, 0.15, 0.5, 'bandpass', 1100, 4300, 1.25, { att: 0.015 }); tone(c, 'triangle', 850, 1500, 0, 0.1, 0.08, { att: 0.01 });
      tone(c, 'sine', 3100, 2600, 0.02, 0.08, 0.04, { att: 0.004 });
    },
    wave(c) { // 斩波释放：能量呼啸
      tone(c, 'sawtooth', 150, 620, 0, 0.5, 0.22, { att: 0.05, lp: 2600 }); tone(c, 'sine', 300, 1240, 0, 0.45, 0.16, { att: 0.05 });
      nz(c, 0, 0.46, 0.42, 'bandpass', 480, 3400, 1.2, { att: 0.07 }); nz(c, 0.1, 0.36, 0.22, 'bandpass', 2500, 900, 1, { att: 0.02 });
      tone(c, 'sine', 1245, 2490, 0.06, 0.3, 0.07, { att: 0.03 });
    },
    shock(c) { // 地面冲击波：低频震地
      tone(c, 'sine', 96, 34, 0, 0.62, 0.48, { att: 0.004 }); tone(c, 'sawtooth', 70, 34, 0, 0.52, 0.18, { att: 0.01, lp: 320 });
      nz(c, 0, 0.42, 0.26, 'lowpass', 900, 85, 0.9, { att: 0.005 }); nz(c, 0, 0.085, 0.15, 'bandpass', 1800, 500, 1.2, { att: 0.003 });
      tone(c, 'sine', 56, 28, 0.09, 0.6, 0.18, { att: 0.02 });
    },
    catch(c) { // 接住回旋刃：轻响
      tone(c, 'sine', 1760, 1760, 0, 0.2, 0.18, { att: 0.003 }); tone(c, 'triangle', 1318.5, 1318.5, 0.01, 0.15, 0.1, { att: 0.003, lp: 3600 });
      nz(c, 0, 0.07, 0.09, 'bandpass', 2800, 1500, 2.2, { att: 0.004 }); tone(c, 'sine', 220, 170, 0, 0.06, 0.09, { att: 0.003 });
    },
    zoneWarn(c) { // 缩圈前警告：低沉号角（D2 + A2 + D3）
      tone(c, 'sawtooth', 73.42, 73.42, 0, 1.85, 0.2, { att: 0.22, flat: 1, rel: 0.6, lp: 480, detune: -6, vib: 4.4, vibAmt: 7 });
      tone(c, 'sawtooth', 110, 110, 0.04, 1.75, 0.14, { att: 0.22, flat: 1, rel: 0.6, lp: 620, detune: 7, vib: 4.4, vibAmt: 7 });
      tone(c, 'triangle', 146.83, 146.83, 0.08, 1.65, 0.1, { att: 0.24, flat: 1, rel: 0.55, lp: 900 }); tone(c, 'sine', 73.42, 73.42, 0, 1.85, 0.18, { att: 0.2, flat: 1, rel: 0.6 });
    },
    zoneShrink(c) { // 开始收缩：号角 + 三记太鼓
      tone(c, 'sawtooth', 73.42, 73.42, 0, 1.2, 0.22, { att: 0.06, flat: 1, rel: 0.45, lp: 560, detune: -6 }); tone(c, 'sawtooth', 110, 110, 0.03, 1.15, 0.16, { att: 0.06, flat: 1, rel: 0.45, lp: 720, detune: 7 });
      tone(c, 'triangle', 146.83, 146.83, 0.05, 1.1, 0.1, { att: 0.07, flat: 1, rel: 0.45, lp: 950 });
      drum(c, 0, 0.34, 118, 0.3); drum(c, 0.28, 0.3, 112, 0.3); drum(c, 0.56, 0.4, 132, 0.42);
    },
    zoneTick(c) { // 域外倒计时滴答
      tone(c, 'sine', 1500, 1080, 0, 0.04, 0.2, { att: 0.002 }); nz(c, 0, 0.022, 0.13, 'bandpass', 2700, 2200, 2, { att: 0.002 });
      tone(c, 'sine', 430, 360, 0, 0.035, 0.1, { att: 0.002 });
    },
    zoneKill(c) { // 被斩域墙处决：沉重斩击 + 长尾
      nz(c, 0, 0.17, 0.28, 'bandpass', 750, 5200, 1.5, { att: 0.01 }); nz(c, 0.03, 0.26, 0.27, 'lowpass', 2600, 180, 0.9, { att: 0.004 });
      tone(c, 'sine', 185, 34, 0.03, 0.65, 0.48, { att: 0.004 }); tone(c, 'triangle', 2850, 1500, 0, 0.3, 0.11, { att: 0.004 });
      tone(c, 'sine', 82.41, 60, 0.18, 1.2, 0.2, { att: 0.02 }); tone(c, 'sine', 123.47, 118, 0.18, 0.9, 0.08, { att: 0.02 });
    },
    victory(c) { // 胜利：五声音阶上行拨弦（D4 F4 G4 A4 C5 D5 F5）+ 太鼓 + D 小调收束和弦
      [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46].forEach((f, i) => { // 每音错开 85ms
        tone(c, 'triangle', f, f, i * 0.085, 0.42, 0.2, { att: 0.003, lp: 3200 }); tone(c, 'sawtooth', f, f, i * 0.085, 0.28, 0.055, { att: 0.003, lp: 2200, detune: 6 });
        tone(c, 'sine', f * 2, f * 2, i * 0.085, 0.2, 0.055, { att: 0.003 });
      });
      [293.66, 440, 587.33, 698.46].forEach((f) => {
        tone(c, 'sawtooth', f, f, 0.62, 1.5, 0.05, { att: 0.03, lp: 2100, detune: 5 }); tone(c, 'triangle', f, f, 0.62, 1.5, 0.055, { att: 0.03, lp: 2600, detune: -5 });
      });
      drum(c, 0, 0.34, 120, 0.3); drum(c, 0.51, 0.38, 128, 0.38); drum(c, 0.62, 0.44, 140, 0.5);
    },
    defeat(c) { // 失败：低沉下行收束
      tone(c, 'triangle', 146.83, 73.42, 0, 1.5, 0.24, { att: 0.06, lp: 640 }); tone(c, 'sawtooth', 110, 55, 0.04, 1.6, 0.15, { att: 0.1, lp: 420, detune: -7 });
      tone(c, 'sine', 55, 55, 0.05, 1.8, 0.22, { att: 0.08, flat: 1, rel: 0.8 }); tone(c, 'sine', 73.42, 70, 0.12, 1.8, 0.13, { att: 0.08 });
      tone(c, 'sine', 98, 94, 0.2, 1.4, 0.075, { att: 0.08 }); tone(c, 'sine', 146.83, 140, 0.28, 1.0, 0.045, { att: 0.06 });
    },
    layerClear(c) { // 清层：清脆三连音 A5 - C6 - D6
      [[880, 0], [1046.5, 0.08], [1174.66, 0.16]].forEach((p, i) => bell(c, p[0], p[1], 0.2 + i * 0.03, 0.6 + i * 0.15));
    },
    upgrade(c) { // 强化选择确认：上行琶音 + 柔和铺底
      [587.33, 698.46, 880, 1174.66].forEach((f, i) => {
        tone(c, 'triangle', f, f, i * 0.06, 0.5, 0.2, { att: 0.003, lp: 3600 }); tone(c, 'sine', f * 2, f * 2, i * 0.06, 0.25, 0.055, { att: 0.003 });
      });
      tone(c, 'sawtooth', 146.83, 146.83, 0.18, 1.0, 0.07, { att: 0.05, lp: 520 }); tone(c, 'sawtooth', 220, 220, 0.18, 1.0, 0.06, { att: 0.05, lp: 560, detune: 6 });
      bell(c, 1174.66, 0.2, 0.13, 0.9); nz(c, 0.18, 0.6, 0.035, 'highpass', 5200, 6200, 0.7, { att: 0.1 });
    },
    start(c) { // 开局鼓点：蓄势气声 + 三连太鼓 + 落槌长尾
      nz(c, 0, 0.45, 0.11, 'bandpass', 280, 2200, 1.2, { att: 0.36 });
      drum(c, 0, 0.34, 112, 0.28); drum(c, 0.14, 0.32, 116, 0.28); drum(c, 0.28, 0.38, 122, 0.32); drum(c, 0.44, 0.5, 138, 0.55);
      tone(c, 'sine', 73.42, 68, 0.44, 1.3, 0.22, { att: 0.03 }); tone(c, 'sine', 110, 104, 0.44, 1.1, 0.11, { att: 0.03 });
    }
  };

  /* ================= 程序化背景音乐：D 小调五声音阶（D F G A C） ================= */
  const PENT = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46, 783.99, 880, 1046.5]; // D4 F4 G4 A4 C5 D5 F5 G5 A5 C6
  const SC = {
    none: { step: 0.25 }, title: { step: 0.36 }, result: { step: 0.36 }, // 稀疏（16 步 = 5.76s 一小节）
    battle: { step: 0.15625 }, rogue: { step: 0.15625 }, // 96 BPM 十六分音符
    boss: { step: 0.13393 } // 112 BPM 十六分音符
  };
  // 太鼓序列：每项 [步, 力度, 最低 intensity, 是否重击]；don = 大鼓，ko = 締太鼓
  const GROOVE = {
    battle: {
      don: [[0, 1, 0, 1], [6, 0.8, 0.3, 0], [8, 0.85, 0, 1], [12, 0.8, 0.35, 0], [14, 0.7, 0.7, 0]],
      ko: [[3, 0.55, 0.4], [10, 0.55, 0.5], [15, 0.6, 0.75]]
    },
    rogue: {
      don: [[0, 1, 0, 1], [4, 0.7, 0.4, 0], [8, 0.85, 0, 1], [11, 0.7, 0.55, 0], [14, 0.75, 0.3, 0]],
      ko: [[2, 0.5, 0.5], [6, 0.55, 0.35], [10, 0.55, 0.45], [13, 0.5, 0.65], [15, 0.6, 0.8]]
    },
    boss: {
      don: [[0, 1, 0, 1], [3, 0.6, 0.3, 0], [6, 0.85, 0, 1], [8, 0.9, 0, 1], [10, 0.7, 0.35, 0], [12, 0.85, 0, 1], [14, 0.75, 0.3, 0]],
      ko: [[1, 0.5, 0.55], [4, 0.55, 0.2], [5, 0.5, 0.7], [7, 0.6, 0], [9, 0.5, 0.6], [11, 0.6, 0], [13, 0.5, 0.65], [15, 0.65, 0.35]]
    }
  };
  // 低音脉冲序列：[步, 频率, 增益, 最低 intensity, 时长]
  const BASS = {
    battle: [[0, 73.42, 0.24, 0, 0.62], [6, 73.42, 0.2, 0.35, 0.42], [8, 73.42, 0.22, 0, 0.55], [12, 73.42, 0.2, 0.55, 0.42], [14, 87.31, 0.17, 0.8, 0.32]],
    rogue: [[0, 73.42, 0.25, 0, 0.6], [4, 73.42, 0.18, 0.5, 0.3], [6, 73.42, 0.2, 0.3, 0.42], [8, 87.31, 0.21, 0, 0.5], [12, 73.42, 0.21, 0.4, 0.42], [14, 98, 0.18, 0.7, 0.34]],
    boss: [[0, 73.42, 0.25, 0, 0.42], [3, 73.42, 0.18, 0.3, 0.3], [6, 73.42, 0.23, 0, 0.4], [8, 73.42, 0.24, 0, 0.42], [10, 87.31, 0.2, 0.3, 0.34], [12, 73.42, 0.23, 0, 0.4], [14, 98, 0.2, 0.35, 0.34]]
  };
  // 拨弦动机（每场景 2 小节交替）：[步, PENT 索引, 最低 intensity]
  const MOTIF = {
    battle: [[[0, 5, 0], [3, 4, 0.55], [6, 3, 0], [8, 4, 0.4], [10, 2, 0.75], [12, 3, 0.15], [14, 1, 0.6], [15, 2, 0.85]],
             [[0, 4, 0], [2, 5, 0.8], [4, 3, 0.5], [6, 2, 0], [8, 3, 0.35], [11, 1, 0.65], [12, 0, 0], [14, 2, 0.7]]],
    rogue:  [[[0, 3, 0], [2, 4, 0.6], [4, 5, 0.3], [7, 4, 0], [8, 2, 0.45], [10, 3, 0.7], [12, 1, 0.2], [14, 0, 0.55]],
             [[0, 5, 0], [3, 3, 0.6], [6, 4, 0], [8, 2, 0.35], [10, 1, 0.65], [12, 2, 0], [13, 3, 0.8], [14, 0, 0.5]]],
    boss:   [[[0, 5, 0], [1, 4, 0.6], [3, 3, 0.25], [4, 5, 0.7], [6, 4, 0], [7, 3, 0.55], [8, 2, 0.2], [9, 3, 0.75], [10, 4, 0.4], [12, 1, 0], [13, 2, 0.6], [14, 0, 0.35], [15, 1, 0.8]],
             [[0, 3, 0], [2, 4, 0.45], [3, 5, 0.7], [4, 3, 0.2], [6, 2, 0], [8, 4, 0.3], [10, 5, 0.55], [11, 4, 0.8], [12, 3, 0], [13, 2, 0.5], [14, 1, 0.25], [15, 0, 0.65]]]
  };
  // 安静场景的稀疏拨弦：[步, PENT 索引]，按 bar % 4 取用
  const CALM = {
    title: [[[0, 5], [9, 3]], [[0, 2], [7, 0]], [[0, 4], [6, 3], [12, 1]], [[0, 5], [8, 3]]],
    result: [[[0, 5], [10, 3]], [[0, 2]], [[0, 4], [9, 1]], [[0, 0]]]
  };
  // 调度器状态：voices 登记当前场景节点（切场景立刻 stop），retired 暂存待断开的旧总线
  const mus = { scene: 'none', I: 0.5, timer: 0, nextT: 0, step: 0, bus: null, voices: [], retired: [] };

  // 音乐拨弦（琴 / 三味线）：三角波 + 微失谐锯齿波过低通，短促起音 + 指数衰减 + 拨片噪声
  function mPluck(t, f, g, dur, br) {
    if (!mus.bus) return;
    const c = { t, pm: 1, out: mus.bus, trk: 1 }, lp = (br || 1) * 2600;
    tone(c, 'triangle', f, f, 0, dur, g, { att: 0.004, lp }); tone(c, 'sawtooth', f, f, 0, dur * 0.75, g * 0.3, { att: 0.004, lp: lp * 0.72, detune: 6 });
    nz(c, 0, 0.025, g * 0.32, 'bandpass', Math.min(9000, f * 6), Math.min(9000, f * 3), 2.2, { att: 0.002 });
  }
  // 音乐大鼓：正弦下滑鼓身 + 鼓皮噪声
  function mDrum(t, g, heavy) {
    if (!mus.bus) return;
    const c = { t, pm: 1, out: mus.bus, trk: 1 };
    tone(c, 'sine', heavy ? 152 : 116, heavy ? 60 : 44, 0, heavy ? 0.36 : 0.27, g, { att: 0.003 }); tone(c, 'triangle', 186, 80, 0, 0.09, g * 0.3, { att: 0.002 });
    nz(c, 0, 0.1, g * 0.42, 'lowpass', 620, 130, 0.8, { att: 0.002 });
  }
  // 音乐締太鼓：短促高音鼓边
  function mRim(t, g) {
    if (!mus.bus) return;
    const c = { t, pm: 1, out: mus.bus, trk: 1 };
    tone(c, 'triangle', 780, 560, 0, 0.055, g, { att: 0.002 }); nz(c, 0, 0.05, g * 0.75, 'bandpass', 1900, 1400, 2.6, { att: 0.002 });
  }
  // 音乐低音脉冲
  function mBass(t, f, g, dur) {
    if (!mus.bus) return;
    const c = { t, pm: 1, out: mus.bus, trk: 1 };
    tone(c, 'triangle', f, f, 0, dur, g, { att: 0.008, lp: 340 }); tone(c, 'sawtooth', f, f, 0, dur * 0.7, g * 0.28, { att: 0.008, lp: 240, detune: -6 });
  }
  // 音乐低音垫：D2 + A2 + 微失谐锯齿，缓起缓落
  function mPad(t, f, g, dur) {
    if (!mus.bus) return;
    const c = { t, pm: 1, out: mus.bus, trk: 1 }, att = Math.min(1.8, dur * 0.18), rel = Math.min(2.4, dur * 0.22);
    tone(c, 'triangle', f, f, 0, dur, g, { att, flat: 1, rel, lp: 520, detune: 5 }); tone(c, 'sine', f, f, 0, dur, g * 0.9, { att, flat: 1, rel });
    tone(c, 'sawtooth', f, f, 0, dur, g * 0.45, { att, flat: 1, rel, lp: 300, detune: -7 }); tone(c, 'sine', f * 1.5, f * 1.5, 0.02, dur, g * 0.32, { att, flat: 1, rel });
  }
  // 音乐长笛：带颤音正弦 + 八度泛音 + 气声，缓入缓出
  function mFlute(t, f, g, dur) {
    if (!mus.bus) return;
    const c = { t, pm: 1, out: mus.bus, trk: 1 }, att = Math.min(0.45, dur * 0.25), rel = Math.min(0.7, dur * 0.3);
    tone(c, 'sine', f, f, 0, dur, g, { att, flat: 1, rel, vib: 5.1, vibAmt: 18 }); tone(c, 'sine', f * 2, f * 2, 0, dur, g * 0.22, { att: att * 1.1, flat: 1, rel, vib: 5.1, vibAmt: 9 });
    nz(c, 0, dur, g * 0.16, 'bandpass', f * 2.4, f * 2, 2.8, { att, flat: 1, rel });
  }

  // 按十六分步排程：st 为场景内累计步数，t 为绝对开始时刻；intensity 越高，鼓层越密、拨弦越频繁
  function scheduleStep(sc, t, st) {
    if (!mus.bus) return;
    const s = st & 15, bar = Math.floor(st / 16), I = mus.I, barDur = SC[sc].step * 16;
    if (sc === 'title' || sc === 'result') { // 安静场景：只有低音垫 + 稀疏拨弦（title 极偶尔长笛）
      if (s === 0 && (bar & 1) === 0) mPad(t, 73.42, sc === 'title' ? 0.2 : 0.15, barDur * 2 + 0.3);
      const P = CALM[sc][bar & 3];
      for (let i = 0; i < P.length; i++) if (P[i][0] === s) mPluck(t, PENT[P[i][1]], sc === 'title' ? 0.19 : 0.18, sc === 'title' ? 1.5 : 1.7, 0.78);
      if (sc === 'title' && s === 2 && (bar & 7) === 6) mFlute(t, 587.33, 0.12, barDur * 0.92);
      return;
    }
    const g = GROOVE[sc], b = BASS[sc], mo = MOTIF[sc][bar & 1];
    for (let i = 0; i < g.don.length; i++) { const e = g.don[i]; if (e[0] === s && I >= e[2]) mDrum(t, 0.34 * e[1] * (0.82 + I * 0.3), e[3]); }
    for (let i = 0; i < g.ko.length; i++) { const e = g.ko[i]; if (e[0] === s && I >= e[2]) mRim(t, 0.18 * e[1] * (0.75 + I * 0.45)); }
    for (let i = 0; i < b.length; i++) { const e = b[i]; if (e[0] === s && I >= e[3]) mBass(t, e[1], e[2], e[4]); }
    for (let i = 0; i < mo.length; i++) { const e = mo[i]; if (e[0] === s && I >= e[2]) mPluck(t, PENT[e[1]], (sc === 'boss' ? 0.27 : 0.25) * (0.85 + I * 0.15), sc === 'boss' ? 0.55 : 0.72, sc === 'boss' ? 1.15 : 1); }
    if (s === 0) {
      if ((bar & 3) === 0) mPad(t, 73.42, 0.15, barDur * 4 + 0.3); // 每 4 小节铺一层低音垫
      if ((bar & 7) === (sc === 'boss' ? 4 : 3)) mFlute(t, sc === 'boss' ? 440 : 293.66, 0.16, barDur * 0.92); // 每 8 小节一次长笛
    }
  }

  /* ---- lookahead 调度器：setInterval 25ms + 预排 0.12s，同一时刻只存在一个定时器 ---- */
  function stopTimer() { if (mus.timer) { clearInterval(mus.timer); mus.timer = 0; } }
  function syncTimer() {
    const need = ready && ctx && ctx.state === 'running' && mus.scene !== 'none' && !!mus.bus && !hidden;
    if (need && !mus.timer) mus.timer = setInterval(tick, 25);
    else if (!need) stopTimer();
  }
  function tick() {
    try {
      if (!ready || !ctx || ctx.state !== 'running' || !mus.bus || hidden) return;
      const now = ctx.currentTime;
      if (!(mus.nextT > now - 0.2)) mus.nextT = now + 0.05; // 挂起恢复 / 卡顿：对齐当前时间，不补播积压音符
      const ahead = now + 0.12, dur = SC[mus.scene].step;
      for (let guard = 0; mus.nextT < ahead && guard < 24; guard++) { scheduleStep(mus.scene, mus.nextT, mus.step); mus.step++; mus.nextT += dur; }
      if (mus.voices.length > 40) mus.voices = mus.voices.filter((v) => v.e > now); // 清理已结束的登记节点
      for (let i = mus.retired.length - 1; i >= 0; i--) {
        if (mus.retired[i].t <= now) { try { mus.retired[i].n.disconnect(); } catch (e) {} mus.retired.splice(i, 1); }
      }
    } catch (e) { /* 单次调度异常不外抛，下个 tick 继续 */ }
  }
  // 切场景：旧总线 0.16s 淡出、旧音符 0.2s 内停止；新总线 0.14s 淡入，首音约 0.1s 后（总延迟 ≤ 0.3s）
  function switchScene(sc) {
    const now = ctx.currentTime;
    if (mus.bus) {
      const old = mus.bus, g = old.gain;
      try { g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0.0001, now + 0.16); } catch (e) {}
      for (let i = 0; i < mus.voices.length; i++) { try { mus.voices[i].n.stop(now + 0.2); } catch (e) {} }
      mus.retired.push({ n: old, t: now + 0.3 });
    }
    mus.voices = []; mus.bus = null; mus.scene = sc; mus.nextT = 0;
    if (sc !== 'none') {
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, now); bus.gain.linearRampToValueAtTime(1, now + 0.14); bus.connect(musicIn);
      mus.bus = bus; mus.step = 0; mus.nextT = now + 0.1;
    }
    syncTimer();
  }
  function onState() { // ctx 状态变化（恢复运行 / 被挂起）：重置时间基准并同步定时器
    if (!ready || !ctx) return;
    if (ctx.state !== 'running') mus.nextT = 0;
    syncTimer();
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () { // 页面隐藏：停止调度定时器；恢复可见：重新对齐时间
      hidden = !!document.hidden;
      if (hidden) stopTimer(); else { mus.nextT = 0; syncTimer(); }
    });
  }

  /* ================= 公开 API ================= */
  A.init = function () {
    try {
      if (ready && ctx) { A.resume(); return true; } // 可重复调用
      if (!AC) return false;
      ctx = new AC();
      comp = ctx.createDynamicsCompressor(); // 总输出第一级：压缩器（柔化动态；Chrome 自带补偿增益，故再串一级限幅）
      comp.threshold.value = -10; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.22;
      comp.connect(ctx.destination);
      try { // 第二级：WaveShaper 软限幅（|x| ≤ 0.62 线性透明，之上 tanh 平滑压缩，输出恒 < 0.87，绝不削波）
        const n = 2049, curve = new Float32Array(n), k = 0.62, room = 0.28;
        for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); curve[i] = a <= k ? x : (x < 0 ? -1 : 1) * (k + room * Math.tanh((a - k) / room)); }
        const sh = ctx.createWaveShaper(); sh.curve = curve; sh.oversample = '2x';
        comp.disconnect(); comp.connect(sh); sh.connect(ctx.destination);
      } catch (e) { /* 无 WaveShaper 时保留 comp → destination 兜底 */ }
      master = ctx.createGain(); master.gain.value = vol.master * MASTER_MAX; master.connect(comp);
      sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
      musicLP = ctx.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = MUSIC_OPEN; musicLP.Q.value = 0.5;
      musicGain = ctx.createGain(); musicGain.gain.value = vol.music * MUSIC_BUS; musicGain.connect(master);
      musicIn = ctx.createGain(); musicIn.gain.value = 1; musicIn.connect(musicLP); musicLP.connect(musicGain);
      const len = Math.floor(ctx.sampleRate * 2); // 2 秒共享白噪声缓冲（每次噪声分音各用独立 BufferSource）
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      ready = true; resumeWall = 0; for(const id of ['S01','S05','S09'])loadClip(id).catch(console.warn);
      try { ctx.onstatechange = onState; } catch (e) {}
      if (mus.scene !== 'none') switchScene(mus.scene); else syncTimer();
      A.resume();
      return true;
    } catch (e) { ctx = null; ready = false; mus.bus = null; stopTimer(); return false; }
  };
  A.resume = function () {
    try {
      if (ctx && ctx.state !== 'running' && ctx.resume) {
        resumeWall = Date.now();
        const p = ctx.resume(); if (p && p.catch) p.catch(() => {});
      }
    } catch (e) {}
  };
  A.setVolume = function (kind, v) {
    if (kind !== 'master' && kind !== 'music' && kind !== 'sfx') return;
    v = clamp01(v); vol[kind] = v;
    if (!ready || !ctx) return;
    try { // setTargetAtTime 平滑生效，无咔哒声
      const node = kind === 'master' ? master : kind === 'music' ? musicGain : sfxBus;
      const target = kind === 'master' ? v * MASTER_MAX : kind === 'music' ? v * MUSIC_BUS : v;
      node.gain.setTargetAtTime(target, ctx.currentTime, 0.03);
    } catch (e) {}
  };
  // 完美闪避：音乐总线低通瞬间压到 450Hz，保持一小段后在 seconds 内平滑恢复
  A.duck = function (seconds) {
    if (!ready || !ctx || !musicLP) return;
    try {
      const now = ctx.currentTime, d = Math.max(0.1, +seconds || 0.4), f = musicLP.frequency;
      try { if (f.cancelAndHoldAtTime) f.cancelAndHoldAtTime(now); else f.cancelScheduledValues(now); } catch (e) {}
      f.setTargetAtTime(DUCK_FREQ, now, 0.035);
      f.setTargetAtTime(MUSIC_OPEN, now + d * 0.2, Math.max(0.03, d * 0.2));
    } catch (e) {}
  };
  A.play = function (name, opts) {
    const fn = (typeof name === 'string' && hasOwn(SFX, name)) ? SFX[name] : null;
    if (!ready || !ctx || !fn) return; // 未 init 或未知音效名：静默忽略
    try {
      if (ctx.state === 'closed') return;
      if (ctx.state !== 'running') { // 上下文未运行：尝试恢复；超过 350ms 仍未恢复则丢弃，避免恢复瞬间积压
        A.resume();
        if (Date.now() - resumeWall > 350) return;
      }
      opts = opts || {};
      const v = opts.volume == null ? 1 : +opts.volume, gv = v > 0 ? (v > 1.5 ? 1.5 : v) : 0;
      if (!(gv > 0)) return;
      const pt = +opts.pitch, pm = Math.pow(2, (pt > 12 ? 12 : pt < -12 ? -12 : (pt || 0)) / 12); // 半音偏移（±12 内）
      const pn = +opts.pan || 0;
      const out = ctx.createGain(); out.gain.value = gv; // 每次播放独立通道：可叠加、互不打断
      if (pn && typeof ctx.createStereoPanner === 'function') { // 声像（不支持则忽略 pan）
        const sp = ctx.createStereoPanner(); sp.pan.value = pn < -1 ? -1 : pn > 1 ? 1 : pn;
        out.connect(sp); sp.connect(sfxBus);
      } else out.connect(sfxBus);
      fn({ t: ctx.currentTime + 0.003, pm, out });
    } catch (e) {}
  };
  A.setMusic = function (scene, intensity) {
    const sc = (typeof scene === 'string' && hasOwn(SC, scene)) ? scene : 'none';
    let I = +intensity; if (!(I > 0)) I = 0; else if (I > 1) I = 1;
    I = Math.round(I * 20) / 20; // 量化到 5%：可频繁调用，只有真正变化才更新
    mus.I = I;
    if (!ready || !ctx) { mus.scene = sc; return; } // 未 init：记下场景，init 后自动启用
    if (sc === mus.scene && (sc === 'none' || mus.bus)) return; // 仅强度变化：下一步起生效，不重建节点
    switchScene(sc);
  };

  const samples=new Map(),pending=new Map()
  let wanted='',voice=null,lastClash='',lastTime=-1,paused=false
  function loadClip(id){
    if(samples.has(id))return Promise.resolve(samples.get(id))
    if(!pending.has(id)){
      const raw=atob(bank[id]),bytes=new Uint8Array(raw.length)
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
      pending.set(id,ctx.decodeAudioData(bytes.buffer).then(buffer=>{
        if(id.startsWith('S')||wanted===id)samples.set(id,buffer)
        return buffer
      }).finally(()=>pending.delete(id)))
    }
    return pending.get(id)
  }
  function scoreLevel(){
    if(ready)musicGain.gain.setTargetAtTime(document.hidden?0:vol.music*MUSIC_BUS*(paused?.32:1),ctx.currentTime,.07)
  }
  document.addEventListener('visibilitychange',scoreLevel)
  A.score=(id,pause)=>{
    if(!ready)return
    paused=pause;scoreLevel()
    if(id===wanted)return
    wanted=id
    loadClip(id).then(buffer=>{
      if(wanted!==id||voice?.id===id)return
      const t=ctx.currentTime,src=ctx.createBufferSource(),gain=ctx.createGain()
      if(voice){
        const out=voice.gain.gain
        const level=out.value
        out.cancelScheduledValues(t);out.setValueAtTime(level,t);out.linearRampToValueAtTime(0,t+.52)
        voice.src.stop(t+.55);samples.delete(voice.id)
      }
      src.buffer=buffer;src.loop=true;src.connect(gain);gain.connect(musicIn)
      gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(1,t+.54)
      src.onended=()=>gain.disconnect()
      src.start(t);voice={id,src,gain}
    }).catch(err=>{if(id===wanted)wanted='';console.warn('score',err)})
  }
  A.clash=(id,pan)=>{
    if(!ready||!samples.has(id))return A.play(id==='S05'?'parry':'guardPing')
    const t=ctx.currentTime,src=ctx.createBufferSource(),gain=ctx.createGain(),pos=ctx.createStereoPanner()
    src.buffer=samples.get(id);src.playbackRate.value=.966+Math.random()*.068
    gain.gain.value=(id==='S01'?.72:.98)*(t-lastTime<.09?.58:1)
    pos.pan.value=pan;src.connect(gain);gain.connect(pos);pos.connect(sfxBus)
    src.onended=()=>pos.disconnect()
    src.start(t);lastClash=id;lastTime=t
    const duck=musicIn.gain
    duck.cancelScheduledValues(t);duck.setTargetAtTime(id==='S01'?.73:.38,t,.009)
    duck.setTargetAtTime(1,t+(id==='S01'?.045:.105),.097)
  }
  A.status=()=>({track:voice?.id,lastClash,loaded:[...samples.keys()],context:ctx?.state})
  ZY.Audio = A;
})();
