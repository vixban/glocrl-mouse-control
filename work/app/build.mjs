import { buildSync } from 'esbuild'
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { icon } from './icon.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const check=process.argv.includes('--check')
const wv='../lib/webview/', net=wv+'lib/net462/', b='../build/'
mkdirSync(b,{recursive:true})
const result=buildSync({absWorkingDir:process.cwd(),entryPoints:['app.js'],bundle:true,write:false,minify:true,
  target:'chrome120',format:'iife',legalComments:'none',define:{__CHECK__:String(check)}})
const font=path=>read('node_modules/'+path).toString('base64')
const css=read('style.css','utf8')
  .replace('__SANS__',font('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'))
  .replace('__MONO__',font('@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2'))
const html=read('index.html','utf8').replace('/*CSS*/',()=>css).replace('/*JS*/',()=>result.outputFiles[0].text)
if(Buffer.byteLength(html)>=1950000) throw Error('Page exceeds the WebView2 inline size limit')
const gdpi=read('../gdpi.exe')
if(createHash('sha256').update(gdpi).digest('hex')!=='0b8c20d6fb43d4a3c546b5a4b58b0b0e7d27b4ec50253aab93d8e2c5fd40b970') throw Error('Use the original gdpi 0.6.2 Windows x64 build')
const notice=['GLOCRL Mouse Control 1.0\nAn independent control panel for the Model O Classic Wireless. Not affiliated with Glorious.\nThe app uses the unmodified gdpi.exe from Inglorious 0.6.2 as a separate command-line program.\nhttps://github.com/jerkin-it/Inglorious/releases/tag/v0.6.2\nThe source archive next to the app includes the corresponding source in work/inglorious.',
  read('../inglorious/LICENSE','utf8'),'Microsoft WebView2 SDK 1.0.3405.78',read(wv+'LICENSE.txt','utf8'),read(wv+'NOTICE.txt','utf8')]
for(const pkg of ['three','delaunator','robust-predicates','@fontsource-variable/inter','@fontsource/ibm-plex-mono']){
  notice.push(pkg,read('node_modules/'+pkg+'/LICENSE','utf8'))
}
const resources={'index.html':html, 'Model-O-Preview.html':read('studio.html'), 'gdpi.exe':gdpi, 'Notices.txt':notice.join('\n\n'),
  'WebView2Loader.dll':read(wv+'runtimes/win-x64/native/WebView2Loader.dll')}
const args=['/nologo','/codepage:65001','/optimize+','/target:winexe','/platform:x64','/win32manifest:mouse.manifest',
  '/win32icon:'+b+'XYLO.ico','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll',
  '/reference:System.IO.Compression.dll','/out:'+b+(check?'Check':'GLOCRL Mouse Control')+'.exe','Mouse.cs']
for(const name of ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll']){
  resources[name]=read(net+name);args.push('/reference:'+net+name)
}
write(b+'XYLO.ico',icon())
for (const [name,data] of Object.entries(resources)){
  write(b+name+'.gz',gzipSync(data,{level:9}))
  args.push('/resource:'+b+name+'.gz,'+name)
}
if(check) args.push('/define:CHECK','Checks.cs')
execFileSync(resolve(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),args,{stdio:'inherit'})
console.log('Built '+(check?'read-only check':'GLOCRL Mouse Control'))
