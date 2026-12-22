import {test,inject} from './harness.mjs'
const src=inject(`
window.stress=()=>{
 let cases=0
 for(const w of [0,1,2,3,4,5,6,7,8,9])for(const input of ['light','charged','skill']){
  back();equip(w);tap('KeyN')
  const r=royale;r.loot=[];lootRoot.clear()
  p.x.set(0,0,0)
  roster.forEach((b,i)=>{b.x.set(i>1?9:i===1&&w!==5?1.36:0,0,i===0?-2.03:i===1?(w===5?-4.24:-2.33):i*2);b.br.cd=b.br.think=80;b.br.focus=p})
  brSelect(roster[0]);r.hold=10;run(4)
  if(input==='skill')tap('KeyE')
  else {key('KeyJ');if(input==='charged')run(30);lift('KeyJ')}
  run(114)
  const hit=roster.map(b=>b.hp<100)
  if(!hit[0]||input==='skill'&&[1,3,8,9].includes(w)&&!hit[1]||input!=='skill'&&w===5&&!hit[1])throw Error(JSON.stringify([w,input,hit,duelStatus()]))
  if(!cast.every(a=>Number.isFinite(a.x.length())&&Number.isFinite(a.hp)))throw Error('NaN')
  cases++
 }
 back();equip(4);tap('KeyN');ammo=0;defend(1)
 if(ammo!==1)throw Error('ammo')
 tap('KeyP');$('again').click();run(2);if(royale.seconds>.1||state!=='fight')throw Error('restart')
 tap('KeyP');$('back').click();tap('KeyT');run(3)
 if(royale||pick!==0||!tour||e.maxHp!==160)throw Error('route T')
 return {cases,restart:true,ammo:true,routeT:true}
}
`).replace('if(a.foe)cpuMove(a,dt)','if(a.foe)a.age+=dt')
await test(src,async page=>console.log(await page.eval('stress()')),9638)

