// Circular civil mission estimates, W10 and W15 reference inputs.
const air13=[[1000,3.019e-15,268],[900,5.245e-15,181.05],[800,1.17e-14,124.64],[700,3.614e-14,88.667],[600,1.454e-13,71.835],[500,6.967e-13,63.822],[450,1.585e-12,60.828],[400,3.725e-12,58.515],[350,9.518e-12,53.298],[300,2.418e-11,53.628],[250,7.248e-11,45.546],[200,2.789e-10,37.105],[180,5.464e-10,29.74],[150,2.07e-9,22.523],[140,3.845e-9,16.149],[130,8.484e-9,12.636],[120,2.438e-8,9.473]]
function density13(h){
 let [z,d,Hs]=air13.find(v=>v[0]<=h);return d*Math.exp((z-h)/Hs)
}
function transfer13(a,b){
 let v=r=>sqrt(MU/r)*1000,impulse=(x,y)=>v(x)*Math.abs(sqrt(2*y/(x+y))-1)
 return [impulse(a,b),impulse(b,a)]
}
function foster13([x,y],[a,b,c],radius){
 let det=a*c-b*b
 if(!(det>0&&a>0&&radius>0))throw Error('共變異矩陣須正定')
 let sum=0
 for(let i=0;i<100;i++)for(let j=0;j<256;j++){
  let r=(i+.5)*radius/100,t=j*PI/128,u=x+r*cos(t),v=y+r*sin(t)
  sum+=r*Math.exp(-.5*(c*u*u-2*b*u*v+a*v*v)/det)
 }
 return clamp(sum*radius/(25600*sqrt(det)),0,1)
}
function cdm13(raw){
 let blocks=[{}]
 for(let line of raw.split(/\r?\n/)){
  let m=line.match(/^\s*([A-Z0-9_]+)\s*=\s*([^\s]+)\s*(?:\[([^\]]+)\])?/)
  if(!m)continue
  let [,key,v,u]=m
  if(key==='OBJECT')blocks.push({})
  if(/^(RELATIVE_(POSITION|VELOCITY)_[RTN]|C[RTN]_[RTN]|[XYZ](_DOT)?)$/.test(key)){
   let expected=key.startsWith('C')?'m**2':key.startsWith('RELATIVE')?key.includes('POSITION')?'m':'m/s':key.length===1?'km':'km/s'
   if(u&&u.replace('^','**')!==expected)throw Error('CDM 單位不支援 '+key)
   blocks.at(-1)[key]=+v
  }
  if(key==='REF_FRAME')blocks.at(-1).frame=v
 }
 let [h,o1,o2]=blocks,basisRTN=o=>{
  let r=unit([o.X,o.Y,o.Z]),z=unit(cross3(r,[o.X_DOT,o.Y_DOT,o.Z_DOT]))
  return [r,cross3(z,r),z]
 }
 if(blocks.length!==3||!o1.frame||o1.frame!==o2.frame||!['EME2000','GCRF'].includes(o1.frame))throw Error('需雙物件同慣性系 CDM KVN')
 let A=basisRTN(o1),B=basisRTN(o2)
 let vec=k=>A.reduce((s,u,i)=>add3(s,u,h['RELATIVE_'+k+'_'+'RTN'[i]]),[0,0,0])
 let d=vec('POSITION'),v=unit(vec('VELOCITY')),x=unit(cross3(v,Math.abs(v[0])<.9?basis[0]:basis[1])),y=cross3(v,x)
 function cov(u,w){
  return [A,B].reduce((s,M,i)=>{
   let o=blocks[i+1],c=[[o.CR_R,o.CT_R,o.CN_R],[o.CT_R,o.CT_T,o.CN_T],[o.CN_R,o.CN_T,o.CN_N]]
   return s+dot(M.map(a=>dot(a,u)),c.map(row=>dot(row,M.map(a=>dot(a,w)))))
  },0)
 }
 let xy=[dot(x,d),dot(y,d)],C=[cov(x,x),cov(x,y),cov(y,y)]
 if(![...xy,...C].every(Number.isFinite)||hypot(...v)<.99)throw Error('缺 CDM 相對狀態、星曆或 RTN 共變異')
 return [xy,C]
}
jobs9[13]=(m,p)=>{
 let target=p.profile?orbit24(m.sats[m.si]).h:p.destination
 if(p.profile){
  if(target>1000)throw Error('壽命模型僅支援 1000 km 以下')
  p={...p,alt:target}
 }
 if(!(p.dry2<p.wet2&&p.wet2<=p.dry1&&p.dry1<p.wet1))throw Error('請檢查各級累積質量順序')
 let a=R+p.startAlt,b=R+p.alt,up=transfer13(a,b),down=transfer13(b,R+50)[0],year=31557600,bc=2.2*p.area/p.kg
 let keep=.5*density13(p.alt)*MU/b*1e6*bc*year*p.years
 let period=2*PI*sqrt(b**3/MU),ph=b*(1+p.phase/360/p.turns)**(2/3),adjust=2*transfer13(b,2*ph-b)[0]
 if(2*ph-b<R+120)throw Error('相位軌道過低')
 let total=up[0]+up[1]+down+keep+adjust,fuel=[70,220,1200].map(i=>1000*p.kg*Math.expm1(total/(9.80665*i)))
 let dv=sqrt(MU/(R+p.park))*1000+p.loss-2*PI*R*1000/86164.0905*cos(p.lat*D)*sin(p.az*D)+transfer13(R+p.park,R+target).reduce((a,b)=>a+b)
 let lo=0,hi=105000
 for(let i=0;i<55;i++){
  let x=(lo+hi)/2,v=9.80665*(p.isp2*Math.log((x+p.wet2)/(x+p.dry2))+p.isp1*Math.log((x+p.wet1)/(x+p.dry1)))
  if(v>=dv)lo=x;else hi=x
 }
 let life=[[70,4],[140,12],[220,35]].map(([f,ap])=>{
  let seconds=0
  for(let h=p.alt;h>120;h--){
   let factor=Math.exp(((f-140)/110+(ap-12)/70)*(h-120)/400)
   seconds+=1000/(density13(h)*factor*bc*sqrt(MU*1e9*(R+h)*1000))
  }
  return seconds/year
 })
 let pc=m.curves?.cdm?foster13(...cdm13(m.curves.cdm),p.radius):null
 return {total,fuel,dv,kg:lo,life,metrics:[['總 Δv m/s',total.toFixed(2)],['壽命區間 yr',life[2].toFixed(2)+' – '+life[0].toFixed(2)],['B10 m/s · kg',dv.toFixed(1)+' · '+lo.toFixed(0)],['Foster 2D Pc',pc==null?'未匯入':pc.toExponential(4)]],desc:'教學用途，不可作為實際操作決策。壽命為指數大氣加假設的活動倍率。CDM 僅支援同慣性系 KVN，假設誤差獨立。B10 目標 '+target.toFixed(1)+' km，質量使用含上級的累積值。',head:['項目','值'],rows:[['Hohmann m/s',up[0]+up[1]],['維持 m/s',keep],['相位 m/s',adjust],['相位秒數',period*(p.turns+p.phase/360)],['離軌至 50 km m/s',down],...fuel.map((v,i)=>[['冷氣 g','單推 g','電推 g'][i],v]),...life.map((v,i)=>['壽命 yr · F10.7/Ap '+['70/4','140/12','220/35'][i],v])]}
}
views9[13]=(root,r)=>{summary9(root,r);imports11(root,13,{cdm:'CCSDS CDM · KVN'})}
registerLab(13,'機動與壽命',{profile:source24,park:['停泊 km',300,150,1000],destination:['課程終點 km',700,150,3000],loss:['損失 m/s',2030,0,6000],dry2:['二級乾 kg',500,1,1e6],wet2:['二級濕 kg',15500,1,1e6],dry1:['一級乾含上級 kg',18500,1,1e6],wet1:['一級濕含上級 kg',108500,1,1e6],isp1:['一級 Isp s',280,1,600],isp2:['二級 Isp s',320,1,600],startAlt:['起點 km',400,150,1000],alt:['任務 km',550,150,1000],kg:['乾重 kg',4,.1,5000],area:['迎風 m²',.035,.001,100],years:['維持年',1,0,20],phase:['延遲相位 °',0,-180,180],turns:['相位圈數',5,1,100],lat:['B10 緯度 °',22.111607,-90,90],az:['B10 方位 °',188.8,0,360],radius:['合併半徑 m',5,.01,100]},(...a)=>runPanel9(13,...a))
notes9.push('V13 · B7 解析 232.36 m/s（−0.04），與課程 Astrogator 218.7 差 +13.66；B10 10,043.1 m/s、2,659.3 kg。F10.7/Ap 為簡化敏感度情境，非定軌預報。')
