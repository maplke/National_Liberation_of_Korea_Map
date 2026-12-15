  /* ---------------- 이노 다다타카 「대일본연해여지전도」 화풍 ----------------
     종이(와시) 바탕, 해안을 따라 번지는 쪽빛, 녹청으로 칠한 산, 붉은 측량선(가도),
     바다의 방위반과 16방위선, 교토를 중도(中度)로 삼은 경위선, 천측점 별표, 표제 상자 */
  const MINCHO = "'Shippori Mincho', 'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif JP', 'Noto Serif CJK JP', 'MS Mincho', serif";
  const INO = { paper: null };
  function inoPaper() {
    if (INO.paper) return INO.paper;
    const n = 256, cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d');
    x.fillStyle = '#ece2c6'; x.fillRect(0, 0, n, n);
    const im = x.getImageData(0, 0, n, n), d = im.data; let s = 9;
    const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < n * n; i++) { const v = (r() - 0.5) * 14; d[i * 4] += v; d[i * 4 + 1] += v; d[i * 4 + 2] += v * 0.8; }
    x.putImageData(im, 0, 0);
    // 닥나무 섬유
    x.lineWidth = 0.6;
    for (let k = 0; k < 70; k++) { const a = r() * 6.283, l = 6 + r() * 22, px = r() * n, py = r() * n; x.strokeStyle = `rgba(${r() < 0.5 ? '150,125,85' : '255,250,235'},${0.12 + r() * 0.16})`; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 0.6) * l * 0.5, py + Math.sin(a + 0.6) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    // 얼룩
    for (let k = 0; k < 6; k++) { const g = x.createRadialGradient(r() * n, r() * n, 0, r() * n, r() * n, 40 + r() * 60); g.addColorStop(0, 'rgba(170,140,90,.07)'); g.addColorStop(1, 'rgba(170,140,90,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }
    INO.paper = cv; return cv;
  }
  const inoHash = i => { let h = (i * 2654435761) >>> 0; h ^= h >>> 15; return (h & 1023) / 1023; };
  const ZODIAC = '子丑寅卯辰巳午未申酉戌亥';
  const KNUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const knum = n => n <= 10 ? KNUM[n] : n < 20 ? '十' + KNUM[n - 10] : KNUM[Math.floor(n / 10)] + '十' + KNUM[n % 10];
  function vText(c, txt, x, y, fs, gap) { // 세로쓰기
    const chs = [...txt]; const h = chs.length * fs * (gap || 1.08); let yy = y - h / 2 + fs / 2;
    for (const ch of chs) { c.fillText(ch, x, yy); yy += fs * (gap || 1.08); }
  }
  function inoContours(M) {
    if (M._ct !== undefined) return M._ct;
    const R = M.raw; let src = R.contours; if (typeof src === 'string') src = MAPDATA[src] && MAPDATA[src].contours;
    if (!src || !src.length) return (M._ct = null);
    const lv = R.clevels || [...new Set(src.map(a => a[0]))].sort((a, b) => a - b), n = lv.length;
    const out = lv.map((v, i) => {
      const t = n > 1 ? i / (n - 1) : 0; // 낮은 산은 녹청, 높은 산은 대자(代赭)로
      const r = Math.round(118 + (128 - 118) * t), g = Math.round(142 + (100 - 142) * t), b = Math.round(86 + (62 - 86) * t);
      return { lv: v, path: new Path2D(), fill: `rgba(${r},${g},${b},${(0.13 + 0.05 * t).toFixed(3)})` };
    });
    for (const a of src) {
      const L = out[lv.indexOf(a[0])]; if (!L) continue;
      L.path.moveTo(a[1] / 10, a[2] / 10); for (let k = 3; k < a.length; k += 2) L.path.lineTo(a[k] / 10, a[k + 1] / 10); L.path.closePath();
    }
    return (M._ct = out);
  }
  // 통행 불가 산지(険)와 습지(沢): 게임 판정과 같은 칸의 테두리
  function inoZones(M) {
    if (M._zn !== undefined) return M._zn;
    const R = M.raw, mk = rs => { if (!rs || !rs.length) return null; const p = new Path2D(); for (const a of rs) { p.moveTo(a[0] / 10, a[1] / 10); for (let k = 2; k < a.length; k += 2) p.lineTo(a[k] / 10, a[k + 1] / 10); p.closePath(); } return p; };
    const hatch = (() => { const t = document.createElement('canvas'); t.width = t.height = 12; const g = t.getContext('2d'); g.strokeStyle = 'rgba(70,46,28,.55)'; g.lineWidth = 1.1; g.lineCap = 'square';
      g.beginPath(); g.moveTo(-3, 15); g.lineTo(15, -3); g.moveTo(-3, 3); g.lineTo(3, -3); g.moveTo(9, 15); g.lineTo(15, 9); g.stroke(); return t; })();
    const reed = (() => { const t = document.createElement('canvas'); t.width = 22; t.height = 14; const g = t.getContext('2d'); g.strokeStyle = 'rgba(52,92,104,.7)'; g.lineWidth = 1; g.lineCap = 'round';
      const tuft = (x, y) => { g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.moveTo(x, y); g.lineTo(x - 1.5, y - 3.5); g.moveTo(x, y); g.lineTo(x + 1.5, y - 3.5); g.moveTo(x, y); g.lineTo(x, y - 4); };
      g.beginPath(); tuft(6, 5); tuft(17, 12); g.stroke(); return t; })();
    return (M._zn = { imp: mk(R.impass), marsh: mk(R.marsh), hatch, reed });
  }
  function drawBaseIno() {
    const M = G.M, R = M.raw, P = TEX.pal, c = cB; c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    const pj = R.proj, D2R = Math.PI / 180;
    const LL = (lon, lat) => toS((lon - pj.lon0) * pj.kx * Math.cos(lat * D2R) - pj.x0, (pj.lat1 - lat) * R.ky);
    const k = clamp(V.s, 0.45, 3);
    // 1) 종이
    c.save(); const pat = c.createPattern(inoPaper(), 'repeat'); c.translate(V.ox % 256, V.oy % 256); c.fillStyle = pat; c.fillRect(-256, -256, V.w + 512, V.h + 512); c.restore();
    // 2) 경위선: 교토 자오선이 중도, 동서로 1도씩
    c.save(); c.lineWidth = 0.7; c.strokeStyle = 'rgba(70,60,45,.32)';
    const [la0, la1] = R.grat.lat, [lo0, lo1] = R.grat.lon, latA = R.bbox[1] - 0.3, latB = R.bbox[3] + 0.3;
    c.font = `500 ${clamp(11 * Math.sqrt(V.s), 10, 15)}px ${MINCHO}`; c.fillStyle = 'rgba(70,55,40,.72)'; c.textAlign = 'center'; c.textBaseline = 'top';
    for (let d = Math.ceil(lo0 - pj.lon0); d <= Math.floor(lo1 - pj.lon0); d++) {
      const lon = pj.lon0 + d; c.beginPath();
      for (let lat = latA; lat <= latB + 1e-6; lat += 0.25) { const [x, y] = LL(lon, lat); lat === latA ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.setLineDash(d === 0 ? [] : [6, 4]); c.lineWidth = d === 0 ? 1.1 : 0.7; c.stroke();
      // 화면 위쪽 끝에 이름을 단다
      const latTop = pj.lat1 - (toW(0, 6)[1]) / R.ky; const [x] = LL(lon, Math.min(latB, latTop));
      if (x > 30 && x < V.w - 30) { const nm = d === 0 ? '京都 中度' : (d < 0 ? '西' : '東') + knum(Math.abs(d)) + '度'; c.fillText(nm, x, 6); }
    }
    c.setLineDash([6, 4]); c.textAlign = 'left'; c.textBaseline = 'middle';
    for (let lat = la0; lat <= la1; lat++) {
      const [x1, y1] = LL(lo0, lat), [x2, y2] = LL(lo1, lat); c.lineWidth = 0.7; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      if (y1 > 24 && y1 < V.h - 10) c.fillText('北' + knum(lat) + '度', 8, y1 - 8);
    }
    c.setLineDash([]); c.restore();
    // 3) 방위반에서 뻗는 16방위선 (바다 위)
    c.save(); c.lineWidth = 0.55;
    for (const [cx, cy] of R.compass) {
      const [sx, sy] = toS(cx, cy); const L = Math.max(V.w, V.h) * 2;
      for (let a = 0; a < 16; a++) { const t = a * Math.PI / 8; c.strokeStyle = a % 4 === 0 ? 'rgba(170,50,35,.30)' : 'rgba(170,50,35,.16)'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.sin(t) * L, sy - Math.cos(t) * L); c.stroke(); }
    }
    c.restore();
    // 4) 해안을 따라 번지는 쪽빛
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    for (const [w, a] of [[26, 0.07], [15, 0.10], [7, 0.15], [3, 0.2]]) { c.strokeStyle = `rgba(70,118,140,${a})`; c.lineWidth = w * k; c.beginPath(); for (const r of M.land_) ringPath(c, r); c.stroke(); }
    c.restore();
    // 5) 땅
    c.save(); c.beginPath(); for (const r of M.land_) ringPath(c, r); c.clip();
    c.fillStyle = pat; c.save(); c.translate(V.ox % 256, V.oy % 256); c.fillRect(-256, -256, V.w + 512, V.h + 512); c.restore();
    c.globalAlpha = 0.5; c.imageSmoothingEnabled = true; c.drawImage(TEX.terr, V.ox, V.oy, M.gw * M.cs * V.s, M.gh * M.cs * V.s); c.globalAlpha = 1;
    // 이웃 나라 땅: 측량하지 않은 곳이라 비워 둔다
    if (M.neutral_.length) { c.fillStyle = 'rgba(236,228,206,.92)'; c.beginPath(); for (const r of M.neutral_) ringPath(c, r); c.fill(); }
    // 산: 등고선. 높이마다 닫힌 고리를 겹쳐 칠해(층별 채색) 높을수록 짙고, 고리마다 먹선을 긋는다
    const CT = inoContours(M);
    if (CT) {
      c.setTransform(V.dpr * V.s, 0, 0, V.dpr * V.s, V.dpr * V.ox, V.dpr * V.oy);
      CT.forEach((L, i) => { c.fillStyle = L.fill; c.fill(L.path, 'evenodd'); });
      c.lineJoin = 'round';
      CT.forEach((L, i) => {
        const idx = i % 2 === 1; c.strokeStyle = idx ? 'rgba(98,70,40,.62)' : 'rgba(112,86,52,.42)';
        c.lineWidth = (idx ? 1.0 : 0.6) * clamp(Math.sqrt(V.s), 0.8, 1.5) / V.s; c.stroke(L.path);
      });
      c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    }
    // 5b) 습지(沢)와 통행 불가 산지(険): 같은 칸으로 판정하므로 테두리를 분명히 긋는다
    const ZN = inoZones(M), W2S = () => c.setTransform(V.dpr * V.s, 0, 0, V.dpr * V.s, V.dpr * V.ox, V.dpr * V.oy), S2 = () => c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    for (const [path, pt, fill, edge, dash] of [[ZN.marsh, ZN.reed, 'rgba(120,160,160,.16)', 'rgba(52,92,104,.55)', [4, 3]], [ZN.imp, ZN.hatch, 'rgba(96,66,40,.20)', 'rgba(70,46,28,.85)', []]]) {
      if (!path) continue;
      c.save(); W2S(); c.fillStyle = fill; c.fill(path, 'evenodd'); c.clip(path, 'evenodd'); S2();
      c.fillStyle = c.createPattern(pt, 'repeat'); c.translate(V.ox % 24, V.oy % 24); c.fillRect(-24, -24, V.w + 48, V.h + 48); c.restore();
      c.save(); W2S(); c.strokeStyle = edge; c.lineWidth = 1.3 / V.s; c.setLineDash(dash.map(v => v / V.s)); c.stroke(path); c.restore();
    }
    c.restore();
    // 6) 호수·해안선
    c.fillStyle = 'rgba(150,182,190,.75)'; c.beginPath(); for (const r of M.lakes_) ringPath(c, r); c.fill();
    c.strokeStyle = 'rgba(52,60,58,.75)'; c.lineWidth = 0.8; c.beginPath(); for (const r of M.lakes_) ringPath(c, r); c.stroke();
    c.strokeStyle = 'rgba(45,40,32,.85)'; c.lineWidth = clamp(0.9 * k, 0.8, 1.6); c.beginPath(); for (const r of M.land_) ringPath(c, r); c.stroke();
    c.strokeStyle = 'rgba(90,85,70,.45)'; c.setLineDash([3, 3]); c.lineWidth = 0.8; c.beginPath(); for (const r of M.neutral_) ringPath(c, r); c.stroke(); c.setLineDash([]);
    // 7) 강: 쪽빛 두 줄
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const cls of [1, 2]) {
      if (cls === 1 && V.s < 0.6 && M.cs > 5) continue;
      c.strokeStyle = 'rgba(88,130,150,.85)'; c.lineWidth = (cls === 2 ? 2.2 : 1.1) * clamp(V.s, 0.7, 1.8); c.beginPath(); for (const r of M.rivers_) if (r.c === cls) linePath(c, r.p); c.stroke();
      if (cls === 2 && V.s > 1.1) { c.strokeStyle = 'rgba(215,228,226,.85)'; c.lineWidth = 0.9 * clamp(V.s, 0.7, 1.8); c.beginPath(); for (const r of M.rivers_) if (r.c === 2) linePath(c, r.p); c.stroke(); }
    }
    // 8) 측량선 = 가도 (주홍)
    if (V.s > 0.4) { c.strokeStyle = 'rgba(190,58,40,.75)'; c.lineWidth = 0.9 * clamp(V.s, 0.8, 1.6); c.beginPath(); for (const r of M.roads_) if (r.c === 1) linePath(c, r.p); c.stroke(); }
    c.strokeStyle = 'rgba(184,42,28,.92)'; c.lineWidth = 1.5 * clamp(V.s, 0.7, 1.7); c.beginPath(); for (const r of M.roads_) if (r.c === 2) linePath(c, r.p); c.stroke();
    c.setLineDash([5, 4]); c.strokeStyle = 'rgba(184,42,28,.8)'; c.lineWidth = 1.2 * clamp(V.s, 0.7, 1.7); c.beginPath(); for (const r of M.roads_) if (r.c === 3) linePath(c, r.p); c.stroke(); c.setLineDash([]);
    // 9) 철도 (1945)
    if (M.rails_.length) {
      const rw = clamp(V.s * 1.6, 1.4, 3.2);
      c.strokeStyle = '#2b2b28'; c.lineWidth = rw; c.beginPath(); for (const r of M.rails_) linePath(c, r); c.stroke();
      if (V.s > 0.7) { c.strokeStyle = '#f2efe4'; c.lineWidth = rw * 0.45; c.setLineDash([rw * 2.2, rw * 2.2]); c.beginPath(); for (const r of M.rails_) linePath(c, r); c.stroke(); c.setLineDash([]); }
    }
    // 9b) 성곽 (요새): 굵은 먹선 둘레에 톱니
    for (const [x, y, r] of R.fortRings || []) {
      const [sx, sy] = toS(x, y), rr = r * V.s; if (rr < 3) continue;
      c.strokeStyle = 'rgba(45,40,32,.85)'; c.lineWidth = clamp(V.s * 0.9, 1.2, 2.6); c.beginPath(); c.arc(sx, sy, rr, 0, 6.283); c.stroke();
      c.beginPath(); for (let q = 0; q < 24; q++) { const a = q * Math.PI / 12; c.moveTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); c.lineTo(sx + Math.cos(a) * (rr + 4), sy + Math.sin(a) * (rr + 4)); } c.stroke();
    }
    // 9c) 이름난 산: 꼭대기 ▲와 한자 이름
    if (R.peaks && V.s > (M.cs > 5 ? 0.55 : 0.9)) {
      const fs = clamp(10.5 * Math.sqrt(V.s), 10, 15); c.font = `600 ${fs}px ${MINCHO}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      for (const [nm, x, y] of R.peaks) {
        const [sx, sy] = toS(x, y); if (sx < -40 || sy < -20 || sx > V.w + 40 || sy > V.h + 20) continue; const t = clamp(3.2 * Math.sqrt(V.s), 3, 5.5);
        c.fillStyle = 'rgba(70,48,28,.9)'; c.beginPath(); c.moveTo(sx, sy - t); c.lineTo(sx + t * 0.95, sy + t * 0.6); c.lineTo(sx - t * 0.95, sy + t * 0.6); c.closePath(); c.fill();
        c.lineWidth = 2.4; c.strokeStyle = 'rgba(240,232,210,.8)'; c.strokeText(nm, sx + t + 3, sy); c.fillStyle = 'rgba(70,48,28,.92)'; c.fillText(nm, sx + t + 3, sy);
      }
    }
    // 10) 천측점 ☆
    if (V.s > 0.5) {
      c.strokeStyle = 'rgba(185,40,30,.9)'; c.lineWidth = 1;
      for (const [x, y] of R.stars) {
        const [sx, sy] = toS(x, y); if (sx < -10 || sy < -10 || sx > V.w + 10 || sy > V.h + 10) continue;
        const rr = clamp(4.5 * Math.sqrt(V.s), 3.5, 7), ox = rr * 1.9, oy = -rr * 1.6; c.beginPath();
        for (let q = 0; q < 10; q++) { const a = -Math.PI / 2 + q * Math.PI / 5, r2 = q % 2 ? rr * 0.42 : rr; c.lineTo(sx + ox + Math.cos(a) * r2, sy + oy + Math.sin(a) * r2); }
        c.closePath(); c.stroke();
      }
    }
    // 11) 옛 지방 이름 (세로쓰기)
    if (V.s > 0.35) {
      const fs = clamp(15 * Math.sqrt(V.s) * (M.cs > 5 ? 1 : 0.8), 12, 30); c.font = `700 ${fs}px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = 'rgba(140,62,40,.42)';
      for (const [nm, x, y] of R.provinces) { const [sx, sy] = toS(x, y); if (sx < -40 || sy < -80 || sx > V.w + 40 || sy > V.h + 80) continue; vText(c, nm, sx, sy, fs, 1.12); }
    }
    // 12) 바다 이름
    { const fs = clamp(13 * Math.sqrt(V.s), 11, 22); c.font = `500 ${fs}px ${MINCHO}`; c.fillStyle = 'rgba(40,70,92,.66)'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const [nm, x, y, ang] of R.seas) { const [sx, sy] = toS(x, y); if (sx < -150 || sy < -150 || sx > V.w + 150 || sy > V.h + 150) continue; c.save(); c.translate(sx, sy); if (Math.abs(ang) > 1) { c.rotate(ang > 0 ? 0 : 0); vText(c, nm, 0, 0, fs, 1.25); } else { c.rotate(ang); c.fillText([...nm].join(' '), 0, 0); } c.restore(); }
      if (V.s > 0.8) { c.font = `500 ${clamp(10 * Math.sqrt(V.s), 9, 14)}px ${MINCHO}`; c.fillStyle = 'rgba(40,70,92,.6)'; for (const [nm, x, y] of R.lakeNames || []) { const [sx, sy] = toS(x, y); c.fillText(nm, sx, sy); } }
    }
    // 13) 방위반
    for (const [cx, cy] of R.compass) {
      const [sx, sy] = toS(cx, cy); const rr = clamp(26 * Math.sqrt(V.s), 18, 46); if (sx < -rr || sy < -rr || sx > V.w + rr || sy > V.h + rr) continue;
      c.save(); c.translate(sx, sy);
      c.fillStyle = 'rgba(240,232,210,.9)'; c.strokeStyle = 'rgba(150,45,30,.85)'; c.lineWidth = 1.1; c.beginPath(); c.arc(0, 0, rr, 0, 6.283); c.fill(); c.stroke();
      c.beginPath(); c.arc(0, 0, rr * 0.62, 0, 6.283); c.stroke();
      c.fillStyle = 'rgba(150,45,30,.9)'; c.font = `700 ${rr * 0.3}px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let q = 0; q < 12; q++) { const a = q * Math.PI / 6; c.fillText(ZODIAC[q], Math.sin(a) * rr * 0.81, -Math.cos(a) * rr * 0.81); }
      c.beginPath(); c.moveTo(0, -rr * 0.6); c.lineTo(rr * 0.12, 0); c.lineTo(0, rr * 0.6); c.lineTo(-rr * 0.12, 0); c.closePath(); c.fill();
      c.restore();
    }
    // 14) 표제 상자
    if (R.title && R.title.at) {
      const [sx, sy] = LL(R.title.at[0], R.title.at[1]); const fs = clamp(22 * Math.sqrt(V.s), 15, 40);
      const n = [...R.title.t].length, bw = fs * 2.9, bh = fs * (n * 1.12 + 1.2);
      if (sx > -bw && sy > -bh && sx < V.w + bw && sy < V.h + bh) {
        c.save(); c.translate(sx, sy);
        c.fillStyle = 'rgba(246,240,222,.95)'; c.strokeStyle = 'rgba(60,50,35,.9)'; c.lineWidth = 1.6; c.fillRect(-bw / 2, -bh / 2, bw, bh); c.strokeRect(-bw / 2, -bh / 2, bw, bh);
        c.lineWidth = 0.7; c.strokeRect(-bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 8);
        c.fillStyle = '#2a241b'; c.font = `700 ${fs}px ${MINCHO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; vText(c, R.title.t, fs * 0.38, 0, fs, 1.12);
        c.font = `500 ${fs * 0.42}px ${MINCHO}`; c.fillStyle = '#4a3f30'; vText(c, R.title.s, -fs * 0.72, fs * 0.6, fs * 0.42, 1.1);
        // 붉은 인장
        const ss = fs * 0.78; c.fillStyle = 'rgba(178,38,28,.88)'; c.fillRect(-fs * 0.95, -bh / 2 + fs * 0.45, ss, ss);
        c.fillStyle = 'rgba(246,236,214,.95)'; c.font = `700 ${ss * 0.38}px ${MINCHO}`; c.fillText('伊能', -fs * 0.95 + ss / 2, -bh / 2 + fs * 0.45 + ss * 0.3); c.fillText('之圖', -fs * 0.95 + ss / 2, -bh / 2 + fs * 0.45 + ss * 0.72);
        c.restore();
      }
    }
    UI.baseDirty = false;
  }
