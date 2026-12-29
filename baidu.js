export async function baiduRoute(from,to,ak) {
  async function api(path,params){
    const url=new URL(path,'https://api.map.baidu.com')
    url.search=new URLSearchParams({...params,output:'json',ak})
    const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)})
    if(!response.ok) throw Error('百度地图暂不可用')
    const data=await response.json()
    if(data.status!==0) throw Error('百度地图查询失败，状态码 '+Number(data.status)+'，请检查地址或接口权限')
    return data.result
  }
  async function point(address){
    const result=await api('/geocoding/v3/',{address})
    const {lat,lng}=result?.location||{}
    if(!Number.isFinite(lat)||!Number.isFinite(lng)||['省','城市','区县','市'].includes(result.level))
      throw Error('请填写城市及更详细的地点')
    return lat.toFixed(6)+','+lng.toFixed(6)
  }
  const [origin,destination]=await Promise.all([point(from),point(to)])
  if(origin===destination)throw Error('起终点定位相同，请检查地址')
  const result=await api('/directionlite/v1/driving',{origin,destination})
  const path=result?.routes?.[0]
  if(!(path?.distance>0&&path.distance<=99999000&&path.duration>=0&&Number.isFinite(path.duration)))throw Error('没有可用的驾车路线')
  return {from,to,meters:Math.round(path.distance),seconds:Math.round(path.duration)}
}
