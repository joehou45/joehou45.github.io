let iq=Uint8Array.from({length:1024},(_,i)=>128+Math.round(95*Math.cos(2*Math.PI*32*(i>>1)/512-(i%2)*Math.PI/2)))
let row=fft20(iq)
assert.equal(row.indexOf(Math.max(...row)),288)
let v={rise:1000,set:5000},r={band:{mhz:145.8,mod:'FM'},epoch:0,sim:false,id:'25544'}
assert.equal(queue20(r,[v],0).jobs[0].hz,145800000)
assert.throws(()=>queue20(r,[v,v],0))
assert.throws(()=>queue20({...r,sim:true},[v],0))
assert.throws(()=>queue20(r,[v],6000))
console.log('V20 spectrum and scheduling OK')
