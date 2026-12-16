'use strict'
function fifo31(initial=0){
 let records=[],head=0,backlog=initial
 return {records,
  add(born,mb,dropped=0){
   if(mb+dropped>0)records.push({born,mb,dropped,left:mb,done:null})
  },
  send(t,mb,rate){
   let used=Math.min(backlog,mb);backlog-=used
   while(head<records.length&&mb-used>1e-9){
    let r=records[head],take=Math.min(r.left,mb-used)
    used+=take;r.left-=take
    if(r.left<1e-8){
     if(r.mb>0)r.done=t+1000*used/rate
     head++
    }
   }
  }}
}
function stats31(records,deadline,end){
 let values=[],late=0,pending=0,dropped=0,partial=0
 for(let r of records){
  let hours=((r.done??end)-r.born)/H
  dropped+=r.dropped
  if(r.dropped>0)partial++
  if(r.left>1e-8)pending++
  if(r.done!=null&&!r.dropped)values.push(hours)
  if(hours>deadline||r.dropped>0)late++
 }
 values.sort((a,b)=>a-b)
 let n=values.length,bins=Array(6).fill(0)
 for(let x of values)bins[[1,3,6,12,24].filter(h=>x>h).length]++
 return {records,count:records.length,pending,partial,dropped,late,bins,deadline,complete:n===records.length&&n>0,
  median:n?(values[(n-1)>>1]+values[n>>1])/2:null,p95:values[Math.ceil(n*.95)-1]??null,max:values.at(-1)??null}
}
params9.deadline=['交付上限 h',12,.1,168]
function latency31(root,d){
 if(!d)return
 let show=x=>x==null?'—':fixed(x,3),box=document.createElement('section')
 box.innerHTML='<h3>拍攝至下傳 · FIFO</h3>'+stats([['中位 h',show(d.median)],['P95 h',show(d.p95)],['最長 h',show(d.max)],['超時或有損失',d.count?fixed(d.late*100/d.count,1)+'%':'—']])+
 '<p>'+d.count+' 筆 · 待送 '+d.pending+' · 有損失 '+d.partial+' · 門檻 '+d.deadline+' h。每個拍攝步為一筆，分位數只計完整交付。待送未到期不列為超時。</p>'+
 ['≤1','1–3','3–6','6–12','12–24','>24'].map((x,i)=>'<div style="display:grid;grid-template-columns:70px 1fr 60px;gap:8px;align-items:center"><span>'+x+' h</span><progress style="width:100%" max="'+Math.max(1,...d.bins)+'" value="'+d.bins[i]+'"></progress>'+d.bins[i]+'</div>').join('')+'<button>逐筆交付 CSV</button>'
 box.querySelector('button').onclick=()=>csv('FIFO',[['created UTC','last byte UTC','delay h','accepted Mbit','dropped Mbit','pending Mbit'],...d.records.map(x=>[iso(x.born),x.done==null?'':iso(x.done),x.done==null?'':(x.done-x.born)/H,x.mb,x.dropped,x.left])])
 root.append(box)
}
jobs9[31]=(m,p,f)=>{
 let target=p.profile?m:fire9()
 if(!p.profile&&p.station)target.sites.splice(target.targetCount+p.station-1,1)
 return simulate9(target,{...labCfg(9,m),...p},null,f)
}
views9[31]=(root,r)=>{root.innerHTML='<p>使用 V9 的記錄器、電力與傳輸設定。移除站台比較只套用於 FIREYE。</p>';latency31(root,r.delivery)}
registerLab(31,'資料交付',{profile:['情境',0,['FIREYE','目前任務']],station:['FIREYE 站台',0,['兩站','移除 AGI HQ','移除 Fairbanks']],deadline:params9.deadline},(...a)=>runPanel9(31,...a))
