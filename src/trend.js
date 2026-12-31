'use strict'
let period=0
function initTrend(){
  all('[data-days]').forEach(btn=>btn.onclick=()=>{
    period=Number(btn.dataset.days)
    drawTrend()
  })
  new ResizeObserver(()=>{if(mode==='trend')drawTrend()}).observe($('plot'))
}

function drawTrend(){
  const plot=$('plot'),dates=$('dates'),tip=$('tip')
  const w=plot.clientWidth,h=plot.clientHeight
  if(!w||!h)return
  const samples=JSON.parse($('series').textContent)
  const from=period?data.slot-period*7200:0
  const points=samples.filter(([slot])=>slot>=from&&slot<data.slot)
  points.push([data.slot,data.rows.length])
  const first=points[0],last=points.at(-1),delta=last[1]-first[1]
  const percent=first[1]?(' ('+fmt(Math.abs(delta)*100/first[1],2)+'%)'):''
  $('net').textContent=points.length<2?'One snapshot':delta===0?'No net change':
    fmt(Math.abs(delta))+(delta<0?' fewer':' more')+percent
  $('net').classList.toggle('warn',delta>0)
  all('[data-days]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.days)===period))
  const values=points.map(p=>p[1])
  const min=Math.min(...values),max=Math.max(...values)
  const gap=Math.max(1,(max-min)/4)
  const magnitude=10**Math.floor(Math.log10(gap))
  const step=[1,1.5,2,2.5,3,4,5,6,8,10].map(v=>Math.ceil(v*magnitude)).find(n=>n>=gap)
  const low=Math.max(0,Math.floor(min/step)*step-(max===min?step:0))
  const high=Math.max(low+2*step,Math.ceil(max/step)*step)
  const x=slot=>w*(slot-first[0])/Math.max(1,last[0]-first[0])
  const y=value=>h*(high-value)/(high-low)
  const path=points.map(([s,v],i)=>(i?'L':'M')+x(s).toFixed(2)+' '+y(v).toFixed(2)).join('')
  let grid=''
  for(let n=low;n<=high;n+=step)grid+='<div class="grid" style="top:'+y(n)+'px"><span>'+fmt(n)+'</span></div>'
  plot.innerHTML=grid+`<svg width="${w}" height="${h}" aria-hidden="true">
    <defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1">
      <stop stop-color="var(--bar)" stop-opacity=".24"/><stop offset="1" stop-color="var(--bar)" stop-opacity=".015"/>
    </linearGradient></defs>
    <path d="${path} L${x(last[0])} ${h} L0 ${h}Z" fill="url(#wash)"/>
    <path d="${path}" fill="none" stroke="var(--bar)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="0" cy="${y(first[1])}" r="3" fill="var(--panel)" stroke="var(--bar)" stroke-width="2"/>
    <circle cx="${x(last[0])}" cy="${y(last[1])}" r="8" fill="var(--bar)" opacity=".16"/>
    <circle cx="${x(last[0])}" cy="${y(last[1])}" r="4.5" fill="var(--bar)" stroke="var(--panel)" stroke-width="1.5"/>
    <g id="cursor" visibility="hidden"><line y2="${h}" stroke="var(--bar)" stroke-dasharray="4 3"/>
    <circle r="5" fill="var(--bar)" stroke="var(--panel)" stroke-width="2"/></g></svg>`
  dates.replaceChildren()
  const ticks=points.length===1?0:Math.min(7,Math.max(2,Math.floor(w/80)))
  const long=last[0]-first[0]>365*7200
  for(let i=0;i<=ticks;i++){
    const slot=first[0]+(last[0]-first[0])*i/(ticks||1)
    const label=document.createElement('span')
    label.textContent=stamp(slot).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',...(long?{year:'2-digit'}:{day:'numeric'})})
    label.style.left=x(slot)+'px'
    dates.append(label)
  }
  let index=points.length-1
  plot.setAttribute('aria-valuemax',index)
  function inspect(i,visible=true){
    index=Math.max(0,Math.min(points.length-1,i))
    const [slot,count]=points[index],time=stamp(slot)
    const title=date(time)+(slot<15993088?' · reconstructed':' · '+time.toISOString().slice(11,16)+' UTC')
    const value=fmt(count)+' active validators'
    plot.setAttribute('aria-valuenow',index)
    plot.setAttribute('aria-valuetext',title+', '+value)
    $('cursor').setAttribute('visibility',visible?'visible':'hidden')
    tip.hidden=!visible
    if(!visible)return
    $('cursor').setAttribute('transform','translate('+x(slot)+' 0)')
    $('cursor').lastElementChild.setAttribute('cy',y(count))
    tip.innerHTML='<strong>'+value+'</strong>'+title
    const px=plot.offsetLeft+x(slot),py=plot.offsetTop+y(count)
    tip.style.left=Math.max(6,Math.min(plot.parentElement.parentElement.clientWidth-tip.offsetWidth-6,px-tip.offsetWidth/2))+'px'
    tip.style.top=Math.max(5,py-tip.offsetHeight-12)+'px'
  }
  function point(event){
    const target=first[0]+(event.clientX-plot.getBoundingClientRect().left)/w*(last[0]-first[0])
    let l=0,r=points.length-1
    while(l<r){
      const m=(l+r)>>1
      if(points[m][0]<target)l=m+1
      else r=m
    }
    inspect(l>0&&target-points[l-1][0]<points[l][0]-target?l-1:l)
  }
  plot.onpointermove=plot.onpointerdown=point
  plot.onpointerleave=event=>{if(event.pointerType!=='touch')inspect(index,false)}
  plot.onfocus=()=>inspect(index)
  plot.onblur=()=>inspect(index,false)
  plot.onkeydown=event=>{
    const jump={ArrowLeft:index-1,ArrowRight:index+1,ArrowDown:index-1,ArrowUp:index+1,Home:0,End:points.length-1}
    if(Object.hasOwn(jump,event.key)){event.preventDefault();inspect(jump[event.key])}
    if(event.key==='Escape')inspect(index,false)
  }
  inspect(index,false)
}
