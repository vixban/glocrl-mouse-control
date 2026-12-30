import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const read=p=>readFileSync(p,'utf8')
const b64=p=>readFileSync(p).toString('base64')
const js=(await build({entryPoints:['viewer.js'],bundle:true,write:false,minify:true,format:'iife',target:'es2022',legalComments:'inline'})).outputFiles[0].text
const html=read('preview.html').replace('MANROPE_FONT',b64('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2'))
.replace('INTER_FONT',b64('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'))
.replace('MOUSE_BINARY',b64('dist/Model-O-Classic.glb')).replace('INLINE_CODE',()=>js)
const licenses=['three','three/examples/fonts','@fontsource-variable/manrope','@fontsource-variable/inter'].map(name=>read('node_modules/'+name+'/LICENSE')).join('\n')
const out=html.replace('</body>',()=>'<script type="text/plain">'+licenses+'</script></body>')
assert(!out.includes('MOUSE_BINARY')&&!out.includes('INLINE_CODE'))
writeFileSync('dist/Model-O-Preview.html',out)
console.log('Offline HTML',out.length,'bytes')
