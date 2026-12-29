import {fare} from './fare.js'
const el=id=>document.getElementById(id)
const fields=['base','included','rate'].map(el)
const defaults=fields.map(input=>input.value)
function fill(values){fields.forEach((input,i)=>input.value=values[i])}
try {
  const saved=JSON.parse(localStorage.getItem('taxiRules'))
  if(Array.isArray(saved)&&saved.length===3){fare(0,...saved);fill(saved)}
} catch {}
let manual=false, mapped=null, revision=0
const money=cents=>'¥ '+(cents/100).toFixed(2)
function render(){
  const rules=fields.map(input=>input.value)
  const km=manual?el('km').value:mapped
  for(const id of ['total','distance','extra','charge','start']) el(id).textContent='—'
  el('formula').textContent='输入起终点或里程后查看明细'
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
function switchMode(value){
  manual=value
  el('route').hidden=value
  el('direct').hidden=!value
  el('manual').setAttribute('aria-pressed',value)
  el('map').setAttribute('aria-pressed',!value)
  clearRoute()
}
el('map').onclick=()=>{if(manual)switchMode(false)}
el('manual').onclick=()=>{if(!manual)switchMode(true)}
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
    const data=await response.json()
    if(current!==revision)return
    if(!response.ok) {el('status').textContent=data.error||'请检查地址';return}
    mapped=data.meters/1000
    el('status').textContent='请核对匹配地点 · '+data.from+' → '+data.to
    render()
  }catch{
    if(current===revision)el('status').textContent='连接失败，请尝试手动输入里程'
  }finally{
    go.disabled=false
    go.textContent='查询驾车距离并估价'
  }
}
fetch('/provider').then(r=>r.json()).then(({amap})=>{
  el('provider').innerHTML=amap?'查询时将地址发送至高德地图。':'查询使用 <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap 贡献者</a> · Nominatim / OSRM，请仅输入公共地标。'
}).catch(()=>el('provider').textContent='地图服务未连接')
render()
