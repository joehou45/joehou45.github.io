function annual11(p,progress=()=>{}){
 let sat=p.sat24,a=R+(sat?.h??700),n=sqrt(MU/a**3),k=1.5*1.08262668e-3*(R/a)**2*n,ci=sat?cos(sat.i*D):-2*PI/(365.2422*86400*k),si=sqrt(1-ci*ci),O=sat?sat.raan*D:undefined,rows=[]
 for(let day=0;day<365;day++){
  let power=0,sunlit=0
  for(let j=0;j<1440;j++){
   let t=86400*day+60*j,d=(sat?(sat.epoch-Date.UTC(2000,0,1,12))/DAY:8765.5)+t/86400,g=(357.528+.9856003*d)*D,l=(280.46+.9856474*d+1.915*sin(g)+.02*sin(2*g))*D,e=(23.439-4e-7*d)*D
   let S=[cos(l),cos(e)*sin(l),sin(e)*sin(l)],r=1.00014-.01671*cos(g)-.00014*cos(2*g)
   O??=atan2(S[1],S[0])+PI
   let o=O-k*ci*t,u=(n+k*(3-4*si*si))*t+(sat?(sat.m+sat.w)*D:0)
   let z=[cos(o)*cos(u)-sin(o)*sin(u)*ci,sin(o)*cos(u)+cos(o)*sin(u)*ci,sin(u)*si]
   let f=lightGeometry(xyz(scale3(z,a)),xyz(S),'sphere').fraction,v=add3(scale3(S,r),z,-a/149597870.7)
   sunlit+=f;power+=1361*p.area/10000*p.cell/100*f*Math.max(0,dot(z,v))/hypot(...v)**3
  }
  rows.push([day+1,power/1440,sunlit/1440]);if(!(day%10))progress(day/365)
 }
 let w=rows.map(x=>x[1]),s=rows.map(x=>x[2]),min=Math.min(...w),mean=w.reduce((a,b)=>a+b)/365,range=[Math.min(...s),Math.max(...s)]
 return {min,mean,range,metrics:[['最低日均 W',min.toFixed(3)],['全年 W',mean.toFixed(3)],['日照比例',range.map(x=>x.toFixed(3)).join('–')]],desc:(sat?new Date(sat.epoch).toISOString().slice(0,10)+' 近圓軌道':'2024')+' 起算 365 天 · 天頂翼理想輸出，60 秒取樣，僅套用面積與效率',series:[w],head:['日','平均 W','日照比例'],rows}
}
function network23(size='1U',override={}){
 let dims={'1U':[1,1,1],'3U':[1,1,3],'6U':[1,2,3],'自訂':[1,1,1]}
 if(!Object.hasOwn(dims,size)||!override||typeof override!=='object'||Array.isArray(override))throw Error('熱模型格式錯誤')
 if(size==='自訂'&&!override.area)throw Error('自訂尺寸請提供 area')
 let [x,y,z]=dims[size],s=[y*z,y*z,x*z,x*z,x*y,x*y],six=v=>Array(6).fill(v)
 let net={area:s.map(v=>v*.01),alpha:six(.65),epsilon:six(.85),cap:s.map(v=>45*v),conduct:six(.2),core:240*x*y*z,albedo:.045,ir:237}
 for(let k of Object.keys(override)){
  if(!Object.hasOwn(net,k))throw Error('未知熱參數 '+k)
  net[k]=override[k]
 }
 for(let [k,[a,b]] of Object.entries({area:[.0001,1],alpha:[0,1],epsilon:[0,1],cap:[5,1e6],conduct:[0,10],core:[10,1e7],albedo:[0,1],ir:[0,500]})){
  let v=net[k],list=['core','albedo','ir'].includes(k)?[v]:v
  if(!Array.isArray(list)||list.length!==(list===v?6:1)||list.some(t=>!Number.isFinite(t)||t<a||t>b))throw Error('熱參數超出範圍 '+k)
 }
 return net
}
const base23=network23()
function heat11(T,b,light,q,dt,net=base23){
 let core=q,h=Math.ceil(dt/4)
 for(let j=0;j<h;j++){
  core=q
  for(let i=0;i<6;i++){
   let cond=net.conduct[i]*(T[6]-T[i]),flux=net.area[i]*net.alpha[i]*1361*light*(Math.max(0,b[i>>1]*(i%2?-1:1))+net.albedo)
   core-=cond
   T[i]+=(flux+net.area[i]*net.epsilon[i]*(net.ir*.3-5.670374419e-8*((273.15+T[i])**4-2.7**4))+cond)*dt/h/net.cap[i]
  }
  T[6]+=core*dt/h/net.core
  if(T.some(t=>!Number.isFinite(t)||t< -273.15||t>2000))throw Error("熱解發散，請檢查參數或縮短步長")
 }
}
function thermal11(p){
 if(p.warm===1)return course11(p)
 let n=sqrt(MU/(R+(p.altitude??600))**3),period=2*PI/n,beta=p.beta*D
 let f=1-acos(clamp(sqrt(1-(R/(R+(p.altitude??600)))**2)/cos(beta),0,1))/PI
 let T=Array(7).fill(10),last,delta,rows,cycles=0
 do{
  let low=T.slice(),high=T.slice()
  rows=[[0,...T]];cycles++
  for(let t=0;t<period;t++){
   let dt=Math.min(1,period-t)
   heat11(T,[cos(beta)*cos(n*t),-cos(beta)*sin(n*t),sin(beta)],+(t<period*f),p.internal,dt,p.network)
   for(let i=0;i<7;i++){low[i]=Math.min(low[i],T[i]);high[i]=Math.max(high[i],T[i])}
   if((t+1)%10===0||t+dt>=period)rows.push([t+dt,...T])
  }
  let limits=low.concat(high)
  delta=last?Math.max(...limits.map((x,i)=>Math.abs(last[i]-x))):Infinity
  last=limits
 }while(delta>=.05&&cycles<50)
 let min=last[6],max=last[13],converged=delta<.05
 return {min,max,cycles,converged,delta,initial:rows[0].slice(1),metrics:[['電池最低 °C',min.toFixed(2)],['最高 °C',max.toFixed(2)],['圈數',cycles]],desc:(converged?'穩態':'未收斂，僅列最後一圈')+' · 七節點相鄰兩圈極值最大差 '+delta.toFixed(4)+' °C。',head:['秒','+X','−X','+Y','−Y','+Z','−Z','電池'],rows,series:[rows.map(x=>x[7])]}
}
function course11(p){
 let n=sqrt(MU/(R+600)**3),beta=p.beta*D,f=1-acos(clamp(sqrt(1-(R/(R+600))**2)/cos(beta),0,1))/PI,T=Array(7).fill(10),rows=[]
 for(let t=0;t<6*PI/n;t++){
  if(!(t%10))rows.push([t,...T])
  heat11(T,[cos(beta)*cos(n*t),-cos(beta)*sin(n*t),sin(beta)],+(n*t%(2*PI)<2*PI*f),p.internal,1)
 }
 let a=rows.map(x=>x[7]),min=Math.min(...a),max=Math.max(...a)
 return {min,max,metrics:[['電池最低 °C',min.toFixed(2)],['最高 °C',max.toFixed(2)]],desc:'含暖機，僅供對照 B6 · 1U · 600 km 三圈 · 電池溫度，固定地球視角 0.3，初溫 10 °C。',head:['秒','+X','−X','+Y','−Y','+Z','−Z','電池'],rows,series:[a]}
}
function parse11(raw,k){
 let a=raw.trim().split(/\r?\n/).map(l=>l.trim().split(/[,\s]+/).map(Number))
 if(a.length<2||a.length>2000||a.some(([x,y,...rest],i)=>rest.length||![x,y].every(Number.isFinite)||x<0||y<0||i&&x<=a[i-1][0]||(k==='ocv'?x>100||y>1000:k==='mask'?x>360||y>90:y>100)))throw Error('需兩欄數字，第一欄嚴格遞增，請確認單位')
 return a
}
function interp11(a,x){
 let i=a.findIndex(v=>v[0]>=x)
 if(i<=0)return a.at(i)[1]
 let [u,v]=a[i-1],[w,y]=a[i];return v+(y-v)*(x-u)/(w-u)
}
function imports11(root,n,fields){
 for(let [k,label] of Object.entries(fields)){
  let box=document.createElement('label')
  box.innerHTML=label+' · '+(mission.curves?.[k]?'已載入':'預設')+'<input type="file"><button>清除</button>'
  let save=v=>{mission.curves={...mission.curves,[k]:v};labPage(n)}
  box.querySelector('button').onclick=()=>save(null)
  box.querySelector('input').onchange=async e=>{
   let f=e.target.files[0];if(!f)return
   try{if(f.size>100000)throw Error('檔案超過 100 KB');let raw=await f.text();if(k!=='cdm')parse11(raw,k);else cdm13(raw);if(box.isConnected)save(raw)}catch(err){$('err').textContent=err.message}
  }
  root.prepend(box)
 }
}
hooks9.eps={order:30,enabled:(m,p)=>p.eps11,channels:['core','volts','rawW','xp','xm','yp','ym','zp','zm'],init(st,{p,s}){
 st.network=network23(s.size,s.thermal)
 st.therm=Array(7).fill(p.startTemp??10)
 for(let k of ['ocv','mppt'])if(p.curves?.[k])st[k]=parse11(p.curves[k],k)
},before(st,dt,{p}){
 if(!p.cam)st.act.imaging=false
 if(!p.tx)st.act.downlink=false
},step(st,dt,{p}){
 let b=body10(st.att.q,st.att.sun),light=st.geo.sunlit?1:st.geo.light==='umbra'?0:.5,T=st.therm
 let sum=0
 for(let i=0;i<6;i++){
  let share=p.faces?1/6:+(i===5)
  sum+=share*Math.max(0,b[i>>1]*(i%2?-1:1))*Math.max(0,1-.004*(T[i]-25))
 }
 st.rawW=1361*p.area/10000*p.cell/100*p.pack*p.age/10000*light*sum
 st.power.genW=st.rawW*(st.mppt?interp11(st.mppt,st.rawW):p.mppt)/100
 st.power.loadW/=p.rail/100
 st.volts=st.ocv?interp11(st.ocv,100*st.power.socWh/p.wh):0
 heat11(T,b,light,p.internal+st.power.loadW*p.heat/100,dt,st.network)
 ;[st.xp,st.xm,st.yp,st.ym,st.zp,st.zm,st.core]=T
}}
const eps11={startTemp:['耦合初溫 °C',10,-100,120],attitude:['+Z 指向',1,['預設對地','對地','追日','地面站','翻滾']],faces:['電池片配置',0,['−Z 翼','六面均分']],area:params9.area,cell:params9.cell,pack:['封裝 %',95,0,100],age:['剩餘性能 %',98,0,100],rail:['穩壓效率 %',95,10,100],cam:['5V 相機',1,['關','開']],tx:['發射機電源',1,['關','開']],internal:['固定熱源 W',2,0,100],heat:['負載轉熱 %',10,0,100]}
function coupled11(m,p,f){
 let r=simulate9(p.profile?m:fire9(),{...labCfg(9,m),...p,eps11:true,curves:m.curves,attitude:p.attitude||1},null,f)
 r.groups=[['core'],...(m.curves?.ocv?[['volts']]:[])]
 r.desc='理想姿態 · 七節點 '+(p.profile?(m.sats[m.si].size||'1U'):'6U')+' 等效熱容，半影取 50%。OCV 為區間初開路電壓，未匯入時 volts=0。'
 return r
}
params9.thermalStart=['熱耦合初溫 °C',10,-100,120]
params9.couple=['七節點熱模型',0,['關閉','啟用']]
const originalTimeline11=jobs9[9]
jobs9[9]=(m,p,f)=>p.couple&&p.profile!==2?coupled11(m,{...labCfg(11,m),...p,startTemp:p.thermalStart},f):originalTimeline11(m,p,f)
jobs9[11]=(m,p,f)=>{
 if(p.study===0)return annual11(p.profile?{...p,sat24:orbit24(m.sats[m.si])}:p,f)
 if(p.study!==1)return coupled11(m,p,f)
 let s=p.profile&&!p.warm?orbit24(m.sats[m.si]):{},size=p.warm?'1U':s.size||'1U'
 let r=thermal11({...p,altitude:s.h,network:p.warm?base23:network23(size,s.thermal)})
 r.desc=size+(!p.warm&&s.thermal?' · 自訂參數':'')+' · '+r.desc
 return r
}
views9[11]=(root,r,p)=>{(r.channels?timeline9:summary9)(root,r,p);imports11(root,11,{ocv:'OCV CSV（SOC %, V）',mppt:'MPPT CSV（W, %）'})}
registerLab(11,'電力與熱',{warm:['熱分析',0,['穩態','課程 B6（含暖機）']],study:['分析',0,['B5 年發電','B6 七節點','V9 耦合']],profile:['參數來源',0,['課程預設／FIREYE','目前任務']],beta:['B6 β °',20,-89,89],...eps11},(...a)=>runPanel9(11,...a))
notes9.push('V11 · B5 最差日 13.542 W（−0.008），全年 14.539 W（−0.001），日照 63.1–65.8%。B6 七節點電池 −19.05 至 20.44 °C（−0.05 / +0.04）。兩欄 CSV 不含標題，線性內插。')
