const fs=require('fs'),b=fs.readFileSync('base.vrm'),g=require('./base.vrm.json'),off=b.readUInt32LE(12)+28
function attr(n){
 const a=g.accessors[n],v=g.bufferViews[a.bufferView],t=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType]
 return new t(b.buffer,off+v.byteOffset+(a.byteOffset||0)+b.byteOffset,a.count*({MAT4:16,VEC3:3,VEC2:2,VEC4:4,SCALAR:1})[a.type])
}
const joints=g.nodes.map(n=>n.translation?.slice()||[0,0,0])
g.nodes.forEach((n,i)=>{for(const j of n.children||[])joints[j]=joints[j].map((x,k)=>x+joints[i][k])})
if(process.argv[2]){
for(let m of [0,1,2]){
 const mesh=g.meshes[m],p=attr(mesh.primitives[0].attributes.POSITION)
 let sets={}
 for(const [j,pr] of mesh.primitives.entries()){
  let ids=attr(pr.indices)
  const range=(k,f)=>Math.round(100*f(...Array.from(ids,i=>p[i*3+k])))
  let bounds=[0,1,2].map(k=>[range(k,Math.min),range(k,Math.max)])
  if(m===2&&pr.material===11&&bounds[1][0]>100)continue
  const key=m+' '+pr.material+' '+bounds.join(' ');(sets[key]??=[]).push(j)
 }
 console.log(sets)
}
console.log(joints.slice(10,13),g.accessors[2],g.textures.map(i=>i.source))
}
module.exports={attr,g,joints}

