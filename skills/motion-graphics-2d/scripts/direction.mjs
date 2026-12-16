import { phase, progress } from './motion.mjs'
import { timing } from './motion-styles.mjs'

// Cut times are half-open. Each beat can carry a shot brief, camera settings and sound cues.
export function storyboard(beats) {
  if (!Array.isArray(beats) || !beats.length) throw new RangeError('Empty storyboard')
  let duration=0
  const ids=new Set()
  const shots=beats.map(beat=>{
    const {id,seconds,ease='smooth',cues=[]}=beat
    if (!id || ids.has(id) || !Number.isFinite(seconds) || seconds<=0 ||
        !cues.every(c=>Number.isFinite(c.at)&&c.at>=0&&c.at<seconds)) throw new RangeError('Invalid beat or cue')
    timing(ease,0); ids.add(id)
    const start=duration
    duration+=seconds
    return {...beat,ease,start,end:duration,cues:cues.map(c=>({...c,at:c.at+start}))}
  })
  function at(t,loop=true) {
    if (!Number.isFinite(t)) throw new TypeError('Expected finite time')
    const time=loop ? (t>=0 && t<duration?t:phase(t,duration)*duration) : Math.min(duration,Math.max(0,t))
    const shot=shots.find(s=>time<s.end) ?? shots.at(-1)
    const u=progress(time,shot.start,shot.seconds)
    return {shot,u,value:timing(shot.ease,u),seconds:time-shot.start}
  }
  return {duration,shots,at,cues:shots.flatMap(s=>s.cues).sort((a,b)=>a.at-b.at)}
}

// +z toward viewer. A camera dolly moves the near plane, zoom changes all layers.
export function project(z,{x=0,y=0,dolly=0,lens=800,zoom=1,focus=0,aperture=0,shake=0,time=0}={}) {
  if (![z,x,y,dolly,lens,zoom,focus,aperture,shake,time].every(Number.isFinite) ||
      lens<=0 || zoom<=0 || aperture<0 || lens-dolly<=Math.max(z,focus)) throw new RangeError('Check focal planes')
  const k=zoom*lens/(lens-z-dolly)
  return {scale:k,x:-(x+shake*Math.sin(time*83))*k,y:-(y+shake*Math.cos(time*107))*k,
          blur:aperture*Math.abs(k-zoom*lens/(lens-focus-dolly))}
}

export function compose(ctx,layers,camera) {
  for (const {z,draw} of [...layers].sort((a,b)=>a.z-b.z)) {
    const p=project(z,camera)
    ctx.save()
    try {
      ctx.translate(p.x,p.y); ctx.scale(p.scale,p.scale)
      if (p.blur>.05) ctx.filter='blur('+p.blur+'px)'
      draw(ctx,p)
    } finally {ctx.restore()}
  }
}

// Accumulate full opaque frames on a fresh surface. Never blur UI or type by default.
export function shutter(ctx,t,draw,{samples=5,width=1/60}={}) {
  if (!Number.isInteger(samples) || samples<1 || samples>64 || !Number.isFinite(width) || width<0)
    throw new RangeError('Invalid shutter')
  for (let i=0;i<samples;i++) {
    ctx.save()
    try {
      ctx.globalAlpha=1/(i+1)
      draw(ctx,t+width*((i+.5)/samples-.5))
    } finally {ctx.restore()}
  }
}
