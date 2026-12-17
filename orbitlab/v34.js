'use strict'
// One-pass effective timing offset, with a separate oscillator intercept.
function observations34(text,mhz){
 let lines=text.trim().split(/\r?\n/).map(line=>line.split(',').map(x=>x.trim().replace(/^"([^"]*)"$/,'$1')).join(',')),base=mhz*1e6
 if(/^UTC,/i.test(lines[0]))lines.shift()
 if(lines.length<8||lines.length>600)throw Error('需要同一次過境的 8–600 筆資料')
 let last=-Infinity
 let a=lines.map((line,i)=>{
  let cols=line.trim().split(','),t=Date.parse(cols[0]),f=Number(cols.at(-1))
  if(![2,5].includes(cols.length)||!/^\d{4}-\d\d-\d\dT.*Z$/.test(cols[0])||!(t>last&&Math.abs(f-base)<base*.0003))throw Error('第 '+(i+1)+' 筆有誤，請檢查 UTC 遞增及接收頻率 Hz')
  last=t
  return [t,f]
 })
 let span=last-a[0][0]
 if(span<60000||span>1800000)throw Error('同次量測長度須為 1–30 分鐘')
 return a
}
function fit34(s,g,p,a){
 let mean=x=>x.reduce((u,v)=>u+v,0)/x.length
 function cost(dt){
  let model=a.map(([t])=>sample18(s,g,t-dt*1000,p.mhz).hz)
  let err=model.map((v,i)=>a[i][1]-v),bias=mean(err)
  return {dt,bias,rms:sqrt(mean(err.map(v=>(v-bias)**2))),model}
 }
 let raw=cost(0),best=raw
 function scan(c,step,count){
  for(let i=-count;i<=count;i++){
   let dt=c+i*step
   if(Math.abs(dt)>p.window)continue
   let x=cost(dt)
   if(x.rms<best.rms)best=x
  }
 }
 scan(0,1,p.window);scan(best.dt,.05,20)
 let {dt,bias,rms,model}=best
 if(Math.abs(dt)>=p.window-.05)throw Error('時間差達搜尋邊界，請檢查資料或增加搜尋範圍')
 if(Math.max(...model)-Math.min(...model)<100||a.some(([t])=>look(s,g,t-dt*1000).el < -1))throw Error('資料未涵蓋有效過境，請檢查地面站、軌道與時間')
 let spread=cost(dt+1).model.map((v,i)=>v-model[i]),avg=mean(spread)
 let sigma=Math.max(1,rms)/Math.max(1e-9,hypot(...spread.map(v=>v-avg)))
 let rows=a.map(([t,f],i)=>[new Date(t).toISOString(),f,raw.model[i],+(model[i]+bias).toFixed(2),+(f-model[i]-bias).toFixed(2)])
 let start=a.at(-1)[0]+1800000
 let next=passes(s,g,start,start+24*H).slice(0,5).map(w=>[w.rise,w.top,w.set].map(t=>new Date(t+dt*1000).toISOString()))
 return {dt,bias,rms,sigma,rows,next,raw:raw.rms}
}
jobs9[34]=(m,p)=>{
 let s=m.sats[m.si],g=m.sites[m.gi],a
 if(p.text)a=observations34(p.text,p.mhz)
 else{
  let w=passes(s,g,m.time,m.time+48*H).find(w=>w.sec>120&&w.sec<1800)
  if(!w)throw Error('48 小時內無適合示範的過境，請匯入量測')
  a=Array.from({length:51},(_,i)=>{
   let t=Math.round(w.rise+(w.set-w.rise)*i/50)
   return [t+4000,sample18(s,g,t,p.mhz).hz+120]
  })
 }
 return {...fit34(s,g,p,a),stale:s.model==='SGP4'&&Math.abs(a[0][0]-s.epoch)>7*DAY}
}
views9[34]=(root,r,p)=>{
 let ok=r.sigma<=2&&!r.stale&&r.rms<100
 root.innerHTML='<p class="amber">'+(p.text?'匯入 CSV，來源由使用者確認':'合成示範 · 延後 4 秒、偏頻 +120 Hz，非實測')+'</p>'+
 stats([['延後 s',fixed(r.dt,2)],['偏頻 Hz',fixed(r.bias,1)],['去偏 RMS Hz',fixed(r.raw,1)+' → '+fixed(r.rms,1)],['估算時間誤差 s',fixed(r.sigma,2)]])+
 '<p>相對載波 Hz · 量測 / 原預報 / 校正（Hz）</p>'+labCanvas('fit34',640,165)+
 (ok?'<h3>後續 24 小時 · 估計校正 UTC</h3>'+ (r.next.length?table(['進站','最高','出站'],r.next):'無過境'):'<p class="amber">曆元過遠、殘差過大或時間不確定，暫停外推。</p>')+
 '<p>僅平移預報時刻，沿用站台最低仰角，未套用遮罩。時鐘誤差亦會反映在結果，不改寫 TLE。</p><button id="res34">下載殘差 CSV</button>'
 labLine($('fit34'),[1,2,3].map(i=>r.rows.map(x=>x[i]-p.mhz*1e6)))
 $('res34').onclick=()=>csv('fit',[['UTC','rx_Hz','pred_Hz','fit_Hz','residual_Hz'],...r.rows])
}
registerLab(34,'都卜勒校時',{mhz:['下行 MHz',145.8,24,1766],window:['搜尋 ±秒',30,6,120]},(root,p,stop,active)=>{
 let box=document.createElement('section'),data=''
 box.innerHTML='<label>RTL-SDR 頻率紀錄 CSV<input type="file" accept=".csv,.txt" id="obs34"></label><p>UTC,rx_Hz · 例如 2026-12-14T02:00:00Z,145801230。請使用實際載波頻率，V18 預報只供測試。切頁清除。</p><button type="button">清除並示範</button>'
 let prev=$('labForm').querySelector('section')
 if(prev)data=prev.dataset.csv||''
 prev?.remove();$('labForm').append(box)
 let cancel=()=>{},seq=0
 stop(()=>{seq++;cancel()})
 function run(){
  cancel()
  box.dataset.csv=data
  runPanel9(34,root,{...p,text:data,window:Math.floor(p.window)},fn=>cancel=fn,active)
 }
 box.querySelector('button').onclick=()=>{seq++;data='';$('obs34').value='';run()}
 $('obs34').onchange=async e=>{
  let f=e.target.files[0];if(!f)return
  let id=++seq;cancel();data=box.dataset.csv=''
  if(!f.size||f.size>100000){root.textContent='請選擇 1–100000 bytes 的 CSV';return}
  try{
   let input=(await f.text()).trim()
   if(!active()||id!==seq)return
   if(!input)throw Error('空白 CSV')
   data=input;run()
  }catch(e){if(active()&&id===seq)root.textContent=e.message}
 }
 run()
})
notes9.push('V34 · 單次過境以最小平方同時擬合時間平移及固定頻偏。時間誤差為白雜訊近似。')
