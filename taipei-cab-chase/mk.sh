#!/bin/sh
# Linux build. OIDN=/path/to/oidn-2.x ARCH=native|x86-64-v3 sh mk.sh
cd "$(dirname "$0")" || exit 1
O=${OIDN:?set OIDN to the unpacked Open Image Denoise folder}
F="-std=c++20 -O3 -march=${ARCH:-native} -ffast-math -fno-finite-math-only -DHAVE_OIDN -w -isystem third_party/stb -I$O/include"
mkdir -p o; rm -f o/*.o chase
for f in src/main src/post src/scene src/choreo src/city src/vehicles src/mesh eng/render; do echo "$f"; done |
  xargs -P"$(nproc)" -I{} sh -c '${CXX:-g++} '"$F"' -c {}.cpp -o o/$(basename {}).o' || exit 1
${CXX:-g++} o/*.o -o chase -L"$O/lib" -Wl,-rpath,"$O/lib" -lOpenImageDenoise -lembree4 -lpthread
