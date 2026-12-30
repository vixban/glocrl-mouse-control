export function parseStatus(raw){
  if(!/^Glorious Model O Classic Wireless\s+·\s+(?:Wireless|Wired)\s+·\s+3794:A10[01]/.test(raw))throw new Error('Connect your Model O Classic Wireless')
  const active=raw.match(/^\* Profile (\d+)\s+DPI\s+(.+)$/m)
  const settings=raw.match(/poll (\d+) Hz\s+·\s+lift-off (\d+) mm\s+·\s+debounce (\d+) ms/)
  const light=raw.match(/^Lighting\s+([^\r\n]+)/m)?.[1]
  if(!active||!settings)throw new Error('Could not read mouse settings')
  const stages=[...active[2].matchAll(/\[?(\d+)\]?/g)].map(x=>Number(x[1]))
  const sleep=raw.match(/^Sleep\s+(never|\d+ (?:min|s))\s*$/m)?.[1]
  return {
    model:'Model O Classic Wireless',
    connection:/·\s+Wired\s+·/.test(raw)?'USB':'2.4 GHz',
    profile:Number(active[1]),
    dpi:Number(active[2].match(/\[(\d+)\]/)?.[1]||stages[0]),
    stages,
    stage:Math.max(1,stages.indexOf(Number(active[2].match(/\[(\d+)\]/)?.[1]))+1),
    sleep:sleep==='never'?'never':sleep?String(Math.round(parseInt(sleep)/(sleep.endsWith('min')?1:60))):null,
    polling:Number(settings[1]),
    liftOff:Number(settings[2]),
    debounce:Number(settings[3]),
    lighting:light?{
      effect:light.trim().split(/\s+/)[0],
      speed:light.match(/speed\s+(\d+)/)?.[1]?Number(light.match(/speed\s+(\d+)/)[1]):null,
      brightness:Number(light.match(/brightness\s+(\d+)/)?.[1]||0),
      color:light.match(/#([0-9a-f]{6})/i)?.[1]||null
    }:null
  }
}
