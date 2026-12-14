'use strict'
const R=6378.137, MU=398600.4418, D=Math.PI/180, H=3600000, DAY=24*H, {sin,cos,asin,acos,atan2,sqrt,hypot,PI}=Math
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)), wrap=a=>((a+180)%360+360)%360-180
const palette=['#42ebcc','#b097ff','#ffb858','#65b5ff','#ff829f','#c2e97b']
const epoch=Date.parse('2026-12-14T02:00:00Z')
const gmst=t=>satellite.gstime(new Date(t)), norm=p=>hypot(p.x,p.y,p.z)
function demo(){
 function orbit(name,h,i,lat,lon,desc,c,e){
  let u=asin(sin(lat*D)/sin(i*D));if(desc)u=PI-u
  let raan=(lon+(gmst(epoch)-atan2(sin(u)*cos(i*D),cos(u)))/D+720)%360
  return {name,h,i,e,raan,w:0,m:u/D,epoch,color:palette[c],visible:true,model:'J2',cone:45}
 }
 return {schemaVersion:9,title:'低軌衛星任務',time:epoch,start:epoch-2*H,hours:12,si:0,gi:0,
 sats:[orbit('ISS (ZARYA)',421,51.64,42,147,false,0,.00061),orbit('FORMOSAT-5',720,98.28,-6,85,false,1,.0012),orbit('CubeSat-01',565,35,1,178,true,2,.002)],
 sites:[['桃園站',24.96,121.22,120],['東京站',35.68,139.69,40],['新加坡站',1.35,103.82,15]].map(([name,lat,lon,alt])=>({name,lat,lon,alt,min:10,visible:true})),
 rf:{freq:437,tx:30,gt:3,gr:12,loss:3,sensitivity:-115},layers:{orbit:true,track:false,foot:false,grid:false,light:true,labels:true,scale:true}}
}
const records=new WeakMap()
function rec(s){
 if(!records.has(s))records.set(s,satellite.twoline2satrec(s.a,s.b))
 return records.get(s)
}
function tle(name,a,b,color){
 a=a.trim();b=b.trim()
 if(!/^1 [A-Z0-9 ]{5}/.test(a)||!/^2 [A-Z0-9 ]{5}/.test(b)||a.slice(2,7)!==b.slice(2,7)||a.length<68||b.length<68)throw Error('TLE 格式錯誤，請檢查行號、長度與衛星編號')
 for(const line of [a,b])if(line.length>=69&&[...line.slice(0,68)].reduce((x,c)=>x+(c==='-'?1:Number(c)||0),0)%10!==Number(line[68]))throw Error('TLE 檢查碼錯誤，請確認資料完整')
 let s={a,b,name:name||'SAT-'+a.slice(2,7),color,model:'SGP4',visible:true,cone:45},r=rec(s)
 Object.assign(s,{epoch:Math.round((r.jdsatepoch-2440587.5)*DAY),i:r.inclo/D,h:r.a*6378.135-R,e:r.ecco,w:r.argpo/D,raan:r.nodeo/D,m:r.mo/D})
 if(!isFinite(s.h)||s.h<0||s.e>=1||!state(s,s.epoch))throw Error('無法解析 TLE')
 return s
}
const period=s=>s.model==='SGP4'?2*PI/rec(s).no*60000:2*PI*sqrt((R+s.h)**3/MU)*1000
function inertial(s,t){
 if(s.model==='SGP4'){
  let v=satellite.sgp4(rec(s),(t-s.epoch)/60000)
  if(!v||!v.position||!isFinite(norm(v.position)))throw Error(s.name+' 在此時間無有效位置，請調整時間或更新 TLE')
  return v
 }
 let a=R+s.h,e=s.e,i=s.i*D,n=sqrt(MU/a**3),dt=(t-s.epoch)/1000,c=cos(i),k=s.model==='J2'?1.5*.00108262668*n*(R/(a*(1-e*e)))**2:0
 let o=s.raan*D-k*c*dt,w=s.w*D+.5*k*(5*c*c-1)*dt,M=(s.m*D+(n+.5*k*sqrt(1-e*e)*(3*c*c-1))*dt)%(2*PI),E=M
 for(let j=0;j<12;j++)E-=(E-e*sin(E)-M)/(1-e*cos(E))
 function rot(x,y){let u=x*cos(w)-y*sin(w),v=x*sin(w)+y*cos(w);return {x:u*cos(o)-v*c*sin(o),y:u*sin(o)+v*c*cos(o),z:v*sin(i)}}
 let f=a*n/(1-e*cos(E))
 let raw={position:rot(a*(cos(E)-e),a*sqrt(1-e*e)*sin(E)),velocity:rot(-f*sin(E),f*sqrt(1-e*e)*cos(E))}
 return s.frame==="J2000"?{position:precess76(raw.position,s.epoch),velocity:precess76(raw.velocity,s.epoch)}:raw
}
const ecf=(s,t)=>satellite.eciToEcf(inertial(s,t).position,gmst(t))
function state(s,t){
 let {position:p,velocity:v}=inertial(s,t),g=gmst(t),q=satellite.eciToGeodetic(p,g)
 return {lat:q.latitude/D,lon:q.longitude/D,alt:q.height,speed:norm(v),p:satellite.eciToEcf(p,g),eci:p,v}
}
const sitePos=g=>({longitude:g.lon*D,latitude:g.lat*D,height:g.alt/1000})
function look(s,g,t){
 let a=satellite.ecfToLookAngles(sitePos(g),ecf(s,t))
 return {el:a.elevation/D,az:a.azimuth/D,range:a.rangeSat}
}
function extreme(fn,l,r,max=true){
 while(r-l>50){let d=(r-l)/3;if((fn(l+d)<fn(r-d))===max)l+=d;else r-=d}
 return Math.round((l+r)/2)
}
// Active rotations for the IAU 1976 precession, from J2000 to mean of epoch.
function precess76(p,t){
 const T=(t/86400000-10957.5)/36525,k=T*D/3600
 const zeta=k*(2306.2181+T*(.30188+.017998*T)),z=k*(2306.2181+T*(1.09468+.018203*T))
 const theta=k*(2004.3109-T*(.42665+.041833*T))
 const a=p.x*cos(zeta)-p.y*sin(zeta),b=p.x*sin(zeta)+p.y*cos(zeta),c=a*cos(theta)-p.z*sin(theta)
 return {x:c*cos(z)-b*sin(z),y:c*sin(z)+b*cos(z),z:a*sin(theta)+p.z*cos(theta)}
}
function trueToMean(angle,e){
 const v=angle*D,E=atan2(sqrt(1-e*e)*sin(v),e+cos(v))
 return ((E-e*sin(E))/D+360)%360
}
function sensorAngle(p,q){
 const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z
 return acos(clamp(-(p.x*x+p.y*y+p.z*z)/(norm(p)*hypot(x,y,z)),-1,1))/D
}
function offNadir(s,g,t){return sensorAngle(ecf(s,t),satellite.geodeticToEcf(sitePos(g)))}
function margin(s,g,t,opt={}){
 let m=look(s,g,t).el-(g.min??0)
 return opt.useCone?Math.min(m,s.cone-offNadir(s,g,t)):m
}
function unionIntervals(list){
 let out=[]
 for(let [a,b] of list.slice().sort((x,y)=>x[0]-y[0])){
  if(!(b>a))continue
  let last=out.at(-1)
  if(last&&a<=last[1])last[1]=Math.max(last[1],b)
  else out.push([a,b])
 }
 return out
}
function intersectIntervals(a,b){
 let out=[],i=0,j=0
 while(i<a.length&&j<b.length){
  let start=Math.max(a[i][0],b[j][0]),end=Math.min(a[i][1],b[j][1])
  if(start<end)out.push([start,end])
  if(a[i][1]<b[j][1])i++;else j++
 }
 return out
}
function chain(s,sites,start,end,opt={}){
 // Share the coarse orbit grid across targets. Refined crossings stay site-specific.
 const grid=new Map(),step=Math.min(20000,period(s)/300)
 function position(t){
  if(grid.has(t))return grid.get(t)
  let p=ecf(s,t)
  if(grid.size<40000&&Math.abs((t-start)/step-Math.round((t-start)/step))<.001)grid.set(t,p)
  return p
 }
 let merged=unionIntervals(sites.flatMap(g=>passes(s,g,start,end,{...opt,sunOnly:false},position).map(p=>[p.rise,p.set])))
 return opt.sunOnly?intersectIntervals(merged,lightWindows(s,start,end).sunlight):merged
}
function passInfo(s,g,rise,set){
 const top=clamp(extreme(t=>look(s,g,t).el,rise,set),rise,set)
 return {rise,set,top,sec:(set-rise)/1000,...look(s,g,top)}
}
function passes(s,g,start,end,opt={},position=t=>ecf(s,t)){
 const geo=sitePos(g),site=satellite.geodeticToEcf(geo),min=g.min??0
 function score(t){
  const p=position(t),el=satellite.ecfToLookAngles(geo,p).elevation/D-min
  return opt.useCone?Math.min(el,s.cone-sensorAngle(p,site)):el
 }
 const step=Math.min(20000,period(s)/300),windows=[]
 let last=score(start),rise=last>=0?start:null,prev=null,previousTime=start
 function boundary(l,r,up){
  while(r-l>50){let m=(l+r)/2;if((score(m)>=0)===up)r=m;else l=m}
  return Math.round((l+r)/2)
 }
 for(let a=start,b;a<end;a=b){
  b=Math.min(a+step,end)
  const next=score(b)
  if(last<0&&next<0&&((prev!=null&&prev<last&&last>=next)||a===start||b===end)){
   const lo=prev!=null&&prev<last?previousTime:a
   if(opt.useCone||Math.max(last,next)>-5){
    let top=extreme(score,lo,b)
    if(score(top)>=0)windows.push([boundary(lo,top,true),boundary(top,b,false)])
   }
  }
  if(next>=0&&rise==null)rise=boundary(a,b,true)
  if(next<0&&rise!=null){windows.push([rise,boundary(a,b,false)]);rise=null}
  previousTime=a;prev=last;last=next
 }
 if(rise!=null)windows.push([rise,end])
 let result=unionIntervals(windows)
 if(opt.sunOnly)result=intersectIntervals(result,lightWindows(s,start,end).sunlight)
 return result.map(([a,b])=>passInfo(s,g,a,b))
}
function link(r,d){let path=20*Math.log10(4*PI*d*1000*r.freq*1e6/299792458),rx=r.tx+r.gt+r.gr-r.loss-path;return {path,rx,margin:rx-r.sensitivity}}
function sun(t){
 let d=t/DAY-10957.5,m=(357.529+.98560028*d)*D,l=(280.459+.98564736*d+1.915*sin(m)+.02*sin(2*m))*D,e=(23.439-.00000036*d)*D
 return {lon:wrap((atan2(cos(e)*sin(l),cos(l))-gmst(t))/D),lat:asin(sin(e)*sin(l))/D}
}
function footprint(alt,cone){
 let ratio=(R+alt)/R,b=Math.min(cone*D,asin(1/ratio))
 return asin(clamp(ratio*sin(b),0,1))-b
}
function coverageStep(s){
 // Bound the fastest sweep using perigee and the Earth rotation rate.
 const r=Math.max(R+1,(s.h+R)*(1-s.e)),v=sqrt(MU*(2/r-1/(s.h+R)))*R/r+.466
 return clamp(.5*footprint(r-R,s.cone)*R/v,1,60)
}
function coverage(sats,start,end,deg=5,opt={}){
 const step=opt.adaptive===false?60:Math.min(60,...sats.map(s=>coverageStep(s)))
 let cells=[],bands=[],weight=0,covered=0,steps=Math.max(1,Math.ceil((end-start)/(1000*step)))
 if(steps*sats.length>1500000)throw Error('取樣超過 150 萬點，請縮短模擬時間或減少衛星')
 for(let lat=-90+deg/2;lat<90;lat+=deg){
  let band={u:sin(lat*D),v:cos(lat*D),row:[]}
  for(let lon=-180+deg/2;lon<180;lon+=deg){
   let cell={lat,lon,hits:0};cells.push(cell);band.row.push(cell);weight+=band.v
  }
  bands.push(band)
 }
 for(let s of sats)for(let j=0;j<=steps;j++){
  let q=state(s,start+(end-start)*j/steps),w=footprint(q.alt,s.cone),cut=cos(w),u=sin(q.lat*D),v=cos(q.lat*D)
  let lo=Math.max(0,Math.ceil((q.lat-w/D+90)/deg-.5-1e-9)),hi=Math.min(bands.length-1,Math.floor((q.lat+w/D+90)/deg-.5+1e-9))
  for(let k=lo;k<=hi;k++){
   let band=bands[k],x=u*band.u,y=v*band.v
   for(let c of band.row)if(x+y*cos((c.lon-q.lon)*D)>=cut)c.hits++
  }
 }
 for(let c of cells)if(c.hits)covered+=cos(c.lat*D)
 return {cells,ratio:covered/weight,steps:steps+1,stepSeconds:(end-start)/(1000*steps)}
}
function utcG(t){
 let d=new Date(Math.round(t))
 return d.toISOString().slice(8,10)+' '+'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]+' '+d.getUTCFullYear()+' '+d.toISOString().slice(11,-1)
}
function accessText(windows){
 const secs=windows.map(([a,b])=>(b-a)/1000),total=secs.reduce((a,b)=>a+b,0)
 let lines=['Access    Start Time (UTCG)         Stop Time (UTCG)          Duration (sec)','------    ------------------------  ------------------------  --------------']
 windows.forEach(([a,b],i)=>lines.push(String(i+1).padStart(6)+'    '+utcG(a)+'  '+utcG(b)+'  '+secs[i].toFixed(3).padStart(14)))
 lines.push('','Statistics','----------')
 for(let [key,x] of [['Min',secs.length?Math.min(...secs):0],['Max',secs.length?Math.max(...secs):0],['Mean',total/(secs.length||1)],['Total Duration',total]])
  lines.push(key.padEnd(20)+x.toFixed(3))
 return lines.join('\r\n')+'\r\n'
}
function closest(a,b,start,end){
 function dist(t){let p=inertial(a,t).position,q=inertial(b,t).position;return hypot(p.x-q.x,p.y-q.y,p.z-q.z)}
 let best=start,d=dist(start)
 for(let t=start;t<end+15000;t+=15000){let v=dist(Math.min(t,end));if(v<d){best=Math.min(t,end);d=v}}
 let t=extreme(dist,Math.max(start,best-15000),Math.min(end,best+15000),false)
 return {t,d:dist(t)}
}
if(typeof module!=='undefined')module.exports={accessText,utcG,coverageStep,lightGeometry,lightState,lightWindows,shadowWindows,offNadir,margin,chain,unionIntervals,intersectIntervals,precess76,trueToMean,ecf,state,look,passes,link,coverage,period,closest,epoch,demo,tle,footprint,sun,inertial}


// Cylindrical Earth shadow. ECF and the Sun direction share an Earth-fixed frame.
function cylinderWindows(s,start,end){
 function isDark(t){
  let q=sun(t),b=q.lat*D,l=q.lon*D
  return lightGeometry(ecf(s,t),{x:cos(b)*cos(l),y:cos(b)*sin(l),z:sin(b)},'cylinder').state===2
 }
 let on=isDark(start),enter=start,intervals=[]
 for(let t=start;t<end;t+=15000){
  let a=t,b=Math.min(t+15000,end)
  if(on===isDark(b))continue
  while(b-a>100){let m=(a+b)/2;if(isDark(m)===on)a=m;else b=m}
  let u=Math.round((a+b)/2)
  if(on)intervals.push([enter,u]);else enter=u
  on=!on
 }
 if(on)intervals.push([enter,end])
 return intervals
}

// Fraction of unobstructed solar disc from angular circle overlap.
function discLight(d,r,b=.00465){
 if(d>=r+b)return 1
 if(d<=r-b)return 0
 if(d<=b-r)return 1-(r/b)**2
 let segment=(r,x)=>r*r*(acos(clamp(x/r,-1,1))-x/r*sqrt(Math.max(0,1-(x/r)**2)))
 let x=(d*d+r*r-b*b)/(2*d)
 return clamp(1-(segment(r,x)+segment(b,d-x))/(PI*b*b),0,1)
}
// Return the unobscured solar fraction in a shared frame with Earth spin along +Z.
function lightGeometry(p,u,model='cone'){
 const k=model==='sphere'?1:1/(1-1/298.257223563),au=149597870.7
 if(model==='cylinder'){
  let d=p.x*u.x+p.y*u.y+p.z*u.z
  let dark=d<0&&norm(p)**2-d*d<R*R
  return {state:dark?2:0,fraction:dark?0:1}
 }
 const x=au*u.x-p.x,y=au*u.y-p.y,z=(au*u.z-p.z)*k
 const ds=hypot(x,y,z),dr=hypot(p.x,p.y,p.z*k)
 const rs=asin(695700/ds),re=asin(Math.min(1,R/dr))
 const sep=acos(clamp(-(x*p.x+y*p.y+z*p.z*k)/(ds*dr),-1,1))
 const state=sep>=re+rs?0:sep<=re-rs?2:1
 return {state,fraction:state===0?1:state===2?0:discLight(sep,re,rs)}
}
function lightState(s,t){
 let p=ecf(s,t),q=sun(t),b=q.lat*D,l=q.lon*D
 return lightGeometry(p,{x:cos(b)*cos(l),y:cos(b)*sin(l),z:sin(b)}).state
}
function lightWindows(s,start,end){
 const sunlight=[],penumbra=[],umbra=[],groups=[sunlight,penumbra,umbra]
 let state=lightState(s,start),enter=start
 for(let t=start;t<end;t+=5000){
  let a=t,b=Math.min(t+5000,end),next=lightState(s,b)
  while(next!==state&&a<b){
   let hi=b
   while(hi-a>1){let m=a+Math.floor((hi-a)/2);if(lightState(s,m)===state)a=m;else hi=m}
   if(hi>enter)groups[state].push([enter,hi])
   enter=a=hi;state=lightState(s,hi)
  }
 }
 if(end>enter)groups[state].push([enter,end])
 return {sunlight,penumbra,umbra}
}
function shadowWindows(s,start,end,opt={}){
 if(opt.legacy)return cylinderWindows(s,start,end)
 let w=lightWindows(s,start,end)
 return unionIntervals([...w.penumbra,...w.umbra])
}

function courseCase(k){
 let m=demo(),t=k==='D'?Date.UTC(2024,5,21):Date.UTC(2024,0,1)
 const fire={name:'FIREYE',visible:true,color:palette[0],model:'J2',frame:'MOD',h:700,e:0,i:98.19278,raan:100.15130,w:0,m:0,epoch:t,cone:k==='A'?40:60}
 const groups={
  A:[["Mt_St_Helens",46.2,-122.2,2550],["Shishaldin",54.76,-163.97,2860],["Mt_Cleveland",52.82,-169.94,1730],["Fourpeaked",58.77,-153.67,2100],["Kasatochi",52.18,-175.5,310],["South_Sister",44.1,-121.77,3160],["Lassen",40.49,-121.51,3190],["Mt_Hood",45.37,-121.69,3430],["Mt_Baker",48.78,-121.81,3290],["Mt_Rainier",46.85,-121.76,4390],["Mt_Adams",46.21,-121.49,3740],["Glacier_Peak",48.11,-121.11,3210],["Mt_Shasta",41.41,-122.19,4320],["Newberry",43.72,-121.23,2430],["Crater_Lake",42.93,-122.12,2490],["Redoubt",60.49,-152.74,3110],["Augustine",59.36,-153.43,1250],["Katmai",58.28,-154.96,2050],["Okmok",53.43,-168.13,1070],["Mauna_Loa",19.47,-155.6,4170]],
  B:[['AGI_HQ',40.0416,-75.5983,100],['Fairbanks_ASF',64.86,-147.85,300]],
  C:[['Hsinchu_GS',24.7961,120.9967,0]],D:[['Hsinchu_GS',24.7961,120.9967,0]]
 }
 let ab=k==='A'||k==='B'
 m.sites=groups[k].map(([name,lat,lon,alt])=>({name,lat,lon,alt,min:k==='A'?0:5,visible:true}))
 m.sats=[ab?fire:k==='C'?tle('ISS · 課程模擬','1 25544U 98067A   24001.50000000  .00016717  00000-0  10270-3 0  9009','2 25544  51.6416  21.0000 0007000  90.0000 270.0000 15.50000000    04',palette[0]):{...fire,name:'Sunlight',model:'TwoBody',frame:'J2000',h:600,i:97.79,raan:115.58}]
 return {...m,start:t,time:t,hours:ab?168:k==='C'?24:6,title:'STK 驗證 '+k,preciseLight:k==='D',accessOptions:{ids:m.sites.map((_,i)=>i),useCone:ab,multi:ab}}
}

function migrate9(m){
 if(m.schemaVersion==null||m.schemaVersion===8)m.schemaVersion=9
 if(m.schemaVersion!==9)throw Error('任務格式版本不支援')
 return m
}
