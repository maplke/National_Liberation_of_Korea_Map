/* ============================================================
   軍略 — 회전 AI의 작전.
   총대장의 능력(통솔·무용·지략)과 성향, 병종 구성, 땅과 진지, 형세를 보고 작전을 고르고
   (진지 고수 · 정면 압박 · 양익 포위 · 측면 우회 · 중앙 돌파 · 유인 · 지연),
   싸움의 흐름에 따라 바꾼다 (반격 · 총공격 · 공세를 거두고 지킴).
   battle.js 가 엔진의 전선 AI 대신 부른다 (FL 묶음 안).
   ============================================================ */
const PLAN = (() => {
  const { UT, hyp, clamp } = SIM;
  const K = {
    hold: { nm: '진지 고수', kj: '守', d: '자리를 지키며 조총·활로 깎고, 지친 적만 되받아친다' },
    line: { nm: '정면 압박', kj: '押', d: '전열을 고르게 맞춰 정면으로 밀고 나간다' },
    wing: { nm: '양익 포위', kj: '包', d: '가운데는 버티고 양 날개를 앞으로 내어 적을 감싼다' },
    flank: { nm: '측면 우회', kj: '迂', d: '정면에서 적을 붙잡아 두고, 기마와 한쪽 날개로 크게 돌아 옆구리와 등을 친다' },
    pierce: { nm: '중앙 돌파', kj: '錐', d: '가운데에 힘을 모아 적진을 꿰뚫고 총대장 본진을 노린다' },
    lure: { nm: '유인', kj: '誘', d: '가운데가 짐짓 물러나 적을 끌어들인 뒤, 날개와 기마로 덮친다' },
    delay: { nm: '지연', kj: '遲', d: '맞붙지 않고 사격으로 버티며 조금씩 물러나 병력을 아낀다' },
    counter: { nm: '반격', kj: '返', d: '버티다 지친 적에게 나아가 친다' },
    pursue: { nm: '총공격', kj: '追', d: '흔들리는 적을 몰아치고 기마로 쫓는다' },
  };
  // 적의 작전에 맞서 더 잘 통하는 작전 (거울 시험으로 잰 값)
  const ANSW = { line: { hold: 1.2, wing: 0.9, flank: 0.6 }, wing: { hold: 1, pierce: 0.5 }, flank: { hold: 1, pierce: 0.5 }, pierce: { pierce: 0.6, wing: 0.4, flank: 0.4 }, lure: { flank: 0.8, hold: 0.7 }, hold: { pierce: 0.9, hold: 0.4, flank: -0.4, line: -0.5 }, delay: { wing: 0.6, flank: 0.6 } };
  const OFFN = new Set(['line', 'wing', 'flank', 'pierce', 'counter', 'pursue']);
  const str = u => (u.hp / 100) * (0.3 + 0.7 * u.org / UT[u.type].org) * u.q * (UT[u.type].atk + UT[u.type].def) / 22;
  const MI = o => GEN.mind(o);
  const orgF = u => u.org / UT[u.type].org;
  const fwd = (Bt, s) => (s === Bt.ps ? -1 : 1); // 적이 있는 쪽 (y)
  const ro = w => { const c = String(w).charCodeAt(String(w).length - 1); if (c < 0xAC00 || c > 0xD7A3) return '로'; const j = (c - 0xAC00) % 28; return j === 0 || j === 8 ? '로' : '으로'; };
  const eun = w => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '은' : '는'; };
  const ev = (Bt, side, msg, big) => Bt.events.push({ t: Bt.G.t, kind: 'plan', side, msg, big: !!big });
  // 플레이어가 보는 쪽: 아군은 아래에서 위를 본다 (x 가 작은 쪽이 왼쪽)
  const lr = fs => (fs < 0 ? '왼쪽' : '오른쪽');

  function pool(Bt, s, autoOnly) {
    const G = Bt.G;
    return G.units.filter(u => !u.dead && u.side === s && u.st === 'ok' && !UT[u.type].naval && !u.pin && !u.hid && !u.wait && !u.flee && (autoOnly ? AI.isAuto(G, u) : true));
  }
  function cen(us) { let x = 0, y = 0, w = 0; for (const u of us) { const k = str(u) + 0.01; x += u.x * k; y += u.y * k; w += k; } return w ? [x / w, y / w] : [0, 0]; }
  function ctx(Bt, s, autoOnly) {
    const G = Bt.G, me = pool(Bt, s, autoOnly), all = G.units.filter(u => !u.dead && u.side === s && u.st !== 'rail');
    const en = G.units.filter(e => !e.dead && e.side !== s && !e.hid && e.st !== 'rail'), eok = en.filter(e => e.st === 'ok');
    const f = fwd(Bt, s), [mx, my] = cen(all.length ? all : me), [ex, ey] = cen(eok.length ? eok : en);
    const efront = eok.length ? (f > 0 ? Math.min(...eok.map(e => e.y)) : Math.max(...eok.map(e => e.y))) : ey;
    const mfront = all.length ? (f > 0 ? Math.max(...all.map(u => u.y)) : Math.min(...all.map(u => u.y))) : my;
    const xs = (eok.length ? eok : en).map(e => e.x), eMin = xs.length ? Math.min(...xs) : ex, eMax = xs.length ? Math.max(...xs) : ex;
    // 총대장이 읽은 형세. 지략이 낮으면 크게 틀리고, 맞붙어 싸우는 동안 차츰 바로 안다
    const h = TAC.hqUnit(Bt, s), o = (h && h.gs) || (all[0] && all[0].gs) || null, m = o ? MI(o) : MI({ t: 61, w: 60, i: 60, p: 60, per: 'calm' });
    Bt._eye = Bt._eye || {}; if (Bt._eye[s] == null) Bt._eye[s] = Math.log(GEN.see(m, Math.floor(Bt.rng() * 1e6), s, 7, 0));
    const R = TAC.strength(Bt, s) / Math.max(1, TAC.strength(Bt, 3 - s)) / Math.exp(Bt._eye[s] / (1 + G.t / 60));
    return { G, me, all, en, eok, f, mx, my, ex, ey, efront, mfront, eMin, eMax, R, m, used: new Set() };
  }
  function goTo(G, u, x, y, ty, avoid) {
    const M = G.M; let c = M.cell(clamp(x, 2, M.W - 2), clamp(y, 2, M.H - 2));
    if (!M.pass[c]) { c = SIM.nearestPass(M, c, 6); if (c < 0) return false; }
    x = M.cx(c); y = M.cy(c);
    if (u.ord && u.ord.tx != null && u.ord.ty === ty && hyp(u.ord.tx - x, u.ord.ty2 - y) < 4 && (u.path || hyp(u.x - x, u.y - y) < 4)) return true;
    if (hyp(u.x - x, u.y - y) < 2.5) { u.path = null; u.ord = { ty: 'hold', tx: u.x, ty2: u.y, ai: 1 }; return true; }
    if (u.pathFail && G.t - u.pathFail.t < 10 && hyp(u.pathFail.x - x, u.pathFail.y - y) < 8) return false;
    if (SIM.setPath(G, u, x, y, !!avoid)) { u.ord = { ty, tx: x, ty2: y, ai: 1 }; u.pathFail = null; return true; }
    u.pathFail = { t: G.t, x, y }; return false;
  }
  const hold = u => { if (u.ord.ty !== 'hold' || u.path) { u.ord = { ty: 'hold', tx: u.x, ty2: u.y }; u.path = null; } };
  function attack(G, u, e) { if (!e) return; if (u.ord.ty === 'atk' && u.ord.tgt === e.id && (u.path || u.blockBy)) return; SIM.cmdAttackUnit(G, [u], e); }
  function nearest(list, x, y, ok) { let b = null, bd = 1e9; for (const e of list) { if (ok && !ok(e)) continue; const d = hyp(e.x - x, e.y - y); if (d < bd) { bd = d; b = e; } } return b; }
  // 같은 세로띠(가로 20 안)의 적 가운데 가장 가까운 것
  const bandFoe = (C, u, w = 20) => nearest(C.eok, u.x, u.y, e => Math.abs(e.x - u.x) < w) || nearest(C.eok, u.x, u.y);
  function thirds(us) {
    const L = [], Mi = [], R = []; if (!us.length) return { L, M: Mi, R };
    const xs = us.map(u => u.x), lo = Math.min(...xs), hi = Math.max(...xs), w = Math.max(6, (hi - lo) / 3);
    for (const u of us) (u.x < lo + w ? L : u.x > hi - w ? R : Mi).push(u);
    return { L, M: Mi, R };
  }
  // 사격대: 적과 사거리 3/4쯤에 서서 쏜다
  function shootFrom(C, u) {
    const e = bandFoe(C, u, 30); if (!e) return hold(u);
    const R = (u.rng || UT[u.type].rng || 10), d = hyp(e.x - u.x, e.y - u.y);
    if (d <= R * 0.85 && d >= R * 0.45) return hold(u);
    const k = (d - R * 0.7) / Math.max(1, d); goTo(C.G, u, u.x + (e.x - u.x) * k, u.y + (e.y - u.y) * k, 'move');
  }
  const home = (P, u) => (P.home && P.home[u.id]) || [u.x, u.y];

  /* ---------------- 작전 고르기 ---------------- */
  function scores(Bt, s, C) {
    const M = Bt.M, me = C.all, n = Math.max(1, me.length), frac = t => me.filter(u => u.type === t).length / n;
    const h = TAC.hqUnit(Bt, s), o = h ? h.gs : (me[0] && me[0].gs) || { t: 60, w: 60, i: 60, per: 'calm', tr: [] };
    const tr = o.tr || [], per = o.per || 'calm', cav = frac('c'), sht = frac('s') + frac('g'), R = C.R;
    const dug = (Bt.dug || []).some(w => w.side === s), def = Bt.B.def === s, att = Bt.att === s, hid = me.some(u => u.hid);
    const room = Math.max(C.eMin - 6, M.W - 6 - C.eMax);
    const eh = TAC.hqUnit(Bt, 3 - s), enemyRash = !!eh && (eh.gs.per === 'rash' || eh.gs.per === 'bold');
    const myHill = (Bt.objs || []).some(ob => ob.kind === 'hill' && (C.f > 0 ? ob.y < M.H / 2 : ob.y > M.H / 2));
    // 고개·협곡: 정면이 좁아 날개를 펼 수 없다. 지키는 쪽이 유리하고, 우회는 산길이 있을 때 작은 별동대로만
    const nar = !!(Bt.site && Bt.site.narrow), trail = nar && Bt.T.trails && Bt.T.trails.length > 0;
    return {
      o, sc: {
        hold: 0.9 + (nar && def ? 0.7 : 0) + (dug ? 1.4 : 0) + (def ? 0.5 : 0) + (R < 1 ? (1 - R) * 2 : 0) + ({ cautious: 0.8, calm: 0.3 }[per] || 0) + sht * 0.8 + (myHill ? 0.3 : 0) + (enemyRash ? 0.4 : 0) - (att ? 0.9 : 0) - Math.max(0, R - 1.1) * 2.2 + (!att && R < 1.15 ? C.m.iq * 0.7 : 0), // 지략이 높으면 비슷한 세에서는 먼저 나서는 쪽이 손해임을 안다
        line: 0.7 + (R - 1) * 1.4 + (per === 'calm' ? 0.3 : 0) + (att ? 0.4 : 0) - C.m.iq * 0.3,
        wing: nar ? -9 : R >= 1.2 ? 0.5 + (R - 1.2) * 1.5 + (o.t - 60) / 40 + (o.i - 60) / 60 + (cav > 0.12 ? 0.3 : 0) : -9,
        flank: nar ? (trail && o.i >= 62 ? 0.2 + (o.i - 60) / 25 + (tr.includes('伏') || tr.includes('謀') ? 0.6 : 0) + (R >= 0.8 ? 0.2 : -0.5) : -9) : (cav >= 0.1 || o.i >= 70) && room > 18 ? 0.3 + (o.i - 60) / 45 + cav * 2 + clamp((R - 1) * 2, -0.8, 0.6) - (R < 1.15 ? C.m.iq * 0.7 : 0) + (tr.includes('騎') ? 0.4 : 0) : -9,
        pierce: ({ bold: 0.9, rash: 1.1 }[per] || 0.1) + (att ? C.m.iq * 0.6 : 0) + (o.w - 60) / 30 + (R - 0.95) * 1.2 + (cav > 0.15 && !nar ? 0.2 : 0) + (nar && att ? 0.3 : 0) - Math.max(0, 0.95 - R) * 5,
        lure: (o.i >= 78 || tr.includes('伏') || tr.includes('謀')) && R >= 0.6 ? 0.4 + (o.i - 75) / 20 + sht * 0.6 + (enemyRash ? 0.6 : 0) + (hid ? 0.5 : 0) - (att ? 0.6 : 0) + (nar ? 0.3 : 0) : -9,
        delay: R < 0.5 && !(Bt.trap && Bt.trap[s]) ? 0.9 + (0.6 - R) * 3 + (per === 'cautious' ? 0.5 : 0) : -9,
      },
    };
  }
  // 지략이 낮으면 덜 맞는 작전을 고르기도 하고, 높으면 드러난 적의 작전에 맞춘다
  function pick(Bt, sc, only, m) { const nz = m ? 0.15 + 1.1 * (1 - m.iq) : 0.35; let best = null; for (const k in sc) { if (only && !only.includes(k)) continue; const v = sc[k] + Bt.rng() * nz; if (best === null || v > best[1]) best = [k, v]; } return best ? best[0] : 'hold'; }
  function pickFlank(Bt, s, C) {
    if (Bt.site && Bt.site.narrow) { const ts = Bt.T.trails || []; if (ts.length) { const t = ts[Math.floor(Bt.rng() * ts.length)]; return t.sd; } return -1; }
    const M = Bt.M, w = Math.max(6, (C.eMax - C.eMin) / 3); let sl = 0, sr = 0;
    for (const e of C.eok) { if (e.x < C.eMin + w) sl += str(e); else if (e.x > C.eMax - w) sr += str(e); }
    const a = (C.eMin - 6 > 18 ? 1 : 0.05) / (sl + 0.5), b = (M.W - 6 - C.eMax > 18 ? 1 : 0.05) / (sr + 0.5);
    return b > a ? 1 : -1;
  }
  function choose(Bt, s) {
    const C = ctx(Bt, s, false), { o, sc } = scores(Bt, s, C), k = pick(Bt, sc, null, C.m);
    const h = TAC.hqUnit(Bt, s);
    Bt.plan = Bt.plan || {};
    Bt.plan[s] = { k, first: k, t0: Bt.G.t, st: 0, fs: k === 'flank' ? pickFlank(Bt, s, C) : 0, by: h ? h.ldr : '', o, chk: 0, R0: C.R, sc0: sc };
    return k;
  }
  // 작전에 맞는 진형 (전역에서 쌓은 진지 위의 군은 자리를 옮기지 않는다)
  function formation(Bt, a, k) {
    const us = Bt.G.units.filter(u => u.aid === a.id), n = us.length;
    if (n < 3 || (Bt.dug || []).some(w => w.aid === a.id)) return 'yoko';
    if (Bt.site && Bt.site.narrow) return k === 'pierce' || k === 'line' ? 'gyorin' : 'yoko'; // 골짜기에서는 날개를 펼 수 없다
    const cav = us.filter(u => u.type === 'c').length / n, sh = us.filter(u => u.type === 's').length / n;
    switch (k) {
      case 'hold': return sh > 0.4 ? 'gankou' : 'yoko';
      case 'delay': return 'hoen';
      case 'wing': case 'lure': return 'kakuyoku';
      case 'pierce': return cav >= 0.25 ? 'hoshi' : 'gyorin';
      case 'flank': return 'gankou';
      default: return 'yoko';
    }
  }

  /* ---------------- 싸움이 열릴 때: 척후 보고 ---------------- */
  function begin(Bt) {
    const G = Bt.G, ps = Bt.ps, es = Bt.es;
    if (!Bt.plan || !Bt.plan[es]) choose(Bt, es);
    const P = Bt.plan[es], mine = G.units.filter(u => u.side === ps && !u.dead);
    const bestI = mine.reduce((m, u) => Math.max(m, (u.gs && u.gs.i) || 0), 0), spy = mine.some(u => u.tr && (u.tr.includes('伏') || u.tr.includes('謀')));
    const known = Bt.rng() < clamp((bestI - 45) / 45 + (spy ? 0.15 : 0), 0.05, 0.9);
    Bt.intel = { k: P.k, known, sharp: bestI >= 80, t: G.t };
    const nm = K[P.k].nm;
    if (known) ev(Bt, es, `척후 보고: 적장 ${P.by}${eun(P.by)} 「${nm}」${ro(nm)} 싸우려는 듯합니다 — ${K[P.k].d}`, true);
    else ev(Bt, es, `척후가 적의 속셈을 읽지 못했습니다. 적진의 움직임을 지켜보십시오`, false);
  }

  /* ---------------- 형세를 보고 작전을 바꾼다 ---------------- */
  // 적 가운데 아군 전열 가까이 (8 안) 들어온 비율: 낮으면 적이 기다리고만 있다
  const press = C => C.eok.length ? C.eok.filter(e => (e.y - C.mfront) * C.f < 8).length / C.eok.length : 0;
  function adapt(Bt, s, P, C) {
    const G = Bt.G;
    const near = P.k === 'hold' && C.eok.filter(e => C.me.some(u => hyp(u.x - e.x, u.y - e.y) < 18)).length >= 2;
    // 통솔이 낮으면 형세가 바뀐 뒤 명을 고치기까지 더 걸린다
    const m = C.m, slow = Math.round(m.lag * 2.2), wq = 0.35 + 0.65 * m.wu;
    if (G.t - (P.chk || 0) < (near ? 5 : 10) + slow) return; P.chk = G.t;
    const my0 = (Bt.str0 && Bt.str0[s]) || 1, en0 = (Bt.str0 && Bt.str0[3 - s]) || 1;
    const myL = 1 - TAC.strength(Bt, s) / my0, enL = 1 - TAC.strength(Bt, 3 - s) / en0;
    const enOrg = C.eok.length ? C.eok.reduce((a, e) => a + orgF(e), 0) / C.eok.length : 0;
    const enRout = C.en.length ? C.en.filter(e => e.st === 'retreat').length / C.en.length : 0;
    const idle = G.t - (Bt.lastFight || 0);
    let nk = null, why = '';
    const eP = Bt.plan[3 - s];
    // 지략이 높으면 맞붙기 전에 적진의 움직임을 읽고, 그 작전에 강한 작전으로 고친다 (한 번)
    if (!P.rd && eP && G.t > 14 && !C.me.some(u => u.combat)) {
      P.rd = 1; const dug = (Bt.dug || []).some(w => w.side === s), nar = Bt.site && Bt.site.narrow;
      if (!dug && !nar && m.iq > 0.5 && Bt.rng() < m.iq * 0.9) {
        const sc = scores(Bt, s, C).sc, B = ANSW[eP.k] || {}; for (const k in B) if (sc[k] > -5) sc[k] += B[k];
        const k = pick(Bt, sc, null, m); if (k !== P.k && sc[k] > sc[P.k] + 0.2) { P.k = k; P.t0 = G.t; P.st = 0; P.home = null; P.grp = P.wg = null; if (k === 'flank') P.fs = pickFlank(Bt, s, C); announce(Bt, s, P, ['적진의 움직임을 읽고', '아군의 움직임을 읽고']); return; }
      }
    }
    if (P.k !== 'pursue' && C.R >= 0.85 * m.K && (enRout > 0.3 || (enOrg < 0.4 && enL > 0.15)) && Bt.rng() < wq) { // 무용이 낮으면 몰아칠 때를 놓친다
      nk = 'pursue'; why = ['적이 무너지기 시작하자', '아군이 흔들리는 것을 보고']; }
    else if (OFFN.has(P.k) && P.k !== 'pursue' && myL > 0.28 && C.R < 0.85 * m.K && G.t - P.t0 > 30) { nk = 'hold'; why = ['공세가 꺾이자', '공세가 꺾이자']; }
    else if (P.k === 'pursue' && C.R < 0.75) { nk = 'hold'; why = ['몰아치던 힘이 다하자', '몰아치던 힘이 다하자']; }
    // 지략이 높으면 물러나는 적 가운데가 미끼임을 알아보고 따라 들어가지 않는다
    else if (OFFN.has(P.k) && !P.wise && eP && eP.k === 'lure' && eP.st === 0 && G.t - eP.t0 > 8 && m.iq > 0.6 && Bt.rng() < m.iq) { P.wise = 1; nk = 'hold'; why = ['적의 유인을 알아채고', '유인을 알아채고']; }
    else if ((P.k === 'hold' || P.k === 'delay') && C.R >= 0.9 * m.K && enOrg < 0.5 && enL > 0.12 && Bt.rng() < wq) { nk = 'counter'; why = ['버티던 적이 지치자', '아군이 지친 틈을 타']; }
    // 능동 방어: 진지가 없으면 서서 맞지 않는다. 다가온 적이 전열에 닿을 즈음 전군이 함께 되받아친다
    else if (P.k === 'hold' && C.R >= 0.7 && !(Bt.dug || []).some(w => w.side === s) && G.t - (P.ctr || -99) > 60 && near) { P.ctr = G.t; nk = 'counter'; why = ['적이 코앞에 다가오자', '아군이 가까이 다가가자']; }
    else if ((P.k === 'hold' || P.k === 'delay') && G.t - P.t0 > 45 && C.R / m.K >= (Bt.att === s ? 0.85 : !Bt.att && !(Bt.dug || []).some(w => w.side === s) ? 0.95 : 1.2) && (idle > 80 || press(C) < 0.25)) { nk = pick(Bt, scores(Bt, s, C).sc, ['line', 'wing', 'flank', 'pierce'], C.m); why = ['적이 움직이지 않자', '아군이 움직이지 않자']; }
    else if (P.k === 'lure' && P.st === 0 && G.t - P.t0 > 70) { nk = C.R >= 1.1 ? 'line' : 'hold'; why = ['적이 미끼를 물지 않자', '아군이 미끼를 물지 않자']; }
    
    if (nk && nk !== P.k) { P.k = nk; P.t0 = G.t; P.st = 0; P.home = null; P.grp = P.wg = null; if (nk === 'flank') P.fs = pickFlank(Bt, s, C); announce(Bt, s, P, why); }
  }
  function announce(Bt, s, P, why) {
    const nm = K[P.k].nm;
    if (s === Bt.ps) { ev(Bt, s, `아군 AI: ${why[0]} 「${nm}」${ro(nm)} 바꿉니다`, false); return; }
    const I = Bt.intel || (Bt.intel = { known: false, sharp: false });
    const plain = P.k === 'pursue' || P.k === 'counter' || P.k === 'hold' || P.k === 'delay';
    I.k = P.k; I.t = Bt.G.t; I.known = plain || I.sharp;
    ev(Bt, s, I.known ? `${why[1]} 적이 「${nm}」${ro(nm)} 나옵니다 — ${K[P.k].d}` : '적진의 움직임이 바뀌었습니다', P.k === 'pursue');
  }
  const seeIt = (Bt, s, msg, big) => { if (s === Bt.ps) return; const I = Bt.intel || (Bt.intel = {}); I.k = Bt.plan[s].k; I.known = true; I.t = Bt.G.t; ev(Bt, s, msg, big); };

  /* ---------------- 작전 실행 ---------------- */
  // 산길 우회 (고개·협곡): 발 빠른 창대·사격대 두셋이 산허리 길로 적의 등 뒤 골짜기에 내려선다. 나머지는 골짜기 정면을 붙잡는다
  function trailFlank(Bt, s, P, C, us) {
    const G = C.G, tr = (Bt.T.trails || []).find(t => t.sd === P.fs) || (Bt.T.trails || [])[0];
    if (!tr) return EX.line(Bt, s, P, C, us);
    const pts = s === Bt.ps ? tr.pts : tr.pts.slice().reverse(); // 제 편 끝에서 적 편 끝으로
    if (!P.grp) { const cand = us.filter(u => (u.type === 'i' || u.type === 's') && !u.gen).sort((a, b) => hyp(a.x - pts[0][0], a.y - pts[0][1]) - hyp(b.x - pts[0][0], b.y - pts[0][1])); P.grp = cand.slice(0, clamp(Math.round(us.length * 0.18), 1, 3)).map(u => u.id); }
    const grp = P.grp.map(id => G.U.get(id)).filter(u => u && !u.dead && u.st === 'ok'), gs = new Set(grp.map(u => u.id));
    const W1 = pts[Math.floor(pts.length * 0.72)], W2 = pts[pts.length - 1];
    const [gx, gy] = grp.length ? cen(grp) : [0, 0];
    if (P.st === 0 && grp.length && (hyp(gx - W1[0], gy - W1[1]) < 10 || G.t - P.t0 > 70)) { P.st = 1; seeIt(Bt, s, `적 별동대가 ${lr(tr.sd)} 산길을 타고 아군 뒤 골짜기로 내려옵니다!`, true); }
    for (const u of grp) {
      if (u.blockBy) continue;
      if (P.st === 0) goTo(G, u, W1[0], W1[1], 'move', true);
      else { const e = nearest(C.eok, W2[0], W2[1]); if (u.combat || (e && hyp(u.x - e.x, u.y - e.y) < 14)) attack(G, u, e); else goTo(G, u, W2[0], W2[1], 'off', true); }
    }
    const hit = P.st === 1 && grp.some(u => u.combat);
    for (const u of us) {
      if (gs.has(u.id) || u.blockBy) continue;
      if (u.type === 's' || u.type === 'g') { shootFrom(C, u); continue; }
      if (hit) { attack(G, u, nearest(C.eok, u.x, u.y)); continue; }
      goTo(G, u, u.x, C.efront - C.f * 9, 'line');
    }
  }
  // 우회대: 한번 뽑으면 끝까지 그 대들이 함께 움직인다 (기마와, 우회하는 쪽 끝의 창대 한둘)
  function flankGrp(P, C) {
    if (!P.grp) {
      const fs = P.fs || -1, inf = C.all.filter(u => u.type === 'i' && !u.gen).sort((a, b) => (b.x - a.x) * fs), cav = C.all.filter(u => u.type === 'c' && !u.gen);
      P.grp = [...cav, ...inf.slice(0, clamp(Math.round(C.all.length * 0.22) - cav.length, cav.length ? 0 : 1, 3))].map(u => u.id);
    }
    return P.grp.map(id => C.G.U.get(id)).filter(u => u && !u.dead && u.st === 'ok');
  }
  const EX = {
    hold(Bt, s, P, C, us) {
      const G = C.G;
      for (const u of us) {
        const [hx, hy] = home(P, u);
        if (u.ord.ty === 'atk') { const e = G.U.get(u.ord.tgt); if (e && !e.dead && e.st === 'ok' && hyp(e.x - hx, e.y - hy) < 26 && orgF(u) > 0.4) continue; }
        if (u.type === 'c') { // 기마: 지친 적·사격대·물러나는 적을 되받아친다
          const e = orgF(u) > 0.5 && nearest(C.en, u.x, u.y, e => hyp(e.x - u.x, e.y - u.y) < 22 && (e.st === 'retreat' || orgF(e) < 0.35 || ((e.type === 's' || e.type === 'g') && e.combat)));
          if (e) { attack(G, u, e); continue; }
        } else if (u.type === 'i' && orgF(u) > 0.7) {
          const e = nearest(C.eok, u.x, u.y, e => hyp(e.x - u.x, e.y - u.y) < 9 && orgF(e) < 0.25);
          if (e) { attack(G, u, e); continue; }
        }
        if (u.blockBy) continue;
        if (hyp(u.x - hx, u.y - hy) > 6) goTo(G, u, hx, hy, 'move'); else hold(u);
      }
    },
    delay(Bt, s, P, C, us) {
      const G = C.G;
      for (const u of us) {
        const e = nearest(C.eok, u.x, u.y);
        const d = e ? hyp(e.x - u.x, e.y - u.y) : 99;
        if (u.type === 'c' && e && d < 14 && (e.type === 's' || e.type === 'g') && orgF(u) > 0.5) { attack(G, u, e); continue; }
        if (d < 8 && (orgF(u) < 0.65 || u.type === 's' || u.type === 'g')) { goTo(G, u, u.x, u.y - C.f * 9, 'move'); continue; }
        if (u.blockBy) continue; hold(u);
      }
    },
    line(Bt, s, P, C, us) {
      const G = C.G, inf = us.filter(u => u.type === 'i');
      // 전열 맞추기: 앞서 나간 대는 기다린다
      const prog = inf.length ? inf.reduce((a, u) => a + u.y * C.f, 0) / inf.length : 0;
      const xs = us.filter(u => u.type !== 'c').map(u => u.x), lo = xs.length ? Math.min(...xs) : C.mx, hi = xs.length ? Math.max(...xs) : C.mx;
      for (const u of us) {
        if (u.blockBy) continue;
        if (u.type === 's' || u.type === 'g') { shootFrom(C, u); continue; }
        if (u.type === 'c') {
          const left = u.x < C.mx, ext = nearest(C.eok, left ? C.eMin : C.eMax, C.ey);
          if (G.t - P.t0 > 15 && ext && ext.combat && orgF(u) > 0.5) attack(G, u, ext);
          else goTo(G, u, left ? lo - 9 : hi + 9, u.y + C.f * 2, 'move');
          continue;
        }
        if (u.y * C.f - prog > 7 && !u.combat) { hold(u); continue; }
        const e = bandFoe(C, u); if (!e) { hold(u); continue; }
        goTo(G, u, u.x * 0.6 + e.x * 0.4, e.y, 'off');
      }
    },
    counter(Bt, s, P, C, us) {
      const G = C.G;
      for (const u of us) {
        if (u.blockBy) continue;
        if (u.type === 's' || u.type === 'g') { shootFrom(C, u); continue; }
        const e = nearest(C.eok, u.x, u.y, e => hyp(e.x - u.x, e.y - u.y) < 30 && orgF(e) < 0.55) || (u.type === 'c' ? nearest(C.en, u.x, u.y, e => e.st === 'retreat') : null) || bandFoe(C, u);
        attack(G, u, e);
      }
    },
    pursue(Bt, s, P, C, us) {
      const G = C.G;
      for (const u of us) {
        if (u.blockBy) continue;
        if (u.type === 'g') { shootFrom(C, u); continue; }
        if (u.type === 'c') { attack(G, u, nearest(C.en, u.x, u.y, e => e.st === 'retreat') || nearest(C.eok, u.x, u.y)); continue; }
        attack(G, u, nearest(C.eok, u.x, u.y) || nearest(C.en, u.x, u.y));
      }
    },
    wing(Bt, s, P, C, us) {
      const G = C.G;
      // 날개는 처음에 정한 대로: 양 끝의 창대 한둘씩과 기마
      if (!P.wg) { P.wg = {}; const inf = C.all.filter(u => u.type === 'i' && !u.gen).sort((a, b) => a.x - b.x), n = Math.max(1, Math.min(2, Math.floor(inf.length / 4))); inf.slice(0, n).forEach(u => P.wg[u.id] = -1); inf.slice(-n).forEach(u => P.wg[u.id] = 1); for (const u of C.all) if (u.type === 'c') P.wg[u.id] = u.x < C.mx ? -1 : 1; }
      const W = us.filter(u => P.wg[u.id]), mid = us.filter(u => !P.wg[u.id]), met = C.me.some(u => u.combat);
      // 1: 적의 손이 닿지 않는 데서 적보다 넓게 벌린다 → 2: 전군이 함께 나아가 가운데가 붙잡고 날개가 끝을 감싼다
      if (P.st === 0 && (met || G.t - P.t0 > 75 || us.filter(u => (C.efront - u.y) * C.f < 30).length >= us.length * 0.75)) P.st = 1;
      const midIn = mid.some(u => u.combat) || C.me.some(u => u.combat && !P.wg[u.id]);
      if (P.st === 1 && midIn) P.st = 2;
      for (const u of mid) {
        if (u.blockBy) continue;
        if (P.st === 0) { goTo(G, u, u.x, C.efront - C.f * (u.type === 'i' ? 22 : 26), 'line'); continue; }
        if (u.type === 's' || u.type === 'g') shootFrom(C, u); else attack(G, u, bandFoe(C, u));
      }
      for (const u of W) {
        if (u.blockBy) continue;
        const sg = P.wg[u.id], ed = sg < 0 ? C.eMin : C.eMax, off = u.type === 'c' ? 14 : 5;
        if (P.st === 0) goTo(G, u, ed + sg * off, C.efront - C.f * 21, 'line');
        else if (P.st === 1 && u.type === 'c') goTo(G, u, ed + sg * 14, C.efront - C.f * 4, 'move', true); // 가운데가 맞붙기를 기다린다
        else attack(G, u, nearest(C.eok, ed, C.efront + C.f * 4));
      }
    },
    flank(Bt, s, P, C, us) {
      if (Bt.site && Bt.site.narrow) return trailFlank(Bt, s, P, C, us);
      const G = C.G, fs = P.fs || -1, grp = flankGrp(P, C).filter(u => !C.used.has(u.id)), gs = new Set(P.grp);
      const cavs = grp.some(u => u.type === 'c');
      // 바깥으로 돌아 적 전열 끝의 옆구리에 닿는다 (너무 깊이 들어가 홀로 싸우지 않는다)
      const W1 = [fs < 0 ? C.eMin - 21 : C.eMax + 21, C.efront - C.f * 4], W2 = [fs < 0 ? C.eMin : C.eMax, C.efront + C.f * 4];
      const [gx, gy] = cen(grp), line = us.filter(u => !gs.has(u.id)), met = C.me.some(u => u.combat && !gs.has(u.id));
      const inPlace = !grp.length || hyp(gx - W1[0], gy - W1[1]) < 12, up = line.filter(u => (C.efront - u.y) * C.f < 30).length >= line.length * 0.7;
      if (P.st === 0 && !P.seen && grp.length && G.t - P.t0 > 15) { P.seen = 1; seeIt(Bt, s, `적 ${cavs ? '기마대' : '한 무리'}가 ${lr(fs)}으로 크게 돌아 나갑니다 (우회하려는 듯합니다)`, false); }
      if (P.st === 0 && (met || (inPlace && up) || G.t - P.t0 > 75)) { P.st = 1; P.hitT = G.t; }
      // 정면이 적을 붙잡으면 우회대가 돌아선 적의 옆구리를 친다
      if (P.st === 1 && (met && G.t - P.hitT > 4 || G.t - P.hitT > 25)) { P.st = 2; seeIt(Bt, s, `적 ${cavs ? '기마대' : '별동대'}가 아군 ${lr(-fs * (s === Bt.ps ? -1 : 1) * -1)} 옆구리로 돌아 들어옵니다!`, true); }
      for (const u of grp) {
        if (u.blockBy) continue;
        if (P.st < 2) goTo(G, u, W1[0], W1[1], 'move', true);
        else attack(G, u, nearest(C.eok, W2[0], W2[1], e => e.combat && Math.abs(e.x - W2[0]) < 30) || nearest(C.eok, W2[0], W2[1]));
      }
      for (const u of line) {
        if (u.blockBy) continue;
        if (P.st === 0) { goTo(G, u, u.x, C.efront - C.f * (u.type === 'i' ? 22 : 26), 'line'); continue; } // 닿지 않는 데서 전열을 맞춘다
        if (u.type === 's' || u.type === 'g') { shootFrom(C, u); continue; }
        attack(G, u, bandFoe(C, u));
      }
    },
    pierce(Bt, s, P, C, us) {
      const G = C.G, T = thirds(us.filter(u => u.type === 'i' || u.type === 's'));
      const eh = TAC.hqUnit(Bt, 3 - s), tgt = eh && !eh.dead && eh.st === 'ok' ? eh : nearest(C.eok, C.mx, C.efront);
      if (!tgt) return;
      const spear = T.M.filter(u => u.type === 'i'), inCombat = spear.some(u => u.combat);
      for (const u of spear) { if (u.blockBy) continue; const e = nearest(C.eok, u.x, u.y, e => Math.abs(e.x - tgt.x) < 18) || tgt; goTo(G, u, e.x, e.y, 'off'); }
      for (const u of us.filter(u => u.type === 'c')) {
        if (u.blockBy) continue;
        if (inCombat || P.st === 1) { P.st = 1; attack(G, u, nearest(C.en, tgt.x, tgt.y, e => e.st === 'retreat' && hyp(e.x - tgt.x, e.y - tgt.y) < 25) || tgt); }
        else goTo(G, u, C.mx + (u.x < C.mx ? -4 : 4), C.my - C.f * 3, 'move'); // 창대 뒤에서 기다린다
      }
      for (const u of [...T.L, ...T.R, ...T.M.filter(u => u.type === 's')]) {
        if (u.blockBy) continue;
        if (u.type === 's' || u.type === 'g') { shootFrom(C, u); continue; }
        goTo(G, u, u.x, C.my * 0.6 + C.efront * 0.4, 'line'); // 날개는 반쯤 나아가 옆을 막는다
      }
      for (const u of us.filter(u => u.type === 'g')) shootFrom(C, u);
    },
    lure(Bt, s, P, C, us) {
      const G = C.G, T = thirds(us.filter(u => u.type === 'i' || u.type === 's'));
      if (P.front0 == null) P.front0 = C.mfront;
      // 적이 따라 들어왔는가: 처음 아군 전열을 넘은 적
      const deep = C.eok.filter(e => (e.y - P.front0) * C.f < -2);
      if (P.st === 0 && (deep.length >= 2 || G.t - P.t0 > 70 && deep.length)) { P.st = 1; seeIt(Bt, s, '물러나던 적 가운데가 돌아서고, 양 날개와 기마가 덮쳐 옵니다 — 유인이었습니다!', true); }
      if (P.st === 0) {
        if (!P.seen) { P.seen = 1; if (s !== Bt.ps) ev(Bt, s, Bt.intel && Bt.intel.sharp ? '적 가운데가 물러납니다 — 끌어들이려는 수일 수 있습니다' : '적 가운데가 물러납니다', false); }
        for (const u of T.M) { if (u.blockBy && orgF(u) > 0.5) continue; const [hx, hy] = home(P, u); goTo(G, u, hx, hy - C.f * 15, 'move'); }
        for (const u of [...T.L, ...T.R, ...us.filter(u => u.type === 'c' || u.type === 'g')]) { if (u.blockBy) continue; if (u.type === 's' || u.type === 'g') shootFrom(C, u); else hold(u); }
        return;
      }
      const tg = deep.length ? deep : C.eok;
      for (const u of us) {
        if (u.blockBy) continue;
        if (u.type === 'g') { shootFrom(C, u); continue; }
        attack(G, u, nearest(tg, u.x, u.y));
      }
    },
  };

  // 모든 작전에 공통: 총대장 본진은 가운데 뒤, 크게 지친 대는 뒤로 물려 추스른다
  function common(Bt, s, P, C) {
    const G = C.G, bold = P.o && (P.o.per === 'bold' || P.o.per === 'rash');
    for (const u of C.me) {
      if (u.blockBy || C.used.has(u.id)) continue;
      if (orgF(u) < 0.28 && !u.combat && P.k !== 'pursue') { const [hx, hy] = home(P, u); goTo(G, u, hx, hy - C.f * 10, 'move'); C.used.add(u.id); continue; }
      if (u.gen && !(bold && (P.k === 'pierce' || P.k === 'pursue'))) { goTo(G, u, C.mx, C.mfront - C.f * 8, 'move'); C.used.add(u.id); }
    }
  }

  /* ---------------- 협공·구원·교대: 어느 작전이든 대들이 서로를 돕는다 ---------------- */
  // 한 대를 여럿이 함께 치면 되받는 피해가 나뉜다. 아군과 맞붙어 등·옆구리를 보인 적, 지친 적을 골라 두셋이 함께 친다
  const FT = { hold: [0.5, 28], delay: [1.1, 16], line: [0.6, 28], wing: [0.6, 28], flank: [0.65, 24], pierce: [0.6, 28], lure: [0.9, 18], counter: [0.5, 30], pursue: [0.4, 34] };
  function hit(C, u, e, pw) { // u 가 e 를 칠 때 기대되는 피해
    const G = C.G, M = G.M, c = M.cell(e.x, e.y), T = UT[u.type];
    const an = Math.atan2(u.y - e.y, u.x - e.x) - (e.fa == null ? 0 : e.fa), off = Math.abs(Math.atan2(Math.sin(an), Math.cos(an))), sd = off > 2.1 ? 2 : off > 1.05 ? 1 : 0;
    let k = pw(u) * (u.type === 's' ? 10 : T.atk) * (u.meleeK || 1) * (sd === 2 ? 1.5 : sd ? 1.25 : 1) * clamp(1 + (G.hgt[M.cell(u.x, u.y)] - G.hgt[c]) * 0.012, 0.72, 1.25) * SIM.TERR[M.grid[c] & 7].def;
    const ft = G.fortS && G.fortS[c] === e.side ? G.fortK[c] : 0; if (ft) k *= 1 - 0.58 * ft;
    if (u.type === 'c') { if (ft) k *= 0.6; k *= e.type === 's' || e.type === 'g' ? 1.6 : e.pike && !sd ? 0.5 : 1.1; if (e.dr === 'sq') k *= 0.45; }
    return [k, sd];
  }
  function fight(Bt, s, P, C) {
    const G = C.G; let [th, reach] = FT[P.k] || FT.line; const stay = P.k === 'hold' || P.k === 'delay' || (P.k === 'lure' && P.st === 0);
    const pw = u => Math.pow(Math.max(u.hp, 1) / 100, 0.8) * (0.35 + 0.65 * orgF(u)) * u.q * (u.sz || 1);
    const away = P.k === 'flank' && P.st < 2 && !(Bt.site && Bt.site.narrow) ? new Set(flankGrp(P, C).map(u => u.id)) : null; // 돌아가는 우회대는 곁의 싸움에 말려들지 않는다
    const bodies = C.me.filter(u => !C.used.has(u.id) && u.type !== 'g' && !(away && away.has(u.id)));
    // 교대: 맞붙어 지친 대는 곁에 성한 아군이 있으면 빠져 숨을 고른다
    for (const u of C.me) {
      if (u.type === 'g' || P.k === 'pursue') { u.rest = 0; continue; }
      if (u.rest && (orgF(u) > 0.62 || G.t - u.rest > 40)) u.rest = 0;
      if (!u.rest && u.combat && orgF(u) < 0.34 && G.t - (u.restT || -99) > 30) {
        const foe = u.blockBy ? G.U.get(u.blockBy) : nearest(C.eok, u.x, u.y);
        if (foe && orgF(foe) > orgF(u) + 0.08 && C.me.some(v => v !== u && !v.rest && orgF(v) > 0.5 && v.type !== 'g' && hyp(v.x - u.x, v.y - u.y) < 13)) { u.rest = u.restT = G.t; }
      }
      if (u.rest) { goTo(G, u, u.x, u.y - C.f * 14, 'move'); C.used.add(u.id); }
    }
    // 성향: 용맹·저돌은 어려운 싸움에도 붙고, 신중은 이길 만한 데만 붙는다
    th *= 0.5 + 0.5 * C.m.K;
    const free = new Set(bodies.filter(u => !C.used.has(u.id))), on = new Map();
    const add = (e, u) => { if (!on.has(e.id)) on.set(e.id, []); on.get(e.id).push(u); };
    // 이미 칼을 맞댄 대는 그대로 싸운다
    for (const u of C.me) if (u.blockBy && !u.rest) { const e = G.U.get(u.blockBy); if (e && !e.dead) { add(e, u); free.delete(u); } }
    const near = (L, x, y, r) => { let t = 0; for (const v of L) if (hyp(v.x - x, v.y - y) < r) t += pw(v); return t; };
    const rows = [];
    for (const e of C.eok) {
      const f0 = near(C.me, e.x, e.y, 17), e0 = near(C.eok, e.x, e.y, 13); if (!f0) continue;
      const ta = UT[e.type].def * (e.meleeK || 1) * pw(e) * (1 + 0.25 * (e.ent || 0)) * (e.type === 's' ? 0.85 : e.type === 'g' ? 0.4 : 1) * 1.3;
      rows.push({ e, ta, L: Math.pow(clamp(f0 / Math.max(0.01, e0), 0.4, 1.8), 0.6), tired: 1 + 0.7 * (1 - orgF(e)) });
    }
    for (let it = 0; it < 40 && free.size; it++) {
      let best = null;
      for (const r of rows) {
        const e = r.e, A = on.get(e.id) || [], room = 3 - A.length; if (room <= 0) continue;
        const cand = [];
        for (const u of free) {
          const d = hyp(e.x - u.x, e.y - u.y); if (d > (u.type === 's' ? Math.min(reach, 17) : reach)) continue;
          if (u.type === 's' && e.st === 'ok' && !e.blockBy && !(d < 10 && u.combat) && orgF(e) > 0.3) continue; // 사격대는 맞붙은 적에게만 달려든다
          if (stay) { const [hx, hy] = home(P, u); if (hyp(e.x - hx, e.y - hy) > reach + 3) continue; }
          const [k, sd] = hit(C, u, e, pw), ownFort = G.fortS && G.fortS[G.M.cell(u.x, u.y)] === s ? G.fortK[G.M.cell(u.x, u.y)] : 0;
          cand.push([k * (1 - 0.35 * ownFort) / (1 + Math.max(0, d - 7) / 30), u, sd]);
        }
        if (!cand.length) continue; cand.sort((a, b) => b[0] - a[0]);
        const pick = cand.slice(0, room); let D = 0, sds = 0; for (const [k, , sd] of pick) { D += k; sds += sd; } for (const u of A) D += hit(C, u, e, pw)[0];
        const n = pick.length + A.length, v = D / (r.ta * (1 + 0.1 * (n - 1)) * (1 - 0.12 * Math.min(2, sds))) * r.L * r.tired;
        if (v > th && (!best || v > best.v)) best = { v, e, pick };
      }
      if (!best) break;
      for (const [, u] of best.pick) { attack(G, u, best.e); free.delete(u); C.used.add(u.id); add(best.e, u); }
    }
    // 구원: 지키는 작전에서 할 일 없는 대는 가장 위태로운 아군 뒤로 다가간다 (한 곳이 무너지는 것을 보고만 있지 않는다)
    if (stay) {
      const hot = []; for (const v of C.me) { const e0 = near(C.eok, v.x, v.y, 16); if (e0) hot.push([e0 / Math.max(0.05, near(C.me, v.x, v.y, 13)), v]); }
      // 사격대: 사거리 밖에 서 있지 말고, 아군과 맞붙은 적을 쏠 수 있는 데까지 다가간다
      for (const u of [...free]) {
        if (u.type !== 's' || (G.fortS && G.fortS[G.M.cell(u.x, u.y)] === s)) continue; const R = u.rng || UT.s.rng || 10;
        if (nearest(C.eok, u.x, u.y, e => hyp(e.x - u.x, e.y - u.y) < R * 0.9)) continue;
        const e = nearest(C.eok, u.x, u.y, e => e.combat && hyp(e.x - u.x, e.y - u.y) < 34); if (!e) continue;
        const d = hyp(e.x - u.x, e.y - u.y), k = (d - R * 0.75) / d; goTo(G, u, u.x + (e.x - u.x) * k, u.y + (e.y - u.y) * k, 'move'); C.used.add(u.id); free.delete(u);
      }
      hot.sort((a, b) => b[0] - a[0]); const send = new Map();
      for (const u of free) {
        if (u.type === 'g' || nearest(C.eok, u.x, u.y, e => hyp(e.x - u.x, e.y - u.y) < 20)) continue;
        if (G.fortS && G.fortS[G.M.cell(u.x, u.y)] === s && !(hot[0] && hot[0][0] > 1.6)) continue;
        const h = hot.find(([r, v]) => r > 0.8 && hyp(v.x - u.x, v.y - u.y) < 60 && (send.get(v.id) || 0) < 2); if (!h) continue;
        const v = h[1], k = send.get(v.id) || 0; send.set(v.id, k + 1); goTo(G, u, v.x + (k ? 1 : -1) * 6, v.y - C.f * 6, 'move'); C.used.add(u.id);
      }
    }
  }

  function run(Bt, s, autoOnly) {
    const G = Bt.G; if (Bt.phase !== 'fight') return;
    Bt.plan = Bt.plan || {};
    if (!Bt.plan[s]) choose(Bt, s);
    const P = Bt.plan[s], C = ctx(Bt, s, autoOnly);
    if (!C.me.length || !C.eok.length) return;
    if (!P.home) { P.home = {}; for (const u of C.all) P.home[u.id] = [u.x, u.y]; }
    for (const u of C.all) if (!P.home[u.id]) P.home[u.id] = [u.x, u.y];
    // 짙은 안개: 앞이 보이지 않으니 진을 지키며 걷히기를 기다린다. 적이 닿으면 싸운다
    if (Bt.wx && Bt.wx.fog > 0.45 && !P.fogOut) {
      if (C.all.some(u => u.combat) || C.eok.some(e => C.all.some(u => hyp(u.x - e.x, u.y - e.y) < Bt.see))) P.fogOut = 1;
      else { Bt.lastFight = G.t; for (const u of C.me) if (u.path && u.ord && u.ord.ty !== 'hold') { u.path = null; u.ord = { ty: 'hold' }; } return; }
    }
    adapt(Bt, s, P, C);
    // 통솔이 낮으면 본진에서 먼 대부터 새 명이 늦게 닿아 하던 일을 그대로 한다 (서로 어긋난다)
    if (C.m.lag > 0) {
      const h = TAC.hqUnit(Bt, s), t = 66 - C.m.lag * 4, R = 10 + t / 6, b = Math.floor(G.t / 18);
      for (const u of C.me) { const far = !h || hyp(h.x - u.x, h.y - u.y) > R, q = C.m.lag / 9 * (far ? 0.55 : 0.2), v = Math.sin(u.id * 12.9898 + b * 78.233) * 43758.5453; if (v - Math.floor(v) < q) C.used.add(u.id); }
    }
    common(Bt, s, P, C);
    fight(Bt, s, P, C);
    (EX[P.k] || EX.hold)(Bt, s, P, C, C.me.filter(u => !C.used.has(u.id)));
  }
  // 플레이어에게 보이는 적정: 아는 만큼만
  function intel(Bt) {
    const I = Bt.intel; if (!I) return null;
    if (!I.known) return { kj: '?', nm: '알 수 없음', d: '척후가 적의 속셈을 읽지 못했습니다. 지략이 높은 장수가 있으면 더 잘 읽습니다.' };
    const k = K[I.k]; return { kj: k.kj, nm: k.nm, d: k.d };
  }
  return { K, choose, formation, begin, run, intel };
})();
