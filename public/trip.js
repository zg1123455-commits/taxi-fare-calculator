export function clock(ms){
  const s=Math.max(0,Math.floor(ms/1000))
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function gap(a,b){
  const rad=Math.PI/180
  const h=Math.sin((a.latitude-b.latitude)*rad/2)**2+
    Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((a.longitude-b.longitude)*rad/2)**2
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)))
}
export class Trip {
  constructor(now){
    this.start=now
    this.meters=0
    this.anchor=null
    this.end=null
    this.last=null
    this.missing=false
  }
  elapsed(now){return clock((this.end??now)-this.start)}
  finish(now){this.end??=now}
  sample({coords:c,timestamp:t},now){
    if(this.end!==null||!Number.isFinite(t)||t<this.start||(this.last!==null&&t<=this.last)||now-t>15000||t>now+1000)return
    if(!(c.accuracy>0&&c.accuracy<=40&&Math.abs(c.latitude)<=90&&Math.abs(c.longitude)<=180))
      return '定位精度不足，等待更好的信号'
    const a=this.anchor
    const lost=this.last!==null&&t-this.last>30000
    this.last=t
    if(lost)this.missing=true
    const status='定位中 · 精度约 '+Math.ceil(c.accuracy)+' 米'
    if(a&&!lost){
      const d=gap(a,c)
      if(d<Math.max(6,a.accuracy,c.accuracy)||c.speed===0)return status
      if(d>60*(t-a.time)/1000+Math.max(a.accuracy,c.accuracy))return '已忽略异常定位跳点'
      this.meters+=d
    }
    this.anchor={latitude:c.latitude,longitude:c.longitude,accuracy:c.accuracy,time:t}
    return status
  }
}
