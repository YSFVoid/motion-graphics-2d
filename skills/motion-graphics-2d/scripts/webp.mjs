// Assemble opaque VP8 still frames into a looping RIFF animation.
// Browser encoders can include EXIF or extended headers. Retain only the bitstream.
function int(n,bytes){
  if(!Number.isSafeInteger(n)||n<0||n>=256**bytes)throw new RangeError('WebP integer overflow')
  return Uint8Array.from({length:bytes},(_,i)=>Math.floor(n/256**i)&255)
}
function chunk(tag,parts){
  const body=new Blob(parts)
  return new Blob([tag,int(body.size,4),body,int(0,body.size%2)])
}
async function bitstream(blob){
  if(blob?.type!=='image/webp')throw new Error('WebP encoding unsupported in this browser')
  const data=await blob.arrayBuffer(),view=new DataView(data)
  const label=i=>String.fromCharCode(...new Uint8Array(data,i,4))
  if(data.byteLength<20||label(0)!=='RIFF'||label(8)!=='WEBP')throw new Error('Invalid WebP')
  for(let i=12;i+8<=data.byteLength;){
    const n=view.getUint32(i+4,true),kind=label(i)
    if(i+8+n>data.byteLength||kind==='ALPH')throw new Error('Expected complete opaque frame')
    if(kind==='VP8 '||kind==='VP8L')return chunk(kind,[data.slice(i+8,i+8+n)])
    i+=8+n+(n%2)
  }
  throw new Error('No WebP image data')
}
export async function animateWebP(canvas,draw,count,fps,onProgress=()=>{},signal){
  if(!Number.isInteger(count)||!Number.isInteger(fps)||count<1||fps<1||fps>60||count>600)
    throw new RangeError('Invalid movie length')
  const w=int(canvas.width-1,3),h=int(canvas.height-1,3)
  const parts=['WEBP',chunk('VP8X',[int(2,4),w,h]),chunk('ANIM',[int(0,4),int(0,2)])]
  const ms=i=>Math.round(1000*i/fps)
  for(let i=0;i<count;i++){
    signal?.throwIfAborted()
    draw(i/fps)
    const data=await bitstream(await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.9)))
    parts.push(chunk('ANMF',[int(0,4),int(0,2),w,h,int(ms(i+1)-ms(i),3),int(2,1),data]))
    onProgress(i+1,count)
  }
  signal?.throwIfAborted()
  return new Blob([chunk('RIFF',parts)],{type:'image/webp'})
}
