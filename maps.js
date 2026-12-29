const cache = new Map()
let queue = Promise.resolve()
let next = 0
async function lookup(query) {
  if(cache.has(query)) return cache.get(query)
  await new Promise(resolve=>setTimeout(resolve,Math.max(0,next-Date.now())))
  next = Date.now()+1100
  const [place] = await request('https://nominatim.openstreetmap.org/search',{
    q:query,format:'jsonv2',limit:1,'accept-language':'zh-CN'
  })
  if(!place) throw Error('未找到地点，请补充城市、区县或附近地标')
  const result = {point:place.lon+','+place.lat,name:place.display_name}
  if(cache.size>=100) cache.delete(cache.keys().next().value)
  cache.set(query,result)
  return result
}
async function request(url,params) {
  const response = await fetch(url+'?'+new URLSearchParams(params),{
    signal:AbortSignal.timeout(8500),headers:{'User-Agent':'TaxiFareLocal/1.0 (personal desktop route calculator)'}
  })
  if(!response.ok) throw Error('地图服务暂不可用')
  const data=await response.json()
  if(data.status==='0') throw Error('高德查询失败，请检查 Web 服务密钥、权限和配额')
  return data
}
export async function route(from,to,key=process.env.AMAP_KEY) {
  async function point(address) {
    if(!key) {
      const pending=queue.then(()=>lookup(address))
      queue=pending.catch(()=>{})
      return pending
    }
    const data=await request('https://restapi.amap.com/v3/geocode/geo',{key,address})
    const item=data.geocodes?.[0]
    if(!item?.location || ['省','市','区县'].includes(item.level)) throw Error('请补充详细地址或地标')
    return {point:item.location,name:item.formatted_address}
  }
  const a=await point(from), b=await point(to)
  if(a.point===b.point) throw Error('起终点定位相同，请检查地址')
  let distance
  if(key) {
    const data=await request('https://restapi.amap.com/v3/direction/driving',{
      key,origin:a.point,destination:b.point,extensions:'base'
    })
    distance=data.route?.paths?.[0]?.distance
  } else {
    const data=await request('https://router.project-osrm.org/route/v1/driving/'+a.point+';'+b.point,{overview:'false',steps:'false'})
    distance=data.routes?.[0]?.distance
  }
  if(!(distance>0 && distance<=99999000)) throw Error('未找到可用的驾车路线')
  return {meters:Math.round(distance),from:a.name,to:b.name}
}
