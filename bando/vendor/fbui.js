/* ===== fbui.js ===== */
'use strict';
/* ============================================================
   회전 화면: 「전선 사령부」 엔진으로 돌리는 전장 (FL)
   - 대동여지도 화풍으로 그린 전장 위에 양군의 땅과 전선, 부대 말을 놓는다
   - 부대 고르기·이동·공격·전선 배치, 군·진 단위 작전 지시 (방어선·공세·AI에 맡기기)
   ============================================================ */
const TACUI = (() => {
  if (typeof document === 'undefined') return { open() {}, isOpen: () => false };
  const $ = id => document.getElementById(id);
  const { hyp, clamp } = SIM;
  const UT = FL.UT, OPS = FL.OPS, ESIM = FL.SIM, M_ = FL.FL_M, TAC = FL.TAC, POST = FL.POST;
  const PERNM = { bold: '용맹', calm: '침착', cautious: '신중', rash: '저돌' };
  const trName = k => (typeof GEN !== 'undefined' && GEN.TR[k] ? GEN.TR[k].nm : k);
  const trDesc = k => (typeof GEN !== 'undefined' && GEN.TR[k] ? GEN.TR[k].d : '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MINCHO = "'Noto Serif KR', 'Nanum Myeongjo', 'Batang', serif";
  const SANS = "'IBM Plex Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
  const GLY = { gun: '銃', bow: '弓', spear: '槍', cav: '騎', can: '砲', rifle: '銃', old: '繩', sword: '刀', art: '砲', inf: '歩', sat: '士', kei: '輕' };
  const TYNM = { i: '백병', s: '사격', c: '기마', g: '포' };
  const SPEEDS = [1, 2, 4, 8];
  const KOKU = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b); };
  const fmtMen = n => Math.round(n).toLocaleString('ko-KR');
  const cv = $('tcv'), ctx = cv.getContext('2d');
  let S = null; window.__TB = () => S;
  const isOpen = () => !!S;

  /* ---------------- 색 ---------------- */
  function hexRgb(h) { const v = parseInt(String(h).slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; }
  const rgba = (h, a) => { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; };
  function shade(h, k) { const [r, g, b] = hexRgb(h); const f = v => clamp(Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)), 0, 255); return `rgb(${f(r)},${f(g)},${f(b)})`; }
  // 군세마다 조금씩 다른 빛깔 (같은 편 안에서 구별)
  function armyCol(side, k) { const base = S.o.col(side); const ks = [0, 0.22, -0.22, 0.38, -0.34, 0.12, -0.12]; return shade(base, ks[k % ks.length]); }

  /* ---------------- 열고 닫기 ---------------- */
  function open(CG, B, o) {
    GLY.sword = CG.sc && CG.sc.era === 'bak' ? '竹' : '刀'; // 1894년의 백병은 죽창대
    const Bt = FL.build(CG, B, { player: o.player, cmdOK: o.cmdOK, hist: !!o.hist }), hi = POST.histOf(CG, B, o.player);
    S = { CG, B, o, Bt, G: Bt.G, M: Bt.M, sel: new Set(), V: { s: 4, ox: 0, oy: 0, w: 0, h: 0, dpr: 1 }, paused: true, speed: 2, acc: 0, last: performance.now(),
      evI: 0, hover: null, ptr: null, mode: null, draft: null, box: null, multi: false, endShown: false, hudT: 0, listT: 0, ownKey: -1, fx: [], flash: new Map(), oobOpen: !matchMedia('(max-width: 760px)').matches, applied: null, hi, tab: 'post', open: {}, gens: o.gens };
    // 군세 순번 (빛깔)
    S.aIdx = new Map(); const per = { 1: 0, 2: 0 };
    for (const f of S.G.forms) if (f.kind === 'army' && f.aid != null && !S.aIdx.has(f.aid)) S.aIdx.set(f.aid, per[f.side]++);
    for (const u of S.G.units) if (!S.aIdx.has(u.aid)) S.aIdx.set(u.aid, per[u.side]++);
    S.base = bake(Bt);
    buildWorks();
    S.ownCv = document.createElement('canvas'); S.ownCv.width = S.M.gw; S.ownCv.height = S.M.gh; S.ownCtx = S.ownCv.getContext('2d'); S.ownIm = S.ownCtx.createImageData(S.M.gw, S.M.gh);
    $('tac').hidden = false; $('tEnd').hidden = true; $('tLog').innerHTML = ''; $('tTip').hidden = true;
    $('tNm').textContent = B.nm;
    const tnm = ['들판', '숲', '습지', '구릉', '산지', '마을', '모래땅', '험지'][Bt.T.terr] || '';
    const st = Bt.site; $('tSub').textContent = `${st ? st.kj + ' ' + st.nm : tnm}${st && st.k !== 'river' && Bt.T.rivers && Bt.T.rivers.length ? ' · 강과 여울' : ''}${Bt.T.trails && Bt.T.trails.length ? ' · 산길' : ''} · ${(S.M.W * M_ / 1000).toFixed(1)}×${(S.M.H * M_ / 1000).toFixed(1)}km`;
    if (st) $('tSub').title = st.d;
    renderSpeeds(); renderTopBtns(); renderDeploy(); renderOob(true); renderInfo(true); renderBal(); renderStrat();
    $('tac').classList.toggle('oob-open', S.oobOpen);
    resize(); fit();
    cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(loop);
  }
  function close() {
    if (!S) return; DG = null; $('tGhost').hidden = true; $('tPick').hidden = true;
    cancelAnimationFrame(S.raf); const s = S; if (s.base && s.base.c) s.base.c.remove(); S = null; $('tac').hidden = true; $('tTip').hidden = true;
    if (s.o.onClose) s.o.onClose(s.applied, s.Bt);
  }

  /* ---------------- 전장 그림 굽기 (대동여지도 화풍) ---------------- */
  function bake(Bt) {
    const T = Bt.T, M = Bt.M, P = Math.min(7, 2300 / T.W); // 엔진 1 = P 픽셀
    const w = Math.ceil(T.W * P), h = Math.ceil(T.H * P);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const rr = SIM.rng((T.gw * 7349 + T.gh * 31 + (Bt.B.id || 1)) >>> 0);
    const hF = (x, y) => FL.hF(T, x, y);
    const fi = (x, y) => clamp(Math.floor(y / T.fr), 0, T.gh - 1) * T.gw + clamp(Math.floor(x / T.fr), 0, T.gw - 1);
    // 1) 종이 + 높이 빛깔 + 음영
    const im = g.createImageData(w, h), d = im.data;
    let hmax = 1; for (let i = 0; i < T.h.length; i++) hmax = Math.max(hmax, T.h[i]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const mx = (x + 0.5) / P, my = (y + 0.5) / P, hh = hF(mx, my);
      const e = 1.2, dhx = hF(mx + e, my) - hF(mx - e, my), dhy = hF(mx, my + e) - hF(mx, my - e);
      const sh = clamp(1 + (-dhx * 0.8 - dhy * 1.0) / 26, 0.76, 1.12);
      const k = clamp(hh / Math.max(60, hmax), 0, 1);
      let r = 236 - k * 26, gg = 226 - k * 30, b = 196 - k * 44;
      const n = (rr() - 0.5) * 7; r += n; gg += n; b += n * 0.8;
      const j = (y * w + x) * 4; d[j] = r * sh; d[j + 1] = gg * sh; d[j + 2] = b * sh; d[j + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    g.save(); g.scale(P, P);
    // 2) 논: 낮고 평평한 들에 논두렁
    // 논은 낮은 들의 군데군데에만 (거친 잡음으로 고른다)
    const NX = 9, NY = 7, nz = Array.from({ length: (NX + 1) * (NY + 1) }, () => rr());
    const paddy = (x, y) => { const fx = clamp(x / T.W * NX, 0, NX - 0.001), fy = clamp(y / T.H * NY, 0, NY - 0.001), ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, g = (i, j) => nz[j * (NX + 1) + i];
      return (g(ix, iy) * (1 - tx) + g(ix + 1, iy) * tx) * (1 - ty) + (g(ix, iy + 1) * (1 - tx) + g(ix + 1, iy + 1) * tx) * ty; };
    const isFlat = (x, y) => { const i = fi(x, y); if (T.cov[i] || T.wat[i] || T.road[i]) return false; return Math.abs(hF(x + 2, y) - hF(x - 2, y)) + Math.abs(hF(x, y + 2) - hF(x, y - 2)) < 1.6; };
    g.lineWidth = 0.14; g.strokeStyle = 'rgba(150,132,88,.30)';
    for (let y = 2; y < T.H - 2; y += 4.2) for (let x = 2; x < T.W - 2; x += 5.5) {
      const px = x + (rr() - 0.5) * 1.5, py = y + (rr() - 0.5) * 1.2; if (paddy(px, py) < 0.58 || !isFlat(px, py) || hF(px, py) > hmax * 0.4) continue;
      const pw = 4.6 + rr() * 1.6, ph = 3.4 + rr() * 1.2;
      g.fillStyle = rr() < 0.5 ? 'rgba(186,192,130,.16)' : 'rgba(210,198,140,.12)'; g.fillRect(px, py, pw, ph); g.strokeRect(px, py, pw, ph);
      if (rr() < 0.5) { g.beginPath(); g.moveTo(px + pw / 2, py); g.lineTo(px + pw / 2, py + ph); g.stroke(); }
    }
    // 3) 등고선 (5m 가는 선, 25m 굵은 선)
    { const big = hmax > 220; contours(g, T, big ? 20 : 5, 'rgba(128,92,52,.30)', 0.16); contours(g, T, big ? 100 : 25, 'rgba(116,78,40,.55)', 0.3); }
    // 4) 습지
    for (let y = 0; y < T.gh; y += 2) for (let x = 0; x < T.gw; x += 2) {
      const i = y * T.gw + x; if (T.cov[i] !== 3) continue; const px = x * T.fr, py = y * T.fr;
      g.fillStyle = 'rgba(120,150,150,.13)'; g.fillRect(px, py, T.fr * 2, T.fr * 2);
      if (rr() < 0.35) { g.strokeStyle = 'rgba(64,98,104,.6)'; g.lineWidth = 0.14; g.beginPath(); const tx = px + rr(), ty = py + rr(); for (const dx of [-0.35, 0, 0.35]) { g.moveTo(tx + dx * 0.6, ty + 0.5); g.lineTo(tx + dx, ty - 0.4); } g.moveTo(tx - 0.8, ty + 0.5); g.lineTo(tx + 0.8, ty + 0.5); g.stroke(); }
    }
    // 5) 바다·호수 (물결무늬)
    for (let y = 0; y < T.gh; y++) for (let x = 0; x < T.gw; x++) { const i = y * T.gw + x; if (T.wat[i] === 2) { g.fillStyle = 'rgba(132,168,170,.9)'; g.fillRect(x * T.fr - 0.02, y * T.fr - 0.02, T.fr + 0.04, T.fr + 0.04); } }
    g.strokeStyle = 'rgba(62,98,108,.55)'; g.lineWidth = 0.16;
    for (let y = 1; y < T.H; y += 2.6) for (let x = (y * 1.7) % 3; x < T.W; x += 3.2) { if (T.wat[fi(x, y)] !== 2) continue; g.beginPath(); g.arc(x, y + 1, 1.1, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    // 6) 강: 물빛 띠, 둑, 흐름, 여울
    const RIV = T.rivers || (T.river ? [{ pts: T.river, half: 26 / M_ }] : []);
    if (RIV.length) {
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      for (const R of RIV) {
        const half = R.half, band = () => { g.beginPath(); R.pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); };
        band(); g.strokeStyle = 'rgba(214,226,214,.6)'; g.lineWidth = half * 2 + 1.2; g.stroke();
        band(); g.strokeStyle = 'rgba(46,80,92,.75)'; g.lineWidth = half * 2 + 0.44; g.stroke(); // 둑
        band(); g.strokeStyle = 'rgba(118,160,166,.97)'; g.lineWidth = half * 2; g.stroke();
        g.setLineDash([2.2, 3.4]); band(); g.strokeStyle = 'rgba(232,240,232,.55)'; g.lineWidth = 0.16; g.stroke(); g.setLineDash([]);
      }
      for (const [fx, fy] of T.fords || []) {
        const half = Math.max(...RIV.map(r => r.half)); g.fillStyle = 'rgba(226,214,176,.85)'; for (let k = 0; k < 18; k++) { g.beginPath(); g.arc(fx + (rr() - 0.5) * half * 2.4, fy + (rr() - 0.5) * half * 2.4, 0.18 + rr() * 0.16, 0, 7); g.fill(); }
        g.strokeStyle = 'rgba(70,52,30,.7)'; g.lineWidth = 0.2; g.beginPath(); g.arc(fx, fy, half * 1.35, 0, 7); g.stroke();
      }
      g.restore();
    }
    // 6b) 고개·협곡의 산벽: 갈 수 없는 칸에 우모 (짧은 빗금)
    { const Mb = Bt.M; g.save(); g.strokeStyle = 'rgba(96,66,38,.42)'; g.lineWidth = 0.18;
      for (let j = 0; j < Mb.N; j++) { if (Mb.pass[j] || Mb.sea[j]) continue; const x = Mb.cx(j), y = Mb.cy(j); g.fillStyle = 'rgba(120,92,60,.16)'; g.fillRect(x - Mb.cs / 2, y - Mb.cs / 2, Mb.cs, Mb.cs);
        const dx = hF(x + 1, y) - hF(x - 1, y), dy = hF(x, y + 1) - hF(x, y - 1), L = Math.hypot(dx, dy) || 1, ux = -dx / L, uy = -dy / L; // 내리막 쪽으로 빗금
        for (let k = 0; k < 2; k++) { const ox = x + (rr() - 0.5) * Mb.cs, oy = y + (rr() - 0.5) * Mb.cs; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + ux * 0.9, oy + uy * 0.9); g.stroke(); } }
      g.restore(); }
    // 7) 숲: 엷은 칠 위에 둥근 소나무
    for (let y = 0; y < T.gh; y += 2) for (let x = 0; x < T.gw; x += 2) { const i = y * T.gw + x; if (T.cov[i] === 1) { g.fillStyle = 'rgba(122,140,92,.30)'; g.fillRect(x * T.fr - 0.1, y * T.fr - 0.1, T.fr * 2 + 0.2, T.fr * 2 + 0.2); } }
    const trees = [];
    for (let y = 0.8; y < T.H; y += 1.25) for (let x = (y * 0.7) % 1.3; x < T.W; x += 1.35) { const px = x + (rr() - 0.5) * 0.9, py = y + (rr() - 0.5) * 0.8; if (T.cov[fi(px, py)] === 1 && rr() < 0.78) trees.push([px, py, 0.42 + rr() * 0.3]); }
    trees.sort((a, b) => a[1] - b[1]);
    for (const [x, y, r] of trees) {
      g.fillStyle = 'rgba(64,52,36,.55)'; g.fillRect(x - 0.05, y, 0.1, r * 0.9);
      g.fillStyle = 'rgba(78,104,62,.92)'; g.beginPath(); g.ellipse(x, y, r, r * 0.72, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(126,150,96,.75)'; g.beginPath(); g.ellipse(x - r * 0.25, y - r * 0.22, r * 0.5, r * 0.34, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(40,50,30,.75)'; g.lineWidth = 0.08; g.beginPath(); g.ellipse(x, y, r, r * 0.72, 0, 0, 7); g.stroke();
    }
    // 8) 대로: 붉은 측량선 (대동여지도 화풍)
    for (const RP of (T.roads || (T.roadPts ? [T.roadPts] : []))) {
      if (!RP || RP.length < 2) continue;
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      const rp = () => { g.beginPath(); RP.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); };
      rp(); g.strokeStyle = 'rgba(246,238,214,.75)'; g.lineWidth = 1.1; g.stroke();
      rp(); g.strokeStyle = 'rgba(178,52,38,.92)'; g.lineWidth = 0.38; g.stroke();
      // 이정 표시
      let acc = 0; for (let k = 1; k < RP.length; k++) { const [x0, y0] = RP[k - 1], [x1, y1] = RP[k]; acc += hyp(x1 - x0, y1 - y0); if (acc > 16) { acc = 0; g.fillStyle = 'rgba(178,52,38,.9)'; g.beginPath(); g.arc(x1, y1, 0.42, 0, 7); g.fill(); } }
      g.restore();
    }
    // 8b) 산길: 갈색 점선
    for (const tr of T.trails || []) { g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(240,226,190,.7)'; g.lineWidth = 1.2; g.beginPath(); tr.pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.setLineDash([1.1, 0.9]); g.strokeStyle = 'rgba(110,62,24,.95)'; g.lineWidth = 0.45; g.beginPath(); tr.pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore(); }
    // 9) 마을: 흙빛 마당과 초가지붕
    for (const [vx, vy, vr] of T.vil || []) {
      g.fillStyle = 'rgba(206,178,128,.35)'; g.beginPath(); g.ellipse(vx, vy, vr * 1.35, vr, 0, 0, 7); g.fill();
      const n = Math.round(vr * vr * 0.9);
      const houses = []; for (let k = 0; k < n; k++) { const a = rr() * 6.283, rd = Math.sqrt(rr()) * vr; const x = vx + Math.cos(a) * rd * 1.3, y = vy + Math.sin(a) * rd; if (T.cov[fi(x, y)] === 2) houses.push([x, y]); }
      houses.sort((a, b) => a[1] - b[1]);
      for (const [x, y] of houses) {
        const hw = 1.1 + rr() * 0.5, hh = 0.7 + rr() * 0.25, rot = (rr() - 0.5) * 0.5;
        g.save(); g.translate(x, y); g.rotate(rot);
        g.fillStyle = 'rgba(232,218,182,.95)'; g.fillRect(-hw / 2, -hh * 0.1, hw, hh * 0.6);
        g.fillStyle = 'rgba(122,92,58,.95)'; g.beginPath(); g.moveTo(-hw / 2 - 0.15, 0); g.lineTo(-hw * 0.3, -hh * 0.6); g.lineTo(hw * 0.3, -hh * 0.6); g.lineTo(hw / 2 + 0.15, 0); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(52,38,24,.9)'; g.lineWidth = 0.08; g.stroke(); g.strokeRect(-hw / 2, -hh * 0.1, hw, hh * 0.6);
        g.restore();
      }
      // 신사 도리이
      const tx = vx + vr * 0.9, ty = vy - vr * 0.6; g.strokeStyle = 'rgba(190,56,40,.95)'; g.lineWidth = 0.2; g.beginPath(); g.moveTo(tx - 0.7, ty - 0.9); g.lineTo(tx + 0.7, ty - 0.9); g.moveTo(tx - 0.55, ty - 0.6); g.lineTo(tx + 0.55, ty - 0.6); g.moveTo(tx - 0.45, ty - 0.9); g.lineTo(tx - 0.45, ty + 0.4); g.moveTo(tx + 0.45, ty - 0.9); g.lineTo(tx + 0.45, ty + 0.4); g.stroke();
    }
    // 10) 실제 전장: 산·강·마을 이름 (대동여지도 화풍의 한자)
    if (T.real) {
      const put = (t, x, y, s, col, rot) => { g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.font = `600 ${s}px ${MINCHO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(246,238,214,.85)'; g.lineWidth = s * 0.28; g.strokeText(t, 0, 0); g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); };
      for (const [x, y, nm, kj] of T.hills) { g.fillStyle = 'rgba(70,46,24,.95)'; g.beginPath(); g.moveTo(x, y - 1.3); g.lineTo(x + 1.2, y + 0.8); g.lineTo(x - 1.2, y + 0.8); g.closePath(); g.fill(); put(kj, x, y - 3.6, 3, 'rgba(70,46,24,.95)'); }
      const done = new Set();
      for (const R of RIV) { if (!R.nm || done.has(R.nm)) continue; const q = R.pts.filter(([x, y]) => x > 12 && x < T.W - 12 && y > 8 && y < T.H - 8); if (q.length < 3) continue; done.add(R.nm); const i = Math.floor(q.length * 0.4), a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)]; let an = Math.atan2(b[1] - a[1], b[0] - a[0]); if (an > Math.PI / 2) an -= Math.PI; if (an < -Math.PI / 2) an += Math.PI; put(R.nm, q[i][0] - Math.sin(an) * (R.half + 2) * -1, q[i][1] - Math.cos(an) * (R.half + 2), 2.6, 'rgba(40,82,98,.95)', an); }
    }
    g.restore();
    // 11) 테두리: 이중선
    g.strokeStyle = 'rgba(70,48,26,.85)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); g.lineWidth = 0.8; g.strokeRect(7, 7, w - 14, h - 14);
    return { c, P };
  }
  // 등고선: 그림 격자에서 행진 사각형
  function contours(g, T, step, col, lw) {
    const gw = T.gw, gh = T.gh, h = T.h, fr = T.fr; let mx = 0; for (let i = 0; i < h.length; i++) mx = Math.max(mx, h[i]);
    g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
    for (let lv = step; lv < mx; lv += step) {
      for (let y = 0; y < gh - 1; y += 1) for (let x = 0; x < gw - 1; x += 1) {
        const i = y * gw + x; if (T.wat[i] === 2) continue;
        const a = h[i], b = h[i + 1], c = h[i + gw + 1], d = h[i + gw];
        const code = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (d > lv ? 1 : 0);
        if (code === 0 || code === 15) continue;
        const L = (v0, v1) => (lv - v0) / (v1 - v0 || 1e-6);
        const Tp = [x + L(a, b), y], Rp = [x + 1, y + L(b, c)], Bp = [x + L(d, c), y + 1], Lp = [x, y + L(a, d)];
        const seg = (p, q) => { g.moveTo((p[0] + 0.5) * fr, (p[1] + 0.5) * fr); g.lineTo((q[0] + 0.5) * fr, (q[1] + 0.5) * fr); };
        switch (code) {
          case 1: case 14: seg(Lp, Bp); break; case 2: case 13: seg(Bp, Rp); break; case 3: case 12: seg(Lp, Rp); break; case 4: case 11: seg(Tp, Rp); break;
          case 5: seg(Lp, Tp); seg(Bp, Rp); break; case 6: case 9: seg(Tp, Bp); break; case 7: case 8: seg(Lp, Tp); break; case 10: seg(Tp, Rp); seg(Lp, Bp); break;
        }
      }
    }
    g.stroke();
  }

  /* ---------------- 보기 ---------------- */
  const toS = (x, y) => [x * S.V.s + S.V.ox, y * S.V.s + S.V.oy];
  const toW = (x, y) => [(x - S.V.ox) / S.V.s, (y - S.V.oy) / S.V.s];
  function resize() {
    if (!S) return; const V = S.V; V.dpr = Math.min(2, window.devicePixelRatio || 1);
    V.w = window.innerWidth; V.h = window.innerHeight; cv.width = V.w * V.dpr; cv.height = V.h * V.dpr;
    stack();
  }
  // 화면에서 패널이 가리지 않는 곳
  function viewRect() {
    const V = S.V, top = $('tTop').getBoundingClientRect().bottom;
    let l = 0, r = V.w, b = V.h;
    const ob = $('tOob'); if (S.oobOpen && ob.offsetParent && V.w > 760) l = ob.getBoundingClientRect().right;
    const inf = $('tInfo'); if (inf.offsetParent && V.w <= 760) b = Math.min(b, inf.getBoundingClientRect().top);
    return { l, t: top, r, b };
  }
  function fit() {
    const R = viewRect(), M = S.M, pad = 16;
    const s = Math.min((R.r - R.l - pad * 2) / M.W, (R.b - R.t - pad * 2) / M.H);
    S.V.s = s; S.V.min = s * 0.7; S.V.max = Math.max(s * 7, 26);
    S.V.ox = (R.l + R.r) / 2 - M.W * s / 2; S.V.oy = (R.t + R.b) / 2 - M.H * s / 2;
    // 세로로 긴 좁은 화면: 빈 위아래를 남기지 말고 아군 쪽으로 당겨 보이기
    const sh = (R.b - R.t - pad * 2) / M.H;
    if (S.V.w <= 760 && sh > s * 1.15) {
      const s2 = Math.min(sh, s * 2.4); S.V.s = s2; S.V.min = s * 0.7;
      const own = S.G.units.filter(u => !u.dead && u.side === S.Bt.ps);
      const cx = own.length ? own.reduce((a, u) => a + u.x, 0) / own.length : M.W / 2;
      const cy = own.length ? own.reduce((a, u) => a + u.y, 0) / own.length : M.H / 2;
      centerOn(clamp(cx, (R.r - R.l) / 2 / s2, M.W - (R.r - R.l) / 2 / s2), M.H / 2 * 0.5 + cy * 0.5); clampView();
    }
  }
  function zoomAt(sx, sy, f) { const V = S.V; const [wx, wy] = toW(sx, sy); V.s = clamp(V.s * f, V.min, V.max); V.ox = sx - wx * V.s; V.oy = sy - wy * V.s; clampView(); }
  function clampView() { const V = S.V, M = S.M; const mw = M.W * V.s, mh = M.H * V.s; V.ox = clamp(V.ox, Math.min(60, V.w - mw - 60) - 200, Math.max(V.w - 60, 60 - mw + V.w) ); V.oy = clamp(V.oy, Math.min(60, V.h - mh - 60) - 200, Math.max(V.h - 60, 60 - mh + V.h)); }
  function centerOn(x, y) { const R = viewRect(); S.V.ox = (R.l + R.r) / 2 - x * S.V.s; S.V.oy = (R.t + R.b) / 2 - y * S.V.s; }
  function stack() { // 좁은 화면: 배치 띠를 정보 패널 위로
    if (!S) return; const dp = $('tDeploy'), inf = $('tInfo');
    if (window.innerWidth <= 760 && dp.childElementCount && inf.offsetParent) dp.style.bottom = (window.innerHeight - inf.getBoundingClientRect().top + 8) + 'px'; else dp.style.bottom = '';
  }

  /* ---------------- 시계 ---------------- */
  function clock() {
    const m = S.Bt.hour0 * 60 + S.G.t, hh = Math.floor(m / 60) % 24, mm = m % 60;
    const kk = KOKU[Math.floor(((hh + 1) % 24) / 2)];
    const night = hh >= 18 || hh < 6, mod = m % 1440, to = night ? ((6 * 60 - mod) % 1440 + 1440) % 1440 : 18 * 60 - mod;
    return { koku: kk, hm: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, night, to };
  }

  /* ---------------- 그리기 ---------------- */
  // 진지 칸: 흙빛으로 칠하고, 바깥 테두리에 목책(토루면 두 겹, 진성이면 해자까지)
  function buildWorks() {
    const G = S.G, M = S.M; S.works = null; if (!G.fortS) return;
    const segs = []; let any = false;
    for (let y = 0; y < M.gh; y++) for (let x = 0; x < M.gw; x++) {
      const i = y * M.gw + x, s = G.fortS[i]; if (!s) continue; any = true;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of nb) {
        const xx = x + dx, yy = y + dy, j = yy * M.gw + xx;
        if (xx >= 0 && yy >= 0 && xx < M.gw && yy < M.gh && G.fortS[j] === s) continue;
        const cs = M.cs, x0 = x * cs, y0 = y * cs;
        const seg = dx === 1 ? [x0 + cs, y0, x0 + cs, y0 + cs] : dx === -1 ? [x0, y0, x0, y0 + cs] : dy === 1 ? [x0, y0 + cs, x0 + cs, y0 + cs] : [x0, y0, x0 + cs, y0];
        segs.push({ p: seg, n: [dx, dy], s, k: G.fortK[i] });
      }
    }
    if (!any) return;
    const cv = document.createElement('canvas'); cv.width = M.gw; cv.height = M.gh; const cx = cv.getContext('2d'), im = cx.createImageData(M.gw, M.gh);
    for (let i = 0; i < M.N; i++) if (G.fortS[i]) { const k = i * 4; im.data[k] = 132; im.data[k + 1] = 96; im.data[k + 2] = 54; im.data[k + 3] = Math.round(60 + 70 * G.fortK[i]); }
    cx.putImageData(im, 0, 0);
    S.works = { cv, segs };
  }
  function drawWorks(c) {
    const W = S.works; if (!W) return; const V = S.V, M = S.M;
    c.save(); c.imageSmoothingEnabled = false; c.drawImage(W.cv, V.ox, V.oy, M.gw * M.cs * V.s, M.gh * M.cs * V.s); c.imageSmoothingEnabled = true;
    c.lineCap = 'butt';
    for (const sg of W.segs) {
      const [x1, y1] = toS(sg.p[0], sg.p[1]), [x2, y2] = toS(sg.p[2], sg.p[3]), nx = sg.n[0], ny = sg.n[1];
      if (sg.k >= 0.9) { c.strokeStyle = 'rgba(70,110,140,.75)'; c.lineWidth = Math.max(2, V.s * 0.5); c.beginPath(); c.moveTo(x1 + nx * V.s * 0.9, y1 + ny * V.s * 0.9); c.lineTo(x2 + nx * V.s * 0.9, y2 + ny * V.s * 0.9); c.stroke(); } // 해자
      if (sg.k >= 0.6) { c.strokeStyle = 'rgba(96,66,34,.85)'; c.lineWidth = Math.max(2.2, V.s * 0.55); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); } // 토루
      // 목책: 테두리를 따라 박은 말뚝
      c.strokeStyle = '#3c2a16'; c.lineWidth = Math.max(1, V.s * 0.18);
      const L = hyp(x2 - x1, y2 - y1), n = Math.max(1, Math.round(L / 5));
      c.beginPath(); for (let k = 0; k <= n; k++) { const t = k / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t; c.moveTo(x, y); c.lineTo(x + nx * V.s * 0.55 + ny * 0.8, y + ny * V.s * 0.55 - nx * 0.8); } c.stroke();
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    }
    c.restore();
  }

  function rebuildOwn() {
    const G = S.G, M = S.M, d = S.ownIm.data; const c1 = hexRgb(S.o.col(1)), c2 = hexRgb(S.o.col(2));
    for (let i = 0; i < M.N; i++) { const o = G.own[i], k = i * 4; if (!o || !M.land[i]) { d[k + 3] = 0; continue; } const c = o === 1 ? c1 : c2; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 38; }
    S.ownCtx.putImageData(S.ownIm, 0, 0);
    S.front = frontSegs(G, M); S.ownKey = G.dirtyOwn;
  }
  function frontSegs(G, M) {
    const gw = M.gw, gh = M.gh, N = M.N, f = new Float32Array(N).fill(-1);
    for (let i = 0; i < N; i++) { const o = G.own[i]; if (o === 1) f[i] = 1; else if (o === 2) f[i] = 0; }
    const g2 = new Float32Array(N).fill(-1);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; if (f[i] < 0) continue; let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; const v = f[yy * gw + xx]; if (v >= 0) { s += v; n++; } } g2[i] = s / n; }
    const seg = [], cs = M.cs, P = (x, y) => [(x + 0.5) * cs, (y + 0.5) * cs];
    for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++) {
      const a = g2[y * gw + x], b = g2[y * gw + x + 1], c = g2[(y + 1) * gw + x + 1], d = g2[(y + 1) * gw + x];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      const code = (a > 0.5 ? 8 : 0) | (b > 0.5 ? 4 : 0) | (c > 0.5 ? 2 : 0) | (d > 0.5 ? 1 : 0); if (code === 0 || code === 15) continue;
      const lp = (v0, v1) => (0.5 - v0) / (v1 - v0);
      const T = [x + lp(a, b), y], R = [x + 1, y + lp(b, c)], Bq = [x + lp(d, c), y + 1], L = [x, y + lp(a, d)];
      const add = (p, q) => { const [x1, y1] = P(p[0], p[1]), [x2, y2] = P(q[0], q[1]); seg.push(x1, y1, x2, y2); };
      switch (code) { case 1: case 14: add(L, Bq); break; case 2: case 13: add(Bq, R); break; case 3: case 12: add(L, R); break; case 4: case 11: add(T, R); break; case 5: add(L, T); add(Bq, R); break; case 6: case 9: add(T, Bq); break; case 7: case 8: add(L, T); break; case 10: add(T, R); add(L, Bq); break; }
    }
    return seg;
  }
  const lerpU = u => { const f = S.paused ? 1 : clamp(S.acc, 0, 1); return u.px == null ? [u.x, u.y] : [u.px + (u.x - u.px) * f, u.py + (u.y - u.py) * f]; };
  function counterW() { return clamp(S.V.s * 6.2, S.V.w <= 760 ? 19 : 25, 48); }
  function unitCol(u) { return armyCol(u.side, S.aIdx.get(u.aid) || 0); }
  function draw(now) {
    const V = S.V, c = ctx, G = S.G, M = S.M;
    c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    c.clearRect(0, 0, V.w, V.h);
    // 전장 그림은 아래 깔린 캔버스를 CSS 로 밀고 늘린다 (프레임마다 다시 칠하지 않는다)
    { const b = S.base.c, k = M.W * V.s / b.width, tf = `translate(${V.ox}px,${V.oy}px) scale(${k})`; if (b.parentNode !== cv.parentNode) { b.className = 'tbase'; b.style.width = b.width + 'px'; b.style.height = b.height + 'px'; cv.parentNode.insertBefore(b, cv); } if (S.baseTf !== tf) { S.baseTf = tf; b.style.transform = tf; b.style.boxShadow = `0 ${6 / k}px ${26 / k}px rgba(0,0,0,.55)`; } }
    if (TAC.isNight(S.Bt)) { c.fillStyle = 'rgba(12,18,44,.38)'; c.fillRect(V.ox, V.oy, M.W * V.s, M.H * V.s); }
    // 배치 구역
    if (S.Bt.phase === 'deploy') {
      if (S.Bt.hist) { const m = putCv(); c.save(); c.imageSmoothingEnabled = true; c.drawImage(m, V.ox, V.oy, M.gw * M.cs * V.s, M.gh * M.cs * V.s); c.restore(); }
      else { const [y0, y1] = S.Bt.zone[S.Bt.ps]; const [ax, ay] = toS(0, y0), [, by] = toS(0, y1);
      c.fillStyle = 'rgba(232,186,72,.13)'; c.fillRect(ax, ay, M.W * V.s, by - ay);
      c.setLineDash([8, 6]); c.strokeStyle = 'rgba(190,140,40,.9)'; c.lineWidth = 1.6; c.strokeRect(ax + 1, ay, M.W * V.s - 2, by - ay); c.setLineDash([]);
      c.font = `700 13px ${SANS}`; c.fillStyle = 'rgba(120,80,20,.9)'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('배치 구역', ax + 10, ay + 8); }
    }
    // 양군의 땅과 전선
    if (S.ownKey !== G.dirtyOwn) rebuildOwn();
    c.save(); c.imageSmoothingEnabled = true; c.drawImage(S.ownCv, V.ox, V.oy, M.gw * M.cs * V.s, M.gh * M.cs * V.s); c.restore();
    const f = S.front;
    if (f && f.length) {
      c.lineCap = 'round'; c.beginPath(); for (let k = 0; k < f.length; k += 4) { c.moveTo(f[k] * V.s + V.ox, f[k + 1] * V.s + V.oy); c.lineTo(f[k + 2] * V.s + V.ox, f[k + 3] * V.s + V.oy); }
      c.strokeStyle = 'rgba(250,244,230,.85)'; c.lineWidth = clamp(V.s * 0.9, 3.5, 7); c.stroke();
      c.strokeStyle = '#b5281e'; c.lineWidth = clamp(V.s * 0.45, 1.8, 3.4); c.stroke();
    }
    drawWorks(c);
    drawWx(c, now, 1);
    drawObjectives(c, now);
    if (S.Bt.phase === 'deploy') drawSlots(c);
    drawDirectives(c);
    // 편제 테두리 (고른 부대의 진·군)
    const sf = selForm(); if (sf) drawHull(c, sf);
    // 명령 화살표 (고른 부대)
    for (const u of selUnits()) drawOrder(c, u);
    drawFx(c, now);
    drawHQ(c, now);
    // 부대 말: 아래쪽부터 (숨은 적은 보이지 않는다)
    const us = G.units.filter(u => !u.dead && seen(u)).sort((a, b) => a.y - b.y);
    for (const u of us) drawCounter(c, u, now);
    drawWx(c, now, 0);
    drawRiders(c, now);
    // 그리는 중인 선
    if (S.draft && S.draft.pts.length > 1) {
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); S.draft.pts.forEach((p, i) => { const [x, y] = toS(p[0], p[1]); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.strokeStyle = 'rgba(20,16,10,.5)'; c.lineWidth = 6; c.stroke(); c.strokeStyle = S.draft.kind === 'dline' ? '#e8c060' : '#f3e3b0'; c.lineWidth = 3; c.setLineDash([10, 6]); c.stroke(); c.setLineDash([]); c.restore();
    }
    if (S.box) { const b = S.box; c.fillStyle = 'rgba(211,163,74,.12)'; c.strokeStyle = '#d3a34a'; c.lineWidth = 1.2; c.fillRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)); c.strokeRect(Math.min(b.x0, b.x1) + 0.5, Math.min(b.y0, b.y1) + 0.5, Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)); }
    drawCompass(c); drawScale(c);
  }
  /* ---------------- 날씨 ---------------- */
  // 안개나 눈보라에 가린 적은 그리지 않는다. 가까이 있거나, 싸우거나, 막 쏘았으면 보인다
  function seen(u) {
    if (u.side === S.Bt.ps) return true; if (u.hid) return false; const R = S.Bt.see || 999; if (R >= 60) return true;
    if (u.combat || (u.fireT != null && S.G.t - u.fireT <= 2)) return true;
    for (const v of S.G.units) if (!v.dead && v.side === S.Bt.ps && hyp(v.x - u.x, v.y - u.y) < R + 4) return true; return false;
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function drawWx(c, now, under) {
    const w = S.Bt.wx; if (!w) return; const V = S.V, M = S.M, t = still ? 0 : now / 1000, wd = S.Bt.wdir || 0, wx = Math.cos(wd) * w.wind;
    c.save(); c.beginPath(); c.rect(V.ox, V.oy, M.W * V.s, M.H * V.s); c.clip();
    if (under && (w.rain || w.snow)) { c.fillStyle = w.snow ? `rgba(236,240,244,${w.heavy ? 0.3 : 0.18})` : `rgba(52,66,84,${w.heavy ? 0.3 : 0.17})`; c.fillRect(0, 0, V.w, V.h); }
    if (under && w.fog > 0.12) {
      // 안개: 종이 위에 흰 막, 아군 둘레만 걷힌다
      if (!S.fogCv) S.fogCv = document.createElement('canvas'); const f = S.fogCv, q = 0.25; f.width = Math.ceil(V.w * q); f.height = Math.ceil(V.h * q); const g = f.getContext('2d');
      g.fillStyle = `rgba(226,226,218,${clamp(w.fog * 0.92, 0, 0.86)})`; g.fillRect(0, 0, f.width, f.height); g.globalCompositeOperation = 'destination-out';
      const r = clamp((S.Bt.see || 60) * V.s * q * 1.25, 8, 400); for (const u of S.G.units) if (!u.dead && u.side === S.Bt.ps) { const [x, y] = toS(...lerpU(u)); const gr = g.createRadialGradient(x * q, y * q, r * 0.25, x * q, y * q, r); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x * q - r, y * q - r, r * 2, r * 2); }
      c.imageSmoothingEnabled = true; c.drawImage(f, 0, 0, V.w, V.h);
    }
    if (!under && w.rain) { const n = Math.round(V.w * V.h / (w.heavy ? 4200 : 9500)), L = w.heavy ? 20 : 13; c.strokeStyle = 'rgba(226,236,244,.5)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < n; i++) { const a = (i * 0.61803) % 1, b = (i * 0.75488) % 1, y = ((b + t * (1.5 + a * 0.6)) % 1) * (V.h + 40) - 20, x = ((a + wx * 0.25 * y / V.h + 1) % 1) * V.w; c.moveTo(x, y); c.lineTo(x + wx * L * 0.8, y + L); } c.stroke(); }
    if (!under && w.snow) { const n = Math.round(V.w * V.h / (w.heavy ? 3200 : 6500)); c.fillStyle = 'rgba(255,255,255,.88)'; for (let i = 0; i < n; i++) { const a = (i * 0.61803) % 1, b = (i * 0.75488) % 1, y = ((b + t * (0.07 + a * 0.06)) % 1) * V.h, x = ((a + Math.sin(t * 0.7 + i) * 0.006 + wx * t * 0.05) % 1 + 1) % 1 * V.w; c.beginPath(); c.arc(x, y, 1 + (i % 3) * 0.6, 0, 7); c.fill(); } }
    c.restore();
  }
  /* ---------------- 자리 ---------------- */
  function putCv() {
    if (S.putC) return S.putC; const M = S.M, m = POST.mask(S.Bt), cv = document.createElement('canvas'); cv.width = M.gw; cv.height = M.gh; const x = cv.getContext('2d'), im = x.createImageData(M.gw, M.gh);
    for (let i = 0; i < M.N; i++) if (m[i]) { const k = i * 4, e = !m[i - 1] || !m[i + 1] || !m[i - M.gw] || !m[i + M.gw]; im.data[k] = e ? 170 : 232; im.data[k + 1] = e ? 118 : 186; im.data[k + 2] = e ? 30 : 72; im.data[k + 3] = e ? 170 : 42; }
    x.putImageData(im, 0, 0); return (S.putC = cv);
  }
  const RK = { hq: '本', van: '先', mid: '中', left: '左', right: '右', res: '後', watch: '備' };
  function drawSlots(c) {
    const Bt = S.Bt, one = (sl, s) => {
      const [x, y] = toS(sl.x, sl.y), own = s === Bt.ps, col = S.o.col(s), hot = S.slotHot === sl.i && own;
      c.save(); c.globalAlpha = own ? 1 : 0.8; c.setLineDash([5, 4]); c.strokeStyle = col; c.lineWidth = hot ? 3 : 1.6; c.beginPath(); c.ellipse(x, y, clamp(S.V.s * 7, 15, 52), clamp(S.V.s * 5, 11, 36), 0, 0, 7); c.stroke(); c.setLineDash([]); if (hot) { c.fillStyle = 'rgba(232,186,72,.3)'; c.fill(); }
      // 깃대와 깃발
      const h = 26; c.strokeStyle = '#2c2014'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); c.fillStyle = col; c.fillRect(x, y - h, 15, 17); c.strokeStyle = 'rgba(250,244,228,.9)'; c.lineWidth = 1; c.strokeRect(x + 0.5, y - h + 0.5, 14, 16);
      c.fillStyle = '#fbf4e2'; c.font = `800 11px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(RK[sl.role] || '陣', x + 7.5, y - h + 9);
      if (own || S.V.s > 3.4) { c.font = `600 11px ${SANS}`; const t = sl.nm, tw = c.measureText(t).width; c.fillStyle = own ? 'rgba(64,42,12,.86)' : 'rgba(40,34,28,.7)'; c.beginPath(); c.roundRect(x + 17, y - h, tw + 10, 16, 3); c.fill(); c.fillStyle = '#f8ecca'; c.textAlign = 'left'; c.fillText(t, x + 22, y - h + 8.5); }
      c.restore();
    };
    if (Bt.hist && !(Bt.see < 60)) for (const sl of POST.slots(Bt, Bt.es)) one(sl, Bt.es);
    for (const sl of POST.slots(Bt, Bt.ps)) one(sl, Bt.ps);
  }
  function slotAt(x, y) { let b = null, bd = 24; for (const sl of POST.slots(S.Bt, S.Bt.ps)) { const [sx, sy] = toS(sl.x, sl.y), d = Math.min(hyp(sx - x, sy - y), hyp(sx + 8 - x, sy - 18 - y)); if (d < bd) { bd = d; b = sl; } } return b; }
  function standAt(us, sl) {
    us = us.filter(canCmd); if (!us.length) { note(`${sl.nm}: ${sl.who ? '그날 ' + sl.who.join('·') + '의 자리입니다. ' : ''}세울 군세를 먼저 고르십시오`); return; }
    // 이미 다른 군세가 서 있으면 자리를 맞바꾼다
    const h = POST.holder(S.Bt, S.Bt.ps, sl), hu = h ? POST.units(S.Bt, h).filter(u => !us.includes(u) && canCmd(u)) : [], ox = us.reduce((t, u) => t + u.x, 0) / us.length, oy = us.reduce((t, u) => t + u.y, 0) / us.length, sw = hu.length && hyp(ox - sl.x, oy - sl.y) > 14;
    if (sw) for (const u of hu) u.x = u.y = -99; POST.stand(S.Bt, us, sl.x, sl.y); if (sw) POST.stand(S.Bt, hu, ox, oy); note(`${sl.nm}에 세웠습니다${sw ? `. ${josa(h.nm, '은', '는')} 비운 자리로 옮겼습니다` : ''}`); renderOob(true); renderInfo(true);
  }
  function drawObjectives(c, now) {
    const G = S.G;
    for (const ct of S.M.cities) {
      const [x, y] = toS(ct.x, ct.y); const o = G.vpOwner ? G.vpOwner[ct.nm] : G.own[ct.cell]; const col = o ? S.o.col(o) : '#7d725f';
      const r = clamp(S.V.s * 2.2, 9, 15);
      // 다투는 중: 둘레에 양군
      let near1 = 0, near2 = 0; for (const u of G.units) if (!u.dead && u.st === 'ok' && hyp(u.x - ct.x, u.y - ct.y) < 12) { if (u.side === 1) near1++; else near2++; }
      const hot = near1 && near2;
      c.save();
      if (hot) { c.strokeStyle = `rgba(214,60,40,${0.4 + 0.4 * Math.sin(now / 180)})`; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.stroke(); }
      c.fillStyle = 'rgba(250,244,228,.92)'; c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
      c.fillStyle = col; c.font = `800 ${Math.round(r * 1.1)}px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(ct.kind === 'hill' ? '丘' : ct.kind === 'ford' ? '渡' : ct.kind === 'vil' ? '村' : '辻', x, y + 0.5);
      c.font = `600 11.5px ${SANS}`; const t = `${ct.nm} · ${ct.size}`; const tw = c.measureText(t).width;
      c.fillStyle = 'rgba(32,26,18,.78)'; c.beginPath(); c.roundRect(x - tw / 2 - 5, y + r + 3, tw + 10, 16, 3); c.fill();
      c.fillStyle = '#f3ead4'; c.fillText(t, x, y + r + 11.5);
      c.restore();
    }
  }
  function drawCompass(c) {
    // 북쪽 화살표: 전장은 적 방향이 위
    const th = S.Bt.T.theta; const a = -Math.PI / 2 - th - Math.PI / 2; // 지도상 북쪽(-y)이 화면 어느 쪽인가
    const R = viewRect(); const x = R.r - 46, y = R.t + (S.Bt.phase === 'deploy' ? 130 : 80) + 34;
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(250,244,228,.9)'; c.strokeStyle = 'rgba(70,48,26,.85)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 24, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.arc(0, 0, 19, 0, 7); c.lineWidth = 0.6; c.stroke();
    // 로컬 위 = 지도 각도 th. 북(지도 -y, 각 -π/2)의 화면 각 = -π/2 + (-π/2 - th)
    const na = -Math.PI / 2 + (-Math.PI / 2 - th);
    c.rotate(na + Math.PI / 2);
    c.fillStyle = '#b5281e'; c.beginPath(); c.moveTo(0, -18); c.lineTo(5, 0); c.lineTo(0, -3); c.lineTo(-5, 0); c.closePath(); c.fill();
    c.fillStyle = 'rgba(70,48,26,.85)'; c.beginPath(); c.moveTo(0, 18); c.lineTo(5, 0); c.lineTo(0, 3); c.lineTo(-5, 0); c.closePath(); c.fill();
    c.rotate(-(na + Math.PI / 2));
    const nx = Math.cos(na) * 31, ny = Math.sin(na) * 31; c.fillStyle = '#b5281e'; c.font = `800 13px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('北', nx, ny);
    c.restore(); void a;
  }
  function drawScale(c) {
    const R = viewRect(); const mPx = S.V.s / M_; // 1m 당 픽셀
    const opts = [100, 200, 250, 500, 1000, 2000]; let L = opts[0]; const lim = S.V.w <= 760 ? 80 : 160; for (const o of opts) if (o * mPx < lim) L = o;
    const x = R.r - 22 - L * mPx, y = R.t + (S.Bt.phase === 'deploy' ? 130 : 80) + 98; c.save();
    c.fillStyle = 'rgba(250,244,228,.72)'; c.beginPath(); c.roundRect(x - 8, y - 18, L * mPx + 16, 26, 4); c.fill();
    c.strokeStyle = '#3a2a18'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x, y); c.lineTo(x + L * mPx, y); c.lineTo(x + L * mPx, y - 4); c.moveTo(x + L * mPx / 2, y); c.lineTo(x + L * mPx / 2, y - 3); c.stroke();
    c.fillStyle = '#3a2a18'; c.font = `600 11px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(L >= 1000 ? `${L / 1000}km` : `${L}m`, x + L * mPx / 2, y - 5);
    c.restore();
  }
  function drawCounter(c, u, now) {
    const [wx, wy] = lerpU(u); const [x, y] = toS(wx, wy);
    const w = counterW() * clamp(0.78 + 0.22 * Math.sqrt(u.sz || 1), 0.86, 1.14), h = w * 0.7, x0 = x - w / 2, y0 = y - h / 2; // 큰 대는 말도 조금 크다
    if (x < -60 || y < -60 || x > S.V.w + 60 || y > S.V.h + 60) return;
    const sel = S.sel.has(u.id), col = unitCol(u), base = S.o.col(u.side), T = UT[u.type];
    const ret = u.st === 'retreat';
    c.save();
    c.globalAlpha = u.hid ? 0.5 : ret ? 0.72 : 1;
    // 포위: 붉은 고리
    if (u.enc >= 5 && !u.dead) { c.save(); c.globalAlpha = 1; c.strokeStyle = u.enc >= 7 ? `rgba(200,40,30,${0.65 + 0.3 * Math.sin(now / 160)})` : 'rgba(224,140,50,.75)'; c.lineWidth = u.enc >= 7 ? 2.6 : 1.6; c.setLineDash(u.enc >= 7 ? [] : [4, 3]); c.beginPath(); c.arc(x, y + 2, w * 0.82, 0, 7); c.stroke(); c.setLineDash([]); c.restore(); }
    // 바라보는 쪽: 말 바깥 작은 삼각
    if (u.fa != null && u.st === 'ok') { const a = u.fa, r0 = w * 0.62, ax = x + Math.cos(a) * r0, ay = y + Math.sin(a) * r0 * 0.85; c.fillStyle = u.side === S.Bt.ps ? 'rgba(250,240,210,.95)' : 'rgba(60,30,20,.85)'; c.beginPath(); c.moveTo(ax + Math.cos(a) * 6, ay + Math.sin(a) * 6); c.lineTo(ax + Math.cos(a + 2.2) * 4.5, ay + Math.sin(a + 2.2) * 4.5); c.lineTo(ax + Math.cos(a - 2.2) * 4.5, ay + Math.sin(a - 2.2) * 4.5); c.closePath(); c.fill(); c.strokeStyle = 'rgba(20,14,8,.7)'; c.lineWidth = 0.8; c.stroke(); }
    // 맞붙음: 두 부대 사이 불꽃
    if (u.blockBy && u.combat) { const e = S.G.U.get(u.blockBy); if (e && !e.dead) { const [ex, ey] = toS(...lerpU(e)); const mx = (x + ex) / 2, my = (y + ey) / 2; spark(c, mx, my, now, w); } }
    if (sel) { c.fillStyle = 'rgba(243,210,124,.35)'; c.beginPath(); c.roundRect(x0 - 5, y0 - 5, w + 10, h + 16, 6); c.fill(); }
    const fl = u.flash > 0; if (fl) { c.strokeStyle = `rgba(255,236,150,${0.5 + 0.5 * Math.sin(now / 120)})`; c.lineWidth = 3; c.strokeRect(x0 - 6, y0 - 6, w + 12, h + 12); }
    // 그림자와 몸
    c.fillStyle = 'rgba(20,14,8,.35)'; c.fillRect(x0 + 2, y0 + 2.5, w, h);
    const gr = c.createLinearGradient(x0, y0, x0, y0 + h); gr.addColorStop(0, shade(col, 0.12)); gr.addColorStop(1, shade(col, -0.18));
    c.fillStyle = gr; c.fillRect(x0, y0, w, h);
    // 위쪽 띠: 편의 빛깔
    c.fillStyle = shade(base, -0.35); c.fillRect(x0, y0, w, Math.max(3, h * 0.16));
    c.strokeStyle = sel ? '#f3d27c' : 'rgba(18,14,10,.9)'; c.lineWidth = sel ? 2 : 1.1; c.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
    c.strokeStyle = 'rgba(255,250,235,.35)'; c.lineWidth = 0.8; c.strokeRect(x0 + 2.5, y0 + 2.5 + h * 0.12, w - 5, h - 5 - h * 0.12);
    // 병종 글자
    c.fillStyle = '#fbf4e2'; c.font = `800 ${Math.round(h * 0.6)}px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(GLY[u.k] || '兵', x, y + h * 0.08);
    // 본진: 노보리
    if (u.gen) {
      const px = x0 + 3, top = y0 - h * 0.95; c.strokeStyle = '#2a2016'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(px, y0 + 1); c.lineTo(px, top); c.stroke();
      const fw = h * 0.5, fh = h * 0.8; c.fillStyle = '#f6efdc'; c.fillRect(px + 1, top + 1, fw, fh); c.strokeStyle = col; c.lineWidth = 1.2; c.strokeRect(px + 1.5, top + 1.5, fw - 1, fh - 1);
      c.fillStyle = col; c.font = `800 ${Math.round(fw * 0.8)}px ${MINCHO}`; c.fillText(u.mon || '本', px + 1 + fw / 2, top + 1 + fh / 2 + 0.5);
    }
    // 병력·사기 막대
    const by = y0 + h + 2; c.fillStyle = 'rgba(20,16,12,.8)'; c.fillRect(x0, by, w, 5.5);
    c.fillStyle = '#efe7d2'; c.fillRect(x0 + 0.5, by + 0.5, (w - 1) * clamp(u.hp / 100, 0, 1), 2);
    const o = u.org / T.org; c.fillStyle = o > 0.5 ? '#86c06e' : o > 0.25 ? '#e0b04a' : '#e4705b'; c.fillRect(x0 + 0.5, by + 3, (w - 1) * clamp(o, 0, 1), 2);
    // 상태 표시
    if (ret) { c.globalAlpha = 1; c.strokeStyle = '#ffe07a'; c.setLineDash([3, 2]); c.lineWidth = 1.5; c.strokeRect(x0 - 2.5, y0 - 2.5, w + 5, h + 5); c.setLineDash([]); }
    if (u.supLine === 0 && u.side === S.Bt.ps) { c.fillStyle = '#d23c2c'; c.beginPath(); c.arc(x0 + w, y0, 5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = `700 9px ${SANS}`; c.fillText('!', x0 + w, y0 + 0.5); }
    // 심리·복병·관망 표식 (왼쪽 위)
    const bd = []; const md = TAC.mood(u);
    if (u.hid) bd.push(['伏', '#2f5a3a']); if (u.wait) bd.push(['觀', '#5a5348']);
    if (md === 'high' && (S.V.s > 7 || sel)) bd.push(['昂', '#b7862a']); else if (md === 'shaken') bd.push(['搖', '#c06a2a']); else if (md === 'fear') bd.push(['怯', '#a8261d']);
    bd.forEach(([g, bc], i) => { const bx = x0 + 1 + i * 12, byy = y0 - 5; c.globalAlpha = 1; c.fillStyle = bc; c.beginPath(); c.arc(bx + 5, byy + 1, 6, 0, 7); c.fill(); c.strokeStyle = 'rgba(250,244,228,.9)'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#fbf4e2'; c.font = `800 8.5px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g, bx + 5, byy + 1.5); });
    if (u.pend) { c.fillStyle = 'rgba(243,210,124,.95)'; c.font = `700 9px ${SANS}`; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText(`전령 ${Math.max(0, u.pend.t1 - S.G.t)}′`, x0 + w, y0 - 1); }
    if (u.ai && u.side === S.Bt.ps) { c.fillStyle = 'rgba(28,22,16,.85)'; c.fillRect(x0 + w - 13, y0 + h - 9, 13, 9); c.fillStyle = '#e8d6a8'; c.font = `700 7.5px ${SANS}`; c.fillText('AI', x0 + w - 6.5, y0 + h - 4.3); }
    // 이름 (가까이서)
    if (S.V.s > 9 || (sel && S.sel.size === 1) || S.hover === u.id) {
      c.font = `600 11px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'top';
      const t = ret ? `${u.nm} · 퇴각` : u.nm; const tw = c.measureText(t).width;
      c.fillStyle = 'rgba(250,244,230,.88)'; c.fillRect(x - tw / 2 - 4, by + 8, tw + 8, 15); c.fillStyle = '#231c12'; c.fillText(t, x, by + 9.5);
    }
    c.restore();
  }
  // 총대장 본진: 곧바로 명이 닿는 둘레
  function drawHQ(c, now) {
    const h = TAC.hqUnit(S.Bt, S.Bt.ps); if (!h || h.dead) return;
    const R = TAC.cmdR(S.Bt, S.Bt.ps); const [x, y] = toS(...lerpU(h));
    c.save();
    if (R > 0) { const r = R * S.V.s; c.fillStyle = 'rgba(243,210,124,.06)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.setLineDash([3, 7]); c.lineDashOffset = -now / 80; c.strokeStyle = 'rgba(190,140,40,.85)'; c.lineWidth = 1.6; c.stroke(); c.setLineDash([]);
      c.font = `700 11px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.lineWidth = 3; c.strokeStyle = 'rgba(250,244,230,.9)'; const t = '총대장 본진 · 곧바로 명이 닿는 곳'; c.strokeText(t, x, y - r - 3); c.fillStyle = '#6a4a14'; c.fillText(t, x, y - r - 3); }
    else { c.strokeStyle = `rgba(180,40,30,${0.5 + 0.3 * Math.sin(now / 200)})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, counterW(), 0, 7); c.stroke(); }
    c.restore();
  }
  // 전령: 본진에서 부대로 달려가는 말 탄 사자
  function drawRiders(c, now) {
    const G = S.G, f = clamp(S.acc, 0, 1);
    const one = (hx, hy, tx, ty, t0, t1) => { const k = clamp((G.t + f - t0) / Math.max(1, t1 - t0), 0, 1); const [ax, ay] = toS(hx, hy), [bx, by] = toS(tx, ty); const x = ax + (bx - ax) * k, y = ay + (by - ay) * k;
      c.strokeStyle = 'rgba(243,210,124,.35)'; c.setLineDash([2, 5]); c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(bx, by); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#f3d27c'; c.strokeStyle = '#3a2410'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, 6.5, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#3a2410'; c.font = `800 8.5px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('令', x, y + 0.5); };
    c.save();
    for (const u of G.units) if (!u.dead && u.pend && u.side === S.Bt.ps) one(u.pend.hx, u.pend.hy, ...lerpU(u), u.pend.t0, u.pend.t1);
    for (const m of S.Bt.q || []) one(m.hx, m.hy, m.x, m.y, m.t0, m.t1);
    c.restore();
  }
  function spark(c, x, y, now, w) {
    const k = (now / 90) % 6.283; c.save(); c.translate(x, y); c.rotate(k * 0.25);
    c.strokeStyle = 'rgba(255,214,120,.95)'; c.lineWidth = 1.6; const r = w * 0.32;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.sin(now / 70 + i) * 0.3; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); }
    c.strokeStyle = 'rgba(40,24,12,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-r * 0.5, -r * 0.5); c.lineTo(r * 0.5, r * 0.5); c.moveTo(r * 0.5, -r * 0.5); c.lineTo(-r * 0.5, r * 0.5); c.stroke();
    c.restore();
  }
  function drawFx(c, now) {
    // 사격: 쏜 부대에서 표적으로 옅은 선과 연기
    const G = S.G;
    for (const u of G.units) {
      if (u.dead || u.fireT == null || G.t - u.fireT > 1 || !u.fireAt) continue;
      const [x1, y1] = toS(...lerpU(u)), [x2, y2] = toS(u.fireAt[0], u.fireAt[1]);
      const ph = ((now / 600) + u.id * 0.37) % 1;
      c.save();
      if (u.type === 'g') { // 포: 포물선 포탄
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - hyp(x2 - x1, y2 - y1) * 0.25; const t = ph;
        const bx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2, byy = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2;
        c.fillStyle = 'rgba(40,30,20,.9)'; c.beginPath(); c.arc(bx, byy, 2.4, 0, 7); c.fill();
        if (t > 0.85) { c.fillStyle = `rgba(120,100,80,${(1 - t) * 4})`; c.beginPath(); c.arc(x2, y2, 10 * t, 0, 7); c.fill(); }
      } else {
        c.strokeStyle = `rgba(250,236,190,${0.55 * (1 - ph)})`; c.lineWidth = 1; c.setLineDash([2, 5]); c.lineDashOffset = -now / 30; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]);
      }
      // 연기
      const dx = x2 - x1, dy = y2 - y1, L = hyp(dx, dy) || 1; const sx = x1 + dx / L * counterW() * 0.6, sy = y1 + dy / L * counterW() * 0.6;
      c.fillStyle = `rgba(236,232,220,${0.5 * (1 - ph)})`; c.beginPath(); c.arc(sx + dx / L * ph * 8, sy + dy / L * ph * 8 - ph * 6, 4 + ph * 7, 0, 7); c.fill();
      c.restore();
    }
  }
  function arrow(c, x1, y1, x2, y2, w, fill, stroke) {
    const dx = x2 - x1, dy = y2 - y1, L = hyp(dx, dy); if (L < 10) return; const ux = dx / L, uy = dy / L, px = -uy, py = ux;
    const hl = Math.min(L * 0.45, w * 2.6), hw = w * 1.7, bx = x2 - ux * hl, by = y2 - uy * hl;
    c.beginPath(); c.moveTo(x1 + px * w * 0.35, y1 + py * w * 0.35); c.quadraticCurveTo((x1 + bx) / 2 + px * w * 0.45, (y1 + by) / 2 + py * w * 0.45, bx + px * w / 2, by + py * w / 2);
    c.lineTo(bx + px * hw, by + py * hw); c.lineTo(x2, y2); c.lineTo(bx - px * hw, by - py * hw); c.lineTo(bx - px * w / 2, by - py * w / 2);
    c.quadraticCurveTo((x1 + bx) / 2 - px * w * 0.45, (y1 + by) / 2 - py * w * 0.45, x1 - px * w * 0.35, y1 - py * w * 0.35); c.closePath();
    c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.2; c.stroke(); }
  }
  function drawOrder(c, u) {
    if (u.dead || u.st !== 'ok') return; const o = u.ord || {};
    let tx = null, ty = null, col = 'rgba(243,227,176,.85)';
    if (o.ty === 'atk') { const e = S.G.U.get(o.tgt); if (e && !e.dead) { tx = e.x; ty = e.y; col = 'rgba(214,72,52,.85)'; } }
    else if (u.path && u.path.length) { const p = u.path[u.path.length - 1]; tx = p[0]; ty = p[1]; if (o.ty === 'off') col = 'rgba(232,140,60,.85)'; }
    if (tx == null) return;
    const [x1, y1] = toS(...lerpU(u)), [x2, y2] = toS(tx, ty);
    c.save(); arrow(c, x1, y1, x2, y2, clamp(S.V.s * 0.9, 4, 8), col, 'rgba(30,20,10,.55)'); c.restore();
  }
  function hull(pts) {
    if (pts.length < 3) return pts.slice(); const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
    for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    up.pop(); lo.pop(); return lo.concat(up);
  }
  function drawHull(c, f) {
    const us = ESIM.formUnits(S.G, f); if (!us.length) return;
    const col = armyCol(f.side, armyIdxOf(f)); const pts = hull(us.map(u => toS(...lerpU(u))));
    let mx = 0, my = 0; for (const p of pts) { mx += p[0]; my += p[1]; } mx /= pts.length; my /= pts.length;
    const pad = counterW() * 0.9;
    c.save(); c.lineJoin = 'round'; c.beginPath();
    if (pts.length === 1) c.arc(pts[0][0], pts[0][1], pad, 0, 7);
    else if (pts.length === 2) { const [a, b] = pts; c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = pad * 2; c.lineCap = 'round'; c.strokeStyle = rgba(S.o.col(f.side), 0.12); c.stroke(); c.beginPath(); }
    else pts.forEach((p, i) => { const dx = p[0] - mx, dy = p[1] - my, l = hyp(dx, dy) || 1; const q = [p[0] + dx / l * pad, p[1] + dy / l * pad]; i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); });
    c.closePath(); c.fillStyle = rgba(S.o.col(f.side), 0.1); c.fill(); c.setLineDash([6, 5]); c.lineWidth = 1.6; c.strokeStyle = col; c.stroke(); c.setLineDash([]);
    let top = pts[0]; for (const p of pts) if (p[1] < top[1]) top = p;
    c.font = `700 12.5px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(250,244,230,.92)';
    c.strokeText(f.nm, top[0], top[1] - pad - 4); c.fillStyle = '#2a1e10'; c.fillText(f.nm, top[0], top[1] - pad - 4);
    c.restore();
  }
  function drawDirectives(c) {
    for (const f of S.G.forms) {
      if (f.side !== S.Bt.ps || !f.dir || !f.dir.active) continue;
      const col = armyCol(f.side, armyIdxOf(f)); const d = f.dir;
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
      if (d.type === 'line' && d.pts) {
        const P = d.pts.map(p => toS(p[0], p[1]));
        c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = 'rgba(250,244,230,.8)'; c.lineWidth = 6; c.stroke(); c.strokeStyle = col; c.lineWidth = 3; c.stroke();
        // 적 쪽으로 이빨
        if (d.len) { c.fillStyle = col; const n = Math.max(2, Math.floor(d.len * S.V.s / 22)); for (let k = 0; k <= n; k++) { const s = d.len * k / n; const p = OPS.at(d, s), q = OPS.backPt(d, s, -2.2); const [ax, ay] = toS(p[0], p[1]), [bx, by] = toS(q[0], q[1]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineWidth = 2; c.strokeStyle = col; c.stroke(); } }
        const m = P[Math.floor(P.length / 2)]; tagTxt(c, `${f.nm} 방어선`, m[0], m[1] + 16, col);
      } else if (d.type === 'plan') {
        const ph = d.phases[d.cur]; const us = ESIM.formUnits(S.G, f); if (!ph || !us.length) { c.restore(); continue; }
        let cx = 0, cy = 0; for (const u of us) { cx += u.x; cy += u.y; } cx /= us.length; cy /= us.length;
        const [x1, y1] = toS(cx, cy), [x2, y2] = toS(ph.x, ph.y);
        arrow(c, x1, y1, x2, y2, clamp(S.V.s * 1.8, 8, 16), rgba(col.startsWith('#') ? col : '#b5281e', 0.55), 'rgba(40,20,10,.6)');
        tagTxt(c, `${f.nm} 공세`, x2, y2 - 18, col);
      }
      c.restore();
    }
  }
  function tagTxt(c, t, x, y, col) { c.font = `700 11.5px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(t).width; c.fillStyle = 'rgba(250,244,230,.92)'; c.fillRect(x - w / 2 - 5, y - 9, w + 10, 18); c.strokeStyle = col; c.lineWidth = 1; c.strokeRect(x - w / 2 - 4.5, y - 8.5, w + 9, 17); c.fillStyle = '#2a1e10'; c.fillText(t, x, y); }

  /* ---------------- 고르기 ---------------- */
  const mine = () => S.G.units.filter(u => !u.dead && u.side === S.Bt.ps);
  const canCmd = u => u && !u.dead && u.side === S.Bt.ps && !u.ai;
  const selUnits = () => [...S.sel].map(id => S.G.U.get(id)).filter(u => u && !u.dead);
  const selCmd = () => selUnits().filter(canCmd);
  function armyIdxOf(f) { const a = f.kind === 'army' ? f : S.G.F.get(f.par) || f; const u = ESIM.formUnits(S.G, a)[0]; return u ? (S.aIdx.get(u.aid) || 0) : 0; }
  function selForm() { if (S.selForm) { const f = S.G.F.get(S.selForm); if (f && !f.gone) return f; } return null; }
  function select(ids, add) { if (!add) S.sel.clear(); for (const id of ids) S.sel.add(id); S.selForm = null; renderInfo(true); renderOob(); }
  function selectForm(f) { S.sel.clear(); for (const u of ESIM.formUnits(S.G, f)) S.sel.add(u.id); S.selForm = f.id; renderInfo(true); renderOob(); }
  function unitAt(sx, sy) {
    const w = counterW(), h = w * 0.7; let best = null, bd = 1e9;
    for (const u of S.G.units) { if (u.dead || !seen(u)) continue; const [x, y] = toS(...lerpU(u)); if (Math.abs(sx - x) < w / 2 + 3 && Math.abs(sy - y) < h / 2 + 4) { const d = hyp(sx - x, sy - y); if (d < bd) { bd = d; best = u; } } }
    return best;
  }

  /* ---------------- 명령 ---------------- */
  function orderAt(sx, sy) {
    const us = selCmd(); if (!us.length) return false;
    const [wx, wy] = toW(sx, sy); const tgt = unitAt(sx, sy);
    if (S.Bt.phase === 'deploy') { if (tgt) return false; FL.place(S.Bt, us, wx, wy); return true; }
    if (S.mode && S.mode.kind === 'discord') { if (tgt && tgt.side !== S.Bt.ps) doDiscord(tgt); return true; }
    if (tgt && tgt.side !== S.Bt.ps) { FL.cmd.attack(S.Bt, us, tgt); note(`${us.length > 1 ? us.length + '개 부대' : us[0].nm}: ${tgt.nm} 공격${relayTxt()}`); }
    else { const n = FL.cmd.move(S.Bt, us, clamp(wx, 1, S.M.W - 1), clamp(wy, 1, S.M.H - 1)); if (!n) note('그곳으로 가는 길이 없습니다'); else if (S.Bt.lastDelay) note(`전령 출발${relayTxt()}`); }
    for (const u of us) { const f = OPS.dirOf(S.G, u); if (f) u.noDir = true; }
    S.fx.push({ x: wx, y: wy, t: performance.now(), kind: tgt ? 'atk' : 'mv' });
    renderInfo(true); return true;
  }
  const relayTxt = () => S.Bt.lastDelay ? ` — 전령이 약 ${S.Bt.lastDelay}분 뒤 닿습니다` : '';
  // 명령 취소: 방금 내린 명령 되돌리기 → 가는 중인 전령 불러들이기 → 멈추라는 전령 보내기
  function doCancel() {
    if (!S || S.Bt.phase === 'deploy') return;
    const sf = S.selForm != null ? S.G.F.get(S.selForm) : null;
    if (sf && TAC.recallDir(S.Bt, sf)) { note(`${sf.nm}: 지시를 전하러 가던 전령을 불러들였습니다`); renderOob(true); renderInfo(true); return; }
    const us = selCmd(); if (!us.length) return;
    const r = TAC.cancel(S.Bt, us), m = [];
    if (r.undo) m.push(`방금 내린 명령을 거두었습니다${us.length > 1 ? ` (${r.undo}개 대)` : ''}`);
    if (r.rec) m.push(`전령을 불러들였습니다${us.length > 1 ? ` (${r.rec}개 대)` : ''}. 하던 일을 계속합니다`);
    if (r.rest.length) { FL.cmd.hold(S.Bt, r.rest); m.push(`${r.rest.length > 1 && us.length > 1 ? `${r.rest.length}개 대에 ` : ''}멈추라는 명을 보냅니다${relayTxt()}`); }
    note((us.length === 1 ? us[0].nm + ': ' : '') + m.join(' · '));
    renderInfo(true);
  }
  function doDiscord(tgt) {
    S.mode = null; renderModeBar();
    const why = TAC.discord(S.Bt, S.Bt.ps, tgt.aid); if (why) note(`이간: ${why}`);
    renderStrat(); renderInfo(true);
  }
  function lineOrder(ptsW) {
    if (ptsW.length < 2) return;
    if (S.mode && S.mode.kind === 'dline') { // 군·진 방어선
      const f = S.G.F.get(S.mode.f); S.mode = null; if (!f) return;
      if (S.Bt.phase === 'deploy') FL.placeLine(S.Bt, ESIM.formUnits(S.G, f).filter(canCmd), ptsW);
      FL.relayDir(S.Bt, f, () => { OPS.setLine(S.G, f, ptsW, 0.2); for (const u of ESIM.formUnits(S.G, f)) u.noDir = false; });
      note(`${f.nm}: 방어선을 그었습니다. 선을 따라 늘어서고, 뒤에 예비대를 둡니다${relayTxt()}`); renderModeBar(); renderOob(true); renderInfo(true); return;
    }
    const us = selCmd(); if (!us.length) return;
    if (S.Bt.phase === 'deploy') FL.placeLine(S.Bt, us, ptsW);
    else { FL.cmd.line(S.Bt, us, ptsW); for (const u of us) if (OPS.dirOf(S.G, u)) u.noDir = true; if (S.Bt.lastDelay) note(`전선 배치${relayTxt()}`); }
    S.mode = null; renderModeBar(); renderInfo(true);
  }
  function setMode(m) { S.mode = m; renderModeBar(); }
  function renderModeBar() {
    const el = $('tMode'); const m = S.mode;
    if (!m) { el.hidden = true; el.innerHTML = ''; return; }
    const f = m.f ? S.G.F.get(m.f) : null;
    const txt = m.kind === 'discord' ? `<b>이간</b> — 마음을 흔들 적 부대를 누르십시오 (그 부대가 속한 군 전체)` : m.kind === 'dline' ? `<b>${esc(f ? f.nm : '')}</b> 방어선 — 지도에 끌어서 선을 그으십시오` : m.kind === 'plan' ? `<b>${esc(f ? f.nm : '')}</b> 공세 — 지도에서 목표를 누르십시오` : `<b>전선 배치</b> — 고른 부대가 늘어설 선을 끌어서 그으십시오`;
    el.innerHTML = `<span>${txt}</span><button class="btn" data-m="cancel">그만두기</button>`; el.hidden = false;
  }

  /* ---------------- 입력 ---------------- */
  const pts = new Map();
  function onDown(e) {
    if (!S) return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()]; S.ptr = { kind: 'pinch', d: hyp(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; S.draft = null; return; }
    const x = e.clientX, y = e.clientY, touch = e.pointerType === 'touch';
    const drawMode = S.mode && (S.mode.kind === 'dline' || S.mode.kind === 'line');
    if (e.button === 2 || (drawMode && e.button === 0)) { S.ptr = { kind: 'r', x0: x, y0: y, moved: false }; S.draft = { kind: S.mode ? S.mode.kind : 'line', pts: [toW(x, y)] }; return; }
    if (e.button !== 0) return;
    if (e.shiftKey && !touch) { S.ptr = { kind: 'box', x0: x, y0: y }; S.box = { x0: x, y0: y, x1: x, y1: y }; return; }
    S.ptr = { kind: 'l', x0: x, y0: y, ox: S.V.ox, oy: S.V.oy, moved: false, touch, add: e.shiftKey || e.ctrlKey || e.metaKey };
  }
  function onMove(e) {
    if (!S) return; const x = e.clientX, y = e.clientY;
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x, y });
    const p = S.ptr;
    if (!p) { const u = unitAt(x, y); const id = u ? u.id : null; if (id !== S.hover) { S.hover = id; tip(u, x, y); } else if (u) placeTip(x, y); return; }
    if (p.kind === 'pinch' && pts.size === 2) { const [a, b] = [...pts.values()]; const d = hyp(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; S.V.ox += mx - p.mx; S.V.oy += my - p.my; zoomAt(mx, my, d / (p.d || d)); p.d = d; p.mx = mx; p.my = my; return; }
    if (p.kind === 'box') { S.box.x1 = x; S.box.y1 = y; return; }
    if (p.kind === 'r') { if (hyp(x - p.x0, y - p.y0) > 8) p.moved = true; const last = S.draft.pts[S.draft.pts.length - 1]; const w = toW(x, y); if (hyp(w[0] - last[0], w[1] - last[1]) * S.V.s > 8) S.draft.pts.push(w); return; }
    if (p.kind === 'l') { if (hyp(x - p.x0, y - p.y0) > 6) p.moved = true; if (p.moved) { S.V.ox = p.ox + x - p.x0; S.V.oy = p.oy + y - p.y0; clampView(); $('tTip').hidden = true; } }
  }
  function onUp(e) {
    if (!S) return; pts.delete(e.pointerId); const p = S.ptr; if (!p) return;
    if (p.kind === 'pinch') { if (pts.size === 0) S.ptr = null; return; }
    S.ptr = null; const x = e.clientX, y = e.clientY;
    if (p.kind === 'box') { const b = S.box; S.box = null; const x0 = Math.min(b.x0, b.x1), x1 = Math.max(b.x0, b.x1), y0 = Math.min(b.y0, b.y1), y1 = Math.max(b.y0, b.y1); const ids = mine().filter(u => { const [sx, sy] = toS(u.x, u.y); return sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1; }).map(u => u.id); select(ids, e.shiftKey && false); return; }
    if (p.kind === 'r') { const d = S.draft; S.draft = null; if (p.moved && d.pts.length >= 2) lineOrder(d.pts); else if (!S.mode) orderAt(x, y); return; }
    if (p.kind === 'l' && !p.moved) {
      if (S.mode && S.mode.kind === 'plan') { const f = S.G.F.get(S.mode.f); const [wx, wy] = toW(x, y); S.mode = null; renderModeBar(); if (f) { const px = clamp(wx, 2, S.M.W - 2), py = clamp(wy, 2, S.M.H - 2); FL.relayDir(S.Bt, f, () => { OPS.setPlan(S.G, f, [{ x: px, y: py, kind: 'off', cond: 'reach' }]); for (const u of ESIM.formUnits(S.G, f)) u.noDir = false; }); note(`${f.nm}: 목표를 향해 공세를 겁니다${relayTxt()}`); renderOob(true); renderInfo(true); } return; }
      if (S.mode && S.mode.kind === 'discord') { const u = unitAt(x, y); if (u && u.side !== S.Bt.ps) doDiscord(u); else { S.mode = null; renderModeBar(); } return; }
      const u = unitAt(x, y);
      if (S.Bt.phase === 'deploy') { const sl = slotAt(x, y); if (sl && (!u || (selCmd().length && !S.sel.has(u.id) && !p.add && hyp(toS(sl.x, sl.y)[0] + 8 - x, toS(sl.x, sl.y)[1] - 18 - y) < 13))) { standAt(selCmd(), sl); return; } }
      if (u && (u.side === S.Bt.ps || !p.touch || !S.sel.size || S.multi)) { if (u.side === S.Bt.ps) select([u.id], p.add || S.multi ? true : false); else { S.sel.clear(); S.sel.add(u.id); S.selForm = null; renderInfo(true); renderOob(); } return; }
      // 손가락: 고른 부대가 있으면 누른 곳으로 명령
      if (p.touch && selCmd().length && !S.multi) { orderAt(x, y); return; }
      if (!u) { S.sel.clear(); S.selForm = null; renderInfo(true); renderOob(); }
    }
  }
  function onWheel(e) { if (!S) return; e.preventDefault(); S.zt = { x: e.clientX, y: e.clientY, s: clamp((S.zt ? S.zt.s : S.V.s) * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), S.V.min, S.V.max) }; }
  function onKey(e) {
    if (!S || !$('tEnd').hidden || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (!$('tPick').hidden) { if (e.key === 'Escape') closePick(); return; }
    const k = e.key;
    if (k === ' ') { e.preventDefault(); togglePause(); }
    else if (k >= '1' && k <= '4') { setSpeed(SPEEDS[+k - 1]); }
    else if (k === 'Escape') { if (S.mode) { S.mode = null; renderModeBar(); } else { S.sel.clear(); S.selForm = null; renderInfo(true); renderOob(); } }
    else if ((k === 'a' || k === 'A') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); select(mine().filter(canCmd).map(u => u.id)); }
    else if (k === 'h' || k === 'H' || k === 's' || k === 'S') { const us = selCmd(); if (us.length && S.Bt.phase !== 'deploy') { FL.cmd.hold(S.Bt, us); renderInfo(true); } }
    else if (k === 'z' || k === 'Z' || k === 'Backspace') { e.preventDefault(); doCancel(); }
    else if (k === 'l' || k === 'L') { if (selCmd().length) setMode({ kind: 'line' }); }
    else if (k === 'f' || k === 'F') { const u = selUnits()[0]; if (u) centerOn(u.x, u.y); }
  }
  function tip(u, x, y) {
    const t = $('tTip'); if (!u) { t.hidden = true; return; }
    t.innerHTML = unitTip(u); t.hidden = false; placeTip(x, y);
  }
  function placeTip(x, y) { const t = $('tTip'); t.style.left = Math.min(x + 16, S.V.w - 290) + 'px'; t.style.top = Math.min(y + 14, S.V.h - 140) + 'px'; }
  function unitTip(u) {
    const T = UT[u.type]; const men = u.men0 * Math.max(0, u.hp) / 100;
    const mineU = u.side === S.Bt.ps;
    const md = TAC.MOOD[TAC.mood(u)], c = u.cm || {};
    return `<b>${esc(u.nm)}</b>${u.gen ? ' <span class="tg">본진</span>' : ''}<br><span class="m">${esc(c.ldr || u.ldr)} (${PERNM[c.per] || ''}) · ${TYNM[u.type]}${u.rng ? ` · 사거리 ${Math.round(u.rng * M_)}m` : ''}</span><br>${mineU || S.o.spec ? fmtMen(men) : '약 ' + fmtMen(Math.round(men / 100) * 100)}명 · 기세 ${Math.round(100 * u.org / T.org)}% · 심리 ${md.nm} · ${statusTxt(u)}${S.mode && S.mode.kind === 'discord' && !mineU ? `<br><b style="color:#f3d27c">이간 성공 약 ${Math.round(100 * TAC.discordChance(S.Bt, S.Bt.ps, u.aid))}%</b>` : ''}`;
  }
  function statusTxt(u) {
    if (u.dead) return u.fled ? '전장을 떠남' : '흩어짐';
    if (u.hid) return '숨어 있음 (복병)';
    if (u.wait) return u.wait === 'dis' ? '의심에 빠져 멈춤' : '형세를 관망';
    if (u.enc >= 7 && u.st === 'ok') return '포위됨';
    if (u.st === 'retreat') return u.flee ? '달아나는 중' : '퇴각 중';
    if (u.blockBy && u.combat) { const e = S.G.U.get(u.blockBy); return `맞붙음${e ? ' · ' + e.nm : ''}`; }
    if (u.combat) return '교전 중';
    if (u.fireT != null && S.G.t - u.fireT <= 1) return '사격 중';
    if (u.path) return u.ord.ty === 'atk' ? '공격하러 가는 중' : u.ord.ty === 'off' ? '밀고 나가는 중' : '이동 중';
    return u.ent > 0.35 ? '자리 잡음' : '대기';
  }

  /* ---------------- 패널 ---------------- */
  function renderSpeeds() {
    $('tSp').innerHTML = `<button data-sp="p" class="${S.paused ? 'on' : ''}" title="일시정지 (Space)">${S.paused ? '▶' : '❚❚'}</button>` + SPEEDS.map((v, i) => `<button data-sp="${v}" class="${!S.paused && S.speed === v ? 'on' : ''}" title="${i + 1}">${v}×</button>`).join('');
  }
  function renderTopBtns() {
    const dep = S.Bt.phase === 'deploy';
    $('tBtns').innerHTML = dep ? '' : `<button class="btn" data-a="aiall">${mine().every(u => u.ai) ? '직접 지휘로' : '아군 AI에 맡기기'}</button><button class="btn" data-a="auto">${S.o.spec ? '결과로 건너뛰기' : '자동 결판'}</button>${S.Bt.trap[S.Bt.ps] ? `<button class="btn warn" data-a="surr" title="${esc(S.Bt.trapWhy[S.Bt.ps])} 물러날 수 없습니다">${S.surrAsk ? '한 번 더 누르면 항복' : '포위됨 · 항복'}</button>` : `<button class="btn warn" data-a="wd">전군 퇴각</button>`}`;
  }
  function renderDeploy() {
    const el = $('tDeploy');
    if (S.Bt.phase !== 'deploy') { el.innerHTML = ''; stack(); return; }
    const att = S.Bt.att, who = att === S.Bt.ps ? '아군이 공격하는 쪽입니다' : att ? '적이 공격하는 쪽입니다' : '양군이 마주쳤습니다';
    const hs = S.hi ? `<div class="td-h" role="group" aria-label="포진 방식"><button data-hist="0" class="${S.Bt.hist ? '' : 'on'}" title="두 군세가 마주친 방향대로 마주 섭니다">마주친 대로</button><button data-hist="1" class="${S.Bt.hist ? 'on' : ''}" title="${esc(S.hi.f.nm)} (${esc(S.hi.nm)}): 두 편이 그날의 방향과 자리에 섭니다">사적대로</button></div>` : '';
    el.innerHTML = `<div class="td-t"><b>배치</b><span class="td-long"> — ${who}. 군세를 고르고 깃발 자리를 누르거나, 노란 구역 안으로 옮기십시오(오른쪽 클릭).</span><span class="td-short"> — 군세를 고르고 깃발을 누르십시오</span></div>${hs}<div class="td-b"><button class="btn" data-a="skip">자동 전투로</button><button class="btn pri" data-a="go">전투 개시</button></div>`;
    stack();
  }
  function renderBal() {
    const ps = S.Bt.ps, es = S.Bt.es, G = S.G;
    const a = FL.strength(S.Bt, ps), b = FL.strength(S.Bt, es), tot = a + b || 1;
    const vp = G.vpHeld || [0, 0, 0], vt = G.vpTotal || 1;
    const men = s => FL.menNow(S.Bt, s);
    const side = (s, al) => `<div class="tb-s ${al}"><span class="tb-c" style="background:${S.o.col(s)}"></span><span class="tb-n">${esc(S.o.nm(s))}</span><b>${s === ps || S.o.spec ? fmtMen(men(s)) : '약 ' + fmtMen(Math.round(men(s) / 500) * 500)}</b></div>`;
    const objs = S.M.cities.map(ct => { const o = G.vpOwner ? G.vpOwner[ct.nm] : 0; return `<i title="${esc(ct.nm)} (${ct.size})" style="background:${o ? S.o.col(o) : '#5a5040'};flex:${ct.size}"></i>`; }).join('');
    $('tBal').innerHTML = `<div class="tb-row">${side(ps, 'l')}${side(es, 'r')}</div>
      <div class="tb-bar" title="전력"><i style="width:${(100 * a / tot).toFixed(1)}%;background:${S.o.col(ps)}"></i><i style="width:${(100 * b / tot).toFixed(1)}%;background:${S.o.col(es)}"></i><u></u></div>
      <div class="tb-vp" title="요지: 아군 ${vp[ps]} · 적 ${vp[es]} / ${vt}">${objs}</div>`;
  }
  function wxChip() {
    const w = S.Bt.wx; if (!w) return ''; const m = S.Bt.wm.mv, f = w.rain ? (S.CG.era === 'rt' ? (w.heavy ? '활 −50%' : '활 −25%') : w.heavy ? '화승총은 거의 쏘지 못하고, 활도 절반' : '화승총 −60%, 활 −25%') : w.snow ? '사격 −20~45%' : '', tx = [f, m < 0.97 ? `걸음 −${Math.round(100 - m * 100)}%` : '', S.Bt.see < 200 ? `보이는 거리 약 ${Math.round(S.Bt.see * M_ / 50) * 50}m` : '', w.mud > 0.4 ? '진창이라 기마 돌격이 약함' : '', w.wind > 0.4 ? '바람을 등진 활이 유리' : '', w.flood ? '강물이 불어 여울을 건너기 어려움' : ''].filter(Boolean).join(', ');
    return `<span class="ts-h ts-h2">天候</span><span class="ts-b ts-w" title="${esc(tx || '싸움에 걸림돌이 없습니다')}"><em>${w.kj}</em>${esc(w.nm)}${w.wind > 0.4 ? `<i class="wa" style="transform:rotate(${Math.round((S.Bt.wdir || 0) * 57.3)}deg)">➤</i>` : ''}</span>`;
  }
  function renderClock() { const k = clock(); $('tClk').innerHTML = `<span class="kk">${k.koku}の刻</span> ${k.hm}`; const dur = n => `${Math.floor(n / 60) ? Math.floor(n / 60) + '시간 ' : ''}${n % 60}분`; $('tSun').textContent = k.night ? `밤 · 날이 밝기까지 ${dur(k.to)} (사격이 약함)` : `해 지기까지 ${dur(k.to)} · 시간 제한 없음`; }
  function ctrIcon(u) { return `<span class="tg-c" style="--c:${unitCol(u)};--b:${shade(S.o.col(u.side), -0.35)}">${GLY[u.k] || '兵'}</span>`; }
  function bars(u) { const T = UT[u.type], o = u.org / T.org; return `<span class="bars"><i style="width:${Math.round(clamp(u.hp, 0, 100))}%"></i><i class="o" style="width:${Math.round(100 * clamp(o, 0, 1))}%;background:${o > 0.5 ? '#86c06e' : o > 0.25 ? '#e0b04a' : '#e4705b'}"></i></span>`; }
  function dirTxt(f) { if (f.auto) return '<span class="dt ai">AI</span>'; const d = f.dir; if (!d || !d.active) return ''; return d.type === 'line' ? '<span class="dt">방어선</span>' : d.type === 'plan' ? `<span class="dt off">공세${d.done ? ' 끝' : ''}</span>` : ''; }
  // 무장: 통·무·지·정, 성향, 의리, 특기
  function genBlock(c, tr, own) {
    if (!c) return '';
    const st = (k, v) => `<span class="sb"><em>${k}</em><i><u style="width:${v}%;background:${v >= 80 ? '#d9a441' : v >= 60 ? '#a9b884' : '#8a8070'}"></u></i><b>${v}</b></span>`;
    const trs = (tr || []).map(k => `<span class="trc${(c.tr || []).includes(k) ? '' : ' lent'}" title="${esc(trDesc(k))}${(c.tr || []).includes(k) ? '' : ' (휘하 장수)'}">${k} ${esc(trName(k))}</span>`).join('');
    return `<div class="ti-gen"><div class="tg-h"><b>${esc(c.ldr || '')}</b><span class="per p-${c.per}">${PERNM[c.per] || ''}</span><span class="loy${c.loy < 35 ? ' bad' : ''}" title="의리가 낮으면 형세를 관망하고, 이간에 넘어가기 쉽다">의리 ${c.loy}</span></div>
      <div class="tg-st">${st('통솔', c.t)}${st('무용', c.w)}${st('지략', c.i)}${st('정치', c.p)}</div>${trs ? `<div class="tg-tr">${trs}</div>` : ''}</div>`;
  }
  function psyRow(u) {
    const md = TAC.mood(u), nm = TAC.MOOD[md].nm, p = clamp(u.psy, -100, 100);
    const fm = TAC.FM[u.fm] || TAC.FM.yoko;
    const tags = [];
    if (u.enc >= 7) tags.push('<b class="bad">포위됨</b>'); else if (u.enc >= 5) tags.push('<b class="warn">반쯤 포위</b>');
    if (u.hid) tags.push('<b class="ok">숨음</b>'); if (u.wait) tags.push(`<b class="warn">${u.wait === 'dis' ? '의심' : '관망'}</b>`);
    if (u.pend) tags.push(`<b class="warn">전령 ${Math.max(0, u.pend.t1 - S.G.t)}분 뒤</b>`);
    if (u.dr) tags.push(u.drC > 0 ? `<b class="warn">${TAC.DR[u.drTo].nm}으로 바꾸는 중</b>` : `<b>${TAC.DR[u.dr].nm}</b>`);
    return `<div class="ti-psy"><span class="m">심리</span><span class="pbar"><i style="left:${(p + 100) / 2}%"></i></span><b class="md-${md}">${nm}</b><span class="m">진형</span><b>${fm.nm}</b>${tags.join('')}</div>`;
  }
  function stratState(k) {
    const Bt = S.Bt, ps = Bt.ps, st = Bt.st && Bt.st[ps]; if (!st) return { ok: false, n: 0, why: '' };
    if (k === 'rally') { const I = TAC.rallyInfo(Bt, ps); return { ok: I.ok && Bt.phase !== 'deploy', n: st.rally.n, why: Bt.phase === 'deploy' ? '싸움이 시작되면' : I.why || '' }; }
    if (k === 'discord') { const I = TAC.discordInfo(Bt, ps); return { ok: I.ok && Bt.phase !== 'deploy', n: st.discord.n, why: Bt.phase === 'deploy' ? '싸움이 시작되면' : I.why || '' }; }
    const used = S.G.units.filter(u => u.side === ps && !u.dead && u.hid).length; return { ok: Bt.phase === 'deploy', n: `${used}/${st.ambush.n}`, why: Bt.phase === 'deploy' ? '숲·마을 안의 부대를 고르고 정보창의 「복병」' : '배치 때만' };
  }
  function renderStrat() {
    if (!S) return; const el = $('tStrat'); if (!el) return;
    el.classList.toggle('dep', S.Bt.phase === 'deploy'); // 배치 안내 띠와 겹치지 않게
    const ks = S.Bt.phase === 'deploy' ? ['ambush', 'rally', 'discord'] : ['rally', 'discord', 'ambush'];
    el.innerHTML = `<span class="ts-h">計略</span>` + ks.map(k => { const D = TAC.STRAT[k], st = stratState(k); return `<button class="ts-b${st.ok ? '' : ' off'}${S.mode && S.mode.kind === 'discord' && k === 'discord' ? ' on' : ''}" data-st="${k}" title="${esc(D.nm)} — ${esc(D.d)}${st.why ? '\n' + esc(st.why) : ''}"><em>${D.kj}</em>${esc(D.nm)}<small>${st.n}</small></button>`; }).join('') + intelChip() + wxChip();
  }
  // 적정: 척후가 읽은 적 총대장의 작전 (읽지 못했으면 ?)
  function intelChip() {
    const I = FL.PLAN.intel(S.Bt); if (!I) return '';
    const it = S.Bt.intel && S.Bt.intel.t, m = S.Bt.hour0 * 60 + (it || 0), t = it ? ` (${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} 보고)` : ' (배치 때 척후 보고)';
    return `<span class="ts-h ts-h2">敵情</span><span class="ts-b ts-i${I.kj === '?' ? ' off' : ''}" title="${esc(I.nm)} — ${esc(I.d)}${esc(t)}"><em>${I.kj}</em>${esc(I.nm)}</span>`;
  }
  function stratClick(k) {
    const st = stratState(k);
    if (k === 'ambush') { note(S.Bt.phase === 'deploy' ? '복병: 숲이나 마을 안에 놓은 부대를 고르고, 정보창의 「복병으로 숨기기」를 누르십시오' : '복병은 배치 때만 숨길 수 있습니다'); return; }
    if (!st.ok) { note(`${TAC.STRAT[k].nm}: ${st.why || '지금은 쓸 수 없습니다'}`); return; }
    if (k === 'rally') { const why = TAC.rally(S.Bt, S.Bt.ps); if (why) note(`고무: ${why}`); }
    if (k === 'discord') { if (S.mode && S.mode.kind === 'discord') { S.mode = null; renderModeBar(); } else setMode({ kind: 'discord' }); }
    renderStrat(); renderInfo(true);
  }
  function fmChips(f) {
    const cur = f.fm || 'yoko';
    return `<div class="fm-row">${Object.entries(TAC.FM).map(([k, F]) => `<button class="fmc${cur === k ? ' on' : ''}" data-fm="${k}" data-fa="${f.id}" title="${esc(F.nm)} — ${esc(F.d)}"><em>${F.kj}</em>${esc(F.nm.replace('진', ''))}</button>`).join('')}</div>`;
  }
  // 장수 능력 한 줄: 통·무·지·정, 성향, 의리, 특기
  function statLine(c, trs) {
    if (!c) return ''; const v = (k, n) => `<span class="gv${n >= 80 ? ' hi' : n < 45 ? ' lo' : ''}">${k}<b>${n}</b></span>`;
    return `<span class="gl">${v('통', c.t)}${v('무', c.w)}${v('지', c.i)}${v('정', c.p)}<span class="gper p-${c.per}">${PERNM[c.per] || ''}</span>${trs ? `<span class="gloy${c.loy < 35 ? ' lo' : ''}">의리 ${c.loy}</span>${(c.tr || []).map(k => `<span class="gtr" title="${esc(trDesc(k))}">${k} ${esc(trName(k))}</span>`).join('')}` : ''}</span>`;
  }
  const statTxt = c => c ? `통${c.t} 무${c.w} 지${c.i} 정${c.p} ${PERNM[c.per] || ''}` : '';
  const menOfU = us => us.reduce((t, u) => t + u.men0 * Math.max(0, u.hp) / 100, 0);
  const GRIP = '<svg viewBox="0 0 10 16"><circle cx="2.5" cy="3" r="1.3"/><circle cx="7.5" cy="3" r="1.3"/><circle cx="2.5" cy="8" r="1.3"/><circle cx="7.5" cy="8" r="1.3"/><circle cx="2.5" cy="13" r="1.3"/><circle cx="7.5" cy="13" r="1.3"/></svg>';
  const canF = f => f && !f.gone && f.side === S.Bt.ps && ESIM.formUnits(S.G, f).some(u => !u.dead && (canCmd(u) || f.auto || (S.G.F.get(f.par) || {}).auto)) && !lockF(f);
  // 남이 지휘하는 아군 (동맹 군세)은 손댈 수 없다
  const lockF = f => ESIM.formUnits(S.G, f).some(u => { const a = S.CG.A.get(u.aid); return a && !S.Bt.cmdOK(a); });
  function renderOob(force) {
    if (!S) return; const el = $('tOob');
    if (DG || S.renaming || el.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;
    if (!force && performance.now() - (S.oobT || 0) < 400) return; S.oobT = performance.now();
    const dep = S.Bt.phase === 'deploy', st = el.scrollTop;
    if (!dep) S.tab = 'org';
    const tabs = dep ? `<div class="to-tabs" role="tablist"><button role="tab" data-ob="post" aria-selected="${S.tab === 'post'}">포진</button><button role="tab" data-ob="org" aria-selected="${S.tab === 'org'}">편제</button></div>` : '';
    el.innerHTML = tabs + (S.tab === 'post' ? postHTML() : orgHTML(dep)); el.scrollTop = st;
  }
  function postHTML() {
    const Bt = S.Bt, G = S.G, ps = Bt.ps, S0 = POST.slots(Bt, ps), F = G.forms.filter(f => !f.gone && f.side === ps && canF(f) && !f.auto), sel = selCmd();
    const opt = (f, on) => { const us = POST.units(Bt, f), cm = POST.cmOf(Bt, f); return `<option value="${f.id}"${on ? ' selected' : ''}>${f.kind === 'corps' ? '　' : ''}${esc(f.nm)} · ${esc(f.cmdr || '')} (${statTxt(cm)}) ${fmtMen(menOfU(us))}명</option>`; };
    const list = []; for (const a of F.filter(f => f.kind === 'army')) { list.push(a); for (const k of a.kids) { const c = G.F.get(k); if (c && F.includes(c) && a.kids.length > 1) list.push(c); } } for (const c of F) if (c.kind === 'corps' && !c.par) list.push(c);
    const L = POST.gens(Bt, ps), find = n => L.find(o => o.g.ldr === n);
    return `<p class="to-tip">${Bt.hist ? `<b>${esc(S.hi.f.nm)}, ${esc(S.hi.nm)}.</b> 깃발은 그날 장수들이 선 자리입니다. 그대로 따르거나, 다른 군세를 세워 보십시오.` : '깃발은 전열의 몫과 이름난 땅입니다. 자리마다 맡을 군세를 고르십시오.'}</p>
      <div class="to-row"><button class="btn sm" data-a="standall">${Bt.hist ? '이름대로 모두 세우기' : '자리에 모두 세우기'}</button>${sel.length ? `<span class="m">고른 ${sel.length}개 대를 아래 자리나 깃발에 세울 수 있습니다</span>` : ''}</div>`
      + S0.map(sl => { const h = POST.holder(Bt, ps, sl), hf = h && (list.includes(h) ? h : G.F.get(h.par)), who = (sl.who || []).map(n => { const o = find(n); return o ? `<b class="here">${esc(n)}</b>` : esc(n); }).join(' · ');
        return `<div class="ps" data-sl="${sl.i}"><span class="ps-k">${RK[sl.role] || '陣'}</span><div class="ps-n"><b>${esc(sl.nm)}</b><small>${POST.ROLE[sl.role] || ''}${who ? ` · 그날 ${who}` : ''}</small></div>${sel.length ? `<button class="link" data-here="${sl.i}">여기에</button>` : ''}
          <select data-slf="${sl.i}" aria-label="${esc(sl.nm)}에 세울 군세"><option value="">${hf ? '바꾸기…' : '비어 있음'}</option>${list.map(f => opt(f, f === hf)).join('')}</select>${hf ? statLine(POST.cmOf(Bt, hf)) : ''}</div>`; }).join('');
  }
  function orgHTML(dep) {
    const G = S.G, ps = S.Bt.ps, sf = selForm(), armies = G.forms.filter(f => f.kind === 'army' && f.side === ps && !f.gone), loose = G.forms.filter(f => f.kind === 'corps' && f.side === ps && !f.gone && !f.par), noF = mine().filter(u => !G.F.get(u.f));
    let h = `<div class="to-h"><b>아군 편제</b><button class="link" data-o="all">모두 고르기</button></div><p class="to-tip">손잡이를 끌어 다른 진·군에 놓으면 옮겨집니다. 이름을 두 번 누르면 고칩니다.${dep ? '' : ' 싸우는 동안에는 전령이 닿은 뒤 바뀌고, 맞붙은 부대는 흔들립니다.'}</p>`;
    const grip = (k, id, ok) => ok ? `<button class="grip" data-drag="${k}" data-id="${id}" aria-label="끌어서 옮기기">${GRIP}</button>` : '<span></span>';
    const uRow = (u, ok) => `<div class="to-u${S.sel.has(u.id) ? ' sel' : ''}${u.st === 'retreat' ? ' ret' : ''}" data-u="${u.id}">${grip('unit', u.id, ok)}${ctrIcon(u)}<span class="to-un">${esc(u.nm)}${u.gen ? ' <em>本</em>' : ''}</span><span class="to-us">${statusTxt(u)}</span>${bars(u)}</div>`;
    const lead = (f, ok) => { const cm = POST.cmOf(S.Bt, f); return `<div class="to-ld">${ok ? `<button class="ldb" data-cm="${f.id}" title="지휘할 장수를 바꿉니다">${esc(f.cmdr || '지휘 없음')} <i>▾</i></button>` : `<span class="ldb off">${esc(f.cmdr || '')}</span>`}${statLine(cm)}</div>`; };
    const cRow = c => { const cu = ESIM.formUnits(G, c); if (!cu.length) return ''; const ok = canF(c), open = S.open[c.id] !== false;
      let r = `<div class="to-c${sf === c ? ' sel' : ''}"><div class="to-ch" data-f="${c.id}">${grip('corps', c.id, ok)}<button class="car${open ? ' open' : ''}" data-tog="${c.id}" aria-label="펼치기">▸</button><b data-ren="${c.id}">${esc(c.nm)}</b><small>${fmtMen(menOfU(cu))}</small>${dirTxt(c)}<span class="to-cb">${c.auto ? '' : `<button class="link" data-dl="${c.id}" title="방어선">線</button><button class="link" data-pl="${c.id}" title="공세">攻</button>`}${TAC.pendDir(S.Bt, c) ? `<button class="link" data-rc="${c.id}" title="지시를 전하러 가던 전령을 불러들입니다">令✕</button>` : ''}</span></div>${lead(c, ok)}`;
      if (open) for (const u of cu) r += uRow(u, ok); return r + '</div>'; };
    for (const a of armies) {
      const us = ESIM.formUnits(G, a); if (!us.length) continue; const ai = us.every(u => u.ai), ok = canF(a), open = S.open[a.id] !== false;
      h += `<div class="to-a${sf === a ? ' sel' : ''}"><div class="to-ah" data-f="${a.id}">${grip('army', a.id, ok)}<span class="mon" style="background:${armyCol(ps, armyIdxOf(a))}">${esc(a.mon || (a.cmdr || '?')[0])}</span><div class="to-an"><b data-ren="${a.id}">${esc(a.nm)}</b><small>${fmtMen(menOfU(us))}명 · ${us.length}개 대</small></div>${dirTxt(a)}<button class="car${open ? ' open' : ''}" data-tog="${a.id}" aria-label="펼치기">▸</button></div>${lead(a, ok)}`;
      if (dep && !ai) h += `<div class="to-fm">${fmChips(a)}</div>`;
      else if (a.fm && a.fm !== 'yoko') h += `<div class="to-fm1">${TAC.FM[a.fm].kj} ${TAC.FM[a.fm].nm}</div>`;
      if (!ai || a.auto) h += `<div class="to-btn"><button class="link" data-dl="${a.id}">방어선</button><button class="link" data-pl="${a.id}">공세</button><button class="link" data-ai="${a.id}">${a.auto ? 'AI 끄기' : 'AI에 맡기기'}</button>${a.dir && a.dir.active ? `<button class="link" data-cl="${a.id}">지시 해제</button>` : ''}${TAC.pendDir(S.Bt, a) ? `<button class="link" data-rc="${a.id}">전령 회수</button>` : ''}</div>`;
      if (open) for (const k of a.kids) { const c = G.F.get(k); if (c && !c.gone) h += cRow(c); }
      h += `</div>`;
    }
    if (loose.length) h += `<div class="to-a">${loose.map(cRow).join('')}</div>`;
    if (noF.length) h += `<div class="to-a"><div class="to-ch"><b>편제 없는 부대</b><small>${noF.length}개</small></div>${noF.map(u => uRow(u, S.Bt.cmdOK(S.CG.A.get(u.aid) || {}))).join('')}</div>`;
    const gone = G.units.filter(u => u.dead && u.side === ps);
    if (gone.length) h += `<div class="to-gone">전장에서 사라진 부대 ${gone.length} (${gone.filter(u => u.fled).length} 달아남)</div>`;
    return h;
  }

  /* ---------------- 편제 편집: 끌어다 놓기 (「전선 사령부」의 편제 창) ---------------- */
  let DG = null;
  const dragU = id => { const u = S.G.U.get(id); if (!u || u.dead) return []; return S.sel.has(id) ? selUnits().filter(v => v.side === S.Bt.ps && S.Bt.cmdOK(S.CG.A.get(v.aid) || {})) : [u]; };
  const org = (k, ...a) => { const d = POST.org[k](S.Bt, ...a); renderOob(true); renderInfo(true); return d; };
  const after = d => d ? ` (전령이 약 ${d}분 뒤 닿습니다)` : '';
  function dropAction(src, t) {
    const G = S.G, F = src.kind === 'unit' ? null : G.F.get(src.id), us = src.kind === 'unit' ? dragU(src.id) : [], who = src.kind === 'unit' ? (us.length > 1 ? `${us.length}개 대` : us[0] && us[0].nm) : F && F.nm, no = text => ({ ok: false, text, who }), yes = (text, run) => ({ ok: true, text, who, run });
    if (!t || (src.kind === 'unit' ? !us.length : !F || F.gone)) return no('진이나 군 위에 놓으십시오');
    if (t.kind === 'f') { const T = t.f; if (lockF(T)) return no('다른 장수가 지휘하는 군세입니다');
      if (src.kind === 'unit') return T.kind === 'corps' ? (us.every(u => u.f === T.id) ? no('이미 이 진에 있습니다') : yes(`→ ${T.nm}에 편입`, () => org('transfer', us, T))) : yes(`→ ${T.nm} 아래 새 진`, () => newCorps(us, T));
      if (src.kind === 'corps') return T === F ? no('같은 진입니다') : T.kind === 'army' ? (T.id === F.par ? no('이미 이 군 소속입니다') : yes(`→ ${T.nm} 소속으로`, () => org('moveCorps', F, T))) : yes(`→ ${T.nm}에 합치기`, () => org('transfer', ESIM.formUnits(G, F), T));
      return T.kind !== 'army' || T === F ? no('군은 다른 군에만 합칠 수 있습니다') : yes(`→ ${T.nm}에 합치기`, () => org('mergeArmy', F, T)); }
    const z = t.dz;
    if (src.kind === 'unit') return z === 'newcorps' ? yes('→ 새 진 편성', () => newCorps(us, null)) : z === 'newarmy' ? yes('→ 새 군·새 진 편성', () => org('newCorps', us, null, null, f => { POST.org.newArmy(S.Bt, [f]); })) : yes('→ 편제에서 빼기', () => org('detach', us));
    if (src.kind === 'corps') return z === 'newcorps' ? no('이미 진입니다') : z === 'newarmy' ? yes('→ 새 군 편성', () => org('newArmy', [F])) : F.par ? yes('→ 독립한 진으로', () => org('moveCorps', F, null)) : no('이미 독립한 진입니다');
    return z === 'detach' ? yes('→ 군 해체 (진은 독립)', () => org('dissolve', F)) : no('여기에 놓을 수 없습니다');
  }
  // 새 진을 만들면 곧바로 지휘할 장수를 고른다
  function newCorps(us, a) { const s = S, d = org('newCorps', us, a, null, f => { if (S === s) { renderOob(true); if (S.Bt.phase === 'deploy' || S.paused) openPick(f); } }); return d; }
  function dropTarget(x, y) {
    const el = document.elementFromPoint(x, y); if (!el) return null; const dz = el.closest('[data-dz]'); if (dz) return { kind: 'dz', dz: dz.dataset.dz, el: dz };
    const r = el.closest('#tOob [data-f]'); if (r) { const f = S.G.F.get(+r.dataset.f); if (f) return { kind: 'f', f, el: r }; }
    const ur = el.closest('#tOob [data-u]'); if (ur) { const u = S.G.U.get(+ur.dataset.u), f = u && S.G.F.get(u.f); if (f) return { kind: 'f', f, el: ur }; } return null;
  }
  const unmark = () => document.querySelectorAll('#tOob .dropok, #tOob .dropbad, #tDz .dropok').forEach(n => n.classList.remove('dropok', 'dropbad'));
  $('tOob').addEventListener('pointerdown', e => { const g = e.target.closest('.grip'); if (!g || !S) return; e.preventDefault(); e.stopPropagation(); DG = { kind: g.dataset.drag, id: +g.dataset.id, x0: e.clientX, y0: e.clientY, on: false, pid: e.pointerId }; });
  window.addEventListener('pointermove', e => {
    if (!DG || !S || e.pointerId !== DG.pid) return; if (!DG.on) { if (hyp(e.clientX - DG.x0, e.clientY - DG.y0) < 6) return; DG.on = true; $('tac').classList.add('dragging'); }
    const gh = $('tGhost'), t = dropTarget(e.clientX, e.clientY), a = dropAction(DG, t); unmark(); if (t) t.el.classList.add(a.ok ? 'dropok' : 'dropbad');
    gh.innerHTML = `<b>${esc(a.who || '')}</b><span class="${t && !a.ok ? 'bad' : ''}">${esc(a.text)}</span>`; gh.hidden = false; gh.style.left = Math.min(e.clientX + 14, window.innerWidth - 270) + 'px'; gh.style.top = e.clientY + 12 + 'px'; DG.t = t;
    const b = $('tOob'), r = b.getBoundingClientRect(); if (e.clientY < r.top + 90) b.scrollTop -= 10; else if (e.clientY > r.bottom - 40) b.scrollTop += 10;
  });
  const dropEnd = e => {
    if (!DG || e.pointerId !== DG.pid) return; const d = DG, tg = S && d.on ? dropTarget(e.clientX, e.clientY) : null; DG = null; $('tac').classList.remove('dragging'); $('tGhost').hidden = true; if (!S) return; unmark();
    if (d.on && e.type === 'pointerup') { const a = dropAction(d, tg); if (a.ok) { const r = a.run(); note(`${a.who} ${a.text}${after(r)}`); } S.dropT = performance.now(); } renderOob(true);
  };
  window.addEventListener('pointerup', dropEnd); window.addEventListener('pointercancel', dropEnd);
  $('tOob').addEventListener('dblclick', e => {
    const b = e.target.closest('[data-ren]'); if (!b || !S) return; const f = S.G.F.get(+b.dataset.ren); if (!canF(f)) return;
    b.innerHTML = `<input class="rename" maxlength="30" value="${esc(f.nm)}" aria-label="새 이름">`; const inp = b.querySelector('input'); inp.focus(); inp.select(); S.renaming = true;
    const done = ok => { if (!S || !S.renaming) return; S.renaming = false; const v = inp.value.trim(); if (ok && v && v !== f.nm) { f.nm = v; f.anon = 0; } renderOob(true); renderInfo(true); };
    inp.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') done(true); else if (ev.key === 'Escape') done(false); }; inp.onblur = () => done(true); inp.onclick = ev => ev.stopPropagation();
  });
  $('tOob').addEventListener('change', e => { const t = e.target; if (!S || !t.dataset.slf) return; const sl = POST.slots(S.Bt, S.Bt.ps)[+t.dataset.slf], f = S.G.F.get(+t.value); t.blur(); if (sl && f) { selectForm(f); standAt(POST.units(S.Bt, f), sl); } else renderOob(true); });
  $('tOob').addEventListener('pointerover', e => { if (!S) return; const r = e.target.closest('[data-sl]'); S.slotHot = r ? +r.dataset.sl : null; });

  /* ---------------- 지휘할 장수 고르기 ---------------- */
  function openPick(f) { if (!f || f.gone) return; S.pick = { f: f.id, k: 't' }; renderPick(); }
  function closePick() { if (S) S.pick = null; $('tPick').hidden = true; }
  function renderPick() {
    const P = S.pick, f = P && S.G.F.get(P.f); if (!f) return closePick(); const L = POST.gens(S.Bt, S.Bt.ps).filter(o => S.Bt.cmdOK(o.a)), K = { t: '통솔', w: '무용', i: '지략', p: '정치' };
    L.sort((a, b) => b.g[P.k] - a.g[P.k]);
    const us = POST.units(S.Bt, f), d = S.Bt.phase === 'deploy' ? 0 : Math.max(0, ...us.map(u => TAC.delay(S.Bt, u)));
    $('tPick').innerHTML = `<div class="card pk"><div class="pk-h"><div><b>${esc(f.nm)}</b><small>${f.kind === 'army' ? '군 전체의 지휘' : '진의 지휘'} · ${fmtMen(menOfU(us))}명${d ? ` · 전령이 약 ${d}분 뒤 닿습니다` : ''}</small></div><button class="btn sm" data-pkx="1">닫기</button></div>
      <p class="pk-d">${f.kind === 'army' ? '통솔은 부대의 힘과 사격, 심리와 진형에 듣고, 특기는 군 전체에 듣습니다.' : '무용은 근접 싸움에, 통솔은 심리에 듣고, 성향은 싸우는 버릇을 바꿉니다.'} 이미 다른 ${f.kind === 'army' ? '군' : '진'}을 맡은 장수를 고르면 두 장수가 자리를 맞바꿉니다.</p>
      <div class="pk-s" role="group" aria-label="차례">${Object.entries(K).map(([k, n]) => `<button data-pks="${k}" class="${P.k === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="pk-l">${L.map(o => { const now = f.cmdr === o.g.ldr, at = o.posts.map(q => q.nm).join(', '); return `<button class="pk-g${now ? ' on' : ''}" data-pk="${esc(o.g.ldr)}"><span class="pk-n"><b>${esc(o.g.ldr)}</b><small>${now ? '지금 지휘' : at ? '지금 ' + esc(at) : '맡은 진 없음'}</small></span>${statLine(o.g, 1)}</button>`; }).join('')}</div></div>`;
    $('tPick').hidden = false;
  }
  function renderInfo(force) {
    if (!S) return; const el = $('tInfo');
    if (!force && performance.now() - (S.infoT || 0) < 300) return; S.infoT = performance.now();
    const us = selUnits(); const sf = selForm();
    if (!us.length) {
      const coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches;
      if (coarse) { el.innerHTML = `<div class="ti-e">${S.Bt.phase === 'deploy' ? '부대를 눌러 고른 뒤 <b>노란 구역 안을 누르면</b> 그리로 옮깁니다.' : '부대를 눌러 고른 뒤 <b>땅을 누르면 이동</b>, <b>적을 누르면 공격</b>합니다. 두 손가락으로 확대합니다. 금빛 원 밖에는 전령이 늦게 닿습니다.'}<br><span class="m">편제에서 군·진을 고르면 방어선·공세·AI 지시를 걸 수 있습니다.</span></div>`; }
      else el.innerHTML = `<div class="ti-e">${S.Bt.phase === 'deploy' ? '부대를 눌러 고르고, <b>오른쪽 클릭</b>으로 옮기십시오. <b>오른쪽으로 끌면</b> 그 선에 줄을 섭니다. 편제에서 군마다 <b>진형</b>을 고르고, 숲·마을의 부대는 <b>복병</b>으로 숨길 수 있습니다.' : '부대를 눌러 고르십시오. <b>오른쪽 클릭</b>: 이동·공격 · <b>오른쪽 끌기</b>: 전선 배치 · <b>Shift+끌기</b>: 범위 고르기<br><span class="m">금빛 원(총대장 본진) 밖의 부대에는 <b>전령</b>이 달려가 명이 늦게 닿습니다. 측면·배후를 치고, 사방을 막아 포위하십시오.</span>'}<br><span class="m">왼쪽 편제에서 군·진을 고르면 방어선·공세·AI 지시를 걸 수 있습니다.</span></div>`;
      return;
    }
    if (us.length === 1 && !sf) {
      const u = us[0], T = UT[u.type], men = u.men0 * Math.max(0, u.hp) / 100, own = u.side === S.Bt.ps;
      const g = S.M.grid[S.M.cell(u.x, u.y)]; const fc = S.M.cell(u.x, u.y), fk = S.G.fortS && S.G.fortS[fc] ? S.G.fortK[fc] : 0; const tn = FL.TERR[g & 7].nm + ((g & 8) ? ' · 길' : '') + ((g & 32) ? ' · 강' : '') + (fk ? ` · ${S.G.fortS[fc] === u.side ? '' : '적 '}${SIM.ENT[SIM.entStage(fk)].nm}` : '');
      const hm = Math.round(S.G.hgt[S.M.cell(u.x, u.y)]);
      const f = S.G.F.get(u.f), a = f && S.G.F.get(f.par);
      el.innerHTML = `<div class="ti-h">${ctrIcon(u)}<div><b>${esc(u.nm)}</b>${u.gen ? ' <span class="tg">본진</span>' : ''}<small>${esc(a ? a.nm : u.anm)} · ${esc(f ? f.nm : '')}</small></div></div>
        <div class="ti-g"><span>병력</span><b>${own ? fmtMen(men) + ' / ' + fmtMen(u.men0) : '약 ' + fmtMen(Math.round(men / 100) * 100)}</b><span>기세</span><b>${Math.round(100 * u.org / T.org)}%</b>
        <span>병종</span><b>${TYNM[u.type]}${u.rng ? ` · ${Math.round(u.rng * M_)}m` : ''}</b><span>진지</span><b>${Math.round(100 * u.ent)}%</b>
        <span>지형</span><b>${tn} · ${hm}m</b><span>보급</span><b class="${u.supLine === 0 ? 'bad' : ''}">${u.supLine === 0 ? '끊김 (포위)' : '이어짐'}</b></div>
        ${psyRow(u)}
        ${genBlock(u.cm, u.tr, own)}
        <div class="ti-st">${statusTxt(u)}${u.ai && own ? ' · AI가 지휘' : ''}</div>
        ${own && !u.ai ? `<div class="ti-b">${S.Bt.phase === 'deploy' ? `<button class="btn${u.hid ? ' on' : ''}" data-amb="${u.id}" title="${esc(TAC.canAmbush(S.Bt, u) || '숲·마을에 숨겨 두었다가 적이 다가오면 들고 일어납니다')}">${u.hid ? '복병 거두기' : '복병으로 숨기기'}</button>` : `<button class="btn" data-c="hold">멈춤 <kbd>H</kbd></button><button class="btn" data-c="cancel" title="방금 내린 명령을 되돌리거나, 가는 중인 전령을 불러들입니다">${u.pend ? '전령 회수' : '명령 취소'} <kbd>Z</kbd></button>`}<button class="btn" data-c="line">전선 배치 <kbd>L</kbd></button>${f ? `<button class="btn" data-f2="${f.id}">진 전체</button>` : ''}${a && S.Bt.phase === 'deploy' ? `<button class="btn" data-f2="${a.id}">군 전체 · 진형</button>` : ''}<button class="btn" data-nc="1" title="고른 부대를 떼어 새 진을 만들고 장수를 맡깁니다">새 진으로</button>${f && canF(f) ? `<button class="btn" data-cm="${f.id}">지휘 바꾸기</button>` : ''}</div>` : ''}
        ${!own && S.Bt.phase !== 'deploy' && stratState('discord').ok ? `<div class="ti-b"><button class="btn" data-dis="${u.id}">이간 — 성공 약 ${Math.round(100 * TAC.discordChance(S.Bt, S.Bt.ps, u.aid))}%</button></div>` : ''}`;
      return;
    }
    const own = us.filter(canCmd); const men = us.reduce((t, u) => t + u.men0 * Math.max(0, u.hp) / 100, 0);
    const title = sf ? sf.nm : `${us.length}개 부대`;
    const fo = sf && sf.side === S.Bt.ps;
    el.innerHTML = `<div class="ti-h"><span class="mon" style="background:${armyCol(us[0].side, sf ? armyIdxOf(sf) : 0)}">${sf ? esc((sf.mon || sf.cmdr || '?')[0]) : us.length}</span><div><b>${esc(title)}</b><small>${fmtMen(men)}명 · ${us.length}개 부대${sf && sf.cmdr ? ' · ' + esc(sf.cmdr) : ''}</small></div>${sf ? dirTxt(sf) : ''}</div>
      <div class="ti-list">${us.slice(0, 12).map(u => `<span data-u="${u.id}">${ctrIcon(u)}</span>`).join('')}${us.length > 12 ? `<span class="m">+${us.length - 12}</span>` : ''}</div>
      ${sf ? genBlock(sf.cm || (sf.kind === 'army' ? (us.find(u => u.gen) || us[0]).cm : us[0].cm), us[0].tr) : ''}
      ${sf && sf.kind === 'army' && fo && S.Bt.phase === 'deploy' ? `<div class="ti-fm"><span class="m">진형 — ${esc((TAC.FM[sf.fm || 'yoko']).d)}</span>${fmChips(sf)}</div>` : ''}
      ${own.length ? `<div class="ti-b"><button class="btn" data-c="hold">멈춤</button>${S.Bt.phase !== 'deploy' ? `<button class="btn" data-c="cancel">${sf && TAC.pendDir(S.Bt, sf) ? '지시 전령 회수' : '명령 취소'} <kbd>Z</kbd></button>` : ''}<button class="btn" data-c="line">전선 배치</button>${fo ? `<button class="btn" data-dl="${sf.id}">방어선</button><button class="btn" data-pl="${sf.id}">공세 목표</button><button class="btn" data-ai="${sf.id}">${sf.auto ? 'AI 끄기' : 'AI에 맡기기'}</button>${sf.dir && sf.dir.active ? `<button class="btn" data-cl="${sf.id}">지시 해제</button>` : ''}${canF(sf) ? `<button class="btn" data-cm="${sf.id}">지휘 바꾸기</button><button class="btn" data-dv="${sf.id}">해체</button>` : ''}` : `<button class="btn" data-nc="1">새 진으로</button>`}</div>` : ''}`;
    stack();
  }
  function note(msg, big) {
    const el = $('tLog'); const d = document.createElement('div'); d.className = 'tl' + (big ? ' big' : ''); d.textContent = sTxt(msg); el.prepend(d);
    while (el.children.length > 5) el.lastChild.remove();
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 600); }, big ? 7000 : 4500);
  }

  /* ---------------- 진행 ---------------- */
  function setSpeed(v) { S.speed = v; S.paused = false; if (S.Bt.phase === 'deploy') startFight(); renderSpeeds(); }
  function togglePause() { if (S.Bt.phase === 'deploy') { startFight(); return; } S.paused = !S.paused; renderSpeeds(); }
  function startFight() { closePick(); S.Bt.phase = 'fight'; S.paused = false; renderDeploy(); renderTopBtns(); renderSpeeds(); renderInfo(true); renderOob(true); renderStrat(); note('싸움이 시작됐습니다', true); }
  function stepOnce() {
    FL.tick(S.Bt);
    for (const u of S.G.units) if (u.flash > 0) u.flash -= 1;
    for (; S.evI < S.Bt.events.length; S.evI++) {
      const e = S.Bt.events[S.evI];
      if (e.kind === 'rout' && e.side !== S.Bt.ps && !e.big) continue;
      if (e.kind === 'info') continue;
      if (e.kind === 'volley' || e.kind === 'flank') { const nw = performance.now(); if (e.big || nw - (S.minorT || 0) < 3000) continue; S.minorT = nw; }
      note(e.msg, e.big || e.kind === 'gen' || e.kind === 'join' || e.kind === 'hq');
    }
    if (S.Bt.over && !S.endShown) { S.endShown = true; S.paused = true; renderSpeeds(); setTimeout(showEnd, 500); }
  }
  function loop(now) {
    if (!S) return;
    const dt = Math.min(0.25, (now - S.last) / 1000); S.last = now;
    if (!S.paused && S.Bt.phase === 'fight' && !S.Bt.over) {
      S.acc += dt * S.speed; let n = 0;
      while (S.acc >= 1 && n < 12) { S.acc -= 1; n++; stepOnce(); if (S.Bt.over) { S.acc = 0; break; } }
    }
    if (S.zt) { const z = S.zt, f = z.s / S.V.s, done = Math.abs(Math.log(f)) < 0.004 || S.ptr; zoomAt(z.x, z.y, S.ptr ? 1 : done ? f : Math.pow(f, 1 - Math.exp(-dt / 0.05))); if (done) S.zt = null; }
    // 손대지 않고 멈춰 있을 때는 초당 30장쯤만 그린다
    { const vk = S.V.s + S.V.ox * 7 + S.V.oy * 13, mv = vk !== S.vk || S.drag || S.box || S.draft; S.vk = vk; if (mv || now - (S.drT || 0) > (S.paused || S.Bt.phase === 'deploy' ? 30 : 15)) { S.drT = now; draw(now); } }
    if (now - S.hudT > 250) { S.hudT = now; renderClock(); renderBal(); }
    if (now - (S.stT || 0) > 1000) { S.stT = now; renderStrat(); }
    if (now - S.listT > 700) { S.listT = now; renderOob(); renderInfo(); }
    S.raf = requestAnimationFrame(loop);
  }
  function autoResolve() {
    S.paused = true; renderSpeeds();
    FL.runAuto(S.Bt);
    for (; S.evI < S.Bt.events.length; S.evI++) {}
    S.endShown = true; showEnd();
  }
  // 구경할 때는 아군, 적 대신 편의 이름을 쓴다
  function sTxt(m) { if (!S || !S.o.spec) return m; const a = S.o.nm(S.Bt.ps), b = S.o.nm(3 - S.Bt.ps), J = (w, x, y) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? x : y); const P = { 이: ['이', '가'], 가: ['이', '가'], 을: ['을', '를'], 를: ['을', '를'], 은: ['은', '는'], 는: ['은', '는'] }; const on = (n, j) => P[j] ? J(n, ...P[j]) : n + (j || ''); return String(m).replace('아군 AI: ', a + ': ').replace(/아군(이|을|은|의)?(?=[\s,.!「]|$)/g, (q, j) => on(a, j)).replace(/(^|\s)적(이|을|은|의)?(?=[\s,.!「]|$)/g, (q, s, j) => s + on(b, j)).replace(/(^|\s)적(장|진)/g, (q, s, j) => `${s}${b} ${j === '장' ? '장수' : '진'}`); }
  function showEnd() {
    if (!S) return;
    if (!S.applied) S.applied = FL.apply(S.Bt);
    const r = S.applied, ps = S.Bt.ps, w = r.w;
    const head = S.o.spec ? (w ? `${S.o.nm(w)}의 승리` : '승부 없음') : w === ps ? '승리' : w ? '패배' : '승부 없음';
    const rows = r.armies.slice().sort((a, b) => a.side - b.side || b.m0 - a.m0).map(x => `<tr><td><span class="dot" style="background:${S.o.col(x.side)}"></span>${esc(x.a.ldr)}</td><td>${x.side === ps || S.o.spec ? fmtMen(x.m0) : '약 ' + fmtMen(Math.round(x.m0 / 500) * 500)}</td><td>${x.side === ps || S.o.spec ? '−' + fmtMen(x.lost) : '약 −' + fmtMen(Math.round(x.lost / 100) * 100)}</td><td>${x.cap ? '항복·포로' : x.a.dead ? '흩어짐' : x.rout > 0.45 ? '패주' : x.a.bat === -1 ? '퇴각' : '전장에 남음'}</td></tr>`).join('');
    const k = clock();
    $('tEnd').innerHTML = `<div class="card"><div class="sub2">${esc(S.B.nm)} · ${k.hm}에 끝남 · ${Math.floor(S.G.t / 60)}시간 ${S.G.t % 60}분</div><h1 class="${w === ps || (w && S.o.spec) ? 'win' : w ? 'lose' : ''}">${head}</h1><p>${esc(sTxt(r.why))}</p>
      <table class="tt"><thead><tr><th>군세</th><th>처음</th><th>손실</th><th>뒤</th></tr></thead><tbody>${rows}</tbody></table>
      ${[ps, 3 - ps].map(sd => { const L = S.B.s[sd].lossD; if (!L) return ''; const f = n => sd === ps || S.o.spec ? fmtMen(Math.round(n)) : '약 ' + fmtMen(Math.round(n / 100) * 100); return `<p class="sub2"><span class="dot" style="background:${S.o.col(sd)}"></span>${[['전사', L.kia], ['부상', L.wia], ['도주', L.fled], ['포로', L.pow], ['흩어져 뒤따름', L.strag]].filter(x => x[1] >= 50).map(x => `${x[0]} ${f(x[1])}`).join(' · ')}</p>`; }).join('')}
      <div class="row"><button class="btn pri" data-a="close">전역 지도로</button></div></div>`;
    $('tEnd').hidden = false;
  }

  /* ---------------- 이벤트 연결 ---------------- */
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('pointerleave', () => { if (S) { S.hover = null; $('tTip').hidden = true; } });
  cv.addEventListener('wheel', onWheel, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => { if (S) onKey(e); });
  window.addEventListener('resize', () => { if (S) { resize(); } });
  $('tac').addEventListener('click', e => {
    if (!S) return; const b = e.target.closest('button, input, [data-u], [data-f]'); if (!b) return;
    const d = b.dataset; if (S.dropT && performance.now() - S.dropT < 60) return; if (S.renaming && b.contains(document.activeElement)) return;
    if (d.pkx) return closePick(); if (d.pks) { S.pick.k = d.pks; return renderPick(); }
    if (d.pk) { const f = S.G.F.get(S.pick.f), nm = d.pk; closePick(); if (f && f.cmdr !== nm) { const r = org('cmdr', f, nm, sw => note(`${f.nm}: ${josa(nm, '이', '가')} 지휘합니다${sw ? `. ${sw}과 자리를 맞바꿨습니다` : ''}`)); if (r) note(`${f.nm}: 지휘를 바꾸라는 명을 보냅니다${after(r)}`); renderOob(true); renderInfo(true); } return; }
    if (d.hist) { const on = d.hist === '1'; if (on === !!S.Bt.hist) return; const o = S.o, CG = S.CG, B = S.B; cancelAnimationFrame(S.raf); o.hist = on; open(CG, B, o); note(on ? `${S.hi.f.nm}의 그날 자리로 포진했습니다` : '마주친 방향대로 마주 섰습니다'); return; }
    if (d.ob) { S.tab = d.ob; renderOob(true); return; }
    if (d.a === 'standall') { POST.standAll(S.Bt, S.Bt.ps, f => canF(f) && !f.auto); note('자리마다 군세를 세웠습니다'); renderOob(true); renderInfo(true); return; }
    if (d.here) { standAt(selCmd(), POST.slots(S.Bt, S.Bt.ps)[+d.here]); return; }
    if (d.tog) { const f = +d.tog; S.open[f] = S.open[f] === false; renderOob(true); return; }
    if (d.cm) { openPick(S.G.F.get(+d.cm)); return; }
    if (d.nc) { const us = selCmd(); if (us.length) { const r = newCorps(us, null); if (r) note(`새 진을 짜라는 명을 보냅니다${after(r)}`); } return; }
    if (d.dv) { const f = S.G.F.get(+d.dv); if (f) { const r = org('dissolve', f); note(`${f.nm}: ${josa(f.kind === 'army' ? '군' : '진', '을', '를')} 풀었습니다${after(r)}`); } return; }
    if (b.classList.contains('grip')) return;
    if (d.sp) { if (d.sp === 'p') togglePause(); else setSpeed(+d.sp); return; }
    if (d.a === 'go') { startFight(); return; }
    if (d.a === 'skip') { const s = S; s.applied = null; close(); return; }
    if (d.a === 'auto') { autoResolve(); return; }
    if (d.a === 'wd') { if (!FL.withdraw(S.Bt)) { note('포위되어 물러날 수 없습니다'); return; } S.endShown = true; showEnd(); return; }
    if (d.a === 'surr') { if (!S.surrAsk) { S.surrAsk = true; note(`${S.Bt.trapWhy[S.Bt.ps]} 끝까지 싸우거나 항복할 수 있습니다. 항복하면 이 회전의 아군 군세가 모두 붙잡힙니다`); renderTopBtns(); return; } FL.surrender(S.Bt, S.Bt.ps); S.endShown = true; showEnd(); return; }
    if (d.a === 'aiall') { const on = !mine().every(u => u.ai); FL.autoAll(S.Bt, on); note(on ? '아군 전부를 AI에 맡겼습니다' : '아군을 다시 직접 지휘합니다'); renderTopBtns(); renderOob(true); renderInfo(true); return; }
    if (d.a === 'close') { close(); return; }
    if (d.a === 'oob') { S.oobOpen = !S.oobOpen; $('tac').classList.toggle('oob-open', S.oobOpen); return; }
    if (d.a === 'fit') { fit(); return; }
    if (d.m === 'cancel') { S.mode = null; S.draft = null; renderModeBar(); return; }
    if (d.o === 'all') { select(mine().filter(canCmd).map(u => u.id)); return; }
    if (d.c === 'hold') { const us = selCmd(); if (us.length && S.Bt.phase !== 'deploy') FL.cmd.hold(S.Bt, us); renderInfo(true); return; }
    if (d.c === 'cancel') { doCancel(); return; }
    if (d.c === 'line') { setMode({ kind: 'line' }); return; }
    const F = id => S.G.F.get(+id);
    if (d.dl) { const f = F(d.dl); if (f) { selectForm(f); setMode({ kind: 'dline', f: f.id }); } return; }
    if (d.pl) { const f = F(d.pl); if (f) { selectForm(f); setMode({ kind: 'plan', f: f.id }); } return; }
    if (d.ai) { const f = F(d.ai); if (f) { const on = !f.auto; f.auto = on; for (const c of (f.kind === 'army' ? f.kids.map(k => S.G.F.get(k)).filter(Boolean) : [])) c.auto = on; if (on && f.dir) OPS.clearDir(S.G, f); for (const u of ESIM.formUnits(S.G, f)) u.ai = on; note(`${f.nm}: ${on ? 'AI에 맡겼습니다' : '다시 직접 지휘합니다'}`); renderOob(true); renderInfo(true); } return; }
    if (d.rc) { const f = F(d.rc); if (f && TAC.recallDir(S.Bt, f)) note(`${f.nm}: 지시를 전하러 가던 전령을 불러들였습니다`); renderOob(true); renderInfo(true); return; }
    if (d.cl) { const f = F(d.cl); if (f) { FL.relayDir(S.Bt, f, () => { OPS.clearDir(S.G, f); for (const u of ESIM.formUnits(S.G, f)) if (u.st === 'ok') { u.path = null; u.ord = { ty: 'hold' }; } }); if (S.Bt.lastDelay) note(`${f.nm}: 지시 해제${relayTxt()}`); renderOob(true); renderInfo(true); } return; }
    if (d.fm) { const f = F(d.fa); if (f) { FL.formation(S.Bt, f, d.fm); note(`${f.nm}: ${TAC.FM[d.fm].nm} (${TAC.FM[d.fm].kj})`); renderOob(true); renderInfo(true); } return; }
    if (d.st) { stratClick(d.st); return; }
    if (d.amb) { const u = S.G.U.get(+d.amb); if (u) { const why = TAC.setAmbush(S.Bt, u, !u.hid); note(why ? `복병: ${why}` : u.hid ? `${u.nm}: 복병으로 숨겼습니다` : `${u.nm}: 복병을 거두었습니다`); renderInfo(true); renderStrat(); } return; }
    if (d.dis) { const u = S.G.U.get(+d.dis); if (u) doDiscord(u); return; }
    if (d.f2) { const f = F(d.f2); if (f) selectForm(f); return; }
    if (d.f) { const f = F(d.f); if (f) { selectForm(f); const us = ESIM.formUnits(S.G, f); if (us.length && window.innerWidth <= 760) { S.oobOpen = false; $('tac').classList.remove('oob-open'); } } return; }
    if (d.u) { const u = S.G.U.get(+d.u); if (u) { select([u.id], e.shiftKey || e.ctrlKey || e.metaKey); if (e.detail >= 2) centerOn(u.x, u.y); } return; }
    if (d.a === 'multi') { S.multi = !S.multi; b.classList.toggle('on', S.multi); return; }
  });

  return { open, close, isOpen };
})();
