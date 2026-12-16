'use strict'
const design29={
 target:['目標',0,['FIREYE 20 座火山','自訂單點','目前任務目標（站台除外）']],lat:['單點緯度',23.5,-90,90],lon:['單點經度',120.95,-180,180],
 station:['接收站',0,['FIREYE 兩站','目前選取站']],size:['尺寸',2,['1U','3U','6U']],date:['起算日',0,['2024 夏至','目前任務起點']],days:['分析天數',30,7,60],
 low:['最低 km',600,400,800],high:['最高 km',750,400,800],stride:['高度間距 km',50,5,200],
 first:['降交地方時 起',10,0,23.99],last:['降交地方時 迄',12,0,23.99],stepHour:['地方時間距 h',2,.25,12],
 incl:['軌道',0,['SSO 與固定傾角','僅 SSO','僅固定傾角']],fixedI:['固定傾角 °',56,1,179],
 off:['最大離軸 °',48,1,60],sunMin:['最低太陽仰角 °',10,0,85],gap:['重訪上限 h',72,1,720],deadline:['交付上限 h',12,.1,168],
 gsd:['解析度上限 m',30,.1,500],pixel:['像素 μm',3.45,.1,50],focus:['焦距 mm',85,1,5000],shot:['單次拍攝秒數',10,.1,120]}
function unit29(lat,lon){return [cos(lat*D)*cos(lon*D),cos(lat*D)*sin(lon*D),sin(lat*D)]}
function orbit29(h,lt,start,sso,p){
 let n=sqrt(MU/(R+h)**3),c=-2*PI/(365.2422*86400*1.5*.00108262668*n*(R/(R+h))**2)
 let i=sso?acos(c)/D:p.fixedI,raan=(sun(start).lon+gmst(start)/D+lt*15+360)%360
 return {...fire9().sats[0],name:(sso?'SSO':i+'°')+' · '+h+' km · '+lt+' h',h,i,raan,epoch:start,cone:p.off,size:['1U','3U','6U'][p.size]}
}
// Locate closest approaches with a local quadratic fit of the geocentric dot product.
function survey29(s,targets,stations,p,cfg){
 let end=p.days*86400,dt=45,cut=cos(footprint(s.h,p.off)),n=sqrt(MU/(R+s.h)**3)
 let points=targets.concat(stations).map((g,i)=>{
  let e=g.min*D,angle=Math.min(footprint(s.h,cfg.dcone),acos(R*cos(e)/(R+s.h))-e)
  return {v:unit29(g.lat,g.lon),rx:i>=targets.length,threshold:i>=targets.length?cos(angle):cut,prev:-2,last:-2,times:[],all:0}
 })
 let shots=[],windows=[],watt=0,count=0,area=[.01,.03,.12][p.size]
 for(let t=-dt;t<=end+86400+dt;t+=dt){
  let time=s.epoch+t*1000,x=ecf(s,time),r=norm(x),u=[x.x/r,x.y/r,x.z/r]
  if(t>=0&&t<end&&t%180===0){
   let a=sun(time)
   watt+=1361*area*cfg.cell/100*cfg.mppt/100*Math.max(0,dot(u,unit29(a.lat,a.lon)));count++
  }
  for(let q of points){
   let a=q.prev,b=q.last,c=dot(u,q.v)
   q.prev=b;q.last=c
   if(a===-2||b<a||b<=c||b<q.threshold-.002)continue
   let k=2*b-a-c,d=(c-a)/(2*k),peak=b+.5*k*d*d,sec=t-dt+d*dt
   if(peak<q.threshold||sec<0)continue
   if(q.rx){
    let half=dt*sqrt(2*(peak-q.threshold)/k)
    windows.push([Math.max(0,sec-half),sec+half])
   }else if(sec<end){
    q.all++
    let a=sun(s.epoch+1000*sec)
    if(dot(q.v,unit29(a.lat,a.lon))<sin(p.sunMin*D))continue
    q.times.push(sec);shots.push(sec)
   }
  }
 }
 let gaps=points.slice(0,targets.length).map(q=>{
  let times=[0,...q.times,end]
  return Math.max(...times.slice(1).map((t,i)=>t-times[i]))/3600
 })
 shots.sort((a,b)=>a-b)
 let fifo=fifo31(),rate=cfg.rate*cfg.eff/100,idx=0
 for(let t of shots)fifo.add(t*1000,cfg.img*p.shot)
 for(let [a,b] of unionIntervals(windows)){
  let cursor=a
  while(idx<shots.length&&cursor<b){
   let rec=fifo.records[idx]
   cursor=Math.max(cursor,shots[idx]+p.shot)
   if(cursor>=b)break
   let take=Math.min(rec.left,(b-cursor)*rate)
   fifo.send(cursor*1000,take,rate);cursor+=take/rate
   if(rec.done!=null)idx++
   else break
  }
 }
 let summary=stats31(fifo.records,p.deadline,(end+86400)*1000),delay=summary.complete?summary.max:Infinity
 let gap=Math.max(...gaps)
 return {gap,worst:targets[gaps.indexOf(gap)].name,delay:shots.length?delay:Infinity,watts:watt/count,shots:shots.length,miss:points.slice(0,targets.length).filter(q=>q.times.length<2).length}
}
function build29(m,r,a,p){
 let next={...m,title:'任務設計 · '+a.s.name,start:r.start,time:r.start,hours:168,sats:[a.s],si:0,sites:[...r.targets,...r.stations],targetCount:r.targets.length,gi:r.targets.length,accessOptions:{ids:[r.targets.length]},lab:{...m.lab,9:{...labCfg(9,m),profile:1,icone:p.off,deadline:p.deadline,area:[100,300,1200][p.size]},11:{...labCfg(11,m),profile:1}}}
 return next
}
jobs9[29]=(m,p,progress=()=>{})=>{
 if(p.low>p.high||p.first>p.last)throw Error('請檢查掃描範圍')
 let start=p.date?m.start:Date.UTC(2024,5,21),fire=fire9(),cfg=labCfg(9,m)
 let targets=p.target===0?fire.sites.slice(0,20):p.target===1?[{name:'自訂目標',lat:p.lat,lon:p.lon,alt:0,min:0,visible:true}]:m.sites.filter((_,i)=>m.targetCount?i<m.targetCount:i!==m.gi)
 let stations=p.station?[m.sites[m.gi]]:fire.sites.slice(20)
 if(!targets.length||targets.length+stations.length>60)throw Error('請檢查目標與接收站數量，合計最多 60')
 let list=[],cases=[]
 for(let h=p.low;h<=p.high;h+=p.stride)for(let lt=p.first;lt<=p.last;lt+=p.stepHour)for(let sso of [true,false]){
  if(p.incl===(sso?2:1))continue
  cases.push({h,lt,sso})
 }
 if(cases.length>400)throw Error('超過 400 組，請縮小掃描範圍')
 for(let [i,{h,lt,sso}] of cases.entries()){
  let s=orbit29(h,lt,start,sso,p),v=survey29(s,targets,stations,p,cfg),gsd=h*p.pixel/p.focus
  let why=[]
  if(v.miss||v.gap>p.gap)why.push('白天重訪')
  if(gsd>p.gsd)why.push('GSD')
  if(v.delay>p.deadline)why.push('延遲')
  let life=jobs9[13](demo(),{...labCfg(13,demo()),alt:h,kg:[1.33,4,8][p.size],area:[.01,.025,.035][p.size]}).life[1]
  let repeat=targets.map(g=>repeat30(h,s.i,p.off,g.lat)).sort((a,b)=>Number(b.warn)-Number(a.warn)||b.spacing-a.spacing)[0]
  list.push({...v,repeat,s,h,lt,sso,gsd,life,ok:!why.length,reason:why.join('、')||'符合'})
  progress((i+1)/cases.length)
 }
 list.sort((a,b)=>Number(b.ok)-Number(a.ok)||a.gap-b.gap||a.gsd-b.gsd)
 return {targets,stations,start,list}
}
views9[29]=(root,r,p)=>{
 let head=['結論','共振 P/Q','軌道','降交 h','km','最長 h','最差目標','GSD m','延遲 h','發電 W','壽命 yr','日照拍攝']
 let rows=r.list.map(x=>[x.reason,(x.repeat.warn?"⚠ ":"")+x.repeat.p+"/"+x.repeat.q,x.sso?'SSO':fixed(x.s.i,1)+'°',x.lt,x.h,fixed(x.gap,1),x.worst,fixed(x.gsd,2),isFinite(x.delay)?fixed(x.delay,2):'未送完',fixed(x.watts),fixed(x.life,1),x.shots])
 root.innerHTML=stats([['符合 / 掃描',r.list.filter(x=>x.ok).length+' / '+rows.length],['目標',r.targets.length],['接收站',r.stations.length]])+
 '<p>'+iso(r.start)+' · '+p.days+' 天。重訪含首尾空窗，每點至少兩次。近似球形地球，星下點 GSD、天頂板、V13 中等活動壽命。交付延伸觀察 24 h。</p><p>選擇符合條件的軌道會建立七天任務，請先儲存舊任務。</p>'+
 select('pick29',r.list.map((x,i)=>[i,x.s.name+' · '+x.reason]),0)+' <button class="primary" id="make29">建立任務</button> <button id="budget29">建立並檢查四大預算</button> <button id="export29">下載掃描 CSV</button>'+table(head,rows)
 let pick=$('pick29'),make=$('make29')
 pick.onchange=()=>$('budget29').disabled=make.disabled=!r.list[+pick.value].ok;pick.onchange()
 make.onclick=()=>applyMission(build29(mission,r,r.list[+pick.value],p),'sat')
 $('budget29').onclick=()=>{
  let next=build29(mission,r,r.list[+pick.value],p)
  next.lab[32]={...labCfg(32,mission),profile:1}
  applyMission(next,'sat')
  modal.addEventListener('close',()=>labPage(32),{once:true})
 }
 $('export29').onclick=()=>csv('design', [head,...rows])
}
registerLab(29,'任務設計',design29,(...a)=>runPanel9(29,...a))
