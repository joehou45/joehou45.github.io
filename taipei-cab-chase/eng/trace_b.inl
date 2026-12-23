float phase(float c) { const float g = 0.62f; return 0.25f / PI * (0.35f + 0.65f * (1.0f - g * g) / pow(1.0f + g * g - 2.0f * g * c, 1.5f)); }

// Resampled light selection over the static and dynamic lists of the containing cell, then one shadow ray.
#define PICK(LIGHTS, OFF, IDX, M) { uint b0 = OFF[cell], n = OFF[cell + 1] - b0; if (n > 0u) { int m = int(min(n, uint(M))); float k = float(n) / float(m); uint st = n / uint(m); \
    for (int i = 0; i < m; i++) { uint j = st > 0u ? min(uint(i) * st + uint(rnd() * float(i == m - 1 ? n - uint(i) * st : st)), n - 1u) : uint(rnd() * float(n)); \
        float kk = float(i == m - 1 ? n - uint(i) * st : st); Light l = LIGHTS[IDX[b0 + j]]; vec3 wi; float ds; vec3 E = lightAt(l, P, rnd2(), wi, ds); if (E == vec3(0)) continue; \
        vec3 c = E * (fog ? vec3(phase(dot(-V, wi))) : (dot(Ng, wi) > 0.0f ? evalBrdf(s, V, wi) : vec3(0))); float ph = lum(c); if (ph <= 0.0f) continue; float w = ph * kk; sum += w; if (rnd() * sum < w) { best = c / ph; bw = wi; bd = ds; } } } }
vec3 direct(vec3 P, vec3 Ng, vec3 V, Surf s, bool fog, int M) {
    int cell = cellOf(P); if (cell < 0) return vec3(0); float sum = 0.0f, bd = 0.0f; vec3 best = vec3(0), bw = vec3(0);
    PICK(lightS, offS, idxS, M) PICK(lightD, offD, idxD, M)
    if (sum <= 0.0f) return vec3(0); vec3 o = P + Ng * 0.004f; float tmax = bd - 0.45f; if (tmax > 0.01f && occluded(o, bw, tmax)) return vec3(0); return best * sum;
}

float fogDepth(vec3 o, vec3 d, float t) { float a = exp(-max(o.y, 0.0f) / FOG_H), k = d.y * t / FOG_H; return FOG * a * t * (abs(k) < 1e-3f ? 1.0f : (1.0f - exp(-k)) / k); }
vec3 glow(float y) { return mix(vec3(0.098f, 0.064f, 0.078f), vec3(0.026f, 0.028f, 0.046f), clamp(y / 230.0f, 0.0f, 1.0f)); }
vec3 sky(vec3 d) {
    float h = clamp(d.y, 0.0f, 1.0f); vec3 c = mix(vec3(0.17f, 0.105f, 0.125f), vec3(0.050f, 0.046f, 0.074f), pow(h, 0.45f)); if (d.y > 0.02f) { vec2 q = d.xz() / (d.y + 0.12f); c *= 0.45f + 1.2f * fbm(vec3(q * 1.6f, 0.5f), 5); } return c;
}

