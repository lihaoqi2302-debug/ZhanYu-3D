const fs=require('fs'),{g,attr,joints}=require('./inspect.cjs')
const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
let d={joints,map:g.extensions.VRM.materialProperties.map(m=>m.textureProperties._MainTex),textures:{},parts:[]}
for(let i of new Set(d.map))d.textures[i]=fs.readFileSync('base.vrm'+i+'.png').toString('base64')
for(let m of g.meshes){
 const p=m.primitives[0],part={attrs:{},indices:[]}
 for(let [k,a] of Object.entries(p.attributes))part.attrs[k]=encode(attr(a))
 if(p.targets)part.morph=[12,0,29,2].map(j=>encode(attr(p.targets[j].POSITION)))
 for(let q of m.primitives)part.indices.push([q.material,encode(Uint16Array.from(attr(q.indices)))])
 d.parts.push(part)
}
fs.writeFileSync('avatar.json',JSON.stringify(d))
