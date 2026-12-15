/* ===== ai.js ===== */
'use strict';
/* ============================================================
   군세 AI: 목표 거점을 고르고, 모여서 치고, 불리하면 성으로 물러난다
   시나리오는 ai[side](G) 로 목표와 군세별 지시(post)를 준다
   ============================================================ */
const AI = (() => {
  const { hyp, clamp, menOf, dij, strength, order, assault, defenders, withdraw, inBattle, enterPlace, retreatTo, attackArmy } = SIM;
  const PERIOD = 3;
  function tick(G, side) {
    if (G.over) return;
    battles(G, side);
    if ((G.t + side) % PERIOD) return;
    plan(G, side);
  }
  // AI가 움직이는 군세: 플레이어 진영이면 따르지 않는 군세(소극·내통·고정)만
  function mine(G, side) {
    return G.armies.filter(a => !a.dead && a.side === side && (G.player !== side || a.passive || a.waver || a.fixed || SIM.locked(G, a)));
  }
  function placePow(G, p) { let s = 0; for (const a of defenders(G, p)) s += strength(G, a); return s * (1 + p.walls * 0.55); }
  function enemyNear(G, side, x, y, r) { let s = 0; for (const b of G.armies) if (!b.dead && b.side !== side && b.inPl < 0 && b.st !== 'rout' && !(b.truce === side) && hyp(b.x - x, b.y - y) < r) s += strength(G, b); return s; }
  function friendNear(G, side, x, y, r, skip) { let s = 0; for (const b of G.armies) if (!b.dead && b.side === side && b !== skip && b.inPl < 0 && b.st !== 'rout' && !b.passive && !b.waver && hyp(b.x - x, b.y - y) < r) s += strength(G, b); return s; }

  /* ---------- 회전 중 판단 ---------- */
  function battles(G, side) {
    const h = SIM.hourOf(G);
    for (const B of G.battles) {
      const own = inBattle(G, B, side).filter(a => mine(G, side).includes(a)); if (!own.length) continue;
      const foe = inBattle(G, B, 3 - side); let po = 0, pf = 0;
      for (const a of inBattle(G, B, side)) po += strength(G, a); for (const a of foe) pf += strength(G, a);
      const r = po / Math.max(1, pf);
      const night = !SIM.daylight(h);
      const castle = B.assault >= 0 && B.def === side;
      if (castle) continue;
      const hold = own.some(a => a.aiHold);
      for (const a of own) {
        if (a.fixed || a.inPl >= 0) continue;
        const bad = a.mor < 35 && r < 0.9;
        if ((night && r < 0.75 && !hold) || (B.hrs >= 3 && r < 0.4 && !hold) || bad && !hold) withdraw(G, a);
        else if (night && h === 22 && B.att === side && r < 1.1 && !hold) withdraw(G, a);
      }
    }
  }

  /* ---------- 작전 ---------- */
  function plan(G, side) {
    const sc = G.sc, S = (sc.ai && sc.ai[side] && sc.ai[side](G)) || {};
    const L = mine(G, side);
    const goals = (S.goals || defaultGoals(G, side)).map(g => ({ ...g, p: G.PL[g.key] })).filter(g => g.p);
    const post = S.post || {};
    const free = [];
    for (const a of L) {
      if (a.bat >= 0 || a.st === 'rout' || a.fixed) continue;
      if (SIM.locked(G, a)) { const ps = a.tag && post[a.tag]; if (!(ps && ps.lockOK)) continue; }
      const ps = (a.tag && post[a.tag]) || null;
      if (ps) { doPost(G, a, ps); continue; }
      if (a.passive || a.waver) continue;
      // 성안 수비대: 주둔을 지시받은 군세는 그대로
      if (a.inPl >= 0 && (a.gar || G.places[a.inPl].sg)) continue;
      // 쉬어야 하는 군세
      if (a.mor < 38 || a.food < 0.5 || menOf(a) < a.men0 * 0.3) { if (a.st !== 'march' || a.ord !== 'enter') rest(G, a); continue; }
      if (a.resting && a.mor < 62) continue;
      a.resting = false;
      // 공성 중: 강습할지 따진다
      if (a.st === 'siege' && a.siege >= 0) {
        const p = G.places[a.siege]; const bes = G.armies.filter(b => !b.dead && b.side === side && b.siege === p.id && b.bat < 0);
        const ps2 = bes.reduce((t, b) => t + strength(G, b), 0), pd = placePow(G, p) * (1 - (p.sg ? p.sg.breach : 0) * 0.6);
        const long = p.sg && G.t - p.sg.t0 > 24 * (S.siegeDays || 12);
        const relief = enemyNear(G, side, p.x, p.y, 25);
        if (relief > ps2 * 1.2) { free.push(a); continue; }
        if (ps2 > pd * (S.assaultK || 4.5) || (long && ps2 > pd * 2.2) || (p.sg && p.sg.breach > 0.55 && ps2 > pd * 1.6)) { if (G.rng() < 0.5) assault(G, a); }
        continue;
      }
      free.push(a);
    }
    assign(G, side, free, goals, S);
  }
  function rest(G, a) {
    a.resting = true;
    if (a.inPl >= 0) return;
    const p = G.places.filter(p => p.side === a.side && p.kind === 'castle').sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y))[0];
    if (p && hyp(p.x - a.x, p.y - a.y) < 3) { enterPlace(G, a, p); return; }
    if (p && hyp(p.x - a.x, p.y - a.y) < 120) order(G, a, p.v, { ord: 'enter' });
  }
  function doPost(G, a, ps) {
    if (ps.hold) { if (a.st === 'march') SIM.stop(G, a); a.aiHold = true; if (ps.enter && a.inPl < 0) { const p = SIM.nearPlace(G, a.x, a.y, 3); if (p && p.side === a.side) enterPlace(G, a, p); } return; }
    if (ps.follow) { const b = G.armies.find(b => !b.dead && b.tag === ps.follow); if (b && hyp(a.x - b.x, a.y - b.y) > 4 && a.dest !== b.v) order(G, a, b.v, { fm: false }); return; }
    if (ps.attack) { const b = G.armies.find(b => !b.dead && b.tag === ps.attack && b.side !== a.side); if (b) { if (a.tgtA !== b.id) attackArmy(G, a, b); return; } }
    if (ps.go) {
      const p = G.PL[ps.go]; if (!p) return; a.aiHold = !!ps.stay;
      const d = hyp(p.x - a.x, p.y - a.y);
      if (d < 2.5) {
        if (ps.enter && p.side === a.side && a.inPl < 0) enterPlace(G, a, p);
        else if (p.side !== a.side && p.kind === 'castle' && defenders(G, p).length && a.st !== 'siege') { a.st = 'siege'; a.siege = p.id; a.ord = 'siege'; }
        else if (a.st === 'siege' && a.siege >= 0) { const q = G.places[a.siege]; const pd = placePow(G, q); const pa = G.armies.filter(b => !b.dead && b.side === a.side && b.siege === q.id).reduce((t, b) => t + strength(G, b), 0); if (pa > pd * (ps.assaultK || 4) && G.rng() < 0.35) assault(G, a); }
        return;
      }
      if (a.dest !== p.v || !a.path) order(G, a, p.v, { fm: !!ps.fm, ord: ps.enter ? 'enter' : 'move' });
    }
  }
  function defaultGoals(G, side) {
    const g = [];
    for (const p of G.places) {
      if (p.side !== side && p.vp > 0) g.push({ key: p.key, w: p.vp });
      else if (p.side === side && p.vp >= 3) g.push({ key: p.key, w: p.vp * 0.6, hold: true });
    }
    return g;
  }
  function assign(G, side, free, goals, S) {
    if (!free.length || !goals.length) return;
    const agg = S.agg == null ? 1 : S.agg;
    // 목표의 적 전력
    for (const g of goals) {
      g.foe = enemyNear(G, side, g.p.x, g.p.y, 14) + (g.p.side !== side ? placePow(G, g.p) : 0);
      g.threat = g.p.side === side ? enemyNear(G, side, g.p.x, g.p.y, 40) : 0;
      g.own = 0; g.list = [];
      if (g.hold && g.threat < 1) g.w *= 0.25;   // 위협이 없는 아군 거점은 덜 중요
    }
    // 가까운 순으로 고르기: 군세마다 거리 계산
    const D = new Map();
    for (const a of free) { const r = dij(G, SIM.srcOf(G, a), { side, max: 400 }); D.set(a.id, r); }
    // 큰 군세부터
    free.sort((a, b) => strength(G, b) - strength(G, a));
    for (const a of free) {
      const r = D.get(a.id); let best = null, bs = -1;
      const sa = strength(G, a);
      for (const g of goals) {
        const d = r.dist[g.p.v]; if (!isFinite(d)) continue;
        let need = g.hold ? g.threat * 0.8 : g.foe * 1.25;
        const lack = Math.max(0, need - g.own);
        const usef = g.hold ? (g.threat > 0 ? 1 : 0.3) : clamp((g.own + sa) / Math.max(1, need), 0.25, 1.3);
        let sc2 = g.w * usef / (1 + d / (S.reach || 36)) * (lack > 0 ? 1.25 : 0.7);
        if (!g.hold) sc2 *= agg;
        if (g.cap && g.list.length >= g.cap) sc2 *= 0.1;
        if (sc2 > bs) { bs = sc2; best = g; }
      }
      if (!best) continue;
      best.own += sa; best.list.push(a); a._g = best;
    }
    // 모자라면 모여서 기다린다
    for (const g of goals) {
      if (!g.list.length) continue;
      const need = g.hold ? 0 : g.foe * (S.massK || 1.3);
      const ready = g.own >= need;
      for (const a of g.list) {
        const r = D.get(a.id), d = r.dist[g.p.v];
        if (g.hold) {
          // 아군 거점 지키기: 적이 압도적이면 성 안으로
          const near = hyp(a.x - g.p.x, a.y - g.p.y) < 2.5;
          if (near) {
            if (g.p.kind === 'castle' && g.threat > (g.own + placePow(G, g.p)) * 1.4 && a.inPl < 0) enterPlace(G, a, g.p);
            else if (a.st === 'march') SIM.stop(G, a);
            a.aiHold = g.threat > 0;
          } else if (a.dest !== g.p.v) order(G, a, g.p.v, { fm: d > 30 && g.threat > 0 });
          continue;
        }
        a.aiHold = false;
        if (ready) {
          if (a.inPl >= 0) SIM.leavePlace(G, a);
          if (a.dest !== g.p.v || !a.path) { if (hyp(a.x - g.p.x, a.y - g.p.y) > 2.5) order(G, a, g.p.v, { fm: d > 40 && (S.fm || false) }); else if (g.p.kind === 'castle' && g.p.side !== side && defenders(G, g.p).length && a.st !== 'siege') { a.st = 'siege'; a.siege = g.p.id; a.ord = 'siege'; } }
        } else {
          // 집결지: 목표에서 18 km 앞의 꼭짓점
          const stage = stagePoint(G, r, g.p.v, 18);
          if (stage >= 0 && a.dest !== stage && hyp(a.x - G.M.vx[stage], a.y - G.M.vy[stage]) > 3) order(G, a, stage, {});
          else if (stage < 0 && a.st === 'march') SIM.stop(G, a);
        }
      }
    }
    // 고립 위험: 근처의 압도적인 적
    for (const a of free) {
      if (a.aiHold || a.inPl >= 0) continue;
      const e = enemyNear(G, side, a.x, a.y, 14), f = friendNear(G, side, a.x, a.y, 10, a) + strength(G, a);
      if (e > f * (S.fear || 1.7)) { const p = G.places.filter(p => p.side === side && p.kind === 'castle').sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y))[0]; if (p) { if (hyp(p.x - a.x, p.y - a.y) < 2.5) enterPlace(G, a, p); else order(G, a, p.v, { ord: 'enter' }); } }
    }
  }
  // 목표까지 길에서 km 만큼 떨어진 점
  function stagePoint(G, r, tv, km) {
    let v = tv, acc = 0; const M = G.M;
    while (v >= 0 && r.prev[v] >= 0) { const u = r.prev[v]; acc += hyp(M.vx[v] - M.vx[u], M.vy[v] - M.vy[u]); v = u; if (acc >= km) return v; }
    return -1;
  }
  return { tick, plan };
})();
if (typeof module !== 'undefined') module.exports.AI = AI;
