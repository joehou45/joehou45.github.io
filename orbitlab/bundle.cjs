const fs=require('fs')
process.chdir(__dirname)
let read=f=>fs.readFileSync(f,'utf8')
let css=read('style.css')
let html=read('index.html').replace(/\?v=\d+/g,'').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>').replace(/<script src="([^"]+)"><\/script>/g,(a,f)=>{
 let code=read(f)
 if(f==='render.js')code=code.replace(/'(earth.jpg|night.jpg|cloud.png)'/g,(m,n)=>"'data:image/"+(n.endsWith('.png')?'png':'jpeg')+';base64,'+fs.readFileSync(n).toString('base64')+"'")
 if(f==='app.js')code='const licenses='+JSON.stringify(read('satellite-LICENSE.txt')+'\n'+read('lucide-LICENSE.txt'))+';\n'+code
 return '<script data-source="'+f+'">'+code.replaceAll('</script>', '<\\/script>')+'</script>'
})
fs.mkdirSync('./outputs',{recursive:true})
fs.writeFileSync('./outputs/OrbitLab.html',html)

