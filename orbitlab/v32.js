'use strict'
const massParts32=[['結構',1.6,5],['電源',2,10],['姿控',1.2,10],['電腦',.2,10],['通訊',.5,10],['酬載',2.5,15],['線材及其他',.6,20]]
const params32={profile:['情境',0,['FIREYE','目前任務']],phase:['設計階段',0,['概念','PDR','CDR','交付']],limit:['質量上限 kg',12,.01,10000],linkMin:['鏈路目標 dB',3,.1,30],factor:['拍攝時間倍率',2,.1,100]}
massParts32.forEach(([name,kg,mg],i)=>{
 params32['kg'+i]=[name+' kg',kg,0,1000]
 params32['reserve'+i]=[name+' 成熟度加成 %',mg,0,100]
})
function policy32(i){
 return {mass:[25,20,10,0][i],power:[30,20,15,5][i],band:['25–30% / ≥30%','20% / 20–25%','10–15% / 15%','0–5% / 5–10%'][i]}
}
function mass32(p){
 let rows=massParts32.map(([name],i)=>[name,p['kg'+i],p['reserve'+i],p['kg'+i]*(1+p['reserve'+i]/100)])
 let total=rows.reduce((a,r)=>a+r[3],0)
 if(!total)throw Error('請輸入子系統質量')
 return {rows,total,margin:100*(p.limit/total-1)}
}
function sensitivity32(x,k){
 let load=x.base.watts+(k-1)*x.camera
 return {load,power:100*(x.generation/Math.max(load,1e-10)-1),data:x.base.capacity-x.base.created*k}
}
function range32(h,cone,elev){
 let a=R+h,e=elev*D,b=Math.min(cone*D,asin(R/a))
 return Math.min(a*cos(b)-sqrt(Math.max(0,R**2-(a*sin(b))**2)),sqrt(a*a-(R*cos(e))**2)-R*sin(e))
}
function budgets32(m,p,progress=()=>{}){
 let a =p.profile?m:fire9(),s=a.sats[a.si],cfg={...labCfg(9,m),profile:p.profile},pol=policy32(p.phase)
 if(p.profile)orbit24(s)
 let stations=a.targetCount?a.sites.slice(a.targetCount):[a.sites[a.gi]]
 if(!stations.length)throw Error('需要至少一座接收站')
 let r=cfg.couple?coupled11(a,{...labCfg(11,m),...cfg,startTemp:cfg.thermalStart},progress):simulate9(a,cfg,null,progress)
 let base=r.budget,delivery=r.delivery,gen=0,prev=r.start
 for(let [i,t] of r.channels.t.entries()){gen+=r.channels.pv[i]*(t-prev);prev=t}
 gen/=r.end-r.start
 let generation=p.profile?gen:annual11({...labCfg(11,m),area:cfg.area,cell:cfg.cell}).min
 let range=Math.max(...stations.map(g=>range32(s.h,cfg.dcone,g.min)))
 let links=stations.map(g=>{
  let km=range32(s.h,cfg.dcone,g.min),el=asin(clamp(((R+s.h)**2-R**2-km**2)/(2*R*km),0,1))/D
  let q=jobs9[14]({...a,gi:a.sites.indexOf(g),curves:m.curves},{...labCfg(14,m),rate:cfg.rate,range:km,el})
  return {...q,km,name:g.name}
 })
 let link=links.sort((u,v)=>u.margin-v.margin)[0],mass=mass32(p)
 let x={mass:mass.margin,parts:mass.rows,total:mass.total,base,delivery,peak:r.peak/8000,margin:link.margin,eb:link.eb,station:link.name,range,km:link.km,generation,gen,actual:r.actualW,pol,limit:p.limit,linkMin:p.linkMin,overflow:r.overflow,short:r.short,camera:base.created*8000/cfg.img/86400*cfg.camera}
 let baseline=sensitivity32(x,1)
 x.power=baseline.power
 let dataLimit=base.created?base.capacity/base.created:Infinity,powerLimit=x.camera?(generation/(1+pol.power/100)-base.watts)/x.camera+1:Infinity
 x.breakAt=Math.max(0,Math.min(dataLimit,powerLimit))
 x.first=!isFinite(x.breakAt)?'無':dataLimit<=powerLimit?'資料':'功率'
 let ratios=[['質量',(1+x.mass/100)/(1+pol.mass/100)],['功率',(1+x.power/100)/(1+pol.power/100)],['鏈路',10**((link.margin-p.linkMin)/10)],['資料',dataLimit]]
 x.tight=ratios.sort((a,b)=>a[1]-b[1])[0][0]
 x.ratios=ratios
 x.warnings=[]
 if(!delivery.complete||delivery.late)x.warnings.push('資料未全部如期交付')
 if(r.short>.00001)x.warnings.push('時間軸缺電')
 if(!r.budget.capacity||!link.visible)x.warnings.push('缺少可用鏈路或邊緣遭遮蔽')
 if(!base.created)x.warnings.push('無成像時段')
 return x
}
jobs9[32]=budgets32
views9[32]=(root,x,p)=>{
 const f=(n,k=2)=>Number.isFinite(n)?fixed(n,k):'—'
 let verdict=(v,t)=>v>=t?'達標':'不足',d=x.delivery
 let rows=[1,2,p.factor,x.breakAt].filter(Number.isFinite).filter((v,i,a)=>a.indexOf(v)===i).sort((a,b)=>a-b).map(k=>{
  let a=sensitivity32(x,k)
  return [f(k,3),f(a.load),f(a.power)+'%',f(a.data,3),a.data< -1e-8?'資料不足':a.power<x.pol.power-1e-8?'功率不足':'未超限']
 })
 let tables=[
 ['質量 · '+verdict(x.mass,x.pol.mass),['項目','kg','加成 %','含加成 kg'],[...x.parts.map(a=>[...a.slice(0,3),f(a[3],3)]),['合計',f(x.total,3),'上限 '+x.limit,'餘裕 '+f(x.mass,1)+'%']]],
 ['功率 · '+verdict(x.power,x.pol.power),['發電基準 W','窗口負載 W','時間軸發電 / 負載 W','餘裕'],[[f(x.generation),f(x.base.watts,3),f(x.gen)+' / '+f(x.actual),f(x.power,1)+'%']]],
 ['鏈路 · '+verdict(x.margin,p.linkMin),['最弱站','邊緣 / 最遠 km','Eb/N₀ dB','餘裕 / 目標 dB'],[[x.station,f(x.km,1)+' / '+f(x.range,1),f(x.eb,3),f(x.margin)+' / '+p.linkMin]]],
 ['資料 · '+(x.base.created<=x.base.capacity&&d.complete&&!d.late?'達標':'待改善'),['產生 / 可傳 GB/日','峰值 GB','上限 Mbps','P95 / 最長 h','逾時或損失 / 待送'],[[f(x.base.created,3)+' / '+f(x.base.capacity,3),f(x.peak,3),x.base.limit,f(d.p95)+' / '+f(d.max),d.late+' / '+d.pending]]],
 ['拍攝時間敏感度',['倍率','負載 W','功率餘裕','剩餘 GB/日','判定'],rows]]
 root.innerHTML=stats([['最緊預算',x.tight],['加長拍攝先受限',x.first],['臨界倍率',f(x.breakAt,3)]])+
 '<p>質量 / 功率參考 '+x.pol.band+'，取下限。最緊預算依可用量與需求量比值排序。'+(p.profile?'採時間軸平均發電。質量沿用面板輸入，預設為 6U，請依衛星調整。':'採 B5 最低日均發電。')+'鏈路使用 V14 參數和 V9 速率、圓軌道視場邊緣。倍率僅線性推估容量與負載，不重排通聯。</p>'+
 '<p class="amber">'+x.warnings.map(esc).join(' · ')+'</p>'+tables.map(([k,h,r])=>'<h3>'+esc(k)+'</h3>'+table(h,r)).join('')+'<button id="budgetCSV">匯出預算 CSV</button>'
 $('budgetCSV').onclick=()=>csv('budgets',tables.flatMap(([k,h,r])=>[[k],h,...r,[]]))
}
registerLab(32,'四大預算',params32,(...a)=>runPanel9(32,...a))
