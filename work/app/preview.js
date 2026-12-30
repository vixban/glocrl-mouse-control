import * as T from 'three'
import {makeMouse} from './model.js'

export function preview(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})
  renderer.setClearColor(0,0)
  const scene=new T.Scene(), root=new T.Group(), camera=new T.PerspectiveCamera(24,1,1,1200)
  const {body,lighting}=makeMouse()
  root.add(body);scene.add(root)
  scene.add(new T.HemisphereLight(0xfafbff,0x73757c,1.05))
  for(const [x,y,z,color,intensity] of [[-110,150,-55,0xffffff,2.04],[90,54,-110,0xf2f4ff,2.65],
    [-15,35,120,0xe0e7ff,.56],[-125,-22,35,0xe9edff,.42],[0,-110,0,0xffffff,.75]]){
    const light=new T.DirectionalLight(color,intensity)
    light.position.set(x,y,z);scene.add(light)
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(2.25,window.devicePixelRatio*1.65,1440/Math.max(w,h)))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    dirty=true
  }
  const home={yaw:.64,pitch:.89,zoom:1.025}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let target={...home}, pose={...home}, paused=false
  let start=null, idle=true,dirty=true, clock=0,prev=0,visible=true
  let light={effect:'Off',color:'FF0000',speed:50,brightness:100}
  function reset(){target={...home};idle=true;dirty=true}
  function fit(){target.zoom=Math.max(.65,Math.min(1.42,target.zoom));dirty=true}
  const observer=new ResizeObserver(resize)
  observer.observe(canvas);resize()
  function frame(ms){
    requestAnimationFrame(frame)
    if(!visible||ms-prev<(start?10:31))return
    const dt=Math.min(.05,(ms-prev)/1000);prev=ms
    if(!paused)clock+=dt
    let moving=false
    for(const key of Object.keys(pose)){
      const gap=target[key]-pose[key]
      if(Math.abs(gap)>.0001)moving=true
      pose[key]+=gap*(1-Math.exp(-dt*(start?38:14)))
    }
    const animate=!paused && !['Solid','Off'].includes(light.effect)
    if(!moving&&!dirty&&!animate&&(!idle||paused))return
    if(animate||dirty)lighting(light,clock)
    const sway=idle&&!paused?(reduced?.23:1):0
    root.rotation.set(pose.pitch+.033*sway*Math.sin(clock*.57),pose.yaw+.112*sway*Math.sin(clock*.52),0,'XYZ')
    root.position.y=3*pose.zoom+.84*sway*Math.sin(clock*1.15)
    camera.position.z=411/pose.zoom/Math.min(1,camera.aspect)
    renderer.render(scene,camera)
    dirty=false
  }
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;dirty=true})
  canvas.addEventListener('webglcontextrestored',()=>{dirty=true})
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    start={x:e.clientX,y:e.clientY,yaw:pose.yaw,pitch:pose.pitch}
  })
  canvas.addEventListener('pointermove',e=>{
    if(!start)return
    idle=false
    target.yaw=start.yaw+(e.clientX-start.x)*.012
    target.pitch=start.pitch+(e.clientY-start.y)*.012
    dirty=true
  })
  canvas.addEventListener('lostpointercapture',()=>{start=null})
  canvas.addEventListener('dblclick',reset)
  canvas.addEventListener('wheel',e=>{e.preventDefault();target.zoom*=Math.exp(-e.deltaY*.0012);fit()},{passive:false})
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))return
    idle=false
    e.preventDefault()
    switch(e.key){
      case 'ArrowLeft':target.yaw-=.22;break
      case 'ArrowRight':target.yaw+=.22;break
      case 'ArrowUp':target.pitch-=.22;break
      case 'ArrowDown':target.pitch+=.22;break
      case 'Home':reset();break
      case '-':target.zoom-=.1;break
      default:target.zoom+=.1
    }
    fit()
  })
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  requestAnimationFrame(frame)
  return {reset,setLight(v){light=v;dirty=true},get paused(){return paused},toggle(){paused=!paused;dirty=true},
    ...(__CHECK__?{testPose(yaw,pitch,zoom){idle=false;target=pose={yaw,pitch,zoom};pose={...target};dirty=true}}:{})}
}

// Keep the controls usable on a system where WebGL is disabled.
export function fallback(){
  const page=document.getElementById('fallback')
  page.hidden=false
  document.getElementById('mouse').hidden=true
  document.getElementById('hint').textContent='2D preview · WebGL unavailable'
  for(const id of ['pause','reset'])document.getElementById(id).hidden=true
  page.innerHTML='<svg viewBox="0 0 100 200"><defs><pattern id="mesh" width="12" height="10" patternUnits="userSpaceOnUse"><path d="M1 5 3 1h5l2 4-2 4H3Z" fill="#09090a"/></pattern></defs><path d="M50 2Q4 2 4 27L8 96Q-1 140 5 166Q12 198 50 198T95 166Q101 140 92 96L96 27Q96 2 50 2Z" fill="#292a2d" stroke="#54555a"/><path d="M50 3V91M9 91H91" stroke="#080809" stroke-width="2"/><path d="M9 25 12 94 8 149M91 25 88 94 92 149" stroke="currentColor" stroke-width="2" fill="none"/><rect x="42" y="20" width="16" height="33" rx="6" fill="black" stroke="currentColor" stroke-width="2"/><rect x="15" y="98" width="70" height="92" rx="24" fill="url(#mesh)"/></svg>'
  return {paused:true,setLight(l){
    page.style.color=l.effect==='Off'?'#38383b':(['Solid','Matrix','Breathing'].includes(l.effect)?'#'+l.color:'#4ed7df')
    page.style.filter='brightness('+(l.brightness*.005+.5)+')'
  }}
}
