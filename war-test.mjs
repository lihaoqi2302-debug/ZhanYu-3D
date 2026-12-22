import {test,inject} from './harness.mjs'
const src=inject(`
window.checkWar=(i)=>{
 function check(ok,m){if(!ok)throw Error(m+' '+i)}
 tap('KeyY');check(warDialog.open,'dialog');tap('Digit'+(i+1))
 check(survivors().length===4&&new Set(survivors().map(fighterName)).size===4,'cast')
 check(hostile(p,e),'enemy')
 const mates=survivors().filter(a=>a!==p&&!hostile(a,p))
 if(i){const hp=mates[0].hp;brDamage(p,mates[0],999,30);check(mates[0].hp===hp,'ff')}
 run(35);nextTarget();check(hostile(p,e),'cycle');tap('KeyE');run(11);renderOnce(scene,cam)
 return [fighterName(p),fighterName(e),state,history,warDialog.open]
}
window.settle=()=>{
 run(60);pause();begin();run(6)
 for(const b of roster)if(b.hp&&hostile(p,b))brDamage(p,b,9999,20)
 if(state!=='over'||royale.rank!==1)throw Error('victory')
 const role=royale.role;begin();run(2)
 if(royale.role!==role)throw Error('retry')
 run(6600,30)
 if(state!=='over')throw Error('timeout '+JSON.stringify(survivors().map(a=>[a.action,a.hp,a.x,a.br.cd,a.age,a.br.break])))
 const result=[royale.rank,royale.seconds,p.hp,e.hp]
 back();run(3);if(royale||p.lubu||p.kind!==0)throw Error('back')
 return result
}
window.paint=()=>{run(2);renderOnce(scene,cam)}
`)
await test(src,async page=>{
 await page.eval('paint()');await page.screenshot('war-home.png')
 for(let i=0;i<4;i++){
 console.log(await page.eval('checkWar('+i+')'));await page.screenshot('war'+i+'.png')
 console.log(await page.eval('settle()'))
 }
},9765)

