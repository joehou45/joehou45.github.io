let m=demo(),p={...labCfg(29,m),incl:1,target:1,low:550,high:575,stride:25,first:12,last:12,off:20}
let a=jobs9[29](m,p)
assert(a.list.every(r=>r.repeat.warn&&r.repeat.q===1))
let b=jobs9[29](m,{...p,off:30,low:650,high:650}).list[0]
assert(!b.repeat.warn&&b.gap<=102&&b.gap>90)
assert(!repeat30(550,97.6,60,75).warn)
assert(jobs9[30](m,labCfg(30,m)).rows.length>0)
console.log('V30 Taiwan gaps',a.list.map(r=>r.gap),b.gap)
