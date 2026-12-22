/* ============================================================
   실제 전장: 이름난 싸움터는 지어낸 지형 대신 실측 표고와 실제 물길로 짓는다
   자료는 RFIELDS (src/fields.js, build/build_fields.py 가 만든다). 좌표는 전장 가운데에서 잰 m (동 E, 북 N)
   ============================================================ */
const REAL = (() => {
  const N = 160, D = 60, HALF = N * D / 2, cache = {};
  const LIST = typeof RFIELDS !== 'undefined' ? RFIELDS : [];
  const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', IX = {}; for (let i = 0; i < 64; i++) IX[A64.charCodeAt(i)] = i;
  // 표고 풀기: 이웃 예측 + 라이스 부호 (build_fields.py 의 rice 와 짝)
  function elev(f) {
    if (cache[f.id]) return cache[f.id];
    const s = f.e; let p = 0, cur = 0, nb = 0, mean = 2; const q = new Float32Array(N * N);
    const bit = () => { if (!nb) { cur = IX[s.charCodeAt(p++)] || 0; nb = 6; } nb--; return (cur >> nb) & 1; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, a = x ? q[i - 1] : y ? q[i - N] : 0, b = y ? q[i - N] : a, c = x && y ? q[i - N - 1] : (!x ? b : a);
      const pr = c >= Math.max(a, b) ? Math.min(a, b) : c <= Math.min(a, b) ? Math.max(a, b) : a + b - c;
      let k = 0; while ((1 << k) < mean && k < 10) k++;
      let h = 0, u = 0; while (h < 20 && bit()) h++;
      if (h < 20) { u = h; for (let j = 0; j < k; j++) u = u * 2 + bit(); } else for (let j = 0; j < 14; j++) u = u * 2 + bit();
      q[i] = pr + (u & 1 ? -((u + 1) >> 1) : u >> 1); mean = (mean * 7 + u) / 8;
    }
    // 1m 계단을 없앤다
    const t = new Float32Array(N * N), K = [1, 2, 1];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, w = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const yy = y + j, xx = x + i; if (yy < 0 || xx < 0 || yy >= N || xx >= N) continue; const k = K[i + 1] * K[j + 1] * (i || j ? 1 : 3); v += q[yy * N + xx] * k; w += k; } t[y * N + x] = v / w; }
    return (cache[f.id] = t);
  }
  // 쌍삼차 보간
  function at(z, E, No) {
    const fx = clamp((E + HALF) / D - 0.5, 1, N - 2.001), fy = clamp((HALF - No) / D - 0.5, 1, N - 2.001), ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const c = (a, b, d, e, t) => b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
    const r = j => { const o = (iy + j) * N + ix; return c(z[o - 1], z[o], z[o + 1], z[o + 2], tx); };
    return c(r(-1), r(0), r(1), r(2), ty);
  }
  // 이 자리에 맞는 실제 전장 (가장 가까운 가운데)
  function find(CG, x, y) {
    if (!CG.M.LL) return null; const [lo, la] = CG.M.LL(x, y); let best = null, bd = 1e9;
    for (const f of LIST) { const E = (lo - f.c[0]) * 111.32 * Math.cos(f.c[1] * Math.PI / 180), No = (la - f.c[1]) * 110.95, d = hyp(E, No); if (d < f.r && d / f.r < bd) { bd = d / f.r; best = { f, E: E * 1000, N: No * 1000 }; } }
    return best;
  }
  const pairs = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] * 10, a[i + 1] * 10]); return o; };
  function build(hit, W, H, rng, theta, site, FR, noise2, strokeG) {
    const f = hit.f, z = elev(f), gw = Math.ceil(W / FR), gh = Math.ceil(H / FR), n = gw * gh, m = v => v / (FL_M * FR);
    // 싸움이 벌어진 쪽으로 조금 옮기되, 자료 밖으로는 나가지 않는다
    const room = Math.max(0, HALF - 60 - hyp(W, H) / 2 * FL_M), k0 = hit.fix ? 1 : Math.min(0.35, room / Math.max(1, hyp(hit.E, hit.N))), cE = hit.E * k0, cN = hit.N * k0;
    const ca = Math.cos(theta), sa = Math.sin(theta); // 지도 각도 (x 동, y 남)
    const toE = (x, y) => { const l = (x - W / 2) * FL_M, u = (H / 2 - y) * FL_M; return [cE + u * ca - l * sa, cN - u * sa - l * ca]; };
    const toL = ([E, No]) => { const dx = E - cE, dy = cN - No, u = dx * ca + dy * sa, l = -dx * sa + dy * ca; return [W / 2 + l / FL_M, H / 2 - u / FL_M]; };
    const U = Uint8Array, T = { W, H, gw, gh, fr: FR, h: new Float32Array(n), cov: new U(n), wat: new U(n), ford: new U(n), deep: new U(n), road: new U(n), trail: new U(n), wall: new U(n), theta, site, S: 1, rivers: [], roads: [], trails: [], fords: [], vil: [], hills: [], lab: [], real: f.id };
    T.toL = toL;
    const n1 = noise2(rng, gw, gh, m(170)), n2 = noise2(rng, gw, gh, m(60));
    // ---- 표고와 덮개: 비탈은 숲, 평지는 논밭
    const row = new Float32Array(n);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const [E, No] = toE((x + 0.5) * FR, (y + 0.5) * FR); row[y * gw + x] = at(z, E, No); }
    const r = Math.max(1, Math.round(m(50)));
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = y * gw + x, xa = Math.max(0, x - r), xb = Math.min(gw - 1, x + r), ya = Math.max(0, y - r), yb = Math.min(gh - 1, y + r);
      const sl = hyp((row[y * gw + xb] - row[y * gw + xa]) / ((xb - xa) * FR * FL_M), (row[yb * gw + x] - row[ya * gw + x]) / ((yb - ya) * FR * FL_M));
      T.h[i] = row[i] + (n2[i] - 0.5) * clamp(sl * 14, 0, 3);
      if (sl > 0.10 + 0.07 * n1[i]) T.cov[i] = 1; else if (n1[i] < 0.13 && n2[i] > 0.35) T.cov[i] = 1;
    }
    const tr = pip2 => (E, No) => pip2.some(P => inP(P[0], E, No) && !P.slice(1).some(h => inP(h, E, No)));
    const inP = (p, x, y) => { let s = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) s = !s; return s; };
    const each = (polys, fn) => { if (!polys.length) return; const t = tr(polys.map(P => P.map(pairs))); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const [E, No] = toE((x + 0.5) * FR, (y + 0.5) * FR); if (t(E, No)) fn(y * gw + x); } };
    each(f.marsh, i => { T.cov[i] = 3; });
    each(f.wat, i => { T.wat[i] = 2; T.cov[i] = 0; });
    // ---- 강: 실제 물길
    const near = p => p.some(([x, y]) => x > -30 && x < W + 30 && y > -30 && y < H + 30);
    for (const [w, deep, a, nm] of f.riv) { const pts = pairs(a).map(toL); if (near(pts)) T.rivers.push({ pts, half: Math.max(0.36, w / 2 / FL_M), deep, nm }); }
    const rd = new Float32Array(n).fill(9), dp = new U(n);
    for (const R of T.rivers) for (let k = 1; k < R.pts.length; k++) strokeG(T, R.pts[k - 1], R.pts[k], R.half * 2.2, (i, d) => { const q = d / R.half; if (q < rd[i]) { rd[i] = q; dp[i] = R.deep; } });
    for (let i = 0; i < n; i++) if (rd[i] < 1 && T.wat[i] !== 2) { T.wat[i] = 1; T.cov[i] = 0; T.deep[i] = dp[i]; T.h[i] -= 2; }
    // ---- 길: 큰 가도와 샛길. 물을 만나면 다리나 나루가 된다
    for (const [c, a] of f.road) { const pts = pairs(a).map(toL); if (near(pts)) T.roads.push(pts); }
    for (const p of T.roads) for (let k = 1; k < p.length; k++) strokeG(T, p[k - 1], p[k], 0.8, i => { if (T.wat[i] !== 2) { T.road[i] = 1; if (T.cov[i] !== 2) T.cov[i] = 0; if (T.wat[i] === 1) T.ford[i] = 1; } });
    T.roadPts = T.roads[0] || null;
    const ins = (p, g = 4) => p[0] > g && p[0] < W - g && p[1] > g && p[1] < H - g;
    for (const [nm, x, y] of f.ford) { const p = toL([x * 10, y * 10]); if (ins(p)) T.fords.push([p[0], p[1], nm]); }
    const sx = (a, b, c, d) => { const r = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(r) < 1e-9) return null; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / r, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / r; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] : null; };
    for (const R of T.rivers) if (R.half >= 0.5) for (const p of T.roads) for (let k = 1; k < p.length; k++) for (let j = 1; j < R.pts.length; j++) { const q = sx(p[k - 1], p[k], R.pts[j - 1], R.pts[j]); if (q && ins(q) && !T.fords.some(o => hyp(o[0] - q[0], o[1] - q[1]) < (R.half > 1.5 ? 16 : 8))) T.fords.push([q[0], q[1], '']); }
    for (const o of T.fords) strokeG(T, [o[0] - 0.01, o[1]], [o[0] + 0.01, o[1]], 2.4, i => { if (T.wat[i] === 1) T.ford[i] = 1; });
    T.river = T.rivers.length ? T.rivers[0].pts : null;
    // ---- 마을과 성, 이름난 고지
    for (const [nm, x, y, rm, cas] of f.vil) {
      const p = toL([x * 10, y * 10]); if (!ins(p, 1)) continue; const rr = rm / FL_M / FR, gx = p[0] / FR, gy = p[1] / FR;
      T.vil.push([p[0], p[1], rm / FL_M, nm, cas]);
      for (let yy = Math.max(0, Math.floor(gy - rr)); yy <= Math.min(gh - 1, gy + rr); yy++) for (let xx = Math.max(0, Math.floor(gx - rr * 1.4)); xx <= Math.min(gw - 1, gx + rr * 1.4); xx++) { const i = yy * gw + xx; if (!T.wat[i] && hyp((xx - gx) / 1.4, yy - gy) < rr * (0.7 + 0.3 * n1[i])) T.cov[i] = 2; }
    }
    for (const [nm, kj, x, y] of f.hill) { const p = toL([x * 10, y * 10]); if (ins(p, 3)) T.hills.push([p[0], p[1], nm, kj]); }
    let mn = Infinity; for (let i = 0; i < n; i++) if (T.wat[i] !== 2) mn = Math.min(mn, T.h[i]); if (!isFinite(mn)) mn = 0;
    T.base = mn; for (let i = 0; i < n; i++) T.h[i] = T.wat[i] === 2 ? 0 : Math.max(0, T.h[i] - mn);
    T.terr = f.k === 'town' ? 5 : f.k === 'field' || f.k === 'river' ? 0 : 3;
    return T;
  }
  return { LIST, find, build, elev };
})();
