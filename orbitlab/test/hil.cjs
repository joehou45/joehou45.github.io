const {api,loop}=require('../hil.cjs'),assert=require('node:assert/strict')
async function test(){
 const m=api.demo(),p={...api.labCfg(16,m),profile:1},gen=()=>api.scenario16(m,p)
 const tick=api.firmware16()
 let calls=0
 let {n,result}=await loop(gen(),async f=>api.step16(tick,f),({frame,reply})=>{
  assert.equal(frame.seq,calls++);assert.equal(frame.seq,reply.seq)
 },Infinity)
 assert.equal(n,calls);assert(n>100&&Math.abs(result.balance)<1e-9)
 await assert.rejects(loop(gen(),async f=>({v:1,seq:f.seq+1,cmd:0}),()=>{},Infinity),/序號/)
 await assert.rejects(loop(gen(),()=>new Promise(()=>{}),()=>{},Infinity,1,5),/timeout/)
 console.log('HIL mock replies',n)
}
test().catch(e=>{console.error(e);process.exitCode=1})
