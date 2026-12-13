import {road,place,frame,local,hash,sin,cos,PI,mix,clamp,smooth,noise,abs,max,min,unit,add,sub,RAIL,nearestTrack} from './road.js'
import {Mesh,rgb,mul,lerp,face} from './mesh.js'
const colors=[
 // zenith, horizon, mist, light, water, turf, dry turf, rock, needles, leaves, road
 [0x407fd2,0xffb870,0xe5aaa0,0xffe3af,0x307f9d,0x83934c,0xd59b49,0x948177,0x34574a,0x859440,0x535157],
 [0x3c80b0,0xc7e2ec,0xc7dce8,0xfff5d9,0x90bcd5,0xd7e5ef,0xfff5ed,0x8393a1,0x24515b,0x659099,0x515967],
 [0x428cb7,0xffdbaa,0xeac2a1,0xffe1be,0x74a0b6,0xc88b5c,0xffce82,0xb56148,0x686633,0xa78841,0x645b5c],
 [0x0b1232,0x745576,0x4f4d74,0xd0ddff,0x234868,0x325157,0x49616a,0x48526a,0x162d40,0x325665,0x282d42],
 [0x3888bc,0xf3f2dd,0xc2dcde,0xfff3d6,0x64b1b5,0x74a44b,0xbacd60,0x788277,0x215e47,0x569643,0x575c62],
 [0x3489c6,0xffdfac,0xb4ccce,0xffecce,0x298e92,0x527b49,0xabb565,0x928877,0x1a5139,0x73a344,0x50555e],
 [0x3c89c2,0xffe8c7,0xb3ced2,0xffefd7,0x087f88,0x387548,0x8da447,0x8b8178,0x1d5341,0x71a040,0x55565b],
 [0x227bc3,0xfff1d6,0x9fc8d6,0xffefd3,0x047bae,0x437b49,0x829b58,0x878786,0x195243,0x71974d,0x4b5055],
 [0x337fc4,0xffe1ca,0xb9c9d3,0xffe5bb,0x39858b,0x637c55,0xa2ad6e,0x918d82,0x235d48,0x719d45,0x4a505b],
 [0x3e6d9a,0xffbd88,0xddbcaa,0xffd39a,0x347790,0x436c47,0xada457,0x857360,0x194a38,0x809244,0x514c4b],
 [0x1884c5,0xfff4d9,0xb0d1de,0xffefd7,0x087fab,0x51804a,0xacb771,0xaa916e,0x1b6049,0x88ab50,0x4a5059]
];
export const themes=colors.map((cols,i)=>{
 let [sky,horizon,mist,light,water,green,dry,stone,pine,leaf,roadColor]=cols.map(rgb);
 let sun=unit([[-.32,.14,1],[-.52,.48,1],[.48,.49,1],[-.13,.239,1],[-.59,.57,.85],[.48,.53,-.79],[.78,.62,-.33],[.86,.58,.28],[-.67,.64,.42],[-.82,.34,.53],[.52,.49,.81]][i]);
 return {sky,horizon,mist,light,water,green,dry,stone,pine,leaf,roadColor,sun,mode:i,tw:i>=5,sea:i===0||i===3,night:i===3,snow:i===1,arid:i===2}
});
function ground(r,u,t){
 let d=abs(u),j=Math.sign(u),p=place(r,u),factor=smooth(17,170,d);
 let x=mix(p[0],r.x+u,factor),z=mix(p[2],r.q,factor);
 let H=r.y+r.bank*clamp(u,-6,6)-.055;
 let a=noise(x*.018,z*.016),b=noise(x*.043+42,z*.059),c=noise(x*.19,z*.14),big=noise(x*.005,z*.005);
 if(t.sea&&j<0)H-=smooth(6,52+25*a,d)*(r.y+6)+smooth(6,22,d)*(7-b*6);
 else{
   let shoulder=smooth(5.9,15,d)*(.4+b*1.25+c*.46);
   let relief=smooth(6.3,38,d)*((a-.3)*13+(b-.4)*4);
   let hill=smooth(13,150,d)*(a*23+b*9+big*69-11);
   if(t.mode===4)hill*=.66;
   if(t.arid)hill+=smooth(.39,.49,big)*smooth(23,56,d)*24;
   H+=shoulder+relief+hill+smooth(30,165,d)*(t.snow?38:5);
 }
 let track=nearestTrack(r.q);
 if(abs(r.q-track)<150&&d<174){
   let cr=road(track,t.mode);
   let gap=abs((z-track)*cr.rx-(x-cr.x)*cr.rz);
   let open=(1-smooth(5,17+min(20,d*.21),gap))*(1-smooth(66,164,d));
   H=mix(H,min(H,cr.y-.26),open)
 }
 return [x,H,z]
}
function landColor(p,t,dist){
 let [x,y,z]=p,j=noise(x*.08,z*.081)*.43+noise(x*.012,z*.017)*.57;
 let g=lerp(t.green,t.dry,clamp(j*1.6-.27));
 if(dist<=7)g=lerp(g,t.stone,.56);
 let rock=smooth(.52,.77,noise(x*.059,z*.026))*smooth(10,42,dist);
 return lerp(g,t.stone,rock)
}
function terrain(m,t,q0,lite){
 const row=[4.66,5.46,6.12,7.42,9.28,12,15.2,19,24,31,40,53,69,87,110,146,194,261,355,510,750,1030];
 for(let sign of [-1,1]){
   let last;
   for(let q=q0;q<=q0+72;q+=lite?6:3){
     let r=road(q,t.mode),arr=[];
     for(let i=0;i<row.length;i++){
       let d=row[i];if(t.sea&&sign<0&&d>87)break;
       let v=ground(r,sign*d,t),col=landColor(v,t,d);
       arr.push([v,col]);
       if(i&&last){
         let [a,ac]=last[i-1],[b,bc]=last[i],[e,ec]=arr[i-1],n=face(a,b,e);
         if(n[1]<0)n=mul(n,-1);
         let n2=face(b,v,e);if(n2[1]<0)n2=mul(n2,-1);
         let cc=n[1]<.61&&d>10?t.stone:null;
         m.put(a,n,cc||ac,2);m.put(b,n,cc||bc,2);m.put(e,n,cc||ec,2);
         m.put(b,n2,cc||bc,2);m.put(v,n2,cc||col,2);m.put(e,n2,cc||ec,2)
       }
     }
     last=arr
   }
 }
}
export function pave(m,t,q0,lite){
 const white=rgb(0xfff8dc),yellow=rgb(0xffce65);
 let last=road(q0,t.mode),step=2;
 for(let i=0;i<72;i+=step){
   if(t.mode===6&&q0+i>=t.length)break;
   let r=road(t.mode===6?min(t.length,q0+i+step):q0+i+step,t.mode),normal=t.tw?frame(r,0).y:unit([-r.bank-r.dy*r.dx/(1+r.dx*r.dx),1,-r.dy/(1+r.dx*r.dx)]);
   function strip(a,b,h,c,type,offset=0){
      let p=place(last,a,h),v=place(last,b,h),z=place(r,b,h+offset),w=place(r,a,h+offset);
      let u=[a,last.q],u1=[b,last.q],u2=[b,r.q],u3=[a,r.q];
      m.put(p,normal,c,type,u);m.put(v,normal,c,type,u1);m.put(z,normal,c,type,u2);
      m.put(p,normal,c,type,u);m.put(z,normal,c,type,u2);m.put(w,normal,c,type,u3)
   }
   if(t.tw){
     // Separate halves share the road crown. This keeps the lane paint above banked hairpins.
     strip(-4.96,0,0,t.roadColor,1);strip(0,4.96,0,t.roadColor,1)
   }else strip(-4.96,4.96,0,t.roadColor,1);
   const railGap=t.mode===8?Math.min(100,...t.crossings.map(([q])=>abs(last.q+1-q)*.41)):t.tw?Infinity:abs(last.q+1-nearestTrack(last.q));
   for(let s of [-1,1]){
     strip(4.96*s,5.68*s,-.025,mul(t.stone,.95),2);
     if(t.tw)m.quad(place(last,5.65*s,-.018),place(last,5.65*s,-1.25),place(r,5.65*s,-1.25),place(r,5.65*s,-.018),0x717579);
     if(railGap<4)continue;
     strip(4.325*s,4.452*s,.013,white,11);
     if(t.mode===8)continue;
     let u=s*5.55;
     let regular=!(t.sea&&s<0);
     let railcol=regular?0x858a87:0xaaa397;
     function rail(y0,y1,o,col){
       m.quad(place(last,u+o*s,y0),place(last,u+o*s,y1),place(r,u+o*s,y1),place(r,u+o*s,y0),col,8,unit([-s*r.rx,.21,-s*r.rz]))
     }
     rail(.55,.795,0,railcol);
     if(lite<2){
       m.quad(place(last,u,.795),place(last,u+.14*s,.795),place(r,u+.14*s,.795),place(r,u,.795),0xd1ccc0,8,[0,1,0]);
       rail(.647,.699,-.012,0x595d5c)
     }
     if(i%(lite>1?12:6)===0){
       let f=frame(last,u+s*.088);m.box(0,.385,0,.133,.87,.134,0x6c6862,0,f);
       if(i%12===0){
        m.box(-s*.139,.704,0,.115,.196,.129,0x36383b,0,f);m.box(-s*.139,.705,-.069,.082,.14,.018,s===1?0xff7d35:0xffeca9,6,f)
       }
     }
   }
   if(railGap>4)for(let j of [-1,1])strip(j*.073,j*.198,t.tw?.023:.014,yellow,11);
   if(t.mode!==8&&!lite&&i%12===2&&railGap>4)for(let u of [0])m.box(0,.02,0,.087,.04,.12,yellow,6,frame(last,u));
   last=r
 }
}
export function signpost(m,r){
 const side=r.curv>0?-1:1,f=frame(r,side*6.165);
 m.box(0,.84,0,.097,2.28,.101,0x807d71,0,f);
 m.box(0,1.95,0,.962,1.17,.08,0x373530,0,f);
 m.box(0,1.95,-.047,.899,1.108,.026,0xffc040,6,f);
 function v(a,b){return local(f,-side*a,b+1.95,-.066)}
 for(let s of [1,-1])m.quad(v(-.319,.473*s),v(.026,.473*s),v(.346,0),v(.006,0),0x22252a)
}
export function crag(m,pos,w,h,t,seed,N=6){
 const [x,y,z]=pos,theta=hash(seed+3)*4,color=mul(t.stone,.74+hash(seed)*.43);
 let v=(i,k)=>{
   let a=i*2*PI/N+theta,d=w*(k===0?1:.42+hash(seed+7)*.34)*(.8+.4*hash(seed+i%N+9));
   return [x+sin(a)*d,y+h*(k?(.68+hash(seed+i%N+2)*.3):-.68),z+cos(a)*d*.83]
 };
 for(let i=0;i<N;i++){
   let a=v(i,0),b=v(i+1,0),c=v(i+1,1),d=v(i,1);
   m.quad(a,b,c,d,color);m.tri(c,[x,y+h,z],d,t.snow?0xeefaff:mul(color,1.15))
 }
}
function pine(m,pos,h,w,t,seed,level){
 const [x,y,z]=pos,branches=level===0?2:level===1?4:7;
 let color=lerp(t.pine,t.leaf,hash(seed+48)*.46),theta=hash(seed+7)*PI;
 if(level>0){
  let r=h*.026;
  m.box(x,y+h*.173,z,r,h*.59,r,0x554033)
 }
 let N=level===0?5:level===1?8:18;
 for(let k=0;k<branches;k++){
   let f=k/branches,r=w*(1-f*.69)*(.85+hash(seed+k)*.26),height=y+h*(.118+f*.703),top=[x,height+h*min(1-.118-f*.703,1/branches+.255),z];
   if(k===branches-1)top[1]=y+h;
   let col=mul(color,.8+.35*f),p;
   if(t.snow&&k%2===1)col=lerp(col,rgb(0xf0fbff),.81);
   for(let j=0;j<=N;j++){
     let a=j/N*2*PI+theta+k*2.4,taper=(level>=1&&j%2?.51:1)*(.84+.24*hash(seed+j%N+k*23));
     let v=[x+sin(a)*r*taper,height+(.5-hash(seed+j%N+k*11))*h*.13,z+cos(a)*r*taper];
     if(j){
        let n=face(p,v,top);
        if(level===2&&j%2){
          let bough=lerp(v,top,.28),spike=lerp(p,v,.48);
          spike[1]-=h*(.032+hash(seed+j+k)*.091);
          spike[0]+=(spike[0]-x)*.19;spike[2]+=(spike[2]-z)*.19;
          m.tri(p,v,spike,mul(col,.83),10,face(v,spike,p));
          m.tri(p,bough,spike,mul(col,1.03),10,n)
        }
        m.tri(p,v,top,col,10,n)
     }
     p=v
   }
 }
}
export function meadow(m,p,t,s,lite){
 let [x,y,z]=p,base=lerp(t.dry,t.green,hash(s)),count=lite?3:7;
 for(let j=0;j<count;j++){
  let x0=x+hash(s+j)*.57-.27,z0=z+hash(s+j+15)*.51-.25,height=.14+hash(s+14+j)*.43,w=.028+.039*hash(s+19+j);
  let top=[x0+hash(s+j*5)*.28-.14,y+height,z0+.038];
  m.tri([x0-w,y-.12,z0],[x0+w,y-.12,z0],top,mul(base,.82+hash(s+55*j)*.41),10,[0,.9,-.3]);
  if(!lite&&s%11===0)m.tri([top[0]-.044,top[1]+.06,top[2]],top,[top[0]+.044,top[1]+.05,top[2]],s%3?0xffce60:0xffefd3,6)
 }
}
function decorate(m,t,start,lite){
 const far=lite>1;
 for(let i=0;i<72;i+=2){
   let q=start+i,s=q*263+9101,r=road(q,t.mode);
   let track=nearestTrack(q);
   if(abs(q-track)<11)continue;
   if(i%18===0&&abs(r.curv)>.0071)signpost(m,r);
   for(let j of [-1,1]){
     let shoreline=j<0&&t.sea;
     let density=noise(.007*q,38+j*11);
     if(!far)for(let k=0;k<(lite?4:8);k++){
       let a=s+j*1647+k*17,p=ground(r,j*(5.74+hash(a)*3.94),t);
       p[2]+=hash(a+1)*1.55-.73;
       if(t.snow||hash(a+9)>.92){if(k===0)crag(m,p,.26+hash(a+11)*.65,.16+hash(a+8)*.43,t,a,4)}
       else meadow(m,p,t,a,lite)
     }
     if(shoreline){
       if(!far&&hash(s+33)<.22)crag(m,ground(r,-8-hash(s+310)*4,t),1+hash(s+993)*1.7,.41+hash(s+191)*1.43,t,s);
       if(hash(s+13)>.018||density<.74)continue
     }
     let count=shoreline?1:far?2:lite?3:6;
     for(let k=0;k<count;k++){
       let seed=s+j*117+k*37541;
       let u=shoreline?9.5:k===0?8.75+hash(seed)*9:15+hash(seed)*(lite?80:118);
       let p=ground(r,j*u,t);
       if(abs(q-track)<146){
         let cr=road(track,t.mode);
         if(abs((p[2]-track)*cr.rx-(p[0]-cr.x)*cr.rz)<(t.arid?18:9))continue
       }
       let cover=noise(p[0]*.023,p[2]*.022);
       if(k===0&&hash(seed*79)<.26){
         let scale=.75+hash(seed+746)*1.64;
         crag(m,p,scale,scale*(t.arid?1.64:.63),t,seed);
       }
       if(t.arid){
         if(k>0&&hash(seed+9)<.11)crag(m,p,min(u-6.6,3+hash(seed+555)*8),5+hash(seed+44)*20,t,seed);
         continue
       }
       if(!shoreline&&(hash(seed+211)>(k===0?.23:.86)||cover<.29||density<.2))continue;
       let height=(4.1+hash(seed+557)*9.2)*(.59+cover*.75);
       if(k===0&&height>10&&density<.58)continue;
       pine(m,p,height,height*(.136+hash(seed+62)*.098),t,seed,far||u>49?0:u>21||lite?1:2)
     }
   }
 }
}
export function segment(index,t,lite){
 let m=new Mesh(),q=index*72;
 terrain(m,t,q,lite);pave(m,t,q,lite);decorate(m,t,q,lite);
 m.index=index;m.lite=lite;return m.finish()
}
// A high-relief horizon, independent of the stream of nearby road tiles.
export function skyline(t,lite){
 let m=new Mesh(),N=lite?120:336;
 for(let layer=0;layer<3;layer++){
   let base=720+layer*390;
   function vertex(j,k){
     let a=j*PI*2/N,dx=sin(a),dz=cos(a),f=k/(lite?3:8),seed=layer*38+t.mode;
     let level=noise(dx*5+seed,dz*5+seed);
     let range=(.028+.14*layer*.58+(.155+layer*.043)*level+.074*noise(dx*14,dz*14+seed)+.032*noise(dx*43,dz*43+seed)+.013*noise(dx*119,dz*119+seed));
     if(t.sea)range*=.39+.61*smooth(-.46,.45,dx);
     range*=t.snow?.91:t.arid?.57:t.sea?.47:.51;
     let distance=base*(.79+.21*f+.04*sin(a*12+f*3)+.013*noise(dx*15,dz*15+f*7));
     let y=base*(mix(-.14,range,f)+.043*(1-f)*noise(dx*29+seed,dz*29+f*4));
     return [dx*distance,y,dz*distance]
   }
   let last;
   for(let j=0;j<=N;j++){
     let arr=[];
     for(let k=0;k<=(lite?3:8);k++){
       let a=vertex(j,k);arr.push(a);
       if(!k||!last)continue;
       let b=last[k],c=last[k-1],d=arr[k-1];
       for(let tri of [[a,b,c],[a,c,d]]){
        let n=face(...tri);if(n[1]<0)n=mul(n,-1);
        let side=clamp(n[0]*-.32+n[1]*.56+n[2]*-.13,.08,1);
        let rocky=t.arid?rgb(0xc9856a):t.snow?rgb(0x718caf):t.night?rgb(0x242c50):t.sea?rgb(0x555c81):rgb(0x54747e);
        let shade=lerp(mul(rocky,.78),t.light,side*.28);
        let snow=smooth(t.snow?.156:.273,t.snow?.23:.32,a[1]/base+n[1]*.075);
        if(!t.arid&&!t.night)shade=lerp(shade,t.snow?rgb(0xe6f7ff):t.light,snow*(.56+.43*side));
        m.tri(...tri,lerp(shade,t.mist,.21+layer*.17),12,n)
       }
     }
     last=arr
   }
 }
 if(t.sea){
   m.quad([-2400,0,-1900],[-2400,0,2500],[2100,0,2500],[2100,0,-1900],t.water,3,[0,1,0])
 }
 return m.finish()
}
