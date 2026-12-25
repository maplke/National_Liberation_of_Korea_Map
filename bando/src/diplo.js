/* ===== diplo.js ===== */
/* 가문 사이: 관계와 까닭, 사신, 조약 */
(R => {
  'use strict';
  const { clamp, rnd } = R, A = R.act;
  R.rk = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  const rel = (S, a, b) => S.rel[R.rk(a, b)] || (S.rel[R.rk(a, b)] = { b: 0, m: [] });
  R.relAdd = (S, a, b, k, v, d) => { if (a === b) return; const r = rel(S, a, b), o = r.m.find(z => z.k === k); if (o) { o.v = clamp(o.v + v, -60, 50); o.d = d; } else r.m.push({ k, v, d }); };
  R.relMonthly = S => { for (const k in S.rel) { const r = S.rel[k]; for (const m of r.m) m.v = Math.abs(m.v) <= m.d ? 0 : m.v - Math.sign(m.v) * m.d; r.m = r.m.filter(m => m.v); } };
  R.treaty = (S, a, b, k) => S.T.find(t => t.k === k && ((t.a === a && t.b === b) || (t.a === b && t.b === a)));
  R.TR = { nap: '불가침', ally: '동맹', trade: '통상', marry: '혼인', host: '볼모' };
  R.border = (S, a, b) => { let n = 0; for (const f of S.F) if (f.h === a) for (const [g] of R.W.F[f.id].nb) if (S.F[g].h === b) n++; return n; };
  // a 가 b 를 보는 눈
  R.relOf = (S, a, b) => {
    const r = rel(S, a, b), L = [], add = (t, v) => { v = Math.round(v); if (v) L.push([t, v]); }, x = S.H[a], y = S.H[b]; add('오랜 사이', r.b); if (R.treaty(S, a, b, 'ally')) add('동맹', 25); if (R.treaty(S, a, b, 'marry')) add('혼인', 18); if (R.treaty(S, a, b, 'trade')) add('통상', 8); if (R.treaty(S, a, b, 'nap')) add('불가침', 6); if (x.over === b) add('종속의 굴레', -8);
    if (R.hostile(S, a, b)) add('싸우는 중', -40); if (R.houses(S).some(h => R.hostile(S, a, h.id) && R.hostile(S, b, h.id))) add('같은 적', 14); if (x.claims.some(f => S.F[f].h === b)) add('되찾을 땅을 쥐고 있음', -10); if (y.claims.some(f => S.F[f].h === a)) add('우리 땅을 넘봄', -8);
    const bd = R.border(S, a, b); if (bd) { const q = R.blocPower(S, b) / Math.max(1, R.blocPower(S, a)); if (q > 1.6) add('이웃의 큰 힘이 두려움', -Math.min(22, (q - 1.6) * 9)); } if (y.pre < 38) add('나쁜 이름', (y.pre - 38) / 1.6); if (y.pre > 65) add('높은 명망', (y.pre - 65) / 3); for (const m of r.m) add(m.k, m.v);
    return { v: clamp(L.reduce((s, z) => s + z[1], 0), -100, 100), why: L };
  };
  /* ---- 제안의 종류와 승낙 셈 ---- */
  R.DK = {
    gift: { nm: '예물', d: '돈 120냥을 보내 사이를 다진다', g: 120 }, nap: { nm: '불가침', d: '두 해 동안 서로 치지 않는다. 군사가 지나갈 수 있다', g: 20 }, trade: { nm: '통상', d: '두 가문 모두 매달 돈을 번다. 싸우면 끊긴다', g: 20 },
    ally: { nm: '동맹', d: '세 해 동안 싸움이 나면 서로 부른다', g: 60 }, marry: { nm: '혼인', d: '두 집안을 잇는다. 사이가 오래 좋아진다', g: 150 }, sub: { nm: '종속 권고', d: '상대가 아래로 들어와 조공 15%를 바치고 싸움에 따른다', g: 40 }, host: { nm: '볼모 요구', d: '상대 한집안 사람을 맡아 둔다. 상대가 배신하기 어렵다', g: 20 }, fealty: { nm: '종속 자청', d: '우리가 아래로 들어간다. 조공을 바치는 대신 지켜 준다', g: 0 },
  };
  R.accept = (S, k, from, to) => {
    const L = [], add = (t, v) => { v = Math.round(v); if (v) L.push([t, v]); }, y = S.H[to], x = S.H[from], r = R.relOf(S, to, from).v, q = R.blocPower(S, from) / Math.max(1, R.blocPower(S, to)), wt = R.warsOf(S, to).length, bd = R.border(S, to, from);
    const dip = () => { add('외교 담당', (R.postV(S, from, 'dip') - 45) / 6); if (R.offH(S, 'rite') === from) add('예조판서', 8); if (from === S.pl && S.diff === 2) add('난이도', -5); if (from === S.pl && S.diff === 0) add('난이도', 5); }, allies = S.T.filter(t => t.k === 'ally' && (t.a === to || t.b === to)).length;
    if (k === 'gift') return { v: 50, why: [['예물을 마다하지 않음', 50]] };
    if (k === 'nap') { add('바탕', -4); add('사이', r * 0.5); add('상대 힘', clamp((q - 1) * 14, -10, 25)); if (wt) add('다른 싸움에 매임', 16); if (R.drive && to !== S.pl && !y.crown && !y.minor) add('상대가 품은 큰 뜻', q < 0.8 ? -Math.max(0, R.drive(S, to) - 0.5) * 30 : 0); if (y.aim === from) add('이쪽을 노리는 중', -35); dip(); }
    if (k === 'trade') { add('바탕', 6); add('사이', r * 0.5); if (y.tr.com > 0) add('장사를 반김', 8); add('이미 맺은 통상', -6 * S.T.filter(t => t.k === 'trade' && (t.a === to || t.b === to)).length); dip(); }
    if (k === 'ally') { add('바탕', -26); add('사이', r * 0.75); const th = R.threatOf(S, to); if (th && th !== from && R.relOf(S, from, th).v < 10) add(`${S.H[th].nm}을(를) 함께 막음`, 18); add('기댈 만한 힘', clamp((q - 0.8) * 9, -14, 14)); if (R.treaty(S, from, to, 'marry')) add('사돈 집안', 12); add('이미 맺은 동맹', -13 * allies); if (y.aim === from) add('이쪽을 노리는 중', -40); dip(); }
    if (k === 'marry') { add('바탕', -14); add('사이', r * 0.6); add('가문의 격', (x.pre - y.pre) / 3); if (y.crown) add('왕실의 혼인', -25); dip(); }
    if (k === 'sub') { add('바탕', y.crown ? -200 : y.minor ? -44 : -78); add('힘의 차이', clamp((q - 1) * 11, -10, 70)); add('사이', r * 0.4); add('맞닿은 땅', bd ? 8 : -30); if (wt && !R.hostile(S, from, to)) add('다른 싸움에 몰림', 14); if (y.over) add(`이미 ${S.H[y.over].nm} 아래에 있음`, -80); add('가주의 야심', -(R.head(S, to).amb - 50) / 3); dip(); }
    if (k === 'host') { add('바탕', -34); add('힘의 차이', clamp((q - 1) * 10, -10, 40)); add('사이', r * 0.3); if (y.over === from) add('종속된 처지', 30); dip(); }
    if (k === 'fealty') { add('바탕', 14); add('사이', r * 0.4); add('지킬 부담', -8 * R.warsOf(S, from).length); }
    return { v: L.reduce((s, z) => s + z[1], 0), why: L };
  };
  R.dipWhy = (S, k, a, b) => { const x = S.H[a], y = S.H[b]; if (R.hostile(S, a, b)) return '싸우는 중입니다. 화의를 먼저 하십시오'; if (S.env.some(e => e.k === 'dip' && e.a === a && e.b === b)) return '이미 사신이 가 있습니다'; if (x.gold < R.DK[k].g) return `돈이 모자랍니다 (${R.DK[k].g}냥)`; if (R.treaty(S, a, b, k)) return '이미 맺은 조약입니다'; if (y.crown && ['ally', 'sub', 'host', 'nap'].includes(k)) return '조정과는 맺을 수 없습니다. 조정 창에서 청원하십시오'; if (k === 'sub' && (y.over === a || x.over)) return x.over ? '종속된 가문은 권할 수 없습니다' : '이미 우리 아래에 있습니다'; if (k === 'fealty' && (x.over || y.over)) return '이미 종속 관계가 있습니다'; const no = x.dno && x.dno[b + k]; if (no > S.t) return `얼마 전 거절당했습니다 (${Math.ceil(no - S.t)}일 뒤)`; return ''; };
  R.tripDays = (S, a, b) => 2 + Math.round(R.dist(S.H[a].seat, S.H[b].seat) * 0.45);
  A.dip = (S, a, b, k) => { const w = R.dipWhy(S, k, a, b); if (w) return w; S.H[a].gold -= R.DK[k].g; S.env.push({ k: 'dip', p: k, a, b, t0: S.t, t1: S.t + R.tripDays(S, a, b) }); return null; };
  function make(S, k, a, b) {
    const T = (d, o = {}) => S.T.push({ k, a, b, t0: S.t, t1: S.t + d, ...o }), x = S.H[a], y = S.H[b];
    if (k === 'gift') { R.relAdd(S, a, b, '예물', 14, 0.7); return; } if (k === 'nap') { T(720); if (x.aim === b) x.aim = null; if (y.aim === a) y.aim = null; } if (k === 'trade') T(3600); if (k === 'ally') { T(1080); S.T = S.T.filter(t => !(t.k === 'nap' && R.rk(t.a, t.b) === R.rk(a, b))); } if (k === 'marry') { T(5400); R.relAdd(S, a, b, '잔치', 10, 0.5); R.wedTreaty(S, a, b); }
    if (k === 'sub') y.over = a; if (k === 'fealty') { x.over = b; R.relAdd(S, a, b, '스스로 들어옴', 15, 0.3); } if (k === 'host') { const p = R.people(S, b).find(q => q.kin && q.id !== y.head && !q.cap && !q.army && !q.off); if (p) { if (p.gov != null) { S.F[p.gov].gov = null; p.gov = null; } delete p.post; p.cap = { by: a, t: S.t, host: true }; T(2160, { pid: p.id }); } R.relAdd(S, a, b, '볼모를 잡힘', -10, 0.5); }
    R.touch();
  }
  const say = (S, a, b, t, big) => R.log(S, 'dip', t, { h: [a, b], big: big || R.mine(S, a, b) });
  function arrive(S, e) {
    const x = S.H[e.a], y = S.H[e.b]; if (x.dead || y.dead || R.hostile(S, e.a, e.b)) return; const D = R.DK[e.p];
    if (e.b === S.pl && e.p !== 'gift') { R.ask(S, 'envoy', 20, { a: e.a, p: e.p }); return; }
    const r = R.accept(S, e.p, e.a, e.b); if (r.v >= 0) { make(S, e.p, e.a, e.b); if (e.p === 'gift') { if (R.mine(S, e.a, e.b)) say(S, e.a, e.b, `${x.nm}의 예물이 ${y.nm}에 닿음 (사이 +14)`); } else say(S, e.a, e.b, `${x.nm}와(과) ${y.nm}: ${e.p === 'sub' ? `${y.nm}이(가) ${x.nm} 아래로 들어감` : e.p === 'fealty' ? `${x.nm}이(가) ${y.nm} 아래로 들어감` : D.nm + ' 맺음'}`, e.p === 'sub'); }
    else { x.dno = x.dno || {}; x.dno[e.b + e.p] = S.t + 150; if (R.mine(S, e.a)) R.log(S, 'dip', `${y.nm}이(가) ${D.nm} 제안을 물리침`, { h: [e.a, e.b], big: true, chain: r.why.filter(z => z[1] < 0).sort((p, q) => p[1] - q[1]).slice(0, 3).map(z => `${z[0]} ${z[1]}`) }); }
  }
  R.PK.envoy = { view: (S, d) => ({ t: `${S.H[d.a].nm}의 사신`, d: `${R.DK[d.p].nm}을(를) 청합니다. ${d.p === 'sub' ? '받아들이면 우리가 그 아래로 들어가 조공을 바칩니다.' : d.p === 'fealty' ? '받아들이면 그 가문이 우리 아래로 들어옵니다.' : R.DK[d.p].d + '.'}`, why: R.relOf(S, S.pl, d.a).why.slice(0, 5), opts: [{ nm: '받아들인다', eff: R.DK[d.p].d }, { nm: '물리친다', eff: '사이 -5' }], def: 1 }), go: (S, d, i) => { if (S.H[d.a].dead || R.hostile(S, d.a, S.pl)) return; if (i === 0) { make(S, d.p, d.a, S.pl); say(S, d.a, S.pl, `${S.H[d.a].nm}와(과) ${R.DK[d.p].nm} 맺음`); } else { R.relAdd(S, d.a, S.pl, '사신을 물리침', -5, 1); const x = S.H[d.a]; x.dno = x.dno || {}; x.dno[S.pl + d.p] = S.t + 360; } } };
  A.breakT = (S, a, b, k) => { const t = R.treaty(S, a, b, k); if (!t) return '그런 조약이 없습니다'; S.T = S.T.filter(z => z !== t); if (t.pid) S.P[t.pid].cap = null; R.relAdd(S, a, b, `${R.TR[k]}을(를) 깸`, k === 'trade' ? -12 : -28, 0.5); if (k !== 'trade') { S.H[a].pre = Math.max(0, S.H[a].pre - 7); for (const h of R.houses(S)) if (h.id !== a && h.id !== b) R.relAdd(S, a, h.id, '약속을 깬 가문', -6, 0.4); } say(S, a, b, `${S.H[a].nm}이(가) ${S.H[b].nm}와(과)의 ${R.TR[k]}을(를) 깸`, true); return null; };
  A.freeSub = (S, a, b) => { if (S.H[b].over !== a) return '우리 아래의 가문이 아닙니다'; S.H[b].over = null; R.relAdd(S, a, b, '풀어 준 은혜', 20, 0.4); R.touch(); return null; };
  A.indep = (S, a) => { const o = S.H[a].over; if (!o) return '종속되어 있지 않습니다'; S.H[a].over = null; R.startWar(S, a, o, { k: 'indep' }, '독립'); return null; };
  R.threatOf = (S, h) => { let b = null, bv = 1.35; const me = Math.max(1, R.blocPower(S, h)); for (const o of R.houses(S)) { if (o.id === h || o.crown || o.over === h || S.H[h].over === o.id || !R.border(S, h, o.id)) continue; const v = R.blocPower(S, o.id) / me * (1 - R.relOf(S, h, o.id).v / 160); if (v > bv) { bv = v; b = o.id; } } return b; };
  R.dipDaily = S => {
    const L = S.env.filter(e => e.k === 'dip' && e.t1 <= S.t); if (L.length) { S.env = S.env.filter(e => !L.includes(e)); L.forEach(e => arrive(S, e)); }
    for (const t of S.T.slice()) if (t.t1 <= S.t || S.H[t.a].dead || S.H[t.b].dead) { S.T = S.T.filter(z => z !== t); if (t.pid && S.P[t.pid]) S.P[t.pid].cap = null; if (R.mine(S, t.a, t.b) && !S.H[t.a].dead && !S.H[t.b].dead) R.log(S, 'dip', `${S.H[t.a === S.pl ? t.b : t.a].nm}와(과) 맺은 ${R.TR[t.k]}의 기한이 다함`, { h: [t.a, t.b], big: true }); }
  };
})(RM);
