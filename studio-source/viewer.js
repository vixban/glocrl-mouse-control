import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {parseStatus} from './device-status.mjs'

const $=id=>document.getElementById(id)
const all=q=>[...document.querySelectorAll(q)]
const stage=$('stage'),canvas=$('scene'),message=$('message')
if(window.chrome?.webview)$('connection-help').hidden=true
const tabs=all('[role="tab"]')
function selectTab(tab){
  for(const button of tabs){
    const selected=button===tab
    button.setAttribute('aria-selected',selected)
    button.tabIndex=selected?0:-1
    $(button.getAttribute('aria-controls')).hidden=!selected
  }
}
for(const tab of tabs){
  tab.onclick=()=>selectTab(tab)
  tab.onkeydown=event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
    event.preventDefault()
    const i=tabs.indexOf(tab),next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(i+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length
    selectTab(tabs[next]);tabs[next].focus()
  }
}
const theme=$('theme')
let savedTheme
try{savedTheme=localStorage.getItem('model-o-theme')}catch{}
if([...theme.options].some(option=>option.value===savedTheme))theme.value=savedTheme
function setTheme(){
  document.documentElement.dataset.theme=theme.value
  document.querySelector('meta[name="theme-color"]').content=theme.value==='light'?'#ffffff':theme.value==='matte'?'#090a0c':'#000000'
  try{localStorage.setItem('model-o-theme',theme.value)}catch{}
}
theme.onchange=setTheme
setTheme()
const data=Uint8Array.from(atob($('asset').textContent),c=>c.charCodeAt(0))
$('asset').remove()
$('download').href=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}))
const clamp=T.MathUtils.clamp,rad=T.MathUtils.degToRad, PI=Math.PI
const reduced=window.matchMedia('(prefers-reduced-motion:reduce)').matches
let savedFloat
try{savedFloat=localStorage.getItem('model-o-float')}catch{}
const state={enabled:true,mode:'glorious',color:'#705bff',speed:50,level:.5,spread:0,floating:!reduced&&savedFloat==='true'}
const uniforms={time:{value:0},power:{value:.5},effect:{value:0},tint:{value:new T.Color(state.color)},apart:{value:0},hover:{value:0}}
$('floatToggle').setAttribute('aria-checked',state.floating)
$('floatToggle').onclick=()=>{
  state.floating=!state.floating
  if(!state.floating)inertia.az=inertia.el=0
  $('floatToggle').setAttribute('aria-checked',state.floating)
  try{localStorage.setItem('model-o-float',state.floating)}catch{}
}
const updateSlider=(el,target,format)=>{
  function sync(){el.style.setProperty('--fill',(+el.value-el.min)/(el.max-el.min)*100+'%');target.value=format(+el.value);el.setAttribute('aria-valuetext',target.value)}
  el.oninput=sync;sync()
}
updateSlider($('brightness'),$('level'),v=>{state.level=v/100;return v+'%'})
updateSlider($('speed'),$('rate'),v=>{state.speed=v;return v+'%'})
updateSlider($('explode'),$('spread'),v=>{state.spread=v/100;return v+'%'})
$('resetLayers').onclick=()=>{$('explode').value='0';$('explode').oninput()}
function choose(c) {
  state.color=c;uniforms.tint.value.set(c)
  document.body.style.setProperty('--chosen',c)
  $('custom').value=c
  const choices=all('#colors button')
  choices.forEach(b=>b.setAttribute('aria-pressed',b.dataset.color===c))
  $('picker').classList.toggle('active',!choices.some(b=>b.dataset.color===c))
}
for(const [name,color] of Object.entries({Red:'#ff2555',Orange:'#ff8425',Green:'#00ef94',Cyan:'#00d3ff',Violet:'#705bff',Pink:'#ff41cd'})){
  const b=document.createElement('button')
  b.type='button';b.title=name;b.setAttribute('aria-label',name);b.dataset.color=color
  b.style.setProperty('--sw',color);b.onclick=()=>choose(color);$('colors').insertBefore(b,$('picker'))
}
$('custom').oninput=e=>choose(e.target.value)
choose(state.color)
const fxs=all('[data-fx]')
function setEffect(effect){
  const index=fxs.findIndex(button=>button.dataset.fx===effect)
  if(index<0)return
  state.mode=effect;state.enabled=effect!=='off';uniforms.effect.value=index
  $('colorBlock').hidden=!['breathing','matrix','solid'].includes(effect)
  $('brightnessBlock').hidden=effect==='off'
  $('motion').hidden=['solid','off'].includes(effect)
  fxs.forEach(button=>button.setAttribute('aria-pressed',button.dataset.fx===effect))
}
fxs.forEach(button=>button.onclick=()=>setEffect(button.dataset.fx))
setEffect('glorious')
const deviceButtons=all('#panel .apply')
const deviceFields={dpi:$('deviceDpi'),debounce:$('deviceDebounce'),polling:$('devicePolling'),liftOff:$('deviceLiftOff'),profile:$('deviceProfile'),stage:$('deviceStage'),sleep:$('deviceSleep')}
let deviceConnected=false,deviceBusy=false
let deviceProfile=1
function deviceAvailability(){
  deviceButtons.forEach(button=>button.disabled=!deviceConnected||deviceBusy)
  $('refreshDevice').disabled=deviceBusy
}
function showDevice(status,fields=false){
  deviceConnected=true
  deviceProfile=status.profile
  $('device-status').textContent=`${status.model} · ${status.connection} · Profile ${status.profile} · ${status.dpi} DPI`
  if(fields){
    deviceFields.dpi.value=status.dpi
    deviceFields.debounce.value=status.debounce
    deviceFields.polling.value=status.polling
    deviceFields.liftOff.value=status.liftOff===1?'low':'high'
    deviceFields.profile.value=status.profile
    deviceFields.stage.value=status.stage
    deviceFields.sleep.value=status.sleep||'never'
    $('stage-values').textContent=`Profile ${status.profile} stages: ${status.stages.map((dpi,i)=>`${i+1}: ${dpi} DPI`).join(' · ')}`
    setEffect(status.lighting?.effect?.toLowerCase()||'glorious')
    if(status.lighting?.color)choose('#'+status.lighting.color)
    if(status.lighting?.speed){$('speed').value=status.lighting.speed;$('speed').oninput()}
    if(status.lighting?.effect?.toLowerCase()!=='off'&&status.lighting?.brightness!=null){$('brightness').value=status.lighting.brightness;$('brightness').oninput()}
  }
  deviceAvailability()
}
async function deviceRequest(path,body){
  if(window.chrome?.webview){
    let cmd='status'
    if(body){
      switch(body.setting){
        case 'dpi':cmd=`--profile ${deviceProfile} dpi ${body.value}`;break
        case 'debounce':cmd=`--profile ${deviceProfile} debounce ${body.value}`;break
        case 'polling':cmd=`poll ${body.value}`;break
        case 'liftOff':cmd=`lod ${body.value}`;break
        case 'profile':cmd=`profile ${body.value}`;break
        case 'stage':cmd=`--profile ${deviceProfile} stage ${body.value}`;break
        case 'sleep':cmd=`sleep ${body.value}`;break
        case 'lighting':{
          const color=body.color.slice(1)
          const brightness=` --brightness ${body.brightness}`
          const speed=` --speed ${Math.max(5,body.speed)}`
          cmd=body.effect==='off'?'lighting off':`lighting ${body.effect}${['breathing','matrix','solid'].includes(body.effect)?` --color ${color}`:''}${body.effect==='solid'?'':speed}${brightness}`
          break
        }
      }
    }
    return new Promise((resolve,reject)=>{
      const handler=event=>{
        window.chrome.webview.removeEventListener('message',handler)
        const response=String(event.data),split=response.indexOf('\n'),kind=response.slice(0,split),value=response.slice(split+1)
        if(kind==='status'||kind==='applied'){
          try{resolve(parseStatus(value))}catch(error){reject(error)}
        }else reject(new Error(value||'Mouse command failed'))
      }
      window.chrome.webview.addEventListener('message',handler)
      window.chrome.webview.postMessage(cmd)
    })
  }
  const response=await fetch('http://127.0.0.1:8715/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined)
  const result=await response.json()
  if(!response.ok)throw new Error(result.error||'Mouse command failed')
  return result
}
async function refreshDevice(){
  deviceBusy=true;deviceAvailability()
  $('device-feedback').textContent=''
  try{showDevice(await deviceRequest('status'),true)}
  catch(error){deviceConnected=false;$('device-status').textContent='Mouse controls unavailable. Start the local device bridge, then refresh.';$('device-feedback').textContent=error.message}
  finally{deviceBusy=false;deviceAvailability()}
}
$('refreshDevice').onclick=refreshDevice
for(const button of all('[data-setting]'))button.onclick=async()=>{
  const setting=button.dataset.setting,field=deviceFields[setting]
  if(!field.checkValidity()){$('device-feedback').textContent='Enter a valid '+setting+' value.';field.focus();return}
  const value=['liftOff','sleep'].includes(setting)&&field.value==='never'?'never':setting==='liftOff'?field.value:Number(field.value)
  deviceBusy=true;deviceAvailability();$('device-feedback').textContent='Applying…'
  try{const status=await deviceRequest('apply',{setting,value,profile:deviceProfile});showDevice(status,true);$('device-feedback').textContent=`Applied ${setting} and refreshed mouse status.`}
  catch(error){$('device-feedback').textContent=error.message}
  finally{deviceBusy=false;deviceAvailability()}
}
$('applyLighting').onclick=async()=>{
  const effect=state.mode
  deviceBusy=true;deviceAvailability();$('device-feedback').textContent='Applying lighting…'
  try{
    const status=await deviceRequest('apply',{setting:'lighting',effect,color:state.color,speed:state.speed,brightness:Math.round(state.level*100)})
    showDevice(status,true);$('device-feedback').textContent=`Applied; gdpi reports: ${status.lighting?.effect||'unknown'} lighting, ${status.lighting?.brightness??'?'}% brightness.`
  }catch(error){$('device-feedback').textContent=error.message}
  finally{deviceBusy=false;deviceAvailability()}
}
refreshDevice()
$('fullscreen').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
if(!document.fullscreenEnabled)$('fullscreen').hidden=true
document.addEventListener('fullscreenchange',()=>{
  const label=document.fullscreenElement?'Exit full screen':'Full screen'
  $('fullscreen').title=label;$('fullscreen').setAttribute('aria-label',label)
})

const lighting=String.raw`
varying vec3 pMM;
uniform float time, power, effect, apart;
uniform vec3 tint;
vec3 rgbLight(float along) {
  float wave=.505+along*.0096-time*.079;
  if(effect>7.5)return vec3(0.);
  if(effect>.5 && effect<1.5)wave=.505+along*.016-time*.14;
  if(effect>1.5 && effect<2.5)wave=.505-time*.11;
  if(effect>3.5 && effect<4.5)wave=floor(along*.14-time*1.4)*.21;
  vec3 hue=clamp(abs(mod(6.0*wave+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
  vec3 col=effect<2.5 || (effect>3.5 && effect<4.5)?pow(hue,vec3(1.8)):tint;
  float intensity=1.;
  if(effect>2.5 && effect<3.5){
    col=vec3(1.,.13,.22);
    intensity=.10+.75*pow(max(0.,sin(time*5.0)),14.)+.45*pow(max(0.,sin(time*5.0-1.0)),18.);
  }
  if(effect>4.5 && effect<5.5)intensity=.08+.92*pow(.5+.5*cos(time*2.6),1.4);
  if(effect>5.5 && effect<6.5)intensity=.08+.92*step(.68,fract(along*.22-time*.8));
  return power*intensity*col;
}
float grain(vec3 v){
  v=fract(v*.1031);
  v+=dot(v,v.yxz+33.33);
  return fract((v.x+v.y)*v.z);
}
`
function shader(m,inside) {
  const led=m.name.startsWith('LED_'),tread=m.name==='Rubber',plastic=['MatteBlack','GripBlack','Edge'].includes(m.name)
  const wheel=m.name==='LED_Wheel'
  m.onBeforeCompile=prog=>{
    Object.assign(prog.uniforms,uniforms)
    prog.vertexShader='varying vec3 pMM;\nuniform float hover;\n'+prog.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\npMM=(modelMatrix*vec4(transformed,1.)).xyz;pMM.y-=hover;')
    prog.fragmentShader=lighting+prog.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 q=pMM;
      float z=q.z+64.;
      float x=abs(q.x);
      vec3 strip=rgbLight(z-18.);
      vec3 hub=rgbLight(0.);
      ${led?`
        vec3 ledColor=${wheel?'hub':'strip'};
        outgoingLight=vec3(.19,.235,.31)*(1.-power)+ledColor*1.52+vec3(.019)*max(max(ledColor.r,ledColor.g),ledColor.b);
      `:`
        float hy=25.42-(z<66.?.0050:.0108)*pow(abs(z-66.),2.);
        float hx=29.5+1.2*(1.-smoothstep(23.,58.,z))+3.4*smoothstep(67.,94.,z)-1.64*smoothstep(52.,79.,z)*(1.-smoothstep(87.,114.,z));
        float dist=length(vec2(q.y-hy,(x-hx)*.88));
        float extent=smoothstep(15.,21.,z)*(1.-smoothstep(96.,104.,z));
        float nearWheel=length(vec2(max(0.,abs(z-24.55)-6.),x-4.));
        float nearRing=exp(-nearWheel*1.12)*smoothstep(18.,25.,q.y);
        float rail=extent*(.16*exp(-dist*.85)+.026*exp(-dist*.30));
        float spill=exp(-abs(23.-x)*.12-abs(q.y-17.)*.125)*smoothstep(48.,75.,z)*(1.-smoothstep(94.,110.,z));
        outgoingLight*=${inside?'mix(.09,1.,apart)':m.name==='Recess'?'.13':m.name==='Edge'?'.60':m.name==='MatteBlack'?'.84':m.name==='GripBlack'?'.78':m.name==='Rubber'?'.50':'1.'};
        if(!gl_FrontFacing && q.y<26. && q.y>0.75 && x<28. && z>59.)outgoingLight*=mix(.14,1.,apart);
        outgoingLight+=(rail*strip+nearRing*.033*hub+spill*.068*strip)*(1.-apart*.85);
        ${m.name==='Recess'&&!inside?`
          // Light caught by the inside walls of the last vents beside each guide.
          float bounce=exp(-.85*abs(x-22.5)-.13*abs(z-98.))*smoothstep(14.,19.,q.y);
          outgoingLight+=strip*bounce*.84*(1.-smoothstep(0.,.28,apart));
        `:''}
        ${plastic?`outgoingLight+=vec3(.0053,.0054,.0059)*(.64+.36*normal.y)+vec3(.068,.078,.10)*pow(1.-abs(normal.z),3.1);`:''}
        ${plastic||tread?`outgoingLight*=.85+.30*grain(floor(pMM*16.1));`:''}
      `}
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>m.name+inside
}

// A soft footprint fades out as the camera crosses the desk.
function contact(scene) {
  const tex=document.createElement('canvas')
  tex.width=512;tex.height=768
  const c=tex.getContext('2d')
  c.scale(4,4);c.translate(64,96)
  for(const [blur,x,z,alpha] of [[58,5,7,.51],[27,1.6,2.8,.65],[9,0,.5,.73]]){
    c.save();c.translate(x,z)
    c.filter='blur('+blur+'px)';c.fillStyle='rgba(0,0,0,'+alpha+')'
    c.beginPath();c.moveTo(0,-59);c.bezierCurveTo(36,-59,26,-50,26,2)
    c.bezierCurveTo(26,19,40,59,0,59);c.bezierCurveTo(-40,59,-26,19,-26,2)
    c.bezierCurveTo(-26,-50,-36,-59,0,-59);c.fill();c.restore()
  }
  const t=new T.CanvasTexture(tex)
  const mesh=new T.Mesh(new T.PlaneGeometry(128,192),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false}))
  mesh.rotation.x=-PI/2;mesh.position.y=-.05;scene.add(mesh)
  return mesh
}
const views={ '3D':[-43,43],Top:[0,90],Left:[-90,0],Right:[90,0],Front:[180,2],Rear:[0,7.5],Base:[180,-90]}
const linkedView=()=>Object.keys(views).find(name=>'#'+name.toLowerCase()===location.hash.toLowerCase())||'3D'
let [az,el]=views[linkedView()].map(rad),zoom=1,goal={az,el,zoom}
const inertia={az:0,el:0,time:0}
const cameras=all('[data-view]')
function active(view){
  cameras.forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view))
}
function snap(name){
  const [a,e]=views[name].map(rad)
  inertia.az=0;inertia.el=0
  goal.az=az+Math.atan2(Math.sin(a-az),Math.cos(a-az));goal.el=e;goal.zoom=1;active(name)
}
for(const b of cameras)b.onclick=()=>snap(b.dataset.view)
active(linkedView())
window.addEventListener('hashchange',()=>snap(linkedView()))
function magnify(f){goal.zoom=clamp(goal.zoom*f,.6,3.6)}
$('in').onclick=()=>magnify(1.19);$('out').onclick=()=>magnify(1/1.19)
$('reset').onclick=()=>snap('3D')
function rotate(dx,dy){
  goal.az-=dx;goal.el=clamp(goal.el+dy,-PI/2,PI/2);active('')
}
const pointers=new Map()
const distance=()=>{let [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
  if(e.button!==0)return
  inertia.az=0;inertia.el=0
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
}
canvas.onlostpointercapture=e=>{
  pointers.delete(e.pointerId)
  if(pointers.size||performance.now()-inertia.time>100)inertia.az=inertia.el=0
}
canvas.onpointermove=e=>{
  const old=pointers.get(e.pointerId)
  if(!old)return
  const pinch=pointers.size===2&&distance()
  pointers.set(e.pointerId,e)
  if(pinch){inertia.az=inertia.el=0;magnify(distance()/pinch)}
  else{
    const dx=e.x-old.x,dy=e.y-old.y,seconds=clamp((e.timeStamp-old.timeStamp)/1000,.008,.05)
    rotate(dx*.009,dy*.009)
    if(state.floating&&!reduced){
      inertia.az=clamp(-dx*.009/seconds,-2.2,2.2)
      inertia.el=clamp(dy*.009/seconds,-2.2,2.2)
      inertia.time=performance.now()
    }
  }
}
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-.0016*clamp(e.deltaY,-240,240)))}
canvas.ondblclick=()=>snap('3D')
canvas.onkeydown=e=>{
  const keys={ArrowLeft:()=>rotate(-.15,0),ArrowRight:()=>rotate(.15,0),ArrowUp:()=>rotate(0,.15),ArrowDown:()=>rotate(0,-.15),'+':()=>magnify(1.2),'=':()=>magnify(1.2),'-':()=>magnify(1/1.2),Home:()=>snap('3D')}
  if(keys[e.key]){e.preventDefault();keys[e.key]()}
}
async function start(){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.0
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(23)
  const {scene:object}=await new GLTFLoader().parseAsync(data.buffer,'')
  object.scale.setScalar(1000);scene.add(object)
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
  scene.environment=pmrem.fromScene(room,.027).texture
  room.dispose();pmrem.dispose();scene.environmentIntensity=.75
  const key=(x,y,z,c,power)=>{
    const light=new T.DirectionalLight(c,power)
    light.position.set(x,y,z);scene.add(light)
  }
  key(-45,116,-60,0xfffaff,2.08)
  key(57,62,92,0xdee7ff,2.08)
  key(-75,39,77,0xeff5ff,.83)
  key(32,20,-98,0xd7e3ff,1.37)
  key(14,-92,-27,0xf7f9ff,1.34)
  const shadow=contact(scene)
  // The desk directly under the sole receives very little light.
  const footprint=new T.Shape()
  footprint.moveTo(0,56);footprint.bezierCurveTo(33,56,25,45,25,0)
  footprint.bezierCurveTo(25,-19,40,-59,0,-59);footprint.bezierCurveTo(-40,-59,-25,-19,-25,0)
  footprint.bezierCurveTo(-25,45,-33,56,0,56)
  const patch=new T.Mesh(new T.ShapeGeometry(footprint),new T.MeshBasicMaterial({color:0x08090d,transparent:true,depthWrite:false}))
  patch.rotation.x=-PI/2;patch.position.set(0,-.01,0);scene.add(patch)
  object.traverse(o=>{
    if(!o.isMesh)return
    const interior=o.parent.name==='Interior'
    if(interior)o.material=o.material.clone()
    shader(o.material,interior)
  })
  const moves={Palm:[0,49,5],ClickLeft:[-4,47,-5],ClickRight:[4,47,-5],ScrollWheel:[0,23,0],DPI:[0,34,0],Forward:[-18,1,-4],Back:[-18,1,4],Chassis:[0,0,0],Interior:[0,11,0],Sole:[0,-24,0]}
  const parts=Object.entries(moves).map(([name,delta])=>{
    const g=object.getObjectByName(name)
    return [g,g.position.clone(),new T.Vector3(...delta).multiplyScalar(.001)]
  })
  let w,h,dirty=true
  function resize(){
    dirty=true;w=stage.clientWidth;h=stage.clientHeight
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1,2200/Math.max(w,h)))
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
  }
  new ResizeObserver(resize).observe(stage);resize()
  let last=0,open=0,phase=0,floatMix=0,floatPhase=0
  for(const type of ['input','click','fullscreenchange','visibilitychange','scroll'])document.addEventListener(type,()=>{dirty=true})
  const target=new T.Vector3()
  function draw(now){
    if(dialog.open)return
    const dt=Math.min((now-last)*.001,.06)
    if(dt<.016&&last)return
    last=now
    if(!pointers.size&&(Math.abs(inertia.az)+Math.abs(inertia.el))>.001){
      goal.az+=inertia.az*dt
      goal.el=clamp(goal.el+inertia.el*dt,-PI/2,PI/2)
      const drag=Math.exp(-dt*4.5)
      inertia.az*=drag;inertia.el*=drag
    }
    const moving=Math.abs(goal.az-az)+Math.abs(goal.el-el)+Math.abs(goal.zoom-zoom)+Math.abs(state.spread-open)>.00001
    const animating=!reduced&&state.enabled&&state.level>0&&state.mode!=='solid'&&state.speed>0
    if(!dirty&&!animating&&!moving&&!state.floating&&floatMix===0)return
    dirty=false
    const t=reduced?1:1-Math.exp(-dt*15)
    az+=(goal.az-az)*t;el+=(goal.el-el)*t;zoom+=(goal.zoom-zoom)*t
    open+=(state.spread-open)*t
    if(animating)phase+=dt*state.speed/50
    floatMix+=(Number(state.floating)-floatMix)*(1-Math.exp(-dt*3.4))
    if(!state.floating&&floatMix<.0005)floatMix=0
    if(state.floating)floatPhase+=dt
    const hover=floatMix*(7+2.3*Math.sin(floatPhase*1.25))
    object.position.y=hover
    uniforms.hover.value=hover
    uniforms.time.value=phase;uniforms.power.value=state.enabled?state.level:0;uniforms.apart.value=open
    for(const [g,start,delta] of parts)g.position.copy(start).addScaledVector(delta,open)
    const small=window.innerWidth<=900
    const overhead=Math.abs(Math.sin(el))
    const ratio=Math.abs(Math.sin(az))
    // Fit the raised shell and sole between the headline and camera dock.
    const phone=window.innerWidth<=600
    // Once the header is offscreen, reframe above the sliders as the page scrolls.
    const available=h-(phone?250:282)
    const clipped=small?clamp(window.scrollY-144,0,available-115):0
    const usable=available-clipped
    const coverage=.74+.33*Math.min(1,overhead**2+open*(.52+overhead))
    const heightLimit=small?Math.min(h*.63,usable/coverage):h*.685
    const targetHeight=Math.min(w*.83,heightLimit)
    const scale=Math.min(w*.85/(87+ratio*54+open*14),targetHeight/(88+overhead*43+open*51*(1-overhead*.78)))
    // A long lens near either profile keeps the sole level and avoids an enlarged near rim.
    const side=ratio*(1-overhead)
    camera.fov=23-21*T.MathUtils.smoothstep(side,.76,1)
    const dist=h/(2*scale*zoom*Math.tan(rad(camera.fov)/2))
    // Keep depth precision on the shell, even when the side camera is metres away.
    camera.near=Math.max(2,dist-112)
    camera.far=dist+112
    target.set(0,17.8+open*12,0)
    camera.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(dist).add(target)
    camera.up.set(-Math.sin(az)*Math.sin(el),Math.cos(el),-Math.cos(az)*Math.sin(el))
    camera.lookAt(target)
    const offset=small?(phone?34:18)+clipped/2:-h*.008
    camera.setViewOffset(w,h,-w*(small?-.016:.01),-offset,w,h)
    shadow.material.opacity=T.MathUtils.smoothstep(el,0,.46)*(1-open)*(1-floatMix*.38)
    shadow.scale.setScalar(1+floatMix*.08)
    patch.material.opacity=.92*T.MathUtils.smoothstep(el,.1,.4)*Math.max(0,1-open*7)*(1-floatMix*.7)
    renderer.render(scene,camera)
    if(!message.hidden)message.hidden=true
  }
  const dialog=$('dimensions')
  $('closeSize').onclick=()=>dialog.close()
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
  $('measure').onclick=()=>{
    const ctx=$('plan').getContext('2d')
    ctx.clearRect(0,0,1440,1140)
    for(const [g,start] of parts)g.position.copy(start)
    uniforms.apart.value=0
    const hover=object.position.y
    object.position.y=0;uniforms.hover.value=0
    shadow.visible=false
    renderer.setPixelRatio(1)
    for(const [height,top,overhead] of [[66,140,true],[38,764,false]]){
      const ortho=new T.OrthographicCamera(-65,65,height/2+1,-height/2-1,.1,500)
      if(overhead){ortho.position.set(0,200,0);ortho.up.set(1,0,0);patch.material.opacity=.93}
      else{ortho.position.set(-200,19,0);patch.material.opacity=0}
      ortho.lookAt(0,19,0)
      renderer.setSize(130*12,(height+2)*12,false)
      renderer.render(scene,ortho)
      ctx.drawImage(canvas,142,top-8,1040,(height+2)*8)
    }
    shadow.visible=true;object.position.y=hover;uniforms.hover.value=hover;resize();last=0;draw(performance.now())
    ctx.strokeStyle='#b9becb';ctx.lineWidth=2.5;ctx.fillStyle='#f3f5fa';ctx.font='580 35px Inter, sans-serif';ctx.textAlign='center'
    function measure(x,y,d,label,turn=0){
      ctx.save();ctx.translate(x,y);ctx.rotate(turn)
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(d,0)
      for(const k of [0,d]){ctx.moveTo(k,13);ctx.lineTo(k,-13)}
      ctx.stroke();ctx.fillText(label,d/2,-17);ctx.restore()
    }
    measure(150,92,1024,'128 mm')
    measure(1245,140,528,'66 mm',PI/2)
    measure(1245,764,304,'38 mm',PI/2)
    dialog.showModal()
  }
  renderer.setAnimationLoop(draw)
}
start().catch(e=>{console.error(e);message.textContent='The preview needs WebGL 2. Open in Chrome or Edge with hardware acceleration enabled. You can also export the GLB above.'})
