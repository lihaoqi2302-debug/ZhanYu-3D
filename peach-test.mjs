import fs from 'node:fs'
import {build} from 'esbuild'
import {launch} from './dev/cdp.mjs'
const src=fs.readFileSync('game.js','utf8').replace('reset();mode(\'menu\');animate(last)',`
reset();mode('menu')
window.trial=fps=>{
 const real=renderer.render
 renderer.render=()=>{}
 const raf=window.requestAnimationFrame
 window.requestAnimationFrame=()=>{}
 time=0;last=0;seed=428;mode('menu');newTour(3);equip(8);begin();let stages=[],failed=false,base=book.oaths
 let reacted=false,bad=0,grip=0,step=0
 for(let i=1;i<=fps*260;i++){
  const g=duelStatus()
  held.clear()
  if(state==='fight'&&!(pick===4&&!failed)){
    if(e.action==='hurt'||p.chain>0){
     if(g.distance>2.4)held.add('KeyW')
     if(p.action==='idle'&&g.distance<2.97)key('KeyJ')
    }else if((e.action==='cut'||e.action==='heavy')&&g.remain>0&&g.remain<.139&&p.action==='idle'){
      key(e.action==='heavy'?'KeyK':'KeyL')
    }
  }
  animate(i*1000/fps)
  if(state==='over'){
    stages.push([pick,wins.slice(),stats,roundLog.slice()])
    if(pick===4&&!failed){if(wins[1]!==2)throw Error('loss');failed=true}
    else if(wins[0]!==2)throw Error('duel '+pick+JSON.stringify(duelStatus()))
    if(pick===5)break
    begin()
  }
  for(const actor of [p,e]){
    actor.root.updateMatrixWorld(true)
    const wrist=actor.arms[0].hand.getWorldPosition(V())
    grip=max(grip,wrist.distanceTo(actor.sword.getWorldPosition(V())))
    if(!Number.isFinite(grip)||!Number.isFinite(actor.legs[0].ankle.getWorldPosition(V()).y))bad++
  }
  step=i
 }
 renderer.render=real;window.requestAnimationFrame=raf
 if(roundLog.length!==3||book.oaths!==base+1||bad||grip>.00001)throw Error(JSON.stringify({stages,bad,grip,base,book}));return {fps,stages,step,bad,grip,book}
}`)
const js=(await build({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false,minify:true})).outputFiles[0].text
fs.writeFileSync('trial.html',fs.readFileSync('ui.html','utf8').replace('GAMEJS',()=>js))
const b=await launch({port:9369,width:800,height:450,headless:true})
try{
const p=await b.newPage()
for(const fps of [20,30,60]){
await p.goto(new URL('trial.html?fps='+fps,import.meta.url).href,{waitMs:200})
console.log(JSON.stringify(await p.eval('trial('+fps+')')))
}
}finally{await b.close()}

