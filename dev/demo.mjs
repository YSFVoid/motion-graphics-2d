// Renders references/orbit-demo.webp from the two orbit.md examples, verbatim.
import { createCanvas } from '@napi-rs/canvas'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import path from 'node:path'
import { skill, stage } from './docs.mjs'

const docs = stage()
try {
  const { drawFrame, bounds } = await docs.load('references/orbit.md', 0)
  const { satellite } = await docs.load('references/orbit.md', 1)
  const { drawOrbit, glow } = await import(new URL('file:///' + path.join(docs.dir, 'skill/scripts/orbit-light.mjs').replace(/\\/g, '/')))
  if (bounds.clippedSamples) throw new Error('Documented crop clips the rocket')

  const S = 330, W = 2 * S, fps = 25, seconds = 6
  const canvas = createCanvas(W, S), g = canvas.getContext('2d')
  const panel = createCanvas(S, S), p = panel.getContext('2d')
  function flower(ctx, pose) {
    ctx.save()
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3)
      ctx.beginPath(); ctx.ellipse(0, -62, 30, 58, 0, 0, Math.PI * 2)
      ctx.fillStyle = i % 2 ? '#ffd6e8' : '#ffc2dc'; ctx.fill()
    }
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fillStyle = '#ffb02e'; ctx.fill()
    ctx.restore()
    glow(ctx, pose.x, pose.y, 120, '#ffe7a3', .28 * pose.power)
  }
  const out = path.join(skill, 'references/orbit-demo.webp')
  const ff = spawn(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${S}`,
    '-framerate', '' + fps, '-i', 'pipe:0', '-c:v', 'libwebp_anim', '-loop', '0', '-quality', '82', '-compression_level', '5', out],
    { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true })
  const done = once(ff, 'close')
  for (let i = 0; i < fps * seconds; i++) {
    const t = i / fps
    g.fillStyle = '#071226'; g.fillRect(0, 0, S, S)
    p.clearRect(0, 0, S, S); drawFrame(p, S, t); g.drawImage(panel, 0, 0)
    g.save(); g.translate(S, 0)
    g.fillStyle = '#1d1030'; g.fillRect(0, 0, S, S)
    g.translate(S / 2, S / 2); g.scale(S / 760, S / 760)
    drawOrbit(g, satellite, t, {
      nozzle: 0, particles: 0, wake: false, width: 22, color: '#ff9a3c', edge: '#ffd27a', core: '#fff6dc',
      drawBody(ctx) { ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fillStyle = '#fff6dc'; ctx.fill() },
      drawMark: flower
    })
    g.restore()
    if (!ff.stdin.write(Buffer.from(canvas.data()))) await once(ff.stdin, 'drain')
  }
  ff.stdin.end()
  const [code] = await done
  if (code) throw new Error('ffmpeg failed')
  console.log('wrote', out)
} finally { docs.clean() }
