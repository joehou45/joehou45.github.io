'use strict'
// Spacecraft facts are keyed by catalog number, never inferred from a simulated orbit.
const missions39={
 58990:{
  title:'印度地球靜止氣象衛星',
  intro:'印度太空研究組織（ISRO）研製，印度地球科學部（MoES）資助。從固定經度持續觀測陸地與海洋，支援天氣預報、災害預警與搜救。',
  facts:[['發射','2024-02-17 · GSLV-F14'],['發射場','印度 Sriharikota · SDSC-SHAR'],['軌道與平台','地球靜止軌道 · 約 35,786 km · I-2K'],['任務壽命','最低預期 7 年 · 標稱設計 7.7 年（MOSDAC）'],['發射質量','ISRO 手冊 2,274 kg · MOSDAC 2,275 kg'],['電力','春秋分發電 1,505 W · 42 V 匯流排 · 100 Ah 鋰離子電池']],
  payload:[['6 通道成像儀','觀測雲系與地表，追蹤天氣系統的變化。'],['19 通道探測儀','反演大氣溫度與濕度的垂直分布。'],['DRT 資料中繼器','轉送地面氣象與水文觀測資料。'],['衛星輔助搜救','轉送遇險信標，支援搜救定位。']],
  links:[['ISRO 發射紀錄','https://www.isro.gov.in/ISRO_EN/GSLV-F14_INSAT-3DS_mission.html'],['ISRO 任務手冊','https://www.isro.gov.in/media_isro/pdf/Missions/GSLVF14/GSLVF14-INSAT-3DS_Brochure_English.pdf#page=6'],['MOSDAC 規格','https://www.mosdac.gov.in/insat-3s-spacecraft'],['任務說明','https://mosdac.gov.in/insat-3s-introduction']]
 },
 42920:{title:'福爾摩沙衛星五號',intro:'臺灣國家太空中心自主研製的光學遙測衛星。同一次飛行既能拍攝地表，也能直接量測衛星周圍的電漿。',facts:[['發射','2017-08-24 UTC（臺灣 8 月 25 日）· Falcon 9'],['設計軌道','約 720 km']],payload:[['RSI 遙測酬載','拍攝全色與多光譜影像。'],['AIP 先進電離層探測儀','量測電漿特性，供太空天氣研究。']],links:[['成大太空科技中心','https://hmsstc.ncku.edu.tw/missions/formosat-5/'],['TASA','https://www.tasa.org.tw/zh-TW/about-tasa/important-events']]},
 25544:{title:'國際太空站',intro:'多國合作組裝的載人微重力實驗室。目錄名稱中的 ZARYA 是最早升空的曙光號艙段，今天追蹤的是整座太空站。',facts:[['首艙發射','1998-11-20 · Proton'],['發射場','哈薩克 · 拜科努爾']],payload:[['曙光號','組裝初期提供電力、推進與姿態控制。'],['研究設施','支援生命科學、材料實驗和地球觀測。']],links:[['NASA 曙光號','https://www.nasa.gov/international-space-station/zarya-module/'],['NASA 太空站','https://www.nasa.gov/international-space-station/']]},
 39444:{title:'FUNcube-1 · AO-73',intro:'讓學校和業餘無線電愛好者透過接收遙測，觀察衛星飛越日照與地影時的變化。',facts:[['發射','2013-11-21 · Dnepr'],['平台','1U CubeSat']],payload:[['教育遙測','傳送星上量測資料。'],['線性轉發器','供業餘無線電通訊實驗。']],links:[['FUNcube','https://funcube.org.uk/introduction/'],['發射資料','https://funcube.org.uk/2013/11/02/funcube-1-launch-date-and-time-is-now-confirmed/']]},
 27844:{title:'CUTE-1 · CO-55',intro:'東京工業大學研製的日本學生衛星，透過業餘無線電信標傳遞識別和在軌訊息。',facts:[['發射','2003-06-30']],payload:[['CW 信標','呼號 JQ1YCY。']],links:[['SatNOGS','https://db.satnogs.org/satellite/27844/']]},
 43017:{title:'RadFxSat · Fox-1B · AO-91',intro:'AMSAT 與范德堡大學合作的輻射實驗衛星，同時搭載業餘無線電轉發器。',facts:[['發射','2017-11-18 · Delta II · 范登堡']],payload:[['輻射實驗','研究太空輻射對電子元件的影響。'],['FM 轉發器','供業餘無線電語音通聯。']],links:[['AMSAT','https://www.amsat.org/getting-ready-for-radfxsat-fox-1b/']]},
 43880:{title:'UWE-4 · 微型推進實驗',intro:'德國維爾茨堡大學研製的 1U CubeSat，驗證小型衛星主動改變軌道的能力。',facts:[['發射','2018-12-27 · Soyuz-2 / Fregat']],payload:[['電推進系統','在小型平台上驗證推力控制。']],links:[['維爾茨堡大學','https://www.uni-wuerzburg.de/satec/news/single/news/uwe-4-ready-for-launch-1/']]},
 60237:{title:'GRBBeta · 伽瑪射線天文觀測',intro:'延續 GRBAlpha 的小型天文觀測任務，利用 2U CubeSat 捕捉短暫的高能事件。',facts:[['發射','2024-07-09 · Ariane 6 首飛']],payload:[['伽瑪射線探測器','記錄伽瑪射線暴。']],links:[['ESA','https://www.esa.int/ESA_Multimedia/Images/2024/06/The_Spacemanic_team']]},
 40043:{title:'TIGRISat · 沙塵暴監測',intro:'伊拉克首顆衛星，以小型光學相機監測伊拉克境內的沙塵暴。',facts:[['發射','2014-06-19'],['平台','3U CubeSat · 低於 4 kg']],payload:[['地表相機','從軌道辨識沙塵覆蓋區。']],links:[['羅馬第一大學','https://iris.uniroma1.it/handle/11573/786812']]}
}
for(let [id,n,date] of [[57166,3,'2023-06-27'],[59051,4,'2024-02-29']]){
 missions39[id]={title:'Meteor-M N2-'+n+' · 極軌氣象衛星',intro:'俄羅斯氣象衛星，透過不同波段觀測雲系、地表和大氣。業餘接收的 LRPT 雲圖來自星上成像資料。',facts:[['發射',date]],payload:[['MSU-MR','可見光及紅外線多光譜掃描。'],['MTVZA-GY','微波成像與大氣探測。']],links:[['世界氣象組織 WMO','https://space.oscar.wmo.int/satellites/view/meteor_m_n2_'+n]]}
}
function missionBio39(s){
 if(s.model!=='SGP4')return null
 let id=norad(s)
 if(missions39[id])return missions39[id]
 if(/^STARLINK[- ]/i.test(s.name))return {title:'Starlink · 星系簡介',intro:'SpaceX 的低軌寬頻通訊星系，透過移動的衛星群提供網路連線。不同批次的天線、質量和星間鏈路配置有別。',links:[['Starlink','https://starlink.com/technology']]}
 if(/^ONEWEB[- ]/i.test(s.name))return {title:'OneWeb · 星系簡介',intro:'Eutelsat 的低軌通訊星系，以多顆衛星接力提供寬頻連線。',links:[['Eutelsat','https://www.eutelsat.com/satellite-network/oneweb-leo-constellation']]}
 if(/^(UNNE-1B|HADES-E2|SO-131)\b/i.test(s.name))return {title:'UNNE-1B · SO-131（依名稱比對）',intro:'西班牙 AMSAT-EA 的業餘無線電任務，支援 FM 語音與數據傳輸。',facts:[['發射','2026-10-01'],['下行參考','436.888 MHz']],links:[['AMSAT-EA','https://www.amsat-ea.org/proyectos/'],['SatNOGS','https://db.satnogs.org/satellite/AZNB-1972-1511-6151-8557/']]}
 return null
}
function links39(items){
 return items.map(([label,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>').join(' ')
}
function facts39(items){
 return '<dl>'+items.map(([label,value])=>'<dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd>').join('')+'</dl>'
}
function bio39(s){
 if(s.model!=='SGP4')return ''
 let data=missionBio39(s),id=norad(s),designator=cospar38(s)
 let body=data?'<h3>'+esc(data.title)+'</h3><p>'+esc(data.intro)+'</p>'+
 (data.facts?'<h4>基本規格與任務</h4>'+facts39(data.facts):'')+
 (data.payload?'<h4>主要酬載與設備</h4>'+facts39(data.payload):'')+
 links39(data.links):'<p>尚無逐星任務介紹。可查閱下方目錄及軌道推算資料。</p>'
 let sources=[['CelesTrak 目錄','https://celestrak.org/satcat/table-satcat.php?CATNR='+encodeURIComponent(id)]]
 if(designator!=='未提供')sources.push(['NASA 太空器檔案','https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id='+designator])
 return '<section class="bio39">'+body+'<div id="radio39"></div><div class="refs39">'+links39(sources)+'</div></section>'
}
// One shared public catalog request. No satellite selection or station coordinates are sent.
let cache39
async function radio39(s){
 let node=$('radio39')
 if(!node||s.model!=='SGP4'||typeof window.fetch!=='function'||!syncOn)return
 if(!cache39)cache39=fetch('https://raw.githubusercontent.com/satvisorcom/satvisor-data/master/catalog/satnogs.json',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)}).then(r=>{
  if(!r.ok)throw Error()
  return r.json()
 }).catch(()=>{cache39=null;return null})
 let db=await cache39
 if(!node.isConnected)return
 if(!db){node.textContent='SatNOGS 目錄暫時無法載入。';return}
 node.innerHTML=radioData39(db[norad(s)],norad(s))
}
function radioData39(entry,id){
 if(!Array.isArray(entry?.sat))return ''
 let [, ,alias,status,date,country]=entry.sat
 let fields=[['目錄別名',alias],['發射日期 UTC',date],['國家代碼',country],['目錄狀態',status]].filter(([,v])=>typeof v==='string'&&v.length>0)
 let tx=Array.isArray(entry.tx)?entry.tx.filter(a=>Array.isArray(a)&&Number.isFinite(a[1])&&a[1]>0).slice(0,10):[]
 return '<details '+(missions39[id]?'':'open')+'><summary>SatNOGS · 衛星與無線電資料</summary>'+facts39(fields)+
 (tx.length?table(['下行參考 MHz','模式','用途'],tx.map(([name,hz,mode])=>[Number((hz/1e6).toFixed(6)),mode||'—',name])):'')+
 '<p class="sub">目錄紀錄並不代表目前正在發射。最多列出十組頻率。</p>'+links39([['SatNOGS DB','https://db.satnogs.org/satellite/'+encodeURIComponent(id)+'/'],['Satvisor 鏡像','https://github.com/satvisorcom/satvisor-data']])+'</details>'
}
