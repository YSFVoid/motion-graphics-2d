import { phase } from './motion.mjs'

export const effects=Object.freeze(['energy','fire','water','atmosphere','light','magic','destruction','digital','nature','impact'])
export function hash(i) {
  let n=Math.imul(i^0x9e3779b9,0x21f0aaad)
  n=Math.imul(n^(n>>>16),0x735a2d97)
  return ((n^(n>>>15))>>>0)/4294967296
}

// Each particle owns its birth phase. Lifetime envelopes vanish at respawn.
export function particles(kind,time,{count=60,seed=31,duration=4,radius=100}={}) {
  if (!effects.includes(kind) || !Number.isInteger(count) || count<1 || count>10000 ||
      !Number.isSafeInteger(seed) || !Number.isFinite(radius) || radius<=0) throw new RangeError('Invalid emitter')
  const t=phase(time,duration),tau=2*Math.PI
  return Array.from({length:count},(_,i)=>{
    const n=seed+i*7, a=hash(n),b=hash(n+1),c=hash(n+2)
    const burst=['impact','destruction','water'].includes(kind)
    const u=phase(t+(burst ? -.23-.08*b : c),1), k=t*tau, angle=a*tau
    const alpha=Math.sin(u*Math.PI)**.65
    let x,y,size=1+b*3,turn=angle,opacity=alpha
    switch(kind){
      case 'energy': {
        turn=angle+k+Math.sin(3*k+angle)*.14
        const r=1+.13*Math.sin(4*turn+2*k)+.05*b
        x=Math.cos(turn)*r; y=Math.sin(turn)*r*.52; break
      }
      case 'fire':
        x=(a-.5)*(1-u)+.13*Math.sin(9*u+k); y=.9-1.75*u
        size=(3+10*b)*(1-u); turn=.5*Math.cos(k+u*8); break
      case 'water':
        x=(a-.5)*3*u; y=.42-(3+2*b)*u+5*u*u; size*=1.3; break
      case 'atmosphere':
        x=3.4*u-1.7; y=(a-.5)*1.7+.15*Math.sin(7*u+angle)
        size=12+24*b; opacity*=.12; break
      case 'light':
        x=1.35*Math.sin(k)+.1*(b-.5); y=1.7*(a-.5)
        size=2+7*c; opacity*=Math.max(0,Math.cos(k))**3; break
      case 'magic':
        turn=angle+u*8; x=Math.cos(turn)*(1.32-u); y=Math.sin(turn)*(1.32-u)
        size*=1.6; opacity*=.65+.35*Math.cos(k*6+angle); break
      case 'destruction':
        x=(a-.5)*3.4*u; y=.3-3.7*b*u+3*u*u; size*=2.2; turn+=u*10; break
      case 'digital':
        x=(Math.floor(a*18)-8.5)/7; y=(Math.floor(24*u)-12)/13; break
      case 'nature':
        x=(a-.5)*2+.28*Math.cos(k+u*5); y=2.2*u-1.1; turn+=u*6; size*=1.9; break
      case 'impact': {
        const r=.25+(1.5-.55*b)*(1-(1-u)**5)
        x=Math.cos(turn)*r; y=Math.sin(turn)*r; opacity*=Math.exp(-6*u)*3; break
      }
    }
    return {x:x*radius,y:y*radius,size:size*radius/100,angle:turn,alpha:Math.min(1,opacity),depth:Math.sin(turn)}
  })
}

export function emit(ctx,kind,t,{color='#ff632c',hot='#fff4c5',pass='all',...opts}={}) {
  if (!['all','back','front'].includes(pass)) throw new RangeError('Invalid depth pass')
  const pts=particles(kind,t,opts)
  for(const [i,p] of pts.entries()){
    if ((pass==='back' && p.depth>=0) || (pass==='front' && p.depth<0) || p.alpha<.004) continue
    ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.angle); ctx.scale(p.size,p.size)
    ctx.globalAlpha*=p.alpha; ctx.fillStyle=i%5===0 ? hot : color
    ctx.beginPath()
    if (['atmosphere','fire','light','energy'].includes(kind)) {
      if (kind==='fire') ctx.scale(1,2.2)
      const g=ctx.createRadialGradient(0,0,0,0,0,2)
      g.addColorStop(0,kind==='atmosphere'?color:hot); g.addColorStop(.35,color); g.addColorStop(1,'transparent')
      ctx.fillStyle=g; ctx.arc(0,0,2,0,2*Math.PI)
    } else if (kind==='magic') {
      for(let j=0;j<8;j++){
        const r=j%2?.25:1.5
        ctx.lineTo(r*Math.cos(j*Math.PI/4),r*Math.sin(j*Math.PI/4))
      }
    } else if (kind==='digital') ctx.rect(-.5,-.5,1,1)
    else if (kind==='water') ctx.arc(0,0,1,0,2*Math.PI)
    else if (kind==='nature') {
      ctx.moveTo(-1,0);ctx.quadraticCurveTo(0,-1,1,0);ctx.quadraticCurveTo(0,1,-1,0)
    } else {
      ctx.moveTo(-1,-.5); ctx.lineTo(kind==='impact'?5:1.2,0); ctx.lineTo(-.6,.65)
    }
    ctx.fill(); ctx.restore()
  }
}
