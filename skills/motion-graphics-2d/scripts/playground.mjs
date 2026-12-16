import { readFileSync,writeFileSync } from 'node:fs'

// Resolve a small local module graph into a single offline document. No remote imports.
const imports={}
function include(name) {
  const key='lab/'+name
  if (Object.hasOwn(imports,key)) return
  imports[key]=null
  const source=readFileSync(new URL(name,import.meta.url),'utf8').replace(/\r\n/g,'\n')
    .replace(/from '\.\/([\w-]+\.mjs)'/g,(_,child)=>{
      include(child)
      return "from 'lab/"+child+"'"
    })
  imports[key]='data:text/javascript;base64,'+Buffer.from(source).toString('base64')
}
include('project.mjs')
include('webp.mjs')
const template=readFileSync(new URL('studio.html',import.meta.url),'utf8').replace(/\r\n/g,'\n')
const target=process.argv[2]
if(!target || !target.endsWith('.html')) throw new Error('Pass a new .html path')
writeFileSync(target,template.replace('{"imports":{"lab/":"./"}}',()=>JSON.stringify({imports})),{flag:'wx'})
console.log('Built',target,Object.keys(imports).length,'modules')
