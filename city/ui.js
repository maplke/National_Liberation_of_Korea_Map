'use strict';
{
const $ = i => document.getElementById(i), cvs = $('map'), g = cvs.getContext('2d'), KEY = 'sigado-save-1';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
window.UI = { zoning: false, view: null, overlay };
let tool = null, cat = 'road', speed = 1, mode = 'line', brush = 8, lotq = 0, lasso = null, snap = true, pts = [], cur = null, sel = null, panel = null, acc = 0, hintKey = '';
const mile = o => o.mile || 0, unlocked = o => S.mile >= mile(o);

// ---- 범례: 고른 기호가 곧 도구가 된다 ----
const CATS = [['road', '도로'], ['zone', '지구'], ['util', '공급'], ['pub', '공공'], ['park', '공원'], ['tran', '교통'], ['del', '철거']];
const ITEMS = {
  road: Object.keys(ROADS).map(k => ({ t: 'road', k, ...ROADS[k], price: ROADS[k].cost + '원/m' })),
  zone: [...ZONES.slice(1).map(z => ({ t: 'zone', k: z.id, ...z, price: '무료' })), { t: 'zone', k: 0, name: '지구 해제', price: '빈 칸만', desc: '건물이 없는 칸의 지구를 지웁니다.' }],
  tran: [{ t: 'tram', k: 'tram', name: '전차 선로', price: '6원/m', mile: 1, desc: '가로나 대로를 누르거나 문질러 선로를 깝니다. 다시 그으면 걷어냅니다.' }],
  del: [{ t: 'del', k: 'del', name: '철거', price: '환급 없음', desc: '건물이나 도로를 눌러 없앱니다.' }, { t: 'note', k: 'note', name: '지명 쓰기', price: '무료', desc: '지도에 동네 이름을 적습니다. 이름을 다시 누르면 지워집니다.' }]
};
for (const k in SERV) { const D = SERV[k]; (ITEMS[D.cat] ||= []).push({ t: 'plop', k, ...D, price: won(D.cost) + '원' }); }
function swatch(c, it) {
  c.width = 108; c.height = 72; const q = c.getContext('2d'); q.scale(2, 2); q.fillStyle = E.paper; q.fillRect(0, 0, 54, 36); q.strokeStyle = E.ink; q.lineCap = 'butt';
  if (it.t === 'road' || it.t === 'tram') { const w = it.t === 'tram' ? 11 : [5, 9, 15, 11][it.rank], P = () => { q.beginPath(); q.moveTo(-4, 27); q.quadraticCurveTo(24, 27, 58, 8); q.stroke(); }; q.strokeStyle = CASE(); q.lineWidth = w + 2; P(); q.strokeStyle = E.road[it.t === 'tram' ? 'street' : it.k]; q.lineWidth = w; P(); q.strokeStyle = E.ink; if (it.t === 'tram' || it.rank >= 2) { q.lineWidth = 1; P(); } if (it.t === 'tram') { q.lineWidth = 6; q.setLineDash([1, 5]); P(); } }
  else if (it.t === 'zone') { if (!it.k) { q.setLineDash([3, 2]); q.strokeRect(9, 8, 36, 20); return; } q.lineWidth = .8; for (const [x, y, w, h, l] of [[0, 0, 18, 19, 1], [18, 0, 20, 19, 3], [38, 0, 16, 19, 2], [0, 19, 24, 17, 2], [24, 19, 14, 17, 1], [38, 19, 16, 17, 4]]) { q.fillStyle = lotCol(it.k, l, 1); q.fillRect(x, y, w, h); if (it.k === 5) { q.globalAlpha = .3; q.fillStyle = pattern(q, 1, E.ink, 5); q.fillRect(x, y, w, h); } q.globalAlpha = .6; q.strokeRect(x, y, w, h); q.globalAlpha = 1; } }
  else if (it.t === 'plop') symbol(q, it.k, 27, 18, 13); else if (it.t === 'del') { q.lineWidth = 1.2; q.setLineDash([3, 2]); q.strokeRect(12, 8, 30, 20); q.setLineDash([]); q.strokeStyle = E.accent; q.lineWidth = 2.4; q.beginPath(); q.moveTo(15, 5); q.lineTo(39, 31); q.moveTo(39, 5); q.lineTo(15, 31); q.stroke(); }
  else { q.fillStyle = E.accent; q.font = `22px ${TITLE}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('지명', 27, 19); }
}
function legend() {
  $('cats').innerHTML = CATS.map(([k, n]) => `<button role="tab" data-c="${k}" aria-selected="${k === cat}" class="${k === cat ? 'on' : ''}">${n}</button>`).join('');
  $('items').innerHTML = ITEMS[cat].map((it, i) => `<button class="it ${tool && tool.k === it.k && tool.t === it.t ? 'on' : ''}" data-i="${i}" aria-disabled="${!unlocked(it)}" title="${it.desc || ''}"><canvas></canvas><span><b>${it.name}</b><small>${unlocked(it) ? it.price : '인구 ' + won(MILES[it.mile].pop)}</small></span></button>`).join('');
  [...$('items').querySelectorAll('canvas')].forEach((c, i) => swatch(c, ITEMS[cat][i])); options();
}
$('cats').onclick = e => { const b = e.target.closest('button'); if (b) { cat = b.dataset.c; setTool(null); legend(); } };
$('items').onclick = e => { const b = e.target.closest('button'); if (!b) return; const it = ITEMS[cat][b.dataset.i]; if (!unlocked(it)) return flash(`인구 ${won(MILES[it.mile].pop)}명이 되면 열립니다`); setTool(tool === it ? null : it); legend(); };
function setTool(t) { tool = t; pts = []; sel = null; if (panel === 'sel') openPanel(null); const z = !!t && (t.t === 'zone' || t.t === 'road'); if (z !== UI.zoning) { UI.zoning = z; layers.city.dirty = 2; } cvs.classList.toggle('tool', !!t); if (t && matchMedia('(max-width:760px)').matches) openPanel(null); hint(); }
function options() {
  let h = ''; const seg = (l, v, a) => `<span class="seg">${l.map(([k, n]) => `<button data-${a}="${k}" class="${String(v) === String(k) ? 'on' : ''}">${n}</button>`).join('')}</span>`;
  if (tool && tool.t === 'road') h = seg([['line', '직선'], ['curve', '곡선'], ['grid', '격자'], ['up', '등급 변경']], mode, 'm') + seg([['1', '각도 맞춤']], snap ? 1 : 0, 's');
  if (tool && tool.t === 'zone') h = seg([[8, '둘러 그리기'], [1, '붓'], [2, '큰 붓'], [9, '도로 한쪽']], brush, 'b') + (tool.k ? seg([[1, '필지 잘게'], [0, '보통'], [2, '크게']], lotq, 'l') : '');
  if (S && S.last) h += '<span class="seg"><button data-u="1">되돌리기</button></span>'; if (tool) h += '<span class="seg"><button data-q="1">도구 놓기</button></span>'; $('opts').innerHTML = h;
}
$('opts').onclick = e => { const d = e.target.dataset; if (d.m) { mode = d.m; pts = []; } if (d.s) snap = !snap; if (d.b) brush = +d.b; if (d.l) lotq = +d.l; if (d.u && undo()) { dirtyCity(); layers.city.dirty = 2; } if (d.q) setTool(null); legend(); hint(); };
function hint(t, bad) {
  if (!t && tool) { if (tool.t === 'road') t = mode === 'up' ? `바꿀 도로를 누르세요. ${tool.name}${jo(tool.name)} 바뀝니다.` : pts.length === 0 ? '시작점을 누르거나 끌어서 도로를 그으세요' : mode === 'curve' && pts.length === 1 ? '구부러질 지점을 누르세요' : mode === 'grid' && pts.length === 2 ? '격자의 깊이를 정하세요' : '끝점을 누르세요. Esc로 멈춥니다.'; else if (tool.t === 'zone' && brush === 8) t = '원하는 땅을 손으로 둘러 그리세요. 한 번 누르면 그 블록 전체가 칠해집니다.'; else t = tool.desc; }
  const k = (t || '') + !!bad; if (k === hintKey) return; hintKey = k; $('hint').textContent = t || ''; $('hint').classList.toggle('bad', !!bad);
}
let ft = 0; function flash(t) { hint(t, true); clearTimeout(ft); ft = setTimeout(() => { hintKey = ''; hint(); }, 2200); }

// ---- 도로 긋기 ----
function snapPt(x, y) {
  const r = Math.max(11, 13 / cam.s), n = nearestNode(x, y, r); if (n) return [n.x, n.y, 1]; const e = nearestEdge(x, y, Math.min(REACH, Math.max(12, 12 / cam.s))); if (e) return [e.x, e.y, 1];
  if (snap && pts.length) { const a = pts[pts.length - 1]; let base = 0; if (pts.length === 1) { const q = nearestEdge(a[0], a[1], 4); if (q) base = Math.atan2(q.ty, q.tx); } else base = Math.atan2(a[1] - pts[0][1], a[0] - pts[0][0]); const d = Math.atan2(y - a[1], x - a[0]) - base, st = Math.PI / 12, L = Math.max(C, Math.round(hyp(x - a[0], y - a[1]) / 8) * 8), t = base + Math.round(d / st) * st; return [a[0] + Math.cos(t) * L, a[1] + Math.sin(t) * L]; }
  return [x, y];
}
function plan(p) { // 찍은 점들로 만들 도로 선 목록
  if (p.length < 2) return []; if (mode === 'line') return [[p[0], p[1]].map(q => q.slice(0, 2))];
  if (mode === 'curve') { if (p.length < 3) return [[p[0], p[1]].map(q => q.slice(0, 2))]; const L = hyp(p[1][0] - p[0][0], p[1][1] - p[0][1]) + hyp(p[2][0] - p[1][0], p[2][1] - p[1][1]), n = clamp(Math.round(L / 24), 6, 60), o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([0, 1].map(k => u * u * p[0][k] + 2 * u * t * p[1][k] + t * t * p[2][k])); } return [o]; }
  const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], U = hyp(ux, uy) || 1, w = ROADS[tool.k].hw * 2 + 2, ex = ux / U, ey = uy / U; if (p.length < 3) return [[p[0], p[1]].map(q => q.slice(0, 2))];
  const V = (p[2][0] - p[0][0]) * -ey + (p[2][1] - p[0][1]) * ex, n = Math.max(1, Math.round(U / (160 + w))), m = Math.max(1, Math.round(Math.abs(V) / (128 + w))), dv = Math.sign(V || 1) * (128 + w), at = (a, b) => [p[0][0] + ex * a - ey * b, p[0][1] + ey * a + ex * b], o = [];
  for (let j = 0; j <= m; j++) o.push([at(0, j * dv), at(U, j * dv)]); for (let i = 0; i <= n; i++) o.push([at(U * i / n, 0), at(U * i / n, m * dv)]); return o;
}
const need = () => mode === 'line' ? 2 : 3;
function planInfo(L) { let c = 0, bad = null; for (const l of L) { bad ||= roadProblem(l); c += bad ? 0 : roadCost(l, tool.k); } if (!bad && c > S.money) bad = '예산이 부족합니다'; return { c, bad }; }
function pushPt(p) {
  pts.push(p); if (pts.length < need()) return hint();
  const L = plan(pts), i = planInfo(L), end = pts[pts.length - 1]; if (i.bad) { pts.pop(); flash(i.bad); return; }
  actId++; let c = 0; for (const l of L) c += addRoad(l, tool.k); S.money -= c; S.last = { t: 'road', act: actId, cost: c }; rebuildNet(); layers.city.dirty = 2; pts = mode === 'grid' || !c ? [] : [[end[0], end[1], 1]]; options(); hint(); head();
}

// ---- 문질러 쓰는 도구 ----
let stroke = null;
function rub(x, y, first) {
  if (tool.t === 'zone') {
    if (first) { stroke = new Map(); lasso = brush === 8 ? [[x, y]] : null; }
    if (lasso) { const l = lasso[lasso.length - 1]; if (hyp(l[0] - x, l[1] - y) > 5 / cam.s) lasso.push([x, y]); return; } let L; const R0 = [12, 30, 60][brush];
    if (brush === 9) { const q = near(x, y, 30); L = q ? cells.filter(c => c.e === q.e && c.sd === q.sd) : []; } else L = cells.filter(c => Math.abs(c.x - x) < R0 && Math.abs(c.y - y) < R0 && hyp(c.x - x, c.y - y) < R0);
    paint(L);
  } else if (tool.t === 'del') { const b = hitB(x, y); if (b) { if (b.k && !first) return; removeB(b); if (b.k) { tramNet(); coverage(); } layers.city.dirty = 2; S.last = null; return; } if (!first) return; const q = nearestEdge(x, y, Math.max(12, 8 / cam.s)); if (q) { if (q.e.lock) return flash('바깥으로 이어지는 국도는 없앨 수 없습니다'); delEdge(q.e); rebuildNet(); layers.city.dirty = 2; S.last = null; } }
  else { const q = nearestEdge(x, y, Math.max(14, 10 / cam.s)); if (!q) return; const e = q.e; if (tool.t === 'tram') { if (ROADS[e.type].rank < 1 || e.type === 'high') return first && flash('가로나 대로에만 깔 수 있습니다'); if (first) stroke = !e.tram; if (!!e.tram === stroke) return; const c = stroke ? e.len * 6 : 0; if (c > S.money) return flash('예산이 부족합니다'); e.tram = stroke ? 1 : 0; S.money -= c; tramNet(); layers.city.dirty = 2; }
    else { if (e.type === tool.k || e.lock) return; const c = Math.max(0, roadCost(e.pts, tool.k) - roadCost(e.pts, e.type) * .5); if (c > S.money) return flash('예산이 부족합니다'); S.money -= c; hashEdge(e, 0); e.type = tool.k; if (ROADS[e.type].rank < 1 || e.type === 'high') e.tram = 0; hashEdge(e, 1); rebuildNet(); S.last = null; layers.city.dirty = 2; } }
}
function paint(L) { let ch = 0; for (const c of L) if (!c.b && (c.z !== tool.k || (c.q || 0) !== lotq)) { if (!stroke.has(c)) stroke.set(c, [c.z, c.q || 0]); c.z = tool.k; c.q = lotq; ch = 1; } if (ch) { frontDirty = true; layers.city.dirty = 2; } }
const inPoly = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
function closeLasso() { // 선 안의 땅을 칠한다. 살짝 누른 것이면 블록 전체
  const P = lasso; lasso = null; if (!P) return; let R = 0; for (const q of P) R = Math.max(R, hyp(q[0] - P[0][0], q[1] - P[0][1])); let L;
  if (R * cam.s < 10) { const c = near(P[0][0], P[0][1], 40); L = c ? blockOf(c) : []; } else L = cells.filter(c => inPoly(P, c.x, c.y));
  if (!L.length) flash('도로에서 64m 안쪽 땅만 부지로 정할 수 있습니다'); else paint(L);
}
function near(x, y, m) { let b = null, d = m; for (const c of cells) { const q = hyp(c.x - x, c.y - y); if (q < d) { d = q; b = c; } } return b; }
const rubbing = () => tool && (tool.t === 'zone' || tool.t === 'del' || tool.t === 'tram' || (tool.t === 'road' && mode === 'up'));

// ---- 포인터 ----
const P = new Map(); let down = null, pinch = null, keys = {};
const pos = e => { const r = cvs.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cvs.addEventListener('contextmenu', e => e.preventDefault());
cvs.addEventListener('pointerdown', e => {
  cvs.focus({ preventScroll: true }); try { cvs.setPointerCapture(e.pointerId); } catch {} const p = pos(e); P.set(e.pointerId, p);
  if (P.size === 2) { if (down && down.pushed) pts.pop(); lasso = null; if (down && stroke instanceof Map) endStroke(); down = null; const [a, b] = [...P.values()]; pinch = { d: hyp(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; return; }
  if (P.size > 2) return; const x = wx(p[0]), y = wy(p[1]); down = { p, moved: false, pan: e.button === 1 || e.button === 2 || !tool, btn: e.button, cx: cam.x, cy: cam.y, touch: e.pointerType === 'touch' }; cur = [x, y];
  if (down.pan) return; if (rubbing()) rub(x, y, true); else if (tool.t === 'road' && !pts.length) { pts = [snapPt(x, y)]; down.pushed = true; hint(); }
});
cvs.addEventListener('pointermove', e => {
  const p = pos(e); if (P.has(e.pointerId)) P.set(e.pointerId, p);
  if (pinch && P.size === 2) { const [a, b] = [...P.values()], d = hyp(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; cam.x -= (x - pinch.x) / cam.s; cam.y -= (y - pinch.y) / cam.s; zoomAt(d / (pinch.d || 1), x, y); pinch = { d, x, y }; return; }
  cur = [wx(p[0]), wy(p[1])]; if (!down) return; if (hyp(p[0] - down.p[0], p[1] - down.p[1]) > 6) down.moved = true;
  if (down.pan) { if (down.moved) { cam.x = down.cx - (p[0] - down.p[0]) / cam.s; cam.y = down.cy - (p[1] - down.p[1]) / cam.s; limit(); } } else if (rubbing()) rub(cur[0], cur[1], false);
});
const up = e => {
  P.delete(e.pointerId); if (pinch) { if (P.size < 2) pinch = null; return; } if (!down) return; const d = down; down = null; if (e.type === 'pointercancel') { if (d.pushed) pts = []; lasso = null; endStroke(); return; }
  if (d.pan) { if (d.moved) return; if (d.btn === 2) { if (pts.length) { pts = []; hint(); } else if (tool) { setTool(null); legend(); } return; } if (!tool) pickAt(...cur); return; }
  if (rubbing()) { closeLasso(); endStroke(); options(); return; } const dist = hyp(pos(e)[0] - d.p[0], pos(e)[1] - d.p[1]);
  if (tool.t === 'road') { if (!d.pushed || dist > 14) pushPt(snapPt(...cur)); }
  else if (tool.t === 'plop') { const b = build(tool.k, ...cur); if (b.bad) flash(b.bad); else { layers.city.dirty = 2; if (SERV[tool.k].one) { setTool(null); legend(); } options(); head(); } if (d.touch) cur = null; }
  else if (tool.t === 'note') { const i = S.notes.findIndex(n => Math.abs(n.x - cur[0]) < Math.max(60, 50 / cam.s) && Math.abs(n.y - cur[1]) < Math.max(20, 18 / cam.s)); if (i >= 0) { S.notes.splice(i, 1); layers.city.dirty = 2; } else { sel = { note: cur }; openPanel('note'); } }
};
cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up); cvs.addEventListener('pointerleave', () => { if (!down) cur = null; });
function endStroke() { if (stroke instanceof Map && stroke.size) S.last = { t: 'zone', prev: [...stroke] }; stroke = null; }
function zoomAt(k, px, py) { const x = wx(px), y = wy(py), min = Math.min(VW / (W + 420), VH / (H + 640)); cam.s = clamp(cam.s * k, min, 4); cam.x = x - (px - VW / 2) / cam.s; cam.y = y - (py - VH / 2) / cam.s; lastZoom = performance.now(); limit(); }
function limit() { const mx = Math.max(0, W / 2 + 160 - VW / 2 / cam.s), my = Math.max(0, H / 2 + 280 - VH / 2 / cam.s); cam.x = clamp(cam.x, W / 2 - mx, W / 2 + mx); cam.y = clamp(cam.y, H / 2 - 30 - my, H / 2 - 30 + my); }
cvs.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e); zoomAt(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * .0022), p[0], p[1]); }, { passive: false });
$('zin').onclick = () => zoomAt(1.4, VW / 2, VH / 2); $('zout').onclick = () => zoomAt(1 / 1.4, VW / 2, VH / 2);
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (undo()) layers.city.dirty = 2; options(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === 'escape') { if (!$('print').hidden) $('print').hidden = true; else if (lasso) lasso = null; else if (pts.length) pts = []; else if (tool) { setTool(null); legend(); } else openPanel(null); hint(); }
  else if (k === ' ' && !e.target.closest('button')) { e.preventDefault(); setSpeed(speed ? 0 : 1); } else if (k >= '1' && k <= '7') { cat = CATS[k - 1][0]; setTool(null); legend(); }
  else if (k === '+' || k === '=') zoomAt(1.25, VW / 2, VH / 2); else if (k === '-') zoomAt(.8, VW / 2, VH / 2); else if (e.code) keys[e.code] = 1;
});
addEventListener('keyup', e => delete keys[e.code]); addEventListener('blur', () => keys = {});

// ---- 고른 대상, 미리보기 ----
function pickAt(x, y) { const b = hitB(x, y), q = !b && nearestEdge(x, y, Math.max(12, 9 / cam.s)); sel = b ? { b } : q ? { e: q.e } : null; if (sel) openPanel('sel'); else if (panel === 'sel') openPanel(null); }
function overlay(g, s, p) {
  g.lineJoin = 'round';
  if (sel && sel.b && S.blds.has(sel.b.id)) { g.strokeStyle = E.accent; g.lineWidth = p(3); g.beginPath(); poly(g, q2, sel.b.pg || corners(sel.b, 3)); g.stroke(); const D = sel.b.k && SERV[sel.b.k]; if (D && D.kind) reach(g, sel.b, D.r, p); }
  if (sel && sel.e && S.edges.has(sel.e.id)) { g.strokeStyle = E.accent; g.lineWidth = p(4); g.beginPath(); edgePath(g, sel.e); g.stroke(); }
  if (s > .55) { g.fillStyle = E.accent; const pulse = Math.sin(performance.now() / 260) > -.4; if (pulse) for (const b of S.blds.values()) if (!b.k && (b.np || b.nw) && (b.id % 4 === 0)) { const D = b.np ? 'psmall' : 'wtower'; const i = E.ink; E.ink = E.accent; symbol(g, D, b.x, b.y, 9, s); E.ink = i; } }
  if (!tool || !cur || P.size > 1) return; const [x, y] = cur;
  if (tool.t === 'road' && mode !== 'up') {
    const q = snapPt(x, y); if (pts.length) { const L = plan([...pts, q]), i = planInfo(L), tot = L.reduce((a, l) => a + lineObj(l).len, 0); if (tot > 1) { g.lineCap = 'round'; for (const [c, w] of [[i.bad ? E.accent : E.ink, ROADS[tool.k].hw * 2 + p(3)], [i.bad ? E.paper : E.road[tool.k], ROADS[tool.k].hw * 2]]) { g.strokeStyle = c; g.lineWidth = w; g.globalAlpha = .8; g.beginPath(); for (const l of L) l.forEach((o, k) => k ? g.lineTo(o[0], o[1]) : g.moveTo(o[0], o[1])); g.stroke(); } g.globalAlpha = 1; txt(g, i.bad || `${Math.round(tot)} m   ${won(i.c)}원`, q[0], q[1] - 28 / s, 15, i.bad ? E.accent : E.ink, { s, b: 1, halo: E.paper }); } }
    for (const o of [...pts, q]) { g.beginPath(); g.arc(o[0], o[1], p(o[2] ? 7 : 4.5), 0, TAU); g.fillStyle = o[2] ? E.accent : E.paper; g.fill(); g.strokeStyle = E.ink; g.lineWidth = p(1.4); g.stroke(); }
  } else if (tool.t === 'zone' && brush === 8) { if (lasso && lasso.length > 1) { g.beginPath(); poly(g, q2, lasso); g.fillStyle = tool.col || E.ink; g.globalAlpha = .28; g.fill(); g.globalAlpha = 1; g.strokeStyle = E.ink; g.lineWidth = p(2); g.setLineDash([p(7), p(4)]); g.stroke(); g.setLineDash([]); } }
  else if (tool.t === 'zone') { if (brush !== 9) { g.strokeStyle = E.ink; g.lineWidth = p(1.6); g.beginPath(); g.arc(x, y, [12, 30, 60][brush], 0, TAU); g.stroke(); } else { const c = near(x, y, 30); if (c) { g.fillStyle = tool.col || E.ink; g.globalAlpha = .5; g.beginPath(); for (const o of cells) if (o.e === c.e && o.sd === c.sd && !o.b) poly(g, q2, corners({ x: o.x, y: o.y, a: o.a, w: C, d: C })); g.fill(); g.globalAlpha = 1; } } }
  else if (tool.t === 'plop') { const b = plopAt(tool.k, x, y); g.fillStyle = b.bad ? E.accent : E.paper; g.globalAlpha = .65; g.beginPath(); poly(g, q2, corners(b)); g.fill(); g.globalAlpha = 1; g.strokeStyle = b.bad ? E.accent : E.ink; g.lineWidth = p(2); g.stroke(); symbol(g, tool.k, b.x, b.y, 12, s); txt(g, b.bad || won(tool.cost) + '원', b.x, b.y - (Math.max(b.w, b.d) / 2 + 18 / s), 15, b.bad ? E.accent : E.ink, { s, b: 1, halo: E.paper }); if (tool.r) { const q = nearestEdge(b.x, b.y, REACH + 60); if (q) reach(g, { e: q.e.id, s: q.s }, tool.r, p); } }
  else { const b = tool.t === 'del' && hitB(x, y), q = !b && nearestEdge(x, y, Math.max(12, 9 / s)); g.strokeStyle = E.accent; g.lineWidth = p(3.5); g.beginPath(); if (b) poly(g, q2, b.pg || corners(b, 2)); else if (q && tool.t !== 'note') edgePath(g, q.e); g.stroke(); }
}
let rc = null; // 서비스가 닿는 도로
function reach(g, b, r, p) {
  const key = b.e + ':' + Math.round(b.s / 10) + ':' + r + ':' + netVer; if (!rc || rc.key !== key) { const e = S.edges.get(b.e); if (!e) return; const D = new Map(), h = new Heap(); h.push(b.s, e.a); h.push(e.len - b.s, e.b); while (h.n) { const [d, k] = h.pop(); if (D.has(k) || d > r) continue; D.set(k, d); for (const i of S.nodes.get(k).e) { const f = S.edges.get(i); h.push(d + f.len, f.a === k ? f.b : f.a); } } const P = new Path2D(); for (const f of S.edges.values()) { const u = D.get(f.a), v = D.get(f.b); if (u !== undefined) edgePath(P, f, 0, Math.min(f.len, r - u)); if (v !== undefined && !(u !== undefined && u + f.len <= r)) edgePath(P, f, Math.max(0, f.len - (r - v)), f.len); } rc = { key, P }; }
  g.strokeStyle = '#1f6f5a'; g.globalAlpha = .6; g.lineWidth = p(5); g.stroke(rc.P); g.globalAlpha = 1;
}

// ---- 패널 ----
function openPanel(k) { panel = k; if (k !== 'view' && k !== 'sel' && k !== null) UI.view = null; if (k !== 'sel' && k !== 'note') sel = null; $('panel').hidden = !k; for (const b of $('tabs').children) b.classList.toggle('cur', b.dataset.p === k); if (k) { draw(); $('panel').scrollTop = 0; } }
$('tabs').onclick = e => { const k = e.target.dataset.p; if (k) { if (panel === k) { UI.view = null; openPanel(null); } else { if (k === 'view' && !UI.view) UI.view = 'traffic'; openPanel(k); } } };
$('title').onclick = () => openPanel(panel === 'menu' ? null : 'menu'); $('ticker').onclick = () => openPanel('news');
const row = (a, b) => `<div class="row"><span>${a}</span><b>${b}</b></div>`, X = t => `<h3>${t}</h3><button class="x" aria-label="닫기">×</button>`;
const gauge = v => `<div class="gauge"><i style="width:${clamp(v * 100, 0, 100)}%"></i></div>`;
let ask = null;
function draw() {
  let h = '';
  if (panel === 'view') { const V = VIEWS[UI.view || 'traffic'], k = UI.view; h = X('주제도') + `<div class="btns">${Object.keys(VIEWS).map(v => `<button data-view="${v}" class="${v === k ? 'on' : ''}">${VIEWS[v].name}</button>`).join('')}</div><div class="bar" style="background:linear-gradient(90deg,${V.c.join()})"></div><div class="row"><span>${V.lo}</span><span>${V.hi}</span></div>`;
    const u = (n, [a, b], t) => row(n, `${won(a)} / ${won(b)}${t}`); if (k === 'power') h += u('전력 사용', R.power, 'kW'); if (k === 'water') h += u('급수', R.water, '톤') + u('하수', R.sew, '톤'); if (k === 'traffic') h += row('차량 흐름', Math.round(R.flow * 100) + '%') + row('전차 선로', won(R.tram) + ' m'); if (k === 'hap') h += row('평균 만족도', Math.round(R.hap)); if (COVER[k]) { let a = 0; for (const b of R.res) a += b.cv[k] > .15 ? b.occ : 0; h += row('혜택을 받는 주민', Math.round(R.pop ? a / R.pop * 100 : 0) + '%'); } }
  if (panel === 'money') { const m = R.month, N = { r: '주거세', c: '상업세', i: '공업세', o: '업무세' }, O = { road: '도로 유지', util: '공급 시설', pub: '공공 시설', park: '공원', tran: '교통', loan: '채권 이자', adm: '행정비' }; h = X('시 재정') + '<h4>세율</h4>' + Object.keys(N).map(k => `<label class="tax">${N[k].slice(0, 2)}<input type="range" id="tax-${k}" min="1" max="25" value="${S.tax[k]}"><b>${S.tax[k]}%</b></label>`).join('') + '<h4>지난달 수지</h4>';
    h += m ? Object.keys(N).map(k => m.inc[k] >= .5 ? row(N[k], '+' + won(m.inc[k])) : '').join('') + (m.inc.tram ? row('전차 운임', '+' + won(m.inc.tram)) : '') + Object.keys(O).map(k => m.out[k] >= .5 ? row(O[k], '-' + won(m.out[k])) : '').join('') + `<div class="row tot"><span>합계</span><span>${m.net >= 0 ? '+' : '-'}${won(Math.abs(m.net))}원</span></div>` : '<p>첫 달이 끝나면 장부가 나옵니다.</p>';
    h += `<h4>시 채권</h4><p>남은 빚 ${won(S.loan)}원. 이자는 다달이 0.8%입니다.</p><div class="btns"><button data-loan="20000">20,000원 발행</button><button data-loan="-20000">20,000원 상환</button></div>`; if (S.hist.length > 2) { const H = S.hist, mx = Math.max(...H.map(a => a[0]), 1); h += `<h4>인구 변화</h4><svg viewBox="0 0 100 40" preserveAspectRatio="none"><polyline fill="none" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="2" points="${H.map((a, i) => `${i / (H.length - 1) * 100},${39 - a[0] / mx * 36}`).join(' ')}"/></svg>`; } }
  if (panel === 'news') h = X(`${esc(S.name)} 소식`) + '<ul>' + S.news.map(n => `<li><time>${dstr(n.d)}</time>${esc(n.t)}</li>`).join('') + '</ul>';
  if (panel === 'menu') { const e = S.era < 0 ? -1 : S.era; h = X('지도') + `<label>도시 이름<input type="text" id="cname" maxlength="8" value="${esc(S.name)}"></label><h4>판식</h4><div class="btns"><button data-era="-1" class="${e < 0 ? 'on' : ''}">연도 따라</button>${ERAS.map((x, i) => `<button data-era="${i}" class="${e === i ? 'on' : ''}">${x.name}</button>`).join('')}</div>${goals()}<h4>도엽</h4><div class="btns"><button data-do="print">전체 지도 그림</button><button data-do="town">새 지도, 작은 읍</button><button data-do="bare">새 지도, 빈 땅</button></div>` + (ask ? `<p><b>지금 도시는 지워집니다.</b></p><div class="btns"><button data-do="yes">새로 시작</button><button data-do="no">취소</button></div>` : '') + `<h4>조작</h4><p>끌면 이동, 휠이나 두 손가락으로 확대합니다. 도구를 든 동안에는 오른쪽 버튼이나 방향키로 이동합니다. 1~7은 범례, 스페이스는 멈춤, Ctrl+Z는 되돌리기입니다.</p><p>도시는 이 브라우저에 자동 저장됩니다.</p>`; }
  if (panel === 'note') h = X('지명 쓰기') + '<input type="text" id="nname" maxlength="10" aria-label="지명" placeholder="예: 윗장터"><div class="btns"><button data-do="note">지도에 적기</button></div>';
  if (panel === 'sel' && sel) h = inspect(); $('panel').innerHTML = h; if (panel === 'note') $('nname').focus();
}
function goals() {
  const has = f => [...S.blds.values()].some(b => b.k && b.c === R.oc && f(SERV[b.k])), nx = MILES[S.mile + 1], G = [['국도 끝에 도로를 잇기', [...S.edges.values()].filter(e => !e.lock && S.nodes.get(e.a).c === R.oc).length > 0], ['도로 옆에 주택지 칠하기', cells.some(c => c.z === 1)], ['발전소 놓기', has(D => D.power)], ['급수탑 놓기', has(D => D.water)], ['물가에 하수 배출구 놓기', has(D => D.sew)], ['상업지와 공업지 칠하기', cells.some(c => c.z === 3) && cells.some(c => c.z === 5)]];
  return (G.every(a => a[1]) ? '' : `<h4>첫 단계</h4><ul class="todo">${G.map(([t, o]) => `<li class="${o ? 'ok' : ''}">${t}</li>`).join('')}</ul>`) + (nx ? `<h4>다음 승격</h4>${row(nx.name, `${won(S.pop)} / ${won(nx.pop)}명`)}${gauge(S.pop / nx.pop)}` : '');
}
function inspect() {
  if (sel.e) { const e = sel.e; if (!S.edges.has(e.id)) return X('없어진 도로'); return X(esc(e.name)) + row('등급', ROADS[e.type].name) + row('길이', Math.round(e.len) + ' m') + row('교통', e.load > .8 ? '정체' : e.load > .45 ? '붐빔' : '원활') + gauge(e.load) + (e.tram ? row('전차', e.tOn ? '운행 중' : '차고와 이어지지 않음') : '') + (e.wet.length ? row('교량', won(e.wet.reduce((a, w) => a + w[1] - w[0], 0)) + ' m') : ''); }
  const b = sel.b; if (!S.blds.has(b.id)) return X('헐린 건물'); if (b.k) { const D = SERV[b.k]; return X(D.name) + `<p>${D.desc}</p>` + row('유지비', `월 ${won(D.up)}원`) + (b.c !== R.oc ? '<p><b>바깥과 이어진 도로에 닿아 있지 않습니다.</b></p>' : ''); }
  const Z = ZONES[b.z], cap = zcap(b); return X(Z.name) + row(Z.res ? '주민' : '일하는 사람', `${Math.round(b.occ)} / ${Math.round(cap)}명`) + row('발전 단계', `${b.lv} / 5`) + row('만족도', Math.round(b.hp)) + gauge(b.hp / 100) + (b.dead ? '<p><b>비어 있습니다. 곧 헐립니다.</b></p>' : '') + '<h4>영향</h4>' + ((b.why || []).sort((a, c) => a[1] - c[1]).map(([t, v]) => row(t, (v > 0 ? '+' : '') + Math.round(v))).join('') || '<p>아직 평가 전입니다.</p>');
}
$('panel').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset; if (t.className === 'x') { UI.view = null; return openPanel(null); }
  if (d.view) UI.view = d.view; if (d.loan) { const v = +d.loan; if (v > 0 && S.loan + v <= 40000 + S.mile * 40000) { S.loan += v; S.money += v; } else if (v < 0 && S.loan && S.money >= Math.min(-v, S.loan)) { const q = Math.min(-v, S.loan); S.loan -= q; S.money -= q; } else flash(v > 0 ? '발행 한도를 넘습니다' : '갚을 수 없습니다'); head(); }
  if (d.era) { S.era = +d.era; era(); } if (d.do === 'print') { $('print').querySelector('img').src = printMap(); $('print').hidden = false; }
  if (d.do === 'town' || d.do === 'bare') ask = d.do; if (d.do === 'no') ask = null; if (d.do === 'yes') { const b = ask; ask = null; fresh(b === 'bare'); openPanel(b === 'bare' ? 'menu' : null); return; }
  if (d.do === 'note') return addNote(); draw();
});
function addNote() { const v = $('nname').value.trim(); if (v && sel) { S.notes.push({ x: sel.note[0], y: sel.note[1], t: v }); layers.city.dirty = 2; } openPanel(null); }
$('panel').addEventListener('input', e => { const i = e.target.id; if (i.startsWith('tax-')) { S.tax[i[4]] = +e.target.value; e.target.nextElementSibling.textContent = e.target.value + '%'; } if (i === 'cname') { S.name = e.target.value.trim() || '이름 없는 도시'; head(); dirtyBase(); } });
$('panel').addEventListener('keydown', e => { if (e.target.id === 'nname' && e.key === 'Enter' && !e.isComposing) addNote(); });
$('pclose').onclick = () => $('print').hidden = true;

// ---- 머리글 ----
function setSpeed(v) { speed = v; for (const b of $('speed').children) { b.classList.toggle('on', +b.dataset.v === v); b.setAttribute('aria-pressed', +b.dataset.v === v); } }
$('speed').onclick = e => { if (e.target.dataset.v) setSpeed(+e.target.dataset.v); };
function head() {
  $('city').textContent = S.name; $('rank').textContent = MILES[S.mile].name; $('date').textContent = dstr(S.day); $('money').textContent = won(S.money) + '원'; $('money').classList.toggle('neg', S.money < 0); $('pop').textContent = won(S.pop) + '명'; $('hap').textContent = Math.round(R.hap || 0) + '%';
  const d = S.dem; $('demand').innerHTML = [[Math.max(d[1], d[2]), 1], [d[3], 3], [d[5], 5], ...(S.mile >= 3 ? [[d[4], 4]] : [])].map(([v, z]) => `<div title="${ZONES[z].name} 수요 ${Math.round(v)}"><i style="height:${v * .32}px;background:${ZONES[z].col}"></i>${ZONES[z].short}</div>`).join('');
  const nice = [10, 20, 50, 100, 200, 500, 1000].find(m => m * cam.s > 70) || 2000; $('scale').firstChild.style.width = nice * cam.s + 'px'; $('scale').lastChild.textContent = nice >= 1000 ? nice / 1000 + ' km' : nice + ' m';
}
function era() { const i = S.era < 0 ? eraOf(dateOf(S.day).getFullYear()) : S.era; if (E === ERAS[i] && document.documentElement.style.length) return; E = ERAS[i]; const r = document.documentElement.style; for (const k of ['paper', 'margin', 'ink', 'accent']) r.setProperty('--' + k, E[k]); dirtyBase(); layers.city.dirty = 2; legend(); }
onNews = t => { $('ticker').textContent = t; }; onCity = dirtyCity; onNet = () => { dirtyCity(); };
let tt = 0; onMile = m => { const op = []; for (const k in ITEMS) for (const i of ITEMS[k]) if (i.mile === S.mile) op.push(i.name); $('toast').innerHTML = `${esc(S.name)}, ${m.name}${jo(m.name)} 승격<small>장려금 ${won(m.gift)}원${op.length ? '<br>새 기호: ' + op.join(', ') : ''}</small>`; clearTimeout(tt); tt = setTimeout(() => $('toast').textContent = '', 5200); legend(); dirtyBase(); };

// ---- 시작, 저장, 반복 ----
function fresh(bare, seed) {
  seed = seed || (Math.random() * 1e6 | 0) + 1; const q = [onMile, onNews]; onMile = () => {}; newState(seed, CNAMES[seed % CNAMES.length]); newSim(); if (!bare) starter(); else news(`${S.name} 측량 완료. 국도 끝에서 첫 도로를 그으세요.`); [onMile, onNews] = q; begin();
}
function begin() { setTool(null); document.documentElement.removeAttribute('style'); era(); $('ticker').textContent = S.news[0] ? S.news[0].t : ''; cam = { x: T.start.x + 60, y: T.start.y, s: VW < 620 ? .62 : 1 }; limit(); dirtyBase(); legend(); head(); }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save())); } catch {} };
function resize() { const r = $('main').getBoundingClientRect(); VW = Math.max(200, r.width); VH = Math.max(200, r.height); DPR = Math.min(2, devicePixelRatio || 1); cvs.width = VW * DPR; cvs.height = VH * DPR; dirtyBase(); if (S) limit(); }
const ro = new ResizeObserver(resize); ro.observe($('main'));
let last = 0, hd = 0, sv = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; if (!S) return;
  if (speed) { acc += dt * speed * 2; let n = 0; while (acc >= 1 && n++ < 3) { acc--; tickDay(); } if (acc > 3) acc = 0; moveCars(dt * Math.min(speed, 3)); }
  const v = 620 * dt / cam.s, k = keys; if (k.KeyW || k.ArrowUp) cam.y -= v; if (k.KeyS || k.ArrowDown) cam.y += v; if (k.KeyA || k.ArrowLeft) cam.x -= v; if (k.KeyD || k.ArrowRight) cam.x += v; limit();
  if (now - hd > 250) { hd = now; head(); if (S.era < 0) era(); if (panel === 'sel' || panel === 'view' || (panel === 'menu' && !$('panel').contains(document.activeElement))) { const y = $('panel').scrollTop; if (!$('panel').matches(':active')) { draw(); $('panel').scrollTop = y; } } } if (now - sv > 15000) { sv = now; if (speed) store(); } frame(g, now);
}
addEventListener('pagehide', store); document.addEventListener('visibilitychange', () => document.hidden && S && store());
resize(); let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
function start(hot) { const o = (hot && hot.s) || saved; let ok = false; if (o && o.v === 1) try { load(o); newSim(); begin(); ok = true; } catch (e) { console.error(e); } if (!ok) fresh(false, 1931); setSpeed(1); requestAnimationFrame(loop); if (document.fonts) document.fonts.ready.then(() => dirtyBase()); }
window.claude?.hot?.snapshot?.(() => ({ s: save() })); if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
window.__game = { get cam() { return cam; }, set cam(c) { cam = c; }, get S() { return S; }, get R() { return R; }, fresh, setSpeed, legend };
}
