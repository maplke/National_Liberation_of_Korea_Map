'use strict';
/* ============================================================
   작전 지시: 군·군단 단위로 걸어 두는 지시를 3시간마다 실행한다
   - plan: 단계별 공세 계획 (단계마다 목표·종류·넘어가는 조건)
   - line: 방어선 (선 위에 고르게 배치, 빈자리 보충, 예비대 반격)
   ============================================================ */
const OPS = (() => {
  const { UT, hyp, clamp } = SIM;
  const PH_KIND = { off: '공세', move: '이동', rest: '재정비' };
  const PH_COND = { reach: '목표 도착', city: '도시 점령', time: '정해진 시간' };

  // 사단에 적용되는 지시: 군단 지시가 있으면 군단 것, 없으면 군 것
  function dirOf(G, u) {
    const c = G.F.get(u.f); if (!c) return null;
    if (c.dir && c.dir.active) return c;
    const a = G.F.get(c.par); if (a && a.dir && a.dir.active) return a;
    return null;
  }
  function members(G, f) {
    return SIM.formUnits(G, f).filter(u => !u.dead && !u.noDir && dirOf(G, u) === f);
  }
  function centroid(us) { let x = 0, y = 0; for (const u of us) { x += u.x; y += u.y; } return [x / us.length, y / us.length]; }

  /* ---------- 지시 만들기·고치기 (화면에서 부른다) ---------- */
  function setPlan(G, f, phases) {
    f.dir = { type: 'plan', active: true, cur: 0, phases: phases.map(p => newPhase(G, p)), started: G.t, done: false };
    f.auto = false; for (const u of SIM.formUnits(G, f)) { u.noDir = false; u.ai = false; }
    return f.dir;
  }
  function newPhase(G, p) {
    const c = p.city ? G.M.CITY[p.city] : null;
    return { x: c ? c.x : p.x, y: c ? c.y : p.y, city: c ? c.nm : null, kind: p.kind || 'off', cond: p.cond || (c ? 'city' : 'reach'), regroup: !!p.regroup, hours: p.hours || 48, issued: -1, doneT: -1, waitT: -1 };
  }
  function setLine(G, f, pts, reserve) {
    f.dir = { type: 'line', active: true, pts: pts.map(p => [p[0], p[1]]), reserve: reserve == null ? 0.2 : reserve, started: G.t, side: f.side };
    f.auto = false; for (const u of SIM.formUnits(G, f)) { u.noDir = false; u.ai = false; }
    lineGeom(G, f.dir);
    return f.dir;
  }
  function clearDir(G, f) { f.dir = null; }
  function resume(G, f) { if (!f.dir) return; f.dir.active = true; f.dir.pauseWhy = null; for (const u of SIM.formUnits(G, f)) { u.noDir = false; u.reissue = -99; } if (f.dir.type === 'plan') { const ph = f.dir.phases[f.dir.cur]; if (ph && ph.doneT < 0) ph.issued = -1; } }
  function pause(G, f) { if (!f.dir) return; f.dir.active = false; f.dir.pauseWhy = '직접 멈춤'; }

  /* ---------- 방어선 기하 ---------- */
  function lineGeom(G, d) {
    const pts = d.pts; const seg = []; let L = 0;
    for (let i = 1; i < pts.length; i++) { const l = hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
    d.len = L; d.seg = seg;
    // 아군 쪽 방향: 선 중간에서 양옆 25km 지점 중 아군 땅인 쪽
    const mid = at(d, L / 2), tan = tangent(d, L / 2); const nx = -tan[1], ny = tan[0];
    const M = G.M; let sA = 0, sB = 0;
    for (const k of [15, 25, 40]) {
      const a = M.cell(mid[0] + nx * k, mid[1] + ny * k), b = M.cell(mid[0] - nx * k, mid[1] - ny * k);
      if (G.own[a] === d.side) sA++; if (G.own[b] === d.side) sB++;
    }
    d.back = sA >= sB ? 1 : -1;
  }
  function at(d, s) {
    const pts = d.pts; s = clamp(s, 0, d.len);
    for (let i = 0; i < d.seg.length; i++) { if (s <= d.seg[i] || i === d.seg.length - 1) { const f = d.seg[i] ? s / d.seg[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; } s -= d.seg[i]; }
    return pts[pts.length - 1];
  }
  function tangent(d, s) { const a = at(d, Math.max(0, s - 5)), b = at(d, Math.min(d.len, s + 5)); const l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
  function proj(d, x, y) { // 선 위 가장 가까운 위치(호 길이)와 거리, 부호(아군 쪽 +)
    let best = 1e9, bs = 0, side = 0, acc = 0;
    for (let i = 0; i < d.seg.length; i++) {
      const [ax, ay] = d.pts[i], [bx, by] = d.pts[i + 1]; const L = d.seg[i] || 1e-6;
      const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (L * L), 0, 1);
      const px = ax + (bx - ax) * t, py = ay + (by - ay) * t; const dd = hyp(x - px, y - py);
      if (dd < best) { best = dd; bs = acc + t * L; const nx = -(by - ay) / L, ny = (bx - ax) / L; side = Math.sign((x - px) * nx + (y - py) * ny) * d.back; }
      acc += L;
    }
    return { s: bs, dist: best, side };
  }
  // 아군 쪽으로 off km 물러난 지점
  function backPt(d, s, off) { const p = at(d, s), t = tangent(d, s); return [p[0] - t[1] * off * d.back, p[1] + t[0] * off * d.back]; }

  /* ---------- 실행 ---------- */
  function goUnit(G, u, x, y, ty, avoid) {
    if (u.st !== 'ok') return;
    if (u.ord.dir && u.ord.tx != null && hyp(u.ord.tx - x, u.ord.ty2 - y) < 4 && (u.path || hyp(u.x - x, u.y - y) < 4)) return;
    if (hyp(u.x - x, u.y - y) < 3) { if (u.path) { u.path = null; } u.ord = { ty: 'hold', tx: x, ty2: y, dir: 1 }; return; }
    if (u.pathFail && G.t - u.pathFail.t < 12 && hyp(u.pathFail.x - x, u.pathFail.y - y) < 10) return;
    if (SIM.setPath(G, u, x, y, avoid)) { u.ord = { ty, tx: x, ty2: y, dir: 1 }; u.pathFail = null; }
    else u.pathFail = { t: G.t, x, y };
  }

  function runPlan(G, f) {
    const d = f.dir; if (d.done) return;
    const us = members(G, f).filter(u => u.st !== 'rail'); if (!us.length) return;
    const ok = us.filter(u => u.st === 'ok');
    let ph = d.phases[d.cur]; if (!ph) { d.done = true; return; }
    const avgOrg = us.reduce((s, u) => s + u.org / UT[u.type].org, 0) / us.length;
    // 절반 이상이 포위되면 계획을 멈추고 알린다
    const cut = us.filter(u => u.supLine === 0 && u.oos >= 6).length;
    if (d.stopOnCut !== false && cut * 2 > us.length) {
      d.active = false; d.pauseWhy = '보급 단절';
      for (const u of us) if (u.st === 'ok' && !u.blockBy) { u.path = null; u.ord = { ty: 'hold', dir: 1 }; }
      SIM.logMsg(G, `${f.nm}: 예하 사단 절반 이상이 포위되어 작전 계획을 멈췄습니다.`, f.side, 'loss');
      return;
    }

    // 단계 완료 뒤 재정비 대기
    if (ph.doneT >= 0) {
      if (!ph.regroup || avgOrg >= 0.65 || G.t - ph.doneT > 96) advance(G, f);
      else for (const u of ok) if (!u.blockBy && (u.ord.ty === 'off' || u.ord.ty === 'move') && !u.path) u.ord = { ty: 'hold', dir: 1 };
      return;
    }
    if (ph.kind === 'rest') {
      if (ph.issued < 0) { ph.issued = G.t; SIM.cmdHold(G, ok); for (const u of ok) u.ord.dir = 1; }
      if (avgOrg >= 0.7 || G.t - ph.issued >= ph.hours) complete(G, f, ph);
      return;
    }
    // 처음 내릴 때는 넓은 정면으로 한꺼번에
    if (ph.issued < 0) {
      ph.issued = G.t;
      SIM.cmdMove(G, ok, ph.x, ph.y, ph.kind);
      for (const u of ok) { u.ord.dir = 1; u.dirPh = d.cur; }
    } else {
      // 멈춰 선 사단, 새로 들어온 사단은 다시 목표로
      const idle = ok.filter(u => (u.dirPh !== d.cur || (!u.path && !u.blockBy && hyp(u.x - ph.x, u.y - ph.y) > 18)) && G.t - (u.reissue || -99) >= 9);
      if (idle.length) { SIM.cmdMove(G, idle, ph.x, ph.y, ph.kind); for (const u of idle) { u.ord.dir = 1; u.dirPh = d.cur; u.reissue = G.t; } }
    }
    // 넘어가는 조건
    let done = false;
    const near = us.filter(u => hyp(u.x - ph.x, u.y - ph.y) < 25).length;
    if (ph.cond === 'city' && ph.city) { const c = G.M.CITY[ph.city]; done = c && G.own[c.cell] === f.side; }
    else if (ph.cond === 'time') done = G.t - ph.issued >= ph.hours;
    else done = near >= Math.max(1, Math.ceil(us.length * 0.5)) || (G.own[G.M.cell(ph.x, ph.y)] === f.side && near >= 1);
    if (done) complete(G, f, ph);
  }
  function complete(G, f, ph) {
    const d = f.dir; ph.doneT = G.t;
    const last = d.cur >= d.phases.length - 1;
    const what = ph.kind === 'rest' ? '재정비' : (ph.city || PH_KIND[ph.kind]);
    SIM.logMsg(G, `${f.nm}: ${d.cur + 1}단계(${what}) 완료${last ? '. 작전 계획을 마쳤습니다.' : ph.regroup ? '. 재정비 후 다음 단계로 넘어갑니다.' : ''}`, f.side, 'event');
    if (!ph.regroup) advance(G, f);
  }
  function advance(G, f) {
    const d = f.dir; d.cur++;
    if (d.cur >= d.phases.length) { d.done = true; for (const u of members(G, f)) if (u.st === 'ok' && !u.blockBy) { u.path = null; u.ord = { ty: 'hold', dir: 1 }; } return; }
    const ph = d.phases[d.cur];
    SIM.logMsg(G, `${f.nm}: ${d.cur + 1}단계 개시 → ${ph.kind === 'rest' ? '재정비' : (ph.city || '지정 지점') + ' ' + PH_KIND[ph.kind]}`, f.side, 'event');
  }

  // 예비대로 뺄 사단 순서: 기동 사단 먼저, 조직력 높은 순
  const byRes = us => us.slice().sort((a, b) => (UT[b.type].mob ? 1 : 0) - (UT[a.type].mob ? 1 : 0) || (b.org - a.org));
  // 선의 [s0, s1] 구간을 사단들이 지킨다 (방어선 전체, 또는 군단 구역 하나)
  function holdSeg(G, d, us, s0, s1, enemies, resFrac) {
    const nRes = us.length >= 3 ? Math.min(us.length - 2, Math.round(us.length * resFrac)) : 0;
    const res = new Set(byRes(us).slice(0, nRes).map(u => u.id));
    const line = us.filter(u => !res.has(u.id)).sort((a, b) => proj(d, a.x, a.y).s - proj(d, b.x, b.y).s);
    // 선 위 칸: 순서대로 고르게
    const n = line.length;
    line.forEach((u, k) => {
      const s = s0 + (s1 - s0) * (k + 0.5) / n; const p = backPt(d, s, 3);
      if (u.blockBy && u.combat) return; // 싸우는 중이면 그대로
      goUnit(G, u, p[0], p[1], 'line', true);
    });
    resSeg(G, d, us.filter(u => res.has(u.id)), s0, s1, enemies, line, 15);
  }
  // 예비대: 선 뒤 off km에 고르게, [s0, s1] 안으로 선을 넘어온 적이나 선 위 사단과 맞붙은 적이 있으면 반격
  function resSeg(G, d, rs, s0, s1, enemies, line, off) {
    if (!rs.length) return;
    const breach = enemies.filter(e => { const p = proj(d, e.x, e.y); return p.side > 0 && p.dist < 35 && p.s > s0 - 5 && p.s < s1 + 5; });
    const lid = new Set(line.map(u => u.id));
    const pressed = enemies.filter(e => e.blockBy && lid.has(e.blockBy));
    const threats = breach.concat(pressed.filter(e => !breach.includes(e)));
    const used = new Set();
    rs.forEach((u, k) => {
      const ready = u.org > UT[u.type].org * 0.5;
      let tgt = null, bd = 90;
      if (ready) for (const e of threats) { if (used.has(e.id) && breach.length > 1) continue; const dd = hyp(e.x - u.x, e.y - u.y); if (dd < bd) { bd = dd; tgt = e; } }
      if (tgt) { used.add(tgt.id); if (u.ord.ty !== 'atk' || u.ord.tgt !== tgt.id) { SIM.cmdAttackUnit(G, [u], tgt); u.ord.dir = 1; } return; }
      const s = s0 + (s1 - s0) * (k + 0.5) / rs.length; const p = backPt(d, s, off);
      goUnit(G, u, p[0], p[1], 'move', true);
    });
  }
  function runLine(G, f) {
    const d = f.dir; d.side = f.side; if (!d.len) lineGeom(G, d);
    const us = members(G, f).filter(u => u.st === 'ok');
    if (!us.length) return;
    const enemies = G.units.filter(e => !e.dead && e.side !== f.side && e.st !== 'rail' && !e.hid);
    holdSeg(G, d, us, 0, d.len, enemies, d.reserve);
  }

  /* ---------- 군 전선: 군단별 구역과 전투 지경선 ---------- */
  // 군이 전선 하나를 긋고, 예하 군단이 그 선을 구역으로 나눠 맡는다. 구역 사이의 경계가 전투 지경선이다.
  // 군단마다 임무를 고른다: 방어(구역의 선을 지킨다) · 공세(지경선 안에서만 목표선까지 민다) · 군 예비(선 뒤에서 대기하다 전선 어디든 뚫린 곳으로)
  const SEC_MODE = { hold: '방어', push: '공세', res: '군 예비' };
  const kmTxt = (G, v) => { const k = v / ((G.M.raw && G.M.raw.unit) || 1); return k < 10 ? k.toFixed(1) : String(Math.round(k)); };
  function armyCorps(G, f) { return f.kids.map(k => G.F.get(k)).filter(c => c && !c.gone && c.kind === 'corps' && c.par === f.id); }
  // 군 전선에 참여하는 군단인가: 이 군 소속이고, 따로 받은 지시가 없고, 사단이 남아 있다
  function corpsOn(G, f, id) { const c = G.F.get(id); return !!c && !c.gone && c.par === f.id && !(c.dir && c.dir.active) && SIM.formUnits(G, c).some(u => !u.dead && !u.noDir); }
  function corpsN(G, id) { const c = G.F.get(id); return c ? SIM.formUnits(G, c).filter(u => !u.dead).length : 0; }
  // 구역 배치: 선을 그은 방향 순서로, 너비 비율(w)대로 나눈다. 빠진 군단의 몫은 나머지가 나눠 맡는다
  function layout(G, f, d) {
    if (!d || !d.sec || !(d.len > 0)) return [];
    const live = d.sec.filter(s => s.mode !== 'res' && corpsOn(G, f, s.c));
    if (!live.length) return [];
    let W = 0; for (const s of live) W += Math.max(0.01, s.w || 0);
    const k = d.len / W; let acc = 0;
    return live.map((s, i) => { const s0 = acc; acc += Math.max(0.01, s.w || 0) * k; return { sec: s, c: s.c, mode: s.mode, s0, s1: i === live.length - 1 ? d.len : acc, k }; });
  }
  function splitEven(G, f, d) { for (const s of d.sec) s.w = Math.max(1, corpsN(G, s.c)); }
  function setFront(G, f, pts, opt) {
    opt = opt || {};
    const old = f.dir && f.dir.type === 'front' ? f.dir : null;
    // 고정 전선은 바로 실행 상태(예전과 같음), 접경 전선은 '공세 실행'을 누를 때까지 계획만 세운다
    const d = { type: 'front', active: true, pts: pts.map(p => [p[0], p[1]]), reserve: old ? old.reserve : 0.2, depth: old ? old.depth : 30, started: G.t, side: f.side, sec: [], dyn: !!opt.dyn, exec: !opt.dyn, plan: 0, offl: null };
    if (d.dyn) { d.anc = [d.pts[0].slice(), d.pts[d.pts.length - 1].slice()]; if (!frontTrace(G, d) || d.len < 3 * G.M.cs) return null; d.geoT = G.t; }
    lineGeom(G, d);
    f.dir = d; f.auto = false;
    const cs = [];
    for (const c of armyCorps(G, f)) {
      c.dir = null; c.auto = false;
      const us = SIM.formUnits(G, c).filter(u => !u.dead); if (!us.length) continue;
      const [x, y] = centroid(us); const om = old && old.sec.find(o => o.c === c.id);
      cs.push({ c: c.id, mode: om ? om.mode : 'hold', s: proj(d, x, y).s, n: us.length });
    }
    // 군단을 지금 있는 자리에서 선에 비춘 순서대로 늘어놓고, 사단 수만큼 폭을 준다
    cs.sort((a, b) => a.s - b.s);
    d.sec = cs.map(o => ({ c: o.c, mode: o.mode, w: o.n, done: false }));
    if (!d.sec.some(o => o.mode !== 'res')) for (const o of d.sec) o.mode = 'hold';
    for (const u of SIM.formUnits(G, f)) { u.noDir = false; u.ai = false; u.secRest = 0; }
    return d;
  }
  // 군에 새로 들어온 군단은 군 예비로, 떠난 군단은 지운다
  function syncSec(G, f, d) {
    const kids = armyCorps(G, f); const ids = new Set(kids.map(c => c.id));
    d.sec = d.sec.filter(o => ids.has(o.c));
    for (const c of kids) if (!d.sec.some(o => o.c === c.id) && SIM.formUnits(G, c).some(u => !u.dead)) {
      d.sec.push({ c: c.id, mode: 'res', w: Math.max(1, corpsN(G, c.id)), done: false });
      SIM.logMsg(G, `${c.nm}: ${f.nm} 전선의 군 예비로 들어갑니다.`, f.side, 'event');
    }
  }
  /* ---------- 접경 전선 (HOI4식): 실제로 적과 맞닿은 접경을 따라가는 선 ---------- */
  // side 땅 가운데 적 땅과 맞닿은 칸 (같은 시각에는 한 번만 센다)
  let CT = null, MARK = null;
  function contactCells(G, side) {
    if (CT && CT.G === G && CT.t === G.t && CT.side === side) return CT.list;
    const M = G.M, own = G.own, en = 3 - side, W = M.gw, H = M.gh; const list = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (own[i] !== side || !M.pass[i]) continue;
      let hit = false;
      for (let dy = -1; dy <= 1 && !hit; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx >= 0 && xx < W && own[yy * W + xx] === en) { hit = true; break; } } }
      if (hit) list.push(i);
    }
    CT = { G, t: G.t, side, list }; return list;
  }
  function simplify(P, eps) {
    if (P.length < 3) return P;
    const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]];
    while (st.length) {
      const [i0, i1] = st.pop(); const [ax, ay] = P[i0], [bx, by] = P[i1]; const L = hyp(bx - ax, by - ay) || 1e-6; let md = -1, mi = -1;
      for (let i = i0 + 1; i < i1; i++) { const dd = Math.abs((bx - ax) * (ay - P[i][1]) - (ax - P[i][0]) * (by - ay)) / L; if (dd > md) { md = dd; mi = i; } }
      if (md > eps) { keep[mi] = 1; st.push([i0, mi], [mi, i1]); }
    }
    return P.filter((_, i) => keep[i]);
  }
  function chaikin(P) { if (P.length < 3) return P; const o = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(P[P.length - 1]); return o; }
  // 두 끝(anc)을 가장 가까운 접경 칸에 붙이고, 그 사이를 접경 칸만 밟아 잇는다
  function frontTrace(G, d) {
    const M = G.M, W = M.gw, H = M.gh, cs = M.cs; const list = contactCells(G, d.side); if (list.length < 2) return false;
    if (!MARK || MARK.length !== M.N) MARK = new Uint8Array(M.N);
    const R = Math.max(30, 8 * cs);
    const snap = p => { let best = -1, bd = R * R; for (const i of list) { const dx = M.cx(i) - p[0], dy = M.cy(i) - p[1], dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } } return best; };
    const a = snap(d.anc[0]), b = snap(d.anc[1]); if (a < 0 || b < 0 || a === b) return false;
    const path = rad => {
      MARK.fill(0); for (const i of list) MARK[i] = 1;
      const prev = new Map(); const q = [a]; MARK[a] = 2; let h = 0;
      while (h < q.length) {
        const i = q[h++]; if (i === b) break; const x = i % W, y = (i / W) | 0;
        for (let dy = -rad; dy <= rad; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -rad; dx <= rad; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; const j = yy * W + xx; if (MARK[j] !== 1) continue; MARK[j] = 2; prev.set(j, i); q.push(j); } }
      }
      if (!prev.has(b)) return null; const out = [b]; let c = b; while (c !== a) { c = prev.get(c); out.push(c); } return out.reverse();
    };
    const cells = path(1) || path(2) || path(4); if (!cells || cells.length < 2) return false;
    const pts = chaikin(simplify(cells.map(i => [M.cx(i), M.cy(i)]), cs * 1.2));
    d.pts = pts; d.anc = [pts[0].slice(), pts[pts.length - 1].slice()]; d.len = 0; lineGeom(G, d);
    return true;
  }
  // 공세선: 공세 구역이 멈출 선. 전선과 같은 방향으로 맞춰 비례 위치를 찾는다
  function offGeom(o) { const seg = []; let L = 0; for (let i = 1; i < o.pts.length; i++) { const l = hyp(o.pts[i][0] - o.pts[i - 1][0], o.pts[i][1] - o.pts[i - 1][1]); seg.push(l); L += l; } o.seg = seg; o.len = L; return o; }
  function offAt(d, frac) {
    const o = d.offl; if (!o.seg) offGeom(o);
    const a = o.pts[0], b = o.pts[o.pts.length - 1], p0 = d.pts[0];
    const rev = hyp(b[0] - p0[0], b[1] - p0[1]) < hyp(a[0] - p0[0], a[1] - p0[1]);
    return at(o, clamp(rev ? 1 - frac : frac, 0, 1) * o.len);
  }
  // 구역 안 갈래 n개가 공세선에서 닿을 곳 (호 길이 s는 구역 안으로, f는 전선 앞 거리)
  function offGoals(d, sc, n) {
    if (!d.offl || !d.offl.pts || d.offl.pts.length < 2 || !(d.len > 0)) return null;
    const out = [];
    for (let k = 0; k < n; k++) { const s = sc.s0 + (sc.s1 - sc.s0) * (k + 0.5) / n; const p = offAt(d, s / d.len); const q = proj(d, p[0], p[1]); out.push({ s: clamp(q.s, sc.s0, sc.s1), f: -q.side * q.dist }); }
    return out;
  }
  // 공세 구역의 목표: 구역 안으로 맞춘 (호 길이 s, 전선 앞 거리 f). 목표가 없으면 null
  function secGoals(G, d, sc) {
    const o = sc.sec && sc.sec.obj; if (!o || !o.length || !d.seg) return null;
    const m = Math.min(2, (sc.s1 - sc.s0) / 4);
    return o.map(g => {
      const c = g.city ? G.M.CITY[g.city] : null; const x = c ? c.x : g.x, y = c ? c.y : g.y; const q = proj(d, x, y);
      return { s: clamp(q.s, sc.s0 + m, sc.s1 - m), f: Math.max(4, -q.side * q.dist), city: c ? c.nm : null };
    });
  }
  // 갈래: 선 기준 좌표 (호 길이 s, 전선 앞 거리 f)의 꺾은선. 길이는 땅 위 거리로 어림한다
  function laneLen(P) { let L = 0; for (let i = 1; i < P.length; i++) L += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return L; }
  function laneAt(P, a) {
    for (let i = 1; i < P.length; i++) {
      const l = hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (a <= l || i === P.length - 1) { const t = l ? clamp(a / l, 0, 1) : 1; return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; }
      a -= l;
    }
    return P[P.length - 1];
  }
  const laneW = (d, P, a) => { const q = laneAt(P, a); return backPt(d, q[0], -q[1]); };
  // 사단 n개의 갈래: 선 위에서는 구역을 고르게 나누고, 목표가 있으면 목표 둘레로 모여든다 (구역 밖으로는 나가지 않는다)
  function laneSet(sc, n, goals, upto, dep, LG) {
    const out = [];
    for (let k = 0; k < n; k++) {
      const fr = (k + 0.5) / n; const s = sc.s0 + (sc.s1 - sc.s0) * fr; const P = [[s, -2], [s, 0]];
      if (LG) P.push([clamp(LG[k].s, sc.s0, sc.s1), Math.max(2, LG[k].f)]);
      else if (!goals) P.push([s, dep]);
      else { const W = Math.min(sc.s1 - sc.s0, 6 + 5 * n); for (let j = 0; j <= upto && j < goals.length; j++) P.push([clamp(goals[j].s + (fr - 0.5) * W, sc.s0, sc.s1), goals[j].f]); }
      out.push(P);
    }
    return out;
  }
  // 갈래를 따라가며 처음 만나는 적 땅까지의 거리 (fr; 끝까지 없으면 null), 지도 안에서 갈 수 있는 거리 (lim)
  function walkLane(G, d, P) {
    const M = G.M, en = 3 - d.side, W = M.gw * M.cs, H = M.gh * M.cs; const tot = laneLen(P); let lim = tot;
    for (let a = 0; ; a += 2) {
      const aa = Math.min(a, tot); const p = laneW(d, P, aa);
      if (p[0] < 0 || p[1] < 0 || p[0] >= W || p[1] >= H) { lim = Math.max(0, aa - 2); break; }
      if (G.own[M.cell(p[0], p[1])] === en) return { fr: aa, lim };
      if (aa >= tot) break;
    }
    return { fr: null, lim };
  }
  // 갈래 위 a 지점, 바다나 못 가는 땅이면 뒤로 물린다
  function lanePt(G, d, P, a, minA) {
    const M = G.M;
    for (let x = a; x >= minA - 1; x -= 2) { const p = laneW(d, P, x); if (M.pass[M.cell(p[0], p[1])]) return p; }
    return laneW(d, P, Math.max(0, minA));
  }
  // 공세 구역: 사단마다 구역 안 갈래 하나를 맡아 지경선을 넘지 않고 민다. 목표가 있으면 단계별로 목표를 향하고, 없으면 목표선(공세 깊이)까지
  function pushSeg(G, f, d, sc, us, enemies) {
    const { sec } = sc; const dep = d.depth || 30;
    const goals = secGoals(G, d, sc); const cur = goals ? Math.min(sec.cur || 0, goals.length - 1) : 0;
    const finished = !!goals && (sec.cur || 0) >= goals.length;
    const nRes = us.length >= 4 ? Math.min(us.length - 3, Math.round(us.length * d.reserve)) : 0;
    const res = new Set(byRes(us).slice(0, nRes).map(u => u.id));
    const line = us.filter(u => !res.has(u.id)).sort((a, b) => proj(d, a.x, a.y).s - proj(d, b.x, b.y).s);
    const LG = goals ? null : offGoals(d, sc, line.length);
    const n = line.length; const LN = laneSet(sc, n, goals, cur, dep, LG); let reached = 0, adv = 0;
    line.forEach((u, k) => {
      const P = LN[k]; const T = UT[u.type];
      // 전선이 이미 공세선에 닿은 갈래: 전선에 선다
      if (LG && LG[k].f < 3) { reached++; if (!(u.blockBy && u.combat)) { const p = backPt(d, P[1][0], 3); goUnit(G, u, p[0], p[1], 'line', true); } return; }
      const L = walkLane(G, d, P);
      adv += laneAt(P, L.fr == null ? L.lim : L.fr)[1];
      if (L.fr == null) { // 이 갈래는 끝까지 아군 땅: 갈래 끝에 자리 잡는다
        reached++; if (u.blockBy && u.combat) return;
        const p = lanePt(G, d, P, L.lim, 0); goUnit(G, u, p[0], p[1], 'move', false); return;
      }
      if (u.blockBy && u.combat) return;
      // 조직력이 바닥나면 그 자리에서 숨을 고르고, 보급이 끊긴 사단은 더 나아가지 않는다
      if (u.org < T.org * 0.25) u.secRest = 1; else if (u.org > T.org * 0.6) u.secRest = 0;
      if (u.secRest || (u.supLine === 0 && u.oos >= 6)) { if (u.ord.dir && (u.ord.ty === 'off' || u.ord.ty === 'move')) { u.path = null; u.ord = { ty: 'hold', dir: 1 }; } return; }
      // 앞으로 10km씩 밀되, 이미 그만큼 나가 있는데 갈래에 적 땅이 남아 있으면(지나쳐 온 거점) 그 땅을 직접 친다
      let tg = Math.min(L.lim, L.fr + 10); const tp = laneW(d, P, tg);
      if (hyp(u.x - tp[0], u.y - tp[1]) < 5) tg = L.fr + 1;
      const p = lanePt(G, d, P, tg, L.fr);
      goUnit(G, u, p[0], p[1], 'off', false);
    });
    const c = G.F.get(sec.c); const cn = c ? c.nm : '군단';
    if (!goals) {
      const done = n > 0 && reached === n;
      if (LG) { if (done && !sec.done) SIM.logMsg(G, `${cn}: 공세선에 닿았습니다.`, f.side, 'event'); sec.done = done; }
      else if (d.dyn) sec.done = false; // 접경 전선에서 공세선 없는 공세는 멈추지 않고 민다
      else { if (done && !sec.done) SIM.logMsg(G, `${cn}: 구역 목표선(전선 앞 ${kmTxt(G, dep)}km)에 닿았습니다.`, f.side, 'event'); sec.done = done; }
    } else if (!finished) {
      // 단계 목표: 도시는 점령, 지점은 모든 갈래가 거기까지 열리거나 그 땅을 쥐고 절반이 둘레에 닿으면
      const g = goals[cur]; const gp = backPt(d, g.s, -g.f); let ok;
      if (g.city) ok = G.own[G.M.CITY[g.city].cell] === f.side;
      else ok = n > 0 && (reached === n || (G.own[G.M.cell(gp[0], gp[1])] === f.side && us.filter(u => hyp(u.x - gp[0], u.y - gp[1]) < 12).length * 2 >= us.length));
      if (ok) {
        sec.cur = cur + 1; const last = sec.cur >= goals.length;
        SIM.logMsg(G, `${cn}: ${cur + 1}단계 목표(${g.city || '지정 지점'}) 확보${last ? '. 구역 공세 목표를 모두 달성했습니다.' : `. ${cur + 2}단계로 나아갑니다.`}`, f.side, 'event');
        for (const u of us) u.reissue = -99;
      }
      sec.done = (sec.cur || 0) >= goals.length;
    } else sec.done = true;
    // 구역 예비대는 선두 뒤 12km에서 따라가며, 맞붙은 적을 함께 친다
    const fwd = n ? adv / n : 0;
    resSeg(G, d, us.filter(u => res.has(u.id)), sc.s0, sc.s1, enemies, line, 15 - Math.max(0, fwd));
  }
  function runFront(G, f) {
    const d = f.dir; d.side = f.side; if (!d.len) lineGeom(G, d);
    if (d.dyn && G.t - (d.geoT == null ? -99 : d.geoT) >= 6) { frontTrace(G, d); d.geoT = G.t; }
    syncSec(G, f, d);
    // 계획 준비도: 실행 전 3일이면 다 차고, 실행하면 5일에 걸쳐 닳는다
    if (d.exec === false) d.plan = Math.min(1, (d.plan || 0) + 3 / 72); else d.plan = Math.max(0, (d.plan || 0) - 3 / 120);
    const pb = d.exec === false ? 0 : 0.3 * (d.plan || 0);
    const us = members(G, f).filter(u => u.st === 'ok'); if (!us.length) return;
    const enemies = G.units.filter(e => !e.dead && e.side !== f.side && e.st !== 'rail' && !e.hid);
    const by = new Map(); for (const u of us) { let a = by.get(u.f); if (!a) by.set(u.f, a = []); a.push(u); }
    const all = [];
    for (const sc of layout(G, f, d)) {
      const cu = by.get(sc.c); if (!cu || !cu.length) continue;
      if (sc.mode === 'push' && d.exec !== false) { pushSeg(G, f, d, sc, cu, enemies); if (pb > 0) for (const u of cu) { u.planB = pb; u.planT = G.t; } }
      else { if (sc.mode !== 'push') sc.sec.done = false; holdSeg(G, d, cu, sc.s0, sc.s1, enemies, d.reserve); }
      for (const u of cu) all.push(u);
    }
    // 군 예비: 전선 뒤 25km에 고르게 있다가, 지경선과 상관없이 전선 어디든 뚫린 곳으로 달려간다
    const rs = []; for (const o of d.sec) if (o.mode === 'res') { const cu = by.get(o.c); if (cu) for (const u of cu) rs.push(u); }
    resSeg(G, d, rs, 0, d.len, enemies, all, 25);
  }

  function run(G) {
    for (const f of G.forms) {
      if ((!G.slots && f.side !== G.player) || !f.dir || !f.dir.active || f.gone || f.auto) continue;
      if (G.slots) { const sl = G.slots[f.pl]; if (!sl || !sl.human) continue; } // 빈 자리는 AI가 맡는다
      if (f.dir.type === 'plan') runPlan(G, f); else if (f.dir.type === 'line') runLine(G, f); else if (f.dir.type === 'front') runFront(G, f);
    }
  }
  return { run, setPlan, setLine, setFront, clearDir, resume, pause, dirOf, members, newPhase, lineGeom, proj, backPt, at, layout, splitEven, armyCorps, corpsOn, kmTxt, secGoals, offGeom, offAt, offGoals, retrace: frontTrace, PH_KIND, PH_COND, SEC_MODE };
})();
