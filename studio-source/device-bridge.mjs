import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {access} from 'node:fs/promises'
import {parseStatus} from './device-status.mjs'

const origins=new Set(['http://127.0.0.1:8714',process.env.PREVIEW_ORIGIN].filter(Boolean))
const executable=process.env.GDPI_PATH||'gdpi.exe'
await access(executable)

function run(args){
  return new Promise((resolve,reject)=>{
    const child=spawn(executable,args,{windowsHide:true,timeout:10000})
    let out='',err=''
    child.stdout.on('data',d=>out+=d)
    child.stderr.on('data',d=>err+=d)
    child.on('error',reject)
    child.on('close',code=>code===0?resolve(out):reject(new Error(err.trim()||'Mouse command failed')))
  })
}
async function status(){
  return parseStatus(await run(['status']))
}
const validInteger=(v,min,max,step=1)=>Number.isInteger(v)&&v>=min&&v<=max&&(v-min)%step===0
function command(body){
  switch(body.setting){
    case 'dpi':
      if(!validInteger(body.profile,1,3)||!validInteger(body.value,100,19000,50))break
      return ['--profile',String(body.profile),'dpi',String(body.value)]
    case 'debounce':
      if(!validInteger(body.profile,1,3)||!validInteger(body.value,0,16))break
      return ['--profile',String(body.profile),'debounce',String(body.value)]
    case 'profile':
      if(!validInteger(body.value,1,3))break
      return ['profile',String(body.value)]
    case 'stage':
      if(!validInteger(body.profile,1,3)||!validInteger(body.value,1,4))break
      return ['--profile',String(body.profile),'stage',String(body.value)]
    case 'sleep':
      if(body.value!=='never'&&!validInteger(body.value,1,60))break
      return ['sleep',String(body.value)]
    case 'polling':
      if(![125,250,500,1000].includes(body.value))break
      return ['poll',String(body.value)]
    case 'liftOff':
      if(!['low','high'].includes(body.value))break
      return ['lod',body.value]
    case 'lighting':
      if(!['off','glorious','wave','rainbow','heartbeat','digital','breathing','matrix','solid'].includes(body.effect)||!/^#[0-9a-fA-F]{6}$/.test(body.color)||!validInteger(body.speed,0,100)||!validInteger(body.brightness,0,100))break
      if(body.effect==='off')return ['lighting','off']
      return ['lighting',body.effect,
        ...(['breathing','matrix','solid'].includes(body.effect)?['--color',body.color.slice(1)]:[]),
        ...(body.effect==='solid'?[]:['--speed',String(Math.max(5,body.speed))]),
        '--brightness',String(body.brightness)]
  }
  throw new Error('Invalid mouse setting')
}
createServer(async(req,res)=>{
  res.setHeader('Vary','Origin')
  if(origins.has(req.headers.origin))res.setHeader('Access-Control-Allow-Origin',req.headers.origin)
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers','Content-Type')
  res.setHeader('Access-Control-Allow-Private-Network','true')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Type','application/json')
  if(!origins.has(req.headers.origin)){res.writeHead(403).end(JSON.stringify({error:'Origin denied'}));return}
  if(req.method==='OPTIONS'){res.writeHead(204).end();return}
  try{
    if(req.method==='GET'&&req.url==='/api/status'){res.writeHead(200).end(JSON.stringify(await status()));return}
    if(req.method==='POST'&&req.url==='/api/apply'){
      let data=''
      for await(const part of req){data+=part;if(data.length>1024)throw new Error('Request too large')}
      const args=command(JSON.parse(data))
      await status()
      await run(args)
      res.writeHead(200).end(JSON.stringify(await status()))
      return
    }
    res.writeHead(404).end(JSON.stringify({error:'Unknown request'}))
  }catch(error){res.writeHead(400).end(JSON.stringify({error:error.message}))}
}).listen(8715,'127.0.0.1',()=>console.log('Model O device bridge listening on 127.0.0.1:8715'))
