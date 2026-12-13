import {frame,abs,PI,sin,cos,clamp,add,dot} from './road.js'
import {mul} from './mesh.js'
import {ROLL_TIME} from './fleet.js'

export function pose(r,p){
 const heading=p.yaw+(p.dir<0?PI:0),c=p.crash;
 if(!c){
   const f=frame(r,p.x,heading,p.roll,p.pitch);
   f.o[1]+=p.lift;return f
 }
 // Rotate around the centre of the body. Finish one complete turn on the wheels.
 const u=clamp(c.t/ROLL_TIME),h=p.size.h*.5,truck=p.kind==='truck';
 const angle=c.sign*2*PI*(u+u*u*(1-u)),ca=cos(angle),sa=sin(angle);
 const sway=sin(PI*u)**2;
 const f=frame(r,p.x,heading+c.sign*(truck?.09:.22)*sway,p.roll,p.pitch+(truck?.07:.13)*sin(2*PI*u)*sway);
 const up=frame(r,p.x).y;
 const x=add(mul(f.x,ca),f.y,sa),y=add(mul(f.y,ca),f.x,-sa);
 const radius=h*abs(dot(y,up))+p.size.w*abs(dot(x,up))+p.size.l*abs(dot(f.z,up));
 const lift=4*u*(1-u)*c.energy*(truck?.95:1.5);
 // Start at the current chassis pose, including any pitch from a jet landing.
 const contact=clamp(c.t/.09);
 const o=add(add(f.o,up,radius*contact+lift),y,-h*contact);
 o[1]+=c.startHeight*(1-u)**2;
 return {o,x,y,z:f.z}
}
