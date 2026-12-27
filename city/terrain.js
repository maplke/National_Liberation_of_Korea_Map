'use strict';
// 지형 생성과 등고선 추적
const G = 20, GX = W / G + 1, GY = H / G + 1;
let T = null;

function makeNoise(seed) {
  const r = RNG(seed), p = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) p[i] = r();
  const at = (i, j) => p[((j & 255) << 8) | (i & 255)];
  const n = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
  return (x, y, o = 4) => { let s = 0, a = .5, t = 0; for (let k = 0; k < o; k++) { s += a * n(x, y); t += a; a *= .5; x = x * 2 + 17.3; y = y * 2 + 9.1; } return s / t; };
}

// 등고선 추적: 값 배열에서 level 선을 이어진 폴리라인으로 만든다
function trace(f, level, pad, Q = { nx: GX, ny: GY, g: G, x: 0, y: 0 }) {
  const off = pad === undefined ? 0 : 1, nx = Q.nx + 2 * off, ny = Q.ny + 2 * off;
  const val = (i, j) => { i -= off; j -= off; return i < 0 || j < 0 || i >= Q.nx || j >= Q.ny ? pad : f[j * Q.nx + i]; };
  const pts = new Map(), adj = new Map();
  const cross = (i, j, v) => { // v=0 가로변, 1 세로변
    const k = (j * nx + i) * 2 + v;
    if (!pts.has(k)) {
      const a = val(i, j) - level, b = (v ? val(i, j + 1) : val(i + 1, j)) - level, t = a / (a - b);
      pts.set(k, [Q.x + (i - off + (v ? 0 : t)) * Q.g, Q.y + (j - off + (v ? t : 0)) * Q.g]); adj.set(k, []);
    }
    return k;
  };
  const link = (a, b) => { adj.get(a).push(b); adj.get(b).push(a); };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = val(i, j) > level, b = val(i + 1, j) > level, c = val(i + 1, j + 1) > level, d = val(i, j + 1) > level;
    const m = a + 2 * b + 4 * c + 8 * d; if (m === 0 || m === 15) continue;
    const t = () => cross(i, j, 0), r = () => cross(i + 1, j, 1), o = () => cross(i, j + 1, 0), l = () => cross(i, j, 1);
    if (m === 1 || m === 14) link(l(), t()); else if (m === 2 || m === 13) link(t(), r());
    else if (m === 4 || m === 11) link(r(), o()); else if (m === 8 || m === 7) link(l(), o());
    else if (m === 3 || m === 12) link(l(), r()); else if (m === 6 || m === 9) link(t(), o());
    else if (m === 5) { link(l(), t()); link(r(), o()); } else { link(t(), r()); link(l(), o()); }
  }
  const seen = new Set(), out = [];
  const walk = k0 => {
    const line = []; let k = k0, prev = -1;
    while (k !== undefined && !seen.has(k)) { seen.add(k); line.push(pts.get(k)); const n = adj.get(k); const nx2 = n[0] !== prev && !seen.has(n[0]) ? n[0] : n[1]; prev = k; k = nx2; }
    const closed = adj.get(k0).length === 2;
    if (line.length > 2) { const s = chaikin(line, closed); s.closed = closed; out.push(s); }
  };
  for (const [k, a] of adj) if (a.length === 1 && !seen.has(k)) walk(k);
  for (const k of adj.keys()) if (!seen.has(k)) walk(k);
  return out;
}
function chaikin(p, closed) {
  const n = p.length, q = []; if (!closed) q.push(p[0]);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = p[i], b = p[(i + 1) % n]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); }
  if (!closed) q.push(p[n - 1]); return q;
}
function toPath(lines) {
  const p = new Path2D();
  for (const l of lines) { p.moveTo(l[0][0], l[0][1]); for (let i = 1; i < l.length; i++) p.lineTo(l[i][0], l[i][1]); if (l.closed) p.closePath(); }
  return p;
}

// tv 1: 첫 판의 지형. 저장된 도시를 위해 남긴다. tv 2: 섬과 굴곡진 만이 있는 남해안
function genTerrain(seed, tv = 1) {
  const r = RNG(seed * 7919 + 13), N = makeNoise(seed), ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  const fx = .36 + r() * .14;
  const riverX = y => W * fx + 300 * Math.sin(y / 640 + ph[0]) + 120 * Math.sin(y / 270 + ph[1]);
  const riverHW = y => 38 + y / H * 58;
  const coastY = x => H * (tv > 1 ? .75 : .87) + 130 * Math.sin(x / 720 + ph[2]) + 55 * Math.sin(x / 260 + ph[3]);
  const isl = [];
  if (tv > 1) for (let k = 0; k < 90 && isl.length < 9; k++) { const q = { x: 200 + r() * (W - 400), r: 70 + r() * r() * 260 }; q.y = coastY(q.x) + q.r * .8 + 60 + r() * 420; if (q.y + q.r < H - 230 && (q.x < W - 1000 || q.y < H - 800) && Math.abs(q.x - riverX(H * .8)) > q.r + 160 && isl.every(o => hyp(o.x - q.x, o.y - q.y) > (o.r + q.r) * 1.25 + 40)) isl.push(q); }
  const islD = (x, y) => { let m = -999; for (const q of isl) { const D = hyp(x - q.x, (y - q.y) * 1.2); if (D < q.r * 2.2) m = Math.max(m, q.r - D + (N(x / 170 + q.r, y / 170, 3) - .5) * q.r * 1.1); } return m; };
  const land = (x, y) => {
    const s = (riverX(y + 20) - riverX(y - 20)) / 40;
    return Math.max(Math.min(Math.abs(x - riverX(y)) / Math.sqrt(1 + s * s) - riverHW(y), (coastY(x) - y) * .92 + (tv > 1 ? (N(x / 360 + 11, y / 360 + 5, 4) - .56) * 1000 * (1 - smooth(80, 700, Math.abs(coastY(x) - y))) : 0)), islD(x, y));
  };
  const hills = (x, y) => Math.pow(clamp((N(x / 950, y / 950, 5) - .4) / .5, 0, 1), 1.25) * 380;
  // 시작 지점: 강 동쪽에서 가장 평평한 곳
  let best = null;
  for (let y = tv > 1 ? 1600 : 1000; y < 2300; y += tv > 1 ? 25 : 100) {
    const x = riverX(y) + riverHW(y) + 900; let s = 0;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) s += hills(x + i * 200, y + j * 180) + Math.max(0, 500 - land(x + i * 200, y + j * 180)) * (tv > 1 ? 0 : .02);
    if (tv > 1) { let m = 999; for (let q = -500; q <= 460; q += 40) m = Math.min(m, land(x + q, y + 345)); s = s * .02 + Math.abs(m - 35) * 10; } // 항구: 남쪽 끝 길이 바다에 닿을 만한 자리
    if (!best || s < best.s) best = { x, y, s };
  }
  const start = { x: Math.round(best.x), y: best.y };
  const railY = x => tv > 1 ? start.y - 600 + 70 * Math.sin(x / 900 + ph[1]) : Math.min(start.y + 640 + 90 * Math.sin(x / 900 + ph[1]), coastY(x) - 150);
  const h = new Float32Array(GX * GY), wood = new Float32Array(GX * GY), pad = new Float32Array(GX * GY);
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    const x = i * G, y = j * G, d = land(x, y), k = j * GX + i;
    if (d < 0) { h[k] = Math.max(-14, d * .09); wood[k] = -1; continue; }
    const flat = smooth(450, 1250, hyp(x - start.x, (y - start.y) * 1.15));
    h[k] = Math.min(.5, d * .09) + Math.min(d, 900) * .008 + smooth(60, 500, d) * N(x / 400 + 50, y / 400, 3) * 7 + smooth(200, 1400, d) * hills(x, y) * lerp(.03, 1, flat) + (tv > 1 ? Math.max(0, islD(x, y)) * .42 + smooth(60, 500, d) * smooth(500, 1100, y - start.y) * N(x / 260 + 3, y / 260, 3) * 60 * flat : 0);
    wood[k] = N(x / 520 + 90, y / 520 + 40, 4) - .53 + clamp(h[k] / 500, 0, .2) - (1 - flat) * .1 - (d < 50 ? .3 : 0);
    pad[k] = h[k] < 26 ? N(x / 600 + 200, y / 600 + 7, 3) : 0;
  }
  const t = T = { seed, tv, isl, h, wood, land, riverX, riverHW, coastY, railY, start };
  t.coast = trace(h, 0, 5); t.waterPath = toPath(t.coast);
  // 물결선: 해안까지의 거리장
  const sd = new Float32Array(GX * GY).fill(1), hash = new Map(), hk = (a, b) => a * 1000 + b;
  for (const l of t.coast) for (const p of l) { const k = hk(Math.floor(p[0] / 40), Math.floor(p[1] / 40)); (hash.get(k) || hash.set(k, []).get(k)).push(p); }
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) if (h[j * GX + i] < 0) {
    let m = 140; const a = Math.floor(i * G / 40), b = Math.floor(j * G / 40);
    for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) for (const p of hash.get(hk(a + u, b + v)) || []) m = Math.min(m, hyp(p[0] - i * G, p[1] - j * G));
    sd[j * GX + i] = -m;
  } else sd[j * GX + i] = 6;
  t.wlines = [6, 14, 25, 39, 57, 80, 108].map(d => toPath(trace(sd, -d)));
  t.stip = []; for (let k = 0; k < 26000; k++) { const x = r() * W, y = r() * H, d = -grid(sd, x, y); if (d > 6 && r() < (1 - smooth(20, 135, d)) * .9) t.stip.push(x, y); }
  t.cont = []; t.contLab = [];
  for (let lv = 10; lv < 400; lv += 10) {
    const ls = trace(h, lv); if (!ls.length) break;
    t.cont.push({ lv, path: toPath(ls), idx: lv % 50 === 0 });
    if (lv % 50 === 0) for (const l of ls) for (let i = 30; i + 4 < l.length; i += 190) { const a = l[i - 3], b = l[i + 3]; t.contLab.push({ x: l[i][0], y: l[i][1], a: Math.atan2(b[1] - a[1], b[0] - a[0]), t: lv }); }
  }
  t.woodPath = toPath(trace(wood, 0, -1));
  // 나무, 논, 우모
  t.trees = []; t.paddy = [];
  for (let y = 16; y < H; y += 30) for (let x = 16; x < W; x += 30) {
    const px = x + (r() - .5) * 20, py = y + (r() - .5) * 20, w = grid(wood, px, py), e = hAt(px, py);
    if (w > .01 && r() < .62) t.trees.push({ x: px, y: py, c: e > 70 ? 1 : 0, r: 4 + r() * 2.5 });
    else if (w < -.05 && e > 1 && grid(pad, px, py) > .57 && r() < .55) t.paddy.push({ x, y: y + (Math.floor(x / 30) % 2) * 15 });
  }
  t.hach = [[], [], []];
  for (let y = 12; y < H; y += 19) for (let x = 12; x < W; x += 19) {
    const px = x + (r() - .5) * 12, py = y + (r() - .5) * 12, g = grad(px, py), m = hyp(g[0], g[1]);
    if (m > .07 && hAt(px, py) > 6) { const L = 11 + r() * 8; t.hach[m > .32 ? 2 : m > .17 ? 1 : 0].push(px, py, px - g[0] / m * L, py - g[1] / m * L); }
  }
  // 산 정상
  t.peaks = [];
  for (let j = 8; j < GY - 8; j++) for (let i = 8; i < GX - 8; i++) {
    const v = h[j * GX + i]; if (v < 60) continue; let ok = true;
    for (let u = -7; u <= 7 && ok; u++) for (let w2 = -7; w2 <= 7; w2++) if (h[(j + u) * GX + i + w2] > v) { ok = false; break; }
    if (ok) t.peaks.push({ x: i * G, y: j * G, h: v });
  }
  t.peaks.sort((a, b) => b.h - a.h);
  const pn = '매봉 국사봉 망월산 솔봉 문필봉 옥녀봉 시루봉 장군봉 노적봉 형제봉 감투봉 두리봉'.split(' ');
  t.peaks = t.peaks.filter((p, i) => t.peaks.findIndex(q => hyp(p.x - q.x, p.y - q.y) < 420) === i).slice(0, 12).map((p, i) => ({ ...p, name: pn[i] }));
  const inm = '솔섬 매화섬 대섬 학섬 밤섬 소섬 까치섬 돌섬 닭섬'.split(' '); isl.sort((a, b) => b.r - a.r).forEach((q, i) => q.name = inm[i]);
  t.shade = shadeImage(h);
  return t;
}
function shadeImage(h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'), y = document.createElement('canvas'); c.width = y.width = GX; c.height = y.height = GY;
  const g = c.getContext('2d'), im = g.createImageData(GX, GY), g2 = y.getContext('2d'), i2 = g2.createImageData(GX, GY);
  const tint = [[0, [226, 232, 186]], [40, [236, 230, 178]], [90, [240, 214, 150]], [160, [226, 180, 118]], [260, [196, 140, 92]]];
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    const k = j * GX + i, dx = (h[j * GX + Math.min(GX - 1, i + 1)] - h[j * GX + Math.max(0, i - 1)]) / 40, dy = (h[Math.min(GY - 1, j + 1) * GX + i] - h[Math.max(0, j - 1) * GX + i]) / 40;
    const s = h[k] < 0 ? 0 : clamp(-(dx + dy) * 1.6, 0, 1);
    im.data.set([70, 50, 40, s * 255], k * 4);
    let a = 0; while (a < tint.length - 2 && tint[a + 1][0] < h[k]) a++;
    const u = clamp((h[k] - tint[a][0]) / (tint[a + 1][0] - tint[a][0]), 0, 1);
    i2.data.set([0, 1, 2].map(q => lerp(tint[a][1][q], tint[a + 1][1][q], u)).concat(h[k] < 8 ? 60 : 190), k * 4);
  }
  g.putImageData(im, 0, 0); g2.putImageData(i2, 0, 0); return { shade: c, hyps: y };
}
function grid(f, x, y) {
  x = clamp(x / G, 0, GX - 1.001); y = clamp(y / G, 0, GY - 1.001); const i = x | 0, j = y | 0, k = j * GX + i;
  return lerp(lerp(f[k], f[k + 1], x - i), lerp(f[k + GX], f[k + GX + 1], x - i), y - j);
}
const hAt = (x, y) => grid(T.h, x, y);
const grad = (x, y) => [(hAt(x + 12, y) - hAt(x - 12, y)) / 24, (hAt(x, y + 12) - hAt(x, y - 12)) / 24];
const railDist = (x, y) => { const s = (T.railY(x + 10) - T.railY(x - 10)) / 20; return Math.abs(y - T.railY(x)) / Math.sqrt(1 + s * s); };
