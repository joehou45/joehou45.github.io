let m=demo(),p={...labCfg(36,m),source:1,ops:0}
let [slow,x,fast]=jobs9[36](m,p).cases
assert(x.free>1&&x.free<20)
assert(Math.abs(x.free*2-slow.free)<1e-8&&Math.abs(fast.free*2-x.free)<1e-8)
assert.equal(x.remaining,x.free/4)
let same=jobs9[36](m,{...p,ops:.5,deploy:p.area}).cases[1]
assert(Math.abs(same.life-x.free)<1e-9&&same.end<500&&same.end>120)
assert.equal(jobs9[36](m,{...p,height:180,ops:1}).cases[1].result,'任務期不足')
assert.equal(jobs9[36](m,{...p,deadline:.01}).cases[1].result,'超出期限')
assert.throws(()=>jobs9[36](m,{...p,deploy:.001}))
assert.throws(()=>jobs9[36]({...m,sats:[{...m.sats[0],e:.05}]},{...p,source:0}))
console.log('V36 500 km years',x.free,x.remaining)
