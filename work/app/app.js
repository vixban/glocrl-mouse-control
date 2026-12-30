import {readStatus,command,matches,change,effects,colored,motion} from './device.mjs'
import {preview,fallback} from './preview.js'
import {decorate,icon} from './icons.js'

const $=id=>document.getElementById(id)
const bridge=window.chrome.webview
const send=cmd=>bridge.postMessage(cmd)
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let render3d, state, confirmed, running, online=false, closing=false
let activeDrag=null, draft, testBridge, retryOnMove=false, nextRetry=0
const queue=[]
const setText=(id,text)=>{$(id).textContent=text}
const current=()=>state.profiles[state.active-1]
const strDpi=n=>n>=100&&n<=19000&&n%50===0
const title=(el,s)=>{el.title=s;el.setAttribute('aria-label',s)}
function feedback(message,type='check'){
  const el=$('feedback')
  el.querySelector('span').textContent=message
  el.title=message
  el.classList.toggle('bad',type==='alert')
  icon(el.querySelector('i'),type)
}
function log(cmd,message,bad=false){
  const el=document.createElement('div')
  el.classList.toggle('bad',bad)
  el.textContent='gdpi '+cmd+'  ·  '+message
  $('log').prepend(el)
  while($('log').children.length>12)$('log').lastElementChild.remove()
}
function segmented(id,values,choose){
  const el=$(id)
  if(el.childElementCount!==values.length){
    el.replaceChildren()
    values.forEach((value,i)=>{
      const b=document.createElement('button')
      b.addEventListener('click',()=>choose(i))
      el.appendChild(b)
    })
  }
  values.forEach((value,i)=>el.children[i].textContent=value)
}
function mark(id,index){
  Array.from($(id).children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
}
function numberDpi(n){
  $('dpi').value=n
  $('dpi').style.width=(String(n).length+.12)+'ch'
}
function slider(key,n){
  const bar=$(key)
  bar.value=n
  const label=key==='debounce'?n+' ms':n+'%'
  bar.setAttribute('aria-valuetext',label)
  bar.style.setProperty('--progress',100*(n-bar.min)/(bar.max-bar.min)+'%')
  setText(key+'Out',label)
}
function lightUI(l){
  $('effect').value=l.effect||''
  $('colorRow').hidden=!colored(l.effect)
  $('brightRow').hidden=!l.effect||l.effect==='Off'
  $('speedRow').hidden=!l.effect||!motion(l.effect)
  $('hex').value='#'+l.color
  $('color').value='#'+l.color
  slider('brightness',l.brightness)
  slider('speed',l.speed)
  document.querySelector('.spectrum').style.background=!l.effect||l.effect==='Off'?'#444':colored(l.effect)?'#'+l.color:''
  render3d?.setLight(l)
}
function lock(){
  $('refresh').classList.toggle('busy',!!running)
  $('refresh').disabled=!!running
  for(const el of document.querySelectorAll('.controls button,.controls input,.controls select,#profile button'))el.disabled=!online||closing
  if(online){
    const n=current().stages[current().stage-1]
    $('minus').disabled=closing||n<=100
    $('plus').disabled=closing||n>=19000
  }
}
function paint(){
  document.body.dataset.connection=online?'online':'offline'
  setText('link',online?state.link:'Offline')
  $('power').hidden=!online||state.battery==null
  if(online){
    $('power').classList.toggle('charging',state.charging)
    $('power').title=state.charging?'Charging':'Battery level'
    $('power').querySelector('i').style.width=state.battery+'%'
    setText('percent',state.battery+'%')
    setText('fw',state.link+'   ·   Mouse '+state.firmware[0]+(state.firmware[1]?'   ·   Receiver '+state.firmware[1]:''))
    setText('memory',state.remembered?'This device returned saved values. Refresh after waking the mouse.':'Lighting, polling rate and lift-off show the last values known to gdpi. Changes made in CORE may differ.')
  } else {
    setText('fw','Connect the mouse or wake it, then refresh.')
    if(!state){
      $('effect').value='Glorious'
      $('sleep').value=''
      render3d?.setLight({effect:'Glorious',speed:50,brightness:100,color:'FF0000'})
      setText('lightNote','Preview only while disconnected.')
    }
  }
  if(online)setText('lightNote','Lighting applies to all profiles.')
  if(state&&!activeDrag){
    const p=current()
    mark('profile',state.active-1)
    if(document.activeElement!==$('dpi'))numberDpi(p.stages[p.stage-1])
    segmented('stages',p.stages,i=>edit('stage',i+1))
    mark('stages',p.stage-1)
    slider('debounce',p.debounce)
    mark('poll',[125,250,500,1000].indexOf(state.poll))
    mark('lod',state.lod-1)
    $('sleep').value=state.sleep??''
    setText('sleepNote',state.sleep==='never'?'Sleep is off. This uses more battery.':'Move the mouse to wake it.')
    lightUI(state.light)
  }
  lock()
}
function request(cmd,key,value){
  const item={cmd,key,value,expected:structuredClone(state)}
  // Merge repeated edits only when no intervening setting depends on them.
  const last=queue.at(-1)
  if(last&&last.key===key&&['dpi','debounce','light'].includes(key))queue.pop()
  queue.push(item)
  dispatch()
}
function dispatch(){
  if(running||!queue.length)return
  running=queue.shift()
  lock()
  setText('last','gdpi '+running.cmd)
  feedback(running.key?'Applying change…':'Reading mouse…','refresh')
  if(__CHECK__&&testBridge)testBridge(running.cmd)
  else send(running.cmd)
}
function refresh(){
  if(running||activeDrag)return
  retryOnMove=false
  request('status')
}
function edit(key,value){
  if(!online||closing)return
  const cmd=command(state,key,value)
  const next=structuredClone(state)
  change(next,key,value)
  if(matches(state,next,key)){paint();return}
  state=next
  paint()
  request(cmd,key,value)
}
function receive(text){
  if(!running)return
  const {cmd,key,expected}=running
  const split=text.indexOf('\n'),kind=text.slice(0,split),body=text.slice(split+1)
  running=null
  try{
    if(kind==='error'||kind==='unconfirmed')throw Error(body)
    const actual=readStatus(body,expected?.light)
    confirmed=actual
    const conflict=kind==='conflict'
    const ok=!conflict&&(!key||matches(actual,expected,key))
    online=true
    retryOnMove=false
    if(!ok)queue.length=0
    if(!queue.length)state=structuredClone(actual)
    log(cmd,conflict?'Skipped because DPI changed':ok?(key?'Applied':'Read'):'Different value returned',!ok)
    feedback(conflict?'DPI changed on the mouse. Check the stage and try again.':!ok?'The reported value differs. Showing the mouse settings.':
       actual.remembered?'Showing saved settings':key?'Change applied':'Changes apply automatically',!ok?'alert':'check')
  }catch(err){
    online=false;queue.length=0;state=confirmed?structuredClone(confirmed):undefined
    activeDrag=null
    if($('sheet').open)$('sheet').close()
    const message=String(err.message).trim().slice(0,300)
    log(cmd,message,true)
    retryOnMove=/asleep|not found|no supported|no glorious|disconnected|wake|out of range|no response/i.test(message)
    nextRetry=Date.now()+1500
    const hint=kind==='unconfirmed'?'Command sent. Refresh to verify.':
      retryOnMove?'Move your mouse to reconnect, or press F5.':key?'Couldn’t verify that change. Open the command log and refresh.':'Mouse unavailable. Open the command log and refresh.'
    feedback(hint,'alert')
  }
  paint()
  if(queue.length)dispatch()
  else if(closing)send('close')
}
function changeLight(overrides){edit('light',{...state.light,...overrides})}
function setDpi(n){
  if(!online)return
  if(!strDpi(n)){
    numberDpi(current().stages[current().stage-1])
    feedback('Use 100–19,000 DPI in steps of 50.','alert')
    return
  }
  numberDpi(n);edit('dpi',n)
}
function wire(){
  segmented('profile',[1,2,3].map(i=>'Profile '+i),i=>edit('active',i+1))
  const rates=[125,250,500,1000]
  segmented('poll',rates,i=>edit('poll',rates[i]))
  segmented('lod',['1 mm','2 mm'],i=>edit('lod',i+1))
  for(const effect of effects)$('effect').add(new Option(effect,effect))
  for(let i=1;i<=60;i++)$('sleep').add(new Option(i+' min',i))
  $('sleep').add(new Option('Never','never'))
  $('sleep').selectedIndex=-1
  $('effect').selectedIndex=-1
  $('sleep').onchange=e=>edit('sleep',e.target.value==='never'?'never':+e.target.value)
  $('effect').onchange=e=>changeLight({effect:e.target.value})
  for(const key of ['debounce','brightness','speed']){
    const bar=$(key)
    bar.oninput=()=>{
      activeDrag=key
      slider(key,+bar.value)
      if(key!=='debounce')render3d?.setLight({...state.light,[key]:+bar.value})
    }
    bar.onchange=()=>{
      activeDrag=null
      if(key==='debounce')edit(key,+bar.value)
      else changeLight({[key]:+bar.value})
    }
    bar.onpointercancel=()=>{activeDrag=null;paint()}
    bar.onpointerup=()=>setTimeout(()=>{if(activeDrag===key){activeDrag=null;paint()}},0)
    bar.onblur=()=>{if(activeDrag===key){activeDrag=null;paint()}}
  }
  $('color').oninput=e=>{
    activeDrag='color'
    const color=e.target.value.slice(1).toUpperCase()
    $('hex').value='#'+color
    document.querySelector('.spectrum').style.background='#'+color
    render3d?.setLight({...state.light,color})
  }
  $('color').onchange=e=>{activeDrag=null;changeLight({color:e.target.value.slice(1).toUpperCase()})}
  $('color').onblur=()=>{if(activeDrag==='color'){activeDrag=null;paint()}}
  $('hex').onchange=e=>{
    const color=e.target.value.trim().replace(/^#/,'').toUpperCase()
    if(/^[A-F0-9]{6}$/.test(color))changeLight({color})
    else {paint();feedback('Enter a six-digit hex color.','alert')}
  }
  for(const key of ['dpi','hex']){
    $(key).onfocus=e=>e.target.select()
    $(key).onkeydown=e=>{
      if(e.key==='Escape'){
        if(key==='dpi')numberDpi(current().stages[current().stage-1])
        else $('hex').value='#'+state.light.color
        e.target.blur()
      } else if(e.key==='Enter')e.target.blur()
    }
  }
  $('dpi').oninput=e=>numberDpi(e.target.value.replace(/\D/g,'').slice(0,5))
  $('dpi').onchange=e=>setDpi(Number(e.target.value))
  $('minus').onclick=()=>setDpi(current().stages[current().stage-1]-50)
  $('plus').onclick=()=>setDpi(current().stages[current().stage-1]+50)
  $('edit').onclick=()=>{
    draft=structuredClone(current())
    setText('invalid','')
    stageRows()
    $('sheet').showModal()
  }
  $('add').onclick=()=>{
    if(draft.stages.length<4){
      draft.stages.push(Math.min(19000,Math.max(100,+draft.stages.at(-1)||400)*2))
      stageRows()
      $('rows').lastElementChild.querySelector('input[type=text]').select()
    }
  }
  $('apply').onclick=()=>{
    if(!draft.stages.every(strDpi)){setText('invalid','Check the range and 50 DPI steps.');return}
    $('sheet').close()
    edit('stages',{stage:draft.stage,stages:[...draft.stages]})
  }
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
  for(const k of ['details','device'])$(k).onclick=()=>$('info').showModal()
  for(const k of ['minimize','maximize','notices','studio'])$(k).onclick=()=>send(k)
  $('close').onclick=()=>{if(running){closing=true;lock()}else send('close')}
  $('refresh').onclick=refresh
  window.addEventListener('pointermove',()=>{
    if(!online&&retryOnMove&&Date.now()>nextRetry)refresh()
  })
  $('reset').onclick=()=>render3d.reset()
  $('pause').onclick=()=>{render3d.toggle();showPause()}
  $('expand').onclick=()=>{
    const full=document.body.classList.toggle('expanded')
    title($('expand'),full?'Exit expanded view (Esc)':'Expand preview')
    icon($('expand'),full?'shrink':'expand')
  }
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]'))return
    if(e.key==='Escape'&&document.body.classList.contains('expanded'))$('expand').click()
    if(e.key==='F5'){e.preventDefault();refresh()}
  })
}
function showPause(){
  const pause=render3d?.paused??reduced
  document.body.classList.toggle('paused',pause)
  title($('pause'),pause?'Resume motion':'Pause motion')
  icon($('pause'),pause?'play':'pause')
}
function stageRows(){
  $('rows').replaceChildren()
  draft.stages.forEach((n,i)=>{
    const r=document.createElement('div')
    r.innerHTML='<label><input type="radio" name="activeStage">Stage '+(i+1)+'</label><input type="text" inputmode="numeric" maxlength="5" aria-label="Stage '+(i+1)+' DPI"><button class="icon" aria-label="Remove stage '+(i+1)+'" data-icon="minus"></button>'
    const [radio,field]=r.querySelectorAll('input'),remove=r.querySelector('button')
    field.value=n
    field.oninput=()=>{field.value=field.value.replace(/\D/g,'');draft.stages[i]=+field.value}
    radio.checked=draft.stage===i+1
    radio.onchange=()=>draft.stage=i+1
    icon(remove)
    remove.disabled=draft.stages.length===1
    remove.onclick=()=>{
      draft.stages.splice(i,1)
      if(i+1<draft.stage)draft.stage--
      draft.stage=Math.min(draft.stages.length,draft.stage)
      stageRows()
    }
    $('rows').appendChild(r)
  })
  $('add').hidden=draft.stages.length===4
}

decorate()
wire()
bridge.addEventListener('message',e=>receive(e.data))
refresh()
try{render3d=preview($('mouse'))}
catch(err){console.error(err);render3d=fallback();if(__CHECK__)document.body.dataset.error=String(err)}
showPause()
if(__CHECK__){
  window.check={get state(){return state}, get pending(){return !!running},mock(fn){testBridge=fn},receive,render3d,feedback}
  require('./interactions.js')
}
