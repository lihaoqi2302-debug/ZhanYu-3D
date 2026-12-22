import {launch} from './dev/cdp.mjs'
const b=await launch({port:9614,width:1280,height:720,headless:true})
try{
 const page=await b.newPage()
 await page.setViewport(1280,720,{dpr:1})
 await page.goto(new URL('斩域3D.html',import.meta.url).href,{waitMs:1150})
 const snap=async name=>{await new Promise(r=>setTimeout(r,500));await page.screenshot(name+'.png')}
 console.log(page.consoleLogs().slice(-3).map(x=>x.text?.slice(0,300)))
 console.log(await page.eval('duelStatus().pick'))
 for(let i=0;i<3;i++){await snap('home'+i);if(i!==2)await page.keyPress('ArrowRight')}
 await page.keyPress('KeyV');await snap('player')
 for(let n=0;n<3;n++){await page.keyPress('ArrowLeft');await snap('stand'+(2-n))}
 await page.keyPress('Space')
 for(let i=0;i<3;i++){await snap('close'+i);await page.keyPress('ArrowRight')}
 console.log(page.consoleLogs().slice(-3).map(x=>x.text?.slice(0,350)))
}finally{await b.close()}
