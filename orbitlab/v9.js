'use strict'
const jobs9={},hooks9={},notes9=['V9 · 7 天 FIREYE 課程預算與實際傳輸分列。B1 每日 0.740 / 3.962 GB，B2 峰值 1.250 GB、掃描上限 29 Mbps，B3 窗口負載 7.208 W。舊版電力另有相容模式。']
// Snapshot of the course fixture runs. Rows are also checked by Node tests.
const reference25=[
 ['B1 GB/day',[.74,3.96],[.739681,3.962325]],['B2 GB · Mbps',[1.249,29],[1.250,29]],
 ['B3 W',[7.21],[7.207683]],['B4 %',[80.3,99.1],[81.9089,98.4009]],
 ['B5 W',[13.55,14.54],[13.54239,14.53907]],['B6 °C',[-19,20.4],[-19.05043,20.43692]],
 ['B7 m/s · g',[232.4,1611,455,80],[232.35951,1611.293,454.856,79.765]],
 ['B8 dB',[12.64],[12.63542]],['B9 h',[13.83,1.53],[14.02251,1.56266]],['B10 m/s · kg',[10043,2659],[10043.108,2659.322]]
]
function versionNotes(){return '<h3>課程驗收 · 固定情境測試紀錄</h3>'+table(['項目','課程參考','模擬結果','差值'],reference25.map(([k,a,b])=>[k,a.join(' / '),b.join(' / '),b.map((v,i)=>+(v-a[i]).toFixed(6)).join(' / ')]))+notes9.map(s=>'<p>'+esc(s)+'</p>').join('')}
function fire9(){
 let a=courseCase('A'),b=courseCase('B')
 a.sats[0].size='6U'
 return {...a,title:'FIREYE · 7 日任務',sites:a.sites.concat(b.sites),targetCount:a.sites.length,accessOptions:{ids:[0]}}
}
function geometry9(m,p,progress=()=>{}){
 let s=m.sats[m.si],a=m.start,b=a+m.hours*H,edges=new Map,cache=new Map
 function push(t,k,v){if(!edges.has(t))edges.set(t,[]);edges.get(t).push([k,v])}
 function lookup(t){
  if(cache.has(t))return cache.get(t)
  let v=ecf(s,t);if(cache.size<48000)cache.set(t,v)
  return v
 }
 let sets=[[],[]]
 m.sites.forEach((g,i)=>{
  const j=m.targetCount?+(i>=m.targetCount):+(i===m.gi)
  for(let w of passes({...s,cone:j?p.dcone:p.icone},g,a,b,{useCone:true},lookup)){
   sets[j].push([w.rise,w.set]);push(w.rise,j,i+1);push(w.set,j,-i-1)
  }
  progress(.32*(i+1)/m.sites.length)
 })
 const light=lightWindows(s,a,b)
 for(let [i,rows] of [light.sunlight,light.penumbra,light.umbra].entries())for(let [x] of rows)push(x,2,i)
 let image=unionIntervals(sets[0]),link=unionIntervals(sets[1])
 if(p.sunOnly)image=intersectIntervals(image,light.sunlight)
 if(p.detumble)push(Math.min(b,a+p.detumble*1000),3,0)
 push(b,3,0)
 return {image,link,light,events:[...edges].sort((x,y)=>x[0]-y[0])}
}
function budget9(ev,m,p){
 let span=m.hours*3600,seconds=l=>l.reduce((n,[a,b])=>n+(b-a)/1000,0)
 let i=seconds(ev.image),d=seconds(ev.link),rate=p.rate*p.eff/100
 let changes=[]
 for(let [list,k] of [[ev.image,0],[ev.link,1]])for(let [a,b] of list)changes.push([a,k,1],[b,k,-1])
 changes.sort((x,y)=>x[0]-y[0])
 let limit=0
 for(let f=1;f<=60;f++){
  let v=p.gb*80*p.fill,t=m.start,on=[0,0],ok=true
  for(let [x,k,z] of changes){
   v=Math.max(0,v+(x-t)/1000*(f*on[0]-rate*on[1]))
   if(v>=8000*p.gb){ok=false;break}
   t=x;on[k]+=z
  }
  if(ok)limit=f
 }
 return {created:i*p.img/8000*24/m.hours,capacity:d*rate/8000*24/m.hours,
  watts:p.bus+p.adcs+(p.camera*i+p.radio*d)/span,limit}
}
function buffers9(size){
 return Object.fromEntries(['t','soc','gb','pv','load','mode','image','link','light','sent','lost'].map(k=>[k,k==='t'?new Float64Array(size):new Float32Array(size)]))
}
function legacy9(m){
 let s=m.sats[m.si],a=m.start,b=a+m.hours*H,w=passes(s,m.sites[m.gi],a,b)
 let ref=simulateEPS(s,s.eps||epsBase,a,b,w,m.preciseLight===true),c=buffers9(ref.series.length)
 ref.series.forEach((r,j)=>{c.t[j]=r.next;c.soc[j]=r.after;c.pv[j]=r.pv;c.load[j]=r.load;c.link[j]=+r.tx;c.light[j]=r.penumbra?1:r.eclipse?2:0})
 return {channels:c,log:[],actualW:ref.demand/m.hours,legacy:true,start:a,end:b}
}
function ordered28(modules){
 return modules.slice().sort((a,b)=>a.order-b.order)
}
function simulate9(m,p,ev,progress){
 return clock9(m,p,ev,progress).next().value
}
function* clock9(m,p,ev,progress=()=>{}){
 if(p.profile===2)return legacy9(m)
 if(p.low>=p.high)throw Error('恢復電量須高於安全模式門檻')
 ev=ev||geometry9(m,p,progress)
 const budget=budget9(ev,m,p),a=m.start,b=a+m.hours*H,s=m.sats[m.si],dt=p.dt*1000
 const cell={...epsBase,...s.eps,mode:['zenith','sun','sides'][p.panel]},cap=p.wh,init=cap*p.initial/100
 const peakW=p.area*.1361*p.cell*p.mppt/10000,rate=p.rate*p.eff/100,capacity=p.gb*8000
 let stored=capacity*p.fill/100,initial=stored,wh=init,sent=0,made=0,overflow=0,peak=stored,energy=0,charge=0,draw=0,short=0,waste=0
 let fifo=fifo31(initial)
 let states=['NOMINAL','SAFE','DETUMBLE'],targets=new Set,stations=new Set,light=0,log=[]
 let mode=0,image=false,link=false,changed=[-Infinity,-Infinity,-Infinity],i=0,n=0,t=a,nextGrid=a+dt
 let c=buffers9(Math.ceil((b-a)/dt)+ev.events.length+4)
 const state={t,geo:{targetsInView:targets,stationsInView:stations},mode:'NOMINAL',act:{},att:null,therm:null,power:{capWh:cap},data:{capMbit:capacity},log}
 const modules=ordered28(Object.values(hooks9).filter(x=>x.enabled(m,p))),ctx={m,p,s,ev}
 for(let mod of modules){mod.init(state,ctx);for(let k of mod.channels)c[k]=new Float32Array(c.t.length)}
 while(t<b){
  while(ev.events[i]?.[0]<=t){
   for(let [k,id] of ev.events[i++][1]){
    if(k===2)light=id
    if(k<2){let set=k?stations:targets;if(id>0)set.add(id-1);else set.delete(-id-1)}
   }
  }
  if(nextGrid<=t)nextGrid+=dt
  let end=Math.min(b,nextGrid,ev.events[i]?.[0]??b),sec=(end-t)/1000
  let soc=100*wh/cap,old=mode,im=image,tx=link
  let safe=soc<p.low||(mode===1&&soc<=p.high)
  let wanted=safe?1:t<a+p.detumble*1000?2:0
  if(wanted!==mode&&(wanted===1||t-changed[0]>=p.dwell*1000)){changed[0]=t;mode=wanted}
  state.t=t;state.mode=states[mode];state.geo.sunlit=light===0;state.geo.light=['sun','penumbra','umbra'][light]
  state.power.socWh=wh;state.data.storedMbit=stored;state.data.overflowMbit=overflow
  image=!mode&&!!targets.size&&(!p.sunOnly||!light)&&(p.drop||stored<capacity)
  link=!mode&&!!stations.size&&(p.full||stored>0)
  // Require a stable off period before restarting after a forced stop.
  if(!im&&t-changed[1]<p.imgDwell*1000)image=false
  if(!mode&&tx&&!link&&stations.size&&t-changed[2]<p.txDwell*1000)link=true
  if(p.twin){
   let frame={v:1,seq:n,utc:t,dt:sec,soc:Math.floor(soc),fill:stored>0?Math.max(1,Math.floor(100*stored/capacity)):0,allow:(image?1:0)|(link?2:0),light}
   let cmd=reply16(frame,yield frame)
   image=!!(cmd&1);link=!!(cmd&2)
  }
  state.act.imaging=!!image;state.act.downlink=!!link
  for(let mod of modules)mod.before?.(state,sec,ctx)
  image=!!state.act.imaging;link=!!state.act.downlink
  if(im!==image)changed[1]=t
  if(tx!==link)changed[2]=t
  if(t===a||old!==mode||im!==image||tx!==link){
   let label=(j,u,v)=>states[j]+(u?' + IMG':'')+(v?' + TX':'')
   log.push([t,t===a?'START':label(old,im,tx),label(mode,image,link),mode===1?'SOC 保護':old===1?'SOC 恢復':mode===2?'消旋計時':stored>=capacity?'記錄器已滿':!stored?'記錄器空':'幾何或排程切換'])
  }
  let created=image?p.img*sec:0,transferred=link?Math.min(stored+created,rate*sec):0
  let activeSec=link?(p.full||t-changed[2]<p.txDwell*1000?sec:transferred/rate):0
  let load=p.bus+p.adcs+(image?p.camera:0)+p.radio*activeSec/sec
  let gen=light===2?0:peakW*illumination(s,(t+end)/2,cell,true).gain
  state.power.genW=gen;state.power.loadW=load
  for(let mod of modules)mod.step?.(state,sec,ctx)
  gen=state.power.genW;load=state.power.loadW
  let incoming=gen*sec/3600*p.charge/100,outgoing=load*sec/3600*100/p.discharge
  charge+=incoming;draw+=outgoing;energy+=load*sec/3600
  let next=wh+incoming-outgoing
  waste+=Math.max(0,next-cap);short+=Math.max(0,-next);wh=clamp(next,0,cap)
  let lost=Math.min(created,Math.max(0,stored+created-transferred-capacity))
  if(created)fifo.add(t,created-lost,lost)
  if(transferred)fifo.send(t,transferred,rate)
  stored+=created-transferred;made+=created;sent+=transferred
  overflow+=Math.max(0,stored-capacity);stored=clamp(stored,0,capacity);peak=Math.max(peak,stored)
  c.t[n]=end;c.soc[n]=100*wh/cap;c.gb[n]=stored/8000;c.pv[n]=gen;c.load[n]=load;c.mode[n]=mode;c.image[n]=+image;c.link[n]=activeSec/sec;c.light[n]=light;c.sent[n]=sent/8000;c.lost[n]=overflow/8000
  for(let mod of modules)for(let k of mod.channels)c[k][n]=state[k]
  t=end;n++;if(!(n%16384))progress(.35+.65*(t-a)/(b-a))
 }
 for(let k in c)c[k]=c[k].subarray(0,n)
 return {delivery:stats31(fifo.records,p.deadline??12,b),channels:c,start:a,end:b,log,budget,peak,overflow,sentGB:sent/8000,actualW:energy/m.hours,waste,short,charge,draw,
  balance:(wh-init-charge+draw+waste-short)/Math.max(1,charge,draw),mass:initial+made-sent-overflow-stored,dataError:Math.abs(initial+made-sent-overflow-stored)/Math.max(1,initial+made)}
}
const params9={profile:['情境',0,['FIREYE 七天','目前任務','舊電力相容']],dt:['步長 s',10,1,60],full:['發射機',0,['傳完即停','全窗口預算']],sunOnly:['拍攝條件',0,['不限日照','衛星全日照']],icone:['成像半角 °',40,.1,90],dcone:['下傳半角 °',60,.1,90],gb:['容量 GB',5,.001,5000],fill:['初始存量 %',25,0,100],img:['成像 Mbps',5,.01,5000],rate:['下傳 Mbps',10,.01,5000],eff:['鏈路效率 %',90,1,100],drop:['滿載處理',0,['暫停拍攝','丟棄超量']],bus:['匯流排 W',3,0,500],adcs:['ADCS W',3.5,0,500],camera:['相機 W',10,0,500],radio:['下傳 W',14,0,500],wh:['電池 Wh',80,.1,1e5],initial:['初始電量 %',85,0,100],low:['安全模式 %',30,0,99],high:['恢復 %',50,1,100],panel:['面板',0,['天頂','追日','四側']],area:['面積 cm²',1200,0,50000],cell:['電池片效率 %',28,0,100],mppt:['MPPT %',95,1,100],charge:['充電效率 %',94,1,100],discharge:['放電效率 %',92,1,100],detumble:['起始消旋 s',0,0,86400],dwell:['模式停留 s',0,0,3600],imgDwell:['攝影重啟間隔 s',0,0,3600],txDwell:['通訊停留 s',0,0,3600]}
jobs9[9]=(m,p,progress)=>simulate9(p.profile?m:fire9(),p,null,progress)
registerLab(9,'任務時間軸',params9,(...args)=>runPanel9(9,...args))

const views9={}
function runPanel9(n,root,p,stop,active){
 let scripts=[...document.scripts].filter(s=>/^(satellite\.min|engine|power|v\d+)\.js$/.test(s.dataset.source||s.src.split('/').pop().split('?')[0]))
 let parts=scripts.map(s=>s.src?'importScripts('+JSON.stringify(s.src)+');\n':s.textContent+'\n;\n')
 parts.push('onmessage=async({data:{m,p,n}})=>{try{postMessage({result:await jobs9[n](m,p,f=>postMessage({f}))})}catch(e){postMessage({error:e.message})}}')
 let url=URL.createObjectURL(new Blob(parts,{type:'text/javascript'})),w=new Worker(url)
 let limit=p.firmware?setTimeout(()=>{done();if(active())root.textContent='自訂韌體逾時，已停止模擬'},30000):null
 let done=()=>{clearTimeout(limit);w.terminate();URL.revokeObjectURL(url)}
 stop(done)
 root.innerHTML='<progress max="1"></progress> <button>取消模擬</button>'
 root.querySelector('button').onclick=()=>{done();root.textContent='已取消'}
 w.onerror=e=>{done();root.textContent=e.message}
 w.onmessage=({data:d})=>{
  if(!active())return
  if(d.f!=null){root.querySelector('progress').value=d.f;return}
  done()
  if(d.error){root.textContent=d.error;return}
  try{(views9[n]||(d.result.channels?timeline9:summary9))(root,d.result,p,stop)}catch(e){root.textContent=e.message}
 }
 w.postMessage({n,p,m:JSON.parse(JSON.stringify(mission))})
}
function summary9(root,r){
 root.innerHTML=stats(r.metrics||[])+'<p>'+esc(r.desc||'')+'</p>'+(r.series?labCanvas('curve9',640,210):'')+(r.rows?table(r.head,r.rows.slice(0,300))+'<button id="save9">匯出 CSV</button>':'')
 if(r.series)labLine($('curve9'),r.series)
 if(r.rows)$('save9').onclick=()=>csv('analysis',[r.head,...r.rows])
}
function timeline9(root,r,p){
 let c=r.channels,b=r.budget,N=c.t.length,keys=Object.keys(c),metrics=[['平均負載',fixed(r.actualW,3)+' W']]
 if(b)metrics.push(['產生 / 可傳 GB/日',fixed(b.created,3)+' / '+fixed(b.capacity,3)],['窗口預算',fixed(b.watts,3)+' W'],['實傳 / 溢出 GB',fixed(r.sentGB,3)+' / '+fixed(r.overflow/8000,3)],['峰值 GB / 速率上限 Mbps',fixed(r.peak/8000,3)+' / '+b.limit],['棄電 / 缺電 Wh',fixed(r.waste,2)+' / '+fixed(r.short,2)])
 let groups=[['soc'],['gb'],['pv','load'],...(r.groups||[])]
 root.innerHTML=stats(metrics.concat(r.metrics||[]))+'<p>'+esc(r.desc||'')+'</p>'+labCanvas('gantt9',640,78)+'<input id="seek9" style="width:100%" type="range" min="0" max="'+(N-1)+'" value="0"><p id="read9"></p><button id="save9">UTC CSV</button> <button id="sync9">同步地球'+(!p.profile?'（取代目前任務）':'')+'</button>'+groups.map((g,i)=>'<p>'+g.join(' / ')+'</p>'+labCanvas('curve'+i,640,124)).join('')+table(['UTC · 前 200 筆','原模式','新模式','原因'],r.log.slice(0,200).map(([t,...a])=>[stamp(t),...a]))
 latency31(root,r.delivery)
 let g=$('gantt9').getContext('2d'),idx=[],j=0
 for(let x=0;x<560;x++){
  while(j<N-1&&c.t[j]<r.start+(r.end-r.start)*x/560)j++
  idx.push(j)
 }
 ;['模式','拍攝','下傳','地影'].forEach((l,i)=>{
  g.fillStyle='#abc';g.font='14px sans-serif';g.fillText(l,4,16+i*19)
  for(let k=0;k<N;k++){
   let x=((k?c.t[k-1]:r.start)-r.start)*560/(r.end-r.start)
   g.fillStyle=i===0?['#48dfbc','#ff8162','#f8cb69'][c.mode[k]]:c[['','image','link','light'][i]][k]?['','#7fcaff','#db9dfa','#617794'][i]:'#1b283b'
   g.fillRect(68+x,i*19,Math.max(1,(c.t[k]-r.start)*560/(r.end-r.start)-x),15)
  }
 })
 groups.forEach((a,i)=>labLine($('curve'+i),a.map(k=>idx.map(j=>c[k][j]))))
 let seek=$('seek9')
 seek.oninput=()=>{let k=+seek.value;$('read9').textContent=stamp(c.t[k])+' UTC · '+['NOMINAL','SAFE','DETUMBLE'][c.mode[k]]+' · '+keys.slice(1).map(x=>x+' '+fixed(c[x][k],2)).join(' · ');if(p.profile)setTime(c.t[k])}
 seek.oninput()
 $('sync9').onclick=()=>{if(!p.profile)applyMission({...fire9(),lab:mission.lab},'sat');setTime(c.t[+seek.value]);modal.close()}
 $('save9').onclick=()=>{
  let chunks=[keys.join(',')+'\n']
  for(let i=0;i<N;i+=5000)chunks.push(Array.from({length:Math.min(5000,N-i)},(_,j)=>keys.map(k=>k==='t'?new Date(c.t[i+j]).toISOString():c[k][i+j]).join(',')).join('\n')+'\n')
  let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(chunks,{type:'text/csv'}));a.download='OrbitLab-UTC.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
}
