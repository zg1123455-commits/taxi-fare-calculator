import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync('public/'+f,'utf8')
async function browserRequest(url,options) {
  if(url==='/provider') return Response.json({amap:false})
  const {from,to}=JSON.parse(options.body)
  if(!from.trim()||!to.trim()||from.trim()===to.trim())return Response.json({error:'请填写两个不同的地点'},{status:400})
  async function get(url){
    const result=await window.fetch(url,{signal:AbortSignal.timeout(12000)})
    if(!result.ok)throw Error()
    return result.json()
  }
  async function locate(address){
    const result=await get('https://photon.komoot.io/api/?limit=1&q='+encodeURIComponent(address))
    const place=result.features?.[0]
    if(!place)return null
    const p=place.properties
    return {coords:place.geometry.coordinates.join(','),name:[p.city,p.district,p.name].filter(Boolean).join(' ')}
  }
  try{
    const a=await locate(from),b=await locate(to)
    if(!a||!b||a.coords===b.coords)return Response.json({error:'地点未找到或相同，请尝试其他地标。'},{status:400})
    const route=await get('https://router.project-osrm.org/route/v1/driving/'+a.coords+';'+b.coords+'?overview=false&steps=false')
    const meters=Math.round(route.routes?.[0]?.distance)
    if(!(meters>0))throw Error()
    return Response.json({meters,from:a.name,to:b.name})
  }catch{return Response.json({error:'地图连接失败或没有可用路线，请手动输入里程。'},{status:502})}
}
const script=browserRequest.toString()+'\n'+read('fare.js').replace('export function','function')+
read('trip.js').replaceAll('export ','')+read('app.js').replace(/^import .*$/gm,'').replaceAll('fetch(','browserRequest(').replace('Nominatim','Photon')
writeFileSync('../TaxiFare.html',read('index.html')
.replace('<link rel="stylesheet" href="/style.css">','<style>'+read('style.css')+'</style>')
.replace('<script type="module" src="/app.js"></script>',()=>'<script type="module">'+script+'</script>'))
