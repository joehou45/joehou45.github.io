# 文鳥 3D 模型（寫實版）

兩隻文鳥（灰文鳥、白文鳥）的 Blender 模型，依照實拍照片重建比例、羽毛、眼睛、喙與腳。

![算圖](renders/render_front.png)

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

## 重建

```bash
pip install bpy numpy scipy scikit-image opencv-python-headless
python scripts/build.py          # 產生 model/java_sparrows_realistic.blend
python scripts/render.py model/java_sparrows_realistic.blend renders/check photo 1600 40
```
