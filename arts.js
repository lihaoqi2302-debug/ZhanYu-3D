import * as T from 'three'

// Timing is in combat seconds. Contact and recovery use the same clock as the character rig.
export const arts=[
 {name:'听风返',cd:5,wind:.48,end:.78,tip:'架刀截金刀，弹开后自动追斩',color:0x72ffec},
 {name:'月留痕',cd:6,wind:.21,end:.58,tip:'撤步留阵，原地延迟交叉斩',color:0xb4a1ff},
 {name:'穿花舞',cd:7,wind:.15,end:.79,tip:'左右绕切四击，末击刷新闪避',color:0xff8cbd},
 {name:'断岳',cd:8,wind:.52,end:.99,tip:'砸出三段地裂，重创韧性',color:0xffad40},
 {name:'流星雨',cd:7,wind:.142,end:.85,tip:'滑步连投五刃，射完补满飞刀',color:0x77ffb2},
 {name:'锁龙',cd:6,wind:.24,end:.85,tip:'枪钩牵敌，破防后拉得更远',color:0xffdc7c},
 {name:'月蚀',cd:8,wind:.26,end:.64,tip:'悬刃连割，按攻击提前召回',color:0x69caff},
 {name:'仁心合璧',cd:8,wind:.22,end:.76,tip:'双剑交错，两击皆中回血',color:0xffbad9},
 {name:'青龙摆尾',cd:8,wind:.32,end:.94,tip:'旋身双扫，重削韧性',color:0x7fffd4},
 {name:'当阳喝',cd:7,wind:.21,end:.83,tip:'近身震慑，追身刺矛',color:0xff854d}
]

// Shared, disposable ground telegraphs for the delayed cut and the suspended blade.
export function sigil(scene,center,radius,color,vortex=false){
 const group=new T.Group()
 group.position.copy(center);group.position.y=.055;scene.add(group)
 const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:.83,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
 const ring=(r,w,a,span)=>{
  const mesh=new T.Mesh(new T.RingGeometry(r-w,r,64,1,a,span),mat)
  mesh.rotation.x=-Math.PI/2;group.add(mesh)
 }
 ring(radius,.016,0,Math.PI*2)
 for(let j=0;j<4;j++){
  ring(radius*.95,.058,j*Math.PI/2,.86)
  ring(radius*.88,.026,j*Math.PI/2+.9,.25)
 }
 const contracting=new T.Mesh(new T.RingGeometry(.982,1,72),mat)
 contracting.rotation.x=-Math.PI/2;group.add(contracting)
 const coils=[]
 if(vortex){
  for(let n=0;n<3;n++){
   const frame=new T.Group();group.add(frame)
   frame.position.y=1.14;frame.rotation.z=(n-1)*.39
   const arc=new T.Mesh(new T.RingGeometry(1.27-.06*n,1.34-.06*n,48,1,n*2.094,2.5),mat)
   arc.rotation.x=Math.PI/2;frame.add(arc);coils.push(arc)
  }
 }
 return {
  update(t){
   for(const [n,arc] of coils.entries())arc.rotation.z=t*(n===1?-14:13)
   group.rotation.y=t*2.6;contracting.scale.setScalar(radius*(1-t));mat.opacity=.52+.28*Math.sin(t*Math.PI)},
  dispose(){scene.remove(group);mat.dispose();group.traverse(mesh=>mesh.geometry?.dispose())}
 }
}

// The tether follows the solved spear tip even while the player leans into the pull.
export function makeHook(scene){
 const root=new T.Group(),head=new T.Group()
 scene.add(root);root.add(head)
 const light=new T.MeshBasicMaterial({color:0xffe098})
 const dark=new T.MeshStandardMaterial({color:0x225372,metalness:.48})
 const link=new T.Mesh(new T.CylinderGeometry(.022,.022,1,8),light)
 root.add(link)
 for(const side of [-1,1]){
  const barb=new T.Mesh(new T.ConeGeometry(.081,.51,5),light)
  barb.position.set(side*.104,0,-.19);barb.rotation.x=-Math.PI/2;barb.rotation.z=side*.47;head.add(barb)
 }
 const spike=new T.Mesh(new T.OctahedronGeometry(.145),dark)
 spike.scale.z=3.1;head.add(spike)
 const nodes=[]
 const gem=new T.OctahedronGeometry(.056)
 for(let i=0;i<14;i++){
  const m=new T.Mesh(gem,i%2?light:dark)
  nodes.push(m);root.add(m)
 }
 const axis=new T.Vector3(0,1,0)
 root.visible=false
 return function update(from,to){
  root.visible=!!to
  if(!to)return
  const v=to.clone().sub(from)
  link.position.lerpVectors(from,to,.5);link.scale.y=v.length()
  const count=Math.min(14,Math.floor(v.length()/.27))
  for(let i=0;i<nodes.length;i++){
   nodes[i].visible=i<count
   if(i<count)nodes[i].position.lerpVectors(from,to,(i+1)/(count+1))
  }
  link.quaternion.setFromUnitVectors(axis,v.normalize())
  head.position.copy(to);head.lookAt(to.clone().add(v))
 }
}
