import {test,inject} from './harness.mjs'
const source=inject(`
window.verify=(pick0,w,fps,ev,seal)=>{
 back();choose(pick0);equip(w);begin()
 if(seal)wards=2
 p.x.z=1.125;e.x.z=-1.125
 ai=10;run(3,fps)
 slash(e,true);e.wind=.52
 while(e.wind-e.age>.14)run(1,fps)
 if(ev)key(ev);tap('KeyK')
 for(let i=0;i<fps&&!stats.dodge;i++)run(1,fps)
 if(!p.chain)return ['no dodge',pick0,w,fps,ev,p.hp,history]
 if(ev)lift(ev)
 tap('KeyJ')
 let maxerr=0,maxstep=0,face=0,range=0
 const seen=new Set()
 for(let i=0;i<2*fps;i++){
   run(1,fps)
   const grip=p.arms[0].hand.getWorldPosition(V())
   maxerr=max(maxerr,grip.distanceTo(p.sword.getWorldPosition(V())))
   for(const s of shots)if(!seen.has(s)&&s.kind>=4){
    seen.add(s);maxerr=max(maxerr,grip.distanceTo(s.m.children[0].getWorldPosition(V())))
   }
   if(p.turned&&!face){face=cos(p.dir-angle(p,e));range=p.x.z-e.x.z}
   if(session.counters&&p.action==='idle'&&!shots.length)break
 }
 const dmg=e.maxHp-e.hp
 if(dmg!==(seal?40:30)||session.counters!==1||maxerr>1e-6||!Number.isFinite(maxerr)||session.best!==[1,1,2,1,3,1,2,2,1,1][w]||shots.length||w===5&&face<.95)
 return [pick0,w,fps,ev,seal,dmg,session.counters,session.best,maxerr,face,range,p.startDist,p.x.toArray(),e.x.toArray(),history]
 return null
}
`)
await test(source,async page=>{
 const fail=[];let total=0
 for(const fps of [20,60,120])for(const k of [0,1,2]){
 const out=await page.eval(`(()=>{let out=[];for(const w of [0,1,2,3,4,5,6,7,8,9])for(const ev of ['','KeyA','KeyD','KeyW'])for(const s of [0,1])out.push(verify(${k},w,${fps},ev,s));return out})()`)
 total+=out.length;fail.push(...out.filter(Boolean))
 }
 console.log('tests',total,'failures',fail.length)
 for(const row of fail.slice(0,12))console.log(JSON.stringify(row))
 if(fail.length)throw Error('execution failures')
},9567)
