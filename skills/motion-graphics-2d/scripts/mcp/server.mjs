import {createRequire} from 'node:module'
import {parseArgs} from 'node:util'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'
import {readFile,copyFile,constants} from 'node:fs/promises'
import {workspace,acceptsArt,describe} from './workspace.mjs'
import {jobQueue} from './jobs.mjs'
import {catalog} from '../atelier.mjs'
import {version,scenes,frame,soundtrack,formats,rates,cameras} from '../project.mjs'
import {styles} from '../motion-styles.mjs'

const {values:o}=parseArgs({options:{
  workspace:{type:'string'},runtime:{type:'string',default:join(homedir(),'.codex','motion-graphics-2d-runtime',version)},
  python:{type:'string',default:'python'},ffmpeg:{type:'string',default:'ffmpeg'},ffprobe:{type:'string',default:'ffprobe'}
}})
if(!o.workspace)throw Error('Supply --workspace with the directory containing the motion projects')
o.runtime=resolve(o.runtime)
const require=createRequire(join(o.runtime,'package.json'))
const {McpServer}=require('@modelcontextprotocol/server')
const {serveStdio}=require('@modelcontextprotocol/server/stdio')
const z=require('zod/v4')
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const ws=await workspace(o.workspace),jobs=jobQueue(ws,o)
const number=(lo,hi)=>z.number().min(lo).max(hi)
const file=z.string().min(1).max(500).describe('Relative to the configured workspace')
const settings=z.strictObject({
  size:z.enum(Object.keys(formats)).optional(),duration:z.int().min(2).max(10).optional(),
  fps:z.union(rates.map(x=>z.literal(x))).optional(),camera:z.enum(cameras).optional(),
  zoom:number(1,1.5).optional(),pan:number(-1,1).optional(),amount:number(0,2).optional(),
  wind:number(0,2).optional(),accent:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  ease:z.enum(styles).optional(),cut:z.enum(catalog.Transition).optional(),
  fx:z.enum(catalog.Effects).nullable().optional(),opacity:number(0,1).optional(),
  seed:z.int().min(0).max(99999).optional(),caption:z.string().trim().min(1).max(64).optional(),
  rtl:z.boolean().optional(),cues:z.array(number(.05,.95)).length(3).optional().describe('Three ordered fractions at least 0.05 apart')
})
const source={
  scene:z.string().min(1).max(64).optional().describe('Key from motion_catalog, for example night-watch. Overrides scene in projectFile.'),
  projectFile:file.optional().describe('Saved Motion Studio JSON, relative to workspace. Provide this or scene.'),
  artwork:file.optional().describe('Explicit local PNG, JPEG or WebP path. Required to relink imported artwork.'),
  settings:settings.optional().describe('Overrides for this operation only')
}
const numbers=z.array(z.number()),text=z.string()
const planResult=z.strictObject({
  scene:text,group:text,size:text,fps:z.int(),seconds:z.int(),frames:z.int(),markers:numbers,
  camera:text,artwork:text.optional(),customAudio:z.boolean(),faceTrack:z.boolean()
})
const files={project:text,matte:text.optional()}
const summary=z.strictObject({
  size:numbers,codec:text,audio:z.boolean(),seconds:z.number(),fps:text.optional(),
  repeat:z.number().optional(),delays_ms:numbers.optional(),timing_estimated:z.boolean().optional(),
  matte_peak:z.int().optional(),matte_failures:z.int().optional(),frames:z.int(),seam:z.number(),
  peak_frame:z.int(),peak_seconds:z.number(),median_step:z.number(),edges:z.int(),missing:z.int(),
  seam_neighbors:numbers.optional(),p95_step:z.number().optional(),held_steps:z.int().optional(),
  sound:z.strictObject({peak:z.number(),seconds:z.number().optional(),onsets:numbers}).optional()
})
const jobResult=z.strictObject({
  ...planResult.partial().shape,job:text,state:z.enum(['running','finished','failed']),error:text.optional(),
  project:text.optional(),matte:text.optional(),video:text.optional(),bytes:z.int().optional(),
  passed:z.boolean().optional(),summary:summary.optional(),errors:z.array(text).optional(),report:text.optional()
})
const libraryResult=z.strictObject({
  total:z.int(),version:text,workspace:text,formats:z.record(z.string(),text),rates:numbers,cameras:z.array(text),
  items:z.array(z.strictObject({scene:text,group:text,artwork:z.boolean()}))
})
function result(data,images=[]){
  return {content:[{type:'text',text:JSON.stringify(data)},...images],structuredContent:data}
}
function serverFactory(){
  const server=new McpServer({name:'motion-graphics-2d',version})
  function tool(name,description,schema,outputSchema,readOnlyHint,handler){
    server.registerTool('motion_'+name,{description,inputSchema:z.strictObject(schema),outputSchema,
      annotations:{readOnlyHint,destructiveHint:false,idempotentHint:readOnlyHint,openWorldHint:false}},
      async args=>{
        try{return await handler(args)}
        catch(error){return {isError:true,content:[{type:'text',text:String(error.message).slice(0,650)}]}}
      })
  }
  const media=async promise=>{
    const job=await promise
    return result(job)
  }
  tool('catalog','List available scene keys and output formats. Filter by group, artwork support or a name fragment.',{
    group:z.enum(Object.keys(catalog)).optional(),query:z.string().max(80).optional(),artwork:z.boolean().optional()
  },libraryResult,true,
  async({group,query='',artwork})=>{
    const term=query.trim().toLowerCase().replaceAll(' ','-')
    const items=[...scenes].map(([scene,s])=>({scene,group:s.group,artwork:acceptsArt(s)}))
      .filter(x=>(!group||group===x.group)&&x.scene.includes(term)&&(artwork===undefined||artwork===x.artwork))
    return result({version,workspace:ws.root,total:items.length,items,formats,rates,cameras})
  })
  tool('plan','Check a scene or existing project before export. Returns frame count, cue times in seconds and shot metadata without writing files.',
    source,planResult,true,async input=>result(describe((await ws.settings(input)).s)))
  tool('preview','Show one to four PNG frames inline. Positions are fractions of the loop, in request order. Does not save files.',
    {...source,positions:z.array(number(0,1)).min(1).max(4).default([.35])},planResult.extend({positions:numbers}),true,async input=>{
      const {s,image:path}=await ws.settings(input)
      const image=path?await loadImage(await readFile(path)):null
      const [w,h]=s.size.split('x').map(Number),scale=Math.min(1,720/Math.max(w,h))
      const c=createCanvas(Math.round(w*scale),Math.round(h*scale)),ctx=c.getContext('2d')
      const {level}=soundtrack(s)
      const images=input.positions.map(u=>{
        frame(ctx,s,u*s.duration,{image,level})
        return {type:'image',mimeType:'image/png',data:c.toBuffer('image/png').toString('base64')}
      })
      return result({...describe(s),positions:input.positions},images)
    })
  tool('save','Create an editable Motion Studio project and a Night watch matte when applicable. Returns workspace-relative paths.',
    source,planResult.extend(files),false,async input=>{
      const value=await ws.settings(input)
      return result({...describe(value.s),...await ws.save(value,await ws.folder('project'))})
    })
  tool('playground','Copy the standalone offline Playground into a new workspace folder. Open the returned HTML locally, then use Open project.',
    {},z.object({html:z.string()}),false,async()=>{
      const file=join(await ws.folder('studio'),'playground.html')
      await copyFile(resolve(import.meta.dirname,'../../references/playground.html'),file,constants.COPYFILE_EXCL)
      return result({html:ws.rel(file)})
    })
  tool('render','Render scene A as an MP4 with audio in a fresh folder. If running, poll motion_status in this session. Check state before using paths.',
    source,jobResult,false,async input=>media(jobs.render(await ws.settings(input))))
  tool('review','Decode a short MP4, WebM, GIF or WebP. Save a Playground analysis report. Check passed and errors after completion. Supply matte with maxLuma for a protected face.',
    {video:file,frames:z.int().positive().optional(),seconds:number(0,3600).optional(),maxSeam:number(0,255).optional(),
      audio:z.boolean().optional(),alpha:z.boolean().optional(),moving:z.boolean().default(true),matte:file.optional(),
      maxLuma:z.int().min(0).max(255).optional()},jobResult,false,async input=>media(jobs.review(input)))
  tool('status','Read one render or review job in this session. Poll until finished or failed. File paths are relative to the workspace.',
    {job:z.string().uuid(),waitSeconds:z.int().min(0).max(20).default(5)},jobResult,true,
    async({job,waitSeconds})=>media(jobs.status(job,waitSeconds)))
  return server
}
serveStdio(serverFactory)
