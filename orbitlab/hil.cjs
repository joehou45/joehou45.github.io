// Node 22+. Loopback-only, outgoing telemetry. HIL timing stays off the browser.
const fs=require('node:fs'),http=require('node:http'),crypto=require('node:crypto')
const {spawn}=require('node:child_process'),{createInterface}=require('node:readline')
const {once}=require('node:events'),{setTimeout:sleep}=require('node:timers/promises')
const src=['engine','power',...Array.from({length:14},(_,i)=>'v'+(3+i))].map(f=>fs.readFileSync(__dirname+'/'+f+'.js','utf8')).join('\n;\n')
const api=new Function('satellite','module',src+'\nreturn {scenario16,firmware16,reply16,step16,labCfg,demo,migrate9}')(require('./satellite.min.js'),undefined)
function monitor(){
 const token=crypto.randomBytes(16).toString('hex'),sockets=new Set()
 let server=http.createServer((req,res)=>{res.writeHead(404);res.end()})
 server.on('upgrade',(req,s)=>{
  let key=req.headers['sec-websocket-key']
  if(req.url!=='/'+token||req.headers.origin!=='https://joehou45.github.io'||!key||req.headers.upgrade?.toLowerCase()!=='websocket')return s.destroy()
  let accept=crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n')
  sockets.add(s);s.on('close',()=>sockets.delete(s));s.on('error',()=>s.destroy())
  // Read-only protocol. End on incoming client data, including a close frame.
  s.on('data',()=>s.end())
 })
 server.on('error',e=>console.error('WebSocket offline, continuing local simulation:',e.code))
 server.listen(8765,'127.0.0.1',()=>console.log('ws://127.0.0.1:8765/'+token))
 return {send(data){
  let b=Buffer.from(JSON.stringify(data)),header=b.length<126?[129,b.length]:[129,126,b.length>>8,b.length&255]
  for(let s of sockets)if(!s.writableNeedDrain)s.write(Buffer.concat([Buffer.from(header),b]))
 },close(){for(let s of sockets)s.destroy();if(server.listening)server.close()}}
}
function usb(device){
 let proc=spawn('python3',['-u',__dirname+'/usb.py',device],{stdio:['pipe','pipe','inherit']})
 let lines=createInterface({input:proc.stdout})
 return {async exchange(frame){
  let response=once(lines,'line',{signal:AbortSignal.timeout(1500)})
  proc.stdin.write(JSON.stringify(frame)+'\n')
  return JSON.parse((await response)[0])
 },close(){lines.close();proc.kill()}}
}
async function timed16(exchange,frame,timeout){
 let timer
 try{
  return await Promise.race([exchange(frame),new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error('Controller timeout')),timeout)
  })])
 }finally{clearTimeout(timer)}
}
async function loop(gen,exchange,send,scale,limit=Infinity,timeout=1600){
 let x=gen.next(),start=performance.now(),elapsed=0,n=0
 while(!x.done&&n<limit){
  let frame=x.value,reply=await timed16(exchange,frame,timeout)
  api.reply16(frame,reply)
  send({frame,reply});n++
  x=gen.next(reply)
  elapsed+=frame.dt*1000/scale
  if(scale!==Infinity){
   let remaining=start+elapsed-performance.now()
   if(remaining< -1500)throw Error('Local clock overrun')
   if(remaining>0)await sleep(remaining)
  }
 }
 return {n,result:x.done?x.value:null}
}
async function main(){
 let [mode,file,rate]=process.argv.slice(2)
 if(!mode)throw Error('Specify --mock or a USB serial device')
 let m=file&&file!=='-'?api.migrate9(JSON.parse(fs.readFileSync(file,'utf8'))):api.demo()
 let p={...api.labCfg(16,m),profile:file&&file!=='-'?1:0},scale=Number(rate||1)
 if(!(scale>0&&scale<=1000&&m.hours>0&&m.hours<=168))throw Error('Invalid time span or scale')
 let tick=api.firmware16(),board=mode==='--mock'?{exchange:f=>api.step16(tick,f),close(){}}:usb(mode)
 let view=monitor()
 try{
  let r=await loop(api.scenario16(m,p),board.exchange,view.send,scale)
  console.log('completed frames',r.n,'energy residual',r.result.balance)
 }finally{view.close();board.close()}
}
module.exports={api,loop,usb}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
