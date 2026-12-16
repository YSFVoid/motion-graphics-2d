import {acceptsArt} from './artwork.mjs'
import { readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join,resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { project,frame,soundtrack } from './project.mjs'
import { wave } from './type-sound.mjs'

// Resolve optional native dependency in the caller's project, even from a global install.
const {createCanvas,loadImage}=createRequire(resolve('package.json'))('@napi-rs/canvas')
const [recipe,output,artPath]=process.argv.slice(2)
if(!recipe || !output?.endsWith('.mp4') || existsSync(output)) throw new Error('Pass settings.json, a new output.mp4 and optional local image path')
const s=project(JSON.parse(readFileSync(recipe,'utf8')))
const {size,duration,fps,artwork}=s
const {out,level}=soundtrack(s)
if(acceptsArt(s) && artwork && !artPath) throw new Error('Pass your local artwork explicitly after output.mp4')
const image=artPath ? await loadImage(readFileSync(artPath)) : null
const [width,height]=size.split('x').map(Number)
const temp=mkdtempSync(join(tmpdir(),'motion-'))
try{
  const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
  for(let i=0;i<duration*fps;i++){
    frame(ctx,s,i/fps,{image,level})
    writeFileSync(join(temp,String(i).padStart(3,'0')+'.png'),canvas.toBuffer('image/png'))
  }
  const sound=join(temp,'track.wav')
  writeFileSync(sound,wave(out))
  const run=spawnSync(process.env.FFMPEG||'ffmpeg',['-nostdin','-n','-v','error','-framerate',String(fps),'-i',join(temp,'%03d.png'),
    '-i',sound,'-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',resolve(output)],{stdio:'inherit'})
  if(run.error || run.status!==0) throw run.error??new Error('FFmpeg failed')
  console.log('Rendered',duration*fps,'frames',size,output)
}finally{rmSync(temp,{recursive:true,force:true})}
