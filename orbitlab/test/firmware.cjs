const {spawnSync}=require('node:child_process')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict'),api=require('../core.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'orbitlab-'))
try{
 const dst=path.join(dir,'fw.wasm')
 let build=spawnSync('clang',['--target=wasm32','-nostdlib','-O2','-Wl,--no-entry','-Wl,--export=tick','-o',dst,'fw.c'],{encoding:'utf8'})
 if(build.status!==0){
  if(process.env.GITHUB_ACTIONS==='true')throw Error(build.stderr||String(build.error))
  console.log('C replay skipped locally: requires clang wasm32 and wasm-ld')
 }else{
  let m=api.demo(),p=api.labCfg(16,m),a=api.jobs9[16](m,p),b=api.jobs9[16](m,{...p,firmware:fs.readFileSync(dst)})
  assert.deepEqual([a.img,a.tx,a.count],[b.img,b.tx,b.count])
  console.log('C WASM replay',b.img,b.tx)
 }
}finally{fs.rmSync(dir,{recursive:true,force:true})}
