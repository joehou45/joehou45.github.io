'use strict'
// All lengths in km, vectors and body axes in the orbit engine's inertial frame.
const vec=p=>[p.x,p.y,p.z], xyz=([x,y,z])=>({x,y,z}),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),
 cross3=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],add3=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]),
 scale3=(a,k)=>a.map(x=>x*k),unit=a=>scale3(a,1/(hypot(...a)||1)),basis=[[1,0,0],[0,1,0],[0,0,1]],
 sunlight=t=>{let q=sun(t),l=q.lon*D+gmst(t),b=q.lat*D;return [cos(l)*cos(b),sin(l)*cos(b),sin(b)]},
 ground=(g,t)=>vec(satellite.ecfToEci(satellite.geodeticToEcf(sitePos(g)),gmst(t)))
function qmul([w,...u],[s,...v]){return [w*s-dot(u,v),...add3(add3(scale3(v,w),u,s),cross3(u,v))]}
function qrot(q,v){return qmul(qmul(q,[0,...v]),[q[0],...scale3(q.slice(1),-1)]).slice(1)}
function frameQ([x,y,z]){
 let a=[1+x[0]+y[1]+z[2],1+x[0]-y[1]-z[2],1-x[0]+y[1]-z[2],1-x[0]-y[1]+z[2]]
 let b=y[2]-z[1],c=z[0]-x[2],d=x[1]-y[0],e=x[1]+y[0],f=x[2]+z[0],g=y[2]+z[1]
 return unit([[a[0],b,c,d],[b,a[1],e,f],[c,e,a[2],g],[d,f,g,a[3]]][a.indexOf(Math.max(...a))])
}
function attitude(s,g,t,p,start){
 let st=inertial(s,t),r=vec(st.position),v=unit(vec(st.velocity)),sun=sunlight(t),earth=scale3(unit(r),-1)
 let z=p.mode===1?sun:p.mode===2?unit(add3(ground(g,t),r,-1)):earth
 let y=unit(cross3(z,Math.abs(dot(z,v))>.9999?basis[Math.abs(z[0])<.9?0:1]:v))
 let q=frameQ([cross3(y,z),y,z]),a=p.mode===3?(t-start)*p.spin/1000:0
 ;[p.yaw+a,p.pitch+.57*a,p.roll+.27*a].forEach((d,j)=>{q=qmul(q,[cos(d*D/2),...scale3(basis[2-j],sin(d*D/2))])})
 return {q,axes:basis.map(u=>qrot(q,u)),sun,earth,v,r,t}
}
const labDefs={},labTitles=[],labs={},labActive=typeof actions!=='undefined'
function registerLab(n,name,defs,run){labDefs[n]=defs;labTitles.push([n,name]);labs[n]=run}
function labCfg(n,m=mission){
 let raw=m.lab?.[n]||{}
 return Object.fromEntries(Object.entries(labDefs[n]).map(([k,[label,d,a,b]])=>{
  let x=raw[k];return [k,Number.isFinite(x)&&(Array.isArray(a)?Number.isInteger(x)&&x>=0&&x<a.length:x>=a&&x<=b)?x:d]
 }))
}
let labStop=()=>{},labId=3
function title28(n,p,m){
 if(n===33)return 'CubeSat 16 週課程'
 if(n===29)return '需求驅動設計'
 if(n===30&&!p.source)return '太陽同步軌道'
 if(!p.profile&&([9,12,16,31,32].includes(n)||n===11&&p.study===2))return 'FIREYE'
 if(n===11&&p.study===1&&p.warm)return 'B6 · 1U'
 if(!p.profile&&[10,11,13].includes(n))return '課程預設'
 return m.sats[m.si].name
}
function labPage(n){
 labStop();labStop=()=>{};labId=n
 let p=labCfg(n),fields=Object.entries(labDefs[n]).map(([k,[l,d,a,b]])=>Array.isArray(a)?'<label>'+l+select(k,a.map((x,i)=>[i,x]),p[k])+'</label>':field(k,l,p[k],'number',a,b)).join('')
 show('任務工程 · <span id="title28">'+esc(title28(n,p,mission))+'</span>','<div class="labNav">'+labTitles.map(([i,x])=>btn('lab','V'+i+' '+x,'',n===i?'chosen':'',i)).join('')+'</div><p class="sub">'+esc(site().name)+'　'+stamp(mission.time)+' UTC　·　參數套用後可隨任務儲存</p><div class="labGrid"><form id="labForm"><div class="fields">'+fields+'</div><button class="primary" type="submit">套用並執行</button></form><div id="labResult"></div></div>',true,()=>go())
 modal.classList.add('engineering')
 if(n===33){
  $('labForm').querySelector('button.primary').textContent='預覽與核對答案'
  $('week').onchange=()=>go()
 }
 if(typeof active33!=='undefined'&&active33?.mission===mission&&active33.panel===n){
  let guide=document.createElement('section')
  guide.innerHTML=intro33(active33)
  $('labForm').parentElement.before(guide)
 }
 if(n===16){
  let box=document.createElement('div')
  box.innerHTML='<label>本機 .wasm（留空使用示範）<input type="file" accept=".wasm" id="fw26"></label><p>tick(soc, fill, allow) → i32 · 僅載入可信韌體。切換面板即清除。</p><a href="fw.c" download>下載 C 範例</a>'
  $('labForm').prepend(box)
 }
 function go(){
  let root=$('labResult')
  labStop();labStop=()=>{};$('err').textContent=''
  if(!mission.lab||typeof mission.lab!=='object'||Array.isArray(mission.lab))mission.lab={}
  mission.lab[n]=Object.fromEntries([...new FormData($('labForm'))].map(([k,v])=>[k,+v]))
  root.innerHTML='計算中…'
  let title=title28(n,labCfg(n),mission)
  $('title28').textContent=title
  let subtitle=modal.querySelector('.sub')
  if(subtitle)subtitle.textContent=title==='FIREYE'&&!mission.lab[n].profile?'FIREYE · 七天課程情境':site().name+' · '+stamp(mission.time)+' UTC'
  let active=true,clean=()=>{}
  labStop=()=>{active=false;clean()}
  Promise.resolve().then(()=>active&&labs[n](root,labCfg(n),fn=>clean=fn,()=>active)).catch(e=>{if(active)root.textContent=e.message})
 }
 go()
}
if(labActive){
 actions.lab=k=>labPage(+k||labId)
 modal.addEventListener('close',()=>labStop())
}
const labCanvas=(id,w=640,h=300)=>'<canvas id="'+id+'" width="'+w+'" height="'+h+'"></canvas>'
function labLine(c,arr,colors=palette){
 let w=c.width,h=c.height,g=c.getContext('2d')
 g.clearRect(0,0,w,h)
 let min=Infinity,max=-Infinity
 for(let row of arr)for(let x of row){min=Math.min(min,x);max=Math.max(max,x)}
 if(min===max)max++
 g.font='14px monospace'
 for(let j=0;j<=4;j++){let y=14+j*(h-30)/4;g.fillStyle='#344158';g.fillRect(68,y,w-80,1);g.fillStyle='#aabece';g.fillText(fixed(max-j*(max-min)/4,1),2,y+5)}
 arr.forEach((row,j)=>{g.beginPath();g.strokeStyle=colors[j];g.lineWidth=2;row.forEach((x,i)=>g.lineTo(68+i*(w-80)/Math.max(1,row.length-1),14+(max-x)*(h-30)/(max-min)));g.stroke()})
}
function cameraEarth(c,a,sx,sy){
 let w=c.width,h=c.height,g=c.getContext('2d'),im=g.createImageData(w,h),[u,v,z]=a.axes,r=a.r,k=dot(r,r)-R*R,l=gmst(a.t)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let d=add3(add3(z,u,(2*i/w-1)*sx),v,(1-2*j/h)*sy),b=-dot(d,r),f=dot(d,d),disc=b*b-k*f
  if(b<=0||disc<0)continue
  let pt=add3(r,d,(b-sqrt(disc))/f),x=Math.floor((wrap((atan2(pt[1],pt[0])-l)/D)+180)*2048/360),y=clamp(Math.floor((90-asin(clamp(pt[2]/R,-1,1))/D)*1024/180),0,1023)
  let off=4*(j*w+i),light=clamp(dot(pt,a.sun)/R*4+.25,.12,1)
  for(let m=0;m<3;m++)im.data[off+m]=(texture?.[0][4*(y*2048+x)+m]??[40,90,140][m])*light
  im.data[off+3]=255
 }
 g.putImageData(im,0,0);g.strokeStyle='#63f2c5';g.strokeRect(w/2-6,h/2-6,12,12)
}
// Static triangle primitives. Never fetch external URLs.
function readMesh(buffer){
 let view=new DataView(buffer),json,bins=[],decode=b=>JSON.parse(new TextDecoder().decode(b))
 if(view.getUint32(0,true)===0x46546c67){
  let len=view.getUint32(12,true);json=decode(new Uint8Array(buffer,20,len));bins=[buffer.slice(28+len)]
 }else{json=decode(buffer);bins=json.buffers.map(b=>{if(!/^data:.*;base64,/.test(b.uri))throw Error('請內嵌 glTF buffer');return Uint8Array.from(atob(b.uri.split(',')[1]),x=>x.charCodeAt(0)).buffer})}
 function accessor(i,size){
  let a=json.accessors[i],v=json.bufferViews[a.bufferView],d=new DataView(bins[v.buffer]),[fn,bytes]=({5121:['getUint8',1],5123:['getUint16',2],5125:['getUint32',4],5126:['getFloat32',4]})[a.componentType]
  if(a.count>120000||a.sparse)throw Error('請簡化網格')
  return Array.from({length:a.count},(_,j)=>Array.from({length:size},(_,k)=>d[fn]((v.byteOffset||0)+(a.byteOffset||0)+j*(v.byteStride||size*bytes)+k*bytes,true)))
 }
 let tri=[],lo=[Infinity,Infinity,Infinity],hi=scale3(lo,-1)
 for(let mesh of json.meshes)for(let p of mesh.primitives){
  if((p.mode??4)!==4)continue
  let pos=accessor(p.attributes.POSITION,3),idx=p.indices==null?pos.map((_,i)=>i):accessor(p.indices,1).flat()
  for(let i=0;i<idx.length;i+=3){
   if(tri.length>=20000)throw Error('最多 20,000 個三角形')
   tri.push(idx.slice(i,i+3).map(j=>{pos[j].forEach((x,k)=>{lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)});return pos[j]}))
  }
 }
 let extent=Math.max(...add3(hi,lo,-1)),mid=scale3(add3(hi,lo),.5)
 if(!(extent>0&&isFinite(extent)))throw Error('無有效網格')
 return tri.map(t=>t.map(x=>scale3(add3(x,mid,-1),2/extent)))
}
const modelSizes=[[1,1,1],[1,1,2],[1,1,3],[2,1,3]]
function drawBus(c,a,p,mesh){
 let g=c.getContext('2d'),pers=unit([1,-2,1]),u=unit(cross3(basis[2],pers)),v=cross3(pers,u)
 g.clearRect(0,0,c.width,c.height)
 let project=x=>[320+dot(x,u)*110,180-dot(x,v)*110,dot(x,pers)]
 let size=modelSizes[p.bus],faces=[]
 function face(points,color,stroke){
  let poly=points.map(x=>project(qrot(a.q,x)));faces.push({poly,color,stroke,z:poly.reduce((b,x)=>b+x[2],0)/poly.length})
 }
 if(mesh)for(let t of mesh)face(t,'#365478','#6d94b1')
 else for(let j=0;j<3;j++)for(let sign of [-1,1]){
  let k=(j+1)%3,l=(j+2)%3
  function rect(x,y,w,h,fill,line){
   face([[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([b,d])=>{let z=[0,0,0];z[j]=sign*size[j]/2;z[k]=b-size[k]/2;z[l]=d-size[l]/2;return scale3(z,1.53/size[2])}),fill,line)
  }
  if(dot(a.axes[j],pers)*sign<=0)continue
  rect(0,0,size[k],size[l],'#b89154','#ffe2a1')
  rect(.03,.03,size[k]-.06,size[l]-.06,'#162e48','#d7ba7f')
  for(let x=0;x<2*size[k];x++)for(let y=0;y<3*size[l];y++){
   let b=x/2+.052,d=y/3+.045
   rect(b,d,.396,.242,['#193a72','#22529a','#142e60'][j],'#6992c8')
   for(let line=1;line<=3;line++)rect(b+line*.099,d,.003,.242,'#7da5cd','#50769d')
  }
 }
 // Visible faces of a convex box cannot occlude one another. Keep decals above their substrate.
 if(mesh)faces.sort((a,b)=>a.z-b.z)
 g.lineWidth=.7
 for(let {poly,color,stroke} of faces){
  g.beginPath();poly.forEach(([x,y])=>g.lineTo(x,y));g.closePath();g.fillStyle=color;g.fill();g.strokeStyle=stroke;g.stroke()
 }
 g.font='bold 15px sans-serif'
 let directions=[a.sun,a.earth,a.v,a.axes[2]],labels=['太陽','地心','速度','+Z'],colors=['#ffd264','#65b5ff','#52ebbd','#f49cac']
 let groups=[]
 directions.forEach((d,i)=>{
  let entry=groups.find(e=>dot(e.d,d)>.99999)
  if(entry)entry.label+=' / '+labels[i]
  else groups.push({d,label:labels[i],color:colors[i]})
 })
 let placed=[]
 for(let {d,label,color} of groups){
  let [x,y]=project(scale3(d,1.46)),angle=atan2(y-180,x-320)
  g.beginPath();g.moveTo(320,180);g.lineTo(x,y)
  for(let s of [-.45,.45]){g.moveTo(x,y);g.lineTo(x-10*cos(angle+s),y-10*sin(angle+s))}
  g.strokeStyle='#061126';g.lineWidth=4;g.stroke();g.strokeStyle=color;g.lineWidth=2;g.stroke()
  let w=g.measureText(label).width+16,l=x>320?x+6:x-w-6,h=clamp(y-13,3,330)
  while(placed.some(([px,py,pw])=>l<px+pw&&l+w>px&&Math.abs(py-h)<27))h=h>300?3:h+27
  placed.push([l,h,w]);g.fillStyle='#071220ed';g.fillRect(l,h,w,26);g.fillStyle=color;g.fillText(label,l+8,h+18)
 }
}
registerLab(3,'姿態',{bus:['機體',0,['1U','2U','3U','6U']],mode:['+Z 指向',0,['對地','追日','地面站','翻滾']],roll:['Roll °',0,-360,360],pitch:['Pitch °',0,-360,360],yaw:['Yaw °',0,-360,360],spin:['翻滾 °/s',3,-90,90]},(root,p,stop)=>{
 root.innerHTML='<div class="labBar"><button id="anim">播放 10×</button><button id="pov">機載視角</button><b id="at"></b></div>'+labCanvas('busView',640,360)+'<p id="quat"></p><label>載入 GLB / glTF（內嵌、已烘焙三角網格，限本次預覽）<input type="file" id="mesh" accept=".gltf,.glb"></label><p>暫停時拖曳機體可調整 Roll / Pitch。視角沿 +Z，綠框為中心。地面站在地平線下時仍顯示幾何指向。</p>'
 let t=mission.time,c=$('busView'),timer,fp=false,mesh=null
 function draw(){
  let a=attitude(sat(),site(),t,p,mission.start)
  if(fp)cameraEarth(c,a,1.4,.7875);else drawBus(c,a,p,mesh)
  $('at').textContent=clock(t)+' UTC';$('quat').textContent='q (w,x,y,z)   '+a.q.map(x=>fixed(x,4)).join('   ')
 }
 $('anim').onclick=e=>{if(timer){clearInterval(timer);timer=null}else timer=setInterval(()=>{t+=1000;try{draw()}catch(e){clearInterval(timer);error(e.message)}},100);e.target.textContent=timer?'暫停':'播放 10×'}
 stop(()=>clearInterval(timer))
 $('pov').onclick=e=>{fp=!fp;e.target.textContent=fp?'外部視角':'機載視角';draw()}
 $('mesh').onchange=async e=>{try{let f=e.target.files[0];if(!f)return;if(f.size>12e6)throw Error('上限 12 MB');mesh=readMesh(await f.arrayBuffer());if(c.isConnected)draw()}catch(e){error(e.message)}}
 let last;c.style.touchAction='none';c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);last=e}
 c.onpointermove=e=>{if(timer||!last||!c.hasPointerCapture(e.pointerId))return
  p.roll=+fixed(wrap(p.roll+e.clientX-last.clientX),1);p.pitch=+fixed(wrap(p.pitch+e.clientY-last.clientY),1);last=e
  for(let k of ['roll','pitch'])$('labForm').elements[k].value=p[k]
  mission.lab[3]={...p};draw()}
 draw()
})
