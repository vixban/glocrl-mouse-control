// Included in the read-only test build only. Success replies simulate the CLI format.
const $=id=>document.getElementById(id)
const {check}=window
const fixture={
  active:1,profiles:[2,3,3].map(stage=>({stage,stages:[400,800,1600,3200],debounce:0})),
  light:{effect:'Glorious',color:'FF0000',speed:50,brightness:100},poll:1000,lod:2,sleep:7
}
function reply(s){
  const l=s.light
  const colored=['Solid','Breathing','Matrix'].includes(l.effect),moving=!['Off','Solid'].includes(l.effect)
  const rows=s.profiles.map((p,i)=>(i+1===s.active?'*':' ')+' Profile '+(i+1)+'   DPI '+
    p.stages.map((d,j)=>j+1===p.stage?'['+d+']':String(d)).join('  ')+
    '\n              poll '+s.poll+' Hz  ·  lift-off '+s.lod+' mm  ·  debounce '+p.debounce+' ms')
  return 'status\nGlorious Model O Classic Wireless  ·  Wireless  ·  3794:A101  ·  firmware mouse 0.3.8 / dongle 0.3.8.4\nBattery   47%\nSleep     '+
    s.sleep+(s.sleep==='never'?'':' min')+'\nLighting  '+l.effect+(colored?'  ·  #'+l.color:'')+
    (moving?'  ·  speed '+l.speed:'')+'  ·  brightness '+l.brightness+'\n\n'+rows.join('\n')+'\n\n* = active profile, [ ] = active DPI stage'
}
const commands=[]
check.fixture=()=>{
  check.mock(cmd=>{
    commands.push(cmd)
    check.receive(reply(cmd==='status'?fixture:check.state))
  })
  $('refresh').click()
  commands.length=0
}
function test(){
  const assert=(value,description)=>{if(!value)throw Error(description)}
  const expect=cmd=>assert(commands.at(-1)===cmd,'Expected '+cmd+' but got '+commands.at(-1))
  const event=(id,type,value)=>{
    $(id).value=value
    $(id).dispatchEvent(new Event(type,{bubbles:true}))
  }
  const set=(id,value)=>event(id,'change',value)
  const click=(id,i)=>$(id).children[i].click()
  assert(check.state.active===1&&$('dpi').value==='800','initial settings')
  event('debounce','input','8')
  event('debounce','input','1')
  assert(!commands.length,'input must not write until release')
  set('debounce',1);expect('--profile 1 debounce 1')
  set('debounce',0);expect('--profile 1 debounce 0')
  click('profile',1);expect('profile 2')
  assert($('dpi').value==='1600','active stage on profile switch')
  set('debounce',16);expect('--profile 2 debounce 16')
  click('stages',0);expect('--profile 2 stage 1')
  $('plus').click();expect('--profile 2 dpi 450')
  $('minus').click();expect('--profile 2 dpi 400')
  set('dpi','19000');expect('--profile 2 dpi 19000')
  const count=commands.length
  set('dpi','19050');set('dpi','115')
  assert(commands.length===count,'invalid DPI')
  $('edit').click()
  $('rows').lastElementChild.querySelector('button').click()
  $('apply').click();expect('--profile 2 stages 19000 800 1600 --active 1')
  $('edit').click();$('add').click()
  $('rows').lastElementChild.querySelector('input[type=radio]').click()
  $('apply').click();expect('--profile 2 stages 19000 800 1600 3200 --active 4')
  click('poll',0);expect('poll 125')
  click('lod',0);expect('lod low')
  set('sleep','never');expect('sleep never')
  set('sleep',60);expect('sleep 60')
  set('effect','Solid');expect('lighting solid --color FF0000 --brightness 100')
  set('hex','#e903f0');expect('lighting solid --color E903F0 --brightness 100')
  set('effect','Matrix');expect('lighting matrix --color E903F0 --speed 50 --brightness 100')
  set('speed',5);expect('lighting matrix --color E903F0 --speed 5 --brightness 100')
  set('brightness',0);expect('lighting matrix --color E903F0 --speed 5 --brightness 0')
  set('effect','Off');expect('lighting off')
  assert($('speedRow').hidden&&$('brightRow').hidden&&$('colorRow').hidden,'off effect')
  for(const type of ['Heartbeat','Rainbow','Wave','Digital','Glorious']){
    set('effect',type);expect('lighting '+type.toLowerCase()+' --speed 5 --brightness 0')
  }
  click('profile',0);expect('profile 1')
  assert($('debounce').value==='0','profile-specific time')
  const checks=commands.length
  check.fixture()
  set('effect','Breathing')
  set('hex','#3DD9FA');expect('lighting breathing --color 3DD9FA --speed 50 --brightness 100')
  return 'Passed '+checks+' device actions, all 9 effects and invalid-input checks'
}
check.test=()=>{try{return test()}catch(e){return 'FAIL '+e.stack}}
