// Local Canvas 2D units. The parent transform carries the clasp, cloth and highlight.
import { phase } from './motion.mjs'
import { glint, glow } from './orbit-light.mjs'

const tau = Math.PI * 2
const { sin, cos } = Math
function saved(g, fn) {
  g.save()
  try { fn() } finally { g.restore() }
}
function angle(t, duration, cycles) {
  if (!Number.isInteger(cycles)) throw new RangeError('Use whole turns for a closed loop')
  return tau * phase(t,duration) * cycles
}

// Cubic segments start and finish at the same pin. A negative reach trails left.
export function folds(t, {
  duration=5, pin=[0,0], reach=-1100, drop=307, amplitude=25, count=6,
  gap=10, lag=.51, cycles=2
} = {}) {
  if (!Array.isArray(pin) || pin.length!==2 || ![...pin,reach,drop,amplitude,gap,lag].every(Number.isFinite) ||
      !reach || !Number.isInteger(count) || count<1 || count>64) throw new RangeError('Invalid fold geometry')
  const a=angle(t,duration,cycles), [x,y]=pin
  return Array.from({length:count}, (_,i) => {
    const wave=amplitude*sin(a-i*lag), m=gap*i
    const end=x+reach*(1+.054*i)
    return {
      start:[x,y],
      out:[x+.14*reach,y-.088*drop+m, x+.37*reach,y+.76*drop+1.6*wave+m, end,y+drop+6*wave+2*m],
      back:[x+.39*reach,y+.98*drop+1.6*wave+m, x+.075*reach,y+.07*drop+m, x,y]
    }
  })
}

export function drawFolds(g, curves, { colors=['#8c1722','#22151c'], edge='#bf6458', width=1.6 } = {}) {
  if (!colors.length || !Number.isFinite(width) || width<0) throw new RangeError('Invalid fold palette or width')
  saved(g, () => {
    g.lineJoin='round'
    curves.forEach(({start,out,back},i) => {
      g.beginPath(); g.moveTo(...start); g.bezierCurveTo(...out); g.bezierCurveTo(...back)
      g.closePath(); g.fillStyle=colors[i%colors.length]; g.fill()
      if (width && edge) { g.strokeStyle=edge; g.lineWidth=width; g.stroke() }
    })
  })
}

export function claspLight(g, t, x, y, {
  duration=5, cycles=2, offset=1, radius=32, color='#ffd49c', tilt=.38
} = {}) {
  const pulse=(.5+.5*cos(angle(t,duration,cycles)-offset))**12
  glint(g,x,y,radius*pulse,color,tilt)
  return pulse
}

// Place before the subject. The inherited opacity also controls the arc tails.
export function halo(g,t,x,y,r,{
  duration=5, turns=1, disc='#a60d20', ring='#a53239', light='#ffaf78', lights=2
} = {}) {
  if (![x,y,r].every(Number.isFinite) || r<=0 || !Number.isInteger(lights) || lights<0 || lights>16)
    throw new RangeError('Invalid halo geometry')
  const a=angle(t,duration,turns)
  saved(g, () => {
    g.translate(x,y); g.rotate(.084*sin(a))
    if (disc) {
      g.beginPath(); g.arc(0,0,.953*r,0,tau); g.fillStyle=disc; g.fill()
    }
    for (let i=0;i<3;i++) {
      g.beginPath(); g.arc(0,0,r*(1.05+.04*i),0,tau)
      g.strokeStyle=ring; g.lineWidth=.003*r; g.stroke()
    }
    const base=g.globalAlpha, R=1.05*r
    for (let i=0;i<lights;i++) {
      const q=a+.18*sin(a)+tau*i/lights, dir=Math.sign(turns)||1
      for (let j=0;j<45;j++) {
        const b=q-dir*.021*j
        g.beginPath(); g.arc(0,0,R,b-dir*.022,b,dir<0)
        g.strokeStyle=light; g.globalAlpha=base*.92*(1-j/45)**2
        g.lineWidth=.008*r; g.stroke()
      }
      g.globalAlpha=base
      const X=R*cos(q), Y=R*sin(q), L=r*(.12+.035*sin(3*a))
      glow(g,X,Y,L,light,.58); glint(g,X,Y,L*.46,light,q)
    }
  })
}

// Stable per-particle samples. Each ember disappears at its own wrap.
export function embers(g,t,w,h,{duration=5,count=74,seed=0,drift=41,color='#ef6754'}={}) {
  if (![w,h,seed,drift].every(Number.isFinite) || w<=0 || h<=0 || !Number.isInteger(count) || count<0)
    throw new RangeError('Invalid ember field')
  const u=phase(t,duration)
  const rand=j=>{ const v=sin((j+seed)*163.78+23)*24377.3; return v-Math.floor(v) }
  saved(g, () => {
    const base=g.globalAlpha
    g.strokeStyle=color
    for (let j=0;j<count;j++) {
      const v=(rand(j+160)+u)%1, fade=sin(Math.PI*v)**2
      const x=w*rand(453+j)+sin(v*tau+rand(j)*6)*drift, y=h*(1-v), s=(1+3*rand(j+4))*fade
      if (fade < .0001) continue
      g.globalAlpha=base*fade; g.lineWidth=.67*s
      g.beginPath(); g.moveTo(x,y); g.lineTo(x+s*1.3,y-s*2); g.stroke()
    }
  })
}
