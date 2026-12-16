// Portable numerical checks. No browser, native modules or network required.
import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, board, pcm } from './atelier.mjs'
import { reach, skeleton, skin, portrait } from './rig.mjs'
import { spring, fabric, flock } from './dynamics.mjs'
import { project, storyboard, compose, shutter } from './direction.mjs'
import { kinetic, envelope, wave, score } from './type-sound.mjs'
import { morph } from './cuts.mjs'
import { motionPose } from './perform.mjs'
import { particles } from './effects.mjs'

const close=(x,y,epsilon=1e-7)=>assert.ok(Math.abs(x-y)<epsilon,x+' vs '+y)
const distance=([x,y],[a,b])=>Math.hypot(x-a,y-b)

test('Each performance seeks in both directions and returns to rest',()=>{
  for(const id of catalog.Performance){
    assert.deepEqual(motionPose(id,0),motionPose(id,4))
    for(let i=-80;i<80;i++)assert.ok(Object.values(motionPose(id,i/20)).every(Number.isFinite))
    close(motionPose(id,0).dx,-1)
    close(motionPose(id,2).dx,1)
  }
  assert.throws(()=>motionPose('bad',0))
})
test('IK preserves segment lengths through fold, overreach and mirror',()=>{
  for(const target of [[0,0],[1,3],[-700,2],[0,-3]])for(const bend of [1,-1])for(const b of [3,4,6]){
    const {root,joint,tip}=reach([0,0],target,4,b,bend)
    close(distance(root,joint),4);close(distance(joint,tip),b)
  }
  assert.throws(()=>reach([0,0],[1,1],0,1))
})
test('Inverse bind, weighted joint and protected hood',()=>{
  const bones=[{id:'a',length:10},{id:'b',parent:'a',length:10}]
  const rest=skeleton(bones),pose=skeleton(bones,{b:Math.PI/2})
  const mesh=[{xy:[20,0],weights:{a:1,b:1}}]
  assert.deepEqual(skin(mesh,rest,rest),[[20,0]])
  close(distance(skin(mesh,rest,pose)[0],[15,5]),0)
  for(let i=0;i<100;i++)assert.equal(portrait(i/25,{faceless:true}).face,null)
  assert.throws(()=>skeleton(bones.reverse()))
  assert.throws(()=>skin([{xy:[1,1],weights:{}}],rest,pose))
})
test('Deterministic emitters seek with independent seeds',()=>{
  for(const id of catalog.Effects){
    assert.deepEqual(particles(id,-.25),particles(id,3.75))
    assert.notDeepEqual(particles(id,0),particles(id,0,{seed:40}))
    assert.ok(particles(id,.57).every(p=>Object.values(p).every(Number.isFinite)&&p.alpha>=0&&p.alpha<=1))
  }
  assert.throws(()=>particles('fire',1,{count:0}))
})
test('Focus, parallax, near plane and draw order',()=>{
  close(project(55,{focus:55,aperture:5}).blur,0)
  assert.ok(project(200,{x:5}).x<project(-200,{x:5}).x)
  assert.throws(()=>project(800))
  const order=[],ctx={save(){},restore(){},translate(){},scale(){}}
  compose(ctx,[3,-2,0].map(z=>({z,draw:()=>order.push(z)})),{})
  assert.deepEqual(order,[-2,0,3])
  const frames=[]
  shutter(ctx,.5,(_,t)=>frames.push(t),{samples:3})
  close(frames.reduce((a,b)=>a+b)/3,.5)
})
test('Oscillators settle, fabric pins stay attached, collision excludes centre',()=>{
  for(const z of [.4,1,2]){close(spring(0,12,z),0);close(spring(10,12,z),1)}
  assert.ok(spring(.28,12,.4)>1)
  const solver=fabric({rows:4,cols:3,braced:true,softness:.05})
  for(let i=0;i<150;i++){
    const p=solver.step(1/120,{floor:34,colliders:[[12,12,4]]})
    assert.deepEqual(p[0],[0,0])
    for(const xy of p)assert.ok(xy[1]<=34 && distance(xy,[12,12])>=3.9999)
  }
  assert.throws(()=>solver.step(1))
  const birds=flock([[0,0,0,0],[2,0,0,0]],.02)
  assert.ok(birds[0][0]<0 && birds[1][0]>2)
})
test('Morph respects winding correspondence and endpoints',()=>{
  const a=[[0,0],[1,0],[1,1]], b=[[0,0],[3,0],[3,2]]
  assert.deepEqual(morph(a,b,.5),[[0,0],[2,0],[2,1.5]])
  assert.throws(()=>morph(a,b.slice(1),1))
})
test('Arabic glyph runs remain intact at every word reveal',()=>{
  const text='على جناح الريح',calls=[]
  const c={save(){},restore(){},scale(){},translate(){},fillText:s=>calls.push(s),
    beginPath(){},rect(){},clip(){},measureText:s=>({width:s.length*18}),globalAlpha:1}
  kinetic(c,text,.45,{rtl:true})
  assert.deepEqual(calls,[text,text,text])
  assert.equal(c.direction,'rtl')
})
test('Cue time, PCM bounds, silence, WAV sizes and envelope',()=>{
  assert.equal(pcm.length,192000)
  assert.ok(pcm.every(x=>Math.abs(x)<1))
  assert.equal(wave(pcm).length,384044)
  const track=score(2,[{at:1,hz:320}])
  const levels=envelope(track,48000)
  assert.equal(levels.at(.99),0)
  assert.ok(levels.at(1.05)>.03 && levels.at(1.95)<.01)
  assert.throws(()=>score(2,[{at:3}]))
})
test('Storyboard uses absolute cues, half-open cuts and an explicit final frame',()=>{
  assert.equal(board.at(1).shot.id,'unfold')
  assert.equal(board.at(-.1).shot.id,'return')
  assert.equal(board.at(4).shot.id,'rise')
  assert.equal(board.at(4,false).value,1)
  close(board.cues[2].at,1.16)
  assert.throws(()=>storyboard([{id:'a',seconds:1,cues:[{at:1}]}]))
})

import {project as recipe,retime,localTrack,soundtrack,transform,matteTrack,defaultCues,formats,cameras} from './project.mjs'
const night={group:'Nocturne',id:'night-watch'}
test('Legacy recipe upgrades and project fields fail closed',()=>{
  const old=recipe({version:'2.0.0',group:'Studies',id:'paper-crane',extra:42})
  assert.equal(old.duration*old.fps,120)
  assert.equal(old.version,'2.2.0')
  assert.ok(!('extra' in old))
  assert.deepEqual(recipe(JSON.parse(JSON.stringify(old))),old)
  for(const bad of [{size:'constructor'},{id:'paper-crane'},{version:'3'},{duration:2.1},
    {duration:11},{fps:29},{samples:[-1]},{cues:[.3,.31,.9]},{cues:[.5,.3,.7]},
    {cues:[0,.3,1]},{caption:' '},{camera:'invalid'},{accent:'#fff'},{opacity:NaN}])
    assert.throws(()=>recipe({...night,...bad}))
})
test('Moved cue lands on the same audio impulse and visual beat',()=>{
  const input=new Float32Array(20000)
  input[16000]=1
  const samples=localTrack(input,16000)
  assert.equal(samples.length,64000)
  assert.equal(samples.at(-1),0)
  const s=recipe({...night,cues:[.35,.52,.76],duration:6,samples})
  s.cues.forEach((u,i)=>close(retime(u,s.cues),defaultCues[i]))
  const {out}=soundtrack(s)
  assert.equal(out.length,288000)
  assert.ok(out[100800]>.99)
  assert.equal(out[72000],0)
  assert.ok(out.every(Number.isFinite))
  assert.throws(()=>localTrack([],48000))
})
test('Camera closes and the hood track stays in frame at every delivery size',()=>{
  for(const size of Object.keys(formats))for(const camera of cameras){
    const s=recipe({...night,size,camera,amount:2,duration:2,fps:24,cues:[.1,.7,.77]})
    const [w,h]=size.split('x').map(Number)
    const a=transform(s,0,w,h),b=transform(s,1,w,h)
    for(const key of ['x','y','scale'])close(a[key],b[key])
    const mask=matteTrack(s)
    assert.equal(mask.length,48)
    for(const poly of mask)assert.ok(poly.length===8&&poly.every(([x,y])=>x>0&&x<w&&y>0&&y<h))
  }
  assert.throws(()=>matteTrack({...night,id:'silk-current'}))
})
