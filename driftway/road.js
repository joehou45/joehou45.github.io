import {getTrip,trips,alignment} from './routes-tw.js'
// Road coordinates are in metres. q is the longitudinal parameter, x the signed track offset.
export const {sin,cos,sqrt,abs,atan2,hypot,PI,floor,max,min}=Math;
export const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
export function smooth(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function hash(n){n=Math.imul(n^n>>>16,0x7feb352d);n=Math.imul(n^n>>>15,0x846ca68b);return ((n^n>>>16)>>>0)/4294967296}
export function noise(a,b){const x=floor(a),z=floor(b),u=smooth(0,1,a-x),v=smooth(0,1,b-z),i=x+z*2741;return mix(mix(hash(i),hash(i+1),u),mix(hash(i+2741),hash(i+2742),u),v)}
export const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x],dot=([a,b,c],v)=>a*v[0]+b*v[1]+c*v[2],unit=v=>{let l=hypot(...v)||1;return v.map(x=>x/l)},sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
export const RAIL=5.48;
export const routes=[
 ['夕暮海岸','SUNSET COAST',1,1,0],['冰雪山谷','FROST VALLEY',1.16,1.25,613],['赤岩荒漠','RED CANYON',.85,.72,938],['星夜湖畔','MOON LAKE',.94,.83,204],['青松丘陵','PINE HILLS',1.05,1.18,372],...trips.map(t=>[t.name,t.en])
];
export const RAIL_START=288,RAIL_STEP=864;
export const nearestTrack=q=>RAIL_START+Math.round((q-RAIL_START)/RAIL_STEP)*RAIL_STEP;
export const nextTrack=q=>RAIL_START+Math.ceil((q-RAIL_START)/RAIL_STEP)*RAIL_STEP;
function slope(s,h){return (-10/132*sin((s+46)/132)-4.5/48*sin((s+18)/48)-5/93*sin((s+19)/93))*h}
function elevation(s,h){return 33+(10*cos((s+46)/132)+4.5*cos((s+18)/48)+5*cos((s+19)/93))*h}
export function road(q,mode=0){
 if(mode>=5)return alignment(q,getTrip(mode));
 let [,,k,h,seed]=routes[mode],s=q+seed;
 const a=s/67,b=s/173,c=s/32+.1,d=(s+46)/132,e=(s+18)/48,f=(s+19)/93;
 let x=(-42*cos(a)-78*cos(b)+6*sin(c))*k,
 y=33+(10*cos(d)+4.5*cos(e)+5*cos(f))*h,
 dx=(42/67*sin(a)+78/173*sin(b)+6/32*cos(c))*k,
 dy=-(10/132*sin(d)+4.5/48*sin(e)+5/93*sin(f))*h,
 ddx=(42/(67*67)*cos(a)+78/(173*173)*cos(b)-6/(32*32)*sin(c))*k,
 b0=sqrt(1+dx*dx),curv=ddx/(b0*b0*b0),scale=sqrt(1+dx*dx+dy*dy);
 let centre=nearestTrack(q),dist=abs(q-centre),ramp=112,fade=smooth(8,8+ramp,dist);
 if(dist<8+ramp){
   let base=elevation(centre+seed,h),a=clamp((dist-8)/ramp);
   // A Hermite transition meets the flat track and matches the road slope at both ends.
   const dir=Math.sign(q-centre),end=centre+seed+dir*(8+ramp);
   const delta=elevation(end,h)-base,grade=slope(end,h);
   dy=dir*delta*6*a*(1-a)/ramp+grade*a*(3*a-2);
   y=base+delta*fade+dir*ramp*grade*a*a*(a-1);
   scale=sqrt(1+dx*dx+dy*dy)
 }
 return {q,x,y,dx,dy,scale,rx:1/b0,rz:-dx/b0,curv,bank:-curv*3.6*fade,grade:dy/b0};
}
export const place=(r,u,h=0)=>[r.x+r.rx*u,r.y+h+r.bank*u,(r.z??r.q)+r.rz*u];
export function frame(r,u,angle=0,roll=0,pitch=0){
 let f=unit([r.dx,r.dy/(1-r.curv*u),r.dz??1]),a=unit([r.rx,r.bank,r.rz]),b=unit(cross(f,a));a=cross(b,f);
 let z=add(add([0,0,0],f,cos(angle)),a,sin(angle)),x=unit(cross(b,z));
 z=unit(add(z,b,pitch));let y=unit(cross(z,x));x=unit(add(x,y,roll));y=cross(z,x);
 return {o:place(r,u),x,y,z};
}
export const local=(f,a,b,c)=>[f.o[0]+f.x[0]*a+f.y[0]*b+f.z[0]*c,f.o[1]+f.x[1]*a+f.y[1]*b+f.z[1]*c,f.o[2]+f.x[2]*a+f.y[2]*b+f.z[2]*c];
