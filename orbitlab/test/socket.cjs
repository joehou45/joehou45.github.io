// Verify the deployed HIL process over a real local WebSocket in CI.
const assert=require('node:assert/strict')
const http=require('node:http'),{spawn}=require('node:child_process')
const board=spawn(process.execPath,[__dirname+'/../hil.cjs','--mock','-','10'],{stdio:['ignore','pipe','inherit']})
let passed=false
const end=()=>{board.kill();clearTimeout(timer)}
const timer=setTimeout(()=>{end();throw Error('No HIL telemetry')},20000)
board.on('exit',()=>{clearTimeout(timer);assert(passed,'HIL closed before valid telemetry')})
board.stdout.once('data',data=>{
 let url=String(data).trim().replace('ws:','http:')
 let req=http.request(url,{headers:{origin:'https://joehou45.github.io','Sec-WebSocket-Key':'dGhlIHNhbXBsZSBub25jZQ==','Sec-WebSocket-Version':'13',Connection:'Upgrade',Upgrade:'websocket'}})
 req.on('upgrade',(res,socket,head)=>{
  assert.equal(res.headers['sec-websocket-accept'],'s3pPLMBiTxaQ9kYGzzhZRbK+xOo=')
  let buffer=Buffer.alloc(0)
  function receive(chunk){
   buffer=Buffer.concat([buffer,chunk])
   if(buffer.length<4)return
   assert.equal(buffer[0],129)
   let offset=buffer[1]===126?4:2,size=offset===4?buffer.readUInt16BE(2):buffer[1]
   if(buffer.length<size+offset)return
   let {frame,reply}=JSON.parse(buffer.subarray(offset,offset+size))
   assert.equal(frame.seq,reply.seq)
   assert.equal(reply.cmd&frame.allow,reply.cmd)
   passed=true;socket.destroy();end();console.log('HIL WebSocket handshake and telemetry passed')
  }
  socket.on('data',receive);receive(head)
 })
 req.on('error',e=>{end();throw e});req.end()
})
