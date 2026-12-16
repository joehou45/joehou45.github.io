let p={...labCfg(19,demo()),lo:-180,hi:180},v={track:[{az:359,el:15,t:0},{az:1,el:16,t:1000}]}
assert.deepEqual(path19(v,p).map(x=>x.az),[-1,1])
assert.throws(()=>path19(v,{...p,rate:1}))
assert.throws(()=>path19(v,{...p,lo:0}))
assert.throws(()=>path19(v,{...p,tilt:80}))
assert.equal(target19(path19(v,p),500).az,0)
assert.throws(()=>target19(path19(v,p),1001))
console.log('V19 wrap, travel, time and speed limits OK')
