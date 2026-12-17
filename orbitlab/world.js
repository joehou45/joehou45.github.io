'use strict'
// The global scene uses a distinct, live UTC clock. Only selected records enter a mission.
const worldGroups={
 stations:['太空站','#f9fafb'],weather:['氣象','#68e6ff'],gnss:['導航','#ffce59'],
 resource:['地球觀測','#83ee9d'],cubesat:['CubeSat','#f697c5'],amateur:['業餘無線電','#b29dff'],
 starlink:['Starlink','#709eff'],oneweb:['OneWeb','#4ff3d4'],geo:['地球同步','#ffa153'],
 other:['其他現役','#b3c6e5'],debris:['碎片選集','#ff766f']
}
const worldFeeds=['active','stations','gnss','weather','resource','cubesat','amateur','geo','cosmos-2251-debris','fengyun-1c-debris','iridium-33-debris']
function worldGroup(name,tags){
 if(tags.includes('debris'))return 'debris'
 if(/^STARLINK[- ]/i.test(name))return 'starlink'
 if(/^ONEWEB[- ]/i.test(name))return 'oneweb'
 return Object.keys(worldGroups).find(k=>tags.includes(k))||'other'
}
function worldRows(feeds){
 let map=new Map()
 for(let [tag,raw] of Object.entries(feeds)){
  let rows=parseFeed(raw,'CelesTrak',8000000)
  for(let s of rows){
   let id=norad(s),v=map.get(id)||{tags:[]}
   v.tags.push(tag.endsWith('-debris')?'debris':tag)
   if(!v.s||s.epoch>v.s.epoch)v.s=s
   map.set(id,v)
  }
 }
 return [...map].map(([id,{s,tags}])=>({id,name:s.name,a:s.a,b:s.b,epoch:s.epoch,group:worldGroup(s.name,tags)}))
}
function worldFilter(rows,groups,q){
 const aliases={'國際太空站':'ISS','福衛五號':'42920','福衛':'FORMOSAT','星鏈':'STARLINK','北斗':'BEIDOU','伽利略':'GALILEO','流星':'METEOR'}
 q=q.trim().toUpperCase()
 q=(aliases[q]||q).replace(/[ _#()-]/g,'')
 let found=[]
 rows.forEach((s,i)=>{if(groups.has(s.group)&&(!q||s.id.includes(q)||s.name.toUpperCase().replace(/[ _#()-]/g,'').includes(q)||worldGroups[s.group][0].toUpperCase().includes(q)))found.push(i)})
 return found
}
function worldPositions(sats,t){
 let pts=new Float32Array(sats.length*3),g=gmst(t)
 for(let i=0;i<sats.length;i++){
  try{
   let p=inertial(sats[i],t).position,q=satellite.eciToGeodetic(p,g),r=norm(p)
   if(!(r>R&&Number.isFinite(q.latitude+q.longitude)))continue
   pts[3*i]=q.longitude/D;pts[3*i+1]=q.latitude/D;pts[3*i+2]=r/R
  }catch{} // Missing/decayed positions retain the zero-radius sentinel.
 }
 return pts
}
function worldMission(m,row,now){
 let s=catalogRecord(row,'CelesTrak'),i=m.sats.findIndex(x=>x.auto&&norad(x)===norad(s))
 if(i>=0)return {...structuredClone(m),si:i}
 if(m.sats.length>=60)throw Error('此任務已達 60 顆上限，請先移除衛星')
 if(Math.abs(now-s.epoch)>7*DAY)throw Error('軌道已超過七天，請先更新')
 let next=structuredClone(m)
 next.si=m.sats.length
 next.sats.push({...s,world:true,color:worldGroups[row.group][1]})
 return next
}
async function worldCache(name,value){
 let db
 try{
  db=await new Promise((resolve,reject)=>{
   let req=indexedDB.open('orbitlab-world-1',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('tle')
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject()
  })
  return await new Promise((resolve,reject)=>{
   let tx=db.transaction('tle',value?'readwrite':'readonly'),s=tx.objectStore('tle'),req=value?s.put(value,name):s.get(name)
   tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject()
  })
 }catch{return null}finally{db?.close()}
}
async function worldFetch(key,force,online){
 let saved=await worldCache(key)
 if(!online||!force&&saved&&Date.now()-saved.at<6*H)return saved
 let ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000)
 try{
  let response=await fetch(feedRoot+key+'.tle',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:ctrl.signal})
  if(!response.ok)throw Error()
  let raw=await response.text()
  if(raw.length>8000000||!raw.includes('\n1 ')||!raw.includes('\n2 '))throw Error()
  let count=raw.trim().split(/\r?\n/).length/3
  if(count<(key==='active'?1000:2)||parseFeed(raw,'CelesTrak',8000000).length<count*.9)throw Error()
  let entry={at:Date.now(),raw}
  await worldCache(key,entry);return entry
 }catch{return saved?{...saved,offline:true}:null}finally{clearTimeout(timer)}
}
function worldWorker(){
 let sats=[]
 self.onmessage=async({data:d})=>{
  try{
   if(d.load){
    let count=0
    let entries=await Promise.all(worldFeeds.map(async k=>{
     let result=await worldFetch(k,d.force,d.online)
     self.postMessage({progress:++count});return result
    }))
    let feeds={},missing=[],times=[]
    entries.forEach((x,i)=>{
     let k=worldFeeds[i]
     if(!x||x.offline)missing.push(k)
     if(x){feeds[k]=x.raw;times.push(x.at)}
    })
    let rows=worldRows(feeds)
    if(!rows.length)throw Error('未取得全球資料，請檢查網路後重試')
    if(d.tracked){self.postMessage({updates:rows.filter(x=>d.tracked.includes(x.id))});return}
    sats=rows.map(x=>catalogRecord(x,'CelesTrak'))
    self.postMessage({rows,missing,at:Math.min(...times),active:!!feeds.active})
   }
   if(d.time){
    let pts=worldPositions(sats,d.time)
    self.postMessage({pts,time:d.time},[pts.buffer])
   }
  }catch(e){self.postMessage({failure:e.message})}
 }
}
function createWorldWorker(){
 let parts=[]
 for(let s of document.scripts){
  let name=s.dataset.source||s.src.split('/').pop().split('?')[0]
  if(['satellite.min.js','engine.js','catalog.js','world.js'].includes(name))
   parts.push(s.src?'importScripts('+JSON.stringify(s.src)+');\n':s.textContent+'\n;\n')
 }
 parts.push('worldWorker()')
 let url=URL.createObjectURL(new Blob(parts,{type:'text/javascript'}))
 let worker=new Worker(url)
 worker.stop=()=>{worker.terminate();URL.revokeObjectURL(url)}
 return worker
}
function updateTrackedWorld(rows){
 let ids=new Set(mission.sats.filter(s=>s.world&&s.auto).map(norad))
 let list=rows.filter(x=>ids.has(x.id)).map(x=>catalogRecord(x,'CelesTrak'))
 if(list.length){mergeCatalog(list);applyUpdates()}
}
let syncingWorld=false
function syncTrackedWorld(manual){
 let tracked=mission.sats.filter(s=>s.world&&s.auto).map(norad)
 if(!tracked.length||syncingWorld||typeof Worker==='undefined')return
 let w=createWorldWorker();syncingWorld=true
 function finish(){w.stop();syncingWorld=false}
 w.onerror=finish
 w.onmessage=({data:d})=>{
  if(d.updates){finish();if(syncOn||manual)updateTrackedWorld(d.updates)}
  if(d.failure)finish()
 }
 w.postMessage({load:true,tracked,force:manual,online:true})
}

const world={on:false,rows:[],ids:[],selected:-1,groups:new Set(Object.keys(worldGroups).filter(k=>k!=='debris')),page:0}
function worldTick(){
 if(!world.on||document.hidden||world.busy||!world.worker||world.loading)return
 if(syncOn&&Date.now()-world.checked>=6*H)return loadWorld(false)
 world.busy=true;world.worker.postMessage({time:Date.now()})
}
function loadWorld(force){
 world.worker?.stop()
 world.busy=false;world.loading=true;world.checked=Date.now();$('worldUTC').textContent='更新中'
 let w=world.worker=createWorldWorker()
 $('worldReload').disabled=true
 function fail(msg){
  if(world.worker!==w)return
  w.stop();world.worker=null;world.loading=false;world.busy=false
  $('worldReload').disabled=false;$('worldStatus').textContent=msg+' · 按更新重試'
  $('worldUTC').textContent='無即時資料'
 }
 w.onerror=()=>fail('無法啟動軌道計算')
 w.onmessage=({data:d})=>{
  if(!world.on||world.worker!==w)return
  if(d.progress)$('worldStatus').textContent='讀取軌道資料 '+d.progress+' / '+worldFeeds.length
  if(d.failure)return fail(d.failure)
  if(d.rows){
   let old=world.rows[world.selected]?.id
   world.rows=d.rows;world.selected=d.rows.findIndex(x=>x.id===old)
   world.loading=false;world.pts=null;world.checked=Date.now();world.busy=false
   $('worldReload').disabled=false
   $('worldStatus').textContent=(d.active?'':'缺現役總表 · ')+(d.missing.length?'部分來源離線 · ':'')+(syncOn?'':'手動 · ')+'資料取得 '+stamp(d.at)+' UTC'
   $('worldStatus').title=d.missing.join(', ')
   if(syncOn||force)updateTrackedWorld(d.rows)
   worldFilters();filterWorld();worldTick()
  }
  if(d.pts){
   world.busy=false;world.pts=d.pts;world.time=d.time
   $('worldUTC').textContent='SGP4 · '+clock(d.time)+' UTC'
   updateWorldDetails();dirty=true
  }
 }
 $('worldStatus').textContent='正在載入全球資料…'
 w.postMessage({load:true,force,online:force||syncOn})
}
function toggleWorld(){
 if(modal.open)modal.close()
 world.on=!world.on
 body.classList.toggle('worldMode',world.on)
 $('worldSwitch').textContent=world.on?'返回任務':'全球追蹤'
 if(world.on){
  world.previous={cam:{...cam},playing,live,aside:body.classList.contains('hideAside')}
  play(false);body.classList.toggle('hideAside',innerWidth<=960)
  cam.zoom=1;world.selected=-1;world.pts=null;world.time=null;world.rows=[];world.ids=[]
  $('worldQuery').value='';$('worldFilters').innerHTML='';$('worldList').innerHTML=''
  $('worldTotal').textContent='全球目錄';$('worldUTC').textContent='正在連線';$('worldDetails').hidden=true
  $('worldCount').textContent='';$('worldNav').innerHTML=''
  loadWorld(false);world.timer=setInterval(worldTick,2000)
 }else{
  clearInterval(world.timer);world.worker?.stop();world.worker=null
  let prev=world.previous
  body.classList.toggle('hideAside',prev.aside)
  switchMap(prev.cam.flat);Object.assign(cam,prev.cam)
  play(prev.playing);live=prev.live
  if(live)$('now').style.color='var(--mint)'
  world.rows=[];world.pts=null;world.ids=[];world.focus=null
 }
 dirty=true
}
function worldFilters(){
 let counts={}
 for(let s of world.rows)counts[s.group]=(counts[s.group]||0)+1
 $('worldFilters').innerHTML=Object.entries(worldGroups).map(([k,[label,color]])=>
  '<label style="--group:'+color+'"><input type="checkbox" value="'+k+'" '+(world.groups.has(k)?'checked':'')+'>'+label+'<small>'+(counts[k]||0)+'</small></label>').join('')
}
function filterWorld(){
 world.ids=worldFilter(world.rows,world.groups,$('worldQuery').value)
 if(!world.ids.includes(world.selected))world.selected=-1
 world.page=0;worldList();updateWorldDetails();dirty=true
}
function worldList(){
 let n=world.ids.length,p=world.page,sz=40
 $('worldTotal').textContent=n.toLocaleString()+' / '+world.rows.length.toLocaleString()+' 筆'
 $('worldList').innerHTML=world.ids.slice(p*sz,(p+1)*sz).map(i=>{
  let s=world.rows[i],old=Math.abs(Date.now()-s.epoch)>7*DAY
  return '<button data-act="worldSelect" data-key="'+i+'" class="'+(i===world.selected?'selected':'')+'"><i style="background:'+worldGroups[s.group][1]+'"></i><span>'+esc(s.name)+'</span><small>'+(old?'過期 ':'')+'#'+s.id+'</small></button>'
 }).join('')||'<p class="sub">查無結果，請檢查分類或搜尋條件。</p>'
 $('worldNav').innerHTML=(p?btn('worldPage','上一頁','','',-1):'')+(n?'<span>'+(p+1)+' / '+Math.ceil(n/sz)+'</span>':'')+((p+1)*sz<n?btn('worldPage','下一頁','','',1):'')
 $('worldList').scrollTop=0
}
function selectWorld(i){
 let s=world.rows[i];if(!s)return
 world.selected=i;world.page=Math.floor(world.ids.indexOf(i)/40)
 if(innerWidth<=960)body.classList.add('hideAside')
 let q
 try{q=state(catalogRecord(s,'CelesTrak'),Date.now())}catch{worldList();updateWorldDetails();dirty=true;return}
 cam.lon=q.lon;cam.lat=q.lat;cam.zoom=cam.flat?1:clamp(1.08/sqrt(1+q.alt/R),.3,1)
 worldList();updateWorldDetails();dirty=true
}
function updateWorldDetails(){
 let s=world.rows[world.selected],el=$('worldDetails')
 el.hidden=!s;if(!s)return
 if(world.focus?.a!==s.a||world.focus?.b!==s.b)world.focus=catalogRecord(s,'CelesTrak')
 let q
 try{q=state(world.focus,world.time||Date.now())}catch{}
 let old=Math.abs(Date.now()-s.epoch)>7*DAY,known=mission.sats.some(x=>x.auto&&norad(x)===s.id)
 el.innerHTML='<div class="row"><strong>'+esc(s.name)+'</strong>'+btn('worldClose','','x')+'</div>'+
  '<small style="color:'+worldGroups[s.group][1]+'">'+worldGroups[s.group][0]+' · NORAD '+s.id+'</small>'+
  '<p>'+(q?fixed(q.alt,1)+' km　'+fixed(q.speed,2)+' km/s<br>'+deg(q.lat,'N','S')+'　'+deg(q.lon,'E','W'):'無有效位置')+'</p>'+
  '<small class="'+(old?'amber':'')+'">TLE '+iso(s.epoch).slice(0,16).replace('T',' ')+' UTC'+(old?' · 已過期':'')+'</small>'+
  (q?overview38(world.focus,site(),world.time||Date.now()):'')+btn('detail38','詳細資料','','secondary open38','world')+
  '<button class="primary" data-act="worldAdd" '+(!known&&(old||!q)?'disabled':'')+'>'+(known?'回任務定位':'加入任務')+'</button>'
}
function addWorld(){
 let row=world.rows[world.selected],now=Date.now(),m=worldMission(mission,row,now)
 if(m.sats.length>mission.sats.length&&Math.abs(m.time-row.epoch)>7*DAY){
  if(!confirm('目前任務與衛星軌道相差超過七天。加入並將任務起點調至現在？'))return
  m.start=m.time=now
 }
 validate(m)
 mergeCatalog([catalogRecord(row,'CelesTrak')])
 toggleWorld();applyMission(m,'sat');selectObject('sat',m.si)
}
function drawWorld(){
 let {pts,ids,rows,selected,time}=world
 if(!pts)return
 let batch={},count=0,point
 for(let i of ids){
  let j=i*3,k=pts[j+2]
  if(!k)continue
  let p=project(pts[j],pts[j+1],k)
  if(!p.ok||p.x<0||p.y<0||p.x>W||p.y>Ht)continue
  count++
  ;(batch[rows[i].group]??=[]).push(p)
  if(i===selected)point=p
  pick.push({x:p.x-5,y:p.y-5,w:10,h:10,kind:'world',i})
 }
 ctx.save()
 let size=ids.length<500?3.5:cam.zoom>2?2.5:1.7
 for(let [key,arr] of Object.entries(batch)){
  ctx.fillStyle=worldGroups[key][1];ctx.globalAlpha=key==='starlink'?.72:.92
  for(let p of arr)ctx.fillRect(p.x-size/2,p.y-size/2,size,size)
 }
 ctx.globalAlpha=1
 if(world.focus&&selected>=0){
  try{path(curve(world.focus,time,cam.flat,true),'#fded9e',1.45)}catch{}
  if(point){
   let {x,y}=point
   ctx.beginPath();ctx.arc(x,y,7,0,2*PI);ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke()
   ctx.fillStyle='#fff';ctx.font='bold 13px sans-serif';ctx.shadowColor='#000';ctx.shadowBlur=5
   ctx.fillText(rows[selected].name,x+11,y-7)
  }
 }
 ctx.restore()
 $('worldCount').textContent='畫面內 '+count.toLocaleString()+' 顆'
}
if(typeof actions!=='undefined'){
 Object.assign(actions,{worldFit:()=>{cam.zoom=cam.zoom<.4?1:.158;dirty=true},world:toggleWorld,worldSelect:k=>selectWorld(+k),worldAdd:addWorld,
  worldClose:()=>{world.selected=-1;updateWorldDetails();worldList();dirty=true},
  worldPage:k=>{world.page+=+k;worldList()},worldReload:()=>loadWorld(true),
  worldGroups:k=>{world.groups=new Set(k==='all'?Object.keys(worldGroups):[]);worldFilters();filterWorld()}})
 $('worldQuery').oninput=filterWorld
 $('worldFilters').onchange=e=>{
  if(e.target.checked)world.groups.add(e.target.value);else world.groups.delete(e.target.value)
  filterWorld()
 }
 if(syncOn)syncTrackedWorld(false)
}
