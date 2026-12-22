import {launch} from './dev/cdp.mjs'
const b=await launch({port:9589,width:1280,height:720,headless:true})
try{
 const page=await b.newPage()
 await page.goto(new URL('斩域3D.html',import.meta.url).href,{waitMs:1100})
 await page.keyPress('Digit7');await page.keyPress('KeyG');await page.mouseClick(515,360,{button:'middle'})
 await page.waitFor("duelStatus().history.includes('月蚀')",5000)
 await page.waitFor("duelStatus().history.includes('投射')",4000)
 await page.mouseClick(515,360)
 await page.waitFor("duelStatus().history.includes('召回')",4000)
 console.log(await page.eval('[duelStatus().skillCD,duelStatus().history]'))
}finally{await b.close()}
