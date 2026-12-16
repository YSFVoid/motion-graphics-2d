import { phase, progress, smooth } from './motion.mjs'
import { createFlight, raven } from './flight.mjs'
import { createOrbit } from './orbit.mjs'
import { glow, glint } from './orbit-light.mjs'
import { embers } from './drapery.mjs'
import { hash } from './effects.mjs'
import { project } from './direction.mjs'
import { spring } from './dynamics.mjs'
import { kinetic } from './type-sound.mjs'
import { transition } from './cuts.mjs'

export const nocturnes=['night-watch','red-migration','silk-current','signal-bloom','tide-passage','ink-title']
const {sin,cos,PI}=Math, tau=PI*2
const night='#0c111c',blue='#152435',paper='#ffefd1',copper='#ff9865',coal='#100f19'
const ramp=(u,a,b)=>smooth(progress(u,a,b-a))
function disk(g,x,y,r,color,outline,width=1){
  g.beginPath();g.arc(x,y,r,0,tau)
  if(color){g.fillStyle=color;g.fill()}
  if(outline){g.strokeStyle=outline;g.lineWidth=width;g.stroke()}
}
function line(g,color,width,points){
  g.beginPath()
  for(const [x,y] of points)g.lineTo(x,y)
  g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function space(g,x,y,k,angle,paint){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(k,k)
  try{paint()}finally{g.restore()}
}
const route=createFlight(createOrbit([
  [0,-93,68,-90,0,0,0],[.45,-93,68,-90,0,0,0],[1,-178,-8,-115,138,.48,-.4],
  [1.55,-133,-88,-28,190,-.1,.28],[2.1,6,-113,4,244,-.68,.09],
  [2.6,135,-65,44,196,-.5,.18],[3,146,41,109,349,.2,.23],
  [3.38,13,99,174,394,.58,.06],[3.81,-93,68,-90,0,0,0],[4,-93,68,-90,0,0,0]
]),{spread:[.072,.17,.86,.958],turns:[.22,.3,.69,.78],beats:10.6,rear:null,size:.225})
function ridge(g,W,H,k,depth,index,day){
  const colors=day?['#db966c','#ba6244','#742d32','#361e2a']:['#532e39','#3e2431','#211b2c','#101420']
  const {x}=project(depth,{x:26*k,lens:700})
  const path=[]
  for(let i=-Math.ceil(W/8)-20;i<Math.ceil(W/8)+20;i++){
    const u=i*4, b=7*index
    const y=65+index*22+13*sin(.017*u+b)+7*sin(u*.045+b)+2*hash(i+8*b)-Math.min(110,Math.abs(u)*.25)
    path.push([u+x,y])
  }
  line(g,day?'#f8bf8b':'#c163465e',.85,path)
  g.lineTo(W,H);g.lineTo(-W,H);g.fillStyle=colors[index];g.fill()
}
function horizon(g,W,H,u,accent,travel,day=false){
  const k=tau*u
  const sky=g.createLinearGradient(0,-H/2,0,H/2)
  sky.addColorStop(0,day?'#efc28e':night)
  sky.addColorStop(.51,day?paper:'#372131')
  sky.addColorStop(1,day?'#fbad68':'#ba4427')
  g.fillStyle=sky;g.fillRect(-W/2,-H/2,W,H)
  if(!day)for(let j=0;j<210;j++){
    const x=(hash(741+j)-.5)*W,y=(hash(9+j)-.5)*H
    g.fillStyle=j%5?'#ffc99d8a':'#ffd7ad'
    const r=.48+.84*hash(j+360)
    g.fillRect(x+travel*4*sin(k+j),y,r,r)
  }
  const q=ramp(u,.17,.48)*(1-ramp(u,.59,.89))
  space(g,travel*7*sin(k),-21,1-.085*q,0,()=>{
    const r=119
    glow(g,0,0,211,accent,day?.23:.48)
    const grad=g.createLinearGradient(0,-r,0,r)
    grad.addColorStop(0,day?accent:'#ffbd73');grad.addColorStop(.49,accent);grad.addColorStop(1,'#a12126')
    disk(g,0,0,r,grad,'#ffbd94',1)
    g.save();g.clip()
    for(let i=0;i<82;i++){
      const y=i*3-118,x=hash(i)*240-120
      g.fillStyle=i%2?'#ffd39836':'#69152248'
      g.fillRect(x,y,30+hash(i+23)*113,hash(i+354)*1.7+.25)
    }
    if(!day){
      const offset=(1-q)*245*(u<.54?-1:1)
      disk(g,offset,0,114,night,'#ffae6d',1.4)
      glow(g,offset,-66,142,accent,.12)
    }
    g.restore()
    for(const [rad,c] of [[123,'#ffb879b5'],[133,'#ffb87960'],[136,'#ffb87942']])disk(g,0,0,rad,null,c,.58)
    for(let j=0;j<108;j++){
      const a=j*tau/108+k/3, f=j%3===0?132:129
      line(g,'#ffca92a4',.62,[[125*cos(a),125*sin(a)],[f*cos(a),f*sin(a)]])
    }
    const a=k-2.55
    for(const b of [a,a+PI])glint(g,123*cos(b),123*sin(b),6+5*q,copper,b)
  })
  for(let j=0;j<4;j++)ridge(g,W,H,travel*sin(k),[-440,-180,38,287][j],j,day)
}
function flying(g,x,y,k,n,size,light){
  const j=(delay)=>({elbow:[50,-44+47*sin(k+delay)],tip:[176,-72+116*sin(k+delay-.62)]})
  raven(g,{x,y,roll:.2*sin(k*.5+n),lift:1,size,facing:-1,near:j(0),far:j(-.47)},
        {ink:night,shadow:blue,edge:light?'#ffa477':'#412029',feathers:size>.1?10:4})
}

// The same local transform is used for cloth, pin and final occlusion matte.
export function watchPose(u,amount=1){
  const k=u*tau
  return {x:7*amount*sin(k),y:3*cos(k),angle:.038*amount*sin(k),scale:1+.018*(1-cos(k))}
}
function hood(g,u,pulse,amount,accent){
  const k=u*tau
  g.fillStyle=coal;g.fillRect(-43,64,86,360)
  // Broad arcs and narrow engraved thread highlights share a fixed neck pin.
  for(const side of [-1,1]){
    space(g,0,0,1,0,()=>{
      g.scale(side,1)
      g.beginPath();g.moveTo(0,54);g.quadraticCurveTo(133,21,171,139)
      g.lineTo(230,420);g.lineTo(-4,420);g.closePath();g.fillStyle=coal;g.fill()
      for(let j=0;j<28;j++){
        const f=j/27
        const y=65+f*f*186,x=175-85*f
        const gust=amount*(11*sin(2*k-4*f+side)+4*sin(3*k-5*f))
        g.beginPath();g.moveTo(0,61)
        g.bezierCurveTo(54,59+7*f,x*.67,y-66+gust,x,y+gust)
        g.lineTo(x+45,370);g.lineTo(3*f,370);g.closePath()
        g.fillStyle=['#161e2c','#252331','#101522','#1f2a39'][j%4];g.fill()
        g.lineWidth=j%4===0?1.6:.54
        g.strokeStyle=j%4===0?'#b15440':'#9f81765b';g.stroke()
      }
      g.beginPath();g.moveTo(0,-115)
      g.bezierCurveTo(67,-72,53,-54,99,22)
      g.bezierCurveTo(121,56,41,33,0,69)
      g.closePath()
      const satin=g.createLinearGradient(0,0,97,-32)
      for(const [stop,c] of [[0,'#161a26'],[.34,'#394150'],[.55,'#161929'],[.78,'#573037'],[1,'#d1754e']])satin.addColorStop(stop,c)
      g.fillStyle=satin;g.fill();g.strokeStyle=copper;g.lineWidth=1.5;g.stroke()
      g.save();g.clip()
      for(let j=0;j<59;j++){
        const f=j/58
        g.beginPath();g.moveTo(0,-119+97*f)
        g.bezierCurveTo(33+41*f,-89,66-23*f,-21,108-34*f,37+f*15)
        g.strokeStyle=j%4?'#ffc79540':'#090e1d9e';g.lineWidth=.72;g.stroke()
      }
      g.restore()
      for(let i=0;i<6;i++){
        g.beginPath();g.moveTo(0,68-i)
        g.bezierCurveTo(36,31-i,92,48-3*i,98,25-i)
        g.strokeStyle=i%2?'#5d4951':'#111420';g.lineWidth=4;g.stroke()
      }
    })
  }
  // Keep the silhouette intact while wind propagates away from the clasp.
  for(let n=0;n<4;n++){
    const y=amount*23*sin(2*k-n*.55)
    g.beginPath();g.moveTo(0,63)
    g.bezierCurveTo(-69,73,-95,139+y,-326,99+18*n+y*2)
    g.bezierCurveTo(-176,166+y*2+16*n,-45,105,-1,67)
    g.fillStyle=n%2?'#36192b':accent;g.fill();g.strokeStyle='#ffa773';g.lineWidth=.7;g.stroke()
  }
  disk(g,0,65,12,night,paper,1.4);disk(g,0,65,9,null,copper,.8)
  glow(g,0,65,15+42*pulse,accent,.35+.61*pulse)
  glint(g,0,65,6+pulse*13,paper,.3+k)
}
function empty(g){
  g.beginPath();g.moveTo(0,-64)
  for(const side of [1,-1]){
    if(side===1){
      g.bezierCurveTo(27,-41,54,-45,58,-14)
      g.bezierCurveTo(61,20,34,28,0,55)
    }else{
      g.bezierCurveTo(-34,28,-61,20,-58,-14)
      g.bezierCurveTo(-54,-45,-27,-41,0,-64)
    }
  }
  g.fillStyle='#000';g.fill();g.strokeStyle='#772c28';g.lineWidth=1.2;g.stroke()
}
function strings(g,W,k,level,accent){
  for(let j=-4;j<=4;j++){
    const pts=[]
    for(let i=-100;i<=100;i++){
      const x=i*W/200,d=Math.abs(x)
      const v=level((k/tau-d/950+1)%1)
      const y=65+Math.min(1,d/63)*(7+v*32)*sin(d*.046-k*4+j*.31)
      pts.push([x,y])
    }
    line(g,j===0?paper:accent+(j%2?'b2':'54'),j===0?1.12:.83,pts)
  }
}
function bloom(g,u,level,accent){
  for(let j=0;j<46;j++){
    const a=j*tau/46+u*tau, b=level(phase(u-j/74,1))
    const r=79+47*b+12*cos(7*a)
    space(g,0,0,1,a,()=>{
      g.beginPath();g.moveTo(0,13);g.bezierCurveTo(-64,67,-13,r,0,r+13)
      g.bezierCurveTo(15,r,41,65,0,13);g.strokeStyle=j%6?accent:'#ffdfa9';g.lineWidth=1.3;g.stroke()
      disk(g,0,r+17,1.6,paper)
    })
  }
  disk(g,0,0,29,night,copper);glint(g,0,0,8+10*level(u),accent,u*tau)
}

export function drawNight(g,id,u,W,H,{amount,accent,level,caption,rtl,ease,image,cut,wind,layer},crane){
  const k=tau*u,p=watchPose(u,amount)
  const actor=fn=>space(g,p.x,p.y,p.scale,p.angle,fn)
  const pulse=level(u)
  const paintSky=(day)=>horizon(g,W,H,u,accent,amount,day)
  if(id==='tide-passage'){
    transition(g,cut,ramp(u,.07,.43)*(1-ramp(u,.56,.95)),W,H,()=>paintSky(true),()=>paintSky(false),{accent})
  }else if(id==='signal-bloom'){
    g.fillStyle=night;g.fillRect(-W/2,-H/2,W,H)
  }else paintSky(id==='red-migration')
  g.save();g.translate(-W/2,-H/2)
  embers(g,u,W,H,{duration:1,count:62,drift:29*wind,color:copper})
  g.restore()
  if(id==='night-watch'){
    const bird=route.pose(u*4)
    const dock=1-ramp(u,.10,.21)+ramp(u,.875,.955)
    bird.x*=Math.min(1,W/527)
    bird.x+=(p.x-93* Math.cos(p.angle)-68*Math.sin(p.angle)+93*Math.min(1,W/527))*dock
    bird.y+=(p.y-93*Math.sin(p.angle)+68*Math.cos(p.angle)-68)*dock
    bird.size*=Math.min(1,W/510)
    const draw=()=>raven(g,bird,{ink:night,shadow:'#321c26',edge:'#ffbd85',feathers:12})
    const behind=u>.247 && u<.79
    if(behind)draw()
    actor(()=>hood(g,u,pulse,wind,accent))
    actor(()=>strings(g,W*1.05,k,level,accent))
    if(!behind)draw()
  }else if(id==='signal-bloom'){
    bloom(g,u,level,accent)
  }else if(id==='ink-title'){
    g.fillStyle=night+'c9';g.fillRect(-W/2,-H/2,W,H)
    g.fillStyle=paper;g.font=rtl?'bold 58px Tahoma, sans-serif':'bold 60px Georgia, serif'
    kinetic(g,caption,Math.min(1,Math.min(u,1-u)*3.8),{rtl,width:Math.min(480,W*.85),style:ease})
    line(g,copper,1.5,[[-61,51],[61,51]])
    glint(g,60*sin(k),51,8,accent)
  }else if(id==='red-migration'){
    for(let j=0;j<13;j++){
      const v=phase(u+hash(j+63),1)
      flying(g,(W+124)*v-W/2-62,hash(j*8)*145-95+23*cos(tau*v),k*6,j,.043+.059*hash(j+88),false)
    }
    space(g,amount*43*sin(k),5+18*sin(2*k),1.35,.16*cos(k),()=>crane(g,.56+.43*sin(3*k)))
  }else{
    const x=amount*64*sin(k), y=-34+27*cos(2*k)
    if(id==='silk-current')for(let j=0;j<17;j++){
      const pts=[]
      for(let m=0;m<90;m++){
        const f=m/89, reaction=spring(f*.48,13,.4)
        pts.push([x-f*W*.87,y+33+f*65+wind*reaction*(27*sin(2*k-10*f-j*.11)+7*cos(k-21*f))+j*2*f])
      }
      line(g,j%4===0?paper:accent,1.6,pts)
    }
    space(g,x,y+27,1,.22*cos(k),()=>{
      if(image){
        const s=141/Math.max(image.width,image.height)
        g.drawImage(image,-image.width*s/2,-image.height*s/2,image.width*s,image.height*s)
      }else crane(g,.75+.25*cos(3*k),true)
    })
  }
  layer()
  if(id==='night-watch')actor(()=>empty(g))
}
