import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {join,resolve} from 'node:path'
import {stat} from 'node:fs/promises'
import {describe} from './workspace.mjs'

const run=promisify(execFile)
const scripts=resolve(import.meta.dirname,'..')
export function jobQueue(ws,options){
  const jobs=new Map()
  const config={cwd:options.runtime,windowsHide:true,timeout:600000,maxBuffer:1024*1024,
    env:{...process.env,PYTHONUTF8:'1',FFMPEG:options.ffmpeg,FFPROBE:options.ffprobe}}
  async function status(id,seconds=0){
    const job=jobs.get(id)
    if(!job)throw Error('Job not found in this session')
    if(job.state==='running'&&seconds)await Promise.race([job.done,delay(seconds*1000,null,{ref:false})])
    return {job:id,state:job.state,...job.result}
  }
  function start(work){
    if([...jobs.values()].some(job=>job.state==='running'))throw Error('One media job is active. Wait for motion_status')
    if(jobs.size>=64)jobs.delete(jobs.keys().next().value)
    const id=randomUUID(),job={state:'running',result:{}}
    jobs.set(id,job)
    job.done=work().then(data=>{job.state='finished';job.result=data},error=>{
      job.state='failed'
      job.result={error:String(error.stderr||error.message).trim().slice(-650)}
    })
    return status(id,6)
  }
  function render(configured){
    return start(async()=>{
      const {s,image}=configured,dir=await ws.folder('render')
      const files=await ws.save(configured,dir)
      const output=join(dir,'motion.mp4')
      await run(process.execPath,[join(scripts,'render.mjs'),join(dir,'motion.json'),output,...(image?[image]:[])],config)
      return {...describe(s),...files,video:ws.rel(output),bytes:(await stat(output)).size}
    })
  }
  async function review({video,frames,seconds,audio,moving,alpha,maxSeam,matte,maxLuma}){
    const source=await ws.input(video,['.mp4','.webm','.gif','.webp'],150)
    const args=['-I',join(scripts,'study.py'),source]
    for(const [key,value] of Object.entries({frames,seconds,'max-seam':maxSeam}))
      if(value!==undefined)args.push('--'+key,String(value))
    for(const [key,value] of Object.entries({audio,moving,alpha}))if(value)args.push('--'+key)
    if(!!matte!==(maxLuma!==undefined))throw Error('Set matte and maxLuma together')
    if(matte)args.push('--matte',await ws.input(matte,['.json'],3),'--max-luma',String(maxLuma))
    return start(async()=>{
      const file=join(await ws.folder('review'),'analysis.json')
      let output
      try{output=await run(options.python,[...args,'--json',file],config)}
      catch(error){
        if(error.code!==1||!error.stdout)throw error
        output=error
      }
      const {summary,errors}=JSON.parse(output.stdout)
      if(summary.repeat===null)delete summary.repeat
      return {passed:errors.length===0,summary,errors,report:ws.rel(file)}
    })
  }
  return {render,review,status}
}
