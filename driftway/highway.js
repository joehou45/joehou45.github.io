import {cityStreet,lanterns,hillside} from './north.js'
import {road,frame,place,local,hash,min,max,abs} from './road.js'
import {Mesh} from './mesh.js'
import {pave,signpost,meadow,crag} from './land.js'
import {ground} from './terrain.js'
import {tunnelDistance} from './routes-tw.js'

const silver=0xc9d9dd
function arch(m,t,q,detail){
 const spans=[[306,60,12],[366,150,30],[516,60,12]]
 for(let [s,l,h] of spans){
   if(q<s||q>=s+l)continue
   function wing(u,side){
     let y=h*(1-((u-s)*2/l-1)**2)
     return place(road(u,t.mode),side*(7.5-.041*y),y+.55)
   }
   for(let j of [1,-1]){
     const a=wing(q,j),b=wing(q+3,j)
     m.beam(a,b,.85,1.1,silver,8)
     if(!detail)m.beam([a[0],a[1]-.58,a[2]],[b[0],b[1]-.58,b[2]],.8,.13,0x597286,8)
     if(q>s&&(q-s)%6===0){
       m.beam(place(road(q,t.mode),7.4*j,.5),a,.102,.102,0x53667a,8)
       if((q-s)%12===0&&a[1]-road(q,t.mode).y>9){
         m.beam(a,wing(q,-j),.38,.55,silver,8)
         if(q+12<s+l-8)m.beam(a,wing(q+12,-j),.23,.3,silver,8)
       }
     }
   }
 }
}
function deck(m,t,q,full){
 const a=road(q,t.mode),b=road(q+3,t.mode),width=full?8:6
 m.quad(place(a,-width,-.07),place(b,-width,-.07),place(b,width,-.07),place(a,width,-.07),0xb3ab95,0,[0,1,0])
 for(let s of [-1,1]){
   let x=s*width
   m.quad(place(a,x,-1.35),place(b,x,-1.35),place(b,x,.34),place(a,x,.34),0xb2b9b1)
   if(full){
     m.beam(place(a,x,1.14),place(b,x,1.14),.128,.12,0x69848b,8)
     m.beam(place(a,x,.68),place(b,x,.68),.084,.085,0x89a4a6,8)
     m.box(0,.71,0,.15,.96,.15,0xa3b9c2,0,frame(a,x))
   }
 }
 if(q%39===0&&(!full||q<306||q>576)){
   let f=frame(a,0)
   for(let x of [-3,3])m.box(x,-12,0,1.3,22,2.3,0xb4b6b0,0,f)
   m.box(0,-1.25,0,width*2,.98,2.5,0xb4b6b0,0,f)
 }
}
function pole(m,r,s,h=8){
 let f=frame(r,s*6.44)
 m.box(0,h*.5-.46,0,.145,h+1,.16,0x797d75,8,f)
 for(let k=0;k<7;k++)m.box(0,.14+.26*k,0,.202,.26,.208,k%2?0xefaf1f:0x252825,0,f)
 m.beam(local(f,0,h-.55,0),local(f,-s*1.76,h+.04,0),.102,.1,0x676f70,8)
 m.box(-s*1.97,h,0,.97,.125,.44,0x5c6262,0,f)
 m.box(-s*1.97,h-.073,0,.88,.034,.39,0xffe1a4,6,f)
}
// Provincial route markers. White digits within the blue shield.
function marker(m,t,r){
 let f=frame(r,6.43),label=t.mode===5?'4':t.mode===6?'21':t.mode>=9?'2':'9'
 m.box(0,1.04,0,.097,2.88,.1,0x586365,0,f)
 const shape=[[-.84,.73],[-.39,.97],[0,.88],[.39,.97],[.84,.73],[.79,-.11],[.51,-.66],[0,-.95],[-.51,-.66],[-.79,-.11]]
 for(let i=0;i<shape.length;i++)for(let k of [1,.91]){
   let p=(a,b)=>local(f,a*k,2.97+b*k,-.08+.15*(k-1))
   m.tri(p(0,0),p(...shape[i]),p(...shape[(i+1)%shape.length]),k===1?0xfaf8e7:0x105592,6)
 }
 const digits={'2':'abdeg','1':'bc','4':'bcfg','9':'abcdfg'}
 label.split('').forEach((c,k)=>{
   let cx=(k-(label.length-1)/2)*.566
   for(let j of digits[c]){
     let index='abcdefg'.indexOf(j),wide='adg'.includes(j)
     m.box(cx+[0,.199,.199,0,-.199,-.199,0][index],3.02+[.47,.235,-.235,-.47,-.235,.235,0][index],-.142,wide?.474:.1,wide?.1:.486,.022,0xffffff,6,f)
   }
 })
}
// Road walls follow the curve. Each arch segment occupies the tagged interval including portals.
const profile=[[-6.1,-.7],[-6.1,4.6],[-5.62,6.0],[-4.65,7.17],[-2.55,8.14],[0,8.42],[2.55,8.14],[4.65,7.17],[5.62,6],[6.1,4.6],[6.1,-.7]]
function tube(m,t,a,b,feature,lite){
 const [begin,end,,label]=feature,open=label==='明隧道'
 let first=a.q===begin,last=b.q===end
 for(let k=0;k<profile.length-1;k++){
   if(k===9&&open&&a.q%12!==0)continue
   let [x,y]=profile[k],[u,v]=profile[k+1]
   let col=k===0||k===9?0x9b9c94:k<3||k>=7?0x52565c:0x34383f
   m.quad(place(a,x,y),place(b,x,y),place(b,u,v),place(a,u,v),col)
   if(first||last||(!lite&&a.q%18===0)){
     let r=first?a:b
     let extra=first||last?2.02:.09
     let rim=(x,y)=>place(r,x+extra*x/6,y+extra*max(0,y-3)/5)
     m.quad(place(r,x,y),place(r,u,v),rim(u,v),rim(x,y),0xa39e93)
   }
 }
 for(let s of [-1,1]){
   if(!open||s<0)for(let [lo,hi,color] of [[1.15,1.4,0x216764],[1.41,1.47,0xf2d067],[3.92,4.04,0xe7e1d7]]){
     m.quad(place(a,s*6.08,lo),place(b,s*6.08,lo),place(b,s*6.08,hi),place(a,s*6.08,hi),color)
   }
   if(a.q%9===0){
     m.box(0,6.8,0,.42,.135,2.24,0xffedbc,6,frame(a,s*4.52))
     m.box(0,2.26,0,.11,.19,.68,0x9efadc,6,frame(a,s*5.99))
   }
   if(first||last){
     let r=first?a:b
     let f=frame(r,s*7.45)
     m.box(0,3.5,0,2.5,10.2,1,0x9d9d95,0,f)
     let at=(u,h)=>place(r,s*u,h)
     m.quad(at(6.2,4.38),at(4.45,7.16),at(4.45,8.83),at(6.32,8.83),0x928f88)
     m.quad(at(4.45,7.16),at(.02,8.37),at(.02,8.84),at(4.45,8.84),0x928f88)
     let next=road(r.q+(first?1:-1)*min(13,(end-begin)*.48),t.mode)
     let left=place(next,15*s),y=ground(t,left[0],left[2])[0]
     left[1]=max(next.y+1,y)+1
     let crown=place(next,0,11.4)
     m.tri(at(8.6,10.98),left,crown,t.green,2,[0,1,0])
     m.tri(at(8.6,10.98),at(0,10.98),crown,t.green,2,[0,1,0])
     m.quad(at(8.6,-2),at(8.6,10.98),left,place(next,15*s,-2),t.stone,2)
     m.quad(at(8.6,-2),at(8.6,9),at(13,1.8),at(13,-2),0x8f9088)
     for(let j=0;j<11;j++)m.box(-s*.92,.26+j*.3,0,.61,.3,1.23,j%2?0x242522:0xffbf26,0,f)
   }
 }
 if(first||last){
   let f=frame(first?a:b,0)
   m.box(0,9.79,0,17.4,2.57,1,0xa7a399,0,f)
   m.box(0,11.08,0,17.81,.24,1.42,0xbec1bc,0,f)
   m.box(0,9.48,0,5.46,1.03,1.1,0x414853,0,f)
   for(let x of [-2.26,2.26])m.box(x,9.51,0,.43,.41,1.17,0x30e694,6,f)
 }
}
export function highway(t,index,level){
 const m=new Mesh(),start=index*72
 pave(m,t,start,level)
 if(t.mode===8){cityStreet(m,t,start,level);return m.finish()}
 let features=t.features.filter(f=>f[0]<start+72&&f[1]>start)
 for(let f of features){
   let [l,h,kind]=f
   if(kind!=='tunnel')continue
   for(let i=0;i<72;i+=3){
     let a=max(l,start+i),b=min(h,start+i+3)
     if(b>a)tube(m,t,road(a,t.mode),road(b,t.mode),f,level)
   }
 }
 for(let i=0;i<72;i+=3){
   let q=start+i,r=road(q,t.mode),seed=q*911+201
   if(q>=t.length&&t.mode===6)break
   const bridge=features.some(([l,h,k])=>q>=l-2&&q<h&&k==='bridge')
   const full=t.mode===5&&q<793&&q>=0
   if(tunnelDistance(t,q)<3)continue
   if(bridge){
     deck(m,t,q,full)
     if(full){
       arch(m,t,q,level)
       if(q%42===0&&(q<306||q>=576))for(let j of [-1,1])pole(m,r,j,9.2)
     }
     continue
   }
   if(i%18===0&&abs(r.curv)>.012&&q>0)signpost(m,r)
   if(t.mode===9&&((q>4340&&q<4450)||(q>4530&&q<4700)||(q>4860&&q<5035)||(q>5110&&q<5190)||(q>6890&&q<6980))&&level<2)hillside(m,r,q,level)
   if(t.mode===9&&((q>4310&&q<5310)||(q>6900&&q<7200))&&q%18===0&&level<2)lanterns(m,r,q%36?1:-1,q)
   if(t.mode===10&&q%60===0&&q>3400&&q<6250)pole(m,r,-1,7)
   if((t.mode!==9||q>10495)&&(t.mode!==10||q<3300||q>7830&&q<11800||q>13649)&&(q+33)%420===0&&(t.mode!==5||q<7500)&&(t.mode!==6||q<1508||q>22268)&&abs(r.curv)<.045)marker(m,t,r)
   if(q%54===0&&(t.mode===5&&q<7670||t.mode===6&&(q<1300||q>8460&&q<9600)))pole(m,r,1)
   if(level>1)continue
   for(let s of [-1,1]){
     let a=seed+1393*s
     let [x,,z]=place(r,s*(7.84+hash(a)*3.3))
     let [y,wet,d]=ground(t,x,z)
     if(wet||d<6.4)continue
     if(t.mode===10&&s>0&&q>3910&&q<5700&&q%9===0){
       let [xx,,zz]=place(r,15+hash(a+33)*7),[yy,,gap]=ground(t,xx,zz)
       if(gap>11&&yy<4)crag(m,[xx,yy,zz],2.22+hash(q)*1.76,1.6+hash(q+4)*3.2,t,q,8)
     }
     if(hash(a+7)<.58){
       let scale=.35+hash(a+8)*1.22
       crag(m,[x,y,z],min(d-6,scale),scale*(t.mode===7&&s===-1?2.17:.41),t,a,5)
     }
     if(!level)for(let j=0;j<4;j++){
       let pos=place(r,s*(6.1+hash(a+j)*1.68),-.29)
       pos[2]+=r.rx*hash(a+j*5)*2;pos[0]-=r.rz*hash(a+j*5)*2
       meadow(m,pos,t,a+j*31,1)
     }
   }
 }
 return m.finish()
}
