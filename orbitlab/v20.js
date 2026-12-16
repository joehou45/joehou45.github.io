'use strict'
function queue20(r,list,now=Date.now()){
 let end=now
 let jobs=list.map(v=>{
  if(!valid18(r,v)||v.rise<end||v.set<=v.rise||v.set-v.rise>1800000)throw Error('僅接受未來、無重疊、30 分鐘內且使用有效 TLE 的時段')
  end=v.set
  return {start:v.rise,end,epoch:r.epoch,id:r.id,name:r.name,hz:Math.round(r.band.mhz*1e6),mode:r.band.mod}
 })
 if(!jobs.length)throw Error('沒有可排程時段')
 return {format:'OL20',rate:1024000,jobs}
}
function fft20(iq){
 const n=512,re=[],im=[]
 for(let i=0;i<n;i++){
  let j=0
  for(let k=0;k<9;k++)j=j*2+((i>>k)&1)
  let w=(1-Math.cos(2*Math.PI*i/n))/256
  re[j]=(iq[2*i]-127.5)*w;im[j]=(iq[2*i+1]-127.5)*w
 }
 for(let h=1;h<n;h*=2)for(let i=0;i<n;i+=2*h)for(let j=0;j<h;j++){
  let k=i+j,l=k+h,a=-Math.PI*j/h,c=Math.cos(a),s=Math.sin(a)
  let u=re[l]*c-im[l]*s,v=re[l]*s+im[l]*c
  re[l]=re[k]-u;im[l]=im[k]-v;re[k]+=u;im[k]+=v
 }
 return re.map((_,i)=>{let j=(i+256)%512;return 20*Math.log10(Math.hypot(re[j],im[j])/127.5+1e-8)})
}
function viewer20(root){
 root.innerHTML='<p>本機 CU8 · 1.024 MS/s · 前 180 列等距取樣顯示全檔</p><input type="file" id="file20" accept=".cu8,.bin,.raw"><p id="peak20"></p>'+labCanvas('spec20',512,115)+labCanvas('fall20',512,180)+'<p>相對中心頻率 −512 至 +510 kHz · 上早下晚</p>'
 let file=$('file20'),peak=$('peak20'),ctx=$('fall20').getContext('2d'),plot=$('spec20')
 file.onchange=async()=>{
  let f=file.files[0]
  if(!f||f.size<1024||f.size%2){peak.textContent='需要完整 I/Q 位元組對，至少 1024 bytes';return}
  let max=Array(512).fill(-180)
  try{
   for(let i=0;i<180&&file.isConnected&&file.files[0]===f;i++){
    let off=2*Math.floor((f.size-1024)*i/358)
    let row=fft20(new Uint8Array(await f.slice(off,off+1024).arrayBuffer()))
    row.forEach((db,j)=>{
     max[j]=Math.max(db,max[j])
     let q=Math.min(1,Math.max(0,(db+75)/65))
     ctx.fillStyle='hsl('+(232-210*q)+' 95% '+(5+58*q)+'%)';ctx.fillRect(j,i,1,1)
    })
    labLine(plot,[max])
    let x=Math.max(...max)
    peak.textContent='峰值 '+fixed(x,1)+' dBFS · 偏移 '+((max.indexOf(x)-256)*2)+' kHz · '+fixed(f.size/2048000,1)+' s'
   }
  }catch(e){peak.textContent=e.message}
 }
}
function panel20(root,r,v,p){
 root.innerHTML='<p>定頻 IQ · 每分鐘 122.88 MB · 本段約 '+fixed((v.set-v.rise)*.002048,1)+' MB</p><button id="one20">匯出本段</button> <button id="all20">全部未來時段</button> <a download href="station.py">下載 station.py</a><p id="queue20"></p><p>電腦需安裝 rtl_sdr。先用 python3 station.py schedule.json 檢查，加入 --receive 才會定時錄製。保持電腦喚醒。</p>'
 function save(list){
  try{
   if(p.clock)throw Error('請選目前 UTC')
   let q=queue20(r,list)
   download('schedule.json',JSON.stringify(q,null,2))
   $('queue20').textContent='已匯出 '+q.jobs.length+' 段，請在本機啟動錄製。'
  }catch(e){$('queue20').textContent=e.message}
 }
 $('one20').onclick=()=>save([v])
 $('all20').onclick=()=>save(r.passes.filter(w=>w.rise>Date.now()))
}
jobs9[20]=plan18
views9[20]=(root,r,p,stop)=>{
 render18(root,r,p,stop,panel20)
 let host=document.createElement('div');root.append(host);viewer20(host)
}
registerLab(20,'RTL-SDR 錄製',params18,(...a)=>runPanel9(20,...a))
notes9.push('V20 · 預約本機錄製與檔案頻譜、瀑布圖。原始 IQ 保留都卜勒變化。')
