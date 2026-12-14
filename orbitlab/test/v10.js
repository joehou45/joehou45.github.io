let p=labCfg(10,demo())
for(let [field,goal,tol] of [[0,80.3,2],[1,99.1,1]]){
 let a=adcs10({...p,field})
 console.log('B4',field,a.reduction,a.sat)
 assert(Math.abs(a.reduction-goal)<tol&&a.sat&&Math.abs(hypot(...a.q)-1)<1e-10)
}
for(let mode of [1,2])assert(adcs10({...p,mode,orbits:1}).point<2)
