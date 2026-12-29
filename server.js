import {baiduRoute} from './baidu.js'
import {networkInterfaces} from 'node:os'
import {BlockList} from 'node:net'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {route} from './maps.js'
const port=Number(process.env.PORT || 4387)
const files=new Map([['/','index.html'],['/style.css','style.css'],['/app.js','app.js'],['/fare.js','fare.js'],['/trip.js','trip.js']])
const offline=process.env.TAXI_OFFLINE==='1'
let active=false
// Bind only loopback and the private Wi-Fi address, never VPN/public interfaces.
const wifi=networkInterfaces()[process.env.LAN_INTERFACE || 'en0']?.find(
  x=>x.family==='IPv4' && !x.internal && x.cidr && /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(x.address)
)
const subnet=new BlockList()
if(wifi)subnet.addSubnet(wifi.address,Number(wifi.cidr.split('/')[1]))
let lanURL=null
async function handle(req,res){
  function send(status,data,type='application/json'){
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'})
    res.end(typeof data==='object' ? JSON.stringify(data) : data)
  }
  try {
    const local=req.socket.localAddress==='127.0.0.1'
    const hosts=local?['localhost','127.0.0.1']:[wifi.address]
    if(!hosts.includes(req.headers.host?.split(':')[0]))return send(403,{})
    if(!local&&!subnet.check(req.socket.remoteAddress))return send(403,{})
    if(req.headers.origin && req.headers.origin!=='http://'+req.headers.host)return send(403,{})
    if(req.url==='/lan')return send(200,{url:lanURL})
    if(req.method==='GET' && files.has(req.url)){
      const name=files.get(req.url)
      const mime={html:'text/html',js:'text/javascript',css:'text/css'}[name.split('.')[1]]
      return send(200,await readFile(new URL('./public/'+name,import.meta.url),'utf8'),mime)
    }
    if(req.url==='/provider') return send(200,{offline,baidu:!!process.env.BAIDU_AK,amap:!!process.env.AMAP_KEY})
    if(req.method!=='POST'||req.url!=='/distance'||req.headers['content-type']!=='application/json') return send(404,{})
    if(offline)return send(503,{error:'本地服务正常，当前环境无法连接地图。可切换到手动输里程或实时计价。'})
    if(active) return send(429,{error:'正在查询，请稍后再试'})
    let body=''
    for await(const chunk of req.setEncoding('utf8')){
      body+=chunk
      if(body.length>1024) return send(413,{})
    }
    const {from,to}=JSON.parse(body)
    if(![from,to].every(v=>typeof v==='string'&&v.trim()&&v.length<=100)||from.trim()===to.trim())
      return send(400,{error:'请填写两个不同的地址'})
    active=true
    try {send(200,process.env.BAIDU_AK ? await baiduRoute(from.trim(),to.trim(),process.env.BAIDU_AK) : await route(from.trim(),to.trim()))}
    catch(e){send(502,{error:/^[一-龥]/.test(e.message)?e.message:'地图连接失败，请检查网络或手动输入里程'})}
    finally {active=false}
  } catch {send(400,{error:'请求失败'})}
}
createServer(handle).listen(port,'127.0.0.1',()=>{
  console.log('本机 http://127.0.0.1:'+port)
  if(!wifi)return console.warn('未找到局域网地址，仅本机可用')
  createServer(handle).on('error',err=>console.warn('局域网监听失败',err.code))
    .listen(port,wifi.address,()=>{
      lanURL='http://'+wifi.address+':'+port
      console.log('同一 Wi-Fi '+lanURL)
    })
})
