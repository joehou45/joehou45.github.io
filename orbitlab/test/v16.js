let rule=firmware16()
for(let visible of [0,1,2,3])for(let charge of [10,30,80])for(let used of [0,50,100]){
 let flags=rule(charge,used,visible)
 assert.equal(flags,charge<30?0:visible&((used<100?1:0)|(used>0?2:0)))
}
let m=demo(),p=labCfg(16,m),r=jobs9[16](m,p)
console.log('V16 WASM frames, captures, downlinks',r.count,r.img,r.tx)
assert(r.count>100&&r.img>0&&r.tx>0&&Math.abs(r.balance)<1e-9)
assert.throws(()=>reply16({seq:0},{v:1,seq:1,cmd:3}))
assert.throws(()=>reply16({seq:1},{v:1,seq:1,cmd:7}))
