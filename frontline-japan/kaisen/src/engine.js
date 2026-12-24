/* ===== engine.js ===== */
'use strict';
/* ============================================================
   회전 사령부: 가도망 위의 군세 기동 · 회전 · 공성 · 병량
   한 틱 = 한 시간. 좌표는 지도 세계 단위 (≈ km)
   ============================================================ */
const SCEN = [];
const SIM = (() => {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const hyp = (x, y) => Math.sqrt(x * x + y * y);
  const D2R = Math.PI / 180;
  function b64dec(s) {
    if (typeof atob === 'function') { const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
    return new Uint8Array(Buffer.from(s, 'base64'));
  }
  const decLine = (arr, off) => { const n = (arr.length - off) >> 1; const f = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) f[i] = arr[off + i] / 10; return f; };
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------------- 병종 ---------------- */
  // f: 사격 (원거리), s: 충격 (백병), p: 추격, sg: 성벽 포격
  const ERA = {
    sen: { gun: { nm: '철포', f: 1.0, s: 0.35 }, bow: { nm: '궁', f: 0.55, s: 0.25 }, spear: { nm: '창', f: 0.05, s: 0.85 }, cav: { nm: '기마', f: 0.05, s: 1.25, p: 1 }, can: { nm: '대통', f: 1.6, s: 0, sg: 1.2 } },
    bak: { rifle: { nm: '양식 보병', f: 1.5, s: 0.5 }, old: { nm: '구식 번병', f: 0.55, s: 0.75 }, sword: { nm: '검대', f: 0.2, s: 1.35 }, art: { nm: '포병', f: 2.6, s: 0.1, sg: 1.6 }, cav: { nm: '기병', f: 0.3, s: 1.0, p: 1 } },
    // 냉병기만의 세계 (열도전): 활·창·기마·검사·경보병
    rt: { bow: { nm: '궁', f: 0.6, s: 0.3 }, spear: { nm: '창', f: 0.05, s: 0.85 }, cav: { nm: '기마', f: 0.05, s: 1.25, p: 1 }, sword: { nm: '검사', f: 0.1, s: 1.35 }, kei: { nm: '경보병', f: 0.3, s: 0.95 } },
    mei: { inf: { nm: '보병', f: 1.7, s: 0.5 }, sword: { nm: '발도대', f: 0.9, s: 1.3 }, sat: { nm: '사족', f: 1.15, s: 1.4 }, art: { nm: '포병', f: 2.8, s: 0.1, sg: 2 }, cav: { nm: '기병', f: 0.3, s: 1.0, p: 1 } },
  };
  const MIX = {
    sen: { gun: 0.2, bow: 0.07, spear: 0.58, cav: 0.15 },
    senG: { gun: 0.3, bow: 0.06, spear: 0.5, cav: 0.14 },
    senC: { gun: 0.16, bow: 0.06, spear: 0.55, cav: 0.21, can: 0.02 },
    // 대포 없이 기마가 많은 편제 (1570~90년대의 본대)
    senB: { gun: 0.17, bow: 0.07, spear: 0.55, cav: 0.21 },
    // 철포가 드물던 에이로쿠 무렵, 그 무렵의 가이·에치고, 철포를 모은 오다
    sen0: { gun: 0.07, bow: 0.18, spear: 0.62, cav: 0.13 },
    senK: { gun: 0.06, bow: 0.16, spear: 0.52, cav: 0.26 },
    senO: { gun: 0.34, bow: 0.05, spear: 0.51, cav: 0.1 },
    senS: { gun: 0.24, bow: 0.06, spear: 0.6, cav: 0.08, can: 0.02 },
    rifle: { rifle: 0.82, art: 0.08, cav: 0.03, old: 0.07 },
    mixed: { rifle: 0.4, old: 0.5, art: 0.05, sword: 0.05 },
    old: { old: 0.85, rifle: 0.1, art: 0.05 },
    sword: { sword: 0.6, rifle: 0.4 },
    gov: { inf: 0.9, art: 0.07, cav: 0.03 },
    police: { sword: 0.75, inf: 0.25 },
    sat: { sat: 0.94, art: 0.04, cav: 0.02 },
    kyo: { sat: 0.7, inf: 0.3 },
    rt: { spear: 0.58, bow: 0.22, cav: 0.14, sword: 0.06 },
    rtC: { spear: 0.5, bow: 0.2, cav: 0.24, sword: 0.06 },
    rtB: { spear: 0.45, bow: 0.38, cav: 0.1, sword: 0.07 },
    rtS: { sword: 0.35, spear: 0.35, bow: 0.18, cav: 0.12 },
    rtK: { kei: 0.85, bow: 0.15 },
    rtM: { spear: 0.5, bow: 0.3, kei: 0.15, cav: 0.05 },
  };
  function mkUnits(era, men, mix) {
    if (typeof mix === 'object') { const u = {}; for (const k in mix) u[k] = mix[k]; return u; }
    const m = MIX[mix] || MIX[era === 'sen' ? 'sen' : era === 'rt' ? 'rt' : era === 'bak' ? 'mixed' : 'gov']; const u = {}; let left = men;
    const ks = Object.keys(m); ks.forEach((k, i) => { const n = i === ks.length - 1 ? left : Math.round(men * m[k]); u[k] = n; left -= n; });
    return u;
  }
  const menOf = a => { let n = 0; for (const k in a.units) n += a.units[k]; return n; };

  /* ---------------- 지도 ---------------- */
  function prepMap(raw) {
    const M = { raw, id: raw.id, name: raw.name, W: raw.W, H: raw.H, cs: raw.cs, gw: raw.gw, gh: raw.gh, bbox: raw.bbox, kx: raw.kx, ky: raw.ky };
    M.N = M.gw * M.gh; M.grid = b64dec(raw.grid);
    const pj = raw.proj;
    M.P = (lon, lat) => [(lon - pj.lon0) * pj.kx * Math.cos(lat * D2R) - pj.x0, (pj.lat1 - lat) * raw.ky];
    M.LL = (x, y) => { const lat = pj.lat1 - y / raw.ky; return [pj.lon0 + (x + pj.x0) / (pj.kx * Math.cos(lat * D2R)), lat]; };
    M.cell = (x, y) => clamp(Math.floor(y / M.cs), 0, M.gh - 1) * M.gw + clamp(Math.floor(x / M.cs), 0, M.gw - 1);
    M.terr = (x, y) => { const g = M.grid[M.cell(x, y)]; return { t: g & 7, river: !!(g & 32), water: !!(g & 64) }; };
    M.land_ = raw.land.map(r => decLine(r, 0)); M.lakes_ = raw.lakes.map(r => decLine(r, 0)); M.neutral_ = (raw.neutral || []).map(r => decLine(r, 0));
    M.rivers_ = raw.rivers.map(r => ({ c: r[0], p: decLine(r, 1) }));
    M.roads_ = raw.roads.map(r => ({ c: r[0], p: decLine(r, 1) }));
    M.rails_ = []; M.forts_ = [];
    M.cities = raw.cities.map(c => ({ nm: c[0], kj: (raw.kanji || {})[c[0]] || '', x: c[1], y: c[2], size: c[3] }));
    M.CITY = {}; for (const c of M.cities) M.CITY[c.nm] = c;
    // 가도망
    const gv = raw.graph.v, ge = raw.graph.e, n = gv.length / 3;
    M.nv = n; M.vx = new Float32Array(n); M.vy = new Float32Array(n); M.ve = new Int16Array(n);
    for (let i = 0; i < n; i++) { M.vx[i] = gv[i * 3] / 10; M.vy[i] = gv[i * 3 + 1] / 10; M.ve[i] = gv[i * 3 + 2]; }
    M.edges = []; for (let k = 0; k < ge.length; k += 3) M.edges.push([ge[k], ge[k + 1], ge[k + 2], 3]);
    // 꼭짓점 찾기용 격자 (4 km)
    M.vg = new Map(); const GK = 4;
    for (let i = 0; i < n; i++) { const k = Math.floor(M.vx[i] / GK) * 4096 + Math.floor(M.vy[i] / GK); let a = M.vg.get(k); if (!a) M.vg.set(k, a = []); a.push(i); }
    M.nearV = (x, y, maxD = 30) => {
      let best = -1, bd = maxD; const R = Math.ceil(maxD / GK), cx = Math.floor(x / GK), cy = Math.floor(y / GK);
      for (let r = 0; r <= R; r++) {
        for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const a = M.vg.get((cx + dx) * 4096 + cy + dy); if (!a) continue;
          for (const i of a) { const d = hyp(M.vx[i] - x, M.vy[i] - y); if (d < bd) { bd = d; best = i; } }
        }
        if (best >= 0 && bd < r * GK) break;
      }
      return best;
    };
    return M;
  }
  /* 시나리오가 xr: true 이면 싸움터 둘레의 샛길 (xroads.js) 을 덧붙인 지도를 쓴다. 다른 시나리오의 가도망은 그대로다 */
  const mapKey = sc => sc.map + (sc.xr ? '+' : '');
  function extRaw(raw) {
    const X = typeof XROADS !== 'undefined' && XROADS[raw.id]; if (!X) return raw;
    const pj = raw.proj, gv = raw.graph.v.slice(), ge = raw.graph.e.slice(), P = (lon, lat) => [Math.round(((lon - pj.lon0) * pj.kx * Math.cos(lat * D2R) - pj.x0) * 10), Math.round((pj.lat1 - lat) * raw.ky * 10)];
    const n0 = gv.length / 3, ix = X.n.map(([lo, la, z]) => {
      const [x, y] = P(lo, la); if (z >= 0) { gv.push(x, y, z); return gv.length / 3 - 1; }
      let b = 0, bd = Infinity; for (let i = 0; i < n0; i++) { const d = hyp(gv[i * 3] - x, gv[i * 3 + 1] - y); if (d < bd) { bd = d; b = i; } } return b;
    });
    for (const [a, b, c] of X.e) ge.push(ix[a], ix[b], c);
    return Object.assign({}, raw, { graph: Object.assign({}, raw.graph, { v: gv, e: ge }), roads: raw.roads.concat(X.r.map(r => { const o = [r[0]]; for (let i = 1; i < r.length; i += 2) o.push(...P(r[i], r[i + 1])); return o; })) });
  }
  const mapFor = (raw, sc) => prepMap(sc && sc.xr ? extRaw(raw) : raw);
  // 시나리오 뱃길을 더해 인접 목록(CSR)을 만든다
  function buildAdj(G) {
    const M = G.M, n = M.nv, E = M.edges.slice(), wl = [];
    for (const L of G.sc.sea || []) {
      const [a1, b1] = M.P(L[0], L[1]), [a2, b2] = M.P(L[2], L[3]);
      const va = M.nearV(a1, b1, 40), vb = M.nearV(a2, b2, 40); if (va < 0 || vb < 0) continue;
      E.push([va, vb, 4, L[4] || 3, L[5] || 0]);
    }
    /* 수운망 (water.js): 수송대만 쓴다 (군세는 시나리오 뱃길만 탄다). 한 물길의 포구끼리는 한 배로 바로 간다.
       msk 4: 1편 수송, 8: 2편 수송. sc.water: { c, r } 로 편을 제한한다 (서남전쟁: 바다는 정부 함대의 것) */
    const yr = G.sc.year || 1600, sm = G.sc.water || {};
    ((typeof WATER !== 'undefined' && WATER[M.id]) || []).forEach((C, id) => {
      if (yr < C.y || (C.u && yr >= C.u)) return;
      const v = C.p.map(p => M.nearV(p[1] / 10, p[2] / 10, 1)), ch = { id, k: C.k, nm: C.nm, cap: C.cap, n: C.n, p: C.p, v }, mk = (sm[C.k] || 3) * 4;
      const legs = C.e.map(([i, j, km, f]) => { const pts = []; for (let q = 0; q < f.length; q += 2) pts.push([f[q] / 10, f[q + 1] / 10]); return { i, j, km, pts }; });
      const add = (i, j, L) => { if (v[i] < 0 || v[j] < 0 || v[i] === v[j]) return; const km = L.reduce((t, l) => t + l.km, 0), mid = []; for (let q = i + 1; q < j; q++) if (C.k !== 'l' && v[q] >= 0) mid.push(v[q]); wl.push({ ch, i, j, km, mid, legs: L }); E.push([v[i], v[j], C.k === 'r' ? 5 : 6, mk, 0, km, wl.length - 1]); };
      if (C.k === 'l') for (const l of legs) add(l.i, l.j, [l]);
      else for (let i = 0; i < legs.length; i++) { let km = 0; for (let j = i; j < legs.length; j++) { km += legs[j].km; if (j > i && km > 240) break; add(i, j + 1, legs.slice(i, j + 1)); } }
    });
    const deg = new Int32Array(n + 1); for (const e of E) { deg[e[0] + 1]++; deg[e[1] + 1]++; }
    for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
    const m = deg[n], to = new Int32Array(m), len = new Float32Array(m), cls = new Uint8Array(m), msk = new Uint8Array(m), wait = new Float32Array(m), fill = deg.slice(), rev = new Int32Array(m), wi = new Int32Array(m).fill(-1), up = new Uint8Array(m);
    for (const [a, b, c, mk, w, km, iw] of E) {
      const L = km || hyp(M.vx[a] - M.vx[b], M.vy[a] - M.vy[b]);
      for (const [u, v] of [[a, b], [b, a]]) { const k = fill[u]++; to[k] = v; len[k] = L; cls[k] = c; msk[k] = mk; wait[k] = w || 0; if (iw != null) wi[k] = iw; if (c === 5 && u === a) up[k] = 1; /* 하구 → 상류 */ }
      rev[fill[a] - 1] = fill[b] - 1; rev[fill[b] - 1] = fill[a] - 1;
    }
    // 길의 지형: 0 평지, 1 산길 (350m 넘거나 3% 넘는 비탈), 2 고개 (700m 넘거나 6% 넘는 비탈)
    const ter = new Uint8Array(m);
    for (let u = 0; u < n; u++) for (let k = deg[u]; k < deg[u + 1]; k++) {
      if (cls[k] > 2) continue; const v = to[k], zm = Math.max(M.ve[u], M.ve[v]), gr = Math.abs(M.ve[u] - M.ve[v]) / (len[k] * 1000 + 1e-6);
      ter[k] = zm >= 700 || (zm >= 350 && gr >= 0.06) ? 2 : zm >= 350 || gr >= 0.03 ? 1 : 0;
    }
    G.adj = { st: deg, to, len, cls, msk, wait, ter, rev, wi, up, wl };
  }
  // 길의 종류 (등급 × 지형): sp 기준 행군 속도 배율, dens 길 1km에 늘어서는 병력 (짐바리·소부대 간격 포함),
  // sup 병량 수송 배율 (옛 값, 표시용), cv 수송대(짐말·수레)가 하루에 가는 거리 km, cap 하루에 지나갈 수 있는 병량 (명분)
  const ROADS = {
    m0: { nm: '큰 가도', sp: 1, dens: 2000, sup: 1, cv: 28, cap: 60000 }, m1: { nm: '가도 산길', sp: 0.8, dens: 1500, sup: 0.8, cv: 22, cap: 40000 }, m2: { nm: '가도 고개', sp: 0.62, dens: 1000, sup: 0.6, cv: 15, cap: 22000 },
    s0: { nm: '샛길', sp: 0.85, dens: 1300, sup: 0.7, cv: 22, cap: 24000 }, s1: { nm: '산길', sp: 0.68, dens: 800, sup: 0.5, cv: 15, cap: 11000 }, s2: { nm: '고갯길', sp: 0.5, dens: 500, sup: 0.35, cv: 10, cap: 5000 },
    f: { nm: '나루', sp: 0, dens: 0, sup: 0.6, ferry: 3000, cv: 0, cap: 30000 }, w: { nm: '뱃길', sp: 0, dens: 0, sup: 0.8, ferry: 12000, cv: 90, cap: 150000 },
  };
  function roadOf(G, k) { const A = G.adj, c = A.cls[k]; return c === 4 ? ROADS.w : c === 3 ? ROADS.f : ROADS[(c === 2 ? 'm' : 's') + A.ter[k]]; }
  // 행렬: 병력이 길 위에 늘어선 길이 (km). 꼬리가 따라오는 만큼 하루 행정이 준다 (행렬 35km면 절반, 그 이상은 반에서 멈춤: 갈라져 여러 길로 감)
  const COL_D = 70;
  const colKm = (men, R) => (R.dens ? men / R.dens : 0);
  const colF = (men, R) => (R.dens ? clamp(1 - colKm(men, R) / COL_D, 0.5, 1) : 1);
  // 막힘 없이 (속도 85% 이상) 하루에 지나가는 병력
  const roadFree = R => (R.dens ? Math.round(R.dens * COL_D * 0.15 / 500) * 500 : R.ferry * 12);
  // 한 변을 지나는 데 드는 시간 (기준 행군 속도)
  const BASE_V = 2.4;
  // men: 그 병력이 지날 때 (행렬이 길면 느리다, 나루·뱃길은 건너는 데 오래 걸린다)
  function edgeH(G, k, u, men) {
    const A = G.adj, c = A.cls[k], L = A.len[k], R = roadOf(G, k);
    if (c === 4) return L / 9 + 10 + A.wait[k] + (men || 0) / R.ferry;          // 뱃길: 배를 모으고 바람을 기다린다
    if (c === 3) return L / 4 + 1 + (men || 0) / R.ferry + (wxV(G, u).flood ? 24 : 0);  // 나루: 배로 나눠 건넌다 (큰물이면 하루를 기다린다)
    const up = Math.max(0, G.M.ve[A.to[k]] - G.M.ve[u]);
    return L / (BASE_V * R.sp * colF(men || 0, R) * wxRoad(G, k)) + up / 450;
  }

  /* ---------------- 날씨 ----------------
     비구름·눈구름이 서쪽에서 동쪽으로 흘러가며 지나는 곳마다 비를 뿌린다. 땅은 40km 칸으로 나누어 저마다 날씨와 진창을 따로 갖는다.
     달: 음력. 장마(5월), 태풍(7~8월), 눈(11~1월). 안개는 비 갠 뒤 새벽에 낀다. 날씨의 난수는 전쟁의 난수와 따로 쓴다 */
  const WC = 40, WX_CLEAR = { k: 'clear', kj: '晴', lv: 0, rain: false, snow: false, heavy: false, flood: false, fog: 0, wind: 0, wa: 0, mud: 0, wet: 0, nm: '맑음' };
  function wxPr(m) { return m === 5 ? 0.42 : m === 6 ? 0.3 : m === 7 || m === 8 ? 0.26 : m === 3 || m === 4 ? 0.22 : m === 9 || m === 10 ? 0.19 : 0.18; } // 비나 눈이 내리는 시간의 몫
  function wxInit(G) {
    const M = G.M, nx = Math.ceil(M.W / WC), ny = Math.ceil(M.H / WC), n = nx * ny, vc = new Int32Array(M.nv);
    for (let v = 0; v < M.nv; v++) vc[v] = clamp(Math.floor(M.vy[v] / WC), 0, ny - 1) * nx + clamp(Math.floor(M.vx[v] / WC), 0, nx - 1);
    const F = G.wf = { nx, ny, vc, lv: new Float32Array(n), wet: new Float32Array(n), wd: new Float32Array(n), rc: new Uint8Array(n), sys: [], tmp: 0, wa: 0, w0: 0.2, rng: rng((G.seed * 48611 + 977) >>> 0), at: [], t: -1 };
    const N = wxWant(G); for (let i = 0, k = Math.round(N); i < k; i++) wxSpawn(G, true);
    const pr = wxPr(seasonM(G)); for (let i = 0; i < n; i++) F.wet[i] = pr * (0.4 + F.rng() * 0.8);
    wxHour(G, true);
  }
  function wxWant(G) { const M = G.M, D = (M.W + 500) * (M.H + 400); return -Math.log(1 - wxPr(seasonM(G))) * D / (Math.PI * 115 * 115); }
  function wxSpawn(G, any) {
    const F = G.wf, M = G.M, r = F.rng, m = seasonM(G), ty = m >= 7 && m <= 8 && r() < 0.12; // 태풍
    const life = 30 + r() * 50, q = { x: -250 + r() * (M.W + 500) - 90, y: -200 + r() * (M.H + 400), r: ty ? 210 + r() * 60 : 85 + r() * 95, p: ty ? 1.15 : 0.3 + Math.pow(r(), 1.4) * 0.75, vx: 5 + r() * 9, vy: -4 + r() * 6, life, t0: G.t - (any ? r() * life : 0), ty };
    if (ty) { q.vx = 10 + r() * 6; q.vy = -9 - r() * 5; }
    if (any) { q.x += q.vx * (G.t - q.t0); q.y += q.vy * (G.t - q.t0); }
    F.sys.push(q);
  }
  // 그 자리, 그때의 비 세기 (0~1). 지금 떠 있는 구름이 흘러갈 자리로 앞날도 어림한다
  function wxLv(G, x, y, t) {
    let v = 0; for (const q of G.wf.sys) {
      const e = (t - q.t0) / q.life; if (e <= 0 || e >= 1) continue; const dx = x - q.x - q.vx * (t - G.wf.t), dy = y - q.y - q.vy * (t - G.wf.t), d = hyp(dx, dy * 1.3) / q.r; if (d >= 1) continue;
      v = Math.max(v, q.p * Math.sqrt(Math.sin(Math.PI * e)) * (1 - d * d));
    } return v > 1 ? 1 : v;
  }
  const hash01 = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function wxHour(G, init) {
    const F = G.wf, r = F.rng, m = seasonM(G), n = F.nx * F.ny; if (!init) for (const q of F.sys) { q.x += q.vx; q.y += q.vy; }
    F.t = G.t; F.sys = F.sys.filter(q => G.t - q.t0 < q.life);
    if (!init && r() < wxWant(G) / 55) wxSpawn(G);
    if (init || G.t % 6 === 0) { F.tmp = clamp(F.tmp * 0.9 + (r() - 0.5) * 0.5, -1, 1); F.w0 = clamp(F.w0 * 0.85 + r() * 0.12, 0, 0.75); F.wa += (r() - 0.5) * 0.7; }
    const cold = m >= 11 || m <= 1, sn = cold && F.tmp < 0.25;
    F.lv.fill(0); F.wd.fill(F.w0);
    for (const q of F.sys) {
      const e = (G.t - q.t0) / q.life; if (e <= 0 || e >= 1) continue; const A = q.p * Math.sqrt(Math.sin(Math.PI * e));
      const i0 = Math.max(0, Math.floor((q.x - q.r) / WC)), i1 = Math.min(F.nx - 1, Math.floor((q.x + q.r) / WC)), j0 = Math.max(0, Math.floor((q.y - q.r) / WC)), j1 = Math.min(F.ny - 1, Math.floor((q.y + q.r) / WC));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = hyp((i + 0.5) * WC - q.x, ((j + 0.5) * WC - q.y) * 1.3) / q.r; if (d < 1) { const v = Math.min(1, A * (1 - d * d)), k = j * F.nx + i; if (v > F.lv[k]) F.lv[k] = v; F.wd[k] = Math.max(F.wd[k], Math.min(1, F.w0 + v * (q.ty ? 0.9 : 0.45))); } }
    }
    for (let k = 0; k < n; k++) {
      const v = F.lv[k], on = v >= 0.15;
      F.wet[k] = clamp(F.wet[k] + (on ? (sn ? 0.02 : 0.02 + v * 0.055) : -0.018 - F.wet[k] * 0.006), 0, 3.2);
      F.rc[k] = !on ? (F.wet[k] > 0.7 ? 4 : 0) : sn ? (v >= 0.6 ? 5 : 3) : v >= 0.6 ? 2 : 1;
    }
    const c = hqOf(G, G.player || 1), was = G.wx; G.wx = c ? wxAt(G, c.x, c.y) : WX_CLEAR;
    if (!init && c && was) {
      const say1 = (key, d, msg) => { const K = G.wxM || (G.wxM = {}); if (K[key] != null && G.t - K[key] < 24 * d) return; K[key] = G.t; say(G, msg, { kind: 'event' }); }, at = nearPlace(G, c.x, c.y, 60), nm = at ? at.nm + ' 쪽: ' : '';
      if (G.wx.flood && !was.flood) say1('flood', 6, nm + '큰비가 이어져 강물이 불었습니다 — 나루를 건너기 어렵고, 길이 진창입니다');
      if (G.wx.snow && !was.snow) say1('snow', 20, nm + '눈이 내립니다 — 높은 고개는 거의 막히고, 수송이 더딥니다');
      if (G.wx.heavy && G.wx.wind > 0.8 && !G.wx.snow) say1('storm', 5, nm + '폭풍우가 몰아칩니다 — 배가 뜨지 못하고, 화승과 활시위가 젖습니다');
    }
  }
  // 새벽 안개: 젖은 땅, 바람 없는 아침. 가을과 봄에 짙다
  function fogAt(G, k, day, h, wet, wind, m) {
    if (h < 3 || h > 9) return 0; const p = (wet > 0.35 ? 0.5 : 0.1) * (m >= 8 && m <= 10 ? 1.4 : m === 2 || m === 3 ? 1.1 : 0.7) * (wind > 0.45 ? 0.2 : 1);
    return hash01(k, day, G.seed | 0) < p ? (h >= 9 ? 0.35 : h === 8 ? 0.7 : 1) : 0;
  }
  // 그 자리의 날씨. 고정 날씨(G.wxFix: 모의전)가 있으면 그것
  function wxAt(G, x, y) {
    if (G.wxFix) return G.wxFix; const F = G.wf; if (!F) return G.wx || WX_CLEAR;
    const k = clamp(Math.floor(y / WC), 0, F.ny - 1) * F.nx + clamp(Math.floor(x / WC), 0, F.nx - 1), o = F.at[k]; if (o && o.t === G.t) return o.w;
    const h = hourOf(G), rc = F.rc[k], lv = F.lv[k], wet = F.wet[k], m = seasonM(G), day = G.t - h;
    const fog = rc && rc !== 4 ? 0 : fogAt(G, k, day, h, wet, F.wd[k], m);
    const w = wxMake({ lv: rc && rc !== 4 ? lv : 0, snow: rc === 3 || rc === 5, wet, fog, wind: F.wd[k], wa: F.wa, m });
    F.at[k] = { t: G.t, w }; return w;
  }
  function wxMake({ lv = 0, snow = false, wet = 0, fog = 0, wind = 0.2, wa = 0, m = 0 }) {
    const on = lv >= 0.15, heavy = on && lv >= 0.6, sn = on && snow, rain = on && !snow, flood = rain && wet > (m >= 5 && m <= 8 ? 1.5 : 1.9), mud = clamp((wet - 0.35) / 1.1, 0, 1), cold = m === 11 || m === 12 || m === 1;
    const k = sn ? (heavy ? 'blizzard' : 'snow') : rain ? (heavy ? 'storm' : 'rain') : fog > 0.2 ? 'fog' : wind > 0.6 ? 'wind' : 'clear';
    const nm = { blizzard: '큰눈', snow: '눈', storm: '큰비', rain: '비', fog: '안개', wind: '강풍', clear: cold ? '맑고 추움' : '맑음' }[k] + (flood ? ' · 강물이 붊' : !on && mud > 0.4 ? ' · 진창' : '');
    return { k, kj: { blizzard: '吹雪', snow: '雪', storm: '大雨', rain: '雨', fog: '霧', wind: '風', clear: '晴' }[k], lv: on ? lv : 0, rain, snow: sn, heavy, flood, fog, wind, wa, mud, wet, nm };
  }
  // 모의전에서 고르는 날씨
  const WX_PRE = { clear: {}, rain: { lv: 0.4, wet: 0.9 }, storm: { lv: 0.85, wet: 1.6, wind: 0.75 }, snow: { lv: 0.45, snow: true, wet: 0.4 }, fog: { fog: 1, wet: 0.7, wind: 0.05 }, wind: { wind: 0.85 } };
  const wxPreset = k => Object.assign(wxMake(WX_PRE[k] || {}), { pre: k });
  // 앞날의 날씨: 지금 떠 있는 구름만으로 어림한다 (새로 이는 구름은 알 수 없다)
  function wxCast(G, x, y, dt) {
    if (G.wxFix) { const w = G.wxFix; return w.pre === 'fog' ? wxMake({ fog: clamp(1.15 - dt / 3, 0, 1), wet: 0.7, wind: 0.1 }) : w; }
    const F = G.wf; if (!F) return G.wx || WX_CLEAR; const now = wxAt(G, x, y); if (dt < 1) return now;
    const lv = wxLv(G, x, y, G.t + dt), h = (hourOf(G) + Math.floor(dt)) % 24, m = seasonM(G), cold = m >= 11 || m <= 1;
    let wet = now.wet; for (let i = 1; i <= dt; i++) { const v = wxLv(G, x, y, G.t + i); wet = clamp(wet + (v >= 0.15 ? 0.02 + v * 0.055 : -0.018 - wet * 0.006), 0, 3.2); }
    const k = clamp(Math.floor(y / WC), 0, F.ny - 1) * F.nx + clamp(Math.floor(x / WC), 0, F.nx - 1), wind = clamp(F.w0 + lv * 0.45, 0, 1);
    return wxMake({ lv, snow: cold && F.tmp < 0.25, wet, fog: lv < 0.15 ? fogAt(G, k, G.t + Math.floor(dt) - h, h, wet, wind, m) : 0, wind, wa: F.wa, m });
  }
  // 날씨가 길에 미치는 영향: 비는 길을 진창으로, 눈은 높은 고개를 거의 막는다. 비가 그쳐도 진창은 며칠 간다
  function wxRoad(G, k) {
    const A = G.adj, F = G.wf, rc = G.wxFix ? (G.wxFix.snow ? 3 : G.wxFix.rain ? 1 : 0) : F ? F.rc[F.vc[A.to[k]]] : 0; if (!rc) return 1; const t = A.ter[k];
    if (rc === 3 || rc === 5) { const z = Math.max(G.M.ve[A.to[k]], 0), q = rc === 5 ? 0.75 : 1; return (z >= 900 ? 0.2 : t === 2 ? 0.45 : t === 1 ? 0.6 : 0.75) * q; }
    return rc === 2 ? (t ? 0.6 : 0.7) : rc === 1 ? (t ? 0.76 : 0.84) : t ? 0.87 : 0.92;
  }
  const wxV = (G, v) => wxAt(G, G.M.vx[v], G.M.vy[v]);

  /* ---------------- 길 찾기 (다익스트라) ---------------- */
  class Heap {
    constructor() { this.k = []; this.v = []; }
    push(key, val) { const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val); while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; }
    pop() { const k = this.k, v = this.v, top = v[0], last = k.length - 1, lk = k[last], lv = v[last]; k.pop(); v.pop(); if (last > 0) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= last) break; if (c + 1 < last && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = lk; v[i] = lv; } return top; }
    get size() { return this.k.length; }
  }
  // srcs: [[v, cost0], ...]. opt: side (뱃길 권한), max (시간 상한), stop (목표 꼭짓점), block (Uint8Array, 지나갈 수 없는 꼭짓점), km (시간 대신 거리)
  function dij(G, srcs, opt = {}) {
    const n = G.M.nv, A = G.adj; const dist = opt.dist || new Float64Array(n); dist.fill(Infinity); const prev = new Int32Array(n).fill(-1);
    const h = new Heap(), side = opt.side || 3, max = opt.max || Infinity, km = opt.km, block = opt.block, hz = opt.hz, pk = opt.pk ? new Int32Array(n).fill(-1) : null; let hit = -1;
    const bit = (side === 1 ? 1 : side === 2 ? 2 : 3) * (opt.sup ? 5 : 1); // sup: 수송대 (수운망도 쓴다)
    for (const [v, c] of srcs) if (v >= 0 && c < dist[v]) { dist[v] = c; h.push(c, v); }
    while (h.size) {
      const u = h.pop(); const du = dist[u]; if (du > max) break;
      if (u === opt.stop) break;
      if (opt.until && opt.until(u)) { hit = u; break; }
      for (let k = A.st[u]; k < A.st[u + 1]; k++) {
        if (!(A.msk[k] & bit)) continue; const v = A.to[k];
        if (block && block[v] && v !== opt.stop) continue;
        const w = opt.cost ? opt.cost(k, u) : km ? (A.cls[k] === 4 ? A.len[k] * 0.35 + 25 : A.len[k]) : edgeH(G, k, u, opt.men);
        const pm = opt.pen ? opt.pen.get(k) : 0, nd = du + (pm ? w * (1 + Math.min(1, pm / 40000)) : w) + (hz && hz[v] ? hz[v] * A.len[k] * 6 : 0); /* 분진: 앞선 군세가 많이 쓴 길일수록 피한다 */ if (nd < dist[v]) { dist[v] = nd; prev[v] = u; if (pk) pk[v] = k; h.push(nd, v); }
      }
    }
    return { dist, prev, pk, hit };
  }
  function trace(prev, v) { const p = []; while (v >= 0) { p.push(v); v = prev[v]; } return p.reverse(); }
  // 군세의 현재 자리 (변 위일 수 있다)에서 출발점 목록
  function srcOf(G, a) {
    if (!a.path || !a.path.length || a.prog <= 0) return [[a.v, 0]];
    const nx = a.path[0], k = edgeK(G, a.v, nx); const L = k >= 0 ? G.adj.len[k] : 1;
    const f = clamp(a.prog / L, 0, 1), hh = k >= 0 ? edgeH(G, k, a.v, menOf(a)) : 1;
    return [[a.v, f * hh], [nx, (1 - f) * hh]];
  }
  function edgeK(G, u, v) { const A = G.adj; for (let k = A.st[u]; k < A.st[u + 1]; k++) if (A.to[k] === v && A.cls[k] < 5) return k; return -1; }

  /* ---------------- 새 판 ---------------- */
  // 난이도: AI 판단의 과감함과 주기, 적 전력 배율
  const DIFF = [
    { id: 0, nm: '쉬움', kj: '初陣', tac: false, adapt: false, K: 1.9, period: 4, pw: 0.88, desc: 'AI가 각본대로만 움직이고 기습·추격·출격을 하지 않습니다. 적의 전투력 −12%. 전령 없이 명령이 바로 닿습니다.' },
    { id: 1, nm: '보통', kj: '武者', tac: true, adapt: true, K: 1.45, period: 3, pw: 1, desc: 'AI가 국지 우세를 노려 기습하고, 패주병을 쫓고, 아군의 회전에 가세합니다.' },
    { id: 2, nm: '어려움', kj: '侍大將', tac: true, adapt: true, K: 1.3, period: 2, pw: 1, desc: 'AI가 더 자주 판단하고, 더 작은 우세에도 과감히 칩니다.' },
    { id: 3, nm: '매우 어려움', kj: '天下人', tac: true, adapt: true, K: 1.2, period: 1, pw: 1.12, desc: '어려움에 더해 적의 전투력 +12%.' },
  ];
  function newGame(sc, maps, opt = {}) {
    const M = maps[mapKey(sc)] || (maps[mapKey(sc)] = mapFor(maps[sc.map].raw, sc));
    const G = { sc, M, t: 0, rng: rng(opt.seed || 12345), seed: opt.seed || 12345, armies: [], A: new Map(), places: [], PL: {}, battles: [], done: [], log: [], over: null, nid: 1,
      player: opt.player || 0, sides: {}, flags: {}, era: sc.era, ut: ERA[sc.era], sup: { 1: null, 2: null }, works: [], vis: null, evDone: new Set(), toasts: [] };
    G.dif = DIFF[opt.diff == null ? 1 : opt.diff] || DIFF[1];
    if (G.player && G.dif.pw !== 1) G.pw = { [G.player]: 1, [3 - G.player]: G.dif.pw };
    buildAdj(G);
    for (const s of [1, 2]) G.sides[s] = { will: 100, adj: 0, men0: 0, lost: 0, vp0: 0, kills: 0, won: 0, lostB: 0 };
    for (const p of sc.places) addPlace(G, p);
    for (const a of sc.armies) addArmy(G, a);
    for (const s of [1, 2]) { G.sides[s].men0 = G.armies.filter(a => a.side === s).reduce((t, a) => t + menOf(a), 0); G.sides[s].vp0 = vpOf(G, s); }
    if (sc.init) sc.init(G);
    G.started = true;
    wxInit(G); supply(G); supShare(G);
    return G;
  }
  // [이름, 종류, 진영, 성벽, 승점, 병량(일), {lon,lat,kj,nm}]
  // 참전 가문 (sc.houses): 판도에서 고른 편으로 거점과 군세를 더한다. 0(중립)이면 넣지 않는다
  function withHouses(sc, picks) {
    if (!sc.houses) return sc;
    const o = Object.assign({}, sc, { places: sc.places.slice(), armies: sc.armies.slice(), _hp: {}, _picks: {} });
    for (const h of sc.houses) {
      const s = picks && picks[h.id] != null ? +picks[h.id] : (h.def || 0); o._picks[h.id] = s; if (!s) continue;
      for (const p of h.places || []) { const q = p.slice(); q[2] = s; o.places.push(q); o._hp[q[0]] = s; }
      for (const a of h.armies || []) o.armies.push(Object.assign({}, a, { side: s, house: h.id }));
      if (h.subs) o.subs = Object.assign({}, o.subs || {}, h.subs);
    }
    return o;
  }
  function addPlace(G, d) {
    const M = G.M; const [key, kind, side, walls, vp, food, o = {}] = d;
    const c = M.CITY[key]; let x, y;
    if (o.at) [x, y] = M.P(o.at[0], o.at[1]); else if (c) { x = c.x; y = c.y; } else { console.warn('place?', key); return; }
    const v = M.nearV(x, y, 25);
    // 거점은 가도 위의 꼭짓점에 둔다 (성하 마을은 길가에 있다)
    const off = v >= 0 ? hyp(M.vx[v] - x, M.vy[v] - y) : 99;
    if (off > 6 && typeof process !== 'undefined' && process.env.PLWARN) console.warn('place far from road', key, off.toFixed(1));
    if (v >= 0) { x = M.vx[v]; y = M.vy[v]; }
    const p = { id: G.places.length, key, nm: o.nm || key, kj: o.kj || (c && c.kj) || '', kind, side, side0: side, walls: walls || 0, vp: vp || 0, food: food == null ? (kind === 'castle' ? 60 : 0) : food, food0: 0, x, y, v, sg: null, cap: o.cap || 0, room: o.room || 0, hold: 0, note: o.note || '', big: !!o.big, site: o.site || null, steep: o.steep || 0 };
    p.food0 = p.food || 30; p.food = p.food0;
    G.places.push(p); G.PL[key] = p; if (o.nm) G.PL[o.nm] = p;
    return p;
  }
  function placeAt(G, key) { return G.PL[key] || null; }
  function addArmy(G, d) {
    const M = G.M; let x, y, inPl = -1;
    if (typeof d.at === 'string') { const p = placeAt(G, d.at); if (p) { x = p.x; y = p.y; if (d.inPl) inPl = p.id; } else { const c = M.CITY[d.at]; if (!c) { console.warn('army at?', d.at); return null; } x = c.x; y = c.y; } }
    else [x, y] = M.P(d.at[0], d.at[1]);
    const v = inPl >= 0 ? G.places[inPl].v : M.nearV(x, y, 30);
    const units = mkUnits(G.sc.era, d.men, d.mix || d.units);
    const a = { id: G.nid++, side: d.side, nm: d.nm, ldr: d.ldr || d.nm, sk: d.sk || 3, units, q: d.q || 1, mor: d.mor || 80, fat: 0, food: d.food == null ? 10 : d.food, v, path: null, prog: 0, x: M.vx[v], y: M.vy[v],
      dest: -1, ord: 'hold', st: inPl >= 0 ? 'garrison' : 'idle', fm: false, ent: d.ent || 0, inPl, passive: !!d.passive, truce: d.truce || 0, waver: d.waver || null, lock: d.lock || null, fixed: !!d.fixed,
      kamon: d.kamon || '', col: d.col || '', men0: 0, bat: -1, dis: 0, routT: 0, tgt: -1, siege: -1, aiT: null, note: d.note || '', tag: d.tag || '', gar: !!d.gar, mon: d.mon || d.ldr ? [...(d.mon || d.ldr || d.nm)][0] : '', hq: !!d.hq, dead: false, killed: 0, fled: 0 };
    if (inPl >= 0) { a.x = G.places[inPl].x; a.y = G.places[inPl].y; }
    a.men0 = menOf(a);
    // 장수 목록: 맨 앞이 지휘관. 시나리오 태그(사건·승패에 쓰는)는 장수를 따라다닌다
    a.gens = [{ ldr: a.ldr, sk: a.sk, mon: a.mon, nm: a.nm, hq: a.hq, tag: a.tag }];
    for (const [ldr, sk, mon] of (d.sub || (G.sc.subs && d.tag && G.sc.subs[d.tag]) || [])) a.gens.push({ ldr, sk, mon: mon || [...ldr][0], nm: ldr.split(' ')[0] + ' 군', hq: false, tag: '' });
    GEN.autoRoles(a, G.sc.era);
    G.armies.push(a); G.A.set(a.id, a);
    if (G.started) G.sides[a.side].men0 += a.men0;
    return a;
  }
  const alive = G => G.armies.filter(a => !a.dead);
  const locked = (G, a) => !!a.lock && (a.lock.until == null || G.t < a.lock.until) && !(a.lock.cond && a.lock.cond(G));
  const canCmd = (G, a, side) => !!a && !a.dead && a.side === side && !a.passive && !a.waver && !a.fixed;

  /* ---------------- 시간 ---------------- */
  const hourOf = G => (G.sc.start[3] + G.t) % 24;
  const dayOf = G => Math.floor((G.sc.start[3] + G.t) / 24);
  function dateOf(sc, t) { const d = new Date(Date.UTC(sc.start[0], sc.start[1] - 1, sc.start[2], sc.start[3])); d.setUTCHours(d.getUTCHours() + t); return d; }
  const daylight = h => h >= 6 && h < 18;

  /* ---------------- 기록 ---------------- */
  // 달력: 그레고리력 날짜와 (시나리오가 주면) 그 시절의 음력·연호
  // sc.lunar: [[양력 연, 월, 일, 음력 월, 윤달?], ...] 음력 각 달 초하루의 양력 날짜
  // sc.nengo: [[양력 연, 월, 일, '연호 n년'], ...] 그날부터 쓰는 연호
  const dayKey = d => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  function lunarOf(sc, t) {
    if (!sc.lunar) return null; const k = dayKey(dateOf(sc, t)); let best = null;
    for (const a of sc.lunar) { const s = Date.UTC(a[0], a[1] - 1, a[2]); if (s <= k && (!best || s >= best[1])) best = [a, s]; }
    return best ? { m: best[0][3], leap: !!best[0][4], d: Math.round((k - best[1]) / 864e5) + 1 } : null;
  }
  function eraOf(sc, t) { if (!sc.nengo) return ''; const k = dayKey(dateOf(sc, t)); let e = ''; for (const a of sc.nengo) if (Date.UTC(a[0], a[1] - 1, a[2]) <= k) e = a[3]; return e; }
  // sc.cal === 'lunar': 양력이 없는 세계. 음력 날짜만 쓴다
  const lunarTxt = (sc, t) => { const L = lunarOf(sc, t); return L ? `${sc.cal === 'lunar' ? '' : '음력 '}${L.leap ? '윤' : ''}${L.m}월 ${L.d}일` : ''; };
  function dayTxt(sc, t) { const d = dateOf(sc, t), L = lunarTxt(sc, t); if (sc.cal === 'lunar' && L) return L; return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일${L ? ` (${L})` : ''}`; }
  function say(G, msg, o = {}) { if (typeof msg === 'string' && msg.includes('{D}')) msg = msg.split('{D}').join(dayTxt(G.sc, G.t)); const e = { t: G.t, msg, side: o.side || 0, kind: o.kind || 'info', x: o.x, y: o.y, big: !!o.big }; G.log.push(e); G.toasts.push(e); if (G.log.length > 400) G.log.shift(); }

  const jo = (w, a, b) => { const t = String(w), c = t.charCodeAt(t.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b; };
  /* ---------------- 진지 ---------------- */
  // 진지: 0.3 목책 · 0.6 토루·해자 · 0.9 진성(陣城). 그냥 머물면 목책까지만, 「진지 구축」 명이면 진성까지 쌓는다
  const ENT = [{ at: 0, nm: '야영', kj: '營' }, { at: 0.3, nm: '목책', kj: '柵' }, { at: 0.6, nm: '토루·해자', kj: '壘' }, { at: 0.9, nm: '진성', kj: '城' }];
  const entStage = e => (e >= 0.9 ? 3 : e >= 0.6 ? 2 : e >= 0.3 ? 1 : 0);
  const ENT_PASSIVE = 0.35;
  function entRate(a, G) { const base = a.ord === 'entrench' ? 0.05 : 0.025; let r = base * (HAS(a, '築') ? 1.6 : 1) * (menOf(a) < 1500 ? 0.7 : 1); if (G && !daylight(hourOf(G))) r *= 0.5; return r; }
  // 진지 효과 (전역 회전): 방어, 기마 돌격 약화, 사격 엄호
  function entFx(e) { return { def: 0.5 * e, cav: 0.3 * e, fire: 0.1 * e, mor: e > 0.5 ? 0.2 : 0 }; }
  function workAt(G, x, y, r = 2.5) { let b = null, bd = r; for (const w of G.works) { const d = hyp(w.x - x, w.y - y); if (d < bd) { bd = d; b = w; } } return b; }
  // 진지를 떠나면 쌓은 것은 그 자리에 남는다 (누구든 다시 들어가 쓸 수 있다)
  function dropEnt(G, a) {
    if (a.ent >= 0.3 && a.inPl < 0 && G.works) {
      const w = workAt(G, a.x, a.y);
      if (w) { w.lvl = Math.max(w.lvl, a.ent); w.side = a.side; }
      else G.works.push({ id: G.nid++, x: a.x, y: a.y, v: a.v, lvl: a.ent, side: a.side, t: G.t });
    }
    a.ent = 0;
  }
  function entHour(G) {
    for (const a of G.armies) {
      if (a.dead || a.inPl >= 0) continue;
      const still = a.st === 'idle' && a.bat < 0 && !a.path;
      if (!still) continue;
      const w = workAt(G, a.x, a.y);
      if (w) { if (w.side !== a.side) { if (a.side === G.player || w.side === G.player) say(G, `${a.ldr}의 군세가 버려진 ${ENT[entStage(w.lvl)].nm} 진지에 들어갑니다`, { side: a.side, x: w.x, y: w.y }); w.side = a.side; } if (a.ent < w.lvl) a.ent = Math.min(w.lvl, Math.max(a.ent, Math.min(w.lvl, 0.3)) + 0.1); } // 남은 진지에 들면 몇 시간이면 고쳐 쓴다
      const cap = a.ord === 'entrench' ? 1 : Math.max(ENT_PASSIVE, w ? w.lvl : 0);
      if (a.ent < cap) { const s0 = entStage(a.ent); a.ent = Math.min(cap, a.ent + entRate(a, G)); const s1 = entStage(a.ent); if (s1 > s0 && s1 >= 2 && a.side === G.player) say(G, `${a.ldr}: ${ENT[s1].nm}${s1 === 3 ? '을' : '를'} 다 쌓았습니다`, { side: a.side, x: a.x, y: a.y }); }
      if (w) w.lvl = Math.max(w.lvl, a.ent);
    }
  }
  function worksDaily(G) {
    G.works = G.works.filter(w => {
      const held = G.armies.some(a => !a.dead && a.inPl < 0 && hyp(a.x - w.x, a.y - w.y) < 2.5);
      if (!held) w.lvl -= 0.05; // 비워 두면 비바람에 허물어진다 (토루는 보름쯤 간다)
      return w.lvl >= 0.25;
    });
  }

  /* ---------------- 명령 ---------------- */
  // 목표 꼭짓점까지의 길을 낸다
  const gripOf = (G, s) => { const R = G.supR && G.supR[s]; return R ? R.blk.hz : null; };
  function order(G, a, dest, o = {}) {
    if (a.dead || (a.st === 'rout' && !o.force)) return false;
    if (a.bat >= 0 && !o.force) return false;
    if (a.inPl >= 0) leavePlace(G, a);
    if (dest == null || dest < 0) { a.path = null; a.prog = 0; a.ord = 'hold'; a.dest = -1; a.tgt = -1; a.st = 'idle'; return true; }
    const srcs = srcOf(G, a); const r = dij(G, srcs, { side: a.side, stop: dest, block: o.block, men: menOf(a), pen: o.pen, hz: gripOf(G, a.side) });
    if (!isFinite(r.dist[dest])) return false;
    let p = trace(r.prev, dest);
    // 출발점 정리: 지금 변의 앞쪽 끝에서 출발하는 길이면 진행도를 유지, 뒤쪽 끝이면 방향을 뒤집는다
    if (srcs.length === 2) {
      const [s0, s1] = [srcs[0][0], srcs[1][0]];
      if (p[0] === s1) { a.path = p; /* 다음 점 s1 은 그대로 */ }
      else { const k = edgeK(G, s0, s1), L = k >= 0 ? G.adj.len[k] : 0; a.v = s1; a.prog = Math.max(0, L - a.prog); a.path = p; }
    } else { a.path = p.slice(1); a.prog = 0; }
    if (!a.path.length) { a.path = null; a.prog = 0; }
    // 분진: 앞선 군세가 고른 길은 다음 군세가 되도록 피한다 (마지막 1/5은 함께 쓴다)
    if (o.pen && a.path) { let u = a.v; const n = Math.ceil(a.path.length * 0.8); for (let i = 0; i < n; i++) { const w = a.path[i], k = edgeK(G, u, w), k2 = edgeK(G, w, u); const mm = menOf(a); if (k >= 0) o.pen.set(k, (o.pen.get(k) || 0) + mm); if (k2 >= 0) o.pen.set(k2, (o.pen.get(k2) || 0) + mm); u = w; } }
    a.dest = dest; a.tsuke = false; a.ord = o.ord || 'move'; a.tgt = o.tgt == null ? -1 : o.tgt; if (a.st !== 'rout') a.st = a.path ? 'march' : 'idle'; if (a.path) dropEnt(G, a); a.siege = -1;
    if (o.tgtA == null) a.tgtA = 0;
    if (o.fm != null) a.fm = o.fm;
    if (!a.path) arrive(G, a);
    return true;
  }
  // 적 군세를 쫓아 친다 (휴전 중인 상대라도)
  function attackArmy(G, a, b) { if (!b || b.dead) return false; const ok = order(G, a, b.v, { ord: 'attack', tgtA: b.id }); if (ok) a.tgtA = b.id; return ok; }
  function stop(G, a) { if (a.dead) return; a.path = null; a.prog = 0; a.dest = -1; a.ord = 'hold'; a.tgt = -1; if (a.st === 'march') a.st = 'idle'; }
  /* 성에 들 수 있는 병력: 성벽의 단(성의 크기)과 큰 성인지에 따른다. 다 차면 남은 군세는 성 밖에 진을 친다 */
  const ROOM = [1000, 2200, 4500, 8000, 14000, 26000];
  function roomOf(p) {
    if (p.kind !== 'castle' && p.kind !== 'fort') return Infinity; if (p.room) return p.room;
    if (p.kind === 'fort') return 1500; const w = clamp(p.walls || 0, 0, 5), i = Math.floor(w), b = ROOM[i] + ((ROOM[i + 1] || ROOM[i]) - ROOM[i]) * (w - i);
    return Math.round(Math.max(b, (p.cap || 0) * 1.6) * (p.big ? 1.3 : 1) / 100) * 100;
  }
  const menIn = (G, p) => G.armies.reduce((t, a) => t + (!a.dead && a.inPl === p.id ? menOf(a) : 0), 0);
  const roomLeft = (G, p, a) => roomOf(p) - menIn(G, p) + (a && a.inPl === p.id ? menOf(a) : 0);
  const fits = (G, a, p) => menOf(a) <= roomLeft(G, p, a) + 200;
  // 군세가 성보다 크면 들 수 있는 만큼만 들고, 나머지는 부장이 이끌고 성 밖에 남는다
  function enterPart(G, a, p) {
    if (enterPlace(G, a, p)) return { ok: true, out: null };
    if (p.side !== a.side || hyp(a.x - p.x, a.y - p.y) > 3.5 || a.bat >= 0 || a.st === 'rout') return { ok: false, out: null };
    const m = menOf(a), left = roomLeft(G, p, a); if (left < 300 || m - left < 1) return { ok: false, full: true, left: Math.max(0, left), out: null };
    const k = 1 - left / m, u = {}; for (const t in a.units) u[t] = Math.ceil(a.units[t] * k);
    const gA = a.gens.slice(); let i = gA.findIndex((g, j) => j > 0 && !g.role && !g.hq && !g.tag); if (i < 0) for (let j = gA.length - 1; j > 0 && i < 0; j--) if (!gA[j].hq && !gA[j].tag) i = j; // 직책 없는 부장이 없으면 직책을 맡은 부장이라도
    const gB = i > 0 ? gA.splice(i, 1) : []; for (const g of gB) g.role = '';
    const r = reorg(G, a, null, u, gA, gB); if (!r || !r.b) return { ok: false, full: true, left, out: null };
    const b = r.b; if (!b.gens.length || !b.gens[0].tag) b.tag = ''; b.inPl = -1; b.st = 'idle'; b.siege = -1; b.goal = null; b.tac = null; b.rel = null; b.mask = null; a._undo = null;
    return { ok: enterPlace(G, a, p), out: b, left };
  }
  // 입성 명령이 닿았을 때. 플레이어의 군세는 들 수 있는 만큼 들고, AI는 적이 가까울 때만 나누어 든다 (아니면 통째로 성 밖에 머문다)
  function enterFit(G, a, p) {
    if (enterPlace(G, a, p)) return true;
    if (p.side !== a.side || hyp(a.x - p.x, a.y - p.y) > 3.5) return false;
    const cmd = G.player === a.side && !a.passive && !a.waver && !a.fixed;
    if (!cmd && nearestEnemyD(G, a.side, p.x, p.y) > 20) return false;
    const r = enterPart(G, a, p);
    if (cmd && G.t !== a._rmT) { a._rmT = G.t; say(G, r.ok ? `${p.nm}: ${a.ldr}의 군세 ${rnd100(menOf(a))}명이 들고 성이 찼습니다 (한계 ${roomOf(p).toLocaleString()}명). 나머지 ${rnd100(menOf(r.out))}명은 ${r.out.ldr}${jo(r.out.ldr, '이', '가')} 이끌고 성 밖에 머뭅니다` : `${p.nm}: 성이 가득 차 ${a.ldr}의 군세가 들 수 없습니다 (한계 ${roomOf(p).toLocaleString()}명). 성 밖에 머뭅니다`, { kind: 'info', side: a.side, x: p.x, y: p.y }); }
    return r.ok;
  }
  const rnd100 = m => (Math.round(m / 100) * 100 || 100).toLocaleString();
  function enterPlace(G, a, p) {
    if (p.side !== a.side) return false; if (hyp(a.x - p.x, a.y - p.y) > 3.5) return false;
    if (a.inPl !== p.id && !fits(G, a, p)) return false;
    a.inPl = p.id; a.st = 'garrison'; a.path = null; a.prog = 0; a.v = p.v; a.x = p.x; a.y = p.y; a.ord = 'hold'; a.siege = -1; a.outOf = -1; return true;
  }
  function leavePlace(G, a) { if (a.inPl < 0) return; const p = G.places[a.inPl]; if (p && p.sg) { a.outOf = p.id; a.outT = G.t; a.slipT = 0; } a.inPl = -1; a.st = 'idle'; a.raid = false; }
  // 지휘관을 바꾼다 (장수 목록의 i 번째를 맨 앞으로)
  // 군세의 장수 능력치 (지휘관 + 휘하 장수의 특기). 지휘관이 바뀌면 다시 셈한다
  const AB = a => a._ab || (a._ab = GEN.army(a));
  const HAS = (a, k) => AB(a).tr.includes(k);
  function applyCmd(a) {
    a._ab = null;
    if (!a.gens || !a.gens.length) return; const g = a.gens[0];
    a.ldr = g.ldr; a.sk = g.sk; a.mon = g.mon; a.nm = g.nm; a.hq = a.gens.some(x => x.hq);
    const t = a.gens.find(x => x.tag); a.tag = t ? t.tag : '';
  }
  function setCommander(G, a, i) { if (!a.gens || i <= 0 || i >= a.gens.length) return false; const [g] = a.gens.splice(i, 1); a.gens.unshift(g); fixRoles(G, a); applyCmd(a); return true; }
  // 직책 정리: 지휘관은 직책이 없고, 한 직책은 한 사람만. 플레이어가 아닌 쪽은 빈 직책을 스스로 채운다
  function fixRoles(G, a) {
    const gs = a.gens || []; if (!gs.length) return; const seen = new Set();
    gs[0].role = '';
    for (const g of gs.slice(1)) { if (!g.role) continue; if (seen.has(g.role) || !GEN.ROLE[g.role]) g.role = ''; else seen.add(g.role); }
    if (a.side !== G.player) GEN.autoRoles(a, G.sc.era);
    a._ab = null;
  }
  // 부장 i 에게 직책을 맡긴다 (''이면 직책을 거둔다). 같은 직책을 맡던 부장은 물러난다
  function setRole(G, a, i, role) {
    const gs = a.gens || []; if (i <= 0 || i >= gs.length || (role && !GEN.ROLE[role]) || gs[i].gen && role) return false;
    if (role) for (const g of gs) if (g.role === role) g.role = '';
    gs[i].role = role || ''; a._ab = null; return true;
  }
  /* ---------------- 장수 파견 ---------------- */
  // 장수는 호위 몇 기와 말을 달려 다른 군세로 간다 (밤에도 쉬엄쉬엄, 하루 약 60km). 가는 동안은 어느 군세에도 없다
  const GEN_KMH = 2.5;
  function genETA(G, from, b) { const d = hyp(from.x - b.x, from.y - b.y); return d < 2.5 ? 0 : Math.max(1, Math.ceil(d * 1.3 / GEN_KMH)); }
  function canSendGen(G, a, i, b) {
    const g = a.gens && a.gens[i]; if (!g) return '장수가 없습니다';
    if (g.gen) return '휘하 부장은 자기 군세를 떠나지 않습니다';
    if (g.hq) return '총대장은 본진을 떠나지 않습니다';
    if (g.tag) return '이 장수는 자기 가신단을 떠나지 않습니다';
    if (a.gens.length < 2) return '군세에 남을 장수가 없습니다';
    if (a.bat >= 0) return '회전 중에는 장수를 보낼 수 없습니다';
    if (b && (b.dead || b.side !== a.side || b === a)) return '보낼 곳이 아닙니다';
    return '';
  }
  function sendGen(G, a, i, b) {
    if (canSendGen(G, a, i, b)) return false;
    const [g] = a.gens.splice(i, 1); g.role = '';
    if (i === 0) fixRoles(G, a); applyCmd(a);
    const h = genETA(G, a, b);
    if (h === 0 && b.bat < 0) { arriveGen(G, g, b); return true; }
    (G.genT = G.genT || []).push({ g, side: a.side, to: b.id, x0: a.x, y0: a.y, t0: G.t, at: G.t + Math.max(1, h), from: a.nm });
    return true;
  }
  function arriveGen(G, g, b) { g.role = ''; b.gens.push(g); fixRoles(G, b); applyCmd(b); }
  function genTravel(G) {
    if (!G.genT || !G.genT.length) return;
    G.genT = G.genT.filter(T => {
      let b = G.A.get(T.to);
      // 가던 군세가 없어졌으면 합쳐진 군세로, 그것도 없으면 가장 가까운 아군 군세로 간다
      for (let n = 0; b && b.dead && b.merged && n < 6; n++) b = G.A.get(b.merged);
      if (!b || b.dead) {
        let best = null, bd = 1e9; const d0 = G.A.get(T.to), px = d0 ? (T.x0 + d0.x) / 2 : T.x0, py = d0 ? (T.y0 + d0.y) / 2 : T.y0;
        for (const c of G.armies) if (!c.dead && c.side === T.side) { const d = hyp(c.x - px, c.y - py); if (d < bd) { bd = d; best = c; } }
        if (!best) return false;
        T.to = best.id; T.at = Math.max(T.at, G.t + genETA(G, { x: px, y: py }, best)); say(G, `${T.g.ldr}: 가던 군세가 없어져 ${best.nm}(으)로 향합니다`, { side: T.side });
        return true;
      }
      if (G.t < T.at || b.bat >= 0) return true;
      arriveGen(G, T.g, b);
      if (T.side === G.player) say(G, `${T.g.ldr}이(가) ${b.nm}에 닿았습니다`, { side: T.side, x: b.x, y: b.y });
      return false;
    });
  }
  const genericGen = (o, n) => ({ ldr: o.ldr + ' 휘하 부장', sk: Math.max(1, Math.min(3, o.sk - 1)), mon: o.mon, nm: o.nm.replace(/ 별동대.*$/, '') + ' 별동대' + (n > 1 ? ' ' + n : ''), hq: false, tag: '', gen: true });
  // 재편성: a 와 b(없으면 새 군세) 사이에 병력과 장수를 나눈다.
  // uB: b 쪽이 가질 병종별 수, gA·gB: 각 쪽 장수 목록 (맨 앞이 지휘관)
  function reorg(G, a, b, uB, gA, gB) {
    if (a.dead || a.bat >= 0 || a.st === 'rout' || (b && (b.dead || b.bat >= 0 || b.st === 'rout' || b.side !== a.side))) return null;
    if (b && (b.inPl !== a.inPl || hyp(a.x - b.x, a.y - b.y) > 2.5)) return null;
    const keys = new Set([...Object.keys(a.units), ...Object.keys(b ? b.units : {})]);
    const tot = {}, nA = {}, nB = {}; let mA = 0, mB = 0;
    for (const k of keys) { tot[k] = (a.units[k] || 0) + (b ? b.units[k] || 0 : 0); nB[k] = clamp(Math.round(uB[k] || 0), 0, Math.round(tot[k])); nA[k] = Math.max(0, tot[k] - nB[k]); mA += nA[k]; mB += nB[k]; }
    const oldA = menOf(a), oldB = b ? menOf(b) : 0;
    if (!b && mB < 1) return null;
    // 새 군세
    let nb = b;
    if (!nb) {
      nb = Object.assign({}, a, { id: G.nid++, units: {}, _undo: null, path: null, prog: 0, dest: -1, ord: 'hold', st: a.inPl >= 0 ? 'garrison' : 'idle', aiT: null, tgtA: 0, tgt: -1, siege: a.siege, lock: null, passive: false, waver: null, fixed: false, gar: false, men0: 0, gens: [], killed: 0, fled: 0, merged: 0, resting: false, aiHold: false, strag: 0, lossD: null, raid: false, watch: false });
      G.armies.push(nb); G.A.set(nb.id, nb);
    }
    // 머무른 병력과 넘어온 병력으로 능력치를 섞는다
    const F = ['q', 'mor', 'food', 'fat', 'ent'], snap = x => { const o = { men0: x.men0 }; for (const f of F) o[f] = x[f]; return o; };
    const sA = snap(a), sB = b ? snap(b) : sA;
    const mix = (x, xs, xOld, xUnits, os, oOld, newU) => {
      let kept = 0, inn = 0; for (const k of keys) { const o = xUnits[k] || 0; kept += Math.min(o, newU[k]); inn += Math.max(0, newU[k] - o); }
      const t = kept + inn; if (t <= 0) return;
      for (const f of F) x[f] = (xs[f] * kept + os[f] * inn) / t;
      x.men0 = kept * (xOld ? xs.men0 / xOld : 1) + inn * (oOld ? os.men0 / oOld : 1);
    };
    if (b) mix(b, sB, oldB, b.units, sA, oldA, nB); else nb.men0 = mB * (oldA ? sA.men0 / oldA : 1);
    mix(a, sA, oldA, a.units, sB, oldB, nA);
    a.units = nA; nb.units = nB;
    a.gens = gA.slice(); nb.gens = gB.slice();
    // 병력이 없는 쪽은 사라지고 장수는 남은 쪽으로
    for (const [x, y, m] of [[a, nb, mA], [nb, a, mB]]) if (m < 1) { y.gens = y.gens.concat(x.gens.filter(g => !g.gen)); x.gens = []; x.units = {}; x.dead = true; x.merged = y.id; }
    for (const [x, y] of [[a, nb], [nb, a]]) if (!x.dead && !x.gens.length) x.gens = [genericGen(y.gens[0] || { ldr: y.ldr, sk: y.sk, mon: y.mon, nm: y.nm }, G.armies.filter(z => !z.dead && z.side === x.side && /별동대/.test(z.nm)).length)];
    for (const x of [a, nb]) if (!x.dead) fixRoles(G, x);
    applyCmd(a); applyCmd(nb);
    return { a, b: nb };
  }
  // 반으로 나누기 (빠른 분할): 부장이 있으면 둘째 장수가 이끈다
  function split(G, a) {
    const m = menOf(a); if (m < 1200 || a.bat >= 0) return null;
    const uB = {}; for (const k in a.units) uB[k] = Math.floor(a.units[k] / 2);
    const gA = a.gens.slice(), gB = gA.length > 1 ? [gA.splice(1, 1)[0]] : [];
    const r = reorg(G, a, null, uB, gA, gB); return r ? r.b : null;
  }
  function merge(G, a, b) {
    if (a.side !== b.side || a.dead || b.dead || a.bat >= 0 || b.bat >= 0) return false;
    if (hyp(a.x - b.x, a.y - b.y) > 2.5) return false;
    const ma = menOf(a), mb = menOf(b);
    for (const k in b.units) a.units[k] = (a.units[k] || 0) + b.units[k];
    a.q = (a.q * ma + b.q * mb) / (ma + mb); a.mor = (a.mor * ma + b.mor * mb) / (ma + mb); a.food = (a.food * ma + b.food * mb) / (ma + mb); a.fat = Math.max(a.fat, b.fat);
    // 더 나은 장수가 지휘를 맡는다 (본진 장수가 우선)
    const ga = a.gens[0], gb = b.gens[0];
    a.gens = a.gens.concat(b.gens.filter(g => !g.gen || !a.gens.length));
    if (gb && !gb.gen && (gb.hq && !ga.hq || (!ga.hq && gb.sk > ga.sk) || ga.gen)) setCommander(G, a, a.gens.indexOf(gb)); else { fixRoles(G, a); applyCmd(a); }
    a._ab = null; a.men0 += b.men0; a.strag = (a.strag || 0) + (b.strag || 0); a.routN = Math.max(a.routN || 0, b.routN || 0); b.dead = true; b.units = {}; b.gens = []; b.merged = a.id; return true;
  }

  /* ---------------- 이동 ---------------- */
  function speedOf(G, a) {
    // 병력에 따른 느려짐은 길 위의 행렬 길이로 따진다 (edgeSpeed). 여기서는 아주 작은 군세만 조금 빠르다
    const m = menOf(a); let sf = 1.06 + clamp((2500 - m) / 2500, 0, 1) * 0.1;
    const art = (a.units.art || 0) + (a.units.can || 0); if (art / Math.max(1, m) > 0.05) sf *= 0.9;
    sf *= 1 - Math.max(0, a.fat - 45) / 130;
    if (a.food <= 0) sf *= 0.85;
    if (a.st === 'rout') sf *= 1.1;
    if (a.fm) sf *= 1.18;
    if (a.scout) sf *= 0.92; // 척후를 넓게 펼치면 본대가 조금 느리다
    return BASE_V * sf * (G.sc.spd || 1);
  }
  // 앞서가는 같은 편 군세의 행렬에 막히면 그 병력까지 더해 늘어선다
  // 패주하는 군세는 짐을 버리고 길 밖으로도 흩어져 달아난다 (행렬에 묶이지 않는다)
  function colMen(G, a) { return a.st === 'rout' ? menOf(a) * 0.3 : menOf(a) + (a.jam || 0); }
  function congest(G) {
    const L = G.armies.filter(a => !a.dead && a.path && a.path.length && a.bat < 0 && a.inPl < 0);
    for (const a of L) a.jam = 0;
    for (const a of L) for (const b of L) {
      if (a === b || a.side !== b.side || hyp(a.x - b.x, a.y - b.y) > 4) continue;
      // b 가 a 의 길 앞쪽 (다음 꼭짓점 몇 개 안)에 있으면 a 는 b 의 꼬리를 따라간다
      const i = a.path.indexOf(b.path[0]); if (i < 0 || i > 3) continue;
      if (i === 0 && a.v === b.v && a.prog >= b.prog) continue;
      a.jam += menOf(b);
    }
  }
  // 변 위의 실제 속도 (km/h)
  function edgeSpeed(G, a, k, u, v0) {
    const A = G.adj, c = A.cls[k]; if (c === 4) return 9; if (c === 3) return 4;
    const R = roadOf(G, k), L = A.len[k]; let sp = v0 * R.sp * colF(colMen(G, a), R) * wxRoad(G, k);
    const up = Math.max(0, G.M.ve[A.to[k]] - G.M.ve[u]); sp *= L / (L + up / 450 * BASE_V + 1e-6);
    return sp;
  }
  // 남은 길을 가는 데 드는 시간 (행군 시간만)
  function pathHours(G, a) {
    if (!a.path || !a.path.length) return 0; let h = 0, u = a.v; const v0 = speedOf(G, a), men = colMen(G, a);
    for (let i = 0; i < a.path.length; i++) {
      const v = a.path[i], k = edgeK(G, u, v); if (k < 0) break; const A = G.adj, c = A.cls[k], R = roadOf(G, k);
      let e = (A.len[k] - (i === 0 ? a.prog : 0)) / edgeSpeed(G, a, k, u, v0);
      if (c >= 3 && !(i === 0 && a.prog > 0)) e += (c === 4 ? 10 + A.wait[k] : 1) + men / R.ferry;
      h += Math.max(0, e); u = v;
    }
    return h;
  }
  // 지금 길과 행렬 (화면용)
  function marchInfo(G, a) {
    const men = colMen(G, a); let k = -1;
    if (a.path && a.path.length) k = edgeK(G, a.v, a.path[0]);
    if (k < 0) { const A = G.adj; let best = -1; for (let j = A.st[a.v]; j < A.st[a.v + 1]; j++) if (A.cls[j] <= 2 && (best < 0 || A.cls[j] > A.cls[best])) best = j; k = best; }
    if (k < 0) return null;
    const R = roadOf(G, k), v0 = speedOf(G, a);
    return { road: R, k, men, jam: a.jam || 0, col: colKm(men, R), colF: colF(men, R), free: roadFree(R), kmh: a.path ? edgeSpeed(G, a, k, a.v, v0) : v0 * R.sp * colF(men, R), base: v0 };
  }
  function marchHours(G, a) { const h = hourOf(G); if (a.st === 'rout') return h >= 5 && h < 22; return a.fm ? h >= 5 && h < 21 : h >= 6 && h < 18; }
  function moveArmy(G, a) {
    const M = G.M, A = G.adj;
    if (!a.path || !a.path.length) { if (a.st === 'march') a.st = 'idle'; a.fat = Math.max(0, a.fat - 2.5); return; }
    if (!marchHours(G, a)) { a.fat = Math.max(0, a.fat - 2); return; }
    let left = 1; // 시간
    const v0 = speedOf(G, a);
    while (left > 1e-6 && a.path && a.path.length) {
      const nx = a.path[0], k = edgeK(G, a.v, nx); if (k < 0) { a.path = null; break; }
      if (!(A.msk[k] & (a.side === 1 ? 1 : 2))) { a.path = null; break; }
      const L = A.len[k], c = A.cls[k];
      // 변 위 실제 속도: 큰 가도 1, 샛길 0.85, 나루 4km/h, 뱃길 9km/h, 오르막
      // 길의 종류와 지형, 행렬 길이, 오르막 (edgeSpeed). 나루·뱃길은 병력이 많을수록 건너는 데 오래 걸린다
      const sp = edgeSpeed(G, a, k, a.v, v0);
      if (c >= 3 && a.prog === 0 && a.embK !== k) { a.embK = k; a.embark = (c === 4 ? 10 + A.wait[k] : 1) + colMen(G, a) / roadOf(G, k).ferry; }
      if (a.embark > 0) { if (c === 4) { const w = wxV(G, a.v); if (w.wind > 0.8 || (w.heavy && w.rain)) { if (!(a.galeT > G.t - 72)) { a.galeT = G.t; if (a.side === G.player) say(G, `${a.ldr}: 바람과 물결이 거세어 배를 띄우지 못합니다. 잔잔해지기를 기다립니다`, { kind: 'supply', side: a.side, x: a.x, y: a.y }); } break; } }
        const u = Math.min(left, a.embark); a.embark -= u; left -= u; if (a.embark > 0) break; }
      const need = (L - a.prog) / sp;
      if (need <= left) { left -= need; a.v = nx; a.prog = 0; a.path.shift(); a.embark = 0; a.embK = -1; }
      else { a.prog += sp * left; left = 0; }
    }
    // 위치
    if (a.path && a.path.length) { const nx = a.path[0], k = edgeK(G, a.v, nx), L = k >= 0 ? A.len[k] : 1, f = clamp(a.prog / L, 0, 1); a.x = M.vx[a.v] + (M.vx[nx] - M.vx[a.v]) * f; a.y = M.vy[a.v] + (M.vy[nx] - M.vy[a.v]) * f; }
    else { a.x = M.vx[a.v]; a.y = M.vy[a.v]; a.path = null; a.prog = 0; if (a.st === 'march') a.st = 'idle'; arrive(G, a); }
    a.fat = Math.min(100, a.fat + (a.fm ? 2.3 : 1.1)); a.mh = (a.mh || 0) + 1; if (a.ent) dropEnt(G, a);
    if (a.st !== 'rout') underCastle(G, a);
  }
  // 버티는 적 성을 에워싸지 않고 곁을 지나면 수비대가 뒤를 문다: 병사를 조금 잃고 지친다. 진짜 값은 뒤에 이어질 수송이 치른다
  function underCastle(G, a) {
    const R = G.supR && G.supR[a.side], hz = R && R.blk.hz; if (!hz || !hz[a.v] || !a.path || a.passive) return;
    const p = G.places[R.blk.hp[a.v]]; if (!p || p.side === a.side || a.path[a.path.length - 1] === p.v || p.sg) return;
    const D = defenders(G, p), m = D.reduce((t, b) => t + menOf(b), 0); if (m < 150) return;
    const L = Math.min(m * 0.006, menOf(a) * 0.0025); takeLoss(a, L); book(G, a, L, 'withdraw'); G.sides[a.side].lost += L; a.fat = Math.min(100, a.fat + 0.4);
    const K = a.byT || (a.byT = {}); if (K[p.id] > G.t - 240) return; K[p.id] = G.t;
    if (!G.player || a.side === G.player) { if (a.side === G.player) say(G, `${a.ldr}: ${p.nm}${(c => c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "을" : "를")(p.nm.charCodeAt(p.nm.length - 1))} 에워싸지 않고 지나칩니다 — 수비대 약 ${Math.round(m / 100) * 100 || 100}명이 뒤에 남아 수송을 습격합니다. 군세 일부를 떼어 감시하게 하십시오`, { kind: 'supply', side: a.side, x: a.x, y: a.y }); }
    else if (seesXY(G, G.player, a.x, a.y)) say(G, `${a.ldr}의 군세가 ${p.nm}${(c => c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "을" : "를")(p.nm.charCodeAt(p.nm.length - 1))} 지나쳐 갑니다 — 수비대가 뒤따르는 짐바리를 칩니다`, { kind: 'supply', side: p.side, x: a.x, y: a.y });
  }
  function arrive(G, a) {
    if (a.st === 'rout') { a.st = 'idle'; a.routT = G.t; a.resting = true; const p = G.places.find(p => p.side === a.side && p.kind === 'castle' && !p.sg && hyp(p.x - a.x, p.y - a.y) < 3); if (p) enterFit(G, a, p); return; }
    const p = nearPlace(G, a.x, a.y, 3);
    if (a.ord === 'enter' && p && p.side === a.side) { if (!enterFit(G, a, p)) a.ord = 'hold'; return; }
    if (p && p.side !== a.side && p.kind === 'castle' && defenders(G, p).length) { a.st = 'siege'; a.siege = p.id; a.ord = a.ord === 'assault' ? 'assault' : 'siege'; return; }
    a.ord = 'hold';
  }
  function nearPlace(G, x, y, r) { let best = null, bd = r; for (const p of G.places) { const d = hyp(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } return best; }
  const defenders = (G, p) => G.armies.filter(a => !a.dead && a.inPl === p.id);

  /* ---------------- 전력 ---------------- */
  function rawPow(G, a, wF, wS) {
    const U = G.ut; let p = 0; const o = AB(a);
    const kF = o.tr.includes('鐵') ? 1.12 : 1, kC = o.tr.includes('騎') ? 1.2 : 1, kP = o.tr.includes('槍') ? 1.1 : 1, kA = o.tr.includes('砲') ? 1.15 : 1;
    for (const k in a.units) { const t = U[k]; if (!t) continue; let f = t.f * wF * (t.sg ? kA : kF), sh = t.s * wS * (t.p ? kC : t.f < 0.3 ? kP : 1); p += a.units[k] * (f + sh); }
    return p;
  }
  // 장수: 통솔은 모두에, 무용은 근접에, 지략은 사격·지휘에
  function ldrK(a, wF, wS) { const o = AB(a), tot = Math.max(0.01, wF + wS); return 1 + 0.16 * GEN.lead(o) + 0.05 * ((o.w - 60) / 40) * (wS / tot) + 0.04 * ((o.i - 60) / 40) * (wF / tot) + (o.per === 'rash' ? 0.02 : 0); }
  function powOf(G, a, wF = 0.85, wS = 0.85) {
    return rawPow(G, a, wF, wS) * a.q * (0.45 + a.mor / 180) * (1 - a.fat / 320) * ldrK(a, wF, wS) * (a.food <= 0 ? 0.8 : 1) * (G.pw ? G.pw[a.side] || 1 : 1);
  }
  // AI 판단용 대략 전력
  const strength = (G, a) => a.dead ? 0 : powOf(G, a);

  /* ---------------- 접촉과 회전 ---------------- */
  const CONTACT = 3.0, JOIN = 6.0;
  function hostile(G, a, b) {
    if (a.side === b.side || a.dead || b.dead) return false;
    if (a.truce && a.truce === b.side && !(b.tgtA === a.id)) return false;
    if (b.truce && b.truce === a.side && !(a.tgtA === b.id)) return false;
    return true;
  }
  function fieldOK(a) { return !a.dead && a.inPl < 0 && a.st !== 'rout'; }
  function contacts(G) {
    const L = G.armies.filter(a => fieldOK(a));
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (!hostile(G, a, b)) continue;
      if (a.bat >= 0 && b.bat >= 0) continue;
      if ((G.t < a.dis || G.t < b.dis) && a.tgtA !== b.id && b.tgtA !== a.id) continue;
      if (G.t < (a.wdT || 0) || G.t < (b.wdT || 0)) continue; // 막 물러난 군세는 곧바로 다시 붙잡히지 않는다
      const d = hyp(a.x - b.x, a.y - b.y); if (d > (G.sc.contact || CONTACT)) continue;
      if (slip(G, a, b) || slip(G, b, a)) continue; // 에움의 틈으로 드나드는 군세
      if (a.bat >= 0) { joinBattle(G, G.battles.find(B => B.id === a.bat), b); continue; }
      if (b.bat >= 0) { joinBattle(G, G.battles.find(B => B.id === b.bat), a); continue; }
      // 움직이던 쪽이 공격, 버티던 쪽이 방어
      const am = a.st === 'march', bm = b.st === 'march'; let att = 0;
      if (am && !bm) att = a.side; else if (bm && !am) att = b.side;
      const def = att === a.side ? b : a;
      startBattle(G, def, att, [a, b]);
    }
    // 이어지는 회전에 가까운 군세가 합류
    for (const B of G.battles) {
      for (const a of L) if (a.bat < 0 && G.t >= a.dis && G.t >= (a.wdT || 0) && hyp(a.x - B.x, a.y - B.y) < (G.sc.join || JOIN) && !a.passive && !(a.waver)) {
        const foe = G.armies.find(b => b.bat === B.id && hostile(G, a, b)); if (foe) joinBattle(G, B, a);
      }
    }
  }
  // 에움에 틈이 있으면 작은 군세는 밤을 타 포위된 성에 들거나 성을 빠져나갈 수 있다. 한 번 재면 반나절 남짓 그대로 간다
  function slipChance(G, a, p) {
    if (!p.sg) return 0; const w = wxAt(G, p.x, p.y), night = !daylight(hourOf(G));
    return clamp((1.05 - (p.sg.ring == null ? 0.7 : p.sg.ring)) * (night ? 1.25 : 0.8) * clamp(2500 / Math.max(1, menOf(a)), 0.15, 1) * (0.8 + (AB(a).i - 50) / 200) * (w.fog > 0.3 || w.rain || w.snow ? 1.2 : 1), 0, 0.9);
  }
  function slip(G, a, b) {
    if (b.st !== 'siege' || b.siege < 0 || a.tgtA || !a.path) return false; const p = G.places[b.siege]; if (!p.sg || p.side !== a.side) return false;
    const inn = a.ord === 'enter' && a.dest === p.v, out = a.outOf === p.id && G.t - a.outT < 14 && a.ord !== 'attack'; if (!inn && !out) return false;
    if (a.slipT > G.t && a.slipP === p.id) return a.slipOK;
    a.slipP = p.id; a.slipT = G.t + 14; a.slipOK = G.rng() < slipChance(G, a, p);
    say(G, a.slipOK ? `${a.ldr}의 군세 ${rnd100(menOf(a))}명이 에움의 틈으로 ${p.nm}${inn ? '에 들어갑니다' : `${jo(p.nm, '을', '를')} 빠져나갑니다`}` : `${a.ldr}의 군세가 ${p.nm}${inn ? '에 들려다' : `${jo(p.nm, '을', '를')} 빠져나가려다`} 포위군에게 들켰습니다`, { kind: 'siege', side: a.side, x: p.x, y: p.y });
    return a.slipOK;
  }
  function battleName(G, x, y) {
    const p = nearPlace(G, x, y, 14); if (p) return p.nm;
    let best = null, bd = 25; for (const c of G.M.cities) { const d = hyp(c.x - x, c.y - y); if (d < bd) { bd = d; best = c; } }
    return best ? best.nm : '들';
  }
  function startBattle(G, def, attSide, list, nm) {
    const M = G.M, tr = M.terr(def.x, def.y), pl = nearPlace(G, def.x, def.y, 3);
    let tb = { 0: 1, 1: 1.12, 2: 1.1, 3: 1.22, 4: 1.38, 5: 1.12, 6: 1, 7: 1.45 }[tr.t] || 1;
    if (pl && pl.kind === 'pass') tb = Math.max(tb, 1.4);
    if (tr.river) tb *= 1.12;
    const B = { id: G.nid++, x: def.x, y: def.y, v: def.v, nm: nm || battleName(G, def.x, def.y) + ' 전투', t0: G.t, hrs: 0, att: attSide, def: attSide ? 3 - attSide : 0, tb, terr: tr.t, pass: !!(pl && pl.kind === 'pass'),
      s: { 1: { ids: new Set(), men0: 0, lost: 0, rout: 0 }, 2: { ids: new Set(), men0: 0, lost: 0, rout: 0 } }, log: [], assault: -1, over: false, winner: 0, defect: [] };
    G.battles.push(B);
    for (const a of list) joinBattle(G, B, a);
    const dug = list.filter(a => a.ent >= 0.3);
    alertNear(G, B);
    say(G, `${B.nm}: ${list.map(a => a.ldr).join(' · ')} 접전${dug.length ? ` — ${dug.map(a => `${a.ldr}${jo(a.ldr, '은', '는')} ${ENT[entStage(a.ent)].nm}`).join(', ')}에 의지해 맞섭니다` : ''}`, { kind: 'battle', x: B.x, y: B.y });
    return B;
  }
  // 회전 소식: 30km 안의 아군에게 (함성과 연기, 전령). 가세하려면 몇 시간 걸리는지
  const DIR8 = ['동', '남동', '남', '남서', '서', '북서', '북', '북동'];
  const dirTxt = (dx, dy) => DIR8[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8];
  function alertNear(G, B) {
    if (!G.player) return; const L = [];
    for (const a of G.armies) {
      if (a.dead || a.side !== G.player || a.bat >= 0 || a.inPl >= 0 || a.passive) continue;
      const d = hyp(a.x - B.x, a.y - B.y); if (d > 30 || d < (G.sc.join || JOIN)) continue;
      const r = dij(G, srcOf(G, a), { side: a.side, men: menOf(a), stop: B.v, max: 24 }); const h = r.dist[B.v];
      if (isFinite(h)) L.push(`${a.ldr} (${dirTxt(B.x - a.x, B.y - a.y)}쪽 ${Math.round(d)}km, 약 ${Math.max(1, Math.round(h))}시간)`);
    }
    if (L.length) say(G, `${B.nm}의 함성이 들립니다 — 가세할 수 있는 군세: ${L.slice(0, 4).join(', ')}${L.length > 4 ? ` 외 ${L.length - 4}` : ''}`, { kind: 'battle', side: G.player, x: B.x, y: B.y });
  }
  function joinBattle(G, B, a) {
    if (!B || a.bat === B.id || a.dead) return;
    a.sgWas = a.st === 'siege' ? a.siege : -1; a.bat = B.id; a.st = 'battle'; a.path = null; a.prog = 0; a.siege = -1;
    if (!B.s[a.side].ids.has(a.id)) { B.s[a.side].ids.add(a.id); B.s[a.side].men0 += menOf(a); }
    if (G.t > B.t0 && a.joinBr == null) a.joinBr = Math.atan2(a.y - B.y, a.x - B.x);
    if (G.t > B.t0) B.log.push({ t: G.t, msg: `${a.ldr} 가세 (${Math.round(menOf(a)).toLocaleString()})` });
  }
  function inBattle(G, B, s) { const r = []; for (const id of B.s[s].ids) { const a = G.A.get(id); if (a && !a.dead && a.bat === B.id) r.push(a); } return r; }
  function battleHour(G, B) {
    const h = hourOf(G);
    if (!daylight(h)) return; // 밤에는 칼을 거둔다
    if (G.t === B.t0) return;  // 맞닥뜨린 첫 시간: 진을 펼친다 (물러날 수도 있다)
    if (B.calm != null && G.t < B.calm) return; // 직접 지휘로 치른 시간은 다시 싸우지 않는다
    B.hrs++;
    const sides = [1, 2].map(s => inBattle(G, B, s));
    if (!sides[0].length || !sides[1].length) return;
    const bw = wxAt(G, B.x, B.y), rainK = bw.heavy ? 0.4 : bw.rain || bw.snow ? 0.6 : bw.fog > 0.5 ? 0.8 : 1; // 비·눈: 활시위가 젖고 화승이 꺼진다. 안개: 겨눌 수 없다
    const early = B.hrs <= 2, wF = (early ? 1 : 0.7) * rainK, wS = early ? 0.3 : 1;
    const P = [0, 0], D = [1, 1], mens = [0, 0], E = [0, 0], cav = [0, 0], gun = [0, 0];
    for (let i = 0; i < 2; i++) {
      let m = 0;
      for (const a of sides[i]) { const mm = menOf(a); mens[i] += mm; m += mm; E[i] += a.ent * mm; P[i] += powOf(G, a, wF, wS); for (const k in a.units) { const t = G.ut[k]; if (!t) continue; if (t.p) cav[i] += a.units[k]; else if (t.f >= 0.5) gun[i] += a.units[k]; } }
      E[i] /= Math.max(1, m); cav[i] /= Math.max(1, m); gun[i] /= Math.max(1, m);
    }
    // 진지: 목책·토루 앞에서 기마 돌격은 꺾이고, 그 뒤의 총·활은 몸을 숨기고 쏜다
    for (let i = 0; i < 2; i++) { const fx = entFx(E[1 - i]), my = entFx(E[i]); P[i] *= (1 - fx.cav * cav[i]) * (1 + my.fire * gun[i]); }
    for (let i = 0; i < 2; i++) {
      const s = i + 1, ent = E[i];
      let d = 1 + entFx(ent).def;
      if (B.def === s) d *= B.tb;
      if (B.assault >= 0 && B.def === s) { const p = G.places[B.assault]; d *= 1 + (p.walls * 0.55 + (p.steep || 0) * 1.2) * (1 - (p.sg ? p.sg.breach : 0)); }
      D[i] = d;
    }
    // 강습: 성벽 위에서 쏘는 수비가 강하고, 성문 앞에 설 수 있는 공격군은 한정된다
    let aMul = [1, 1];
    if (B.assault >= 0) {
      const p = G.places[B.assault], di = B.def - 1, ai = 1 - di, wb = p.walls * (1 - (p.sg ? p.sg.breach : 0));
      const st = (p.steep || 0) * (1 - (p.sg ? p.sg.breach : 0)); // 벼랑과 물에 둘러싸인 성은 한꺼번에 오를 수 있는 군사가 적다
      P[ai] = Math.min(P[ai], P[di] * (3 - 1.3 * st) + 1500 * Math.max(0.1, 1 - 0.8 * st)); P[di] *= 1 + wb * 0.7; aMul[ai] = 1.3;
    }
    const K = 0.0115 * (G.sc.cmb || 1);
    const R = [P[1] / Math.max(1, P[0]), P[0] / Math.max(1, P[1])];
    for (let i = 0; i < 2; i++) {
      const s = i + 1; let L = K * P[1 - i] / D[i] * aMul[i]; L *= 0.85 + G.rng() * 0.3; L = Math.min(L, mens[i] * 0.09);
      B.s[s].lost += L; G.sides[s].lost += L; G.sides[3 - s].kills += L;
      for (const a of sides[i]) {
        const mm = menOf(a), la = L * mm / Math.max(1, mens[i]); takeLoss(a, la); book(G, a, la, 'fight', B);
        const o = AB(a); const ldr = (1 - 0.12 * GEN.lead(o)) * (o.tr.includes('鼓') ? 0.9 : 1) * (o.per === 'calm' ? 0.95 : o.per === 'rash' ? 1.05 : 1);
        let dm = (100 * la / Math.max(1, mm) * 4 + 1.5 * clamp(R[i] - 1, 0, 3) + 1.4) * ldr;
        if (B.def === s && B.assault >= 0) dm *= 0.8;
        dm *= 1 - entFx(a.ent).mor;
        a.mor = Math.max(0, a.mor - dm); a.fat = Math.min(100, a.fat + 2);
      }
    }
    // 맞붙은 진지는 조금씩 허물어진다
    for (let i = 0; i < 2; i++) for (const a of sides[i]) if (a.ent > 0) { a.ent = Math.max(0, a.ent - 0.025 * clamp(R[i], 0.3, 2)); const w = workAt(G, a.x, a.y); if (w) w.lvl = Math.min(w.lvl, a.ent); }
    // 무너짐
    for (let i = 0; i < 2; i++) for (const a of sides[i]) {
      const th = a.q >= 1.25 ? 14 : a.q >= 1.05 ? 18 : 22;
      if (a.mor < th || menOf(a) < 150) rout(G, a, B, R[i]);
    }
    if (G.sc.onBattleHour) G.sc.onBattleHour(G, B, P);
  }
  // 손실의 갈래: 전사·부상(대열에서 빠짐)·도주·포로. 몇 가지 경우의 비율
  const LOSS_K = { fight: { kia: 0.3, wia: 0.45, fled: 0.25 }, pursuit: { kia: 0.35, wia: 0.15, fled: 0.25, pow: 0.25 }, scatter: { fled: 1 }, withdraw: { kia: 0.25, wia: 0.35, fled: 0.25, pow: 0.15 }, pow: { pow: 1 }, sick: { kia: 0.2, wia: 0.2, fled: 0.6 } };
  function book(G, a, L, kind, B) {
    if (!(L > 0)) return; const K = LOSS_K[kind] || LOSS_K.fight;
    const z = () => ({ kia: 0, wia: 0, fled: 0, pow: 0, strag: 0 });
    a.lossD = a.lossD || z(); const S = G.sides[a.side].lossD || (G.sides[a.side].lossD = z()), Bs = B ? (B.s[a.side].lossD || (B.s[a.side].lossD = z())) : null;
    for (const k in K) { const v = L * K[k]; a.lossD[k] += v; S[k] += v; if (Bs) Bs[k] += v; }
  }
  function takeLoss(a, L) { const m = menOf(a); if (m <= 0) return; const f = Math.min(1, L / m); for (const k in a.units) a.units[k] = Math.max(0, a.units[k] - a.units[k] * f); }
  function rout(G, a, B, R) {
    if (a.dead || a.st === 'rout') return;
    const s = a.side, m = menOf(a);
    // 추격: 상대 기마가 많을수록 크다
    let cav = 0, foe = 0; for (const b of inBattle(G, B, 3 - s)) { const mm = menOf(b); foe += mm; for (const k in b.units) if (G.ut[k] && G.ut[k].p) cav += b.units[k]; }
    const cr = cav / Math.max(1, foe);
    let f = clamp(0.08 + 0.6 * cr + 0.05 * clamp((R || 1) - 1, 0, 3), 0.06, 0.38);
    if (inBattle(G, B, 3 - s).some(b => HAS(b, '追'))) f += 0.06; // 추격에 능한 장수
    const rear = HAS(a, '殿'); if (rear) f *= 0.6;                  // 후퇴전에 능한 장수
    const failAs = B.assault >= 0 && B.def !== s; // 강습에 실패한 쪽: 성 앞에서 물러날 뿐 추격은 짧다
    if (B.assault >= 0 && B.def === s) f = 0.55; // 떨어진 성의 수비병은 거의 다 죽거나 붙잡힌다
    else if (failAs) f = 0.03;
    const L = m * f; takeLoss(a, L); book(G, a, L, 'pursuit', B); B.s[s].lost += L; B.s[s].rout++; G.sides[s].lost += L; G.sides[3 - s].kills += L;
    // 무너진 군세는 흩어진다: 병사들이 달아나 고향으로 돌아가고, 일부만 나중에 다시 모인다
    const rn = a.routN || 0;
    const df = clamp(0.2 + 0.3 * cr + 0.15 * rn + (a.q < 1 ? 0.1 : a.q >= 1.25 ? -0.06 : 0) + (a.food <= 0 ? 0.1 : 0), 0.12, 0.6);
    const D = menOf(a) * df * (failAs ? 0.35 : 1) * (rear ? 0.75 : 1) * (HAS(a, '鼓') ? 0.85 : 1); takeLoss(a, D); book(G, a, D * 0.7, 'scatter', B); B.s[s].lost += D; G.sides[s].lost += D;
    a.strag = (a.strag || 0) + D * 0.3; { const S = G.sides[s].lossD, Bs = B.s[s].lossD; a.lossD.strag += D * 0.3; if (S) S.strag += D * 0.3; if (Bs) Bs.strag += D * 0.3; }
    a.routN = rn + 1; a.routT = G.t;
    a.bat = -1; a.st = 'rout'; a.mor = Math.max(a.mor, 8); dropEnt(G, a); a.dis = G.t + 6; a.avoid = { x: B.x, y: B.y, t: G.t + 96 };
    B.log.push({ t: G.t, msg: `${a.ldr} 패주 (추격에 전사·포로 −${Math.round(L).toLocaleString()} · 흩어짐 −${Math.round(D).toLocaleString()})` });
    if (a.inPl < 0 && trapped(G, a)) { B.log.push({ t: G.t, msg: `${a.ldr} 항복` }); destroy(G, a, `포위된 채 무너져 항복했습니다 (${Math.round(menOf(a)).toLocaleString()}명 포로)`); return; }
    if (a.inPl >= 0) { a.inPl = -1; if (B.assault >= 0) { destroy(G, a, '성이 무너지며 항복했습니다'); return; } }
    if (a.routN >= 3) { destroy(G, a, '거듭 패주해 군세가 흩어졌습니다'); return; }
    if (menOf(a) < Math.max(500, (a.men0 || 0) * 0.12)) { destroy(G, a, '흩어졌습니다'); return; }
    retreatTo(G, a);
  }
  function destroy(G, a, why) {
    if (a.dead) return; a.dead = true; a.deadT = G.t; G.sides[a.side].lost += menOf(a);
    book(G, a, menOf(a), /항복|조략|성문/.test(why) ? 'pow' : /흩어|무너/.test(why) ? 'scatter' : 'pursuit'); a.units = {};
    say(G, `${a.nm} (${a.ldr}) ${why}`, { side: a.side, kind: 'loss', x: a.x, y: a.y });
    if (G.sc.onDestroy) {
      const tags = (a.gens || []).map(g => g.tag).filter(Boolean); const keep = a.tag;
      if (!tags.length) G.sc.onDestroy(G, a); else for (const t of tags) { a.tag = t; G.sc.onDestroy(G, a); }
      a.tag = keep;
    }
  }
  // 가장 가까운 아군 거점으로 물러난다 (적이 가까운 꼭짓점은 피한다)
  // soft: 스스로 물러날 때. 길이 없어도 항복하지 않고 false 를 돌려준다 (그 자리에 남는다)
  function retreatTo(G, a, pref, wide, soft) {
    // 적 둘레를 막고 가장 가까운 아군 거점으로 간다. 스스로 물러날 때(wide)는 길이 없으면
    // 막는 폭을 포위 판정과 같은 폭까지 좁혀 다시 찾는다 (그래도 없으면 그 자리에서 버틴다)
    const steps = wide ? [[4, 0], [2, 0], [2, 4]] : [[4, 0]];
    for (let k = 0; k < steps.length; k++) {
      const [rad, nr] = steps[k], last = k === steps.length - 1;
      const blk = enemyBlock(G, a.side, rad, nr ? { x: a.x, y: a.y, r: nr } : null);
      const r = dij(G, srcOf(G, a), { side: a.side, block: blk, max: 200, men: menOf(a) });
      let best = null, bd = Infinity;
      for (const p of G.places) if (p.side === a.side && isFinite(r.dist[p.v])) {
        const en = nearestEnemyD(G, a.side, p.x, p.y);
        const sc = r.dist[p.v] - (p.kind === 'castle' ? 8 + p.walls * 2 : 0) + (p.kind === 'castle' && roomLeft(G, p, a) < menOf(a) * 0.5 ? 14 : 0) + (en < 12 ? 60 : en < 25 ? 20 : 0);
        if (sc < bd && r.dist[p.v] > 0.5) { bd = sc; best = p; }
      }
      if (best) { if (order(G, a, best.v, { force: true, ord: 'enter', block: blk })) return true; if (last) { if (soft) return false; a.path = null; arrive(G, a); return true; } continue; }
      // 갈 성이 없으면 적에게서 먼 쪽으로
      let fv = -1, fd = -1; for (let i = 0; i < G.M.nv; i++) if (isFinite(r.dist[i]) && r.dist[i] < 30 && (last || r.dist[i] > 0.5)) { const e = nearestEnemyD(G, a.side, G.M.vx[i], G.M.vy[i]); if (e > fd) { fd = e; fv = i; } }
      if (soft && fd < 7) fv = -1; // 적에게서 멀어질 곳이 없으면 물러난 것이 아니다 (제자리에서 피하기만 되풀이하지 않게)
      if (fv < 0) { if (last) { if (!soft) destroy(G, a, '퇴로가 끊겨 항복했습니다'); return false; } continue; }
      order(G, a, fv, { force: true, block: blk }); return true;
    }
  }
  function nearestEnemyD(G, side, x, y) { let d = 1e9; for (const b of G.armies) if (!b.dead && b.side !== side && b.inPl < 0 && !(b.truce === side)) d = Math.min(d, hyp(b.x - x, b.y - y)); return d; }
  // near: {x, y, r} — 이 둘레 안의 적(지금 맞붙은 적)은 길을 막는 것으로 치지 않는다 (등을 돌려 물러나는 쪽)
  function enemyBlock(G, side, r, near) {
    const blk = new Uint8Array(G.M.nv); const M = G.M;
    for (const b of G.armies) {
      if (b.dead || b.side === side || b.st === 'rout' || b.inPl >= 0 || b.truce === side) continue;
      if (near && hyp(b.x - near.x, b.y - near.y) < near.r) continue;
      const R = Math.ceil(r / 4) + 1, cx = Math.floor(b.x / 4), cy = Math.floor(b.y / 4);
      for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) { const L = M.vg.get((cx + dx) * 4096 + cy + dy); if (L) for (const i of L) if (hyp(M.vx[i] - b.x, M.vy[i] - b.y) < r) blk[i] = 1; }
    }
    return blk;
  }
  // 포위: 사방에 적이 있어 150° 넘게 트인 쪽이 없거나, 맞붙은 적 말고 다른 적이 길을 막아 안전한 곳(적에게서 10km)까지 갈 길이 없다
  // 포위된 군세는 회전을 피하거나 물러날 수 없고, 무너지면 항복한다
  function trapInfo(G, a) {
    if (a._trapT === G.t && a._trap) return a._trap;
    let r = { trapped: false, why: '' };
    if (a.dead) r = { trapped: false, why: '' };
    else if (a.inPl >= 0) r = { trapped: true, why: '성 안에 있어 성과 운명을 같이합니다' };
    else {
      const my = strength(G, a), ang = [];
      for (const b of G.armies) {
        if (b.dead || b.side === a.side || b.inPl >= 0 || b.st === 'rout' || b.truce === a.side || b.passive || b.waver) continue;
        const dx = b.x - a.x, dy = b.y - a.y; if (hyp(dx, dy) > 12 || strength(G, b) < my * 0.15) continue;
        ang.push(Math.atan2(dy, dx));
      }
      let gap = 2 * Math.PI;
      if (ang.length >= 2) { ang.sort((p, q) => p - q); gap = 0; for (let i = 0; i < ang.length; i++) gap = Math.max(gap, (i + 1 < ang.length ? ang[i + 1] : ang[0] + 2 * Math.PI) - ang[i]); }
      if (ang.length >= 3 && gap < Math.PI * 150 / 180) r = { trapped: true, why: '사방이 적에게 에워싸였습니다' };
      else if (ang.length) {
        const blk = enemyBlock(G, a.side, 2, { x: a.x, y: a.y, r: 4 }), d = dij(G, srcOf(G, a), { side: a.side, block: blk, max: 30 });
        let out = false; for (let i = 0; i < G.M.nv && !out; i++) if (isFinite(d.dist[i]) && nearestEnemyD(G, a.side, G.M.vx[i], G.M.vy[i]) > 10) out = true;
        if (!out) r = { trapped: true, why: '퇴로가 적에게 끊겼습니다' };
      }
    }
    a._trapT = G.t; a._trap = r; return r;
  }
  const trapped = (G, a) => trapInfo(G, a).trapped;
  /* 물러날 때 잃는 몫. 회피(진을 펼치기 전)와 싸우다 물러나는 것은 다르다.
     회피: 싸우지 않았으니 죽는 사람은 거의 없고, 급히 걷느라 뒤처지는 병사가 조금 난다 (대부분 며칠 안에 돌아온다).
     교전 중 퇴각: 후위가 남아 싸운다. 적의 기마와 우세, 이쪽의 지침에 따라 는다. out: 영영 잃는 몫, lag: 뒤처졌다 돌아오는 몫 */
  function wdCost(G, a, B) {
    const foe = B ? inBattle(G, B, 3 - a.side) : [], own = B ? inBattle(G, B, a.side) : [a];
    let fm = 0, fc = 0, pf = 0, po = 0; for (const b of foe) { const m = menOf(b); fm += m; fc += cavFrac(G, b) * m; pf += strength(G, b); } for (const b of own) po += strength(G, b);
    const cr = fm ? fc / fm : 0, R = clamp(pf / Math.max(1, po) - 1, 0, 2), tired = clamp((a.fat - 50) / 50, 0, 1), k = (HAS(a, '殿') ? 0.6 : 1) * (1.15 - 0.3 * GEN.lead(AB(a)));
    // 피한 것(wdH)과 싸우다 물러난 것(wdF)은 따로 센다
    const night = !daylight(hourOf(G)), avoid = !B || B.hrs === 0, n = ((avoid ? a.wdH : a.wdF) || []).filter(t => G.t - t < 72).length;
    if (avoid) return { avoid, night, n, out: (0.001 + 0.008 * cr) * k, lag: (0.003 + 0.006 * tired + 0.002 * Math.min(n, 3)) * k, mor: Math.min(2 + n, 5) };
    const f = (night ? 0.25 : 1) * (1 + 1.2 * n);
    return { avoid, night, n, out: (0.018 + 0.05 * cr + 0.007 * R) * f * k, lag: (0.012 + 0.01 * tired) * f * k, mor: (night ? 3 : 10) + 8 * n };
  }
  // 회전에서 물러난다 (명령)
  // wide: 플레이어가 명한 퇴각 — 막힌 길을 더 좁게 보고 빠져나갈 길을 다시 찾는다
  function withdraw(G, a, dest, wide) {
    if (a.bat < 0) return order(G, a, dest);
    const B = G.battles.find(B => B.id === a.bat);
    const stuck = () => { if (B && !(a._trapN === G.t)) { a._trapN = G.t; B.log.push({ t: G.t, msg: `${a.ldr}: ${trapInfo(G, a).why} 물러날 수 없습니다` }); } return false; };
    if (trapped(G, a)) return stuck();
    const C = wdCost(G, a, B), keep = [a.bat, a.st, a.dis, a.path, a.prog];
    // 길부터 찾는다: 물러날 길이 없으면 병력을 잃지 않고 그대로 남아 싸운다
    a.bat = -1; a.st = 'idle'; a.dis = G.t + 5;
    if (!((dest != null && dest >= 0 && order(G, a, dest, { force: true })) || retreatTo(G, a, null, wide !== false, true))) {
      [a.bat, a.st, a.dis, a.path, a.prog] = keep; a._trapT = G.t; a._trap = { trapped: true, why: '퇴로가 적에게 끊겼습니다' }; return stuck();
    }
    { const h = C.avoid ? 'wdH' : 'wdF'; a[h] = (a[h] || []).filter(t => G.t - t < 72); a[h].push(G.t); }
    // 사흘 안에 세 번째로 싸우다 물러나면 군세가 버티지 못하고 무너진다 (싸움을 피하기만 했다면 무너지지 않는다)
    if (B && !C.avoid && C.n >= 2) { a.path = null; a.prog = 0; a.bat = B.id; a.st = 'battle'; a.mor = Math.min(a.mor, 10); B.log.push({ t: G.t, msg: `${a.ldr} 거듭 물러나다 무너짐` }); rout(G, a, B, 1.5); return true; }
    const m = menOf(a), L = m * C.out, S = m * C.lag; takeLoss(a, L + S); book(G, a, L, 'withdraw', B); G.sides[a.side].lost += L + S;
    a.strag = (a.strag || 0) + S; for (const z of [a.lossD, G.sides[a.side].lossD, B && B.s[a.side].lossD]) if (z) z.strag += S;
    if (B) { B.s[a.side].lost += L + S; B.log.push({ t: G.t, msg: `${a.ldr} ${C.avoid ? '회전을 피함' : '퇴각'} (잃음 −${Math.round(L).toLocaleString()} · 뒤처짐 −${Math.round(S).toLocaleString()})` }); a.avoid = { x: B.x, y: B.y, t: G.t + 72 }; }
    a.wdL = { t: G.t, out: L, lag: S }; a.mor = C.avoid ? Math.max(Math.min(a.mor, 40), a.mor - C.mor) : Math.max(5, a.mor - C.mor); a.fat = Math.min(100, a.fat + (C.avoid ? 4 : 7));
    a.wdT = G.t + (C.avoid ? 12 + 6 * Math.min(C.n, 2) : 12); // 거듭 피한 군세는 행군 대형을 갖추어 한동안 다시 붙잡히지 않는다
    return true;
  }
  function endBattles(G) {
    for (const B of G.battles) {
      if (B.over) continue;
      const s1 = inBattle(G, B, 1), s2 = inBattle(G, B, 2);
      if (s1.length && s2.length) continue;
      B.over = true; B.t1 = G.t; B.winner = s1.length ? 1 : s2.length ? 2 : 0;
      for (const a of [...s1, ...s2]) { a.bat = -1; a.st = a.inPl >= 0 ? 'garrison' : 'idle'; a.dis = G.t + 3; if (a.ord === 'assault' && B.assault >= 0) { a.st = 'siege'; a.siege = B.assault; a.ord = 'siege'; } else if (a.sgWas >= 0) { const p = G.places[a.sgWas]; if (B.winner === a.side && p.side !== a.side && defenders(G, p).length && hyp(a.x - p.x, a.y - p.y) < 4) { a.path = null; a.prog = 0; a.st = 'siege'; a.siege = p.id; a.ord = 'siege'; } } /* 성 밖의 싸움에 이긴 포위군은 도로 에워싼다 */ a.sgWas = -1; }
      if (B.assault >= 0) {
        const p = G.places[B.assault];
        if (B.winner && B.winner !== p.side && !defenders(G, p).length) capture(G, p, B.winner, '강습으로 함락');
        else if (B.winner === p.side) { for (const a of G.armies) if (!a.dead && a.siege === p.id && a.side !== p.side) a.ord = 'siege'; }
      }
      // 사기·전의
      const W = B.winner, Lz = W ? 3 - W : 0;
      if (W) {
        const sm = G.sides[Lz]; const cur = Math.max(1, sideMen(G, Lz) + B.s[Lz].lost);
        let shock = clamp(100 * B.s[Lz].lost / cur * 1.3 + (B.s[Lz].men0 > 15000 ? 4 : Math.min(1, B.s[Lz].lost / 600)), 0.1, 25); // 작은 접전은 전의를 거의 흔들지 않는다
        if (B.assault >= 0 && Lz !== B.def) shock *= 0.5;          // 강습 실패는 패주만큼 아프지 않다
        shock *= (G.sc.grit && G.sc.grit[Lz]) || 1;
        sm.adj -= shock; G.sides[W].adj += shock * 0.4; G.sides[W].won++; sm.lostB++; B.shock = shock;
        for (const a of (W === 1 ? s1 : s2)) a.mor = Math.min(100, a.mor + 8);
      }
      G.done.push(B);
      const big = B.s[1].men0 + B.s[2].men0 > 12000;
      say(G, `${B.nm} 끝: ${W ? G.sc.sides[W].nm + ' 승리' : '양군 물러남'} (손실 ${G.sc.sides[1].nm} ${Math.round(B.s[1].lost).toLocaleString()} · ${G.sc.sides[2].nm} ${Math.round(B.s[2].lost).toLocaleString()})`, { kind: 'battle', x: B.x, y: B.y, big });
      if (G.sc.onBattleEnd) G.sc.onBattleEnd(G, B);
    }
    G.battles = G.battles.filter(B => !B.over);
  }
  const sideMen = (G, s) => G.armies.reduce((t, a) => t + (a.dead || a.side !== s ? 0 : menOf(a)), 0);

  /* ---------------- 공성 ---------------- */
  function assault(G, a) {
    if (a.siege < 0) return false; const p = G.places[a.siege]; const defs = defenders(G, p); if (!defs.length) return false;
    // 같은 성을 둘러싼 아군 모두가 함께 성벽에 오른다
    const atk = G.armies.filter(b => !b.dead && b.side === a.side && b.siege === p.id && b.bat < 0 && b.st !== 'rout');
    const B = startBattle(G, defs[0], a.side, [...atk, ...defs], `${p.nm} 강습`); B.assault = p.id; B.def = p.side; B.tb = 1;
    for (const b of atk) b.ord = 'assault';
    return true;
  }
  /* 에움(ring): 성을 빈틈없이 두른 정도 0~1. 성이 크고 성안 군사가 많을수록 많은 병력이 든다.
     付城은 틈을 메우고, 바다·호수에 닿은 성은 포위한 쪽이 그 물길의 포구를 쥐지 못하면 물 쪽이 열려 있으며, 바깥의 구원군이 가까우면 포위군이 등 뒤를 막느라 틈이 난다 */
  const siegeNeed = (p, dm) => 1500 + 0.25 * Math.min(roomOf(p), 40000) + 1.2 * dm;
  function waterOf(G, p) {
    if (p._wt !== undefined) return p._wt; let r = null, bd = 3; const seen = new Set(), P = G.M;
    for (const W of G.adj.wl) { const C = W.ch; if (seen.has(W)) continue; seen.add(W);
      for (const l of W.legs) for (const q of l.pts) { const d = hyp(q[0] - p.x, q[1] - p.y); if (d < bd) { bd = d; r = C; } }
      for (const v of [C.v[W.i], C.v[W.j], ...W.mid]) if (v >= 0) { const d = hyp(P.vx[v] - p.x, P.vy[v] - p.y); if (d < bd) { bd = d; r = C; } } }
    Object.defineProperty(p, '_wt', { value: r, writable: true, enumerable: false }); return r;
  }
  function waterOpen(G, p, side) {
    const C = waterOf(G, p); if (!C) return 0; const vs = new Set(C.v);
    for (const q of G.places) if (q.side === side && q.v !== p.v && vs.has(q.v) && hyp(q.x - p.x, q.y - p.y) < 40) return 0; // 가까운 포구를 쥐고 물길을 막는다
    return C.k === 'r' ? 0.1 : 0.25;
  }
  function ringOf(G, p, bes, defs) {
    const bm = bes.reduce((t, a) => t + menOf(a), 0), dm = defs.reduce((t, a) => t + menOf(a), 0), tk = p.sg.tsuke || 0, need = siegeNeed(p, dm), wo = waterOpen(G, p, bes[0].side) * (1 - 0.4 * tk);
    let fs = 0, bs = 1; for (const b of bes) bs += strength(G, b); for (const a of G.armies) if (!a.dead && a.side === p.side && a.inPl < 0 && a.st !== 'rout' && !a.passive && !a.waver && hyp(a.x - p.x, a.y - p.y) < 18) fs += strength(G, a);
    const rl = 0.3 * clamp(fs / bs, 0, 1) * (1 - 0.6 * tk);
    return { ring: clamp(Math.min(1, bm / need + 0.5 * tk) - wo - rl, 0.05, 1), need, wo, rl, bm };
  }
  // 성 가까이(3.5~9km)까지 와 있는 바깥의 병량: 아군 보급망이 닿으면 그 닿는 비율
  function outLine(G, p, wo) {
    const R = G.supR && G.supR[p.side], M = G.M; let e = 0; if (!R) return 0;
    const cx = Math.floor(p.x / 4), cy = Math.floor(p.y / 4);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const L = M.vg.get((cx + i) * 4096 + cy + j); if (L) for (const v of L) { const d = hyp(M.vx[v] - p.x, M.vy[v] - p.y); if (d > 3.5 && d < 9 && isFinite(R.dist[v])) e = Math.max(e, supEff(R.dist[v])); } }
    if (wo >= 0.2) { const vs = new Set(waterOf(G, p).v); if (G.places.some(q => q.side === p.side && q !== p && !q.sg && vs.has(q.v) && SUP_OUT[q.kind])) e = Math.max(e, 0.7); }
    return e;
  }
  function siegeHour(G) {
    for (const p of G.places) {
      if (p.kind !== 'castle' && p.kind !== 'fort') continue;
      const defs = defenders(G, p), bes = G.armies.filter(a => !a.dead && a.siege === p.id && a.side !== p.side && a.st === 'siege' && hyp(a.x - p.x, a.y - p.y) < 4);
      if (!bes.length || !defs.length) {
        // 성 밖에서 싸우는 동안에는 포위가 이어지는 것으로 본다. 풀리면 무너진 성벽은 조금씩 고친다
        if (p.sg && !bes.length && !G.armies.some(a => !a.dead && a.bat >= 0 && a.sgWas === p.id)) { p.wreck = { b: p.sg.breach, t: G.t }; p.sg = null; for (const a of defs) a.raid = false; }
        continue;
      }
      const fresh = !p.sg;
      if (fresh) p.sg = { side: bes[0].side, t0: G.t, breach: p.wreck ? Math.max(0, p.wreck.b - (G.t - p.wreck.t) / 24 * 0.02) : 0, tsuke: 0, ring: 0, alert: 0, fed: false, net: 0, line: 0 };
      const bm = bes.reduce((t, a) => t + menOf(a), 0), dm = defs.reduce((t, a) => t + menOf(a), 0);
      // 付城: 성 둘레에 맞은편 성과 목책을 둘러 쌓는다. 쌓을수록 몰래 드는 병량이 끊기고, 바깥에서 오는 구원군도 막는다
      if (bes.some(a => a.tsuke)) p.sg.tsuke = clamp((p.sg.tsuke || 0) + 0.07 * clamp(bm / (dm * 3 + 2000), 0.3, 1.5) * (bes.some(a => HAS(a, '築')) ? 1.5 : 1) / 24, 0, 1);
      const tk = p.sg.tsuke || 0;
      for (const a of bes) if (a.tsuke) a.ent = Math.max(a.ent, 0.8 * tk);
      const O = ringOf(G, p, bes, defs); Object.assign(p.sg, { ring: O.ring, need: O.need, wo: O.wo, rl: O.rl }); p.sg.alert = Math.max(0, (p.sg.alert || 0) - 0.3 / 24);
      if (fresh || G.t % 6 === 0) p.sg.line = outLine(G, p, O.wo);
      if (fresh) { p.sg.shut = O.ring >= 0.9; say(G, `${p.nm} 포위됨 — ${p.sg.shut ? '빈틈없이 에워쌌습니다. 병량길이 끊겼습니다' : `에움 ${Math.round(O.ring * 100)}%. 틈으로 병량이 드나듭니다`}`, { kind: 'siege', x: p.x, y: p.y, side: p.side }); }
      else if (!p.sg.shut && O.ring >= 0.93) { p.sg.shut = true; say(G, `${p.nm}: 에움이 닫혔습니다 — 성안으로 드는 병량이 끊깁니다`, { kind: 'siege', x: p.x, y: p.y, side: p.side }); }
      else if (p.sg.shut && O.ring < 0.8) { p.sg.shut = false; say(G, `${p.nm}: 포위에 틈이 생겼습니다${O.rl > 0.05 ? ' (바깥의 구원군을 막느라 손이 모자랍니다)' : ''} — 병량이 다시 드나듭니다`, { kind: 'siege', x: p.x, y: p.y, side: p.side }); }
      // 병량: 성안 사람 수에 비례해 줄고, 틈만큼 들어온다. 바깥까지 아군의 수송이 닿으면 많이, 아니면 둘레 마을에서 몰래 조금
      const base = Math.max(1500, p.cap || 3000), use = dm / base * (tk > 0.6 ? 1.2 : 1), get = Math.min((1 - O.ring) * (p.sg.line > 0 ? 2.2 * p.sg.line : 0.45) * dm / base, dm / base + 1.5);
      p.sg.net = get - use; p.sg.fed = get >= use * 0.9;
      p.food = Math.min(Math.max(p.food0, p.food), p.food + p.sg.net / 24);
      // 포격: 대포가 있으면 성벽이 무너진다
      let sgp = 0; for (const a of bes) for (const k in a.units) if (G.ut[k] && G.ut[k].sg) sgp += a.units[k] * G.ut[k].sg;
      // 하루에 무너지는 몫: 에워싼 병력의 비(땅굴·해자 메우기·불화살)와 대포. 성벽이 높을수록 더디다.
      // 대포 없이 성벽을 허무는 것은 몇 달 걸리는 일이다 (대부분의 성은 굶겨서 떨어뜨렸다)
      const ratio = clamp(bm / (dm + 300), 0.3, 5);
      let day = (0.025 * ratio + sgp / 5000) / (1 + p.walls * 0.8 + (p.steep || 0) * 1.5) * (G.sc.sgK || 1);
      if (bes.some(a => a.watch)) day *= 0.85; if (bes.some(a => HAS(a, '攻'))) day *= 1.4; if (defs.some(a => HAS(a, '築'))) day *= 0.75;
      const was = p.sg.breach; p.sg.breach = clamp(p.sg.breach + day / 24, 0, 1);
      if (was < 1 && p.sg.breach >= 1) say(G, `${p.nm}: 성벽과 성문이 무너졌습니다`, { kind: 'siege', x: p.x, y: p.y, side: p.side });
      const br = p.sg.breach;
      for (const a of defs) a.mor = Math.max(0, a.mor - (p.food <= 0 ? 1.2 : 0.02) - (br > 0.5 ? 0.45 * ((br - 0.5) / 0.5) ** 2 : 0));
      // 여섯 시간마다 항복을 따진다: 굶주림, 무너진 성벽, 꺾인 기세
      if (G.t % 6 === 0) {
        let mm = 0; for (const a of defs) mm += a.mor * menOf(a); mm /= Math.max(1, dm);
        let ch = 0;
        if (p.food <= 0) ch = Math.max(ch, 0.3 + (-p.food) * 0.05);
        if (br >= 1) ch = Math.max(ch, bm > dm * 3 ? 0.45 : mm < 35 ? 0.35 : 0.08);
        if (mm < 15) ch = Math.max(ch, 0.5);
        if (ch > 0 && G.rng() < ch) { surrender(G, p, bes[0].side); continue; }
      }
    }
  }
  /* 야습(夜襲): 성안의 날랜 군사 한 무리가 밤에 성문을 나서 포위군 한 진을 치고 돌아온다.
     가망은 이끄는 장수의 무용·지략과 성향, 포위군 장수의 지략, 진지와 付城, 야간 경계, 날씨, 앞서 친 횟수에 달렸다 */
  const RAID_H = 2;
  function raidPlan(G, p, L) {
    if (!p.sg || !L.length) return null; const bes = G.armies.filter(b => !b.dead && b.siege === p.id && b.st === 'siege' && b.side !== p.side); if (!bes.length) return null;
    const n = Math.min(3000, L.reduce((t, a) => t + menOf(a) * 0.35, 0)), lead = L.reduce((x, y) => AB(y).w + AB(y).i * 0.5 > AB(x).w + AB(x).i * 0.5 ? y : x), o = AB(lead);
    const tgt = bes.reduce((x, y) => { const f = b => strength(G, b) * (1 + b.ent) * (b.watch ? 1.5 : 1); return f(y) < f(x) ? y : x; }), e = AB(tgt), w = wxAt(G, p.x, p.y);
    let c = 0.44 + (o.w - 60) / 250 + (o.i - e.i) / 300 + ({ bold: 0.04, rash: 0.02, cautious: -0.03 }[o.per] || 0) + (HAS(lead, '伏') || HAS(lead, '謀') ? 0.06 : 0) - (HAS(tgt, '謀') || HAS(tgt, '伏') ? 0.06 : 0);
    c += tgt.fat / 500 + (lead.mor - 60) / 300 + (w.fog > 0.3 ? 0.08 : 0) + (w.rain || w.snow ? 0.05 : 0) + (w.wind > 0.8 ? 0.04 : 0);
    c -= 0.2 * (p.sg.tsuke || 0) + 0.12 * Math.min(1, tgt.ent) + (tgt.watch ? 0.18 : 0) + 0.1 * (p.sg.alert || 0) + (n > 1500 ? 0.05 : 0);
    return { n, lead, tgt, c: clamp(c, 0.05, 0.85) };
  }
  function raidGo(G, p, L) {
    const R = raidPlan(G, p, L); if (!R) return null; const { n, lead, tgt, c } = R, m = L.reduce((t, a) => t + menOf(a), 0), dry = !(wxAt(G, p.x, p.y).rain || wxAt(G, p.x, p.y).snow), r = G.rng();
    const ok = r < c ? 2 : r < c + 0.22 ? 1 : 0, S = p.sg, tm = menOf(tgt);
    const hit = ok === 2 ? Math.min(n * (0.35 + 0.45 * G.rng()), tm * 0.08) : Math.min(n * 0.06, tm * 0.02), own = n * (ok === 2 ? 0.04 + 0.05 * G.rng() : ok === 1 ? 0.07 : 0.18 + 0.14 * G.rng());
    takeLoss(tgt, hit); book(G, tgt, hit, 'fight'); G.sides[tgt.side].lost += hit; G.sides[p.side].kills += hit;
    for (const a of L) { const l = own * menOf(a) / Math.max(1, m); takeLoss(a, l); book(G, a, l, ok ? 'withdraw' : 'pursuit'); a.fat = Math.min(100, a.fat + 12); a.mor = clamp(a.mor + (ok === 2 ? 7 : ok ? 0 : -6), 0, 100); a.raid = false; }
    G.sides[p.side].lost += own; G.sides[tgt.side].kills += own;
    const did = [];
    if (ok === 2) {
      tgt.mor = Math.max(0, tgt.mor - 8 - 6 * G.rng()); tgt.fat = Math.min(100, tgt.fat + 10); for (const b of G.armies) if (!b.dead && b !== tgt && b.siege === p.id && b.st === 'siege') b.mor = Math.max(0, b.mor - 3);
      if (S.breach > 0.02) { S.breach = Math.max(0, S.breach - 0.05 - 0.07 * G.rng()); did.push('허물던 성벽을 되막고'); }
      if (S.tsuke > 0.02) { S.tsuke = Math.max(0, S.tsuke - (dry ? 0.1 + 0.12 * G.rng() : 0.05)); did.push('목책을 헐고'); }
      tgt.food = Math.max(0, tgt.food - (dry ? 1.5 + 2.5 * G.rng() : 0.5)); did.push(dry ? '짐바리에 불을 놓고' : '짐바리를 흩고'); if (p.food < p.food0) p.food = Math.min(p.food0, p.food + 1);
    }
    for (const a of defenders(G, p)) if (!L.includes(a)) a.mor = clamp(a.mor + (ok === 2 ? 4 : ok ? 0 : -3), 0, 100);
    S.alert = Math.min(3, (S.alert || 0) + (ok === 2 ? 1.2 : 1.5)); p.raidT = G.t + 40;
    (G.raids = G.raids || []).push({ t: G.t, nm: p.nm, side: p.side, ldr: lead.ldr, foe: tgt.ldr, n: Math.round(n), hit: Math.round(hit), own: Math.round(own), ok });
    say(G, `${p.nm} 야습: ${lead.ldr}의 군사 약 ${rnd100(n)}명이 ${tgt.ldr}의 진을 쳤습니다 — ${ok === 2 ? `${did.join(' ')} 돌아왔습니다` : ok ? '경계가 풀리지 않아 곧 물러났습니다' : '기다리던 포위군에게 막혀 크게 잃었습니다'} (성 쪽 −${Math.round(own).toLocaleString()} · 포위군 −${Math.round(hit).toLocaleString()})`, { kind: 'siege', x: p.x, y: p.y, big: false });
    // 진이 무너질 만큼 기세가 꺾인 군세는 에움을 풀고 물러난다
    if (ok === 2 && tgt.mor < 18 && !tgt.passive) { say(G, `${tgt.ldr}의 진이 어지러워져 ${p.nm}의 에움에서 물러납니다`, { kind: 'siege', side: tgt.side, x: tgt.x, y: tgt.y }); tgt.siege = -1; tgt.tsuke = false; retreatTo(G, tgt, null, true, true); }
    if (menOf(tgt) < 120) destroy(G, tgt, '흩어졌습니다'); for (const a of L) if (!a.dead && menOf(a) < 120) destroy(G, a, '흩어졌습니다');
    return { ok, c };
  }
  function raidHour(G) {
    for (const p of G.places) { if (!p.sg || hourOf(G) !== RAID_H) continue; const L = defenders(G, p).filter(a => a.raid && a.bat < 0 && a.mor >= 25); if (L.length && G.t >= (p.raidT || 0)) raidGo(G, p, L); }
    for (const a of G.armies) { if (a.dead) continue;
      if (a.raid && (a.inPl < 0 || !G.places[a.inPl].sg)) a.raid = false;
      if (a.watch && a.bat < 0 && a.st !== 'siege') a.watch = false;
      // 성안과 에움의 군사도 쉰다. 야간 경계를 서면 도리어 조금씩 지친다
      if (a.bat < 0 && a.inPl >= 0) a.fat = Math.max(0, a.fat - 1.5); else if (a.bat < 0 && a.st === 'siege') a.fat = a.watch ? Math.min(60, a.fat + 0.12) : Math.max(0, a.fat - 1); }
  }
  // 조략(調略): 성 안의 장수에게 사자를 보내 성을 내놓게 한다. 지략 대 의리, 병량, 무너진 성벽, 진영의 전의
  function chouChance(G, a, p) {
    const defs = defenders(G, p); if (!defs.length || !p.sg) return 0;
    const ldr = defs.slice().sort((x, y) => menOf(y) - menOf(x))[0], d = AB(ldr), me = AB(a), S = G.sides[p.side];
    const bm = G.armies.filter(b => !b.dead && b.siege === p.id && b.side === a.side).reduce((t, b) => t + menOf(b), 0), dm = defs.reduce((t, b) => t + menOf(b), 0);
    let c = -0.04 + (me.i - 50) / 300 - (d.loy - 60) / 150;
    c += (1 - clamp(p.food / Math.max(1, p.food0), 0, 1)) * 0.32 + (p.food <= 0 ? 0.25 : 0);
    c += p.sg.breach * 0.2 + (p.sg.tsuke || 0) * 0.08 + clamp((100 - S.will) / 250, -0.1, 0.25) + clamp((bm / Math.max(1, dm) - 2) / 30, 0, 0.1);
    if (HAS(a, '謀')) c *= 1.4; if (p.vp >= 8) c *= 0.35; else if (p.vp >= 5) c *= 0.55; if (ldr.hq) c *= 0.4;
    c *= clamp(3000 / Math.max(1, dm), 0.25, 1); // 큰 군세가 든 성은 쉽게 내놓지 않는다
    return clamp(c, 0, 0.85);
  }
  function persuadeCastle(G, a, p) {
    if (!p || !p.sg || a.side === p.side) return { ok: false, msg: '포위한 성이 아닙니다' };
    if (G.t < (p.chouT || 0)) return { ok: false, msg: `${p.nm}: 앞서 보낸 사자가 돌아온 지 얼마 안 됩니다 (${p.chouT - G.t}시간 뒤 다시)` };
    const c = chouChance(G, a, p); p.chouT = G.t + 48;
    if (G.rng() < c) {
      // 개성(開城): 성을 넘기고 수비병은 무기를 들고 아군 성으로 물러난다 (일부는 흩어진다)
      const defs = defenders(G, p);
      for (const b of defs) { const L = menOf(b) * 0.25; takeLoss(b, L); book(G, b, L, 'scatter'); G.sides[b.side].lost += L; b.mor = Math.max(10, b.mor - 15); }
      capture(G, p, a.side, '조략에 응해 성을 내놓음');
      for (const b of defs) { if (b.dead) continue; b.inPl = -1; b.st = 'idle'; b.truce = a.side; b.truceT = G.t + 24; retreatTo(G, b); if (menOf(b) < 300) destroy(G, b, '흩어졌습니다'); } return { ok: true, msg: `${p.nm}: 성주가 사자의 말에 응했습니다 — 성을 넘겨받습니다` };
    }
    for (const b of defenders(G, p)) b.mor = Math.min(100, b.mor + 3);
    say(G, `${p.nm}: 성주가 사자를 돌려보냈습니다 (가망 ${Math.round(c * 100)}%였음)`, { kind: 'siege', side: a.side, x: p.x, y: p.y });
    return { ok: false, msg: `${p.nm}: 성주가 사자를 돌려보냈습니다 — 이틀 뒤 다시 보낼 수 있습니다` };
  }
  function surrender(G, p, side) {
    const defs = defenders(G, p); let men = 0; for (const a of defs) { men += menOf(a); destroy(G, a, '성문을 열고 항복했습니다'); }
    capture(G, p, side, '개성 항복');
  }
  function capture(G, p, side, why) {
    const old = p.side; if (old === side) return;
    if (p.sg) p.wreck = { b: p.sg.breach, t: G.t }; p.side = side; p.sg = null; p.hold = 0; p.capT = G.t;
    if (p.kind === 'castle') p.food = Math.max(p.food, 8);
    for (const a of G.armies) if (!a.dead && a.siege === p.id) { a.siege = -1; a.tsuke = false; if (a.st === 'siege') a.st = 'idle'; a.ord = 'hold'; }
    say(G, `${p.nm}${p.kj ? ' (' + p.kj + ')' : ''}: ${G.sc.sides[side].nm} 손에 (${why})`, { kind: 'place', side, x: p.x, y: p.y, big: p.vp >= 5 });
    if (G.sc.onCapture) G.sc.onCapture(G, p, old);
  }
  // 수비가 없는 거점은 적 군세가 머물면 넘어간다
  const CAP_R = 3.5;
  function captureHour(G) {
    for (const p of G.places) {
      if (defenders(G, p).length) { p.hold = 0; continue; }
      const major = p.vp >= 5 || p.big; // 도읍·큰 성은 직접 들어가 머물러야 한다
      const here = G.armies.filter(a => fieldOK(a) && hyp(a.x - p.x, a.y - p.y) < (major ? 2.2 : CAP_R) && a.bat < 0);
      const foe = here.filter(a => a.side !== p.side && !(a.truce && a.truce === p.side) && !a.passive), fr = here.filter(a => a.side === p.side);
      if (foe.length && !fr.length) { p.hold++; const need = major ? 3 : p.kind === 'castle' ? 2 : 1; if (p.hold >= need) capture(G, p, foe[0].side, p.kind === 'castle' ? '빈 성에 입성' : '점령'); }
      else p.hold = 0;
    }
    if (G.t % 6 === 0 && G.t > 72) yieldIsolated(G);
  }
  // 지킬 군세도 없고 구원도 멀면, 적이 휩쓴 땅의 빈 성·마을은 사자를 보내 성문을 연다
  function yieldIsolated(G) {
    const field = G.armies.filter(a => (fieldOK(a) && !a.passive && a.bat < 0) || (!a.dead && a.inPl >= 0));
    for (const p of G.places) {
      if (p.sg || p.vp >= 5 || p.big || defenders(G, p).length) continue; // 도읍·큰 성은 직접 들어가야 한다
      let eS = 0, fS = 0, eD = 1e9, fD = 1e9, taker = null;
      for (const a of field) {
        if (a.truce && a.truce === p.side) continue;
        const d = hyp(a.x - p.x, a.y - p.y); if (d > 30) continue;
        const m = menOf(a);
        if (a.side === p.side) { fS += m; fD = Math.min(fD, d); }
        else if (a.inPl < 0) { eS += m; if (d < eD) { eD = d; taker = a; } }
      }
      if (!taker || eD > 16 || fD < 22) continue;
      if (eS < 1500 || eS < fS * 2.5) continue;
      // 큰 성일수록 버틴다: 여섯 시간마다 조금씩
      const ch = (p.kind === 'castle' ? 0.25 / (1 + p.walls * 0.5) : 0.3) / (1 + p.vp * 0.25);
      if (G.rng() < ch) capture(G, p, taker.side, p.kind === 'castle' ? '성주가 성문을 열고 귀순' : '귀순');
    }
  }

  /* ---------------- 병량과 휴식 (하루 한 번) ---------------- */
  /* ---------------- 보급망 ----------------
     거점(성·항구·마을·보루)마다 하루에 내보낼 수 있는 병량이 있다 (석고·거점 크기에 비례).
     병량은 수송대(짐말·수레·배)가 길을 따라 나른다. 날수가 길수록 수송대가 먹고 흘리는 몫이 커서 닿는 양이 준다.
     길마다 하루에 지나갈 수 있는 양(cap)이 있고, 같은 길을 쓰는 군세들은 그 몫을 나눈다.
     적 군세 둘레 3.5km와 적의 성·마을은 수송대가 지나가지 못한다. 강배와 바닷배는 덜 줄어든다. */
  const SUP_OUT = { castle: [20000, 6000], port: [15000, 5000], town: [8000, 3000], fort: [3000, 0] };
  const SUP_DAYS = 4.5;   // 수송대가 닿는 한계 (줄어드는 몫으로 따진 날수)
  const SUP_LOSS = 0.16;  // 하루 수송에 줄어드는 몫
  const RATION = 0.005;   // 1인 하루 5합 (석)
  const SUP_R = { castle: 1, port: 1, town: 1, fort: 1 }; // 보급 거점이 되는 종류 (옛 이름 유지)
  function supOut(G, p) {
    const o = SUP_OUT[p.kind]; if (!o || (p.capT && G.t - p.capT < 72)) return 0; // 막 빼앗은 곳은 사흘 동안 아직 거두지 못한다
    let v = (p.out != null ? p.out : o[0] + o[1] * Math.min(p.vp || 0, 8)) * ((G.sc.supK && G.sc.supK[p.side]) || 1);
    return Math.round(v * seasonSup(wxAt(G, p.x, p.y)));
  }
  // 계절·날씨: 수송대 속도 (장마·눈은 느리다)
  function seasonSup(w) { return w.snow ? (w.heavy ? 0.45 : 0.6) : w.rain ? (w.heavy ? 0.65 : 0.8) : 1 - 0.1 * w.mud; }
  /* 수송 한 구간: day 걸리는 날, w 줄어드는 몫의 배율 (배는 짐바리보다 덜 먹고 덜 흘린다).
     강배는 내려갈 때 빠르고 거슬러 오를 때는 끌고 간다. 큰물이면 강을 거의 못 쓰고, 북쪽 바다는 겨울에 거의 닫힌다 */
  function supLeg(G, k) {
    const A = G.adj, c = A.cls[k], L = A.len[k], w = wxV(G, A.to[k]), bad = w.rain || w.snow;
    if (c === 4) return [L / ROADS.w.cv + 0.6 + A.wait[k] / 24 + (w.wind > 0.8 ? 1 : 0), 0.3];   // 배: 싣고 부리는 데 하루 남짓, 줄어드는 몫은 적다
    if (c === 5) return [(L / (A.up[k] ? 14 : 40) + 0.4) * (w.flood ? 3 : bad ? 1.15 : 1), 0.4];
    if (c === 6) { const m = seasonM(G), H = A.wl[A.wi[k]].ch; return [(L / 55 + 0.6) * (w.flood ? 1.8 : bad ? 1.3 : 1) * (H.n && (m >= 10 || m <= 1) ? 3 : 1), 0.4]; }
    if (c === 3) return [0.35 + L / 40, 1];
    return [L / (ROADS[(c === 2 ? 'm' : 's') + A.ter[k]].cv * seasonSup(w)), 1];
  }
  // 물길 한 구간이 막혔나: 강은 가운데 나루 하나라도 적에게 막히면 끊기고, 바다는 적 포구 앞을 멀리 돌아간다
  function legShut(G, k, blk) { const A = G.adj, i = A.wi[k]; if (i < 0 || !blk) return 1; let n = 0; const W = A.wl[i]; for (const v of W.mid) if (blk[v]) n++; return !n ? 1 : W.ch.k === 'r' ? Infinity : 1 + 0.35 * n; }
  // 성의 견제: 수비대가 버틴 적 성의 둘레를 지나는 짐바리는 습격으로 줄어든다. 줄어드는 몫을 수송 날수로 바꾸어 더하므로, 짐은 성을 멀리 돌아가려 한다
  function supCostFn(G, blk) { const hz = blk && blk.hz, A = G.adj; return k => { const [d, w] = supLeg(G, k), c = d * w * (A.wi[k] >= 0 ? legShut(G, k, blk) : 1); return hz && A.cls[k] < 4 && hz[A.to[k]] ? c + A.len[k] * hz[A.to[k]] / SUP_LOSS : c; }; }
  /* 성마다 누르는 둘레 (4~10km)와 세기. 수비대가 많을수록 넓고 세다. 아군 야전군이 곁에서 수비대를 묶어 두면(감시·포위) 풀린다
     hz: 1km 지나는 데 줄어드는 몫, hp: 누르는 거점 */
  function castleGrip(G, p, s) {
    if (p.side !== 3 - s || p.sg || p.kind === 'pass') return null; let m = 0, gs = 0, f = 0;
    for (const a of G.armies) if (!a.dead && a.inPl === p.id && !a.passive && !a.waver) { m += menOf(a); gs += strength(G, a); }
    if (m < 150) return null; const r = clamp(3 + Math.sqrt(m) / 9, 4, 10);
    for (const a of G.armies) if (!a.dead && a.side === s && a.inPl < 0 && a.st !== 'rout' && !a.passive && !a.waver && hyp(a.x - p.x, a.y - p.y) < r + 2) f += strength(G, a);
    const q = 0.065 * clamp(Math.sqrt(m / 2500), 0.2, 1.3) * clamp(1.25 - f / Math.max(1, gs), 0, 1); return { m, gs, r, q };
  }
  function castleHaz(G, s, blk) {
    const M = G.M, hz = new Float32Array(M.nv), hp = new Int16Array(M.nv).fill(-1);
    for (const p of G.places) {
      const g = castleGrip(G, p, s); if (!g || g.q <= 0) continue; const R = Math.ceil(g.r / 4) + 1, cx = Math.floor(p.x / 4), cy = Math.floor(p.y / 4);
      for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) { const L = M.vg.get((cx + dx) * 4096 + cy + dy); if (L) for (const i of L) { const d = hyp(M.vx[i] - p.x, M.vy[i] - p.y); if (d < g.r) { const v = g.q * (1 - 0.5 * d / g.r); if (hp[i] < 0 || v > hz[i]) hp[i] = p.id; hz[i] += v; } } }
    }
    blk.hz = hz; blk.hp = hp; return blk;
  }
  // 구간이 쓰는 그릇: 길은 그 길, 강은 강 전체, 배는 싣고 부리는 두 포구. [열쇠, 하루 통행량, 이름]
  function supRes(G, k, cache) {
    let r = cache && cache.get(k); if (r) return r;
    const A = G.adj, i = A.wi[k], w = wxV(G, A.to[k]), f = seasonSup(w);
    if (i < 0) { const R = roadOf(G, k); r = [[k, R.cap * f, R.nm]]; }
    else {
      const W = A.wl[i], H = W.ch, fl = w.flood ? 0.4 : 1; r = [];
      if (H.k === 'r') r.push([1e7 + H.id, H.cap * fl, H.nm]);
      else for (const j of [W.i, W.j]) { const v = H.v[j], p = G.places.find(p => (p.v === v || hyp(p.x - G.M.vx[v], p.y - G.M.vy[v]) < 3)); r.push([2e7 + v, (p && p.kind === 'port' ? 90000 : p && p.vp >= 5 ? 70000 : H.k === 'l' ? 40000 : 36000) * fl * (f < 1 ? 0.8 : 1), H.p[j][0] + ' 포구']); }
    }
    if (cache) cache.set(k, r); return r;
  }
  // 수송대가 지나가지 못하는 꼭짓점: 적 군세 둘레, 적의 거점
  function supBlock(G, s) {
    const blk = enemyBlock(G, s, 3.5), M = G.M;
    for (const p of G.places) if (p.side && p.side !== s && p.kind !== 'pass') {
      const L = M.vg.get(Math.floor(p.x / 4) * 4096 + Math.floor(p.y / 4)); blk[p.v] = 1;
      if (L) for (const i of L) if (hyp(M.vx[i] - p.x, M.vy[i] - p.y) < 1.5) blk[i] = 1;
    }
    return blk;
  }
  function supply(G) {
    G.supR = G.supR || {};
    for (const s of [1, 2]) {
      const blk = castleHaz(G, s, supBlock(G, s)), srcs = [], src = new Map();
      for (const p of G.places) if (p.side === s && SUP_OUT[p.kind] && !p.sg && !blk[p.v]) { srcs.push([p.v, 0]); if (!src.has(p.v) || supOut(G, p) > supOut(G, G.places[src.get(p.v)])) src.set(p.v, p.id); }
      const r = dij(G, srcs, { side: s, sup: true, block: blk, cost: supCostFn(G, blk), max: SUP_DAYS });
      const r0 = dij(G, srcs, { side: s, sup: true, cost: supCostFn(G), max: SUP_DAYS });
      const ok = new Uint8Array(G.M.nv); for (let i = 0; i < G.M.nv; i++) if (r.dist[i] <= SUP_DAYS) ok[i] = 1;
      G.sup[s] = ok; G._rear = null; G.supR[s] = { dist: r.dist, prev: r.prev, src, dist0: r0.dist, blk, t: G.t, max: SUP_DAYS };
    }
  }
  const supEff = d => clamp(1 - SUP_LOSS * d, 0, 1);
  // 현지 조달: 보급선 밖에서 하루에 되찾는 병량 (작은 군세일수록, 정무가 높을수록 잘 거둔다. 산속은 거둘 것이 적다. 농번기 전에는 거둘 것이 적다)
  function forage(G, a) { const m = menOf(a); return (0.2 + 0.36 * clamp((15000 - m) / 10000, 0, 1)) * (G.M.ve[a.v] >= 350 ? 0.7 : 1) * (HAS(a, '政') ? 1.4 : 1) * (1 + (AB(a).p - 50) / 250) * forageSeason(G); }
  function forageSeason(G) { const m = seasonM(G); return m >= 8 && m <= 10 ? 1.3 : m >= 3 && m <= 5 ? 0.75 : m === 12 || m <= 1 ? 0.8 : 1; }
  // 계절의 달 (음력). 음력표가 없으면 양력 달에서 한 달을 뺀 값으로 어림한다
  function seasonM(G) { const L = lunarOf(G.sc, G.t); if (L) return L.m; const d = dateOf(G.sc, G.t); return ((d.getUTCMonth() + 11) % 12) || 12; }
  // 군세 바로 둘레(4km)는 맞붙은 적이 있어도 뒤로 병량이 들어온다
  function supOpen(G, a, blk) {
    const s = a.side, M = G.M, b2 = Object.assign(blk.slice(), { hz: blk.hz, hp: blk.hp }), R = 2, cx = Math.floor(a.x / 4), cy = Math.floor(a.y / 4);
    for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) { const V = M.vg.get((cx + dx) * 4096 + cy + dy); if (V) for (const i of V) if (hyp(M.vx[i] - a.x, M.vy[i] - a.y) < 4) b2[i] = 0; }
    for (const p of G.places) if (p.side && p.side !== s && p.kind !== 'pass') b2[p.v] = 1;
    return b2;
  }
  // 다익스트라 결과를 거점 → 군세 방향의 수송로로
  function mkRoute(G, r, pid, d, cache) {
    const A = G.adj, path = [], ks = []; let v = G.places[pid].v; path.push(v);
    while (r.prev[v] >= 0) { ks.push(A.rev[r.pk[v]]); v = r.prev[v]; path.push(v); }
    let km = 0, sea = 0, riv = 0, day = 0, bot = 1e9, bnm = ''; const via = [];
    for (const k of ks) {
      const L = A.len[k], c = A.cls[k]; km += L; day += supLeg(G, k)[0]; if (c === 4 || c === 6) sea += L; if (c === 5) riv += L;
      if (A.wi[k] >= 0) { const n = A.wl[A.wi[k]].ch.nm; if (!via.includes(n)) via.push(n); }
      for (const [, cap, nm] of supRes(G, k, cache)) if (cap < bot) { bot = cap; bnm = nm; }
    }
    // 성의 견제로 줄어드는 몫과 그 성들
    const B = G.supR[G.places[pid].side].blk, raidBy = []; let raid = 0;
    if (B.hz) for (let i = 0; i < ks.length; i++) { const u = path[i], h = A.cls[ks[i]] < 4 ? B.hz[u] : 0; if (h) { raid += h * A.len[ks[i]]; if (!raidBy.includes(B.hp[u])) raidBy.push(B.hp[u]); } }
    return { src: G.places[pid], d, eff: supEff(d), day, km, sea, riv, via, bot, bnm, path, ks, sent: 0, got: 0, raid: Math.min(1, raid), raidBy };
  }
  /* 날마다 보급을 나눈다: 먹을 몫 먼저, 그다음 비축 (15일치까지). 거점 산출과 길의 통행량을 함께 쓴다.
     한 길에 다 싣지 않는다: 길이 붐빌수록 더디게 쳐서 옆길·물길로 나누어 싣고, 꽉 찬 길은 빼고 다시 찾는다 */
  function supShare(G) {
    G.supFlow = G.supFlow || {}; const A = G.adj;
    for (const s of [1, 2]) {
      const R = G.supR && G.supR[s]; if (!R) continue;
      const left = new Map(), used = new Map(), rc = new Map(), L = [], at = new Map(), base = supCostFn(G, R.blk), bc = new Float64Array(A.to.length).fill(-1);
      for (const p of G.places) if (p.side === s && SUP_OUT[p.kind] && !p.sg) { left.set(p.id, supOut(G, p)); (at.get(p.v) || at.set(p.v, []).get(p.v)).push(p.id); }
      // 성안의 군세와 성의 비축도 거점 산출에서 먹는다 (성안 1만이면 그만큼 내보낼 몫이 준다)
      for (const a of G.armies) if (!a.dead && a.side === s && a.inPl >= 0) { const p = G.places[a.inPl]; if (left.has(p.id)) left.set(p.id, Math.max(0, left.get(p.id) - menOf(a))); }
      const cost0 = k => { const q = A.rev[k], c = bc[q]; return c >= 0 ? c : (bc[q] = base(q)); };
      // 붐비는 만큼 비싸게, 꽉 찼으면 못 간다
      const cost1 = k => { const c = cost0(k); if (!used.size || c === Infinity) return c; let f = 1;
        const q = A.rev[k]; if (A.wi[q] < 0) { const u = used.get(q); if (!u) return c; const z = u / (roadOf(G, q).cap * seasonSup(wxV(G, A.to[q]))); return z >= 0.995 ? Infinity : c * (1 + 0.6 * z * z); }
        for (const [key, cap] of supRes(G, A.rev[k], rc)) { const u = used.get(key); if (!u) continue; const z = u / cap; if (z >= 0.995) return Infinity; f = Math.max(f, 1 + 0.6 * z * z); } return c * f; };
      for (const a of G.armies) {
        if (a.dead || a.side !== s) continue;
        if (a.inPl >= 0) { a.supT = null; continue; }
        const m = Math.max(1, menOf(a)), use = a.fm ? 1.4 : 1, T = a.supT = { routes: [], need: m * use, ref: m * clamp(15 - (a.food - use), 0, 3), got: 0, gotUse: 0, men: m };
        if (!(G.sup[s] && R.dist0[a.v] <= SUP_DAYS)) continue;
        T.blk = supOpen(G, a, R.blk); T.v0 = srcOf(G, a).map(([v]) => [v, 0]);
        const r = dij(G, T.v0, { side: s, sup: true, block: T.blk, cost: cost0, max: SUP_DAYS, pk: true });
        T.cand = [...left.keys()].filter(id => !T.blk[G.places[id].v] && r.dist[G.places[id].v] <= SUP_DAYS).sort((x, y) => r.dist[G.places[x].v] - r.dist[G.places[y].v]).slice(0, 5).map(id => mkRoute(G, r, id, r.dist[G.places[id].v], rc));
        T.used = new Map(); if (T.cand.length) { T.routes = T.cand; L.push(a); }
      }
      const take = (a, want) => {
        const T = a.supT; let rem = want;
        for (let it = 0; it < 9 && rem > 1 && !T.full; it++) {
          const r = dij(G, T.v0, { side: s, sup: true, block: T.blk, cost: cost1, max: SUP_DAYS, pk: true, until: v => at.has(v) && at.get(v).some(id => left.get(id) > 1) });
          if (r.hit < 0) { T.full = true; T.jam = T.cand.some(c => left.get(c.src.id) > 50); break; } // jam: 거점에 남은 몫이 있는데 길이 다 찼다
          const pid = at.get(r.hit).find(id => left.get(id) > 1), rt = mkRoute(G, r, pid, r.dist[r.hit], rc); if (rt.eff <= 0.01) { T.full = true; break; }
          const res = new Map(); for (const k of rt.ks) for (const [key, cap] of supRes(G, k, rc)) res.set(key, cap);
          let room = Infinity; for (const [key, cap] of res) room = Math.min(room, cap - (used.get(key) || 0), Math.max(1500, cap * 0.34)); // 한 번에 길 그릇의 셋에 하나까지만 싣고 다시 견준다
          const sl = left.get(pid), send = Math.min(rem / rt.eff, sl, room); if (!(send > 0)) { T.full = true; break; }
          left.set(pid, sl - send < 1 ? 0 : sl - send); for (const key of res.keys()) used.set(key, (used.get(key) || 0) + send);
          const sig = pid + ':' + rt.ks.join(), o = T.used.get(sig) || rt; if (o === rt) T.used.set(sig, rt);
          o.sent += send; o.got += send * rt.eff; rem -= send * rt.eff;
        }
        return want - rem;
      };
      // 먹을 몫: 작은 몫부터 고르게 (세 번 돌며 나눠 준다)
      const order = L.slice().sort((x, y) => x.supT.cand[0].d - y.supT.cand[0].d);
      for (let pass = 0; pass < 3; pass++) for (const a of order) { const T = a.supT, want = (T.need - T.gotUse) / (3 - pass); if (want > 1) { const g = take(a, want); T.gotUse += g; T.got += g; } }
      for (const a of L) { const T = a.supT; if (T.ref > 1) T.got += take(a, T.ref); }
      for (const a of L) {
        const T = a.supT; let hit = 0, all = 0; for (const r of T.used.values()) { hit += r.got * r.raid; all += r.got; }
        if (hit > 0) { const f = 1 - clamp(hit / all, 0, 0.95); T.got *= f; T.gotUse *= f; T.raid = 1 - f; } // 습격당한 몫은 거점에서 더 실어 보내도 메우지 못한다
        T.k = clamp(T.gotUse / T.need, 0, 1);
        const U = [...T.used.values()].filter(r => r.got > 1).sort((x, y) => y.got - x.got); for (const r of U) r.eff = r.got / r.sent;
        T.ways = U.length; T.routes = U.concat(T.cand.filter(c => !U.some(r => r.src === c.src)).slice(0, Math.max(0, 5 - U.length)));
        const best = T.routes[0]; T.src = best.src; T.km = best.km; T.bot = best.bot; T.bnm = best.bnm; T.d = best.d; T.eff = best.eff;
        T.cand = T.used = T.blk = T.v0 = null;
      }
      for (const a of G.armies) if (!a.dead && a.side === s && a.inPl < 0) a.supK = a.supT && a.supT.routes.length ? a.supT.k : 0;
      G.supFlow[s] = { left, used, t: G.t };
    }
  }
  // 수송로를 그릴 꺾은선 (물길은 실제 물길을 따라): [{ w: 물길인가, p: [[x, y], …] }]
  function legPts(G, k) { const A = G.adj, M = G.M, W = A.wl[A.wi[k]], v = A.to[k], u = A.to[A.rev[k]], P = [[M.vx[u], M.vy[u]]]; const f = v === W.ch.v[W.j] ? W.legs.map(l => l.pts) : W.legs.slice().reverse().map(l => l.pts.slice().reverse()); for (const q of f) P.push(...q); P.push([M.vx[v], M.vy[v]]); return P; }
  function routeSegs(G, r) {
    const A = G.adj, M = G.M, out = []; let cur = null;
    r.ks.forEach((k, i) => { const w = A.cls[k] >= 4, P = A.wi[k] >= 0 ? legPts(G, k) : [[M.vx[r.path[i]], M.vy[r.path[i]]], [M.vx[r.path[i + 1]], M.vy[r.path[i + 1]]]]; if (!cur || cur.w !== w) out.push(cur = { w, p: P.slice() }); else cur.p.push(...P.slice(1)); });
    return out;
  }
  // 옛 이름: 한 꼭짓점까지 가장 가까운 거점
  function supTrace(G, s, v) {
    const R = G.supR && G.supR[s]; if (!R || !(R.dist[v] <= SUP_DAYS)) return null;
    let u = v, n = 0; while (R.prev[u] >= 0 && n++ < 20000) u = R.prev[u];
    const pid = R.src.get(u), src = pid != null ? G.places[pid] : null; if (!src) return null;
    return { src, d: R.dist[v], eff: supEff(R.dist[v]) };
  }
  // 보급이 모자라는 까닭
  function supWhy(G, a) {
    const T = a.supT; if (!T || !T.routes.length) return '보급선 밖';
    if (T.routes[0].raid > 0.12) return `${T.routes[0].raidBy.slice(0, 2).map(i => G.places[i].nm).join('·')} 수비대가 뒤에서 수송을 습격해 ${Math.round(100 * T.routes[0].raid)}%가 줆`;
    const F = G.supFlow && G.supFlow[a.side], dry = T.routes.filter(r => F && (F.left.get(r.src.id) || 0) < 50);
    if (T.eff < 0.5) return `${T.src.nm}에서 수송 ${T.d.toFixed(1)}일 — 오는 길에 ${Math.round(100 * (1 - T.eff))}%가 줆`;
    if (dry.length >= Math.min(2, T.routes.length)) return `${dry.map(r => r.src.nm).slice(0, 3).join('·')}의 산출을 여러 군세가 나눠 씀`;
    return T.jam ? `닿는 길 ${T.ways}갈래의 하루 통행량이 모두 참 (가장 좁은 곳 ${T.bnm})` : `${T.bnm}의 하루 통행량이 모자람`;
  }
  // 군세 하나의 보급 형편
  function supInfo(G, a) {
    const s = a.side, R = G.supR && G.supR[s], use = a.fm ? 1.4 : 1, fg = forage(G, a);
    const out = { fed: false, kind: 'none', src: null, km: 0, left: 0, use, forage: fg, net: 0, days: Infinity, near: null };
    if (a.inPl >= 0) { const p = G.places[a.inPl]; out.src = p; if (p.sg) { out.kind = 'sieged'; out.fed = !!p.sg.fed; out.net = p.sg.net || 0; out.days = out.net < 0 ? Math.max(0, p.food) / -out.net : Infinity; } else { out.fed = true; out.kind = 'store'; out.net = 5; } return out; }
    if (!R) return out;
    const v = a.v, d = R.dist[v], m = Math.max(1, menOf(a));
    if (a.supT && a.supT.routes && a.supT.routes.length) {
      const T = a.supT, k = T.k != null ? T.k : 1;
      out.kind = 'line'; out.src = T.src; out.km = T.km; out.share = k; out.line = T; out.left = SUP_DAYS - d; out.d = d;
      out.net = T.got / m + fg * (1 - k) - use; out.fed = k >= 0.999 || out.net >= 0; out.days = out.net < 0 ? a.food / -out.net : Infinity; return out;
    }
    out.kind = R.dist0[v] <= SUP_DAYS ? 'cut' : 'far';
    out.net = fg - use; out.days = out.net < 0 ? a.food / -out.net : Infinity;
    // 가장 가까운 보급선 안의 길
    const r = dij(G, srcOf(G, a), { side: s, km: true, max: 90 }); let bv = -1, bd = Infinity;
    for (let i = 0; i < G.M.nv; i++) if (G.sup[s][i] && r.dist[i] < bd) { bd = r.dist[i]; bv = i; }
    if (bv >= 0) out.near = { v: bv, km: bd };
    return out;
  }
  // 분진: 여러 군세가 같은 곳으로 갈 때 되도록 다른 길로 나누어 간다 (행렬이 짧아져 빨리 닿는다)
  function splitMarch(G, L, dest, o = {}) {
    const pen = new Map(), sorted = L.slice().sort((x, y) => menOf(y) - menOf(x)); let n = 0; const fail = [];
    const sig = [];
    // 돌아가는 길이 앞선 행렬이 다 지나가기를 기다리는 것(앞선 병력 ÷ 큰 가도 1km 2천 명 ÷ 시속 2.4km)보다 빠를 때만 갈라진다
    let ahead = 0;
    for (const a of sorted) {
      if (!order(G, a, dest, o)) { fail.push(a); continue; } n++;
      const h0 = pathHours(G, a), p0 = a.path, pr0 = a.prog, v0 = a.v, jam = ahead / 4800;
      const P2 = new Map(pen);
      if (ahead > 0 && order(G, a, dest, Object.assign({}, o, { pen: P2 })) && pathHours(G, a) < h0 + jam) { for (const [k, v] of P2) pen.set(k, v); }
      else { a.path = p0; a.prog = pr0; a.v = v0; let u = a.v; const mm = menOf(a); if (a.path) for (let i = 0; i < Math.ceil(a.path.length * 0.8); i++) { const w = a.path[i], k = edgeK(G, u, w), k2 = edgeK(G, w, u); if (k >= 0) pen.set(k, (pen.get(k) || 0) + mm); if (k2 >= 0) pen.set(k2, (pen.get(k2) || 0) + mm); u = w; } ahead += mm; }
      if (a.path) sig.push(a.path.slice(0, Math.ceil(a.path.length * 0.6)).join(','));
    }
    const routes = new Set(sig.map(x => x.split(',').slice(1, 6).join(','))).size;
    return { n, fail, routes: Math.max(1, routes) };
  }
  // 행군 낙오: 걸은 시간만큼. 강행군·궂은 날씨·지침·질 낮은 병사일수록 많다. 절반 남짓은 뒤따라와 돌아온다
  function marchAttrition(G, a) {
    const mh = a.mh || 0; a.mh = 0; if (mh <= 0 || a.inPl >= 0) return;
    const w = wxAt(G, a.x, a.y), m = menOf(a);
    const r = (0.0016 + (a.fm ? 0.0045 : 0) + (w.rain ? (w.heavy ? 0.003 : 0.0015) : 0) + (w.snow ? (w.heavy ? 0.007 : 0.004) : 0) + Math.max(0, a.fat - 50) / 12000) * (1.25 - 0.5 * clamp(a.q, 0, 1)) * Math.min(1.6, mh / 10) * (HAS(a, '政') ? 0.8 : 1);
    const L = m * r; if (L < 1) return;
    takeLoss(a, L); a.strag = (a.strag || 0) + L * 0.6; a.fled = (a.fled || 0) + L * 0.4; G.sides[a.side].lost += L;
    book(G, a, L * 0.4, 'sick'); { a.lossD.strag += L * 0.6; G.sides[a.side].lossD.strag += L * 0.6; }
  }
  // 농번기: 모내기(음력 4~5월)와 거둠(9월)에 백성 병사가 들판으로 돌아가고 싶어 한다 (전국·열도전 시대)
  function farmSeason(G) {
    if (G.sc.era !== 'sen' && G.sc.era !== 'rt') return 0; const m = seasonM(G); return m === 4 || m === 5 || m === 9 ? 1 : 0;
  }
  function daily(G) {
    supply(G); supShare(G); worksDaily(G);
    const farm = farmSeason(G);
    if (farm && G.player && G.farmMsg !== seasonM(G)) { G.farmMsg = seasonM(G); say(G, `농번기입니다 (음력 ${seasonM(G)}월) — 들에 나간 군세에서 날마다 병사가 마을로 빠져나가고 사기가 떨어집니다. 성안의 군세는 덜합니다`, { kind: 'event' }); }
    for (const a of G.armies) {
      if (a.dead) continue;
      const inP = a.inPl >= 0 ? G.places[a.inPl] : null;
      let fed, onLine = false;
      if (inP) { fed = !inP.sg || (inP.sg.fed && inP.food > 0); if (inP.sg) a.food = inP.food > 0 ? Math.min(a.food, 3) : 0; else a.food = Math.min(15, a.food + 5); }
      else {
        const use = a.fm ? 1.4 : 1; a.food -= use;
        const T = a.supT, line = !!(T && T.routes && T.routes.length), k = line ? (T.k || 0) : 0;
        // 보급선 안: 수송대가 날라 온 만큼 (거점 산출·길 통행량·거리로 준 몫), 모자라는 만큼은 현지 조달
        const got = (line ? T.got / Math.max(1, menOf(a)) : 0) + forage(G, a) * (1 - k);
        a.food = Math.min(15, a.food + got);
        fed = line && k >= 0.97; onLine = line;
        if (G.player && a.side === G.player && !a.passive && line && !fed && !(a.shortT > G.t - 96)) { a.shortT = G.t; say(G, `${a.ldr}: 수송이 병력을 따르지 못합니다 — 먹을 몫의 ${Math.round(100 * k)}%만 닿습니다 (${supWhy(G, a)})`, { kind: 'supply', side: a.side, x: a.x, y: a.y }); }
      }
      marchAttrition(G, a);
      // 그릇보다 많은 군사가 든 성에는 병이 돈다
      if (inP) { const cr = menIn(G, inP) / roomOf(inP); if (cr > 1.05) { const L = menOf(a) * Math.min(0.012, 0.008 * (cr - 1)); takeLoss(a, L); book(G, a, L, 'sick'); G.sides[a.side].lost += L; a.mor = Math.max(0, a.mor - 1); } }
      if (farm && !a.passive && a.bat < 0) { const L = menOf(a) * (inP ? 0.001 : 0.003) * (1.2 - 0.4 * clamp(a.q, 0, 1)); takeLoss(a, L); book(G, a, L, 'scatter'); a.fled = (a.fled || 0) + L; G.sides[a.side].lost += L; if (!inP) a.mor = Math.max(0, a.mor - 1.5); }
      if (inP && inP.sg && inP.food <= 0) a.food = 0;
      if (a.food < 0) a.food = 0;
      if (a.food <= 0 && !(inP && inP.food > 0)) { const L = menOf(a) * 0.02; takeLoss(a, L); book(G, a, L, 'sick'); G.sides[a.side].lost += L; a.mor = Math.max(0, a.mor - 6); a.fled += 1; }
      if (G.player && a.side === G.player && !a.passive) {
        if (!inP && a.fedY === true && !onLine) say(G, `${a.ldr}: 보급선 밖으로 나섰습니다 — 병량 ${Math.floor(a.food)}일치, 현지 조달로 버팁니다`, { kind: 'supply', side: a.side, x: a.x, y: a.y });
        else if (!inP && a.fedY === false && onLine) say(G, `${a.ldr}: 보급선에 다시 닿았습니다`, { kind: 'place', side: a.side, x: a.x, y: a.y });
        if (!inP && !onLine && a.food > 0 && a.food <= 3 && !(a.hungT > G.t - 72)) { a.hungT = G.t; say(G, `${a.ldr}: 병량이 ${Math.ceil(a.food)}일치밖에 남지 않았습니다`, { kind: 'supply', side: a.side, x: a.x, y: a.y }); }
        if (a.food <= 0 && !(inP && inP.food > 0) && !(a.starvT > G.t - 72)) { a.starvT = G.t; say(G, `${a.ldr}의 군세가 굶주립니다 — 날마다 병사가 흩어지고 사기가 떨어집니다`, { kind: 'supply', side: a.side, x: a.x, y: a.y }); }
      }
      a.fedY = inP ? null : onLine;
      const rest = a.st !== 'march' && a.bat < 0 && a.st !== 'rout';
      const mx = Math.min(100, 70 + 25 * a.q);
      if (a.bat < 0) a.mor = Math.min(mx, a.mor + (fed ? (rest ? 7 : 3) : (rest ? 2 : 0)) * (a.food > 0 ? 1 : 0) * (HAS(a, '鼓') ? 1.3 : 1));
      if (a.st === 'rout' && G.t - a.routT > 36) { a.st = 'idle'; }
      if (a.routN && G.t - a.routT > 24 * 12) { a.routN--; a.routT = G.t; }
      if (a.strag > 1 && a.bat < 0 && a.st !== 'rout' && fed) { const back = Math.min(a.strag, (a.strag * 0.2 + 30) * (HAS(a, '政') ? 1.5 : 1)); a.strag -= back; if (a.lossD) a.lossD.strag = Math.max(0, a.lossD.strag - back); if (G.sides[a.side].lossD) G.sides[a.side].lossD.strag = Math.max(0, G.sides[a.side].lossD.strag - back); const m0 = menOf(a); if (m0 > 0) for (const k in a.units) a.units[k] += back * a.units[k] / m0; G.sides[a.side].lost -= back; }
      if (menOf(a) < 120) destroy(G, a, '흩어졌습니다');
    }
    // 에워싸인 아군 성: 병량이 닷새 안으로 줄면 알린다
    if (G.player) for (const p of G.places) if (p.side === G.player && p.sg && p.food > 0 && p.sg.net < -0.02 && p.food / -p.sg.net < 6 && !(p.hungT > G.t - 72)) { p.hungT = G.t; say(G, `${p.nm}: 성안 병량이 약 ${Math.ceil(p.food / -p.sg.net)}일이면 바닥납니다`, { kind: 'supply', side: p.side, x: p.x, y: p.y }); }
    // 성의 병량: 포위가 없으면 다시 채운다
    for (const p of G.places) if (p.kind === 'castle' && !p.sg && G.sup[p.side] && G.sup[p.side][p.v]) p.food = Math.min(p.food0, p.food + 3);
    will(G);
  }
  function vpOf(G, s) { let v = 0; for (const p of G.places) if (p.side === s) v += p.vp; return v; }
  function will(G) {
    for (const s of [1, 2]) {
      const S = G.sides[s]; const lf = S.lost / Math.max(1, S.men0);
      const vr = clamp(vpOf(G, s) / Math.max(1, S.vp0) - 1, -1, 1);
      const gr = (G.sc.grit && G.sc.grit[s]) || 1;
      S.will = clamp(100 + S.adj - 55 * lf * gr + (vr < 0 ? 40 : 15) * vr * gr, -50, 150);
    }
  }

  /* ---------------- 시야와 전령 ---------------- */
  const cavFrac = (G, a) => { let c = 0; for (const k in a.units) { const t = G.ut[k]; if (t && t.p) c += a.units[k]; } return c / Math.max(1, menOf(a)); };
  // 군세가 적을 알아보는 거리 (km): 기마가 많을수록, 지략이 높을수록, 척후를 내보내면 멀리. 밤·비에는 짧다
  function visR(G, a) {
    let r = (a.inPl >= 0 ? 12 : 15) + 20 * Math.sqrt(cavFrac(G, a)) + (AB(a).i - 50) / 6 + (a.scout ? 14 : 0);
    if (!daylight(hourOf(G))) r *= 0.6; const w = wxAt(G, a.x, a.y); if (w.rain || w.snow) r *= w.heavy ? 0.65 : 0.8; if (w.fog > 0.2) r *= 1 - 0.6 * w.fog;
    return clamp(r, 5, 48);
  }
  const placeVisR = p => (p.kind === 'castle' ? 16 : p.kind === 'port' ? 12 : 9);
  function seesXY(G, side, x, y) {
    for (const a of G.armies) if (!a.dead && a.side === side && hyp(a.x - x, a.y - y) < visR(G, a)) return true;
    for (const p of G.places) if (p.side === side && hyp(p.x - x, p.y - y) < placeVisR(p)) return true;
    return false;
  }
  // 전령: 본진(총대장)에서 군세까지 말을 달려 명령이 닿는 시간. 본진 곁(5km)이면 바로
  function hqOf(G, side) { let h = null; for (const a of G.armies) if (!a.dead && a.side === side && a.hq) { h = a; break; } if (h) return h; for (const a of G.armies) if (!a.dead && a.side === side && (!h || menOf(a) > menOf(h))) h = a; return h; }
  function msgDelay(G, a) {
    if (G.sc.noDelay || (G.dif && G.dif.id === 0)) return 0; const h = hqOf(G, a.side); /* 쉬움: 전령 없이 바로 */ if (!h || h === a) return 0;
    const d = hyp(h.x - a.x, h.y - a.y); if (d < 5) return 0;
    let v = 11; if (!daylight(hourOf(G))) v *= 0.6; const w = wxAt(G, a.x, a.y); if (w.rain || w.snow) v *= w.heavy ? 0.65 : 0.8; if (w.fog > 0.5) v *= 0.8;
    return d * 1.3 / v;
  }
  // 늦게 닿는 명령: at 시각에 run 한다
  function sendOrder(G, a, run, desc) {
    const h = msgDelay(G, a);
    if (h < 0.75) { run(G); return 0; }
    G.pendO = G.pendO || []; G.pendO = G.pendO.filter(q => q.id !== a.id); // 새 전령이 앞 전령을 대신한다
    G.pendO.push({ id: a.id, at: G.t + Math.ceil(h), run, desc, t0: G.t });
    return Math.ceil(h);
  }
  function pendOf(G, a) { return (G.pendO || []).find(q => q.id === a.id) || null; }
  function cancelPend(G, a) { if (G.pendO) G.pendO = G.pendO.filter(q => q.id !== a.id); }
  function runPend(G) {
    if (!G.pendO || !G.pendO.length) return;
    const due = G.pendO.filter(q => q.at <= G.t); if (!due.length) return;
    G.pendO = G.pendO.filter(q => q.at > G.t);
    for (const q of due) { const a = G.A.get(q.id); if (!a || a.dead) continue; if (a.bat >= 0 || a.st === 'rout') { say(G, `${a.ldr}: 전령이 닿았으나 싸우는 중이라 명령(${q.desc})을 따를 수 없습니다`, { kind: 'info', side: a.side, x: a.x, y: a.y }); continue; } try { q.run(G); } catch (e) { } say(G, `${a.ldr}: 전령이 닿았습니다 — ${q.desc}`, { kind: 'info', side: a.side, x: a.x, y: a.y }); }
  }
  // 명령을 기다리는 동안의 재량: 신중한 장수는 크게 밀리는 적이 다가오면 스스로 물러난다
  function initiative(G) {
    if (!G.player || !G.pendO || G.t % 2) return;
    for (const q of G.pendO) {
      const a = G.A.get(q.id); if (!a || a.dead || a.bat >= 0 || a.inPl >= 0 || a.st === 'rout' || q.self) continue;
      const per = AB(a).per; if (per !== 'cautious' && per !== 'calm') continue;
      let e = 0; for (const b of G.armies) if (fieldOK(b) && hostile(G, a, b) && hyp(b.x - a.x, b.y - a.y) < 10) e += strength(G, b);
      if (e > strength(G, a) * (per === 'cautious' ? 1.8 : 2.6)) { retreatTo(G, a, null, true, true); q.self = true; say(G, `${a.ldr}: 명령을 기다리다 큰 적이 다가와 스스로 물러납니다`, { kind: 'info', side: a.side, x: a.x, y: a.y }); }
    }
  }

  /* ---------------- 한 시간 ---------------- */
  function step(G) {
    if (G.over) return;
    G.t++;
    const h = hourOf(G); wxHour(G);
    // 사건
    for (const ev of G.sc.events || []) {
      if (G.evDone.has(ev.id)) continue;
      let go = false; try { go = ev.at != null ? G.t >= ev.at : ev.when(G); } catch (e) { go = false; }
      if (go) { G.evDone.add(ev.id); if (ev.run) ev.run(G); if (ev.msg) say(G, typeof ev.msg === 'function' ? ev.msg(G) : ev.msg, { kind: 'event', big: true, side: ev.side || 0 }); }
    }
    runPend(G); initiative(G); genTravel(G);
    // 주둔지에서 정비, 진지 구축
    entHour(G);
    for (const a of G.armies) {
      if (a.dead) continue;
      if (a.st === 'rout' && !a.path) { a.st = 'idle'; }
      if (a.truceT && G.t > a.truceT) { a.truce = 0; a.truceT = 0; } // 개성한 수비병을 보내 주는 기간이 끝남
    }
    for (const a of G.armies) if (!a.dead && a.tgtA && a.bat < 0 && a.st !== 'rout' && G.t % 2 === 0) {
      const b = G.A.get(a.tgtA); if (!b || b.dead || b.inPl >= 0) { a.tgtA = 0; continue; }
      if (a.dest !== b.v && hyp(a.x - b.x, a.y - b.y) > 1) { const keep = a.tgtA; order(G, a, b.v, { ord: 'attack', tgtA: keep }); a.tgtA = keep; }
    }
    congest(G);
    for (const a of G.armies) if (!a.dead && a.bat < 0 && a.inPl < 0 && a.st !== 'siege') moveArmy(G, a);
    contacts(G);
    for (const B of G.battles) battleHour(G, B);
    endBattles(G);
    siegeHour(G); raidHour(G);
    captureHour(G);
    // 패주한 군세가 적에게 붙잡히면 큰 손실
    for (const a of G.armies) if (!a.dead && a.st === 'rout') {
      for (const b of G.armies) if (fieldOK(b) && hostile(G, a, b) && b.bat < 0 && hyp(a.x - b.x, a.y - b.y) < 2.5) { const L = menOf(a) * 0.06; takeLoss(a, L); book(G, a, L, 'pursuit'); G.sides[a.side].lost += L; if (menOf(a) < 300) destroy(G, a, '추격을 받아 무너졌습니다'); break; }
    }
    if (h === 0) daily(G);
    if (G.sc.tick) G.sc.tick(G);
    if (h === 0 || G.t % 6 === 0) checkEnd(G);
  }
  /* ---------------- 목표 ----------------
     sc.aims[편] = [{ nm, why, need: [조건…], k, hold, from, win, end, out }]
       need  모두 이루면 (k 를 주면 그 수만큼만) 목표를 갖춘 것으로 본다
       hold  갖춘 채로 지켜야 하는 날수. from 은 그 날째부터 따진다
       end   기한이 되었을 때만 따지는 목표,  out  상대의 end 목표를 막아 내면 이기는 쪽
     조건은 AIM.* 로 만든다. 판정·화면·AI 가 모두 같은 자료를 읽는다 */
  const AIM = {
    // 거점을 쥔다. n 을 주면 그 가운데 n 곳
    own: (L, n, t) => ({ keys: L, e: (G, s) => {
      const l = L.filter(k => G.PL[k]).map(k => ({ k, nm: G.PL[k].nm, ok: G.PL[k].side === s })), of = Math.min(n || l.length, l.length), c = l.filter(x => x.ok).length;
      return { t: t || (of < l.length ? `다음 가운데 ${of}곳을 쥔다` : l.length > 1 ? '다음을 모두 쥔다' : '다음을 쥔다'), n: c, of, ok: c >= of, l };
    } }),
    flag: (f, t) => ({ e: G => ({ t, ok: !!G.flags[f] }) }),
    // 그 밖의 물음. hid 는 상대편에게는 형편을 알려 주지 않는 조건
    test: (t, fn, hid) => ({ e: (G, s) => ({ t, ok: !!fn(G, s), hid: !!hid }) }),
    num: (t, of, fn) => ({ e: (G, s) => { const n = fn(G, s); return { t, n, of, ok: n >= of }; } }),
    // 아군이 그 둘레에 men 명 넘게 들어서 있다
    host: (t, L, r, men) => ({ go: L, e: (G, s) => { let m = 0; for (const k of L) { const p = G.PL[k]; if (!p) continue; let c = 0; for (const a of G.armies) if (!a.dead && a.side === s && a.st !== 'rout' && !a.passive && hyp(a.x - p.x, a.y - p.y) < r) c += menOf(a); if (c > m) m = c; } return { t, n: Math.round(m / 100) * 100, of: men, u: '명', ok: m >= men, hid: true, l: L.filter(k => G.PL[k]).map(k => ({ k, nm: G.PL[k].nm })) }; } }),
    free: k => ({ e: G => ({ t: `${G.PL[k].nm}성이 포위되어 있지 않다`, ok: !G.PL[k].sg }) }),
    siege: k => ({ e: (G, s) => ({ t: `${G.PL[k].nm}성을 에워싸고 있다`, ok: G.PL[k].side === s || !!G.PL[k].sg }) }),
  };
  function aimState(G, s, i) {
    const a = G.sc.aims[s][i], S = (G.aim || {})[s + '.' + i] || {};
    if (a.out) { const F = (G.sc.aims[3 - s] || []).map((b, j) => ({ b, j })).filter(x => x.b.end).map(x => aimState(G, 3 - s, x.j)); return { a, i, side: s, out: F, parts: [], ok: !F.some(x => x.ok), fr: 0, t0: null }; }
    const parts = a.need.map(q => q.e(G, s)), of = a.k || parts.length, n = parts.filter(q => q.ok).length;
    const fr = parts.map(q => (q.ok ? 1 : q.of ? clamp(q.n / q.of, 0, 1) : 0)).sort((x, y) => y - x).slice(0, of).reduce((x, y) => x + y, 0) / of;
    return { a, i, side: s, parts, n, of, fr, ok: n >= of && G.t >= (a.from || 0) * 24, wait: n >= of && G.t < (a.from || 0) * 24, t0: S.t0 != null ? S.t0 : null, left: S.t0 != null ? Math.max(0, (a.hold || 0) - (G.t - S.t0) / 24) : a.hold || 0 };
  }
  const aimsOf = (G, s) => (G.sc.aims && G.sc.aims[s] || []).map((a, i) => aimState(G, s, i));
  function aimTick(G) {
    if (!G.sc.aims) return null; const M = G.aim || (G.aim = {});
    for (const s of [1, 2]) for (let i = 0; i < G.sc.aims[s].length; i++) {
      const a = G.sc.aims[s][i]; if (a.end || a.out) continue;
      const S = M[s + '.' + i] || (M[s + '.' + i] = { t0: null, say: -1e9 }), r = aimState(G, s, i), nm = G.sc.sides[s].nm;
      if (r.ok) {
        if (S.t0 == null) { S.t0 = G.t; if (a.hold && G.t - S.say > 96) { S.say = G.t; S.told = true; say(G, `${nm}이 「${a.nm}」의 조건을 갖추었습니다. ${a.hold}일 동안 지켜 내면 이깁니다.`, { kind: 'aim', big: true, side: s }); } }
        if (G.t - S.t0 >= (a.hold || 0) * 24) return { side: s, why: a.win, kind: 'decisive', aim: a.nm };
      } else if (S.t0 != null) { S.t0 = null; if (S.told) { S.told = false; say(G, `${nm}의 「${a.nm}」: 조건이 깨졌습니다. 날수를 처음부터 다시 셉니다.`, { kind: 'aim', side: s }); } }
    }
    return null;
  }
  function aimEnd(G) {
    if (!G.sc.aims) return null; const L = [1, 2].flatMap(s => aimsOf(G, s));
    const w = L.find(r => r.a.end && r.ok) || L.find(r => r.a.out); return w ? { side: w.side, why: w.a.win, kind: 'time', aim: w.a.nm } : null;
  }
  function checkEnd(G) {
    if (G.over) return;
    const w = aimTick(G) || (G.sc.win && G.sc.win(G));
    if (w) { G.over = w; say(G, w.why, { kind: 'end', big: true }); return; }
    for (const s of [1, 2]) if (G.sides[s].will <= 0 && dayOf(G) >= (G.sc.minDay || 3) && (!G.sc.collapseOK || G.sc.collapseOK(G, s))) { G.over = { side: 3 - s, why: `${G.sc.sides[s].nm} 전의 상실`, kind: 'will', aim: '상대의 전의를 꺾음' }; say(G, G.over.why, { kind: 'end', big: true }); return; }
    if (G.t >= G.sc.days * 24) {
      const v1 = vpOf(G, 1), v2 = vpOf(G, 2), tot = Math.max(1, v1 + v2), f = aimEnd(G) || (G.sc.timeWin ? G.sc.timeWin(G) : null);
      G.over = f || { side: v1 / tot >= (G.sc.vpNeed || 0.6) ? 1 : 2, why: '기한이 다 되었습니다', kind: 'time' };
      say(G, G.over.why, { kind: 'end', big: true });
    }
  }

  /* 시나리오 파일들이 함께 쓰는 물음 */
  const H = {
    near: (G, a, key, r) => { const p = G.PL[key]; return !!(p && a) && hyp(a.x - p.x, a.y - p.y) < r; },
    byTag: (G, t) => G.armies.find(a => !a.dead && (a.tag === t || (a.gens && a.gens.some(g => g.tag === t)))),
    powNear: (G, side, key, r) => { const p = G.PL[key]; let s = 0; for (const a of G.armies) if (!a.dead && a.side === side && a.inPl < 0 && hyp(a.x - p.x, a.y - p.y) < r) s += menOf(a); return s; },
    own: (G, key) => G.PL[key] ? G.PL[key].side : 0,
    held: (G, side, L) => L.filter(k => G.PL[k] && G.PL[k].side === side).length,
    garr: (G, L) => { for (const t of L) { const a = H.byTag(G, t); if (a) a.gar = true; } },
    // 그 군세가 이 싸움에서 졌는가. 졌으면 잃은 몫 (0–1), 아니면 -1
    beat: (G, B, side, tag) => { if (B.winner !== 3 - side) return -1; const a = [...B.s[side].ids].map(i => G.A.get(i)).find(a => a && (a.tag === tag || (a.gens || []).some(g => g.tag === tag))); return a ? B.s[side].lost / Math.max(1, B.s[side].men0) : -1; },
    J: (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 !== 0 ? a : b); },
    // 갇힌 성을 처음부터 에워싸고 있게 한다
    invest: (G, tag, key) => { const a = H.byTag(G, tag), p = G.PL[key]; if (!a || !p) return; a.x = p.x; a.y = p.y; a.v = p.v; a.path = null; a.st = 'siege'; a.siege = p.id; a.ord = 'siege'; },
  };

  return { H, AIM, aimsOf, withHouses, DIFF, clamp, hyp, rng, ERA, MIX, mkUnits, menOf, prepMap, mapFor, mapKey, buildAdj, dij, trace, srcOf, edgeK, newGame, addArmy, addPlace, placeAt, alive, locked, canCmd, hourOf, dayOf, dateOf, daylight,
    routeSegs, legPts, ROADS, roadOf, colKm, colF, roadFree, edgeSpeed, pathHours, marchInfo, congest, book, LOSS_K, chouChance, persuadeCastle, splitMarch, visR, seesXY, placeVisR, cavFrac, hqOf, msgDelay, sendOrder, pendOf, cancelPend, wxRoad, wxAt, wxCast, wxLv, wxMake, wxPreset, WX_PRE, WC, farmSeason, SUP_OUT, SUP_DAYS, supOut, supEff, supWhy, seasonM, RATION, supTrace, supShare, castleGrip,
    ENT, entStage, entFx, dropEnt, SUP_R, supInfo, forage, entRate, ENT_PASSIVE, workAt, trapInfo, trapped, lunarOf, eraOf, lunarTxt, dayTxt, say, order, attackArmy, stop, enterPlace, enterPart, enterFit, roomOf, roomLeft, menIn, fits, siegeNeed, waterOf, slipChance, raidPlan, raidGo, RAID_H, leavePlace, split, merge, speedOf, powOf, strength, hostile, fieldOK, inBattle, withdraw, wdCost, assault, surrender, capture, defenders, nearPlace, retreatTo, enemyBlock,
    vpOf, sideMen, supply, step, AB, HAS, reorg, setCommander, applyCmd, fixRoles, setRole, genETA, canSendGen, sendGen, GEN_KMH, checkEnd, startBattle, joinBattle, destroy, CONTACT, JOIN, edgeH };
})();
if (typeof module !== 'undefined') module.exports = { SIM, SCEN };
