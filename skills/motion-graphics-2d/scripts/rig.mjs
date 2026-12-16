import { phase } from './motion.mjs'

const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
const turn = ([x,y], a) => [x*Math.cos(a)-y*Math.sin(a), x*Math.sin(a)+y*Math.cos(a)]
const add = ([x,y],[u,v]) => [x+u,y+v]

// Parent-first local rotations. Child offsets are relative to the parent tip.
export function skeleton(bones, angles={}) {
  const poses = Object.create(null)
  for (const {id,parent,offset=[0,0],angle=0,length=0} of bones) {
    const base = parent == null ? {tip:[0,0], angle:0} : poses[parent]
    const delta = Object.hasOwn(angles,id) ? angles[id] : 0
    if (!base || typeof id!=='string' || !id || poses[id] || !point(offset) ||
        ![angle,delta,length].every(Number.isFinite) || length<0) throw new RangeError('Invalid bone or parent order')
    const root = add(base.tip,turn(offset,base.angle)), a = angle + delta + base.angle
    poses[id] = {root, angle:a, tip:add(root,turn([length,0],a))}
  }
  return poses
}

// Analytic two-link IK. Keep both bones at rest length even outside the reach annulus.
export function reach(root, target, a, b, bend=1) {
  if (!point(root) || !point(target) || ![a,b].every(n=>Number.isFinite(n)&&n>0) ||
      ![1,-1].includes(bend)) throw new RangeError('Invalid chain')
  const [x,y]=root, dx=target[0]-x, dy=target[1]-y, d=Math.hypot(dx,dy)
  const r=Math.min(a+b,Math.max(Math.abs(a-b),d)), heading=Math.atan2(dy,dx)
  const cos=r===0 ? 0 : (a*a+r*r-b*b)/(2*a*r)
  const angle=heading+bend*Math.acos(Math.max(-1,Math.min(1,cos)))
  const joint=add(root,turn([a,0],angle)), tip=add(root,turn([r,0],heading))
  return {root:[x,y],joint,tip,clamped:r!==d,angle,forearm:Math.atan2(tip[1]-joint[1],tip[0]-joint[0])}
}

// Inverse bind at rest, then linear blend of posed vertices. Triangles keep their original indices.
export function skin(vertices, rest, pose) {
  return vertices.map(({xy,weights})=>{
    if (!point(xy)) throw new RangeError('Invalid vertex')
    let x=0,y=0,sum=0
    for (const [id,w] of Object.entries(weights)) {
      const a=rest[id], b=pose[id]
      if (!a || !b || !Number.isFinite(w) || w<0) throw new RangeError('Invalid influence')
      const local=turn([xy[0]-a.root[0],xy[1]-a.root[1]],-a.angle)
      const p=add(b.root,turn(local,b.angle))
      x+=w*p[0]; y+=w*p[1]; sum+=w
    }
    if (!sum) throw new RangeError('Unweighted vertex')
    return [x/sum,y/sum]
  })
}

export function portrait(t,{duration=4,faceless=false,expression=0}={}) {
  if (!Number.isFinite(expression) || Math.abs(expression)>1) throw new RangeError('Expected expression from -1 to 1')
  const k=phase(t,duration)*2*Math.PI, breath=Math.sin(k)
  const head={rise:3*breath, tilt:.075*Math.sin(k-.5), hair:.21*Math.sin(k-1.1)+.05*Math.sin(3*k)}
  // No face callbacks or eye markers when the hood is protected.
  if (faceless) return {head,face:null}
  const blink=Math.exp(180*(Math.cos(k-4.3)-1))
  return {head,face:{open:(1-.98*blink)*(1+expression*.12), gaze:[3*Math.sin(k),Math.cos(2*k)], smile:expression}}
}
