import {arts,sigil,makeHook} from './arts.js'
import {wardrobe} from './wardrobe.js'
import * as T from 'three'
import './audio.js'
const $=id=>document.getElementById(id),A=window.ZY.Audio,PI=Math.PI,TAU=2*PI,{sin,cos,abs,min,max}=Math,clamp=(a,b=0,c=1)=>min(c,max(b,a)),V=(...a)=>new T.Vector3(...a)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(44,1,.05,140),renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
document.body.prepend(renderer.domElement)
function resize(){renderer.setPixelRatio(min(devicePixelRatio,1.5,1680/innerWidth));renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
onresize=resize;resize()
scene.fog=new T.FogExp2(0x364c71,.024)
scene.background=new T.Color(0x182e52)
scene.add(new T.HemisphereLight(0xfff3e4,0x839ae0,1.95))
const sun=new T.DirectionalLight(0xffe3c6,2.1);sun.position.set(-6,9,4);scene.add(sun)
const rim=new T.DirectionalLight(0x86eaff,1.25);rim.position.set(1,4,-7);scene.add(rim)
let seed=971
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const mat=new Map(),cube=new T.BoxGeometry();let ball=new T.SphereGeometry(1,12,8)
function material(col){
 if(typeof col==='object')return col
 if(!mat.has(col))mat.set(col,typeof col==='string'&&col.startsWith('!')?new T.MeshBasicMaterial({color:col.slice(1)}):new T.MeshStandardMaterial({color:col,flatShading:false,roughness:.75}))
 return mat.get(col)
}
function put(parent,m,x,y,z){parent.add(m);m.position.set(x,y,z);return m}
const group=(p,x=0,y=0,z=0)=>put(p,new T.Group(),x,y,z)
function shape(p,geo,col,x,y,z,w=1,h=1,d=1){let m=put(p,new T.Mesh(geo,material(col)),x,y,z);m.scale.set(w,h,d);return m}
const box=(p,col,...a)=>shape(p,cube,col,...a),oval=(p,col,...a)=>shape(p,ball,col,...a)
const cones=new Map()
function cone(p,col,x,y,z,r1,r2,h,n=10){
 let id=[r1,r2,h,n].join()
 if(!cones.has(id))cones.set(id,new T.CylinderGeometry(r1,r2,h,n))
 return shape(p,cones.get(id),col,x,y,z)
}
function tex(size,fn){const c=document.createElement('canvas');c.width=c.height=size;fn(c.getContext('2d'),size);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
const glow=tex(128,(c,s)=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.24,'#ffffff70');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,s,s)})
function halo(p,x,y,z,size,color,intensity=.7){
 const m=put(p,new T.Sprite(new T.SpriteMaterial({map:glow,color,transparent:true,opacity:intensity,blending:T.AdditiveBlending,depthWrite:false,fog:false})),x,y,z);m.scale.setScalar(size);return m
}
const gold=0xe9ad51,ink=0x12172b,wood=0x78252a
const stages=[group(scene),group(scene),group(scene)],animations=[[],[],[]]
function terrain(index,build){
 const parent=stages[index],staticGeo=group(parent)
 build(staticGeo,parent,animations[index])
 batch(staticGeo)
}
function ring(p,r,width,col,x,y,z,segments=96){
 const m=shape(p,new T.RingGeometry(r-width,r,segments),col,x,y,z)
 m.rotation.x=-PI/2;return m
}
function horizon(stage,colors,stars){
 const t=tex(1024,(c,s)=>{
 const g=c.createLinearGradient(0,0,0,s)
 for(const [i,col] of colors)g.addColorStop(i,col)
 c.fillStyle=g;c.fillRect(0,0,s,s)
 for(let i=0;i<stars;i++){
 c.fillStyle='rgba(255,246,224,'+rand()*.8+')'
 c.fillRect(rand()*s,(.15+rand()*.4)*s,rand()*.95,.65)
 }
 })
 shape(stage,new T.SphereGeometry(93,64,48),new T.MeshBasicMaterial({map:t,side:T.BackSide,fog:false,depthWrite:false}),0,0,0).renderOrder=-5
}
function deck(p,geometry,t){
 const m=shape(p,geometry,new T.MeshStandardMaterial({map:t,roughness:.78}),0,0,0)
 m.rotation.x=-PI/2
 t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
}
function rippleTexture(){
 return tex(1024,(c,s)=>{
 c.fillStyle='#104157';c.fillRect(0,0,s,s)
 for(let i=0;i<6500;i++){
 c.fillStyle=i%2?'#03274270':'#72d9da38';c.fillRect(rand()*s,rand()*s,rand()*60,rand()*2)
 }
 })
}
function rough(c,s,count){
 for(let i=0;i<count;i++){c.fillStyle=i%2?'#04102024':'#d4c6b116';c.fillRect(rand()*s,rand()*s,rand()*9,1.5)}
}
function tower(g,x,z,levels,scale){
 const pag=group(g,x,-.4,z);pag.scale.setScalar(scale)
 for(let i=0;i<levels;i++){
 const w=1-i*.09,h=i*1.45
 box(pag,wood,0,h+.58,0,3*w,1.21,3*w)
 for(let k=0;k<4;k++){
 const wing=group(pag);wing.rotation.y=k*PI/2
 for(let j=-3;j<=3;j++)box(wing,'!#ffc77b',j*.38*w,h+.63,1.51*w,.275*w,.625,.06)
 box(wing,ink,0,h+.62,1.55*w,3*w,.067,.06)
 box(wing,ink,0,h+1.08,2*w,4.32*w,.14,.22)
 for(const side of [-1,1])box(wing,ink,side*2.25*w,h+1.2,2*w,.62,.14,.275).rotation.z=side*.4
 }
 cone(pag,0x112237,0,h+1.5,0,1.1*w,3.17*w,.89,4).rotation.y=PI/4
 }
 cone(pag,gold,0,levels*1.45+.86,0,.01,.13,1.72)
}
terrain(0,(g,p,anim)=>{
 horizon(p,[[0,'#041027'],[.36,'#113657'],[.485,'#5699aa'],[.54,'#285873'],[1,'#061027']],1200)
 const moon=shape(p,new T.SphereGeometry(4,48,32),new T.MeshBasicMaterial({color:0xffefd0,fog:false}),-45,10,-42)
 halo(p,-45,10,-42,28,0x9adeff)
 const lake=rippleTexture();lake.wrapS=lake.wrapT=T.RepeatWrapping;lake.repeat.set(8,8)
 const water=shape(g,new T.PlaneGeometry(122,122),new T.MeshBasicMaterial({map:lake}),0,-.35,0);water.rotation.x=-PI/2
 anim.push(t=>{lake.offset.x=.015*t;lake.offset.y=.002*t})
 const t=tex(1536,(c,s)=>{
 c.fillStyle='#100f18';c.fillRect(0,0,s,s)
 for(let y=0;y<s;y+=48){
 const b=rand()*10
 c.fillStyle='hsl('+(15+b)+',26%,'+(21+b*.67)+'%)';c.fillRect(0,y+2,s,45)
 c.fillStyle='#ffddaa40';c.fillRect(0,y+2,s,2)
 for(let i=0;i<100;i++){c.fillStyle=i%2?'#291b2480':'#f5c99124';c.fillRect(rand()*s,y+4+rand()*42,rand()*168,1)}
 for(let x=48+rand()*320;x<s;x+=376){c.fillStyle='#1a1722';c.fillRect(x,y,2,48);for(let k of [-8,8])c.fillRect(x+k,y+24,4,4)}
 }
 c.translate(768,768);c.strokeStyle='#edbe737a';c.lineWidth=3
 for(let r of [174,181,699,707,734]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
 for(let j=0;j<12;j++){
 c.rotate(PI/6);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(84,-76,0,-164);c.quadraticCurveTo(-84,-76,0,0);c.stroke()
 }
 })
 deck(g,new T.CircleGeometry(7.32,96),t)
 cone(g,0x371f20,0,-.25,0,7.32,7.34,.48,96)
 for(let i=0;i<36;i++){
  const a=i*TAU/36,x=sin(a),z=cos(a),r=22+rand()*19
  oval(g,0x113147,r*x,-1.8,r*z,5,2+rand()*4,6)
  const pier=group(i%3===0?p:g,7.14*x,0,7.14*z);pier.rotation.y=a
  cone(pier,wood,0,.13,0,.086,.097,.5)
  cone(pier,gold,0,.389,0,.095,.1,.04)
  if(i%3===0){
   box(pier,ink,0,.445,0,.33,.1,.33)
   box(pier,'!#ffbd60',0,.71,0,.24,.44,.24)
   cone(pier,ink,0,1,0,.07,.32,.2,4).rotation.y=PI/4
   const lamp=halo(p,7.14*x,.72,7.14*z,1.94,0xff892f)
   anim.push(()=>{
    const d=pier.position.distanceTo(cam.position)
    const fade=clamp((d-4.73)/1.7)
    pier.scale.y=.16+.84*fade;lamp.position.y=.72*pier.scale.y;lamp.material.opacity=.7*fade
   })
  }
 }
 for(let i=0;i<82;i++){
  const a=rand()*TAU,r=8+rand()*14,x=sin(a)*r,z=cos(a)*r
  box(g,wood,x,-.29,z,.45,.105,.45)
  box(g,'!#ffbb63',x,-.093,z,.31,.32,.31)
  for(let j=0;j<6;j++)box(g,'!#ad6942',x+rand()*.24,-.338,z+j*.13,.44*rand(),.009,.047)
 }
 tower(g,-4,-18,5,1.04);tower(g,18,5,4,1.25);tower(g,-15,12,3,1.27)
 for(const a of [.48,1.83,3.09,4.41,5.73]){
 const island=group(g,13*sin(a),-.5,13*cos(a))
 oval(island,0x223446,0,0,0,4,.74,3)
 cone(island,0x291728,0,2.1,0,.14,.46,4.3).rotation.z=.19
 for(let j=0;j<8;j++){
 const q=rand()*6-3,h=3+rand()*2.5
 cone(island,0x301c26,q/2,h-1,0,.08,.19,3.1).rotation.z=-q*.44
 for(let k=0;k<10;k++)oval(island,[0xbd3542,0x781d37,0xe65e38,0x9d1834][k%4],q+sin(k*2)*1.8,h+rand()-.58,rand()*4-2,.76+rand()*.63,.48,1.12)
 }
 }
})
terrain(1,(g,p,anim)=>{
 horizon(p,[[0,'#030418'],[.36,'#181242'],[.49,'#583c9c'],[.54,'#bc8ee5'],[.66,'#382b6d'],[1,'#070728']],5700)
 const planet=group(p,-33,10,-36);planet.rotation.z=.31
 const gas=tex(512,(c,s)=>{
 for(let i=0;i<s;i++){c.fillStyle='hsl('+(231+16*sin(i*.08))+',57%,'+(60+12*cos(i*.06)+3*rand())+'%)';c.fillRect(0,i,s,1)}
 })
 shape(planet,new T.SphereGeometry(7.45,64,42),new T.MeshStandardMaterial({map:gas,emissive:0x261354,fog:false}),0,0,0)
 for(let i=0;i<12;i++)ring(planet,10+i*.55,.09+rand()*.44,new T.MeshBasicMaterial({color:i%3?0xe3c2fd:0x81ccff,side:T.DoubleSide,transparent:true,opacity:.62,fog:false}),0,0,0).rotation.x=-1.34
 halo(p,-33,10,-36,42,0xb078ff)
 const base=tex(1536,(c,s)=>{
 const grad=c.createRadialGradient(768,768,0,768,768,820);grad.addColorStop(0,'#254472');grad.addColorStop(.8,'#171936');grad.addColorStop(1,'#502d91');c.fillStyle=grad;c.fillRect(0,0,s,s)
 rough(c,s,38000);c.translate(768,768)
 for(let i=0;i<480;i++){c.fillStyle='#ecf1ff77';c.fillRect(rand()*s-768,rand()*s-768,2,2)}
 for(let i=0;i<6;i++){
  c.rotate(TAU/6);c.strokeStyle='#9eaff689';c.lineWidth=2
  c.beginPath();c.moveTo(0,0);c.lineTo(754,0);c.lineTo(0,435);c.stroke()
  c.beginPath();c.moveTo(130,0);c.lineTo(283,52);c.lineTo(602,0);c.lineTo(283,-52);c.closePath();c.stroke()
  for(let j=0;j<9;j++){c.fillStyle='#d9bff6';c.fillRect(324+j*24,-2,4,4)}
 }
 for(let r of [96,108,425,432,628]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
 })
 deck(g,new T.CircleGeometry(8.25,6),base)
 cone(g,0x191d47,0,-.39,0,8.25,7.8,.77,6).rotation.y=PI/6
 for(let r of [8.2,7.8])ring(g,r,.042,'!#8adbff',0,.01,0,6)
 const spin=group(p)
 for(let j=0;j<4;j++){
  const orbit=shape(p,new T.TorusGeometry(24+j*3,.016,5,138),j%2?'!#949aff':'!#d2aaff',0,-2,0)
  orbit.rotation.x=1.32+.05*j;orbit.rotation.y=.14*j;orbit.rotation.z=.27*j
 }
 const line=[]
 for(let j=0;j<8;j++){
   let prev
   for(let k=0;k<6;k++){
    const a=TAU*j/8+k*.087,x=29*sin(a),z=29*cos(a),y=3.8+sin(j*2+k*4)*2
    oval(g,'!#dcd4ff',x,y,z,.074,.074,.074)
    if(prev)line.push(...prev,x,y,z)
    prev=[x,y,z]
   }
 }
 const skyLines=new T.BufferGeometry()
 skyLines.setAttribute('position',new T.Float32BufferAttribute(line,3))
 p.add(new T.LineSegments(skyLines,new T.LineBasicMaterial({color:0xdbc8ff,transparent:true,opacity:.48})))
 for(let i=0;i<18;i++){
 const a=i*TAU/18,r=12+rand()*7,x=sin(a)*r,z=cos(a)*r
 const ob=group(g,x,-2,z);ob.rotation.y=a
 cone(ob,0x151330,0,-2,0,.87,.01,4,6)
 cone(ob,'!#8368cf',0,.12,0,.88,.9,.065,6)
 const h=rand()*5.6+1.15
 cone(ob,0x27254d,0,h/2,0,.37,.87,h,6)
 cone(ob,'!#ac94ed',0,h,0,.41,.41,.095,6)
 cone(ob,0x534785,0,h+.8,0,.012,.356,1.54,6)
 box(ob,'!#71d9ff',0,h*.64,-.51,.042,h*.61,.044).rotation.x=.5/h
 if(i%3===0){
 const x=sin(a)*10.65,z=cos(a)*10.65
 const orb=group(p,x,2,z)
 shape(orb,new T.OctahedronGeometry(.43),'!#a8eaff',0,0,0,.66,1.5,.66)
 halo(orb,0,0,0,3.4,0x586fff)
 for(let j=0;j<2;j++)shape(orb,new T.TorusGeometry(.78+j*.22,.021,6,50),j?gold:'!#b5adff',0,0,0).rotation.y=j*1.26
 anim.push(t=>{orb.position.y=2+.43*sin(t+a);orb.rotation.set(t*.36+a,t*.56,a)})
 }
 const gem=shape(spin,new T.OctahedronGeometry(.23),0xa79ad9,x*1.6,1+rand()*8,z*1.6);gem.scale.y=2.5
 }
 anim.push(t=>spin.rotation.y=t*.027)
})
terrain(2,(g,p,anim)=>{
 horizon(p,[[0,'#170b22'],[.36,'#591837'],[.49,'#f2723c'],[.59,'#ffb14f'],[1,'#3f0b16']],0)
 const sunMat=new T.MeshBasicMaterial({color:0xffdc83,fog:false})
 shape(p,new T.SphereGeometry(5.6,48,32),sunMat,-39,6,-43)
 halo(p,-39,6,-43,38,0xff631b)
 const fireTexture=tex(256,(c,w)=>{
 const g=c.createLinearGradient(0,w,0,0);g.addColorStop(0,'#ffbe3d00');g.addColorStop(.14,'#ffd342');g.addColorStop(.42,'#ff6e12');g.addColorStop(1,'#fc482000')
 for(let i=0;i<26;i++){
  const x=35+rand()*183,h=48+rand()*185
  c.fillStyle=g;c.beginPath();c.moveTo(x-27,241)
  c.bezierCurveTo(x-44,166,x+27,171,x+8,245-h)
  c.bezierCurveTo(x+66,250-h*.47,x+34,163,x+9,241)
  c.fill()
 }
 c.fillStyle='#fff5aa';c.beginPath();c.ellipse(124,216,70,23,0,0,TAU);c.fill()
 })
 const lava=tex(1024,(c,s)=>{
 c.fillStyle='#ff6a13';c.fillRect(0,0,s,s)
 for(let i=0;i<3700;i++){
 c.fillStyle=['#8a170e80','#ffc52f88','#3e0e19cd','#ff3211ba'][i%4]
 c.fillRect(rand()*s,rand()*s,15+rand()*92,rand()*8)
 }
 })
 lava.wrapS=lava.wrapT=T.RepeatWrapping;lava.repeat.set(9,9)
 const river=shape(g,new T.PlaneGeometry(130,130),new T.MeshBasicMaterial({map:lava}),0,-1.08,0);river.rotation.x=-PI/2
 anim.push(t=>lava.offset.y=t*.048)
 const basalt=tex(1536,(c,s)=>{
 c.fillStyle='#221925';c.fillRect(0,0,s,s)
 for(let j=0;j<18;j++)for(let i=0;i<6;i++){
 const x=i*256-(j%2)*96,y=j*86
 c.fillStyle='hsl(245,11%,'+(17+9*rand())+'%)';c.fillRect(x,y,253,83)
 c.fillStyle='#ffffff23';c.fillRect(x,y,253,2)
 if(i===5&&j%2)c.fillRect(1440,y,96,83)
 }
 rough(c,s,56000)
 for(let side of [0,1]){
 c.save();if(side){c.translate(s,0);c.scale(-1,1)}
 c.fillStyle='#743129';c.fillRect(0,0,94,s)
 for(let x of [16,75,103]){c.fillStyle='#e28a43';c.fillRect(x,0,4,s)}
 for(let i=0;i<40;i++){
 let x=0,y=rand()*s;c.beginPath();c.moveTo(x,y)
 for(let j=0;j<7;j++){x+=10+rand()*45;y+=rand()*120-60;c.lineTo(x,y)}
 c.strokeStyle='#ec5c2aaa';c.lineWidth=2;c.stroke()
 }
 c.restore()
 }
 })
 deck(g,new T.PlaneGeometry(10.6,18),basalt)
 box(g,0x231723,0,-.65,0,10.6,1.28,18)
 for(let i=0;i<60;i++){
 const a=i*TAU/60,r=19+rand()*26,h=2+rand()*11
 cone(g,0x291426,sin(a)*r,h*.5-2,cos(a)*r,rand()*2,3+rand()*3,h,6).rotation.z=(rand()-.5)*.34
 }
 for(const sign of [-1,1]){
  const gate=group(g,0,0,sign*11)
  for(const s of [-1,1]){
   box(gate,ink,s*3,3.1,0,1.32,7.1,1.4)
   box(gate,0x6b2e27,s*3,5.9,0,1.85,.55,1.85)
   cone(gate,ink,s*3,7.85,0,.014,1.02,2.42,4)
   box(gate,'!#ff7327',s*3,2.64,-sign*.712,.17,5.28,.08)
   box(gate,0x871921,s*1.84,4.03,0,1.04,3.29,.065)
   box(gate,gold,s*1.84,3.82,-sign*.05,.51,.51,.052).rotation.z=.785
  }
  box(gate,ink,0,6.54,0,9.8,1.1,1.3)
  box(gate,gold,0,6.11,0,10,.12,1.4)
  for(let i=-4;i<=4;i++){
    const z=i*2,post=group(g,sign*5.15,0,z)
    box(post,ink,0,.24,0,.26,.58,.3);box(post,'!#ed7329',0,.473,0,.31,.066,.34)
    if(i<4)for(let j=0;j<9;j++){
     const link=shape(post,new T.TorusGeometry(.108,.025,5,12),0x715040,0,.385-.22*sin(j*PI/9),j*.222)
     link.rotation.set(-.24*cos(j*PI/9),PI/2,0);link.scale.x=1.42;if(j%2)link.rotateX(1.22)
    }
    if(i%2===0){
     const x=sign*8.55
     cone(g,ink,x,.098,z,.57,.8,2.6,6)
     cone(g,0x754028,x,1.45,z,.84,.49,.56,8)
     halo(p,x,2.06,z,4,0xff5310)
     for(let j=0;j<3;j++){
      const sm=new T.SpriteMaterial({map:fireTexture,blending:T.AdditiveBlending,transparent:true,opacity:.79,depthWrite:false})
      const flame=put(p,new T.Sprite(sm),x,2.28,z)
      anim.push(t=>{
       const q=t*5+j*2.09+z
       const h=1.5+.49*sin(q)+.23*cos(q*1.93)
       flame.position.y=1.57+h*.5;flame.position.x=x+.155*cos(q*.88)
       sm.rotation=.155*sin(q);flame.scale.set(1.53-j*.23,h,1)
      })
     }
    }
  }
 }
})
function constrain(v){
 if(royale)return v.clampLength(0,royale.war?10:23.56)
 if(pick===3)return v.clampLength(0,7.59)
 if(pick===4){
  let k=0
  for(let j=0;j<4;j++){const t=j*PI/4+PI/8;k=max(k,abs(v.z*cos(t)+v.x*sin(t)))}
  return k>7.62?v.multiplyScalar(7.62/k):v
 }
 if(pick===5){v.x=clamp(v.x,-4.67,4.67);v.z=clamp(v.z,-9.28,9.28);return v}
 if(pick===0)return v.clampLength(0,6.61)
 if(pick===2){v.x=clamp(v.x,-4.68,4.68);v.z=clamp(v.z,-8.33,8.33);return v}
 const k=max(abs(v.z),abs(v.x)*.8660254038+abs(v.z)*.5)
 if(k>6.57)v.multiplyScalar(6.57/k)
 return v
}
// Batch static geometry by shared material.
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
function batch(root){
 root.updateWorldMatrix(true,true);let inv=root.matrixWorld.clone().invert(),bins=new Map()
 root.traverse(m=>{if(m.isMesh){let a=bins.get(m.material)||[];a.push(m.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)));bins.set(m.material,a)}})
 root.clear();for(let [m,gs] of bins){if(gs.some(g=>!g.index))gs=gs.map(g=>g.index?g.toNonIndexed():g);root.add(new T.Mesh(mergeGeometries(gs),m));gs.forEach(g=>g.dispose())}
}
ball=new T.SphereGeometry(1,18,12)
const stars=group(scene)
const dust=new T.BufferGeometry()
const locations=[]
for(let j=0;j<360;j++){
 const theta=j*2.39996,rad=13+11*(.5+.5*sin(103*j))
 locations.push(rad*sin(theta),1+10*(.5+.5*cos(j*197)),rad*cos(theta))
}
dust.setAttribute('position',new T.Float32BufferAttribute(locations,3))
const dustMat=new T.PointsMaterial({size:.21,transparent:true,depthWrite:false,map:glow,color:0xd4baff,blending:T.AdditiveBlending})
stars.add(new T.Points(dust,dustMat))
const leaves=new T.InstancedMesh(new T.OctahedronGeometry(.058),material(0xef6243),200);scene.add(leaves)
const dummy=new T.Object3D()
function fall(t){for(const fn of animations[pick])fn(t);stars.visible=pick!==0;stars.rotation.y=t*.016;stars.position.y=sin(t*.51);for(let i=0;i<200;i++){
 dummy.position.set(sin(i*74)*10+sin(t+i),pick===2?(i*1.73+t*1.35)%8:8-(i*1.73+t*.65)%8,cos(i*34)*10);dummy.rotation.set(i+t,t*2+i,i);dummy.scale.set(pick===0?1:.39,.15,pick===2?.85:.45);dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix)
}leaves.instanceMatrix.needsUpdate=true}
// Cross sections are [height, half width, half depth, x offset, z offset] from top to bottom.
function loft(p,col,sections,n=16){
 const pos=[],uv=[],idx=[]
 const rings=sections.length
 for(let i=0;i<rings;i++){
 const [y,w,d,x=0,z=0]=sections[i]
 for(let j=0;j<n;j++){
 const a=j*TAU/n;pos.push(x+w*sin(a),y,z+d*cos(a));uv.push(j/n,i/rings)
 if(i){const k=i*n+j,l=i*n+(j+1)%n;idx.push(k-n,k,l,l,l-n,k-n)}
 }}
 for(let j=1;j<n-1;j++){const q=(rings-1)*n;idx.push(0,j,j+1,q,q+j+1,q+j)}
 const g=new T.BufferGeometry()
 g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 return shape(p,g,col,0,0,0)
}
function fillet(p,col,r,points){
 const path=new T.CatmullRomCurve3(points.map(a=>V(...a)))
 return shape(p,new T.TubeGeometry(path,12,r,6,false),col,0,0,0)
}
function plume(p,col,points){
 const curve=new T.CatmullRomCurve3(points.map(a=>V(...a.slice(0,3))))
 const rings=[]
 for(let i=0;i<=12;i++){
 const f=i/12,pt=curve.getPoint(f),h=f*(points.length-1),j=min(points.length-2,Math.floor(h)),w=T.MathUtils.lerp(points[j][3],points[j+1][3],h-j)
 rings.push([pt.y,w,w*.55,pt.x,pt.z])
 }
 return loft(p,col,rings,10)
}
// Three new battlefields share one set of modular ornaments, but have different floor plans.
import skies from './sky.json'
function peachWorld(k){
 const col=[0xdf84a4,0x156451,0xa32723][k],tile=[0x552d46,0x192c37,0x442430][k]
 stages.push(group(scene));animations.push([])
 terrain(k+3,(g,level,anim)=>{
  const sky=new T.TextureLoader().load(skies[k]);sky.colorSpace=T.SRGBColorSpace
  const dome=shape(level,new T.SphereGeometry(88,48,32),new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:false,color:[0xffe4fe,0x99dbea,0xffb074][k]}),0,-3,0)
  dome.renderOrder=-6;dome.rotation.y=[1.15,1.42,-1.86][k]
  const floor=tex(1024,(c,s)=>{
   c.fillStyle=['#433447','#152834','#36272b'][k];c.fillRect(0,0,s,s)
   const brick=k===2?32:k?64:128
   for(let i=0;i<s;i+=brick)for(let j=-1;j<s/brick;j++){
    const x=(j-(i/brick%2)*.5)*brick*(k===2?5:1)
    c.fillStyle=[['#976872','#956876','#986e79'],['#4c6268','#51666c','#465b65'],['#674034','#6f493c','#5d3b31']][k][Math.floor(rand()*3)]
    c.fillRect(x+1,i+1,brick*(k===2?5:1)-2,brick-2)
   }
   rough(c,s,17000)
   c.translate(512,512);c.strokeStyle='#f4d59f90';c.lineWidth=2
   if(k===2)c.scale(1,.54)
   for(let r of [87,100,188,201,389,395]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
   const n=[5,8,12][k]
   for(let j=0;j<n;j++){
    c.rotate(TAU/n);c.beginPath();c.moveTo(0,-44)
    c.quadraticCurveTo(-146,-184,0,-231);c.quadraticCurveTo(146,-184,0,-44);c.stroke()
    c.fillStyle='#ffdf928f';c.fillRect(-4,-261,8,22)
   }
  })
  const geometry=k===0?new T.CircleGeometry(8.35,96):k===1?new T.CircleGeometry(8.86,8):new T.PlaneGeometry(10.8,20)
  deck(g,geometry,floor)
  if(k<2){
    cone(g,tile,0,-.45,0,k?8.86:8.35,k?8.96:8.5,.87,k?8:96)
    ring(g,k?8.28:7.88,.07,gold,0,.016,0,k?8:96)
  }else{
    box(g,wood,0,-.46,0,10.8,.9,20)
    for(const s of [-1,1]){
     box(g,0x45272a,s*5.28,.12,0,.24,.32,20)
     for(const h of [.48,.82])box(g,0x7c3126,s*5.27,h,0,.16,.13,20)
     for(let j=-5;j<=5;j++){
      box(g,wood,s*5.27,.58,j*1.93,.26,1.22,.26);cone(g,gold,s*5.27,1.25,j*1.93,.026,.238,.22,4)
     }
    }
  }
  const lake=rippleTexture();lake.wrapS=lake.wrapT=T.RepeatWrapping;lake.repeat.set(10,10)
  shape(g,new T.PlaneGeometry(104,104),new T.MeshBasicMaterial({map:lake,color:[0xffbfda,0x93dace,0xef7454][k]}),0,k===2?-2.18:-.75,0).rotation.x=-PI/2
  anim.push(t=>lake.offset.x=.013*t)
  for(let j=0;j<34;j++){
    const a=j*TAU/34,r=26+rand()*14,h=(k===1?6:2)+7*rand()
    cone(g,k===0?0x826580:k===1?0x1b3542:0x713838,r*sin(a),-2,r*cos(a),.6,6,h*1.7,7).rotation.z=.21*sin(j)
  }
  function pavilion(x,z,angle,wide){
    const roof=group(g,x,-.55,z);roof.rotation.y=angle;roof.scale.setScalar(wide)
    for(let s of [-1,1]){
     for(let t of [-1,1]){
      cone(roof,wood,2.7*s,2.49,1.17*t,.18,.22,5.4)
      cone(roof,gold,2.7*s,4.7,1.17*t,.24,.24,.14)
     }
     for(let j=0;j<4;j++){
      const y=4.9+j*.24
      box(roof,tile,0,y,s*(1.48-j*.39),7.96-j*.31,.27,.52).rotation.x=s*.35
      for(let a of [-1,1])box(roof,tile,a*(4.38-j*.15),y+.23,s*(1.5-j*.39),1.52,.25,.52).rotation.z=a*.38
     }
     box(roof,gold,0,4.72,s*1.69,8,.062,.06)
    }
    box(roof,wood,0,4.48,0,7.8,.43,2.76)
    box(roof,gold,0,5.92,0,6.84,.1,.15)
  }
  function flag(x,z,y,angle){
   const stand=group(g,x,y,z);stand.rotation.y=angle
   cone(stand,wood,0,2.29,0,.045,.065,5.7);cone(stand,gold,0,5.27,0,.004,.14,.38,6)
   box(stand,gold,0,4.95,0,1.68,.076,.08)
   const print=tex(256,(c,s)=>{
    c.fillStyle=['#8a3649','#125340','#4a1725'][k];c.fillRect(0,0,s,s)
    c.strokeStyle='#f9c879';c.lineWidth=5;c.strokeRect(9,7,238,242)
    c.scale(1,.58);c.fillStyle='#ffd994';c.font='bold 172px KaiTi,serif';c.textAlign='center';c.fillText('刘关张'[k],128,282)
    c.lineWidth=2;c.beginPath();c.arc(128,219,106,0,TAU);c.stroke()
   })
   const cloth=shape(level,new T.PlaneGeometry(1.36,2.65,9,12),new T.MeshBasicMaterial({map:print,side:T.DoubleSide}),x,y+3.55,z)
   cloth.rotation.y=angle
   const attr=cloth.geometry.attributes.position
   anim.push(t=>{for(let j=0;j<attr.count;j++){
     const v=(1.325-attr.getY(j))*.377
     attr.setZ(j,v*(.29*sin(4*t+v*8+x+attr.getX(j))+.46))
   }attr.needsUpdate=true;cloth.geometry.computeBoundingSphere()})
  }
  if(k===0){
   for(let j=0;j<17;j++){
    const a=j*TAU/17,r=11+rand()*3
    const tree=group(g,sin(a)*r,-.63,cos(a)*r);tree.rotation.y=a
    tree.scale.setScalar(.77+rand()*.49)
    fillet(tree,0x452535,.31,[[0,0,0],[.31,1.6,0],[-.48,2.67,0],[.27,4.34,0]])
    for(let i=-2;i<=2;i++){
     const h=3.98+.93*rand()-abs(i)*.47
     fillet(tree,0x452535,.105,[[0,1.96,0],[i*.52,h-.56,0],[i*1.08,h,.1]])
     for(let n=0;n<7;n++){
      const site=V(i*1.06+rand()*.93,h+rand()*.94,rand()*1.9-.83)
      shape(tree,new T.IcosahedronGeometry(.59+rand()*.45,0),[0xbd527f,0xef82a6,0xffafbc,0xf9c5cc][(n+j)%4],site.x,site.y,site.z,1.48,.82,1.18)
     }
    }
   }
   pavilion(0,-16,0,1.43);pavilion(-15,4,1.57,1)
  }else if(k===1){
   for(let j=0;j<8;j++){
     const wall=group(g);wall.rotation.y=(j+.5)*PI/4
     box(wall,0x334552,0,.42,14,12,4.8,2.1)
     for(let l=-4;l<=4;l++)box(wall,0x314b58,l*1.38,3.12,14,.84,.8,2.14)
     if(j%2===0)pavilion(14*sin(j*PI/4),14*cos(j*PI/4),j*PI/4,1.52)
   }
   const moon=shape(level,new T.CircleGeometry(3.3,64),'!#e6fff0',-7,9,-25)
   moon.lookAt(0,0,0);halo(level,-7,9,-24,19,0x72fbdc,.65)
  }else{
   for(let j=0;j<2;j++){
    const s=j?1:-1
    pavilion(0,14*s,0,1.36)
    for(let i=0;i<9;i++){
     const x=s*(12+rand()*8),z=rand()*31-16
     box(g,tile,x,-.14,z,2.7,1.36,6)
     cone(g,wood,x,2.11,z,.05,.11,6)
     box(g,col,x,3.2,z,2.77,3.08,.12).rotation.y=.38
     for(let h=0;h<4;h++)box(g,gold,x,1.9+h*.79,z,2.81,.045,.15).rotation.y=.38
    }
   }
  }
  for(const s of [-1,1])for(const t of [-1,1]){
   flag(s*(k===2?4.66:5.65),t*(k===2?10.84:8.8),0,t===1?PI:0)
   const x=s*(k===2?6.4:7.59),z=t*(k===2?6.68:4.44)
   cone(g,ink,x,.01,z,.29,.45,1.83)
   cone(g,gold,x,1.13,z,.47,.22,.47)
   const lamp=oval(level,k===1?'!#a8ffe7':'!#ffb44c',x,1.55,z,.24,.39,.24)
   halo(level,x,1.55,z,2.73,k===1?0x55ffbb:0xff9248)
   anim.push(t=>lamp.scale.y=.46+.072*sin(t*11+x))
  }
 })
}
const worldSeed=seed
for(let k=0;k<3;k++)peachWorld(k)
seed=worldSeed

// The grip is the local origin. Blade lengths and trail endpoints use the same +Z axis.
function imperialWeapon(g,id,off=false){
 const jade=id===8,blade=id===7,tone=blade?(off?0x783c65:0x243a77):jade?0x086450:0xa32b27
 const glow=blade?(off?'!#ffb6c7':'!#98dbff'):jade?'!#91ffcd':'!#ff8147'
 const shaft=(z,h,r,col)=>{const m=cone(g,col,0,0,z,r,r,h,12);m.rotation.x=PI/2;return m}
 const rim=(z,r=.058)=>shaft(z,.043,r,gold)
 const length=blade?.65:jade?2.53:2.75
 shaft(blade?0:.36,length,.046,tone)
 for(let j=0;j<12;j++)shaft(j*.044-.28,.016,.049,j%3?ink:gold)
 if(blade){
  const l=off?1.52:1.86
  rim(.23);rim(-.286)
  shape(g,new T.TorusGeometry(.086,.017,6,24),gold,0,0,-.38).rotation.y=PI/2
  for(let s of [-1,1]){
   fillet(g,gold,.036,[[0,0,.23],[0,s*.16,.3],[0,s*.24,.218],[0,s*.28,.29]])
   oval(g,glow,0,s*.152,.28,.045,.058,.062)
  }
  const flat=group(g);flat.rotation.x=PI/2
  loft(flat,0xf1e5ce,[[l,.002,.003],[l-.22,.026,.065],[.27,.033,.092]],6)
  loft(flat,tone,[[l-.08,.001,.003],[l-.27,.033,.032],[.29,.046,.052]],6)
  fillet(flat,glow,.009,[[.036,.31,0],[.033,1,0],[.016,l-.17,0]])
  for(let i=0;i<4;i++)box(flat,gold,0,.39+.085*i,0,.093,.041,.041).rotation.x=.78
 }else{
  for(const z of [-.82,-.71,.51,.58,1.14,1.27,1.52])rim(z,.063)
  for(let j=0;j<9;j++)shaft(.7+j*.04,.017,.05,0x0f262f)
  cone(g,gold,0,0,-.908,.079,.003,.39,7).rotation.x=PI/2
  const base=group(g);base.rotation.x=PI/2
  if(jade){
   // Swept blade with a gilded spine, a flared heel and a luminous bevel.
   const path=[[1.47,.01,.022],[1.56,-.18,.12],[1.7,-.26,.139],[1.79,-.25,.045],[1.92,-.31,.131],[2.15,-.336,.138],[2.37,-.285,.09],[2.58,-.136,.012],[2.76,.116,.117]]
   for(let j=0;j<3;j++){
    const pos=[],idx=[]
    for(const [z,l,r] of path){
     const f=j===0?0:j===1?.18:.82,h=j===0?.18:j===1?.82:1
     for(const s of [-1,1]){
      pos.push(s*(j===0?.006:.046),z,T.MathUtils.lerp(l,r,f),s*(j===2?.032:.046),z,T.MathUtils.lerp(l,r,h))
     }
     const i=pos.length/3-4
     if(i)for(const [a,b] of [[0,1],[1,3],[3,2],[2,0]])idx.push(i-4+a,i-4+b,i+a,i+a,i-4+b,i+b)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2))
    geo.setIndex(idx);geo.computeVertexNormals()
    const ma=new T.MeshStandardMaterial({color:[0xe7fff9,0x1f766f,0xecad53][j],side:T.DoubleSide,metalness:.28,roughness:.46})
    shape(base,geo,ma,0,0,0)
   }
   for(const s of [-1,1]){
    fillet(base,gold,.016,[[s*.055,1.61,-.035],[s*.055,1.87,-.12],[s*.055,2.04,.018],[s*.055,2.24,-.135],[s*.055,2.48,-.048]])
    oval(base,0x136052,s*.052,1.525,0,.088,.172,.124)
    oval(base,glow,s*.127,1.558,-.055,.02,.039,.03)
    fillet(base,gold,.023,[[s*.071,1.49,0],[s*.132,1.61,.078],[s*.157,1.79,.114]])
   }
   for(let j=0;j<3;j++)shape(base,new T.TorusGeometry(.072,.012,6,18),gold,0,1.88+j*.164,.176).rotation.y=PI/2
  }else{
   const waves=[]
   for(let j=0;j<=28;j++){
    const t=j/28
    waves.push([2.98-t*1.4,.009+t*.032,.005+sin(PI*t)**.52*.093,0,.086*sin(t*PI*5)])
   }
   loft(base,0xabb8c8,waves,8)
   for(const s of [-1,1])fillet(base,glow,.014,waves.map(([y,w,d,x,z])=>[s*w,y,z]))
   for(const s of [-1,1])fillet(base,gold,.035,[[0,1.5,0],[0,1.66,s*.195],[0,1.91,s*.119]])
   for(let j=0;j<9;j++){
    const a=j*TAU/9
    plume(base,j%2?0xc72927:0xe75427,[[0,1.62,0,.049],[.112*cos(a),1.41,.112*sin(a),.042],[.157*cos(a),1.08+.062*sin(a*2),.19*sin(a),.001]])
   }
  }
 }
 batch(g);return g
}
function generalDress(k,crest,chest,arms,accent,gem,extras){
 const liu=k===3,guan=k===4
 const silk=liu?0xe7e2f6:guan?0x096144:0x302433
 const base=group(chest)
 for(let s of [-1,1]){
  const pad=group(arms[s===1?1:0].arm)
  for(let j=0;j<(liu?2:3);j++){
   const h=.086-.064*j,w=(liu?.143:guan?.174:.198)-.012*j
   cone(pad,j%2?accent:silk,0,h,0,w*.66,w,.098,10)
   cone(pad,gold,0,h-.044,0,w,w*.96,.016,10)
  }
  if(k===5)for(let j=0;j<3;j++)cone(pad,0xf8dea1,s*(.067+.041*j),.139-.035*j,.09,.002,.046,.186,5).rotation.z=-s*(.59+.16*j)
  batch(pad)
  fillet(base,gold,.015,[[s*.212,.48,.134],[s*.147,.379,.207],[0,.28,.204]])
  if(!liu)oval(base,silk,s*.097,.401,.101,.15,.15,.132)
  if(liu){
   for(let j=0;j<3;j++)plume(crest,j%2?gold:0xfff6da,[[s*.157,.128,.106,.027],[s*(.223+.024*j),.179+j*.03,.045,.035],[s*(.282+.039*j),.28+j*.02,-.103,.001]])
   fillet(crest,gold,.007,[[.18*s,.13,.09],[.205*s,.05,.107],[.215*s,-.112,.084]])
   oval(crest,gem,.216*s,-.133,.084,.017,.044,.018)
  }else if(guan){
   const flap=group(crest,s*.135,.168,-.113)
   plume(flap,accent,[[0,.061,0,.07],[s*.127,.031,-.053,.054],[s*.236,.073,-.17,.004]])
   const sash=group(chest,s*.138,.62,-.17)
   plume(sash,accent,[[0,.04,0,.052],[s*.13,-.36,-.086,.053],[s*.29,-.81,-.14,.047],[s*.38,-1.27,-.21,.002]])
   extras.push({node:sash,s,base:.31,tilt:.12})
  }else{
   oval(crest,0x332333,.2*s,.203,-.042,.139,.154,.132)
   for(let j=0;j<4;j++){
    const flame=group(crest,s*(.12+.031*j),.184,-.1)
    flame.rotation.z=-s*.165*(j+1)
    plume(flame,j%2?0xa52c20:0xf17731,[[0,0,0,.045],[s*.045,.164,-.01,.058],[s*.046,.39-.062*j,-.21,.002]])
   }
   fillet(crest,gold,.016,[[s*.23,.15,-.02],[s*.19,.244,.069],[s*.131,.24,.117]])
  }
 }
 if(liu){
  oval(crest,0x2c1c36,0,.315,-.106,.121,.159,.107)
  cone(crest,gold,0,.376,-.088,.094,.082,.097,12)
  box(crest,gold,0,.37,-.085,.388,.016,.016)
  for(let j=-2;j<=2;j++)cone(crest,gold,j*.05,.262,.134,.004,.042,.155-.03*abs(j),6)
 }else if(guan){
  loft(crest,silk,[[.424,.151,.107,0,-.043],[.336,.202,.164,0,-.021],[.207,.226,.189],[.16,.219,.185]],24)
  loft(crest,gold,[[.211,.228,.193],[.187,.226,.194]],24)
  fillet(crest,gold,.011,[[-.145,.417,0],[0,.371,.135],[.145,.417,0]])
 }else{
  loft(crest,accent,[[.217,.206,.181],[.147,.212,.192]],22)
  for(let s of [-1,1])fillet(crest,gold,.012,[[0,.141,.193],[s*.094,.182,.182],[s*.194,.172,.069]])
 }
 oval(crest,gold,0,.189,.193,.046,.064,.026)
 oval(crest,gem,0,.189,.214,.029,.044,.018)
 batch(base)
}


const face=0xffc2a4,boots=0x142034
function fighter(foe,kind=0,lu=false){
 const root=group(scene),hips=group(root,0,.94,0),chest=group(hips),head=group(chest,0,.851,0)
 const [hair,light,low,accent,cloth,gem]=lu?[0x211528,0x513143,0x100e1c,0x99151d,0x20131b,"!#ff7435"]:!foe?[0xe4eff9,0xfffafa,0x92b3d7,0x04767b,0xfff4de,'!#87fff4']:[
 [0x24203b,0x493856,0x18152e,0xad193b,0x301932,'!#ff6a66'],
 [0x5360cf,0x9ab3ff,0x363588,0x6434a7,0xcfdbff,'!#f7a4ff'],
 [0xe57732,0xffb76d,0x9d3823,0x842934,0x19172c,'!#ffcd70'],[0x584062,0xf1bdb9,0x30213e,0x465798,0xffe2bf,'!#ffc6d8'],[0x193236,0x26847a,0x162333,0x116441,0x234035,'!#88ffcd'],[0x55222c,0xd03c21,0x211a2f,0xa52d22,0x292430,'!#ff994f']][kind]
 const legs=[],arms=[],locks=[],coat=[]
 const trail=new T.Mesh(new T.PlaneGeometry(.03,1),new T.MeshBasicMaterial({color:foe?0xff6872:0x89ffff,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}))
 scene.add(trail)
 const shade=new T.MeshBasicMaterial({map:glow,color:0x010415,transparent:true,depthWrite:false})
 shape(root,new T.PlaneGeometry(2.1,1.2),shade,0,.011,0).rotation.x=-PI/2
 const skirt=group(hips)
 for(const s of [-1,1]){
  const thigh=group(hips,s*.118,0,0),knee=group(thigh,0,-.455,0),ankle=group(knee,0,-.45,0)
  const footShadow=shape(root,new T.PlaneGeometry(.62,.68),shade,0,.017,0);footShadow.rotation.x=-PI/2
  legs.push({thigh,knee,ankle,footShadow,s})
  const arm=group(chest,.215*s,.481,0),elbow=group(arm,0,-.32,0),hand=group(elbow,0,-.325,0)
  arms.push({arm,elbow,hand,s})
  const tail=group(hips,s*.159,.057,-.114)
  loft(tail,accent,[[0,.074,.032],[-.26,.116,.034,.051*s,-.069],[-.55,.114,.026,.079*s,-.122],[-.77,.099,.017,.13*s,-.13],[-.852,.002,.006,.212*s,-.128]])
  fillet(tail,gold,.009,[[s*.065,0,0],[s*.153,-.26,-.068],[s*.19,-.55,-.12],[s*.224,-.766,-.127]])
  tail.rotation.z=s*.23;coat.push(tail)
 }
 const extras=[]
 const brooch=(g,x,y,z,scale,col)=>{
  const a=group(g,x,y,z);a.scale.setScalar(scale)
  for(let i=0;i<4;i++){
   const ray=group(a);ray.rotation.z=i*PI*.5
   cone(ray,gold,0,.033,0,.001,.028,.066,4)
  }
  oval(a,col,0,0,.009,.021,.031,.015)
 }
 if(!foe){
  for(const s of [-1,1]){
   const scarf=group(hips,s*.163,.103,-.165)
   loft(scarf,cloth,[[0,.047,.021],[-.25,.069,.02,s*.09,-.15],[-.52,.084,.016,s*.19,-.19],[-.684,.004,.005,s*.266,-.145]])
   fillet(scarf,gold,.008,[[s*.046,0,0],[s*.159,-.25,-.15],[s*.27,-.52,-.19],[s*.266,-.681,-.145]])
   batch(scarf);extras.push({node:scarf,s,base:.21,tilt:.18})
   const panel=coat[s===1?1:0]
   for(let j=0;j<4;j++){
    const x=s*(.06+j*.016),y=-.43-j*.075,z=-.157-j*.004
    fillet(panel,j===3?gem:gold,.006,[[x-.072,y+.024,z],[x,y-.03,z-.012],[x+.072,y+.024,z]])
   }
   batch(panel)
  }
 }else if(kind===0){
  for(let s of [-1,1]){
   const clothEnd=group(chest,s*.103,.536,-.155)
   plume(clothEnd,accent,[[0,.01,0,.049],[s*.179,-.171,-.17,.067],[s*.313,-.33,-.23,.05],[s*.363,-.59,-.45,.004]])
   extras.push({node:clothEnd,s,base:.46,tilt:.14})
  }
 }else if(kind===1){
  for(let s of [-1,1]){
   const charm=group(hips,s*.242,.064,.053)
   fillet(charm,gold,.005,[[0,0,0],[s*.08,-.08,.036],[s*.202,-.236,.047]])
   brooch(charm,s*.216,-.258,.048,1.08,gem)
   batch(charm);extras.push({node:charm,s,base:.18,tilt:.08})
  }
 }else{
  const cape=group(chest,0,.532,-.109)
  loft(cape,[0,0,0x8d1631,0x495390,0x15634c,0x561c21][kind],[[0,.189,.058],[-.19,.316,.058,0,-.063],[-.492,.372,.072,0,-.141],[-.835,.42,.085,0,-.17],[-1.095,.46,.093,0,-.22],[-1.225,.39,.06,0,-.228]])
  for(let s of [-1,1]){
   fillet(cape,gold,.014,[[s*.199,0,0],[s*.308,-.194,-.066],[s*.37,-.48,-.145],[s*.449,-1.08,-.22],[s*.387,-1.221,-.227]])
  }
  batch(cape);extras.push({node:cape,s:0,base:.27,tilt:0});coat.forEach(g=>g.scale.y=.58)
 }
 if(kind!==1)for(let j=0;j<9;j++)locks.push(group(head))
 const crest=group(head,0,-.07,0),belt=group(hips,0,.083,0)
 const white=0xffedcb,dark=0x1a1b35
 for(const s of [-1,1]){
   const {arm,elbow,hand}=arms[s<0?0:1]
   const {knee,ankle}=legs[s<0?0:1]
   // Plate edges overlap the sleeve seams even during the overhead strike.
   const Paul=group(arm,s*.017,0,0),rows=kind===2?4:2
   for(let i=0;i<rows;i++){
    const h=.045-.057*i,w=(kind===2?.176:.132)-i*.01
    cone(Paul,i%2===0?(!foe?cloth:dark):accent,0,h,0,w*.64,w,.079,10)
    cone(Paul,gold,0,h-.036,0,w,w*.98,.012,10)
   }
   brooch(Paul,0,.006,kind===2?.159:.121,.67,gem)
   batch(Paul)
   oval(elbow,dark,0,0,0,.086,.086,.086)
   const cuff=group(elbow)
   loft(cuff,dark,[[0,.091,.093],[-.06,.102,.1],[-.118,.098,.097],[-.245,.079,.078],[-.31,.072,.071]])
   for(const y of [-.064,-.114,-.264]){
     const w=y<-.18?.073:.101
     cone(cuff,y===-.114?accent:gold,0,y,0,w,w*.98,y===-.114?.062:.013,14)
   }
   brooch(cuff,0,-.178,.085,.48,gem);batch(cuff)
   oval(hand,dark,0,-.018,0,.067,.076,.066)
   for(let n=-1;n<3;n++)oval(hand,0x373343,-s*.047,-.022*n,.017,.035,.019,.044)
   oval(hand,0x423443,s*.01,.012,.052,.031,.046,.024)
   const upper=group(arm)
   loft(upper,foe?0x362943:accent,[[-.06,.109,.101],[-.129,.099,.102],[-.258,.08,.076],[-.321,.084,.085]])
   cone(upper,gold,0,-.262,0,.086,.084,.012,16)
   batch(upper)
   const greave=group(knee)
   loft(greave,foe?dark:0x1e3859,[[.026,.081,.079],[-.129,.09,.083],[-.314,.068,.066],[-.42,.074,.072]])
   cone(greave,accent,0,-.056,0,.087,.087,.061,14)
   for(const y of [-.017,-.09,-.37])cone(greave,gold,0,y,0,y<-.3?.078:.09,y<-.3?.078:.09,.011,14)
   brooch(greave,0,-.043,.086,.59,gem);batch(greave)
   oval(ankle,boots,0,-.015,.046,.078,.068,.15)
   oval(ankle,0x121023,0,-.062,.05,.079,.022,.151)
   fillet(crest,gold,.005,[[s*.16,.029,.029],[s*.188,-.032,.052],[s*.186,-.127,.044]])
   oval(crest,gem,s*.186,-.142,.045,.012,.025,.012)
   if(!foe){
    for(let i=0;i<7;i++){
      const k=i/7
      const x=.141+.124*k+.038*sin(PI*k)
      const y=.177+.27*k,z=-.172*k
      const w=.054*(1-k)+.007
      const tip=cone(crest,i===1?accent:gold,s*x,y,z,w*.72,w,.072,8)
      tip.rotation.z=-s*(.57-.5*k);tip.rotation.x=-.55
    }
    cone(crest,gold,s*.272,.455,-.17,.001,.018,.106,9).rotation.x=-.47
    for(let i=0;i<3;i++)plume(crest,i===1?gold:cloth,[[s*.175,.103,.036,.032],[s*.243,.135+i*.029,.001,.024],[s*(.317-i*.027),.193+i*.053,-.062,.001]])
   }else if(kind===0){
    for(let i=0;i<5;i++){
      const h=.18+.046*i
      plume(crest,i%2?0x332746:0x141429,[[s*.154,.067,.006,.02],[s*.221,h*.76,-.048,.036],[s*(.362-.024*i),h,-.17,.001]])
    }
    brooch(crest,s*.172,.102,.095,.86,gem)
   }else if(kind===1){
     const ear=group(crest,s*.15,.307,-.035);ear.rotation.z=-s*.28
     cone(ear,low,0,0,0,.001,.115,.294,4)
     cone(ear,0xe49ade,0,0,.034,.001,.071,.17,4)
     brooch(crest,s*.177,.09,.131,.61,gem)
   }else if(kind===2){
     for(let j=0;j<8;j++){
      const k=j*TAU/8
      oval(crest,white,s*(.181+.041*cos(k)),.12+.041*sin(k),.115,.031,.032,.026)
     }
     oval(crest,gold,s*.181,.12,.142,.033,.033,.027)
     fillet(crest,white,.012,[[s*.19,.133,.09],[s*.134,.262,.076],[0,.325,.035]])
   }
 }
 loft(belt,foe?dark:accent,[[.066,.18,.15],[.02,.176,.145],[-.036,.194,.155]])
 for(let h of [-.032,.059])loft(belt,gold,[[h,.194,.158],[h-.009,.194,.158]])
 brooch(belt,0,.01,.168,.85,gem);batch(belt)
 // Lamellar skirt panels follow the same knee deformation as the combat rig.
 skirt.clear()
 const trim=kind>=3?[0xede0d3,0x12533d,0x291e2a][kind-3]:foe?(kind===2?0x33243b:kind===1?0x4d55a5:0x211832):0xe5f4ff
 const width=kind>=2?.361:.318,length=kind>=2?.346:foe?.273:.313
 loft(skirt,trim,[[.089,.192,.169],[-.04,.24,.196],[-length,width,.242]],28)
 loft(skirt,gold,[[-length+.036,width-.006,.241],[-length+.022,width+.004,.247]],28)
 loft(skirt,accent,[[-length+.02,width+.007,.25],[-length-.018,width+.018,.259]],28)
 for(let j=0;j<14;j++){
   const theta=j*TAU/14,panel=group(skirt)
   panel.rotation.y=theta
   const w=width*.198,z=1/Math.hypot(sin(theta)/width,cos(theta)/.247)
   const tip=length+(j%2?.05:.014)
   loft(panel,j%2?trim:accent,[[.068,.036,.01,0,.176],[-.11,.057,.014,0,z*.86],[-length+.04,w,.013,0,z+.014],[-tip,.005,.006,0,z+.04]])
   if(j%2===0)box(panel,gold,0,-length+.062,z+.036,.024,.024,.01).rotation.z=.785
 }
 batch(skirt)
 for(const mesh of skirt.children)mesh.userData.rest=mesh.geometry.attributes.position.array.slice()
 const vest=group(chest)
 loft(vest,trim,[[.352,.185,.163,0,.018],[.244,.162,.142],[.129,.17,.152],[.064,.192,.168]])
 for(let i=0;i<3;i++)loft(vest,i===1?accent:gold,[[.231-i*.044,.174,.152],[.216-i*.044,.176,.156]])
 for(let s of [-1,1]){
   fillet(vest,gold,.009,[[s*.177,.36,.087],[s*.094,.287,.138],[s*.026,.209,.159]])
   if(kind===2){
    oval(vest,0x292136,s*.082,.382,.082,.137,.144,.144)
    fillet(vest,gold,.011,[[s*.194,.464,.158],[s*.126,.404,.218],[0,.339,.203]])
   }
 }
 brooch(vest,0,.224,.164,.96,gem)
 batch(vest)

 if(!foe){
   for(let s of [-1,1]){
     fillet(crest,gold,.005,[[s*.187,.215,.072],[s*.121,.203,.161],[s*.066,.165,.211],[0,.139,.225]])
     fillet(crest,gold,.003,[[s*.173,.217,.087],[s*.087,.226,.18],[0,.181,.22]])
   }
   brooch(crest,0,.147,.225,.74,gem)
 }else if(kind===0){
   for(let j=0;j<3;j++){
     const feather=group(crest,-.168,.108+j*.028,.115);feather.rotation.z=.85-.27*j
     loft(feather,j===1?0xd32c44:0x311c42,[[.22,.001,.001],[.133,.033,.012],[.055,.025,.01],[0,.004,.004]],10)
     fillet(feather,gold,.003,[[0,0,.014],[0,.072,.016],[0,.18,.012]])
   }
   brooch(crest,-.175,.117,.137,.98,gem)
 }else if(kind===2&&!lu){
   for(let j=-4;j<=4;j++){
     const a=j*.32
     const holder=group(crest,.192*sin(a),.243+.018*cos(a*2),.16*cos(a))
     holder.rotation.y=a;holder.rotation.z=-.25*a
     cone(holder,gold,0,0,0,.002,.039,.095-.009*abs(j),5)
     oval(holder,j%2?white:gem,0,-.022,.029,.013,.014,.008)
   }
 }
 if(kind>=3)generalDress(kind,crest,chest,arms,accent,gem,extras)
 batch(crest)
 if(kind!==1){
   // Individually simulated back locks.
   const len=!foe?.95:[.63,0,.83,.92,1.18,.56][kind]
   for(let j=0;j<locks.length;j++){
     const g=locks[j],k=j-4
     g.clear();g.position.set(k*.032,.053,-.138+.002*k*k)
     const h=len-.032*abs(k)+.035*cos(j*4)
     for(let z=0;z<2;z++){
      const w=z?.012:.066
      plume(g,z?light:j%2?hair:low,[[0,.064,0,w*.53],[k*.009,-.084,-.063-.006*z,w],[k*.014,-h*.48,-.094-.018*z,w*.92],[k*.022,-h*.8,-.124-.012*z,w*.74],[k*.012,-h,-.066,.0005]])
     }
     batch(g)
   }
 }
 if(!foe){
  const ribbon=group(head,0,.036,-.237)
  for(let s of [-1,1]){
   oval(ribbon,accent,s*.077,.004,0,.102,.033,.024).rotation.z=s*.37
   fillet(ribbon,gold,.006,[[0,0,-.024],[s*.127,.037,-.026],[s*.166,.047,-.017]])
  }
  oval(ribbon,gold,0,0,-.027,.04,.042,.016)
  oval(ribbon,gem,0,0,-.044,.024,.024,.013)
 }

 const sword=group(root)
 box(sword,ink,0,0,-.055,.043,.048,.45)
 for(let j=-4;j<=1;j++)box(sword,gold,0,0,j*.059,.048,.051,.011).rotation.x=.27
 oval(sword,gold,0,0,-.278,.037,.037,.054)
 oval(sword,gold,0,0,.155,.081,.153,.021)
 oval(sword,accent,0,0,.166,.061,.113,.021)
 if(!foe){
  for(const s of [-1,1]){
    fillet(sword,gold,.017,[[0,s*.055,.17],[0,s*.155,.212],[0,s*.191,.302]])
    oval(sword,gem,0,s*.15,.22,.026,.037,.047)
  }
 }else if(kind===2){
  for(let j=0;j<5;j++)box(sword,gold,0,.059,.509+j*.169,.061,.063,.063).rotation.x=.785
 }else if(kind===1){
  shape(sword,new T.TorusGeometry(.147,.011,5,26),gem,0,0,.159)
 }
 box(sword,gold,0,0,.219,.049,.078,.102)
 box(sword,0xb6d0de,0,0,.842,.026,.073,1.16)
 box(sword,gem,0,-.032,.848,.031,.014,1.178)
 box(sword,0x41708a,0,.023,.848,.03,.014,1.16)
 if(kind!==2)cone(sword,gem,0,0,1.501,.001,.041,.174,4).rotation.x=PI/2
 if(kind===2){
   box(sword,gold,0,.058,.32,.08,.21,.145)
   box(sword,ink,0,.072,.92,.044,.16,1.24)
   box(sword,gold,0,.15,.91,.05,.015,1.25)
   box(sword,gem,0,.071,.81,.054,.022,.85)
   cone(sword,gold,0,.072,1.6,.002,.108,.28,4).rotation.x=PI/2
   sword.scale.set(1.3,1.52,1.28)
   for(let j=0;j<3;j++)box(sword,gold,0,.076,.54+.24*j,.064,.044,.044).rotation.x=.785
 }
 batch(sword)
 let second=null
 if(kind>=3){
  sword.clear();imperialWeapon(sword,kind+4)
  if(kind===3)second=imperialWeapon(group(root),7,true)
  root.scale.setScalar([1.025,1.098,1.12][kind-3])
 }
 const indicator=group(root,0,2.57,0)
 cone(indicator,gem,0,0,0,.093,0,.15,4)
 const fx=halo(scene,0,0,0,1,foe?0xff353c:0x49ffff)
 const ribbon=ribbonMesh(foe);if(kind){ribbon.material.color.set(gem.slice(1));fx.material.color.set(gem.slice(1));trail.material.color.set(gem.slice(1))}
 return {second,extras,kind,skirt,ribbon,trail,foe,root,hips,chest,head,legs,arms,coat,locks,sword,indicator,fx,x:root.position,hp:100,action:'idle',age:0,dir:0,walk:0,speed:0,stun:0,cool:0,chain:0,evade:V(),guard:0}
}
let p=fighter(false);const roster=[0,1,2,3,4,5].map(i=>fighter(true,i))
for(const a of [p,...roster])wardrobe(a)
let e=roster[0],pick=0,tour=false,roundLog=[],matchTotals={parry:0,dodge:0}
const profiles=[
 {name:'赤鸦',id:'RWKV',stage:'镜湖',style:'战士 · 赤羽强攻',tip:'生命 160　半血后加速贴身',fog:0x364c71,sky:0x182e52,leaf:0xef6243,rim:0x86eaff},
 {name:'双子星',id:'Gemini',stage:'星渡',style:'流光 · 二段快斩',tip:'小心回身第二刀，留好闪避',fog:0x65558b,sky:0x282250,leaf:0xc7b6ff,rim:0xb198ff},
 {name:'绯花',id:'Claude',stage:'烬庭',style:'重装 · 焚山巨剑',tip:'生命 220　重劈 78 · 侧闪后反打',fog:0xae4833,sky:0x592739,leaf:0xffaf47,rim:0xff9651},
 {name:'刘备',id:'玄德',stage:'桃园',style:'昭烈 · 雌雄双股剑',tip:'生命 180　错步连剑，半血后追加第三剑',fog:0xaa7186,sky:0x663e5b,leaf:0xffbdd2,rim:0xffcccf},
 {name:'关羽',id:'云长',stage:'汜水关',style:'武圣 · 青龙偃月刀',tip:'生命 235　赤刀横扫，半血后回身再斩',fog:0x214652,sky:0x0d2131,leaf:0x9affda,rim:0x7efde5},
 {name:'张飞',id:'翼德',stage:'长坂桥',style:'燕人 · 丈八蛇矛',tip:'生命 265　侧闪冲矛，半血后咆哮震地',fog:0x934832,sky:0x422839,leaf:0xff9c41,rim:0xff9b55}
]
let book={wins:[0,0,0],clears:0}
try{let data=JSON.parse(localStorage.getItem('mirror.duels.v1'));if(data?.wins?.length===3&&Number.isInteger(data.clears))book=data}catch{}
book.peach=[0,0,0];book.oaths=0
try{const a=JSON.parse(localStorage.getItem('mirror.peach.v1'));if(a?.wins?.length===3){book.peach=a.wins;book.oaths=a.clears||0}}catch{}
const rivals=[
 {hp:160,poise:100,speed:3.36,light:25,heavy:34},
 {hp:100,poise:94,speed:3.85,light:19,heavy:34},
 {hp:220,poise:158,speed:2.43,light:28,heavy:78},
 {hp:180,poise:110,speed:3.72,light:18,heavy:41},
 {hp:235,poise:163,speed:2.73,light:29,heavy:72},
 {hp:265,poise:175,speed:3.04,light:27,heavy:61}
]
let royale=null
function bossNamePhase(a){return ['昭烈 · 三叠剑','武圣 · 回马刀','燕人 · 当阳怒喝'][a.kind-3]}
const skillsAI=[
 {name:'赤羽突袭',cd:6.5,color:0xff6947,reach:3,wind:.72,red:false},
 {name:'星移错步',cd:7,color:0xbf92ff,reach:3.25,wind:.8,red:false},
 {name:'焚山震地',cd:9,color:0xff9948,reach:4.15,wind:1.26,red:true},
 {name:'仁德合击',cd:8,color:0xffaecc,reach:3.25,wind:.74,red:false},
 {name:'青龙回澜',cd:9,color:0x61ffbc,reach:4.7,wind:1.13,red:true},
 {name:'长坂贯军',cd:8,color:0xff793a,reach:4.5,wind:1.04,red:true}
]
function newMind(a){
 a.mind={cd:2.6,react:0,seen:null,repeat:0,last:'',armed:0,beats:0}
 a.special=null;a.tempo=''
}
const inDrill=()=>practice&&drill
const aiRoll=()=>Math.random()
function chooseTempo(a,base){
 const m=a.mind
 if(inDrill()){a.tempo='';return base}
 let fast=aiRoll()<[.58,.65,.34,.56,.42,.5][a.kind]
 if(m.repeat>=2)fast=m.last!=='快刀'
 a.tempo=fast?'快刀':'慢刀'
 m.repeat=m.last===a.tempo?m.repeat+1:1;m.last=a.tempo
 return fast?max(a.action==='heavy'?.54:.41,base*.82+aiRoll()*.046):base+.19+aiRoll()*.17
}
function tell(a){
 return a.special?.name||(a.tempo||'')
}
function aiThink(a,dt){
 if(!hostile(a,p)){a.mind.cd-=dt;return}
 const m=a.mind
 m.cd-=dt;m.react-=dt;m.armed-=dt
 if(inDrill()||!p.hp||p.power||p.chain>0||a.cool>0||m.react>0||!['idle','block'].includes(a.action))return
 if(royale?a.br.break>0||a.br.focus&&a.br.focus!==p:broken>0||opening>0||turn===0||parryCD>0)return
 if(!['cut','heavy'].includes(p.action)||!p.intent||m.seen===p.intent||p.age<p.intent.delay)return
 m.seen=p.intent
 const gap=a.x.distanceTo(p.x),front=cos(a.dir-angle(a,p))>.18
 if(!front||cos(p.dir-angle(p,a))<.38||gap>max(armsList[weapon][3],weapon===5?8:3.2)+.4)return
 const ranged=weapon===4||weapon===6||p.charged&&[1,3].includes(weapon)
 if(p.struck&&!ranged||p.age>p.wind+.075)return
 const chance=aiRoll(),dodge=[.24,.44,.09,.32,.14,.22][a.kind]+(p.charged||ranged?.15:0)
 if(chance<dodge){
  const dir=angle(a,p)
  let side=aiRoll()<.5?-1:1
  if(a.x.dot(direction(dir+side*PI*.59))>0)side=-side
  a.evade.copy(direction(dir+side*PI*.59))
  act(a,'dash');a.cool=2.15;m.react=1.65
  if(royale){a.br.block=0;a.br.cd=.43}else ai=.45
  sound('dodge');record('敌闪避');contact(a,'闪','hit','#59a4cc99')
 }else if(!ranged&&!p.art&&!pierce(p)&&!p.struck&&gap<=3.55&&p.wind-p.age<.32&&chance<dodge+[.31,.19,.36,.28,.42,.25][a.kind]){
  m.armed=.34;m.react=2;a.parryTime=.26
  if(royale){a.br.block=.34;a.br.cd=.36}else ai=max(ai,.36)
  record('架刀');contact(a,'架','light','#e9bb4688')
 }
}
function catchBlade(a){
 if(a.mind.armed<=0||p.power||p.art||pierce(p)||!['idle','block'].includes(a.action)||cos(a.dir-angle(a,p))<.12)return false
 if(royale?a.br.break>0:broken>0||opening>0)return false
 a.mind.armed=0;a.parryTime=.15
 act(p,'hurt');p.stun=.26;p.push.copy(direction(a.dir)).multiplyScalar(.35)
 charge=null;queue='';freeze=.073;record('敌弹反');clash(p,a,'S05');say('被弹开 · 准备反击',.5)
 if(royale){a.br.cd=.07;a.br.block=0;a.br.focus=p;a.br.think=.5}
 else{guardHits=0;parryCD=1.55;ai=.06;a.retort=true}
 return true
}
function canCast(a){
 return !inDrill()&&a.mind.cd<=0&&a.mind.beats>=1
}
function announceAttack(a,skill){
 const m=a.mind
 m.armed=0;a.signal=false
 if(!skill){a.wind=chooseTempo(a,a.wind);m.beats++;return}
 a.special=a.lubu?warAI:skillsAI[a.kind];a.tempo='';m.cd=a.special.cd;m.beats=0
 a.wind=a.special.wind;record(a.special.name)
 if(!royale||threatensHero(a))say(a.special.name,.55)
 streak(a.x.clone().setY(.08),0,0,a.special.color,1.15,0,true)
}
const sweeping=a=>!!a.special&&(a.kind===2||a.kind===4)
const threatensHero=a=>hostile(a,p)&&(a.br.victim===p||a.lubu&&a.x.distanceTo(p.x)<=reachOf(a,a.action==="heavy")+.3||sweeping(a)&&a.x.distanceTo(p.x)<=a.special.reach+.5)
function techniqueStep(a,b,dt){
 const s=a.special
 if(!s||a.struck)return
 const t=a.age-a.wind
 const travel=(start,end)=>ease((t-start)/(end-start))-ease((t-dt-start)/(end-start))
 if(a.kind===0||a.kind===5){
  const step=(a.kind===0?3.4:4.6)*travel(-.37,-.015)
  a.x.addScaledVector(direction(a.dir),min(step,max(0,a.x.distanceTo(b.x)-1.45)))
  if(step>.02)wake(a,direction(a.dir),dt,true)
 }else if(a.kind===1){
  const side=direction(a.dir+(a.reverse?1:-1)*PI/2)
  a.x.addScaledVector(side,3.65*travel(-.78,-.26))
  if(t<-.24)a.dir=angle(a,b)
  if(t<-.28)wake(a,side,dt,false)
 }
 constrain(a.x)
 if(t>=0){
  const at=a.x.clone().setY(.12)
  if(a.kind===2||a.kind===4){
   streak(at,0,0,s.color,s.reach,0,true);streak(at.clone().setY(.72),0,0,s.color,s.reach,.06,true)
   sound('chop')
  }else{
   for(const sign of [-1,1])streak(at.clone().setY(1.2).addScaledVector(direction(a.dir),1.36),a.dir,sign*.64,s.color,2.2)
  }
 }
}
function techniqueHit(a,b){
 if(!a.special||!b.hp)return
 if(a.kind===3){
  const heal=min(a.maxHp-a.hp,royale?6:12)
  if(heal){a.hp+=heal;contact(a,'+'+heal,'hit','#76df8799')}
 }
 if(a.kind===0||a.kind===2||a.kind===5)b.push.copy(direction(angle(a,b))).multiplyScalar(a.kind===2?2.4:1.25)
}

function rage(a){return a.foe&&a.kind>=3&&a.hp>0&&a.hp<=a.maxHp/2}
const bossName=(a,heavy)=>a.kind===3?(a.follow?'雌雄连环':heavy?'双剑合璧':'错步剑'):a.kind===4?(a.follow?'回马刀':heavy?'青龙横断':'拖刀斩'):heavy?(rage(a)?'当阳怒喝':'长坂冲阵'):'蛇矛突刺'
function reachOf(a,heavy){
 if(a.special)return a.special.reach
 if(a.lubu)return heavy?4.3:3.85
 if(a.kind===3)return heavy?3.24:2.8
 if(a.kind===4)return heavy?4.34:3.56
 if(a.kind===5)return heavy?rage(a)?4.68:4.24:3.85
 return heavy?(a.kind===2?3.19:2.93):2.61
}
function insideStrike(a,b,heavy){
 const d=a.x.distanceTo(b.x),forward=cos(a.dir-angle(a,b))
 if(d>reachOf(a,heavy))return false
 if(a.special&&(a.kind===2||a.kind===4))return true
 if(a.special&&a.kind===5)return forward>0&&abs(sin(a.dir-angle(a,b))*d)<1.05
 if(a.kind===4&&heavy)return forward>-.72
 if(a.kind===5){
   if(heavy&&rage(a))return true
   return forward>0&&abs(sin(a.dir-angle(a,b))*d)<1.05
 }
 return forward>.22
}
function bossStep(a,b,dt){
 if(a.special&&a.kind===5)return
 const u=a.age,rel=u-a.wind,heavy=a.action==='heavy'
 const diff=(start,end)=>ease((u-start)/(end-start))-ease((u-dt-start)/(end-start))
 const d=a.x.distanceTo(b.x)
 if(a.kind===3&&u<a.wind-.185){
  a.x.addScaledVector(direction(a.dir+PI/2),(a.follow?-1:1)*.95*diff(0,a.wind-.185))
 }
 if(a.kind===5&&!(heavy&&rage(a))&&rel<.01){
  const step=(heavy?3.5:1.28)*diff(a.wind-.31,a.wind)
  a.x.addScaledVector(direction(a.dir),min(max(0,d-1.78),step))
  if(step>.025)wake(a,direction(a.dir),dt,true)
 }
 constrain(a.x)
}
function bossLand(a,b){
 const heavy=a.action==='heavy'
 if(a.kind===4){
  const at=a.x.clone().setY(.13)
  if(heavy){streak(at,0,0,0x75ffb5,4.1,0,true);sound('chop')}
  streak(a.x.clone().addScaledVector(direction(a.dir),1.66).setY(1.17),a.dir,.08,0x65ffad,2.37)
 }
 if(a.kind===5&&heavy&&rage(a)&&!a.special){
  for(let j=0;j<3;j++)streak(a.x.clone().setY(.1+j*.04),0,0,0xff8242,4.62-j*.24,j*.05,true)
  sound('superHit');burst(a.x.clone().setY(.16),goldEdge,30)
 }
 const before=b.hp
 strike(a,b)
 if(a.action==='heavy'&&b.hp===before&&!p.chain&&a.kind>=4){
  opening=max(opening,.75);ai=max(ai,.75);record('大招落空')
 }
}
function bladeArt(a,dt){
 const w=a.w,rel=p.age-p.wind
 const reach=w===7?3.2:w===8?4.15:4.36
 const gap=p.lubu?.166:w===7?.17:w===8?.31:.295
 const beat=a.beats
 if(w!==8){
  const z=w===7?0:.228
  const step=ease((p.age-z)/(p.wind+gap-z))-ease((p.age-dt-z)/(p.wind+gap-z))
  p.x.addScaledVector(a.axis,min(max(0,p.x.distanceTo(e.x)-1.66),step*(w===7?3.8:4.12)))
 }else{
  p.dir=Math.atan2(a.axis.x,a.axis.z)+TAU*ease((rel+.24)/.67)
  if(p.lubu){
   const advance=ease((rel+.25)/.34)-ease((rel+.25-dt)/.34)
   p.x.addScaledVector(a.axis,min(advance*2.1,max(0,p.x.distanceTo(e.x)-1.6)))
  }
 }
 if(beat>=(p.lubu?3:2)||rel<gap*beat)return
 a.beats++;p.struck=true;p.multi=beat;sound('whiff')
 const dist=p.x.distanceTo(e.x),close=dist<=reach
 const line=cos(Math.atan2(a.axis.x,a.axis.z)-angle(p,e))
 if(w===9&&!beat){
  for(let j=0;j<2;j++)streak(p.x.clone().setY(.13),0,0,a.color,3.5,.08*j,true)
  sound('superHit')
  if(royale)areaHit(p.x,3.5,a.axis,11,37);else if(dist<3.5){artHit(direction(angle(p,e)),11,37);if(e.action==='idle')ai=max(ai,.42)}
 }else if(w===8){
  if(p.lubu){
   const radius=beat===2?4.8:3.9
   streak(p.x.clone().setY(.24+beat*.34),0,0,a.color,radius,0,true)
   burst(p.x.clone().setY(1),'!#ff7838',16)
   areaHit(p.x,radius,a.axis,beat===2?26:12,beat===2?58:22)
   if(beat===2){sound('superHit');recoil(1.1)}
   return
  }
  streak(p.x.clone().setY(.15),0,0,a.color,3.93,0,true)
  crescent(p)
  areaHit(p.x,reach,direction(angle(p,e)),beat?26:17,beat?33:24)
 }else if(w===7){
  crescent(p)
  if(close&&line>.15&&artHit(a.axis,17,18)){
   a.hits=(a.hits||0)+1
   if(a.hits===2&&p.hp>0){
    const n=min(12,p.maxHp-p.hp);p.hp+=n;bars()
    if(n)contact(p,'+'+n,'hit','#77efad55')
    record('合璧回春');streak(p.x.clone().setY(.17),0,0,0xffbee1,1.48,0,true)
   }
  }
 }else{
  wake(p,a.axis,dt,true)
  if(close&&line>.8)artHit(a.axis,29,24)
 }
}

const pressing=()=>!royale&&pick===0&&e.hp>0&&e.hp<=e.maxHp*.5
function choose(n){
 pick=(n+6)%6;e=roster[pick]
 for(let f of roster){f.root.visible=f===e;f.trail.visible=f.fx.visible=f.ribbon.visible=false}
 let v=profiles[pick]
 stages.forEach((root,i)=>root.visible=i===pick)
 scene.fog.density=[.024,.016,.031,.034,.032,.033][pick]
 sun.color.set([0xffe3c6,0xf1e7ff,0xffdbb8,0xffede2,0xd4fffe,0xffe2bb][pick])
 scene.fog.color.set(v.fog);scene.background.set(v.sky);rim.color.set(v.rim);leaves.material.color.set(v.leaf);dustMat.color.set(pick===2?0xff9a42:0xccccff)
 $('pick').querySelectorAll('button').forEach((b,i)=>{b.textContent=profiles[i+(pick>=3?3:0)].name;b.classList.toggle('chosen',pick%3===i);b.setAttribute('aria-pressed',pick%3===i)})
 $('desc').innerHTML='<em>'+v.style+'</em><br>'+v.tip
 $('chapters').querySelectorAll('button').forEach((b,i)=>b.classList.toggle('active',i===Math.floor(pick/3)))
 $('tour').textContent=pick>=3?'桃 园 闯 关':'三 境 连 战'
 if(document.body.dataset.mode==='menu')$('sub').textContent=pick>=3?'桃 园 结 义':'三 境 试 剑'
 $('foename').innerHTML=v.name+' · '+v.id+'<small>'+v.stage+'　/　0'+(pick%3+1)+'</small>'
 $('rank').textContent='对阵胜场 '+(pick>=3?book.peach[pick-3]:book.wins[pick])+'　 ·　 本篇通关 '+(pick>=3?book.oaths:book.clears)
 $('red').style.background=['linear-gradient(90deg,#ffc691,#ea4555)','linear-gradient(90deg,#ffe2ff,#ab82ff)','linear-gradient(90deg,#ffe2a3,#ff792b)','linear-gradient(90deg,#ffdbda,#d46689)','linear-gradient(90deg,#bffed6,#22a881)','linear-gradient(90deg,#ffc45e,#ed4220)'][pick]
}
function panelView(m){
 const home=m==='menu',won=wins[0]===2
 for(const id of ['chapters','tour','pick','rank','foename'])$(id).hidden=!home
 $('sub').textContent=home?'三 境 试 剑':tour?(pick>=3?'桃园闯关　':'三境连战　')+(pick%3+1)+' / 3':profiles[pick].stage
 if(home){choose(pick);$('go').textContent='单 挑 入 阵'}
 if(m==='over'){
  if(won)(pick>=3?book.peach:book.wins)[pick%3]++
  if(tour&&won){
   roundLog.push(wins.join('∶'));matchTotals.parry+=stats.parry;matchTotals.dodge+=stats.dodge
   $('title').textContent=pick%3===2?'通关':'过关'
   $('go').textContent=pick%3===2?'重新挑战':'下一境 · '+profiles[pick+1].name
   $('desc').innerHTML=roundLog.join('　/　')+'<br>累计弹刀 '+matchTotals.parry+'　完美闪避 '+matchTotals.dodge
   if(pick%3===2){if(pick===5)book.oaths++;else book.clears++}
  }else if(tour)$('go').textContent='重试本境'
  try{localStorage.setItem('mirror.duels.v1',JSON.stringify({wins:book.wins,clears:book.clears}));localStorage.setItem('mirror.peach.v1',JSON.stringify({wins:book.peach,clears:book.oaths}))}catch{}
 }
}
function newTour(first=0){tour=true;roundLog=[];matchTotals={parry:0,dodge:0};choose(first)}
$('pick').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{choose(i+(pick>=3?3:0));reset();sound('ui')})
$('chapters').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{choose(i*3);reset();sound('ui')})
$('tour').onclick=()=>{newTour(pick>=3?3:0);begin()}

const up=V(0,1,0),down=V(0,-1,0),lerp=T.MathUtils.lerp
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
function dampValue(a,v,k,dt){return lerp(a,v,1-Math.exp(-k*dt))}
// Local two-bone solve. The pole chooses a stable bend plane even while changing sides.
function solve(first,second,goal,pole,l1,l2){
 const line=goal.clone().sub(first.position),len=clamp(line.length(),abs(l1-l2)+.005,l1+l2-.001)
 line.normalize()
 const along=(len*len+l1*l1-l2*l2)/(2*len)
 pole.addScaledVector(line,-pole.dot(line)).normalize()
 const upper=pole.multiplyScalar(Math.sqrt(max(0,l1*l1-along*along))).addScaledVector(line,along)
 const lower=line.multiplyScalar(len).sub(upper)
 first.quaternion.setFromUnitVectors(down,upper.normalize())
 second.quaternion.setFromUnitVectors(down,lower.normalize()).premultiply(first.quaternion.clone().invert())
}
function initMotion(a){
 a.motion={prev:a.x.clone(),vx:0,vz:0,phase:0,yaw:a.dir,run:0,offhand:V(.39,1,.2),leftYaw:1.05,leftPitch:-.22,bow:0,stance:0,bend:0,turn:0,weight:0,guard:0,duck:0,flinch:0,lag:0,blade:V(-.43,1.08,.3),az:-.65,el:0,clock:0}
 a.ribbon.visible=false;a.points=[]
}
function pose(a,t,dt=1/60){
 if(!a.motion)initMotion(a)
 const locked=a.deflect&&a.deflect.until>t,r=a.motion,m=locked?a.deflect.style:a.action,u=locked?a.wind:a.age,heavy=m==='heavy',attack=heavy||m==='cut',block=m==='block',roll=m==='dash',hurt=m==='hurt',dead=m==='down'
 const technique=a.art?.w??-1
 const parry=a.parryTime>0
 const local=a.x.clone().sub(r.prev).applyAxisAngle(up,-a.dir)
 r.prev.copy(a.x)
 const gait=m==='idle'||block
 const blend=(k,target,speed=16)=>r[k]=dampValue(r[k],target,speed,dt)
 const dx=blend('vx',gait?clamp(local.x/max(.001,dt),-5,5):0),dz=blend('vz',gait?clamp(local.z/max(.001,dt),-5,5):0)
 const speed=Math.hypot(dx,dz),run=blend('run',clamp(speed/3.7),23)
 const yawErr=Math.atan2(sin(a.dir-r.yaw),cos(a.dir-r.yaw))
 r.yaw+=yawErr*(1-Math.exp(-dt*19));a.root.rotation.y=r.yaw
 r.phase+=dt*min(15,5+speed*2.41)
 const breath=sin(t*2.7+(a.foe?2:0)),step=sin(r.phase),rev=a.reverse?-1:1
 const rel=u-a.wind,load=attack?ease(u/max(.075,(a.tempo==='慢刀'?a.wind*.66:a.wind)-(heavy?.136:.09))):0
 const swing=attack?ease(.5+rel/(heavy?.25:.185)):0
 const release=attack?1-ease((rel-.106)/(a.foe?.46:.246)):0
 const wind=load*(1-swing)*release,cut=swing*release
 const stride=attack?ease((rel+.175)/.216)*(1-ease((rel-.09)/.26)):0
 const duck=blend('duck',roll?sin(PI*clamp(u/.35)):0,32)
 const guard=blend('guard',parry?1:block?1:a.foe&&a===e&&state==='fight'&&m==='idle'&&guarding()?.93:0,parry?45:26)
 const recoil=blend('flinch',hurt?1-ease(u/a.stun):0,29)
 const thrust=attack&&(a.kind===5||!a.foe&&weapon===9)||technique===5||pierce(a)||!a.foe&&attack&&a.power&&rite===2&&weapon===5,drive=thrust?ease((u-.035)/.09)*(1-ease((rel+.012)/.29)):0
 const glide=roll&&!a.foe?sin(PI*clamp(u/.34)):0
 const bank=glide*a.evade.dot(direction(a.dir+PI/2))
 const art=!a.foe&&attack&&a.power&&rite===2?weapon:-1
 const style=a.lubu&&attack&&a.foe?8:attack&&a.kind>=3?a.kind+4:a.kind===2&&heavy?3:attack&&!a.foe&&(!a.power||art!==-1)?weapon:-1
 const dual=style===2||style===7,beat=dual?cos(PI*(rel/(technique===2?.129:style===7?(art===7?.152:.17):art===2?.152:.104)+.52)):0
 const dance=dual?ease(u/.08)*(1-ease((rel-(technique===2?.399:style===7?(a.charged?.34:.17):art===2?.174:a.charged?.32:.11))/.19)):0
 const heft=style===3&&!a.foe?sin(PI*ease(u/(a.wind+.025))):0
 const slam=style===3?ease((rel+.13)/.14)*(1-ease((rel-.065)/.34)):0
 const bow=blend('bow',style===1?-.11*wind+.12*cut:style===3?-.28*heft+.41*slam:style===4?.22*cut:style===6?.2*wind:0,29)
 const stance=blend('stance',style===1?-.16*wind:style===3?.16*heft-.14*slam:style===2?-.085*dance:style===6?-.12*wind:0,26)
 const wide=a.foe?1:1.34
 const tilt=dead?ease(u/.52)*(a.br?.rise?ease((a.br.rise-royale.seconds)/.42):1):0
 const lean=blend('bend',bow+.045+.046*dz+.42*duck-.28*recoil+.25*stride-.07*wind+.38*drive+.15*glide,25)
 const shift=blend('weight',-.081*wind+.112*stride+.038*dz*.32-.06*recoil,27)
 const twist=blend('turn',-.18-.16*run*step-.12*dx+(dual?.77*beat*dance:style===3?-.41*heft+.18*slam:style===6?-1.55*wind+1.68*cut:style===4?-.65*wind+.78*cut:style===1?-1.23*wind+1.23*cut:thrust?-.56*wind+.82*drive:rev*wide*(-.85*wind+.99*cut)*(heavy?.55:1))+guard*.44+recoil*.52,30)
 const fin=!a.foe&&attack&&a.power
 const leap=fin?sin(PI*clamp(u/(a.wind+.09))):0
 const air=art===3?.61*heft:art===4?.37*leap:0
 const liftY=art>=0?[.16*cut-.14*wind,-.09*wind,-.086*leap,air,air,-.08*drive,-.106*wind,.061*leap,.24*cut-.18*wind,-.125*leap][art]:.36*leap
 const y=.925+.105*heft+stance-.13*drive+.095*glide+liftY+.009*breath-.057*run*(.5+.5*cos(2*r.phase))-.104*wind-.115*stride-.27*duck-.038*guard-.138*recoil-.77*tilt
 a.hips.position.set(.032*run*step+.043*dx*.28,y,shift)
 a.hips.rotation.set(-tilt*1.41,twist*.18,(art>=0?[-.31,.11,.26*beat,.06,-.27,-.09,.29,.24,-.32,.04][art]:.11)*leap)
 a.chest.rotation.set(lean+.012*breath,twist*.82,-.044*dx-.15*duck-.41*bank-.11*recoil,'YXZ')
 a.head.rotation.set(-lean*.74-.034+.029*breath+.22*duck+.24*recoil,-twist*.76+clamp(yawErr,-.25,.25),.026*sin(t*2)+.13*recoil,'YXZ')
 const blink=(t+(a.foe?1.7:2.1))%3.84
 if(a.expression){
  a.expression[0]=clamp(Math.exp(-((blink-.51)**2)/.0026)+recoil*.64+tilt)
  a.expression[1]=(a.foe?[.58,.05,.37,.16,.4,.68][a.kind]:.14)+.38*load
  a.expression[2]=.18*cut+.28*recoil
  a.expression[3]=state==='menu'?(a.kind===1?.31:a.foe?.01:.12):0
 }

 const knees=[]
 const invHip=a.hips.quaternion.clone().invert()
 for(const leg of a.legs){
   const {thigh,knee,ankle,footShadow,s}=leg
   const phase=r.phase+(s===1?PI:0),lift=max(0,sin(phase)),span=-cos(phase)
   const x=s*(.222+.076*duck)+span*dx*.071
   const z=-s*(.16+.145*stride+.125*duck+.235*drive+.13*glide)*(1-run*.7)+span*dz*.079
   const foot=V(x-.19*bank,.091+heft*(s<0?.27:.12)+(s>0?.23:.1)*glide+lift*(.164*run)+max(0,s)*.073*stride,z)
   // Plant the support foot in arena coordinates, easing it out at toe-off.
   if(run>.2&&sin(phase)<0&&gait){
    if(!leg.plant)leg.plant=foot.clone().applyAxisAngle(up,r.yaw).add(a.x)
    const locked=leg.plant.clone().sub(a.x).applyAxisAngle(up,-r.yaw)
    foot.lerp(locked,ease(-sin(phase)*4)*clamp(run*1.7))
   }else leg.plant=null
   if(air)foot.y+=air*(s===1?1.24:1.1)
   const target=foot.sub(a.hips.position).applyQuaternion(invHip)
   if(tilt>0)target.lerp(V(s*.25,-.849,.17),tilt)
   solve(thigh,knee,target,V(s*.34,0,1),.455,.45)
   knees.push(knee.position.clone().applyQuaternion(thigh.quaternion).add(thigh.position))
   ankle.quaternion.copy(knee.quaternion).invert().multiply(thigh.quaternion.clone().invert()).multiply(invHip)
   ankle.rotateY(s*.2);ankle.rotateX(lift*run*.36)
   const toe=ankle.position.clone().applyQuaternion(knee.quaternion).add(knee.position).applyQuaternion(thigh.quaternion).add(thigh.position).applyQuaternion(a.hips.quaternion).add(a.hips.position)
   footShadow.position.set(toe.x,.014,toe.z+.04)
 }
 // Let the lower panels move out with the leading thigh.
 for(const mesh of a.skirt.children){
  const attr=mesh.geometry.attributes.position,rest=mesh.userData.rest
  for(let i=0;i<rest.length;i+=3){
   const x=rest[i],y=rest[i+1],z=rest[i+2],k=knees[x>0?1:0],w=clamp((.03-y)/.27)
   const q=clamp(-y/min(-.17,k.y))
   const widen=max(0,abs(k.x)-.214)*.58
   attr.array[i]=x*(1+.165*w+w*w*widen)
   attr.array[i+2]=z*(1+.33*w)+max(0,k.z-.105)*q*ease((z+.04)/.23)*.95
  }
  attr.needsUpdate=true
 }
 const torsoQ=a.hips.quaternion.clone().multiply(a.chest.quaternion),inv=torsoQ.clone().invert()
 const base=V(-.416,1.073+.027*breath,.36)
 base.x-=.082*run;base.y-=.12*run+.26*duck;base.z-=.126*run+.46*duck
 const charging=!a.foe&&m==='idle'?ease(chargeRatio()):0
 base.lerp(V(-.58,1.39,-.13),charging)
 const start=heavy?V(-.18,2.01,.305):a.reverse?V(.294,1.079,.393):V(-.673,1.64,.123)
 const middle=V(-.096,1.34,.74)
 const finish=heavy?V(-.14,.93,.62):a.reverse?V(-.735,1.68,.115):V(.343,1.057,.322)
 const hand=base.clone().lerp(start,wind).lerp(finish,cut/(max(.0001,1-wind)))
 hand.lerp(middle,4*swing*(1-swing)*release)
 hand.lerp(V(-.166,1.36,.54),guard).lerp(V(-.55,1.03,-.06),recoil).lerp(V(-.62,.153,-.32),tilt)
 const a0=heavy?-.16:a.reverse?1.42:-1.68,a1=heavy?.14:a.reverse?-1.55:1.44
 const h0=heavy?1.89:a.reverse?-.29:.47,h1=heavy?-.485:a.reverse?.64:-.39
 const idleAz=(state==='menu'?(a.kind===2?-.48:-1.11):-.66)-.09*breath-.32*run-1.05*duck
 let az=idleAz*(1-wind-cut)+a0*wind+a1*cut
 let el=(.11+.048*sin(t*2)-.11*run)*(1-wind-cut)+h0*wind+h1*cut
 if(heavy)el-=.67*4*swing*(1-swing)*release
 az=lerp(az,-1.86,charging);el=lerp(el,.77,charging)
 if(thrust){
   const settle=1-ease((rel+.04)/.28)
   hand.copy(base).lerp(V(-.58,1.11,-.23),settle).lerp(V(-.12,1.25,1.12),drive)
   az=lerp(idleAz,.18,settle)*(1-drive);el=lerp(.11,.02,settle)
 }else if(!a.foe&&attack){
   az+=rev*(.38*cut-.42*wind)*(heavy?.54:1)
   el+=heavy?.26*wind-.18*cut:.18*wind-.12*cut
 }
 // Hand paths in chest space: gather, contact, follow-through.
 const pass=4*swing*(1-swing)*release
 function sweep(start,mid,end,yaw0,yaw1,el0,el1){
   hand.copy(base).lerp(V(...start),wind).lerp(V(...end),cut/max(.001,1-wind)).lerp(V(...mid),pass)
   az=idleAz*(1-wind-cut)+yaw0*wind+yaw1*cut
   el=.08*(1-wind-cut)+el0*wind+el1*cut
 }
 if(charging>0){
   const [x,y,z,angle,height]=[
    [.24,.98,.21,1.89,-.3],[-.61,.93,-.06,-2.46,-.12],
    [.16,1.54,.5,1.27,.54],[-.23,2.05,.05,-.37,2.17],
    [-.46,1.79,-.14,-.82,1.14],[-.62,1.03,-.19,.24,.07],
    [.42,1.38,.31,2.24,.14],[.36,1.35,.48,1.61,.35],[-.51,1.41,.02,-1.68,1.23],[-.62,1.13,-.1,.08,.02]
   ][weapon]
   hand.lerp(V(x,y,z),charging);az=lerp(idleAz,angle,charging);el=lerp(.1,height,charging)
 }
 if(art===0){
   sweep([.24,.63,.12],[-.11,1.11,.97],[-.61,2.03,-.16],1.96,-1.89,-.75,1.24)
 }else if(style===0&&a.charged){
   sweep([.22,.89,.16],[-.16,1.26,.88],[-.74,1.83,.07],1.8,-1.58,-.46,.92)
 }else if(style===1){
   sweep([-.69,.89,-.11],[-.1,1.13,.94],[.52,1.41,.03],-2.55,2.37,-.12,.16)
   if(a.reverse){az=-az;hand.x=-.22-hand.x}
 }else if(dual){
   const z=1-abs(beat)
   hand.lerp(V(-.21-.57*beat,1.35+.43*beat,.27+.54*z),dance)
   az=lerp(idleAz,-1.68*beat,dance);el=lerp(.1,.58*beat,dance)
 }else if(style===3){
   sweep([-.08,2.18,-.18],[-.08,1.49,.87],[-.08,.62,.68],-.15,.05,2.49,-.74)
   el-=.78*pass
 }else if(style===4){
   sweep([-.49,1.83,-.24],[-.23,1.58,.94],[.19,1.13,.49],-1.12,.49,1.34,-.43)
   az*=1-pass;el*=1-pass
 }else if(style===6){
   sweep([.46,1.26,.08],[-.24,1.42,.86],[-.88,1.22,-.33],2.33,-2.42,.21,.02)
 }
 if(style===8){
   if(a.lubu&&art===8)sweep([-.76,1.64,-.22],[-.09,1.06,.97],[.48,.73,.31],-2.98,2.85,.53,-.26)
   else if(a.lubu&&heavy)sweep([.25,2.08,-.53],[-.19,1.37,1.04],[-.44,.62,.42],.94,-.74,2.26,-.62)
   else if(art===8)sweep([-.64,.73,.07],[-.18,1.26,.84],[.26,2.02,.18],-2.33,1.88,-.68,1.25)
   else if(heavy&&!a.foe)sweep([-.19,2.04,-.13],[-.15,1.33,.91],[.24,.76,.62],-.3,.16,2.32,-.36)
   else sweep([-.68,1.31,-.14],[-.17,1.37,.84],[.43,1.11,.17],-2.72,2.64,.23,-.18)
 }
 if(style===9&&!a.foe&&!a.power&&(a.charged||technique===9)){
   const jab=cos(TAU*rel/.14)
   hand.z-=.25*(1-jab)*release
 }
 if(technique===0){
   const cover=ease(u/.07)*(1-ease((rel+.146)/.122))
   hand.lerp(V(-.29,1.32,.54),cover)
   az=lerp(az,1.27,cover);el=lerp(el,.63,cover)
 }
 if(technique===3){el+=.19*wind;hand.y+=.11*wind}
 if(technique===4){
   const f=ease(u/.1)*(1-ease((rel-.46)/.17)),k=cos(TAU*rel/.115)
   hand.lerp(V(-.28+.24*sin(PI*rel/.115),1.49+.17*sin(TAU*rel/.115),.47+.38*k),f)
   az=lerp(az,-.65*(1-k),f);el=lerp(el,.4*(1-k),f)
 }
 if(technique===5){
   const f=ease(u/.22)*(1-ease((u-(a.art.retract??1))/.22))
   hand.lerp(V(-.17,1.28,.94),f);az=lerp(az,0,f);el=lerp(el,0,f)
 }
 if(art===3){hand.y+=air;el+=.24*wind}
 if(art===4){hand.y+=air;hand.x-=.17*wind;el-=.33*pass}
 if(art===1){az-=.35*wind;el=.04+.08*cut;hand.y-=.12*wind}
 if(art===6){az+=.68*wind-.37*cut;hand.y+=.3*wind}
 if(a.special){
   if(a.kind===4){const spin=ease((rel+.30)/.58);a.root.rotation.y+=TAU*spin;el=lerp(el,.05,wind+cut)}
   if(a.lubu){a.root.rotation.y+=TAU*ease((rel+.36)/.54);el=.12;hand.y+=.21*wind}
   else if(a.kind===2){hand.y+=.19*wind;el+=.24*wind}
   if(a.kind===0){hand.z+=.22*stride;az=lerp(az,.08,stride)}
   if(a.kind===3){hand.x+=.28*wind;az+=.61*wind}
 }
 if(state==='menu'&&a.kind===3){az=-2.11;el=.09}
 if(state==='menu'&&(a.kind>=4||!a.foe&&weapon>=8)){az=a.foe?(gallery?-1.91:-2.65):-1.73;el=.235+.04*breath}
 if(state==='menu'&&a.kind===2)el=.295+.015*breath
 az=lerp(az,1.21,guard);el=lerp(el,.82,guard)
 if(attack){
  const mix=ease(u/.084)
  r.blade.copy(a.fromHand||base).lerp(hand,mix)
  r.az=lerp(a.fromAz??idleAz,az,mix);r.el=lerp(a.fromEl??0,el,mix)
 }
 else{r.blade.lerp(hand,1-Math.exp(-dt*26));blend('az',az,25);blend('el',el,25)}
 for(const {arm,elbow,hand:glove,s} of a.arms){
  const off=V(.387+.12*wind,.997+.14*run+.024*breath,.201-.278*step*run-.39*cut)
  off.lerp(V(.31,1.439,.394),guard)
  if(charging&&weapon===3)off.lerp(r.blade.clone().add(V(.105,-.12,-.1)),charging)
  else if(charging&&weapon===2)off.lerp(V(-.22,1.34,.53),charging)
  else if(a.kind>=4||!a.foe&&weapon>=8){
    const target=r.blade.clone().add(V(sin(r.az)*cos(r.el),sin(r.el),cos(r.az)*cos(r.el)).multiplyScalar(-.49))
    off.lerp(target,.93)
  }
  else if(dual)off.lerp(V(.22-.56*beat,1.34-.41*beat,.24+.56*(1-abs(beat))),dance)
  else if(style===1)off.lerp(V(.52,.94,-.22),wind+cut)
  else if(style===3)off.lerp(r.blade.clone().add(V(.105,-.12,-.1)),load*release)
  else if(style===4||style===6)off.lerp(V(.72,1.41,-.25),cut).lerp(V(.31,1.23,.61),wind)
  else if(thrust)off.lerp(V(.58,1.19,-.49),drive)
  else if(heavy)off.lerp(r.blade.clone().add(V(.068,-.082,-.09)),load*release)
  if(art===4)off.y+=air
  if(s===1)r.offhand.lerp(off,1-Math.exp(-dt*(dual?55:30)))
  const target=(s===-1?r.blade:r.offhand).clone().sub(a.hips.position).applyQuaternion(inv)
  solve(arm,elbow,target,V(s*.74,-.76,-.66),.32,.325)
  if(s===-1){
   const wrist=glove.position.clone().applyQuaternion(elbow.quaternion).add(elbow.position).applyQuaternion(arm.quaternion).add(arm.position).applyQuaternion(torsoQ).add(a.hips.position)
   a.sword.position.copy(wrist)
   a.sword.rotation.set(-lerp(r.el,0,tilt),lerp(r.az,-1.3,tilt),-.75*rev*(wind+cut),'YXZ')
   if(style===4||style===6){
    const align=technique===4&&emissions.length?1:ease((rel+.081)/.078)*(1-ease(rel/.105))
    const level=new T.Quaternion().setFromEuler(new T.Euler(style===4?.055:0,a.dir-r.yaw,style===6?PI/2:0,'YXZ'))
    a.sword.quaternion.slerp(level,align)
   }
  }
 }
 if(a.tails)for(const [j,node] of a.tails.entries()){
  const s=j?1:-1
   const k=a.kind===1?1:.4
   const spring=node.userData
   if(r.hairFresh!==true||!spring.omega)spring.omega={x:0,z:0}
   if(j===1)r.hairFresh=true
   const pitch=k*(.14*stride+.44*run+.35*duck+.05*cos(t*2+s)+.27*drive+.22*recoil)
   const roll=k*(s*(.08+.15*run+.055*sin(t*2))-.21*twist+.16*clamp(yawErr,-1,1))
   const n=Math.max(1,Math.ceil(dt*100)),h=dt/n
   for(let sub=0;sub<n;sub++){
    for(const axis of ['x','z']){
     const target=axis==='x'?pitch:roll
     spring.omega[axis]+=((target-node.rotation[axis])*191-18*spring.omega[axis])*h
    node.rotation[axis]+=spring.omega[axis]*h
    }
   }
 }
 const lag=blend('lag',clamp(-twist*.53+dx*.08,-.62,.62),7)
 for(const {node,s,base,tilt} of a.extras){
    node.rotation.x=dampValue(node.rotation.x,base+.36*run+.18*stride+.34*duck+.044*sin(t*3.2+s),10,dt)
    node.rotation.z=dampValue(node.rotation.z,s*tilt+lag*.44+.044*cos(t*3.6+s),8,dt)
 }
 a.coat.forEach((g,j)=>{g.rotation.x=dampValue(g.rotation.x,.34+.64*drive+.36*glide+.26*run+.11*sin(t*4+j)+.57*duck+.21*stride,9,dt);g.rotation.z=(j?1:-1)*.21+lag*.5})
 a.locks.forEach((g,j)=>{
  g.rotation.x=dampValue(g.rotation.x,.12+.5*drive+.34*glide+.27*run+.035*sin(t*3+j*.5)+.39*duck+.31*stride+.14*recoil,8+j*.51,dt)
  g.rotation.z=dampValue(g.rotation.z,(j-4)*.048+.037*sin(t*2+j*.21)+lag*.72,6+j*.61,dt)
 })
 if(a.second||!a.foe&&(weapon===2||weapon===7)){
  const leftBlade=a.second||(weapon===7?jadeSword:secondary)
  leftBlade.position.copy(a.root.worldToLocal(a.arms[1].hand.getWorldPosition(V())))
  leftBlade.rotation.set(blend('leftPitch',lerp(-.22,.57*beat,dance),55),blend('leftYaw',lerp(1.05,-1.67*beat,dance),55),0,'YXZ')
 }
 updateBlade(a,attack&&rel>-.11&&rel<(technique===2?.484:art===2?.244:.185)&&!((style===4||style===6)&&a.struck),t)

 a.trail.visible=roll&&!dead
 if(roll){
  a.trail.position.copy(a.x).addScaledVector(a.evade,-.79);a.trail.position.y=.055
  a.trail.rotation.order='YXZ';a.trail.rotation.y=Math.atan2(a.evade.x,a.evade.z);a.trail.rotation.x=-PI/2
  a.trail.scale.set((a.foe?2.4:4.1)*clamp(1-u/.34),1.5,1)
 }
 a.indicator.visible=a.foe&&!dead&&state!=='menu'&&!['cut','heavy'].includes(a.action)
 a.indicator.position.y=2.54+.05*sin(t*4)
 a.fx.visible=(attack&&u<a.wind-.025||charging>0)&&a.sword.visible
 if(!a.foe)a.fx.material.color.set(a.art?a.art.color:charging>=1||fin&&rite===1?0xffbc49:0x60ffff)
 if(a.fx.visible){a.sword.localToWorld(a.fx.position.set(0,0,!a.foe?armsList[weapon][4]-.1:a.kind>=3?armsList[a.kind+4][4]-.08:a.kind===2?1.65:1.43));a.fx.scale.setScalar(.25+load*(a.kind===2?1.2:.78))}
}
const tips=['第三刀重斩，蓄力后踏步上挑','横斩扫身，蓄力放出六米剑气','每次命中缩短闪避冷却','击退强敌，蓄力震波破架势','左右侧投，弹刀或闪红刀补一枚','短刺穿身，蓄力突进九米六','再按攻击召回，弹刀自动回旋','快慢双剑，蓄力三连','大范围横扫，蓄力重劈','中距点刺，蓄力连戳']
const signs=[
'M9 50l11-13-4-4 3-3 4 3L49 5l-3 12-19 20 4 4-3 3-5-4-10 13z',
'M5 48l12-10-3-5 3-2 4 4Q41 22 49 4Q48 20 25 39l3 5-3 1-5-4L9 53z',
'M4 47l11-10-3-4 3-2 3 3L38 9l-2 11-14 17 3 4-3 2-4-3-11 11z M22 48l8-8-2-4 3-2 2 2 18-24-2 11-12 16 2 4-3 2-3-2-8 9z',
'M6 48l10-11-6-6 4-3 4 2 21-23 11-2-2 12-21 22 3 4-4 4-6-6-11 11z',
'M9 43l10-15 24-22-11 22-12 8-7 11z M5 32l3-14 12-10-5 13z M24 47l12-10 14-4-12 12z',
'M5 50l25-28-6-4 13-2L52 3l-7 16-13 12 1-6L9 53z',
'M5 37L20 9l25-3-19 9-4 10 7 8 11-3 11-13-7 25-32 10 14-11-8-9z',
 'M3 6L11 9 45 43 50 39 53 42 42 53 39 50 42 46 6 12Z M51 3L49 12 12 48 14 51 10 55 2 47 6 43 9 45 44 5Z',
 'M4 50L30 25 27 21 32 17 34 20Q46 17 52 2Q56 22 39 32L34 29 8 54Z',
 'M4 50L32 22 29 18 34 19Q33 12 43 12Q51 12 54 2Q52 19 44 17Q38 15 38 22L42 26 35 25 8 54Z'
]
const armsList=[
 ['直刀','三连斩','拔刀一闪',2.61,1.58],
 ['太刀','居合横切','月牙剑气',3.2,1.97],
 ['双刀','双切回气','四连乱舞',2.35,1.13],
 ['巨刃','跃劈击退','裂地震波',4.5,2.24],
 ['飞刀','侧步飞掷','三刃齐发',9,.8],
 ['枪刃','直刺','穿云长突',3.3,2.22],
 ['回旋刃','投掷 / 召回','旋刃风暴',8,1.06],
 ['雌雄双股剑','错剑','三叠剑',2.94,1.86],
 ['青龙偃月刀','横扫','春秋斩',3.96,2.76],
 ['丈八蛇矛','点刺','蛇牙连刺',4.18,2.98]
]
let weapon=0,charge=null,loaded=false,rite=1,ammo=3,refill=0,cinema=0
const shots=[],streaks=[],goldEdge='!#ffda83',iceEdge='!#80fff4'
function forge(i,parent){
 const g=group(parent),l=armsList[i][4],h=i===3?.155:i===4?.077:.046,c=i===3||i===5?goldEdge:iceEdge
 if(i>=7)return imperialWeapon(g,i)
 if(i===4){
   // A thin throwing blade with a faceted ridge and ring pommel.
   box(g,0x143849,0,0,-.017,.056,.062,.344)
   for(let n=-2;n<=2;n++)box(g,0xe5b662,0,0,n*.062,.062,.067,.016)
   shape(g,new T.TorusGeometry(.077,.014,6,24),goldEdge,0,0,-.25).rotation.y=PI/2
   box(g,goldEdge,0,0,.155,.073,.235,.046)
   const point=new T.OctahedronGeometry(1)
   shape(g,point,0x5db5bc,0,0,.47,.047,.099,.34)
   shape(g,point,'!#bfffff',0,0,.478,.04,.111,.335)
   shape(g,point,0x203c61,0,0,.392,.062,.052,.233)
   oval(g,'!#94ffc2',0,0,.22,.07,.05,.053)
   return g
 }
 box(g,0x162440,0,0,0,.058,.066,.49)
 for(let n=-2;n<=2;n++)box(g,0xeec582,0,0,n*.09,.061,.069,.022)
 box(g,0xdeaf61,0,0,.215,.093,.36,.06)
 oval(g,c,-.05,0,.215,.04,.062,.062)
 if(i===6){
   for(const s of [-1,1]){
    const wing=group(g,0,0,.61);wing.rotation.x=s*1.08
    box(wing,0x1a4762,0,0,.39,.075,.19,.78)
    box(wing,c,0,.1,.39,.06,.036,.83)
    box(wing,goldEdge,0,.02,.81,.065,.22,.055).rotation.x=.52
   }
   shape(g,new T.TorusGeometry(.23,.027,6,32),goldEdge,0,0,.61).rotation.y=PI/2
   oval(g,0x205283,0,0,.61,.085,.162,.162)
   oval(g,'!#97faff',0,0,.61,.097,.08,.08)
 }else{
   const root=i===5?1.37:.23
   if(i===5)box(g,0x263758,0,0,.8,.075,.078,1.25)
   for(let n=0;n<8;n++){
    const d=(l-root)/8,z=root+d*(n+.5),y=i===1?.18*(n/8)**2:0,w=h*(n===7?.48:n===6?.78:1)
    box(g,i===3?0x334768:0xb9dafa,0,y,z,.06,w*2,d+.005)
    box(g,c,0,y-w,z,.067,.026,d+.006)
    if(i===3||i===5)box(g,goldEdge,-.032,y+.018,z,.008,.018,d+.004)
   }
   if(i===5)for(let s of [-1,1])box(g,c,0,s*.103,1.53,.049,.052,.47).rotation.x=s*.46
 }
 return g
}
const rack=[p.sword,...armsList.slice(1).map((_,i)=>forge(i+1,p.root))],secondary=forge(2,p.root),jadeSword=imperialWeapon(group(p.root),7,true)
function specLabel(i){
 const a=arts[i]
 return 'E  '+a.name+'　·　'+a.tip+'　'+a.cd+'秒'
}
function equip(i){
 weapon=i;p.sword=rack[i];secondary.visible=i===2;jadeSword.visible=i===7
 rack.forEach((m,j)=>{m.visible=i===j;$('rack').children[j].classList.toggle('selected',i===j)})
 const [name,quick,long]=armsList[i]
 if($('heroTitle').textContent==='白龙'){$('heroInfo').textContent=name+'　'+tips[i];$('heroNumbers').textContent=finishers[i][0]+'　·　'+finishers[i][3]}
 $('technique').textContent=tips[i]+'　·　完美闪避 → '+finishers[i][0]
 $('artInfo').textContent=specLabel(i)
 $('heroArt').textContent=specLabel(i)
 $('moves').textContent=name+'　·　短按 '+quick+'　/　长按 '+long
}
armsList.forEach(([name],i)=>{
 const el=document.createElement('button');el.innerHTML='<span>'+((i+1)%10)+'</span><svg viewBox="0 0 56 56" aria-hidden="true"><path d="'+signs[i]+'"/></svg>'+(i>=7?['双股剑','偃月刀','蛇矛'][i-7]:name);el.title=name;el.onclick=()=>{equip(i);el.blur()};$('rack').append(el)
})
function chargeRatio(){
 const start=charge
 return start===null?0:clamp((time-start)/.42)
}
function releaseJ(){
 if(charge===null)return
 loaded=time-charge>=.42;charge=null;queue='KeyJ';expiry=time+.29
}
function streak(pos,yaw,tilt,col,length,wait=0,ring=false,thin=false){
 const geo=ring?new T.RingGeometry(.96,1,80):new T.SphereGeometry(1,12,8)
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:col,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 scene.add(m);m.position.copy(pos);m.rotation.set(ring?-PI/2:0,yaw,tilt,'YXZ')
 m.visible=false;streaks.push({m,age:-wait,length,ring,thin})
}
let flow=0
function crescent(a){
 const heavy=a.action==='heavy',nodes=[],colors=[],idx=[]
 const radius=armsList[weapon][4]+.68
 for(let i=0;i<=48;i++){
   const f=i/48,theta=(f-.5)*2.94,w=Math.sin(PI*f)**.72
   for(const edge of [0,.86,1]){
    const r=radius-(1-edge)*w*(heavy?.83:.52)
    nodes.push(sin(theta)*r,0,cos(theta)*r)
    colors.push(edge===1?1:.19,.9,1,edge===0?0:w*(edge===1?1:.48))
   }
   const j=i*3
   if(i)for(let k=j;k<j+2;k++)idx.push(k-3,k-2,k,k,k-2,k+1)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(nodes,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));geo.setIndex(idx)
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}))
 m.position.copy(a.x).setY(1.25)
 m.rotation.set(0,a.dir,a.power?(rite===1?1.25:[1.04,0,a.multi?-.81:.81,1.56,0,0,0,a.multi?-.76:.76,1.1,.01][weapon]):weapon===1?.09:weapon===3?1.55:weapon===2?(a.multi%2?.74:-.74):heavy?1.25:a.reverse?.39:-.39,'YXZ')
 scene.add(m);streaks.push({m,age:0,arc:true})
}
function visuals(dt){
 if(state==='fight')postureHUD()
 const target=state==='fight'&&(pierce(p)&&p.age<p.wind||p.action==='dash'||finActive()&&weapon===5&&p.age<p.wind+.18)?1:0
 flow=dampValue(flow,target,target?17:6,dt)
 for(let i=streaks.length-1;i>=0;i--){
  const {m,length,ring,thin}=streaks[i],k=(streaks[i].age+=dt)/(thin?.19:ring?.39:.31)
  if(k>=1){scene.remove(m);m.geometry.dispose();m.material.dispose();streaks.splice(i,1);continue}
  if(k<0)continue
  if(streaks[i].arc){m.scale.setScalar(.88+.28*k);m.material.opacity=(1-k)**2;continue}
  m.visible=true;m.material.opacity=1-k*k
  const r=length*(1-(1-k)**(ring?2:6))
  m.scale.set(r,ring?r:(thin?.026:.081)*(1-k),thin?.019:.047)
 }
 if(weapon===6)p.sword.visible=!shots.length||p.power&&['cut','heavy'].includes(p.action)&&rite===1
 hookView(p.art?.tip?p.sword.localToWorld(V(0,0,2.2)):null,p.art?.tip)
 if(weapon===4){
   const throwing=['cut','heavy'].includes(p.action)&&(!p.power||rite===2)
   p.sword.visible=p.art?(p.age<p.wind||p.age>p.wind+.51||((p.age-p.wind)%.115)>.065):!(throwing&&p.struck&&p.age-p.wind<.115)&&(ammo>0||p.power&&['cut','heavy'].includes(p.action))
 }
 const ratio=chargeRatio(),charging=ratio>0&&state==='fight'
 $('load').style.setProperty('--charge',ratio*100+'%')
 const a=p.lubu?['方天画戟','横扫','裂甲重劈']:armsList[weapon],txt=a[0]+(weapon===4?'  '+ammo+'/3':'')+'　'+(charging?(ratio>=1?'松开 · ':'蓄力 · ')+a[2]:a[1]+' / '+a[2])
 if($('load').textContent!==txt)$('load').textContent=txt
 cinema=max(0,cinema-dt)
 const k=sin(PI*cinema/.76)
 $('film').style.opacity=k
 const f=44-5*k+7*flow
 if(cam.fov!==f){cam.fov=f;cam.updateProjectionMatrix()}
}
const finishers=[
 // name, contact time, colour, short description
 ['破晓挑天',.238,0x64fbff,'贴地突进，反手挑斩'],
 ['镜月居合',.294,0xa2a1ff,'收刀蓄势，横放月牙'],
 ['双燕交锋',.184,0xff80bf,'交错进身，左右连斩'],
 ['坠星裂地',.385,0xffad41,'跃起压剑，重砸震地'],
 ['飞星逐影',.195,0x80ffba,'腾身后撤，三刃合击'],
 ['苍龙贯日',.219,0xffdf81,'一枪穿身，回马收势'],
 ['环月折返',.205,0x61caff,'旋刃绕身，往返夹击'],
 ['桃花错',.224,0xffaecf,'错步双剑，交叉斩返'],
 ['青龙出水',.34,0x63ffcf,'贴地掠进，龙刃上挑'],
 ['惊雷破阵',.25,0xff8456,'沉肩压步，爆发贯刺']
]
const finName=()=>p.lubu?"鬼神斩":rite===1?'天坠断月':finishers[weapon][0]
const finColor=()=>p.lubu?0xff6728:finishers[weapon][2]
const finActive=()=>p.power&&rite===2&&(p.action==='cut'||p.action==='heavy')
const finStep=(w,t)=>{
 const length=p.startDist,base=p.wind
 switch(w){
 case 0:return [max(0,length-1.44)*rush((t-.03)/(base-.03)),.44*sin(PI*ease(t/.285))]
 case 1:return [min(1.16,max(0,length-2.5))*ease((t-.14)/.16),0]
 case 2:return [max(0,length-1.64)*ease(t/base),.62*sin(TAU*ease(t/.46))]
 case 3:return [max(0,length-1.9)*ease(t/base),0]
 case 4:return [-min(1.42,max(0,8.7-length))*ease(t/.32),.58*ease(t/.34)]
 case 5:return [max(0,length-1.92)*rush((t-.055)/(base-.055))+3.96*ease((t-base)/.175),0]
 case 6:return [0,-.96*ease(t/.36)]
 case 7:return [max(0,length-1.58)*ease(t/base),.69*sin(TAU*ease(t/.406))]
 case 8:return [max(0,length-2.1)*ease(t/base),-.65*sin(PI*ease(t/.37))]
 case 9:return [max(0,length-2.32)*rush((t-.04)/(base-.04)),0]
 }
}
function finishTravel(dt){
 const u=p.age,w=weapon,axis=direction(p.dir)
 const [z,x]=finStep(w,u),[pz,px]=finStep(w,u-dt)
 p.x.addScaledVector(axis,z-pz).addScaledVector(direction(p.dir+PI/2),x-px)
 constrain(p.x)
 if((w===0||w===2||w===5)&&z-pz>.006)wake(p,axis,dt,w===5)
 if(w===5&&u>p.wind+.176&&!p.turned){
  p.turned=true;p.dir=angle(p,e)
 }
}
function finishImpact(w,at,yaw,part,last){
 const col=finishers[w][2]
 if(w===3){
  const ground=at.clone().setY(.06)
  for(const r of [1.4,2.75])streak(ground,0,0,col,r,(r-1.4)*.07,true)
  for(let j=0;j<10;j++){
   const a=j*TAU/10
   streak(ground.clone().addScaledVector(direction(a),1.24).setY(.13),a+PI/2,.125,col,1.18,.026,false,true)
  }
  burst(ground,goldEdge,32);sound('chop')
 }else if(w===5||w===9){
  for(let s=-1;s<=1;s++)streak(at.clone().setY(1.24+s*.128),yaw+PI/2,.025*s,s===0?0xffffff:col,3.3,.022*abs(s),false,s!==0)
 }else{
  const tilt=[1.06,.03,part?-.81:.81,0,(part-1)*.7,0,part?-.36:.36,part?-.76:.76,1.14,.04][w]
  for(let j=-1;j<=1;j++)streak(at.clone().setY(1.2+.126*j),yaw,tilt+.032*j,j?col:0xffffff,j?1.55:w===1?3.23:2,.021*abs(j),false,j!==0)
  if(w===8||w===6)streak(at.clone().setY(.17),yaw,0,col,1.44,0,true)
 }
 if(last){burst(at,'!#'+col.toString(16).padStart(6,'0'),28);slow=.215}
}
function makeCounter(w){
 const total=wards?30:40
 const damage=w===2||w===7?[total*.4,total*.6]:w===4?[total*.3,total*.3,total*.4]:w===6?[total*.4,total*.6]:[total]
 return {w,damage,counted:false}
}
function sightPoint(yaw){
 const axis=direction(yaw)
 return p.x.clone().addScaledVector(axis,clamp(e.x.clone().sub(p.x).dot(axis),1.4,9)).setY(1.23)
}
function loose(kind,range,speed,dmg,offset=0,fin=null,part=0,art=false){
 emissions.push({kind,range,speed,dmg,offset,fin,part,art,yaw:p.dir})
}
// Release once the arm IK and weapon transform for this frame have both been solved.
const emissions=[]
// Each strip samples the actual simulated trajectory. Reuse a fixed vertex buffer per shot.
function drawFlight(s){
 const trail=s.trail,geo=trail.geometry,pts=s.path
 pts.push(s.m.position.clone())
 if(pts.length>14)pts.shift()
 const width=(s.art?1.85:1)*(s.kind===6?.13:s.kind===4?.048:.08)*(s.fin?1.45:1)
 for(let i=0;i<pts.length;i++){
   const v=pts[i],u=i/(pts.length-1)
   for(const j of [0,1]){
    geo.attributes.position.setXYZ(2*i+j,v.x,v.y+width*(j-.5)*u,v.z)
    geo.attributes.color.setXYZW(2*i+j,1,1,1,u*u*(j?.97:.27))
   }
 }
 geo.setDrawRange(0,(pts.length-1)*6)
 geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true
}
const discCenter=.61
function flushShots(){
 if(!emissions.length)return
 for(const spec of emissions.splice(0)){
  const {kind,offset,fin,part,yaw}=spec
  const m=group(scene),grip=p.sword.getWorldPosition(V()),q=p.sword.getWorldQuaternion(new T.Quaternion())
  const wave=kind===1||kind===3,disk=kind===6
  const pivot=disk?discCenter:kind===4?.68:0
  const origin=grip.clone().add(V(0,0,pivot).applyQuaternion(q))
  if(wave){
   const ground=kind===3
   const point=p.sword.localToWorld(V(0,ground?0:.05,ground?1.6:.86))
   origin.copy(point).setY(ground?.14:clamp(point.y,.96,1.46))
   const size=fin?1.75:1.25
   const arc=shape(m,new T.TorusGeometry(size,fin?.074:.047,6,48,PI*.84),fin?'!#b6b3ff':ground?goldEdge:iceEdge,0,0,-size)
   arc.rotation.set(PI/2,0,.08*PI)
   if(fin)halo(m,0,0,0,1.46,finColor(),.65)
  }else{
   const blade=rack[kind].clone()
   blade.visible=true;blade.position.set(0,0,-pivot);blade.quaternion.identity()
   m.add(blade)
   if(fin)halo(m,0,0,0,.86,finColor(),.82)
  }
  m.position.copy(origin)
  const axis=direction(yaw)
  // Locked throws sample the opponent once. Free shots converge on the visible reticle.
  const aim=!fin&&p.sight?p.sight.clone():e.x.clone()
  aim.y=kind===3?.14:1.23
  const ray=aim.clone().sub(origin).setY(0)
  const span=max(.2,ray.length())
  if(ray.dot(axis)<.05)ray.copy(axis)
  const dir=ray.normalize().applyAxisAngle(up,offset)
  const side=V(dir.z,0,-dir.x)
  if(wave)m.rotation.y=Math.atan2(dir.x,dir.z)
  else m.quaternion.copy(q)
  const s={...spec,m,dir,origin,span,side,aim,q,grip,d:0,back:false,hit:false,spin:0,travel:0}
  s.range=max(.14,spec.range-max(0,origin.clone().sub(p.x).dot(axis)))
  if(spec.art){
   s.impact=kind===4?7:10
   if(disk){s.range=min(s.range,span);s.hover=0;s.pulses=0}
   halo(m,0,0,0,.58,arts[kind].color,.78)
  }
  if(fin&&disk)s.range=span+1.55
  if(fin&&kind===4){s.speed=span/(.158+part*.093);s.range=span+.65}
  s.trail=ribbonMesh(false);s.trail.geometry.setDrawRange(0,0);s.path=[origin.clone()]
  s.trail.material.color.set(spec.art?arts[kind].color:fin?finColor():kind===3?0xffb649:0x8efcff)
  shots.push(s)
  if(!wave)burst(grip,iceEdge,4)
 }
}
function recycleShot(s){
 s.mark?.dispose()
 scene.remove(s.m,s.trail);s.trail.geometry.dispose();s.trail.material.dispose()
 for(const child of s.m.children)if(child.isSprite)child.material.dispose()
 if(s.kind===1||s.kind===3)s.m.children[0].geometry.dispose()
}
const catchPoint=()=>p.sword.localToWorld(V(0,0,discCenter))
function shotContact(s,from,foe=e){
 const {m,kind,fin}=s
 const end=m.position
 const seg=end.clone().sub(from).setY(0)
 const f=clamp(foe.x.clone().sub(from).setY(0).dot(seg)/max(.000001,seg.lengthSq()))
 const here=from.clone().lerp(end,f)
 const radius=kind===4?.54:kind===6?.94:fin?1.57:1.24
 if(royale&&foe.action==='dash'&&foe.age<.31)return
 if(!s.hit&&Math.hypot(here.x-foe.x.x,here.z-foe.x.z)<=radius){
   s.hit=true;strike(p,foe,s,fin,s.back?1:s.part)
 }
}
function advance(dt){
 if(ammo<3&&(refill-=dt)<=0){ammo++;refill=.92}
 for(let i=shots.length-1;i>=0&&state==='fight';i--){
  const s=shots[i],{m,kind,dir,speed,fin}=s
  const from=m.position.clone(),disk=kind===6
  const step=speed*dt
  let caught=false
  if(s.back||s.d<s.range)s.travel+=step
  if(s.back){
   const hand=catchPoint()
   const left=m.position.distanceTo(hand)
   dir.subVectors(hand,m.position).normalize()
   m.position.addScaledVector(dir,min(step,left))
   caught=left<=step+.025||s.travel>34
  }else{
   s.d=min(s.range,s.d+step)
   const u=clamp(s.d/s.span)
   m.position.copy(s.origin).addScaledVector(dir,s.d)
   m.position.y=lerp(s.origin.y,s.aim.y,u)
   if(s.art&&kind===4){
    m.position.addScaledVector(s.side,(s.part%2?-.76:.76)*sin(PI*u))
    m.position.y+=.27*sin(PI*u)
   }
   if(fin&&kind===4){
    const arc=sin(PI*u)
    m.position.addScaledVector(s.side,(s.part-1)*1.22*arc)
    m.position.y+=arc*(s.part===1?1.14:.33)
   }
   if(fin&&disk)m.position.addScaledVector(s.side,.89*sin(PI*u))
  }
  if(disk){
   s.spin+=dt*22
   const r=new T.Quaternion().setFromEuler(new T.Euler(0,s.spin+Math.atan2(dir.x,dir.z)+(s.back?PI:0),PI/2,'YXZ'))
   m.quaternion.copy(s.q).slerp(r,ease(s.travel/1.15))
   if(s.back)m.quaternion.slerp(p.sword.getWorldQuaternion(new T.Quaternion()),1-ease(m.position.distanceTo(catchPoint())/1.18))
  }else if(kind===4){
   const aim=m.position.clone().sub(from).normalize()
   m.quaternion.copy(s.q).slerp(new T.Quaternion().setFromUnitVectors(V(0,0,1),aim),ease(s.d/.62))
  }
  drawFlight(s)
  if(royale){for(const enemy of roster)if(enemy.hp>0&&!s.hit)shotContact(s,s.travel===step?s.grip:from,enemy)}
  else shotContact(s,s.travel===step?s.grip:from)
  if(s.d>=s.range&&!s.back&&disk){
   if(s.art){
    if(!s.mark)s.mark=sigil(scene,m.position,1.56,arts[6].color,true)
    s.hover+=dt;s.mark.update(clamp(s.hover/.92))
    if(s.pulses<3&&s.hover>=.22*(s.pulses+1)){
     s.pulses++;sound('whiff')
     streak(m.position.clone().setY(.16),0,0,arts[6].color,1.56,0,true)
     areaHit(m.position,1.56,dir,8,8)
    }
    if(s.hover<.92)continue
    s.mark.dispose();s.mark=null;s.speed=23
   }
   s.back=true;s.hit=false
   if(fin){s.speed=24;sound('whiff')}
  }else if((!disk&&s.hit)||(s.back?caught:s.d>=s.range)){
   recycleShot(s);shots.splice(i,1)
  }
 }
}
function deliverFin(){
 const w=weapon,fin=p.execution
 p.struck=true
 if(w===4||w===6||w===1){
  sound('whiff');record('投射')
  if(w===4)for(let j=0;j<3;j++)loose(4,11,29,0,0,fin,j)
  else loose(w,11,w===6?22:31,0,0,fin)
 }else{
  if(w!==5)crescent(p)
  strike(p,e,null,fin,0)
 }
}

function deliver(){
 if(finActive())return deliverFin()
 if(!p.power&&weapon===3){
   const landing=p.x.clone().addScaledVector(direction(p.dir),2.04).setY(.075)
   streak(landing,0,0,0xffb449,2.7,0,true);burst(landing,goldEdge,23)
 }

 if(!pierce(p)&&(p.power||![4,6,9].includes(weapon)))crescent(p)
 if(weapon===9)wake(p,direction(p.dir),.04,true)
 p.struck=true
 if(p.power)return strike(p,e)
 const w=weapon,c=p.charged
 if(w===4||w===6||c&&(w===1||w===3)){
  sound('whiff');record('投射')
  if(w===4){
   const n=c?ammo:1
   for(let i=0;i<n;i++)loose(4,9,28,c?14:19,(i-(n-1)/2)*.085)
   if(ammo===3)refill=.92
   ammo-=n
  }else loose(w,w===6?8:6,w===6?15:26,w===6?(c?23:13):w===1?36:43)
 }else strike(p,e)
}

equip(0)
let savedPick=0,gallery=false,viewIndex=0,modelAngle=.27,focusZoom=0,zoomGoal=0,spin=null
function viewModel(idx){
 viewIndex=(idx+7)%7
 const i=viewIndex-1,f=i>=0?profiles[i]:null,role=i>=0?rivals[i]:null
 choose(i<0?savedPick:i)
 modelAngle=.24
 $('roster').querySelectorAll('button').forEach((el,k)=>el.classList.toggle('current',k===viewIndex))
 $('heroTitle').textContent=f?f.name:'白龙'
 $('heroTag').textContent=f?f.id+'　/　'+f.stage:'GPT　/　玩家'
 $('heroLore').textContent=f?f.style:'十兵 · 白龙剑客'
 $('heroInfo').textContent=f?f.tip:armsList[weapon][0]+'　'+tips[weapon]
 $('heroNumbers').textContent=f?'韧性 '+role.poise+'　·　重击 '+role.heavy:finishers[weapon][0]+'　·　'+finishers[weapon][3]
 $('heroArt').hidden=i>=0;document.body.classList.toggle('previewPlayer',i<0)
}
function exhibit(on){
 gallery=on;spin=null;focusZoom=zoomGoal=0
 document.body.classList.toggle('gallery',on)
 $('showroom').hidden=!on
 if(on){savedPick=pick;viewModel(0)}
 else{choose(savedPick);reset()}
}
$('inspect').onclick=()=>exhibit(true)
$('return').onclick=()=>exhibit(false)
$('zoom').onclick=()=>zoomGoal=zoomGoal>.45?0:1
$('roster').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>viewModel(i))
$('showroom').onpointerdown=v=>{
 if(v.target.closest('button'))return
 spin=v.clientX;v.currentTarget.setPointerCapture(v.pointerId)
}
$('showroom').onpointermove=v=>{
 if(spin===null)return
 modelAngle+=(v.clientX-spin)*TAU/innerWidth;spin=v.clientX
}
$('showroom').onlostpointercapture=()=>spin=null
$('showroom').onwheel=v=>{zoomGoal=clamp(zoomGoal-v.deltaY*.0016)}
let touch=matchMedia('(pointer:coarse)').matches; const held=new Set()
function setTouch(value){
 if(touch===value)return
 touch=value; $('pad').hidden=!touch||state!=='fight';$('keys').hidden=touch||!['menu','fight'].includes(state)
}
addEventListener('pointerdown',v=>setTouch(v.pointerType==='touch'),true)
addEventListener('keydown',()=>setTouch(false),true)
let state='menu',resumeState='fight',time=0,delay=0,freeze=0,slow=0,notice=0,wins=[0,0],muted=false,queue='',expiry=0,ai=1,turn=0,combo=0,camYaw=0,stats,history=[]
const direction=y=>V(sin(y),0,cos(y)),angle=(a,b)=>Math.atan2(b.x.x-a.x.x,b.x.z-a.x.z)
function sound(s){if(!muted)A.play(s)}
let kick=0,kickAge=0,kickSide=1,shakeLevel=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1
function recoil(power,side=1){
 kick=max(power,kick*Math.exp(-kickAge*19));kickAge=0;kickSide=side
}
function shake(dt){
 if(!kick)return
 const k=kick*shakeLevel*Math.exp(-kickAge*19)
 if(kickAge>.24){kick=0;return}
 cam.rotateX(k*.013*cos(62*kickAge));cam.rotateY(kickSide*k*.009*sin(51*kickAge))
 cam.rotateZ(kickSide*k*.006*cos(42*kickAge));kickAge+=dt
 cam.updateMatrixWorld()
}
function clash(a,b,id){
 const heavy=a===p?weapon===3||weapon===8||a.charged:a.kind===2||a.kind===4||a.action==='heavy'
 id=id||(heavy?'S09':'S01')
 const perfect=id==='S05',big=id==='S09',n=perfect?30:big?23:10
 const at=b.x.clone().lerp(a.x,min(.45,.73/max(.01,a.x.distanceTo(b.x)))).setY(1.28)
 const pan=clamp(at.clone().project(cam).x,-1,1)*.42
 if(!muted)A.clash(id,pan)
 freeze=max(freeze,perfect?.094:big?.078:.037)
 recoil(perfect?1:big?1.13:.42,pan<0?-1:1)
 for(let i=0;i<n;i++){
  const f=(i%2?1:-1)*(2+rand()*6),v=V(cos(a.dir)*f+rand()-.5,rand()*6-1,-sin(a.dir)*f+rand()-.5)
  const m=box(scene,i%3===0?'!#fffbe1':big?'!#ff8736':'!#ffd35a',at.x,at.y,at.z,.023,.023,.12+rand()*.28)
  m.position.addScaledVector(v,.021);m.lookAt(m.position.clone().add(v));sparks.push({m,v,life:.11+rand()*.21})
 }
 if(perfect||big)streak(at,a.dir,.47,0xffdf88,perfect?2.4:1.7,0,false,true)
 if(perfect)streak(at,a.dir,-.87,0xffffff,1.45,0,false,true)
}
function music(){
 A.setVolume('master',muted?0:1)
 const track=state==='menu'?'M04':state==='over'?'M05':royale?.war?'M01':royale?(survivors().length<=3?'M02':'M03'):['M02','M02','M01','M03','M01','M03'][pick]
 A.score(track,state==='pause')
}
function unlockScore(){
 A.init();A.resume();music()
 window.removeEventListener('pointerdown',unlockScore,true)
 window.removeEventListener('keydown',unlockScore,true)
}
window.addEventListener('pointerdown',unlockScore,true)
window.addEventListener('keydown',unlockScore,true)
window.addEventListener('keydown',ev=>{
 if(ev.code==='KeyH'&&!ev.repeat&&!ev.ctrlKey&&!ev.altKey){
  shakeLevel=shakeLevel===1?.45:shakeLevel?0:1
  say('镜头震动 · '+(shakeLevel===1?'标准':shakeLevel?'轻微':'关闭'),1)
 }
})

function say(s,t=.75){$('toast').textContent=s;notice=t}
// Practice is isolated from campaign progression and win records.
let practice=false,drill=0,session={},timingUntil=0
const lessons=['实战','金刀','红刀']
function train(){
 practice=true;drill=0;tour=false;begin()
}
function chooseDrill(){
 if(!practice||state!=='fight')return
 drill=(drill+1)%lessons.length
 reset();mode('fight');say('演武 · '+lessons[drill],.68)
}
$('train').onclick=train;$('drills').onclick=chooseDrill
$('again').onclick=()=>{if(state==='pause'){state='fight';begin()}}
function judge(label,age){
 if(!practice)return
 $('timing').textContent=label+(age!==undefined?'　提前 '+Math.round(age*1000)+' ms':'')
 timingUntil=time+1.24
}
function showResults(m){
 const paused=m==='pause',summary=m==='over'||paused
 $('again').hidden=!paused
 $('recap').hidden=!summary
 if(!summary)return
 $('again').textContent=practice?'重置练习':'重试本场'
 $('sub').textContent=practice?'演 武 · '+lessons[drill]:profiles[pick].stage+'　·　'+(tour?pick>=3?'桃园闯关':'三境连战':'单挑')
 if(paused){
   $('desc').innerHTML=practice?'G 切换实战、金刀、红刀<br>R 复位　·　演武不计战绩':'金刀按 L 弹刀　红刀按 K 闪避<br>破印后按 J 追斩'
 }
 if(paused)$('desc').innerHTML+='<div class="skillDesc">'+specLabel(weapon)+'</div>'
 const details='破防 '+session.breaks+'　追斩 '+session.counters+'　最高连击 '+session.best
 $('recap').innerHTML=details+'<br>造成伤害 '+session.dealt+'　承受伤害 '+session.taken
}
const popups=[]
let flash=0,lastHit=-2,hitChain=0
function contact(a,label,style,light=''){
 if(light){flash=.22;$('tint').style.setProperty('--flash',light)}
 const el=document.createElement('div')
 el.className=style;el.textContent=label
 $('floaters').append(el)
 popups.push({el,at:a.x.clone().setY(a.foe?1.37:1.24),side:a.foe?1:-1,age:0,lane:popups.filter(p=>p.side===(a.foe?1:-1)).length%3})
}
function cleanFX(){
 for(const f of popups)f.el.remove()
 popups.length=0;flash=hitChain=timingUntil=0;lastHit=-2
 $('tint').style.opacity=0;$('timing').hidden=true
}
function hitReport(b,loss,resist,shattered,counter,baseImpact,guarded,fin){
 if(!b.foe){
   session.taken+=loss;hitChain=0
   contact(b,(guarded?'挡 ':'−')+loss,'hurt',guarded?'#ddb06466':'#bf233fb8')
   if(!guarded)judge(b.action==='block'?'红刀破防 · 改用闪避':'受击 · 留意出手时机')
   else judge('起防太早',b.age)
   return
 }
 session.dealt+=loss
 if(counter&&!fin?.counted){session.counters++;if(fin)fin.counted=true}
 if(resist){contact(b,'挡  −'+baseImpact+' 韧','light');return}
 hitChain=time-lastHit<1.18?hitChain+1:1;lastHit=time
 session.best=max(session.best,hitChain)
 contact(b,(hitChain>1?hitChain+' 连  ':'')+'−'+loss,counter||shattered?'fin':'hit',counter?'#74f8e994':'')
}
function readyMeter(id,txt,value,maxTime){
 const el=$(id),waiting=value>0
 const label=txt+(waiting?' '+value.toFixed(1):'')
 if(el.textContent!==label)el.textContent=label
 el.classList.toggle('spent',waiting);el.style.setProperty('--pct',100*clamp(1-value/maxTime)+'%')
}
function combatHUD(dt){
 if(state==='menu')return
 cam.updateMatrixWorld()
 flash=max(0,flash-dt)
 $('tint').style.opacity=flash/.22
 for(let i=popups.length-1;i>=0;i--){
  const f=popups[i],k=(f.age+=dt)/.56
  if(k>=1){f.el.remove();popups.splice(i,1);continue}
  const pt=f.at.clone().project(cam)
  f.el.style.left=clamp(50+50*pt.x+f.side*(7+2*k),8,92)+'%'
  f.el.style.top=clamp(50-50*pt.y-8*ease(k)-f.lane*4.3,23,77)+'%'
  f.el.style.opacity=pt.z>1?0:1-ease((k-.65)/.35)
 }
 if(state!=='fight')return
 const phase=$('phase')
 phase.hidden=pick<3||!!royale
 if(!phase.hidden){
   const cast=['cut','heavy'].includes(e.action)&&!e.struck
   const text=(rage(e)?'二阶':'一阶')+'　'+(cast?e.special?.name||bossName(e,e.action==='heavy'):rage(e)?bossNamePhase(e):profiles[pick].style)
   if(phase.textContent!==text)phase.textContent=text
   phase.classList.toggle('enraged',rage(e))
 }
 const spec=p.lubu?warArt:arts[weapon]
 readyMeter('artTime',(touch?'技':'E')+' '+spec.name,artCD>0?Math.ceil(artCD*10)/10:0,spec.cd)
 $('artPad').textContent=artCD>0?Math.ceil(artCD):'技'
 $('artPad').classList.toggle('spent',artCD>0)
 readyMeter('guardTime',touch?'格':'L 弹刀',p.guard,.5)
 readyMeter('evadeTime',touch?'闪':'K 闪避',p.cool,.87)
 $('timing').hidden=!practice||time>timingUntil
 const heavy=e.action==='heavy',active=(heavy||e.action==='cut')&&!e.struck&&(!royale||threatensHero(e))
 const pt=e.x.clone().setY(1.91).project(cam),off=pt.z>1||pt.z< -1||abs(pt.x)>.96
 const cue=$('cue')
 cue.hidden=!active&&!off
 if(cue.hidden)return
 const right=e.x.clone().sub(p.x).dot(direction(camYaw+PI/2))>0
 const x=off?(right?92:8):clamp(50+pt.x*50+(pt.x>.64?-1:1)*6,7,93)
 const y=off?47:clamp(50-pt.y*50,26,69)
 cue.style.left=x+'%';cue.style.top=y+'%'
 const due=active&&e.wind-e.age<(heavy?.19:.21)
 cue.classList.toggle('now',due);cue.classList.toggle('off',off)
 cue.style.setProperty('--tell',heavy?'#ff8a80':'#ffdb7d')
 $('cueText').textContent=(off&&!right?'‹ ':'')+(active?(heavy?'闪':'弹'):'敌')+(off&&right?' ›':'')
 $('clockRing').style.strokeDashoffset=100*(1-clamp(e.age/max(.001,e.wind)))
}

function mode(m){
 document.body.dataset.mode=m;$('foename').hidden=m!=='menu';
 drag=null;charge=null;loaded=false;state=m;held.clear();queue='';syncMouse()
 $('drills').hidden=!practice||m!=='fight'
 $('drills').textContent=(touch?'切换':'G 切换')+' · '+lessons[drill]
 const menu=['menu','pause','over'].includes(m)
 $('panel').hidden=!menu;$('hud').hidden=m==='menu';$('pause').hidden=m!=='fight';$('pad').hidden=!touch||m!=='fight'
 $('keys').hidden=touch||menu&&m!=='menu';$('back').hidden=m==='menu'
 if(royale&&menu){brPanel(m);say('');$('prompt').textContent=''}else if(menu){
 $('title').textContent=m==='menu'?'斩域':m==='pause'?'暂停':wins[0]>wins[1]?'胜出':'惜败'
 $('desc').innerHTML=m==='menu'?'三局两胜　·　近身剑斗':m==='pause'?'金刀将至按 L 弹刀<br>红刀将至按 K 完美闪避<br>F 切换视角 · H 调节震动':wins.join('　比　')+'<br>弹刀 '+stats.parry+'　完美闪避 '+stats.dodge
 $('go').textContent=m==='menu'?'拔 刀 入 阵':m==='pause'?'继 续':'再 战 一 场'
 panelView(m);showResults(m);say('');$('prompt').textContent=''
 }
 music()
}
function act(a,m){
 if(a.foe){a.special=null;a.tempo='';if(a.mind)a.mind.armed=0}
 else if(m==='cut'||m==='heavy')a.intent={delay:.105+aiRoll()*.064}
 if(!a.foe)a.art=null;if(a.foe&&m!=='cut'&&m!=='heavy')blinking=false;if(a.velocity&&m!=='idle')a.velocity.setScalar(0);a.action=m;a.age=0;a.struck=false;a.speed=0}
let wards=3,pressure=0,opening=0
let landingLead=.32,parryCD=0,guardHits=0,guardTimer=0,poise=100,maxPoise=100,broken=0,regenWait=0,blinkCD=0,away=0,blinking=false,landed=false
function guarding(){
 if(royale)return e.br.block>0&&e.br.break<=0
 return !(e.special&&e.struck)&&broken<=0&&opening<=0&&e.action!=='down'&&e.action!=='dash'&&e.action!=='hurt'
}
function postureHUD(){
 const ready=!royale&&e.action==='idle'&&guardHits+(weapon===2||weapon===7||weapon===9&&p.charged?.5:weapon===3||weapon===8||weapon===5?2:1)>=3&&parryCD<=0&&guardTimer>0&&guarding();const label=broken>0?'破防 '+broken.toFixed(1)+'s':opening>0?'反击窗口':(ready?'将弹反 · ':pressing()?'强攻 · ':'韧性 ')+Math.ceil(poise)+' / '+maxPoise
 const bar=$('poise')
 if(bar.textContent!==label)bar.textContent=label
 bar.style.setProperty('--left',100*(broken>0?broken/1.42:poise/maxPoise)+'%')
 bar.classList.toggle('broken',broken>0)
}
function drain(n){
 if(broken>0)return false
 regenWait=2.25;poise=max(0,poise-n)
 if(poise>0)return false
 guardHits=0;broken=1.42;pressure=0;ai=1.53;e.retort=e.follow=blinking=landed=false
 e.deflect=null;e.parryTime=0;act(e,'hurt');e.stun=.65
 const at=e.x.clone().setY(1.27)
 burst(at,goldEdge,36);streak(e.x.clone().setY(.08),0,0,0xffaa44,2.25,0,true)
 session.breaks++;record('击破韧性');sound('superHit');say('破防 · 追击',.7)
 return true
}
function updateDuel(dt,dist){
 blinkCD-=dt;regenWait-=dt;parryCD-=dt;guardTimer-=dt;if(guardTimer<=0)guardHits=0
 if(broken>0){
   broken=max(0,broken-dt)
   if(!broken){poise=maxPoise;record('重整架势');if(e.action==='hurt')act(e,'idle')}
 }else if(regenWait<=0&&opening<=0)poise=min(maxPoise,poise+dt*12)
 away=dist>3.24&&opening<=0&&!broken?min(1.5,away+dt):max(0,away-3*dt)
}
function pursuit(){
 turn++;e.follow=false;e.retort=false
 e.lastHeavy=wards===2||wards!==1&&(pick===2?!e.lastHeavy:turn%3===0)
 slash(e,e.lastHeavy)
 landingLead=e.lastHeavy?.48:.32;blinking=true;landed=false;away=0;blinkCD=[3.3,2.8,3.65,3.1,4.1,3.36][pick]
 e.wind=max(.6,e.wind);ai=e.wind+.7
 record('闪现追击');say(e.lastHeavy?'追击 · 红刀':'追击 · 金刀',.43)
 streak(e.x.clone().setY(.09),0,0,0xcf8bff,1.75,0,true)
}
function relocate(){
 landed=true
 // Stay in front of the player, on the original attack line.
 const start=e.x.clone(),axis=start.clone().sub(p.x).normalize()
 if(start.distanceTo(p.x)<2.05||p.action==='dash')return
 e.x.copy(p.x).addScaledVector(axis,1.63)
 constrain(e.x);e.dir=angle(e,p);e.motion.yaw=e.dir;e.motion.prev.copy(e.x);e.legs.forEach(l=>l.plant=null)
 const line=start.clone().lerp(e.x,.5),half=start.distanceTo(e.x)*.5
 for(let i=0;i<3;i++)streak(line.clone().setY(.6+i*.38),e.dir+PI/2,.02*(i-1),0xd79aff,half,0,false,true)
 burst(start.setY(1.1),'!#c08aff',13);burst(e.x.clone().setY(1),'!#ffcc88',14);sound('dodge')
 record('闪现落地')
}
function seals(){
 for(const [bit,name,label] of [[1,'steel','弹刀'],[2,'fire','完美闪避']]){
  const el=$(name),done=!(wards&bit)
  el.classList.toggle('done',done)
  el.textContent=(done?'✓  ':'◇  ')+label
 }
}
function defend(bit){
 guardHits=0;rite=bit;charge=null;blinking=false;drain(bit===1?39:34)
 if(weapon===4&&ammo<3){ammo++;record('截刃补刀')}
 if(weapon===6&&shots.length&&!shots[0].fin)recall()
 const fresh=!!(wards&bit)
 wards&=~bit
 if(royale){e.br.wards=wards;e.br.poise=poise;e.br.break=broken;royale.hold=1.48}
 if(fresh){seals();record(bit===1?'破金印':'破赤印')}
 if(royale||fresh||!wards||practice&&drill||bit===2){
   opening=wards?.99:1.36;p.chain=1.12
   ai=opening+.12
   say(royale?(touch?'斩':'J')+' · '+finName():!fresh?(touch?'斩':'J')+' · '+finName():wards?'破一印 · 追斩':fresh?'双印已破 · 追斩':'反击！',.78)
 }else{
   say(wards===1?'还需弹开金刀':'还需闪过红刀',.72)
 }
 pressure=0
}
let artCD=0,field=null
const hookView=makeHook(scene)
function clearField(){
 field?.mark?.dispose()
 field=null
}
function resetArt(){
 artCD=0;p.art=null;clearField();hookView(null,null)
}
function useArt(){
 queue='';charge=null;loaded=false
 const w=weapon,spec=p.lubu?warArt:arts[w]
 if(artCD>0||w===6&&(shots.length||emissions.length))return
 const axis=direction(p.dir),side=direction(p.dir+PI/2)
 const dist=p.x.distanceTo(e.x)
 const sign=held.has('KeyA')?1:-1
 const origin=p.x.clone(),reach=clamp(e.x.clone().sub(origin).dot(axis),1.55,8)
 p.fromHand=p.motion.blade.clone();p.fromAz=p.motion.az;p.fromEl=p.motion.el
 act(p,w===3?'heavy':'cut')
 p.art={w,axis,side,sign,origin,reach,dist,color:spec.color,end:spec.end,tip:null,beats:0,guarded:false}
 p.sight=lockedView?null:sightPoint(p.dir)
 p.wind=spec.wind;p.power=p.charged=p.reverse=p.turned=false
 p.throwStep=0;p.multi=0;p.execution=null;p.last=-2;p.wake=false
 p.ribbon.material.color.set(spec.color)
 artCD=spec.cd
 record(spec.name);say(spec.name,.62)
 sound(w===0?'guardPing':w===3?'chop':w===4?'whiff':'dodge')
 if(w===0)streak(origin.clone().setY(.065),0,0,spec.color,1.44,0,true)
 if(w===2)streak(origin.clone().setY(.08),0,0,spec.color,.87,0,true)
}
// Route skill contacts through the ordinary guard, posture, dodge and damage rules.
function areaHit(center,radius,axis,dmg,impact,already){
 for(const other of royale?roster:[e]){
   if(other.hp<=0||already?.has(other)||Math.hypot(other.x.x-center.x,other.x.z-center.z)>radius)continue
   if(artHit(axis,dmg,impact,other))already?.add(other)
 }
}
function artHit(axis,dmg,impact,target=e){
 if(state!=='fight'||target.hp<=0||target.action==='dash'&&target.age<.31)return false
 const hp=target.hp
 strike(p,target,{kind:weapon,dir:axis,dmg,impact,art:true})
 return target.hp<hp
}
function plantField(a){
 clearField()
 const moon=a.w===1
 const center=a.origin.clone().addScaledVector(a.axis,moon?min(a.reach,4.6):1.78)
 constrain(center)
 field={center,axis:a.axis,yaw:p.dir,age:0,index:0,moon,color:a.color,hit:false,
  mark:moon?sigil(scene,center,1.87,a.color):null}
}
function tickField(dt){
 if(!field)return
 const f=field
 f.age+=dt
 if(f.moon){
  f.mark.update(clamp(f.age/.65))
  if(f.age<(f.index?.65:.425))return
  const tilt=f.index?-.71:.71
  const site=f.center.clone().setY(1.29)
  for(let j=-1;j<=1;j++)streak(site.clone().setY(1.25+j*.16),f.yaw,tilt,j?f.color:0xffffff,2.26,.01*abs(j),false,j!==0)
  sound('whiff')
  areaHit(f.center,1.87,f.axis,18,18)
  if(++f.index===2)clearField()
 }else{
  if(f.age<.108*f.index)return
  const site=f.center.clone().addScaledVector(f.axis,f.index*1.45)
  const foot=site.clone().setY(.08)
  streak(foot,0,0,f.color,1.48,0,true)
  for(let j=-2;j<=2;j++){
   const angle=f.yaw+j*.58
   streak(foot.clone().addScaledVector(direction(angle),.7).setY(.26),angle+PI/2,-.44,f.color,.84,.01*abs(j))
  }
  burst(foot,goldEdge,18);sound(f.index?'chop':'superHit')
  if(royale)areaHit(site,1.51,f.axis,44,66,f.targets??=new Set());else if(!f.hit&&e.x.distanceTo(site)<=1.51)f.hit=artHit(f.axis,44,66)
  if(++f.index===3)clearField()
 }
}
function updateHook(a,dt){
 const t=p.age-p.wind
 if(t<0)return
 if(!a.tip){p.struck=true;a.tip=a.origin.clone().addScaledVector(a.axis,2.1).setY(1.2);sound('whiff')}
 if(!a.retract){
  const range=min(8,2.1+t*26)
  a.tip.copy(a.origin).addScaledVector(a.axis,range).setY(1.2)
  const delta=e.x.clone().sub(a.origin),along=delta.dot(a.axis)
  if(along>=.45&&along<=range+.49&&abs(delta.dot(a.side))<.73){
   const braced=guarding()&&cos(e.dir-angle(e,p))>.12
   const victim=e
   if(artHit(a.axis,21,31)&&victim.hp>0){
    a.hookTarget=victim
    a.hooked=true;a.tip.copy(e.x).setY(1.21)
    a.pull=min(max(0,p.x.distanceTo(e.x)-1.78),braced&&!broken?2.05:5.9)*((pick===2||pick>=4)&&!broken?.4:1)
    e.push.setScalar(0);sound('guardPing');record('钩中')
    say(a.pull>2?'牵引 · 接斩':'锁龙 · 收枪',.38)
   }
   a.retract=p.age
  }else if(range>=8)a.retract=p.age
 }
 if(a.retract){
  const u=p.age-a.retract
  if(a.hooked&&e===a.hookTarget){
   const pull=a.pull*(ease(u/.215)-ease((u-dt)/.215))
   e.x.addScaledVector(direction(angle(e,p)),min(pull,max(0,e.x.distanceTo(p.x)-1.65)))
   constrain(e.x);a.tip.copy(e.x).setY(1.2)
  }else a.tip.addScaledVector(a.axis,-dt*27)
  if(u>.215){a.tip=null;act(p,'idle')}
 }
}
function tickArt(dt){
 const a=p.art,u=p.age,w=a.w,rel=u-p.wind
 const stride=(lo,hi)=>ease((u-lo)/(hi-lo))-ease((u-dt-lo)/(hi-lo))
 if(w>=7)bladeArt(a,dt)
 else if(w===0){
  p.x.addScaledVector(a.axis,min(max(0,p.x.distanceTo(e.x)-1.52),(a.guarded?3.7:1.96)*stride(p.wind-.135,p.wind)))
  if(!p.struck&&rel>=0){
   p.struck=true;crescent(p);sound('whiff')
   if(p.x.distanceTo(e.x)<2.82&&cos(p.dir-angle(p,e))>.24){
    if(a.guarded){
     streak(e.x.clone().setY(1.18),p.dir,.84,a.color,2.46)
     streak(e.x.clone().setY(1.24),p.dir,-.84,a.color,2.42,.035)
    }
    artHit(a.axis,a.guarded?(wards?30:40):21,28)
   }
  }
 }else if(w===1){
  if(rel>=0&&!p.struck){
   p.struck=true;plantField(a);sound('whiff');crescent(p)
   streak(field.center.clone().setY(.084),0,0,a.color,1.87,0,true)
  }
  if(rel>0){
   p.x.addScaledVector(a.axis,-2.48*stride(p.wind,p.wind+.32))
   if(rel<.31)wake(p,a.axis.clone().negate(),dt,false)
  }
 }else if(w===2){
  const f=ease(u/.635),turn=a.sign*f*2.22
  const pivot=a.origin.clone().addScaledVector(a.axis,min(4.68,a.dist))
  const radius=lerp(min(4.68,a.dist),1.79,ease(u/.16))
  p.dir=Math.atan2(a.axis.x,a.axis.z)+turn
  p.x.copy(pivot).addScaledVector(direction(p.dir),-radius)
  constrain(p.x)
  if(lockedView&&a.dist<=4.68)p.dir=angle(p,e)
  if(a.beats<4&&rel>=.129*a.beats){
   p.struck=true;p.multi=a.beats++;p.reverse=!!(p.multi%2);crescent(p);sound('whiff')
   if(p.x.distanceTo(e.x)<2.72&&cos(p.dir-angle(p,e))>.13&&artHit(direction(p.dir),10,10)&&a.beats===4){
    p.cool=0;record('回气');say('闪避就绪',.43)
   }
  }
 }else if(w===3){
  if(rel>=0&&!p.struck){p.struck=true;plantField(a);tickField(0)}
 }else if(w===4){
  p.x.addScaledVector(a.side,a.sign*2.7*stride(0,.66))
  if(a.beats<5&&rel>=a.beats*.115){
   p.struck=true;const j=a.beats++
   loose(4,10,26,9,0,null,j,true);sound('whiff');record('投射')
   if(a.beats===5){ammo=3;refill=0;record('补满');say('飞刀补满',.38)}
  }
 }else if(w===5){
  updateHook(a,dt)
 }else if(!p.struck&&rel>=0){
  p.struck=true;loose(6,8,18,10,0,null,0,true);sound('whiff');record('投射')
 }
 constrain(p.x)
 if(u>=a.end&&p.art)act(p,'idle')
}

function reset(){
 newMind(e)
 resetArt();cleanFX()
 for(const s of shots)recycleShot(s)
 shots.length=emissions.length=0;p.execution=null;ammo=3;visuals(1);refill=0;cinema=0;charge=null;p.charged=false
 wards=3;pressure=opening=0;seals()
 maxPoise=poise=rivals[pick].poise;broken=away=regenWait=0;guardTimer=parryCD=guardHits=0;blinkCD=.88;blinking=landed=false;postureHUD()
 p.turned=false;p.sight=null;p.power=false;e.power=false;e.retort=false;e.lastHeavy=false

 for(let s of sparks){scene.remove(s.m);}sparks.length=0;
 for(const a of [p,e]){act(a,'idle');a.wind=0;a.struck=false;a.hp=a.maxHp=a.foe?rivals[pick].hp:100;a.cool=a.guard=a.chain=a.last=0;a.x.set(0,0,a.foe?-2.7:2.7);a.dir=a.foe?0:PI;a.walk=0;a.deflect=null;a.motion=null;a.legs.forEach(l=>l.plant=null);a.parryTime=0;a.push=V();a.velocity=V()}
 cam.userData.focus=null;camYaw=0;kick=freeze=slow=0;ai=1.25;combo=0;turn=0;queue='';delay=0
 p.inDanger=false;e.follow=false;e.inDanger=false;pose(p,time);pose(e,time); $('enemy').textContent=profiles[pick].name+' · '+profiles[pick].id;bars()
}
// Last survivor. All positions and loot are in world coordinates. No shared duel scores.
const cast=[p,...roster]
const survivors=()=>cast.filter(a=>a.hp>0||a.br?.rise>0)
const nameplates=roster.map(a=>{
 const el=document.createElement('div');el.className='plate';el.textContent=profiles[a.kind].name
 $('battleUI').append(el);return el
})
function showPlates(){
 for(const [i,b] of roster.entries()){
  const el=nameplates[i],point=b.x.clone().setY(2.9).project(cam)
  el.textContent=fighterName(b);el.classList.toggle('friend',!hostile(p,b))
  el.hidden=b.br.dead||point.z>1||point.z< -1||Math.abs(point.x)>.94||point.y>.56||point.y<-.74
  if(el.hidden)continue
  el.style.left=50+point.x*50+'%';el.style.top=50-point.y*50+'%'
  el.classList.toggle('marked',b===e)
  el.style.setProperty('--hp',100*b.hp/b.maxHp+'%')
  el.style.setProperty('--armor',b.br.armor/60*100+'%')
 }
}
const fighterName=a=>a.br?.name||(a===p?'白龙':profiles[a.kind].name)
const battleRoot=group(scene),battleFloor=group(battleRoot),lootRoot=group(battleRoot)
battleRoot.visible=false
// 逐鹿台：计时只使用战斗时钟，暂停、慢动作和重开不会串局。
const WIND=4,MIGHT=5,DRAIN=6,EDGE=7,REBIRTH=8
const relics=[
 {name:'疾风符',tag:'疾风',color:0x54ffd0,seconds:9,detail:'移速 +35%',icon:'M18 31 L52 16 L39 31 H79 L25 80 L42 48 H10 Z'},
 {name:'虎力符',tag:'虎力',color:0xff9b3d,seconds:8,detail:'伤害 +25%',icon:'M17 20 L34 28 L46 13 L59 28 L76 20 L72 58 L46 79 L21 58 Z M25 36 L38 40 L41 48 L30 46 Z M68 36 L54 40 L51 48 L63 46 Z M37 55 L55 55 L46 66 Z'},
 {name:'饮血符',tag:'饮血',color:0xff649d,seconds:8,detail:'吸血 25% · 上限 25',icon:'M46 10 C42 26 18 38 20 56 A26 26 0 0 0 72 56 C73 41 52 26 46 10 Z M37 48 H43 V40 H50 V48 H58 V55 H50 V64 H43 V55 H37 Z'},
 {name:'名刀',tag:'名刀',color:0x8deaff,detail:'挡致命一击 · 护身 1.2 秒',icon:'M23 54 Q40 19 80 10 Q53 30 39 65 L29 66 Z M10 47 L48 73 L45 78 L7 52 Z M20 60 L29 67 L17 82 L8 75 Z'},
 {name:'复活甲',tag:'复活甲',color:0xffdf80,detail:'倒地 1.5 秒后恢复 40 生命',icon:'M12 20 L31 13 Q46 37 61 13 L80 20 L74 41 L66 38 L70 68 L46 80 L22 68 L26 38 L18 41 Z M28 43 L46 61 L64 43 L46 50 Z'}
]
const relic=k=>relics[k-WIND]
const colorHex=k=>'#'+lootColors[k].toString(16).padStart(6,'0')
const lootColors=[0xff7276,0x58cbff,0xffc34f,0xb994ff,...relics.map(x=>x.color)],lootModels=[]
const hasRelic=(a,k)=>a.br?.gifts[k]>royale.seconds
const runBonus=a=>royale&&hasRelic(a,WIND)?1.35:1
const protectedNow=a=>a.br.guardUntil>royale.seconds
function relicIcon(k){
 const info=relic(k),col=colorHex(k),rare=k>=EDGE
 const root=group(nullParent)
 const map=tex(256,c=>{
  c.translate(128,101)
  c.rotate(Math.PI/4)
  c.shadowColor=col;c.shadowBlur=21;c.fillStyle='#0a1628';c.fillRect(-57,-57,114,114)
  c.shadowBlur=0;c.strokeStyle=col;c.lineWidth=5;c.strokeRect(-57,-57,114,114)
  if(rare){c.lineWidth=2;c.strokeRect(-66,-66,132,132)}
  c.rotate(-Math.PI/4)
  c.translate(-46,-46);c.fillStyle=col;c.fill(new Path2D(info.icon),'evenodd')
  c.translate(46,46)
  c.font='bold 41px "Microsoft YaHei",sans-serif';c.textAlign='center'
  c.lineWidth=11;c.lineJoin='round';c.strokeStyle='#0c1626';c.strokeText(info.name,0,134)
  c.fillStyle='#fff5d9';c.fillText(info.name,0,134)
 })
 const sign=put(root,new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,fog:false})),0,rare?1.37:1.09,0)
 sign.scale.setScalar(rare?1.62:1.34)
 ring(root,rare?.86:.67,.049,'!'+col,0,.008,0,40)
 halo(root,0,.26,0,rare?2.6:1.7,info.color,.68)
 if(rare){
  ring(root,.71,.019,'!'+col,0,.014,0,40)
  const beam=new T.MeshBasicMaterial({color:info.color,transparent:true,opacity:.19,depthWrite:false,blending:T.AdditiveBlending})
  shape(root,new T.CylinderGeometry(.04,.33,5,12,1,true),beam,0,2.5,0)
 }
 return root
}
function sendRelics(){
 const r=royale
 r.sent=true
 // Opposite drops are selected together, away from occupied ground.
 let score=-1,sites
 for(let i=0;i<96;i++){
  const u=direction(TAU*supplyRoll()).multiplyScalar(6.7+supplyRoll()*5.4)
  const pair=[u,u.clone().negate()]
  const space=min(...pair.map(v=>min(...r.loot.map(it=>it.at.distanceTo(v)),...survivors().map(a=>a.x.distanceTo(v)))))
  if(space>score){sites=pair;score=space}
 }
 for(const [i,v] of sites.entries()){
  spawnDrop(v,EDGE+i,-1,'relic')
  streak(v.clone().setY(.1),0,0,lootColors[EDGE+i],2.1,0,true)
 }
 brFeed('名刀与复活甲已降临');sound('ui')
}
function claimRelic(a,k){
 const info=relic(k),d=a.br
 d.collected.push(info.name)
 d.gifts[k]=info.seconds?royale.seconds+info.seconds:Infinity
 if(k===DRAIN){d.drainLeft=25;d.fraction=0}
 if(k>=EDGE)brFeed(fighterName(a)+' 获得 '+info.name)
 streak(a.x.clone().setY(.08),0,0,info.color,1.45,0,true)
 if(a===p)record('获得'+info.name)
 return info.name+' · '+info.detail+(info.seconds?'　'+info.seconds+' 秒':'')
}
function lifeSteal(a,loss){
 if(!a.hp||!hasRelic(a,DRAIN)||a.hp>=100||loss<=0)return
 const d=a.br
 d.fraction+=loss*.25
 const gain=min(100-a.hp,d.drainLeft,Math.floor(d.fraction))
 d.fraction-=Math.floor(d.fraction)
 if(gain<=0)return
 d.drainLeft-=gain;a.hp+=gain
 if(!d.drainLeft)d.gifts[DRAIN]=0
 if(a===p)contact(p,'+'+gain,'hit','#f4589277')
}
function rescueFX(a,k,msg){
 const at=a.x.clone().setY(.11),color=lootColors[k]
 streak(at,0,0,color,2.1,0,true);streak(at,0,0,color,1.58,.08,true)
 burst(at.clone().setY(1),'!'+colorHex(k),26)
 brFeed(fighterName(a)+' · '+msg)
 if(a===p){say(msg,1);sound(k===EDGE?'parry':'perfect');record(msg)}
}
function clearStun(a){
 const d=a.br
 a.push.setScalar(0);a.chain=a.stun=0;a.deflect=null;a.power=false
 d.break=d.stagger=d.block=0;d.poise=d.max;d.victim=null;d.think=0
 if(a===p){charge=null;loaded=false;queue='';p.execution=null;cinema=0;hookView(null,null)}
 act(a,'idle')
}
function fatalHit(a,source){
 const d=a.br
 if(source&&hasRelic(a,EDGE)){
  d.gifts[EDGE]=0;a.hp=1;d.guardUntil=royale.seconds+1.2
  clearStun(a);rescueFX(a,EDGE,'名刀 · 免死')
  return
 }
 if(hasRelic(a,REBIRTH)){
  d.gifts[REBIRTH]=0;d.rise=royale.seconds+1.5;d.guardUntil=0
  clearStun(a);act(a,'down')
  a.indicator.visible=a.fx.visible=a.trail.visible=a.ribbon.visible=false
  if(a===p){
   held.clear();clearField()
   for(const s of shots)recycleShot(s)
   shots.length=emissions.length=0
  }
  if(a===e){p.chain=0;royale.hold=0;brSelect(closestTo(p))}
  rescueFX(a,REBIRTH,'复活甲 · 重生中')
  return
 }
 brDeath(a,source)
}
function standUp(a){
 const d=a.br
 d.rise=0;a.hp=40;d.burn=0;d.guardUntil=royale.seconds+1
 d.resupply=.6;d.focus=d.goal=null;d.cd=.36
 clearStun(a)
 if(a===p){p.cool=p.guard=0;held.clear();brSelect(closestTo(p))}
 rescueFX(a,REBIRTH,'复活甲 · 重返战场')
}
function renderRelics(){
 const r=royale
 for(const [i,a] of cast.entries()){
  const d=a.br,ringFX=relicEffects[i],down=d.rise>0,guard=protectedNow(a)
  const active=down?REBIRTH:guard?EDGE:hasRelic(a,MIGHT)?MIGHT:hasRelic(a,WIND)?WIND:hasRelic(a,DRAIN)?DRAIN:0
  ringFX.visible=!!active&&!d.dead
  if(ringFX.visible){
   ringFX.position.copy(a.x).setY(.052)
   ringFX.material.color.setHex(lootColors[active])
   ringFX.scale.setScalar((down?1.34:guard?1.19:1)+.055*sin(r.seconds*9))
  }
  const tags=[]
  for(let k=WIND;k<=REBIRTH;k++)if(hasRelic(a,k)){
   const delta=d.gifts[k]-r.seconds
   tags.push([k,relic(k).tag+(Number.isFinite(delta)?' '+Math.ceil(delta)+'s':'')])
  }
  if(down)tags.push([REBIRTH,'重生 '+(d.rise-r.seconds).toFixed(1)+'s'])
  else if(guard)tags.push([EDGE,'护身 '+(d.guardUntil-r.seconds).toFixed(1)+'s'])
  if(a===p){
   const html=tags.map(([k,label])=>'<span style="--tone:'+colorHex(k)+'">'+label+'</span>').join('')
   if(r.oldTags!==html){$('gifts').innerHTML=html;r.oldTags=html}
  }else{
   const el=nameplates[i-1]
   const flag=down?'重生':guard?'护身':tags.map(([k])=>['风','力','血','刀','甲'][k-WIND]).join('')
   const label=fighterName(a)+(a.special&&!a.struck?' '+a.special.name:'')+(flag?' · '+flag:'')
   if(el.textContent!==label)el.textContent=label
  }
 }
}
const relicEffects=cast.map(()=>{
 const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.83})
 const m=ring(battleRoot,.84,.046,mat,0,.052,0,48)
 m.visible=false;return m
})
function openField(){
 const texture=tex(1024,(c,s)=>{
  c.fillStyle='#394449';c.fillRect(0,0,s,s)
  for(let j=0;j<32;j++)for(let i=0;i<32;i++){
   c.fillStyle=['#777169','#756967','#827971','#6e6665'][(Math.floor(rand()*4))]
   c.fillRect(i*32,j*32,31,31)
  }
  rough(c,s,27000)
  c.translate(512,512);c.strokeStyle='#f4c68c96';c.lineWidth=1.4
  for(let d of [46,53,96,102,224,229,368,375,478]){c.beginPath();c.arc(0,0,d,0,TAU);c.stroke()}
  for(let i=0;i<16;i++){
   c.rotate(PI/8);c.beginPath();c.moveTo(-9,64);c.lineTo(0,148);c.lineTo(9,64);c.stroke()
   c.fillStyle='#452d3b44';c.fillRect(-6,163,12,309)
  }
 })
 deck(battleFloor,new T.CircleGeometry(24.8,128),texture)
 cone(battleFloor,0x3e3142,0,-.59,0,24.84,25,1.15,128)
 const sky=new T.TextureLoader().load(skies[2]);sky.colorSpace=T.SRGBColorSpace
 shape(battleRoot,new T.SphereGeometry(88,48,32),new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:false}),0,-3,0).renderOrder=-4
 for(let j=0;j<40;j++){
  const a=j*TAU/40
  const wall=group(battleFloor);wall.rotation.y=a
  box(wall,0x49404d,0,1,27,4.36,3.6,2.2)
  for(let h=-1;h<=1;h++)box(wall,0x3a3245,1.45*h,3.04,27,.84,.68,2)
  if(j%5===0)tower(wall,0,28,4,1.52)
  if(j%2===1){
   cone(wall,ink,0,1.45,24,.11,.135,4.7)
   box(wall,0xaf2931,0,3.09,24,1.16,2.36,.09)
   box(wall,gold,0,4.31,24,1.56,.13,.14)
   box(wall,0xf7ba61,0,3.3,23.94,.53,.53,.04).rotation.z=.785
  }
  cone(wall,0x764656,0,0,39,.29,7,rand()*16+5,8)
 }
 batch(battleFloor)
 for(let k=0;k<4;k++){
  const root=group(nullParent)
  const glow='!#'+lootColors[k].toString(16)
  box(root,0x192431,0,.22,0,.85,.44,.64)
  box(root,glow,0,.43,0,.86,.05,.65)
  box(root,0x3c4750,0,.54,0,.86,.17,.66)
  for(const s of [-1,1])box(root,gold,s*.28,.34,0,.07,.6,.69)
  const icon=group(root,0,1.15,0)
  if(k===0){box(icon,glow,0,0,0,.19,.59,.12);box(icon,glow,0,0,0,.59,.19,.12)}
  if(k===1){cone(icon,glow,0,0,0,.32,.125,.48,5);box(icon,ink,0,.05,.27,.08,.27,.042)}
  if(k===2){box(icon,glow,0,0,0,.14,.72,.08);box(icon,glow,0,-.18,0,.38,.09,.11);icon.rotation.z=-.71}
  if(k===3)shape(icon,new T.OctahedronGeometry(.33),glow,0,0,0)
  ring(root,.64,.035,glow,0,.035,0,32)
  batch(root);lootModels.push(root)
 }
 for(let k=WIND;k<=REBIRTH;k++)lootModels.push(relicIcon(k))
}
const nullParent=new T.Group()
const safeRing=ring(battleRoot,1,.007,'!#86fbec',0,.059,0,160)
const barrier=shape(battleRoot,new T.CylinderGeometry(1,1,2.75,128,1,true),new T.MeshBasicMaterial({color:0x27cfef,transparent:true,opacity:.13,side:T.DoubleSide,depthWrite:false}),0,1.38,0)
// The seven spawns share identical routes to gear. Loot randomization stays independent of combat RNG.
function supplyRoll(){
 const r=royale
 r.supplySeed=r.supplySeed*16807%2147483647
 return r.supplySeed/2147483647
}
function spawnDrop(pos,type,id=-1,origin='start'){
 const mesh=lootModels[type].clone()
 const at=pos.clone().setY(0).clampLength(0,23.1)
 mesh.scale.setScalar(type>=WIND?1:origin==='trophy'?.63:.79)
 mesh.position.copy(at).setY(.025)
 lootRoot.add(mesh)
 const until=origin==='trophy'?royale.seconds+12:Infinity
 royale.loot.push({mesh,type,id,at,origin,until})
}
function removeSupply(item){
 lootRoot.remove(item.mesh)
 const i=royale.loot.indexOf(item)
 if(i>=0)royale.loot.splice(i,1)
}
function laySupplies(){
 const pool=armsList.map((_,i)=>i).filter(i=>i!==weapon)
 const side=supplyRoll()<.5?-1:1
 for(let i=0;i<cast.length;i++){
  const yaw=TAU*i/cast.length
  spawnDrop(direction(yaw+side*.05).multiplyScalar(14),1)
  spawnDrop(direction(yaw-side*.15).multiplyScalar(10.1),0)
  const id=pool.splice(Math.floor(supplyRoll()*pool.length),1)[0]
  spawnDrop(direction(yaw+PI/cast.length).multiplyScalar(13.3),2,id)
 }
 const turn=supplyRoll()*TAU
 spawnDrop(V(),3)
 const charms=[WIND,MIGHT,WIND,MIGHT,DRAIN]
 for(const [i,k] of charms.entries())spawnDrop(direction(turn+TAU*i/5).multiplyScalar(6.1),k)
}
function freeSite(pos,spacing){
 return royale.loot.every(it=>it.at.distanceToSquared(pos)>=spacing*spacing)
}
function dropTrophy(a){
 const r=royale
 // Move overlapping drops a short distance, never transport a knockout across the map.
 const center=a.x.clone().setY(0).clampLength(0,23)
 const facing=supplyRoll()*TAU
 let placed=false
 for(let n=0;n<17;n++){
  const site=center.clone().addScaledVector(direction(facing+n*2.4),n===0?0:n<=8?1.45:2.35).clampLength(0,23)
  if(freeSite(site,1.23)){spawnDrop(site,2,a.br.w,'trophy');placed=true;break}
 }
 if(!placed)spawnDrop(center,2,a.br.w,'trophy')
 // One small extra, only where the ground is not already stocked.
 if(r.radius<4.5||center.length()>r.radius||r.loot.some(it=>it.type!==2&&it.at.distanceToSquared(center)<3.6**2))return
 const type=a.br.armor>0?1:0
 for(let j=0;j<8;j++){
  const site=center.clone().addScaledVector(direction(facing+TAU*j/8),1.82)
  if(site.length()<r.radius&&freeSite(site,1.6)){spawnDrop(site,type,-1,'trophy');break}
 }
}
function replenish(){
 const r=royale,alive=survivors()
 if(r.radius<6||alive.length<2)return
 const inside=r.loot.filter(it=>it.at.length()<r.radius-1.5)
 const missing=[0,1,3].map(type=>{
  const demand=alive.filter(a=>wantsSupply(a,{type})).length
  const stock=inside.filter(it=>it.type===type).length
  return {type,shortage:Math.ceil(demand/2)-stock}
 }).filter(q=>q.shortage>0).sort((a,b)=>b.shortage-a.shortage)
 const scarce=[WIND,MIGHT,DRAIN].filter(k=>!inside.some(it=>it.type===k)&&!alive.some(a=>hasRelic(a,k)))
 if(scarce.length)missing.splice(min(1,missing.length),0,{type:scarce[Math.floor(supplyRoll()*scarce.length)]})
 const budget=min(2,Math.ceil(alive.length/3),missing.length)
 const incoming=[]
 for(const {type} of missing.slice(0,budget)){
  let chosen,space=3.15
  for(let n=0;n<42;n++){
   const radius=(r.radius-2.4)*Math.sqrt(.14+.86*supplyRoll())
   const site=direction(supplyRoll()*TAU).multiplyScalar(radius)
   const gap=min(...r.loot.map(it=>site.distanceTo(it.at)),...alive.map(a=>site.distanceTo(a.x)))
   if(gap>space){space=gap;chosen=site}
  }
  if(chosen){spawnDrop(chosen,type,-1,'supply');incoming.push(relic(type)?.name||['药','甲','','灵酒'][type])}
 }
 if(incoming.length)brFeed('圈内补给 · '+incoming.join(' / '))
}
function maintainSupplies(dt){
 const r=royale
 if(!r.sent&&r.seconds>=6&&r.radius>14)sendRelics()
 r.cleanup-=dt
 if(r.cleanup<=0){
  r.cleanup=.16
  for(let i=r.loot.length-1;i>=0;i--){
   const it=r.loot[i]
   if(it.at.length()>r.radius)it.until=min(it.until,r.seconds+2.8)
   if(it.until<=r.seconds)removeSupply(it)
  }
 }
 if(r.seconds>=r.nextDrop){r.nextDrop+=13;replenish()}
}

function brSelect(a){
 if(!a||a===p||a.hp<=0||!hostile(p,a))return
 if(e!==a){
  if(e.br)e.br.wards=wards
  e=a;pick=a.kind;wards=e.br.wards
  maxPoise=e.br.max;poise=e.br.poise;broken=e.br.break;opening=0;guardHits=0
  seals()
 }
}
// 虎牢关：独立角色与兵器，复用现有骨骼及动作混合器。
function warlord(a){
 a.lubu=true
 const red=0xb21521,bronze=0xf4b343,black=0x201827,hot='!#ff6025'
 const crown=group(a.head,0,.16,0)
 for(const s of [-1,1]){
  const plumeRoot=group(a.head,s*.12,.22,-.02)
  a.extras.push({node:plumeRoot,s,base:-.08,tilt:-.04})
  const path=t=>[s*(.04+.44*t),.67*sin(t*3.28),-1.13*t*t-.12*t]
  const points=Array.from({length:33},(_,i)=>path(i/32))
  fillet(plumeRoot,bronze,.012,points)
  for(let i=1;i<=32;i++){
   const [x,y,z]=points[i]
   const tuft=oval(plumeRoot,i%6===0?black:i%6===1?0xe2421e:red,x,y,z,.047,.115,.032)
   tuft.rotation.x=Math.atan2(z-points[i-1][2],y-points[i-1][1])
  }
  fillet(plumeRoot,bronze,.006,points.map(([x,y,z])=>[x+s*.042,y,z]))
  batch(plumeRoot)
  cone(crown,bronze,s*.124,.062,.162,.003,.065,.21,5).rotation.z=-s*.52
  const pauldron=group(a.arms[s>0?1:0].arm)
  for(let j=0;j<3;j++){
   oval(pauldron,black,0,.04-j*.074,0,.219-j*.017,.105,.218)
   oval(pauldron,bronze,0,.006-j*.074,0,.222-j*.017,.062,.219)
  }
  cone(pauldron,bronze,s*.12,.125,0,.002,.082,.24,5).rotation.z=-s*.8
  batch(pauldron)
  const cape=group(a.chest,s*.129,.42,-.155)
  loft(cape,red,[[.02,.116,.04],[-.45,.163,.034,s*.04,-.1],[-1.05,.19,.025,s*.094,-.26],[-1.28,.018,.01,s*.19,-.32]],10)
  a.extras.push({node:cape,s,base:.13,tilt:.035})
 }
 oval(crown,bronze,0,.066,.202,.095,.135,.045);oval(crown,hot,0,.066,.238,.057,.081,.023);batch(crown)
 const g=a.sword
 g.clear();g.scale.setScalar(1)
 function shaft(z,len,r,col){cone(g,col,0,0,z,r,r,len,12).rotation.x=PI/2}
 shaft(.49,2.51,.034,black)
 for(let i=0;i<17;i++)shaft(-.7+i*.141,.022,.04,bronze)
 for(const z of [-.77,1.11,1.63])shaft(z,.12,.065,bronze)
 cone(g,0xfbf5d6,0,0,1.88,.001,.108,.8,4).rotation.x=PI/2
 for(const s of [-1,1]){
  const path=[[0,0,1.09],[0,s*.19,1.22],[0,s*.264,1.47],[0,s*.2,1.71],[0,s*.09,1.89]]
  const edge=new T.Shape()
  edge.moveTo(1.08,0);edge.bezierCurveTo(1.19,s*.36,1.63,s*.44,1.96,s*.101)
  edge.bezierCurveTo(1.56,s*.271,1.31,s*.192,1.08,0)
  const steel=shape(g,new T.ExtrudeGeometry(edge,{depth:.032,bevelSize:.009,bevelThickness:.009,bevelSegments:2}),0x672336,.016,0,0)
  steel.rotation.y=-PI/2
  fillet(g,bronze,.026,path)
  fillet(g,0xffedc2,.022,path.map(([x,y,z])=>[x,y*1.16,z]))
  fillet(g,red,.033,[[0,0,1.36],[0,s*.12,1.43],[0,s*.25,1.47]])
  fillet(g,hot,.011,[[0,0,1.64],[0,s*.044,1.77],[0,0,2.23]])
  plume(g,red,[[0,0,1.09,.052],[.04,s*.15,.89,.068],[0,s*.16,.59,.003]])
 }
 oval(g,hot,0,0,1.442,.104,.092,.094)
 batch(g);a.root.scale.setScalar(1.16)
 a.ribbon.material.color.set(0xff6025)
}
const namesWar=['吕布','刘备','关羽','张飞'],kitsWar=[8,7,8,9]
const warArt={...arts[8],name:'无双乱舞',cd:7,color:0xff5729}
const warAI={name:'辕门裂地',wind:1.04,reach:4.65,red:true,cd:5.6,color:0xff5729}
const modelsWar=new Map()
function hideActor(a){a.root.visible=a.fx.visible=a.ribbon.visible=a.trail.visible=false}
function warModel(role,cpu=false){
 const id=cpu?4:role
 if(!modelsWar.has(id)){
  const actor=fighter(true,role+2,!role)
  if(!role)warlord(actor)
  wardrobe(actor)
  if(!cpu){actor.foe=false;actor.kind=0;actor.indicator.visible=false}
  modelsWar.set(id,actor)
 }
 return modelsWar.get(id)
}
const hostile=(a,b)=>!royale?.war||a.br.side!==b.br.side
function prepareWar(r,role){
 r.war=true;r.role=role;r.radius=10;r.hero=p;r.old=roster[2];r.nextSwing=0
 hideActor(p);hideActor(roster[2])
 p=cast[0]=warModel(role)
 if(role)roster[2]=cast[3]=warModel(0,true)
 weapon=kitsWar[role]
 p.execution=null;p.inDanger=p.turned=false;p.last=0;p.sight=null;p.intent=null;p.multi=0;p.wake=false
 artCD=0;safeRing.visible=barrier.visible=false
 document.body.classList.add('war');$('warHero').textContent=namesWar[role]
}
function deployWar(r){
 for(const [i,a] of cast.entries()){
  const role=i?i-3:r.role,d=a.br
  if(i&&(role<0||role===r.role)){
   d.dead=true;a.hp=0;a.age=10;hideActor(a);continue
  }
  d.side=role?1:0;d.name=namesWar[role];d.armor=0;d.w=kitsWar[role]
  a.hp=a.maxHp=role?[0,128,160,145][role]+(i?0:42):i?640:365
  d.max=d.poise=role?76:155
  const side=r.role?1:-1
  a.x.set(role?(role-2)*3.1:0,0,side*(role?(role===2?3.8:2.65):-3.8))
  a.dir=a.x.z>0?PI:0;a.walk=0;a.stun=0;a.last=0;a.motion=null
  d.cd=.14+role*.37
  pose(a,time)
 }
 e=roster[r.role?2:4];pick=e.kind;maxPoise=poise=e.br.max;wards=3
 camYaw=angle(p,e)-PI;cam.userData.focus=null
 $('prompt').textContent='E 技能 · C 切换敌将'
 music();say('三英战吕布 · '+fighterName(p),1.55)
}
function endWar(a){
 const r=royale
 if(a!==p&&roster.some(b=>b.hp&&hostile(p,b))){
  if(a===e){p.chain=0;r.hold=0;brSelect(closestTo(p))}
  return
 }
 r.rank=a===p?2:1;wins=r.rank===1?[1,0]:[0,1]
 mode('over');sound(r.rank===1?'victory':'defeat')
}
function warPanel(r,stopped){
 $('sub').textContent='虎牢关　·　三英战吕布'
 $('title').textContent=stopped?'暂停':r.rank===1?'大捷':'败阵'
 $('desc').innerHTML=fighterName(p)+'　·　'+(p.lubu?'方天画戟':armsList[weapon][0])+'<br>'+(stopped?(p.lubu?'击败三英　C 切换敌将':'与义兄弟合击吕布')+'<br>E '+(p.lubu?warArt:arts[weapon]).name+'　K 闪避　L 弹刀':'击败 '+r.kills+' 人　·　用时 '+Math.floor(r.seconds)+' 秒')
 $('recap').textContent='弹刀 '+stats.parry+'　完美闪避 '+stats.dodge
}
function warHUD(r){
 $('health').textContent='生命 '+p.hp+' / '+p.maxHp
 $('enemy').textContent=fighterName(e)+'　'+e.hp+' / '+e.maxHp
 $('blue').style.width=100*p.hp/p.maxHp+'%';$('red').style.width=100*e.hp/e.maxHp+'%'
 $('score').innerHTML='三英战吕布<small>'+(r.role?'合击吕布':'独战三英')+'　·　'+Math.floor(r.seconds)+' 秒</small>'
 $('zoneTxt').textContent=roster.filter(a=>a.br.side===1).map(a=>fighterName(a)+' '+(a.hp||'败')).join('　')
 $('zoneTxt').classList.remove('out')
 if(p.chain<=0){
  const danger=roster.filter(a=>a.hp&&hostile(p,a)&&threatensHero(a)&&!a.struck&&['heavy','cut'].includes(a.action)).sort((a,b)=>a.wind-a.age-b.wind+b.age)[0]
  $('prompt').textContent=danger?fighterName(danger)+' · '+(danger.action==='heavy'?'红刀 闪避':'金刀 弹刀'):p.lubu?'方天画戟　·　C 切换敌将':'与友军合击吕布'
 }
}
const warDialog=$('warDialog')
$('warStart').onclick=()=>warDialog.showModal()
$('warClose').onclick=()=>warDialog.close()
warDialog.querySelectorAll('[data-role]').forEach(btn=>btn.onclick=()=>{warDialog.close();startBR(+btn.dataset.role)})


function startBR(role=null){
 const menuPick=royale?.previous??pick,startWeapon=royale?.kit??weapon
 if(royale)leaveBR()
 if(!lootModels.length)openField()
 choose(menuPick);equip(startWeapon)
 tour=practice=false;drill=0;state='menu';begin()
 royale={previous:menuPick,kit:startWeapon,supplySeed:1+Math.floor(Math.random()*2147483645),loot:[],cleanup:0,seconds:0,radius:23.5,rank:0,kills:0,hold:0,scan:0,feed:[],nextDrop:13,locked:lockedView,oldCam:camYaw}
 battleRoot.visible=true;stages.forEach(m=>m.visible=false)
 scene.fog.color.set(0x935d54);scene.fog.density=.016
 sun.color.set(0xffead5);rim.color.set(0x9ed6ff)
 document.body.classList.add('royale');$('battleUI').hidden=false
 if(Number.isInteger(role))prepareWar(royale,role)
 for(const [i,a] of cast.entries()){
  const heading=i*TAU/7
  if(i)newMind(a)
  a.br={armor:24,gifts:Array(9).fill(0),collected:[],rise:0,guardUntil:0,resupply:0,kills:0,w:i?[0,1,3,7,8,9][i-1]:weapon,cd:.42+rand()*.88,goal:null,focus:null,think:0,wards:3,max:72,poise:72,break:0,stagger:0,burn:0,block:0}
  a.hp=a.maxHp=100
  act(a,'idle');a.root.visible=true;a.motion=null;a.push=V();a.velocity=V();a.guard=a.chain=a.cool=a.parryTime=a.wind=0
  a.power=a.reverse=a.charged=a.follow=false;a.deflect=null
  a.x.copy(direction(heading)).multiplyScalar(18);a.dir=heading+PI
  a.legs.forEach(l=>l.plant=null)
  if(i)pose(a,time)
 }
 if(!royale.war)laySupplies()
 camYaw=0;cam.userData.focus=null;lockedView=true;$('lock').textContent='F · 锁定';syncMouse()
 if(royale.war)return deployWar(royale)
 e=roster[0];pick=0;maxPoise=poise=72
 wards=3;seals();bars()
 $('prompt').textContent='物资靠近拾取　·　X 换武器'
 music();say('逐鹿台 · 七人争雄',1.8)
}
function leaveBR(){
 const r=royale
 if(!r)return
 if(r.war){
  hideActor(p);p.br=null;hideActor(roster[2])
  p=cast[0]=r.hero;roster[2]=cast[3]=r.old
  safeRing.visible=barrier.visible=p.root.visible=true
  document.body.classList.remove('war');$('warHero').textContent='白龙 · GPT'
 }
 royale=null;lockedView=r.locked;$('lock').textContent=lockedView?'F · 锁定':'F · 自由';syncMouse()
 lootRoot.clear();battleRoot.visible=false
 document.body.classList.remove('royale');$('battleUI').hidden=true
 for(const a of roster){
  a.root.visible=a.fx.visible=a.trail.visible=a.ribbon.visible=false
  a.br=null;a.motion=null;act(a,'idle');a.parryTime=0;a.power=false;a.deflect=null
 }
 p.br=null;choose(r.previous);equip(r.kit)
}
function nearWeapon(){
 return royale.loot.filter(v=>v.type===2&&v.id!==weapon&&v.at.distanceToSquared(p.x)<2.89).sort((a,b)=>a.at.distanceToSquared(p.x)-b.at.distanceToSquared(p.x))[0]
}
function swapLoot(){
 const it=nearWeapon()
 if(!p.hp||!it||p.chain>0||!['idle','block'].includes(p.action)||shots.length||emissions.length||field||charge!==null){
  say(it?'收招后再换武器':'靠近金色兵器箱',.49);return
 }
 const old=weapon
 equip(it.id);it.id=old;p.br.w=weapon
 p.chain=0;combo=0;queue='';p.last=-3;p.sight=null;p.power=false
 royale.picked=(royale.picked||0)+1; say('已装备 · '+armsList[weapon][0],.8);sound('ui');record('换武器')
}
function brFeed(label){
 const r=royale
 r.feed.unshift({label,end:r.seconds+4.45})
 r.feed.length=min(3,r.feed.length)
}
function brDeath(a,source){
 const r=royale
 if(a.br.dead)return
 a.br.dead=true;a.hp=0;act(a,'down')
 a.trail.visible=a.indicator.visible=a.ribbon.visible=a.fx.visible=false
 if(source){source.br.kills++;if(source===p){r.kills++;record('击败'+fighterName(a));sound('superHit')}}
 brFeed((source?fighterName(source):'界外')+'　击败　'+fighterName(a))
 if(r.war)return endWar(a)
 if(a!==p&&survivors().length>1)dropTrophy(a)
 const alive=survivors()
 if(alive.length===3&&a!==p)music()
 if(a===p||alive.length===1){
  if(a!==p&&p.br.rise)standUp(p)
  r.rank=a===p?alive.length+1:1
  wins=r.rank===1?[1,0]:[0,1]
  mode('over');sound(r.rank===1?'victory':'defeat');return
 }
 if(a===e){p.chain=0;r.hold=0;brSelect(closestTo(p))}
}
function brPanel(m){
 const r=royale
 if(!r||!['pause','over'].includes(m))return
 const stopped=m==='pause'
 for(const id of ['pick','tour','chapters','rank','foename'])$(id).hidden=true
 $('sub').textContent='逐鹿台　·　七人混战'
 $('title').textContent=stopped?'暂停':r.rank===1?'夺魁':'第 '+r.rank+' 名'
 $('desc').innerHTML=stopped?'X 换武器　C 切换目标　E 技能<br>红箱补血　蓝箱补甲　紫箱回技<br>疾风提速　虎力增伤　饮血回血<br>名刀先免死　复活甲再重生<br>圈外伤害无视名刀和护身':'击败 '+r.kills+' 人　·　存活 '+Math.floor(r.seconds)+' 秒<br>最后武器　'+armsList[weapon][0]
 $('recap').hidden=false;$('recap').textContent='弹刀 '+stats.parry+'　完美闪避 '+stats.dodge+'　拾取 '+(r.picked||0)
 if(!stopped&&p.br.collected.length)$('recap').innerHTML+='<br>获得　'+[...new Set(p.br.collected)].join(' · ')
 $('go').textContent=stopped?'继续':'再来一场'
 $('again').hidden=!stopped;$('again').textContent='重新入场'
 if(r.war)warPanel(r,stopped)
}
function closestTo(a){
 let best=null,dist=Infinity
 for(const b of cast)if(a!==b&&b.hp>0&&hostile(a,b)){
  const d=a.x.distanceToSquared(b.x)
  if(d<dist){best=b;dist=d}
 }
 return best
}
function nextTarget(){
 if(!p.hp||p.chain>0||p.art||p.power&&['heavy','cut'].includes(p.action))return
 const list=roster.filter(a=>a.hp>0&&hostile(p,a)).sort((a,b)=>a.x.distanceTo(p.x)-b.x.distanceTo(p.x))
 brSelect(list[(list.indexOf(e)+1)%list.length]);royale.hold=3.2
 say('锁定 · '+fighterName(e),.45)
}
function brDamage(a,b,amount,impact,block=false,fin=null){
 if(!hostile(a,b)||b.hp<=0||state!=='fight'||protectedNow(b))return
 if(royale.war){
  if(b.br.break>0)block=false
  // 虎牢关：反击、战技与蓄力可破阵，持续正面轻击会被架住。
  if(a===p&&b.foe&&!fin&&!p.power&&!p.art&&b.br.break<=0&&b.action!=='hurt'){
   const front=cos(b.dir-angle(b,p))>-.18
   if(front&&!p.charged){
    block=true
    impact=Math.ceil(impact*.23)
   }else if(p.charged)impact+=21
  }
  if(a.lubu)amount=Math.round(amount*(a===p?1.08:a.special?1.52:1.24))
  else if(a!==p)amount=Math.max(1,Math.round(amount*(b===p?.94:.59)))
 }
 if(hasRelic(a,MIGHT))amount=Math.round(amount*1.25)
 let crushed=false
 const d=b.br
 // 齐备的架势能让人机顶住轻击出手，伤害仍按命中结算。
 const committed=b.foe&&d.break<=0&&['cut','heavy'].includes(b.action)&&!b.struck&&!fin&&!p.chain
 if(committed&&a===p&&(!royale.war||!block)){
  d.poise=max(0,d.poise-impact)
  if(!d.poise){d.break=1.35;record('击破韧性');session.breaks++;sound('superHit')}
 }
 if(block&&d.break<=0){
   d.poise-=impact
   if(d.poise<=0){d.break=1.35;d.poise=0;block=false;crushed=true;record('破甲');session.breaks++}
   else amount=max(1,Math.round(amount*(royale.war&&a===p?.15:.25)))
 }
 d.resupply=max(.88,d.resupply)
 const absorbed=min(d.armor,Math.floor(amount*.63))
 d.armor-=absorbed
 const loss=min(b.hp,amount-absorbed)
 b.hp-=loss
 const actual=loss-(!b.hp&&hasRelic(b,EDGE)?1:0)
 lifeSteal(a,actual)
 if(a===p||b===p){
  const enemy=b===p?a:b
  if(!e.hp||b===p&&royale.hold<=0&&!p.chain&&!p.art&&!['heavy','cut'].includes(p.action))brSelect(enemy)
  if(a===p){
   if(actual)hitReport(b,actual,!!(royale.war&&block),crushed,!!fin,0,false,fin)
   if(weapon===2)p.cool=max(0,p.cool-.18)
   record('命中')
  }else{session.taken+=actual;if(actual)contact(p,'−'+actual,'hurt','#c2312a94');charge=null}
  freeze=fin?.067:block?.017:.034;if(crushed)clash(a,b,'S09');else if(block)clash(a,b);else{recoil(fin?1:.38);sound(fin?'execute':'slice')}
  burst(b.x.clone().setY(1.18),block?goldEdge:iceEdge,12)
 }
 if(!b.hp)return fatalHit(b,a)
 if(!block&&!(b===p&&p.lubu&&p.art)&&(!committed||d.break>0)&&(d.stagger<=0||d.break>0)){
  act(b,'hurt');b.stun=fin?.39:.205;d.stagger=.68
 }
 if(a.foe&&loss&&!block)techniqueHit(a,b)
 if(b.foe&&a===p){d.focus=p;d.goal=null;d.think=.71;if(!committed&&!block&&d.break<=0){d.block=.75;d.cd=min(d.cd,.49)}}
 b.push.copy(direction(angle(a,b))).multiplyScalar(block?.04:.24)
}
function brAttack(shot,fin,part,focus){
 if(!shot){p.struck=true;sound('whiff');record('斩')}
 const axis=direction(p.dir),powered=!!fin||!shot&&p.power
 const targets=shot||powered||pierce(p)?[focus]:roster
 for(const b of targets){
  if(!hostile(p,b))continue
  if(b.hp<=0||state!=='fight'||b.action==='dash'&&b.age<.31)continue
  const ray=b.x.clone().sub(p.x)
  if(!shot&&!pierce(p)&&(ray.length()>(powered?3.55:armsList[weapon][3])||axis.dot(ray.normalize())<(weapon===8?-.38:weapon===9?.82:.22)))continue
  const amount=powered?(fin?fin.damage[part]:36):shot?shot.dmg:p.charged?[37,36,11,43,14,41,23,13,43,13][weapon]:[18,18,11,29,19,21,13,13,28,22][weapon]
  if(!shot&&catchBlade(b))return
  const blocking=!powered&&b.br.block>0&&cos(b.dir-angle(b,p))>.1
  brDamage(p,b,amount,shot?.impact??[24,27,12,35,12,17,17,12,33,19][weapon],blocking,fin)
  if(fin)finishImpact(fin.w,b.x.clone().setY(1.19),p.dir,part,part===fin.damage.length-1)
 }
}
function wantsSupply(a,item){
 if(item.type>=WIND)return !hasRelic(a,item.type)
 if(item.type===0)return a.hp<=92
 if(item.type===1)return a.br.armor<=52
 if(item.type===3)return a===p?artCD>=1:a.br.cd>=.65
 return false
}
function takeSupply(a,item){
 const r=royale,d=a.br,small=item.origin==='trophy'
 let label
 if(item.type>=WIND)label=claimRelic(a,item.type)
 else if(item.type===0){
  const gain=min(100-a.hp,small?12:24)
  a.hp+=gain;label='金疮药 · 生命 +'+gain
 }else if(item.type===1){
  const gain=min(60-d.armor,small?10:18)
  d.armor+=gain;label='铁甲 · 护甲 +'+gain
 }else{
  if(a===p){
   const before=artCD;artCD=max(0,artCD-3)
   label=artCD===0?'灵酒 · 技能就绪':'灵酒 · 冷却 −'+(before-artCD).toFixed(1)+' 秒'
  }else d.cd=max(0,d.cd-.75)
 }
 d.resupply=1.6
 d.goal=null
 if(a===p){r.picked=(r.picked||0)+1;say(label,item.type>=WIND?1.1:.72);sound('ui')}
 removeSupply(item)
}
function resolveSupplies(){
 // Decide contested pickups after everyone has moved, with the same reach for each fighter.
 const bids=[]
 for(const item of royale.loot){
  if(item.type===2)continue
  for(const a of cast){
   if(!a.hp||a.br.resupply>0)continue
   const dist=a.x.distanceToSquared(item.at)
   if(dist<=1.44&&wantsSupply(a,item))bids.push({dist,a,item})
  }
 }
 if(!bids.length)return
 bids.sort((a,b)=>a.dist-b.dist)
 for(const {a,item} of bids)if(item.mesh.parent&&a.br.resupply<=0)takeSupply(a,item)
}
function supplyHint(){
 const r=royale
 const near=r.loot.find(it=>it.type!==2&&it.at.distanceToSquared(p.x)<1.44)
 if(near){
  if(!wantsSupply(p,near)&&near.type>=WIND)return relic(near.type).name+'已生效 · 不重复消耗'
  if(!wantsSupply(p,near))return ['生命充足 · 缺 8 点时自动用药','护甲充足 · 缺 8 点时自动补甲','','技能冷却不足 1 秒 · 保留灵酒'][near.type]
  if(p.br.resupply>0)return '补给等待 · '+(Math.ceil(p.br.resupply*10)/10).toFixed(1)+' 秒'
 }
 const arc=r.loot.filter(it=>it.type>=WIND&&it.at.distanceToSquared(p.x)<12.25).sort((a,b)=>a.at.distanceToSquared(p.x)-b.at.distanceToSquared(p.x))[0]
 if(arc){
  const info=relic(arc.type)
  return info.name+' · '+info.detail+(info.seconds?'　'+info.seconds+' 秒':'')+(hasRelic(p,arc.type)?'　已生效':'　靠近拾取')
 }
 if(r.seconds<3.5&&p.br.armor===24&&!r.picked)return touch?'向前拿蓝盾补甲　·　靠近金剑换武器':'按 W 向前拿蓝盾补甲　·　靠近金剑按 X 换武器'
 return r.seconds<6?'内圈有疾风、虎力、饮血符　·　6 秒降临名刀与复活甲':r.seconds<10?'小地图双环标记　·　冰蓝名刀　金色复活甲':''
}

function cpuMove(a,dt){
 const d=a.br
 aiThink(a,dt)
 d.cd-=dt;d.think-=dt;d.block-=dt;a.age+=dt;a.cool-=dt;a.parryTime-=dt
 a.x.addScaledVector(a.push,1-Math.exp(-dt*18));a.push.multiplyScalar(Math.exp(-dt*18))
 if(a.action==='hurt'){if(a.age>a.stun)act(a,'idle');return}
 if(d.break>0){d.block=0;return}
 if(a.action==='dash'){a.x.addScaledVector(a.evade,dt*7.5);if(a.age>.29)act(a,'idle');return}
 if(a.action==='cut'||a.action==='heavy'){
  const b=d.victim,heavy=a.action==='heavy'
  if(a.age<a.wind-(a.special?.37:.23)&&b.hp>0)a.dir=angle(a,b)
  if(b.hp>0||sweeping(a))techniqueStep(a,b,dt)
  if(threatensHero(a)&&!a.struck&&!a.signal&&a.age>=a.wind-(heavy?.19:.21)){a.signal=true;sound(heavy?'pulse':'edge')}
  if(d.lunge&&b.hp>0&&a.age<a.wind){
   const step=t=>ease((t-a.wind+.41)/.36)
   a.x.addScaledVector(direction(a.dir),min(max(0,a.x.distanceTo(b.x)-1.95),d.lunge*(step(a.age)-step(a.age-dt))))
  }
  if(a.kind>=3&&b.hp>0)bossStep(a,b,dt)
  if(!a.struck&&a.age>=a.wind){
   a.struck=true
   const victims=sweeping(a)||a.lubu?[...roster,p]:[b]
   for(const target of victims){
    if(target===a||!hostile(a,target)||!target.hp||state!=='fight')continue
    if(target===p){strike(a,p);if(a.action==="hurt")break}
    else if(insideStrike(a,target,heavy)&&target.action!=='dash')brDamage(a,target,heavy?26:15,heavy?29:19,target.br.block>0)
   }
  }
  if(a.action!=='hurt'&&a.age>a.wind+.32)act(a,'idle')
  return
 }
 if(!d.focus?.hp||d.think<=0){
  d.think=.28+rand()*.21;d.focus=closestTo(a);d.goal=null
  if(!d.focus)return
  const range=a.x.distanceTo(d.focus.x)
  if(range>3.65&&d.resupply<.65){
   let best=0
   for(const item of royale.loot){
    if(!wantsSupply(a,item))continue
    const dist=a.x.distanceTo(item.at)
    if(dist>(item.type>=EDGE?min(11,range+3):min(7.8,range))||item.at.length()>royale.radius-.6-.18*dist)continue
    const urgency=item.type>=EDGE?4.2:item.type>=WIND?1.4:item.type===0&&a.hp<=55?3:item.type===1&&d.armor<25?1.6:0
    const score=8+urgency-dist
    if(score>best){best=score;d.goal=item}
   }
  }
  if(range<4.4&&d.cd>.18&&rand()<.56)d.block=.41
 }
 const b=d.focus,dist=a.x.distanceTo(b.x)
 const retreat=a.x.length()>royale.radius-.58&&a.x.length()>2.3
 if(d.goal&&(!d.goal.mesh.parent||!wantsSupply(a,d.goal)||d.goal.at.length()>royale.radius-.5))d.goal=null
 const point=retreat?V():d.goal?.at||b.x
 a.dir=angle(a,b)
 const chase=b===p&&dist>reachOf(a,false)-.11&&dist<5.1&&d.cd<=0&&(d.pursuit??0)<royale.seconds
 if(!retreat&&(dist<reachOf(a,false)-.11||chase)&&d.cd<=0){
  if(royale.war&&!a.lubu){
   if(royale.seconds<royale.nextSwing){d.block=.14;return}
   royale.nextSwing=royale.seconds+.49
  }
  d.lunge=chase?min(3.1,dist-1.85):0
  if(chase)d.pursuit=royale.seconds+4.15
  d.victim=b;d.block=0;d.cd=1.47+rand()*.54
  const skill=canCast(a),heavy=skill?(a.lubu?warAI:skillsAI[a.kind]).red:rand()<.38
  if(skill)d.lunge=0
  a.fromHand=a.motion?.blade.clone();a.fromAz=a.motion?.az;a.fromEl=a.motion?.el
  a.fx.material.color.set(heavy?0xff2419:0xffc229)
  a.reverse=rand()<.5;act(a,heavy?'heavy':'cut');a.wind=heavy?(a.kind===4?1.03:.89):a.kind===3?.51:.59
  announceAttack(a,skill);d.cd=a.lubu?a.wind+(a.hp<a.maxHp*.5?.36:.62):max(d.cd,a.wind+.55)
  if(threatensHero(a)){sound(heavy?'redTell':'telegraph');if(royale.hold<=0&&!p.chain&&!p.art)brSelect(a)}
  return
 }
 if(b!==p&&!retreat&&dist<2.78&&b.action==='cut'&&a.cool<=0&&rand()<.036){
  a.evade.copy(direction(a.dir+PI*.68));act(a,'dash');a.cool=2.2;return
 }
 const v=point.clone().sub(a.x).normalize()
 if(!retreat&&!d.goal&&dist<2.28)v.multiplyScalar(-.26).addScaledVector(direction(a.dir+PI/2),.57*sin(royale.seconds*3+a.kind))
 if(d.block>0&&a.action==='idle')act(a,'block');else if(d.block<=0&&a.action==='block')act(a,'idle')
 a.x.addScaledVector(v,dt*(retreat?4.2:2.55+a.kind*.105)*runBonus(a))
}
function brTick(dt){
 const r=royale
 r.seconds+=dt;r.hold-=dt;r.scan-=dt
 if(!r.war)r.radius=max(1.42,23.5-max(0,r.seconds-8)*.46)
 if(!r.war)maintainSupplies(dt)
 if(r.scan<=0){
  r.scan=.19
  const best=closestTo(p)
  if(best&&r.hold<=0&&!p.art&&!p.chain&&p.action==='idle'&&(!e.hp||best.x.distanceTo(p.x)+.56<e.x.distanceTo(p.x)))brSelect(best)
 }
 for(const a of cast)if(a.br.rise&&r.seconds>=a.br.rise)standUp(a)
 if(p.hp)tick(p,e,dt)
 if(state!=='fight')return
 for(const a of cast){
  const d=a.br
  if(!a.hp){a.age+=dt;continue}
  d.stagger-=dt;d.resupply=max(0,(d.resupply||0)-dt)
  if(d.break>0){d.break-=dt;if(d.break<=0)d.poise=d.max}
  if(a.foe)cpuMove(a,dt)
  if(state!=='fight')return
  if(!r.war&&a.x.length()>r.radius){
   d.burn+=dt*(r.radius<3?14:7)
   if(d.burn>=1){a.hp=max(0,a.hp-Math.floor(d.burn));d.burn%=1;if(!a.hp){fatalHit(a,null);if(state!=='fight')return;continue}}
  }
 }
 for(let j=0;j<cast.length;j++){
  const a=cast[j];if(!a.hp)continue
  for(const b of cast.slice(j+1)){
   if(!b.hp||a.action==='dash'||b.action==='dash'||a===p&&(pierce(p)||finActive()))continue
   const diff=a.x.clone().sub(b.x),gap=diff.length()
   if(gap<1.31){if(!gap)diff.z=1;diff.normalize().multiplyScalar(.5*(1.31-gap));a.x.add(diff);b.x.sub(diff)}
  }
  constrain(a.x)
 }
 if(!r.war)resolveSupplies()
 poise=e.br.poise;broken=max(0,e.br.break);wards=e.br.wards
}
function brView(dt){
 const r=royale
 safeRing.scale.setScalar(r.radius);barrier.scale.set(r.radius,1,r.radius)
 for(const l of r.loot){l.mesh.rotation.y=r.seconds*1.25;l.mesh.position.y=.083+.053*sin(4*r.seconds+l.at.x);l.mesh.visible=l.until-r.seconds>2||sin(r.seconds*12)>-.55}
 pose(p,time,dt)
 for(const a of roster){
  a.root.visible=a.hp>0||a.br.rise>0||a.age<1.05
  if(!a.root.visible)continue
  if(a===e||a.x.distanceToSquared(p.x)<145||time-(a.br.poseTime??-1)>.05){pose(a,time,min(.1,time-(a.br.poseTime??time-dt)));a.br.poseTime=time}
  a.indicator.visible=a===e&&a.hp>0
 }
 flushShots();warn();visuals(dt);camera(dt);shake(dt);combatHUD(dt)
 showPlates();renderRelics()
 const alive=survivors(),item=p.hp&&nearWeapon(),out=p.x.length()>r.radius
 $('health').textContent='生命 '+p.hp+'　甲 '+p.br.armor
 $('blue').style.width=p.hp+'%';$('red').style.width=e.hp+'%'
 $('enemy').textContent=fighterName(e)+'　'+e.hp+'　甲 '+e.br.armor
 $('score').innerHTML='存活 '+alive.length+'<small>击败 '+r.kills+'　·　逐鹿台</small>'
 $('zoneTxt').textContent=(out?'界外扣血 · 回圈':'安全区')+'　'+r.radius.toFixed(1)+' m'
 $('zoneTxt').classList.toggle('out',out)
 $('battleFeed').textContent=r.feed.filter(f=>f.end>r.seconds).map(f=>f.label).join('\n')
 $('swap').hidden=!item
 if(item)$('swap').textContent=(touch?'拾取':'X 换装')+' · '+armsList[item.id][0]+(item.until<Infinity?'　'+Math.ceil(item.until-r.seconds)+'s':'')
 const threat=threatensHero(e)&&['heavy','cut'].includes(e.action)&&!e.struck
 $('prompt').textContent=p.br.rise?'复活甲 · '+(p.br.rise-r.seconds).toFixed(1)+' 秒后重返战场':p.chain>0?(touch?'斩':'J')+' · '+finName():threat?((tell(e)||'来袭')+' · '+(e.action==='heavy'?'红刀 · 闪避':'金刀 · 弹刀')):out?'向小地图的青圈内移动':supplyHint()
 if(r.war)return warHUD(r)
 const c=$('radar').getContext('2d')
 c.clearRect(0,0,184,184)
 function dot(pos,size,color,stroke=false){
   const v=pos.clone().applyAxisAngle(up,-camYaw)
   c.fillStyle=c.strokeStyle=color;c.beginPath();c.arc(92+v.x*3.55,92+v.z*3.55,size,0,TAU)
   if(stroke){c.lineWidth=2;c.stroke()}else c.fill()
 }
 dot(V(),r.radius*3.55,'#54eadb',true)
 for(const l of r.loot){
  const relevant=l.type===2?l.id!==weapon:wantsSupply(p,l)
  dot(l.at,relevant?(l.type>=WIND?4:3):1.85,colorHex(l.type)+(relevant?'ff':'80'))
  if(l.type>=EDGE)dot(l.at,6.8+sin(r.seconds*4),colorHex(l.type),true)
 }
 for(const a of alive)dot(a.x,a===p?6:4,a===p?'#ffffff':'#ff6551')
 dot(e.x,7,'#ffdc6a',true)
}
$('battle').onclick=()=>startBR()
$('swap').onclick=swapLoot
$('target').onclick=nextTarget

function begin(){
 if(royale&&state!=='pause')return startBR(royale.role)
 if(gallery)return
 A.init();A.resume()
 if(state==='pause'){mode(resumeState);return}
 if(state==='over'&&tour&&wins[0]===2){if(pick%3===2)newTour(pick-2);else choose(pick+1)}
 wins=[0,0];stats={parry:0,dodge:0};session={taken:0,dealt:0,best:0,breaks:0,counters:0};history=[];reset();mode('fight');say(practice?'演武 · '+lessons[drill]:profiles[pick].stage+' · 第一局',.95);sound('start')
}
function back(){leaveBR();practice=false;drill=0;tour=false;mode('menu');reset()}
function pause(){if(state==='fight'){resumeState=state;mode('pause')}else if(state==='pause')begin()}
$('go').onclick=begin;$('back').onclick=back;$('pause').onclick=pause
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'声音 关':'声音 开';A.init();music()}
function key(k){
 if(warDialog.open){
  if(k==='Enter'||k==='Space')return document.activeElement?.click()
  if(k==='Escape')warDialog.close()
  if(/^Digit[1-4]$/.test(k)){warDialog.close();startBR(+k[5]-1)}
  return
 }
 if(state==='menu'&&!gallery&&k==='KeyY')return warDialog.showModal()
 if(state==='menu'&&k==='KeyV')return exhibit(!gallery)
 if(gallery){
   if(k==='Escape')exhibit(false)
   else if(k==='ArrowLeft'||k==='ArrowRight')viewModel(viewIndex+(k==='ArrowLeft'?-1:1))
   else if(k==='Space')$('zoom').click()
   else if(/^Digit[0-9]$/.test(k)&&!viewIndex)equip((+k[5]+9)%10)
   return
 }
 if(k==='KeyF'&&['menu','fight'].includes(state))return toggleLock()
 if(state==='menu'&&k==='KeyN')return startBR()
 if(royale&&state==='fight'&&k==='KeyX')return swapLoot()
 if(royale&&state==='fight'&&k==='KeyC')return nextTarget()
 if(royale&&state==='over'&&k==='KeyR')return startBR(royale.role)
 if(state==='menu'&&k==='KeyG')return train()
 if(state==='fight'&&practice&&k==='KeyG')return chooseDrill()
 if(state==='fight'&&practice&&k==='KeyR'){reset();mode('fight');say('复位 · '+lessons[drill],.6);return}
 if(state==='over'&&k==='KeyR'&&(!tour||wins[1]===2))return begin()
 if(!royale&&['menu','over'].includes(state)&&/^Digit[0-9]$/.test(k))return equip((+k[5]+9)%10)
 if(state==='menu'&&['ArrowLeft','ArrowRight'].includes(k)){choose(pick+(k==='ArrowLeft'?-1:1));reset();return}
 if(state==='menu'&&k==='KeyB'){newTour(3);begin();return}
 if(state==='menu'&&k==='KeyT'){newTour();begin();return}
 if(k==='KeyP'||k==='Escape')return pause()
 if(k==='Enter'&&['menu','over','pause'].includes(state))return begin()
 if(state!=='fight'||royale&&!p.hp)return
 held.add(k)
 if(k==='KeyE'){
  if(queue==='KeyK'||queue==='KeyL'||queue==='Space')return
  if(artCD>0||p.art)return
  if(weapon===6&&(shots.length||emissions.length)){say('先召回旋刃',.44);return}
  queue=k;expiry=time+.34;charge=null;loaded=false;return
 }
 if(k==='KeyJ'){
  if(queue&&queue!=='KeyJ'&&time<=expiry&&p.chain<=0)return
  if(p.chain<=0){charge=time;return}
  loaded=false;charge=null;queue=k;expiry=time+.46;return
 }
 if(['KeyK','Space','KeyL'].includes(k))charge=null
 if(['KeyK','Space','KeyJ','KeyL'].includes(k)){queue=k;expiry=time+.27}
}
onkeydown=v=>{if(['Space','Enter'].includes(v.code)||state==='fight'&&['ArrowLeft','ArrowRight'].includes(v.code))v.preventDefault();if(!v.repeat)key(v.code)}
function lift(k){if(k==='KeyJ')releaseJ();held.delete(k)}
onkeyup=v=>lift(v.code)
onblur=()=>{held.clear();if(state==='fight')pause()}
oncontextmenu=v=>v.preventDefault()
let lockedView=true,drag=null,pitch=0
function toggleLock(){
 lockedView=!lockedView;drag=null;syncMouse()
 $('lock').textContent=lockedView?'F · 锁定':'F · 自由'
 if(state==='fight')say(lockedView?'锁定目标':touch?'拖动画面转向':'鼠标或 ← → 转向 · F 恢复锁定',1)
}
$('lock').onclick=()=>{toggleLock();$('lock').blur()}
const screen=renderer.domElement
function syncMouse(){
 if(lockedView||state!=='fight'||touch){
  if(document.pointerLockElement===screen)document.exitPointerLock()
 }else if(!document.pointerLockElement&&navigator.userActivation?.isActive){
  try{screen.requestPointerLock()?.catch(()=>{})}catch{}
 }
}
function orbit(dx,dy){
 camYaw-=dx*4.5/innerWidth
 pitch=clamp(pitch+dy*4/innerHeight,-.95,2.65)
}
document.addEventListener('mousemove',v=>{
 if(!lockedView&&!touch&&state==='fight')orbit(v.movementX,v.movementY)
})
screen.onpointerdown=v=>{
 if(state!=='fight')return
 if(v.pointerType==='mouse'){
  if(!lockedView&&!document.pointerLockElement)syncMouse()
  if(v.button===1){v.preventDefault();key('KeyE')}else key(v.button===2?'KeyL':'KeyJ')
 }else if(!lockedView){
  screen.setPointerCapture(v.pointerId)
  drag={id:v.pointerId,x:v.clientX,y:v.clientY}
 }
}
screen.onpointermove=v=>{
 if(drag?.id!==v.pointerId||state!=='fight')return
 orbit(v.clientX-drag.x,v.clientY-drag.y);drag.x=v.clientX;drag.y=v.clientY
}
screen.onlostpointercapture=screen.onpointercancel=()=>drag=null
addEventListener('pointerup',v=>{
 if(v.pointerType==='mouse')lift(v.button===1?'KeyE':v.button===2?'KeyL':'KeyJ')
})
for(const [i,k] of ['KeyA','KeyW','KeyS','KeyD','KeyL','KeyK','KeyJ','KeyE'].entries()){
 const b=document.createElement('button');b.textContent='←↑↓→格闪斩技'[i];if(i===7)b.id='artPad';$('pad').append(b)
 b.onpointerdown=v=>{b.setPointerCapture(v.pointerId);key(k)};b.onlostpointercapture=()=>lift(k)
}
function bars(){
 $('health').textContent=p.hp+' / 100'
 $('blue').style.width=p.hp+'%';$('red').style.width=(e.hp/e.maxHp*100)+'%';$('enemy').textContent=profiles[pick].name+' · '+profiles[pick].id+'　'+e.hp+'/'+e.maxHp;$('score').innerHTML=practice?'演武<small>不计战绩</small>':wins.join(' : ')+'<small>'+(tour?profiles[pick].stage+'　'+(pick%3+1)+'/3':'三 局 两 胜')+'</small>'
}
const sparks=[]
function burst(x,col,n){
 for(let i=0;i<n;i++){
 const m=box(scene,col,x.x,x.y,x.z,.023,.023,.12+rand()*.18),v=V(rand()-.5,rand()-.3,rand()-.5).multiplyScalar(8)
 m.lookAt(m.position.clone().add(v));sparks.push({m,v,life:.18+rand()*.28})
 }
}
function ribbonMesh(foe){
 const geo=new T.BufferGeometry(),indices=[],colors=[]
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(18*2*3),3).setUsage(T.DynamicDrawUsage))
 for(let i=0;i<18;i++){
  let j=2*i
  if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
  colors.push(0,0,0,0,1,1,1,1)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));geo.setIndex(indices)
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:foe?0xff7244:0x71fffb,transparent:true,side:T.DoubleSide,vertexColors:true,depthWrite:false,blending:T.AdditiveBlending}))
 m.frustumCulled=false;scene.add(m);return m
}
function updateBlade(a,active,t){
 const points=a.points,geo=a.ribbon.geometry
 if(active){
   a.sword.updateWorldMatrix(true,false)
   points.push({base:V(0,0,.53).applyMatrix4(a.sword.matrixWorld),tip:V(0,0,!a.foe?armsList[weapon][4]:a.kind>=3?armsList[a.kind+4][4]:a.kind===2?1.72:1.585).applyMatrix4(a.sword.matrixWorld),t})
 }
 while(points.length&&(points.length>18||t-points[0].t>.146))points.shift()
 a.ribbon.visible=points.length>1
 for(let i=0;i<points.length;i++){
  const {base,tip,t:start}=points[i]
  geo.attributes.position.setXYZ(i*2,base.x,base.y,base.z)
  geo.attributes.position.setXYZ(i*2+1,tip.x,tip.y,tip.z)
  geo.attributes.color.setW(i*2+1,.83*(1-(t-start)/.146))
 }
 geo.setDrawRange(0,max(0,points.length-1)*6);geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true
}

function record(s){history.push(s);if(history.length>60)history.shift()}
function strike(a,b,shot=null,fin=null,part=0){
 if(!hostile(a,b))return
 if(royale&&a===p)return brAttack(shot,fin,part,b)
 if(royale&&b===p&&p.hp<=0)return
 if(!shot){a.struck=true;sound(a.foe?'whiffEnemy':'whiff');record(a.foe?'敌斩':'斩')}
 const counter=!!fin||!shot&&a.power
 const lastPart=!fin||part===fin.damage.length-1
 const heavy=a.action==='heavy',dist=a.x.distanceTo(b.x)
 
 if(!shot&&!pierce(a)&&(a.foe?!insideStrike(a,b,heavy):dist>(counter?3.55:armsList[weapon][3])||cos(a.dir-angle(a,b))<(weapon===8?-.38:weapon===9?.82:.22))&&!(b.action==='dash'&&b.age<.19&&(royale?b.br.dangers?.has(a):b.inDanger)))return
 const impact=b.foe?b.x.clone():a.x.clone().lerp(b.x,.55);impact.y=1.25
 if(b.action==='dash'&&b.age<.31){
  if(!b.foe&&b.age<.19){
   judge(heavy?'完美闪避':'闪过金刀 · 弹刀可破金印',b.age)
   contact(b,'闪','hit','#5ceaff93')
   stats.dodge++;sound('perfect');slow=.41;record('完美闪避')
   if(heavy){if(royale)brSelect(a);defend(2);act(a,'hurt');a.stun=.82}
   else say('闪过金刀 · 试试弹刀',.55)
  }
  return
 }
 if(!b.foe&&!heavy&&b.art?.w===0&&b.age<=.36&&cos(b.dir-angle(b,a))>.12){
  const art=b.art
  art.guarded=true;b.wind=b.age+.146;art.end=b.wind+.31
  stats.parry++;record('截刀');judge('听风返 · 截刀',b.age)
  clash(a,b,'S05')
  act(a,'hurt');a.stun=.68;if(royale)brSelect(a);defend(1);b.chain=0
  say('听风返 · 反斩',.56);return
 }
 if(!b.foe&&!heavy&&b.action==='block'&&cos(b.dir-angle(b,a))>.12&&b.age<.21){
  judge('弹刀成功',b.age);contact(b,'弹','fin','#ffcf6096')
  clash(a,b,'S05');a.deflect={until:time+.092,style:a.action};act(a,'hurt');a.stun=.79
  b.parryTime=.124;b.guard=0;act(b,'idle')
  stats.parry++;record('弹刀');if(royale)brSelect(a);defend(1)
  return
 }
 if(royale){
  const block=!heavy&&p.action==='block'&&cos(p.dir-angle(p,a))>.12
  brDamage(a,p,heavy?36:20,22,block);return
 }
 const piercing=b.foe&&pierce(a)&&!shot
 const front=b.foe&&(shot?shot.dir.dot(direction(b.dir))<-.12:cos(b.dir-angle(b,a))>.12)
 if(b.foe&&!shot&&catchBlade(b))return
 const wasGuarding=front&&!counter&&guarding()
 const breaker=a.foe&&heavy,guarded=!b.foe&&b.action==='block'&&!breaker&&cos(b.dir-angle(b,a))>.12
 const baseImpact=shot?.impact??(shot?(shot.kind===3?48:shot.kind===1?34:shot.kind===6?17:10):[24,27,12,35,12,17,17,12,33,19][weapon])
 if(wasGuarding&&!shot){
   guardHits+=weapon===2||weapon===7||weapon===9&&p.charged?.5:weapon===3||weapon===8||piercing?2:1
   guardTimer=1.65
   if(guardHits>=3&&parryCD<=0&&!e.special&&e.action==='idle'&&!inDrill()){
    guardHits=0;parryCD=1.15;poise=min(maxPoise,poise+15);ai=0;pressure=4
    record('敌弹反');clash(a,b,'S05')
    charge=null;queue='';act(p,'hurt');p.stun=.40;p.push.copy(direction(e.dir)).multiplyScalar(.32)
    if(e.action==='idle'||e.struck){
     e.dir=angle(e,p);e.follow=false;turn++;slash(e,false)
    }
    say('被弹开 · 注意反击',.42);return
   }
 }
 const shattered=wasGuarding&&drain(baseImpact+(!shot&&a.charged?(weapon===7||weapon===9?2:14):!shot&&heavy?7:0))
 const resist=wasGuarding&&!shattered
 if(resist){
   pressure=min(4,pressure+1);record('敌格挡')
   if(b.action==='idle'){ai=min(ai,.095);b.retort=true;b.parryTime=.105}
   if(!(practice&&drill)&&shot&&pressure>=2&&blinkCD<=0&&dist>3.1&&b.action==='idle')pursuit()
   
 }
 if(breaker&&b.action==='block'){record('破防');say('红刀破防 · 用闪避',.75)}
 const base=shot?shot.dmg:weapon===7?13:weapon===8?a.charged?43:28:weapon===9?a.charged?13:22:weapon===2?11:piercing?(a.charged?41:21):a.charged?37:weapon===3?29:heavy?26:18
 const factor=resist?.08:shattered?.7:1
 const dmg=b.foe?(counter?(fin?fin.damage[part]:wards?30:40):Math.round(base*factor)):(guarded?7:heavy?(rivals[a.kind].heavy):rivals[a.kind].light)
 if(b.foe&&counter&&wards)opening=0
 const oldHP=b.hp
 b.hp=max(0,b.hp-dmg)
 hitReport(b,oldHP-b.hp,resist,shattered,counter,shattered?0:baseImpact+(!shot&&a.charged?(weapon===7||weapon===9?2:14):!shot&&heavy?7:0),guarded,fin)
 if(!royale&&b.foe&&rage(b)&&oldHP>b.maxHp*.5){
   const phase=['仁德连剑','武圣回锋','当阳怒喝'][b.kind-3]
   record(phase);say(bossNamePhase(b),1.2)
   streak(b.x.clone().setY(.13),0,0,arts[b.kind+4].color,3.2,0,true);sound('superHit')
 }
 if(b.foe&&pressing()&&oldHP>e.maxHp*.5){
   record('赤羽强攻');blinkCD=min(blinkCD,.65)
   streak(b.x.clone().setY(.1),0,0,0xff5026,2.45,0,true)
 }
 b.push.copy(shot?shot.dir:direction(a.dir)).multiplyScalar(b.foe&&weapon===3&&!counter&&!resist?1.12:piercing?0:resist?.045:guarded?.16:.36)
 if(shot?.art&&weapon===6)b.push.multiplyScalar(.16)
 if(fin)b.push.multiplyScalar(!lastPart?.06:fin.w===3?3.65:fin.w===5?.04:fin.w===6?.54:1)
 if((b.kind===2||b.kind>=4)&&!broken)b.push.multiplyScalar(.32)
 if(a.kind===2&&heavy){b.push.multiplyScalar(3.3);say('重剑破势',.6)}
 if(!b.foe&&!guarded){charge=null;techniqueHit(a,b)}
 if(b.foe&&weapon===2&&!counter)p.cool=max(0,p.cool-.18)
 if(!resist&&!guarded&&!shattered)sound(counter?(lastPart?'execute':'slice'):(heavy||a.charged&&!a.foe)?'chop':'slice')
 if(fin)finishImpact(fin.w,impact,shot?Math.atan2(shot.dir.x,shot.dir.z):a.dir,part,lastPart)
 else if(!guarded&&b.foe&&!resist){
  const col=shot?.art?arts[weapon].color:counter&&rite===1?0xffba42:0x4fffee
  streak(impact,a.dir,counter&&rite===1?1.12:a.reverse?-.39:.39,col,counter?3.6:1.45)
  if(counter){
   for(let j=0;j<4;j++)streak(impact.clone().add(V(0,j*.18-.26,0)),a.dir,rite===1?-1.2+j*.1:-.32+j*.13,j===1?0xffffff:col,2.2+j*.56,.035+j*.033)
   streak(b.x.clone().setY(.08),0,0,col,3,0,true)
   burst(impact,rite===1?goldEdge:iceEdge,38);slow=.27
  }
 }
 if(!resist&&!fin&&!guarded&&!shattered)burst(impact,'!#fff1bc',19)
 freeze=guarded?.037:a.kind===2&&heavy?.115:shattered?.092:fin?(lastPart?(fin.w===3?.144:.085):.032):counter?.117:resist?.026:shot||b.foe&&weapon===2?.028:.058
 if(guarded||resist||shattered)clash(a,b,shattered?'S09':null)
 else recoil(fin&&lastPart?1.25:counter||heavy||a.charged?.81:shot?.24:.39,a===p?1:-1)
 const armored=b.foe&&!counter&&!broken&&opening<=0&&!(b.special&&b.struck)
 if(!guarded&&!armored){
  act(b,'hurt');b.stun=shattered?.65:counter?.55:broken?min(.35,broken):.32
 }
 if(b.foe){
   if(!armored)ai=max(ai,.49)
   if(!shattered&&!resist&&(counter||piercing))say(piercing?'穿锋':fin?finishers[fin.w][0]:'天坠断月',.46);record('命中')
 }
 if(!b.hp){
 act(b,'down');if(!practice)wins[a.foe?1:0]++
 delay=practice?1.25:2;mode('round');say(practice?'下一轮演武':a.foe?'失分':'得分',1.2);sound(practice?'ui':a.foe?'defeat':'victory');$('prompt').textContent=''
 }
 bars()
}
function slash(a,heavy,skill=false){
 if(a.foe){
  if(practice&&drill)heavy=drill===2
  a.signal=false
 }
 a.fromHand=a.motion?.blade.clone();a.fromAz=a.motion?.az;a.fromEl=a.motion?.el
 act(a,heavy?'heavy':'cut');a.reverse=!heavy&&(a.foe?turn%2===0:combo===1);a.power=a.chain>0;a.chain=0
 if(!a.foe)a.chase=a.power?clamp(a.x.distanceTo(e.x)-2.05,0,7.3):0
 a.wind=a.foe?(a.kind===2?(heavy?1.17:.62):a.kind===1?(a.follow?.41:.51):heavy?.87:.58):heavy?.32:.19
 if(!a.foe){
   a.multi=0;a.wake=false;a.turned=false;a.execution=null;a.pierced=null
   a.sight=!lockedView&&!a.power&&([4,6].includes(weapon)||a.charged&&[1,3].includes(weapon))?sightPoint(a.dir):null
   if(a.power){
    A.duck(.54);cinema=.76;a.wind=rite===1?.31:finishers[weapon][1];a.reverse=rite===2&&weapon!==1
    if(rite===2){
     a.execution=makeCounter(weapon);a.startDist=a.x.distanceTo(e.x)
     a.dir=angle(a,e);record(finName())
     if(weapon===6&&shots.length){
      for(const s of shots){
       s.back=true;s.hit=true;s.speed=75
       record('引刃入手')
      }
     }
    }
    say(finName(),.75)
    a.ribbon.material.color.set(rite===1?0xffbb48:finColor())
    sound('dodge')
   }else{
    a.ribbon.material.color.set(a.lubu?0xff6222:0x71fffb)
    if(weapon===1)a.wind=a.charged?.275:.222
    if(weapon===2||weapon===4)a.wind=.13
    if(weapon===6)a.wind=a.charged?.29:.205
    if(weapon===3)a.wind=heavy?.38:.3
    if(weapon===5){a.wind=a.charged?.365:.265;a.reverse=false}
    if(weapon>=7){a.wind=[[.181,.24],[.286,.445],[.225,.286]][weapon-7][+a.charged];a.reverse=false}
   }
 }
 if(a.foe){
   if(a.kind>=3){
     a.wind=(a.kind===3?(a.follow?.48:heavy?.78:.59):a.kind===4?(heavy?1.12:.67):heavy?(rage(a)?1.05:.92):.65)
     if(rage(a))a.wind-=.05
     if(!a.follow)a.chainIndex=0
     record(bossName(a,heavy))
   }
   announceAttack(a,skill)
   a.fx.material.color.set(heavy?0xff2419:0xffc229)
   sound(heavy?'redTell':'telegraph');if(a.kind===2&&heavy)record('蓄势');if(a.follow)record('二段')}
}
// Continuous displacement curve with short acceleration and a gliding finish.
function rush(k){k=clamp(k);return k-sin(TAU*k)*.68/TAU+.12*sin(PI*k)**2}
function wake(a,axis,dt,spear){
 if(Math.floor(a.age*32)===Math.floor((a.age-dt)*32))return
 const yaw=Math.atan2(axis.x,axis.z)+PI/2
 for(let j=-1;j<=1;j++){
  const pos=a.x.clone().addScaledVector(axis,-(spear?1.12:.67)).addScaledVector(direction(yaw),j*.24)
  pos.y=(spear?1.13:.54)+j*.19+.085*sin(a.age*54)
  streak(pos,yaw,.024*j,spear&&!j?0xffefae:0x58d9ff,spear?1.65:.94,0,false,true)
 }
}
function pierce(a){return a===p&&!a.art&&weapon===5&&!a.power&&(a.action==='heavy'||a.action==='cut')}
function tick(a,b,dt){
 const impulse=1-Math.exp(-dt*18)
 a.x.addScaledVector(a.push,impulse);a.push.multiplyScalar(1-impulse)
 a.parryTime-=dt;a.age+=dt;a.cool-=dt;a.chain=royale?.war?max(0,a.chain-dt):a.chain-dt;a.guard-=dt
 const m=a.action,u=a.age
 if(a.art)return tickArt(dt)
 if(m==='cut'||m==='heavy'){
 if(a.foe)techniqueStep(a,b,dt)
 if(!(practice&&drill)&&a.foe&&!a.special&&!blinking&&!a.struck&&blinkCD<=0&&u<a.wind-.19&&a.x.distanceTo(b.x)>(a.kind===5?7:a.kind===4?5.6:3.45)&&opening<=0&&!broken&&b.action!=='dash'){
   landingLead=m==='heavy'?.44:.32;blinking=true;landed=false;blinkCD=[3.3,2.8,3.65,3.1,4.1,3.36][pick]
   a.wind=max(a.wind,u+.48);record('闪现追击');sound(m==='heavy'?'redTell':'telegraph')
 }
 if(a.foe&&!a.struck&&!a.signal&&u>=a.wind-(m==='heavy'?.19:.21)){
   a.signal=true;sound(m==='heavy'?'pulse':'edge')
 }
 if(a.foe&&blinking&&!landed&&u>=a.wind-landingLead)relocate()
 if(a.foe&&a.kind>=3)bossStep(a,b,dt)
 if(a.foe&&u<a.wind-(a.special&&a.kind===0?.36:a.kind===5?.33:a.kind===4?.28:a.kind===2&&m==='heavy'?.32:.185)){
  const delta=angle(a,b)-a.dir
  const followRate=blinking?12:7.8;a.dir+=clamp(Math.atan2(sin(delta),cos(delta)),-dt*followRate,dt*followRate)
  if(a.x.distanceTo(b.x)>(blinking&&landed?1.66:2.45))a.x.addScaledVector(direction(a.dir),dt*(blinking&&landed?6.2:1.95))
 }
 if(!a.foe&&weapon===4&&!a.power&&a.throwStep){
    const slide=t=>ease(t/.31)*1.48*a.throwStep
    a.x.addScaledVector(direction(a.dir-PI/2),slide(u)-slide(u-dt))
 }
 if(!a.foe&&finActive()){
   finishTravel(dt)
 }else if(pierce(a)){
   const axis=direction(a.dir),delay=a.charged?.091:.062
   const step=t=>rush((t-delay)/(a.wind-delay))*(a.charged?9.6:5.8)
   const start=a.x.clone()
   a.x.addScaledVector(axis,step(u)-step(u-dt));constrain(a.x)
   if(royale){
    const seen=a.pierced??=new Set()
    for(const target of roster){
     if(!target.hp||seen.has(target))continue
     const delta=target.x.clone().sub(start),along=delta.dot(axis)
     if(u>delay&&u<=a.wind+dt&&along>=-.25&&along<=start.distanceTo(a.x)+1.18&&abs(delta.dot(direction(a.dir+PI/2)))<.83){
      seen.add(target);strike(a,target);record('穿锋')
     }
    }
   }
   const delta=b.x.clone().sub(start),along=delta.dot(axis)
   if(!royale&&!a.struck&&u>delay&&along>=-.25&&along<=start.distanceTo(a.x)+1.18&&abs(delta.dot(direction(a.dir+PI/2)))<.83){
    strike(a,b);record('穿锋')
   }
   if(u>delay&&!a.wake){a.wake=true;sound('whiff');sound('dodge')}
   if(u>delay&&u<a.wind&&a.x.distanceTo(start)>.01)wake(a,axis,dt,true)
 }else if(!a.foe&&!a.power&&a.charged&&weapon===0&&u<a.wind){
    a.x.addScaledVector(direction(a.dir),min(max(0,a.x.distanceTo(b.x)-1.45),3.2*dt/a.wind*(1-cos(TAU*u/a.wind))))
 }else if(!a.foe&&a.power&&u<a.wind&&a.x.distanceTo(b.x)>1.6){
    a.x.addScaledVector(direction(a.dir),a.chase*dt/a.wind*(1-cos(TAU*u/a.wind)))
 }else if(!a.foe&&!a.power&&weapon===3&&!a.charged){
    const step=t=>1.28*ease((t-.045)/.245)
    a.x.addScaledVector(direction(a.dir),min(max(0,a.x.distanceTo(b.x)-1.68),step(u)-step(u-dt)))
 }else if((a.foe||a.power||!(weapon===4||weapon===6||a.charged&&(weapon===1||weapon===3)))&&u>a.wind-.14&&u<a.wind+.05&&a.x.distanceTo(b.x)>1.42)a.x.addScaledVector(direction(a.dir),dt*(m==='heavy'?4.7:3.4)*(1-cos(TAU*(u-a.wind+.14)/.19)))
 if(!a.foe&&a.power&&rite===2&&[0,2,5].includes(weapon)&&!a.struck&&u>a.wind*.28&&!a.wake){
   a.wake=true
   for(let j=0;j<5;j++){
    const pos=a.x.clone().addScaledVector(direction(a.dir),.9).addScaledVector(direction(a.dir+PI/2),(j-2)*.22)
    pos.y=.55+.22*j
    streak(pos,a.dir+PI/2,-.08,0x27dfeb,1.3+.25*j,.014*j)
   }
 }
 if(!pierce(a)&&!a.struck&&u>=a.wind){
   if(a.kind===2&&m==='heavy'&&!a.special){
     const point=a.x.clone().addScaledVector(direction(a.dir),2.18).setY(.085)
     constrain(point)
     streak(point,0,0,0xff781e,1.52,0,true)
     burst(point,goldEdge,26);sound('chop')
     const before=b.hp
     strike(a,b)
     if(b.hp===before&&a.action==='heavy'){
       opening=max(opening,.86);record('重剑落空')
     }
   }else if(a.foe&&a.kind>=3&&!a.special)bossLand(a,b);else if(a.foe)strike(a,b);else deliver()
 }
 if(!a.foe&&finActive()&&(weapon===2||weapon===7)&&a.struck&&!a.multi&&u>=a.wind+.152&&state==='fight'){
   a.multi=1;a.reverse=false;crescent(a);strike(a,b,null,a.execution,1)
 }
 if(!a.foe&&!a.power&&a.struck&&state==='fight'&&(weapon===7||weapon===9&&a.charged)&&a.multi<(a.charged?2:1)&&u>=a.wind+(weapon===7?.17:.14)*(a.multi+1)){
    a.multi++;a.reverse=!a.reverse
    if(weapon===7)crescent(a);else wake(a,direction(a.dir),dt,true)
    strike(a,b)
 }
 if(!a.foe&&!a.power&&weapon===2&&a.struck&&a.multi<(a.charged?3:1)&&u>=a.wind+.104*(a.multi+1)&&state==='fight'){
   a.multi++;a.reverse=!a.reverse;crescent(a);strike(a,b)
 }
 if(a.action!==m||state!=='fight')return
 if(a.foe&&a.struck)blinking=false
 if(a.special&&a.struck&&a.kind!==1&&a.kind!==3){
  if(u>a.wind+(a.kind===2?1.04:.75))act(a,'idle')
  return
 }
 if(!(practice&&drill)&&a.foe&&a.struck&&b.hp>0&&u>a.wind+.19&&
   ((a.kind===3&&a.chainIndex<(rage(a)?2:1)&&a.x.distanceTo(b.x)<3.92)||
    (a.kind===4&&rage(a)&&!a.follow&&a.x.distanceTo(b.x)<4.26))){
    a.follow=true;a.chainIndex++;a.dir=angle(a,b);a.lastHeavy=m!=='heavy'
    slash(a,a.lastHeavy);a.reverse=true;record('追斩变招')
 }else if(!(practice&&drill)&&a.kind===1&&!a.follow&&u>a.wind+.26&&b.hp>0&&a.x.distanceTo(b.x)<3.3){
   a.follow=true;a.dir=angle(a,b);a.lastHeavy=!a.lastHeavy;slash(a,a.lastHeavy);a.reverse=true;record('回身斩')
 }else if(u>a.wind+(a.kind===2&&m==='heavy'?1.04:a.foe?.62:weapon===2&&a.charged?.52:weapon===3&&!a.power?.48:.36))act(a,'idle')
 }else if(m==='dash'){
 if(a.foe)a.x.addScaledVector(a.evade,dt*10.6*max(0,1-u/.42))
 else{
   const glide=t=>4.85*rush(t/.34)
   a.x.addScaledVector(a.evade,glide(u)-glide(u-dt));constrain(a.x)
   wake(a,a.evade,dt,false)
 }
 if(u>.34)act(a,'idle')
 }else if(m==='hurt'){if(u>a.stun)act(a,'idle')}
 else if(m==='block'&&(a.foe?u>.16:u>.24&&!held.has('KeyL')))act(a,'idle')
}
function recall(){
 const disk=shots[0]
 if(disk&&!disk.fin&&!disk.back){
   disk.mark?.dispose();disk.mark=null;disk.back=true;disk.hit=false;disk.speed=22;sound('whiff');record('召回');say('引刃回身',.32)
 }
}
function control(dt){
 if(royale&&!p.hp){brTick(dt);return}
 if(charge!==null&&!held.has('KeyJ'))releaseJ()
 artCD=artCD<=dt+.00001?0:artCD-dt;tickField(dt);if(state!=='fight'||freeze>0)return
 advance(dt);if(state!=='fight'||freeze>0)return
 const dist=p.x.distanceTo(e.x),f=direction(camYaw+PI),side=direction(camYaw+PI/2)
 const v=f.multiplyScalar(+held.has('KeyW')-held.has('KeyS')).addScaledVector(side,+held.has('KeyD')-held.has('KeyA')).normalize()
 opening-=dt;if(time>expiry)queue=''
 const defense=(queue==='KeyL'&&p.guard<=0)||((queue==='Space'||queue==='KeyK')&&p.cool<=0)
 const attacking=p.action==='cut'||p.action==='heavy'
 if(attacking&&queue==='KeyJ'&&weapon===6&&shots.length&&!p.power&&p.struck){
   recall();queue=''
 }
 if(attacking&&queue&&p.art){
   const a=p.art
   const cancel=defense&&(p.age>=.075&&a.w!==3||a.w===3&&(p.age<.17||p.age>p.wind+.13))
   const link=queue==='KeyJ'&&p.age>=a.end-.135
   if(cancel||link){record(cancel?'转守':'接招');act(p,'idle')}
 }else if(attacking&&queue){
   const after=p.age-p.wind
   const recover=finActive()?[.15,.15,.205,.205,.12,.18,.16,.21,.24,.18][weapon]:p.power?.19:weapon===3?.17:weapon===5?.05:.055
   const feint=!p.power&&p.age<p.wind*.43&&!p.struck&&(!pierce(p)||p.age<.055)
   const link=weapon===7||weapon===9&&p.charged?(p.charged?.36:.2):weapon===8?.285:weapon===2?(p.charged?.395:.19):weapon===3?.35:weapon===5?.22:weapon===4?.125:.18
   if(defense&&(feint||after>=recover)||(queue==='KeyJ'||queue==='KeyE')&&!p.power&&after>=link){
     record(defense?'转守':'接招');act(p,'idle')
   }
 }
 if(p.action==='dash'&&p.age>.255&&(queue==='KeyL'&&p.guard<=0||queue==='KeyJ'||queue==='KeyE'))act(p,'idle')
 if(p.action==='idle'||p.action==='block'){
 p.dir=lockedView?angle(p,e):camYaw+PI
 if((queue==='KeyK'||queue==='Space')&&p.cool<=0){
 if(royale)p.br.dangers=new Set(roster.filter(a=>a.hp&&threatensHero(a)&&!a.struck&&insideStrike(a,p,a.action==='heavy')))
 p.inDanger=insideStrike(e,p,e.action==='heavy');act(p,'dash');p.cool=.87;p.evade.copy(v.length()?v:direction(p.dir+PI));sound('dodge');record('闪避');queue=''
 }else if(queue==='KeyE'){useArt()}else if(queue==='KeyJ'){
 if(p.chain>0&&!lockedView&&cos(p.dir-angle(p,e))<.7)p.chain=0
 if(weapon===6&&(shots.length||emissions.length)&&p.chain<=0){
   recall()
   queue=''
 }else if(weapon===4&&!ammo&&p.chain<=0){say('飞刀回收中',.32);queue=''}
 else{
 p.throwStep=weapon===4?(+held.has('KeyD')-held.has('KeyA')):0;p.charged=loaded&&p.chain<=0;loaded=false
 combo=time-(p.last||-2)<.95?(combo+1)%3:0;p.last=time;slash(p,p.chain>0?rite===1:p.charged||combo===2&&weapon<2);queue=''}
 }else if(queue==='KeyL'&&p.action==='idle'&&p.guard<=0){act(p,'block');p.guard=.5;queue='';record('格挡')}
 else{p.speed=v.length();p.velocity.lerp(v,1-Math.exp(-dt*26));p.x.addScaledVector(p.velocity,dt*(p.action==='block'?1.6:4.35)*runBonus(p))}
 }
 if(royale){brTick(dt);return}
 ai-=dt;updateDuel(dt,dist);aiThink(e,dt)
 if(e.action==='idle'){
 e.dir=angle(e,p)
 if(broken>0){e.velocity.setScalar(0);e.speed=0}
 else if(!(practice&&drill)&&dist>3.25&&away>.21&&blinkCD<=0&&opening<=0&&ai<.4)pursuit()
 else if(dist<([2.72,2.72,3.01,2.92,3.54,5.87][pick])&&ai<=0){
 turn++;e.follow=false
 const skill=canCast(e)&&!e.retort
 const red=skill?skillsAI[pick].red:wards===2?true:wards===1?false:turn===1?(wins[0]+wins[1]===0?pick===2||pick>=4:rand()<.5):turn%3===0?rand()<.5:!e.lastHeavy
 e.lastHeavy=red
 if(e.retort){record('反打');e.retort=false}
 slash(e,red,skill);ai=e.wind+.67+rand()*.31-(pressing()?.23:0)
 }else{
 const move=direction(e.dir).multiplyScalar(dist>2.55?1:dist<1.95?-.48:0).addScaledVector(direction(e.dir+PI/2),[.39,.88,.18,.83,.24,.15][pick]*sin(time*2))
 e.velocity.lerp(move,1-Math.exp(-dt*19));e.x.addScaledVector(e.velocity,dt*(rivals[pick].speed+(pressing()?.74:0)+(away>.23?1.28:0)+wins[0]*.28));e.speed=move.length()
 }
 }
 tick(p,e,dt);if(state==='fight')tick(e,p,dt)
 let sep=p.x.clone().sub(e.x),r=sep.length()
 if(r<1.24&&!(finActive()&&weapon===5&&p.age<p.wind+.174)&&!(p.action==='dash'&&p.age<.295)&&!(pierce(p)&&p.age<p.wind)){
 if(r<.001)sep.copy(direction(p.dir))
 sep.normalize().multiplyScalar((1.24-r)/2);p.x.add(sep);e.x.sub(sep)}
 for(let a of [p,e])constrain(a.x)
 const warning=e.action==='heavy'||e.action==='cut',remain=e.wind-e.age
 const red=e.action==='heavy',windowOpen=warning&&remain>0&&remain<(red?.19:.21)
 let hint=''
 if(warning&&remain>0){
  const verb=red?(touch?'闪':'K 闪避'):(touch?'格':'L 弹刀')
  hint=(tell(e)?tell(e)+' · ':'')+(pick>=3&&!e.special?bossName(e,red)+' · ':'')+(blinking?'闪袭 · ':'')+(red&&pick===2?'重劈 78 · ':'')+(windowOpen?'现在按  ':red?'红刀 · 准备  ':'金刀 · 准备  ')+verb
 }else if(p.chain>0)hint=(touch?'斩':'J')+' · '+finName()
 else if(!lockedView&&cos(p.dir-angle(p,e))<.25)hint='目标在侧后方 · F 锁定'
 else if(e.special&&e.struck)hint='绝技收招 · 反打！'
 else if(broken>0)hint='破防 · 连击压制'
 else if(e.action==='idle'&&guardTimer>0&&parryCD<=0&&guardHits+(weapon===2||weapon===7||weapon===9&&p.charged?.5:weapon===3||weapon===8||weapon===5?2:1)>=3&&guarding())hint='对手准备弹反 · 停手或绕背'
 else if(wards&&opening<=0)hint='正面削韧 · 绕背直伤'
 else if(opening>0)hint=pick===2&&e.action==='heavy'?'重剑落空 · 反打！':'破绽 · 进攻！'
 else hint='等对手收招，再出刀'
 const canFinish=p.chain>0&&!(warning&&remain>0)
 const prompt=$('prompt'),type=canFinish?'counter':red&&warning&&remain>0?'fire':'steel',now=windowOpen?'yes':'no'
 if(canFinish){
   prompt.style.setProperty('--fin',rite===1?'#ffd47d':'#'+finColor().toString(16).padStart(6,'0'))
   prompt.style.setProperty('--fill',100*clamp(p.chain/1.12)+'%')
 }
 else if(warning&&remain>0)prompt.style.setProperty('--fill',clamp(e.age/e.wind)*100+'%')
 else if(prompt.style.getPropertyValue('--fill'))prompt.style.removeProperty('--fill')
 if(prompt.dataset.type!==type)prompt.dataset.type=type
 if(prompt.dataset.now!==now)prompt.dataset.now=now
 if($('prompt').textContent!==hint)$('prompt').textContent=hint
}
const warningRoot=group(scene)
function sector(inner,outer,color){
 const half=Math.acos(.22)
 const m=shape(warningRoot,new T.RingGeometry(inner,outer,72,1,-PI/2-half,half*2),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color,side:T.DoubleSide,blending:T.AdditiveBlending}),0,.025,0)
 m.rotation.x=-PI/2
 return m
}
const zoneFill=sector(.3,3.19,0xff7129),zoneEdge=sector(3.15,3.19,0xffbd45),zonePulse=sector(3.13,3.17,0xffed8c)
const extraZone=new T.Group();warningRoot.add(extraZone)
const lane=shape(extraZone,new T.PlaneGeometry(2.1,4.24),zoneFill.material,0,.034,2.12)
lane.rotation.x=-PI/2
const laneFrame=new T.LineSegments(new T.EdgesGeometry(lane.geometry),new T.LineBasicMaterial({color:0xffab51}))
laneFrame.rotation.x=-PI/2;laneFrame.position.copy(lane.position);extraZone.add(laneFrame)
const zones=[Math.acos(.22),Math.acos(-.72),PI].map(half=>[.3,3.15,3.13].map((r,i)=>new T.RingGeometry(r,[3.19,3.19,3.17][i],72,1,-PI/2-half,half*2)))
function warn(){
 warningRoot.visible=state==='fight'&&(!royale||threatensHero(e))&&['heavy','cut'].includes(e.action)&&!e.struck
 if(!warningRoot.visible)return
 const red=e.action==='heavy',k=clamp(e.age/e.wind)
 const linear=pick===5&&(!!e.special||!(red&&rage(e)))
 extraZone.visible=linear
 const zone=zones[e.special&&(pick===2||pick===4)?2:pick===4&&red?1:pick===5&&!linear?2:0]
 ;[zoneFill,zoneEdge,zonePulse].forEach((m,j)=>{m.visible=!linear;m.geometry=zone[j]})
 warningRoot.scale.setScalar(linear?1:reachOf(e,red)/3.19)
 extraZone.scale.z=reachOf(e,red)/4.24
 laneFrame.material.color.set(red?0xff6432:0xffce36)
 zoneFill.material.color.set(red?0xff2417:0xffcc28)
 zoneEdge.material.color.set(red?0xff3d34:0xffdc44)
 zonePulse.material.color.set(red?0xff7161:0xffeb91)
 warningRoot.position.copy(e.x);if(blinking&&!landed&&e.x.distanceTo(p.x)>2.05)warningRoot.position.copy(p.x).addScaledVector(direction(e.dir),-1.63);warningRoot.rotation.y=e.dir
 zoneFill.material.opacity=.055+.135*k;zoneEdge.material.opacity=.43+.52*k
 zonePulse.scale.setScalar(.12+.88*k);zonePulse.material.opacity=.35+.65*k
}
function limitBattleCam(dest){const h=dest.y;dest.setY(0).clampLength(0,24.55).setY(h)}
function camera(dt){
 const plane=state==='menu'||!lockedView?.1:1.15
 $('aim').hidden=lockedView||state!=='fight'
 if(cam.near!==plane){cam.near=plane;cam.updateProjectionMatrix()}
 if(state==='menu'){
 if(gallery){
   focusZoom=dampValue(focusZoom,zoomGoal,10,dt)
   const z=focusZoom,h=1.14+z*(viewIndex>=5?.75:.54)
   cam.position.set(0,h,2.7+3.94-2.43*z);cam.lookAt(-.8+.55*z,h,2.7)
   return
 }
 cam.position.set(1.79,1.27,6.65);cam.lookAt(-1.04,1.24,2.7);return
 }
 if(!lockedView){
  const axis=direction(camYaw)
  const dest=p.x.clone().addScaledVector(axis,4.55).addScaledVector(direction(camYaw+PI/2),1.78);dest.y=1.86+pitch
  const focus=p.x.clone().addScaledVector(axis,-4.5);focus.y=1.23
  if(!cam.userData.focus)cam.userData.focus=focus.clone()
  if(royale)limitBattleCam(dest);cam.position.copy(dest);cam.userData.focus.copy(focus);cam.lookAt(focus)
  cam.updateMatrixWorld()
  const aiming=['cut','heavy'].includes(p.action)?p.dir:camYaw+PI
  const aim=(p.sight&&['cut','heavy'].includes(p.action)?p.sight.clone():sightPoint(aiming)).project(cam)
  $('aim').style.left=(50+50*aim.x)+'%';$('aim').style.top=(50-50*aim.y)+'%'
  return
 }
 const yaw=royale&&p.x.distanceTo(e.x)>10&&royale.hold<=0?camYaw:angle(e,p)
 camYaw+=clamp(Math.atan2(sin(yaw-camYaw),cos(yaw-camYaw))*(1-Math.exp(-dt*5.8)),-dt*2.65,dt*2.65)
 const axis=direction(camYaw),side=direction(camYaw+PI/2),dist=p.x.distanceTo(e.x)
 const focus=p.x.clone().lerp(e.x,royale?.34:.43-flow*.12);focus.y=1.23
 if(royale)focus.lerp(p.x.clone().addScaledVector(axis,-3.5).setY(1.12),ease((dist-4)/5))
 const zoom=max(0,1.44/cam.aspect-1)
 const dest=p.x.clone().addScaledVector(axis,3.78+flow*.9+zoom*3+max(0,(royale?min(9,dist):dist)-5)*.3).addScaledVector(side,(royale?1.94:2.56)+flow*1.4+sin(PI*cinema/.76)*(rite===1?.72:[1.22,.84,1.32,.74,.54,1.32,.85,1.1,1.28,.96][weapon]))
 dest.y=(royale?2.28:1.56)+sin(PI*cinema/.76)*(rite===2&&weapon===3?.46:0)+flow*.24+min(.16,dist*.026)+zoom*.38
 if(royale)limitBattleCam(dest)
 if(!cam.userData.focus){cam.userData.focus=focus.clone();cam.position.copy(dest)}
 cam.position.lerp(dest,1-Math.exp(-dt*16));cam.userData.focus.lerp(focus,1-Math.exp(-dt*21));cam.lookAt(cam.userData.focus)
}
// Reduce only backing resolution during sustained frame pressure.
let last=performance.now(),cost=0,frames=0
function quality(dt){
 if(state!=='fight'||!dt)return
 cost+=dt;frames++
 if(frames<90)return
 const ratio=renderer.getPixelRatio(),maxRatio=min(devicePixelRatio,1.5,1680/innerWidth)
 let next=ratio
 if(cost/frames>.027)next=max(min(.76,maxRatio),ratio*.88)
 else if(cost/frames<.0175)next=min(maxRatio,ratio*1.08)
 if(abs(next-ratio)>.03)renderer.setPixelRatio(next)
 cost=frames=0
}
function animate(now){
 const dt=min(.065,(now-last)/1000);last=now;quality(dt)
 if(state!=='pause'&&state!=='over'){
 if(!lockedView&&state==='fight')camYaw+=(Number(held.has("ArrowLeft"))-Number(held.has("ArrowRight")))*dt*2.65
 time+=dt;notice-=dt;if(notice<=0)$('toast').textContent=''
 freeze-=dt;slow-=dt
 if(state==='fight'&&freeze<=0){
 const n=Math.ceil(dt*120)
 for(let i=0;i<n&&state==='fight'&&freeze<=0;i++)control(dt/n*(slow>0?.43:1))
 }else if(state==='round'){
 delay-=dt;for(const a of [p,e]){a.age+=dt;if(a.action!=='down'&&a.age>a.wind+.4)act(a,'idle')}
 if(delay<=0){if(wins.includes(2))mode('over');else{reset();mode('fight');say(practice?'演武 · '+lessons[drill]:'第 '+(wins[0]+wins[1]+1)+' 局',.9)}}
 }
 for(let i=sparks.length-1;i>=0;i--){
 const s=sparks[i];s.life-=dt
 if(s.life<=0){scene.remove(s.m);sparks.splice(i,1);continue}
 {s.v.y-=dt*11;s.m.position.addScaledVector(s.v,dt);s.m.scale.x=s.m.scale.y=min(.023,s.life*.18)}
 }
 if(gallery){
   for(const [i,a] of [p,...roster].entries()){
     a.root.visible=i===viewIndex
     a.fx.visible=a.trail.visible=a.ribbon.visible=a.indicator.visible=false
     if(a.root.visible){
       a.x.set(0,0,2.7);a.dir=modelAngle+.036*sin(time)
       pose(a,time,dt)
     }
   }
   fall(time);camera(dt)
   renderer.render(scene,cam);requestAnimationFrame(animate);return
 }
 if(royale){brView(dt);renderer.render(scene,cam);requestAnimationFrame(animate);return}
 if(state==='menu'){
  p.root.visible=false;p.fx.visible=p.trail.visible=p.ribbon.visible=false
  e.root.visible=true;e.x.set(0,0,2.7);e.dir=.86+.105*sin(time)
 }else{p.root.visible=true;e.root.visible=true}
 if(p.root.visible)pose(p,time,dt);if(e.root.visible)pose(e,time,dt);else{e.trail.visible=e.fx.visible=e.ribbon.visible=false}flushShots();fall(time);warn();visuals(dt);camera(dt);shake(dt);combatHUD(dt)
 }
 renderer.render(scene,cam);requestAnimationFrame(animate)
}
window.duelStatus=()=>({battle:royale?{alive:survivors().length,kills:royale.kills,armor:p.br.armor,seconds:royale.seconds,rank:royale.rank,radius:royale.radius,picked:royale.picked||0,items:royale.loot.length,effects:relics.filter((x,i)=>hasRelic(p,WIND+i)).map(x=>x.name),reviving:p.br.rise>0,protected:protectedNow(p)}:null,skill:arts[weapon].name,skillCD:artCD,usingSkill:!!p.art,practice,drill,session,poise,maxPoise,broken,blinking,blinkCD,wards,opening,pick,tour,roundLog,book,state,lockedView,camYaw,weapon:armsList[weapon][0],ammo,maxHp:[p.maxHp,e.maxHp],hp:[p.hp,e.hp],wins,stats,history,enemy:e.action,tempo:e.tempo,enemySkill:e.special?.name||'',remain:e.wind-e.age,player:p.action,distance:p.x.distanceTo(e.x)})
choose(3);equip(8);reset();mode('menu');animate(last)












