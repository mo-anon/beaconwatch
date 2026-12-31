'use strict'
const $ = id => document.getElementById(id)
const all = selector => document.querySelectorAll(selector)
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`
const link = (url, label) => `<a href="${url}" rel="noopener" target="_blank">${label} ${icon('arrow-up-right')}</a>`
const fmt = (n,d=0) => n.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d})
const stamp = slot => new Date((1606824023+12*slot)*1000)
const date = value => value.toLocaleDateString('en-US',{timeZone:'UTC',year:'numeric',month:'short',day:'numeric'})
const activation = row => stamp(row[2]*32)
const eth = gwei => gwei/1e9
const publicNode = 'https://ethereum-beacon-api.publicnode.com/eth/v1/beacon'
const foundation = 'https://blog.ethereum.org/2026/12/31/disallow-new-0x00-validators'
const launchpad = 'https://launchpad.ethereum.org/en/withdrawals'
const explorer = index => 'https://beaconcha.in/validator/'+index
const publicKey = /^0x[0-9a-f]{96}$/i
const credentials = /^0x[0-9a-f]{64}$/i
const pageSize = 10
let data = JSON.parse($('snapshot').textContent)
let mode='trend', range=null, page=0, sort=0, order=1, filtered=[], timer
try {
  const cached=JSON.parse(localStorage.getItem('beaconwatch-v1'))
  if(cached?.slot>data.slot && Number.isSafeInteger(cached.slot) && cached.total>=cached.rows.length &&
    cached.rows.every(r=>r.slice(0,3).every(Number.isSafeInteger) && publicKey.test(r[3]) && /^(ongoing|slashed|exiting)$/.test(r[4]))) data=cached
  document.documentElement.classList.toggle('dark',localStorage.getItem('beaconwatch-dark')==='true')
} catch {}
function toast(text){
  clearTimeout(timer)
  $('message').textContent=text
  $('message').hidden=false
  timer=setTimeout(()=>$('message').hidden=true,4200)
}
function setIcon(){
  $('theme').innerHTML=icon(document.documentElement.classList.contains('dark')?'sun':'moon')
}
setIcon()
$('theme').onclick=()=>{
  const dark=document.documentElement.classList.toggle('dark')
  try{localStorage.setItem('beaconwatch-dark',dark)}catch{}
  setIcon()
}
function nav(){
  const list=$('validators').getBoundingClientRect().top<innerHeight*.45
  $(list?'listLink':'overviewLink').setAttribute('aria-current','location')
  $(list?'overviewLink':'listLink').removeAttribute('aria-current')
}
addEventListener('scroll',nav,{passive:true})
function render(){
  const count=data.rows.length
  const total=data.rows.reduce((sum,r)=>sum+BigInt(r[1]),0n)
  const time=stamp(data.slot)
  $('asof').textContent=`Snapshot ${date(time)}, ${time.toISOString().slice(11,16)} UTC`
  $('active').textContent=fmt(count)
  const diff=(count-8509)*100/8509
  $('change').innerHTML=(diff?icon(diff<0?'arrow-down-right':'arrow-up-right'):'')+fmt(Math.abs(diff),2)+'%'
  $('change').classList.toggle('warn',diff>0)
  $('change').setAttribute('aria-label',fmt(diff,2)+' percent change')
  $('eth').textContent=fmt(eth(Number(total)))
  $('average').textContent=count?fmt(eth(Number(total))/count,2)+' ETH per validator on average':'No active 0x00 validators'
  $('share').textContent=fmt(100*count/data.total,2)+'%'
  $('total').textContent='Out of '+fmt(data.total)+' active validators'
  drawChart()
  filter()
}
function binFor(row){
  return mode==='balance'?Math.max(0,Math.min(29,Math.floor(row[1]/250000000)-135)):activation(row).getUTCFullYear()-2020
}
function binLabel(i){
  if(mode==='year')return 'Activated in '+(2020+i)
  if(i===0)return 'Under 34 ETH'
  if(i===29)return '41 ETH or more'
  return (33.75+i/4).toFixed(2)+' to <'+(34+i/4).toFixed(2)+' ETH'
}
function drawChart(){
  const chart=$('chart'), axis=$('axis'), tip=$('tip')
  const trend=mode==='trend'
  $('chartTitle').textContent=trend?'Active 0x00 validators':'Validator distribution'
  $('byTrend').setAttribute('aria-pressed',trend)
  $('trend').hidden=!trend
  chart.hidden=axis.hidden=document.querySelector('.chartHead').hidden=trend
  tip.hidden=true
  const balance=mode==='balance'
  $('byBalance').setAttribute('aria-pressed',balance)
  $('byYear').setAttribute('aria-pressed',mode==='year')
  if(trend)return drawTrend()
  const bins=Array(balance?30:stamp(data.slot).getUTCFullYear()-2019).fill(0)
  for(const row of data.rows)bins[binFor(row)]++
  const max=Math.max(1,...bins)
  const step=[1,2,5,10,20,25,50,100,150,200,250,300,400,500,750,1000,1500,2000,2500,5000,10000].find(v=>v*4>=max) || Math.ceil(max/4)
  chart.replaceChildren()
  axis.replaceChildren()
  tip.hidden=true
  for(let i=0;i<=4;i++)chart.insertAdjacentHTML('beforeend',`<div aria-hidden="true" class="grid" style="bottom:${i*25}%"><span>${fmt(i*step)}</span></div>`)
  function tick(pos,label){
    axis.insertAdjacentHTML('beforeend',`<span style="left:${pos/bins.length*100}%">${label}</span>`)
  }
  bins.forEach((value,i)=>{
    const btn=document.createElement('button')
    btn.className='bin'
    btn.classList.toggle('selected',range===i)
    btn.setAttribute('aria-pressed',range===i)
    btn.setAttribute('aria-label',binLabel(i)+', '+fmt(value)+' validators')
    btn.disabled=!value
    if(value)btn.innerHTML=`<i style="height:${value*25/step}%"></i>`
    btn.onmouseenter=btn.onfocus=()=>{
      if(!value)return
      tip.hidden=false
      tip.replaceChildren(document.createElement('strong'),document.createTextNode(fmt(value)+(value===1?' validator':' validators')))
      tip.firstChild.textContent=binLabel(i)
      tip.style.left=Math.max(8,Math.min(chart.parentElement.clientWidth-tip.offsetWidth-8,chart.offsetLeft+btn.offsetLeft+(btn.offsetWidth-tip.offsetWidth)/2))+'px'
      tip.style.top=Math.max(7,chart.offsetTop+btn.firstChild.offsetTop-tip.offsetHeight-7)+'px'
    }
    btn.onmouseleave=btn.onblur=()=>tip.hidden=true
    btn.onclick=()=>{
      range=range===i?null:i
      $('query').value=$('status').value=''
      drawChart()
      filter()
      $('validators').scrollIntoView()
      if(range!==null)$('clearRange').focus({preventScroll:true})
    }
    chart.append(btn)
    if(!balance)tick(i+.5,2020+i)
  })
  if(balance)for(let i=0;i<=7;i++)tick(1+4*i,i===7?'41+':34+i)
  $('axis').setAttribute('aria-label',balance?'Balance in ETH':'Activation year')
  document.querySelector('.chartHead').innerHTML='<span class="dot"></span>Active 0x00 validators by '+(balance?'balance (ETH)':'activation year')
}
function group(next){
  mode=next
  range=null
  drawChart()
  filter()
}
$('byTrend').onclick=()=>group('trend')
$('byBalance').onclick=()=>group('balance')
$('clearRange').onclick=()=>group(mode)
$('byYear').onclick=()=>group('year')
function filter(){
  page=0
  const query=$('query').value.trim().toLowerCase()
  const status=$('status').value
  filtered=data.rows.filter(row=>(range===null||binFor(row)===range) && (!status||row[4]===status) &&
    (!query||(/^\d{1,10}$/.test(query)?row[0]===Number(query):row[3].startsWith(query.startsWith('0x')?query:'0x'+query))))
  filtered.sort((a,b)=>order*(a[sort]-b[sort])||a[0]-b[0])
  $('count').textContent=fmt(filtered.length)
  $('clearRange').parentElement.hidden=range===null
  if(range!==null)$('clearRange').firstChild.textContent=binLabel(range)
  $('export').disabled=!filtered.length
  table()
}
function table(){
  const start=page*pageSize,end=Math.min(start+pageSize,filtered.length)
  $('results').innerHTML=filtered.slice(start,end).map(([index,balance,epoch,key,status])=>
    `<tr><td><button class="link" data-index="${index}">#${index}</button></td>
    <td><span class="key">${key.slice(0,10)}…${key.slice(-8)}</span><button aria-label="Copy public key for validator ${index}" class="copy" data-key="${key}">${icon('copy')}</button></td>
    <td>${fmt(eth(balance),4)} ETH</td>
    <td><span class="status ${status==='ongoing'?'':'warn'}">${status[0].toUpperCase()+status.slice(1)}</span></td>
    <td>${date(stamp(epoch*32))}</td>
    <td><a href="${explorer(index)}" target="_blank" rel="noopener" title="Open validator ${index} on beaconcha.in" aria-label="Open validator ${index} on beaconcha.in">${icon('arrow-up-right')}</a></td></tr>`).join('')
  $('empty').hidden=!!filtered.length
  $('pageInfo').textContent=(filtered.length?fmt(start+1)+'–'+fmt(end):'0')+' of '+fmt(filtered.length)+' validators'
  $('page').textContent='Page '+(page+1)+' of '+Math.max(1,Math.ceil(filtered.length/pageSize))
  $('prev').disabled=!page
  $('next').disabled=end===filtered.length
  all('[data-sort]').forEach(button=>{
    const current=Number(button.dataset.sort)===sort
    button.parentElement.setAttribute('aria-sort',current?(order===1?'ascending':'descending'):'none')
    button.querySelector('use').setAttribute('href','#i-'+(current?(order===1?'arrow-up':'arrow-down'):'chevrons-up-down'))
  })
}
$('results').onclick=async e=>{
  const button=e.target.closest('button')
  if(!button)return
  if(button.dataset.index)return checker(button.dataset.index,true)
  try{await navigator.clipboard.writeText(button.dataset.key);toast('Public key copied')}
  catch{openDialog('Validator public key','<div class="callout key">'+button.dataset.key+'</div>')}
}
all('[data-sort]').forEach(button=>button.onclick=()=>{
  const column=Number(button.dataset.sort)
  order=sort===column?-order:column===0?1:-1
  sort=column
  filter()
})
$('query').oninput=$('status').onchange=filter
$('prev').onclick=()=>{page--;table()}
$('next').onclick=()=>{page++;table()}
$('export').onclick=()=>{
  const csv=['index,public_key,balance_eth,status,activation_epoch,activation_date_utc,withdrawal_prefix,snapshot_slot',
    ...filtered.map(([i,b,ep,k,s])=>[i,k,(BigInt(b)/1000000000n)+'.'+String(b%1e9).padStart(9,'0'),'active_'+s,ep,stamp(ep*32).toISOString(),'0x00',data.slot].join(','))].join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
  a.download='0x00-validators-'+data.slot+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}

let worker,request
function stop(){
  worker?.terminate()
  worker=null
  request?.abort()
  request=null
}
function openDialog(title,html){
  stop()
  $('modalHeading').textContent=title
  $('body').innerHTML=html
  $('modal').showModal()
  $('modal').scrollTop=0
}
$('close').onclick=()=>$('modal').close()
$('modal').onclose=stop
$('modal').onclick=e=>{
  if(e.target!==$('modal'))return
  const r=e.target.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('modal').close()
}
function sources(){
  openDialog('Data & methodology',`
    <h3>Finalized mainnet slot ${fmt(data.slot)}</h3>
    <p>${date(stamp(data.slot))} at ${stamp(data.slot).toISOString().slice(11,19)} UTC. The snapshot uses the active validator set from PublicNode’s Ethereum Beacon API. It includes exiting and slashed validators while they remain active. Pending and exited validators are excluded.</p>
    <p>The explorer shows validators whose withdrawal credentials start with 0x00. A validator can be active even if it has stopped attesting. Select a distribution bar to filter the list. Balance bins are 0.25 ETH wide, with separate groups below 34 ETH and at or above 41 ETH.</p>
    <p>The hosted page refreshes its snapshot every six hours when the scheduled job succeeds. Reload to see the latest publication, or use the refresh icon for a newer local snapshot.</p>
    <p>${link('https://github.com/mo-anon/beaconwatch/actions/workflows/pages.yml','See update history')}</p>
    <h3>ETH at risk</h3>
    <p>The sum of these validators’ actual balances, including rewards, rounded to the nearest ETH. These balances could become inaccessible if the planned Izar changes take effect before conversion.</p>
    <h3>Active validator history</h3>
    <p>January 1 through December 30, 2026 are reconstructed daily counts at the last slot of each UTC day. They combine historical credential changes with validator activation and exit epochs. From December 31 onward the chart uses finalized snapshots. The last point includes any newer refresh in this browser.</p>
    <p>Hover, touch or use the arrow keys to inspect a point. The change compares the first and last points shown. Activations and exits also affect the count.</p>
    <p>${link('https://github.com/ethpandaops/xatu-data','ethPandaOps Xatu data')} · ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}</p>
    <p>${link('https://github.com/mo-anon/beaconwatch#history','History and methodology')}</p>
    <h3>Comparison baseline</h3>
    <p>The Ethereum Foundation reported 8,509 active 0x00 validators on December 10, 2026. The percentage shows the net change in count. Exits and activations can also change the total.</p>
    <p>${link(foundation,'Foundation announcement')}</p>
    <p>${link('https://beaconcha.in/slot/'+data.slot,'View snapshot slot')}</p>
    <p>${link('https://ethereum.github.io/beacon-APIs/#/Beacon/getStateValidators','Beacon API documentation')}</p>`)
}
$('provenance').onclick=sources
all('[data-source]').forEach(btn=>btn.onclick=sources)
function guide(){
  openDialog('Migration guide',`
    <h3>Already running a validator?</h3>
    <p>Check its current withdrawal prefix. Only 0x00 needs conversion for this change. If a provider holds the withdrawal key, contact them.</p>
    <p>Use the official Staking Launchpad instructions for a one-time change to 0x01. Confirm that you control the destination address. You cannot change it later. Switching to 0x02 for compounding is optional.</p>
    <p>${link(launchpad,'Staking Launchpad withdrawals')}</p>
    <h3>Preparing a new deposit?</h3>
    <p>Use 0x01 or 0x02 and verify the address before signing. Under Hegotá, any deposit that would create a new 0x00 validator will be lost if processed after activation, even if sent earlier. Top-ups to existing validators still work and do not convert the credentials.</p>
    <h3>When does conversion close?</h3>
    <p>Conversion is planned to remain available through Hegotá and end at Izar. Neither activation date was set in the December 31, 2026 announcement. Check the latest official guidance before acting.</p>
    <p>${link(foundation,'Ethereum Foundation announcement')} &nbsp; ${link('https://eips.ethereum.org/EIPS/eip-8365','EIP-8365')}</p>
    <button class="primary" id="checkNow">${icon('search')}Check validator</button>`)
  $('checkNow').onclick=()=>checker()
}
all('[data-guide]').forEach(btn=>btn.onclick=guide)
function checker(value='',auto=false){
  openDialog('Check validator',`
    <div class="switch"><button id="liveTab" aria-pressed="true">Live lookup</button><button id="fileTab" aria-pressed="false">Deposit file</button></div>
    <div id="lookup">
    <p>Enter a mainnet validator index or 48-byte public key. The lookup sends this identifier to PublicNode.</p>
    <form><label class="search">${icon('search')}<input id="validatorId" autocomplete="off" spellcheck="false" placeholder="Validator index or public key" aria-label="Validator index or public key" required></label>
    <small>Never enter a private key or recovery phrase.</small><br>
    <button class="primary" id="submit">Check credentials</button></form></div>
    <div id="local" hidden><p>Select a public deposit_data JSON file to check withdrawal prefixes locally. The file stays in this tab. Never select a keystore or recovery phrase.</p>
    <input id="file" type="file" accept=".json,application/json" aria-label="Select public deposit data"><p>Checks format and prefix only. Verify each destination address independently. Signatures and address ownership are not checked.</p></div>
    <div id="result" aria-live="polite"></div>`)
  const result=$('result'),input=$('validatorId')
  input.value=value
  function tab(file){
    stop()
    result.replaceChildren()
    $('lookup').hidden=file
    $('local').hidden=!file
    $('liveTab').setAttribute('aria-pressed',!file)
    $('fileTab').setAttribute('aria-pressed',file)
    $('file').value=''
    $('submit').disabled=false
  }
  $('liveTab').onclick=()=>tab(false)
  $('fileTab').onclick=()=>tab(true)
  input.oninput=()=>{stop();result.replaceChildren();$('submit').disabled=false}
  input.form.onsubmit=async event=>{
    event.preventDefault()
    const raw=input.value.trim().toLowerCase()
    const id=/^[0-9a-f]{96}$/.test(raw)?'0x'+raw:/^\d{1,10}$/.test(raw)?String(Number(raw)):raw
    if(!/^\d{1,10}$/.test(id)&&!publicKey.test(id)){
      result.innerHTML='<p>Use a numeric index or a 96-character hexadecimal public key, with an optional 0x prefix.</p>'
      return
    }
    const controller=request=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),15000)
    $('submit').disabled=true
    result.innerHTML='<p>Checking Ethereum mainnet…</p>'
    try{
      const response=await fetch(publicNode+'/states/head/validators/'+id,{signal:controller.signal,cache:'no-store',credentials:'omit'})
      if(controller!==request)return
      if(response.status===404){result.innerHTML='<p>No validator found. Verify the index or public key on Ethereum mainnet.</p>';return}
      if(!response.ok)throw Error()
      const payload=await response.json()
      if(controller!==request)return
      const row=payload.data, cred=row.validator.withdrawal_credentials.toLowerCase(), key=row.validator.pubkey.toLowerCase()
      if(!credentials.test(cred)||!publicKey.test(key)||!/^\d+$/.test(row.index)||!/^\d+$/.test(row.balance)||
        !(key===id||row.index===id)||payload.execution_optimistic)throw Error()
      const prefix=cred.slice(0,4)
      const execution=validAddress(cred)
      const text=prefix==='0x00'?'BLS withdrawal key. Set an execution address before Izar using the official guide.':
        execution?(prefix==='0x01'?'Execution address':'Compounding')+' credentials. No 0x00 conversion needed.':'Unknown or unusual credentials. Verify the details on a beacon explorer.'
      result.innerHTML=`<div class="callout ${execution?'':'warn'}"><strong>Validator #${row.index} · ${prefix}</strong><br>${fmt(eth(Number(row.balance)),5)} ETH<p>${text}</p></div>
        <p>Withdrawal credentials</p><code>${cred}</code>
        <p>${link(explorer(row.index),'View on beaconcha.in')}</p>
        <button class="link" id="resultGuide">View migration guide ${icon('arrow-right')}</button>`
      $('resultGuide').onclick=guide
    }catch{
      if(controller===request)result.innerHTML=`<p>Live lookup unavailable. Try again or ${link(explorer(id),'check beaconcha.in')}.</p>`
    }finally{
      clearTimeout(timeout)
      if(request===controller)$('submit').disabled=false
    }
  }
  $('file').onchange=async e=>{
    result.replaceChildren()
    const file=e.target.files[0]
    if(!file)return
    if(file.size>10000000){result.innerHTML='<p>Choose a deposit file under 10 MB.</p>';return}
    try{
      const records=JSON.parse(await file.text())
      if(file!==e.target.files[0])return
      if(!Array.isArray(records)||!records.length)throw Error()
      const counts={'0x00':0,'0x01':0,'0x02':0,invalid:0}, flagged=[]
      records.forEach((item,i)=>{
        const value=item?.withdrawal_credentials
        const cred=typeof value==='string'?'0x'+value.toLowerCase().replace(/^0x/,''):''
        const prefix=credentials.test(cred)&&(cred.startsWith('0x00')||validAddress(cred))?cred.slice(0,4):'invalid'
        counts[prefix]++
        if(prefix==='invalid'||prefix==='0x00')flagged.push(i+1)
      })
      const warning=flagged.length>0
      result.innerHTML=`<div class="callout ${warning?'warn':''}"><strong>${warning?'Review before depositing':'Execution prefixes detected'}</strong>
      <p>${Object.entries(counts).map(([label,n])=>fmt(n)+' '+label).join(' · ')}</p>
      ${warning?'<p>Check entries '+flagged.slice(0,20).join(', ')+(flagged.length>20?' and '+(flagged.length-20)+' more':'')+' (numbered from 1). Do not use 0x00, malformed credentials or a zero address for new validators.</p>':''}</div>`
    }catch{result.innerHTML='<p>Expected a non-empty JSON array of deposit records. Choose a public deposit_data file.</p>'}
  }
  if(auto)input.form.requestSubmit()
  else input.focus()
}
function validAddress(cred){
  return /^0x0[12]0{22}[a-f0-9]{40}$/.test(cred)&&!cred.endsWith('0'.repeat(40))
}
all('[data-check]').forEach(btn=>btn.onclick=()=>checker($('query').value))
$('refresh').onclick=()=>{
  openDialog('Refresh network snapshot',`
    <p>Download the latest finalized set of active Ethereum validators from PublicNode and recalculate the chart, totals and explorer.</p>
    <p>This can use tens of MB of network data. Only the filtered snapshot and total count are saved in this browser when storage is available. The upgrade timeline and comparison date stay fixed.</p>
    <button class="primary" id="download">${icon('refresh-cw')}Refresh snapshot</button>
    <p id="progress" role="status"></p>`)
  $('download').onclick=()=>{
    const button=$('download'), progress=$('progress')
    const fail=text=>{
      stop()
      progress.textContent=text+' Your current snapshot is unchanged.'
      button.disabled=false
    }
    button.disabled=true
    progress.textContent='Connecting to the Beacon API… Close to cancel.'
    try{
      const url=URL.createObjectURL(new Blob([$('worker').textContent],{type:'text/javascript'}))
      worker=new Worker(url)
      URL.revokeObjectURL(url)
      worker.onmessage=({data:payload})=>{
        if(payload.progress){progress.textContent=fmt(payload.progress)+' validators scanned. Close to cancel.';return}
        if(payload.error)return fail(payload.error)
        stop()
        $('modal').close()
        if(payload.same)return toast('Already at the latest finalized slot')
        data=payload.snapshot
        range=null
        $('query').value=$('status').value=''
        render()
        try{
          localStorage.setItem('beaconwatch-v1',JSON.stringify(data))
          toast('Updated to finalized slot '+fmt(data.slot))
        }catch{toast('Snapshot updated for this tab only')}
      }
      worker.onerror=()=>fail('The refresh could not run in this browser.')
      worker.postMessage({base:publicNode,previous:data.slot})
    }catch{fail('The refresh could not start.')}
  }
}

initTrend()
render()
nav()
