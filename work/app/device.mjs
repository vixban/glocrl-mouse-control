export const effects = ['Glorious','Wave','Breathing','Solid','Matrix','Rainbow','Heartbeat','Digital','Off']
export const colored = effect => ['Breathing','Solid','Matrix'].includes(effect)
export const motion = effect => !['Solid','Off'].includes(effect)

export function readStatus(raw,previous={}) {
  const one=(re)=>raw.match(re)?.[1]
  const title=raw.split('\n')[0].split('·').map(x=>x.trim())
  if(title[0]!=='Glorious Model O Classic Wireless'||!/^3794:A10[01]$/.test(title[2])) throw Error('Connect your Model O Classic Wireless.')
  const rows=[...raw.matchAll(/^([ *])\s*Profile ([1-3])\s+DPI ([^\r\n]+)\r?\n\s+poll ([^\r\n]+)/gm)]
  if(rows.length!==3)throw Error('The mouse returned an incomplete profile list.')
  const profiles=rows.map(([,mark,id,dpis,info],i)=>{
    const steps=dpis.trim().split(/\s+/)
    const stage=steps.findIndex(s=>s.startsWith('['))+1
    const stages=steps.map(s=>Number(s.replace(/[\[\]]/g,'')))
    const debounce=Number(info.match(/debounce (\d+) ms/)?.[1])
    if(+id!==i+1||stage<1||steps.length>4||stages.some(n=>!Number.isInteger(n)||n<100||n>19000)||
        !Number.isInteger(debounce)||debounce<0||debounce>16)throw Error('Invalid profile data. Refresh to try again.')
    return {stage,stages,debounce}
  })
  const active=rows.findIndex(r=>r[1]==='*')+1
  if(!active)throw Error('Refresh to find the active profile.')
  const line=one(/^Lighting\s+([^\r\n]+)/m)||''
  const effect=line.split(/\s+/)[0]
  const sleep=one(/^Sleep\s+(never|\d+ (?:min|s))\s*$/m)
  const firmware=title[3]?.replace(/^firmware (?:mouse )?/,'').split(' / dongle ')||[]
  return {
    active,profiles,link:title[1],firmware,remembered:raw.includes('Note: this mouse'),
    battery:one(/^Battery\s+(\d+)%/m),charging:raw.includes('(charging)'),
    sleep:sleep==='never'?sleep:sleep?Math.round(parseInt(sleep)/(sleep.endsWith('min')?1:60)):null,
    poll:+one(/poll (\d+) Hz/)||null,lod:+one(/lift-off ([12]) mm/)||null,
    light:{
      effect:effects.includes(effect)?effect:null,
      color:line.match(/#([0-9a-f]{6})/i)?.[1].toUpperCase()||previous.color||'FF0000',
      speed:Math.max(5,Number(line.match(/speed (\d+)/)?.[1]??previous.speed??50)),
      brightness:Number(line.match(/brightness (\d+)/)?.[1]??previous.brightness??100)
    }
  }
}

export function command(state, key, value) {
  const prefix='--profile '+state.active+' '
  switch(key){
    case 'active':return 'profile '+value
    case 'stage': case 'dpi': case 'debounce':return prefix+key+' '+value
    case 'stages':return prefix+'stages '+value.stages.join(' ')+' --active '+value.stage
    case 'poll': case 'sleep':return key+' '+value
    case 'lod':return 'lod '+(value===1?'low':'high')
    case 'light':{
      const {effect,color,speed,brightness}=value
      if(effect==='Off')return 'lighting off'
      return 'lighting '+effect.toLowerCase()+(colored(effect)?' --color '+color:'')+
        (motion(effect)?' --speed '+speed:'')+' --brightness '+brightness
    }
    default:throw Error('Unsupported setting')
  }
}

export function change(state,key,value) {
  const p=state.profiles[state.active-1]
  if(key==='dpi')p.stages[p.stage-1]=value
  else if(key==='stages')Object.assign(p,value)
  else if(key==='stage'||key==='debounce')p[key]=value
  else state[key]=value
}

export function matches(actual, expected, key) {
  const p=s=>s.profiles[expected.active-1]
  if(key==='dpi'||key==='stages')return p(actual).stage===p(expected).stage &&
    String(p(actual).stages)===String(p(expected).stages)
  if(key==='stage'||key==='debounce')return p(actual)[key]===p(expected)[key]
  if(key==='light')return command(actual,key,actual.light)===command(expected,key,expected.light)
  return actual[key]===expected[key]
}
