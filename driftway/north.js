import {road,place,local,frame,hash,cos,sin,PI,abs,min,max,clamp} from './road.js'
import {Mesh,rgb,mul,lerp,flat} from './mesh.js'

// Sections of the skyline are modelled at their map positions. +Z is geographic north.
function taipei(m,t){
 const [x,z,y]=t.landmarks[0],f={...flat,o:[x,y,z]}
 const stone=0xb8c6b5,lip=0x335866,glass=0x277f86
 function tower(y0,y1,r0,r1,c,lines=0,floors=0){
   const pts=[[-1,-.78],[-.78,-1],[.78,-1],[1,-.78],[1,.78],[.78,1],[-.78,1],[-1,.78]]
   const v=(k,h,r)=>local(f,pts[k%8][0]*r,h,pts[k%8][1]*r)
   for(let k=0;k<8;k++){
     let a=v(k,y0,r0),b=v(k+1,y0,r0),c0=v(k+1,y1,r1),d=v(k,y1,r1)
     let shade=[.86,.77,.68,.62,.73,.92,1.12,1.05][k]
     m.quad(a,d,c0,b,mul(rgb(c),shade),13)
     m.tri(c0,d,local(f,0,y1,0),lip,13)
     if(k%2&&lines){
       for(let j=0;j<=lines;j++){
         let s=j/lines,l=lerp(a,b,s),u=lerp(d,c0,s)
         const w=j===0||j===lines?1.34:j%3===0?.85:.42
         m.beam(l,u,w,w,j%3===0?0x96beb9:0x548f95,13)
       }
       for(let j=1;j<floors;j++){
         let h=y0+(y1-y0)*j/floors,r=r0+(r1-r0)*j/floors+.18
         m.quad(v(k,h,r),v(k,h+.47,r),v(k+1,h+.47,r),v(k+1,h,r),lip,13)
       }
     }
   }
 }
 tower(-2,94,47,31,0x337880,12,21)
 tower(90,96,32,36,stone)
 for(let j=0;j<8;j++){
   let h=96+j*35.6
   tower(h,h+2.8,32,31,lip)
   tower(h+2.8,h+32.6,31,38,glass,12,8)
   tower(h+32.6,h+34.1,39.3,39.3,0x88b8b3)
   tower(h+34.1,h+35.6,38.3,35.3,0x294c56)
   for(let side of [-1,1])for(let k of [-1,1]){
     m.beam(local(f,side*31,h+25,k*31),local(f,side*37,h+36.8,k*37),2.5,2.5,0xb0c8b3,13)
   }
 }
 tower(380,390,32,32,lip);tower(390,419,18,21,0x49898a,7,6)
 tower(418,421,23,23,stone);tower(421,439,14,14,0x34646c,5,3)
 tower(439,447,11,11,0x749e97);tower(447,454,9,5,stone)
 tower(454,486,3.8,2.6,0xb5c6c3);tower(486,508,1.88,.85,0x607f8b)
 m.box(0,508,0,1.65,1.35,1.65,0xff573e,6,f)
 const mall={...flat,o:[x-45,y,z+26]}
 m.box(0,14,0,83,30,105,0xa6a997,0,mall)
 for(let j=0;j<5;j++)m.box(0,3+j*5.8,0,84,3.2,106,0x33676e,5,mall)
 // The main exhibition hall west of the tower.
 const [a,b,h]=t.landmarks[1]
 const hall={...flat,o:[a,h,b]}
 m.box(0,12,0,113,32,113,0x955e59,0,hall)
 for(let k=0;k<5;k++){
   m.box(0,6+k*5,0,114,2.6,114,0x424d59,5,hall)
   m.box(0,7.5+k*5,0,116,.6,116,0xe79e85,0,hall)
 }
}
function terrace(m,t){
 // Terraced remains near Shuinandong. The DTM controls the surrounding mountain.
 const [x,z,y]=t.landmarks[1],f={...flat,o:[x,y,z]},brick=0x83533e
 for(let k=0;k<13;k++){
   let w=63-k*2.65,top=k*4.45,offset=-k*5.4
   m.box(0,top-8,offset,w,17,9,k%3===1?0xa57550:brick,0,f)
   m.box(0,top+.89,offset,w+.5,.78,9.4,0x574c41,0,f)
   for(let j=-w*.44;j<w*.45;j+=5.1)m.box(j,top-1.56,offset+4.55,2.78,2.3,.23,0x292625,0,f)
   if(k%3===1)m.box(w*.52,top+1.4,offset,4.2,8,6,0x966442,0,f)
 }
}
function boat(m,x,z,scale,angle){
 const c=cos(angle),s=sin(angle),k=scale
 let f={o:[x,0,z],x:[c*k,0,-s*k],y:[0,k,0],z:[s*k,0,c*k]}
 m.box(0,.53,-.83,3.5,1.42,9.8,0xfcf3d7,0,f)
 m.box(0,.28,-.83,3.61,.57,9.9,0x295165,0,f)
 for(let a of [-1,1])m.quad(local(f,a*1.75,0,4),local(f,a*1.75,1.23,4),local(f,0,1.71,7),local(f,0,.34,7),0xe1e8e7)
 m.box(0,2.01,-1.35,2.43,1.61,3.53,0xe3e2c8,0,f)
 m.box(0,2.37,-1.35,2.52,.74,3.61,0x18465c,5,f)
 m.box(0,3,-1.35,2.73,.23,4.02,0x197dab,0,f)
 m.box(.23,4.46,-1.65,.11,5.66,.1,0x5b6665,0,f)
 m.box(.76,6.8,-1.63,1.14,.72,.04,0xff632e,6,f)
 m.box(0,4.61,-1.65,4.2,.12,.1,0x4d5a58,0,f)
}
function formations(m,t){
 const [X,Z,Y]=t.landmarks[0]
 // Sandstone silhouettes are placed only on low land near the headland.
 for(let j=0;j<85;j++){
   const x=X+(hash(543+j)-.5)*189,z=Z+(hash(804+j)-.5)*273
   const h=t.dem[Math.round(z/20)*t.w+Math.round(x/20)]/10
   if(h<.2||h>11)continue
   const r=1.55+hash(986+j)*1.67,profile=[[0,-3],[1,-1],[.42,1.04],[1.14,1.43],[.89,2.04],[0,2.29]]
   for(let l=1;l<profile.length;l++){
     const point=(a,k)=>[x+profile[k][0]*r*cos(a),h+r*profile[k][1],z+profile[k][0]*r*sin(a)]
     for(let i=0;i<7;i++){
       const a=i*2*PI/7,b=(i+1)*2*PI/7
       m.quad(point(a,l-1),point(a,l),point(b,l),point(b,l-1),l<3?0xbf8e59:0x966840,2)
     }
   }
 }
}
export function landmarks(t){
 let m=new Mesh()
 if(t.mode===8)taipei(m,t)
 if(t.mode===9){terrace(m,t);waterfall(m,t)}
 if(t.mode===10){
   formations(m,t)
   for(let [q,d,a] of [[3815,99,1],[3960,128,2],[4430,110,.6],[4590,196,.26],[5010,199,1.4],[5160,80,.67],[5370,135,2.1],[6100,90,-.67],[6300,99,2.4],[8010,190,.28]]){
     const r=road(q,t.mode)
     for(let j=0;j<3;j++){
       let [x,,z]=place(r,d+j*18)
       if(t.dem[Math.round(z/20)*t.w+Math.round(x/20)]<0)boat(m,x,z,1.13+hash(j+q),a+j*.17)
     }
   }
 }
 return m.finish()
}
export function urbanBuilding(m,f,w,h,l,seed,lite){
 const tone=hash(seed),tall=h>45
 let wall=tall?[0x6a8492,0x597880,0x9b998e,0x53798b][seed%4]:[0xc8c3b8,0xaba399,0xaf9482,0xe4ddd2,0x9c967e][seed%5]
 const glass=tall?0x335864:0x465258
 m.box(0,h*.5-2,0,w,h+4,l,wall,0,f)
 m.box(0,h,0,w+.4,.8,l+.4,0xd5d4c8,0,f)
 if(lite&&h<17)return
 let floors=min(lite?6:21,max(1,Math.round(h/3.8)))
 for(let j=0;j<floors;j++){
   const v=(j+.55)*h/floors,H=h/floors*(tall?.73:.47)
   m.box(0,v,0,w+.18,H,l*.94,glass,5,f)
   m.box(0,v,0,w*.94,H,l+.18,glass,5,f)
 }
 if(lite)return
 if(h>18){
   for(let s of [-1,1]){
     for(let j=1;j<min(9,w/4);j++)m.box(-w*.5+j*w/Math.ceil(min(9,w/4)),h*.5,s*l*.5,.31,h,.5,wall,0,f)
     for(let j=1;j<min(9,l/4);j++)m.box(s*w*.5,h*.5,-l*.5+j*l/Math.ceil(min(9,l/4)),.5,h,.31,wall,0,f)
   }
   m.box(.18*w,h+1.33,0,w*.42,3,l*.65,0x717577,0,f)
 }
 if(!tall){
   m.box(0,3.71,0,w+.97,.84,l+.98,[0x147f76,0xc84736,0x325577,0xe6ab3a][seed%4],0,f)
   m.box(0,1.68,0,w+.4,3.05,l+.47,0x4c5353,5,f)
 }
}
function streetTree(m,f,q,level){
 const h=4.12+hash(q)*1.9,R=1.43+.77*hash(q+34)
 m.box(0,h*.39,0,.29,h,.29,0x604635,0,f)
 let top=local(f,0,h+R,0),bot=local(f,0,h-R*.63,0)
 for(let j=0;j<8;j++){
   function branch(i,hi){
      let a=i*PI/4,r=R*(hi?.7:1)
      return local(f,r*cos(a),h+R*(hi?.63:-.23)+.28*hash(q+i%8),r*sin(a))
   }
   let a=branch(j,0),b=branch(j+1,0),c=branch(j+1,1),d=branch(j,1)
   const col=lerp(rgb(0x265b3f),rgb(0x6b9344),hash(q+7))
   m.tri(bot,a,b,mul(col,.81),10)
   if(level>1)m.tri(a,top,b,col,10)
   else{m.quad(a,d,c,b,col,10);m.tri(d,top,c,mul(col,1.12),10)}
 }
}
export function cityStreet(m,t,start,level){
 const junctions=t.crossings
 for(let q=start;q<start+72;q+=2){
   const r=road(q,8),p=road(q+2,8)
   let near=Infinity,wide=false
   for(let [s,b] of junctions)if(abs(q+1-s)<abs(near)){near=q+1-s;wide=b}
   for(let s of [-1,1]){
     function strip(x1,x2,h,c,type=0){
       m.quad(place(r,s*x1,h),place(p,s*x1,h),place(p,s*x2,h),place(r,s*x2,h),c,type,[0,1,0])
     }
     let gap=wide?8:5
     if(abs(near)<=gap){strip(4.96,17,.002,0x50565e,1);continue}
     strip(5,10.5,.14,0xb1aea2)
     strip(5,5.32,.157,0xd34536)
     m.quad(place(r,s*5,0),place(p,s*5,0),place(p,s*5,.14),place(r,s*5,.14),0x7e7e74)
     if(q%6===0)strip(5.4,10,.146,0xbdb7ad)
     if(abs(near)<gap+4&&wide){
       for(let j=0;j<6;j++)strip(.35+j*.73,.81+j*.73,.045,0xf8f8eb,11)
     }
     if(abs(near)>gap+7&&q%16===0)streetTree(m,frame(r,s*7),q+s,level)
   }
 }
 for(let [q,major] of junctions)if(major&&q>=start&&q<start+72){
   const r=road(q+10,8),f=frame(r,5.74)
   m.box(0,3.22,0,.19,6.7,.19,0x525957,8,f)
   m.box(-1.91,6.5,0,4.05,.16,.15,0x525957,8,f)
   m.box(-3.56,6.11,0,1.98,.78,.31,0x1f2726,0,f)
   for(let j=0;j<3;j++)m.box(-4.16+j*.6,6.11,-.164,.43,.43,.06,j===2?0x41f396:0x343b3c,6,f)
 }
}
export function lanterns(m,r,s,seed){
 let f=frame(r,s*6.32)
 m.box(0,1.65,0,.12,4.8,.12,0x493733,0,f)
 m.box(-s*.38,3.96,0,1.1,.11,.11,0x493733,0,f)
 for(let j=0;j<2;j++){
   const u=-s*.74,y=3.36-j*.92
   m.box(u,y,0,.14,1.2,.14,0xb06525,0,f)
   const ring=(j,k)=>{let a=k*PI/5,l=[.175,.35,.35,.175][j];return local(f,u+l*cos(a),y+[-.35,-.19,.19,.35][j],l*sin(a))}
   for(let k=0;k<10;k++)for(let h=0;h<3;h++)m.quad(ring(h,k),ring(h+1,k),ring(h+1,k+1),ring(h,k+1),k%2?0xd9361e:0xff5934,6)
   for(let i of [-1,1])m.box(u,y+i*.362,0,.37,.055,.38,0xf5ac40,6,f)
 }
}


// Hillside shopfronts run in short bays along the outside of the road bench.
export function hillside(m,r,q,level){
 if(q%9||abs(r.curv)>.039)return
 const s=q>=4842&&q<5060?-1:1
 const f={o:place(r,s*8.42),x:[r.rx,0,r.rz],y:[0,1,0],z:[-r.rz,0,r.rx]}
 const storeys=hash(q+351)>.4?3:2,L=8.27+hash(q)*1.12
 const paint=[0x8d4434,0xb27d54,0x826253,0x602f25,0xa34c36][Math.floor(hash(q+20)*5)]
 const tile=hash(q+87)>.45?0x394449:0x4b3930,H=3.32*storeys
 m.box(s*2.68,H/2-2,0,5.4,H+4,L,paint,0,f)
 for(let j=0;j<storeys;j++){
   const y=j*3.32
   m.box(-s*.23,y+1.65,0,.49,2.12,L-.7,0x342723,0,f)
   for(let i=-2;i<=2;i++){
     const c=hash(q+j*13+i+5)>.55?0xffbc63:0x995329
     m.box(-s*.51,y+1.69,i*1.43,.08,1.49,1.13,c,6,f)
     if(level===0){
       m.box(-s*.59,y+1.69,i*1.43,.11,.08,1.15,0x372722,0,f)
       m.box(-s*.59,y+1.69,i*1.43,.11,1.55,.07,0x372722,0,f)
     }
   }
   m.box(-s*.48,y+3.08,0,1.78,.32,L+.33,tile,0,f)
   m.box(-s*1.35,y+2.91,0,.14,.15,L+.4,0x973f2b,0,f)
   if(j>0){
     m.box(-s*1.23,y+.73,0,.1,.13,L,0x422825,0,f)
     for(let k=-3;k<=3;k++)m.box(-s*1.23,y+.32,k*1.27,.1,.8,.1,0x652f22,0,f)
   }
 }
 m.box(s*2.3,H,0,6.38,.51,L+.83,tile,0,f)
 m.box(s*2.3,H+.43,0,3.7,.43,L+.58,tile,0,f)
 for(let k of [-1,1])m.box(-s*1.12,1.22,k*(L*.5-.13),.19,3.59,.19,0x562b1b,0,f)
 if(hash(q+2)<.36){
    m.box(-s*1.58,5.1,-2.77,1.58,2.02,.31,0x562820,0,f)
    m.box(-s*1.58,5.1,-2.95,1.38,1.85,.15,0xaf3220,6,f)
    const stroke=(x,y,X,Y)=>m.beam(local(f,-s*1.58+x,5.1+y,-3.06),local(f,-s*1.58+X,5.1+Y,-3.06),.083,.07,0xffe197,6)
    for(let v of [[-.5,.57,.5,.57],[-.25,.75,-.25,.36],[.25,.75,.25,.36],[-.52,-.08,0,.31],[.52,-.08,0,.31],[-.42,-.22,.42,-.22],[0,0,0,-.77],[-.23,-.39,-.48,-.64],[.23,-.39,.48,-.64]])stroke(...v)
 }
}

function waterfall(m,t){
 const r=road(9613,t.mode),f={o:place(r,11.8),x:[r.rx,0,r.rz],y:[0,1,0],z:[-r.rz,0,r.rx]}
 const width=20
 for(let k=0;k<width;k++){
   const a=k-width/2,depth=hash(k+473)
   const top=8+hash(k+67)*2.1+4*(1-abs(a/10))
   const side=(j,h)=>local(f,j*1.1+max(0,j-5)*.55+depth,(j===0?-3:j*top/11)+.3*hash(k+j),a+h)
   const stream=hash(k+682)>.51
   for(let j=0;j<11;j++){
      let A=side(j,0),B=side(j,1.26),C=side(j+1,1.26),D=side(j+1,0)
      const c=[0x96431d,0xca7b2d,0x9b5e2a,0xd5994f,0xab5119][Math.floor(hash(k*47+j)*5)]
      m.quad(A,B,C,D,c,2)
      m.quad(A,D,local(f,18,-4,a),local(f,18,-6,a),0x944a22,2)
      if(stream&&j>0&&j<10){
        let u=hash(k+71)*.34+.12,w=.18+hash(j+k*9)*.49
        const point=(x,y,z)=>[x[0]*(1-z)+y[0]*z-.14*r.rx,x[1]+.05,x[2]*(1-z)+y[2]*z-.14*r.rz]
        m.quad(point(A,B,u),point(A,B,u+w),point(D,C,u+w),point(D,C,u),j%3===0?0xebebdc:0xc8d7ce,6)
      }
   }
 }
}
