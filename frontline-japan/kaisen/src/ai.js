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
      for (const a of own) {
        if (a.fixed || a.inPl >= 0) continue;
        const hold = a.aiHold && a.mor >= 30;
        const bad = (a.mor < 35 && r < 0.9) || (a.mor < 55 && r < 0.6) || r < 0.33;
        if ((night && r < 0.75 && !hold) || (B.hrs >= 3 && r < 0.45 && !hold) || bad && !hold) withdraw(G, a);
        else if (night && h === 22 && B.att === side && r < 1.1 && !hold) withdraw(G, a);
      }
    }
  }

  /* ---------- 작전 ---------- */
  function plan(G, side) {
    const sc = G.sc, S = (sc.ai && sc.ai[side] && sc.ai[side](G)) || {};
    const L = mine(G, side);
    // 이미 가진 거점을 '빼앗을' 까닭은 없다
    const goals = (S.goals || defaultGoals(G, side)).map(g => ({ ...g, p: G.PL[g.key] })).filter(g => g.p && (g.hold || g.p.side !== side));
    const post = S.post || {};
    const free = [];
    for (const a of L) {
      if (a.bat >= 0 || a.st === 'rout' || a.fixed) continue;
      if (SIM.locked(G, a)) { const ps = a.tag && post[a.tag]; if (!(ps && ps.lockOK)) continue; }
      const ps = (a.tag && post[a.tag]) || null;
      if (ps && !a.passive && !a.waver && a.inPl < 0 && (a.mor < 38 || menOf(a) < a.men0 * 0.3 || (a.resting && a.mor < 60))) { rest(G, a); continue; }
      if (ps) { a.resting = false; doPost(G, a, ps); continue; }
      a.aiHold = false;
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
    a.resting = true; a.aiHold = false;
    if (a.inPl >= 0) return;
    const p = G.places.filter(p => p.side === a.side && p.kind === 'castle' && !p.sg).sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y))[0];
    if (p && hyp(p.x - a.x, p.y - a.y) < 3) { enterPlace(G, a, p); return; }
    if (p && hyp(p.x - a.x, p.y - a.y) < 120) order(G, a, p.v, { ord: 'enter' });
  }
  function doPost(G, a, ps) {
    if (ps.hold) { if (a.st === 'march') SIM.stop(G, a); a.aiHold = true; if (ps.enter && a.inPl < 0) { const p = SIM.nearPlace(G, a.x, a.y, 3); if (p && p.side === a.side) enterPlace(G, a, p); } return; }
    if (ps.follow) { const b = G.armies.find(b => !b.dead && b.tag === ps.follow); if (b && hyp(a.x - b.x, a.y - b.y) > 4 && goNeed(G, a, b.v)) order(G, a, b.v, { fm: false }); return; }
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
      if (a.dest !== p.v || !a.path) safeGo(G, a, p.v, { fm: !!ps.fm, ord: ps.enter ? 'enter' : 'move' }, p.side !== a.side && p.side !== 0 ? 0 : 6);
    }
  }
  // 아직 그 꼭짓점에 있지 않고, 그리로 가는 길도 없으면 다시 길을 낸다
  const goNeed = (G, a, v) => a.v !== v && (a.dest !== v || !a.path || !a.path.length) || (a.v === v && a.path && a.path.length && a.dest !== v);
  // 적을 피해서 가는 길이 있으면 그 길로, 없으면 곧장
  function safeGo(G, a, v, o, r) {
    if (r > 0) { const blk = SIM.enemyBlock(G, a.side, r); if (order(G, a, v, Object.assign({ block: blk }, o))) return true; }
    return order(G, a, v, o);
  }
  function defaultGoals(G, side) {
    const g = [];
    for (const p of G.places) {
      if (p.side !== side && p.vp > 0) g.push({ key: p.key, w: p.vp });
      else if (p.side === side && p.vp >= 3) g.push({ key: p.key, w: p.vp * 0.6, hold: true });
    }
    return g;
  }
  // 거점에서 모든 꼭짓점까지의 시간 (가도망은 바뀌지 않으므로 한 번만 계산)
  function field(G, p) {
    if (!G._fld) G._fld = new Map();
    let f = G._fld.get(p.id); if (!f) { f = dij(G, [[p.v, 0]], {}); G._fld.set(p.id, { dist: new Float32Array(f.dist), prev: f.prev }); f = G._fld.get(p.id); }
    return f;
  }
  function armyD(G, a, f) { let d = Infinity; for (const [v, c] of SIM.srcOf(G, a)) d = Math.min(d, f.dist[v] + c); return d; }
  // 목표를 향한 길에서 남은 시간이 h 이하가 되는 첫 꼭짓점
  function stageV(G, a, f, h) {
    let v = a.path && a.path.length && a.prog > 0 && f.dist[a.path[0]] < f.dist[a.v] ? a.path[0] : a.v, n = 0;
    if (f.dist[v] <= h) return -1;
    while (v >= 0 && f.dist[v] > h && n++ < 5000) v = f.prev[v];
    return v;
  }
  // 같은 자리의 소부대를 합친다
  function mergeSmall(G, side, free, post) {
    for (let i = 0; i < free.length; i++) {
      const a = free[i]; if (a.dead || a.bat >= 0 || (a.tag && post[a.tag]) || a.inPl >= 0) continue;
      for (let j = i + 1; j < free.length; j++) {
        const b = free[j]; if (b.dead || b.bat >= 0 || (b.tag && post[b.tag]) || b.inPl >= 0) continue;
        if (hyp(a.x - b.x, a.y - b.y) > 2 || menOf(a) + menOf(b) > 24000) continue;
        if (menOf(b) > 4000 && menOf(a) > 4000) continue;
        const [big, small] = menOf(a) >= menOf(b) ? [a, b] : [b, a];
        SIM.merge(G, big, small);
      }
    }
    return free.filter(a => !a.dead);
  }
  function assign(G, side, free, goals, S) {
    free = mergeSmall(G, side, free, S.post || {});
    if (!free.length || !goals.length) return;
    const agg = S.agg == null ? 1 : S.agg, stageH = S.stageH || 7, massK = S.massK || 1.3;
    // 적 야전군도 목표가 된다: 가까이 모인 병력이 우세하면 직접 친다
    if (S.strike) {
      const foes = G.armies.filter(b => !b.dead && b.side !== side && b.inPl < 0 && b.st !== 'rout' && b.truce !== side && !b.passive && menOf(b) > 1500)
        .map(b => ({ b, s: strength(G, b) })).sort((x, y) => y.s - x.s).slice(0, 3);
      for (const { b, s: sb } of foes) {
        const home = G.places.some(p => p.side === side && p.vp >= 3 && hyp(p.x - b.x, p.y - b.y) < 45);
        goals.push({ key: 'army' + b.id, strike: b, w: (S.strike || 5) * clamp(sb / 8000, 0.5, 2.5) * (home ? 1.5 : 1), p: { id: -b.id, x: b.x, y: b.y, v: b.v, side: b.side, kind: 'army', vp: 0, walls: 0 } });
      }
    }
    for (const g of goals) {
      g.f = g.strike ? dij(G, [[g.p.v, 0]], { max: 200 }) : field(G, g.p);
      g.foe = enemyNear(G, side, g.p.x, g.p.y, 22) + (g.p.side !== side ? placePow(G, g.p) : 0);
      g.threat = g.p.side === side ? enemyNear(G, side, g.p.x, g.p.y, 40) : 0;
      g.own = 0; g.list = [];
      if (g.hold && g.threat < 1) g.w *= 0.25;
    }
    free.sort((a, b) => strength(G, b) - strength(G, a));
    for (const a of free) {
      let best = null, bs = -1; const sa = strength(G, a);
      for (const g of goals) {
        const d = armyD(G, a, g.f); if (!isFinite(d) || d > 500) continue;
        const need = g.hold ? g.threat * 0.8 : g.foe * massK;
        const lack = Math.max(0, need - g.own);
        const usef = g.hold ? (g.threat > 0 ? 1 : 0.3) : clamp((g.own + sa) / Math.max(1, need), 0.5, 1.3);
        let sc2 = g.w * usef / (1 + d / (S.reach || 36)) * (lack > 0 ? 1.25 : 0.7);
        if (!g.hold) sc2 *= agg;
        if (sc2 > bs) { bs = sc2; best = g; }
      }
      if (!best) continue;
      a._d = armyD(G, a, best.f); best.own += sa; best.list.push(a);
      if (typeof process !== 'undefined' && process.env.AIDBG && G.t % 240 < 3) console.log('AI', side, (G.t / 24).toFixed(1), a.nm, Math.round(menOf(a)), '→', best.key, 'd', a._d.toFixed(0), 'foe', Math.round(best.foe), 'threat', Math.round(best.threat || 0), 'w', best.w.toFixed(1));
    }
    for (const g of goals) {
      if (!g.list.length) continue;
      if (g.hold) {
        for (const a of g.list) {
          const near = hyp(a.x - g.p.x, a.y - g.p.y) < 2.5;
          if (near) {
            if (g.p.kind === 'castle' && g.threat > (g.own + placePow(G, g.p)) * 1.4 && a.inPl < 0) enterPlace(G, a, g.p);
            else if (a.st === 'march') SIM.stop(G, a);
            a.aiHold = g.threat > 0;
          } else if (goNeed(G, a, g.p.v)) safeGo(G, a, g.p.v, { fm: a._d > 30 && g.threat > 0 }, 6);
        }
        continue;
      }
      // 집결지에 모인 병력으로만 친다
      if (!G._pat) G._pat = {};
      const pk = side + ':' + (g.strike ? 'strike' : g.key), pat = G._pat[pk] || 0;
      const need = g.foe * massK * Math.max(0.7, 1 - pat / (24 * 40));
      let near = 0; for (const a of g.list) if (a._d <= stageH + 2) near += strength(G, a);
      const ready = near >= need || need < 50;
      G._pat[pk] = ready ? Math.max(0, pat - PERIOD * 2) : pat + PERIOD;
      for (const a of g.list) {
        a.aiHold = false;
        const atTgt = hyp(a.x - g.p.x, a.y - g.p.y) < 2.5;
        if (atTgt) {
          if (g.p.kind === 'castle' && g.p.side !== side && SIM.defenders(G, g.p).length && a.st !== 'siege') { a.st = 'siege'; a.siege = g.p.id; a.ord = 'siege'; a.path = null; }
          continue;
        }
        if (g.strike) {
          if (ready && a._d <= stageH + 4) { if (a.inPl >= 0) SIM.leavePlace(G, a); if (a.tgtA !== g.strike.id) attackArmy(G, a, g.strike); }
          else if (!ready) { const sv = stageV(G, a, g.f, stageH + 3); if (sv >= 0 && goNeed(G, a, sv)) safeGo(G, a, sv, {}, 5); else if (sv < 0 && a.st === 'march') SIM.stop(G, a); }
          continue;
        }
        if (a._d <= stageH + 2) {
          if (ready) { if (a.inPl >= 0) SIM.leavePlace(G, a); if (goNeed(G, a, g.p.v)) order(G, a, g.p.v, { fm: false }); }
          else if (a.st === 'march' && a.dest === g.p.v) SIM.stop(G, a);
        } else {
          const sv = stageV(G, a, g.f, stageH);
          if (sv >= 0 && goNeed(G, a, sv)) { if (a.inPl >= 0) SIM.leavePlace(G, a); safeGo(G, a, sv, { fm: a._d > 40 && !!S.fm }, 5); }
        }
      }
    }
    // 고립 위험: 근처의 압도적인 적
    for (const a of free) {
      if (a.aiHold || a.inPl >= 0 || a.dead) continue;
      const e = enemyNear(G, side, a.x, a.y, 18), f = friendNear(G, side, a.x, a.y, 12, a) + strength(G, a);
      if (e > f * (S.fear || 1.7) * (a.mor < 60 ? 0.65 : 1)) { const p = G.places.filter(p => p.side === side && p.kind === 'castle' && !p.sg).sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y))[0]; if (p) { if (hyp(p.x - a.x, p.y - a.y) < 2.5) enterPlace(G, a, p); else safeGo(G, a, p.v, { ord: 'enter' }, 5); } }
    }
  }
  return { tick, plan };
})();
if (typeof module !== 'undefined') module.exports.AI = AI;
