import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {catalog} from '../skills/motion-graphics-2d/scripts/atelier.mjs'
import {project,frame,soundtrack,matteTrack} from '../skills/motion-graphics-2d/scripts/project.mjs'
const gallery=catalog.Nocturne.map(id=>project({group:'Nocturne',id,size:'960x540',fps:25,duration:4,accent:'#f4572b'}))
const grid=createCanvas(900,360),g=grid.getContext('2d'),c=createCanvas(600,360),ctx=c.getContext('2d')
const {level}=soundtrack(gallery[0])
const encoder=spawn('ffmpeg',['-y','-v','error','-f','rawvideo','-pix_fmt','rgba','-r','25','-s','900x360','-i','pipe:0','-c:v','libwebp_anim','-quality','81','-loop','0','skills/motion-graphics-2d/references/nocturne.webp'],{stdio:['pipe','inherit','inherit'],windowsHide:true})
const exit=once(encoder,'exit')
for(let i=0;i<100;i++){
  for(const [j,s] of gallery.entries()){
    frame(ctx,s,i/25,{level})
    g.drawImage(c,(j%3)*300,Math.floor(j/3)*180,300,180)
  }
  if(!encoder.stdin.write(Buffer.from(grid.data())))await once(encoder.stdin,'drain')
  if(i===32)writeFileSync('dist/night-grid.png',grid.toBuffer('image/png'))
}
encoder.stdin.end()
if((await exit)[0]!==0)throw Error('WebP encoder failed')
const demo=project({...gallery[0],duration:6,fps:30,camera:'slide',cues:[.22,.52,.81],wind:.86})
writeFileSync('dist/night-watch.json',JSON.stringify(demo,null,2))
writeFileSync('dist/matte.json',JSON.stringify(matteTrack(demo)))
