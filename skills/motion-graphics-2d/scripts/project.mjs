import { catalog, drawScene, board, pcm } from './atelier.mjs'
import { watchPose } from './nocturne.mjs'
import { styles } from './motion-styles.mjs'
import { envelope } from './type-sound.mjs'

export const version='2.2.0'
export const formats={'960x540':'Landscape','512x512':'Avatar','1200x400':'Wide banner','1500x600':'Profile','540x960':'Portrait'}
export const defaultCues=board.shots.slice(1).map(s=>s.start/board.duration)
export const rates=[24,25,30,50,60]
export const cameras=['locked','push','slide','drift']
export const chapters=['Rise','Unfold','Hold','Return']
const cuts=[0,...defaultCues,1]
const range=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b
const string=(s,max)=>typeof s==='string'&&s.length<=max
// Preserve old unqualified scene B keys. Qualify only collisions in later groups.
export const scenes=new Map()
export const keys={}
for(const [group,ids] of Object.entries(catalog)){
  keys[group]=ids.map(id=>{
    const key=scenes.has(id)?group.toLowerCase()+'-'+id:id
    scenes.set(key,{group,id})
    return key
  })
}
export const groupOf=key=>scenes.get(key)?.group
export const keyOf=s=>keys[s.group][catalog[s.group].indexOf(s.id)]
const known=key=>scenes.has(key)

// Settings are inert data. Reconstruct the object using only accepted fields.
export function project(recipe){
  if(!recipe || typeof recipe!=='object'||Array.isArray(recipe))throw new TypeError('Expected a settings object')
  const {
    version:v=version,group,id,size='960x540',ease='smooth',amount=1,fx=null,seed=31,
    caption='على جناح الريح',rtl=true,cut='ink',accent='#f54b24',opacity=1,wind=1,
    camera='locked',zoom=1,pan=0,duration=4,fps=30,cues=defaultCues,artwork='',
    compare=false,other='red-migration',circle=false,track='',samples=null
  }=recipe
  if(![version,'2.1.0','2.0.0'].includes(v))throw new Error('Unsupported project version')
  if(!Object.hasOwn(catalog,group)||!catalog[group].includes(id)||!known(other)||
     !styles.includes(ease)||!catalog.Transition.includes(cut)||!(fx===null||catalog.Effects.includes(fx)))
    throw new Error('Choose an existing scene, transition, effect and timing curve')
  if(!Object.hasOwn(formats,size)||!rates.includes(fps)||!Number.isInteger(duration)||!range(duration,2,10))
    throw new Error('Invalid format, duration or frame rate')
  if(!Array.isArray(cues)||cues.length!==3||cues.some((x,i)=>!range(x,.05,.95)||x-(cues[i-1]??0)<.049999))
    throw new Error('Order the three cue markers at least 5% apart')
  if(!range(amount,0,2)||!range(wind,0,2)||!range(opacity,0,1)||!Number.isSafeInteger(seed)||
     !range(seed,0,99999)||!range(zoom,1,1.5)||!range(pan,-1,1)||!cameras.includes(camera))
    throw new Error('Invalid layer, camera or seed')
  if(![rtl,compare,circle].every(x=>typeof x==='boolean') || !string(caption,64)||!caption.trim()||
     !string(artwork,512)||!string(track,512)||!string(accent,7)||!/^#[a-f0-9]{6}$/i.test(accent))
    throw new Error('Check the caption, colour or file name')
  if(samples!==null && (!Array.isArray(samples)||samples.length!==64000||!samples.every(n=>Number.isInteger(n)&&range(n,-32767,32767))))
    throw new Error('Invalid audio. Expected four seconds at 16 kHz')
  return {version,group,id,other,compare,circle,size,ease,amount,fx,opacity,seed,wind,cut,caption,rtl,accent,camera,
    zoom,pan,duration,fps,cues:[...cues],artwork,track,samples}
}

// Piecewise linear mapping keeps beat and sound coordinates identical.
export function retime(u,cues){
  if(!Number.isFinite(u))throw new RangeError('Invalid time')
  if(u<=0)return 0
  if(u>=1)return 1
  let i=0
  while(i<3&&u>=cues[i])i++
  const a=cues[i-1]??0,b=cues[i]??1
  return cuts[i]+(cuts[i+1]-cuts[i])*(u-a)/(b-a)
}
export function localTrack(input,rate){
  if(!Number.isFinite(rate)||rate<1||!input.length)throw new Error('No audio samples')
  return Array.from({length:64000},(_,i)=>{
    const a=Math.floor(i*rate/16000),b=Math.min(input.length,Math.max(a+1,Math.floor((i+1)*rate/16000)))
    let sum=0
    if(a>=input.length)return 0
    for(let j=a;j<b;j++)sum+=input[j]
    const fade=Math.min(1,i/80,(Math.min(64000,input.length*16000/rate)-i-1)/160)
    return Math.round(Math.max(-1,Math.min(1,sum/(b-a)))*Math.max(0,fade)*32767)
  })
}
export function soundtrack(s){
  const source=s.samples?Float32Array.from(s.samples,n=>n/32767):pcm
  const level=envelope(source,source.length/4)
  const out=new Float32Array(48000*s.duration)
  for(let i=0;i<out.length;i++){
    const x=retime(i/out.length,s.cues)*source.length, a=Math.floor(x)
    out[i]=source[a]+((source[a+1]??0)-source[a])*(x-a)
  }
  return {out,level}
}
export function transform(s,u,w,h){
  const angle=2*Math.PI*u, lift=.5-.5*Math.cos(angle)
  const push=s.camera==='push'||s.camera==='drift'
  const slide=s.camera==='slide'||s.camera==='drift'
  const scale=s.zoom+(push?.17*lift:0)+(slide?.14:0)
  const x=Math.max(-1,Math.min(1,s.pan+(slide?.86*Math.sin(angle):0)))*w*(scale-1)*.49
  return {scale,x,y:s.camera==='drift'?.032*h*Math.sin(2*angle):0}
}
export function frame(ctx,s,seconds,{image=null,level,alternate=false}={}){
  const {id,group}=alternate?scenes.get(s.other):s
  const w=ctx.canvas.width,h=ctx.canvas.height
  const u=retime(((seconds%s.duration)+s.duration)%s.duration/s.duration,s.cues)
  const {scale,x,y}=transform(s,u,w,h)
  ctx.save()
  try{
    ctx.translate(w/2+x,h/2+y);ctx.scale(scale,scale);ctx.translate(-w/2,-h/2)
    drawScene(ctx,w,h,u*4,{...s,id,group,image,level})
  }finally{ctx.restore()}
}

// Inset polygon in local hood space. Account for both actor and stage transforms.
export function matteTrack(s){
  if(s.id!=='night-watch')throw new Error('This automatic matte belongs to Night watch')
  const [w,h]=s.size.split('x').map(Number)
  const unit=Math.min(w/408,h/360)
  const polygon=[[0,-52],[39,-28],[47,-12],[35,12],[0,44],[-35,12],[-47,-12],[-39,-28]]
  return Array.from({length:s.duration*s.fps},(_,i)=>{
    const u=retime(i/(s.duration*s.fps),s.cues)
    const p=watchPose(u,s.amount),camera=transform(s,u,w,h)
    const a=Math.sin(p.angle),b=Math.cos(p.angle)
    return polygon.map(([x,y])=>[
      w/2+camera.x+camera.scale*unit*(p.x+p.scale*(x*b-y*a)),
      h/2+camera.y+camera.scale*unit*(p.y+p.scale*(x*a+y*b))
    ])
  })
}
