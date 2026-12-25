/* ===== ai.js ===== */
/* 가문의 머리: 살림은 달마다, 군사는 이틀마다. 사람이 쓰는 명령(R.act)과 판정식만 쓴다 */
(R => {
  'use strict';
  const { clamp, rnd, pick, ctrl } = R, A = R.act, W = () => R.W;
  const fieldMen = (S, h) => R.armies(S, h).reduce((s, a) => s + a.men, 0);
  /* ---- 살림 ---- */
  function manage(S, h) {
    const H = S.H[h], F = R.lands(S, h), D = R.direct(S, h), P = R.people(S, h), hd = R.head(S, h), war = R.warsOf(S, h).length > 0; if (!F.length) return;
    const free = P.filter(p => p.id !== hd.id && !R.busy(S, p) && !R.fiefsOf(S, p.id).length);
    for (const k of ['gen', 'adm', 'stg', 'fin', 'dip', 'ins']) if (!R.postP(S, h, k)) { const s = R.POST[k].s, p = free.filter(q => !q.post).sort((a, b) => b.st[s] - a.st[s])[0]; if (p && p.st[s] > 45) A.post(S, h, k, p.id); }
    for (const f of D) if (f.gov == null && !f.occ) { const p = free.filter(q => q.gov == null).sort((a, b) => (b.st.p - (b.post ? 8 : 0)) - (a.st.p - (a.post ? 8 : 0)))[0]; if (p) A.gov(S, f.id, p.id); }
    for (const f of D) f.tax = f.min < 42 ? 0 : (f.min > 60 && (H.gold < 300 || war)) ? 2 : 1;
    if (D.length > R.limit(S, h) && !H.crown) { const f = D.filter(z => z.id !== H.seat && !z.occ && !z.sg).sort((a, b) => R.dist(H.seat, b.id) - R.dist(H.seat, a.id))[0]; if (f) { const c = P.filter(p => p.id !== hd.id && !p.cap && !p.off && p.id !== H.heir && R.fiefsOf(S, p.id).length < 2).sort((a, b) => (b.loy + b.mer * 0.5 + (b.kin ? 10 : 0) - b.amb * 0.3 - R.fiefsOf(S, b.id).length * 25) - (a.loy + a.mer * 0.5 + (a.kin ? 10 : 0) - a.amb * 0.3 - R.fiefsOf(S, a.id).length * 25))[0]; if (c) A.enfeoff(S, c.id, f.id, { tax: hd.per === 'rash' ? 0.35 : 0.25, lev: 1, her: H.laws.includes('her') }); } }
    for (const p of R.vassals(S, h)) if (p.loy < 46 && rnd(S) < 0.4) { if (H.gold > 260 && !(S.t - (p.gt || -999) < 60)) A.gift(S, p.id, 100); else if (p.c.tax > 0.2 && S.t - (p.ct || -999) > 200) A.contract(S, p.id, { ...p.c, tax: p.c.tax - 0.1 }); }
    // 짓기
    const res = war ? 300 : 140; if (H.gold > res) { let b = null, bv = 0; for (const f of D) { if (f.occ || f.sg) continue; const bd = W().F[f.id].nb.some(n => !R.friend(S, h, ctrl(S.F[n[0]]))), w = W().F[f.id]; const V = { irr: 2.2 * w.fert, mkt: 2.4 * R.comOf(f) / 50, bar: 1.8 + (hd.amb - 50) / 60, wal: bd ? 1.6 : 0.4, gra: bd ? 0.7 : 0.3, sch: H.inf < 40 ? 1.3 : 0.6, prt: w.sea ? 2.2 : 0, spc: w.sp ? 2.6 : 0, sta: 0.4 }; for (const k in V) { if (!V[k] || R.bldWhy(S, f, k)) continue; const c = R.bldCost(f, k); if (H.gold - c < res) continue; const v = V[k] / (1 + (f.b[k] || 0) * 0.8) * (0.6 + rnd(S) * 0.8); if (v > bv) { bv = v; b = [f.id, k]; } } } if (b) A.build(S, b[0], b[1]); }
    const need = -R.budget(S, h).food * 8; if (H.food < need * 0.5 && H.gold > 150) A.trade(S, h, Math.min(3000, Math.floor((H.gold - 100) / (S.price / 100 * 1.1)))); else if (H.food > need * 1.6 + 5000 && H.gold < 700) A.trade(S, h, -Math.min(4000, Math.round(H.food * 0.15)));
    if (P.length < F.length * 1.5 + 6 && H.gold > 260 && rnd(S) < 0.35) { const p = R.freemen(S).filter(p => R.hireCost(p) < H.gold - 150).sort((a, b) => R.score(b) - R.score(a))[0]; if (p) A.recruit(S, h, p.id); }
    if (!H.minor && !H.crown && rnd(S) < 0.05 && H.laws.length < 3) { const c = hd.fac === 'mu' ? ['sol', 'str', 'her'] : hd.fac === 'mun' ? ['len', 'mar', 'mer', 'cen'] : ['her', 'mar', 'str']; const k = c.find(z => !H.laws.includes(z)); if (k) A.law(S, h, k); }
  }
  /* ---- 조정 ---- */
  function court(S, h) {
    const H = S.H[h]; if (H.minor) return; const P = R.people(S, h), hd = R.head(S, h);
    for (const D of R.offices()) { const o = S.C.off[D.id], mine = o.cand.find(c => c.h === h);
      if (o.st === 'nom' && !mine && !H.crown && H.inf > 14 && P.filter(p => p.off).length < 3) { if (D.id.startsWith('g:') && !S.F.some(f => f.h === h && W().F[f.id].prov === D.id.slice(2))) continue; const p = P.filter(p => p.id !== hd.id && !R.busy(S, p) && !R.fiefsOf(S, p.id).length && !(p.ban > S.t)).sort((a, b) => b.st[D.st] - a.st[D.st])[0]; if (p && p.st[D.st] > 58 && rnd(S) < 0.7 && P.length > R.lands(S, h).length + 4) A.nominate(S, D.id, p.id); }
      if (o.st === 'nom' && H.crown && !mine && !o.cand.length && rnd(S) < 0.4) { const p = P.filter(p => p.id !== hd.id && !R.busy(S, p)).sort((a, b) => b.st[D.st] - a.st[D.st])[0]; if (p && H.inf > 8) A.nominate(S, D.id, p.id); }
      if (o.st === 'del' && mine && H.inf > 12) { const top = Math.max(...o.cand.filter(c => c.h !== h).map(c => R.candV(S, D.id, c).v), 0), me = R.candV(S, D.id, mine).v, n = Math.min(H.inf * 0.5, top - me + 6); if (n > 1) A.back(S, D.id, h, Math.round(n)); }
      if (o.st === 'hold' && o.h !== h && !H.crown && D.rk < 3 && H.inf > 75 && R.relOf(S, h, o.h).v < -18 && rnd(S) < 0.12) A.impeach(S, D.id, h);
      if ((o.st === 'imp' || o.st === 'inq') && H.inf > 14 && (o.h === h || o.acc.by === h)) A.lobby(S, D.id, h, Math.round(H.inf * 0.4), o.h === h ? 'd' : 'a'); }
    if (!H.crown) { if (H.gold > 750 && rnd(S) < 0.15) A.petition(S, h, 'trib'); if (S.F.some(f => f.h === h && f.un) && H.inf > 45) { H.inf -= 20; for (const f of S.F) if (f.h === h) f.un = false; } if (S.C.ed.some(e => e.h === h) && H.inf > 95) A.petition(S, h, 'pardon'); const foe = R.warsOf(S, h).map(w => w.a === h ? w.b : w.b === h ? w.a : null).find(x => x && !S.H[x].minor && !S.H[x].crown); if (foe && H.inf > 125 && !R.petWhy(S, h, 'edict', foe)) A.petition(S, h, 'edict', foe); }
    else if (S.C.auth > 42 && rnd(S) < 0.12) { const T = R.rank(S)[0]; if (T && T.n > 17 && !S.C.ed.length && R.relOf(S, 'crown', T.h).v < 25 && T.h !== 'crown') R.edict(S, T.h, 'crown'); }
  }
  /* ---- 외교 ---- */
  function diplo(S, h) {
    const H = S.H[h]; if (H.crown) return; const O = R.houses(S).filter(o => o.id !== h && !o.crown && !R.hostile(S, h, o.id)), th = R.threatOf(S, h);
    const go = (k, o) => { if (!R.dipWhy(S, k, h, o) && R.accept(S, k, h, o).v > -6) { A.dip(S, h, o, k); return true; } return false; };
    if (!H.minor && H.gold > 200 && rnd(S) < 0.5) { const s = O.filter(o => o.minor && !o.over && R.border(S, h, o.id) && !H.over).find(o => R.accept(S, 'sub', h, o.id).v >= 0); if (s && go('sub', s.id)) return; }
    if (H.over) { const o = H.over, q = R.power(S, h) / Math.max(1, R.power(S, o)); if (!H.minor && q > 0.75 && R.relOf(S, h, o).v < 10 && rnd(S) < 0.05) A.indep(S, h); return; }
    if (th) { if (rnd(S) < 0.4) for (const o of O.filter(o => o.id !== th).sort((a, b) => R.relOf(S, h, b.id).v - R.relOf(S, h, a.id).v).slice(0, 3)) if (go('ally', o.id)) return; if (rnd(S) < 0.3 && go('nap', th)) return; if (H.minor && R.blocPower(S, th) > R.power(S, h) * 5 && rnd(S) < 0.05 && go('fealty', th)) return; }
    if (rnd(S) < 0.25) { const o = pick(S, O); if (o && R.relOf(S, h, o.id).v > 0) { if (go('trade', o.id)) return; if (R.relOf(S, h, o.id).v > 25 && H.gold > 400 && go('marry', o.id)) return; } }
    if (H.gold > 650 && rnd(S) < 0.2) { const o = th || (pick(S, O) || {}).id; if (o && o !== H.aim) go('gift', o); }
    if (!H.minor && H.gold > 420 && H.aim && rnd(S) < 0.2) { const p = R.people(S, h).filter(p => p.id !== H.head && !R.busy(S, p) && p.st.i > 65)[0], v = R.vassals(S, H.aim).filter(p => p.loy < 50).sort((a, b) => a.loy - b.loy)[0]; if (p && v) A.plot(S, h, v.loy < 33 ? 'lure' : 'stir', H.aim, v.id, p.id); }
  }
  // 아래 가문까지 쳐서 맞닿았는지
  R.near = (S, a, b) => R.bloc(S, a).some(x => R.bloc(S, b).some(y => R.border(S, x, y)));
  // 품은 뜻 0~1.6: 가주의 야심에, 가문의 크기와 칼을 쉰 햇수를 더한다. 뜻이 크면 명분을 꾸미고, 종속을 요구하고, 끝내는 욕심으로도 친다
  R.drive = (S, h) => { const H = S.H[h], n = R.bloc(S, h).reduce((s, x) => s + R.lands(S, x).length, 0); return clamp((R.head(S, h).amb - 45) / 80 + n / 40 + Math.min(0.7, Math.max(0, S.t - (H.lw || 0) - 540) / 3600), 0, 1.6); };
  // 칠 만한 이웃에 내세울 권리가 없으면 만든다
  function pretext(S, h) {
    const H = S.H[h]; if (H.crown || H.over || H.minor || H.gold < 320 || H.inf < 26 || S.env.some(e => e.k === 'plot' && e.a === h && e.p === 'claim') || R.drive(S, h) < 0.35 || rnd(S) > 0.35) return;
    const me = R.blocPower(S, h), c = S.F.filter(f => f.h !== h && !H.claims.includes(f.id) && !R.friend(S, h, f.h) && !R.treaty(S, h, f.h, 'ally') && W().F[f.id].nb.some(n => S.F[n[0]].h === h || S.H[S.F[n[0]].h].over === h) && !R.cbs(S, h, f.h).some(z => z.k === 'claim' || z.k === 'edict')).map(f => ({ f, v: R.fval(f) * clamp(me / Math.max(1, R.blocPower(S, S.H[f.h].over || f.h)), 0.2, 3) * (S.H[f.h].crown ? 0.5 : 1) })).sort((a, b) => b.v - a.v)[0]; if (!c) return;
    const p = R.people(S, h).filter(p => p.id !== H.head && !R.busy(S, p)).sort((a, b) => b.st.i - a.st.i)[0]; if (p) A.plot(S, h, 'claim', c.f.h, c.f.id, p.id);
  }
  // 오래 묶여 칠 곳이 없으면 약한 이웃과의 약속을 깬다. 이름값을 잃고 모두가 싫어한다
  function unbind(S, h) {
    const H = S.H[h]; if (H.crown || H.over || H.minor || H.pre < 34 || H.wear > 15 || S.t - (H.lw || 0) < 540 || R.warsOf(S, h).length || R.drive(S, h) < 0.75 || rnd(S) > 0.2) return; const me = R.blocPower(S, h), nb = R.houses(S).filter(o => o.id !== h && !o.crown && o.over !== h && R.near(S, h, o.id)); if (nb.some(o => !R.warWhy(S, h, o.id) && me > R.blocPower(S, S.H[o.id].over || o.id))) return;
    const c = nb.map(o => ({ o, k: ['nap', 'marry', 'ally'].filter(k => R.treaty(S, h, o.id, k)), q: me / Math.max(1, R.blocPower(S, o.id)) })).filter(z => z.k.length && z.q > 1.6).sort((a, b) => a.k.length - b.k.length || b.q - a.q)[0]; if (c) for (const k of c.k) A.breakT(S, h, c.o.id, k);
  }
  // 누구를 칠지: 힘의 비, 명분, 사이, 다른 이웃의 위협을 함께 잰다
  function wish(S, h) {
    const H = S.H[h], hd = R.head(S, h); if (H.crown || H.over || H.minor) return; const g = R.drive(S, h), ws = R.warsOf(S, h); if (H.wear > 22 + g * 14 || ws.length > 1) return; if (ws.length) { const en = [...new Set(ws.flatMap(w => R.sideW(w, h) > 0 ? w.D : w.A))].reduce((s, o) => s + R.power(S, o), 0); if (g < 0.7 || H.wear > 16 || R.blocPower(S, h) < en * 2.6) return; } const m = R.date(S.t).m; if (S.t < 90) return;
    const eat = R.yearFood(S, h) / 12; if (H.food < eat * 4 || H.gold < 180) return; const me = R.blocPower(S, h), th = R.threatOf(S, h); let b = null, bv = 0;
    for (const o of R.houses(S)) { if (o.id === h || R.warWhy(S, h, o.id) || !R.near(S, h, o.id) || (o.id === S.pl && S.t < R.DIFF[S.diff].gr && !S.wars.some(w => w.a === S.pl))) continue; const cb = R.cbs(S, h, o.id).filter(z => z.k !== 'sub' || !o.over); if (!cb.length) continue; const al = S.T.filter(t => t.k === 'ally' && (t.a === o.id || t.b === o.id)).reduce((s, t) => s + R.power(S, t.a === o.id ? t.b : t.a) * 0.6, 0), ov = o.over ? R.power(S, o.over) : 0, bz = R.warsOf(S, o.id).length && !(o.id === S.pl && S.diff < 2) ? 1.3 : 1, q = me / Math.max(1, R.blocPower(S, o.id) + al + ov) * bz; const nd = { rash: 1, bold: 1.08, calm: 1.22, cautious: 1.45 }[hd.per] / R.DIFF[S.diff].ai * (o.crown ? 1.7 - Math.min(0.4, g * 0.3) : 1) * (1 - Math.min(0.22, g * 0.14)) * (1 - clamp((S.t - (H.lw || 0) - 720) / 7200, 0, 0.4));/* 오래 쉴수록 덜 가린다 */ if (o.id === S.pl && S.diff < 2 && S.t < 1440 && !['claim', 'gov', 'edict'].some(k => cb.some(c => c.k === k))) continue; if (q < nd) continue; const best = cb.find(c => c.k === 'edict') || cb.find(c => c.k === 'claim') || cb.find(c => c.k === 'gov') || ((hd.amb > 60 && H.pre > 52) || (g > 0.55 && H.pre > 28) ? cb.find(c => c.k === 'sub') || cb.find(c => c.k === 'none') : null); if (!best) continue; const v = q * ({ edict: 1.6, claim: 1.4, gov: 1.2, sub: 0.7, none: 0.5 }[best.k]) * (1 - R.relOf(S, h, o.id).v / 80) * (th && th !== o.id ? 0.7 : 1); if (v > bv) { bv = v; b = [o.id, best]; } }
    H.aim = b ? b[0] : null; const s = m >= 9 && m <= 11 ? 1.4 : m >= 4 && m <= 8 ? 0.35 : 0.8; if (b && rnd(S) < clamp(0.08 + hd.amb / 380 + (bv - 1) * 0.08, 0.05, 0.5) * s) { const o = b[0], q = R.blocPower(S, h) / Math.max(1, R.blocPower(S, o)), bz = R.warsOf(S, o).length, rl = R.relOf(S, h, o).v; if (!A.war(S, h, o, b[1])) { const e = S.log[S.log.length - 1].k === 'big' ? S.log[S.log.length - 1] : S.log.slice().reverse().find(z => z.k === 'big'); if (e) e.chain = [`병력이 상대의 ${q.toFixed(1)}배`].concat(bz ? ['상대가 다른 싸움에 묶임'] : [], rl < -10 ? [`사이 ${rl}`] : [], `가주 ${hd.nm}의 성향: ${R.PER[hd.per]}`); } }
  }
  /* ---- 화의 ---- */
  R.aiTerms = (S, w, pro, sc) => {
    const foe = pro === w.a ? w.b : w.a, T = {}; if (w.goal.k === 'indep' && pro === w.a) return { free: true }; if (w.goal.k === 'sub' && pro === w.a && sc >= R.termCost(S, w, pro, { sub: true }).v) return { sub: true };
    const cs = R.termCost(S, w, pro, { sub: true }).v; if (sc >= cs + 8 && R.drive(S, pro) > 0.55 && !S.H[foe].crown && !S.H[foe].over && !S.H[pro].over && R.blocPower(S, pro) > R.blocPower(S, foe) * 1.6) return { sub: true }; const L = S.F.filter(f => f.h === foe && f.occ && R.friend(S, pro, f.occ)), g = w.goal.f != null && S.F[w.goal.f].h === foe && w.a === pro ? S.F[w.goal.f] : null, cl = S.H[pro].claims; T.cede = []; const C = L.slice(); if (g && !C.includes(g)) C.push(g); C.sort((a, b) => ((b === g) * 40 + cl.includes(b.id) * 20 + R.fval(b)) - ((a === g) * 40 + cl.includes(a.id) * 20 + R.fval(a)));
    const all = R.lands(S, foe).every(f => f.occ); const cap = all ? sc * 1.35 : sc; for (const f of C) { T.cede.push(f.id); if (R.termCost(S, w, pro, T).v > cap) T.cede.pop(); } if (!T.cede.length) { delete T.cede; if (sc > 12) T.gold = Math.min(400, Math.round(sc * 5)); } else if (T.cede.length === R.lands(S, foe).length - 0 && !all) T.cede.pop(); return T;
  };
  R.PK.sue = { view: (S, d) => ({ t: `${S.H[d.foe].nm}이(가) 화의를 빎`, d: `내놓은 조건: ${R.termTxt(S, d.T)}. 더 받아 내려면 물리치고 외교 창에서 조건을 고르십시오.`, why: (w => w ? R.warScore(S, w).why.map(z => [z[0], z[1] * R.sideW(w, S.pl)]) : [])(S.wars.find(z => z.id === d.w)), opts: [{ nm: '받아들인다', eff: '싸움이 끝납니다' }, { nm: '물리친다', eff: '싸움을 이어 갑니다' }], def: 1 }), go: (S, d, i) => { const w = S.wars.find(z => z.id === d.w); if (w && i === 0) R.endWar(S, w, d.T, S.pl); } };
  // 끝까지 몰아붙일 싸움인지: 힘이 크게 앞서고 덜 지쳤고 아직 빼앗을 성이 남았을 때
  const press = (S, w, h, foe) => foe !== S.pl && S.t - w.t0 < 900 && S.H[h].wear < 62 && R.drive(S, h) > 0.5 && R.blocPower(S, h) > R.blocPower(S, foe) * 1.4 && R.lands(S, foe).some(f => !f.occ);
  function talks(S, h) {
    for (const w of S.wars.slice()) { if (w.a !== h && w.b !== h) continue; const foe = w.a === h ? w.b : w.a, sg = w.a === h ? 1 : -1, sc = R.warScore(S, w).v * sg, age = S.t - w.t0, H = S.H[h]; if (age < 50) continue;
      if (sc > 14 && (sc > 55 || age > 260 || H.wear > 40 || (w.goal.f != null && w.a === h && w.A.includes(ctrl(S.F[w.goal.f])) && age > 120))) { if (press(S, w, h, foe)) continue; let T = R.aiTerms(S, w, h, sc); if (foe === S.pl) { if (!(w.po > S.t)) A.peace(S, w.id, h, T); continue; } for (let k = 0; k < 4; k++) { if (R.peaceV(S, w, h, T).v >= 0) { R.endWar(S, w, T, h); break; } if (T.cede && T.cede.length > 1) T.cede.pop(); else break; } continue; }
      if (sc < -18 && (H.wear > 25 || sc < -45)) { if (h !== S.pl && press(S, w, foe, h)) continue; const T = R.aiTerms(S, w, foe, Math.min(-sc, 40 + H.wear * 0.5)); if (foe === S.pl) { if (!(w.ps > S.t) && Object.keys(T).length) { w.ps = S.t + 90; R.ask(S, 'sue', 20, { w: w.id, foe: h, T }); } } else if (Object.keys(T).length && S.H[foe].wear > 15) R.endWar(S, w, T, foe); continue; }
      if (Math.abs(sc) < 15 && age > 300 && H.wear > 45) { if (foe === S.pl) { if (!(w.po > S.t)) A.peace(S, w.id, h, {}); } else if (S.H[foe].wear > 35) R.endWar(S, w, {}, h); } }
  }
  R.aiMonthly = S => { for (const h of R.houses(S)) { if (h.dead) continue; if (h.id === S.pl) { continue; } manage(S, h.id); court(S, h.id); talks(S, h.id); if (h.dead) continue; diplo(S, h.id); pretext(S, h.id); unbind(S, h.id); wish(S, h.id); } for (const p of Object.values(S.P)) if (p.cap && !p.cap.host && p.cap.by !== S.pl && !p.dead && rnd(S) < 0.08) { const by = S.H[p.cap.by]; if (p.h && !S.H[p.h].dead && S.H[p.h].gold > 250) { S.H[p.h].gold -= 120; if (by) by.gold += 120; p.cap = null; if (R.mine(S, p.h)) R.log(S, 'house', `${p.nm}이(가) 몸값 120냥에 풀려남`, { h: [p.h], big: true }); } else if (!by || by.dead) p.cap = null; } };

  /* ---- 군사 ---- */
  const eff = a => a.men * (0.56 + a.mor / 150);
  function mobil(S, h) { // 싸움이 나면 직할 병력을 모으고 봉신을 부른다
    const H = S.H[h], act = R.armies(S, h), cap = clamp(H.food / 3.2, 600, 60000); if (fieldMen(S, h) > cap) return; if (act.length > 7) return;
    for (const p of R.vassals(S, h)) if (!R.callWhy(S, p) && p.loy > 40) A.call(S, p.id);
    const danger = f => W().F[f.id].nb.some(n => R.hostile(S, h, ctrl(S.F[n[0]])));
    for (const f of S.F) { if (ctrl(f) !== h || (f.hold != null && !f.occ) || f.sg) continue; const c = R.garCap(S, f), keep = c * (f.id === H.seat ? 0.3 : danger(f) ? 0.3 : 0.2), n = Math.floor((f.gar - keep) / 50) * 50; if (n < Math.max(400, c * 0.3)) continue; const p = R.freeLdr(S, h); if (!p) break; A.raise(S, h, f.id, n, p.id); if (fieldMen(S, h) > cap) break; }
  }
  const foesAt = (S, h, fid) => S.A.filter(a => R.hostile(S, h, a.h) && !a.in && (a.at === fid || (a.at == null && a.nx === fid)));
  // 길에 나선 군세는 앞이 위태롭지 않으면 정한 곳까지 간다. 방금 떠나온 곳으로는 더 쉽게 돌아서지 않는다
  function go2(S, a, to) {
    if (a.path.length && a.to === to) return null;
    if (a.path.length && a.ord != null && !a.back) { const f = S.F[a.to], fd = ctrl(f), al = S.A.filter(b => b.to === a.to && b.path.length && R.friend(S, a.h, b.h) || (b.at === a.to && R.friend(S, a.h, b.h))).reduce((s, b) => s + eff(b), 0), en = foesAt(S, a.h, a.to).reduce((s, b) => s + eff(b), 0), bad = en > al * 1.15; if (!bad && !(to === S.H[a.h].seat && S.F[to].sg) && S.t - a.ord < (to === a.org ? 14 : 7) && (R.friend(S, a.h, fd) || R.hostile(S, a.h, fd))) return null; }
    const org = a.at != null ? a.at : a.org, e = A.move(S, a.id, to); if (!e) { a.ord = S.t; a.org = org; } return e;
  }
  function command(S, h) {
    const H = S.H[h], wars = R.warsOf(S, h), my = R.armies(S, h).filter(a => !a.bat && !(a.rout > S.t)); if (!my.length) return; const home = a => { const hm = S.F[a.home], to = ctrl(hm) === h && !hm.sg ? a.home : S.F[H.seat].occ ? null : H.seat; if (to == null) { A.stop(S, a.id); return; } if (a.at === to) { if (ctrl(S.F[to]) === h && !hm.sg) A.disband(S, a.id); return; } if (a.to !== to || !a.path.length) if (A.move(S, a.id, to, { back: true })) if (a.at != null && R.friend(S, h, ctrl(S.F[a.at]))) A.disband(S, a.id); };
    if (!wars.length) { my.forEach(home); return; }
    // 지친 군세는 기운을 차릴 때까지 성에 머문다
    const fit = my.filter(a => { if (a.tired) { if ((a.sup >= 14 && a.mor >= 42) || S.t > a.tired) a.tired = 0; else if (a.at != null && !a.path.length && R.friend(S, h, ctrl(S.F[a.at])) && !foesAt(S, h, a.at).length) return false; } if (a.mor < 30 || a.men < a.m0 * 0.3 || (a.sup < 7 && !a.sl)) { const hm = nearF(S, a); if (hm != null && a.at !== hm) { if (!a.tired) a.tired = S.t + 16; if (!(a.path.length && R.friend(S, h, ctrl(S.F[a.to])))) A.move(S, a.id, hm); return false; } return a.mor >= 30 && a.men > 400; } return true; }); if (!fit.length) return;
    const tot = fit.reduce((s, a) => s + eff(a), 0), nap = R.DIFF[S.diff].ai, was = H.obj && S.t - H.obj.t < 12 ? H.obj : null, stay = f => was && was.f === f.id; // 한번 정한 목표는 뚜렷이 나은 것이 없으면 바꾸지 않는다
    // 1) 우리 성을 에워싼 적: 이길 만하면 가서 푼다
    let obj = null, ov = 0; for (const f of S.F) { if (!R.friend(S, h, ctrl(f)) && !(f.h === h && f.occ)) continue; const e = foesAt(S, h, f.id); if (!e.length) continue; const en = e.reduce((s, a) => s + eff(a), 0), d = Math.min(...fit.map(a => { const r = R.route(S, a, f.id); return r ? r.days : 99; })); if (d > 20) continue; const q = (tot + (f.sg ? f.gar * 0.3 : 0)) / Math.max(1, en), v = (q > (stay(f) ? 0.8 : 0.95) ? 2 : q > (stay(f) ? 0.62 : 0.75) ? 0.6 : 0) * (stay(f) ? 1.7 : 1) * R.fval(f) * (f.id === H.seat ? 2 : 1) * (ctrl(f) === h ? 1 : 0.6) / (4 + d); if (v > ov) { ov = v; obj = { f: f.id, need: en * 1.0, def: true }; } }
    // 2) 없으면 노리는 성으로. 접은 목표는 한동안 다시 노리지 않고, 물러난 뒤에는 며칠 추스른다
    const rest0 = S.t < (H.wait || 0), no = H.no || (H.no = {});
    if (!obj) { for (const f of S.F) { const c = ctrl(f); if (!R.hostile(S, h, c)) continue; const near = W().F[f.id].nb.some(n => R.friend(S, h, ctrl(S.F[n[0]])) || (S.F[n[0]].sg && R.friend(S, h, S.F[n[0]].sg.h))); if (!near) continue; const e = foesAt(S, h, f.id).reduce((s, a) => s + eff(a), 0), wl = R.wallOf(S, f), need = Math.max(e * 1.15, f.gar * wl * 0.8, 600); const d = Math.min(...fit.map(a => { const r = R.route(S, a, f.id); return r ? r.days : 99; })); if (d > 40 || need > tot * (stay(f) ? 1.3 : 1.1) * nap) continue; if (!stay(f) && ((no[f.id] > S.t && need > tot * 0.35) || (rest0 && need > tot * 0.45))) continue; const goal = wars.some(w => w.goal.f === f.id && w.A.includes(h)), mine = f.h === h, v = R.fval(f) * (stay(f) ? 1.7 : 1) * (goal ? 3.2 : 1) * (mine ? 2.6 : 1) * (S.H[f.h].seat === f.id ? 1.4 : 1) * (f.sg && R.friend(S, h, f.sg.h) ? 1.8 : 1) / (4 + d) / (0.6 + need / Math.max(1, tot)); if (v > ov) { ov = v; obj = { f: f.id, need }; } } }
    if (was && (!obj || obj.f !== was.f) && !(was.def && !obj)) { if (!was.def && R.hostile(S, h, ctrl(S.F[was.f]))) { no[was.f] = S.t + 30; if (!(obj && obj.def)) { H.wait = S.t + 9; if (obj && obj.need > tot * 0.45) obj = null; } } else if (was.def && obj && !obj.def && !foesAt(S, h, was.f).length && S.t - was.t0 < 7) obj = null; H.obj = null; }
    if (obj) H.obj = { def: !!obj.def, t0: stay({ id: obj.f }) ? was.t0 : S.t, f: obj.f, t: S.t, st: stay({ id: obj.f }) ? was.st : null, pk: stay({ id: obj.f }) ? was.pk : [] };
    if (!obj) { // 3) 밀리면 본거지나 가까운 성에 들어가 버틴다
      for (const a of fit) { const e = a.at != null ? foesAt(S, h, a.at).length : 0; if (a.at != null && R.friend(S, h, ctrl(S.F[a.at]))) { const nb = W().F[a.at].nb.some(n => S.A.some(b => R.hostile(S, h, b.h) && b.at === n[0] && eff(b) > eff(a) * 1.2)); if (nb || e) { if (!a.in && !e) A.inside(S, a.id, true); } else a.in = false; continue; } if (a.path.length && R.friend(S, h, ctrl(S.F[a.to]))) continue; const n = nearF(S, a); if (n != null && a.to !== n) A.move(S, a.id, n); } return; }
    // 모을 곳: 목표 바로 앞의 우리 편 성
    const stage = obj.def && fit.some(a => a.at === obj.f) ? null : W().F[obj.f].nb.map(n => S.F[n[0]]).filter(f => R.friend(S, h, ctrl(f)) && !f.sg).map(f => ({ f, d: fit.reduce((s, a) => { const r = R.route(S, a, f.id); return s + (r ? r.days * a.men : 60 * a.men); }, 0) * (H.obj.st === f.id ? 0.6 : 1) })).sort((a, b) => a.d - b.d)[0]; const L = fit.slice().sort((a, b) => { const x = R.route(S, a, obj.f), y = R.route(S, b, obj.f); const k = z => H.obj.pk.includes(z.id) ? 4 : 0; return (x ? x.days : 99) - k(a) - (y ? y.days : 99) + k(b); }); const pick2 = []; let sum = 0; for (const a of L) { if (sum > obj.need * 2.2 && sum > 2500) break; pick2.push(a); sum += eff(a); } H.obj.st = stage ? stage.f.id : null; H.obj.pk = pick2.map(a => a.id);
    const rest = fit.filter(a => !pick2.includes(a)), at = pick2.filter(a => a.at === obj.f), here = stage ? pick2.filter(a => a.at === stage.f.id) : [], hs = here.concat(at).reduce((s, a) => s + eff(a), 0), go = !stage || hs >= obj.need * 0.98 || hs >= sum * 0.93;
    for (const a of pick2) { if (a.at === obj.f) { a.in = false; continue; } if (go && (here.includes(a) || !stage || a.to === obj.f || at.length)) { if (a.to !== obj.f) { a.in = false; go2(S, a, obj.f); } } else if (stage && a.at !== stage.f.id && a.to !== stage.f.id && a.to !== obj.f) { if (go2(S, a, stage.f.id)) go2(S, a, obj.f); } }
    // 남는 군세는 다른 빈 성을 노리거나 본거지를 지킨다
    for (const a of rest) { if (a.path.length) continue; const t = S.F.filter(f => R.hostile(S, h, ctrl(f)) && f.id !== obj.f && f.gar * R.wallOf(S, f) * 0.9 < eff(a) && !foesAt(S, h, f.id).length).map(f => ({ f, r: R.route(S, a, f.id) })).filter(z => z.r && z.r.days < 12).sort((x, y) => x.r.days - y.r.days)[0]; if (t) go2(S, a, t.f.id); else if (a.at !== H.seat && !S.F[H.seat].occ) go2(S, a, H.seat); }
    // 총공격: 셈이 좋거나 시간이 없을 때
    for (const f of S.F) if (f.sg && f.sg.h === h && !(f.sg.as > S.t)) { const q = R.assaultP(S, f), m = R.date(S.t).m, rush = m === 11 || m === 12 || q.v.L.some(a => a.sup < 6); if (q.p > (rush ? 0.62 : 0.8) && q.la < 0.2 && (f.sg.prog < 75)) A.assault(S, f.id, h); }
  }
  const nearF = (S, a) => { let b = null, bd = 1e9; for (const f of S.F) { if (!R.friend(S, a.h, ctrl(f)) || f.sg) continue; const r = R.route(S, a, f.id); if (r && r.days < bd) { bd = r.days; b = f.id; } } return b; };
  R.aiDaily = S => { const d = Math.floor(S.t); let i = 0; for (const h of R.houses(S)) { i++; if (h.id === S.pl) continue; if ((d + i) % 2) continue; const w = R.warsOf(S, h.id); if (w.length && (d + i) % 10 === 0) mobil(S, h.id); if (w.length || S.A.some(a => a.h === h.id)) command(S, h.id); } };
})(RM);
