import {test,inject} from './harness.mjs'
const src=inject(`
window.brawl=(w,fps,aggressive)=>{
 back();equip(w);tap('KeyN');run(1,fps)
 let best=7,picked=0,first=0
 for(let t=0;t<fps*155&&state==='fight';t++){
   const near=closestTo(p)||e,gap=p.x.distanceTo(e.x)
   const threat=roster.filter(a=>a.hp>0&&['cut','heavy'].includes(a.action)&&a.br.victim===p&&!a.struck&&a.wind-a.age<=.154&&p.x.distanceTo(a.x)<reachOf(a,a.action==='heavy')+.18).sort((a,b)=>a.wind-a.age-b.wind+b.age)[0]
   if(aggressive&&threat&&p.chain<=0){
    if(threat.action==='heavy'||cos(p.dir-angle(p,threat))<.12)tap('KeyK')
    else if(p.action!=='block')tap('KeyL')
   }else if(p.chain>0)tap('KeyJ')
   else if((t%3===0)&&gap<4.63){
    if(artCD<=0)tap('KeyE')
    else if(gap<4)tap('KeyJ')
   }
   const outside=p.x.length()>royale.radius-2
   let goal=outside?V():near.x.clone()
   const v=goal.sub(p.x).applyAxisAngle(up,-camYaw).normalize()
   for(const k of ['KeyW','KeyS','KeyA','KeyD'])lift(k)
   if(p.action!=='dash'&&!threat&&(gap>2.79||outside)){
    if(Math.abs(v.z)>.4)key(v.z<0?'KeyW':'KeyS')
    if(Math.abs(v.x)>.4)key(v.x<0?'KeyA':'KeyD')
   }
   run(1,fps)
   if(!first&&survivors().length<7)first=royale.seconds
   if(!cast.every(a=>Number.isFinite(a.x.length())&&Number.isFinite(a.hp)))throw Error('NaN')
 }
 if(state!=='over')throw Error('timeout '+JSON.stringify(duelStatus().battle))
 return {w,fps,aggressive,...duelStatus().battle,...stats,first}
}
`)
await test(src,async page=>{
 let wins=0
 for(const [w,fps,def] of [[8,20,true],[7,30,true],[9,20,true],[8,30,false],[8,60,true]]){
 const r=await page.eval('brawl('+[w,fps,def]+')')
 console.log(JSON.stringify(r));if(r.rank===1)wins++
 }
 console.log('wins',wins)
},9637)
