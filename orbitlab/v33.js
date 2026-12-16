'use strict'
// Week order and page links follow https://rhynow.github.io/cubesat-course/
const weeks33=[
 ['導論',18,'新竹站一天有幾次 ISS 過境？調高最低仰角後少了幾次？','可核對時段。原課程 STK 場景操作需 STK。',{clock:1,hours:24,min:5,mode:1}],
 ['系統架構',9,'20 個成像目標與兩座接收站各有多少合併窗口？','可重現 A、B 的幾何與資料流，完整 Chain 物件需 STK。',{dt:10}],
 ['系統工程',32,'成像時間加倍時，哪一張預算表先超限？','可做四表比較。倍率估算未重新排程。',{phase:0,factor:2}],
 ['任務規劃與軌道選擇',29,'700 km 相同光學條件，56° 與太陽同步的白天重訪相差多少？','採夏至起算 30 天的球面掃描，全年高精度重播需另行驗證。',{low:700,high:700,first:12,last:12}],
 ['結構與機構',32,'若結構多 0.5 kg，概念階段質量餘裕是否仍達標？','只分析尺寸與質量，未做機構展開和有限元素分析。',{phase:0,kg0:1.6,factor:1}],
 ['熱管理與環境',11,'把 B6 換成穩態後，最高溫相差幾度？','可比對日照與七節點模型，未建構詳細表面熱模型。',{study:1,warm:1,beta:20,internal:2}],
 ['功率系統',11,'全年最低日均發電與年平均相差多少瓦？','B5 採天頂理想面板，詳細遮蔽與高精度照明需另驗。',{study:0,area:1200,cell:28}],
 ['姿態確定與控制',10,'將 IGRF 切為對齊偶極後，八圈消旋率如何改變？','可算剛體與磁控制，地磁相位固定，未做感測器融合。',{mode:0,field:0,orbits:8}],
 ['期中檢核',9,'初始充電量降低到多少會進入安全模式？資料會積壓嗎？','以安全模式情境自我檢核，未提供原課程試題答案。',{initial:35,low:30,high:50}],
 ['推進系統',13,'同一總速度增量下，三種比衝各需多少推進劑？','採瞬時機動與簡化大氣，完整 Astrogator 軌跡需 STK。',{startAlt:400,alt:550,kg:4}],
 ['通訊系統',14,'調高資料率後，鏈路能否保持 3 dB 餘裕？','能核對 B8。實際天線方向圖與 STK 通訊物件需另驗。',{range:1777,rate:10,rain:0}],
 ['酬載與資料',31,'移除 Fairbanks 後，交付延遲與待送筆數如何變化？','逐拍攝步追蹤資料，未模擬影像壓縮品質。',{station:0,deadline:12}],
 ['軟體與自動化',16,'SOC 低於 30% 時，示範韌體允許哪些活動？','可執行 WASM。原課程 Connect 與 STK API 需 STK。',{initial:85}],
 ['整合測試與運作',12,'降低轉速上限後，有效成像步數會減少多少？','可比較聯合排程與轉向耗能，尚需實機驗證。',{speed:3}],
 ['發射與部署',13,'改變停泊軌道高度後，載荷上限如何變化？','B10 使用兩級理想模型，完整發射軌跡需專業工具。',{park:300,destination:700}],
 ['整合展示',15,'單星改為 3 面各 4 顆時，平均重訪改善幾倍？','可重現 B9 簡化格點比較，完整 Coverage 報表需 STK。',{planes:3,per:4}]
]
function lesson33(week){
 if(!Number.isInteger(week)||!weeks33[week])throw Error('課程週次無效')
 let [title,panel,question,limit,settings]=weeks33[week],id=String(week+1).padStart(2,'0')
 let scenario=week===0?courseCase('C'):fire9()
 if(scenario.targetCount)scenario.gi=scenario.targetCount
 scenario.title='W'+id+' · '+title
 scenario.lab={33:{week},[panel]:{...labCfg(panel,scenario),...settings}}
 return {week,title,panel,question,limit,scenario,url:'https://rhynow.github.io/cubesat-course/week'+id+'.html'}
}
function compare33(week){
 let rows=[],m=demo(),cfg=n=>labCfg(n,m)
 let add=(name,ref,v,tol)=>rows.push([name,ref,v,v-ref,tol])
 function interval(k,times,tol){
  let c=courseCase(k),s=c.sats[0],end=c.start+c.hours*H
  let list=k==='C'?passes(s,c.sites[0],c.start,end).map(x=>[x.rise,x.set]):lightWindows(s,c.start,end).sunlight
  add(k+' 窗口數',4,list.length,0)
  if(list.length===4)add(k+' 最大邊界差 s',0,Math.max(...list.flat().map((t,i)=>Math.abs((t-c.start)/1000-times[i]))),tol)
 }
 if(week===0)interval('C',[43461,43966,49495,49593,73004,73462,78824,79228],1.5)
 if(week===1){
  let ev=geometry9(fire9(),cfg(9))
  for(let [key,list,n,ref] of [['A',ev.image,41,138.1],['B',ev.link,69,410.9]]){
   add(key+' 窗口數',n,list.length,0)
   add(key+' 分鐘',ref,list.reduce((v,[a,b])=>v+(b-a)/60000,0),.3)
  }
 }
 if(week===2||week===11){
  let r=simulate9(fire9(),{...cfg(9),dt:1})
  if(week===2){
   add('B1 產生 GB/日',.74,r.budget.created,.01)
   add('B1 可傳 GB/日',3.96,r.budget.capacity,.01)
   add('B3 平均 W',7.21,r.budget.watts,.05)
  }
  add('B2 峰值 GB',1.249,r.peak/8000,.05);add('B2 上限 Mbps',29,r.budget.limit,1)
 }
 if(week===5){
  interval('D',[0,2321.567,4396.145,8122.245,10197.156,13922.922,15998.168,19723.603],2)
  let r=thermal11({...cfg(11),warm:1})
  add('B6 最低 °C',-19,r.min,2);add('B6 最高 °C',20.4,r.max,2)
 }
 if(week===6){
  let r=annual11(cfg(11))
  add('B5 最低 W',13.55,r.min,.1);add('B5 平均 W',14.54,r.mean,.1)
 }
 if(week===7)for(let field of [0,1])add(field?'B4 偶極 %':'B4 IGRF %',field?99.1:80.3,adcs10({...cfg(10),field}).reduction,field?1:2)
 if(week===9||week===14){
  let r=jobs9[13](m,cfg(13))
  if(week===9){
   add('B7 Δv m/s',232.4,r.total,.5)
   r.fuel.forEach((v,i)=>add('B7 推進劑 '+(i+1)+' g',[1611,455,80][i],v,1))
  }else{add('B10 m/s',10043,r.dv,10);add('B10 kg',2659,r.kg,10)}
 }
 if(week===10)add('B8 Eb/N₀ dB',12.64,jobs9[14](m,cfg(14)).eb,.05)
 if(week===15){
  add('B9 單星 h',13.83,walker15(1,1,cfg(15)).mean,1)
  add('B9 12 星 h',1.53,walker15(3,4,cfg(15)).mean,.2)
 }
 return rows
}
jobs9[33]=(m,p)=>({...lesson33(p.week),rows:compare33(p.week)})
function intro33(r){
 let a=r.rows.map(([name,ref,v,d,tol])=>[name,ref,fixed(v,4),fixed(d,4),Math.abs(d)<=tol?'通過':'超出 ±'+tol])
 return '<h3>W'+(r.week+1)+' · '+esc(r.title)+'</h3><p>'+esc(r.question)+'</p><p class="sub">'+esc(r.limit)+' <a target="_blank" rel="noopener" href="'+r.url+'">開啟第 '+(r.week+1)+' 週教材 ↗</a></p>'+
 (a.length?'<details open><summary>與 STK／課程參考值的差異</summary><p>使用固定案例獨立重算，修改練習參數不會更新這份基準。非即時連線 STK。</p>'+table(['案例','參考','重算','差異','驗收'],a)+'</details>':'<p>本週為探索練習，無固定對照值。</p>')
}
let active33=null
views9[33]=(root,r)=>{
 root.innerHTML=intro33(r)+'<p>載入會取代目前任務，請先儲存。</p><button class="primary" id="load33">載入第 '+(r.week+1)+' 週並開啟 V'+r.panel+'</button>'
 $('load33').onclick=()=>{
  applyMission(r.scenario,'sat')
  active33={...r,mission}
  modal.addEventListener('close',()=>labPage(r.panel),{once:true})
 }
}
registerLab(33,'16 週課程',{week:['選擇週次',0,weeks33.map(([name],i)=>'W'+(i+1)+' · '+name)]},(...a)=>runPanel9(33,...a))
