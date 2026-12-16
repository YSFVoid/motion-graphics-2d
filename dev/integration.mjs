import { createCanvas } from '@napi-rs/canvas'
import { mkdtempSync,readFileSync,writeFileSync,rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { catalog,drawScene } from '../skills/motion-graphics-2d/scripts/atelier.mjs'
import { skill,stage } from './docs.mjs'

function render(group,id,t) {
  const c=createCanvas(216,120),ctx=c.getContext('2d')
  drawScene(ctx,216,120,t,{group,id})
  return createHash('sha256').update(c.data()).digest('hex')
}
for(const [group,ids] of Object.entries(catalog))test(group+' renders distinct, seekable loops',()=>{
  const scenes=new Set()
  for(const id of ids){
    const digests=[0,.44,.85,1.1,1.52,2,2.89,3.43].map(t=>render(group,id,t))
    assert.ok(new Set(digests).size>1,id+' is static')
    assert.equal(render(group,id,4),digests[0],id+' loop')
    assert.equal(render(group,id,.85),digests[2],id+' seek')
    scenes.add(digests.join())
  }
  assert.equal(scenes.size,ids.length,'Duplicate scene')
})

const execute=(program,argv,success=true)=>{
  const run=spawnSync(program,argv,{encoding:'utf8',windowsHide:true})
  assert.equal(run.status,success?0:1,run.stdout+run.stderr)
  return run.stdout
}
const script=name=>join(skill,'scripts',name)
test('Offline build, exported settings, final encode, reference measurements and QA gates',()=>{
  const dir=mkdtempSync(join(tmpdir(),'studio-'))
  try{
    const file=join(dir,'motion.mp4'), recipe=join(dir,'motion.json'),html=join(dir,'studio.html')
    execute(process.execPath,[script('playground.mjs'),html])
    const map=JSON.parse(readFileSync(html,'utf8').match(/type="importmap">(.+?)<\/script>/)[1])
    assert.ok(Object.keys(map.imports).length>=10)
    assert.ok(readFileSync(html,'utf8')===readFileSync(join(skill,'references','playground.html'),'utf8').replace(/\r\n/g,'\n'),'Rebuild references/playground.html')
    execute(process.execPath,[script('playground.mjs'),html],false)
    writeFileSync(recipe,JSON.stringify({group:'Studies',id:'paper-crane',size:'512x512'}))
    execute(process.execPath,[script('render.mjs'),recipe,file])
    execute(process.execPath,[script('render.mjs'),recipe,file],false)
    const study=(args,ok=true)=>JSON.parse(execute(process.env.PYTHON||'python',['-I',script('study.py'),file,...args],ok))
    const json=join(dir,'analysis.json'), overlay=join(dir,'overlay.mp4')
    const report=study(['--frames','120','--seconds','4','--moving','--audio','--key','23','42','48','--visible','--clear-edges','--max-seam','2','--json',json,'--overlay',overlay])
    const frames=JSON.parse(readFileSync(json)).samples
    assert.ok(frames.length===120&&frames.every(f=>f.center.every(x=>x>0&&x<512)))
    assert.ok(report.summary.sound.peak>.05)
    assert.ok(report.summary.sound.onsets.some(t=>Math.abs(t-1)<.04))
    const bad=study(['--frames','100','--alpha','--seconds','5','--max-seam','0','--max-bytes','50','--roi','0','0','512','512','--protect','--key','23','42','48'],false)
    assert.equal(bad.errors.length,6)
    const silent=JSON.parse(execute(process.env.PYTHON||'python',['-I',script('study.py'),overlay,'--audio','--moving'],false))
    assert.equal(silent.errors.length,1)
    assert.equal(silent.summary.frames,120)
  } finally {rmSync(dir,{recursive:true,force:true})}
})

test('Documented studio recipes render on a real canvas',async()=>{
  const docs=stage()
  try{
    const {proof}=await docs.load('references/studio.md',0)
    const canvas=createCanvas(480,270)
    proof(canvas.getContext('2d'),.9)
    assert.ok(canvas.data().some(v=>v>0))
  } finally {docs.clean()}
})

import {project,frame,matteTrack} from '../skills/motion-graphics-2d/scripts/project.mjs'
test('Night watch keeps the hood black over a moving camera and effects',()=>{
  const s=project({group:'Nocturne',id:'night-watch',size:'512x512',camera:'drift',
    duration:2,fps:24,amount:2,fx:catalog.Effects[0],accent:'#ffffff',cues:[.16,.52,.72]})
  const c=createCanvas(512,512),ctx=c.getContext('2d')
  for(const [i,polygon] of matteTrack(s).entries()){
    frame(ctx,s,i/s.fps)
    const data=c.data()
    for(const [x,y] of polygon){
      const offset=4*(Math.round(x)+512*Math.round(y))
      assert.deepEqual([...data.subarray(offset,offset+4)],[0,0,0,255],'frame '+i)
    }
  }
})
test('Animated WebP uses its real cadence and rejects a bright protected region',()=>{
  const dir=mkdtempSync(join(tmpdir(),'matte-'))
  try{
    const file=join(dir,'mask.json')
    writeFileSync(file,JSON.stringify(Array.from({length:100},()=>[[308,8],[360,8],[360,45],[308,45]])))
    const args=['-I',script('study.py'),join(skill,'references','nocturne.webp'),'--frames','100','--seconds','4','--moving','--matte',file,'--max-luma','0']
    const {summary,errors}=JSON.parse(execute(process.env.PYTHON||'python',args,false))
    assert.equal(summary.frames,100)
    assert.equal(summary.matte_failures,100)
    assert.deepEqual(errors,['Protected area exceeds luma ceiling'])
    writeFileSync(file,'[]')
    const run=spawnSync(process.env.PYTHON||'python',args,{encoding:'utf8',windowsHide:true})
    assert.equal(run.status,2)
  } finally {rmSync(dir,{recursive:true,force:true})}
})
