# 在 Windows 重新編譯 bin\chase.exe。不需要 Visual Studio，也不需要系統管理員權限。
# 第一次執行會把編譯器與函式庫下載到 .deps（約 300 MB）。
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Set-Location $PSScriptRoot
$gh = 'https://github.com'
$deps = @(
    @{ dir = 'llvm';   url = "$gh/mstorsjo/llvm-mingw/releases/download/20250910/llvm-mingw-20250910-ucrt-x86_64.zip" }
    @{ dir = 'embree'; url = "$gh/RenderKit/embree/releases/download/v4.4.0/embree-4.4.0.x64.windows.zip" }
    @{ dir = 'oidn';   url = "$gh/RenderKit/oidn/releases/download/v2.3.3/oidn-2.3.3.x64.windows.zip" }
    @{ dir = 'glm';    url = "$gh/g-truc/glm/releases/download/1.0.1/glm-1.0.1-light.zip" }
)
New-Item -ItemType Directory -Force .deps, .obj, bin | Out-Null
foreach ($d in $deps) {
    $to = Join-Path '.deps' $d.dir
    if (Test-Path "$to\ok") { continue }
    Write-Host "下載 $($d.dir) ..."
    Invoke-WebRequest -UseBasicParsing $d.url -OutFile "$to.zip"
    if (Test-Path $to) { Remove-Item -Recurse -Force $to }
    Expand-Archive "$to.zip" $to
    Remove-Item "$to.zip"
    Set-Content "$to\ok" 'ok'
}
$cxx    = (Get-ChildItem .deps\llvm\*\bin\x86_64-w64-mingw32-clang++.exe | Select-Object -First 1).FullName
$oidn   = (Get-ChildItem .deps\oidn -Directory | Select-Object -First 1).FullName
$embree = (Resolve-Path .deps\embree).Path
$glm    = (Resolve-Path .deps\glm).Path
$flags = @('-std=c++20', '-O3', '-march=x86-64-v3', '-ffast-math', '-fno-finite-math-only', '-DHAVE_OIDN', '-w',
           '-isystem', 'third_party/stb', '-isystem', $glm, '-isystem', "$embree\include", '-isystem', "$oidn\include")
$objs = @()
foreach ($f in 'src/main', 'src/post', 'src/scene', 'src/choreo', 'src/city', 'src/vehicles', 'src/mesh', 'eng/render') {
    $o = '.obj/' + (Split-Path $f -Leaf) + '.o'
    Write-Host "編譯 $f.cpp"
    & $cxx @flags -c "$f.cpp" -o $o
    if ($LASTEXITCODE -ne 0) { throw "$f.cpp 編譯失敗" }
    $objs += $o
}
& $cxx -static @objs -o bin\chase.exe "$oidn\lib\OpenImageDenoise.lib" "$embree\lib\embree4.lib" -lshell32 -lgdi32 -luser32
if ($LASTEXITCODE -ne 0) { throw '連結失敗' }
foreach ($n in 'OpenImageDenoise', 'OpenImageDenoise_core', 'OpenImageDenoise_device_cpu', 'tbb12', 'tbbbind', 'tbbbind_2_0', 'tbbbind_2_5') { Copy-Item "$oidn\bin\$n.dll" bin }
Copy-Item "$embree\bin\embree4.dll" bin
Copy-Item cjk.bin bin
Write-Host '完成：bin\chase.exe'
