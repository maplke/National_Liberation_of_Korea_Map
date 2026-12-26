/* ===== ai.js ===== */
'use strict';
/* ============================================================
   군세 AI: 목표 거점을 고르고, 모여서 치고, 불리하면 성으로 물러난다
   시나리오는 ai[side](G) 로 목표와 군세별 지시(post)를 준다
   ============================================================ */
const AI = (() => {
  const { hyp, clamp, menOf, dij, strength, order, assault, defenders, withdraw, inBattle, retreatTo, attackArmy } = SIM;
  const enterPlace = SIM.enterFit; // 성이 차면 적이 가까울 때만 나누어 들고, 아니면 성 밖에 머문다
  const PERIOD = 3;
  /* ---------- 판단하는 장수 ----------
     적의 세는 지금 판단하는 장수(EYE)의 눈으로 본다. 온 편의 일은 총대장이, 제 군세의 일은 그 군세의 장수가 정한다 */
  let EYE = null;
  const mind = a => GEN.mind(SIM.AB(a));
  // 싸움을 걸지는 총대장 곁(하루 거리 안)에 있으면 총대장이 정한다. 저돌한 장수만 제 뜻대로 덤빈다
  function chief(G, a) { const s = supreme(G, a.side); return s && s !== a && mind(a).per !== 'rash' && s.st !== 'rout' && hyp(s.x - a.x, s.y - a.y) < 18 ? s : a; }
  function supreme(G, side) { let b = null, bs = -1; for (const a of G.armies) if (!a.dead && a.side === side && !a.passive && !a.waver) { const s = menOf(a) + (a.hq ? 1e6 : 0); if (s > bs) { bs = s; b = a; } } return b; }
  const foeS = (G, b) => EYE && EYE.side !== b.side ? strength(G, b) * GEN.see(mind(EYE), G.seed | 0, EYE.id, b.id, G.t) : strength(G, b);
  const foeSum = (G, L) => L.reduce((t, a) => t + foeS(G, a), 0);
  const seeAs = (a, fn) => { const e = EYE; EYE = a; try { return fn(); } finally { EYE = e; } };
  function tick(G, side) {
    if (G.over) return;
    EYE = supreme(G, side); if (!EYE) return;
    battles(G, side);
    // 때를 맞춰 떠나기로 한 군세
    for (const a of G.armies) if (!a.dead && a.side === side && a.tac && a.tac.at != null && G.t >= a.tac.at) { a.tac.at = null; const T = G.A.get(a.tac.id); if (a.bat < 0 && a.st !== 'rout' && T && !T.dead && a.tgtA !== T.id) { if (a.inPl >= 0) SIM.leavePlace(G, a); const fm = a.tac.fm; if (attackArmy(G, a, T)) a.fm = !!fm; } }
    const per = G.dif ? G.dif.period : PERIOD;
    if ((G.t + side) % per) return;
    plan(G, side);
  }
  // AI가 움직이는 군세: 플레이어 진영이면 따르지 않는 군세(소극·내통·고정)만
  function mine(G, side) {
    return G.armies.filter(a => !a.dead && a.side === side && (G.player !== side || a.passive || a.waver || a.fixed || SIM.locked(G, a)));
  }
  // 시나리오 꼬리표로 군세를 찾는다 (합쳐진 군세에 장수로 들어 있어도)
  const tagged = (G, tag, side) => G.armies.find(b => !b.dead && b.tag === tag && (!side || b.side === side)) || G.armies.find(b => !b.dead && (!side || b.side === side) && (b.gens || []).some(g => g.tag === tag)) || null;
  const baseStr = (G, L) => L.reduce((t, a) => t + strength(G, a), 0);
  /* 강습에 드는 힘 (수비대의 몇 배): 실제로 붙여 본 값. 성벽 0–5단, 성벽이 무너질수록 준다 */
  const ASK = [2.2, 3, 3.9, 4.9, 6.9, 9.5];
  const assaultNeed = p => { const w = clamp(p.walls || 0, 0, 5), i = Math.floor(w), k = ASK[i] + ((ASK[i + 1] || ASK[i]) - ASK[i]) * (w - i); const br = (p.sg && p.sg.breach) || 0; return Math.max(1.6, k * (1 - 0.5 * br) * (1 + (2.5 + 3 * (p.steep || 0)) * (p.steep || 0) * (1 - br))); };
  // 이 병력으로 에워싸면 며칠이면 떨어지는가 (강습 · 무너진 성벽 · 굶주림 가운데 가장 빠른 길)
  function siegeDays(G, p, men, str) {
    const D = defenders(G, p); if (!D.length) return 1;
    const ds = Math.max(1, foeSum(G, D)), dm = Math.max(1, D.reduce((t, a) => t + menOf(a), 0)), br = (p.sg && p.sg.breach) || 0;
    const w = clamp(p.walls || 0, 0, 5), i = Math.floor(w), k = ASK[i] + ((ASK[i + 1] || ASK[i]) - ASK[i]) * (w - i);
    const rate = 0.025 * clamp(men / (dm + 300), 0.3, 5) / (1 + w * 0.8 + (p.steep || 0) * 1.5) * (G.sc.sgK || 1);
    const brk = clamp((1 - str / (ds * k)) / 0.5, 0, 1), d1 = Math.max(0, brk - br) / Math.max(1e-4, rate);
    const ring = clamp(men / SIM.siegeNeed(p, dm) + 0.5 /* 付城이 다 서면 */ - ((p.sg && (p.sg.wo || 0) + (p.sg.rl || 0)) || 0), 0.1, 1), line = p.sg ? p.sg.line || 0 : 0.6, eat = Math.max(0.02, 1 - (1 - ring) * (line > 0 ? 2.2 * line : 0.45)) * dm / Math.max(1500, p.cap || 3000), d2 = Math.max(0, p.food) / Math.max(1e-4, eat);
    return 2 + Math.min(d1, d2);
  }
  // 이 군세를 따라다니는 군세들 (각본의 follow): 셈할 때 한 몸으로 본다
  function trainOf(G, a, post) { if (!post) return []; const tg = new Set((a.gens || []).map(g => g.tag).concat(a.tag).filter(Boolean)); return G.armies.filter(b => b !== a && !b.dead && b.side === a.side && b.tag && post[b.tag] && tg.has(post[b.tag].follow) && !b.resting && b.st !== 'rout' && b.bat < 0 && hyp(b.x - a.x, b.y - a.y) < 16); }
  function placePow(G, p) { let s = 0; for (const a of defenders(G, p)) s += foeS(G, a); return s * (1 + p.walls * 0.55); }
  function enemyNear(G, side, x, y, r) { let s = 0; for (const b of G.armies) if (!b.dead && b.side !== side && b.inPl < 0 && b.st !== 'rout' && !(b.truce === side) && hyp(b.x - x, b.y - y) < r) s += foeS(G, b); return s; }
  function friendNear(G, side, x, y, r, skip) { let s = 0; for (const b of G.armies) if (!b.dead && b.side === side && b !== skip && b.inPl < 0 && b.st !== 'rout' && !b.passive && !b.waver && hyp(b.x - x, b.y - y) < r) s += strength(G, b); return s; }

  /* ---------- 회전 중 판단 ---------- */
  // 이 회전으로 오고 있는 아군 (가세하러 가는 중)
  function incoming(G, side, B) { let s = 0; for (const a of G.armies) if (!a.dead && a.side === side && a.bat < 0 && a.tac && a.tac.k === 'reinf' && a.tac.bat === B.id && hyp(a.x - B.x, a.y - B.y) < 14) s += strength(G, a) * (hyp(a.x - B.x, a.y - B.y) < 8 ? 0.8 : 0.5); return s; }
  // 물러난 군세는 한동안 다시 덤비지 않는다 (같은 적에게 거듭 부딪히지 않게)
  function wd(G, a) {
    const T = a.tac; if (!withdraw(G, a)) return; // 길이 없으면 남아 싸운다
    a.tac = null; a.tacCD = G.t + 30; if (a.dead || a.st === 'rout') return;
    const c = shelter(G, a); if (c) { enterPlace(G, a, c); a.fleeT = G.t + 36; return; } /* 곁에 아군 성이 있으면 그리로 든다 */
    if (T && T.home != null) { const p = G.places[T.home]; if (p && p.side === a.side) { a.path = null; if (hyp(p.x - a.x, p.y - a.y) < 3) enterPlace(G, a, p); else order(G, a, p.v, { force: true, ord: 'enter' }); if (p.sg || p) p.sortT = G.t + 72; } }
    a.wdGo = a.st === 'march' ? G.t + 30 : 0; } // 물러나는 걸음은 하루 남짓 그대로 간다 (한 시간 만에 멈춰 도로 붙잡히지 않게)
  // 바로 곁의 아군 성 (포위되어 있어도 성문은 열어 준다)
  function shelter(G, a) { return G.places.find(p => p.side === a.side && p.kind === 'castle' && hyp(p.x - a.x, p.y - a.y) < 3 && SIM.roomLeft(G, p, a) >= menOf(a) * 0.5) || null; }
  function battles(G, side) {
    const h = SIM.hourOf(G), M = mine(G, side);
    for (const B of G.battles) {
      const own = inBattle(G, B, side).filter(a => M.includes(a)); if (!own.length) continue;
      const foe = inBattle(G, B, 3 - side); let po = 0, pf = 0, fm = 0, fmen = 0;
      for (const a of inBattle(G, B, side)) po += strength(G, a); for (const a of foe) { pf += strength(G, a); const m = menOf(a); fm += a.mor * m; fmen += m; }
      po += incoming(G, side, B);
      const r0 = po / Math.max(1, pf);
      const night = !SIM.daylight(h);
      const castle = B.assault >= 0 && B.def === side;
      if (castle) continue;
      // 상대가 곧 무너질 듯하면 버틴다
      const foeShaky = fmen > 0 && fm / fmen < 30;
      for (const a of own) {
        if (a.fixed || a.inPl >= 0) continue;
        // 장수 성향: 신중하면 일찍 물러나고, 용맹·저돌이면 끝까지 버틴다
        const m = mind(a), per = m.per, pk = per === 'cautious' ? 1.15 : per === 'rash' ? 0.85 : per === 'bold' ? 0.93 : 1;
        if (m.lag > 4 && (G.t + a.id) % 2) continue; // 통솔이 낮으면 형세가 기운 것을 늦게 안다
        const r = r0 / Math.sqrt(GEN.see(m, G.seed | 0, a.id, B.id + 5000, G.t)); // 맞붙은 적은 멀리서 볼 때보다 덜 틀린다
        const hold = (a.aiHold && a.mor >= 30) || (foeShaky && a.mor >= 28 && r > 0.5);
        const bad = (a.mor < 35 * pk && r < 0.9 * pk) || (a.mor < 55 * pk && r < 0.6 * pk) || r < 0.33 * pk;
        if ((night && r < 0.75 && !hold) || (B.hrs >= 3 && r < 0.45 && !hold) || bad && !hold) wd(G, a);
        else if (night && h === 22 && B.att === side && r < 0.85 && !hold) wd(G, a);
      }
    }
  }

  /* ---------- 작전 ---------- */
  // 사람을 상대할 때는 짜인 각본보다 형세를 따른다 (G.aiAdapt 로 강제할 수 있다)
  const adapt = (G, side) => G.aiAdapt ? !!G.aiAdapt[side] : (G.player > 0 && G.player !== side && (!G.dif || G.dif.adapt));
  // 대치: 거점도 병력도 며칠째 그대로면 문턱을 조금씩 낮춘다 (0: 갓 움직임, 1: 오래 묶임)
  function frozen(G, side) {
    let sg = 0; for (const p of G.places) sg = (sg * 3 + p.side) % 1000003; const k = sg + ':' + Math.floor((G.sides[1].lost + G.sides[2].lost) / 2500);
    if (G._frK !== k) { G._frK = k; G._frT = G.t; }
    return clamp(((G.t - G._frT) / 24 - 7) / 21, 0, 1);
  }
  // 승리 조건을 읽고 목표의 무게를 고친다: 거의 이룬 갈래는 마저 이루고, 갖춘 조건은 날수가 찰 때까지 지키며, 상대가 이루어 가는 갈래는 막는다
  function aimGoals(G, side, goals) {
    if (!SIM.aimsOf || !G.sc.aims) return;
    const add = (k, w, hold) => { const p = G.PL[k]; if (!p) return; const g = goals.find(g => g.key === p.key && !!g.hold === hold); if (g) g.w = Math.max(g.w, w); else goals.push({ key: p.key, w, hold, p }); };
    const late = clamp(G.t / (G.sc.days * 24), 0, 1);
    for (const s of [1, 2]) for (const r of SIM.aimsOf(G, s)) {
      if (r.a.out || r.wait && r.a.from * 24 - G.t > 240) continue;
      const near = r.a.end ? r.fr * late : r.fr; if (near < 0.45 && !r.ok) continue;
      for (const q of r.parts) for (const x of q.l || []) {
        const p = G.PL[x.k], cnt = r.t0 != null ? 1 : 0;
        if (s === side) { if (p.side === side) { if (r.ok || near > 0.7) add(x.k, 4 + 5 * near + 4 * cnt, true); } else if (!q.ok && 'ok' in x) add(x.k, 3 + 7 * near, false); }
        else if (p.side === side) { if (!q.ok && 'ok' in x) add(x.k, 3 + 6 * near, true); } else if ('ok' in x && (cnt || near > 0.8)) add(x.k, 5 + 5 * cnt, false);
      }
    }
  }
  function plan(G, side) {
    const FZ = G._fz || (G._fz = {}); FZ[side] = adapt(G, side) ? frozen(G, side) : 0;
    const sc = G.sc, S = (sc.ai && sc.ai[side] && sc.ai[side](G)) || {};
    const L = mine(G, side), AD = adapt(G, side), SUP = EYE = supreme(G, side); if (!SUP) return;
    // 이미 가진 거점을 '빼앗을' 까닭은 없다
    const goals = (S.goals || defaultGoals(G, side)).map(g => ({ ...g, p: G.PL[g.key] })).filter(g => g.p && (g.hold || g.p.side !== side));
    const post = S.post || {};
    aimGoals(G, side, goals);
    const danger = AD ? dangerGoals(G, side, goals) : [];
    if (AD) release(G, side, L, danger, post); else for (const a of L) a.rel = null;
    // 後詰: 포위된 아군 성을 구하러 간다 (병량이 줄수록 서두른다)
    for (const p of G.places) {
      if (p.side !== side || !p.sg || p.vp < 1) continue;
      const bes = G.armies.filter(b => !b.dead && b.siege === p.id && b.side !== side && b.inPl < 0 && b.st !== 'rout'); if (!bes.length) continue;
      const b = bes.slice().sort((x, y) => strength(G, y) - strength(G, x))[0], tk = p.sg.tsuke || 0;
      goals.push({ key: 'relief' + p.id, strike: b, relief: p.id, w: (4 + p.vp * 1.5) * (p.food < 15 ? 1.6 : 1) * (1 - 0.4 * tk), p: { id: -b.id, x: b.x, y: b.y, v: b.v, side: b.side, kind: 'army', vp: 0, walls: 0 } });
    }
    // 나흘 넘게 제자리에 묶인 목표는 열흘쯤 접어 두고 다른 길을 찾는다
    const ST = G._stale || (G._stale = {});
    if (AD) for (const a of L) {
      if (!a.goal || a.st !== 'idle' || a.v !== a._sv || a.goal.key !== a._sk) { a._sv = a.v; a._sk = a.goal && a.goal.key; a._svT = G.t; continue; }
      const p = G.PL[a.goal.key]; if (G.t - a._svT > 96 && p && p.side !== side && hyp(a.x - p.x, a.y - p.y) > 4) { ST[side + ':' + a.goal.key] = G.t + 240; a.goal = null; a._svT = G.t; }
    }
    for (const g of goals) if (!g.hold && G.t < (ST[side + ':' + g.key] || 0)) g.w *= 0.3;
    const free = [];
    for (const a of L) {
      if (a.bat >= 0 || a.st === 'rout' || a.fixed) { if (a.st === 'rout') a.tac = null; continue; }
      if (a.mask != null) { if (maskKeep(G, a)) continue; endMask(G, a); }
      if (a.tac && !tacKeep(G, a)) endTac(G, a);
      if (a.tac) continue;
      if (SIM.locked(G, a)) { const ps = a.tag && post[a.tag]; if (!(ps && ps.lockOK)) continue; }
      let ps = (a.tag && post[a.tag]) || null;
      if (ps && ps.follow) { const b = tagged(G, ps.follow, side); if (!b || b === a) ps = null; else if (b.inPl >= 0 && b.resting && a.mor > 60) ps = null; } // 따를 장수가 없거나 성안에서 추스르는 중이면 제 몫을 한다
      if (a.st === 'march' && a.inPl < 0 && G.t < (a.wdGo || 0)) continue;
      // 각본의 자리가 조용하고 가까운 다른 거점이 위태로우면 각본을 접고 구하러 간다 (release 가 정한 군세만)
      if (ps && a.rel) ps = null;
      // 성안에서 추스르는 군세는 기세가 돌아올 때까지 내보내지 않는다
      if (ps && AD && a.inPl >= 0 && !a.passive && !a.waver && (a.mor < 45 || (a.resting && a.mor < 62)) && !G.places[a.inPl].sg) { a.resting = true; continue; }
      // 큰 적을 피해 물러나는 중: 성에 들어 하루 반은 형세를 본다 (곧바로 되돌아 나가지 않는다)
      if (AD && G.t < (a.fleeT || 0) && !a.passive && !a.waver && (a.inPl >= 0 ? !G.places[a.inPl].sg : a.st === 'march' && a.ord === 'enter')) continue;
      if (ps && !a.passive && !a.waver && a.inPl < 0 && (a.mor < mind(a).low || (menOf(a) < a.men0 * 0.3 && a.mor < 60) || (a.resting && a.mor < 60))) { rest(G, a); continue; }
      if (ps && AD && !a.passive && !a.waver && a.inPl < 0 && (ps.stay || ps.hold) && overwhelmed(G, side, a, 2.3)) { flee(G, a); continue; }
      if (ps) { a.resting = false; doPost(G, a, ps); continue; }
      a.aiHold = false;
      if (a.passive || a.waver) continue;
      // 성안 수비대: 주둔을 지시받은 군세는 그대로
      if (a.inPl >= 0 && (a.gar || G.places[a.inPl].sg)) continue;
      // 쉬어야 하는 군세
      // 정치가 높으면 병량이 줄어드는 것을 보고 일찍 돌아서고, 낮으면 떨어질 때까지 나아간다
      const m = mind(a), low = a.st !== 'siege' && a.fedY !== true ? 0.5 + 4 * clamp((m.adm - 0.3) / 0.7, 0, 1) : 0.5;
      if (a.inPl < 0 && a.food < low || a.mor < m.low || a.food < 0.5 || (menOf(a) < a.men0 * 0.3 && a.mor < 60)) { if (a.st !== 'march' || a.ord !== 'enter') rest(G, a); continue; }
      if (a.resting && (a.mor < m.low + 24 || (a.inPl >= 0 && !G.places[a.inPl].sg && a.food < low * 2))) continue;
      a.resting = false;
      // 공성 중: 강습할지 따진다
      if (a.st === 'siege' && a.siege >= 0) {
        EYE = a;
        const p = G.places[a.siege]; const bes = G.armies.filter(b => !b.dead && b.side === side && b.siege === p.id && b.bat < 0);
        const ps2 = baseStr(G, bes), pd = Math.max(1, foeSum(G, defenders(G, p))) * assaultNeed(p);
        const eta = siegeDays(G, p, bes.reduce((t, b) => t + menOf(b), 0), ps2), ripe = ps2 > pd * 1.12 * (m.K > 1 ? 1.15 : m.K < 0.85 ? 0.92 : 1);
        const relief = enemyNear(G, side, p.x, p.y, 25);
        EYE = SUP;
        if (relief > ps2 * 1.2) { free.push(a); continue; }
        // 떨어뜨릴 가망이 없거나 먹을 것이 먼저 떨어지면 에움을 풀고 다른 일을 찾는다
        const left = sc.days - G.t / 24, fd = Math.min(...bes.map(b => b.food));
        if (!ripe && (eta > Math.min(left, 60) || (fd < 1 + 4 * m.adm && eta > fd + 6))) { (p.noSg = p.noSg || {})[side] = G.t + 24 * 15; a.tsuke = false; a.goal = null; free.push(a); continue; }

        // 오래 걸릴 포위는 付城을 쌓아 굶기고, 이틀마다 사자를 보낸다 (조략)
        if (!a.tsuke && !ripe && (p.walls >= 2 || (p.sg && p.sg.ring < 0.85))) a.tsuke = true;
        a.watch = !!(p.sg && p.sg.alert > 0.4 && m.per !== 'rash'); // 한 번 야습을 당하면 며칠은 밤에 파수를 세운다
        if (p.sg && G.t >= (p.chouT || 0) && SIM.chouChance(G, a, p) > 0.12) { SIM.persuadeCastle(G, a, p); if (p.side === side) continue; }
        if (ripe && relief < ps2 * 0.45 && bes.every(b => b.mor >= 50 && b.fat < 60) && SIM.daylight(SIM.hourOf(G) + 2)) { if (G.rng() < 0.6) assault(G, a); }
        continue;
      }
      // 통솔이 낮으면 새 명이 늦게 돈다: 가던 길을 몇 시간 더 간다
      if (m.lag > 3 && a.st === 'march' && a.goal && G.t - (a._thk || -99) < m.lag) continue;
      a._thk = G.t; free.push(a);
    }
    if (AD) leaveGuard(G, side);
    assign(G, side, free.filter(a => !a.dead), goals, S);
    if (AD) prudence(G, side);
    tactics(G, side, S, post, AD);
  }
  /* ---------- 뒤에 남는 성 ----------
     적이 버틴 성을 지나쳐 가면 그 둘레를 지나는 수송이 습격으로 줄어든다. 가기 전에 셈한다:
     뒤에 남는 성 때문에 보급이 얼마나 줄고, 품에 지닌 병량으로 그 일을 끝낼 수 있는가 */
  function rearOf(G, side, p) {
    const C = G._rear || (G._rear = {}), key = side + ':' + p.id; if (C[key]) return C[key];
    const R = G.supR && G.supR[side], out = { keep: 1, extra: 0, by: [] }; if (!R) return out;
    // 목표 둘레(3~14km)에서 짐이 가장 잘 닿는 자리
    let bv = -1, bd = Infinity, v0 = -1, d0 = Infinity; const M = G.M, cx = Math.floor(p.x / 4), cy = Math.floor(p.y / 4);
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const L = M.vg.get((cx + i) * 4096 + cy + j); if (L) for (const v of L) { const d = hyp(M.vx[v] - p.x, M.vy[v] - p.y); if (d < 3 || d > 14) continue; if (R.dist[v] < bd) { bd = R.dist[v]; bv = v; } if (R.dist0[v] < d0) { d0 = R.dist0[v]; v0 = v; } } }
    if (!isFinite(d0)) { C[key] = out; return out; } // 어차피 보급선 밖: 성 탓이 아니다
    out.keep = bv >= 0 ? SIM.supEff(bd) : 0; out.extra = bv >= 0 ? Math.max(0, bd - d0) : 4.5;
    const hp = R.blk.hp, hz = R.blk.hz;
    if (bv >= 0) { let u = bv, n = 0; while (u >= 0 && n++ < 5000) { const q = hz[u] > 0 ? hp[u] : -1; if (q >= 0 && q !== p.id && !out.by.includes(q)) out.by.push(q); u = R.prev[u]; } }
    else { // 아주 끊긴 곳: 곧은 길 위에서 막고 선 성을 찾는다
      const f = field(G, p); let s = -1, sd = Infinity; for (const q of G.places) if (q.side === side && SIM.SUP_OUT[q.kind] && !q.sg && f.dist[q.v] < sd) { sd = f.dist[q.v]; s = q.v; }
      let n = 0; while (s >= 0 && n++ < 5000) { const q = hz[s] > 0 ? hp[s] : -1; if (q >= 0 && q !== p.id && !out.by.includes(q)) out.by.push(q); s = f.prev[s]; }
    }
    C[key] = out; return out;
  }
  // 목표로 가는 길에 뒤에 남을 성을 보고 목표의 값을 고친다. 버틸 수 있으면 지나치고, 못 버티면 그 성부터 친다
  function weighRear(G, side, goals, free, S) {
    const add = new Map(), food = free.length ? free.reduce((t, a) => t + a.food, 0) / free.length : 8;
    for (const g of goals) {
      if (g.hold || g.strike) continue; const r = rearOf(G, side, g.p); g.rear = r.by; if (r.extra < 0.6 || !r.by.length) continue;
      let h = Infinity; for (const a of free) h = Math.min(h, armyD(G, a, field(G, g.p))); if (!isFinite(h)) continue;
      const men = free.reduce((t, a) => t + menOf(a), 0), str = baseStr(G, free), days = h / 12 + (g.p.kind === 'castle' ? Math.min(25, siegeDays(G, g.p, men, str)) : 2);
      const lack = Math.max(0, 1 - r.keep) * 0.7 * days, ok = lack < food * 0.8;
      g.w0 = g.w; g.w *= ok ? 1 / (1 + 0.08 * Math.min(3, r.extra)) : 0.45; g.dare = ok;
      for (const id of r.by.slice(0, 2)) add.set(id, Math.max(add.get(id) || 0, g.w0 * (ok ? 0.15 : 0.6)));
    }
    for (const [id, w] of add) { const p = G.places[id], g = goals.find(g => g.p === p); if (g) { if (!g.hold) g.w += w * 0.6; } else goals.push({ key: p.key, w, p, rear: [] }); }
  }
  // 지나치는 성에는 수비대를 묶어 둘 만큼을 떼어 남긴다 (감시 부대). 뗄 여유가 없으면 각오하고 간다
  function maskRear(G, side, goals, massK) {
    for (const g of goals) {
      if (g.hold || g.strike || !g.list.length || !g.rear || !g.rear.length) continue;
      for (const id of g.rear) {
        const q = G.places[id]; if (q === g.p || q.side !== 3 - side || q.sg || G.armies.some(b => !b.dead && b.side === side && b.mask === id)) continue;
        const gs = foeSum(G, defenders(G, q)); if (gs < 1) continue;
        // 통째로 맡길 만한 군세가 있으면 그 군세를 보낸다
        const w = g.list.filter(a => a.inPl < 0 && a.bat < 0 && a.st !== 'rout' && !SIM.locked(G, a) && strength(G, a) >= gs * 1.15 && strength(G, a) < gs * 2.6 && g.own - strength(G, a) >= g.foe * massK * 0.9 && armyD(G, a, field(G, q)) < 36).sort((x, y) => strength(G, x) - strength(G, y))[0];
        if (w && g.list.length > 1) { w.mask = id; w.maskT = G.t; w.goal = null; w.rel = null; g.own -= strength(G, w); g.list.splice(g.list.indexOf(w), 1); if (w.v !== q.v) order(G, w, q.v, { ord: 'siege' }); SIM.say(G, `${w.ldr}: ${q.nm}의 수비대를 묶어 두려고 남습니다`, { kind: 'info', side, x: w.x, y: w.y }); continue; }
        const a = g.list.filter(a => a.inPl < 0 && a.bat < 0 && a.st !== 'rout' && !SIM.locked(G, a) && !(a.tag && G.sc.keepTag) && menOf(a) >= 4000 && hyp(a.x - q.x, a.y - q.y) < 12).sort((x, y) => menOf(y) - menOf(x))[0]; if (!a) continue;
        const sm = strength(G, a) / menOf(a), n = Math.max(600, gs * 1.3 / sm); if (n > menOf(a) * 0.35 || g.own - n * sm < g.foe * massK * 0.8) continue;
        const u = {}, k = n / menOf(a); for (const t in a.units) u[t] = Math.floor(a.units[t] * k);
        const gA = a.gens.slice(), i = gA.findIndex((x, j) => j > 0 && !x.role && !x.hq && !x.tag), gB = i > 0 ? gA.splice(i, 1) : [];
        const r = SIM.reorg(G, a, null, u, gA, gB); if (!r || !r.b) continue; const b = r.b;
        b.mask = id; b.maskT = G.t; b.goal = null; b.tac = null; b.rel = null; if (!b.gens.length || !b.gens[0].tag) b.tag = null; order(G, b, q.v, { ord: 'siege' });
        if (G.log) SIM.say(G, `${b.ldr}: ${q.nm}의 수비대를 묶어 두려고 ${Math.round(menOf(b) / 100) * 100}명이 남습니다`, { kind: 'info', side, x: b.x, y: b.y });
      }
    }
  }
  function maskKeep(G, a) {
    const q = G.places[a.mask]; if (!q || q.side !== 3 - a.side || !defenders(G, q).length || G.t - a.maskT > 24 * 30) return false;
    if (a.bat >= 0 || a.food < 1 || a.mor < 30) return false;
    if (enemyNear(G, a.side, q.x, q.y, 14) > strength(G, a) * 1.3 || foeSum(G, defenders(G, q)) > strength(G, a) * 1.5) return false;
    // 지키던 까닭이 없어졌으면 (앞에 나간 아군이 없으면) 돌아간다
    if (G.t - a.maskT > 96 && !G.armies.some(b => !b.dead && b !== a && b.side === a.side && b.inPl < 0 && b.mask == null && hyp(b.x - q.x, b.y - q.y) < 90)) return false;
    if (hyp(a.x - q.x, a.y - q.y) < 2.5) { if (a.st !== 'siege') { a.path = null; a.st = 'siege'; a.siege = q.id; a.ord = 'siege'; } } else if (goNeed(G, a, q.v)) order(G, a, q.v, { ord: 'siege' });
    return true;
  }
  function endMask(G, a) { a.mask = null; if (a.st === 'siege') SIM.stop(G, a); a.siege = -1; }
  // 빼앗은 성을 비워 두지 않는다: 떠나기 전에 부대를 갈라 수비대로 남긴다
  function leaveGuard(G, side) {
    for (const p of G.places) {
      if (p.side !== side || p.kind !== 'castle' || p.vp < 4 || defenders(G, p).length) continue;
      const a = mine(G, side).filter(a => a.bat < 0 && a.st !== 'rout' && a.inPl < 0 && !a.passive && !a.waver && !a.fixed && !SIM.locked(G, a) && hyp(a.x - p.x, a.y - p.y) < 2.6).sort((x, y) => menOf(y) - menOf(x))[0];
      const m = a && mind(a); if (!a || m.adm < 0.28 || menOf(a) < 4000 || // 정치가 낮으면 빈 성을 두고 떠난다
         !G.armies.some(b => fieldFoe(b, side) && hyp(b.x - p.x, b.y - p.y) < 90)) continue;
      const n = clamp(menOf(a) * 0.12, 500, 500 + p.vp * 80) * (0.6 + 0.6 * m.adm), k = n / menOf(a), u = {}; for (const t in a.units) u[t] = Math.floor(a.units[t] * k);
      const r = SIM.reorg(G, a, null, u, a.gens.slice(), []); if (!r || !r.b) continue;
      r.b.gar = true; r.b.goal = null; r.b.tac = null; enterPlace(G, r.b, p);
    }
  }
  // 어느 군세든: 훨씬 큰 적이 하루 거리 안에 다가오면 들에 서서 맞지 않는다. 성이 곁이면 들고, 아니면 물러난다
  function prudence(G, side) {
    for (const a of mine(G, side)) {
      if (a.inPl >= 0 || a.bat >= 0 || a.st === 'rout' || a.passive || a.waver || a.fixed || SIM.locked(G, a) || a.tac) continue;
      let e = 0; EYE = a; for (const b of G.armies) if (fieldFoe(b, side)) { const d = hyp(b.x - a.x, b.y - a.y); if (d < 9) e += foeS(G, b); else if (d < 16) e += foeS(G, b) * 0.6; }
      EYE = supreme(G, side);
      if (!e) continue;
      if (a.st === 'march' && a.ord !== 'enter') gate(G, a, 18);
      const f = (strength(G, a) + friendNear(G, side, a.x, a.y, 9, a)) * defK(G, a), per = SIM.AB(a).per;
      if (e < f * ({ cautious: 1.35, rash: 2, bold: 1.8 }[per] || 1.55)) continue;
      const c = shelter(G, a); if (c) { enterPlace(G, a, c); a.fleeT = G.t + 36; a.goal = null; a.rel = null; a.aiHold = false; continue; }
      if (a.st === 'march' && a.ord === 'enter' && G.t < (a.fleeT || 0)) continue;
      flee(G, a);
    }
  }
  function flee(G, a) {
    // 가까운 성으로 가되, 큰 군세가 작은 성에 갇혀 굶지 않게 그릇을 본다
    const m = menOf(a), dd = p => hyp(p.x - a.x, p.y - a.y) + Math.max(0, m / Math.max(1500, p.cap || 3000) - 1.5) * 12 + (SIM.roomLeft(G, p, a) < m * 0.6 ? 25 : 0);
    const p = G.places.filter(p => p.side === a.side && p.kind === 'castle' && !p.sg).sort((p, q) => dd(p) - dd(q))[0];
    if (!p) return; a.aiHold = false; a.fleeT = G.t + 36; a.goal = null; a.rel = null;
    if (hyp(p.x - a.x, p.y - a.y) < 2.5) enterPlace(G, a, p); else if (a.dest !== p.v) safeGo(G, a, p.v, { ord: 'enter' }, 5);
  }
  function overwhelmed(G, side, a, k) { const e = enemyNear(G, side, a.x, a.y, 18), f = friendNear(G, side, a.x, a.y, 12, a) + strength(G, a); return e > f * k * (a.mor < 60 ? 0.65 : 1); }
  // 지키는 거점 가운데 적이 몰려와 위태로운 곳. 한번 위태롭다고 본 곳은 확실히 풀릴 때까지 그대로 본다 (판단이 오락가락하지 않게)
  function dangerGoals(G, side, goals) {
    const r = [], D = G._dgr || (G._dgr = {});
    for (const g of goals) {
      if (!g.hold || g.w < 5) continue;
      const k = side + ':' + g.key, th = enemyNear(G, side, g.p.x, g.p.y, 40); if (th < 1) { D[k] = false; continue; }
      // 하루 거리 안의 아군 야전군은 이미 그곳을 덮고 있다
      const df = placePow(G, g.p) + friendNear(G, side, g.p.x, g.p.y, 18) + 0.8 * (friendNear(G, side, g.p.x, g.p.y, 36) - friendNear(G, side, g.p.x, g.p.y, 18));
      D[k] = th > df * (D[k] ? 0.7 : 1.15);
      if (D[k]) r.push(Object.assign(g, { lack: th * 1.2 - df }));
    }
    return r;
  }
  // 위태로운 거점마다 이틀 안에 닿을 군세를 가까운 차례로, 모자란 만큼만 보낸다
  const REL_H = 48;
  function release(G, side, L, danger, post) {
    for (const a of L) if (a.rel) {
      const g = danger.find(g => g.key === a.rel.key);
      if ((!g && G.t > a.rel.t0 + 24) || a.resting || a.st === 'rout' || G.t > a.rel.t0 + 240) { a.rel = null; a.relCD = G.t + 72; }
    }
    for (const g of danger.slice().sort((x, y) => y.w - x.w)) {
      let need = g.lack; const f = field(G, g.p);
      for (const a of L) if (a.rel && a.rel.key === g.key && hyp(a.x - g.p.x, a.y - g.p.y) > 36) need -= strength(G, a);
      if (need <= 0) continue;
      const C = L.filter(a => a.tag && post[a.tag] && !a.rel && !a.resting && a.bat < 0 && a.st !== 'rout' && !a.fixed && !a.passive && !a.waver && !SIM.locked(G, a) && a.mor >= 50 && G.t >= (a.relCD || 0) && post[a.tag].go !== g.key && releasable(G, a, post[a.tag]))
        .map(a => ({ a, d: armyD(G, a, f) })).filter(x => x.d <= REL_H).sort((x, y) => x.d - y.d);
      if (C.reduce((t, x) => t + strength(G, x.a), 0) < need * 0.6) continue; // 다 보태도 가망이 없으면 자리를 비우지 않는다
      for (const { a } of C) { if (need <= 0) break; a.rel = { key: g.key, t0: G.t }; need -= strength(G, a); }
    }
  }
  // 성안에 머물거나 한 자리를 지키라는 각본인데, 그 둘레에 적이 없으면 풀어 준다
  function releasable(G, a, ps) {
    if (!ps.go || ps.firm || ps.follow || ps.attack || ps.lockOK || !(ps.stay || ps.enter)) return false;
    const p = G.PL[ps.go]; if (!p) return false;
    return enemyNear(G, a.side, p.x, p.y, 35) < strength(G, a) * 0.25 && enemyNear(G, a.side, a.x, a.y, 30) < strength(G, a) * 0.25;
  }

  /* ---------- 전술: 국지 우세를 노려 치고, 쫓고, 거든다 ---------- */
  const TB = { 0: 1, 1: 1.12, 2: 1.1, 3: 1.22, 4: 1.38, 5: 1.12, 6: 1, 7: 1.45 };
  function defK(G, T) {
    const tr = G.M.terr(T.x, T.y); let tb = TB[tr.t] || 1; if (tr.river) tb *= 1.12;
    const pl = SIM.nearPlace(G, T.x, T.y, 3); if (pl && pl.kind === 'pass') tb = Math.max(tb, 1.4);
    return tb * (1 + 0.5 * (T.st === 'march' ? 0 : T.ent));
  }
  const fieldFoe = (b, side) => !b.dead && b.side !== side && b.inPl < 0 && b.st !== 'rout' && b.truce !== side && !b.passive && !b.waver;
  // 표적 둘레의 적 (가까우면 모두, 조금 멀면 절반)
  function foeAround(G, side, T) {
    // 지략이 높으면 한나절 거리의 원군과 성안의 군까지 함께 셈하고, 낮으면 눈앞의 적만 본다 (미끼에 걸린다)
    let s = 0; const q = EYE ? 0.25 + 0.95 * mind(EYE).iq : 1;
    for (const b of G.armies) if (fieldFoe(b, side)) { const d = hyp(b.x - T.x, b.y - T.y); if (d < 7 || T === b) s += foeS(G, b); else if (d < 10) s += foeS(G, b) * Math.min(1, 0.4 + q * 0.7); else if (d < 20) s += foeS(G, b) * 0.6 * q; }
    // 곁의 성에 든 적 야전군은 뛰쳐나와 거든다 (에워싸여 있지 않으면)
    else if (!b.dead && b.side !== side && b.inPl >= 0 && !b.gar && !b.passive && !b.waver && b.mor >= 45 && !G.places[b.inPl].sg && hyp(b.x - T.x, b.y - T.y) < 11) s += foeS(G, b) * 0.75 * Math.min(1.1, q);
    return s;
  }
  function ownAround(G, side, T) {
    let s = 0;
    for (const a of G.armies) if (!a.dead && a.side === side && a.inPl < 0 && a.st !== 'rout' && !a.passive && !a.waver && ((a.tac && a.tac.id === T.id) || hyp(a.x - T.x, a.y - T.y) < 8)) s += strength(G, a);
    return s;
  }
  function tacOK(G, a) {
    return !a.dead && a.bat < 0 && a.st !== 'rout' && (a.inPl < 0 || (!a.gar && !G.places[a.inPl].sg)) && !a.passive && !a.waver && !a.fixed && !SIM.locked(G, a)
      && a.mor >= 50 && a.food > 0.5 && (menOf(a) >= a.men0 * 0.35 || a.mor >= 70) && !a.resting && a.fat < 70 && G.t >= (a.tacCD || 0);
  }
  function tacKeep(G, a) {
    const T = a.tac; if (G.t > T.until) return false;
    if (T.k === 'reinf') return G.battles.some(B => B.id === T.bat);
    const b = G.A.get(T.id); if (!b || b.dead || b.inPl >= 0) return false;
    if (T.k === 'pursue') return b.st === 'rout' && hyp(a.x - b.x, a.y - b.y) < 16 * Math.max(1, mind(a).chase);
    if (b.st === 'rout') return false;
    return hyp(a.x - b.x, a.y - b.y) < 45 && ownAround(G, a.side, b) > seeAs(a, () => foeAround(G, a.side, b)) * defK(G, b) * Math.min(1.05, 1.05 * mind(a).K);
  }
  function endTac(G, a) {
    const T = a.tac; a.tac = null; a.tgtA = 0;
    if (a.bat < 0 && a.st === 'march') SIM.stop(G, a);
    if (T.home != null) { const p = G.places[T.home]; if (p && p.side === a.side && !p.sg) { if (hyp(p.x - a.x, p.y - a.y) < 3) enterPlace(G, a, p); else order(G, a, p.v, { ord: 'enter' }); } }
  }
  // 전술에 쓸 수 있는 군세와 그 반경 (행군 시간)
  function tacReach(G, a, post) {
    if (!tacOK(G, a) || a.tac) return 0;
    const ps = a.tag && post[a.tag];
    const z = (G._fz && G._fz[a.side]) || 0;
    if (ps && ps.firm) return 0; // 각본이 굳게 묶은 군세는 곁의 싸움에 끌려가지 않는다
    if (ps) { if (ps.follow || ps.attack) return a.inPl < 0 ? 5 * (chief(G, a) === a ? 1 : 0.6) : 0; return ps.hold ? 4 : 6 + 6 * z; }
    if (a.st === 'siege') return 5;
    return 12 * mind(a).reach;
  }
  function tactics(G, side, S, post, AD) {
    const C = [];
    for (const a of mine(G, side)) { const h = tacReach(G, a, post); if (h > 0) C.push({ a, h, s: strength(G, a), used: false }); }
    // 쉬움: 사람을 상대하는 AI는 전술을 쓰지 않는다
    if (G.dif && !G.dif.tac && G.player && G.player !== side) return;
    sorties(G, side); nightRaids(G, side);
    if (!C.length) return;
    reinforce(G, side, C);
    pursue(G, side, C);
    strike(G, side, C, S, AD);
  }
  function reinforce(G, side, C) {
    for (const B of G.battles) {
      if (B.assault >= 0) continue;
      const own = inBattle(G, B, side), foe = inBattle(G, B, 3 - side); if (!own.length || !foe.length) continue;
      let po = incoming(G, side, B), pf = 0; for (const a of own) po += strength(G, a); for (const a of foe) pf += strength(G, a);
      // 함성을 듣고 달려간다: 30km 안, 반나절 남짓 거리까지 (지키는 자리가 있으면 덜 멀리)
      const rh = c => Math.min(14, c.h * 1.5);
      const near = C.filter(c => !c.used && hyp(c.a.x - B.x, c.a.y - B.y) < Math.min(30, rh(c) * 2.6 + 2)); if (!near.length) continue;
      const f = dij(G, [[B.v, 0]], { max: 15 });
      const L = near.map(c => ({ c, d: armyD(G, c.a, f) })).filter(x => x.d <= rh(x.c)).sort((x, y) => x.d - y.d);
      const add = L.reduce((t, x) => t + x.c.s, 0);
      if (!L.length || po + add * 0.8 < pf * 0.9) continue;  // 보태도 가망이 없다
      let sent = 0;
      for (const x of L) {
        if (po + sent >= pf * 1.6) break;
        const a = x.c.a; x.c.used = true; if (a.inPl >= 0) SIM.leavePlace(G, a);
        if (order(G, a, B.v, { fm: x.d > 3 })) { a.tac = { k: 'reinf', bat: B.id, until: G.t + Math.ceil(x.d) + 6 }; a.aiHold = false; sent += x.c.s; }
      }
    }
  }
  function pursue(G, side, C) {
    for (const T of G.armies) {
      if (T.dead || T.side === side || T.st !== 'rout' || T.inPl >= 0) continue;
      let n = 0;
      for (const c of C.slice().sort((x, y) => hyp(x.a.x - T.x, x.a.y - T.y) - hyp(y.a.x - T.x, y.a.y - T.y))) {
        if (n >= 2) break;
        if (c.used || c.a.st === 'siege' || c.a.mor < 45) continue;
        // 무용이 높을수록 멀리 끈질기게 쫓고, 저돌한 장수는 곁의 적을 덜 살핀다
        const m = mind(c.a), ch = m.chase * (0.6 + 0.6 * m.wu); if (hyp(c.a.x - T.x, c.a.y - T.y) > Math.min(10, c.h * 2) * ch) continue;
        const guard = seeAs(c.a, () => { let s = 0; for (const b of G.armies) if (fieldFoe(b, side) && hyp(b.x - T.x, b.y - T.y) < 7) s += foeS(G, b); return s; });
        if (guard > c.s * 0.7 * m.chase) continue;
        if (attackArmy(G, c.a, T)) { c.used = true; c.a.tac = { k: 'pursue', id: T.id, until: G.t + Math.round(8 * Math.max(0.8, ch)) }; c.a.aiHold = false; n++; }
      }
    }
  }
  function strike(G, side, C, S, AD) {
    const z = (G._fz && G._fz[side]) || 0, K = (S.strikeK || (AD && G.dif ? G.dif.K : AD ? 1.35 : 1.6)) * (1 - 0.32 * z), opts = [];
    for (const T of G.armies) {
      if (!fieldFoe(T, side) || T.bat >= 0) continue;
      const cs = C.filter(c => !c.used && hyp(c.a.x - T.x, c.a.y - T.y) < c.h * 2.6 + 2); if (!cs.length) continue;
      // 가장 큰 군세의 장수가 이끈다: 그 눈으로 적을 재고 그 성향으로 싸움을 건다
      const ld = chief(G, cs.reduce((x, y) => y.s > x.s ? y : x).a), m = mind(ld);
      const E = seeAs(ld, () => foeAround(G, side, T)) * defK(G, T), need = E * K * m.K;
      if (cs.reduce((t, c) => t + c.s, 0) < need) continue;
      const f = dij(G, SIM.srcOf(G, T), { max: 13 });
      const L = cs.map(c => ({ c, d: armyD(G, c.a, f) })).filter(x => x.d <= x.c.h).sort((x, y) => x.d - y.d);
      if (!L.length) continue;
      const d0 = L[0].d, pick = []; let sum = 0;
      for (const x of L) { if (x.d > d0 + 5) break; pick.push(x); sum += x.c.s; if (sum >= need * 1.3) break; }
      if (sum < need) continue;
      opts.push({ T, pick, m, score: strength(G, T) * (T.hq ? (m.per === 'bold' ? 2.4 : 1.6) : 1) * Math.min(2, sum / need) / (1 + pick[pick.length - 1].d / (m.per === 'rash' ? 3 : 10)) });
    }
    opts.sort((x, y) => y.score - x.score);
    let n = 0;
    for (const o of opts) {
      if (n >= 3) break; if (o.pick.some(x => x.c.used)) continue;
      for (const x of o.pick) {
        // 통솔이 높으면 가까운 군세가 기다렸다가 한때에 닿고, 낮으면 저마다 늦게 떠나 따로 닿는다
        const a = x.c.a, dm = o.pick[o.pick.length - 1].d, wait = o.pick.length < 2 ? 0 : Math.round((dm - x.d) * o.m.co + (1 - o.m.co) * G.rng() * 5), fm = x.d > 4 && x.d < 10; x.c.used = true;
        if (wait >= 1) { if (a.st === 'march') SIM.stop(G, a); a.tac = { k: 'strike', id: o.T.id, at: G.t + wait, fm, until: G.t + wait + Math.ceil(x.d) + 8 }; a.aiHold = false; continue; }
        if (a.inPl >= 0) SIM.leavePlace(G, a);
        if (attackArmy(G, a, o.T)) { a.fm = fm; a.tac = { k: 'strike', id: o.T.id, until: G.t + Math.ceil(x.d) + 8 }; a.aiHold = false; }
      }
      n++;
    }
  }
  // 성에서 나와 친다: 바깥의 아군이 포위군과 싸우거나, 포위군이 얇을 때
  function sorties(G, side) {
    const M = mine(G, side);
    for (const p of G.places) {
      if (p.side !== side || !p.sg || G.t < (p.sortT || 0)) continue;
      const defs = defenders(G, p).filter(a => M.includes(a) && !a.passive && !a.waver && !a.fixed && !SIM.locked(G, a) && a.mor >= 45 && a.bat < 0);
      if (!defs.length) continue;
      const bes = G.armies.filter(b => !b.dead && b.side !== side && b.siege === p.id && b.inPl < 0 && b.st !== 'rout'); if (!bes.length) continue;
      const B = G.battles.find(B => B.assault < 0 && hyp(B.x - p.x, B.y - p.y) < 7 && inBattle(G, B, side).length && bes.some(b => b.bat === B.id));
      const sd = defs.reduce((t, a) => t + strength(G, a), 0), ld = defs.reduce((x, y) => strength(G, y) > strength(G, x) ? y : x), m = mind(ld); EYE = ld;
      let go = !!B, T = B ? bes.find(b => b.bat === B.id) : null;
      if (!go && SIM.daylight(SIM.hourOf(G) + 1)) {
        const w = bes.slice().sort((x, y) => strength(G, x) - strength(G, y))[0];
        let all = enemyNear(G, side, p.x, p.y, 12); for (const b of bes) if (hyp(b.x - p.x, b.y - p.y) >= 12) all += strength(G, b);
        // 병량이 떨어져 가면 앉아서 굶기보다 뚫고 나간다
        const eat = -(p.sg.net || 0), hung = p.food / Math.max(0.05, eat) < 5 && defs.some(a => !a.gar);
        if (sd > Math.max(foeAround(G, side, w) * defK(G, w), all) * (hung ? 0.55 : 1.7) * m.K) { go = true; T = w; }
      }
      EYE = supreme(G, side);
      if (!go || !T) continue;
      // 성을 비우지 않는다: 둘 이상이면 가장 약한 하나는 남긴다
      const out = defs.length > 1 ? defs.slice().sort((x, y) => strength(G, y) - strength(G, x)).slice(0, -1) : (B ? defs : []);
      if (out.length) p.sortT = G.t + 24;
      for (const a of out) { SIM.leavePlace(G, a); if (attackArmy(G, a, T)) a.tac = { k: 'sortie', id: T.id, home: p.id, until: G.t + 10 }; else enterPlace(G, a, p); }
    }
  }
  /* 야습: 포위된 성의 장수가 저녁마다 셈한다. 용맹·저돌한 장수는 작은 틈에도 나가고, 신중한 장수는 좀처럼 나가지 않는다.
     성벽이 허물어지거나 병량이 줄면 무릅쓴다. 같은 성에서 거듭 치면 포위군의 경계가 올라 가망이 준다 */
  function nightRaids(G, side) {
    const h = SIM.hourOf(G); if (h < 17 || h > 23) return; const day = SIM.dayOf(G), M = mine(G, side);
    for (const p of G.places) {
      if (p.side !== side || !p.sg || p._rq === day || G.t < (p.raidT || 0) || G.t - p.sg.t0 < 24) continue; p._rq = day;
      const L = defenders(G, p).filter(a => M.includes(a) && !a.passive && !a.waver && a.bat < 0 && a.mor >= 45 && a.fat < 60 && menOf(a) >= 400); if (!L.length) continue;
      const w = L.map(a => ({ a, m: mind(a), r: SIM.raidPlan(G, p, [a]) })).filter(x => x.r).sort((x, y) => y.r.c - x.r.c)[0]; if (!w) continue;
      const press = (p.sg.breach > 0.35 ? 0.05 : 0) + (p.food < p.food0 * 0.5 && !p.sg.fed ? 0.05 : 0) + (p.sg.tsuke > 0.4 ? 0.03 : 0);
      const thr = 0.47 - ({ rash: 0.11, bold: 0.07, cautious: -0.09 }[w.m.per] || 0) - press;
      if (w.r.c > thr && G.rng() < 0.45) w.a.raid = true;
    }
  }
  function rest(G, a) {
    a.resting = true; a.aiHold = false;
    if (a.inPl >= 0) return;
    const dd = p => hyp(p.x - a.x, p.y - a.y) + (hyp(p.x - a.x, p.y - a.y) > 3 && !SIM.fits(G, a, p) ? 25 : 0); // 자리가 있는 성을 먼저 찾는다
    const p = G.places.filter(p => p.side === a.side && p.kind === 'castle' && !p.sg).sort((p, q) => dd(p) - dd(q))[0];
    if (p && hyp(p.x - a.x, p.y - a.y) < 3) { enterPlace(G, a, p); return; }
    if (p && hyp(p.x - a.x, p.y - a.y) < 120) order(G, a, p.v, { ord: 'enter' });
  }
  function doPost(G, a, ps) {
    if (ps.hold) { if (a.st === 'march') SIM.stop(G, a); a.aiHold = true; if (ps.enter && a.inPl < 0) { const p = SIM.nearPlace(G, a.x, a.y, 3); if (p && p.side === a.side) enterPlace(G, a, p); } return; }
    if (ps.follow) { const b = tagged(G, ps.follow, a.side);
      if (b && b.st === 'siege' && b.siege >= 0 && hyp(a.x - b.x, a.y - b.y) < 4.5 && a.inPl < 0) { const p = G.places[b.siege]; if (hyp(a.x - p.x, a.y - p.y) < 3.6) { a.st = 'siege'; a.siege = p.id; a.ord = 'siege'; a.path = null; if (b.tsuke) a.tsuke = true; return; } } // 함께 에워싼다
      if (b && hyp(a.x - b.x, a.y - b.y) > 4 && goNeed(G, a, b.v)) order(G, a, b.v, { fm: false }); return; }
    if (ps.attack) { const b = tagged(G, ps.attack, 3 - a.side); if (b) {
      if (adapt(G, a.side) && hyp(a.x - b.x, a.y - b.y) < 16) { // 반나절 앞에서 함께 칠 군세를 기다린다
        const f = strength(G, a) + friendNear(G, a.side, a.x, a.y, 14, a); if (f < foeAround(G, a.side, b) * defK(G, b) * 0.95) { if (a.st === 'march') SIM.stop(G, a); a.tgtA = 0; if (a.st === 'idle' && a.ord !== 'entrench') a.ord = 'entrench'; return; }
      }
      if (a.tgtA !== b.id) attackArmy(G, a, b); return; } }
    if (ps.go) {
      const p = G.PL[ps.go]; if (!p) return; a.aiHold = !!ps.stay;
      const d = hyp(p.x - a.x, p.y - a.y);
      if (d < 2.5) {
        if (ps.enter && p.side === a.side && a.inPl < 0) enterPlace(G, a, p);
        else if (ps.stay && a.inPl < 0 && a.st === 'idle' && a.ord !== 'entrench' && (p.side === a.side || p.kind !== 'castle' || !defenders(G, p).length)) a.ord = 'entrench';
        else if (p.side !== a.side && p.kind === 'castle' && defenders(G, p).length && a.st !== 'siege') { a.st = 'siege'; a.siege = p.id; a.ord = 'siege'; }
        else if (a.st === 'siege' && a.siege >= 0) { const q = G.places[a.siege], pd = seeAs(a, () => foeSum(G, defenders(G, q))) * assaultNeed(q), pa = baseStr(G, G.armies.filter(b => !b.dead && b.side === a.side && b.siege === q.id)); if (pa > pd * 1.12 * Math.max((ps.assaultK || 4) / 4, q.steep >= 0.5 ? 1 : 0) && G.rng() < 0.35) assault(G, a); }
        return;
      }
      // 막 물러났는데 가야 할 자리에 더 센 적이 있으면 다시 부딪히지 않고 기다린다
      if (G.t < (a.wdT || -99) + 26 && enemyNear(G, a.side, p.x, p.y, 10) > (strength(G, a) + friendNear(G, a.side, p.x, p.y, 10, a)) * 1.1) {
        if (a.inPl < 0 && overwhelmed(G, a.side, a, 1.6)) flee(G, a); else if (a.st === 'march' && a.ord !== 'enter') SIM.stop(G, a);
        return;
      }
      // 가야 할 자리에 더 센 적이 있으면 하나씩 들어가지 않는다: 하루 거리 밖에서 진지를 쌓고, 같은 곳으로 가는 군세를 기다린다
      if (adapt(G, a.side) && a.inPl < 0 && d < 34 && !(p.side === a.side && d < 8) && G.t >= (a._wf || 0)) {
        const S = G.sc.ai[a.side](G), Q = S.post || {};
        const f = strength(G, a) + G.armies.reduce((t, b) => t + (b !== a && !b.dead && b.side === a.side && b.inPl < 0 && b.st !== 'rout' && !b.passive && !b.waver && (hyp(b.x - a.x, b.y - a.y) < 14 || (b.tag && Q[b.tag] && Q[b.tag].go === ps.go && hyp(b.x - p.x, b.y - p.y) < 34)) ? strength(G, b) : 0), 0);
        const e = seeAs(a, () => foeAround(G, a.side, p)), w = a._wp === p.id ? 1 : 1.12; // 한번 멈추면 확실히 나아질 때까지 기다린다
        if (e * mind(a).K * (1 - 0.3 * ((G._fz && G._fz[a.side]) || 0)) > f * w && !(a._wp === p.id && G.t - a._wt0 > 24 * 12)) {
          if (a._wp !== p.id) { a._wp = p.id; a._wt0 = G.t; }
          if (overwhelmed(G, a.side, a, 1.6)) flee(G, a); else { if (a.st === 'march') SIM.stop(G, a); if (a.st === 'idle') a.ord = 'entrench'; }
          return;
        }
        if (a._wp === p.id) { a._wp = -1; a._wf = G.t + 72; } // 열이틀을 기다렸거나 힘이 모였으면 사흘은 망설이지 않고 간다
      }
      if (a.dest !== p.v || !a.path) safeGo(G, a, p.v, { fm: !!ps.fm, ord: ps.enter ? 'enter' : 'move' }, p.side !== a.side && p.side !== 0 ? 0 : 6);
    }
  }
  // 아직 그 꼭짓점에 있지 않고, 그리로 가는 길도 없으면 다시 길을 낸다
  const goNeed = (G, a, v) => a.v !== v && (a.dest !== v || !a.path || !a.path.length) || (a.v === v && a.path && a.path.length && a.dest !== v);
  // 적을 피해서 가는 길이 너무 멀지 않으면 그 길로, 아니면 곧장. 길목을 막은 적은 기억해 두었다가 힘을 모아 친다
  function safeGo(G, a, v, o, r) {
    if (r > 0) {
      const src = SIM.srcOf(G, a), d0 = dij(G, src, { side: a.side, stop: v, men: menOf(a) }).dist[v];
      if (!isFinite(d0)) return false;
      const blk = SIM.enemyBlock(G, a.side, r), d1 = dij(G, src, { side: a.side, stop: v, block: blk, men: menOf(a), max: d0 * 1.6 + 10 }).dist[v];
      if (isFinite(d1) && d1 <= d0 * 1.5 + 8 && order(G, a, v, Object.assign({ block: blk }, o))) return true;
    }
    if (!order(G, a, v, o)) return false;
    if (r > 0 && gate(G, a)) return false;
    return true;
  }
  // 가는 길목에 이길 수 없는 적이 버티고 있으면 멈추고 그 적을 기억한다 (다음 작전에서 힘을 모아 친다)
  const gate = (G, a, far) => seeAs(a, () => gate0(G, a, far));
  function gate0(G, a, far = 60) {
    if (!a.path) return false;
    const M = G.M; let f = strength(G, a), L = 0, px = a.x, py = a.y;
    for (const b of G.armies) if (b !== a && !b.dead && b.side === a.side && b.inPl < 0 && b.st !== 'rout' && !b.passive && !b.waver && hyp(b.x - a.x, b.y - a.y) < (b.goal && a.goal && b.goal.key === a.goal.key ? 12 : 8)) f += strength(G, b);
    for (let i = 0; i < a.path.length && L < far; i++) {
      const w = a.path[i], x = M.vx[w], y = M.vy[w]; L += hyp(x - px, y - py); px = x; py = y; if (i % 2 && i < a.path.length - 1) continue;
      let e = 0, foe = null, fd = 1e9;
      for (const b of G.armies) if (fieldFoe(b, a.side)) { const d = hyp(b.x - x, b.y - y); if (d < 6) { e += foeS(G, b) * (d < 3.5 ? 1 : 0.7); if (d < fd) { fd = d; foe = b; } } }
      if (!foe || fd > 3.5 || e * defK(G, foe) * mind(a).K <= f * (0.95 + 0.4 * ((G._fz && G._fz[a.side]) || 0))) continue;
      SIM.stop(G, a); a.blockedT = G.t; a.blk = { id: foe.id, t: G.t }; return true;
    }
    return false;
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
  /* 목표에 군세를 나눈다.
     군세마다 따로 고르지 않고, 목표마다 '이길 만한 힘이 모이는 데 걸리는 시간'을 재서 값진 것부터 채운다.
     이미 그 목표로 움직이던 군세는 가까운 것으로 쳐서 하던 일을 이어 간다. 모자란 목표에는 아무도 보내지 않는다 */
  // 기다릴수록 조금씩 눈을 낮춘다. 포위된 아군 성을 구하는 일은 훨씬 빨리
  const patK = g => (g.relief != null ? g.key : g.strike ? 'strike' : g.key), ease = (g, t) => (g.relief != null ? Math.max(0.62, 1 - t / (24 * 20)) : Math.max(0.7, 1 - t / (24 * 40)));
  function allot(G, side, free, goals, S, agg, massK) {
    const M = mind(EYE), reach = (S.reach || 36) * (M.per === 'rash' ? 0.6 : 1), left = new Set(free), sa = new Map(free.map(a => [a, strength(G, a) + baseStr(G, trainOf(G, a, S.post))]));
    const pat = g => (G._pat && G._pat[side + ':' + patK(g)]) || 0;
    const give = (g, a) => { left.delete(a); g.own += sa.get(a); g.list.push(a); a._d = g.dm.get(a); if (!a.goal || a.goal.key !== g.key) a.goal = { key: g.key, t: G.t }; };
    for (const g of goals) {
      g.dm = new Map(); for (const a of free) g.dm.set(a, armyD(G, a, g.f));
      g.need = g.hold ? g.threat * 1.1 - placePow(G, g.p) * 0.4 : g.foe * massK * ease(g, pat(g));
    }
    for (const a of free) if (a.rel) { const g = goals.find(g => g.key === a.rel.key); if (g && isFinite(g.dm.get(a))) give(g, a); }
    // 하던 일은 이틀 안에는 웬만해선 바꾸지 않는다
    const eff = (g, a) => { const d = g.dm.get(a); return a.goal && a.goal.key === g.key ? d * 0.45 : d + (a.goal && G.t - a.goal.t < 48 * M.stick ? 5 : 0); };
    // 결심: 나선 지 사흘 안이면 목표가 사라지거나 힘이 크게 모자라게 되지 않는 한 그대로 간다. 가까운 더 귀한 거점이 위태로울 때만 돌린다
    const D = G._dgr || {}, alarm = goals.filter(g => g.hold && D[side + ':' + g.key]);
    for (const g of goals) {
      const C = [...left].filter(a => a.goal && a.goal.key === g.key && G.t - a.goal.t < 72 * M.stick && isFinite(g.dm.get(a)) && !alarm.some(h => h !== g && h.w > g.w * 0.8 && h.dm.get(a) < 30));
      if (!C.length) continue; const sum = C.reduce((t, a) => t + sa.get(a), 0);
      // 지키는 데는 필요한 만큼만 묶어 둔다 (한 성에 온 군이 눌러앉지 않게)
      if (g.hold) { if (g.threat > 0) for (const a of C.sort((x, y) => g.dm.get(x) - g.dm.get(y))) { if (g.own >= g.need * 1.25) break; give(g, a); } }
      else if (sum >= g.need * 0.65) for (const a of C) give(g, a);
    }
    const okFor = (g, a) => { const d = g.dm.get(a); if (!isFinite(d) || d > (g.hold ? 130 : 400)) return false; return !(a.avoid && G.t < a.avoid.t && hyp(g.p.x - a.avoid.x, g.p.y - a.avoid.y) < 15 && !g.hold && g.foe * 1.8 > [...left].reduce((t, b) => t + (g.dm.get(b) < 30 ? sa.get(b) : 0), 0)); };
    const todo = new Set(goals.filter(g => g.need > g.own && (!g.hold || g.threat > 0)));
    while (left.size && todo.size) {
      let best = null, bs = 0;
      for (const g of todo) {
        const C = [...left].filter(a => okFor(g, a)).map(a => ({ a, e: eff(g, a) })).sort((x, y) => x.e - y.e); if (!C.length) { todo.delete(g); continue; }
        const lack = Math.max(1, g.need - g.own), pick = []; let sum = 0;
        for (const x of C) { if (sum >= lack) break; pick.push(x); sum += sa.get(x.a); }
        if (sum < lack * (g.hold ? 0.7 : 1)) continue;
        const h = pick[pick.length - 1].e, stick = pick.some(x => x.a.goal && x.a.goal.key === g.key) ? 1.3 : 1;
        const sc = g.w * (g.hold ? 1.25 : agg) * stick / (1 + h / reach) / Math.pow(pick.length, 0.25);
        if (sc > bs) { bs = sc; best = { g, pick, C }; }
      }
      if (!best) break;
      todo.delete(best.g); for (const x of best.pick) give(best.g, x.a);
    }
    // 남은 군세: 하던 일이 있으면 거기에, 아니면 이미 벌어진 일 가운데 가장 값진 곳에 보탠다. 아무 데도 힘이 안 되면 지킬 곳으로 모인다
    for (const a of [...left]) {
      let best = null, bs = 0;
      for (const g of goals) {
        if (!okFor(g, a)) continue; if (g.hold ? g.dm.get(a) > 60 : !g.list.length && g.need > sa.get(a)) continue; const e = eff(g, a);
        const sc = g.w * (g.hold ? (g.threat > 0 ? 1.2 : 0.8) * (g.own > g.need * 1.5 ? 0.35 : 1) : agg * (g.own > g.need * 2 ? 0.35 : 1)) / (1 + e / reach);
        if (sc > bs) { bs = sc; best = g; }
      }
      if (best) give(best, a);
    }
  }
  function assign(G, side, free, goals, S) {
    free = mergeSmall(G, side, free, S.post || {});
    if (!free.length || !goals.length) return;
    const M = mind(EYE), agg = (S.agg == null ? 1 : S.agg) * M.agg, stageH = S.stageH || 7, massK = (S.massK || 1.3) * M.K * (1 - 0.3 * ((G._fz && G._fz[side]) || 0));
    // 적 야전군도 목표가 된다: 가까이 모인 병력이 우세하면 직접 친다
    if (S.strike) {
      const foes = G.armies.filter(b => !b.dead && b.side !== side && b.inPl < 0 && b.st !== 'rout' && b.truce !== side && !b.passive && menOf(b) > 1500)
        .map(b => ({ b, s: strength(G, b) })).sort((x, y) => y.s - x.s).slice(0, 3);
      for (const { b, s: sb } of foes) {
        const home = G.places.some(p => p.side === side && p.vp >= 3 && hyp(p.x - b.x, p.y - b.y) < 45);
        goals.push({ key: 'army' + b.id, strike: b, w: (S.strike || 5) * clamp(sb / 8000, 0.5, 2.5) * (home ? 1.5 : 1), p: { id: -b.id, x: b.x, y: b.y, v: b.v, side: b.side, kind: 'army', vp: 0, walls: 0 } });
      }
    }
    // 길을 막아선 적: 여럿이 함께 치러 간다
    const bl = new Set(); for (const a of free) if (a.blk && G.t - a.blk.t < 72) bl.add(a.blk.id);
    for (const id of bl) { const b = G.A.get(id); if (!b || !fieldFoe(b, side) || goals.some(g => g.strike === b)) continue; goals.push({ key: 'army' + b.id, strike: b, w: 7, p: { id: -b.id, x: b.x, y: b.y, v: b.v, side: b.side, kind: 'army', vp: 0, walls: 0 } }); }
    if (G.aiRear !== 0) weighRear(G, side, goals, free, S);
    for (const g of goals) {
      g.f = g.strike ? dij(G, [[g.p.v, 0]], { max: 200 }) : field(G, g.p);
      // 성을 에워싸는 데는 성벽을 넘을 힘이 아니라, 수비대의 출격과 구원군을 막을 힘이 든다 (강습은 에워싼 뒤에 따로 따진다)
      g.foe = enemyNear(G, side, g.p.x, g.p.y, 22) + (g.p.side !== side ? foeSum(G, defenders(G, g.p)) * (1.2 + g.p.walls * 0.08) : 0);
      g.threat = g.p.side === side ? enemyNear(G, side, g.p.x, g.p.y, 40) : 0;
      g.own = 0; g.list = [];
      if (g.hold && g.threat < 1) g.w *= 0.25;
      if (g.relief != null) g.foe = Math.max(0, g.foe - baseStr(G, defenders(G, G.places[g.relief])) * 0.5); // 성안에서도 나와 거든다
      // 닿기 전에 떨어질 성은 구하러 가지 않는다
      if (g.relief != null) {
        const q = G.places[g.relief], bes = G.armies.filter(b => !b.dead && b.siege === q.id && b.side !== side && b.inPl < 0), bs = foeSum(G, bes), ds = Math.max(1, baseStr(G, defenders(G, q)));
        const h = Math.min(...free.map(a => armyD(G, a, g.f))), falls = bs > ds * assaultNeed(q) ? 30 : 24 * siegeDays(G, q, bes.reduce((t, b) => t + menOf(b), 0), bs);
        if (h > falls) g.w *= 0.08; else g.w *= clamp(40 / Math.max(1, h), 0.3, 1);
      }
      // 떨어뜨리는 데 오래 걸릴 성은 덜 탐낸다
      if (!g.hold && !g.strike && g.p.kind === 'castle' && defenders(G, g.p).length) {
        const L = free.filter(a => armyD(G, a, g.f) < 60), men = L.reduce((t, a) => t + menOf(a) + trainOf(G, a, S.post).reduce((x, b) => x + menOf(b), 0), 0), str = L.reduce((t, a) => t + strength(G, a) + baseStr(G, trainOf(G, a, S.post)), 0);
        g.w *= clamp(22 / siegeDays(G, g.p, men, str), 0.2, 1) * (g.p.noSg && G.t < (g.p.noSg[side] || 0) ? 0.3 : 1);
      }
    }
    allot(G, side, free, goals, S, agg, massK);
    if (G.aiRear !== 0) maskRear(G, side, goals, massK);
    if (!G._pat) G._pat = {};
    const per0 = G.dif ? G.dif.period : PERIOD;
    for (const g of goals) {
      if (!g.list.length) { if (!g.hold && (!g.strike || g.relief != null)) { const k = side + ':' + patK(g); G._pat[k] = Math.min(24 * 40, (G._pat[k] || 0) + per0); } continue; }
      if (g.hold) {
        // 구하러 갈 때도 흩어져 하나씩 닿지 않는다: 반나절 밖에 모여 함께 들어간다
        let nr = 0; for (const a of g.list) if (a._d <= stageH + 2) nr += strength(G, a) + baseStr(G, trainOf(G, a, S.post));
        const mass = g.threat < 1 || nr + placePow(G, g.p) * 0.5 >= Math.min(g.threat * 0.95, g.own * 0.85);
        for (const a of g.list) {
          const near = hyp(a.x - g.p.x, a.y - g.p.y) < 2.5;
          if (near) {
            if (g.p.kind === 'castle' && g.threat > (g.own + placePow(G, g.p)) * 1.4 && a.inPl < 0) enterPlace(G, a, g.p);
            else if (a.st === 'march') SIM.stop(G, a);
            a.aiHold = g.threat > 0;
            if (a.inPl < 0 && a.st === 'idle' && a.ord !== 'entrench') a.ord = 'entrench';
          } else if (!mass) {
            const sv = stageV(G, a, g.f, stageH);
            if (sv >= 0) { if (goNeed(G, a, sv)) { if (a.inPl >= 0) SIM.leavePlace(G, a); safeGo(G, a, sv, {}, 6); } }
            else { if (a.st === 'march') SIM.stop(G, a); if (a.inPl < 0 && a.st === 'idle' && a.ord !== 'entrench') a.ord = 'entrench'; }
          } else if (goNeed(G, a, g.p.v)) { if (a.inPl >= 0) SIM.leavePlace(G, a); safeGo(G, a, g.p.v, { fm: a._d > 30 && g.threat > 0 }, 6); }
        }
        continue;
      }
      // 집결지에 모인 병력으로만 친다
      const pk = side + ':' + patK(g), pat = G._pat[pk] || 0;
      const need = g.foe * massK * ease(g, pat);
      let near = 0; for (const a of g.list) if (a._d <= stageH + 2) near += strength(G, a) + baseStr(G, trainOf(G, a, S.post));
      const ready = near >= need || need < 50;
      { const per = G.dif ? G.dif.period : PERIOD; G._pat[pk] = ready ? Math.max(0, pat - per * 2) : pat + per; }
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
          if (ready) { if (a.inPl >= 0) SIM.leavePlace(G, a); if (goNeed(G, a, g.p.v) && order(G, a, g.p.v, { fm: false })) gate(G, a, 25); }
          else if (a.st === 'march' && a.dest === g.p.v) SIM.stop(G, a);
        } else {
          const sv = stageV(G, a, g.f, stageH);
          if (sv >= 0 && goNeed(G, a, sv)) { if (a.inPl >= 0) SIM.leavePlace(G, a); safeGo(G, a, sv, { fm: a._d > 40 && !!S.fm, pen: g.pen || (g.pen = new Map()) }, 5); } // 같은 목표로 가는 군세들은 분진
        }
      }
    }
    // 힘이 모이기를 기다리는 군세는 적이 하루 거리에 있으면 그 자리에 진지를 쌓는다
    for (const a of free) if (!a.dead && a.inPl < 0 && a.bat < 0 && a.st === 'idle' && a.ord === 'hold' && !a.tac && enemyNear(G, side, a.x, a.y, 25) > strength(G, a) * 0.5) {
      a.ord = 'entrench'; for (const b of trainOf(G, a, S.post)) if (b.st === 'idle' && b.ord === 'hold' && b.inPl < 0) b.ord = 'entrench';
    }
    // 고립 위험: 근처의 압도적인 적
    for (const a of free) {
      if (a.aiHold || a.inPl >= 0 || a.dead) continue;
      const e = seeAs(a, () => enemyNear(G, side, a.x, a.y, 18)), f = friendNear(G, side, a.x, a.y, 12, a) + strength(G, a);
      if (e > f * (S.fear || 1.7) * mind(a).fear * (a.mor < 60 ? 0.65 : 1)) flee(G, a);
    }
  }
  return { tick, plan, supreme };
})();
if (typeof module !== 'undefined') module.exports.AI = AI;
