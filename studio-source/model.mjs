import * as T from 'three'
import Delaunator from 'delaunator'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries, mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {FontLoader} from 'three/addons/loaders/FontLoader.js'
import {writeFileSync,readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import validator from 'gltf-validator'

// Millimetres in the workshop. +X right, Y up, Z from nose to heel.
const pi=Math.PI, {abs,sqrt,sin,cos,pow,max,min,hypot}=Math
const vec=(...p)=>new T.Vector3(...p), mix=(a,b,t)=>a+(b-a)*t
const sat=x=>min(1,max(0,x)), smooth=t=>sat(t)**2*(3-2*sat(t))
const step=(a,b,x)=>smooth((x-a)/(b-a))
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const range=(a,b,n)=>seq(n+1,i=>mix(a,b,i/n))
function spline(data) {
  const k=data.map(([x,y],i)=>{
    if(!i||i===data.length-1)return 0
    const [a,b]=data[i-1],[c,d]=data[i+1],m=(y-b)/(x-a),n=(d-y)/(c-x)
    return m*n>0?2*m*n/(m+n):0
  })
  return x=>{
    if(x<=data[0][0])return data[0][1]
    const i=data.findIndex(p=>x<=p[0])
    if(i<0)return data.at(-1)[1]
    const [a,b]=data[i-1],[c,d]=data[i],t=(x-a)/(c-a)
    return mix(b,d,smooth(t))+(c-a)*t*(1-t)*((1-t)*k[i-1]-t*k[i])
  }
}
const group=(name,parent)=>{let g=new T.Group();g.name=name;parent?.add(g);return g}
const root=group('ModelOClassic'),body=group('Chassis',root),palm=group('Palm',root),keyL=group('ClickLeft',root),keyR=group('ClickRight',root),wheel=group('ScrollWheel',root),dpi=group('DPI',root),pcb=group('Interior',root),base=group('Sole',root)
const mat=(name,color,roughness=.5,metalness=0,extra={})=>new T.MeshStandardMaterial({name,color,roughness,metalness,...extra})
const shell=mat('MatteBlack',0x212227,.595,.09),flank=mat('GripBlack',0x1d1e22,.55,.09),edge=mat('Edge',0x191a1d,.42,.17),gloss=mat('Onyx',0x111216,.28,.17),voidMat=mat('Recess',0x07080b,.77),rubber=mat('Rubber',0x121317,.44),steel=mat('Gunmetal',0x555962,.32,.73),foot=mat('PTFE',0xf7f8ff,.31,.04),print=mat('Ink',0x868a95,.68),board=mat('GraphiteBoard',0x181d23,.56,.24)
const led=(name,c)=>mat(name,0xc4d4eb,.29,.08,{emissive:c,emissiveIntensity:1})
const lightL=led('LED_Left',0x00cfff),lightR=led('LED_Right',0x8b52ff),lightW=led('LED_Wheel',0x1de9ff)
function add(g,m,geom,name=m.name){
  const mesh=new T.Mesh(geom,m)
  mesh.name=name;g.add(mesh);return mesh
}
function geo(p,i){
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(i);g.computeVertexNormals()
  return g
}
function grid(g,m,n,k,f,reverse=false,wrap=false){
  const p=[],idx=[]
  for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
    const v=f(i/n,j/k,i,j);p.push(...v)
    if(i<n&&j<k){
      let a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1
      if(reverse)idx.push(a,c,b,b,c,d)
      else idx.push(a,b,c,b,d,c)
    }
  }
  let mesh=geo(p,idx)
  if(wrap){mesh=mergeVertices(mesh.deleteAttribute('normal'),.00001);mesh.computeVertexNormals()}
  return add(g,m,mesh)
}
function box(g,m,x,y,z,w,h,d,r=.35) {
  const a=add(g,m,new RoundedBoxGeometry(w,h,d,g===pcb?1:2,r))
  a.position.set(x,y,z);return a
}
function disc(g,m,x,y,z,r,h,s=1){
  const a=add(g,m,new T.CylinderGeometry(r,r,h,48))
  a.position.set(x,y,z);a.scale.z=s;return a
}
function ring(g,m,x,y,z,r,t,s=1){
  const a=add(g,m,new T.TorusGeometry(r,t,8,64))
  a.rotation.x=pi/2;a.position.set(x,y,z);a.scale.y=s;return a
}

// The arch follows the centre line. The rail is the seam between lid and grip.
const width=spline([[0,30.5],[12,30.5],[24,30.8],[41,30.5],[62,29.5],[69,29.68],[80,30.85],[94,33]])
const planWidth=z=>z<=94?width(z):33*sqrt(max(0,1-((z-94)/34)**2))
// Pull the LED seam in above the flared base to round the shoulders in rear view.
const shoulder=z=>1.64*step(52,79,z)*(1-step(87,114,z))
const W=z=>planWidth(z)-shoulder(z)
const H=spline([[0,16.4],[4,18.05],[14,22.3],[24,26.44],[34,30.55],[45,34.42],[55,36.77],[63,37.82],[68,38],[78,37.25],[89,34.46],[99,30.26],[109,24.32],[118,17.05],[124,10.64],[127,6.74],[128,4.24]])
const rail=spline([[0,12.55],[7,11.46],[14,11.9],[26,15.1],[39,19.6],[52,23.6],[63,25.25],[68,25.36],[76,24.03],[87,19.54],[99,12.36],[107,7.63],[116,4.93],[124,4.16],[128,4.24]])
const seam=u=>62-10.3*u**2.17
const gap=z=>.16+1.07*(1-step(10,19,z))+.76*step(12,19,z)*(1-step(98,104,z))
const lip=z=>rail(z)+gap(z)*(1-step(121,128,z))
const valley=(u,z)=>(1-step(27,60,z))*(.9*Math.sin(pi*u)**2+.62*step(.68,.89,u)*(1-step(.9,1,u)))
const roof=(x,z)=>{
  const u=min(1,abs(x)/max(.00001,W(z)))
  const roundness=step(36,69,z)*(1-step(81,119,z))
  const f=pow(max(0,1-pow(u,mix(3.45,2.12,step(5,64,z)))),.34+.21*step(41,88,z)+.53*roundness)
  return mix(lip(z),H(z),f)-valley(u,z)
}
function inset(z){return 1.4+1.63*step(8,50,z)*(1-step(58,96,z))-.74*step(92,124,z)}
function sideX(z,v){
  const grip=W(z)-inset(z)*v**1.75+.37*sin(pi*v)*step(88,52,z)-.26*sin(pi*v)*step(42,77,z)
  const heel=W(z)+shoulder(z)*(1-(1-min(1,v/.79))**1.8)-1.16*step(.81,1,v)
  return mix(grip,heel,step(61,86,z))
}
function inside(x,z,path){
  let yes=false
  for(let j=path.length-1,i=0;i<path.length;j=i++){
    const [a,b]=path[j],[c,d]=path[i]
    if((b>z)!=(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes
  }
  return yes
}
function hex(x,z,clip=false){
  const r=2.30,corner=.105
  let verts=seq(6,i=>[x+r*cos(i*pi/3),z+r*sin(i*pi/3)])
  if(clip)verts=verts.map(([a,b])=>[Math.sign(x)*Math.min(abs(a),abs(x)+.42),b])
  if(clip)verts.splice(x>0?0:3,1)
  return round(verts,corner,2)
}
function round(poly,frac,n){
  return poly.flatMap(([x,z],i)=>{
    const [a,b]=poly[(i+poly.length-1)%poly.length],[c,d]=poly[(i+1)%poly.length]
    return seq(n+1,j=>{
      let t=j/n,l=frac*(1-t)**2,r=frac*t*t
      return [x+(a-x)*l+(c-x)*r,z+(b-z)*l+(d-z)*r]
    })
  })
}
function circle(x,z,rx,rz,n=40){return seq(n,i=>[x+rx*cos(i*2*pi/n),z+rz*sin(i*2*pi/n)])}
function oblong(x,z,w,d,r,n=7){
  return seq(4,i=>seq(n+1,j=>{
    const a=(i+j/n)*pi/2
    return [x+(i===0||i===3?1:-1)*(w/2-r)+r*cos(a),z+(i<2?1:-1)*(d/2-r)+r*sin(a)]
  })).flat()
}
// Triangulate the submillimetre edges separately from the broad curved areas.
function panel(g,m,outline,holes,point,up,density=1.15){
  const pts=[...outline,...holes.flat()]
  const spots=holes.map(poly=>{
    const xs=poly.map(a=>a[0]),zs=poly.map(a=>a[1])
    return {poly,l:min(...xs),r:max(...xs),t:min(...zs),b:max(...zs)}
  })
  function valid(x,z){
    return !spots.some(({poly,l,r,t,b})=>x>=l&&x<=r&&z>=t&&z<=b&&inside(x,z,poly))&&inside(x,z,outline)
  }
  const bounds=pts.map(([x,z])=>[x,z])
  for(let j=0;j<128/density;j++)for(let i=-35/density|0;i<35/density;i++){
    const x=(i+.27+.5*(j%2))*density,z=(j+.31)*density
    if(valid(x,z)&&!bounds.some(([u,v])=>abs(x-u)<.34&&abs(z-v)<.34))pts.push([x,z])
  }
  const triangles=Delaunator.from(pts).triangles,idx=[]
  for(let i=0;i<triangles.length;i+=3){
    const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
    const [x,z]=pts[a],[s,t]=pts[b],[u,v]=pts[c]
    if(valid((x+s+u)/3,(z+t+v)/3)){
      if(up)idx.push(a,b,c);else idx.push(c,b,a)
    }
  }
  const geom=geo(pts.flatMap(([x,z])=>point(x,z)),idx)
  add(g,m,geom)
  return geom
}
function band(g,m,paths,flip=false) {
  const n=paths[0].length
  return grid(g,m,n,paths.length-1,(u,v,i,j)=>paths[j][i%n],flip,true)
}
function holes3d(g,holes,fn,up){
  for(const path of holes){
    const cx=path.reduce((a,b)=>a+b[0],0)/path.length,cz=path.reduce((a,b)=>a+b[1],0)/path.length
    const row=(f,d)=>path.map(([x,z])=>{const [u,h,v]=fn(mix(cx,x,f),mix(cz,z,f));return [u,h-d*up,v]})
    band(g,edge,[row(1,0),row(.965,.07),row(.945,.17)],up<0)
    band(g,voidMat,[row(.945,.17),row(.96,1.54)],up<0)
  }
}

// Observed aperture pattern from 0:00, 0:32 and 0:47, including the clipped outside columns.
const crown=[]
for(let i=-5;i<=5;i++){
  const c=abs(i)
  for(let j=0;j<=23;j++){
    if(j%2!==c%2||(!c&&j===0)||(c===5&&(j===9||j>15))||(c===4&&j>20)||(c===3&&(j===17||j>21))||j>22)continue
    // Carry the last rows around the heel, leaving a slim solid rim at the base.
    const x=i*4.37,row=66.6+2.525*j
    const z=row+step(104,121,row)*2.37*(1-.88*step(0,19,abs(x)))
    crown.push(hex(x,z,c===5&&j<9))
  }
}
const capSeam=range(-1,1,104).map(s=>[s*W(seam(abs(s))+.19),seam(abs(s))+.19])
const edgeZ=[...range(51.89,94,57).slice(0,-1),...range(0,pi/2,76).map(a=>94+34*sin(a))]
const rightEdge=edgeZ.slice(1,-1).map(z=>[W(z),z])
const capLoop=[...capSeam,...rightEdge,[0,128],...rightEdge.toReversed().map(([x,z])=>[-x,z])]
assert.ok(crown.flat().every(([x,z])=>inside(x,z,capLoop)), 'A vent crosses the edge of the shell')
const capPoint=(x,z)=>[x,roof(x,z),z]
const crownShape=panel(palm,shell,capLoop,crown,capPoint,true,.86)
// Use the continuous surface gradient at the rim instead of triangle averages.
const {position:cp,normal:cn}=crownShape.attributes
for(let i=0;i<cp.count;i++){
  const z=min(cp.getZ(i),127.997),x=cp.getX(i),u=min(.9998,abs(x)/W(z)),sign=Math.sign(x)
  const surface=(q,t)=>vec(...capPoint(sign*q*W(t),t))
  const across=surface(u+.0001,z).sub(surface(u-.0001,z))
  const along=surface(u,z+.001).sub(surface(u,z-.001))
  const normal=along.cross(across).multiplyScalar(sign).normalize()
  if(!x)normal.set(0,.002,roof(0,z-.001)-roof(0,z+.001)).normalize()
  cn.setXYZ(i,...normal.toArray())
}
holes3d(palm,crown,capPoint,1)
const seamLine=capSeam.map(([x,z])=>capPoint(x,z))
band(palm,edge,[capLoop.map(([x,z])=>capPoint(x,z)),capLoop.map(([x,z])=>[x*.997,roof(x,z)-.55,z-.01]),capLoop.map(([x,z])=>[x*.984,roof(x,z)-1.05,z-.06])])
function seamCover(path){
  grid(pcb,voidMat,path.length-1,1,(_,v,i)=>{const [x,y,z]=path[i];return [x*.989,y-.68,z+v*2.1-1.4]})
}
seamCover(seamLine)

const cut=spline([[0,4.95],[10,4.95],[16,5.35],[29.5,5.35],[32,5.0],[33.4,4.25],[34.3,2.9],[34.62,.49],[39.8,.49],[40.18,1.23],[41.55,1.92],[49.9,1.92],[51.22,1.45],[51.68,.49],[62,.49]])
const frontZ=u=>.0+5.55*u**1.18+5.64*(1-sqrt(max(0,1-u**12)))
const buttonZ=range(0,1,134)
const buttonU=range(0,pi/2,48).map(t=>sin(t))
function keyPoint(u,t,s){
  let z=mix(frontZ(u),seam(u)-.19,t),x
  // Reparameterize the rear edge after reserving the wheel slot.
  for(let k=0;k<3;k++){
    x=mix(cut(z),W(z),u)
    z=mix(frontZ(u),seam(x/W(z))-.19,t)
  }
  const y=roof(x,z)-.19*(1-step(0,.018,u))-.24*(1-step(0,.012,t))-.11*step(.991,1,t)
  return [s*x,y,z]
}
for(const s of [-1,1]){
  let grp=s<0?keyL:keyR
  const point=(i,j)=>keyPoint(buttonU[i],buttonZ[j],s)
  grid(grp,shell,48,134,(u,v,i,j)=>point(i,j),s>0)
  const contour=[...seq(48,i=>point(i,0)),...seq(134,i=>point(48,i)),...seq(48,i=>point(48-i,134)),...seq(134,i=>point(0,134-i))]
  const lower=contour.map(([x,y,z])=>[x*.997,y-1.29,z+.08])
  band(grp,edge,[contour,contour.map(([x,y,z])=>[x*.999,y-.29,z+.02]),lower],s<0)
  grid(grp,voidMat,20,68,(u,v,i,j)=>{
    let [x,y,z]=keyPoint(sin(u*pi/2),v,s)
    return [x*.997,y-1.29,z+.08]
  },s<0)
}
// Narrow bridge in front of wheel and a black liner visible in panel gaps.
grid(body,edge,18,24,(u,v)=>{
  const z=.95+v*11.65,x=(u-.5)*9.56
  return [x,roof(x,z)-.89-.4*(x/5)**2,z]
},true)
grid(body,flank,18,6,(u,v)=>[(u-.5)*9.56,mix(10,15.66,v),.95+.8*(1-v)])
grid(pcb,voidMat,10,84,(u,v)=>{let z=2+v*60;return [(u-.5)*14,roof(0,z)-2.02-3.8*step(9,12,z)*(1-step(32,35,z)),z]},true)
box(dpi,gloss,0,H(45.87)+.28,45.87,3.07,1.63,10.55,.74).rotation.x=-.29
box(pcb,voidMat,0,H(45.87)-.88,45.87,4.38,1.7,12,.76).rotation.x=-.29


// Continuous grip panels, flowing from the USB opening to the tail.
const frontX=10.74, frontU=(frontX-4.95)/25.55
const track=[...range(frontU,1,48).slice(0,-1).map(t=>[4.95+t*25.55,frontZ(t),t]),
             ...range(frontZ(1),94,134).slice(0,-1).map(z=>[W(z),z,1]),
             ...range(0,pi/2,78).map(t=>[W(94+34*sin(t)),94+34*sin(t),1])]
function flankPoint(s,i,v,shrink=0){
  const [x,z,t]=track[i],p=step(94,128,z),f=(1-t**4)
  const lift=1.08+.22*step(116,128,z)
  // The nose follows the underside of the click panels before it joins the side rail.
  const top=mix(roof(x,z)-3.18,rail(z)-gap(z),step(.86,1,t))
  const sx=sideX(z,v)-W(z)
  return [s*(x+(sx-shrink)*t**2.8*(1-p)),mix(top,lift,v),z+f*(.68+4.42*v)-p*(.12+1.84*v**2+shrink)]
}
function bottomEdge(s,i){
  const [x,y,z]=flankPoint(s,i,1)
  return [x,.83,z]
}
const floorR=track.map((_,i)=>bottomEdge(1,i))
const floorL=track.map((_,i)=>bottomEdge(-1,i))
const floorContour=[...range(floorL[0][0],floorR[0][0],32).slice(1,-1).map(x=>[x,floorR[0][2]]),
...floorR.slice(0,-1).map(([x,y,z])=>[x,z]),...floorL.toReversed().map(([x,y,z])=>[x,z])]
for(const s of [-1,1]){
  const n=track.length-1
  grid(body,flank,n,11,(u,v,i)=>flankPoint(s,i,v),s<0)
  grid(body,edge,n,2,(u,v,i)=>{const [x,y,z]=flankPoint(s,i,1);return [x,mix(y,.83,v),z]},s<0)
  grid(body,voidMat,n,3,(u,v,i)=>{
    const [x,y,z]=flankPoint(s,i,0),[a,b,t]=track[i]
    return [x-s*((1.03-.59*step(7,14,b))+.15*sin(v*pi))*(1-step(115,128,b)),mix(y-.58,lip(b)+.16,v),z-.68*(1-t**4)*v-.05]
  },s>0)
  // Diffusers terminate in narrow points, as seen from both sides.
  const path=range(17.1,101.65,146)
  const oval=(z,a)=>{
    const end=Math.sqrt(step(17.1,19.6,z)*step(101.65,96.7,z))
    return [s*(W(z)-.23+.30*end*cos(a)),rail(z)+.77*sin(a)*end,z]
  }
  grid(body,s<0?lightL:lightR,path.length-1,10,(u,v,i)=>oval(path[i],v*2*pi),s>0,true)
}
const portY=6.64
const face=flankPoint(1,0,0),heel=flankPoint(1,0,1)
function plane(x,y){return [x,y,mix(heel[2],face[2],(y-heel[1])/(face[1]-heel[1]))]}
const mouth=oblong(0,portY,20.05,8.16,2.7,10)
const border=[[-face[0],face[1]],[face[0],face[1]],[heel[0],.83],[-heel[0],.83]]
const frontOutline=border.flatMap(([x,y],i)=>seq(42,j=>{
  const [a,b]=border[(i+1)%4];return [mix(x,a,j/42),mix(y,b,j/42)]
}))
panel(body,flank,frontOutline,[mouth],plane,true,.47)
for(const s of [-1,1]){
  grid(body,voidMat,80,3,(u,v)=>{
    const [x,y,z]=keyPoint(u,0,s)
    return [x*(.968-.006*v),mix(y-1.5,rail(z)-gap(z)-.8,v),z+2.43]
  },s>0)
}
box(body,voidMat,0,11.2,3.24,11.47,1.15,2.84,.25)
band(body,edge,[mouth.map(p=>plane(...p)),mouth.map(([x,y])=>[x*.90,(y-portY)*.92+portY,7.48])])
box(body,voidMat,0,portY,7.8,19,.3+8.26,1)
box(body,steel,0,portY,7.18,9.26,3.63,.6,.28)
box(body,voidMat,0,portY,6.86,8.7,3.15,.5,.25)
box(body,edge,0,portY,6.55,6.62,.76,.6,.18)
for(let i=0;i<12;i++)box(body,steel,(i-5.5)*.47,portY+.23,6.31,.18,.22,.26,.042)

// Thumb controls trace the rail, with a narrow separator and a polished rim.
for(const [name,a,b] of [['Forward',35.8,50.35],['Back',51.02,66.78]]){
  const g=group(name,root)
  const s=round([[a,1.3],[b,1.3],[b,6.53],[a+2.8,6.53],[a,4.6]],.19,5)
  const map=(z,d,h)=>[-W(z)-h+.06,rail(z)-d,z]
  const rows=[[1.04,-.25],[1.03,.03],[.99,1.16],[.94,1.48],[.86,1.59]]
  const loops=rows.map(([q,h])=>s.map(([z,d])=>map(mix((a+b)/2,z,q),mix(3.85,d,q),h)))
  band(g,gloss,loops)
  const p=s.map(([z,d])=>[mix((a+b)/2,z,.86),mix(3.85,d,.86)])
  panel(g,edge,p,[],(z,d)=>map(z,d,1.59+.12*sin((z-a)/(b-a)*pi)),true,.72)
}

// The side photos show a shallow exposed arc between the two click panels.
wheel.position.set(0,18.74,24.55)
function lathe(g,m,profile,tread=false){
  grid(g,m,profile.length-1,tread?200:96,(u,v,i)=>{
    let [x,r]=profile[i],a=2*pi*v
    if(tread)r+=.39*Math.pow(.5+.5*cos(20*a),.72)*smooth((r-10.3)/.7)
    return [x,r*cos(a),r*sin(a)]
  },true,true)
}
lathe(wheel,rubber,[[-3.24,9.8],[-3.24,10.52],[-3.09,10.89],[-2.79,11.07],[-2.57,11.11],[0,11.18],[2.57,11.11],[2.79,11.07],[3.09,10.89],[3.24,10.52],[3.24,9.8]],true)
for(const s of [-1,1]){
  const prof=a=>s===1?a:a.toReversed().map(([x,r])=>[-x,r])
  lathe(wheel,lightW,prof([[3.06,9.84],[3.14,10.87],[3.34,10.99],[4,10.89],[4.24,10.65],[4.31,10.25],[4.32,9.82],[4.04,9.64],[3.8,9.6]]))
  lathe(wheel,gloss,prof([[3.72,9.9],[4.34,9.86],[4.37,9.38],[4.29,3.9],[4.56,3.3],[4.56,.15]]))
}
add(pcb,steel,new T.CylinderGeometry(1.3,1.3,17,18)).rotation.z=pi/2
pcb.children.at(-1).position.copy(wheel.position)


// Sole. The area between the nose vents and sensor is uninterrupted plastic.
const soleVents=[]
for(let i=-6;i<=6;i++){
  const c=abs(i)
  if(c<=5){
    const start=[2,9,0,5,6,7][c],count=[4,1,5,3,2,2][c]
    for(let j=0;j<count;j++)soleVents.push(hex(i*4.37,9.4+(start+2*j)*2.525))
  }
  const count=[8,9,9,7,7,7,4][c]
  for(let j=0;j<count;j++)soleVents.push(hex(i*4.37,82.1+(2*j-(c===6?0:c))*2.525))
}
const soleFn=(x,z)=>[x,.83,z]
panel(base,flank,floorContour,soleVents,soleFn,false,3.4)
holes3d(base,soleVents,soleFn,-1)
function pad(s,front) {
  const path=new T.Shape()
  if(front){
    path.moveTo(13.7,8.45);path.quadraticCurveTo(12.9,8.3,12.9,9.56)
    path.lineTo(12.9,16.2);path.quadraticCurveTo(12.9,17.2,13.6,17.63)
    path.lineTo(25.26,24.77);path.quadraticCurveTo(26.87,25.59,26.96,23.95)
    path.bezierCurveTo(27.55,12.58,24.82,11.37,13.7,8.45)
  }else{
    path.moveTo(27.17,102.41);path.quadraticCurveTo(28.82,101.74,28.08,104.15)
    path.bezierCurveTo(25.39,112.07,18.9,119.32,12.62,121.29)
    path.quadraticCurveTo(11.37,121.8,11.37,120.47)
    path.lineTo(11.37,112.38);path.quadraticCurveTo(11.37,111.14,12.3,110.59)
    path.lineTo(27.17,102.41)
  }
  for(const [m,h,depth,b] of [[voidMat,.86,.01,.47],[foot,.66,.49,.17]]){
    const gp=new T.ExtrudeGeometry(path,{depth,bevelThickness:b,bevelSize:b,bevelSegments:4,curveSegments:12})
    gp.rotateX(pi/2);if(s<0)gp.rotateZ(pi)
    add(base,m,gp).position.y=s<0?h-depth:h
  }
}
for(let s of [-1,1]){pad(s,true);pad(s,false)}
disc(base,voidMat,0,.84,58.45,9.6,.48)
for(let r of [6.1,7.57,9.07])ring(base,edge,0,.57,58.45,r,.29)
disc(base,gloss,0,.59,58.45,5.92,.12)
disc(base,steel,0,.48,58.45,2.28,.17,1.94)
disc(base,voidMat,0,.39,58.45,2.1,.11,1.94)
disc(base,mat('OpticalGlass',0x293849,.13,.69),0,.30,58.8,1.56,.21,1.55)
ring(base,steel,0,.25,58.55,1.28,.1)
disc(base,voidMat,15.47,.74,58.54,1.65,.47,1.28)
disc(base,mat('DpiLens',0x95aaca,.23),15.47,.5,58.54,.96,.24,1.53)
disc(base,voidMat,-15.47,.73,57.55,3.31,.44,1.36)
disc(base,mat('SwitchOrange',0xf05622),-15.47,.54,59.42,2.34,.27,1.02)
disc(base,edge,-15.47,.43,56.79,2.53,.54)
box(base,rubber,-15.47,.15,56.76,4.62,.21,.47,.08)

// Small exterior markings, rebuilt as vector paths. There is no label texture.
const font=new FontLoader().parse(JSON.parse(readFileSync('node_modules/three/examples/fonts/helvetiker_bold.typeface.json','utf8')))
function lettering(g,text,w,h,map) {
  const geom=new T.ShapeGeometry(font.generateShapes(text,2),4)
  geom.computeBoundingBox()
  const {min:a,max:b}=geom.boundingBox,attr=geom.attributes.position
  for(let i=0;i<attr.count;i++){
    let u=(attr.getX(i)-a.x)/(b.x-a.x)-.5,v=(attr.getY(i)-a.y)/(b.y-a.y)-.5
    attr.setXYZ(i,...map(u*w,v*h))
  }
  geom.computeVertexNormals();add(g,print,geom)
}
lettering(body,'MODEL  O  CLASSIC',28.7,2.03,(a,b)=>{
  const z=31.4-a,y=5.05+b,v=(rail(z)-gap(z)-y)/(rail(z)-gap(z)-1.08)
  return [sideX(z,v)+.035,y,z]
})
lettering(base,'DPI',4.4,1.47,(a,b)=>[15.47-a,.785,52.9-b])
lettering(base,'POWER',8.1,1.47,(a,b)=>[-15.47-a,.785,51.14-b])
lettering(base,'GLORIOUS',11.9,2.16,(a,b)=>[-1.92-a,.785,72.04-b])
for(let i=0;i<3;i++)grid(base,print,15,1,(u,v)=>[8.65-4.27*u,.781,71.65+.68*i-.94*smooth(u)+.27*sin(2*pi*u)+.43*v*sin(pi*u)**.35])

// Simplified inner structure to support views through the vents and the layer control.
box(pcb,board,0,6.42,44,47.8,1.25,72,1.1)
box(pcb,edge,0,8.6,58.45,18,4.8,17,.87)
for(let s of [-1,1]){
  box(pcb,edge,17.4*s,13.13,24,7.75,10.32,16.76,.7)
  box(pcb,print,17.4*s,18.65,21.47,3,.95,3.7,.34)
  box(pcb,edge,7.3*s,14.2,wheel.position.z,3.1,14.6,13,.65)
  box(pcb,edge,21.1*s,5.38,75,1.38,8.9,39,.32)
  for(let i=0;i<4;i++){
    const z=13+i*19.8,x=s*(i%2?22.4:11)
    disc(pcb,edge,x,5,z,1.91,7.4)
    disc(pcb,steel,x,8.73,z,1.24,.31)
    box(pcb,voidMat,x,8.94,z,1.76,.22,.35,.055)
    box(pcb,voidMat,x,8.94,z,.35,.22,1.76,.055)
  }
  grid(pcb,board,88,7,(u,v)=>{const z=13+88*u;return [s*(W(z)-3.2-v*3.64),rail(z)-2.25,z]},s<0)
  for(let i=0;i<11;i++){
    const z=18+i*7.72
    box(pcb,steel,s*(W(z)-4.45),rail(z)-1.8,z,2.31,.85,3.12,.13)
    box(pcb,s<0?lightL:lightR,s*(W(z)-4.45),rail(z)-1.26,z,1.66,.42,2.47,.17)
  }
}
box(pcb,rubber,0,9.86,76.2,28.5,5.47,26.55,1.45)
box(pcb,edge,0,13.03,76,30.2,1.15,8,.43)
// The DPI switch support shades the wheel LEDs behind the rear vents.
box(pcb,edge,0,18.24,45.99,8.75,22.34,7,.64)
box(pcb,voidMat,0,18.24,40.4,14.8,22.34,4.2,.68)
for(let i=0;i<5;i++)box(pcb,steel,-7.6+i*3.85,7.46,37.62,2.24,1.13,4,.16)

// Set pivots at the hinges. Store metres in the final file for glTF viewers.
for(const g of [keyL,keyR]){
  g.position.set(0,34,56)
  for(const o of g.children)o.position.sub(g.position)
}
for(const g of root.children){
  const sets=new Map()
  for(const child of [...g.children]){
    const m=child.material
    m.side=T.DoubleSide
    const geom=child.geometry.clone().deleteAttribute('uv')
    child.updateMatrix();geom.applyMatrix4(child.matrix)
    if(!geom.index)geom.setIndex(seq(geom.attributes.position.count,i=>i))
    if(!sets.has(m))sets.set(m,[])
    sets.get(m).push(geom);g.remove(child)
  }
  for(const [m,geos] of sets){
    const merged=mergeVertices(mergeGeometries(geos),.00001)
    const normals=merged.attributes.normal
    for(let i=0;i<normals.count;i++){
      if(vec().fromBufferAttribute(normals,i).lengthSq()<.001)normals.setXYZ(i,0,1,0)
    }
    const index=merged.index.array, clean=[]
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2]
      if(a!==b&&a!==c&&b!==c)clean.push(a,b,c)
    }
    merged.setIndex(clean)
    add(g,m,merged,g.name+'_'+m.name)
  }
  g.position.z-=64
}
root.updateMatrixWorld(true)
const bounds=new T.Box3().setFromObject(root,true),size=bounds.getSize(vec())
console.log('Unscaled size, mm',size,'min',bounds.min,'max',bounds.max,'shell apertures',crown.length,'base vents',soleVents.length)
const scale=vec(66/size.x,38/size.y,128/size.z)
for(const g of root.children){
  g.position.sub(vec(0,bounds.min.y,0)).multiply(scale).multiplyScalar(.001)
  for(const mesh of g.children)mesh.geometry.scale(.001*scale.x,.001*scale.y,.001*scale.z)
}
root.userData={variant:'Model O Classic Wireless · Matte Black',nominalSizeMM:[66,38,128],axes:'X width, Y height, -Z front',apertures:crown.length,baseVents:soleVents.length}
root.updateMatrixWorld(true)
const measured=new T.Box3().setFromObject(root,true).getSize(vec()).multiplyScalar(1000)
assert.ok(measured.distanceTo(vec(66,38,128))<.001)
console.log('Final mm',measured)
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.()}
}
const glb=new Uint8Array(await new GLTFExporter().parseAsync(root,{binary:true,trs:true}))
const report=await validator.validateBytes(glb)
console.log('GLB',glb.length,'bytes.',report.info.totalTriangleCount,'triangles',report.issues.numErrors,'errors',report.issues.numWarnings,'warnings',report.issues.messages.slice(0,3))
assert.equal(report.issues.numErrors,0)
writeFileSync('dist/Model-O-Classic.glb',glb)
