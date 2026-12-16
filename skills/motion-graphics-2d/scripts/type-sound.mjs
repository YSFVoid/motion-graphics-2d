import { stagger } from './motion-styles.mjs'

// Shape the complete line on each pass. Word masks travel without breaking Arabic joining.
export function kinetic(ctx,text,u,{x=0,y=0,rtl=false,rise=34,spread=.4,width=Infinity,style='smooth'}={}) {
  if (typeof text!=='string' || !text.trim() || !(width>0) || ![x,y,u,rise].every(Number.isFinite))
    throw new RangeError('Invalid type run')
  ctx.save()
  try {
    ctx.direction=rtl?'rtl':'ltr'; ctx.textAlign='center'; ctx.textBaseline='middle'
    const words=[...text.matchAll(/\S+/gu)], length=ctx.measureText(text).width
    const fit=Math.min(1,width/length)
    ctx.translate(x,y); ctx.scale(fit,fit)
    if (u>=1) {ctx.fillText(text,0,0); return}
    let start=-length/2-2*length
    for (let i=0;i<words.length;i++) {
      const w=words[i], q=stagger(u,i,words.length,{style,spread})
      const end=i===words.length-1 ? length*2.5 :
        (ctx.measureText(text.slice(0,w.index+w[0].length)).width+ctx.measureText(text.slice(0,words[i+1].index)).width-length)/2
      ctx.save()
      ctx.beginPath(); ctx.rect(rtl?-end:start,-2048,end-start,4096); ctx.clip()
      ctx.globalAlpha*=Math.min(1,Math.max(0,2*q))
      ctx.fillText(text,0,rise*(1-q)); ctx.restore()
      start=end
    }
  } finally {ctx.restore()}
}

// Mono PCM synthesis with separate transient, tonal tail and filtered air.
export function score(duration,cues,rate=48000) {
  if (!Number.isInteger(rate) || rate<8000 || rate>192000 || !Number.isFinite(duration) ||
      duration<=0 || duration>600) throw new RangeError('Invalid audio format')
  const pcm=new Float32Array(Math.round(rate*duration))
  let seed=59
  for (const {at,kind='bell',hz=440,gain=.4,length=.6} of cues) {
    if (!['bell','hit','air'].includes(kind) || ![hz,at,gain,length].every(Number.isFinite) ||
        at<0 || at>=duration || hz<=0 || hz>=rate/5 || gain<0 || length<=0) throw new RangeError('Invalid sound cue')
    const start=Math.round(at*rate), n=Math.min(pcm.length-start,Math.round(length*rate))
    let noise=0
    for(let i=0;i<n;i++){
      const t=i/rate,u=i/n
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      noise+=(seed/2147483648-1-noise)*(.05+.32*u)
      const a=2*Math.PI*hz*t
      const v=kind==='air' ? noise*Math.sin(Math.PI*u)**2 :
        kind==='hit' ? (Math.sin(a+8*(1-Math.exp(-60*t)))+.35*noise)*Math.exp(-7*u) :
        (.74*Math.sin(a)+.26*Math.sin(a*2.007))*Math.exp(-5*u)
      pcm[start+i]+=gain*v*Math.min(1,t*500,(n-i-1)/rate*100)
    }
  }
  return pcm.map(x=>.92*Math.tanh(x))
}

// RMS with exponential attack/release. Pass mono samples from any decoded source.
export function envelope(pcm,rate,{fps=100,attack=.012,release=.14}={}) {
  if (!pcm.length || ![rate,fps,attack,release].every(x=>Number.isFinite(x)&&x>0) || fps>rate)
    throw new RangeError('Invalid analysis settings')
  let v=0
  const bins=Array.from({length:Math.ceil(pcm.length*fps/rate)},(_,i)=>{
    const a=Math.floor(i*rate/fps),b=Math.min(pcm.length,Math.floor((i+1)*rate/fps))
    let energy=0
    for(let j=a;j<b;j++) energy+=pcm[j]*pcm[j]
    const rms=Math.sqrt(energy/(b-a))
    if (!Number.isFinite(rms)) throw new RangeError('Invalid sample')
    v+=(rms-v)*(1-Math.exp(-1/(fps*(rms>v?attack:release))))
    return v
  })
  return {bins,at:t=>bins[Math.floor(t*fps)]??0}
}

export function wave(pcm,rate=48000) {
  if (!Number.isInteger(rate) || rate<=0 || rate>192000 || !pcm.length) throw new RangeError('Invalid audio')
  const data=new Uint8Array(44+2*pcm.length), view=new DataView(data.buffer)
  for(const [i,name] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]) data.set(new TextEncoder().encode(name),i)
  for(const [i,v] of [[4,data.length-8],[16,16],[24,rate],[28,2*rate],[40,data.length-44]]) view.setUint32(i,v,true)
  for(const [i,v] of [[20,1],[22,1],[32,2],[34,16]]) view.setUint16(i,v,true)
  pcm.forEach((x,i)=>{
    if (!Number.isFinite(x)) throw new RangeError('Invalid sample')
    view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,x))*32767),true)
  })
  return data
}
