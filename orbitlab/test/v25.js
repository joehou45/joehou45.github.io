assert.equal(reference25.length,10)
let m=demo(),p=labCfg(9,m),ev=geometry9(fire9(),p)
let sim=o=>simulate9(fire9(),{...p,...o},ev)
assert(sim({gb:.5,fill:0,drop:1}).overflow<=sim({gb:.1,fill:0,drop:1}).overflow)
let x=sim({area:500}),y=sim({area:1000})
assert(y.channels.pv.every((v,i)=>v>=x.channels.pv[i]))
let a=gain=>adcs10({...labCfg(10,m),orbits:1,field:1,gain})
// Compare time to detumble, not residual oscillation after reaching the goal.
let times=[.05,.1,.25,.5].map(g=>{
 let r=a(g);assert(!r.sat)
 return r.rows.find(row=>row[1]<1)[0]
})
assert(times.every((v,i)=>!i||v<=times[i-1]))
for(let r of [x,y,jobs9[11](m,{...labCfg(11,m),study:2}),jobs9[12](m,labCfg(12,m))]){
 assert(Math.abs(r.balance)<1e-9&&r.dataError<1e-9)
}
console.log('V25 monotonicity and conservation OK')
