# OrbitLab 軌道任務分析

以繁體中文操作的靜態網頁。開啟打包後的 OrbitLab.html，或用靜態 Web 伺服器提供本目錄。單檔版內含所有影像與相依套件，無須後端或帳號。請使用近期版本的 Chrome、Edge、Safari 或 Firefox，並啟用 JavaScript。

## 開始使用

1. 按播放或拖曳底部 UTC 時間軸。預設任務從 2026-12-14 00:00 UTC 開始，長度 12 小時，畫面停在 02:00。所有內建軌道均為合成示範，站址也僅供示範。
2. 在任務物件按加號，可加入自訂衛星、Walker Delta 星座、地面站或 TLE。匯入 TLE 時，會加入目前任務並跳至第一筆曆元，匯入後請核對時間範圍。看不到物件時按左上角的面板按鈕。
3. 選衛星與地面站，按鉛筆調整參數。通聯分析可選過站、定位峰值、計算簡化鏈路餘裕。任務報表含星曆、地面站比較、星間最近距離與地影。覆蓋分析可切換單星及所有顯示中的衛星。
4. 下載 JSON 保存任務，匯出 CSV 供試算表分析。瀏覽器本機存檔依裝置和來源分開。重設範例只重設工作階段。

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
