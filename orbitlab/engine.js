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
 return {title:'低軌衛星任務',time:epoch,start:epoch-2*H,hours:12,si:0,gi:0,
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
 return {position:rot(a*(cos(E)-e),a*sqrt(1-e*e)*sin(E)),velocity:rot(-f*sin(E),f*sqrt(1-e*e)*cos(E))}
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
function passes(s,g,start,end){
 let results=[],elev=t=>look(s,g,t).el,step=Math.min(20000,period(s)/300),a=start,last=elev(a),rise=last>=g.min?a:null,prev=null
 function cross(l,r,up){while(r-l>50){let m=(l+r)/2;if((elev(m)>=g.min)===up)r=m;else l=m}return Math.round((l+r)/2)}
 function finish(set){
  let top=extreme(elev,rise,set),p=look(s,g,top)
  results.push({rise,set,top,sec:(set-rise)/1000,...p});rise=null
 }
 for(let b=Math.min(a+step,end);a<end;b=Math.min(a+step,end)){
  let next=elev(b)
  if(prev!=null&&prev<last&&last>=next&&last<g.min&&last>g.min-5&&rise==null){
   let lo=Math.max(start,a-step),top=extreme(elev,lo,b)
   if(elev(top)>=g.min){rise=cross(lo,top,true);finish(cross(top,b,false))}
  }
  if(next>=g.min&&rise==null)rise=cross(a,b,true)
  if(next<g.min&&rise!=null)finish(cross(a,b,false))
  prev=last;last=next;a=b
 }
 if(rise!=null)finish(end)
 return results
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
function coverage(sats,start,end,deg=5){
 let cells=[],points=[],weight=0,covered=0,steps=Math.ceil((end-start)/60000)
 for(let s of sats)for(let j=0;j<=steps;j++){
  let q=state(s,start+(end-start)*j/steps)
  points.push([sin(q.lat*D),cos(q.lat*D),q.lon*D,cos(footprint(q.alt,s.cone))])
 }
 for(let lat=-90+deg/2;lat<90;lat+=deg){
  let u=sin(lat*D),v=cos(lat*D)
  for(let lon=-180+deg/2;lon<180;lon+=deg){
   let hits=0
   for(let p of points)if(u*p[0]+v*p[1]*cos(lon*D-p[2])>=p[3])hits++
   cells.push({lat,lon,hits});weight+=v;if(hits)covered+=v
  }
 }
 return {cells,ratio:covered/weight,steps:steps+1}
}
function closest(a,b,start,end){
 function dist(t){let p=inertial(a,t).position,q=inertial(b,t).position;return hypot(p.x-q.x,p.y-q.y,p.z-q.z)}
 let best=start,d=dist(start)
 for(let t=start;t<end+15000;t+=15000){let v=dist(Math.min(t,end));if(v<d){best=Math.min(t,end);d=v}}
 let t=extreme(dist,Math.max(start,best-15000),Math.min(end,best+15000),false)
 return {t,d:dist(t)}
}
if(typeof module!=='undefined')module.exports={state,look,passes,link,coverage,period,closest,epoch,demo,tle,footprint,sun,inertial}


// Cylindrical Earth shadow. ECF and the Sun direction share an Earth-fixed frame.
function shadowWindows(s,start,end){
 function isDark(t){
  let p=ecf(s,t),q=sun(t),dot=p.x*cos(q.lat*D)*cos(q.lon*D)+p.y*cos(q.lat*D)*sin(q.lon*D)+p.z*sin(q.lat*D)
  return dot<0&&norm(p)**2-dot**2<R**2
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
