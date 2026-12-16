import { nocturnes,drawNight } from './nocturne.mjs'
import { phase, smooth } from './motion.mjs'
import { performances, perform } from './perform.mjs'
import { effects, emit, hash } from './effects.mjs'
import { transitions, transition } from './cuts.mjs'
import { skeleton, reach, portrait, skin } from './rig.mjs'
import { fabric, wind, flock } from './dynamics.mjs'
import { storyboard, compose } from './direction.mjs'
import { kinetic, score, envelope } from './type-sound.mjs'

export const catalog={
  Nocturne:nocturnes,
  Performance:performances,
  Transition:transitions,
  Effects:effects,
  Studies:['paper-crane','wind-tunnel','mountain-pass','arabic-type','sound-rings','storyboard']
}
export const board=storyboard([
  {id:'rise',seconds:1,cues:[{at:.08,kind:'air',length:.89,gain:.28}]},
  {id:'unfold',seconds:.8,cues:[{at:0,kind:'hit',hz:98,gain:.58},{at:.16,hz:392},{at:.34,hz:587}]},
  {id:'hold',seconds:1.4,cues:[{at:.06,hz:784,length:1.2,gain:.28},{at:.43,hz:988,gain:.16}]},
  {id:'return',seconds:.8,cues:[{at:.03,kind:'air',length:.68,gain:.3}]}
])
export const pcm=score(board.duration,board.cues)
const levels=envelope(pcm,48000)
const paper='#f6ecd3',ink='#172a30',red='#f54b24',sand='#e4ce9e',tau=2*Math.PI

function fill(c,color,x=-800,y=-800,w=1600,h=1600){
  c.fillStyle=color;c.fillRect(x,y,w,h)
}
function disc(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()
}
function poly(c,pts,color){
  c.beginPath()
  for(const [x,y] of pts)c.lineTo(x,y)
  c.closePath();c.fillStyle=color;c.fill()
}
function line(c,pts,color,width=1){
  c.beginPath()
  for(const [x,y] of pts)c.lineTo(x,y)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}

// The folded tips and keel share vertices. Spread the wings around the keel.
export function crane(c,spread=1,night=false) {
  const tip=[-65,-65*spread],far=[13,-67*spread],keel=[-2,28],neck=[28,-25],beak=[44,-41]
  const dark=night?paper:ink,mid=night?'#c2c8bc':'#395258'
  poly(c,[far,[-38,4],keel,[8,-1]],mid)
  poly(c,[[-69,14],[-24,0],keel],dark)
  poly(c,[[-41,-3],tip,keel,[17,0]],dark)
  poly(c,[tip,[13,-5],keel],night?sand:'#577172')
  poly(c,[tip,[13,-5],[-12,-10]],night?'#fff9e9':'#88a19b')
  poly(c,[keel,[-12,-10],[17,-3],neck,[26,12]],dark)
  poly(c,[keel,[26,12],[16,1]],mid)
  poly(c,[[12,1],beak,neck,[26,12]],dark)
  poly(c,[beak,[69,-21],neck],red)
  poly(c,[neck,beak,[42,-28]],night?sand:'#9c301a')
  line(c,[tip,keel,[16,1]],night?ink:paper,.6)
}

function landscape(c,t,amount){
  const k=phase(t,4)*tau
  fill(c,paper)
  const layers=[{z:-580,draw:g=>{
    disc(g,95,-55,141,red)
    g.beginPath()
    for(let i=0;i<13;i++)g.rect(30+i*5,-8+i*7,230,1+i*.3)
    g.fillStyle=paper;g.fill()
  }}]
  for(const [j,z] of [-350,-160,70,260].entries()){
    layers.push({z,draw:g=>{
      const color=['#e3be90','#bd8e67','#58706a',ink][j]
      const ridge=x=>24+j*33+Math.sin(x*.009+j*2)*36+Math.sin(x*.026+j)*8+Math.cos(x*.053)*3
      const pts=Array.from({length:301},(_,i)=>[i*5-750,ridge(i*5-750)])
      poly(g,[...pts,[750,600],[-750,600]],color)
      if(j<2)return
      g.beginPath()
      for(let i=0;i<130;i++){
        const x=hash(i+j*245)*1000-500,y=ridge(x)+5,h=9+hash(i+41)*24
        g.moveTo(x-6,y);g.lineTo(x,y-h);g.lineTo(x+6,y);g.closePath()
      }
      g.fillStyle=color;g.fill()
    }})
  }
  layers.push({z:0,draw:g=>{g.save();g.translate(8+22*Math.sin(k),-18+8*Math.sin(2*k));crane(g,.78+.23*Math.cos(k*2));g.restore()}})
  compose(c,layers,{x:56*amount*Math.sin(k),y:14*Math.cos(k),dolly:31*(1-Math.cos(k)),focus:0,aperture:2.5})
}

function puppet(c,t){
  const {face,head}=portrait(t,{expression:.4}), k=phase(t,4)*tau
  const bones=[{id:'body',offset:[-22,25],angle:-1.18,length:54},
    {id:'neck',parent:'body',angle:.32,length:52},{id:'head',parent:'neck',angle:.86,length:34}]
  const rest=skeleton(bones), posed=skeleton(bones,{body:head.tilt,neck:.19*Math.sin(k),head:-.22*Math.sin(k-.4)})
  const {body,neck,head:skull}=posed
  disc(c,44,-24,110,red)
  for(let i=0;i<3;i++)fill(c,sand,-170+i*30,111+i*9,345-i*42,1)
  for(const s of [-1,1]){
    const leg=reach([body.root[0]+s*14,body.root[1]-10], [s*39,108],51,54,1)
    line(c,[leg.root,leg.joint,leg.tip,[leg.tip[0]+23,108]],ink,4)
    disc(c,...leg.joint,5,ink);disc(c,...leg.joint,2,paper)
  }
  const wing=skin([
    {xy:[-106,-45],weights:{body:1}},{xy:[10,-29],weights:{body:.7,neck:.3}},
    {xy:[1,18],weights:{neck:.2,body:.8}},{xy:[-35,36],weights:{body:1}}
  ],rest,posed)
  line(c,[body.root,neck.root,skull.root],ink,23)
  poly(c,wing,ink)
  poly(c,[wing[0],wing[2],[-57,-4+head.rise]],'#496665')
  poly(c,[[...wing[0]],[-49,15],wing[3]],'#33494b')
  disc(c,...neck.root,6,sand);disc(c,...neck.root,3,ink)
  c.save();c.translate(...skull.root);c.rotate(skull.angle)
  poly(c,[[7,-15],[89,6],[8,6]],ink)
  poly(c,[[7,3],[89,6],[9,10+face.smile*6]],paper)
  disc(c,0,0,20,ink)
  poly(c,[[-6,-13],[-49,-21+head.hair*42],[-11,0]],ink)
  c.translate(5+face.gaze[0],-4+face.gaze[1]);c.scale(1,face.open)
  disc(c,0,0,6,paper);disc(c,2,0,3,ink);c.restore()
}

let windCache
function breeze(){
  if(windCache)return windCache
  const strip=fabric({cols:13,rows:6,gap:14,pins:[0,13,26,39,52,65],braced:true})
  const frames=[]
  for(let i=-480;i<480;i++){
    const p=strip.step(1/120,{drag:.014,iterations:5,force:(x,y)=>{
      const [a,b]=wind(i*Math.PI/240,x,y,2100)
      return [1900+a*.42,b+5800*Math.sin(i*Math.PI/120-x*.032)]
    }})
    if(i>=0)frames.push(p)
  }
  // Interpolate the cached final step into frame zero, with identical pin positions.
  windCache=frames
  return frames
}
function flag(c,t){
  const u=phase(t,4),k=u*tau
  const frames=breeze(),a=u*480,i=Math.floor(a)
  const p=frames[i].map(([x,y],j)=>[x+(frames[(i+1)%480][j][0]-x)*(a-i),y+(frames[(i+1)%480][j][1]-y)*(a-i)])
  disc(c,0,-5,111,sand)
  c.save();c.translate(-83,-69)
  line(c,[[0,185],[0,-13]],ink,4);disc(c,0,-16,6,red)
  for(let v=0;v<5;v++)for(let h=0;h<12;h++){
    const j=v*13+h
    const f=[p[j],p[j+1],p[j+14],p[j+13]]
    const color=v===2?paper:(p[j+1][1]<p[j][1]?'#d73c1a':red)
    poly(c,f,color);line(c,[...f,f[0]],color,.8)
  }
  c.restore()
  let birds=Array.from({length:7},(_,j)=>[hash(j)*75,hash(j+10)*30,13+8*hash(j),3])
  for(let n=0;n<40+Math.round(36*Math.sin(k));n++) birds=flock(birds,1/60,44)
  for(const [x,y] of birds){
    c.save();c.translate(x-53+120*Math.sin(k),56+y);c.scale(.11,.11);crane(c,.65+.45*Math.cos(4*k+x));c.restore()
  }
}

export function drawScene(c,w,h,t,{group='Performance',id=catalog[group]?.[0],ease='smooth',amount=1,image=null,
    fx=null,seed=31,level=levels,accent=red,wind=1,cut='ink',rtl=true,opacity=1,caption='على جناح الريح'}={}){
  if (!Object.hasOwn(catalog,group) || !catalog[group].includes(id) || ![w,h,amount].every(Number.isFinite) ||
      w<=0 || h<=0 || amount<0 || amount>2) throw new RangeError('Invalid scene')
  const u=phase(t,4),k=u*tau, s=Math.min(w/408,h/360), W=w/s,H=h/s
  const mark=(g,night=false)=>{
    if(!image)return crane(g,1,night)
    const scale=132/Math.max(image.width,image.height)
    g.drawImage(image,-image.width*scale/2,-image.height*scale/2,image.width*scale,image.height*scale)
  }
  c.save()
  try {
    c.beginPath();c.rect(0,0,w,h);c.clip()
    c.translate(w/2,h/2);c.scale(s,s)
    fill(c,paper,-W/2,-H/2,W,H)
    const layer=()=>{
      if(!fx || !opacity)return
      c.save()
      try{c.globalAlpha*=opacity;emit(c,fx,t,{seed,radius:114,color:accent})}finally{c.restore()}
    }
    if(group==='Nocturne'){
      drawNight(c,id,u,W,H,{amount,accent,level:v=>Math.min(1,level.at(v*4)*4.5),caption,rtl,ease,image,cut,wind,layer},crane)
      return
    }
    if(group==='Performance'){
      disc(c,0,0,109,sand)
      perform(c,id,t,g=>mark(g),{size:144,travel:Math.min(114,W*.19),amount,ease,accent})
    } else if(group==='Transition'){
      const q=smooth(Math.min(1,Math.max(0,(Math.min(u,1-u)-.07)/.34)))
      transition(c,id,q,W,H,g=>{
        fill(g,paper,-W/2,-H/2,W,H);disc(g,0,0,107,sand);mark(g)
      },g=>{
        fill(g,ink,-W/2,-H/2,W,H);disc(g,0,0,107,'#c33717');mark(g,true)
      },{accent})
    } else if(group==='Effects'){
      fill(c,ink);disc(c,0,0,79,'#203b3b')
      const options={seed,color:accent,radius:113,count:Math.max(1,Math.round(75*amount))}
      emit(c,id,t,{...options,pass:'back'});mark(c,true);emit(c,id,t,{...options,pass:'front'})
    } else if(id==='paper-crane')puppet(c,t)
    else if(id==='mountain-pass')landscape(c,t,amount)
    else if(id==='wind-tunnel')flag(c,t)
    else if(id==='arabic-type'){
      disc(c,0,-72,50,sand); c.save();c.translate(0,-58);c.scale(.59,.59);crane(c,.8+.23*Math.sin(2*k));c.restore()
      c.font='bold 52px Tahoma, sans-serif';c.fillStyle=ink
      kinetic(c,caption,Math.min(1,Math.min(u,1-u)*3.4),{rtl,y:32,width:Math.min(390,W*.8),style:ease})
      fill(c,red,-47,88,94,4)
    } else if(id==='sound-rings'){
      fill(c,ink)
      for(let i=10;i>=0;i--){
        const v=Math.min(1,level.at(phase(t-i*.045,4)*4)*4)
        c.strokeStyle=i%4===0?red:sand;c.lineWidth=1+5*v;c.globalAlpha=.4+v*.6
        c.beginPath();c.arc(0,0,74+i*6+v*23,0,tau);c.stroke()
      }
      c.globalAlpha=1;mark(c,true)
    } else {
      const {shot,value}=board.at(t)
      const enter=shot.id==='rise'?value:shot.id==='return'?1-value:1
      disc(c,0,0,42+63*enter,red)
      c.translate(0,(1-enter)*70);c.scale(.36+.74*enter,.36+.74*enter)
      crane(c,shot.id==='unfold'?.1+.9*value:shot.id==='rise'?.1:shot.id==='return'?1-.9*value:1)
    }
    layer()
  } finally {c.restore()}
}
