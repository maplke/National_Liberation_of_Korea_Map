'use strict';
// 지도 그리기. 바탕(지형)과 시가(도로·건물)를 따로 캐시하고, 차량과 도구 미리보기만 매 프레임 그린다
const SERIF = '"Nanum Myeongjo","Batang","AppleMyungjo",serif', TITLE = '"Song Myung","Nanum Myeongjo","Batang",serif';
let cam = { x: W / 2, y: H / 2, s: .8 }, VW = 800, VH = 600, DPR = 1, E = ERAS[0];
const TAU = Math.PI * 2;
const sx = x => (x - cam.x) * cam.s + VW / 2, sy = y => (y - cam.y) * cam.s + VH / 2, wx = x => (x - VW / 2) / cam.s + cam.x, wy = y => (y - VH / 2) / cam.s + cam.y;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const grain = (() => { const c = mk(256, 256), g = c.getContext('2d'), im = g.createImageData(256, 256), r = RNG(5), n = makeNoise(77);
  for (let i = 0; i < 65536; i++) { const x = i % 256, y = i >> 8, v = (r() - .5) * 26 + (n(x / 9, y / 70, 2) - .5) * 14; im.data.set(v > 0 ? [255, 250, 235, v * 1.5] : [90, 60, 25, -v * 1.6], i * 4); } g.putImageData(im, 0, 0); return c; })();
function hatchCv(col, gap, cross) { const n = gap * 2, c = mk(n * 2, n * 2), g = c.getContext('2d'); g.scale(2, 2); g.strokeStyle = col; g.lineWidth = .9; g.beginPath(); for (let i = -n; i <= n; i += gap) { g.moveTo(i, n); g.lineTo(i + n, 0); if (cross) { g.moveTo(i, 0); g.lineTo(i + n, n); } } g.stroke(); return c; }
const patCache = {};
function pattern(g, s, col, gap, cross) { const k = col + gap + (cross ? 1 : 0), c = patCache[k] || (patCache[k] = hatchCv(col, gap, cross)), p = g.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().scale(.5 / s)); return p; }

const layers = { base: { dirty: 1 }, city: { dirty: 1 } };
const dirtyBase = () => { layers.base.dirty = 1; layers.city.dirty = 1; }, dirtyCity = () => { layers.city.dirty = 1; };
let lastZoom = 0;
function refresh(l, fn, now) {
  const M = Math.min(200, VW * .2), w = Math.round(VW + 2 * M), h = Math.round(VH + 2 * M), px = cam.x - w / 2 / cam.s, py = cam.y - h / 2 / cam.s;
  const inside = l.cv && Math.abs(l.s / cam.s - 1) < .001 && l.x0 <= wx(0) && l.y0 <= wy(0) && l.x0 + l.w / l.s >= wx(VW) && l.y0 + l.h / l.s >= wy(VH);
  if (inside && !l.dirty) return; if (l.cv && l.s !== cam.s && now - lastZoom < 130) return;
  if (l.cv && inside && l.dirty && l.dirty !== 2 && now - (l.t || 0) < 220) return;
  if (!l.cv || l.w !== w || l.h !== h || l.dpr !== DPR) { l.cv = mk(w * DPR, h * DPR); l.w = w; l.h = h; l.dpr = DPR; }
  l.x0 = px; l.y0 = py; l.s = cam.s; l.t = now; l.dirty = 0; const g = l.cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, l.cv.width, l.cv.height);
  fn(g, { x0: px, y0: py, x1: px + w / cam.s, y1: py + h / cam.s, s: cam.s, k: DPR });
}
const setT = (g, v, ox = 0, oy = 0) => g.setTransform(v.s * v.k, 0, 0, v.s * v.k, -v.x0 * v.s * v.k + ox * v.k, -v.y0 * v.s * v.k + oy * v.k);
const vis = (v, x, y, m) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
function txt(g, t, x, y, size, col, o = {}) { // 화면 픽셀 크기로 글씨를 놓는다. 변환은 월드 좌표
  const s = o.s; g.save(); g.translate(x, y); if (o.a) g.rotate(o.a); g.scale(1 / s, 1 / s); g.font = `${o.i ? 'italic ' : ''}${o.b ? 700 : 400} ${size}px ${o.f || SERIF}`; g.textAlign = o.al || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (o.sp) { const ch = [...t], ws = ch.map(c => g.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0) + o.sp * (ch.length - 1); let q = -tot / 2; g.textAlign = 'left'; ch.forEach((c, i) => { if (o.halo) { g.strokeStyle = o.halo; g.lineWidth = 3; g.strokeText(c, q, 0); } g.fillStyle = col; g.fillText(c, q, 0); q += ws[i] + o.sp; }); }
  else { if (o.halo) { g.strokeStyle = o.halo; g.lineWidth = 3.2; g.strokeText(t, 0, 0); } g.fillStyle = col; g.fillText(t, 0, 0); } g.restore();
}

function paintBase(g, v) {
  const s = v.s, p = n => n / s, off = E.year < 1940 ? 1.1 : 0;
  g.fillStyle = E.margin; g.fillRect(0, 0, g.canvas.width, g.canvas.height); setT(g, v);
  g.fillStyle = E.paper; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  // 색판은 옛 인쇄물처럼 먹판과 조금 어긋난다
  setT(g, v, off, -off * .7);
  if (E.hyps && T.shade) { g.imageSmoothingEnabled = true; g.drawImage(T.shade.hyps, -G / 2, -G / 2, W + G, H + G); }
  if (E.wood) { g.fillStyle = E.wood; g.fill(T.woodPath, 'evenodd'); }
  if (E.shade && T.shade) { g.globalAlpha = E.shade * 2; g.drawImage(T.shade.shade, -G / 2, -G / 2, W + G, H + G); g.globalAlpha = 1; }
  g.fillStyle = E.water; g.fill(T.waterPath, 'evenodd');
  setT(g, v);
  g.strokeStyle = E.wline; T.wlines.forEach((w, i) => { if (s < .25 && i % 2) return; g.globalAlpha = .75 - i * .09; g.lineWidth = p(.9 - i * .07); g.stroke(w); }); g.globalAlpha = 1;
  g.lineWidth = p(1.3); g.stroke(T.waterPath);
  // 등고선 또는 우모
  g.strokeStyle = E.cont; for (const c of T.cont) { if (!c.idx && s < .28) continue; g.globalAlpha = c.idx ? E.ca : E.ca * .75; g.lineWidth = p(c.idx ? 1.35 : .65); g.stroke(c.path); }
  if (E.hach) { g.strokeStyle = '#6b4d2c'; g.globalAlpha = .62; [.55, .85, 1.35].forEach((w, i) => { const L = T.hach[i]; g.lineWidth = p(Math.max(.4, w * Math.min(1.5, .45 + s * .6))); g.beginPath(); for (let k = 0; k < L.length; k += 4) { if (s < .3 && k % 8) continue; if (vis(v, L[k], L[k + 1], 30)) { g.moveTo(L[k], L[k + 1]); g.lineTo(L[k + 2], L[k + 3]); } } g.stroke(); }); }
  g.globalAlpha = 1;
  if (s > .5) for (const c of T.contLab) if (vis(v, c.x, c.y, 20)) { let a = c.a; if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; txt(g, String(c.t), c.x, c.y, 9.5, E.cont, { s, a, halo: E.paper }); }
  // 물 이름
  const wl = (t, x, y, a, z) => txt(g, t, x, y, z, E.wline, { s, a, i: 1 }); const z = clamp(15 + s * 9, 13, 30);
  const rn = [...(/내$/.test(S.name) ? S.name : S.name + '강')]; for (const y of [560, 1900]) rn.forEach((c, i) => wl(c, T.riverX(y + i * 110), y + i * 110, 0, z));
  const cy = H - 120; for (const [i, c] of [...'남해만'].entries()) if (T.land(W * .62 + i * 190, cy) < 0) wl(c, W * .62 + i * 190, cy, 0, z * 1.35);
  // 방안선
  g.strokeStyle = E.grid; g.globalAlpha = E.gridOn ? .6 : .28; g.lineWidth = p(.7); g.beginPath(); for (let x = 500; x < W; x += E.gridOn ? 500 : 1000) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 500; y < H; y += E.gridOn ? 500 : 1000) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); g.globalAlpha = 1;
  // 접힌 자국
  for (let i = 1; i < 4; i++) for (const f of [0, 1]) { if (f && i === 3) continue; const q = f ? H * i / 3 : W * i / 4, gr = f ? g.createLinearGradient(0, q - 9, 0, q + 9) : g.createLinearGradient(q - 9, 0, q + 9, 0); gr.addColorStop(0, 'rgba(90,60,20,0)'); gr.addColorStop(.48, 'rgba(90,60,20,.13)'); gr.addColorStop(.52, 'rgba(255,250,230,.35)'); gr.addColorStop(1, 'rgba(255,250,230,0)'); g.fillStyle = gr; f ? g.fillRect(0, q - 9, W, 18) : g.fillRect(q - 9, 0, 18, H); }
  g.restore(); sheet(g, v);
  g.setTransform(v.k, 0, 0, v.k, 0, 0); g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, g.canvas.width, g.canvas.height);
}
// 도곽 밖 난외주기
function sheet(g, v) {
  const s = v.s, p = n => n / s; g.strokeStyle = E.ink; g.lineWidth = p(1); g.strokeRect(0, 0, W, H); g.lineWidth = p(3); g.strokeRect(-26, -26, W + 52, H + 52); g.lineWidth = p(.8); g.strokeRect(-36, -36, W + 72, H + 72);
  g.lineWidth = 9; g.beginPath(); for (let x = 0; x < W; x += 400) { g.moveTo(x, -13); g.lineTo(x + 200, -13); g.moveTo(x, H + 13); g.lineTo(x + 200, H + 13); } for (let y = 0; y < H; y += 400) { g.moveTo(-13, y); g.lineTo(-13, y + 200); g.moveTo(W + 13, y); g.lineTo(W + 13, y + 200); } g.stroke();
  const t = (a, x, y, z, o) => txt(g, a, x, y, z, E.ink, { s: 1, ...o }), y = dateOf(S.day).getFullYear();
  t(`${S.name} 시가전도`, W / 2, -165, 150, { f: TITLE, sp: 40 }); t('1:10,000', 0, -90, 58, { al: 'left' }); t(`${y}년 제${y - 1922}판`, W, -90, 58, { al: 'right' });
  t(`${E.print}  ·  등고선 간격 10미터`, 0, H + 110, 48, { al: 'left' }); t(`인구 ${won(S.pop)}명`, W, H + 110, 48, { al: 'right' });
  g.lineWidth = 3; const bx = W / 2 - 500; for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? E.paper : E.ink; g.fillRect(bx + i * 200, H + 95, 200, 18); g.strokeRect(bx + i * 200, H + 95, 200, 18); t(String(i * 200), bx + i * 200, H + 150, 38); } t('1000 m', bx + 1010, H + 150, 38);
}

function edgePath(g, e, s0 = 0, s1 = e.len, o = 0) {
  const P = s0 > 0 || s1 < e.len ? subPts(e, s0, s1) : e.pts;
  for (let i = 0; i < P.length; i++) { let x = P[i][0], y = P[i][1]; if (o) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], L = hyp(b[0] - a[0], b[1] - a[1]) || 1; x -= (b[1] - a[1]) / L * o; y += (b[0] - a[0]) / L * o; } i ? g.lineTo(x, y) : g.moveTo(x, y); }
}
// ---- 건물 평면. 로컬 좌표: u=길 방향, v=길에서 안쪽 ----
function shape(b) {
  if (b.sh) return b.sh; const r = RNG(b.id * 131 + 7), w = b.w, d = b.d, P = [], X = b.sh = { p: P }; const R4 = (u, v, a, c) => P.push([[u, v], [u + a, v], [u + a, v + c], [u, v + c]]);
  const L = (u, v, a, c, t, fl) => P.push(fl ? [[u, v], [u + a, v], [u + a, v + c], [u + a - t, v + c], [u + a - t, v + t], [u, v + t]] : [[u, v], [u + a, v], [u + a, v + t], [u + t, v + t], [u + t, v + c], [u, v + c]]);
  const U = (u, v, a, c, t) => P.push([[u, v], [u + a, v], [u + a, v + c], [u + a - t, v + c], [u + a - t, v + t], [u + t, v + t], [u + t, v + c], [u, v + c]]);
  if (b.k) return serviceShape(b, X, R4, L, U);
  if (b.z === 1) { const n = Math.round(w / 16); for (let i = 0; i < n; i++) { const m = 2 + r() * 1.5, a = 16 - m * 2, q = 3 + r() * 3; r() < .5 ? L(i * 16 + m, q, a, 8 + r() * 5, 4.6, r() < .5) : r() < .5 ? R4(i * 16 + m, q, a, 6 + r() * 2) : U(i * 16 + m, q, a, 9 + r() * 3, 3.6); if (d > 34 || b.lv > 2) R4(i * 16 + 2 + r() * 4, 22 + r() * 3, 7 + r() * 4, 5 + b.lv * .7); } }
  else if (b.z === 2) { const t = 9 + b.lv; if (r() < .5) { for (let v = 3; v + t < d; v += t + 12) R4(3, v, w - 6, t); } else { U(3, 3, w - 6, d - 7, t); if (b.lv > 3) R4(w / 2 - 5, d - 14, 10, 9); } }
  else if (b.z === 3) { const n = Math.round(w / 16); if (b.lv > 3 && n > 1) { U(1, 1, w - 2, d - 6, 13); } else for (let i = 0; i < n; i++) { const q = 13 + r() * (d - 18) * (.4 + b.lv * .12); R4(i * 16 + .8, 1, 14.6, Math.min(q, d - 3)); } }
  else if (b.z === 4) { const c = d - 6; if (r() < .5) { P.push([[2, 2], [w - 2, 2], [w - 2, c], [2, c]]); X.hole = [[w / 2 - 6, d / 2 - 7], [w / 2 + 6, d / 2 - 7], [w / 2 + 6, d / 2 + 5], [w / 2 - 6, d / 2 + 5]]; } else { L(2, 2, w - 4, c - 2, 15, r() < .5); R4(w / 2 - 6, d / 2 + 2, 12, 10); } }
  else { const c = d * (.45 + r() * .2); P.push([[3, 5], [w - 3, 5], [w - 3, 5 + c], [3, 5 + c]]); if (r() < .7) R4(5, 10 + c, w * .4, d - c - 15); X.st = [[w - 9, d - 8]]; X.saw = [3, 5, w - 6, c]; X.yard = 1; }
  return X;
}
function serviceShape(b, X, R4, L, U) {
  const w = b.w, d = b.d, k = b.k, el = (cx, cy, a, c) => { const o = []; for (let i = 0; i < 20; i++) o.push([cx + Math.cos(i / 20 * TAU) * a, cy + Math.sin(i / 20 * TAU) * c]); return o; };
  X.yard = 1; X.sym = k;
  if (SERV[k].cat === 'park') { X.green = 1; const r = RNG(b.id); if (k === 'stad') { X.line = [el(w / 2, d / 2, w * .44, d * .42), el(w / 2, d / 2, w * .3, d * .26)]; } else { X.trees = []; const n = w * d / 190; for (let i = 0; i < n; i++) { const u = 5 + r() * (w - 10), v = 5 + r() * (d - 10); if (Math.abs(u / w - v / d) > .1 && Math.abs(1 - u / w - v / d) > .1) X.trees.push([u, v]); } X.line = [[[0, 0], [w, d]], [[w, 0], [0, d]], el(w / 2, d / 2, Math.min(w, d) * .2, Math.min(w, d) * .2)]; if (k === 'bigpark') X.pond = el(w * .68, d * .5, w * .15, d * .2); } return X; }
  if (k === 'wtower') X.p.push(el(w / 2, d / 2, 9, 9)); else if (k === 'pbig') { R4(6, 8, w * .62, 34); R4(10, 48, 40, 20); X.st = [[w - 22, 20], [w - 22, 40], [w - 22, 60]]; } else if (k === 'psmall') { R4(4, 5, 28, 26); X.st = [[40, 14], [40, 30]]; }
  else if (k === 'intake' || k === 'sewp') { R4(4, 4, 20, 14); X.pools = []; for (let i = 0; i < Math.floor((w - 8) / 20); i++) X.pools.push([4 + i * 20, 24, 16, d - 30]); } else if (k === 'outfall') R4(5, 5, 14, 14);
  else if (k === 'station') R4(6, 6, w - 12, 14); else if (k === 'depot') { for (let i = 0; i < 4; i++) R4(5 + i * 14, 6, 11, 34); }
  else if (k === 'hall') { P3(X.p, w, d); } else if (k === 'univ') { U(12, 14, 70, 46, 14); R4(98, 16, 46, 15); R4(98, 44, 46, 15); R4(20, 76, 56, 16); X.line = [el(118, 86, 24, 16)]; } else if (d >= 60) { L(5, 6, w - 10, d * .55, 11, true); X.line = [el(w * .36, d * .66, w * .22, d * .2)]; } else { U(3, 4, w - 6, d - 8, Math.min(9, w / 3)); }
  return X;
}
function P3(P, w, d) { P.push([[8, 14], [w / 2 - 9, 14], [w / 2 - 9, 6], [w / 2 + 9, 6], [w / 2 + 9, 14], [w - 8, 14], [w - 8, 52], [w - 24, 52], [w - 24, 32], [24, 32], [24, 52], [8, 52]]); }
const loc = b => { const c = Math.cos(b.a), s = Math.sin(b.a), o = outw(b), x = b.x - c * b.w / 2 - o[0] * b.d / 2, y = b.y - s * b.w / 2 - o[1] * b.d / 2; return (u, v) => [x + c * u + o[0] * v, y + s * u + o[1] * v]; };
function poly(g, f, P, ox = 0, oy = 0, open) { P.forEach((q, i) => { const p = f(q[0], q[1]); i ? g.lineTo(p[0] + ox, p[1] + oy) : g.moveTo(p[0] + ox, p[1] + oy); }); if (!open) g.closePath(); }

function treeGlyph(g, x, y, r, c) { if (c) { g.moveTo(x - r * .6, y + r * .6); g.lineTo(x, y - r); g.lineTo(x + r * .6, y + r * .6); } else { g.moveTo(x + r * .62, y); g.arc(x, y - r * .1, r * .62, 0, TAU); g.moveTo(x, y + r * .5); g.lineTo(x + r * .9, y + r * .72); } }
function paintCity(g, v) {
  const s = v.s, p = n => n / s; setT(g, v); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.lineJoin = 'round';
  // 식생
  if (s > .22) { g.strokeStyle = E.tree; g.lineWidth = p(clamp(s * 1.1, .55, 1.1)); g.beginPath(); for (const t of T.trees) if (!t.off && (s > .4 || t.r > 5.2) && vis(v, t.x, t.y, 10)) treeGlyph(g, t.x, t.y, t.r, t.c); g.stroke(); g.beginPath(); for (const t of T.paddy) if (!t.off && vis(v, t.x, t.y, 10)) { g.moveTo(t.x - 4, t.y + 3); g.lineTo(t.x + 4, t.y + 3); g.moveTo(t.x - 1.7, t.y + 3); g.lineTo(t.x - 1.7, t.y - 2); g.moveTo(t.x + 1.7, t.y + 3); g.lineTo(t.x + 1.7, t.y - 2); } g.stroke(); }
  const cv = cells.filter(c => vis(v, c.x, c.y, 20)), B = [...S.blds.values()].filter(b => vis(v, b.x, b.y, 120));
  const cell = (c, h = C / 2 + .3) => { const a = Math.cos(c.a) * h, b = Math.sin(c.a) * h; g.moveTo(c.x - a + b, c.y - b - a); g.lineTo(c.x + a + b, c.y + b - a); g.lineTo(c.x + a - b, c.y + b + a); g.lineTo(c.x - a - b, c.y - b + a); g.closePath(); };
  // 시가지 바탕과 지구 색
  g.fillStyle = E.paper; g.beginPath(); for (const c of cv) if (c.z && !c.b) cell(c); g.fill();
  for (let z = 1; z < 6; z++) { g.fillStyle = ZONES[z].col; g.globalAlpha = UI.zoning ? .5 : .24; g.beginPath(); for (const c of cv) if (c.z === z && !c.b) cell(c); g.fill(); }
  g.globalAlpha = 1; g.fillStyle = E.built; g.beginPath(); for (const b of B) if (!b.k) poly(g, q2, corners(b, .4)); g.fill();
  for (let z = 1; z < 6; z++) { g.fillStyle = ZONES[z].col; g.globalAlpha = UI.zoning ? .45 : .17; g.beginPath(); for (const b of B) if (b.z === z) poly(g, q2, corners(b, .4)); g.fill(); } g.globalAlpha = 1;
  if (UI.zoning) { g.strokeStyle = E.ink; g.globalAlpha = .4; g.lineWidth = p(.6); g.setLineDash([p(2), p(2)]); g.beginPath(); for (const c of cv) if (!c.b) cell(c, C / 2 - .3); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  // 철도
  const rp = () => { g.beginPath(); for (let x = Math.max(-20, v.x0 - 40); x <= Math.min(W + 20, v.x1 + 40); x += 20) x <= v.x0 - 20 ? g.moveTo(x, T.railY(x)) : g.lineTo(x, T.railY(x)); };
  g.strokeStyle = E.paper; g.lineWidth = Math.max(13, p(6)); rp(); g.stroke(); const rw = Math.max(5, p(3.4)); g.strokeStyle = E.ink; g.lineWidth = rw; rp(); g.stroke(); g.strokeStyle = E.paper; g.lineWidth = rw * .55; g.setLineDash([20, 20]); rp(); g.stroke(); g.setLineDash([]);
  g.strokeStyle = E.ink; g.lineWidth = p(1.2); g.beginPath(); let wet = false; for (let x = 0; x <= W; x += 6) { const y = T.railY(x), w = hAt(x, y) < 0; if (w) for (const q of [-8, 8]) { g.moveTo(x - 6, T.railY(x - 6) + q); g.lineTo(x, y + q); } if (w !== wet) for (const q of [-1, 1]) { g.moveTo(x, y + q * 8); g.lineTo(x + (w ? -7 : 7), y + q * 14); } wet = w; } g.stroke();
  roads(g, v); 
  // 시설 부지
  for (const b of B) if (b.k) { const X = shape(b), f = loc(b); g.fillStyle = X.green ? (E.wood || '#d3cf9d') : E.paper; g.beginPath(); poly(g, q2, corners(b, -.5)); g.fill(); g.strokeStyle = E.ink; g.lineWidth = p(.8); g.stroke();
    if (X.pond) { g.fillStyle = E.water; g.strokeStyle = E.wline; g.beginPath(); poly(g, f, X.pond); g.fill(); g.stroke(); }
    if (X.pools) { g.fillStyle = E.water; g.strokeStyle = E.wline; g.beginPath(); for (const [a, c, m, n] of X.pools) poly(g, f, [[a, c], [a + m, c], [a + m, c + n], [a, c + n]]); g.fill(); g.stroke(); }
    if (X.line) { g.strokeStyle = X.green ? E.paper : E.ink; g.lineWidth = X.green && b.k !== 'stad' ? 3 : p(.8); if (b.k === 'stad') g.strokeStyle = E.ink; g.beginPath(); for (const l of X.line) poly(g, f, l); g.stroke(); }
    if (X.trees) { g.strokeStyle = E.tree; g.lineWidth = p(.9); g.beginPath(); for (const t of X.trees) { const q = f(t[0], t[1]); treeGlyph(g, q[0], q[1], 4, 0); } g.stroke(); } }
  bldgs(g, v, B, s); names(g, v, B); g.restore();
}
const q2 = (x, y) => [x, y];
function roads(g, v) {
  const s = v.s, p = n => n / s, L = [...S.edges.values()].filter(e => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of e.pts) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return c > v.x0 - 30 && a < v.x1 + 30 && d > v.y0 - 30 && b < v.y1 + 30; });
  const wd = e => Math.max(ROADS[e.type].hw * 2, p([1.4, 2.4, 4, 4][ROADS[e.type].rank])); g.lineCap = 'butt'; g.lineJoin = 'round';
  // 교량
  g.strokeStyle = E.ink; g.lineWidth = p(1.3); g.beginPath(); for (const e of L) for (const [a, b] of e.wet) for (const f of [-1, 1]) { const o = f * (wd(e) / 2 + p(2.6)); edgePath(g, e, a, b, o); const A = posAt(e, a), B = posAt(e, b), k = p(6); g.moveTo(A[0] - A[3] * o, A[1] + A[2] * o); g.lineTo(A[0] - A[3] * (o + f * k) - A[2] * k, A[1] + A[2] * (o + f * k) - A[3] * k); g.moveTo(B[0] - B[3] * o, B[1] + B[2] * o); g.lineTo(B[0] - B[3] * (o + f * k) + B[2] * k, B[1] + B[2] * (o + f * k) + B[3] * k); } g.stroke();
  g.lineCap = 'round';
  for (const k in ROADS) { g.strokeStyle = E.ink; const M = L.filter(e => e.type === k); if (!M.length) continue; g.lineWidth = wd(M[0]) + p(k === 'lane' ? 1.5 : 2.2); g.beginPath(); for (const e of M) edgePath(g, e); g.stroke(); }
  for (const k in ROADS) { g.strokeStyle = E.road[k]; const M = L.filter(e => e.type === k); if (!M.length) continue; g.lineWidth = wd(M[0]); g.beginPath(); for (const e of M) edgePath(g, e); g.stroke(); }
  g.lineCap = 'butt'; if (s > .5) { g.strokeStyle = E.ink; g.globalAlpha = .55; g.lineWidth = p(.7); g.beginPath(); for (const e of L) if (ROADS[e.type].rank >= 2) edgePath(g, e, Math.min(16, e.len / 3), e.len - Math.min(16, e.len / 3)); g.stroke(); g.globalAlpha = 1; }
  const tr = L.filter(e => e.tram); if (tr.length) { g.strokeStyle = E.ink; g.lineWidth = p(1.3); g.beginPath(); for (const e of tr) { edgePath(g, e); if (s > .35) for (let q = 6; q < e.len; q += 12) { const a = posAt(e, q); g.moveTo(a[0] - a[3] * 3, a[1] + a[2] * 3); g.lineTo(a[0] + a[3] * 3, a[1] - a[2] * 3); } } g.stroke(); }
}
function bldgs(g, v, B, s) {
  const p = n => n / s, big = s > .75, face = (list, col, fill) => {
    if (!list.length) return; const o = p(clamp(s * 1.3, 1, 2.6));
    if (big) { g.fillStyle = E.ink; g.beginPath(); for (const b of list) { const f = loc(b); for (const q of shape(b).p) { poly(g, f, q, o, o); poly(g, f, q, o / 2, o / 2); } } g.fill('nonzero'); }
    g.beginPath(); for (const b of list) { const f = loc(b), X = shape(b); for (const q of X.p) poly(g, f, q); }
    g.fillStyle = fill || col; if (fill) { g.fillStyle = E.paper; g.fill(); g.fillStyle = fill; } g.fill(); if (big || fill) { g.strokeStyle = E.ink; g.lineWidth = p(.8); g.stroke(); }
    g.fillStyle = E.built; g.beginPath(); for (const b of list) if (shape(b).hole) poly(g, loc(b), shape(b).hole); g.fill(); };
  const of = z => B.filter(b => b.z === z && !b.dead);
  face(of(1), E.house); face(of(2), E.house, s > .5 ? pattern(g, s, E.house, 3) : null); face(of(3), E.shop); face(of(4), E.work); face(of(5), E.ink, pattern(g, s, E.ink, 4)); face(B.filter(b => b.k && shape(b).p.length), E.ink);
  const I = B.filter(b => shape(b).st); if (I.length && s > .4) { g.fillStyle = E.ink; g.beginPath(); for (const b of I) { const f = loc(b); for (const q of shape(b).st) { const c = f(q[0], q[1]); g.moveTo(c[0] + 2.6, c[1]); g.arc(c[0], c[1], 2.6, 0, TAU); } } g.fill(); }
  const D = B.filter(b => b.dead); if (D.length) { g.strokeStyle = E.ink; g.lineWidth = p(1); g.setLineDash([p(3), p(2)]); g.beginPath(); for (const b of D) poly(g, q2, corners(b, -3)); g.stroke(); g.setLineDash([]); }
}
function names(g, v, B) {
  const s = v.s, by = new Map(); for (const e of S.edges.values()) { const o = by.get(e.name); if (!o || e.len > o.len) by.set(e.name, e); }
  if (s > .42) for (const [n, e] of by) { if (e.type === 'lane' && s < .9) continue; const m = posAt(e, e.len / 2); if (!vis(v, m[0], m[1], 60)) continue; const w = ROADS[e.type].hw * 2 * s, z = clamp(w * .78, 11, 17); if (e.len * s < z * n.length * 1.15) continue; let a = Math.atan2(m[3], m[2]); if (Math.abs(m[3]) > .8) { const f = m[3] > 0 ? 1 : -1, st = Math.min(z * 2.2, e.len * s * .75 / n.length); [...n].forEach((c, i) => { const q = posAt(e, clamp(e.len / 2 + f * (i - (n.length - 1) / 2) * st / s, 0, e.len)); txt(g, c, q[0], q[1], z, E.ink, { s, b: e.type !== 'lane', halo: E.road[e.type] }); }); continue; } if (a > Math.PI / 2 - .01) a -= Math.PI; if (a <= -Math.PI / 2 - .01) a += Math.PI; const sp = clamp((e.len * s * .7 - z * n.length) / n.length, 0, z * 1.3); txt(g, n, m[0], m[1], z, E.ink, { s, a, sp, b: e.type !== 'lane', halo: E.road[e.type] }); }
  for (const k of T.peaks) if (vis(v, k.x, k.y, 60) && (s > .3 || k.h > 150)) { g.fillStyle = E.ink; const q = 4.5 / s; g.beginPath(); g.moveTo(k.x, k.y - q); g.lineTo(k.x + q, k.y + q * .7); g.lineTo(k.x - q, k.y + q * .7); g.fill(); txt(g, k.name, k.x, k.y - 13 / s, 13, E.ink, { s, halo: E.paper, b: 1 }); txt(g, k.h.toFixed(1), k.x + 8 / s, k.y + 1 / s, 10.5, E.ink, { s, halo: E.paper, al: 'left' }); }
  if (s > .28) for (const b of B) if (b.k) { const D = SERV[b.k], q = clamp(b.w * s * .22, 7, 12); symbol(g, b.k, b.x, b.y, q, s); if (s > .85) txt(g, D.name, b.x, b.y + (q + 11) / s, 12, E.ink, { s, halo: E.paper, b: 1 }); }
  for (const n of S.notes) if (vis(v, n.x, n.y, 200)) txt(g, n.t, n.x, n.y, clamp(120 * s, 14, 44), E.accent, { s, sp: clamp(60 * s, 3, 26), f: TITLE, halo: E.paper });
}
// 시설 기호. 원 안의 픽토그램
function symbol(g, k, x, y, r, s = 1) {
  g.save(); g.translate(x, y); g.scale(r / 10 / s, r / 10 / s); g.fillStyle = E.paper; g.strokeStyle = E.ink; g.lineWidth = 1.5; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = E.ink; const D = SERV[k], M = (...a) => { g.beginPath(); for (let i = 0; i < a.length; i += 2) i ? g.lineTo(a[i], a[i + 1]) : g.moveTo(a[i], a[i + 1]); };
  if (D.power) { M(1.5, -7, -4, 1, 0, 1, -1.5, 7, 4, -1.5, 0, -1.5); g.closePath(); g.fill(); }
  else if (D.water) { M(0, -7); g.bezierCurveTo(1, -3, 4.5, -1, 4.5, 2.2); g.arc(0, 2.2, 4.5, 0, Math.PI); g.bezierCurveTo(-4.5, -1, -1, -3, 0, -7); g.fillStyle = E.wline; g.fill(); }
  else if (D.sew) { g.strokeStyle = E.wline; g.lineWidth = 1.8; for (const q of [-3.5, 0, 3.5]) { g.beginPath(); g.moveTo(-6, q); g.quadraticCurveTo(-3, q - 3, 0, q); g.quadraticCurveTo(3, q + 3, 6, q); g.stroke(); } }
  else if (D.kind === 'health') { g.fillStyle = E.accent; g.fillRect(-2, -6, 4, 12); g.fillRect(-6, -2, 12, 4); }
  else if (D.kind === 'edu') { M(-3, 7, -3, -7); g.stroke(); M(-3, -7, 5, -4.2, -3, -1.4); g.fill(); if (k !== 'school') { M(-6, 7, 5, 7); g.stroke(); } if (k === 'univ') { M(-6, 4.4, 5, 4.4); g.stroke(); } }
  else if (D.kind === 'fire') { M(0, 7, 0, 0, -5, -6); g.stroke(); M(0, 0, 5, -6); g.stroke(); M(0, 0, 0, -7); g.stroke(); }
  else if (D.kind === 'police') { M(-5.5, -5.5, 5.5, 5.5); g.stroke(); M(5.5, -5.5, -5.5, 5.5); g.stroke(); if (k === 'police') { g.beginPath(); g.arc(0, 0, 3.2, 0, TAU); g.fill(); } }
  else if (D.hall) { g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, 2.4, 0, TAU); g.fill(); }
  else if (k === 'stad') { g.beginPath(); g.ellipse(0, 0, 6.5, 4.2, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(0, 0, 3.6, 1.6, 0, 0, TAU); g.stroke(); }
  else if (D.kind === 'park') { g.strokeStyle = g.fillStyle = E.tree; g.beginPath(); g.arc(0, -2, 4.4, 0, TAU); g.fill(); M(0, 1, 0, 7); g.stroke(); }
  else if (k === 'depot') { g.strokeRect(-5.5, -3.5, 11, 6); M(-7, 6, 7, 6); g.stroke(); M(0, -3.5, 3, -7); g.stroke(); }
  else { g.fillRect(-6, -3, 12, 6); M(-7, 6, 7, 6); g.stroke(); } g.restore();
}

// ---- 주제도 ----
const ramp = (t, a, b, c) => { t = clamp(t, 0, 1); const h = q => [1, 3, 5].map(i => parseInt(q.slice(i, i + 2), 16)), [p, q, u] = t < .5 ? [h(a), h(b), t * 2] : [h(b), h(c), t * 2 - 1]; return `rgb(${p.map((x, i) => Math.round(lerp(x, q[i], u))).join()})`; };
const VIEWS = {
  traffic: { name: '교통', lo: '원활', hi: '정체', c: ['#3f8f5b', '#e3b23a', '#c0281f'], edge: e => e.load },
  power: { name: '전력', lo: '공급', hi: '정전', c: ['#3f8f5b', '#e3b23a', '#c0281f'], b: b => b.np ? 1 : 0, src: 'power' },
  water: { name: '상하수도', lo: '정상', hi: '부족', c: ['#2f7da8', '#e3b23a', '#c0281f'], b: b => b.nw ? 1 : b.ns ? .5 : 0, src: 'water' },
  hap: { name: '만족도', lo: '불만', hi: '만족', c: ['#c0281f', '#e3b23a', '#3f8f5b'], b: b => (b.hp - 25) / 55 },
  value: { name: '땅값', lo: '낮음', hi: '높음', c: ['#e8d9a8', '#d98b3a', '#7f2a4e'], b: b => (b.lv0 || 0) * 1.25 },
  health: { name: '의료' }, edu: { name: '교육' }, fire: { name: '소방' }, police: { name: '치안' }, park: { name: '공원' },
  pol: { name: '매연', lo: '맑음', hi: '심함', c: ['#e8d9a8', '#8a6a7a', '#2d1c26'], pol: 1 }
};
for (const k in COVER) Object.assign(VIEWS[k], { lo: '닿지 않음', hi: '가까움', c: ['#c7b48a', '#7fae7a', '#1f6f5a'], edge: e => (S.nodes.get(e.a).cv[k] + S.nodes.get(e.b).cv[k]) / 2, kind: k });
function paintView(g, k) {
  const V = VIEWS[k], s = cam.s; g.fillStyle = E.paper; g.globalAlpha = .62; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  if (V.pol) { const c = mk(PX, PY), q = c.getContext('2d'), im = q.createImageData(PX, PY); for (let i = 0; i < poll.length; i++) im.data.set([52, 28, 44, clamp(poll[i] * 210, 0, 215)], i * 4); q.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, W, H); }
  g.lineCap = 'round'; for (const e of S.edges.values()) { g.strokeStyle = V.edge ? ramp(V.edge(e), ...V.c) : E.grid; g.lineWidth = Math.max(ROADS[e.type].hw * 2, 3 / s) * (V.edge ? 1 : .5); g.beginPath(); edgePath(g, e); g.stroke(); }
  if (V.b) for (const b of S.blds.values()) if (!b.k) { g.fillStyle = ramp(V.b(b), ...V.c); g.beginPath(); poly(g, q2, corners(b, -1)); g.fill(); }
  for (const b of S.blds.values()) if (b.k) { const D = SERV[b.k]; if ((V.kind && D.kind === V.kind) || (V.src && (D[V.src] || (V.src === 'water' && D.sew)))) symbol(g, b.k, b.x, b.y, 14, s); }
}

// ---- 프레임 ----
function frame(g, now) {
  refresh(layers.base, paintBase, now); refresh(layers.city, paintCity, now);
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = E.margin; g.fillRect(0, 0, VW, VH); g.imageSmoothingEnabled = true;
  for (const l of [layers.base, layers.city]) { const k = cam.s / l.s; g.drawImage(l.cv, sx(l.x0), sy(l.y0), l.w * k, l.h * k); }
  g.setTransform(cam.s * DPR, 0, 0, cam.s * DPR, (VW / 2 - cam.x * cam.s) * DPR, (VH / 2 - cam.y * cam.s) * DPR); const s = cam.s, p = n => n / s;
  if (UI.view) paintView(g, UI.view);
  const lane = dateOf(S.day).getFullYear() >= 1946 ? 1 : -1; // 좌측통행에서 우측통행으로
  if (s > .28 && (!UI.view || UI.view === 'traffic')) {
    const k = Math.max(1.25, p(1.15)); for (const c of [0, 1]) { g.fillStyle = c ? E.accent : E.ink; g.beginPath(); for (const a of agents) if (a.c === c) { const q = a.path[a.i], e = q.e, t = posAt(e, clamp(q.dir ? a.s : e.len - a.s, 0, e.len)), f = q.dir ? 1 : -1, o = lane * ROADS[e.type].hw * .42, dx = t[2] * f, dy = t[3] * f, x = t[0] - dy * o, y = t[1] + dx * o, L = 2.7 * k, w = 1.15 * k; g.moveTo(x - dx * L + dy * w, y - dy * L - dx * w); g.lineTo(x + dx * L + dy * w, y + dy * L - dx * w); g.lineTo(x + dx * L - dy * w, y + dy * L + dx * w); g.lineTo(x - dx * L - dy * w, y - dy * L + dx * w); g.closePath(); } g.fill(); } }
  g.lineCap = 'butt'; for (const t of trams) { const a = t.dir ? t.s : t.e.len - t.s, L = Math.min(8, t.e.len / 2), b = clamp(a, L, t.e.len - L); for (const [c, w] of [[E.ink, 7], [E.accent, 4.6]]) { g.strokeStyle = c; g.lineWidth = Math.max(w, p(w * .8)); g.beginPath(); edgePath(g, t.e, b - L, b + L); g.stroke(); } }
  if (train) { g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); for (let i = 0; i < 6; i++) { const x = train.x - train.v * i * 23, y = T.railY(x); g.strokeStyle = i ? E.house : E.ink; g.lineWidth = Math.max(8, p(5)); g.beginPath(); g.moveTo(x - 10, T.railY(x - 10)); g.lineTo(x + 10, T.railY(x + 10)); g.stroke(); } g.restore(); }
  UI.overlay(g, s, p);
  // 화면 둘레의 좌표 눈금
  g.setTransform(DPR, 0, 0, DPR, 0, 0); const m = VW < 620 ? 14 : 20; g.fillStyle = E.margin; g.fillRect(0, 0, VW, m); g.fillRect(0, VH - m, VW, m); g.fillRect(0, 0, m, VH); g.fillRect(VW - m, 0, m, VH);
  g.strokeStyle = E.ink; g.lineWidth = 1; g.strokeRect(m - .5, m - .5, VW - 2 * m + 1, VH - 2 * m + 1); g.lineWidth = 2; g.strokeRect(3, 3, VW - 6, VH - 6);
  const st = s > .9 ? 100 : s > .3 ? 500 : 1000; g.fillStyle = E.ink; g.font = `11px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 1; g.beginPath();
  for (let x = Math.ceil(wx(m) / st) * st; x < wx(VW - m); x += st) { const q = Math.round(sx(x)) + .5; g.moveTo(q, m); g.lineTo(q, m - 5); g.moveTo(q, VH - m); g.lineTo(q, VH - m + 5); if (m > 15 && q > 40 && q < VW - 40) { const t = (x / 1000).toFixed(st < 500 ? 1 : 1); g.fillText(t, q + 12, m / 2 + 1); } }
  for (let y = Math.ceil(wy(m) / st) * st; y < wy(VH - m); y += st) { const q = Math.round(sy(y)) + .5; g.moveTo(m, q); g.lineTo(m - 5, q); g.moveTo(VW - m, q); g.lineTo(VW - m + 5, q); if (m > 15 && q > 40 && q < VH - 40) { g.save(); g.translate(m / 2 + 1, q - 12); g.rotate(-Math.PI / 2); g.fillText((y / 1000).toFixed(1), 0, 0); g.restore(); } } g.stroke();
}
function printMap() {
  const s = .55, mx = 110, w = Math.round((W + mx * 2) * s), h = Math.round((H + 480) * s), c = mk(w * 1.5, h * 1.5), t = mk(w * 1.5, h * 1.5), v = { x0: -mx, y0: -290, x1: W + mx, y1: H + 190, s, k: 1.5 }, z = UI.zoning; UI.zoning = false;
  paintBase(c.getContext('2d'), v); paintCity(t.getContext('2d'), v); const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(t, 0, 0); UI.zoning = z; return c.toDataURL('image/jpeg', .9);
}
