'use strict'
// Embedded Fehlberg 7/8 with 13 derivative evaluations. SI inputs converted to km/s.
const rk78=[
 [],[2/27],[1/36,1/12],[1/24,0,1/8],[5/12,0,-25/16,25/16],
 [1/20,0,0,1/4,1/5],[-25/108,0,0,125/108,-65/27,125/54],
 [31/300,0,0,0,61/225,-2/9,13/900],
 [2,0,0,-53/6,704/45,-107/9,67/90,3],
 [-91/108,0,0,23/108,-976/135,311/54,-19/60,17/6,-1/12],
 [2383/4100,0,0,-341/164,4496/1025,-301/82,2133/4100,45/82,45/164,18/41],
 [3/205,0,0,0,0,-6/41,-3/205,-3/41,3/41,6/41,0],
 [-1777/4100,0,0,-341/164,4496/1025,-289/82,2193/4100,51/82,33/164,12/41,0,1]]
const rk4rows=[[],[.5],[0,.5],[0,0,1]],weights7=[0,0,0,0,0,34/105,9/35,9/35,9/280,9/280,0,41/840,41/840]
function density7(h,p){return p.rho*1e-12*Math.exp(clamp((400-h)/p.scale,-60,10))}
function accel7(t,y,p){
 let r=y.slice(0,3),v=y.slice(3),d=hypot(...r),u=scale3(r,1/d),z=u[2],mu=p.mu||MU
 let a=scale3(u,-mu/(d*d)),P=1,Q=z,dp=0,dq=1
 for(let n=2;n<=p.order;n++){
  let next=((2*n-1)*z*Q-(n-1)*P)/n,der=((2*n-1)*(Q+z*dq)-(n-1)*dp)/n
  let c=mu/d**2*[0,0,.00108262668,-2.53241e-6,-1.6199e-6,-2.277e-7,5.407e-7][n]*(R/d)**n
  a=add3(a,u,c*((n+1)*next+z*der));a[2]-=c*der;P=Q;Q=next;dp=dq;dq=der
 }
 if(p.drag){
  let rel=add3(v,[-r[1],r[0],0],-7.292115e-5)
  a=add3(a,rel,-500*density7(d-R,p)*p.cd*p.area/p.mass*hypot(...rel))
 }
 if(p.third||p.srp){
  let sun=sunlight(t)
  if(p.third){
   let days=t/DAY-10957.5,l=(218.316+13.176396*days+6.289*sin((134.963+13.064993*days)*D))*D,b=5.128*D*sin((93.272+13.22935*days)*D)
   let moon=[cos(b)*cos(l),cos(b)*sin(l)*.91748-sin(b)*.39778,cos(b)*sin(l)*.39778+sin(b)*.91748]
   for(let [q,dist,gm] of [[sun,149597870.7,132712440018],[moon,384400,4902.8]]){
    let delta=add3(scale3(q,dist),r,-1)
    a=add3(add3(a,delta,gm/hypot(...delta)**3),q,-gm/dist**2)
   }
  }
  if(p.srp)a=add3(a,sun,-4.56e-9*p.cr*p.area/p.mass*(p.precise?lightGeometry(xyz(r),xyz(sun)).fraction:discLight(acos(clamp(-dot(u,sun),-1,1)),asin(Math.min(1,R/d)))))
 }
 return [...v,...a]
}
function step7(y,t,h,p){
 let k=[]
 function combine(row){
  let out=y.slice()
  row.forEach((w,i)=>{if(w)for(let j=0;j<6;j++)out[j]+=h*w*k[i][j]})
  return out
 }
 for(let row of p.method?rk78:rk4rows)k.push(accel7(t+1000*h*row.reduce((s,x)=>s+x,0),combine(row),p))
 let err=p.method?Math.max(...y.map((_,i)=>Math.abs(h*41/840*(k[0][i]+k[10][i]-k[11][i]-k[12][i]))*(i<3?1:1000))):0
 return {next:combine(p.method?weights7:[1/6,1/3,1/3,1/6]),err}
}
function propagate7(y,t,seconds,p){
 let h=p.step,out=[[t,...y]],end=seconds,elapsed=0,steps=0
 while(elapsed<end-1e-7){
  if(++steps>50000)throw Error('積分步數過多，請縮短時間')
  h=Math.min(h,end-elapsed)
  let {next,err}=step7(y,t+elapsed*1000,h,p)
  if(!next.every(Number.isFinite))throw Error('積分發散')
  let factor=p.method?clamp(.9*(p.tol*.001/Math.max(err,1e-16))**.125,.2,3):1
  if(err<=p.tol*.001||h<=.1){
   elapsed+=h;y=next;out.push([t+elapsed*1000,...y])
   if(hypot(...y.slice(0,3))<R+120)break
  }
  h=clamp(h*factor,.1,p.step)
 }
 return out
}
function lifetime7(h,p){
 if(!p.drag||!p.area||!p.cd||!p.rho)return Infinity
 let sec=0
 for(let x=h;x>120&&sec<200*365.25*86400;x-=1)sec+=1000/(density7(x-.5,p)*p.cd*p.area/p.mass*sqrt(MU*(R+x))*1e6)
 return sec/86400
}
const utc7=t=>new Date(t).toISOString().slice(0,-1),state7=(s,t)=>{let a=inertial(s,t);return [...vec(a.position),...vec(a.velocity)]}
function output7(s,rows,omm=false,frame='TEME'){
 let lines=[(omm?'CCSDS_OMM_VERS = 2.0':'CCSDS_OEM_VERS = 2.0'),'CREATION_DATE = '+utc7(Date.now()),'ORIGINATOR = ORBITLAB']
 if(!omm)lines.push('META_START')
 let id=s.a?.slice(9,17).trim()||'',yr=+id.slice(0,2)
 lines.push('OBJECT_NAME = '+s.name.replace(/[\r\n=]/g,' '),'OBJECT_ID = '+(id?(yr<57?'20':'19')+id.slice(0,2)+'-'+id.slice(2):'UNKNOWN'),'CENTER_NAME = EARTH','REF_FRAME = '+frame,'TIME_SYSTEM = UTC')
 if(!omm)lines.push('START_TIME = '+utc7(rows[0][0]),'STOP_TIME = '+utc7(rows.at(-1)[0]),'META_STOP',...rows.map(([t,...y])=>utc7(t)+' '+y.map(x=>x.toFixed(12)).join(' ')))
 else{
  if(s.model!=='SGP4')throw Error('OMM 需要 SGP4 平均根數')
  let r=rec(s)
  let y=+s.a.slice(18,20),year=y<57?2000+y:1900+y,us=+s.a.slice(24,32)*864
  let epochText=utc7(Date.UTC(year,0,+s.a.slice(20,23))+Math.floor(us/1000))+String(us%1000).padStart(3,'0')
  lines.push('MEAN_ELEMENT_THEORY = SGP4','EPOCH = '+epochText,'MEAN_MOTION = '+s.b.slice(52,63).trim(),'ECCENTRICITY = '+s.e,'INCLINATION = '+s.i,'RA_OF_ASC_NODE = '+s.raan,'ARG_OF_PERICENTER = '+s.w,'MEAN_ANOMALY = '+s.m,'EPHEMERIS_TYPE = 0','CLASSIFICATION_TYPE = U','NORAD_CAT_ID = '+norad(s),'ELEMENT_SET_NO = '+s.a.slice(64,68).trim(),'REV_AT_EPOCH = '+s.b.slice(63,68).trim(),'BSTAR = '+r.bstar,'MEAN_MOTION_DOT = '+Number(s.a.slice(33,43)),'MEAN_MOTION_DDOT = '+Number(s.a.slice(44,45)+'0.'+s.a.slice(45,50)+'e'+s.a.slice(50,52)))
 }
 return lines.join('\n')+'\n'
}
function parse7(text){
 let lines=text.trim().split(/\r?\n/).map(x=>x.trim()),m=Object.fromEntries(lines.filter(l=>l.includes('=')).map(l=>l.split('=').map(x=>x.trim())))
 if(m.TIME_SYSTEM!=='UTC'||m.CENTER_NAME!=='EARTH'||!['TEME','EME2000','J2000','GCRF'].includes(m.REF_FRAME))throw Error('限地球 UTC 慣性框架 KVN')
 let time=x=>Date.parse(x.replace(/Z$/,'')+'Z')
 if(m.CCSDS_OEM_VERS){
  let rows=lines.filter(x=>/^\d{4}-/.test(x)).map(x=>{let [t,...y]=x.split(/\s+/);return [time(t),...y.slice(0,6).map(Number)]})
  if(lines.filter(l=>l==='META_START').length!==1||rows.length<2||rows.length>10000||rows.some((r,i)=>r.length!==7||!r.every(Number.isFinite)||(i&&r[0]<=rows[i-1][0])||hypot(...r.slice(1,4))<R))throw Error('限單段遞增 OEM，2 至 10000 筆')
  return {rows,frame:m.REF_FRAME,name:m.OBJECT_NAME||'OEM'}
 }
 if(!m.CCSDS_OMM_VERS||m.MEAN_ELEMENT_THEORY!=='SGP4'||m.REF_FRAME!=='TEME')throw Error('限 SGP4 TEME OMM')
 // TLE day 001 is Jan 1. Preserve fractional milliseconds on OMM round trips.
 let parts=m.EPOCH.replace(/Z$/,'').split('.'),t=time(parts[0]),yr=new Date(t).getUTCFullYear()
 let day=1+(t-Date.UTC(yr,0,1)+1000*Number('0.'+(parts[1]||'0')))/DAY
 let pad=(x,n,k=0)=>(+x).toFixed(k).padStart(n),id=String(m.NORAD_CAT_ID).padStart(5,'0')
 if(!/^\d{5}$/.test(id)||yr<1957||yr>2056)throw Error('OMM 超出 TLE 編號或年份範圍')
 let exp=x=>{if(!+x)return ' 00000-0';let n=Math.floor(Math.log10(Math.abs(x)))+1;return (x<0?'-':' ')+Math.round(Math.abs(x)*10**(5-n)).toString().padStart(5,'0')+(n<0?'-':'+')+Math.abs(n)}
 let l1='1 '+id+'U '+(m.OBJECT_ID||'').slice(2).replace('-','').padEnd(8).slice(0,8)+' '+String(yr).slice(2)+day.toFixed(8).padStart(12,'0')+' '+pad(m.MEAN_MOTION_DOT||0,11,8).replace('0.','.')+' '+exp(m.MEAN_MOTION_DDOT)+' '+exp(m.BSTAR)+' 0 '+pad(m.ELEMENT_SET_NO||0,4)
 let l2='2 '+id+' '+pad(m.INCLINATION,8,4)+' '+pad(m.RA_OF_ASC_NODE,8,4)+' '+pad(m.ECCENTRICITY,9,7).slice(2)+' '+pad(m.ARG_OF_PERICENTER,8,4)+' '+pad(m.MEAN_ANOMALY,8,4)+' '+pad(m.MEAN_MOTION,11,8)+pad(m.REV_AT_EPOCH||0,5)
 let checked=l=>{if(l.length!==68||l.includes('NaN'))throw Error('OMM 數值超出 TLE 格式');return l+[...l].reduce((a,x)=>a+(x==='-'?1:+x||0),0)%10}
 return {s:tle(m.OBJECT_NAME,checked(l1),checked(l2),palette[2])}
}
// Reference data in m, m/s. Sources and comparison limits in README.
const refs7=[["GMAT",0,398600.435507,9480.449509492542,[-9595275.869960932,16799596.49078339,10478318.62268538,-3669.033505989419,-2431.8041950094157,720.2497280641267],[-18507800.94471997,-16764435.48381222,1964045.535388107,1891.363185240232,-2877.947444340135,-1904.549913956719]],["GMAT",2,398600.435507,9480.449509492542,[-9595275.869960932,16799596.49078339,10478318.62268538,-3669.033505989419,-2431.8041950094157,720.2497280641267],[-18506930.63962758,-16763997.209506098,1960802.643137527,1891.791945026338,-2877.739636286242,-1904.9837493347031]],["Orekit",0,398600.435507,9480.44950949254,[-9595275.869960932,16799596.490783397,10478318.62268538,-3669.033505989419,-2431.804195009416,720.2497280641264],[-18507800.94485963,-16764435.483599644,1964045.5355287816,1891.3631852055662,-2877.9474443715385,-1904.5499139530405]],["Orekit",2,398600.435507,9480.44950949254,[-9595275.869960932,16799596.490783397,10478318.62268538,-3669.033505989419,-2431.804195009416,720.2497280641264],[-18506951.568263084,-16763990.826962972,1960805.0576167786,1891.7873012170512,-2877.7407972360534,-1904.9837959676001]],["STK",2,398600.4418,60,[-1552309.48627154,-2659922.02008332,-6150115.34011162,8675.2643497098,-5062.81576839082,-1.68509650677606e-12],[-1028794.62082021,-2957590.20566045,-6136572.36880605,8769.99864818081,-4856.6753866351,450.927038498204]]]
function compare7(){
 return refs7.map(([name,order,mu,dt,x,y])=>{
  let last=propagate7(scale3(x,.001),0,dt,{mu,order,method:1,step:100,tol:.00001}).at(-1)
  return [name,order?'J2':'二體',Math.round(dt),hypot(...last.slice(1,4).map((v,i)=>v*1000-y[i]))]
 })
}
const yes7=['關閉','開啟']
registerLab(7,'動力學',{method:['積分法',1,['RK4','RKF 7/8']],gravity:['重力帶諧項',1,['二體','J2','至 J4','至 J6']],hours:['數值預測 h',3,.1,72],step:['最大步長 s',60,6,180],tol:['局部容差 m',.01,.00001,10],drag:['大氣阻力',1,yes7],rho:['400 km 密度 ×10⁻¹²',4,0,100],scale:['尺度高度 km',55,10,200],area:['截面 m²',.01,0,100],mass:['質量 kg',1.3,.1,10000],cd:['Cd',2.2,0,5],third:['日月引力',1,yes7],srp:['太陽輻射壓',1,yes7],cr:['Cr',1.4,0,3]},(root,p)=>{
 p.precise=mission.preciseLight===true
 p.order=[0,2,4,6][p.gravity]
 function draw(source={}){
  let s=source.s||sat(),ref=source.rows,t=ref?ref[0][0]:mission.time,y=ref?ref[0].slice(1):state7(s,t),frame=source.frame||'TEME'
  let rows=propagate7(y,t,p.hours*3600,p),alt=rows.map(r=>hypot(...r.slice(1,4))-R)
  let life=lifetime7(alt[0],p),diff=[],idx=1
  for(let r of ref||[]){
   if(r[0]>rows.at(-1)[0])break
   while(idx<rows.length-1&&rows[idx][0]<r[0])idx++
   let a=rows[idx-1],b=rows[idx],dt=(b[0]-a[0])/1000,f=(r[0]-a[0])/1000/dt
   let err=[1,2,3].map(i=>a[i]*(1-3*f*f+2*f**3)+b[i]*(3*f*f-2*f**3)+dt*(a[i+3]*f*(1-f)**2+b[i+3]*f*f*(f-1))-r[i])
   diff.push(hypot(...err)*1000)
  }
  let residual=ref?(diff.length>1?fixed(Math.max(...diff))+' m':'無重疊點'):fixed(hypot(...add3(rows.at(-1).slice(1,4),state7(s,rows.at(-1)[0]).slice(0,3),-1)))+' km'
  root.innerHTML='<b>'+esc(source.name||s.name)+' · '+frame+'　'+stamp(t)+' → '+stamp(rows.at(-1)[0])+' UTC</b>'+stats([['積分步數',rows.length-1],['最低高度 km',fixed(Math.min(...alt))],[ref?'OEM 最大位置差':'與原模型終點差',residual],['圓軌衰減至 120 km',!isFinite(life)?'未估算':life>73050?'> 200 年':fixed(life,1)+' 天']])+'<p>球面高度 km · 依積分步排列。壽命採固定截面與指數大氣，僅做敏感度分析。日月低階近似，忽略歲差章動。數值軌道獨立預覽，未替換主任務。</p>'+labCanvas('height7',640,175)+'<div class="labBar"><button id="oem7">數值 OEM</button>'+(s.model==='SGP4'&&!ref?'<button id="omm7">原軌道 OMM</button>':'')+'</div><p>載入單段 OEM 比較，或以 SGP4 OMM 初始化。限地球、UTC、KVN。OMM 轉換採 TLE 精度。</p><input type="file" id="load7"><h3>固定基準 · 獨立於上方參數</h3>'+table(['向量來源','計算模型','經過 s','位置差 m'],compare7().map(([name,model,t,err])=>[name,model,t,fixed(err,5)]))+'<p>GMAT、Orekit 使用 LuPNT 公開向量。STK 採官方星曆範例首段，原力模型不詳。差值包含模型與座標系差異。</p>'
  labLine($('height7'),[alt])
  $('oem7').onclick=()=>download('OrbitLab.oem',output7({name:source.name||s.name},rows,false,frame),'text/plain')
  if($('omm7'))$('omm7').onclick=()=>download('OrbitLab.omm',output7(s,[],true),'text/plain')
  $('load7').onchange=async e=>{try{let f=e.target.files[0];if(!f)return;if(f.size>4e6)throw Error('檔案上限 4 MB');let x=parse7(await f.text());if(root.isConnected)draw(x)}catch(e){error(e.message)}}
 }
 draw()
})
