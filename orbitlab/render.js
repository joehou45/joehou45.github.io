const $=id=>document.getElementById(id)
const globe=$('planet'),sky=$('stars'),screenCanvas=$('scene'),ctx=screenCanvas.getContext('2d')
const cam={lon:118,lat:19,zoom:1,flat:false},home=()=>Object.assign(cam,{lon:118,lat:19,zoom:1})
const inWorld=()=>typeof world!=="undefined"&&world.on
let W,Ht,px,radius,cx,cy,mapW,pick=[],texture=null,lastPlanet='',drag=null,dirty=true
const texSrc=['earth.jpg','night.jpg','cloud.png']
const texImg=texSrc.map(url=>{let img=new Image;img.src=url;return img})
Promise.all(texImg.map(i=>i.decode())).then(()=>{
 let c=document.createElement('canvas');c.width=2048;c.height=1024
 let g=c.getContext('2d',{willReadFrequently:true})
 texture=texImg.map(img=>{g.clearRect(0,0,2048,1024);g.drawImage(img,0,0,2048,1024);return g.getImageData(0,0,2048,1024).data})
 dirty=true
}).catch(()=>{ $('toast').textContent='無法載入地球材質，請開啟單檔版或從網站執行' })
function resizeScene(){
 W=screenCanvas.clientWidth;Ht=screenCanvas.clientHeight;px=Math.min(2,window.devicePixelRatio||1)
 for(let c of [sky,globe,screenCanvas]){c.width=W*px;c.height=Ht*px;c.getContext('2d').setTransform(px,0,0,px,0,0)}
 let g=sky.getContext('2d'),seed=88,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 let bg=g.createRadialGradient(.44*W,Ht*.49,0,.43*W,Ht*.47,Math.max(W,Ht)*.72)
 bg.addColorStop(0,'#0a1a33');bg.addColorStop(.62,'#050c19');bg.addColorStop(1,'#02050d');g.fillStyle=bg;g.fillRect(0,0,W,Ht)
 for(let j=0;j<W*Ht/395;j++){
  let x=rand()*W,y=rand()*Ht,a=rand(),sz=.23+rand()**6*.88
  g.fillStyle='rgba(190,215,255,'+(.13+a*.68)+')';g.beginPath();g.arc(x,y,sz,0,2*PI);g.fill()
  if(sz>1&&a>.78){g.fillStyle='#8abaff35';g.fillRect(x-2.7,y-.36,5.4,.72);g.fillRect(x-.36,y-2.7,.72,5.4)}
 }
 dirty=true;lastPlanet=''
}
function geometry(){
 let small=innerWidth<=735,card=$('inspect').offsetWidth&&W>610?$('inspect').offsetWidth+10:0
 cx=(W-card*.86)/2;cy=small&&!inWorld()&&!document.body.classList.contains('hideInfo')&&!document.body.classList.contains('full')?Ht*.438:Ht*.508
 radius=Math.min((W-card*.8)*(small?.35:.345),Ht*(small?.319:.392))*cam.zoom
 mapW=Math.min(W-card-24,Ht*1.8)*cam.zoom
 if(cam.flat)cx=(W-card)/2
}
function project(lon,lat,k=1){
 if(cam.flat)return {x:cx+wrap(lon-cam.lon)*mapW/360,y:cy-lat*mapW/360,ok:true}
 let l=(lon-cam.lon)*D,b=lat*D,f=cam.lat*D,x=k*cos(b)*sin(l),y=k*(sin(b)*cos(f)-cos(b)*cos(l)*sin(f)),z=k*(sin(b)*sin(f)+cos(b)*cos(l)*cos(f))
 return {x:cx+x*radius,y:cy-y*radius,ok:z>=-.001||x*x+y*y>1}
}
const raster=document.createElement('canvas')
function earth(){
 let light=mission.layers.light,solar=sun(inWorld()?Date.now():mission.time),key=[cx,cy,radius,cam.lon,cam.lat,cam.flat,texture?1:0,light,light?Math.floor((inWorld()?Date.now():mission.time)/90000):0,!!drag].join()
 if(lastPlanet===key)return
 lastPlanet=key
 const g=globe.getContext('2d');g.clearRect(0,0,W,Ht)
 let size=cam.flat?mapW:radius*2,dim=Math.min(drag?390:1450,Math.ceil(size*px)),hh=cam.flat?Math.round(dim/2):dim
 if(dim<1||hh<1)return
 if(!cam.flat){
  let glow=g.createRadialGradient(cx,cy,radius*.98,cx,cy,radius*1.22)
  for(let [p,c] of [[0,'#93ddff'],[.085,'#499cffaf'],[.17,'#1575f34a'],[.43,'#1659be1e'],[1,'#103a7700']])glow.addColorStop(p,c)
  g.fillStyle=glow;g.fillRect(cx-radius*1.24,cy-radius*1.24,radius*2.48,radius*2.48)
 }
 if(!texture)return
 raster.width=dim;raster.height=hh
 let rg=raster.getContext('2d'),im=rg.createImageData(dim,hh),arr=im.data,[day,night,cloud]=texture
 let b=cam.lat*D,sb=sin(b),cb=cos(b),l=(solar.lon-cam.lon)*D,sy=sin(solar.lat*D),sx=cos(solar.lat*D)*sin(l),sz=cos(solar.lat*D)*cos(l)
 for(let j=0,off=0;j<hh;j++){
  let y=1-2*(j+.5)/hh
  for(let i=0;i<dim;i++,off+=4){
   let x=2*(i+.5)/dim,z=1,lat,lon,inc
   x-=1
   if(cam.flat){lat=y*PI/2;lon=x*PI;inc=sin(lat)*sy+cos(lat)*cos(lon-l)*cos(solar.lat*D)}
   else{
    z=1-x*x-y*y;if(z<=0)continue
    z=sqrt(z);let ny=cb*y+sb*z,nz=cb*z-sb*y
    lat=asin(clamp(ny,-1,1));lon=atan2(x,nz);inc=ny*sy+nz*sz+x*sx
   }
   let a=(((Math.floor((cam.lon/360+.5+lon/(2*PI))*2048)&2047)+Math.min(1023,Math.floor((.5-lat/PI)*1024))*2048))*4
   let sunlit=light?clamp((inc+.22)*2.65,0,1):1
   let lit=sunlit*(.54+.6*sqrt(Math.max(0,light?inc:.75))),cl=cloud[a+3]/255*.69,shore=day[a+2]>day[a+1]*1.17,air=(1-z)**3,edge=(1-z)**12
   let shadow=(1-sunlit)*.95, haze=air*(.6+.45*sunlit)
   arr[off]=(day[a]*(shore?.58:.91)*(1-cl)+230*cl)*lit+night[a]*shadow*1.35+47*haze+108*edge+2
   arr[off+1]=((day[a+1]*1.05+(shore?9:1))*(1-cl)+244*cl)*lit+night[a+1]*shadow*1.08+116*haze+100*edge+4
   arr[off+2]=((day[a+2]*(shore?1.53:1.08)+(shore?28:12))*(1-cl)+263*cl)*lit+night[a+2]*shadow*.88+208*haze+90*edge+11
   arr[off+3]=255
  }
 }
 rg.putImageData(im,0,0)
 g.drawImage(raster,cx-size/2,cy-size*(cam.flat?.25:.5),size,cam.flat?size/2:size)
 if(!cam.flat){g.strokeStyle='#aadaffb0';g.lineWidth=1;g.beginPath();g.arc(cx,cy,radius,0,PI*2);g.stroke()}
}
function path(pts,color,width,dashed=false,glow=false){
 ctx.save();ctx.beginPath();let prev
 for(let p of pts){if(!p.ok){prev=null;continue}
 if(!prev||cam.flat&&Math.abs(p.x-prev.x)>mapW*.5)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y)
 prev=p}
 ctx.lineWidth=width;ctx.strokeStyle=color;if(dashed)ctx.setLineDash([5,5])
 if(glow){ctx.shadowColor=color;ctx.shadowBlur=5}
 ctx.stroke();ctx.restore()
}
function sample(n,fn){return Array.from({length:n+1},(_,j)=>fn(j/n))}
function contour(q,angle,color){
 let lat=q.lat*D,lon=q.lon*D
 let pts=sample(120,f=>{let b=f*PI*2,y=asin(sin(lat)*cos(angle)+cos(lat)*sin(angle)*cos(b)),x=lon+atan2(sin(b)*sin(angle)*cos(lat),cos(angle)-sin(lat)*sin(y));return project(x/D,y/D)})
 path(pts,color+'c8',1.3)
 if(pts.every(p=>p.ok)&&(!cam.flat||pts.every((p,i)=>!i||Math.abs(p.x-pts[i-1].x)<mapW/2))){
 ctx.beginPath();for(let p of pts)ctx.lineTo(p.x,p.y);ctx.fillStyle=color+'25';ctx.fill()}
}
const trackCache=new WeakMap()
function curve(s,t,track,actual=false){
 let row=trackCache.get(s)||{},key=track?'track':'orb',cache=row[key]
 if(!cache||Math.abs(cache.time-t)>(track?25000:120000)){
  let p=period(s),pts=sample(320,f=>{
   let ts=t+p*(f-.5),a=inertial(s,ts).position
   if(track){let q=satellite.eciToGeodetic(a,gmst(ts));return [q.longitude/D,q.latitude/D,1]}
   return [atan2(a.y,a.x)/D,asin(a.z/norm(a))/D,norm(a)/R]
  })
  cache=row[key]={time:t,pts};trackCache.set(s,row)
 }
 let angle=track?0:gmst(t)/D
 return cache.pts.map(([lon,lat,k])=>project(lon-angle,lat,1+(k-1)*(!actual&&mission.layers.scale?4:1)))
}
let boxes=[]
function marker(p,obj,kind,i,active){
 if(!p.ok)return
 let sat=kind==='sat',c=sat?obj.color:'#e8f1ff',x=p.x,y=p.y
 let r=sat?(active?14:11):5
 ctx.save();ctx.translate(x,y);ctx.strokeStyle=c;ctx.fillStyle='#081321';ctx.lineWidth=1.6
 ctx.beginPath();ctx.arc(0,0,r,0,PI*2);ctx.shadowColor=c;ctx.shadowBlur=sat?12:5;ctx.fill();ctx.stroke();ctx.shadowBlur=0
 if(sat){
  if(active){ctx.beginPath();ctx.arc(0,0,r+5,0,2*PI);ctx.strokeStyle=c+'66';ctx.lineWidth=1;ctx.stroke()}
  ctx.rotate(-.66);ctx.scale(r/12,r/12);ctx.fillStyle=c;ctx.fillRect(-2.6,-4,5.2,8);ctx.fillRect(-9,-3,5,6);ctx.fillRect(4,-3,5,6);ctx.fillRect(-5,-.8,10,1.6);ctx.fillRect(-1,4,2,2);ctx.restore()
 }else{ctx.fillStyle=active?'#43f8cc':'white';ctx.beginPath();ctx.arc(0,0,2.4,0,2*PI);ctx.fill();ctx.restore()}
 pick.push({x:x-r-4,y:y-r-4,w:2*r+8,h:2*r+8,kind,i})
 if(!mission.layers.labels)return
 ctx.save();ctx.font=(sat?'600 ':'500 ')+(innerWidth<736?11:13)+'px -apple-system,Arial,sans-serif'
 let txt=obj.name.length>21?obj.name.slice(0,20)+'…':obj.name,w=ctx.measureText(txt).width+16,h=sat?25:22
 let right=x+r+7,left=x-r-7-w,up=y-h-9,down=y+9
 let limit=W-($('inspect').offsetWidth&&innerWidth>735?$('inspect').offsetWidth+25:2)
 let opts=[[right,y-h/2],[left,y-h/2],[x-w/2,up-r],[x-w/2,down+r],[right,up],[left,down]]
 if(!sat&&i===0)opts.unshift([left,y-h/2])
 let [u,v]=opts.find(([u,v])=>u>1&&u+w<limit&&v>0&&v+h<Ht&&!boxes.some(b=>u<b.x+b.w+2&&u+w>b.x-2&&v<b.y+b.h+2&&v+h>b.y-2))||opts[0]
 ctx.fillStyle='#06101ee0';ctx.strokeStyle=sat?c+'85':'#c5d9f235';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(u,v,w,h,5);ctx.fill();ctx.stroke()
 ctx.fillStyle=c;ctx.textBaseline='middle';ctx.fillText(txt,u+8,v+h/2+1);ctx.restore()
 let box={x:u,y:v,w,h,kind,i};boxes.push(box);pick.push(box)
}
function render(){
 geometry();earth();ctx.clearRect(0,0,W,Ht);pick=[];boxes=[]
 if(inWorld()){drawWorld();dirty=false;return}
 let {time:t,layers:L}=mission,items=[]
 if(L.grid){
 for(let a=-75;a<=75;a+=15)path(sample(180,f=>project(f*360-180,a)),'#b6dafa50',.75)
 for(let a=-180;a<180;a+=15)path(sample(90,f=>project(a,f*180-90)),'#b6dafa50',.75)
 }
 mission.sats.forEach((s,i)=>{
 if(!s.visible)return
 let q=state(s,t),active=i===mission.si
 if(L.orbit&&!cam.flat)path(curve(s,t,false),s.color+(active?'ff':'dc'),active?1.9:1.45,false,active)
 if(L.track||cam.flat&&L.orbit)path(curve(s,t,true),s.color+'de',1.5,!cam.flat)
 if(L.foot)contour(q,footprint(q.alt,s.cone),s.color)
 let k=norm(q.p),p=project(atan2(q.p.y,q.p.x)/D,cam.flat?q.lat:asin(q.p.z/k)/D,1+(k/R-1)*(L.scale?4:1))
 if(active&&mission.sites[mission.gi].visible&&look(s,mission.sites[mission.gi],t).el>=mission.sites[mission.gi].min){
 let g=mission.sites[mission.gi];path([p,project(g.lon,g.lat)],'#f8faff',1.4,true)}
 items.push([p,s,'sat',i,active])
 })
 for(let a of items)marker(...a)
 mission.sites.forEach((g,i)=>{if(g.visible)marker(project(g.lon,g.lat),g,'site',i,i===mission.gi)})
 dirty=false
}
function zoom(v){cam.zoom=clamp(cam.zoom*v,.105,5);dirty=true}
function hit(e){let r=screenCanvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;if(inWorld()){
 let best,min=100
 for(let p of pick){let d=(p.x+5-x)**2+(p.y+5-y)**2;if(d<min){min=d;best=p}}
 return best
 }return pick.find(p=>x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=p.y+p.h)}
const touches=new Map()
screenCanvas.onpointerdown=e=>{screenCanvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e);drag={x:e.clientX,y:e.clientY,lon:cam.lon,lat:cam.lat,p:hit(e),moved:false}}
screenCanvas.onpointermove=e=>{
 if(!drag){screenCanvas.style.cursor=hit(e)?'pointer':'grab';return}
 touches.set(e.pointerId,e)
 if(touches.size===2){let [a,b]=[...touches.values()],d=hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(drag.dist)zoom(d/drag.dist);drag.dist=d;drag.moved=true;return}
 let x=e.clientX-drag.x,y=e.clientY-drag.y;if(hypot(x,y)>3)drag.moved=true
 if(drag.moved&&!drag.dist){cam.lon=wrap(drag.lon-x*(cam.flat?360/mapW:62/radius));if(!cam.flat)cam.lat=clamp(drag.lat+y*62/radius,-89.9,89.9);dirty=true}
}
screenCanvas.onpointerup=screenCanvas.onpointercancel=e=>{touches.delete(e.pointerId);if(drag&&!drag.moved&&drag.p){if(drag.p.kind==="world")selectWorld(drag.p.i);else selectObject(drag.p.kind,drag.p.i,false)};drag=null;dirty=true}
screenCanvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015))};screenCanvas.ondblclick=()=>zoom(1.3)

