import { smooth, progress } from './motion.mjs'
import { hash } from './effects.mjs'

export const transitions=Object.freeze(['match-cut','shape-morph','liquid','ink','smoke','whip-pan','zoom-through','portal','occlusion','particles','sweep','shatter','cloth','continuous-loop'])
const tau=2*Math.PI

// Match winding and starting landmark before interpolating contours.
export function morph(a,b,u) {
  if (a.length!==b.length || a.length<3 || !Number.isFinite(u)) throw new RangeError('Match contour lengths')
  return a.map((p,i)=>{
    if (p.length!==2 || b[i].length!==2 || ![...p,...b[i]].every(Number.isFinite)) throw new RangeError('Invalid vertex')
    return p.map((x,j)=>x+(b[i][j]-x)*u)
  })
}

function layer(ctx,draw,x=0,y=0,k=1,alpha=1,mask=null) {
  ctx.save()
  try {
    if(mask) {ctx.beginPath();mask(ctx);ctx.clip()}
    ctx.translate(x,y);ctx.scale(k,k);ctx.globalAlpha*=alpha
    draw(ctx)
  } finally {ctx.restore()}
}

// The origin is the centre. Both callbacks paint a complete scene, including its background.
export function transition(ctx,kind,u,w,h,from,to,{accent='#ff622c'}={}) {
  if (!transitions.includes(kind) || ![u,w,h].every(Number.isFinite) || w<=0 || h<=0)
    throw new RangeError('Invalid transition')
  const q=smooth(progress(u,0,1)), r=Math.hypot(w,h)/2
  if (q===0 || q===1 || kind==='match-cut') return layer(ctx,q<.5?from:to)
  if (kind==='whip-pan'){
    layer(ctx,from,-q*w); layer(ctx,to,w*(1-q)); return
  }
  if (kind==='zoom-through'){
    layer(ctx,from,0,0,1+q*6)
    layer(ctx,to,0,0,2-q,smooth(progress(q,.22,.58))); return
  }
  if (kind==='occlusion'){
    layer(ctx,q<.5?from:to)
    ctx.save();ctx.fillStyle=accent;ctx.fillRect(w*(2.2*q-1.7),-h/2,w*1.2,h);ctx.restore();return
  }
  if (kind==='shatter'){
    layer(ctx,to)
    for(let i=0;i<22;i++){
      const a=i*tau/22,b=(i+1)*tau/22,d=q*r*(1.6+hash(i))
      const x=d*Math.cos(a),y=d*Math.sin(a)
      layer(ctx,from,x,y,1,1-q,c=>{
        c.moveTo(x,y)
        for(const v of [a,b]) c.lineTo(x+2*r*Math.cos(v),y+2*r*Math.sin(v))
      })
    }
    return
  }
  layer(ctx,from)
  if(kind==='continuous-loop' || kind==='smoke'){
    layer(ctx,to,0,0,1,q)
    if(kind==='smoke'){
      ctx.save();ctx.globalAlpha*=Math.sin(q*Math.PI)*.38
      for(let i=0;i<18;i++){
        const x=(hash(i)-.5)*w,y=(hash(i+20)-q)*h,s=h*(.12+.3*hash(i+50))
        const g=ctx.createRadialGradient(x,y,0,x,y,s)
        g.addColorStop(0,accent);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-s,y-s,2*s,2*s)
      }
      ctx.restore()
    }
    return
  }
  layer(ctx,to,0,0,1,1,c=>{
    if (kind==='portal') c.arc(0,0,q*r,0,tau)
    if (kind==='sweep') c.rect(-w/2,-h/2,w*q,h)
    if (kind==='liquid' || kind==='cloth'){
      c.moveTo(-w/2,-h/2)
      for(let i=0;i<=80;i++){
        const v=i/80
        const f=kind==='cloth' ? .095*Math.sin(11*v+q*5)+.022*Math.sin(32*v) : .065*Math.sin(6*v+q*4)+.04*Math.sin(19*v-q*6)
        c.lineTo(w*(q-.5+Math.sin(Math.PI*q)*f),h*(v-.5))
      }
      c.lineTo(-w/2,h/2)
    }
    if (kind==='shape-morph'){
      const path=Array.from({length:48},(_,i)=>[Math.cos(tau*i/48),Math.sin(tau*i/48)])
      const square=path.map(([x,y])=>[x/Math.max(Math.abs(x),Math.abs(y)),y/Math.max(Math.abs(x),Math.abs(y))])
      for(const [x,y] of morph(path,square,q)) c.lineTo(w*x*q/2,h*y*q/2)
    }
    if (kind==='ink'){
      for(let i=0;i<30;i++){
        const x=(hash(11+i)-.5)*w*.68,y=(hash(243+i)-.5)*h*.65
        const s=r*(i===0?q:progress(q,hash(i)*.4,.55)*(.12+.24*hash(i+3)))
        c.moveTo((i?x:0)+s,i?y:0); c.arc(i?x:0,i?y:0,s,0,tau)
      }
    }
    if (kind==='particles'){
      const dx=w/24,dy=h/14
      for(let i=0;i<336;i++){
        const s=smooth(progress(q,.72*hash(i+81),.28))
        const x=(i%24-11.5)*dx,y=(Math.floor(i/24)-6.5)*dy
        c.rect(x-s*(dx+.6)/2,y-s*(dy+.6)/2,s*(dx+.6),s*(dy+.6))
      }
    }
  })
}
