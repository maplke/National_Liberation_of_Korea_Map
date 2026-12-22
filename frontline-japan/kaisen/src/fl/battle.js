/* ============================================================
   회전 전장: 전역 지도의 회전 하나를 「전선 사령부」 엔진의 작은 전장으로 펼친다
   엔진 좌표 1 = 25m (FL_M), 엔진 한 걸음(1시간) = 전장의 1분.
   이 파일은 FL 묶음 안에서 돈다: 엔진 함수 (step, newUnit, newForm …), SIM (엔진), AI, OPS,
   그리고 전역 엔진은 CSIM 으로 받는다.
   ============================================================ */
const FL_M = 25;
const BAT = (() => {
  const CS = 2;      // 엔진 격자 한 칸 (2 = 50m)
  const FR = 0.5;    // 그림·높이 격자 한 칸 (0.5 = 12.5m)
  const josaW = (w, a, b) => w + josa(w, a, b);

  /* ---------------- 지형 ---------------- */
  function noise2(rng, gw, gh, step) {
    const nx = Math.ceil(gw / step) + 2, ny = Math.ceil(gh / step) + 2, v = new Float32Array(nx * ny);
    for (let i = 0; i < v.length; i++) v[i] = rng();
    const out = new Float32Array(gw * gh), sm = t => t * t * (3 - 2 * t);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const fx = x / step, fy = y / step, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
      const a = v[iy * nx + ix], b = v[iy * nx + ix + 1], c = v[(iy + 1) * nx + ix], d = v[(iy + 1) * nx + ix + 1];
      out[y * gw + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
    return out;
  }
  /* ---------------- 실제 지리: 전역 지도의 등고선·해안·강·가도를 전장 둘레에서 읽는다 ---------------- */
  const dec10 = (arr, off) => { const n = (arr.length - off) >> 1, f = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) f[i] = arr[off + i] / 10; return f; };
  const bbOf = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { if (p[i] < a) a = p[i]; if (p[i] > c) c = p[i]; if (p[i + 1] < b) b = p[i + 1]; if (p[i + 1] > d) d = p[i + 1]; } return [a, b, c, d]; };
  function geoIdx(M) {
    if (M._geo) return M._geo;
    const raw = M.raw || {}, poly = p => ({ p, bb: bbOf(p) });
    return (M._geo = {
      cont: (raw.contours || []).map(r => Object.assign(poly(dec10(r, 1)), { lv: r[0] })),
      land: (M.land_ || []).map(poly), lake: (M.lakes_ || []).map(poly),
      imp: (raw.impass || []).map(r => poly(dec10(r, 0))),
      riv: (M.rivers_ || []).map(r => Object.assign(poly(r.p), { c: r.c })),
      lv: raw.clevels || [150, 400, 800, 1300, 2000, 2700],
    });
  }
  function pip(p, x, y) { let ins = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const yi = p[i + 1], yj = p[j + 1]; if ((yi > y) !== (yj > y) && x < (p[j] - p[i]) * (y - yi) / (yj - yi) + p[i]) ins = !ins; } return ins; }
  const inBB = (o, X, Y, r = 0) => X >= o.bb[0] - r && X <= o.bb[2] + r && Y >= o.bb[1] - r && Y <= o.bb[3] + r;
  // 전장 좌표 (x 오른쪽, y 아래 = 아군 뒤쪽, 위 = theta 쪽) ↔ 전역 지도 좌표. S: 실제 거리를 이만큼 줄여 담는다
  function frame(CG, B, theta, W, H, S) {
    const M = CG.M, pk = (M.ky || 110.57) / 110.57, ca = Math.cos(theta), sa = Math.sin(theta), k = FL_M * S / 1000 * pk;
    const toW = (x, y) => { const l = (x - W / 2) * k, f = (H / 2 - y) * k; return [B.x + f * ca - l * sa, B.y + f * sa + l * ca]; };
    const toL = (X, Y) => { const dx = X - B.x, dy = Y - B.y, f = dx * ca + dy * sa, l = -dx * sa + dy * ca; return [W / 2 + l / k, H / 2 - f / k]; };
    const cs = [toW(0, 0), toW(W, 0), toW(0, H), toW(W, H)], pad = 1.5;
    const wb = [Math.min(...cs.map(c => c[0])) - pad, Math.min(...cs.map(c => c[1])) - pad, Math.max(...cs.map(c => c[0])) + pad, Math.max(...cs.map(c => c[1])) + pad];
    return { S, k, pk, toW, toL, wb, W, H, hit: o => !(o.bb[2] < wb[0] || o.bb[0] > wb[2] || o.bb[3] < wb[1] || o.bb[1] > wb[3]) };
  }
  // 높이 (m)·바다·험지를 NX×NY 표본으로. 등고선 띠 + 가도 꼭짓점의 실측 높이로 골짜기 바닥을 바로잡는다
  function geoField(CG, F, NX, NY) {
    const M = CG.M, g = geoIdx(M), W = F.W, H = F.H;
    const cont = g.cont.filter(F.hit), land = g.land.filter(F.hit), lake = g.lake.filter(F.hit), imp = g.imp.filter(F.hit);
    const nxt = L => { for (const v of g.lv) if (v > L) return v; return L + 600; };
    const vs = []; for (let i = 0; i < M.nv; i++) { const X = M.vx[i], Y = M.vy[i]; if (X >= F.wb[0] - 2 && X <= F.wb[2] + 2 && Y >= F.wb[1] - 2 && Y <= F.wb[3] + 2) vs.push([X, Y, M.ve[i]]); }
    const N = NX * NY, e = new Float32Array(N), sea = new Float32Array(N), im = new Float32Array(N);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, [X, Y] = F.toW(i / (NX - 1) * W, j / (NY - 1) * H);
      const wet = !land.some(o => inBB(o, X, Y) && pip(o.p, X, Y)) || lake.some(o => inBB(o, X, Y) && pip(o.p, X, Y));
      let L = 0; for (const o of cont) if (o.lv > L && inBB(o, X, Y) && pip(o.p, X, Y)) L = o.lv;
      e[k] = wet ? 0 : L ? L + (nxt(L) - L) * 0.3 : 35; sea[k] = wet ? 1 : 0;
      if (!wet && imp.some(o => inBB(o, X, Y) && pip(o.p, X, Y))) im[k] = 1;
    }
    // 띠의 계단을 부드럽게 (실제 1.2km 남짓)
    const sp = W * FL_M * F.S / (NX - 1), rb = Math.max(1, Math.round(1200 / sp));
    const blur = a => { const t = new Float32Array(N); for (let pass = 0; pass < 2; pass++) { for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let s = 0, n = 0; for (let d = -rb; d <= rb; d++) { const ii = i + d; if (ii < 0 || ii >= NX) continue; s += a[j * NX + ii]; n++; } t[j * NX + i] = s / n; } for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let s = 0, n = 0; for (let d = -rb; d <= rb; d++) { const jj = j + d; if (jj < 0 || jj >= NY) continue; s += t[jj * NX + i]; n++; } a[j * NX + i] = s / n; } } };
    blur(e);
    // 가도 꼭짓점 (실측 높이): 1.6km 안이면 그쪽으로 끌어당긴다
    const R = 1.6 * F.pk;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i; if (sea[k]) continue; const [X, Y] = F.toW(i / (NX - 1) * W, j / (NY - 1) * H);
      let sw = 0, sv = 0, dm = 1e9; for (const v of vs) { const d = hyp(v[0] - X, v[1] - Y); if (d > R) continue; const w = 1 / (d * d + 0.15); sw += w; sv += w * v[2]; dm = Math.min(dm, d); }
      if (sw) { const b = clamp(1 - dm / R, 0, 1) * 0.85; e[k] = e[k] * (1 - b) + (sv / sw) * b; }
    }
    const at = (a, x, y) => { const fx = clamp(x / W * (NX - 1), 0, NX - 1.001), fy = clamp(y / H * (NY - 1), 0, NY - 1.001), ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy; return (a[iy * NX + ix] * (1 - tx) + a[iy * NX + ix + 1] * tx) * (1 - ty) + (a[(iy + 1) * NX + ix] * (1 - tx) + a[(iy + 1) * NX + ix + 1] * tx) * ty; };
    return { e, sea, im, NX, NY, at };
  }
  // 전장 안을 지나는 강 (전장 좌표 꺾은선)과 가도 (꼭짓점 쌍)
  function geoLines(CG, F) {
    const M = CG.M, g = geoIdx(M), W = F.W, H = F.H, out = { riv: [], roads: [] }, P = 30;
    const inn = ([x, y]) => x > -P && x < W + P && y > -P && y < H + P;
    for (const r of g.riv.filter(F.hit)) {
      const q = []; for (let i = 0; i < r.p.length; i += 2) q.push(F.toL(r.p[i], r.p[i + 1]));
      let cur = [];
      for (let i = 0; i < q.length; i++) {
        if (inn(q[i]) || (i > 0 && inn(q[i - 1])) || (i + 1 < q.length && inn(q[i + 1]))) cur.push(q[i]);
        else { if (cur.length > 1) out.riv.push({ c: r.c, pts: cur }); cur = []; }
      }
      if (cur.length > 1) out.riv.push({ c: r.c, pts: cur });
    }
    const A = CG.adj; if (A) for (let u = 0; u < M.nv; u++) {
      const X = M.vx[u], Y = M.vy[u]; if (X < F.wb[0] - 3 || X > F.wb[2] + 3 || Y < F.wb[1] - 3 || Y > F.wb[3] + 3) continue;
      for (let k = A.st[u]; k < A.st[u + 1]; k++) { const v = A.to[k]; if (v < u || A.cls[k] > 2) continue; const a = F.toL(X, Y), b = F.toL(M.vx[v], M.vy[v]); if (!inn(a) && !inn(b)) continue; out.roads.push({ pts: [a, b], cls: A.cls[k], ter: A.ter[k] }); }
    }
    return out;
  }
  // 회전 터의 꼴: 고개·협곡·해안·강·성시·구릉·들판
  const SITE = {
    pass: { nm: '고개', kj: '峠', d: '가도가 산마루를 넘는 좁은 길목. 마루를 쥔 쪽이 내려다보며 싸운다. 양옆은 가파른 산이라 대군을 펼칠 수 없다' },
    gorge: { nm: '협곡', kj: '峽', d: '양쪽이 가파른 산인 좁은 골짜기. 군세는 앞뒤로 늘어설 수밖에 없고, 정면이 좁아 수가 많아도 한꺼번에 싸우지 못한다' },
    coast: { nm: '해안 길', kj: '濱', d: '한쪽은 바다, 한쪽은 산자락. 바다 쪽으로는 돌아 들어갈 수 없다' },
    river: { nm: '강 건너기', kj: '川', d: '강이 전장을 가른다. 여울과 다리 말고는 건너기 어렵다' },
    town: { nm: '성시', kj: '町', d: '마을과 집들이 늘어선 곳. 집 사이에서는 기마가 힘을 쓰지 못한다' },
    hills: { nm: '구릉', kj: '丘', d: '낮은 언덕이 이어진 땅. 높은 곳을 쥐는 쪽이 유리하다' },
    basin: { nm: '분지', kj: '盆', d: '산으로 둘러싸인 들. 가운데는 넓지만, 양옆 산자락을 쥔 쪽이 내려다보며 싸운다' },
    field: { nm: '들판', kj: '原', d: '탁 트인 들. 군세를 넓게 펼쳐 날개와 우회를 겨룬다' },
  };
  function siteOf(CG, B, theta) {
    const M = CG.M, A = CG.adj;
    // 둘레 3km 가도의 오르막 (ter 2 고갯길, 1 산길)
    let ter = 0, saddle = false, v0 = -1, bd = 3;
    if (A) for (let u = 0; u < M.nv; u++) {
      if (Math.abs(M.vx[u] - B.x) > 3 || Math.abs(M.vy[u] - B.y) > 3) continue;
      const d = hyp(M.vx[u] - B.x, M.vy[u] - B.y); if (d < bd) { bd = d; v0 = u; }
      for (let k = A.st[u]; k < A.st[u + 1]; k++) if (A.cls[k] <= 2) ter = Math.max(ter, A.ter[k]);
    }
    // 고갯마루: 가장 가까운 가도 꼭짓점에서 길이 양쪽으로 다 내려간다 (또는 둘레 3km 안에서 가장 높은 길목)
    if (v0 >= 0 && M.ve[v0] >= 250) {
      let up = 0, dn = 0; for (let k = A.st[v0]; k < A.st[v0 + 1]; k++) if (A.cls[k] <= 2) { if (M.ve[A.to[k]] < M.ve[v0] - 15) dn++; else up++; }
      saddle = dn >= 2 && up === 0;
    }
    // 10km 둘레를 표본으로
    const F = frame(CG, B, theta, 400, 400, 1), geo = geoField(CG, F, 25, 25);
    let side = [0, 0, 0], sea = [0, 0, 0], n = [0, 0, 0], floorMin = 1e9, mx = -1e9, mn = 1e9, seaN = 0;
    for (let j = 5; j < 20; j++) {
      let rowMin = 1e9;
      for (let i = 0; i < 25; i++) {
        const k = j * 25 + i, b = i < 7 ? 0 : i > 17 ? 2 : 1; if (geo.sea[k]) { sea[b]++; seaN++; continue; }
        side[b] += geo.e[k]; n[b]++; mx = Math.max(mx, geo.e[k]); mn = Math.min(mn, geo.e[k]); if (b === 1) rowMin = Math.min(rowMin, geo.e[k]);
      }
      if (rowMin < 1e9) floorMin = Math.min(floorMin, rowMin);
    }
    const av = b => n[b] ? side[b] / n[b] : 0, cav = av(1), rise = Math.min(av(0), av(2)) - cav, rise1 = Math.max(av(0), av(2)) - cav;
    const seaF = seaN / (15 * 25), lines = geoLines(CG, frame(CG, B, theta, 240, 170, 1.25));
    const river = lines.riv.some(r => r.pts.some(([x, y]) => x > 40 && x < 200 && y > 40 && y < 130));
    const pl = CSIM.nearPlace ? CSIM.nearPlace(CG, B.x, B.y, 2.5) : null;
    let k = 'field'; const pl3 = CSIM.nearPlace ? CSIM.nearPlace(CG, B.x, B.y, 3) : null;
    if (pl3 && pl3.site && SITE[pl3.site]) k = pl3.site; // 시나리오가 정한 터 (세키가하라 분지 등)
    else if (B.pass || (saddle && ter >= 1)) k = 'pass';
    else if (rise > 110 || (ter >= 1 && rise > 60) || (ter === 2 && rise > 30)) k = 'gorge';
    else if (seaF > 0.12 && Math.max(sea[0], sea[2]) > sea[1]) k = 'coast';
    else if (river) k = 'river';
    else if (pl && (pl.kind === 'castle' || pl.kind === 'town')) k = 'town';
    else if (mx - mn > 90) k = 'hills';
    return { k, narrow: k === 'pass' || k === 'gorge', ...SITE[k], ter, saddle, rise: Math.round(rise), pl: pl ? pl.nm : null, plKind: pl ? pl.kind : null, plXY: pl ? [pl.x, pl.y] : null };
  }
  // 전장을 짓는다: 전역 지도의 실제 지리 (등고선·바다·강·가도)를 바탕으로, 터의 꼴에 따라 고개·협곡의 산벽과 산길을 세운다
  // 위쪽이 적, 아래쪽이 아군 (theta: 아군 → 적 방향)
  function genTerrain(CG, B, W, H, rng, theta, site) {
    if (site.hit) return REAL.build(site.hit, W, H, rng, theta, site, FR, noise2, strokeG); // 이름난 싸움터: 실측 지형
    const M = CG.M, m = v => v / (FL_M * FR); // 미터 → 그림 칸
    const gw = Math.ceil(W / FR), gh = Math.ceil(H / FR), n = gw * gh;
    const T = { W, H, gw, gh, fr: FR, h: new Float32Array(n), cov: new Uint8Array(n), wat: new Uint8Array(n), ford: new Uint8Array(n), road: new Uint8Array(n), trail: new Uint8Array(n), wall: new Uint8Array(n), theta, site, rivers: [], roads: [], trails: [], fords: [], vil: [] };
    const tr0 = M.terr(B.x, B.y); T.terr = tr0.t;
    const F = frame(CG, B, theta, W, H, site.narrow ? 1 : 1.25); T.S = F.S;
    const NX = 44, NY = Math.max(12, Math.round(44 * H / W)), geo = geoField(CG, F, NX, NY), lines = geoLines(CG, F);
    const SX = 9, SY = 7, smp = [];
    for (let j = 0; j < SY; j++) for (let i = 0; i < SX; i++) { const [X, Y] = F.toW(i / (SX - 1) * W, j / (SY - 1) * H); smp.push(X >= 0 && Y >= 0 && X < M.W && Y < M.H ? M.terr(X, Y) : { t: 0, water: true }); }
    const at = (x, y, f) => {
      const fx = clamp(x / gw * (SX - 1), 0, SX - 1.001), fy = clamp(y / gh * (SY - 1), 0, SY - 1.001), ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const g = (i, j) => f(smp[j * SX + i]);
      return (g(ix, iy) * (1 - tx) + g(ix + 1, iy) * tx) * (1 - ty) + (g(ix, iy + 1) * (1 - tx) + g(ix + 1, iy + 1) * tx) * ty;
    };
    // 잔기복 (실제 높이 위에 얹는 언덕·둔덕)
    const AMP = { 0: 7, 1: 13, 2: 2, 3: 22, 4: 34, 5: 4, 6: 3, 7: 30 }, FOR = { 0: 0.12, 1: 0.55, 2: 0.05, 3: 0.27, 4: 0.45, 5: 0.08, 6: 0.02, 7: 0.4 };
    const n1 = noise2(rng, gw, gh, m(380)), n2 = noise2(rng, gw, gh, m(150)), n3 = noise2(rng, gw, gh, m(210)), n4 = noise2(rng, gw, gh, m(90)), n5 = noise2(rng, gw, gh, m(900));
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = y * gw + x, px = (x + 0.5) * FR, py = (y + 0.5) * FR;
      const e0 = geo.at(geo.e, px, py), dd = 10;
      const sl = (Math.abs(geo.at(geo.e, px + dd, py) - geo.at(geo.e, px - dd, py)) + Math.abs(geo.at(geo.e, px, py + dd) - geo.at(geo.e, px, py - dd))) / (2 * dd * FL_M * F.S);
      const amp = at(x, y, s => s.water ? 0 : AMP[s.t] || 7) + clamp(sl * 120, 0, 30);
      T.h[i] = e0 + amp * (n5[i] * 0.55 + n1[i] * 0.6 + n2[i] * 0.22) + geo.at(geo.im, px, py) * (70 + 90 * n4[i]);
      const fr = at(x, y, s => s.water ? 0 : FOR[s.t] || 0.1) + clamp(sl * 5, 0, 0.45);
      if (n3[i] < fr * 0.9 && n4[i] > 0.25) T.cov[i] = 1;
      const mr = at(x, y, s => s.t === 2 ? 0.45 : 0);
      if (mr > 0 && n4[i] < mr * 0.8 && T.cov[i] === 0) T.cov[i] = 3;
      if (geo.at(geo.sea, px, py) > 0.5) { T.wat[i] = 2; T.cov[i] = 0; T.h[i] = 0; }
    }
    // ---- 고개·협곡: 골짜기 바닥 (줄마다 낮은 곳) 양옆에 가파른 산벽을 세운다
    let cxAt = () => W / 2, hwAt = () => W; const basin = site.k === 'basin';
    if (site.narrow || basin) {
      const cxs = new Float32Array(gh);
      for (let y = 0; y < gh; y++) { let best = gw / 2, bh = 1e9; for (let x = Math.floor(gw * 0.28); x < gw * 0.72; x += 2) { const i = y * gw + x; const v = T.h[i] + Math.abs(x - gw / 2) * FR * 0.6 + (T.wat[i] === 2 ? 999 : 0); if (v < bh) { bh = v; best = x; } } cxs[y] = best * FR; }
      const win = Math.round(m(1100));
      for (let pass = 0; pass < 3; pass++) { const c2 = cxs.slice(); for (let y = 0; y < gh; y++) { let s = 0, k = 0; for (let d = -win; d <= win; d += 2) { const yy = y + d; if (yy < 0 || yy >= gh) continue; s += c2[yy]; k++; } cxs[y] = clamp(s / k, W * 0.34, W * 0.66); } }
      cxAt = y => cxs[clamp(Math.floor(y / FR), 0, gh - 1)];
      const pass = site.k === 'pass', ytop = B.def ? (B.def === site.es ? H * 0.36 : H * 0.64) : H * 0.5;
      const wn = noise2(rng, 2, gh, m(800)), hw0 = basin ? W * 0.3 : (pass ? 400 : 540) / FL_M;
      hwAt = y => { let h = hw0 * (0.72 + 0.6 * wn[clamp(Math.floor(y / FR), 0, gh - 1) * 2]); if (pass) h *= 0.7 + 0.55 * Math.min(1, Math.abs(y - ytop) / (H * 0.4)); return h; };
      const wallH = basin ? 110 : pass ? 150 : 200, ramp = basin ? 34 : 8;
      for (let y = 0; y < gh; y++) {
        const py = (y + 0.5) * FR, c = cxAt(py), hw = hwAt(py);
        for (let x = 0; x < gw; x++) {
          const i = y * gw + x; if (T.wat[i] === 2) continue; const d = Math.abs((x + 0.5) * FR - c) - hw; if (d <= 0) continue;
          const k = Math.min(1, d / ramp), kk = k * k * (3 - 2 * k);
          if (basin) { T.h[i] += wallH * kk + d * 0.5 + (n2[i] - 0.5) * 40 * kk; if (n3[i] < 0.6) T.cov[i] = 1; continue; } // 분지: 산자락은 오를 수 있다
          T.h[i] += wallH * kk + d * 1.4 + (n4[i] - 0.5) * 110 * kk + (n2[i] - 0.5) * 50 * kk;
          if (d > ramp * 0.55) T.wall[i] = 1; // 산벽: 군세가 오를 수 없다
          if (n3[i] < 0.82) T.cov[i] = 1; // 산은 숲으로 덮였다
        }
      }
      if (basin) { T.basin = true; } else {
      if (pass) for (let y = 0; y < gh; y++) { const py = (y + 0.5) * FR, a = 100 * Math.max(0, 1 - ((py - ytop) / (H * 0.62)) ** 2); for (let x = 0; x < gw; x++) T.h[y * gw + x] += a; }
      T.ytop = ytop; T.cxAt = cxAt; T.hwAt = hwAt;
      // 산길: 골짜기 한쪽 산허리를 따라 적의 옆구리로 이어지는 좁은 길 (작은 별동대만 지날 수 있다)
      const sides = [-1, 1].filter(() => rng() < 0.6); if (!sides.length && rng() < 0.6) sides.push(rng() < 0.5 ? -1 : 1);
      for (const sd of sides) {
        const pts = [], yA = H * 0.9, yB = H * 0.1, ph = rng() * 6;
        for (let y = yA; y >= yB - 0.01; y -= 2.5) { const t = (yA - y) / (yA - yB), tp = Math.min(1, Math.min(t, 1 - t) / 0.16); pts.push([clamp(cxAt(y) + sd * (hwAt(y) - 1 + (15 + 3 * Math.sin(y / 11 + ph)) * tp), 3, W - 3), y]); }
        T.trails.push({ sd, pts });
        for (let k = 1; k < pts.length; k++) strokeG(T, pts[k - 1], pts[k], 0.9, i => { T.trail[i] = 1; });
      }
      }
    }
    // ---- 강: 실제 물길 (큰 강 폭 약 76m, 작은 강 약 34m)
    for (const r of lines.riv) {
      let pts = r.pts;
      for (let it = 0; it < 2; it++) { const q = [pts[0]]; for (let k = 0; k < pts.length - 1; k++) { const [a, b] = [pts[k], pts[k + 1]]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(pts[pts.length - 1]); pts = q; }
      if (site.narrow) { let dx = 0, dy = 0; for (let k = 1; k < pts.length; k++) { dx += Math.abs(pts[k][0] - pts[k - 1][0]); dy += Math.abs(pts[k][1] - pts[k - 1][1]); } if (dy > dx * 1.3) pts = pts.map(([x, y]) => [clamp(x, cxAt(y) - hwAt(y) * 0.6, cxAt(y) + hwAt(y) * 0.6), y]); }
      T.rivers.push({ pts, half: (r.c === 2 ? 38 : 17) / FL_M, c: r.c });
    }
    const rd = new Float32Array(n).fill(9), rh = new Float32Array(n);
    for (const r of T.rivers) for (let k = 1; k < r.pts.length; k++) strokeG(T, r.pts[k - 1], r.pts[k], r.half * 4, (i, d) => { if (d / r.half < rd[i]) { rd[i] = d / r.half; rh[i] = r.half; } });
    for (let i = 0; i < n; i++) {
      if (rd[i] >= 4 || T.wat[i] === 2) continue;
      if (site.narrow) { const py = ((i / gw | 0) + 0.5) * FR; if (Math.abs((i % gw + 0.5) * FR - cxAt(py)) > hwAt(py)) continue; }
      if (rd[i] < 1) { T.wat[i] = 1; T.cov[i] = 0; T.h[i] = Math.max(0, T.h[i] - 3); } else T.h[i] = Math.max(0, T.h[i] - 3 * (1 - (rd[i] - 1) / 3)); // 물길은 둘레보다 조금 낮다
    }
    // ---- 가도: 실제 가도 (꼭짓점 사이 곧은 측량선). 고개·협곡이나 가운데를 지나는 가도가 없으면 골짜기 낮은 데를 따라 낸다
    const realRd = !site.narrow ? lines.roads.filter(r => r.pts.some(([x, y]) => x > -5 && x < W + 5 && y > -5 && y < H + 5)) : [];
    const crossMid = realRd.some(r => { const [[x0, y0], [x1, y1]] = r.pts; return Math.min(y0, y1) < H * 0.62 && Math.max(y0, y1) > H * 0.38 && Math.max(x0, x1) > W * 0.1 && Math.min(x0, x1) < W * 0.9; });
    for (const r of realRd) T.roads.push(r.pts);
    if (!crossMid) {
      let rx = site.narrow ? cxAt(H) : W * (0.4 + rng() * 0.2); const pts = [];
      for (let y = H; y >= 0; y -= FR * 2) {
        let best = rx, bh = Infinity;
        for (const dx of [-1, -0.5, 0, 0.5, 1]) {
          const x = clamp(rx + dx, W * 0.12, W * 0.88), gx = clamp(Math.floor(x / FR), 0, gw - 1), gy = clamp(Math.floor(y / FR), 0, gh - 1), i = gy * gw + gx;
          const hh = T.h[i] + Math.abs(x - (site.narrow ? cxAt(y) : W / 2)) * (site.narrow ? 0.5 : 0.06) + (T.wat[i] === 2 ? 999 : T.wat[i] === 1 ? 6 : 0);
          if (hh < bh) { bh = hh; best = x; }
        }
        rx = best; pts.push([rx, y]);
      }
      T.roads.unshift(pts);
    }
    for (const p of T.roads) for (let k = 1; k < p.length; k++) strokeG(T, p[k - 1], p[k], 0.8, i => { if (T.wat[i] !== 2) { T.road[i] = 1; if (T.wat[i] === 1) T.ford[i] = 1; } });
    T.roadPts = T.roads[0] || null;
    // ---- 여울: 가도가 강을 건너는 곳 + 강마다 한두 곳
    const segX = (a, b, c, d) => { const r = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(r) < 1e-9) return null; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / r, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / r; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] : null; };
    const inside = ([x, y]) => x > 4 && x < W - 4 && y > 4 && y < H - 4;
    for (const r of T.rivers) {
      for (const p of T.roads) for (let k = 1; k < p.length; k++) for (let j = 1; j < r.pts.length; j++) { const q = segX(p[k - 1], p[k], r.pts[j - 1], r.pts[j]); if (q && inside(q) && !T.fords.some(f => hyp(f[0] - q[0], f[1] - q[1]) < 10)) T.fords.push(q); }
      const inn = r.pts.filter(inside); if (inn.length < 4) continue;
      const nf = 1 + (rng() < 0.5 ? 1 : 0) + (r.c === 1 ? 1 : 0);
      for (let f = 0; f < nf; f++) { const q = inn[Math.floor((0.15 + rng() * 0.7) * inn.length)]; if (!T.fords.some(o => hyp(o[0] - q[0], o[1] - q[1]) < 25)) T.fords.push(q.slice()); }
    }
    for (const f of T.fords) strokeG(T, [f[0] - 0.01, f[1]], [f[0] + 0.01, f[1]], 2.4, i => { if (T.wat[i] === 1) T.ford[i] = 1; });
    T.river = T.rivers.length ? T.rivers[0].pts : null;
    // ---- 마을: 가도 곁에. 성시면 그 고을이 가운데에 크게
    const onRoad = () => { const p = T.roads[Math.floor(rng() * T.roads.length)]; if (!p) return null; const k = Math.floor(rng() * (p.length - 1)), t = rng(); return [p[k][0] + (p[k + 1][0] - p[k][0]) * t, p[k][1] + (p[k + 1][1] - p[k][1]) * t]; };
    const vilAt = (cx, cy, r, nm) => {
      const gx = cx / FR, gy = cy / FR, rr = r / FR; if (gx < 4 || gy < 4 || gx > gw - 4 || gy > gh - 4 || T.wat[Math.floor(gy) * gw + Math.floor(gx)]) return false;
      T.vil.push([cx, cy, r, nm || null]);
      for (let y = Math.floor(gy - rr); y <= gy + rr; y++) for (let x = Math.floor(gx - rr * 1.4); x <= gx + rr * 1.4; x++) {
        if (x < 0 || y < 0 || x >= gw || y >= gh) continue; const i = y * gw + x; if (T.wat[i]) continue;
        if (hyp((x - gx) / 1.4, y - gy) < rr * (0.7 + 0.3 * n2[i])) { T.cov[i] = 2; T.h[i] = T.h[i] * 0.6 + (T.h[Math.floor(gy) * gw + Math.floor(gx)] || 0) * 0.4; }
      }
      return true;
    };
    if (site.k === 'town' && site.plXY) { const [x, y] = F.toL(site.plXY[0], site.plXY[1]); if (x > W * 0.12 && x < W * 0.88 && y > H * 0.2 && y < H * 0.8) vilAt(x, y, (site.plKind === 'castle' ? 190 : 150) / FL_M, site.pl); }
    const nv = site.narrow ? 1 : tr0.t === 5 ? 3 : 1 + (rng() < 0.65 ? 1 : 0);
    for (let k = 0, tries = 0; k < nv && tries < 30; tries++) {
      let p = site.narrow ? (() => { const y = H * (0.35 + rng() * 0.3); return [cxAt(y) + (rng() - 0.5) * hwAt(y) * 0.6, y]; })() : (rng() < 0.75 && T.roads.length ? onRoad() : [(0.18 + rng() * 0.64) * W, (0.34 + rng() * 0.32) * H]);
      if (!p || p[0] < W * 0.15 || p[0] > W * 0.85 || p[1] < H * 0.3 || p[1] > H * 0.7) continue;
      if (T.vil.some(v => hyp(v[0] - p[0], v[1] - p[1]) < 30)) continue;
      if (vilAt(p[0] + (rng() - 0.5) * 6, p[1] + (rng() - 0.5) * 6, (site.narrow ? 45 + rng() * 30 : 70 + rng() * 60) / FL_M)) k++;
    }
    let mn = Infinity; for (let i = 0; i < n; i++) if (!T.wat[i]) mn = Math.min(mn, T.h[i]); if (!isFinite(mn)) mn = 0;
    for (let i = 0; i < n; i++) T.h[i] = Math.max(0, T.h[i] - mn);
    return T;
  }
  // 그림 격자에 선분을 굵게 긋는다 (fn(칸, 거리))
  function strokeG(T, a, b, wd, fn) {
    const gw = T.gw, gh = T.gh, fr = T.fr, x0 = Math.floor((Math.min(a[0], b[0]) - wd) / fr), x1 = Math.ceil((Math.max(a[0], b[0]) + wd) / fr), y0 = Math.floor((Math.min(a[1], b[1]) - wd) / fr), y1 = Math.ceil((Math.max(a[1], b[1]) + wd) / fr);
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9;
    for (let y = Math.max(0, y0); y <= Math.min(gh - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(gw - 1, x1); x++) {
      const px = (x + 0.5) * fr, py = (y + 0.5) * fr, t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / L2, 0, 1), d = hyp(px - a[0] - dx * t, py - a[1] - dy * t);
      if (d <= wd) fn(y * gw + x, d);
    }
  }
  const hF = (T, x, y) => { // 높이 (m), 보간
    const fx = clamp(x / FR - 0.5, 0, T.gw - 1.001), fy = clamp(y / FR - 0.5, 0, T.gh - 1.001), ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, gw = T.gw, h = T.h;
    return (h[iy * gw + ix] * (1 - tx) + h[iy * gw + ix + 1] * tx) * (1 - ty) + (h[(iy + 1) * gw + ix] * (1 - tx) + h[(iy + 1) * gw + ix + 1] * tx) * ty;
  };

  // 그림 격자 → 엔진 격자 (칸 하나 = 그림 4×4)
  function mkMap(T, nm) {
    const k = Math.round(CS / FR), gw = Math.floor(T.gw / k), gh = Math.floor(T.gh / k), N = gw * gh;
    const grid = new Uint8Array(N), hg = new Float32Array(N), deep = new Uint8Array(N);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const c = [0, 0, 0, 0]; let w2 = 0, w1 = 0, fd = 0, rd = 0, tl = 0, wl = 0, dq = 0, h = 0, hmn = 1e9, hmx = -1e9;
      for (let yy = 0; yy < k; yy++) for (let xx = 0; xx < k; xx++) {
        const i = (y * k + yy) * T.gw + x * k + xx; c[T.cov[i]]++; if (T.wat[i] === 2) w2++; else if (T.wat[i] === 1) w1++; if (T.ford[i]) fd++; if (T.deep && T.deep[i]) dq++; if (T.road[i]) rd++; if (T.trail[i]) tl++; if (T.wall[i]) wl++;
        h += T.h[i]; hmn = Math.min(hmn, T.h[i]); hmx = Math.max(hmx, T.h[i]);
      }
      const j = y * gw + x, kk = k * k; h /= kk; hg[j] = h;
      let t = T_OPEN; const sl = (hmx - hmn) / (CS * FL_M); // 칸 안 기울기
      if (c[2] * 3 >= kk) t = T_URBAN; else if (c[1] * 2 >= kk) t = T_FOREST; else if (c[3] * 2 >= kk) t = T_MARSH;
      if (sl > 0.55) t = T_IMPASS; else if (sl > 0.3) t = T_MOUNT; else if (sl > 0.12 && t !== T_URBAN) t = t === T_FOREST ? T_FOREST : T_HILLS;
      if (wl * 2 >= kk) t = T_IMPASS;
      if (tl && (t === T_IMPASS || t === T_MOUNT)) t = T_MOUNT; // 산길: 가파르지만 지날 수 있다
      let g = t;
      if (w2 * 2 >= kk) g = T_OPEN | F_WATER;
      else { if (rd) g |= F_ROAD; if (w1 && !fd) g |= F_RIVER; if (w1 && fd) g |= F_ROAD; }
      grid[j] = g; if (dq * 2 >= kk && !fd && !rd) deep[j] = 1;
    }
    // 경사는 이웃 칸과의 높이 차로 다시 본다 (칸 안이 평평해도 언덕 비탈)
    for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
      const j = y * gw + x; if (grid[j] & F_WATER) continue; const t = grid[j] & 7; if (t !== T_OPEN) continue;
      const d = Math.max(Math.abs(hg[j - 1] - hg[j + 1]), Math.abs(hg[j - gw] - hg[j + gw])) / (2 * CS * FL_M);
      if (d > 0.09) grid[j] = (grid[j] & ~7) | T_HILLS;
    }
    const M = { raw: { unit: 1000 / FL_M, id: 'bt' }, id: 'bt', name: nm, W: gw * CS, H: gh * CS, cs: CS, gw, gh, N, grid, reg: new Uint8Array(N), ctry: null, ctryCodes: [], bbox: [0, 0, 1, 1], kx: 1, ky: 1 };
    M.cell = (x, y) => clamp(Math.floor(y / CS), 0, gh - 1) * gw + clamp(Math.floor(x / CS), 0, gw - 1);
    M.cx = i => (i % gw + 0.5) * CS; M.cy = i => (Math.floor(i / gw) + 0.5) * CS;
    M.terr = i => grid[i] & 7; M.P = (x, y) => [x, y]; M.L = (x, y) => [x, y];
    M.pass = new Uint8Array(N); M.land = new Uint8Array(N); M.costF = new Float32Array(N); M.costW = new Float32Array(N); M.sea = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const g = grid[i];
      if (g & F_WATER) { M.costF[i] = M.costW[i] = 1e9; M.sea[i] = 1; continue; }
      M.land[i] = 1; const t = g & 7;
      if (t === T_IMPASS) { M.costF[i] = M.costW[i] = 1e9; continue; }
      M.pass[i] = 1;
      let cf = TERR[t].foot, cw = TERR[t].wheel;
      if (g & F_ROAD) { cf = Math.min(cf, 0.62); cw = Math.min(cw, 0.5); }
      else if (g & F_RIVER) { cf += deep[i] ? 7 : T.flood ? 5 : 1.6; cw += deep[i] ? 14 : T.flood ? 9 : 2.5; } // 깊은 강은 다리·나루가 아니면 몹시 더디다
      M.costF[i] = cf; M.costW[i] = cw;
    }
    M.nb8 = [-gw - 1, -gw, -gw + 1, -1, 1, gw - 1, gw, gw + 1];
    M.comp = new Int32Array(N).fill(-1); let nc = 0;
    for (let i = 0; i < N; i++) {
      if (!M.pass[i] || M.comp[i] >= 0) continue; const q = [i]; M.comp[i] = nc;
      for (let h = 0; h < q.length; h++) { const c = q[h], x = c % gw, y = (c / gw) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; const j = yy * gw + xx; if (M.pass[j] && M.comp[j] < 0) { M.comp[j] = nc; q.push(j); } } }
      nc++;
    }
    M.compN = new Int32Array(nc); for (let i = 0; i < N; i++) if (M.comp[i] >= 0) M.compN[M.comp[i]]++;
    M.compBig = 0; for (let q = 0; q < nc; q++) M.compBig = Math.max(M.compBig, M.compN[q]);
    M.cities = []; M.CITY = {};
    M.land_ = [Float32Array.from([0, 0, M.W, 0, M.W, M.H, 0, M.H])]; M.lakes_ = []; M.neutral_ = []; M.rivers_ = []; M.roads_ = []; M.rails_ = []; M.forts_ = []; M.regions_ = {};
    return { M, hg };
  }

  /* ---------------- 요지 (점수) ---------------- */
  const DIRN = ['동', '남동', '남', '남서', '서', '북서', '북', '북동'];
  function compass(T, x, y) { // 전장 가운데에서 본 실제 방위
    const lx = x - T.W / 2, ly = y - T.H / 2; // 로컬: 위(-y) = theta 방향
    const a = T.theta + Math.atan2(lx, -ly); // 지도 좌표 각도 (x 동, y 남)
    const k = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; return DIRN[k];
  }
  // 실제 전장의 요지: 이름난 고지·마을·나루. 가운데에 가까울수록 값지다
  function realObj(T, M) {
    let big = 0; for (let q = 1; q < M.compN.length; q++) if (M.compN[q] > M.compN[big]) big = q;
    const c = [], out = [], cen = (x, y) => 1 - Math.min(1, hyp((x - T.W / 2) / T.W, (y - T.H / 2) / T.H) / 0.55);
    for (const [x, y, nm] of T.hills) c.push([nm, x, y, 4, 'hill', cen(x, y) * 1.4 + 0.25]);
    for (const v of T.vil) c.push([/(성|성하|사학교|지)$/.test(v[3]) && (v[4] || !/노고|구치/.test(v[3])) ? v[3] : v[3] + (v[4] ? '성' : ' 마을'), v[0], v[1], v[2] > 9 ? 4 : 3, 'vil', cen(v[0], v[1]) + (v[2] > 9 ? 0.25 : 0)]);
    for (const [x, y, nm] of T.fords) if (nm) c.push([nm, x, y, 3, 'ford', cen(x, y) * 1.2]); else c.push([`${compass(T, x, y)}쪽 ${T.deep[Math.floor(y / FR) * T.gw + Math.floor(x / FR)] ? '나루' : '여울'}`, x, y, 2, 'ford', cen(x, y) * 0.5]);
    c.sort((a, b) => b[5] - a[5]);
    for (const [nm, x, y, vp, kind, s] of c) {
      if (out.length >= 6 || s < 0.12 || x < 6 || x > T.W - 6 || y < T.H * 0.08 || y > T.H * 0.92 || out.some(o => o.nm === nm || hyp(o.x - x, o.y - y) < 14)) continue;
      const i = M.cell(x, y); let j = M.pass[i] && M.comp[i] === big ? i : -1;
      if (j < 0) { let bd = 9; for (let k = 0; k < M.N; k++) if (M.pass[k] && M.comp[k] === big) { const d = hyp(M.cx(k) - x, M.cy(k) - y); if (d < bd) { bd = d; j = k; } } }
      if (j >= 0) out.push({ nm, x: M.cx(j), y: M.cy(j), vp, kind });
    }
    if (out.length < 2) { // 이름난 곳이 하나뿐이면 가도의 길목을 더한다 (겹치지 않게 1km 쯤 떨어진 데)
      const o = out[0] || { x: T.W / 2, y: T.H / 2 }; let b = null, bd = 1e9;
      for (const p of T.roads) for (const [x, y] of p) { if (x < 10 || x > T.W - 10 || y < T.H * 0.15 || y > T.H * 0.85) continue; const d = Math.abs(hyp(x - o.x, y - o.y) - 42); if (d < bd && M.pass[M.cell(x, y)]) { bd = d; b = [x, y]; } }
      if (b) out.push({ nm: '가도 길목', x: b[0], y: b[1], vp: 2, kind: 'cross' });
    }
    return out;
  }
  function objectives(T, M, B, rng) {
    if (T.real) return realObj(T, M);
    const out = [], used = []; let big = 0; for (let q = 1; q < M.compN.length; q++) if (M.compN[q] > M.compN[big]) big = q;
    const add = (nm, x, y, vp, kind) => { if (used.some(p => hyp(p[0] - x, p[1] - y) < 26)) return; const c = M.cell(x, y); const j = M.pass[c] ? c : nearestPass(M, c, 4); if (j < 0) return; used.push([x, y]); out.push({ nm, x: M.cx(j), y: M.cy(j), vp, kind }); };
    const place = (B.nm || '').replace(/\s*전투$/, '');
    // 고개 마루·좁은 목: 고개와 협곡에서 가장 값진 땅
    if (T.site && T.site.narrow && T.cxAt) {
      if (T.site.k === 'pass') add('고개 마루', T.cxAt(T.ytop), T.ytop, 5, 'hill');
      else { let by = T.H / 2, bw = 1e9; for (let y = T.H * 0.35; y < T.H * 0.65; y += 2) { const w = T.hwAt(y); if (w < bw) { bw = w; by = y; } } add('좁은 목', T.cxAt(by), by, 5, 'cross'); }
    }
    T.vil.forEach((v, i) => add(v[3] ? `${v[3]} 성시` : i === 0 && place ? `${place} 마을` : `${compass(T, v[0], v[1])}쪽 마을`, v[0], v[1], v[3] ? 4 : 3, 'vil'));
    // 높은 곳: 가운데 띠에서 가장 높은 둘
    for (let k = 0; k < 2; k++) {
      let best = null, bh = -1;
      for (let y = T.gh * 0.25; y < T.gh * 0.75; y += 3) for (let x = T.gw * 0.12; x < T.gw * 0.88; x += 3) {
        const i = Math.floor(y) * T.gw + Math.floor(x); if (T.wat[i]) continue; const px = x * FR, py = y * FR;
        const cc = M.cell(px, py); if (used.some(p => hyp(p[0] - px, p[1] - py) < 60) || !M.pass[cc] || M.comp[cc] !== big || (M.grid[cc] & 7) === T_MOUNT || T.trail[i]) continue;
        if (T.cxAt && Math.abs(px - T.cxAt(py)) > T.hwAt(py) + 4) continue;
        const h = T.h[i] - Math.abs(py - T.H / 2) * 0.05; if (h > bh) { bh = h; best = [px, py, T.h[i]]; }
      }
      if (best && best[2] > 8) add(`${compass(T, best[0], best[1])}쪽 언덕 (${Math.round(best[2])}m)`, best[0], best[1], 4, 'hill');
    }
    for (const f of (T.fords || []).filter(f => f[1] > T.H * 0.2 && f[1] < T.H * 0.8)) add(`${compass(T, f[0], f[1])}쪽 여울`, f[0], f[1], 2, 'ford');
    if (out.length < 2) add('네거리', T.W / 2, T.H / 2, 2, 'cross');
    return out.slice(0, 5);
  }

  /* ---------------- 부대 ---------------- */
  // 전역 병종 → 전장 병종
  const FIRE = { gun: [11, 6], bow: [10, 3.6], old: [11, 4.4], rifle: [16, 8.5], inf: [18, 10], sat: [12, 5.2], can: [22, 6], art: [40, 9] };
  function typeOf(t) { return t.p ? 'c' : t.sg ? 'g' : t.s >= 1.2 ? 'i' : t.f >= 0.5 ? 's' : 'i'; }
  // 군세를 「한 대 ≈ R명」으로 나눈다. 두 편이 같은 R을 쓰므로 부대 수가 병력에 비례한다.
  // 몫이 모자란 병종 (예: 활 90명)은 가까운 병종의 대에 섞여 들어간다 (mix: 병종별 인원)
  const MERGE = { s: ['s', 'i', 'g', 'c'], g: ['g', 's', 'i', 'c'], c: ['c', 'i', 's', 'g'], i: ['i', 's', 'c', 'g'] };
  function regiments(CG, a, R) {
    const U = CG.ut, ks = Object.keys(a.units).filter(k => U[k] && a.units[k] > 0.5);
    const tot = ks.reduce((t, k) => t + a.units[k], 0); if (!tot) return [];
    const N = Math.max(1, Math.round(tot / R));
    const q = ks.map(k => ({ k, n: a.units[k], f: a.units[k] / R * N / (tot / R), c: 0 }));
    for (const x of q) x.c = Math.floor(x.f);
    let left = N - q.reduce((t, x) => t + x.c, 0);
    q.slice().sort((x, y) => (y.f - y.c) - (x.f - x.c)).forEach(x => { if (left > 0) { x.c++; left--; } });
    let out = []; const byK = {};
    for (const x of q) if (x.c > 0) {
      const t = U[x.k], ty = typeOf(t); byK[x.k] = [];
      for (let i = 0; i < x.c; i++) { const r = { k: x.k, t, ty, men: x.n / x.c, mix: { [x.k]: x.n / x.c }, idx: i + 1, cnt: x.c }; out.push(r); byK[x.k].push(r); }
    }
    for (const x of q) if (x.c === 0) {
      const ty = typeOf(U[x.k]); let tg = null;
      for (const want of MERGE[ty]) { const cand = out.filter(r => r.ty === want); if (cand.length) { tg = cand; break; } }
      if (!tg) tg = out;
      for (const r of tg) { const m = x.n / tg.length; r.men += m; r.mix[x.k] = (r.mix[x.k] || 0) + m; }
    }
    // 備 (전국·열도전): 창·활·철포를 한 장수 아래 섞어 짠 부대. 사격대의 2/3를 창대에 나눠 넣고,
    // 나머지는 앞에 서는 사격대(先手)로 남긴다. 기마·대통은 따로
    if (CG.era === 'sen' || CG.era === 'rt') {
      const I = out.filter(r => r.ty === 'i'), Sx = out.filter(r => r.ty === 's');
      if (I.length && Sx.length) {
        const mg = Sx.slice(Math.floor(Sx.length / 3));
        for (const sr of mg) for (const r of I) { r.men += sr.men / I.length; for (const k in sr.mix) r.mix[k] = (r.mix[k] || 0) + sr.mix[k] / I.length; }
        out = out.filter(r => !mg.includes(r));
      }
      if (I.length) I.forEach((r, i) => { r.nm = '備'; r.idx = i + 1; r.cnt = I.length; });
    }
    return out;
  }
  const short = s => String(s || '').split(/[ ·]/)[0];
  function mkUnit(Bt, a, r, side, corps, x, y, gen, cm) {
    const G = Bt.G, CG = Bt.CG, ty = r.ty, T = UT[ty];
    const nm = `${short(a.ldr)} ${r.nm || r.t.nm}${r.cnt > 1 ? ' ' + r.idx : ''}`;
    const u = newUnit(G, side, { ty, nm, nat: 'J' + side }, x, y, corps);
    u.aid = a.id; u.k = r.k; u.men0 = r.men; u.mix = r.mix || { [r.k]: r.men }; u.sz = clamp(r.men / (Bt.R || r.men), 0.25, 2.5); u.ldr = a.ldr; u.anm = a.nm; u.mon = a.mon || ''; u.gen = !!gen; u.tnm = r.t.nm;
    const pw = CG.pw ? (CG.pw[side] || 1) : 1;
    u.q = clamp((a.q || 1) * pw, 0.5, 1.8);
    u.org = T.org * clamp((a.mor == null ? 80 : a.mor) / 85, 0.45, 1.1) * (1 - clamp((a.fat || 0) - 30, 0, 70) / 220);
    u.org0 = u.org;
    u.ent = clamp((a.ent || 0) * 0.6, 0, 0.6) + (Bt.B.def === side ? 0.1 : 0);
    // 병종별 근접 위력 (검대·사족은 세다), 사격
    u.meleeK = ty === 'i' ? clamp(r.t.s / 0.85, 0.7, 1.5) : ty === 's' ? clamp(0.6 + r.t.s * 0.6, 0.7, 1.5) : ty === 'c' ? clamp(r.t.s / 1.1, 0.8, 1.3) : 1;
    const fr = FIRE[r.k]; if (fr && (ty === 's' || ty === 'g' || (ty === 'i' && r.t.f >= 0.8))) { u.rng = r.k === 'art' && CG.era === 'mei' ? 50 : fr[0]; u.fire = fr[1] * (ty === 'i' ? 0.7 : 1); }
    // 섞여 든 병종: 창대에 섞인 철포·활은 조금 쏘고, 사격대에 섞인 창병은 사격을 묽힌다
    if (u.mix) {
      let sm = 0, sk = null; for (const k in u.mix) { const t = CG.ut[k]; if (t && FIRE[k] && typeOf(t) === 's') { sm += u.mix[k]; if (!sk || u.mix[k] > u.mix[sk]) sk = k; } }
      const sf = sm / Math.max(1, r.men);
      if (ty === 'i' && !u.fire && sk && sf >= 0.12) { u.rng = FIRE[sk][0] * 0.9; u.fire = FIRE[sk][1] * 0.7 * clamp(sf * 2, 0.25, 1); u.fk = sk; }
      else if (ty === 's' && u.fire) u.fire *= clamp(0.35 + sf * 0.75, 0.5, 1);
    }
    u.ai = side !== Bt.ps || !Bt.cmdOK(a);
    u.sup = 1; u.stock = 1; u.supLine = 1;
    TAC.initUnit(Bt, u, a, r, cm);
    u.q = clamp(u.q, 0.5, 1.9);
    return u;
  }
  // 고개·협곡: 그 줄에서 골짜기 바닥 (지날 수 있는 큰 땅덩이, 산비탈 빼고)의 좌우 끝
  function corridorRun(Bt, y, loose) {
    const M = Bt.M, T = Bt.T, row = clamp(Math.floor(y / CS), 0, M.gh - 1), cx = T.cxAt ? T.cxAt(y) : M.W / 2;
    if (Bt.bigC == null) { let b = 0; for (let q = 1; q < M.compN.length; q++) if (M.compN[q] > M.compN[b]) b = q; Bt.bigC = b; }
    const pick = strict => {
      let best = null, bd = 1e9, st = -1;
      for (let x = 0; x <= M.gw; x++) {
        const j = row * M.gw + x, ok = x < M.gw && M.pass[j] && M.comp[j] === Bt.bigC && (!strict || (M.grid[j] & 7) !== T_MOUNT);
        if (ok && st < 0) st = x;
        if (!ok && st >= 0) { const lo = st * CS, hi = x * CS, d = cx < lo ? lo - cx : cx > hi ? cx - hi : 0; if (d < bd || (d === bd && best && hi - lo > best[1] - best[0])) { bd = d; best = [lo, hi]; } st = -1; }
      }
      return best;
    };
    let r = loose ? null : pick(true); if (!r || r[1] - r[0] < 8) r = pick(false) || [cx - 6, cx + 6];
    return [r[0] + 2, r[1] - 2];
  }
  // 한 진영의 군세를 배치 구역에 늘어놓는다 (사격 앞, 창 둘째 줄, 기마 양 날개, 포 뒤)
  function deploySide(Bt, side, armies, zone) {
    const G = Bt.G, { x0, x1, yF, up } = zone; // up: 적 방향 (-1 위)
    const tot = armies.reduce((t, a) => t + CSIM.menOf(a), 0) || 1;
    const R = Bt.R;
    let xa = x0; const span = x1 - x0; let depth = 0;
    const list = zone.narrow ? armies.slice().sort((p, q) => CSIM.menOf(q) - CSIM.menOf(p)) : armies;
    for (const a of list) {
      const regs = regiments(Bt.CG, a, R); if (!regs.length) continue;
      const u0 = Bt.G.units.length;
      const share = CSIM.menOf(a) / tot, xb = xa + span * share;
      const fa = newForm(G, side, 'army', a.nm, null); fa.cmdr = a.ldr; fa.aid = a.id; fa.mon = a.mon || '';
      const rows = { s: [], i: [], c: [], g: [] }; for (const r of regs) rows[r.ty].push(r);
      const front = rows.s.length ? rows.s : rows.i, second = rows.s.length ? rows.i : [];
      const lineN = front.length + second.length;
      const corpsList = [], subs = TAC.subGens(a), main = { ldr: a.ldr, ...TAC.OF(a.ldr, a.sk) };
      // 부장: 날개와 기마대·포대는 휘하 장수가 맡는다 (기마 특기가 있으면 기마대)
      // 직책을 맡긴 부장이 먼저, 없으면 직책 없는 부장 중에서 고른다 (다른 직책을 맡은 부장은 건드리지 않는다)
      const takeSub = (role, pref) => { let i = subs.findIndex(g => g.role === role); if (i < 0) { const free = subs.map((g, j) => [g, j]).filter(([g]) => !g.role); const f = (pref && free.find(([g]) => g.tr.includes(pref))) || free[0]; i = f ? f[1] : -1; } return i >= 0 ? subs.splice(i, 1)[0] : null; };
      const mkC = (nm, g) => { const c = newForm(G, side, 'corps', nm, fa); c.cmdr = (g || main).ldr; c.cm = g || main; corpsList.push(c); return c; };
      // 군단: 전열이 많으면 좌·우익으로 나눈다
      const cavSub = rows.c.length >= 2 || (rows.c.length && lineN >= 4) ? takeSub('cav', '騎') : null;
      const w2 = lineN >= 7 ? takeSub('wing') : null;
      const wings = lineN >= 7 ? [mkC(`${short(a.ldr)} 좌익`, null), mkC(`${short((w2 || main).ldr)} 우익`, w2)] : [mkC(`${short(a.ldr)} 본대`, null)];
      const cavC = rows.c.length >= 2 || (rows.c.length && lineN >= 4) ? mkC(`${short((cavSub || main).ldr)} 기마대`, cavSub) : null;
      const artSub = rows.g.length ? takeSub('art', '砲') : null;
      const artC = rows.g.length ? mkC(`${short((artSub || main).ldr)} 포대`, artSub) : null;
      if (zone.narrow) {
        // 좁은 골짜기: 군세마다 골짜기 너비를 다 쓰고 앞뒤로 줄을 잇는다 (앞: 사격·창, 뒤: 기마·포)
        const genArr = second.length ? second : front, genR = genArr[Math.floor(genArr.length / 2)]; let yy = yF - up * depth, genDone = false;
        const seq = [...front.map(r => [r, null]), ...second.map(r => [r, null]), ...rows.c.map(r => [r, cavC]), ...rows.g.map(r => [r, artC])];
        for (let i0 = 0; i0 < seq.length;) {
          const tight = yy < 10 || yy > Bt.M.H - 10, yc = clamp(yy, 4, Bt.M.H - 4), [lo, hi] = zone.runAt(yc, tight), cap = Math.max(1, Math.floor((hi - lo) / (tight ? 5 : 7)) + 1), w = Math.min(cap, seq.length - i0), sp = w > 1 ? Math.min(9, (hi - lo) / (w - 1)) : 0;
          for (let j = 0; j < w; j++) {
            const [r, cc] = seq[i0 + j], x = (lo + hi) / 2 + (j - (w - 1) / 2) * sp;
            const c = cc || (wings.length === 2 ? ((j < (w - 1) / 2) === (up < 0) ? wings[0] : wings[1]) : wings[0]);
            const gen = !genDone && r === genR; if (gen) genDone = true;
            mkUnit(Bt, a, r, side, c, x, yc, gen, gen ? main : c.cm);
          }
          i0 += w; yy -= up * 8;
        }
        depth = Math.abs(yy - yF) + 2;
        if (!genDone) { const us = SIM.formUnits(G, fa); if (us.length) { us[0].gen = true; us[0].cm = main; } }
        if (!Bt.cmdOK(a) || side !== Bt.ps) { fa.auto = true; for (const c of corpsList) c.auto = true; }
        if ((a.ent || 0) >= 0.3) (Bt.dug = Bt.dug || []).push({ side, lvl: a.ent, aid: a.id, ldr: a.ldr });
        continue;
      }
      const lo = Math.min(xa, xb), hi = Math.max(xa, xb), cx = (lo + hi) / 2, half = Math.max(8, (hi - lo) / 2);
      const sp = clamp((half * 2 * 0.8) / Math.max(1, Math.max(front.length, second.length)), 6.5, 12);
      let genDone = false;
      const putRow = (arr, y, cA, cB) => {
        arr.forEach((r, i) => {
          const off = (i - (arr.length - 1) / 2) * sp; const x = clamp(cx + off, 4, Bt.M.W - 4);
          const c = wings.length === 2 ? (x < cx ? (up < 0 ? wings[0] : wings[1]) : (up < 0 ? wings[1] : wings[0])) : wings[0];
          const gen = !genDone && arr === (second.length ? second : front) && i === Math.floor(arr.length / 2); if (gen) genDone = true;
          mkUnit(Bt, a, r, side, cA || c, x, y, gen, gen ? main : (cA || c).cm);
        });
      };
      putRow(front, yF, null);
      putRow(second, yF - up * 9, null);
      rows.c.forEach((r, i) => { const left = i % 2 === 0, k = Math.floor(i / 2); const x = clamp(left ? cx - half + 3 + k * 7 : cx + half - 3 - k * 7, 4, Bt.M.W - 4); mkUnit(Bt, a, r, side, cavC || wings[0], x, yF - up * 5, false, (cavC || wings[0]).cm); });
      rows.g.forEach((r, i) => { const x = cx + (i - (rows.g.length - 1) / 2) * 8; mkUnit(Bt, a, r, side, artC, x, yF - up * 18, false, artC.cm); });
      if (!genDone) { const us = SIM.formUnits(G, fa); if (us.length) { us[0].gen = true; us[0].cm = main; } }
      if (!Bt.cmdOK(a) || side !== Bt.ps) { fa.auto = true; for (const c of corpsList) c.auto = true; }
      if ((a.ent || 0) >= 0.3) (Bt.dug = Bt.dug || []).push({ side, lvl: a.ent, aid: a.id, ldr: a.ldr });
      xa = xb;
    }
  }
  // 진지: 전역 지도에서 쌓은 목책·토루를 전장에 옮긴다. 그 군세가 처음 선 자리 둘레가 진지 칸이 된다
  // (진지 칸의 그 편 부대는 근접 피해를 최대 58%, 사격 피해를 최대 45% 덜 받는다. 기마는 목책을 넘어 돌격하지 못한다)
  function digWorks(Bt) {
    const G = Bt.G, M = Bt.M; G.fortS = new Uint8Array(M.N); G.fortK = new Float32Array(M.N);
    for (const w of Bt.dug || []) {
      const st = CSIM.entStage(w.lvl), rad = 3.5 + st * 1.5, K = clamp(w.lvl, 0, 1);
      for (const u of G.units) {
        if (u.aid !== w.aid || u.dead || u.type === 'c') continue;
        const x0 = Math.floor((u.x - rad) / CS), x1 = Math.ceil((u.x + rad) / CS), y0 = Math.floor((u.y - rad) / CS), y1 = Math.ceil((u.y + rad) / CS);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          if (x < 0 || y < 0 || x >= M.gw || y >= M.gh) continue; const c = y * M.gw + x; if (!M.pass[c] || !M.land[c]) continue;
          if (hyp(M.cx(c) - u.x, M.cy(c) - u.y) > rad) continue;
          if (G.fortS[c] && G.fortS[c] !== w.side) continue;
          G.fortS[c] = w.side; G.fortK[c] = Math.max(G.fortK[c], K); M.grid[c] |= F_FORT;
        }
        u.ent = Math.max(u.ent, 0.3 + 0.4 * K);
      }
      Bt.events.push({ t: 0, kind: 'works', side: w.side, msg: `${w.ldr}의 군세가 ${CSIM.ENT[st].nm}${st === 3 ? '을' : '를'} 두르고 기다립니다`, big: true });
    }
  }
  // 물·못 가는 칸에 놓인 부대는 가까운 땅으로
  function settle(Bt) {
    const M = Bt.M;
    for (const u of Bt.G.units) { const c = M.cell(u.x, u.y); if (!M.pass[c]) { const j = nearestPass(M, c, 30); if (j >= 0) { u.x = M.cx(j); u.y = M.cy(j); } } u.px = u.x; u.py = u.y; u.hx = u.x; u.hy = u.y; }
  }

  /* ---------------- 전장 만들기 ---------------- */
  function build(CG, B, o) {
    o = o || {};
    const ps = o.player || 1, es = 3 - ps;
    const cmdOK = o.cmdOK || (() => true);
    const A = { [ps]: CSIM.inBattle(CG, B, ps), [es]: CSIM.inBattle(CG, B, es) };
    const men = s => A[s].reduce((t, a) => t + CSIM.menOf(a), 0);
    // 한 대의 인원: 두 편을 합쳐 36대 남짓 (적어도 250명). 같은 R이므로 부대 수가 곧 병력이다
    const R = Math.max(250, (men(1) + men(2)) / 36);
    const nReg = s => A[s].reduce((t, a) => t + regiments(CG, a, R).length, 0);
    const nMax = Math.max(nReg(1), nReg(2));
    const seed = ((CG.seed || 1) * 7919 + B.id * 104729) >>> 0, rng = CSIM.rng(seed);
    const cen = s => { let x = 0, y = 0, n = 0; for (const a of A[s]) { const m = CSIM.menOf(a); x += a.x * m; y += a.y * m; n += m; } return n ? [x / n, y / n] : [B.x, B.y]; };
    const [px, py] = cen(ps), [ex, ey] = cen(es);
    // 사적 포진: 그날 두 편이 마주 본 방향과 자리로 전장을 편다
    const H0 = o.hist ? POST.histOf(CG, B, ps) : null, W0 = Math.round(clamp(110 + nMax * 10.5, 212, 300) / CS) * CS, HF = H0 ? POST.frame(H0, ps, W0, Math.round(W0 * 0.7 / CS) * CS) : null;
    const theta = HF ? HF.theta : hyp(ex - px, ey - py) > 0.05 ? Math.atan2(ey - py, ex - px) : -Math.PI / 2;
    // 터의 꼴: 고개·협곡이면 좁고 긴 전장 (군세는 앞뒤로 늘어선다)
    const hit = (o.real == null ? !o.site : o.real) ? (HF ? { f: H0.f, E: HF.E, N: HF.N, fix: 1 } : REAL.find(CG, B.x, B.y)) : null;
    const site = hit ? { ...SITE[hit.f.k], k: hit.f.k, nm: hit.f.nm, kj: hit.f.kj, d: hit.f.d, narrow: false, real: hit.f.id, hit, rise: 0, ter: 0 }
      : o.site ? Object.assign({}, SITE[o.site], { k: o.site, narrow: o.site === 'pass' || o.site === 'gorge' }) : siteOf(CG, B, theta); site.ps = ps; site.es = es;
    const dep = s => Math.ceil(nReg(s) / 2.6) * 8 + 10;
    let W, H;
    if (site.narrow) { W = Math.round(clamp(170 + nMax * 2, 180, 232) / CS) * CS; H = Math.round(clamp(dep(ps) + dep(es) + 104, W * 0.95, 460) / CS) * CS; }
    else { W = Math.round(clamp(110 + nMax * 10.5, hit ? 212 : 170, 300) / CS) * CS; H = Math.round(W * 0.7 / CS) * CS; if (HF) { W = Math.round(HF.W / CS) * CS; H = Math.round(HF.H / CS) * CS; } }
    const T = genTerrain(CG, B, W, H, rng, theta, site);
    const h0 = CSIM.hourOf(CG), hour0 = h0 < 6 || h0 >= 18 ? 6 : h0, wait0 = h0 >= 18 ? 30 - h0 : h0 < 6 ? 6 - h0 : 0;
    const wx0 = CSIM.wxCast(CG, B.x, B.y, wait0); T.flood = wx0.flood; // 큰물: 얕은 여울도 건너기 어렵다
    const { M, hg } = mkMap(T, B.nm);
    const objs = objectives(T, M, B, rng);
    for (const ob of objs) { const c = { i: M.cities.length, nm: ob.nm, x: ob.x, y: ob.y, size: ob.vp, port: 0, cell: M.cell(ob.x, ob.y), kind: ob.kind }; M.cities.push(c); M.CITY[c.nm] = c; }
    // 전장의 시계는 전역 시계에서 이어진다. 밤이면 날이 밝기를 기다려 06시에 싸운다
    const att = B.att || 0;
    const sc = {
      name: B.nm, year: 0, start: [2000, 1, 1, hour0], days: 99, attacker: att || es, sideNm: { 1: CG.sc.sides[1].nm, 2: CG.sc.sides[2].nm },
      vp: Object.fromEntries(objs.map(ob => [ob.nm, ob.vp])), src: { [ps]: { edges: HF ? 'SNWE' : 'S' }, [es]: { edges: HF ? 'NSWE' : 'N' } }, sup: { r0: 2000, r1: 2000 },
      spd: 2.4, cmb: 1, orgRec: 0.011, hpRec: 0, entRate: 1 / 80, entMax: 0.7, win: { decisive: 2, minor: 2 }, zocR: 11, zocHold: 5,
      ai: { 1: null, 2: null }, q: {}, fireMul: (CG.era === 'sen' ? 0.85 : CG.era === 'mei' ? 1.15 : CG.era === 'rt' ? 0.9 : 1), wxNm: wx0.nm,
      ech: [['사단', '부대'], ['군단', '진']],
    };
    // 공격하는 쪽은 밀고, 지키는 쪽은 형세를 본다 (전력이 크게 앞서면 나간다)
    // 회전은 싸우려고 마주한 것이다: 공격하는 쪽, 더 센 쪽이 먼저 나서고, 시간이 지나면 엇비슷해도 나선다
    for (const s of [1, 2]) sc.ai[s] = G_ => {
      const r = strength(Bt, s) / Math.max(1, strength(Bt, 3 - s)), t = G_.t;
      if (s === att) return r > 0.5 ? 'attack' : 'defend';
      if (r > 1.12 || (!att && t > 40 && r > 0.88) || (t > 120 && r > 0.98)) return 'attack';
      return 'defend';
    };
    const N = M.N;
    const G = {
      sc, M, t: 0, player: ps, seed: seed || 1, units: [], forms: [], U: new Map(), F: new Map(), uid: 1, fid: 1,
      own: new Uint8Array(N), own0: new Uint8Array(N), cap: new Float32Array(N).fill(-1e9), sup: [null, new Float32Array(N), new Float32Array(N)],
      log: [], over: false, result: null, stats: { lost1: 0, lost2: 0, cap1: 0, cap2: 0 }, dirtyOwn: 1, reinfDone: new Set(), evDone: new Set(),
      aiSides: [es], aiState: { 1: {}, 2: {} }, toasts: [], diff: 0, srcCells: [null, [], []], infA: new Uint8Array(N), infB: new Uint8Array(N),
      dlMode: 'none', deadline: 1e9, dlExt: 0, vpLog: [], genNo: {}, hgt: hg,
    };
    const Bt = { CG, B, G, M, T, ps, es, att, cmdOK, objs, rng, hour0, wait0, phase: 'deploy', over: null, events: [], logI: 0, joinChk: new Set([...A[1], ...A[2]].map(a => a.id)), men0: { 1: men(1), 2: men(2) }, sideNm: sc.sideNm, R, site, both: !!o.both, hist: HF ? H0 : null, histF: HF };
    // 시간 제한은 없다: 한쪽이 물러나기로 하거나, 무너지거나, 항복할 때까지 밤에도 싸운다
    Bt.dusk = Math.max(0, (18 - hour0) * 60); Bt.lastFight = 0;
    // 전역 지도에서 포위된 쪽은 물러날 수 없다 (그 편의 군세가 모두 포위되어 있으면)
    Bt.trap = {}; Bt.trapWhy = {};
    for (const s of [1, 2]) { const L = CSIM.inBattle(CG, B, s); const T = L.map(a => CSIM.trapInfo(CG, a)); Bt.trap[s] = L.length > 0 && T.every(t => t.trapped); Bt.trapWhy[s] = Bt.trap[s] ? T[0].why : ''; }
    Bt.wx = wx0; Bt.wxT = theta; wxBat(Bt, true); sc.weather = () => Bt.wm;
    G.btl = hooks(Bt);
    // 가까이 있던 군세 (30km 안): 회전 소식을 듣고 오는 데 걸리는 시간 (분). 전역 지도에서 이 회전으로 오던 군세는 그 길로
    Bt.sched = [];
    for (const a of CG.armies) {
      if (a.dead || a.bat >= 0 || a.inPl >= 0 || a.st === 'rout' || a.passive || a.waver || hyp(a.x - B.x, a.y - B.y) > 30) continue;
      const toB = a.tac && a.tac.k === 'reinf' && a.tac.bat === B.id, dest = a.path && a.path.length && hyp(CG.M.vx[a.path[a.path.length - 1]] - B.x, CG.M.vy[a.path[a.path.length - 1]] - B.y) < 4;
      if (!toB && !dest) continue;
      const h = CSIM.pathHours(CG, a); if (!(h < 16)) continue;
      Bt.sched.push({ id: a.id, t: Math.max(30, Math.round((h - 1) * 60)), side: a.side, nm: a.ldr });
    }
    // 처음 땅: 가운데 선을 기준으로 위는 적, 아래는 아군
    for (let i = 0; i < N; i++) if (M.land[i]) G.own[i] = M.cy(i) > M.H * 0.5 ? ps : es;
    G.own0.set(G.own);
    if (site.narrow) {
      const yP = clamp(M.H + 2 - dep(ps), M.H * 0.55, M.H * 0.85), yE = clamp(dep(es) - 2, M.H * 0.15, M.H * 0.45), runAt = (y, loose) => corridorRun(Bt, y, loose);
      Bt.zone = { [ps]: [Math.max(M.H * 0.52, yP - 10), M.H - 2], [es]: [2, Math.min(M.H * 0.48, yE + 10)] };
      deploySide(Bt, ps, A[ps], { yF: yP, up: -1, narrow: true, runAt });
      deploySide(Bt, es, A[es], { yF: yE, up: 1, narrow: true, runAt });
      Bt.events.push({ t: 0, kind: 'site', side: 0, big: true, msg: `${site.nm} (${site.kj}): ${site.d}${T.trails.length ? ` — ${T.trails.map(t => (t.sd < 0 ? '왼쪽' : '오른쪽')).join('·')} 산허리에 좁은 산길이 있습니다` : ''}` });
    } else {
      // 정면 너비: 병력에 맞춘다 (1km에 약 5천 — 두 줄과 예비). 작은 군세는 좁게 서고 큰 군세에 날개를 내준다
      const fw = s => clamp(men(s) / 5000 * 1000 / FL_M, M.W * 0.22, M.W * 0.84);
      const wP = fw(ps), wE = fw(es);
      deploySide(Bt, ps, A[ps], { x0: M.W / 2 - wP / 2, x1: M.W / 2 + wP / 2, yF: M.H * 0.74, up: -1 });
      deploySide(Bt, es, A[es], { x0: M.W / 2 + wE / 2, x1: M.W / 2 - wE / 2, yF: M.H * 0.26, up: 1 });
      if (site.k !== 'field') Bt.events.push({ t: 0, kind: 'site', side: 0, msg: `${site.nm} (${site.kj}): ${site.d}` });
    }
    if (HF) {
      const lead = s => (A[s].find(a => a.hq) || A[s].reduce((b, a) => CSIM.menOf(a) > CSIM.menOf(b) ? a : b, A[s][0])); Bt.hq = { [ps]: lead(ps).id, [es]: lead(es).id };
      let bc = 0; for (let q = 1; q < M.compN.length; q++) if (M.compN[q] > M.compN[bc]) bc = q; Bt.bigC = bc;
      for (const s of [ps, es]) { POST.standAll(Bt, s); const S = POST.slots(Bt, s); (Bt.zone = Bt.zone || {})[s] = [clamp(Math.min(...S.map(o => o.y)) - 14, 2, M.H - 20), clamp(Math.max(...S.map(o => o.y)) + 14, 20, M.H - 2)]; }
      // 땅은 가까이 선 쪽이 쥐고 시작한다
      for (let i = 0; i < N; i++) if (M.land[i]) { let b = 0, bd = 1e9; for (const u of G.units) { const d = hyp(u.x - M.cx(i), u.y - M.cy(i)); if (d < bd) { bd = d; b = u.side; } } if (b) G.own[i] = b; }
      G.own0.set(G.own);
      Bt.events.push({ t: 0, kind: 'site', side: 0, big: true, msg: `${hit.f.nm} 사적 포진 (${H0.nm})` });
    }
    settle(Bt);
    digWorks(Bt);
    G.vpTotal = 0; for (const k in sc.vp) G.vpTotal += sc.vp[k];
    G.vpCell = new Uint8Array(N); for (const k in sc.vp) { const c = M.CITY[k]; if (c) { G.vpCell[c.cell] = 1; } }
    computeSupply(G, 1); computeSupply(G, 2); for (const u of G.units) u.sup = supAt(G, u);
    updateVP(G);
    Bt.zone = Bt.zone || { [ps]: [M.H * 0.6, M.H - 2], [es]: [2, M.H * 0.4] };
    Bt.A = A;
    TAC.setup(Bt, A);
    for (const u of G.units) { u.bx = null; }
    Bt.str0 = { 1: strength(Bt, 1), 2: strength(Bt, 2) };
    return Bt;
  }

  /* ---------------- 전장의 날씨 ----------------
     전역 지도의 비구름이 싸우는 동안에도 흘러간다. 10분마다 하늘을 고친다. 안개는 해가 오르며 걷힌다
     Bt.wm: 엔진에 주는 이동 배율, Bt.see: 겨누고 알아볼 수 있는 거리 (칸, 1 = 25m) */
  const WX_FIRE = { gun: [0.4, 0.12, 0.55], can: [0.5, 0.25, 0.6], old: [0.55, 0.3, 0.65], bow: [0.75, 0.5, 0.75], rifle: [0.8, 0.62, 0.8], sat: [0.88, 0.75, 0.85], inf: [0.92, 0.8, 0.88], art: [0.85, 0.7, 0.75] }; // 비, 큰비, 눈
  function wxBat(Bt, init) {
    const G = Bt.G, CG = Bt.CG, t = Bt.wait0 + G.t / 60, A = CSIM.wxCast(CG, Bt.B.x, Bt.B.y, Math.floor(t)), C = CSIM.wxCast(CG, Bt.B.x, Bt.B.y, Math.floor(t) + 1), f = t - Math.floor(t);
    const w = Object.assign({}, A, { fog: A.fog + (C.fog - A.fog) * f }), was = Bt.wx; if (A.k === 'fog' && w.fog < 0.2) Object.assign(w, C, { fog: w.fog }); Bt.wx = w;
    const gd = 1 - 0.2 * w.mud, mv = gd * (w.snow ? (w.heavy ? 0.65 : 0.82) : w.rain ? (w.heavy ? 0.84 : 0.94) : 1) * (w.fog > 0.5 ? 0.85 : 1), cv = (w.snow ? 0.88 : 1) * (1 - 0.12 * w.mud);
    Bt.wm = { mv, sup: 1, mvT: { i: mv, s: mv, c: mv * cv, g: mv * (1 - 0.35 * w.mud) * (w.snow ? 0.8 : 1) } };
    Bt.see = w.fog > 0.15 ? 7 + 60 * Math.pow(1 - w.fog, 2) : w.heavy ? (w.snow ? 14 : 26) : w.snow ? 34 : 999;
    G.sc.orgRec = 0.011 * (w.snow ? (w.heavy ? 0.6 : 0.8) : w.rain ? (w.heavy ? 0.75 : 0.9) : 1); // 젖고 언 병사는 숨을 고르기 어렵다
    // 바람이 부는 쪽 (전장 화면 각도)
    Bt.wdir = w.wa - Bt.wxT - Math.PI / 2;
    if (init || !was) return;
    const m = (big, s) => Bt.events.push({ t: G.t, kind: 'wx', side: 0, big, msg: s });
    if (was.fog > 0.45 && w.fog <= 0.45) m(true, '안개가 걷히고 양군의 깃발이 드러납니다'); 
    const p = q => q.snow ? 2 : q.rain ? 1 : 0, a = p(was), b = p(w);
    if (a !== b) m(true, b === 2 ? '눈발이 날리기 시작합니다. 발이 묶이고 시야가 좁아집니다' : b === 1 ? `비가 내리기 시작합니다. ${CG.era === 'rt' ? '시위가' : CG.era === 'sen' ? '화승이' : '화약이'} 젖고 땅이 물러집니다` : a === 2 ? '눈이 그칩니다' : '비가 그칩니다. 땅은 아직 질척입니다');
    else if (b && w.heavy !== was.heavy) m(false, w.heavy ? (b === 2 ? '눈보라가 몰아칩니다' : '빗줄기가 굵어집니다') : b === 2 ? '눈발이 약해집니다' : '빗줄기가 가늘어집니다');
  }
  // 사격에 미치는 날씨: 젖은 화승, 안개, 바람
  function wxFire(Bt, u, tgt) {
    const w = Bt.wx; if (!w) return 1; let k = 1; const W = WX_FIRE[u.fk || u.k] || WX_FIRE.old;
    if (w.snow) k *= W[2] * (w.heavy ? 0.7 : 1); else if (w.rain) k *= w.heavy ? W[1] : W[0]; else if (w.mud > 0.5 && u.type === 'g') k *= 0.9;
    if (w.wind > 0.4) k *= 1 + (u.bow ? 0.45 : 0.18) * (w.wind - 0.4) * Math.cos(Math.atan2(tgt.y - u.y, tgt.x - u.x) - Bt.wdir); // 화살은 바람을 타고, 총은 연기에 가린다
    return k;
  }
  /* ---------------- 엔진에 끼우는 회전 규칙 ---------------- */
  function hooks(Bt) {
    const hAt = (G, u) => G.hgt[G.M.cell(u.x, u.y)];
    return {
      // 작전에 따라 지휘하는 회전 AI (plan.js)
      plan(G, s, autoOnly) { PLAN.run(Bt, s, autoOnly); },
      // 근접 피해 배율 (공격 a → 방어 d)
      mod(G, a, d, As) {
        // 병종 기믹·방향 (측면·배후)·진형·복병: tac.js
        let k = TAC.melee(Bt, a, d, As);
        // 여러 방향에서 둘러싸 치면
        if (As.length >= 2) { let mn = 9, mx = -9; for (const b of As) { const an = Math.atan2(b.y - d.y, b.x - d.x); mn = Math.min(mn, an); mx = Math.max(mx, an); } const spr = Math.min(mx - mn, 2 * Math.PI - (mx - mn)); if (spr > 1.9) k *= 1.1; }
        if (d.enc >= 7) k *= 1.15;
        // 높이: 위에서 치면 세고, 아래에서 올려 치면 약하다
        const dh = hAt(G, a) - hAt(G, d); k *= clamp(1 + dh * 0.012, 0.72, 1.25);
        return k;
      },
      ret(G, a, d) { return TAC.ret(Bt, a, d); },
      // 사격: 사거리 안의 적을 고른다. 아군과 맞붙은 적, 패주하는 적을 먼저. 아군을 가로질러 쏘지 않는다 (포는 넘겨 쏜다)
      fire(G, u, bySide, eff) {
        const T = UT[u.type]; if (u.st !== 'ok' || u.org < T.org * 0.12 || u.hid) return;
        const R = Math.min(u.rng || T.rng || 10, Bt.see || 999), foes = bySide[3 - u.side].filter(e => !e.hid), friends = bySide[u.side];
        const art = u.type === 'g' || u.bow; // 포와 활은 아군 머리 위로 넘겨 쏜다
        const clear = e => {
          const dx = e.x - u.x, dy = e.y - u.y, L = hyp(dx, dy) || 1;
          for (const f of friends) { if (f === u) continue; const t = ((f.x - u.x) * dx + (f.y - u.y) * dy) / (L * L); if (t <= 0.05 || t >= 1) continue; const px = u.x + dx * t, py = u.y + dy * t; if (hyp(f.x - px, f.y - py) < (art ? (t > 0.75 ? 4 : 0) : 3)) return false; }
          return true;
        };
        let tgt = null;
        if (u.ord.ty === 'atk') { const e = G.U.get(u.ord.tgt); if (e && !e.dead && !e.hid && hyp(e.x - u.x, e.y - u.y) < R && clear(e)) tgt = e; }
        if (!tgt && u.blockBy) { const e = G.U.get(u.blockBy); if (e && !e.dead && !e.hid && hyp(e.x - u.x, e.y - u.y) < R) tgt = e; }
        if (!tgt) {
          let bs = 0;
          for (const e of foes) { const d = hyp(e.x - u.x, e.y - u.y); if (d >= R || (u.type === 'g' && d < 4)) continue; const s = (e.combat > 0 ? 1.6 : 1) * (e.st === 'retreat' ? 1.2 : 1) * (art && e.type === 'g' ? 1.3 : 1) / (1 + d / R); if (s > bs && clear(e)) { bs = s; tgt = e; } }
        }
        if (!tgt) return;
        const d = hyp(tgt.x - u.x, tgt.y - u.y); const g = G.M.grid[G.M.cell(tgt.x, tgt.y)];
        let tm = TERR[g & 7].def / (1 + 0.5 * tgt.ent); const tc = G.M.cell(tgt.x, tgt.y); if ((g & F_FORT) && G.fortS[tc] === tgt.side) tm *= 1 - 0.45 * G.fortK[tc]; if (tgt.st === 'retreat') tm *= 1.4; if (tgt.type === 'c') tm *= 1.15; if (tgt.moved && !tgt.blockBy) tm *= 1.3; // 다가오는 적은 몸을 드러낸다
        const dh = hAt(G, u) - hAt(G, tgt); tm *= clamp(1 + dh * 0.006, 0.85, 1.15);
        const fk = TAC.fireK(Bt, u, tgt, d) * wxFire(Bt, u, tgt); if (!fk) return;
        let dmg = eff(u) * u.fire * tm * (1 - 0.6 * d / R) * (G.sc.fireMul || 1) * (G.sc.cmb || 1) * fk;
        if (u.moved) dmg *= 0.45; if (u.combat && u.blockBy) dmg *= 0.6;
        dmg *= 2 / (tgt.sz || 1); tgt.org = Math.max(0, tgt.org - dmg * K_ORG); tgt.hp -= dmg * K_HP * 0.8; tgt.combat = Math.max(tgt.combat, 1); tgt.ent = Math.max(0, tgt.ent - 0.002);
        if (tgt.org <= UT[tgt.type].org * 0.08 && tgt.st === 'ok') startRetreat(G, tgt);
        u.fireT = G.t; u.fireAt = [tgt.x, tgt.y]; u.fireTgt = tgt.id; u.xp = Math.min(1, u.xp + 0.0008);
      },
      onRetreat(G, u) {
        const orderly = !!u.calmRt;
        if (!orderly && !u.panic) Bt.events.push({ t: G.t, kind: 'rout', id: u.id, side: u.side, msg: `${u.nm} 무너져 물러납니다` });
        // 곁의 아군이 흔들린다 (질서 있게 물러나면 덜)
        for (const v of G.units) if (v !== u && !v.dead && v.side === u.side && v.st === 'ok' && hyp(v.x - u.x, v.y - u.y) < 10) v.org = Math.max(0, v.org - UT[v.type].org * (orderly ? 0.02 : 0.05));
        if (!orderly) TAC.onRout(Bt, u);
        if (u.gen && !u.genFell) {
          u.genFell = true;
          for (const v of G.units) if (!v.dead && v.aid === u.aid && v !== u) v.org = Math.max(0, v.org - UT[v.type].org * 0.16);
          Bt.events.push({ t: G.t, kind: 'gen', id: u.id, side: u.side, big: true, msg: `${u.ldr}의 본진이 무너졌습니다!` });
        }
        // 세 번째 무너지면 전장을 떠난다
        if (u.rtN >= 3) u.flee = true;
      },
    };
  }

  /* ---------------- 한 걸음 (1분) ---------------- */
  function strength(Bt, s) { let p = 0; for (const u of Bt.G.units) if (u.side === s && !u.dead && u.st === 'ok') p += u.men0 * (u.hp / 100) * (0.3 + 0.7 * u.org / UT[u.type].org) * u.q; return p; }
  function menNow(Bt, s) { let p = 0; for (const u of Bt.G.units) if (u.side === s && !u.dead) p += u.men0 * Math.max(0, u.hp) / 100; return p; }
  function tick(Bt) {
    const G = Bt.G; if (Bt.over) return;
    if (G.t % 10 === 0) wxBat(Bt);
    POST.tick(Bt);
    if (!Bt.begun) { Bt.begun = true; Bt.phase = 'fight'; TAC.begin(Bt); } // 화면에서 싸움을 열어도 (startFight) 한 번은 부른다
    // 본진 곁 (300m) 부대는 기세가 오른다, 기마대 달린 거리
    const gens = G.units.filter(u => u.gen && !u.dead && u.st === 'ok');
    for (const u of G.units) {
      if (u.dead) continue;
      u.px = u.x; u.py = u.y;
      const g = gens.find(v => v.aid === u.aid);
      // 장수 곁의 부대는 기세가 오른다 (통솔이 높을수록 넓고 세게)
      u.cmdK = g ? (hyp(g.x - u.x, g.y - u.y) < 8 + g.gs.t / 10 ? 1.04 + 0.05 * Math.max(0, (g.gs.t - 50) / 50) : 1) : 0.92;
      if (UT[u.type].charge) u.runN = u.moved && !u.combat ? (u.runN || 0) + 1 : u.combat ? (u.runN || 0) : 0;
    }
    TAC.pre(Bt);
    const n0 = G.log.length;
    step(G);
    TAC.post(Bt);
    // 패주병: 세 번 무너지면 자기 쪽 가장자리로 달아나 전장을 떠난다
    for (const u of G.units) {
      if (u.dead || !u.flee) continue;
      const edgeY = u.side === Bt.ps ? Bt.M.H : 0;
      u.st = 'retreat'; u.rpt = [u.x, u.side === Bt.ps ? Bt.M.H - 1 : 1]; u.rt = 5;
      if (Math.abs(u.y - edgeY) < 6) { u.dead = true; u.fled = true; u.deadT = G.t; const f = G.F.get(u.f); if (f) f.kids = f.kids.filter(k => k !== u.id); cleanForms(G); if (!u.leave) Bt.events.push({ t: G.t, kind: 'fled', id: u.id, side: u.side, msg: `${u.nm} 전장을 떠났습니다` }); }
    }
    for (let i = n0; i < G.log.length; i++) { const e = G.log[i]; Bt.events.push({ t: G.t, kind: e.kind, side: e.side, msg: e.msg, big: e.kind === 'city' }); }
    G.toasts.length = 0;
    if (G.t % 30 === 0) scenHook(Bt);
    checkEnd2(Bt);
  }
  function scenHook(Bt) {
    const G = Bt.G, CG = Bt.CG, B = Bt.B;
    if (CG.sc.onBattleHour) {
      const P = [strength(Bt, 1), strength(Bt, 2)];
      const hrs0 = B.hrs; B.hrs = Math.max(B.hrs, 2) + Math.floor(G.t / 60);
      try { CG.sc.onBattleHour(CG, B, P); } catch (e) { /* 시나리오 오류는 회전을 멈추지 않는다 */ }
      B.hrs = hrs0;
    }
    // 소리를 듣고 달려오는 군세: 전역 지도의 행군 시간대로 도착한다
    for (const q of Bt.sched || []) {
      if (q.done || G.t < q.t) continue; q.done = true;
      const a = CG.A.get(q.id); if (!a || a.dead || a.bat >= 0 || a.inPl >= 0 || a.st === 'rout') continue;
      a.joinBr = Math.atan2(a.y - B.y, a.x - B.x);
      const d = 3; a.x = B.x + Math.cos(a.joinBr) * d; a.y = B.y + Math.sin(a.joinBr) * d; const v = CG.M.nearV(a.x, a.y, 10); if (v >= 0) a.v = v;
      CSIM.joinBattle(CG, B, a);
    }
    // 새로 회전에 든 군세 (배반·늦게 온 군세): 옆구리에서 나타난다
    for (const s of [1, 2]) for (const id of B.s[s].ids) {
      if (Bt.joinChk.has(id)) continue; const a = CG.A.get(id); if (!a || a.dead || a.bat !== B.id) continue;
      Bt.joinChk.add(id);
      let left = Bt.rng() < 0.5; const M = Bt.M, nar = Bt.site && Bt.site.narrow; // 고개·협곡에서는 제 편 뒤쪽 골짜기로 들어온다
      let yc = nar ? (s === Bt.ps ? M.H * 0.9 : M.H * 0.1) : M.H * (0.35 + Bt.rng() * 0.3), x0 = nar ? Bt.T.cxAt(yc) : left ? M.W * 0.06 : M.W * 0.94, up = s === Bt.ps ? -1 : 1;
      // 넓은 들: 실제로 온 방위에서 들어온다 (전역 지도에서 이 군세가 있던 쪽)
      if (!nar && a.joinBr != null && Bt.T.theta != null) {
        const ph = a.joinBr - Bt.T.theta, lx = Math.sin(ph), ly = -Math.cos(ph);
        const k = Math.min(M.W * 0.44 / Math.max(1e-6, Math.abs(lx)), M.H * 0.42 / Math.max(1e-6, Math.abs(ly)));
        x0 = clamp(M.W / 2 + lx * k, M.W * 0.06, M.W * 0.94); yc = clamp(M.H / 2 + ly * k, M.H * 0.08, M.H * 0.92); left = lx < 0; up = ly > 0 ? -1 : 1;
      }
      const before = G.units.length;
      deploySide(Bt, s, [a], { x0: x0 - 1, x1: x0 + 1, yF: yc, up });
      const nu = G.units.slice(before);
      nu.forEach((u, i) => { u.x = clamp(x0 + (left ? 1 : -1) * (i % 3) * 7, 3, M.W - 3); u.y = clamp(yc + (Math.floor(i / 3) - 1) * 8, 3, M.H - 3); u.flash = 6; });
      settle({ G: { units: nu }, M });
      Bt.events.push({ t: G.t, kind: 'join', side: s, big: true, msg: `${a.ldr}의 ${josaW(a.nm, '이', '가')} ${compass(Bt.T, x0, yc)}쪽에서 ${Bt.sideNm[s]} 편으로 전장에 들어옵니다!` });
    }
    // 편을 바꾼 군세 (배반): 그 자리에서 칼끝을 돌린다
    for (const u of G.units) {
      if (u.dead) continue; const a = CG.A.get(u.aid); if (!a || a.side === u.side) continue;
      u.side = a.side; u.nat = 'J' + a.side; u.ai = a.side !== Bt.ps || !Bt.cmdOK(a); u.flash = 6; u.path = null; u.ord = { ty: 'hold' }; u.blockBy = 0;
      u.wait = 0; u.hid = false; delete u.pend; u.psy = Math.max(u.psy, 30); u.fa += Math.PI;
      const c = G.F.get(u.f); if (c) { c.side = a.side; c.auto = u.ai; const p = G.F.get(c.par); if (p) { p.side = a.side; p.auto = u.ai; } }
      // 둘레 땅도 넘어간다
      const M = Bt.M; const R = 5; const x0 = Math.floor(u.x / M.cs), y0 = Math.floor(u.y / M.cs);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= M.gw || y >= M.gh) continue; const j = y * M.gw + x; if (M.land[j] && dx * dx + dy * dy <= R * R) G.own[j] = a.side; }
      G.dirtyOwn++;
    }
  }
  function checkEnd2(Bt) {
    const G = Bt.G; if (Bt.over) return;
    const a = strength(Bt, Bt.ps), b = strength(Bt, Bt.es);
    const okN = s => G.units.filter(u => !u.dead && u.side === s && u.st === 'ok').length;
    const brokeA = okN(Bt.ps) === 0 || a < Bt.str0[Bt.ps] * 0.16, brokeB = okN(Bt.es) === 0 || b < Bt.str0[Bt.es] * 0.16;
    if (brokeA && brokeB) return finish(Bt, 0, '양군이 모두 흩어졌습니다');
    const leftAll = s => { const us = G.units.filter(u => u.side === s); return us.length && us.filter(u => u.leave).length * 2 >= us.length; };
    if (brokeA) return finish(Bt, Bt.es, leftAll(Bt.ps) ? '아군 장수들이 싸우지 않고 전장을 떠났습니다' : '아군이 무너졌습니다');
    if (brokeB) return finish(Bt, Bt.ps, leftAll(Bt.es) ? '적장들이 싸우지 않고 전장을 떠났습니다' : '적이 무너져 달아났습니다');
    if (G.units.some(u => !u.dead && u.combat)) Bt.lastFight = G.t;
    // AI가 지휘하는 편은 형세를 보고 물러나거나 (포위되었으면) 항복한다
    if (G.t >= 30 && G.t % 10 === 0) for (const s of (G.aiSides || [Bt.es])) if (decide(Bt, s)) return;
  }
  // 물러남·항복 판단: 전력이 크게 밀리고 많이 잃었을 때. 오래 아무도 싸우지 않으면 약한 쪽이 물러난다
  function decide(Bt, s) {
    const G = Bt.G, o = 3 - s, ps = strength(Bt, s), po = strength(Bt, o), R = ps / Math.max(1, po);
    const lost = 1 - menNow(Bt, s) / Math.max(1, Bt.men0[s]), mine = s === Bt.ps;
    if (Bt.trap[s]) {
      if (R < 0.3 && lost > 0.35) { surrender(Bt, s); return true; }
      return false;
    }
    const idle = G.t - Bt.lastFight > 180;
    if ((R < 0.5 && lost > 0.25) || (R < 0.7 && lost > 0.45) || (idle && R < 1)) {
      finish(Bt, o, mine ? (idle ? '맞서 버티기만 하다 아군이 먼저 진을 거두었습니다' : '아군이 형세를 보고 전장에서 물러났습니다') : (idle ? '대치 끝에 적이 먼저 진을 거두었습니다' : '적이 형세를 보고 전장에서 물러났습니다'));
      Bt.over.wd = s; return true;
    }
    return false;
  }
  function finish(Bt, w, why) { Bt.over = { w, why }; Bt.G.over = true; }
  // 아군 전군 퇴각 (포위되었으면 할 수 없다)
  function withdraw(Bt) { if (Bt.trap[Bt.ps]) return false; finish(Bt, Bt.es, '아군이 전장에서 물러났습니다'); Bt.over.wd = Bt.ps; return true; }
  // 항복: 그 편의 군세가 모두 붙잡힌다
  function surrender(Bt, s) { finish(Bt, 3 - s, s === Bt.ps ? '포위된 아군이 항복했습니다' : '포위된 적이 항복했습니다'); Bt.over.surr = s; }

  /* ---------------- 결과를 전역으로 ---------------- */
  function apply(Bt) {
    const CG = Bt.CG, B = Bt.B, G = Bt.G, W = Bt.over ? Bt.over.w : 0, res = { w: W, armies: [], why: Bt.over ? Bt.over.why : '', wait: Bt.wait0 || 0, min: G.t };
    const by = new Map(); for (const u of G.units) { if (u.aid == null) continue; if (!by.has(u.aid)) by.set(u.aid, []); by.get(u.aid).push(u); }
    for (const [aid, list] of by) {
      const a = CG.A.get(aid); if (!a || a.dead) continue;
      const m0 = CSIM.menOf(a); let lost = 0, routMen = 0, okMen = 0, mor = 0, lF = 0, lP = 0;
      const perK = {};
      for (const u of list) {
        const hp = clamp(u.hp, 0, 100) / 100;
        const left = u.leave ? u.men0 * hp : u.fled ? u.men0 * hp * 0.8 : u.dead ? 0 : u.men0 * hp; // 괴멸·항복한 대는 흩어진다 (싸우지 않고 떠난 대는 그대로)
        const mx = u.mix || { [u.k]: u.men0 }; for (const k in mx) { const f0 = mx[k] / Math.max(1, u.men0); perK[k] = perK[k] || [0, 0]; perK[k][0] += mx[k]; perK[k][1] += left * f0; }
        const T = UT[u.type]; if (u.dead || u.fled) lP += Math.max(0, u.men0 - left); else lF += Math.max(0, u.men0 - left);
        if (u.leave) { okMen += left; mor += 45 * left; }
        else if (u.fled || u.st === 'retreat' || u.dead) { routMen += left; mor += Math.min(18, 100 * u.org / T.org) * left; }
        else { okMen += left; mor += clamp(25 + 75 * u.org / T.org, 5, 100) * left; }
      }
      for (const k in perK) { const [z, n] = perK[k]; const f = z > 0 ? n / z : 1; const before = a.units[k] || 0; a.units[k] = Math.max(0, before * f); lost += before - a.units[k]; }
      const now = CSIM.menOf(a);
      a.mor = clamp(now ? mor / Math.max(1, okMen + routMen) : 0, 5, 100); a.fat = Math.min(100, (a.fat || 0) + 12); a.ent = (a.ent || 0) * 0.6; { const w = CSIM.workAt(CG, a.x, a.y); if (w && a.ent > 0) w.lvl = Math.min(w.lvl, a.ent); } // 싸움으로 진지가 허물어진다
      B.s[a.side].lost += lost; CG.sides[a.side].lost += lost; CG.sides[3 - a.side].kills += lost;
      { const z = Math.max(1, lF + lP); CSIM.book(CG, a, lost * lF / z, 'fight', B); CSIM.book(CG, a, lost * lP / z, 'pursuit', B); }
      res.armies.push({ a, side: a.side, m0, lost, rout: routMen / Math.max(1, okMen + routMen) });
    }
    B.hrs += Math.max(1, Math.round(G.t / 60));
    B.log.push({ t: CG.t, msg: `직접 지휘한 회전: ${res.why}` });
    B.tacT = CG.t;
    for (const r of res.armies) {
      const a = r.a; if (a.dead || a.bat !== B.id) continue;
      if (CSIM.menOf(a) < 300) { a.bat = -1; CSIM.destroy(CG, a, '회전에서 흩어졌습니다'); continue; }
      const rout = () => {
        // 전역 엔진과 같은 규칙: 무너진 군세에서는 병사들이 흩어지고, 거듭 무너지면 군세가 사라진다
        const rn = a.routN || 0, df = clamp(0.12 + 0.15 * rn + (r.rout - 0.45) * 0.4 + (a.q < 1 ? 0.08 : 0), 0.1, 0.5), D = CSIM.menOf(a) * df;
        const m1 = CSIM.menOf(a); if (m1 > 0) for (const k in a.units) a.units[k] = Math.max(0, a.units[k] * (1 - D / m1));
        B.s[a.side].lost += D; CG.sides[a.side].lost += D; a.strag = (a.strag || 0) + D * 0.3; a.routN = rn + 1; CSIM.book(CG, a, D * 0.7, 'scatter', B); a.lossD.strag += D * 0.3;
        a.bat = -1; a.st = 'rout'; a.routT = CG.t; a.mor = Math.max(a.mor, 8); CSIM.dropEnt(CG, a); a.dis = CG.t + 6; a.wdT = CG.t + 12; a.avoid = { x: B.x, y: B.y, t: CG.t + 96 };
        B.s[a.side].rout++; B.log.push({ t: CG.t, msg: `${a.ldr} 패주 (흩어짐 −${Math.round(D).toLocaleString()})` });
        if (a.routN >= 3) { CSIM.destroy(CG, a, '거듭 패주해 군세가 흩어졌습니다'); return; }
        if (CSIM.menOf(a) < Math.max(500, (a.men0 || 0) * 0.12)) { CSIM.destroy(CG, a, '흩어졌습니다'); return; }
        CSIM.retreatTo(CG, a);
      };
      const back = () => { a.bat = -1; a.st = 'idle'; a.dis = CG.t + 5; a.wdT = CG.t + 12; a.avoid = { x: B.x, y: B.y, t: CG.t + 72 }; (a.wdF = a.wdF || []).push(CG.t); B.log.push({ t: CG.t, msg: `${a.ldr} 퇴각` }); CSIM.retreatTo(CG, a, null, true, true); };
      if (Bt.over && Bt.over.surr === a.side) { a.bat = -1; r.cap = true; B.log.push({ t: CG.t, msg: `${a.ldr} 항복` }); CSIM.destroy(CG, a, `포위된 채 항복했습니다 (${Math.round(CSIM.menOf(a)).toLocaleString()}명 포로)`); continue; }
      if (W && a.side !== W && CSIM.trapped(CG, a)) { a.bat = -1; r.cap = true; B.log.push({ t: CG.t, msg: `${a.ldr} 항복` }); CSIM.destroy(CG, a, `포위된 채 무너져 항복했습니다 (${Math.round(CSIM.menOf(a)).toLocaleString()}명 포로)`); continue; }
      if (W && a.side !== W) { if (r.rout > 0.45) rout(); else back(); }
      else if (W && a.side === W) a.mor = Math.min(100, a.mor + 5);
      else if (!W && r.rout > 0.6) rout();
    }
    if (Bt.over && Bt.over.wd) for (const r of res.armies) { const a = r.a; if (!a.dead && a.side === Bt.over.wd && a.bat === B.id) { a.bat = -1; a.st = 'idle'; a.dis = CG.t + 5; a.wdT = CG.t + 12; CSIM.retreatTo(CG, a, null, true, true); } }
    return res;
  }

  /* ---------------- 자동으로 끝까지 ---------------- */
  function autoAll(Bt, on) { for (const f of Bt.G.forms) if (f.side === Bt.ps) { f.auto = on; if (on && f.dir) OPS.clearDir(Bt.G, f); } for (const u of Bt.G.units) if (u.side === Bt.ps) u.ai = on || u.ai0 === true; }
  function runAuto(Bt, maxT) {
    autoAll(Bt, true); Bt.G.aiSides = [1, 2];
    const lim = maxT || Bt.G.t + 48 * 60;
    while (!Bt.over && Bt.G.t < lim) tick(Bt);
    if (!Bt.over) finish(Bt, 0, '이틀을 맞섰으나 승부가 나지 않아 양군이 진을 거둡니다');
  }
  // 엔진 명령 (화면에서 부른다)
  // 명령은 총대장 본진에서 전령이 가져간다 (본진 둘레는 곧바로)
  const cmd = {
    move: (Bt, us, x, y) => TAC.relay(Bt, us, () => { const G = Bt.G; const enemyGround = G.own[Bt.M.cell(x, y)] && G.own[Bt.M.cell(x, y)] !== us[0].side; return cmdMove(G, us, x, y, enemyGround ? 'off' : 'move'); }),
    attack: (Bt, us, e) => TAC.relay(Bt, us, () => cmdAttackUnit(Bt.G, us, e)),
    line: (Bt, us, pts) => TAC.relay(Bt, us, () => cmdLine(Bt.G, us, pts)),
    hold: (Bt, us) => TAC.relay(Bt, us, () => cmdHold(Bt.G, us)),
  };
  const relayDir = (Bt, f, fn) => TAC.relayDir(Bt, f, SIM.formUnits(Bt.G, f).filter(u => !u.dead), fn);
  function formation(Bt, f, key) { if (Bt.phase !== 'deploy') return; TAC.layout(Bt, f.aid, key, POST.units(Bt, f), f); }
  // 배치 단계: 구역 안에서 곧바로 옮긴다
  function place(Bt, us, x, y) {
    const M = Bt.M; let cx = 0, cy = 0; for (const u of us) { cx += u.x; cy += u.y; } cx /= us.length; cy /= us.length;
    for (const u of us) { let nx = clamp(x + (u.x - cx), 3, M.W - 3), ny = clamp(y + (u.y - cy), 3, M.H - 3); if (!Bt.hist) ny = clamp(ny, Bt.zone[Bt.ps][0], Bt.zone[Bt.ps][1]); if (!POST.canPut(Bt, nx, ny)) continue; u.x = u.px = u.hx = nx; u.y = u.py = u.hy = ny; u.path = null; u.ord = { ty: 'hold' }; u.bx = null; if (u.hid && !TAC.coverOK(Bt, u)) u.hid = false; }
  }
  function placeLine(Bt, us, pts) {
    const M = Bt.M; const n = us.length; if (n < 1 || pts.length < 2) return;
    const seg = []; let L = 0; for (let i = 1; i < pts.length; i++) { const l = hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
    const at = s => { for (let i = 0; i < seg.length; i++) { if (s <= seg[i] || i === seg.length - 1) { const f = seg[i] ? s / seg[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; } s -= seg[i]; } };
    const ax = pts[pts.length - 1][0] - pts[0][0], ay = pts[pts.length - 1][1] - pts[0][1];
    const sorted = us.slice().sort((a, b) => (a.x * ax + a.y * ay) - (b.x * ax + b.y * ay));
    sorted.forEach((u, k) => { const [x, y] = at(L * (k + 0.5) / n); const nx = clamp(x, 3, M.W - 3), ny = Bt.hist ? clamp(y, 3, M.H - 3) : clamp(y, Bt.zone[Bt.ps][0], Bt.zone[Bt.ps][1]); if (!POST.canPut(Bt, nx, ny)) return; u.x = u.px = u.hx = nx; u.y = u.py = u.hy = ny; u.bx = null; if (u.hid && !TAC.coverOK(Bt, u)) u.hid = false; });
  }

  const realAt = (CG, x, y) => { const h = REAL.find(CG, x, y); return h ? h.f : null; };
  return { wxBat, POST, PLAN, SITE, siteOf, realAt, build, tick, apply, runAuto, autoAll, withdraw, surrender, strength, menNow, place, placeLine, cmd, relayDir, formation, hF, compass, FL_M, CS, UT, TERR, SIM, OPS, AI, TAC };
})();
