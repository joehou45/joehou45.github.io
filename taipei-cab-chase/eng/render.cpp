// CPU path tracer on Embree: the Cab 9 Chase shader (MIT, ezjones) ported from GLSL ray queries.
#include <immintrin.h>
#include <embree4/rtcore.h>
#include <atomic>
#include <thread>
#include <stdexcept>
#include <chrono>
#include <filesystem>
#ifdef _WIN32
#define NOMINMAX
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#endif
#define GLM_FORCE_SWIZZLE
#define GLM_FORCE_XYZW_ONLY_OFF
#include <glm/glm.hpp>
#include "../src/gpu.h"
#include "../src/words_tw.h"

namespace R {
using glm::vec2; using glm::vec3; using glm::vec4; using glm::ivec2; using glm::ivec3; using glm::uvec3; using glm::mat3; using glm::uint;
using glm::max; using glm::min; using glm::mix; using glm::clamp; using glm::dot; using glm::cross; using glm::normalize; using glm::length; using glm::floor; using glm::fract; using glm::abs; using glm::sqrt; using glm::pow; using glm::exp; using glm::log; using glm::sin; using glm::cos; using glm::atan; using glm::step; using glm::smoothstep; using glm::sign; using glm::mod; using glm::reflect; using glm::transpose; using glm::any; using glm::lessThan; using glm::greaterThanEqual;
struct Vtx { vec3 p; uint n; vec2 uv; };
struct Inst { uint vtx, idx, tri, seed; vec3 color; float p0; uint word; float p1, p2, p3; };
struct Light { vec4 a, b, c, d, e; };
static const float PI = 3.14159265f; static const int GLYPH_SEGS = 14; static const uint WORD_LEN = 12u;
static const float CELL = 20.0f; static const ivec3 GRID(160, 15, 160);
static float FOG = 0.0016f; static const float FOG_H = 130.0f;
static const vec4* glyphs; static const uint* words; static const uint8_t* cjk; static int cjkN;
static const Light *lightS, *lightD; static const uint *offS, *idxS, *offD, *idxD;
static const uint CABWORD = TW_CAB, COPWORD = TW_POLICE;
#include "materials.inl"
static thread_local uint rs;
static RTCScene top;
#include "trace_a.inl"
static inline bool occluded(vec3 o, vec3 d, float t) {
    RTCRay r; r.org_x = o.x; r.org_y = o.y; r.org_z = o.z; r.dir_x = d.x; r.dir_y = d.y; r.dir_z = d.z; r.tnear = 0; r.tfar = t; r.time = 0; r.mask = 0xff; r.flags = 0; r.id = 0;
    RTCOccludedArguments a; rtcInitOccludedArguments(&a); rtcOccluded1(top, &r, &a); return r.tfar < 0;
}
static inline bool closest(vec3 o, vec3 d, float t0, float t1, uint mask, RTCRayHit& q) {
    q.ray = {o.x, o.y, o.z, t0, d.x, d.y, d.z, 0, t1, mask, 0, 0}; q.hit.geomID = q.hit.instID[0] = RTC_INVALID_GEOMETRY_ID; rtcIntersect1(top, &q); return q.hit.geomID != RTC_INVALID_GEOMETRY_ID;
}
#include "trace_b.inl"
struct Cam { vec3 pos, fwd, right, up; float th; };
struct Ctx {
    const Vtx* verts; const uint* indices; const uint* triMat; const Inst* insts; const float (*xf)[12]; uint heroBase; Cam cam; float time;
    struct Hit { uint ii, prim; vec2 bc; float t; };
    // One path. aux: albedo, normal, depth. hitOut: first visible surface, for reprojection.
    vec3 trace(vec2 ndc, float asp, vec3& aAlb, vec3& aN, float& aDepth, Hit& fh, int maxB) const {
        vec3 o = cam.pos, d = normalize(cam.fwd + cam.right * (ndc.x * asp * cam.th) + cam.up * (ndc.y * cam.th));
        vec3 L(0), T(1); bool glossy = true, haveAux = false; aAlb = vec3(0); aN = vec3(0); aDepth = 2000; float travelled = 0; int glass = 0; bool clampOn = false; gTau = 0; fh.ii = ~0u;
        for (int b = 0; b < maxB;) {
            bool first = b == 0 && glass == 0; RTCRayHit q; bool hit = closest(o, d, first ? .15f : 0, 3000, 0xff, q); float t = hit ? q.ray.tfar : 3000.f;
            if (first) {
                if (hit) { fh = {q.hit.instPrimID[0] + (q.hit.instID[0] ? heroBase : 0), q.hit.primID, {q.hit.u, q.hit.v}, t}; } else fh.t = 3000;
                float TT = min(t, 260.f), k = log((TT + 12.f) / 12.f), ts = 12.f * (exp(rnd() * k) - 1.f); vec3 fp = o + d * ts; Surf none;
                float dens = 0.0024f * exp(-max(fp.y, 0.f) / FOG_H) * exp(-fogDepth(o, d, ts)) * (ts + 12.f) * k; L += min(direct(fp, vec3(0), -d, none, true, 4) * dens, vec3(.9f));
            }
            float tr = exp(-fogDepth(o, d, t)); L += T * (1.f - tr) * glow(o.y + d.y * min(t, 300.f) * .5f); T *= tr;
            if (!hit) { L += T * sky(d) * (b == 0 ? 1.f : 1.3f); if (!haveAux) aAlb = vec3(.1f); break; }
            uint ii = q.hit.instPrimID[0] + (q.hit.instID[0] ? heroBase : 0), prim = q.hit.primID; const Inst& I = insts[ii]; const float* m = xf[ii];
            uint i0 = indices[I.idx + prim * 3] + I.vtx, i1 = indices[I.idx + prim * 3 + 1] + I.vtx, i2 = indices[I.idx + prim * 3 + 2] + I.vtx; const Vtx &A = verts[i0], &B = verts[i1], &C = verts[i2];
            vec2 bc(q.hit.u, q.hit.v); vec3 w(1 - bc.x - bc.y, bc.x, bc.y), p = A.p * w.x + B.p * w.y + C.p * w.z; vec2 uv = A.uv * w.x + B.uv * w.y + C.uv * w.z;
            mat3 M(m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]); vec3 X = M[0], Y = M[1], Z = M[2]; vec3 cx = cross(Y, Z), cy = cross(Z, X), cz = cross(X, Y); float det = dot(X, cx);
            vec3 gO = cross(B.p - A.p, C.p - A.p), nO = normalize(unpackN(A.n) * w.x + unpackN(B.n) * w.y + unpackN(C.n) * w.z);
            auto nm = [&](vec3 n) { return normalize((cx * n.x + cy * n.y + cz * n.z) * (det > 0 ? 1.f : -1.f)); };
            vec3 Ng = nm(gO), N = nm(nO); if (dot(Ng, d) > 0) Ng = -Ng; if (dot(N, Ng) < 0) { N = -N; nO = -nO; }
            vec3 V = -d, P = o + d * t; travelled += t; uint mat = triMat[I.tri + prim];
            vec3 vO = normalize(vec3(dot(cx, d), dot(cy, d), dot(cz, d)) / det); vec2 du1 = B.uv - A.uv, du2 = C.uv - A.uv; vec3 To = (B.p - A.p) * du2.y - (C.p - A.p) * du1.y; if (du1.x * du2.y - du2.x * du1.y < 0) To = -To;
            Surf s = surface(mat, I, P, p, nO, N, uv, vO, To, travelled, time, b);
            if (dot(s.N, V) < .02f) s.N = normalize(s.N + V * (.03f - dot(s.N, V))); if (dot(s.Nc, V) < .02f) s.Nc = normalize(s.Nc + V * (.03f - dot(s.Nc, V)));
            float eps = .003f + 2e-5f * t;
            if (mat == M_CLEARGLASS) {
                float F = coatF(s, dot(s.Nc, V)); if (glass++ > 5) break;
                if (rnd() >= F) { T *= vec3(.80f, .86f, .84f); if (!haveAux) aDepth = travelled; o = P - Ng * eps; d = normalize(d + (N - s.Nc) * .10f); continue; }
                if (!haveAux) { haveAux = true; aAlb = vec3(.35f); aN = N; aDepth = travelled; } d = reflect(d, s.Nc); if (dot(d, Ng) <= 0) break; o = P + Ng * eps; glossy = true; b++; clampOn = true; continue;
            }
            vec3 em = s.emit + (glossy ? s.emitL : vec3(0)); vec3 add = T * em; L += clampOn ? min(add, vec3(5)) : add;
            if (!haveAux) { haveAux = true; aAlb = clamp(s.base + em / (1.f + em) + .02f, 0.f, 1.f); aN = s.N; aDepth = travelled; }
            if (b == maxB - 1) break;
            vec3 dl = T * direct(P + Ng * eps, Ng, V, s, false, b == 0 ? 8 : 3); L += min(dl, vec3(clampOn ? 3.f : 16.f));
            float fc = coatF(s, max(dot(s.Nc, V), 0.f)); vec3 f0 = mix(vec3(.04f), s.base, s.metal), Fb = schlick(f0, max(dot(s.N, V), 0.f)), df = s.base * (1.f - s.metal);
            float wc = max(fc, s.coat > 0 ? .12f : 0.f), wsp = (1 - fc) * lum(Fb), wd = (1 - fc) * lum(df) * (1 - lum(Fb)), tot = wc + wsp + wd; if (tot < 1e-5f) break; float r = rnd() * tot; vec3 tx, ty;
            if (r < wc + wsp) {
                bool ct2 = r < wc; vec3 n = ct2 ? s.Nc : s.N; float rg = ct2 ? s.coatRough : s.rough, a = max(rg * rg, 1e-4f); if (b > 0) a = max(a, .01f); basis(n, tx, ty);
                vec3 v(dot(V, tx), dot(V, ty), max(dot(V, n), .01f)), h = sampleVNDF(v, a, rnd2()), l = reflect(-v, h); if (l.z <= 0) break; vec3 F = ct2 ? vec3(coatF(s, dot(v, h))) : (1 - fc) * schlick(f0, dot(v, h));
                T *= F * smithG1(l.z, a) * tot / (ct2 ? wc : wsp); d = tx * l.x + ty * l.y + n * l.z; glossy = rg < GLOSSY; if (!ct2 && s.rough < GLOSSY) glossy = true;
            } else { basis(s.N, tx, ty); vec2 u = rnd2(); float q2 = sqrt(u.x), ph = 6.2832f * u.y; d = normalize(tx * q2 * cosf(ph) + ty * q2 * sinf(ph) + s.N * sqrt(1 - u.x)); T *= (1 - fc) * df * (1.f - Fb) * tot / wd; glossy = false; }
            if (dot(d, Ng) <= 0) break; o = P + Ng * eps; clampOn = true; b++;
            float mt = max(T.x, max(T.y, T.z)); { float k = clamp(mt * 2.5f, .05f, 1.f); if (rnd() > k) break; T /= k; }
        }
        if (!(L.x + L.y + L.z < 1e9f)) L = vec3(0); return L;
    }
};
}  // namespace R

struct Gpu::Impl {
    int w, h; RTCDevice dev; std::vector<RTCScene> scn; std::vector<Vertex> v; std::vector<uint32_t> idx, mat, vOff, iOff, tOff; LightGrid lg; const Scene* s;
};
// cjk.bin holds the Chinese sign glyphs: looked up beside the program first, then in the current folder.
static FILE* openData(const char* name) {
#ifdef _WIN32
    wchar_t b[32768]; DWORD k = GetModuleFileNameW(nullptr, b, 32768); auto path = std::filesystem::path(std::wstring(b, k)).parent_path() / name; if (FILE* f = _wfopen(path.c_str(), L"rb")) return f;
#else
    std::error_code e; auto path = std::filesystem::read_symlink("/proc/self/exe", e).parent_path() / name; if (FILE* f = std::fopen(path.c_str(), "rb")) return f;
#endif
    return std::fopen(name, "rb");
}
static const uint8_t* loadCjk(int& n) { static std::vector<uint8_t> d; FILE* f = openData("cjk.bin"); if (!f) throw std::runtime_error("cjk.bin not found: keep it next to the program"); std::fseek(f, 0, SEEK_END); d.resize(std::ftell(f)); std::rewind(f); (void)!std::fread(d.data(), 1, d.size(), f); std::fclose(f); n = int(d.size() / 4096); return d.data(); }
Gpu::Gpu(const Scene& s, int w, int h, int, bool, bool) : p(new Impl) {
    auto& g = *p; g.w = w; g.h = h; g.s = &s; g.dev = rtcNewDevice(("threads=" + std::to_string(threadCount())).c_str()); if (!g.dev) throw std::runtime_error("Embree could not start");
    for (auto& m : s.protos) { g.vOff.push_back(g.v.size()); g.iOff.push_back(g.idx.size()); g.tOff.push_back(g.mat.size()); g.v.insert(g.v.end(), m.v.begin(), m.v.end()); g.idx.insert(g.idx.end(), m.idx.begin(), m.idx.end()); g.mat.insert(g.mat.end(), m.mat.begin(), m.mat.end()); }
    g.v.push_back({}); 
    for (size_t i = 0; i < s.protos.size(); i++) {
        auto& m = s.protos[i]; RTCScene sc = rtcNewScene(g.dev); RTCGeometry ge = rtcNewGeometry(g.dev, RTC_GEOMETRY_TYPE_TRIANGLE);
        rtcSetSharedGeometryBuffer(ge, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, g.v.data() + g.vOff[i], 0, sizeof(Vertex), m.v.size()); rtcSetSharedGeometryBuffer(ge, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, g.idx.data() + g.iOff[i], 0, 12, m.idx.size() / 3);
        rtcSetGeometryMask(ge, 0xff); rtcCommitGeometry(ge); rtcAttachGeometry(sc, ge); rtcReleaseGeometry(ge); rtcSetSceneBuildQuality(sc, RTC_BUILD_QUALITY_MEDIUM); rtcCommitScene(sc); g.scn.push_back(sc);
    }
    g.lg = buildGrid(s.staticLights); R::lightS = reinterpret_cast<const R::Light*>(s.staticLights.data()); R::offS = g.lg.offset.data(); R::idxS = g.lg.index.data();
    R::glyphs = reinterpret_cast<const R::vec4*>(s.font.segs.data()); R::words = s.font.words.data(); R::cjk = loadCjk(R::cjkN);
}
Gpu::~Gpu() {}
std::string Gpu::deviceName() const { return "Embree CPU, " + std::to_string(threadCount()) + " threads, " +
#ifdef __AVX512F__
    "AVX-512";
#else
    "AVX2";
#endif
 }
void Gpu::render(Scene& s, float t, float shutter, int spp, uint32_t frame, GBuffer& out) {
    auto& g = *p; s.gather(t); uint32_t n = s.insts.size(), hero = 0; for (uint32_t i = 0; i < n; i++) { uint32_t k = s.protoOf[i]; s.insts[i].vtx = g.vOff[k]; s.insts[i].idx = g.iOff[k]; s.insts[i].tri = g.tOff[k]; }
    std::vector<float> X0(n * 12), Xa(n * 12), Xb(n * 12), Xp(n * 12); using M = float (*)[12]; const float dt = 1.f / 24; 
    std::thread th([&] { s.transforms(t, (M)X0.data()); s.transforms(t - dt, (M)Xp.data()); }); s.transforms(t - shutter / 2, (M)Xa.data()); s.transforms(t + shutter / 2, (M)Xb.data()); th.join();
    RTCScene top = rtcNewScene(g.dev); std::vector<uint32_t> pi(s.protoOf.begin(), s.protoOf.end()); RTCGeometry ge = rtcNewGeometry(g.dev, RTC_GEOMETRY_TYPE_INSTANCE_ARRAY);
    rtcSetGeometryInstancedScenes(ge, g.scn.data(), g.scn.size()); rtcSetSharedGeometryBuffer(ge, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT, pi.data(), 0, 4, n); rtcSetSharedGeometryBuffer(ge, RTC_BUFFER_TYPE_TRANSFORM, 0, RTC_FORMAT_FLOAT3X4_ROW_MAJOR, X0.data(), 0, 48, n);
    rtcSetGeometryMask(ge, 0xff); rtcCommitGeometry(ge); rtcAttachGeometry(top, ge); rtcReleaseGeometry(ge); rtcSetSceneBuildQuality(top, RTC_BUILD_QUALITY_MEDIUM); rtcCommitScene(top); R::top = top;
    LightGrid lg = buildGrid(s.lights); R::lightD = reinterpret_cast<const R::Light*>(s.lights.data()); R::offD = lg.offset.data(); R::idxD = lg.index.data();
    auto cv = [](const Camera& c) { R::Cam q; std::memcpy(&q, &c, 52); return q; };
    R::Ctx c{reinterpret_cast<const R::Vtx*>(g.v.data()), g.idx.data(), g.mat.data(), reinterpret_cast<const R::Inst*>(s.insts.data()), (M)X0.data(), hero, cv(s.camera(t)), t};
    R::Cam ca = cv(s.camera(t - shutter / 2)), cb = cv(s.camera(t + shutter / 2)), cp = cv(s.camera(t - dt));
    const int w = g.w, h = g.h, N = w * h; out.w = w; out.h = h; out.color.assign(N * 3, 0); out.albedo.assign(N * 3, 0); out.normal.assign(N * 3, 0); out.depth.assign(N, 0); out.motion.assign(N * 2, 0); out.prev.assign(N * 3, 0); out.id.assign(N, ~0u);
    std::atomic<int> next{0}; const int TS = 16, tx = (w + TS - 1) / TS, ty = (h + TS - 1) / TS; std::vector<std::thread> pool; const float asp = float(w) / h;
    for (int k = 0; k < threadCount(); k++) pool.emplace_back([&] {
        _mm_setcsr(_mm_getcsr() | 0x8040);
        for (int ti; (ti = next++) < tx * ty;) for (int y = ti / tx * TS; y < std::min(h, (ti / tx + 1) * TS); y++) for (int x = ti % tx * TS; x < std::min(w, (ti % tx + 1) * TS); x++) {
            int i = y * w + x; R::vec3 C(0), A(0), Nn(0); float D = 0; R::Ctx::Hit fh, f0; R::rs = R::pcg3(R::uvec3(x, y, frame)).x;
            for (int q = 0; q < spp; q++) {
                R::vec2 j((q + .5f) / spp + (frame * .61803f - floorf(frame * .61803f)) , ((q * 7 + 3) % (2 * spp)) * .5f / spp + (frame * .7548f - floorf(frame * .7548f))); j = R::fract(j); j = (j - .5f) * 1.15f;
                R::vec2 ndc = (R::vec2(x, y) + .5f + j) / R::vec2(w, h) * 2.f - 1.f; ndc.y = -ndc.y; R::vec3 a, nn; float d; C += c.trace(ndc, asp, a, nn, d, fh, 3); A += a; Nn += nn; D += d; if (!q) f0 = fh;
            }
            float k1 = 1.f / spp; C *= k1; A *= k1; Nn *= k1; for (int e = 0; e < 3; e++) { out.color[i * 3 + e] = C[e]; out.albedo[i * 3 + e] = A[e]; out.normal[i * 3 + e] = Nn[e]; } out.depth[i] = D * k1;
            // Where this surface point was at shutter open, shutter close and in the previous frame.
            R::vec3 po, wp; auto proj = [&](const R::Cam& cc, R::vec3 P) { R::vec3 dd = P - cc.pos; float z = std::max(.05f, dot(dd, cc.fwd)); float kk = 1 / (z * cc.th); return R::vec3((dot(dd, cc.right) * kk / asp * .5f + .5f) * w, (.5f - dot(dd, cc.up) * kk * .5f) * h, z); };
            auto at = [&](const std::vector<float>& xx) { const float* m = &xx[size_t(f0.ii) * 12]; return R::vec3(m[0] * po.x + m[1] * po.y + m[2] * po.z + m[3], m[4] * po.x + m[5] * po.y + m[6] * po.z + m[7], m[8] * po.x + m[9] * po.y + m[10] * po.z + m[11]); };
            R::vec3 a, b, q;
            if (f0.ii != ~0u) { const auto& I = c.insts[f0.ii]; auto V = [&](int e) { return c.verts[c.indices[I.idx + f0.prim * 3 + e] + I.vtx].p; }; po = V(0) * (1 - f0.bc.x - f0.bc.y) + V(1) * f0.bc.x + V(2) * f0.bc.y; a = proj(ca, at(Xa)); b = proj(cb, at(Xb)); q = proj(cp, at(Xp)); out.id[i] = s.protoOf[f0.ii]; }
            else { R::vec2 ndc = (R::vec2(x, y) + .5f) / R::vec2(w, h) * 2.f - 1.f; R::vec3 dd = normalize(c.cam.fwd + c.cam.right * (ndc.x * asp * c.cam.th) - c.cam.up * (ndc.y * c.cam.th)) * 3000.f; a = proj(ca, ca.pos + dd); b = proj(cb, cb.pos + dd); q = proj(cp, cp.pos + dd); }
            out.motion[i * 2] = b.x - a.x; out.motion[i * 2 + 1] = b.y - a.y; out.prev[i * 3] = q.x; out.prev[i * 3 + 1] = q.y; out.prev[i * 3 + 2] = q.z;
        }
    });
    for (auto& x : pool) x.join(); rtcReleaseScene(top);
}
