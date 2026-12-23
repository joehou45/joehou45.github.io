# 台北小黃追緝
改作自 ezjones/cab-9-chase（MIT）。Vulkan 光追改為 Embree CPU 路徑追蹤，城市改為台北。

## Windows
需要 64 位元 Windows 10/11，以及支援 AVX2 的處理器（Intel 第 4 代 Core 或 AMD Ryzen 以後）。不需要獨立顯卡。

1. 解壓縮後按兩下 `test.bat`：算四張定格到 `test` 資料夾，確認能跑。
2. 按兩下 `film.bat`：算完整支影片並加上字幕與聲音，輸出 `taipei_cab_1280x720.mp4`。需要 ffmpeg（`winget install Gyan.FFmpeg`）。
   中途關掉預覽視窗就會停止，重跑會接著算。
3. 要 1080p 或更乾淨的畫面：`film.bat -Size 1920x1080 -Spp 4`。限制執行緒：`-Threads 8`（預設用全部）。

改了原始碼後按兩下 `build.bat` 重新編譯，第一次會自動下載編譯器與函式庫，不需要 Visual Studio。

## Linux
需要 g++、libembree-dev、libglm-dev、Open Image Denoise 2.x。
`OIDN=/path/to/oidn sh mk.sh && ./chase --no-window --size 1280x720 --spp 2 --no-encode --out film`

## 修改內容
地標在 src/landmarks.inl，擺放位置在 src/scene.cpp，鏡頭在 src/choreo.cpp，字幕在 cap.ass。
聲音 snd.wav 由 audio_dump.cpp 與 snd.py 產生；中文招牌字型 cjk.bin 由 atlas.py 產生。
bin 裡的 Embree、Open Image Denoise、oneTBB 授權見 bin/licenses。
