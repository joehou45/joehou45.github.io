'use strict'
// Reference loads, never flight telemetry. Battery energy is stored internally in Wh.
const epsBase={mode:'sun',area:80,angle:0,cell:29,mppt:90,packV:7.4,mah:2200,initial:80,reserve:20,charge:94,discharge:92,
 limitIn:5,limitOut:12,obc:.55,base:.35,payload:1.2,duty:10,tx:2.5}
const powerFields={
 area:['有效電池片總面積 (cm²)',0,20000],angle:['固定偏角 (°)',0,180],cell:['光電轉換效率 (%)',0,100],mppt:['MPPT 效率 (%)',0,100],
 packV:['電池組標稱電壓 (V)',.1,100],mah:['電池組容量 (mAh)',1,1000000],initial:['起始電量 (%)',0,100],reserve:['低電量警戒 (%)',0,100],
 charge:['充電效率 (%)',1,100],discharge:['放電效率 (%)',1,100],limitIn:['最大充電輸入 (W)',0,10000],limitOut:['最大放電輸出 (W)',0,10000],
 obc:['OBC 常態功耗 (W)',0,10000],base:['其餘常態功耗 (W)',0,10000],payload:['酬載開啟增量 (W)',0,10000],duty:['每 10 分鐘運作 (%)',0,100],tx:['過站發射增量 (W)',0,10000]}
const arrangements=[['sun','追日 · 正對太陽'],['fixed','固定太陽偏角'],['zenith','單面 · 背向地球'],['sides','四側板 · 等面積對地穩定']]
function epsCheck(p){
 if(!p||!arrangements.some(([v])=>v===p.mode))throw Error('太陽能板模式不正確')
 for(let [k,[label,lo,hi]] of Object.entries(powerFields))if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi)throw Error('請檢查'+label)
 return p
}
function illumination(s,t,p,precise=false){
 let {position:r,velocity:v}=inertial(s,t),q=sun(t),l=q.lon*D+gmst(t),b=q.lat*D
 let dir={x:cos(l)*cos(b),y:sin(l)*cos(b),z:sin(b)}
 let dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z
 let cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x})
 let {state,fraction}=lightGeometry(r,dir,precise?"cone":"cylinder"),eclipse=state!==0
 if(state===2)return {eclipse,gain:0,penumbra:false}
 let gain=1
 if(p.mode==='fixed')gain=Math.max(0,cos(p.angle*D))
 if(p.mode==='zenith')gain=Math.max(0,dot(r,dir)/norm(r))
 if(p.mode==='sides'){
  let normal=cross(r,v),along=cross(normal,r)
  gain=(Math.abs(dot(dir,normal))/norm(normal)+Math.abs(dot(dir,along))/norm(along))/4
 }
 return {eclipse,gain:fraction*clamp(gain,0,1),penumbra:state===1}
}
function batteryStep(stored,capacity,p,pv,load,h){
 let net=pv-load,etaC=p.charge/100,etaD=p.discharge/100
 let input=Math.max(0,Math.min(net,p.limitIn,(capacity-stored)/(etaC*h)))
 let output=Math.max(0,Math.min(-net,p.limitOut,stored*etaD/h))
 let next=clamp(stored+(input*etaC-output/etaD)*h,0,capacity)
 return {stored:next,battery:input-output,unused:Math.max(0,net-input),short:Math.max(0,-net-output),
 loss:input*(1-etaC)+output*(1/etaD-1)}
}
function simulateEPS(s,p,start,end,windows,precise=false){
 epsCheck(p)
 let cap=p.packV*p.mah/1000,energy=cap*p.initial/100,low=p.initial,firstLow=p.initial<=p.reserve?start:null,firstGap=null
 let generated=0,demand=0,unused=0,unserved=0,losses=0,dark=0,transmit=0,series=[]
 let peak=1361*p.area/10000*p.cell/100*p.mppt/100
 let step=10000,contact=0
 let light=precise?lightWindows(s,start,end):null
 let parts=light?[...light.penumbra,...light.umbra].sort((a,b)=>a[0]-b[0]):shadowWindows(s,start,end,{legacy:true})
 let shadows=unionIntervals(parts),shade=0
 for(let t=start;t<end;){
  while(contact<windows.length&&t>=windows[contact].set)contact++
  while(shade<parts.length&&t>=parts[shade][1])shade++
  let link=windows[contact],tx=!!link&&t>=link.rise,edge=link?(tx?link.set:link.rise):end
  let shadow=parts[shade],edgeS=shadow?(t>=shadow[0]?shadow[1]:shadow[0]):end
  let cycle=600000,phase=(t-start)%cycle,active=Math.round(cycle*p.duty/100)
  let next=Math.min(t+(precise&&shadow&&t>=shadow[0]&&shadow[1]-shadow[0]<60000?1000:step),end,edge,edgeS,t+(phase<active?active:cycle)-phase)
  if(!(next>t))throw Error('時間區段錯誤')
  let mid=(next+t)/2,h=(next-t)/H,{eclipse,gain,penumbra}=illumination(s,mid,p,precise)
  let load=p.obc+p.base+(phase<active?p.payload:0)+(tx?p.tx:0)
  let pv=peak*gain,flow=batteryStep(energy,cap,p,pv,load,h)
  let soc=energy/cap*100,after=flow.stored/cap*100
  if(firstLow===null&&after<=p.reserve)firstLow=t+(next-t)*clamp((soc-p.reserve)/(soc-after),0,1)
  if(firstGap===null&&flow.short>1e-8){
   let deficit=load-pv
   firstGap=deficit>p.limitOut?t:t+energy*p.discharge/100/deficit*H
  }
  low=Math.min(low,after)
  if(eclipse)dark+=h
  if(tx)transmit+=h
  generated+=pv*h;demand+=load*h;losses+=flow.loss*h;unused+=flow.unused*h;unserved+=flow.short*h
  series.push({t,next,pv,load,soc,after,wh:energy,tx,eclipse,penumbra,gain,...flow})
  energy=flow.stored;t=next
 }
 return {series,cap,energy,peak,generated,demand,unused,unserved,losses,dark,transmit,low,firstLow,firstGap,start,end,final:100*energy/cap,shadows}
}
function epsAt(result,t){
 let a=result.series,l=0,r=a.length-1
 while(l<r){let i=(l+r)>>1;if(a[i].next<=t)l=i+1;else r=i}
 let pt=a[l],f=clamp((t-pt.t)/(pt.next-pt.t),0,1)
 return {...pt,soc:pt.soc+(pt.after-pt.soc)*f,wh:pt.wh+(pt.stored-pt.wh)*f}
}
let powerCache=null,powerTime=0
function powerFor(i){
 let s=mission.sats[i],g=site(),p=s.eps||epsBase
 let key=JSON.stringify([s,g,p,mission.start,mission.hours,mission.preciseLight])
 if(powerCache?.key!==key){
  let w=i===mission.si?events:passes(s,g,mission.start,endTime())
  powerCache={key,result:simulateEPS(s,p,mission.start,endTime(),w,mission.preciseLight===true)}
 }
 return powerCache.result
}
function epsGraph(r,p){
 let x=t=>50+786*(t-r.start)/(r.end-r.start),y=f=>115-97*f/100
 let hi=Math.max(1,...r.series.slice(0,100).map(q=>q.load),p.obc+p.base+p.payload+p.tx,r.peak)
 hi=Math.ceil(hi*2)/2
 let w=v=>251-100*v/hi
 let str='<svg class="epsPlot" viewBox="0 0 885 283" role="img" aria-label="電池電量、發電與負載歷程，灰色為地影"><g font-size="12" fill="#9dacc0" font-family="monospace">'
 for(let [l,h] of r.shadows)str+='<rect x="'+x(l)+'" width="'+(x(h)-x(l))+'" y="13" height="240" fill="#98aece" opacity=".13"/>'
 for(let n of [0,.5,1])for(let [u,label] of [[y(n*100),n*100+'%'],[w(hi*n),fixed(n*hi,1)+'W']])str+='<path d="M50 '+u+'H836" stroke="#293545"/><text x="44" text-anchor="end" y="'+(u+4)+'">'+label+'</text>'
 for(let i=0;i<=5;i++){
 let t=r.start+(r.end-r.start)*i/5
 str+='<text x="'+x(t)+'" text-anchor="middle" y="272">'+(r.end-r.start>DAY?stamp(t).slice(0,11):clock(t).slice(0,5))+'</text>'
 }
 str+='<path stroke="#ff8796" d="M50 '+y(p.reserve)+'H836" stroke-dasharray="5 5"/>'
 // Keep local extrema, including short radio loads, when reducing long histories.
 for(let [k,fn,c] of [['soc',y,'#42e5c5'],['pv',w,'#ffbf59'],['load',w,'#b5a1ff']]){
  let pts=[],step=Math.ceil(r.series.length/1150)
  for(let j=0;j<r.series.length;j+=step){
   let a=r.series.slice(j,j+step),lo=a[0],high=a[0]
   for(let z of a){if(z[k]<lo[k])lo=z;if(z[k]>high[k])high=z}
   for(let z of [...new Set([a[0],lo,high,a[a.length-1]])].sort((a,b)=>a.t-b.t))pts.push(fixed(x(z.t),2)+','+fixed(fn(z[k]),2))
  }
  pts.push('836,'+fixed(fn(k==='soc'?r.final:r.series.at(-1)[k]),2))
  str+='<polyline fill="none" stroke="'+c+'" stroke-width="1.8" points="'+pts.join(' ')+'"/>'
 }
 return str+'<path id="epsCursor" d="M0 10V253" stroke="#f0f7ff" stroke-width="1.2"/></g></svg>'
}
function powerRead(t){
 let r=powerCache.result;powerTime=clamp(t,r.start,r.end)
 let z=epsAt(r,powerTime)
 $('epsCursor').setAttribute('transform','translate('+(50+786*(powerTime-r.start)/(r.end-r.start))+' 0)')
 $('epsPoint').innerHTML='<b>'+stamp(powerTime)+' UTC</b> · '+(z.penumbra?'半影':z.eclipse?'地影':'日照')+(z.tx?' · 發射':'')+' · 電量 '+fixed(z.soc,1)+'%（'+fixed(z.wh)+' Wh） · 發電 '+fixed(z.pv)+' W · 負載 '+fixed(z.load)+' W · '+(z.short>1e-8?'缺電 '+fixed(z.short)+' W':Math.abs(z.battery)<1e-6?'待機':(z.battery>0?'充電 ':'放電 ')+fixed(Math.abs(z.battery))+' W')
 $('epsSlider').value=powerTime-r.start
}
function epsDisplay(){
 let s=sat(),p=s.eps||epsBase,r=powerFor(mission.si)
 let tone=r.firstGap!==null?'bad':r.firstLow!==null?'warn':'ok'
 let notice=tone==='bad'?'首次供電不足 '+stamp(r.firstGap)+' UTC，累計缺電 '+fixed(r.unserved,3)+' Wh':tone==='warn'?'電量觸及警戒值 '+p.reserve+'% · '+stamp(r.firstLow)+' UTC':'全程供電足夠，電量高於 '+p.reserve+'% 警戒值'
 let html='<div class="selectors">'+select('powerSat',mission.sats.map((s,i)=>[i,s.name]),mission.si)+select('powerSite',mission.sites.map((g,i)=>[i,g.name]),mission.gi)+btn('epsSettings','電力設定','sliders-horizontal','primary')+'</div>'
 html+='<div class="sub" style="margin-top:10px">'+(s.eps?'自訂':'1U 範例')+' · '+esc(arrangements.find(x=>x[0]===p.mode)[1])+' · '+p.area+' cm² · '+fixed(r.cap)+' Wh · '+mission.hours+' h · 使用所選軌道，非實測遙測</div>'
 html+=lightControl('power')+stats([['最低電量',fixed(r.low,1)+'%'],['結束電量',fixed(r.final,1)+'%'],['累計發電',fixed(r.generated)+' Wh'],['需求電量',fixed(r.demand)+' Wh']])
 html+='<div class="epsStatus '+tone+'">'+notice+'</div><div class="epsLegend"><span>電池 SOC</span><span>發電</span><span>負載</span><span>地影</span><span>警戒值</span></div>'
 html+='<div id="epsChart">'+epsGraph(r,p)+'</div><input aria-label="電力模擬時間" id="epsSlider" type="range" min="0" max="'+(r.end-r.start)+'" step="1"><div id="epsPoint"></div>'
 html+='<div class="sub">地影 '+fixed(r.dark*60,1)+' 分鐘 · 發射 '+fixed(r.transmit*60,1)+' 分鐘 · 未利用電能 '+fixed(r.unused)+' Wh · 電池損耗 '+fixed(r.losses)+' Wh</div>'
 html+='<div class="actions">'+btn('time','模擬時間','clock','secondary')+btn('epsCSV','匯出 CSV','download','secondary')+btn('epsJump','定位至此時刻','crosshair','primary')+'</div>'
 show('CubeSat 電力模擬',html,true)
 $('powerSat').onchange=e=>{mission.si=+e.target.value;kind='sat';refresh();epsDisplay()}
 $('powerSite').onchange=e=>{mission.gi=+e.target.value;refresh();epsDisplay()}
 $('epsSlider').oninput=e=>powerRead(r.start+Number(e.target.value))
 $('epsChart').onpointerdown=e=>{let b=e.currentTarget.querySelector('svg').getBoundingClientRect();powerRead(r.start+((e.clientX-b.left)/b.width*885-50)/786*(r.end-r.start))}
 powerRead(mission.time)
}
function epsSettings(original=sat().eps||epsBase){
 let p=original
 let html='<div class="sub">設定套用於 '+esc(sat().name)+' 的軌道。以下均為可調整的設計假設，請以硬體實測值替換。</div><div class="tabs" style="margin-top:12px">'+btn('epsPreset','1U 低功耗','','secondary','basic')+btn('epsPreset','CM4 + STM32 範例','','secondary','cm4')+'</div>'
 let f='<div class="span epsSection">太陽能板</div><label class="span">朝向'+select('mode',arrangements,p.mode)+'</label>'
 for(let [k,[label,min,max]] of Object.entries(powerFields)){
  if(k==='packV')f+='<div class="span epsSection">電池組與功率限制</div>'
  if(k==='obc')f+='<div class="span epsSection">耗電與任務排程</div>'
  f+=field(k,label,p[k],'number',min,max)
 }
 f+='<div class="span sub">面積為全部有效電池片面積。四側板模式將總面積均分，固定偏角只適用於固定模式。過站全程額外計入發射功耗。警戒值只提醒，不會切斷電源。設定可隨任務儲存。</div>'
 show('電力設定',html+form(f,'套用並計算',btn('power','返回結果','','secondary')),true,d=>{
  let next={mode:d.mode}
  for(let k in powerFields)next[k]=+d[k]
  sat().eps=epsCheck(next);epsDisplay()
 })
 let toggle=()=>{let el=modal.querySelector('[name=angle]');el.readOnly=$('mode').value!=='fixed';el.style.opacity=el.readOnly?.45:1}
 $('mode').onchange=toggle;toggle()
}
function epsCSV(){
 let r=powerCache.result
 csv('power',[['開始 UTC','結束 UTC','衛星','地面站','地影','發射','有效投影比','MPPT 後 W','負載 W','電池匯流排 W (+充/-放)','開始 SOC %','結束 SOC %','結束 Wh','未利用 W','缺電 W','充放電損耗 W'],...r.series.map(q=>[iso(q.t),iso(q.next),sat().name,site().name,+q.eclipse,+q.tx,...[q.gain,q.pv,q.load,q.battery,q.soc,q.after,q.stored,q.unused,q.short,q.loss].map(x=>fixed(x,6))])])
}
function epsQuick(s,t){
 if(kind!=='sat')return ''
 let status='1U 範例'
 if(s.eps||powerCache?.key===JSON.stringify([s,site(),s.eps||epsBase,mission.start,mission.hours])){
  let z=epsAt(powerFor(mission.si),t)
  status=fixed(z.soc,1)+'% · '+(z.short>1e-8?'缺電':z.penumbra?'半影':z.eclipse?'地影':'日照')
 }
 return btn('power','電力模擬 <small>'+status+'</small>','activity','quickPower')
}
