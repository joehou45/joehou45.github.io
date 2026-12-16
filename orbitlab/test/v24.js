let m=demo(),s=m.sats[m.si],p={...labCfg(10,m),orbits:1,field:1}
Object.assign(s,{h:600,i:97.8,epoch:Date.UTC(2024,0,1),raan:0,m:0,w:0,e:0})
let a=jobs9[10](m,p),r=()=>jobs9[10](m,{...p,profile:1}).reduction
assert(Math.abs(a.reduction-r())<1e-6)
s.inertia=[.004,.0042,.0036];assert(Math.abs(a.reduction-r())>.01)
assert.throws(()=>craft24({...s,inertia:[0,1,1]}))
let b=labCfg(13,m),d=jobs9[13](m,b)
s.h=700
assert.equal(jobs9[13](m,{...b,profile:1}).dv,d.dv)
assert(jobs9[13](m,{...b,loss:2100}).dv>d.dv)
let h=labCfg(11,m),n=sqrt(MU/(R+700)**3),k=1.5*1.08262668e-3*(R/(R+700))**2*n
s.i=acos(-2*PI/(365.2422*86400*k))/D
let g=(357.528+.9856003*8765.5)*D,l=(280.46+.9856474*8765.5+1.915*sin(g)+.02*sin(2*g))*D
s.raan=atan2(cos((23.439-4e-7*8765.5)*D)*sin(l),cos(l))/D+180
assert(Math.abs(jobs9[11](m,{...h,profile:1}).mean-14.5391)<.002)
let t=()=>jobs9[11](m,{...h,profile:1,study:1}).min
let hi=t();s.h=400;assert(Math.abs(t()-hi)>.01)
console.log('V24 mission orbit and inertia sensitivity OK')
