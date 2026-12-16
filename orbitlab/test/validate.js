'use strict'
// Reference intervals and synthetic TLE from the supplied STK 13.1.0 class exercises.
const assert=require('node:assert/strict')
global.satellite=require('../satellite.min.js')
const e=require('../engine.js'),day=86400000,t=Date.UTC(2024,0,1),june=Date.UTC(2024,5,21)
const fire={epoch:t,h:700,i:98.19278,e:0,raan:100.15130,w:0,m:0,model:'J2'}
const volcano=[["Mt_St_Helens",46.2,-122.2,2550],["Shishaldin",54.76,-163.97,2860],["Mt_Cleveland",52.82,-169.94,1730],["Fourpeaked",58.77,-153.67,2100],["Kasatochi",52.18,-175.5,310],["South_Sister",44.1,-121.77,3160],["Lassen",40.49,-121.51,3190],["Mt_Hood",45.37,-121.69,3430],["Mt_Baker",48.78,-121.81,3290],["Mt_Rainier",46.85,-121.76,4390],["Mt_Adams",46.21,-121.49,3740],["Glacier_Peak",48.11,-121.11,3210],["Mt_Shasta",41.41,-122.19,4320],["Newberry",43.72,-121.23,2430],["Crater_Lake",42.93,-122.12,2490],["Redoubt",60.49,-152.74,3110],["Augustine",59.36,-153.43,1250],["Katmai",58.28,-154.96,2050],["Okmok",53.43,-168.13,1070],["Mauna_Loa",19.47,-155.6,4170]]
const stations=[['AGI_HQ',40.0416,-75.5983,100],['Fairbanks_ASF',64.86,-147.85,300]]
const checks=[]
function check(label,fn){
 try{fn();checks.push(label)}catch(err){console.error(label,err.message);process.exitCode=1}
}
function total(label,cone,sites,min,count,expected){
 const sat={...fire,cone},gs=sites.map(([name,lat,lon,alt])=>({name,lat,lon,alt,min}))
 const windows=e.chain(sat,gs,t,t+7*day,{useCone:true})
 const minutes=windows.reduce((n,[a,b])=>n+b-a,0)/60000
 console.log(label,windows.length,minutes,'Δmin',minutes-expected)
 assert.equal(windows.length,count);assert(Math.abs(minutes-expected)<=.3)
}
function edges(label,windows,start,expected,limit){
 assert.equal(windows.length*2,expected.length)
 const errors=windows.flat().map((v,i)=>Math.abs(v-Date.parse(new Date(start).toISOString().slice(0,11)+expected[i]+'Z'))/1000)
 console.log(label,windows.length,'max Δs',Math.max(...errors),errors)
 assert(Math.max(...errors)<=limit)
}
check('A',()=>total('A',40,volcano,0,41,138.1))
check('B',()=>total('B',60,stations,5,69,410.9))
check('C',()=>{
 let s=e.tle('ISS (ZARYA)','1 25544U 98067A   24001.50000000  .00016717  00000-0  10270-3 0  9009','2 25544  51.6416  21.0000 0007000  90.0000 270.0000 15.50000000    04')
 const g={lat:24.7961,lon:120.9967,alt:0,min:5}
 edges('C',e.passes(s,g,t,t+day).map(v=>[v.rise,v.set]),t,['12:04:21','12:12:46','13:44:55','13:46:33','20:16:44','20:24:22','21:53:44','22:00:28'],1.5)
})
check('D',()=>{
 let s={...fire,h:600,epoch:june,model:'TwoBody',frame:'J2000',i:97.79,raan:115.58}
 let w=e.lightWindows(s,june,june+day/4)
 edges('D',w.sunlight,june,['00:00:00.000','00:38:41.567','01:13:16.145','02:15:22.245','02:49:57.156','03:52:02.922','04:26:38.168','05:28:43.603'],2)
})
console.log('Passed',checks.join(' '))

check('Intervals and export',()=>{
 assert.deepEqual(e.unionIntervals([[8,9],[2,4],[3,6],[6,7],[5,5]]),[[2,7],[8,9]])
 assert.deepEqual(e.intersectIntervals([[1,7],[8,15]],[[2,3],[4,10],[15,18]]),[[2,3],[4,7],[8,10]])
 assert.equal(e.utcG(t+12190496),'01 Jan 2024 03:23:10.496')
 let txt=e.accessText([[t,t+1234],[t+2000,t+4000]])
 assert(txt.includes('01 Jan 2024 00:00:01.234'));assert(txt.includes('Statistics'));assert(/Total Duration\s+3.234/.test(txt))
 assert(e.accessText([]).includes('0.000'))
})
check('Eclipse partition and sunlight intersection',()=>{
 let s={...fire,cone:60},end=t+day
 let g=stations.map(([name,lat,lon,alt])=>({name,lat,lon,alt,min:5})),w=e.lightWindows(s,t,end)
 let parts=[...w.sunlight,...w.penumbra,...w.umbra]
 assert(w.penumbra.length>0)
 assert.equal(parts.reduce((n,[a,b])=>n+(b-a),0),day)
 assert.deepEqual(e.unionIntervals(parts),[[t,end]])
 assert.deepEqual(e.shadowWindows(s,t,end),e.unionIntervals([...w.penumbra,...w.umbra]))
 let all=e.chain(s,g,t,end,{useCone:true}),lit=e.chain(s,g,t,end,{useCone:true,sunOnly:true})
 assert.deepEqual(lit,e.intersectIntervals(all,w.sunlight))
 for(let [i,intervals] of [w.sunlight,w.penumbra,w.umbra].entries())for(let [a,b] of intervals)assert.equal(e.lightState(s,(a+b)/2),i)
})
check('Narrow sensor and orbital angles',()=>{
 let s={...fire,cone:5}
 const coarse=e.coverage([s],t,t+day,5,{adaptive:false}),fine=e.coverage([s],t,t+day,5,{adaptive:true})
 console.log('5° coverage',coarse.ratio,fine.ratio,'step seconds',fine.stepSeconds)
 assert.equal(coarse.steps,1441);assert(fine.stepSeconds<5&&fine.stepSeconds>=1);assert(fine.ratio>coarse.ratio)
 assert(Math.abs(e.trueToMean(90,.5)-35.1901997)<.00001)
 let x=e.precess76({x:1,y:0,z:0},t);assert(x.y>0&&x.z>0);assert(Math.abs(Math.hypot(x.x,x.y,x.z)-1)<1e-12)
 let peak=t+9500,q=e.state(s,peak),g={lat:q.lat,lon:q.lon,min:0,alt:0}
 let narrow=e.passes({...s,cone:.5},g,t,t+30000,{useCone:true})
 assert.equal(narrow.length,1);assert(narrow[0].sec<3)
 assert(Math.abs(e.margin({...s,cone:.5},g,narrow[0].rise,{useCone:true}))<.03)
})
if(!process.exitCode)console.log('All interval, export, eclipse and sampling checks passed')

// Include B1–B10, regression checks, worker scripts and bridge tests.
require('./run.cjs')
