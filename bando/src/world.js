/* ===== world.js ===== */
/* 지도 자료 → 영지·속현·경계·길. 바뀌지 않는 것만 담는다 */
const GEO = (() => {
  'use strict';
  const { hyp, clamp } = SIM;
  const SP = { 20: 1, 21: 0.8, 22: 0.62, 10: 0.85, 11: 0.68, 12: 0.5 }; // 등급×10 + 지형 → 걸음 배율
  const KMD = 27; // 평지 큰길에서 하루에 걷는 거리
  function heap() { const a = []; return { get n() { return a.length; }, push(k, v) { let i = a.length; a.push([k, v]); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }, pop() { const r = a[0], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return r; } }; }
  function build(raw, D) {
    const M = SIM.prepMap(raw), n = M.nv, W = { M, F: [], E: [], by: {}, D };
    // 도 이름표
    const ct = Uint8Array.from(atob(raw.ctry), c => c.charCodeAt(0));
    const provAt = (x, y) => { const cx = Math.floor(x / M.cs), cy = Math.floor(y / M.cs); for (let r = 0; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= M.gw || Y >= M.gh) continue; const v = raw.ctryCodes[ct[Y * M.gw + X]]; if (v && D.prov[v]) return v; } return 'GYEONGGI'; };
    // 1) 본성 고르기
    const subs = [];
    raw.cities.forEach(([nm0, x, y, size, port]) => {
      if (D.skip.includes(nm0)) return; const nm = D.alias[nm0] || nm0;
      const seat = (size >= 1 && !D.demote.includes(nm0)) || D.promote.includes(nm0), v = M.nearV(x, y, 40);
      const c = { nm, kj: D.hanja[nm] || (raw.kanji || {})[nm0] || '', x, y, size: Math.max(size, seat ? 1 : 0), port: !!port, v };
      if (!seat) { subs.push(c); return; }
      c.id = W.F.length; c.prov = D.provFix[nm] || provAt(x, y); c.subs = []; c.nb = []; c.sp = D.special[nm] || null; W.F.push(c); W.by[nm] = c;
    });
    // 2) 길로 가장 가까운 본성 (여러 곳에서 함께 출발하는 최단 길)
    const adj = Array.from({ length: n }, () => []);
    for (const [a, b, c] of M.edges) {
      const L = hyp(M.vx[a] - M.vx[b], M.vy[a] - M.vy[b]), zm = Math.max(M.ve[a], M.ve[b]), gr = Math.abs(M.ve[a] - M.ve[b]) / (L * 1000 + 1e-6);
      const t = c > 2 ? 3 : zm >= 700 || (zm >= 350 && gr >= 0.06) ? 2 : zm >= 350 || gr >= 0.03 ? 1 : 0;
      const d = c > 2 ? L / 90 + 0.4 : L / (KMD * SP[c * 10 + t]);
      adj[a].push([b, d, L, t]); adj[b].push([a, d, L, t]);
    }
    const lab = new Int16Array(n).fill(-1), dist = new Float64Array(n).fill(1e9), prev = new Int32Array(n).fill(-1), pe = new Array(n), H = heap();
    for (const f of W.F) { lab[f.v] = f.id; dist[f.v] = 0; H.push(0, f.v); }
    while (H.n) { const [d, u] = H.pop(); if (d > dist[u] + 1e-9) continue; for (const e of adj[u]) { const nd = d + e[1]; if (nd < dist[e[0]] - 1e-9) { dist[e[0]] = nd; lab[e[0]] = lab[u]; prev[e[0]] = u; pe[e[0]] = e; H.push(nd, e[0]); } } }
    // 3) 이웃한 영지끼리의 길: 경계를 넘는 길 가운데 가장 빠른 것
    const best = new Map();
    for (let u = 0; u < n; u++) for (const e of adj[u]) { const v = e[0]; if (u > v || lab[u] < 0 || lab[v] < 0 || lab[u] === lab[v]) continue; const a = Math.min(lab[u], lab[v]), b = Math.max(lab[u], lab[v]), k = a * 1000 + b, d = dist[u] + e[1] + dist[v]; const o = best.get(k); if (!o || d < o.d) best.set(k, { d, a, b, u: lab[u] === a ? u : v, v: lab[u] === a ? v : u, e }); }
    const back = u => { const L = [[u, null]]; while (prev[u] >= 0) { L.push([prev[u], pe[u]]); u = prev[u]; } return L; };
    for (const o of best.values()) {
      const L = back(o.u).reverse(), R = back(o.v), pts = [], len = [0], kind = [0, 0, 0, 0]; let km = 0;
      const seq = L.map(q => q[0]).concat(R.map(q => q[0]));
      for (let i = 0; i < seq.length; i++) { pts.push(M.vx[seq[i]], M.vy[seq[i]]); if (i) { const e = adj[seq[i - 1]].filter(z => z[0] === seq[i]).sort((p, q) => p[1] - q[1])[0]; km += e[2]; kind[e[3]] += e[2]; len.push(km); } }
      if (km > 330) continue;
      const E = { id: W.E.length, a: o.a, b: o.b, km, days: o.d, pts, len, sea: kind[3] > km * 0.35, hard: (kind[1] * 0.5 + kind[2]) / Math.max(1, km) };
      W.E.push(E); W.F[E.a].nb.push([E.b, E.id]); W.F[E.b].nb.push([E.a, E.id]);
    }
    // 이어지지 않는 섬은 뱃길로 잇는다
    for (const [p, r, mid] of D.lanes) { const A = W.by[p], B = W.by[r], pts = [A.x, A.y].concat(mid.flatMap(([lo, la]) => M.P(lo, la)), [B.x, B.y]), len = [0]; let km = 0; for (let i = 2; i < pts.length; i += 2) { km += hyp(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]); len.push(km); } const E = { id: W.E.length, a: A.id, b: B.id, km, days: km / 70 + 1.5, pts, len, sea: true, lane: true, hard: 0 }; W.E.push(E); A.nb.push([B.id, E.id]); B.nb.push([A.id, E.id]); }
    // 4) 영지의 땅: 길 꼭짓점에서 번져 나간 칸 (3km)
    const C = 3, gw = Math.ceil(M.W / C), gh = Math.ceil(M.H / C), g = new Int16Array(gw * gh).fill(-1); let q = [];
    const out = document_free_mask(M, raw, gw, gh, C);
    for (let i = 0; i < n; i++) if (lab[i] >= 0) { const k = clamp(Math.floor(M.vy[i] / C), 0, gh - 1) * gw + clamp(Math.floor(M.vx[i] / C), 0, gw - 1); if (g[k] < 0) { g[k] = lab[i]; q.push(k); } }
    while (q.length) { const nx = []; for (const k of q) { const x = k % gw; for (const [d, ok] of [[1, x < gw - 1], [-1, x > 0], [gw, true], [-gw, true]]) { const j = k + d; if (!ok || j < 0 || j >= g.length || g[j] >= 0 || out[j]) continue; g[j] = g[k]; nx.push(j); } } q = nx; }
    // 들쭉날쭉한 칸을 이웃 다수로 두 번 다듬는다
    for (let r = 0; r < 2; r++) { const s = g.slice(); for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) { const k = y * gw + x; if (s[k] < 0) continue; const m = {}; let b = s[k], bn = 0; for (const d of [0, 1, -1, gw, -gw, gw + 1, gw - 1, -gw + 1, -gw - 1]) { const v = s[k + d]; if (v < 0) continue; m[v] = (m[v] || 0) + 1; if (m[v] > bn) { bn = m[v]; b = v; } } if (bn >= 6) g[k] = b; } }
    W.grid = { C, gw, gh, g };
    W.fiefAt = (x, y) => { const X = Math.floor(x / C), Y = Math.floor(y / C); return X < 0 || Y < 0 || X >= gw || Y >= gh ? -1 : g[Y * gw + X]; };
    for (const s of subs) { const l = lab[s.v]; if (l >= 0) W.F[l].subs.push(s); }
    arcs(W);
    W.edge = (a, b) => { const e = W.F[a].nb.find(z => z[0] === b); return e ? W.E[e[1]] : null; };
    // 길 위의 자리: E 의 a쪽 끝에서 k(0~1) 만큼
    W.along = (E, k) => { const s = k * E.km; let i = 1; while (i < E.len.length - 1 && E.len[i] < s) i++; const l0 = E.len[i - 1], l1 = E.len[i], f = l1 > l0 ? (s - l0) / (l1 - l0) : 0; return [E.pts[i * 2 - 2] + (E.pts[i * 2] - E.pts[i * 2 - 2]) * f, E.pts[i * 2 - 1] + (E.pts[i * 2 + 1] - E.pts[i * 2 - 1]) * f]; };
    // 물산의 바탕 수치
    for (const f of W.F) { const p = D.prov[f.prov]; f.fert = p.fert * (f.size === 3 ? 1.05 : 1); f.pop0 = [0, 34000, 60000, 92000][f.size] + f.subs.length * 7500; if (f.port || f.sp === 'fish' || f.sp === 'salt') f.sea = true; f.hill = M.ve[f.v] > 180 || ['남한산성', '영변', '문경', '거창', '강계', '갑산', '구성'].includes(f.nm); f.cx = f.x; f.cy = f.y; }
    { const sx = new Float64Array(W.F.length), sy = sx.slice(), sn = sx.slice(); for (let i = 0; i < g.length; i++) if (g[i] >= 0 && !out[i]) { const v = M.terr((i % gw + 0.5) * C, (Math.floor(i / gw) + 0.5) * C); if (v.water) continue; sx[g[i]] += (i % gw + 0.5) * C; sy[g[i]] += (Math.floor(i / gw) + 0.5) * C; sn[g[i]]++; } for (const f of W.F) if (sn[f.id]) { f.cx = sx[f.id] / sn[f.id]; f.cy = sy[f.id] / sn[f.id]; f.area = sn[f.id]; } }
    return W;
  }
  // 나라 밖 땅은 칠하지 않는다
  function document_free_mask(M, raw, gw, gh, C) {
    const out = new Uint8Array(gw * gh);
    for (const r of M.neutral_) { for (let y = 0; y < gh; y++) { const Y = (y + 0.5) * C, xs = []; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const y1 = r[i + 1], y2 = r[j + 1]; if ((y1 > Y) !== (y2 > Y)) xs.push(r[i] + (Y - y1) / (y2 - y1) * (r[j] - r[i])); } xs.sort((a, b) => a - b); for (let q = 0; q + 1 < xs.length; q += 2) for (let x = Math.max(0, Math.ceil(xs[q] / C - 0.5)); x < Math.min(gw, xs[q + 1] / C - 0.5); x++) out[y * gw + x] ^= 1; } }
    return out;
  }
  // 경계선: 두 땅이 함께 쓰는 줄로 뽑아 다듬는다. 채우는 고리는 그 줄을 이어 만든다
  function arcs(W) {
    const { C, gw, gh, g } = W.grid, at = (x, y) => x < 0 || y < 0 || x >= gw || y >= gh ? -1 : g[y * gw + x], K = (x, y) => y * (gw + 1) + x, node = new Map();
    const add = (p, q, l, r) => { (node.get(p) || node.set(p, []).get(p)).push([q, l, r]); (node.get(q) || node.set(q, []).get(q)).push([p, r, l]); };
    for (let y = 0; y <= gh; y++) for (let x = 0; x <= gw; x++) { if (x < gw) { const u = at(x, y - 1), d = at(x, y); if (u !== d) add(K(x, y), K(x + 1, y), u, d); } if (y < gh) { const l = at(x - 1, y), r = at(x, y); if (l !== r) add(K(x, y), K(x, y + 1), r, l); } }
    const used = new Set(), key = (p, q) => p < q ? p * 1e6 + q : q * 1e6 + p, J = p => node.get(p).length !== 2, out = [], X = p => [(p % (gw + 1)) * C, Math.floor(p / (gw + 1)) * C];
    const walk = (p, e) => { const ch = [p]; let c = p, z = e; for (;;) { used.add(key(c, z[0])); ch.push(z[0]); const pv = c; c = z[0]; if (J(c) || c === p) break; const nx = node.get(c).find(w => w[0] !== pv); if (!nx || used.has(key(c, nx[0]))) break; z = nx; } return { ch, l: e[1], r: e[2] }; };
    for (const p of node.keys()) if (J(p)) for (const e of node.get(p)) if (!used.has(key(p, e[0]))) out.push(walk(p, e));
    for (const p of node.keys()) if (!J(p)) for (const e of node.get(p)) if (!used.has(key(p, e[0]))) { out.push(walk(p, e)); }
    const chaikin = (P, closed) => { const o = closed ? [] : [P[0]]; for (let i = 0; i < P.length - 1; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1]; if (closed || i) o.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25]); if (closed || i < P.length - 2) o.push([ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]); } o.push(closed ? o[0] : P[P.length - 1]); return o; };
    W.arcs = out.map(a => { let P = a.ch.map(X); const closed = a.ch[0] === a.ch[a.ch.length - 1]; // 계단을 성글게 솎은 뒤 둥글린다
      if (P.length > 6) { const Q = [P[0]]; for (let i = 2; i < P.length - 1; i += 3) Q.push([(P[i - 1][0] + P[i][0] + P[i + 1][0]) / 3, (P[i - 1][1] + P[i][1] + P[i + 1][1]) / 3]); Q.push(P[P.length - 1]); P = Q; } for (let i = 0; i < 2; i++) if (P.length > 2) P = chaikin(P, closed); return { l: a.l, r: a.r, a: a.ch[0], b: a.ch[a.ch.length - 1], p: P }; });
    // 고리: 영지마다 자기를 끼고 도는 줄을 끝점으로 잇는다
    W.rings = W.F.map(f => { const L = W.arcs.filter(a => a.l === f.id || a.r === f.id), left = new Set(L), R = []; while (left.size) { const a = left.values().next().value; left.delete(a); let ring = a.p.slice(), end = a.b; const st = a.a; let gd = 0; while (end !== st && gd++ < 400) { let nx = null, rev = false; for (const z of left) { if (z.a === end) { nx = z; break; } if (z.b === end) { nx = z; rev = true; break; } } if (!nx) break; left.delete(nx); ring = ring.concat(rev ? nx.p.slice().reverse() : nx.p); end = rev ? nx.a : nx.b; } R.push(ring); } return R; });
  }
  return { build };
})();
