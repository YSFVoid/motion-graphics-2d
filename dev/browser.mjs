
import { spawn } from 'node:child_process'
import { mkdtempSync,existsSync,readFileSync,writeFileSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join,resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'mg2d-edge-'))
const edge=spawn(process.env.CHROME||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
 ['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],
 {windowsHide:true,stdio:'ignore'})
let ws
try {
  const portfile=join(dir,'DevToolsActivePort')
  for(let i=0;i<150&&!existsSync(portfile);i++)await delay(100)
  const port=readFileSync(portfile,'utf8').split('\n')[0].trim()
  const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl)
  await once(ws,'open')
  const pending=new Map(),errors=[]
  let seq=0
  ws.onmessage=e=>{
    const {id,result,error,method,params}=JSON.parse(e.data)
    if(method==='Log.entryAdded') console.log(params.entry.text.slice(0,300))
    if(method==='Runtime.exceptionThrown')errors.push(params.exceptionDetails.exception?.description)
    if(!pending.has(id))return
    const {resolve,reject}=pending.get(id)
    pending.delete(id)
    if(error)reject(Error(error.message));else resolve(result)
  }
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++seq
    pending.set(id,{resolve,reject});ws.send(JSON.stringify({method,params,id}))
  })
  async function run(expression){
    const {result,exceptionDetails}=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
    if(exceptionDetails)throw Error(exceptionDetails.exception.description)
    return result.value
  }
  const size=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
  const shot=async name=>writeFileSync('dist/'+name+'.png',Buffer.from((await send('Page.captureScreenshot')).data,'base64'))
  await send('Runtime.enable')
  await send('Log.enable')
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir})
  await size(1440,960)
  await send('Page.navigate',{url:pathToFileURL(resolve(process.argv[2])).href})
  for(let i=0;i<50&&!(await run("document.querySelector('#play')?.textContent==='Pause'"));i++)await delay(100)
  assert.deepEqual(errors,[])
  console.log(await run("[document.title,document.querySelector('#status')?.textContent,document.querySelector('#group')?.length,matchMedia('(prefers-reduced-motion: reduce)').matches]"))
  assert.equal(await run("document.querySelector('#play').textContent"),'Pause')
  await run("document.querySelector('#play').click()")
  await shot('desktop22')
  await run("window.by=id=>document.getElementById(id); window.pick=(id,v)=>{by(id).value=v;by(id).dispatchEvent(new Event('change'))}")
  await run("pick('group','Performance');pick('first','magnetic');pick('other','elastic');by('compare').click();pick('crop','512x512'); by('seek').value=.81;by('seek').dispatchEvent(new Event('input'))")
  assert.equal(await run("by('a').width===512 && by('b').height===512 && !by('second').hidden && by('a').toDataURL()!==by('b').toDataURL()"),true)
  await shot('comparison22')
  await run("pick('group','Transition');pick('first','transition-ink');pick('other','ink')")
  assert.ok(await run("by('group').value==='Transition' && by('a').toDataURL()!==by('b').toDataURL()"))
  await run("by('swap').click()")
  assert.equal(await run("by('group').value"),'Performance')
  await run("by('swap').click()")
  assert.equal(await run("by('first').value"),'transition-ink')
  for(const width of [320,375]){
    await size(width,920)
    assert.equal(await run("document.documentElement.scrollWidth-document.documentElement.clientWidth"),0)
    if(width===375)await shot('mobile22')
  }
  await run("by('reset').click();by('play').click();by('next').click();by('prev').click();pick('duration','2');pick('fps','25');pick('crop','512x512');by('recipe').click()")
  for(let i=0;i<50&&!existsSync(join(dir,'motion.json'));i++)await delay(100)
  const firstSettings=join(dir,'first.json')
  const {renameSync}=await import('node:fs')
  renameSync(join(dir,'motion.json'),firstSettings)
  await run("by('save').click()")
  await delay(250)
  await run("by('wav').click()")
  async function upload(selector,file){
    const node=(await send('DOM.getDocument')).root.nodeId
    const {nodeId}=await send('DOM.querySelector',{nodeId:node,selector})
    await send('DOM.setFileInputFiles',{nodeId,files:[resolve(file)]})
  }
  await delay(250)
  await run("by('checkTab').click();by('matte').click();by('audit').click()")
  for(let i=0;i<150&&!await run("by('report').textContent.length>0");i++)await delay(100)
  assert.ok(await run("by('report').textContent.includes('50 frames')"))
  const analysis=join(dir,'analysis.json')
  writeFileSync(analysis,JSON.stringify({samples:[{delta:0},{delta:1.234},{delta:0.16}]}))
  await upload('#analysis',analysis)
  for(let i=0;i<40&&await run("by('graph').hidden");i++)await delay(100)
  assert.ok(await run("by('metrics').textContent.includes('1.23 at frame 1')"))
  await run("by('cameraTab').click();by('circle').click();pick('camera','push');by('editTab').click()")
  assert.ok(await run("by('stage').classList.contains('round')"))
  await run("by('markers').firstChild.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))")
  assert.equal(await run("by('markers').firstChild.style.left"),'26%')
  await run("by('back').click()")
  assert.ok(await run("by('frameNo').textContent.includes('049')"))
  assert.ok(await run("Array.from({length:50},(_,i)=>{by('forward').click();return Number(by('frameNo').textContent.slice(2))===i}).every(Boolean)"))
  await upload('#audioFile',join(dir,'studio.wav'))
  for(let i=0;i<50&&!await run("by('audioName').textContent==='studio.wav'");i++)await delay(100)
  assert.equal(await run("by('audioName').textContent"),'studio.wav')
  await run("by('recipe').click()")
  await delay(450)
  for(let i=0;i<50&&!existsSync(join(dir,'motion.json'));i++)await delay(100)
  await run("by('reset').click();by('play').click()")
  const saved='motion.json'
  await upload('#restore',join(dir,saved))
  await delay(500)
  assert.equal(await run("by('duration').value"),'2')
  assert.equal(await run("by('fps').value"),'25')
  assert.equal(await run("by('audioName').textContent"),'studio.wav')
  assert.equal(await run("by('camera').value"),'push')
  await run("by('search').value='pulse-absent';by('search').dispatchEvent(new Event('input'))")
  assert.ok(await run("by('list').textContent.includes('No scenes')"))
  await run("by('search').value='ink title';by('search').dispatchEvent(new Event('input'));by('list').firstChild.click();pick('other','magnetic');by('compare').click()")
  assert.equal(await run("by('first').value"),'ink-title')
  await run("by('caption').value='none';by('caption').dispatchEvent(new Event('input'));by('caption').dispatchEvent(new Event('blur'))")
  assert.equal(await run("by('caption').value"),'none')
  await run("by('swap').click()")
  assert.equal(await run("by('first').value"),'magnetic')
  await run("by('compare').click();pick('group','Nocturne')")
  await upload('#art','dist/desktop22.png')
  for(let i=0;i<60&&!await run("by('group').value==='Performance'");i++)await delay(100)
  assert.equal(await run("by('group').value"),'Performance')
  assert.equal(await run("by('status').textContent.includes('desktop22.png')"),true)
  await run("by('webp').click();by('cancel').click()")
  for(let i=0;i<40&&await run("by('busy').open");i++)await delay(100)
  assert.equal(await run("by('status').textContent"),'Cancelled')
  await run("by('webp').click()")
  for(let i=0;i<300 && !existsSync(join(dir,'liquid.webp'));i++)await delay(100)
  assert.ok(existsSync(join(dir,'liquid.webp')),await run("by('status').textContent"))
  await run("by('record').click()")
  for(let i=0;i<100 && !existsSync(join(dir,'liquid.webm'));i++)await delay(150)
  console.log(await run("by('status').textContent"),errors)
  for(const name of ['motion.json','matte.json','night-watch.png','studio.wav','liquid.webm','liquid.webp']){
    assert.ok(existsSync(join(dir,name)),name)
    const data=readFileSync(join(dir,name))
    assert.ok(data.length>100,name)
    writeFileSync('dist/browser-'+name,data)
  }
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  await run("by('reset').click()")
  assert.equal(await run("by('play').textContent"),'Play')
  assert.deepEqual(errors,[])
  console.log('Browser controls, file upload, downloads, A/B, sizes and reduced motion passed')
  await send('Browser.close')
}finally{
  ws?.close()
  if(edge.exitCode===null)await Promise.race([once(edge,'exit'),delay(1500)])
  if(edge.exitCode===null)edge.kill()
  rmSync(dir,{recursive:true,force:true,maxRetries:6,retryDelay:300})
}
