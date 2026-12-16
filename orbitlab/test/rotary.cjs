const {execFileSync:run}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ol19-'))
try{
 for(let ms of [1000,500]){
  const out=path.join(tmp,'rotor')
  run('c++',['-std=c++17','-I.','-DWATCHDOG_MS='+ms,'test/rotary.cpp','-o',out],{stdio:'inherit'})
  run(out,[],{stdio:'inherit'})
  console.log('OL19 host simulation OK',ms)
 }
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
