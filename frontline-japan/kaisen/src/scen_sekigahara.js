/* ===== scen_sekigahara.js ===== */
'use strict';
/* ============================================================
   1600 세키가하라 전역 (慶長五年)
   기요스에 모인 동군 선봉, 오가키의 서군, 에도의 이에야스, 나카센도의 히데타다,
   그리고 마음이 흔들리는 고바야카와 · 길을 막는 깃카와
   ============================================================ */
(() => {
  const D = 24, A = SIM.AIM;
  const near = (G, a, key, r) => { const p = G.PL[key]; return p && SIM.hyp(a.x - p.x, a.y - p.y) < r; };
  const byTag = (G, t) => G.armies.find(a => !a.dead && (a.tag === t || (a.gens && a.gens.some(g => g.tag === t))));
  const powNear = (G, side, key, r) => { const p = G.PL[key]; let s = 0; for (const a of G.armies) if (!a.dead && a.side === side && a.inPl < 0 && SIM.hyp(a.x - p.x, a.y - p.y) < r) s += SIM.menOf(a); return s; };
  const WAVER = ['kobaya', 'waki'];

  SCEN.push({
    id: 'sk00', map: 'japan', era: 'sen', name: '1600 세키가하라', op: '기요스에서 오가키·세키가하라를 거쳐 오사카까지',
    year: 1600, start: [1600, 9, 21, 6], days: 70, minDay: 5, cmb: 1, sgK: 0.7,
    sides: { 1: { nm: '동군', kj: '東軍', c: '#2c4d78', ink: '#eef2f8' }, 2: { nm: '서군', kj: '西軍', c: '#8b2e2a', ink: '#fbf1e6' } },
    dateNote: '양력. 게이초 5년 음력 8월 14일',
    lunar: [[1600, 9, 8, 8], [1600, 10, 7, 9], [1600, 11, 6, 10]], nengo: [[1600, 1, 1, '게이초 5년']],
    desc: '게이초 5년 (1600) 여름, 우에스기 정벌에 나섰던 도쿠가와 이에야스는 이시다 미쓰나리의 거병 소식을 듣고 오야마에서 군을 돌렸습니다. 후쿠시마 마사노리를 비롯한 동군 선봉 5만이 기요스성에 모였고, 서군은 오가키성을 거점으로 미노를 지킵니다. 후시미성은 이미 떨어졌고, 아노쓰와 단고 다나베는 포위되어 있습니다. 에도의 이에야스는 아직 움직이지 않았고, 히데타다의 3만 8천은 우쓰노미야에서 나카센도로 나설 채비를 합니다.',
    goal: {
      1: '기후성을 떨어뜨리면 이에야스가 에도를 떠납니다. 이에야스 본대가 아카사카에 닿으면 사와야마로 나아가십시오. 노리는 것은 미쓰나리의 목보다 오사카성과 히데요리의 이름입니다. 서군이 길을 막으면 회전으로 깨뜨리십시오. 고바야카와·와키자카는 형세가 동군에 기울면 돌아섭니다. 등 뒤의 우에스기도 잊지 마십시오.',
      2: '오가키와 기후를 발판으로 동군을 미노에서 막고, 할 수 있다면 기요스까지 나아가 동군을 가르십시오. 동쪽에서는 우에스기가 빈 간토를 노릴 수 있습니다. 깃카와 히로이에는 동군과 내통하여 모리 군의 길을 막고, 고바야카와 히데아키는 회전의 형세를 보며 움직입니다. 회전에서 크게 이기면 흔들리던 장수들이 마음을 굳힙니다.' },
    intro: '게이초 5년 8월 14일, 동군 선봉이 기요스성에 들어갔습니다. 이에야스의 출진을 기다리며 기소강 건너 기후성을 노립니다.',
    places: [
      // 동군
      ['에도', 'castle', 1, 4, 10, 120, { cap: 8000 }], ['오야마', 'town', 1, 0, 1, 0, { at: [139.80, 36.31], kj: '小山' }],
      ['우쓰노미야', 'castle', 1, 3, 3, 60], ['오다와라', 'castle', 1, 4, 3, 90], ['하코네', 'pass', 1, 0, 0],
      ['슨푸', 'castle', 1, 3, 3, 60], ['가케가와', 'castle', 1, 2, 2, 40], ['하마마쓰', 'castle', 1, 3, 2, 40], ['요시다', 'castle', 1, 2, 2, 40],
      ['오카자키', 'castle', 1, 3, 3, 50], ['기요스', 'castle', 1, 3, 6, 60, { room: 20000, cap: 6000 }], ['아쓰타', 'town', 1, 0, 1],
      ['쓰', 'castle', 1, 2, 2, 22, { nm: '아노쓰', kj: '安濃津' }], ['마이즈루', 'castle', 1, 2, 2, 70, { nm: '다나베', kj: '田邊', cap: 1200 }],
      ['가나자와', 'castle', 1, 4, 4, 90], ['다이쇼지', 'castle', 1, 2, 1, 30],
      ['고모로', 'castle', 1, 2, 1, 40], ['마쓰모토', 'castle', 1, 3, 2, 50], ['스와', 'castle', 1, 2, 1, 30], ['다카사키', 'castle', 1, 2, 2, 40],
      ['기소후쿠시마', 'pass', 1, 0, 0], ['나카쓰가와', 'town', 1, 0, 1],
      ['야마가타', 'castle', 1, 3, 3, 60], ['하세도', 'castle', 1, 1, 1, 40, { at: [140.27, 38.21], kj: '長谷堂', cap: 1000 }],
      ['센다이', 'castle', 1, 2, 3, 60, { nm: '기타메', kj: '北目' }], ['시로이시', 'castle', 1, 2, 2, 40],
      // 서군
      ['오가키', 'castle', 2, 3, 5, 60, { room: 20000, cap: 5000 }], ['기후', 'castle', 2, 4, 5, 40, { cap: 5000 }], ['이누야마', 'castle', 2, 3, 2, 40, { cap: 1500 }],
      ['구와나', 'castle', 2, 2, 2, 30], ['가메야마', 'castle', 2, 2, 1, 30], ['스즈카 고개', 'pass', 0, 0, 0, 0, { at: [136.33, 34.885], kj: '鈴鹿峠' }],
      ['사와야마', 'castle', 2, 4, 8, 60, { at: [136.272, 35.29], kj: '佐和山', cap: 3000 }], ['다루이', 'town', 2, 0, 1, 0, { at: [136.53, 35.37], kj: '垂井' }],
      ['마쓰오야마', 'pass', 2, 0, 0, 0, { at: [136.462, 35.352], kj: '松尾山', site: 'basin' }],
      ['구사쓰', 'town', 2, 0, 1], ['오쓰', 'castle', 2, 2, 3, 40, { cap: 3000 }], ['후시미', 'castle', 2, 3, 4, 40], ['교토', 'town', 2, 0, 8],
      ['오사카', 'castle', 2, 5, 14, 180, { cap: 25000, big: true }], ['사카이', 'town', 2, 0, 2], ['나라', 'town', 2, 0, 1],
      ['쓰루가', 'castle', 2, 2, 2, 40], ['후쿠이', 'castle', 2, 3, 2, 40, { nm: '기타노쇼', kj: '北ノ庄' }], ['고마쓰', 'castle', 2, 3, 2, 50],
      ['우에다', 'castle', 2, 3, 3, 70, { cap: 2500 }],
      ['아이즈와카마쓰', 'castle', 2, 4, 6, 120], ['요네자와', 'castle', 2, 3, 3, 60], ['후쿠시마', 'castle', 2, 2, 2, 40], ['시라카와', 'castle', 2, 2, 2, 40],
      // 가운데
      ['세키가하라', 'pass', 0, 0, 2, 0, { kj: '關ヶ原', site: 'basin' }], ['아카사카', 'town', 0, 0, 1, 0, { at: [136.575, 35.385], kj: '赤坂' }],
    ],
    // 군세 안의 부장 [이름, 통솔, 문장]: 편성에서 따로 떼어 지휘를 맡길 수 있다
    subs: {
      ieyasu: [['혼다 다다카쓰', 5, '本'], ['이이 나오타카', 3, '直']], hidetada: [['사카키바라 야스마사', 4, '榊'], ['혼다 마사노부', 3, '正']],
      fuku: [['호소카와 다다오키', 4, '細'], ['가토 요시아키', 3, '加']], ikeda: [['아사노 요시나가', 3, '浅']], kuroda: [['다나카 요시마사', 3, '田'], ['도도 다카토라', 4, '藤']],
      ii: [['마쓰다이라 다다요시', 3, '松']], kyogoku: [['데라자와 히로타카', 2, '寺'], ['쓰쓰이 사다쓰구', 2, '筒'], ['이코마 가즈마사', 2, '駒']], date: [['가타쿠라 가게쓰나', 4, '片']],
      ishida: [['시마 사콘', 4, '左'], ['가모 사토이에', 3, '蒲']], ukita: [['아카시 다케노리', 4, '明']], shimazu: [['시마즈 도요히사', 4, '豊']],
      otani: [['도다 가쓰시게', 3, '戸'], ['히라쓰카 다메히로', 3, '平'], ['오타니 요시하루', 2, '谷']], waki: [['구쓰키 모토쓰나', 2, '朽'], ['오가와 스케타다', 2, '川'], ['아카자 나오야스', 2, '赤']],
      kobaya: [['이나바 마사나리', 3, '稲'], ['히라오카 요리카쓰', 3, '岡']], chosokabe: [['나쓰카 마사이에', 2, '長'], ['안코쿠지 에케이', 2, '安']],
      tachibana: [['모리 모토야스', 3, '元'], ['쓰쿠시 히로카도', 2, '筑']], sanada: [['사나다 노부시게', 5, '信']],
    },
    armies: [
      // ---------- 동군 ----------
      { side: 1, tag: 'ieyasu', nm: '도쿠가와 본대', ldr: '도쿠가와 이에야스', mon: '葵', sk: 5, men: 30000, mix: 'senC', q: 1.1, at: '에도', hq: true,
        lock: { cond: G => G.flags.gifu || G.t >= 16 * D, why: '기후성이 떨어지거나 10월 7일 (음력 9월 1일)이 되면 에도를 나섭니다' } },
      { side: 1, tag: 'hidetada', nm: '히데타다 군', ldr: '도쿠가와 히데타다', mon: '葵', sk: 2, men: 38000, mix: 'senC', q: 1.0, at: '우쓰노미야', lock: { until: 9 * D, why: '9월 30일 (음력 8월 23일) 우쓰노미야를 떠납니다' } },
      { side: 1, tag: 'yuki', nm: '유키 군', ldr: '유키 히데야스', mon: '結', sk: 3, men: 10000, q: 1.0, at: '우쓰노미야' },
      { side: 1, tag: 'fuku', nm: '후쿠시마 군', ldr: '후쿠시마 마사노리', mon: '福', sk: 4, men: 14000, q: 1.05, at: '기요스', note: '후쿠시마 · 호소카와 다다오키 · 가토 요시아키' },
      { side: 1, tag: 'ikeda', nm: '이케다 군', ldr: '이케다 데루마사', mon: '池', sk: 4, men: 11000, q: 1.0, at: '기요스', note: '이케다 · 아사노 요시나가' },
      { side: 1, tag: 'kuroda', nm: '구로다 군', ldr: '구로다 나가마사', mon: '黒', sk: 4, men: 10900, mix: 'senG', q: 1.05, at: '기요스', note: '구로다 · 다나카 요시마사 · 도도 다카토라' },
      { side: 1, tag: 'ii', nm: '이이 군', ldr: '이이 나오마사', mon: '井', sk: 5, men: 7100, mix: 'senC', q: 1.2, at: '기요스', note: '이이의 붉은 갑옷 · 혼다 다다카쓰 · 마쓰다이라 다다요시' },
      { side: 1, tag: 'kyogoku', nm: '교고쿠 군', ldr: '교고쿠 다카토모', mon: '京', sk: 3, men: 10000, q: 0.95, at: '기요스', note: '교고쿠 · 데라자와 · 쓰쓰이 · 이코마' },
      { side: 1, tag: 'yamauchi', nm: '야마우치 군', ldr: '야마우치 가즈토요', mon: '山', sk: 3, men: 4000, q: 0.95, at: '오카자키' },
      { side: 1, tag: 'tomita', nm: '아노쓰 수비대', ldr: '도미타 노부타카', mon: '富', sk: 3, men: 1700, q: 1.05, at: '쓰', inPl: true, gar: true },
      { side: 1, tag: 'yusai', nm: '다나베 수비대', ldr: '호소카와 유사이', mon: '細', sk: 4, men: 500, q: 1.2, at: '마이즈루', inPl: true, gar: true },
      { side: 1, tag: 'edo', nm: '에도 루스이', ldr: '도쿠가와 가신단', mon: '葵', sk: 2, men: 3000, q: 0.9, at: '에도', inPl: true, gar: true, fixed: true },
      { side: 1, tag: 'maeda', nm: '마에다 군', ldr: '마에다 도시나가', mon: '前', sk: 3, men: 25000, q: 0.95, at: '가나자와' },
      { side: 1, tag: 'date', nm: '다테 군', ldr: '다테 마사무네', mon: '伊', sk: 4, men: 10000, mix: 'senG', q: 1.05, at: '센다이' },
      { side: 1, tag: 'mogami', nm: '모가미 군', ldr: '모가미 요시아키', mon: '最', sk: 3, men: 6000, q: 1.0, at: '야마가타' },
      { side: 1, tag: 'hasedo', nm: '하세도 수비대', ldr: '시가 다마노부', mon: '志', sk: 4, men: 1000, q: 1.15, at: '하세도', inPl: true, gar: true },
      // ---------- 서군 ----------
      { side: 2, tag: 'ishida', nm: '이시다 군', ldr: '이시다 미쓰나리', mon: '石', sk: 3, men: 6900, mix: 'senG', q: 1.05, at: '오가키', hq: true, note: '시마 사콘 · 가모 사토이에' },
      { side: 2, tag: 'ukita', nm: '우키타 군', ldr: '우키타 히데이에', mon: '宇', sk: 3, men: 17000, q: 1.0, at: '사와야마' },
      { side: 2, tag: 'konishi', nm: '고니시 군', ldr: '고니시 유키나가', mon: '小', sk: 3, men: 4000, q: 0.95, at: '오가키' },
      { side: 2, tag: 'shimazu', nm: '시마즈 군', ldr: '시마즈 요시히로', mon: '島', sk: 5, men: 1500, mix: 'senG', q: 1.35, at: '오가키' },
      { side: 2, tag: 'ogaki', nm: '오가키 수비대', ldr: '후쿠하라 나가타카', mon: '福', sk: 3, men: 4000, q: 0.95, at: '오가키', inPl: true, gar: true },
      { side: 2, tag: 'oda', nm: '기후 수비대', ldr: '오다 히데노부', mon: '織', sk: 2, men: 6500, q: 0.9, at: '기후', inPl: true, gar: true },
      { side: 2, tag: 'inuyama', nm: '이누야마 수비대', ldr: '이시카와 사다키요', mon: '犬', sk: 2, men: 1700, q: 0.85, at: '이누야마', inPl: true, gar: true },
      { side: 2, tag: 'kuwana', nm: '구와나 수비대', ldr: '우지이에 유키히로', mon: '氏', sk: 2, men: 1200, q: 0.85, at: '구와나', inPl: true, gar: true },
      { side: 2, tag: 'sawa', nm: '사와야마 수비대', ldr: '이시다 마사즈미', mon: '石', sk: 3, men: 2800, q: 0.95, at: '사와야마', inPl: true, gar: true },
      { side: 2, tag: 'fushimi', nm: '후시미 수비대', ldr: '서군 재번병', mon: '伏', sk: 2, men: 1500, q: 0.85, at: '후시미', inPl: true, gar: true },
      { side: 2, tag: 'otani', nm: '오타니 군', ldr: '오타니 요시쓰구', mon: '大', sk: 5, men: 3500, q: 1.15, at: '쓰루가', note: '도다 가쓰시게 · 히라쓰카 다메히로 · 오타니 요시하루' },
      { side: 2, tag: 'waki', nm: '와키자카 등 네 장수', ldr: '와키자카 야스하루', mon: '脇', sk: 3, men: 4200, q: 0.95, at: '쓰루가', waver: { to: 1, k: 0.5 }, truce: 1, note: '와키자카 · 구쓰키 · 오가와 · 아카자' },
      { side: 2, tag: 'kobaya', nm: '고바야카와 군', ldr: '고바야카와 히데아키', mon: '違', sk: 2, men: 15600, q: 1.0, at: '구사쓰', waver: { to: 1, k: 0.6 }, truce: 1 },
      { side: 2, tag: 'mori', nm: '모리 히데모토 군', ldr: '모리 히데모토', mon: '毛', sk: 3, men: 16000, q: 1.0, at: [136.50, 34.74] },
      { side: 2, tag: 'chosokabe', nm: '조소카베 등 군', ldr: '조소카베 모리치카', mon: '長', sk: 3, men: 9900, q: 0.95, at: [136.48, 34.76], note: '조소카베 · 나쓰카 마사이에 · 안코쿠지 에케이' },
      { side: 2, tag: 'kikkawa', nm: '깃카와 군', ldr: '깃카와 히로이에', mon: '吉', sk: 3, men: 3000, q: 1.0, at: [136.50, 34.75], passive: true, truce: 1, note: '동군과 몰래 내통' },
      { side: 2, tag: 'tachibana', nm: '다치바나 군', ldr: '다치바나 무네시게', mon: '立', sk: 5, men: 15000, q: 1.15, at: '교토', note: '다치바나 · 모리 모토야스 · 쓰쿠시 히로카도' },
      { side: 2, tag: 'onogi', nm: '오노기 군', ldr: '오노기 시게카쓰', mon: '野', sk: 2, men: 15000, q: 0.85, at: [135.37, 35.43] },
      { side: 2, tag: 'terumoto', nm: '모리 데루모토 군', ldr: '모리 데루모토', mon: '毛', sk: 2, men: 25000, q: 0.95, at: '오사카', inPl: true, lock: { cond: G => G.flags.terumoto, why: '오사카성을 떠나지 않습니다 (서군이 크게 이기거나 동군이 오사카에 다가오면 출진)' } },
      { side: 2, tag: 'kyogokuT', nm: '오쓰 수비대', ldr: '교고쿠 다카쓰구', mon: '京', sk: 3, men: 3000, q: 0.95, at: '오쓰', inPl: true, gar: true },
      { side: 2, tag: 'sanada', nm: '사나다 군', ldr: '사나다 마사유키', mon: '六', sk: 5, men: 2500, q: 1.3, at: '우에다', inPl: true, gar: true, note: '사나다 노부시게 (유키무라)' },
      { side: 2, tag: 'uesugi', nm: '우에스기 본대', ldr: '우에스기 가게카쓰', mon: '上', sk: 3, men: 15000, q: 1.05, at: '아이즈와카마쓰' },
      { side: 2, tag: 'naoe', nm: '나오에 군', ldr: '나오에 가네쓰구', mon: '愛', sk: 4, men: 20000, q: 1.0, at: '요네자와' },
      { side: 2, tag: 'honjo', nm: '후쿠시마성 수비대', ldr: '혼조 시게나가', mon: '本', sk: 4, men: 3000, q: 1.05, at: '후쿠시마', inPl: true, gar: true },
      { side: 2, tag: 'niwa', nm: '니와 군', ldr: '니와 나가시게', mon: '丹', sk: 4, men: 3000, q: 1.05, at: '고마쓰', inPl: true, gar: true },
      { side: 2, tag: 'aoki', nm: '기타노쇼 수비대', ldr: '아오키 가즈노리', mon: '青', sk: 2, men: 2000, q: 0.85, at: '후쿠이', inPl: true, gar: true },
    ],
    init: G => {
      // 아노쓰·다나베는 이미 포위되어 있다
      const m = byTag(G, 'onogi'), p = G.PL['다나베']; if (m && p) { SIM.order(G, m, p.v); }
      for (const t of ['tomita', 'yusai', 'edo', 'hasedo', 'ogaki', 'oda', 'inuyama', 'kuwana', 'sawa', 'fushimi', 'kyogokuT', 'sanada', 'honjo', 'niwa', 'aoki']) { const a = byTag(G, t); if (a) a.gar = true; }
    },
    events: [
      { id: 'kyogoku', at: 18 * D + 4, side: 1, msg: '{D}: 오쓰성의 교고쿠 다카쓰구가 서군을 버리고 동군으로 돌아섰습니다. 오쓰성이 문을 닫아겁니다.',
        run: G => { const p = G.PL['오쓰'], a = byTag(G, 'kyogokuT'); if (p) p.side = 1; if (a) { a.side = 1; a.gar = true; } } },
      { id: 'tanabe2', when: G => G.t >= 28 * D && G.PL['다나베'].side === 1 && !!G.PL['다나베'].sg, msg: '{D}: 칙명으로 다나베성이 화의를 맺고 성문을 엽니다. 호소카와 유사이는 성을 떠납니다.',
        run: G => { const p = G.PL['다나베'], a = byTag(G, 'yusai'); if (a) { a.dead = true; a.units = {}; } SIM.capture(G, p, 2, '칙명 화의'); } },
      { id: 'moriBlock', when: G => { const m = byTag(G, 'mori'); return G.t >= 12 * D && (!m || near(G, m, '다루이', 12) || G.t >= 26 * D); }, side: 1,
        msg: '깃카와 히로이에가 은밀히 동군과 맺은 약속대로 난구산 앞을 막아섭니다. 모리 히데모토와 그 뒤의 조소카베·나쓰카·안코쿠지는 움직이지 못합니다.',
        run: G => { G.flags.moriBlock = true; for (const t of ['mori', 'chosokabe']) { const a = byTag(G, t); if (a && !G.flags.westWon) { a.passive = true; a.truce = 1; } } } },
    ],
    // 세키가하라로: 이에야스 본대가 아카사카에 닿으면 서군 AI는 밤사이 오가키를 나와 세키가하라에 진을 친다
    tick: G => {
      const F = G.flags, h = SIM.hourOf(G);
      if (!F.gifu && G.PL['기후'].side === 1) {
        F.gifu = true; SIM.say(G, '기후성 함락: 오다 히데노부가 항복했습니다. 소식을 들은 이에야스가 에도를 나설 채비를 합니다. 이누야마성도 동군에 성을 내줍니다.', { kind: 'event', big: true });
        const p = G.PL['이누야마'], a = byTag(G, 'inuyama'); if (p && p.side === 2) { p.side = 1; if (a) a.side = 1; }
      }
      const ie = byTag(G, 'ieyasu');
      if (!F.ieAka && ie && near(G, ie, '아카사카', 14)) { F.ieAka = true; F.ieAkaT = G.t; SIM.say(G, '이에야스 본대가 아카사카 오카야마에 본진을 쳤습니다.', { kind: 'event', big: true, side: 1 }); }
      if (!F.westSeki && G.player !== 2 && (F.ieAka || G.t >= 31 * D) && G.t >= 18 * D && (h >= 18 || h < 3)) {
        F.westSeki = true; SIM.say(G, '서군 주력이 밤비 속에 오가키성을 나와 세키가하라로 향합니다. 나카센도를 막고 동군을 맞을 셈입니다.', { kind: 'event', big: true, side: 2 });
      }
      if (!F.terumoto) {
        const osaka = G.PL['오사카']; let close = false; for (const a of G.armies) if (!a.dead && a.side === 1 && SIM.hyp(a.x - osaka.x, a.y - osaka.y) < 35) close = true;
        if (close || F.westWon) { F.terumoto = true; SIM.say(G, '모리 데루모토가 히데요리를 받들고 오사카성에서 출진할 뜻을 밝힙니다.', { kind: 'event', big: true, side: 2 }); }
      }
      // 사와야마가 떨어지고 서군이 크게 졌다면, 데루모토는 오사카성을 내놓는다
      if (F.osakaT && G.t >= F.osakaT && !F.osakaDone && G.PL['오사카'].side === 2) {
        F.osakaDone = true; const t = byTag(G, 'terumoto');
        if (t && !F.terumoto && G.sides[2].will < 65) { t.dead = true; t.units = {}; SIM.capture(G, G.PL['오사카'], 1, '모리 데루모토 퇴성'); SIM.say(G, '모리 데루모토가 영지를 지키는 대가로 오사카성 니시노마루를 이에야스에게 넘겼습니다.', { kind: 'event', big: true }); }
      }
    },
    onCapture: (G, p, old) => {
      if (p.key === '사와야마' && p.side === 1 && !G.flags.osakaT) G.flags.osakaT = G.t + 72;
    },
    onDestroy: (G, a) => {
      if (a.tag === 'ishida') { G.sides[2].adj -= 18; SIM.say(G, '이시다 미쓰나리가 이부키산으로 달아나다 붙잡혔습니다.', { kind: 'event', big: true }); }
      if (a.tag === 'ukita' || a.tag === 'otani' || a.tag === 'konishi') G.sides[2].adj -= 6;
      if (a.tag === 'hidetada') G.sides[1].adj -= 20;
      if (a.tag === 'ieyasu') G.flags.ieDead = true;
    },
    // 내통: 가까운 큰 회전에서 형세가 동군에 기울면 돌아선다
    onBattleHour: (G, B, P) => {
      if (B.s[1].men0 < 8000 || B.s[2].men0 < 8000 || B.hrs < 2) return;
      const ieyasu = SIM.inBattle(G, B, 1).some(a => a.tag === 'ieyasu');
      for (const t of WAVER) {
        const w = byTag(G, t); if (!w || !w.waver || w.side !== 2) continue;
        if (SIM.hyp(w.x - B.x, w.y - B.y) > 10) continue;
        const R = P[0] / Math.max(1, P[1]);
        // 동군이 확실히 우세할 때만 돌아선다. 서군이 밀어붙이는 동안은 지켜본다
        const p = Math.min(0.8, w.waver.k * (R - 0.85) + (ieyasu && R > 0.9 ? 0.1 : 0) + (G.flags.defected && R > 0.7 ? 0.3 : 0));
        if (p > 0 && G.rng() < p) {
          w.side = 1; w.waver = null; w.truce = 0; w.passive = false; w.mor = Math.max(w.mor, 85); w.tag = t; G.flags.defected = true;
          for (const a of SIM.inBattle(G, B, 2)) a.mor = Math.max(0, a.mor - 14);
          G.sides[2].adj -= 8; G.sides[1].adj += 4;
          SIM.joinBattle(G, B, w);
          SIM.say(G, `${w.ldr}가 서군을 배신했습니다! ${w.nm} ${Math.round(SIM.menOf(w)).toLocaleString()}명이 산을 내려와 서군의 옆구리를 칩니다.`, { kind: 'event', big: true, x: w.x, y: w.y });
          B.log.push({ t: G.t, msg: `${w.ldr} 배신` });
        }
      }
    },
    // 서군 지휘: 흔들리는 장수에게 사자를 보낸다 (하루 한 번)
    waverInfo: (G, w) => {
      if (!w.waver || w.side !== 2) return null;
      let e = 0, f = 0; for (const a of G.armies) if (!a.dead && a.inPl < 0 && a.st !== 'rout' && a !== w && SIM.hyp(a.x - w.x, a.y - w.y) < 25) { if (a.side === 1) e += SIM.strength(G, a); else if (!a.waver && !a.passive) f += SIM.strength(G, a); }
      const R = e / Math.max(1, f);
      const risk = !e ? '낮음 (근처에 동군이 없음)' : R < 0.85 ? `낮음 (근처 동군 전력이 서군의 ${R.toFixed(1)}배)` : R < 1.3 ? `보통 (동군 ${R.toFixed(1)}배)` : `높음 (동군 ${R.toFixed(1)}배)`;
      return `${w.ldr}은(는) 동군과 몰래 통하고 있습니다. 10km 안에서 큰 회전이 벌어지고 동군 전력이 서군의 0.85배를 넘으면 돌아설 수 있습니다. 배신 위험: ${risk}. 서군이 큰 회전에서 이기거나 [설득]에 성공하면 명령을 따릅니다.`;
    },
    persuade: (G, w) => {
      if (!w.waver || w.side !== 2) return { ok: false, msg: '설득할 까닭이 없습니다' };
      const key = 'pers_' + w.tag, last = G.flags[key];
      if (last != null && G.t - last < 24) return { ok: false, msg: `사자가 아직 돌아오지 않았습니다 (${24 - (G.t - last)}시간 뒤 다시)` };
      G.flags[key] = G.t;
      const dw = G.sides[2].will - G.sides[1].will;
      const p = SIM.clamp(0.22 + 0.004 * dw + (G.flags.gifu ? -0.06 : 0.04) + (G.flags.ieAka ? -0.06 : 0) - 0.3 * (w.waver.k - 0.5) + (G.PL['오쓰'] && G.PL['오쓰'].side === 2 ? 0.04 : 0), 0.05, 0.6);
      if (G.rng() < p) {
        w.waver = null; w.truce = 0; w.passive = false; w.lock = null; w.mor = Math.max(w.mor, 75);
        SIM.say(G, `${w.ldr}가 미쓰나리의 사자를 맞아 서약서를 썼습니다. ${w.nm}이(가) 서군의 명령을 따릅니다.`, { kind: 'event', side: 2, big: true, x: w.x, y: w.y });
        return { ok: true, msg: '설득에 성공했습니다' };
      }
      w.waver.k = Math.min(1, w.waver.k + 0.04);
      return { ok: false, msg: `${w.ldr}은(는) 확답을 피했습니다 (성공 확률 약 ${Math.round(p * 100)}%). 의심을 사서 조금 더 흔들립니다.` };
    },
    onBattleEnd: (G, B) => {
      if (B.winner === 1 && B.s[2].men0 >= 15000) G.flags.westBroken = true;
      if (B.winner === 2 && (B.shock || 0) >= 6 && B.s[1].men0 >= 8000) {
        G.flags.westWon = true;
        for (const t of [...WAVER, 'mori', 'chosokabe']) {
          const w = byTag(G, t); if (!w || w.side !== 2 || (!w.waver && !w.passive)) continue;
          w.waver = null; w.truce = 0; w.passive = false;
          SIM.say(G, `${B.nm}의 승리에 ${w.ldr}가 마음을 굳히고 서군의 명령을 따릅니다.`, { kind: 'event', side: 2 });
        }
      }
    },
    aims: {
      1: [
        { nm: '사와야마를 지나 오사카를 받는다', why: '이에야스가 바란 것은 오사카성에 있는 히데요리의 이름이었습니다. 사와야마는 미쓰나리의 거성이자 오사카로 가는 문입니다.', need: [A.own(['사와야마', '오사카'])], win: '사와야마와 오사카가 동군의 손에 들어왔습니다. 천하의 형세는 도쿠가와로 기울었습니다.' },
        { nm: '서군을 깨뜨리고 도읍에 든다', why: '들에서 주력을 잃으면 서군은 이름만 남습니다. 교토에 들어 조정과 다이묘를 살피면 오사카의 데루모토는 영지를 걱정하게 됩니다.', need: [A.flag('westBroken', '서군의 주력을 큰 회전에서 깨뜨린다'), A.own(['사와야마', '교토'])], hold: 5, win: '이에야스가 도읍에 들었습니다. 모리 데루모토는 영지를 지키는 대가로 오사카성을 비웠습니다.' },
        { nm: '형세를 쥔 채 해를 넘긴다', out: true, win: '기한이 다 되었습니다. 동군이 미노와 오미를 쥐었고, 서군의 다이묘들은 저마다 이에야스에게 사자를 보냅니다.' },
      ],
      2: [
        { nm: '이에야스를 꺾는다', why: '동군은 이에야스 한 사람을 보고 모였습니다.', need: [A.flag('ieDead', '도쿠가와 이에야스를 벤다')], win: '도쿠가와 이에야스가 쓰러졌습니다. 동군은 모일 까닭을 잃었습니다.' },
        { nm: '오와리에서 동군을 가른다', why: '미쓰나리가 처음 그린 그림은 기후와 오가키를 발판으로 오와리에 나아가, 동쪽에서 돌아오는 이에야스를 미카와와 오와리의 경계에서 맞는 것이었습니다.', need: [A.own(['기후', '오가키', '기요스'])], hold: 10, win: '기요스가 서군의 손에 들어갔습니다. 도카이도가 끊긴 동군의 다이묘들은 제 영지로 돌아가기 시작합니다.' },
        { nm: '빈 간토를 친다', why: '이에야스가 서쪽으로 가면 등 뒤에는 아이즈의 우에스기가 남습니다. 미쓰나리와 나오에가 기댄 것도 이 협공이었습니다.', need: [A.own(['에도', '우쓰노미야'], 1)], hold: 4, win: '우에스기의 깃발이 간토에 섰습니다. 본거지를 잃게 된 이에야스가 군을 돌립니다.' },
        { nm: '미노와 오미에서 막아 낸다', why: '히데요리를 받든 쪽은 서군입니다. 해를 넘기면 서쪽의 다이묘와 동쪽의 우에스기가 움직일 시간이 생깁니다.', end: true, need: [A.own(['오사카']), { e: (G, s) => { const a = ['사와야마', '오가키'].every(k => G.PL[k].side === s), b = G.sides[2].will > G.sides[1].will + 10; return { t: '사와야마와 오가키를 쥐거나, 전의가 상대보다 10 넘게 높다', ok: a || b }; } }], win: '해가 바뀌도록 동군은 미노를 넘지 못했습니다. 서군의 판정승입니다.' },
      ],
    },
    ai: {
      1: G => {
        const F = G.flags, d = G.t / D, post = {};
        const goals = [{ key: '기요스', w: 6, hold: true }, { key: '에도', w: 4, hold: true }, { key: '오카자키', w: 2, hold: true }];
        const van = ['fuku', 'ikeda', 'kuroda', 'ii', 'kyogoku', 'yamauchi'];
        if (!F.gifu) { goals.push({ key: '기후', w: 14 }, { key: '이누야마', w: 3 }); }
        else if (!F.ieAka || G.t < F.ieAkaT + 22) { for (const t of van) post[t] = { go: '아카사카', stay: true }; if (F.ieAka) post.ieyasu = { go: '아카사카', stay: true }; }
        else {
          const ish = byTag(G, 'ishida');
          const seki = ish && near(G, ish, '세키가하라', 8) && powNear(G, 2, '세키가하라', 9) > 15000;
          if (seki) for (const t of [...van, 'ieyasu']) post[t] = { attack: 'ishida' };
          goals.push({ key: '사와야마', w: 12 }, { key: '오가키', w: 6 }, { key: '오사카', w: 14 }, { key: '교토', w: 7 }, { key: '후시미', w: 3 }, { key: '구와나', w: 2 });
        }
        if (F.gifu && !F.ieAka) post.ieyasu = { go: '아카사카', fm: true, stay: true };
        // 히데타다: 우에다에서 사나다에게 붙잡힌다
        post.hidetada = d < 24 ? { go: '우에다', assaultK: 7 } : { go: '아카사카', fm: true };
        post.yuki = { go: '우쓰노미야', stay: true };
        post.maeda = d < 12 ? { go: '가나자와', stay: true } : { go: '고마쓰', assaultK: 5 };
        post.date = { go: '시로이시', stay: true };
        post.mogami = { go: '야마가타', stay: true, enter: true };
        if (F.ieAka && !byTag(G, 'ishida')) goals.push({ key: '오사카', w: 16 });
        return { goals, post, agg: 1, reach: 40, massK: 1.2, siegeDays: 8 };
      },
      2: G => {
        const F = G.flags, d = G.t / D, post = {};
        const goals = [{ key: '오가키', w: 8, hold: true }, { key: '기후', w: 6, hold: true }, { key: '사와야마', w: 8, hold: true }, { key: '오사카', w: 10, hold: true }, { key: '교토', w: 4, hold: true }];
        if (G.PL['아노쓰'].side === 1) goals.push({ key: '아노쓰', w: 4 });
        const main = ['ishida', 'ukita', 'konishi', 'shimazu'];
        if (F.westBroken) { post.ishida = { go: '사와야마', enter: true }; post.shimazu = { go: '오사카', enter: true }; post.ukita = { go: '오사카', enter: true }; post.konishi = { go: '사와야마', enter: true }; post.otani = { go: '사와야마', enter: true }; }
        else if (F.westSeki) { for (const t of main) post[t] = { go: '세키가하라', stay: true }; post.kobaya = { go: '마쓰오야마', stay: true }; post.otani = { go: '세키가하라', stay: true }; }
        else {
          post.kobaya = d < 20 ? { go: '구사쓰', stay: true } : { go: '마쓰오야마', stay: true };
          post.otani = d < 14 ? { go: '쓰루가', stay: true } : { go: '사와야마', enter: true };
          for (const t of main) post[t] = { go: '오가키', enter: true };
        }
        post.waki = { follow: 'otani' };
        if (!F.moriBlock) { post.mori = { go: '아노쓰', assaultK: 3 }; post.chosokabe = { go: '아노쓰', assaultK: 3 }; post.kikkawa = { follow: 'mori' }; }
        else { post.mori = { go: '다루이', stay: true }; post.chosokabe = { go: '다루이', stay: true }; post.kikkawa = { go: '다루이', stay: true }; }
        if (G.PL['아노쓰'].side === 2 && !F.moriBlock) { post.mori = { go: '다루이', stay: true }; post.chosokabe = { go: '다루이', stay: true }; }
        post.tachibana = G.PL['오쓰'].side === 1 ? { go: '오쓰', assaultK: 2.5 } : { go: '교토', stay: true };
        post.onogi = G.PL['다나베'].side === 1 ? { go: '다나베', assaultK: 60 } : { go: '교토' };
        post.naoe = d < 23 ? { go: '요네자와', stay: true } : { go: '하세도', assaultK: 12 };
        post.uesugi = { go: '아이즈와카마쓰', stay: true };
        if (F.westWon) goals.push({ key: '기요스', w: 8 }, { key: '오카자키', w: 3 });
        return { goals, post, agg: 0.6, reach: 30, massK: 1.4, siegeDays: 14, fear: 1.6 };
      },
    },
  });
})();
