/* ===== tactic.js ===== */
'use strict';
/* ============================================================
   회전 직접 지휘: 전역 지도의 회전 하나를 전술 전장으로 펼친다
   단위는 미터와 초. 부대(대)는 군세의 병종을 나눈 것이다
   ============================================================ */
const TAC = (() => {
  const { clamp, hyp } = SIM;
  const CELL = 20;                 // 지형 격자 (m)
  const DT = 0.5;                  // 모의 한 걸음 (초)
  const FIRE = 1.25e-4, MEL = 4.6e-4;
  // 병종별 사거리 (m)
  const RANGE = { gun: 170, bow: 150, can: 520, rifle: 280, old: 140, art: 950, inf: 380, sat: 210, sword: 150 };
  const ARTR = { bak: 950, mei: 1250, sen: 520 };
  const TB = { 0: 1, 1: 1.12, 2: 1.1, 3: 1.22, 4: 1.38, 5: 1.12, 6: 1, 7: 1.45 };

  const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b); };
  const ang = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  /* ---------------- 지형 ---------------- */
  function noise2(rng, gw, gh, step) {
    // 값 잡음: step 칸마다 난수, 그 사이는 부드럽게
    const nx = Math.ceil(gw / step) + 2, ny = Math.ceil(gh / step) + 2, v = new Float32Array(nx * ny);
    for (let i = 0; i < v.length; i++) v[i] = rng();
    const out = new Float32Array(gw * gh), sm = t => t * t * (3 - 2 * t);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const fx = x / step, fy = y / step, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
      const a = v[iy * nx + ix], b = v[iy * nx + ix + 1], c = v[(iy + 1) * nx + ix], d = v[(iy + 1) * nx + ix + 1];
      out[y * gw + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
    return out;
  }
  // 전역 지도의 둘레 지형을 표본으로 삼아 전장을 짓는다. 위쪽이 적, 아래쪽이 아군
  function genTerrain(G, B, W, H, rng, theta) {
    const M = G.M, gw = Math.ceil(W / CELL), gh = Math.ceil(H / CELL), n = gw * gh;
    const T = { W, H, gw, gh, h: new Float32Array(n), cov: new Uint8Array(n), wat: new Uint8Array(n), ford: new Uint8Array(n), road: new Uint8Array(n), base: 0 };
    const tr0 = M.terr(B.x, B.y);
    // 표본: 전장 둘레 ±7km 를 7×5 점으로 (전장 쪽으로 눌러 담는다)
    const SX = 7, SY = 5, smp = [];
    const ca = Math.cos(theta), sa = Math.sin(theta);
    for (let j = 0; j < SY; j++) for (let i = 0; i < SX; i++) {
      const lx = (i / (SX - 1) - 0.5) * 14, ly = (j / (SY - 1) - 0.5) * 10; // km, 로컬 (y 아래 = 아군 쪽)
      // 로컬 위(-y)가 적 방향(theta)이 되도록 돌린다
      const fx = -ly, fy = lx; // 앞(적 쪽) 성분, 오른쪽 성분
      const X = B.x + fx * ca - fy * sa, Y = B.y + fx * sa + fy * ca;
      const t = (X >= 0 && Y >= 0 && X < M.W && Y < M.H) ? M.terr(X, Y) : { t: 0, river: false, water: true };
      smp.push(t);
    }
    const at = (x, y, f) => { // 표본 보간
      const fx = clamp(x / W * (SX - 1), 0, SX - 1.001), fy = clamp(y / H * (SY - 1), 0, SY - 1.001), ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const g = (i, j) => f(smp[j * SX + i]);
      return (g(ix, iy) * (1 - tx) + g(ix + 1, iy) * tx) * (1 - ty) + (g(ix, iy + 1) * (1 - tx) + g(ix + 1, iy + 1) * tx) * ty;
    };
    const AMP = { 0: 10, 1: 18, 2: 3, 3: 38, 4: 85, 5: 8, 6: 4, 7: 60 }, FOR = { 0: 0.12, 1: 0.55, 2: 0.05, 3: 0.25, 4: 0.45, 5: 0.08, 6: 0.02, 7: 0.4 };
    const n1 = noise2(rng, gw, gh, 14), n2 = noise2(rng, gw, gh, 6), n3 = noise2(rng, gw, gh, 9), n4 = noise2(rng, gw, gh, 4);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = y * gw + x, px = x * CELL, py = y * CELL;
      const amp = at(px, py, s => s.water ? 0 : AMP[s.t] || 10);
      let h = amp * (n1[i] * 0.75 + n2[i] * 0.35);
      // 양 진영 배치 자리는 조금 평평하게 (배치가 엉키지 않게)
      T.h[i] = h;
      const fr = at(px, py, s => s.water ? 0 : FOR[s.t] || 0.1);
      if (n3[i] < fr * 0.9 && n4[i] > 0.25) T.cov[i] = 1;                 // 숲
      const mr = at(px, py, s => s.t === 2 ? 0.45 : 0);
      if (mr > 0 && n4[i] < mr * 0.8 && T.cov[i] === 0) T.cov[i] = 3;      // 습지
      const sea = at(px, py, s => s.water ? 1 : 0);
      if (sea > 0.55) { T.wat[i] = 2; T.cov[i] = 0; T.h[i] = 0; }          // 바다·호수
    }
    // 길목: 좌우를 산으로 막는다
    if (B.pass) for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const u = Math.abs(x / gw - 0.5); if (u > 0.2) T.h[y * gw + x] += (u - 0.2) * 420 * (0.7 + 0.6 * n2[y * gw + x]); }
    // 마을
    const vil = tr0.t === 5 ? 4 : 1 + (rng() < 0.6 ? 1 : 0);
    for (let k = 0; k < vil; k++) {
      const cx = (0.2 + rng() * 0.6) * gw, cy = (0.32 + rng() * 0.36) * gh, r = 3 + rng() * 3;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r * 1.4); x <= cx + r * 1.4; x++) {
        if (x < 0 || y < 0 || x >= gw || y >= gh) continue; const i = y * gw + x; if (T.wat[i]) continue;
        if (hyp((x - cx) / 1.4, y - cy) < r * (0.7 + 0.3 * n2[i])) T.cov[i] = 2;
      }
    }
    // 강: 전장을 가로지르고 여울 두 곳
    if (tr0.river || smp.filter(s => s.river).length >= 3) {
      let y0 = (0.42 + rng() * 0.16) * H; const pts = [];
      for (let x = -CELL; x <= W + CELL; x += CELL * 3) { y0 += (rng() - 0.5) * 50; pts.push([x, clamp(y0, H * 0.35, H * 0.65)]); }
      T.river = pts;
      const fords = [0.25 + rng() * 0.15, 0.6 + rng() * 0.15].map(f => f * W);
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const px = x * CELL + CELL / 2, py = y * CELL + CELL / 2, k = Math.min(pts.length - 1, Math.max(0, Math.round((px + CELL) / (CELL * 3))));
        const ry = pts[k][1];
        if (Math.abs(py - ry) < 22) { const i = y * gw + x; T.wat[i] = 1; T.cov[i] = 0; T.h[i] = Math.min(T.h[i], 2); if (fords.some(f => Math.abs(px - f) < 45)) T.ford[i] = 1; }
      }
      T.fords = fords;
    }
    // 길: 아래 가운데에서 위 가운데로, 낮은 데를 따라
    let rx = W * (0.4 + rng() * 0.2); T.roadPts = [];
    for (let y = H; y >= 0; y -= CELL * 2) {
      let best = rx, bh = Infinity; for (const dx of [-40, -20, 0, 20, 40]) { const x = clamp(rx + dx, W * 0.15, W * 0.85); const hh = hAt(T, x, y) + Math.abs(x - W / 2) * 0.02 + (watAt(T, x, y) === 2 ? 999 : 0); if (hh < bh) { bh = hh; best = x; } }
      rx = best; T.roadPts.push([rx, y]);
      const gx = Math.floor(rx / CELL), gy = Math.floor(y / CELL); if (gx >= 0 && gy >= 0 && gx < gw && gy < gh) { T.road[gy * gw + gx] = 1; if (T.wat[gy * gw + gx] === 1) T.ford[gy * gw + gx] = 1; }
    }
    // 바닥 높이
    let mn = Infinity; for (let i = 0; i < n; i++) if (!T.wat[i]) mn = Math.min(mn, T.h[i]); if (!isFinite(mn)) mn = 0;
    for (let i = 0; i < n; i++) T.h[i] = Math.max(0, T.h[i] - mn);
    T.terr = tr0.t;
    return T;
  }
  const cIdx = (T, x, y) => clamp(Math.floor(y / CELL), 0, T.gh - 1) * T.gw + clamp(Math.floor(x / CELL), 0, T.gw - 1);
  function hAt(T, x, y) {
    const fx = clamp(x / CELL - 0.5, 0, T.gw - 1.001), fy = clamp(y / CELL - 0.5, 0, T.gh - 1.001), ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, gw = T.gw, h = T.h;
    return (h[iy * gw + ix] * (1 - tx) + h[iy * gw + ix + 1] * tx) * (1 - ty) + (h[(iy + 1) * gw + ix] * (1 - tx) + h[(iy + 1) * gw + ix + 1] * tx) * ty;
  }
  const covAt = (T, x, y) => T.cov[cIdx(T, x, y)];
  const watAt = (T, x, y) => { const i = cIdx(T, x, y); return T.wat[i] && !T.ford[i] ? T.wat[i] : 0; };
  const COVNM = ['들', '숲', '마을', '습지'];

  /* ---------------- 부대 ---------------- */
  function clsOf(t) { return t.p ? 'cav' : t.sg ? 'art' : t.f >= 0.5 ? 'shot' : 'inf'; }
  function makeUnits(G, B, armies, side, Tc) {
    const U = G.ut, tot = armies.reduce((t, a) => t + SIM.menOf(a), 0);
    const R = Math.max(300, tot / 15), out = [];
    for (const a of armies) {
      const keys = Object.keys(a.units).filter(k => U[k] && a.units[k] >= 40).sort((x, y) => a.units[y] - a.units[x]);
      let first = true;
      for (const k of keys) {
        const n = a.units[k], cnt = Math.max(1, Math.round(n / R)), t = U[k], cls = clsOf(t);
        for (let i = 0; i < cnt; i++) {
          const men = n / cnt;
          out.push({ id: Tc.nid++, side, aid: a.id, k, t, cls, nm: t.nm, men, men0: men, mor: clamp(a.mor, 10, 100), q: a.q, sk: a.sk, fat: a.fat * 0.5,
            x: 0, y: 0, dir: 0, tx: null, ty: null, tdir: null, tgt: 0, run: false, st: 'ok', gen: first && i === 0, rng: cls === 'art' ? (ARTR[G.era] || 600) : cls === 'shot' ? (RANGE[k] || 200) : (t.f >= 0.5 ? RANGE[k] || 150 : 0),
            ai: false, eng: 0, fireT: -99, hitT: -99, chargeT: 0, rally: 1, mon: a.mon || '', ldr: a.ldr, anm: a.nm, flash: 0, wd: false, lostR: 0, idleT: 0, hold: false });
          first = false;
        }
      }
    }
    for (const u of out) u.r = clamp(8 + Math.sqrt(u.men) * 1.25, 18, 66);
    return out;
  }
  // 배치: 사격대는 앞줄, 창·검은 둘째 줄, 기마는 양 날개, 포는 뒤
  function deploy(Tc, side, list, zone) {
    const { x0, x1, yF, yB, up } = zone; // up: 적 방향 (-1 위, +1 아래)
    const rows = { shot: [], inf: [], cav: [], art: [] };
    for (const u of list) rows[u.cls].push(u);
    const place = (arr, y, xa, xb) => {
      if (!arr.length) return;
      const tw = arr.reduce((t, u) => t + u.r * 2.3, 0), span = xb - xa, gap = Math.max(0, (span - tw) / (arr.length + 1));
      let x = xa + gap + (tw > span ? (span - tw) / 2 : 0);
      for (const u of arr) { x += u.r * 1.15; u.x = clamp(x, 40, Tc.T.W - 40); u.y = y; u.dir = up < 0 ? -Math.PI / 2 : Math.PI / 2; x += u.r * 1.15 + gap; }
    };
    const cx = (x0 + x1) / 2, half = (x1 - x0) / 2;
    const front = rows.shot.length ? rows.shot : rows.inf, second = rows.shot.length ? rows.inf : [];
    place(front, yF, cx - half * 0.72, cx + half * 0.72);
    place(second, yF - up * 95, cx - half * 0.72, cx + half * 0.72);
    const cl = rows.cav.filter((_, i) => i % 2 === 0), cr = rows.cav.filter((_, i) => i % 2 === 1);
    place(cl, yF - up * 50, x0, cx - half * 0.72);
    place(cr, yF - up * 50, cx + half * 0.72, x1);
    place(rows.art, yB, cx - half * 0.5, cx + half * 0.5);
    for (const u of list) { u.tx = null; u.ty = null; u.hx = u.x; u.hy = u.y; u.hdir = u.dir; }
  }

  /* ---------------- 전장 만들기 ---------------- */
  function build(G, B, player, o = {}) {
    const ps = player || 1, es = 3 - ps;
    const A = { [ps]: SIM.inBattle(G, B, ps), [es]: SIM.inBattle(G, B, es) };
    const men = s => A[s].reduce((t, a) => t + SIM.menOf(a), 0);
    const tot = men(1) + men(2);
    const W = Math.round(clamp(1900 + tot / 22, 2100, 4400)), H = Math.round(W * 0.68);
    const seed = ((G.seed || 1) * 7919 + B.id * 104729) >>> 0, rng = SIM.rng(seed);
    // 아군 → 적 방향
    const cen = s => { let x = 0, y = 0, n = 0; for (const a of A[s]) { const m = SIM.menOf(a); x += a.x * m; y += a.y * m; n += m; } return n ? [x / n, y / n] : [B.x, B.y]; };
    const [px, py] = cen(ps), [ex, ey] = cen(es);
    const theta = hyp(ex - px, ey - py) > 0.05 ? Math.atan2(ey - py, ex - px) : -Math.PI / 2;
    const T = genTerrain(G, B, W, H, rng, theta);
    const Tc = { G, B, T, W, H, ps, es, rng, nid: 1, t: 0, phase: 'deploy', units: [], fx: [], over: null, armies: A, log: [], hour0: Math.max(6, SIM.hourOf(G) < 6 || SIM.hourOf(G) >= 18 ? 6 : SIM.hourOf(G)), tl: 0, aiT: 0, defT: 0,
      att: B.att || 0, defEdge: B.def || 0, pw: G.pw || null, joinChk: new Set([...A[1], ...A[2]].map(a => a.id)) };
    Tc.tl = Math.min(4, 18 - Tc.hour0) * 3600; if (Tc.tl < 1800) Tc.tl = 3 * 3600; // 해 질 때까지 (밤이면 이튿날 아침부터)
    for (const s of [ps, es]) {
      const list = makeUnits(G, B, A[s], s, Tc);
      const near = s === ps;
      deploy(Tc, s, list, near ? { x0: W * 0.12, x1: W * 0.88, yF: H * 0.76, yB: H * 0.9, up: -1 } : { x0: W * 0.12, x1: W * 0.88, yF: H * 0.24, yB: H * 0.1, up: 1 });
      for (const u of list) { const a = G.A.get(u.aid); u.ai = s !== ps || !o.cmdOK || !o.cmdOK(a); }
      Tc.units.push(...list);
    }
    // 물 위에 놓인 부대는 뭍으로
    for (const u of Tc.units) for (let k = 0; k < 40 && watAt(T, u.x, u.y); k++) { u.y += u.side === ps ? -15 : 15; u.hy = u.y; }
    Tc.zone = { [ps]: [H * 0.62, H - 20], [es]: [20, H * 0.38] };
    Tc.men0 = { 1: men(1), 2: men(2) };
    return Tc;
  }

  /* ---------------- 모의 ---------------- */
  const live = u => u.st === 'ok';
  const onMap = u => u.st === 'ok' || u.st === 'rout';
  function speedOf(Tc, u) {
    const T = Tc.T, c = covAt(T, u.x, u.y), w = T.wat[cIdx(T, u.x, u.y)];
    let v = u.cls === 'cav' ? (u.run || u.st === 'rout' ? 5.2 : 2.6) : u.cls === 'art' ? 0.75 : (u.run || u.st === 'rout' ? 2.3 : 1.25);
    if (c === 1) v *= u.cls === 'cav' ? 0.5 : 0.7; else if (c === 3) v *= 0.45; else if (c === 2) v *= 0.85;
    if (w === 1) v *= T.ford[cIdx(T, u.x, u.y)] ? 0.55 : 0.2;
    if (T.road[cIdx(T, u.x, u.y)]) v *= 1.1;
    v *= 1 - clamp(u.fat - 40, 0, 60) / 150;
    return v;
  }
  const byId = (Tc, id) => Tc.units.find(u => u.id === id);
  function nearestFoe(Tc, u, f) { let b = null, bd = Infinity; for (const v of Tc.units) if (v.side !== u.side && live(v) && (!f || f(v))) { const d = hyp(v.x - u.x, v.y - u.y); if (d < bd) { bd = d; b = v; } } return b; }
  // 공격 방향이 정면·측면·배후인지
  function flankK(att, def) {
    const a = Math.abs(ang(Math.atan2(att.y - def.y, att.x - def.x) - def.dir));
    return a < Math.PI / 3 ? 1 : a < Math.PI * 2 / 3 ? 1.5 : 2.2;
  }
  function pwOf(Tc, u) { return Tc.pw ? (Tc.pw[u.side] || 1) : 1; }
  function step(Tc) {
    if (Tc.over) return;
    Tc.t += DT; const t = Tc.t, T = Tc.T, U = Tc.units;
    // 1. 움직임
    for (const u of U) {
      if (u.st === 'gone' || u.st === 'dead') continue;
      u.flash = Math.max(0, u.flash - DT);
      if (u.st === 'rout' || u.wd) {
        // 자기 쪽 가장자리로 달아난다
        const home = u.side === Tc.ps ? T.H + 60 : -60; const foe = nearestFoe(Tc, u);
        let dx = 0, dy = home - u.y; if (foe && hyp(foe.x - u.x, foe.y - u.y) < 300) { dx += (u.x - foe.x) * 0.6; dy += (u.y - foe.y) * 0.3; }
        const d = hyp(dx, dy) || 1, v = speedOf(Tc, { ...u, run: true }) * (u.wd && u.st !== 'rout' ? 0.9 : 1.05);
        u.x += dx / d * v * DT; u.y += dy / d * v * DT; u.dir = Math.atan2(dy, dx);
        u.x = clamp(u.x, 5, T.W - 5);
        if (u.y < -30 || u.y > T.H + 30) { u.goneRout = u.st === 'rout'; u.st = 'gone'; continue; }
        // 패주 중 회복
        if (u.st === 'rout' && !u.wd) {
          const near = foe ? hyp(foe.x - u.x, foe.y - u.y) : 9999;
          if (near > 350) { u.calm = (u.calm || 0) + DT; u.mor = Math.min(60, u.mor + 0.18 * DT); } else u.calm = 0;
          if (u.calm > 40 && u.mor >= 42 && u.rally > 0 && u.men > u.men0 * 0.25) { u.st = 'ok'; u.rally--; u.calm = 0; u.tx = null; u.tgt = 0; u.flash = 1.5; Tc.log.push({ t, msg: `${u.ldr}의 ${josa(u.nm, '이', '가')} 다시 대오를 갖춥니다` }); }
        }
        continue;
      }
      if (u.eng > 0) { u.idleT = 0; continue; } // 백병 중에는 제자리
      let gx = null, gy = null, face = null;
      const tg = u.tgt ? byId(Tc, u.tgt) : null;
      if (u.tgt && (!tg || !onMap(tg))) u.tgt = 0;
      if (tg && onMap(tg)) {
        const d = hyp(tg.x - u.x, tg.y - u.y);
        if ((u.cls === 'shot' || u.cls === 'art') && u.rng > 0 && d <= u.rng * 0.92) { face = Math.atan2(tg.y - u.y, tg.x - u.x); }
        else { gx = tg.x; gy = tg.y; }
      } else if (u.tx != null) {
        if (hyp(u.tx - u.x, u.ty - u.y) < 4) { u.x = u.tx; u.y = u.ty; u.tx = null; if (u.tdir != null) { face = u.tdir; } u.run = false; }
        else { gx = u.tx; gy = u.ty; }
      }
      if (u.tx == null && u.tdir != null && gx == null) face = u.tdir;
      if (gx != null) {
        const dx = gx - u.x, dy = gy - u.y, d = hyp(dx, dy) || 1;
        const want = Math.atan2(dy, dx); u.dir += clamp(ang(want - u.dir), -0.6 * DT, 0.6 * DT);
        let v = speedOf(Tc, u);
        const nx = u.x + dx / d * Math.min(d, v * DT), ny = u.y + dy / d * Math.min(d, v * DT);
        if (watAt(T, nx, ny) === 2) { u.tx = null; u.tgt = 0; } // 바다
        else { const dh = hAt(T, nx, ny) - hAt(T, u.x, u.y); const slow = dh > 0 ? clamp(1 - dh / (v * DT) * 0.6, 0.35, 1) : 1; u.x += (nx - u.x) * slow; u.y += (ny - u.y) * slow; }
        u.moving = true; u.fat = Math.min(100, u.fat + (u.run ? 0.012 : 0.003) * DT * 10);
        if (u.cls === 'cav' && u.run) u.chargeT = 6; else u.chargeT = Math.max(0, u.chargeT - DT);
      } else {
        u.moving = false; u.chargeT = Math.max(0, u.chargeT - DT); u.fat = Math.max(0, u.fat - 0.02 * DT);
        if (face != null) u.dir += clamp(ang(face - u.dir), -0.8 * DT, 0.8 * DT);
        else if (u.cls === 'shot' || u.cls === 'art') { const f = nearestFoe(Tc, u); if (f && hyp(f.x - u.x, f.y - u.y) < u.rng) u.dir += clamp(ang(Math.atan2(f.y - u.y, f.x - u.x) - u.dir), -0.5 * DT, 0.5 * DT); }
      }
      u.x = clamp(u.x, 10, T.W - 10); u.y = clamp(u.y, 10, T.H - 10);
    }
    // 2. 부딪힘: 같은 편은 밀어내고, 적과는 붙는다
    for (const u of U) u.eng = 0;
    const P = [];
    for (let i = 0; i < U.length; i++) {
      const a = U[i]; if (!onMap(a)) continue;
      for (let j = i + 1; j < U.length; j++) {
        const b = U[j]; if (!onMap(b)) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 0.1, rr = (a.r + b.r) * 0.62;
        if (a.side === b.side) { if (d < rr && live(a) && live(b)) { const push = (rr - d) * 0.25; a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push; } continue; }
        if (d < rr + 6) {
          if (live(a) && live(b)) { P.push([a, b]); a.eng++; b.eng++; }
          else P.push([a, b]); // 패주하는 쪽을 쫓아 친다
          if (d < rr * 0.8 && live(a) && live(b)) { const push = (rr * 0.8 - d) * 0.5; const fa = a.moving && !b.moving ? 1 : b.moving && !a.moving ? 0 : 0.5; a.x -= dx / d * push * fa; a.y -= dy / d * push * fa; b.x += dx / d * push * (1 - fa); b.y += dy / d * push * (1 - fa); }
        }
      }
    }
    // 3. 백병
    const dmg = new Map(), mdm = new Map();
    const hit = (u, L, m) => { dmg.set(u, (dmg.get(u) || 0) + L); mdm.set(u, (mdm.get(u) || 0) + (m || 0)); };
    for (const [a, b] of P) {
      for (const [x, y] of [[a, b], [b, a]]) {
        if (!live(x)) continue;
        if (y.st === 'rout') { hit(y, Math.min(x.men, 500) * (x.cls === 'cav' ? 2.2 : 0.9) * MEL * DT * 1.4, 0); continue; }
        const share = 1 / Math.max(1, x.eng);
        let k = Math.min(x.men, 650) * share * (x.t.s + 0.05) * MEL * DT * x.q * (0.45 + x.mor / 180) * (1 - x.fat / 300) * (1 + 0.06 * (x.sk - 3)) * pwOf(Tc, x);
        const fk = flankK(x, y); k *= fk;
        // 기마 돌격, 창의 대비
        const antiCav = (y.k === 'spear' || (y.cls === 'inf' && y.t.s >= 0.8)) && fk === 1;
        if (x.cls === 'cav') { if (x.chargeT > 0) { k *= antiCav ? 1.1 : 3.0; if (!x.charged) { x.charged = true; hit(y, 0, antiCav ? 3 : 12); y.flash = 0.6; } } else k *= antiCav ? 0.6 : 1; if (covAt(Tc.T, y.x, y.y) === 1) k *= 0.6; }
        if (y.cls === 'cav' && antiCav === false && (x.k === 'spear')) k *= 1.6;
        const dh = hAt(Tc.T, x.x, x.y) - hAt(Tc.T, y.x, y.y); if (dh > 4) k *= 1.2; else if (dh < -4) k *= 0.88;
        if (watAt(Tc.T, x.x, x.y) || Tc.T.wat[cIdx(Tc.T, x.x, x.y)] === 1) k *= 0.65;
        if (covAt(Tc.T, y.x, y.y) === 2) k *= 0.8;
        hit(y, k, fk > 1 ? (fk > 2 ? 0.28 : 0.12) * DT : 0.02 * DT);
        y.hitT = t;
      }
    }
    for (const u of U) if (u.cls === 'cav' && u.eng === 0) u.charged = false;
    // 4. 사격
    for (const u of U) {
      if (!live(u) || u.eng > 0 || u.rng <= 0 || u.wd) continue;
      if (u.moving && u.cls === 'art') continue;
      let tg = u.tgt ? byId(Tc, u.tgt) : null;
      const inArc = v => Math.abs(ang(Math.atan2(v.y - u.y, v.x - u.x) - u.dir)) < (u.cls === 'art' ? 0.6 : 1.2);
      const R = u.rng * (1 + clamp((hAt(Tc.T, u.x, u.y) - 10) / 200, 0, 0.25));
      if (!tg || !onMap(tg) || hyp(tg.x - u.x, tg.y - u.y) > R || !inArc(tg)) {
        tg = null; let bd = R;
        for (const v of U) if (v.side !== u.side && onMap(v) && inArc(v)) { const d = hyp(v.x - u.x, v.y - u.y) - (v.eng > 0 && u.cls !== 'art' ? 40 : 0); if (d < bd) { bd = d; tg = v; } }
      }
      if (!tg) continue;
      // 아군과 붙어 싸우는 적에게는 소총이 덜 쏜다 (아군을 맞힐까 봐)
      const d = hyp(tg.x - u.x, tg.y - u.y), acc = clamp(1.25 - 0.9 * d / R, 0.3, 1.2);
      let k = Math.min(u.men, 1100) * u.t.f * FIRE * DT * acc * u.q * (0.5 + u.mor / 200) * (1 - u.fat / 300) * pwOf(Tc, u) * (u.moving ? 0.4 : 1);
      if (u.cls === 'art') k *= 3.2;
      const c = covAt(Tc.T, tg.x, tg.y); if (c === 1) k *= 0.6; else if (c === 2) k *= 0.5;
      if (tg.eng > 0 && u.cls !== 'art') k *= 0.5;
      if (tg.st === 'rout') k *= 1.2;
      hit(tg, k, (u.cls === 'art' ? 0.05 : 0.02) * DT);
      u.fireT = t; u.shotAt = tg.id;
      if (Tc.rng() < 0.08 * (u.cls === 'art' ? 0.6 : 1)) Tc.fx.push({ k: u.cls === 'art' ? 'boom' : 'shot', x0: u.x, y0: u.y, x1: tg.x + (Tc.rng() - 0.5) * tg.r, y1: tg.y + (Tc.rng() - 0.5) * tg.r, t, side: u.side });
    }
    // 5. 손실과 사기
    for (const [u, L] of dmg) {
      const m0 = u.men; u.men = Math.max(0, u.men - L);
      const frac = L / Math.max(1, m0);
      const genNear = Tc.units.some(g => g.gen && g.side === u.side && live(g) && hyp(g.x - u.x, g.y - u.y) < 320);
      u.mor = Math.max(0, u.mor - (frac * 100 * 2.3 + (mdm.get(u) || 0)) * (genNear ? 0.8 : 1) * (u.q >= 1.2 ? 0.85 : 1));
      if (L > 0) u.hitT = t;
    }
    for (const [u, m] of mdm) if (!dmg.has(u)) u.mor = Math.max(0, u.mor - m);
    for (const u of U) {
      if (!live(u)) continue;
      if (t - u.hitT > 12) { const genNear = Tc.units.some(g => g.gen && g.side === u.side && live(g) && hyp(g.x - u.x, g.y - u.y) < 320); u.mor = Math.min(Math.max(u.mor, 60) , u.mor + (genNear ? 0.12 : 0.05) * DT); }
      const th = u.q >= 1.25 ? 16 : u.q >= 1.05 ? 20 : 24;
      if (u.mor < th || u.men < u.men0 * 0.12 || u.men < 25) routU(Tc, u);
    }
    // 흩날린 연기
    if (Tc.fx.length > 220) Tc.fx.splice(0, Tc.fx.length - 220);
    // 6. 배신·가세 (시나리오), 끝
    if (Tc.phase === 'fight') {
      if (t - Tc.defT >= 1800) { Tc.defT = t; scenHook(Tc); }
      checkEnd(Tc);
    }
  }
  function routU(Tc, u) {
    if (u.st !== 'ok') return;
    u.st = 'rout'; u.tgt = 0; u.tx = null; u.run = true; u.flash = 1.2; u.calm = 0;
    Tc.log.push({ t: Tc.t, msg: `${u.ldr}의 ${u.nm} 무너짐`, side: u.side });
    for (const v of Tc.units) if (v !== u && v.side === u.side && live(v)) { const d = hyp(v.x - u.x, v.y - u.y); if (d < 260) v.mor -= u.gen ? 12 : 6; }
    if (u.gen) { for (const v of Tc.units) if (v.aid === u.aid && live(v)) v.mor -= 12; Tc.log.push({ t: Tc.t, msg: `${u.ldr}의 본진이 무너졌습니다!` }); }
  }
  function scenHook(Tc) {
    const G = Tc.G, B = Tc.B; if (!G.sc.onBattleHour) return;
    const P = [0, 0]; for (const u of Tc.units) if (live(u)) P[u.side - 1] += u.men * (u.t.f + u.t.s) * (0.45 + u.mor / 180);
    const hrs0 = B.hrs; B.hrs = Math.max(B.hrs, 2) + Math.floor(Tc.t / 3600);
    // 전술 전장의 손실이 아직 전역에 반영되지 않았으므로, 지금 병력으로 잠시 맞춘다
    const keep = new Map(); for (const s of [1, 2]) keep.set(s, B.s[s].men0);
    try { G.sc.onBattleHour(G, B, P); } catch (e) { /* 시나리오 오류는 전투를 멈추지 않는다 */ }
    B.hrs = hrs0;
    // 새로 회전에 든 군세 (배신 등)
    for (const s of [1, 2]) for (const id of B.s[s].ids) {
      if (Tc.joinChk.has(id)) continue; const a = G.A.get(id); if (!a || a.dead || a.bat !== B.id) continue;
      Tc.joinChk.add(id);
      const list = makeUnits(G, B, [a], s, Tc);
      // 옆구리에서 나타난다
      const left = Tc.rng() < 0.5, x = left ? 60 : Tc.T.W - 60, y = Tc.T.H * (0.3 + Tc.rng() * 0.4);
      list.forEach((u, i) => { u.x = clamp(x + (left ? 1 : -1) * (i % 3) * 70, 30, Tc.T.W - 30); u.y = clamp(y + Math.floor(i / 3) * 80 - 80, 30, Tc.T.H - 30); u.dir = left ? 0 : Math.PI; u.ai = s !== Tc.ps || !(Tc.cmdOK && Tc.cmdOK(a)); u.flash = 3; });
      Tc.units.push(...list);
      Tc.log.push({ t: Tc.t, msg: `${a.ldr}의 ${a.nm} ${Math.round(SIM.menOf(a)).toLocaleString()}명이 ${Tc.G.sc.sides[s].nm} 편으로 싸움에 듭니다`, big: true });
      Tc.toast = `${a.ldr}의 ${josa(a.nm, '이', '가')} ${Tc.G.sc.sides[s].nm} 편으로 전장에 들어옵니다!`;
    }
    for (const u of Tc.units) { const a = G.A.get(u.aid); if (a && a.side !== u.side) { u.side = a.side; u.ai = a.side !== Tc.ps || !(Tc.cmdOK && Tc.cmdOK(a)); u.flash = 3; } }
  }
  function sideState(Tc, s) {
    let ok = 0, men = 0, rout = 0, gone = 0, mor = 0, wd = 0;
    for (const u of Tc.units) if (u.side === s) { if (u.st === 'ok' && !u.wd) { ok++; men += u.men; mor += u.mor * u.men; } else if (u.st === 'rout') rout++; else if (u.st === 'gone') gone++; if (u.wd) wd++; }
    return { ok, men, rout, gone, wd, mor: men ? mor / men : 0 };
  }
  function checkEnd(Tc) {
    const a = sideState(Tc, Tc.ps), b = sideState(Tc, Tc.es);
    if (!a.ok && !b.ok) return finish(Tc, 0, '양군이 모두 흩어졌습니다');
    if (!a.ok) return finish(Tc, Tc.es, a.wd && !a.rout ? '아군이 전장에서 물러났습니다' : '아군이 무너졌습니다');
    if (!b.ok) return finish(Tc, Tc.ps, b.wd && !b.rout ? '적이 전장에서 물러났습니다' : '적이 무너져 달아났습니다');
    if (Tc.t >= Tc.tl) return finish(Tc, 0, '해가 져서 양군이 칼을 거둡니다');
  }
  function finish(Tc, w, why) { Tc.over = { w, why }; }

  /* ---------------- 전술 AI ---------------- */
  function powS(Tc, s) { let p = 0; for (const u of Tc.units) if (u.side === s && live(u) && !u.wd) p += u.men * (u.t.f * 0.8 + u.t.s) * (0.45 + u.mor / 180) * u.q * pwOf(Tc, u); return p; }
  function aiThink(Tc, s) {
    const my = Tc.units.filter(u => u.side === s && live(u) && u.ai && !u.wd); if (!my.length) return;
    const foes = Tc.units.filter(u => u.side !== s && live(u));
    if (!foes.length) return;
    const R = powS(Tc, s) / Math.max(1, powS(Tc, 3 - s));
    const attacker = Tc.att === s;
    const posture = R > 1.15 || (attacker && R > 0.65) || (Tc.t > 2400 && R > 0.95) || (Tc.t > 5400 && R > 0.75) ? 'attack' : 'defend';
    Tc.aiPost = Tc.aiPost || {}; Tc.aiPost[s] = posture;
    // 적이 아군을 치는 자리 (거들 곳)
    const engaged = foes.filter(f => f.eng > 0);
    const foeCen = foes.reduce((c, f) => [c[0] + f.x * f.men, c[1] + f.y * f.men, c[2] + f.men], [0, 0, 0]); const fcx = foeCen[0] / foeCen[2], fcy = foeCen[1] / foeCen[2];
    for (const u of my) {
      if (u.eng > 0) continue;
      const near = nearestFoe(Tc, u), nd = near ? hyp(near.x - u.x, near.y - u.y) : 9999;
      if (u.cls === 'art') {
        if (nd < 140) { const bx = u.x + (u.x - near.x) / nd * 160, by = u.y + (u.y - near.y) / nd * 160; setMove(u, bx, by); }
        else { u.tx = null; u.tgt = 0; }
        continue;
      }
      if (u.cls === 'shot') {
        const weakMelee = u.t.s < 0.6;
        const threat = foes.find(f => (f.cls === 'inf' || f.cls === 'cav') && hyp(f.x - u.x, f.y - u.y) < 85 && f.moving);
        const shield = my.some(v => v.cls === 'inf' && hyp(v.x - u.x, v.y - u.y) < 400);
        if (threat && weakMelee && shield) { const d = hyp(threat.x - u.x, threat.y - u.y) || 1; setMove(u, u.x + (u.x - threat.x) / d * 130, u.y + (u.y - threat.y) / d * 130, true); continue; }
        if (posture === 'attack') { const tg = near; if (tg) { if (nd > u.rng * 0.85) { u.tgt = tg.id; } else { u.tgt = tg.id; } } }
        else { u.tgt = 0; if (u.tx == null && hyp(u.x - u.hx, u.y - u.hy) > 30 && !(near && nd < u.rng)) setMove(u, u.hx, u.hy); }
        continue;
      }
      if (u.cls === 'inf') {
        if (posture === 'attack') {
          // 아군과 붙은 적 → 사격대·포 → 가까운 적
          let tg = engaged.filter(f => hyp(f.x - u.x, f.y - u.y) < 500).sort((a, b) => hyp(a.x - u.x, a.y - u.y) - hyp(b.x - u.x, b.y - u.y))[0];
          if (!tg) tg = foes.filter(f => (f.cls === 'shot' || f.cls === 'art') && hyp(f.x - u.x, f.y - u.y) < 700).sort((a, b) => hyp(a.x - u.x, a.y - u.y) - hyp(b.x - u.x, b.y - u.y))[0];
          if (!tg) tg = near;
          if (tg) { u.tgt = tg.id; u.run = hyp(tg.x - u.x, tg.y - u.y) < 140; }
        } else {
          const tg = foes.filter(f => hyp(f.x - u.x, f.y - u.y) < 230).sort((a, b) => hyp(a.x - u.x, a.y - u.y) - hyp(b.x - u.x, b.y - u.y))[0];
          if (tg) { u.tgt = tg.id; u.run = true; } else { u.tgt = 0; if (u.tx == null && hyp(u.x - u.hx, u.y - u.hy) > 40) setMove(u, u.hx, u.hy); }
        }
        continue;
      }
      if (u.cls === 'cav') {
        // 기마: 아군과 붙은 적의 옆구리·등, 아니면 사격대·포, 아니면 날개에서 기다린다
        let tg = engaged.filter(f => f.cls !== 'cav' && hyp(f.x - u.x, f.y - u.y) < 900).sort((a, b) => flankK(u, b) - flankK(u, a) || hyp(a.x - u.x, a.y - u.y) - hyp(b.x - u.x, b.y - u.y))[0];
        if (!tg && posture === 'attack') tg = foes.filter(f => (f.cls === 'shot' || f.cls === 'art') && f.eng === 0).sort((a, b) => hyp(a.x - u.x, a.y - u.y) - hyp(b.x - u.x, b.y - u.y))[0];
        if (!tg) { const r = foes.find(f => f.st === 'rout'); void r; }
        if (tg) {
          const d = hyp(tg.x - u.x, tg.y - u.y);
          // 정면이면 돌아서 들어간다
          if (flankK(u, tg) === 1 && tg.eng === 0 && d > 160) { const side = Math.sign(ang(Math.atan2(u.y - tg.y, u.x - tg.x) - tg.dir)) || 1; const a2 = tg.dir + side * 1.9; setMove(u, tg.x + Math.cos(a2) * 180, tg.y + Math.sin(a2) * 180, true); }
          else { u.tgt = tg.id; u.run = d < 260; }
        } else { u.tgt = 0; if (u.tx == null && hyp(u.x - u.hx, u.y - u.hy) > 40) setMove(u, u.hx, u.hy); }
      }
    }
    // 쫓기: 근처의 패주병
    for (const u of my) if ((u.cls === 'cav' || u.cls === 'inf') && !u.tgt && u.eng === 0) { const r = Tc.units.find(f => f.side !== s && f.st === 'rout' && hyp(f.x - u.x, f.y - u.y) < 320); if (r) { u.tgt = r.id; u.run = true; } }
    void fcx; void fcy;
  }
  function setMove(u, x, y, run) { u.tgt = 0; u.tx = x; u.ty = y; u.tdir = null; u.run = !!run; }

  /* ---------------- 결과를 전역으로 ---------------- */
  function apply(Tc, opt = {}) {
    const G = Tc.G, B = Tc.B, W = Tc.over ? Tc.over.w : 0, res = { w: W, armies: [], why: Tc.over ? Tc.over.why : '' };
    const by = new Map(); for (const u of Tc.units) { if (!by.has(u.aid)) by.set(u.aid, []); by.get(u.aid).push(u); }
    for (const [aid, list] of by) {
      const a = G.A.get(aid); if (!a || a.dead) continue;
      const m0 = SIM.menOf(a); let lost = 0, routMen = 0, okMen = 0, mor = 0;
      const perK = {}; for (const u of list) { perK[u.k] = perK[u.k] || [0, 0]; perK[u.k][0] += u.men0; perK[u.k][1] += u.men; }
      for (const k in perK) { const [z, n] = perK[k]; const f = z > 0 ? n / z : 1; const before = a.units[k] || 0; a.units[k] = Math.max(0, before * f); lost += before - a.units[k]; }
      for (const u of list) { if (u.st === 'rout' || (u.st === 'gone' && u.goneRout)) routMen += u.men; else okMen += u.men; mor += (u.st === 'ok' ? u.mor : Math.min(u.mor, 18)) * u.men; }
      const now = SIM.menOf(a);
      a.mor = clamp(now ? mor / Math.max(1, okMen + routMen) : 0, 5, 100); a.fat = Math.min(100, a.fat + 12); a.ent = 0;
      B.s[a.side].lost += lost; G.sides[a.side].lost += lost; G.sides[3 - a.side].kills += lost;
      res.armies.push({ a, side: a.side, m0, lost, rout: routMen / Math.max(1, okMen + routMen) });
    }
    B.hrs += Math.max(1, Math.round(Tc.t / 3600));
    B.log.push({ t: G.t, msg: `직접 지휘한 회전: ${res.why}` });
    B.tacT = G.t;
    for (const r of res.armies) {
      const a = r.a; if (a.dead || a.bat !== B.id) continue;
      if (SIM.menOf(a) < 300) { a.bat = -1; SIM.destroy(G, a, '회전에서 흩어졌습니다'); continue; }
      if (W && a.side !== W) {
        if (r.rout > 0.45) { a.bat = -1; a.st = 'rout'; a.routT = G.t; a.mor = Math.max(a.mor, 8); a.ent = 0; a.dis = G.t + 6; a.wdT = G.t + 4; B.s[a.side].rout++; B.log.push({ t: G.t, msg: `${a.ldr} 패주` }); SIM.retreatTo(G, a); }
        else { a.bat = -1; a.st = 'idle'; a.dis = G.t + 5; a.wdT = G.t + 4; B.log.push({ t: G.t, msg: `${a.ldr} 퇴각` }); SIM.retreatTo(G, a); }
      } else if (W && a.side === W) a.mor = Math.min(100, a.mor + 5);
      else if (!W && r.rout > 0.6) { a.bat = -1; a.st = 'rout'; a.routT = G.t; a.mor = Math.max(a.mor, 8); a.dis = G.t + 6; a.wdT = G.t + 4; SIM.retreatTo(G, a); }
    }
    // 물러남을 택한 쪽 (패배가 아니어도)
    if (opt.withdrawSide) for (const r of res.armies) { const a = r.a; if (!a.dead && a.side === opt.withdrawSide && a.bat === B.id) { a.bat = -1; a.st = 'idle'; a.dis = G.t + 5; a.wdT = G.t + 4; SIM.retreatTo(G, a); } }
    return res;
  }

  /* ---------------- 자동으로 끝까지 (시험·자동 결판) ---------------- */
  function runAuto(Tc, maxT) {
    if (Tc.phase === 'deploy') Tc.phase = 'fight';
    for (const u of Tc.units) u.ai = true;
    const lim = maxT || Tc.tl + 10;
    while (!Tc.over && Tc.t < lim) { if (Tc.t >= Tc.aiT) { Tc.aiT = Tc.t + 4; aiThink(Tc, 1); aiThink(Tc, 2); } step(Tc); }
    if (!Tc.over) finish(Tc, 0, '해가 져서 양군이 칼을 거둡니다');
  }

  return { build, step, aiThink, apply, runAuto, sideState, powS, hAt, covAt, watAt, cIdx, CELL, DT, COVNM, live, onMap, flankK, setMove, byId, TB };
})();
if (typeof module !== 'undefined') module.exports.TAC = TAC;
