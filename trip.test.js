import test from 'node:test'
import assert from 'node:assert/strict'
import {Trip,clock} from './public/trip.js'
import {fare} from './public/fare.js'
import {baiduRoute} from './baidu.js'
const fix=(meters,timestamp,accuracy=4)=>({timestamp,coords:{latitude:meters/6371000*180/Math.PI,longitude:0,accuracy}})
test('百度预计用时转换与实际时间独立',()=>{
  assert.equal(clock(807000),'00:13:27')
  const t=new Trip(100)
  assert.equal(t.elapsed(3601100),'01:00:01')
  t.finish(3602100)
  assert.equal(t.elapsed(7200100),'01:00:02')
})
test('模拟 10 公里，跨过起步里程，结束后不再更新',()=>{
  const t=new Trip(0)
  for(let i=0;i<=100;i++){
    t.sample(fix(i*100,i*5000),i*5000)
    const total=fare(Math.round(t.meters)/1000,8,3,2.4).total
    assert.equal(total,800+Math.max(0,i-30)*24)
  }
  t.finish(500000)
  t.sample(fix(10100,505000),505000)
  assert.equal(Math.round(t.meters),10000)
  assert.equal(t.elapsed(505000),'00:08:20')
})
test('静止漂移、低精度、跳点、乱序和定位中断',()=>{
  const t=new Trip(1000)
  for(const [d,ms,acc] of [[0,1000],[3,2000],[500,3000],[55,4000,80],[50,1500],[900,50000],[915,51000]])
    t.sample(fix(d,ms,acc),ms)
  assert.equal(Math.round(t.meters),15)
  assert.equal(t.missing,true)
})
test('百度坐标顺序、精度及米秒单位',async ctx=>{
  const rows=[{location:{lat:32,lng:118}},{location:{lat:31,lng:119}},{routes:[{distance:7713,duration:807}]}]
  ctx.mock.method(globalThis,'fetch',async url=>{
    if(rows.length===1)assert.equal(url.searchParams.get('origin'),'32.000000,118.000000')
    return Response.json({status:0,result:rows.shift()})
  })
  assert.deepEqual(await baiduRoute('a','b','dummy'),{from:'a',to:'b',meters:7713,seconds:807})
})
