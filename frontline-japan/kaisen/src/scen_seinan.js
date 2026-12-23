/* ===== scen_seinan.js ===== */
'use strict';
/* ============================================================
   1877 세이난 전쟁: 구마모토성 포위에서 시로야마까지 (규슈 지도)
   ============================================================ */
(() => {
  const D = 24;
  const byTag = (G, t) => G.armies.find(a => !a.dead && (a.tag === t || (a.gens && a.gens.some(g => g.tag === t))));
  const own = (G, k) => G.PL[k] && G.PL[k].side;
  const spawn = (G, d) => SIM.addArmy(G, d);
  const gen = (G, side, nm, ldr, men, mix, q, keys) => { const k = keys.find(k => own(G, k) === side); return k ? SIM.addArmy(G, { side, nm, ldr, men, mix, q, at: k, sk: 3 }) : null; };

  SCEN.push({
    id: 'se77', map: 'kyushu', era: 'mei', name: '1877 세이난 전쟁', op: '구마모토성 포위에서 시로야마까지',
    year: 1877, start: [1877, 2, 15, 6], days: 230, minDay: 25, cmb: 1, sgK: 0.7, grit: { 2: 0.55 },
    sides: { 1: { nm: '정부군', kj: '官軍', c: '#2c4d78', ink: '#eef2f8' }, 2: { nm: '사쓰마군', kj: '薩軍', c: '#8b2e2a', ink: '#fbf1e6' } },
    dateNote: '양력. 메이지 10년',
    nengo: [[1877, 1, 1, '메이지 10년']],
    desc: '메이지 10년 (1877) 2월 15일, 눈 내리는 가고시마에서 사이고 다카모리를 받든 사쓰마 사족 1만 3천이 북으로 출발합니다. "정부에 묻고자 하는 바가 있다." 첫 목표는 다니 다테키의 구마모토 진대가 지키는 구마모토성. 정부는 하카타와 고쿠라로 여단을 실어 나르고, 바다로 사쓰마군의 등 뒤를 노립니다.',
    goal: {
      1: '구마모토성은 50일 넘게 버틸 병량이 있습니다. 북쪽에서 다바루자카와 기치지 고개를 뚫고, 배로 히나구·야쓰시로에 상륙한 충배군과 함께 성을 구하십시오. 그 뒤 히토요시, 미야코노조, 미야자키, 노베오카를 거쳐 가고시마까지 사쓰마군을 몰아 사이고의 군을 꺾으면 이깁니다.',
      2: '정부군 증원이 다 오기 전에 구마모토성을 떨어뜨리십시오. 성이 버티면 다바루자카 같은 고개에서 북쪽 증원을 막고, 사기가 높은 백병으로 적을 무너뜨려야 합니다. 정부의 전의가 꺾이거나 구마모토·후쿠오카를 쥐면 이깁니다.' },
    intro: '메이지 10년 2월 15일, 50년 만의 큰 눈 속에서 사쓰마군 선봉이 가고시마를 떠납니다.',
    water: { c: 1 }, // 바다는 정부 함대의 것
    sea: [[129.87, 32.75, 130.60, 32.40, 1, 6], [129.87, 32.75, 130.55, 31.59, 1, 8], [130.40, 33.60, 129.87, 32.75, 1, 4], [131.0, 33.85, 131.70, 32.58, 1, 6], [129.87, 32.75, 130.62, 32.51, 1, 6]],
    places: [
      ['고쿠라', 'castle', 1, 3, 3, 60], ['후쿠오카', 'castle', 1, 3, 5, 60], ['구루메', 'castle', 1, 2, 2, 40], ['사가', 'castle', 1, 3, 2, 40], ['나가사키', 'port', 1, 0, 4],
      ['야나가와', 'castle', 1, 2, 1, 30], ['오무타', 'town', 1, 0, 1], ['다카세', 'town', 1, 0, 2], ['야마가', 'town', 1, 0, 1], ['우에키', 'town', 1, 0, 1],
      ['다바루자카', 'pass', 0, 0, 2], ['기치지 고개', 'pass', 0, 0, 1],
      ['구마모토', 'castle', 1, 5, 12, 60, { cap: 4400, big: true, kj: '熊本城' }],
      ['가와시리', 'town', 1, 0, 1], ['미후네', 'town', 1, 0, 1], ['우토', 'town', 1, 0, 1], ['마쓰바세', 'town', 1, 0, 1], ['야쓰시로', 'town', 1, 0, 2], ['히나구', 'port', 1, 0, 1],
      ['오이타', 'town', 1, 0, 2], ['다케다', 'town', 1, 0, 1], ['나카쓰', 'town', 1, 0, 1], ['히타', 'town', 1, 0, 1],
      ['미나마타', 'town', 2, 0, 1], ['히토요시', 'castle', 2, 2, 4, 40], ['오쿠치', 'town', 2, 0, 1], ['이즈미', 'town', 2, 0, 1], ['센다이', 'town', 2, 0, 1],
      ['가고시마', 'castle', 2, 1, 8, 40, { kj: '鹿兒島' }], ['시로야마', 'castle', 2, 2, 4, 20, { kj: '城山' }], ['가지키', 'town', 2, 0, 1], ['고쿠부', 'town', 2, 0, 1],
      ['미야코노조', 'town', 2, 0, 3], ['고바야시', 'town', 2, 0, 1], ['미야자키', 'town', 2, 0, 3], ['사도와라', 'town', 2, 0, 1], ['다카나베', 'town', 2, 0, 1], ['노베오카', 'town', 2, 0, 3],
      ['에노다케', 'pass', 2, 0, 1], ['마미하라', 'pass', 2, 0, 1], ['오비', 'town', 2, 0, 1], ['가노야', 'town', 2, 0, 1],
    ],
    subs: { chindai: [['가바야마 스케노리', 3, '樺'], ['고다마 겐타로', 4, '児']], saigo: [['벳푸 신스케', 3, '別'], ['무라타 신파치', 4, '村']] },
    armies: [
      // ---------- 정부군 ----------
      { side: 1, tag: 'chindai', nm: '구마모토 진대', ldr: '다니 다테키', mon: '鎭', sk: 4, men: 3500, mix: 'gov', q: 1.0, at: '구마모토', inPl: true, gar: true, note: '가바야마 스케노리 · 고다마 겐타로 · 경시대 600' },
      { side: 1, tag: 'kokura', nm: '고쿠라 제14연대', ldr: '노기 마레스케', mon: '乃', sk: 3, men: 1800, mix: 'gov', q: 0.95, at: '고쿠라' },
      { side: 1, tag: 'fgar', nm: '후쿠오카 분영', ldr: '후쿠오카 분영대', mon: '福', sk: 2, men: 800, mix: 'gov', q: 0.85, at: '후쿠오카', inPl: true, gar: true },
      // ---------- 사쓰마군 ----------
      { side: 2, tag: 'saigo', nm: '사쓰마군 본영', ldr: '사이고 다카모리', mon: '西', sk: 5, men: 4500, mix: 'sat', q: 1.25, at: '가고시마', hq: true, note: '본영 포대 · 벳푸 신스케' },
      { side: 2, tag: 'kirino', nm: '제4·제5대대', ldr: '기리노 도시아키', mon: '桐', sk: 4, men: 4000, mix: 'sat', q: 1.3, at: [130.52, 31.75] },
      { side: 2, tag: 'shinohara', nm: '제1·제2대대', ldr: '시노하라 구니모토', mon: '篠', sk: 4, men: 4000, mix: 'sat', q: 1.3, at: [130.45, 31.85] },
      { side: 2, tag: 'murata', nm: '제3대대', ldr: '무라타 신파치', mon: '村', sk: 4, men: 2000, mix: 'sat', q: 1.25, at: '가고시마' },
    ],
    events: [
      { id: 'kyodo', at: 7 * D, side: 2, msg: '{D}: 구마모토 협동대 1천 5백이 사쓰마군에 가세합니다.',
        run: G => { spawn(G, { side: 2, tag: 'kyodo', nm: '구마모토 협동대', ldr: '이케베 기치주로', mon: '協', sk: 3, men: 1500, mix: 'kyo', q: 1.0, at: '미후네' }); } },
      { id: 'b12', at: 6 * D, side: 1, msg: '{D}: 노즈 시즈오의 제1여단, 미요시 시게오미의 제2여단이 하카타에 상륙합니다.',
        run: G => { spawn(G, { side: 1, tag: 'b1', nm: '제1여단', ldr: '노즈 시즈오', mon: '一', sk: 4, men: 4000, mix: 'gov', q: 1.0, at: '후쿠오카' }); spawn(G, { side: 1, tag: 'b2', nm: '제2여단', ldr: '미요시 시게오미', mon: '二', sk: 3, men: 4000, mix: 'gov', q: 1.0, at: '후쿠오카' }); } },
      { id: 'b3', at: 15 * D, side: 1, msg: '{D}: 제3여단과 근위 보병이 도착합니다.',
        run: G => { spawn(G, { side: 1, tag: 'b3', nm: '제3여단', ldr: '미우라 고로', mon: '三', sk: 3, men: 3500, mix: 'gov', q: 0.95, at: '후쿠오카' }); } },
      { id: 'police', at: 26 * D, side: 1, msg: '{D}: 경시청 발도대가 다바루자카 전선에 투입됩니다. 사족 출신 순사들이 칼을 뽑고 돌격합니다.',
        run: G => { spawn(G, { side: 1, tag: 'police', nm: '경시 발도대', ldr: '가와지 도시요시', mon: '警', sk: 4, men: 1500, mix: 'police', q: 1.2, at: '후쿠오카' }); } },
      { id: 'shohai', at: 32 * D, side: 1, msg: '{D}: 구로다 기요타카의 충배군이 히나구에 상륙했습니다. 사쓰마군의 등 뒤가 열립니다.',
        run: G => { spawn(G, { side: 1, tag: 'bk1', nm: '별동 제2여단', ldr: '구로다 기요타카', mon: '黑', sk: 4, men: 3500, mix: 'gov', q: 1.0, at: '히나구' }); spawn(G, { side: 1, tag: 'bk2', nm: '별동 제1여단', ldr: '다카시마 도모노스케', mon: '高', sk: 3, men: 3000, mix: 'gov', q: 0.95, at: '히나구' }); } },
      { id: 'shohai2', at: 44 * D, side: 1, msg: '{D}: 별동 제3·제4여단이 야쓰시로에 상륙합니다.',
        run: G => { gen(G, 1, '별동 제3·4여단', '야마다 아키요시', 5000, 'gov', 1.0, ['야쓰시로', '히나구', '나가사키']); } },
      { id: 'kago', at: 71 * D, side: 1, msg: '{D}: 가와무라 스미요시가 이끄는 군함과 병력이 가고시마에 상륙했습니다.',
        run: G => { if (own(G, '가고시마') === 2 && !SIM.defenders(G, G.PL['가고시마']).length) { spawn(G, { side: 1, tag: 'kago', nm: '가고시마 상륙대', ldr: '가와무라 스미요시', mon: '川', sk: 3, men: 3000, mix: 'gov', q: 0.95, at: [130.57, 31.58] }); } } },
      { id: 'relief', when: G => own(G, '구마모토') === 1 && !G.PL['구마모토'].sg && G.flags.kuSieged && !G.flags.relief && (G.t >= 40 * D || !G.armies.some(a => !a.dead && a.side === 2 && SIM.hyp(a.x - G.PL['구마모토'].x, a.y - G.PL['구마모토'].y) < 25)), side: 1, msg: G => `구마모토성의 포위가 풀렸습니다. 진대가 ${Math.max(1, Math.round((G.t - G.flags.kuSieged) / D))}일 동안 성을 지켜 냈습니다.`,
        run: G => { G.flags.relief = true; G.sides[1].adj += 10; G.sides[2].adj -= 12; } },
    ],
    tick: G => {
      const d = G.t / D;
      if (G.PL['구마모토'].sg && !G.flags.kuSieged) G.flags.kuSieged = G.t || 1;
      // 사쓰마 사족과 규슈 각지 호응 병력
      if (G.t % (10 * D) === 0 && d >= 12 && d <= 130) gen(G, 2, '사쓰마 증원 사족', '사쓰마 사학교', 1000, 'sat', 1.0, ['가고시마', '히토요시', '미야코노조', '미야자키', '노베오카']);
      if (G.t % (8 * D) === 0 && d >= 40 && d <= 200) gen(G, 1, '정부 증원 여단', '육군성', 3500, 'gov', 0.95, ['후쿠오카', '구마모토', '야쓰시로', '고쿠라']);
    },
    onCapture: (G, p, old) => {
      if (p.key === '구마모토' && p.side === 2) { G.sides[1].adj -= 25; G.sides[2].adj += 20; }
      if (p.key === '가고시마' && p.side === 1) G.sides[2].adj -= 10;
      if (p.key === '히토요시' && p.side === 1) G.sides[2].adj -= 5;
    },
    onDestroy: (G, a) => { if (a.tag === 'saigo') { G.flags.saigoDead = true; SIM.say(G, '사이고 다카모리가 시로야마에서 쓰러졌습니다. "신스케, 이제 여기서 됐네."', { kind: 'event', big: true }); } },
    win: G => {
      if (G.flags.saigoDead && G.t > 20 * D) return { side: 1, why: '사이고가 쓰러지고 사쓰마군이 무너졌습니다. 정부군의 승리입니다.', kind: 'decisive' };
      if (own(G, '구마모토') === 2 && own(G, '후쿠오카') === 2) return { side: 2, why: '구마모토와 후쿠오카가 사쓰마군의 손에 들어왔습니다. 규슈 사족이 들고일어나 정부가 흔들립니다.', kind: 'decisive' };
      return null;
    },
    timeWin: G => (own(G, '구마모토') === 2 || G.sides[2].will > G.sides[1].will) ? { side: 2, why: '기한이 다 되도록 사쓰마군은 꺾이지 않았습니다.', kind: 'time' } : { side: 1, why: '기한이 다 되었습니다. 정부군이 규슈를 쥐었습니다.', kind: 'time' },
    ai: {
      1: G => {
        const d = G.t / D, goals = [{ key: '구마모토', w: 16, hold: true }, { key: '후쿠오카', w: 8, hold: true }, { key: '고쿠라', w: 4, hold: true }];
        if (own(G, '구마모토') === 1 && G.PL['구마모토'].sg) goals.push({ key: '다바루자카', w: 8 }, { key: '우에키', w: 6 }, { key: '가와시리', w: 6 }, { key: '기치지 고개', w: 4 });
        if (G.flags.relief || own(G, '구마모토') === 2) goals.push({ key: '구마모토', w: 14 }, { key: '미후네', w: 3 }, { key: '히토요시', w: 8 }, { key: '미나마타', w: 2 }, { key: '이즈미', w: 2 }, { key: '가고시마', w: 9 }, { key: '시로야마', w: d > 150 ? 12 : 2 }, { key: '미야코노조', w: 6 }, { key: '미야자키', w: 6 }, { key: '노베오카', w: 6 }, { key: '에노다케', w: 3 }, { key: '다카나베', w: 3 }, { key: '사도와라', w: 2 });
        return { goals, agg: 1, reach: 40, massK: 1.3, siegeDays: 10, strike: 6 };
      },
      2: G => {
        const d = G.t / D, goals = [], post = {};
        if (!G.flags.relief && own(G, '구마모토') === 1) goals.push({ key: '구마모토', w: 18 }, { key: '다바루자카', w: 8, hold: true }, { key: '우에키', w: 4 }, { key: '가와시리', w: 3 });
        else goals.push({ key: '구마모토', w: 10, hold: own(G, '구마모토') === 2 });
        goals.push({ key: '히토요시', w: 8, hold: true }, { key: '가고시마', w: 8, hold: true }, { key: '미야코노조', w: 6, hold: true }, { key: '미야자키', w: 5, hold: true }, { key: '노베오카', w: 4, hold: true }, { key: '시로야마', w: 6, hold: true });
        if (d < 50) goals.push({ key: '후쿠오카', w: 5 }, { key: '다카세', w: 3 }, { key: '야마가', w: 2 });
        return { goals, post, agg: 0.9, reach: 32, massK: 1.0, siegeDays: 20, assaultK: 2.5, fear: 2.2 };
      },
    },
  });
})();
