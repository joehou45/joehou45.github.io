const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
global.satellite=require('./satellite.min.js')
const e=require('./engine.js')
let a='1 00005U 58002B   00179.78495062  .00000023  00000-0  28098-4 0  4753',b='2 00005  34.2682 348.7242 1859667 331.7664  19.3264 10.82419157413667'
let v=e.tle('VANGUARD',a,b,'#ffffff')
assert.throws(()=>e.tle('bad',a,b.slice(0,-1)+'8'))
let pos=e.state(v,v.epoch)
function near(x,y,d){assert(Math.abs(x-y)<d,[x,y,d].join(' '))}
near(pos.eci.x,7022.46529266,.000001);near(pos.eci.y,-1400.08296755,.000001);near(pos.eci.z,.03995155,.000001)
near(e.state(v,v.epoch+360*60000).eci.x,-7154.03120202,.00001)
let m=e.demo(),s=m.sats[0],g=m.sites[0],t=m.start,end=t+43200000
let ev=e.passes(s,g,t,end)
assert.equal(ev.length,3)
for(let p of ev){
 near(e.look(s,g,p.rise).el,g.min,.01);near(e.look(s,g,p.set).el,g.min,.01)
 let best=0
 for(let j=p.rise;j<p.set;j+=100)best=Math.max(best,e.look(s,g,j).el)
 near(best,p.el,.001)
}
console.log('SGP4 reference positions, checksum, pass boundaries and peaks OK',ev.map(p=>p.el))
near(e.link({...m.rf,freq:1000},1000).path,152.4478,.001)
let p={...s,model:'TwoBody'},z=e.state(p,t),q=e.state(p,t+e.period(p))
near(z.eci.x,q.eci.x,1e-6)
let c1=e.coverage([s],t,end),c2=e.coverage(m.sats,t,end)
assert(c1.ratio>0&&c2.ratio>c1.ratio&&c2.ratio<=1)
console.log('Link, orbit and coverage OK',c1.ratio,c2.ratio)
let noop=()=>{},c=new Proxy({measureText:str=>({width:str.length*8}),createRadialGradient:()=>({addColorStop:noop}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]||noop})
function elem(id){return {addEventListener:noop,value:'',setAttribute:noop,style:{setProperty:noop},classList:{add:noop,remove:noop,contains:()=>false,toggle:noop},clientWidth:1080,clientHeight:680,offsetWidth:id==='inspect'?244:0,showModal(){this.open=true},close(){this.open=false},getContext:()=>c}}
let nodes={},document={body:elem(),querySelectorAll:()=>[],createElement:elem,getElementById:id=>nodes[id]??=elem(id),addEventListener:noop}
let context=vm.createContext({document,setTimeout:noop,clearTimeout:noop,window:{devicePixelRatio:1},innerWidth:1366,performance,requestAnimationFrame:noop,ResizeObserver:class{observe(){}},Image:class{decode(){return new Promise(noop)}},structuredClone,console,assert,a,b})
let run=code=>vm.runInContext(code,context)
for(let f of ['satellite.min.js','icons.js','engine.js','render.js','catalog.js','power.js','profiles.js','app.js','v3.js','v4.js','v5.js','v6.js','v7.js','v8.js','v9.js','v10.js','v11.js','v12.js','v13.js','v14.js','v15.js','v16.js','v18.js','v19.js','v20.js','v21.js','v29.js','v30.js','v31.js','v32.js','v33.js','v34.js','v35.js','v36.js','v37.js','world.js'])run(fs.readFileSync(__dirname+'/'+f,'utf8'))
run(`
{
 let task=demo(),root={querySelectorAll:()=>[]}
 for(let n of [34,35,36,37]){
  let p=labCfg(n,task),r=jobs9[n](task,p)
  ;(views9[n]||summary9)(root,r,p)
  assert(root.innerHTML.includes(n===34?'合成示範':n===35?'候選區段':n===36?'基準情境':'CCSDS OEM'))
 }
}
for(let week=0;week<16;week++){
 const r=lesson33(week)
 validate(JSON.parse(JSON.stringify(r.scenario)))
 assert(labs[r.panel]&&r.url.startsWith('https://rhynow.github.io/'))
}
assert(sat().auto);assert.equal(sat().model,'SGP4')
assert.equal(catalog.size,8);assert.equal(norad(sat()),'25544')
{
 let iss=catalog.get('25544'),station=site(),t=iss.epoch
 let html=profile38(iss,station,t,'任務')
 assert(html.includes('1998-067A')&&html.includes('NORAD #25544')&&html.includes(iss.a)&&html.includes('最高仰角'))
 assert(!html.includes('超過 7 天'))
 assert(profile38(iss,station,t+8*DAY,'任務').includes('超過 7 天'))
 let sim=profile38({...demo().sats[0],name:'<demo>'},station,t,'任務')
 assert(!sim.includes('原始 TLE')&&!sim.includes('NORAD')&&sim.includes('&lt;demo&gt;'))
 assert($('inspect').innerHTML.includes('詳細資料'))
 for(let s of catalog.values())assert(missionBio39(s)?.payload.length)
 let ins={...iss,name:'INSAT-3DS',a:'1 58990U 24033A'}
 assert(bio39(ins).includes('19 通道')&&bio39(ins).includes('2,274 kg'))
 assert.equal(bio39(demo().sats[0]),'')
 let radio=radioData39({sat:['x',null,'<b>','in orbit','2000-01-01','US'],tx:[['<img>',145800000,'FM']]},'25544')
 assert(radio.includes('145.8')&&radio.includes('&lt;img&gt;')&&!radio.includes('<b>'))
 assert.equal(radioData39(null,'9'),'')
 assert(!bio39({...ins,a:'1 99999U 10001A'}).includes('19 通道'))
 let saved=JSON.stringify(mission)
 actions.detail38('mission');assert(modal.innerHTML.includes('任務快照'));modal.close()
 actions.detail38('id-42920');assert(modal.innerHTML.includes('#42920'));modal.close()
 world.rows=[{...iss,group:'stations',id:'25544'}];world.selected=0;world.time=t
 updateWorldDetails();assert($('worldDetails').innerHTML.includes('詳細資料'))
 actions.detail38('world');assert(modal.innerHTML.includes('太空站')&&modal.innerHTML.includes('全球追蹤快照'));modal.close()
 world.rows=[];world.selected=-1;world.time=null;world.focus=null
 assert.equal(JSON.stringify(mission),saved)
 console.log('V38 satellite profile, catalog and world preview passed')
}
mission=demo();refresh()
texture=Array(3).fill(new Uint8ClampedArray(2048*1024*4));render()
assert.equal(pick.length,12)
assert.equal(boxes.length,6)
for(let k of ['grid','foot','track','light','scale'])actions.layer(k)
render();switchMap(true);render();switchMap(false)
access();assert.equal(rows.length,4);rf();actions.jump();render()
coveragePanel();coveragePanel(true);report('eclipse');assert(rows.length>1);report('near');report('sites');report('ephem');assert.equal(rows.length,722)
edit('site');handler({name:'A',lat:21,lon:123,alt:35,min:10});assert.equal(site().name,'A')
edit('sat');handler({name:'B',h:510,epoch:'2026-12-13T00:00:00',model:'J2',color:'#ffaa33',i:50,e:.01,raan:132,m:20,w:0,cone:33});assert.equal(sat().name,'B')
readTLE('VANGUARD\\n'+a+'\\n'+b);assert.equal(sat().model,'SGP4')
applyMission(JSON.parse(JSON.stringify(mission)));render()
actions.walker();handler({prefix:'C',i:50,h:510,p:3,n:4,f:1,raan:0});assert.equal(mission.sats.length,17);actions.doReset();assert.equal(sat().name,'ISS (ZARYA)')
console.log('Map, report, access, coverage, add/edit, TLE, JSON and reset logic OK')
`)


// Exercise integration separately from live feeds so tests stay reproducible.
run(`
{
 let real=liveMission()
 real.start=real.time=real.sats[0].epoch
 let original=real.sats[0],key=norad(original),old={...original,epoch:original.epoch-H,eps:{...epsBase},name:'Local ISS'}
 real.sats[0]=old
 let {next,changes}=newerOrbits(real)
 assert.equal(changes,1);assert.equal(next.sats[0].name,old.name);assert(next.sats[0].eps)
 assert.equal(newerOrbits({...real,time:real.time+8*DAY}).changes,0)
 assert.equal(newerOrbits({...real,sats:[{...old,auto:false}]}).changes,0)
 mergeCatalog([old]);assert.equal(catalog.get(key).epoch,original.epoch)
 assert.equal(parseFeed('ISS\\n'+original.a+'\\n'+original.b.slice(0,-1)+'X','CelesTrak').length,0)
 assert.equal(parseFeed('broken','CelesTrak').length,0)
 mission=validate(JSON.parse(JSON.stringify(next)));refresh()
 assert(sat().auto&&sat().eps&&sat().epoch===original.epoch)
 let t=mission.start,f=mission.start+mission.hours*H,r=powerFor(0)
 assert(r.dark>0&&r.dark<mission.hours)
 assert(Math.abs(r.dark-r.shadows.reduce((n,x)=>n+(x[1]-x[0])/H,0))<.0001)
 assert(Math.abs(r.transmit-events.reduce((n,x)=>n+x.sec/3600,0))<1e-5)
 assert(r.series.every(z=>z.soc>=0&&z.soc<=100&&(!z.eclipse||z.pv===0)))
 assert(Math.abs(r.cap*epsBase.initial/100+r.generated+r.unserved-r.demand-r.unused-r.losses-r.energy)<1e-8)
 assert(Math.abs(epsAt(r,f).soc-r.final)<1e-8)
 assert.equal(epsAt(r,t).soc,epsBase.initial)
 let s=sat(),sunlit=r.series.find(q=>!q.eclipse).t+1
 let half=illumination(s,sunlit,{...epsBase,mode:'fixed',angle:60})
 assert(Math.abs(half.gain-.5)<.0001)
 for(let mode of ['sides','zenith','fixed','sun']){
 let g=illumination(s,sunlit,{...epsBase,mode}).gain;assert(g>=0&&g<=1)
 if(mode==='sides')assert(g<=Math.SQRT2/4+1e-9)
 }
 let flat=simulateEPS(s,{...epsBase,area:0,packV:1,mah:1000,initial:100,obc:1,base:0,payload:0,discharge:100},t,t+2*H,[])
 assert(Math.abs(flat.firstGap-t-H)<1)
 assert(Math.abs(flat.firstLow-t-.8*H)<1)
 assert(Math.abs(flat.unserved-1)<1e-7&&flat.final===0)
 let full=batteryStep(10,10,epsBase,9,1,1);assert.equal(full.unused,8);assert.equal(full.stored,10)
 let limited=batteryStep(10,10,{...epsBase,limitOut:1},0,3,1)
 assert.equal(limited.short,2);assert(limited.stored>8)
 assert.throws(()=>epsCheck({...epsBase,charge:0}))
 epsDisplay();assert(modal.innerHTML.includes('電池 SOC'));powerRead(f);assert.equal(powerTime,f)
 actions.epsJump();assert.equal(mission.time,f)
 console.log('OrbitLab V39: TLE upgrade, manual and historical protection, EPS energy balance, eclipses, loads, power limits, SOC and view passed')
}
`)
const fixture=run('bundledTLE')
async function checkFeeds(){
 let store=new Map()
 Object.assign(context,{AbortController,localStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)},fetch:async()=>({ok:true,text:async()=>fixture})})
 await run('syncCatalog(true)')
 assert.equal(run('feedStatus'),'已同步')
 let at=run('lastCheck')
 context.fetch=async()=>{throw Error('offline')}
 await run('syncCatalog(true)')
 assert.equal(run('lastCheck'),at);assert.equal(run('catalog.size'),8)
 assert(run('feedStatus').includes('失敗'))
 run('catalog.clear();initCatalog()')
 assert.equal(run('catalog.size'),8);assert.equal(run('lastCheck'),at)
 console.log('TLE sync, offline retention and cache reload passed')
}
checkFeeds().catch(err=>{console.error(err);process.exitCode=1})

run(`
{
 for(let k of ['A','B','C','D']){
  actions.course(k)
  assert.equal(mission.title,'STK 驗證 '+k)
  if(k==='D'){
   assert(modal.innerHTML.includes('半影'))
   let r=powerFor(0)
   assert(r.series.some(z=>z.penumbra&&z.pv>0&&z.pv<r.peak))
   assert(Math.abs(r.cap*epsBase.initial/100+r.generated+r.unserved-r.demand-r.unused-r.losses-r.energy)<1e-8)
   assert(r.series.every(z=>!z.eclipse||z.penumbra||z.pv===0))
  }else assert.equal(accessIntervals.length,{A:41,B:69,C:4}[k])
 }
 help();assert(modal.innerHTML.includes('0.205 s'))
 mission=demo();refresh();access()
 assert.equal(accessView,events)
 edit('sat');handler({name:'Angle',h:1000,epoch:'2024-01-01T00:00:00',model:'TwoBody',frame:'J2000',color:'#ffaa33',i:50,e:.05,raan:132,m:90,anomaly:'TA',w:0,cone:33})
 assert.equal(sat().frame,'J2000');assert(sat().m<90)
 let params={...labCfg(8,mission),planes:3,per:4,hours:1,theta:0,adaptive:1}
 let detail=fleet8(params,[{...site(),min:85}],true)
 assert(detail.stepSeconds<60&&detail.frames>60)
 assert(detail.maxGap<=60.00001)
 console.log('Course UI, penumbra energy, angle conversion, adaptive fleet sampling OK')
}
`)

run(`
{
 let before=mission
 world.rows=worldRows({active:bundledTLE})
 let now=world.rows[0].epoch
 world.time=now;world.on=true
 world.pts=worldPositions(world.rows.map(x=>catalogRecord(x,'CelesTrak')),now)
 $('worldQuery').value='25544'
 filterWorld();assert.equal(world.ids.length,1)
 let i=world.ids[0]
 selectWorld(i);render();assert($('worldDetails').innerHTML.includes('25544'))
 assert.equal(mission,before)
 let added=worldMission(before,world.rows[i],now)
 added.start=added.time=now
 let reopened=validate(JSON.parse(JSON.stringify(added)))
 assert(reopened.sats.at(-1).world&&reopened.sats.at(-1).auto)
 assert.equal(reopened.sats.length,before.sats.length+1)
 assert.throws(()=>worldMission({...before,sats:Array(60).fill(before.sats[0])},world.rows[i],now))
 world.on=false;refresh()
 console.log('V17 scene, search, mission limit and saved tracker validation passed')
}
`)
