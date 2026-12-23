float rnd() { rs = rs * 747796405u + 2891336453u; uint w = ((rs >> ((rs >> 28u) + 4u)) ^ rs) * 277803737u; return float(((w >> 22u) ^ w) >> 8u) * (1.0f / 16777216.0f); }
vec2 rnd2() { float y = rnd(), x = rnd(); return vec2(x, y); }  // fixed draw order on every compiler
float lum(vec3 c) { return dot(c, vec3(0.2126f, 0.7152f, 0.0722f)); }
static inline vec3 unpackN(uint u) { float x = max(float(int16_t(u & 0xffff)) / 32767.f, -1.f), y = max(float(int16_t(u >> 16)) / 32767.f, -1.f), z = 1 - fabsf(x) - fabsf(y), t = max(-z, 0.f); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; return normalize(vec3(x, y, z)); }
void basis(vec3 n, vec3& t, vec3& b) { float s = n.z >= 0.0f ? 1.0f : -1.0f, a = -1.0f / (s + n.z), c = n.x * n.y * a; t = vec3(1.0f + s * n.x * n.x * a, s * c, -s * n.x); b = vec3(c, s + n.y * n.y * a, -n.y); }

float ggxD(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.0f) + 1.0f; return a2 / (PI * d * d); }
float smithV(float nv, float nl, float a) { float a2 = a * a; return 0.5f / max(nl * sqrt(nv * nv * (1.0f - a2) + a2) + nv * sqrt(nl * nl * (1.0f - a2) + a2), 1e-5f); }
float smithG1(float n, float a) { float a2 = a * a; return 2.0f * n / (n + sqrt(a2 + (1.0f - a2) * n * n)); }
vec3 schlick(vec3 f0, float c) { return f0 + (1.0f - f0) * pow(clamp(1.0f - c, 0.0f, 1.0f), 5.0f); }
vec3 sampleVNDF(vec3 v, float a, vec2 u) {  // v in tangent space
    vec3 h = normalize(vec3(a * v.xy(), v.z)); float phi = 2.0f * PI * u.x, z = (1.0f - u.y) * (1.0f + h.z) - h.z, s = sqrt(clamp(1.0f - z * z, 0.0f, 1.0f));
    vec3 m = vec3(s * cos(phi), s * sin(phi), z) + h; return normalize(vec3(a * m.xy(), max(m.z, 1e-6f)));
}
const float GLOSSY = 0.25f;  // lobes smoother than this are lit by traced rays, rougher ones by light sampling
float coatF(Surf s, float c) { return min(1.0f, s.coat * (0.022f + 0.978f * pow(clamp(1.0f - c, 0.0f, 1.0f), 5.0f))); }
vec3 evalBrdf(Surf s, vec3 V, vec3 L) {  // includes the cosine
    float nl = dot(s.N, L), nv = max(dot(s.N, V), 0.02f); vec3 H = normalize(V + L), r = vec3(0); float fc = coatF(s, max(dot(s.Nc, V), 0.0f));
    if (nl > 0.0f) {
        vec3 f0 = mix(vec3(0.04f), s.base, s.metal), F = schlick(f0, dot(V, H)); r = s.base * (1.0f - s.metal) * (1.0f - F) / PI;
        if (s.rough >= GLOSSY) { float a = s.rough * s.rough; r += F * ggxD(max(dot(s.N, H), 0.0f), a) * smithV(nv, nl, a); } r *= nl * (1.0f - fc);
    }
    float cl = dot(s.Nc, L); if (s.coat > 0.0f && s.coatRough >= GLOSSY && cl > 0.0f) { float a = s.coatRough * s.coatRough; r += coatF(s, dot(V, H)) * ggxD(max(dot(s.Nc, H), 0.0f), a) * smithV(max(dot(s.Nc, V), 0.02f), cl, a) * cl; }
    return r;
}

static thread_local float gTau;
vec3 lightAt(Light l, vec3 P, vec2 u, vec3& wi, float& dist) {  // irradiance on a facing surface
    vec3 q; float f = 1.0f; bool area = l.b.w > 0.5f;
    if (area) q = l.a.xyz() + l.d.xyz() * (u.x * 2.0f - 1.0f) + l.e.xyz() * (u.y * 2.0f - 1.0f);
    else { float z = u.y * 2.0f - 1.0f, r = sqrt(1.0f - z * z); q = l.a.xyz() + l.e.xyz() * gTau + 0.12f * vec3(r * cos(6.2832f * u.x), z, r * sin(6.2832f * u.x)); }
    vec3 d = q - P; float d2 = dot(d, d); dist = sqrt(d2); wi = d / max(dist, 1e-4f); float k = dist / l.a.w; if (k >= 1.0f) return vec3(0);
    float cl = -dot(wi, l.c.xyz());
    if (area) { if (l.d.w > 0.5f) cl = abs(cl); if (cl <= 0.0f) return vec3(0); f = cl * 4.0f * length(l.d.xyz()) * length(l.e.xyz()) / max(d2, 0.3f); }
    else { float t = clamp((cl - l.c.w) / (l.d.w - l.c.w), 0.0f, 1.0f); f = t * t / max(d2, 0.15f); }
    float w = 1.0f - k * k * k * k; return l.b.rgb() * f * w * w;
}
int cellOf(vec3 P) { ivec3 c = ivec3(floor(P / CELL)); if (any(lessThan(c, ivec3(0))) || any(greaterThanEqual(c, GRID))) return -1; return (c.z * GRID.y + c.y) * GRID.x + c.x; }
