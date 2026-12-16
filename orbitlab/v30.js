'use strict'
// J2 draconitic revolutions per nodal day; compare same-direction tracks.
function repeat30(h,i,off,lat){
 let n=sqrt(MU/(R+h)**3),k=1.5*.00108262668*n*(R/(R+h))**2,c=cos(i*D)
 let turns=(n+k*(4*c*c-1))/(2*PI/86164.0905+k*c)
 let width=2*R*footprint(h,off),best,risk
 for(let q=1;q<=10;q++){
  let p=Math.round(turns*q),err=Math.abs(turns-p/q),spacing=2*PI*R*cos(lat*D)/Math.max(1,p)
  let drift=err*q*spacing*q
  let warn=err*q<.065&&spacing>width+drift
  let row={p,q,turns,width,spacing,drift,err,warn}
  if(!best||err<best.err)best=row
  if(warn&&!risk)risk=row
 }
 return risk||best
}
function band30(h,i,off,lat){
 let bands=[]
 for(let a=400;a<=800;a+=5){
  if(repeat30(a,i,off,lat).warn)continue
  if(bands.length&&bands.at(-1)[1]===a-5)bands.at(-1)[1]=a
  else bands.push([a,a])
 }
 return bands.filter(([a,b])=>b-a>=10).sort(([a,b],[c,d])=>Math.abs(a+b-2*h)-Math.abs(c+d-2*h)).slice(0,2).map(x=>x.join('–')).join('、')||'請增大離軸角'
}
function explain30(s,lat){
 let a=repeat30(s.h,s.i,s.cone,lat)
 return (a.warn?'⚠ 重複地軌可能漏拍':'未觸發共振警告')+' · '+a.turns.toFixed(4)+' 圈/節點日，約 '+a.p+' 圈 / '+a.q+' 天，幅寬 '+a.width.toFixed(0)+' km，軌距 '+a.spacing.toFixed(0)+' km。'+(a.warn?'建議掃描高度 km '+band30(s.h,s.i,s.cone,lat):'')
}
function editor30(o){
 let host=$('repeat30')
 if(!host)return
 let form=host.closest?.('form')
 if(!form)return
 function draw(){
  let read=(k,d)=>form.elements[k]?Number(form.elements[k].value):d
  let s={h:read('h',o.h),i:read('i',o.i),cone:read('cone',o.cone)},lat=site().lat
  host.textContent=s.h>=120&&s.h<=3000?'以目前站台緯度 '+lat.toFixed(2)+'° 估算。'+explain30(s,lat):'共振篩查限低軌'
 }
 form.addEventListener('input',draw);draw()
}
jobs9[30]=(m,p,progress)=>{
 let s=p.source?m.sats[m.si]:orbit29(p.h,p.lt,m.start,true,p)
 if(s.h>3000||s.e>.05)throw Error('請選擇近圓低軌衛星')
 let sat={...s,cone:p.off},a=repeat30(s.h,s.i,p.off,p.lat)
 let rows=[]
 for(let h=400;h<=800;h+=5){
  let i=p.source?s.i:orbit29(h,p.lt,m.start,true,p).i,x=repeat30(h,i,p.off,p.lat)
  rows.push([h,i.toFixed(2),x.turns.toFixed(4),x.p+'/'+x.q,x.width.toFixed(0),x.spacing.toFixed(0),x.warn?'漏拍風險':'—'])
 }
 let v=survey29({...sat,epoch:p.source?s.epoch:Date.UTC(2024,5,21),...(p.source?{}:orbit29(p.h,p.lt,Date.UTC(2024,5,21),true,p))},[{lat:p.lat,lon:p.lon,name:'目標'}],[],{...p,days:30,size:2,shot:1},labCfg(9,m))
 return {metrics:[['候選週期',a.p+' / '+a.q],['30 天最長白天間隔 h',v.gap.toFixed(2)],['可拍次數',v.shots]],desc:explain30(sat,p.lat)+' 以'+(p.source?'衛星曆元':'2024 夏至')+'起算。共振為幾何篩查，未警告仍可能不符合重訪需求。',head:['km','傾角 °','圈/日','P/Q','幅寬 km','軌距 km','風險'],rows,series:[rows.map(r=>+r[2])]}
}
registerLab(30,'軌跡共振',{source:['來源',0,['太陽同步','目前衛星']],h:['SSO 高度 km',550,400,800],lt:['降交地方時',12,0,23.99],lat:design29.lat,lon:design29.lon,off:['離軸 °',20,1,60],sunMin:design29.sunMin},(...a)=>runPanel9(30,...a))
