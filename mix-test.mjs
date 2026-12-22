import {test,inject} from './harness.mjs'
import assert from 'node:assert/strict'
const src=inject(`
window.change=i=>{back();choose(i);begin()}
window.checkHit=(i,age)=>{
 change(i);p.x.z=1;e.x.z=-1;e.dir=0;p.dir=PI;run(2)
 act(e,'cut');act(p,'block');p.age=age
 strike(e,p)
 return [A.status().lastClash,freeze,kick,sparks.length]
}
window.arena=()=>startBR()
window.endTest=()=>{back();begin();wins=[2,0];mode('over')}
`)
await test(src,async page=>{
 await page.keyPress('KeyH');await page.keyPress('KeyH');await page.keyPress('KeyH')
 const track=async id=>{
 await page.waitFor("ZY.Audio.status().track==='"+id+"'",10000)
 console.log(await page.eval("ZY.Audio.status()"))
 }
 await track('M04')
 for(const [i,age,id] of [[0,.35,'S01'],[0,.1,'S05'],[2,.35,'S09']]){
 const hit=await page.eval('checkHit('+i+','+age+')')
 console.log(hit);assert.equal(hit[0],id);assert(hit.slice(1).every(x=>x>0))
 await track(i?'M01':'M02')
 }
 await page.eval('arena()');await track('M03')
 await page.eval('endTest()');await track('M05')
},9744)
