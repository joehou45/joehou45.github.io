#include "scene.h"
#include "vehicles.h"
#include "words_tw.h"
#include <array>
#include <cstdio>
#include <thread>

namespace {
void chRoof2(Mesh& m) { for (int k = -1; k <= 1; k += 2) m.quad({-11.4f, 23.4f, k * 2.2f}, {11.4f, 23.4f, k * 2.2f}, {10.4f, 25.4f, 0}, {-10.4f, 25.4f, 0}, M_REDTILE); m.box({-11.4f, 23.1f, -2.2f}, {11.4f, 23.4f, 2.2f}, M_GOLDTILE); }
template <class F> void parallelFor(int n, F f) {
    int T = threadCount(); std::vector<std::thread> th;
    for (int k = 0; k < T; k++) th.emplace_back([=, &f] { for (int i = k; i < n; i += T) f(i); });
    for (auto& t : th) t.join();
}
vec3 palette(Rng& r) {
    static const vec3 c[] = {{1.f, .10f, .45f}, {.08f, .75f, 1.f}, {1.f, .42f, .06f}, {1.f, .07f, .05f}, {.12f, 1.f, .42f}, {.55f, .18f, 1.f}, {.85f, .9f, 1.f}, {.05f, .35f, 1.f}, {1.f, .72f, .25f}};
    return c[r.below(9)];
}
struct Rect { float x0, x1, z0, z1; };
// Ground kept free of ordinary buildings, street furniture and traffic: the landmarks and their squares.
const Rect CLEAR[] = {{1350, 1452, 860, 952}, {1640, 1775, 752, 848}, {1512, 1688, 1112, 1194}, {1310, 1478, 1036, 1164}, {1446, 1554, 1405, 1455}, {1722, 1835, 1226, 1374}, {1668, 1732, 1548, 1612}, {1328, 1462, 1432, 1568}, {1440, 1560, 1836, 1932}, {1762, 1880, 1750, 1845}, {1728, 1802, 1845, 1882}, {1678, 1722, 1966, 2014}};
const Rect MARKET{1690, 1710, 1888, 1966};
bool blocked(vec3 p, float g = 0) { for (auto& r : CLEAR) if (p.x > r.x0 - g && p.x < r.x1 + g && p.z > r.z0 - g && p.z < r.z1 + g) return true; return p.x > MARKET.x0 - g && p.x < MARKET.x1 + g && p.z > MARKET.z0 - g && p.z < MARKET.z1 + g; }
const int LOWB[][2] = {{15, 10}, {16, 10}, {14, 11}, {14, 12}, {15, 12}, {14, 10}, {15, 13}, {13, 10}, {13, 11}, {16, 12}, {17, 12}, {17, 13}, {15, 14}, {14, 14}, {13, 14}, {14, 15}, {15, 17}, {14, 17}, {14, 18}, {15, 18}, {16, 17}, {16, 18}, {17, 17}, {16, 19}, {17, 19}, {15, 11}, {16, 11}, {13, 8}, {14, 8}};
bool lowBlock(int x, int z) { for (auto& b : LOWB) if (b[0] == x && b[1] == z) return true; return false; }
const float MRT[] = {1000, 1200, 1700};
vec3 boxColor(Rng& r) { static const vec3 c[] = {{1.f, .05f, .03f}, {1.f, .05f, .03f}, {.03f, .16f, 1.f}, {.02f, .55f, .16f}, {1.f, .34f, .02f}, {.95f, .04f, .22f}, {1.f, .58f, .04f}, {.02f, .42f, .62f}}; return c[r.below(8)]; }
vec3 carColor(Rng& r) {
    static const vec3 c[] = {{.42f, .05f, .04f}, {.05f, .10f, .26f}, {.50f, .49f, .45f}, {.035f, .037f, .04f}, {.10f, .22f, .18f}, {.45f, .30f, .09f}, {.24f, .25f, .27f}, {.32f, .13f, .05f}, {.12f, .26f, .33f}, {.62f, .60f, .55f}, {.20f, .06f, .10f}};
    return c[r.below(11)];
}
Box3 bound(const Mesh& m, const Xform& x) {
    vec3 lo(1e9f), hi(-1e9f);
    for (auto& v : m.v) for (int k = 0; k < 3; k++) { lo[k] = std::min(lo[k], v.p[k]); hi[k] = std::max(hi[k], v.p[k]); }
    Box3 b{vec3(1e9f), vec3(-1e9f)};
    for (int i = 0; i < 8; i++) { vec3 p = x.point({i & 1 ? hi.x : lo.x, i & 2 ? hi.y : lo.y, i & 4 ? hi.z : lo.z}); for (int k = 0; k < 3; k++) { b.lo[k] = std::min(b.lo[k], p[k]); b.hi[k] = std::max(b.hi[k], p[k]); } }
    return b;
}
float boxDist(const Box3& b, vec3 p) {
    vec3 d; for (int k = 0; k < 3; k++) d[k] = std::max({b.lo[k] - p[k], p[k] - b.hi[k], 0.f}); return length(d);
}
GpuLight spot(vec3 p, vec3 dir, vec3 col, float R, float cosOut, float cosIn, vec3 vel = {}) {
    dir = normalize(dir); return {{p.x, p.y, p.z, R}, {col.x, col.y, col.z, 0}, {dir.x, dir.y, dir.z, cosOut}, {0, 0, 0, cosIn}, {vel.x, vel.y, vel.z, 0}};
}
GpuLight rect(vec3 p, vec3 n, vec3 hu, vec3 hv, vec3 rad, bool two) {
    float area = 4 * length(hu) * length(hv), lum = std::max({rad.x, rad.y, rad.z}), R = clampf(std::sqrt(lum * area / .03f), 10, 75);
    return {{p.x, p.y, p.z, R}, {rad.x, rad.y, rad.z, 1}, {n.x, n.y, n.z, 0}, {hu.x, hu.y, hu.z, two ? 1.f : 0.f}, {hv.x, hv.y, hv.z, 0}};
}
}  // namespace

LightGrid buildGrid(const std::vector<GpuLight>& L) {
    LightGrid g; g.offset.assign(GX * GY * GZ + 1, 0);
    auto each = [&](auto fn) {
        for (uint32_t i = 0; i < L.size(); i++) {
            vec3 p{L[i].a.x, L[i].a.y, L[i].a.z}; float R = L[i].a.w;
            if (L[i].b.w == 0 && L[i].c.w > .5f) { p += vec3(L[i].c.x, L[i].c.y, L[i].c.z) * (R * .5f); R *= .62f; }  // narrow cone
            int lo[3], hi[3]; const int D[3] = {GX, GY, GZ};
            for (int k = 0; k < 3; k++) { lo[k] = std::max(0, int(std::floor((p[k] - R) / CELL))); hi[k] = std::min(D[k] - 1, int(std::floor((p[k] + R) / CELL))); }
            for (int z = lo[2]; z <= hi[2]; z++) for (int y = lo[1]; y <= hi[1]; y++) for (int x = lo[0]; x <= hi[0]; x++) {
                Box3 b{{x * CELL, y * CELL, z * CELL}, {(x + 1) * CELL, (y + 1) * CELL, (z + 1) * CELL}};
                if (boxDist(b, p) <= R) fn((z * GY + y) * GX + x, i);
            }
        }
    };
    each([&](int c, uint32_t) { g.offset[c + 1]++; });
    for (size_t i = 1; i < g.offset.size(); i++) g.offset[i] += g.offset[i - 1];
    g.index.resize(std::max<size_t>(1, g.offset.back())); std::vector<uint32_t> cur(g.offset.begin(), g.offset.end() - 1);
    each([&](int c, uint32_t i) { g.index[cur[c]++] = i; });
    return g;
}

vec3 Mover::position(float t) const {
    vec3 p = origin; float u = u0 + (kind == 1 ? 4.5f * t / 30 + .12f * std::sin(t * .9f + phase) : speed * t) * dir;
    if (kind != 1) { u = std::fmod(u, WORLD); if (u < 0) u += WORLD; }
    p[axis] += u;
    if (kind == 2) { p.y += .5f * std::sin(t * .8f + phase); p[2 - axis] += .5f * std::sin(t * .5f + phase * 2); }
    if (kind == 3) p.y += .025f * std::fabs(std::sin(t * 5 + phase));
    return p;
}
Xform Mover::xform(float t) const {
    float a = axis == 0 ? (dir > 0 ? PI / 2 : -PI / 2) : (dir > 0 ? 0 : PI);
    Xform r = rotY(a); if (kind == 2) r = r * rotZ(.05f * std::sin(t * .5f + phase)) * rotX(.03f);
    if (kind == 0 || kind == 1) r = r * rotZ(.012f * std::sin(phase * 9));
    r.T = position(t); return r;
}

bool Scene::nearPath(const Box3& b, float margin) const {  // would this box come within `margin` of anybody?
    vec3 mid = (b.lo + b.hi) * .5f; float ext = length(b.hi - b.lo) * .5f;
    for (int i = 0; i < T_; i += 5) {
        if (length(cab_[i].pos - mid) > ext + 130) { i += 60; continue; }
        if (boxDist(b, cab_[i].pos) < margin + 1 || boxDist(b, cam_[i].pos) < margin) return true;
        for (int c = 0; c < 2; c++) if (boxDist(b, cop_[c][i].pos) < margin) return true;
    }
    return boxDist(b, cop_[2][0].pos) < margin + 2 || boxDist(b, cop_[3][0].pos) < margin + 2;
}

// ---------------------------------------------------------------- static world
void Scene::buildCity() {
    Rng rng(4242);
    auto add = [&](uint32_t proto, const Xform& x, GpuInst gi, float cull, bool solid = false) { stat_.push_back({proto, x, gi, cull, solid ? bound(protos[proto], x) : Box3{x.T, x.T}, solid}); };
    const int NT = 44, NM = 10; std::vector<BuildingProto> B(NT + NM);
    parallelFor(NT + NM, [&](int i) { B[i] = buildTower(i, i >= NT); });
    std::vector<int> low, high; uint32_t b0 = uint32_t(protos.size());
    for (int i = 0; i < NT + NM; i++) { protos.push_back(std::move(B[i].mesh)); if (i < NT) (B[i].height < 31 ? low : high).push_back(i); }
    auto push = [&](Mesh m) { protos.push_back(std::move(m)); return uint32_t(protos.size() - 1); };
    uint32_t ground = push(buildGround(WORLD)), walk = push(buildSidewalkBlock()), sign = push(buildSign()), screen = push(buildScreen());
    std::vector<vec3> lampPos[5]; uint32_t kit = uint32_t(protos.size()); for (int i = 0; i < 5; i++) push(buildStreetKit(i, lampPos[i]));
    uint32_t bridge = uint32_t(protos.size()); for (int i = 0; i < 3; i++) push(buildSkybridge(i));
    uint32_t cables = uint32_t(protos.size()); for (int i = 0; i < 4; i++) push(buildCables(i));

    auto rotatedAt = [](vec3 p, float a) { Xform x = rotY(a); x.T = p; return x; };
    uint32_t tree = uint32_t(protos.size()); for (int i = 0; i < 4; i++) push(buildTree(i)); uint32_t palm = push(buildPalm());
    add(ground, {}, {}, 1e9f);
    auto building = [&](int idx, vec3 c) {
        if (blocked(c, B[idx].half + 1.5f)) return;
        const BuildingProto& p = B[idx]; Xform x = rotY(rng.below(4) * PI / 2); x.T = c + vec3(0, .1f, 0);
        GpuInst g; g.seed = rng.u() & 0xffff; float d = rng.range(.55f, 1.1f); float db = d * rng.range(.75f, 1.15f), dr = d * rng.range(.8f, 1.15f); g.color = mix(vec3(d), vec3(dr, d, db), .8f); g.p0 = rng.range(0, 1); g.p1 = rng.range(0, 1);
        vec3 led = palette(rng); g.p2 = led.x; g.p3 = led.y; g.word = uint32_t(led.z * 255);
        stat_.push_back({b0 + idx, x, g, 1900, {}, false});
        for (auto& s : p.solids) stat_.push_back({~0u, {}, {}, 0, {c + s.lo, c + s.hi}, true});
        float bx = c.x - std::floor(c.x / PITCH) * PITCH - 50, bz = c.z - std::floor(c.z / PITCH) * PITCH - 50;
        const vec3 dirs[4] = {{1, 0, 0}, {-1, 0, 0}, {0, 0, 1}, {0, 0, -1}};
        for (auto& Nn : dirs) {
            bool street = p.half > 20 || (Nn.x != 0 ? Nn.x * bx > 0 : Nn.z * bz > 0); if (!street) continue;
            vec3 T = cross({0, 1, 0}, Nn), face = c + Nn * p.half;
            float warm = rng.f(); vec3 sc = warm < .6f ? vec3(1.f, .62f, .30f) : warm < .85f ? vec3(.75f, .9f, 1.f) : palette(rng);
            staticLights.push_back(rect(face + Nn * .7f + vec3(0, 2.3f, 0), Nn, T * (p.half * .8f), {0, 1.3f, 0}, sc * .75f, false));
            auto place = [&](uint32_t proto, vec3 pos, vec3 X, vec3 Z, float w, float h, float th, vec3 col, float avg, bool two, float style) {
                Xform s; s.X = X * w; s.Y = {0, h, 0}; s.Z = Z * th; s.T = pos; Box3 bb = bound(protos[proto], s); if (nearPath(bb, 3.2f)) return;
                GpuInst q; q.seed = rng.u() & 0xffff; q.color = col; q.word = uint32_t(41 + rng.below(TW_SIGNS)); q.p1 = w / h; q.p2 = style; q.p3 = rng.f();
                stat_.push_back({proto, s, q, 900, bb, true});
                staticLights.push_back(rect(pos + Z * (two ? 0.f : th * .5f + .15f), Z, X * (w / 2), {0, h / 2, 0}, col * avg, two));
            };
            int blades = 2 + rng.below(5) + (p.half > 20 ? 3 : 0);
            for (int i = 0; i < blades; i++) {
                float w = rng.range(1.0f, 2.4f), h = w * rng.range(3.2f, 6.5f), y = rng.range(6.5f + h / 2, std::max(7.f + h / 2, std::min(p.baseTop, 30.f))); bool box = rng.chance(.72f); int st = box ? 1 + rng.below(3) : 0; if (box) w = std::min(w, 1.9f);
                vec3 col = box ? boxColor(rng) : palette(rng); place(sign, face + T * rng.range(-p.half + 1, p.half - 1) + Nn * (w / 2 + .45f) + vec3(0, y, 0), Nn, cross(Nn, {0, 1, 0}), w, h, .32f, col, box ? 1.0f : .7f, true, st);
            }
            for (int q = 0; q < 3; q++) if (rng.chance(.7f)) { float w = rng.range(5, 10.5f), h = rng.range(1.2f, 2.3f); bool box = rng.chance(.75f); int st = box ? 1 + rng.below(3) : 0; vec3 col = box ? boxColor(rng) : palette(rng); float y = rng.range(5.6f, 9.f), u = rng.range(-p.half + w / 2, p.half - w / 2); place(sign, face + T * u + Nn * 1.0f + vec3(0, y, 0), T, Nn, w, h, .4f, col, box ? 1.0f : .7f, false, st); }
            if (rng.chance(.12f)) { float w = rng.range(7, 13), h = w * rng.range(.55f, 1.2f), y = rng.range(12 + h / 2, std::max(13 + h / 2, p.baseTop)); vec3 col = palette(rng); place(screen, face + T * rng.range(-p.half + w / 2, p.half - w / 2) + Nn * 1.5f + vec3(0, y, 0), T, Nn, w, h, .8f, col, 1.1f, false, 0); }
        }
    };
    for (int bz = 0; bz < BLOCKS; bz++) for (int bx = 0; bx < BLOCKS; bx++) {
        vec3 c{bx * PITCH + 50, 0, bz * PITCH + 50}; add(walk, translate(c), {}, 1000);
        float r = length(vec2{bx - 15.5f, bz - 14.f}) / 16;
        if (!lowBlock(bx, bz) && rng.chance(.09f)) { building(NT + rng.below(NM), c); continue; }
        for (int k = 0; k < 4; k++) {
            auto& pool = !low.empty() && (lowBlock(bx, bz) || rng.chance(.52f + .25f * r)) ? low : high;
            building(pool[rng.below(int(pool.size()))], c + vec3(k & 1 ? 18.f : -18.f, 0, k & 2 ? 18.f : -18.f));
        }
    }
    for (int i = 0; i <= BLOCKS; i++) for (int j = 0; j < BLOCKS; j++) for (int ax = 0; ax < 2; ax++) {
        Xform x = ax ? rotY(PI / 2) : Xform{}; x.T = ax ? vec3(j * PITCH, 0, i * PITCH) : vec3(i * PITCH, 0, j * PITCH);
        int v = rng.below(5); GpuInst g; g.seed = rng.u() & 0xffff; g.color = vec3(.5f, .5f, .5f); bool sod = hashu(i, ax) % 5 < 3; vec3 lc = sod ? vec3(1.f, .58f, .24f) : vec3(.78f, .88f, 1.f); g.p1 = lc.x; g.p2 = lc.y; g.p3 = lc.z;
        bool cut = false; for (int q = 10; q < 100; q += 10) cut |= blocked(x.point({0, 0, float(q)}), 4); bool mrt = false; if (ax) for (float z : MRT) mrt |= std::fabs(z - i * PITCH) < 1;
        if (rng.chance(.45f)) for (int q = 14; q < 90; q += 11) for (int sd = -1; sd <= 1; sd += 2) if (vec3 tp = x.point({sd * 12.f, .15f, q + rng.range(-2, 2)}); !blocked(tp, 2)) { GpuInst tg; tg.seed = rng.u() & 0xffff; float ry = rng.range(0, 6); add(tree + rng.below(4), rotatedAt(tp, ry), tg, 420); }
        if (cut) continue; add(kit + v, x, g, 700);
        for (vec3 l : lampPos[v]) staticLights.push_back(spot(x.point(l), {0, -1, 0}, lc * 380.f, 48, -.25f, .80f));
        for (int n = mrt ? 0 : rng.below(3); n > 0; n--) {
            bool br = false; rng.f(); float y = br ? rng.range(18, 95) : rng.range(12, 60); Xform b = (ax ? rotY(PI / 2) : Xform{});
            b.T = x.point({0, y, rng.range(20, 80)}); uint32_t pr = br ? bridge + rng.below(3) : cables + rng.below(4);
            if (nearPath(bound(protos[pr], b), br ? 5.f : 4.f)) continue;
            GpuInst q; q.seed = rng.u() & 0xffff; q.color = vec3(.7f); q.p0 = rng.f(); q.p1 = rng.f(); vec3 led = palette(rng); q.p2 = led.x; q.p3 = led.y; q.word = uint32_t(led.z * 255); add(pr, b, q, 1000, true);
        }
    }

    // ---- Taipei
    auto put = [&](Mesh m, vec3 pos, float yaw, float sc, vec3 color, float h) {
        uint32_t id = push(std::move(m)); Xform x = rotY(yaw) * scaleX(vec3(sc)); x.T = pos; GpuInst g; g.seed = 7; g.color = color; stat_.push_back({id, x, g, 2600, {}, false}); (void)h; return x; };
    auto solid = [&](vec3 lo, vec3 hi) { stat_.push_back({~0u, {}, {}, 0, {lo, hi}, true}); };
    auto text = [&](const Xform& L, vec3 p, int word, float w, float h, float style, vec3 col, float light = .8f) {  // panel on a landmark, in its local frame
        Xform s; float k = length(L.X); vec3 X = L.X / k, Z = L.Z / k; s.X = X * (w * k); s.Y = {0, h * k, 0}; s.Z = Z * .4f; s.T = L.point(p); GpuInst q; q.seed = 12; q.color = col; q.word = uint32_t(word); q.p1 = w / h; q.p2 = style; stat_.push_back({sign, s, q, 1500, {}, false}); staticLights.push_back(rect(s.T + Z * .4f, Z, X * (w * k / 2), {0, h * k / 2, 0}, col * light, false)); };
    auto wash = [&](const Xform& L, vec3 p, float hw, float hh, vec3 col) { float k = length(L.X); staticLights.push_back(rect(L.point(p), L.Z / k, L.X * hw, {0, hh * k, 0}, col, false)); };
    const vec3 warm{1.f, .62f, .30f}, red{1.f, .05f, .03f}, gold{1.f, .58f, .10f}; const float B_ = PI / 2;
    Xform a = put(build101(), {1400, .1f, 907}, PI, .60f, vec3(1), 305); solid({1380, 0, 886}, {1420, 305, 928}); wash(a, {0, 8, 40}, 40, 7, vec3(.75f, 1.f, .85f) * .8f); wash(a, {0, 150, 32}, 24, 30, vec3(.5f, .8f, 1.f) * .25f); text(a, {-45, 24, 35.5f}, TW_101, 26, 6, 0, {.2f, .9f, 1.f});
    Xform te = put(buildTemple(), {1712, .1f, 800}, -B_, 1.25f, vec3(1), 25); wash(te, {0, 5, 10}, 28, 4, vec3(1.f, .42f, .14f) * 1.3f); wash(te, {0, 8, 30}, 22, 2, vec3(1.f, .22f, .07f) * 1.2f); text(te, {0, 8.0f, 7.4f}, TW_LONGSHAN, 6.4f, 1.9f, 3, {.35f, .02f, .01f}, .5f);
    Xform ho = put(buildGrandHotel(), {1612, .1f, 1166}, PI, .93f, vec3(1), 80); solid({1552, 0, 1146}, {1672, 80, 1190}); wash(ho, {0, 22, 20}, 52, 16, warm * .55f); text(ho, {0, 16.8f, 24.4f}, TW_GRAND, 15, 2.6f, 3, {.45f, .02f, .01f}, .5f);
    Xform me = put(buildMemorial(), {1362, .1f, 1100}, B_, 1.0f, vec3(1), 80); solid({1330, 0, 1068}, {1396, 78, 1132}); wash(me, {0, 24, 45}, 24, 14, vec3(1.f, .9f, .78f) * .5f);
    Xform ga = put(buildLibertyGate(), {1458, .1f, 1100}, B_, 1.0f, vec3(1), 30); solid({1452, 0, 1060}, {1464, 28, 1140}); wash(ga, {0, 9, 4}, 34, 7, vec3(1.f, .9f, .78f) * .45f); text(ga, {0, 22.4f, 2.6f}, TW_LIBERTY, 10.5f, 2.7f, 2, {.02f, .05f, .30f}, .4f);
    const float WR = 36; Xform wh = put(buildWheel(WR), {1500, .1f, 1436}, PI, 1, vec3(.8f), 100); put(buildWheelLights(WR), {1500, WR + 15.1f, 1436}, PI, 1, vec3(.75f, .8f, .85f), 100); solid({1460, 0, 1428}, {1540, 88, 1444}); wash(wh, {0, 51, 6}, 26, 26, vec3(.9f, .3f, 1.f) * .5f); text(wh, {0, 7.2f, 15.2f}, TW_WHEEL, 17, 5.2f, 0, {1.f, .12f, .45f});
    Xform pr = put(buildPresidential(), {1802, .1f, 1300}, -B_, 1, vec3(1), 74); solid({1770, 0, 1232}, {1830, 72, 1368}); wash(pr, {0, 9, 41}, 60, 7, warm * .7f);
    put(buildSkyTower(), {1700, .1f, 1580}, 0, .80f, vec3(.95f, .72f, .66f), 200); solid({1680, 0, 1560}, {1720, 200, 1600});
    Xform dm = put(buildDome(), {1395, .1f, 1500}, B_, .85f, vec3(.62f, .46f, .27f), 42); wash(dm, {0, 6, 70}, 40, 5, warm * .8f); text(dm, {0, 14, 71}, TW_DOME, 20, 6, 0, {1.f, .5f, .08f});
    Xform st = put(buildMainStation(), {1500, .1f, 1886}, PI, 1, vec3(1), 47); solid({1442, 0, 1842}, {1558, 48, 1930}); wash(st, {0, 10, 45}, 50, 8, warm * .7f); text(st, {0, 24.0f, 39.6f}, TW_STATION, 30, 7.2f, 3, {.75f, .02f, .02f}, .8f);
    Xform th = put(buildTheatre(), {1818, .1f, 1800}, -B_, 1, vec3(.55f, .62f, .70f), 52); solid({1770, 0, 1775}, {1842, 54, 1825}); wash(th, {0, 5, 40}, 26, 4, vec3(.6f, .8f, 1.f) * .9f);
    Xform rh = put(buildRedHouse(), {1750, .1f, 1863}, -B_, 1, vec3(1), 21); solid({1735, 0, 1848}, {1796, 21, 1878}); wash(rh, {0, 5, 16}, 13, 4, warm); text(rh, {0, 9.0f, 14.6f}, TW_REDHOUSE, 6.0f, 2.8f, 3, red, .8f); text(rh, {14, 7, 19}, TW_XIMEN, 2.4f, 7.5f, 0, {1.f, .1f, .5f});
    Xform ng = put(buildNorthGate(), {1700, .1f, 1990}, PI, 1.7f, vec3(1), 27); solid({1685, 0, 1979}, {1715, 27, 2001}); wash(ng, {0, 4, 9}, 9, 4, warm * 1.4f); text(ng, {0, 9.4f, 4.75f}, TW_NGATE, 4.2f, 1.35f, 3, {.30f, .02f, .01f}, .4f);
    { uint32_t nm = push(buildNightMarket()); for (int i = 0; i < 3; i++) { GpuInst g; g.seed = 31 + i; g.color = {.55f, .08f, .05f}; add(nm, translate({1700, .1f, 1902.f + i * 24}), g, 900); for (float s : {-1.f, 1.f}) staticLights.push_back(rect({1700 + s * 5, 2.6f, 1902.f + i * 24}, {0, -1, 0}, {1.4f, 0, 0}, {0, 0, 11}, warm * 1.6f, false)); }
      Xform g = rotY(PI); g.T = {1700, 0, 1888}; GpuInst d; d.seed = 1; Mesh arch; for (float x : {-9.6f, 9.6f}) arch.tube({x, 0, 0}, {x, 23, 0}, .5f, M_LACQUER, 12); arch.box({-10, 18.6f, -.4f}, {10, 19.2f, .4f}, M_LACQUER); arch.box({-10, 18.4f, .4f}, {10, 18.6f, .5f}, M_LEDWHITE); chRoof2(arch); add(push(std::move(arch)), g, d, 900); text(g, {0, 21.2f, .5f}, TW_NIGHTMKT, 13, 3.6f, 3, red, 1.f); }
    // Squares: paving, palms and trees where the landmarks stand back from the street.
    auto grove = [&](float x0, float x1, float z0, float z1, float step, bool pm) { for (float x = x0; x <= x1; x += step) for (float z = z0; z <= z1; z += step) { vec3 p{x + rng.range(-1, 1), .15f, z + rng.range(-1, 1)}; float mx = p.x - std::floor(p.x / 100 + .5f) * 100, mz = p.z - std::floor(p.z / 100 + .5f) * 100; if (std::fabs(mx) < 10 || std::fabs(mz) < 10) continue; if (nearPath({p - vec3(2.5f, 0, 2.5f), p + vec3(2.5f, 11, 2.5f)}, 2)) continue; GpuInst g; g.seed = rng.u() & 0xffff; float ry = rng.range(0, 6); add(pm ? palm : tree + rng.below(4), rotatedAt(p, ry), g, 700); } };
    grove(1390, 1475, 1043, 1052, 9, true); grove(1390, 1475, 1148, 1157, 9, true); grove(1727, 1752, 1232, 1368, 9, true); grove(1516, 1546, 1118, 1188, 7, false); grove(1677, 1686, 1118, 1188, 7, false); grove(1645, 1662, 758, 842, 8, false); grove(1734, 1758, 1756, 1840, 9, false); grove(1445, 1455, 1436, 1560, 9, false);
    { Mesh lm; lm.lathe({{.16f, 0}, {.10f, .5f}, {.07f, 4.6f}, {0, 4.6f}}, {M_DARKMETAL}, rotX(-PI / 2), 8); lm.sphere({0, 4.95f, 0}, vec3(.36f), M_LAMP, 12); uint32_t lamp = push(std::move(lm)); std::vector<Box3> so; for (auto& q : stat_) if (q.proto == ~0u) so.push_back(q.bounds);
      for (auto& r : CLEAR) for (float x = r.x0 + 6; x < r.x1; x += 13) for (float z = r.z0 + 6; z < r.z1; z += 13) { float mx = std::fabs(x - std::floor(x / 100 + .5f) * 100), mz = std::fabs(z - std::floor(z / 100 + .5f) * 100); if (mx < 9.5f || mz < 9.5f) continue; vec3 p{x, .15f, z}; bool in = false; for (auto& b : so) in |= boxDist(b, p) < 5; if (in || nearPath({p - vec3(.4f, 0, .4f), p + vec3(.4f, 5.4f, .4f)}, 2)) continue; GpuInst g; g.seed = 1; g.p1 = 1.f; g.p2 = .74f; g.p3 = .42f; add(lamp, translate(p), g, 800); staticLights.push_back(spot(p + vec3(0, 5.0f, 0), {0, -1, 0}, vec3(1.f, .70f, .38f) * 130.f, 26, -.6f, .4f)); } }
    // Elevated medium-capacity metro.
    { uint32_t vi = push(buildViaduct()); for (int l = 0; l < 3; l++) { float z = MRT[l], y = deck_[l]; uint32_t pier = push(buildPier(y)); for (float x = 700; x < 2500; x += 25) { GpuInst g; g.seed = uint32_t(x); g.color = vec3(.95f); g.p2 = .2f; g.p3 = .6f; g.word = 255; add(vi, translate({x + 12.5f, y, z}), g, 1300, true); float cx = x + 12.5f, m = cx - std::floor(cx / 100 + .5f) * 100; if (std::fabs(m) > 11) add(pier, translate({cx, 0, z}), g, 1000); } } }
}

// ---------------------------------------------------------------- traffic
void Scene::buildTraffic() {
    Rng rng(777); auto push = [&](std::vector<Mesh> v) { uint32_t b = uint32_t(protos.size()); for (auto& m : v) protos.push_back(std::move(m)); return b; };
    auto len = groundCarLengths(); uint32_t gc = push(buildGroundCars());
    auto fl = buildFlyingCars(); int nf = int(fl.size()); uint32_t fc = push(std::move(fl));
    std::vector<Mesh> pp; for (int i = 0; i < 8; i++) pp.push_back(buildPerson(i)); uint32_t pe = push(std::move(pp));
    uint32_t bl = uint32_t(protos.size()); protos.push_back(buildBlimp());
    uint32_t sc = uint32_t(protos.size()); for (int i = 0; i < 6; i++) protos.push_back(buildScooter(i)); uint32_t tr = uint32_t(protos.size()); protos.push_back(buildTrain());
    auto scooter = [&]() { GpuInst g; g.seed = rng.u() & 0xffff; g.color = rng.chance(.4f) ? vec3(.55f) : carColor(rng); g.p0 = .1f * rng.f(); g.p1 = rng.f(); return g; };
    std::vector<Mesh> hero; hero.push_back(buildCab()); hero.push_back(buildCop()); cabProto_ = push(std::move(hero)); copProto_ = cabProto_ + 1;
    auto car = [&](bool taxiOk) { GpuInst g; g.seed = rng.u() & 0xffff; g.color = taxiOk && rng.chance(.30f) ? vec3(.80f, .44f, .02f) : carColor(rng); g.p0 = .45f * std::pow(rng.f(), .7f); g.p1 = rng.f(); return g; };
    auto pick = [&]() { float r = rng.f(); return r < .22f ? 0 : r < .42f ? 1 : r < .60f ? 2 : r < .70f ? 3 : r < .82f ? 4 : r < .91f ? 5 : r < .96f ? 6 : 7; };
    for (int i = 0; i <= BLOCKS; i++) for (int ax = 0; ax < 2; ax++) {  // ax: axis of travel is x when 0
        int axis = ax ? 2 : 0; auto org = [&](float lat) { return axis == 0 ? vec3(0, 0, i * PITCH + lat) : vec3(i * PITCH + lat, 0, 0); };
        for (int ln = 0; ln < 4; ln++) {
            float side = ln < 2 ? 1.f : -1.f, lat = side * (ln % 2 ? 5.35f : 1.85f), dir = axis == 0 ? side : -side;  // drive on the right
            if (axis == 2) {  // free-flowing
                float v = rng.range(9, 15); if (ln % 2) for (float u = 0; u < WORLD - 4; u += rng.range(3.0f, 15.f)) mov_.push_back({sc + uint32_t(rng.below(6)), scooter(), org(side * rng.range(6.9f, 8.2f)), axis, dir, u, v * 1.12f, 420, 0, rng.f() * 6});
                for (float u = 0; u < WORLD - 14;) { int k = pick(); float l = len[k]; u += l / 2; GpuInst g = car(true); g.p2 = rng.chance(.15f); mov_.push_back({gc + k, g, org(lat + rng.range(-.2f, .2f)), axis, dir, u, v, 640, 0, rng.f() * 6}); u += l / 2 + 2.5f + 9 * rng.f() * rng.f(); }
            } else for (int j = 0; j < BLOCKS; j++) {  // queued at the lights
                float u = 5.6f, ph = rng.f() * 6; for (int q = 0; q < 8; q++) { float c = 15.6f + (q / 4) * 2.3f + rng.range(-.3f, .3f); GpuInst g = scooter(); g.p2 = 1; mov_.push_back({sc + uint32_t(rng.below(6)), g, org(lat + (q % 4 - 1.5f) * .86f + rng.range(-.1f, .1f)), axis, dir, dir > 0 ? (j + 1) * PITCH - c - 1 : j * PITCH + c + 1, 0, 420, 1, ph}); } for (;;) { int k = pick(); float l = len[k]; if (u + l > 66) break; float c = 14.5f + u + l / 2; GpuInst g = car(true); g.p2 = 1; mov_.push_back({gc + k, g, org(lat + rng.range(-.25f, .25f)), axis, dir, dir > 0 ? (j + 1) * PITCH - c - 5 : j * PITCH + c + 5, 0, 640, 1, ph}); u += l + rng.range(.7f, 2.4f); }
            }
        }
        for (int side = -1; side <= 1; side += 2) for (int j = 0; j < BLOCKS; j++) {
            for (float u = 16; u < 83; u += rng.range(5.8f, 8.5f)) { int k = pick(); if (k == 7 || rng.chance(.2f)) continue; GpuInst g = car(true); g.p0 = .35f + .65f * g.p0; g.word = 1; mov_.push_back({gc + k, g, org(side * 8.0f), axis, rng.chance(.85f) ? float(axis == 0 ? side : -side) : float(axis == 0 ? -side : side), j * PITCH + u, 0, 560, 1, 0}); }
            for (int n = 0; n < 9; n++) { GpuInst g; g.seed = rng.u() & 0xffff; g.color = mix(vec3(.03f), carColor(rng), .5f); float v = rng.range(.9f, 1.7f); mov_.push_back({pe + uint32_t(rng.below(8)), g, org(side * rng.range(10.9f, 13.4f)) + vec3(0, .16f, 0), axis, rng.chance(.5f) ? 1.f : -1.f, j * PITCH + rng.range(11, 89), v, 230, 3, rng.f() * 6}); }
        }
        for (int lv = 0; lv < 5; lv++) for (int side = -1; side <= 1; side += 2) {  // stacked air lanes
            float y = 24.f + lv * 15 + (axis == 0 ? 7 : 0), v = rng.range(20, 34), dir = axis == 0 ? float(side) : float(-side);
            for (float u = rng.range(0, 40); u < WORLD - 20; u += rng.range(26, lv < 3 ? 110.f : 180.f)) { GpuInst g = car(false); g.p0 *= .8f; mov_.push_back({fc + uint32_t(rng.below(nf)), g, org(side * 7.6f + rng.range(-1, 1)) + vec3(0, y + rng.range(-1.2f, 1.2f), 0), axis, dir, u, v, 850, 2, rng.f() * 6}); }
        }
    }
    for (int l = 0; l < 3; l++) for (int side = -1; side <= 1; side += 2) for (int k = -2; k < 4; k++) {  // trains, timed so that one crosses just as the chase gets there
        GpuInst t; t.seed = 60 + k; t.p1 = .8f; t.p0 = .1f; float dir = float(side), X = cab(cross_[l]).pos.x, sp = 17, lag = side > 0 ? 12.f : -26.f; float u = X + lag * dir - dir * sp * cross_[l] + k * 380.f; u = std::fmod(u + 2 * WORLD, WORLD); mov_.push_back({tr, t, {0, deck_[l] + .3f, MRT[l] + side * 2.05f}, 0, dir, u, sp, 1300, 5, 0}); }
    for (int i = 0; i < 24; i++) {}
    GpuInst g; g.seed = 5; g.color = {1.f, .25f, .5f}; g.word = TW_NIGHT; g.p1 = 3.5f;
    mov_.push_back({bl, g, {1545, 225, 0}, 2, -1, 2150, 6, 2500, 4, 0});
    mov_.push_back({bl, g, {0, 205, 1250}, 0, 1, 1250, 6, 2500, 4, 0});
    // Remove air traffic that would hit the cab, the police or the camera.
    std::vector<uint8_t> dead(mov_.size(), 0); int N = int((duration + 2) * 60);
    std::vector<std::array<vec3, 2 + COPS>> hot(N); for (int i = 0; i < N; i++) { float t = i / 60.f - 1; hot[i][0] = cab(t).pos; hot[i][1] = camera(t).pos; for (int c = 0; c < COPS; c++) hot[i][2 + c] = cop(c, t).pos; }
    parallelFor(int(mov_.size()), [&](int m) {
        const Mover& q = mov_[m]; if (q.kind != 2 && q.proto < gc + 4) return; if (q.kind >= 3) return;
        for (int i = 0; i < N && !dead[m]; i++) { float t = i / 60.f - 1; vec3 p = q.position(t); if (std::fabs(p.x - hot[i][0].x) + std::fabs(p.z - hot[i][0].z) > 160) continue; for (auto& h : hot[i]) { vec3 d = h - p; d.y *= 1.6f; if (length(d) < 5.4f) dead[m] = 1; } }
    });
    size_t w = 0; for (size_t i = 0; i < mov_.size(); i++) if (!dead[i]) mov_[w++] = mov_[i]; mov_.resize(w);
}

void Scene::build(float seconds) {
    duration = seconds; font = buildFont(); buildPath(); buildActors();
    for (int l = 0; l < 3; l++) { float best = 1e9f; for (float t = 0; t < duration; t += .02f) { vec3 p = cab(t).pos; if (std::fabs(p.z - MRT[l]) < best) { best = std::fabs(p.z - MRT[l]); cross_[l] = t; } } vec3 p = cab(cross_[l]).pos; deck_[l] = p.y < 24 ? p.y + 10.5f : 13; std::printf("metro line z=%.0f crosses the route at x=%.0f t=%.2f, cab height %.1f, deck %.1f\n", MRT[l], p.x, cross_[l], p.y, deck_[l]); }
    buildCity(); buildTraffic();
}

void Scene::gather(float t) {
    insts.clear(); protoOf.clear(); masks.clear(); actS_.clear(); actM_.clear(); lights.clear();
    vec3 c = camera(t).pos; auto far = [&](vec3 p, float r) { float dx = p.x - c.x, dz = p.z - c.z; return dx * dx + dz * dz > r * r; };
    auto emit = [&](uint32_t proto, const GpuInst& g, uint8_t mask) { insts.push_back(g); protoOf.push_back(proto); masks.push_back(mask); };
    for (uint32_t i = 0; i < stat_.size(); i++) if (stat_[i].proto != ~0u && !far(stat_[i].x.T, stat_[i].cull)) { actS_.push_back(i); emit(stat_[i].proto, stat_[i].gi, 1); }
    for (uint32_t i = 0; i < mov_.size(); i++) {
        const Mover& m = mov_[i]; vec3 p = m.position(t); if (far(p, m.cull) || (m.kind < 4 && blocked(p, m.kind == 3 ? 0.f : 5.f))) continue;
        actM_.push_back(i); emit(m.proto, m.gi, 1); if (m.cull == 420) { if (!far(p, 170)) { Xform x = m.xform(t); lights.push_back(spot(x.point({0, .98f, .75f}), x.Z + vec3(0, -.18f, 0), vec3(.9f, .93f, 1.f) * 160.f, 16, .80f, .95f)); } continue; }
        if (m.kind > 2 || m.gi.word == 1 || far(p, 420)) continue;  // word 1 marks a parked car
        Xform x = m.xform(t); vec3 vel = (m.position(t + .01f) - m.position(t - .01f)) * 50.f; float L = protos[m.proto].v.empty() ? 5 : 4.9f;
        vec3 hc = m.gi.p1 > .55f ? vec3(.85f, .93f, 1.f) : vec3(1.f, .80f, .52f);
        lights.push_back(spot(x.point({0, .85f, L / 2 + .5f}), x.Z + vec3(0, -.10f, 0), hc * 900.f, 38, .82f, .965f, vel));
        if (!far(p, 260)) lights.push_back(spot(x.point({0, .95f, -L / 2 - .5f}), -x.Z, vec3(1.f, .05f, .02f) * (m.gi.p2 > .5f ? 11.f : 4.f), 9, .0f, .6f, vel));
        if (m.kind == 2 && !far(p, 300)) lights.push_back(spot(x.point({0, -.15f, 0}), {0, -1, 0}, (m.gi.p1 > .4f ? vec3(.25f, .6f, 1.f) : vec3(1.f, .45f, .12f)) * 30.f, 15, .1f, .7f, vel));
    }
    auto hero = [&](Pose a, Pose a1) { return (a1.pos - a.pos) * 100.f; };
    Pose q = cab(t); vec3 v = hero(q, cab(t + .01f)); Xform x = lookAlong(q.pos + vec3(0, -.9f, 0), q.fwd, q.roll);
    GpuInst g; g.seed = 99; g.color = {.90f, .47f, .02f}; g.p0 = .5f; g.p1 = .2f; g.word = 26; emit(cabProto_, g, 2);
    for (float k : {-1.f, 1.f}) {
        lights.push_back(spot(x.point({k * .66f, .8f, 2.75f}), x.Z + x.Y * -.06f, vec3(1.f, .88f, .68f) * 3600.f, 110, .88f, .975f, v));
        lights.push_back(spot(x.point({k * .8f, .62f, -3.05f}), -x.Z, vec3(1.f, .42f, .10f) * 26.f, 13, .1f, .8f, v));
        lights.push_back(spot(x.point({k * .8f, .0f, 0}), -x.Y, vec3(.3f, .62f, 1.f) * 34.f, 18, .1f, .7f, v));
    }
    lights.push_back(spot(x.point({0, 2.6f, -.6f}), x.Y * .3f - x.Z, vec3(1.f, .72f, .28f) * 7.f, 8, -.4f, .5f, v));
    vec3 sp; float pw; for (int k = 0; k < int(hits_.size()); k++) if (sparkLight(k, t, sp, pw)) lights.push_back(spot(sp, x.Y, vec3(1.f, .52f, .18f) * (520.f * pw), 34, -2, -1.9f, v));
    for (int i = 0; i < COPS; i++) {
        Pose p = cop(i, t); vec3 cv = hero(p, cop(i, t + .01f)); Xform y = lookAlong(p.pos + vec3(0, -.8f, 0), p.fwd, p.roll);
        // Smooth pulses, 1.25 per second per colour and in antiphase between the cars: under the three-flashes-a-second photosensitivity limit.
        float wave = std::sin(2 * PI * (t * 1.25f + (i % 2) * .5f + (i / 2) * .13f)), red = std::pow(std::max(0.f, wave), .7f), blue = std::pow(std::max(0.f, -wave), .7f);
        GpuInst cg; cg.seed = 300 + i; cg.color = {.03f, .035f, .045f}; cg.p0 = .15f; cg.p1 = .8f; cg.p2 = red; cg.p3 = blue; emit(copProto_, cg, i < 2 ? 2 : 1);  // the roadblock belongs to the world, the chasers move with the camera
        if (far(p.pos, 500)) continue;
        if (red > .01f) lights.push_back(spot(y.point({-.35f, 1.85f, -.3f}), y.Y, vec3(1.f, .04f, .03f) * (420.f * red), 48, -2, -1.9f, cv));
        if (blue > .01f) lights.push_back(spot(y.point({.35f, 1.85f, -.3f}), y.Y, vec3(.04f, .16f, 1.f) * (620.f * blue), 48, -2, -1.9f, cv));
        lights.push_back(spot(y.point({0, .7f, 2.9f}), y.Z + y.Y * -.05f, vec3(.85f, .93f, 1.f) * 2600.f, 80, .88f, .97f, cv));
        lights.push_back(spot(y.point({0, -.1f, 0}), -y.Y, vec3(.25f, .55f, 1.f) * 34.f, 16, .1f, .7f, cv));
    }
}

void Scene::transforms(float t, float (*out)[12]) const {
    size_t n = 0; auto put = [&](const Xform& x) { float* o = out[n++]; for (int r = 0; r < 3; r++) { o[r * 4] = x.X[r]; o[r * 4 + 1] = x.Y[r]; o[r * 4 + 2] = x.Z[r]; o[r * 4 + 3] = x.T[r]; } };
    for (uint32_t i : actS_) put(stat_[i].x);
    for (uint32_t i : actM_) put(mov_[i].xform(t));
    Pose q = cab(t); put(lookAlong(q.pos + vec3(0, -.9f, 0), q.fwd, q.roll));
    for (int i = 0; i < COPS; i++) { Pose p = cop(i, t); put(lookAlong(p.pos + vec3(0, -.8f, 0), p.fwd, p.roll)); }
}

float Scene::wallDist(vec3 p) const {  // to the nearest building
    float d = 1e9f; for (auto& q : stat_) if (q.solid && std::fabs(q.bounds.lo.x + q.bounds.hi.x - 2 * p.x) < 120 && std::fabs(q.bounds.lo.z + q.bounds.hi.z - 2 * p.z) < 120) d = std::min(d, boxDist(q.bounds, p)); return d;
}
std::string Scene::clearanceReport() const {
    std::vector<Box3> solid; for (auto& q : stat_) if (q.solid && nearPath(q.bounds, 14)) solid.push_back(q.bounds);
    std::string r; char b[200]; const char* nm[] = {"cab", "camera", "police A", "police B", "police C", "police D"}; const float D = 1 / 60.f;
    auto pos = [&](int k, float t) { return k == 0 ? cab(t).pos : k == 1 ? camera(t).pos : cop(k - 2, t).pos; };
    for (int k = 0; k < 6; k++) {  // distance to anything solid, and hitches: change of acceleration between 1/48 s steps
        float best = 1e9f, at = 0, w = 0, wt = 0; for (float t = 0; t < duration; t += D) { vec3 p = pos(k, t); float d = p.y; for (auto& q : solid) if (std::fabs(q.lo.x + q.hi.x - 2 * p.x) < 120 && std::fabs(q.lo.z + q.hi.z - 2 * p.z) < 120) d = std::min(d, boxDist(q, p)); if (d < best) { best = d; at = t; }
            const float e = 1 / 48.f; vec3 j = pos(k, t + 2 * e) - pos(k, t + e) * 3 + pos(k, t) * 3 - pos(k, t - e); if (length(j) / (e * e) > w) { w = length(j) / (e * e); wt = t; } }
        std::snprintf(b, sizeof b, "%-9s min clearance %5.2f m at t=%5.2f   worst hitch %4.0f m/s2 at t=%5.2f\n", nm[k], best, at, w, wt); r += b;
    }
    for (int i = 0; i < 6; i++) for (int j = i + 1; j < 6; j++) { float m = 1e9f, at = 0; for (float t = 0; t < duration; t += D) { float d = length(pos(i, t) - pos(j, t)); if (d < m) { m = d; at = t; } } if (m < 6) { std::snprintf(b, sizeof b, "closest %s to %s: %.2f m at t=%.2f\n", nm[i], nm[j], m, at); r += b; } }
    std::snprintf(b, sizeof b, "route %.0f m, %zu static, %zu movers, %zu static lights\n", dist_.back() - dist_[0], stat_.size(), mov_.size(), staticLights.size()); r += b; return r;
}
