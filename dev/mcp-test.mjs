import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {homedir,tmpdir} from 'node:os'
import {mkdtemp,readFile,writeFile,copyFile,rm,symlink} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {test,after,before} from 'node:test'
import {skill} from './docs.mjs'

const runtime=process.env.MOTION_RUNTIME||join(homedir(),'.codex','motion-graphics-2d-runtime','2.2.0')
const require=createRequire(join(runtime,'package.json'))
const {Client}=require('@modelcontextprotocol/client')
const {StdioClientTransport}=require('@modelcontextprotocol/client/stdio')
const {loadImage}=require('@napi-rs/canvas')
const root=await mkdtemp(join(tmpdir(),'motion mcp-'))
const client=new Client({name:'motion-studio-check',version:'1.0.0'})
const path=file=>join(root,file)
before(async()=>{
  await copyFile(join(skill,'references/night-watch.json'),path('watch.json'))
  await client.connect(new StdioClientTransport({command:process.execPath,
    args:[join(skill,'scripts/mcp/server.mjs'),'--runtime',runtime,'--workspace',root]}))
})
after(async()=>{await client.close();await rm(root,{force:true,recursive:true,maxRetries:4})})
async function raw(name,args={}){
  return client.callTool({name:'motion_'+name,arguments:args})
}
async function call(name,args){
  const r=await raw(name,args)
  assert.ok(!r.isError,r.content[0].text.slice(0,600))
  assert.deepEqual(r.structuredContent,JSON.parse(r.content[0].text))
  return r.structuredContent
}
async function finished(name,args){
  let r=await call(name,args)
  for(let i=0;i<32&&r.state==='running';i++)r=await call('status',{job:r.job,waitSeconds:10})
  assert.equal(r.state,'finished',r.error)
  assert.deepEqual(await call('status',{job:r.job}),r)
  return r
}
test('MCP handshake and eight discoverable typed tools',async()=>{
  const {tools}=await client.listTools()
  assert.equal(tools.length,8)
  assert.ok(tools.every(t=>t.inputSchema.type==='object'&&t.outputSchema&&t.annotations.openWorldHint===false))
  const library=await call('catalog')
  assert.equal(new Set(library.items.map(x=>x.scene)).size,52)
  assert.equal((await call('catalog',{group:'Transition',query:'liquid'})).items[0].scene,'transition-liquid')
})
test('Load old JSON, retime, save to new files, reload and copy studio',async()=>{
  const config={projectFile:'watch.json',settings:{fps:50,duration:4,cues:[.2,.6,.8]}}
  const info=await call('plan',config)
  assert.deepEqual(info.markers,[.8,2.4,3.2])
  assert.equal(info.frames,200)
  const saved=await call('save',config)
  assert.equal(JSON.parse(await readFile(path(saved.matte))).length,200)
  assert.deepEqual(await call('plan',{projectFile:saved.project}),info)
  assert.notEqual((await call('save',config)).project,saved.project)
  const studio=await call('playground')
  assert.ok((await readFile(path(studio.html),'utf8')).includes('type="importmap"'))
})
test('PNG frames, distinct transition keys and explicit local artwork',async()=>{
  const input={scene:'liquid',positions:[0,.42,1]}
  const r=await raw('preview',input)
  assert.equal(r.content.length,4)
  assert.ok(r.content[1].data===r.content[3].data&&r.content[2].data!==r.content[1].data)
  const other=await raw('preview',{...input,scene:'transition-liquid'})
  assert.ok(other.content[2].data!==r.content[2].data)
  const png=Buffer.from(r.content[2].data,'base64')
  assert.equal((await loadImage(png)).width,720)
  await writeFile(path('علامة.png'),png)
  const own=await raw('preview',{...input,artwork:'علامة.png'})
  assert.ok(own.content[2].data!==r.content[2].data)
})
test('Reject bad recipes, missing media, path escape and invalid jobs',async()=>{
  for(const args of [{},{scene:'unknown'},{scene:'ink',settings:{cues:[.8,.2,.3]}},
      {scene:'ink',settings:{fps:9}},{projectFile:'../watch.json'},{projectFile:resolve(root,'watch.json')},
      {scene:'night-watch',artwork:'watch.json'},{scene:'ink',settings:{samples:[]}}]){
    assert.ok((await raw('plan',args)).isError)
  }
  await symlink(skill,path('outside'),process.platform==='win32'?'junction':'dir')
  assert.ok((await raw('plan',{projectFile:'outside/references/night-watch.json'})).isError)
  assert.ok((await raw('status',{job:'aaf424bf-a3eb-4ef1-bb24-08863496ea89'})).isError)
})
test('Render a real MP4 and check both positive and negative quality gates',async()=>{
  const r=await finished('render',{scene:'night-watch',settings:{duration:2,fps:24,size:'512x512',camera:'slide'}})
  assert.ok(r.bytes>10000)
  const args={video:r.video,matte:r.matte,maxLuma:9,audio:true,frames:48,seconds:2}
  const qa=await finished('review',args)
  assert.ok(qa.passed,JSON.stringify(qa.errors))
  assert.equal(qa.summary.matte_failures,0)
  assert.equal(JSON.parse(await readFile(path(qa.report))).samples.length,48)
  const fail=await finished('review',{...args,frames:49})
  assert.deepEqual(fail.errors,['Frame count mismatch'])
  assert.equal(fail.passed,false)
})

test('Read-only catalog and timing evaluation answers',async()=>{
  const xml=await readFile(new URL('./mcp-evaluation.xml',import.meta.url),'utf8')
  const answers=[...xml.matchAll(/<answer>([^<]+)<\/answer>/g)].map(m=>m[1])
  const art=async group=>(await call('catalog',{group,artwork:true})).total
  const plan=(scene,settings={})=>call('plan',{scene,settings})
  const library=await call('catalog')
  const compatible=async(query,group)=>{
    const {items}=await call('catalog',{query,artwork:true})
    for(const {scene} of items)if((await plan(scene)).group===group)return scene
  }
  const face=[]
  for(const {scene} of (await call('catalog',{group:'Nocturne'})).items){
    if((await plan(scene,{size:'512x512'})).faceTrack)face.push(scene)
  }
  const settings={duration:5,cues:[.16,.48,.84]}
  const last=(await plan('ink',settings)).markers.at(-1)
  assert.equal(last,(await plan('transition-ink',settings)).markers.at(-1))
  const wind=async fps=>(await plan('wind-tunnel',{duration:6,fps})).frames
  assert.deepEqual([
    await art('Nocturne')+await art('Studies'),await compatible('liquid','Transition'),
    await compatible('ink','Performance'),face.join(','),
    (await plan('arabic-type',{size:'540x960',duration:9,fps:Math.max(...library.rates)})).frames,
    (await plan('silk-current',{size:'1200x400',duration:7,fps:Math.min(...library.rates)})).frames,
    (await plan('sound-rings',{duration:8})).markers[1],await wind(50)-await wind(24),last,
    await art('Performance')+await art('Effects')
  ].map(String),answers)
})

test('Fixed scene A can use the studio drawing while B retains a custom image',async()=>{
  const recipe={group:'Nocturne',id:'night-watch',size:'512x512',duration:2,fps:24,
    artwork:'logo.png',compare:true,other:'liquid'}
  const projectFile='mixed.json'
  await writeFile(path(projectFile),JSON.stringify(recipe))
  const saved=await call('save',{projectFile})
  assert.equal(JSON.parse(await readFile(path(saved.project))).artwork,'logo.png')
  assert.equal((await call('plan',{projectFile})).scene,'night-watch')
  assert.equal((await raw('preview',{projectFile})).content[1].type,'image')
  assert.ok((await raw('plan',{projectFile,scene:'liquid'})).isError)
  const image=await raw('preview',{scene:'magnetic'})
  await writeFile(path('logo.png'),Buffer.from(image.content[1].data,'base64'))
  assert.equal((await call('plan',{projectFile,scene:'liquid',artwork:'logo.png'})).artwork,'logo.png')
  assert.ok((await raw('plan',{scene:'night-watch',artwork:'logo.png'})).isError)
  const output=await finished('render',{projectFile})
  assert.ok(output.bytes>10000)
  assert.equal(JSON.parse(await readFile(path(output.project))).artwork,'logo.png')
})
