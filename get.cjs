const fs=require('fs')
async function download(name,url){
 if(!fs.existsSync(name)){
 const r=await fetch(url);console.log(r.status)
 if(!r.ok)return
 fs.writeFileSync(name,Buffer.from(await r.arrayBuffer()))
 }
 const b=fs.readFileSync(name)
 if(b.toString('utf8',0,4)!=='glTF')return console.log(b.slice(0,110).toString())
 const len=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+len))
 console.log(name,b.length,g.extensions.VRM?.meta||g.extensions.VRMC_vrm?.meta)
 console.log(g.meshes.map(m=>m.name),g.materials.map(m=>m.name))
 fs.writeFileSync(name+'.json',JSON.stringify(g))
 g.images.forEach((im,i)=>{const v=g.bufferViews[im.bufferView];fs.writeFileSync(name+i+'.png',b.subarray(28+len+v.byteOffset,28+len+v.byteOffset+v.byteLength))})
}
download('base.vrm','https://raw.githubusercontent.com/GY19A/jev-stage/14168affb0c187441c0fe5fe3e67fbaaa4b6d2cb/static/vrm/anime_girl.vrm').catch(console.error)

