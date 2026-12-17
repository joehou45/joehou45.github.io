'use strict'
let mission=liveMission(),kind='sat',playing=false,fold={},events=[],tab='3d',toastID,handler,viewIndex=0,rows=[],coverData,live=false
const body=document.body,modal=$('modal'),sat=()=>mission.sats[mission.si],site=()=>mission.sites[mission.gi],endTime=()=>mission.start+mission.hours*H
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const icon=n=>'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n]+'</svg>'
const btn=(a,label,i='',cls='',key='')=>'<button type="button" class="'+cls+'" data-act="'+a+'" data-key="'+key+'">'+(i?icon(i):'')+label+'</button>'
const iso=t=>new Date(t).toISOString(),clock=t=>iso(t).slice(11,19),stamp=t=>iso(t).slice(5,19).replace('T',' '),fixed=(n,i=2)=>Number(n).toFixed(i)
const deg=(n,a,b)=>fixed(Math.abs(n),3)+'° '+(n>=0?a:b),kv=(k,v,u='')=>'<div class="kv"><span>'+k+'</span><b>'+v+(u?'<small>'+u+'</small>':'')+'</b></div>'
const stats=arr=>'<div class="stats">'+arr.map(([k,v])=>'<div class="stat"><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>'
function message(msg){clearTimeout(toastID);$('toast').textContent=msg;toastID=setTimeout(()=>$('toast').textContent='',3400)}
function error(msg){if(modal.open&&$('err'))$('err').textContent=msg;else message(msg)}
const layerNames={orbit:'衛星軌道',track:'地面軌跡',foot:'感測器覆蓋',grid:'經緯網格',light:'日夜光照',labels:'物件標籤',scale:'軌道高度放大'}
function tree(){
 let q=$('search').value.trim().toLowerCase()
 $('tree').innerHTML=[['sat','衛星',mission.sats],['site','地面站',mission.sites]].map(([type,name,arr])=>{
 let content=arr.map((o,j)=>{
 if(!o.name.toLowerCase().includes(q))return ''
 let active=kind===type&&j===(type==='sat'?mission.si:mission.gi)
 return '<div class="object '+(active?'selected ':'')+(o.visible?'':'off')+'" style="--c:'+(type==='sat'?o.color:'#aec2d8')+'">'+btn('choose','<span class="nm">'+esc(o.name)+'</span>',type==='sat'?'satellite':'radio-tower','',type+j)+'<button title="'+(o.visible?'隱藏':'顯示')+esc(o.name)+'" data-act="eye" data-key="'+type+j+'">'+icon(o.visible?'eye':'eye-off')+'</button></div>'
 }).join('')
 return btn('fold',name+'<small>'+arr.length+'</small>',fold[type]?'chevron-right':'chevron-down','groupHead',type)+(fold[type]?'':content||'<p class="sub">沒有符合的物件</p>')
 }).join('')
 $('layers').innerHTML=Object.entries(layerNames).map(([k,n])=>btn('layer',n+'<span class="switch"></span>','','layer '+(mission.layers[k]?'active':''),k)).join('')
 $('scaleLabel').textContent=cam.flat?'等距圓柱投影':mission.layers.scale?'軌道高度 ×4':'實際比例'
}
function sunLabel38(s,t){return ['日照','半影','本影'][lightState(s,t)]}
function cospar38(s){
 let m=s.a.slice(9,17).trim().match(/^(\d{2})(\d{3}[A-Z]{1,3})$/)
 return m?(+m[1]>=57?'19':'20')+m[1]+'-'+m[2]:'未提供'
}
function overview38(s,g,t){
 let el=look(s,g,t).el
 return '<div class="brief38"><span>'+sunLabel38(s,t)+'</span><span class="ellipsis">'+esc(g.name)+'</span><b class="'+(el>=g.min?'mint':'')+'">'+fixed(el,1)+'°</b></div>'
}
function profile38(s,g,t,origin,group=''){
 let fromTLE=s.model==='SGP4',delta=(t-s.epoch)/DAY,major=R+s.h
 let date=v=>iso(v).slice(0,19).replace('T',' ')
 let source=fromTLE?'TLE · '+esc(s.source||'手動匯入'):'模擬軌道 · '+esc(s.model)
 let html='<section class="profile38"><div class="row"><span class="tag mint">'+source+'</span>'+
  (group?'<span class="tag">'+esc(group)+'</span>':'')+'</div><h2>'+esc(s.name)+'</h2>'+
  (fromTLE?'<p>NORAD #'+esc(norad(s))+'　國際編號 '+esc(cospar38(s))+'</p>':'')+
  bio39(s)+'<p>'+esc(origin)+'快照 · '+date(t)+' UTC<br>軌道曆元 · '+date(s.epoch)+' UTC　相差 '+fixed(Math.abs(delta),2)+' 天</p>'
 if(fromTLE&&Math.abs(delta)>7)html+='<p class="amber">推算時間距 TLE 曆元超過 7 天，建議更新軌道資料。</p>'
 try{
  let q=state(s,t),a=look(s,g,t)
  html+='<h3>位置推算 · '+sunLabel38(s,t)+'</h3>'+stats([['高度 km',fixed(q.alt,1)],['速度 km/s',fixed(q.speed,3)],['緯度',deg(q.lat,'N','S')],['經度',deg(q.lon,'E','W')]])+
   '<h3>'+esc(g.name)+' · '+(a.el>=g.min?'高於或等於':'低於')+'最低仰角 '+fixed(g.min,1)+'°</h3>'+
   stats([['方位角',fixed(a.az,1)+'°'],['仰角',fixed(a.el,1)+'°'],['斜距 km',fixed(a.range,1)]])
  let list=passes(s,g,t,t+DAY)
  html+='<h3>未來 24 小時 · '+list.length+' 段可見時窗</h3>'+
   (list.length?table(['開始 UTC','結束 UTC','最高仰角','時長 min'],list.map(w=>[date(w.rise).slice(5),date(w.set).slice(5),fixed(w.el,1)+'°',fixed(w.sec/60,1)])):'<p>此站未達最低仰角。</p>')+
   '<p class="sub">時窗在快照與 24 小時終點截斷。僅計幾何可見性，未考慮遮蔽物或發射機狀態。位置與光照由模型推算，無衛星即時遙測。</p>'
 }catch{html+='<p class="amber">目前無法完整推算位置或過境，請確認曆元與軌道資料。</p>'}
 html+='<h3>曆元軌道 · '+esc(s.model)+'</h3><div class="orbit38">'+
  kv('週期',fixed(period(s)/60000,2),'min')+kv('半長軸',fixed(major,1),'km')+
  kv('近地點高度 ≈',fixed(major*(1-s.e)-R,1),'km')+kv('遠地點高度 ≈',fixed(major*(1+s.e)-R,1),'km')+
  kv('傾角',fixed(s.i,4)+'°')+kv('偏心率',fixed(s.e,7))+kv('升交點赤經',fixed(s.raan,3)+'°')+
  kv('近地點幅角',fixed(s.w,3)+'°')+kv('平近點角',fixed(s.m,3)+'°')+'</div>'+
  '<p class="sub">近遠地點以半長軸、偏心率和地球赤道半徑估算。</p>'
 if(fromTLE)html+='<details><summary>原始 TLE</summary><pre>'+esc(s.a)+'\n'+esc(s.b)+'</pre></details>'
 return html+'</section>'
}
function detail38(key){
 let global=key==='world',common=key.startsWith('id-'),row=global&&world.rows[world.selected]
 let s=global?(row&&catalogRecord(row,'CelesTrak')):common?catalog.get(key.slice(3)):sat()
 if(!s)throw Error('請重新選擇衛星')
 let t=global?(world.time||Date.now()):common?Date.now():mission.time
 let html=profile38(s,site(),t,global?'全球追蹤':common?'目錄':'任務',global?worldGroups[row.group][0]:'')
 if(common)html+=btn('catalog','返回常用衛星','','secondary')
 show('衛星詳細資料',html,true)
 radio39(s)
}
function inspect(){
 let s=sat(),g=site(),o=kind==='sat'?s:g,c=kind==='sat'?o.color:'#b2c9ed',t=mission.time,q=state(s,t),a=look(s,g,t)
 let info=kind==='sat'?kv('軌道高度',fixed(q.alt,1),'km')+kv('軌道速度',fixed(q.speed),'km/s')+kv('軌道傾角',fixed(s.i)+'°')+kv('軌道週期',fixed(period(s)/60000,1),'min')+kv('緯度',deg(q.lat,'N','S'))+kv('經度',deg(q.lon,'E','W')):kv('緯度',deg(g.lat,'N','S'))+kv('經度',deg(g.lon,'E','W'))+kv('海拔',g.alt,'m')+kv('最低仰角',g.min+'°')+kv('目前仰角',fixed(a.el)+'°')+kv('方位角',fixed(a.az)+'°')
 let next=events.find(p=>p.set>=t),status=next?(next.rise<=t?'通聯中':clock(next.rise)):'無過站'
 let data=sample(64,f=>state(s,t+period(s)*f).alt),min=Math.min(...data),max=Math.max(...data)
 let line=data.map((v,i)=>fixed(i*210/64,1)+','+fixed(40-34*(v-min)/Math.max(.01,max-min),1)).join(' ')
 $('inspect').innerHTML='<div class="row"><span class="badge" style="--c:'+c+'">'+icon(kind==='sat'?'satellite':'radio-tower')+'</span><strong class="ellipsis" title="'+esc(o.name)+'">'+esc(o.name)+'</strong><button title="編輯物件" data-act="edit" class="compact end">'+icon('pencil')+'</button><button title="收合資訊" data-act="closeInfo" class="compact">'+icon('x')+'</button></div><div class="infoHead">'+(kind==='sat'?'<span class="tag mint">'+(s.h<2000?'LEO':s.h<35000?'MEO':'高軌')+'</span><span class="tag">'+(s.model==='SGP4'?'SGP4':s.model==='J2'?'J2 攝動':'二體')+'</span><span class="muted">'+(s.model==='SGP4'?(Math.abs(t-s.epoch)>7*DAY?'曆元差逾 7 日':s.auto?'自動 TLE':'手動 TLE'):'模擬軌道')+'</span>':'<span class="tag">地面站</span><span class="muted ellipsis">'+esc(s.name)+'</span>')+'</div>'+(kind==='sat'&&s.model==='SGP4'?'<div class="sub tleMeta">#'+esc(norad(s))+' · '+esc(s.source||'匯入')+'<br>曆元 '+iso(s.epoch).slice(0,16).replace('T',' ')+' UTC</div>':'')+(kind==='sat'?overview38(s,g,t)+btn('detail38','詳細資料','','secondary open38','mission'):'')+'<div class="metrics">'+info+'</div><div class="details"><div class="row muted">高度變化 <span class="end">未來一圈</span></div><svg class="spark" viewBox="0 0 210 46" preserveAspectRatio="none"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="'+s.color+'" stop-opacity=".32"/><stop offset="1" stop-color="'+s.color+'" stop-opacity=".01"/></linearGradient></defs><polygon points="0,46 '+line+' 210,46" fill="url(#fill)"/><polyline points="'+line+'" fill="none" stroke="'+s.color+'" stroke-width="1.6"/></svg><div class="row muted" style="margin:0 0 14px"><span class="ellipsis">'+esc(g.name)+' · '+(next&&next.rise<=t?'目前':'下次過站')+'</span><span class="end mono">'+status+'</span></div></div>'+btn('access','通聯分析','radio','wide primary')+epsQuick(s,t)
}
function ticks(){
 let n=innerWidth<600?4:innerWidth<1050?6:12
 $('ticks').innerHTML=sample(n,f=>'<span style="left:'+f*100+'%">'+clock(mission.start+mission.hours*H*f).slice(0,5)+'</span>').join('')
 $('windows').innerHTML=events.map(p=>'<span style="left:'+100*(p.rise-mission.start)/(mission.hours*H)+'%;width:'+100*p.sec/(mission.hours*3600)+'%"></span>').join('')
}
function update(){
 $('time').textContent=clock(mission.time);$('date').textContent=iso(mission.time).slice(0,10)
 let p=(mission.time-mission.start)/(mission.hours*H)
 $('scrub').value=p*100000;$('timeline').style.setProperty('--pos',p*100+'%')
 if(!body.classList.contains('hideInfo'))inspect();dirty=true
}
function refresh(){
 $('name').textContent=mission.title
 events=passes(sat(),site(),mission.start,endTime())
 tree();ticks();update();feedBadge()
}
function play(v){playing=v;live=false;$('play').innerHTML=icon(v?'pause':'play');$('now').style.color=''}
function setTime(t){play(false);mission.time=clamp(t,mission.start,endTime());update()}
function selectObject(k,j,focus=true){
 $('inspect').scrollTop=0;kind=k;if(k==='sat')mission.si=j;else mission.gi=j
 let o=k==='sat'?sat():site();o.visible=true
 body.classList.remove('hideInfo');if(innerWidth<=960)body.classList.add('hideAside')
 if(focus){let p=k==='sat'?state(o,mission.time):o;cam.lon=p.lon;cam.lat=p.lat;cam.zoom=1}
 refresh()
}
function show(title,html,big=false,submit=null){
 play(false);handler=submit;modal.className=big?'big':''
 modal.innerHTML='<div class="dialogHead">'+title+'<button data-act="close" title="關閉">'+icon('x')+'</button></div><div class="content">'+html+'<div class="error" id="err" role="alert"></div></div>'
 if(!modal.open)modal.showModal();modal.scrollTop=0
}
function field(k,label,value,type='number',min='',max='',span=false){
 return '<label class="'+(span?'span':'')+'">'+label+'<input required name="'+k+'" type="'+type+'" value="'+esc(value)+'" '+(type==='number'?'step="any" min="'+min+'" max="'+max+'"':type==='datetime-local'?'step="1"':'maxlength="45"')+'></label>'
}
function select(k,arr,current){return '<select aria-label="'+k+'" id="'+k+'" name="'+k+'">'+arr.map(([v,n])=>'<option value="'+esc(v)+'" '+(v==current?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select>'}
function form(fields,submit='套用',extra=''){return '<form><div class="fields">'+fields+'</div><div class="actions">'+extra+btn('close','取消','','secondary')+'<button type="submit" class="primary">'+submit+'</button></div></form>'}
function dateField(k,n,t){return field(k,n,iso(t).slice(0,19),'datetime-local','','',true)}
const parseTime=t=>Date.parse(t+'Z')
function timeConfig(){
 show('模擬時間 · UTC',form(dateField('start','開始時間',mission.start)+dateField('time','目前時間',mission.time)+field('hours','模擬時長（小時）',mission.hours,'number',.25,168,true))+'<p class="sub">時間軸上的紫色區段代表所選衛星與地面站的可通聯時段。</p>',false,d=>{
 let start=parseTime(d.start),time=parseTime(d.time),hours=+d.hours
 if(time<start||time>start+hours*H)time=start
 applyMission({...mission,start,time,hours})
 })
}
function edit(type,existing=false){
 let isSat=type==='sat',o=existing?(isSat?sat():site()):isSat?{name:'Satellite-'+(mission.sats.length+1),h:550,i:97.5,raan:120,m:20,w:0,e:.001,epoch:mission.time,model:'J2',color:palette[mission.sats.length%6],cone:45}:{name:'新地面站',lat:25,lon:121,alt:0,min:10}
 let fields=field('name','名稱',o.name,'text','','',true)
 if(!isSat)fields+=field('lat','緯度（°）',o.lat,'number',-90,90)+field('lon','經度（°）',o.lon,'number',-180,180)+field('alt','海拔（m）',o.alt,'number',-500,9000)+field('min','最低仰角（°）',o.min,'number',0,89)
 else{
 fields+='<label>軌道顏色<input type="color" name="color" value="'+o.color+'" style="height:42px;padding:4px"></label>'+field('cone','感測器半錐角（°）',o.cone,'number',.1,90)
 fields+='<label class="span">主慣量 kg·m²（JSON）<input name="inertia" value="'+esc(JSON.stringify(o.inertia||[.002,.0021,.0018]))+'"></label><label class="span">ADCS JSON（選填 gain、max 覆寫面板）<textarea name="adcs" rows="3">'+esc(JSON.stringify(o.adcs||{kp:.00002,kd:.00035,torque:.00005,wheel:.002,rates:[3,-2,2.5]}))+'</textarea></label>'
 fields+='<p id="repeat30" class="span amber"></p>'
 fields+='<label>熱模型尺寸'+select('size',['1U','3U','6U','自訂'].map(k=>[k,k]),o.size||'1U')+'</label><label class="span">七節點熱參數 JSON（留空依尺寸，順序 +X −X +Y −Y +Z −Z）<textarea name="thermal" rows="4" placeholder="'+esc(JSON.stringify(network23('1U')))+'">'+esc(o.thermal?JSON.stringify(o.thermal):'')+'</textarea></label>'
 if(o.model==='SGP4')fields+='<label class="span">TLE 軌道資料<textarea rows="5" name="tle" required>'+esc(o.a+'\n'+o.b)+'</textarea></label>'
 else fields+='<label class="span">軌道模型'+select('model',[['J2','J2 一階長期攝動'],['TwoBody','二體克卜勒']],o.model)+'</label>'+dateField('epoch','軌道曆元（UTC）',o.epoch)+'<label class="span">根數座標系'+select('frame',[['MOD','當日赤道（TOD / MOD 近似）'],['J2000','J2000（IAU-76 歲差）']],o.frame||'MOD')+'</label>'+field('h','平均高度 a − R（km）',o.h,'number',120,80000)+field('e','離心率',o.e,'number',0,.9)+field('i','傾角（°）',o.i,'number',0,180)+field('raan','升交點赤經（°）',fixed(o.raan,6),'number',0,360)+field('w','近地點幅角（°）',o.w,'number',0,360)+'<label>近點角類型'+select('anomaly',[['M','平近點角 M'],['TA','真近點角 TA']],'M')+'</label>'+field('m','近點角數值（°）',fixed(o.m,6),'number',-360,360)
 }
 show((existing?'編輯':'新增')+(isSat?'衛星':'地面站'),form(fields,existing?'儲存變更':'加入任務',existing?btn('remove','刪除','trash-2','danger')+btn('focus','定位','crosshair','secondary'):''),false,d=>{
 let item={name:d.name.trim(),visible:true}
 if(!item.name)throw Error('請輸入名稱')
 if(d.tle){let [a,b]=d.tle.trim().split(/\r?\n/);item=tle(item.name,a,b,d.color)}
 else for(let k in d)if(k!=='name')item[k]=k==='epoch'?parseTime(d[k]):['color','model','frame','anomaly'].includes(k)?d[k]:+d[k]
 if(isSat){
  if(item.anomaly==='TA')item.m=trueToMean(item.m,item.e)
  delete item.anomaly
  if(d.inertia)item.inertia=JSON.parse(d.inertia)
  if(d.adcs)item.adcs=JSON.parse(d.adcs)
  craft24(item)
  item.size=d.size||'1U';delete item.thermal
  if(d.thermal?.trim())item.thermal=JSON.parse(d.thermal)
  network23(item.size,item.thermal)
  item.cone=+d.cone
  if(existing&&o.eps)item.eps=o.eps
  if(existing&&o.auto&&item.a===o.a&&item.b===o.b){item.auto=true;item.source=o.source}
 }
 let m=structuredClone(mission),arr=isSat?m.sats:m.sites,key=isSat?'si':'gi'
 if(!existing)m[key]=arr.length
 arr[m[key]]=item;applyMission(m,type);selectObject(type,m[key])
 })
 if(isSat)editor30(o)
}
function importTLE(){
 show('匯入 TLE','<p>貼上衛星名稱與兩行軌道資料，可一次匯入多顆。匯入後將模擬時間移至第一顆衛星的曆元。</p>'+form('<label class="span">TLE 資料<textarea required name="tle" rows="8" placeholder="ISS (ZARYA)&#10;1 25544U …&#10;2 25544 …"></textarea></label>','匯入',btn('load','選取檔案','upload','secondary')),false,d=>readTLE(d.tle))
}
function readTLE(raw){
 let lines=raw.trim().split(/\r?\n/).map(l=>l.trim()).filter(Boolean),m=structuredClone(mission),i=m.sats.length
 while(lines.length){
 let name=lines[0].startsWith('1 ')?'':lines.shift().replace(/^0 /,'')
 if(lines.length<2)throw Error('TLE 資料不完整')
 m.sats.push(tle(name,lines.shift(),lines.shift(),palette[m.sats.length%6]))
 }
 if(!m.sats[i])throw Error('找不到 TLE')
 m.si=i;m.time=m.start=m.sats[i].epoch;applyMission(m,'sat');selectObject('sat',i)
}
function validate(m){
 migrate9(m)
 const valid=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b,str=s=>typeof s==='string'&&s.length>0&&s.length<=100
 if(!str(m.title)||!valid(m.start,-2.2e12,7e12)||!valid(m.hours,.25,168)||!valid(m.time,m.start,m.start+m.hours*H)||!Array.isArray(m.sats)||!Array.isArray(m.sites)||!Number.isInteger(m.si)||!Number.isInteger(m.gi)||!m.sats[m.si]||!m.sites[m.gi]||m.sats.length>60||m.sites.length>60)throw Error('任務格式錯誤或物件超過 60 個')
 if(m.accessOptions!==undefined){
  let o=m.accessOptions
  if(!o||!Array.isArray(o.ids)||o.ids.some(i=>!Number.isInteger(i)||!m.sites[i])||['useCone','multi','sunOnly'].some(k=>o[k]!=null&&typeof o[k]!=='boolean'))throw Error('通聯條件錯誤')
 }
 for(let k in layerNames)if(typeof m.layers[k]!=='boolean')throw Error('圖層資料錯誤')
 for(let k in demo().rf)if(!valid(m.rf[k],k==='freq'?.001:-500,1e7))throw Error('通訊參數錯誤')
 for(let g of m.sites)if(typeof g.visible!=='boolean'||!str(g.name)||!valid(g.lat,-90,90)||!valid(g.lon,-180,180)||!valid(g.alt,-500,9000)||!valid(g.min,0,89))throw Error('地面站參數錯誤')
 m.sats.forEach((s,i)=>{
 if(typeof s.visible!=='boolean'||!str(s.name)||typeof s.color!=='string'||!/^#[0-9a-f]{6}$/i.test(s.color)||!valid(s.cone,.1,90)||!['J2','SGP4','TwoBody'].includes(s.model))throw Error('衛星參數錯誤')
 if(s.frame!=null&&!['J2000','MOD'].includes(s.frame))throw Error('根數座標系錯誤')
 if(s.inertia||s.adcs)craft24(s)
 if(s.size||s.thermal)network23(s.size,s.thermal)
 if(s.eps!==undefined)epsCheck(s.eps)
 if(s.model==='SGP4'){
  let meta=s.auto===true&&['CelesTrak','AMSAT','內建'].includes(s.source)?{auto:true,source:s.source,...(s.world===true?{world:true}:{})}:{}
  s=m.sats[i]={...tle(s.name,s.a,s.b,s.color),cone:s.cone,visible:s.visible,...(s.size?{size:s.size}:{}),...(s.thermal?{thermal:s.thermal}:{}),...meta,...(s.inertia?{inertia:s.inertia}:{}),...(s.adcs?{adcs:s.adcs}:{}),...(s.eps?{eps:s.eps}:{})}
 }else if(s.auto)throw Error('自訂軌道不能自動同步')
 else if(!valid(s.h,120,80000)||!valid(s.e,0,.9)||(s.h+R)*(1-s.e)<R+120||!valid(s.i,0,180)||![s.raan,s.m,s.w,s.epoch].every(Number.isFinite))throw Error('請檢查軌道參數，近地點至少需 120 km')
 for(let t of [m.start,m.time,m.start+m.hours*H])state(s,t)
 })
 return m
}
function applyMission(m,k=kind){
 validate(m);let prev=mission,old=kind
 try{mission=syncOn?newerOrbits(m).next:m;kind=k;refresh()}catch(e){mission=prev;kind=old;refresh();throw e}
 modal.close();body.classList.remove('hideInfo');dirty=true
}
function download(filename,content,type='application/json'){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function csv(name,data){
 let fmt=v=>'"'+String(v).replace(/^[=+@]/,"'$&").replaceAll('"','""')+'"'
 download('OrbitLab-'+name+'.csv','\ufeff'+data.map(row=>row.map(fmt).join(',')).join('\r\n'),'text/csv;charset=utf-8')
}
function menu(title,items){show(title,items.map(([act,name,i])=>btn(act,name,i,'item')).join(''))}
function pickers(withSite=true){
 return '<div class="selectors">'+select('si',mission.sats.map((s,i)=>[i,s.name+(s.model==='SGP4'?' · TLE':' · 模擬')]),mission.si)+(withSite?select('gi',mission.sites.map((s,i)=>[i,s.name]),mission.gi):'')+btn('time',mission.hours+' h','calendar-days','secondary')+btn('world','全球目錄','globe','secondary')+'</div><div class="sub" style="margin-top:10px">'+stamp(mission.start)+' – '+stamp(endTime())+' UTC'+(withSite?' · 最低仰角 '+site().min+'°':'')+'</div>'
}
function table(header,rows,act='',selected=-1){
 return '<div class="scroll"><table><thead><tr>'+header.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr '+(act?'data-act="'+act+'" data-key="'+i+'"':'')+' class="'+(i===selected?'chosen':'')+'">'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
function plot(fn,start,end,lo,hi,unit){
 let pts=sample(175,f=>[46+f*690,144-124*(fn(start+f*(end-start))-lo)/(hi-lo)]),line=pts.map(a=>a.join(',')).join(' ')
 return '<svg class="plot" viewBox="0 0 760 178"><g fill="#a5b5ca" font-size="12" font-family="monospace">'+sample(3,f=>'<path d="M46 '+(144-124*f)+'h690" stroke="#273343"/><text x="40" y="'+(148-124*f)+'" text-anchor="end">'+fixed(lo+f*(hi-lo),0)+unit+'</text>').join('')+sample(4,f=>'<text x="'+(46+690*f)+'" y="165" text-anchor="'+(f===0?'start':f===1?'end':'middle')+'">'+clock(start+f*(end-start))+'</text>').join('')+'</g><polygon points="46,144 '+line+' 736,144" fill="#42ebcc19"/><polyline fill="none" points="'+line+'" stroke="#42ebcc" stroke-width="2"/></svg>'
}
function lightControl(from){
 return '<label class="orbitCheck"><input type="checkbox" data-light="'+from+'" '+(mission.preciseLight===true?'checked':'')+'>錐形地影與 WGS84 扁率（電力與地影報表共用）</label>'
}
let accessView=[],accessIntervals=[],adaptiveGrid=false
function accessControls(){
 const opts=mission.accessOptions||{}
 let box=(k,title)=>'<label class="orbitCheck"><input type="checkbox" data-access="'+k+'" '+(opts[k]?'checked':'')+'>'+title+'</label>'
 let choices=opts.multi?'<div class="stationPick">'+mission.sites.map((g,i)=>'<label class="orbitCheck"><input type="checkbox" data-station="'+i+'" '+((opts.ids||[]).includes(i)?'checked':'')+'>'+esc(g.name)+' · '+g.min+'°</label>').join('')+'</div><div class="actions">'+btn('chooseStations','全選','','secondary','all')+btn('chooseStations','清空','','secondary','none')+btn('runChain','計算聯集','','primary')+'</div>':''
 return '<div class="accessOptions">'+box('useCone','套用感測器錐角（'+fixed(sat().cone,1)+'°）')+box('multi','多目標聯集')+box('sunOnly','僅限衛星全日照')+'</div>'+choices+(opts.sunOnly?'<p class="sub">取與衛星全日照區間的交集，排除半影與本影。地面目標可能仍在夜間。</p>':'')
}
function access(idx=0){
 let opts=mission.accessOptions||{},g=site(),s=sat()
 if(!idx||!accessView.length)accessView=opts.multi?[]:opts.useCone||opts.sunOnly?passes(s,g,mission.start,endTime(),opts):events
 const list=accessView
 if(!list[idx])idx=0
 viewIndex=idx
 let p=list[idx],head,data,extra='',intervals
 if(opts.multi){
  let sites=mission.sites.filter((_,i)=>opts.ids?.includes(i))
  intervals=sites.length?chain(s,sites,mission.start,endTime(),opts):[]
  head=['聯集開始 UTC','聯集結束 UTC','時長 (s)']
  data=intervals.map(([a,b])=>[iso(a),iso(b),fixed((b-a)/1000,3)])
  rows=[head,...data]
  extra='<p class="sub">'+(sites.length?'已合併 '+sites.length+' 個目標，重疊時間只計一次。':'請勾選目標並按「計算聯集」。')+'</p>'
 }else{
  intervals=list.map(x=>[x.rise,x.set])
  head=['進站 UTC','出站 UTC','時長 (s)','最高仰角','峰值距離 (km)']
  data=list.map(x=>[stamp(x.rise),stamp(x.set),fixed(x.sec,1),fixed(x.el)+'°',fixed(x.range,1)])
  rows=[head.concat(['峰值 UTC','峰值方位角 (°)','衛星','地面站']),...data.map((r,i)=>r.concat([iso(list[i].top),fixed(list[i].az),s.name,g.name]))]
  if(p)extra='<h3>第 '+(idx+1)+' 次過站 · 仰角變化</h3>'+plot(t=>look(s,g,t).el,p.rise,p.set,0,90,'°')+'<div class="actions">'+btn('rf','鏈路預算','radio','secondary')+btn('jump','定位至峰值 '+clock(p.top),'crosshair','primary')+'</div>'
 }
 accessIntervals=intervals
 let sum=intervals.reduce((v,[a,b])=>v+(b-a)/1000,0),metrics=[[opts.multi?'聯集段數':'過站次數',intervals.length],['通聯總時間',fixed(sum/60,opts.multi||opts.useCone||opts.sunOnly?3:1)+' min']]
 if(!opts.multi)metrics.push(['最高仰角',p?fixed(Math.max(...list.map(e=>e.el)))+'°':'—'])
 metrics.push(['可通聯比例',fixed(sum/(mission.hours*36))+'%'])
 let result=stats(metrics)+extra+(intervals.length?table(head,data,opts.multi?'':'pass',opts.multi?-1:idx):'<p>沒有符合條件的時段。</p>')
 let tools='<div class="actions">'+(opts.multi?'':btn('stationEdit','地面站設定','settings','secondary'))+btn('stkAccess','STK Access TXT','download','secondary')+btn('csv','匯出 CSV','download','secondary')+'</div>'
 show('通聯分析',pickers(!opts.multi)+accessControls()+'<div id="accessOutput">'+result+tools+'</div><p class="sub">篩選只影響本頁與本頁匯出。主時間軸仍顯示所選單站的基本可見時段。</p>',true)
}
function stationSelection(){
 return [...modal.querySelectorAll('[data-station]:checked')].map(x=>+x.dataset.station)
}
function preciseReport(s,a,b){
 const w=lightWindows(s,a,b),names=['日照','半影','本影'],sets=[w.sunlight,w.penumbra,w.umbra]
 const intervals=sets.flatMap((set,i)=>set.map(([l,r])=>[l,r,names[i]])).sort((x,y)=>x[0]-y[0])
 const head=['狀態','開始 UTC','結束 UTC','時長 (s)']
 const data=intervals.map(([l,r,n])=>[n,iso(l),iso(r),fixed((r-l)/1000,3)])
 return {head,data,out:lightControl('report')+stats(sets.map((set,i)=>[names[i]+' · '+set.length+' 段',fixed(set.reduce((n,[l,r])=>n+(r-l),0)/60000,3)+' min']))+'<p>每 5 秒搜尋邊界，毫秒細分。全日照不含半影，半影依可見日盤面積發電。</p>'+table(head,data)}
}
function rf(){
 let p=accessView[viewIndex],r=mission.rf,l=link(r,p.range),rate=(look(sat(),site(),p.top+500).range-look(sat(),site(),p.top-500).range)
 show('通訊鏈路預算','<p>'+esc(sat().name)+' 與 '+esc(site().name)+' · '+stamp(p.top)+' UTC<br>峰值斜距 '+fixed(p.range)+' km，採自由空間路徑損耗模型。</p>'+stats([['路徑損耗',fixed(l.path)+' dB'],['接收功率',fixed(l.rx)+' dBm'],['鏈路餘裕',fixed(l.margin)+' dB'],['都卜勒近似',fixed(-rate*r.freq*1e6/299792.458,1)+' Hz']])+form(Object.keys(demo().rf).map((k,i)=>field(k,['頻率 (MHz)','發射功率 (dBm)','發射天線增益 (dBi)','接收天線增益 (dBi)','其他損耗 (dB)','接收靈敏度 (dBm)'][i],r[k],'number',i===0?.01:i===4?0:-200,i===0?1e6:200)).join(''),'重新計算',btn('accessBack','回通聯分析','radio','secondary')),true,d=>{for(let k in demo().rf)r[k]=+d[k];rf()})
}

function coveragePanel(all=false){
 let list=all?mission.sats.filter(s=>s.visible):[sat()]
 if(!list.length)throw Error('請先顯示至少一顆衛星')
 let deg=list.length*mission.hours>250?10:5; if(list.length*mission.hours>1000)throw Error('分析量過大，請縮短時段或減少顯示的衛星數')
 let result=coverage(list,mission.start,endTime(),deg,{adaptive:adaptiveGrid}),peak=Math.max(1,...result.cells.map(c=>c.hits))
 let patches=result.cells.filter(q=>q.hits).map(q=>'<rect x="'+(180+q.lon-deg/2)+'" y="'+(90-q.lat-deg/2)+'" width="'+deg+'" height="'+deg+'" fill="#48ffda" fill-opacity="'+(.25+.68*sqrt(q.hits/peak))+'"/>').join('')
 rows=[['緯度','經度','命中數','時間取樣點數'],...result.cells.map(q=>[q.lat,q.lon,q.hits,result.steps])]
 show('覆蓋分析',pickers(false)+'<div class="tabs" style="margin:15px 0">'+btn('coverage','所選衛星','satellite',all?'':'on')+btn('coverAll','所有顯示的衛星','orbit',all?'on':'')+'</div>'+'<label class="orbitCheck"><input type="checkbox" data-grid="'+(all?'all':'one')+'" '+(adaptiveGrid?'checked':'')+'>依足跡半徑自動取樣（1–60 秒）</label>'+stats([['衛星數量',list.length],['累積覆蓋面積比',fixed(result.ratio*100)+'%'],['網格解析度',deg+'° × '+deg+'°'],['每星取樣點數',result.steps]])+'<svg class="plot" viewBox="0 0 360 180"><image href="'+texSrc[0]+'" width="360" height="180" opacity=".48"/>'+patches+'</svg><p class="sub">亮度代表命中次數。依各星星下點指向的圓錐感測器，以球形地球、每 '+fixed(result.stepSeconds,2)+' 秒取樣和緯度加權估算。細取樣可減少時間漏計，空間仍受網格限制。所選衛星半錐角為 '+sat().cone+'°。</p><div class="actions">'+btn('satEdit','調整感測器','settings','secondary')+btn('csv','匯出網格 CSV','download','primary')+'</div>',true)
}
function report(mode='ephem'){
 let s=sat(),g=site(),a=mission.start,b=endTime(),out='',head,data
 if(mode==='ephem'){
 head=['時間 UTC','緯度 °','經度 °','高度 km','速度 km/s','仰角 °','方位角 °','斜距 km']
 let n=Math.ceil((b-a)/60000)
 data=sample(n,f=>{let t=a+(b-a)*f,q=state(s,t),l=look(s,g,t);return [iso(t).slice(0,19).replace('T',' '),fixed(q.lat,5),fixed(q.lon,5),fixed(q.alt,3),fixed(q.speed,5),fixed(l.el,3),fixed(l.az,3),fixed(l.range,3)]})
 let heights=data.map(r=>+r[3])
 out=stats([['最低高度',fixed(Math.min(...heights))+' km'],['最高高度',fixed(Math.max(...heights))+' km'],['星曆筆數',data.length]])+'<div class="sub">約 60 秒取樣，預覽前 8 筆。CSV 包含完整區間。</div>'+table(head,data.slice(0,8))
 }else if(mode==='eclipse'&&mission.preciseLight===true){
  ;({head,data,out}=preciseReport(s,a,b))
 }else if(mode==='eclipse'){
 let list=shadowWindows(s,a,b,{legacy:true}),sec=list.reduce((acc,[x,y])=>acc+(y-x)/1000,0)
 head=['進入地影 UTC','離開地影 UTC','時長 (s)'];data=list.map(([x,y])=>[iso(x),iso(y),fixed((y-x)/1000,1)])
 out=lightControl('report')+stats([['地影時段',list.length],['累計地影',fixed(sec/60,1)+' min'],['日照比例',fixed(100*(1-sec*1000/(b-a)))+'%']])+'<p>採圓柱地影與近似太陽方位，未計半影。每 15 秒取樣後細算邊界，區間起訖會截斷事件。</p>'+table(head,data)
 }else if(mode==='near'){
 head=['比較衛星','最近時間 UTC','最小距離 km']
 data=mission.sats.filter(v=>v!==s).map(v=>{let result=closest(s,v,a,b);return [v.name,iso(result.t),fixed(result.d,3)]}).sort((a,b)=>a[2]-b[2])
 out='<p>每 15 秒取樣，並在距離最小的樣本附近細算。結果只供任務比較，未估算碰撞機率。</p>'+(data.length?table(head,data):'<p>請再新增一顆衛星。</p>')
 }else{
 head=['衛星','地面站','通聯次數','通聯分鐘','最高仰角 °','最大間隔 min']
 data=mission.sites.map(v=>{let e=passes(s,v,a,b),gap=Math.max(...e.map((p,j)=>p.rise-(j?e[j-1].set:a)),b-(e.length?e[e.length-1].set:a));return [s.name,v.name,e.length,fixed(e.reduce((x,y)=>x+y.sec/60,0)),e.length?fixed(Math.max(...e.map(x=>x.el))):'—',fixed(gap/60000)]})
 out=table(head,data)
 }
 rows=[head,...data]
 show('任務報表',pickers(mode==='ephem')+'<div class="tabs" style="margin:16px 0">'+[['ephem','星曆'],['sites','地面站比較'],['near','星間最近距離'],['eclipse','日照與地影']].map(([k,n])=>btn('report',n,'',mode===k?'on':'',k)).join('')+'</div>'+out+'<div class="actions">'+btn('csv','匯出完整 CSV','download','primary')+'</div>',true)
}
function help(){
 show('使用 OrbitLab · V39',aboutChecks()+'<p>衛星追蹤使用公開軌道根數經 SGP4 推算，並非即時定位。衛星資料可搜尋並加入實際軌道，編輯替換 TLE 會停止該星的自動更新。「重設範例任務」保留舊版合成軌道。站址為示範值。<br>電力模擬使用所選衛星的軌道與地面站過站時段，預設為假想 1U 硬體。拖曳曲線下方的時間軸可查看電量與負載，修改完可在主畫面儲存任務。</p><h3>操作方式</h3><p>拖曳地球旋轉，滾輪或雙指縮放。按左側名稱定位物件，用鉛筆編輯。空白鍵播放或暫停，左右鍵調整一分鐘。按時間設定任務起迄。紫色區段是選定衛星與地面站的通聯窗口。</p><h3>模型與範圍</h3><p>自訂軌道採二體或 J2 一階長期項，速度以瞬時克卜勒近似。TLE 以 satellite.js 5.0 執行 SGP4，逾 7 天提示僅供參考。地面站採 WGS84，未納入地形、折射、天氣或干擾。3D 採正射投影，軌道高度預設放大 4 倍，2D 顯示地面軌跡。日夜光照為近似值，雲層為靜態貼圖。計算結果限初步規劃。</p><h3>儲存與資料</h3><p>儲存到此裝置後，下次開啟會復原任務。匯出 JSON 可在其他裝置載入。資料在瀏覽器內處理。</p><p>軌道函式庫 © Shashwat Kandadai / UCSC · satellite.js (MIT)。圖示 Lucide (ISC)。地球與雲層材質取自 three.js r160，夜景取自 three-globe。</p>'+btn('licenses','開源授權','file-text','secondary'))
}
function loadLocal(){
 let data=localStorage.getItem('orbitlab-v1')
 if(!data)throw Error('此裝置尚未儲存任務')
 applyMission(JSON.parse(data),'sat');home()
}
const actions={
 detail38,
 catalog:showCatalog,syncNow:()=>syncCatalog(true),trackReal,autoSync:()=>{
  syncOn=!syncOn;try{localStorage.setItem(syncKey,syncOn?'on':'off')}catch{}
  showCatalog();feedBadge();if(syncOn){applyUpdates();syncCatalog()}
 },
 power:epsDisplay,epsSettings:()=>epsSettings(),epsPreset:k=>epsSettings(k==='basic'?epsBase:{...epsBase,mode:'sides',area:320,obc:2.8,base:.55,payload:2,tx:3}),
 epsCSV,epsJump:()=>{modal.close();setTime(powerTime);selectObject('sat',mission.si)},
 realMission:()=>show('載入實際軌道','<p>將以最新可用的 TLE 載入 ISS、FORMOSAT-5 和 FUNcube-1。當前未儲存的任務變更會被取代。</p><div class="actions">'+btn('close','取消','','secondary')+btn('loadReal','載入','','primary')+'</div>'),
 loadReal:()=>{home();applyMission(liveMission(),'sat');switchMap(false);$('speed').value='1×';play(true);live=true},

 close:()=>modal.close(),sidebar:()=>body.classList.toggle('hideAside'),layerMenu:()=>{$('layers').hidden=!$('layers').hidden},
 layer:k=>{mission.layers[k]=!mission.layers[k];tree();dirty=true},fold:k=>{fold[k]=!fold[k];tree()},
 choose:k=>selectObject(k.match(/[a-z]+/)[0],+k.match(/\d+/)[0]),eye:k=>{let o=(k.startsWith('sat')?mission.sats:mission.sites)[+k.match(/\d+/)[0]];o.visible=!o.visible;tree();dirty=true},
 '3d':()=>switchMap(false),'2d':()=>switchMap(true),resetView:()=>{home();dirty=true},zoomIn:()=>zoom(1.25),zoomOut:()=>zoom(.8),full:()=>{body.classList.toggle('full');dirty=true},
 closeInfo:()=>{body.classList.add('hideInfo');dirty=true},restore:()=>{body.classList.remove('hideInfo');update()},
 time:timeConfig,play:()=>{if(!playing&&mission.time>=endTime())mission.time=mission.start;play(!playing)},
 start:()=>setTime(mission.start),end:()=>setTime(endTime()),back:()=>setTime(mission.time-60000),next:()=>setTime(mission.time+60000),
 now:()=>{let t=Date.now();applyMission({...mission,time:t,start:t-60000});if(syncOn)applyUpdates();$('speed').value='1×';play(true);live=true;$('now').style.color='var(--mint)';if(sat().model!=='SGP4')message('已同步系統時間，仍使用模擬軌道')},
 mission:()=>menu('任務管理',[['realMission','載入實際軌道','globe'],['examples','STK 驗證範例','orbit'],['rename','重新命名','pencil'],['load','開啟 JSON 或 TLE','folder-open'],['restoreLocal','復原本機存檔','rotate-ccw'],['reset','重設範例任務','refresh-cw']]),
 rename:()=>show('重新命名',form(field('title','任務名稱',mission.title,'text','','',true)),false,d=>applyMission({...mission,title:d.title.trim()})),
 reset:()=>show('重設範例任務','<p>目前尚未儲存的變更將會捨棄，已存入裝置的版本會保留。</p><div class="actions">'+btn('close','取消','','secondary')+btn('doReset','重設','','primary')+'</div>'),
 doReset:()=>{home();$('search').value='';fold={};let m=demo(),now=Date.now();m.start=now-2*H;m.time=now;for(let s of m.sats)s.epoch=now;applyMission(m,'sat');switchMap(false)},
 add:()=>menu('新增物件',[['catalog','衛星資料與自動更新','refresh-cw'],['newSat','自訂衛星軌道','satellite'],['walker','Walker 星座','network'],['newSite','新增地面站','radio-tower'],['tle','匯入 TLE','upload']]),
 newSat:()=>edit('sat'),newSite:()=>edit('site'),tle:importTLE,edit:()=>edit(kind,true),stationEdit:()=>{kind='site';edit(kind,true)},satEdit:()=>{kind='sat';edit(kind,true)},
 focus:()=>{modal.close();selectObject(kind,kind==='sat'?mission.si:mission.gi)},
 remove:()=>{let arr=kind==='sat'?mission.sats:mission.sites;if(arr.length<2)throw Error('任務至少需各保留一顆衛星與一個地面站');show('刪除物件','<p>確定刪除 '+esc(kind==='sat'?sat().name:site().name)+'？</p><div class="actions">'+btn('close','取消','','secondary')+btn('delete','刪除','trash-2','danger')+'</div>')},
 delete:()=>{let m=structuredClone(mission),key=kind==='sat'?'si':'gi';(kind==='sat'?m.sats:m.sites).splice(m[key],1);if(key==='gi'&&m.accessOptions)m.accessOptions.ids=m.accessOptions.ids.filter(i=>i!==m[key]).map(i=>i>m[key]?i-1:i);m[key]=0;applyMission(m)},
 save:()=>menu('儲存任務',[['local','儲存到此裝置','save'],['export','下載任務 JSON','download'],['load','開啟 JSON 或 TLE','folder-open']]),
 local:()=>{localStorage.setItem('orbitlab-v1',JSON.stringify(mission));modal.close();message('任務已儲存到此裝置')},
 export:()=>{download('OrbitLab.json',JSON.stringify(mission,null,2));modal.close()},
 load:()=>{$('upload').value='';$('upload').click()},restoreLocal:loadLocal,
 stkAccess:()=>download('OrbitLab-Access.txt',accessText(accessIntervals),'text/plain;charset=utf-8'),
 chooseStations:k=>{for(let el of modal.querySelectorAll('[data-station]'))el.checked=k==='all';$('accessOutput').hidden=true},
 runChain:()=>{mission.accessOptions.ids=stationSelection();access()},
 access:()=>access(),pass:k=>access(+k),accessBack:()=>access(viewIndex),rf,
 jump:()=>{let p=accessView[viewIndex];modal.close();setTime(p.top);selectObject('sat',mission.si);site().visible=true;tree()},
 coverage:()=>coveragePanel(),coverAll:()=>coveragePanel(true),report:k=>report(k||'ephem'),
 csv:()=>csv('report',rows),help,
 licenses:async()=>{let t=typeof licenses==='string'?licenses:(await Promise.all(['satellite-LICENSE.txt','lucide-LICENSE.txt'].map(f=>fetch(f).then(r=>r.text())))).join('\n');show('開源授權','<pre style="white-space:pre-wrap">'+esc(t)+'</pre>')}
}
function switchMap(flat){
 cam.flat=flat;cam.zoom=1;cam.lon=flat?0:118;cam.lat=19
 document.querySelectorAll('#views button').forEach(b=>b.classList.toggle('on',b.dataset.act===(flat?'2d':'3d')))
 $('axis').hidden=flat;tree();dirty=true
}
document.querySelectorAll('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i))
$('tabs').innerHTML=[['view','軌道視圖','orbit'],['access','通聯分析','radio'],['coverage','覆蓋分析','scan'],['power','電力模擬','activity'],['report','任務報表','chart-no-axes-combined']].map(([k,n,i])=>btn(k,n,i,k==='view'?'on':'')).join('')
actions.view=()=>{if(modal.open)modal.close();home();cam.flat=false;switchMap(false)}
document.addEventListener('click',async e=>{
 let node=e.target.closest('[data-act]');if(!node)return
 if(inWorld()&&node.closest('header'))toggleWorld()
 try{await actions[node.dataset.act](node.dataset.key)}catch(err){error(err.message)}
})
modal.onsubmit=e=>{e.preventDefault();try{handler(Object.fromEntries(new FormData(e.target)))}catch(err){error(err.message)}}
modal.onchange=e=>{
 let k=e.target.id
 let el=e.target,d=el.dataset||{}
 try{
  if(d.station!==undefined){$('accessOutput').hidden=true;return}
  if(d.access){
   let opts=mission.accessOptions??={ids:[mission.gi]}
   if(opts.multi)opts.ids=stationSelection()
   opts[d.access]=el.checked
   access();return
  }
  if(d.grid){adaptiveGrid=el.checked;coveragePanel(d.grid==='all');return}
  if(d.light){mission.preciseLight=el.checked;powerCache=null;if(d.light==='power')epsDisplay();else report('eclipse');return}
 }catch(err){error(err.message);return}
 if(k==='si'||k==='gi'){
 try{mission[k]=+e.target.value;refresh()
 if(modal.querySelector('[data-act="coverAll"]'))coveragePanel(!!modal.querySelector('[data-act="coverAll"].on'))
 else if(modal.querySelector('[data-act="report"]'))report(modal.querySelector('[data-act="report"].on').dataset.key)
 else access()
 }catch(err){error(err.message)}
 }
}
modal.onclose=()=>{if(pendingRefresh)applyUpdates();dirty=true;update();tree()}
$('upload').onchange=async e=>{try{let f=e.target.files[0];if(!f)return;if(f.size>1e6)throw Error('請選取小於 1 MB 的任務或 TLE 檔');let s=(await f.text()).trim();if(s.startsWith('{')){applyMission(JSON.parse(s),'sat');home()}else readTLE(s);message('已載入任務資料')}catch(err){error(err.message)}}
$('search').oninput=tree;$('scrub').oninput=e=>setTime(mission.start+e.target.value/1e5*mission.hours*H)
$('speed').onchange=()=>{live=false;$('now').style.color=''}
document.addEventListener('keydown',e=>{if(modal.open||['INPUT','TEXTAREA','SELECT','BUTTON'].includes(e.target.tagName))return
 if(inWorld()){if(e.key==='Escape')toggleWorld();return}
 let k={Space:'play',ArrowLeft:'back',ArrowRight:'next'}[e.code];if(k){e.preventDefault();actions[k]()}if(e.key==='Escape')body.classList.remove('full')})
let then=performance.now(),lastInfo=0
function loop(now){
 try{
 if(playing){
 let dt=(now-then)*parseFloat($('speed').value)
 mission.time=Math.min(endTime(),live?Date.now():mission.time+dt)
 if(mission.time===endTime())play(false)
 if(now-lastInfo>(live?950:180)||!playing){update();lastInfo=now}
 dirty=true
 }
 if(dirty&&W&&Ht)render()
 }catch(e){play(false);dirty=false;message(e.message)}
 then=now;requestAnimationFrame(loop)
}
try{let saved=localStorage.getItem('orbitlab-v1');if(saved)mission=validate(JSON.parse(saved))}catch{mission=liveMission()}
if(innerWidth<=960)body.classList.add('hideAside')
new ResizeObserver(()=>{resizeScene();ticks()}).observe($('stage'))
resizeScene();refresh();beginSync()
if(mission.sats[0]?.auto&&mission.time===mission.start&&Math.abs(Date.now()-mission.time)<30000){
 $('speed').value='1×';play(true);live=true;$('now').style.color='var(--mint)'
}
requestAnimationFrame(loop)

function walker(){
 show('Walker Delta 星座','<p>建立等間距的圓軌道星座。每個軌道面均勻分布於 360°，相鄰軌道面的相位差為 360° × F ÷ 總星數。</p>'+form(field('prefix','衛星名稱前綴','LEO','text','','',true)+field('h','高度（km）',550,'number',150,40000)+field('i','傾角（°）',53,'number',0,180)+field('p','軌道面數 P',3,'number',1,60)+field('n','每面衛星數',4,'number',1,60)+field('f','相位因子 F',1,'number',0,59)+field('raan','起始升交點赤經（°）',0,'number',0,360),'建立星座'),false,d=>{
 let p=+d.p,n=+d.n,f=+d.f,m=structuredClone(mission)
 if(![p,n,f].every(Number.isInteger)||f>=p)throw Error('數量與相位須為整數，且 F 小於 P')
 if(m.sats.length+p*n>60)throw Error('加入後超過 60 顆衛星，請減少數量')
 m.si=m.sats.length
 for(let j=0;j<p;j++)for(let i=0;i<n;i++)m.sats.push({name:d.prefix+'-'+(j+1)+'-'+(i+1),color:palette[j%palette.length],model:'J2',epoch:m.time,h:+d.h,i:+d.i,raan:(+d.raan+360*j/p)%360,m:360*(i/n+f*j/(n*p)),w:0,e:0,cone:45,visible:true})
 m.layers.labels=false;applyMission(m,'sat');home();message('已建立 '+p*n+' 顆衛星，可在圖層控制開啟標籤')
 })
}
actions.walker=walker

// Fixed educational cases are kept separate from live NORAD objects.
function aboutChecks(){
 return '<h3>V17 · 全球追蹤</h3><p>全球追蹤依現在 UTC 每兩秒用 SGP4 推算，開啟自動更新時每六小時檢查公開軌道。選取光點或搜尋衛星後可加入目前任務。任務選單僅列已加入的衛星，最多 60 顆。碎片選集含風雲一號 C、銥星 33 和 Cosmos 2251。僅納入有效 TLE，無即時硬體遙測。</p>'+versionNotes()+'<h3>模型與驗證</h3><p>OrbitLab · joehou45 專案。專案本體未另列開源授權。第三方授權見下方。TLE 使用 SGP4，自訂軌道使用二體或 J2 長期項。J2000 以 IAU-76 歲差轉到曆元平赤道，忽略章動、極移與 UT1 修正。地球自轉採 GMST。</p><p>太陽位置採低精度公式。預設電力模擬與地影報表沿用圓柱，任務工程電熱預設球形視盤。勾選錐形地影後兩者以 WGS84 扁率近似，半影發電量乘以可見日盤比例。僅限全日照的通聯篩選一律使用新模型。</p><h3>與課程 STK 13.1.0 參考結果比較</h3>'+table(['算例','STK','OrbitLab','差異'],[
  ['A · 成像','41 段 / 138.1 min','41 段 / 138.0738 min','−0.0262 min'],
  ['B · 下傳','69 段 / 410.9 min','69 段 / 410.9078 min','+0.0078 min'],
  ['C · ISS 新竹','4 段','4 段','邊界最大 0.737 s'],
  ['D · 全日照','4 段','4 段','邊界最大 0.205 s']
 ])+'<p>以固定輸入執行 test/validate.js。結果限這四個情境。A、B 比較聯集總時長，C、D 比較各起訖時刻。</p>'+btn('examples','開啟驗證範例','orbit','secondary')+'<h3>任務與資料</h3>'
}
actions.examples=()=>show('STK 驗證範例','<p>選擇後會替換目前未儲存的任務。範例使用固定的 2024 年日期，ISS 為課程自製 TLE，與即時資料分開。</p>'+btn('export','先下載目前任務','save','secondary')+['A · FIREYE 成像 · 20 座火山','B · FIREYE 下傳 · 兩站聯集','C · ISS 與新竹站','D · J2000 日照與地影'].map(x=>btn('course',x,'orbit','item',x[0])).join(''))
actions.course=k=>{
 let m=courseCase(k);play(false);home();fold={};$('search').value='';applyMission(m,'sat');switchMap(false)
 if(k==='D')report('eclipse');else access()
}
