/* ===== cause.js ===== */
/* 명분: 싸움을 여는 까닭에 값을 매기고, 싸우는 동안 오르내리게 하고, 군사·봉신·동맹·화의에 이어지게 한다.
   조정은 그 값을 보태거나 깎는다 (땅 송사, 교지, 밀지, 금령). 값과 이름은 모두 임시 설정 */
(R => {
  'use strict';
  const { clamp, rnd, mood, ctrl, nmF } = R, A = R.act, W = () => R.W;
  const sum = L => Math.round(L.reduce((s, z) => s + z[1], 0)), lister = () => { const L = []; return [L, (t, v) => { v = Math.round(v); if (v) L.push([t, v]); }]; };
  const V = L => ({ v: clamp(sum(L), 0, 100), why: L });

  /* ---- 땅에 대한 권리 ---- */
  R.CK = { old: { nm: '조상 때부터 내려온 권리', v: 56 }, lost: { nm: '빼앗긴 땅', v: 64 }, gone: { nm: '떠난 봉신의 땅', v: 52 }, kin: { nm: '외가의 핏줄', v: 46 }, court: { nm: '조정의 재결', v: 84 }, forge: { nm: '지어낸 권리', v: 30 }, bad: { nm: '조정이 물리친 권리', v: 20 } };
  // 같은 땅에 더 센 까닭이 생기면 바꾼다
  R.claimAdd = (S, h, f, k) => { const H = S.H[h]; H.ck = H.ck || {}; if (!H.claims.includes(f)) { H.claims.push(f); delete H.ck[f]; } const o = H.ck[f]; if (!o ? k !== 'old' : R.CK[k].v >= R.CK[o.k].v || k === 'bad') H.ck[f] = { k, t: S.t }; };
  R.claimV = (S, h, f) => { const H = S.H[h]; if (!H.claims.includes(f)) return null; const c = (H.ck && H.ck[f]) || { k: 'old', t: 0 }, D = R.CK[c.k], y = Math.floor((S.t - c.t) / 360), fade = c.k === 'lost' || c.k === 'gone' ? Math.min(20, y * 3) : 0; return { k: c.k, nm: D.nm, v: D.v - fade, y }; };

  /* ---- 따져 물을 잘못: 약속을 깨고, 봉신을 꾀고, 모략을 부린 일은 세 해 동안 남는다 ---- */
  R.GV = { broke: { nm: '맺은 약속을 깬 죄', v: 54 }, lure: { nm: '봉신을 꾀어 간 죄', v: 56 }, cab: { nm: '역모를 부추긴 죄', v: 60 }, slay: { nm: '우리 사람을 벤 죄', v: 58 }, plot: { nm: '모략을 부린 죄', v: 42 }, left: { nm: '원군을 저버린 죄', v: 34 } };
  const MARK = [[/을\(를\) 깸$/, 'broke'], [/^봉신을 빼앗음$/, 'lure'], [/^역모를 부추김$/, 'cab'], [/^우리 사람을 벰$/, 'slay'], [/^모략이 드러남$/, 'plot'], [/^부름에 응하지 않음$/, 'left'], [/^부름을 저버림$/, 'left', 1]];
  const add0 = R.relAdd; R.relAdd = (S, a, b, k, v, d) => { add0(S, a, b, k, v, d); if (a === b) return; for (const [re, g, rev] of MARK) if (re.test(k) && !(g === 'broke' && /통상/.test(k))) { const [by, on] = rev ? [b, a] : [a, b]; if (S.H[by].crown || S.H[on].crown) continue; S.gv = (S.gv || []).filter(z => S.t - z.t < 1080 && !(z.by === by && z.on === on && z.k === g)); S.gv.push({ by, on, k: g, t: S.t }); if (g === 'slay') for (const w of S.wars) { const s = R.sideW(w, by); if (s && R.sideW(w, on) === -s) R.mbAdd(S, w, s > 0 ? 'A' : 'D', '사로잡은 이를 벰', -9); } } };
  // on 이 by 에게 따질 가장 무거운 잘못
  R.wrongV = (S, on, by) => { let b = null; for (const g of S.gv || []) if (g.on === on && g.by === by && S.t - g.t < 1080) { const v = Math.round(R.GV[g.k].v * (1 - (S.t - g.t) / 2160)); if (!b || v > b.v) b = { k: g.k, nm: R.GV[g.k].nm, v, t: g.t }; } return b; };
  R.wrongs = (S, on) => { const L = []; for (const h of new Set((S.gv || []).filter(g => g.on === on).map(g => g.by))) { const w = R.wrongV(S, on, h); if (w && !S.H[h].dead) L.push({ h, ...w }); } return L.sort((a, b) => b.v - a.v); };

  /* ---- 새 명분 ---- */
  Object.assign(R.CB, {
    royal: { nm: '근왕', d: '조정을 친 역적을 몰아낸다' }, mid: { nm: '밀지', d: '임금이 몰래 내린 글을 받들어 친다' }, wrong: { nm: '잘못을 따짐', d: '우리에게 저지른 일을 벌하고 땅을 덜어 낸다' },
    help: { nm: '약한 이를 구함', d: '까닭 없이 이웃을 친 가문을 벌한다' }, tyr: { nm: '백성을 건짐', d: '민심을 잃은 땅을 빼앗아 다스린다' },
    unify: { nm: '대업', d: '조정이 무너진 나라를 다시 하나로 세운다' },
  });
  // 난세: 조정이 끊어지거나 왕권이 스무 자락 아래로 떨어진 때
  R.chaos = S => S.H.crown.dead || S.C.auth < 20;
  const near = (S, a) => { const own = h => h === a || S.H[h].over === a; return f => W().F[f.id].nb.some(n => own(S.F[n[0]].h)); };
  R.midOf = (S, a, b) => (S.C.mid || []).find(m => m.h === a && m.tg === b && m.t1 > S.t);
  const oldCbs = R.cbs; R.cbs = (S, a, b) => {
    const L = oldCbs(S, a, b); if (S.H[b].crown) return L; const nr = near(S, a), T = () => R.bestT(S, a, b), t0 = T(), X = [], ok = t0 != null && nr(S.F[t0]);
    if (ok) { if (R.midOf(S, a, b)) X.push({ k: 'mid', f: t0 }); if (a !== 'crown' && S.wars.some(w => w.a === b && w.D.includes('crown')) || S.F.some(f => f.h === 'crown' && f.occ === b)) X.push({ k: 'royal', f: t0 }); const w = R.wrongV(S, a, b); if (w && w.v >= 22) X.push({ k: 'wrong', f: t0 }); const q = S.wars.find(w => w.a === b && w.b !== a && !S.H[w.b].crown && R.warCause(S, w, 'A').v < 36 && R.blocPower(S, b) > R.blocPower(S, w.b) * 1.15 && R.relOf(S, a, w.b).v > -10); if (q) X.push({ k: 'help', f: t0, o: q.b }); }
    if (ok && R.chaos(S) && !S.H[a].over && R.share(S, a) >= 0.18) X.push({ k: 'unify', f: t0 });
    for (const f of S.F) if (f.h === b && !f.occ && f.min < 32 && nr(f)) X.push({ k: 'tyr', f: f.id }); return X.concat(L);
  };

  /* ---- 명분의 값 ---- */
  // 조정의 말이 지니는 무게: 왕권이 무너지면 조정의 글도 종이가 된다
  R.auK = S => S.H.crown.dead ? 0.2 : clamp(0.3 + S.C.auth / 90, 0.3, 1.2);
  R.cbV = (S, a, b, g) => {
    const [L, add] = lister(), x = S.H[a], y = S.H[b], au = R.auK(S), k = g.k, big = R.blocPower(S, a) / Math.max(1, R.blocPower(S, b));
    if (k === 'claim') { const c = R.claimV(S, a, g.f); if (c) add(`${nmF(g.f)}: ${c.nm}`, c.k === 'court' ? 40 + 44 * Math.min(1, au) : c.v); }
    else if (k === 'edict') add('조정의 토벌령', 40 + 46 * Math.min(1, au)); else if (k === 'royal') add('임금을 구함', 82); else if (k === 'mid') add('임금의 밀지', 28 + 44 * Math.min(1, au));
    else if (k === 'gov') add('관찰사가 도를 바로잡음', 24 + 30 * au); else if (k === 'wrong') { const w = R.wrongV(S, a, b); if (w) add(w.nm, w.v + 4); } else if (k === 'help') add(`${g.o && S.H[g.o] ? S.H[g.o].nm : '약한 이웃'}을(를) 구함`, 58);
    else if (k === 'tyr') add(`${nmF(g.f)}의 민심 ${Math.round(S.F[g.f].min)}`, 26 + (32 - S.F[g.f].min) * 1.4); else if (k === 'league') { add('여러 가문의 맹약', 42); add('나라에서 차지한 몫', clamp((R.share(S, b) - 0.2) * 90, 0, 26)); } else if (k === 'prev') { add('더 크기 전에 막음', 24); add(`두 해 사이 ${R.rise(S, b)}곳을 삼킴`, Math.min(22, R.rise(S, b) * 2.5)); }
    else if (k === 'unify') { add('무너진 나라를 다시 세움', 34); add('나라에서 차지한 몫', clamp((R.share(S, a) - 0.18) * 90, 0, 24)); } else if (k === 'cor') add('떨어진 땅을 이음', 32); else if (k === 'key') add('막기 좋은 목을 탐냄', 19); else if (k === 'sub') add('힘으로 무릎 꿇림', 16); else if (k === 'indep') { add('굴레를 벗음', 46); add('윗가문의 나쁜 이름', clamp((50 - y.pre) / 2, 0, 16)); } else if (k === 'civil') add('가주 자리의 핏줄', 44); else if (k === 'lure') add('배신을 벌함', 54); else add('내세울 까닭이 없음', 3);
    if (!['royal', 'indep', 'civil', 'unify'].includes(k)) add('상대의 이름', clamp((48 - y.pre) / 4, -8, 9)); add('우리의 이름', (x.pre - 50) / 7);
    if (big > 3 && !['edict', 'royal', 'mid', 'claim', 'help', 'wrong'].includes(k)) add('훨씬 약한 이웃을 침', -Math.min(12, (big - 3) * 2.5)); const br = R.wrongV(S, b, a); if (br && br.k === 'broke') add('우리가 먼저 약속을 깸', -Math.round(br.v * 0.35)); if (x.inj > 0.5) add('명분 없이 친 일이 거듭됨', -Math.min(10, x.inj * 4)); if (R.offH(S, 'rite') === a) add('예조판서가 글을 다듬음', 6 * au); if (R.offH(S, 'rite') === b) add('상대가 예조판서를 쥠', -4 * au); if (y.crown) add('임금에게 칼을 겨눔', -40); if (R.chaos(S) && k !== 'unify') { const v = sum(L); if (v < 45) add('조정이 없는 난세', (45 - v) * 0.45); } return V(L);
  };
  // 싸움을 열 때 오르내리는 명망
  R.cbPre = v => Math.round(clamp((v - 47) / 3.1, -15, 7)); R.cbW = v => v >= 70 ? '뚜렷함' : v >= 50 ? '떳떳함' : v >= 34 ? '모자람' : v >= 18 ? '옹색함' : '없다시피 함';

  /* ---- 싸우는 동안의 명분: 양쪽이 따로 지닌다 ---- */
  const mbOf = (S, w) => { if (w.mb) return w.mb; const q = R.cbV(S, w.a, w.b, w.goal); w.mb = { a: q.why, d: [['제 땅을 지킴', 58], ...(q.v > 50 ? [['상대의 까닭이 그럴듯함', -Math.round((q.v - 50) * 0.7)]] : q.v < 30 ? [['까닭 없이 침을 당함', Math.round((30 - q.v) * 0.5)]] : [])], e: [] }; return w.mb; };
  R.mbOf = mbOf; R.mbAdd = (S, w, s, k, v, cap = 30) => { const m = mbOf(S, w), o = m.e.find(z => z.s === s && z.k === k); if (o) o.v = clamp(o.v + v, -cap, cap); else m.e.push({ s, k, v: clamp(v, -cap, cap) }); };
  R.warCause = (S, w, s) => { const m = mbOf(S, w); return V((s === 'A' ? m.a : m.d).concat(m.e.filter(z => z.s === s && Math.round(z.v)).map(z => [z.k, Math.round(z.v)]))); };
  R.sideOf = (w, h) => w.A.includes(h) ? 'A' : w.D.includes(h) ? 'D' : null; const opp = s => s === 'A' ? 'D' : 'A';
  // 한 가문이 지금 벌이는 싸움들의 명분. 이끄는 싸움을 더 무겁게 친다
  let CC = { S: null }; R.causeOf = (S, h) => { if (!S.wars.length) return null; if (CC.S !== S || CC.t !== S.t || CC.n !== S.wars.length) CC = { S, t: S.t, n: S.wars.length, m: {} }; if (CC.m[h] !== undefined) return CC.m[h]; let t = 0, v = 0; for (const w of S.wars) { const s = R.sideOf(w, h); if (!s) continue; const k = w.a === h || w.b === h ? 1 : 0.4; t += k; v += k * R.warCause(S, w, s).v; } return CC.m[h] = t ? Math.round(v / t) : null; };
  const flat = () => { CC = { S: null }; };

  /* ---- 영향 ---- */
  R.cbMor = (S, h) => { const v = R.causeOf(S, h); return v == null ? 0 : clamp((v - 46) / 6, -7, 7); };
  R.cbCall = (S, p) => { const v = R.causeOf(S, p.h); return v == null || p.loy >= 80 ? 1 : v < 18 ? 0.7 : v < 34 ? 0.85 : v >= 70 ? 1.12 : 1; };
  R.cbLoy = (S, h) => { const v = R.causeOf(S, h); return v == null ? 0 : v < 36 ? -clamp((36 - v) / 3.5, 1, 9) : v > 66 ? clamp((v - 60) / 8, 1, 4) : 0; };
  // 넘겨받는 땅의 무게: 명분이 서면 상대가 더 쉽게 내놓는다
  R.cbCede = (S, w, pro, cl) => { const v = R.warCause(S, w, R.sideOf(w, pro) || 'A').v; return cl ? clamp(0.96 - v * 0.0042, 0.56, 0.95) : clamp(1.33 - v * 0.0042, 0.95, 1.3); };
  R.effTx = (S, v) => { const L = [`명망 ${R.cbPre(v) > 0 ? '+' : ''}${R.cbPre(v)}`, `사기 ${v >= 46 ? '+' : ''}${Math.round(clamp((v - 46) / 6, -7, 7))}`]; L.push(v < 18 ? '봉신의 군역 7할' : v < 34 ? '봉신의 군역 8할 5푼' : v >= 70 ? '봉신이 군사를 더 보냄' : '봉신의 군역 그대로'); if (v < 34) L.push('모든 가문이 미워함'); if (v >= 60) L.push('빼앗은 땅의 민심 벌이 없음'); return L.join(' · '); };
  const add1 = R.startWar; R.startWar = (S, a, b, goal, why) => { const v = R.cbV(S, a, b, goal).v; if (v < 34) S.H[a].inj = (S.H[a].inj || 0) + (v < 18 ? 1 : 0.5); const m = (S.C.mid || []).find(z => z.h === a && z.tg === b); if (goal.k === 'mid' && m) S.C.mid = S.C.mid.filter(z => z !== m); const w = add1(S, a, b, goal, why); flat(); return w; };
  const take0 = R.take; R.take = (S, f, h, how) => {
    const c = ctrl(f), o = f.h; take0(S, f, h, how); for (const w of S.wars) { const s = R.sideOf(w, h); if (!s || R.sideOf(w, o) !== opp(s) || c !== o) continue; const wide = ['unify', 'sub', 'edict', 'royal', 'league', 'indep', 'civil'].includes(w.goal.k), lead = s === 'A' ? w.a : w.b; if (S.H[o].crown) R.mbAdd(S, w, s, '임금의 땅을 짓밟음', -14); else if (s === 'A' && w.goal.f !== f.id && !wide && !S.H[lead].claims.includes(f.id)) R.mbAdd(S, w, s, '명분 밖의 땅을 차지함', -3, 24); else if (s === 'D') R.mbAdd(S, w, s, '남의 땅까지 쳐들어감', -2, 12); if (how === 'storm') R.mbAdd(S, w, s, '성을 짓밟음', -2, 12); if (how === 'yield' && f.min > 0) R.mbAdd(S, w, s, '항복한 이를 살려 줌', 1.5, 9); } flat();
  };
  R.cbMonthly = S => {
    S.gv = (S.gv || []).filter(z => S.t - z.t < 1080); S.C.mid = (S.C.mid || []).filter(m => m.t1 > S.t && !S.H[m.h].dead && !S.H[m.tg].dead); for (const H of R.houses(S)) { if (H.inj) H.inj = H.inj < 0.05 ? 0 : H.inj * 0.975; if (H.ck) for (const f in H.ck) if (!H.claims.includes(+f)) delete H.ck[f]; }
    for (const w of S.wars) { const g = w.goal, age = S.t - w.t0; mbOf(S, w); if (g.f != null && w.A.includes(ctrl(S.F[g.f])) && age > 90 && !['edict', 'royal', 'league', 'unify'].includes(g.k)) R.mbAdd(S, w, 'A', '노린 땅을 얻고도 멈추지 않음', -2.5, 28); if (age > 540) { R.mbAdd(S, w, 'A', '백성이 오래 시달림', -1.5, 18); R.mbAdd(S, w, 'D', '백성이 오래 시달림', -0.7, 9); }
      const v = R.warCause(S, w, 'A').v, x = S.H[w.a]; if (v < 22) { x.pre = Math.max(Math.min(x.pre, 18), x.pre - 0.7); if (!x.crown && S.C.auth > 25) R.relAdd(S, 'crown', w.a, '명분 없는 싸움을 벌임', -2.5, 1); } else if (v > 68) x.pre = Math.min(100, x.pre + 0.35); const d = R.warCause(S, w, 'D').v; if (d > 62 && !S.H[w.b].minor) S.H[w.b].inf += 1; if (v > 62) x.inf += 1; } flat();
  };

  /* ---- 격문: 글로 명분을 돋운다 ---- */
  R.penOf = (S, h) => R.people(S, h).filter(p => !p.cap && !(p.age < 16)).sort((a, b) => b.st.i + b.st.p - a.st.i - a.st.p)[0];
  R.maniV = (S, w, h) => { const p = R.penOf(S, h), v = R.warCause(S, w, R.sideOf(w, h)).v; return { p, v: p ? Math.max(1, Math.round(clamp(((p.st.i + p.st.p) / 2 - 38) / 3.6, 2, 15) * (v < 18 ? 0.45 : v < 34 ? 0.75 : 1))) : 0 }; };
  R.maniWhy = (S, w, h) => { if (!w || (w.a !== h && w.b !== h)) return '싸움을 이끄는 가문만 돌립니다'; if (w.mn && w.mn[h]) return '이미 격문을 돌렸습니다'; if (S.H[h].inf < 20) return '영향력이 모자랍니다 (20)'; if (!R.penOf(S, h)) return '글을 지을 사람이 없습니다'; return ''; };
  A.mani = (S, wid, h) => { const w = S.wars.find(z => z.id === wid), y = R.maniWhy(S, w, h); if (y) return y; const q = R.maniV(S, w, h); S.H[h].inf -= 20; (w.mn = w.mn || {})[h] = S.t; R.mbAdd(S, w, R.sideOf(w, h), `${q.p.nm}의 격문`, q.v); q.p.mer += 6; flat(); R.log(S, 'court', `${S.H[h].nm}, ${S.H[w.a === h ? w.b : w.a].nm}의 죄를 적은 격문을 돌림`, { h: [h, w.a === h ? w.b : w.a], big: R.mine(S, w.a, w.b), chain: [`글쓴이 ${q.p.nm}`, `명분 +${q.v}`] }); return null; };

  /* ======== 조정 ======== */
  const shut = (S, h) => S.H.crown.dead || S.F[S.H.crown.seat].occ ? '한양이 무너져 조정이 일을 보지 못합니다' : h && R.hostile(S, h, 'crown') ? '조정과 싸우는 중입니다' : '', eye = (S, h) => R.relOf(S, 'crown', h).v;
  /* ---- 교지: 싸우는 한쪽이 옳다고 임금이 글을 내린다 ---- */
  R.justV = (S, h, w) => { const [L, add] = lister(), s = R.sideOf(w, h), foe = s === 'A' ? w.b : w.a; add('바탕', -10); add('우리를 보는 임금의 눈', eye(S, h) / 2.5); add('상대를 보는 임금의 눈', -eye(S, foe) / 2.5); add('우리 명분', (R.warCause(S, w, s).v - 45) / 1.8); add('상대 명분', -(R.warCause(S, w, opp(s)).v - 45) / 3); if (R.offH(S, 'chief') === h) add('영의정', 12); if (R.offH(S, 'chief') === foe) add('상대가 영의정', -14); if (R.offH(S, 'rite') === h) add('예조판서', 6); return { v: sum(L), why: L }; };
  R.justWhy = (S, h, w) => { const c = shut(S, h); if (c) return c; if (!w || (w.a !== h && w.b !== h)) return '싸움을 이끄는 가문만 청합니다'; if (w.D.includes('crown') || w.A.includes('crown')) return '조정이 낀 싸움입니다'; if (w.ky) return `이미 ${S.H[w.ky].nm} 쪽에 교지가 내렸습니다`; if (S.H[h].inf < 40) return '영향력이 모자랍니다 (40)'; if (R.justV(S, h, w).v < 0) return '임금이 허락하지 않습니다'; return ''; };
  A.just = (S, wid, h) => { const w = S.wars.find(z => z.id === wid), y = R.justWhy(S, h, w); if (y) return y; const s = R.sideOf(w, h), k = R.auK(S), foe = s === 'A' ? w.b : w.a; S.H[h].inf -= 40; w.ky = h; R.mbAdd(S, w, s, '임금의 교지', Math.round(22 * k)); R.mbAdd(S, w, opp(s), '교지가 상대에게 내림', -Math.round(14 * k)); flat(); for (const p of R.vassals(S, foe)) mood(p, '교지가 적에게 내림', -5 * k, 0.7); R.log(S, 'court', `조정이 ${S.H[h].nm}의 싸움이 옳다는 교지를 내림`, { h: [h, foe], big: true, chain: [`왕권 ${Math.round(S.C.auth)}`, `명분 +${Math.round(22 * k)}`] }); return null; };
  /* ---- 밀지: 칠 까닭을 몰래 받아 둔다. 새어 나가면 상대가 안다 ---- */
  R.midV = (S, h, x) => { const [L, add] = lister(); add('바탕', -12); add('우리를 보는 임금의 눈', eye(S, h) / 2); add('상대를 보는 임금의 눈', -eye(S, x) / 2.5); add('상대가 나라에서 차지한 몫', clamp((R.share(S, x) - 0.12) * 110, 0, 30)); if (R.offH(S, 'chief') === x) add('상대가 영의정', -16); if (R.offH(S, 'war') === h) add('병조판서', 7); if (S.C.auth < 35) add('기댈 데 없는 임금', (35 - S.C.auth) / 2); return { v: sum(L), why: L }; };
  R.midWhy = (S, h, x) => { const c = shut(S, h); if (c) return c; if (!x || x === h || S.H[x].crown || S.H[x].dead) return '상대를 고르십시오'; if (R.midOf(S, h, x)) return '이미 밀지를 품고 있습니다'; if (R.hostile(S, h, x)) return '이미 싸우는 중입니다'; if (S.H[h].inf < 55) return '영향력이 모자랍니다 (55)'; if (R.midV(S, h, x).v < 0) return '임금이 허락하지 않습니다'; return ''; };
  R.leakP = (S, h, x) => clamp(0.3 + (R.postV(S, x, 'ins') - R.postV(S, h, 'ins')) / 200 + (R.offH(S, 'chief') === x ? 0.15 : 0), 0.08, 0.7);
  A.mid = (S, h, x) => { const y = R.midWhy(S, h, x); if (y) return y; S.H[h].inf -= 55; (S.C.mid = S.C.mid || []).push({ h, tg: x, t1: S.t + 540 }); const lk = rnd(S) < R.leakP(S, h, x); if (lk) R.relAdd(S, h, x, '밀지를 받아 냄', -20, 0.6); if (R.mine(S, h) || lk) R.log(S, 'court', lk ? `${S.H[h].nm}이(가) ${S.H[x].nm}을(를) 치라는 밀지를 받은 일이 새어 나감` : `${S.H[x].nm}을(를) 치라는 밀지를 받음`, { h: lk ? [h, x] : [h], big: true }); return null; };
  /* ---- 금령: 명분이 서지 않는 싸움을 멈추라고 한다 ---- */
  R.haltV = (S, h, w) => { const [L, add] = lister(); add('바탕', -8); add('왕권', (S.C.auth - 42) / 1.6); add('친 쪽의 모자란 명분', (38 - R.warCause(S, w, 'A').v) / 1.4); if (h) add('우리를 보는 임금의 눈', eye(S, h) / 3); add('친 쪽을 보는 임금의 눈', -eye(S, w.a) / 3); if (R.offH(S, 'chief') === w.a) add('친 쪽이 영의정', -14); return { v: sum(L), why: L }; };
  R.haltWhy = (S, h, w) => { const c = shut(S, h); if (c) return c; if (!w || w.b !== h) return '쳐들어온 싸움에서만 청합니다'; if (w.hl) return '이미 금령이 내렸던 싸움입니다'; if (w.A.includes('crown')) return '조정이 낀 싸움입니다'; if (S.H[h].inf < 45) return '영향력이 모자랍니다 (45)'; if (R.haltV(S, h, w).v < 0) return '임금이 허락하지 않습니다'; return ''; };
  // 친 쪽이 금령을 따를 뜻
  R.obeyV = (S, w) => { const [L, add] = lister(), h = w.a; add('왕권', (S.C.auth - 35) * 0.6); add('제 명분이 약함', (40 - R.warCause(S, w, 'A').v) / 2); add('싸움의 형세', -R.warScore(S, w).v * 0.5); add('싸움에 지침', S.H[h].wear / 3); add('품은 뜻', -R.drive(S, h) * 22); add('임금과의 사이', eye(S, h) / 5); return { v: sum(L), why: L }; };
  const obey = (S, w) => { S.C.auth = Math.min(100, S.C.auth + 3); S.H[w.a].pre = Math.max(0, S.H[w.a].pre - 2); R.relAdd(S, 'crown', w.a, '금령을 따름', 8, 0.6); R.endWar(S, w, {}, null, '임금의 금령을 따름'); flat(); };
  const defy = (S, w) => { S.C.auth = Math.max(0, S.C.auth - 4); S.H[w.a].pre = Math.max(0, S.H[w.a].pre - 5); R.relAdd(S, 'crown', w.a, '금령을 거역함', -16, 0.4); R.mbAdd(S, w, 'A', '금령을 거역함', -Math.round(18 * R.auK(S))); R.mbAdd(S, w, 'D', '조정이 편을 듦', Math.round(8 * R.auK(S))); flat(); R.log(S, 'big', `${S.H[w.a].nm}, 싸움을 멈추라는 금령을 거역함`, { h: [w.a, w.b], big: true }); };
  R.halt = (S, w, by) => { w.hl = S.t; R.log(S, 'court', `조정이 ${S.H[w.a].nm}에 싸움을 멈추라는 금령을 내림`, { h: [w.a, w.b], big: true, chain: R.haltV(S, by, w).why.filter(z => z[1] > 4).map(z => z[0]) }); if (w.a === S.pl) R.ask(S, 'halt', 15, { w: w.id }); else if (R.obeyV(S, w).v >= 0) obey(S, w); else defy(S, w); };
  R.PK.halt = { view: (S, d) => { const w = S.wars.find(z => z.id === d.w); return { t: '임금의 금령', d: w ? `${S.H[w.b].nm}와(과)의 싸움을 멈추라는 명이 내려왔습니다. 우리 명분은 ${R.warCause(S, w, 'A').v}입니다.` : '이미 끝난 싸움입니다.', why: w ? R.warCause(S, w, 'A').why : [], opts: [{ nm: '명을 받든다', eff: '차지한 성을 돌려주고 싸움을 끝냅니다. 명망 -2, 임금의 눈 +8' }, { nm: '거역한다', eff: `명분 -${Math.round(18 * R.auK(S))}, 명망 -5, 임금의 눈 -16. 사기와 봉신의 마음이 따라 흔들립니다` }], def: 1 }; }, go: (S, d, i) => { const w = S.wars.find(z => z.id === d.w); if (w) (i === 0 ? obey : defy)(S, w); } };
  A.halt = (S, wid, h) => { const w = S.wars.find(z => z.id === wid), y = R.haltWhy(S, h, w); if (y) return y; S.H[h].inf -= 45; R.halt(S, w, h); return null; };

  /* ---- 땅 송사: 접수 → 심리 → 재결 → 승복 또는 불복 ---- */
  R.SST = { in: { nm: '접수', d: '글을 올리고 상대의 답을 기다린다', dur: 12 }, hear: { nm: '심리', d: '두 가문이 문서와 말로 다툰다. 영향력을 얹을 수 있다', dur: 24 }, wait: { nm: '이행', d: '재결대로 땅을 넘길지 정한다', dur: 20 } };
  R.suitV = (S, s) => {
    const [L, add] = lister(), f = S.F[s.f], c = R.claimV(S, s.a, s.f); if (c) add(`${S.H[s.a].nm}: ${c.nm}`, (c.v - 38) * 0.8); const d = R.claimV(S, s.b, s.f); if (f.un) add('힘으로 빼앗은 땅', 14); else add('오래 다스려 온 땅', d ? -20 : -15); if (f.min < 36) add('백성이 지금 주인을 원망함', (36 - f.min) * 0.8); if (f.min > 62) add('백성이 지금 주인을 따름', -(f.min - 62) * 0.5); if (S.H[s.b].seat === s.f) add('본거지를 내놓으라는 말', -26);
    add(`${S.H[s.a].nm}을(를) 보는 임금의 눈`, eye(S, s.a) / 4); add(`${S.H[s.b].nm}을(를) 보는 임금의 눈`, -eye(S, s.b) / 4); for (const [k, v] of [['chief', 10], ['cens', 8], ['rite', 4], ['g:' + W().F[s.f].prov, 7]]) { const h = R.offH(S, k); if (h === s.a) add(R.offNm(k), v); if (h === s.b) add('상대의 ' + R.offNm(k), -v); } add('올린 쪽이 얹은 영향력', s.ea); add('막는 쪽이 얹은 영향력', -s.eb); return { v: sum(L), why: L };
  };
  R.suitWhy = (S, h, fid) => { const c = shut(S, h); if (c) return c; const f = S.F[fid], H = S.H[h]; if (f.h === h) return '이미 우리 땅입니다'; if (!H.claims.includes(fid)) return '내세울 권리가 없는 땅입니다'; if (S.H[f.h].crown) return '조정의 땅은 송사로 다투지 못합니다'; if (R.hostile(S, h, f.h)) return '싸우는 중에는 올리지 못합니다'; if (f.h === H.over || S.H[f.h].over === h) return '종속으로 얽힌 가문입니다'; if ((S.C.suit || []).some(s => s.f === fid)) return '이미 송사에 오른 땅입니다'; if ((S.C.suit || []).filter(s => s.a === h).length >= 2) return '송사는 둘까지입니다'; if (f.td > S.t) return '얼마 전 주인이 정해진 땅입니다'; { const c = H.ck && H.ck[fid]; if (c && c.k === 'court' && S.t - c.t < 3600) return '이미 우리 땅이라는 재결을 받았습니다'; } const k = H.sno && H.sno[fid]; if (k > S.t) return `물리쳐진 송사입니다 (${Math.ceil((k - S.t) / 30)}달 뒤)`; if (H.inf < 22) return '영향력이 모자랍니다 (22)'; if (H.gold < 60) return '돈이 모자랍니다 (60냥)'; return ''; };
  A.suit = (S, h, fid) => { const y = R.suitWhy(S, h, fid); if (y) return y; const f = S.F[fid]; S.H[h].inf -= 22; S.H[h].gold -= 60; (S.C.suit = S.C.suit || []).push({ id: S.nd++, a: h, b: f.h, f: fid, st: 'in', t1: S.t + R.SST.in.dur, ea: 0, eb: 0 }); R.relAdd(S, h, f.h, '땅 송사를 걺', -8, 0.7); R.log(S, 'court', `${S.H[h].nm}, ${S.H[f.h].nm}의 ${nmF(fid)}을(를) 두고 조정에 송사를 올림`, { h: [h, f.h], f: fid, big: R.mine(S, h, f.h) }); return null; };
  A.plead = (S, sid, h, n) => { const s = (S.C.suit || []).find(z => z.id === sid); if (!s || s.st === 'wait') return '심리 중이 아닙니다'; if (h !== s.a && h !== s.b) return '송사의 당사자가 아닙니다'; if (S.H[h].inf < n) return '영향력이 모자랍니다'; S.H[h].inf -= n; if (h === s.a) s.ea += n; else s.eb += n; return null; };
  A.dropSuit = (S, sid, h) => { const s = (S.C.suit || []).find(z => z.id === sid); if (!s || s.a !== h || s.st === 'wait') return '거둘 송사가 없습니다'; S.C.suit = S.C.suit.filter(z => z !== s); return null; };
  // 진 쪽이 재결을 따를 뜻
  R.yieldV = (S, s) => { const [L, add] = lister(), b = s.b, q = R.blocPower(S, s.a) / Math.max(1, R.blocPower(S, b)); add('왕권', (S.C.auth - 32) * 0.6); add('버티면 상대가 뚜렷한 명분을 얻음', clamp(q * 9, 3, 16)); add('명망을 아끼는 마음', (S.H[b].pre - 42) / 3); add('임금과의 사이', eye(S, b) / 4); add('상대의 힘', clamp((q - 1) * 12, -16, 22)); add(`${nmF(s.f)}의 값어치`, -R.fval(S.F[s.f]) * 1.15); if (S.H[b].seat === s.f) add('본거지', -60); add('품은 뜻', -R.drive(S, b) * 14); if (R.lands(S, b).length < 3) add('몇 안 되는 땅', -16); if (R.warsOf(S, b).length) add('다른 싸움에 매임', 10); return { v: sum(L), why: L }; };
  const hand = (S, s) => { const f = S.F[s.f]; if (f.h !== s.b || f.occ || f.sg) return refuse(S, s); R.handLand(S, s.f, s.a, '조정의 재결로 봉토를 잃음'); S.C.auth = Math.min(100, S.C.auth + 2); S.H[s.b].pre = Math.min(100, S.H[s.b].pre + 2); R.relAdd(S, 'crown', s.b, '재결을 따름', 12, 0.6); R.log(S, 'big', `${S.H[s.b].nm}, 조정의 재결을 따라 ${nmF(s.f)}을(를) ${S.H[s.a].nm}에 넘김`, { h: [s.a, s.b], f: s.f, big: R.mine(S, s.a, s.b) || !S.H[s.a].minor, chain: R.yieldV(S, s).why.filter(z => z[1] > 3).map(z => z[0]).slice(0, 3) }); };
  const refuse = (S, s) => { S.C.auth = Math.max(0, S.C.auth - 2); S.H[s.b].pre = Math.max(0, S.H[s.b].pre - 5); R.relAdd(S, 'crown', s.b, '재결에 불복함', -14, 0.5); R.log(S, 'big', `${S.H[s.b].nm}, ${nmF(s.f)}을(를) 넘기라는 재결에 불복함`, { h: [s.a, s.b], f: s.f, big: true, chain: [`${S.H[s.a].nm}이(가) 조정의 재결을 명분으로 얻음`] }); };
  R.PK.ruling = { view: (S, d) => { const s = d.s; return { t: `${nmF(s.f)} 송사에서 짐`, d: `조정이 ${nmF(s.f)}을(를) ${S.H[s.a].nm}에 넘기라고 재결했습니다.`, why: R.suitV(S, s).why, opts: [{ nm: '재결을 따른다', eff: `${nmF(s.f)}을(를) 넘깁니다. 명망 +2, 임금의 눈 +12` }, { nm: '불복한다', eff: `땅을 지킵니다. 명망 -5, 임금의 눈 -14. ${S.H[s.a].nm}이(가) 뚜렷한 명분을 얻습니다` }], def: 1 }; }, go: (S, d, i) => { const s = d.s; if (S.H[s.a].dead || S.F[s.f].h !== s.b) return; (i === 0 ? hand : refuse)(S, s); } };
  function suits(S) {
    const Q = S.C.suit || []; if (!Q.length) return; if (S.H.crown.dead) { S.C.suit = []; return; } if (S.F[S.H.crown.seat].occ) return;
    for (const s of Q.slice()) { const drop = () => { S.C.suit = S.C.suit.filter(z => z !== s); }; if (S.H[s.a].dead || S.H[s.b].dead || S.F[s.f].h !== s.b || R.hostile(S, s.a, s.b) || !S.H[s.a].claims.includes(s.f)) { drop(); continue; } if (S.t < s.t1) continue;
      if (s.st === 'in') { s.st = 'hear'; s.t1 = S.t + R.SST.hear.dur; const c = R.claimV(S, s.a, s.f); if (c.k === 'forge' && rnd(S) < clamp(0.25 + (R.postV(S, s.b, 'ins') - R.postV(S, s.a, 'stg')) / 220 + (R.offH(S, 'cens') === s.b ? 0.2 : 0), 0.08, 0.7)) { const H = S.H[s.a]; H.claims = H.claims.filter(z => z !== s.f); H.pre = Math.max(0, H.pre - 8); R.relAdd(S, 'crown', s.a, '거짓 문서를 올림', -14, 0.5); R.log(S, 'court', `${S.H[s.a].nm}이(가) 올린 ${nmF(s.f)}의 문서가 거짓으로 드러남`, { h: [s.a, s.b], f: s.f, big: true }); drop(); } continue; }
      const v = R.suitV(S, s); drop(); const win = v.v + (rnd(S) - 0.5) * 10 > 0; const top = v.why.filter(z => (z[1] > 0) === win).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).map(z => `${z[0]} ${z[1] > 0 ? '+' : ''}${z[1]}`); R.log(S, 'court', win ? `조정이 ${nmF(s.f)}을(를) ${S.H[s.a].nm}의 땅이라 재결함` : `조정이 ${S.H[s.a].nm}의 ${nmF(s.f)} 송사를 물리침`, { h: [s.a, s.b], f: s.f, big: R.mine(S, s.a, s.b) || win, chain: top });
      if (!win) { const H = S.H[s.a]; R.claimAdd(S, s.a, s.f, 'bad'); (H.sno = H.sno || {})[s.f] = S.t + 1080; H.pre = Math.max(0, H.pre - 3); S.H[s.b].pre = Math.min(100, S.H[s.b].pre + 2); continue; } R.claimAdd(S, s.a, s.f, 'court'); if (s.b === S.pl) R.ask(S, 'ruling', 20, { s: { ...s } }); else if (R.yieldV(S, s).v >= 0) hand(S, s); else refuse(S, s); }
  }
  const cd0 = R.courtDaily; R.courtDaily = S => { cd0(S); suits(S); if (R.date(S.t).d === 1) { R.cbMonthly(S); if (!shut(S)) for (const w of S.wars.slice()) if (!w.hl && !w.A.includes('crown') && !w.D.includes('crown') && S.t - w.t0 > 25 && S.C.auth > 46 && R.haltV(S, null, w).v > 6 && rnd(S) < 0.22) R.halt(S, w, null); } };
  // 탄핵 심문: 명분 없는 싸움을 벌인 가문의 벼슬은 흔들린다
  const tr0 = R.trialV; R.trialV = (S, k) => { const r = tr0(S, k), o = S.C.off[k]; let v = 0; for (const w of S.wars) if (w.a === o.h) { const c = R.warCause(S, w, 'A').v; if (c < 34) v = Math.max(v, Math.round((40 - c) / 2)); } return v ? { v: r.v + v, why: r.why.concat([['명분 없는 싸움을 벌이는 중', v]]) } : r; };
  /* ---- 지도에 칠할 값: 우리가 그 땅을 칠 때의 가장 센 명분 ---- */
  let MC = {}; R.cbMap = (S, h) => { const k = h + '|' + Math.floor(S.t / 5) + '|' + S.wars.length + '|' + S.H[h].claims.length + '|' + (S.C.mid || []).length; if (MC.k === k && MC.S === S) return MC.L; const L = S.F.map(() => null); for (const o of R.houses(S)) if (o.id !== h && !R.friend(S, h, o.id)) for (const g of R.cbs(S, h, o.id)) { const v = R.cbV(S, h, o.id, g).v; if (g.f != null) { if (!L[g.f] || v > L[g.f].v) L[g.f] = { v, g }; } else for (const f of R.lands(S, o.id)) if (!L[f.id] || v > L[f.id].v) L[f.id] = { v, g }; } MC = { k, S, L }; return L; };
})(RM);
