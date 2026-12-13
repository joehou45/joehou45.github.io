import {road,place,min,max,clamp,abs,floor,noise,hash,sin,cos,mix,smooth} from './road.js'
import {Mesh,face,mul,lerp,flat} from './mesh.js'
import {urbanBuilding} from './north.js'
import {crag} from './land.js'

// World coordinates run east and north in metres. A tile covers 8 by 8 original DTM cells.
// A spatial index keeps cuts for both legs of a hairpin independent of the camera's heading.
const id=(x,z)=>x+z*1024
function lookup(map,key){let a=map.get(key);if(!a)map.set(key,a=[]);return a}
export function indexLand(t){
 if(t.trackCells)return
 const cells=t.trackCells=new Map(),features=t.structures=new Map(),segments=t.segments=new Map()
 for(let q=-60;q<t.length+61;q+=2){
    const r=road(q,t.mode),cellX=floor(r.x/20),cellZ=floor(r.z/20)
    r.bridge=t.features.some(([l,h,type])=>type==='bridge'&&q>=l&&q<=h)
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)lookup(cells,id(cellX+a,cellZ+b)).push(r)
 }
 for(let j=0;j<t.blocks.length;j+=7){
   const x=t.blocks[j],z=t.blocks[j+1]
   lookup(features,id(floor(x/160),floor(z/160))).push(j)
 }
 for(let i=t.mode===6?0:-2;i<=Math.floor(t.length/72)+(t.mode===6?0:1);i++){
   const r=road(i*72+36,t.mode)
   lookup(segments,id(floor(r.x/160),floor(r.z/160))).push([i,r])
 }
}
export function closest(t,x,z){
 let a=t.trackCells.get(id(floor(x/20),floor(z/20))),r,d=900
 if(a)for(let o of a){let l=(o.x-x)**2+(o.z-z)**2;if(l<d){r=o;d=l}}
 return [r,Math.sqrt(d)]
}
function sample(t,x,z){
 const X=x/20,Z=z/20,i=floor(X),j=floor(Z),u=X-i,v=Z-j,n=j*t.w+i
 let a=t.dem[n],b=t.dem[n+1],c=t.dem[n+t.w],d=t.dem[n+t.w+1]
 const kind=(u<.5?v<.5?a:c:v<.5?b:d)<0
 const value=h=>h<0?-h*.1-2:h*.1
 let h=mix(mix(value(a),value(b),u),mix(value(c),value(d),u),v)
 return [h,kind]
}
// Blend the road bench into the surveyed ground. Bridge decks do not pull the river bed up.
export function ground(t,x,z){
 let [h,wet]=sample(t,x,z),[r,d]=closest(t,x,z)
 if(r&&d<20){
   let base=r.y-.39
   if(r.bridge)base=min(h,r.y-1.65)
   let u=smooth(10,20,d)
   h=mix(base,h,u)
 }
 return [h,wet,d,r]
}
function tree(m,t,x,y,z,h,s,close){
 const r=h*(.29+.13*hash(s+4)),col=lerp(t.pine,t.leaf,hash(s+5)*.79)
 if(close)m.box(x,y+.15*h,z,h*.046,h*.96,h*.046,0x605346)
 else {
   const a=[x,y+h*.5,z],k=h*.042
   m.tri([x-k,y-2,z],a,[x+k,y-2,z],0x5e503e)
   m.tri([x,y-2,z-k],a,[x,y-2,z+k],0x5e503e)
 }
 function crown(x,y,z,r,h,s,d){
   const n=d?7:5,rot=s*2.6
   let last,rim,top=[x,y+h,z],foot=[x,y-h*.53,z]
   for(let j=0;j<=n;j++){
     let f=j%n,theta=rot+6.2831853*f/n
     let p=[x+cos(theta)*r,y+h*(.19*hash(s+f)-.16),z+sin(theta)*r]
     let v=[x+cos(theta)*r*.71,y+h*(.49+.28*hash(s+13+f)),z+sin(theta)*r*.71]
     if(j){
       if(close){
         m.tri(rim,top,v,mul(col,1.17),10)
         m.quad(last,rim,v,p,col,10)
       }else m.tri(last,top,p,col,10)
       m.tri(p,foot,last,mul(col,.79),10)
     }
     last=p;rim=v
   }
 }
 crown(x,y+h*.58,z,r,h*.42,s,close)
 if(close)for(let a=0;a<3;a++){
   let k=s+a*2.094
   crown(x+cos(k)*r*.59,y+h*(.49+.22*hash(s+39+a)),z+sin(k)*r*.65,r*.68,h*.27,s+72+a,false)
 }
}
function house(m,t,j,lite){
 const [x,z,,w,l,h,a]=t.blocks.subarray(j,j+7)
 let [y,wet,d]=ground(t,x,z)
 if(wet||d<9)return
 let c=cos(a/1000),s=sin(a/1000)
 const f={x:[c,0,-s],y:[0,1,0],z:[s,0,c],o:[x,y,z]}
 if(t.mode===8)return urbanBuilding(m,f,w,h,l,j,lite)
 const col=[0xcec2ae,0xc5c5b7,0xe7dcca,0xab9a8c,0xc6a689][j%5]
 m.box(0,h*.5-2.5,0,w,h+5,l,col,0,f)
 m.box(0,h+.22,0,w+.56,.44,l+.56,[0x77898a,0x68685e,0xb0644d,0x467485][j%4],0,f)
 if(lite)return
 for(let v=h-1.6;v>0;v-=3.35){
   m.box(0,v,0,w+.09,1.32,l*.81,0x354d56,5,f)
   m.box(0,v,0,w*.8,1.32,l+.09,0x354d56,5,f)
 }
 if(h>6){
   m.box(w*.2,h+1.21,0,w*.36,2,l*.36,0xb4b3ac,0,f)
   m.box(-w*.21,h+1.12,l*.2,1.6,1.7,1.6,0x9cb7bf,8,f)
 }
}
function tile(t,ix,iz,level){
 let m=new Mesh(),key=id(ix,iz),step=20,x0=ix*160,z0=iz*160
 const close=level===0
 // Shared cell edges use identical subdivision on neighbouring tiles.
 const vertices=new Map()
 function vertex(x,z){
   const k=x+z*32768
   if(vertices.has(k))return vertices.get(k)
   let [h,wet,d]=ground(t,x,z)
   let broad=noise(x*.008,z*.008),tex=noise(.053*x,.045*z)
   let shade=lerp(t.green,t.dry,clamp(.48*broad+.28*tex-.13))
   if(t.mode===7)shade=lerp(shade,t.stone,smooth(.42,.91,broad)*.77)
   if(t.mode===8)shade=lerp(t.stone,t.green,.24+.18*broad)
   if(t.mode===10&&h<4.8&&!wet)shade=lerp(t.stone,t.dry,.21)
   if(wet)shade=t.stone
   const v=[[x,h,z],mul(shade,.78+.33*tex+.15*broad),d]
   vertices.set(k,v)
   return v
 }
 function tri(a,b,c){
    let n=face(a[0],b[0],c[0])
    if(n[1]<0)n=mul(n,-1)
    const rock=n[1]<(t.mode===7?.85:.62)
    let col=rock?mul(t.stone,.73+.25*n[1]+.16*hash(floor(a[0][2]*157+a[0][0]))):null
    for(let p of [a,b,c])m.put(p[0],n,col||p[1],2)
 }
 // Refine each edge near the road. Midpoint fans keep the coarse and fine cells watertight.
 // Precompute the complete adaptive split pattern before emitting shared boundary triangles.
 const leaves=[]
 function refine(x,z,w){
   const u=w*.5
   let mid=vertex(x+u,z+u)
   if(w>2.5&&mid[2]<(w>10?29:w>5?21:14)){
     refine(x,z,u);refine(x,z+u,u);refine(x+u,z+u,u);refine(x+u,z,u)
   }else leaves.push([x,z,w,mid])
 }
 for(let x=x0;x<x0+160;x+=step)for(let z=z0;z<z0+160;z+=step){
    let i=x/20+z/20*t.w
    let water=min(t.dem[i],t.dem[i+1],t.dem[i+t.w],t.dem[i+t.w+1])
    if(water<0){
      const y=-water*.1-1
      m.quad([x,y,z],[x,y,z+20],[x+20,y,z+20],[x+20,y,z],t.water,3,[0,1,0])
    }
    refine(x,z,step)
 }
 for(let [x,z,w,mid] of leaves){
    let a=vertex(x,z),b=vertex(x,z+w),c=vertex(x+w,z+w),d=vertex(x+w,z)
    if(w<=2.5||mid[2]>29&&w===20&&!t.trackCells.has(id(x/20,z/20))&&a[2]>=30&&b[2]>=30&&c[2]>=30&&d[2]>=30){tri(a,b,c);tri(a,c,d);continue}
    function edge(a,b,dx,dz){
      let ax=(a[0][0]+b[0][0])/2,az=(a[0][2]+b[0][2])/2
      const [,dist]=closest(t,ax+dx*w*.5,az+dz*w*.5)
      if(w>2.5&&dist<(w>10?29:w>5?21:14)){
        let e=vertex(ax,az);tri(a,e,mid);tri(e,b,mid)
      }else tri(a,b,mid)
    }
    edge(a,b,-1,0);edge(b,c,0,1);edge(c,d,1,0);edge(d,a,0,-1)
 }
 if(level<2){
   const n=close?17:10
   for(let j=0;j<n*n;j++){
     const seed=key*9931+j*43,x=x0+(j%n+hash(seed))*160/n,z=z0+(floor(j/n)+hash(seed+1))*160/n
     let [y,wet,d,r]=ground(t,x,z)
     if(t.mode===8&&(d<16||hash(seed+135)>.13))continue
     if(t.mode===10&&y<5.8)continue
     if(t.mode===9&&r&&r.q>4260&&r.q<5360&&d<17)continue
     if(wet||d<10||y<=1||r?.bridge||hash(seed+33)>.78)continue
     let cover=noise(x*.013,z*.015)
     if((t.mode===7||t.mode===10&&r?.q<6500)&&r&&r.rx*(x-r.x)+r.rz*(z-r.z)>0)continue
     if(t.mode===6&&r&&r.q<15800&&r.rx*(x-r.x)+r.rz*(z-r.z)>0&&d<24)continue
     if(cover<.19||d<16&&hash(seed+11)<.51)continue
     let v=Math.hypot(sample(t,x+4,z)[0]-sample(t,x-4,z)[0],sample(t,x,z+4)[0]-sample(t,x,z-4)[0])
     if(v>8){
       if(close&&d>16)crag(m,[x,y,z],2.3+hash(seed+18)*5,3+hash(seed+24)*7,t,seed)
       continue
     }
     let h=(5.6+hash(seed+3)*8.7)*(.68+.53*cover)
     tree(m,t,x,y-1,z,h,seed,close&&d<22)
   }
 }
 for(let j of t.structures.get(key)||[])house(m,t,j,level>0)
 return m.finish()
}

// A coarse, slightly recessed copy of distant relief extends the shore to the far side of the lake.
function distant(t,ix,iz){
 const m=new Mesh(),a=ix*32,b=iz*32
 function height(x,z){let h=t.dem[z*t.w+x];return [x*20,h<0?-h*.1-4:h*.1-9,z*20]}
 for(let x=a;x<min(a+32,t.w-4);x+=4)for(let z=b;z<min(b+32,t.h-4);z+=4){
   const h=min(t.dem[z*t.w+x],t.dem[z*t.w+x+4],t.dem[(z+4)*t.w+x],t.dem[(z+4)*t.w+x+4])
   const v=height(x,z),w=height(x,z+4),p=height(x+4,z+4),q=height(x+4,z)
   m.tri(v,w,p,t.pine,2);m.tri(v,p,q,t.pine,2)
   if(h<0){
     let y=-h*.1-1.14
     m.quad([v[0],y,v[2]],[w[0],y,w[2]],[p[0],y,p[2]],[q[0],y,q[2]],t.water,3,[0,1,0])
   }
 }
 return m.finish()
}
export function surroundings(t,p,v,lite,addTile,addRoad){
 indexLand(t)
 const [x,,z]=v.pos,range=lite?1150:2080,ix=floor(x/160),iz=floor(z/160),r=Math.ceil(range/160)
 for(let a=max(0,floor((x-4120)/640));a<=min(floor((t.w-2)/32),floor((x+4120)/640));a++)
 for(let b=max(0,floor((z-4120)/640));b<=min(floor((t.h-2)/32),floor((z+4120)/640));b++){
   const dx=(a+.5)*640-x,dz=(b+.5)*640-z,d=Math.hypot(dx,dz)
   if(d>4510||d<range-585||dx*v.forward[0]+dz*v.forward[2]<d*.26-560)continue
   addTile('F'+id(a,b),()=>distant(t,a,b),false)
 }
 let seen=new Set()
 for(let a=ix-r;a<=ix+r;a++)for(let b=iz-r;b<=iz+r;b++){
   if(a<0||b<0||a*8+8>=t.w||b*8+8>=t.h)continue
   const dx=(a+.5)*160-x,dz=(b+.5)*160-z,d=Math.hypot(dx,dz)
   if(d>range||dx*v.forward[0]+dz*v.forward[2]<d*.26-175)continue
   let level=d<(lite?167:269)?0:d<(lite?322:586)?1:2
   let key=id(a,b)
   addTile('L'+key+':'+level,()=>tile(t,a,b,level),d<233)
   if(d<(lite?411:756))for(let [i,r] of t.segments.get(key)||[]){
     let f=Math.hypot(r.x-x,r.z-z)
     if(f<(lite?342:656)){addRoad(i,f);seen.add(i)}
   }
 }
 let center=floor(p.q/72)
 for(let i=center-2;i<=center+3;i++)if(!seen.has(i)&&i>=(t.mode===6?0:-2)&&i<=floor(t.length/72)+(t.mode===6?0:1))addRoad(i,abs(i-center)*72)
}
