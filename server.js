import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {route} from './maps.js'
const port=Number(process.env.PORT || 4387)
const files=new Map([['/','index.html'],['/style.css','style.css'],['/app.js','app.js'],['/fare.js','fare.js']])
let active=false
createServer(async(req,res)=>{
  function send(status,data,type='application/json'){
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'})
    res.end(typeof data==='object' ? JSON.stringify(data) : data)
  }
  try {
    if(!['localhost','127.0.0.1'].includes(req.headers.host?.split(':')[0])) return send(403,{})
    if(req.method==='GET' && files.has(req.url)){
      const name=files.get(req.url)
      const mime={html:'text/html',js:'text/javascript',css:'text/css'}[name.split('.')[1]]
      return send(200,await readFile(new URL('./public/'+name,import.meta.url),'utf8'),mime)
    }
    if(req.url==='/provider') return send(200,{amap:!!process.env.AMAP_KEY})
    if(req.method!=='POST'||req.url!=='/distance'||req.headers['content-type']!=='application/json') return send(404,{})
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
    try {send(200,await route(from.trim(),to.trim()))}
    catch(e){send(502,{error:/^[一-龥]/.test(e.message)?e.message:'地图连接失败，请检查网络或手动输入里程'})}
    finally {active=false}
  } catch {send(400,{error:'请求失败'})}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
