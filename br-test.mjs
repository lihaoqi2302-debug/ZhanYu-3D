import {test,inject} from './harness.mjs'
const src=inject(`
window.checkBR=()=>{
 const result=[]
 function expect(v,k){if(!v)throw Error(k+' '+JSON.stringify(duelStatus()));result.push(k)}
 tap('KeyN');run(4)
 expect(survivors().length===7&&cast.every(a=>a.br.armor===24&&Number.isFinite(a.br.w)&&a.hp===100)&&royale.loot.length===27,'initial')
 const r=royale,first=e
 tap('KeyC');expect(first!==e,'switch')
 tap('KeyP');const now=r.seconds;run(5);expect(state==='pause'&&r.seconds===now,'pause');tap('KeyP')
 const moveTo=k=>{p.x.copy(r.loot.find(a=>a.type===k).at).setY(0);run(1)}
 moveTo(1);expect(p.br.armor===42,'armor')
 p.br.resupply=0;p.hp=53;moveTo(0);expect(p.hp===77,'hp')
 p.br.resupply=0;artCD=6;moveTo(3);expect(artCD<3.1,'skill')
 moveTo(2);const w=weapon;tap('KeyX');expect(w!==weapon,'loot')
 let count=r.loot.length;brDamage(p,e,500,0);expect(r.kills===1&&r.loot.length>count&&r.loot.length<=count+2&&r.loot.some(it=>it.origin==="trophy"&&it.type===2)&&survivors().length===6,'kill/drop')
 r.seconds=60;p.x.set(0,0,22);const hp=p.hp;run(11,20);expect(p.hp<hp&&r.radius<6,'circle damage')
 for(const a of roster)if(a.hp)brDamage(p,a,500,0)
 expect(r.rank===1&&state==='over','win')
 tap('KeyR');run(4);expect(survivors().length===7&&weapon===w&&royale.loot.length===27,'replay')
 for(let j=0;j<2000&&state==='fight';j++)run(1,20)
 result.push(duelStatus().battle)
 expect(royale.rank>1&&state==='over'&&cast.every(a=>Number.isFinite(a.x.length())),'simulated defeat')
 back();run(4);tap('KeyB');run(15)
 expect(!royale&&tour&&state==='fight'&&pick===3&&roster.filter(a=>a.root.visible).length===1,'return')
 return result
}
`)
await test(src,async page=>console.log(await page.eval('checkBR()')),9621)
