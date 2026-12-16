// Illustrate the timings in motion-study.md without reproducing any source frames.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {blinkScales} from '../skills/motion-graphics-2d/scripts/blink.mjs'

const canvas = createCanvas(1200, 480)
const ctx = canvas.getContext('2d')
const white = '#fff6e6', muted = '#acbbc5', coral = '#ff845d', aqua = '#70dfcc', gold = '#ffcd75'
function rect(x,y,w,h,color) {
  ctx.fillStyle=color
  ctx.fillRect(x,y,w,h)
}
function label(text,x,y,color=white,size=21,align='left') {
  ctx.fillStyle=color
  ctx.textAlign=align
  ctx.font='bold '+size+'px Arial, sans-serif'
  ctx.fillText(text,x,y)
}
function header(title,subtitle) {
  rect(0,0,1200,480,'#111c29')
  label(title,48,58,white,32)
  label(subtitle,1152,56,muted,20,'right')
}
function save(name) {
  writeFileSync(new URL('../skills/motion-graphics-2d/references/'+name+'.png',import.meta.url),canvas.toBuffer('image/png'))
}

header('Reveal timing','6 seconds    /    60 fps')
const events=['Eyes','Smile','Wipe','Glint','Pull back','Letters','Hold']
const starts=[0,.50,1.08,1.65,1.95,2.42,3.10,6]
const x=t=>52+182*t
for(let j=0;j<7;j++) {
  const left=x(starts[j]), width=x(starts[j+1])-left
  rect(left,104,width-3,58,j%2? '#ffac7d':coral)
  label(events[j],left+width/2-1,140,'#171b25',15,'center')
  rect(x(j),165,1,237,'#374455')
  label(j+'s',x(j),438,muted,20,'center')
}
label('Sound',52,229,aqua)
rect(52,281,211,46,'#111c29')
label('Peak frame change',52,313,gold)
label('Blink',52,384,white)
function tick(t,y,color) {
  rect(x(t)-2,y-15,4,28,color)
  label(t+' s',x(t)+11,y+6,color,19)
}
for(const t of [1.34,1.48,1.62]) rect(x(t)-2,207,4,32,aqua)
rect(x(1.34),208,x(1.48)-x(1.34),2,aqua)
label('140 ms',x(1.41),195,aqua,16,'center')
tick(2.06,223,aqua)
tick(3.04,223,aqua)
tick(2.017,307,gold)
rect(x(4.77),362,4,29,white)
label('4.77 s',x(4.77)-10,383,white,19,'right')
save('reveal')

header('Staggered blink','Fitted height    /    25 fps')
const colors=[coral,aqua,gold]
for(let i=0;i<3;i++) label(['Left','Middle','Right'][i],52+380*i,110,colors[i],20)
for(let i=0;i<5;i++) {
  const cx=126+237*i
  blinkScales((31+i)/25).forEach((v,j)=>{
    ctx.fillStyle=colors[j]
    ctx.beginPath()
    ctx.roundRect(cx-53+j*39,182-38*v,28,76*v,14)
    ctx.fill()
  })
  rect(cx,240,1,152,'#414958')
  label('f'+(31+i)+'   '+((31+i)/25).toFixed(2)+' s',cx,440,muted,19,'center')
}
for(let i=0;i<3;i++) {
  ctx.strokeStyle=colors[i]
  ctx.lineWidth=4
  ctx.beginPath()
  for(let j=0;j<=1096;j++) {
    const t=(31+(52+j-126)/237)/25
    ctx.lineTo(52+j,402-blinkScales(t)[i]*150)
  }
  ctx.stroke()
}
save('blink')
