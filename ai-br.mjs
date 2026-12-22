import {test,inject} from './harness.mjs'
const src=inject(`
window.aiBR=()=>{
 const results=[]
 for(let i=0;i<6;i++){
  back();equip(0);tap('KeyN')
  const a=roster[i],victim=roster[(i+1)%6]
  brSelect(a);royale.hold=9;royale.loot=[];lootRoot.clear()
  p.x.set(0,0,1);a.x.set(0,0,-1);victim.x.set(1.8,0,-1.1)
  a.dir=0;p.dir=PI
  for(const x of roster){x.br.cd=50;x.br.think=50;x.br.focus=p}
  a.mind.cd=0;a.mind.beats=1;a.br.cd=0
  cpuMove(a,.008)
  if(a.special!==skillsAI[i])throw Error('cast '+i)
  let n=0
  while(!a.struck&&n++<200)cpuMove(a,.008)
  if(p.hp>=100||!a.struck)throw Error('miss '+i)
  if((i===2||i===4)&&victim.hp===100)throw Error('area '+i)
  results.push([i,a.special.name,p.hp,victim.hp])
 }
 return results
}
`)
await test(src,async page=>console.log(await page.eval('aiBR()')),9723)
