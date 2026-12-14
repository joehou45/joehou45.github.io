function rect12(v,[x,y,z],h,w){
 let f=dot(v,z)
 return f>0&&Math.abs(dot(v,x))<=f*Math.tan(h*D)&&Math.abs(dot(v,y))<=f*Math.tan(w*D)
}
const schedule12={
 enabled:(m,p)=>p.plan12,channels:['slewing','tilt','targetId','slewW'],
 init(st){st.axis=basis[2];st.targetId=-1},
 before(st,dt,{p,m,s}){
  let a=st.att,choice,best=-Infinity,avail=(st.power.socWh-p.low*p.wh/100)*p.discharge/100
  let room=st.data.capMbit-st.data.storedMbit,base=p.bus+p.adcs
  let tx=st.act.downlink&&p.tx&&st.data.storedMbit>0&&avail>(base+p.radio)*dt/36/p.rail
  st.act.downlink=tx
  if(st.act.imaging&&p.cam&&room>=dt*p.img){
   for(let id of st.geo.targetsInView){
    let g=ground(m.sites[id],a.t),los=unit(add3(g,a.r,-1)),sunEl=asin(clamp(dot(unit(g),a.sun),-1,1))/D
    let theta=acos(clamp(dot(los,a.earth),-1,1))/D,score=sunEl-2*theta
    if(theta>p.off||sunEl<p.elev||score<=best)continue
    let u=body10(a.q,los),angle=acos(clamp(dot(st.axis,u),-1,1))/D
    let reserve=(slew10(angle,p.speed,p.wheel).wh+(base+p.camera+(tx?p.radio:0))*dt/3600)*100/p.rail
    if(reserve<=avail){choice={id,los,u};best=score}
   }
  }
  let goal=choice?.u||basis[2],dist=acos(clamp(dot(st.axis,goal),-1,1)),cost=slew10(dist/D,p.speed,p.wheel)
  st.slewing=+(cost.sec>dt+1e-8)
  let frac=cost.sec?Math.min(1,dt/cost.sec):1
  st.axis=unit(add3(scale3(st.axis,1-frac),goal,frac))
  st.slewW=p.wheel*Math.min(dt,cost.sec)/dt
  st.tilt=acos(clamp(st.axis[2],-1,1))/D
  st.targetId=choice?.id??-1
  let q=unit([1+st.axis[2],...cross3(basis[2],st.axis)])
  a.q=qmul(a.q,q);a.axes=basis.map(u=>qrot(a.q,u))
  st.act.imaging=!!choice&&!st.slewing&&rect12(choice.los,basis.map(v=>qrot(qmul(a.q,[cos(p.mount*D/2),0,sin(p.mount*D/2),0]),v)),p.hf,p.vf)
 },
 step(st){st.power.loadW+=st.slewW}
}
hooks9.planner=schedule12
// EPS reads the final commanded orientation and wheel load.
const epsHook12=hooks9.eps
delete hooks9.eps
hooks9.eps=epsHook12
jobs9[12]=(m,p,f)=>{
 let r=coupled11(m,{...labCfg(11,m),...p,attitude:1,plan12:true},f),c=r.channels,frames=0,slewWh=0
 for(let i=0;i<c.t.length;i++){
  frames+=c.image[i];slewWh+=c.slewW[i]*(c.t[i]-(i?c.t[i-1]:r.start))/H
 }
 r.metrics=[['拍攝步數',frames],['機動 Wh',slewWh.toFixed(3)]]
 r.desc+=' V9 可見窗口內優先清空資料，依日照仰角減兩倍離軸角選目標。每步預留電力與容量，理想追蹤，機動未完成禁止拍攝。'
 r.groups.push(['tilt'],['slewW'])
 return {...r,frames,slewWh}
}
registerLab(12,'聯合排程',{profile:['任務',0,['FIREYE','目前任務']],mount:['相機安裝偏差 °',0,-45,45],hf:['水平半角 °',8,.1,85],vf:['垂直半角 °',6,.1,85],off:['最大離軸 °',40,0,75],elev:['最低太陽仰角 °',0,-90,90],speed:['機動上限 °/s',3,.01,30],wheel:['機動 W',2,0,100],cam:eps11.cam,tx:eps11.tx,dt:params9.dt,gb:params9.gb,wh:params9.wh},(...a)=>runPanel9(12,...a))
notes9.push('V12 · V9 的 B1–3 保留為幾何預算。預設理想追蹤與上限 3°/s，拍攝 455 步；0.02°/s 為 0 步。機動能耗另計，實際可用量見時間軸。')
