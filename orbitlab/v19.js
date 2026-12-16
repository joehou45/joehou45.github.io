'use strict'
function path19(v,p){
 if(!Number.isFinite(p.rate)||p.rate<=0||p.rate>90||p.lo>=p.hi)throw Error('轉速或限位設定不合法')
 let last
 let a=v.track.map(x=>{
  let az=x.az+p.zero,el=x.el+p.tilt
  if(last)az+=360*Math.round((last.az-az)/360)
  if(!Number.isFinite(az+el+x.t)||el<0||el>90)throw Error('仰角超出 0–90°')
  if(last&&(x.t<=last.t||Math.max(Math.abs(az-last.az),Math.abs(el-last.el))>p.rate*(x.t-last.t)/1000+1e-6))throw Error('超過轉速限制')
  return last={az,el,t:x.t}
 })
 let low=Math.min(...a.map(x=>x.az)),high=Math.max(...a.map(x=>x.az))
 let k=Math.ceil((p.lo-low)/360)
 if(high+k*360>p.hi)throw Error('無法在方位限位內連續跟蹤')
 return a.map(x=>({...x,az:x.az+k*360}))
}
function target19(a,t){
 let i=a.findIndex(x=>x.t>=t)
 if(i<0||t<a[0].t)throw Error('不在過境時段')
 let x=a[i],y=a[i-1]||x,f=i?(t-y.t)/(x.t-y.t):1
 return {az:y.az+(x.az-y.az)*f,el:y.el+(x.el-y.el)*f}
}
function panel19(root,r,v,p){
 let a
 try{a=path19(v,p)}catch(e){root.textContent=e.message;return}
 root.innerHTML='<p>預覽 · 方位 / 仰角 °</p>'+labCanvas('rot19',640,140)+
 '<input id="seek19" type="range" min="0" max="'+(a.length-1)+'" value="0"><p id="axis19"></p><button id="link19">連接 USB</button> <button disabled id="go19">開始實機跟蹤</button> <button id="off19" style="background:#b32132;color:white;padding:12px;font-weight:bold">緊急停止並斷線</button><p id="msg19"></p><p>限 OL19 韌體，115200 baud。範例方位 0–180°，超出需配套韌體。先校正零位、實體限位與獨立斷電，確認機構淨空。解除 PWM 不保證立即煞停。切換頁面即停止。<a href="rotator.ino" download>雙伺服範例</a></p>'
 labLine($('rot19'),[a.map(x=>x.az),a.map(x=>x.el)])
 let seek=$('seek19'),msg=$('msg19'),link=$('link19'),go=$('go19'),off=$('off19')
 seek.oninput=()=>{let x=a[+seek.value];$('axis19').textContent=local18(x.t)+' · '+fixed(x.az)+'° / '+fixed(x.el)+'°'}
 seek.oninput()
 if(!navigator.serial||p.clock||!valid18(r,v)){
  off.disabled=link.disabled=true;msg.textContent='僅預覽。實機需 Web Serial、目前 UTC、已確認頻率及七天內 TLE。';return
 }
 let port,writer,reader,pending,seq=0,timer,closed=false,buffer=''
 const send=s=>writer.write(new TextEncoder().encode(s+'\n'))
 async function close(reason){
  if(closed)return
  closed=true;clearInterval(timer);go.disabled=link.disabled=true;msg.textContent=reason
  document.removeEventListener('visibilitychange',hide)
  window.removeEventListener('pagehide',hide)
  navigator.serial.removeEventListener('disconnect',lost)
  try{if(writer)await send('OL19 STOP')}catch{}
  try{await reader?.cancel()}catch{}
  reader?.releaseLock();writer?.releaseLock()
  try{await port?.close()}catch{}
 }
 function lost(e){if(e.target===port||e.port===port)close('USB 已斷線，等待控制器看門狗')}
 function hide(){close('已要求停止，請確認機構停止')}
 off.onclick=hide
 link.onclick=async()=>{
  link.disabled=true
  try{
   port=await navigator.serial.requestPort()
   if(closed)return
   await port.open({baudRate:115200})
   if(closed)return port.close()
   writer=port.writable.getWriter();reader=port.readable.getReader()
   navigator.serial.addEventListener('disconnect',lost)
   if(document.hidden)return hide()
   document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',hide)
   let running=false,ready=false,last=0,start=Date.now()
   go.onclick=()=>{
    if(!ready||closed||Date.now()<v.rise||Date.now()>v.set){msg.textContent='請於過境期間操作';return}
    running=true;go.disabled=true;last=Date.now()
   }
   timer=setInterval(async()=>{
    try{
     let t=Date.now()
     if(!ready){
      if(t-start>6000)throw Error('韌體握手逾時')
      await send('OL19 HELLO');return
     }
     if(!running)return
     if(t-last>800||t<last)throw Error('控制逾時')
     if(pending)return
     let x=target19(a,t);last=t;pending='ACK '+(++seq)
     let cmd='OL19 POINT '+seq+' '+x.az.toFixed(2)+' '+x.el.toFixed(2)+' '+p.rate
     msg.textContent=cmd;await send(cmd)
    }catch(e){close(e.message)}
   },250)
   while(!closed){
    let {value,done}=await reader.read()
    if(done)throw Error('裝置斷線')
    buffer+=new TextDecoder().decode(value)
    if(buffer.length>512)throw Error('回覆過長')
    let lines=buffer.split('\n');buffer=lines.pop()
    for(let l of lines){
     l=l.trim()
     if(!ready&&l==='OL19 READY'){ready=true;go.disabled=false;msg.textContent='已連接，等待手動啟動'}
     else if(l===pending)pending=null
     else if(l.startsWith('ERR'))throw Error(l)
    }
   }
  }catch(e){close(e.message)}
 }
 return hide
}
jobs9[19]=plan18
views9[19]=(root,r,p,stop)=>render18(root,r,p,stop,panel19)
registerLab(19,'雙軸天線',{...params18,zero:['方位校正 °',0,-360,360],tilt:['仰角校正 °',0,-90,90],lo:['方位下限 °',0,-360,360],hi:['方位上限 °',180,0,720],rate:['每軸最大 °/s',15,0.1,90]},(...a)=>runPanel9(19,...a))
notes9.push('V19 · OL19 USB 雙軸控制。軌跡預覽不會驅動馬達。')
