import fs from 'node:fs'
import {build} from 'esbuild'
import {launch} from './dev/cdp.mjs'
const src=fs.readFileSync('game.js','utf8').replace("reset();mode('menu');animate(last)",`
reset();mode('menu');window.requestAnimationFrame=()=>{};animate(last+16)
window.check=(id,long,locked,fin)=>{
 choose(0);equip(id);begin();ai=10
 p.x.z=id===5&&long?3:1.12;e.x.z=-1.12
 if(!locked){wards=0;opening=5;seals()}
 const render=renderer.render
 renderer.render=()=>{}
 const run=n=>{for(let i=0;i<n;i++)animate(last+1000/60)}
 run(4)
 if(fin)defend(fin)
 key('KeyJ');if(long)run(30);held.clear()
 if(fin){run(fin===1?24:19)}else run(90)
 renderer.render=render
 if(fin)renderer.render(scene,cam)
 return [e.maxHp-e.hp,ammo,p.x.z,history.filter(x=>x==='命中').length]
}
`)
const js=(await build({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false,minify:true})).outputFiles[0].text
fs.writeFileSync('trial.html',fs.readFileSync('ui.html','utf8').replace('FONTDATA',fs.readFileSync('zy-title.woff2').toString('base64')).replace('GAMEJS',()=>js))
const b=await launch({port:9345,width:960,height:540,headless:true})
try{const p=await b.newPage();await p.setViewport(960,540,{dpr:1})
await p.goto(new URL('trial.html',import.meta.url).href,{waitMs:650})
await p.screenshot('menu.png')
for(let w=0;w<10;w++)for(let l=0;l<2;l++){
 const result=await p.eval('check('+w+','+l+',0,0)'),blocked=await p.eval('check('+w+','+l+',1,0)')
 console.log(w,l,result,blocked[0])
 if(!result[0]||!blocked[0])throw Error('weapon')
}
for(let i=1;i<=2;i++){console.log(await p.eval('check(1,0,0,'+i+')'));await p.screenshot('fin'+i+'.png')}
console.log(p.consoleLogs().slice(-2).map(e=>e.text?.slice(0,130)))
}finally{await b.close()}

