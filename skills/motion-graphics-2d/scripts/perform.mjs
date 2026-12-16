import { phase, progress, smooth } from './motion.mjs'
import { timing, detents, stagger } from './motion-styles.mjs'
import { hash } from './effects.mjs'
import { transition } from './cuts.mjs'
import { spring } from './dynamics.mjs'

export const performances=Object.freeze(['liquid','elastic','magnetic','particle-morph','ink','paper-cutout','hand-drawn','stop-motion','mechanical','organic','cinematic','glitch','light-painting','silhouette','smoke-dissolve','kinetic-type'])

export function motionPose(id,t,{duration=4,ease='smooth',amount=1}={}) {
  if(!performances.includes(id) || !Number.isFinite(amount) || amount<0 || amount>2) throw new RangeError('Invalid performance')
  const f=phase(t,duration), u=progress(Math.min(f,1-f),.045,.34)
  const q=timing(ease,u), pulse=Math.sin(Math.PI*u)**2
  let x=q,y=0,angle=0,sx=1,sy=1
  switch(id){
    case 'liquid': sx+=.36*pulse;sy=1/sx;y=-.36*pulse;break
    case 'elastic': x=q+(spring(u*1.1,13,.36)-smooth(u))*smooth(1-progress(u,.7,.3)); sy+=.17*pulse; sx=1/sy;break
    case 'magnetic': x=detents(q,[0,.17,.67,1],.32);angle=.16*Math.sin(6*Math.PI*x);break
    case 'hand-drawn': {
      const n=Math.floor(f*48)
      x=timing(ease,Math.round(u*16)/16); y=pulse*.09*(hash(n)-.5);angle=pulse*.24*(hash(n+4)-.5);break
    }
    case 'stop-motion': x=Math.round(q*8)/8;y=-.24*Math.abs(Math.sin(x*4*Math.PI));angle=.22*Math.sin(x*4*Math.PI);break
    case 'mechanical': x=detents(q,[0,.5,1],.17);angle=2*Math.PI*x; break
    case 'organic': y=-.39*pulse;angle=-.23*Math.sin(2*Math.PI*u);sy+=.07*pulse;break
    case 'cinematic': sx=sy=1+.27*pulse;y=.18*pulse;break
    case 'paper-cutout': angle=-.32*pulse; y=-.29*pulse;break
    case 'glitch': x=Math.round(q*12)/12;break
    case 'silhouette': sx=sy=1-.23*pulse;break
  }
  return {u,q,pulse,dx:(x*2-1)*amount,dy:y*amount,angle:angle*amount,sx,sy}
}

// paint(ctx) is centred inside a square of side size. The same painter is used at rest.
export function perform(ctx,id,t,paint,{size=130,travel=110,accent='#ff612c',...opts}={}) {
  if(![size,travel].every(Number.isFinite) || size<=0) throw new RangeError('Invalid stage')
  const p=motionPose(id,t,opts), {u,q,pulse}=p, x=p.dx*travel, y=p.dy*size
  ctx.save()
  try {
    ctx.translate(x,y);ctx.rotate(p.angle);ctx.scale(p.sx,p.sy)
    if (u===0 || u===1) {paint(ctx);return p}
    if (id==='particle-morph' || id==='glitch' || id==='kinetic-type') {
      const cols=id==='particle-morph'?10:id==='kinetic-type'?5:1
      const rows=id==='particle-morph'?10:id==='glitch'?13:1
      for(let i=0;i<cols*rows;i++){
        const a=i%cols,b=Math.floor(i/cols), w=size/cols,h=size/rows
        let dx=0,dy=0
        if (id==='kinetic-type') {dx=(stagger(u,i,cols,{style:opts.ease})-q)*travel*2*(opts.amount??1);dy=-.2*size*Math.sin(Math.PI*stagger(u,i,cols))}
        if (id==='particle-morph') {dx=size*pulse*(hash(i)-.5);dy=size*pulse*(hash(i+200)-.5)}
        if (id==='glitch') dx=size*pulse*(hash(i+Math.floor(u*17)*32)-.5)*.52
        ctx.save();ctx.translate(dx,dy);ctx.beginPath();ctx.rect(a*w-size/2,b*h-size/2,w+.3,h+.3);ctx.clip()
        paint(ctx);ctx.restore()
      }
    } else if (id==='ink' || id==='smoke-dissolve'){
      transition(ctx,id==='ink'?'ink':'smoke',1-.76*pulse,size,size,()=>{},paint,{accent})
    } else {
      if (id==='light-painting'){
        ctx.save();ctx.strokeStyle=accent;ctx.shadowColor=accent;ctx.shadowBlur=9;ctx.lineCap='round'
        for(let i=1;i<=22;i++){
          const f=i/22,sign=phase(t,opts.duration??4)<.5?-1:1
          ctx.globalAlpha=pulse*(1-f);ctx.lineWidth=1+6*(1-f)
          ctx.beginPath();ctx.moveTo(sign*travel*.84*(i-1)/22,Math.sin((i-1)/6)*size*.1)
          ctx.lineTo(sign*travel*.84*f,Math.sin(i/6)*size*.1);ctx.stroke()
        }
        ctx.restore()
      }
      if (id==='silhouette') ctx.filter='brightness('+Math.max(0,1-pulse*2)+')'
      if (id==='paper-cutout') {
        ctx.shadowColor='rgba(0,0,0,.7)'; ctx.shadowOffsetY=10*pulse; ctx.shadowOffsetX=6*pulse
        ctx.scale(1-.66*pulse,1)
      }
      paint(ctx)
    }
    return p
  } finally { ctx.restore() }
}
