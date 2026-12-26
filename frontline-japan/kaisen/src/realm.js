  /* ---------------- 국(國)과 석고 ----------------
     KUNI(경계·석고)와 POWERS(세력의 몫)로 지도 겹침, 「국력」 탭, 국·세력 카드를 만든다. 보여 주기만 하고 싸움의 셈에는 쓰지 않는다.
     거점이 넘어가면 그 국에서 진 쪽이 쥔 몫이 거점의 승점 비율만큼 이긴 쪽으로 옮겨 간다 */
  const RK = { on: false, mode: 'pow', tab: 'pow', sort: 'koku', ku: -1, pw: -1, geo: new Map(), d: null, sig: '' };
  const kman = v => { const m = v / 1e4; return (m >= 1000 ? Math.round(m).toLocaleString() : m.toFixed(1)) + '만석'; };
  const RK_NEU = ['#7f9468', '#b58a4e', '#6f97a1', '#a87a8c', '#8f86ad', '#5f8a7c', '#c0a05e', '#a96f56'];
  const RK_SEQ = ['#efe2ba', '#e0c27c', '#c9974a', '#a0692d', '#6b4018'];
  const RK_BIN = [[10, 20, 35, 55], [15, 30, 50, 80]];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mixC = (h, t, f) => '#' + rgb(h).map((v, i) => Math.round(v + (rgb(t)[i] - v) * f).toString(16).padStart(2, '0')).join('');
  // 편의 빛깔. 먹빛 깃발(사사키 측)은 회색 땅과 헷갈리므로 보랏빛을 섞는다
  const rkSC = s => { if (!s) return '#8a8272'; const c = sideOf(s).c, q = rgb(c); return Math.max(...q) - Math.min(...q) < 14 ? mixC(c, '#6a3f86', 0.5) : c; };
  const rkLit = c => { const q = rgb(c), l = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11; return l < 78 ? mixC(c, '#ffffff', (78 - l) / 200 + 0.08) : c; }; // 어두운 판 위의 막대
  function rkGeo(M) {
    let g = RK.geo.get(M.raw.id); if (g) return g; const b = KUNI.b[M.raw.id]; if (!b) return null;
    const A = b.a.map(a => { const p = [a[2] / 10, a[3] / 10]; let x = a[2], y = a[3]; for (let i = 4; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p.push(x / 10, y / 10); } return p; });
    const poly = b.r.map(R => R.map(r => { const o = []; for (const k of r) { const q = A[k < 0 ? ~k : k]; if (k >= 0) for (let i = 0; i < q.length; i++) o.push(q[i]); else for (let i = q.length - 2; i >= 0; i -= 2) o.push(q[i], q[i + 1]); } return o; }));
    const box = poly.map(R => { const q = [1e9, 1e9, -1e9, -1e9]; for (const r of R) for (let i = 0; i < r.length; i += 2) { q[0] = Math.min(q[0], r[i]); q[1] = Math.min(q[1], r[i + 1]); q[2] = Math.max(q[2], r[i]); q[3] = Math.max(q[3], r[i + 1]); } return q; });
    const at = (x, y) => {
      for (let k = 0; k < poly.length; k++) { const q = box[k]; if (x < q[0] || x > q[2] || y < q[1] || y > q[3]) continue; let c = false; for (const r of poly[k]) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; if (c) return k; }
      return -1;
    };
    // 뭍 그림: 국경 가운데 뭍 위에 있는 토막만 추리고, 해안선은 어느 국의 것인지 나눈다 (고른 국의 테두리)
    const cv = document.createElement('canvas'); cv.width = Math.ceil(M.W); cv.height = Math.ceil(M.H); const x = cv.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.beginPath();
    for (const r of M.land_) { x.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) x.lineTo(r[i], r[i + 1]); x.closePath(); } x.fill(); const px = x.getImageData(0, 0, cv.width, cv.height).data, W = cv.width;
    const land = (u, v) => u >= 0 && v >= 0 && u < W && v < cv.height && px[((v | 0) * W + (u | 0)) * 4 + 3] > 100;
    const edge = poly.map(() => new Path2D()), line = new Path2D(), nb = poly.map(() => new Set());
    b.a.forEach((a, i) => {
      const [l, r] = a; if (l < 0 || r < 0) return; const q = A[i]; let on = false, len = 0, tmp = [];
      const flush = () => { if (tmp.length > 2) for (const P of [edge[l], edge[r], line].filter(Boolean)) { P.moveTo(tmp[0], tmp[1]); for (let k = 2; k < tmp.length; k += 2) P.lineTo(tmp[k], tmp[k + 1]); } tmp = []; };
      for (let k = 0; k + 3 < q.length; k += 2) { const dx = q[k + 2] - q[k], dy = q[k + 3] - q[k + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 1.5)); for (let t = k ? 1 : 0; t <= n; t++) { const u = q[k] + dx * t / n, v = q[k + 1] + dy * t / n; if (land(u, v)) { tmp.push(u, v); len++; } else flush(); } }
      flush(); if (len && edge[l] && edge[r]) { nb[l].add(r); nb[r].add(l); }
    });
    for (const r of M.land_) { let k0 = -1; for (let i = 0; i + 3 < r.length; i += 2) { const k = at((r[i] + r[i + 2]) / 2, (r[i + 1] + r[i + 3]) / 2); if (k >= 0) { if (k !== k0) edge[k].moveTo(r[i], r[i + 1]); edge[k].lineTo(r[i + 2], r[i + 3]); } k0 = k; } }
    const fill = poly.map(R => { const p = new Path2D(); for (const r of R) { p.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) p.lineTo(r[i], r[i + 1]); p.closePath(); } return p; });
    const lp = new Path2D(); for (const rs of [M.land_, M.lakes_]) for (const r of rs) { if (r.length < 6) continue; lp.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) lp.lineTo(r[i], r[i + 1]); lp.closePath(); }
    g = { at, edge, line, nb, fill, lp, c: b.c, area: b.c.map(c => c ? c[3] : 0) }; RK.geo.set(M.raw.id, g); return g;
  }
  // 국 이름. 열도전은 무쓰를 다섯으로 나눈 이름을 쓴다
  const RK_RY = { 아이즈: ['이와시로', '岩代'], 난부: ['리쿠추', '陸中'], 쓰가루: ['리쿠오', '陸奧'], 센다이: ['리쿠젠·이와키', '陸前·磐城'] };
  function rkInit() {
    RK.ku = RK.pw = -1; RK.d = null; RK.sig = ''; const M = G.M, g = rkGeo(M), P = POWERS.get(G.sc.id); if (!g) return;
    const era = P ? P.era : 0, ry = G.sc.id === 'rt09', key = k => k[1].split('·').pop(), ix = {}; KUNI.k.forEach((k, i) => { ix[key(k)] = i; });
    const kn = KUNI.k.map((k, i) => { const r = ry && RK_RY[key(k)]; return { i, nm: r ? r[0] : k[1], kj: r ? r[1] : k[2], dao: k[3], v: k[4 + era], on: !!g.c[i] && (M.raw.id !== 'kyushu' || k[3] === '사이카이도') }; });
    const H = new Map((G.sc.houses || []).map(h => [h.id, h]));
    const pw = (P ? P.list : []).map((p, i) => {
      const [hid, sub] = p.nm.split(':'), h = H.get(hid), side = h ? (G.sc._picks && +G.sc._picks[h.id]) || 0 : p.side, sh = p.sh.map(([n, f]) => [ix[n], f]).filter(s => s[0] != null && kn[s[0]].on), raw = sh.reduce((t, [k, f]) => t + kn[k].v * f, 0), koku = h && !sub ? h.seki * 1e4 : p.koku || raw;
      return { i, nm: h ? h.nm + (sub ? ' · ' + sub : '') : p.nm, kj: p.kj, side, sh, koku, est: (!h || !!sub) && !p.koku, note: p.note || (h ? h.note : ''), f: raw ? koku / raw : 0, hc: h && h.c };
    }).filter(p => p.sh.length);
    pw.forEach((p, i) => { p.i = i; });
    // 이웃한 세력끼리 같은 빛깔이 되지 않게 나누어 준다. 두 편은 제 빛깔의 옅고 짙음, 싸움 밖은 흐린 빛깔
    const near = (a, b) => a.sh.some(([k]) => b.sh.some(([l]) => k === l || g.nb[k].has(l)));
    for (const p of pw.slice().sort((a, b) => b.koku - a.koku)) {
      const sc = p.side ? rkSC(p.side) : '', pal = p.side ? [sc, mixC(sc, '#ffffff', 0.3), mixC(sc, '#000000', 0.32), mixC(sc, '#e8c98a', 0.42), mixC(sc, '#ffffff', 0.52), mixC(sc, '#6d5a86', 0.45)] : RK_NEU;
      if (!p.side && p.hc) { p.c = p.hc; continue; }
      const used = {}; for (const q of pw) if (q.c && q.side === p.side && near(p, q)) used[q.c] = (used[q.c] || 0) + 1;
      p.c = pal.slice().sort((a, b) => (used[a] || 0) - (used[b] || 0) || pal.indexOf(a) - pal.indexOf(b))[0];
    }
    const pl = G.places.map(p => ({ k: g.at(p.x, p.y), s: p.side, w: p.kind === 'pass' ? 0 : Math.max(1, p.vp || 0) }));
    RK.d = { g, era, ry, P, kn, pw, pl, tot: kn.reduce((t, k) => t + (k.on ? k.v : 0), 0), yr: P && P.yr }; rkNow();
  }
  function rkNow() {
    const d = RK.d; if (!d) return; const n = d.kn.length, w0 = Array.from({ length: n }, () => [0, 0, 0]), mv = Array.from({ length: n }, () => [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
    d.pl.forEach((p, i) => { if (p.k < 0 || !p.w) return; const s = G.places[i].side; w0[p.k][p.s] += p.w; if (s !== p.s) mv[p.k][p.s][s] += p.w; });
    d.row = d.kn.map(() => ({ h: [], g: [0, 0, 0] })); d.s0 = [0, 0, 0]; d.s1 = [0, 0, 0];
    for (const p of d.pw) {
      p.now = 0; d.s0[p.side] += p.koku;
      for (const [k, f] of p.sh) {
        const w = w0[k][p.side], v = d.kn[k].v * f * p.f; let keep = 1;
        for (let t = 0; t < 3; t++) if (w && t !== p.side) { const l = mv[k][p.side][t] / w; keep -= l; d.row[k].g[t] += f * l; d.s1[t] += v * l; }
        p.now += v * keep; if (f * keep > 0.001) d.row[k].h.push({ p, f: f * keep });
      }
      d.s1[p.side] += p.now;
    }
    for (const r of d.row) { r.h.sort((a, b) => b.f - a.f); r.rest = Math.max(0, 1 - r.h.reduce((t, h) => t + h.f, 0) - r.g[0] - r.g[1] - r.g[2]); }
  }
  // 거점의 주인이 바뀌었는지 살핀다
  function rkTick() {
    if (!RK.d) return; let s = ''; for (const p of G.places) s += p.side; if (s === RK.sig) return; const first = !RK.sig; RK.sig = s; if (first) return;
    rkNow(); if (RK.on && RK.mode === 'pow') UI.base.stale = true; if (UI.tab === 'realm') UI.leftDirty = true; if (RK.ku >= 0 || RK.pw >= 0) UI.rightDirty = true;
  }
  // 국의 빛깔: 가장 큰 몫과, 4분의 1이 넘는 둘째 몫(빗금)
  function rkHold(k) {
    const r = RK.d.row[k], L = r.h.map(h => [h.f, h.p.c, h.p.nm, h.p.side]); [1, 2, 0].forEach(s => { if (r.g[s] > 0.001) L.push([r.g[s], rkSC(s), `${sideOf(s).nm} 점령지`, s]); });
    L.sort((a, b) => b[0] - a[0]); return L;
  }
  const rkBin = v => { const m = v / 1e4, B = RK_BIN[RK.d.era]; let i = 0; while (i < 4 && m >= B[i]) i++; return i; };
  function rkInk(c) { // baseLabels 에서: 도로·이름보다 먼저 깐다
    const d = RK.d; if (!RK.on || !d) return; const dpr = V.dpr, g = d.g; c.save(); c.setTransform(V.s * dpr, 0, 0, V.s * dpr, V.ox * dpr, V.oy * dpr); c.clip(g.lp, 'evenodd');
    for (const k of d.kn) {
      if (!k.on) continue; const F = g.fill[k.i];
      if (RK.mode === 'koku') { c.globalAlpha = 0.66; c.fillStyle = RK_SEQ[rkBin(k.v)]; if (!k.v) { c.globalAlpha = 0.35; c.fillStyle = '#8f8878'; } c.fill(F); continue; }
      const L = rkHold(k.i), a = L[0], b = L[1];
      if (!a || a[0] < 0.2) { c.globalAlpha = 0.3; c.fillStyle = '#8f8878'; c.fill(F); continue; }
      c.globalAlpha = a[3] ? 0.56 : 0.4; c.fillStyle = a[1]; c.fill(F);
      if (b && b[0] >= 0.25) { // 빗금
        const n = Math.round(14 * dpr), t = document.createElement('canvas'); t.width = t.height = n; const x = t.getContext('2d'); x.strokeStyle = b[1]; x.lineWidth = n * 0.36; x.beginPath(); for (const o of [-n, 0, n]) { x.moveTo(o - 2, n + 2); x.lineTo(o + n + 2, -2); } x.stroke();
        const pt = c.createPattern(t, 'repeat'); pt.setTransform(new DOMMatrix([1 / (V.s * dpr), 0, 0, 1 / (V.s * dpr), 0, 0])); c.globalAlpha = 0.78; c.fillStyle = pt; c.fill(F);
      }
    }
    c.globalAlpha = 1; c.lineJoin = 'round'; c.strokeStyle = 'rgba(250,243,222,.75)'; c.lineWidth = 3.4 / V.s; c.stroke(g.line); c.strokeStyle = 'rgba(74,40,20,.9)'; c.lineWidth = clamp(0.8 + V.s * 0.25, 1, 1.9) / V.s; c.stroke(g.line); c.restore();
  }
  function rkNames(c) { // 국 이름과 석고 (옛 지방 이름 대신)
    const d = RK.d, fam = `'IBM Plex Sans KR', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const pts = G.places.map(p => [...toS(p.x, p.y), 62, 2]); if (V.s / V.minS >= 3.2) for (const t of G.M.cities) if (t.size >= 2 || V.s / V.minS >= 6) pts.push([...toS(t.x, t.y), 42, 0.7]);
    for (const k of d.kn) {
      if (!k.on) continue; const q = d.g.c[k.i], r = q[2] * V.s; if (r < 10) continue; let [x, y] = toS(q[0], q[1]); if (x < -80 || y < -50 || x > V.w + 80 || y > V.h + 50) continue;
      const fs = clamp(r * 0.42, 11, 21), L = rkHold(k.i), nm = k.nm.replace(/^무쓰·/, '').replace(/\(.*/, ''), who = RK.mode === 'pow' && r > 26 ? (L[0] && L[0][0] >= 0.2 ? L[0][2].split('·')[0] : d.ry ? '설정에 없음' : '여러 세력') : '';
      // 거점과 겹치지 않는 자리를 둘레에서 고른다
      { let best = 1e9, bx = x, by = y; const hw = fs * 1.9, hh = fs * 1.5; for (const [u, v] of [[0, 0], [0, -0.42], [0, 0.42], [-0.42, 0], [0.42, 0], [-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) { const cx = x + u * r, cy = y + v * r; let n = Math.hypot(u, v) * 0.6; for (const p of pts) if (p[0] > cx - hw - p[2] && p[0] < cx + hw && Math.abs(p[1] - cy) < hh + 8) n += p[3]; if (n < best) { best = n; bx = cx; by = cy; } } x = bx; y = by; }
      let yy = y - (who ? fs * 0.95 : fs * 0.5); c.font = `700 ${fs}px ${fam}`; halo(c, nm, x, yy, '#2a1c10', 4); yy += fs * 1.02; c.font = `600 ${fs * 0.76}px ${fam}`; halo(c, k.v ? (k.v / 1e4).toFixed(1) + '만' : '기록 없음', x, yy, '#6d2f14', 3.4); if (who) { yy += fs * 0.92; c.font = `500 ${fs * 0.72}px ${fam}`; halo(c, who, x, yy, '#3c3428', 3.2); }
    }
  }
  function rkTop(c) { // 고른 국·세력의 테두리 (위층)
    const d = RK.d; if (!d || (RK.ku < 0 && RK.pw < 0)) return; const L = RK.ku >= 0 ? [RK.ku] : d.pw[RK.pw].sh.filter(s => s[1] >= 0.05).map(s => s[0]);
    c.save(); c.translate(V.ox, V.oy); c.scale(V.s, V.s); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = 'rgba(255,248,226,.95)'; c.lineWidth = 5.5 / V.s; for (const k of L) c.stroke(d.g.edge[k]); c.strokeStyle = '#a5281c'; c.lineWidth = 2.2 / V.s; for (const k of L) c.stroke(d.g.edge[k]); c.restore();
  }
  const rkAt = (sx, sy) => { if (!RK.d) return -1; const [x, y] = toW(sx, sy), k = RK.d.g.at(x, y); return k >= 0 && RK.d.kn[k].on ? k : -1; };
  function rkTip(k) { const d = RK.d, q = d.kn[k], L = rkHold(k).slice(0, 3); return `<b>${esc(q.nm)}</b> ${esc(q.kj)} · ${q.v ? kman(q.v) : '석고 기록 없음'}<br>${L.map(l => `${esc(l[2])} ${Math.round(l[0] * 100)}%`).join(' · ') || (d.ry ? '설정에 없음' : '뚜렷한 세력 없음')}`; }
  function rkToggle(v) { RK.on = v == null ? !RK.on : v; $('bKuni').classList.toggle('on', RK.on); if (G) UI.base.stale = true; rkLegend(); if (UI.tab === 'realm') { UI.leftDirty = true; renderLeft(); } }
  function rkLegend() {
    const el = $('kuLg'), d = RK.d; if (!RK.on || !G || !d) { el.hidden = true; return; } const B = RK_BIN[d.era], sw = (c, t, a) => `<span><i style="background:${c};opacity:${a || 1}"></i>${esc(t)}</span>`;
    el.innerHTML = `<span class="seg"><button data-km="pow" class="${RK.mode === 'pow' ? 'on' : ''}">세력별</button><button data-km="koku" class="${RK.mode === 'koku' ? 'on' : ''}">석고별</button></span>` + (RK.mode === 'koku' ? RK_SEQ.map((c, i) => sw(c, i === 0 ? `${B[0]}만 아래` : i === 4 ? `${B[3]}만 위` : `${B[i - 1]}~${B[i]}만`)).join('') : [1, 2].map(s => sw(rkLit(rkSC(s)), sideOf(s).nm)).join('') + `<span><i style="background:linear-gradient(90deg,${RK_NEU.slice(0, 4).map((c, i) => `${c} ${i * 25}% ${i * 25 + 25}%`).join(',')})"></i>싸움 밖</span><span><i style="background:repeating-linear-gradient(135deg,#8a8272 0 3px,#d9ceb0 3px 7px)"></i>둘이 나눔</span>`);
    el.hidden = false;
  }
  $('kuLg').addEventListener('click', e => { const b = e.target.closest('[data-km]'); if (!b) return; RK.mode = b.dataset.km; UI.base.stale = true; rkLegend(); });
  const rkBar = (f, c) => `<span class="rkb"><i style="width:${clamp(f * 100, 0, 100)}%;background:${rkLit(c)}"></i></span>`;
  const rkSrc = () => { const d = RK.d; return d.ry ? '설정집의 석고(태합검지 환산, 전국 1,852.6만석)를 씁니다. 설정집에 없는 국은 비워 둡니다.' : `국 석고: ${d.era ? '덴포 향장(1834)의 어림값' : '게이초 3년 검지목록(1598)'}. ${d.yr === 1877 ? '석고 제도는 1873년 지조 개정으로 없어졌으므로 견주어 보는 값입니다. ' : d.era ? '' : d.yr !== 1600 ? `${d.yr}년의 실제 소출과는 다를 수 있습니다. ` : ''}표시 없는 세력 석고는 널리 전하는 표고이고, 「어림」은 국 석고에 다스린 몫을 곱한 값입니다. 국마다의 몫은 모두 어림입니다.`; };
  function rkList() {
    const d = RK.d; if (!d) return '<div class="sub">이 지도에는 국 자료가 없습니다.</div>'; const mx = Math.max(...d.s0, ...d.s1, 1); let h = `<button class="btn rkv ${RK.on ? 'on' : ''}" data-rv="1">${RK.on ? '지도에서 국 빛깔 끄기' : '지도에 국 빛깔로 보기'} (G)</button><div class="rks">`;
    for (const s of [1, 2, 0]) { const a = d.s0[s], b = d.s1[s], ch = b - a; if (!a && !b) continue; h += `<div class="rksr"><span>${esc(s ? sideOf(s).nm : '싸움 밖')}</span><b>${kman(b)}${Math.abs(ch) >= 500 ? `<em class="${ch > 0 ? 'up' : 'dn'}">${ch > 0 ? '+' : '−'}${(Math.abs(ch) / 1e4).toFixed(1)}</em>` : ''}</b>${rkBar(b / mx, rkSC(s))}</div>`; }
    h += `</div><div class="gsort">${[['pow', '세력'], ['ku', '국']].map(([k, n]) => `<button class="${RK.tab === k ? 'on' : ''}" data-rt="${k}">${n}</button>`).join('')}${RK.tab === 'ku' ? '<span style="flex:1"></span>' + [['koku', '석고순'], ['dao', '도별']].map(([k, n]) => `<button class="${RK.sort === k ? 'on' : ''}" data-rs="${k}">${n}</button>`).join('') : ''}</div>`;
    if (RK.tab === 'pow') {
      const top = Math.max(...d.pw.map(p => p.now), 1);
      for (const s of [1, 2, 0]) { const L = d.pw.filter(p => p.side === s).sort((a, b) => b.now - a.now); if (!L.length) continue; h += `<div class="grp"><h4>${esc(s ? sideOf(s).nm : '싸움 밖')} · ${L.length}</h4>${L.map(p => `<div class="ar rk ${RK.pw === p.i ? 'sel' : ''}" data-rp="${p.i}"><div class="mon" style="background:${p.c};color:#fff">${esc(p.kj[0])}</div><div class="nm"><b>${esc(p.nm)} <span class="kj">${esc(p.kj)}</span></b>${rkBar(p.now / top, p.c)}</div><div class="cnt">${kman(p.now)}${p.est ? '<small>어림</small>' : ''}</div></div>`).join('')}</div>`; }
    } else {
      const L = d.kn.filter(k => k.on), top = Math.max(...L.map(k => k.v), 1), row = k => { const q = rkHold(k.i)[0]; return `<div class="ar rk ${RK.ku === k.i ? 'sel' : ''}" data-rk="${k.i}"><div class="mon" style="background:${q && q[0] >= 0.2 ? q[1] : '#6d665a'};color:#fff;font-size:12px">${esc(k.kj.split('·').pop()[0])}</div><div class="nm"><b>${esc(k.nm)} <span class="kj">${esc(k.kj)}</span></b><small>${q && q[0] >= 0.2 ? `${esc(q[2])} ${Math.round(q[0] * 100)}%` : d.ry ? '설정에 없음' : '여러 세력'}</small>${rkBar(k.v / top, '#b98a3e')}</div><div class="cnt">${k.v ? kman(k.v) : '–'}</div></div>`; };
      if (RK.sort === 'koku') h += `<div class="grp">${L.sort((a, b) => b.v - a.v).map(row).join('')}</div>`; else for (const o of [...new Set(L.map(k => k.dao))]) { const Q = L.filter(k => k.dao === o); h += `<div class="grp"><h4>${o} · ${kman(Q.reduce((t, k) => t + k.v, 0))}</h4>${Q.map(row).join('')}</div>`; }
    }
    return h + `<div class="sub" style="margin:6px 4px;font-size:11.5px;line-height:1.55">${esc(rkSrc())}</div>`;
  }
  function rkPick(t, i, go) {
    const d = RK.d; if (!d) return; deselect(); RK.ku = t === 'ku' ? i : -1; RK.pw = t === 'pw' ? i : -1; UI.gv = null; UI.rightKey = ''; UI.leftDirty = UI.rightDirty = true;
    if (go) { const L = t === 'ku' ? [i] : d.pw[i].sh.map(s => s[0]); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const k of L) { const q = d.g.c[k], r = Math.sqrt(q[3]) * 0.7; x0 = Math.min(x0, q[0] - r); x1 = Math.max(x1, q[0] + r); y0 = Math.min(y0, q[1] - r); y1 = Math.max(y1, q[1] + r); } centerOn((x0 + x1) / 2, (y0 + y1) / 2, clamp(Math.min(V.w * 0.42 / (x1 - x0), V.h * 0.62 / (y1 - y0)), V.minS, V.minS * 6)); if (V.w <= 980) { V.oy -= V.h * 0.2; clampView(); } }
    renderRight(); renderLeft();
  }
  function rkClick(e) { // 왼쪽 목록
    const b = e.target.closest('[data-rv],[data-rt],[data-rs],[data-rp],[data-rk]'); if (!b) return false; const s = b.dataset;
    if (s.rv) rkToggle(); else if (s.rt) { RK.tab = s.rt; renderLeft(); } else if (s.rs) { RK.sort = s.rs; renderLeft(); } else { if (!RK.on) rkToggle(true); if (s.rp) rkPick('pw', +s.rp, true); else rkPick('ku', +s.rk, true); if (window.innerWidth <= 980) $('pL').classList.remove('open'); }
    return true;
  }
  function rkCard() { // 오른쪽 카드
    const d = RK.d; if (!d) return null; const kv = L => `<dl class="kv">${L.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`, line = (nm, c, f, v, at) => `<div class="rkl" ${at || ''}><span><i style="background:${c}"></i>${esc(nm)}</span><b>${v}</b>${rkBar(f, c)}</div>`;
    if (RK.ku >= 0) {
      const k = d.kn[RK.ku], r = d.row[RK.ku], rank = d.kn.filter(q => q.on && q.v > k.v).length + 1, pl = G.places.filter((p, i) => d.pl[i].k === RK.ku), pc = f => `${Math.round(f * 100)}%${k.v ? ` · ${(k.v * f / 1e4).toFixed(1)}만` : ''}`;
      let h = `<div class="blk">${kv([['석고', k.v ? `${kman(k.v)}` : '기록 없음'], ['차례', k.v ? `${d.kn.filter(q => q.on).length}국 가운데 ${rank}째` : '–'], ['도', esc(k.dao)], ['전국에서', `${(k.v / d.tot * 100).toFixed(1)}%`]])}</div><div class="blk"><h3>나누어 쥔 세력</h3>`;
      h += r.h.map(q => line(q.p.nm, q.p.c, q.f, pc(q.f), `data-rp="${q.p.i}"`)).join('') + [1, 2, 0].filter(s => r.g[s] > 0.001).map(s => line(`${sideOf(s).nm} 점령지`, rkSC(s), r.g[s], pc(r.g[s]))).join('') + (r.rest > 0.01 ? line(d.ry ? '설정에 없음' : '그 밖의 작은 세력·사찰령', '#8a8272', r.rest, pc(r.rest)) : '') + '</div>';
      if (pl.length) h += `<div class="blk"><h3>거점</h3>${pl.map(p => `<div class="rkl" data-pl="${p.id}"><span><i style="background:${col(p.side)}"></i>${esc(p.nm)} <span class="kj">${esc(p.kj)}</span></span><b>${esc(sideOf(p.side).nm)}</b></div>`).join('')}</div>`;
      return { title: `${esc(k.nm)} <span class="kj">${esc(k.kj)}</span>`, h };
    }
    if (RK.pw >= 0) {
      const p = d.pw[RK.pw], ch = p.now - p.koku, tot = d.pw.filter(q => q.now > p.now).length + 1;
      let h = `<div class="blk">${kv([['편', p.side ? esc(sideOf(p.side).nm) : '싸움 밖'], ['처음 석고', kman(p.koku) + (p.est ? ' (어림)' : '')], ['지금 쥔 석고', kman(p.now) + (Math.abs(ch) >= 500 ? ` <em class="${ch > 0 ? 'up' : 'dn'}">${ch > 0 ? '+' : '−'}${(Math.abs(ch) / 1e4).toFixed(1)}</em>` : '')], ['차례', `${d.pw.length}세력 가운데 ${tot}째`]].concat(d.yr >= 1868 ? [] : [['낼 수 있는 군사', `약 ${(Math.round(p.now / 1e4 * 250 / 100) * 100).toLocaleString()}명 <small>(1만석에 250명)</small>`]]))}${p.note ? `<p class="sub" style="margin:6px 0 0">${esc(p.note)}</p>` : ''}</div>`;
      h += `<div class="blk"><h3>쥔 국</h3>${p.sh.slice().sort((a, b) => d.kn[b[0]].v * b[1] - d.kn[a[0]].v * a[1]).map(([k]) => { const f = (d.row[k].h.find(q => q.p === p) || { f: 0 }).f; return line(d.kn[k].nm, p.c, f, `${Math.round(f * 100)}% · ${(d.kn[k].v * f / 1e4).toFixed(1)}만`, `data-rk="${k}"`); }).join('')}</div>`;
      if (!p.est && Math.abs(p.f - 1) > 0.12) h += `<div class="sub" style="margin:0 2px 8px;font-size:11.5px">세력의 석고는 전하는 표고라서, 국 석고로 셈한 아래쪽 값의 합과 다릅니다.</div>`;
      return { title: `${esc(p.nm)} <span class="kj">${esc(p.kj)}</span>`, h };
    }
    return null;
  }
