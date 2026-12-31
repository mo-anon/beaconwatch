import {mkdirSync, writeFileSync, readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import fetchSnapshot from './src/refresh.js'
import {build} from './build.mjs'

const base='https://ethereum-beacon-api.publicnode.com/eth/v1/beacon'
const baseline=JSON.parse(readFileSync('src/snapshot.json'))
const file='archive/counts.json'
const archive=process.argv.includes('--archive')
const history=archive?JSON.parse(readFileSync(file)):[[baseline.slot,baseline.rows.length]]
if(!Array.isArray(history)||history[0]?.[0]!==baseline.slot||history[0]?.[1]!==baseline.rows.length||
    !history.every((p,i)=>Array.isArray(p)&&p.length===2&&Number.isSafeInteger(p[0])&&
      (!i||p[0]>history[i-1][0])&&Number.isSafeInteger(p[1])&&p[1]>=0)){
  throw Error('Unexpected snapshot history. Stopping before publication.')
}
let snapshot
for(let attempt=1;attempt<=3;attempt++){
  try{
    snapshot=await fetchSnapshot(base,baseline.slot)
    if(!snapshot)throw Error('No new finalized slot.')
    const {slot,rows,total}=snapshot
    const age=Date.now()/1000-(1606824023+12*slot)
    if(age<0 || age>7200)throw Error('Finalized slot is outside the two-hour freshness window.')
    const [previous,count]=history.at(-1)
    if(slot<previous||(slot===previous&&count!==rows.length))throw Error('Snapshot conflicts with recorded history.')
    console.log(`Finalized slot ${slot} · ${rows.length} active 0x00 validators out of ${total}`)
    if(slot>previous)history.push([slot,rows.length])
    break
  }catch(error){
    console.warn(`Attempt ${attempt} failed`,error.message)
    if(attempt===3)throw error
    await wait(15000*attempt)
  }
}
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html',build(snapshot,history))
if(archive)writeFileSync(file,'['+history.map(p=>JSON.stringify(p)).join(',\n')+']\n')
