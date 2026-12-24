/* ===== scen_odawara.js ===== */
'use strict';
/* ============================================================
   1590 오다와라 정벌 (天正十八年)
   간토의 성을 하나씩 지우는 20만의 군세와, 성하 마을까지 두른 오다와라의 긴 담
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, J } = SIM.H, A = SIM.AIM;
  const BR = ['야마나카', '니라야마', '시모다', '마쓰이다', '미노와', '하치가타', '오시', '이와쓰키', '에도', '하치오지성', '다마나와', '가와고에', '다테바야시'];
  const nBr = G => held(G, 1, BR);
  SCEN.push({
    id: 'od90', map: 'japan', xr: true, era: 'sen', name: '1590 오다와라', op: '미시마에서 하코네를 넘어, 우스이에서 간토 벌로',
    year: 1590, start: [1590, 5, 1, 6], days: 105, minDay: 20, cmb: 1, sgK: 0.75, grit: { 2: 0.6 },
    sides: { 1: { nm: '도요토미군', kj: '豊臣方', c: '#9a7b2c', ink: '#fdf6e2' }, 2: { nm: '호조군', kj: '北條方', c: '#2f4a6b', ink: '#edf2f8' } },
    dateNote: '그레고리력 환산. 덴쇼 18년 음력 3월 27일',
    lunar: [[1590, 4, 5, 3], [1590, 5, 4, 4], [1590, 6, 2, 5], [1590, 7, 2, 6], [1590, 7, 31, 7], [1590, 8, 30, 8]], nengo: [[1590, 1, 1, '덴쇼 18년']],
    desc: '덴쇼 18년 (1590) 봄, 간파쿠 도요토미 히데요시가 온 나라의 다이묘를 불러 모아 간토의 호조를 칩니다. 본대는 도카이도로 미시마에 모였고, 마에다·우에스기·사나다의 북국 군세는 우스이 고개를 넘습니다. 다섯 대에 걸쳐 간토를 다스려 온 호조는 하코네의 야마나카성에서 길을 막고, 성하 마을까지 담으로 두른 오다와라에 군세를 모아 상대가 지치기를 기다립니다.',
    goal: {
      1: '하코네를 넘어 오다와라를 에워싸고, 갈래를 나누어 간토의 지성들을 빼앗으십시오. 지성이 하나 떨어질 때마다 오다와라성 안이 흔들립니다. 성벽을 오르기보다 구원이 없다는 것을 보여 항복을 받는 싸움입니다. 큰 군세일수록 병량이 문제이니 배가 닿는 포구를 지키십시오.',
      2: '들에서 맞붙으면 이길 수 없습니다. 바라는 것은 이기는 것이 아니라 히데요시가 화친을 청하게 하는 것입니다. 하코네의 산성에서 시간을 벌고, 지성을 지키고, 틈이 나면 누마즈와 미시마의 병량을 노리십시오.' },
    intro: '덴쇼 18년 3월 27일, 히데요시가 누마즈에 이르렀습니다. 산 위 야마나카성에서 연기가 오릅니다.',
    places: [
      ['누마즈', 'castle', 1, 2, 4, 200, { room: 60000, out: 1 }], ['미시마', 'town', 1, 0, 2], ['슨푸', 'castle', 1, 3, 4, 200], ['시미즈', 'port', 1, 0, 2, 0, { at: [138.490, 35.015], kj: '淸水' }], ['우에다', 'castle', 1, 3, 2, 120], ['고모로', 'castle', 1, 2, 1, 120], ['고후', 'castle', 1, 3, 2, 120],
      ['야마나카', 'castle', 2, 3, 4, 40, { at: [138.989, 35.156], kj: '山中', cap: 5000, steep: 0.35, note: '장지문살 모양의 해자' }], ['니라야마', 'castle', 2, 3, 3, 120, { at: [138.952, 35.052], kj: '韮山', cap: 4000, steep: 1.2 }], ['시모다', 'castle', 2, 2, 2, 70, { at: [138.945, 34.680], kj: '下田', cap: 1000, steep: 0.7 }], ['하코네', 'pass', 2, 0, 2],
      ['오다와라', 'castle', 2, 5, 16, 260, { big: true, cap: 60000, room: 70000, steep: 0.6, note: '성하 마을까지 두른 9km의 담' }], ['이시가키산', 'pass', 0, 0, 2, 0, { at: [139.128, 35.235], kj: '石垣山', site: 'hills' }], ['사카와', 'town', 2, 0, 1, 0, { at: [139.215, 35.279], kj: '酒匂' }],
      ['다마나와', 'castle', 2, 2, 2, 60, { at: [139.518, 35.360], kj: '玉繩', cap: 1500, steep: 0.3 }], ['에도', 'castle', 2, 2, 3, 60, { cap: 1500 }], ['하치오지성', 'castle', 2, 3, 3, 70, { at: [139.253, 35.653], kj: '八王子', cap: 3000, steep: 0.7 }], ['가와고에', 'castle', 2, 3, 3, 90, { cap: 3000 }],
      ['이와쓰키', 'castle', 2, 3, 3, 70, { at: [139.713, 35.950], kj: '岩槻', cap: 2000, steep: 0.2 }], ['오시', 'castle', 2, 3, 3, 150, { at: [139.455, 36.137], kj: '忍', cap: 3000, steep: 1.6, note: '늪 속에 뜬 성' }], ['하치가타', 'castle', 2, 3, 3, 90, { at: [139.205, 36.112], kj: '鉢形', cap: 3500, steep: 0.7 }],
      ['마쓰이다', 'castle', 2, 3, 3, 45, { at: [138.800, 36.313], kj: '松井田', cap: 2500, steep: 0.8 }], ['미노와', 'castle', 2, 2, 2, 60, { at: [138.951, 36.405], kj: '箕輪', cap: 1500 }], ['다테바야시', 'castle', 2, 2, 2, 60, { cap: 1500, steep: 0.6 }], ['다카사키', 'town', 2, 0, 1], ['우쓰노미야', 'castle', 1, 3, 2, 120],
    ],
    subs: {
      hideyoshi: [['구로다 간베에', 4, '黒'], ['가토 기요마사', 4, '加'], ['아사노 나가마사', 3, '浅']], hidetsugu: [['나카무라 가즈우지', 3, '中'], ['야마우치 가즈토요', 3, '山'], ['호리 히데마사', 4, '堀'], ['다나카 요시마사', 3, '田']],
      ieyasu: [['혼다 다다카쓰', 5, '本'], ['이이 나오마사', 4, '井'], ['사카키바라 야스마사', 4, '榊']], nobukatsu: [['가모 우지사토', 4, '蒲'], ['후쿠시마 마사노리', 4, '福'], ['하치스카 이에마사', 3, '蜂'], ['호소카와 다다오키', 4, '細']],
      ukita: [['이시다 미쓰나리', 3, '石'], ['오타니 요시쓰구', 4, '大']], maeda: [['마에다 도시나가', 3, '長']], uesugi: [['나오에 가네쓰구', 4, '直']], sanada: [['사나다 노부유키', 4, '信']],
      ujinao: [['호조 우지마사', 3, '北'], ['호조 우지테루', 4, '照'], ['마쓰다 노리히데', 2, '松'], ['나리타 우지나가', 2, '成']], yamaR: [['호조 우지카쓰', 3, '勝'], ['마미야 야스토시', 3, '間']],
    },
    armies: [
      { side: 1, tag: 'hideyoshi', nm: '도요토미 본대', ldr: '도요토미 히데요시', mon: '桐', sk: 5, men: 32000, mix: 'senB', q: 1.08, at: '누마즈', hq: true },
      { side: 1, tag: 'hidetsugu', nm: '히데쓰구 군', ldr: '도요토미 히데쓰구', mon: '次', sk: 3, men: 17000, mix: 'senB', q: 1.1, at: '미시마' },
      { side: 1, tag: 'ieyasu', nm: '도쿠가와 군', ldr: '도쿠가와 이에야스', mon: '葵', sk: 5, men: 30000, mix: 'senB', q: 1.12, at: '미시마' },
      { side: 1, tag: 'nobukatsu', nm: '노부카쓰·이세 군', ldr: '오다 노부카쓰', mon: '織', sk: 2, men: 24000, q: 1.02, at: '누마즈' },
      { side: 1, tag: 'ukita', nm: '우키타 군', ldr: '우키타 히데이에', mon: '宇', sk: 3, men: 16000, q: 1.03, at: '슨푸' },
      { side: 1, tag: 'suigun', nm: '물길 군세', ldr: '와키자카 야스하루', mon: '脇', sk: 3, men: 8000, mix: 'senG', q: 1, at: '시미즈', note: '와키자카 · 구키 · 조소카베의 수군' },
      { side: 1, tag: 'maeda', nm: '마에다 군', ldr: '마에다 도시이에', mon: '前', sk: 4, men: 18000, q: 1.05, at: '고모로' },
      { side: 1, tag: 'uesugi', nm: '우에스기 군', ldr: '우에스기 가게카쓰', mon: '毘', sk: 4, men: 10000, q: 1.1, at: '고모로' },
      { side: 1, tag: 'sanada', nm: '사나다 군', ldr: '사나다 마사유키', mon: '六', sk: 4, men: 3000, q: 1.12, at: '우에다' },
      { side: 2, tag: 'ujinao', nm: '오다와라 농성군', ldr: '호조 우지나오', mon: '鱗', sk: 3, men: 48000, q: 0.98, at: '오다와라', inPl: true, hq: true, note: '간토 각지에서 불러들인 군세' },
      { side: 2, tag: 'yamaR', nm: '야마나카 수비대', ldr: '마쓰다 야스나가', mon: '松', sk: 4, men: 4000, q: 1.05, at: '야마나카', inPl: true, gar: true },
      { side: 2, tag: 'niraR', nm: '니라야마 수비대', ldr: '호조 우지노리', mon: '規', sk: 4, men: 3600, q: 1.1, at: '니라야마', inPl: true, gar: true }, { side: 2, tag: 'shimoR', nm: '시모다 수비대', ldr: '시미즈 야스히데', mon: '清', sk: 3, men: 600, q: 1.05, at: '시모다', inPl: true, gar: true },
      { side: 2, tag: 'matsuR', nm: '마쓰이다 수비대', ldr: '다이도지 마사시게', mon: '大', sk: 4, men: 2000, q: 1.02, at: '마쓰이다', inPl: true, gar: true }, { side: 2, tag: 'minoR', nm: '미노와 수비대', ldr: '미노와 성병', mon: '鱗', sk: 2, men: 800, q: 0.92, at: '미노와', inPl: true, gar: true },
      { side: 2, tag: 'hachiR', nm: '하치가타 수비대', ldr: '호조 우지쿠니', mon: '邦', sk: 4, men: 3000, q: 1.05, at: '하치가타', inPl: true, gar: true }, { side: 2, tag: 'oshiR', nm: '오시 수비대', ldr: '나리타 나가치카', mon: '成', sk: 3, men: 2600, q: 1, at: '오시', inPl: true, gar: true },
      { side: 2, tag: 'iwaR', nm: '이와쓰키 수비대', ldr: '이토 마사요', mon: '伊', sk: 3, men: 2000, q: 0.95, at: '이와쓰키', inPl: true, gar: true }, { side: 2, tag: 'edoR', nm: '에도 수비대', ldr: '에도 성병', mon: '遠', sk: 2, men: 1000, q: 0.9, at: '에도', inPl: true, gar: true },
      { side: 2, tag: 'hojiR', nm: '하치오지 수비대', ldr: '요코치 간모쓰', mon: '横', sk: 3, men: 1800, q: 0.95, at: '하치오지성', inPl: true, gar: true }, { side: 2, tag: 'tamaR', nm: '다마나와 수비대', ldr: '다마나와 성병', mon: '鱗', sk: 2, men: 700, q: 0.92, at: '다마나와', inPl: true, gar: true },
      { side: 2, tag: 'kawaR', nm: '가와고에 수비대', ldr: '가와고에 성병', mon: '大', sk: 2, men: 1500, q: 0.92, at: '가와고에', inPl: true, gar: true }, { side: 2, tag: 'tateR', nm: '다테바야시 수비대', ldr: '난조 마사시게', mon: '南', sk: 2, men: 1000, q: 0.95, at: '다테바야시', inPl: true, gar: true },
    ],
    events: [
      { id: 'yama', when: G => own(G, '야마나카') === 1, side: 1, msg: '{D}: 야마나카성이 떨어졌습니다. 하코네를 넘는 길이 열리고, 오다와라에는 놀란 소문이 먼저 닿습니다.', run: G => { G.sides[2].adj -= 4; } },
      { id: 'ichiya', when: G => G.t > 60 * D && own(G, '이시가키산') === 1 && !!G.PL['오다와라'].sg, side: 1, msg: '{D}: 히데요시가 이시가키산의 숲을 베어 내자 하룻밤 사이에 하얀 성이 나타난 것처럼 보였습니다. 오다와라성 안의 기세가 꺾입니다.', run: G => { const a = byTag(G, 'ujinao'); if (a) a.mor = Math.max(30, a.mor - 15); G.sides[2].adj -= 6; } },
      { id: 'date', at: 66 * D, side: 1, msg: '{D}: 오슈의 다테 마사무네가 흰옷을 입고 히데요시 앞에 나와 뒤늦은 참전을 빌었습니다. 북쪽에서 다테의 군세가 내려옵니다.', run: G => { SIM.addArmy(G, { side: 1, tag: 'date', nm: '다테 군', ldr: '다테 마사무네', mon: '伊', sk: 4, men: 6000, mix: 'senB', q: 1.12, at: '우쓰노미야' }); } },
      { id: 'hyojo', when: G => G.t > 55 * D && nBr(G) >= 6 && !!G.PL['오다와라'].sg, side: 2, msg: '{D}: 오다와라성 안에서 나가 싸울지 항복할지를 두고 날마다 군의가 열립니다. 정해지는 것은 없습니다. 뒷사람들은 이를 오다와라 효조라 부릅니다.' },
    ],
    onCapture(G, p, old) { if (old === 2 && p.side === 1 && BR.includes(p.key)) { const a = byTag(G, 'ujinao'); if (a) a.mor = Math.max(25, a.mor - 3); G.sides[2].adj -= 2.5; } },
    onDestroy: (G, a) => { if (a.tag === 'ujinao') G.flags.odaw = true; if (a.tag === 'hideyoshi') G.flags.hide = true; },
    aims: {
      1: [
        { nm: '오다와라를 떨어뜨린다', why: '호조가 엎드리면 히데요시에게 맞서는 다이묘는 더 없습니다.', need: [A.own(['오다와라'])], win: '오다와라성이 떨어졌습니다. 다섯 대를 이어 온 간토의 호조가 끝났습니다.' },
        { nm: '지성을 거두어 항복을 받아낸다', why: '히데요시는 성벽을 오르지 않고, 간토의 지성을 하나씩 거두며 이시가키산에 성을 쌓아 보였습니다. 구원이 없다는 것을 알려 문을 열게 하려는 셈이었습니다.', from: 60, need: [A.siege('오다와라'), A.own(BR, 10, '지성을 빼앗는다 (열 곳)')], hold: 2, win: '지성을 거의 다 잃은 호조 우지나오가 성을 나와 항복했습니다. 히데요시의 천하가 마무리되었습니다.' },
        { nm: '석 달을 에워싼다', why: '큰 군세를 오래 먹이려면 돈과 배가 듭니다. 기한이 되기 전에 지성을 충분히 거두어야 합니다.', end: true, need: [A.siege('오다와라'), A.own(BR, 8, '지성을 빼앗는다 (여덟 곳)')], win: '사방의 지성을 잃고 석 달 넘게 갇힌 우지나오가 성을 나와 항복했습니다.' },
      ],
      2: [
        { nm: '히데요시를 꺾는다', why: '온 나라의 다이묘는 히데요시 한 사람이 불러 모은 것입니다.', need: [A.flag('hide', '히데요시의 본대를 무너뜨린다')], win: '히데요시의 본대가 간토에서 무너졌습니다. 천하의 다이묘들이 다시 흔들립니다.' },
        { nm: '하코네에서 막아 세운다', why: '호조는 우에스기 겐신도 다케다 신겐도 이 산과 성으로 돌려보냈습니다. 야마나카와 니라야마가 두 달을 버티면 서쪽의 큰 군세는 산 밑에서 병량을 다 먹습니다.', from: 55, need: [A.own(['야마나카', '니라야마']), A.free('오다와라')], hold: 5, win: '하코네는 넘지 못할 산이었습니다. 두 달을 산 밑에서 보낸 다이묘들이 화친을 말하기 시작하고, 히데요시가 사자를 보냅니다.' },
        { nm: '병량이 들어오는 포구를 빼앗는다', why: '히데요시의 병량은 서쪽에서 배로 시미즈와 누마즈에 닿습니다. 포구를 잃으면 20만의 군세는 열흘을 버티기 어렵습니다.', need: [A.own(['누마즈', '미시마'])], hold: 4, win: '누마즈와 미시마의 곳간이 불탔습니다. 먹을 것이 없는 큰 군세가 서쪽으로 흩어집니다.' },
        { nm: '성을 지켜 화친을 끌어낸다', out: true, win: '오다와라는 버텼습니다. 병량과 돈이 다한 히데요시가 호조와 화친을 맺고 군을 거둡니다.' },
      ],
    },
    ai: {
      1: G => {
        const d = G.t / D, post = {}, up = own(G, '야마나카') === 1, goals = [{ key: '누마즈', w: 3, hold: true }];
        if (!up) for (const t of ['hidetsugu', 'ieyasu']) post[t] = { go: '야마나카', assaultK: 2.5 };
        post.hideyoshi = up ? { go: '오다와라', assaultK: 30 } : { go: '미시마', stay: true };
        if (up) { post.ieyasu = { go: '오다와라', assaultK: 30 }; post.hidetsugu = { go: '오다와라', assaultK: 30 }; }
        post.nobukatsu = own(G, '니라야마') === 2 ? { go: '니라야마', assaultK: 5 } : { go: '오다와라', assaultK: 30 };
        post.suigun = own(G, '시모다') === 2 ? { go: '시모다', assaultK: 3 } : null; if (!post.suigun) delete post.suigun;
        // 북국 군세: 마쓰이다 → 미노와 → 하치가타 → 하치오지
        const N = ['마쓰이다', '미노와', '하치가타', '가와고에', '하치오지성', '오시'].find(k => own(G, k) === 2); if (N) for (const t of ['maeda', 'uesugi']) post[t] = { go: N, assaultK: 3 };
        if (N && N !== '마쓰이다') post.sanada = { go: own(G, '다테바야시') === 2 ? '다테바야시' : N, assaultK: 3 }; else if (N) post.sanada = { follow: 'maeda' };
        // 우키타의 갈래: 다마나와 → 에도 → 이와쓰키
        const E = ['다마나와', '에도', '이와쓰키', '다테바야시', '오시'].find(k => own(G, k) === 2); post.ukita = !up ? { go: '미시마', stay: true } : E ? { go: E, assaultK: 3 } : { go: '오다와라', assaultK: 30 };
        if (d > 66 && E) post.date = { go: own(G, '다테바야시') === 2 ? '다테바야시' : E, assaultK: 3 };
        if (d > 45 && nBr(G) < 9 && E) post.hidetsugu = { go: E, assaultK: 3 };
        return { goals, post, agg: 1, reach: 60, massK: 1.2, siegeDays: 60 };
      },
      2: G => {
        const post = { ujinao: { go: '오다와라', enter: true, stay: true, firm: true } }, goals = [{ key: '오다와라', w: 14, hold: true }];
        return { goals, post, agg: 0.4, reach: 16, massK: 1.4, fear: 1 };
      },
    },
  });
})();
