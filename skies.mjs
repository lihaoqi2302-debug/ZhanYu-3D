import fs from 'node:fs'
const skies=[]
for(const sky of ['dawn','moonrise','sunset']){
 const id='qwantani_'+sky+'_puresky'
 const r=await fetch('https://api.polyhaven.com/files/'+id,{headers:{'User-Agent':'ZhanYuGameArt/1.0'}})
 const {tonemapped:t}=await r.json()
 console.log(id,t)
 const reply=await fetch(t.url)
 if(!reply.ok)throw Error(reply.status)
 const b=Buffer.from(await reply.arrayBuffer())
 skies.push('data:image/jpeg;base64,'+b.toString('base64'))
}
fs.writeFileSync('skies.json',JSON.stringify(skies))
