// Render the repository cover from a hinged paper rig and layered ridgelines.
import {createCanvas, Path2D} from '@napi-rs/canvas'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {phase, smooth, progress} from '../skills/motion-graphics-2d/scripts/motion.mjs'

const W=1280,H=460,frames=100
const canvas=createCanvas(W,H), c=canvas.getContext('2d')
const {sin,cos,PI}=Math, tau=2*PI
const milk='#fff3da', coral='#ff8156'
const version=JSON.parse(readFileSync('package.json','utf8')).version
const mark=[['#ff8658','M2 2L34 17L54 9L68 16L53 15L37 49L6 39L24 34Z'],['#f3f2e9','M2 2L37 49L45 25Z']]
mkdirSync('assets',{recursive:true})
mkdirSync('dist',{recursive:true})
writeFileSync('assets/mark.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 60" role="img" aria-label="Motion Studio">\n'+
  mark.map(([color,d])=>'  <path fill="'+color+'" d="'+d+'"/>').join('\n')+'\n</svg>\n')
function fill(color){ c.fillStyle=color;c.fill() }
function polygon(color,...points){
  c.beginPath()
  for(const point of points)c.lineTo(...point)
  c.closePath()
  fill(color)
}
function gradient(y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
function star(x,y,r,color){
  polygon(color,[x-r,y],[x-r*.18,y-r*.18],[x,y-r*1.38],[x+r*.18,y-r*.18],
    [x+r,y],[x+r*.18,y+r*.18],[x,y+r*1.38],[x-r*.18,y+r*.18])
}
function ridge(y,scale,drift,color,seed) {
  c.beginPath()
  c.moveTo(0,H)
  for(let x=0;x<=W;x+=4){
    const u=(x+drift)/scale+seed
    const height=sin(u)*28+sin(2.8*u)*11+cos(5.3*u)*8+sin(14*u)*2+sin(28*u)
    c.lineTo(x,y+height*scale/70+90*Math.exp(-((x-935)**2)/51000))
  }
  c.lineTo(W,H)
  fill(color)
}
function sky(p){
  c.fillStyle=gradient(0,H,'#101730','#303254','#c07469','#ffb672')
  c.fillRect(0,0,W,H)
  for(let i=0;i<74;i++){
    const x=565+(i*193)%723,y=18+(i*57.1)%245
    c.globalAlpha=.45+.35*cos(i+2*p)
    star(x,y,i%8?1.3:4,milk)
  }
  c.globalAlpha=1
  c.beginPath()
  c.arc(982,236+6*sin(p),175,0,tau)
  fill(gradient(48,340,'#ffb977','#ff6d51','#d43a55'))
  for(let i=0;i<9;i++){
    const x=657+(137*i)%670+33*cos(p+i),y=192+i*19
    polygon('#ffe6c335',[x-100,y],[x+35,y-2],[x+98,y],[x+14,y+1])
  }
  ridge(268,81,9*sin(p),'#80435c',8)
  ridge(317,114,18*sin(p),'#473657',2)
  ridge(372,91,28*sin(p),'#242440',3)
  ridge(407,120,37*sin(p),'#10152b',11)
  const shade=c.createLinearGradient(0,0,865,0)
  shade.addColorStop(0,'#0b1227')
  shade.addColorStop(.54,'#0b1227f8')
  shade.addColorStop(1,'#0b122700')
  c.fillStyle=shade
  c.fillRect(0,0,W,H)
}
// The wrist leads the tip through two strokes, followed by a long glide.
function stroke(t) {
  const u=phase(t,1)
  const beat=(start,d)=>smooth(progress(u,start,d*.39))-smooth(progress(u,start+d*.39,d*.61))
  return beat(.09,.236)+.76*beat(.326,.26)
}
function bird(u){
  const p=tau*u, lift=stroke(u), tip=stroke(u-.034)
  const x=962+43*sin(p-.45), y=229+18*sin(p*2-.65)-17*stroke(u-.07)
  c.save()
  c.translate(x,y)
  c.rotate(-.045+.07*cos(2*p)-.1*stroke(u-.05))
  const root=[-6,15],chest=[47,42],neck=[80,-28],head=[145,-72],chin=[150,-55]
  const backTip=[-41+36*tip,-160+202*tip+7*sin(p)]
  polygon('#b53538',backTip,[-3,-41],chest,[71,-27])
  polygon('#e95039',backTip,[-64,-68+70*lift],chest)
  const tail=[-213,54+12*sin(2*p-.55)]
  polygon('#ff7650',tail,[-54,8],chest,[-24,64])
  polygon('#c83833',tail,[-44,41],[-78,59])
  polygon('#ffe7bb',[-54,8],neck,head,chest)
  polygon('#ff9a60',head,chin,chest,root)
  polygon('#ef4934',chin,chest,[33,10])
  polygon(milk,head,[165,-66],chin,[120,-49])
  polygon('#121934',[165,-66],[214,-48],chin)
  const wrist=[-96+32*lift,-62+145*lift]
  const feather=[-200+88*tip,-144+288*tip+7*cos(p)]
  const elbow=[-76+49*tip,-4+132*lift]
  polygon('#ff9b6b',feather,wrist,[55,-9],chest,elbow)
  polygon(milk,feather,[55,-9],chest)
  polygon('#ffce95',feather,elbow,chest)
  polygon('#f16a48',elbow,[2,54],chest)
  c.restore()
}
function draw(u){
  const p=tau*u
  sky(p)
  for(let i=0;i<4;i++){
    c.beginPath()
    c.moveTo(560+i*35,335+i*13)
    c.bezierCurveTo(760,345+i*17,785,232+i*11+22*sin(p),971,234)
    c.lineWidth=i?1.3:2.6
    c.strokeStyle=i?'#ffb78565':'#ffe3acaa'
    c.setLineDash([50+i*30,130-i*30])
    c.lineDashOffset=180*u+i*65
    c.stroke()
  }
  c.setLineDash([])
  bird(u)
  for(let i=0;i<22;i++){
    const t=phase(u*(i%2+1)+i*.732,1)
    c.globalAlpha=sin(PI*t)**2
    star(972-361*t,259+55*sin(i*37)+60*t+17*sin(7*t+i),i%4?2.7:7,milk)
  }
  c.globalAlpha=1
  c.save()
  c.translate(78,57)
  c.scale(.76,.76)
  for(const [color,d] of mark){
    c.fillStyle=color
    c.fill(new Path2D(d))
  }
  c.restore()
  c.fillStyle=milk
  c.font='bold 20px Consolas, monospace'
  c.fillText('v'+version,145,85)
  c.font='bold 99px Arial, sans-serif'
  c.letterSpacing='-4px'
  c.fillText('Motion',75,205)
  c.fillText('Graphics',75,300)
  c.fillStyle=coral
  c.fillText('2D',75+c.measureText('Graphics').width+23,300)
  c.letterSpacing='0px'
  c.font='29px Arial, sans-serif'
  c.fillStyle='#cecdda'
  c.fillText('An animation skill for AI agents',80,372)
}
const ff=spawn(process.env.FFMPEG||'ffmpeg',['-v','error','-y','-f','rawvideo','-s',W+'x'+H,
  '-pix_fmt','rgba','-r','25','-i','pipe:0','-c:v','libwebp_anim','-quality','85','-loop','0','assets/cover.webp'],
  {stdio:['pipe','inherit','inherit']})
const done=once(ff,'exit')
for(let i=0;i<frames;i++){
  draw(i/frames)
  if(i===0)writeFileSync('dist/cover.png',canvas.toBuffer('image/png'))
  if(!ff.stdin.write(Buffer.from(canvas.data())))await once(ff.stdin,'drain')
}
ff.stdin.end()
if((await done)[0]!==0)throw Error('Cover encoding failed')
