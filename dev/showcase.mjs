
import { createCanvas } from '@napi-rs/canvas'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { writeFileSync } from 'node:fs'
import { drawScene,pcm } from '../skills/motion-graphics-2d/scripts/atelier.mjs'
import { wave } from '../skills/motion-graphics-2d/scripts/type-sound.mjs'

const tracks=[
  ['Performance','elastic','magnetic','particle-morph','paper-cutout'],
  ['Studies','paper-crane'],
  ['Studies','wind-tunnel'],
  ['Studies','mountain-pass'],
  ['Effects','energy','fire','magic','nature'],
  ['Transition','ink','shatter','cloth','liquid'],
  ['Studies','arabic-type'],
  ['Studies','sound-rings'],
  ['Studies','storyboard']
]
const names=['Motion styles','Character rig','Cloth & flocking','Parallax','Particle passes','Transitions','Arabic type','Audio response','Storyboard']
const fps=30,w=1152,h=648
const gallery=process.argv.includes('--grid')
const canvas=createCanvas(gallery?864:w,gallery?486:h),ctx=canvas.getContext('2d')
const sound=new Float32Array(9*pcm.length)
for(let i=0;i<9;i++)sound.set(pcm.map(v=>v*(i>=7?1:.48)),i*pcm.length)
writeFileSync('dist/score.wav',wave(sound))
const ff=spawn(process.env.FFMPEG||'ffmpeg',['-v','error','-y','-f','rawvideo','-s',canvas.width+'x'+canvas.height,'-pix_fmt','rgba','-r',gallery?'20':String(fps),'-i','pipe:0',
  ...(gallery?['-c:v','libwebp_anim','-quality','80','-loop','0','skills/motion-graphics-2d/references/studio.webp']:
  ['-i','dist/score.wav','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-c:a','aac','-b:a','160k','-movflags','+faststart','dist/Motion-Studio-2.2.mp4'])],{stdio:['pipe','inherit','inherit']})
const exit=once(ff,'exit')
function scene(i,t,x,y,width,height,j=1){
  ctx.save();ctx.translate(x,y)
  drawScene(ctx,width,height,t,{group:tracks[i][0],id:tracks[i][j]})
  ctx.restore()
}
for(let f=0;f<(gallery?80:tracks.length*4*fps);f++){
  if(gallery){
    for(let i=0;i<9;i++)scene(i,f/20,i%3*288,Math.floor(i/3)*162,288,162,i===0?3:1)
  }else{
    const i=Math.floor(f/(4*fps)),t=f/fps-i*4
    if(tracks[i].length===2)scene(i,t,0,0,w,h)
    else for(let j=0;j<4;j++){
      const x=j%2*w/2,y=Math.floor(j/2)*h/2
      scene(i,t,x,y,w/2,h/2,j+1)
      ctx.font='18px Tahoma';ctx.fillStyle=i===4?'#e8d3ab':'#f45c2b'
      ctx.fillText(tracks[i][j+1].replaceAll('-',' '),x+22,y+h/2-21)
    }
    ctx.font='bold 18px Tahoma'
    const title='0'+(i+1)+'   /   '+names[i]
    ctx.fillStyle='#121719';ctx.fillRect(18,16,ctx.measureText(title).width+36,42)
    ctx.fillStyle='#fff1d3';ctx.fillText(title,36,44)
    ctx.fillStyle='#ff6131';ctx.fillRect(0,h-4,w*t/4,4)
  }
  if(!ff.stdin.write(canvas.data()))await once(ff.stdin,'drain')
}
ff.stdin.end()
if((await exit)[0]!==0)throw Error('Showcase encoding failed')
