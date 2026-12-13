import {Mesh,ring,lerp,face} from './mesh.js'
import {PI,sin,cos,unit,sub} from './road.js'
import {specs} from './fleet.js'
import {body} from './car.js'
const rubber=0x131820,trim=0x242831,steel=0xabb1b4,glass=0x263948,red=0xff2921,warm=0xfff6cf,ivory=0xeceae2;
export function lamp(m,x,y,z,r,c,mat=6,n=14){
 for(let i=0;i<n;i++){
   let pt=j=>[x+r*cos(j*2*PI/n),y+r*sin(j*2*PI/n),z];
   m.tri([x,y,z],pt(i),pt(i+1),c,mat,[0,0,Math.sign(z)])
 }
}
function reg(m,y,z){
 m.box(0,y,z,.54,.16,.03,trim);
 m.box(0,y,z+Math.sign(z)*.02,.492,.13,.018,ivory,6);
 for(let j=-3;j<=3;j++)m.box(j*.055,y,z+Math.sign(z)*.032,.027,.059,.008,0x18222d)
}
function truck(m,paint,detail){
 const dark=0x363e49,box=0xdad9cd;
 m.box(0,.81,0,2.08,.41,9.87,dark);
 m.box(0,2.48,-1.26,2.48,2.73,7.61,box,8);
 m.box(0,3.845,-1.26,2.5,.081,7.66,steel,8);
 m.box(0,1.14,-1.26,2.51,.17,7.66,steel,8);
 // Cab with a sloping windscreen, roof visor and air deflector.
 m.box(0,1.54,3.91,2.4,1.31,2.42,paint,4);
 m.box(0,2.59,3.9,2.36,1.05,2.32,glass,5);
 m.box(0,3.18,3.90,2.44,.195,2.43,paint,4);
 m.box(0,3.092,4.98,2.43,.075,.39,rubber);
 m.box(0,3.406,3.40,2.22,.34,1.32,paint,4);
 m.quad([-1.11,3.56,4.06],[-1.21,3.26,5.06],[1.21,3.26,5.06],[1.11,3.56,4.06],paint,4,[0,.8,.5]);
 m.box(0,1.58,5.12,1.84,1,.06,rubber);
 m.box(0,.778,4.92,2.39,.495,.51,steel,8);
 m.box(0,.43,4.911,2.392,.19,.503,trim);
 m.box(0,.71,5.191,1.32,.227,.04,trim);
 for(let j=0;j<5;j++)m.box(0,1.193+.19*j,5.16,1.81,.049,.036,steel,8);
 m.box(0,1.655,5.19,.42,.212,.03,0xbdcbd5,8);
 for(let i=-2;i<=2;i++)m.box(i*.455,3.194,5.132,.12,.059,.035,0xffbb46,6);
 m.box(0,2.47,-5.08,2.35,2.61,.068,0xc9cbd0);
 m.box(0,.52,-5.075,2.46,.189,.155,steel,8);
 for(let i=-3;i<=3;i++)m.box(.34*i,.51,-5.162,.17,.128,.01,0xf13f22,7);
 for(let s of [-1,1]){
   m.box(s*1.158,2.625,5.029,.102,1.01,.089,paint,4);
   m.box(s*1.158,2.51,3.04,.102,1.45,.62,paint,4);
   m.box(s*1.272,2.93,4.43,.36,.05,.073,trim);
   m.box(s*1.421,2.64,4.44,.15,.598,.208,rubber);
   m.box(s*1.427,2.65,4.33,.127,.49,.016,steel,8);
   m.box(s*.944,.802,5.189,.402,.182,.048,warm,6);
   m.box(s*1.143,.803,5.198,.07,.178,.044,0xffb123,6);
   m.box(s*1.246,1.48,-1.23,.017,.179,7.6,paint,4);
   m.box(s*1.247,1.667,-1.23,.018,.078,7.6,0xfeb347);
   m.box(s*1.01,.76,.21,.33,.585,2.93,steel,8);
   m.box(s*1.134,.53,.21,.1,.121,3.61,trim);
   m.box(s*.863,.91,-5.089,.64,.207,.089,rubber);
   for(let i=0;i<3;i++)m.box(s*(.676+i*.19),.902,-5.148,.152,.122,.03,i===2?0xffac34:red,i===2?6:7);
   m.box(s*.607,2.452,-5.105,1.152,2.481,.063,ivory);
   m.box(s*.23,2.466,-5.152,.049,2.427,.057,steel,8);
   m.box(s*.376,1.835,-5.184,.332,.066,.036,trim);
   m.box(s*1.036,3.67,-5.15,.216,.099,.025,red,7);
   for(let i=0;i<3;i++){
      let y=2.34,z=-2.54+i*.744;
      m.quad([s*1.261,y,z],[s*1.261,y+1.02,z+.56],[s*1.261,y+1.02,z+1.069],[s*1.261,y,z+.509],i===2?paint:0x32435b,4,[s,0,0])
   }
   if(detail){
     for(let j=0;j<12;j++)m.box(s*1.228,2.7,-4.83+j*.642,.044,2.21,.044,steel,8);
     for(let z of [-4.89,-2.17,.15,2.33])m.box(s*1.26,1.146,z,.02,.093,.19,0xffb329,6);
     for(let i=0;i<3;i++)m.box(s*1.105,1.62+.761*i,-5.166,.206,.108,.023,steel,8);
     m.box(s*1.21,1.945,3.612,.04,.081,.227,rubber);
     m.box(s*1.139,.87,3.616,.204,.112,1.41,rubber);
     m.beam([s*.084,2.2,5.117],[s*.923,2.28,5.122],.029,.03,trim)
   }
 }
 reg(m,.832,-5.125)
}
function jeep(m,c,detail){
 m.box(0,.56,-.038,1.69,.33,4.18,rubber);
 m.box(0,.979,.031,1.858,.89,4.254,c,4);
 m.box(0,1.465,-.617,1.814,1.024,2.96,c,4);
 m.box(0,1.675,-.633,1.835,.512,2.981,glass,5);
 m.box(0,1.97,-.625,1.919,.134,3.053,trim);
 m.box(0,1.346,1.545,1.652,.18,1.377,c,4);
 m.box(0,.66,2.184,2.016,.237,.299,trim);
 m.box(0,.656,-2.128,2.014,.211,.217,trim);
 m.box(0,1.096,2.184,1.675,.493,.078,c,4);
 for(let i=-3;i<=3;i++)m.box(i*.129,1.098,2.233,.069,.387,.042,rubber);
 for(let s of [-1,1]){
   m.box(s*.924,.62,0,.177,.085,1.882,trim);
   m.box(s*.997,1.493,.673,.216,.171,.153,rubber);
   m.box(s*.992,1.498,.593,.187,.136,.015,steel,8);
   for(let z of [-2.068,-1.21,-.305,.817])m.box(s*.898,1.644,z,.089,.563,.104,z< -1?trim:c,4);
   m.box(s*.836,1.652,-2.093,.173,.565,.097,trim);
   m.box(s*.668,1.045,-2.128,.232,.344,.114,rubber);
   m.box(s*.668,1.051,-2.196,.187,.273,.043,red,7);
   m.box(s*.668,1.063,-2.224,.141,.053,.023,ivory,6);
   for(let z of [-1.48,1.53]){
     m.box(s*.909,.934,z,.256,.157,1.23,trim);
     for(let k of [-1,1])m.box(s*.915,.719,z+k*.546,.212,.389,.15,rubber)
   }
   lamp(m,s*.654,1.11,2.226,.174,rubber,0);
   lamp(m,s*.654,1.11,2.234,.127,warm);
   lamp(m,s*.766,.678,2.336,.063,warm);
   m.box(s*.54,2.056,-.624,.047,.086,2.859,trim);
   if(detail)for(let z of [-1.028,.031])m.box(s*.95,1.306,z,.042,.067,.212,rubber)
 }
 // Tailgate-mounted spare.
 lamp(m,0,1.196,-2.213,.45,rubber,0,24);lamp(m,0,1.196,-2.368,.435,rubber,0,24);
 lamp(m,0,1.196,-2.376,.276,steel,8,24);lamp(m,0,1.196,-2.38,.199,trim,0,24);
 for(let i=0;i<16;i++){
   let a=i*PI/8;
   m.box(.408*sin(a),1.196+.408*cos(a),-2.255,.089,.089,.237,rubber)
 }
 for(let z of [.472,-1.666])m.box(0,2.092,z,1.73,.038,.071,trim)
}
function tesla(m,paint,detail){
 // Rounded fastback. Each cross-section describes the lower belt, shoulder and roof.
 let rows=[[-2.353,.71,.84,.867],[-2.21,.896,.95,.955],[-1.813,.94,1.021,1.075],[-1.35,.952,1.017,1.261],[-.83,.954,.996,1.418],[-.31,.936,.977,1.485],[.26,.925,.97,1.464],[.718,.943,.948,1.33],[1.29,.954,.91,.953],[1.84,.898,.838,.86],[2.226,.758,.689,.705],[2.358,.573,.611,.627]];
 for(let s of [-1,1]){
  let last;
  for(let [j,[z,w,b,h]] of rows.entries()){
   let points=[[s*w*.84,.195,z],[s*w,.413,z],[s*w,b-.077,z],[s*w*.936,b,z],[s*w*.79,h-.047,z],[s*w*.62,h,z],[0,h+.015,z]];
   if(last)for(let i=0;i<points.length-1;i++){
     const pane=i>=3&&j>=3&&j<=8,roof=i>=4&&j>=4&&j<=8;
     const col=pane||roof?glass:i===0?trim:paint;
     let [a,b,c,d]=[last[i],last[i+1],points[i+1],points[i]];
     if(s<0)[a,b,c,d]=[d,c,b,a];
     m.quad(a,b,c,d,col,pane?5:4)
   }
   last=points
  }
  m.beam([s*.888,.989,-1.78],[s*.736,1.398,-.798],.079,.05,paint,4);
  m.beam([s*.733,1.277,.697],[s*.878,.924,1.314],.041,.041,trim);
  m.beam([s*.748,1.444,-.295],[s*.896,.984,-.301],.047,.048,rubber);
  m.beam([s*.891,.986,-1.45],[s*.887,.926,1.151],.028,.028,trim);
  m.box(s*.997,1.012,.793,.222,.093,.161,paint,4);
  m.box(s*.99,1.005,.707,.194,.073,.021,trim);
  m.box(s*.552,.739,-2.376,.416,.129,.042,0x430f1a);
  m.box(s*.557,.758,-2.402,.389,.034,.011,0xff4040,7);
  m.box(s*.694,.712,-2.403,.112,.026,.01,0xff4835,7);
  m.box(s*.532,.596,-2.384,.162,.021,.018,trim);
  m.box(s*.697,.371,-2.381,.228,.074,.057,rubber);
  lamp(m,s*.692,.358,-2.423,.082,0x557381,8);
  lamp(m,s*.692,.358,-2.43,.061,0x101c28,0);
  lamp(m,s*.692,.358,-2.439,.033,0x41cbff,6);
  m.box(s*.677,.209,-2.098,.256,.15,.409,rubber);
  m.beam([s*.767,.743,-2.344],[s*.898,.873,-2.087],.093,.101,red,7);
  m.beam([s*.782,.86,-2.254],[s*.903,.965,-1.93],.041,.048,trim);
  m.beam([s*.432,.624,2.367],[s*.837,.759,2.019],.106,.117,trim);
  m.beam([s*.434,.642,2.379],[s*.831,.791,2.031],.056,.065,ivory,6);
  m.box(s*.727,.464,2.234,.142,.064,.029,rubber);
  if(detail)for(let z of [-.826,.062])m.box(s*.951,.794,z,.016,.033,.185,trim)
 }
 m.box(0,.557,-2.338,1.499,.59,.052,paint,4);
 m.box(0,.825,-2.361,1.517,.014,.038,0x3f1821);
 m.box(0,.899,-2.304,1.584,.045,.196,trim);
 m.box(0,.925,-2.312,1.611,.019,.183,paint,4);
 m.box(0,.213,-2.32,1.703,.118,.146,rubber);
 m.box(0,.284,-2.344,1.66,.044,.067,trim);
 for(let j=-2;j<=2;j++)m.box(j*.177,.201,-2.409,.023,.145,.149,0x111820);
 m.box(0,1.115,-1.731,.588,.022,.038,0xa4212b,7);
 m.box(0,.44,2.337,1.144,.361,.046,paint,4);
 m.box(0,.266,2.339,1.36,.097,.066,trim);
 m.box(0,.244,-2.342,1.404,.117,.073,trim);
 reg(m,.467,-2.375);
 if(detail){
   m.box(0,.462,-2.408,.467,.122,.013,0x1f2835);
   let letters=['7446444','4444447','7222227','7445557','5557555','7222222'];
   for(let i=0;i<6;i++)for(let j=0;j<7;j++)for(let k=0;k<3;k++){
     if(Number(letters[i][j])&(4>>k))m.box((i*4+k-11)*.0178,.499-j*.012,-2.42,.018,.012,.004,0xe4ecff,6)
   }
 }
 for(let [z,y] of [[-2.394,.751],[2.39,.589]]){
   m.box(0,y,z,.185,.016,.015,ivory,6);
   m.tri([-.042,y-.015,z],[.042,y-.015,z],[0,y-.104,z],ivory,6)
 }
}
export function buildVehicle(kind,paint,detail){
 if(kind==='gt')return body(paint,detail);
 let m=new Mesh(),type=specs[kind];
 ({truck,jeep,tesla})[kind](m,paint,detail);
 if(detail!==2)for(let side of [-1,1])for(let z of type.axles){
   ring(m,side*type.track,type.tyre,z,type.tyre,type.tyre*.77,rubber,0,12);
   ring(m,side*(type.track+type.tyre*.39),type.tyre,z,type.tyre*.62,.017,steel,8,10)
 }
 return m.finish()
}
