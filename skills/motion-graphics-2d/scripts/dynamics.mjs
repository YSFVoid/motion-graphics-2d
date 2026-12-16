const valid = n=>Number.isFinite(n) && n>0

// Unit step, zero initial velocity. Frequency in radians per second.
export function spring(t, omega=12, damping=.65) {
  if (!valid(omega) || !Number.isFinite(t) || t<0 || !Number.isFinite(damping) || damping<0)
    throw new RangeError('Invalid oscillator')
  const x=t*omega, z=damping
  if (Math.abs(z-1)<1e-6) return 1-(1+x)*Math.exp(-x)
  const d=Math.sqrt(Math.abs(1-z*z))
  if (z<1) return 1-Math.exp(-z*x)*(Math.cos(d*x)+z*Math.sin(d*x)/d)
  return 1-((z+d)*Math.exp(-x/(z+d))-(z-d)*Math.exp(-(z+d)*x))/(2*d)
}

export function wind(t,x,y,strength=120) {
  return [strength*(Math.sin(t*2+x*.02)+.32*Math.sin(t*7+y*.07)), strength*.19*Math.cos(4*t+x*.06)]
}

// Verlet particles with positional constraints. Use one column for a pendulum or braid.
// Diagonals and cross braces resist shearing. Pins are kinematic.
export function fabric({cols=1,rows=9,gap=12,pins=[0],softness=0,braced=false}={}) {
  if (![cols,rows].every(n=>Number.isSafeInteger(n)&&n>=1) || cols*rows>10000 || !valid(gap) ||
      !Number.isFinite(softness) || softness<0 || softness>=1 ||
      !pins.every(i=>Number.isInteger(i)&&i>=0&&i<cols*rows)) throw new RangeError('Invalid lattice')
  const fixed=new Set(pins), edges=[]
  const p=Array.from({length:rows*cols},(_,i)=>{
    const x=i%cols,y=Math.floor(i/cols)
    if (x) edges.push([i-1,i,gap])
    if (y) edges.push([i-cols,i,gap])
    if (braced && x && y) edges.push([i-cols-1,i,gap*Math.SQRT2],[i-cols,i-1,gap*Math.SQRT2])
    return [x*gap,y*gap]
  })
  const snapshot=()=>p.map(v=>v.slice())
  let old=snapshot()
  function step(dt,{pin,force=()=>[0,400],drag=.012,iterations=8,colliders=[],floor=Infinity}={}) {
    if (!valid(dt) || dt>1/20 || !Number.isInteger(iterations) || iterations<1 || iterations>100 ||
        !(drag>=0&&drag<=1) || !(Number.isFinite(floor)||floor===Infinity) ||
        !colliders.every(([x,y,r])=>Number.isFinite(x)&&Number.isFinite(y)&&valid(r))) throw new RangeError('Invalid solver settings')
    const prev=snapshot()
    for (const [i,[x,y]] of prev.entries()) {
      const [u,v]=fixed.has(i) ? (pin ? pin(i) : [x,y]) : force(x,y,i)
      if (![u,v].every(Number.isFinite)) throw new RangeError('Invalid force or pin')
      p[i]=fixed.has(i) ? [u,v] : [x+(x-old[i][0])*(1-drag)+u*dt*dt,y+(y-old[i][1])*(1-drag)+v*dt*dt]
    }
    old=prev
    for (let k=0;k<iterations;k++) {
      for (const [i,j,l] of edges) {
        const a=p[i],b=p[j],wa=+!fixed.has(i),wb=+!fixed.has(j)
        if (!(wa+wb)) continue
        const x=b[0]-a[0], y=b[1]-a[1], d=Math.hypot(x,y)
        if (!d) continue
        const q=(1-softness)*(d-l)/d/(wa+wb)
        a[0]+=x*q*wa; a[1]+=y*q*wa; b[0]-=x*q*wb; b[1]-=y*q*wb
      }
      for (const [i,a] of p.entries()) if (!fixed.has(i)) {
        for (const [x,y,r] of colliders) {
          const dx=a[0]-x,dy=a[1]-y,d=Math.hypot(dx,dy)
          if (d<r) {a[0]=x+(d?r*dx/d:r); a[1]=y+(d?r*dy/d:0)}
        }
        a[1]=Math.min(a[1],floor)
      }
    }
    return snapshot()
  }
  return {step,snapshot}
}

// Neighbour velocities are read from the same instant for every bird.
export function flock(birds,dt,radius=60,speed=80) {
  if (![dt,radius,speed].every(valid) || !birds.every(b=>b.length===4&&b.every(Number.isFinite)))
    throw new RangeError('Invalid flock')
  return birds.map(([x,y,vx,vy],i)=>{
    let ax=0,ay=0,n=0
    for (const [j,[u,v,s,t]] of birds.entries()) {
      const d=Math.hypot(u-x,v-y)
      if (i===j || d>=radius) continue
      const pull=1-(radius*.36/Math.max(.01,d))**2
      ax+=s-vx+(u-x)*pull; ay+=t-vy+(v-y)*pull; n++
    }
    vx+=ax*dt/(n||1); vy+=ay*dt/(n||1)
    const m=Math.max(1,Math.hypot(vx,vy)/speed)
    return [x+dt*vx/m,y+dt*vy/m,vx/m,vy/m]
  })
}
