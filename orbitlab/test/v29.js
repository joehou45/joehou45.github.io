let m=demo(),p={...labCfg(29,m),low:700,high:700,first:12,last:12}
let r=jobs9[29](m,p),a=r.list.find(x=>x.sso),b=r.list.find(x=>!x.sso)
console.log('V29 FIREYE',a.gap,a.gsd,a.delay,a.reason,b.gap,b.reason)
assert.equal(r.targets.length,20);assert(a.ok&&a.gap<=72&&a.gsd<=30&&!b.ok&&b.gap>72)
let z=build29(m,r,a,p)
assert(z.sats[0].h===700&&z.targetCount===20&&z.sites.length===22&&z.gi===20)
assert.throws(()=>jobs9[29](m,{...p,high:600}))
assert(!jobs9[29](m,{...p,gsd:1}).list.some(x=>x.ok))
