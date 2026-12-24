/* ===== ui.js ===== */
/* ============================================================
   회전 사령부 화면: 이노 화풍 지도, 거점·군세 그리기, 명령, 기록
   ============================================================ */
(() => {
  'use strict';
  const { clamp, hyp, menOf } = SIM;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MAPS = {};
  let G = null, TEX = null;
  const cvT = $('cvTop'), cT = cvT.getContext('2d');
  const V = { s: 1, ox: 0, oy: 0, w: 0, h: 0, dpr: 1, minS: 0.5 };
  const UI = { gn: 0, gm: new Map(), gv: null, gvK: '', gsort: 'role', sel: 0, multi: new Set(), selP: -1, selB: 0, mode: null, speed: 3, paused: true, acc: 0, frac: 1, tab: 'army', hits: [], vis: null, preview: null, toasts: [], logI: 0, doneI: 0,
    leftDirty: true, rightDirty: true, rightKey: '', pDown: false, autoPause: false, tacAsk: true, tacOn: false, tacQ: [], diff: 1, modal: null, last: 0, hudT: 0, listT: 0, hover: null, bannerT: 0 };
  const toS = (x, y) => [x * V.s + V.ox, y * V.s + V.oy];
  const toW = (sx, sy) => [(sx - V.ox) / V.s, (sy - V.oy) / V.s];
  function ringPath(ctx, r) { ctx.moveTo(r[0] * V.s + V.ox, r[1] * V.s + V.oy); for (let k = 2; k < r.length; k += 2) ctx.lineTo(r[k] * V.s + V.ox, r[k + 1] * V.s + V.oy); ctx.closePath(); }
  function linePath(ctx, r) { ctx.moveTo(r[0] * V.s + V.ox, r[1] * V.s + V.oy); for (let k = 2; k < r.length; k += 2) ctx.lineTo(r[k] * V.s + V.ox, r[k + 1] * V.s + V.oy); }

/*INO*/
/*REALM*/

  /* ---------------- 지형 텍스처 ---------------- */
  const PAL = { sea: '#e7dcc0', open: '#e8dab0', forest: '#d2d39f', marsh: '#cdd5b3', hills: '#dccf9e', mount: '#cdc595', urban: '#dfc59c', desert: '#e8dab0', impass: '#c2b68a' };
  const hexRgb = h => { const v = parseInt(h.slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
  function buildTex(M) {
    const keys = ['open', 'forest', 'marsh', 'hills', 'mount', 'urban', 'desert', 'impass'], cols = keys.map(k => hexRgb(PAL[k])), sea = hexRgb(PAL.sea);
    const c = document.createElement('canvas'); c.width = M.gw; c.height = M.gh; const x = c.getContext('2d'); const im = x.createImageData(M.gw, M.gh);
    for (let i = 0; i < M.N; i++) { const g = M.grid[i], col = g & 64 ? sea : cols[g & 7]; im.data[i * 4] = col[0]; im.data[i * 4 + 1] = col[1]; im.data[i * 4 + 2] = col[2]; im.data[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0);
    return { terr: c, pal: PAL };
  }
  function getMap(sc) {
    const k = SIM.mapKey(sc);
    if (!MAPS[k]) { const M = SIM.mapFor(MAPDATA[sc.map], sc); M.raw = Object.assign({}, M.raw, { fortRings: [] }); MAPS[k] = M; }
    return MAPS[k];
  }

  /* ---------------- 화면 크기와 시점 ---------------- */
  function resize() {
    V.dpr = Math.min(2, window.devicePixelRatio || 1); V.w = window.innerWidth; V.h = window.innerHeight;
    for (const c of [cvT]) { c.width = Math.round(V.w * V.dpr); c.height = Math.round(V.h * V.dpr); }
    clampView(); resetBase();
  }
  function clampView() {
    if (!G) return; const M = G.M;
    V.minS = Math.min(V.w / M.W, V.h / M.H) * 0.9; V.s = clamp(V.s, V.minS, 48);
    const mw = M.W * V.s, mh = M.H * V.s, px = Math.min(380, V.w * 0.45), py = Math.min(240, V.h * 0.35);
    V.ox = clamp(V.ox, Math.min(V.w - mw, 0) - px, Math.max(V.w - mw, 0) + px);
    V.oy = clamp(V.oy, Math.min(V.h - mh, 0) - py, Math.max(V.h - mh, 0) + py);
  }
  function zoomAt(sx, sy, f) { const [wx, wy] = toW(sx, sy); V.s *= f; clampView(); V.ox = sx - wx * V.s; V.oy = sy - wy * V.s; clampView(); }
  function centerOn(x, y, s) { UI.zt = null; if (s) V.s = s; clampView(); const offX = V.w > 980 ? (300 - 350) / 2 : 0; V.ox = V.w / 2 + offX - x * V.s; V.oy = V.h / 2 + 20 - y * V.s; clampView(); }
  const REL = () => V.s / V.minS;
  // 시나리오별 첫 시점 [경도, 위도, 배율(화면 맞춤 대비)]
  const VIEW = { ok60: [136.93, 35.09, 40], kn61: [138.14, 36.58, 44], mk72: [137.62, 34.86, 14], ns75: [137.36, 34.98, 17], sz83: [136.12, 35.50, 26], nk84: [136.86, 35.20, 21], od90: [138.95, 35.60, 9], os15: [135.60, 34.75, 21],
    hn82: [134.95, 34.95, 5], sk00: [136.62, 35.24, 12], bo68: [135.68, 34.88, 12], se77: [130.75, 32.55, 1.35] };

  /* ---------------- 도우미 ---------------- */
  const sideOf = s => (G.sc.sides[s] || { nm: '중립', kj: '中立', c: '#7a6e5a', ink: '#f4ecd8' });
  const col = s => sideOf(s).c;
  function fmtMen(n) { n = Math.max(0, Math.round(n)); if (n >= 10000) return (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '만'; return n.toLocaleString(); }
  const roughMen = n => n < 1000 ? '1천 미만' : n >= 9500 ? '약 ' + Math.max(1, Math.round(n / 5000) * 0.5) + '만' : '약 ' + Math.round(n / 1000) + '천';
  const TERR = ['들판', '숲', '습지', '구릉', '산지', '마을', '모래땅', '험지'];
  const KIND = { castle: '성', town: '마을', port: '항구', pass: '길목', fort: '보루' };
  const ST = { idle: '대기', march: '행군', battle: '회전 중', rout: '패주', siege: '포위', garrison: '주둔' };
  // 양력이 없는 세계 (sc.cal === 'lunar')는 음력 날짜만 보인다
  const lunOnly = t => G.sc.cal === 'lunar' ? SIM.lunarOf(G.sc, t) : null;
  const fmtDate = t => { const L = lunOnly(t); if (L) return `${L.leap ? '윤' : ''}${L.m}월 ${L.d}일`; const d = SIM.dateOf(G.sc, t); return `${d.getUTCFullYear()}. ${d.getUTCMonth() + 1}. ${d.getUTCDate()}.`; };
  const fmtDT = t => { const d = SIM.dateOf(G.sc, t), L = lunOnly(t); return `${L ? L.m : d.getUTCMonth() + 1}/${L ? L.d : d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}시`; };
  const tod = h => h >= 4 && h < 7 ? '새벽' : h < 11 && h >= 7 ? '오전' : h >= 11 && h < 14 ? '한낮' : h >= 14 && h < 18 ? '오후' : h >= 18 && h < 21 ? '저녁' : '밤';
  const lockedA = a => SIM.locked(G, a);
  const cmdOK = a => !!a && G.player && SIM.canCmd(G, a, G.player) && !lockedA(a);
  const isMine = a => !!a && G.player && a.side === G.player;
  const ownView = s => !G.player || s === G.player;
  const selArmy = () => { const a = UI.sel ? G.A.get(UI.sel) : null; if (a && a.dead && a.merged) { UI.sel = a.merged; return G.A.get(a.merged); } return a && !a.dead ? a : null; };
  // 일괄 선택: UI.multi 에 고른 군세들, UI.sel 은 그 가운데 대표
  const group = () => { const L = []; for (const id of UI.multi) { let a = G.A.get(id); if (a && a.dead && a.merged) a = G.A.get(a.merged); if (a && !a.dead && !L.includes(a)) L.push(a); } return L; };
  const isGroup = () => UI.multi.size > 1 && group().length > 1;
  const inSel = a => a.id === UI.sel || (UI.multi.size > 1 && UI.multi.has(a.id));
  const battleOf = id => G.battles.find(B => B.id === id) || G.done.find(B => B.id === id) || null;
  const where = (x, y) => { const p = SIM.nearPlace(G, x, y, 10); if (p) return p.nm + ' 부근'; let best = null, bd = 18; for (const c of G.M.cities) { const d = hyp(c.x - x, c.y - y); if (d < bd) { bd = d; best = c; } } return best ? best.nm + ' 부근' : '들판'; };
  function stars(n) { return '★'.repeat(Math.max(0, n)) + '☆'.repeat(Math.max(0, 5 - n)); }
  // 무장 능력치 한 줄: 통솔·무용·지략·정치, 성향, 의리, 특기
  const PERNM = { bold: '용맹', calm: '침착', cautious: '신중', rash: '저돌' };
  function genLine(g, full) {
    const o = GEN.of(g.ldr, g.sk), v = (k, n) => `<span class="gv${n >= 80 ? ' hi' : n < 45 ? ' lo' : ''}" title="${k}">${k[0]}<b>${n}</b></span>`;
    const tr = o.tr.map(k => `<span class="gtr" title="${esc(GEN.TR[k].nm)} — ${esc(GEN.TR[k].d)}">${k}${full ? ' ' + esc(GEN.TR[k].nm) : ''}</span>`).join('');
    return `<span class="gl">${v('통솔', o.t)}${v('무용', o.w)}${v('지략', o.i)}${v('정치', o.p)}<span class="gper p-${o.per}" title="${esc(GEN.PER[o.per].d)}">${PERNM[o.per]}</span><span class="gloy${o.loy < 35 ? ' lo' : ''}" title="의리: 낮으면 회전에서 형세를 관망하고 이간에 넘어가기 쉽다">의리 ${o.loy}</span>${tr}</span>`;
  }
  /* ---------------- 장수: 찾기·직책·능력 막대 ---------------- */
  // 장수 객체마다 번호를 붙여 목록·카드에서 가리킨다 (편성으로 군세를 옮겨도 같은 장수)
  const gid = g => g._k || (g._k = ++UI.gn, UI.gm.set(g._k, g), g._k);
  function genWhere(g) {
    for (const a of G.armies) if (!a.dead && a.gens) { const i = a.gens.indexOf(g); if (i >= 0) return { a, i }; }
    const T = (G.genT || []).find(T => T.g === g); return T ? { T } : null;
  }
  const hasGuns = a => Object.keys(a.units).some(k => a.units[k] >= 1 && G.ut[k] && G.ut[k].ty === 'g');
  const roleList = a => GEN.ROLES.filter(r => r !== 'art' || G.era === 'bak' || G.era === 'mei' || (a && hasGuns(a)) || (a && a.gens.some(g => g.role === 'art')));
  function roleBadge(g, i) {
    if (i === 0) return '<span class="rb lead" title="군세를 이끄는 장수">將 지휘</span>';
    const R = g.role && GEN.ROLE[g.role]; return R ? `<span class="rb r-${g.role}" title="${esc(R.d)}">${R.kj} ${R.nm}</span>` : '';
  }
  const SDESC = { t: ['통솔', '전투력·사기·명령이 닿는 거리'], w: ['무용', '근접 싸움·돌격'], i: ['지략', '사격·계략·척후·적정 읽기·조략'], p: ['정치', '현지 조달·흩어진 병사 수습'] };
  function statBar(k, v, v0) {
    const c = v >= 80 ? '#d9a441' : v < 45 ? '#b0705e' : '#a99a7c';
    return `<div class="gs"><span>${SDESC[k][0]}</span><i><b style="width:${clamp(v, 0, 100)}%;background:${c}"></b>${v0 != null && v0 < v ? `<b class="base" style="width:${clamp(v0, 0, 100)}%"></b>` : ''}</i><em>${v}${v0 != null && v0 < v ? `<small>+${v - v0}</small>` : ''}</em><small class="d">${SDESC[k][1]}</small></div>`;
  }
  const st4 = (ldr, sk) => { const o = GEN.of(ldr, sk); return `통${o.t} 무${o.w} 지${o.i} 정${o.p}`; };
  const loyTxt = v => v >= 80 ? '굳건함' : v >= 55 ? '보통' : v >= 35 ? '흔들릴 수 있음' : '형세를 살핌';
  // 장수 한 줄 (목록용): 문장·이름·직책·능력 넷
  function genRowS(g, i, side, sub) {
    const o = GEN.of(g.ldr, g.sk), S = sideOf(side), n = (k, v) => `<span class="gv${v >= 80 ? ' hi' : v < 45 ? ' lo' : ''}">${k}<b>${v}</b></span>`;
    return `<div class="ar gr${UI.gv === g ? ' sel' : ''}" data-gv="${gid(g)}"><div class="mon" style="background:${S.c};color:${S.ink}">${esc(g.mon || [...g.ldr][0])}</div><div class="nm"><b>${esc(g.ldr)}${g.hq ? ' <span class="badge br">본진</span>' : ''}</b><small><span class="gst">${n('통', o.t)}${n('무', o.w)}${n('지', o.i)}${n('정', o.p)}</span>${sub ? ' · ' + sub : ''}</small></div><div>${i == null ? '' : roleBadge(g, i)}</div></div>`;
  }
  function quality(q) { return q >= 1.3 ? '정예' : q >= 1.1 ? '숙련' : q >= 0.9 ? '보통' : '약졸'; }
  function visibleXY(x, y) {
    if (!G.player) return true;
    return SIM.seesXY(G, G.player, x, y);
  }
  function computeVis() {
    if (!G.player) { UI.vis = null; return; }
    const S = new Set();
    for (const b of G.armies) {
      if (b.dead || b.side === G.player) continue;
      if (b.bat >= 0) { const B = battleOf(b.bat); if (B && B.s[G.player].ids.size) { S.add(b.id); continue; } }
      if (visibleXY(b.x, b.y)) S.add(b.id);
    }
    UI.vis = S;
    // 마지막으로 본 자리 (척후의 옛 보고): 사흘까지 흐리게 남긴다
    if (!UI.ghost || UI.ghost.G !== G) UI.ghost = { G, m: new Map() };
    for (const b of G.armies) {
      if (b.side === G.player) continue;
      if (S.has(b.id) && !b.dead && b.inPl < 0) UI.ghost.m.set(b.id, { x: b.x, y: b.y, t: G.t, men: menOf(b), side: b.side, ldr: b.ldr, dest: b.path && b.path.length ? b.path[b.path.length - 1] : -1 });
      else if (b.dead || b.inPl >= 0 && S.has(b.id)) UI.ghost.m.delete(b.id);
    }
    for (const [id, g] of UI.ghost.m) if (G.t - g.t > 72 || S.has(id)) { if (G.t - g.t > 72) UI.ghost.m.delete(id); }
  }
  const seen = a => !G.player || a.side === G.player || (UI.vis && UI.vis.has(a.id));
  const posOf = a => { const f = UI.frac; if (a.px == null || hyp(a.px - a.x, a.py - a.y) > 30) return [a.x, a.y]; return [a.px + (a.x - a.px) * f, a.py + (a.y - a.py) * f]; };
  const pathHours = a => SIM.pathHours(G, a); // 길·지형·행렬·나루를 따진 행군 시간
  function etaTxt(h, fm) { if (h < 0.5) return '곧 닿음'; const per = fm ? 16 : 12; if (h <= per) return `행군 ${Math.round(h)}시간`; return `행군 ${Math.round(h)}시간 · 약 ${Math.ceil(h / per)}일`; }

  /* ---------------- 그리기: 위층 ---------------- */
  function drawTop() {
    const c = cT; c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); c.clearRect(0, 0, V.w, V.h);
    if (!G) return;
    UI.hits = [];
    const rel = REL(), now = performance.now();
    drawWeather(c, now);
    drawGrat(c);
    rkTop(c);
    drawSupply(c, rel);
    drawWorks(c, rel);
    // 행군로
    const sel = selArmy();
    for (const a of G.armies) {
      if (a.dead || !a.path || !a.path.length || a.inPl >= 0) continue;
      if (G.player ? a.side !== G.player : !inSel(a) && rel < 2.5) continue;
      const isSel = inSel(a); const [x0, y0] = posOf(a);
      c.beginPath(); let [sx, sy] = toS(x0, y0); c.moveTo(sx, sy);
      for (const v of a.path) { const p = toS(G.M.vx[v], G.M.vy[v]); c.lineTo(p[0], p[1]); }
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.strokeStyle = 'rgba(246,240,222,.8)'; c.lineWidth = isSel ? 5 : 3.5; c.setLineDash([]); c.stroke();
      c.strokeStyle = a.st === 'rout' ? 'rgba(120,110,95,.9)' : col(a.side); c.lineWidth = isSel ? 2.6 : 1.6; c.setLineDash(isSel ? [9, 5] : [5, 5]); c.lineDashOffset = -now / 60; c.stroke(); c.setLineDash([]);
      const last = a.path[a.path.length - 1], [ex, ey] = toS(G.M.vx[last], G.M.vy[last]);
      c.fillStyle = col(a.side); c.beginPath(); c.arc(ex, ey, isSel ? 4.5 : 3, 0, 6.283); c.fill(); c.strokeStyle = '#f6f0de'; c.lineWidth = 1.2; c.stroke();
    }
    // 미리보기
    if (UI.preview && UI.mode === 'move' && sel) {
      const P = UI.preview; c.beginPath();
      P.pts.forEach((v, i) => { const [x, y] = toS(G.M.vx[v], G.M.vy[v]); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.strokeStyle = 'rgba(30,24,16,.55)'; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#d3a34a'; c.lineWidth = 2.6; c.setLineDash([8, 5]); c.stroke(); c.setLineDash([]);
      const lv = P.pts[P.pts.length - 1]; if (lv != null) { const [x, y] = toS(G.M.vx[lv], G.M.vy[lv]); pill(c, x, y - 16, P.label, '#d3a34a', '#1d1406'); }
    }
    drawPlaces(c, rel, now);
    // 회전
    for (const B of G.battles) {
      if (G.player && !B.s[G.player].ids.size && !visibleXY(B.x, B.y)) continue;
      const [sx, sy] = toS(B.x, B.y); if (sx < -40 || sy < -40 || sx > V.w + 40 || sy > V.h + 40) continue;
      const pulse = 0.5 + 0.5 * Math.sin(now / 260);
      c.fillStyle = `rgba(190,50,30,${0.18 + 0.15 * pulse})`; c.beginPath(); c.arc(sx, sy, 24 + 5 * pulse, 0, 6.283); c.fill();
      c.fillStyle = 'rgba(122,30,20,.95)'; c.beginPath(); c.arc(sx, sy, 13, 0, 6.283); c.fill(); c.strokeStyle = '#f2e3c0'; c.lineWidth = 1.4; c.stroke();
      c.strokeStyle = '#f6ead0'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath();
      c.moveTo(sx - 6, sy + 6); c.lineTo(sx + 6, sy - 6); c.moveTo(sx + 6, sy + 6); c.lineTo(sx - 6, sy - 6);
      c.moveTo(sx - 6.5, sy + 2.5); c.lineTo(sx - 2.5, sy + 6.5); c.moveTo(sx + 6.5, sy + 2.5); c.lineTo(sx + 2.5, sy + 6.5); c.stroke();
      if (rel > 1.6 || B.id === UI.selB) { c.font = `700 12px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'bottom'; halo(c, B.nm, sx, sy - 17, '#7a1e14'); }
      UI.hits.push({ t: 'battle', id: B.id, x: sx, y: sy, r: 16 });
    }
    drawGhosts(c);
    drawArmies(c, rel, now, sel);
    drawHunger(c);
    drawPend(c);
    if (UI.box) { const B = UI.box; c.fillStyle = 'rgba(211,163,74,.12)'; c.strokeStyle = '#d3a34a'; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.fillRect(Math.min(B.x0, B.x1), Math.min(B.y0, B.y1), Math.abs(B.x1 - B.x0), Math.abs(B.y1 - B.y0)); c.strokeRect(Math.min(B.x0, B.x1), Math.min(B.y0, B.y1), Math.abs(B.x1 - B.x0), Math.abs(B.y1 - B.y0)); c.setLineDash([]); }
  }
  /* ---------------- 진지 ---------------- */
  // 목책: 반원 말뚝 · 토루: 두 겹 · 진성: 네모난 흙담과 해자
  function entGlyph(c, st, al) {
    c.save(); c.globalAlpha *= al;
    if (st >= 3) { c.strokeStyle = 'rgba(60,96,124,.8)'; c.lineWidth = 2; c.strokeRect(-15, -3, 30, 15); c.strokeStyle = 'rgba(96,66,34,.95)'; c.lineWidth = 3; c.strokeRect(-12, -1, 24, 11); }
    else {
      c.strokeStyle = 'rgba(90,62,34,.95)'; c.lineWidth = st >= 2 ? 3.2 : 2.2; c.beginPath(); c.arc(0, 6, 12, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      if (st >= 2) { c.lineWidth = 1.6; c.beginPath(); c.arc(0, 6, 15.5, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); }
    }
    c.strokeStyle = '#3c2a16'; c.lineWidth = 1.2; c.beginPath();
    for (let k = 0; k <= 6; k++) { const an = Math.PI * (1.08 + k * 0.14), r = st >= 3 ? 0 : 12; if (st >= 3) { const x = -12 + k * 4; c.moveTo(x, -1); c.lineTo(x, -5); } else { const x = Math.cos(an) * r, y = 6 + Math.sin(an) * r; c.moveTo(x, y); c.lineTo(x * 1.25, 6 + (y - 6) * 1.25); } }
    c.stroke(); c.restore();
  }
  function drawWorks(c, rel) {
    if (!G.works || !G.works.length) return;
    for (const w of G.works) {
      if (G.player && w.side !== G.player && !visibleXY(w.x, w.y)) continue;
      if (G.armies.some(a => !a.dead && a.inPl < 0 && hyp(a.x - w.x, a.y - w.y) < 2.5)) continue; // 들어가 있으면 군세 쪽에 그린다
      const [x, y] = toS(w.x, w.y); if (x < -30 || y < -30 || x > V.w + 30 || y > V.h + 30) continue;
      const st = SIM.entStage(w.lvl);
      c.save(); c.translate(x, y); entGlyph(c, st, 0.75); c.restore();
      if (rel > 2.4) { c.font = `600 10.5px 'IBM Plex Sans KR', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'top'; halo(c, `버려진 ${SIM.ENT[st].nm}`, x, y + 12, '#5a3e22', 2.5); }
      UI.hits.push({ t: 'work', id: w.id, x, y: y + 4, r: 12 });
    }
  }

  /* ---------------- 날씨 ---------------- */
  // 비구름·눈구름·안개를 옅게 얹는다. 칸 40km 자료를 부드럽게 늘려 그리고, 빗줄기는 화면에 보이는 칸에만
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function wxCanvas() {
    const F = G.wf; if (!F || G.wxFix) return null; if (UI.wxC && UI.wxC.G === G && UI.wxC.t === G.t) return UI.wxC;
    const C = UI.wxC && UI.wxC.G === G ? UI.wxC : { G, cv: document.createElement('canvas') }; C.t = G.t; C.cv.width = F.nx; C.cv.height = F.ny; C.on = [];
    const x = C.cv.getContext('2d'), im = x.createImageData(F.nx, F.ny);
    for (let j = 0; j < F.ny; j++) for (let i = 0; i < F.nx; i++) { const w = SIM.wxAt(G, (i + 0.5) * SIM.WC, (j + 0.5) * SIM.WC), k = (j * F.nx + i) * 4, a = w.snow ? 0.3 + 0.35 * w.lv : w.rain ? 0.22 + 0.4 * w.lv : w.fog > 0.2 ? 0.5 * w.fog : 0, q = w.snow ? [244, 246, 250] : w.rain ? [66, 82, 104] : [232, 230, 220]; im.data[k] = q[0]; im.data[k + 1] = q[1]; im.data[k + 2] = q[2]; im.data[k + 3] = Math.round(255 * a); if (w.rain || w.snow) C.on.push([i, j, w]); }
    x.putImageData(im, 0, 0); { const u = C.up || (C.up = document.createElement('canvas')); u.width = F.nx * 8; u.height = F.ny * 8; const q = u.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(C.cv, 0, 0, u.width, u.height); } return (UI.wxC = C);
  }
  // 바탕 위에 까는 층: 캔버스를 CSS 로만 옮긴다
  function layerCv(cv, z) { if (!cv.parentNode) { cv.style.zIndex = z; $('cvBase').appendChild(cv); } return cv; }
  const setTf = (cv, tf) => { if (cv._tf !== tf) { cv._tf = tf; cv.style.transform = tf; } };
  const DROP = new Map();
  function dropCv(w) { // 빗방울 한 줄기 (미리 그려 두고 찍는다)
    const q = Math.round(Math.cos(w.wa) * w.wind * 5), key = `${w.snow ? 's' : w.heavy ? 'h' : 'r'}${q}:${V.dpr}`; let d = DROP.get(key); if (d) return d;
    const L = w.heavy ? 9 : 6, dx = q / 5 * L, W = w.snow ? 4 : Math.abs(dx) + 2, H = w.snow ? 4 : L + 2, cv = document.createElement('canvas'); cv.width = Math.ceil(W * V.dpr); cv.height = Math.ceil(H * V.dpr); const x = cv.getContext('2d'); x.scale(V.dpr, V.dpr);
    if (w.snow) { x.fillStyle = 'rgba(255,255,255,.9)'; x.arc(2, 2, 1.3, 0, 6.283); x.fill(); }
    else { x.strokeStyle = w.heavy ? 'rgba(30,48,78,.6)' : 'rgba(44,64,94,.42)'; x.lineCap = 'round'; x.moveTo(1 + Math.max(0, -dx), 1); x.lineTo(1 + Math.max(0, dx), 1 + L); x.stroke(); }
    d = { cv, w: cv.width / V.dpr, h: cv.height / V.dpr }; DROP.set(key, d); return d;
  }
  function drawWeather(c, now) {
    const C = UI.wxOff ? null : wxCanvas(), old = UI.wxEl; if (old && (!C || old !== C.up)) { old.remove(); UI.wxEl = null; } if (!C) return;
    const z = SIM.WC * V.s, t = calm ? 0 : now / 1000, u = layerCv(C.up, 3); UI.wxEl = u; u.style.width = u.width + 'px'; u.style.height = u.height + 'px'; setTf(u, `translate(${V.ox}px,${V.oy}px) scale(${z / 8})`);
    let n = 0;
    for (const [i, j, w] of C.on) { const x0 = V.ox + i * z, y0 = V.oy + j * z; if (x0 > V.w || y0 > V.h || x0 + z < 0 || y0 + z < 0 || n > 900) continue; const m = Math.min(90, Math.ceil(z * z / (w.heavy ? 900 : 1700))), d = dropCv(w), sp = w.snow ? 0.09 : 0.9;
      for (let k = 0; k < m; k++) { const x = x0 + ((k * 0.618 + i * 0.37 + j * 0.713) % 1) * z, y = y0 + ((k * 0.755 + j * 0.53 + i * 0.291 + t * sp) % 1) * z; if (x < -12 || y < -12 || x > V.w || y > V.h) continue; n++; c.drawImage(d.cv, x, y, d.w, d.h); } }
  }
  const wxNm = w => w.nm.split(' · ')[0];
  const wxLine = (x, y) => { const L = [[0, '지금'], [12, '반나절 뒤'], [24, '하루 뒤']].map(([h, n]) => [n, SIM.wxCast(G, x, y, h)]); return L.map(([n, w], i) => `${i ? `<small class="sub2">${n}</small> ` : ''}<b>${esc(i ? wxNm(w) : w.nm)}</b>`).join(' → '); };
  function wxEff(w) {
    const o = []; if (w.snow) o.push(w.heavy ? '눈보라: 산길 걸음 절반 아래, 고갯길은 거의 막힘' : '눈: 산길 걸음 −40~55%'); else if (w.rain) o.push(w.heavy ? '큰비: 걸음 −30~40%' : '비: 걸음 −16~24%'); else if (w.mud > 0.4) o.push('진창: 걸음 −8~13%');
    if (w.flood) o.push('강물이 불어 나루에서 하루를 기다림'); if (w.fog > 0.3 || w.heavy) o.push('척후의 눈이 어두움'); if (w.wind > 0.6) o.push('강풍: 배가 뜨지 못함'); return o.join('. ');
  }
  /* ---------------- 보급선 보기 ---------------- */
  function supSide() { return G.player || (selArmy() || {}).side || 1; }
  function toggleSup() { UI.supOv = !UI.supOv; $('bSup').classList.toggle('on', UI.supOv); supLegend(); }
  // 보급이 닿는 범위: 수송 날수로 띠를 나눈다 (1.5일 안 · 3일 안 · 끝자락). 적에게 끊긴 길은 붉은 점선
  function supPaths(side) {
    const R = G.supR && G.supR[side]; if (!R) return null;
    if (UI.supC && UI.supC.G === G && UI.supC.t === R.t && UI.supC.side === side) return UI.supC;
    const A = G.adj, M = G.M, X = R.max || SIM.SUP_DAYS, bk = [new Path2D(), new Path2D(), new Path2D()], cut = new Path2D();
    for (let u = 0; u < M.nv; u++) for (let k = A.st[u]; k < A.st[u + 1]; k++) {
      const v = A.to[k]; if (v < u || A.cls[k] >= 5) continue;
      const du = R.dist[u], dv = R.dist[v];
      if (du <= X && dv <= X) { const d = Math.max(du, dv), b = d < 1.5 ? 0 : d < 3 ? 1 : 2; bk[b].moveTo(M.vx[u], M.vy[u]); bk[b].lineTo(M.vx[v], M.vy[v]); }
      else if (R.dist0[u] <= X && R.dist0[v] <= X) { cut.moveTo(M.vx[u], M.vy[u]); cut.lineTo(M.vx[v], M.vy[v]); }
    }
    // 물길: 배가 닿는 수운 구간 (이웃 포구끼리만 그린다)
    const water = new Path2D(), wn = [];
    A.wi.forEach((i, k) => { if (i < 0 || !(A.msk[k] & side * 4)) return; const W = A.wl[i]; if (W.legs.length > 1 || A.to[k] !== W.ch.v[W.j]) return; const a = W.ch.v[W.i], b = W.ch.v[W.j]; if (!(R.dist[a] <= X && R.dist[b] <= X) || (W.ch.k === 'l' && Math.abs(W.i - W.j) > 1)) return;
      const P = SIM.legPts(G, k); P.forEach((p, j) => (j ? water.lineTo(p[0], p[1]) : water.moveTo(p[0], p[1]))); if (!wn.some(q => q.nm === W.ch.nm && hyp(q.x - P[P.length >> 1][0], q.y - P[P.length >> 1][1]) < 120)) wn.push({ nm: W.ch.nm, x: P[P.length >> 1][0], y: P[P.length >> 1][1] }); });
    UI.supC = { G, t: R.t, side, bk, cut, water, wn }; return UI.supC;
  }
  // 수송로: 거점에서 군세까지 실제로 병량이 지나는 길 (굵기 ∝ 하루 나르는 양)
  function supRoutesOf(side) {
    const out = [];
    for (const a of G.armies) {
      if (a.dead || a.side !== side || a.inPl >= 0 || !a.supT) continue;
      for (const r of a.supT.routes || []) if (r.got > 1) out.push({ a, r });
    }
    return out;
  }
  // 산길·고개: 확대하면 길 위에 덧그린다 (행군이 느리고 큰 군세가 막히는 곳). 고개 마루에는 峠
  function roadKinds() {
    if (UI.rkC && UI.rkC.G === G) return UI.rkC;
    const A = G.adj, M = G.M, hill = [], pass = [], tops = [];
    for (let u = 0; u < M.nv; u++) for (let k = A.st[u]; k < A.st[u + 1]; k++) {
      const v = A.to[k]; if (v < u || A.cls[k] > 2 || !A.ter[k]) continue;
      const P = A.ter[k] === 2 ? pass : hill; P.push(M.vx[u], M.vy[u], M.vx[v], M.vy[v]);
    }
    for (let u = 0; u < M.nv; u++) {
      let n = 0, top = true; for (let k = A.st[u]; k < A.st[u + 1]; k++) { if (A.cls[k] > 2) continue; if (A.ter[k] === 2) n++; if (M.ve[A.to[k]] > M.ve[u]) top = false; }
      if (n >= 2 && top && M.ve[u] >= 500 && !tops.some(t => hyp(t[0] - M.vx[u], t[1] - M.vy[u]) < 12)) tops.push([M.vx[u], M.vy[u], M.ve[u]]);
    }
    return (UI.rkC = { G, hill, pass, tops });
  }
  function drawRoadKinds(c, rel) {
    const R = roadKinds();
    if (rel < 6) return;
    c.save(); c.font = `700 11px 'Shippori Mincho', serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [x, y, z] of R.tops) { const [sx, sy] = toS(x, y); if (sx < -20 || sy < -20 || sx > V.w + 20 || sy > V.h + 20) continue; halo(c, '峠', sx, sy - 9, '#8f2a1a', 3); if (rel >= 9) { c.font = `600 9.5px 'IBM Plex Mono', monospace`; halo(c, z + 'm', sx, sy + 9, '#6b3a22', 2.5); c.font = `700 11px 'Shippori Mincho', serif`; } }
    c.restore();
  }
  // 보급망은 시간·고른 군세·배율이 바뀔 때만 넉넉한 판에 그려 두고, 끄는 동안에는 판을 옮겨 찍는다
  function drawSupply(c, rel) {
    if (!UI.supOv) { if (UI.supP) UI.supP.cv.style.display = 'none'; return; } const now = performance.now(), key = [G.t, supSide(), UI.sel, G.supR && G.supR[supSide()] && G.supR[supSide()].t].join(), L = UI.supP || (UI.supP = { cv: document.createElement('canvas') });
    if (L.zs !== V.s) { L.zs = V.s; L.zt = now; }
    const v = L.v, k = v ? V.s / v.s : 0, x = v ? V.ox - v.ox * k : 0, y = v ? V.oy - v.oy * k : 0, bare = !v || x > 0 || y > 0 || x + v.w * k < V.w || y + v.h * k < V.h;
    if (!v || L.G !== G || L.key !== key || L.vw !== V.w || L.vh !== V.h || (k === 1 ? bare : now - L.zt > 110)) {
      const m = margin() * 0.7, mx = Math.round(V.w * m), my = Math.round(V.h * m), nv = { s: V.s, ox: V.ox + mx, oy: V.oy + my, w: V.w + 2 * mx, h: V.h + 2 * my }; L.v = nv; L.G = G; L.key = key; L.vw = V.w; L.vh = V.h;
      const W = Math.round(nv.w * V.dpr), H = Math.round(nv.h * V.dpr); if (L.cv.width !== W || L.cv.height !== H) { L.cv.width = W; L.cv.height = H; }
      const q = L.cv.getContext('2d'); q.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); q.clearRect(0, 0, nv.w, nv.h); withView(nv, () => paintSupply(q, rel)); L.cv.style.width = nv.w + 'px'; L.cv.style.height = nv.h + 'px';
    }
    const p = L.v, kk = V.s / p.s; layerCv(L.cv, 4).style.display = 'block'; setTf(L.cv, `translate(${V.ox - p.ox * kk}px,${V.oy - p.oy * kk}px) scale(${kk})`);
  }
  function paintSupply(c, rel) {
    const side = supSide(), P = supPaths(side); if (!P) return;
    c.save(); c.setTransform(V.dpr * V.s, 0, 0, V.dpr * V.s, V.dpr * V.ox, V.dpr * V.oy);
    const lw = px => px / V.s; c.lineCap = 'round'; c.lineJoin = 'round';
    const cols = ['rgba(46,128,62,.55)', 'rgba(118,150,52,.5)', 'rgba(196,150,44,.5)'];
    for (let b = 2; b >= 0; b--) { c.strokeStyle = cols[b]; c.lineWidth = lw(4.5 - b * 0.8); c.stroke(P.bk[b]); }
    c.setLineDash([lw(7), lw(5)]); c.strokeStyle = 'rgba(178,44,32,.9)'; c.lineWidth = lw(3); c.stroke(P.cut); c.setLineDash([]);
    c.strokeStyle = 'rgba(40,104,150,.55)'; c.lineWidth = lw(2.4); c.setLineDash([lw(3), lw(5)]); c.stroke(P.water); c.setLineDash([]);
    // 실제 수송로
    const sel = selArmy();
    for (const { a, r } of supRoutesOf(side)) {
      const hot = sel && sel.id === a.id, w = 1.6 + 5.5 * Math.sqrt(Math.min(1, r.got / 40000));
      for (const g of SIM.routeSegs(G, r)) {
      const pth = new Path2D(); g.p.forEach((p, i) => (i ? pth.lineTo(p[0], p[1]) : pth.moveTo(p[0], p[1])));
      c.strokeStyle = 'rgba(246,240,222,.85)'; c.lineWidth = lw(w + 3); c.stroke(pth);
      c.strokeStyle = g.w ? (hot ? '#1d5f8f' : 'rgba(29,95,143,.92)') : r.eff >= 0.7 ? (hot ? '#1f6b30' : 'rgba(31,107,48,.9)') : r.eff >= 0.45 ? 'rgba(150,120,30,.92)' : 'rgba(170,70,30,.92)';
      c.setLineDash(hot ? [] : [lw(10), lw(4)]); c.lineWidth = lw(w); c.stroke(pth); c.setLineDash([]);
      }
    }
    c.restore();
    if (rel > 3) { c.font = `600 11px 'IBM Plex Sans KR', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const q of P.wn) { const [x, y] = toS(q.x, q.y); if (x > -40 && y > -20 && x < V.w + 40 && y < V.h + 20) halo(c, q.nm, x, y - 9, '#24587f', 2.8); } }
    // 보급 거점: 하루 산출과 남은 몫
    // 적 성이 누르는 둘레: 지나는 수송이 습격당한다
    for (const p of G.places) {
      const g = SIM.castleGrip(G, p, side); if (!g || g.q < 0.004 || (G.player && !visibleXY(p.x, p.y) && p.side === G.player)) continue; const [x, y] = toS(p.x, p.y), r = g.r * V.s; if (x < -r || y < -r || x > V.w + r || y > V.h + r) continue;
      c.save(); c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fillStyle = `rgba(178,44,32,${clamp(0.06 + g.q * 2, 0.06, 0.24)})`; c.fill(); c.strokeStyle = 'rgba(150,34,24,.75)'; c.lineWidth = 1.4; c.setLineDash([5, 4]); c.stroke(); c.restore();
    }
    const F = G.supFlow && G.supFlow[side];
    for (const p of G.places) {
      if (p.side !== side || !SIM.SUP_OUT[p.kind]) continue;
      const [x, y] = toS(p.x, p.y); if (x < -30 || y < -30 || x > V.w + 30 || y > V.h + 30) continue;
      const out = SIM.supOut(G, p), left = F && F.left.has(p.id) ? F.left.get(p.id) : out, used = out > 0 ? 1 - left / out : 0;
      c.save(); c.translate(x + 14, y - 14);
      c.fillStyle = p.sg ? '#7b2a20' : used > 0.95 ? '#a8671e' : '#2e6b3a'; c.strokeStyle = '#f6f0de'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 8.5, 0, 6.283); c.fill(); c.stroke();
      if (!p.sg && used > 0.02) { c.strokeStyle = '#f2c94c'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, 11, -1.571, -1.571 + 6.283 * Math.min(1, used)); c.stroke(); }
      c.fillStyle = '#f6f0de'; c.font = `800 10px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('糧', 0, 0.5);
      if (p.sg) { c.strokeStyle = '#f6f0de'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-6, -6); c.lineTo(6, 6); c.stroke(); }
      if (rel > 2.2) { c.font = `600 10.5px 'IBM Plex Sans KR', sans-serif`; c.textAlign = 'left'; halo(c, p.sg ? '포위됨' : out <= 0 ? '아직 못 거둠' : `${fmtMan(out)}/일${used > 0.02 ? ` · ${Math.round(used * 100)}% 씀` : ''}`, 13, 1, p.sg ? '#7b2a20' : '#2e6b3a', 2.5); }
      c.restore();
    }
  }
  const fmtMan = n => (n >= 10000 ? (n / 10000).toFixed(n >= 100000 ? 0 : 1) + '만' : fmtMen(Math.round(n / 100) * 100)) + '명분';
  // 보급선 밖의 아군: 깃발 옆에 남은 병량
  // 시야 밖으로 사라진 적: 마지막으로 본 자리에 흐린 깃발과 몇 시간 전 보고인지
  function drawGhosts(c) {
    if (!G.player || !UI.ghost || UI.ghost.G !== G) return;
    for (const [id, g] of UI.ghost.m) {
      if (UI.vis && UI.vis.has(id)) continue; const b = G.A.get(id); if (b && b.dead) continue;
      const [x, y] = toS(g.x, g.y); if (x < -30 || y < -30 || x > V.w + 30 || y > V.h + 30) continue;
      const age = G.t - g.t; c.save(); c.globalAlpha = clamp(0.75 - age / 110, 0.2, 0.7);
      c.strokeStyle = sideOf(g.side).c; c.setLineDash([3, 3]); c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 10, 0, 6.283); c.stroke(); c.setLineDash([]);
      c.fillStyle = sideOf(g.side).c; c.font = `700 11px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x, y + 0.5);
      if (g.dest >= 0 && age < 36) { const [dx, dy] = toS(G.M.vx[g.dest], G.M.vy[g.dest]); const L = Math.hypot(dx - x, dy - y); if (L > 14) { const ux = (dx - x) / L, uy = (dy - y) / L; c.beginPath(); c.moveTo(x + ux * 12, y + uy * 12); c.lineTo(x + ux * 28, y + uy * 28); c.stroke(); } }
      c.font = `600 10px 'IBM Plex Sans KR', sans-serif`; halo(c, `${roughMen(g.men)} · ${age < 1 ? '방금' : age + '시간 전'}`, x, y + 17, '#4b4032', 2.5);
      c.restore();
    }
  }
  // 전령이 가는 중인 아군: 깃발 위에 傳과 남은 시간
  function drawPend(c) {
    if (!G.player || !G.pendO) return;
    for (const q of G.pendO) {
      const a = G.A.get(q.id); if (!a || a.dead || a.side !== G.player) continue;
      const [x0, y0] = posOf(a), [x, y] = toS(x0, y0); if (x < -30 || y < -30 || x > V.w + 30 || y > V.h + 30) continue;
      const t = `傳 ${Math.max(1, q.at - G.t)}h`; c.font = `700 10.5px 'IBM Plex Sans KR', sans-serif`; const w = c.measureText(t).width + 10;
      c.fillStyle = '#3d5a80'; rr(c, x + 9, y - 22, w, 15, 4); c.fill(); c.fillStyle = '#fbf3e0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x + 9 + w / 2, y - 14.5);
    }
  }
  function drawHunger(c) {
    const side = G.player; if (!side) return;
    for (const a of G.armies) {
      if (a.dead || a.side !== side || a.inPl >= 0 || a.fedY !== false) continue;
      const [x0, y0] = posOf(a), [x, y] = toS(x0, y0); if (x < -30 || y < -30 || x > V.w + 30 || y > V.h + 30) continue;
      const t = a.food <= 0 ? '糧 0' : `糧 ${Math.floor(a.food)}`;
      c.font = `700 10.5px 'IBM Plex Sans KR', sans-serif`; const w = c.measureText(t).width + 10;
      c.fillStyle = a.food <= 3 ? '#9b2c20' : '#a8671e'; rr(c, x - w - 9, y - 6, w, 15, 4); c.fill();
      c.fillStyle = '#fbf3e0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x - w / 2 - 9, y + 1.5);
    }
  }
  function supLegend() {
    const el = $('supLg'); if (!UI.supOv || !G) { el.hidden = true; return; }
    const side = supSide(), out = G.armies.filter(a => !a.dead && a.side === side && a.inPl < 0 && a.fedY === false);
    const sg = G.places.filter(p => p.side === side && p.sg).length;
    el.innerHTML = `<span><b>${esc(sideOf(side).nm)} 보급망</b></span><span><i style="border-color:#2e803e"></i>수송 1.5일 안</span><span><i style="border-color:#76963a"></i>3일 안</span><span><i style="border-color:#c4962c"></i>끝자락 (4.5일)</span><span><i style="border-color:#b22c20;border-top-style:dashed"></i>적에게 끊긴 길</span><span><i style="border-color:#96221a;border-top-style:dotted"></i>적 성이 수송을 습격하는 둘레</span><span><i style="border-color:#1f6b30;border-top-width:6px"></i>수송로 (굵기 = 나르는 양)</span><span><i style="border-color:#1d5f8f;border-top-width:5px"></i>배로 나르는 구간</span><span>糧 거점 · 하루 산출과 쓴 몫</span><span>보급선 밖 군세 <b>${out.length}</b>${sg ? ` · 포위된 성 <b>${sg}</b>` : ''}</span>`;
    el.hidden = false;
  }
  function halo(c, txt, x, y, fill, w) { c.lineWidth = w || 3; c.lineJoin = 'round'; c.strokeStyle = 'rgba(246,240,222,.92)'; c.strokeText(txt, x, y); c.fillStyle = fill; c.fillText(txt, x, y); }
  function pill(c, x, y, txt, bg, fg) {
    c.font = `600 11px 'IBM Plex Sans KR', sans-serif`; const w = c.measureText(txt).width + 12;
    c.fillStyle = bg; rr(c, x - w / 2, y - 9, w, 18, 9); c.fill(); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x, y + 0.5);
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawCities(c, rel) {
    if (rel < 3.2) return;
    const M = G.M; c.font = `500 11px 'IBM Plex Sans KR', sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
    for (const ct of M.cities) {
      const [sx, sy] = toS(ct.x, ct.y); if (sx < -20 || sy < -20 || sx > V.w + 20 || sy > V.h + 20) continue;
      if (G.places.some(p => hyp(p.x - ct.x, p.y - ct.y) < 3)) continue;
      if (ct.size < 2 && rel < 6) continue;
      c.fillStyle = '#3a3226'; c.fillRect(sx - 1.8, sy - 1.8, 3.6, 3.6);
      halo(c, ct.nm, sx + 5, sy, '#4a4033', 2.5);
    }
  }
  function castleGlyph(c, sx, sy, r, fill) {
    c.lineJoin = 'miter';
    // 돌담
    c.fillStyle = '#d6c8a4'; c.strokeStyle = '#2f271c'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(sx - r, sy + r * 0.55); c.lineTo(sx + r, sy + r * 0.55); c.lineTo(sx + r * 0.78, sy - r * 0.05); c.lineTo(sx - r * 0.78, sy - r * 0.05); c.closePath(); c.fill(); c.stroke();
    // 천수각
    c.fillStyle = fill; c.fillRect(sx - r * 0.5, sy - r * 0.62, r, r * 0.57); c.strokeRect(sx - r * 0.5, sy - r * 0.62, r, r * 0.57);
    c.fillStyle = '#2a2219'; c.beginPath(); c.moveTo(sx - r * 0.82, sy - r * 0.55); c.lineTo(sx + r * 0.82, sy - r * 0.55); c.lineTo(sx + r * 0.3, sy - r * 0.95); c.lineTo(sx - r * 0.3, sy - r * 0.95); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(sx - r * 0.55, sy - r * 0.95); c.lineTo(sx + r * 0.55, sy - r * 0.95); c.lineTo(sx, sy - r * 1.3); c.closePath(); c.fill();
  }
  function drawPlaces(c, rel, now) {
    const selP = UI.selP, boxes = [], AMK = aimMarks();
    const pri = p => (p.id === selP ? 1000 : 0) + (p.sg ? 200 : 0) + (p.big ? 100 : 0) + p.vp * 10 + p.walls;
    const order = G.places.slice().sort((p, q) => pri(q) - pri(p));
    for (const p of order) {
      const [sx, sy] = toS(p.x, p.y); if (sx < -60 || sy < -40 || sx > V.w + 60 || sy > V.h + 40) continue;
      const big = p.big || p.vp >= 6, castle = p.kind === 'castle' || p.kind === 'fort';
      const show = big || (castle && rel >= 1.7) || (p.kind === 'pass' && rel >= 2.6) || rel >= 3.4 || p.vp >= 3 && rel >= 1.3;
      if (!show && p.id !== selP && !p.sg) continue;
      const fill = col(p.side), zk = clamp(0.8 + rel * 0.05, 0.85, 1.25);
      if (p.sg) { // 포위
        // 고리가 이어진 만큼이 에움이고, 끊긴 데가 병량이 드나드는 틈이다
        const besC = col(p.sg.side), rr = (big ? 19 : 16) * zk, rg = p.sg.ring || 0; c.strokeStyle = besC;
        c.globalAlpha = 0.35; c.lineWidth = 1.6; c.setLineDash([2, 4]); c.beginPath(); c.arc(sx, sy - 2, rr, 0, 6.283); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
        c.lineWidth = 3; c.beginPath(); c.arc(sx, sy - 2, rr, Math.PI / 2, Math.PI / 2 + 6.283 * rg); c.stroke();
        if (p.sg.tsuke > 0.05) { c.lineWidth = 1.6; c.setLineDash([3, 2]); c.beginPath(); c.arc(sx, sy - 2, rr + 3.5, Math.PI / 2, Math.PI / 2 + 6.283 * Math.min(1, p.sg.tsuke)); c.stroke(); c.setLineDash([]); }
      }
      if (AMK && AMK.has(p.id)) { c.strokeStyle = AMK.get(p.id); c.lineWidth = 2.6; c.setLineDash([5, 3]); c.beginPath(); c.arc(sx, sy - 2, (big ? 19 : 15) * zk, 0, 6.283); c.stroke(); c.setLineDash([]); }
      if (p.id === selP) { c.strokeStyle = '#d3a34a'; c.lineWidth = 2.5; c.beginPath(); c.arc(sx, sy - 2, (big ? 22 : 18) * zk, 0, 6.283); c.stroke(); }
      if (castle) castleGlyph(c, sx, sy, (big ? 10 : p.walls >= 3 ? 8.5 : 7) * zk, fill);
      else if (p.kind === 'pass') {
        const s = 8 * zk; c.fillStyle = '#f2ead4'; c.strokeStyle = fill; c.lineWidth = 2; c.fillRect(sx - s, sy - s, s * 2, s * 2); c.strokeRect(sx - s, sy - s, s * 2, s * 2);
        c.fillStyle = '#2a2219'; c.font = `800 ${11 * zk}px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('關', sx, sy + 0.5);
      } else if (p.kind === 'port') {
        const s = 6 * zk; c.fillStyle = fill; c.strokeStyle = '#2a2219'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(sx, sy - s); c.lineTo(sx + s, sy); c.lineTo(sx, sy + s); c.lineTo(sx - s, sy); c.closePath(); c.fill(); c.stroke();
      } else { const s = 4.5 * zk; c.fillStyle = fill; c.strokeStyle = '#2a2219'; c.lineWidth = 1.2; c.beginPath(); c.arc(sx, sy, s, 0, 6.283); c.fill(); c.stroke(); }
      // 이름
      const lab = big || castle && rel >= 2 || rel >= 3.4 || p.id === selP || p.vp >= 3 && rel >= 1.6;
      if (lab) {
        const fs = big ? 13.5 : 12; c.font = `700 ${fs}px 'IBM Plex Sans KR', sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
        const lx = sx + (castle ? 12 : 9) * zk, nw = c.measureText(p.nm).width, kjOn = p.kj && (rel >= 2.4 || big);
        const defs = SIM.defenders(G, p); const dm = defs.reduce((t, a) => t + menOf(a), 0);
        // 이름이 겹치면 덜 중요한 쪽을 감춘다
        const bx = { x0: lx - 2, x1: lx + nw + (kjOn ? fs * [...p.kj].length + 6 : 0) + 2, y0: sy - 3 - fs / 2 - 2, y1: sy - 3 + fs / 2 + 2 + (dm > 0 ? 12 : 0) + (p.sg ? 12 : 0) };
        if (p.id !== selP && boxes.some(q => bx.x0 < q.x1 && bx.x1 > q.x0 && bx.y0 < q.y1 && bx.y1 > q.y0)) { UI.hits.push({ t: 'place', id: p.id, x: sx, y: sy - 2, r: castle ? 13 : 10 }); continue; }
        boxes.push(bx);
        halo(c, p.nm, lx, sy - 3, '#211b13');
        if (kjOn) { c.font = `600 ${fs - 1}px ${MINCHO}`; halo(c, p.kj, lx + nw + 4, sy - 3, '#8a3324', 2.5); }
        // 수비 병력
        if (dm > 0 && (ownView(p.side) || visibleXY(p.x, p.y))) { c.font = `600 10.5px 'IBM Plex Mono', monospace`; halo(c, (ownView(p.side) ? fmtMen(dm) : roughMen(dm)), lx, sy + 10, '#4b4032', 2.5); }
        if (p.sg) { c.font = `600 10.5px 'IBM Plex Sans KR', sans-serif`; halo(c, `포위 ${Math.floor((G.t - p.sg.t0) / 24)}일 · 에움 ${Math.round((p.sg.ring || 0) * 100)}%` + (p.sg.breach > 0.05 ? ` · 성벽 ${Math.round(p.sg.breach * 100)}%` : '') + (p.sg.tsuke > 0.05 ? ` · 付城 ${Math.round(p.sg.tsuke * 100)}%` : ''), lx, sy + (dm > 0 ? 22 : 10), '#8a2a1a', 2.5); }
      }
      UI.hits.push({ t: 'place', id: p.id, x: sx, y: sy - 2, r: castle ? 13 : 10 });
    }
  }
  function drawArmies(c, rel, now, sel) {
    const L = G.armies.filter(a => !a.dead && a.inPl < 0 && seen(a));
    // 화면에서 가까운 같은 편 군세는 한 깃발로 묶는다 (가장 큰 군세가 앞에 선다). 고른 군세는 따로 그린다
    const pre = L.map(a => { const [x, y] = posOf(a); const [sx, sy] = toS(x, y); return { a, sx, sy, m: menOf(a) }; }).sort((p, q) => inSel(q.a) - inSel(p.a) || q.m - p.m);
    const groups = [];
    for (const it of pre) {
      if (!inSel(it.a)) { const g = groups.find(g => g.a.side === it.a.side && !inSel(g.a) && hyp(g.sx - it.sx, g.sy - it.sy) < 30); if (g) { g.list.push(it.a); g.m += it.m; continue; } }
      groups.push({ a: it.a, list: [it.a], sx: it.sx, sy: it.sy, m: it.m });
    }
    c.font = `600 10.5px 'IBM Plex Mono', monospace`;
    const items = groups.map(g => {
      const m = g.m, w = clamp(13 + Math.log(Math.max(300, m) / 300) * 2.6, 14, 27), txt = ownView(g.a.side) || !G.player ? fmtMen(m) : roughMen(m);
      return Object.assign(g, { w, txt, tw: c.measureText(txt).width + 8 });
    }).sort((p, q) => p.sy - q.sy);
    // 겹치면 조금만 비킨다 (세 번까지)
    const placed = [];
    for (const it of items) {
      for (let k = 0; k < 3; k++) { const q = placed.find(q => Math.abs(q.sx - it.sx) < Math.max(24, (q.tw + it.tw) / 2 + 2) && Math.abs(q.sy - it.sy) < 16); if (!q) break; it.sx = q.sx + Math.max(24, (q.tw + it.tw) / 2 + 2); }
      placed.push(it);
    }
    for (const it of items) {
      const { a, sx, sy, w, txt, tw, list } = it; if (sx < -40 || sy < -60 || sx > V.w + 40 || sy > V.h + 30) continue;
      const S = sideOf(a.side), isSel = inSel(a), h = w * 1.28, pole = h + 7, n = list.length, anyBat = list.some(b => b.bat >= 0);
      c.save(); c.translate(sx, sy);
      if (a.st === 'rout') { c.globalAlpha = 0.72; c.rotate(-0.32); }
      if (anyBat) { const pu = 0.5 + 0.5 * Math.sin(now / 200 + a.id); c.fillStyle = `rgba(200,50,30,${0.22 + 0.2 * pu})`; c.beginPath(); c.ellipse(0, 0, 14, 6, 0, 0, 6.283); c.fill(); }
      if (a.ent >= 0.3 && a.st !== 'march') entGlyph(c, SIM.entStage(a.ent), 1);
      if (isSel) { c.strokeStyle = '#d3a34a'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, 1, 13, 5.5, 0, 0, 6.283); c.stroke(); }
      // 땅 위의 점과 깃대
      c.fillStyle = 'rgba(30,24,16,.35)'; c.beginPath(); c.ellipse(0, 1, 6, 2.4, 0, 0, 6.283); c.fill();
      c.strokeStyle = '#2a2219'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 1); c.lineTo(0, -pole); c.stroke();
      // 깃발 (노보리)
      const fx = 0.8, fy = -pole;
      if (n > 1) { c.fillStyle = S.c; c.globalAlpha *= 0.55; c.fillRect(fx + 4, fy - 4, w, h); c.strokeStyle = 'rgba(20,16,10,.7)'; c.lineWidth = 1; c.strokeRect(fx + 4, fy - 4, w, h); c.globalAlpha = a.st === 'rout' ? 0.72 : 1; }
      c.fillStyle = S.c; c.fillRect(fx, fy, w, h);
      c.lineWidth = isSel ? 2 : 1; c.strokeStyle = isSel ? '#d3a34a' : 'rgba(20,16,10,.9)'; c.strokeRect(fx, fy, w, h);
      c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(fx, fy, w, 3);
      c.fillStyle = S.ink || '#fff'; c.font = `800 ${w * 0.66}px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(a.mon || '軍', fx + w / 2, fy + h * 0.55);
      // 표식
      let bx = fx + w + 2, by = fy + 5;
      const mark = (txt, bg) => { c.fillStyle = bg; c.beginPath(); c.arc(bx + 5, by, 5.5, 0, 6.283); c.fill(); c.fillStyle = '#fff'; c.font = `700 8px ${MINCHO}`; c.fillText(txt, bx + 5, by + 0.5); by += 12; };
      if (a.waver && ownView(a.side)) mark('?', '#b9862a'); else if (a.waver && G.player && a.side !== G.player && rel > 2) mark('?', '#b9862a');
      if (ownView(a.side) && (lockedA(a) || a.passive || a.fixed)) mark('待', '#6c6250');
      if (ownView(a.side) && a.food <= 0) mark('糧', '#a8341f');
      if (a.fm && a.path) mark('急', '#7a5a20');
      if (n > 1) { c.fillStyle = '#211b13'; c.beginPath(); c.arc(fx, fy, 7, 0, 6.283); c.fill(); c.strokeStyle = '#efe6d2'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#efe6d2'; c.font = `700 9.5px 'IBM Plex Mono', monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), fx, fy + 0.5); }
      c.globalAlpha = 1; c.restore();
      // 병력
      c.font = `600 10.5px 'IBM Plex Mono', monospace`;
      c.fillStyle = 'rgba(28,24,18,.86)'; rr(c, sx - tw / 2, sy + 4, tw, 14, 3); c.fill();
      c.fillStyle = a.st === 'rout' ? '#e0a090' : '#efe6d2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, sx, sy + 11.5);
      if (a === sel || isSel && rel > 3 || rel > 5 && a.hq) { c.font = `700 11.5px 'IBM Plex Sans KR', sans-serif`; c.textAlign = 'left'; halo(c, a.ldr, sx + w + (a.waver || a.fm ? 14 : 4), sy - pole + 8, '#211b13'); }
      UI.hits.push({ t: 'army', id: a.id, ids: list.map(b => b.id), x0: sx - 8, y0: sy - pole - 6, x1: sx + w + 6, y1: sy + 18 });
    }
  }
  function pickAll(sx, sy) {
    const out = [];
    for (let i = UI.hits.length - 1; i >= 0; i--) { const h = UI.hits[i]; if (h.t === 'army' && sx >= h.x0 && sx <= h.x1 && sy >= h.y0 && sy <= h.y1) out.push(h); }
    const rest = UI.hits.filter(h => h.t !== 'army' && hyp(h.x - sx, h.y - sy) < h.r + 4).sort((p, q) => hyp(p.x - sx, p.y - sy) - hyp(q.x - sx, q.y - sy));
    return out.concat(rest);
  }
  function pick(sx, sy) {
    for (let i = UI.hits.length - 1; i >= 0; i--) { const h = UI.hits[i]; if (h.t === 'army' && sx >= h.x0 && sx <= h.x1 && sy >= h.y0 && sy <= h.y1) return h; }
    let best = null, bd = 1e9;
    for (const h of UI.hits) if (h.t !== 'army') { const d = hyp(h.x - sx, h.y - sy); if (d < h.r + 4 && d < bd) { bd = d; best = h; } }
    return best;
  }

  /* ---------------- 명령 ---------------- */
  function note(msg, kind) { pushToast({ msg, kind: kind || 'info' }); }
  function targetVertex(sx, sy) {
    const h = pick(sx, sy);
    if (h && h.t === 'army') { const b = G.A.get(h.id); return { v: b.v, army: b }; }
    if (h && h.t === 'place') { const p = G.places[h.id]; return { v: p.v, place: p }; }
    if (h && h.t === 'battle') { const B = battleOf(h.id); return { v: B.v, battle: B }; }
    if (h && h.t === 'work') { const w = G.works.find(w => w.id === h.id); if (w) return { v: w.v, work: w }; }
    const [wx, wy] = toW(sx, sy); const v = G.M.nearV(wx, wy, Math.max(4, 30 / V.s + 2)); return v >= 0 ? { v } : null;
  }
  // 명령 되돌리기: 시간이 흐르기 전에는 이 순간 처음 명령을 받기 전 상태로 돌아간다
  const SNAPK = ['path', 'prog', 'dest', 'ord', 'tgt', 'tgtA', 'st', 'siege', 'ent', 'fm', 'inPl', 'v', 'x', 'y'];
  function snap(a) { if (!a || a.dead || a.bat >= 0 || (a._undo && a._undo.t === G.t)) return; const o = {}; for (const k of SNAPK) o[k] = Array.isArray(a[k]) ? a[k].slice() : a[k]; a._undo = { t: G.t, o }; }
  const canUndo = a => !!a._undo && a._undo.t === G.t && a.bat < 0 && !a.dead;
  // 성을 나섰지만 아직 그 자리라면 도로 들어갈 수 있다
  const backIn = a => { const u = a._undo; if (!u || a.inPl >= 0 || u.o.inPl < 0 || a.path || hyp(a.x - u.o.x, a.y - u.o.y) > 0.5) return null; const p = G.places[u.o.inPl]; return p && p.side === a.side ? p : null; };
  const hasOrder = a => !!SIM.pendOf(G, a) || !!a.path || a.st === 'siege' || a.ord === 'entrench' || !!a.tgtA || !!backIn(a);
  function cancelOrder(a) {
    if (SIM.pendOf(G, a)) { SIM.cancelPend(G, a); return '뒤따라 전령을 보내 앞서 보낸 명령을 거둡니다'; }
    if (canUndo(a)) { const o = a._undo.o; for (const k of SNAPK) a[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; a.px = a.x; a.py = a.y; a._undo = null; return '방금 내린 명령을 거두었습니다'; }
    const bp = backIn(a); if (bp && SIM.enterPlace(G, a, bp)) { a._undo = null; return `${bp.nm}에 도로 들어갑니다`; }
    if (a.st === 'siege') { const p = G.places[a.siege]; SIM.stop(G, a); a.siege = -1; a.st = 'idle'; a.tgtA = 0; return `${p ? p.nm + '의 ' : ''}포위를 풀고 그 자리에 머뭅니다`; }
    if (a.ord === 'entrench' && !a.path) { a.ord = 'hold'; return '진지 구축을 그만둡니다'; }
    SIM.stop(G, a); a.tgtA = 0; return '명령을 거두고 그 자리에 멈춥니다';
  }
  function orderOne(a, T) {
    if (a.bat >= 0) return SIM.withdraw(G, a, T.v) && 'wd';
    snap(a);
    if (T.army && T.army.side !== a.side) return SIM.attackArmy(G, a, T.army) && 'atk';
    if (T.place && T.place.side === a.side && (T.place.kind === 'castle' || T.place.kind === 'fort')) return SIM.order(G, a, T.v, { ord: 'enter' }) && 'mv';
    return SIM.order(G, a, T.v, { ord: 'move' }) && 'mv';
  }
  function tgtDesc(T) { return T.army && T.army.side !== G.player ? `${T.army.ldr} 공격` : T.place ? `${T.place.nm}(으)로` : T.battle ? `${T.battle.nm}에 가세` : '지정한 곳으로 이동'; }
  function issueAt(sx, sy) {
    const T = targetVertex(sx, sy);
    if (isGroup()) {
      if (!T) { note('가도에서 너무 멉니다. 길 가까이를 고르십시오'); return; }
      const L = group().filter(a => cmdOK(a) && a.st !== 'rout'); let n = 0, fail = 0, routes = 0;
      const atk = T.army && T.army.side !== G.player, mv = L.filter(a => a.bat < 0 && !atk);
      // 같은 곳으로 가는 여러 군세는 분진한다: 되도록 다른 길로 나누어 행렬을 줄인다
      let late = 0, lateH = 0; const desc = tgtDesc(T);
      if (mv.length > 1) {
        const ent = T.place && T.place.side === G.player && (T.place.kind === 'castle' || T.place.kind === 'fort'), pen = new Map(), now = [];
        for (const a of mv.slice().sort((x, y) => menOf(y) - menOf(x))) { snap(a); const h = SIM.sendOrder(G, a, G_ => SIM.order(G_, a, T.v, { ord: ent ? 'enter' : 'move', pen }), desc); if (h) { late++; lateH = Math.max(lateH, h); n++; } else if (a.path || a.inPl >= 0) { n++; now.push(a); } else fail++; }
        routes = new Set(now.filter(a => a.path).map(a => a.path.slice(1, 6).join(','))).size;
      }
      for (const a of L) { if (mv.length > 1 && mv.includes(a)) continue; if (a.bat >= 0) { if (orderOne(a, T)) n++; else fail++; continue; } snap(a); const h = SIM.sendOrder(G, a, () => orderOne(a, T), desc); if (h) { late++; lateH = Math.max(lateH, h); n++; } else if (a.path || a.tgtA) n++; else fail++; }
      const skip = group().length - L.length;
      note(`군세 ${n}개에 명령했습니다` + (late ? ` · 전령 ${late}명 (늦어도 ${lateH}시간 뒤 닿음)` : '') + (routes > 1 ? ` · 분진: 길 ${routes}갈래` : '') + (fail ? ` · 길 없음 ${fail}` : '') + (skip ? ` · 따르지 않음 ${skip}` : '') + (atk ? ` → ${T.army.ldr} 공격` : ''));
    } else {
      const a = selArmy(); if (!a) return;
      if (!cmdOK(a)) { note(lockedA(a) && a.lock.why ? a.lock.why : `${a.nm}: 명령을 따르지 않습니다`); return; }
      if (a.st === 'rout') { note(`${a.nm}: 패주 중이라 명령을 받을 수 없습니다`); return; }
      if (!T) { note('가도에서 너무 멉니다. 길 가까이를 고르십시오'); return; }
      if (a.bat < 0 && SIM.msgDelay(G, a) >= 0.75) { snap(a); const h = SIM.sendOrder(G, a, () => orderOne(a, T), tgtDesc(T)); note(`${a.ldr}에게 전령을 보냈습니다 — 약 ${h}시간 뒤 닿습니다 (본진에서 ${Math.round(hyp(SIM.hqOf(G, a.side).x - a.x, SIM.hqOf(G, a.side).y - a.y))}km)`); }
      else { const r = orderOne(a, T);
      if (!r) note('그곳으로 가는 길이 없습니다'); else if (r === 'wd') note(`${a.nm}: 회전에서 물러납니다`); else if (r === 'atk') note(`${a.nm}: ${T.army.ldr}을(를) 칩니다`); }
    }
    UI.mode = null; UI.preview = null; UI.rightDirty = true; UI.leftDirty = true;
    UI.toasts = UI.toasts.filter(o => !o.e.hint); renderToasts();
  }
  function updatePreview(sx, sy) {
    const a = selArmy(); if (!a || UI.mode !== 'move' || !cmdOK(a)) { UI.preview = null; return; }
    const T = targetVertex(sx, sy); if (!T) { UI.preview = null; return; }
    if (UI.preview && UI.preview.v === T.v) return;
    const r = SIM.dij(G, SIM.srcOf(G, a), { side: a.side, stop: T.v, men: SIM.menOf(a) });
    if (!isFinite(r.dist[T.v])) { UI.preview = { v: T.v, pts: [], label: '' }; return; }
    const pts = SIM.trace(r.prev, T.v); const hrs = r.dist[T.v] * 2.4 / Math.max(0.5, SIM.speedOf(G, a));
    const lab = T.army && T.army.side !== a.side ? '공격 · ' : T.place && T.place.side !== a.side && T.place.kind === 'castle' ? '포위 · ' : T.place && T.place.side === a.side && T.place.kind === 'castle' ? (a.inPl !== T.place.id && !SIM.fits(G, a, T.place) ? `입성 · ${fmtMen(Math.max(0, SIM.roomLeft(G, T.place, a)))}명만 들 수 있음 · ` : '입성 · ') + (T.place.sg ? `포위 틈으로 들 가망 ${Math.round(100 * SIM.slipChance(G, a, T.place))}% · ` : '') : '';
    UI.preview = { v: T.v, pts, label: lab + etaTxt(hrs, a.fm) };
  }
  const CMDS = [
    { k: 'move', nm: '이동', key: 'M', ok: a => a.st !== 'rout', once: true, run: () => { UI.mode = UI.mode === 'move' ? null : 'move'; UI.preview = null; if (UI.mode) pushToast({ msg: '지도에서 갈 곳을 고르십시오 (우클릭으로도 명령)', kind: 'info', hint: true }); } },
    { k: 'fm', nm: '강행군', key: 'F', ok: a => a.bat < 0 && a.inPl < 0, on: a => a.fm, run: (a, on) => { a.fm = on; return on ? '강행군 (빠르지만 지칩니다)' : '보통 행군'; } },
    { k: 'scout', nm: '척후', key: 'K', ok: a => a.bat < 0 && a.inPl < 0 && a.st !== 'rout', on: a => !!a.scout, run: (a, on) => { a.scout = on; return on ? `척후를 넓게 내보냅니다 — 시야 ${Math.round(SIM.visR(G, a))}km (행군 −8%)` : '척후를 거둡니다'; } },
    { k: 'cancel', nm: '명령 취소', key: 'Z', ok: a => a.bat < 0 && a.st !== 'rout' && (canUndo(a) || hasOrder(a)), nosnap: true, run: a => cancelOrder(a) },
    { k: 'stop', nm: '정지', key: 'S', ok: a => a.bat < 0 && a.st !== 'rout' && !!a.path, run: a => { SIM.stop(G, a); return '멈춥니다'; } },
    { k: 'ent', nm: '진지 구축', key: 'E', ok: a => a.bat < 0 && a.inPl < 0 && a.st !== 'rout' && a.st !== 'siege', on: a => a.ord === 'entrench', run: a => { SIM.stop(G, a); a.ord = 'entrench'; const h = Math.ceil((1 - a.ent) / SIM.entRate(a, null)); return `진지를 쌓습니다 — 목책 → 토루·해자 → 진성 (다 쌓기까지 낮으로 약 ${h}시간)`; } },
    { k: 'enter', nm: '입성', key: 'I', ok: a => a.inPl < 0 && a.bat < 0 && a.st !== 'rout', run: a => {
      const ps = G.places.filter(p => p.side === a.side && (p.kind === 'castle' || p.kind === 'fort'));
      const here = ps.find(p => hyp(p.x - a.x, p.y - a.y) < 3.5); if (here) { const r = SIM.enterPart(G, a, here); return r.out ? `${here.nm}에 ${fmtMen(menOf(a))}명이 들어갑니다. 성이 차서 나머지 ${fmtMen(menOf(r.out))}명은 ${r.out.ldr}이(가) 이끌고 성 밖에 남습니다` : r.ok ? `${here.nm}에 들어갑니다` : `${here.nm}이(가) 가득 차 더 들 수 없습니다 (한계 ${fmtMen(SIM.roomOf(here))}명)`; }
      const r = SIM.dij(G, SIM.srcOf(G, a), { side: a.side, max: 240 }); let best = null, bd = Infinity; for (const p of ps) if (r.dist[p.v] < bd) { bd = r.dist[p.v]; best = p; }
      if (best && SIM.order(G, a, best.v, { ord: 'enter' })) return `가장 가까운 ${best.nm}(으)로 들어갑니다`; return '들어갈 아군 성이 없습니다'; } },
    { k: 'leave', nm: '출성', key: 'O', ok: a => a.inPl >= 0 && a.bat < 0, run: a => { const p = G.places[a.inPl]; SIM.leavePlace(G, a); return p.sg ? `성을 나섭니다 — 포위군과 맞붙습니다. 곧바로 먼 곳을 고르면 틈으로 빠져나가 봅니다 (가망 ${Math.round(100 * SIM.slipChance(G, a, p))}%)` : '성을 나섭니다'; } },
    { k: 'raid', nm: '야습', key: 'N', ok: a => a.inPl >= 0 && a.bat < 0 && !!G.places[a.inPl].sg && menOf(a) >= 300, on: a => !!a.raid, run: (a, on) => { const p = G.places[a.inPl]; if (!on) { a.raid = false; return '야습을 그만둡니다'; } const R = SIM.raidPlan(G, p, [a]); if (!R) return '칠 만한 포위군이 없습니다'; if (a.mor < 25) return '기세가 꺾여 성문을 나설 수 없습니다'; a.raid = true; return `${G.t < (p.raidT || 0) ? '앞선 야습의 뒤라 하루 쉬고, 다음 밤' : '오늘 밤 축시(새벽 2시)'}에 약 ${fmtMen(R.n)}명이 ${R.tgt.ldr}의 진을 칩니다 — 가망 ${Math.round(100 * R.c)}%`; } },
    { k: 'watch', nm: '야간 경계', key: 'W', ok: a => a.st === 'siege' && a.siege >= 0 && a.bat < 0, on: a => !!a.watch, run: (a, on) => { a.watch = on; return on ? '밤마다 파수를 세워 야습에 대비합니다 (야습 가망 −18% · 피로가 풀리지 않고 성벽 허무는 일이 더딤)' : '야간 경계를 풉니다'; } },
    { k: 'assault', nm: '강습', key: 'A', ok: a => a.siege >= 0 && a.st === 'siege' && a.bat < 0, run: a => SIM.assault(G, a) ? `${G.places[a.siege] ? G.places[a.siege].nm : '성'}의 성벽에 오릅니다` : '' },
    { k: 'tsuke', nm: '付城', key: 'T', ok: a => a.st === 'siege' && a.siege >= 0 && a.bat < 0, on: a => !!a.tsuke, run: (a, on) => { a.tsuke = on; return on ? '성 둘레에 付城과 목책을 쌓아 굶깁니다 — 몰래 드는 병량과 구원군을 막습니다 (날마다 조금씩)' : '付城 쌓기를 그만둡니다'; } },
    { k: 'chou', nm: '조략', key: 'P', ok: a => a.st === 'siege' && a.siege >= 0 && a.bat < 0 && !!G.places[a.siege].sg, run: a => { const p = G.places[a.siege], c = SIM.chouChance(G, a, p), r = SIM.persuadeCastle(G, a, p); return `${r.msg} (가망 ${Math.round(c * 100)}%)`; } },
    { k: 'split', nm: '편성', key: 'X', ok: a => a.bat < 0 && a.st !== 'rout' && (!isGroup() || reorgPair() !== null), once: true, run: () => { const pr = reorgPair(); if (pr) openReorg(pr[0], pr[1]); else openReorg(selArmy(), null); } },
    { k: 'merge', nm: '합류', key: 'J', ok: a => isGroup() ? groupMergeable() : !!mergeMate(a), once: true, run: () => mergeCmd() },
    { k: 'retreat', nm: '퇴각', key: 'R', ok: a => a.bat >= 0 && a.inPl < 0 && !SIM.trapped(G, a), run: a => SIM.withdraw(G, a, null, true) ? '회전에서 물러나 아군 거점으로 갑니다' : `${SIM.trapInfo(G, a).why} 물러날 수 없습니다` },
  ];
  // 고른 군세들 가운데 2.5km 안에 함께 있는 것끼리 합친다
  function mergePairs() {
    const L = group().filter(a => cmdOK(a) && a.bat < 0 && a.st !== 'rout').sort((p, q) => menOf(q) - menOf(p)), pairs = [];
    const used = new Set();
    for (const b of L.slice().reverse()) { if (used.has(b.id)) continue; const a = L.find(a => a !== b && !used.has(a.id) && a.inPl === b.inPl && menOf(a) >= menOf(b) && hyp(a.x - b.x, a.y - b.y) < 2.5); if (a) { pairs.push([a, b]); used.add(b.id); } }
    return pairs;
  }
  const groupMergeable = () => mergePairs().length > 0;
  function mergeCmd() {
    if (isGroup()) { let n = 0; for (const [a, b] of mergePairs()) if (SIM.merge(G, a, b)) n++; UI.multi = new Set(group().map(a => a.id)); if (!UI.multi.has(UI.sel)) UI.sel = [...UI.multi][0] || 0; note(n ? `군세 ${n}개가 합류했습니다` : '함께 있는 군세가 없습니다 (2.5km 안)'); return; }
    const a = selArmy(), b = mergeMate(a); if (!b) return; const big = menOf(a) >= menOf(b) ? a : b, sm = big === a ? b : a;
    if (SIM.merge(G, big, sm)) { UI.sel = big.id; UI.multi = new Set([big.id]); note(`${sm.nm}이(가) ${big.nm}에 합류했습니다`); }
  }
  function mergeMate(a) { if (a.bat >= 0) return null; let best = null, bd = 2.5; for (const b of G.armies) if (b !== a && !b.dead && b.side === a.side && b.bat < 0 && cmdOK(b) && b.inPl === a.inPl && b.st !== 'rout') { const d = hyp(a.x - b.x, a.y - b.y); if (d < bd) { bd = d; best = b; } } return best; }
  const cmdArmies = () => (isGroup() ? group() : [selArmy()]).filter(a => a && cmdOK(a));
  const cmdEnabled = C => cmdArmies().some(a => C.ok(a));
  const cmdOn = C => { const L = cmdArmies().filter(a => C.ok(a)); return C.k === 'move' ? UI.mode === 'move' : !!C.on && L.length > 0 && L.every(a => C.on(a)); };
  function runCmd(k) {
    const C = CMDS.find(c => c.k === k); if (!C || !cmdEnabled(C)) return;
    if (C.once) C.run();
    else {
      const L = cmdArmies().filter(a => C.ok(a)), on = C.on ? !cmdOn(C) : undefined; let last = '';
      if (!C.nosnap) for (const a of L) snap(a);
      for (const a of L) last = C.run(a, on) || last;
      if (last) note(L.length > 1 ? `군세 ${L.length}개: ${C.nm}` : `${L[0].nm}: ${last}`);
    }
    UI.rightDirty = true; UI.leftDirty = true; UI.rightKey = '';
  }

  /* ---------------- 편성: 병력과 장수 나누기 ---------------- */
  const mates = a => G.armies.filter(b => b !== a && !b.dead && b.side === a.side && cmdOK(b) && b.bat < 0 && b.st !== 'rout' && b.inPl === a.inPl && hyp(a.x - b.x, a.y - b.y) <= 2.5);
  function reorgPair() { if (!isGroup()) return null; const L = group().filter(cmdOK); if (L.length !== 2) return null; return mates(L[0]).includes(L[1]) ? [L[0], L[1]] : null; }
  let RG = null;
  function openReorg(a, b) {
    if (!a || !cmdOK(a) || a.bat >= 0 || a.st === 'rout') return;
    const was = UI.paused; setPaused(true);
    RG = { a, b, was, uB: {}, gA: a.gens.slice(), gB: b ? b.gens.slice() : [], ro: new Map() };
    resetUnits(b ? "keep" : "half"); UI.modalDismiss = false; renderReorg();
  }
  function rgKeys() { const ks = new Set([...Object.keys(RG.a.units), ...Object.keys(RG.b ? RG.b.units : {})]); return [...ks].filter(k => tot(k) >= 1); }
  const tot = k => (RG.a.units[k] || 0) + (RG.b ? RG.b.units[k] || 0 : 0);
  function resetUnits(how) {
    const ks = new Set([...Object.keys(RG.a.units), ...Object.keys(RG.b ? RG.b.units : {})]);
    for (const k of ks) RG.uB[k] = how === 'keep' ? Math.round(RG.b ? RG.b.units[k] || 0 : 0) : how === 'half' ? Math.floor(tot(k) / 2) : how === 'right' ? Math.round(tot(k)) : 0;
  }
  const sumB = () => rgKeys().reduce((t, k) => t + RG.uB[k], 0), sumA = () => rgKeys().reduce((t, k) => t + Math.round(tot(k)) - RG.uB[k], 0);
  const rgRole = g => RG.ro.has(g) ? RG.ro.get(g) : g.role || '';
  function genRow(g, i, side) {
    const r = rgRole(g), L = side === 'A' ? RG.gA : RG.gB;
    const sel = i > 0 && !g.gen ? `<select data-rgr="${side}:${i}" aria-label="${esc(g.ldr)} 직책"><option value="">직책 없음</option>${roleList(side === 'A' ? RG.a : RG.b || RG.a).map(k => `<option value="${k}" ${r === k ? 'selected' : ''}>${GEN.ROLE[k].kj} ${GEN.ROLE[k].nm}</option>`).join('')}</select>` : '';
    return `<div class="rg-g"><span class="mon" style="background:${col(RG.a.side)};color:#fff;width:22px;height:26px;font-size:13px">${esc(g.mon)}</span><span><b>${esc(g.ldr)}</b>${g.hq ? ' <small>본진</small>' : ''}${i === 0 ? ' <small class="lead">지휘</small>' : ''}<br>${genLine(g)}</span>
      <span class="rg-act">${sel}${i > 0 ? `<button class="btn" data-rgc="${side}:${i}">지휘 맡기기</button>` : ''}<button class="btn" data-rgm="${side}:${i}" title="${side === 'A' ? '오른쪽으로' : '왼쪽으로'}">${side === 'A' ? '→' : '←'}</button></span></div>`;
  }
  function renderReorg() {
    const { a, b } = RG, M = mates(a);
    const opts = `<option value="0" ${!b ? 'selected' : ''}>새 군세 (떼어 내기)</option>` + M.map(x => `<option value="${x.id}" ${b === x ? 'selected' : ''}>${esc(x.nm)} · ${fmtMen(menOf(x))}</option>`).join('');
    const rows = rgKeys().map(k => { const T = Math.round(tot(k)); return `<div class="rg-row"><span>${esc((G.ut[k] || { nm: k }).nm)}</span><b data-ra="${k}">${(T - RG.uB[k]).toLocaleString()}</b><input type="range" min="0" max="${T}" step="${T > 2000 ? 50 : 10}" value="${RG.uB[k]}" data-rk="${k}" aria-label="${esc((G.ut[k] || { nm: k }).nm)} 나누기"><b data-rb="${k}">${RG.uB[k].toLocaleString()}</b></div>`; }).join('');
    openModal(`<h1>군세 편성</h1><p class="sub2" style="margin:2px 0 10px">2.5km 안에 함께 있는 군세끼리 병력과 장수를 나눕니다. 오른쪽을 '새 군세'로 두면 떼어 내어 새 군세를 만듭니다. 맨 위 장수가 지휘관이며, 지휘관의 통솔이 회전의 힘과 사기에 듭니다. 부장마다 직책(우익·기마대·포대·군사·병참)을 고를 수 있습니다.</p>
      <div class="rg-head"><div><b>${esc(a.nm)}</b><div class="sub2"><span id="rgSA">${fmtMen(sumA())}</span>명</div></div><span class="sub2">↔</span><div><select id="rgB">${opts}</select><div class="sub2"><span id="rgSB">${fmtMen(sumB())}</span>명</div></div></div>
      <h2>병력</h2><div class="rg-q"><button class="btn" data-rgq="left">모두 왼쪽</button><button class="btn" data-rgq="half">반으로</button><button class="btn" data-rgq="right">모두 오른쪽</button>${b ? '<button class="btn" data-rgq="keep">처음대로</button>' : ''}</div>${rows}
      <h2>장수</h2><div class="rg-gens"><div>${RG.gA.map((g, i) => genRow(g, i, 'A')).join('') || '<p class="sub2">장수 없음 · 부장이 이끕니다</p>'}</div><div>${RG.gB.map((g, i) => genRow(g, i, 'B')).join('') || `<p class="sub2">장수 없음 · ${esc(a.ldr)} 휘하 부장이 이끕니다</p>`}</div></div>
      <p class="sub2" id="rgWarn" style="color:#9a3020;min-height:1.4em"></p>
      <div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">편성</button></div>`, m => { if (m === 'ok') applyReorg(); else { closeModal(); setPaused(RG.was); RG = null; } });
    const card = $('mcard'); card.classList.add('wide');
    card.querySelectorAll('[data-rk]').forEach(el => el.addEventListener('input', () => { const k = el.dataset.rk; RG.uB[k] = +el.value; card.querySelector(`[data-ra="${k}"]`).textContent = (Math.round(tot(k)) - RG.uB[k]).toLocaleString(); card.querySelector(`[data-rb="${k}"]`).textContent = RG.uB[k].toLocaleString(); $('rgSA').textContent = fmtMen(sumA()); $('rgSB').textContent = fmtMen(sumB()); warnReorg(); }));
    card.querySelectorAll('[data-rgr]').forEach(el => el.addEventListener('change', () => { const [sd, i] = el.dataset.rgr.split(':'); const L = sd === 'A' ? RG.gA : RG.gB, g = L[+i], r = el.value; if (r) for (const x of L) if (x !== g && rgRole(x) === r) RG.ro.set(x, ''); RG.ro.set(g, r); renderReorg(); }));
    $('rgB').addEventListener('change', e => { const id = +e.target.value; const nb = id ? G.A.get(id) : null; RG.gA = RG.a.gens.slice(); RG.b = nb; RG.gB = nb ? nb.gens.slice() : []; resetUnits(nb ? 'keep' : 'half'); renderReorg(); });
    warnReorg();
  }
  function warnReorg() {
    const A = sumA(), B = sumB(); let w = '';
    if (!RG.b && B < 1) w = '새 군세에 줄 병력을 오른쪽으로 옮기십시오.';
    else if ((A > 0 && A < 200) || (B > 0 && B < 200)) w = '한쪽 병력이 200명보다 적으면 군세를 이룰 수 없습니다.';
    else if (A < 1) w = `${RG.a.nm}의 병력이 모두 옮겨 가 그 군세는 없어집니다.`;
    else if (RG.b && B < 1) w = `${RG.b.nm}의 병력이 모두 옮겨 가 그 군세는 없어집니다.`;
    const el = $('rgWarn'); if (el) el.textContent = w; return w;
  }
  $('mcard').addEventListener('click', e => {
    if (!RG || !UI.modal) return;
    const q = e.target.closest('[data-rgq]'); if (q) { resetUnits(q.dataset.rgq); renderReorg(); return; }
    const c = e.target.closest('[data-rgc]'); if (c) { const [sd, i] = c.dataset.rgc.split(':'); const L = sd === 'A' ? RG.gA : RG.gB; const [g] = L.splice(+i, 1); L.unshift(g); RG.ro.set(g, ''); renderReorg(); return; }
    const mv = e.target.closest('[data-rgm]'); if (mv) { const [sd, i] = mv.dataset.rgm.split(':'); const [from, to] = sd === 'A' ? [RG.gA, RG.gB] : [RG.gB, RG.gA]; const [g] = from.splice(+i, 1); to.push(g); RG.ro.set(g, ''); renderReorg(); }
  });
  function applyReorg() {
    const A = sumA(), B = sumB();
    // 편성은 되돌릴 수 없다: 이전 명령의 되돌리기 기록을 지운다
    for (const a of G.armies) if (a._undo && a.side === RG.a.side) a._undo = null;
    if ((!RG.b && B < 1) || (A > 0 && A < 200) || (B > 0 && B < 200)) { warnReorg(); return; }
    const uB = {}; for (const k of rgKeys()) uB[k] = RG.uB[k];
    for (const [g, r] of RG.ro) g.role = r;
    const r = SIM.reorg(G, RG.a, RG.b, uB, RG.gA, RG.gB);
    closeModal(); setPaused(RG.was); RG = null;
    if (!r) { note('편성할 수 없습니다 (회전 중이거나 자리가 떨어져 있습니다)'); return; }
    const live = [r.a, r.b].filter(x => !x.dead);
    if (live.length === 2) { selectMany(live.map(x => x.id)); note(`편성: ${r.a.nm} ${fmtMen(menOf(r.a))} · ${r.b.nm} ${fmtMen(menOf(r.b))}`); }
    else { selectArmy(live[0].id); note(`${live[0].nm}(으)로 합쳤습니다 · ${fmtMen(menOf(live[0]))}`); }
    UI.leftDirty = true;
  }

  /* ---------------- 진행 ---------------- */
  function tickOnce() {
    for (const a of G.armies) { a.px = a.x; a.py = a.y; }
    const before = new Set(G.battles.map(B => B.id));
    SIM.step(G); AI.tick(G, 1); AI.tick(G, 2);
    computeVis();
    // 새 회전
    if (G.player && UI.autoPause) for (const B of G.battles) if (!before.has(B.id) && [...B.s[G.player].ids].some(id => { const a = G.A.get(id); return a && cmdOK(a); })) {
      setPaused(true); UI.selB = B.id; UI.sel = 0; UI.selP = -1; showBanner(`${B.nm}이 벌어졌습니다. 군세에 지시한 뒤 계속하십시오.`); UI.rightDirty = true; break;
    }
    // 직접 지휘할 회전
    if (G.player && UI.tacAsk && !UI.modal) for (const B of G.battles) if (!before.has(B.id) && tacOK(B) && SIM.inBattle(G, B, 1).concat(SIM.inBattle(G, B, 2)).reduce((t, a) => t + menOf(a), 0) >= 2500) { askTac(B); break; }
    // 끝난 회전 보고
    for (; UI.doneI < G.done.length; UI.doneI++) {
      const B = G.done[UI.doneI]; const tot = B.s[1].men0 + B.s[2].men0;
      if (G.player && B.s[G.player].men0 > 0 && tot >= 12000) pushToast({ msg: `${B.nm} 보고는 [기록]에서 볼 수 있습니다`, kind: 'battle' });
    }
    for (; UI.logI < G.log.length; UI.logI++) onLog(G.log[UI.logI]);
    G.toasts.length = 0;
    if (G.over && !UI.endShown) { UI.endShown = true; setPaused(true); setTimeout(showEnd, 400); }
    UI.leftDirty = true; UI.rightDirty = true;
  }
  /* ---------------- 회전 직접 지휘 ---------------- */
  function tacOK(B) {
    if (!B || B.over || B.assault >= 0 || !G.player || TACUI.isOpen()) return false;
    const own = SIM.inBattle(G, B, G.player), foe = SIM.inBattle(G, B, 3 - G.player);
    return own.some(a => cmdOK(a)) && foe.length > 0 && (B.tacT == null || G.t - B.tacT >= 10);
  }
  function askTac(B) {
    setPaused(true); UI.selB = B.id; UI.sel = 0; UI.multi = new Set(); UI.selP = -1; UI.rightDirty = true;
    const own = SIM.inBattle(G, B, G.player), foe = SIM.inBattle(G, B, 3 - G.player);
    const men = L => L.reduce((t, a) => t + menOf(a), 0);
    const mine = own.filter(a => cmdOK(a)), free = mine.filter(a => !SIM.trapped(G, a)), caught = mine.filter(a => SIM.trapped(G, a));
    const avoidTxt = !free.length ? `<p class="note lock">${esc(SIM.trapInfo(G, caught[0]).why)} 회전을 피할 수 없습니다. 끝까지 싸우거나, 무너지면 항복합니다.</p>`
      : `<p class="sub2"><b>회전을 피함</b>: 진을 펼치기 전에 물러납니다. 싸우지 않으므로 죽는 병사는 거의 없습니다.${(() => { const m = free.reduce((t, a) => t + menOf(a), 0), C = free.map(a => [SIM.wdCost(G, a, B), menOf(a)]), out = C.reduce((t, [c, n]) => t + c.out * n, 0), lag = C.reduce((t, [c, n]) => t + c.lag * n, 0); return ` ${fmtMen(Math.round(m))}명 가운데 잃는 병력 약 <b>${fmtMen(Math.round(out))}</b>, 뒤처졌다 돌아오는 병력 약 ${fmtMen(Math.round(lag))}. 사기와 체력도 조금 깎입니다.`; })()}${caught.length ? ` 포위된 ${caught.map(a => esc(a.ldr)).join(' · ')}은(는) 남아 싸웁니다.` : ''}</p>`;
    UI.modalDismiss = false;
    openModal(`<div class="sub2">${fmtDT(G.t)} · ${TERR[B.terr] || ''}${B.pass ? ' · 길목' : ''}</div><h1>${esc(B.nm)}</h1>
      <p>${own.map(a => esc(a.ldr)).join(' · ')} <b>${fmtMen(men(own))}</b> 대 ${foe.map(a => esc(a.ldr)).join(' · ')} <b>${roughMen(men(foe))}</b></p>
      <p class="sub2">직접 지휘하면 전장이 펼쳐지고, 부대를 배치하고 전선·방어선·공세를 지휘합니다. 자동이면 전역 지도에서 시간 단위로 싸움이 이어집니다. 회전 정보 창의 [직접 지휘]로 나중에 들어갈 수도 있습니다.</p>
      ${(f => f ? `<p class="sub2"><b>전장 · ${esc(f.nm)} (${f.kj})</b> 실측 지형. ${esc(f.d)}.</p>` : '')(FL.realAt(G, B.x, B.y))}
      ${(h => h ? `<p class="sub2"><b>사적 포진</b> ${esc(h.nm)}, 두 편이 그날 선 방향과 자리에서 시작할 수 있습니다${h.n ? ` (이름이 맞는 장수 ${h.n}명)` : ''}. 전장에서도 바꿀 수 있습니다.</p>` : '')(FL.POST.histOf(G, B, G.player))}
      ${avoidTxt}
      <div class="row"><button class="btn" data-m="never">앞으로 묻지 않기</button>${free.length ? `<button class="btn warn" data-m="avoid">회전을 피함</button>` : ''}<button class="btn" data-m="auto">자동으로</button>${FL.POST.histOf(G, B, G.player) ? '<button class="btn" data-m="hist">사적대로 포진</button>' : ''}<button class="btn pri" data-m="tac">직접 지휘</button></div>`,
      m => { closeModal();
        if (m === 'avoid') { let n = 0, out = 0, lag = 0; const stay = []; for (const a of free) if (SIM.withdraw(G, a, null, true)) { n++; if (a.wdL) { out += a.wdL.out; lag += a.wdL.lag; } } else stay.push(a.ldr); note(n ? `${B.nm}: 회전을 피해 ${n}개 군세가 물러납니다 (잃음 ${fmtMen(Math.round(out))} · 뒤처짐 ${fmtMen(Math.round(lag))})${stay.length ? ` · 길이 없어 남음: ${stay.join(' · ')}` : ''}` : '물러날 길이 없습니다. 그 자리에서 맞서야 합니다'); UI.leftDirty = UI.rightDirty = true; return; }
        if (m === 'tac' || m === 'hist') openTac(B, m === 'hist'); else if (m === 'never') { UI.tacAsk = false; UI.leftDirty = true; note('회전이 벌어져도 묻지 않습니다. 회전 정보 창에서 직접 지휘할 수 있습니다'); } });
  }
  function openTac(B, hist) {
    if (!tacOK(B)) return;
    setPaused(true); UI.tacOn = true; document.body.classList.add('tac-on'); $('tip').hidden = true;
    TACUI.open(G, B, { hist, player: G.player, cmdOK: a => cmdOK(a), col: s => col(s), nm: s => sideOf(s).nm,
      onClose: res => {
        UI.tacOn = false; document.body.classList.remove('tac-on'); resize();
        for (const a of G.armies) { a.px = a.x; a.py = a.y; }
        computeVis();
        if (res) {
          const w = res.w; note(`${B.nm}: ${w === G.player ? '승리' : w ? '패배' : '승부 없음'} — ${res.why}`, 'battle');
          // 회전에 흐른 시간(밤이었다면 동틀 때까지 기다린 시간 포함)만큼 전역 시계도 나아간다
          const hrs = (res.wait || 0) + Math.round((res.min || 0) / 60);
          if (hrs > 0) { B.calm = G.t + hrs; for (let i = 0; i < hrs && !G.over; i++) tickOnce(); note(`회전을 치르는 동안 ${hrs}시간이 흘렀습니다 (${fmtDT(G.t)})`); }
        }
        // 결과를 곧바로 반영 (끝난 회전 정리)
        UI.selB = B.id; UI.rightKey = ''; UI.leftDirty = UI.rightDirty = true; renderLeft(); renderRight(); renderHud();
      } });
  }
  function onLog(e) {
    if (e.kind === 'battle') { const B = G.done.find(B => B.t1 === e.t && e.msg.startsWith(B.nm)); if (B) e.bid = B.id; else { const B2 = G.battles.find(B => e.msg.startsWith(B.nm)); if (B2) e.bid = B2.id; } }
    // 안개 속 일은 알리지 않는다 (큰 일과 사건은 알린다)
    let show = true;
    if (G.player) {
      if (e.kind === 'battle' || e.kind === 'loss' || e.kind === 'siege') show = e.big || e.side === G.player || (e.x != null && visibleXY(e.x, e.y));
    } else if (e.kind === 'siege' || e.kind === 'loss') show = e.big;
    e.hide = !show;
    if (show) pushToast(e);
    if (e.kind === 'event' && e.big) showBanner(e.msg);
  }
  function setPaused(p) { UI.paused = p; UI.acc = 0; renderSpeeds(); $('mPause').textContent = p ? '계속' : '일시정지'; }
  function frame(ts) {
    const dt = Math.min(0.25, (ts - (UI.last || ts)) / 1000); UI.last = ts;
    if (UI.tacOn) { requestAnimationFrame(frame); return; }
    if (G && !G.over && !UI.paused && !UI.modal) {
      UI.acc += dt * UI.speed; let n = 0;
      while (UI.acc >= 1 && n < 40) { UI.acc -= 1; n++; tickOnce(); if (UI.paused || G.over || UI.modal) { UI.acc = 0; break; } }
      UI.frac = UI.speed >= 12 ? 1 : clamp(UI.acc, 0, 1);
    } else UI.frac = 1;
    if (G) {
      // 바퀴 확대는 목표 배율까지 매끄럽게 다가간다
      if (UI.zt) { const z = UI.zt, f = z.s / V.s, done = Math.abs(Math.log(f)) < 0.004; zoomAt(z.x, z.y, done ? f : Math.pow(f, 1 - Math.exp(-dt / 0.05))); if (done || pinch) UI.zt = null; }
      baseTick(ts);
      // 손대지 않을 때는 위층을 초당 30장쯤만 그린다
      const mv = V.s + V.ox * 7 + V.oy * 13 !== UI.vk; UI.vk = V.s + V.ox * 7 + V.oy * 13; if (mv || UI.box || ts - (UI.topT || 0) > 30) { UI.topT = ts; drawTop(); }
      if (ts - UI.hudT > 200) { UI.hudT = ts; renderHud(); aimClock(); }
      if (ts - UI.listT > 450) { UI.listT = ts; rkTick(); if (UI.leftDirty) renderLeft(); if (UI.rightDirty) renderRight(); }
      tickToasts(ts);
    }
    requestAnimationFrame(frame);
  }

  /* ---------------- 상단 ---------------- */
  const SPEEDS = [1, 3, 6, 12, 24];
  function renderSpeeds() {
    const el = $('speeds');
    el.innerHTML = `<button data-sp="0" class="${UI.paused ? 'on' : ''}" title="일시정지 (스페이스)" aria-label="일시정지"><svg class="i" viewBox="0 0 24 24" style="width:15px;height:15px"><path d="M9 6v12M15 6v12"/></svg></button>` +
      SPEEDS.map((s, i) => `<button data-sp="${s}" class="${!UI.paused && UI.speed === s ? 'on' : ''}" title="한 초에 ${s}시간 (${i + 1})">${s}<small style="font-size:9px;opacity:.7">h</small></button>`).join('');
  }
  $('speeds').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !G) return; const s = +b.dataset.sp; if (!s) setPaused(!UI.paused); else { UI.speed = s; setPaused(false); } hideBanner(); });
  function renderHud() {
    const d = SIM.dateOf(G.sc, G.t), h = d.getUTCHours(), LO = lunOnly(G.t);
    if (LO) {
      $('hDate').textContent = `${LO.leap ? '윤' : ''}${LO.m}월 ${LO.d}일 ${String(h).padStart(2, '0')}시`;
      $('hTod').textContent = `${tod(h)} · ${SIM.eraOf(G.sc, G.t)} · ${Math.floor(G.t / 24) + 1}일째 / ${G.sc.days}일`; $('hTod').title = '';
    } else {
    $('hDate').textContent = `${d.getUTCFullYear()}. ${d.getUTCMonth() + 1}. ${d.getUTCDate()}. ${String(h).padStart(2, '0')}시`;
    const cal = [SIM.eraOf(G.sc, G.t), SIM.lunarTxt(G.sc, G.t)].filter(Boolean).join(' ');
    $('hTod').textContent = `${tod(h)}${cal ? ' · ' + cal : ''} · ${Math.floor(G.t / 24) + 1}일째 / ${G.sc.days}일`;
    $('hTod').title = cal ? `양력 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 = ${cal}` : '';
    }
    { const w = G.wx, f = SIM.farmSeason(G); if (w || f) { const el = $('hTod'); el.textContent += ` · ${w ? w.nm : ''}${f ? ' · 농번기' : ''}`; el.title = (el.title ? el.title + '\n' : '') + (w && w.snow ? '눈: 높은 고개는 거의 막히고 행군·수송이 더딥니다' : w && w.flood ? '큰비: 나루를 건너는 데 하루를 기다리고 길이 진창입니다' : w && w.rain ? '비: 행군이 느리고 활·총이 덜 맞습니다' : '') + (f ? '\n농번기: 들의 군세에서 병사가 빠져나갑니다' : ''); } }
    if (UI.supOv && UI.supLgT !== G.t) { UI.supLgT = G.t; supLegend(); }
    $('wills').innerHTML = [1, 2].map(s => { const S = G.sides[s], sd = sideOf(s), w = Math.round(S.will); return `<div class="wl"><span style="color:${s === G.player ? 'var(--ink)' : ''}">${esc(sd.nm)}</span><span class="bar" title="전의 ${w} · 승점 ${SIM.vpOf(G, s)}"><i style="width:${clamp(w, 0, 130) / 1.3}%;background:${sd.c};filter:brightness(1.5)"></i></span><b>${w}</b></div>`; }).join('');
  }

  /* ---------------- 왼쪽 목록 ---------------- */
  document.querySelectorAll('#pL .tabs button').forEach(b => b.addEventListener('click', () => { UI.tab = b.dataset.tab; document.querySelectorAll('#pL .tabs button').forEach(x => x.classList.toggle('on', x === b)); UI.leftDirty = true; renderLeft(); }));
  // 에움과 병량길의 형편
  function ringTxt(p, own) {
    const s = p.sg, r = Math.round((s.ring || 0) * 100), mine = !G.player || s.side === G.player, why = [];
    if (s.ring < 0.99) { if (s.wo > 0.02) why.push(`${SIM.waterOf(G, p).nm} 물길이 열려 있음 (둘레의 포구를 빼앗으면 닫힘)`); if (s.rl > 0.02) why.push('바깥의 구원군을 막느라 손이 모자람'); if (s.ring < 0.99 - (s.wo || 0) - (s.rl || 0)) why.push(mine ? `에워싼 병력이 모자람 (빈틈없이 두르려면 약 ${fmtMen(Math.round(s.need / 100) * 100)}명, 付城을 쌓으면 덜 듦)` : '에워싼 병력이 모자람'); }
    const f = own || !G.player ? (p.food <= 0 ? '성안 병량이 바닥났습니다.' : s.net >= -0.01 ? '틈으로 드는 병량으로 버팁니다.' : `지금대로면 성안 병량은 약 ${Math.max(1, Math.round(p.food / -s.net))}일 갑니다.`) : s.fed ? '성은 틈으로 병량을 넉넉히 받고 있습니다.' : s.ring >= 0.9 ? '병량길이 끊겼습니다.' : '병량이 조금씩 새어 들어갑니다.';
    return `<b>에움 ${r}%</b>. ${f}${why.length ? ' 틈: ' + esc(why.join(' · ')) + '.' : ''}`;
  }
  function armyRow(a) {
    const m = menOf(a), sel = inSel(a), S = sideOf(a.side);
    let st = a.inPl >= 0 ? `${G.places[a.inPl].nm} 주둔` : a.bat >= 0 ? (battleOf(a.bat) || {}).nm || '회전 중' : a.st === 'siege' && a.siege >= 0 ? `${G.places[a.siege].nm} 포위` : a.st === 'rout' ? '패주' : a.path ? `행군 → ${where(G.M.vx[a.dest >= 0 ? a.dest : a.v], G.M.vy[a.dest >= 0 ? a.dest : a.v]).replace(' 부근', '')}` : (a.ord === 'entrench' ? '진지 구축 · ' : '대기 · ') + where(a.x, a.y);
    const bdg = []; if (a.bat >= 0 && SIM.trapped(G, a)) bdg.push(`<span class="badge warn" title="${esc(SIM.trapInfo(G, a).why)} 물러날 수 없고, 무너지면 항복합니다">포위됨</span>`); if (lockedA(a)) bdg.push('<span class="badge warn">대기 명령</span>'); if (a.passive) bdg.push('<span class="badge">소극</span>'); if (a.waver) bdg.push('<span class="badge warn">흔들림</span>'); if (a.fixed) bdg.push('<span class="badge">고정</span>'); if (a.food <= 0) bdg.push('<span class="badge bad">굶주림</span>');
    const mc = a.mor >= 60 ? 'var(--ok)' : a.mor >= 35 ? 'var(--warn)' : 'var(--bad)';
    return `<div class="ar ${sel ? 'sel' : ''}" data-a="${a.id}"><div class="mon" style="background:${S.c};color:${S.ink}">${esc(a.mon || '軍')}</div><div class="nm"><b>${esc(a.nm)}${bdg.join('')}</b><small>${esc(st)}</small>${ownView(a.side) ? `<span class="mini"><i style="width:${clamp(a.mor, 0, 100)}%;background:${mc}"></i></span>` : ''}</div><div class="cnt">${ownView(a.side) ? fmtMen(m) : roughMen(m)}</div></div>`;
  }
  /* ---------------- 목표 ---------------- */
  // 한 갈래를 카드로. 상대의 갈래는 겉으로 보이는 것(거점·지난 싸움)만 알려 준다
  function aimCard(r, brief) {
    const a = r.a, mine = !G.player || r.side === G.player, live = !brief && !G.over;
    const st = !live ? (a.end || a.out ? '<span class="badge">기한에 판정</span>' : '')
      : a.out ? `<span class="badge ${r.ok ? 'ok' : 'bad'}">${r.ok ? '지금은 이루어짐' : '지금은 어긋남'}</span>`
      : a.end ? `<span class="badge ${r.ok ? 'ok' : ''}">기한에 판정 · ${r.ok ? '갖춤' : `${r.n}/${r.of}`}</span>`
      : r.t0 != null && a.hold ? `<span class="badge br">${r.left < 1 ? '하루 안에 결판' : `앞으로 ${Math.ceil(r.left)}일`}</span>`
      : r.wait ? `<span class="badge warn">${a.from + 1}일째부터 셈</span>` : `<span class="badge">${r.n}/${r.of}</span>`;
    const body = a.out ? `<li>${r.out.length ? `기한 (${G.sc.days}일째)까지 상대의 ${r.out.map(o => `「${esc(o.a.nm)}」`).join(' · ')} 갈래를 막는다` : `기한 (${G.sc.days}일째)까지 상대가 어느 갈래도 이루지 못하게 한다`}</li>`
      : r.parts.map(q => {
        const hid = q.hid && !mine, c = hid || !q.of || q.of < 2 && q.l ? '' : ` <i>${q.u ? `${fmtMen(q.n)} / ${fmtMen(q.of)}${q.u}` : `${q.n}/${q.of}`}</i>`;
        const pl = q.l && !brief ? `<div class="chips">${q.l.map(x => { const p = G.PL[x.k]; return `<button data-p="${p.id}" class="${x.ok ? 'ok' : ''}" title="지도에서 보기">${esc(x.nm)}</button>`; }).join('')}</div>` : q.l ? ` <span class="pl">${q.l.map(x => esc(x.nm)).join(' · ')}</span>` : '';
        return `<li class="${!brief && q.ok && !hid ? 'ok' : ''}">${esc(q.t)}${brief ? '' : c}${hid && !brief ? ' <i>척후로 살펴야 함</i>' : ''}${pl}</li>`;
      }).join('');
    const ex = [a.k && a.k < (a.need || []).length ? (a.k === 1 ? '아래 가운데 하나' : `아래 가운데 ${a.k}가지`) : '', a.from ? `${a.from + 1}일째부터` : '', a.hold ? `갖춘 뒤 ${a.hold}일 유지` : ''].filter(Boolean).join(' · ');
    return `<div class="aimc${live && r.ok ? ' ok' : ''}"><div class="ah"><b>${esc(a.nm)}</b>${st}</div>${a.why ? `<p>${esc(a.why)}</p>` : ''}${ex ? `<small>${ex}</small>` : ''}<ul>${body}</ul>${live && !a.out && r.parts.length > 1 || live && r.parts.some(q => q.of > 1 && (mine || !q.hid)) ? `<span class="mini"><i style="width:${Math.round(100 * (mine ? r.fr : Math.min(1, r.n / r.of)))}%;background:${col(r.side)};filter:brightness(1.5)"></i></span>` : ''}</div>`;
  }
  function aimList() {
    const me = G.player || 1; if (!G.sc.aims) return '<div class="sub">정해진 갈래가 없습니다. 승점과 전의로 가립니다.</div>';
    return [me, 3 - me].map(s => `<div class="grp"><h4>${G.player ? (s === me ? '이기는 길 — 어느 하나만 이루면 됩니다' : '상대가 노리는 것') : esc(sideOf(s).nm)}</h4>${SIM.aimsOf(G, s).map(r => aimCard(r)).join('')}</div>`).join('') + '<div class="sub" style="margin:0 4px">이 밖에 ${(G.sc.minDay || 3) + 1}일째부터는 전의가 0이 된 쪽이 집니다${G.sc.collapseOK ? ' (구막부·열번은 동맹이 갖춰지고 200일이 지나거나 아이즈를 잃은 뒤부터)' : ''}. 이 탭을 열어 두면 지도에 내 목표는 금빛, 상대가 노리는 곳은 붉은 고리로 표시됩니다.</div>';
  }
  // 지도에 두를 고리: 목표 탭을 열었을 때만
  function aimMarks() {
    if (UI.tab !== 'aim' || !G.sc.aims) return UI.aimM = null; if (UI.aimMt === G.t && UI.aimM) return UI.aimM; UI.aimMt = G.t;
    const M = new Map(), me = G.player || 1; for (const s of [3 - me, me]) for (const r of SIM.aimsOf(G, s)) for (const q of r.parts) for (const x of q.l || []) { const p = G.PL[x.k]; if (!x.ok) M.set(p.id, s === me ? '#e8bd55' : '#d0513f'); }
    return UI.aimM = M;
  }
  // 날수를 세고 있는 갈래를 화면 위에 띄운다
  function aimClock() {
    const el = $('aimCd'); if (!el) return; let L = []; if (G.sc.aims && !G.over && !UI.modal) for (const s of [1, 2]) for (const r of SIM.aimsOf(G, s)) if (r.t0 != null && r.a.hold && r.ok) L.push(`<button style="--c:${sideOf(s).c}"><b>${esc(sideOf(s).nm)}</b> 「${esc(r.a.nm)}」 ${r.left < 1 ? '하루 안에 결판' : `앞으로 ${Math.ceil(r.left)}일`}</button>`);
    const h = L.join(''); if (el._h !== h) { el._h = h; el.innerHTML = h; el.hidden = !h; }
  }
  const setTab = k => { UI.tab = k; document.querySelectorAll('#pL .tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === k)); UI.leftDirty = true; renderLeft(); };
  $('aimCd').addEventListener('click', () => { if (!G) return; setTab('aim'); $('pL').classList.add('open'); });
  function renderLeft() {
    if (UI.pDown) return; UI.leftDirty = false; const el = $('pLb'); let h = '';
    if (UI.tab === 'army') {
      const sides = G.player ? [G.player] : [1, 2];
      if (G.player) h += `<label class="sub" style="display:flex;gap:8px;align-items:center;margin:0 4px 4px;cursor:pointer"><input type="checkbox" id="apChk" ${UI.autoPause ? 'checked' : ''}> 회전이 벌어지면 멈춤</label><label class="sub" style="display:flex;gap:8px;align-items:center;margin:0 4px 4px;cursor:pointer"><input type="checkbox" id="taChk" ${UI.tacAsk ? 'checked' : ''}> 회전마다 직접 지휘할지 묻기</label><div class="sub" style="margin:0 4px 8px;font-size:11.5px">Shift·Ctrl+클릭으로 여럿 고르기 · Shift+끌기로 범위 고르기</div>`;
      for (const s of sides) {
        const L = G.armies.filter(a => !a.dead && a.side === s);
        const grp = [['회전 중', a => a.bat >= 0], ['포위', a => a.st === 'siege'], ['패주', a => a.st === 'rout'], ['행군', a => !!a.path && a.bat < 0 && a.st !== 'rout'], ['주둔', a => a.inPl >= 0], ['대기', a => true]];
        const used = new Set();
        if (!G.player) h += `<div class="grp"><h4 style="color:${col(s)};filter:brightness(1.8)">${esc(sideOf(s).nm)} · ${fmtMen(SIM.sideMen(G, s))}</h4></div>`;
        for (const [nm, f] of grp) {
          const A = L.filter(a => !used.has(a.id) && f(a)); if (!A.length) continue; A.forEach(a => used.add(a.id));
          A.sort((p, q) => (cmdOK(q) - cmdOK(p)) || menOf(q) - menOf(p));
          const ids = A.filter(a => !G.player || cmdOK(a)).map(a => a.id);
          h += `<div class="grp"><h4 style="display:flex;justify-content:space-between;align-items:center">${nm} · ${A.length}${ids.length > 1 ? `<button class="badge br" data-grp="${ids.join(',')}" style="cursor:pointer;background:none">모두 고르기</button>` : ''}</h4>${A.map(armyRow).join('')}</div>`;
        }
      }
    } else if (UI.tab === 'gen') {
      const sides = G.player ? [G.player] : [1, 2];
      h += `<div class="gsort">${[['role', '군세별'], ['t', '통솔'], ['w', '무용'], ['i', '지략'], ['p', '정치']].map(([k, nm]) => `<button class="${UI.gsort === k ? 'on' : ''}" data-gs="${k}">${nm}</button>`).join('')}</div>`;
      for (const s of sides) {
        const L = G.armies.filter(a => !a.dead && a.side === s && a.gens && a.gens.length).sort((p, q) => (q.hq - p.hq) || menOf(q) - menOf(p));
        const T = (G.genT || []).filter(T => T.side === s);
        const all = []; for (const a of L) a.gens.forEach((g, i) => { if (!g.gen) all.push({ g, i, a }); });
        if (!G.player) h += `<div class="grp"><h4 style="color:${col(s)};filter:brightness(1.8)">${esc(sideOf(s).nm)} · 장수 ${all.length + T.length}</h4></div>`;
        else h += `<div class="sub" style="margin:0 4px 8px;font-size:11.5px">장수 ${all.length + T.length}명. 누르면 능력·직책·파견을 봅니다.</div>`;
        if (T.length) h += `<div class="grp"><h4>이동 중 · ${T.length}</h4>${T.map(t => { const b = G.A.get(t.to); return genRowS(t.g, null, t.side, `→ ${esc(b ? b.nm : '?')} · ${Math.max(0, t.at - G.t)}시간 남음`); }).join('')}</div>`;
        if (UI.gsort === 'role') {
          for (const a of L) {
            const gs = a.gens.map((g, i) => [g, i]).filter(([g, i]) => !g.gen || i === 0); if (!gs.length) continue;
            h += `<div class="grp"><h4 class="gah" data-a="${a.id}">${esc(a.nm)} · ${ownView(a.side) ? fmtMen(menOf(a)) : roughMen(menOf(a))} · ${esc(a.inPl >= 0 ? G.places[a.inPl].nm : where(a.x, a.y).replace(' 부근', ''))}</h4>${gs.map(([g, i]) => genRowS(g, i, a.side, '')).join('')}</div>`;
          }
        } else {
          const k = UI.gsort; all.sort((x, y) => GEN.of(y.g.ldr, y.g.sk)[k] - GEN.of(x.g.ldr, x.g.sk)[k]);
          h += `<div class="grp">${all.map(({ g, i, a }) => genRowS(g, i, a.side, esc(a.nm))).join('')}</div>`;
        }
      }
    } else if (UI.tab === 'place') {
      for (const s of [G.player || 1, 3 - (G.player || 1), 0]) {
        const L = G.places.filter(p => p.side === s && (p.vp > 0 || p.kind === 'castle')).sort((p, q) => q.vp - p.vp || q.walls - p.walls);
        if (!L.length) continue;
        h += `<div class="grp"><h4>${esc(sideOf(s).nm)} · 승점 ${SIM.vpOf(G, s)}</h4>` + L.map(p => {
          const dm = SIM.defenders(G, p).reduce((t, a) => t + menOf(a), 0);
          return `<div class="ar ${p.id === UI.selP ? 'sel' : ''}" data-p="${p.id}"><div class="mon" style="background:${col(p.side)};color:#fff;font-size:12px">${KIND[p.kind][0]}</div><div class="nm"><b>${esc(p.nm)} <span style="font-family:var(--mincho);color:var(--mute);font-weight:500">${esc(p.kj)}</span>${p.sg ? '<span class="badge bad">포위</span>' : ''}</b><small>${KIND[p.kind]}${p.walls ? ' · 성벽 ' + p.walls : ''} · 승점 ${p.vp}${dm && ownView(p.side) ? ' · 수비 ' + fmtMen(dm) : ''}</small></div><div class="cnt"></div></div>`;
        }).join('') + '</div>';
      }
    } else if (UI.tab === 'aim') h += aimList();
    else if (UI.tab === 'realm') h += rkList();
    else {
      const L = G.log.filter(e => !e.hide).slice(-150).reverse();
      h += '<div class="log">' + (L.length ? L.map(e => `<div class="${e.kind}" ${e.x != null ? `data-x="${e.x}" data-y="${e.y}"` : ''} ${e.bid ? `data-b="${e.bid}"` : ''}><time>${fmtDT(e.t)}</time>${esc(e.msg)}</div>`).join('') : '<div class="sub">아직 기록이 없습니다.</div>') + '</div>';
    }
    el.innerHTML = h;
    const ap = $('apChk'); if (ap) ap.onchange = () => { UI.autoPause = ap.checked; };
    const ta = $('taChk'); if (ta) ta.onchange = () => { UI.tacAsk = ta.checked; };
  }
  $('pLb').addEventListener('click', e => {
    if (rkClick(e)) return;
    const gb = e.target.closest('[data-grp]'); if (gb) { selectMany(gb.dataset.grp.split(',').map(Number)); return; }
    const gs = e.target.closest('[data-gs]'); if (gs) { UI.gsort = gs.dataset.gs; renderLeft(); return; }
    const gv = e.target.closest('[data-gv]'); if (gv) { openGen(UI.gm.get(+gv.dataset.gv), true); if (window.innerWidth <= 980) $('pL').classList.remove('open'); return; }
    const r = e.target.closest('[data-a],[data-p],[data-x],[data-b]'); if (!r) return;
    if (r.dataset.a) { if (e.shiftKey || e.ctrlKey || e.metaKey) { toggleArmy(+r.dataset.a); return; } selectArmy(+r.dataset.a, true); }
    else if (r.dataset.p) { selectPlace(+r.dataset.p, true); }
    else { if (r.dataset.b && battleOf(+r.dataset.b) && battleOf(+r.dataset.b).over) showReport(battleOf(+r.dataset.b)); else if (r.dataset.b) selectBattle(+r.dataset.b, true); if (r.dataset.x) centerOn(+r.dataset.x, +r.dataset.y, Math.max(V.s, V.minS * 4)); }
    if (window.innerWidth <= 980) $('pL').classList.remove('open');
  });
  for (const id of ['pL', 'pR']) { const el = $(id); el.addEventListener('pointerdown', () => { UI.pDown = true; }); window.addEventListener('pointerup', () => { UI.pDown = false; }); }

  /* ---------------- 오른쪽 정보 ---------------- */
  function selectArmy(id, center) { UI.sel = id; UI.multi = new Set([id]); UI.selP = -1; UI.selB = 0; UI.mode = null; UI.preview = null; UI.rightDirty = UI.leftDirty = true; UI.rightKey = ''; const a = G.A.get(id); if (a && center) centerOn(a.x, a.y, Math.max(V.s, V.minS * 3)); renderRight(); renderLeft(); }
  function selectPlace(id, center) { UI.selP = id; UI.sel = 0; UI.multi = new Set(); UI.selB = 0; UI.mode = null; UI.rightDirty = UI.leftDirty = true; UI.rightKey = ''; const p = G.places[id]; if (p && center) centerOn(p.x, p.y, Math.max(V.s, V.minS * 3)); renderRight(); renderLeft(); }
  function selectBattle(id, center) { UI.selB = id; UI.sel = 0; UI.multi = new Set(); UI.selP = -1; UI.mode = null; UI.rightDirty = true; UI.rightKey = ''; const B = battleOf(id); if (B && center) centerOn(B.x, B.y, Math.max(V.s, V.minS * 4)); renderRight(); }
  // 군세 여럿 고르기 (내 군세만)
  function selectMany(ids, add) {
    const own = ids.map(id => G.A.get(id)).filter(a => a && !a.dead && (G.player ? a.side === G.player : true));
    if (!own.length) return false;
    const S = add ? new Set(UI.multi) : new Set(); if (add && UI.sel) S.add(UI.sel);
    for (const a of own) S.add(a.id);
    if (G.player === 0) { const sd = G.A.get([...S][0]).side; for (const id of [...S]) if (G.A.get(id).side !== sd) S.delete(id); }
    UI.multi = S; UI.sel = S.has(UI.sel) ? UI.sel : (own.slice().sort((p, q) => menOf(q) - menOf(p))[0] || {}).id || [...S][0];
    UI.selP = -1; UI.selB = 0; UI.mode = null; UI.preview = null; UI.rightDirty = UI.leftDirty = true; UI.rightKey = ''; renderRight(); renderLeft(); return true;
  }
  function toggleArmy(id) {
    const a = G.A.get(id); if (!a) return;
    if (!UI.sel || (G.player && a.side !== G.player) || (G.A.get(UI.sel) || {}).side !== a.side) { selectArmy(id); return; }
    const S = new Set(UI.multi); if (UI.sel) S.add(UI.sel);
    if (S.has(id)) S.delete(id); else S.add(id);
    UI.multi = S; UI.sel = S.has(UI.sel) ? UI.sel : [...S][0] || 0; UI.selP = -1; UI.selB = 0; UI.mode = null;
    UI.rightDirty = UI.leftDirty = true; UI.rightKey = ''; renderRight(); renderLeft();
  }
  function deselect() { RK.ku = RK.pw = -1; UI.sel = 0; UI.multi = new Set(); UI.selP = -1; UI.selB = 0; UI.mode = null; UI.preview = null; UI.rightDirty = UI.leftDirty = true; renderRight(); }
  function meter(lb, v, max, txt, c) { return `<div class="meter"><span>${lb}</span><span class="bar"><i style="width:${clamp(v / max * 100, 0, 100)}%;background:${c}"></i></span><b>${txt}</b></div>`; }
  // 보급 형편 (고른 군세)
  function supOf(a) { const k = `${a.id}:${G.t}:${a.v}:${a.inPl}:${a.fm}`; if (UI.supK !== k) { UI.supK = k; UI.supV = SIM.supInfo(G, a); } return UI.supV; }
  // 행군: 지금 길, 행렬 길이, 실제 속도
  function marchRow(a) {
    const I = SIM.marchInfo(G, a); if (!I) return `<dt>행군 속도</dt><dd>${SIM.speedOf(G, a).toFixed(1)} km/h</dd>`;
    const R = I.road, day = I.kmh * (a.fm ? 16 : 12);
    let h = `<dt>행군</dt><dd>${a.path ? '지금' : '곁의 길'} <b>${esc(R.nm)}</b> · ${I.kmh.toFixed(1)} km/h <small class="sub2">(하루 약 ${Math.round(day)}km${a.fm ? ', 강행군' : ''})</small></dd>`;
    if (R.dens) h += `<dt>행렬</dt><dd>${I.col.toFixed(1)}km${I.jam ? ` <small class="sub2">(앞선 아군 ${fmtMen(I.jam)}명에 막힘)</small>` : ''} · ${I.colF < 0.999 ? `<span style="color:${I.colF < 0.7 ? 'var(--warn)' : 'inherit'}">속도 −${Math.round(100 * (1 - I.colF))}%</span>` : '막힘 없음'} <small class="sub2">(이 길은 ${fmtMen(I.free)}명까지 막힘 없음)</small></dd>`;
    else h += `<dt>건너기</dt><dd>배로 나눠 건넘 — 약 ${Math.round(I.men / R.ferry + (R === SIM.ROADS.w ? 10 : 1))}시간</dd>`;
    { const q = SIM.pendOf(G, a); h += `<dt>시야</dt><dd>${Math.round(SIM.visR(G, a))}km <small class="sub2">(기마 ${Math.round(100 * SIM.cavFrac(G, a))}% · 지략${a.scout ? ' · 척후' : ''})</small></dd>`;
      if (a.lossD && ownView(a.side)) { const t = lossTxt(a.lossD, false); if (t) h += `<dt>잃은 병력</dt><dd><small>${t}</small></dd>`; }
      if (q) h += `<dt>전령</dt><dd><b style="color:#7aa0d0">${esc(q.desc)}</b> · ${Math.max(1, q.at - G.t)}시간 뒤 닿음</dd>`;
      else if (G.player === a.side) { const d = SIM.msgDelay(G, a); if (d >= 0.75) h += `<dt>전령</dt><dd><small class="sub2">본진에서 명령이 닿기까지 약 ${Math.ceil(d)}시간</small></dd>`; } }
    return h;
  }
  function supBlock(a) {
    const I = supOf(a), d1 = n => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(1);
    let st, rows = '';
    if (I.kind === 'store') st = `<span style="color:var(--ok)">성안 창고</span>`;
    else if (I.kind === 'sieged') st = `<span style="color:var(--${I.fed ? 'warn' : 'bad'})">${I.fed ? '포위됨 · 틈으로 들어옴' : (G.places[a.inPl].sg || {}).ring < 0.9 ? '포위됨 · 조금씩 들어옴' : '포위되어 끊김'}</span>`;
    else if (I.kind === 'line') st = I.fed ? `<span style="color:var(--ok)">보급선 안${I.share < 0.999 ? ' (일부만 닿음)' : ''}</span>` : `<span style="color:var(--warn)">보급선 안 · 수송 모자람</span>`;
    else if (I.kind === 'cut') st = `<span style="color:var(--bad)">적에게 끊김</span>`;
    else st = `<span style="color:var(--warn)">보급선 밖 (거점에서 멂)</span>`;
    const men = SIM.menOf(a); { const w = SIM.wxAt(G, a.x, a.y), e = wxEff(w); rows += `<dt>날씨</dt><dd>${wxLine(a.x, a.y)}${e ? `<br><small class="sub2">${e}</small>` : ''}</dd>`; }
    rows += `<dt>하루 소요</dt><dd>${fmtMen(Math.round(men * SIM.RATION * (a.fm ? 1.4 : 1)))}석 <small class="sub2">(${fmtMen(men)}명 × 5합${a.fm ? ' × 강행군 1.4' : ''})</small></dd>`;
    if (I.kind === 'line' && I.line) {
      const T = I.line, use = men * I.use;
      rows += `<dt style="grid-column:1/-1">수송로 (거점 → 군세)${T.ways > 1 ? ` · ${T.ways}갈래로 나눠 나름` : ''}</dt><dd style="grid-column:1/-1"><table class="suptab"><tr><th>거점</th><th>길</th><th>수송</th><th>보냄→닿음</th></tr>${T.routes.map(r => `<tr${r.got > 1 ? '' : ' style="opacity:.5"'}><td>${esc(r.src.nm)}</td><td>${Math.round(r.km)}km${r.via.length ? `<br><small style="color:#7aa9cf">${r.via.map(esc).join(' · ')} ${Math.round(r.sea + r.riv)}km</small>` : r.sea > 1 ? ` <small>(뱃길 ${Math.round(r.sea)})</small>` : ''}${r.bnm ? `<br><small>가장 좁은 곳 ${esc(r.bnm)}</small>` : ''}</td><td>${r.day.toFixed(1)}일<br><small>${Math.round(r.eff * 100)}% 닿음</small></td><td>${r.got > 1 ? `${fmtMen(Math.round(r.sent))}→<b>${fmtMen(Math.round(r.got))}</b>` : `<small>${(G.supFlow && G.supFlow[a.side] && (G.supFlow[a.side].left.get(r.src.id) || 0) > 50) ? '쓰지 않음' : '남은 몫 없음'}</small>`}</td></tr>`).join('')}</table></dd>`;
      { const wt = T.routes.reduce((t, r) => t + (r.via.length || r.sea > 1 ? r.got : 0), 0); if (wt > 1 && T.got > 1) rows += `<dt>수운 몫</dt><dd>${Math.round(100 * wt / T.got)}% <small class="sub2">(배를 거쳐 온 병량)</small></dd>`; }
      rows += `<dt>닿는 양</dt><dd><b style="color:${I.share < 0.97 ? 'var(--warn)' : 'var(--ok)'}">${fmtMen(Math.round(T.gotUse))}</b> / ${fmtMen(Math.round(use))}명분 (먹을 몫 ${Math.round(100 * I.share)}%)${T.got - T.gotUse > 1 ? ` · 비축 +${fmtMen(Math.round(T.got - T.gotUse))}` : ''}</dd>`;
      if (T.raid > 0.02) rows += `<dt>습격당함</dt><dd><b style="color:var(--warn)">−${Math.round(100 * T.raid)}%</b> <small class="sub2">${esc([...new Set(T.routes.flatMap(r => r.raidBy))].slice(0, 3).map(i => G.places[i].nm).join('·'))} 수비대가 뒤에서 수송대를 칩니다. 성을 에워싸거나, 곁에 군세를 남겨 묶어 두면 풀립니다</small></dd>`;
      if (I.share < 0.97) rows += `<dt>모자란 까닭</dt><dd>${esc(SIM.supWhy(G, a))}</dd>`;
      rows += `<dt>하루 병량</dt><dd>쓰는 것 −${I.use.toFixed(1)} · 수송 +${(T.got / Math.max(1, men)).toFixed(2)}${I.share < 0.999 ? ` · 현지 조달 +${(I.forage * (1 - I.share)).toFixed(2)}` : ''} = <b style="color:${I.net < 0 ? 'var(--bad)' : 'var(--ok)'}">${d1(I.net)}</b> <small class="sub2">(15일치까지)</small></dd>`;
      if (I.net < 0) rows += `<dt>버팀</dt><dd>${a.food <= 0 ? '<span style="color:var(--bad)">굶주림</span>' : `약 ${Math.floor(I.days)}일 뒤 병량이 바닥남`} <small class="sub2">— 군세를 나누어 다른 거점에 기대게 하거나, 큰 가도·항구 쪽으로 옮기십시오</small></dd>`;
    }
    if (I.kind === 'sieged') { const p = G.places[a.inPl]; rows += `<dt>병량길</dt><dd>${ringTxt(p, true)}</dd>`; if (cmdOK(a) || !G.player) { const R = SIM.raidPlan(G, p, [a]); if (R) rows += `<dt>야습</dt><dd>${a.raid ? '<b>오늘 밤 나섭니다</b> · ' : ''}약 ${fmtMen(R.n)}명, 가망 ${Math.round(100 * R.c)}% <small class="sub2">(${esc(R.tgt.ldr)}의 진을 노림${p.sg.alert > 0.4 ? ' · 앞선 야습으로 경계가 높음' : ''}${R.tgt.watch ? ' · 파수를 세움' : ''})</small></dd>`; } }
    if (I.kind === 'store') rows += `<dt>하루 병량</dt><dd>쓰는 것 −${I.use.toFixed(1)} · 창고 +5 <small class="sub2">(15일치까지 채움)</small></dd>`;
    if (I.kind === 'cut' || I.kind === 'far') {
      rows += `<dt>하루 병량</dt><dd>쓰는 것 −${I.use.toFixed(1)} · 현지 조달 +${I.forage.toFixed(2)} = <b style="color:${I.net < 0 ? 'var(--bad)' : 'var(--ok)'}">${d1(I.net)}</b></dd>`;
      rows += `<dt>버팀</dt><dd>${a.food <= 0 ? '<span style="color:var(--bad)">굶주림 — 날마다 병사 2%가 흩어짐</span>' : isFinite(I.days) ? `약 ${Math.floor(I.days)}일 뒤 병량이 바닥남` : '현지 조달로 버팀'}</dd>`;
      if (I.near) rows += `<dt>가까운 보급선</dt><dd>길로 ${Math.round(I.near.km)}km${cmdOK(a) && a.bat < 0 ? ` <button class="badge" data-supgo="${I.near.v}">그리로</button>` : ''}</dd>`;
      else rows += `<dt>가까운 보급선</dt><dd><span style="color:var(--bad)">90km 안에 없음</span></dd>`;
    }
    const tip = I.kind === 'line' && !I.fed ? '거점마다 하루 내보낼 수 있는 병량(성 2~6.8만 명분 · 항구 1.5~5.5만 · 마을 0.8~3.2만 · 보루 0.3만, 석고·크기에 따라)이 있고, 길마다 하루 통행량(큰 가도 6만 · 산길 1.1만 · 고갯길 0.5만 명분)이 있습니다. 수송대는 하루 갈 때마다 실은 것의 16%를 먹고 흘립니다. 여러 군세가 같은 거점과 길을 나눠 씁니다.' : I.kind === 'cut' ? '거점에서 닿는 거리이지만 적 군세나 적의 성이 길을 막고 있습니다. 적을 몰아내거나 길을 돌아가십시오.' : I.kind === 'far' ? '보급 거점에서 수송대가 4.5일 넘게 걸리는 곳입니다 (큰 가도 하루 28km · 산길 15km · 고갯길 10km · 뱃길 90km). 성·항구를 빼앗으면 보급망이 따라 늘어납니다.' : '';
    return `<div class="blk"><h3 style="display:flex;justify-content:space-between;align-items:center">보급 · ${st}<button class="badge" data-supov="1">${UI.supOv ? '보급선 숨기기' : '지도에 보급선'}</button></h3><dl class="kv">${rows}</dl>${tip ? `<p class="sub2" style="margin:6px 0 0">${tip}</p>` : ''}</div>`;
  }
  // 진지 (고른 군세)
  function entBlock(a) {
    if (a.inPl >= 0) return '';
    const E = SIM.ENT, es = SIM.entStage(a.ent), fx = SIM.entFx(a.ent), nx = E[es + 1];
    const w = SIM.workAt(G, a.x, a.y), cap = a.ord === 'entrench' ? 1 : Math.max(SIM.ENT_PASSIVE, w ? w.lvl : 0);
    const still = a.st === 'idle' && a.bat < 0 && !a.path;
    let next = '';
    if (!still) next = a.bat >= 0 ? '싸우는 동안 진지는 조금씩 허물어집니다.' : '행군 중에는 진지가 없습니다. 멈춰 서면 목책부터 쌓고, 떠나면 쌓은 진지는 그 자리에 남습니다.';
    else if (nx && nx.at <= cap + 1e-6) { const r = SIM.entRate(a, null); next = `${nx.nm}까지 약 ${Math.max(1, Math.ceil((nx.at - a.ent) / r))}시간 (밤에는 더딤)`; }
    else if (nx) next = `그냥 머물면 목책까지만 쌓습니다. <b>진지 구축</b>(E)을 명하면 토루·해자, 진성까지 쌓습니다.`;
    else next = '진성을 다 쌓았습니다.';
    const near = !w && SIM.workAt(G, a.x, a.y, 10); if (near && still) next += ` 가까이(${Math.round(hyp(near.x - a.x, near.y - a.y))}km)에 ${near.side === a.side ? '아군이' : '적이'} 쌓은 ${E[SIM.entStage(near.lvl)].nm}이 있습니다.`;
    const eff = a.ent >= 0.05 ? `<p class="sub2" style="margin:6px 0 0">방어 +${Math.round(fx.def * 100)}% · 적 기마 돌격 −${Math.round(fx.cav * 100)}% · 총·활 엄호 +${Math.round(fx.fire * 100)}%${fx.mor ? ` · 사기 손실 −${Math.round(fx.mor * 100)}%` : ''}. 회전을 직접 지휘하면 전장에 ${E[Math.max(1, es)].nm}이 그려집니다.</p>` : '';
    return `<div class="blk"><h3>진지 · ${E[es].kj} ${E[es].nm}${a.ord === 'entrench' ? ' <small class="sub2">(구축 중)</small>' : ''}</h3>${meter('진지', a.ent, 1, Math.round(a.ent * 100) + '%', '#a8835a')}<div style="display:flex;gap:4px;margin-top:4px">${E.slice(1).map((e, i) => `<span class="badge" style="opacity:${es > i ? 1 : 0.45}">${e.kj} ${e.nm}</span>`).join('')}</div>${eff}<p class="sub2" style="margin:6px 0 0">${next}</p></div>`;
  }
  /* ---------------- 장수 카드 (오른쪽 창) ---------------- */
  const gvKey = () => UI.sel + '|' + UI.selP + '|' + UI.selB + '|' + UI.multi.size;
  function openGen(g, center) {
    if (!g) return; const w = genWhere(g); if (!w) return;
    if (w.a) { if (UI.sel !== w.a.id || isGroup()) selectArmy(w.a.id, center); }
    else { UI.sel = 0; UI.multi = new Set(); UI.selP = -1; UI.selB = 0; }
    UI.gv = g; UI.gvK = gvKey(); UI.rightKey = ''; UI.leftDirty = true; renderRight(); renderLeft();
  }
  // 직책을 맡기면 군세 능력이 어떻게 바뀌는지 (잠시 바꿔 셈하고 되돌린다)
  function rolePreview(a, g, r) {
    const keep = a.gens.map(x => x.role), b0 = GEN.army(a);
    for (const x of a.gens) if (x.role === r) x.role = ''; g.role = r; const b1 = GEN.army(a);
    a.gens.forEach((x, j) => { x.role = keep[j]; });
    return { b0, b1 };
  }
  function genView(g) {
    const w = genWhere(g), a = w.a, i = w.a ? w.i : -1, side = a ? a.side : w.T.side, S = sideOf(side), o = GEN.of(g.ldr, g.sk);
    const can = !!a && cmdOK(a) && a.bat < 0;
    let h = `<div class="blk"><div class="gh"><div class="mon" style="background:${S.c};color:${S.ink}">${esc(g.mon || [...g.ldr][0])}</div><div style="min-width:0"><b>${esc(g.ldr)}</b><small>${esc(S.nm)}${g.hq ? ' · 총대장' : ''}${a ? ` · ${esc(a.nm)}` : ' · 이동 중'}</small></div></div>`;
    h += `<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${a ? `<button class="badge br" data-back="1" style="cursor:pointer;background:none">← ${esc(a.nm)}</button>` : ''}${i >= 0 ? roleBadge(g, i) : ''}</div></div>`;
    // 능력
    h += `<div class="blk"><h3>능력</h3>${statBar('t', o.t)}${statBar('w', o.w)}${statBar('i', o.i)}${statBar('p', o.p)}`;
    h += `<dl class="kv" style="margin-top:8px"><dt>성향</dt><dd><span class="gper p-${o.per}">${PERNM[o.per]}</span> <small class="sub">${esc(GEN.PER[o.per].d)}</small></dd><dt>맡기면</dt><dd><small class="sub">${esc(GEN.mindTxt(o))}</small></dd><dt>의리</dt><dd><b class="${o.loy < 35 ? 'lo' : ''}" style="font-family:var(--mono)">${o.loy}</b> <small class="sub">${loyTxt(o.loy)}</small></dd></dl>`;
    h += `<div class="gtrs">${o.tr.length ? o.tr.map(k => `<div><span class="gtr">${k} ${esc(GEN.TR[k].nm)}</span><small>${esc(GEN.TR[k].d)}</small></div>`).join('') : '<small class="sub">특기 없음</small>'}</div>`;
    if (!o.known) h += `<div class="sub" style="margin-top:6px;font-size:11.5px">이름만 전하는 장수라 능력은 등급(${stars(g.sk)})에 맞춰 어림했습니다.</div>`;
    h += '</div>';
    // 소속
    if (!a) { const T = w.T, b = G.A.get(T.to); h += `<div class="blk"><h3>이동 중</h3><div class="sub">${esc(T.from)}에서 ${esc(b ? b.nm : '?')}(으)로 말을 달리고 있습니다. 약 ${Math.max(0, T.at - G.t)}시간 뒤에 닿습니다. 가는 동안은 어느 군세에도 들지 않습니다.</div></div>`; return { title: g.ldr, h }; }
    h += `<div class="blk"><h3>소속</h3>${armyRow(a)}<div class="sub" style="margin-top:6px">${i === 0 ? '이 군세를 지휘합니다. 통솔·무용·성향이 군세 전체의 전투력·사기에, 지략·정치가 시야·조략·조달에 쓰입니다.' : g.role ? esc(GEN.ROLE[g.role].d) : '직책 없이 따르는 부장입니다. 회전에서 날개·기마대·포대를 맡을 사람이 없으면 이 장수가 나섭니다. 특기는 (직책 없는 부장 셋까지) 군세에 쓰입니다.'}</div></div>`;
    if (!can || g.gen) {
      if (ownView(side) && G.player && !g.gen) h += `<div class="blk"><div class="note lock">${a.bat >= 0 ? '회전 중에는 장수를 바꾸거나 보낼 수 없습니다.' : '이 군세는 지금 명령을 받지 않아 임명·파견을 할 수 없습니다.'}</div></div>`;
      return { title: g.ldr, h };
    }
    // 지휘·직책
    h += '<div class="blk"><h3>임명</h3>';
    if (i > 0) {
      const c = GEN.of(a.gens[0].ldr, a.gens[0].sk), d = (k, x, y) => `<span class="${y > x ? 'up' : y < x ? 'dn' : ''}">${k} ${x}→${y}</span>`;
      h += `<div class="gapp"><button class="btn" data-gcmd="lead">지휘관으로 세우기</button><small>${d('통', c.t, o.t)} ${d('무', c.w, o.w)} ${d('지', c.i, o.i)} ${d('정', c.p, o.p)} · 지금 지휘관 ${esc(a.gens[0].ldr)}은(는) 부장이 됩니다</small></div>`;
      h += `<div class="roles">${roleList(a).map(r => { const R = GEN.ROLE[r], who = a.gens.find((x, j) => j > 0 && x.role === r); return `<button class="role${g.role === r ? ' on' : ''}" data-grole="${r}" title="${esc(R.d)}"><b>${R.kj}</b><span>${R.nm}</span><small>${who ? (who === g ? '맡고 있음' : `${esc(who.ldr)}<br>${st4(who.ldr, who.sk)}`) : r === 'staff' || r === 'qm' ? '비어 있음' : '자동'}</small></button>`; }).join('')}<button class="role${!g.role ? ' on' : ''}" data-grole=""><b>·</b><span>직책 없음</span><small>&nbsp;</small></button></div>`;
      const pv = r => {
        const { b0, b1 } = rolePreview(a, g, r), k = r === 'staff' ? 'i' : 'p', nm = r === 'staff' ? '지략' : '정치', x = b0[k], y = b1[k], cur = a.gens.find((z, j) => j > 0 && z.role === r);
        return `${GEN.ROLE[r].nm}${r === 'staff' ? '로' : '으로'} 두면 군세 ${nm} ${x} → <b class="${y > x ? 'up' : y < x ? 'dn' : ''}">${y}</b>${y < x && cur ? ` (지금 ${esc(cur.ldr)}보다 낮음)` : y === x ? ` (지휘관보다 ${nm}이 높지 않아 효과 없음)` : ''}`;
      };
      h += `<div class="sub" style="margin-top:6px;font-size:11.5px">${g.role === 'staff' || g.role === 'qm' ? '' : pv('staff') + '<br>' + pv('qm') + '<br>'}날개·기마대·포대는 회전에서 그 부대를 이끌고, 군사·병참은 본진에 남아 전열을 맡지 않습니다.</div>`;
    } else h += '<div class="sub">지휘관입니다. 다른 장수의 카드에서 [지휘관으로 세우기]를 누르면 바뀝니다.</div>';
    h += '</div>';
    // 파견
    const why = SIM.canSendGen(G, a, i, null);
    h += '<div class="blk"><h3>다른 군세로 보내기</h3>';
    if (why) h += `<div class="sub">${esc(why)}.</div>`;
    else {
      const L = G.armies.filter(b => !b.dead && b !== a && b.side === a.side).map(b => ({ b, d: hyp(b.x - a.x, b.y - a.y), h: SIM.genETA(G, a, b) })).sort((x, y) => x.d - y.d);
      if (!L.length) h += '<div class="sub">보낼 군세가 없습니다.</div>';
      else h += `<div class="gsend"><select id="gTo">${L.map(x => `<option value="${x.b.id}">${esc(x.b.nm)} · ${esc(x.b.ldr)} (${st4(x.b.ldr, x.b.sk)}) · ${x.h ? `${Math.round(x.d)}km · 약 ${x.h}시간` : '곁 · 바로'}</option>`).join('')}</select><button class="btn" data-gcmd="send">보내기</button></div><div class="sub" style="margin-top:6px;font-size:11.5px">장수는 호위 몇 기와 하루 약 ${Math.round(SIM.GEN_KMH * 24)}km를 달립니다 (길 따라 30% 더 돈다고 셈). 가는 동안은 어느 군세에도 들지 않고, 닿으면 직책 없는 부장이 됩니다. 병력은 함께 가지 않습니다.</div>`;
    }
    h += '</div>';
    return { title: g.ldr, h };
  }
  // 군세 창의 진용: 지휘관과 직책별 부장
  function jinBlock(a, can) {
    const ab = SIM.AB(a), lent = ab.tr.filter(k => !ab.own.includes(k)), gs = a.gens || [];
    const KEYS = { lead: 'twip', 'r-wing': 'twip', 'r-cav': 'twip', 'r-art': 'twip', 'r-staff': 'twip', 'r-qm': 'twip', free: 'twip' }, KN = { t: '통', w: '무', i: '지', p: '정' };
    const slot = (kj, nm, g, emp, cls) => `<div class="slot${g ? '' : ' emp'}" ${g ? `data-gv="${gid(g)}"` : ''}><span class="rk ${cls}">${kj}</span><span class="rl">${nm}</span><span class="rw">${g ? `${esc(g.ldr)}${g.hq ? ' <span class="badge br">본진</span>' : ''}` : `<em>${emp}</em>`}</span>${g ? `<span class="gk">${(o => [...KEYS[cls]].map(k => `<span class="gv${o[k] >= 80 ? ' hi' : o[k] < 45 ? ' lo' : ''}">${KN[k]}<b>${o[k]}</b></span>`).join(''))(GEN.of(g.ldr, g.sk))}</span>` : ''}</div>`;
    let h = `<div class="blk"><h3 style="display:flex;justify-content:space-between;align-items:center">진용 · 장수 ${gs.length}${can && gs.length > 1 ? '<button class="badge br" data-autor="1" style="cursor:pointer;background:none" title="비어 있거나 알맞지 않은 직책을 능력에 맞춰 다시 맡깁니다">자동 배치</button>' : ''}</h3>`;
    h += slot('將', '지휘', gs[0], '', 'lead');
    for (const r of roleList(a)) { const R = GEN.ROLE[r]; h += slot(R.kj, R.nm, gs.find((g, j) => j > 0 && g.role === r), r === 'staff' || r === 'qm' ? '비어 있음' : '자동', 'r-' + r); }
    const free = gs.filter((g, j) => j > 0 && !g.role);
    if (free.length) h += `<div class="sub" style="margin:8px 0 2px;font-size:11px;letter-spacing:.06em">직책 없음 · ${free.length}</div>` + free.map(g => slot('·', '부장', g, '', 'free')).join('');
    const d = (x, y) => y > x ? `<small class="up">+${y - x}</small>` : '';
    h += `<div class="sub" style="margin-top:8px">군세 능력 통 <b>${ab.t}</b> · 무 <b>${ab.w}</b> · 지 <b>${ab.i}</b>${d(ab.i0, ab.i)} · 정 <b>${ab.p}</b>${d(ab.p0, ab.p)}</div>`;
    if (lent.length) h += `<div class="sub" style="margin-top:4px">부장의 특기도 군세에 쓰입니다: ${lent.map(k => `<span class="gtr" title="${esc(GEN.TR[k].d)}">${k} ${esc(GEN.TR[k].nm)}</span>`).join(' ')}</div>`;
    if (can) h += `<div class="sub" style="margin-top:6px;font-size:11.5px">장수를 누르면 능력·임명·파견을 봅니다. <b>편성</b>(X)으로 곁의 군세와 장수·병력을 나눕니다.</div>`;
    return h + '</div>';
  }
  function renderRight() {
    if (UI.pDown) return; if (document.activeElement && document.activeElement.id === 'gTo') return; UI.rightDirty = false;
    const pR = $('pR'), hd = $('pRh'), body = $('pRb'), ft = $('pRf');
    if (UI.gv && (UI.gvK !== gvKey() || !genWhere(UI.gv))) UI.gv = null;
    const a = selArmy(), p = UI.selP >= 0 ? G.places[UI.selP] : null, B = UI.selB ? battleOf(UI.selB) : null;
    if (a || p || B || UI.gv) RK.ku = RK.pw = -1; const rk = rkCard();
    if (!a && !p && !B && !UI.gv && !rk) { pR.hidden = true; UI.sel = 0; return; }
    pR.hidden = false; let h = '', title = '', foot = '';
    const cmdGrid = () => `<div class="cmds">${CMDS.map(C => `<button class="cmd ${cmdOn(C) ? 'on' : ''}" data-cmd="${C.k}" ${cmdEnabled(C) ? '' : 'disabled'} title="${C.nm} (${C.key})">${C.nm}<kbd>${C.key}</kbd></button>`).join('')}</div>`;
    if (rk) { title = rk.title; h = rk.h; }
    else if (UI.gv) { const r = genView(UI.gv); title = r.title; h = r.h; }
    else if (a && isGroup()) {
      const L = group(), tot = L.reduce((t, b) => t + menOf(b), 0), ok = L.filter(cmdOK), mor = L.reduce((t, b) => t + b.mor * menOf(b), 0) / Math.max(1, tot);
      title = `군세 ${L.length}개`;
      h += `<div class="blk"><dl class="kv"><dt>병력 합계</dt><dd>${fmtMen(tot)}</dd><dt>평균 사기</dt><dd>${Math.round(mor)}</dd><dt>명령을 따름</dt><dd>${ok.length} / ${L.length}</dd></dl></div>`;
      if (G.player && ok.length) {
        foot = cmdGrid();
        h += `<div class="blk"><div class="sub">아래 명령은 고른 군세 모두에게 갑니다. 우클릭한 곳으로 저마다 길을 찾아 가고, 적을 고르면 함께 칩니다.</div></div>`;
      }
      h += `<div class="blk"><h3>고른 군세 <span style="font-weight:400">· 누르면 하나만 · Shift+누르면 빼기</span></h3>${L.map(armyRow).join('')}</div>`;
    } else if (a) {
      const own = ownView(a.side), S = sideOf(a.side), m = menOf(a), ok = cmdOK(a);
      title = a.nm;
      const stt = a.inPl >= 0 ? `${G.places[a.inPl].nm} 주둔` : a.bat >= 0 ? `회전 중 · ${(battleOf(a.bat) || {}).nm || ''}` : a.st === 'siege' && a.siege >= 0 ? `${G.places[a.siege].nm} 포위` : a.st === 'rout' ? `패주 · ${where(a.x, a.y)}` : a.path ? `행군 · ${where(a.x, a.y)}` : `${a.ord === 'entrench' ? '진지 구축' : '대기'} · ${where(a.x, a.y)}`;
      h += `<div class="blk"><div class="gh"><div class="mon" style="background:${S.c};color:${S.ink}">${esc(a.mon || '軍')}</div><div><b>${esc(a.ldr)}</b><small>${esc(S.nm)} · <span class="stars" title="장수 등급 ${a.sk}">${stars(a.sk)}</span></small></div></div>${own || !G.player ? '' : `<div style="margin-top:6px">${genLine(a.gens && a.gens[0] ? a.gens[0] : { ldr: a.ldr, sk: a.sk }, true)}</div>`}<div class="sub" style="margin-top:8px">${esc(stt)}</div></div>`;
      if (own || !G.player) h += jinBlock(a, cmdOK(a) && a.bat < 0);
      if (own || !G.player) {
        const mc = a.mor >= 60 ? 'var(--ok)' : a.mor >= 35 ? 'var(--warn)' : 'var(--bad)';
        h += `<div class="blk"><h3>군세</h3>${meter('병력', m, Math.max(m, a.men0), fmtMen(m), '#c9b48a')}${meter('사기', a.mor, 100, Math.round(a.mor), mc)}${meter('피로', a.fat, 100, Math.round(a.fat), a.fat > 60 ? 'var(--bad)' : '#9d8f74')}${a.inPl >= 0 && G.places[a.inPl].sg ? (p => meter('병량', Math.max(0, p.food), p.food0, p.food <= 0 ? '없음' : p.food.toFixed(0) + '일', p.food <= 5 ? 'var(--bad)' : '#9fb07a'))(G.places[a.inPl]) : meter('병량', a.food, 15, a.food <= 0 ? '없음' : a.food.toFixed(0) + '일', a.food <= 2 ? 'var(--bad)' : '#9fb07a')}`;
        h += `<dl class="kv" style="margin-top:8px"><dt>질</dt><dd>${quality(a.q)}</dd>${marchRow(a)}${a.path ? `<dt>목적지</dt><dd>${esc(where(G.M.vx[a.dest], G.M.vy[a.dest]).replace(' 부근', ''))} · ${etaTxt(pathHours(a), a.fm)}</dd>` : ''}</dl>`;
        h += supBlock(a) + entBlock(a);
        if (a.routN || a.strag > 50) h += `<div class="note" style="margin-top:8px;border-color:#7b3a30">${a.routN ? `최근 패주 ${a.routN}번${a.routN >= 2 ? ' — 한 번 더 무너지면 군세가 흩어집니다' : ''}. ` : ''}${a.strag > 50 ? `흩어진 병사 약 ${fmtMen(a.strag)}명이 보급을 받으며 쉬면 조금씩 돌아옵니다.` : ''}</div>`;
        h += `<div class="ut" style="margin-top:10px">${Object.keys(a.units).filter(k => a.units[k] >= 1).map(k => `<span>${esc((G.ut[k] || { nm: k }).nm)}</span><span>${fmtMen(a.units[k])}</span>`).join('')}</div></div>`;
      } else {
        h += `<div class="blk"><h3>정탐</h3><dl class="kv"><dt>병력</dt><dd>${roughMen(m)}</dd><dt>상태</dt><dd>${ST[a.st] || a.st}</dd><dt>사기</dt><dd>${a.mor >= 60 ? '높음' : a.mor >= 35 ? '보통' : '낮음'}</dd><dt>장수</dt><dd>${(a.gens || []).length}명</dd></dl>${a.waver ? '<div class="note">이 장수는 형세를 살피고 있다는 소문이 있습니다.</div>' : ''}</div>`;
      }
      if (own && G.player) {
        let why = '';
        if (lockedA(a)) why = a.lock.why || '아직 움직이지 않습니다.';
        else if (a.passive) why = '이 군세는 스스로 판단하며 명령을 따르지 않습니다.';
        else if (a.waver) why = (G.sc.waverInfo && G.sc.waverInfo(G, a)) || '이 장수는 마음이 흔들리고 있어 명령을 따르지 않습니다. 회전의 형세에 따라 움직입니다.';
        else if (a.fixed) why = '이 군세는 성을 지키며 움직이지 않습니다.';
        if (why) h += `<div class="blk"><div class="note lock">${esc(why)}</div>${a.waver && G.sc.persuade ? `<div style="margin-top:8px"><button class="btn pri" data-pers="${a.id}">설득 (사자 보내기)</button></div>` : ''}</div>`;
        else foot = cmdGrid();
      }
      // 같은 성·같은 자리의 군세 (깃발이 겹쳐 누르기 어려울 때)
      const here = a.inPl >= 0 ? G.places[a.inPl] : SIM.nearPlace(G, a.x, a.y, 3);
      const mates = G.armies.filter(b => b !== a && !b.dead && b.side === a.side && seen(b) && (a.inPl >= 0 ? b.inPl === a.inPl || (b.inPl < 0 && hyp(b.x - a.x, b.y - a.y) < 3) : hyp(b.x - a.x, b.y - a.y) < 3));
      if (mates.length || here) {
        h += `<div class="blk"><h3 style="display:flex;justify-content:space-between;align-items:center">${here ? esc(here.nm) + '의 군세' : '같은 자리의 군세'}${here ? `<button class="badge br" data-pl="${here.id}" style="cursor:pointer;background:none">${KIND[here.kind]} 보기</button>` : ''}</h3>${mates.map(armyRow).join('') || '<div class="sub">다른 군세 없음</div>'}`;
        const ids = [a, ...mates].filter(b => !G.player || cmdOK(b)).map(b => b.id);
        if (ids.length > 1 && (ownView(a.side))) h += `<div style="margin-top:6px"><button class="btn" data-grp="${ids.join(',')}">이곳 군세 모두 고르기</button></div>`;
        h += '</div>';
      }
      if (a.note) h += `<div class="blk"><div class="sub">${esc(a.note)}</div></div>`;
    } else if (p) {
      title = p.nm; const own = ownView(p.side), defs = SIM.defenders(G, p), dm = defs.reduce((t, b) => t + menOf(b), 0), vis = own || visibleXY(p.x, p.y);
      h += `<div class="blk"><div class="gh"><div class="mon" style="background:${col(p.side)};color:#fff">${KIND[p.kind][0]}</div><div><b>${esc(p.nm)} <span style="font-weight:600;color:var(--mute)">${esc(p.kj)}</span></b><small>${esc(sideOf(p.side).nm)} · ${KIND[p.kind]}</small></div></div></div>`;
      h += `<div class="blk"><dl class="kv"><dt>성벽</dt><dd>${p.walls ? `<span class="stars">${stars(p.walls)}</span>` : '없음'}${p.steep ? ` · ${p.steep >= 1 ? '벼랑과 물에 둘러싸인 험한 자리' : '오르기 어려운 자리'}` : ''}</dd><dt>승점</dt><dd>${p.vp}</dd>${p.kind === 'castle' && own ? `<dt>성안 병량</dt><dd>${Math.max(0, p.food).toFixed(0)} / ${p.food0}일</dd>` : ''}<dt>수비</dt><dd>${dm ? (vis ? (own ? fmtMen(dm) : roughMen(dm)) : '알 수 없음') : '없음'}</dd>${p.kind === 'castle' || p.kind === 'fort' ? `<dt>수용 한계</dt><dd>${fmtMen(SIM.roomOf(p))}${own && dm > 0 ? ` <small class="sub2">(${Math.round(100 * dm / SIM.roomOf(p))}% 참${dm > SIM.roomOf(p) * 1.05 ? ' — <span style="color:var(--bad)">너무 많아 병이 돕니다</span>' : ''})</small>` : ''}</dd>` : ''}</dl>`;
      if (p.sg) h += `<div class="note" style="border-color:#7b3a30">${esc(sideOf(p.sg.side).nm)}에 포위된 지 ${Math.floor((G.t - p.sg.t0) / 24)}일. ${ringTxt(p, own)}<br>성벽 무너짐 ${Math.round(p.sg.breach * 100)}%${p.sg.tsuke ? ` · 付城 ${Math.round(p.sg.tsuke * 100)}%` : ''}${own ? ` · 병량 ${Math.max(0, p.food).toFixed(0)}일` : ''}. 성벽이 다 무너지거나 병량이 떨어지거나 수비의 기세가 꺾이면 성문을 엽니다. 대포 없이는 성벽이 몇 달에 걸쳐 무너지므로, 보통은 付城(T)을 둘러 쌓아 굶기고 조략(P)으로 성주를 달랩니다. 성 쪽은 구원군(後詰)이 포위를 풀어 줄 때까지 버팁니다.</div>`;
      { const g = (own || vis) && SIM.castleGrip(G, p, 3 - p.side); if (g && g.q >= 0.004) h += `<div class="sub" style="margin-top:8px"><b>누르는 둘레 ${g.r.toFixed(1)}km</b> · 이 안을 지나는 ${own ? '적' : '아군'} 수송을 1km마다 ${(g.q * 100).toFixed(1)}%씩 덜어 냅니다. ${own ? '수비대가 많을수록 넓고 셉니다.' : '에워싸거나 곁에 군세를 두면 풀립니다.'}</div>`; }
      h += `<div class="sub" style="margin-top:8px">날씨 ${wxLine(p.x, p.y)}</div>`;
      if (p.note) h += `<div class="sub" style="margin-top:8px">${esc(p.note)}</div>`;
      h += '</div>';
      if (defs.length && (own || !G.player)) { const ids = defs.filter(b => !G.player || cmdOK(b)).map(b => b.id); h += `<div class="blk"><h3>성안의 군세</h3>${defs.map(armyRow).join('')}${ids.length > 1 ? `<div style="margin-top:6px"><button class="btn" data-grp="${ids.join(',')}">성안 군세 모두 고르기</button></div>` : ''}</div>`; }
      const bes = G.armies.filter(b => !b.dead && b.siege === p.id && b.side !== p.side && seen(b));
      if (bes.length) h += `<div class="blk"><h3>둘러싼 군세</h3>${bes.map(armyRow).join('')}</div>`;
      const near = G.armies.filter(b => !b.dead && b.inPl < 0 && b.siege !== p.id && hyp(b.x - p.x, b.y - p.y) < 4 && seen(b));
      if (near.length) h += `<div class="blk"><h3>성 밖</h3>${near.map(armyRow).join('')}</div>`;
    } else if (B) {
      title = B.nm;
      h += `<div class="blk"><div class="sub">${B.over ? '끝난 회전' : `${B.hrs}시간째`} · ${TERR[B.terr] || ''}${B.pass ? ' · 길목' : ''}${B.assault < 0 && FL.realAt(G, B.x, B.y) ? ` · 실측 전장 「${FL.realAt(G, B.x, B.y).nm}」` : ''}${B.assault >= 0 ? ' · 강습' : ''}${B.tb > 1.05 && B.def ? ` · ${esc(sideOf(B.def).nm)} 지형 이점 ×${B.tb.toFixed(2)}` : ''}</div></div>`;
      for (const s of [1, 2]) {
        const S = B.s[s], L = B.over ? [...S.ids].map(id => G.A.get(id)).filter(b => b && !b.dead) : SIM.inBattle(G, B, s), now = B.over ? Math.max(0, S.men0 - S.lost) : L.reduce((t, b) => t + menOf(b), 0);
        h += `<div class="blk"><h3 style="color:${col(s)};filter:brightness(1.9)">${esc(sideOf(s).nm)}${B.att === s ? ' · 공격' : B.def === s ? ' · 방어' : ''}</h3><dl class="kv"><dt>처음</dt><dd>${G.player && s !== G.player ? roughMen(S.men0) : fmtMen(S.men0)}</dd><dt>${B.over ? '남음' : '지금'}</dt><dd>${G.player && s !== G.player ? roughMen(now) : fmtMen(now)}</dd><dt>손실</dt><dd>${G.player && s !== G.player ? roughMen(S.lost) : fmtMen(S.lost)}</dd></dl><div style="margin-top:6px">${L.map(armyRow).join('')}</div>`;
        if (G.player === s && L.some(a => cmdOK(a) && a.inPl < 0) && !B.over) h += `<div class="row" style="display:flex;gap:6px;margin-top:6px"><button class="btn" data-wd="all">모두 퇴각</button></div>`;
        h += '</div>';
      }
      if (tacOK(B)) h += `<div class="blk"><button class="btn pri" data-tac="${B.id}" style="width:100%">직접 지휘 (전장 펼치기)</button><div class="sub" style="margin-top:6px;font-size:11.5px">부대를 배치하고 전선을 그어 직접 지휘합니다.</div></div>`;
      if (B.log.length) h += `<div class="blk"><h3>경과</h3><div class="log">${B.log.slice(-12).reverse().map(l => `<div><time>${fmtDT(l.t)}</time>${esc(l.msg)}</div>`).join('')}</div></div>`;
      if (B.over) h += `<div class="blk"><button class="btn pri" data-rep="${B.id}">전투 보고</button></div>`;
    }
    const key = title + '|' + h + '|' + foot;
    if (key === UI.rightKey) return; UI.rightKey = key;
    const keepSel = UI.gv && $('gTo') ? $('gTo').value : null;
    if (rk) hd.innerHTML = title; else hd.textContent = title; body.innerHTML = h; ft.innerHTML = foot; ft.hidden = !foot;
    if (keepSel && $('gTo') && [...$('gTo').options].some(o => o.value === keepSel)) $('gTo').value = keepSel;
  }
  $('pRf').addEventListener('click', e => { const c = e.target.closest('[data-cmd]'); if (c && !c.disabled) { runCmd(c.dataset.cmd); UI.rightKey = ''; renderRight(); } });
  function genAct(k, el) {
    const g = UI.gv, w = g && genWhere(g); if (!w || !w.a || !cmdOK(w.a) || w.a.bat >= 0) return; const a = w.a;
    if (k === 'lead') { if (SIM.setCommander(G, a, w.i)) note(`${g.ldr}이(가) ${a.nm}을(를) 지휘합니다`); }
    else if (k === 'role') { const r = el.dataset.grole; if (SIM.setRole(G, a, w.i, r)) note(r ? `${g.ldr}: ${a.nm}의 ${GEN.ROLE[r].nm}을(를) 맡습니다` : `${g.ldr}: 직책을 내려놓습니다`); }
    else if (k === 'send') {
      const b = G.A.get(+($('gTo') || {}).value); if (!b) return; const h = SIM.genETA(G, a, b);
      if (SIM.sendGen(G, a, w.i, b)) note(h ? `${g.ldr}이(가) ${b.nm}(으)로 떠납니다 · 약 ${h}시간` : `${g.ldr}이(가) ${b.nm}에 듭니다`);
    }
    UI.gvK = gvKey(); UI.rightKey = ''; UI.leftDirty = true; renderRight(); renderLeft();
  }
  $('pRb').addEventListener('change', e => { if (e.target.id === 'gTo') e.stopPropagation(); });
  $('pRb').addEventListener('click', e => {
    const rl = e.target.closest('[data-rp],[data-rk]'); if (rl) { if (rl.dataset.rp) rkPick('pw', +rl.dataset.rp); else rkPick('ku', +rl.dataset.rk); return; }
    const c = e.target.closest('[data-cmd]'); if (c && !c.disabled) { runCmd(c.dataset.cmd); UI.rightKey = ''; renderRight(); return; }
    if (e.target.closest('[data-back]')) { UI.gv = null; UI.rightKey = ''; UI.leftDirty = true; renderRight(); renderLeft(); return; }
    const gc = e.target.closest('[data-gcmd]'); if (gc) { genAct(gc.dataset.gcmd, gc); return; }
    const gr = e.target.closest('[data-grole]'); if (gr) { genAct('role', gr); return; }
    const gv = e.target.closest('[data-gv]'); if (gv) { openGen(UI.gm.get(+gv.dataset.gv)); return; }
    if (e.target.closest('[data-autor]')) { const a = selArmy(); if (a && cmdOK(a)) { for (const g of a.gens) g.role = ''; GEN.autoRoles(a, G.era); a._ab = null; note(`${a.nm}: 직책을 능력에 맞춰 다시 맡겼습니다`); UI.rightKey = ''; UI.leftDirty = true; renderRight(); } return; }
    const gb = e.target.closest('[data-grp]'); if (gb) { selectMany(gb.dataset.grp.split(',').map(Number)); return; }
    const cm = e.target.closest('[data-cmdr]'); if (cm) { const a = selArmy(); if (a && cmdOK(a)) { const g = a.gens[+cm.dataset.cmdr]; SIM.setCommander(G, a, +cm.dataset.cmdr); note(`${g.ldr}이(가) ${a.nm}을(를) 지휘합니다`); UI.rightKey = ''; UI.leftDirty = true; renderRight(); } return; }
    const pl = e.target.closest('[data-pl]'); if (pl) { selectPlace(+pl.dataset.pl); return; }
    const ps = e.target.closest('[data-pers]'); if (ps) { const a = G.A.get(+ps.dataset.pers); if (a && G.sc.persuade) { const r = G.sc.persuade(G, a); note(r.msg, r.ok ? 'event' : 'info'); UI.rightKey = ''; UI.leftDirty = true; renderRight(); } return; }
    const r = e.target.closest('[data-a]'); if (r) { if (e.shiftKey || e.ctrlKey || e.metaKey) toggleArmy(+r.dataset.a); else selectArmy(+r.dataset.a, !isGroup()); return; }
    const sg = e.target.closest('[data-supgo]'); if (sg) { const a = selArmy(); if (a && cmdOK(a) && a.bat < 0) { snap(a); if (SIM.order(G, a, +sg.dataset.supgo, { ord: 'move' })) note(`${a.ldr}: 가장 가까운 보급선으로 갑니다`); } UI.rightKey = ''; renderRight(); return; }
    if (e.target.closest('[data-supov]')) { toggleSup(); UI.rightKey = ''; renderRight(); return; }
    const w = e.target.closest('[data-wd]'); if (w) { const B = battleOf(UI.selB); if (B) { const stuck = []; for (const a of SIM.inBattle(G, B, G.player)) if (cmdOK(a) && a.inPl < 0 && !SIM.withdraw(G, a, null, true)) stuck.push(a); if (stuck.length) note(`${stuck.map(a => a.ldr).join(' · ')}: ${SIM.trapInfo(G, stuck[0]).why} 물러날 수 없습니다`); } UI.rightKey = ''; renderRight(); return; }
    const rp = e.target.closest('[data-rep]'); if (rp) showReport(battleOf(+rp.dataset.rep));
    const tb = e.target.closest('[data-tac]'); if (tb) openTac(battleOf(+tb.dataset.tac));
  });
  $('pRx').addEventListener('click', deselect);

  /* ---------------- 알림 ---------------- */
  function pushToast(e) { UI.toasts.push({ e, t: performance.now() }); if (UI.toasts.length > 4) UI.toasts.shift(); renderToasts(); }
  function renderToasts() { $('toasts').innerHTML = UI.toasts.map(o => `<div class="toast ${o.e.kind}">${esc(o.e.msg)}</div>`).join(''); }
  function tickToasts(ts) {
    const n = UI.toasts.length; UI.toasts = UI.toasts.filter(o => ts - o.t < 6500); if (UI.toasts.length !== n) renderToasts();
    if (UI.bannerT && ts > UI.bannerT) hideBanner();
  }
  function showBanner(msg) { const b = $('banner'); b.textContent = msg; b.hidden = false; UI.bannerT = performance.now() + 9000; }
  function hideBanner() { $('banner').hidden = true; UI.bannerT = 0; }

  /* ---------------- 모달 ---------------- */
  function openModal(html, onClick) { UI.modal = true; $('mcard').innerHTML = html; $('modal').hidden = false; UI.modalClick = onClick; const f = $('mcard').querySelector('.btn.pri'); if (f) f.focus(); }
  function closeModal() { UI.modal = null; $('modal').hidden = true; UI.modalClick = null; $('mcard').classList.remove('wide'); }
  $('mcard').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b && UI.modalClick) UI.modalClick(b.dataset.m); });
  $('modal').addEventListener('click', e => { if (e.target === $('modal') && UI.modalDismiss) { closeModal(); } });
  // 손실의 갈래 (전사·부상·도주·포로·낙오). 적은 어림수로
  function lossTxt(L, rough) {
    if (!L) return ''; const f = n => (rough ? roughMen(n) : fmtMen(Math.round(n)));
    return [['전사', L.kia], ['부상', L.wia], ['도주', L.fled], ['포로', L.pow], ['낙오', L.strag]].filter(x => x[1] >= 50).map(x => `${x[0]} ${f(x[1])}`).join(' · ');
  }
  function showReport(B) {
    if (!B) return;
    const W = B.winner, me = G.player;
    const head = W ? (me ? (W === me ? '승리' : '패배') : sideOf(W).nm + ' 승리') : '양군 물러남';
    const rows = [1, 2].map(s => { const S = B.s[s], ids = [...S.ids].map(id => G.A.get(id)).filter(Boolean); return `<tr><td><b style="color:${col(s)}">${esc(sideOf(s).nm)}</b>${B.att === s ? ' (공격)' : B.def === s ? ' (방어)' : ''}<div class="sub2">${ids.map(a => esc(a.ldr)).join(' · ')}</div>${S.lossD ? `<div class="sub2">${lossTxt(S.lossD, me && s !== me)}</div>` : ''}</td><td class="n">${fmtMen(S.men0)}</td><td class="n">${fmtMen(S.lost)}</td><td class="n">${S.rout}</td></tr>`; }).join('');
    UI.modalDismiss = true;
    openModal(`<div class="sub2">${fmtDT(B.t0)} – ${fmtDT(B.t1 || G.t)} · ${B.hrs}시간 교전 · ${TERR[B.terr] || ''}${B.pass ? ' · 길목' : ''}</div><h1>${esc(B.nm)} — ${head}</h1>
      <table><tr><th>진영</th><th style="text-align:right">병력</th><th style="text-align:right">손실</th><th style="text-align:right">패주 군세</th></tr>${rows}</table>
      ${B.shock ? `<p class="sub2">이 패배로 ${esc(sideOf(3 - W).nm)}의 전의가 ${B.shock.toFixed(0)} 꺾였습니다.</p>` : ''}
      ${B.log.length ? `<h2>경과</h2><div class="blog">${B.log.map(l => `<div>${fmtDT(l.t)} · ${esc(l.msg)}</div>`).join('')}</div>` : ''}
      <div class="row"><button class="btn" data-m="go">전장 보기</button><button class="btn pri" data-m="ok">계속</button></div>`, m => { closeModal(); if (m === 'go') centerOn(B.x, B.y, Math.max(V.s, V.minS * 5)); });
  }
  function showEnd() {
    if (!G || !G.over) return;
    const o = G.over, me = G.player, W = o.side;
    const head = me ? (W === me ? '승리' : '패배') : (W ? sideOf(W).nm + ' 승리' : '무승부');
    const rows = [1, 2].map(s => { const S = G.sides[s]; return `<tr><td><b style="color:${col(s)}">${esc(sideOf(s).nm)}</b>${S.lossD ? `<div class="sub2">${lossTxt(S.lossD, false)}</div>` : ''}</td><td class="n">${fmtMen(S.men0)}</td><td class="n">${fmtMen(S.lost)}</td><td class="n">${fmtMen(SIM.sideMen(G, s))}</td><td class="n">${S.won}</td><td class="n">${SIM.vpOf(G, s)}</td><td class="n">${Math.round(S.will)}</td></tr>`; }).join('');
    const big = G.done.filter(B => B.s[1].men0 + B.s[2].men0 >= 15000).slice(0, 8);
    UI.modalDismiss = true;
    openModal(`<div class="sub2">${esc(G.sc.name)} · ${fmtDate(G.t)} · ${Math.floor(G.t / 24) + 1}일째</div><h1>${head}</h1><p>${esc(o.why)}</p>
      <table><tr><th>진영</th><th style="text-align:right">처음</th><th style="text-align:right">손실</th><th style="text-align:right">남은 병력</th><th style="text-align:right">회전 승</th><th style="text-align:right">승점</th><th style="text-align:right">전의</th></tr>${rows}</table>
      ${G.sc.aims ? `<h2>양쪽의 목표</h2><table class="aimE">${[1, 2].flatMap(s => SIM.aimsOf(G, s).map(r => { const w = o.side === s && o.aim === r.a.nm; return `<tr${w ? ' class="w"' : ''}><td><b style="color:${col(s)}">${esc(sideOf(s).nm)}</b></td><td>${esc(r.a.nm)}</td><td class="n">${w ? '이룸' : r.a.out || r.a.end && o.kind !== 'time' ? '—' : r.ok ? '갖춤' : `${r.n}/${r.of}`}</td></tr>`; })).join('')}</table>` : ''}
      ${big.length ? `<h2>큰 회전</h2><table>${big.map(B => `<tr><td>${fmtDT(B.t0)}</td><td>${esc(B.nm)}</td><td>${B.winner ? esc(sideOf(B.winner).nm) + ' 승' : '무승부'}</td><td class="n">${fmtMen(B.s[1].men0 + B.s[2].men0)}</td></tr>`).join('')}</table>` : ''}
      <div class="row"><button class="btn" data-m="map">지도 계속 보기</button><button class="btn" data-m="menu">다른 시나리오</button><button class="btn pri" data-m="again">다시 하기</button></div>`,
      m => { closeModal(); if (m === 'again') start(G.sc, G.player); else if (m === 'menu') showStart(); });
  }
  function showBrief() {
    const sc = G.sc, me = G.player;
    UI.modalDismiss = false;
    openModal(`<div class="sub2">${esc(sc.dateNote || '')} · ${esc(sc.op)}</div><h1>${esc(sc.name)}</h1><p>${esc(sc.desc)}</p>
      ${me ? `<h2>${esc(sideOf(me).nm)}의 목표</h2><p>${esc(sc.goal[me])}</p>${sc.aims ? `<h2>이기는 길</h2><p class="sub2">어느 하나만 이루면 이깁니다. 진척은 왼쪽 「목표」 탭에서 봅니다.</p><div class="aims">${SIM.aimsOf(G, me).map(r => aimCard(r, true)).join('')}</div><h2>상대가 노리는 것 · ${esc(sideOf(3 - me).nm)}</h2><div class="aims">${SIM.aimsOf(G, 3 - me).map(r => aimCard(r, true)).join('')}</div>` : ''}` : `<h2>관전</h2><p>두 진영 모두 AI가 지휘합니다. 시간을 빠르게 돌려 전역의 흐름을 지켜보십시오. 군세를 누르면 상태를 볼 수 있습니다.</p>`}
      <p class="sub2">${esc(sc.intro)}</p>
      <h2>다루는 법</h2><ul class="sub2" style="margin:0;padding-left:18px"><li>군세 깃발을 누르고 지도에서 <b>우클릭</b>하면 그곳으로 갑니다. 적 깃발을 고르면 쫓아가 칩니다.</li><li>적과 ${sc.contact || 3}km 안에서 맞닥뜨리면 회전이 벌어집니다. 낮에만 싸우고, 밤에는 진을 거둡니다. 지형·진지·고갯길은 지키는 쪽을 돕습니다.</li><li>적 성에 닿으면 포위합니다. 성벽이 날마다 무너지고, 다 무너지거나 병량이 떨어지면 항복합니다. [강습]으로 성벽을 오를 수도 있지만 성벽이 남아 있을수록 피해가 큽니다. 지키는 군세가 없는 성·마을은 곁을 지나가기만 해도 넘어옵니다.</li><li>아군 거점에서 멀어지면 보급이 끊겨 병량이 줄고, 굶주리면 병력과 사기가 빠집니다.</li><li>회전에서 지면 전의가 꺾입니다. 전의가 0이 되면 전쟁을 이어갈 수 없습니다.</li></ul>
      <div class="row"><button class="btn" data-m="menu">돌아가기</button><button class="btn pri" data-m="go">시작</button></div>`,
      m => { closeModal(); if (m === 'menu') showStart(); else { setPaused(false); } });
  }
  function showHelp() {
    const was = UI.paused; setPaused(true); UI.modalDismiss = true;
    openModal(`<h1>도움말</h1>
      <h2>지도</h2><p class="sub2">끌어서 옮기고, 휠이나 두 손가락으로 확대합니다. 붉은 선은 가도, 점선은 나루와 뱃길입니다. 군세는 가도만 따라 움직입니다. 높은 산지에는 길이 없습니다.</p>
      <h2>단축키</h2><table>
      <tr><td>스페이스</td><td>멈춤 · 계속</td><td>1–5</td><td>속도 (한 초에 1·3·6·12·24시간)</td></tr>
      <tr><td>M</td><td>이동</td><td>F</td><td>강행군 (빠르지만 피로)</td></tr>
      <tr><td>S</td><td>정지</td><td>E</td><td>진지 구축 (목책 → 토루 → 진성, 방어 +50%까지)</td></tr>
      <tr><td>Z · Backspace</td><td colspan="3">명령 취소 — 시간이 흐르기 전이면 방금 내린 명령을 되돌리고 (성에서 나온 것·들어간 것까지), 흐른 뒤면 지금 하던 행군·공격·포위·진지 구축을 거두고 그 자리에 멈춥니다</td></tr>
      <tr><td>I / O</td><td>입성 · 출성</td><td>A</td><td>강습</td></tr>
      <tr><td>N</td><td>야습 (포위된 성에서 밤에 나가 침)</td><td>W</td><td>야간 경계 (에워싼 군세가 파수를 세움)</td></tr>
      <tr><td>T</td><td>付城 (포위한 성 둘레에 맞은편 성을 쌓아 굶김)</td><td>P</td><td>조략 (성주에게 사자를 보냄, 이틀에 한 번)</td></tr>
      <tr><td>K</td><td colspan="3">척후 — 기마를 넓게 내보내 시야 +14km (행군 −8%)</td></tr>
      <tr><td>X / J</td><td>편성 (병력·장수 나누기) · 합류</td><td>R</td><td>회전에서 퇴각</td></tr>
      <tr><td>Tab</td><td>다음 아군 군세</td><td>Esc</td><td>선택 풀기</td></tr>
      <tr><td>Shift·Ctrl+클릭</td><td>군세 더하기·빼기</td><td>Shift+끌기</td><td>범위 안 군세 모두 고르기</td></tr>
      <tr><td>Ctrl+A</td><td>성 밖의 내 군세 모두 고르기</td><td>같은 곳 다시 클릭</td><td>겹친 깃발·성 차례로 고르기</td></tr></table>
      <h2>회전</h2><p class="sub2">맞닥뜨린 첫 시간에는 진을 펼칩니다. 처음 두 시간은 철포와 포의 사격이, 그 뒤로는 창·검·기마의 돌격이 승패를 가릅니다. 사기가 무너진 군세는 패주하고, 상대에 기마가 많을수록 추격으로 크게 잃습니다. 패주한 군세에서는 병사들이 흩어져 달아나며(일부만 며칠에 걸쳐 돌아옵니다), 열이틀 안에 세 번 패주하면 군세가 흩어져 사라집니다. 회전 중에 다른 곳을 고르면 그쪽으로 물러납니다. 싸우다 물러나면 후위가 남아 싸우므로 적의 기마와 우세에 따라 4~7%를 잃고(그 일부는 뒤처졌다 돌아옴), 사흘 안에 거듭 싸우다 물러날수록 커져 세 번째에는 무너집니다. 회전은 시간 제한 없이 한쪽이 물러나기로 하거나, 무너지거나, 항복할 때까지 이어집니다 (밤에는 칼을 거두고 이튿날 다시 붙습니다). 회전이 벌어지면 <b>회전을 피함</b>으로 진을 펼치기 전에 물러날 수 있습니다. 싸우지 않았으므로 잃는 병력은 1% 안팎이고 대부분 뒤처졌다가 돌아옵니다. 거듭 피해도 군세가 무너지지 않으며, 대신 사기와 체력이 조금씩 깎입니다. 다만 12km 안의 적에게 사방을 에워싸였거나(150° 넘게 트인 쪽이 없음) 적을 피해 빠져나갈 길이 없으면 <b>포위됨</b>: 회전을 피하거나 물러날 수 없고, 무너지면 군세 전체가 항복합니다.</p>
      <h2>성과 거점</h2><p class="sub2">지키는 군세가 없는 성·마을은 아군이 곁을 지나가기만 해도 넘어옵니다. 아군이 휩쓴 땅에서 구원이 먼 작은 빈 성·마을은 스스로 귀순하기도 합니다 (도읍과 큰 성은 직접 들어가야 합니다). 수비가 있는 성은 에워싸면 성벽이 조금씩 무너지지만, 대포 없이는 몇 달이 걸립니다. 그래서 보통은 <b>付城</b>(T)을 둘러 쌓아 몰래 드는 병량을 끊고 굶기며 (付城이 높을수록 성 안 병량이 빨리 줄고, 쌓은 군세는 진지에 든 것처럼 구원군을 막습니다), <b>조략</b>(P)으로 성주에게 사자를 보냅니다. 조략의 가망은 내 장수의 지략, 성주의 의리, 성 안 병량, 무너진 성벽, 그 진영의 전의에 달렸고, 큰 군세가 든 성이나 도읍은 쉽게 내놓지 않습니다. 성을 내놓은 수비병은 무기를 들고 아군 성으로 물러갑니다 (일부는 흩어짐). 병량이 바닥나거나 성벽이 다 무너지거나 수비의 기세가 꺾이면 성문을 엽니다. 포위된 쪽은 <b>구원군(後詰)</b>을 보내 포위군을 쳐야 합니다 (AI도 병량이 줄수록 서둘러 구원하러 옵니다).</p>
      <h2>에움과 병량길</h2><p class="sub2">포위에는 <b>에움</b>(0~100%)이 있습니다. 성이 크고 성안 군사가 많을수록 빈틈없이 두르는 데 많은 병력이 듭니다. 에움이 모자라면 그 틈으로 <b>성에 병량이 계속 들어갑니다</b>. 성 바깥까지 성 쪽의 수송이 닿으면 많이 들어와 포위가 헛일이 되고, 적지 한가운데 떨어진 성은 둘레 마을에서 조금 얻을 뿐입니다. 付城을 쌓으면 적은 병력으로도 틈이 메워집니다. 바다·호수에 닿은 성은 물 쪽이 열려 있어 같은 물길의 가까운 포구(40km 안)를 빼앗아야 닫히고, 구원군이 바깥 18km 안에 오면 등 뒤를 막느라 틈이 납니다. 작은 군세는 밤에 이 틈으로 <b>성에 들거나 빠져나갈</b> 수 있습니다 (병력이 적고 지략이 높을수록 잘 됨. 들키면 회전). 지도에서는 성 둘레 고리가 이어진 만큼이 에움입니다.</p>
      <h2>야습</h2><p class="sub2">포위된 성의 군세는 <b>야습</b>(N)을 명할 수 있습니다. 새벽 2시에 날랜 군사(군세의 35%, 3천 명까지)가 성문을 나서 포위군에서 가장 허술한 진을 칩니다. 이루어지면 허물던 성벽을 되막고, 付城의 목책을 헐고, 짐바리를 불태우고, 포위군의 사기를 크게 꺾습니다. 막히면 나간 군사의 2~3할을 잃습니다. 가망은 이끄는 장수의 무용·지략·성향, 적장의 지략, 付城과 진지, 날씨(안개·비가 돕습니다), 앞서 친 횟수에 달렸습니다. 거듭 치면 경계가 올라 가망이 줄고, 며칠 지나면 풀립니다. 에워싼 쪽은 <b>야간 경계</b>(W)로 막을 수 있지만 군사가 쉬지 못합니다. 적의 성주도 스스로 헤아려 야습을 나옵니다. 성을 나서 제대로 회전을 벌이려면 출성(O)한 뒤 포위군을 공격합니다.</p>
      <h2>성에 들 수 있는 병력</h2><p class="sub2">성마다 수용 한계가 있습니다 (성벽 1단 2,200 · 2단 4,500 · 3단 8,000 · 4단 14,000 · 5단 26,000명쯤, 큰 성은 더 많음). 한계를 넘는 군세가 입성하면 <b>들 수 있는 만큼만 들고</b> 나머지는 다른 장수가 이끌고 성 밖에 머뭅니다. 성안에 사람이 많을수록 포위되었을 때 병량이 빨리 줄고, 한계를 넘긴 성에는 병이 돕니다.</p>
      <h2>진지</h2><p class="sub2">멈춰 선 군세는 저절로 <b>목책</b>(柵)까지 두르고, <b>진지 구축</b>(E)을 명하면 <b>토루·해자</b>(壘), 끝내 <b>진성</b>(城)까지 쌓습니다 (낮으로 약 20시간, 축성 특기 1.6배, 밤에는 더딤). 진지는 방어를 최대 +50%, 적 기마 돌격을 최대 −30%, 아군 총·활의 엄호를 최대 +10% 바꾸고, 토루 이상이면 사기 손실이 20% 줄어듭니다. 맞붙어 싸우면 조금씩 허물어집니다. 군세가 떠나도 쌓은 진지는 그 자리에 남아(지도의 흙담 표시) 다시 들어가거나 적이 빼앗아 쓸 수 있고, 비워 두면 보름쯤 뒤 허물어집니다. 회전을 직접 지휘하면 진지는 전장의 목책·토루·해자로 그려지고, 그 안의 부대는 근접·사격 피해를 덜 받으며 기마는 넘어 돌격하지 못합니다.</p>
      <h2>지나친 성</h2><p class="sub2">적이 지키는 성을 그냥 지나칠 수는 있습니다. 다만 수비대가 둘레 4~10km를 눌러 <b>뒤따르는 수송대를 습격</b>하고, 곁을 지나는 군세도 조금씩 잃습니다. 성을 에워싸거나 곁에 군세를 남겨 수비대를 묶어 두면 풀립니다. 적도 같은 셈을 해서, 병량이 버티지 못하면 성부터 치거나 감시할 군세를 떼어 놓습니다. 보급선 보기(U)의 붉은 둘레가 그 범위입니다.</p>
      <h2>보급망</h2><p class="sub2">병사 한 명은 하루 쌀 5합을 먹습니다. 포위되지 않은 아군 거점마다 <b>하루에 내보낼 수 있는 병량</b>이 있습니다 (성 2~6.8만 명분 · 항구 1.5~5.5만 · 마을 0.8~3.2만 · 보루 0.3만, 석고·크기에 따라. 막 빼앗은 곳은 사흘 동안 거두지 못하고, 성 안에 든 군세가 먼저 먹습니다). 병량은 <b>수송대</b>(짐말·수레·배)가 가도를 따라 나르는데, 수송대는 하루 큰 가도 28km · 산길 15km · 고갯길 10km · 뱃길 90km를 가고, 하루 갈 때마다 실은 것의 16%를 스스로 먹고 흘립니다. 그래서 거점에서 수송 4.5일 넘게 걸리는 곳에는 병량이 닿지 않습니다. 길마다 <b>하루 통행량</b>도 있어 (큰 가도 6만 · 가도 산길 4만 · 가도 고개 2.2만 · 샛길 2.4만 · 산길 1.1만 · 고갯길 0.5만 · 나루 3만 · 뱃길 15만 명분), 같은 길과 같은 거점을 쓰는 군세들은 그 몫을 나눕니다. 수송대는 <b>한 길에 다 싣지 않습니다</b>: 길이 붐빌수록 옆길과 물길로 나누어 싣고, 꽉 찬 길은 빼고 다른 길과 다른 거점을 다시 찾아 먹을 몫부터 고르게 나누고, 남으면 비축(15일치까지)을 채웁니다. <b>수운</b>: 요도가와·기소가와·도네가와 같은 강, 비와호, 이세만·세토 안바다 같은 바닷길로도 병량이 갑니다. 배는 짐바리보다 덜 먹고 덜 흘려 멀리 닿습니다. 강배는 내려갈 때 하루 40km, 거슬러 오를 때 14km를 가고, 가운데 나루 하나라도 적에게 넘어가면 그 강이 끊깁니다. 바닷배는 하루 55km를 가고 적 포구 앞은 멀리 돌아가며, 포구마다 하루에 싣고 부릴 수 있는 양이 있습니다 (항구가 가장 많음). 큰물이면 강배가 거의 멎고, 북쪽 바다는 겨울(음력 10~1월)에 몹시 더딥니다. 수운은 병량만 나르고 군세는 타지 못합니다. 적 군세 둘레 3.5km와 적의 성·마을은 수송대가 지나가지 못합니다. 모자라는 몫은 현지 조달로 메우는데 (작은 군세·정무가 높은 장수일수록 잘 거둠, 가을걷이 뒤에 많고 봄에 적음), 병량이 바닥나면 날마다 병사가 흩어지고 사기가 꺾입니다. 장마·눈에는 수송이 느려지고 거점 산출도 줍니다.</p>
      <p class="sub2"><b>보급망 보기</b>(U)를 켜면 수송이 닿는 길(초록 1.5일 안 · 연두 3일 안 · 노랑 끝자락), 적에게 끊긴 길(붉은 점선), 군세마다 실제 수송로(초록은 뭍길, 파랑은 배, 굵기 = 하루 나르는 양, 고른 군세는 실선), 거점마다 하루 산출과 이미 쓴 몫(노란 고리)이 보입니다. 군세 창의 <b>보급</b> 칸에는 수송로마다 거점·거리·뱃길·가장 좁은 길·수송 날수·닿는 비율·보낸 양과 닿은 양, 모자란 까닭이 나옵니다.</p>
      <h2>전령과 척후</h2><p class="sub2">명령은 본진(총대장의 군세)에서 말 탄 전령이 가져갑니다. 본진에서 5km 넘게 떨어진 군세에는 거리에 따라 몇 시간 늦게 닿고 (밤·비에는 더 늦음), 깃발 위에 傳과 남은 시간이 붙습니다. 그사이 신중·침착한 장수는 크게 밀리는 적이 다가오면 스스로 물러납니다. 본진을 앞으로 옮기면 명령이 빨라집니다. 난이도 쉬움에서는 전령 없이 바로 닿습니다. 적은 아군 군세·거점의 <b>시야</b> 안에서만 보입니다. 시야는 기마가 많을수록, 지략이 높을수록 넓고 (척후 K: +14km), 밤·비에는 좁습니다. 시야에서 사라진 적은 마지막으로 본 자리에 흐린 ? 표시와 몇 시간 전 보고인지, 가던 쪽이 사흘까지 남습니다. 적의 병력은 어림수로만 보입니다.</p>
      <h2>날씨와 계절</h2><p class="sub2">비구름과 눈구름이 서쪽에서 동쪽으로 흘러가므로 <b>고을마다 날씨가 다릅니다</b> (지도의 구름, 위쪽 날짜 옆은 본진의 날씨). 군세와 성을 고르면 하루 뒤까지의 어림을 봅니다. 비는 행군을 늦추고 (산길은 더) 그친 뒤에도 며칠 진창이 남습니다. 새벽에는 안개가 끼어 척후의 눈을 가립니다. <b>회전에도 그 자리의 날씨가 그대로 이어집니다</b>: 비에 젖은 화승총은 거의 쏘지 못하고 활은 절반쯤, 진창에서는 기마 돌격이 약하며, 안개가 짙으면 가까운 적만 보입니다. 큰비가 이어지면 강물이 불어 나루를 건너는 데 하루를 기다립니다. 겨울에는 눈이 내려 높은 고개(900m 넘는 곳)가 거의 막히고 행군·수송이 더딥니다. 장마(음력 5월)에는 비가 잦습니다. 전국·열도전 시대에는 <b>농번기</b>(모내기 음력 4~5월, 거둠 9월)에 들에 나간 군세에서 날마다 병사가 마을로 빠져나가고 사기가 떨어집니다 (성 안은 덜함).</p>
      <h2>행군과 길</h2><p class="sub2">길마다 빠르기와 1km에 늘어서는 병력(짐바리·소부대 사이 간격 포함)이 다릅니다: <b>큰 가도</b>(기준 속도, 1km에 2,000명) · <b>가도 산길</b>(80%, 1,500) · <b>가도 고개</b>(62%, 1,000) · <b>샛길</b>(85%, 1,300) · <b>산길</b>(68%, 800) · <b>고갯길</b>(50%, 500). 3만 명이 큰 가도 한 줄로 가면 행렬이 15km라 꼬리가 따라오느라 하루 행정이 24km로 줄고, 6만 명이면 30km 행렬로 하루 17km밖에 못 갑니다 (최대 절반까지 느려짐). 같은 길로 앞서가는 아군이 있으면 그 행렬에 막힙니다. 그래서 큰 군세는 <b>분진</b>합니다: 여러 군세를 함께 골라 한곳으로 보내면 앞선 군세가 고른 길을 다음 군세가 되도록 피해 나란한 길로 나누어 갑니다 (마지막 길목만 함께 씀). AI도 같은 목표로 모이는 군세들을 나누어 보냅니다. 작은 군세(2,500명 이하)는 조금 더 빠르고, 오르막은 느립니다. <b>나루</b>는 배로 나눠 건너 시간당 3천 명, <b>뱃길</b>은 배를 모으고 바람을 기다린 뒤 시간당 1.2만 명이 탑니다. 걸은 만큼 <b>낙오</b>가 생깁니다 (강행군·비·눈·지침·질 낮은 병사일수록 많고, 그중 6할은 보급을 받으며 쉬면 며칠에 걸쳐 돌아옴). 지도를 확대하면 산길(갈색 점선)·고개(붉은 점선)와 고개 마루(峠)가 보이고, 군세 창의 <b>행군</b> 칸에 지금 길과 행렬 길이·실제 속도가 나옵니다.</p>
      <h2>회전 소식과 가세</h2><p class="sub2">회전이 벌어지면 30km 안의 아군 군세에게 함성이 들렸다는 소식과 가세하는 데 걸리는 시간이 옵니다. AI는 반나절 남짓 거리의 군세를 보내 가세합니다. 회전을 직접 지휘하는 동안에도 그 회전으로 오던 군세는 전역 지도의 행군 시간대로 도착하고, 넓은 들에서는 실제로 온 방위(동·서·남·북)의 전장 가장자리로 들어옵니다.</p>
      <h2>손실</h2><p class="sub2">잃은 병력은 <b>전사</b>·<b>부상</b>(대열에서 빠짐)·<b>도주</b>·<b>포로</b>·<b>낙오</b>(나중에 돌아올 수 있음)로 나누어 셉니다. 맞붙어 싸우면 부상이 가장 많고, 패주해 추격을 받으면 전사와 포로가 늘고, 무너지면 병사들이 흩어져 달아납니다. 포위된 채 무너지거나 성이 떨어지면 남은 병력이 포로가 됩니다. 회전 보고와 끝 화면, 군세 창에 갈래별로 나옵니다.</p>
      <h2>실측 전장</h2><p class="sub2">이름난 싸움터 ${RFIELDS.length}곳은 지어낸 지형이 아니라 실제 땅으로 짓습니다: ${RFIELDS.map(f => f.nm).join(' · ')}. 이 둘레에서 회전이 벌어지면 위성이 잰 표고와 실제 물길 위에서, 이름 있는 산과 마을과 나루를 두고 싸웁니다. 가로세로 비율과 거리는 실제와 같습니다. 깊은 강은 다리와 나루가 아니면 건너는 데 오래 걸립니다. 표고와 물길은 오늘날의 것이고, 옛길·숲·마을 크기와 메워진 늪·호수는 어림한 것입니다.</p>
      <h2>회전 터 (戰場)</h2><p class="sub2">회전의 전장은 그 자리의 실제 지리로 짓습니다. 전역 지도의 등고선·해안선·강·가도를 그대로 옮기고, 터의 꼴에 따라 싸움이 달라집니다. <b>峠 고개</b>: 가도가 산마루를 넘는 길목. 폭 수백 m의 골짜기라 군세가 앞뒤로 늘어서고, 지키는 쪽이 마루를 쥡니다. <b>峽 협곡</b>: 양옆이 가파른 산인 좁은 골짜기. 날개를 펼 수 없어 정면이 좁고, 수가 많아도 한꺼번에 싸우지 못합니다. 두 곳 모두 산허리에 좁은 <b>산길</b>이 있을 수 있어 작은 별동대가 적의 등 뒤로 내려설 수 있습니다. <b>盆 분지</b>: 산에 둘러싸인 들 (세키가하라). <b>濱 해안 길</b>, <b>川 강 건너기</b>(여울로만 건넘), <b>町 성시</b>, <b>丘 구릉</b>, <b>原 들판</b>. 양군은 같은 인원으로 대를 나누므로 부대 수가 곧 병력이고, 큰 대일수록 세게 치고 덜 잃습니다.</p>
      <h2>회전 직접 지휘</h2><p class="sub2">아군이 낀 회전이 벌어지면 직접 지휘할지 묻습니다 (회전 정보 창의 [직접 지휘]로도 들어갑니다). 전장은 1칸 50m, 한 걸음이 1분인 작은 전선 사령부입니다. 땅마다 주인이 있고 붉은 선이 전선입니다. 노란 구역에 부대를 배치하고 [전투 개시]를 누르십시오.</p><table>
      <tr><td>클릭 · Shift+클릭</td><td>부대 고르기 · 더하기</td><td>Shift+끌기</td><td>범위 고르기</td></tr>
      <tr><td>우클릭</td><td>이동 (적이면 공격)</td><td>우클릭 끌기</td><td>그은 선에 늘어서기</td></tr>
      <tr><td>L</td><td>선 긋기 모드</td><td>H</td><td>멈춤 (그 자리 지키기)</td></tr>
      <tr><td>Z · Backspace</td><td colspan="3">명령 취소 — 멈춘 사이 방금 내린 명령은 바로 되돌리고, 전령이 가는 중이면 불러들여 하던 일을 계속하게 하며, 그 밖에는 멈추라는 전령을 보냅니다. 편제 창의 [전령 회수]로 군·진 지시도 거둘 수 있습니다</td></tr>
      <tr><td>F</td><td>고른 부대로 화면 옮기기</td><td>Space · 1–4</td><td>멈춤 · 속도 (1·2·4·8배)</td></tr></table>
      <p class="sub2">정면은 병력에 맞춰 섭니다 (1km에 약 5천 명). 작은 군세는 좁게 서므로 큰 군세에게 날개를 내주기 쉽습니다. 전국 시대의 군세는 창·활·철포를 한 장수 아래 섞은 <b>備</b>로 짜이고 (사격대 일부는 앞에 따로 섬), 막부 말·메이지의 양식 보병은 <b>횡대</b>(쏘기 좋음)·<b>종대</b>(빨리 걷고 밀어붙이나 사격에 약함)·<b>방진</b>(기마 돌격을 막으나 느리고 포에 약함)을 형세에 따라 스스로 바꿉니다 (바꾸는 데 몇 분, 그사이 서툼).</p>
      <p class="sub2"><b>편제</b> 창에서 군·진(좌익·우익·기마대·포대)을 골라 <b>방어선</b>(선을 그으면 그 선을 지킴), <b>공세</b>(목표를 찍으면 그쪽으로 밀고 나감), <b>AI에 맡기기</b>를 걸 수 있습니다. 싸움은 기세(조직력)가 먼저 꺾이는 쪽이 물러나는 방식이며, 철포·포는 시야가 트인 곳으로 멀리서 쏩니다. 높은 곳, 숲과 마을은 지키는 쪽을 돕고, 강은 여울로만 제대로 건넙니다. 보급선(아군 쪽 끝)에서 끊긴 부대는 점점 지치다 항복합니다. 시간 제한은 없습니다: 한쪽이 [전군 퇴각]하거나, 무너지거나, 항복해야 끝납니다. 적장은 크게 밀리면 물러나고, 세 시간 넘게 아무도 싸우지 않으면 약한 쪽이 먼저 진을 거둡니다. 밤에는 화면이 어두워지고 사격이 가까이서만 반쯤 맞습니다. 전역 지도에서 포위된 편은 물러날 수 없어 끝까지 싸우거나 항복합니다. 휴대폰에서는 부대를 누른 뒤 땅이나 적을 누르면 명령합니다.</p>
      <h2>총대장과 전령</h2><p class="sub2">플레이어는 총대장 본진에 있습니다. 금빛 점선 원(통솔이 높을수록 넓다) 안의 부대에는 명이 곧바로 닿고, 밖의 부대에는 <b>令</b> 전령이 달려가 거리만큼 늦게 닿습니다 (지략이 높으면 조금 빠름, 동요·공포에 빠진 부대는 더 늦음). 본진 말을 옮겨 지휘 자리를 바꿀 수 있습니다. 본진이 무너지면 전군이 흔들리고 명령이 크게 늦어집니다.</p>
      <h2>병종</h2><p class="sub2"><b>기마</b>: 세 걸음 넘게 달려 들어가면 돌격 (사격대·포대에 특히 세고, 맞은 적은 기세가 꺾임). 숲·늪·마을에서는 돌격이 안 되고, 물러나는 적을 쫓아 크게 친다. <b>창</b>: 멈춰서 정면을 지키는 창대는 창벽으로 기마 돌격을 막고 되받아친다. <b>철포·소총</b>: 한동안 쏘지 않고 아껴 둔 첫 일제 사격이 세다. 근접에는 약하다. <b>활</b>: 아군 머리 위로 넘겨 쏜다. <b>포</b>: 옮긴 뒤 자리를 잡는 데 몇 분 걸리고, 가까운 적에게는 산탄. 근접에 짓밟힌다. <b>검대·사족</b>: 처음 부딪칠 때 발도 돌격이 세다.</p>
      <h2>방향·측면·포위</h2><p class="sub2">부대 말 바깥의 작은 삼각이 바라보는 쪽입니다. 옆(60–120°)에서 치면 1.25배, 뒤에서 치면 1.5배이고, 맞는 쪽은 되받아치지 못하고 마음이 크게 흔들립니다. 옆구리를 계속 맞으면 천천히 돌아섭니다. 사방 여덟 방향 중 일곱이 적·험지로 막히면 <b>포위</b>(붉은 고리): 기세가 돌아오지 않고, 버티다 항복하기도 합니다.</p>
      <h2>심리</h2><p class="sub2">병사들의 마음은 <b>昂</b> 고양 · 평정 · <b>揺</b> 동요 · <b>怯</b> 공포로 바뀝니다. 곁의 아군이 무너지거나, 장수 본진이 꺾이거나, 측면·배후를 맞거나, 포위되면 내려가고, 적이 무너지면 오릅니다. 바탕은 장수의 통솔·성향과 군세의 사기입니다. 고양된 부대는 세고, 공포에 질린 부대는 약해지며 나아가라는 명을 거부하고 끝내 무너집니다.</p>
      <h2>무장</h2><p class="sub2">무장마다 <b>통솔</b>(전투력·사기·명령 반경), <b>무용</b>(근접), <b>지략</b>(사격·계략·척후·전령), <b>정치</b>(현지 조달·흩어진 병사 수습)와 <b>성향</b>, <b>의리</b>, <b>특기</b>가 있습니다. 날개·기마대·포대는 휘하 부장이 맡고, 부장의 성향대로 움직입니다: <b>저돌</b>·<b>용맹</b>한 부장은 명을 기다리지 않고 덤비기도 하고, <b>신중</b>한 부장은 일찍 질서 있게 물러나며, <b>침착</b>한 부장은 잘 흔들리지 않습니다. 의리가 낮은 장수는 <b>観</b> 형세를 관망하다 유리한 쪽에 가세하거나 떠납니다. 능력치는 이 게임을 위해 매긴 어림입니다.</p>
      <h2>장수와 직책</h2><p class="sub2">왼쪽 <b>장수</b> 탭에 아군 장수가 모두 있습니다 (군세별, 또는 통솔·무용·지략·정치 순). 장수를 누르면 능력·성향·의리·특기와 임명·파견을 봅니다. 군세마다 맨 앞 장수가 <b>지휘</b>하고, 부장에게 직책을 하나씩 맡깁니다: <b>翼 우익</b>(전열이 길 때 오른쪽 날개) · <b>騎 기마대</b> · <b>砲 포대</b>는 회전에서 그 부대를 이끌고 그 장수의 성향대로 움직입니다 (맡긴 사람이 없으면 직책 없는 부장이, 그도 없으면 지휘관이 맡음). <b>師 군사</b>는 지휘관보다 지략이 높으면 그 차이의 7할을 군세의 지략에 더하고 (시야·척후·조략·계략·적정 읽기), <b>糧 병참</b>(小荷駄奉行)은 정치를 같은 식으로 거듭니다 (현지 조달·병사 수습). 군사·병참은 본진에 남아 전열을 맡지 않습니다. 직책을 맡은 부장의 특기는 모두, 직책 없는 부장의 특기는 셋까지 군세에 쓰입니다. 곁(2.5km)의 군세와는 <b>편성</b>(X)으로 바로 주고받고, 멀리 있는 군세에는 장수를 <b>보내면</b> 하루 약 60km를 말 달려 갑니다 (가는 동안은 어느 군세에도 없음). 총대장과 자기 가신단을 거느린 다이묘는 본진을 떠나지 않습니다.</p>
      <h2>진형과 계략</h2><p class="sub2">배치 때 편제에서 군마다 진형을 고릅니다: 횡진(기본) · 학익(날개로 감싸기) · 어린(정면 돌파) · 봉시(좁고 깊은 돌격) · 방원(사방 방어) · 안행(사격·측면). 통솔이 높을수록 효과가 큽니다. <b>계략</b>: <b>伏 복병</b>(배치 때 숲·마을 안 부대를 숨김. 들고 일어나 치는 첫 타격이 매우 세다), <b>鼓 고무</b>(본진 둘레 부대의 마음과 기세를 끌어올림, 관망하는 장수를 다잡기도), <b>離 이간</b>(적 군세 하나를 한동안 멈추게 하거나 떠나게 함. 지략 차이와 상대의 의리로 성공률이 정해짐). 적장도 성향과 지략에 따라 진형·복병·계략을 씁니다.</p>
      <h2>적의 작전 (敵情)</h2><p class="sub2">적 총대장은 병력비·병종·진지·성향(신중/대담/저돌)·통솔·무용·지략을 보고 작전을 고릅니다: <b>守 진지 고수</b>(자리를 지키며 지친 적만 되받아침) · <b>押 정면 압박</b> · <b>包 양익 포위</b>(병력이 넉넉할 때) · <b>迂 측면 우회</b>(기마나 지략이 있을 때 한쪽으로 크게 돌아 옆구리를 침) · <b>錐 중앙 돌파</b>(대담·무용이 높은 장수, 총대장 본진을 노림) · <b>誘 유인</b>(지략이 높은 장수: 가운데가 물러나 끌어들인 뒤 날개가 덮침) · <b>遲 지연</b>(크게 밀릴 때 사격하며 물러남). 싸움의 흐름에 따라 <b>返 반격</b>, <b>追 총공격</b>으로 바꾸거나 공세를 거두고 지키기도 합니다. 배치 때 척후가 적의 작전을 보고하며(아군 장수의 지략이 높을수록 잘 읽음), 계략 줄의 <b>敵情</b> 표에 보입니다. 읽지 못했으면 「?」로 남고, 우회대·유인처럼 눈에 띄는 움직임이 드러나면 그때 알려 줍니다.</p>
      <h2>목표</h2><p class="sub2">시나리오마다 두 진영이 실제로 노린 것을 여러 갈래로 나누어 두었습니다. 왼쪽 <b>목표</b> 탭이나 <b>Q</b> 키로 갈래마다 갖춘 조건을 봅니다. 어느 하나만 이루면 이깁니다. 며칠을 지켜야 하는 갈래는 조건을 갖춘 때부터 날수를 세고, 조건이 깨지면 처음부터 다시 셉니다. 기한에 판정하는 갈래는 마지막 날에만 따집니다. 상대의 갈래도 함께 보이므로 무엇을 막아야 하는지 알 수 있습니다.</p>
      <h2>국과 석고</h2><p class="sub2">왼쪽 <b>국력</b> 탭이나 <b>G</b> 키로 지도를 옛 국(國)으로 나누어 봅니다. 「세력별」은 가장 많이 쥔 세력의 빛깔, 「석고별」은 국의 소출이 많을수록 짙습니다. 국이나 세력을 누르면 몫과 거점이 나옵니다. 거점을 빼앗으면 그 국에서 상대가 쥔 석고가 거점의 승점 비율만큼 넘어옵니다. 살펴보기만 하는 숫자라 싸움의 셈에는 들어가지 않습니다.</p>
      <h2>깃발 표식</h2><p class="sub2"><b>待</b> 아직 명령을 따르지 않음 · <b>?</b> 마음이 흔들리는 장수 · <b>糧</b> 병량이 떨어짐 · <b>急</b> 강행군. 깃발 아래 숫자는 병력입니다 (적은 대략).</p>
      <div class="row"><button class="btn pri" data-m="ok">닫기</button></div>`, () => { closeModal(); setPaused(was); });
  }
  $('bHelp').addEventListener('click', () => G && showHelp());
  $('bWx').addEventListener('click', () => { UI.wxOff = !UI.wxOff; $('bWx').classList.toggle('on', !UI.wxOff); });
  $('bSup').addEventListener('click', () => G && toggleSup());
  $('bKuni').addEventListener('click', () => G && rkToggle());
  $('bMenu').addEventListener('click', () => { if (G) setPaused(true); showStart(); });

  /* ---------------- 시작 ---------------- */
  const SEAL = { ok60: '永祿<br>三年', kn61: '永祿<br>四年', mk72: '元龜<br>三年', ns75: '天正<br>三年', hn82: '天正<br>十年', sz83: '天正<br>十一', nk84: '天正<br>十二', od90: '天正<br>十八', os15: '慶長<br>二十', sk00: '慶長<br>五年', bo68: '慶應<br>四年', se77: '明治<br>十年', rt09: '安政<br>九年' };
  function showStart() {
    const el = $('start'); el.hidden = false;
    renderDiffs();
    $('scs').innerHTML = SCEN.map(sc => `<div class="sc"><div class="seal">${SEAL[sc.id] || sc.year}</div><div class="yr">${esc(sc.yearTxt || sc.year)} · ${sc.houses ? '메이고쿠 열도' : sc.era === 'sen' ? `기한 ${sc.days}일` : sc.map === 'kyushu' ? '규슈' : '혼슈·시코쿠·규슈'}</div><h2>${esc(sc.name.replace(/^\d+\s*/, ''))}</h2><div class="op">${esc(sc.op)}</div>
      <p style="display:-webkit-box;-webkit-line-clamp:7;-webkit-box-orient:vertical;overflow:hidden">${esc(sc.desc)}</p>
      <div class="sides">${[1, 2].map(s => `<button data-sc="${sc.id}" data-s="${s}" style="background:${sc.sides[s].c}">${esc(sc.sides[s].nm)}<small>${esc(sc.sides[s].kj)}</small></button>`).join('')}</div>
      <button class="watch" data-sc="${sc.id}" data-s="0">관전 · AI 대 AI</button></div>`).join('');
  }
  try { const v = localStorage.getItem('kaisen.diff'); const d = v == null ? NaN : +v; if (d >= 0 && d <= 3) UI.diff = d; } catch (e) { /* 저장소 없음 */ }
  function renderDiffs() {
    const D = SIM.DIFF, cur = D[UI.diff] || D[1];
    $('diffs').innerHTML = `<div class="dl">난이도</div><div class="dsel">${D.map(d => `<button data-dif="${d.id}" class="${d.id === UI.diff ? 'on' : ''}"><b>${esc(d.nm)}</b><small>${esc(d.kj)}</small></button>`).join('')}</div><div class="dd">${esc(cur.desc)}</div>`;
  }
  $('diffs').addEventListener('click', e => { const b = e.target.closest('[data-dif]'); if (!b) return; UI.diff = +b.dataset.dif; try { localStorage.setItem('kaisen.diff', String(UI.diff)); } catch (err) { /* 저장소 없음 */ } renderDiffs(); });
  $('scs').addEventListener('click', e => { const b = e.target.closest('[data-sc]'); if (!b) return; const sc = SCEN.find(s => s.id === b.dataset.sc); if (sc.houses) showSetup(sc, +b.dataset.s); else start(sc, +b.dataset.s); });
  // 판도 정하기: 참전할 가문과 그 편을 고른다 (기본은 중립)
  function showSetup(sc, player) {
    const pick = {}; for (const h of sc.houses) pick[h.id] = h.def || 0;
    try { const v = JSON.parse(localStorage.getItem('kaisen.houses.' + sc.id) || 'null'); if (v) for (const k in v) if (k in pick && [0, 1, 2].includes(v[k])) pick[k] = v[k]; } catch (err) { /* 저장소 없음 */ }
    const nm = s => s === 1 ? sc.sides[1].nm : s === 2 ? sc.sides[2].nm : '중립';
    const men = h => (h.armies || []).reduce((t, a) => t + a.men, 0);
    const draw = () => {
      const tot = { 1: 0, 2: 0 }; for (const a of sc.armies) tot[a.side] += a.men; for (const h of sc.houses) if (pick[h.id]) tot[pick[h.id]] += men(h);
      $('mcard').classList.add('wide');
      openModal(`<h2>판도 (版圖)</h2><p class="sub2">설정집에서 편이 정해지지 않은 가문들입니다. 어느 편에 서는지 정하고 시작하십시오. <b>중립</b>인 가문은 판에 나오지 않고, 그 영지는 지나갈 수만 있습니다. 병력은 실효 석고 1만석당 250명입니다.</p>
        <div class="hs">${sc.houses.map(h => `<div class="hrow"><span class="mon" style="background:${h.c};color:#fff">${esc(h.mon)}</span><span class="hnm"><b>${esc(h.nm)}</b> <small>${esc(h.kj)} · ${h.seki}만석 · ${men(h).toLocaleString()}명</small><br><small>${esc(h.note)}</small></span><span class="hsel">${[1, 0, 2].map(s => `<button data-m="h:${h.id}:${s}" class="${pick[h.id] === s ? 'on' : ''}" style="${pick[h.id] === s && s ? `background:${sc.sides[s].c};color:${sc.sides[s].ink}` : ''}">${esc(nm(s))}</button>`).join('')}</span></div>`).join('')}</div>
        <p class="sub2" style="margin-top:8px">${esc(sc.sides[1].nm)} ${tot[1].toLocaleString()}명 · ${esc(sc.sides[2].nm)} ${tot[2].toLocaleString()}명</p>
        <div class="row"><button class="btn" data-m="reset">모두 중립</button><button class="btn" data-m="back">돌아가기</button><button class="btn pri" data-m="go">시작</button></div>`, m => {
        if (m.startsWith('h:')) { const [, id, s] = m.split(':'); pick[id] = +s; draw(); return; }
        if (m === 'reset') { for (const k in pick) pick[k] = 0; draw(); return; }
        if (m === 'back') { closeModal(); return; }
        if (m === 'go') { try { localStorage.setItem('kaisen.houses.' + sc.id, JSON.stringify(pick)); } catch (err) { /* 저장소 없음 */ } closeModal(); start(SIM.withHouses(sc, pick), player); }
      });
    };
    draw();
  }
  function start(sc, player) {
    $('start').hidden = true; closeModal(); hideBanner();
    const M = getMap(sc);
    TEX = buildTex(M);
    G = SIM.newGame(sc, MAPS, { seed: (Date.now() & 0xffffff) || 7, player, diff: player ? UI.diff : 1 });
    UI.sel = 0; UI.multi = new Set(); UI.box = null; UI.boxMode = false; UI.selP = -1; UI.selB = 0; UI.mode = null; UI.preview = null; UI.toasts = []; UI.logI = G.log.length; UI.doneI = 0; UI.endShown = false; UI.pendingReport = null; UI.rightKey = ''; renderToasts();
    for (const a of G.armies) { a.px = a.x; a.py = a.y; }
    computeVis();
    UI.supC = null; supLegend(); rkInit(); rkLegend();
    $('hName').textContent = sc.name; $('hSide').textContent = player ? `${sideOf(player).nm} 지휘 · ${G.dif.nm} · ${sc.op}` : `관전 · ${sc.op}`;
    resize();
    const vw = VIEW[sc.id]; if (vw) { const [x, y] = M.P(vw[0], vw[1]); centerOn(x, y, V.minS * vw[2]); } else centerOn(M.W / 2, M.H / 2, V.minS);
    UI.speed = 3; setPaused(true); UI.tab = 'army'; document.querySelectorAll('#pL .tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === 'army'));
    UI.leftDirty = UI.rightDirty = true; renderLeft(); renderRight(); renderHud();
    showBrief();
  }

  /* ---------------- 입력 ---------------- */
  const ptrs = new Map(); let drag = null, pinch = null, lastMove = 0;
  cvT.addEventListener('contextmenu', e => e.preventDefault());
  cvT.addEventListener('pointerdown', e => {
    if (!G) return; UI.zt = null; cvT.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) drag = { x0: e.clientX, y0: e.clientY, ox: V.ox, oy: V.oy, moved: false, btn: e.button, box: e.button === 0 && ((e.shiftKey && e.pointerType === 'mouse') || UI.boxMode), add: e.shiftKey || e.ctrlKey || e.metaKey };
    else if (ptrs.size === 2) { const [p, q] = [...ptrs.values()]; pinch = { d: hyp(p.x - q.x, p.y - q.y), s: V.s }; drag = null; }
    $('tip').hidden = true;
  });
  cvT.addEventListener('pointermove', e => {
    if (!G) return;
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size === 2) { const [p, q] = [...ptrs.values()]; const d = hyp(p.x - q.x, p.y - q.y); const f = (pinch.s * d / pinch.d) / V.s; zoomAt((p.x + q.x) / 2, (p.y + q.y) / 2, f); return; }
    if (drag) {
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0; if (!drag.moved && hyp(dx, dy) > 5) drag.moved = true;
      if (drag.moved && drag.box) UI.box = { x0: drag.x0, y0: drag.y0, x1: e.clientX, y1: e.clientY };
      else if (drag.moved) { V.ox = drag.ox + dx; V.oy = drag.oy + dy; clampView(); }
      return;
    }
    if (e.pointerType === 'mouse') {
      const now = performance.now(); if (now - lastMove < 50) return; lastMove = now;
      updatePreview(e.clientX, e.clientY); hover(e.clientX, e.clientY);
    }
  });
  const endPtr = e => {
    if (!G) return; const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (drag && had && drag.box && drag.moved && e.type === 'pointerup') boxSelect(drag);
    else if (drag && had && !drag.moved && e.type === 'pointerup') click(e.clientX, e.clientY, drag.btn, e);
    if (drag && drag.box) { UI.box = null; if (drag.moved && UI.boxMode) setBoxMode(false); }
    if (!ptrs.size) drag = null;
  };
  cvT.addEventListener('pointerup', endPtr); cvT.addEventListener('pointercancel', endPtr);
  cvT.addEventListener('wheel', e => { if (!G) return; e.preventDefault(); UI.zt = { x: e.clientX, y: e.clientY, s: clamp((UI.zt ? UI.zt.s : V.s) * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), V.minS, 48) }; }, { passive: false });
  cvT.addEventListener('pointerleave', () => { $('tip').hidden = true; });
  function boxSelect(d) {
    const B = UI.box || { x0: d.x0, y0: d.y0, x1: d.x0, y1: d.y0 }, x0 = Math.min(B.x0, B.x1), x1 = Math.max(B.x0, B.x1), y0 = Math.min(B.y0, B.y1), y1 = Math.max(B.y0, B.y1);
    const ids = [];
    for (const h of UI.hits) if (h.t === 'army') { const cx = (h.x0 + 8), cy = h.y1 - 14; if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1) ids.push(...h.ids); }
    const own = ids.filter(id => { const a = G.A.get(id); return a && (!G.player || (a.side === G.player && cmdOK(a))); });
    if (!own.length) { note('범위 안에 명령할 수 있는 군세가 없습니다'); return; }
    if (own.length === 1 && !d.add) selectArmy(own[0]); else selectMany(own, d.add);
  }
  function setBoxMode(on) { UI.boxMode = on; $('mBox').classList.toggle('on', on); $('mBox').textContent = on ? '끌어서 범위 고르기…' : '범위 고르기'; }
  const hitKey = h => h.t === 'army' ? (h.ids.includes(UI.sel) ? 'cur' : '') : h.t === 'place' ? (h.id === UI.selP ? 'cur' : '') : (h.id === UI.selB ? 'cur' : '');
  function click(sx, sy, btn, e) {
    const a = selArmy();
    if (btn === 2) { if (a && isMine(a)) issueAt(sx, sy); return; }
    if (UI.mode === 'move' && a) { issueAt(sx, sy); return; }
    const hs = pickAll(sx, sy);
    if (!hs.length) { const k = RK.on ? rkAt(sx, sy) : -1; if (k >= 0 && k !== RK.ku) rkPick('ku', k); else { deselect(); if (RK.on) renderLeft(); } return; }
    const add = e && (e.shiftKey || e.ctrlKey || e.metaKey);
    if (add) { const h = hs.find(h => h.t === 'army'); if (h) { if (h.ids.length > 1) selectMany(h.ids, true); else toggleArmy(h.id); } return; }
    // 같은 자리를 다시 누르면 그 아래의 다른 것 (겹친 깃발 → 성 → 회전) 차례로
    const i = hs.findIndex(h => hitKey(h) === 'cur'), h = i >= 0 && hs.length > 1 ? hs[(i + 1) % hs.length] : hs[0];
    if (i >= 0 && hs.length === 1 && h.t === 'army' && h.ids.length > 1 && isGroup()) { selectArmy(h.id); return; }
    if (h.t === 'army' && h.ids.length > 1) {
      const b = G.A.get(h.id);
      if (ownView(b.side)) { selectMany(h.ids); note(`군세 ${h.ids.length}개를 함께 골랐습니다. 오른쪽 목록에서 하나를 누르면 그 군세만 고릅니다`); }
      else { centerOn(b.x, b.y, V.s * 2.5); note(`군세 ${h.ids.length}개가 모여 있습니다. 확대하면 따로 보입니다`); }
    }
    else if (h.t === 'army') selectArmy(h.id); else if (h.t === 'place') selectPlace(h.id); else if (h.t === 'work') { if (a && isMine(a)) note('군세를 고른 채 우클릭하면 그 진지로 들어가 다시 씁니다'); } else selectBattle(h.id);
  }
  function hover(sx, sy) {
    const h = pick(sx, sy), tip = $('tip');
    if (!h) {
      cvT.style.cursor = UI.mode === 'move' ? 'crosshair' : 'grab'; const k = RK.on && UI.mode !== 'move' ? rkAt(sx, sy) : -1; if (k < 0) { tip.hidden = true; return; }
      tip.innerHTML = rkTip(k); tip.hidden = false; tip.style.left = Math.min(V.w - 290, sx + 14) + 'px'; tip.style.top = (sy + 14) + 'px'; return;
    }
    cvT.style.cursor = 'pointer'; let html = '';
    if (h.t === 'army' && h.ids.length > 1) { const L = h.ids.map(id => G.A.get(id)); const own = ownView(L[0].side); html = L.map(a => `<b>${esc(a.nm)}</b> ${own ? fmtMen(menOf(a)) : roughMen(menOf(a))}`).join('<br>') + `<br><span style="color:var(--mute)">${own ? '누르면 모두 고르기' : '누르면 확대'}</span>`; }
    else if (h.t === 'army') { const a = G.A.get(h.id); const own = ownView(a.side); html = `<b>${esc(a.nm)}</b> · ${esc(a.ldr)}<br>${own ? fmtMen(menOf(a)) : roughMen(menOf(a))} · ${ST[a.st] || ''}${own ? ` · 사기 ${Math.round(a.mor)}` : ''}${own && lockedA(a) ? '<br><span style="color:var(--warn)">대기 명령</span>' : ''}`; }
    else if (h.t === 'place') { const p = G.places[h.id]; html = `<b>${esc(p.nm)}</b> ${esc(p.kj)} · ${esc(sideOf(p.side).nm)}<br>${KIND[p.kind]}${p.walls ? ' · 성벽 ' + p.walls : ''} · 승점 ${p.vp}${p.sg ? `<br><span style="color:var(--bad)">포위됨 · 에움 ${Math.round((p.sg.ring || 0) * 100)}%</span>` : ''}`; }
    else if (h.t === 'work') { const w = G.works.find(w => w.id === h.id); if (!w) return; const st = SIM.entStage(w.lvl); html = `<b>버려진 ${SIM.ENT[st].kj} ${SIM.ENT[st].nm}</b> · ${esc(sideOf(w.side).nm)}이(가) 쌓음<br>들어가 머무는 군세는 곧바로 진지 ${Math.round(w.lvl * 95)}%로 버팁니다 (적군도 쓸 수 있음).<br>비워 두면 하루에 조금씩 허물어집니다.`; }
    else { const B = battleOf(h.id); html = `<b>${esc(B.nm)}</b> · ${B.hrs}시간째<br>${[1, 2].map(s => `${esc(sideOf(s).nm)} ${G.player && s !== G.player ? roughMen(SIM.inBattle(G, B, s).reduce((t, a) => t + menOf(a), 0)) : fmtMen(SIM.inBattle(G, B, s).reduce((t, a) => t + menOf(a), 0))}`).join(' · ')}`; }
    tip.innerHTML = html; tip.hidden = false; tip.style.left = Math.min(V.w - 290, sx + 14) + 'px'; tip.style.top = (sy + 14) + 'px';
  }
  window.addEventListener('keydown', e => {
    if (!G || !$('start').hidden || UI.tacOn) return;
    if (UI.modal) { if (e.key === 'Escape' && UI.modalDismiss) closeModal(); return; }
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (e.key === ' ') { e.preventDefault(); setPaused(!UI.paused); hideBanner(); return; }
    if (/^[1-5]$/.test(e.key)) { UI.speed = SPEEDS[+e.key - 1]; setPaused(false); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'a') { e.preventDefault(); const ids = G.armies.filter(a => !a.dead && a.inPl < 0 && (G.player ? a.side === G.player && cmdOK(a) : a.side === ((selArmy() || {}).side || 1))).map(a => a.id); if (ids.length) { selectMany(ids); note(`성 밖의 군세 ${ids.length}개를 모두 골랐습니다 (성안 수비대는 빼고)`); } return; }
    if (e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') { if (UI.boxMode) setBoxMode(false); if (UI.mode) { UI.mode = null; UI.preview = null; UI.rightKey = ''; renderRight(); } else deselect(); return; }
    if (e.key === 'Tab') {
      e.preventDefault(); const L = G.armies.filter(a => !a.dead && (G.player ? a.side === G.player && cmdOK(a) : true)); if (!L.length) return;
      const i = L.findIndex(a => a.id === UI.sel); selectArmy(L[(i + 1) % L.length].id, true); return;
    }
    if (e.key === 'Backspace') { e.preventDefault(); runCmd('cancel'); UI.rightKey = ''; renderRight(); return; }
    if (k === 'u') { toggleSup(); return; } if (k === 'q') { setTab(UI.tab === 'aim' ? 'army' : 'aim'); return; } if (k === 'g') { rkToggle(); return; }
    const C = CMDS.find(c => c.key.toLowerCase() === k); if (C) { runCmd(C.k); UI.rightKey = ''; renderRight(); }
  });
  $('mList').addEventListener('click', () => $('pL').classList.toggle('open'));
  $('mPause').addEventListener('click', () => G && setPaused(!UI.paused));
  $('mBox').addEventListener('click', () => G && setBoxMode(!UI.boxMode));
  window.addEventListener('resize', () => { if (G) resize(); });

  /* ---------------- 처음 ---------------- */
  renderSpeeds(); showStart(); resize();
  window.__G = () => G; window.__UI = UI; window.__start = (id, s, picks) => { const sc = SCEN.find(x => x.id === id); start(sc.houses ? SIM.withHouses(sc, picks) : sc, s); };
  window.__run = n => { for (let i = 0; i < n && !G.over; i++) tickOnce(); };
  requestAnimationFrame(frame);
})();
