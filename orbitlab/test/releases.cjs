const fs=require('fs'),assert=require('node:assert/strict')
const html=fs.readFileSync('outputs/OrbitLab.html','utf8')
for(const n of require('../core.cjs').versions){
 assert(html.includes('data-source="v'+n+'.js"'))
}
