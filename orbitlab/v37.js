'use strict'
// Common exchange frame is Earth-centered J2000. TEME to mean-of-date is approximate.
function exchange37(m,p){
 let s=m.sats[m.si],t=Math.round(m.time),stop=t+Math.round(p.hours*H),step=Math.round(p.step*1000)
 if(Math.ceil((stop-t)/step)>9999)throw Error('超過 10000 點，請增加間距')
 let rows=[]
 for(;;){
  let v=inertial(s,t)
  let axes=basis.map(u=>vec(precess76(xyz(u),s.model==='SGP4'?t:s.epoch)))
  rows.push([t,...[v.position,v.velocity].flatMap(a=>axes.map(u=>dot(u,vec(a))))])
  if(t===stop)break
  t=Math.min(stop,t+step)
 }
 return {name:s.name,rows,frame:'EME2000',a:s.a}
}
function coords37({rows,frame}){
 return rows.map(([t,x,y,z])=>{
  let v={x,y,z}
  if(frame!=='TEME')v=precess76(v,t)
  let q=satellite.eciToGeodetic(v,gmst(t))
  return [t,q.longitude/D,q.latitude/D,q.height*1000]
 })
}
const axes37=['X','Y','Z','VX','VY','VZ']
function file37(src,type){
 let {rows,frame,name}=src,[start,...initial]=rows[0],end=rows.at(-1)[0]
 let iso=t=>new Date(t).toISOString(),offset=t=>(t-start)/1000
 if(type==='oem')return output7(src,rows,false,frame)
 if(type==='e'||type==='script'){
  if(!['J2000','EME2000'].includes(frame))throw Error('此格式需要 J2000 資料')
  if(type==='e')return ['stk.v.11.0','BEGIN Ephemeris','NumberOfEphemerisPoints '+rows.length,'ScenarioEpoch '+utcG(start),'InterpolationMethod Lagrange','InterpolationOrder '+Math.min(5,rows.length-1),'CentralBody Earth','CoordinateSystem J2000','DistanceUnit Kilometers','EphemerisTimePosVel',
   ...rows.map(([t,...v])=>[offset(t),...v].join(' ')),'END Ephemeris',''].join('\n')
  return ['Create Spacecraft OL;','GMAT OL.DateFormat = UTCGregorian;',"GMAT OL.Epoch = '"+utcG(start)+"';",'GMAT OL.CoordinateSystem = EarthMJ2000Eq;','GMAT OL.DisplayStateType = Cartesian;',
   ...axes37.map((a,i)=>'GMAT OL.'+a+' = '+initial[i].toFixed(12)+';'),'Create Propagator OrbitProp;','BeginMissionSequence;','Propagate OrbitProp(OL) {OL.ElapsedSecs = '+offset(end)+'};',''].join('\n')
 }
 let path=coords37(src)
 if(type==='czml')return JSON.stringify([{id:'document',version:'1.0',clock:{interval:iso(start)+'/'+iso(end),currentTime:iso(start),multiplier:30}},
  {id:'orbit',name,availability:iso(start)+'/'+iso(end),point:{pixelSize:8,color:{rgba:[66,235,204,255]}},path:{width:2},position:{epoch:iso(start),cartographicDegrees:path.flatMap(([t,...v])=>[offset(t),...v])}}])
 if(type!=='kml')throw Error('不支援的格式')
 let label=name.replace(/[\x00-\x1f]/g,' ').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 return ['<?xml version="1.0" encoding="UTF-8"?>','<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Placemark><name>'+label+'</name><gx:Track><altitudeMode>absolute</altitudeMode>',
  ...path.map(([t])=>'<when>'+iso(t)+'</when>'),...path.map(([,x,y,z])=>'<gx:coord>'+[x,y,z].join(' ')+'</gx:coord>'),'</gx:Track></Placemark></kml>'].join('\n')
}
function read37(text){
 if(text.length>3000000)throw Error('檔案過大')
 if(/^\s*CCSDS_OEM_VERS/.test(text)){
  if(/COVARIANCE_START/.test(text))throw Error('未支援共變異資料')
  let src=parse7(text)
  if(!src.rows||src.frame==='GCRF')throw Error('僅接受 TEME 或 J2000 單段地球 OEM')
  return src
 }
 let lines=text.trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
 let i=lines.indexOf('EphemerisTimePosVel')
 let get=k=>lines.find(x=>x.startsWith(k+' '))?.slice(k.length+1).trim()
 if(i<1||lines.at(-1)!=='END Ephemeris'||get('CoordinateSystem')!=='J2000'||get('CentralBody')!=='Earth'||!['Kilometers','Meters'].includes(get('DistanceUnit')))throw Error('需要 STK 地球 J2000 TimePosVel 或 OEM')
 let start=Date.parse(get('ScenarioEpoch')+' UTC'),scale=get('DistanceUnit')==='Meters'?.001:1
 let rows=lines.slice(i+1,-1).map(line=>{
  let [t,...v]=line.split(/\s+/).map(Number)
  return [start+Math.round(1000*t),...v.map(x=>x*scale)]
 })
 if(rows.length!==+get('NumberOfEphemerisPoints')||rows.length<2||rows.length>10000||rows.some(([t,...v],j)=>!Number.isFinite(new Date(t).getTime())||v.length!==6||!v.every(Number.isFinite)||hypot(...v.slice(0,3))<R||j&&t<=rows[j-1][0]))throw Error('STK 時標、單位或筆數錯誤')
 return {name:'STK import',frame:'EME2000',rows}
}
function view37(root,src){
 let {rows,name,frame}=src
 let formats=[['oem','CCSDS OEM'],['e','STK .e'],['script','GMAT 初始狀態腳本'],['kml','KML'],['czml','CZML']]
 let alts=coords37(src).map(x=>x[3]/1000)
 root.innerHTML='<h3>'+esc(name)+' · '+frame+'</h3>'+stats([['取樣點',rows.length],['最低 km',fixed(Math.min(...alts),2)],['最高 km',fixed(Math.max(...alts),2)]])+
 '<p>'+new Date(rows[0][0]).toISOString()+' → '+new Date(rows.at(-1)[0]).toISOString()+'</p>'+
 labCanvas('track37',640,130)+'<p>高度 km · 地球自轉與歲差近似，忽略章動和極移。GMAT 僅帶入起點與時長，後續由其預設模型推算。</p>'+
 formats.filter(([k])=>frame!=='TEME'||!['script','e'].includes(k)).map(([k,label])=>'<button type="button" data-export37="'+k+'">'+label+'</button>').join(' ')+
 '<label>開啟單段 UTC 地球 OEM 或 STK J2000 .e，僅預覽與轉檔<input type="file" id="open37" accept=".e,.oem,.txt"></label><p class="amber" id="error37"></p><p>套用並執行可回到目前衛星。</p>'
 labLine($('track37'),[alts])
 for(let b of root.querySelectorAll('[data-export37]'))b.onclick=()=>{
  let k=b.dataset.export37
  download('OrbitLab.'+k,file37(src,k),k==='czml'?'application/json':'text/plain;charset=utf-8')
 }
 let input=$('open37'),error=$('error37')
 input.onchange=async()=>{
  let f=input.files[0];if(!f)return
  input.disabled=true
  try{
   if(f.size>3000000)throw Error('檔案超過 3 MB')
   let next=read37(await f.text())
   if(input.isConnected)view37(root,next)
  }catch(e){error.textContent=e.message;input.value='';input.disabled=false}
 }
}
jobs9[37]=exchange37
views9[37]=view37
registerLab(37,'軌道格式交換',{hours:['匯出時長 h',3,.01,72],step:['取樣間距 s',30,1,600]},(...a)=>runPanel9(37,...a))
notes9.push('V37 · J2000 以 IAU 1976 歲差近似換算。支援單段 STK 與 OEM 轉檔、GMAT 初值、KML 與 CZML 動畫軌跡。')
