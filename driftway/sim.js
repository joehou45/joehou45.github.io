import {getTrip,tunnelDistance} from './routes-tw.js'
import {road,RAIL,clamp,abs,max,min,sin,cos,sqrt,hash,nearestTrack,nextTrack} from './road.js'
import {specs,RIGHT,TRAIN_LENGTH,ROLL_TIME,FLIGHT,RECHARGE,PEAK} from './fleet.js'
const dtMax=1/120;
function car(id,q,v,kind='gt',dir=1,player=false){
 const x=RIGHT*dir;
 return {id,q,x,v,kind,dir,player,size:specs[kind],yaw:0,steer:0,slide:0,spin:0,roll:0,pitch:0,cruise:player,braking:false,travel:0,hit:0,flash:0,cool:0,lane:x,target:v,wall:0,contacts:0,crash:null,lastTrain:null,grace:0,alert:null,lift:0,flight:0,lockout:0}
}
const driver=(id,q,kind)=>car(id,q,22,kind,1,true);
const oncoming=['truck','jeep','tesla','gt','jeep','truck','tesla'];
const width=a=>a.size.w*abs(cos(a.yaw))+a.size.l*abs(sin(a.yaw));
const reach=a=>a.size.l*abs(cos(a.yaw))+a.size.w*abs(sin(a.yaw));
function distance(q,t,mode){
 const h=(t-q)*.25;
 return h*(road(q+.5*h,mode).scale+road(q+1.5*h,mode).scale+road(q+2.5*h,mode).scale+road(q+3.5*h,mode).scale)
}
// Oriented rectangles in the road tangent plane. Direction is accounted for in relative velocity.
export function contact(a,b,mode){
 if(a.lift>b.lift+b.size.h+.05||b.lift>a.lift+a.size.h+.05)return;
 if(a.finished||b.finished||a.crash||b.crash||a.grace||b.grace||abs(a.q-b.q)>a.size.l+b.size.l+2||abs(a.x-b.x)>width(a)+width(b)+.6)return;
 const r=road((a.q+b.q)*.5,mode),dx=b.x-a.x,dz=(b.q-a.q)*r.scale*(1-r.curv*(a.x+b.x)*.5);
 const alpha=a.yaw-(b.q-a.q)*r.scale*r.curv*.5,beta=b.yaw+(b.q-a.q)*r.scale*r.curv*.5;
 const ca=cos(alpha),sa=sin(alpha),cb=cos(beta),sb=sin(beta);
 let depth=Infinity,nx=0,nz=0;
 for(let [ux,uz] of [[ca,-sa],[sa,ca],[cb,-sb],[sb,cb]]){
   const span=a.size.w*abs(ux*ca-uz*sa)+b.size.w*abs(ux*cb-uz*sb)+a.size.l*abs(ux*sa+uz*ca)+b.size.l*abs(ux*sb+uz*cb);
   const d=dx*ux+dz*uz,overlap=span-abs(d);
   if(overlap<=0)return;
   if(overlap<depth){depth=overlap;nx=d<0?-ux:ux;nz=d<0?-uz:uz}
 }
 return {nx,nz,depth,scale:r.scale*(1-r.curv*(a.x+b.x)*.5)}
}
export class Drive{
 constructor(mode=0,two=false,count=6){
   this.mode=mode;this.two=two;this.count=count;this.fleet=['tesla','tesla'];this.reset()
 }
 reset(start=0){
   this.trip=getTrip(this.mode);this.start=start;
   this.time=0;this.particles=[];this.crossings=new Map();
   this.players=[driver(0,start,this.fleet[0])];
   if(this.two)this.players.push(driver(1,start-26,this.fleet[1]));
   if(this.trip)for(let p of this.players)p.v=min(p.v,this.trip.speed[clamp(Math.round(p.q/3),0,this.trip.speed.length-1)]);
   this.populate()
 }
 setDuo(yes){
   if(this.two===yes)return;
   this.two=yes;
   const a=this.players[0];
   if(yes){
     const b=driver(1,a.q-26,this.fleet[1]);b.v=a.crash?16:a.v;this.players.push(b)
   }else this.players.length=1;
   this.populate()
 }
 select(id,kind){
   const p=this.players[id];
   if(!p||!specs[kind]||p.kind===kind||p.flight||p.crash)return;
   this.fleet[id]=kind;p.size=specs[kind];p.kind=kind;
   if(abs(p.x)>RAIL-width(p)||this.all.some(t=>t!==p&&contact(p,t,this.mode)))this.recover(p);
   p.v=min(p.size.max,p.v)
 }
 launch(p=this.players[0]){
   if(!p||p.finished||!p.player||p.kind!=='tesla'||p.crash||p.flight>0||p.lockout>0)return false;
   p.flight=FLIGHT;p.grace=0;
   this.onLaunch?.(p);return true
 }
 altitude(p,dt){
   if(p.flight<=0){p.lockout=max(0,p.lockout-dt);if(p.lockout<1e-7)p.lockout=0;return}
   p.flight=max(0,p.flight-dt);
   if(p.flight<1e-7){p.lift=0;p.flight=0;p.lockout=RECHARGE;this.onLand?.(p);return}
   const u=p.flight/FLIGHT;
   const h=this.trip?min(PEAK,2.9+max(0,tunnelDistance(this.trip,p.q)-12)*.068):PEAK;
   p.lift=h*(4*u*(1-u))**1.58
 }
 visitRail(){
   if(this.trip){this.mode=0;this.reset()}
   const track=nextTrack(this.players[0].q+60);
   this.crossings.clear();this.particles=[];
   for(let p of this.players){
     Object.assign(p,driver(p.id,track-100-25*p.id,p.kind),{travel:p.travel,contacts:p.contacts});
     p.v=19
   }
   this.populate();this.schedule()
 }
 populate(){
   const lead=max(...this.players.map(a=>a.q)),spread=lead-min(...this.players.map(a=>a.q))>430;
   this.traffic=[];let lanes=new Map();
   for(let i=0;i<this.count;i++){
     const dir=i%3===0?1:-1,anchor=spread?this.players[Math.floor(i/3)%2].q:lead;
     const key=anchor+':'+dir,j=lanes.get(key)||0;lanes.set(key,j+1);
     const gap=dir<0?clamp(1380/this.count,64,230):clamp(2380/this.count,120,360);
     let q=anchor+(dir<0?102:182)+j*gap+(j?hash(419*i)*gap*.2:0);
     if(dir>0&&j===1)q=anchor-110;
     const index=i-Math.floor(i/3)-1;
     let kind=dir<0?oncoming[index%oncoming.length]:['tesla','jeep','gt','truck'][Math.floor(i/3)%4];
     let v=dir<0?(kind==='truck'?17:20+hash(i+72)*5):i===0?24:16+hash(i*97)*6;
     if(kind==='truck')v=min(v,18);
     let a=car(i+2,q,v,kind,dir);this.traffic.push(a);
     this.clearSpawn(a)
   }
   this.all=this.players.concat(this.traffic)
 }
 clearSpawn(t){
   for(let tries=0;tries<100;tries++){
     let nearDriver=this.players.some(p=>abs(p.q-t.q)<34);
     let nearTrack=!this.trip&&abs(t.q-nearestTrack(t.q))<24;
     if(!nearDriver&&!nearTrack&&!this.traffic.some(o=>o!==t&&t.dir===o.dir&&abs(t.q-o.q)<53))return;
     t.q+=38
   }
 }
 toggleCruise(){
   const enable=this.players.some(a=>!a.cruise);
   for(let p of this.players){p.cruise=enable;p.lane=RIGHT}
 }
 recover(a){
   let q=a.q;
   for(let i=0;i<140;i++){
     if((this.trip||abs(q-nearestTrack(q))>=21)&&!this.all.some(b=>a!==b&&b.dir===1&&abs(b.q-q)<20))break;
     q+=7
   }
   if(this.trip)q=clamp(q,0,this.trip.length-18);
   Object.assign(a,{finished:false},driver(a.id,q,a.kind),{travel:a.travel,contacts:a.contacts,v:14,grace:.6,lockout:a.flight?RECHARGE:a.lockout})
 }
 respawn(t){
   const [a,b]=this.players;
   let driver=b&&abs(a.q-b.q)>430&&t.id%2?b:a;
   let base=driver.q;
   if(t.dir<0){
     let far=base+325;
     for(let o of this.traffic)if(o!==t&&o.dir<0&&o.q<base+1240)far=max(far,o.q);
     t.q=far+clamp(1200/this.count,68,215)*(1+hash(t.id+floorStep(this.time))*.21)
   }else{
     t.q=base+(t.q<base?495:-145);
     if(this.players.some(p=>abs(p.q-t.q)<90))t.q=base+490
   }
   t.x=t.lane;t.yaw=t.roll=t.spin=t.pitch=t.slide=0;t.v=t.target;t.lastTrain=null;t.cool=0;t.hit=0;
   this.clearSpawn(t)
 }
 recycle(){
   for(let t of this.traffic){
     if(t.crash||this.players.some(p=>t.q>p.q-(t.dir<0?68:196)&&t.q<p.q+1550))continue;
     this.respawn(t)
   }
 }
 // One shared train per crossing, seen at the same position by both drivers.
 schedule(){
   if(this.trip)return;
   for(let p of this.players){
     if(p.crash)continue;
     const q=nextTrack(p.q);
     if(q-p.q>160||this.crossings.has(q))continue;
     const metres=distance(p.q,q,this.mode);
     if(metres>158)continue;
     const speed=20,arrival=clamp(metres/max(18,p.v)-1.28,1.35,6.9);
     this.crossings.set(q,{q,speed,head:-arrival*speed,dir:Math.round(q/864)%2?-1:1,red:true})
   }
   for(let [q,c] of this.crossings){
     if(this.players.every(p=>p.q>q+280||p.q<q-1650))this.crossings.delete(q)
   }
 }
 tickTrack(dt){
   this.schedule();
   for(let c of this.crossings.values()){
     c.head+=dt*c.speed;c.red=c.head<TRAIN_LENGTH+8
   }
 }
 crossing(a,r){
   let c=this.crossings.get(nearestTrack(a.q));
   a.alert=null;
   if(!c||!c.red)return Infinity;
   let dz=(c.q-a.q)*a.dir*r.scale;
   if(dz>0&&dz<220){
     a.alert={q:c.q,metres:Math.round(dz),red:true};
     if(dz>4+reach(a))return dz-9.5-reach(a)
   }
   return Infinity
 }
 testTrain(a){
   let c=this.crossings.get(nearestTrack(a.q));
   if(!c||!c.red||a.crash||a.lift>4.46||abs(c.q-a.q)>8)return;
   let z=abs(c.q-a.q)*road(c.q,this.mode).scale;
   let x=a.x*c.dir;
   if(z>reach(a)+1.57||c.head<x-width(a)||c.head-TRAIN_LENGTH>x+width(a))return;
   const side=Math.sign(a.q-c.q)||-a.dir;
   // A passing train is one continuous obstruction, even if the throttle stays down.
   if(a.lastTrain===c){
     a.q=c.q+side*(reach(a)+1.58)/road(c.q,this.mode).scale;
     if(side!==a.dir)a.v=0;
     return
   }
   this.impact(a,max(26,a.v),c.dir,1,'train',true);
   if(a.crash){
     a.lastTrain=c;
     // Reserve room for the rolling roof and the crossing light on the shoulder.
     const space=3.95-Math.hypot(a.size.w,a.size.h*.5)-a.x*c.dir;
     a.crash.kick=c.dir*clamp(space/.43,-5.8,3.1);
     a.crash.sign=-Math.sign(a.crash.kick||c.dir);
     a.crash.speed=side*max(5.5,(reach(a)+1.57-z+2.2)*1.55)
   }
 }
 impact(p,strength,side,front,kind,heavy=false){
   if(p.crash||p.grace||(!heavy&&(p.cool>0||strength<.8)))return;
   p.hit=clamp(strength/15,.15,1);p.flash=.68;p.cool=.38;p.contacts++;p.event=kind;
   if(heavy){
     const s=side?Math.sign(side):p.id%2?-1:1;
     p.crash={t:0,startHeight:p.lift,sign:s,energy:clamp(strength/33,.55,1.26),
       kick:-s*4.1,speed:p.dir*min(p.v*.63,27)};
     if(p.flight){p.flight=0;p.lockout=RECHARGE;p.lift=0}
     p.braking=false;p.alert=null;p.slide=p.spin=0
   }
   if(p.player)this.onImpact?.(p,strength);
   for(let i=0;i<3+strength*.3&&i<12;i++){
     let r=hash((this.time*1200|0)+i*81);
     this.particles.push({x:p.x+side*p.size.w,q:p.q+front*(p.size.l-.18)/road(p.q,this.mode).scale,h:.4+(p.crash?.startHeight||0),v:p.dir*p.v*(.1+r*.4)-5,dx:(hash(i+91)-.5)*9,dy:r*3.6,life:.1+hash(i+123)*.19})
   }
 }
 tumble(p,dt,r){
   const c=p.crash;
   c.t=min(ROLL_TIME,c.t+dt);
   const u=c.t/ROLL_TIME,settle=Math.exp(-5*dt);
   // Slide on the same road. Reverse recoil dies away before the tyres regain grip.
   const velocity=c.speed*Math.exp(-.86*c.t)*(c.speed*p.dir<0?1-u**4:1);
   const limit=RAIL-p.size.w,dx=clamp(p.x+c.kick*dt,-limit,limit)-p.x;
   p.q+=velocity*dt/(r.scale*(1-r.curv*p.x));p.x+=dx;
   p.travel+=Math.hypot(velocity*dt,dx);p.v=abs(velocity);
   c.kick*=Math.exp(-2.25*dt);
   p.yaw*=settle;p.roll*=settle;p.pitch*=settle;p.steer*=settle;
   if(c.t>=ROLL_TIME-1e-8){
     p.crash=null;
     p.v=max(0,velocity*p.dir);
     p.wall=.12
   }
 }
 fence(p){
   if(p.crash)return;
   let limit=RAIL-width(p);
   if(abs(p.x)<=limit)return;
   let side=p.x<0?-1:1,into=side*(p.v*sin(p.yaw)+p.slide);
   p.x=side*limit;
   if(into>0){
     if(!p.wall){
       if(p.lift<.83)this.impact(p,into,side,0,'rail',into>=11.5||p.v>39&&into>4);
       if(p.crash)return;
       p.v=max(0,p.v-into*1.1);p.yaw=-side*min(.15,into*.022);p.spin=-side*.18;
       p.slide=-side*min(2,into*.38)
     }else{p.yaw=0;p.slide=-side*.24;p.v*=.992}
     p.wall=.21
   }
 }
 collide(a,b){
   const hit=contact(a,b,this.mode);if(!hit)return;
   if((a.flight&&a.flight<FLIGHT/2&&a.lift>.16)||(b.flight&&b.flight<FLIGHT/2&&b.lift>.16)){
     for(let p of [a,b])this.impact(p,18,Math.sign(p.x)||1,0,'car',true);
     return
   }
   let {nx,nz,depth,scale}=hit;
   let ma=1/a.size.mass,mb=1/b.size.mass;
   if(abs(nx)>.6){
     if(a.x*nx< -4.07)ma=.03;
     else if(b.x*nx>4.07)mb=.03
   }
   const f=ma/(ma+mb),sep=depth+.003;
   a.x-=nx*sep*f;b.x+=nx*sep*(1-f);a.q-=nz*sep*f/scale;b.q+=nz*sep*(1-f)/scale;
   const along=a.dir*a.v*cos(a.yaw)-b.dir*b.v*cos(b.yaw);
   const closing=(a.v*sin(a.yaw)+a.slide-b.v*sin(b.yaw)-b.slide)*nx+along*nz;
   if(closing<=0)return;
   const heavy=closing>=12.5||a.dir!==b.dir&&abs(along)>22&&abs(nz)>.26;
   for(let [p,s,w] of [[a,-1,f],[b,1,1-f]]){
     // Keep the cars on their own side of the impact plane, even during a rollover.
     const after=p.dir*p.v+s*1.22*closing*w*nz;
     this.impact(p,closing,-s*nx,-s*nz,'car',heavy);
     if(p.crash){
       p.crash.speed=clamp(after*.64,-18,24);
       // A head-on blow deflects the two vehicles apart, towards their own sides.
       const frontal=a.dir!==b.dir&&abs(nz)>.65;
       p.crash.kick=frontal?p.dir*7.3:s*(nx<0?-1:1)*(4.6+abs(nx)*3.4);
       if(p.kind==='truck')p.crash.kick*=.64;
       p.crash.sign=-Math.sign(p.crash.kick);
       continue
     }
     p.v=clamp(p.v+p.dir*s*1.22*closing*w*nz-abs(nx)*closing*.22,0,p.size.max);
     p.slide=clamp(p.slide+s*1.22*closing*w*nx,-8,8);
     p.spin+=s*(nx*.07+nz*(b.x-a.x)*.015)*min(closing,10)
   }
 }
 tick(dt,keys=[]){
   if(dt>dtMax+1e-7){let n=Math.ceil(dt/dtMax);for(let i=0;i<n;i++)this.tick(dt/n,keys);return}
   this.time+=dt;this.tickTrack(dt);
   for(let a of this.all){
     if(a.finished)continue;
     let r=road(a.q,this.mode),ctrl=a.player?keys[a.id]:null;
     a.hit=max(0,a.hit-dt*1.95);a.flash=max(0,a.flash-dt);a.cool=max(0,a.cool-dt);a.wall=max(0,a.wall-dt);a.grace=max(0,a.grace-dt);
     if(a.player)this.altitude(a,dt);
     let drive=ctrl?.gas||0,brake=ctrl?.brake||0,steer=ctrl?.turn||0;
     if(steer||drive||brake)a.cruise=false;
     if(a.crash){this.tumble(a,dt,r);continue}
     let auto=!a.player||a.cruise,old=a.v,acc=0;
     const stop=this.crossing(a,r);
     if(auto){
       let target=a.player?23:a.target;
       if(this.trip){
         const speeds=a.dir<0?this.trip.reverse:this.trip.speed;
         const j=clamp(Math.round(a.q/3),0,speeds.length-1);
         target=min(target,speeds[j]*(a.kind==='truck'?.81:1));
         if(a.player)target=min(target,sqrt(7.4*max(0,this.trip.length-a.q)));
       }
       if(a.flight)target=max(23,a.v);
       if(!a.flight&&stop<Infinity)target=min(target,sqrt(max(0,stop)*7.3),max(0,stop)*1.05);
       for(let b of this.all){
         let ahead=(b.q-a.q)*a.dir;
         if(a.flight||b.finished||b.lift>a.size.h+.05||b===a||a.dir!==b.dir||ahead<=0||ahead>100||abs(b.x-a.x)>a.size.w+b.size.w+.3)continue;
         let gap=ahead*r.scale-a.size.l-b.size.l;
         target=min(target,max(0,b.v+(gap-4-a.v*1.17)*.8));
         if(gap<2)target=min(target,max(0,b.v-2))
       }
       acc=clamp((target-a.v)*2,-15,a.player?4.2:2.5);
       a.steer*=Math.exp(-9*dt);
       let ideal=clamp((a.lane-a.x)*.105,-.215,.215);
       a.yaw+=(ideal-a.yaw)*min(1,dt*5)
     }else{
       acc=drive*(a.size.acc*(1-.38*a.v/a.size.max))-brake*a.size.brake-.46-.0015*a.v*a.v-6*r.grade;
       if(a.v<.1&&!drive)acc=min(0,acc);
       if(abs(a.x)>4)acc-=3.5*min(1,a.v/5);
       a.steer+=(steer-a.steer)*min(1,dt*9);
       let ideal=a.steer*clamp((a.kind==='truck'?5.1:6.6)/(a.v+4),.105,.42)-r.curv*a.v*(this.trip?.055+.00037*a.v:.095+.0009*a.v);
       a.yaw+=(ideal-a.yaw)*min(1,dt*6.4)
     }
     // Build forward thrust gradually so a stopped driver climbs before reaching the tracks.
     if(a.flight&&!brake&&old<21)acc=max(acc,min(13,(21-old)/dt));
     a.v=clamp(old+acc*dt,0,a.size.max);
     a.yaw=clamp(a.yaw+a.spin*dt,-.52,.52);
     a.braking=brake||acc<-3.5||auto&&!a.flight&&stop<.6;
     a.slide*=Math.exp(-4.5*dt);a.spin*=Math.exp(-6.2*dt);
     a.roll+=(clamp(a.steer*(a.flight?.11:.045)+a.slide*.009+r.curv*a.v*.056,-.08,.08)-a.roll)*dt*6;
     a.pitch+=((a.flight?.089*(a.flight-1.35):clamp(acc*.0016,-.027,.022))-a.pitch)*dt*5;
     a.x+=(sin(a.yaw)*a.v+a.slide)*dt;
     a.q+=a.dir*a.v*cos(a.yaw)*dt/(r.scale*(1-r.curv*a.x));a.travel+=a.v*dt;
     this.fence(a);this.testTrain(a)
   }
   for(let pass=0;pass<3;pass++){
     for(let i=0;i<this.all.length;i++){
       let a=this.all[i];for(let j=i+1;j<this.all.length;j++){let b=this.all[j];if(abs(a.q-b.q)<13)this.collide(a,b)}
       this.fence(a)
     }
   }
   if(this.trip)for(let a of this.players){
     if(a.q>=this.trip.length){
       a.q=this.trip.length;
       if(!a.crash){a.finished=true;a.v=0;a.cruise=false;a.braking=true;a.flight=a.lift=0}
     }
   }
   this.recycle();
   for(let a of this.particles){a.x+=a.dx*dt;a.q+=a.v*dt;a.h+=a.dy*dt;a.dy-=12*dt;a.life-=dt}
   if(this.particles.length)this.particles=this.particles.filter(p=>p.life>0&&p.h>0)
 }
}
const floorStep=t=>Math.floor(t*3)
