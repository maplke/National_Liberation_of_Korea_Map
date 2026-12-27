'use strict';
// 상태와 도로망
let S = null;
const HS = 80, REACH = 64;
let ehash = new Map(), cells = [], chash = new Map(), front = [], netVer = 0;
const hkey = (x, y) => Math.floor(x / HS) * 4096 + Math.floor(y / HS);
const ckey = (x, y) => Math.floor(x / C) * 4096 + Math.floor(y / C);

function newState(seed, name) {
  genTerrain(seed, 2); ehash = new Map(); cells = []; chash = new Map();
  S = { v: 1, tv: 2, y0: 1931, seed, name, nid: 1, day: 0, money: 75000, loan: 0, tax: { r: 10, c: 10, i: 10, o: 10 }, nodes: new Map(), edges: new Map(), blds: new Map(),
    mile: 0, pop: 0, news: [], hist: [], notes: [], era: -1, last: null, dem: [0, 80, 0, 0, 0, 40], used: 0, flags: {} };
  const y = T.start.y, a = addNode(W, y); a.out = 1;
  const b = addNode(T.start.x + 420, y), e = addEdge(a, b, [[W, y], [b.x, y]], 'high', '국도'); e.lock = 1;
  rebuildNet();
}
function addNode(x, y) { const n = { id: S.nid++, x, y, e: [] }; S.nodes.set(n.id, n); return n; }
function measure(e) {
  e.cum = [0]; for (let i = 1; i < e.pts.length; i++) e.cum.push(e.cum[i - 1] + hyp(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]));
  e.len = e.cum[e.cum.length - 1]; e.wet = []; let on = -1;
  for (let s = 0; s <= e.len + 8; s += 8) { const p = posAt(e, Math.min(s, e.len)), w = hAt(p[0], p[1]) < 0 && s <= e.len; if (w && on < 0) on = Math.max(0, s - 10); if (!w && on >= 0) { e.wet.push([on, Math.min(e.len, s + 4)]); on = -1; } }
}
function posAt(e, s) {
  let i = 1; while (i < e.cum.length - 1 && e.cum[i] < s) i++;
  const a = e.pts[i - 1], b = e.pts[i], L = e.cum[i] - e.cum[i - 1] || 1, t = (s - e.cum[i - 1]) / L;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / L, (b[1] - a[1]) / L];
}
function addEdge(a, b, pts, type, name) {
  const e = { id: S.nid++, a: a.id, b: b.id, type, pts, name, n: 0, load: 0 };
  measure(e); S.edges.set(e.id, e); a.e.push(e.id); b.e.push(e.id); hashEdge(e, 1); return e;
}
function delEdge(e) {
  hashEdge(e, 0); S.edges.delete(e.id);
  for (const k of [e.a, e.b]) { const n = S.nodes.get(k); if (!n) continue; n.e = n.e.filter(i => i !== e.id); if (!n.e.length && !n.out) S.nodes.delete(k); }
}
function hashEdge(e, add) {
  if (!add) { for (const k of e.hk) { const l = ehash.get(k); if (l) ehash.set(k, l.filter(s => s.e !== e)); } return; }
  e.hk = new Set();
  for (let i = 1; i < e.pts.length; i++) {
    const a = e.pts[i - 1], b = e.pts[i], L = e.cum[i] - e.cum[i - 1], n = Math.max(1, Math.ceil(L / HS));
    for (let j = 0; j < n; j++) {
      const s = { e, s0: e.cum[i - 1] + L * j / n, x1: lerp(a[0], b[0], j / n), y1: lerp(a[1], b[1], j / n), x2: lerp(a[0], b[0], (j + 1) / n), y2: lerp(a[1], b[1], (j + 1) / n) };
      const i0 = Math.floor((Math.min(s.x1, s.x2) - REACH) / HS), i1 = Math.floor((Math.max(s.x1, s.x2) + REACH) / HS), j0 = Math.floor((Math.min(s.y1, s.y2) - REACH) / HS), j1 = Math.floor((Math.max(s.y1, s.y2) + REACH) / HS);
      for (let u = i0; u <= i1; u++) for (let v = j0; v <= j1; v++) { const k = u * 4096 + v; (ehash.get(k) || ehash.set(k, []).get(k)).push(s); e.hk.add(k); }
    }
  }
}
function segNear(s, x, y) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L2 = dx * dx + dy * dy || 1, t = clamp(((x - s.x1) * dx + (y - s.y1) * dy) / L2, 0, 1), px = s.x1 + dx * t, py = s.y1 + dy * t;
  return { d: hyp(x - px, y - py), px, py, t, L: Math.sqrt(L2) };
}
function nearestEdge(x, y, max = REACH, ok) {
  let b = null;
  for (const s of ehash.get(hkey(x, y)) || []) { if (ok && !ok(s.e)) continue; const q = segNear(s, x, y); if (q.d <= max && (!b || q.d < b.d)) b = { e: s.e, d: q.d, x: q.px, y: q.py, s: s.s0 + q.t * q.L, tx: (s.x2 - s.x1) / q.L, ty: (s.y2 - s.y1) / q.L }; }
  return b;
}
function roadClear(x, y, r) { for (const s of ehash.get(hkey(x, y)) || []) if (segNear(s, x, y).d < ROADS[s.e.type].hw + r) return false; return true; }
function nearestNode(x, y, max) { let b = null, bd = max; for (const n of S.nodes.values()) { const d = hyp(n.x - x, n.y - y); if (d < bd) { bd = d; b = n; } } return b; }
function subPts(e, s0, s1) {
  const o = [posAt(e, s0).slice(0, 2)]; for (let i = 1; i < e.pts.length - 1; i++) if (e.cum[i] > s0 + .5 && e.cum[i] < s1 - .5) o.push(e.pts[i]); o.push(posAt(e, s1).slice(0, 2)); return o;
}
function splitAt(e, s) {
  if (s < 5) return S.nodes.get(e.a); if (s > e.len - 5) return S.nodes.get(e.b);
  const p = posAt(e, s), n = addNode(p[0], p[1]), a = S.nodes.get(e.a), b = S.nodes.get(e.b), p1 = subPts(e, 0, s), p2 = subPts(e, s, e.len);
  const e1 = addEdge(a, n, p1, e.type, e.name), e2 = addEdge(n, b, p2, e.type, e.name);
  for (const q of [e1, e2]) { q.lock = e.lock; q.tram = e.tram; q.load = e.load; q.act = e.act; }
  delEdge(e); return n;
}
function lineObj(pts) { const l = { pts }; l.cum = [0]; for (let i = 1; i < pts.length; i++) l.cum.push(l.cum[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); l.len = l.cum[l.cum.length - 1]; return l; }
function roadCost(pts, type) {
  const l = lineObj(pts); let c = 0;
  for (let s = 5; s < l.len; s += 10) { const p = posAt(l, s), g = grad(p[0], p[1]); c += 10 * ROADS[type].cost * (hAt(p[0], p[1]) < 0 ? 4 : 1 + hyp(g[0], g[1]) * 3); }
  return Math.round(c);
}
function roadProblem(pts) {
  const l = lineObj(pts); if (l.len < 16) return '너무 짧습니다';
  for (const p of pts) if (p[0] < 10 || p[1] < 10 || p[0] > W - 10 || p[1] > H - 10) return '도엽 밖입니다';
  for (let s = 0; s < l.len; s += 24) { const p = posAt(l, s); for (const b of blds4(p[0], p[1])) if (b.k && inRect(b, p[0], p[1], 2)) return SERV[b.k].name + '에 막혀 있습니다'; }
  return null;
}
const blds4 = (x, y) => { const o = []; for (const b of S.blds.values()) if (Math.abs(b.x - x) < 130 && Math.abs(b.y - y) < 130) o.push(b); return o; };
function segX(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], z = r[0] * s[1] - r[1] * s[0]; if (Math.abs(z) < 1e-6) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / z, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / z;
  return t >= -1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
}
function nodeFor(x, y) {
  const n = nearestNode(x, y, 9); if (n) return n;
  const q = nearestEdge(x, y, 8); return q ? splitAt(q.e, q.s) : addNode(x, y);
}
let actId = 1;
function addRoad(pts, type, name) {
  pts = pts.map(p => p.slice());
  const A = nodeFor(pts[0][0], pts[0][1]), B = nodeFor(...pts[pts.length - 1]); if (A === B && pts.length < 4) return 0;
  pts[0] = [A.x, A.y]; pts[pts.length - 1] = [B.x, B.y];
  if (!name) { const pre = A.e.map(i => S.edges.get(i)), pb = pre.length === 1 && pre[0]; let same = false;
    if (pb && pb.type !== 'high') { const at = pb.a === A.id ? posAt(pb, 0) : posAt(pb, pb.len), f = pb.a === A.id ? -1 : 1, L = hyp(pts[1][0] - A.x, pts[1][1] - A.y) || 1; same = f * (at[2] * (pts[1][0] - A.x) + at[3] * (pts[1][1] - A.y)) / L > .8; }
    name = same ? pb.name : newName(type); }
  const hits = [];
  for (let i = 1; i < pts.length; i++) for (const e of S.edges.values()) for (let j = 1; j < e.pts.length; j++) { const x = segX(pts[i - 1], pts[i], e.pts[j - 1], e.pts[j]); if (x) hits.push(x); }
  for (const h of hits) if (!nearestNode(h[0], h[1], 9)) { const q = nearestEdge(h[0], h[1], 3); if (q) splitAt(q.e, q.s); }
  const l = lineObj(pts), on = [{ n: A, s: 0 }, { n: B, s: l.len }];
  for (const n of S.nodes.values()) { if (n === A || n === B) continue; let bd = 9, bs = 0; for (let i = 1; i < pts.length; i++) { const q = segNear({ x1: pts[i - 1][0], y1: pts[i - 1][1], x2: pts[i][0], y2: pts[i][1] }, n.x, n.y); if (q.d < bd) { bd = q.d; bs = l.cum[i - 1] + q.t * q.L; } } if (bd < 9 && bs > 1 && bs < l.len - 1) on.push({ n, s: bs }); }
  on.sort((a, b) => a.s - b.s); let cost = 0;
  for (let i = 1; i < on.length; i++) {
    const a = on[i - 1], b = on[i]; if (b.s - a.s < 4 || a.n === b.n) continue;
    const p = subPts(l, a.s, b.s); p[0] = [a.n.x, a.n.y]; p[p.length - 1] = [b.n.x, b.n.y];
    const m = posAt(l, (a.s + b.s) / 2); if (nearestEdge(m[0], m[1], 6)) continue;
    const e = addEdge(a.n, b.n, p, type, name); e.act = actId; cost += roadCost(p, type);
  }
  return cost;
}
function newName(type) {
  const used = new Set([...S.edges.values()].map(e => e.name)); const suf = type === 'avenue' ? '대로' : type === 'lane' ? '골목' : type === 'high' ? '국도' : '로';
  for (let i = 0; i < 90; i++) { const n = RNAMES[(S.used + i) % RNAMES.length] + (i > 39 ? '제' + (Math.floor(i / 40) + 1) : '') + suf; if (!used.has(n)) { S.used += i + 1; return n; } } return suf;
}

// ---- 건물 사각형 ----
const outw = b => [-Math.sin(b.a) * b.sd, Math.cos(b.a) * b.sd];
function inRect(b, x, y, m = 0) { const dx = x - b.x, dy = y - b.y, c = Math.cos(b.a), s = Math.sin(b.a); return Math.abs(dx * c + dy * s) <= b.w / 2 + m && Math.abs(-dx * s + dy * c) <= b.d / 2 + m; }
function corners(b, m = 0) { const c = Math.cos(b.a), s = Math.sin(b.a), w = b.w / 2 + m, d = b.d / 2 + m; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [b.x + u * c - v * s, b.y + u * s + v * c]); }
function rectHit(a, b) {
  if (hyp(a.x - b.x, a.y - b.y) > (hyp(a.w, a.d) + hyp(b.w, b.d)) / 2) return false;
  const p = corners(a, -.8), q = corners(b, -.8);
  for (const r of [a.a, a.a + Math.PI / 2, b.a, b.a + Math.PI / 2]) { const c = Math.cos(r), s = Math.sin(r), f = l => { const v = l.map(o => o[0] * c + o[1] * s); return [Math.min(...v), Math.max(...v)]; }, [a0, a1] = f(p), [b0, b1] = f(q); if (a1 <= b0 || b1 <= a0) return false; }
  return true;
}
const samples = b => { const o = [[b.x, b.y]], k = corners(b), n = Math.max(2, Math.ceil(b.w / 24)), m = Math.max(2, Math.ceil(b.d / 24)); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m; o.push([lerp(lerp(k[0][0], k[1][0], u), lerp(k[3][0], k[2][0], u), v), lerp(lerp(k[0][1], k[1][1], u), lerp(k[3][1], k[2][1], u), v)]); } return o; };
function frontOf(b) { const o = outw(b); return [b.x - o[0] * b.d / 2, b.y - o[1] * b.d / 2]; }

// ---- 도로가 바뀔 때마다 지구 칸, 연결, 서비스 범위를 다시 계산 ----
function rebuildNet(zmem) {
  netVer++;
  for (const b of [...S.blds.values()]) if (!b.k && samples(b).some(p => !roadClear(p[0], p[1], -1.2))) S.blds.delete(b.id);
  const old = chash, find = (x, y) => { let z = null, bd = 11; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of old.get(ckey(x + i * C, y + j * C)) || []) if (c.z) { const d = hyp(c.x - x, c.y - y); if (d < bd) { bd = d; z = c; } } return z; };
  if (zmem) for (const [x, y, z, q] of zmem) { const k = ckey(x, y); (old.get(k) || old.set(k, []).get(k)).push({ x, y, z, q }); }
  const cand = [[], [], [], []];
  for (const e of S.edges.values()) {
    e.cells = [[], []]; const R = ROADS[e.type]; if (!R.zone) continue;
    const n = Math.floor(e.len / C), o = (e.len - n * C) / 2;
    for (let i = 0; i < n; i++) { const p = posAt(e, o + (i + .5) * C); for (let sd = 0; sd < 2; sd++) { const f = sd ? -1 : 1, nx = -p[3] * f, ny = p[2] * f; for (let d = 0; d < 4; d++) cand[d].push({ x: p[0] + nx * (R.hw + 1 + (d + .5) * C), y: p[1] + ny * (R.hw + 1 + (d + .5) * C), a: Math.atan2(p[3], p[2]), e, sd: f, si: sd, i, d, z: 0, b: 0 }); } }
  }
  const nh = new Map(); cells = [];
  for (let d = 0; d < 4; d++) for (const c of cand[d]) {
    const col = c.e.cells[c.si][c.i] || (c.e.cells[c.si][c.i] = []); if (d && !col[d - 1]) continue;
    if (c.x < 12 || c.y < 12 || c.x > W - 12 || c.y > H - 12 || hAt(c.x, c.y) < .4 || railDist(c.x, c.y) < 17) continue;
    const g = grad(c.x, c.y); if (hyp(g[0], g[1]) > .34 || !roadClear(c.x, c.y, C * .42)) continue;
    let ok = true; for (let i = -1; i <= 1 && ok; i++) for (let j = -1; j <= 1 && ok; j++) for (const q of nh.get(ckey(c.x + i * C, c.y + j * C)) || []) if (hyp(q.x - c.x, q.y - c.y) < C * .84) { ok = false; break; }
    if (!ok) continue;
    const was = find(c.x, c.y); if (was) { c.z = was.z; c.q = was.q || 0; } col[d] = c; cells.push(c); const k = ckey(c.x, c.y); (nh.get(k) || nh.set(k, []).get(k)).push(c);
  }
  chash = nh;
  for (const b of S.blds.values()) markCells(b, b.id);
  // 연결 성분
  let comp = 0; for (const n of S.nodes.values()) n.c = 0;
  for (const n of S.nodes.values()) if (!n.c) { comp++; const q = [n]; n.c = comp; while (q.length) { const u = q.pop(); for (const i of u.e) { const e = S.edges.get(i), v = S.nodes.get(e.a === u.id ? e.b : e.a); if (!v.c) { v.c = comp; q.push(v); } } } }
  for (const b of S.blds.values()) attach(b);
  tramNet(); coverage(); frontDirty = true;
  for (const t of T.trees) t.off = !roadClear(t.x, t.y, 4); for (const t of T.paddy) t.off = !roadClear(t.x, t.y, 4);
  onNet();
}
let frontDirty = true, lotDirty = true;
let onNet = () => {};
function markCells(b, id) { lotDirty = true; const R = hyp(b.w, b.d) / 2 + C; for (let x = b.x - R; x <= b.x + R + C; x += C) for (let y = b.y - R; y <= b.y + R + C; y += C) for (const c of chash.get(ckey(x, y)) || []) if (inRect(b, c.x, c.y, 1)) c.b = id; }
// 맞닿은 칸을 따라 한 블록을 모은다. 도로는 넘지 않는다
function blockOf(c) {
  const seen = new Set([c]), q = [c]; while (q.length) { const a = q.pop(); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const o of chash.get(ckey(a.x + i * C, a.y + j * C)) || []) if (!seen.has(o) && hyp(o.x - a.x, o.y - a.y) < C * 1.65) { seen.add(o); q.push(o); } } return [...seen];
}
// ---- 필지 모양. 앞은 길의 휨을 따르고 옆 경계는 이웃과 함께 쓰며, 겹치는 땅은 서로 잘라 나눈다 ----
const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
function cut(P, x, y, nx, ny) { // (nx,ny) 쪽 반평면만 남긴다
  const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], u = (a[0] - x) * nx + (a[1] - y) * ny, v = (b[0] - x) * nx + (b[1] - y) * ny; if (u >= 0) o.push(a); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o;
}
function apart(P, K) { // K의 변 가운데 P를 가장 많이 남기는 선으로 자른다
  let best = null, ba = -1; const s = Math.sign(area(K)) || 1; for (let i = 0; i < K.length; i++) { const a = K[i], b = K[(i + 1) % K.length], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < .5) continue; const o = cut(P, a[0], a[1], (b[1] - a[1]) / L * s, -(b[0] - a[0]) / L * s), A = o.length > 2 ? Math.abs(area(o)) : 0; if (A > ba) { ba = A; best = o; } } return best && ba > 12 ? best : P;
}
function quad(b, ext) {
  const e = S.edges.get(b.e), R = corners(b, -.2); if (!e || b.k) return R; const m = posAt(e, b.s); if (Math.abs(m[2] * Math.cos(b.a) + m[3] * Math.sin(b.a)) < .93) return R;
  const sd = (b.x - m[0]) * -m[3] + (b.y - m[1]) * m[2] >= 0 ? 1 : -1, hw = ROADS[e.type].hw + .5, side = s => { const p = posAt(e, s), k = Math.round(s / 8), h = q => { const v = Math.sin(e.id * 7.13 + k * 12.9 + sd * 3.1 + q) * 43758.5; return v - Math.floor(v) - .5; }, nx = -p[3] * sd, ny = p[2] * sd, D = hw + b.d + ext + h(1) * 5, t = h(2) * 4; return [[p[0] + nx * hw, p[1] + ny * hw], [p[0] + nx * D + p[2] * t, p[1] + ny * D + p[3] * t]]; };
  const u = side(b.s - b.w / 2), v = side(b.s + b.w / 2), P = [u[0], v[0], v[1], u[1]]; let g = 0; for (let i = 0; i < 4; i++) { const a = P[i], c = P[(i + 1) % 4], d = P[(i + 2) % 4]; g += Math.sign((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])); } return Math.abs(g) === 4 ? P : R;
}
function clearRoads(b, P) {
  for (const s of ehash.get(hkey(b.x, b.y)) || []) { if (s.e.id === b.e) continue; const hw = ROADS[s.e.type].hw + .5; let hit = false; for (let i = 0; i < P.length && !hit; i++) { const a = P[i], c = P[(i + 1) % P.length]; for (const t of [0, .33, .67]) if (segNear(s, lerp(a[0], c[0], t), lerp(a[1], c[1], t)).d < hw - .3) { hit = true; break; } }
    if (!hit) continue; const L = hyp(s.x2 - s.x1, s.y2 - s.y1) || 1, nx = -(s.y2 - s.y1) / L, ny = (s.x2 - s.x1) / L, f = (b.x - s.x1) * nx + (b.y - s.y1) * ny >= 0 ? 1 : -1, o = cut(P, s.x1 + nx * hw * f, s.y1 + ny * hw * f, nx * f, ny * f); if (o.length > 2 && Math.abs(area(o)) > 12) P = o; } return P;
}
function lotPolys() {
  if (!lotDirty) return; lotDirty = false; const B = [...S.blds.values()].sort((a, b) => (b.k ? 1 : 0) - (a.k ? 1 : 0) || a.id - b.id), H = new Map(), key = (x, y) => Math.floor(x / 128) * 4096 + Math.floor(y / 128);
  B.forEach((b, i) => { b.no = i; const k = key(b.x, b.y); (H.get(k) || H.set(k, []).get(k)).push(b); });
  const near = b => { const o = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of H.get(key(b.x + i * 128, b.y + j * 128)) || []) if (q !== b && hyp(q.x - b.x, q.y - b.y) < (hyp(q.w, q.d) + hyp(b.w, b.d)) / 2 + 24) o.push(q); return o.sort((a, c) => a.no - c.no); };
  for (const b of B) { b.nb = near(b); let P = quad(b, 0); if (!b.k) { P = clearRoads(b, P); for (const o of b.nb) if (o.no < b.no) P = apart(P, o.p1); } b.p1 = P; }
  for (const b of B) { let P = b.p1; if (!b.k) { P = clearRoads(b, quad(b, 13)); for (const o of b.nb) P = apart(P, o.no < b.no ? o.pg : o.p1); } b.pg = P; }
  for (const b of B) b.nb = null;
}
function attach(b) { const f = frontOf(b), q = nearestEdge(f[0], f[1], 26); b.e = q ? q.e.id : 0; b.s = q ? q.s : 0; b.c = q ? S.nodes.get(q.e.a).c : 0; }
function removeB(b) { S.blds.delete(b.id); markCells(b, 0); frontDirty = true; }
function outComp() { for (const n of S.nodes.values()) if (n.out) return n.c; return 0; }

function tramNet() {
  for (const e of S.edges.values()) e.tOn = 0;
  for (const b of S.blds.values()) if (b.k === 'depot' && b.e) {
    const q = [S.edges.get(b.e)]; if (!q[0] || !q[0].tram) continue;
    while (q.length) { const e = q.pop(); if (e.tOn) continue; e.tOn = 1; for (const k of [e.a, e.b]) for (const i of S.nodes.get(k).e) { const f = S.edges.get(i); if (f.tram && !f.tOn) q.push(f); } }
  }
}
// 서비스 범위는 직선거리가 아니라 도로를 따라 퍼진다
function coverage() {
  for (const n of S.nodes.values()) n.cv = { health: 0, edu: 0, fire: 0, police: 0, park: 0 };
  for (const b of S.blds.values()) {
    const D = b.k && SERV[b.k]; if (!D || !D.kind || !b.e) continue; const e = S.edges.get(b.e); if (!e) continue;
    const dist = new Map(), hp = new Heap(); hp.push(b.s, e.a); hp.push(e.len - b.s, e.b);
    while (hp.n) { const [d, k] = hp.pop(); if (dist.has(k) || d > D.r) continue; dist.set(k, d); const n = S.nodes.get(k); for (const i of n.e) { const f = S.edges.get(i), o = f.a === k ? f.b : f.a; if (!dist.has(o)) hp.push(d + f.len, o); } }
    for (const [k, d] of dist) { const cv = S.nodes.get(k).cv; cv[D.kind] = Math.min(1, cv[D.kind] + Math.pow(1 - d / D.r, .6)); }
    e.own = e.own || {};
  }
  for (const b of S.blds.values()) if (!b.k) cover(b);
}
function cover(b) {
  b.cv = { health: 0, edu: 0, fire: 0, police: 0, park: 0 }; const e = S.edges.get(b.e); if (!e) return;
  const p = S.nodes.get(e.a).cv, q = S.nodes.get(e.b).cv, t = b.s / e.len; for (const k in b.cv) b.cv[k] = lerp(p[k], q[k], t);
}
class Heap {
  constructor() { this.a = []; } get n() { return this.a.length; }
  push(k, v) { const a = this.a; let i = a.length; a.push([k, v]); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, r = a[0], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return r; }
}
function route(from, to) {
  const goal = S.nodes.get(to), g = new Map([[from, 0]]), came = new Map(), done = new Set(), hp = new Heap(); hp.push(0, from);
  while (hp.n) {
    const k = hp.pop()[1]; if (k === to) { const p = []; let c = k; while (c !== from) { const m = came.get(c); p.push(m); c = m.dir ? m.e.a : m.e.b; } return p.reverse(); }
    if (done.has(k)) continue; done.add(k);
    for (const i of S.nodes.get(k).e) { const e = S.edges.get(i), o = e.a === k ? e.b : e.a; if (done.has(o)) continue; const c = g.get(k) + e.len / (ROADS[e.type].sp * flow(e)) + .15; if (c < (g.get(o) ?? 1e9)) { g.set(o, c); came.set(o, { e, dir: e.a === k }); const n = S.nodes.get(o); hp.push(c + hyp(n.x - goal.x, n.y - goal.y) / 95, o); } }
  }
  return null;
}
const flow = e => clamp(1.12 - e.load, .12, 1);

// ---- 도구 동작 ----
function plopAt(k, x, y) {
  const D = SERV[k], q = nearestEdge(x, y, REACH, e => ROADS[e.type].zone);
  if (!q) return { x, y, a: 0, sd: 1, w: D.w, d: D.d, k, bad: '도로 옆에 놓으세요' };
  const side = (x - q.x) * -q.ty + (y - q.y) * q.tx >= 0 ? 1 : -1, off = ROADS[q.e.type].hw + 1 + D.d / 2;
  const b = { k, x: q.x - q.ty * side * off, y: q.y + q.tx * side * off, a: Math.atan2(q.ty, q.tx), sd: side, w: D.w, d: D.d };
  const sm = samples(b);
  if (sm.some(p => p[0] < 8 || p[1] < 8 || p[0] > W - 8 || p[1] > H - 8)) b.bad = '도엽 밖입니다';
  else if (sm.some(p => hAt(p[0], p[1]) < .1)) b.bad = '물 위에는 지을 수 없습니다';
  else if (sm.some(p => !roadClear(p[0], p[1], .4))) b.bad = '다른 도로와 겹칩니다';
  else if (sm.some(p => railDist(p[0], p[1]) < 9)) b.bad = '철길과 겹칩니다';
  else if ([...S.blds.values()].some(o => o.k && rectHit(o, b))) b.bad = '다른 시설과 겹칩니다';
  else if (D.wet && !sm.some(p => T.land(p[0], p[1]) < 90)) b.bad = '강이나 바다 가까이에 놓으세요';
  else if (D.rail && railDist(b.x, b.y) > 120) b.bad = '철길 가까이에 놓으세요';
  else if (D.one && [...S.blds.values()].some(o => o.k === k)) b.bad = '하나만 지을 수 있습니다';
  else if (S.money < D.cost) b.bad = '예산이 부족합니다';
  return b;
}
function build(k, x, y) {
  const b = plopAt(k, x, y); if (b.bad) return b;
  for (const o of [...S.blds.values()]) if (!o.k && rectHit(o, b)) removeB(o);
  b.id = S.nid++; b.day = S.day; S.blds.set(b.id, b); S.money -= SERV[k].cost; markCells(b, b.id); attach(b); tramNet(); coverage(); frontDirty = true; S.last = { t: 'plop', id: b.id, cost: SERV[k].cost }; onNet(); return b;
}
function hitB(x, y) { for (const b of S.blds.values()) if (inRect(b, x, y)) return b; return null; }
function undo() {
  const l = S.last; if (!l) return false; S.last = null;
  if (l.t === 'plop') { const b = S.blds.get(l.id); if (b) { removeB(b); S.money += l.cost; tramNet(); coverage(); onNet(); } }
  else if (l.t === 'road') { for (const e of [...S.edges.values()]) if (e.act === l.act) delEdge(e); S.money += l.cost; rebuildNet(); }
  else if (l.t === 'zone') { for (const [c, [z, q]] of l.prev) { c.z = z; c.q = q; } frontDirty = true; onNet(); }
  return true;
}
function save() {
  return { ...S, nodes: [...S.nodes.values()].map(n => [n.id, Math.round(n.x * 10) / 10, Math.round(n.y * 10) / 10, n.out || 0]),
    edges: [...S.edges.values()].map(e => [e.id, e.a, e.b, e.type, e.name, e.lock || 0, e.tram || 0, e.pts.slice(1, -1).map(p => p.map(v => Math.round(v * 10) / 10))]),
    zones: cells.filter(c => c.z).map(c => [Math.round(c.x), Math.round(c.y), c.z, c.q || 0]),
    blds: [...S.blds.values()].map(b => [b.id, b.k || b.z, Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, +b.a.toFixed(3), b.sd, b.w, b.d, b.lv || 0, Math.round((b.occ || 0) * 10) / 10, b.day || 0]), last: null };
}
function load(o) {
  genTerrain(o.seed, o.tv); ehash = new Map(); cells = []; chash = new Map(); const z = o.zones;
  S = { ...o, nodes: new Map(), edges: new Map(), blds: new Map() }; delete S.zones;
  for (const [id, x, y, out] of o.nodes) S.nodes.set(id, { id, x, y, e: [], out });
  for (const [id, a, b, type, name, lock, tram, mid] of o.edges) { const A = S.nodes.get(a), B = S.nodes.get(b), e = { id, a, b, type, name, lock, tram, n: 0, load: 0, pts: [[A.x, A.y], ...mid, [B.x, B.y]] }; measure(e); S.edges.set(id, e); A.e.push(id); B.e.push(id); hashEdge(e, 1); }
  for (const [id, t, x, y, a, sd, w, d, lv, occ, day] of o.blds) S.blds.set(id, { id, ...(typeof t === 'string' ? { k: t } : { z: t, lv, occ, hp: 55, bad: 0 }), x, y, a, sd, w, d, day });
  rebuildNet(z);
}
