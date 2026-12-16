// Load the same numerical kernels as the browser worker without a DOM.
const fs=require('node:fs'),path=require('node:path')
const versions=Array.from({length:19},(_,i)=>3+i).filter(i=>fs.existsSync(path.join(__dirname,'v'+i+'.js')))
const source=['engine','power',...versions.map(i=>'v'+i)].map(x=>fs.readFileSync(path.join(__dirname,x+'.js'),'utf8')).join('\n;\n')
const api=new Function('satellite','module',source+'\nreturn {demo,labCfg,fire9,simulate9,adcs10,annual11,thermal11,heat11,coupled11,jobs9,rain14,walker15,profile18,plan18,reference25,scenario16,firmware16,reply16,step16,migrate9}')(require('./satellite.min.js'),undefined)
module.exports={...api,versions,source}
