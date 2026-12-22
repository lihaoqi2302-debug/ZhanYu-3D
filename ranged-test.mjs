import {test,inject} from './harness.mjs'
const src=inject(`
window.checkRange=(w,fps,lock,charged,side,miss)=>{
 back();choose(2);equip(w);begin();ai=10;wards=0;opening=8
 p.x.z=2.65;e.x.z=-2.65;e.x.x=miss?-3.6:0
 lockedView=lock;camYaw=0
 act(e,'hurt');e.stun=8
 run(5,fps)
 if(side)key(side)
 p.throwStep=side?(side==='KeyA'?-1:1):0;p.charged=charged;slash(p,charged)
 for(let k=0;k<fps&&!shots.length;k++)run(1,fps)
 if(!shots.length)return ['no shot',w,fps,lock,charged,side,miss]
 let err=0,angleErr=0
 if(w>=4)for(const s of shots){
  const wrist=p.arms[0].hand.getWorldPosition(V()),obj=s.m.children[0]
  err=Math.max(err,obj.getWorldPosition(V()).distanceTo(wrist))
  angleErr=Math.max(angleErr,obj.getWorldQuaternion(new T.Quaternion()).angleTo(p.sword.getWorldQuaternion(new T.Quaternion())))
 }
 if(side)lift(side)
 run(fps*2,fps)
 const hp=e.maxHp-e.hp
 if(err>.00001||angleErr>.00001||!Number.isFinite(err)||!Number.isFinite(angleErr)||shots.length||!p.sword.visible||(!miss&&hp<=0)||(miss&&hp)||(w===6&&!miss&&hp!==(charged?46:26)))return [w,fps,lock,charged,side,miss,err,angleErr,hp,shots.length,p.sword.visible]
 return {err,angleErr}
}
`)
await test(src,async page=>{
 const stats=await page.eval(`(()=>{
 let err=0,angleErr=0,count=0,fails=[]
 for(const fps of [20,30,60,120])for(const w of [1,3,4,6])for(const side of w===4?['KeyA','','KeyD']:[''])for(const charged of w===1||w===3?[true]:[false,true])for(const [lock,miss] of [[true,false],[false,true],[false,false]]){
  const r=checkRange(w,fps,lock,charged,side,miss)
  count++
  if(Array.isArray(r))fails.push(r)
  else{err=Math.max(err,r.err);angleErr=Math.max(angleErr,r.angleErr)}
 }
 return {count,err,angleErr,fails}
})()`)
 console.log(JSON.stringify(stats))
 if(stats.fails.length)throw Error('flight')
},9566)

