import {launch} from './dev/cdp.mjs'
const b=await launch({port:9588,width:1280,height:720,headless:true})
try{
 const page=await b.newPage(),wait=t=>new Promise(r=>setTimeout(r,t))
 await page.setViewport(1280,720,{dpr:1})
 await page.goto(new URL('斩域3D.html',import.meta.url).href,{waitMs:950})
 // Use the slower Guan Yu to keep the target inside the straight hook lane during windup.
 await page.keyPress('ArrowRight');await page.keyPress('Digit6');await wait(180);await page.screenshot('skill-menu.png')
 await page.keyPress('KeyV');await wait(500);await page.screenshot('skill-gallery.png')
 await page.keyPress('Escape');await page.keyPress('KeyG');await page.keyPress('KeyE')
 await page.waitFor("duelStatus().history.includes('钩中')",14000).catch(async error=>{console.log(await page.eval("duelStatus()"));throw error})
 await page.screenshot('skill-hook.png')
 await page.keyPress('KeyP');await wait(230);await page.screenshot('skill-pause.png')
 console.log('keys',await page.eval('[duelStatus().history,duelStatus().skillCD]'))
 await page.setViewport(960,480,{dpr:1,mobile:true,hasTouch:true})
 await page.goto(new URL('斩域3D.html?touch',import.meta.url).href,{waitMs:850})
 async function tap(selector){
  const [x,y]=await page.eval("(()=>{const r=document.querySelector('"+selector+"').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
  await page.touch('touchStart',[{x,y,id:1}]);await wait(55);await page.touch('touchEnd',[]);await wait(120)
 }
 await tap('#rack button:nth-child(5)');await page.screenshot('skill-small.png');await tap('#train');await tap('#artPad')
 await page.waitFor('duelStatus().skillCD>0')
 await wait(360);await page.screenshot('skill-touch.png')
 const stats=await page.eval('duelStatus()')
 console.log('touch',stats.weapon,stats.skill,stats.history,stats.skillCD)
 if(stats.skill!=='流星雨'||!stats.skillCD)throw Error('touch')
 console.log('external',await page.eval("performance.getEntriesByType('resource').filter(v=>/^https?:/.test(v.name)).length"))
 const errors=page.consoleLogs().filter(e=>e.type==='error'||e.source==='exception')
 if(errors.length)throw Error(JSON.stringify(errors).slice(0,200))
}finally{await b.close()}


