'use strict'
// Fraction of unobstructed solar disc from angular circle overlap.
function discLight(d,r,b=.00465){
 if(d>=r+b)return 1
 if(d<=r-b)return 0
 if(d<=b-r)return 1-(r/b)**2
 let segment=(r,x)=>r*r*(acos(clamp(x/r,-1,1))-x/r*sqrt(Math.max(0,1-(x/r)**2)))
 let x=(d*d+r*r-b*b)/(2*d)
 return clamp(1-(segment(r,x)+segment(b,d-x))/(PI*b*b),0,1)
}
const faceLabels=['+X','−X','+Y','−Y','+Z','−Z','展開板']
function facePower(a,p,eps){
 let light=discLight(acos(clamp(dot(a.earth,a.sun),-1,1)),asin(clamp(R/hypot(...a.r),0,1)))
 let factor=.1361*eps.cell*eps.mppt/10000*light
 let faces=faceLabels.map((_,i)=>factor*p['area'+i]*Math.max(0,i===6?cos(p.tilt*D):dot(a.axes[i>>1],a.sun)*(i%2?-1:1)))
 return {faces,light,pv:faces.reduce((x,y)=>x+y,0)}
}
function pack4(eps,scale=1){
 let cap=eps.mah*eps.packV*.001*scale
 return {cap,wh:cap*eps.initial/100,min:eps.initial,safe:false,gap:0,pvWh:0,loadWh:0,safeH:0,skin:20,core:20}
}
function advance4(b,p,e,pv,loads,dt){
 let h=dt/3600,ratio=100*b.wh/b.cap
 b.safe=ratio<=p.trip||(b.safe&&ratio<Math.min(100,p.trip+10))
 let load=p.mcu+e.base+(b.safe?0:loads),ocv=e.packV*(.86+.275*ratio/100),res=p.res/1000
 let limit=res?ocv*ocv/(4*res):Infinity
 let flow=batteryStep(b.wh,b.cap,{...e,limitOut:Math.min(e.limitOut,limit)},pv,load,h)
 let current=2*flow.battery/(ocv+sqrt(Math.max(0,ocv*ocv+4*res*flow.battery))),volts=ocv+current*res
 // Efficiencies already include battery losses. Heat is a two-node estimate.
 let heat=.18*(b.core-b.skin),area=.02*(modelSizes[p.size][0]*modelSizes[p.size][2]+modelSizes[p.size][1]*modelSizes[p.size][2]+modelSizes[p.size][0]*modelSizes[p.size][1])
 let emitted=.78*5.670374419e-8*area*((b.skin+273.15)**4-200**4)
 b.skin+=dt*(heat+pv*p.absorb-emitted)/(450*p.mass)
 b.core+=dt*((load-flow.short)*.85+current**2*res-heat)/(600*p.mass)
 b.cap*=Math.exp(-p.fade*.01*dt/(86400*365));b.wh=Math.min(flow.stored,b.cap)
 b.gap+=flow.short*h;b.pvWh+=pv*h;b.loadWh+=load*h;b.safeH+=b.safe?h:0
 let soc=100*b.wh/b.cap;b.min=Math.min(b.min,soc)
 return {soc,load,current,volts,short:flow.short}
}
async function run4(m,p,active=()=>true,progress=()=>{}){
 let s=m.sats[m.si],g=m.sites[m.gi],e={...epsBase,...s.eps},a3=labCfg(3,m),start=m.time,days=[1,7,30,90][p.days]
 let packs=[pack4(e),pack4(e,2),pack4(e)],rows=[],step=[10,30,60,60][p.days],count=days*86400/step
 p={...p,size:a3.bus}
 for(let i=0;i<count;i++){
  if(i%2000===0){if(!active())return;progress(i/count);await new Promise(r=>setTimeout(r,0))}
  let time=start+i*step*1000,a=attitude(s,g,time,a3,m.start),{faces,pv,light}=facePower(a,p,e)
  let toStation=add3(a.r,ground(g,time),-1),contact=dot(unit(toStation),unit(ground(g,time)))>=sin(g.min*D)
  let cm=(i*step/60)%p.cycle<p.on,cam=cm&&(i*step%600)<p.cameraTime
  let loads=p.gps+(cm?p.cm:0)+(cam?p.cam:0)+(contact?p.radio:0),b=packs[0],out=advance4(b,p,e,pv,loads,step)
  advance4(packs[1],p,e,pv,loads,step)
  advance4(packs[2],p,e,pv+light*.1361*p.extra*e.cell*e.mppt/10000,loads,step)
  if(i%Math.max(1,Math.ceil(count/5000))===0||i===count-1)rows.push([time,...faces,light,pv,out.load,out.soc,out.volts,out.current,b.skin,b.core,+b.safe,out.short,b.cap])
 }
 return {packs,rows,step,days}
}
registerLab(4,'電熱',{days:['預測長度',0,['24 小時','7 天','30 天','90 天']],...Object.fromEntries(faceLabels.map((v,i)=>['area'+i,[v+' cm²',i===6?0:80,0,5000]])),tilt:['展開板離日角 °',0,0,90],extra:['比較加板 cm²',160,0,2000],mcu:['STM32 W',.12,0,20],cm:['CM4 W',2.8,0,40],cycle:['開機週期 min',30,1,1440],on:['每週期開機 min',10,0,1440],cam:['相機 W',2,0,30],cameraTime:['相機秒 / 600 s',60,0,600],gps:['GPS W',.18,0,20],radio:['過站 Radio W',3,0,100],trip:['安全模式 %',20,0,90],res:['內阻 mΩ',100,0,2000],fade:['年衰減係數 %',4,0,100],mass:['熱模型質量 kg',1.3,.5,100],absorb:['吸熱 W / 發電 W',2.5,0,10]},async(root,p,stop,active)=>{
 if(p.on>p.cycle)throw Error('CM4 開機時間超過週期')
 let data=await run4(mission,p,active,f=>root.textContent='電熱積分 '+Math.round(f*100)+' %')
 if(!active())return
 let {packs,rows,step,days}=data,e={...epsBase,...sat().eps}
 root.innerHTML='<b>V3 '+['對地','追日','地面站','翻滾'][labCfg(3).mode]+'　·　V2 電池 '+e.packV+' V / '+e.mah+' mAh</b><div id="sample4"></div><input id="scr4" aria-label="電力取樣" type="range" min="0" max="'+(rows.length-1)+'" value="0"><p>電量 %（綠）　外殼 °C（紫）　內部 °C（橘）</p>'+labCanvas('chart4',640,200)+table(['配置','最低 SOC','安全 h','缺電 Wh','發電 Wh','需求 Wh'],packs.map((b,i)=>[['原設定','雙倍容量','加追日板'][i],...[b.min,b.safeH,b.gap,b.pvWh,b.loadWh].map(x=>fixed(x))]))+'<p>'+days+' 天，步長 '+step+' 秒。長期外推與快速翻滾僅供趨勢比較，可能漏掉短事件。雙節點估溫、線性開路電壓。低電量保留 STM32 與基礎負載，回升 10 個百分點後恢復。</p><button class="secondary" id="export4">取樣 CSV</button>'
 function render(){
  let r=rows[+$('scr4').value]
  $('sample4').innerHTML=stats([['UTC',stamp(r[0])],[r[8]===0?'本影':r[8]<1?'半影':'日照',fixed(r[9])+' W'],[r[16]?'安全模式':'負載',fixed(r[10])+' W'],['電量',fixed(r[11])+' %'],['端電壓 / 電流',fixed(r[12])+' V / '+fixed(r[13])+' A'],['容量',fixed(r[18])+' Wh'],['外殼 / 內部',fixed(r[14],1)+' / '+fixed(r[15],1)+' °C']])+table(faceLabels.map(x=>x+' W'),[r.slice(1,8).map(x=>fixed(x))])
 }
 $('scr4').oninput=render;render();labLine($('chart4'),[11,14,15].map(j=>rows.map(r=>r[j])))
 $('export4').onclick=()=>csv('thermal',[['UTC_start',...faceLabels,'light','PV_W','load_W','end_SOC_pct','V','A_in','skin_C','core_C','safe','unserved_W','Wh_capacity'],...rows.map(([t,...x])=>[iso(t),...x])])
})
