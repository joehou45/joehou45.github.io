let bytes=demoBytes26(),check=load26(bytes)
assert.equal(check(90,10,3),3)
let bad=bytes.slice();bad[bad.indexOf(116)]=120
assert.throws(()=>load26(bad))
let wrong=bytes.slice();wrong[15]=126
assert.throws(()=>load26(wrong))
assert.throws(()=>load26(new Uint8Array(1024*1024+1)))
let m=demo(),p=labCfg(16,m),r=jobs9[16](m,p),s=jobs9[16](m,{...p,firmware:bytes})
assert.deepEqual([s.img,s.tx],[r.img,r.tx])
console.log('V26 ABI and seven-day replay OK')
// A valid module with a wrong second argument (i64) and constant i32 result.
let stub=Uint8Array.from([...bytes.slice(0,bytes.indexOf(10)),10,6,1,4,0,65,0,11])
stub[14]=126
assert(WebAssembly.validate(stub))
assert.throws(()=>load26(stub),/tick/)
