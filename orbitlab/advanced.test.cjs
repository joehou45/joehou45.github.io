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
