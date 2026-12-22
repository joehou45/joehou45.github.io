# 文鳥 3D 模型（寫實版）

兩隻文鳥（灰文鳥、白文鳥）的 Blender 模型，依照實拍照片重建比例、羽毛、眼睛、喙與腳。

![算圖](renders/render_front.png)

## 動畫版

可以跳、飛、啄食、洗澡的版本：`model/java_sparrows_animated.blend`（39 個動作、10 個場景，需 Blender 5.3）。說明見 [README_animated.md](README_animated.md)，預覽影片：[java_sparrows_preview.mp4](renders/java_sparrows_preview.mp4)。

## 檔案

| 路徑 | 內容 |
|---|---|
| `model/java_sparrows_realistic.blend` | 最新版模型（v4）：鼻孔、臉頰、眼睛修正後 |
| `reference/photo.jpg` | 比對用的實拍照片 |
| `reference/white_detail_original.blend` | 原始簡易模型（也保留在新檔的隱藏群組「ORIGINAL (hidden)」裡） |
| `renders/` | 正式圖、與照片的頭部/眼睛/鼻頰對照圖 |
| `scripts/build.py` | 從原始檔與照片重建整個場景的腳本 |
| `scripts/render.py` | 多角度算圖 |

## 使用

- 用 Blender 4.x 以上開啟 `model/java_sparrows_realistic.blend`，切到「算繪」（Rendered）模式或按 F12 才看得到眼睛反光。
- 羽毛是曲線（每隻約 48 萬根），視窗轉動會卡時可先隱藏名稱結尾為「plumage」的物件。
- 羽毛是曲線而非實體網格，這個檔適合算圖，不能直接 3D 列印。

## 執行建模腳本

腳本把 Blender 當 Python 套件（`bpy`）使用，不需要開 Blender。

1. 準備 **Python 3.13**（`bpy` 5.3.1 只支援 3.13）。
2. 建虛擬環境並安裝套件：

   macOS / Linux
   ```bash
   cd java-sparrow
   python3.13 -m venv .venv
   source .venv/bin/activate
   pip install bpy==5.3.1 numpy scipy scikit-image opencv-python-headless
   ```
   Windows（PowerShell）
   ```powershell
   cd java-sparrow
   py -3.13 -m venv .venv
   .venv\Scripts\Activate.ps1
   pip install bpy==5.3.1 numpy scipy scikit-image opencv-python-headless
   ```
3. 執行：
   ```bash
   python scripts/build.py        # 羽毛密度預設 1；快速試跑可用 0.5
   ```
   - 讀 `reference/` 的原始模型與照片，輸出到 `model/java_sparrows_realistic.blend`（**會覆蓋**現有檔案）。
   - 雙核心 CPU 約需數分鐘，大部分花在羽毛。
4. 算圖檢查（選用）：
   ```bash
   python scripts/render.py model/java_sparrows_realistic.blend renders/check photo,grey,white 1200 32
   ```
   參數：模型檔、輸出前綴、視角、寬度、取樣數。視角可用 `photo` `grey` `white` `sideL` `sideR` `back` `feet` `top`。

> 不能在 Blender 裡用「執行腳本」或 `blender -b -P build.py` 跑：內建 Python 沒有 scipy／scikit-image，命令列參數也會讓羽毛密度讀錯。

## 製作方式

整個模型由 Python 腳本程序化生成，沒有手動雕塑。核心做法是先還原照片的相機，把照片上量到的位置換算成 3D，再反覆算圖與照片比對修正。

1. **檢查原檔**：從四個方向算圖原始 .blend（由球體、圓錐拼成），原檔保留在隱藏群組中。
2. **還原照片相機**：推算拍攝時的焦距、距離、高度與傾斜角，建成 Blender 相機，讓照片任一像素都能換成 3D 射線。眼、喙、腳的位置都是在照片上量像素座標再投影回去。
3. **身體與頭部**：以距離場描述外形，身體、胸、頸、頭、尾、翅根為橢球或圓錐並平滑融合，再用 marching cubes 轉成網格，作為羽毛下的皮膚。
4. **喙**：上下喙分開沿輪廓放樣。額頭到喙尖的弧線、嘴線、下緣與羽毛邊界皆由照片描出，使喙與頭接成不凹陷的連續曲線；紅到淡粉的漸層用頂點色，鼻孔直接刻在上喙。
5. **眼睛**：依照片放大後的輪廓建形。眼瞼順著頭部曲面長出，眼球表面擬合眼瞼開口並加上透明角膜弧面；兩盞斜放的「窗光」製造眼神反光。
6. **羽毛**：在皮膚上均勻撒點作為每片羽毛位置，方向由流向場決定（頭部由喙往後、身體往下往後、近尾部順尾）。每片羽毛拆成一扇羽枝曲線，每隻約 48 萬根；顏色依部位決定（灰鳥黑頭頂、照片描出的白頰邊界等），光影使用整片羽毛的方向，因此看起來滑順。
7. **翅膀與尾巴**：初級、次級飛羽、覆羽、尾羽皆為有羽軸與弧度的薄片，自動貼合身體曲面。
8. **臉頰**：由臉頰輪廓算距離圖，內側鼓起、下緣壓出柔和凹線，疊加到形狀上，是真正的立體起伏。
9. **腳**：沿平滑曲線長出管狀的腿與腳趾，順平台邊緣彎下，並加入鱗片、關節、爪與後趾。
10. **場景**：黑色亮面平台、深色木紋背景、種子屑、燈光、景深與 AgX 色彩管理；照片設為相機背景參考圖。
11. **比對與修正**：每次修改都從照片角度算圖並疊上照片輪廓、將頭部與眼睛放大與照片並排加格線比對，並從側、背、正面檢查，再調參數重建，前後約十多輪。

