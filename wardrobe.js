import * as T from 'three'
import model from './avatar.json'
const decode=(s,Type)=>new Type(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
const loader=new T.TextureLoader()
const maps={}
for(const [i,str] of Object.entries(model.textures)){
 const tex=loader.load('data:image/webp;base64,'+str)
 tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;maps[i]=tex
}
maps[24]=maps[25]=maps[26]=maps[23]
const palettes=[
 ['#ecf6ff','#8294bc','#158783','#e5b568','#37caba'],
 ['#302143','#0b1024','#901433','#f6a646','#ea2443'],
 ['#717cef','#382673','#5e50aa','#68ebff','#57bcff'],
 ['#ffab52','#ab361f','#881e32','#ffcb6f','#ef9d24'],
 ['#594069','#1e1a30','#414e9a','#ffd8b2','#b37bc0'],
 ['#183e3a','#0b152a','#167055','#efc078','#3feabe'],
 ['#6a2833','#1a1426','#bd3624','#e78132','#ff7841']
,['#231423','#090818','#891322','#ffba43','#ff562c']]
function palette(i,m){
 const [hair,shadow,robe,metal,iris]=palettes[i]
 const col=m===5?'white':m===8?hair:m===2?'#281625':'white'
 const mat=new T.MeshLambertMaterial({map:maps[model.map[m]]||null,color:col,side:T.DoubleSide,alphaTest:.32})
 if(m===6)mat.alphaTest=.05; if(m===6||m===7||m===1||m===0)mat.emissive.set(0xffe5d9).multiplyScalar(.42),mat.emissiveMap=mat.map
 // Soft fill keeps the anime face readable below a bright overhead key light.
 if(m===7){mat.color.setScalar(.52);mat.emissive.set(0xffebeb).multiplyScalar(.625)}
 if(m===8)mat.visible=false
 if((m>=10||m===5)&&mat.map){
   mat.onBeforeCompile=shader=>{
    const vec=c=>'vec3('+new T.Color(c).toArray().map(n=>n.toFixed(5)).join(',')+')'
    let transfer=m===10?
      'float dye=clamp((texel.b-texel.r)*8.,0.,1.); diffuseColor.rgb=mix(texel,mix('+vec(robe)+'*.34,'+vec(robe)+'*1.7,texel.b),dye);':
      m===5?'diffuseColor.rgb='+vec(iris)+'*(.02+texel.r*1.6)+vec3(smoothstep(.78,1.,texel.r)*.75);':
      m===11?'diffuseColor.rgb=mix('+vec(shadow)+','+vec(hair)+',smoothstep(.075,.78,texel.r));':
      'diffuseColor.rgb='+vec(m===15?robe:metal)+'*(.48+texel.b*.76);'
    if(m===11){
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
        float edge = pow(1.0-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        outgoingLight += (vec3(.105,.095,.13)+diffuseColor.rgb*.25)*edge;
        #include <opaque_fragment>`)
    }
    if(i===2&&m===5){
      shader.vertexShader='varying float pupil;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pupil=position.x;')
      shader.fragmentShader='varying float pupil;\n'+shader.fragmentShader
      transfer+=' if(pupil<0.)diffuseColor.rgb=vec3(1.,.128,.46)*(.024+texel.r*1.58)+vec3(smoothstep(.78,1.,texel.r)*.7);'
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n vec3 texel=sampledDiffuseColor.rgb;'+transfer)
   }
   mat.customProgramCacheKey=()=>i+'-'+m
 }
 return mat
}
function attr(a,n){return new T.BufferAttribute(a,n)}
const parts=model.parts.map(({attrs,indices,morph})=>{
 const geo=new T.BufferGeometry()
 for(let [id,name,size] of [['POSITION','position',3],['NORMAL','normal',3],['TEXCOORD_0','uv',2],['WEIGHTS_0','skinWeight',4],['JOINTS_0','skinIndex',4]]){
   geo.setAttribute(name,attr(decode(attrs[id],id==='JOINTS_0'?Uint16Array:Float32Array),size))
 }
 if(morph){geo.morphTargetsRelative=true;geo.morphAttributes.position=morph.map(s=>attr(decode(s,Float32Array),3))}
 const ids=[]
 for(let i=0;i<indices.length;i++){
  let [m,str]=indices[i]
  if(m===8||m===13||m===12||m===14&&i<=99||m===9&&i===2)continue
  let a=decode(str,Uint16Array)
  if(m===9||m===10){
    const pos=geo.attributes.position,keep=[]
    for(let j=0;j<a.length;j+=3){
      let sleeve=true
      for(const id of a.subarray(j,j+3))if(Math.abs(pos.getX(id))<.125||pos.getY(id)<.84)sleeve=false
      if(!sleeve)keep.push(a[j],a[j+1],a[j+2])
    }
    a=keep
  }
  const last=geo.groups.at(-1)
  if(last?.materialIndex===m)last.count+=a.length
  else geo.addGroup(ids.length,a.length,m)
  ids.push(...a)
 }
 geo.setIndex(ids)
 return geo
})
export function wardrobe(a){
 const {root,hips,chest,head,arms,legs}=a,style=a.lubu?7:a.foe?a.kind+1:0
 const mats=model.map.map((_,m)=>palette(style,m))
 const nodes=[],inv=[],joint=model.joints
 const mat=()=>new T.Matrix4()
 const trans=(x,y,z)=>mat().makeTranslation(x,y,z)
 const rad=(n)=>mat().makeRotationZ(n)
 const local=(id,k,x=0,y=0,z=0)=>trans(x,y,z).multiply(mat().makeScale(-k,k,-k)).multiply(trans(...joint[id].map(v=>-v)))
 const torso=local(3,1.66,0,.01,0)
 const skull=local(12,2.30,0,-.12,0)
 for(let j=2;j<=103;j++){
   let node=chest,transform=torso
   if(j<=3)node=hips
   if(j>=12&&j<=31){node=head;transform=skull}
   if(j>=32&&j<=79){
     const side=j<56?1:-1,base=side===1?33:57
     const limb=arms[side===1?1:0]
     if(j>=base){
       const n=Math.min(2,j-base)
       node=[limb.arm,limb.elbow,limb.hand][n]
       transform=rad(-side*Math.PI/2).multiply(local(base+n,n===2?1.19:1.83))
     }
   }
   if(j>=80){
     const side=j<92?1:-1,base=side===1?80:92
     const {thigh,knee,ankle}=legs[side===1?1:0]
     const n=j-base
     if(n===0||n>1&&n<9){node=thigh;transform=local(base,1.57)}
     else if(n===1){node=knee;transform=local(base+1,1.46)}
     else{node=ankle;transform=local(base+9,1.42)}
   }
   nodes.push(node);inv.push(transform)
 }
 {
   a.tails=[-1,1].map(s=>{
    const node=new T.Group()
    node.position.set(.18*s,.142,0);head.add(node)
    nodes.push(node);inv.push(trans(-s*.18,-.142,0).multiply(skull))
    return node
   })
 }
 const skeleton=new T.Skeleton(nodes,inv)
 const meshes=parts.map((geo,k)=>{
   if(k===2){
     geo=geo.clone()
     const p=geo.attributes.position
     for(let i=0;i<p.count;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(Math.abs(x)>.076&&y<1.23){
       const k=T.MathUtils.smoothstep(Math.abs(x),.076,.109)
       if(style===2){
        p.setXYZ(i,x*(1+.48*k),y-Math.max(0,1.218-y)*.45*k,z+.055*k)
        const f=k*T.MathUtils.smoothstep(1.205-y,0,.124)
        geo.attributes.skinIndex.setXYZW(i,x>0?102:103,10,0,0)
        geo.attributes.skinWeight.setXYZW(i,f,1-f,0,0)
       }else{
        p.setXYZ(i,x*(1-k*.28),y+(1.22-y)*(style===1?.39:.19)*k,z+k*.084)
        const f=k*T.MathUtils.smoothstep(1.18-y,0,.181)
        geo.attributes.skinIndex.setXYZW(i,x>0?102:103,10,0,0)
        geo.attributes.skinWeight.setXYZW(i,f,1-f,0,0)
       }
      }
     }
   }
   const m=new T.SkinnedMesh(geo,mats);m.name=['face','costume','hair'][k]
   m.bind(skeleton,mat());m.frustumCulled=false
   root.add(m);return m
 })
 a.expression=meshes[0].morphTargetInfluences
}


