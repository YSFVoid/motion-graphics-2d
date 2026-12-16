// The Motion Lab study curves are authored poses, not measured UI timings.
import { phase, progress, smooth } from './motion.mjs'

function keys(points) {
  return u => {
    let i = 1
    while (i < points.length - 1 && u > points[i][0]) i++
    const [a,x] = points[i-1], [b,y] = points[i]
    return x + (y-x)*smooth((u-a)/(b-a))
  }
}

const curves = Object.freeze({
  linear: u => u,
  'ease-out': u => 1-(1-u)**3,
  smooth,
  anticipate: keys([[0,0],[.22,-.11],[1,1]]),
  'quick-snap': keys([[0,0],[.18,0],[.43,1],[1,1]]),
  overshoot: keys([[0,0],[.61,1.14],[1,1]]),
  'snappy-spring': keys([[0,0],[.31,1.12],[.5,.966],[.68,1.008],[.82,1],[1,1]]),
  'wobbly-spring': keys([[0,0],[.21,1.17],[.39,.86],[.56,1.08],[.72,.96],[.87,1.016],[1,1]]),
  stepped: u => Math.floor(6*u+1e-12)/6,
  bounce: keys([[0,0],[.43,1],[.58,.77],[.73,1],[.81,.93],[.9,1],[.94,.982],[1,1]])
})
export const styles = Object.freeze(Object.keys(curves))

// Clamp the clock only. A negative displacement is a wind-up.
export function timing(style, u) {
  if (typeof style !== 'string' || !Object.hasOwn(curves,style)) throw new RangeError('Unknown motion style: '+String(style))
  if (!Number.isFinite(u)) throw new TypeError('Expected finite progress')
  return u<=0 ? 0 : u>=1 ? 1 : curves[style](u)
}

// One timed comparison. Rest, travel, hold, return and rest.
export function cycle(t, style, { duration=5, cues=[.1,.4,.6,.9], back=style }={}) {
  if (!Array.isArray(cues) || cues.length!==4 || !cues.every(Number.isFinite))
    throw new TypeError('Pass four finite cue fractions')
  const [a,b,c,d] = cues
  if (!(0<=a && a<b && b<=c && c<d && d<=1)) throw new RangeError('Order departure, arrival, release and rest in [0,1]')
  const u=phase(t,duration)
  return timing(style,progress(u,a,b-a))-timing(back,progress(u,c,d-c))
}

// Preserve the total time when comparing a solo with a sequence.
// spread is the fraction reserved for the delay to the last start.
export function stagger(u, index, count, { spread=.44, reverse=false, style='smooth' }={}) {
  if (!Number.isSafeInteger(count) || count<1 || !Number.isSafeInteger(index) || index<0 || index>=count)
    throw new RangeError('Invalid item index or count')
  if (!Number.isFinite(spread) || spread<0 || spread>=1) throw new RangeError('Spread must be in [0,1)')
  if (count===1) return timing(style,u)
  const rank=reverse ? count-1-index : index
  return timing(style,progress(u,spread*rank/(count-1),1-spread))
}

// Each segment eases to rest. dwell reserves a fraction at each stop.
export function detents(u, stops, dwell=.18) {
  if (!Number.isFinite(u) || !Array.isArray(stops) || stops.length<2 || !stops.every(Number.isFinite) ||
      !Number.isFinite(dwell) || dwell<0 || dwell>=1) throw new RangeError('Invalid stops, time or dwell')
  const p=Math.max(0,Math.min(1,u))*(stops.length-1)
  const i=Math.min(stops.length-2,Math.floor(p))
  return stops[i]+(stops[i+1]-stops[i])*smooth(Math.min(1,(p-i)/(1-dwell)))
}

// Arc-length interpolation prevents a dense patch of points slowing the trace.
export function tracePath(points) {
  if (!Array.isArray(points)) throw new TypeError('Expected an array of points')
  const pts=[], lengths=[]
  let total=0
  for (const p of points) {
    if (!Array.isArray(p) || p.length!==2 || !p.every(Number.isFinite)) throw new TypeError('Expected finite [x,y]')
    if (pts.length) {
      const prev=pts.at(-1), d=Math.hypot(p[0]-prev[0],p[1]-prev[1])
      if (d===0) continue
      total+=d
    }
    lengths.push(total)
    pts.push([...p])
  }
  if (!Number.isFinite(total) || total<=0) throw new RangeError('A trace needs positive finite length')
  function at(u) {
    if (!Number.isFinite(u)) throw new TypeError('Expected finite progress')
    if (u<=0) return [...pts[0]]
    if (u>=1) return [...pts.at(-1)]
    const value=u*total
    let lo=0, hi=pts.length-1
    while (hi-lo>1) {
      const mid=Math.floor((hi+lo)/2)
      if (lengths[mid]<value) lo=mid
      else hi=mid
    }
    const f=(value-lengths[lo])/(lengths[hi]-lengths[lo])
    return pts[lo].map((v,k)=>v+(pts[hi][k]-v)*f)
  }
  function segment(a,b) {
    const start=at(a), end=at(b)
    if (a>b) return segment(b,a).reverse()
    return [start,...pts.filter((_,i)=>lengths[i]>a*total && lengths[i]<b*total).map(p=>[...p]),end]
  }
  return { length:total, at, segment }
}

// Normalized sample times. Settled means ALL later samples are inside the band.
export function measure(style,{samples=1500, tolerance=.02}={}) {
  if (!Number.isSafeInteger(samples) || samples<1 || samples>1000000 ||
      !Number.isFinite(tolerance) || tolerance<=0 || tolerance>=1) throw new RangeError('Invalid sampling options')
  let first=1, lastOutside=-1, min=0, max=1
  for (let i=0;i<=samples;i++) {
    const p=timing(style,i/samples)
    if (p>=1-tolerance) first=Math.min(first,i/samples)
    if (p<1-tolerance || p>1+tolerance) lastOutside=i
    min=Math.min(min,p); max=Math.max(max,p)
  }
  return {min,max,first,settled:(lastOutside+1)/samples}
}
