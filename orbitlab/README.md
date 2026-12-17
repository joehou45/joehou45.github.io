# OrbitLab V39 軌道任務分析

以繁體中文操作的靜態網頁。開啟打包後的 OrbitLab.html，或用靜態 Web 伺服器提供本目錄。單檔版內含所有影像與相依套件，無須後端或帳號。請使用近期版本的 Chrome、Edge、Safari 或 Firefox，並啟用 JavaScript。

## V8.1 反覆驗證與使用方式

「任務管理 → STK 驗證範例」可載入以下固定日期的四組情境。載入前請先儲存編輯中的任務。參考值來自提供的課程 STK 13.1.0 輸出，並未啟動 STK。執行 `node test/validate.js` 可比對同一組資料。另執行 `node test.cjs` 和 `node advanced.test.cjs` 檢查介面、舊模型與工程模組。

| 情境 | 參考值 | 本次實測 | 差異與驗收 |
| --- | --- | --- | --- |
| A FIREYE · 20 個目標聯集 | 41 段，138.1 分鐘 | 41 段，138.0738 分鐘 | −0.0262 分鐘，允差 0.3 |
| B FIREYE · 兩站聯集 | 69 段，410.9 分鐘 | 69 段，410.9078 分鐘 | +0.0078 分鐘，允差 0.3 |
| C 課程 ISS · 新竹 | 4 段 | 4 段 | 起訖最大差 0.737 秒，允差 1.5 |
| D J2000 · 全日照 | 4 段 | 4 段 | 起訖最大差 0.205 秒，允差 2 |

- 通聯分析可套用地心天底半錐角與各站最低仰角。多目標勾選後按計算聯集，重疊或相接時段只計一次。全日照篩選指衛星完全受光，與地面日夜不同。選項隨任務儲存，主畫面的單站時間軸維持原意。STK Access TXT 提供 UTCG 毫秒時間、秒數與統計，保留原始 CSV。
- 自訂軌道 h 指半長軸減赤道半徑。真近點角會轉為平近點角儲存。J2000 模式以 IAU-76 將位置及速度轉至曆元平赤道，任務期間固定矩陣。舊模式近似 TOD/MOD，未含章動、極移、UT1 修正。SGP4 原有 TEME 路徑維持不變。
- 「日照與地影」或「電力模擬」可勾選相同的錐形模型。沿地軸縮放近似 WGS84，使用固定日地距離、低精度太陽方向和日盤重疊面積。以 5 秒間隔搜尋並細分整毫秒邊界，短於間隔的切線事件仍可能遺漏。半影發電依可見日盤比例縮放，非全日照包含半影、本影。V4 精細模式採 5 秒積分，V7 太陽輻射壓也會沿用選擇。舊任務預設保留以下各節所述的原始數值模式。
- 「覆蓋分析」自動取樣依近地點足跡半徑與速度上界取 1–60 秒，網格仍為 5° 或 10°。V6 拍攝重訪原有 2 秒取樣。V8 星座可改用地面站最窄可視角決定時間步長，站時服務率與面積覆蓋率分開計算。細取樣會提高計算量。
- 專案維護位置為 joehou45/joehou45.github.io 的 orbitlab 目錄。第三方元件依所附授權，程式本體未另行宣告開源授權。

## 開始使用

1. 按播放或拖曳底部 UTC 時間軸。首次開啟從現在開始推算 12 小時，ISS、FORMOSAT-5 和 FUNcube-1 使用實際 TLE。CubeSat-01 是自訂模擬軌道，站址為示範值。已有 V1 存檔時，從任務選單選擇「載入實際軌道」或在「衛星資料」加入單星。
2. 在任務物件按加號，可加入自訂衛星、Walker Delta 星座、地面站或 TLE。匯入 TLE 時，會加入目前任務並跳至第一筆曆元，匯入後請核對時間範圍。看不到物件時按左上角的面板按鈕。
3. 選衛星與地面站，按鉛筆調整參數。通聯分析可選過站、定位峰值、計算簡化鏈路餘裕。任務報表含星曆、地面站比較、星間最近距離與地影。覆蓋分析可切換單星及所有顯示中的衛星。
4. 下載 JSON 保存任務，匯出 CSV 供試算表分析。瀏覽器本機存檔依裝置和來源分開。重設範例只重設工作階段。

## 衛星資料

- 頁面開啟及使用期間每 6 小時檢查 CelesTrak 的 stations、amateur、cubesat 和 resource，透過 [Satvisor 鏡像](https://github.com/satvisorcom/satvisor-data) 取得。瀏覽器離線後重新連線或回到久未使用的頁面也會檢查。部分來源連線失敗時嘗試讀取 [Orbit 的 AMSAT 快照](https://github.com/joehou45/joehou45.github.io/blob/orbit-data/tle.json)。沒有改動既有 Orbit 的更新排程。
- 自動更新可在衛星資料頁停用或立即執行。只向來源索取公開的整組資料，不上傳站址和任務。資料保留在本機快取，單檔版附 2026-12-13 的 8 筆備援資料。資料來源自行決定發布時間，連線時間並非 TLE 曆元。
- 檢查兩行檢查碼與編號，並按 NORAD 編號保留較新曆元。模擬時間與新曆元相距超過 7 天時維持原軌道，可按「現在」返回近期時段。手動 TLE 保持固定。自動追蹤的衛星若手動替換根數，會改為手動模式。SGP4 為推算位置，不代表衛星正回傳遙測。

## CubeSat 電力模擬

選衛星、地面站和「電力模擬」。所選衛星只提供軌道，兩組 1U 與 CM4 + STM32 範例均為假設硬體。按「電力設定」輸入實測值，使用儲存功能保存每顆衛星的設定。拖曳時間軸或點曲線可查看指定時間。CSV 以每段的起迄 UTC 記錄計算結果。

- 發電功率使用 [NASA 地球太陽輻照度](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html) 1361 W/m² 乘以有效面積、正向投影因子、光電與 MPPT 效率。圓柱地影中為零。可選追日、相對太陽固定偏角、背地單面板或沿軌道切向與法向的四面等面積側板。未估算反照、溫度變化、電池老化、姿態過渡及局部遮蔽。
- 負載包含持續 OBC、其餘基載、每 10 分鐘週期前段開啟的酬載，以及在選定地面站可視期間增加的發射用電。發射用電是額外電功率，與鏈路預算的 RF 功率分開。時間步長最長 10 秒，遇地影、過站或負載邊界分段。
- 電池容量 Wh = 標稱 V × mAh / 1000。發電優先供應負載，剩餘電力依充電上限、充電效率與容量入電池。放電時考慮效率與輸出上限。未供應電量及未利用電量分開累計。低電量門檻只做提醒，不會自動卸載。此模型不模擬電芯電壓曲線或實際保護電路。

## 開發與驗證

使用 Node.js 22 以上版本，無須另裝套件。於此目錄執行 node test.cjs 驗證數值與模擬介面流程。執行 node bundle.cjs 可在本目錄的 outputs 目錄產生單檔版。

- engine.js 包含軌道與地面站計算。TLE 採 satellite.js 5.0.0，另有二體與一階 J2 長期項。J2 速度使用瞬時克卜勒近似。過站先以不超過 20 秒間距取樣，再縮小進出站與峰值搜尋區間。極短窗口仍可能遺漏。
- render.js 使用正射球面投影，3D 預設放大軌道高度 4 倍，選取圖層可復原。地球材質是靜態參考影像。2D 為等距圓柱投影。
- app.js 管理介面、匯入匯出與報表。每類至多 60 個物件，時段最長 168 小時。覆蓋採近似球面、5° 或 10° 網格與約 60 秒取樣，總分析量限制為 1000 星小時。
- 地影採圓柱模型。最近距離為取樣與局部搜尋結果，未做協方差分析或碰撞機率估計。通聯採 WGS84 幾何視線與自由空間損耗，未計地形、大氣、干擾、機動和時變姿態。僅供初步規劃，不適用於飛行控制或安全決策。

## 第三方元件與影像

- satellite.js v5.0.0，MIT。https://github.com/shashwatak/satellite-js
- Lucide 1.8.0 圖示，授權檔見 lucide-LICENSE.txt。https://github.com/lucide-icons/lucide
- 地表與雲層取自 https://github.com/mrdoob/three.js/tree/r160/examples/textures/planets
- 夜景取自 https://github.com/vasturiano/three-globe/tree/master/example/img

## V3 至 V7 任務工程

主畫面先選衛星和地面站，按「任務工程」。參數為任務共用，套用後可由主畫面儲存。V3 慣性座標採原軌道模型，機體 +Z 為指向軸，順序 ZYX。自訂模型限已烘焙的靜態網格，不含場景變換、材質及動畫。預覽播放不改變任務時間。

V4 沿用所選衛星 V2 電池、效率、限流功率及基礎耗電，負載改由 V4 指定。cm² 為有效面積，使用者須檢查與機體尺寸是否相容。固定追日展開板獨立於機體。兩節點模型以 200 K 等效環境、固定熱導與放射率近似，未校正實體硬體。曲線按取樣點繪製，首端為當前任務時間。過站採球面近似。長期 SGP4 外推有誤差。V5 遮罩為共用地形與扇區，忽略切站時間；接收腳本需要相容接收器、librtlsdr 與 pyrtlsdr，時間採真實 UTC，只接收。V6 採二秒取樣、每次可見窗口一次攝影，V5 排程提供資料容量，與 V4 負載時間表分開計算。未模擬雲量及轉向限制。

V7 獨立預覽以原軌道的狀態向量為起點，使用固定近似慣性軸，內部單位 km、s。可比較單段 OEM 資料。KVN 支援 UTC 地球軌道子集，省略協方差，OMM 採 5 位數 NORAD。壽命估算用圓軌道平均阻力逐公里積分，未考慮太陽活動、翻滾或軌道機動。RKF78 容差為每步局部控制量。

公開驗證資料來自 [LuPNT GMAT](https://github.com/Stanford-NavLab/LuPNT/tree/main/cpp/test/gmat) 與 [LuPNT Orekit](https://github.com/Stanford-NavLab/LuPNT/tree/main/cpp/test/orekit) 的第一筆地球算例及 [STK EphemerisTimePosVel](https://help.agi.com/stk/Content/stk/example_ephemeris2.htm) 首兩筆。以各自起始位置速度與參考 GM 計算，J2 使用固定慣性 Z 軸。STK 文件只說明星曆格式，無法推定其真實力模型。這些數字只代表單一終點差，並非全域誤差上限。


## V8 星座與 Python

V8 是獨立的大規模圓軌道 Walker 試算器。以地面站每分鐘的可服務率為目標，在三種高度與最多四種星數間搜尋。分配採地面站清單順序，每站挑仰角最高且尚未被占用的星。星間連線只比較首幀同面與鄰面最近編號，不估計吞吐或路由。Web Worker 平行跑候選，無法啟動時退回主執行緒。支援 WebGPU 時另用 GPU 計算首幀並與 CPU 比對。報告及 CSV 由瀏覽器產生。

複製完整 orbitlab 目錄，使用 Python 3.8+ 與 Node.js 18+。在該目錄執行下列程式。可選參數 mission 接受本程式匯出的可信任 JSON 物件，省略時使用固定時間的示範任務。選單參數從 0 開始。

```python
from orbitlab import analyze
print(analyze("fleet", planes=32, per=32, seed=42)["candidates"][0])
print(analyze("dynamics", method=1, hours=1)[-1])
print(analyze("power", days=1)["packs"])
```

以 `node test.cjs`、`node advanced.test.cjs` 測試。以 `node bundle.cjs` 產生單檔版。


## V9 · shared clock and telemetry

任務工程 → 任務時間軸。步長 1–60 s，依幾何事件分段，SAFE 有遲滯。綠色正常、紅色保護、黃色消旋。B1–3 在 FIREYE 七天情境以全時段預算比較，實傳預設清空即停。CSV 為區段結尾 UTC、電量 %、容量 GB、功率 W。執行 node test/run.cjs 驗收。

## V10 · rigid body ADCS and magnetic control

B4 使用 IAGA IGRF-14（doi:10.5281/zenodo.14012302）2024 年內插係數，固定地球相位、5 s 場網格，1 s RK4，W08 單位磁場 B-dot。高增益下末速對運算順序敏感，依課程以步長乘 1/6。獨立 PD 模擬與任務用理想指向分開。

## V11 · face solar power and seven node thermal network

B5 全年天頂翼，B6 1U 七節點熱網路。耦合模式讀取 V9 設定，套用 V10 理想姿態，輸入兩欄無表頭 CSV，第一欄遞增。OCV(SOC %, V) 為診斷值，MPPT(W, %) 影響實際充電。可控制相機、通訊負載與電源軌效率。

## V12 · resource constrained imaging and downlink scheduling

V9 窗口搭配 V11 電力與熱，逐步貪婪排程。先預留下傳電力，再以日照仰角減兩倍離軸角挑選可拍目標，計入轉向、矩形視場與安裝偏差。以步長為最小拍攝單位，未做全域最佳化。

## V13 · civil orbit budgets lifetime bands and CDM screening

B7 阻力與燃料取第 10 週課程參數，B10 取第 15 週二級運載算例。壽命使用簡化倍率及高度積分，非實測大氣。支援 CCSDS KVN 兩物件位置速度、RTN 位置共變異、相對位置速度，Foster 2D 以極座標網格積分，窄分布可能欠取樣，僅教學。

## V14 · rain polarization and horizon masks

B8 為 S 頻段預算。W11 依照 435 MHz 報告的通量、EIRP 與環境損失反算斜距，逐行比較 FSPL。ITU-R P.618 超越率 0.01% 與 P.838-3。遮罩為方位、仰角兩欄無標題 CSV，環狀內插。即時天氣和 SDR 留在外部。

## V15 · Walker Pareto frontier and dynamic relay latency

美西 90 格、48 小時、J2 圓軌道、地固初始節點經度 0°，依 30 秒取樣計算首尾在內的格點平均空窗，再取最差格。離散枚舉，F=1，球形地球遮蔽，5 分鐘更新連線與最短路。V8 WebGPU 核對首幀，完整搜尋在 CPU Worker。

## HIL

使用 Node 22 以上版本。在 orbitlab 目錄執行 `node hil.cjs --mock - 10`，在網站「任務工程 → V16 數位分身」貼上本機程式顯示的 WebSocket 網址並按「連線監看 HIL」。這是回送模式，結束用 Ctrl+C。只監看本機回送資料，請勿公開分享連線網址。瀏覽器可能要求本機網路權限。

實驗板模式另需 Python 3 與 pyserial。將 USB CDC 測試韌體設定為 115200 8N1，執行 `node hil.cjs /dev/ttyACM0 scenario.json 1`。第一參數換成實際埠，第二參數為 OrbitLab 匯出的任務檔或 - 使用 FIREYE，第三參數為時間倍率。板卡應先就緒。以 Node 單調時鐘執行，可測試慢速迴路，沒有硬即時保證。僅連接實驗用控制器。

每行一筆 JSON，感測欄位 v=1、seq 從零開始、utc 為 Unix ms、dt 秒、soc 與 fill 為整數百分比、allow 為本步允許的活動、light=0/1/2 表示全日照／半影／本影。回覆如 `{"v":1,"seq":0,"cmd":1}`。cmd 和 allow 的 bit 0 為相機、bit 1 為下傳。控制器只能在允許集合內選擇，回覆逾時、序號不符或超權立即停止。內建 WASM 控制器低於 30% 停止活動，記錄器滿載停拍、清空停傳。

測試 `node test/run.cjs` 包含 WASM、模擬橋接、序號及逾時。實體板卡須另以對應序列埠驗證。V9–16 案例與參數參考 [CubeSat 課程](https://rhynow.github.io/cubesat-course/)，計算核心以 JavaScript 獨立實作。


## V16 · WASM firmware and local USB hardware loop

同一個事件時鐘可由 WASM 或 USB 控制器逐步回覆，網站監看本機迴路。硬體介面與測試方式見上方 HIL。

## V17 · 全球追蹤

主畫面「全球追蹤」或分析面板「全球目錄」可開啟獨立的即時場景。搜尋名稱或 NORAD 編號、點選光點，按「加入任務」才會納入工程計算。可用 GEO 鍵縮小查看高軌。左側常用衛星清單保留，任務上限 60 顆。地球使用實際軌道尺度，主畫面的軌道高度放大設定不影響全球模式。

資料來自 [CelesTrak 公開軌道](https://celestrak.org/NORAD/elements/) 的 [Satvisor 鏡像](https://github.com/satvisorcom/satvisor-data/tree/master/celestrak/tle)。使用 active 加七個子目錄及三組事件碎片，依 TLE 編號去重，保留最新曆元。分類為單一主要類別，碎片預設隱藏。缺失、過期、無效或非 TLE 公開物體不保證顯示，非完整物體目錄。顯示的經緯度與速度由 SGP4 推算，沒有硬體遙測。

開啟自動更新時每六小時檢查，IndexedDB 保留可用快取，手動更新可略過快取。位置每兩秒於 Worker 重算。超過七天的軌道可檢視，禁止新增至任務。歷史任務若需要移動時間會先詢問。驗證可執行 `node test/world.cjs` 及 `node test.cjs`，另有 V8.1–V16 回歸測試。

## V18 · ground station passes and Doppler

選擇衛星及地面站後開啟任務工程 V18。預報使用 UTC+8，CSV 使用 UTC。自動辨識為候選接收參數，請核對活動與頻率。任務時間供重播，目前 UTC 供即時追蹤。

## V19 · receive antenna tracking over Web Serial

任務工程 V19 支援軌跡預覽與手動啟動。請使用支援 Web Serial 的桌面瀏覽器。範例 rotator.ino 可用於 ESP32 (ESP32Servo) 或 STM32 Arduino Core (Servo)。範例方位範圍 0–180，請把面板上限調為 180，校正腳位、脈寬、機械零位及起始 90/0，先卸載測試。範例沒有位置回授，啟動時可能落後，停止會解除 PWM，請另設硬體限位及斷電。未實機驗證。
串列 115200 LF，OL19 HELLO → OL19 READY，OL19 POINT <序號> <方位> <仰角> <速限> → ACK <序號>，OL19 STOP 停機。控制器須自行落實限位、限速、失聯一秒停止與校正。

## V20 · RTL-SDR schedule and CU8 waterfall

V20 使用目前 UTC 和已確認頻率，下載 schedule.json、station.py。先執行 python3 station.py schedule.json，確認容量後加 --receive。需安裝 rtl_sdr，電腦保持喚醒。接收器定頻 1.024 MS/s，檔案在 captures，以 UTC 毫秒命名，旁附 JSON。排程時間含啟動延遲，非硬體時間戳。單一工作目錄用 .receiver 互斥，異常終止請確認無錄製再清除殘留鎖。短寫保留 .partial。瀑布圖離線讀取 CU8，512 點 Hann FFT，每檔抽樣 180 列，短訊號可能漏掉。

## V21 · receive products for Meteor LRPT, PD120 and APRS

把 decode.py 與 station.py 放在同一目錄。python3 station.py schedule.json --receive --decode 會在錄製完成後逐一背景處理，或 python3 decode.py captures/時間戳.cu8 手動重跑，需同名 JSON。成果存放在同名 .products 目錄，重跑會更新同名檔案。輸入必須是可信的 V20 本機錄製。
- OQPSK 72k / 80k 呼叫 PATH 的 satdump，使用 meteor_m2-x_lrpt 或 meteor_m2-x_lrpt_80k。請依衛星實際模式選擇。
- FM 需要 NumPy，輸出 WAV。FM · PD120 另做 1200 Hz 同步和雙行色差還原，六個連續同步才輸出 PNG，缺行片段標 partial。未檢查 VIS，弱訊號可能誤判，僅供實驗。
- AFSK 1200 使用 NumPy 和 PATH 的 multimon-ng。V21 可解析 frames.txt 的標準 APRS T# 原始通道，儲存 CSV。未支援專有遙測、通用 FSK 或自動上傳。
- python3 -B test/decode_test.py 使用 NumPy 時另跑合成 FM 和整張 PD120 測試。外部工具用替身驗證參數，未以實際空中訊號驗收。

## V22 · periodic thermal equilibrium

V11 七節點預設依全節點極值差小於 0.05 °C 判定收斂，最多 50 圈。B6 對照保留三圈。V9 與 V11 耦合初溫可調，舊電力相容模式不套用熱耦合。

## V23 · size-aware seven-node thermal networks

編輯衛星可選尺寸及輸入熱參數 JSON。3U、6U 依 1×1×3、1×2×3 比例估算，FIREYE 預設 6U。每面熱容依面積、核心熱容依體積縮放，屬教學假設，需以實測校準。六元素陣列依 ±X、±Y、±Z 排列。area 單位 m²，alpha 吸收率，epsilon 放射率，cap 熱容 J/K，conduct 對核心傳導 W/K。純量 core 單位 J/K，albedo 為有效反照係數，ir 為 W/m²。僅需填寫覆寫項。B6 課程模式固定使用原始 1U。

## V24 · mission-driven ADCS, annual power and vehicle settings

V10、V11、V13 可選課程或目前任務。姿態與年發電採近圓軌道近似，使用高度、傾角、升交點、初始相位與曆元，非逐時 SGP4，IGRF 仍用課程固定地球與係數。熱分析使用任務高度與手動 β。課程 B6 固定 1U 與 600 km。主慣量為三個 kg·m² 對角元素。ADCS 的 rates 單位 °/s，torque 為 N·m，wheel 為 N·m·s，kp、kd 為 PD 增益，max、gain 可覆寫面板。V13 任務模式以衛星高度作為終點，載具參數含上級。

## V25 · unified validation and course error table

node test/validate.js 執行 A–D 與 test/run.cjs 的 B1–B10、決定性、守恆與單調性測試。core.cjs 提供 Node 無 DOM 的數值函式入口，HIL 共用此入口。操作說明列出固定案例實測快照，差值為結果減參考。B-dot 比較未飽和下首次降至 1 °/s 的時間，取樣 50 秒，達標後的殘餘速率可能隨相位振盪。

## V26 · custom WebAssembly SIL with typed firmware ABI

V16 數位分身面板允許載入本機獨立 WASM（1 MiB 以內），無外部匯入，Worker 最多 30 秒。韌體不隨任務儲存。tick(soc:i32, fill:i32, allow:i32) → i32，前兩項為整數百分比，回傳不得超出 allow，bit 0 拍攝、bit 1 下傳。僅使用可信檔案。內建示範韌體保留。
編譯範例需 LLVM 與 wasm-ld。執行 clang --target=wasm32 -nostdlib -O2 -Wl,--no-entry -Wl,--export=tick -o fw.wasm fw.c。GitHub 驗收編譯並比對七天步數。

## V27 · OL19 watchdog and emergency stop

範例固定方位 0–180°、仰角 0–90°、每軸最多 90°/s。有效 POINT 序號從 1 開始遞增，異常立即解除 PWM。WATCHDOG_MS 可在編譯時設為 300–1000 ms，預設 1000。分頁隱藏、關閉及斷線會嘗試送 STOP，已拔線時靠板端逾時。主機測試以假時鐘與模擬 Servo 執行同一份 .ino。PWM 解除並非機械煞車，實際斷線、限位與緊急停止仍須卸載實測，請先確認機構淨空、限位與獨立斷電。

## V28 · P.618 exceedance probabilities and deterministic module order

V14 年超越率使用百分數，範圍 0.001–5，雨率輸入維持 R₀.₀₁。回歸測試採 [ITU-Rpy P.618-14 驗證資料](https://github.com/inigodelportillo/ITU-Rpy/blob/master/test/test_data/618/ITURP618-14_A_rain.csv) 的 51.5°N、14.25 GHz 水平極化四組數值。V18 以固定課程 ISS TLE 驗證頻移。姿態、排程、電力與熱依 order 10、20、30 執行，任務工程標題依實際套用來源更新。

## V29 · requirements-driven orbit design and candidate ranking

V29 掃描高度、降交地方時與傾角，可用 FIREYE、單點或任務多點，依白天重訪、星下點 GSD 和交付時間排序。預設從 2024 夏至起算 30 天，並非全年保證。圓軌道 J2、45 秒球面近接插值，重訪含邊界；每次通過記一張，以 V9 位元率估計傳輸，延伸一天觀察。發電以天頂單板 0.01/0.03/0.12 m² 和 V9 效率估算；壽命採 V13 低軌近似。建立任務將所選軌道、目標和站台載入七天時間軸，詳細排程仍需另驗。

## V30 · ground-track repeat risk and orbit editor guidance

V30 與 V29 採 J2 節點日圈數，尋找 1–10 日近似週期。相位偏差小於 0.065 圈且同方向軌距大於幅寬加估計漂移才警告。編輯衛星以目前站台緯度與固定傾角篩查鄰近高度，V30 可改用目標點並逐高度重算 SSO。此為風險提示，另以 30 天幾何模擬評估重訪。

## V31 · FIFO delivery times, deadline accounting and export

V9 與 V31 將各拍攝步長視為一筆，初始存量優先送出，依鏈路可傳位元數插值完成時刻。統計中位、P95、最長延遲與分布，未送完、遺失另列。失敗比例包含超期未完成或資料損失，分母為全部拍攝筆數。V29 候選使用相同 FIFO 與統計函式，以每次目標通過一筆估算。V31 可移除其中一座地面站比較。

## V32 · integrated subsystem budgets and design margins

V32 依課程第 3 週的 6U 質量表與成熟度加成建立預算。質量及功率按設計階段建議下限判定。功率使用 V9 全窗口負載，課程取 V11 最低日均發電，任務取時間軸平均，另列實際負載。V14 以視場與站台最低仰角求邊緣斜距，取最低餘裕。資料含 V31 交付狀態。臨界倍率只比較成像線性增量對功率和每日容量的影響。V29 提供建立候選後直接開啟四表的入口，質量需依實際零件調整。

## V33 · sixteen weekly CubeSat labs and live benchmark comparisons

依 [CubeSat 課程](https://rhynow.github.io/cubesat-course/) 的 16 週主題設計練習。任務工程 → V33 選週次後自動核對固定案例，按載入會替換目前任務並開啟對應面板，請先儲存。每週含原教材連結、自我檢核與模型限制。A–D 及 B1–B10 差異以預設案例在 Worker 獨立計算，非即時操作 STK；練習時變更參數不會改寫基準。無標準答案週次保留探索練習。

## V34 都卜勒校時

任務工程選 V34。匯入同一次過境 UTC,rx_Hz 的載波追蹤 CSV（UTC 以 Z 結尾），選對地面站與衛星。示範資料從目前軌道合成，未連接硬體。以平均殘差估頻偏，再搜尋最佳時移，外推只供下一次接收參考。

## V35 南大西洋異常區與電子元件

任務工程 V35 使用固定地磁模型與地理範圍篩選弱場，並列出 UTC 區段。劑量為各區劑量率乘停留時間之和。以通量積分乘單顆有效截面及數量求期望翻轉數 λ，至少一次機率為 1−exp(−λ)。未內建粒子或屏蔽模型。

## V36 壽命與離軌目標

以任務時間為起算點，平均高度取半長軸減地球赤道半徑。近圓軌道依 da/dt = −ρ Cd A √(μa)/m 積分。密度沿用 V13，期末無推進、截面一次切換，年長 365.25 天。以三組密度比較期末高度、自然壽命與所需總截面。目標年限為可編輯假設。

## V37 軌道格式交換

任務工程 V37 可預覽及互轉單段 Earth UTC OEM KVN 與明列距離單位的 STK J2000 EphemerisTimePosVel。限 3 MB、10000 點。輸出 GMAT 初始狀態腳本、KML gx:Track 與 CZML，後兩者經緯度為度，高度以公尺表示。地理座標採 WGS84 橢球高，未修正大地水準面。TEME 匯入僅支援 OEM 與地理軌跡匯出。任務匯出將 TEME 視為日期平赤道系，忽略章動、極移及 UT1 差異。交換結果供視覺化和初步分析。

## V38 衛星詳細資料

點選地球上的衛星或清單名稱，即可看到日照和目前地面站的仰角。按「詳細資料」查閱軌道曆元、位置、軌道參數及未來 24 小時可見時窗。任務使用時間軸，全球追蹤使用畫面上的 UTC，常用衛星以開啟時刻為準。資訊以快照呈現，重新開啟即可更新。常用衛星點名稱可直接預覽，不必加入任務。原始 TLE 與國際編號只在 TLE 軌道提供。

## V39 衛星任務與規格

資料卡依 NORAD 編號提供內建八顆、INSAT-3DS、Meteor-M N2-3／N2-4 的中文任務介紹及來源。Starlink、OneWeb 按名稱提供星系背景，UNNE-1B 按名稱補充資訊。資料不代表即時健康狀態。開啟自動同步後，首次查看 TLE 詳情會讀取 Satvisor 的 SatNOGS 公開目錄，僅在本頁暫存，依編號在本機查找。查無紀錄時仍可使用軌道分析及外部檔案連結。模擬衛星不套用真實衛星介紹。
