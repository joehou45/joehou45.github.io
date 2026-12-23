# 算出整支影片，再加上字幕與聲音。中斷後重跑會從停下的地方接著算。
param([string]$Size = '1280x720', [int]$Spp = 2, [int]$Threads = 0, [switch]$Test)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$exe = Join-Path $PSScriptRoot 'bin\chase.exe'
if (-not (Test-Path $exe)) { throw '找不到 bin\chase.exe，請先執行 build.ps1' }
foreach ($n in 'msvcp140.dll', 'vcruntime140.dll', 'vcruntime140_1.dll') {
    if (-not (Test-Path (Join-Path $env:SystemRoot "System32\$n"))) { throw "缺少 $n，請先安裝 Microsoft Visual C++ 可轉散發套件：https://aka.ms/vs/17/release/vc_redist.x64.exe" }
}
if ($Test) {   # 只算四張定格，確認能跑
    & $exe --no-window --size $Size --spp $Spp --threads $Threads --out test --still 2 --still 15.2 --still 25.2 --still 30
    if ($LASTEXITCODE -ne 0) { throw "算圖失敗（代碼 $LASTEXITCODE）" }
    Write-Host '完成，圖片在 test 資料夾'; return
}
$ff = Get-Command ffmpeg -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $ff) { throw '找不到 ffmpeg。請先執行：winget install Gyan.FFmpeg，再開新的視窗重跑' }
$out = "film_${Size}_${Spp}spp"
& $exe --size $Size --spp $Spp --threads $Threads --no-encode --out $out
if ($LASTEXITCODE -ne 0) { throw "算圖失敗（代碼 $LASTEXITCODE）" }
$have = @(Get-ChildItem "$out/frames" -Filter 'frame_*.png').Count
if ($have -lt 900) { Write-Host "已算 $have / 900 格，重跑一次會接著算"; return }
$mp4 = "taipei_cab_$Size.mp4"
& $ff.Source -hide_banner -loglevel error -y -framerate 24 -i "$out/frames/frame_%05d.png" -i snd.wav `
    -vf "subtitles=cap.ass:force_style='Fontname=Microsoft JhengHei',scale=out_color_matrix=bt709" `
    -c:v libx264 -preset slow -crf 15 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 `
    -c:a aac -b:a 256k -shortest -movflags +faststart $mp4
if ($LASTEXITCODE -ne 0) { throw 'ffmpeg 合成失敗，圖檔仍保留' }
Write-Host "完成：$mp4"
