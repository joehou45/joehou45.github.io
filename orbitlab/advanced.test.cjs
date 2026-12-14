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
