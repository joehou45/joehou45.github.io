function grid15(){
 let rows=[]
 for(let i=0;i<12;i++){
  let lat=(30+(i+.5)*25/12)*D,n=i<6?9:6
  for(let j=0;j<n;j++){
   let l=(-130+(j+.5)*20/n)*D
   rows.push([cos(lat)*cos(l),cos(lat)*sin(l),sin(lat)])
  }
 }
 return rows
}
// Route from satellite zero to every reachable peer, propagation and relay delay.
function mesh15(pos,r,p){
 let n=pos.length,d=Array(n).fill(Infinity),done=new Set()
 d[0]=0
 for(let k=0;k<n;k++){
  let u=-1
  for(let i=0;i<n;i++)if(!done.has(i)&&isFinite(d[i])&&(u<0||d[i]<d[u]))u=i
  if(u<0)break
  done.add(u)
  for(let j=0;j<n;j++)if(!done.has(j)){
   let c=clamp(dot(pos[u],pos[j]),-1,1),L=r*sqrt(2-2*c)
   if(L<=p.isl&&r*sqrt((1+c)/2)>R)d[j]=Math.min(d[j],d[u]+L/299.792458+p.delay)
  }
 }
 return d.slice(1).filter(Number.isFinite)
}
function walker15(P,S,p){
 let r=R+p.alt,n=P*S,rate=sqrt(MU/r**3),k=1.5*rate*1.08262668e-3*(R/r)**2,ci=-2*PI/(365.2422*86400*k),si=sqrt(1-ci*ci)
 let grid=grid15(),cap=cos(footprint(p.alt,p.cone)),gaps=grid.map(()=>({last:-1,total:0,num:0})),links=0,ms=0,frames=0,snapshot
 for(let t=0;t<=172800;t+=30){
  let pos=[]
  for(let i=0;i<P;i++){
   let o=2*PI*i/P-(k*ci+2*PI/86164.0905)*t
   for(let j=0;j<S;j++){
    let a=2*PI*(j/S+i/n)+(rate+k*(4*ci*ci-1))*t
    pos.push([cos(o)*cos(a)-sin(o)*ci*sin(a),sin(o)*cos(a)+cos(o)*ci*sin(a),si*sin(a)])
   }
  }
  if(!t)snapshot=pos.flat()
  if(t%300===0){
   let l=mesh15(pos,r,p);frames++;links+=l.length;ms+=l.reduce((a,b)=>a+b,0)
  }
  for(let j=0;j<grid.length;j++){
   let [x,y,z]=grid[j],g=gaps[j]
   for(let u of pos)if(x*u[0]+y*u[1]+z*u[2]>=cap){
    if(g.last<0?t>0:t>g.last+30){g.total+=t-Math.max(g.last,0);g.num++}
    g.last=t;break
   }
  }
 }
 let avg=gaps.map(g=>{
  if(g.last<172800){g.total+=172800-Math.max(0,g.last);g.num++}
  return g.total/Math.max(g.num,1)/3600
 })
 return {P,S,n,mean:avg.reduce((x,y)=>x+y)/avg.length,worst:Math.max(...avg),connected:n===1?0:100*links/frames/(n-1),ms:links?ms/links:0,cost:n*p.unitCost+P*p.planeCost,snapshot,inc:acos(ci)/D}
}
function front15(set){
 return set.filter(x=>!set.some(y=>y.cost<=x.cost&&y.n<=x.n&&y.worst<=x.worst&&(y.cost<x.cost||y.n<x.n||y.worst<x.worst)))
}
jobs9[15]=(m,p,f)=>{
 let set=[]
 for(let i=1;i<=p.planes;i++)for(let j=1;j<=p.per;j++){
  set.push(walker15(i,j,p));f(set.length/(p.planes*p.per))
 }
 let front=front15(set),seed=set.at(-1),base=set[0]
 return {seed,metrics:[['前緣 / 全部',front.length+' / '+set.length],['單星平均 h',base.mean.toFixed(2)],['最大構型平均 h',seed.mean.toFixed(2)],['改善倍數',(base.mean/seed.mean).toFixed(2)]],desc:'枚舉 Walker Δ F=1，依衛星數、最差格點平均重訪和成本篩選 Pareto 前緣。美西 90 格、48 小時、30 秒含首尾空窗。每 5 分鐘重建星間鏈路，統計首星至其餘星的可達率與可達路徑平均延遲。',head:['前緣','面×顆','總數','最差 h','平均 h','相對成本','可達 %','ms'],rows:set.sort((a,b)=>a.worst-b.worst).map(x=>[front.includes(x)?'✓':'',x.P+'×'+x.S,x.n,x.worst.toFixed(3),x.mean.toFixed(3),x.cost,x.n>1?x.connected.toFixed(1):'—',x.ms?x.ms.toFixed(2):'—'])}
}
views9[15]=(root,r,p)=>{
 summary9(root,r)
 let x=r.seed,note=document.createElement('p');root.prepend(note)
 gpu8({planes:x.P,per:x.S,h:p.alt,inc:x.inc},{snapshot:x.snapshot,count:x.n}).then(v=>note.textContent=v).catch(()=>note.textContent='CPU 模式')
}
registerLab(15,'星座最佳化',{planes:['最多軌道面',3,1,5],per:['每面最多顆數',4,1,6],alt:['高度 km',700,300,1200],cone:['半錐角 °',40,1,80],unitCost:['每顆成本',1,0,10000],planeCost:['每面成本',2,0,10000],isl:['星間距離上限 km',6000,1,20000],delay:['每跳處理 ms',2,0,1000]},(...a)=>runPanel9(15,...a))
notes9.push('V15 · B9 美西 90 格單星平均 14.02 h（+0.19）、最差格點 23.983 h（+0.003），3×4 平均 1.56 h（+0.03），改善 8.97 倍。J2 球形近似，CPU 枚舉、WebGPU 首幀比對。')
