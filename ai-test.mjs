import {test,inject} from './harness.mjs'
const src=inject(`
window.duelAI=(i,fps)=>{
 const s=skillsAI[i]
 function beginTest(){back();choose(i);equip(0);begin();turn=1;ai=10;blinkCD=99;p.x.z=1;e.x.z=-1;e.dir=0;p.dir=PI;run(2,fps)}
 function check(x,l){if(!x)throw Error([i,l,fps,history,stats.dodge,stats.parry,p.hp,e.hp,e.age,e.wind])}
 beginTest()
 const cuts=[]
 for(let j=0;j<50;j++){
  slash(e,false);cuts.push(e.tempo)
  check(e.wind>=.41,'speed')
 }
 check(cuts.includes('快刀')&&cuts.includes('慢刀')&&!/(快刀){3}|(慢刀){3}/.test(cuts.join('')),'tempo')
 for(const defend of [false,true]){
  beginTest();e.hp-=20
  e.mind.cd=0;e.mind.beats=1;ai=0;run(1,fps)
  check(e.special===s,'cast')
  while(e.wind-e.age>.13)run(1,fps)
  if(defend)tap(s.red?'KeyK':'KeyL')
  run(Math.ceil(fps*.22),fps)
  check(defend?p.hp===100&&(s.red?stats.dodge:stats.parry):p.hp<100,'contact '+defend)
  if(i===3)check(e.hp===e.maxHp-(defend?20:8),'heal')
 }
 for(const type of ['敌闪避','敌弹反']){
  let seen=false
  for(let j=0;j<70&&!seen;j++){
   beginTest();tap('KeyJ');run(Math.ceil(fps*.25),fps)
   seen=history.includes(type)
   if(seen)check(e.hp===e.maxHp,'defended')
  }
  check(seen,type)
 }
 return [i,s.name,fps,cuts.filter(q=>q==='快刀').length]
}
window.previewAI=i=>{
 back();choose(i);equip(8);begin();ai=0;turn=2;e.mind.cd=0;e.mind.beats=1
 p.x.z=1.28;e.x.z=-1.28;run(1);run(Math.floor((e.wind-.18)*60));renderOnce(scene,cam)
}
`)
await test(src,async page=>{
 for(const fps of [20,60])for(let i=0;i<6;i++)console.log(await page.eval('duelAI('+i+','+fps+')'))
 if(process.argv.includes('--shots'))for(const i of [0,1,2,3,4,5]){
 await page.eval('previewAI('+i+')');await page.screenshot('boss'+i+'.png')
 }
},9711)
