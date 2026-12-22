  /* 이노 화풍 바탕 (build/ino.js 에서 갈라져 나온 회전 사령부용): 판을 나누어 그리고 화면 둘레만 추린다 */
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
      return { lv: v, rings: [], fill: `rgba(${r},${g},${b},${(0.13 + 0.05 * t).toFixed(3)})` };
    });
    for (const a of src) { const L = out[lv.indexOf(a[0])]; if (L) L.rings.push(a.slice(1).map(v => v / 10)); }
    return (M._ct = out);
  }
  // 습지(沢): 게임 판정과 같은 칸의 테두리
  function inoZones(M) {
    if (M._zn !== undefined) return M._zn;
    const R = M.raw, mk = rs => rs && rs.length ? rs.map(a => a.map(v => v / 10)) : null;
    const reed = (() => { const t = document.createElement('canvas'); t.width = 22; t.height = 14; const g = t.getContext('2d'); g.strokeStyle = 'rgba(52,92,104,.7)'; g.lineWidth = 1; g.lineCap = 'round';
      const tuft = (x, y) => { g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.moveTo(x, y); g.lineTo(x - 1.5, y - 3.5); g.moveTo(x, y); g.lineTo(x + 1.5, y - 3.5); g.moveTo(x, y); g.lineTo(x, y - 4); };
      g.beginPath(); tuft(6, 5); tuft(17, 12); g.stroke(); return t; })();
    return (M._zn = { marsh: mk(R.marsh), reed });
  }
  /* 고리·선을 화면(판) 둘레만 추려 길에 잇는다.
     - 테두리 상자가 판 밖이면 건너뛴다
     - 이어진 세 점이 모두 판의 같은 쪽 바깥이면 가운데 점을 뺀다 (안쪽 채색은 달라지지 않는다)
     - 0.6px 안에 붙은 점은 뺀다 */
  const BOXES = new WeakMap();
  function boxOf(r) { let b = BOXES.get(r); if (!b) { b = [1e9, 1e9, -1e9, -1e9]; for (let k = 0; k < r.length; k += 2) { const x = r[k], y = r[k + 1]; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } BOXES.set(r, b); } return b; }
  function putPath(p, r, close, pad = 60) {
    const s = V.s, ox = V.ox, oy = V.oy, n = r.length, x0 = (-pad - ox) / s, y0 = (-pad - oy) / s, x1 = (V.w + pad - ox) / s, y1 = (V.h + pad - oy) / s, b = boxOf(r);
    if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) return; const e = 0.6 / s;
    const cd = (x, y) => (x < x0 ? 1 : x > x1 ? 2 : 0) | (y < y0 ? 4 : y > y1 ? 8 : 0), inside = b[0] >= x0 && b[2] <= x1 && b[1] >= y0 && b[3] <= y1;
    let lx = r[0], ly = r[1], lc = inside ? 0 : cd(lx, ly); p.moveTo(lx * s + ox, ly * s + oy);
    let cx = r[2], cy = r[3], cc = inside ? 0 : cd(cx, cy);
    for (let k = 2; k < n; k += 2) {
      const last = k + 2 >= n, nx = last ? 0 : r[k + 2], ny = last ? 0 : r[k + 3], nc = last || inside ? 0 : cd(nx, ny);
      if (last || !((lc & cc & nc) || (cx - lx < e && lx - cx < e && cy - ly < e && ly - cy < e))) { p.lineTo(cx * s + ox, cy * s + oy); lx = cx; ly = cy; lc = cc; }
      cx = nx; cy = ny; cc = nc;
    }
    if (close) p.closePath();
  }
  const ringsOf = (rs, close = true, pad) => { const p = new Path2D(); for (const r of rs) putPath(p, r, close, pad); return p; };
  /* 바탕 한 판을 여러 걸음에 나누어 그린다. 걸음(yield)마다 V 는 판의 시점으로 바뀌어 있다. lite: 글씨 없는 전도(全圖) */
  function* baseSteps(c, lite) {
    const M = G.M, R = M.raw; c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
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
    }
    c.setLineDash([6, 4]); c.textAlign = 'left'; c.textBaseline = 'middle';
    for (let lat = la0; lat <= la1; lat++) {
      const [x1, y1] = LL(lo0, lat), [x2, y2] = LL(lo1, lat); c.lineWidth = 0.7; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    }
    c.setLineDash([]); c.restore();
    // 3) 방위반에서 뻗는 16방위선 (바다 위)
    c.save(); c.lineWidth = 0.55;
    for (const [cx, cy] of R.compass) {
      const [sx, sy] = toS(cx, cy); const L = Math.max(V.w, V.h) * 2;
      for (let a = 0; a < 16; a++) { const t = a * Math.PI / 8; c.strokeStyle = a % 4 === 0 ? 'rgba(170,50,35,.30)' : 'rgba(170,50,35,.16)'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.sin(t) * L, sy - Math.cos(t) * L); c.stroke(); }
    }
    c.restore();
    yield; const land = ringsOf(M.land_, true, 60 + 26 * k);
    // 4) 해안을 따라 번지는 쪽빛
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    for (const [w, a] of [[26, 0.07], [15, 0.10], [7, 0.15], [3, 0.2]]) { c.strokeStyle = `rgba(70,118,140,${a})`; c.lineWidth = w * k; c.stroke(land); }
    c.restore(); yield;
    // 5) 땅
    c.save(); c.clip(land);
    c.fillStyle = pat; c.save(); c.translate(V.ox % 256, V.oy % 256); c.fillRect(-256, -256, V.w + 512, V.h + 512); c.restore();
    c.globalAlpha = 0.5; c.imageSmoothingEnabled = true; c.drawImage(TEX.terr, V.ox, V.oy, M.gw * M.cs * V.s, M.gh * M.cs * V.s); c.globalAlpha = 1;
    // 산: 등고선. 높이마다 닫힌 고리를 겹쳐 칠해(층별 채색) 높을수록 짙고, 고리마다 먹선을 긋는다
    const CT = inoContours(M);
    if (CT) {
      yield; const LP = []; for (const L of CT) { const p = ringsOf(L.rings); LP.push(p); c.fillStyle = L.fill; c.fill(p, 'evenodd'); yield; }
      c.lineJoin = 'round';
      for (let i = 0; i < CT.length; i++) { const idx = i % 2 === 1; c.strokeStyle = idx ? 'rgba(98,70,40,.62)' : 'rgba(112,86,52,.42)'; c.lineWidth = (idx ? 1.0 : 0.6) * clamp(Math.sqrt(V.s), 0.8, 1.5); c.stroke(LP[i]); yield; }
    }
    // 5b) 습지(沢). 군세는 길로만 다니므로 통행 불가 산지(険)는 따로 긋지 않는다 (회전 전장의 절벽 판정에만 쓴다)
    const ZN = inoZones(M);
    if (ZN.marsh) {
      const p = ringsOf(ZN.marsh); c.save(); c.fillStyle = 'rgba(120,160,160,.16)'; c.fill(p, 'evenodd'); c.clip(p, 'evenodd');
      c.fillStyle = c.createPattern(ZN.reed, 'repeat'); c.translate(V.ox % 24, V.oy % 24); c.fillRect(-24, -24, V.w + 48, V.h + 48); c.restore(); yield;
      c.save(); c.strokeStyle = 'rgba(52,92,104,.55)'; c.lineWidth = 1.3; c.setLineDash([4, 3]); c.stroke(p); c.restore(); yield;
    }
    // 이웃 나라 땅: 측량하지 않은 곳이라 비워 둔다
    if (M.neutral_.length) { c.fillStyle = 'rgba(236,228,206,.92)'; c.beginPath(); for (const r of M.neutral_) putPath(c, r, true); c.fill(); }
    c.restore();
    // 6) 호수·해안선
    c.fillStyle = 'rgba(150,182,190,.75)'; c.beginPath(); for (const r of M.lakes_) putPath(c, r, true); c.fill();
    c.strokeStyle = 'rgba(52,60,58,.75)'; c.lineWidth = 0.8; c.beginPath(); for (const r of M.lakes_) putPath(c, r, true); c.stroke();
    c.strokeStyle = 'rgba(45,40,32,.85)'; c.lineWidth = clamp(0.9 * k, 0.8, 1.6); c.stroke(land);
    c.strokeStyle = 'rgba(90,85,70,.45)'; c.setLineDash([3, 3]); c.lineWidth = 0.8; c.beginPath(); for (const r of M.neutral_) putPath(c, r, true); c.stroke(); c.setLineDash([]);
    yield;
    // 7) 강: 쪽빛 두 줄
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const cls of [1, 2]) {
      if (cls === 1 && V.s < 0.6 && M.cs > 5) continue;
      c.strokeStyle = 'rgba(88,130,150,.85)'; c.lineWidth = (cls === 2 ? 2.2 : 1.1) * clamp(V.s, 0.7, 1.8); c.beginPath(); for (const r of M.rivers_) if (r.c === cls) putPath(c, r.p, false); c.stroke();
      if (cls === 2 && V.s > 1.1) { c.strokeStyle = 'rgba(215,228,226,.85)'; c.lineWidth = 0.9 * clamp(V.s, 0.7, 1.8); c.beginPath(); for (const r of M.rivers_) if (r.c === 2) putPath(c, r.p, false); c.stroke(); }
    }
    yield;
    // 8) 측량선 = 가도 (주홍)
    if (V.s > 0.4) { c.strokeStyle = 'rgba(190,58,40,.75)'; c.lineWidth = 0.9 * clamp(V.s, 0.8, 1.6); c.beginPath(); for (const r of M.roads_) if (r.c === 1) putPath(c, r.p, false); c.stroke(); }
    c.strokeStyle = 'rgba(184,42,28,.92)'; c.lineWidth = 1.5 * clamp(V.s, 0.7, 1.7); c.beginPath(); for (const r of M.roads_) if (r.c === 2) putPath(c, r.p, false); c.stroke();
    c.setLineDash([5, 4]); c.strokeStyle = 'rgba(184,42,28,.8)'; c.lineWidth = 1.2 * clamp(V.s, 0.7, 1.7); c.beginPath(); for (const r of M.roads_) if (r.c === 3) putPath(c, r.p, false); c.stroke(); c.setLineDash([]);
    yield;
    // 9) 철도 (1945)
    if (M.rails_.length) {
      const rw = clamp(V.s * 1.6, 1.4, 3.2);
      c.strokeStyle = '#2b2b28'; c.lineWidth = rw; c.beginPath(); for (const r of M.rails_) putPath(c, r, false); c.stroke();
      if (V.s > 0.7) { c.strokeStyle = '#f2efe4'; c.lineWidth = rw * 0.45; c.setLineDash([rw * 2.2, rw * 2.2]); c.beginPath(); for (const r of M.rails_) putPath(c, r, false); c.stroke(); c.setLineDash([]); }
    }
    // 9b) 성곽 (요새): 굵은 먹선 둘레에 톱니
    for (const [x, y, r] of R.fortRings || []) {
      const [sx, sy] = toS(x, y), rr = r * V.s; if (rr < 3) continue;
      c.strokeStyle = 'rgba(45,40,32,.85)'; c.lineWidth = clamp(V.s * 0.9, 1.2, 2.6); c.beginPath(); c.arc(sx, sy, rr, 0, 6.283); c.stroke();
      c.beginPath(); for (let q = 0; q < 24; q++) { const a = q * Math.PI / 12; c.moveTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); c.lineTo(sx + Math.cos(a) * (rr + 4), sy + Math.sin(a) * (rr + 4)); } c.stroke();
    }
    if (lite) return;
    yield; const rel = V.s / V.minS; drawRoadKinds(c, rel); yield; drawCities(c, rel); yield;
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
    yield;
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
  }
  // 화면 가장자리의 경위도 이름 (판과 함께 밀리지 않도록 위층에 그린다)
  function drawGrat(c) {
    const R = G.M.raw, pj = R.proj, D2R = Math.PI / 180, [la0, la1] = R.grat.lat, [lo0, lo1] = R.grat.lon, latT = Math.min(R.bbox[3] + 0.3, pj.lat1 - toW(0, 6)[1] / R.ky);
    c.save(); c.font = `500 ${clamp(11 * Math.sqrt(V.s), 10, 15)}px ${MINCHO}`; c.fillStyle = 'rgba(70,55,40,.72)'; c.textAlign = 'center'; c.textBaseline = 'top';
    for (let d = Math.ceil(lo0 - pj.lon0); d <= Math.floor(lo1 - pj.lon0); d++) { const x = (d * pj.kx * Math.cos(latT * D2R) - pj.x0) * V.s + V.ox; if (x > 30 && x < V.w - 30) c.fillText(d === 0 ? '京都 中度' : (d < 0 ? '西' : '東') + knum(Math.abs(d)) + '度', x, 6); }
    c.textAlign = 'left'; c.textBaseline = 'middle';
    for (let lat = la0; lat <= la1; lat++) { const y = (pj.lat1 - lat) * R.ky * V.s + V.oy; if (y > 24 && y < V.h - 10) c.fillText('北' + knum(lat) + '度', 8, y - 8); }
    c.restore();
  }

  /* ---------------- 바탕 판 ----------------
     화면보다 넓게 그려 둔 판을 CSS 변환으로 밀고 늘린다. 끌거나 확대하는 동안에는 다시 그리지 않고,
     새 판은 뒤에서 프레임마다 조금씩 그려 다 되면 바꿔 끼운다. 아래에 전도 한 장을 깔아 빈 곳이 보이지 않게 한다 */
  const BASE = { el: null, full: null, front: null, back: null, job: null, s: 0, tS: 0, dirty: true };
  const PXMAX = 14e6;
  function mkPlate() { const cv = document.createElement('canvas'); $('cvBase').appendChild(cv); return { cv, c: cv.getContext('2d'), v: null }; }
  function sizePlate(P, v) { const w = Math.round(v.w * v.dpr), h = Math.round(v.h * v.dpr); if (P.cv.width !== w || P.cv.height !== h) { P.cv.width = w; P.cv.height = h; P.cv.style.width = v.w + 'px'; P.cv.style.height = v.h + 'px'; } P.v = v; }
  function placePlate(P) { if (!P || !P.v) return; const k = V.s / P.v.s; P.cv.style.transform = Math.abs(k - 1) < 1e-6 ? `translate(${Math.round((V.ox - P.v.ox) * V.dpr) / V.dpr}px,${Math.round((V.oy - P.v.oy) * V.dpr) / V.dpr}px)` : `translate(${V.ox - P.v.ox * k}px,${V.oy - P.v.oy * k}px) scale(${k})`; }
  // 판이 화면을 얼마나 넉넉히 덮는가 (화면 px, 음수면 빈 곳이 있다)
  function spare(P) { if (!P || !P.v) return -1e9; const k = V.s / P.v.s, x = V.ox - P.v.ox * k, y = V.oy - P.v.oy * k; return Math.min(-x, -y, x + P.v.w * k - V.w, y + P.v.h * k - V.h); }
  function margin() { let m = 0.32; while (m > 0.14 && V.w * V.h * V.dpr * V.dpr * (1 + 2 * m) ** 2 > PXMAX) m -= 0.02; return m; }
  function withView(v, fn) { const o = { ...V }; Object.assign(V, v); try { return fn(); } finally { Object.assign(V, o); } }
  function runJob(J, ms, max = 1e9) { // ms 안에서 많아야 max 걸음 나아간다 (칠하는 값은 걸음 수에 달렸다). 끝나면 true
    return withView(J.v, () => { const t = performance.now(); let n = 0; do { n++; if (J.it.next().done) return true; } while (n < max && performance.now() - t < ms); return false; });
  }
  function newJob() {
    const m = margin(), mx = Math.round(V.w * m), my = Math.round(V.h * m), w = V.w + 2 * mx, h = V.h + 2 * my, vx = clamp(BASE.vx || 0, -1, 1), vy = clamp(BASE.vy || 0, -1, 1);
    // 끌고 있는 쪽으로 판을 조금 치우쳐 놓는다
    const v = { s: V.s, minS: V.minS, ox: V.ox + mx + Math.round(vx * mx * 0.45), oy: V.oy + my + Math.round(vy * my * 0.45), w, h, dpr: Math.min(V.dpr, Math.sqrt(PXMAX / (w * h))) };
    const P = BASE.back; sizePlate(P, v); P.c.setTransform(1, 0, 0, 1, 0, 0); BASE.stale = false; BASE.job = { v, it: baseSteps(P.c, false) }; P.c.reset && P.c.reset();
  }
  // 글꼴이 늦게 닿으면 바탕의 글씨를 뒤에서 다시 그린다
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { BASE.stale = true; });
  function resetBase() { BASE.dirty = true; BASE.job = null; }
  function baseTick(ts) {
    if (!BASE.back) { BASE.back = mkPlate(); BASE.full = mkPlate(); BASE.front = mkPlate(); BASE.back.cv.style.zIndex = 0; BASE.full.cv.style.zIndex = 1; BASE.front.cv.style.zIndex = 2; }
    if (BASE.dirty) {
      BASE.dirty = false; BASE.job = null; BASE.front.v = null;
      const M = G.M, px = 400, w = Math.ceil(M.W * V.minS + 2 * px), h = Math.ceil(M.H * V.minS + 2 * px), v = { s: V.minS, minS: V.minS, ox: px, oy: px, w, h, dpr: Math.min(1, Math.sqrt(4e6 / (w * h))) };
      sizePlate(BASE.full, v); BASE.full.c.reset && BASE.full.c.reset(); const J = { v, it: baseSteps(BASE.full.c, true) }; runJob(J, 1e9);
    }
    if (BASE.s !== V.s) { BASE.s = V.s; BASE.tS = ts; }
    const dt = Math.max(1, ts - (BASE.t || ts)); if (BASE.t) { const q = Math.min(1, dt / 120); BASE.vx = (BASE.vx || 0) * (1 - q) + q * (V.ox - BASE.lx) / dt; BASE.vy = (BASE.vy || 0) * (1 - q) + q * (V.oy - BASE.ly) / dt; } BASE.t = ts; BASE.lx = V.ox; BASE.ly = V.oy;
    const F = BASE.front, calmZ = ts - BASE.tS > 110, sp = spare(F), first = !F.v;
    if (BASE.job && calmZ && BASE.job.v.s !== V.s) BASE.job = null;
    if (!BASE.job) {
      const k = F.v ? V.s / F.v.s : 0, room = Math.min(V.w, V.h) * margin() * 0.5;
      if (first || (BASE.stale && calmZ) || (calmZ && F.v.s !== V.s) || (F.v.s === V.s && sp < room && spareGain(F, room)) || k > 2.2 || (k < 0.62 && k > 0)) newJob();
    }
    if (BASE.job && runJob(BASE.job, first ? 1e9 : sp < 0 ? 9 : 4, first ? 1e9 : sp < 0 ? 4 : 2)) { BASE.job = null; const B = BASE.back; BASE.back = BASE.front; BASE.front = B; BASE.back.cv.style.zIndex = 0; B.cv.style.zIndex = 2; }
    placePlate(BASE.full); placePlate(BASE.front); if (BASE.back.v) placePlate(BASE.back);
  }
  // 다시 그리면 정말 넉넉해지는가 (가운데로 옮길 만큼 움직였을 때만)
  function spareGain(P, room) { return Math.hypot(V.ox + (P.v.w - V.w) / 2 - P.v.ox, V.oy + (P.v.h - V.h) / 2 - P.v.oy) > room * 0.5; }
