import {launch} from './dev/cdp.mjs'
const b=await launch({port:9622,width:1280,height:720,headless:true})
try{
 const page=await b.newPage();await page.setViewport(1280,720,{dpr:1})
 await page.goto(new URL('斩域3D.html',import.meta.url).href,{waitMs:1200})
 const snap=async name=>{await new Promise(r=>setTimeout(r,1050));await page.screenshot(name+'.png');console.log(name,await page.eval("duelStatus().battle"))}
 await page.keyPress('KeyN');await snap('br');await page.keyPress('KeyP');await snap('paused')
 await page.eval("document.querySelector('#back').click()");await page.keyPress('KeyB');await snap('liu')
 console.log(page.consoleLogs().slice(-5).map(x=>x.text?.slice(0,350)))
}finally{await b.close()}
