// Cubic Hermite animation in screen coordinates. Pure JS, no renderer dependency.
const TAU = 2 * Math.PI
const wrap = (v, n) => v - n * Math.floor(v / n)
const mix = (a,b,u) => a+(b-a)*u
const smooth = u => u*u*(3-2*u)
const radians = degrees => degrees * Math.PI / 180
const turn = delta => Math.atan2(Math.sin(delta), Math.cos(delta))
const valid = (row,n) => Array.isArray(row) && row.length===n && row.every(Number.isFinite)

export function createOrbit(rows, options = {}) {
  if (!Array.isArray(rows) || rows.length < 2) throw new TypeError('Supply at least two knots')
  const keys = rows.map((row,i) => {
    if (!valid(row,7)) throw new TypeError('Each knot needs seven finite numbers')
    if ((i===0 ? row[0]!==0 : row[0]<=rows[i-1][0]) || row[4]<0 ||
        Math.abs(row[5])>1 || Math.abs(row[6])>1) throw new RangeError('Invalid time, speed, depth or bank')
    return [...row]
  })
  const last = keys.at(-1), span = last[0]
  if ([1,2,4,5,6].some(j => Math.abs(last[j]-keys[0][j])>1e-7) ||
      Math.abs(turn(radians(last[3]-keys[0][3])))>1e-7)
    throw new RangeError('Close the orbit with matching position, heading, speed, depth and bank')
  const {duration=span, depthScale=.34, bob=0, smoothing=.060, holdHeading=[], thrust=null} = options
  if (![duration,depthScale,bob,smoothing].every(Number.isFinite) ||
      duration<=0 || depthScale<0 || depthScale>=1 || smoothing<0 || smoothing>span)
    throw new RangeError('Invalid duration, depthScale, bob or smoothing')
  if (!Array.isArray(holdHeading) || holdHeading.some(h=>!valid(h,3) || h[0]<0 || h[1]>span || h[1]<h[0]))
    throw new RangeError('Use [from,to,degrees] for each attitude hold')
  if (thrust!==null && (!valid(thrust,4) || !(0<=thrust[0] && thrust[0]<thrust[1] &&
      thrust[1]<=thrust[2] && thrust[2]<thrust[3] && thrust[3]<=span)))
    throw new RangeError('Thrust needs four ordered cue times within the source duration')
  const holds=holdHeading.map(h=>[...h]), cues=thrust?.slice()
  function raw(t) {
    let k=1
    while (k<keys.length-1 && t>keys[k][0]) k++
    const a=keys[k-1],b=keys[k],dt=b[0]-a[0],u=(t-a[0])/dt,v=1-u,h=smooth(u)
    const aa=radians(a[3]), ab=radians(b[3])
    function axis(j,trig) {
      const va=dt*a[4]*trig(aa),vb=dt*b[4]*trig(ab)
      return [mix(a[j],b[j],h)+u*v*(v*va-u*vb),
        (6*u*v*(b[j]-a[j])+v*(1-3*u)*va+u*(3*u-2)*vb)/dt]
    }
    const [x,dx]=axis(1,Math.cos),[y,dy]=axis(2,Math.sin)
    const speed=Math.hypot(dx,dy)
    const hold=holds.find(([start,end])=>t>=start && t<=end)
    const angle=hold ? radians(hold[2]) : speed<1e-7 ? aa+h*turn(ab-aa) : Math.atan2(dy,dx)
    const z=mix(a[5],b[5],h)
    return {x,y,angle,z,bank:mix(a[6],b[6],h),scale:1+depthScale*z,speed:speed*span/duration}
  }
  // Unwrap before smoothing. Preserve full turns when filtering across the seam.
  const n=Math.min(30000,Math.max(128,Math.ceil(span*100)))
  const angles=[raw(0).angle]
  for (let i=1;i<=n;i++) {
    const prev=angles[i-1]
    angles.push(prev+turn(raw(i*span/n).angle-prev))
  }
  const winding=TAU*Math.round((angles[n]-angles[0])/TAU)
  const sigma=smoothing*n/span
  const radius=Math.min(Math.ceil(3*sigma),n)
  const stride=Math.max(1,Math.ceil(radius/72))
  const taps=[]
  let weight=0
  for(let j=-Math.floor(radius/stride)*stride;j<=radius;j+=stride){
    const w=sigma ? Math.exp(-.5*(j/sigma)**2) : 1
    taps.push([j,w]); weight+=w
  }
  const filtered=angles.map((_,i)=>{
    let total=0
    for(const [j,w] of taps){
      const index=i+j
      total+=w*(angles[wrap(index,n)]+Math.floor(index/n)*winding)
    }
    return total/weight
  })
  function pose(seconds) {
    if(!Number.isFinite(seconds)) throw new TypeError('Expected finite seconds')
    const phase=wrap(seconds,duration)/duration
    const t=phase*span, p=raw(t), idx=Math.min(n-1,Math.floor(phase*n))
    p.angle=mix(filtered[idx],filtered[idx+1],phase*n-idx)
    p.phase=phase
    p.bob=bob*Math.sin(phase*TAU)
    p.y+=p.bob
    p.power=1
    p.history=null
    if(cues){
      const [a,b,c,d]=cues
      p.history=Math.max(0,t-a)*duration/span
      p.power=t<=a || t>=d ? 0 : t<b ? smooth((t-a)/(b-a)) : t<=c ? 1 : 1-smooth((t-c)/(d-c))
    }
    return p
  }
  return {duration,pose}
}

// Outline vertices use the subject's local frame facing +X. Include the nose and both fins.
export function auditCrop(track, outline, crop, samples = Math.max(480,Math.ceil(track.duration*100))) {
  if (!Array.isArray(outline) || !outline.length || !outline.every(v=>valid(v,2)) ||
      !Number.isInteger(samples) || samples<2) throw new TypeError('Expected vertices and a sample count')
  const {cx=0,cy=0,radius,width,height}=crop
  const circular=radius!==undefined
  if (![cx,cy].every(Number.isFinite) || !(circular?[radius]:[width,height]).every(x=>Number.isFinite(x)&&x>0))
    throw new RangeError('Use a positive radius or width and height')
  let minClearance=Infinity, worstTime=0, clippedSamples=0, maxTurn=0
  let prev=track.pose(-track.duration/samples)
  for(let i=0;i<samples;i++){
    const time=i*track.duration/samples,p=track.pose(time)
    const c=Math.cos(p.angle)*p.scale,s=Math.sin(p.angle)*p.scale
    let margin=Infinity
    for(const [x,y] of outline){
      const dx=p.x+x*c-y*s-cx,dy=p.y+x*s+y*c-cy
      margin=Math.min(margin,circular ? radius-Math.hypot(dx,dy)
        : Math.min(width/2-Math.abs(dx),height/2-Math.abs(dy)))
    }
    if(margin<0)clippedSamples++
    if(margin<minClearance){minClearance=margin;worstTime=time}
    maxTurn=Math.max(maxTurn,Math.abs(turn(p.angle-prev.angle))*360/TAU)
    prev=p
  }
  return {samples,clippedSamples,minClearance,worstTime,maxTurnDegreesPerSample:maxTurn}
}
