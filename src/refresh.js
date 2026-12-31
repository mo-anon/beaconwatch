// Consume the public Beacon API response in small pieces. Each active record
// contains one nested validator object and only primitive values inside it.
async function fetchSnapshot(base,previous,progress=()=>{}){
  const get=async path=>{
    const response=await fetch(base+path,{cache:'no-store',credentials:'omit'})
    if(!response.ok)throw Error('Beacon API returned HTTP '+response.status+'.')
    return response
  }
  async function finalized(){
    const header=await (await get('/headers/finalized')).json()
    const slot=Number(header.data.header.message.slot)
    if(!header.finalized||header.execution_optimistic||!Number.isSafeInteger(slot)||slot<previous)
      throw Error('A newer finalized state is unavailable.')
    return slot
  }
  const slot=await finalized()
  if(slot===previous)return null
  const response=await get('/states/finalized/validators?status=active')
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
  let prefix='',buf='',total=0,last=-1,rows=[],end=false
  while(true){
    const {value,done}=await reader.read()
    if(done)break
    buf+=value
    if(!prefix){
      const m=/"data"\s*:\s*\[/.exec(buf)
      if(!m){
        if(buf.length>8192)throw Error('Incomplete or unexpected Beacon API response.')
        continue
      }
      prefix=buf.slice(0,m.index+m[0].length)
      buf=buf.slice(prefix.length)
    }
    const pattern=/}\s*}\s*([,\]])/g
    let start=0,m
    while(!end && (m=pattern.exec(buf))){
      const row=JSON.parse(buf.slice(start,pattern.lastIndex-1))
      const v=row.validator, index=Number(row.index), balance=Number(row.balance), epoch=Number(v.activation_epoch)
      if(!Number.isSafeInteger(index)||index<=last||!Number.isSafeInteger(balance)||balance<0||
        !Number.isSafeInteger(epoch)||epoch<0||epoch*32>slot||!/^active_(ongoing|slashed|exiting)$/.test(row.status)||
        !/^0x[0-9a-f]{64}$/i.test(v.withdrawal_credentials)||!/^0x[0-9a-f]{96}$/i.test(v.pubkey))throw Error('Incomplete or unexpected Beacon API response.')
      last=index
      if(v.withdrawal_credentials.startsWith('0x00'))rows.push([index,balance,epoch,v.pubkey,row.status.slice(7)])
      if(++total%25000===0)progress(total)
      end=m[1]===']'
      start=pattern.lastIndex-(end?1:0)
    }
    buf=buf.slice(start)
    if(buf.length>8192)throw Error('Incomplete or unexpected Beacon API response.')
  }
  const meta=JSON.parse(prefix+buf)
  if(!end||!meta.finalized||meta.execution_optimistic||!total)throw Error('Incomplete or unexpected Beacon API response.')
  if(slot!==await finalized())throw Error('Finality changed during the download. Please retry to get a consistent snapshot.')
  return {slot,total,rows}
}

if(typeof module!=='undefined')module.exports=fetchSnapshot
else self.onmessage=async({data:{base,previous}})=>{
  try{
    const snapshot=await fetchSnapshot(base,previous,progress=>postMessage({progress}))
    postMessage(snapshot?{snapshot}:{same:true})
  }catch(error){postMessage({error:error.message?.slice(0,120)||'The data was incomplete or unexpected.'})}
}
