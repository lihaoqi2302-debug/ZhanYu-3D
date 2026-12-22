import fs from 'node:fs'
import {launch} from './dev/cdp.mjs'
const b=await launch({port:9343,width:480,height:320,headless:true})
try{
 const p=await b.newPage(),base=JSON.parse(fs.readFileSync('full.json','utf8'))
 for(const k of [14,22,24,25,26])delete base.textures[k]
 for(const [k,raw] of Object.entries(base.textures)){
 const src='data:image/png;base64,'+raw
 base.textures[k]=await p.eval(`(async()=>{
 const m=new Image();m.src='${src}';await m.decode()
 const c=document.createElement('canvas'),n=Math.min(1,(${[15,17].includes(+k)?1024:768})/Math.max(m.width,m.height))
 c.width=Math.round(n*m.width);c.height=Math.round(n*m.height)
 const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(m,0,0,c.width,c.height)
 return c.toDataURL('image/webp',.955).split(',')[1]
 })()`)
 }
 fs.writeFileSync('avatar.json',JSON.stringify(base))
}finally{await b.close()}

