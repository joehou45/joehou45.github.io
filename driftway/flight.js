import {Mesh,lerp,mul} from './mesh.js'
import {sin,cos,PI,hash,min,clamp} from './road.js'
import {FLIGHT} from './fleet.js'
// Concentric streams are rebuilt in vehicle space; the two forward jets are shorter.
function plume(m,x,y,z,r,len,drift,light,base,t){
 let last=null;
 for(let i=0;i<=12;i++){
   const a=i*PI/6,p=[x+r*cos(a),y,z+r*sin(a)],q=[x+r*.73*cos(a),y-len*.42,z+r*.73*sin(a)-.42*drift];
   if(last){
     m.quad(last[0],p,q,last[1],lerp(light,base,.33+.28*cos(a*3+t)),6);
     m.tri(last[1],q,[x+.032*sin(t),y-len,z-drift],lerp(light,base,.73+.16*sin(a*4+t)),6)
   }
   last=[p,q]
 }
}
export function jets(p,f,time){
 if(!p.flight)return;
 const m=new Mesh(),boost=clamp(min(FLIGHT-p.flight,p.flight)*5,.07,1),t=time*64;
 for(let side of [-1,1])for(let axle of [-1,1]){
   let rear=axle<0,x=side*(rear?.684:.71),y=rear?.29:.189,z=rear?-2.267:.843;
   let power=min(.34+p.lift,boost*(rear?2.56:1.58))*(.95+.07*sin(t+side+axle));
   let drift=power*(rear?.43:.17);
   plume(m,x,y,z,.122,power,drift,[.72,1,1],[.038,.32,1],t+axle*side);
   plume(m,x,y,z-.057,.065,power*.76,drift*.93,[1,1,1],[.2,.95,1],t+side);
   for(let i=0;i<10;i++){
     let u=(time*2.7+hash(33*i+side*98))%1;
     let sx=x+(hash(i*781+side)-.5)*(.16+u*.43),sy=y-power*(u+.33),sz=z-drift*(u+.33)-.11;
     if(sy< -p.lift)continue;
     m.tri([sx,sy,sz],[sx+.018,sy-.017,sz],[sx+.02,sy-.157,sz-.068],i%2?0x8aecff:0x238dff,6)
   }
 }
 return {mesh:m.finish(),f,temporary:true}
}
