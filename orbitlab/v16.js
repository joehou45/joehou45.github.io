// Tiny firmware compiler. The command ABI uses integer percentages and an activity mask.
// tick(soc,fill,allow) = soc >= 30 ? allow & ((fill < 100) | ((fill > 0)<<1)) : 0
function demoBytes26(){
 const section=(id,data)=>[id,data.length,...data]
 const arg=i=>[32,i],num=v=>[65,...(v<64?[v]:[v|128,0])]
 const body=[0,...arg(0),...num(30),78,4,127,
  ...arg(2),...arg(1),...num(100),72,...arg(1),...num(0),74,...num(1),116,114,113,
  5,...num(0),11,11]
 let bytes=Uint8Array.from([0,97,115,109,1,0,0,0,
  ...section(1,[1,96,3,127,127,127,1,127]),...section(3,[1,0]),
  ...section(7,[1,4,116,105,99,107,0,0]),...section(10,[1,body.length,...body])])
 return bytes
}
function load26(bytes){
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>1048576)throw Error('WASM 檔案限 1 MiB')
 let module=new WebAssembly.Module(bytes)
 if(WebAssembly.Module.imports(module).length)throw Error('韌體必須獨立，不可匯入外部模組')
 if(!WebAssembly.Module.exports(module).some(x=>x.name==='tick'&&x.kind==='function'))throw Error('缺少 tick 函式')
 let {tick}=new WebAssembly.Instance(module).exports
 // Native Wasm-to-Wasm linking enforces exact argument and result types.
 let abi=new WebAssembly.Module(Uint8Array.of(0,97,115,109,1,0,0,0,1,8,1,96,3,127,127,127,1,127,2,7,1,1,101,1,116,0,0))
 try{new WebAssembly.Instance(abi,{e:{t:tick}})}catch{throw Error('tick 必須為 (i32,i32,i32) → i32')}
 return tick
}
function firmware16(){
 return load26(demoBytes26())
}
function reply16(frame,reply){
 if(reply?.v!==1||reply.seq!==frame.seq||!Number.isInteger(reply.cmd)||reply.cmd<0||reply.cmd>3||(reply.cmd&frame.allow)!==reply.cmd)throw Error('韌體回覆格式、序號或致動權限錯誤')
 return reply.cmd
}
function scenario16(m,p,progress){
 let cfg={...labCfg(9,m),...p,twin:true,full:0,txDwell:0,drop:0}
 return clock9(p.profile?m:fire9(),cfg,null,progress)
}
function step16(tick,f){return {v:1,seq:f.seq,cmd:tick(f.soc,f.fill,f.allow)}}
jobs9[16]=(m,p,progress)=>{
 let tick=p.firmware?load26(p.firmware):firmware16(),gen=scenario16(m,p,progress),x=gen.next(),count=0,img=0,tx=0
 while(!x.done){
  let reply=step16(tick,x.value)
  count++;img+=reply.cmd&1;tx+=reply.cmd>>1
  x=gen.next(reply)
 }
 let r=x.value
 r.metrics=[['WASM 往返',count],['拍攝 / 通訊步數',img+' / '+tx]]
 r.desc=p.firmware?'SIL · 自訂 WASM，僅在本機 Worker 執行。':'SIL · 內建示範韌體，SOC 低於 30% 停止拍攝與下傳。HIL 需啟動本機程式，瀏覽器僅監看。'
 return {...r,count,img,tx}
}
views9[16]=(root,r,p,stop)=>{
 timeline9(root,r,p)
 let bar=document.createElement('div')
 bar.innerHTML='<p><a href="https://github.com/joehou45/joehou45.github.io/tree/master/orbitlab#hil" target="_blank" rel="noopener">HIL 本機程式與協定</a></p><input placeholder="貼上本機程式顯示的 ws://127.0.0.1 連線網址" aria-label="本機 HIL 網址"><button>連線監看 HIL</button><p>離線</p>'
 root.prepend(bar)
 let ws,status=bar.lastChild,btn=bar.querySelector('button')
 stop(()=>ws?.close())
 btn.onclick=()=>{
  if(ws){ws.close();return}
  let s=bar.querySelector('input').value.trim()
  if(!/^ws:\/\/127\.0\.0\.1:8765\/[a-f0-9]{32}$/.test(s)){status.textContent='請貼上完整本機網址';return}
  try{ws=new WebSocket(s)}catch(e){status.textContent=e.message;return}
  ws.onopen=()=>{btn.textContent='中斷監看';status.textContent='等待遙測'}
  ws.onmessage=e=>{
   try{
    let {frame:f,reply}=JSON.parse(e.data)
    status.textContent='#'+f.seq+' · '+new Date(f.utc).toISOString()+' · SOC '+f.soc+'% · 儲存 '+f.fill+'% · CMD '+reply16(f,reply)
   }catch{status.textContent='無效遙測'}
  }
  ws.onclose=()=>{status.textContent+=' · 已斷線';btn.textContent='連線監看 HIL';ws=null}
 }
}
registerLab(16,'數位分身',{profile:['情境',0,['FIREYE','目前任務']],dt:params9.dt,wh:params9.wh,initial:params9.initial,fill:params9.fill},async(root,p,stop,active)=>{
 let file=$('fw26')?.files?.[0]
 if(file){
  if(file.size>1048576)throw Error('WASM 檔案限 1 MiB')
  p.firmware=new Uint8Array(await file.arrayBuffer())
 }
 if(active())runPanel9(16,root,p,stop,active)
})
notes9.push('V16 · WASM 示範韌體與模擬時鐘逐步交換命令，測試涵蓋有效活動、序號與逾時。HIL 使用 USB 串口與本機時鐘，尚未進行實體板卡驗收。')
