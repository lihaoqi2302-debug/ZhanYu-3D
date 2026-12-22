import {test,inject} from './harness.mjs'
const src=inject(`
function start(k,w,expose=true,facing=0){
 back();choose(k);equip(w);begin();ai=99
 lockedView=facing===0;camYaw=facing
 const d=[2.3,3.35,3.5,5.12,5.65,6.35,4.6,3.4,3.65,3.2][w]
 p.x.z=d*.5;e.x.z=-d*.5
 if(expose)opening=18
 if(w===4){ammo=0;refill=.92}
 if(w===2)p.cool=3
 run(4)
 tap('KeyE')
}
window.artTest=(k,w,fps,expose)=>{
 start(k,w,expose)
 let err=0,flight=0
 const seen=new Set()
 for(let j=0;j<fps*2.1;j++){
  run(1,fps)
  if(j===1||j===fps)tap('KeyE')
  const hand=p.arms[0].hand.getWorldPosition(V())
  err=max(err,hand.distanceTo(p.sword.getWorldPosition(V())))
  for(const s of shots)if(!seen.has(s)){
    flight++;seen.add(s);err=max(err,hand.distanceTo(s.m.children[0].getWorldPosition(V())))
  }
 }
 let result={w,k,fps,expose,hp:e.maxHp-e.hp,poise:maxPoise-poise,hits:history.filter(i=>i==='命中').length,casts:history.filter(i=>i===arts[w].name).length,
  err,flight,cd:artCD,ammo,dist:p.x.distanceTo(e.x),rest:shots.length+Number(!!field)+Number(!!p.art),evade:p.cool}
 const cd=artCD;pause();run(8,fps)
 if(cd!==artCD||state!=='pause')throw Error('pause')
 pause();reset();run(1)
 if(artCD>0||p.art||shots.length||field)throw Error('reset')
 return result
}
window.checkExtra=()=>{
 const results=[]
 function expect(ok,label){if(!ok)throw Error(label+' '+JSON.stringify(duelStatus()));results.push(label)}
 for(let w=0;w<7;w++){
  start(0,w,true,Math.PI)
  run(132);expect(e.hp===e.maxHp,'miss'+w)
  for(const k of ['KeyK','KeyL']){
   start(0,w);p.cool=0;run(6);tap(k);run(3)
   expect(p.action===(k==='KeyK'?'dash':'block'),'cancel'+w+k)
  }
  start(0,w);run(Math.ceil((arts[w].cd+.55)*60));tap('KeyE');run(2)
  expect(!!p.art,'recast'+w)
 }
 start(0,6);run(36);tap('KeyJ');run(28);expect(!shots.length&&history.includes('召回'),'early-return')
 start(0,0,false);slash(e,false);e.wind=.265;run(60);expect(p.hp===100&&stats.parry===1&&e.hp===130&&wards===2,'intercept')
 start(0,0,false);slash(e,true);e.wind=.265;run(60);expect(p.hp===66&&!stats.parry,'red punish')
 start(0,3,false);poise=50;run(65);expect(session.breaks===1,'break')
 start(0,1);run(22);e.x.x=4;run(63);expect(e.hp===e.maxHp,'escape moon')
 return results.length
}
`).replace("if(e.action==='idle'){\n e.dir","if(false){\n e.dir")
await test(src,async page=>{
 let checks=0,fail=0
 for(let k=0;k<3;k++)for(let fps of [20,60,120])for(let w=0;w<10;w++)for(let open of [true,false]){
  const r=await page.eval('artTest('+[k,w,fps,open]+')')
  const bad=!r.hp||r.casts!==1||r.err===null||r.err>1e-5||r.rest||r.cd<=0||w===4&&(r.flight!==5||r.ammo!==3)||w===2&&r.evade>0||w===3&&!open&&r.poise!==66||w===5&&r.dist>6||open&&r.hits!==[1,2,4,1,5,1,5,2,2,2][w]
  if(bad||k===0&&fps===60)console.log(bad?'FAIL':'PASS',JSON.stringify(r))
  checks++;if(bad)fail++
 }
 console.log('cases',checks,'failures',fail)
 console.log('extra',await page.eval('checkExtra()'))
 if(fail)throw Error('failed')
},9581)

