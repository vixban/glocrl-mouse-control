import {strict as assert} from 'node:assert'
import {parseStatus} from './device-status.mjs'

const raw=`Glorious Model O Classic Wireless  ·  Wired  ·  3794:A100  ·  firmware 0.3.8
Battery   100%
Sleep     5 min
Lighting  Glorious  ·  speed 50  ·  brightness 50

* Profile 1   DPI 400  [800]  1600  3200
              poll 125 Hz  ·  lift-off 1 mm  ·  debounce 0 ms
  Profile 2   DPI 400  800  [1600]  3200
              poll 125 Hz  ·  lift-off 1 mm  ·  debounce 0 ms
  Profile 3   DPI 400  800  [1600]  3200
              poll 125 Hz  ·  lift-off 1 mm  ·  debounce 0 ms`

assert.deepEqual(parseStatus(raw),{
  model:'Model O Classic Wireless',connection:'USB',profile:1,dpi:800,
  stages:[400,800,1600,3200],stage:2,sleep:'5',polling:125,liftOff:1,debounce:0,
  lighting:{effect:'Glorious',speed:50,brightness:50,color:null}
})
assert.deepEqual(parseStatus(raw.replace('Lighting  Glorious  ·  speed 50  ·  brightness 50','Lighting  Solid  ·  #ff0000  ·  brightness 100')).lighting,
  {effect:'Solid',speed:null,brightness:100,color:'ff0000'})
assert.throws(()=>parseStatus(raw.replace('3794:A100','3794:FFFF')))
console.log('Device status parser passed')
