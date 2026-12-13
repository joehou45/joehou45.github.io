import {add,unit,sub,cross,sin,cos,PI,local} from './road.js'
export const rgb=n=>[(n>>16)/255,(n>>8&255)/255,(n&255)/255],lerp=(a,b,s)=>a.map((x,i)=>x+(b[i]-x)*s),mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const flat={o:[0,0,0],x:[1,0,0],y:[0,1,0],z:[0,0,1]};
export const face=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
export class Mesh{
 constructor(){this.data=[]}
 put(a,n,c,m,uv){
  this.data.push(a[0],a[1],a[2],n[0],n[1],n[2],c[0],c[1],c[2],m,uv?uv[0]:0,uv?uv[1]:0)
 }
 tri(a,b,c,col,m=0,n=null){
  if(!n)n=face(a,b,c);
  if(typeof col==='number')col=rgb(col);
  this.put(a,n,col,m);this.put(b,n,col,m);this.put(c,n,col,m)
 }
 quad(a,b,c,d,col,m=0,n=null){
  if(!n)n=face(a,b,c);
  if(typeof col==='number')col=rgb(col);
  this.tri(a,b,c,col,m,n);this.tri(a,c,d,col,m,n)
 }
 box(x,y,z,w,h,l,col,m=0,f=flat){
  let v=[];
  for(let i=0;i<8;i++)v.push(local(f,x+(i&1?.5:-.5)*w,y+(i&2?.5:-.5)*h,z+(i&4?.5:-.5)*l));
  for(let [i,j,k,l0] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[5,1,3,7],[0,1,5,4],[2,6,7,3]])this.quad(v[i],v[j],v[k],v[l0],col,m)
 }
 beam(a,b,w,h,col,m=0){
  let z=unit(sub(b,a)),x=unit(cross(Math.abs(z[1])>.98?[0,0,1]:[0,1,0],z)),y=cross(z,x);
  const f={o:lerp(a,b,.5),x,y,z};this.box(0,0,0,w,h,Math.hypot(...sub(b,a)),col,m,f)
 }
 shadow(x,y,z,w,l,dark){
  let point=(u,v)=>[x+w*u,y,z+l*v],color=[dark,dark,dark];
  for(let id of [0,1,2,0,2,3]){let [u,v]=[[-1,-1],[1,-1],[1,1],[-1,1]][id];this.put(point(u,v),[0,1,0],color,9,[u,v])}
 }
 finish(){this.buf=new Float32Array(this.data);this.data=null;return this}
}
export function ring(m,x,y,z,r,w,col,material=0,N=20){
 function v(a,j){return [x+j*w,y+r*sin(a),z+r*cos(a)]}
 for(let i=0;i<N;i++){
   let a=i*2*PI/N,b=(i+1)*2*PI/N;
   m.quad(v(a,-.5),v(b,-.5),v(b,.5),v(a,.5),col,material,[0,sin((a+b)/2),cos((a+b)/2)]);
   if(w)for(let j of [-.5,.5])m.tri([x+j*w,y,z],v(b,j),v(a,j),col,material,[Math.sign(j),0,0])
 }
}
