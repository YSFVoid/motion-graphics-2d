// Screen coordinates, seconds at the public boundary, fractions of a loop for cues.
import { createOrbit } from './orbit.mjs'
import { smooth, progress } from './motion.mjs'

const tau = 2 * Math.PI
const ramp = (t, a, b) => smooth(progress(t, a, b - a))
const windowAt = (t, [a,b,c,d]) => ramp(t,a,b) * (1 - ramp(t,c,d))

// Pose only. A custom renderer can use the joints without the supplied bird.
export function createFlight(track, {
  spread = [.098,.156,.788,.868], rear = [.438,.482,.766,.808],
  turns = [.164,.196,.51,.544], beats = 16.35, lag = .41,
  size = .95, recession = .22
} = {}) {
  if (!track || typeof track.pose !== 'function' || !Number.isFinite(track.duration) || track.duration <= 0)
    throw new TypeError('Expected a periodic track with duration and pose(seconds)')
  const valid = a => Array.isArray(a) && a.length === 4 && a.every(Number.isFinite) &&
    0 <= a[0] && a[0] < a[1] && a[1] <= a[2] && a[2] < a[3] && a[3] <= 1
  if (!valid(spread) || (rear !== null && !valid(rear)) || (turns !== null && !valid(turns)))
    throw new RangeError('Use ordered [start, full, release, end] fractions within one cycle')
  if (![beats,lag,size,recession].every(Number.isFinite) || size <= 0 || beats <= 0 || recession < 0 || recession >= 1)
    throw new RangeError('Invalid wing or perspective parameters')
  const duration = track.duration
  const wings = [...spread], depth = rear && [...rear], turn = turns && [...turns]
  function pose(seconds) {
    if (!Number.isFinite(seconds)) throw new TypeError('Expected time in seconds')
    const p = track.pose(seconds)
    const u = p.phase
    if (![p.x,p.y,u,p.scale].every(Number.isFinite) || p.scale <= 0 || u < 0 || u >= 1)
      throw new RangeError('Track needs x, y, positive scale and phase in [0,1)')
    const lift = windowAt(u, wings), a = tau * beats * (u - wings[0])
    const facing = turn ? 1 - 2 * windowAt(u, turn) : 1
    function wing(offset) {
      const f = Math.sin(a-offset), v = Math.cos(a-offset)
      // The wrist drags through each reversal while the elbow leads.
      return { elbow: [69-18*f,-46+86*f], tip: [197+25*v,-98+113*f-57*v] }
    }
    return { ...p, lift, facing, rear: depth ? windowAt(u,depth) : 0,
      size: size * p.scale * (1 - recession * windowAt(u,[.116,.22,.428,.582])),
      roll: lift * .17 * Math.sin(18*u), near: wing(0), far: wing(lag) }
  }
  return { duration, pose }
}

// VØX reference tracks. Changing duration scales the whole performance.
export function wandererFlight(layout = 'avatar', duration = 5) {
  if (!['avatar','profile','server'].includes(layout)) throw new RangeError('Unknown flight layout')
  const wide = layout !== 'avatar'
  const dock = wide ? [897,439] : [195,751]
  const path = wide ? [
    [1.24,663,224,-143,576,.15,.2], [1.89,355,154,178,265,.4,.4],
    [2.28,276,208,66,582,.78,.12], [2.72,630,373,-2,1176,1,.2],
    [3.29,1158,280,-8,405,-.76,.2], [3.62,1213,226,188,496,-.86,.2],
    [4.01,914,310,137,473,-.32,.2]
  ] : [
    [1.24,218,321,-71,525,-.24,.12], [1.89,506,144,9,572,-.54,.2],
    [2.28,770,284,48,562,-.27,.29], [2.72,849,516,110,524,.23,.42],
    [3.29,556,587,191,621,-.77,.2], [3.87,144,539,135,410,-.26,.2]
  ]
  const rows = [[0,...dock,-92,0,0,0],[.55,...dock,-92,0,0,0],...path,
    [4.35,...dock,87,0,0,0],[5,...dock,-92,0,0,0]]
  if (layout === 'server') for (const row of rows) { row[1] -= 42; row[2] += 119 }
  const track = createOrbit(rows, {duration, depthScale:.47})
  return createFlight(track, wide ? {
    size:.76, turns:[.4028,.431,.684,.716], rear:[.534,.576,.786,.826]
  } : {})
}

function saved(g, fn) {
  g.save()
  try { fn() } finally { g.restore() }
}

// Draw the two articulated wings on opposite sides of the torso.
export function raven(g, p, {
  ink = '#100e16', shadow = '#2c232b', edge = '#b4a7a3', eye = '#f43632', feathers = 12
} = {}) {
  if (!Number.isInteger(feathers) || feathers < 1 || feathers > 64) throw new RangeError('Use 1 to 64 feathers')
  function fill(color, width = 1.5) {
    g.closePath(); g.fillStyle = color; g.fill()
    g.lineWidth = width; g.strokeStyle = edge; g.stroke()
  }
  function wing(joints, side, color) {
    if (p.lift < .001) return
    saved(g, () => {
      g.scale(p.lift*side,p.lift)
      const [ex,ey] = joints.elbow, [tx,ty] = joints.tip
      g.beginPath(); g.moveTo(-7,-5)
      g.quadraticCurveTo(ex*.6,ey,ex,ey); g.quadraticCurveTo(ex+33,ey,tx,ty)
      g.quadraticCurveTo(ex+70,ey+62,ex,ey+64); g.quadraticCurveTo(15,46,-12,17)
      fill(color)
      for (let i=0; i<feathers; i++) {
        const u=i/Math.max(1,feathers-1), fan=Math.sin(Math.PI*u)
        const x=(tx+38)*(1-u)+53*u+21*fan, y=ty*(1-u)+(ey+86)*u+48*fan
        g.beginPath(); g.moveTo(ex-20*u,ey+18*u)
        g.quadraticCurveTo(x-22,y-8,x,y)
        g.quadraticCurveTo(x-21,y+15,ex-32*u,ey+17+15*u)
        fill(i%3 ? color : shadow,.95)
      }
    })
  }
  saved(g, () => {
    g.translate(p.x,p.y); g.rotate(p.roll); g.scale(p.size,p.size)
    wing(p.far,-1,shadow)
    saved(g, () => {
      // Narrow the body through the turn. Slide the head across centre.
      g.rotate(.79*(1-p.lift)); g.scale(.54+.46*Math.abs(p.facing),1)
      const f=p.facing
      g.beginPath(); g.moveTo(0,0); g.lineTo(120*f,-4); g.lineTo(113*f,14)
      g.lineTo(62*f,11); g.lineTo(96*f,24); g.lineTo(0,14); fill(ink)
      g.beginPath(); g.ellipse(9*f,0,47,26,0,0,tau); fill(ink)
      g.beginPath(); g.arc(-35*f,-12,23,0,tau); fill(ink)
      g.beginPath(); g.moveTo(-51*f,-18); g.quadraticCurveTo(-80*f,-19,-89*f,-2)
      g.lineTo(-50*f,-7); fill(ink,1)
      g.beginPath(); g.arc(-45*f,-16,3.5,0,tau); g.fillStyle=eye; g.fill()
      if (p.lift < .95) {
        g.globalAlpha *= 1-p.lift
        for (let i=0;i<7;i++) {
          g.beginPath(); g.moveTo(-9,-18+i*4); g.lineTo(57+i*4,1+i)
          g.strokeStyle=edge; g.lineWidth=.85; g.stroke()
        }
      }
    })
    wing(p.near,1,ink)
  })
}

// Behind first, opaque subject next, then the visible part of the near pass.
// Use a final matte for protected negative space, including fully transparent holes.
export function flightLayers(g, p, subject, { bird = raven, protect } = {}) {
  if (p.rear > 0) saved(g, () => bird(g,p))
  saved(g, () => subject(g,p))
  if (p.rear < 1) saved(g, () => { g.globalAlpha *= 1-p.rear; bird(g,p) })
  if (protect) saved(g, () => protect(g,p))
}
