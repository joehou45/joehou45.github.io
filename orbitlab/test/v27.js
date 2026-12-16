let p={...labCfg(19,demo()),rate:91},v={track:[{az:10,el:10,t:0},{az:11,el:11,t:1000}]}
assert.throws(()=>path19(v,p))
assert.throws(()=>path19(v,{...p,rate:0}))
assert.equal(labCfg(19,demo()).hi,180)
console.log('V27 controller bounds OK')
