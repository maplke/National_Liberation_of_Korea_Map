/* ===== scen_bj36.js ===== */
'use strict';
/* ============================================================
   1636~1637 병자호란 (仁祖十四年): 남한산성 마흔이레
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, beat, powNear, invest } = SIM.H;
  const spawn = (G, d) => SIM.addArmy(G, d);
  const ROY = ['heowan', 'jeongse', 'gimjy', 'gwonjg', 'minyh', 'honghg', 'yurim'];
  SCEN.push({
    id: 'bj36', map: 'korea', era: 'sen', name: '1636 병자호란', op: '압록강에서 닷새, 남한산성 마흔이레',
    year: 1637, yearTxt: '1636', start: [1637, 1, 9, 18], days: 62, minDay: 12, cmb: 1, sgK: 0.55, contact: 3, join: 7, spd: 1,
    sides: { 1: { nm: '조선군', kj: '朝鮮軍', c: '#2c4d78', ink: '#eef2f8' }, 2: { nm: '청군', kj: '淸軍', c: '#8a6a1f', ink: '#fbf4e2' } },
    dateNote: '그레고리력 환산. 인조 14년 음력 12월 14일',
    lunar: [[1636, 11, 27, 11], [1636, 12, 27, 12], [1637, 1, 26, 1], [1637, 2, 25, 2], [1637, 3, 26, 3]],
    nengo: [[1636, 1, 1, '인조 14년'], [1637, 1, 26, '인조 15년']],
    desc: '인조 14년 (1636) 음력 12월, 청 태종 홍타이지가 십여만을 이끌고 언 압록강을 건넜습니다. 선봉 기병은 성들을 모두 지나쳐 닷새 만에 한성에 닿았습니다. 강화로 가는 길이 끊긴 임금은 남한산성으로 들어갔습니다. 성안의 군사는 1만 3천여, 군량은 쉰 날 남짓. 팔도의 근왕군이 눈 덮인 고개를 넘어 오고, 북쪽에서는 홍이포를 끄는 청의 본군이 내려옵니다.',
    goal: {
      1: '임금이 계신 남한산성이 떨어지면 집니다. 근왕군을 따로따로 보내면 하나씩 무너집니다. 모아서 한 길로 포위를 뚫거나 광교산 같은 높은 곳에서 청의 기병을 맞으십시오. 유림과 홍명구의 평안도 군, 남쪽의 경상·전라 군이 있습니다. 음력 2월 중순까지 버티면 이깁니다.',
      2: '남한산성을 에워싸고 근왕군이 모이기 전에 하나씩 깨뜨리십시오. 성은 험해서 바로 오르기 어렵습니다. 홍이포가 오면 성벽을 무너뜨릴 수 있고, 강화도를 빼앗으면 성안의 뜻이 꺾입니다. 기한 안에 남한산성을 열면 이깁니다.' },
    intro: '인조 14년 12월 14일 저녁, 청의 선봉이 홍제원에 닿았습니다. 최명길이 술과 고기를 들고 적진으로 가 시간을 버는 사이, 임금의 행렬이 눈길을 헤치고 남한산성으로 들어갔습니다.',
    water: { c: 1 }, supK: { 1: 0.8 },
    places: [
      ['의주', 'castle', 2, 2, 3, 120], ['백마산성', 'castle', 1, 4, 3, 150, { cap: 3500, steep: 1.3 }], ['정주', 'town', 2, 0, 1], ['창성', 'town', 2, 0, 1], ['안주', 'castle', 1, 3, 3, 120, { cap: 5000 }], ['영변', 'castle', 1, 4, 2, 150, { nm: '철옹성', kj: '鐵甕城', cap: 3000, steep: 1.2 }], ['순안', 'town', 2, 0, 1], ['평양', 'castle', 2, 2, 5, 90, { room: 60000 }], ['성천', 'town', 1, 0, 1],
      ['황주', 'castle', 1, 3, 2, 120, { nm: '정방산성', kj: '正方山城', cap: 6000, steep: 1 }], ['봉산', 'town', 0, 0, 1], ['서흥', 'town', 0, 0, 1], ['토산', 'town', 1, 0, 1, 0, { at: [126.62, 38.29], kj: '兎山' }], ['해주', 'castle', 1, 2, 1, 90], ['개성', 'castle', 2, 2, 3, 60], ['임진나루', 'pass', 2, 0, 1],
      ['한양', 'castle', 2, 2, 8, 90, { nm: '한성', kj: '漢城', cap: 14000, room: 90000 }], ['양주', 'town', 0, 0, 1], ['강화', 'castle', 1, 3, 5, 120, { cap: 5000, big: true, kj: '江華城' }], ['남한산성', 'castle', 1, 4, 14, 52, { cap: 16000, steep: 1.6, big: true }], ['쌍령', 'pass', 1, 0, 1, 0, { at: [127.285, 37.385], kj: '雙嶺' }], ['이천', 'town', 1, 0, 1], ['여주', 'town', 1, 0, 1], ['양근', 'town', 1, 0, 1], ['용인', 'town', 1, 0, 1], ['광교산', 'pass', 1, 0, 1, 0, { at: [127.05, 37.32], kj: '光敎山', site: 'hills' }], ['수원', 'castle', 1, 1, 2, 40], ['죽산', 'town', 1, 0, 1],
      ['가평', 'town', 1, 0, 1], ['춘천', 'town', 1, 0, 1], ['원주', 'castle', 1, 1, 2, 60], ['김화', 'town', 1, 0, 2], ['철원', 'town', 1, 0, 1], ['회양', 'town', 1, 0, 1], ['함흥', 'castle', 1, 2, 2, 90], ['안변', 'town', 1, 0, 1],
      ['충주', 'castle', 1, 1, 2, 60], ['청주', 'castle', 1, 1, 2, 60], ['공주', 'castle', 1, 2, 3, 90], ['천안', 'town', 1, 0, 1], ['전주', 'castle', 1, 2, 5, 120], ['대구', 'castle', 1, 2, 4, 120], ['상주', 'town', 1, 0, 1], ['조령', 'pass', 1, 0, 1],
    ],
    subs: { inj: [['이시백', 4, '時'], ['신경진', 3, '景'], ['구굉', 3, '具']], heowan: [['민영', 3, '閔']], taizong: [['다이샨', 5, '代'], ['지르갈랑', 4, '濟']], dodo: [['악탁', 4, '岳']], kong: [['경중명', 3, '耿'], ['상가희', 4, '尙']], gimjy: [['박의', 4, '義']], dorgon: [['호거', 4, '豪']] },
    armies: [
      { side: 1, tag: 'inj', nm: '남한산성 수어군', ldr: '인조', mon: '御', sk: 3, men: 13800, mix: 'jsP', q: 0.95, mor: 76, at: '남한산성', inPl: true, gar: true, hq: true, note: '김류 · 이시백 · 신경진 · 구굉' },
      { side: 1, tag: 'ganghwa', nm: '강화 검찰사 군', ldr: '김경징', mon: '慶', sk: 1, men: 3000, mix: 'jsP', q: 0.6, mor: 60, at: '강화', inPl: true, gar: true },
      { side: 1, tag: 'imgyeong', nm: '백마산성 수비군', ldr: '임경업', mon: '林', sk: 5, men: 3000, mix: 'jsP', q: 1.3, mor: 90, at: '백마산성', inPl: true, gar: true },
      { side: 1, tag: 'yurim', nm: '평안 병마사 군', ldr: '유림', mon: '柳', sk: 5, men: 5000, mix: 'jsP', q: 1.25, mor: 84, at: '안주', inPl: true },
      { side: 1, tag: 'honghg', nm: '평안 감사 군', ldr: '홍명구', mon: '洪', sk: 3, men: 2500, mix: 'jsP', q: 1, mor: 88, at: '성천' },
      { side: 1, tag: 'jajeom', nm: '도원수 군', ldr: '김자점', mon: '點', sk: 1, men: 6000, mix: 'jsP', q: 0.8, mor: 62, at: '황주', inPl: true, sub: [['이완', 4, '浣']] },
      { side: 1, tag: 'gwonjg', nm: '강원 근왕군', ldr: '권정길', mon: '權', sk: 3, men: 3000, mix: 'jsP', q: 0.9, at: '원주' },
      { side: 1, tag: 'jeongse', nm: '충청 근왕군', ldr: '정세규', mon: '世', sk: 2, men: 7000, mix: 'jsP', q: 0.7, mor: 72, at: '공주', lock: { until: 5 * D, why: '충청도 군사를 모으고 있습니다' } },
      { side: 1, tag: 'heowan', nm: '경상 근왕군', ldr: '허완', mon: '許', sk: 2, men: 12000, mix: 'jsP', q: 0.65, mor: 70, at: '대구', lock: { until: 4 * D, why: '경상도 군사를 모으고 있습니다' }, note: '기록은 8천에서 4만까지 엇갈린다' },
      { side: 1, tag: 'gimjy', nm: '전라 근왕군', ldr: '김준룡', mon: '俊', sk: 5, men: 6000, mix: 'jsP', q: 1.15, mor: 86, at: '전주', lock: { until: 4 * D, why: '전라도 군사를 모으고 있습니다' } },
      { side: 1, tag: 'minyh', nm: '함경 근왕군', ldr: '민성휘', mon: '徽', sk: 3, men: 7000, mix: 'jsN', q: 0.95, at: '함흥', lock: { until: 5 * D, why: '함경도 군사를 모으고 있습니다' } },
      { side: 2, tag: 'mafuta', nm: '선봉', ldr: '마푸타', mon: '馬', sk: 4, men: 4000, mix: 'chq', q: 1.35, mor: 92, food: 14, at: '한양' },
      { side: 2, tag: 'dodo', nm: '도도 군', ldr: '도도', mon: '多', sk: 5, men: 12000, mix: 'chq', q: 1.3, mor: 90, food: 14, at: '개성' },
      { side: 2, tag: 'taizong', nm: '태종 본군', ldr: '홍타이지', mon: '帝', sk: 5, men: 30000, mix: 'chq', q: 1.25, mor: 92, food: 16, at: '정주', hq: true },
      { side: 2, tag: 'dorgon', nm: '좌익군', ldr: '도르곤', mon: '睿', sk: 5, men: 14000, mix: 'chq', q: 1.25, food: 16, at: '창성' },
      { side: 2, tag: 'kong', nm: '한군 화포대', ldr: '공유덕', mon: '孔', sk: 4, men: 7000, mix: 'chH', q: 1.1, food: 16, at: '정주', note: '홍이포와 장군포' },
    ],
    init: G => { G.flags.t0 = 0; },
    events: [
      { id: 'cold', at: 12 * D, side: 0, msg: '{D}: 큰 눈과 추위가 이어집니다. 남한산성의 성가퀴를 지키던 군사들이 얼어 쓰러집니다.', run: G => { const a = byTag(G, 'inj'); if (a) a.mor = Math.max(40, a.mor - 6); } },
      { id: 'tai', when: G => near(G, byTag(G, 'taizong'), '남한산성', 12), side: 2, msg: '{D}: 청 태종이 탄천에 황색 일산을 펴고 남한산성을 굽어봅니다.', run: G => { G.sides[1].adj -= 4; } },
      { id: 'gwang', when: G => G.flags.yang, side: 1, msg: '{D}: 광교산에서 전라도 군사가 청의 장수 양굴리를 쏘아 죽였습니다. 태종의 매부입니다.', run: G => { G.sides[1].adj += 8; G.sides[2].adj -= 6; } },
      { id: 'ganghwaF', when: G => own(G, '강화') === 2, side: 2, msg: '{D}: 강화도가 떨어졌습니다. 세자빈과 봉림대군이 붙잡혔다는 소식이 남한산성에 닿았습니다.', run: G => { G.sides[1].adj -= 16; const a = byTag(G, 'inj'); if (a) a.mor = Math.max(30, a.mor - 18); G.PL['남한산성'].food = Math.min(G.PL['남한산성'].food, 9); } },
      { id: 'pox', at: 50 * D, side: 1, msg: '{D}: 청의 진중에 마마가 돌고 압록강의 얼음이 풀릴 때가 가까워 옵니다. 청의 장수들이 돌아가기를 재촉합니다.', run: G => { for (const a of G.armies) if (!a.dead && a.side === 2) a.mor = Math.max(35, a.mor - 8); } },
    ],
    onBattleEnd: (G, B) => { const k = beat(G, B, 2, 'taizong'); if (k >= 0.35) G.flags.tz = 1; if (B.winner === 1 && B.s[2].men0 > 3000 && [...B.s[1].ids].some(i => (G.A.get(i) || {}).tag === 'gimjy')) G.flags.yang = 1; },
    onDestroy: (G, a) => { if (a.tag === 'taizong') G.flags.tz = 1; if (a.tag === 'dodo' || a.tag === 'dorgon') G.sides[2].adj -= 12; if (ROY.includes(a.tag)) G.sides[1].adj -= 4; },
    collapseOK: (G, s) => s === 2 || (own(G, '강화') === 2 && G.t > 40 * D && ROY.reduce((t, k) => { const a = byTag(G, k); return t + (a ? SIM.menOf(a) : 0); }, 0) < 14000),
    win: G => {
      if (own(G, '남한산성') === 2 || !byTag(G, 'inj')) return { side: 2, why: '남한산성이 열렸습니다. 임금은 삼전도에서 세 번 절하고 아홉 번 머리를 조아렸습니다.', kind: 'decisive' };
      if (G.flags.tz) return { side: 1, why: '청 태종의 본군이 무너졌습니다. 청군이 압록강을 향해 달아납니다.', kind: 'decisive' };
      return null;
    },
    timeWin: G => ({ side: 1, why: '남한산성이 끝까지 버텼습니다. 군량과 마마에 쫓긴 청군이 화의를 맺고 돌아갑니다.', kind: 'time' }),
    ai: {
      1: G => {
        const d = G.t / D, post = {}, goals = [{ key: '남한산성', w: 14, hold: true }, { key: '강화', w: 6, hold: true }, { key: '수원', w: 3, hold: true }];
        post.inj = { go: '남한산성', enter: true, stay: true, firm: true };
        // 근왕군: 각본은 따로 오다 하나씩 막힌다. 광교산과 이천·양근에서 때를 본다
        post.gimjy = d < 12 ? { go: '천안', stay: true } : { go: '광교산', stay: true, firm: true }; post.jeongse = d < 12 ? { go: '천안', stay: true } : { go: '광교산', stay: true };
        post.heowan = d < 14 ? { go: '충주', stay: true } : { go: '쌍령', stay: true }; post.gwonjg = d < 10 ? { go: '이천', stay: true } : { go: '양근', stay: true }; post.minyh = { go: d < 20 ? '철원' : '양근', stay: true };
        post.jajeom = d < 14 ? { go: '황주', enter: true, stay: true } : { go: '토산', stay: true }; post.honghg = { go: '김화', stay: true }; post.yurim = d < 6 ? { go: '안주', enter: true, stay: true } : { go: '김화', stay: true };
        if (d > 30) for (const t of ['gimjy', 'heowan', 'jeongse', 'gwonjg']) delete post[t];
        return { goals, post, agg: 0.8, reach: 40, massK: 1.35, siegeDays: 12, strike: 3 };
      },
      2: G => {
        const d = G.t / D, F = G.flags, post = {}, N = '남한산성', goals = [{ key: N, w: 16 }, { key: '한양', w: 6, hold: true }, { key: '개성', w: 4, hold: true }, { key: '평양', w: 3, hold: true }];
        const arr = near(G, byTag(G, 'taizong'), N, 12); if (arr && !F.arr) F.arr = G.t; const gun = near(G, byTag(G, 'kong'), N, 8);
        post.mafuta = { go: N, assaultK: 40 }; post.dodo = { go: N, assaultK: 40 }; post.taizong = { go: N, assaultK: gun && d > 26 ? 6 : 30 }; post.kong = { go: N, assaultK: d > 26 ? 6 : 30 };
        // 둘레에 닿은 근왕군을 마푸타와 도도가 나가 친다
        const P = G.PL[N]; let best = null, bd = 34; for (const t of ROY) { const a = byTag(G, t); if (!a || a.inPl >= 0) continue; const q = SIM.hyp(a.x - P.x, a.y - P.y); if (q < bd) { bd = q; best = t; } }
        if (best) { post.dodo = { attack: best }; if (F.arr) post.mafuta = { attack: best }; }
        post.dorgon = own(G, '강화') === 1 && d > 30 ? { go: '강화', assaultK: 6 } : d <= 30 ? { go: own(G, '한양') === 2 ? '한양' : '개성', stay: true } : { go: N, assaultK: 10 };
        return { goals, post, agg: 1.15, reach: 40, massK: 1.1, siegeDays: 25, strike: 4 };
      },
    },
  });
})();
