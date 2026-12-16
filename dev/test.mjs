// Release checks for motion-graphics-2d. Run from anywhere: node dev/test.mjs
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { skill, blocks, stage } from './docs.mjs'

let passed = 0
async function check(name, fn) {
  try { await fn(); passed++; console.log('ok  ', name) }
  catch (e) { console.log('FAIL', name, '\n     ', e.message); process.exitCode = 1 }
}
const read = f => fs.readFileSync(path.join(skill, f), 'utf8').replace(/\r\n/g, '\n')
const mods = f => import(pathToFileURL(path.join(skill, 'scripts', f)).href)

await check('SKILL.md frontmatter', () => {
  const m = read('SKILL.md').match(/^---\nname: (.+)\ndescription: "(.+)"\nlicense: (.+)\n---\n/)
  assert.ok(m, 'frontmatter must be name, quoted description and license')
  assert.match(m[3], /^MIT\b.*LICENSE\.txt$/)
  assert.equal(m[1], path.basename(skill))
  assert.match(m[1], /^[a-z0-9-]{1,64}$/)
  assert.ok(m[2].length <= 1024, `description is ${m[2].length} chars`)
  assert.ok(!/[<>]/.test(m[2]), 'description must not contain angle brackets')
})

await check('every local link and image resolves, every file is referenced', () => {
  const files = fs.readdirSync(skill, { recursive: true }).filter(f => fs.statSync(path.join(skill, f)).isFile()).map(f => f.replace(/\\/g, '/'))
  const used = new Set(['SKILL.md', 'agents/openai.yaml', 'LICENSE.txt'])
  for (const f of files.filter(f => f.endsWith('.md'))) {
    for (const [, target] of read(f).matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
      if (/^https?:/.test(target)) continue
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(f), target))
      assert.ok(files.includes(resolved), `${f} -> ${target}`)
      used.add(resolved)
    }
  }
  const orphans = files.filter(f => !used.has(f))
  assert.deepEqual(orphans, [], 'unreferenced files ship in the package')
})

await check('stale Orbit-era numbers are gone', () => {
  for (const f of ['SKILL.md', 'references/orbit.md', 'references/delivery.md', 'references/production.md', 'scripts/nexus-paths.mjs'])
    for (const stale of ['7.48', '445.5', '17.82', '(960,394)', '1.09 ثانية', '0.98 ثانية', '9.6'])
      assert.ok(!read(f).includes(stale), `${f} still says ${stale}`)
})

await check('motion.mjs and blink.mjs behave as documented', async () => {
  const { phase, progress, smooth, settle, ribbon, glitchBands } = await mods('motion.mjs')
  const { blinkScales } = await mods('blink.mjs')
  assert.equal(phase(-1, 4), .75); assert.equal(progress(2, 1, 2), .5); assert.equal(smooth(.5), .5)
  assert.equal(settle(0), 0); assert.equal(settle(1), 1)
  const peak = Math.max(...Array.from({ length: 1001 }, (_, i) => settle(i / 1000, .06, .72)))
  assert.ok(Math.abs(peak - 1.06) < 1e-3, `overshoot ${peak}`)
  assert.throws(() => settle(.5, .1, 1), RangeError)
  const poly = ribbon([[0, 0], [100, 0], [200, 50]], u => 24 * Math.sin(Math.PI * u) ** .65, .5)
  assert.ok(poly.length >= 4 && poly.every(p => p.every(Number.isFinite)))
  assert.deepEqual(ribbon([[0, 0], [0, 0]], () => 1), [])
  assert.deepEqual(glitchBands(0, .68, .1, 540, 10, 27), glitchBands(0, .68, .1, 540, 10, 27), 'glitch must be deterministic')
  const s = blinkScales(1.313)
  assert.equal(s.length, 3); assert.ok(Math.abs(s[0] - .14) < 1e-9, `closed scale ${s[0]}`)
  assert.deepEqual(blinkScales(0.5), blinkScales(4.5), 'blink period')
})

await check('nexus paths: closed loops, no crop clipping, documented layout', async () => {
  const { nexusOrbit, nexusLayout, period } = await mods('nexus-paths.mjs')
  const { auditCrop } = await mods('orbit.mjs')
  assert.equal(period, 6)
  const hull = [[79, 0], [32, -19], [32, 19], [-114, -53], [-114, 53], [-70, -25], [-70, 25]]
  for (const name of ['avatar', 'banner', 'wide']) {
    const track = nexusOrbit(name), [x, y, s] = nexusLayout[name]
    assert.deepEqual(track.pose(0), track.pose(period))
    const crop = name === 'avatar' ? { cx: (.5 - x) * s, cy: (.5 - y) * s, radius: s / 2 }
      : { cx: (960 - x) / s, cy: ((name === 'wide' ? 320 : 540) - y) / s, width: 1920 / s, height: (name === 'wide' ? 640 : 1080) / s }
    const r = auditCrop(track, hull, crop, 1200)
    assert.equal(r.clippedSamples, 0, `${name} clips`)
    assert.ok(r.maxTurnDegreesPerSample < 4, `${name} turns ${r.maxTurnDegreesPerSample} deg/sample`)
  }
  const fast = nexusOrbit('wide', 4.8)
  assert.deepEqual(fast.pose(2.4).x, nexusOrbit('wide').pose(3).x, 'retime keeps the path')
  assert.throws(() => nexusOrbit('square'), RangeError)
  const v = nexusOrbit('avatar')
  assert.ok(v.pose(3).power > .9 && v.pose(5.8).power < .05, 'thrust should run mid-flight and cut at the dock')
})

await check('Wanderer tracks land on cue and preserve wing phase when retimed', async () => {
  const { wandererFlight, createFlight } = await mods('flight.mjs')
  const { createOrbit } = await mods('orbit.mjs')
  for (const [layout,x,y] of [['avatar',195,751],['profile',897,439],['server',855,558]]) {
    const loop = wandererFlight(layout), slow = wandererFlight(layout,10)
    assert.deepEqual(loop.pose(0), loop.pose(5))
    for (const t of [0,.51,4.35,4.9]) {
      const p = loop.pose(t)
      assert.ok(Math.hypot(p.x-x,p.y-y)<1e-7)
    }
    assert.equal(loop.pose(4.35).lift, 0)
    assert.ok(loop.pose(.54).lift>0)
    assert.equal(loop.pose(3.3).rear, 1)
    for (let j=0;j<250;j++) {
      const p=loop.pose(j/50), q=slow.pose(j/25)
      for (const k of ['x','y','rear','lift','facing','size','near','far']) assert.deepEqual(p[k],q[k])
      assert.notDeepEqual(p.near.tip,p.far.tip)
    }
  }
  assert.equal(wandererFlight('avatar').pose(2.5).rear,1)
  assert.equal(wandererFlight('profile').pose(2.5).rear,0)
  const custom=createOrbit([[0,5,10,0,0,0,0],[1,20,30,0,0,0,0],[2,5,10,0,0,0,0]])
  const p=createFlight(custom,{rear:null,turns:null,beats:7,lag:0}).pose(1)
  assert.deepEqual([p.x,p.y,p.rear,p.facing],[20,30,0,1])
  assert.deepEqual(p.near,p.far)
  assert.throws(()=>createFlight(custom,{spread:[0,.8,.25,1]}),RangeError)
  assert.throws(()=>wandererFlight('bad'),RangeError)
})

await check('rear pass and protected matte survive actual compositing', async () => {
  const { flightLayers } = await mods('flight.mjs')
  const canvas=createCanvas(10,10), g=canvas.getContext('2d')
  const paint=(color,width)=>ctx=>{ctx.fillStyle=color;ctx.fillRect(0,0,width,10)}
  for(const rear of [0,.5,1]) {
    g.clearRect(0,0,10,10)
    flightLayers(g,{rear},paint('blue',6),{bird:paint('red',10),protect:paint('black',2)})
    const pixel=x=>[...g.getImageData(x,3,1,1).data]
    assert.deepEqual(pixel(0),[0,0,0,255])
    assert.deepEqual(pixel(7),[255,0,0,255])
    assert.ok(Math.abs(pixel(4)[2]-255*rear)<2)
    assert.equal(g.globalAlpha,1)
  }
})

await check('anchored folds, reversible halo, clasp and seeded embers loop', async () => {
  const { folds,drawFolds,halo,claspLight,embers } = await mods('drapery.mjs')
  const options={pin:[60,60],duration:4,reach:55,drop:30,amplitude:3,gap:2}
  const c=createCanvas(128,128), g=c.getContext('2d')
  function frame(t) {
    g.clearRect(0,0,128,128)
    const curves=folds(t,options)
    for(const curve of curves) {
      assert.deepEqual(curve.start,options.pin)
      assert.deepEqual(curve.back.slice(-2),options.pin)
    }
    assert.notEqual(curves[0].out[5]+4,curves[1].out[5])
    halo(g,t,64,64,49,{duration:4,turns:-1})
    embers(g,t,128,128,{duration:4,seed:7})
    drawFolds(g,curves)
    claspLight(g,t,60,60,{duration:4})
    return Buffer.from(c.data())
  }
  const initial=frame(0), halfway=frame(1.25)
  assert.ok(!initial.equals(halfway))
  assert.ok(initial.equals(frame(4)) && halfway.equals(frame(-2.75)))
  assert.throws(()=>folds(0,{cycles:.5}),RangeError)
  assert.throws(()=>folds(0,{reach:0}),RangeError)
})

await check('ten travel profiles, safe boundaries, arrival and settlement', async () => {
  const {styles,cycle,timing,measure}=await mods('motion-styles.mjs')
  assert.equal(styles.length,10)
  for (const id of styles) {
    assert.deepEqual([-1,0,1,2].map(u=>timing(id,u)),[0,0,1,1])
    assert.deepEqual([0,.5,2,2.5,3,4.5,5].map(t=>cycle(t,id)),[0,0,1,1,1,0,0])
    for(let i=0;i<250;i++){
      const t=i/50, x=cycle(t,id)
      assert.ok(Number.isFinite(x) && Math.abs(x-cycle(t-5,id))<1e-8)
      assert.ok(Math.abs(x-cycle(t*2,id,{duration:10}))<1e-8)
    }
    const {first,settled}=measure(id)
    assert.ok(first<=settled && settled<=1)
  }
  assert.ok(measure('anticipate').min<0)
  assert.equal(measure('bounce').max,1)
  assert.equal(timing('bounce',.94),.982)
  assert.equal(measure('overshoot').max,1.14)
  assert.ok(measure('wobbly-spring').first<measure('snappy-spring').first)
  assert.ok(measure('wobbly-spring').settled>measure('snappy-spring').settled)
  assert.equal(timing('stepped',.5),.5)
  assert.equal(cycle(3.75,'bounce',{back:'linear'}),.5)
  assert.throws(()=>timing('constructor',1),RangeError)
  assert.throws(()=>cycle(0,'linear',{cues:[.2,.2,.7,.8]}),RangeError)
  assert.throws(()=>measure('linear',{tolerance:0}),RangeError)
})

await check('stagger order, hard holds and contour distance',async()=>{
  const {stagger,tracePath,detents}=await mods('motion-styles.mjs')
  assert.equal(stagger(.5,0,1),.5)
  assert.ok(stagger(.3,0,3)>stagger(.3,1,3))
  assert.equal(stagger(.3,0,3),stagger(.3,2,3,{reverse:true}))
  assert.equal(stagger(1,2,3),1)
  assert.throws(()=>stagger(0,3,3),RangeError)
  const path=tracePath([[0,0],[0,2],[0,2],[0,3],[4,3]])
  assert.equal(path.length,7)
  assert.deepEqual(path.at(.5),[.5,3])
  assert.deepEqual(path.segment(5/7,1/7),[[2,3],[0,3],[0,2],[0,1]])
  assert.throws(()=>tracePath([[0,0],[0,0]]),RangeError)
  assert.throws(()=>detents(.2,[0,1],1),RangeError)
  assert.equal(detents(.48,[0,2,9]),detents(.5,[0,2,9]))
  assert.equal(detents(1,[0,2,9]),9)
})

const docs = stage()
try {
  await check('motion style examples run from the staged folder', async()=>{
    const {drawFrame,comparison}=await docs.load('references/motion-styles.md',0)
    const c=createCanvas(880,600),g=c.getContext('2d')
    const draw=t=>{drawFrame(g,t);return Buffer.from(c.data())}
    const first=draw(0)
    assert.ok(!first.equals(draw(1.12)) && first.equals(draw(5)))
    assert.equal(comparison.length,10)
    const {pose}=await docs.load('references/motion-styles.md',1)
    assert.deepEqual(pose(1).letters,[1,1,1])
    const [a,b]=pose(1).converging
    assert.deepEqual(a,b)
  })
  await check('standalone Wanderer example keeps the opening empty in 250 frames', async () => {
    const { drawFrame }=await docs.load('references/wanderer.md',0)
    const c=createCanvas(248,248), g=c.getContext('2d')
    const draw=t=>{drawFrame(g,248,t);return Buffer.from(c.data())}
    const first=draw(0)
    let movement=0
    for(let i=0;i<250;i++){
      const frame=draw(i/50)
      for (let y=112;y<153;y+=4) for (let x=104;x<145;x+=4) {
        const p=4*(248*y+x)
        assert.ok(frame[p]===9 && frame[p+1]===14 && frame[p+2]===25 && frame[p+3]===255, 'matte leaked at '+i)
      }
      if(!first.equals(frame)) movement++
    }
    assert.ok(movement>235 && first.equals(draw(5)))
  })
  await check('production.md pose example runs', async () => {
    const { pose } = await docs.load('references/production.md', 0)
    for (const t of [0, .5, 1, 2.1, 3.9]) {
      const p = pose(t, 540)
      assert.ok(Number.isFinite(p.y) && p.apertures.length === 3 && Array.isArray(p.bands))
    }
  })
  await check('orbit.md examples run and audit clean', async () => {
    const { drawFrame, bounds } = await docs.load('references/orbit.md', 0)
    assert.equal(bounds.clippedSamples, 0)
    const c = createCanvas(256, 256), g = c.getContext('2d')
    for (const t of [0, 1.2, 2.9, 5.55]) drawFrame(g, 256, t)
    const { satellite } = await docs.load('references/orbit.md', 1)
    assert.deepEqual(satellite.pose(0), satellite.pose(3))
    assert.equal(satellite.duration, 3)
  })
  await check('motion-study.md blink example runs', async () => {
    const log = console.table; console.table = () => {}
    try { await docs.load('references/motion-study.md', 0) } finally { console.table = log }
  })
} finally { docs.clean() }

await check('encode.py and inspect_motion.py: mp4+audio, webm alpha, gif loop', async () => {
  const py = process.env.PYTHON || 'python', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mg2d-enc-'))
  const run = (script, args) => spawnSync(py, ['-I', path.join(skill, 'scripts', script), ...args], { encoding: 'utf8' })
  try {
    const { nexusOrbit } = await mods('nexus-paths.mjs'), { drawOrbit, rocket } = await mods('orbit-light.mjs')
    const track = nexusOrbit('avatar', 2)
    for (const kind of ['rgb', 'alpha']) {
      fs.mkdirSync(path.join(tmp, kind))
      for (let i = 0; i < 50; i++) {
        const c = createCanvas(160, 160), g = c.getContext('2d')
        if (kind === 'rgb') { g.fillStyle = '#081830'; g.fillRect(0, 0, 160, 160) }
        g.translate(80, 80); g.scale(160 / 910, 160 / 910)
        drawOrbit(g, track, i / 25, { drawBody: rocket, drawMark(ctx) { ctx.fillStyle = '#dcecff'; ctx.fillRect(-120, -120, 240, 240) } })
        fs.writeFileSync(path.join(tmp, kind, String(i).padStart(6, '0') + '.png'), c.toBuffer('image/png'))
      }
    }
    const wav = path.join(tmp, 'tone.wav'), n = 44100 * 2, data = Buffer.alloc(44 + n * 2)
    data.write('RIFF', 0); data.writeUInt32LE(36 + n * 2, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16)
    data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22); data.writeUInt32LE(44100, 24); data.writeUInt32LE(88200, 28)
    data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(n * 2, 40)
    for (let i = 0; i < n; i++) data.writeInt16LE(Math.round(6000 * Math.sin(2 * Math.PI * 440 * i / 44100) * Math.exp(-i / 30000)), 44 + 2 * i)
    fs.writeFileSync(wav, data)
    const cases = [
      ['rgb', 'clip.mp4', ['--audio', wav], ['--audio']],
      ['alpha', 'clip.webm', ['--alpha'], ['--alpha']],
      ['rgb', 'clip.gif', ['--loop'], ['--loop']]
    ]
    for (const [src, name, enc, insp] of cases) {
      const out = path.join(tmp, name)
      let r = run('encode.py', [path.join(tmp, src), out, '--fps', '25', ...enc])
      assert.equal(r.status, 0, `encode ${name}: ${r.stderr}`)
      r = run('inspect_motion.py', [out, '--frames', '50', ...insp])
      assert.equal(r.status, 0, `inspect ${name}: ${r.stdout}${r.stderr}`)
    }
    assert.notEqual(run('inspect_motion.py', [path.join(tmp, 'clip.mp4'), '--alpha']).status, 0, 'mp4 must fail an alpha check')
    assert.notEqual(run('inspect_motion.py', [path.join(tmp, 'clip.gif'), '--frames', '49']).status, 0, 'wrong frame count must fail')
    const again = run('encode.py', [path.join(tmp, 'rgb'), path.join(tmp, 'clip.gif'), '--fps', '25', '--loop'])
    assert.notEqual(again.status, 0, 'encode.py must refuse to overwrite')
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`)
