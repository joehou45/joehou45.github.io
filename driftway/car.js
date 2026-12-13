import {Mesh,ring,rgb,mul,lerp} from './mesh.js'
import {PI,cos,sin,unit} from './road.js'
const black=0x151921,rubber=0x101217,trim=0x30363c,steel=0xbfc5c8,glass=0x263849;
export const paints=[0xff5825,0x22cbdd,0xe6e4d7,0xecb539,0x4384ae,0x92383a,0x78a6ac,0xd0d0d2,0x334c57,0xe6a549];
const letters={D:'6755576',R:'6565555',I:'7222227',F:'7446444',T:'7222222',W:'5555755',Y:'5552222'};
function plate(m){
 m.box(0,.471,-2.199,.58,.177,.035,black);
 m.box(0,.47,-2.22,.524,.134,.012,0xffefd3,6);
 let i=0;for(let ch of 'DRIFT'){
   for(let [j,n] of Array.from(letters[ch]).entries())for(let k=0;k<3;k++)if(n&(4>>k))
    m.box(-.168+(i*4+k)*.0186,.514-j*.014,-2.228,.0189,.0148,.002,black);
   i++
 }
}
export function body(paint,detail=2){
 let m=new Mesh(),col=rgb(paint),rear=[0,0,-1],up=[0,1,0];
 function shell(points,material,color,skip=0){
   for(let side of [-1,1]){
     let line=null;
     for(let [z,w,lo,hi,radius,top] of points){
       let line2=[[w*side,lo,z],[w*side,hi-radius,z],[(w-radius*.35)*side,hi-radius*.28,z],[top*side,hi,z],[0,hi+.022,z]];
       if(line)for(let j=skip;j<4;j++){
         let a=line[j],b=line[j+1],c=line2[j+1],d=line2[j];
         if(side<0)m.quad(d,c,b,a,color,material);else m.quad(a,b,c,d,color,material)
       }
       line=line2
     }
   }
 }
 const layers=[
 [-2.17,.88,.26,.903,.06,.77],[-2.04,.971,.24,.945,.11,.813],[-1.56,1.003,.215,.976,.13,.82],[-1.02,.986,.21,.954,.12,.81],[-.55,.94,.22,.93,.1,.778],[.58,.93,.224,.902,.11,.766],[1.29,.991,.222,.898,.13,.81],[1.77,.97,.221,.82,.11,.802],[2.09,.905,.238,.692,.087,.824],[2.18,.781,.26,.633,.062,.71]];
 shell(layers,4,col);
 m.box(0,.236,0,1.75,.175,4.22,rubber);
 m.box(0,.578,-2.15,1.77,.639,.06,col,4);
 m.box(0,.422,2.14,1.53,.38,.1,col,4);
 m.box(0,.378,2.195,1.25,.19,.02,black);
 // Rear glass, roof and pillars share their edges with the body.
 let canopy=[[-1.735,.82,.93,.976,.028,.764],[-1.23,.80,.909,1.19,.04,.71],[-.746,.78,.889,1.398,.081,.662],[-.32,.769,.89,1.446,.084,.667],[.22,.77,.88,1.427,.085,.676],[.471,.784,.85,1.378,.078,.684],[1.19,.825,.851,.924,.034,.789]];
 shell(canopy,5,glass);
 shell(canopy.slice(2,6).map(([z,w,l,h,r,t])=>[z,w+.008,l,h+.009,r,t]),4,col,1);
 for(let s of [-1,1]){
   let n=[s,0,0];
   m.quad([s*.86,.934,-1.81],[s*.809,1.01,-1.65],[s*.707,1.41,-.74],[s*.84,.944,-.406],col,4,unit([s,.34,-.2]));
   m.beam([s*.7,1.386,-.75],[s*.809,.963,-1.73],.08,.043,col,4);
   m.beam([s*.704,1.355,.45],[s*.81,.913,1.17],.064,.06,col,4);
   m.beam([s*.772,1.34,-.32],[s*.785,.92,-.326],.05,.054,black);
   m.beam([s*.84,.938,-1.07],[s*.84,.88,1.18],.025,.024,trim);
   m.box(s*.944,.223,0,.103,.108,1.95,black);
   m.box(s*.978,.275,0,.042,.019,1.89,col,4);
   m.box(s*.951,.787,-.374,.028,.035,.221,trim);
   m.beam([s*.802,.953,.72],[s*1.00,1.017,.67],.04,.045,black);
   m.box(s*1.036,1.042,.674,.211,.101,.132,black);
   m.box(s*1.038,1.078,.674,.208,.055,.142,col,4);
   m.box(s*1.049,1.037,.601,.163,.06,.009,steel,8);
   m.box(s*.624,.603,2.155,.443,.061,.059,0xfff5ce,6);
   for(let z of [-1.345,1.35]){
     if(detail<2)ring(m,s*.903,.364,z,.362,.264,rubber,0,10);
     if(detail===0)continue;
     for(let i=0;i<12;i++){
       let wheel=(j,r)=>{let t=j*PI/12;return [s*(1.005+.018*sin(t)),.354+sin(t)*r,z+cos(t)*r]};
       m.quad(wheel(i,.332),wheel(i+1,.332),wheel(i+1,.405),wheel(i,.405),rubber,0,n);
       m.quad(wheel(i,.405),wheel(i+1,.405),wheel(i+1,.435),wheel(i,.435),col,4,n)
     }
   }
 }
 // A deep black light panel, split light blades and a restrained integrated spoiler.
 m.box(0,.759,-2.184,1.797,.235,.065,black);
 m.box(0,.666,-2.22,1.73,.018,.015,trim,8);
 for(let s of [-1,1]){
   m.box(s*.56,.776,-2.22,.632,.119,.018,0x690d14);
   for(let i=0;i<3;i++){
    m.box(s*(.814-i*.139),.785,-2.234,.109,.086,.01,0xff2319,7)
   }
   m.box(s*.557,.74,-2.235,.619,.02,.015,0xff3821,7);
   m.box(s*.316,.802,-2.236,.136,.024,.012,0xff2b1e,7);
   m.box(s*.603,.494,-2.194,.424,.094,.028,0x29282b);
   m.box(s*.733,.506,-2.21,.225,.021,.015,0xea341c,7);
   m.box(s*.977,.734,-1.987,.017,.059,.18,0xc51b17,7)
 }
 m.box(0,.79,-2.226,.082,.054,.018,steel,8);
 m.box(0,.298,-2.146,1.80,.187,.144,black);
 m.box(0,.194,-2.133,1.527,.068,.142,rubber);
 m.box(0,.913,-2.125,1.815,.035,.145,trim);
 m.box(0,.936,-2.154,1.838,.027,.142,col,4);
 if(detail>0){
   for(let i=0;i<5;i++)m.box((i-2)*.174,.225,-2.217,.024,.135,.11,trim);
   for(let s of [-1,1])for(let k=0;k<2;k++){
    let x=s*(.606+k*.155);
    for(let i=0;i<10;i++){
     let pt=(j,r)=>[x+cos(j*.2*PI)*r,.295+sin(j*.2*PI)*r,-2.244];
     m.quad(pt(i,.069),pt(i+1,.069),pt(i+1,.048),pt(i,.048),steel,8,rear);
     m.tri([x,.295,-2.244],pt(i,.048),pt(i+1,.048),0x0c0e16,0,rear)
    }
   }
   plate(m);
   m.box(0,1.399,-.77,.575,.028,.041,0xb21919,7);
   for(let i=0;i<5;i++){
      const t=.11+i*.15;let z=-1.665+t*.85,y=.999+t*.38;
      m.beam([-.67,y,z],[.67,y,z],.006,.007,0x3c434a)
   }
   for(let s of [-1,1])m.beam([s*.806,.949,-1.77],[s*.79,.95,-2.135],.023,.024,col,4)
 }else m.box(0,.48,-2.19,.49,.12,.016,0xefe4cc,6);
 return m.finish()
}
export function wheel(){
 let m=new Mesh();ring(m,0,0,0,.356,.285,rubber,0,22);
 for(let s of [-1,1]){
   ring(m,s*.142,0,0,.261,.011,0x454950,8,22);
   ring(m,s*.149,0,0,.224,.009,black,0,20);
   for(let i=0;i<7;i++){
     let a=i*2*PI/7;let p=(x,r,add=0)=>[s*x,sin(a+add)*r,cos(a+add)*r];
     m.beam(p(.155,.042),p(.155,.239,.19),.033,.033,steel,8)
   }
   ring(m,.155*s,0,0,.068,.02,0x74777b,8,10)
 }
 return m.finish()
}

// Independent interior geometry. The eye point, wheel, gauge needles and windscreen use car-local metres.
const cabinDark=0x1b2028,edge=0x484e56,lit=0xff8c47,ivory=0xe8f1fb;
function clockFace(m,x,y,r,z,c,mat=0,N=42){
 for(let i=0;i<N;i++){
  let a=i*2*PI/N,b=(i+1)*2*PI/N;
  m.tri([x,y,z],[x+r*cos(a),y+r*sin(a),z],[x+r*cos(b),y+r*sin(b),z],c,mat,[0,0,-1])
 }
}
function line2(m,x,y,z,x1,y1,thick,c,mat=6){
 let d=thick*.5/(Math.hypot(x1-x,y1-y)||1),u=(y-y1)*d,v=(x1-x)*d;
 m.quad([x-u,y-v,z],[x+u,y+v,z],[x1+u,y1+v,z],[x1-u,y1-v,z],c,mat,[0,0,-1])
}
export function cockpit(paint){
 let m=new Mesh();
 for(let sign of [-1,1]){
   let s=sign;
   m.quad([0,.918,1.01],[0,.737,2.11],[s*.92,.711,2.06],[s*.93,.89,1.02],paint,4,[0,1,0]);
   m.beam([s*.61,.86,1.32],[s*.58,.802,1.79],.048,.022,paint,4);
   m.beam([s*.794,1.621,.18],[s*.908,.879,1.11],.067,.084,cabinDark);
   m.beam([s*.761,1.62,.18],[s*.87,.856,1.11],.022,.024,edge);
   m.box(s*.856,.755,.4,.104,.38,1.54,cabinDark);
   m.box(s*.803,.914,.4,.034,.011,1.27,paint,4)
 }
 m.box(0,.79,.748,1.77,.246,.601,0x303844);
 m.box(0,.787,.494,1.767,.226,.2,0x282f38);
 m.box(0,.84,.388,1.72,.019,.025,edge,8);
 m.box(0,.827,.385,1.72,.005,.024,paint,4);
 m.box(0,.721,.535,1.73,.194,.426,cabinDark);
 for(let x of [-.702,.12,.65]){
    m.box(x,.861,.385,.18,.073,.035,0x111419);
    for(let j=0;j<4;j++)m.box(x,.838+.014*j,.366,.17,.004,.004,edge)
 }
 // Instrument binnacle and two inset analogue gauges.
 let shape=[[-.584,.78],[-.584,.932],[-.547,1.02],[-.488,1.046],[-.206,1.046],[-.148,1.026],[-.112,.931],[-.112,.78]];
 for(let k=0;k<shape.length-1;k++){
    let [x,y]=shape[k],[u,v]=shape[k+1];
    m.tri([x,y,.388],[u,v,.388],[-.348,.775,.388],0x131821,6);
    m.quad([x,y,.388],[u,v,.388],[u,v-.058,.649],[x,y-.058,.649],cabinDark);
    line2(m,x,y,.385,u,v,.006,edge)
 }
 for(let k of [-1,1]){
   let x=-.35+k*.114,y=.938;
   clockFace(m,x,y,.089,.384,edge,8);
   clockFace(m,x,y,.085,.382,0x0c121a,6);
   for(let i=0;i<=32;i++){
     let a=(145+i*7.86)*PI/180,cs=cos(a),sn=-sin(a),r=i%4?.074:.066;
     line2(m,x+r*cs,y+r*sn,.379,x+.082*cs,y+.082*sn,i%4?.0013:.003,i>25?lit:ivory)
   }
   for(let i=-1;i<=1;i++)line2(m,x+i*.009-.003,y-.045,.38,x+i*.009+.003,y-.045,.002,0x8eabc0)
 }
 return m.finish()
}
export function steering(){
 let m=new Mesh();
 for(let i=0;i<64;i++){
   let a=i*PI/32,b=(i+1)*PI/32,ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
   for(let [r,R,depth,col] of [[.17,.196,0,0x181a20],[.168,.172,.005,0x3d4146],[.174,.175,.005,0xbb7650],[.194,.198,.002,0x313741]]){
    let c=i===15||i===16?lit:col;
    m.quad([r*ca,r*sa,depth],[r*cb,r*sb,depth],[R*cb,R*sb,depth],[R*ca,R*sa,depth],c,6)
   }
 }
 for(let s of [-1,1]){
    m.quad([s*.04,.046,.015],[s*.188,.024,.015],[s*.178,-.034,.015],[s*.039,-.045,.015],edge,8);
    m.quad([s*.05,.038,.013],[s*.17,.019,.013],[s*.172,-.024,.013],[s*.058,-.031,.013],0x242932,6);
    for(let j=0;j<3;j++)m.box(s*(.099+.018*j),.003,.009,.009,.006,.005,ivory,6)
 }
 clockFace(m,0,0,.085,-.008,0x151920,6);
 for(let x of [-.02,0,.02])line2(m,x-.009,-.014,-.01,x+.009,.015,.012,x===.02?lit:ivory);
 return m.finish()
}
export function instrument(v){
 const m=new Mesh();
 for(let k of [-1,1]){
   let x=-.35+k*.114,y=.938;
   let ratio=k<0?Math.min(1,v/56):.21+.51*((v%13)/13);
   let a=(145+252*ratio)*PI/180;
   line2(m,x-.011*cos(a),y+.011*sin(a),.373,x+.072*cos(a),y-.072*sin(a),.004,0xff6837);
   clockFace(m,x,y,.012,.372,0xa2aabc,8,12)
 }
 let text=String(Math.round(v*3.6)),masks=[63,6,91,79,102,109,125,7,127,111];
 for(let i=0;i<text.length;i++){
    let x=-.35+.017*(i-(text.length-1)*.5),y=.944;
    let a=[[-1,1,1,1],[1,1,1,0],[1,0,1,-1],[-1,-1,1,-1],[-1,0,-1,-1],[-1,0,-1,1],[-1,0,1,0]];
    for(let j=0;j<7;j++){
     if(!(masks[Number(text[i])]&(1<<j)))continue;
     let [x0,y0,x1,y1]=a[j];line2(m,x+x0*.0055,y+y0*.011,.37,x+x1*.0055,y+y1*.011,.0025,ivory)
    }
 }
 return m.finish()
}
