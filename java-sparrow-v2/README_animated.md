# 文鳥動畫模型 V2

[觀看雙鳥互動與原版場景集](https://joehou45.github.io/java-sparrow-v2/) · [下載新版 MP4](https://joehou45.github.io/java-sparrow-v2/renders/duet.mp4) · [下載 Blender 專案](https://joehou45.github.io/java-sparrow-v2/#model)

[![兩隻文鳥在黑色平台上輕碰鳥喙](renders/duet.jpg)](https://joehou45.github.io/java-sparrow-v2/renders/duet.mp4)

**取得完整模型**

在播放頁點「下載 Blender 專案」，瀏覽器會合併 11 個分段並驗證 SHA-256。若已下載整個目錄，在 java-sparrow-v2 執行 `python model/assemble.py` 即可離線產生 `model/java_sparrows_animated.blend`，只需 Python 3。請勿直接用 Blender 開啟單一分段。

新版開檔後從「1 照片平台」開始。預覽為第 117 至 330 格，30 fps，約 7.13 秒，無聲。影片採用較低的羽毛密度與取樣數，專案保留完整的算圖設定。

| 時間軸 | 動作 |
|---|---|
| 124–142 | 白鳥蓄力、轉身跳近、落地緩衝 |
| 151–207 | 灰鳥先探身，兩鳥分別於第 169 和 182 格輕碰，短暫分開再收回 |
| 216–264 | 四次高度與間隔不同的求偶跳躍 |
| 271–331 | 灰鳥分兩段鳴唱，白鳥在尾段回應 |

短暫停頓按實際長度安排呼吸和視線，避免在幾格內播完整套張望。天空場景也已錯開兩隻鳥的拍翅節奏。

平台的兩段「探喙」「回應」是配合該場景站位產生的 NLA 片段。若要改變站距或朝向，請在建置腳本修改站位後重建，並重新檢查接觸。單獨使用動作 23 不會自動偵測另一隻鳥。

`model/java_sparrows_animated.blend`：兩隻可動的文鳥、29 個動作、7 個場景，都在同一個檔案裡。

需要 **Blender 5.3**（檔案由 5.3.1 產生，未在其他版本測試）。

## 看現成場景

右上角的場景選單切換，按空白鍵播放，按 F12 算圖。

| 場景 | 內容 |
|---|---|
| 0 動作展示 | 兩隻鳥依序做完所有動作，時間軸上的標記是動作名稱 |
| 1 照片平台 | 原照片的黑色平台：靠近、碰嘴、求偶舞、唱歌 |
| 2 花枝 | 灰鳥飛進來停在花枝上，側移靠近、伸展 |
| 3 書桌 | 灰鳥吃小米，白鳥從書堆飛下來一起吃 |
| 4 庭院 | 跳著走、啄食、喝水、抖毛、飛走 |
| 5 天空飛行 | 兩隻並肩飛過稻田 |
| 6 洗澡 | 依實拍影片：泡水、潛頭拍水、濺水拍翅、站上盒邊抖水 |

## 動作清單

| 站立 | 飛行 | 洗澡 | 休息與互動 |
|---|---|---|---|
| 01 待機 ↻ | 12 飛行循環 ↻ | 24 泡水 ↻ | 18 鳴唱 ↻ |
| 02 張望 ↻ | 13 懸停 ↻ | 25 潛頭拍水 ↻ | 19 求偶舞 ↻ |
| 03 歪頭 | 14 滑翔 ↻ | 26 濺水拍翅 ↻ | 20 睡覺 ↻ |
| 04 原地跳 ↻ | 15 收翅彈射 | 27 蹲進水裡 | 21 打瞌睡 |
| 05 往前跳 | 16 起飛 | 28 從水裡站起 | 22 站著拍翅 |
| 06 側移 | 17 降落 | | 23 碰嘴 |
| 07 啄食 ↻ | | | 29 睡醒 |
| 08 喝水 ↻ | | | |
| 09 理毛 ↻ | | | |
| 10 伸展 | | | |
| 11 抖毛 | | | |

↻ 可循環。可以直接相接的順序：

- 站立類動作都從同一個站姿開始和結束，任意相接。
- 16 起飛 → 12／14／15 → 17 降落
- 27 蹲進水裡 → 24／25／26 → 28 從水裡站起
- 21 打瞌睡 → 20 睡覺 → 29 睡醒

## 在別的檔案重複使用

1. File → Append，選這個檔，進 `Collection`，選 `Grey Java sparrow` 或 `White Java sparrow`（沒有括號的那兩個）。
2. 再 Append 一次，進 `Action`，選要用的動作。
3. 選鳥的 `RIG` 物件，在 NLA 編輯器把動作排成片段。

要第三隻、第四隻，請**再 Append 一次**，不要用 Shift+D 複製：滑桿的節點是每隻鳥獨立的，複製出來的會跟著原本那隻動。

## 滑桿（選 RIG 物件 → 物件屬性 → Custom Properties）

| 名稱 | 作用 |
|---|---|
| `spread_L` `spread_R` | 左右翅膀展開 |
| `tail_fan` | 尾羽張開 |
| `blink` | 閉眼 |
| `fluff` | 蓬毛 |
| `grip` | 腳趾抓握樹枝，動作不會改到它 |
| `feather_density` | 視窗裡顯示多少羽毛，算圖永遠是 100%；播放卡就調低 |

## 手動擺姿勢

Pose Mode 裡只要動「控制骨」：`body` `neck` `head` `jaw` `tail` `wing_root.L/R` `foot_ctrl.L/R`。腳是 IK，移動身體時腳會留在原地。

移動位置有兩種方式：場景裡的鳥用物件的 `路徑 …` 動作移動；05 和 06 動作本身帶位移，播完要把物件往前移 1.1 或往左移 0.4 單位。

比例：1 單位約等於真實的 5.5 公分。

## 重新產生

```bash
pip install bpy==5.3.1 numpy scipy scikit-image opencv-python-headless   # Python 3.13
python scripts/animated/build_animated.py          # 羽毛密度預設 0.6
```

| 檔案 | 內容 |
|---|---|
| `common.py` | 材質、網格工具 |
| `geo.py` | 鳥的外形，每片飛羽都有收翅與展翅兩種形狀 |
| `rig.py` | 骨架、滑桿、羽毛跟隨皮膚 |
| `actions.py` | 29 個動作 |
| `scenes.py` | 場景工具、動作編排、水面與水花 |
| `birds.py` | 組合兩隻鳥 |
| `build_animated.py` | 7 個場景，輸出檔案 |


## 驗證與預覽

在 java-sparrow-v2 目錄執行以下命令。測試會檢查 29 個動作資產、7 個場景的起始／中段／結尾骨架矩陣，以及平台第 117 格至結尾的喙尖間距。這項檢查只涵蓋這個站位的左右分離與喙尖距離。

```bash
python scripts/animated/check_motion.py model/java_sparrows_animated.blend
python scripts/animated/build_animated.py 0.13 model/preview.blend
python scripts/animated/preview.py model/preview.blend renders/frames_v2
ffmpeg -framerate 30 -start_number 117 -i renders/frames_v2/%04d.png -frames:v 214 -c:v libx264 -crf 15 -pix_fmt yuv420p -movflags +faststart renders/duet.mp4
```

預覽腳本會跳過現有影格。若更改動畫，請改用新的空目錄。
