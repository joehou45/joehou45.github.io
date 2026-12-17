'use strict'
// da/dt = -rho * Cd * A/m * sqrt(mu*a) in SI for a circular orbit.
function decay36(start,end,p,area,multiplier){
 let seconds=0
 for(let h=start;h>end;){
  let next=Math.max(end,h-.5),mid=(h+next)/2
  let rate=density13(mid)*multiplier*p.cd*area/p.mass*sqrt(MU*1e9*(R+mid)*1000)
  seconds+=(h-next)*1000/rate
  h=next
 }
 return seconds/(365.25*86400)
}
jobs9[36]=(m,p)=>{
 let s=m.sats[m.si],h=p.source?p.height:s.h
 if(!p.source&&s.e>.01)throw Error('僅支援偏心率 ≤ 0.01，請使用自訂等效圓軌道')
 if(!(h>=150&&h<=1000))throw Error('起始平均高度需為 150–1000 km')
 if(p.deploy<p.area)throw Error('展開後總面積須至少等於原截面')
 const date=y=>y>300?'超過 300 年':new Date(m.time+y*365.25*DAY).toISOString().slice(0,10)
 let cases=[.5,1,2].map(k=>{
  let free=decay36(h,120,p,p.area,k*p.rho),survives=free>p.ops
  let remaining=Math.max(0,free-p.ops)*p.area/p.deploy
  let need=Math.max(0,free-p.ops)*p.area/p.deadline
  let lo=120,hi=h
  for(let j=0;j<18;j++){
   let mid=(lo+hi)/2
   if(decay36(h,mid,p,p.area,k*p.rho)>p.ops)lo=mid
   else hi=mid
  }
  return {k,free,remaining,need,end:survives?(lo+hi)/2:120,life:survives?p.ops+remaining:free,
   result:!survives?'任務期不足':remaining<=p.deadline?'符合目標':'超出期限'}
 })
 let base=cases[1],rows=cases.map(x=>[x.k*p.rho,x.free.toFixed(3),x.end.toFixed(2),x.free>p.ops?x.remaining.toFixed(3):'—',x.free>p.ops?x.need.toPrecision(4):'—',date(x.life),x.result])
 return {cases,rows,head:['密度倍率','自然壽命 年','期末 km','期後 年','所需總 m²','到達 120 km UTC','判斷'],
 metrics:[['基準情境',base.result],['起始 km',h.toFixed(1)],['彈道係數 kg/m²',(p.mass/(p.cd*p.area)).toFixed(2)],['目標日期 UTC',date(p.ops+p.deadline)]],
 desc:'由任務時刻起算，先自然衰減，任務結束時切換至展開總面積。比較基準密度的 0.5、1、2 倍。截止年限自任務結束起算。僅為近圓軌道敏感度分析，未計推進、太陽週期或姿態變化。120 km 為計算終點，非落點預報或法規認證。'}
}
registerLab(36,'壽命與離軌',{source:['高度來源',0,['目前衛星平均高度','自訂圓軌道']],height:['自訂高度 km',500,150,1000],mass:['總質量 kg',1.33,.1,5000],area:['平均截面 m²',.01,.0001,100],cd:['阻力係數',2.2,.1,5],rho:['密度倍率',1,.01,100],ops:['剩餘任務年數',1,0,50],deploy:['期末總截面 m²',.04,.0001,500],deadline:['期後離軌目標 年',5,.01,100]},(...a)=>runPanel9(36,...a))
notes9.push('V36 · 延用 V13 分層大氣，以 0.5 km 中點積分到 120 km。維持原面積可模擬未展帆。')
