'use strict'
// Receive-only presets. No inference about current transmitter activity.
const channels18=[
 ['自動辨識',0,''],['ISS SSTV',145.8,'FM · PD120'],['ISS UHF SSTV',437.55,'FM · PD120'],
 ['Meteor LRPT 主頻',137.9,'OQPSK 72k'],['Meteor LRPT 備頻',137.1,'OQPSK 72k'],
 ['SO-131 語音',436.888,'FM'],['ISS APRS',145.825,'AFSK 1200'],['自訂',0,'']
]
const params18={mode:['接收設定',0,channels18.map(x=>x[0])],mhz:['自訂 MHz',145.8,24,1766],mod:['自訂調變',0,['FM','FM · PD120','OQPSK 72k','OQPSK 80k','AFSK 1200','FSK','IQ']],hours:['預報時數',24,1,168],min:['最低仰角 °',10,0,89],clock:['預報起點',0,['目前 UTC','任務時間']]}
function profile18(s,p){
 let n=p.mode,number=s.a?.slice(2,7)
 if(!n)n=number==='25544'||/^ISS\b/i.test(s.name)?1:/METEOR[- ]?M/i.test(s.name)?3:/SO-131|UNNE-1B|HADES-E2/i.test(s.name)?5:7
 let [label,f,mod]=channels18[n]
 return {label,mhz:f||p.mhz,mod:mod||params18.mod[2][p.mod],unconfirmed:!p.mode&&n===7}
}
function sample18(s,g,t,mhz){
 let q=look(s,g,t),speed=look(s,g,t+500).range-look(s,g,t-500).range
 let dop=Math.round(-mhz*1e6*speed/299792.458)
 return {t,az:q.az,el:q.el,hz:Math.round(mhz*1e6)+dop,dop}
}
function plan18(m,p,progress=()=>{}){
 let s=m.sats[m.si],g={...m.sites[m.gi]},band=profile18(s,p)
 g.min=Math.max(g.min,p.min)
 let mask=m.curves?.mask?parse11(m.curves.mask,'mask'):null,start=Math.round(p.clock?m.time:Date.now()),end=start+p.hours*H
 let windows=passes(s,g,start,end),list=[]
 for(let [i,w] of windows.entries()){
  if(w.sec>7200)throw Error('連續可見超過兩小時，請縮短預報時數')
  let track=[]
  function finish(){
   if(track.length>=2){
    let top=track.reduce((u,v)=>u.el>=v.el?u:v)
    list.push({rise:track[0].t,set:track.at(-1).t,top:top.t,el:top.el,track})
   }
   track=[]
  }
  let times=new Set([Math.round(w.set),Math.round(w.top)])
  for(let t=Math.round(w.rise);t<w.set;t+=1000)times.add(t)
  for(let t of [...times].sort((a,b)=>a-b)){
   let q=sample18(s,g,t,band.mhz)
   if(mask&&q.el<mask14(mask,q.az))finish()
   else track.push(q)
  }
  finish();progress((i+1)/windows.length)
 }
 return {passes:list,start,end,band,station:g.name,min:g.min,name:s.name,id:s.a?.slice(2,7)||'',epoch:s.epoch,sim:s.model!=='SGP4'}
}
const local18=t=>new Date(t+8*H).toISOString().slice(5,19).replace('T',' ')
function valid18(r,v){return !!v&&!r.sim&&!r.band.unconfirmed&&Math.max(Math.abs(v.rise-r.epoch),Math.abs(v.set-r.epoch))<=7*DAY}
function render18(root,r,p,stop,extra){
 let s=structuredClone(sat()),g=structuredClone(site()),b=r.band
 root.innerHTML='<p>'+esc(r.name)+' · '+esc(r.station)+' · '+(r.sim?'模擬軌道':'TLE #'+esc(r.id))+' · 最低 '+fixed(r.min,1)+'°</p>'+
  stats([['接收 MHz',b.mhz],['調變',esc(b.mod)],['可見時段',r.passes.length]])+
  '<p class="amber">'+(b.unconfirmed?'無匹配頻率，請明確選擇設定。':'頻率為參考值，請依實際活動確認。')+'過境不代表正在發射。</p><div id="live18"></div>'+
  '<label>過境時段（台灣時間 UTC+8）'+select('pass18',r.passes.map((v,i)=>[i,local18(v.rise)+' – '+local18(v.set)+' · '+fixed(v.el,1)+'°']),0)+'</label><div id="plot18"></div><div id="extra18"></div>'
 function liveTick(){
  let t=p.clock?r.start:Date.now(),q=sample18(s,g,t,b.mhz)
  $('live18').innerHTML='<p>'+(p.clock?'任務時間':'現在')+' · '+local18(t)+' · 方位 '+fixed(q.az,1)+'° · 仰角 '+fixed(q.el,1)+'°</p>'+stats([['都卜勒 Hz',q.dop],['建議調諧 Hz',q.hz]])+(Math.abs(t-r.epoch)>7*DAY?'<p class="amber">距軌道曆元超過七天</p>':'')
 }
 liveTick()
 let id=setInterval(liveTick,1000),dispose=()=>{}
 stop(()=>{clearInterval(id);dispose()})
 function draw(){
  dispose();dispose=()=>{}
  let v=r.passes[+$('pass18').value]
  $('extra18').innerHTML=''
  if(!v){$('plot18').textContent='此期間沒有符合條件的過境。可增加預報時數或調整地面站。';return}
  $('plot18').innerHTML='<p>都卜勒偏移 Hz · '+fixed((v.set-v.rise)/1000,0)+' 秒</p>'+labCanvas('freq18',640,145)+'<button id="csv18">逐秒 UTC CSV</button> '+(!valid18(r,v)?'<span class="amber">僅供預覽，請檢查軌道曆元或頻率。</span>':'')
  labLine($('freq18'),[v.track.map(x=>x.dop)])
  $('csv18').onclick=()=>csv('pass',[['UTC','az_deg','el_deg','doppler_Hz','rx_Hz'],...v.track.map(x=>[iso(x.t),x.az,x.el,x.dop,x.hz])])
  if(extra)dispose=extra($('extra18'),r,v,p)||(()=>{})
 }
 $('pass18').onchange=draw;draw()
}
jobs9[18]=plan18
views9[18]=render18
registerLab(18,'接收地面站',params18,(...a)=>runPanel9(18,...a))
notes9.push('V18 · 逐秒過境與一階都卜勒。採用地面站及面板中較高的最低仰角，再套用 V14 遮罩。調諧值來自斜距變化率，未計接收機晶振誤差。')
