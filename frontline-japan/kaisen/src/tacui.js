/* ===== tacui.js ===== */
'use strict';
/* ============================================================
   회전 직접 지휘 화면: 전장 그리기, 부대 고르기와 명령
   ============================================================ */
const TACUI = (() => {
  if (typeof document === 'undefined') return { open() {}, isOpen: () => false };
  const $ = id => document.getElementById(id);
  const { hyp, clamp } = SIM;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const GLY = { gun: '鉄', bow: '弓', spear: '槍', cav: '騎', can: '砲', rifle: '銃', old: '兵', sword: '刀', art: '砲', inf: '歩', sat: '士' };
  const CLSNM = { shot: '사격', inf: '백병', cav: '기마', art: '포' };
  const SPEEDS = [0.5, 1, 2, 4];
  const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b); };
  const cv = $('tcv'), cx = cv.getContext('2d');
  const MINCHO = "'Shippori Mincho', 'Hiragino Mincho ProN', 'Yu Mincho', serif";
  let S = null;
  const isOpen = () => !!S;

  /* ---------------- 열고 닫기 ---------------- */
  function open(G, B, o) {
    const Tc = TAC.build(G, B, o.player, { cmdOK: o.cmdOK });
    Tc.cmdOK = o.cmdOK;
    S = { G, B, o, Tc, sel: new Set(), V: { s: 1, ox: 0, oy: 0 }, paused: true, speed: 1, acc: 0, last: performance.now(), logI: 0, hover: null, drag: null, line: null, box: null, multi: false, endShown: false, hudT: 0, cardKey: '', infoKey: '', applied: null };
    S.img = bake(Tc.T);
    $('tac').hidden = false; $('tEnd').hidden = true; $('tLog').innerHTML = '';
    $('tNm').textContent = B.nm;
    const tr = Tc.T, tnm = ['들판', '숲', '습지', '구릉', '산지', '마을', '모래땅', '험지'][tr.terr] || '';
    $('tSub').textContent = `${tnm}${tr.river ? ' · 강과 여울' : ''}${B.pass ? ' · 길목' : ''} · ${Math.round(Tc.W / 100) / 10}×${Math.round(Tc.H / 100) / 10} km`;
    renderSpeeds(); renderDeploy(); renderCards(true); renderInfo(true); renderBal();
    resize(); fit();
    cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(loop);
  }
  function close() {
    if (!S) return;
    cancelAnimationFrame(S.raf); const s = S; S = null; $('tac').hidden = true; $('tTip').hidden = true;
    if (s.o.onClose) s.o.onClose(s.applied, s.Tc);
  }

  /* ---------------- 지형 굽기 ---------------- */
  function bake(T) {
    const K = Math.min(0.42, 2200 / T.W), w = Math.ceil(T.W * K), h = Math.ceil(T.H * K);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const im = g.createImageData(w, h), d = im.data;
    const prev = new Int16Array(w); let cur = new Int16Array(w);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const mx = (x + 0.5) / K, my = (y + 0.5) / K, hh = TAC.hAt(T, mx, my);
        const dhx = TAC.hAt(T, mx + 8, my) - TAC.hAt(T, mx - 8, my), dhy = TAC.hAt(T, mx, my + 8) - TAC.hAt(T, mx, my - 8);
        const sh = clamp(1 + (-dhx * 0.9 - dhy * 1.1) / 30, 0.72, 1.18);
        const i = TAC.cIdx(T, mx, my), cov = T.cov[i], wt = T.wat[i];
        let r = 222, gg = 210, b = 172;
        const e = clamp(hh / 90, 0, 1); r = r - e * 20; gg = gg - e * 26; b = b - e * 32;
        if (cov === 1) { r = 168; gg = 172; b = 120; }
        else if (cov === 3) { r = 186; gg = 196; b = 168; }
        else if (cov === 2) { r = 214; gg = 196; b = 160; }
        if (wt === 2) { r = 128; gg = 160; b = 170; }
        else if (wt === 1) { if (T.ford[i]) { r = 168; gg = 188; b = 186; } else { r = 120; gg = 158; b = 176; } }
        const lv = wt ? -1 : Math.floor(hh / 8); cur[x] = lv;
        let ct = 0; if (lv >= 0 && ((x > 0 && cur[x - 1] >= 0 && cur[x - 1] !== lv) || (y > 0 && prev[x] >= 0 && prev[x] !== lv))) ct = lv % 5 === 0 ? 0.55 : 0.32;
        const k = (y * w + x) * 4, f = wt ? 1 : sh;
        d[k] = clamp(r * f * (1 - ct) + 110 * ct, 0, 255); d[k + 1] = clamp(gg * f * (1 - ct) + 84 * ct, 0, 255); d[k + 2] = clamp(b * f * (1 - ct) + 50 * ct, 0, 255); d[k + 3] = 255;
      }
      prev.set(cur); cur = new Int16Array(w);
    }
    g.putImageData(im, 0, 0);
    // 세부: 나무, 집, 습지, 물결, 길
    g.save(); g.scale(K, K);
    const rr = SIM.rng(T.gw * 31 + T.gh);
    for (let y = 0; y < T.gh; y++) for (let x = 0; x < T.gw; x++) {
      const i = y * T.gw + x, cv0 = T.cov[i], px = x * TAC.CELL, py = y * TAC.CELL;
      if (cv0 === 1) for (let k = 0; k < 2; k++) { const tx = px + rr() * 20, ty = py + rr() * 20, s = 4 + rr() * 3; g.fillStyle = 'rgba(70,88,48,.55)'; g.beginPath(); g.arc(tx, ty, s, 0, 7); g.fill(); g.fillStyle = 'rgba(40,52,28,.5)'; g.fillRect(tx - 0.6, ty + s - 1, 1.2, 4); }
      else if (cv0 === 2 && rr() < 0.55) { const tx = px + rr() * 12, ty = py + rr() * 12; g.fillStyle = 'rgba(92,70,52,.8)'; g.fillRect(tx, ty, 8 + rr() * 5, 6 + rr() * 3); g.fillStyle = 'rgba(60,46,36,.9)'; g.fillRect(tx - 1, ty - 2, 10 + rr() * 5, 2.4); }
      else if (cv0 === 3 && rr() < 0.6) { g.strokeStyle = 'rgba(70,96,96,.55)'; g.lineWidth = 1.2; g.beginPath(); const tx = px + rr() * 14, ty = py + rr() * 16; g.moveTo(tx, ty); g.lineTo(tx + 8, ty); g.stroke(); }
      else if (T.wat[i] === 2 && rr() < 0.25) { g.strokeStyle = 'rgba(60,90,108,.5)'; g.lineWidth = 1.4; g.beginPath(); const tx = px + rr() * 10, ty = py + rr() * 14; g.arc(tx, ty, 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    }
    if (T.river) {
      for (const off of [-22, 22]) { g.strokeStyle = 'rgba(50,82,104,.7)'; g.lineWidth = 2.2; g.beginPath(); T.river.forEach(([x, y], k) => k ? g.lineTo(x, y + off) : g.moveTo(x, y + off)); g.stroke(); }
      for (const fx of T.fords || []) { const k = Math.round((fx + TAC.CELL) / (TAC.CELL * 3)); const ry = T.river[Math.min(T.river.length - 1, Math.max(0, k))][1]; g.strokeStyle = 'rgba(240,230,200,.9)'; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(fx - 40, ry - 26); g.lineTo(fx - 40, ry + 26); g.moveTo(fx + 40, ry - 26); g.lineTo(fx + 40, ry + 26); g.stroke(); g.setLineDash([]); }
    }
    if (T.roadPts && T.roadPts.length > 1) { g.strokeStyle = 'rgba(176,58,36,.75)'; g.lineWidth = 4; g.setLineDash([14, 8]); g.beginPath(); T.roadPts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.setLineDash([]); }
    g.restore();
    return { c, K };
  }

  /* ---------------- 보기 ---------------- */
  function resize() { const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); S && (S.dpr = dpr); }
  window.addEventListener('resize', () => { if (S) { stack(); resize(); clampV(); } });
  function viewRect() {
    const r = cv.getBoundingClientRect(); const top = $('tTop').getBoundingClientRect().bottom; let bot = $('tCards').getBoundingClientRect().top;
    if (r.width <= 760) for (const id of ['tInfo', 'tDeploy']) { const el = $(id); if (el.offsetParent && el.innerHTML) bot = Math.min(bot, el.getBoundingClientRect().top - 4); }
    return { w: r.width, h: r.height, top, bot: Math.max(top + 100, bot) };
  }
  function fit() { const { w, top, bot } = viewRect(), Tc = S.Tc; const s = Math.min(w / Tc.W, (bot - top) / Tc.H) * 0.98; S.V.s = s; S.V.min = s * 0.9; S.V.max = 3.2; S.V.ox = (w - Tc.W * s) / 2; S.V.oy = top + (bot - top - Tc.H * s) / 2; }
  function clampV() { const V = S.V, { w, h } = viewRect(), Tc = S.Tc; V.s = clamp(V.s, V.min, V.max); const mw = Tc.W * V.s, mh = Tc.H * V.s; V.ox = mw < w ? (w - mw) / 2 : clamp(V.ox, w - mw - 60, 60); V.oy = mh < h ? clamp(V.oy, 0, h - mh) : clamp(V.oy, h - mh - 160, 100); }
  const toS = (x, y) => [S.V.ox + x * S.V.s, S.V.oy + y * S.V.s];
  const toW = (sx, sy) => [(sx - S.V.ox) / S.V.s, (sy - S.V.oy) / S.V.s];
  function zoomAt(sx, sy, f) { const V = S.V, [wx, wy] = toW(sx, sy); V.s = clamp(V.s * f, V.min, V.max); V.ox = sx - wx * V.s; V.oy = sy - wy * V.s; clampV(); }

  /* ---------------- 그리기 ---------------- */
  const colOf = s => S.o.col(s);
  function unitBox(u) { const s = S.V.s; return { w: Math.max(14, u.r * 2.2 * s), d: Math.max(7, u.r * 0.8 * s) }; }
  function draw() {
    const Tc = S.Tc, V = S.V, dpr = S.dpr || 1, r = cv.getBoundingClientRect();
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.fillStyle = '#17140f'; cx.fillRect(0, 0, r.width, r.height);
    cx.save(); cx.translate(V.ox, V.oy); cx.scale(V.s, V.s);
    cx.imageSmoothingEnabled = true; cx.drawImage(S.img.c, 0, 0, Tc.W, Tc.H);
    cx.strokeStyle = 'rgba(40,30,20,.8)'; cx.lineWidth = 2 / V.s; cx.strokeRect(0, 0, Tc.W, Tc.H);
    // 배치 구역
    if (Tc.phase === 'deploy') { const [y0, y1] = Tc.zone[Tc.ps]; cx.fillStyle = 'rgba(211,163,74,.13)'; cx.fillRect(0, y0, Tc.W, y1 - y0); cx.strokeStyle = 'rgba(211,163,74,.7)'; cx.setLineDash([12 / V.s, 8 / V.s]); cx.strokeRect(0, y0, Tc.W, y1 - y0); cx.setLineDash([]); }
    cx.restore();
    const now = performance.now();
    // 명령선
    for (const u of Tc.units) if (S.sel.has(u.id) && u.st === 'ok') {
      const [sx, sy] = toS(u.x, u.y);
      const tg = u.tgt ? TAC.byId(Tc, u.tgt) : null;
      if (tg && TAC.onMap(tg)) { const [tx, ty] = toS(tg.x, tg.y); cx.strokeStyle = 'rgba(224,113,90,.85)'; cx.lineWidth = 2; cx.setLineDash([6, 4]); cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(tx, ty); cx.stroke(); cx.setLineDash([]); arrow(tx, ty, Math.atan2(ty - sy, tx - sx), 'rgba(224,113,90,.95)'); }
      else if (u.tx != null) { const [tx, ty] = toS(u.tx, u.ty); cx.strokeStyle = 'rgba(143,180,106,.9)'; cx.lineWidth = 1.6; cx.setLineDash([5, 4]); cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(tx, ty); cx.stroke(); cx.setLineDash([]); ghost(u, u.tx, u.ty, u.tdir != null ? u.tdir : Math.atan2(u.ty - u.y, u.tx - u.x), 'rgba(143,180,106,.8)'); }
    }
    // 연기와 탄
    for (let i = Tc.fx.length - 1; i >= 0; i--) {
      const f = Tc.fx[i]; if (!f.rt) f.rt = now; const age = (now - f.rt) / 1000; if (age > 1.6) continue;
      const [x0, y0] = toS(f.x0, f.y0), [x1, y1] = toS(f.x1, f.y1);
      if (age < 0.25) { cx.strokeStyle = f.k === 'boom' ? `rgba(255,220,150,${0.9 - age * 3})` : `rgba(255,240,200,${0.8 - age * 3})`; cx.lineWidth = f.k === 'boom' ? 2 : 1; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); }
      const rad = (f.k === 'boom' ? 9 : 5) + age * (f.k === 'boom' ? 16 : 9);
      cx.fillStyle = `rgba(235,232,222,${Math.max(0, 0.42 - age * 0.27)})`; cx.beginPath(); cx.arc(x0, y0, rad * Math.max(0.6, V.s * 2), 0, 7); cx.fill();
      if (f.k === 'boom' && age < 0.8) { cx.fillStyle = `rgba(120,96,70,${0.5 - age * 0.6})`; cx.beginPath(); cx.arc(x1, y1, (6 + age * 14) * Math.max(0.6, V.s * 2), 0, 7); cx.fill(); }
    }
    // 부대
    const order = Tc.units.filter(u => u.st !== 'gone').sort((a, b) => (a.st === 'rout') - (b.st === 'rout') || a.y - b.y);
    for (const u of order) drawUnit(u, now);
    // 대형 미리보기
    if (S.line) for (const p of S.line.pos) ghost(p.u, p.x, p.y, p.dir, 'rgba(211,163,74,.95)');
    if (S.box) { const b = S.box; cx.fillStyle = 'rgba(211,163,74,.12)'; cx.strokeStyle = 'rgba(211,163,74,.9)'; cx.lineWidth = 1; cx.fillRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)); cx.strokeRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)); }
  }
  function arrow(x, y, a, c) { cx.fillStyle = c; cx.beginPath(); cx.moveTo(x + Math.cos(a) * 2, y + Math.sin(a) * 2); cx.lineTo(x - Math.cos(a - 0.5) * 10, y - Math.sin(a - 0.5) * 10); cx.lineTo(x - Math.cos(a + 0.5) * 10, y - Math.sin(a + 0.5) * 10); cx.closePath(); cx.fill(); }
  function ghost(u, x, y, dir, c) {
    const [sx, sy] = toS(x, y), { w, d } = unitBox(u);
    cx.save(); cx.translate(sx, sy); cx.rotate(dir + Math.PI / 2); cx.strokeStyle = c; cx.lineWidth = 1.4; cx.setLineDash([4, 3]); cx.strokeRect(-w / 2, -d / 2, w, d); cx.setLineDash([]); cx.beginPath(); cx.moveTo(-5, -d / 2 - 2); cx.lineTo(0, -d / 2 - 7); cx.lineTo(5, -d / 2 - 2); cx.stroke(); cx.restore();
  }
  function drawUnit(u, now) {
    const Tc = S.Tc, [sx, sy] = toS(u.x, u.y), { w, d } = unitBox(u);
    const own = u.side === Tc.ps, sel = S.sel.has(u.id), rout = u.st === 'rout';
    const c = colOf(u.side);
    cx.save(); cx.translate(sx, sy); cx.rotate(u.dir + Math.PI / 2);
    cx.globalAlpha = rout ? (Math.floor(now / 250) % 2 ? 0.45 : 0.75) : 1;
    if (sel) { cx.shadowColor = 'rgba(255,214,120,.9)'; cx.shadowBlur = 10; }
    cx.fillStyle = c; cx.fillRect(-w / 2, -d / 2, w, d); cx.shadowBlur = 0;
    // 병종 무늬
    cx.strokeStyle = 'rgba(255,255,255,.5)'; cx.lineWidth = 1;
    if (u.cls === 'shot') { cx.fillStyle = 'rgba(255,255,255,.75)'; const n = Math.max(3, Math.floor(w / 7)); for (let i = 0; i < n; i++) cx.fillRect(-w / 2 + (i + 0.5) * w / n - 1, -d / 2 + 1.5, 2, 2); }
    else if (u.cls === 'cav') { cx.beginPath(); for (let x = -w / 2; x < w / 2; x += 7) { cx.moveTo(x, d / 2); cx.lineTo(x + d * 0.8, -d / 2); } cx.save(); cx.clip(new Path2D(`M${-w / 2} ${-d / 2}h${w}v${d}h${-w}z`)); cx.stroke(); cx.restore(); }
    else if (u.cls === 'art') { cx.fillStyle = 'rgba(255,255,255,.7)'; cx.beginPath(); cx.arc(0, 0, Math.min(d, w) * 0.28, 0, 7); cx.fill(); }
    cx.strokeStyle = sel ? '#ffd98a' : own ? 'rgba(20,14,8,.85)' : 'rgba(40,10,8,.85)'; cx.lineWidth = sel ? 2.2 : 1.2; cx.strokeRect(-w / 2, -d / 2, w, d);
    // 앞쪽 표시
    cx.fillStyle = sel ? '#ffd98a' : 'rgba(20,14,8,.85)'; cx.beginPath(); cx.moveTo(-4, -d / 2); cx.lineTo(0, -d / 2 - 5); cx.lineTo(4, -d / 2); cx.fill();
    cx.restore();
    cx.globalAlpha = rout ? 0.8 : 1;
    // 글자
    if (w >= 18) { cx.fillStyle = '#fff'; cx.font = `700 ${Math.round(clamp(d * 0.9, 9, 16))}px ${MINCHO}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(GLY[u.k] || '兵', sx, sy + 0.5); }
    // 대장기
    if (u.gen) { const fx = sx + Math.cos(u.dir + Math.PI) * (d * 0.6 + 4), fy = sy + Math.sin(u.dir + Math.PI) * (d * 0.6 + 4); cx.fillStyle = 'rgba(30,22,14,.9)'; cx.fillRect(fx - 0.8, fy - 22, 1.6, 22); cx.fillStyle = '#f4ecd8'; cx.fillRect(fx + 0.8, fy - 22, 11, 15); cx.strokeStyle = c; cx.lineWidth = 1; cx.strokeRect(fx + 0.8, fy - 22, 11, 15); cx.fillStyle = c; cx.font = `800 10px serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(u.mon || '', fx + 6.3, fy - 14.3); }
    // 막대: 병력과 사기
    const bw = Math.max(22, Math.min(60, w * 0.8)), by = sy + Math.max(d, 8) * 0.5 + 7;
    cx.fillStyle = 'rgba(20,16,10,.75)'; cx.fillRect(sx - bw / 2 - 1, by - 1, bw + 2, 7);
    cx.fillStyle = own ? '#e9dfc6' : '#e9c6bd'; cx.fillRect(sx - bw / 2, by, bw * clamp(u.men / u.men0, 0, 1), 2.4);
    cx.fillStyle = u.mor > 55 ? '#8fb46a' : u.mor > 30 ? '#e0b04a' : '#e0715a'; cx.fillRect(sx - bw / 2, by + 3, bw * clamp(u.mor / 100, 0, 1), 2.2);
    if (u.eng > 0 && u.st === 'ok') { cx.strokeStyle = 'rgba(255,240,200,.85)'; cx.lineWidth = 1.4; const k = Math.floor(now / 140) % 3; for (let i = 0; i < 2; i++) { const ox = (i ? -1 : 1) * (6 + k * 3), oy = -d / 2 - 9 - k; cx.beginPath(); cx.moveTo(sx + ox - 3, sy + oy - 3); cx.lineTo(sx + ox + 3, sy + oy + 3); cx.moveTo(sx + ox + 3, sy + oy - 3); cx.lineTo(sx + ox - 3, sy + oy + 3); cx.stroke(); } }
    if (rout) { cx.fillStyle = '#fff'; cx.font = '600 10px sans-serif'; cx.textAlign = 'center'; cx.fillText('패주', sx, sy - d / 2 - 10); }
    else if (u.wd) { cx.fillStyle = '#f4ecd8'; cx.font = '600 10px sans-serif'; cx.textAlign = 'center'; cx.fillText('퇴각', sx, sy - d / 2 - 10); }
    if (u.flash > 0) { cx.strokeStyle = `rgba(255,230,150,${Math.min(1, u.flash)})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(sx, sy, Math.max(w, d) * 0.7, 0, 7); cx.stroke(); }
    cx.globalAlpha = 1;
  }

  /* ---------------- 고르기 ---------------- */
  function pick(sx, sy, f) {
    const Tc = S.Tc; let best = null, bd = Infinity;
    for (const u of Tc.units) {
      if (u.st === 'gone' || (f && !f(u))) continue;
      const [ux, uy] = toS(u.x, u.y), { w, d } = unitBox(u), a = -(u.dir + Math.PI / 2), dx = sx - ux, dy = sy - uy;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) < w / 2 + 6 && Math.abs(ly) < d / 2 + 8) { const dd = hyp(dx, dy); if (dd < bd) { bd = dd; best = u; } }
    }
    return best;
  }
  const mineU = u => u.side === S.Tc.ps && u.st === 'ok' && !u.ai;
  const selU = () => S.Tc.units.filter(u => S.sel.has(u.id) && mineU(u));
  function select(u, add) { if (add) { if (S.sel.has(u.id)) S.sel.delete(u.id); else S.sel.add(u.id); } else { S.sel.clear(); S.sel.add(u.id); } dirty(); }
  function dirty() { S.cardKey = ''; S.infoKey = ''; }

  /* ---------------- 명령 ---------------- */
  const deploying = () => S.Tc.phase === 'deploy';
  function placeU(u, x, y, dir) {
    const Tc = S.Tc;
    if (deploying()) { const [y0, y1] = Tc.zone[Tc.ps]; u.x = u.hx = clamp(x, 30, Tc.W - 30); u.y = u.hy = clamp(y, y0 + 10, y1 - 10); if (dir != null) u.dir = u.hdir = dir; u.tx = null; return; }
    u.tgt = 0; u.tx = clamp(x, 10, Tc.W - 10); u.ty = clamp(y, 10, Tc.H - 10); u.tdir = dir; u.wd = false; u.hold = false;
  }
  function foeCen() { const Tc = S.Tc; let x = 0, y = 0, n = 0; for (const u of Tc.units) if (u.side === Tc.es && TAC.live(u)) { x += u.x * u.men; y += u.y * u.men; n += u.men; } return n ? [x / n, y / n] : [Tc.W / 2, 0]; }
  function orderMove(wx, wy) {
    const L = selU(); if (!L.length) return;
    let cxw = 0, cyw = 0; for (const u of L) { cxw += u.x; cyw += u.y; } cxw /= L.length; cyw /= L.length;
    const dist = hyp(wx - cxw, wy - cyw);
    const mean = Math.atan2(L.reduce((t, u) => t + Math.sin(u.dir), 0), L.reduce((t, u) => t + Math.cos(u.dir), 0));
    const dir = dist > 25 ? Math.atan2(wy - cyw, wx - cxw) : mean;
    if (L.length === 1) { placeU(L[0], wx, wy, dist > 25 ? dir : null); return; }
    const rot = dist > 120 ? ang(dir - mean) : 0, c = Math.cos(rot), s = Math.sin(rot);
    for (const u of L) { const ox = u.x - cxw, oy = u.y - cyw; placeU(u, wx + ox * c - oy * s, wy + ox * s + oy * c, dist > 25 ? dir : u.dir); }
  }
  const ang = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  function linePos(L, p0, p1) {
    let dx = p1[0] - p0[0], dy = p1[1] - p0[1]; let len = hyp(dx, dy); if (len < 1) { dx = 1; dy = 0; len = 1; }
    const ux = dx / len, uy = dy / len;
    const tot = L.reduce((t, u) => t + u.r * 2.3, 0); const span = Math.max(len, tot);
    const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
    // 적 쪽을 보도록
    const [fx, fy] = foeCen(); let nx = -uy, ny = ux; if ((fx - mid[0]) * nx + (fy - mid[1]) * ny < 0) { nx = -nx; ny = -ny; }
    const dir = Math.atan2(ny, nx);
    const sorted = L.slice().sort((a, b) => (a.x * ux + a.y * uy) - (b.x * ux + b.y * uy));
    const gap = (span - tot) / Math.max(1, sorted.length - 1);
    let t = -span / 2; const out = [];
    for (const u of sorted) { t += u.r * 1.15; out.push({ u, x: mid[0] + ux * t, y: mid[1] + uy * t, dir }); t += u.r * 1.15 + (sorted.length > 1 ? gap : 0); }
    return out;
  }
  function orderLine(p0, p1) { const L = selU(); if (!L.length) return; for (const p of linePos(L, p0, p1)) placeU(p.u, p.x, p.y, p.dir); }
  function formLine() {
    const L = selU(); if (!L.length) return;
    let cxw = 0, cyw = 0; for (const u of L) { cxw += u.x; cyw += u.y; } cxw /= L.length; cyw /= L.length;
    const [fx, fy] = foeCen(); const a = Math.atan2(fy - cyw, fx - cxw), tot = L.reduce((t, u) => t + u.r * 2.4, 0);
    const px = -Math.sin(a), py = Math.cos(a);
    orderLine([cxw - px * tot / 2, cyw - py * tot / 2], [cxw + px * tot / 2, cyw + py * tot / 2]);
  }
  function orderAttack(t) { for (const u of selU()) { if (deploying()) continue; u.tgt = t.id; u.tx = null; u.wd = false; if (u.cls === 'cav' || u.cls === 'inf') u.run = hyp(t.x - u.x, t.y - u.y) < 220 || u.run; } }
  function orderStop() { for (const u of selU()) { u.tx = null; u.tgt = 0; u.run = false; u.hold = true; } }
  function orderRun() { const L = selU(); const on = !L.every(u => u.run); for (const u of L) u.run = on; dirty(); }
  function orderWithdraw(all) { if (deploying()) return; for (const u of S.Tc.units) if (u.side === S.Tc.ps && u.st === 'ok' && !u.ai && (all || S.sel.has(u.id))) { u.wd = true; u.tgt = 0; u.tx = null; } dirty(); }
  function toggleAuto() { const Tc = S.Tc; S.auto = !S.auto; for (const u of Tc.units) if (u.side === Tc.ps) { const a = S.G.A.get(u.aid); u.ai = S.auto || !(S.o.cmdOK && S.o.cmdOK(a)); } if (S.auto) S.sel.clear(); dirty(); renderDeploy(); }

  /* ---------------- 입력 ---------------- */
  const ptrs = new Map(); let pinch = null;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    if (!S) return; cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) { const [p, q] = [...ptrs.values()]; pinch = { d: hyp(p.x - q.x, p.y - q.y), s: S.V.s }; S.drag = null; S.line = null; S.box = null; return; }
    S.drag = { x0: e.clientX, y0: e.clientY, ox: S.V.ox, oy: S.V.oy, btn: e.button, moved: false, shift: e.shiftKey || e.ctrlKey || e.metaKey, touch: e.pointerType !== 'mouse', w0: toW(e.clientX, e.clientY) };
    $('tTip').hidden = true;
  });
  cv.addEventListener('pointermove', e => {
    if (!S) return;
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size === 2) { const [p, q] = [...ptrs.values()]; const d = hyp(p.x - q.x, p.y - q.y); zoomAt((p.x + q.x) / 2, (p.y + q.y) / 2, (pinch.s * d / pinch.d) / S.V.s); return; }
    const D = S.drag;
    if (D) {
      const dx = e.clientX - D.x0, dy = e.clientY - D.y0; if (!D.moved && hyp(dx, dy) > 6) D.moved = true;
      if (!D.moved) return;
      if (D.btn === 0 && D.shift && !D.touch) S.box = { x0: D.x0, y0: D.y0, x1: e.clientX, y1: e.clientY };
      else if (D.btn === 2 && selU().length) S.line = { pos: linePos(selU(), D.w0, toW(e.clientX, e.clientY)) };
      else { S.V.ox = D.ox + dx; S.V.oy = D.oy + dy; clampV(); }
      return;
    }
    if (e.pointerType === 'mouse') hover(e.clientX, e.clientY);
  });
  const endPtr = e => {
    if (!S) return; const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    const D = S.drag; if (!D || !had) { if (!ptrs.size) S.drag = null; return; }
    if (e.type === 'pointerup') {
      if (S.box) { const b = S.box, x0 = Math.min(b.x0, b.x1), x1 = Math.max(b.x0, b.x1), y0 = Math.min(b.y0, b.y1), y1 = Math.max(b.y0, b.y1); if (!D.shift) S.sel.clear(); for (const u of S.Tc.units) if (mineU(u)) { const [sx, sy] = toS(u.x, u.y); if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) S.sel.add(u.id); } dirty(); }
      else if (S.line) { orderLine(D.w0, toW(e.clientX, e.clientY)); }
      else if (!D.moved) click(e.clientX, e.clientY, D);
    }
    S.box = null; S.line = null; if (!ptrs.size) S.drag = null;
  };
  cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
  cv.addEventListener('wheel', e => { if (!S) return; e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -120, 120) * 0.0022)); }, { passive: false });
  function click(sx, sy, D) {
    const u = pick(sx, sy), Tc = S.Tc;
    if (D.btn === 2) { if (u && u.side !== Tc.ps && TAC.onMap(u)) orderAttack(u); else { const [wx, wy] = toW(sx, sy); orderMove(wx, wy); } dirty(); return; }
    if (u && mineU(u)) {
      if (D.touch && !S.multi && S.sel.size === 1 && S.sel.has(u.id)) { S.sel.clear(); dirty(); return; }
      select(u, D.shift || S.multi); return;
    }
    if (D.touch && selU().length) { if (u && u.side !== Tc.ps && TAC.onMap(u)) orderAttack(u); else if (!u) { const [wx, wy] = toW(sx, sy); orderMove(wx, wy); } dirty(); return; }
    if (u) { showTip(u, sx, sy); return; }
    if (!D.shift) { S.sel.clear(); dirty(); }
  }
  function hover(sx, sy) { const u = pick(sx, sy); if (u) showTip(u, sx, sy); else $('tTip').hidden = true; }
  function showTip(u, sx, sy) {
    const t = $('tTip'), Tc = S.Tc, own = u.side === Tc.ps;
    const men = own ? Math.round(u.men).toLocaleString() : '약 ' + (Math.round(u.men / 100) * 100).toLocaleString();
    t.innerHTML = `<b>${esc(u.ldr)}</b> · ${esc(u.nm)} <span style="color:var(--mute)">(${CLSNM[u.cls]})</span><br>${men}명 · 사기 ${u.mor | 0}${u.st === 'rout' ? ' · <b style="color:var(--bad)">패주</b>' : u.eng ? ' · 백병' : ''}${u.ai && own ? '<br><span style="color:var(--warn)">명령을 따르지 않는 군세</span>' : ''}`;
    t.hidden = false; const r = t.getBoundingClientRect(); t.style.left = clamp(sx + 14, 4, innerWidth - r.width - 4) + 'px'; t.style.top = clamp(sy + 14, 4, innerHeight - r.height - 4) + 'px';
  }
  window.addEventListener('keydown', e => {
    if (!S) return;
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (S.endShown) { if (k === 'enter' || k === 'escape') { e.preventDefault(); close(); } return; }
    if (k === ' ') { e.preventDefault(); if (deploying()) startFight(); else { S.paused = !S.paused; renderSpeeds(); } return; }
    if (/^[1-4]$/.test(k)) { S.speed = SPEEDS[+k - 1]; if (!deploying()) S.paused = false; renderSpeeds(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'a') { e.preventDefault(); S.sel = new Set(S.Tc.units.filter(mineU).map(u => u.id)); dirty(); return; }
    if (k === 'escape') { S.sel.clear(); dirty(); return; }
    if (k === 'r') { orderRun(); return; }
    if (k === 'h' || k === 's') { orderStop(); dirty(); return; }
    if (k === 'f') { formLine(); return; }
    if (k === 'arrowleft' || k === 'a') { S.V.ox += 80; clampV(); } else if (k === 'arrowright' || k === 'd') { S.V.ox -= 80; clampV(); } else if (k === 'arrowup' || k === 'w') { S.V.oy += 80; clampV(); } else if (k === 'arrowdown') { S.V.oy -= 80; clampV(); }
  }, true);

  /* ---------------- 진행 ---------------- */
  function startFight() { const Tc = S.Tc; if (Tc.phase !== 'deploy') return; Tc.phase = 'fight'; S.paused = false; for (const u of Tc.units) { u.hx = u.x; u.hy = u.y; } renderDeploy(); renderSpeeds(); toast('싸움이 시작됩니다'); }
  function loop(ts) {
    if (!S) return;
    const Tc = S.Tc, dt = Math.min(0.1, (ts - S.last) / 1000); S.last = ts;
    if (Tc.phase === 'fight' && !S.paused && !Tc.over) {
      S.acc += dt * S.speed * 12; let n = 0;
      while (S.acc >= TAC.DT && n < 500) { S.acc -= TAC.DT; n++; if (Tc.t >= Tc.aiT) { Tc.aiT = Tc.t + 4; TAC.aiThink(Tc, 1); TAC.aiThink(Tc, 2); } TAC.step(Tc); if (Tc.over) break; }
      for (const id of [...S.sel]) { const u = TAC.byId(Tc, id); if (!u || !mineU(u)) S.sel.delete(id); }
    }
    draw();
    if (ts - S.hudT > 250) { S.hudT = ts; renderBal(); renderCards(); renderInfo(); logs(); }
    if (Tc.over && !S.endShown) showEnd();
    if (S) S.raf = requestAnimationFrame(loop);
  }
  function logs() {
    const Tc = S.Tc;
    for (; S.logI < Tc.log.length; S.logI++) { const e = Tc.log[S.logI]; toast(e.msg, e.big); }
    if (Tc.toast) { toast(Tc.toast, true); Tc.toast = null; }
  }
  function toast(msg, big) {
    const el = document.createElement('div'); el.className = 'tl' + (big ? ' big' : ''); el.textContent = msg;
    const box = $('tLog'); box.appendChild(el); while (box.children.length > 5) box.firstChild.remove();
    setTimeout(() => el.classList.add('out'), big ? 7000 : 4500); setTimeout(() => el.remove(), big ? 7600 : 5100);
  }

  /* ---------------- 화면 조각 ---------------- */
  function renderSpeeds() {
    const Tc = S.Tc, el = $('tSp');
    el.innerHTML = `<button data-tp="p" class="${S.paused || Tc.phase === 'deploy' ? 'on' : ''}" title="멈춤 (Space)">‖</button>` + SPEEDS.map((s, i) => `<button data-tsp="${s}" class="${!S.paused && Tc.phase === 'fight' && S.speed === s ? 'on' : ''}" title="${i + 1}">${s}×</button>`).join('');
  }
  $('tSp').addEventListener('click', e => { if (!S) return; const b = e.target.closest('button'); if (!b) return; if (b.dataset.tp) { if (S.Tc.phase === 'fight') S.paused = !S.paused; } else { S.speed = +b.dataset.tsp; if (S.Tc.phase === 'fight') S.paused = false; } renderSpeeds(); });
  function clock() { const Tc = S.Tc, m = Tc.hour0 * 60 + Math.floor(Tc.t / 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  function renderBal() {
    const Tc = S.Tc; $('tClk').innerHTML = `${clock()}<small>${Tc.phase === 'deploy' ? '배치' : '해 지기까지 ' + Math.max(0, Math.ceil((Tc.tl - Tc.t) / 60)) + '분'}</small>`;
    $('tBal').innerHTML = [Tc.ps, Tc.es].map(s => {
      const st = TAC.sideState(Tc, s), m0 = Tc.units.filter(u => u.side === s).reduce((t, u) => t + u.men0, 0), own = s === Tc.ps;
      const men = own ? Math.round(st.men).toLocaleString() : '약 ' + (Math.round(st.men / 500) * 500).toLocaleString();
      return `<div class="tb"><span style="color:${own ? 'var(--ink)' : ''}">${esc(S.o.nm(s))}</span><span class="bar"><i style="width:${clamp(st.men / Math.max(1, m0) * 100, 0, 100)}%;background:${colOf(s)};filter:brightness(1.6)"></i></span><b>${men}</b><span class="bar m"><i style="width:${clamp(st.mor, 0, 100)}%;background:${st.mor > 55 ? 'var(--ok)' : st.mor > 30 ? 'var(--warn)' : 'var(--bad)'}"></i></span><b>${st.mor | 0}</b></div>`;
    }).join('');
  }
  function renderDeploy() {
    const Tc = S.Tc, d = $('tDeploy');
    if (Tc.phase === 'deploy') d.innerHTML = `<div class="td-t"><b>배치</b><span class="td-long"> — 노란 구역 안에서 부대를 옮기십시오. 오른쪽 끌기로 횡대를 그리고, 오른쪽 클릭으로 옮깁니다.${Tc.att === Tc.ps ? ' 아군이 공격하는 쪽입니다.' : Tc.att === Tc.es ? ' 적이 공격하는 쪽입니다.' : ''}</span><span class="td-short"> — 부대를 누르고 노란 구역을 눌러 옮깁니다</span></div><div class="td-b"><button class="btn" data-ta="skip" title="전역 지도의 자동 전투로 돌아갑니다">자동 전투로</button><button class="btn pri" data-ta="go">전투 개시 <kbd>Space</kbd></button></div>`;
    else d.innerHTML = `<div class="td-b"><button class="btn ${S.auto ? 'on' : ''}" data-ta="auto" title="아군 부대 지휘를 AI에 맡깁니다">${S.auto ? '직접 지휘로' : '아군 AI에 맡기기'}</button><button class="btn" data-ta="resolve" title="남은 싸움을 곧바로 끝까지 모의합니다">자동 결판</button><button class="btn warn" data-ta="wdall" title="모든 부대가 전장에서 물러납니다">전군 퇴각</button></div>`;
  }
  $('tDeploy').addEventListener('click', e => {
    if (!S) return; const b = e.target.closest('[data-ta]'); if (!b) return; const a = b.dataset.ta;
    if (a === 'go') startFight();
    else if (a === 'skip') { S.applied = null; S.B.tacSkip = S.G.t; close(); }
    else if (a === 'auto') toggleAuto();
    else if (a === 'resolve') { TAC.runAuto(S.Tc); }
    else if (a === 'wdall') orderWithdraw(true);
  });
  function stateTxt(u) { return u.st === 'gone' ? (u.goneRout ? '흩어짐' : '물러남') : u.st === 'rout' ? '패주' : u.wd ? '퇴각 중' : u.eng ? '백병' : (S.Tc.t - u.fireT < 3 ? '사격' : u.tx != null || u.tgt ? (u.run ? '달림' : '이동') : '대기'); }
  function renderCards(force) {
    const Tc = S.Tc, L = Tc.units.filter(u => u.side === Tc.ps);
    const key = L.map(u => `${u.id}:${Math.round(u.men / 20)}:${u.mor | 0}:${u.st}:${S.sel.has(u.id)}:${stateTxt(u)}:${u.ai}`).join('|');
    if (!force && key === S.cardKey) return; S.cardKey = key;
    $('tCards').innerHTML = L.map(u => `<button class="tc ${S.sel.has(u.id) ? 'sel' : ''} ${u.st !== 'ok' ? 'off' : ''} ${u.ai ? 'ai' : ''}" data-u="${u.id}" title="${esc(u.ldr)} · ${esc(u.nm)}">
      <span class="g" style="background:${colOf(u.side)}">${GLY[u.k] || '兵'}${u.gen ? '<i>' + esc(u.mon) + '</i>' : ''}</span><span class="n">${esc(u.ldr.split(' ')[0])}</span><span class="m">${Math.round(u.men).toLocaleString()}</span>
      <span class="bars"><i style="width:${clamp(u.men / u.men0 * 100, 0, 100)}%"></i><i class="mo" style="width:${clamp(u.mor, 0, 100)}%;background:${u.mor > 55 ? 'var(--ok)' : u.mor > 30 ? 'var(--warn)' : 'var(--bad)'}"></i></span><span class="s">${stateTxt(u)}</span></button>`).join('');
  }
  $('tCards').addEventListener('click', e => { if (!S) return; const b = e.target.closest('[data-u]'); if (!b) return; const u = TAC.byId(S.Tc, +b.dataset.u); if (!u || !mineU(u)) return; select(u, e.shiftKey || e.ctrlKey || e.metaKey || S.multi); });
  $('tCards').addEventListener('dblclick', e => { if (!S) return; const b = e.target.closest('[data-u]'); if (!b) return; const u = TAC.byId(S.Tc, +b.dataset.u); if (!u) return; const { w, top, bot } = viewRect(); S.V.ox = w / 2 - u.x * S.V.s; S.V.oy = (top + bot) / 2 - u.y * S.V.s; clampV(); });
  function renderInfo(force) {
    const L = selU(), key = L.map(u => `${u.id}:${Math.round(u.men / 20)}:${u.mor | 0}:${u.run}:${stateTxt(u)}`).join('|') + S.multi + S.Tc.phase;
    if (!force && key === S.infoKey) return; S.infoKey = key;
    const el = $('tInfo');
    let h = '';
    if (L.length === 1) {
      const u = L[0], T = S.Tc.T, cov = TAC.covAt(T, u.x, u.y);
      h = `<div class="ti-h"><span class="g" style="background:${colOf(u.side)}">${GLY[u.k] || '兵'}</span><div><b>${esc(u.ldr)}</b><small>${esc(u.anm)} · ${esc(u.nm)} (${CLSNM[u.cls]})${u.gen ? ' · 본진' : ''}</small></div></div>
        <div class="ti-k">${Math.round(u.men).toLocaleString()} / ${Math.round(u.men0).toLocaleString()}명 · 사기 ${u.mor | 0} · 피로 ${u.fat | 0}${u.rng ? ` · 사거리 ${u.rng}m` : ''} · ${TAC.COVNM[cov] || '들'} ${Math.round(TAC.hAt(T, u.x, u.y))}m</div>`;
    } else if (L.length > 1) {
      const men = L.reduce((t, u) => t + u.men, 0);
      h = `<div class="ti-h"><div><b>${L.length}개 부대</b><small>${Math.round(men).toLocaleString()}명 · ${[...new Set(L.map(u => u.nm))].join(' · ')}</small></div></div>`;
    } else h = `<div class="ti-k">${S.Tc.phase === 'deploy' ? '부대를 골라 노란 구역 안에 배치하십시오.' : '부대를 고르십시오. 카드나 깃발을 누르고, Shift+끌기로 여럿을 고릅니다.'}</div>`;
    const dis = L.length ? '' : 'disabled';
    h += `<div class="ti-b"><button class="btn ${S.multi ? 'on' : ''}" data-ti="multi" title="누를 때마다 더해서 고릅니다">여럿 고르기</button><button class="btn" data-ti="all">모두</button><button class="btn" data-ti="line" ${dis} title="F">횡대</button>${S.Tc.phase === 'fight' ? `<button class="btn ${L.length && L.every(u => u.run) ? 'on' : ''}" data-ti="run" ${dis} title="R">달리기</button><button class="btn" data-ti="stop" ${dis} title="H">멈춤</button><button class="btn warn" data-ti="wd" ${dis}>물러나기</button>` : ''}</div>`;
    el.innerHTML = h;
    stack();
  }
  // 좁은 화면: 배치·명령 띠를 정보 창 바로 위에 얹는다
  function stack() { const d = $('tDeploy'); if (innerWidth > 760) { d.style.bottom = ''; return; } const t = $('tInfo').getBoundingClientRect().top; d.style.bottom = Math.round(innerHeight - t + 6) + 'px'; }
  $('tInfo').addEventListener('click', e => {
    if (!S) return; const b = e.target.closest('[data-ti]'); if (!b || b.disabled) return; const a = b.dataset.ti;
    if (a === 'multi') S.multi = !S.multi; else if (a === 'all') S.sel = new Set(S.Tc.units.filter(mineU).map(u => u.id)); else if (a === 'line') formLine(); else if (a === 'run') orderRun(); else if (a === 'stop') orderStop(); else if (a === 'wd') orderWithdraw(false);
    dirty(); renderInfo(true);
  });

  /* ---------------- 끝 ---------------- */
  function showEnd() {
    S.endShown = true; S.paused = true;
    const Tc = S.Tc, w = Tc.over.w;
    S.applied = TAC.apply(Tc, {});
    const head = w === Tc.ps ? '승리' : w === Tc.es ? '패배' : '승부 없음';
    const rows = S.applied.armies.sort((a, b) => a.side - b.side || b.m0 - a.m0).map(r => {
      const own = r.side === Tc.ps, a = r.a;
      const st = a.dead ? '흩어짐' : a.st === 'rout' ? '패주' : a.bat === S.B.id ? '전장에 남음' : '물러남';
      return `<tr><td><span class="dot" style="background:${colOf(r.side)}"></span>${esc(a.ldr)}</td><td class="n">${own ? Math.round(r.m0).toLocaleString() : '약 ' + (Math.round(r.m0 / 500) * 500).toLocaleString()}</td><td class="n">${own ? '−' + Math.round(r.lost).toLocaleString() : '약 −' + (Math.round(r.lost / 100) * 100).toLocaleString()}</td><td>${st}</td></tr>`;
    }).join('');
    $('tEnd').innerHTML = `<div class="card"><div class="sub2">${esc(S.B.nm)} · ${clock()}까지 ${Math.round(Tc.t / 60)}분</div><h1>${head}</h1><p>${esc(Tc.over.why)}.${w ? '' : ' 전역 지도에서 싸움이 이어질 수 있습니다.'}</p>
      <table><tr><th>군세</th><th class="n">처음</th><th class="n">손실</th><th>지금</th></tr>${rows}</table><div class="row"><button class="btn pri" data-te="ok">전역 지도로</button></div></div>`;
    $('tEnd').hidden = false;
  }
  $('tEnd').addEventListener('click', e => { if (e.target.closest('[data-te]')) close(); });
  return { open, isOpen, close };
})();
