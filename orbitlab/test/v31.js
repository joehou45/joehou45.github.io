let q=fifo31(8)
q.add(0,4);q.add(1000,4);q.send(2000,10,2);q.send(8000,6,2)
assert.deepEqual(q.records.map(x=>x.done),[9000,11000])
let f=fire9(),p=labCfg(9,f),x=simulate9(f,p),y=simulate9({...f,sites:f.sites.slice(0,-1)},p)
let a=x.delivery,b=y.delivery
console.log('V31 FIFO',a.count,a.pending,a.max,b.pending,b.max,x.mass)
assert(a.count>0&&a.pending===0&&a.max<b.max&&a.p95>=a.median&&a.max>=a.p95)
assert(a.records.every((r,i)=>r.done>=r.born&&(!i||r.done>=a.records[i-1].done)))
assert(Math.abs(x.mass)<1e-7)
let z=simulate9({...f,sites:f.sites.slice(0,-2)},p).delivery
assert(z.pending>0&&!z.complete&&z.max===null&&z.late>0)
assert.equal(stats31([],1,0).count,0)
