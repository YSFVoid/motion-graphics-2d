import {acceptsArt} from '../artwork.mjs'
export {acceptsArt}
import {realpath,stat,mkdir,mkdtemp,open,readFile,writeFile} from 'node:fs/promises'
import {isAbsolute,relative,resolve,join,extname,basename,sep} from 'node:path'
import {keyOf,project,scenes,matteTrack} from '../project.mjs'

const signatures={
  '.png':'89504e470d0a1a0a','.jpg':'ffd8ff','.jpeg':'ffd8ff',
  '.webp':'52494646','.gif':'47494638','.webm':'1a45dfa3','.mp4':'66747970'
}
export async function workspace(path){
  const root=await realpath(path)
  if(!(await stat(root)).isDirectory())throw Error('Choose an existing workspace directory')
  function inside(file){
    const rel=relative(root,file)
    if(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep))throw Error('Stay inside the motion workspace')
    return file
  }
  async function input(name,allowed,mb){
    if(/[:\x00-\x1f]/.test(name)||isAbsolute(name)||name.split(/[\\/]/).includes('..'))
      throw Error('Use a workspace-relative path without parent components')
    const file=inside(await realpath(inside(resolve(root,name))))
    const ext=extname(file).toLowerCase()
    if(!allowed.includes(ext))throw Error('Expected '+allowed.join(', '))
    const meta=await stat(file)
    if(!meta.isFile()||meta.size>mb*1024*1024)throw Error('Expected a local file up to '+mb+' MB')
    if(ext!=='.json'){
      const h=await open(file,'r')
      try{
        const header=Buffer.alloc(12)
        await h.read(header,0,12,0)
        const hex=header.toString('hex',ext==='.mp4'?4:0)
        if(!hex.startsWith(signatures[ext])||(ext==='.webp'&&header.toString('ascii',8)!=='WEBP'))
          throw Error('The file header does not match its extension')
      }finally{await h.close()}
    }
    return file
  }
  async function folder(prefix){
    const parent=join(root,'Motion MCP')
    await mkdir(parent,{recursive:true})
    const target=inside(await realpath(parent))
    return mkdtemp(join(target,prefix+'-'))
  }
  async function settings({scene,projectFile,artwork,settings={}}){
    let base={}
    if(projectFile){
      const text=await readFile(await input(projectFile,['.json'],2),'utf8')
      base=project(JSON.parse(text.replace(/^\uFEFF/,'')))
    }
    if(!scene&&!projectFile)throw Error('Pass a scene key from motion_catalog or a projectFile')
    if(scene&&!scenes.has(scene))throw Error('Unknown scene. Check motion_catalog')
    const s=project({...base,...scenes.get(scene),...settings})
    if(acceptsArt(s)&&s.artwork&&!artwork)throw Error('Relink the original local image with artwork')
    let image
    if(artwork){
      if(!acceptsArt(s))throw Error('This illustration has fixed artwork. Try liquid or silk-current')
      image=await input(artwork,['.png','.jpg','.jpeg','.webp'],25)
      s.artwork=basename(image)
    }
    return {s,image}
  }
  async function save({s},dir){
    const file=join(dir,'motion.json')
    await writeFile(file,JSON.stringify(s),{flag:'wx'})
    const files={project:relative(root,file)}
    if(s.id==='night-watch'){
      const mask=join(dir,'matte.json')
      await writeFile(mask,JSON.stringify(matteTrack(s)),{flag:'wx'})
      files.matte=relative(root,mask)
    }
    return files
  }
  return {root,input,folder,settings,save,rel:file=>relative(root,file)}
}
export function describe(s){
  return {scene:keyOf(s),group:s.group,size:s.size,fps:s.fps,seconds:s.duration,
    frames:s.duration*s.fps,markers:s.cues.map(n=>Number((n*s.duration).toFixed(4))),
    camera:s.camera,...(s.artwork?{artwork:s.artwork}:{}),customAudio:!!s.samples,faceTrack:s.id==='night-watch'}
}
