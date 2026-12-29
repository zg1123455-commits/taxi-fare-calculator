import {fare} from './fare.js'
import {Trip,clock} from './trip.js'
const el=id=>document.getElementById(id)
const fields=['base','included','rate'].map(el)
const defaults=fields.map(input=>input.value)
function fill(values){fields.forEach((input,i)=>input.value=values[i])}
try {
  const saved=JSON.parse(localStorage.getItem('taxiRules'))
  if(Array.isArray(saved)&&saved.length===3){fare(0,...saved);fill(saved)}
} catch {}
let live=false,manual=false, mapped=null, revision=0
const money=cents=>'¥ '+(cents/100).toFixed(2)
function render(){
  const rules=fields.map(input=>input.value)
  const km=live?(trip&&(trip.last!==null||trip.end===null)?Math.round(trip.meters)/1000:null):manual?el('km').value:mapped
  for(const id of ['total','distance','extra','charge','start']) el(id).textContent='—'
  el('formula').textContent=live?'等待有效行程数据':'输入起终点或里程后查看明细'
  try {
    const {start}=fare(0,...rules)
    el('start').textContent=money(start)
    el('hint').textContent=rules[1]+' 公里内 '+rules[0]+' 元，超出部分每公里 '+rules[2]+' 元。'
    try {localStorage.setItem('taxiRules',JSON.stringify(rules))}catch{}
  }catch{
    el('hint').textContent='金额范围 0–9999 元，最多两位小数。里程范围 0–99999 公里，最多三位小数。'
    return
  }
  if(km===null||km==='') return
  try {
    const {meters,start,extra,surcharge,total}=fare(km,...rules)
    el('total').textContent=(total/100).toFixed(2)
    el('distance').textContent=meters/1000+' 公里'
    el('extra').textContent=extra/1000+' 公里'
    el('charge').textContent=money(surcharge)
    el('formula').textContent=extra?start/100+' + '+extra/1000+' × '+Number(rules[2])+' ≈ '+(total/100).toFixed(2)+' 元':'未超出起步里程，按起步价计费'
  }catch{el('formula').textContent='请输入 0–99999 公里，最多三位小数'}
}
function clearRoute(){
  revision++
  mapped=null
  el('status').textContent=''
  render()
}
function switchMode(mode){
  if(trip&&trip.end===null)return
  if(trip)resetTrip()
  live=mode==='live'
  manual=mode==='manual'
  el('ride').hidden=!live
  el('route').hidden=manual||live
  el('direct').hidden=!manual
  for(const name of ['manual','map','live'])el(name).setAttribute('aria-pressed',name===mode)
  clearRoute()
}
for(const mode of ['manual','map','live'])el(mode).onclick=()=>{
  if(el(mode).getAttribute('aria-pressed')!=='true')switchMode(mode)
}
el('reset').onclick=()=>{fill(defaults);render()}
for(const field of [...fields,el('km')]) field.oninput=render
const from=el('from'),to=el('to')
from.oninput=to.oninput=clearRoute
el('swap').onclick=()=>{
  const old=from.value
  from.value=to.value
  to.value=old
  clearRoute()
}
el('route').onsubmit=async event=>{
  event.preventDefault()
  clearRoute()
  const current=revision
  const go=el('go')
  go.disabled=true
  go.textContent='正在查询路线…'
  try{
    const response=await fetch('/distance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({from:from.value,to:to.value})})
    if(response.status===403){if(current===revision)el('status').textContent='访问地址不匹配，请用启动窗口显示的地址打开页面';return}
    const data=await response.json()
    if(current!==revision)return
    if(!response.ok) {el('status').textContent=data.error||'请检查地址';return}
    mapped=data.meters/1000
    el('status').textContent=data.from+' → '+data.to+(Number.isFinite(data.seconds)?' · 预计用时 '+clock(data.seconds*1000):'')
    render()
  }catch{
    if(current===revision)el('status').textContent='本地计价服务未响应，请检查电脑上的启动窗口和 Wi-Fi 连接，再重新查询。'
  }finally{
    go.disabled=false
    go.textContent='查询驾车距离并估价'
  }
}
let trip=null,watch=null,timer=null,wake=null
const locked=[...fields,el('reset'),el('map'),el('manual')]
function tick(){
  if(!trip)return
  const now=Date.now()
  el('elapsed').textContent=trip.elapsed(now)
  el('liveKm').textContent=(trip.meters/1000).toFixed(3)+' 公里'
  el('livePrice').textContent='¥ '+el('total').textContent
  if(trip.end===null&&now-(trip.last??trip.start)>15000)
    el('gps').textContent='定位信号中断，计时继续，暂未增加里程'
}
async function keepAwake(){
  if(!navigator.wakeLock||!trip||trip.end!==null||document.hidden||wake)return
  try{
    const lock=await navigator.wakeLock.request('screen')
    if(!trip||trip.end!==null){await lock.release();return}
    wake=lock
    lock.addEventListener('release',()=>{if(wake===lock)wake=null})
  }catch{}
}
document.addEventListener('visibilitychange',keepAwake)
window.addEventListener('beforeunload',event=>{
  if(trip&&trip.end===null){event.preventDefault();event.returnValue=''}
})
function finish(){
  trip.finish(Date.now())
  if(watch!==null)navigator.geolocation.clearWatch(watch)
  watch=null
  clearInterval(timer)
  wake?.release().catch(()=>{})
  wake=null
  tick()
  el('gps').textContent=trip.last===null?'未收到有效定位，无法核实实际车费':'行程已结束 · 已停止定位'
  el('action').textContent='清空并准备下一趟'
  el('action').className=''
  el('caption').textContent='行程结束 · 估算车费'
  if(trip.last===null) el('livePrice').textContent='—'
  locked.slice(-2).forEach(x=>x.disabled=false)
  render()
}
function resetTrip(){
  trip=null
  locked.forEach(x=>x.disabled=false)
  el('action').textContent='开始行程'
  el('gps').textContent=''
  el('lost').textContent=''
  el('meter').hidden=true
  el('caption').textContent='预估车费'
  render()
}
el('action').onclick=()=>{
  if(trip){if(trip.end===null)finish();else resetTrip();return}
  try{fare(0,...fields.map(x=>x.value))}catch{el('gps').textContent='请先检查计价规则';return}
  if(!navigator.geolocation){el('gps').textContent='请使用 HTTPS 或本机 localhost 并开启定位';return}
  const current=trip=new Trip(Date.now())
  locked.forEach(x=>x.disabled=true)
  el('caption').textContent='实时估算车费'
  el('meter').hidden=false
  el('action').textContent='结束行程'
  el('action').className='stop'
  el('gps').textContent='等待首次定位，请允许位置权限'
  render()
  tick()
  timer=setInterval(tick,250)
  keepAwake()
  const failed=error=>{
    if(trip!==current||current.end!==null)return
    if(error.code===1){
      finish()
      if(current.last===null)resetTrip()
      el('gps').textContent='定位权限被拒绝，请开启权限后重试'
    }else el('gps').textContent='定位暂不可用，等待信号恢复'
  }
  try{
    watch=navigator.geolocation.watchPosition(pos=>{
      if(trip!==current||current.end!==null)return
      const message=current.sample(pos,Date.now())
      if(!message)return
      el('gps').textContent=message
      if(current.missing)el('lost').textContent='定位曾中断超过 30 秒，缺失路段未计入。'
      render()
      tick()
    },failed,{enableHighAccuracy:true,maximumAge:0,timeout:15000})
  }catch{failed({code:1})}
}

fetch('/provider').then(r=>r.json()).then(({baidu,amap,offline})=>{
  if(offline){
    el('provider').textContent='当前环境无法访问地图。可使用实时计价或手动输入里程。'
    el('go').textContent='地图查询暂不可用'
    el('go').disabled=true
    return
  }
  el('provider').innerHTML=baidu?'百度地图 · 查询时仅发送起终点，预计用时仅供参考。':amap?'查询时将地址发送至高德地图。':'查询使用 <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap 贡献者</a> · Nominatim / OSRM，请仅输入公共地标。'
}).catch(()=>el('provider').textContent='地图服务未连接')
render()

if(location.hash==='#live')switchMode('live')

if(location.protocol==='http:'){
  fetch('/lan').then(r=>r.json()).then(({url})=>{
    if(!url)return
    const note=document.createElement('small')
    note.textContent='同一 Wi-Fi 访问地址  '+url+'  ·  手机通过 HTTP 可查路线和计价，实时定位需要 HTTPS。'
    document.querySelector('header').after(note)
  }).catch(()=>{})
}
