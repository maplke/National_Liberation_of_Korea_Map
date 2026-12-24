/* ===== scen_nagashino.js ===== */
'use strict';
/* ============================================================
   1575 나가시노·시타라가하라 (天正三年)
   벼랑 위의 작은 성, 철포와 마방책, 다케다의 기마
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, beat, invest } = SIM.H, A = SIM.AIM;
  const TK = ['katsuyori', 'yamagata', 'baba', 'naito', 'tsuchiya'];
  SCEN.push({
    id: 'ns75', map: 'japan', xr: true, era: 'sen', name: '1575 나가시노', op: '기후에서 오카자키를 거쳐 시타라가하라까지',
    year: 1575, start: [1575, 6, 26, 6], days: 28, minDay: 5, cmb: 1, sgK: 0.35, contact: 2, join: 3.6,
    sides: { 1: { nm: '오다·도쿠가와군', kj: '織田·德川方', c: '#8a6a1f', ink: '#fbf4e2' }, 2: { nm: '다케다군', kj: '武田方', c: '#8b2e2a', ink: '#fbf1e6' } },
    dateNote: '그레고리력 환산. 덴쇼 3년 음력 5월 8일',
    lunar: [[1575, 6, 19, 5], [1575, 7, 18, 6]], nengo: [[1575, 1, 1, '덴쇼 3년']],
    desc: '덴쇼 3년 (1575) 음력 5월, 다케다 가쓰요리가 1만 5천을 이끌고 나가시노성을 에워쌌습니다. 다케다를 버리고 이에야스에게 돌아선 오쿠다이라 노부마사가 겨우 500으로 지키는 성입니다. 강 두 줄기가 만나는 벼랑이 성을 지켜 주지만 병량이 오래가지 못합니다. 이에야스의 군세만으로는 가쓰요리를 이길 수 없고, 기후의 노부나가는 철포를 모으며 출진을 서두릅니다.',
    goal: {
      1: '나가시노가 떨어지기 전에 구원군을 보내십시오. 다케다의 기마는 들에서 무섭습니다. 시타라가하라의 등성이에 진지를 쌓고 철포로 맞으면 유리합니다. 사카이 다다쓰구를 도비가스 쪽 샛길로 돌리면 포위군의 뒤를 칠 수 있습니다. 포위만 풀어도 이기지만, 가쓰요리를 온전히 돌려보내면 다음 해에 다시 옵니다.',
      2: '노부나가가 오기 전에 나가시노를 빼앗으십시오. 성에 매달리지 않고 요시다나 오카자키를 노려 미카와를 가르는 길도 있습니다. 구원군이 오면 쌓은 진지에 정면으로 들어가지 말고, 모이기 전에 치거나 물러날 때를 고르십시오.' },
    intro: '덴쇼 3년 5월 8일, 다케다 군이 나가시노성을 에워쌌습니다. 성안의 병량은 보름을 넘기기 어렵습니다.',
    places: [
      ['나가시노', 'castle', 1, 3, 9, 20, { steep: 1.2, at: [137.5605, 34.9240], kj: '長篠', cap: 600 }], ['시타라가하라', 'pass', 0, 0, 3, 0, { at: [137.5295, 34.9165], kj: '設樂原', site: 'hills' }], ['신시로', 'town', 1, 0, 1],
      ['노다', 'castle', 1, 2, 2, 50, { at: [137.4535, 34.880], kj: '野田', cap: 1500 }], ['요시다', 'castle', 1, 3, 4, 90, { cap: 6000 }], ['오카자키', 'castle', 1, 3, 5, 120, { cap: 6000, room: 40000 }], ['하마마쓰', 'castle', 1, 3, 5, 120], ['가케가와', 'castle', 1, 3, 2, 90],
      ['기요스', 'castle', 1, 3, 2, 90], ['기후', 'castle', 1, 4, 6, 120, { room: 40000 }],
      ['후타마타', 'castle', 2, 3, 3, 90, { steep: 1, kj: '二俣', cap: 1500 }], ['다카텐진', 'castle', 2, 3, 2, 80, { steep: 1, at: [138.036, 34.698], kj: '高天神', cap: 1500 }], ['쓰쿠데', 'castle', 2, 2, 2, 50, { at: [137.424, 34.975], kj: '作手', cap: 1000 }], ['다구치', 'castle', 2, 1, 1, 50, { kj: '田口', cap: 600 }],
      ['이와무라', 'castle', 2, 3, 2, 80, { steep: 0.6, kj: '岩村', cap: 1500 }], ['이다', 'castle', 2, 2, 3, 120], ['다카토', 'castle', 2, 3, 2, 120], ['고후', 'town', 2, 0, 8, 0, { nm: '쓰쓰지가사키', kj: '躑躅ヶ崎' }], ['슨푸', 'town', 2, 0, 3],
    ],
    subs: {
      nobunaga: [['삿사 나리마사', 4, '佐'], ['마에다 도시이에', 4, '前'], ['니와 나가히데', 4, '丹'], ['하시바 히데요시', 4, '羽']], sakuma: [['시바타 가쓰이에', 5, '柴'], ['미즈노 노부모토', 3, '水']],
      ieyasu: [['혼다 다다카쓰', 5, '本'], ['사카키바라 야스마사', 4, '榊'], ['이시카와 가즈마사', 4, '石'], ['오쿠보 다다요', 3, '大']], sakai: [['오스가 야스타카', 3, '須']],
      katsuyori: [['다케다 노부카도', 3, '廉'], ['아나야마 노부타다', 3, '穴']], yamagata: [['오야마다 노부시게', 3, '小']], baba: [['이치조 노부타쓰', 3, '一']], naito: [['오바타 노부사다', 3, '幡']], tsuchiya: [['사나다 노부쓰나', 3, '真']],
    },
    armies: [
      { side: 1, tag: 'okudaira', nm: '나가시노 수비대', ldr: '오쿠다이라 노부마사', mon: '奥', sk: 4, men: 500, mix: 'senO', q: 1.45, at: '나가시노', inPl: true, gar: true, mor: 92 },
      { side: 1, tag: 'nobunaga', nm: '오다 본대', ldr: '오다 노부나가', mon: '織', sk: 5, men: 14000, mix: 'senO', q: 1.1, at: '기후', hq: true, lock: { until: 5 * D, why: '기후에서 군사와 철포를 모으고 있습니다 (7월 1일, 음력 5월 13일 출진)' } },
      { side: 1, tag: 'nobutada', nm: '노부타다 군', ldr: '오다 노부타다', mon: '忠', sk: 3, men: 5000, mix: 'senO', q: 1, at: '기후', note: '가와지리 히데타카가 돕는다', sub: [['가와지리 히데타카', 3, '川']], lock: { until: 5 * D, why: '본대와 함께 출진합니다 (7월 1일)' } },
      { side: 1, tag: 'sakuma', nm: '사쿠마 군', ldr: '사쿠마 노부모리', mon: '佐', sk: 3, men: 6000, mix: 'senO', q: 1, at: '기요스', lock: { until: 5 * D, why: '본대와 함께 출진합니다 (7월 1일)' } },
      { side: 1, tag: 'takigawa', nm: '다키가와 군', ldr: '다키가와 가즈마스', mon: '滝', sk: 4, men: 4000, mix: 'senO', q: 1.1, at: '기요스', lock: { until: 5 * D, why: '본대와 함께 출진합니다 (7월 1일)' } },
      { side: 1, tag: 'ieyasu', nm: '도쿠가와 본대', ldr: '도쿠가와 이에야스', mon: '葵', sk: 5, men: 5000, mix: 'senG', q: 1.15, at: '오카자키' },
      { side: 1, tag: 'sakai', nm: '사카이 군', ldr: '사카이 다다쓰구', mon: '酒', sk: 4, men: 3000, mix: 'senG', q: 1.15, at: '요시다', inPl: true },
      { side: 1, tag: 'hamaR', nm: '하마마쓰 수비대', ldr: '도리이 모토타다', mon: '鳥', sk: 3, men: 1500, q: 1, at: '하마마쓰', inPl: true, gar: true },
      { side: 1, tag: 'nodaR', nm: '노다 수비대', ldr: '스가누마 사다미쓰', mon: '菅', sk: 3, men: 400, q: 1.05, at: '노다', inPl: true, gar: true },
      { side: 1, tag: 'kakeR', nm: '가케가와 수비대', ldr: '이시카와 이에나리', mon: '石', sk: 3, men: 800, q: 1, at: '가케가와', inPl: true, gar: true },
      { side: 2, tag: 'katsuyori', nm: '다케다 본대', ldr: '다케다 가쓰요리', mon: '武', sk: 4, men: 4000, mix: 'senB', q: 1.25, at: '나가시노', hq: true, mor: 90 },
      { side: 2, tag: 'yamagata', nm: '야마가타 군', ldr: '야마가타 마사카게', mon: '山', sk: 5, men: 3000, mix: 'senB', q: 1.35, at: '나가시노' },
      { side: 2, tag: 'baba', nm: '바바 군', ldr: '바바 노부하루', mon: '馬', sk: 5, men: 2500, mix: 'senB', q: 1.3, at: '나가시노' },
      { side: 2, tag: 'naito', nm: '나이토 군', ldr: '나이토 마사토요', mon: '内', sk: 4, men: 2500, mix: 'senB', q: 1.25, at: '나가시노' },
      { side: 2, tag: 'tsuchiya', nm: '쓰치야 군', ldr: '쓰치야 마사쓰구', mon: '土', sk: 4, men: 2000, mix: 'senB', q: 1.25, at: '나가시노' },
      { side: 2, tag: 'kawakubo', nm: '도비가스 포위군', ldr: '가와쿠보 노부자네', mon: '河', sk: 3, men: 2000, q: 1.05, at: '나가시노', note: '도비가스 · 나카야마 · 히사마야마의 보루' },
      { side: 2, tag: 'yoda', nm: '후타마타 수비대', ldr: '요다 노부시게', mon: '依', sk: 4, men: 1000, q: 1.1, at: '후타마타', inPl: true, gar: true },
      { side: 2, tag: 'takaT', nm: '다카텐진 수비대', ldr: '오가사와라 나가타다', mon: '小', sk: 3, men: 800, q: 1, at: '다카텐진', inPl: true, gar: true },
      { side: 2, tag: 'akiyama', nm: '이와무라 수비대', ldr: '아키야마 노부토모', mon: '秋', sk: 4, men: 1500, q: 1.1, at: '이와무라', inPl: true, gar: true },
      { side: 2, tag: 'tsukude', nm: '쓰쿠데 수비대', ldr: '쓰쿠데 성병', mon: '作', sk: 2, men: 500, q: 0.95, at: '쓰쿠데', inPl: true, gar: true },
    ],
    init: G => { for (const t of [...TK, 'kawakubo']) invest(G, t, '나가시노'); },
    events: [
      { id: 'hyoro', when: G => G.t >= 5 * D && own(G, '나가시노') === 1 && !!G.PL['나가시노'].sg, side: 2, msg: '{D}: 다케다 군이 효로 곽을 빼앗아 성안의 병량 곳간을 불태웠습니다. 나가시노에는 며칠치 병량만 남았습니다.', run: G => { const p = G.PL['나가시노']; p.food = Math.min(p.food, 5); } },
      { id: 'suneemon', when: G => G.t >= 7 * D && own(G, '나가시노') === 1 && !!G.PL['나가시노'].sg, side: 1, msg: '{D}: 성을 빠져나가 원군을 청하고 돌아오던 도리이 스네에몬이 붙잡혔습니다. 그는 십자 기둥에 묶인 채 "원군이 곧 온다"고 성을 향해 외쳤습니다.', run: G => { const a = byTag(G, 'okudaira'); if (a) a.mor = 100; } },
    ],
    onBattleEnd: (G, B) => {
      if (B.assault >= 0) return; const F = G.flags;
      const k = beat(G, B, 2, 'katsuyori'); if (k >= 0.35 || (k >= 0.2 && B.s[2].men0 >= 9000 && B.shock >= 12)) F.katsu = true;
      if (beat(G, B, 1, 'nobunaga') >= 0.35) F.nobu = true; if (beat(G, B, 1, 'ieyasu') >= 0.5) F.ie = true;
    },
    onDestroy: (G, a) => { const F = G.flags; if (a.tag === 'katsuyori') F.katsu = true; if (a.tag === 'nobunaga') F.nobu = true; if (a.tag === 'ieyasu') F.ie = true; if (['yamagata', 'baba', 'naito', 'tsuchiya'].includes(a.tag)) G.sides[2].adj -= 6; },
    aims: {
      1: [
        { nm: '가쓰요리를 꺾는다', why: '노부나가는 성 하나를 구하는 데 그치지 않고, 철포와 말뚝 울로 다케다의 군세를 들에서 끝내려 했습니다.', need: [A.flag('katsu', '가쓰요리의 본대를 크게 깨뜨리거나 가쓰요리를 벤다')], win: '다케다 군이 무너졌습니다. 가쓰요리는 여러 이름난 장수를 잃고 가이로 달아났습니다.' },
        { nm: '나가시노를 구한다', why: '오쿠다이라를 버리면 다케다를 떠나 이에야스에게 온 미카와의 호족들이 모두 등을 돌립니다.', from: 8, need: [A.own(['나가시노']), A.free('나가시노'), A.host('구원군이 성 둘레에 이른다', ['나가시노'], 8, 8000)], hold: 5, win: '나가시노의 포위가 풀렸습니다. 오쿠다이라가 성문을 열어 구원군을 맞고, 가쓰요리는 싸우지 않고 물러났습니다.' },
        { nm: '성이 끝까지 버틴다', out: true, win: '나가시노성이 끝내 버텼습니다. 병량이 다한 가쓰요리가 포위를 풀고 돌아갑니다.' },
      ],
      2: [
        { nm: '노부나가나 이에야스를 꺾는다', why: '원군이 다 모이기 전에 둘 가운데 하나만 무너져도 미카와를 지킬 사람이 없습니다.', need: [A.flag('nobu', '노부나가의 본대를 크게 깨뜨린다'), A.flag('ie', '이에야스의 본대를 크게 깨뜨린다')], k: 1, win: '구원군의 본대가 무너졌습니다. 다케다의 기마가 미카와의 들을 휩쓸었습니다.' },
        { nm: '오쿠미카와를 되찾는다', why: '나가시노와 노다는 시나노에서 미카와로 내려오는 골짜기의 문입니다. 다케다를 버린 오쿠다이라를 벌하지 못하면 다른 호족도 떠납니다.', need: [A.own(['나가시노', '노다', '쓰쿠데'])], hold: 4, win: '나가시노와 노다가 떨어졌습니다. 오쿠미카와의 골짜기는 다시 다케다의 길이 되었습니다.' },
        { nm: '미카와를 둘로 가른다', why: '가쓰요리는 이 봄에 오카자키의 내통을 믿고 미카와로 들어왔고, 일이 틀어지자 요시다성을 엿보았습니다. 어느 하나만 쥐어도 오카자키와 하마마쓰는 서로 돕지 못합니다.', need: [A.own(['요시다', '오카자키'], 1)], hold: 7, win: '미카와가 둘로 갈라졌습니다. 하마마쓰의 이에야스는 노부나가와 끊긴 채 홀로 남았습니다.' },
        { nm: '나가시노를 손에 넣고 버틴다', why: '성 하나라도 쥐고 돌아가면 아버지의 땅을 지킨 당주로 설 수 있습니다.', end: true, need: [A.own(['나가시노'])], win: '나가시노성이 가쓰요리의 손에 들어갔습니다. 노부나가는 성을 되찾지 못한 채 군을 돌립니다.' },
      ],
    },
    ai: {
      1: G => {
        const d = G.t / D, k = byTag(G, 'katsuyori'), post = {}, goals = [{ key: '오카자키', w: 4, hold: true }, { key: '하마마쓰', w: 3, hold: true }];
        const big = ['nobunaga', 'nobutada', 'sakuma', 'takigawa', 'ieyasu'], n = byTag(G, 'nobunaga');
        if (n && near(G, n, '시타라가하라', 5) && !G.flags.shi) G.flags.shi = G.t; const s = G.flags.shi;
        for (const t of big) post[t] = d < 8 && t === 'ieyasu' ? { go: '오카자키', stay: true, enter: true } : { go: '시타라가하라', stay: true };
        post.sakai = s && G.t > s + 1.5 * D ? { attack: 'kawakubo' } : d < 9 ? { go: '요시다', enter: true, stay: true } : { go: '신시로', stay: true };
        if (s && G.t > s + 4 * D) { for (const t of big) delete post[t]; goals.push({ key: '나가시노', w: 14 }); if (k && near(G, k, '나가시노', 6)) for (const t of big) post[t] = { attack: 'katsuyori' }; }
        return { goals, post, agg: 0.9, reach: 40, massK: 1.3, siegeDays: 8 };
      },
      2: G => {
        const post = {}, nag = own(G, '나가시노'), n = byTag(G, 'nobunaga'), i = byTag(G, 'ieyasu'), goals = [{ key: '나가시노', w: 12, hold: nag === 2 }];
        const T = n && n.inPl < 0 && near(G, n, '시타라가하라', 5) ? 'nobunaga' : i && i.inPl < 0 && near(G, i, '시타라가하라', 5) ? 'ieyasu' : null;
        // 셋에 하나는 노부나가가 떠나기 전에 요시다를 쳐 미카와를 가른다. 나가시노에는 도비가스의 군세만 남긴다
        if (G.seed % 3 === 2 && !T && own(G, '요시다') === 1 && G.t < 9 * D) for (const t of TK) post[t] = { go: '요시다', assaultK: 2.5 };
        else if (G.seed % 3 === 2 && own(G, '요시다') === 2 && !T) for (const t of TK) post[t] = { go: '요시다', stay: true, enter: t === 'katsuyori' };
        else if (T && G.player !== 1) for (const t of TK) post[t] = { attack: T };           // 각본: 시타라가하라로 나아간다
        else if (T) for (const t of TK) post[t] = { go: '나가시노', stay: true, assaultK: 3 };  // 사람 상대: 진지로 뛰어들지 않는다
        else if (nag === 1) for (const t of TK) post[t] = { go: '나가시노', assaultK: G.t < 6 * D ? 16 : 9 };
        else for (const t of TK) post[t] = { go: '나가시노', stay: true };
        post.kawakubo = nag === 1 ? { go: '나가시노', assaultK: 30 } : { go: '나가시노', stay: true };
        return { goals, post, agg: 1.05, reach: 24, massK: 1.2, siegeDays: 10 };
      },
    },
  });
})();
