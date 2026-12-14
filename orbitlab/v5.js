'use strict'
const bands5=[137.1,145.8,437,2250]
function gain5(p,el){
 let a=el*D
 return [2+10*Math.log10(.35+.65*sin(a)**2),2.15+20*Math.log10(Math.max(.013,cos(a))),12+20*Math.log10(Math.max(.015,cos((el-p.point)*D))**5)][p.antenna]
}
function rf5(s,g,t,p,rf){
 let l=look(s,g,t),rate=look(s,g,t+500).range-look(s,g,t-500).range
 let freq=p.custom||bands5[p.band],hz=freq*1e6*(1-rate/299792.458)
 let wall=Math.abs(wrap(l.az-p.az))<=p.width/2?p.wall:0
 let gain=gain5(p,l.el),rx=link({...rf,freq,gr:gain},l.range).rx
 let snr=rx+174-10*Math.log10(1000*p.bw)-p.nf,eb=snr+10*Math.log10(p.bw/p.kbps)
 // Coherent BPSK in AWGN, approximate Gaussian tail.
 let x=sqrt(2*10**(eb/10)),u=1/(1+.2316419*x)
 let ber=.39894228*Math.exp(-x*x/2)*u*(.31938153+u*(-.356563782+u*(1.781477937+u*(-1.821255978+u*1.330274429))))
 let ok=l.el>=Math.max(g.min,p.terrain,wall)&&eb>=p.req&&rx>=rf.sensitivity
 return {...l,hz,dop:hz-freq*1e6,rx,snr,eb,ber,ok,t,mbps:ok?p.kbps/8000*p.eff/100:0}
}
function schedule5(m,p,start,end,groups=m.sites){
 let s=m.sats[m.si],timeline=new Map,visits=[]
 for(let g of groups)for(let v of passes(s,g,start,end)){
  let visit={...v,g,mb:0,track:[]}
  visits.push(visit)
  for(let t=start+Math.ceil((v.rise-start)/5000)*5000;t<v.set;t+=5000){
   let r=rf5(s,g,t,p,m.rf)
   visit.track.push(r)
   if(r.ok&&(!timeline.has(t)||timeline.get(t).eb<r.eb))timeline.set(t,{...r,visit})
  }
  if(!visit.track.length)visit.track.push(rf5(s,g,v.top,p,m.rf))
 }
 let slots=[]
 for(let [t,r] of [...timeline.entries()].sort((a,b)=>a[0]-b[0])){
  let end=Math.min(t+5000,r.visit.set),mb=r.mbps*(end-t)/1000
  r.visit.mb+=mb
  let last=slots.at(-1)
  if(last&&last.end===t&&last.visit===r.visit){last.end=end;last.mb+=mb}
  else slots.push({start:t,end,mb,visit:r.visit})
 }
 return {visits:visits.sort((a,b)=>a.rise-b.rise),slots}
}
function sky5(c,track,p){
 let g=c.getContext('2d');g.clearRect(0,0,640,300);g.font='14px sans-serif'
 for(let j=0;j<2;j++){
  let x=160+j*320;g.strokeStyle='#345067';g.fillStyle='#b3c9de'
  for(let r of [38,76,114]){g.beginPath();g.arc(x,145,r,0,PI*2);g.stroke()}
  g.beginPath();g.moveTo(x,30);g.lineTo(x,260);g.moveTo(x-114,145);g.lineTo(x+114,145);g.stroke()
  g.fillText(j?'天頂':'N',x-7,23);g.fillText(j?'地平':'E',x+119,150)
  g.fillText(j?'方向圖 · 外圈 15 dBi / 每圈 10 dB':'天空圖 · 綠色可用 / 橘色排除',x-104,289)
 }
 for(let r of track){
  let d=114*(1-r.el/90)
  g.fillStyle=r.ok?'#5ef4ce':'#ffad59';g.beginPath();g.arc(160+d*sin(r.az*D),145-d*cos(r.az*D),2.5,0,PI*2);g.fill()
 }
 g.beginPath();g.strokeStyle='#ad98ff';g.lineWidth=2
 for(let a=-90;a<=90;a++){let r=clamp((gain5(p,90-Math.abs(a))+15)*3.8,0,114);g.lineTo(480+r*sin(a*D),145-r*cos(a*D))}
 g.stroke()
}
function receiver5(track){
 return '# pip install pyrtlsdr   (requires librtlsdr)\nimport sys, time\nplan = '+JSON.stringify(track.filter(x=>x.ok).map(x=>[x.t/1000,Math.round(x.hz)]))+'\n'+`if "--receive" not in sys.argv:
    print("UTC Unix seconds, center frequency in Hz", plan)
    raise SystemExit
from rtlsdr import RtlSdr
radio = RtlSdr()
try:
    radio.sample_rate = 1024000
    for when, hz in plan:
        if time.time() > when + 5:
            continue
        time.sleep(max(0, when-time.time()))
        radio.center_freq = hz
        print(time.time(), radio.center_freq, abs(radio.read_samples(8192)).mean())
finally:
    radio.close()
`
}
registerLab(5,'通訊',{band:['接收頻段',2,['137.1 MHz','145.8 MHz','437 MHz','S · 2250 MHz']],custom:['自訂 MHz，0 用預設',0,0,10000],antenna:['地面天線',0,['QFH','垂直 Dipole','Yagi 自動方位']],point:['Yagi 固定仰角 °',40,0,90],bw:['頻寬 kHz',25,.1,100000],kbps:['位元率 kbps',9.6,.01,100000],nf:['雜訊指數 dB',3,0,50],req:['最低 Eb/N0 dB',8,-10,100],eff:['有效酬載 %',80,0,100],terrain:['地形仰角 °',0,0,90],az:['建物方位 °',180,0,360],width:['遮蔽寬度 °',45,0,360],wall:['建物仰角 °',0,0,90],hours:['向後預測 h',24,1,72]},(root,p,stop)=>{
 let {visits,slots}=schedule5(mission,p,mission.time,mission.time+p.hours*H)
 root.innerHTML='<p id="now5"></p><p>沿用任務發射功率、增益、損失與接收門檻。各站共用遮罩及理想方向圖，BPSK 白雜訊模型。每 5 秒選可用站中 Eb/N0 最高者。</p>'+(visits.length?select('visit5',visits.map((v,i)=>[i,v.g.name+'　'+stamp(v.rise)+'　'+fixed(v.mb,3)+' MB 排定']),0)+labCanvas('sky5')+'<b>Doppler · Hz</b>'+labCanvas('dop5',640,155)+'<input type="range" id="pos5" aria-label="過站取樣" min="0"><div id="read5"></div><div class="labBar"><button id="csv5">過站 CSV</button><button id="rtl5">RTL-SDR 接收腳本</button></div><p>Python 預設僅列出所選過站的可用頻率，加 --receive 依 UTC 調諧並取樣。需 pyrtlsdr 及相容接收器。</p>':'預測期間無過站')+'<h3>自動排程　'+fixed(slots.reduce((n,x)=>n+x.mb,0),3)+' MB</h3>'+table(['地面站','開始 UTC','結束 UTC','MB'],slots.map(x=>[x.visit.g.name,stamp(x.start),stamp(x.end),fixed(x.mb,4)]))
 function live(){let r=rf5(sat(),site(),Date.now(),p,mission.rf);$('now5').textContent='現在 · '+site().name+'　'+fixed(r.hz/1e6,6)+' MHz　'+fixed(r.el,1)+'°　'+(r.ok?'可用':'不可用')}
 live();let timer=setInterval(live,1000);stop(()=>clearInterval(timer))
 if(!visits.length)return
 function draw(){
  let v=visits[+$('visit5').value],rows=v.track
  sky5($('sky5'),rows,p);labLine($('dop5'),[rows.map(r=>r.dop)])
  let slider=$('pos5');slider.max=rows.length-1;slider.value=Math.floor(rows.length/2)
  slider.oninput=()=>{let r=rows[+slider.value];$('read5').innerHTML=stats([['UTC',clock(r.t)],['Hz',Math.round(r.hz)],['SNR dB',fixed(r.snr)],['Eb/N0 dB',fixed(r.eb)],['BER',r.ber.toExponential(2)],['可用容量',fixed(rows.reduce((a,x)=>a+x.mbps*Math.min(5,(v.set-x.t)/1000),0),4)+' MB']])};slider.oninput()
  $('csv5').onclick=()=>csv('radio',[Object.keys(rows[0]),...rows.map(Object.values)])
  $('rtl5').disabled=!rows.some(x=>x.ok)||rows.some(x=>x.hz>1766e6||x.hz<24e6)
  $('rtl5').onclick=()=>download('orbitlab_rx.py',receiver5(rows),'text/plain')
 }
 $('visit5').onchange=draw;draw()
})
