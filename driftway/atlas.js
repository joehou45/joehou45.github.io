import {road,clamp,abs,min,max,PI} from './road.js'
import {trips,getTrip,gpx} from './routes-tw.js'
import {corridors} from './routes-tw.js'

const el=id=>document.getElementById(id)
const roundKm=q=>(q/1000).toFixed(1)+' km'
function save(name,body,type='application/octet-stream'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function relief(t){
 if(t.raster)return t.raster
 const cv=document.createElement('canvas');cv.width=t.w;cv.height=t.h
 const g=cv.getContext('2d'),img=g.createImageData(t.w,t.h),d=img.data
 const z=index=>{let j=t.dem[index];return (j<0?-j-10:j)*.1}
 for(let j=0;j<t.h;j++)for(let i=0;i<t.w;i++){
    let k=j*t.w+i,n=((t.h-j-1)*t.w+i)*4
    if(t.dem[k]<0){
       d[n]=25;d[n+1]=98;d[n+2]=123
    }else{
       let y=z(k),slope=(z(k-1)-z(k+1))*.5+(z(k+t.w)-z(k-t.w))*.4
       let f=clamp((y-(t.mode===6?700:10))*.0017)
       const light=clamp(slope*1.9,-38,40)+Math.cos(y*.16)*1.3
       d[n]=41+f*32+light;d[n+1]=72+f*30+light;d[n+2]=64+f*24+light
    }
    d[n+3]=255
 }
 g.putImageData(img,0,0);t.raster=cv;return cv
}
// A north-up overview and a rotating local map share exactly the same elevation raster.
export function localMap(g,t,o,pos){
 const cv=relief(t)
 g.save()
 g.translate(0,46);g.scale(1.57,1.57);g.transform(o.rx,o.rz,-o.rz,o.rx,0,0)
 g.globalAlpha=.85;g.drawImage(cv,-pos[0]-10,pos[2]-cv.height*20+10,cv.width*20,cv.height*20)
 g.restore()
}
function drawMap(cv,t,q,here){
 const w=cv.width,h=cv.height,g=cv.getContext('2d')
 let l=Infinity,b=Infinity,r=-Infinity,top=-Infinity
 for(let [x,z] of t.points){l=min(l,x);b=min(b,z);r=max(r,x);top=max(top,z)}
 const scale=min((w-142)/(r-l),(h-125)/(top-b)),x0=(w-(l+r)*scale)*.5,y0=(h+(top+b)*scale)*.5
 const xy=(s)=>{let r=road(s,t.mode);return [x0+r.x*scale,y0-r.z*scale]}
 const raw=relief(t)
 g.fillStyle='#294840';g.fillRect(0,0,w,h)
 if(x0>0)g.drawImage(raw,0,0,1,t.h,0,y0-(t.h*20-10)*scale,x0+1,t.h*20*scale)
 if(x0+t.w*20*scale<w)g.drawImage(raw,t.w-1,0,1,t.h,x0+(t.w-1)*20*scale,y0-(t.h*20-10)*scale,w-x0-(t.w-1)*20*scale,t.h*20*scale)
 g.drawImage(raw,x0-10*scale,y0-(t.h*20-10)*scale,t.w*20*scale,t.h*20*scale)
 if(t.mode===8){
   g.fillStyle='#a5b9bf66'
   for(let j=0;j<t.blocks.length;j+=7){
     let a=t.blocks,x=x0+a[j]*scale,y=y0-a[j+1]*scale
     g.save();g.translate(x,y);g.rotate(a[j+6]*.001)
     g.fillRect(-a[j+3]*scale*.5,-a[j+4]*scale*.5,a[j+3]*scale,a[j+4]*scale);g.restore()
   }
   const a=t.landmarks[0],u=x0+a[0]*scale,v=y0-a[1]*scale
   g.strokeStyle='#ffd87d';g.lineWidth=2;g.beginPath();g.moveTo(u,v);g.lineTo(u-49,v-145);g.stroke()
   g.fillStyle='#fff4cb';g.textAlign='center';g.font='bold 26px Arial';g.fillText('TAIPEI 101',u-65,v-157)
 }
 g.lineWidth=1.2;g.strokeStyle='#ffffff12';g.beginPath()
 for(let i=x0%(1000*scale);i<w;i+=1000*scale){g.moveTo(i,0);g.lineTo(i,h)}
 for(let i=y0%(1000*scale);i<h;i+=1000*scale){g.moveTo(0,i);g.lineTo(w,i)}
 g.stroke()
 function line(from,to,c,l){
   g.beginPath()
   for(let k=from;k<to;k+=15)g.lineTo(...xy(k))
   g.lineTo(...xy(to));g.lineWidth=l;g.strokeStyle=c;g.stroke()
 }
 g.beginPath();g.lineCap=g.lineJoin='round'
 for(let [x,z] of t.points)g.lineTo(x0+x*scale,y0-z*scale)
 g.strokeStyle='#0e1d24c9';g.lineWidth=16;g.stroke()
 g.strokeStyle='#ff9357';g.lineWidth=8;g.stroke()
 if(q>0)line(0,q,'#e7ece9',6)
 for(let [s,e] of t.tunnels){
   line(s,e,'#1c3438',8);g.setLineDash([9,11]);line(s,e,'#ffe1b6',5);g.setLineDash([])
 }
 // Keep number badges distinct even when several hairpins share a tiny area on the map.
 const pins=[]
 function dot(x,y,color,size){
   g.beginPath();g.arc(x,y,size,0,2*PI);g.fillStyle=color;g.fill();g.strokeStyle='#0e202b';g.lineWidth=4;g.stroke()
 }
 const addPin=(s,label)=>{
   const [u,v]=xy(s)
   let x=u,y=v
   const free=()=>x>26&&y>26&&x<w-26&&y<h-27&&pins.every(p=>Math.hypot(p.x-x,p.y-y)>52)
   if(!free()){
     outer:for(let r=12;r<=130;r+=8)for(let a=0;a<16;a++){
       x=u+r*Math.sin(a*PI/8);y=v-r*Math.cos(a*PI/8)
       if(free())break outer
     }
     g.strokeStyle='#c3d8df';g.lineWidth=3;g.beginPath();g.moveTo(u,v);g.lineTo(x,y);g.stroke()
     dot(u,v,'#eef3ef',5)
   }
   pins.push({s,label,x,y})
 }
 const index=t.stops.findIndex(([s])=>s===q)
 addPin(q,index===-1?'▶':index+1)
 t.stops.forEach(([s],i)=>{if(s!==q)addPin(s,i+1)})
 g.textAlign='center';g.textBaseline='middle'
 const pos=here===null?null:xy(here)
 let visible=pos&&abs(here-q)>280
 for(let {s,x,y,label} of pins){
   const selected=s===q,r=selected?25:19
   if(visible&&Math.hypot(x-pos[0],y-pos[1])<r+13){
     dot(x,y,'#4fe9fe',r+7);visible=false
   }
   dot(x,y,selected?'#ff8a4e':'#eef3ef',r)
   g.font=selected?'bold 26px Arial':'bold 22px Arial';g.fillStyle='#152230';g.fillText(label,x,y+1)
 }
 if(visible)dot(...pos,'#4fe9fe',10)
 g.fillStyle='#ffffff';g.font='bold 22px Arial'
 g.fillText('N',w-45,37);g.beginPath();g.moveTo(w-45,55);g.lineTo(w-57,93);g.lineTo(w-45,86);g.lineTo(w-33,93);g.fill()
 g.fillStyle='#0d1f25ba';g.fillRect(16,h-65,1000*scale+35,50)
 g.strokeStyle='white';g.lineWidth=2;g.beginPath();g.moveTo(32,h-34);g.lineTo(32,h-26);g.lineTo(32+1000*scale,h-26);g.lineTo(32+1000*scale,h-34);g.stroke()
 g.fillStyle='#edf8ff';g.font='600 19px Arial';g.fillText('1 km',32+500*scale,h-46)
 cv.onclick=e=>{
   let rect=cv.getBoundingClientRect(),a=(e.clientX-rect.left)*w/rect.width,c=(e.clientY-rect.top)*h/rect.height
   let best=Infinity,result=-1
   for(let {s,x:u,y:v} of pins){
     const d=Math.hypot(a-u,c-v)
     if(d<37&&d<best){best=d;result=s}
   }
   if(result<0)for(let j=0;j<t.length-20;j+=10){
     let [u,v]=xy(j),d=Math.hypot(a-u,c-v)
     if(d<best){best=d;result=j}
   }
   if(result>=0)cv.onpick(result)
 }
}
export function atlas(sim,start,classic){
 const list=el('routes')
 const button=(c,title,fn,container)=>{
   let b=document.createElement('button');b.className=c;b.textContent=title;b.onclick=fn;container.append(b);return b
 }
 function change(tab){
   const old=tab<5
   list.innerHTML='<div class="tabs"></div><div id="tripBody"></div>'
   const tabs=list.firstElementChild
   button(!old?'chosen':'','台灣公路',()=>change(sim.trip?sim.mode:8),tabs)
   button(old?'chosen':'','經典場景',()=>change(0),tabs)
   const body=el('tripBody')
   if(old){body.className='classic';classic(body);return}
   const t=getTrip(tab)
   body.innerHTML='<div class="regions"></div><div class="sheetgrid"><div class="art"><canvas width="816" height="708" aria-label="北方朝上，點路線可自訂起點"></canvas><p>點路線選起點　·　虛線為隧道</p></div><div class="itinerary"><div id="routeInfo"></div><div class="stops"></div><div class="run"><div class="departInfo"></div></div></div></div><div class="sources"><span>道路 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="https://download.geofabrik.de/asia/taiwan.html" target="_blank" rel="noopener">Geofabrik</a> · ODbL</span><span>地形 <a href="https://data.gov.tw/dataset/178729" target="_blank" rel="noopener">內政部 20 公尺數值地形模型</a> · <a href="https://data.gov.tw/license" target="_blank" rel="noopener">政府資料開放授權條款第 1 版</a></span><span>沿真實道路行駛，車道簡化為雙向兩線。地標為 3D 示意，橋隧高程為估算。</span></div>'
   const find=c=>body.querySelector('.'+c),cv=body.querySelector('canvas');
   [3,4,5,0,1,2].forEach((i,index)=>{
     let r=trips[i]
     let b=button('region','',()=>change(i+5),find('regions'))
     b.innerHTML='<span>'+r.name+'</span><small>0'+(index+1)+'　'+r.region+'　'+roundKm(corridors[i].length)+'</small>'
     b.setAttribute('aria-pressed',i+5===tab)
   })
   let selected=0
   const run=button('depart','',()=>start(tab,selected),find('run'))
   el('routeInfo').innerHTML='<strong>'+t.road+'</strong><div>選擇出發地點</div>'
   const stops=t.stops.map(([q,label],i)=>{
     let b=button('stop','',()=>choose(q),find('stops'))
     b.innerHTML='<span>'+(i+1)+'</span>'+label;return b
   })
   function choose(q){
     selected=q
     stops.forEach((b,i)=>b.setAttribute('aria-pressed',t.stops[i][0]===q))
     let label=t.stops.find(v=>v[0]===q)?.[1]||'自訂地點'
     find('departInfo').textContent='距終點 '+roundKm(t.length-q)+'　·　海拔約 '+Math.round(road(q,tab).y)+' m'
     run.textContent='從'+label+'出發　→'
     drawMap(cv,t,q,sim.mode===tab?sim.players[0].q:null)
   }
   cv.onpick=choose
   button('export','下載原始軌跡 GPX',()=>save(t.slug+'.gpx',gpx(t),'application/gpx+xml'),find('sources'))
   button('export','下載地圖資料',()=>save(t.slug+'.json',JSON.stringify({credits:'© OpenStreetMap contributors. ODbL 1.0. https://www.openstreetmap.org/copyright | 內政部 2026 20 m DTM. https://data.gov.tw/dataset/178729 OGDL-TW 1.0',projection:'EPSG:3826. Track WGS84 lon/lat. Binary fields are base64 little endian. Center: Int32 east,north,height in cm from origin. Grid: Int16 dm, rows south to north step 20m. Negative encodes water level as -h-10 dm. Buildings: Int16 local east,north,elevation,width,length,height,heading mrad.',...corridors[tab-5]}),'application/json'),find('sources'))
   choose(0)
 }
 change(sim.mode)
}
