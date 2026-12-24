  /* 바탕 칠하기. 화면과 떨어진 함수라 소스째 워커로 보낼 수 있다: 바깥 이름을 쓰지 말 것. mk(w,h) 는 새 캔버스 */
  function INKER(mk) {
  let V = null; const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), toS = (x, y) => [x * V.s + V.ox, y * V.s + V.oy];
  const INO = { paper: null };
  function inoPaper() {
    if (INO.paper) return INO.paper;
    const n = 256, cv = mk(n, n); const x = cv.getContext('2d');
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
  function inoContours(M) {
    if (M._ct !== undefined) return M._ct;
    const R = M.raw; let src = R.contours;
    if (!src || !src.length) return (M._ct = null);
    const lv = R.clevels || [...new Set(src.map(a => a[0]))].sort((a, b) => a - b), n = lv.length;
    const out = lv.map((v, i) => {
      const t = n > 1 ? i / (n - 1) : 0; // 낮은 산은 녹청, 높은 산은 대자(代赭)로
      const r = Math.round(118 + (128 - 118) * t), g = Math.round(142 + (100 - 142) * t), b = Math.round(86 + (62 - 86) * t);
      return { lv: v, rings: [], fill: `rgba(${r},${g},${b},${(0.09 + 0.05 * t).toFixed(3)})` };
    });
    for (const a of src) { const L = out[lv.indexOf(a[0])]; if (L) L.rings.push(a.slice(1).map(v => v / 10)); }
    return (M._ct = out);
  }
  // 습지(沢): 게임 판정과 같은 칸의 테두리
  function inoZones(M) {
    if (M._zn !== undefined) return M._zn;
    const R = M.raw, dec = rs => rs && rs.length ? rs.map(a => a.map(v => v / 10)) : null;
    const reed = (() => { const t = mk(22, 14); const g = t.getContext('2d'); g.strokeStyle = 'rgba(52,92,104,.7)'; g.lineWidth = 1; g.lineCap = 'round';
      const tuft = (x, y) => { g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.moveTo(x, y); g.lineTo(x - 1.5, y - 3.5); g.moveTo(x, y); g.lineTo(x + 1.5, y - 3.5); g.moveTo(x, y); g.lineTo(x, y - 4); };
      g.beginPath(); tuft(6, 5); tuft(17, 12); g.stroke(); return t; })();
    return (M._zn = { marsh: dec(R.marsh), reed });
  }
  /* 고리·선을 화면(판) 둘레만 추려 길에 잇는다.
     - 테두리 상자가 판 밖이면 건너뛴다
     - 이어진 세 점이 모두 판의 같은 쪽 바깥이면 가운데 점을 뺀다 (안쪽 채색은 달라지지 않는다)
     - 0.6px 안에 붙은 점은 뺀다 */
  // 그릴 때만 쓰는 둥글린 길: 모퉁이를 두 번, 300m 안에서만 깎아 고갯길 표시·군세 자리와 어긋나지 않게 한다. 두 끝은 그대로 두어 갈림목이 어긋나지 않는다
  const WAYS = new WeakMap();
  function softWay(r) {
    let q = WAYS.get(r); if (q) return q; q = r;
    for (let t = 0; t < 2 && q.length > 4; t++) {
      const n = q.length, o = [q[0], q[1]];
      for (let k = 0; k + 3 < n; k += 2) { const x = q[k], y = q[k + 1], u = q[k + 2] - x, v = q[k + 3] - y, f = Math.min(0.25, 0.3 / (Math.hypot(u, v) || 1)); if (k) o.push(x + u * f, y + v * f); if (k + 4 < n) o.push(x + u * (1 - f), y + v * (1 - f)); }
      o.push(q[n - 2], q[n - 1]); q = o;
    }
    q = Float32Array.from(q); WAYS.set(r, q); return q;
  }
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
  /* 바탕 한 판을 여러 걸음에 나누어 그린다. v: 판의 시점, lite: 산길 표시 없는 전도(全圖). 글씨는 baseLabels 가 따로 얹는다 */
  function* steps(c, v, M, terr, lite) {
    V = v; const R = M.raw; c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    const pj = R.proj, D2R = Math.PI / 180;
    const LL = (lon, lat) => toS((lon - pj.lon0) * pj.kx * Math.cos(lat * D2R) - pj.x0, (pj.lat1 - lat) * R.ky);
    const k = clamp(V.s, 0.45, 3);
    // 1) 종이
    c.save(); const pat = c.createPattern(inoPaper(), 'repeat'); c.translate(V.ox % 256, V.oy % 256); c.fillStyle = pat; c.fillRect(-256, -256, V.w + 512, V.h + 512); c.restore();
    // 2) 경위선: 한양 자오선이 중도, 동서로 1도씩
    c.save(); c.lineWidth = 0.7; c.strokeStyle = 'rgba(70,60,45,.32)';
    const [la0, la1] = R.grat.lat, [lo0, lo1] = R.grat.lon, latA = R.bbox[1] - 0.3, latB = R.bbox[3] + 0.3;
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
    yield; const land = ringsOf(M.land_, true, 60 + 26 * k); yield;
    // 4) 해안을 따라 번지는 쪽빛
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    for (const [w, a] of [[26, 0.07], [15, 0.10], [7, 0.15], [3, 0.2]]) { c.strokeStyle = `rgba(70,118,140,${a})`; c.lineWidth = w * k; c.stroke(land); yield; }
    c.restore();
    // 5) 땅
    c.save(); c.clip(land);
    c.fillStyle = pat; c.save(); c.translate(V.ox % 256, V.oy % 256); c.fillRect(-256, -256, V.w + 512, V.h + 512); c.restore();
    c.globalAlpha = 0.5; c.imageSmoothingEnabled = true; c.drawImage(terr, V.ox, V.oy, M.gw * M.cs * V.s, M.gh * M.cs * V.s); c.globalAlpha = 1;
    // 산: 등고선. 높이마다 닫힌 고리를 겹쳐 칠해(층별 채색) 높을수록 짙고, 고리마다 먹선을 긋는다
    const CT = inoContours(M);
    if (CT) {
      yield; const LP = []; for (const L of CT) { const p = ringsOf(L.rings); LP.push(p); c.fillStyle = L.fill; c.fill(p, 'evenodd'); yield; }
      c.lineJoin = 'round';
      for (let i = 0; i < CT.length; i++) { const idx = i % 2 === 1; c.strokeStyle = 'rgba(112,96,62,.13)'; c.lineWidth = 0.6 * clamp(Math.sqrt(V.s), 0.8, 1.5); c.stroke(LP[i]); yield; }
    }
    // 산줄기: 먹선과 톱니는 눈이 아파 쓰지 않는다. 큰 줄기만 넓고 옅은 붓자국을 겹쳐 은은한 음영으로 남긴다
    const rf = clamp((9 - V.s) / 5, 0, 1); // 크게 당기면 등고선 채색만으로 충분하고, 격자에서 뽑은 줄기가 각져 보이므로 거둔다
    if (rf > 0 && R.ridges && R.ridges.length) {
      yield; c.save(); c.lineJoin = c.lineCap = 'round'; c.setLineDash([]);
      for (const lv of [2, 3]) {
        if (lv === 2 && V.s < 0.9) continue;
        const p = new Path2D(); for (const r of R.ridges) if (r.c === lv) putPath(p, r.p, false); yield;
        const w = (lv === 3 ? 5.5 : 3.6) * clamp(V.s, 0.7, 3.2);
        for (const f of [1, 0.66, 0.36]) { c.strokeStyle = `rgba(96,104,66,${(lv === 3 ? 0.085 : 0.06) * rf})`; c.lineWidth = w * f; c.stroke(p); yield; }
      }
      c.restore();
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
    // 지도 끝에서 잘린 땅에는 해안선을 긋지 않는다
    c.save(); { const e = 1.2 * V.s; c.beginPath(); c.rect(V.ox + e, V.oy + e, M.gw * M.cs * V.s - 2 * e, M.gh * M.cs * V.s - 2 * e); c.clip(); }
    c.strokeStyle = 'rgba(45,40,32,.85)'; c.lineWidth = clamp(0.9 * k, 0.8, 1.6); c.stroke(land);
    c.strokeStyle = 'rgba(90,85,70,.45)'; c.setLineDash([3, 3]); c.lineWidth = 0.8; c.beginPath(); for (const r of M.neutral_) putPath(c, r, true); c.stroke(); c.setLineDash([]); c.restore();
    yield;
    // 7) 강: 쪽빛 두 줄
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const cls of [1, 2]) {
      if (cls === 1 && V.s < 0.6 && M.cs > 5) continue;
      c.strokeStyle = 'rgba(88,130,150,.85)'; c.lineWidth = (cls === 2 ? 2.2 : 1.1) * clamp(V.s, 0.7, 1.8); c.beginPath(); for (const r of M.rivers_) if (r.c === cls) putPath(c, r.p, false); c.stroke();
      if (cls === 2 && V.s > 1.1) { c.strokeStyle = 'rgba(215,228,226,.85)'; c.lineWidth = 0.9 * clamp(V.s, 0.7, 1.8); c.beginPath(); for (const r of M.rivers_) if (r.c === 2) putPath(c, r.p, false); c.stroke(); }
    }
    yield;
    // 8) 길: 큰길은 밝은 테를 두른 황토빛 붉은 선, 작은 길은 가늘고 옅은 흙빛 선, 뱃길은 점선.
    //    10리 눈금은 철길처럼 보이고 눈이 어지러워 긋지 않는다
    {
      const k2 = clamp(V.s, 0.7, 2.2), way = cls => { const p = new Path2D(); for (const r of M.roads_) if (r.c === cls) putPath(p, softWay(r.p), false); return p; };
      c.save(); c.lineJoin = c.lineCap = 'round'; c.setLineDash([]);
      if (V.s > 0.55) { c.strokeStyle = `rgba(140,98,62,${clamp(0.3 + V.s * 0.16, 0.3, 0.66)})`; c.lineWidth = 0.85 * k2; c.stroke(way(1)); yield; }
      const big = way(2); c.strokeStyle = 'rgba(250,243,222,.72)'; c.lineWidth = 3.1 * k2; c.stroke(big);
      c.strokeStyle = 'rgba(168,74,48,.82)'; c.lineWidth = 1.45 * k2; c.stroke(big); yield;
      c.lineCap = 'butt'; c.setLineDash([4, 4]); c.strokeStyle = 'rgba(70,108,128,.75)'; c.lineWidth = 1.1 * k2; c.stroke(way(3)); c.restore();
    }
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
    // 산길·고개: 길 위에 덧그린다
    const rel = V.s / V.minS;
    if (!lite && rel >= 3.5) {
      const seg = L => { const p = new Path2D(); for (let i = 0; i < L.length; i += 4) { const x1 = L[i] * V.s + V.ox, y1 = L[i + 1] * V.s + V.oy, x2 = L[i + 2] * V.s + V.ox, y2 = L[i + 3] * V.s + V.oy; if (Math.max(x1, x2) < -9 || Math.min(x1, x2) > V.w + 9 || Math.max(y1, y2) < -9 || Math.min(y1, y2) > V.h + 9) continue; p.moveTo(x1, y1); p.lineTo(x2, y2); } return p; };
      yield; c.save(); c.globalAlpha = 0.85 * clamp((rel - 3.5) / 2, 0, 1); c.lineCap = 'butt';
      c.strokeStyle = 'rgba(122,84,44,.55)'; c.lineWidth = 1.3; c.setLineDash([2, 4]); c.stroke(seg(M.hill));
      c.strokeStyle = 'rgba(120,52,32,.75)'; c.lineWidth = 2; c.setLineDash([4, 3]); c.stroke(seg(M.pass)); c.restore();
    }
  }
  return { steps };
  }
  /* 대동여지도 화풍 바탕 (build/ino.js 에서 갈라져 나온 회전 사령부용): 판을 나누어 그리고 화면 둘레만 추린다 */
  /* ---------------- 김정호 「대동여지도」 화풍 ----------------
     종이(와시) 바탕, 해안을 따라 번지는 쪽빛, 녹청으로 칠한 산, 붉은 측량선(대로),
     바다의 방위반과 16방위선, 한양을 중도(中度)로 삼은 경위선, 천측점 별표, 표제 상자 */
  const MINCHO = "'Noto Serif KR', 'Nanum Myeongjo', 'Batang', serif";
  const inoHash = i => { let h = (i * 2654435761) >>> 0; h ^= h >>> 15; return (h & 1023) / 1023; };
  const ZODIAC = '子丑寅卯辰巳午未申酉戌亥';
  const KNUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const knum = n => n <= 10 ? KNUM[n] : n < 20 ? '十' + KNUM[n - 10] : KNUM[Math.floor(n / 10)] + '十' + KNUM[n % 10];
  function vText(c, txt, x, y, fs, gap) { // 세로쓰기
    const chs = [...txt]; const h = chs.length * fs * (gap || 1.08); let yy = y - h / 2 + fs / 2;
    for (const ch of chs) { c.fillText(ch, x, yy); yy += fs * (gap || 1.08); }
  }
  // 바탕의 글씨와 표: 화면 쪽에서 얹는다 (웹 글꼴이 워커에는 없다)
  function baseLabels(c) {
    const M = G.M, R = M.raw, pj = R.proj, LL = (lon, lat) => toS((lon - pj.lon0) * pj.kx * Math.cos(lat * Math.PI / 180) - pj.x0, (pj.lat1 - lat) * R.ky), rel = V.s / V.minS;
    c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); drawRoadKinds(c, rel); drawCities(c, rel);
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
        c.fillStyle = 'rgba(246,236,214,.95)'; c.font = `700 ${ss * 0.38}px ${MINCHO}`; c.fillText('古山', -fs * 0.95 + ss / 2, -bh / 2 + fs * 0.45 + ss * 0.3); c.fillText('子印', -fs * 0.95 + ss / 2, -bh / 2 + fs * 0.45 + ss * 0.72);
        c.restore();
      }
    }
  }
  // 화면 가장자리의 경위도 이름 (판과 함께 밀리지 않도록 위층에 그린다)
  function drawGrat(c) {
    const R = G.M.raw, pj = R.proj, D2R = Math.PI / 180, [la0, la1] = R.grat.lat, [lo0, lo1] = R.grat.lon, latT = Math.min(R.bbox[3] + 0.3, pj.lat1 - toW(0, 6)[1] / R.ky);
    c.save(); c.font = `500 ${clamp(11 * Math.sqrt(V.s), 10, 15)}px ${MINCHO}`; c.fillStyle = 'rgba(70,55,40,.72)'; c.textAlign = 'center'; c.textBaseline = 'top';
    for (let d = Math.ceil(lo0 - pj.lon0); d <= Math.floor(lo1 - pj.lon0); d++) { const x = (d * pj.kx * Math.cos(latT * D2R) - pj.x0) * V.s + V.ox; if (x > 30 && x < V.w - 30) c.fillText(d === 0 ? '漢陽 中度' : (d < 0 ? '西' : '東') + knum(Math.abs(d)) + '度', x, 6); }
    c.textAlign = 'left'; c.textBaseline = 'middle';
    for (let lat = la0; lat <= la1; lat++) { const y = (pj.lat1 - lat) * R.ky * V.s + V.oy; if (y > 24 && y < V.h - 10) c.fillText('北' + knum(lat) + '度', 8, y - 8); }
    c.restore();
  }

  /* ---------------- 바탕 판 ----------------
     화면보다 넓게 그려 둔 판을 CSS 변환으로 밀고 늘린다. 끌거나 확대하는 동안 화면 쪽은 바탕을 칠하지 않는다.
     새 판은 워커가 CPU 로 칠해 그림 한 장으로 보내 오고, 화면 쪽은 받아 글씨만 얹어 바꿔 끼운다.
     아래에 전도 한 장을 깔아 빈 곳이 보이지 않게 한다. 워커를 못 쓰면 프레임마다 조금씩 직접 칠한다 */
  const BASE = { full: null, front: null, back: null, job: null, got: null, s: 0, tS: 0, dirty: true, map: null, n: 0 };
  const PXMAX = 14e6;
  function mkPlate(z) { const cv = document.createElement('canvas'); cv.style.zIndex = z; $('cvBase').appendChild(cv); return { cv, c: cv.getContext('2d'), v: null }; }
  function sizePlate(P, v) { const w = Math.round(v.w * v.dpr), h = Math.round(v.h * v.dpr); if (P.cv.width !== w || P.cv.height !== h) { P.cv.width = w; P.cv.height = h; } P.cv.style.width = v.w + 'px'; P.cv.style.height = v.h + 'px'; P.v = v; P.c.setTransform(1, 0, 0, 1, 0, 0); }
  function placePlate(P) { P.cv.style.visibility = P.v ? '' : 'hidden'; if (!P.v) return; const k = V.s / P.v.s; setTf(P.cv, Math.abs(k - 1) < 1e-6 ? `translate(${Math.round((V.ox - P.v.ox) * V.dpr) / V.dpr}px,${Math.round((V.oy - P.v.oy) * V.dpr) / V.dpr}px)` : `translate(${V.ox - P.v.ox * k}px,${V.oy - P.v.oy * k}px) scale(${k})`); }
  // 판이 화면을 얼마나 넉넉히 덮는가 (화면 px, 음수면 빈 곳이 있다)
  function spare(P) { if (!P || !P.v) return -1e9; const k = V.s / P.v.s, x = V.ox - P.v.ox * k, y = V.oy - P.v.oy * k; return Math.min(-x, -y, x + P.v.w * k - V.w, y + P.v.h * k - V.h); }
  function margin() { let m = 0.32; while (m > 0.14 && V.w * V.h * V.dpr * V.dpr * (1 + 2 * m) ** 2 > PXMAX) m -= 0.02; return m; }
  function withView(v, fn) { const o = { ...V }; Object.assign(V, v); try { return fn(); } finally { Object.assign(V, o); } }

  /* 워커: 칠하는 함수(INKER)를 소스째 싣는다. 걸음 사이마다 새 부탁을 확인해 낡은 판은 버린다 */
  function inkerLoop() {
    const mk = (w, h) => new OffscreenCanvas(w, h), I = INKER(mk), Q = []; let M = null, terr = null, cv = null, busy = false; const ch = new MessageChannel(), rest = () => new Promise(r => { ch.port1.onmessage = r; ch.port2.postMessage(0); });
    async function run() {
      if (busy) return; busy = true;
      while (Q.length) {
        const J = Q[0], w = Math.round(J.v.w * J.v.dpr), h = Math.round(J.v.h * J.v.dpr);
        // CPU 로 칠한다: GPU 는 화면을 미는 일만 하게 둔다
        if (!cv || cv.width !== w || cv.height !== h) cv = mk(w, h); const c = cv.getContext('2d', { willReadFrequently: true }); if (c.reset) c.reset(); else { cv = mk(w, h); }
        const it = I.steps(cv.getContext('2d', { willReadFrequently: true }), J.v, M, terr, J.lite); let ok = false;
        while (Q[0] === J) { if (it.next().done) { ok = true; break; } await rest(); }
        if (ok) { Q.shift(); const b = cv.transferToImageBitmap(); postMessage({ n: J.n, b }, [b]); }
      }
      busy = false;
    }
    onmessage = e => {
      const d = e.data; if (d.M) { M = d.M; terr = mk(d.terr.width, d.terr.height); terr.getContext('2d').putImageData(d.terr, 0, 0); Q.length = 0; return; }
      if (d.lite) { for (let i = Q.length; i--;) if (Q[i].lite) Q.splice(i, 1); Q.push(d); } else { for (let i = Q.length; i--;) if (!Q[i].lite) Q.splice(i, 1); if (d.v) Q.unshift(d); } run().catch(x => postMessage({ err: String(x && x.message || x) }));
    };
  }
  function inkWorker() {
    if (BASE.w !== undefined) return BASE.w; BASE.w = null;
    try {
      if (typeof OffscreenCanvas === 'undefined' || !new OffscreenCanvas(1, 1).getContext('2d')) return null;
      const w = new Worker(URL.createObjectURL(new Blob([`'use strict';${INKER};(${inkerLoop})();`], { type: 'text/javascript' })));
      const fail = () => { w.terminate(); BASE.w = null; BASE.map = null; BASE.job = null; BASE.dirty = true; }; // 직접 칠하기로 넘어간다
      w.onmessage = e => { const { n, b, err } = e.data; if (err) { fail(); return; } if (BASE.fj && BASE.fj.n === n) { BASE.fj = null; const P = BASE.full; sizePlate(P, BASE.fv); P.c.drawImage(b, 0, 0); b.close(); } else if (BASE.job && BASE.job.n === n) BASE.job.b = b; else b.close(); };
      w.onerror = e => { e.preventDefault(); fail(); };
      BASE.w = w;
    } catch (e) { BASE.w = null; }
    return BASE.w;
  }
  function inkMap() { // 칠하는 데 쓰는 자료만 추린다
    const M = G.M, R = M.raw, K = roadKinds(); let ct = R.contours; if (typeof ct === 'string') ct = MAPDATA[ct] && MAPDATA[ct].contours;
    return { land_: M.land_, lakes_: M.lakes_, neutral_: M.neutral_, rivers_: M.rivers_, roads_: M.roads_, rails_: M.rails_, cs: M.cs, gw: M.gw, gh: M.gh, hill: K.hill, pass: K.pass, raw: { proj: R.proj, grat: R.grat, bbox: R.bbox, ky: R.ky, compass: R.compass, contours: ct, clevels: R.clevels, marsh: R.marsh, ridges: M._rd || (M._rd = (R.ridges || []).map(a => ({ c: a[0], p: Float32Array.from(a.slice(1), v => v / 10) }))), fortRings: R.fortRings } };
  }
  const mkCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let INK = null; // 워커가 없을 때 직접 칠하는 쪽
  function newJob() {
    const m = margin(), mx = Math.round(V.w * m), my = Math.round(V.h * m), w = V.w + 2 * mx, h = V.h + 2 * my, vx = clamp(BASE.vx || 0, -1, 1), vy = clamp(BASE.vy || 0, -1, 1);
    // 끌고 있는 쪽으로 판을 조금 치우쳐 놓는다
    const v = { s: V.s, minS: V.minS, ox: V.ox + mx + Math.round(vx * mx * 0.45), oy: V.oy + my + Math.round(vy * my * 0.45), w, h, dpr: Math.min(V.dpr, Math.sqrt(PXMAX / (w * h))) };
    BASE.stale = false; BASE.job = { v, n: ++BASE.n, t: performance.now() };
    // 배율이 바뀌었으면 거친 판(고해상도 화면에서 화소 1/4)을 먼저 받아 끼우고 이어서 정밀한 판을 받는다
    if (BASE.w && v.dpr > 1.2 && (!BASE.front.v || BASE.front.v.s !== v.s)) { BASE.job.draft = true; v.dpr = Math.max(1, v.dpr / 2); } if (BASE.w) BASE.w.postMessage({ n: BASE.n, v });
    else { sizePlate(BASE.back, v); BASE.back.c.reset && BASE.back.c.reset(); BASE.job.it = INK.steps(BASE.back.c, v, BASE.M, TEX.terr, false); }
  }
  function dropJob() { const J = BASE.job; if (!J) return; if (J.b) J.b.close(); BASE.job = null; if (BASE.w) BASE.w.postMessage({}); }
  // 글꼴이 늦게 닿으면 바탕의 글씨를 뒤에서 다시 얹는다
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { BASE.stale = true; });
  function resetBase() { BASE.dirty = true; }
  function baseTick(ts) {
    if (!BASE.back) { BASE.back = mkPlate(0); BASE.full = mkPlate(1); BASE.front = mkPlate(2); }
    if (BASE.dirty) {
      BASE.dirty = false; dropJob(); const M = G.M, W = inkWorker();
      if (BASE.map !== M) { BASE.map = M; BASE.front.v = BASE.back.v = BASE.full.v = null; BASE.M = inkMap(); if (W) W.postMessage({ M: BASE.M, terr: TEX.terr.getContext('2d').getImageData(0, 0, TEX.terr.width, TEX.terr.height) }); else INK = INKER(mkCv); }
      const px = 400, w = Math.ceil(M.W * V.minS + 2 * px), h = Math.ceil(M.H * V.minS + 2 * px), v = BASE.fv = { s: V.minS, minS: V.minS, ox: px, oy: px, w, h, dpr: Math.min(1, Math.sqrt(4e6 / (w * h))) };
      if (W) { BASE.fj = { n: ++BASE.n }; W.postMessage({ n: BASE.n, v, lite: true }); } else { sizePlate(BASE.full, v); for (const _ of INK.steps(BASE.full.c, v, BASE.M, TEX.terr, true)); }
      BASE.stale = true;
    }
    if (BASE.s !== V.s) { BASE.s = V.s; BASE.tS = ts; }
    const dt = Math.max(1, ts - (BASE.t || ts)); if (BASE.t) { const q = Math.min(1, dt / 120); BASE.vx = (BASE.vx || 0) * (1 - q) + q * (V.ox - BASE.lx) / dt; BASE.vy = (BASE.vy || 0) * (1 - q) + q * (V.oy - BASE.ly) / dt; } BASE.t = ts; BASE.lx = V.ox; BASE.ly = V.oy;
    const F = BASE.front, calmZ = ts - BASE.tS > 90, sp = spare(F), first = !F.v, J = BASE.job;
    if (J && calmZ && J.v.s !== V.s) dropJob();
    if (!BASE.job) {
      const k = F.v ? V.s / F.v.s : 0, room = Math.min(V.w, V.h) * margin() * 0.5;
      // 확대하는 가운데는 워커가 있을 때만, 배율이 꽤 벌어졌을 때 중간 판을 부탁한다
      if (first || (calmZ && (BASE.stale || F.rough || F.v.s !== V.s)) || (F.v.s === V.s && sp < room && spareGain(F, room)) || (BASE.w && !calmZ && ts - (BASE.tJ || 0) > 260 && (k > 1.8 || k < 0.6))) newJob();
    } else if (J.it) { // 직접 칠하기: 확대하는 동안은 쉰다
      if (calmZ || first) { const t = performance.now(), ms = first ? 1e9 : 4; let n = 0; do { if (J.it.next().done) { J.it = null; J.ink = true; break; } } while (++n < (first ? 1e9 : 2) && performance.now() - t < ms); }
    } else if (J.b) { // 받은 그림을 뒤판에 깔고, 다음 프레임에 글씨를 얹어 바꿔 끼운다
      sizePlate(BASE.back, J.v); BASE.back.c.drawImage(J.b, 0, 0, BASE.back.cv.width, BASE.back.cv.height); J.b.close(); J.b = null; J.ink = true;
    } else if (J.ink) {
      const P = BASE.back; withView(J.v, () => baseLabels(P.c)); BASE.job = null; P.rough = J.draft; BASE.back = F; BASE.front = P; F.cv.style.zIndex = 0; P.cv.style.zIndex = 2; (BASE.ms = BASE.ms || []).push([J.draft ? '거친' : '정밀', Math.round(performance.now() - J.t), Math.round(ts - BASE.tS)]);
    }
    if (BASE.job) BASE.tJ = ts;
    placePlate(BASE.full); placePlate(BASE.front); placePlate(BASE.back);
  }
  // 다시 그리면 정말 넉넉해지는가 (가운데로 옮길 만큼 움직였을 때만)
  function spareGain(P, room) { return Math.hypot(V.ox + (P.v.w - V.w) / 2 - P.v.ox, V.oy + (P.v.h - V.h) / 2 - P.v.oy) > room * 0.5; }
  UI.base = BASE;
