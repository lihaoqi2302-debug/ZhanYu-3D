import {test,inject} from './harness.mjs'
await test(inject(`
window.sim=(i,smart)=>{
 back();startBR(i);run(1)
 for(let t=0;t<2400&&state==='fight';t++){
 const incoming=roster.find(a=>a.hp>0&&hostile(p,a)&&threatensHero(a)&&!a.struck&&['cut','heavy'].includes(a.action)&&a.wind-a.age<.13&&insideStrike(a,p,a.action==='heavy'))
 const d=p.x.distanceTo(e.x)
 if(smart&&incoming&&!p.chain)tap(incoming.action==='heavy'||cos(p.dir-angle(p,incoming))<.15?'KeyK':'KeyL')
 else if(smart&&p.chain>0)tap('KeyJ')
 else if(t%4===0&&d<3.62)tap(smart&&artCD<=0?'KeyE':'KeyJ')
 if(d>2.42)key('KeyW');else lift('KeyW')
 run(1,30)
 }
 return [i,smart,royale.rank,p.hp,roster.map(a=>a.hp),stats,Math.round(royale.seconds)]
}
`),async page=>{for(const smart of [true,false])for(let i=0;i<4;i++)console.log(JSON.stringify(await page.eval('sim('+i+','+smart+')')))},9783)
