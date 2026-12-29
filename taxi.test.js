import test from 'node:test'
import assert from 'node:assert/strict'
import {fare} from './public/fare.js'
import {route} from './maps.js'
for(const [km,expected] of [[0,800],[2,800],[3,800],[3.001,800],[3.5,920],[10.2,2528]]){
  test(km+' km',()=>assert.equal(fare(km,8,3,2.4).total,expected))
}
test('半分进位',()=>assert.equal(fare(3.005,14.5,3,1).total,1451))
test('拒绝无效里程',()=>{for(const v of [-1,'',1.0001,'1e3'])assert.throws(()=>fare(v,8,3,2))})
for(const key of ['fake','']){
  test(key?'高德':'OSM',async t=>{
    const data=['1,2','3,4'].map(location=>key?{geocodes:[{location}]}:[{lon:location[0],lat:location[2]}])
    data.push(key?{route:{paths:[{distance:'10200'}]}}:{routes:[{distance:10200.1}]})
    t.mock.method(globalThis,'fetch',async url=>{
      if(data.length===1)assert.ok(url.includes(key?'origin=1%2C2&destination=3%2C4':'driving/1,2;3,4'))
      return Response.json(data.shift())
    })
    assert.equal((await route('A','B',key)).meters,10200)
  })
}
