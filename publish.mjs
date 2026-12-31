import {mkdirSync, writeFileSync, readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import fetchSnapshot from './src/refresh.js'

const base='https://ethereum-beacon-api.publicnode.com/eth/v1/beacon'
const baseline=JSON.parse(readFileSync(new URL('./src/snapshot.json',import.meta.url)))
for(let attempt=1;attempt<=3;attempt++){
  try{
    const snapshot=await fetchSnapshot(base,baseline.slot)
    if(!snapshot)throw Error('No new finalized slot.')
    const {slot,rows,total}=snapshot
    const age=Date.now()/1000-(1606824023+12*slot)
    if(age<0 || age>7200)throw Error('Finalized slot is outside the two-hour freshness window.')
    console.log(`Finalized slot ${slot} · ${rows.length} active 0x00 validators out of ${total}`)
    mkdirSync('dist',{recursive:true})
    writeFileSync('dist/index.html', (await import('./build.mjs')).build(snapshot))
    break
  }catch(error){
    console.warn(`Attempt ${attempt} failed`,error.message)
    if(attempt===3)throw error
    await wait(15000*attempt)
  }
}
