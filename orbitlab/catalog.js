'use strict'
// TLE snapshot 2026-12-13, CelesTrak via Satvisor. Network records must pass both line checksums.
const bundledTLE="FORMOSAT-5\n1 42920U 17049A   26347.76979138  .00000093  00000+0  34451-4 0  9992\n2 42920  98.2096  58.9288 0010281 249.2065 110.8028 14.50933691492717\nISS (ZARYA)\n1 25544U 98067A   26347.51652240  .00005544  00000+0  10554-3 0  9992\n2 25544  51.6312 132.5563 0007130 125.1061 235.0597 15.49861727599556\nCUTE-1 (CO-55)\n1 27844U 03031E   26347.58515811  .00000211  00000+0  10989-3 0  9991\n2 27844  98.6743 353.9085 0010031  30.2449 329.9307 14.24428484217211\nFUNCUBE-1 (AO-73)\n1 39444U 13066AE  26347.50424507  .00005289  00000+0  31036-3 0  9998\n2 39444  97.8500 323.2228 0033368 315.1187  44.7344 15.11734465706732\nRADFXSAT (FOX-1B)\n1 43017U 17073E   26347.59122685  .00005151  00000+0  21294-3 0  9995\n2 43017  97.4417 211.1419 0145265  67.9201 293.7383 15.15204931492535\nUWE-4\n1 43880U 18111E   26347.61956530  .00045622  00000+0  55433-3 0  9993\n2 43880  97.5924 286.0131 0008494  52.0249 308.1774 15.60412454438613\nGRBBETA\n1 60237U 24128C   26347.61605939  .00002550  00000+0  17994-3 0  9990\n2 60237  61.9906 306.2185 0012132 177.3511 182.7649 15.07723933133318\nTIGRISAT\n1 40043U 14033AK  26347.63501515  .00001800  00000+0  20950-3 0  9997\n2 40043  97.8048 133.8964 0048167 204.3452 155.5488 14.85715600672265"
const feedGroups=['stations','resource','amateur','cubesat']
const feedRoot='https://raw.githubusercontent.com/satvisorcom/satvisor-data/master/celestrak/tle/'
const backupURL='https://raw.githubusercontent.com/joehou45/joehou45.github.io/orbit-data/tle.json'
const catalogKey='orbitlab-elements-v2',syncKey='orbitlab-auto',catalog=new Map()
let syncOn=true,checking=false,lastCheck=0,feedStatus='內建快照',pendingRefresh=false
function norad(s){return s.a.slice(2,7)}
function catalogRecord(s,source){
 if(!['CelesTrak','AMSAT','內建'].includes(source)||!s||typeof s.name!=='string'||s.name.length>70||
 ![s.a,s.b].every(x=>typeof x==='string'&&x.length===69&&/^[A-Z0-9 +.\-]+\d$/.test(x)))throw Error('無效的軌道資料')
 let x=tle(s.name,s.a,s.b,palette[0])
 if(![x.i,x.h,x.e,x.raan,x.w,x.m,x.epoch].every(Number.isFinite)||x.epoch>Date.now()+2*DAY||x.i<0||x.i>180||x.h<100)throw Error('軌道超出範圍')
 return {...x,source,auto:true}
}
function parseFeed(raw,source,maxBytes=2000000){
 if(typeof raw!=='string'||raw.length>maxBytes)return []
 let lines=raw.trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean),out=[]
 for(let j=1;j<lines.length-1;j++){
  if(!lines[j].startsWith('1 ')||!lines[j+1].startsWith('2 '))continue
  try{out.push(catalogRecord({name:lines[j-1].replace(/^0 /,''),a:lines[j],b:lines[j+1]},source))}catch{}
  j++
 }
 return out
}
function mergeCatalog(list){
 for(let s of list){
  let id=norad(s),old=catalog.get(id)
  if(!old||s.epoch>old.epoch||s.epoch===old.epoch&&old.source==='內建')catalog.set(id,s)
 }
}
function initCatalog(){
 mergeCatalog(parseFeed(bundledTLE,'內建'))
 try{
  syncOn=localStorage.getItem(syncKey)!=='off'
  let cache=JSON.parse(localStorage.getItem(catalogKey)||'null')
  if(cache&&Array.isArray(cache.list)){
   for(let s of cache.list.slice(0,1500))try{mergeCatalog([catalogRecord(s,s.source)])}catch{}
   lastCheck=Number.isFinite(cache.at)?cache.at:0;feedStatus='上次快取'
  }
 }catch{}
}
initCatalog()
function liveMission(){
 let m=demo(),now=Date.now()
 Object.assign(m,{title:'低軌衛星任務',start:now,time:now})
 m.sats=[...['25544','42920','39444'].map((id,i)=>({...catalog.get(id),color:palette[i]})),{...m.sats[2],color:palette[3],epoch:now,visible:false}]
 return m
}
function newerOrbits(m){
 let changes=0
 let sats=m.sats.map(s=>{
  if(!s.auto||s.model!=='SGP4')return s
  let n=catalog.get(norad(s))
  if(!n||n.epoch<s.epoch||(n.epoch===s.epoch&&s.source!=='內建')||Math.abs(n.epoch-m.time)>7*DAY)return s
  if(n.epoch===s.epoch&&s.source===n.source)return s
  try{for(let t of [m.start,m.time,m.start+m.hours*H])state(n,t)}catch{return s}
  changes++;return {...s,a:n.a,b:n.b,epoch:n.epoch,h:n.h,i:n.i,m:n.m,raan:n.raan,e:n.e,w:n.w,source:n.source}
 })
 return {next:{...m,sats},changes}
}
function applyUpdates(){
 if(modal.open&&!$('feedList')){pendingRefresh=true;return}
 pendingRefresh=false
 let {next,changes}=newerOrbits(mission)
 if(changes){let previous=mission;try{mission=next;refresh()}catch{mission=previous;refresh();feedStatus='保留原軌道'}}
 feedBadge()
}
async function fetchFeed(url,source){
 let ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000)
 try{
  let r=await fetch(url,{credentials:'omit',cache:'no-store',signal:ctl.signal,referrerPolicy:'no-referrer'})
  if(!r.ok)throw Error('HTTP '+r.status)
  let list=parseFeed(source==='AMSAT'?(await r.json()).data:await r.text(),source)
  if(list.length<3)throw Error('資料不完整')
  return list
 }finally{clearTimeout(timer)}
}
async function syncCatalog(manual=false){
 if(checking||!manual&&!syncOn)return
 if(typeof syncTrackedWorld==="function")syncTrackedWorld(manual)
 checking=true;feedBadge()
 try{
  let runs=await Promise.allSettled(feedGroups.map(k=>fetchFeed(feedRoot+k+'.tle','CelesTrak')))
  let good=runs.filter(x=>x.status==='fulfilled')
  for(let r of good)mergeCatalog(r.value)
  let backup=false
  if(good.length<feedGroups.length)try{mergeCatalog(await fetchFeed(backupURL,'AMSAT'));backup=true}catch{}
  if(!good.length&&!backup)throw Error()
  if(!syncOn&&!manual)return
  lastCheck=Date.now();feedStatus=good.length===4?'已同步':good.length?'部分來源可用':'AMSAT 備援'
  let list=[...catalog.values()].map(({a,b,name,source})=>({a,b,name,source}))
  try{localStorage.setItem(catalogKey,JSON.stringify({at:lastCheck,list}))}catch{feedStatus+=' · 無法快取'}
  applyUpdates()
 }catch{feedStatus='連線失敗，保留舊資料'}
 finally{checking=false;feedBadge();if($('feedList'))displayCatalog()}
}
function feedBadge(){
 let el=$('feedBadge');if(!el)return
 let stale=mission.sats.some(s=>s.auto&&Math.abs(Date.now()-s.epoch)>7*DAY)
 el.innerHTML=icon('refresh-cw')+'<span>常用衛星</span><small>'+ (checking?'同步中':!syncOn?'手動':stale?'有過期':feedStatus.includes('失敗')?'離線':catalog.size+' 顆')+'</small>'
 el.title=feedStatus+' · '+(lastCheck?stamp(lastCheck)+' UTC':'尚未連線')
 el.classList.toggle('stale',stale||feedStatus.includes('失敗'))
}
function feedSummary(){
 return '<div class="row"><span class="sub">'+esc(checking?'正在檢查軌道…':feedStatus)+' · '+catalog.size+' 顆 · 上次成功連線 '+(lastCheck?iso(lastCheck).slice(0,19).replace('T',' ')+' UTC':'—')+'</span></div>'
}
function displayCatalog(){
 let el=$('feedList');if(!el)return
 $('syncText').innerHTML=feedSummary()
 let q=$('feedSearch').value.trim().toUpperCase()
 let list=[...catalog.values()].filter(s=>(s.name+' '+norad(s)).toUpperCase().includes(q))
 list.sort((a,b)=>Number(mission.sats.some(x=>x.auto&&norad(x)===norad(b)))-Number(mission.sats.some(x=>x.auto&&norad(x)===norad(a)))||b.epoch-a.epoch)
 el.innerHTML=list.map(s=>{
  let id=norad(s),existing=mission.sats.find(x=>x.auto&&norad(x)===id),old=Math.abs(Date.now()-s.epoch)>7*DAY
  return '<div class="feedrow"><div><button type="button" class="catalog38" data-act="detail38" data-key="id-'+esc(id)+'"><b>'+esc(s.name)+'</b><small>#'+esc(id)+' · '+esc(s.source)+' · 詳細資料</small></button></div><div class="'+(old?'amber':'')+'">'+iso(s.epoch).slice(0,16).replace('T',' ')+'<small>'+(old?'曆元超過 7 天':'TLE 曆元 UTC')+'</small></div>'+btn('trackReal',existing?'定位':'加入',existing?'crosshair':'plus','secondary',id)+'</div>'
 }).join('')||'<p>查無符合的衛星，可改用 TLE 匯入。</p>'
}
function showCatalog(){
 show('常用衛星 · TLE',btn('world','瀏覽全球衛星目錄','globe','secondary')+'<div class="selectors"><label class="search" style="flex:1;min-width:165px">'+icon('search')+'<input id="feedSearch" type="search" placeholder="衛星名稱或 NORAD 編號"></label>'+btn('syncNow','立即更新','refresh-cw','secondary')+btn('autoSync',syncOn?'自動更新已開':'自動更新已停',syncOn?'check':'clock','secondary')+'</div><div id="syncText"></div><div id="feedList"></div><p class="sub">開啟時與使用期間每 6 小時檢查 CelesTrak（Satvisor 鏡像），部分失敗時改讀 Orbit 的 AMSAT 快照。只套用較新的同編號資料，模擬時間距新曆元超過 7 天時保留歷史軌道。加入新衛星會把時間移至現在。手動匯入的 TLE 保持固定。</p>'+btn('tle','手動匯入 TLE','upload','secondary'),true)
 $('feedSearch').oninput=displayCatalog;displayCatalog()
}
function trackReal(id){
 let s=catalog.get(id);if(!s)throw Error('找不到資料')
 let j=mission.sats.findIndex(x=>x.auto&&norad(x)===id)
 if(j>=0){modal.close();selectObject('sat',j);return}
 if(Math.abs(Date.now()-s.epoch)>7*DAY)throw Error('這筆資料已過期，請更新或手動匯入近期 TLE')
 let m=structuredClone(mission);m.si=m.sats.length;m.sats.push({...s,color:palette[m.si%palette.length]});m.time=m.start=Date.now()
 applyMission(m,'sat');selectObject('sat',m.si)
}
function beginSync(){
 feedBadge()
 if(typeof window.fetch!=='function')return
 if(syncOn)applyUpdates()
 syncCatalog()
 setInterval(()=>{if(!document.hidden&&Date.now()-lastCheck>=6*H)syncCatalog()},15*60000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastCheck>=6*H)syncCatalog()})
 window.addEventListener('online',()=>syncCatalog())
}
