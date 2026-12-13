import {landmarks} from './north.js'
import {getTrip,tunnelDistance} from './routes-tw.js'
import {surroundings} from './terrain.js'
import {highway} from './highway.js'
import {road,place,frame,local,cos,sin,PI,clamp,min,max,abs,add,dot,sub,unit,cross} from './road.js'
import {Mesh,flat} from './mesh.js'
import {themes,segment,skyline} from './land.js'
import {wheel,paints,cockpit,steering,instrument} from './car.js'
import {buildVehicle} from './vehicles.js'
import {pose} from './crash.js'
import {ROLL_TIME} from './fleet.js'
import {mul} from './mesh.js'
import {jets} from './flight.js'
import {railObjects} from './railway.js'
export function camera(p,mode,cam,aspect,time,orbit=0,zoom=1){
 if(mode>=5&&cam!==1&&cam!==2){
   let gap=tunnelDistance(getTrip(mode),p.q)
   orbit*=.07+.93*clamp((gap-17)/29)
 }
 const roll=p.crash?sin(PI*clamp(p.crash.t/ROLL_TIME))**2:0;
 if((p.flight||p.crash)&&cam!==3)cam=0;
 let r=road(p.q,mode),r1=road(p.q+6,mode),f=frame(r,p.x);
 let dir=Math.atan2(r.dx,r.dz??1),ahead=Math.atan2(r1.dx,r1.dz??1);
 let yaw=dir+Math.atan2(sin(ahead-dir),cos(ahead-dir))*.28+p.yaw*.19;
 let grade=Math.atan(r.grade)*.62;
 let snap=p.hit*.037,shiver=sin(time*107)*snap;
 let wide=cam===3,hood=cam===1,cabin=cam===2;
 let dist=(wide?11.6:8.55)*zoom*max(1,min(1.55,.86/aspect));
 const size=p.size,truck=p.kind==='truck',jeep=p.kind==='jeep';
 // Keep the chase camera tracking the same car throughout the roll.
 const height=p.crash?p.crash.startHeight*(1-clamp(p.crash.t/ROLL_TIME))**2:p.lift;
 dist+=height*.77+roll*2.75;
 dist*=truck?1.98:jeep?1.17:1;
 if(mode>=5){
   let bend=max(abs(r.curv),abs(road(p.q-dist*.65,mode).curv),abs(road(p.q-dist,mode).curv))
   let scale=clamp(1-bend*6,0,1)
   const low=truck?10.9:jeep?7.8:6.8
   dist=min(dist,low+scale*max(0,dist-low))
 }
 let pos=local(f,-sin(orbit)*dist-p.steer*.24,(wide?4.15:2.55)*(truck?2.36:jeep?1.31:1),-dist*cos(orbit));
 let pitch=grade-(wide?.16:.068)+shiver*.27-(truck?.061:jeep?.019:0);
 pos[1]+=height*1.241+roll*(truck?1.8:1.1);pitch-=height*.036;
 yaw+=orbit;
 if(cabin){
   const cabinFrame=frame(r,p.x,p.yaw,p.roll,p.pitch);
   pos=local(cabinFrame,-.35,size.eye,size.seat);
   let heading=unit(add(cabinFrame.z,cabinFrame.y,-.066+shiver*.24));
   let axis=unit(cross(cabinFrame.y,heading));
   let right=add(axis.map(x=>x*cos(orbit*.25)),heading,-sin(orbit*.25));
   let dir=add(heading.map(x=>x*cos(orbit*.25)),axis,sin(orbit*.25));
   return {pos,forward:dir,side:right,up:cross(dir,right),aspect,lens:1/Math.tan((aspect<.85?80:71)*PI/360),q:p.q,time,mode,cam}
 }else if(hood){
   pos=local(frame(r,p.x,p.yaw),0,size.eye+.2,size.seat+.77);pitch=grade-.072+shiver*.31;
   yaw=dir+p.yaw*.86+orbit*.55
 }else if(abs(orbit)>.01){
   let focus=local(f,0,size.h*.52+height+roll*1.4,0),dir=sub(focus,pos),k=clamp(abs(orbit)*1.8);
   pitch+=(Math.atan2(dir[1],Math.hypot(dir[0],dir[2]))-pitch)*k;
   yaw+=(Math.atan2(sin(Math.atan2(dir[0],dir[2])-yaw),cos(Math.atan2(dir[0],dir[2])-yaw)))*k
 }
 if(mode>=5&&!hood){
   const back=road(p.q-dist,mode),near=tunnelDistance(getTrip(mode),p.q)
   const bend=clamp((abs(r.curv)+abs(back.curv))*.5*dist*2.4)
   const factor=(1-clamp(abs(orbit)*1.4))*max(bend,1-clamp((near-22)/18))
   if(factor>.001){
      const o=place(back,p.x),vx=f.o[0]-o[0],vz=f.o[2]-o[2]
      let correction=Math.atan2(vx,vz)-dir
      yaw+=Math.atan2(sin(correction),cos(correction))*factor*.92
      pos[0]+=(o[0]-pos[0])*factor;pos[2]+=(o[2]-pos[2])*factor
      pos[1]+=(o[1]-f.o[1]+dist*r.grade)*factor
   }
   if(near<46){
      let h=clamp((46-near)/20),roof=back.y+(truck?5.51:5.1)
      const high=max(0,pos[1]-roof)
      pos[1]-=h*high;pitch+=h*Math.atan2(high,dist)*.85
   }
 }
 if(mode===8&&!hood&&!wide)pitch+=.075*(1-clamp(abs(orbit)))
 pos[1]+=shiver;
 let forward=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)];
 let side=[cos(yaw),0,-sin(yaw)],up=cross(forward,side);
 let tilt=r.bank*.29+p.roll*.17+shiver*.21;
 side=unit(add(side,up,tilt));up=cross(forward,side);
 return {pos,forward,side,up,aspect,lens:1/Math.tan((hood?68:(wide?58:mode===8?62:52)+p.v*.09)*PI/360),q:p.q,time,mode,cam}
}
export class Landscape{
 constructor(lite,dispose){this.lite=lite;this.drop=dispose;this.tiles=new Map();this.models=new Map();this.wheel=wheel();this.steering=steering();this.interiors=new Map();this.last=null;this.railCache=new Map();this.carShadows=new Map()}
 setup(mode){
   if(this.t?.mode===mode)return;
   this.t=themes[mode];
   if(this.sky)this.drop(this.sky);
   for(let a of this.tiles.values())this.drop(a);
   this.tiles.clear();this.sky=this.t.tw?null:skyline(this.t,this.lite);
   if(this.t.tw)this.terrain=Object.assign(getTrip(mode),this.t)
 }
 cars(s,p,batch,cam,orbit){
   let lite=this.lite;
   for(let o of s.all){
     let distance=abs(o.q-p.q),hero=o===p,close=distance<23;
     if(o.finished&&!hero||s.trip&&s.mode!==6&&(o.q< -98||o.q>s.trip.length+68))continue;
     if(distance>(lite?205:330)||(o.q<p.q-9&&abs(orbit)<.4))continue;
     // Avoid a chase camera inside a pursuing vehicle.
     if(!hero&&cam!==1&&cam!==2&&o.q<p.q-2.3&&o.q>p.q-14&&abs(o.x-p.x)<1.54&&abs(orbit)<.65)continue;
     let r=road(o.q,s.mode),f=pose(r,o);
     const size=o.size;
     if(hero&&cam===2){
       f={...f,o:local(f,0,size.eye-1.185,size.seat+.16)};
       const paint=o.kind==='tesla'&&o.id===0?0xf02c2a:paints[o.id];
       if(!this.interiors.has(paint))this.interiors.set(paint,cockpit(paint));
       batch.push({mesh:this.interiors.get(paint),f,interior:true});
       batch.push({mesh:instrument(o.v),f,temporary:true,interior:true});
       let angle=-o.steer*.82-o.yaw*.68-r.curv*7.1;
       let ax=add(f.x.map(x=>x*cos(angle)),f.y,sin(angle)),ay=add(f.y.map(x=>x*cos(angle)),f.x,-sin(angle));
       batch.push({mesh:this.steering,f:{o:local(f,-.35,.907,.25),x:ax,y:ay,z:f.z},interior:true});
       continue
     }
     let detail=hero||distance<10?2:distance<(lite?26:48)?1:0;
     const paint=o.player?(o.kind==='tesla'&&o.id===0?0xf02c2a:paints[o.id]):({truck:0xe34923,tesla:0xebf2fb,jeep:0x78874d})[o.kind]||paints[2+(o.id-2)%8];
     const key=o.kind+':'+paint+':'+detail;
     if(!this.models.has(key))this.models.set(key,buildVehicle(o.kind,paint,detail));
     if(close||!lite){
       if(!this.carShadows.has(o.kind)){
         const blob=new Mesh();
         blob.shadow(0,.045,0,size.w*1.49,size.l*1.27,.63);
         blob.shadow(0,.048,0,size.w*1.22,size.l*1.13,.73);
         this.carShadows.set(o.kind,blob.finish())
       }
       batch.push({mesh:this.carShadows.get(o.kind),f:frame(r,o.x,o.yaw),shadow:true})
     }
     batch.push({mesh:this.models.get(key),f,brake:o.braking?1:0,car:true});
     if(o.flight)batch.push(jets(o,f,s.time));
     if(detail===2){
       for(let side of [-1,1])for(let z of size.axles){
         const wheelFrame=o.crash||o.flight?f:frame(r,o.x,o.yaw+(o.dir<0?PI:0));
         const turn=z>0?o.steer*.25:0;
         const w=o.travel/size.tyre,k=size.tyre/.356;
         const centre=local(wheelFrame,side*size.track,size.tyre,z);
         let x=add(mul(wheelFrame.x,cos(turn)),wheelFrame.z,-sin(turn));
         let zaxis=add(mul(wheelFrame.z,cos(turn)),wheelFrame.x,sin(turn));
         batch.push({mesh:this.wheel,f:{o:centre,x:mul(x,k),y:mul(add(mul(wheelFrame.y,cos(w)),zaxis,sin(w)),k),z:mul(add(mul(zaxis,cos(w)),wheelFrame.y,-sin(w)),k)},car:true})
       }
     }
   }
 }
 build(s,p,view,orbit){
   this.setup(s.mode);
   const lite=this.lite,centre=Math.floor(p.q/72),back=abs(orbit)>.34?(lite?4:7):1;
   let batch=[],shadows=[];
   if(this.t.tw){
     const touch=(key,build,near)=>{
       let m=this.tiles.get(key)
       if(!m){m=build();this.tiles.set(key,m)}
       m.seen=s.time;batch.push({mesh:m,f:flat,near})
     }
     if(s.mode>=8)touch('landmarks',()=>landmarks(this.terrain),s.mode===8&&abs(p.q-3660)<280)
     surroundings(this.terrain,p,view,lite,touch,(i,d)=>{
       let level=d<(lite?0:178)?0:d<(lite?125:396)?1:2
       touch('R'+i+':'+level,()=>highway(this.terrain,i,level),d<179)
     })
     for(let [k,m] of this.tiles)if(m.seen>s.time||s.time-m.seen>1.6){this.drop(m);this.tiles.delete(k)}
   }else{
   const horizon={...flat,o:[view.pos[0],0,view.pos[2]]};
   batch.push({mesh:this.sky,f:horizon,sky:true});
   for(let i=centre-back;i<=centre+(lite?7:10);i++){
     let level=lite?abs(i-centre)<3?1:2:abs(i-centre)<5?0:1;
     let key=i+':'+level;
     if(!this.tiles.has(key))this.tiles.set(key,segment(i,this.t,level));
     batch.push({mesh:this.tiles.get(key),f:flat,near:abs(i-centre)<=2})
   }
   for(let [k,m] of this.tiles)if(s.players.every(a=>abs(m.index-Math.floor(a.q/72))>12)){this.drop(m);this.tiles.delete(k)}
   railObjects(this,s,p,batch);
   }
   this.cars(s,p,batch,view.cam,orbit);
   if(s.particles.length){
     let m=new Mesh();
     for(let a of s.particles){
       let b=place(road(a.q,s.mode),a.x,a.h);
       m.tri(b,add(b,[.038,.039,0]),add(b,[.041,.16,-.29]),0xffc45e,6)
     }
     batch.push({mesh:m.finish(),f:flat,temporary:true})
   }
   return batch
 }
}
