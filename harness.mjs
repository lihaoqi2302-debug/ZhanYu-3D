import fs from 'node:fs'
import {build} from 'esbuild'
import {launch} from './dev/cdp.mjs'
export async function test(src,fn,port=9566){
 const path='trial'+port+'.html'
 const js=(await build({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false,minify:true})).outputFiles[0].text
 fs.writeFileSync(path,fs.readFileSync('ui.html','utf8').replace('FONTDATA',fs.readFileSync('zy-title.woff2').toString('base64')).replace('GAMEJS',()=>js))
 const b=await launch({port,width:1280,height:720,headless:true})
 try{const page=await b.newPage();await page.setViewport(1280,720,{dpr:1})
 await page.goto(new URL(path,import.meta.url).href,{waitMs:660})
 await fn(page)
 const problems=page.consoleLogs().filter(x=>x.type==='error'||x.source==='exception')
 if(problems.length)throw Error(JSON.stringify(problems).slice(0,500))
 }finally{await b.close();fs.unlinkSync(path)}
}
export const inject=code=>fs.readFileSync('game.js','utf8').replace("reset();mode('menu');animate(last)",`
reset();mode('menu');window.requestAnimationFrame=()=>{}
const renderOnce=renderer.render.bind(renderer)
renderer.render=()=>{}
const run=(n,fps=60)=>{for(let i=0;i<n;i++)animate(last+1000/fps)}
const tap=k=>{key(k);lift(k)}
`+code)
