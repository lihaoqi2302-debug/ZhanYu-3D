import {test,inject} from './harness.mjs'
const src=inject(`
window.showFight=(k,w,frames)=>{
 back();choose(k);equip(w);begin();run(38)
 if(k===3){key('KeyW');run(24);lift('KeyW')}
 tap('KeyE');run(frames);renderOnce(scene,cam)
}
window.showBR=t=>{
 back();equip(8);startBR();run(9)
 key('KeyW');run(t);lift('KeyW');tap('KeyE');run(23);renderOnce(scene,cam)
}
`)
await test(src,async page=>{
 for(const [i,k,w,n] of [[0,3,7,16],[1,4,8,39],[2,5,9,32],[3,4,9,20],[4,5,8,27]]){
 await page.eval('showFight('+[k,w,n]+')')
 await page.screenshot('action'+i+'.png')
 }
 for(const j of [83,133,194]){
 await page.eval('showBR('+j+')')
 await page.screenshot('actionBR'+j+'.png')
 }
},9639)
