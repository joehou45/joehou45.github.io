'use strict'
const targets6=[['台灣中部',23.7,120.96],['桃園',24.99,121.31],['嘉義',23.48,120.45],['朴子',23.46,120.24]]
function lens6(p){
 let sx=p.sw/(2*p.f),sy=p.sh/(2*p.f)
 return {sx,sy,mb:p.nx*p.ny*p.bits/(8e6*p.ratio)}
}
function ray6(r,d){
 let u=unit(d),b=-dot(r,u),det=b*b-dot(r,r)+R*R
 return b>0&&det>=0?b-sqrt(det):null
}
function shots6(m,p,g){
 let s=m.sats[m.si],cfg=labCfg(3,m),{sx,sy}=lens6(p),shots=[]
 for(let win of passes(s,{...g,min:5},m.time,m.time+p.days*DAY)){
  let best
  for(let t=win.rise;t<=win.set;t+=2000){
   let a=attitude(s,p.auto?g:m.sites[m.gi],t,p.auto?{...cfg,mode:2,yaw:0,pitch:0,roll:0}:cfg,m.start)
   let target=ground(g,t),d=add3(target,a.r,-1),u=unit(d),[x,y,z]=a.axes
   let tilt=acos(clamp(dot(u,a.earth),-1,1))/D,elev=asin(dot(unit(target),a.sun))/D
   if(tilt>p.max||elev<p.sun||dot(u,z)<=0||Math.abs(dot(u,x))>sx*dot(u,z)||Math.abs(dot(u,y))>sy*dot(u,z))continue
   let scale=hypot(...d)*2000*sx/p.nx,score=elev-tilt*2
   if(!best||best.score<score)best={t,a,score,tilt,elev,scale}
  }
  if(best)shots.push(best)
 }
 return shots
}
function storage6(shots,slots,p){
 let {mb}=lens6(p),queue=[],last=-Infinity,used=0,sent=0,peak=0,dropped=0
 let events=shots.map(shot=>({t:shot.t,shot}))
 for(let slot of slots)events.push({t:slot.start,rate:slot.mb/(slot.end-slot.start)},{t:slot.end,rate:0})
 let rate=0
 for(let e of events.sort((x,y)=>x.t-y.t)){
  let cursor=last
  while(rate>0&&queue.length&&cursor<e.t){
   let head=queue[0],amount=Math.min(head.left,(e.t-cursor)*rate)
   head.left-=amount;used-=amount;sent+=amount;cursor+=amount/rate
   if(head.left<1e-8){head.done=cursor;queue.shift()}else break
  }
  last=e.t
  if(e.shot){
   if(used+mb>p.gb*1000){e.shot.drop=true;dropped++}
   else {queue.push(e.shot);e.shot.left=mb;used+=mb;peak=Math.max(peak,used)}
  }else rate=e.rate
 }
 return {used,sent,peak,dropped}
}
function cone6(c,a,p){
 let g=c.getContext('2d'),{sx,sy}=lens6(p),[x,y,z]=a.axes
 g.clearRect(0,0,c.width,c.height)
 let project=d=>[160+100*(d[0]-.55*d[1]),95+75*(d[2]+.34*d[1])]
 let pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>project(unit(add3(add3(z,x,i*sx),y,j*sy))))
 g.strokeStyle='#6de8db';g.fillStyle='#4ce6ce30'
 for(let i=0;i<4;i++){g.beginPath();g.moveTo(160,95);g.lineTo(...pts[i]);g.lineTo(...pts[(i+1)%4]);g.closePath();g.fill();g.stroke()}
 g.fillStyle='#f6c377';g.fillRect(154,89,12,12);g.fillStyle='#aaccdf';g.fillText('ECI · FOV',12,18)
}
async function heat6(c,m,p,g,active){
 let ctx=c.getContext('2d'),grid=[]
 for(let j=0;j<5;j++){
  if(!active())return
  for(let i=0;i<7;i++){
   let q={...g,lat:clamp(g.lat+(2-j)*.5,-89.99,89.99),lon:wrap(g.lon+(i-3)*.5)},times=shots6(m,p,q).map(x=>x.t)
   let gap=times.length>1?(times.at(-1)-times[0])/H/(times.length-1):null
   let x=i*90,y=j*37
   ctx.fillStyle=gap?'hsl(174 66% '+(15+25*(1-gap/(24*p.days)))+'%)':times.length?'#41426e':'#18273a';ctx.fillRect(x,y,88,35)
   ctx.font='15px monospace';ctx.fillStyle='#fff';ctx.fillText(gap?fixed(gap,1)+'h':times.length?'1 次':'—',x+13,y+23)
   grid.push([q.lat,q.lon,times.length,gap])
  }
  await new Promise(r=>setTimeout(r,0))
 }
 return grid
}
registerLab(6,'攝影',{target:['觀測中心',1,[...targets6.map(x=>x[0]),'自訂']],lat:['自訂緯度 °',24.96,-89,89],lon:['自訂經度 °',121.22,-180,180],auto:['攝影姿態',1,['沿用 V3','自動指向目標']],max:['最大離軸 °',45,0,85],sun:['最低太陽仰角 °',5,-90,90],days:['預測日數',3,1,7],sw:['感測器寬 mm',6.3,.1,100],sh:['高 mm',4.7,.1,100],f:['焦距 mm',25,1,5000],nx:['水平 px',4056,1,50000],ny:['垂直 px',3040,1,50000],bits:['bits / px',12,1,48],ratio:['壓縮比',4,1,200],gb:['儲存 GB',1,.001,1000]},async(root,p,stop,active)=>{
 let [,lat,lon]=targets6[p.target]||['',p.lat,p.lon],g={lat,lon,alt:0},shots=shots6(mission,p,g)
 let {slots}=schedule5(mission,labCfg(5),mission.time,mission.time+p.days*DAY)
 let {sent,peak,dropped,used}=storage6(shots,slots,p),{sx,sy,mb}=lens6(p)
 let best=shots.reduce((a,b)=>!a||b.score>a.score?b:a,null)
 root.innerHTML='<div class="labBar"><button id="live6">播放機載視角</button><b id="time6"></b></div><div style="display:grid;grid-template-columns:2fr 1fr;gap:8px;align-items:center">'+labCanvas('image6',420,clamp(Math.round(420*sy/sx),80,500))+labCanvas('cone6',320,190)+'</div><p id="gsd6"></p><p>靜態地球貼圖模擬。GSD 為中心斜距的像素尺度，未校正地表傾斜。每次通過拍一張，依日照仰角減兩倍離軸角排序，點列預覽。</p>'+stats([['單張 MB',fixed(mb)],['最高用量 MB',fixed(peak)],['回傳 MB',fixed(sent)],['待傳 MB',fixed(used)],['溢出捨棄',dropped],['推薦 UTC',best?stamp(best.t):'無符合時段']])+table(['拍攝 UTC','離軸 °','日照 °','m/px','V5 傳完 UTC'],shots.map(x=>[stamp(x.t),fixed(x.tilt),fixed(x.elev),fixed(x.scale),x.drop?'捨棄':x.done?stamp(x.done):'待傳']),'shot6',best?shots.indexOf(best):-1)+'<p>平均重訪間隔 · 中心 '+lat+'°, '+lon+'°　北朝上，每格 0.5°，亮綠較短，— 無拍攝</p>'+labCanvas('heat6',630,185)+'<button class="secondary" id="save6" disabled>重訪 CSV</button>'
 function draw(a){
  cameraEarth($('image6'),a,sx,sy);cone6($('cone6'),a,p)
  let r=ray6(a.r,a.axes[2])
  $('time6').textContent=stamp(a.t)+' UTC'
  $('gsd6').textContent='視場 '+fixed(2*Math.atan(sx)/D)+'° × '+fixed(2*Math.atan(sy)/D)+'°　'+(r?fixed(r*2000*sx/p.nx)+' × '+fixed(r*2000*sy/p.ny)+' m/px':'光軸未穿過地球')
 }
 let t=mission.time,timer,button=$('live6')
 function pause(){clearInterval(timer);timer=null;button.textContent='播放機載視角'}
 stop(()=>{pause();delete actions.shot6})
 function current(){draw(attitude(sat(),site(),t,labCfg(3),mission.start))}
 button.onclick=()=>{if(timer)return pause();button.textContent='暫停';timer=setInterval(()=>{t+=1000;try{current()}catch(e){pause();error(e.message)}},160)}
 actions.shot6=i=>{pause();t=shots[i].t;draw(shots[i].a);root.querySelectorAll('tbody tr').forEach((r,j)=>r.classList.toggle('chosen',j===+i))}
 if(best)draw(best.a);else current()
 let grid=await heat6($('heat6'),mission,p,g,active)
 if(active()){$('save6').disabled=false;$('save6').onclick=()=>csv('revisit',[['lat','lon','captures','mean_hours'],...grid])}
})
