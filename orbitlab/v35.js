'use strict'
// Screen weak-field intervals in a South Atlantic search box. Rates are external inputs.
function environment35(lat,lon,alt,threshold){
 let a=clamp(lat,-89.999,89.999)*D,b=lon*D
 let field=hypot(...field10([cos(a)*cos(b),cos(a)*sin(b),sin(a)],0,alt))*1e6
 if(!Number.isFinite(field))throw Error('無法計算磁場')
 return {field,inside:lat>=-60&&lat<=5&&lon>=-100&&lon<=40&&field<threshold}
}
function radiation35(seconds,total,p){
 let out=total-seconds
 let dose=(seconds*p.hot+out*p.cold)/3600000
 let fluence=seconds*p.flux+out*p.rest
 let events=p.cross*fluence*p.count
 return {dose,fluence,events,prob:-Math.expm1(-events)}
}
jobs9[35]=(m,p,progress=()=>{})=>{
 if(!Number.isInteger(p.count))throw Error("元件數量須為整數")
 let s=m.sats[m.si],stop=m.time+Math.round(p.hours*H),step=Math.round(p.step*1000)
 let seconds=0,min=Infinity,rows=[],series=[[],[]],current
 for(let t=m.time;t<stop;t+=step){
  let end=Math.min(stop,t+step),dt=(end-t)/1000,q=state(s,(end+t)/2)
  if(q.alt<150||q.alt>2000)throw Error('限高度 150–2000 km 的低軌任務')
  let {field,inside}=environment35(q.lat,q.lon,q.alt,p.cut)
  series[0].push(field);series[1].push(p.cut);min=Math.min(min,field)
  if(inside){
   seconds+=dt
   if(!current){current=[new Date(t).toISOString(),'',0,Infinity,0,0];rows.push(current)}
   current[1]=new Date(end).toISOString()
   current[2]+=dt
   if(field<current[3])current.splice(3,3,field,q.lat,q.lon)
  }else current=null
  if(series[0].length%200===0)progress((end-m.time)/(stop-m.time))
 }
 let total=(stop-m.time)/1000,r=radiation35(seconds,total,p)
 return {seconds,min,series,rows:rows.map(a=>a.map(v=>typeof v==='number'?+v.toFixed(3):v)),...r,
 metrics:[['候選區段',rows.length],['累計 min',(seconds/60).toFixed(2)],['時間占比',(100*seconds/total).toFixed(2)+'%'],['最低 μT',min.toFixed(2)],
 ['總游離劑量 rad(Si)',p.hot||p.cold?r.dose.toExponential(3):'待輸入劑量率'],
 ['翻轉期望次數',p.cross&&(p.flux||p.rest)?r.events.toExponential(3):'待輸入通量及截面'],
 ['至少一次機率',p.cross&&(p.flux||p.rest)?(100*r.prob).toPrecision(4)+'%':'未估算']],
 desc:'沿軌磁場及門檻（μT）。固定 2024 IGRF-14，南緯 60° 至北緯 5°、西經 100° 至東經 40° 內低於門檻列為 SAA 候選。區段依步長近似。磁場無法直接換算輻射量。區內外劑量率及粒子通量請填入相同屏蔽條件下的外部數據，0 代表該項不計。採單一有效截面及 Poisson 估算，僅供情境分析。',
 head:['進入 UTC','離開 UTC','秒','最低 μT','緯度','經度']}
}
registerLab(35,'SAA 與輻射',{hours:['任務時數',24,1,168],step:['取樣秒',30,10,120],cut:['磁場門檻 μT',23,1,60],
 hot:['區內 mrad(Si)/h',0,0,1e9],cold:['區外 mrad(Si)/h',0,0,1e9],flux:['區內粒子 /cm²/s',0,0,1e12],rest:['區外粒子 /cm²/s',0,0,1e12],cross:['翻轉截面 cm²/顆',0,0,100],count:['元件數量',1,1,1e6]},(...a)=>runPanel9(35,...a))
notes9.push('V35 · 以軌道沿線地磁低值標記南大西洋候選區段。劑量與翻轉依外部輸入，未提供粒子能譜。')
