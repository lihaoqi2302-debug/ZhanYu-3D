import {launch} from './dev/cdp.mjs'
import assert from 'node:assert/strict'
const b=await launch({port:9687,width:1280,height:720,headless:true})
try{
 const page=await b.newPage()
 await page.setViewport(1280,720,{dpr:1})
 await page.goto(new URL('斩域3D.html',import.meta.url).href,{waitMs:1150})
 const status=()=>page.eval('duelStatus()')
 const press=(key,hold=0)=>page.keyPress(key,{hold})
 assert.ok(await page.eval("document.querySelector('#artInfo').textContent.startsWith('E')&&document.querySelector('#keys').textContent.includes('E / 中键')"))
 await press('KeyN');await page.waitFor("duelStatus().battle?.seconds>0",5000)
 await press('KeyF');await page.waitFor("!duelStatus().lockedView")
 const angle=(await status()).camYaw
 for(const key of ['KeyQ','KeyU']){
  await press(key,320)
  const s=await status();assert.equal(s.camYaw,angle);assert.equal(s.skillCD,0)
 }
 await page.keyDown('KeyE');await page.waitFor('duelStatus().skillCD>0',5000);await new Promise(r=>setTimeout(r,400));await page.keyUp('KeyE')
 const shot=await status();assert.equal(shot.camYaw,angle);assert.ok(shot.skillCD>0)
 assert.equal(shot.history.filter(h=>h===shot.skill).length,1)
 assert.ok(await page.eval("document.querySelector('#artTime').textContent.startsWith('E')"))
 await page.keyDown('ArrowLeft');await page.waitFor('duelStatus().camYaw>'+angle,5000);await page.keyUp('ArrowLeft')
 const yaw=(await status()).camYaw
 await page.keyDown('ArrowRight');await page.waitFor('duelStatus().camYaw<'+yaw,5000);await page.keyUp('ArrowRight')
 console.log('BR',shot.skill,'E cast once, camera',angle,shot.camYaw,'Q idle, U idle, left/right passed')
 await press('KeyP');await page.eval("document.querySelector('#back').click()")
 await press('Digit8');await press('KeyB');await press('KeyE')
 await page.waitFor('duelStatus().skillCD>0',5000)
 console.log('tour',(await status()).skill)
 assert.ok((await status()).tour)
 const errors=page.consoleLogs().filter(q=>q.type==='error'||q.source==='exception')
 assert.equal(errors.length,0)
}finally{await b.close()}
