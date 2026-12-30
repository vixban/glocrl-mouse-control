import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import Delaunator from 'delaunator'

const {PI,sin,cos,min,max,abs,sqrt,pow}=Math
const tau=2*PI
const clamp=(n,lo,hi)=>max(lo,min(n,hi))
const mix=(a,b,t)=>a+(b-a)*t
function ease(a,b,t){const n=clamp((t-a)/(b-a),0,1);return n*n*(3-2*n)}
// Cross sections in millimetres. Negative Z is the USB end.
function contour(points){
  const slopes=points.map(([x,y],i)=>{
    const a=points[max(0,i-1)],b=points[min(i+1,points.length-1)]
    return (b[1]-a[1])/(b[0]-a[0])
  })
  return x=>{
    let i=0
    while(i<points.length-2 && points[i+1][0]<x)i++
    const a=points[i],b=points[i+1],d=b[0]-a[0],t=clamp((x-a[0])/d,0,1)
    return mix(a[1],b[1],t*t*(3-2*t))+d*t*(1-t)*((1-t)*slopes[i]-t*slopes[i+1])
  }
}
const width=contour([[-64,16],[-63.5,23],[-62,27.8],[-59,30.5],[-54,31],[-40,30.3],[-22,29.2],[-6,29],[7,30.4],[24,32.85],[32,33],[40,31.5],[48,28.25],[55,22.5],[60,15.7],[63,8],[63.8,3.5],[64,.04]])
const crown=contour([[-64,15.2],[-61,16.3],[-54,17.9],[-43,21.5],[-26,28],[-8,34.1],[9,37.35],[17,37.8],[28,36.7],[38,33.5],[47,28.6],[55,21.8],[61,13.2],[63,8.4],[63.8,4.5],[64,2.3]])
const edge=contour([[-64,10.5],[-57,11.6],[-42,16],[-27,20.3],[-9,24.2],[2,25],[14,23.2],[26,18.65],[38,11.6],[46,6.5],[54,3.5],[64,2.1]])
function top(x,z){
  const f=1-ease(-36,0,z),u=min(.999999,abs(x)/width(z))
  const exponent=2.1+f*2.7
  const round=pow(max(0,1-pow(u,exponent)),.535)
  const scoop=f*(1.85*Math.exp(-((u-.49)**2)/.052)-.4)
  return edge(z)+1.06+(crown(z)-edge(z)-1.06)*round-scoop
}
const sideX=(z,h)=>width(z)*(.958+.042*h-.036*sin(PI*h)*ease(-61,-19,z)*(1-ease(6,48,z)))
const cut=x=>-6-1.8*(x/30)**2
const vec=(...p)=>new T.Vector3(...p)
const attr=arr=>new T.Float32BufferAttribute(arr,3)
function geom(vertices,indices,normals){
  const g=new T.BufferGeometry()
  g.setAttribute('position',attr(vertices))
  g.setIndex(indices)
  if(normals)g.setAttribute('normal',attr(normals))
  else g.computeVertexNormals()
  return g
}

export function makeMouse(){
  const body=new T.Group()
  const lamps=[]
  function plastic(color,shine=22,specular=0x191a1c){
    const mat=new T.MeshPhongMaterial({color,specular,shininess:shine,side:T.DoubleSide})
    // A restrained rim from the studio lights and the fine texture of the coating.
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'float edgeGlow = pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.0);'+
        'outgoingLight += vec3(.057,.061,.070)*edgeGlow;'+
        'float grit = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));'+
        'outgoingLight *= .948 + .106*grit;\n#include <opaque_fragment>')
    }
    return mat
  }
  const shell=plastic(0x2c2d30,27,0x343538),flank=plastic(0x202124,31,0x191a1e)
  const base=plastic(0x101114,30,0x0e0e0f),button=plastic(0x111215,65,0x3a3a3d)
  const inside=new T.MeshBasicMaterial({color:0x060608,side:T.DoubleSide})
  const bore=plastic(0x101113,16,0x050505)
  const rim=plastic(0x242529,42,0x222325)
  const graphite=plastic(0x17181b,22,0x15151a)
  const pads=plastic(0xcacdd1,37)
  const lightMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  function part(geo,mat,x=0,y=0,z=0){
    const mesh=new T.Mesh(geo,mat)
    mesh.position.set(x,y,z)
    body.add(mesh)
    return mesh
  }
  function box(x,y,z,w,h,d,r,mat){
    return part(new RoundedBoxGeometry(w,h,d,3,r),mat,x,y,z)
  }
  function skin(n,m,point,mat){
    const vertices=[],tri=[]
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      vertices.push(...point(i/n,j/m))
      const k=j*(n+1)+i
      if(i&&j)tri.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
    }
    return part(geom(vertices,tri),mat)
  }
  function led(mesh,location,glow=false){
    const g=mesh.geometry, p=g.getAttribute('position'), colors=new Float32Array(p.count*3)
    const rgb=new T.BufferAttribute(colors,3)
    g.setAttribute('color',rgb)
    const samples=new Uint16Array(p.count),gain=new Float32Array(p.count)
    for(let i=0;i<p.count;i++){
      const a=location(p.getZ(i),i)
      samples[i]=Math.round(clamp(glow?a[0]:a,0,1)*124)
      gain[i]=glow?.27*pow(1-a[1]/7,3):1
    }
    lamps.push({rgb,samples,gain,glow})
  }
  // The honeycomb is triangulated on a flat sheet, then draped over the palm curve.
  function plate(upper){
    const zAt=s=>upper && s>34?34+30*sin((s-34)/30):s
    const begin=upper?-6:-64, end=upper?34+PI*15:64
    const extent=s=>width(zAt(s))*(upper?1:.95)
    function pos(x,s){
      const z=zAt(s)+(upper?(cut(x)+6)*(1-ease(-6,8,s)):0)
      return [x,upper?top(x,z):.65,z]
    }
    function normal(x,s){
      if(!upper)return vec(0,-1,0)
      const u=vec(...pos(x+.025,s)).sub(vec(...pos(x-.025,s)))
      const v=vec(...pos(x,s+.025)).sub(vec(...pos(x,s-.025)))
      return v.cross(u).normalize()
    }
    const holes=[],points=[],owner=[],frames=[]
    const spacing=5.03,dx=spacing*Math.sqrt(3)/2,r=2.38
    for(let col=-6;col<=6;col++){
      const x=col*dx
      for(let j=0;j<26;j++){
        const s=(upper?1.35:-56)+j*spacing+(abs(col)%2)*spacing/2
        if(upper ? s>71||abs(x)>22.2||s<1.7&&abs(x)>15 : s>58||abs(s)<18||abs(x)>23||abs(s)>37&&abs(x)>8.8||s>46&&abs(x)>6)continue
        if(abs(x)+3.8>min(extent(s-2.3),extent(s+2.3)))continue
        const path=[]
        for(let k=0;k<6;k++)for(const t of [-.105,.105]){
          const a=k*PI/3, b=a+Math.sign(t)*PI/3
          const v=[x+r*mix(cos(a),cos(b),abs(t)),s+r*mix(sin(a),sin(b),abs(t))]
          points.push(v);path.push(v);owner.push(holes.length)
        }
        holes.push({x,s,path})
      }
    }
    function add(x,s){points.push([x,s]);owner.push(-1)}
    for(let i=0;i<=120;i++){
      const s=mix(begin,end,i/120),w=extent(s)
      for(const sign of [-1,1]){
        add(w*sign,s)
        if(w>3)add((w-.44)*sign,s)
      }
      if(i===0||i===120){for(let j=1;j<56;j++)add(mix(-w,w,j/56),s)}
    }
    for(let s=begin+.8;s<end-.1;s+=1.25){
      const w=extent(s)
      for(let x=-w+1;x<w-.6;x+=1.28){
        if(!holes.some(h=>abs(x-h.x)<2.68 && abs(s-h.s)<2.55))add(x,s)
      }
    }
    const faces=Delaunator.from(points).triangles,tri=[]
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i],b=faces[i+1],c=faces[i+2],id=owner[a]
      if(id>=0 && id===owner[b] && id===owner[c])continue
      const x=(points[a][0]+points[b][0]+points[c][0])/3,s=(points[a][1]+points[b][1]+points[c][1])/3
      if(abs(x)>extent(s)+.009)continue
      if(upper)tri.push(a,b,c)
      else tri.push(a,c,b)
    }
    const verts=[], normals=[]
    for(const v of points){verts.push(...pos(...v));normals.push(...normal(...v).toArray())}
    part(geom(verts,tri,normals),upper?shell:base)
    for(const hole of holes){
      const {x,s,path}=hole
      frames.push(path.map(([px,ps])=>{
        const n=normal(px,ps)
        const q=vec(...pos(mix(x,px,.938),mix(s,ps,.938)))
        return [pos(px,ps),q.clone().addScaledVector(n,-.13).toArray(),q.addScaledVector(n,-1.4).toArray()]
      }))
    }
    for(let layer=0;layer<2;layer++){
      const v=[],f=[]
      for(const frame of frames){
        const start=v.length/3
        for(const [k,p] of frame.entries()){
          const a=start+k*2,b=start+(k+1)%frame.length*2
          v.push(...p[layer],...p[layer+1]);f.push(a,b,b+1,a,b+1,a+1)
        }
      }
      part(geom(v,f),layer?bore:rim)
    }
  }
  plate(true);plate(false)
  // Button seam, central recess and individual click panels.
  skin(54,52,(u,v)=>{
    const z=mix(-64,-4,v),x=(2*u-1)*width(z)
    return [x,top(x,z)-1.18,z]
  },inside)
  for(const sign of [-1,1]){
    const inner=z=>.38+5.02*ease(-54,-51,z)*(1-ease(-29,-26,z))+1.88*ease(-29,-26,z)*(1-ease(-17,-15,z))
    function mainKey(u,v){
      const z=mix(-63.85,-6.47-1.77*u*u,v)
      const x=mix(inner(z),width(z),u)
      const bevel=.33*(1-ease(0,.023,u))+.27*ease(.98,1,u)+.38*(1-ease(0,.012,v))+.31*ease(.99,1,v)
      return [sign*x,top(x,z)-bevel,z]
    }
    skin(46,106,mainKey,shell)
    for(const a of [0,1]){
      skin(106,1,(v,u)=>{const [x,y,z]=mainKey(a,v);return [x,y-1.55*u,z]},flank)
      skin(46,1,(u,v)=>{const [x,y,z]=mainKey(u,a);return [x,y-1.55*v,z]},flank)
    }
    // Lower chassis, sculpted waist and side diffuser.
    skin(150,16,(u,h)=>{
      const z=mix(-64,64,u)
      return [sign*sideX(z,h),mix(1.2,edge(z)+.2,h),z]
    },flank)
    skin(180,4,(u,t)=>{
      const z=mix(-64,64,u)
      return [sign*width(z)*(.95+.008*t),.65+.6*t,z]
    },base)
    skin(180,4,(u,t)=>{
      const z=mix(-64,64,u)
      return [sign*width(z),edge(z)-.7+1.81*t,z]
    },base)
    const rail=(u,t)=>{
      const z=mix(-57,48,u), taper=min(ease(0,.046,u),1-ease(.955,1,u))
      return [sign*(width(z)+.055+.30*sin(PI*t)*taper),edge(z)+.23+1.87*(t-.5)*taper,z]
    }
    led(skin(124,6,rail,lightMaterial),z=>(z+57)/105)
    for(const side of [-1,1]){
      const glow=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
      led(skin(124,7,(u,t)=>{
        const [x,y,z]=rail(u,side<0?0:1)
        return [x+sign*(.11-.85*t*t),y+side*t*4.2*min(ease(0,.05,u),1-ease(.95,1,u)),z]
      },glow),(z,i)=>[(z+57)/105,i/125|0],true)
    }
    const reflection=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,opacity:.57})
    led(skin(54,2,(u,v)=>{
      const z=mix(-2,43,u),x=width(z)-6.8+1.9*v
      return [sign*x,top(x,z)-6.1,z]
    },reflection),z=>(z+57)/105)
  }
  // Nose and charging port.
  skin(60,8,(u,v)=>{const x=(2*u-1)*width(-64);return [x,mix(.65,top(x,-64)-1,v),-64]},base)
  box(0,6.4,-64.02,11,4.65,.54,1.8,inside)
  box(0,6.4,-64.31,7.7,1,.3,.4,graphite)
  for(const z of [-21,-5]){
    const slope=(edge(z+1)-edge(z-1))/2
    for(const [w,mat,push] of [[4.9,inside,.12],[3.75,button,1.08]]){
      const key=box(-sideX(z,.79)-push,edge(z)-3.91,z,2.2,w,mat===inside?15.8:14.7,1.05,mat)
      key.rotation.x=-Math.atan(slope)
      key.rotation.y=-Math.atan((width(z+1)-width(z-1))/2)
    }
  }
  const wheelZ=-40.5, wheelY=crown(wheelZ)-2.1
  function tire(x,r,mat,tread=false){
    return skin(192,16,(u,v)=>{
      const a=tau*u,f=2*v-1
      const rr=r-(tread?.58*pow(f,4)+.38*pow(.5+.5*cos(a*24+f*.6),3):0)
      return [x+f*(tread?3.58:.6),wheelY+cos(a)*rr,wheelZ+sin(a)*rr]
    },mat)
  }
  tire(0,10.4,graphite,true)
  for(const side of [-1,1]){
    led(tire(4.09*side,9.94,lightMaterial),()=>.10)
    const cap=part(new T.CylinderGeometry(9.8,9.8,.46,64),base,4.67*side,wheelY,wheelZ)
    cap.rotation.z=PI/2
  }
  const dpiKey=box(0,crown(-22)+.2,-22,3.65,2.55,9.4,1.1,button)
  dpiKey.rotation.x=-.35
  // Visible interior, base feet, optical aperture and power switch.
  box(0,8,12,31,4,49,2,inside)
  box(0,14,20,25,9,38,2.3,graphite)
  box(0,7,-35,39,7,29,3,inside)
  for(const s of [-1,1]){
    box(16*s,9,19,2,6,38,1,bore)
    for(const front of [true,false]){
      // Follow the curve of the base and give each glide a black mounting recess.
      const path=new T.Shape()
      if(front){
        path.moveTo(10,-58.5)
        path.lineTo(23.8,-58.5);path.quadraticCurveTo(27.2,-58,26.9,-54.5)
        path.lineTo(26,-45.7);path.quadraticCurveTo(25.9,-44,24,-44)
        path.lineTo(14,-44);path.quadraticCurveTo(12.8,-44,12.3,-45.5)
        path.lineTo(9,-57);path.quadraticCurveTo(8.8,-58.5,10,-58.5)
      }else{
        path.moveTo(7,58.9);path.quadraticCurveTo(20,55.5,26.2,43)
        path.quadraticCurveTo(26.8,41.5,25.1,41.5);path.lineTo(16.6,41.5)
        path.quadraticCurveTo(15.7,41.5,15,42.2);path.lineTo(7.3,48)
        path.quadraticCurveTo(6,49,6,51);path.lineTo(6,58)
        path.quadraticCurveTo(6,59,7,58.9)
      }
      for(const [color,offset,y] of [[inside,.63,.54],[pads,.05,.48]]){
        const geometry=new T.ExtrudeGeometry(path,{depth:.22,bevelThickness:.13,bevelSize:offset,bevelSegments:2})
        geometry.rotateX(PI/2)
        part(geometry,color,0,y,0).scale.x=s
      }
    }
  }
  box(0,.5,0,39,.35,30,.17,graphite)
  for(const [radius,mat,h] of [[7.5,base,.28],[6.5,button,.2],[5.1,inside,.15],[2.6,flank,.05]]){
    part(new T.CylinderGeometry(radius,radius,.15,48),mat,0,h,0)
  }
  box(14,.26,0,4.8,.5,11,.2,inside)
  box(14,.07,-2,3.6,.62,5.3,.3,graphite)
  body.position.set(0,-17,0)

  const lit=new T.Color(),dim=new T.Color(0x39393d),chosen=new T.Color()
  const colors=new Float32Array(125*3),glows=new Float32Array(125*3)
  const hue=h=>lit.setHSL((h%1+1)%1,.99,.589,T.SRGBColorSpace)
  function lighting(l,t){
    const phase=t*(.065+l.speed*.0038)
    chosen.set('#'+l.color)
    for(let i=0;i<=124;i++){
        const x=i/124
        let a=l.brightness/100
        switch(l.effect){
          case 'Glorious':hue(.06+phase*.67-x*.91);break
          case 'Wave':hue(.46+phase-x*.55);a*=.42+.58*(.5+.5*cos(tau*(x-phase)));break
          case 'Rainbow':hue(phase);break
          case 'Heartbeat':hue(phase*.32);a*=.15+.85*pow(.5+.5*cos(tau*phase*4),5)*(.64+.36*cos(tau*phase*2));break
          case 'Digital':hue(Math.floor(x*10-phase*5)*.13);a*=.18+.82*pow(.5+.5*cos(tau*(x*4-phase*2)),2);break
          case 'Matrix':lit.copy(chosen);a*=.09+.91*pow(.5+.5*cos(tau*(x*2-phase*2)),2.3);break
          case 'Breathing':lit.copy(chosen);a*=.08+.92*(.5-.5*cos(tau*phase));break
          case 'Solid':lit.copy(chosen);break
          default:a=0
        }
        glows[i*3]=lit.r*a;glows[i*3+1]=lit.g*a;glows[i*3+2]=lit.b*a
        lit.lerp(dim,1-a).toArray(colors,i*3)
    }
    for(const {rgb,samples,gain,glow} of lamps){
      const c=glow?glows:colors
      for(let i=0;i<samples.length;i++){
        const j=samples[i]*3,k=gain[i]
        rgb.setXYZ(i,c[j]*k,c[j+1]*k,c[j+2]*k)
      }
      rgb.needsUpdate=true
    }
  }
  return {body,lighting}
}
