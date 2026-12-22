import {test,inject} from './harness.mjs'
const src=inject(`
window.checkLoot=()=>{
 tap('KeyN')
 const r=royale,b=roster[0],ok=[]
 function check(x,msg){if(!x)throw Error(msg);ok.push(msg)}
 const clear=()=>{r.loot.length=0;lootRoot.clear()}
 let dists
 for(let n=0;n<140;n++){
  clear();r.supplySeed=n*7919+1;equip(n%10);laySupplies()
  const kits=r.loot.filter(it=>it.type===2)
  if(r.loot.length!==27||new Set(kits.map(it=>it.id)).size!==7||kits.some(q=>q.id===weapon))throw Error('kits '+n)
  for(const i of [0,1,2]){
   const d=cast.map(a=>min(...r.loot.filter(q=>q.type===i).map(q=>q.at.distanceTo(a.x))))
   if(max(...d)-min(...d)>1e-6)throw Error('spawn spread')
   dists??=[];dists[i]=+d[0].toFixed(3)
  }
  for(const x of r.loot)for(const y of r.loot)if(x!==y&&x.at.distanceTo(y.at)<3.4)throw Error('overlap')
 }
 clear();spawnDrop(V(),0)
 p.x.set(.94,0,0);b.x.set(-.45,0,0);p.hp=b.hp=56
 resolveSupplies();check(b.hp===80&&p.hp===56,'nearest AI wins')
 spawnDrop(V(),0);b.br.resupply=0;b.x.set(-.94,0,0);p.x.set(.45,0,0)
 resolveSupplies();check(p.hp===80&&b.hp===80,'nearest player wins')
 b.x.set(0,0,13);spawnDrop(V(),1);resolveSupplies()
 check(p.br.armor===24&&r.loot.length===1,'no double pickup')
 p.br.resupply=0;p.br.armor=56;resolveSupplies();check(r.loot.length===1,'small armor deficit')
 clear();p.hp=99;spawnDrop(V(),0);resolveSupplies();check(r.loot.length===1,'small HP deficit')
 p.hp=54;p.br.resupply=.88;resolveSupplies();check(p.hp===54,'hit lockout')
 clear();p.br.resupply=0;artCD=.85;spawnDrop(V(),3);resolveSupplies();check(artCD===.85,'small CD')
 artCD=7;resolveSupplies();check(artCD===4&&r.loot.length===0,'cooldown')
 clear();equip(4);ammo=1;refill=.7;spawnDrop(V(),2,7);tap('KeyX');tap('KeyX')
 check(weapon===4&&ammo===1&&artCD===4,'no ammo or CD reset')
 clear();r.radius=14;r.seconds=20;dropTrophy(b)
 check(r.loot.length===2&&r.loot.some(it=>it.type===2&&it.id===b.br.w),'trophy')
 const extra=r.loot.find(it=>it.type!==2);p.x.copy(extra.at);p.br.resupply=0;p.br.armor=20;resolveSupplies()
 check(p.br.armor===30,'small trophy')
 r.sent=true;r.seconds=32.5;r.nextDrop=39;maintainSupplies(1)
 check(!r.loot.length,'trophy expired')
 p.x.set(0,0,0);r.radius=11
 replenish();check(r.loot.length>0&&r.loot.length<=2&&r.loot.every(it=>it.type!==2&&it.at.length()<=8.61&&cast.every(a=>a.x.distanceTo(it.at)>=3.15)),'sparse restock')
 clear();spawnDrop(V(12,0,0),0);maintainSupplies(.2);r.seconds+=3;maintainSupplies(.2)
 check(!r.loot.length,'zone cleanup')
 r.radius=4;replenish();check(!r.loot.length,'late supply stop')
 back();tap('KeyN');key('KeyW');run(50);lift('KeyW')
 check(p.br.armor===42,'straight ahead armor')
 return {layouts:140,dists,ok}
}
`)
await test(src,async page=>console.log(await page.eval('checkLoot()')),9682)

