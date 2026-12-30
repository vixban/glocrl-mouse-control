import { deflateSync, crc32 } from 'node:zlib'
const u32 = n => { const b=Buffer.alloc(4); b.writeUInt32BE(n); return b }
function chunk(tag, data) {
  const block = Buffer.concat([Buffer.from(tag), data])
  return Buffer.concat([u32(data.length), block, u32(crc32(block))])
}
function glyph(n) {
  const pixels=Buffer.alloc(n*(n*4+1))
  let offset=0
  for(let y=0;y<n;y++) {
    offset++
    for(let x=0;x<n;x++) {
      let ink=0, alpha=0
      for(let i=0;i<16;i++) {
        const a=(x+((i%4)+.5)/4)/n-.5,b=(y+((i>>2)+.5)/4)/n-.5,r=Math.hypot(a,b)
        const t=Math.atan2(a,b)+Math.PI
        if(Math.hypot(Math.max(0,Math.abs(a)-.24),Math.max(0,Math.abs(b)-.24))>.24)continue
        alpha++
        if(r<.114 || (r>.193 && r<.252 && (t+.16)%(Math.PI/2)>.28) ||
           (r>.313 && r<.365 && (t+.39)%(Math.PI/3)>.10))ink++
      }
      const value = 10+244*ink/(alpha||1)
      pixels.set([value,value,value,255*alpha/16], offset);offset+=4
    }
  }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',
    Buffer.concat([u32(n),u32(n),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))])
}
export function icon() {
  const sizes=[16,24,32,48,64,128,256], images=sizes.map(glyph)
  const header=Buffer.alloc(6+16*sizes.length)
  header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4)
  let offset=header.length
  images.forEach((img,i)=>{
    const at=6+16*i
    header[at]=header[at+1]=sizes[i]%256
    header.writeUInt16LE(1,at+4);header.writeUInt16LE(32,at+6)
    header.writeUInt32LE(img.length,at+8);header.writeUInt32LE(offset,at+12)
    offset+=img.length
  })
  return Buffer.concat([header,...images])
}
