// Development helpers, not shipped: stage the skill in a temp folder and expose its documented code blocks as modules.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

export const skill = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../skills/motion-graphics-2d')

export function blocks(file, lang = 'js') {
  const text = fs.readFileSync(path.join(skill, file), 'utf8').replace(/\r\n/g, '\n')
  return [...text.matchAll(new RegExp('```' + lang + '\\n([\\s\\S]*?)```', 'g'))].map(m => m[1])
}

// Each block is written beside the file it documents would be copied to, so its relative imports resolve.
export function stage() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg2d-'))
  fs.cpSync(skill, path.join(dir, 'skill'), { recursive: true })
  const scripts = path.join(dir, 'skill', 'scripts'), refs = path.join(dir, 'skill', 'references')
  return {
    dir,
    async load(file, index) {
      const code = blocks(file)[index]
      if (code === undefined) throw new Error(`${file} has no js block ${index}`)
      // Blocks that import ../scripts are written in references/, the rest beside the scripts they copy.
      const home = code.includes("'../scripts/") ? refs : scripts
      const out = path.join(home, `doc-${path.basename(file, '.md')}-${index}.mjs`)
      fs.writeFileSync(out, code)
      return import(pathToFileURL(out).href)
    },
    clean() { fs.rmSync(dir, { recursive: true, force: true }) }
  }
}
