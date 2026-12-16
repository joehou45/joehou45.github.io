// Keep the saturating controller reproducible across ARM and x86 JS math libraries.
function trig10(x){
 let y=x-2*PI*Math.round(x/(2*PI))
 if(y>PI/2)y=PI-y
 if(y< -PI/2)y=-PI-y
 let a=1
 for(let j=20;j>=2;j-=2)a=1-y*y*a/(j*(j+1))
 return y*a
}
function angle10(y,x){
 if(x<0)return (y<0?-PI:PI)-angle10(y,-x)
 if(y<0)return -angle10(-y,x)
 if(y>x)return PI/2-angle10(x,y)
 let v=y/x,offset=0
 if(v>.414){v=(v-1)/(v+1);offset=PI/4}
 let a=0
 for(let i=49;i>0;i-=2)a=1/i-a*v*v
 return offset+v*a
}
const length10=(...v)=>sqrt(dot(v,v)),normal10=v=>scale3(v,1/(length10(...v)||1))
// IAGA IGRF-14 Schmidt coefficients at 2024-01-01, nT. doi:10.5281/zenodo.14012302
const coeff10=[-29360.69954023,-1418.527487685,4567.105418719,-2544.897471264,2957.122200328,-3105.177405583,1654.339244663,-798.257865353,1361.320689655,-2399.512315271,-61.920229885,1242.249458128,238.44137931,467.863711002,-548.181674877,896.326666667,801.577241379,279.301149425,61.885977011,-138.908045977,-286.783316913,209.545977011,19.099638752,-370.371756979,-233.204499179,367.850114943,45.744729064,187.332216749,217.66817734,-139.106666667,-122.605517241,-143.755041051,40.734449918,19.513727422,104.785681445,64.63454844,64.152577997,-18.564269294,75.950771757,18.446699507,-116.87592775,49.673267652,-39.930410509,-60.721510673,14.639573071,10.51136289,-61.601313629,71.846436782,79.788308703,-76.84591133,-49.420853859,-8.685812808,-14.890804598,58.729064039,-0.326896552,15.8,23.512019704,3.261247947,-6.356288998,-10.400689655,-25.518686371,13.392512315,-2.139901478,23.212183908,10.667619048,7.446403941,-17.497996716,-13.126863711,1.501182266,11.766436782,-21.653760263,-10.112676519,16.57546798,13.148735632,14.649589491,1.284958949,-16.757931034,-5.540558292,0.731559934,3.699671593,4.766108374,8.072118227,-24.527553366,2.967947455,11.887651888,-0.456420361,8.612512315,-2.227553366,-3.746568144,-13.124039409,-5.480295567,2.135566502,7.31819376,8.64407225,-0.399671593,-8.806174056,0.351264368,-12.611691297,9.759934319,-1.40817734,-6.369950739,3.316026273,0.137898194,0.043908046,1.931888342,2.700328407,-0.971954023,5.29182266,-0.269622332,-8.923875205,-0.895993432,0.297832512,1.576124795,-4.212019704,1.00817734,-3.725878489,-2.55592775,0.699671593,-3.887980296,-8.967947455,2.991986864,-1.391986864,-0.004006568,-2.502003284,2.739901478,2.381970443,-0.58998358,-0.650082102,0.00183908,0.056091954,0.524039409,-0.612019704,-0.281970443,-0.093990148,-1.292151067,1.168111658,-1.679967159,-0.917865353,-2.916026273,-0.043908046,-1.834055829,2.69816092,-2.342068966,-2,-0.106009852,-1.18998358,0.406009852,0.583973727,1.216026273,1.074121511,-1.187980296,-1.562101806,0.622036125,0.016026273,0.461937603,0.622036125,0.497996716,-0.18998358,-0.132052545,0.749917898,-0.493990148,0.112019704,-0.141904762,-0.906009852,-1.185977011,0.071954023,-0.625878489,0.26410509,0.175960591,-0.906009852,-0.895993432,0.585977011,0.687980296,0.704006568,1.240065681,-0.220032841,-0.316026273,0.550082102,-1.302003284,0.077963875,-0.097996716,0.712019704,0.218029557,-0.01001642,-0.181970443,0.314022989,0.493990148,0.185977011,0.587980296,0.41001642,-0.561937603,-0.491986864,-0.312019704,-0.4,-0.520032841]
const source24=['參數來源',0,['課程預設','目前任務']]
function craft24(s){
 let inertia=s.inertia??[.002,.0021,.0018],adcs=s.adcs??{}
 if(!Array.isArray(inertia)||inertia.length!==3||inertia.some(x=>!Number.isFinite(x)||x<.00001||x>1000))throw Error('請提供三個正主慣量')
 let cfg={kp:.00002,kd:.00035,torque:.00005,wheel:.002,rates:[3,-2,2.5]}
 if(!adcs||typeof adcs!=='object'||Array.isArray(adcs))throw Error('ADCS 格式錯誤')
 for(let [k,v] of Object.entries(adcs)){
  if(k==='rates'){
   if(!Array.isArray(v)||v.length!==3||v.some(x=>!Number.isFinite(x)||Math.abs(x)>50))throw Error('初始角速率須為三軸 °/s')
  }else if(!['kp','kd','torque','wheel','gain','max'].includes(k)||!Number.isFinite(v)||v<0||v>(k==='gain'?1e6:100))throw Error('ADCS 參數錯誤 '+k)
  cfg[k]=v
 }
 return {...cfg,inertia}
}
function orbit24(s){
 if(s.e>.05||s.h>3000||s.h<120)throw Error('此近圓低軌模型要求 e ≤ 0.05 且高度 120–3000 km')
 return s
}
function field10(u,model,alt=600){
 const sin=trig10,cos=x=>trig10(PI/2-x)
 if(model){
  let m=model===1?[0,0,-1]:normal10([coeff10[1],coeff10[2],coeff10[0]])
  return scale3(add3(scale3(u,3*dot(u,m)),m,-1),3.12e-5*(R/(R+alt))**3)
 }
 // Course convention: geocentric angles as input geodetic coordinates, frozen Earth.
 let lat=angle10(u[2],sqrt(1-u[2]*u[2])),lon=angle10(u[1],u[0]),e=.00669437999014,N=R/Math.sqrt(1-e*sin(lat)**2)
 let x=(N+alt)*cos(lat),z=(N*(1-e)+alt)*sin(lat),r=length10(x,z),t=angle10(x,z)
 function potential(a,b,h){
  let P=[1],s=sin(a),c=cos(a),sum=0,j=0
  for(let l=1;l<=13;l++){
   let f=1,v=0
   for(let m=0;m<=l;m++){
    let k=16*l+m
    P[k]=l===m?(2*l-1)*s*P[k-17]:((2*l-1)*c*P[k-16]-(l+m-1)*(P[k-32]||0))/(l-m)
    if(m)f*=Math.sqrt((m===1?2:1)/((l+m)*(l-m+1)))
    v+=P[k]*f*(coeff10[j++]*cos(m*b)+(m?coeff10[j++]*sin(m*b):0))
   }
   let factor=6371.2/h;for(let i=0;i<l;i++)factor*=6371.2/h;sum+=v*factor
  }
  return sum*6371.2
 }
 let d=.00001,h=.01
 let up=(potential(t,lon,r-h)-potential(t,lon,r+h))/(2*h)
 let north=(potential(t+d,lon,r)-potential(t-d,lon,r))/(2*r*d)
 let east=(potential(t,lon-d,r)-potential(t,lon+d,r))/(2*r*d*sin(t))
 let a=up*sin(t)-north*cos(t)
 return scale3([a*cos(lon)-east*sin(lon),a*sin(lon)+east*cos(lon),up*cos(t)+north*sin(t)],1e-9)
}
function body10(q,b){return qrot([q[0],-q[1],-q[2],-q[3]],b)}
function adcs10(p,progress=()=>{}){
 const sin=trig10,cos=x=>trig10(PI/2-x)
 let s=p.sat24,h=s?.h??600,inc=s?.i??97.8,O=(s?.raan??0)*D,u0=((s?.m??0)+(s?.w??0))*D
 let {inertia:I,rates,kp,kd,torque:limit,wheel:capacity,...controller}=craft24(s||{})
 p={...p,...controller}
 let n=Math.sqrt(MU/(R+h)**3),span=p.orbits*2*Math.PI/n,count=Math.floor(span)
 let orbit=t=>{
  let u=n*t+u0,x=cos(u),y=sin(u)*cos(inc*D)
  return O?[x*cos(O)-y*sin(O),x*sin(O)+y*cos(O),sin(u)*sin(inc*D)]:[x,y,sin(u)*sin(inc*D)]
 },cache=[]
 function B(t){
  let i=Math.floor(t/5),f=t/5-i
  let at=j=>cache[j]??=field10(orbit(j*5),p.field,h)
  return add3(scale3(at(i),1-f),at(i+1),f)
 }
 let y=[1,0,0,0,...rates.map(x=>x*D),0,0,0],rate=()=>length10(...y.slice(4,7))/D,init=rate(),sat=false,point=0,rows=[],peak=0
 function deriv(t,y){
  let q=normal10(y.slice(0,4)),w=y.slice(4,7),wheel=y.slice(7),b=body10(q,B(t)),bh=normal10(b)
  let target=body10(q,p.mode===2?sunlight((s?.epoch??Date.UTC(2024,0,1))+1000*t):scale3(orbit(t),-1))
  let err=cross3(basis[2],target)
  point=Math.acos(clamp(target[2],-1,1))/D
  let cmd=p.mode?scale3(cross3(wheel,bh),p.unload*10):scale3(cross3(w,bh),p.gain)
  let m=cmd.map(v=>clamp(v,-p.max,p.max)),mag=cross3(m,b)
  if(!t)sat=cmd.some(v=>Math.abs(v)>=p.max)
  let motor=w.map((v,i)=>p.mode?clamp(kp*err[i]-kd*v-mag[i],Math.max(-limit,wheel[i]-capacity),Math.min(limit,wheel[i]+capacity)):0)
  let torque=add3(add3(motor,mag),cross3(w,add3(w.map((v,i)=>v*I[i]),wheel)),-1)
  return [...scale3(qmul(q,[0,...w]),.5),...torque.map((v,i)=>v/I[i]),...scale3(motor,-1)]
 }
 for(let i=0;i<=count;i++){
  let t=i*span/count,a=deriv(t,y)
  peak=Math.max(peak,...y.slice(7).map(Math.abs))
  if(i%50===0||i===count)rows.push([i,rate(),point,...y.slice(0,4),...y.slice(7)])
  if(i===count)break
  if(!(i%2000))progress(i/count)
  let b=deriv(t+.5,add3(y,a,.5)),c=deriv(t+.5,add3(y,b,.5)),d=deriv(t+1,add3(y,c))
  y=y.map((v,j)=>v+(a[j]+2*b[j]+2*c[j]+d[j])*(1/6))
  y.splice(0,4,...normal10(y.slice(0,4)))
 }
 if(!y.every(Number.isFinite))throw Error("姿態解發散，請檢查增益和慣量")
 let reduction=init?100*(1-rate()/init):0
 return {sat,reduction,point,q:y.slice(0,4),metrics:[['末速 °/s',rate().toFixed(4)],['降低 %',reduction.toFixed(2)],['末指向誤差 °',point.toFixed(3)],['初始磁矩飽和',sat?'是':'否'],['輪動量峰值 mNms',(1000*peak).toFixed(4)]],desc:'角速率 °/s · '+h.toFixed(1)+' km，'+inc.toFixed(2)+'° 近圓軌道，RK4 1 秒。課程 B-dot 使用單位磁場與固定地球相位。輪容量每軸 '+(capacity*1000)+' mNms。',series:[rows.map(x=>x[1])],rows,head:['秒','°/s','誤差 °','qw','qx','qy','qz','hx','hy','hz']}
}
jobs9[10]=(m,p,f)=>adcs10(p.profile?{...p,sat24:orbit24(m.sats[m.si])}:p,f)
registerLab(10,'姿態控制',{profile:source24,field:['地磁場',0,['IGRF-14 · 2024','對齊偶極','傾斜偶極']],mode:['控制',0,['B-dot','對地 PD','追日 PD']],gain:['增益',50000,0,1e6],max:['磁矩 A·m²',.2,0,1],unload:['動量卸載',1,['關','開']],orbits:['圈數',8,1,12]},(...a)=>runPanel9(10,...a))
function slew10(degrees,speed,watts){
 let length=Math.abs(degrees),a=.00005/.0021/D,ramp=Math.min(speed/a,sqrt(length/a))
 let sec=2*ramp+Math.max(0,length-a*ramp*ramp)/speed
 return {sec,wh:sec*watts/3600}
}
hooks9.pointing={order:10,enabled:(m,p)=>!!p.attitude,channels:['qw','qx','qy','qz'],init(){},before(st,dt,{m,s,p}){
 st.att=attitude(s,m.sites[m.gi],st.t+500*dt,{mode:p.attitude-1,roll:0,pitch:0,yaw:0,spin:3},m.start)
},step(st){[st.qw,st.qx,st.qy,st.qz]=st.att.q}}
notes9.push('V10 · B4 高增益 B-dot 消旋，IGRF-14 81.91%（+1.61 百分點）、對齊偶極 98.40%（−0.70）。飽和切換對浮點捨入敏感。理想感測器，PD 指向採輪動量限制及磁卸載。')
