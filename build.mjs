import {readFileSync as read, writeFileSync as write} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const source = name => read('src/'+name,'utf8')
const icons=JSON.parse(source('icons.json'))
export function build(snapshot,archive=[]){
  return source('index.html').replace(/@@([\w.-]+)/g,(_,name)=>{
    if(name==='snapshot.json' && snapshot)return JSON.stringify(snapshot)
    if(name==='history.json')return JSON.stringify([...JSON.parse(source(name)),...archive])
    if(name==='font') return read('src/font.woff2').toString('base64')
    if(name==='symbols') return Object.entries(icons).map(([name,paths])=>`<symbol id="i-${name}" viewBox="0 0 24 24">${paths}</symbol>`).join('')
    return source(name)
  }).replace(/\[icon:([\w-]+)\]/g,(_,name)=>{
    if(!icons[name]) throw Error(name)
    return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`
  })
}
if(process.argv[1]===fileURLToPath(import.meta.url))write('index.html',build())
