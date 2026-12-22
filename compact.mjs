import {launch} from './dev/cdp.mjs'
import fs from 'node:fs'
const urls=JSON.parse(fs.readFileSync('skies.json'))
const b=await launch({port:9630,headless:true,width:1024,height:512})
try{
 const p=await b.newPage()
 const list=[]
 for(const [i,url] of urls.entries()){
   fs.writeFileSync('pano'+i+'.jpg',Buffer.from(url.split(',')[1],'base64'))
   await p.goto(new URL('pano'+i+'.jpg',import.meta.url).href,{waitMs:300})
   const tex=await p.eval(`(async()=>{
    const c=document.createElement('canvas'),m=document.images[0];await m.decode()
    c.width=2048;c.height=1024
    const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(m,0,0,2048,1024)
    return c.toDataURL('image/webp',.87)
   })()`)
   list.push(tex)
   console.log(i,tex.length)
 }
 fs.writeFileSync('sky.json',JSON.stringify(list))
}finally{await b.close()}
