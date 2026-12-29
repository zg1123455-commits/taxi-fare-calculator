import {readFileSync,writeFileSync} from 'node:fs'
const read=file=>readFileSync('public/'+file,'utf8')
const script=read('fare.js').replace('export function','function')+
read('trip.js').replaceAll('export ','')+read('app.js').replace(/^import .*$/gm,'').split("fetch('/provider')")[0]+
"switchMode('manual');document.querySelector('.tabs').hidden=true;document.querySelector('.tabs').style.display='none';"
writeFileSync('出租车计价器.html',read('index.html')
.replace('<link rel="stylesheet" href="/style.css">','<style>'+read('style.css')+'</style>')
.replace('<script type="module" src="/app.js"></script>',()=>'<script>'+script+'</script>')
.replace('出租车计价器</small>','离线版 · 手动里程</small>'))
