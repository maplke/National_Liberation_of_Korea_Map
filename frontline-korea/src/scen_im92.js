/* ===== scen_im92.js ===== */
'use strict';
/* ============================================================
   1592 임진왜란 (宣祖二十五年): 부산에서 의주까지, 다시 한성까지
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, beat, invest } = SIM.H;
  const spawn = (G, d) => SIM.addArmy(G, d);
  const land = G => ['부산', '김해', '울산', '동래'].find(k => own(G, k) === 2) || [129.0, 35.1];
  // 차례로 빼앗아 나아가고, 다 빼앗으면 마지막 자리를 지킨다
  const march = (G, s, L, o) => {
    // 한번 지나온 고을은 돌아보지 않는다 (잃은 뒤쪽은 다른 군세가 맡는다)
    const M = G.flags.mi || (G.flags.mi = {}), id = L.join(); let i = M[id] || 0; for (let j = L.length - 1; j >= i; j--) if (own(G, L[j]) === s) { i = j; break; } M[id] = i;
    const k = L.slice(i).find(k => own(G, k) !== s); return k ? Object.assign({ go: k }, o) : { go: L[L.length - 1], stay: true, enter: true };
  };
  const NORTH = ['konishi', 'kato', 'kuroda', 'yoshinari', 'ukita'];
  SCEN.push({
    id: 'im92', map: 'korea', era: 'sen', name: '1592 임진왜란', op: '부산에서 의주까지, 다시 한성까지',
    year: 1592, start: [1592, 5, 24, 6], days: 380, minDay: 30, cmb: 1, sgK: 1, contact: 3, join: 7,
    sides: { 1: { nm: '조선·명군', kj: '朝鮮·明', c: '#2c4d78', ink: '#eef2f8' }, 2: { nm: '왜군', kj: '倭軍', c: '#8b2e2a', ink: '#fbf1e6' } },
    dateNote: '그레고리력 환산. 선조 25년 음력 4월 14일',
    lunar: [[1592, 5, 11, 4], [1592, 6, 10, 5], [1592, 7, 9, 6], [1592, 8, 7, 7], [1592, 9, 6, 8], [1592, 10, 5, 9], [1592, 11, 4, 10], [1592, 12, 4, 11], [1593, 1, 3, 12], [1593, 2, 1, 1], [1593, 3, 3, 2], [1593, 4, 2, 3], [1593, 5, 1, 4], [1593, 5, 30, 5], [1593, 6, 29, 6]],
    nengo: [[1592, 1, 1, '선조 25년'], [1593, 2, 1, '선조 26년']],
    desc: '선조 25년 (1592) 음력 4월 13일, 왜선 칠백여 척이 부산포를 덮었습니다. 이튿날 부산진이 떨어지고 첨사 정발이 전사했습니다. 고니시의 1군이 동래로 향하고, 뒤따라 가토와 구로다가 상륙합니다. 이백 년 평화에 익은 조선 관군은 흩어져 있고, 조정은 북방의 맹장 신립에게 마지막 기병을 맡깁니다. 남쪽 바다에서는 이순신이, 고을마다 의병이, 겨울이면 압록강 너머 명군이 옵니다.',
    goal: {
      1: '모든 길을 다 막을 수는 없습니다. 조령과 한강에서 시간을 벌고, 군량의 뿌리인 전라도를 지키십시오. 의병이 왜군의 뒤를 끊고 겨울에 명군이 오면 평양에서 한성으로 밀고 내려갑니다. 잃은 한성과 평양을 되찾으면 이깁니다. 한성을 60일 동안 한 번도 잃지 않아도 이깁니다.',
      2: '조선이 모이기 전에 한성으로 달리십시오. 다만 길어진 보급로는 의병의 먹이가 되고, 바다는 이순신의 것입니다. 한성·평양·의주를 모두 쥐거나, 한성과 함께 전주·남원·진주를 쥐면 이깁니다. 명군이 오기 전에 끝내야 합니다.' },
    intro: '선조 25년 4월 14일, 부산진이 떨어졌습니다. 왜군 1군이 동래성으로 다가옵니다. "싸워 죽기는 쉬우나 길을 빌려주기는 어렵다."',
    water: { c: 1 }, // 바다는 조선 수군의 것
    supK: { 2: 1.25 },
    places: [
      ['부산', 'castle', 2, 3, 5, 200, { cap: 14000, room: 60000, big: true }], ['동래', 'castle', 1, 2, 3, 30, { cap: 4000 }], ['울산', 'castle', 1, 1, 2, 30], ['경주', 'castle', 1, 2, 3, 40], ['영천', 'town', 1, 0, 1], ['밀양', 'castle', 1, 1, 1, 20], ['김해', 'castle', 1, 2, 2, 20], ['창원', 'town', 1, 0, 1],
      ['대구', 'castle', 1, 1, 4, 30], ['안동', 'town', 1, 0, 2], ['상주', 'castle', 1, 1, 3, 20], ['성주', 'castle', 1, 1, 2, 30], ['김천', 'town', 1, 0, 1], ['추풍령', 'pass', 1, 0, 1], ['조령', 'pass', 1, 0, 2, 0, { kj: '鳥嶺' }], ['죽령', 'pass', 1, 0, 1],
      ['창녕', 'town', 1, 0, 1], ['의령', 'town', 1, 0, 1], ['합천', 'town', 1, 0, 1], ['거창', 'town', 1, 0, 1], ['진주', 'castle', 1, 3, 5, 90, { cap: 5000, steep: 0.9, big: true, kj: '晉州城' }],
      ['충주', 'castle', 1, 1, 3, 30], ['청주', 'castle', 1, 1, 2, 30], ['공주', 'castle', 1, 2, 3, 40], ['영동', 'town', 1, 0, 1], ['금산', 'town', 1, 0, 1], ['이치', 'pass', 1, 0, 1, 0, { at: [127.335, 36.113], kj: '梨峙' }], ['홍주', 'castle', 1, 2, 1, 40],
      ['전주', 'castle', 1, 2, 7, 90, { cap: 8000 }], ['남원', 'castle', 1, 2, 3, 60], ['나주', 'castle', 1, 2, 3, 60], ['광주', 'town', 1, 0, 1], ['순천', 'castle', 1, 2, 2, 60], ['여수', 'port', 1, 0, 3, 0, { nm: '전라좌수영', kj: '全羅左水營' }],
      ['여주', 'town', 1, 0, 1], ['이천', 'town', 1, 0, 1], ['용인', 'town', 1, 0, 1], ['수원', 'castle', 1, 1, 2, 30, { nm: '독산성', kj: '禿山城', at: [127.02, 37.18], steep: 0.6 }], ['한양', 'castle', 1, 2, 12, 60, { nm: '한성', kj: '漢城', cap: 14000, room: 90000, big: true }],
      ['행주', 'castle', 1, 2, 2, 30, { nm: '행주산성', kj: '幸州山城', cap: 3500, steep: 1 }], ['벽제', 'pass', 1, 0, 1, 0, { nm: '벽제관', kj: '碧蹄館' }], ['임진나루', 'pass', 1, 0, 1], ['강화', 'castle', 1, 2, 1, 90], ['원주', 'castle', 1, 1, 2, 30], ['춘천', 'town', 1, 0, 1], ['강릉', 'town', 1, 0, 1], ['철원', 'town', 1, 0, 1],
      ['개성', 'castle', 1, 2, 4, 50, { cap: 8000 }], ['해주', 'castle', 1, 1, 2, 40], ['연안', 'castle', 1, 2, 1, 60, { cap: 1500 }], ['봉산', 'town', 1, 0, 1], ['황주', 'castle', 1, 1, 1, 40], ['평양', 'castle', 1, 2, 9, 90, { cap: 16000, steep: 0.3, big: true, room: 50000 }], ['안주', 'castle', 1, 2, 2, 60], ['순안', 'town', 1, 0, 1], ['정주', 'town', 1, 0, 1], ['영변', 'castle', 1, 3, 1, 90], ['의주', 'castle', 1, 2, 6, 120, { big: true, room: 60000 }],
      ['안변', 'town', 1, 0, 1], ['함흥', 'castle', 1, 1, 3, 40], ['길주', 'castle', 1, 2, 1, 40], ['경성', 'castle', 1, 2, 2, 60], ['회령', 'castle', 1, 2, 1, 40],
    ],
    subs: {
      konishi: [['소 요시토시', 4, '宗'], ['마쓰라 시게노부', 3, '松'], ['아리마 하루노부', 3, '有']], kato: [['나베시마 나오시게', 5, '鍋'], ['사가라 요리후사', 3, '相']], kuroda: [['오토모 요시무네', 2, '大']], yoshinari: [['시마즈 요시히로', 5, '島'], ['다카하시 모토타네', 2, '高']],
      fukushima: [['하치스카 이에마사', 3, '蜂'], ['조소카베 모토치카', 3, '長']], kobaya: [['다치바나 무네시게', 5, '立'], ['안코쿠지 에케이', 2, '安']], ukita: [['이시다 미쓰나리', 3, '石'], ['오타니 요시쓰구', 4, '吉']],
      sinrip: [['김여물', 3, '金']], gwonyul: [['황진', 4, '黃']], lirusong: [['이여백', 3, '柏'], ['사대수', 4, '査']], namb: [['오유충', 3, '吳']], monk: [['사명당 유정', 4, '四']], gokyeong: [['유팽로', 3, '柳']],
    },
    armies: [
      { side: 1, tag: 'dongnae', nm: '동래성 수비군', ldr: '송상현', mon: '宋', sk: 3, men: 3000, mix: 'jsF', q: 0.75, mor: 88, at: '동래', inPl: true, gar: true },
      { side: 1, tag: 'igak', nm: '경상 좌병영', ldr: '이각', mon: '李', sk: 1, men: 3000, mix: 'jsO', q: 0.45, mor: 42, at: '울산', inPl: true, gar: true },
      { side: 1, tag: 'parkjin', nm: '밀양 부병', ldr: '박진', mon: '朴', sk: 4, men: 800, mix: 'jsO', q: 0.8, at: '밀양' },
      { side: 1, tag: 'gimhae', nm: '김해성 수비군', ldr: '서예원', mon: '徐', sk: 1, men: 1000, mix: 'jsF', q: 0.5, mor: 50, at: '김해', inPl: true, gar: true },
      { side: 1, tag: 'jinju', nm: '진주성 수비군', ldr: '김시민', mon: '時', sk: 5, men: 3800, mix: 'jsF', q: 1.35, mor: 88, at: '진주', inPl: true, gar: true, note: '총통 170여 자루를 새로 부었다' },
      { side: 1, tag: 'sinrip', nm: '도순변사 군', ldr: '신립', mon: '申', sk: 4, men: 8000, mix: 'jsN', q: 0.8, mor: 72, at: '한양', lock: { until: 5 * D, why: '한성에서 군사를 모으고 있습니다 (음력 4월 19일 출진)' } },
      { side: 1, tag: 'capital', nm: '한성 유도군', ldr: '김명원', mon: '元', sk: 2, men: 7000, mix: 'jsO', q: 0.5, mor: 52, at: '한양', inPl: true, hq: true },
      { side: 1, tag: 'jeolla', nm: '삼도 근왕군', ldr: '이광', mon: '洸', sk: 1, men: 18000, mix: 'jsU', q: 0.38, mor: 55, at: '전주', note: '기록은 5만. 싸울 만한 수로 줄였다', lock: { until: 24 * D, why: '전라·충청의 군사가 모이고 있습니다 (음력 5월 초순 출진)' } },
      { side: 1, tag: 'gwonyul', nm: '광주 목사 군', ldr: '권율', mon: '權', sk: 5, men: 2500, mix: 'jsF', q: 1.25, mor: 85, at: '광주', lock: { until: 24 * D, why: '광주에서 군사를 모으고 있습니다' } },
      { side: 1, tag: 'jeonjuR', nm: '전주성 수비군', ldr: '이정란', mon: '蘭', sk: 3, men: 2500, mix: 'jsF', q: 0.9, at: '전주', inPl: true, gar: true },
      { side: 1, tag: 'pyongR', nm: '평안도 군', ldr: '이원익', mon: '翼', sk: 4, men: 4500, mix: 'jsO', q: 0.75, at: '평양', inPl: true, gar: true },
      { side: 1, tag: 'hamgyong', nm: '함경 북병영', ldr: '한극함', mon: '韓', sk: 3, men: 4000, mix: 'jsN', q: 0.8, mor: 65, at: '경성' },
      { side: 1, tag: 'uijuR', nm: '의주 수비군', ldr: '의주 목사', mon: '義', sk: 2, men: 2000, mix: 'jsF', q: 0.7, at: '의주', inPl: true, gar: true },
      { side: 2, tag: 'konishi', nm: '1군', ldr: '고니시 유키나가', mon: '小', sk: 5, men: 18700, mix: 'wa', q: 1.15, mor: 92, at: '동래', hq: true },
      { side: 2, tag: 'busanR', nm: '부산 왜성 수비대', ldr: '하야카와 나가마사', mon: '早', sk: 2, men: 2500, mix: 'wa', q: 0.95, at: '부산', inPl: true, gar: true },
    ],
    init: G => { invest(G, 'konishi', '동래'); },
    events: [
      { id: 'kato', at: 4 * D, side: 2, msg: '{D}: 가토 기요마사의 2군 2만 2천 8백이 상륙했습니다. 경상 좌도를 따라 북으로 갑니다.', run: G => spawn(G, { side: 2, tag: 'kato', nm: '2군', ldr: '가토 기요마사', mon: '加', sk: 5, men: 20000, mix: 'wa', q: 1.15, mor: 90, at: land(G) }) },
      { id: 'kuroda', at: 5 * D, side: 2, msg: '{D}: 구로다 나가마사의 3군과 모리 요시나리·시마즈 요시히로의 4군이 낙동강 어귀에 상륙했습니다.', run: G => { spawn(G, { side: 2, tag: 'kuroda', nm: '3군', ldr: '구로다 나가마사', mon: '黑', sk: 4, men: 11000, mix: 'wa', q: 1.1, at: land(G) }); spawn(G, { side: 2, tag: 'yoshinari', nm: '4군', ldr: '모리 요시나리', mon: '毛', sk: 3, men: 13000, mix: 'wa', q: 1.05, at: land(G) }); } },
      { id: 'gwak', at: 8 * D, side: 1, msg: '{D}: 의령에서 곽재우가 재산을 풀어 의병을 일으켰습니다. 붉은 옷을 입고 스스로 천강홍의장군이라 부릅니다.', run: G => { spawn(G, { side: 1, tag: 'gwak', nm: '홍의장군 의병', ldr: '곽재우', mon: '郭', sk: 5, men: 2000, mix: 'jsU', q: 1.25, mor: 92, at: '의령' }); } },
      { id: 'fukushima', at: 10 * D, side: 2, msg: '{D}: 후쿠시마 마사노리의 5군과 고바야카와 다카카게의 6군이 상륙했습니다.', run: G => { spawn(G, { side: 2, tag: 'fukushima', nm: '5군', ldr: '후쿠시마 마사노리', mon: '福', sk: 4, men: 20000, mix: 'wa', q: 1.05, at: land(G) }); spawn(G, { side: 2, tag: 'kobaya', nm: '6군', ldr: '고바야카와 다카카게', mon: '隆', sk: 5, men: 15700, mix: 'wa', q: 1.15, at: land(G) }); } },
      { id: 'mori', at: 17 * D, side: 2, msg: '{D}: 모리 데루모토의 7군과 총대장 우키타 히데이에의 8군이 상륙했습니다.', run: G => { spawn(G, { side: 2, tag: 'terumoto', nm: '7군', ldr: '모리 데루모토', mon: '輝', sk: 3, men: 20000, mix: 'wa', q: 0.95, at: land(G) }); spawn(G, { side: 2, tag: 'ukita', nm: '8군', ldr: '우키타 히데이에', mon: '宇', sk: 4, men: 10000, mix: 'wa', q: 1.05, at: land(G) }); } },
      { id: 'paran', when: G => !G.flags.paran && (own(G, '충주') === 2 || own(G, '한양') === 2 || (G.t > 10 * D && !byTag(G, 'sinrip'))), side: 1, msg: '{D}: 임금이 한성을 떠나 북으로 향했습니다. 비 내리는 새벽, 성문을 나서는 행렬을 백성들이 울며 막았습니다.', run: G => { G.flags.paran = G.t; } },
      { id: 'okpo', at: 23 * D, side: 1, msg: '{D}: 이순신의 함대가 옥포에서 왜선 26척을 불태웠습니다. 바다에서 거둔 첫 승리입니다.', run: G => { G.sides[1].adj += 4; } },
      { id: 'uibyeong', at: 45 * D, side: 1, msg: '{D}: 거창의 김면, 합천의 정인홍, 담양의 고경명이 의병을 일으켰습니다.', run: G => {
        for (const [t, l, m, n, k, q] of [['gimmyeon', '김면', '沔', 2500, '거창', 1], ['jeong', '정인홍', '弘', 2500, '합천', 0.95], ['gokyeong', '고경명', '敬', 5000, '남원', 0.8]]) if (own(G, k) === 1) spawn(G, { side: 1, tag: t, nm: l + ' 의병', ldr: l, mon: m, sk: 3, men: n, mix: 'jsU', q, mor: 88, at: k }); } },
      { id: 'nine', at: 48 * D, side: 2, msg: '{D}: 하시바 히데카쓰의 9군이 부산에 들어와 뒤를 지킵니다.', run: G => spawn(G, { side: 2, tag: 'hidekatsu', nm: '9군', ldr: '하시바 히데카쓰', mon: '秀', sk: 2, men: 9000, mix: 'wa', q: 0.95, at: land(G) }) },
      { id: 'johon', at: 72 * D, side: 1, msg: '{D}: 옥천의 선비 조헌과 공주의 승려 영규가 의병과 승병을 모았습니다.', run: G => { const k = ['공주', '홍주', '전주'].find(k => own(G, k) === 1); if (k) spawn(G, { side: 1, tag: 'johon', nm: '금산 의병', ldr: '조헌', mon: '趙', sk: 3, men: 2500, mix: 'jsU', q: 1.1, mor: 98, at: k, sub: [['영규', 3, '圭']] }); } },
      { id: 'hansan', at: 82 * D, side: 1, msg: '{D}: 한산도 앞바다에서 이순신의 학익진이 왜 수군을 에워쌌습니다. 서해로 군량을 실어 나르려던 왜군의 뜻이 꺾였습니다.', run: G => { G.sides[1].adj += 10; G.sides[2].adj -= 8; for (const a of G.armies) if (!a.dead && a.side === 2) { a.food *= 0.7; a.mor = Math.max(30, a.mor - 8); } } },
      { id: 'josung', at: 83 * D, side: 1, msg: '{D}: 요동 부총병 조승훈의 명군 3천이 압록강을 건넜습니다.', run: G => { const k = ['의주', '정주', '안주'].find(k => own(G, k) === 1); if (k) spawn(G, { side: 1, tag: 'josung', nm: '요동 원군', ldr: '조승훈', mon: '祖', sk: 3, men: 3500, mix: 'mgN', q: 1, at: k }); } },
      { id: 'monk', at: 92 * D, side: 1, msg: '{D}: 묘향산의 서산대사 휴정이 전국의 승려에게 격문을 보냈습니다. 승군이 평안도에 모입니다.', run: G => { const k = ['순안', '안주', '영변', '의주'].find(k => own(G, k) === 1); if (k) spawn(G, { side: 1, tag: 'monk', nm: '승군', ldr: '서산대사 휴정', mon: '僧', sk: 4, men: 4000, mix: 'jsS', q: 1.05, mor: 94, at: k }); } },
      { id: 'yeonan', at: 100 * D, side: 1, msg: '{D}: 이정암이 연안성에 들어가 장작더미 위에 앉았습니다. "성이 떨어지면 불을 붙여라."', run: G => { if (own(G, '연안') === 1) spawn(G, { side: 1, tag: 'yeonan', nm: '연안성 의병', ldr: '이정암', mon: '廷', sk: 4, men: 1400, mix: 'jsF', q: 1.2, mor: 96, at: '연안', inPl: true, gar: true }); } },
      { id: 'bukgwan', at: 148 * D, side: 1, msg: '{D}: 북평사 정문부가 함경도 의병을 이끌고 경성에서 일어났습니다.', run: G => { const p = G.PL['경성']; if (p.side === 2 && !SIM.defenders(G, p).length) p.side = 1; spawn(G, { side: 1, tag: 'bukgwan', nm: '북관 의병', ldr: '정문부', mon: '鄭', sk: 5, men: 3000, mix: 'jsN', q: 1.15, mor: 92, at: p.side === 1 ? '경성' : '회령' }); } },
      { id: 'jinju1', at: 160 * D, side: 2, msg: '{D}: 호소카와 다다오키와 하세가와 히데카즈의 2만이 김해에 모여 진주성으로 향합니다.', run: G => { spawn(G, { side: 2, tag: 'hosokawa', nm: '진주 공격군', ldr: '호소카와 다다오키', mon: '細', sk: 4, men: 16000, mix: 'wa', q: 1, at: land(G) }); const a = byTag(G, 'jinju'); if (a) a.mor = 100; } },
      { id: 'gwonbuk', at: 222 * D, side: 1, msg: '{D}: 전라 감사가 된 권율이 군사를 늘려 한성을 되찾으러 북으로 갑니다.', run: G => { const k = ['전주', '남원', '나주'].find(k => own(G, k) === 1), a = byTag(G, 'gwonyul'); if (k && !a) spawn(G, { side: 1, tag: 'gwonyul', nm: '전라 감사 군', ldr: '권율', mon: '權', sk: 5, men: 6000, mix: 'jsF', q: 1.25, mor: 90, at: k }); else if (k) spawn(G, { side: 1, tag: 'gwon2', nm: '전라도 증원', ldr: '선거이', mon: '宣', sk: 3, men: 4000, mix: 'jsF', q: 1.05, at: k }); } },
      { id: 'ming', at: 240 * D, side: 1, msg: '{D}: 제독 이여송이 명군 4만 3천을 이끌고 언 압록강을 건넜습니다. 대포를 실은 수레가 끝없이 이어집니다.', run: G => {
        const at = own(G, '의주') === 1 ? '의주' : [124.6, 40.2]; G.flags.ming = G.t; G.sides[1].adj += 10;
        spawn(G, { side: 1, tag: 'lirusong', nm: '명군 중협', ldr: '이여송', mon: '提', sk: 5, men: 16000, mix: 'mgN', q: 1.2, mor: 92, at });
        spawn(G, { side: 1, tag: 'yangwon', nm: '명군 좌협', ldr: '양원', mon: '楊', sk: 3, men: 12000, mix: 'mgN', q: 1.05, at });
        spawn(G, { side: 1, tag: 'namb', nm: '명군 남병', ldr: '낙상지', mon: '駱', sk: 4, men: 11000, mix: 'mgS', q: 1.25, at }); } },
    ],
    tick: G => {
      if (G.t % (30 * D) || G.t < 50 * D) return; const d = G.t / D;
      // 고을마다 이어지는 의병과 바다를 건너오는 보충
      const k = ['의령', '전주', '안동', '공주', '순안', '원주'].filter(k => own(G, k) === 1)[(d / 30) % 3 | 0]; if (k && d < 330) spawn(G, { side: 1, tag: '', nm: k + ' 의병', ldr: k + ' 의병장', mon: '義', sk: 3, men: 1500, mix: 'jsU', q: 0.95, mor: 85, at: k });
    },
    onCapture: (G, p) => {
      if (p.key === '한양') { if (p.side === 2) { if (!G.flags.fell) { G.flags.fell = G.t; G.sides[1].adj -= 6; SIM.say(G, '한성이 떨어졌습니다. 경복궁이 불탔습니다.', { kind: 'event', big: true, side: 2 }); spawn(G, { side: 2, tag: 'hansR', nm: '한성 점령군', ldr: '마시타 나가모리', mon: '增', sk: 2, men: 3000, mix: 'wa', q: 0.95, at: '한양', inPl: true, gar: true }); } } else G.sides[2].adj -= 15; }
      if (p.key === '평양') { if (p.side === 1) G.sides[2].adj -= 10; else G.flags.pfell = G.t; }
      if (p.key === '전주' && p.side === 2) G.sides[1].adj -= 12;
      if (p.key === '진주' && p.side === 2) G.sides[1].adj -= 6;
    },
    onDestroy: (G, a) => { const F = G.flags; if (a.tag === 'konishi') { F.koni = 1; G.sides[2].adj -= 12; } if (a.tag === 'kato') { F.kato = 1; G.sides[2].adj -= 12; } if (a.tag === 'lirusong') G.sides[1].adj -= 12; },
    collapseOK: (G, s) => s === 1 ? own(G, '한양') === 2 && held(G, 2, ['평양', '전주', '진주', '의주']) >= 3 : G.t > 250 * D,
    win: G => {
      const F = G.flags, h = own(G, '한양');
      if (h === 1 && !F.fell && G.t > 60 * D) return { side: 1, why: '예순 날이 지나도록 한성이 버텼습니다. 서울을 얻지 못한 왜군은 남쪽 바닷가로 물러납니다.', kind: 'decisive' };
      if (F.koni && F.kato) return { side: 1, why: '고니시와 가토의 군이 모두 무너졌습니다. 왜군은 부산으로 달아납니다.', kind: 'decisive' };
      if (F.fell && h === 1 && own(G, '평양') === 1 && G.t > F.fell + 20 * D) { F.back = F.back || G.t; if (G.t > F.back + 5 * D) return { side: 1, why: '한성을 되찾았습니다. 왜군은 경상도 바닷가로 물러나 성을 쌓습니다.', kind: 'decisive' }; } else F.back = 0;
      if (h === 2 && own(G, '평양') === 2 && own(G, '의주') === 2) return { side: 2, why: '의주까지 떨어졌습니다. 임금은 압록강을 건너고 조선 땅에 조정이 남지 않았습니다.', kind: 'decisive' };
      if (h === 2 && held(G, 2, ['전주', '남원', '진주']) === 3) return { side: 2, why: '곡창 전라도까지 왜군의 손에 들어갔습니다. 조선은 싸울 군량을 잃었습니다.', kind: 'decisive' };
      return null;
    },
    timeWin: G => own(G, '한양') === 1 ? { side: 1, why: '왜군은 끝내 한성을 쥐지 못했습니다.', kind: 'time' } : own(G, '평양') === 1 && own(G, '전주') === 1 && G.sides[1].will >= G.sides[2].will ? { side: 1, why: '한성은 아직 왜군의 손에 있으나 군량이 바닥난 왜군이 물러나겠다고 청했습니다.', kind: 'time' } : { side: 2, why: '해가 바뀌도록 왜군이 한성을 쥐고 있습니다. 화의가 저들의 뜻대로 흘러갑니다.', kind: 'time' },
    ai: {
      1: G => {
        const d = G.t / D, F = G.flags, post = {}, h = own(G, '한양'), py = own(G, '평양');
        const goals = [{ key: '한양', w: 12, hold: h === 1 && !F.paran }, { key: '전주', w: 12, hold: true }, { key: '진주', w: 6, hold: true }, { key: '남원', w: 3, hold: true }, { key: '의주', w: 10, hold: true }, { key: '안주', w: 4, hold: true }];
        if (d < 70) post.sinrip = own(G, '충주') === 1 ? { go: '충주', stay: true } : { go: '한양', enter: true, stay: true };
        post.capital = !F.paran ? { go: '한양', enter: true, stay: true } : h === 2 && py === 1 ? (own(G, '개성') === 1 && d < 40 ? { go: '임진나루', stay: true } : { go: '안주', enter: true, stay: true }) : { go: '안주', enter: true, stay: true };
        if (d < 70) post.jeolla = d < 24 ? { go: '전주', stay: true, enter: true } : { go: h === 2 ? '용인' : '수원', stay: true };
        if (d < 200) post.gwonyul = { go: '이치', stay: true, firm: true }; else post.gwonyul = { go: own(G, '수원') === 1 && (F.ming && py === 1) ? '행주' : '수원', enter: true, stay: true };
        if (own(G, '금산') === 2 && d > 50) { goals.push({ key: '금산', w: 8 }); }
        if (own(G, '청주') === 2 && d > 72) goals.push({ key: '청주', w: 5 });
        post.gwak = own(G, '진주') === 1 && G.PL['진주'].sg ? { go: '진주' } : { go: '의령', stay: true };
        if (d > 90) goals.push({ key: '경주', w: 3 }, { key: '창원', w: 2 }, { key: '성주', w: 3 });
        if (d > 148) goals.push({ key: '길주', w: 6 }, { key: '함흥', w: 4 });
        if (F.ming) {
          const L = ['평양', '황주', '봉산', '개성', '한양'].filter(k => own(G, k) === 2), k = L[0];
          for (const t of ['lirusong', 'yangwon', 'namb', 'monk']) post[t] = k ? { go: k, assaultK: 7 } : { go: '한양', stay: true };
          goals.push({ key: '평양', w: 14 }, { key: '개성', w: 6 });
        } else if (py === 2) { post.monk = { go: '순안', stay: true }; post.josung = d < 95 ? { go: '평양', assaultK: 3 } : { go: '순안', stay: true }; goals.push({ key: '순안', w: 6, hold: true }); }
        return { goals, post, agg: 0.95, reach: 40, massK: F.ming ? 1.2 : 1.45, siegeDays: 12, strike: 3 };
      },
      2: G => {
        const d = G.t / D, F = G.flags, post = {}, py = own(G, '평양'), back = F.ming && F.pfell && py === 1, late = G.t > (F.ming || 1e9) + 95 * D;
        const goals = [{ key: '부산', w: 12, hold: true }, { key: '한양', w: 14, hold: own(G, '한양') === 2 }, { key: '충주', w: 5, hold: own(G, '충주') === 2 }, { key: '상주', w: 3, hold: own(G, '상주') === 2 }, { key: '대구', w: 4, hold: own(G, '대구') === 2 }];
        if (back) {
          for (const t of [...NORTH, 'kobaya']) post[t] = { go: '한양', stay: true };
          const m = byTag(G, 'lirusong'); if (m && m.inPl < 0 && (near(G, m, '벽제', 9) || near(G, m, '한양', 14))) for (const t of [...NORTH, 'kobaya']) post[t] = { attack: 'lirusong' };
          if (own(G, '행주') === 1 && G.t > 285 * D && !late && !(m && near(G, m, '벽제', 20))) for (const t of ['kuroda', 'ukita', 'kobaya']) post[t] = { go: '행주', assaultK: 12 };
          if (late) for (const t of [...NORTH, 'kobaya']) post[t] = { go: '충주', stay: true };
        } else {
          post.konishi = march(G, 2, ['동래', '밀양', '대구', '상주', '충주', '한양', '개성', '평양'], { assaultK: 12 });
          post.kato = march(G, 2, ['울산', '경주', '영천', '충주', '한양', '개성', '안변', '함흥', '길주'], { assaultK: 18 });
          post.kuroda = march(G, 2, ['김해', '창녕', '성주', '김천', '청주', '한양', '개성', '봉산', '황주', '평양', '해주'], { assaultK: 12 });
          post.yoshinari = march(G, 2, ['김해', '창녕', '성주', '추풍령', '청주', '한양', '철원', '원주'], { assaultK: 5 });
          post.ukita = own(G, '한양') === 2 ? { go: '한양', enter: true, stay: true, firm: true } : march(G, 2, ['대구', '상주', '충주', '한양'], { assaultK: 5 });
          post.kobaya = d < 150 ? march(G, 2, ['창원', '성주', '김천', '영동', '금산'], { assaultK: 4 }) : { go: '개성', stay: true, enter: true };
          if (d > 82 && d < 150 && own(G, '금산') === 2) post.kobaya = { go: '전주', assaultK: 2.5 };
        }
        post.fukushima = { go: late ? '상주' : '충주', stay: true, enter: true }; post.terumoto = d < 40 ? march(G, 2, ['창원', '성주'], {}) : { go: '성주', stay: true };
        if (own(G, '한양') === 2 && G.PL['한양'].sg && !back) for (const t of ['fukushima', 'yoshinari']) post[t] = { go: '한양' }; // 한성이 에워싸이면 가까운 군이 구하러 간다
        post.hidekatsu = { go: '부산', stay: true };
        post.hosokawa = own(G, '진주') === 1 && d < 185 ? { go: '진주', assaultK: 9 } : { go: '김해', stay: true, enter: true };
        return { goals, post, agg: d < 70 ? 1.2 : 0.9, reach: 40, massK: 1.15, siegeDays: 10, strike: 4 };
      },
    },
  });
})();
