import {atlas,localMap} from './atlas.js'
import {section} from './routes-tw.js'
import {RIGHT,FLIGHT,RECHARGE} from './fleet.js'
import {road,place,cos,sin,PI,clamp,routes,hash,abs} from './road.js'
import {themes} from './land.js'
export const $=id=>document.getElementById(id);
const glyph={
 jet:'<path d="M9 13V8c0-2 1.2-4.3 3-6 1.8 1.7 3 4 3 6v5zM9 9l-4 4v3l4-2m6-5 4 4v3l-4-2M12 16v6M8.5 17.5v2m7-2v2"/><circle cx="12" cy="8" r=".8"/>',
 train:'<rect x="5" y="2" width="14" height="16" rx="3"/><path d="M5 11h14M12 2v9M8 18l-3 4m11-4 3 4M7 21h10M9 14.5h.1m5.9 0h.1"/>',
 mountain:'<path d="m2 19 7-13 4 7 3-5 6 11zM6.6 10.5 9 12l2.2-1.7M15 16l-2-3"/><circle cx="16.5" cy="4.5" r="1.5"/>',
 camera:'<path d="M3.5 7h3l2-3h7l2 3h3A1.5 1.5 0 0 1 22 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18.5v-10A1.5 1.5 0 0 1 3.5 7Z"/><circle cx="12" cy="13" r="4"/>',
 duo:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1c0-6.6 13-6.6 13 0v1M16.5 5a3.4 3.4 0 0 1 0 6.4M18 14c2.7.6 3.5 2.4 3.5 5.3"/>',
 choose:'<path d="m6 9 6 6 6-6"/>',pause:'<path stroke-width="3.3" d="M8 5v14m8-14v14"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',check:'<path d="M5 12.5 10 17 20 6"/>',
 road:'<path d="M3 21 8 3m8 0 5 18M12 4v2m0 4v3m0 4v4"/>',
 gauge:'<path d="M4 19a10 10 0 1 1 16 0zM12 15l5-6M5.6 12h1M12 6v1M17.5 13H19"/><circle cx="12" cy="15" r="1.25"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zM17 10l5 5m0-5-5 5"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 6q6 6 0 12"/>',
 left:'<path stroke-width="2.7" d="m15 5-7 7 7 7"/>',right:'<path stroke-width="2.7" d="m9 5 7 7-7 7"/>',
 gas:'<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M10 6v12m4-12v12"/>',
 brake:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9v6m4-6v6m4-6v6m4-6v6"/>',
 chip:'<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3"/><rect x="9" y="9" width="6" height="6" rx="1"/>'
}
export const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+glyph[name]+'</svg>';
export function setGlyph(){document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))}
const dialPoint=(t,r=96)=>[108+cos((142+t*256)*PI/180)*r,108+sin((142+t*256)*PI/180)*r].join(',');
let panels=[];
export function initHud(sim){
 $('hud').innerHTML='';panels=[];
 for(let p of sim.players){
   let f=$('display').content.firstElementChild.cloneNode(true);
   $('hud').append(f);
   let el=n=>f.querySelector('.'+n),bar=el('bar');
   const path='M'+dialPoint(0)+'A96 96 0 1 1 '+dialPoint(1);
   el('outline').setAttribute('d',path);bar.setAttribute('d',path);bar.setAttribute('pathLength',1);
   let ticks='';
   for(let i=0;i<=50;i++)ticks+='<path d="M'+dialPoint(i/50,87)+'L'+dialPoint(i/50,i%5===0?76:82)+'" stroke="#fff" stroke-opacity="'+(i%5===0?1:.65)+'" stroke-width="'+(i%5===0?2.5:1.3)+'"/>';
   el('ticks').innerHTML=ticks;
   el('cruise').onclick=()=>{p.cruise=!p.cruise;p.lane=RIGHT};
   let jet=el('jet'),key=p.id?'G':'F';
   jet.querySelector('kbd').textContent=key;
   jet.title='噴射升空 '+FLIGHT+' 秒，落地冷卻 '+RECHARGE+' 秒 ('+key+')';
   jet.setAttribute('aria-keyshortcuts',key);
   jet.onclick=()=>sim.launch(p);
   let position=el('position'),finish=el('finish')
   position.hidden=!sim.trip
   position.onclick=el('compass').onclick=el('choose').onclick=()=>$('route').click()
   el('again').onclick=()=>sim.restart?.()
   panels.push({position,finish,jet,key,label:jet.querySelector('strong'),fuel:el('fuel'),map:f.querySelector('canvas').getContext('2d'),bar,num:el('number'),flag:el('flag'),pilot:el('cruise'),dist:f.querySelector('.odo span'),hit:el('impact'),notice:el('notice')})
 }
 $('duo').setAttribute('aria-pressed',sim.two);
 document.body.classList.toggle('two',sim.two);
 $('copyright').hidden=!sim.trip
 $('place').textContent=routes[sim.mode][0];setGlyph()
}
function mini(g,sim,p){
 g.clearRect(0,0,324,324);g.save();g.translate(162,162);
 const o=road(p.q,sim.mode),pos=place(o,p.x);
 const point=(r,u)=>{let [x,,z]=place(r,u),X=x-pos[0],Z=z-pos[2];return [(X*o.rx+Z*o.rz)*1.57,46-(Z*o.rx-X*o.rz)*1.57]};
 if(sim.trip)localMap(g,sim.trip,o,pos)
 g.strokeStyle='#f3faff1b';g.lineWidth=1.3;
 for(let i=-4;i<=4;i++){
    g.beginPath();g.moveTo(-162,42*i+(p.q*1.57)%42);g.lineTo(162,42*i+(p.q*1.57)%42);g.moveTo(i*42,-162);g.lineTo(i*42,162);g.stroke()
 }
 g.beginPath();for(let q=-126;q<=245;q+=3)if(!sim.trip||p.q+q>=0&&p.q+q<=sim.trip.length)g.lineTo(...point(road(p.q+q,sim.mode),0));
 g.strokeStyle='#070e1999';g.lineWidth=25;g.stroke();g.lineWidth=15;g.strokeStyle='#f4f4ec';g.stroke();
 for(let c of sim.crossings.values()){
   if(abs(c.q-p.q)>150)continue;
   let r=road(c.q,sim.mode);
   g.beginPath();g.moveTo(...point(r,-82));g.lineTo(...point(r,82));
   g.lineWidth=6;g.strokeStyle=c.red?'#ff6747':'#94d8cb';g.stroke()
 }
 for(let a of sim.all){
    if(a===p||abs(a.q-p.q)>166)continue;
    let [x,y]=point(road(a.q,sim.mode),a.x);g.beginPath();g.arc(x,y,a.player?9:6,0,PI*2);g.fillStyle=a.player?'#2ad5ed':a.dir<0?'#ff9959':'#677184';g.fill();g.lineWidth=2;g.strokeStyle='#192736';g.stroke()
 }
 for(let j=0;j<60;j++){
    g.save();g.rotate(j*PI/30);g.beginPath();g.moveTo(0,-154);g.lineTo(0,j%5?-150:-145);g.lineWidth=2;g.strokeStyle='#ffffff77';g.stroke();g.restore()
 }
 g.rotate(-Math.atan2(o.dx,o.dz??1));g.fillStyle='white';g.font='bold 24px Arial';g.textAlign='center';g.shadowColor='#0e1921';g.shadowBlur=8;g.fillText('N',0,-117);
 g.rotate(Math.atan2(o.dx,o.dz??1));g.translate(0,46);g.rotate(p.yaw);g.beginPath();g.moveTo(0,-26);g.lineTo(19,20);g.lineTo(0,12);g.lineTo(-19,20);g.closePath();g.lineJoin='round';g.fillStyle=p.id?'#41dafa':'#ff7b32';g.fill();g.strokeStyle='#fff';g.lineWidth=3;g.stroke();g.restore()
}
let lastDraw=-1;
export function hud(sim,now,force=false){
 let update=force||now-lastDraw>50;if(update)lastDraw=now;
 for(let p of sim.players){
   let ui=panels[p.id],v=Math.round(3.6*p.v);
   ui.hit.style.opacity=p.hit*.86;
   if(!update)continue;
   let flying=p.flight>0,waiting=p.lockout>0,jet=p.kind==='tesla';
   if(sim.trip){
     let t=sim.trip,r=road(p.q,sim.mode),[sign,loc,f]=section(t,p.q)
     let remain=f&&f[2]==='tunnel'?'出口 '+Math.ceil(f[1]-p.q)+' m':'約 '+Math.round(r.y)+' m'
     const s=ui.position
     s.children[0].textContent=sign+'　'+loc
     s.children[1].textContent=(Math.max(0,p.q)/1000).toFixed(1)+' / '+(t.length/1000).toFixed(1)+' km　·　'+remain
     s.children[2].style.transform='scaleX('+clamp(p.q/t.length)+')'
     ui.finish.hidden=!p.finished
     if(p.finished){
       ui.finish.firstElementChild.textContent='抵達'+t.end
       ui.finish.children[1].textContent='行駛 '+(p.travel/1000).toFixed(2)+' km　·　碰撞 '+p.contacts+' 次'
       ui.finish.querySelector('div').hidden=sim.two&&!sim.players.every(a=>a.finished)
     }
   }
   ui.jet.hidden=!jet||p.finished===true;
   if(jet){
     let state=flying?'flying':waiting?'charging':p.crash?'down':'ready';
     ui.jet.dataset.state=state;
     ui.jet.disabled=state!=='ready';
     ui.label.textContent=flying?'飛行 '+p.flight.toFixed(1)+'s':waiting?'冷卻 '+Math.ceil(p.lockout)+'s':'噴射';
     ui.fuel.style.transform='scaleX('+clamp(flying?p.flight/FLIGHT:1-p.lockout/RECHARGE)+')';
     ui.jet.setAttribute('aria-label',state==='ready'?'噴射升空':ui.label.textContent)
   }
   let message='',tone='';
   ui.pilot.disabled=!!(p.finished||p.crash);
   if(p.crash)message=p.event==='train'?'撞上列車':'車身翻滾中';
   else if(flying){message='離地 '+p.lift.toFixed(1)+' m'+(p.flight<1?'　自動降落中':'');tone='flight'}
   else if(p.flash>0)message=p.event==='rail'?'擦撞護欄':'車輛碰撞';
   else if(p.alert?.red&&p.alert.metres<140){
     const gap=p.alert.metres,when=gap/Math.max(21,p.v);
     if(jet&&!waiting&&((when>1.17&&when<1.93&&p.v>12)||(p.v<1&&gap>=11&&gap<22))){message='列車接近 · 現在可噴射';tone='flight'}
     else message='平交道 '+gap+' m · '+(p.cruise?p.v<.5?'等候列車':'自動減速':'請減速')
   }
   ui.notice.textContent=message;ui.notice.dataset.tone=tone;
   ui.notice.style.opacity=message?1:0;
   ui.num.textContent=v;ui.bar.style.strokeDasharray=clamp(v/205)+' 1';
   ui.dist.textContent=(p.travel/1000).toFixed(2);ui.pilot.setAttribute('aria-pressed',p.cruise);
   if(sim.two)ui.flag.textContent='P'+(p.id+1)+'　'+(p.id?'W A S D':'方向鍵');
   mini(ui.map,sim,p)
 }
}
export function sceneList(sim,select){
 atlas(sim,select,list=>{
 const mode=sim.mode
 routes.slice(0,5).forEach(([label,en],id)=>{
   const b=document.createElement('button');
   b.innerHTML='<canvas width="288" height="162"></canvas><b>'+label+'<small>'+en+'</small></b>'+(mode===id?'<i>'+icon('check')+'</i>':'');
   b.onclick=()=>select(id);b.classList.toggle('active',mode===id);
   let g=b.firstElementChild.getContext('2d'),t=themes[id],co=a=>'rgb('+a.map(x=>Math.round(x*255)).join()+')';
   let sky=g.createLinearGradient(0,0,0,111);sky.addColorStop(0,co(t.sky));sky.addColorStop(1,co(t.horizon));g.fillStyle=sky;g.fillRect(0,0,288,162);
   g.fillStyle='#fff6d5';g.beginPath();g.arc(73,55,17,0,7);g.fill();
   for(let j=0;j<3;j++){
     g.beginPath();g.moveTo(0,160);
     for(let k=0;k<=32;k++)g.lineTo(k*9,68+j*20+sin(k*.42+id+j)*14+hash(428*k+j)*12);
     g.lineTo(288,162);g.fillStyle=co([t.mist,t.stone,t.sea?t.water:t.green][j]);g.fill()
   }
   g.fillStyle=co(t.pine);
   for(let k=0;k<25;k++){let x=156+hash(535*k)*141,y=150+hash(k+74)*18,r=16+hash(k+13)*53;g.beginPath();g.moveTo(x-r*.22,y);g.lineTo(x,y-r);g.lineTo(x+r*.22,y);g.fill()}
   g.beginPath();g.moveTo(40,166);g.bezierCurveTo(198,121,53,136,120,108);g.bezierCurveTo(62,132,232,126,176,166);g.fillStyle=co(t.roadColor);g.fill();
   list.append(b)
 })
 })
}
