import {road,frame,local,nearestTrack,RAIL_STEP,abs,PI,cos,sin,add} from './road.js'
import {Mesh,ring,mul} from './mesh.js'
import {lamp} from './vehicles.js'
import {COACH,TRAIN_LENGTH,RAIL_CARS} from './fleet.js'
const orange=0xef6924,cream=0xeee7cf,blue=0x17375a,glass=0x213245,dark=0x252a35,steel=0x818894,yellow=0xf7b531;
function station(lite){
 const m=new Mesh();
 // A raised double-rail bridge with open guardrails at the road.
 for(let s of [-1,1]){
   const end=lite?122:188;
   m.box(s*(end+5.23)/2,-.48,0,end-5.23,.69,4.94,0x6d7380);
   for(let z of [-2.31,2.31]){
     m.box(s*(end+5.23)/2,-.82,z,end-5.23,1.17,.192,0x414856);
     m.box(s*(end+5.23)/2,-.164,z,end-5.23,.146,.348,steel)
   }
   for(let i=10;i<end;i+=13){
     m.box(s*i,-25.76,0,2.12,49.4,2.45,0x929085);
     m.box(s*i,-1.512,0,3.78,.747,4.88,0xacaba2);
   }
   for(let i=5.5;i<end;i+=lite?1.5:.82)m.box(s*i,-.061,0,.256,.136,2.45,0x5b4333);
   m.box(0,.055,s*.728,end*2,.085,.105,steel,8);
   m.box(0,.019,s*.824,10.98,.03,.097,dark);
   m.box(0,.021,s*1.96,10.98,.04,.154,yellow,6);
   m.box(2.18*s,.023,-s*7.2,4.26,.041,.458,cream);
   for(let j=-2;j<=2;j++){
     const off=j*1.95;
     m.beam([off-.81,.035,-1.92*s],[off+.81,.035,1.92*s],.079,.012,yellow,6)
   }
   const x=5.06*s,z=-5.42*s;
   m.box(x,.48,z,.51,.95,.46,0x686866);
   m.box(x,2.01,z,.114,3.92,.123,dark);
   for(let j=0;j<5;j++)m.box(x,.64+j*.349,z,.133,.182,.134,yellow,6);
   m.box(x,2.422,z,1.36,.615,.243,dark);
   for(let i of [-1,1]){
     m.beam([x-i*.75,3.15,z],[x+i*.75,3.97,z],.273,.29,cream,6);
     m.beam([x-i*.72,3.176,z-s*.146],[x-i*.44,3.328,z-s*.146],.121,.05,0xdc3323,6);
     m.beam([x+i*.72,3.943,z-s*.146],[x+i*.44,3.79,z-s*.146],.121,.05,0xdc3323,6);
     m.box(x+i*.311,2.689,z-s*.243,.503,.07,.32,0x10141b);
     lamp(m,x+i*.309,2.418,z-s*.14,.241,0x131416,0)
   }
   m.box(x,1.631,z-s*.152,.562,.622,.127,0x222935);
   m.box(x,1.631,z-s*.222,.507,.56,.04,cream);
   for(let i of [-1,1])m.beam([x-.16,1.621-i*.153,z-s*.249],[x+.16,1.621+i*.153,z-s*.249],.065,.031,0xf14a27);
 }
 return m.finish()
}
function lamps(lit){
 const m=new Mesh();
 for(let s of [-1,1])for(let i of [-1,1]){
    const x=5.06*s+i*.309,z=-5.42*s;
    lamp(m,x,2.418,z-s*.153,.196,lit===i?0xff2210:0x560c18,6);
    if(lit===i)lamp(m,x,2.441,z-s*.161,.126,0xff8d51,6)
 }
 return m.finish()
}
function coach(engine,lite){
 const m=new Mesh(),l=COACH-.34;
 m.box(0,.76,0,2.577,.417,l,0x303541);
 m.box(0,1.446,0,3.008,1.023,l,cream);
 m.box(0,2.1,0,3.061,.395,l,orange,4);
 m.box(0,2.927,0,3.057,1.32,l,engine?orange:cream,4);
 m.box(0,3.789,0,3.057,.517,l,engine?blue:orange,4);
 m.box(0,4.082,0,2.623,.244,l-.13,steel,8);
 m.box(0,2.066,-l*.5,.74,2.53,.34,dark);
 for(let k of [-1,1]){
   m.box(0,4.263,k*4.56,1.681,.223,2.758,steel);
   m.box(0,.593,k*5.69,2.6,.438,3.221,0x141a24);
   for(let side of [-1,1]){
     for(let j of [-.97,.97]){
       const x=side*1.241,z=k*5.69+j;
       ring(m,x,.446,z,.408,.17,dark,0,lite?8:12);ring(m,x+side*.1,.446,z,.249,.068,steel,8,8)
     }
   }
 }
 for(let s of [-1,1]){
   m.box(s*1.532,1.259,0,.034,.212,l,blue,4);
   if(engine){
     m.box(s*1.538,2.92,6.977,.04,1.073,1.91,glass,5);
     m.box(s*1.54,2.917,-.33,.039,.92,9.1,dark);
     for(let j=0;j<32;j++)m.box(s*1.574,2.93,-4.68+j*.277,.035,.92,.071,steel,8);
     for(let i=0;i<3;i++)m.beam([s*1.56,1.47,3.01-i*.72],[s*1.56,2.24,3.51-i*.72],.226,.231,cream,6);
     m.box(s*.684,2.939,8.571,1.22,1.016,.122,glass,5);
     lamp(m,s*.968,1.533,8.592,.195,0xfff7bb,6);
     m.box(0,1.027,8.511,2.95,.244,.198,dark);
     m.box(0,3.917,8.559,.65,.149,.128,0xfff4c2,6)
   }else{
     for(let i=0;i<9;i++){
       m.box(s*1.54,2.905,(i-4)*1.447,.034,.922,1.202,blue);
       m.box(s*1.566,2.905,(i-4)*1.447,.027,.791,1.069,glass,5);
       m.box(s*1.583,3.213,(i-4)*1.447,.012,.079,1.05,0xffdc94,6);
     }
     for(let k of [-1,1]){
       m.box(s*1.568,2.213,k*7.442,.078,2.521,1.152,blue);
       m.box(s*1.611,2.841,k*7.442,.027,.94,.8,0x7193a1,5)
     }
   }
 }
 return m.finish()
}
export function railObjects(scene,sim,player,batch){
 const cache=scene.railCache;
 const get=(id,fn)=>{if(!cache.has(id))cache.set(id,fn());return cache.get(id)};
 for(let q=nearestTrack(player.q)-RAIL_STEP;q<=player.q+410;q+=RAIL_STEP){
   if(q<player.q-95)continue;
   const f=frame(road(q,sim.mode),0),c=sim.crossings.get(q);
   batch.push({mesh:get('track',()=>station(scene.lite)),f,near:true});
   const red=c?.red?(Math.floor(sim.time*3.2)%2?-1:1):0;
   batch.push({mesh:get('light'+red,()=>lamps(red)),f});
   if(!c||c.head>TRAIN_LENGTH+180)continue;
   for(let i=0;i<RAIL_CARS;i++){
     let x=(c.head-(i+.5)*COACH)*c.dir;
     if(abs(x)>180)continue;
     const root={o:local(f,x,.049,0),x:mul(f.z,-c.dir),y:f.y,z:mul(f.x,c.dir)};
     batch.push({mesh:get(i?'coach':'loco',()=>coach(!i,scene.lite)),f:root,near:true})
   }
 }
}
