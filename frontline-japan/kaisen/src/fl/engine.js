/* ============================================================
   전선 사령부 — 시뮬레이션 엔진 (DOM 없음, 브라우저·Node 공용)
   좌표 단위: km, 시간 단위: 시간(h)
   ------------------------------------------------------------
   회전 사령부의 회전 전장: 「전선 사령부」 엔진을 그대로 가져와 회전 규모로 돌린다.
   엔진의 1km = 전장의 25m (FL_M), 1시간 = 1분. 사단 = 군세에서 나눈 대(隊).
   바뀐 곳: 병종 (창·사격·기마·포), 사격 (사거리 안의 적을 쏜다), 기마 돌격,
   측면·배후 공격, 높이, 본진 (장수) 효과, 회복 속도, 전장을 떠나는 패주병.
   ============================================================ */
const T_OPEN = 0, T_FOREST = 1, T_MARSH = 2, T_HILLS = 3, T_MOUNT = 4, T_URBAN = 5, T_DESERT = 6, T_IMPASS = 7;
const F_ROAD = 8, F_RAIL = 16, F_RIVER = 32, F_WATER = 64, F_FORT = 128;

const TERR = [
  { nm: '평지', foot: 1.0, wheel: 1.0, def: 1.0, sup: 1.0 },
  { nm: '숲', foot: 1.5, wheel: 2.1, def: 0.75, sup: 1.25 },
  { nm: '습지', foot: 2.3, wheel: 3.3, def: 0.75, sup: 1.7 },
  { nm: '구릉', foot: 1.35, wheel: 1.55, def: 0.8, sup: 1.15 },
  { nm: '산악', foot: 2.0, wheel: 2.9, def: 0.6, sup: 1.7 },
  { nm: '도시', foot: 1.1, wheel: 1.15, def: 0.7, sup: 0.8 },
  { nm: '사막', foot: 1.2, wheel: 1.0, def: 1.0, sup: 1.1 },
  { nm: '통행 불가', foot: 99, wheel: 99, def: 1, sup: 99 },
];

// 병종
// 회전: i 창·백병대, s 사격대 (철포·활·소총), c 기마대 (mob: 돌파·예비대로 쓴다), g 포대 (제자리에서 쏜다)
// fire: 사격 위력, rng: 사거리 (엔진 km), charge: 돌격 배율
const UT = {
  i: { nm: '창', full: '창대', spd: 0.85, atk: 10, def: 12, hard: 0, at: 0.3, org: 60, wheel: false },
  s: { nm: '사격', full: '사격대', spd: 0.85, atk: 7, def: 10, hard: 0, at: 0.2, org: 52, wheel: false, fire: 6, rng: 12 },
  c: { nm: '기마', full: '기마대', spd: 1.5, atk: 12, def: 7, hard: 0, at: 0.2, org: 50, wheel: false, mob: true, charge: 1.8 },
  g: { nm: '포', full: '포대', spd: 0.45, atk: 2, def: 3, hard: 0, at: 0.6, org: 40, wheel: true, fire: 9, rng: 40 },
  // 함정: 바다로만 다니고, 땅의 적을 함포로 친다 (육상 전투에 끼지 않고 길을 막지도 않는다)
  n: { nm: '함정', full: '함정', spd: 5, atk: 7, def: 6, hard: 0.3, at: 0.4, org: 50, wheel: false, naval: true },
};
const isNav = u => !!UT[u.type].naval;

const RC = 10;          // 접촉 거리 (km)
const RBLOCK = 8.5;
const RCTL = 16;      // 장악 반경 (km)
const ZOC_R = 13;     // 적 사단의 보급 차단 반경 (km)
const ZOC_HOLD = 6;   // 아군 사단이 지켜 주는 반경 (km)     // 이 거리 안으로는 적을 밀어내지 않고는 들어갈 수 없음
const K_ORG = 0.12, K_HP = 0.022;

function b64dec(s) {
  if (typeof atob === 'function') { const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
  return new Uint8Array(Buffer.from(s, 'base64'));
}
function decLine(arr, off) { const n = (arr.length - off) >> 1; const f = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) f[i] = arr[off + i] / 10; return f; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hyp = (x, y) => Math.sqrt(x * x + y * y);

/* ---------------- 지도 ---------------- */
function prepMap(raw) {
  const M = { raw, id: raw.id, name: raw.name, W: raw.W, H: raw.H, cs: raw.cs, gw: raw.gw, gh: raw.gh, bbox: raw.bbox, kx: raw.kx, ky: raw.ky };
  M.N = M.gw * M.gh;
  M.grid = b64dec(raw.grid); M.reg = b64dec(raw.reg);
  M.ctry = raw.ctry ? b64dec(raw.ctry) : null; M.ctryCodes = raw.ctryCodes || [];
  if (raw.proj) { const pj = raw.proj; M.P = (lon, lat) => [(lon - pj.lon0) * pj.kx * Math.cos(lat * Math.PI / 180) - pj.x0, (pj.lat1 - lat) * raw.ky]; M.L = (x, y) => { const lat = pj.lat1 - y / raw.ky; return [pj.lon0 + (x + pj.x0) / (pj.kx * Math.cos(lat * Math.PI / 180)), lat]; }; }
  else { M.P = (lon, lat) => [(lon - raw.bbox[0]) * raw.kx, (raw.bbox[3] - lat) * raw.ky]; M.L = (x, y) => [x / raw.kx + raw.bbox[0], raw.bbox[3] - y / raw.ky]; }
  M.cell = (x, y) => clamp(Math.floor(y / M.cs), 0, M.gh - 1) * M.gw + clamp(Math.floor(x / M.cs), 0, M.gw - 1);
  M.cx = i => (i % M.gw + 0.5) * M.cs; M.cy = i => (Math.floor(i / M.gw) + 0.5) * M.cs;
  M.terr = i => M.grid[i] & 7;
  M.pass = new Uint8Array(M.N); M.land = new Uint8Array(M.N);
  M.costF = new Float32Array(M.N); M.costW = new Float32Array(M.N);
  for (let i = 0; i < M.N; i++) {
    const g = M.grid[i];
    if (g & F_WATER) { M.costF[i] = M.costW[i] = 1e9; continue; }
    M.land[i] = M.reg[i] ? 2 : 1;
    const t = g & 7;
    if (t === T_IMPASS || M.reg[i]) { M.costF[i] = M.costW[i] = 1e9; continue; }
    M.pass[i] = 1;
    let cf = TERR[t].foot, cw = TERR[t].wheel;
    if (g & F_ROAD) { cf = Math.min(cf, 0.62); cw = Math.min(cw, 0.5); }
    else if (g & F_RIVER) { cf += 1.1; cw += 1.7; }
    M.costF[i] = cf; M.costW[i] = cw;
  }
  M.cities = raw.cities.map((c, i) => ({ i, nm: c[0], x: c[1], y: c[2], size: c[3], port: c[4], cell: M.cell(c[1], c[2]) }));
  M.CITY = {}; for (const c of M.cities) M.CITY[c.nm] = c;
  M.land_ = raw.land.map(r => decLine(r, 0)); M.lakes_ = raw.lakes.map(r => decLine(r, 0)); M.neutral_ = raw.neutral.map(r => decLine(r, 0));
  M.rivers_ = raw.rivers.map(r => ({ c: r[0], p: decLine(r, 1) }));
  M.roads_ = raw.roads.map(r => ({ c: r[0], p: decLine(r, 1) }));
  M.rails_ = raw.rails.map(r => decLine(r, 0));
  M.forts_ = raw.forts.map(r => decLine(r, 0));
  M.regions_ = {}; for (const k in (raw.regions || {})) M.regions_[k] = raw.regions[k].map(r => decLine(r, 0));
  // 바다 칸 (함정용)
  M.sea = new Uint8Array(M.N); for (let i = 0; i < M.N; i++) if (M.grid[i] & F_WATER) M.sea[i] = 1; for (const i of raw.seaLink || []) M.sea[i] = 1;
  // 수상 셀 근처 이웃
  M.nb8 = [-M.gw - 1, -M.gw, -M.gw + 1, -1, 1, M.gw - 1, M.gw, M.gw + 1];
  // 통행 가능한 칸의 연결 요소: 서로 다른 섬이면 길 찾기를 하지 않는다
  M.comp = new Int32Array(M.N).fill(-1); let nc = 0;
  for (let i = 0; i < M.N; i++) {
    if (!M.pass[i] || M.comp[i] >= 0) continue; const q = [i]; M.comp[i] = nc;
    for (let h = 0; h < q.length; h++) { const c = q[h], x = c % M.gw, y = (c / M.gw) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= M.gw || yy >= M.gh) continue; const j = yy * M.gw + xx; if (M.pass[j] && M.comp[j] < 0) { M.comp[j] = nc; q.push(j); } } }
    nc++;
  }
  M.compN = new Int32Array(nc); for (let i = 0; i < M.N; i++) if (M.comp[i] >= 0) M.compN[M.comp[i]]++;
  M.compBig = 0; for (let k = 0; k < nc; k++) M.compBig = Math.max(M.compBig, M.compN[k]);
  return M;
}
function inRing(r, x, y) {
  let c = false; const n = r.length >> 1;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = r[i * 2], yi = r[i * 2 + 1], xj = r[j * 2], yj = r[j * 2 + 1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
  }
  return c;
}
function neighbors(M, i, out) {
  const x = i % M.gw, y = (i / M.gw) | 0; let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue; const xx = x + dx, yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= M.gw || yy >= M.gh) continue;
    out[n++] = yy * M.gw + xx;
  }
  return n;
}

/* ---------------- 힙 ---------------- */
class Heap {
  constructor(cap) { this.k = new Float64Array(cap); this.v = new Int32Array(cap); this.n = 0; }
  push(v, k) {
    if (this.n >= this.v.length) { const nk = new Float64Array(this.n * 2), nv = new Int32Array(this.n * 2); nk.set(this.k); nv.set(this.v); this.k = nk; this.v = nv; }
    let i = this.n++; const K = this.k, V = this.v;
    while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; }
    K[i] = k; V[i] = v;
  }
  pop() {
    const K = this.k, V = this.v; const top = V[0]; this.topK = K[0]; const n = --this.n; if (n <= 0) return top;
    const k = K[n], v = V[n]; let i = 0;
    for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; }
    K[i] = k; V[i] = v; return top;
  }
}

/* ---------------- 경로 탐색 ---------------- */
let PF = null;
function pfInit(M) {
  if (PF && PF.N === M.N) return PF;
  PF = { N: M.N, g: new Float32Array(M.N), from: new Int32Array(M.N), stamp: new Uint32Array(M.N), closed: new Uint32Array(M.N), sid: 1, heap: new Heap(4096), nb: new Int32Array(8) };
  return PF;
}
function nearestPass(M, i, maxR) {
  if (M.pass[i]) return i;
  const x0 = i % M.gw, y0 = (i / M.gw) | 0;
  for (let r = 1; r <= (maxR || 30); r++) {
    let best = -1, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= M.gw || y >= M.gh) continue;
      const j = y * M.gw + x; if (M.pass[j]) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = j; } }
    }
    if (best >= 0) return best;
  }
  return -1;
}
function findPath(G, sx, sy, tx, ty, wheel, side, avoid, maxIter) {
  const M = G.M, P = pfInit(M); const cost = wheel ? M.costW : M.costF, own = G.own;
  let s = nearestPass(M, M.cell(sx, sy)), t = nearestPass(M, M.cell(tx, ty));
  if (s < 0 || t < 0) return null;
  if (M.comp[s] !== M.comp[t]) return null;
  if (s === t) return [[tx, ty]];
  const sid = ++P.sid; const H = P.heap; H.n = 0;
  const gw = M.gw, cs = M.cs; const txc = t % gw, tyc = (t / gw) | 0;
  const hmin = wheel ? 0.5 : 0.62;
  P.g[s] = 0; P.stamp[s] = sid; P.from[s] = -1; H.push(s, 0);
  let found = false, iter = 0;
  while (H.n) {
    const c = H.pop(); if (P.closed[c] === sid) continue; P.closed[c] = sid;
    if (c === t) { found = true; break; }
    if (++iter > (maxIter || 90000)) break;
    const cx = c % gw, cy = (c / gw) | 0; const gc = P.g[c];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= gw || y >= M.gh) continue;
      const j = y * gw + x; if (!M.pass[j] || P.closed[j] === sid) continue;
      if (dx && dy && (!M.pass[cy * gw + x] || !M.pass[y * gw + cx])) continue;
      let k = (cost[c] + cost[j]) * 0.5 * (dx && dy ? 1.4142 : 1) * cs;
      if (own[j] && own[j] !== side) { if (avoid && j !== t) continue; k *= 1.6; }
      const ng = gc + k;
      if (P.stamp[j] !== sid || ng < P.g[j]) {
        P.stamp[j] = sid; P.g[j] = ng; P.from[j] = c;
        const ax = x > txc ? x - txc : txc - x, ay = y > tyc ? y - tyc : tyc - y;
        const h = (ax > ay ? ax + 0.4142 * ay : ay + 0.4142 * ax) * cs * hmin * 1.35;
        H.push(j, ng + h);
      }
    }
  }
  if (!found) return null;
  const cells = []; for (let c = t; c >= 0; c = P.from[c]) cells.push(c);
  cells.reverse();
  // 같은 방향 연속 셀은 생략
  const pts = []; let pdx = 99, pdy = 99;
  for (let k = 1; k < cells.length; k++) {
    const a = cells[k - 1], b = cells[k];
    const dx = (b % gw) - (a % gw), dy = ((b / gw) | 0) - ((a / gw) | 0);
    if (dx !== pdx || dy !== pdy) { if (k > 1) pts.push([M.cx(a), M.cy(a)]); pdx = dx; pdy = dy; }
  }
  const tt = M.cell(tx, ty) === t && inMap(M, tx, ty) ? [tx, ty] : [M.cx(t), M.cy(t)];
  pts.push(tt);
  return pts;
}

function nearestSea(M, i, maxR) {
  if (M.sea[i]) return i;
  const x0 = i % M.gw, y0 = (i / M.gw) | 0;
  for (let r = 1; r <= (maxR || 40); r++) {
    let best = -1, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= M.gw || y >= M.gh) continue;
      const j = y * M.gw + x; if (M.sea[j]) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = j; } }
    }
    if (best >= 0) return best;
  }
  return -1;
}
// 함정 길 찾기: 바다 칸만, 모서리를 깎아 땅을 건너지 않는다
function findPathSea(G, sx, sy, tx, ty) {
  const M = G.M, P = pfInit(M); const s = nearestSea(M, M.cell(sx, sy)), t = nearestSea(M, M.cell(tx, ty));
  if (s < 0 || t < 0) return null; if (s === t) return [[M.cx(t), M.cy(t)]];
  const sid = ++P.sid; const H = P.heap; H.n = 0; const gw = M.gw, cs = M.cs; const txc = t % gw, tyc = (t / gw) | 0;
  P.g[s] = 0; P.stamp[s] = sid; P.from[s] = -1; H.push(s, 0); let found = false, iter = 0;
  while (H.n) {
    const c = H.pop(); if (P.closed[c] === sid) continue; P.closed[c] = sid; if (c === t) { found = true; break; } if (++iter > 60000) break;
    const cx = c % gw, cy = (c / gw) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= gw || y >= M.gh) continue;
      const j = y * gw + x; if (!M.sea[j] || P.closed[j] === sid) continue;
      if (dx && dy && (!M.sea[cy * gw + x] || !M.sea[y * gw + cx])) continue;
      const ng = P.g[c] + (dx && dy ? 1.4142 : 1) * cs;
      if (P.stamp[j] !== sid || ng < P.g[j]) { P.stamp[j] = sid; P.g[j] = ng; P.from[j] = c; const ax = Math.abs(x - txc), ay = Math.abs(y - tyc); H.push(j, ng + (ax > ay ? ax + 0.4142 * ay : ay + 0.4142 * ax) * cs); }
    }
  }
  if (!found) return null;
  const cells = []; for (let c = t; c >= 0; c = P.from[c]) cells.push(c); cells.reverse();
  return cells.slice(1).map(c => [M.cx(c), M.cy(c)]);
}

/* ---------------- 게임 생성 ---------------- */
function rnd(G) { G.seed = (G.seed * 1664525 + 1013904223) >>> 0; return G.seed / 4294967296; }

function newGame(MAPS, sc, player, opts) {
  opts = opts || {};
  const M = MAPS[sc.map];
  const G = {
    sc, M, t: 0, player, seed: opts.seed || 12345, units: [], forms: [], U: new Map(), F: new Map(), uid: 1, fid: 1,
    own: new Uint8Array(M.N), own0: new Uint8Array(M.N), cap: new Float32Array(M.N).fill(-1e9), sup: [null, new Float32Array(M.N), new Float32Array(M.N)],
    log: [], over: false, result: null, stats: { lost1: 0, lost2: 0, cap1: 0, cap2: 0 }, dirtyOwn: 1, reinfDone: new Set(), evDone: new Set(),
    aiSides: opts.aiSides || [player === 1 ? 2 : 1], aiState: { 1: {}, 2: {} }, toasts: [], diff: opts.diff || 1,
    srcCells: [null, [], []], infA: new Uint8Array(M.N), infB: new Uint8Array(M.N),
    // 작전 기한: hist 역사대로, flex 전황에 따라 연장, none 기한 없음
    dlMode: opts.dl || 'hist', deadline: sc.days * 24, dlExt: 0, vpLog: [],
  };
  // 초기 점령지
  const P = M.P;
  const axisRings = [];
  if (sc.init.region) for (const r of M.regions_[sc.init.region] || []) axisRings.push(r);
  if (sc.init.polys) for (const poly of sc.init.polys) { const r = []; for (const [lon, lat] of poly) { const [x, y] = P(lon, lat); r.push(x, y); } axisRings.push(Float32Array.from(r)); }
  if (sc.init.poly) { const r = []; for (const [lon, lat] of sc.init.poly) { const [x, y] = P(lon, lat); r.push(x, y); } axisRings.push(Float32Array.from(r)); }
  const allyRings = [];
  if (sc.init.allyPoly) for (const poly of sc.init.allyPoly) { const r = []; for (const [lon, lat] of poly) { const [x, y] = P(lon, lat); r.push(x, y); } allyRings.push(Float32Array.from(r)); }
  for (let i = 0; i < M.N; i++) {
    if (M.land[i] !== 1) continue;
    const x = M.cx(i), y = M.cy(i);
    let s = 2; for (const r of axisRings) if (inRing(r, x, y)) { s = 1; break; }
    for (const r of allyRings) if (inRing(r, x, y)) { s = 2; break; }
    G.own[i] = s;
  }
  // 섬 지도: 어떤 도시와 이어진 땅 덩어리 전체를 한쪽에 준다 (나머지 섬은 다른 쪽)
  if (sc.init.byComp) for (const k in sc.init.byComp) {
    const side = +k, c = M.CITY[sc.init.byComp[k]]; if (!c) continue; const cc = M.comp[nearestPass(M, c.cell, 3)];
    for (let i = 0; i < M.N; i++) { if (M.land[i] !== 1) continue; G.own[i] = M.comp[i] === cc ? side : 3 - side; for (const r of allyRings) if (inRing(r, M.cx(i), M.cy(i))) G.own[i] = 2; }
  }
  G.own0.set(G.own);
  // 전투서열
  for (const side of [1, 2]) for (const army of sc.oob[side] || []) spawnArmy(G, side, army, true);
  computeSupply(G, 1); computeSupply(G, 2);
  for (const u of G.units) u.sup = supAt(G, u);
  // 국가별 진출 한계 (예: 핀란드는 옛 국경까지만)
  if (sc.limits) { G.natMask = {}; for (const nat in sc.limits) { const r = []; for (const [lon, lat] of sc.limits[nat]) { const [x, y] = P(lon, lat); r.push(x, y); } const ring = Float32Array.from(r); const m = new Uint8Array(M.N); for (let i = 0; i < M.N; i++) if (inRing(ring, M.cx(i), M.cy(i))) m[i] = 1; G.natMask[nat] = m; } }
  G.genNo = {};
  G.vpTotal = 0; for (const k in sc.vp) G.vpTotal += sc.vp[k];
  G.vpCell = new Uint8Array(M.N); for (const k in sc.vp) { const c = M.CITY[k]; if (c) { G.vpCell[c.cell] = 1; const j = nearestPass(M, c.cell, 2); if (j >= 0) G.vpCell[j] = 1; } }
  updateVP(G);
  if (typeof WAR !== 'undefined') WAR.init(G);
  logMsg(G, sc.intro || (sc.name + ' 개시'), 0);
  return G;
}

function natQ(G, nat) { const q = G.sc.q[nat]; if (q == null) return 1; return typeof q === 'function' ? q(G.t / 24) : q; }
function unitName(G, nat, ty, tok) {
  const yr = G.sc.year;
  if (typeof tok === 'string') return tok;
  const n = tok;
  if (G.sc.unitNm) { const r = G.sc.unitNm(nat, ty, n); if (r) return r; }
  const N = {
    DE: { i: `제${n}보병사단`, a: `제${n}기갑사단`, m: yr >= 1943 ? `제${n}기갑척탄병사단` : `제${n}차량화보병사단`, c: `제${n}기병사단`, g: `제${n}요새사단` },
    SU: { i: yr >= 1943 ? `제${n}소총군단` : `제${n}소총사단`, a: yr >= 1943 ? `제${n}전차군단` : `제${n}전차사단`, m: yr >= 1943 ? `제${n}기계화군단` : `제${n}차량화사단`, c: yr >= 1943 ? `제${n}근위기병군단` : `제${n}기병사단`, g: `제${n}요새지구` },
    FR: { i: `제${n}보병사단`, a: `제${n}기갑사단`, m: `제${n}차량화보병사단`, c: `제${n}경기병사단`, g: `제${n}요새보병사단` },
    JP: { i: `제${n}사단`, a: `전차 제${n}연대`, m: `제${n}사단`, c: `기병 제${n}여단`, g: `제${n}국경수비대` },
    NR: { i: `제${n}사단`, a: `제${n}장갑병단`, m: `제${n}사단`, c: `기병 제${n}사단`, g: `제${n}요새대` },
    MN: { c: `몽골 제${n}기병사단` },
  }[nat];
  if (N && N[ty]) return N[ty];
  return `제${n}${UT[ty].full}`;
}
function parseDivs(G, nat, str) {
  const out = [];
  for (const part of str.split(';')) {
    const p = part.trim(); if (!p) continue;
    let ty = p[0], rest = p.slice(1).trim(), nn = nat;
    const m = rest.match(/^\[(\w+)\](.*)$/); if (m) { nn = m[1]; rest = m[2].trim(); }
    if (rest[0] === '=') for (const nm of rest.slice(1).split(',')) out.push({ ty, nat: nn, nm: nm.trim() });
    else for (const n of rest.split(',')) { const v = n.trim(); out.push({ ty, nat: nn, nm: unitName(G, nn, ty, /^\d+$/.test(v) ? +v : v) }); }
  }
  return out;
}
function newForm(G, side, kind, nm, par) {
  const f = { id: G.fid++, side, kind, nm, kids: [], par: par ? par.id : 0, ord: null };
  G.forms.push(f); G.F.set(f.id, f); if (par) par.kids.push(f.id);
  return f;
}
function newUnit(G, side, d, x, y, corps) {
  const T = UT[d.ty];
  const u = {
    id: G.uid++, nm: d.nm, nat: d.nat, side, type: d.ty, x, y, hp: d.hp || 100, org: T.org, xp: d.xp || 0,
    ent: (G.sc.ent0 && G.sc.ent0[side]) || 0.3, q: natQ(G, d.nat) * (d.q || 1), f: corps ? corps.id : 0,
    ord: { ty: 'idle' }, path: null, pi: 0, st: 'ok', rt: 0, oos: 0, dead: false, sup: 1, moved: false, combat: 0, blockBy: 0, ai: side !== G.player,
  };
  if (G.diff && side !== G.player) u.q *= G.diff;
  G.units.push(u); G.U.set(u.id, u); if (corps) corps.kids.push(u.id);
  if (G.war && typeof WAR !== 'undefined') WAR.onSpawn(G, u);
  return u;
}
// 사단 배치: 군단 기준점에서 적 방향과 수직으로 늘어선다
function spawnArmy(G, side, army, initial) {
  const M = G.M; const fa = army.nm ? (findForm(G, side, army.nm) || newForm(G, side, 'army', army.nm, null)) : null;
  if (fa && army.cmdr) fa.cmdr = army.cmdr;
  const placed = [], fcs = [];
  for (const cd of army.corps) {
    const fc = newForm(G, side, 'corps', cd.nm, fa); if (cd.cmdr) fc.cmdr = cd.cmdr; fcs.push(fc);
    const divs = parseDivs(G, cd.nat || army.nat, cd.divs); if (cd.q) for (const d of divs) d.q = cd.q;
    let [ax, ay] = M.P(cd.at[0], cd.at[1]);
    if (divs.length && divs.every(d => UT[d.ty] && UT[d.ty].naval)) { // 함정 전대: 기준점 둘레 바다 칸에 흩어 놓는다
      divs.forEach((d, k) => { const a = k / divs.length * Math.PI * 2, r = divs.length > 1 ? (cd.sp || 4) : 0; const c = nearestSea(M, M.cell(ax + Math.cos(a) * r, ay + Math.sin(a) * r)); if (c < 0) return;
        const u = newUnit(G, side, d, M.cx(c), M.cy(c), fc); u.ent = 0; placed.push(u); });
      continue;
    }
    let c0 = M.cell(ax, ay);
    if (G.own[c0] !== side || !M.pass[c0]) {
      // 본토급 육지에서, 보급이 닿는 칸을. 적에게서 떨어진 곳이 너무 멀면(40km 넘게 더 멀면) 가까운 곳을 쓴다
      // 증원은 지정 지점에서 spawnKm(기본 45km) 안의 아군 땅에만. 없으면 이 진영이 쥔 보급원(항구·해안·가장자리) 중 가장 가까운 곳
      const dd = c => c < 0 ? 1e9 : hyp(M.cx(c) - M.cx(c0), M.cy(c) - M.cy(c0));
      let c1 = -1;
      if (initial) { c1 = nearestOwn(G, side, c0, 15, false, 'big'); if (c1 < 0) c1 = nearestOwn(G, side, c0, 15, false); }
      else {
        const Rk = Math.ceil((G.sc.spawnKm || 45) / M.cs);
        const a = nearestOwn(G, side, c0, Rk, true, 'bigsup'), b = nearestOwn(G, side, c0, Rk, false, 'bigsup'); c1 = a >= 0 && dd(a) <= dd(b) + 15 ? a : b;
        if (c1 < 0) c1 = nearestOwn(G, side, c0, Rk, false, 'big');
        if (c1 < 0) { let bd = 1e9; for (const [i] of supplySources(G, side)) { if (!M.pass[i] || G.own[i] !== side || M.compN[M.comp[i]] * 20 < M.compBig) continue; const d = dd(i); if (d < bd) { bd = d; c1 = i; } } }
        if (c1 < 0) c1 = nearestOwn(G, side, c0, Math.max(M.gw, M.gh), false);
      }
      if (c1 >= 0) { ax = M.cx(c1); ay = M.cy(c1); } }
    const cA = M.comp[M.cell(ax, ay)];
    // 적 방향
    const ed = enemyDir(G, side, ax, ay, 90);
    const sp = cd.sp || 11;
    let dx = 0, dy = 0, px = 1, py = 0;
    if (ed && !cd.cluster) { dx = ed[0]; dy = ed[1]; px = -dy; py = dx; }
    const n = divs.length; const rows = cd.rows || (n > 5 ? 2 : 1); const perRow = Math.ceil(n / rows);
    divs.forEach((d, k) => {
      const r = Math.floor(k / perRow), c = k % perRow; const cnt = Math.min(perRow, n - r * perRow);
      let x, y;
      if (ed && !cd.cluster) { const off = (c - (cnt - 1) / 2) * sp; x = ax + px * off - dx * r * 12; y = ay + py * off - dy * r * 12; }
      else { const ang = k / n * Math.PI * 2; const rr = n > 1 ? 8 + n : 0; x = ax + Math.cos(ang) * rr; y = ay + Math.sin(ang) * rr; }
      x = clamp(x, M.cs * 0.5, M.gw * M.cs - M.cs * 0.5); y = clamp(y, M.cs * 0.5, M.gh * M.cs - M.cs * 0.5);
      let ci = M.cell(x, y);
      if (G.own[ci] !== side || !M.pass[ci] || (cA >= 0 && M.comp[ci] !== cA)) { const c2 = nearestOwn(G, side, ci, 20, false, cA >= 0 ? cA : null); if (c2 >= 0) { x = M.cx(c2) + (rnd(G) - 0.5) * 2; y = M.cy(c2) + (rnd(G) - 0.5) * 2; } else { x = ax; y = ay; } }
      const u = newUnit(G, side, d, x, y, fc);
      if (cd.ent != null) u.ent = cd.ent;
      if (d.ty === 'g') u.ent = 1;
      placed.push(u);
    });
  }
  // 여러 사람이 나눠 지휘할 때: 새로 들어온 부대의 지휘 자리를 정한다
  if (G.slots && typeof SLOTS !== 'undefined') SLOTS.assignSpawn(G, fa, fcs, placed);
  return { army: fa, units: placed };
}
// 아군이 쥐고 있고 적에게서 minKm 이상 떨어진 도시 중 전선에 가장 가까운 곳
function pickRear(G, side, names, minKm) {
  const en = G.units.filter(e => !e.dead && e.side !== side && e.st !== 'rail');
  let best = null, bd = 1e9;
  for (const nm of names) {
    const c = G.M.CITY[nm]; if (!c || G.own[c.cell] !== side) continue;
    let md = 1e9; for (const e of en) md = Math.min(md, hyp(e.x - c.x, e.y - c.y));
    if (md < minKm) continue; if (md < bd) { bd = md; best = c; }
  }
  return best;
}
function findForm(G, side, nm) { for (const f of G.forms) if (f.side === side && f.nm === nm && !f.gone) return f; return null; }
// cc: 그 연결 육지만 (>=0), 'big': 본토급 육지만 (가장 큰 육지의 1/20 이상), 'bigsup': 거기에 보급이 닿는 칸만
function nearestOwn(G, side, c0, maxR, safe, cc) {
  const M = G.M; const x0 = c0 % M.gw, y0 = (c0 / M.gw) | 0;
  const en = safe ? G.units.filter(u => !u.dead && u.side !== side) : null;
  for (let r = 0; r <= maxR; r++) {
    let best = -1, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= M.gw || y >= M.gh) continue;
      const j = y * M.gw + x; if (!M.pass[j] || G.own[j] !== side) continue;
      if (cc != null && (typeof cc === 'string' ? M.compN[M.comp[j]] * 20 < M.compBig || (cc === 'bigsup' && G.sup && G.sup[side] && !(G.sup[side][j] > 0)) : M.comp[j] !== cc)) continue;
      if (en) { const cx = M.cx(j), cy = M.cy(j); let ok = true; for (const e of en) if (hyp(e.x - cx, e.y - cy) < 35) { ok = false; break; } if (!ok) continue; }
      const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = j; }
    }
    if (best >= 0) return best;
  }
  return -1;
}
// 가장 가까운 적 점령 셀 방향 (단위 벡터)
function enemyDir(G, side, x, y, maxKm) {
  const M = G.M; const R = Math.ceil(maxKm / M.cs); const x0 = Math.floor(x / M.cs), y0 = Math.floor(y / M.cs);
  let best = null, bd = 1e9;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const xx = x0 + dx, yy = y0 + dy; if (xx < 0 || yy < 0 || xx >= M.gw || yy >= M.gh) continue;
    const j = yy * M.gw + xx; const o = G.own[j]; if (!o || o === side) continue;
    const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [dx, dy]; }
  }
  if (!best) return null; const l = hyp(best[0], best[1]) || 1; return [best[0] / l, best[1] / l];
}

/* ---------------- 보급 ---------------- */
function railUsable(G, i, side) { return (G.M.grid[i] & F_RAIL) && (G.own0[i] === side || G.t - G.cap[i] > (G.sc.railDelay || 72)); }
function supplySources(G, side) {
  const M = G.M, src = G.sc.src[side], out = [];
  const E = src.edges || '';
  const add = (i, k) => { if (M.pass[i] && G.own[i] === side) out.push([i, k]); };
  for (let k = 0; k < 2; k++) {
    if (E.includes('W')) for (let y = 0; y < M.gh; y++) add(y * M.gw + k, 0);
    if (E.includes('E')) for (let y = 0; y < M.gh; y++) add(y * M.gw + M.gw - 1 - k, 0);
    if (E.includes('N')) for (let x = 0; x < M.gw; x++) add(k * M.gw + x, 0);
    if (E.includes('S')) for (let x = 0; x < M.gw; x++) add((M.gh - 1 - k) * M.gw + x, 0);
  }
  if (src.edgeBox) for (const b of src.edgeBox) { // [lon0,lat0,lon1,lat1] 영역의 가장자리 셀만
    const [x0, y0] = M.P(b[0], b[3]), [x1, y1] = M.P(b[2], b[1]);
    for (let i = 0; i < M.N; i++) { const x = M.cx(i), y = M.cy(i); if (x >= x0 && x <= x1 && y >= y0 && y <= y1) add(i, 0); }
  }
  for (const k in (src.ports || {})) { const c = M.CITY[k]; if (c && G.own[c.cell] === side) add(nearestPass(M, c.cell, 2), src.ports[k]); }
  if (src.coast) {
    G._coast = G._coast || {};
    if (!G._coast[side]) { const cs = []; const bx = (src.coast.box || []).map(b => { const [x0, y0] = M.P(b[0], b[3]), [x1, y1] = M.P(b[2], b[1]); return [x0, y0, x1, y1]; });
      for (let i = 0; i < M.N; i++) { if (!M.pass[i] || M.sea[i]) continue; const x = M.cx(i), y = M.cy(i); if (bx.length && !bx.some(b => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3])) continue;
        const gx = i % M.gw, gy = (i / M.gw) | 0; let sh = false; for (let dy = -1; dy <= 1 && !sh; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = gx + dx, yy = gy + dy; if (xx >= 0 && yy >= 0 && xx < M.gw && yy < M.gh && M.sea[yy * M.gw + xx]) { sh = true; break; } }
        if (sh) cs.push(i); }
      G._coast[side] = cs; }
    // ship: 아군 함정이 이 거리(km) 안에 있는 해안만. k: 출발 비용 (클수록 하역 보급이 묽다)
    const sr = src.coast.ship, ships = sr ? G.units.filter(u => !u.dead && u.side === side && isNav(u)) : null;
    for (const i of G._coast[side]) { if (ships && !ships.some(u => hyp(u.x - M.cx(i), u.y - M.cy(i)) < sr)) continue; add(i, src.coast.k || 0); }
  }
  return out;
}
let SUPH = null;
function computeSupply(G, side) {
  const M = G.M; const N = M.N; const d = new Float64Array(N).fill(1e9);
  if (!SUPH) SUPH = new Heap(8192); const H = SUPH; H.n = 0;
  const srcs = supplySources(G, side); G.srcCells[side] = srcs.map(s => s[0]);
  const gw = M.gw, gh = M.gh, cs = M.cs, own = G.own, pass = M.pass;
  const ca = G._supCost || (G._supCost = new Float32Array(N));
  // 적 통제 구역: 전투 가능한 적 사단 주변은 보급 수송대가 지나갈 수 없다.
  // 아군 사단이 바로 곁에서 지키고 있는 칸만 예외
  const zoc = G._zoc || (G._zoc = new Uint8Array(N)); zoc.fill(0);
  const stampR = (u, r, v) => {
    const R = Math.ceil(r / cs), x0 = Math.floor(u.x / cs), y0 = Math.floor(u.y / cs);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= gw || y >= gh) continue;
      if (hyp((x + 0.5) * cs - u.x, (y + 0.5) * cs - u.y) > r) continue;
      const j = y * gw + x; if (v === 1) { if (zoc[j] !== 2) zoc[j] = 1; } else zoc[j] = 2;
    }
  };
  // 보급이 끊기거나 지친 사단은 자기 곁만 막는다
  for (const u of G.units) if (!u.dead && u.side !== side && u.st === 'ok' && !isNav(u) && u.org > UT[u.type].org * 0.15)
    { const zr = G.sc.zocR || ZOC_R; stampR(u, (u.supLine === 0 && u.oos >= 6) ? Math.min(6, zr) : u.org < UT[u.type].org * 0.35 ? Math.min(9, zr) : zr, 1); }
  for (const u of G.units) if (!u.dead && u.side === side && u.st !== 'rail' && !isNav(u)) stampR(u, G.sc.zocHold || ZOC_HOLD, 2);
  for (let i = 0; i < N; i++) ca[i] = (own[i] === side && pass[i] && zoc[i] !== 1) ? supCost(G, i, side) : 0;
  G.zoc = G.zoc || [null, null, null]; G.zoc[side] = Uint8Array.from(zoc);
  for (const [i, k] of srcs) if (ca[i] && k < d[i]) { d[i] = k; H.push(i, k); }
  const DX = [-1, 0, 1, -1, 1, -1, 0, 1], DY = [-1, -1, -1, 0, 0, 1, 1, 1], DW = [1.4142, 1, 1.4142, 1, 1, 1.4142, 1, 1.4142];
  while (H.n) {
    const c = H.pop(); const dc = H.topK; if (dc > d[c]) continue;
    const cx = c % gw, cy = (c / gw) | 0; const cc = ca[c];
    for (let k = 0; k < 8; k++) {
      const x = cx + DX[k], y = cy + DY[k]; if (x < 0 || y < 0 || x >= gw || y >= gh) continue;
      const j = y * gw + x; const cj = ca[j]; if (!cj) continue;
      if (DX[k] && DY[k] && !ca[cy * gw + x] && !ca[y * gw + cx]) continue;
      const nd = dc + (cc + cj) * 0.5 * DW[k] * cs;
      if (nd < d[j]) { d[j] = nd; H.push(j, nd); }
    }
  }
  const s = G.sup[side]; const r0 = G.sc.sup.r0, r1 = G.sc.sup.r1;
  const wf = G.wx ? (G.wx.supS && G.wx.supS[side] != null ? G.wx.supS[side] : G.wx.sup) : 1;
  // 연결만 되어 있으면 아주 먼 곳도 최소한의 보급은 닿는다. 0은 완전히 끊긴 경우뿐
  for (let i = 0; i < N; i++) s[i] = d[i] >= 1e9 ? 0 : clamp((1 - Math.max(0, d[i] - r0) / r1) * wf, 0.12, 1);
  G.supDist = G.supDist || [null, null, null]; G.supDist[side] = d;
}
function supCost(G, i, side) {
  const g = G.M.grid[i];
  if (railUsable(G, i, side)) return 0.12;
  if (g & F_ROAD) return 0.45;
  return TERR[g & 7].sup;
}
function supAt(G, u) {
  if (isNav(u)) return 1;
  const M = G.M; const c = M.cell(u.x, u.y); const s = G.sup[u.side];
  if (G.own[c] === u.side) return s[c];
  let best = 0; const nb = new Int32Array(8); const n = neighbors(M, c, nb);
  for (let k = 0; k < n; k++) if (G.own[nb[k]] === u.side) best = Math.max(best, s[nb[k]]);
  return best * 0.9;
}

/* ---------------- 명령 ---------------- */
function setPath(G, u, tx, ty, avoid) {
  if (isNav(u)) { const p = findPathSea(G, u.x, u.y, tx, ty); if (!p) return false; u.path = p.length ? p : null; u.pi = 0; u.tx = tx; u.ty = ty; return true; }
  // 적 땅을 피하는 길은 가까운 범위에서만 찾고, 없으면 바로 일반 경로로
  let p = findPath(G, u.x, u.y, tx, ty, UT[u.type].wheel, u.side, avoid, avoid ? 5000 : 0);
  if (!p && avoid) p = findPath(G, u.x, u.y, tx, ty, UT[u.type].wheel, u.side, false);
  if (!p) return false;
  u.path = p; u.pi = 0; u.tx = tx; u.ty = ty; return true;
}
function cmdMove(G, us, tx, ty, kind) {
  us = us.filter(u => !u.dead && u.st !== 'rail');
  if (!us.length) return 0;
  const n = us.length; let cx = 0, cy = 0; for (const u of us) { cx += u.x; cy += u.y; } cx /= n; cy /= n;
  let ok = 0;
  if (kind === 'off') {
    let dx = tx - cx, dy = ty - cy; const l = hyp(dx, dy) || 1; dx /= l; dy /= l; const px = -dy, py = dx;
    const lim = Math.max(10, 7 * n);
    for (const u of us) {
      const lat = clamp((u.x - cx) * px + (u.y - cy) * py, -lim, lim) * 0.7;
      const x = tx + px * lat, y = ty + py * lat;
      if (setPath(G, u, x, y)) { u.ord = { ty: 'off', tx: x, ty2: y }; ok++; }
    }
  } else {
    let maxr = 0; for (const u of us) maxr = Math.max(maxr, hyp(u.x - cx, u.y - cy));
    const R = Math.max(6, 6 * Math.sqrt(n)); const sc = maxr > R ? R / maxr : 1;
    for (const u of us) {
      const x = tx + (u.x - cx) * sc, y = ty + (u.y - cy) * sc;
      if (setPath(G, u, x, y)) { u.ord = { ty: 'move', tx: x, ty2: y }; ok++; }
    }
  }
  return ok;
}
function cmdAttackUnit(G, us, e) {
  let ok = 0;
  for (const u of us) { if (u.dead || u.st === 'rail' || (isNav(e) && !isNav(u))) continue; if (setPath(G, u, e.x, e.y)) { u.ord = { ty: 'atk', tgt: e.id, tx: e.x, ty2: e.y }; ok++; } }
  return ok;
}
// 전선 배치: 선을 따라 균등 분배
function cmdLine(G, us, pts) {
  us = us.filter(u => !u.dead && u.st !== 'rail'); if (!us.length || pts.length < 2) return 0;
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const l = hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
  const at = s => { for (let i = 0; i < seg.length; i++) { if (s <= seg[i] || i === seg.length - 1) { const f = seg[i] ? s / seg[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; } s -= seg[i]; } };
  const n = us.length; const slots = []; for (let k = 0; k < n; k++) slots.push(at(L * (k + 0.5) / n));
  // 선 방향으로 투영한 순서로 매칭
  const ax = pts[pts.length - 1][0] - pts[0][0], ay = pts[pts.length - 1][1] - pts[0][1];
  const sorted = us.slice().sort((a, b) => (a.x * ax + a.y * ay) - (b.x * ax + b.y * ay));
  let ok = 0;
  sorted.forEach((u, k) => { const [x, y] = slots[k]; if (setPath(G, u, x, y)) { u.ord = { ty: 'line', tx: x, ty2: y }; ok++; } });
  return ok;
}
function cmdHold(G, us) { for (const u of us) { if (u.dead || u.st === 'rail') continue; u.path = null; u.ord = { ty: 'hold' }; } }
// 철도 수송
function railNet(G, side, c0) {
  const M = G.M; const seen = new Int32Array(M.N).fill(-1); const q = [c0]; seen[c0] = 0; const dist = new Float32Array(M.N);
  const nb = new Int32Array(8);
  for (let h = 0; h < q.length; h++) {
    const c = q[h]; const n = neighbors(M, c, nb);
    for (let k = 0; k < n; k++) { const j = nb[k]; if (seen[j] >= 0 || G.own[j] !== side || !railUsable(G, j, side)) continue; seen[j] = c; dist[j] = dist[c] + M.cs * (Math.abs(j - c) === 1 || Math.abs(j - c) === M.gw ? 1 : 1.41); q.push(j); }
  }
  return { seen, dist, cells: q };
}
function railStart(G, u) {
  const M = G.M; const c = M.cell(u.x, u.y); if (railUsable(G, c, u.side) && G.own[c] === u.side) return c;
  const nb = new Int32Array(8); const n = neighbors(M, c, nb);
  for (let k = 0; k < n; k++) if (railUsable(G, nb[k], u.side) && G.own[nb[k]] === u.side) return nb[k];
  return -1;
}
// 아군 철도망의 연결 요소 (6시간마다 다시 계산)
function railComp(G, side) {
  const key = side + ':' + Math.floor(G.t / 6) + ':' + G.dirtyOwn;
  if (G._rc && G._rc[side] && G._rc[side].key === key) return G._rc[side];
  const M = G.M; const lab = new Int32Array(M.N).fill(-1); const comps = []; const nb = new Int32Array(8);
  for (let i = 0; i < M.N; i++) {
    if (lab[i] >= 0 || G.own[i] !== side || !railUsable(G, i, side)) continue;
    const id = comps.length; const q = [i]; lab[i] = id;
    for (let h = 0; h < q.length; h++) { const n = neighbors(M, q[h], nb); for (let k = 0; k < n; k++) { const j = nb[k]; if (lab[j] < 0 && G.own[j] === side && railUsable(G, j, side)) { lab[j] = id; q.push(j); } } }
    comps.push(q);
  }
  (G._rc = G._rc || {})[side] = { key, lab, comps }; return G._rc[side];
}
function cmdRail(G, us, tx, ty) {
  let ok = 0, why = '';
  for (const u of us) {
    if (u.dead || u.st !== 'ok' || isNav(u)) continue;
    if (u.combat > 0 || nearestEnemy(G, u, RC + 5)) { why = '전투 중인 사단은 열차에 태울 수 없습니다.'; continue; }
    const c0 = railStart(G, u); if (c0 < 0) { why = '철도역 가까이에 있는 사단만 철도로 이동할 수 있습니다.'; continue; }
    const RCm = railComp(G, u.side); const cells = RCm.comps[RCm.lab[c0]] || [];
    let best = -1, bd = 1e9;
    for (const c of cells) { const d = hyp(G.M.cx(c) - tx, G.M.cy(c) - ty); if (d < bd) { bd = d; best = c; } }
    if (best < 0 || bd > 25) { why = '아군 철도로 그곳까지 연결되어 있지 않습니다.'; continue; }
    const km = hyp(G.M.cx(best) - G.M.cx(c0), G.M.cy(best) - G.M.cy(c0)) * 1.25; if (km < 20) continue;
    u.st = 'rail'; u.railT = 8 + km / 25; u.railTo = [G.M.cx(best), G.M.cy(best)]; u.railFrom = [u.x, u.y]; u.railTot = u.railT;
    u.path = null; u.ord = { ty: 'rail' }; ok++;
  }
  return { ok, why };
}
function nearestEnemy(G, u, r) {
  let best = null, bd = r;
  for (const e of G.units) { if (e.dead || e.side === u.side || e.st === 'rail') continue; const d = hyp(e.x - u.x, e.y - u.y); if (d < bd) { bd = d; best = e; } }
  return best;
}

/* ---------------- 편성 ---------------- */
function formUnits(G, f) {
  const out = [];
  const rec = ff => { for (const k of ff.kids) { if (ff.kind === 'corps') { const u = G.U.get(k); if (u && !u.dead) out.push(u); } else { const c = G.F.get(k); if (c && !c.gone) rec(c); } } };
  rec(f); return out;
}
function cmdCreateCorps(G, us) {
  us = us.filter(u => !u.dead); if (!us.length) return null; const side = us[0].side;
  const n = G.forms.filter(f => f.side === side && f.kind === 'corps' && f.custom).length + 1;
  const f = newForm(G, side, 'corps', `임시 군단 ${n}`, null); f.custom = 1;
  for (const u of us) { const old = G.F.get(u.f); if (old) old.kids = old.kids.filter(k => k !== u.id); u.f = f.id; f.kids.push(u.id); }
  cleanForms(G); return f;
}
function cmdCreateArmy(G, corps) {
  if (!corps.length) return null; const side = corps[0].side;
  const n = G.forms.filter(f => f.side === side && f.kind === 'army' && f.custom).length + 1;
  const a = newForm(G, side, 'army', `임시 집단 ${n}`, null); a.custom = 1;
  for (const c of corps) { const old = G.F.get(c.par); if (old) old.kids = old.kids.filter(k => k !== c.id); c.par = a.id; a.kids.push(c.id); }
  cleanForms(G); return a;
}
// 편제 편집: 사단을 군단으로, 군단을 군으로 옮긴다
function nextFormName(G, side, kind) {
  G.formNo = G.formNo || {}; const k = side + kind; G.formNo[k] = (G.formNo[k] || 0) + 1;
  return kind === 'corps' ? `새 군단 ${G.formNo[k]}` : `새 군 ${G.formNo[k]}`;
}
function cmdTransferUnits(G, us, corps) {
  let n = 0;
  for (const u of us) { if (u.dead || u.side !== corps.side || u.f === corps.id) continue; const old = G.F.get(u.f); if (old) old.kids = old.kids.filter(k => k !== u.id); u.f = corps.id; corps.kids.push(u.id); u.noDir = false; n++; }
  cleanForms(G); return n;
}
function cmdDetachUnits(G, us) {
  for (const u of us) { const old = G.F.get(u.f); if (old) old.kids = old.kids.filter(k => k !== u.id); u.f = 0; }
  cleanForms(G);
}
function cmdMoveCorps(G, corps, army) {
  if (corps.kind !== 'corps' || (army && (army.kind !== 'army' || army.side !== corps.side))) return false;
  const old = G.F.get(corps.par); if (old) old.kids = old.kids.filter(k => k !== corps.id);
  corps.par = army ? army.id : 0; if (army) army.kids.push(corps.id);
  for (const u of formUnits(G, corps)) u.noDir = false;
  cleanForms(G); return true;
}
function cmdNewCorps(G, us, army) {
  us = us.filter(u => !u.dead); if (!us.length) return null; const side = us[0].side;
  const f = newForm(G, side, 'corps', nextFormName(G, side, 'corps'), army || null); f.custom = 1;
  cmdTransferUnits(G, us, f); return f.gone ? null : f;
}
function cmdNewArmy(G, corpsList) {
  if (!corpsList.length) return null; const side = corpsList[0].side;
  const a = newForm(G, side, 'army', nextFormName(G, side, 'army'), null); a.custom = 1;
  for (const c of corpsList) cmdMoveCorps(G, c, a);
  return a.gone ? null : a;
}
function cmdDissolve(G, f) {
  if (f.kind === 'army') { for (const k of f.kids) { const c = G.F.get(k); if (c) c.par = 0; } }
  else { for (const k of f.kids) { const u = G.U.get(k); if (u) u.f = 0; } const p = G.F.get(f.par); if (p) p.kids = p.kids.filter(k => k !== f.id); }
  f.kids = []; f.gone = true; cleanForms(G);
}
function cleanForms(G) {
  for (const f of G.forms) {
    if (f.gone) continue;
    if (f.kind === 'corps') f.kids = f.kids.filter(k => { const u = G.U.get(k); return u && !u.dead && u.f === f.id; });
    else f.kids = f.kids.filter(k => { const c = G.F.get(k); return c && !c.gone && c.par === f.id; });
    if (!f.kids.length) { f.gone = true; const p = G.F.get(f.par); if (p) p.kids = p.kids.filter(k => k !== f.id); }
  }
  G.forms = G.forms.filter(f => !f.gone);
}

/* ---------------- 시뮬레이션 1시간 ---------------- */
// 대대·중대 규모 시나리오: 화면 글의 '사단·군단'을 시나리오의 말로 바꾼다 (조사도 받침에 맞춘다)
function echTxt(sc, s) {
  if (!sc || !sc.ech || typeof s !== 'string') return s;
  const bat = w => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 !== 0; };
  const sw = (s, from, to) => { const b = bat(to); return s.replace(new RegExp(from + '(으로|을|를|이|가|은|는|과|와|로)?', 'g'), (m, p, ...r) => { const off = r[r.length - 2], pc = off > 0 ? r[r.length - 1][off - 1] : ''; if (/[0-9제]/.test(pc)) return m; return to + (!p ? '' : ({ 을: b ? '을' : '를', 를: b ? '을' : '를', 이: b ? '이' : '가', 가: b ? '이' : '가', 은: b ? '은' : '는', 는: b ? '은' : '는', 과: b ? '과' : '와', 와: b ? '과' : '와', 으로: b ? '으로' : '로', 로: b ? '으로' : '로' })[p]); }); };
  for (const [a, b] of sc.ech) s = sw(s, a, b);
  return s;
}
function logMsg(G, msg, side, kind) {
  msg = echTxt(G.sc, msg);
  G.logN = (G.logN || 0) + 1; G.log.push({ n: G.logN, t: G.t, msg, side: side || 0, kind: kind || 'info' });
  if (G.log.length > 300) G.log.shift();
  G.toasts.push({ msg, side: side || 0, kind: kind || 'info' });
}
function startRetreat(G, u) {
  const M = G.M; u.rtN = (u.rtN || 0) + 1; u.rtT = G.t; if (G.btl) G.btl.onRetreat(G, u);
  u.st = 'retreat'; u.rt = 10; u.ent = 0; u.path = null; u.blockBy = 0;
  // 8방향 후보 중 아군 지역이고 적에게서 먼 곳
  const en = G.units.filter(e => !e.dead && e.side !== u.side && e.st !== 'rail' && hyp(e.x - u.x, e.y - u.y) < 60);
  let best = null, bs = -1e9;
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2;
    for (const dist of [14, 24]) {
      const x = u.x + Math.cos(a) * dist, y = u.y + Math.sin(a) * dist;
      if (x < 0 || y < 0 || x >= M.W || y >= M.H) continue;
      const c = M.cell(x, y); if (!M.pass[c]) continue;
      const ok = G.own[c] === u.side && G.sup[u.side][c] > 0;
      let s = 0; if (G.own[c] === u.side) s += 30; else s -= 40; if (ok) s += 40;
      let md = 99; for (const e of en) md = Math.min(md, hyp(e.x - x, e.y - y));
      s += Math.min(md, 40) * 1.5 + G.sup[u.side][c] * 10;
      if (s > bs) { bs = s; best = [x, y, ok]; }
    }
  }
  u.trapped = !best || !best[2] || u.supLine === 0;
  if (best) u.rpt = [best[0], best[1]]; else u.rpt = [u.x, u.y];
}
function killUnit(G, u, how) {
  u.dead = true; u.deadT = G.t; u.org = 0; G.stats['lost' + u.side]++;
  if (G.war && typeof WAR !== 'undefined') WAR.onKill(G, u, how);
  const f = G.F.get(u.f); if (f) f.kids = f.kids.filter(k => k !== u.id);
  cleanForms(G);
  logMsg(G, `${u.nm} ${how}`, u.side, 'loss');
}

// 함정 이동: 한 시간에 여러 경로점을 지난다 (바다 칸만 이어진 경로라 땅을 건너지 않는다)
function moveShip(G, u, wx) {
  if (u.ord.ty === 'atk' && !u.path && G.t % 3 === 0) { const e = G.U.get(u.ord.tgt); if (e && !e.dead && hyp(e.x - u.x, e.y - u.y) > navRange(G) * 0.75) setPath(G, u, e.x, e.y); }
  if (!u.path || u.pi >= u.path.length) { u.path = null; return; }
  const sc = G.sc; let rem = UT.n.spd * (typeof sc.spd === 'object' ? (sc.spd[u.side] || 1) : (sc.spd || 1)) * (0.5 + 0.5 * u.org / UT.n.org);
  // 공격 명령: 사거리 안에 들면 멈춰서 쏜다
  if (u.ord.ty === 'atk') { const e = G.U.get(u.ord.tgt); if (!e || e.dead) { u.path = null; u.ord = { ty: 'hold' }; return; } if (hyp(e.x - u.x, e.y - u.y) < navRange(G) * 0.75) { u.path = null; return; } }
  const r0 = rem;
  while (rem > 1e-6 && u.path && u.pi < u.path.length) {
    const [tx, ty] = u.path[u.pi]; const dx = tx - u.x, dy = ty - u.y, dd = hyp(dx, dy);
    if (dd <= rem) { u.x = tx; u.y = ty; rem -= dd; u.pi++; } else { u.x += dx / dd * rem; u.y += dy / dd * rem; rem = 0; }
  }
  u.moved = r0 - rem > 0.01;
  if (u.path && u.pi >= u.path.length) { u.path = null; if (u.ord.ty !== 'atk') u.ord = { ty: 'hold', was: u.ord.ty }; }
}
const navRange = G => G.sc.navRange || 18;
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 !== 0 ? a : b; };
// 함포 사격: 함정 스스로 보거나(가까운 해안) 아군 지상 부대가 관측하는 적만 친다. 아군과 맞붙은 적을 먼저 친다
function shipFire(G, u, bySide, eff) {
  const R = navRange(G), sc = G.sc; const foes = bySide[3 - u.side], friends = bySide[u.side];
  const spotted = e => hyp(e.x - u.x, e.y - u.y) < R * 0.55 || friends.some(f => hyp(f.x - e.x, f.y - e.y) < 13);
  let tgt = null;
  if (u.ord.ty === 'atk') { const e = G.U.get(u.ord.tgt); if (e && !e.dead && !isNav(e) && hyp(e.x - u.x, e.y - u.y) < R && spotted(e)) tgt = e; }
  if (!tgt) { let bs = 0; for (const e of foes) { const d = hyp(e.x - u.x, e.y - u.y); if (d >= R || !spotted(e)) continue; const s = (e.combat > 0 ? 2 : 1) * (e.st === 'retreat' ? 1.3 : 1) / (1 + d / R); if (s > bs) { bs = s; tgt = e; } } }
  // 해안의 적이 가까우면 함정도 피해를 입는다
  for (const e of foes) { const d = hyp(e.x - u.x, e.y - u.y); if (d < 7) { u.org = Math.max(0, u.org - 0.7); u.hp -= 0.06; u.combat = 2; } }
  if (!tgt) return;
  const hr = ((sc.start[3] || 0) + G.t) % 24, night = hr < 6 || hr >= 20;
  const d = hyp(tgt.x - u.x, tgt.y - u.y); const tc = G.M.cell(tgt.x, tgt.y), g = G.M.grid[tc];
  let tm = ((sc.tdef && sc.tdef[g & 7]) || TERR[g & 7].def) / (1 + 0.5 * tgt.ent); if ((g & F_FORT) && (G.fortS ? G.fortS[tc] === tgt.side : sc.fortSide === tgt.side)) tm *= G.fortK ? 1 - 0.4 * G.fortK[tc] : 0.6; if (tgt.st === 'retreat') tm *= 1.4;
  const dmg = eff(u) * UT.n.atk * tm * (1 - 0.5 * d / R) * (night ? 0.4 : 1) * (sc.cmb || 1) * (sc.navMul || 1);
  tgt.org = Math.max(0, tgt.org - dmg * K_ORG); tgt.hp -= dmg * K_HP * 0.7; tgt.combat = Math.max(tgt.combat, 2); tgt.ent = Math.max(0, tgt.ent - 0.003);
  if (tgt.org <= UT[tgt.type].org * 0.08 && tgt.st === 'ok') startRetreat(G, tgt);
  u.fireT = G.t; u.fireAt = [tgt.x, tgt.y]; u.fireTgt = tgt.id; u.combat = 2; u.xp = Math.min(1, u.xp + 0.001);
  if (!G._navFire) { G._navFire = {}; } if (!G._navFire[u.side]) { G._navFire[u.side] = 1; logMsg(G, `${u.nm}${josa(u.nm, '이', '가')} 함포 사격을 시작했습니다 (사거리 약 ${(R / ((G.M.raw.unit) || 1)).toFixed(1)}km).`, u.side, 'event'); }
}
const inMap = (M, x, y) => x >= 0 && y >= 0 && x < M.gw * M.cs && y < M.gh * M.cs;
function step(G) {
  if (G.over) return;
  const M = G.M, sc = G.sc; G.t += 1; const t = G.t;
  // 증원
  for (let k = 0; k < (sc.reinf || []).length; k++) {
    const r = sc.reinf[k]; if (G.reinfDone.has(k) || t < r.day * 24) continue; G.reinfDone.add(k);
    const res = spawnArmy(G, r.side, r, false);
    if (res.units.length) { for (const u of res.units) u.sup = supAt(G, u); logMsg(G, r.msg || `증원: ${r.corps.map(c => c.nm).join(', ')} 도착`, r.side, 'reinf'); }
  }
  // 새 편성 사단: 위협받는 축선 뒤쪽 도시에 주기적으로 들어온다
  for (const g of sc.gen || []) {
    const d = t / 24; if (d < g.from || d > g.to || t % (g.every * 24) !== 0) continue;
    const city = pickRear(G, g.side, g.cities, g.minKm || 90); if (!city) continue;
    const n = typeof g.n === 'function' ? g.n(d) : g.n; const nums = [];
    for (let k = 0; k < n; k++) { G.genNo[g.side] = (G.genNo[g.side] || g.start) + 1; nums.push(G.genNo[g.side]); }
    const ty = g.cav && (t / (g.every * 24)) % 4 === 0 ? 'c' : 'i';
    const r = { side: g.side, nm: g.nm, nat: g.nat, corps: [{ nm: `${city.nm} 집결 사단군`, at: M.L(city.x, city.y), divs: ty + nums.join(','), cluster: 1 }] };
    const res = spawnArmy(G, g.side, r, false);
    if (res.units.length) { for (const u of res.units) { u.sup = supAt(G, u); u.q *= g.q || 1; } logMsg(G, `증원: 새 편성 ${res.units.length}개 사단 ${city.nm} 도착`, g.side, 'reinf'); }
  }
  // 이벤트
  for (let k = 0; k < (sc.events || []).length; k++) { const e = sc.events[k]; if (G.evDone.has(k)) continue; if (e.when(G)) { G.evDone.add(k); e.run && e.run(G); if (e.msg) logMsg(G, e.msg, e.side || 0, 'event'); } }
  if (sc.tick) sc.tick(G, t);
  if (t % 6 === 0) computeSupply(G, 1); if (t % 6 === 3) computeSupply(G, 2);
  if (t % 6 === 0) pocketCheck(G);
  const alive = G.units.filter(u => !u.dead);
  const bySide = [null, [], []]; for (const u of alive) if (u.st !== 'rail' && !isNav(u)) bySide[u.side].push(u);
  // 열차
  for (const u of alive) if (u.st === 'rail') {
    u.railT -= 1;
    if (u.railT <= 0) { const c = M.cell(u.railTo[0], u.railTo[1]); if (G.own[c] === u.side) { u.x = u.railTo[0]; u.y = u.railTo[1]; } else { u.x = u.railFrom[0]; u.y = u.railFrom[1]; } u.st = 'ok'; u.ord = { ty: 'hold' }; u.ent = 0; if (u.side === G.player || G.slots) logMsg(G, `${u.nm} 철도 수송 완료`, u.side, 'info'); }
  }
  const wx = sc.weather ? sc.weather(t / 24) : null; G.wx = wx;
  // 이동
  for (const u of alive) {
    if (u.st === 'rail') continue;
    u.moved = false; u.blockBy = 0;
    if (isNav(u)) { moveShip(G, u, wx); continue; }
    let tx, ty, follow = false;
    if (u.st === 'retreat') { tx = u.rpt[0]; ty = u.rpt[1]; }
    else if (u.path && u.pi < u.path.length) { tx = u.path[u.pi][0]; ty = u.path[u.pi][1]; follow = true; if (u.ord.ty === 'atk') { const e = G.U.get(u.ord.tgt); if (!e || e.dead) { u.path = null; u.ord = { ty: 'hold' }; continue; } if (u.pi === u.path.length - 1 || hyp(e.x - u.x, e.y - u.y) < 25) { tx = e.x; ty = e.y; } else if (t % 6 === 0 && hyp(e.x - u.ord.tx, e.y - u.ord.ty2) > 10) { setPath(G, u, e.x, e.y); u.ord.tx = e.x; u.ord.ty2 = e.y; } } }
    else continue;
    const c = M.cell(u.x, u.y); const T = UT[u.type];
    const cost = (T.wheel ? M.costW[c] : M.costF[c]) * ((sc.tmove && !(M.grid[c] & F_ROAD) && sc.tmove[M.grid[c] & 7]) || 1);
    // 연료·탄약이 바닥나면 기계화 부대는 거의 움직이지 못한다
    const supF = u.sup < 0.05 ? (T.wheel ? 0.2 : 0.6) : T.wheel ? 0.35 + 0.65 * u.sup : 0.7 + 0.3 * u.sup;
    let v = T.spd / Math.min(cost, 6) * supF * (u.st === 'retreat' ? 1.15 : 1) * (u.org < UT[u.type].org * 0.2 ? 0.75 : 1) * (u.drK || 1) * (wx ? (wx.mvT && wx.mvT[u.type]) || wx.mv : 1) * (typeof sc.spd === 'object' ? (sc.spd[u.side] || 1) : (sc.spd || 1));
    let dx = tx - u.x, dy = ty - u.y; const dd = hyp(dx, dy);
    if (dd < 0.01) { if (follow) u.pi++; continue; }
    dx /= dd; dy /= dd;
    const ahead = M.cell(u.x + dx * M.cs * 0.8, u.y + dy * M.cs * 0.8);
    if (G.own[ahead] && G.own[ahead] !== u.side && u.st !== 'retreat') { if (u.ord.ty === 'line' && u.ord.ai) { u.path = null; u.ord = { ty: 'hold', tx: u.x, ty2: u.y }; continue; } v *= 0.45; }
    const s = Math.min(v, dd); let nx = u.x + dx * s, ny = u.y + dy * s;
    // 적에 의해 막힘
    let blocker = null, bdist = 1e9;
    const rb = u.st === 'retreat' ? 3 : RBLOCK;
    for (const e of bySide[3 - u.side]) {
      if (e.st === 'retreat' || (e.hid && u.st === 'retreat')) continue;
      const dn = hyp(e.x - nx, e.y - ny); if (dn > rb) continue;
      const d0 = hyp(e.x - u.x, e.y - u.y); if (dn < d0 && d0 < bdist) { bdist = d0; blocker = e; }
    }
    if (blocker) { if (u.st !== 'retreat') u.blockBy = blocker.id; continue; }
    const nc = M.cell(nx, ny); if (!M.pass[nc]) { if (follow) { u.pi++; } continue; }
    if (G.natMask && G.natMask[u.nat] && !G.natMask[u.nat][nc]) { u.path = null; u.ord = { ty: 'hold', tx: u.x, ty2: u.y }; continue; }
    u.x = nx; u.y = ny; u.moved = true;
    if (s >= dd - 1e-6) { if (follow) { u.pi++; if (u.pi >= u.path.length) { u.path = null; if (u.ord.ty !== 'atk') u.ord = { ty: 'hold', was: u.ord.ty }; } } }
  }
  // 전투
  const atkOn = new Map();
  for (const u of alive) {
    u.combat = Math.max(0, u.combat - 1);
    if (!u.blockBy || u.st !== 'ok') continue;
    const e = G.U.get(u.blockBy); if (!e || e.dead || hyp(e.x - u.x, e.y - u.y) > RC) continue;
    if (u.org < UT[u.type].org * 0.15) continue;  // 공세 동력 소진
    if (!atkOn.has(e.id)) atkOn.set(e.id, []); atkOn.get(e.id).push(u);
  }
  const air = sc.air || {};
  const eff = u => Math.pow(Math.max(u.hp, 1) / 100, 0.8) * (0.35 + 0.65 * u.org / UT[u.type].org) * (0.45 + 0.55 * u.sup) * u.q * (typeof air[u.side] === 'function' ? air[u.side](G.t / 24) : (air[u.side] || 1)) * (1 + 0.25 * u.xp) * ((G.willMul && G.willMul[u.nat]) || 1) * (u.cmdK || 1) * (u.sz || 1); // sz: 대의 인원 / 표준 인원 (큰 대가 더 세게 친다)
  for (const [did, As] of atkOn) {
    const d = G.U.get(did); if (d.dead || d.st === 'rail') continue;
    As.sort((a, b) => eff(b) - eff(a));
    const dc = M.cell(d.x, d.y); const g = M.grid[dc]; const tr = g & 7; const TD = UT[d.type];
    let dmgD = 0; const ret = [];
    const ed = eff(d); let wsum = 0;
    As.forEach((a, k) => {
      const w = k < 3 ? 1 : 0.3; wsum += w;
      const TA = UT[a.type];
      let tm = (sc.tdef && sc.tdef[tr]) || TERR[tr].def;
      if (TA.wheel && (tr === T_FOREST || tr === T_URBAN || tr === T_MARSH || tr === T_MOUNT)) tm *= 0.72;
      const mc = M.cell((a.x + d.x) / 2, (a.y + d.y) / 2);
      if (((g | M.grid[mc]) & F_RIVER) && !(M.grid[mc] & F_ROAD)) tm *= 0.7;
      if ((g & F_FORT) && (G.fortS ? G.fortS[dc] === d.side : sc.fortSide === d.side)) tm *= G.fortK ? 1 - 0.58 * G.fortK[dc] : 0.42;
      tm /= (1 + 0.5 * d.ent);
      if (G.btl) tm *= G.btl.mod(G, a, d, As);
      if (d.dmul) tm *= d.dmul;
      if (d.st === 'retreat') tm *= 1.6;
      const av = TA.atk * (1 - TD.hard * (1 - TA.at));
      const am = sc.atkMul && sc.atkMul[a.side]; dmgD += eff(a) * av * tm * w * (typeof am === 'function' ? am(G.t / 24) : (am || 1)) * (1 + (a.planB > 0 && G.t - a.planT <= 4 ? a.planB : 0)); // 공세 계획 준비 보너스
      ret.push(w * TD.def * (d.meleeK || 1) * (1 - TA.hard * (1 - TD.at)) * (G.btl && G.btl.ret ? G.btl.ret(G, a, d) : 1));
    });
    const totRet = ed * (1 + 0.1 * (As.length - 1)) * (1 + 0.25 * d.ent) * (sc.cmb || 1); dmgD *= sc.cmb || 1;
    As.forEach((a, k) => {
      const dm = totRet * ret[k] / wsum;
      a.org -= dm * K_ORG * 1.3 / (a.sz || 1); a.hp -= dm * K_HP / (a.sz || 1); a.combat = 2; a.xp = Math.min(1, a.xp + 0.0015);
      if (a.org < 0) a.org = 0;
    });
    d.org -= dmgD * K_ORG / (d.sz || 1); d.hp -= dmgD * K_HP / (d.sz || 1); d.combat = 2; d.xp = Math.min(1, d.xp + 0.001); d.ent = Math.max(0, d.ent - 0.004 * As.length);
    if (d.org <= UT[d.type].org * 0.08) { d.org = Math.max(d.org, 0); if (d.st === 'ok') { d.hp -= (3 + 3 * As.length * (UT[As[0].type].wheel ? 1.5 : 1)) * (d.supLine === 0 ? 2 : 1); startRetreat(G, d); } }
  }
  // 함포 사격
  for (const u of alive) if (isNav(u) && !u.dead) shipFire(G, u, bySide, eff);
  // 사격대·포대 사격 (회전)
  if (G.btl) for (const u of alive) if (!u.dead && u.fire) G.btl.fire(G, u, bySide, eff);
  // 퇴각·포위
  for (const u of alive) {
    if (u.dead || u.st === 'rail') continue;
    if (u.st === 'retreat') {
      u.rt -= 1;
      // 추격 피해
      let near = 0; for (const e of bySide[3 - u.side]) if (e.st === 'ok' && e.moved && hyp(e.x - u.x, e.y - u.y) < 7) near++;
      if (near) { u.hp -= (u.trapped ? 3.5 : 1.0) * Math.min(near, 3); u.combat = 2; }
      if (u.trapped && near && (u.hp < 55 || u.oos > 48)) { killUnit(G, u, '포위되어 항복'); continue; }
      if (u.rt <= 0) {
        if (hyp(u.rpt[0] - u.x, u.rpt[1] - u.y) < 2 || u.rt < -24) {
          const en = nearestEnemy(G, u, RC);
          if (u.org >= UT[u.type].org * 0.3 && !en) { u.st = 'ok'; u.ord = { ty: 'hold' }; u.trapped = false; }
          else if (en && u.rt < -6) startRetreat(G, u);
        }
      }
    }
    if (u.hp <= 5) { killUnit(G, u, isNav(u) ? '침몰' : '괴멸'); continue; }
  }
  // 점령: 각 셀은 더 가까운 쪽 사단이 장악한다 (반경 RCTL 안에서, 확실히 더 가까울 때만)
  if (t % 2 === 0) {
    const DA = G.infA, DB = G.infB; DA.fill(255); DB.fill(255);
    const CA = G.capA || (G.capA = new Uint8Array(M.N)), CB = G.capB || (G.capB = new Uint8Array(M.N)); CA.fill(0); CB.fill(0);
    const gw = M.gw, cs = M.cs; const CTL = sc.ctlR || RCTL; const R = Math.ceil(CTL / cs);
    for (const u of alive) {
      if (u.dead || u.st === 'rail' || isNav(u) || u.hid) continue;
      const arr = u.side === 1 ? DA : DB; const pen = u.st === 'retreat' ? 10 : 0;
      // 공세 중인 사단만 넓게 장악하고, 방어·대기 중인 사단은 자기 주변만 지킨다
      // 보급이 끊긴 사단은 땅을 넓혀 갈 수 없다 (자기가 선 자리만)
      const adv = u.st === 'ok' && !(u.supLine === 0 && u.oos >= 3) && (u.ord.ty === 'off' || u.ord.ty === 'atk' || u.ord.ty === 'move' || u.blockBy);
      const lim = adv ? CTL : 8; const Rr = Math.ceil(lim / cs);
      const x0 = Math.floor(u.x / cs), y0 = Math.floor(u.y / cs);
      for (let dy = -Rr; dy <= Rr; dy++) for (let dx = -Rr; dx <= Rr; dx++) {
        const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= gw || y >= M.gh) continue;
        const j = y * gw + x; if (M.land[j] !== 1) continue;
        const d = hyp((x + 0.5) * cs - u.x, (y + 0.5) * cs - u.y) + pen; if (d > lim) continue;
        const v = d < 254 ? d | 0 : 254; if (v < arr[j]) arr[j] = v;
        if (adv || d < cs * 0.75) (u.side === 1 ? CA : CB)[j] = 1;
      }
    }
    let changed = 0;
    for (let i = 0; i < M.N; i++) {
      const a = DA[i], b = DB[i]; if (a === 255 && b === 255) continue;
      let s = 0; if (a + 4 < b && CA[i]) s = 1; else if (b + 4 < a && CB[i]) s = 2; else continue;
      if (G.vpCell[i] && (s === 1 ? a : b) > 7) continue;
      if (G.own[i] && G.own[i] !== s) { G.own[i] = s; G.cap[i] = t; changed++; }
    }
    if (changed) G.dirtyOwn++;
  }
  // 회복·참호·보급
  for (const u of alive) {
    if (u.dead || u.st === 'rail') continue;
    // 사단이 지니고 다니는 보급품: 보급선이 끊겨도 며칠은 버틴다
    const cs_ = isNav(u) ? 1 : supAt(G, u); if (u.stock == null) u.stock = cs_;
    if (cs_ >= u.stock) u.stock = Math.min(cs_, u.stock + 0.05); else u.stock = Math.max(cs_, u.stock - (u.combat ? 1 / 48 : 1 / 80));
    u.sup = Math.max(cs_, u.stock); u.supLine = cs_;
    const T = UT[u.type];
    if (cs_ === 0) u.oos++; else u.oos = Math.max(0, u.oos - 6);
    const maxOrg = T.org * (u.oos > 96 ? 0.3 : u.oos > 48 ? 0.55 : 1);
    if (!u.combat && !u.noRec) {
      if (u.st === 'ok') u.org = Math.min(maxOrg, u.org + T.org * (sc.orgRec || 0.028) * (0.25 + 0.75 * u.sup));
      else u.org = Math.min(maxOrg, u.org + T.org * (sc.orgRec ? sc.orgRec * 0.55 : 0.015));
      if (u.sup > 0.5 && u.hp < 100) u.hp = Math.min(100, u.hp + (sc.hpRec != null ? sc.hpRec : 0.09) * u.sup);
    }
    if (u.oos > 48) { u.hp -= u.stock < 0.05 ? 0.35 : 0.12; if (u.org > maxOrg) u.org = maxOrg; }
    if (u.oos > 120 && (u.hp < 60 || u.org < T.org * 0.25) && nearestEnemy(G, u, 25) || u.oos > 240 && nearestEnemy(G, u, 40)) { killUnit(G, u, '포위되어 항복'); continue; }
    if (isNav(u)) u.ent = 0; else if (u.moved) u.ent = Math.max(0, u.ent - 0.2); else if (u.st === 'ok') u.ent = Math.min(sc.entMax || 1, u.ent + (sc.entRate || 1 / 72));
  }
  // 겹침 해소
  if (t % 2 === 0) for (const s of [1, 2]) {
    const ships = alive.filter(u => !u.dead && u.side === s && isNav(u));
    for (let a = 0; a < ships.length; a++) for (let b = a + 1; b < ships.length; b++) {
      const u = ships[a], w = ships[b]; const dx = w.x - u.x, dy = w.y - u.y, d = hyp(dx, dy);
      if (d < 4 && d > 0.001) { const p = (4 - d) * 0.3, ux = dx / d * p, uy = dy / d * p; if (M.sea[M.cell(u.x - ux, u.y - uy)]) { u.x -= ux; u.y -= uy; } if (M.sea[M.cell(w.x + ux, w.y + uy)]) { w.x += ux; w.y += uy; } }
    }
    const L = bySide[s];
    for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
      const u = L[a], w = L[b]; if (u.dead || w.dead) continue; const dx = w.x - u.x, dy = w.y - u.y; const d = hyp(dx, dy);
      if (d < 4.5 && d > 0.001) { const p = (4.5 - d) * 0.25; const ux = dx / d * p, uy = dy / d * p; if (inMap(M, u.x - ux, u.y - uy) && M.pass[M.cell(u.x - ux, u.y - uy)]) { u.x -= ux; u.y -= uy; } if (inMap(M, w.x + ux, w.y + uy) && M.pass[M.cell(w.x + ux, w.y + uy)]) { w.x += ux; w.y += uy; } }
      else if (d <= 0.001 && inMap(M, w.x + 1, w.y)) { w.x += 1; }
    }
  }
  if (G.units.length > 0 && t % 24 === 0) G.units = G.units.filter(u => !u.dead || t - (u.deadT || (u.deadT = t)) < 48);
  updateVP(G);
  if (t % 24 === 0) G.vpLog.push(G.vpHeld[sc.attacker] / G.vpTotal);
  if (typeof WAR !== 'undefined' && t % 3 === 0) WAR.tick(G);
  // AI
  if (typeof AI !== 'undefined') for (const s of G.aiSides) { if ((t + (s === (G.first || 1) ? 0 : 3)) % 6 === 0) { if (G.btl && G.btl.plan) G.btl.plan(G, s, false); else AI.plan(G, s, false); } }
  if (typeof AI !== 'undefined') {
    // 사람이 지휘하는 진영: AI에 맡긴 편제나 비어 있는 자리의 사단만 AI가 움직인다
    if (G.slots) { for (const s of [1, 2]) if (!G.aiSides.includes(s) && (t + (s === 1 ? 0 : 3)) % 6 === 1) AI.plan(G, s, true); }
    else if (G.btl && G.btl.plan) { if (!G.aiSides.includes(G.player) && t % 6 === 1) G.btl.plan(G, G.player, true); } // 회전: AI에 맡긴 대도 적과 같은 회전 AI가 이끈다
    else if (t % 6 === 1) AI.plan(G, G.player, true);
  }
  if (typeof OPS !== 'undefined' && t % 3 === 2) OPS.run(G);
  checkEnd(G);
}
function pocketCheck(G) {
  const M = G.M; const N = M.N; const comp = new Int32Array(N).fill(-1); const nb = new Int32Array(8);
  for (const side of [1, 2]) {
    const srcSet = new Set(G.srcCells[side] || []);
    const unitCells = new Set(); for (const u of G.units) if (!u.dead && u.side === side) unitCells.add(M.cell(u.x, u.y));
    for (let i = 0; i < N; i++) {
      if (G.own[i] !== side || comp[i] >= 0 || !M.pass[i]) continue;
      const q = [i]; comp[i] = i; let hasSrc = false, hasUnit = false;
      for (let h = 0; h < q.length; h++) {
        const c = q[h]; if (srcSet.has(c)) hasSrc = true; if (unitCells.has(c)) hasUnit = true;
        const x = c % M.gw, y = (c / M.gw) | 0;
        const n4 = [x > 0 ? c - 1 : -1, x < M.gw - 1 ? c + 1 : -1, y > 0 ? c - M.gw : -1, y < M.gh - 1 ? c + M.gw : -1];
        for (const j of n4) if (j >= 0 && comp[j] < 0 && G.own[j] === side && M.pass[j]) { comp[j] = i; q.push(j); }
      }
      if (!hasSrc && !hasUnit && q.length < N * 0.15) { for (const c of q) { G.own[c] = 3 - side; G.cap[c] = G.t; } G.dirtyOwn++; }
    }
  }
  // 통행 불가 셀(카타라 등)은 주변 다수를 따른다
}
function updateVP(G) {
  const sc = G.sc, M = G.M; const held = [0, 0, 0]; G.vpCities = [];
  for (const nm in sc.vp) {
    const c = M.CITY[nm]; if (!c) continue; const o = G.own[c.cell] || G.own[nearestPass(M, c.cell, 2)];
    held[o] += sc.vp[nm];
    const prev = G.vpOwner ? G.vpOwner[nm] : o;
    if (prev !== o && G.vpInit) { logMsg(G, `${nm} ${o === sc.attacker ? '함락' : '탈환'} (${sc.sideNm[o]})`, o, 'city'); G.stats['cap' + o]++; }
    (G.vpOwner = G.vpOwner || {})[nm] = o; G.vpCities.push({ nm, vp: sc.vp[nm], o });
  }
  G.vpInit = true;
  G.vpHeld = held;
}
// 유동 기한: 기한이 됐을 때 전선이 아직 움직이거나 큰 전투가 진행 중이면 10일씩 늘린다
function flexExtend(G, frac) {
  const sc = G.sc; const maxExt = Math.max(Math.min(30, sc.days * 2), Math.round(sc.days * 0.6)) * 24; const stepD = clamp(Math.round(sc.days * 0.25), 2, 10);
  if (G.deadline - sc.days * 24 >= maxExt || frac >= sc.win.decisive) return false;
  const L = G.vpLog; const wk = L.length >= 8 ? Math.abs(L[L.length - 1] - L[L.length - 8]) : 1;
  const bat = G.war && G.war.bat.some(b => !b.ended && b.major && b.now > 0);
  const close = Math.abs(frac - sc.win.minor) < 0.1 || Math.abs(frac - sc.win.decisive) < 0.06;
  if (!(wk >= 0.02 || bat || (close && wk >= 0.008))) return false;
  G.deadline += stepD * 24; G.dlExt++;
  logMsg(G, `전황이 아직 결판나지 않아 작전 기한이 ${stepD}일 늘어났습니다 (${G.dlExt}번째 연장)`, 0, 'event');
  return true;
}
function checkEnd(G) {
  const sc = G.sc; const att = sc.attacker; const frac = G.vpHeld[att] / G.vpTotal;
  G.vpFrac = frac;
  const aliveS = s => G.units.some(u => !u.dead && u.side === s) || (sc.reinf || []).some((r, k) => r.side === s && !G.reinfDone.has(k));
  let res = null;
  if (G.warEnd) res = G.warEnd;
  else if (sc.win.sudden && frac >= sc.win.sudden) res = { w: att, lvl: 2, why: sc.win.suddenMsg || '결정적 목표 달성' };
  else if (sc.win.suddenCity && G.vpOwner && G.vpOwner[sc.win.suddenCity] === att && frac >= (sc.win.suddenMin || 0)) res = { w: att, lvl: 2, why: `${sc.win.suddenCity} 함락` };
  else if (!aliveS(1)) res = { w: 2, lvl: 2, why: `${sc.sideNm[1]} 전멸` };
  else if (!aliveS(2)) res = { w: 1, lvl: 2, why: `${sc.sideNm[2]} 전멸` };
  else if (G.dlMode !== 'none' && G.t >= G.deadline && !(G.dlMode === 'flex' && flexExtend(G, frac))) {
    if (frac >= sc.win.decisive) res = { w: att, lvl: 2, why: '작전 기한 종료' };
    else if (frac >= sc.win.minor) res = { w: att, lvl: 1, why: '작전 기한 종료' };
    else res = { w: 3 - att, lvl: frac < sc.win.minor * 0.6 ? 2 : 1, why: '작전 기한 종료' };
  }
  if (res) { G.over = true; G.result = res; res.frac = frac; }
}

const SIM = { newUnit, newForm, checkEnd, updateVP, pocketCheck, isNav, navRange, findPathSea, nearestSea, echTxt, killUnit, startRetreat, spawnArmy, nearestOwn, cmdTransferUnits, cmdDetachUnits, cmdMoveCorps, cmdNewCorps, cmdNewArmy, TERR, UT, RC, prepMap, newGame, step, cmdMove, cmdLine, cmdHold, cmdRail, cmdAttackUnit, cmdCreateCorps, cmdCreateArmy, cmdDissolve, formUnits, findPath, setPath, computeSupply, supAt, nearestEnemy, railStart, railNet, railUsable, hyp, clamp, cleanForms, nearestPass, enemyDir, rnd, logMsg, F_ROAD, F_RAIL, F_RIVER, F_WATER, F_FORT, T_IMPASS, T_URBAN, T_DESERT };
