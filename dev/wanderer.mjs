// Use the exact example that ships with the skill.
import { createCanvas } from '@napi-rs/canvas'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import path from 'node:path'
import { skill, stage } from './docs.mjs'

const docs=stage()
try {
  const {drawFrame}=await docs.load('references/wanderer.md',0)
  const size=448, fps=25, canvas=createCanvas(size,size), g=canvas.getContext('2d')
  const out=path.join(skill,'references/wanderer-demo.webp')
  const ff=spawn(process.env.FFMPEG || 'ffmpeg',[
    '-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',size+'x'+size,
    '-framerate',String(fps),'-i','pipe:0','-c:v','libwebp_anim','-loop','0',
    '-quality','88','-compression_level','4',out
  ],{stdio:['pipe','inherit','inherit'],windowsHide:true})
  const done=once(ff,'close')
  try {
    for (let i=0;i<5*fps;i++) {
      drawFrame(g,size,i/fps)
      if (!ff.stdin.write(Buffer.from(canvas.data()))) await once(ff.stdin,'drain')
    }
  } finally { ff.stdin.end() }
  const [code]=await done
  if (code) throw new Error('ffmpeg failed')
  console.log('wrote',out)
} finally { docs.clean() }
