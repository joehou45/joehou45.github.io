assert.equal(weeks33.length,16)
let found=new Set
for(let w=0;w<16;w++){
 let r=jobs9[33](demo(),{week:w}),m=r.scenario
 assert(m.sats[m.si]&&m.sites[m.gi]&&labDefs[r.panel]&&r.url.endsWith('week'+String(w+1).padStart(2,'0')+'.html'))
 assert(r.question&&r.limit&&r.rows.every(row=>Number.isFinite(row[2])&&Math.abs(row[3])<=row[4]))
 r.rows.forEach(row=>found.add(row[0].split(' ')[0]))
}
assert.equal(found.size,14)
assert.throws(()=>jobs9[33](demo(),{week:16}))
console.log('V33 loaded 16 lessons, comparisons',Array.from(found).join(' '))
