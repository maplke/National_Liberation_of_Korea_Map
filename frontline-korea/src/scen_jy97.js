/* ===== scen_jy97.js ===== */
'use strict';
/* ============================================================
   1597 정유재란 (宣祖三十年): 남원·황석산·직산·명량·울산
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, beat } = SIM.H;
  const spawn = (G, d) => SIM.addArmy(G, d);
  const march = (G, s, L, o) => {
    // 한번 지나온 고을은 돌아보지 않는다 (잃은 뒤쪽은 다른 군세가 맡는다)
    const M = G.flags.mi || (G.flags.mi = {}), id = L.join(); let i = M[id] || 0; for (let j = L.length - 1; j >= i; j--) if (own(G, L[j]) === s) { i = j; break; } M[id] = i;
    const k = L.slice(i).find(k => own(G, k) !== s); return k ? Object.assign({ go: k }, o) : { go: L[L.length - 1], stay: true, enter: true };
  };
  SCEN.push({
    id: 'jy97', map: 'korea', era: 'sen', name: '1597 정유재란', op: '남원성에서 직산을 거쳐 울산왜성까지',
    year: 1597, start: [1597, 9, 9, 6], days: 160, minDay: 20, cmb: 1, sgK: 1, contact: 3, join: 7,
    sides: { 1: { nm: '조선·명군', kj: '朝鮮·明', c: '#2c4d78', ink: '#eef2f8' }, 2: { nm: '왜군', kj: '倭軍', c: '#8b2e2a', ink: '#fbf1e6' } },
    dateNote: '그레고리력 환산. 선조 30년 음력 7월 28일',
    lunar: [[1597, 7, 14, 6], [1597, 8, 13, 7], [1597, 9, 11, 8], [1597, 10, 10, 9], [1597, 11, 9, 10], [1597, 12, 9, 11], [1598, 1, 7, 12], [1598, 2, 6, 1], [1598, 3, 7, 2]],
    nengo: [[1597, 1, 1, '선조 30년'], [1598, 2, 6, '선조 31년']],
    desc: '화의가 깨졌습니다. 선조 30년 (1597) 음력 7월, 칠천량에서 조선 수군이 하룻밤에 무너지고 바닷길이 열렸습니다. 왜군 십여만이 두 갈래로 나뉘어 이번에는 곧장 전라도를 노립니다. 좌군은 섬진강을 거슬러 남원으로, 우군은 거창과 황석산을 넘어 전주로 갑니다. 남원성에는 명의 부총병 양원의 3천이, 한성에는 경리 양호가 이제 막 닿은 군사가 있을 뿐입니다.',
    goal: {
      1: '남원과 황석산은 버티기 어렵지만, 버티는 만큼 한성이 시간을 법니다. 직산 소사평에서 북상을 막고, 명량의 승리로 바다가 다시 열리면 겨울에 명군과 함께 반격하십시오. 울산왜성을 빼앗아 가토를 꺾으면 이깁니다. 기한까지 한성을 지키고 전주를 되찾아도 이깁니다.',
      2: '겨울이 오기 전에 한성을 치십시오. 한성을 빼앗으면 이깁니다. 그러지 못하면 기한까지 전주와 바닷가의 성들 (울산·사천·왜교성)을 함께 쥐고 있어야 합니다. 음력 9월 중순이 지나면 바닷길이 다시 끊깁니다.' },
    intro: '선조 30년 7월 28일, 왜군이 사천과 하동으로 밀려듭니다. 백의종군하던 이순신이 다시 통제사가 되어 남은 배를 찾아 나섰습니다. "신에게는 아직 열두 척의 배가 있습니다."',
    water: { r: 1 },
    supK: { 2: 1.3 },
    places: [
      ['부산', 'castle', 2, 4, 6, 240, { cap: 14000, room: 60000, big: true }], ['서생포', 'castle', 2, 4, 2, 90, { steep: 0.5, cap: 6000 }], ['울산', 'castle', 2, 3, 4, 14, { nm: '울산왜성', kj: '蔚山倭城', cap: 10000, steep: 0.8, at: [129.338, 35.558] }], ['김해', 'castle', 2, 3, 2, 90], ['고성', 'castle', 2, 2, 1, 60], ['사천', 'castle', 2, 3, 3, 90, { cap: 8000, steep: 0.4 }], ['양산', 'town', 2, 0, 1], ['창원', 'town', 2, 0, 1],
      ['경주', 'castle', 1, 2, 3, 40], ['영천', 'town', 1, 0, 1], ['대구', 'castle', 1, 2, 4, 50], ['밀양', 'town', 0, 0, 1], ['창녕', 'castle', 1, 3, 2, 60, { nm: '화왕산성', kj: '火旺山城', cap: 2500, steep: 1.2 }], ['합천', 'town', 1, 0, 1], ['고령', 'town', 1, 0, 1], ['성주', 'castle', 1, 2, 2, 50], ['상주', 'town', 1, 0, 1], ['거창', 'town', 1, 0, 1], ['안동', 'town', 1, 0, 2], ['진주', 'castle', 0, 1, 2, 20],
      ['황석산성', 'castle', 1, 2, 2, 40, { cap: 3500, steep: 1 }], ['하동', 'town', 1, 0, 1], ['구례', 'town', 1, 0, 1], ['남원', 'castle', 1, 3, 5, 40, { cap: 5000, big: true, kj: '南原城' }], ['운봉', 'pass', 1, 0, 1], ['순천', 'castle', 1, 2, 2, 40], ['왜교성', 'castle', 0, 3, 2, 60, { cap: 14000, steep: 0.6 }],
      ['전주', 'castle', 1, 2, 7, 60, { cap: 8000 }], ['나주', 'castle', 1, 2, 3, 50], ['광주', 'town', 1, 0, 1], ['해남', 'town', 1, 0, 1], ['우수영', 'port', 1, 0, 2], ['여산', 'town', 1, 0, 1], ['공주', 'castle', 1, 2, 3, 50], ['청주', 'castle', 1, 1, 2, 40], ['천안', 'town', 1, 0, 1], ['직산', 'town', 1, 0, 1], ['진천', 'town', 1, 0, 1], ['충주', 'castle', 1, 2, 2, 50], ['조령', 'pass', 1, 0, 1],
      ['수원', 'castle', 1, 2, 2, 50, { nm: '독산성', kj: '禿山城', at: [127.02, 37.18], steep: 0.6 }], ['용인', 'town', 1, 0, 1], ['한양', 'castle', 1, 3, 14, 150, { nm: '한성', kj: '漢城', cap: 16000, room: 90000, big: true }], ['개성', 'castle', 1, 2, 2, 90], ['평양', 'castle', 1, 3, 4, 150], ['원주', 'town', 1, 0, 1],
    ],
    subs: {
      ukita: [['하치스카 이에마사', 3, '蜂'], ['도도 다카토라', 4, '藤']], konishi: [['소 요시토시', 4, '宗'], ['마쓰라 시게노부', 3, '松']], shimazu: [['시마즈 다다쓰네', 4, '忠']], hidemoto: [['조소카베 모토치카', 3, '長'], ['나베시마 나오시게', 5, '鍋']], kuroda: [['구로다 간베에', 5, '如']],
      yangwon: [['이복남', 4, '福'], ['이신방', 3, '新']], hwangseok: [['조종도', 3, '趙']], maG: [['해생', 5, '解'], ['파새', 4, '頗']],
    },
    armies: [
      { side: 1, tag: 'yangwon', nm: '남원성 수비군', ldr: '양원', mon: '楊', sk: 3, men: 4000, mix: 'mgS', q: 1.05, mor: 84, at: '남원', inPl: true, gar: true, note: '명군 3천과 이복남의 조선군 1천' },
      { side: 1, tag: 'hwangseok', nm: '황석산성 수비군', ldr: '곽준', mon: '郭', sk: 3, men: 2500, mix: 'jsF', q: 0.85, mor: 85, at: '황석산성', inPl: true, gar: true },
      { side: 1, tag: 'jinuchung', nm: '전주성 명군', ldr: '진우충', mon: '陳', sk: 1, men: 2000, mix: 'mgS', q: 0.9, mor: 55, at: '전주', inPl: true, gar: true },
      { side: 1, tag: 'gwak', nm: '화왕산성 의병', ldr: '곽재우', mon: '郭', sk: 5, men: 1800, mix: 'jsF', q: 1.25, mor: 92, at: '창녕', inPl: true, gar: true },
      { side: 1, tag: 'gwonyul', nm: '도원수 군', ldr: '권율', mon: '權', sk: 5, men: 5000, mix: 'jsO', q: 1.1, at: '성주' },
      { side: 1, tag: 'jeonggr', nm: '상주 목사 군', ldr: '정기룡', mon: '鄭', sk: 5, men: 2000, mix: 'jsN', q: 1.2, at: '고령' },
      { side: 1, tag: 'gyeongju', nm: '경주 수비군', ldr: '고언백', mon: '高', sk: 3, men: 2500, mix: 'jsO', q: 1, at: '경주', inPl: true, gar: true },
      { side: 1, tag: 'hanseong', nm: '한성 유도군', ldr: '이항복', mon: '恒', sk: 3, men: 4000, mix: 'jsF', q: 0.85, at: '한양', inPl: true, gar: true },
      { side: 1, tag: 'maG', nm: '명군 제독영', ldr: '마귀', mon: '麻', sk: 4, men: 10500, mix: 'mgN', q: 1.3, mor: 85, at: '한양', hq: true, note: '해생의 기병 2천' },
      { side: 2, tag: 'ukita', nm: '좌군 본대', ldr: '우키타 히데이에', mon: '宇', sk: 4, men: 17000, mix: 'wa', q: 1.05, at: '사천', hq: true },
      { side: 2, tag: 'konishi', nm: '좌군 선봉', ldr: '고니시 유키나가', mon: '小', sk: 5, men: 14700, mix: 'wa', q: 1.15, at: '사천' },
      { side: 2, tag: 'shimazu', nm: '시마즈 군', ldr: '시마즈 요시히로', mon: '島', sk: 5, men: 10000, mix: 'wa', q: 1.2, at: '고성' },
      { side: 2, tag: 'kato', nm: '우군 선봉', ldr: '가토 기요마사', mon: '加', sk: 5, men: 10000, mix: 'wa', q: 1.2, at: '양산' },
      { side: 2, tag: 'kuroda', nm: '구로다 군', ldr: '구로다 나가마사', mon: '黑', sk: 4, men: 5000, mix: 'wa', q: 1.15, at: '양산' },
      { side: 2, tag: 'hidemoto', nm: '우군 본대', ldr: '모리 히데모토', mon: '秀', sk: 4, men: 26000, mix: 'wa', q: 1, at: '양산' },
      { side: 2, tag: 'busanR', nm: '부산 수비대', ldr: '고바야카와 히데아키', mon: '早', sk: 2, men: 8000, mix: 'wa', q: 0.95, at: '부산', inPl: true, gar: true },
      { side: 2, tag: 'ulsanR', nm: '울산왜성 수비대', ldr: '아사노 요시나가', mon: '淺', sk: 4, men: 3000, mix: 'wa', q: 1.1, at: '울산', inPl: true, gar: true },
      { side: 2, tag: 'saecheonR', nm: '사천 수비대', ldr: '모리 요시나리', mon: '毛', sk: 3, men: 2000, mix: 'wa', q: 1, at: '사천', inPl: true, gar: true },
    ],
    events: [
      { id: 'yangho', at: 30 * D, side: 1, msg: '{D}: 경리 양호가 평양에서 한성으로 달려와 명군을 다그칩니다. 해생의 기병이 남으로 내려갑니다.', run: G => { spawn(G, { side: 1, tag: 'yangho', nm: '명군 경리영', ldr: '양호', mon: '鎬', sk: 3, men: 5000, mix: 'mgN', q: 1.1, at: own(G, '한양') === 1 ? '한양' : '개성' }); } },
      { id: 'myeongnyang', at: 47 * D, side: 1, msg: '{D}: 이순신이 명량의 거센 물살에서 열세 척으로 왜선 백서른세 척을 막아 냈습니다. 서해로 돌아가려던 왜군의 바닷길이 끊겼습니다.', run: G => { G.flags.my = G.t; G.sides[1].adj += 12; G.sides[2].adj -= 10; for (const a of G.armies) if (!a.dead && a.side === 2) { a.food *= 0.6; a.mor = Math.max(30, a.mor - 6); } } },
      { id: 'cold', at: 60 * D, side: 2, msg: '{D}: 첫서리가 내렸습니다. 왜군 진영에 겨울옷과 군량이 모자랍니다. 바닷가로 물러나 성을 쌓자는 말이 나옵니다.', run: G => { for (const a of G.armies) if (!a.dead && a.side === 2 && a.inPl < 0) a.mor = Math.max(35, a.mor - 6); } },
      { id: 'ming2', at: 82 * D, side: 1, msg: '{D}: 형개가 보낸 명군이 잇따라 한성에 닿습니다. 양호와 마귀가 울산을 칠 군사를 셋으로 나눕니다.', run: G => { const at = own(G, '한양') === 1 ? '한양' : '평양'; spawn(G, { side: 1, tag: 'yibang', nm: '명군 좌협', ldr: '이방춘', mon: '芳', sk: 4, men: 12000, mix: 'mgN', q: 1.1, at }); spawn(G, { side: 1, tag: 'gocheak', nm: '명군 중협', ldr: '고책', mon: '策', sk: 3, men: 11000, mix: 'mgS', q: 1.15, at }); spawn(G, { side: 1, tag: 'bangyc', nm: '명군 우협', ldr: '팽우덕', mon: '彭', sk: 3, men: 11000, mix: 'mgS', q: 1.1, at }); spawn(G, { side: 1, tag: 'joseon3', nm: '조선 연합군', ldr: '이시언', mon: '言', sk: 3, men: 9000, mix: 'jsO', q: 1, at }); } },
      { id: 'ulsanw', when: G => own(G, '울산') === 2 && !!G.PL['울산'].sg && G.t > 90 * D && G.t > (G.flags.us || (G.flags.us = G.t)) + 4 * D, side: 1, msg: '{D}: 울산왜성의 우물이 말랐습니다. 성안의 왜군이 흙벽을 뜯어 씹고 말의 피를 마신다고 합니다.', run: G => { const p = G.PL['울산']; p.food = Math.min(p.food, 7); } },
    ],
    onCapture: (G, p) => {
      if (p.key === '남원' && p.side === 2) SIM.say(G, '남원성이 떨어졌습니다. 성을 지키던 군사와 백성 만여 명이 목숨을 잃었습니다.', { kind: 'event', big: true, side: 2 });
      if (p.key === '전주' && p.side === 2) G.sides[1].adj -= 5; if (p.key === '울산' && p.side === 1) G.flags.ul = 1;
    },
    onDestroy: (G, a) => { if (a.tag === 'kato') { G.flags.katoD = 1; G.sides[2].adj -= 15; } if (a.tag === 'konishi') G.sides[2].adj -= 12; if (a.tag === 'maG') G.sides[1].adj -= 10; },
    collapseOK: (G, s) => s === 2 || (own(G, '전주') === 2 && G.t > 70 * D),
    win: G => {
      const F = G.flags;
      if (own(G, '한양') === 2) return { side: 2, why: '한성이 다시 떨어졌습니다. 명은 군사를 거두고 조선은 남쪽 네 도를 잃습니다.', kind: 'decisive' };
      if (own(G, '울산') === 1 && G.t > 20 * D) return { side: 1, why: F.katoD ? '울산왜성이 떨어지고 가토가 쓰러졌습니다. 왜군의 왼 날개가 꺾였습니다.' : '울산왜성이 떨어졌습니다. 바닷가 왜성들이 하나씩 무너지기 시작합니다.', kind: 'decisive' };
      return null;
    },
    timeWin: G => own(G, '전주') === 1 ? { side: 1, why: '왜군은 한성에 닿지 못하고 바닷가의 성에 갇혔습니다. 전라도에 다시 조선의 깃발이 섰습니다.', kind: 'time' } : { side: 2, why: '왜군이 전라도와 바닷가의 성을 쥔 채 겨울을 넘겼습니다.', kind: 'time' },
    ai: {
      1: G => {
        const d = G.t / D, F = G.flags, post = {}, push = d > 86;
        const goals = [{ key: '한양', w: 14, hold: true }, { key: '전주', w: push || d > 60 ? 8 : 4, hold: own(G, '전주') === 1 }, { key: '경주', w: 5, hold: own(G, '경주') === 1 }, { key: '대구', w: 4, hold: own(G, '대구') === 1 }];
        for (const t of ['maG', 'yangho']) post[t] = d < 60 ? (d > 24 && own(G, '직산') === 1 ? { go: '직산', stay: true } : { go: '수원', stay: true }) : push ? { go: '울산', assaultK: 7 } : { go: '충주', stay: true };
        if (push) { for (const t of ['yibang', 'gocheak', 'bangyc', 'joseon3', 'gwonyul']) post[t] = own(G, '경주') === 2 ? { go: '경주' } : { go: '울산', assaultK: 7 }; goals.push({ key: '울산', w: 14 }); }
        else { post.gwonyul = { go: '성주', stay: true }; }
        if (d > 65) goals.push({ key: '남원', w: 5 }, { key: '공주', w: 4 }, { key: '나주', w: 3 }, { key: '순천', w: 2 }, { key: '황석산성', w: 2 }, { key: '우수영', w: 2 });
        return { goals, post, agg: 0.95, reach: 40, massK: 1.25, siegeDays: 12, strike: 3 };
      },
      2: G => {
        const d = G.t / D, F = G.flags, post = {}, L = ['ukita', 'shimazu', 'konishi'], R = ['kato', 'kuroda', 'hidemoto'];
        const goals = [{ key: '부산', w: 10, hold: true }, { key: '울산', w: 12, hold: true }, { key: '사천', w: 6, hold: true }, { key: '왜교성', w: 5, hold: own(G, '왜교성') === 2 }, { key: '김해', w: 3, hold: true }];
        const back = d > 58 || (F.my && d > 50);
        if (!back) {
          for (const t of L) post[t] = march(G, 2, ['하동', '구례', '남원', '전주'], { assaultK: 8 });
          for (const t of R) post[t] = march(G, 2, ['밀양', '합천', '거창', '황석산성', '전주'], { assaultK: 7 });
          if (own(G, '전주') === 2) { for (const t of R) post[t] = march(G, 2, ['여산', '공주', '천안', '직산', '수원', '한양'], { assaultK: 4 }); post.konishi = march(G, 2, ['광주', '순천', '왜교성'], {}); post.ukita = { go: '전주', stay: true }; post.shimazu = march(G, 2, ['광주', '나주', '해남'], {}); }
        } else {
          post.konishi = march(G, 2, ['왜교성'], {}); post.shimazu = { go: '사천', stay: true, enter: true }; post.ukita = { go: '남원', stay: true, enter: true };
          post.kato = { go: '울산', stay: true, enter: true }; post.kuroda = { go: '서생포', stay: true, enter: true }; post.hidemoto = { go: '양산', stay: true };
          if (d > 100) post.ukita = { go: '사천', stay: true };
          if (own(G, '울산') === 2 && G.PL['울산'].sg && G.t > (F.us || 1e9) + 7 * D) for (const t of ['hidemoto', 'kuroda', 'ukita', 'shimazu']) post[t] = { go: '울산' };
        }
        return { goals, post, agg: 1.05, reach: 36, massK: 1.15, siegeDays: 10, strike: 4 };
      },
    },
  });
})();
