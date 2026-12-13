import {corridors as original} from './taiwan-data.js'
import {northern} from './north-data.js'
export const corridors=original.concat(northern)

// Distances in the UI and the simulation refer to chainage along the source centreline.
export const trips=[
 {name:'大溪・石門水庫',en:'DAXI – SHIMEN',region:'桃園',road:'台 4 線 · 環湖路',end:'環湖路一段',slug:'Daxi-Shimen',
  stops:[[0,'崁津大橋'],[2170,'康莊路'],[7570,'環湖路'],[8500,'大漢隧道'],[9270,'石門水庫'],[10900,'環湖山路']],
  names:[[0,'台 4 線', '崁津大橋'],[793,'台 4 線','瑞安路二段'],[2127,'台 4 線','康莊路三段'],[5153,'台 4 線','康莊路五段'],[7587,'石門水庫','環湖路'],[9245,'石門水庫','環湖路一段']]},
 {name:'日月潭環湖',en:'SUN MOON LAKE',region:'南投',road:'台 21 線 · 台 21 甲線',end:'水社',slug:'Sun-Moon-Lake',
  stops:[[0,'水社'],[1770,'北岸湖畔'],[3010,'文武廟'],[8260,'伊達邵'],[12430,'玄奘寺'],[14900,'玄光寺'],[22220,'頭社'],[25280,'向山'],[26740,'水社壩']],
  names:[[0,'台 21 線','水社・中山路'],[1508,'台 21 甲線','中正路'],[2880,'台 21 甲線','文武廟一帶'],[3410,'台 21 甲線','中正路'],[8410,'台 21 甲線','伊達邵一帶'],[9490,'台 21 甲線','中正路'],[12430,'台 21 甲線','玄奘寺一帶'],[12750,'台 21 甲線','中正路'],[14850,'台 21 甲線','玄光寺一帶'],[15100,'台 21 甲線','中正路'],[16274,'台 21 甲線','環湖公路'],[22268,'台 21 線','頭社・中山路'],[24967,'台 21 線','向山・中山路'],[26430,'台 21 線','水社・中山路']]},
 {name:'蘇花公路・清水斷崖',en:'QINGSHUI CLIFF',region:'花蓮',road:'台 9 線 · 崇德往和仁',end:'和仁',slug:'Suhua-Qingshui',
  stops:[[0,'崇德'],[2475,'崇德隧道北口'],[4165,'清水斷崖'],[4730,'小清水橋'],[6850,'大清水'],[10385,'和仁']],
  names:[[0,'台 9 線','崇德・蘇花公路'],[2132,'台 9 線','清水斷崖'],[4650,'台 9 線','小清水'],[6190,'台 9 線','大清水'],[10369,'台 9 線','和仁・蘇花公路']]},
 {name:'台北 101',en:'TAIPEI 101',region:'台北',road:'信義路 · 仁愛路',end:'仁愛路三段',slug:'Taipei-101',
  stops:[[0,'信義路'],[435,'大安森林公園'],[1390,'大安站'],[2170,'信義安和'],[2960,'世貿'],[3460,'台北 101'],[4090,'市府路'],[5660,'仁愛圓環']],
  names:[[0,'大安','信義路二段'],[282,'大安','信義路三段'],[1379,'大安','信義路四段'],[3004,'信義','信義路五段'],[3450,'台北 101','信義路五段'],[3589,'台北 101','松智路'],[3924,'信義','松壽路'],[4114,'信義','市府路'],[4295,'台北','仁愛路四段'],[5749,'大安','仁愛敦南圓環'],[5847,'大安','仁愛路四段'],[6320,'大安','仁愛路三段']]},
 {name:'九份・金瓜石',en:'JIUFEN – JINGUASHI',region:'新北',road:'市道 102 · 金水公路',end:'水湳洞東側海岸',slug:'Jiufen-Jinguashi',
  stops:[[0,'瑞芳'],[1250,'瑞柑陸橋'],[4340,'九份山城'],[4920,'老街入口'],[6880,'金瓜石'],[8020,'金水公路'],[8780,'連續髮夾彎'],[9520,'黃金瀑布'],[10210,'水湳洞']],
  names:[[0,'市道 102','瑞芳・逢甲路'],[307,'市道 102','明燈路二段'],[612,'市道 102','明燈路一段'],[2939,'市道 102','瑞金公路'],[3591,'市道 102','汽車路'],[4310,'九份','汽車路'],[4900,'九份','老街入口一帶'],[5431,'北 34','瑞金公路'],[5705,'北 34','金光路'],[6840,'金瓜石','金光路'],[7155,'北 34','五號路'],[8081,'北 34','金水公路'],[9480,'水湳洞','長仁路'],[9580,'水湳洞','黃金瀑布一帶'],[10078,'北 34','洞頂路'],[10495,'台 2 線','陰陽海・濱海公路']]},
 {name:'北海岸・野柳',en:'NORTH COAST – YEHLIU',region:'新北',road:'萬里 · 野柳 · 金山',end:'中角灣',slug:'Wanli-Yehliu',
  stops:[[0,'萬里'],[1680,'萬里海灘'],[2710,'翡翠灣'],[3740,'龜吼漁港'],[4360,'東澳海岸'],[5320,'野柳漁港'],[6230,'野柳隧道'],[11800,'金山市區'],[14400,'中角灣']],
  names:[[0,'台 2 線','萬里・基金公路'],[3323,'萬里','玉田路'],[3764,'龜吼漁港','漁澳路'],[4173,'萬里','東澳路'],[5310,'野柳','漁港一帶'],[5518,'野柳','港東路'],[6265,'野柳','港西路'],[7830,'台 2 線','基金公路'],[10015,'台 2 線','萬里加投'],[10587,'台 2 線','加投路'],[11730,'金山','中山路'],[13111,'金山','清水一帶'],[13649,'台 2 線','清水路'],[14426,'台 2 線','中角灣・海興路']]}

]
const decode=(s,T=Int16Array)=>new T(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
const {min,max,hypot,floor,abs,sqrt}=Math
export function getTrip(mode){
 const t=trips[mode-5]
 if(!t||t.coords)return t
 const raw=corridors[mode-5]
 Object.assign(t,{mode,crossings:raw.crossings||[],landmarks:raw.landmarks||[],length:raw.length,features:raw.features,track:raw.track,points:raw.points,origin:raw.origin,w:raw.w,h:raw.h,coords:decode(raw.center,Int32Array),blocks:decode(raw.buildings),dem:decode(raw.grid)})
 t.n=t.coords.length/3-1;t.step=t.length/t.n
 t.tunnels=t.features.filter(f=>f[2]==='tunnel')
 const n=Math.ceil(t.length/3)
 const v=t.speed=new Float32Array(n+1)
 for(let j=0;j<=n;j++){
   let r=alignment(3*j,t)
   v[j]=min(mode===7?22:mode===8?16:mode===9?17:mode===10?19:21,sqrt(3.9/max(.001,abs(r.curv))))
 }
 t.reverse=v.slice()
 for(let j=n-1;j>=0;j--)v[j]=min(v[j],sqrt(v[j+1]**2+17))
 for(let j=1;j<=n;j++)t.reverse[j]=min(t.reverse[j],sqrt(t.reverse[j-1]**2+17))
 return t
}
export function tunnelDistance(t,q){
 let d=Infinity
 for(const [l,h] of t.tunnels)d=min(d,max(l-q,q-h,0))
 return d
}
export function section(t,q){
 let line=t.names[0]
 for(let a of t.names){if(a[0]>q)break;line=a}
 let f=t.features.find(([s,e])=>q>=s&&q<e)
 return [line[1],f?.[3]||line[2],f]
}
// Projected cubic centreline, extended tangentially for camera and traffic at either end.
export function alignment(q,t){
 if(t.mode===6&&(q<0||q>t.length))return {...alignment(((q%t.length)+t.length)%t.length,t),q}
 let {n,step,coords:a}=t
 let s=q/step,i=max(0,min(n-1,floor(s))),u=max(0,min(1,s-i)),extra=s-i-u
 function axis(k){
   let b=a[3*i+k],c=a[3*i+k+3],l=i?a[3*i+k-3]:2*b-c,h=i<n-1?a[3*i+k+6]:2*c-b
   let c1=.5*(c-l),c2=l-2.5*b+2*c-.5*h,c3=.5*(h-l)+1.5*(b-c)
   let d=c1+u*(2*c2+u*3*c3)
   return [((b+u*(c1+u*(c2+u*c3)))+d*extra)*.01,d*.01/step,extra?0:(2*c2+6*u*c3)*.01/(step*step)]
 }
 const [x,dx,ddx]=axis(0),[z,dz,ddz]=axis(1),[y,dy]=axis(2)
 const len=hypot(dx,dz),curv=max(-.13,min(.13,(dz*ddx-dx*ddz)/(len*len*len)))
 return {q,x,y,z,dx,dz,dy,scale:hypot(len,dy),rx:dz/len,rz:-dx/len,curv,bank:0,grade:dy/len}
}
export function gpx(t){
 const track=t.track.map(([lon,lat])=>'<trkpt lat="'+lat+'" lon="'+lon+'"/>').join('\n')
 return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Driftway" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>'+t.name+'</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/1-0/</license></copyright></metadata><trk><name>'+t.name+'</name><trkseg>\n'+track+'\n</trkseg></trk></gpx>'
}
