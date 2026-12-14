# OrbitLab V8 軌道任務分析

以繁體中文操作的靜態網頁。開啟打包後的 OrbitLab.html，或用靜態 Web 伺服器提供本目錄。單檔版內含所有影像與相依套件，無須後端或帳號。請使用近期版本的 Chrome、Edge、Safari 或 Firefox，並啟用 JavaScript。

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

