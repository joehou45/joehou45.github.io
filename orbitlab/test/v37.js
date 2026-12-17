let m=demo(),p={hours:.1,step:53}
m.sats[0].name='A&B <Station>'
let src=jobs9[37](m,p),rows=src.rows
assert.equal(rows.length,8)
assert.equal(rows.at(-1)[0],m.time+360000)
for(let k of ['e','oem']){
 let raw=file37(src,k),copy=read37(raw)
 assert.equal(copy.rows.length,rows.length)
 for(let i=0;i<rows.length;i++)for(let j=0;j<7;j++)assert(Math.abs(copy.rows[i][j]-rows[i][j])<1e-8)
}
let xml=file37(src,'kml'),json=JSON.parse(file37(src,'czml')),gm=file37(src,'script')
assert(xml.includes('A&amp;B &lt;Station&gt;')&&xml.match(/<gx:coord>/g).length===rows.length)
let track=json[1].position.cartographicDegrees
assert.equal(track.length,4*rows.length)
assert(Math.abs(track[3]/1000-state(m.sats[0],m.time).alt)<.001)
assert(gm.includes("OL.Epoch = '"+utcG(m.time)+"'")&&gm.includes('OL.ElapsedSecs = 360')&&!gm.includes('Station'))
assert.throws(()=>read37(file37(src,'e').replace('J2000','Fixed')))
assert.throws(()=>read37(file37(src,'e').replace('Points 8','Points 9')))
assert.throws(()=>read37('Create Spacecraft X;'))
assert.throws(()=>exchange37(m,{hours:72,step:1}))
assert.throws(()=>file37({...src,frame:'TEME'},'e'))
console.log('V37 STK and OEM round trips, GMAT state, CZML and KML',rows.length)
