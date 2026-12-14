const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('fs')
const ctx=vm.createContext({console,assert,TextDecoder,atob,performance})
const run=src=>vm.runInContext(src,ctx)
for(const f of ['satellite.min','engine','catalog','power','v3'])run(fs.readFileSync(f+'.js','utf8'))
run(`
const m=demo(),s=m.sats[2],g=m.sites[0],t=m.time,p=labCfg(3,m)
for(let mode=0;mode<4;mode++){
 let a=attitude(s,g,t,{...p,mode},m.start)
 assert(Math.abs(hypot(...a.q)-1)<1e-10)
 if(mode<3)assert(dot(a.axes[2],[a.earth,a.sun,unit(add3(ground(g,t),a.r,-1))][mode])>.99999999)
}
console.log("V3 attitude OK")
`)
ctx.setTimeout=setTimeout
const script=n=>run(fs.readFileSync('v'+n+'.js','utf8'))
script(4)
run(`
assert.equal(discLight(0,1),0);assert.equal(discLight(2,1),1);assert(Math.abs(discLight(1,1)-.5)<.001)
let p4=labCfg(4,m),b4=pack4(epsBase)
b4.wh=1;advance4(b4,{...p4,size:0},epsBase,1,5,30);assert(b4.safe)
`)
run('run4(m,{...p4,days:3})').then(({packs,rows})=>{
 assert(rows.length>4000);for(let b of packs)assert(b.min>=0&&b.wh<=b.cap&&Number.isFinite(b.skin)&&b.cap<32.56)
 console.log('V4 90 days OK',packs.map(b=>b.min))
})
script(5)
run(`
const p5=labCfg(5,m),plan=schedule5(m,p5,t,t+DAY)
assert(plan.slots.length>0);assert(plan.slots.every((x,i)=>!i||x.start>=plan.slots[i-1].end))
assert.equal(schedule5(m,{...p5,terrain:90},t,t+DAY).slots.length,0)
let pass=plan.visits.find(v=>v.track.length>10);assert(pass.track[0].dop>pass.track.at(-1).dop)
console.log('V5 handover and masking OK',plan.slots.length)
`)
script(6)
run(`
const p6=labCfg(6,m),mb6=lens6(p6).mb
let cases=[{t:1000},{t:1200}],result=storage6(cases,[{start:0,end:3000,mb:mb6*3}],p6)
assert(Math.abs(cases[0].done-2000)<1e-6);assert(result.used<1e-6)
assert.equal(ray6([R+500,0,0],[-1,0,0]),500)
let captures=shots6(m,{...p6,sun:-90,max:75},g);assert(captures.length>0)
console.log('V6 camera, storage and timed downlink OK',captures.length)
`)
script(7)
run(String.raw`
let check=compare7();console.log('V7 reference m',check);assert(check.every(r=>isFinite(r[3])));assert(check.filter(r=>r[1]==='二體').every(r=>r[3]<.01))
let real=parseFeed(bundledTLE,'內建')[0],parsed=parse7(output7(real,[],true)).s
assert.equal(parsed.b,real.b);assert(Math.abs(rec(parsed).bstar-rec(real).bstar)<1e-12)
for(let src of parseFeed(bundledTLE,'內建')){
 let imported=parse7(output7(src,[],true)).s
 assert.equal(imported.epoch,src.epoch)
 assert.equal(imported.a.slice(18,32),src.a.slice(18,32))
 assert.equal(imported.b,src.b)
 assert(hypot(...add3(state7(imported,t),state7(src,t),-1))<1e-7)
}
for(let [utc,expected] of [['2024-01-01T00:00:00','24001.00000000'],['2024-12-31T12:00:00','24366.50000000']]){
 let doc=output7(real,[],true).split('\n').map(x=>x.startsWith('EPOCH = ')?'EPOCH = '+utc:x).join('\n')
 assert.equal(parse7(doc).s.a.slice(18,32),expected)
}
console.log('8 OMM round trips and UTC year boundaries OK')
let rows7=propagate7(state7(real,t),t,3600,{...labCfg(7,m),order:6})
assert.equal(parse7(output7(real,rows7)).rows.length,rows7.length)
assert(hypot(...add3(rows7.at(-1).slice(1,4),propagate7(state7(real,t),t,3600,{...labCfg(7,m),method:0,step:10,order:6}).at(-1).slice(1,4),-1))<.001)
`)
script(8)
run(`
const p8={...labCfg(8,m),theta:gmst(t),reserve:20,eff:.261},start8=performance.now()
let base=fleet8(p8,m.sites,true)
console.log('V8 1024 x 360 frames, CPU ms',performance.now()-start8,'links',base.links.length,'coverage',base.coverage)
assert.equal(base.count,1024);assert(base.links.length>0)
assert.equal(new Set(base.assign.map(([t,g,s])=>t+'-'+s)).size,base.assign.length)
assert.equal(base.snapshot.length,3072);assert.equal(candidates8(p8).length,12)
assert.deepEqual(energy8(p8),energy8(p8))
assert.equal(rank8([{coverage:80,count:1},{coverage:98,count:10},{coverage:99,count:20}],p8)[0].count,10)
`)
