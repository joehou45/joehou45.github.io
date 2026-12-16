'use strict'
function telemetry21(text){
 let rows=[]
 for(let line of text.split(/\r?\n/)){
  let m=line.match(/(?:^|:)T#(\d{3}),((?:\d{1,3},){5})([01]{8})(?!\d)/)
  if(!m)continue
  let values=m[2].slice(0,-1).split(',').map(Number)
  if(values.every(x=>x<=255))rows.push([line.match(/([A-Za-z0-9-]+)>/)?.[1]||'',m[1],...values,m[3]])
 }
 return rows
}
registerLab(21,'影像與遙測',{},(root,p,stop)=>{
 root.innerHTML='<h3>接收成果</h3><p>下載 <a download href="station.py">station.py</a> 與 <a download href="decode.py">decode.py</a> 至同一資料夾。使用 V20 排程。</p>'+
 '<pre style="white-space:pre-wrap">python3 station.py schedule.json --receive --decode\npython3 decode.py captures/時間戳.cu8</pre>'+
 table(['V20 模式','本機解碼器','輸出'],[['OQPSK 72k / 80k','SatDump · Meteor','LRPT 產品'],['FM · PD120','NumPy · 實驗性','PNG / WAV'],['AFSK 1200','NumPy + multimon-ng','APRS 文字'],['FM','NumPy','WAV']])+
 '<p>載入本機圖片、WAV 或 APRS 文字。T# 顯示五個原始通道與八個狀態位元，未套用衛星校正。SO-131 專用封包需另用相容解碼器。</p><input type="file" id="open21" accept=".txt,.png,.jpg,.jpeg,.wav"><div id="preview21"></div><textarea id="raw21" rows="4" style="width:100%" placeholder="貼上 APRS T# 封包"></textarea><button id="parse21">解析</button> <button disabled id="save21">儲存 CSV</button><div id="result21"></div>'
 let file=$('open21'),box=$('preview21'),raw=$('raw21'),out=$('result21'),save=$('save21'),parse=$('parse21'),url
 let clear=()=>{if(url)URL.revokeObjectURL(url);box.replaceChildren()}
 stop(clear)
 parse.onclick=()=>{
  let rows=telemetry21(raw.value),head=['呼號','序號','A1','A2','A3','A4','A5','狀態']
  out.innerHTML=rows.length?'<p>'+rows.length+' 筆 · 最多預覽 100 筆</p>'+table(head,rows.slice(0,100)):'找不到有效 T# 遙測'
  save.disabled=!rows.length;save.onclick=()=>csv('APRS',[head,...rows])
 }
 raw.oninput=()=>{save.disabled=true;out.textContent=''}
 file.onchange=async()=>{
  clear();raw.value='';raw.oninput()
  let f=file.files[0]
  if(!f)return
  if(/\.txt$/i.test(f.name)){
   if(f.size>5000000){out.textContent='文字檔限 5 MB';return}
   let text=await f.text()
   if(file.files[0]===f){raw.value=text;parse.onclick()}
  }else if(/\.(png|jpe?g|wav)$/i.test(f.name)){
   let node=document.createElement(/\.wav$/i.test(f.name)?'audio':'img')
   node.controls=true;node.style.maxWidth='100%';node.src=url=URL.createObjectURL(f);box.append(node)
  }
 }
})
notes9.push('V21 · 在本機解碼，結果依錄製檔分目錄保存。')
