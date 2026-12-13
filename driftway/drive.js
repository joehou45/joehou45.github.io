import {Drive} from './sim.js'
import {getTrip} from './routes-tw.js'
import {FLIGHT,RECHARGE} from './fleet.js'
import {Landscape,camera} from './view.js'
import {GLRenderer} from './gpu.js'
import {Software} from './software.js'
import {clamp,abs,min,max,routes} from './road.js'
import {$,icon,initHud,hud,sceneList} from './hud.js'

const sim=new Drive(8),keys=new Set(),sheet=$('sheet'),small=matchMedia('(max-width:740px),(pointer:coarse)');
let canvas=$('world'),renderer,world,engine,paused=false,cam=0,orbit=0,zoom=1,drag=null,dirty=true,scale=1;
let t0=performance.now(),acc=0,elapsed=0,frames=0;
let toastTimer;
const toast=(msg)=>{$('toast').textContent=msg;$('toast').style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.opacity=0,1450)};
function graphics(){
 const opts={alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'high-performance'};
 let gl=canvas.getContext('webgl2',opts),name='WebGL 2';
 if(!gl){gl=canvas.getContext('webgl',opts);name='WebGL'}
 if(gl)try{
   renderer=new GLRenderer(gl,small.matches);
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();paused=true;toast('正在恢復 3D 畫面')});
   canvas.addEventListener('webglcontextrestored',()=>location.reload())
 }catch(e){
   console.error(e);
   const old=canvas;canvas=canvas.cloneNode(false);old.replaceWith(canvas)
 }
 if(!renderer){
   renderer=new Software(canvas.getContext('2d',{alpha:false}));name='軟體 3D · WebGL 無法啟用'
 }
 $('renderer').textContent=name;
 world=new Landscape(renderer.lite,m=>renderer.dispose(m))
}
function resize(){
 if(sim.two&&small.matches){sim.setDuo(false);initHud(sim);if(paused)settings()}
 const budget=renderer.lite?(sim.two?490000:660000):small.matches?1280000:2600000;
 let k=min(devicePixelRatio||1,Math.sqrt(budget/(innerWidth*innerHeight)))*scale;
 canvas.width=max(4,Math.round(innerWidth*k*.25)*4);
 canvas.height=max(2,Math.round(innerHeight*k*.5)*2);dirty=true
}
function audioSetup(){
 let ctx=new AudioContext(),master=ctx.createGain();master.gain.value=.0001;master.connect(ctx.destination);
 let motor=ctx.createOscillator(),harmonic=ctx.createOscillator(),vol=ctx.createGain();
 motor.type='triangle';harmonic.type='sine';motor.connect(vol);harmonic.connect(vol);vol.connect(master);
 motor.start();harmonic.start();
 let buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),arr=buf.getChannelData(0);
 for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1;
 let hiss=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),wind=ctx.createGain();
 hiss.buffer=buf;hiss.loop=true;filter.type='lowpass';hiss.connect(filter);filter.connect(wind);wind.connect(master);hiss.start();
 return {ctx,on:false,update(){
   const t=ctx.currentTime,p=sim.players[0],speed=p.v;
   master.gain.setTargetAtTime(this.on&&!paused?.33:0,t,.045);
   let hz=p.kind==='tesla'?73+speed*3.6:43+speed*1.84;
   motor.frequency.setTargetAtTime(hz,t,.13);harmonic.frequency.setTargetAtTime(hz*2.015,t,.12);
   vol.gain.setTargetAtTime((.034+speed*.0018)*(p.kind==='tesla'?.31:1),t,.2);
   wind.gain.setTargetAtTime(.001+speed*.008+p.lift*.046,t,.15);filter.frequency.setTargetAtTime(355+speed*28+p.lift*128,t,.15)
 },jet(){
   const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),osc=ctx.createOscillator(),tone=ctx.createGain(),t=ctx.currentTime;
   src.buffer=buf;src.connect(f);f.connect(g);g.connect(master);
   f.type='lowpass';f.frequency.setValueAtTime(380,t);
   f.frequency.exponentialRampToValueAtTime(2700,t+.29);
   f.frequency.exponentialRampToValueAtTime(120,t+1.46);
   g.gain.setValueAtTime(.01,t);g.gain.exponentialRampToValueAtTime(.75,t+.17);
   g.gain.exponentialRampToValueAtTime(.001,t+1.53);
   osc.connect(tone);tone.connect(master);
   osc.frequency.setValueAtTime(95,t);osc.frequency.exponentialRampToValueAtTime(520,t+.55);
   tone.gain.setValueAtTime(.14,t);tone.gain.exponentialRampToValueAtTime(.001,t+.82);
   osc.start(t);osc.stop(t+.85);src.start(t);src.stop(t+1.54)
 },hit(p,strength){
   let src=ctx.createBufferSource(),gain=ctx.createGain(),f=ctx.createBiquadFilter(),t=ctx.currentTime;
   src.buffer=buf;f.type='lowpass';f.frequency.value=p.event==='rail'?2050:780;src.connect(f);f.connect(gain);gain.connect(master);
   gain.gain.setValueAtTime(clamp(strength*.18,.35,2.6),t);gain.gain.exponentialRampToValueAtTime(.0001,t+.47);
   src.start();src.stop(t+.48)
 }}
}
function sound(){
 try{
   if(!engine)engine=audioSetup();
   engine.ctx.resume();engine.on=!engine.on;engine.update();
   $('audio').firstChild.innerHTML=icon(engine.on?'sound':'mute');
   $('audio').title=(engine.on?'關閉':'開啟')+'音效 (M)';
   $('audio').setAttribute('aria-pressed',engine.on)
 }catch{toast('此瀏覽器不支援音效')}
}
sim.onImpact=(p,s)=>{if(engine?.on)engine.hit(p,s)};
sim.onLaunch=()=>{if(engine?.on)engine.jet()};
const garages=[$('garage'),$('garage2')];
garages[1].innerHTML=garages[0].innerHTML;
function settings(){
 const p=sim.players;
 $('km').textContent=p.map(a=>(a.travel/1000).toFixed(2)).join(' / ')+' km';
 $('hits').textContent=p.map(a=>a.contacts).join(' / ');
 for(let b of $('traffic').children)b.classList.toggle('active',+b.dataset.count===sim.count);
 Array.from($('angles').children).forEach((b,i)=>b.classList.toggle('active',i===cam));
 $('seat').textContent=sim.two?'P1':'座車';$('seat2').hidden=!sim.two;
 for(let a of p)for(let b of garages[a.id].children){
   const active=b.dataset.kind===a.kind;
   b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);
   b.disabled=!!(a.crash||a.flight)
 }
 const route=small.matches?'左側轉向，右側煞車或加速。':sim.two?'P1 用方向鍵，P2 用 WASD。':'WASD 或方向鍵駕駛，C 切換巡航。';
 const key=small.matches?'點「噴射」':sim.two?'P1 按 F、P2 按 G':'按 F 或點「噴射」';
 $('guide').textContent=route+'靠右行駛，左側為對向車道。\nTesla 可噴射升空 '+FLIGHT+' 秒，落地冷卻 '+RECHARGE+' 秒。'+key+'。'+(p.some(a=>a.crash||a.flight)?'\n回到路面後即可換車。':'')+(small.matches?'\n拖曳可環顧四周，手動駕駛會解除巡航。':'\nV 切換視角，R 回正，空白鍵暫停。');
 $('full').textContent=document.fullscreenElement?'離開全螢幕':'全螢幕';
 $('full').hidden=!document.fullscreenEnabled
}
function clearKeys(){keys.clear();document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'));drag=null}
function depart(mode,q=0){
 sim.mode=mode;sim.reset(q);initHud(sim);zoom=1;orbit=0;
 toast(routes[mode][0]);dirty=true
 if(paused)resume()
}
sim.restart=()=>depart(sim.mode,sim.start)
function locationStart(){
 const match=location.hash.match(/^#(daxi|sunmoon|suhua|taipei|jiufen|yehliu)(?:\/(\d{1,5}))?$/)
 if(!match)return
 const id=5+['daxi','sunmoon','suhua','taipei','jiufen','yehliu'].indexOf(match[1])
 const start=Number(match[2]||0)
 sim.mode=id;sim.reset(clamp(start,0,Math.floor(getTrip(id).length-20)))
 zoom=1;orbit=0;dirty=true
 if(paused)resume()
}
addEventListener('hashchange',()=>{locationStart();initHud(sim)})
function openMenu(route=false){
 clearKeys();paused=true;engine?.update();
 $('title').textContent=route?'選擇路線':'行程暫停';
 sheet.classList.toggle('atlas',route);
 $('routes').hidden=!route;$('settings').hidden=route;
 if(route)sceneList(sim,depart);else settings();
 sheet.scrollTop=0;
 if(!sheet.open)sheet.showModal()
}
function resume(){sheet.close();paused=false;dirty=true;t0=performance.now();clearKeys();engine?.update();if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()}
function duo(){
 if(small.matches)return;
 sim.setDuo(!sim.two);clearKeys();initHud(sim);resize();toast(sim.two?'P1 方向鍵 + F　·　P2 WASD + G':'單人駕駛')
}
function toRail(){
 sim.visitRail();initHud(sim);zoom=1;orbit=0;dirty=true;clearKeys();
 if(paused)resume();
 toast('前方平交道 · 巡航會自動停等')
}
function angle(n){cam=n;orbit=0;zoom=1;dirty=true;document.body.classList.toggle('cabin',cam===2);settings()}
function nextCam(){angle((cam+1)%4);toast(['追車視角','車頭視角','駕駛座視角','遠景視角'][cam])}
function reset(){
 for(let a of sim.players)sim.recover(a);
 zoom=1;orbit=0;clearKeys();toast('已回到車道')
}
function controls(){
 $('route').onclick=()=>openMenu(true);$('pause').onclick=()=>openMenu();$('close').onclick=$('resume').onclick=resume;
 sheet.oncancel=e=>{e.preventDefault();resume()};
 sheet.onclick=e=>{
   if(e.target!==sheet)return;
   let r=sheet.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)resume()
 };
 $('duo').onclick=duo;$('cam').onclick=nextCam;$('audio').onclick=sound;
 $('rail').onclick=toRail;
 garages.forEach((g,i)=>{
   for(let b of g.children)b.onclick=()=>{sim.select(i,b.dataset.kind);settings();dirty=true}
 });
 $('restore').onclick=()=>{reset();resume()};
 $('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();settings()}catch(e){$('full').textContent='無法全螢幕'}};
 for(let b of $('traffic').children)b.onclick=()=>{
   if(sim.count!==+b.dataset.count){
     sim.count=+b.dataset.count;sim.populate();
     settings();dirty=true
   }
 };
 Array.from($('angles').children).forEach((b,i)=>b.onclick=()=>angle(i));
 addEventListener('resize',resize);
 addEventListener('blur',clearKeys);
 document.addEventListener('visibilitychange',()=>{clearKeys();t0=performance.now()});
 const driving=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'];
 const hotkeys={KeyB:()=>openMenu(true),KeyV:nextCam,KeyC:()=>sim.toggleCruise(),KeyM:sound,KeyR:reset,Digit2:duo,KeyT:toRail,KeyF:()=>sim.launch(),KeyG:()=>{if(sim.two)sim.launch(sim.players[1])}};
 addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey)return;
   let k=e.code;
   if(k==='Space'){e.preventDefault();if(!e.repeat){if(paused)resume();else openMenu()}return}
   if(paused){
     if(k==='KeyT'&&!e.repeat&&!$('settings').hidden){e.preventDefault();toRail()}
     return
   }
   if(k==='Escape'&&!document.fullscreenElement){e.preventDefault();openMenu();return}
   if(driving.includes(k)){
     e.preventDefault();keys.add(k);document.body.classList.add('driving')
   }else if(!e.repeat&&hotkeys[k]){e.preventDefault();hotkeys[k]()}
 });
 addEventListener('keyup',e=>keys.delete(e.code));
 for(let b of document.querySelectorAll('[data-code]')){
   b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.code);b.classList.add('down')};
   b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>{keys.delete(b.dataset.code);b.classList.remove('down')};
   b.oncontextmenu=e=>e.preventDefault()
 }
 canvas.onpointerdown=e=>{if(!paused){drag={x:e.clientX,initial:orbit};canvas.setPointerCapture(e.pointerId)}};
 canvas.onpointermove=e=>{if(drag)orbit=clamp(drag.initial+(e.clientX-drag.x)/innerWidth*5,-3.14,3.14)};
 canvas.onlostpointercapture=canvas.onpointerup=()=>drag=null;
 canvas.onwheel=e=>{if(!paused&&cam!==1&&cam!==2){e.preventDefault();zoom=clamp(zoom+e.deltaY*.0008,.79,1.45)}};
}
function input(){
 let pressed=(a,b)=>+(keys.has(a)||keys.has(b));
 let result=(u,d,l,r,also)=>({gas:pressed(u,also&&'KeyW'),brake:pressed(d,also&&'KeyS'),turn:pressed(r,also&&'KeyD')-pressed(l,also&&'KeyA')});
 return [result('ArrowUp','ArrowDown','ArrowLeft','ArrowRight',!sim.two),result('KeyW','KeyS','KeyA','KeyD',false)]
}
function animate(now){
 let step=1/120,dt=clamp((now-t0)*.001,0,.15);t0=now;
 if(!paused){
   let command=input();acc+=dt;
   while(acc>=step){sim.tick(step,command);acc-=step}
   if(!drag){orbit*=Math.exp(-dt*7.5);if(abs(orbit)<.0008)orbit=0}
   engine?.update();
   elapsed+=dt;frames++;
   if(elapsed>2.5){
     let rate=frames/elapsed;frames=elapsed=0;
     let next=rate<(renderer.lite?17:32)?max(.69,scale-.1):rate>(renderer.lite?36:56)?min(1,scale+.065):scale;
     if(scale!==next){scale=next;resize()}
   }
 }
 if(!paused||dirty){
   let w=canvas.width/sim.players.length,h=canvas.height;
   for(let p of sim.players){
     let v=camera(p,sim.mode,cam,w/h,sim.time,orbit,zoom);
     renderer.render(world.build(sim,p,v,orbit),v,p.id*w,0,w,h)
   }
   hud(sim,now,dirty);dirty=false;
   if(!$('loading').hidden){$('loading').hidden=true;t0=performance.now()}
 }
 requestAnimationFrame(animate)
}
try{
 graphics();sim.reset(2170);locationStart();initHud(sim);resize();controls();animate(performance.now())
}catch(e){
 console.error(e);$('loading').lastChild.textContent='無法啟動 3D 畫面，請重新整理網頁。'
}
