import {test,inject} from './harness.mjs'
const src=inject(`
window.stock=()=>{
 tap('KeyN')
 return cast.map(actor=>[fighterName(actor),...[1,0,2,3].map(k=>+min(...royale.loot.filter(a=>a.type===k).map(a=>a.at.distanceTo(actor.x))).toFixed(2))])
}
`)
await test(src,async page=>console.table(await page.eval('stock()')),9681)
