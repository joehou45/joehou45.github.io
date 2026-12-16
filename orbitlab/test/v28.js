// ITU-Rpy test/test_data/618/ITURP618-14_A_rain.csv, 51.5 N
let el=31.07699124,base={f:14.25,el,rain:26.48052,pol:1,height:4.690817392*sin(el*D)}
for(let [prob,ref] of [[1,.495317069],[.1,2.185847422],[.01,6.798072267],[.001,14.89982248]])assert(Math.abs(rain14({...base,prob},51.5)-ref)<.00001)
let m=demo()
m.sats[0]=tle('ISS (ZARYA)','1 25544U 98067A   24001.50000000  .00016717  00000-0  10270-3 0  9009','2 25544  51.6416  21.0000 0007000  90.0000 270.0000 15.50000000    04')
m.time=m.sats[0].epoch
let r=plan18(m,{...labCfg(18,m),clock:1,hours:72,min:0}),v=r.passes.sort((x,y)=>y.el-x.el)[0]
assert(v.el>70&&v.track[0].dop>3000&&v.track.at(-1).dop< -3000&&v.track.every(x=>Math.abs(x.dop)<3600))
assert.deepEqual(ordered28([hooks9.eps,hooks9.planner,hooks9.pointing]).map(h=>h.order),[10,20,30])
assert.equal(title28(9,{profile:0},m),'FIREYE')
assert.equal(title28(9,{profile:1},m),m.sats[0].name)
console.log('V28 P.618-14, ISS Hz, module order and title OK',v.track[0].dop,v.track.at(-1).dop)
