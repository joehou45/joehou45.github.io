// Procedural PBR materials. Ids mirror enum Mat in src/mesh.h.
const uint M_CONCRETE=0, M_PANEL=1, M_BRICK=2, M_WINDOW=3, M_CURTAIN=4, M_SHOP=5, M_ROAD=6, M_SIDEWALK=7, M_ROOF=8,
 M_DARKMETAL=9, M_RUSTMETAL=10, M_CHROME=11, M_RUBBER=12, M_BLACK=13, M_PAINT=14, M_CABPAINT=15, M_COPPAINT=16,
 M_CARGLASS=17, M_CLEARGLASS=18, M_HEADLIGHT=19, M_TAILLIGHT=20, M_THRUSTER=21, M_LAMP=22, M_NEON=23, M_SCREEN=24,
 M_TAXISIGN=25, M_PLATE=26, M_BEACON=27, M_LEDSTRIP=28, M_SEAT=29, M_SKIN=30, M_CLOTH=31, M_STROBE_R=32, M_STROBE_B=33,
 M_DASH=34, M_AMBERLIGHT=35, M_UMBRELLA=36, M_SIGNAL=37, M_MARBLE=38, M_BLUETILE=39, M_GOLDTILE=40, M_REDTILE=41, M_LACQUER=42, M_REDBRICK=43, M_STONE=44, M_WARMGLOW=45, M_LANTERN=46, M_LEDWHITE=47, M_LED101=48, M_GREENGLASS=49, M_WHEEL=50, M_TRAIN=51, M_LEAF=52, M_ALU=53, M_DOME=54, M_STEEL=55, M_TIN=56, M_TILEWALL=57;

struct Surf {
    vec3 N;  vec3 Nc;              // base-layer and coat (water / clearcoat) shading normals
    vec3 base; float rough; float metal;
    float coat; float coatRough;
    vec3 emit;                     // seen by every ray
    vec3 emitL;                    // also present in the light list: seen by camera and glossy rays only
};

uvec3 pcg3(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 hash33(ivec3 p) { return vec3(pcg3(uvec3(p)) >> 8u) * (1.0f / 16777216.0f); }
float hash31(ivec3 p) { return hash33(p).x; }
vec3 hash32(vec2 p, uint s) { return hash33(ivec3(ivec2(floor(p)), int(s))); }
#include "noise.inl"
vec3 bump(vec3 N, vec3 p, float k) { return normalize(N + (noise3(p) - 0.5f) * k); }

// ---- neon stroke text -------------------------------------------------
float glyphDist(uint g, vec2 p) {
    float d = 9.0f;
    for (int i = 0; i < GLYPH_SEGS; i++) {
        vec4 s = glyphs[g * GLYPH_SEGS + i]; if (s.x < -1.0f) break;
        vec2 a = p - s.xy(), b = s.zw() - s.xy(); d = min(d, length(a - b * clamp(dot(a, b) / max(dot(b, b), 1e-5f), 0.0f, 1.0f)));
    }
    return d;
}
static inline float cjkDist(uint g, vec2 p) {  // p in a 8 x 8 cell; signed distance, 0.6 on the outline
    vec2 q = p * 8.0f - 0.5f; ivec2 i(floor(q)); if (i.x < 0 || i.y < 0 || i.x > 62 || i.y > 62 || int(g) >= cjkN) return 9.0f; q = fract(q); const uint8_t* t = cjk + size_t(g) * 4096 + i.y * 64 + i.x;
    return 0.6f + (mix(mix(float(t[0]), float(t[1]), q.x), mix(float(t[64]), float(t[65]), q.x), q.y) - 128.0f) / 128.0f;
}
float textDist(uint word, vec2 uv, float aspect) {  // distance in glyph units (letters are 4 x 6, characters 8 x 8)
    uint n = words[word * WORD_LEN]; bool han = words[word * WORD_LEN + 1u] >= 64u; vec2 cell = han ? vec2(8.2f, 8.2f) : vec2(5.6f, 8.0f), p; float idx;
    if (aspect >= 1.0f) {
        vec2 dim = vec2(aspect, 1.0f), need = vec2(float(n) * cell.x + 0.8f, han ? 9.4f : 8.6f); float s = max(need.x / dim.x, need.y / dim.y);
        p = (uv - 0.5f) * dim * s + vec2(float(n) * cell.x * 0.5f, 4.0f); idx = floor(p.x / cell.x); p.x -= idx * cell.x;
    } else {
        vec2 dim = vec2(1.0f, 1.0f / aspect), need = vec2(han ? 9.4f : 6.4f, float(n) * cell.y + 0.8f); float s = max(need.x / dim.x, need.y / dim.y);
        p = (uv - 0.5f) * dim * s + vec2(han ? 4.0f : 2.8f, float(n) * cell.y * 0.5f); float r = floor(p.y / cell.y); p.y -= r * cell.y; idx = float(n) - 1.0f - r;
    }
    if (idx < 0.0f || idx >= float(n)) return 9.0f; uint g = words[word * WORD_LEN + 1u + uint(idx)];
    return han ? cjkDist(g - 64u, p) : glyphDist(g, p - vec2(0.8f, 1.0f));
}

// ---- lit rooms behind windows ------------------------------------------
vec3 room(vec2 uv, vec3 d, float depth, uint seed, float litP, bool office) {
    vec2 cell = floor(uv), f = fract(uv); vec3 h = hash32(cell, seed), hf = hash32(vec2(floor(cell.x / 41.0f), cell.y), seed + 77u);
    float on = office ? (hf.x < litP ? step(h.x, 0.86f) : step(h.x, 0.07f)) : step(h.x, litP);
    vec3 warm = mix(vec3(1.0f, 0.56f, 0.24f), vec3(1.0f, 0.76f, 0.47f), h.y), cool = mix(vec3(0.72f, 0.88f, 1.0f), vec3(0.85f, 1.0f, 0.90f), h.y);
    vec3 col = office ? mix(cool, warm, step(0.72f, hf.y)) : mix(warm, cool, step(0.80f, h.z)); if (!office && h.y > 0.955f) col = vec3(1.0f, 0.16f, 0.42f);
    float power = on * mix(0.40f, 2.1f, h.z * h.z) + 0.004f;
    d.z = max(d.z, 1e-3f);
    vec3 dd = vec3(d.x, d.y, d.z / depth), t3 = vec3((d.x > 0.0f ? 1.0f - f.x : f.x) / max(abs(d.x), 1e-4f), (d.y > 0.0f ? 1.0f - f.y : f.y) / max(abs(d.y), 1e-4f), 1.0f / dd.z);
    float t = min(t3.x, min(t3.y, t3.z)); vec3 q = vec3(f, 0.0f) + dd * t; vec3 c;
    vec3 wall = mix(vec3(0.75f), vec3(h.z, h.x, h.y), 0.25f);
    if (t == t3.z) { c = wall * 0.75f; vec2 g = abs(fract(q.xy() * vec2(2.0f, 1.0f) + h.xy()) - 0.5f); if (g.x < 0.17f && abs(q.y - 0.55f) < 0.16f) c *= mix(vec3(0.25f), vec3(h.y, h.z, h.x), 0.6f); if (h.x * 7.0f - floor(h.x * 7.0f) > 0.6f && abs(q.x - h.z) < 0.16f && q.y < 0.72f) c *= 0.15f; }
    else if (t == t3.y) c = d.y > 0.0f ? wall * 0.6f + step(abs(q.x - 0.5f), 0.28f) * step(abs(q.z - 0.45f), 0.13f) * 5.0f : wall * vec3(0.35f, 0.27f, 0.22f);
    else c = wall * 0.6f;
    c *= 1.0f - 0.45f * q.z;
    float tf = 0.45f / dd.z; vec2 fp = f + d.xy() * tf;  // furniture and people as silhouettes mid-room
    if (tf < t && fp.x > 0.0f && fp.x < 1.0f) {
        float top = 0.20f + 0.16f * hash31(ivec3(int(fp.x * 5.0f), ivec2(cell))); if (fp.y < top) c = wall * 0.12f;
        vec2 pp = vec2(fp.x - 0.2f - 0.6f * h.x, fp.y); if (h.y > 0.6f && (length((pp - vec2(0, 0.55f)) * vec2(1.0f, 1.2f)) < 0.055f || (abs(pp.x) < 0.085f && pp.y < 0.49f))) c = vec3(0.03f);
    }
    float bl = h.z * 5.0f - floor(h.z * 5.0f);  // curtains and blinds
    if (!office && bl < 0.30f) c = mix(c, vec3(0.55f) * (0.7f + 0.3f * sin(f.x * 70.0f + 3.0f * sin(f.x * 9.0f))), step(abs(f.x - 0.5f), 0.5f) * step(0.14f + bl * 0.6f, abs(f.x - 0.5f)) * 0.95f);
    else if (bl > 0.62f && f.y > 1.35f - bl) c = mix(c, vec3(0.5f), 0.35f + 0.6f * step(0.35f, fract(f.y * 26.0f)));
    return c * col * power;
}

float ringWave(vec2 p, float t, uint s, vec2& g) {
    vec2 c = floor(p); g = vec2(0); float w = 0.0f;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 q = c + vec2(x, y); vec3 h = hash32(q, s); float tt = t * 1.7f + h.z; vec3 k = hash32(q + 57.0f, s + uint(int(floor(tt)))); float age = fract(tt);
        vec2 d = p - q - k.xy(); float r = length(d), e = r - age * 0.85f, a = exp(-e * e * 260.0f) * (1.0f - age) * (1.0f - age); g += d / max(r, 1e-3f) * cos(e * 48.0f) * a; w += a;
    }
    return w;
}

// Weathered steel: returns rust amount and fills the layered paint/primer/rust stack.
void rusty(Surf& s, vec3 p, vec3 paint, float amount, int oct) {
    float big = fbm(p * 1.7f, oct), mid = fbm(p * 7.0f + 3.1f, oct), fine = noise(p * 46.0f);
    float drip = fbm(vec3(p.x * 13.0f, p.y * 1.1f, p.z * 13.0f), 3);
    float r = amount + (big - 0.5f) * 1.5f + (mid - 0.5f) * 0.75f + (drip - 0.5f) * 0.45f + (fine - 0.5f) * 0.10f - 0.5f;
    float rust = smoothstep(0.0f, 0.07f, r), prim = smoothstep(-0.06f, -0.01f, r), stain = smoothstep(-0.32f, 0.0f, r);
    vec3 rc = mix(vec3(0.060f, 0.020f, 0.009f), vec3(0.42f, 0.145f, 0.036f), clamp(mid * 1.5f - 0.25f + (fine - 0.5f) * 0.5f, 0.0f, 1.0f)); rc = mix(rc, vec3(0.50f, 0.23f, 0.07f), smoothstep(0.62f, 0.8f, drip) * 0.6f);
    vec3 col = paint * (0.72f + 0.42f * big); col = mix(col, col * vec3(0.62f, 0.42f, 0.28f), stain * 0.65f);
    col = mix(col, vec3(0.21f, 0.17f, 0.145f), prim * (1.0f - rust)); s.base = mix(col, rc, rust);
    s.rough = mix(mix(0.42f, 0.62f, stain), 0.86f, rust); s.metal = 0.0f;
    s.coat = mix(1.0f, 0.45f, rust); s.coatRough = mix(0.06f + 0.10f * stain, 0.24f, rust);
    s.N = bump(s.N, p * 60.0f, 0.65f * rust + 0.02f); s.Nc = bump(s.Nc, p * 34.0f, 0.22f * rust + 0.012f);
}
void droplets(Surf& s, vec3 p, float k) {  // beads of rain standing on paint and glass
    vec3 q = p * 42.0f; ivec3 c = ivec3(floor(q)); vec3 h = hash33(c), d = fract(q) - 0.5f - (h - 0.5f) * 0.4f; float r = length(d);
    if (h.x < 0.5f && r < 0.36f) s.Nc = normalize(s.Nc + d * 2.6f * k);
}

static inline float flood(vec3 N, vec3 P) { return (0.42f + 0.26f * clamp(-N.y, 0.0f, 1.0f) - 0.10f * clamp(N.y, 0.0f, 1.0f)) * mix(1.25f, 0.75f, clamp(P.y / 90.0f, 0.0f, 1.0f)); }
Surf surface(uint mat, Inst I, vec3 P, vec3 p, vec3 No, vec3 N, vec2 uv, vec3 V, vec3 To, float dist, float time, int depth) {
    // P world, p object position; No object normal; N world normal (towards the viewer); V object-space view ray
    Surf s; s.N = N; s.Nc = N; s.base = vec3(0.5f); s.rough = 0.7f; s.metal = 0.0f; s.coat = 0.0f; s.coatRough = 0.2f; s.emit = vec3(0); s.emitL = vec3(0);
    uint seed = I.seed; vec3 sp = p + float(seed & 1023u) * 3.7f; int oct = depth == 0 ? 5 : 3; float up = clamp(N.y, 0.0f, 1.0f);
    vec3 fN = normalize(cross(vec3(0, 1, 0), No) + vec3(1e-5f, 0, 0));  // facade tangent
    switch (mat) {
    case M_CONCRETE: case M_PANEL: case M_BRICK: {
        float h = dot(p, fN), streak = fbm(vec3(h * 1.6f, p.y * 0.05f, float(seed & 63u)), 4), g = fbm(sp * 0.7f, oct), f = fbm(sp * 9.0f, 3);
        vec3 c = mat == M_CONCRETE ? vec3(0.27f, 0.26f, 0.245f) : mat == M_PANEL ? vec3(0.17f, 0.18f, 0.20f) : vec3(0.23f, 0.10f, 0.07f);
        c *= I.color;
        if (mat == M_BRICK) { vec2 b = vec2(h, p.y) / vec2(0.24f, 0.08f); float row = floor(b.y); b.x += 0.5f * mod(row, 2.0f); vec2 e = abs(fract(b) - 0.5f); vec3 k = hash32(floor(vec2(b.x, row)), seed); c *= 0.55f + 0.9f * k.x; if (max(e.x - 0.455f, (e.y - 0.40f) * 0.6f) > 0.0f) c = vec3(0.17f, 0.16f, 0.15f); }
        if (mat == M_PANEL) { vec2 b = vec2(h / 1.5f, p.y / 1.2f), e = abs(fract(b) - 0.5f); c *= 0.8f + 0.4f * hash32(floor(b), seed).x; if (max(e.x, e.y) > 0.49f) c *= 0.3f; s.metal = 0.55f; s.rough = 0.42f; }
        else s.rough = 0.85f;
        c *= 0.45f + 0.85f * g; c *= mix(0.35f, 1.1f, smoothstep(0.30f, 0.62f, streak)); c *= 0.8f + 0.4f * f;
        float ru = smoothstep(0.66f, 0.80f, fbm(vec3(h * 2.2f, p.y * 0.10f, 5.0f + float(seed & 31u)), 4)); c = mix(c, vec3(0.20f, 0.08f, 0.03f) * (0.4f + g), ru * 0.6f);
        s.base = c; s.N = bump(N, sp * 11.0f, mat == M_PANEL ? 0.05f : 0.22f); s.coat = 0.55f + 0.4f * up; s.coatRough = mix(0.27f, 0.12f, up); s.Nc = bump(N, sp * 7.0f, 0.08f);
        // City light arriving after more bounces than are traced: strongest and warmest near the street.
        s.emit = s.base * mix(vec3(0.38f, 0.26f, 0.27f), vec3(0.14f, 0.135f, 0.20f), clamp(P.y / 170.0f, 0.0f, 1.0f)) * (0.85f - 0.35f * N.y);
        break; }
    case M_WINDOW: case M_CURTAIN: case M_SHOP: {
        vec3 T = normalize(cross(vec3(0, 1, 0), -V)); vec3 Nf = dot(No, V) > 0.0f ? -No : No; T = cross(vec3(0, 1, 0), Nf); if (dot(T, To) < 0.0f) T = -T;
        bool shop = mat == M_SHOP, off = mat == M_CURTAIN; vec2 cs = shop ? vec2(5.7f, 5.2f) : off ? vec2(2.4f, 3.9f) : vec2(3.0f, 3.4f);
        vec3 d = vec3(dot(V, T) / cs.x, V.y / cs.y, -dot(V, Nf) / cs.x);
        vec3 e = shop ? room(uv, d, 1.1f, seed, 0.90f, false) * 2.4f : room(uv, d, off ? 2.2f : 1.35f, seed, off ? 0.40f + 0.35f * I.p0 : 0.40f + 0.25f * I.p0, off);
        if (shop) { vec3 h = hash32(floor(uv), seed + 9u); float sh = fract(uv.y * 9.0f); if (fract(uv.y) < 0.55f && sh < 0.6f) e *= 0.35f + 1.3f * hash32(vec2(floor(uv.x * 34.0f), floor(uv.y * 9.0f)), seed); }
        float dirt = fbm(vec3(uv * vec2(3.0f, 1.2f), float(seed & 63u)), 3); e *= mix(0.45f, 1.0f, smoothstep(0.25f, 0.6f, dirt));
        float c = clamp(-dot(V, Nf), 0.0f, 1.0f), F = 0.045f + 0.955f * pow(1.0f - c, 5.0f);
        if (shop) s.emitL = e * (1.0f - F); else s.emit = e * (1.0f - F);
        s.base = off ? vec3(0.012f, 0.016f, 0.02f) : vec3(0.010f); s.rough = 0.6f; s.coat = off ? 1.8f : 1.0f; s.coatRough = 0.03f;
        vec3 w = noise3(vec3(uv * vec2(0.9f, 0.7f), float(seed & 255u))) - 0.5f; vec2 rv = vec2(uv.x * cs.x * 16.0f, uv.y * cs.y * 1.1f + time * 0.8f); vec3 rn = noise3(vec3(rv, 3.0f)) - 0.5f;
        s.Nc = normalize(N + w * 0.045f + rn * 0.05f * smoothstep(0.1f, 0.35f, abs(rn.x))); break; }
    case M_ROAD: {
        vec2 q = P.xz(), c = abs(q - floor(q / 100.0f + 0.5f) * 100.0f), dxy = q - floor(q / 100.0f + 0.5f) * 100.0f;  // distance to the nearest street centre lines
        float nA = fbm(vec3(q * 0.35f, 1.0f), oct), nB = fbm(vec3(q * 3.1f, 2.0f), oct), nC = noise(vec3(q * 38.0f, 3.0f)), nD = fbm(vec3(q * 0.085f, 4.0f), 4);
        vec3 col = mix(vec3(0.030f), vec3(0.068f), nB) * (0.65f + 0.7f * nC); float r = mix(0.72f, 0.9f, nC);
        float patchy = step(0.63f, noise(vec3(floor(q / vec2(3.7f, 5.3f)), 7.0f))); col *= mix(1.0f, 0.6f, patchy);
        float crack = smoothstep(0.016f, 0.0f, abs(fbm(vec3(q * 0.9f, 9.0f), 4) - 0.5f)); col *= 1.0f - 0.65f * crack;
        bool alongZ = c.x < 9.0f, alongX = c.y < 9.0f; float mark = 0.0f; vec3 mc = vec3(0.55f);
        if (alongZ != alongX) {
            float lat = alongZ ? c.x : c.y, lon = alongZ ? q.y : q.x, toX = alongZ ? c.y : c.x;
            if (abs(lat - 0.14f) < 0.055f && toX > 15.0f) { mark = 1.0f; mc = vec3(0.60f, 0.34f, 0.04f); }
            if (abs(lat - 3.62f) < 0.065f && fract(lon / 6.0f) < 0.5f && toX > 15.0f) mark = 1.0f;
            if (abs(lat - 6.95f) < 0.06f && toX > 15.0f) mark = 1.0f;
            if (toX > 10.0f && toX < 13.0f && fract(lat / 1.1f) < 0.52f) mark = 1.0f;
            if (abs(toX - 14.0f) < 0.18f && lat < 7.0f) mark = 1.0f;
        }
        mark *= smoothstep(0.40f, 0.56f, nB + 0.15f * nC); col = mix(col, mc, mark * 0.85f);
        vec2 mh = mod(q + vec2(31.0f, 13.0f), vec2(50.0f, 37.0f)) - vec2(25.0f, 18.0f); float mr = length(mh);
        if (mr < 0.42f) { col = vec3(0.07f); s.metal = 0.7f; r = 0.45f; col *= mr > 0.38f ? 0.3f : 0.7f + 0.5f * step(0.5f, fract(mh.x * 9.0f)) * step(0.5f, fract(mh.y * 9.0f)); }
        // Standing water collects in ruts, along the kerb and in low spots.
        float lat = min(c.x, c.y), rut = exp(-pow(abs(abs(lat - 3.6f) - 1.0f) * 2.2f, 2.0f)), kerb = smoothstep(7.4f, 8.9f, lat);
        float pud = smoothstep(0.43f, 0.54f, nD * 0.75f + nA * 0.30f + rut * 0.055f + kerb * 0.13f);
        s.base = col * mix(0.85f, 0.55f, pud); s.rough = r; s.coat = 2.2f; s.coatRough = mix(0.11f + 0.08f * nC, 0.025f, pud);
        s.N = bump(N, vec3(q * 45.0f, 0.0f), 0.35f); vec3 wn = (noise3(vec3(q * 26.0f, 5.0f)) - 0.5f) * 0.17f + (noise3(vec3(q * 2.3f, 6.0f)) - 0.5f) * 0.045f;
        vec2 g = vec2(0), g2; if (dist < 90.0f) { ringWave(q * 3.1f, time, 11u, g); ringWave(q * 4.7f + 9.0f, time + 0.37f, 12u, g2); g += g2; }
        s.Nc = normalize(N + vec3(wn.x, 0.0f, wn.y) * mix(1.0f, 0.07f, pud) + vec3(g.x, 0, g.y) * mix(0.05f, 0.13f, pud)); break; }
    case M_SIDEWALK: {
        vec2 q = P.xz(), e = abs(fract(q / 1.5f) - 0.5f); vec3 h = hash32(floor(q / 1.5f), 5u); float n = fbm(vec3(q * 2.0f, 1.0f), oct), d = fbm(vec3(q * 0.3f, 2.0f), 4);
        s.base = vec3(0.13f, 0.125f, 0.12f) * (0.65f + 0.4f * h.x) * (0.55f + 0.9f * n); if (max(e.x, e.y) > 0.49f) s.base *= 0.35f; if (hash32(floor(q * 5.0f), 8u).x > 0.985f) s.base *= 0.5f;
        s.rough = 0.85f; float pud = smoothstep(0.52f, 0.62f, d); s.coat = 1.0f; s.coatRough = mix(0.19f, 0.03f, pud); s.N = bump(N, vec3(q * 30.0f, 0), 0.2f); vec2 g = vec2(0); if (dist < 60.0f) ringWave(q * 3.3f, time, 13u, g);
        vec3 wn = (noise3(vec3(q * 21.0f, 5.0f)) - 0.5f) * 0.14f; s.Nc = normalize(N + vec3(wn.x, 0, wn.y) * mix(1.0f, 0.08f, pud) + vec3(g.x, 0, g.y) * 0.1f); break; }
    case M_ROOF: { float n = fbm(sp * 1.3f, oct), d = fbm(sp * 0.25f, 4); s.base = vec3(0.07f, 0.07f, 0.075f) * (0.4f + 1.2f * n); s.rough = 0.9f; float pud = smoothstep(0.50f, 0.58f, d); s.coat = 1.0f; s.coatRough = mix(0.22f, 0.03f, pud); s.N = bump(N, sp * 24.0f, 0.3f); s.Nc = normalize(N + (noise3(sp * 17.0f) - 0.5f) * mix(0.15f, 0.015f, pud)); break; }
    case M_DARKMETAL: { float n = fbm(sp * 3.0f, oct); s.base = vec3(0.055f, 0.057f, 0.062f) * (0.5f + n); s.metal = 0.6f; s.rough = 0.42f + 0.2f * n; s.coat = 0.7f; s.coatRough = 0.15f; s.Nc = bump(N, sp * 21.0f, 0.05f); break; }
    case M_RUSTMETAL: rusty(s, sp, vec3(0.13f, 0.15f, 0.15f), 0.62f, oct); break;
    case M_CHROME: { float n = fbm(sp * 9.0f, 4), pit = smoothstep(0.60f, 0.74f, n); s.base = mix(vec3(0.56f, 0.57f, 0.58f), vec3(0.16f, 0.06f, 0.025f), pit); s.metal = 1.0f - pit; s.rough = mix(0.14f, 0.8f, pit); s.coat = 0.5f; s.coatRough = 0.08f; break; }
    case M_RUBBER: s.base = vec3(0.018f); s.rough = 0.8f; s.coat = 0.6f; s.coatRough = 0.25f; break;
    case M_BLACK: s.base = vec3(0.012f); s.rough = 0.5f; s.coat = 0.6f; s.coatRough = 0.18f; break;
    case M_PAINT: case M_CABPAINT: case M_COPPAINT: {
        bool cab = mat == M_CABPAINT, cop = mat == M_COPPAINT; float side = step(0.55f, abs(No.x)); vec3 paint = I.color; float am = I.p0;
        if (cop) { paint = vec3(0.60f, 0.61f, 0.62f); if (side > 0.5f && p.y > 0.42f && p.y < 0.60f) paint = vec3(0.02f, 0.07f, 0.42f); if (side > 0.5f && p.y > 0.60f && p.y < 0.645f) paint = vec3(0.55f, 0.02f, 0.02f); if (side > 0.5f && p.y > 0.66f && p.y < 0.98f && abs(p.z + 0.35f) < 0.40f) { vec2 t = vec2((p.z + 0.35f) / 0.8f * -sign(No.x) + 0.5f, (p.y - 0.66f) / 0.32f); if (textDist(COPWORD, t, 2.5f) < 0.6f) paint = vec3(0.01f, 0.03f, 0.25f); } if (No.y > 0.5f && p.z > 1.35f && abs(p.x) < 0.52f) { vec2 t = vec2(p.x / 1.04f + 0.5f, 0.5f - (p.z - 1.75f) / 0.52f); if (t.y > 0.0f && t.y < 1.0f && textDist(COPWORD, t, 2.0f) < 0.6f) paint = vec3(0.01f, 0.03f, 0.25f); } }
        if (!cab && !cop) { vec3 h = hash33(ivec3(int(seed), 3, 1)); if (side > 0.5f && h.x < 0.3f) { float dz = p.z * sign(No.x); if (dz > -0.1f && dz < 0.95f) paint = mix(paint, vec3(h.y, h.z, h.x) * 0.45f, 0.85f); } if (h.y > 0.8f && p.z > 1.0f && No.y > 0.5f) paint = vec3(0.09f); }  // mismatched replacement panels
        float low = smoothstep(0.95f, 0.25f, p.y), arch = cab || cop ? 0.0f : max(smoothstep(0.62f, 0.38f, length(p.yz() - vec2(0.33f, 1.45f))), smoothstep(0.62f, 0.38f, length(p.yz() - vec2(0.33f, -1.42f))));
        if (cab) {
            if (side > 0.5f && p.y > 0.80f && p.y < 0.98f) { vec2 k = floor(vec2(p.z, p.y - 0.80f) / 0.09f); paint = mod(k.x + k.y, 2.0f) < 1.0f ? vec3(0.015f) : vec3(0.72f, 0.70f, 0.64f); }
            if (side > 0.5f && p.y > 0.44f && p.y < 0.78f && abs(p.z + 0.1f) < 0.75f) { vec2 t = vec2((p.z + 0.1f) / 1.5f * -sign(No.x) + 0.5f, (p.y - 0.44f) / 0.34f); if (textDist(CABWORD, t, 4.4f) < 0.62f) paint = vec3(0.012f); }
            if (No.y > 0.5f && p.z < -1.62f && abs(abs(p.x) - 0.28f) < 0.05f) paint = vec3(0.02f);
            rusty(s, sp * 1.15f, paint, 0.17f + 0.20f * low + 0.10f * smoothstep(-1.9f, -2.5f, p.z), oct);
        } else rusty(s, sp, paint, (cop ? 0.05f : 0.10f) + (cop ? 0.2f : 0.62f) * am + 0.24f * low + 0.25f * arch, oct);
        float grime = fbm(sp * vec3(2.0f, 5.0f, 2.0f) + 9.0f, 4); s.base *= mix(1.0f, 0.45f, smoothstep(0.45f, 0.75f, grime) * (0.35f + 0.65f * low));
        if (side > 0.5f && p.y > 0.3f) for (int i = 0; i < 3; i++) { float z = 1.0f - 1.02f * float(i); if (abs(p.z - z) < 0.007f) { s.base *= 0.05f; s.coat = 0.0f; } }  // shut lines
        if (No.y > 0.4f && (abs(p.z + 1.62f) < 0.008f || abs(p.z - 1.12f) < 0.008f)) { s.base *= 0.05f; s.coat = 0.0f; }
        if (depth == 0 && dist < 40.0f) droplets(s, p, 0.55f); break; }
    case M_CARGLASS: { s.base = vec3(0.008f, 0.010f, 0.012f); s.rough = 0.4f; s.coat = 1.6f; s.coatRough = 0.035f; s.Nc = bump(N, sp * 4.0f, 0.02f); if (depth == 0 && dist < 40.0f) droplets(s, p, 0.6f); break; }
    case M_CLEARGLASS: { s.base = vec3(0.0f); s.coat = 1.0f; s.coatRough = 0.03f; if (depth == 0) droplets(s, p, 0.7f); break; }
    case M_HEADLIGHT: { bool on = I.word != 1u; vec3 c = I.p1 > 0.55f ? vec3(0.85f, 0.93f, 1.0f) : vec3(1.0f, 0.80f, 0.52f); s.base = vec3(0.5f); s.rough = 0.2f; s.coat = 1.0f; s.coatRough = 0.05f; if (on) s.emitL = c * 34.0f * pow(max(dot(-V, vec3(0, 0, 1)), 0.0f), 1.5f) + c * 3.0f; break; }
    case M_TAILLIGHT: { bool on = I.word != 1u; float rib = 0.55f + 0.45f * step(0.35f, fract(p.x * 46.0f)); s.base = vec3(0.35f, 0.01f, 0.01f); s.rough = 0.25f; s.coat = 1.0f; s.coatRough = 0.05f; if (on) s.emitL = vec3(1.0f, 0.035f, 0.012f) * rib * (I.p2 > 0.5f ? 15.0f : 6.5f); break; }
    case M_AMBERLIGHT: s.base = vec3(0.4f, 0.14f, 0.01f); s.rough = 0.3f; s.coat = 1.0f; s.coatRough = 0.06f; if (I.word != 1u) s.emitL = vec3(1.0f, 0.36f, 0.03f) * 3.5f; break;
    case M_THRUSTER: { vec3 c = (I.p1 > 0.4f || abs(No.y) > 0.6f) ? vec3(0.22f, 0.58f, 1.0f) : vec3(1.0f, 0.38f, 0.09f); float fl = 0.75f + 0.5f * noise(vec3(p.xy() * 14.0f, time * 30.0f)); s.base = vec3(0.05f); s.emitL = mix(c, vec3(1), 0.22f) * 15.0f * fl; break; }
    case M_LAMP: s.base = vec3(0.6f); s.emitL = vec3(I.p1, I.p2, I.p3) * 30.0f; break;
    case M_NEON: {
        vec2 e = abs(uv - 0.5f); float asp = I.p1; vec2 dim = asp > 1.0f ? vec2(asp, 1.0f) : vec2(1.0f, 1.0f / asp); float edge = min((0.5f - e.x) * dim.x, (0.5f - e.y) * dim.y);
        float d = textDist(I.word, uv, asp), fl = 1.0f; if (I.p3 > 0.90f) fl = 0.35f + 0.65f * step(0.35f, noise(vec3(time * 13.0f, I.p3 * 99.0f, 1.0f)));
        vec3 c = I.color; s.coat = 1.0f; s.coatRough = 0.09f; s.base = vec3(0.02f);
        if (I.p2 < 0.5f) { float core = smoothstep(0.42f, 0.22f, d), halo = exp(-max(d - 0.3f, 0.0f) * 1.25f) * 0.34f, fr = smoothstep(0.035f, 0.015f, abs(edge - 0.075f)); s.emitL = (mix(c, vec3(1), 0.45f * core) * core * 9.0f + c * halo + c * fr * 5.0f + c * 0.035f) * fl; }
        else if (I.p2 > 1.5f) { float t = smoothstep(0.75f, 0.50f, d), nn = 0.85f + 0.3f * noise(vec3(uv * dim * 1.5f, 2.0f)); vec3 wh(1.0f, 0.93f, 0.80f), bg = I.p2 > 2.5f ? c * 1.5f : wh * 1.55f, fg = I.p2 > 2.5f ? wh * 3.2f : c * 0.45f; s.emitL = mix(bg * nn, fg, t) * fl; if (edge < 0.05f) s.emitL = (I.p2 > 2.5f ? wh : c) * 1.6f; }
        else { float t = smoothstep(0.75f, 0.55f, d); s.emitL = mix(mix(c, vec3(1), 0.12f) * (1.7f + 0.5f * noise(vec3(uv * dim * 1.5f, 2.0f))), vec3(0.03f), t) * step(0.03f, edge) * fl; }
        break; }
    case M_SCREEN: {
        float asp = I.p1; vec2 dim = vec2(asp, 1.0f), q = (uv - 0.5f) * dim; vec3 h = hash33(ivec3(int(seed), 1, 2)), c = I.color, c2 = mix(c.gbr(), vec3(1), 0.15f), e; float t = time + h.x * 30.0f; uint k = seed % 4u;
        if (k == 0u) { float a = atan(q.y, q.x), r = length(q); e = mix(c, c2, smoothstep(0.1f, 0.75f, r)) * (0.45f + 0.55f * step(0.5f, fract(a * 2.55f + t * 0.15f))); e = mix(e, vec3(1, 0.92f, 0.75f) * 1.6f, smoothstep(0.235f, 0.225f, r)); }
        else if (k == 1u) { vec2 w = q * vec2(1.0f, 1.0f + 1.6f * q.x * q.x / (asp * asp)); float lid = 0.26f - 0.9f * q.x * q.x / (asp * asp + 0.4f), r = length(q); e = c * 0.22f + 0.10f; if (abs(q.y) < lid) { e = vec3(0.95f); if (r < 0.21f) e = c * (0.6f + 0.8f * noise(vec3(atan(q.y, q.x) * 9.0f, r * 8.0f, 1.0f))); if (r < 0.09f) e = vec3(0.01f); if (length(q - vec2(0.05f, 0.06f)) < 0.026f) e = vec3(2.0f); } }
        else if (k == 2u) { float y = q.y + 0.5f; e = mix(c2 * 0.9f, c * 0.25f, y); float sun = smoothstep(0.30f, 0.295f, length(q - vec2(0, 0.06f))); e = mix(e, mix(vec3(1.4f, 0.5f, 0.1f), vec3(1.5f, 0.15f, 0.6f), 0.5f - q.y) * step(0.28f, fract(y * 17.0f + 0.2f) + (y - 0.4f)), sun); float g = 0.36f - y; if (g > 0.0f) e = mix(vec3(0.02f, 0.0f, 0.05f), c, step(0.92f, fract(q.x / (0.05f + g) * 1.3f)) + step(0.9f, fract(0.35f / (g + 0.03f) + t))); }
        else { vec2 g = floor(q * 9.0f + vec2(0, t * 0.7f)); vec3 r = hash33(ivec3(ivec2(g), int(seed))); e = mix(c * 0.25f, mix(c, c2, r.y) * 1.3f, step(0.52f, r.x)); }
        if (I.word != 999u) { vec2 tu = vec2(uv.x, uv.y / 0.30f - 0.10f); if (tu.y > 0.0f && tu.y < 1.0f) { float d = textDist(I.word, tu, asp / 0.30f); e = mix(e * 0.35f, vec3(1.7f), smoothstep(0.62f, 0.42f, d)); } }
        vec2 px = fract(uv * dim * 150.0f) - 0.5f; e *= dist < 60.0f ? 0.45f + 1.1f * smoothstep(0.5f, 0.25f, length(px)) : 1.0f; e *= 0.92f + 0.08f * sin(uv.y * 900.0f + time * 60.0f);
        s.emitL = e * 1.6f; s.base = vec3(0.02f); s.coat = 1.0f; s.coatRough = 0.10f; break; }
    case M_TAXISIGN: { float d = textDist(26u, uv, 5.0f); s.emitL = mix(vec3(1.0f, 0.60f, 0.13f) * 2.3f, vec3(0.02f), smoothstep(1.0f, 0.8f, d)); s.coat = 1.0f; s.coatRough = 0.08f; s.base = vec3(0.3f); break; }
    case M_PLATE: { float d = textDist(seed == 99u ? 36u : 37u + seed % 4u, uv, 3.0f); s.base = mix(vec3(0.62f, 0.58f, 0.42f), vec3(0.03f, 0.03f, 0.12f), smoothstep(0.6f, 0.4f, d)); s.rough = 0.5f; s.coat = 1.0f; s.coatRough = 0.1f; s.emit = s.base * 0.35f; break; }
    case M_BEACON: s.emitL = vec3(1.0f, 0.03f, 0.015f) * 26.0f * (0.25f + 0.75f * step(0.45f, fract(time * 0.7f + float(seed & 7u) * 0.125f))); break;
    case M_LEDSTRIP: { vec3 c = vec3(I.p2, I.p3, float(I.word) / 255.0f); c = length(c) < 0.05f ? vec3(0.5f, 0.8f, 1.0f) : c; s.emitL = mix(c, vec3(1), 0.10f) * 2.6f * (0.35f + 0.65f * step(0.10f, fract(p.y * 0.8f))) * (0.7f + 0.5f * noise(vec3(p.y * 0.6f, float(seed), 1.0f))); break; }
    case M_MARBLE: { float g = fbm(sp * 0.6f, oct); vec2 b = vec2(dot(p, fN) / 2.4f, p.y / 1.3f), e = abs(fract(b) - 0.5f); s.base = vec3(0.66f, 0.64f, 0.60f) * (0.72f + 0.4f * g); if (max(e.x, e.y) > 0.485f) s.base *= 0.7f; s.rough = 0.6f; s.coat = 0.8f; s.coatRough = 0.14f; s.Nc = bump(N, sp * 5.0f, 0.05f); s.emit = s.base * flood(N, P) * vec3(1.0f, 0.93f, 0.84f); break; }
    case M_BLUETILE: case M_GOLDTILE: case M_REDTILE: {
        vec3 c = mat == M_BLUETILE ? vec3(0.030f, 0.105f, 0.34f) : mat == M_GOLDTILE ? vec3(0.56f, 0.27f, 0.045f) : vec3(0.42f, 0.115f, 0.035f); float u = dot(p, fN) / 0.62f, a = fract(u) - 0.5f, row = fract(length(vec2(p.x, p.z)) * 1.1f + p.y); float n = fbm(sp * 1.1f, 3);
        s.base = c * (0.65f + 0.7f * n) * (0.45f + 0.75f * sqrt(max(0.0f, 1.0f - 4.0f * a * a))) * (row < 0.12f ? 0.65f : 1.0f); vec3 T = normalize(cross(vec3(0, 1, 0), N) + vec3(1e-5f, 0, 0)); if (dist < 220.0f) s.N = normalize(N + T * a * 1.1f); s.rough = 0.45f; s.coat = 1.6f; s.coatRough = 0.10f; s.Nc = s.N; s.emit = s.base * flood(N, P) * vec3(1.0f, 0.86f, 0.66f) * 1.15f; break; }
    case M_LACQUER: { float n = fbm(sp * 1.4f, 3); s.base = vec3(0.50f, 0.035f, 0.018f) * (0.7f + 0.5f * n); s.rough = 0.4f; s.coat = 1.2f; s.coatRough = 0.08f; s.emit = s.base * flood(N, P) * vec3(1.0f, 0.72f, 0.48f) * 1.3f; break; }
    case M_REDBRICK: { float h = dot(p, fN); vec2 b = vec2(h, p.y) / vec2(0.5f, 0.17f); float row = floor(b.y); b.x += 0.5f * mod(row, 2.0f); vec2 e = abs(fract(b) - 0.5f); vec3 k = hash32(floor(vec2(b.x, row)), seed); s.base = vec3(0.40f, 0.095f, 0.045f) * (0.75f + 0.5f * k.x); if (dist < 120.0f && max(e.x - 0.455f, (e.y - 0.40f) * 0.6f) > 0.0f) s.base = vec3(0.25f, 0.2f, 0.17f); s.base *= 0.7f + 0.5f * fbm(sp * 0.4f, 3); s.rough = 0.85f; s.coat = 0.5f; s.coatRough = 0.25f; s.emit = s.base * flood(N, P) * vec3(1.0f, 0.80f, 0.58f) * 1.25f; break; }
    case M_STONE: { float g = fbm(sp * 0.9f, oct); vec2 b = vec2(dot(p, fN) / 1.1f, p.y / 0.55f); b.x += 0.5f * mod(floor(b.y), 2.0f); vec2 e = abs(fract(b) - 0.5f); s.base = vec3(0.30f, 0.265f, 0.215f) * (0.5f + 0.9f * g) * (0.8f + 0.4f * hash32(floor(b), 3u).x); if (max(e.x, e.y) > 0.47f) s.base *= 0.45f; s.rough = 0.9f; s.coat = 0.5f; s.coatRough = 0.2f; s.N = bump(N, sp * 8.0f, 0.25f); s.emit = s.base * flood(N, P) * vec3(1.0f, 0.82f, 0.6f) * 1.2f; break; }
    case M_WARMGLOW: { vec2 g = abs(fract(uv) - 0.5f); vec3 h = hash32(floor(uv), seed + 3u); float on = h.x < 0.82f ? 0.55f + 0.7f * h.y : 0.06f; s.base = vec3(0.05f); s.coat = 0.8f; s.coatRough = 0.06f; s.emit = vec3(1.0f, 0.62f, 0.28f) * on * 1.25f * (max(g.x, g.y) > 0.46f || g.x < 0.02f ? 0.12f : 1.0f) * (0.35f + 0.75f * fract(uv.y)) * (0.6f + 0.6f * noise(vec3(uv * vec2(4.0f, 2.0f), 1.0f))); break; }
    case M_LANTERN: { float a = atan(p.z, p.x + 1e-6f); s.base = vec3(0.4f, 0.02f, 0.01f); s.emit = mix(vec3(1.0f, 0.10f, 0.03f), vec3(1.0f, 0.36f, 0.10f), clamp(dot(N, V), 0.0f, 1.0f)) * 3.4f; break; }
    case M_LEDWHITE: s.base = vec3(0.4f); s.emit = vec3(1.0f, 0.84f, 0.55f) * 3.4f; break;
    case M_LED101: { float f = clamp((P.y - 60.0f) / 230.0f, 0.0f, 1.0f); vec3 c = 0.55f + 0.45f * cos(6.2832f * (f * 0.8f + time * 0.03f + vec3(0.0f, 0.33f, 0.67f))); s.base = vec3(0.3f); s.emit = mix(c, vec3(1), 0.12f) * 7.5f; break; }
    case M_GREENGLASS: {
        vec2 cs(1.6f, 4.2f), q = uv / cs, f = fract(q), c = floor(q); vec3 h = hash32(floor(vec2(q.x / 3.0f, q.y)), seed + 5u), hf = hash32(vec2(floor(q.x / 40.0f), c.y), seed + 6u);
        float on = hf.x < 0.36f ? step(h.x, 0.88f) : step(h.x, 0.10f); bool mull = f.x < 0.06f || f.y < 0.16f; vec3 col = mix(vec3(0.72f, 1.0f, 0.80f), vec3(1.0f, 0.86f, 0.60f), step(0.55f, h.y));
        s.base = mull ? vec3(0.05f, 0.09f, 0.08f) : vec3(0.006f, 0.020f, 0.018f); s.rough = 0.5f; s.metal = mull ? 0.5f : 0.0f; s.coat = 1.5f; s.coatRough = 0.04f; s.Nc = normalize(N + (hash32(c, 9u) - 0.5f) * 0.012f);
        s.emit = mull ? vec3(0.012f, 0.040f, 0.034f) : col * on * (0.25f + 0.75f * h.z) * 1.15f * (0.6f + 0.4f * f.y) + vec3(0.020f, 0.075f, 0.062f); break; }
    case M_WHEEL: { float r = length(vec2(p.x, p.y)), a = atan(p.y, p.x + 1e-6f) / 6.2832f; float k = fract(a * 6.0f + r * 0.03f - time * 0.22f), pulse = 0.35f + 0.65f * smoothstep(0.2f, 0.9f, fract(r * 0.045f - time * 0.55f)); vec3 c = clamp(abs(fract(vec3(k) + vec3(0.0f, 0.667f, 0.333f)) * 6.0f - 3.0f) - 1.0f, 0.0f, 1.0f); s.base = vec3(0.1f); s.emit = mix(c, vec3(1), 0.10f) * 5.0f * pulse; break; }
    case M_TRAIN: { s.base = vec3(0.70f, 0.72f, 0.73f); if (p.y > 0.95f && p.y < 1.25f) s.base = vec3(0.02f, 0.14f, 0.50f); if (p.y > 0.55f && p.y < 0.68f) s.base = vec3(0.02f, 0.14f, 0.50f); float n = fbm(sp * 0.8f, 3); s.base *= 0.75f + 0.4f * n; s.rough = 0.45f; s.coat = 1.2f; s.coatRough = 0.08f; s.emit = s.base * 0.10f; break; }
    case M_LEAF: { float n = noise(sp * 2.6f), n2 = noise(sp * 9.0f); s.base = mix(vec3(0.015f, 0.045f, 0.010f), vec3(0.06f, 0.12f, 0.025f), n) * (0.4f + 1.1f * n2); s.N = bump(N, sp * 7.0f, 1.6f); s.rough = 0.6f; s.coat = 0.5f; s.coatRough = 0.25f; s.emit = s.base * vec3(0.25f, 0.18f, 0.12f); break; }
    case M_ALU: { float u = dot(p, fN) * 3.2f, a = fract(u) - 0.5f; s.base = I.color * (0.55f + 0.5f * fbm(sp * 0.3f, 3)); s.metal = 0.5f; s.rough = 0.38f; vec3 T = normalize(cross(vec3(0, 1, 0), N) + vec3(1e-5f, 0, 0)); s.N = normalize(N + T * sinf(a * 6.2832f) * 0.35f); s.coat = 0.8f; s.coatRough = 0.12f; s.emit = s.base * flood(N, P) * vec3(0.70f, 0.86f, 1.0f) * (0.16f + 1.25f * powf(clamp(0.5f + 0.5f * dot(N, normalize(vec3(-0.75f, 0.12f, -0.5f))), 0.0f, 1.0f), 3.0f)); break; }
    case M_DOME: { float a = atan(p.z, p.x + 1e-6f) * 14.0f, r = length(vec2(p.x, p.z)) / 5.0f; vec2 e = abs(fract(vec2(a + 0.5f * mod(floor(r), 2.0f), r)) - 0.5f); vec3 h = hash32(vec2(floor(a + 0.5f * mod(floor(r), 2.0f)), floor(r)), 4u); s.base = I.color * (0.6f + 0.5f * h.x); s.metal = 0.6f; s.rough = 0.35f; s.coat = 1.0f; s.coatRough = 0.10f; s.emit = s.base * flood(N, P) * vec3(1.0f, 0.82f, 0.58f); if (max(e.x, e.y) > 0.475f) { s.emit = vec3(1.0f, 0.75f, 0.42f) * (0.35f + 1.3f * step(0.75f, fract(r * 0.12f - time * 0.35f))); } break; }
    case M_STEEL: { float n = fbm(sp * 2.0f, 3); s.base = vec3(0.60f, 0.61f, 0.62f) * (0.75f + 0.4f * n); s.metal = 0.9f; s.rough = 0.26f; s.coat = 0.5f; s.coatRough = 0.08f; break; }
    case M_TIN: { vec3 h = hash33(ivec3(int(seed), 7, 7)); vec3 c = h.x < 0.40f ? vec3(0.045f, 0.16f, 0.12f) : h.x < 0.72f ? vec3(0.035f, 0.10f, 0.24f) : h.x < 0.88f ? vec3(0.32f, 0.07f, 0.04f) : vec3(0.36f, 0.35f, 0.33f); rusty(s, sp, c, 0.16f + 0.3f * h.y, 3); float a = fract((abs(No.x) > 0.6f ? p.z : p.x) * 3.0f) - 0.5f; s.base *= 0.55f + 0.6f * sqrt(max(0.0f, 1.0f - 4.0f * a * a)); s.emit = s.base * mix(vec3(0.38f, 0.26f, 0.27f), vec3(0.14f, 0.135f, 0.20f), clamp(P.y / 170.0f, 0.0f, 1.0f)); break; }
    case M_TILEWALL: {
        float h = dot(p, fN), streak = fbm(vec3(h * 1.6f, p.y * 0.05f, float(seed & 63u)), 4), g = fbm(sp * 0.7f, oct); vec3 k = hash33(ivec3(int(seed), 2, 9));
        vec3 c = k.x < 0.26f ? vec3(0.40f, 0.36f, 0.30f) : k.x < 0.46f ? vec3(0.40f, 0.245f, 0.20f) : k.x < 0.62f ? vec3(0.23f, 0.10f, 0.065f) : k.x < 0.80f ? vec3(0.34f, 0.36f, 0.35f) : k.x < 0.90f ? vec3(0.18f, 0.27f, 0.25f) : vec3(0.42f, 0.33f, 0.18f);
        c *= 0.8f + 0.4f * k.y; if (dist < 70.0f) { vec2 b = vec2(h / 0.22f, p.y / 0.085f), e = abs(fract(b) - 0.5f); c *= 0.80f + 0.4f * hash32(floor(b), seed).x; if (e.x > 0.46f || e.y > 0.42f) c *= 0.62f; if (hash32(floor(vec2(h, p.y) / 0.9f), seed + 1u).x > 0.985f) c = vec3(0.16f, 0.15f, 0.14f); }
        c *= 0.55f + 0.7f * g; c *= mix(0.32f, 1.1f, smoothstep(0.28f, 0.60f, streak)); s.base = c; s.rough = 0.6f; s.coat = 0.7f + 0.3f * up; s.coatRough = 0.20f; s.Nc = bump(N, sp * 7.0f, 0.06f);
        s.emit = s.base * mix(vec3(0.46f, 0.31f, 0.29f), vec3(0.17f, 0.155f, 0.22f), clamp(P.y / 170.0f, 0.0f, 1.0f)) * (0.85f - 0.35f * N.y); break; }
    case M_SEAT: s.base = vec3(0.10f, 0.035f, 0.022f) * (0.6f + 0.7f * fbm(sp * 14.0f, 3)); s.rough = 0.55f; s.emit = s.base * vec3(0.55f, 0.40f, 0.22f); break;
    case M_SKIN: s.base = vec3(0.42f, 0.24f, 0.16f); s.rough = 0.5f; s.emit = I.seed == 99u ? s.base * vec3(0.30f, 0.24f, 0.16f) : vec3(0); break;
    case M_CLOTH: s.base = I.seed == 99u ? vec3(0.06f, 0.055f, 0.05f) : I.color * (0.35f + 0.5f * fbm(sp * 6.0f, 3)); s.rough = 0.95f; s.coat = 0.25f; s.coatRough = 0.4f; if (I.seed == 99u) s.emit = s.base * 0.25f; break;
    case M_STROBE_R: s.base = vec3(0.3f, 0.01f, 0.01f); s.emitL = vec3(1.0f, 0.03f, 0.02f) * (0.4f + 46.0f * I.p2); s.coat = 1.0f; s.coatRough = 0.06f; break;
    case M_STROBE_B: s.base = vec3(0.01f, 0.03f, 0.3f); s.emitL = vec3(0.03f, 0.13f, 1.0f) * (0.4f + 60.0f * I.p3); s.coat = 1.0f; s.coatRough = 0.06f; break;
    case M_DASH: { vec2 g = uv * vec2(24.0f, 4.0f); vec3 h = hash32(floor(g), 4u); s.emit = (h.x > 0.45f ? mix(vec3(0.1f, 0.9f, 0.55f), vec3(1.0f, 0.45f, 0.08f), step(0.6f, h.y)) * 1.6f : vec3(0.02f)) * step(0.15f, fract(g.x)) * step(0.2f, fract(g.y)); break; }
    case M_UMBRELLA: { vec3 h = hash33(ivec3(int(seed), 5, 5)); s.base = h.x < 0.5f ? vec3(0.02f) : h * 0.4f; s.rough = 0.6f; s.coat = 1.0f; s.coatRough = 0.12f; break; }
    case M_SIGNAL: s.emitL = vec3(1.0f, 0.05f, 0.02f) * 14.0f; break;
    }
    return s;
}
