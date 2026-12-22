import {test,inject} from './harness.mjs'
const src=inject(`
window.relicChecks=()=>{
 const ok=[]
 function check(x,k){if(!x)throw Error(k+' '+JSON.stringify(duelStatus().battle));ok.push(k)}
 const fresh=()=>{
  back();tap('KeyN')
  const r=royale
  r.loot=[];lootRoot.clear();r.sent=true
  return r
 }
 function collect(a,k){
  a.br.resupply=0
  spawnDrop(a.x,k)
  resolveSupplies()
 }
 let r=fresh()
 const b=roster[0]
 const speed=()=>{
  const start=p.x.clone();p.velocity.setScalar(0);key('KeyW');for(let i=0;i<36;i++)control(1/120);lift('KeyW')
  return start.distanceTo(p.x)
 }
 lockedView=false;camYaw=0;const ordinary=speed()
 collect(p,WIND);const fast=speed()
 check(abs(fast/ordinary-1.35)<.0001,'move +35% '+(fast/ordinary))
 check(!wantsSupply(p,{type:WIND}),'no duplicate')
 collect(p,MIGHT);collect(p,DRAIN);b.br.armor=0;p.hp=42
 brDamage(p,b,20,0)
 check(b.hp===75&&p.hp===48,'attack +25% and drain on HP')
 b.br.armor=50;brDamage(p,b,16,0)
 check(b.hp===67&&p.hp===50,'armor excluded from drain')
 b.hp=100;b.br.armor=0;brDamage(p,b,76,0)
 check(p.hp===67&&!hasRelic(p,DRAIN),'drain capped at 25')
 r.seconds+=10;check(runBonus(p)===1&&!hasRelic(p,MIGHT),'timers expire')
 r=fresh();collect(p,EDGE);collect(p,REBIRTH)
 const until=r.seconds
 brDamage(b,p,400,0)
 check(p.hp===1&&protectedNow(p)&&!hasRelic(p,EDGE)&&hasRelic(p,REBIRTH),'blade first')
 brDamage(b,p,500,0);check(p.hp===1&&r.loot.length===0,'protected from followup')
 r.seconds+=1.22;brDamage(b,p,500,0)
 check(!p.hp&&p.br.rise>0&&state==='fight'&&survivors().length===7&&b.br.kills===0,'no false knockout')
 const life=r.seconds;tap('KeyP');run(20);check(life===r.seconds,'pause freezes revive');tap('KeyP')
 tap('KeyE');run(18);check(p.action==='down'&&!artCD,'no actions while down')
 run(86);check(p.hp===40&&!p.br.rise&&protectedNow(p),'revive with shield')
 brDamage(b,p,500,0);check(p.hp===40,'revive protection')
 r.seconds+=1.1;brDamage(b,p,500,0)
 check(state==='over'&&b.br.kills===1&&r.rank===7,'only one life spent')
 r=fresh()
 for(const a of roster.slice(1))brDamage(p,a,500,0)
 collect(b,REBIRTH);const before=r.loot.length
 brDamage(p,b,500,0)
 check(survivors().length===2&&state==='fight'&&r.kills===5&&r.loot.length===before,'AI last pair not over')
 run(100);check(b.hp===40&&protectedNow(b),'AI stands up')
 r.seconds+=1.1;brDamage(p,b,500,0);check(state==='over'&&r.rank===1&&r.kills===6,'legitimate victory')
 r=fresh();collect(p,EDGE);collect(p,REBIRTH);p.hp=1;r.seconds=40;p.x.set(0,0,22);run(11)
 check(p.br.rise&&hasRelic(p,EDGE),'storm bypasses blade')
 run(100);check(p.hp<40&&p.hp>30&&hasRelic(p,EDGE),'storm damage after revive')
 r=fresh()
 for(const a of roster.slice(1))brDamage(p,a,500,0)
 collect(p,REBIRTH);brDamage(b,p,300,0);b.hp=1;b.br.burn=.99;r.seconds=45
 brTick(.008)
 check(state==='over'&&r.rank===1&&p.hp===40&&!p.br.rise,'last rival outside while reviving')
 r=fresh();r.sent=false;r.seconds=5.99;run(4);run(10)
 check(r.loot.filter(x=>x.type>=7).length===2,'one pair only')
 tap('KeyP');$('again').click();run(3);check(!p.br.rise&&!relics.some((_,i)=>hasRelic(p,i+WIND))&&royale.loot.length===27,'fresh round')
 back();tap('KeyB');run(3);check(!royale&&p.hp===100&&!p.br&&runBonus(p)===1,'campaign isolated')
 return {passed:ok.length,ok}
}
window.relicPreview=i=>{
 if(!i){
  back();tap('KeyN');royale.seconds=6;run(3)
  p.x.set(0,0,12);e.x.set(0,0,-1)
  camYaw=0;cam.userData.focus=null
  const r=royale
  for(const it of [...r.loot])if(it.at.z>6.3||it.type>=4)removeSupply(it)
  spawnDrop(V(-5.8,0,5),7);spawnDrop(V(3.45,0,5.5),8)
  spawnDrop(V(-1.2,0,4),4);spawnDrop(V(1.3,0,4),5);spawnDrop(V(5.85,0,5),6)
  claimRelic(p,WIND);claimRelic(p,MIGHT);run(4)
 }
 if(i===1){claimRelic(p,EDGE);claimRelic(p,REBIRTH);brDamage(e,p,999,0);run(10)}
 if(i===2){royale.seconds+=1.3;brDamage(e,p,999,0);run(39)}
 if(i===3)run(68)
 renderOnce(scene,cam)
}
`)
await test(src,async page=>{
 console.log(await page.eval('relicChecks()'))
 if(process.argv.includes('--shots'))for(let i=0;i<4;i++){await page.eval('relicPreview('+i+')');await page.screenshot('gift'+i+'.png')}
},9694)


