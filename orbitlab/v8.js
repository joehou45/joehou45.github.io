'use strict'
// Self-contained numerical kernel used unchanged by browser workers and Python.
function fleet8(p,sites,record=false){
 const {PI,sin,cos,sqrt,acos}=Math,R=6378.137,rad=PI/180,a=R+p.h,rate=sqrt(398600.4418/a**3),N=p.planes*p.per
 const ci=cos(p.inc*rad),si=sin(p.inc*rad),xyz=new Float64Array(3*N),init=[],seconds=p.hours*3600
 // Use the narrowest station visibility cap instead of the imaging cone.
 const cap=Math.min(...sites.map(g=>acos(6378.137/a*cos(g.min*rad))-g.min*rad))
 const step=p.adaptive?Math.max(1,Math.min(60,cap*.5/(rate+7.292115e-5))):60
 const frames=Math.ceil(seconds/step),dt=p.adaptive?seconds/frames:60
 if(frames*N*sites.length>3e7)throw Error('細取樣運算量過大，請縮短時段或減少星數')
 let wins=0,assign=[],snapshot,links=[],covered=sites.map(()=>0),worst=sites.map(()=>0),gap=sites.map(()=>0)
 for(let j=0;j<p.planes;j++){
  let o=2*PI*j/p.planes
  for(let i=0;i<p.per;i++)init.push([cos(o),sin(o),2*PI*(i/p.per+j/N)])
 }
 const targets=sites.map(g=>[cos(g.lat*rad),sin(g.lat*rad),g.lon*rad,cos(acos(R/a*cos(g.min*rad))-g.min*rad)])
 for(let frame=0;frame<frames;frame++){
  let t=frame*dt
  for(let i=0;i<N;i++){
   let [x,y,q]=init[i],arg=q+t*rate,b=sin(arg),c=cos(arg)
   xyz[3*i]=x*c-y*ci*b;xyz[3*i+1]=y*c+x*ci*b;xyz[3*i+2]=si*b
  }
  if(record&&!frame){
   snapshot=Array.from(xyz)
   let seen=new Set
   for(let i=0;i<N;i++){
    for(let j of [i%p.per===p.per-1?i-p.per+1:i+1,(i+p.per)%N]){
     if(i===j||seen.has(j*N+i))continue
     let d=a*Math.hypot(xyz[3*i]-xyz[3*j],xyz[3*i+1]-xyz[3*j+1],xyz[3*i+2]-xyz[3*j+2])
     if(d<=p.range&&a*a-d*d/4>R*R){links.push([i,j,d]);seen.add(i*N+j)}
    }
   }
  }
  let claimed=new Set
  targets.forEach(([c,b,l,cut],g)=>{
   let angle=l+p.theta+t*7.292115e-5,x=c*cos(angle),y=c*sin(angle),best=-1,m=cut
   for(let i=0;i<N;i++){
    let f=xyz[3*i]*x+xyz[3*i+1]*y+xyz[3*i+2]*b
    if(f>m&&!claimed.has(i)){best=i;m=f}
   }
   if(best>=0){wins++;claimed.add(best);covered[g]++;gap[g]=0;if(record)assign.push([t,g,best])}
   else worst[g]=Math.max(worst[g],++gap[g])
  })
 }
 return {h:p.h,count:N,per:p.per,coverage:100*wins/(frames*sites.length),maxGap:Math.max(...worst)*dt/60,covered,frames,stepSeconds:dt,snapshot,links,assign}
}
function energy8(p){
 let results=[]
 for(let area of [p.pv,p.pv*1.5,p.pv*2])for(let cap of [p.wh,p.wh*2,p.wh*3]){
  let seed=Math.floor(p.seed)||1,rand=()=>((seed=seed*16807%2147483647)/2147483647)
  let success=0,mins=[],period=2*Math.PI*Math.sqrt((6378.137+p.h)**3/398600.4418)/3600
  for(let i=0;i<p.trials;i++){
   let power=area*.1361*p.eff*(.75+.25*rand()),load=p.load*(.85+.3*rand())
   let capacity=cap*(.85+.15*rand()),light=1-Math.asin(6378.137/(6378.137+p.h))/Math.PI*(.7+.3*rand())
   let energy=.8*capacity,low=energy
   for(let j=0;j<Math.ceil(24/period);j++){
    let net=power-load
    energy=Math.min(capacity,energy+net*period*light*(net>0?.94:1/.92))
    energy=Math.max(0,energy-load*period*(1-light)/.92)
    low=Math.min(low,energy)
   }
   mins.push(100*low/capacity)
   if(100*low/capacity>=p.reserve)success++
  }
  results.push({area,cap,pass:success*100/p.trials,p05:mins.sort((x,y)=>x-y)[Math.floor(.05*p.trials)],cost:area/p.pv+cap/p.wh})
 }
 return results.sort((x,y)=>y.pass-x.pass||x.cost-y.cost)
}
function candidates8(p){
 for(let k of ['planes','per','trials','seed'])if(!Number.isInteger(p[k]))throw Error('數量與種子須為整數')
 let jobs=[]
 for(let h of [Math.max(150,p.h-p.span),p.h,p.h+p.span])for(let per of new Set([Math.ceil(p.per/4),Math.ceil(p.per/2),p.per,Math.ceil(p.per*1.25)]))jobs.push({...p,h,per})
 return jobs
}
function rank8(arr,p){
 return arr.sort((a,b)=>{
  let ok=a.coverage>=p.goal,other=b.coverage>=p.goal
  if(ok!==other)return ok?-1:1
  return ok?a.count-b.count||a.maxGap-b.maxGap||a.h-b.h:b.coverage-a.coverage||a.count-b.count
 })
}
async function gpu8(p,ref){
 if(!navigator.gpu)return '無 WebGPU · CPU'
 let adapter=await navigator.gpu.requestAdapter()
 if(!adapter)return '無 GPU 裝置 · CPU'
 let d=await adapter.requestDevice()
 try{
  let size=ref.count*16,buffer=d.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),read=d.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
  // Factor plane rotations and in-plane phases. Avoid device-dependent fast trig.
  let trig=new Float32Array(4*(p.planes+p.per))
  for(let j=0;j<p.planes;j++){
   let o=2*PI*j/p.planes,q=2*PI*j/ref.count
   trig.set([cos(o),sin(o),cos(q),sin(q)],4*j)
  }
  for(let j=0;j<p.per;j++){
   let q=2*PI*j/p.per
   trig.set([cos(q),sin(q),cos(p.inc*D),sin(p.inc*D)],4*(j+p.planes))
  }
  let angles=d.createBuffer({size:trig.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST})
  d.queue.writeBuffer(angles,0,trig)
  let module=d.createShaderModule({code:`
  @group(0) @binding(0) var<storage,read_write> data: array<vec4f>;
  @group(0) @binding(1) var<storage,read> angles: array<vec4f>;
  @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){
   let i=id.x; if(i>=${ref.count}u){return;}
   let plane=angles[i/${p.per}u];
   let orbital=angles[${p.planes}u+i%${p.per}u];
   let c=orbital.x*plane.z-orbital.y*plane.w;
   let s=orbital.y*plane.z+orbital.x*plane.w;
   data[i]=vec4f(plane.x*c-plane.y*orbital.z*s,plane.y*c+plane.x*orbital.z*s,orbital.w*s,1.0);
  }`})
  let pipeline=await d.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})
  let enc=d.createCommandEncoder(),pass=enc.beginComputePass()
  pass.setPipeline(pipeline);pass.setBindGroup(0,d.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer}},{binding:1,resource:{buffer:angles}}]}))
  pass.dispatchWorkgroups(Math.ceil(ref.count/64));pass.end();enc.copyBufferToBuffer(buffer,0,read,0,size);d.queue.submit([enc.finish()])
  await read.mapAsync(GPUMapMode.READ)
  let values=new Float32Array(read.getMappedRange()),err=0
  for(let i=0;i<ref.count;i++)for(let j=0;j<3;j++)err=Math.max(err,Math.abs(values[i*4+j]-ref.snapshot[i*3+j]))
  return 'WebGPU 首幀與 CPU 最大分量差 '+fixed(err*(R+p.h)*1000,1)+' m'
 }finally{d.destroy()}
}
function draw8(c,ref,p){
 let g=c.getContext('2d'),pt=i=>{
  let [x,y,z]=ref.snapshot.slice(3*i,3*i+3)
  return [320+wrap((atan2(y,x)-p.theta)/D)*320/180,160-asin(clamp(z,-1,1))/D*320/180]
 }
 if(texImg[0].naturalWidth)g.drawImage(texImg[0],0,0,640,320)
 g.fillStyle='#031117a6';g.fillRect(0,0,640,320)
 g.strokeStyle='#5ffad755';g.lineWidth=.7;g.beginPath()
 for(let [i,j] of ref.links){let a=pt(i),b=pt(j);if(Math.abs(a[0]-b[0])<320){g.moveTo(...a);g.lineTo(...b)}}
 g.stroke();g.fillStyle='#a6fff0'
 for(let i=0;i<ref.count;i++){let [x,y]=pt(i);g.fillRect(x-1,y-1,2,2)}
 g.fillStyle='#ffbc57';for(let s of mission.sites){g.beginPath();g.arc(320+s.lon*320/180,160-s.lat*320/180,4,0,PI*2);g.fill()}
}
async function run8(root,p,stop,active){
 let sites=mission.sites,e={...epsBase,...sat().eps},start=mission.time
 Object.assign(p,{theta:gmst(start),eff:e.mppt*e.cell/10000,reserve:e.reserve})
 let jobs=candidates8(p),workers=[],results=[],begin=performance.now(),url,channel='CPU'
 if(p.planes*p.per*sites.length*p.hours>350000)throw Error('請縮短時間或減少站數')
 let sample=fleet8(p,sites,true),ms=performance.now()-begin
 function clean(){workers.forEach(w=>w.terminate());if(url)URL.revokeObjectURL(url)}
 stop(clean)
 let done=0
 function progress(){root.textContent='星座搜尋　'+(++done)+' / '+jobs.length}
 try{
  url=URL.createObjectURL(new Blob([fleet8.toString(),'\nonmessage=e=>postMessage(fleet8(...e.data))'],{type:'text/javascript'}))
  let queue=jobs.slice()
  await Promise.all(Array.from({length:Math.min(4,navigator.hardwareConcurrency||2)},async()=>{
   let w=new Worker(url);workers.push(w)
   while(queue.length&&active()){
    let j=queue.shift()
    let result=await new Promise((resolve,reject)=>{w.onmessage=e=>resolve(e.data);w.onerror=reject;w.postMessage([j,sites])})
    results.push(result);progress()
   }
  }))
  channel=workers.length+' Workers'
 }catch{
  results=[];done=0
  for(let job of jobs){if(!active())return;results.push(fleet8(job,sites));progress();await new Promise(r=>setTimeout(r,0))}
 }finally{clean()}
 if(!active())return
 let best=rank8(results,p)[0],power=energy8({...p,h:best.h}),gpu=await gpu8(p,sample).catch(()=>'WebGPU 不可用 · CPU')
 if(!active())return
 let metrics=stats([['基準星數',sample.count],['單次 CPU 計算',fixed(ms,1)+' ms'],['站時覆蓋',fixed(sample.coverage)+' %'],['首幀星間鏈路',sample.links.length],['搜尋建議',best.count+' 星 / '+fixed(best.h,0)+' km'],['建議覆蓋',fixed(best.coverage)+' %']])
 let body='<h3>基準星座 · '+channel+'</h3>'+metrics+'<p>'+gpu+'。每 '+fixed(sample.stepSeconds,2)+' 秒取樣，各站選一顆可見衛星，同一顆不能同時派兩站。地圖為初始時刻，連線僅檢查相鄰星的地球遮蔽與距離。時間以瀏覽器實測為準。</p>'+table(['站名','可用 min','覆蓋 %'],sites.map((s,i)=>[s.name,fixed(sample.covered[i]*sample.stepSeconds/60,2),fixed(sample.covered[i]*100/sample.frames)]))+'<h3>高度與數量搜尋</h3><p>'+(best.coverage<p.goal?'沒有候選達標，依覆蓋率排序。':'優先滿足覆蓋目標，再依星數、最長中斷與高度排序。')+'僅比較離散候選。</p>'+table(['高度 km','星數','站時覆蓋 %','最久中斷 min'],results.map(x=>[x.h,x.count,fixed(x.coverage),fixed(x.maxGap,2)]),'',0)+'<h3>單星電力 Monte Carlo · '+p.trials+' 次</h3><p>採建議高度，追日板面積、容量各三種。以 24 小時整圈估算，沿用 V2 效率及警戒值。均勻擾動負載 ±15%、容量 −15% 到 0、發電 −25% 到 0，未校正機率分布。</p>'+table(['板 cm²','電池 Wh','達標 %','最低 SOC 第 5 百分位'],power.map(x=>[fixed(x.area,1),fixed(x.cap),fixed(x.pass),fixed(x.p05)]),'',0)
 root.innerHTML=labCanvas('map8',640,320)+'<div class="labBar"><button id="report8">工程報告 HTML</button><button id="tasks8">協同排程 CSV</button><button id="links8">星間鏈路 CSV</button></div>'+body
 draw8($('map8'),sample,p)
 $('tasks8').onclick=()=>csv('tasks',[['UTC','site','satellite'],...sample.assign.map(([t,i,j])=>[iso(start+t*1000),sites[i].name,j+1])])
 $('links8').onclick=()=>csv('links',[['A','B','km'],...sample.links.map(([i,j,d])=>[i+1,j+1,d])])
 $('report8').onclick=()=>download('OrbitLab-engineering.html','<!doctype html><meta charset="utf-8"><title>OrbitLab V8</title><style>body{max-width:900px;margin:auto;font:16px/1.55 system-ui;padding:25px;color:#153143}table,img{width:100%}td,th{text-align:left;border-bottom:1px solid #b7c7d3;padding:5px}.stats{display:grid;grid-template-columns:repeat(3,1fr)}b{display:block}pre{white-space:pre-wrap}</style><h1>OrbitLab V8 · '+esc(mission.title)+'</h1>'+iso(start)+'<br><img src="'+$('map8').toDataURL()+'">'+body+'<h3>可重現參數</h3><pre>'+esc(JSON.stringify({p,sites},null,2))+'</pre>','text/html')
}
registerLab(8,'星座',{adaptive:['取樣方式',0,['固定 60 秒','依站點視野']],planes:['軌道面',32,1,64],per:['每面星數',32,1,80],h:['基準高度 km',550,150,3000],span:['搜尋 ±km',150,1,1500],inc:['傾角 °',53,0,180],range:['星間距上限 km',3000,1,30000],goal:['覆蓋目標 %',95,0,100],hours:['分析 h',6,1,24],pv:['追日面積 cm²',160,1,5000],wh:['基準電池 Wh',16,1,500],load:['平均耗電 W',2.8,.01,100],trials:['抽樣次數',500,10,10000],seed:['隨機種子',42,1,2147483646]},run8)
