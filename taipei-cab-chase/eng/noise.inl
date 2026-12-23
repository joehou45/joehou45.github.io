// Value noise over the eight lattice corners: AVX-512 (two octaves at once) or AVX2, chosen at compile time.
static inline vec3 fade(vec3 f) { return f * f * (3.f - 2.f * f); }
#ifdef __AVX512F__
static inline __m512i hmix(__m512i h) { h = _mm512_xor_si512(h, _mm512_srli_epi32(h, 15)); h = _mm512_mullo_epi32(h, _mm512_set1_epi32(0x2c1b3c6d)); return _mm512_xor_si512(h, _mm512_srli_epi32(h, 12)); }
static const __m512i CX = _mm512_setr_epi32(0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1), CY = _mm512_setr_epi32(0,0,1,1,0,0,1,1,0,0,1,1,0,0,1,1), CZ = _mm512_setr_epi32(0,0,0,0,1,1,1,1,0,0,0,0,1,1,1,1);
static inline __m512i lattice(vec3 a, vec3 b) {  // corners of a in the low half, of b in the high half
    auto two = [](float x, float y) { return _mm512_mask_set1_epi32(_mm512_set1_epi32(int(x)), 0xff00, int(y)); };
    __m512i x = _mm512_add_epi32(two(a.x, b.x), CX), y = _mm512_add_epi32(two(a.y, b.y), CY), z = _mm512_add_epi32(two(a.z, b.z), CZ);
    __m512i h = _mm512_xor_si512(_mm512_mullo_epi32(x, _mm512_set1_epi32(0x8da6b343)), _mm512_xor_si512(_mm512_mullo_epi32(y, _mm512_set1_epi32(0xd8163841)), _mm512_mullo_epi32(z, _mm512_set1_epi32(0xcb1ab31f))));
    return hmix(h);
}
static inline __m512 weights(vec3 f, vec3 g) {
    auto w = [](float a, float b, __m512i c) { __m512 t = _mm512_mask_blend_ps(0xff00, _mm512_set1_ps(a), _mm512_set1_ps(b)); return _mm512_mask_sub_ps(t, _mm512_cmpeq_epi32_mask(c, _mm512_setzero_si512()), _mm512_set1_ps(1), t); };
    return _mm512_mul_ps(w(f.x, g.x, CX), _mm512_mul_ps(w(f.y, g.y, CY), w(f.z, g.z, CZ)));
}
static inline __m512 unit(__m512i h) { return _mm512_mul_ps(_mm512_cvtepi32_ps(_mm512_srli_epi32(h, 8)), _mm512_set1_ps(1.f / 16777216.f)); }
static inline vec3 noise3(vec3 p) {
    vec3 i = floor(p), f = fade(p - i); __m512i h = lattice(i, i); __m512 w = weights(f, f); __m512i h2 = hmix(_mm512_mask_add_epi32(h, 0xffff, h, _mm512_set1_epi32(0x5bd1e995)));
    __m512 a = _mm512_mul_ps(unit(h), w), b = _mm512_mul_ps(unit(h2), w);
    return {_mm512_mask_reduce_add_ps(0xff, a), _mm512_mask_reduce_add_ps(0xff, b), _mm512_mask_reduce_add_ps(0xff, _mm512_mul_ps(unit(hmix(_mm512_add_epi32(h2, _mm512_set1_epi32(0x1b873593)))), w))};
}
static inline float noise(vec3 p) { vec3 i = floor(p), f = fade(p - i); return _mm512_mask_reduce_add_ps(0xff, _mm512_mul_ps(unit(lattice(i, i)), weights(f, f))); }
static inline float fbm(vec3 p, int oct) {
    float s = 0, n = 0, a = .5f; for (int k = 0; k < oct; k += 2) {
        vec3 q = p * 2.03f + 17.1f, i = floor(p), j = floor(q), f = fade(p - i), g = fade(q - j); __m512 v = _mm512_mul_ps(unit(lattice(i, j)), weights(f, g));
        s += a * _mm512_mask_reduce_add_ps(0xff, v); n += a; a *= .5f; if (k + 1 < oct) { s += a * _mm512_mask_reduce_add_ps(0xff00, v); n += a; a *= .5f; } p = q * 2.03f + 17.1f;
    } return s / n;
}
#else
// Same hash and weights eight lanes at a time: identical pattern, any CPU with AVX2.
static inline __m256i hmix(__m256i h) { h = _mm256_xor_si256(h, _mm256_srli_epi32(h, 15)); h = _mm256_mullo_epi32(h, _mm256_set1_epi32(0x2c1b3c6d)); return _mm256_xor_si256(h, _mm256_srli_epi32(h, 12)); }
static inline __m256i lattice(vec3 a) {
    __m256i x = _mm256_add_epi32(_mm256_set1_epi32(int(a.x)), _mm256_setr_epi32(0,1,0,1,0,1,0,1)), y = _mm256_add_epi32(_mm256_set1_epi32(int(a.y)), _mm256_setr_epi32(0,0,1,1,0,0,1,1)), z = _mm256_add_epi32(_mm256_set1_epi32(int(a.z)), _mm256_setr_epi32(0,0,0,0,1,1,1,1));
    return hmix(_mm256_xor_si256(_mm256_mullo_epi32(x, _mm256_set1_epi32(int(0x8da6b343u))), _mm256_xor_si256(_mm256_mullo_epi32(y, _mm256_set1_epi32(int(0xd8163841u))), _mm256_mullo_epi32(z, _mm256_set1_epi32(int(0xcb1ab31fu))))));
}
static inline __m256 weights(vec3 f) {
    __m256 x = _mm256_blend_ps(_mm256_set1_ps(1 - f.x), _mm256_set1_ps(f.x), 0xaa), y = _mm256_blend_ps(_mm256_set1_ps(1 - f.y), _mm256_set1_ps(f.y), 0xcc), z = _mm256_blend_ps(_mm256_set1_ps(1 - f.z), _mm256_set1_ps(f.z), 0xf0);
    return _mm256_mul_ps(x, _mm256_mul_ps(y, z));
}
static inline __m256 unit(__m256i h) { return _mm256_mul_ps(_mm256_cvtepi32_ps(_mm256_srli_epi32(h, 8)), _mm256_set1_ps(1.f / 16777216.f)); }
static inline float hsum(__m256 v) { __m128 s = _mm_add_ps(_mm256_castps256_ps128(v), _mm256_extractf128_ps(v, 1)); s = _mm_add_ps(s, _mm_movehl_ps(s, s)); return _mm_cvtss_f32(_mm_add_ss(s, _mm_movehdup_ps(s))); }
static inline vec3 noise3(vec3 p) {
    vec3 i = floor(p), f = fade(p - i); __m256 w = weights(f); __m256i h = lattice(i), h2 = hmix(_mm256_add_epi32(h, _mm256_set1_epi32(0x5bd1e995))), h3 = hmix(_mm256_add_epi32(h2, _mm256_set1_epi32(0x1b873593)));
    return {hsum(_mm256_mul_ps(unit(h), w)), hsum(_mm256_mul_ps(unit(h2), w)), hsum(_mm256_mul_ps(unit(h3), w))};
}
static inline float noise(vec3 p) { vec3 i = floor(p), f = fade(p - i); return hsum(_mm256_mul_ps(unit(lattice(i)), weights(f))); }
static inline float fbm(vec3 p, int oct) { float s = 0, n = 0, a = .5f; for (int k = 0; k < oct; k++) { s += a * noise(p); n += a; a *= .5f; p = p * 2.03f + 17.1f; } return s / n; }
#endif
