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
function elem(id){return {value:'',style:{setProperty:noop},classList:{add:noop,remove:noop,contains:()=>false,toggle:noop},clientWidth:1080,clientHeight:680,offsetWidth:id==='inspect'?244:0,showModal(){this.open=true},close(){this.open=false},getContext:()=>c}}
let nodes={},document={body:elem(),querySelectorAll:()=>[],createElement:elem,getElementById:id=>nodes[id]??=elem(id),addEventListener:noop}
let context=vm.createContext({document,setTimeout:noop,clearTimeout:noop,window:{devicePixelRatio:1},innerWidth:1366,performance,requestAnimationFrame:noop,ResizeObserver:class{observe(){}},Image:class{decode(){return new Promise(noop)}},structuredClone,console,assert,a,b})
let run=code=>vm.runInContext(code,context)
for(let f of ['satellite.min.js','icons.js','engine.js','render.js','app.js'])run(fs.readFileSync(__dirname+'/'+f,'utf8'))
run(`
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

