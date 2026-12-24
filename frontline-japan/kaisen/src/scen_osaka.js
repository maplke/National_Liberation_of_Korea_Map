/* ===== scen_osaka.js ===== */
'use strict';
/* ============================================================
   1615 오사카 여름의 진 (慶長二十年)
   해자를 메운 오사카성과 두 갈래로 오는 막부의 큰 군세. 도묘지·야오·와카에·덴노지
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, beat } = SIM.H, A = SIM.AIM;
  SCEN.push({
    id: 'os15', map: 'japan', xr: true, era: 'sen', name: '1615 오사카 여름의 진', op: '교토와 야마토의 두 길에서 덴노지·오사카성까지',
    year: 1615, start: [1615, 5, 22, 6], days: 24, minDay: 6, cmb: 1, sgK: 0.8, grit: { 2: 0.4 }, contact: 2, join: 3,
    sides: { 1: { nm: '막부군', kj: '德川方', c: '#3b4a5c', ink: '#eef2f7' }, 2: { nm: '도요토미군', kj: '豊臣方', c: '#a8322a', ink: '#fdf0e6' } },
    dateNote: '그레고리력 환산. 게이초 20년 음력 4월 25일',
    lunar: [[1615, 4, 28, 4], [1615, 5, 28, 5], [1615, 6, 26, 6]], nengo: [[1615, 1, 1, '게이초 20년']],
    desc: '게이초 20년 (1615) 초여름, 겨울의 화친으로 해자를 모두 메운 오사카성은 이제 담 하나 두른 넓은 터에 지나지 않습니다. 오고쇼 이에야스와 쇼군 히데타다가 다시 군을 모았고, 도요토미 쪽에는 갈 곳 없는 무사 5만여가 남았습니다. 막부군은 교토에서 가와치로 내려오는 본대와 나라에서 야마토강을 따라 나오는 별대로 나뉘어 도묘지에서 만나려 합니다.',
    goal: {
      1: '두 갈래의 군세를 도묘지 둘레에서 합쳐 오사카성을 치십시오. 병력은 세 배에 가깝지만 상대는 물러설 곳이 없습니다. 이에야스와 히데타다의 본진 앞을 비워 두지 마십시오. 둘 가운데 하나만 쓰러져도 집니다. 교토도 비워 두면 안 됩니다.',
      2: '해자를 잃은 성에 기대어 오래 버틸 수 없습니다. 산길에서 나오는 야마토의 군세를 고쿠부와 도묘지에서 막거나, 갈대밭이 많은 야오와 와카에에서 흩어진 적을 치십시오. 적의 본대가 모이기 전에 도읍을 노리는 길도 있습니다. 마지막 길은 덴노지와 오카야마구치에서 이에야스나 히데타다의 본진 하나를 노리는 것입니다.' },
    intro: '게이초 20년 4월 25일, 막부의 군세가 교토와 나라에 모이고 있습니다. 오사카성에서는 나가서 싸우기로 뜻을 모았습니다.',
    places: [
      ['오사카', 'castle', 2, 2, 18, 90, { steep: 0.35, big: true, cap: 60000, room: 70000, note: '해자를 메운 벌거벗은 성' }], ['덴노지', 'pass', 2, 0, 3, 0, { at: [135.5165, 34.6530], kj: '天王寺', site: 'hills', note: '자우스산' }], ['오카야마구치', 'pass', 2, 0, 2, 0, { at: [135.5325, 34.6480], kj: '岡山口', site: 'plain' }],
      ['히라노', 'town', 2, 0, 2, 0, { at: [135.552, 34.6285], kj: '平野' }], ['야오', 'town', 0, 0, 2, 0, { at: [135.603, 34.626], kj: '八尾' }], ['와카에', 'town', 0, 0, 1, 0, { at: [135.605, 34.655], kj: '若江' }], ['도묘지', 'town', 0, 0, 2, 0, { at: [135.6165, 34.5675], kj: '道明寺' }], ['고쿠부', 'pass', 0, 0, 2, 0, { at: [135.641, 34.572], kj: '國分', site: 'gorge', note: '고마쓰산' }],
      ['호시다', 'town', 1, 0, 1, 0, { at: [135.668, 34.760], kj: '星田' }], ['히라카타', 'town', 1, 0, 1], ['후시미', 'castle', 1, 3, 3, 120, { room: 50000 }], ['교토', 'castle', 1, 3, 6, 120, { nm: '니조', kj: '二條', room: 60000 }], ['나라', 'town', 1, 0, 2], ['야마토 고리야마', 'castle', 1, 2, 2, 60, { cap: 3000 }], ['오쓰', 'castle', 1, 2, 1, 90, { nm: '제제', kj: '膳所', room: 40000 }],
      ['사카이', 'town', 1, 0, 2], ['기시와다', 'castle', 1, 3, 2, 90, { at: [135.370, 34.459], kj: '岸和田', cap: 3000, steep: 0.4 }], ['와카야마', 'castle', 1, 3, 3, 120],
    ],
    subs: {
      ieyasu: [['혼다 마사즈미', 3, '正'], ['혼다 마사노부', 3, '信']], hidetada: [['도이 도시카쓰', 3, '土'], ['다테바야시 사카키바라 가', 3, '榊']], tadanao: [['혼다 도미마사', 3, '富']], tadatomo: [['오가사와라 히데마사', 3, '小'], ['사나다 노부요시', 3, '真']],
      mizuno: [['혼다 다다마사', 3, '本'], ['마쓰다이라 다다아키', 3, '奥']], date: [['가타쿠라 시게나가', 4, '片']], hosokawa: [['가토 요시아키', 3, '加'], ['구로다 나가마사', 4, '黒']], ii: [],
      yukimura: [['사나다 다이스케', 3, '大'], ['와타나베 다다스', 3, '渡']], katsunaga: [['아사이 나가후사', 2, '浅']], susukida: [['아카시 다케노리', 4, '明'], ['야마카와 가타노부', 2, '山']], harufusa: [['반 나오유키', 4, '塙'], ['오카베 노리쓰나', 3, '岡']], harunaga: [['나나테구미', 3, '七']],
    },
    armies: [
      { side: 1, tag: 'ieyasu', nm: '오고쇼 본대', ldr: '도쿠가와 이에야스', mon: '葵', sk: 4, men: 15000, mix: 'senC', q: 0.9, at: '교토', hq: true, lock: { until: 10 * D, why: '니조성에서 군세가 모이기를 기다립니다 (6월 1일, 음력 5월 5일 출진)' } },
      { side: 1, tag: 'hidetada', nm: '쇼군 본대', ldr: '도쿠가와 히데타다', mon: '秀', sk: 3, men: 23000, mix: 'senC', q: 0.92, at: '후시미', lock: { until: 10 * D, why: '후시미에서 군세를 정돈합니다 (6월 1일 출진)' } },
      { side: 1, tag: 'todo', nm: '도도 군', ldr: '도도 다카토라', mon: '藤', sk: 4, men: 5000, q: 1.1, at: '후시미', lock: { until: 9 * D, why: '선봉으로 뽑혀 출진을 기다립니다 (5월 31일)' } },
      { side: 1, tag: 'ii', nm: '이이의 붉은 부대', ldr: '이이 나오타카', mon: '井', sk: 4, men: 3200, mix: 'senC', q: 1.2, at: '후시미', lock: { until: 9 * D, why: '선봉으로 뽑혀 출진을 기다립니다 (5월 31일)' } },
      { side: 1, tag: 'maeda', nm: '마에다 군', ldr: '마에다 도시쓰네', mon: '前', sk: 3, men: 15000, q: 0.95, at: '교토', lock: { until: 10 * D, why: '본대와 함께 떠납니다 (6월 1일)' } },
      { side: 1, tag: 'tadanao', nm: '에치젠 군', ldr: '마쓰다이라 다다나오', mon: '越', sk: 3, men: 13000, q: 1.02, at: '교토', lock: { until: 10 * D, why: '본대와 함께 떠납니다 (6월 1일)' } },
      { side: 1, tag: 'tadatomo', nm: '혼다 다다토모 군', ldr: '혼다 다다토모', mon: '忠', sk: 4, men: 6000, q: 1.08, at: '교토', lock: { until: 10 * D, why: '본대와 함께 떠납니다 (6월 1일)' } },
      { side: 1, tag: 'hosokawa', nm: '호소카와·가토 군', ldr: '호소카와 다다오키', mon: '細', sk: 4, men: 5000, q: 1.05, at: '교토', lock: { until: 11 * D, why: '뒤늦게 이르러 군을 정돈합니다 (6월 2일)' } },
      { side: 1, tag: 'mizuno', nm: '야마토 선봉', ldr: '미즈노 가쓰나리', mon: '水', sk: 4, men: 12000, q: 1.05, at: '나라', lock: { until: 9 * D, why: '야마토 군세가 모이기를 기다립니다 (5월 31일)' }, note: '혼다 다다마사 · 마쓰다이라 다다아키' },
      { side: 1, tag: 'date', nm: '다테 군', ldr: '다테 마사무네', mon: '伊', sk: 4, men: 10000, mix: 'senC', q: 1.12, at: '나라', lock: { until: 9 * D, why: '야마토 군세가 모이기를 기다립니다 (5월 31일)' } },
      { side: 1, tag: 'tadateru', nm: '다다테루 군', ldr: '마쓰다이라 다다테루', mon: '輝', sk: 2, men: 9000, q: 0.85, at: '나라', lock: { until: 10 * D, why: '야마토 군세의 뒤를 맡습니다 (6월 1일)' } },
      { side: 1, tag: 'asano', nm: '아사노 군', ldr: '아사노 나가아키', mon: '浅', sk: 3, men: 5000, q: 1.05, at: '와카야마' },
      { side: 1, tag: 'kishiR', nm: '기시와다 수비대', ldr: '고이데 요시히데', mon: '小', sk: 3, men: 1500, q: 1, at: '기시와다', inPl: true, gar: true },
      { side: 1, tag: 'koriR', nm: '고리야마 수비대', ldr: '쓰쓰이 마사쓰구', mon: '筒', sk: 2, men: 1000, q: 0.85, at: '야마토 고리야마', inPl: true, gar: true },
      { side: 1, tag: 'kyoR', nm: '니조 수비대', ldr: '이타쿠라 가쓰시게', mon: '板', sk: 2, men: 2000, q: 0.95, at: '교토', inPl: true, gar: true },
      { side: 2, tag: 'hideyori', nm: '오사카성 수비대', ldr: '도요토미 히데요리', mon: '桐', sk: 2, men: 9000, q: 1, at: '오사카', inPl: true, gar: true, hq: true },
      { side: 2, tag: 'yukimura', nm: '사나다의 붉은 부대', ldr: '사나다 노부시게', mon: '六', sk: 5, men: 6500, mix: 'senC', q: 1.42, at: '오사카', inPl: true, mor: 95, note: '유키무라라는 이름으로 전한다' },
      { side: 2, tag: 'katsunaga', nm: '모리 가쓰나가 군', ldr: '모리 가쓰나가', mon: '毛', sk: 5, men: 6500, mix: 'senG', q: 1.38, at: '오사카', inPl: true, mor: 92 },
      { side: 2, tag: 'goto', nm: '고토 군', ldr: '고토 모토쓰구', mon: '後', sk: 5, men: 2800, q: 1.35, at: '오사카', inPl: true, mor: 92 },
      { side: 2, tag: 'susukida', nm: '스스키다·아카시 군', ldr: '스스키다 가네스케', mon: '薄', sk: 3, men: 5000, q: 1.12, at: '오사카', inPl: true },
      { side: 2, tag: 'shigenari', nm: '기무라 군', ldr: '기무라 시게나리', mon: '木', sk: 4, men: 6000, q: 1.12, at: '오사카', inPl: true },
      { side: 2, tag: 'morichika', nm: '조소카베 군', ldr: '조소카베 모리치카', mon: '長', sk: 4, men: 5300, q: 1.18, at: '오사카', inPl: true },
      { side: 2, tag: 'harufusa', nm: '오노 하루후사 군', ldr: '오노 하루후사', mon: '治', sk: 3, men: 5000, q: 1.02, at: '오사카', inPl: true },
      { side: 2, tag: 'harunaga', nm: '오노 하루나가 군', ldr: '오노 하루나가', mon: '大', sk: 3, men: 9000, q: 1.06, at: '오사카', inPl: true, note: '히데요리의 말시중 무사들' },
    ],
    events: [
      { id: 'sakai', at: 3 * D, side: 2, msg: '{D}: 오노 하루후사의 군이 이즈미로 내려갑니다. 아사노의 군세가 와카야마에서 북쪽으로 움직였다는 소식입니다.' },
      { id: 'otemon', when: G => { const i = byTag(G, 'ieyasu'); return i && near(G, i, '덴노지', 7); }, side: 1, msg: '{D}: 이에야스의 우마지루시가 덴노지 남쪽에 섰습니다. 사나다의 붉은 부대가 자우스산에서 그것을 내려다봅니다.', run: G => { for (const t of ['yukimura', 'katsunaga', 'goto']) { const a = byTag(G, t); if (a) { a.mor = 100; a.fat = Math.max(0, a.fat - 40); } } } },
    ],
    onBattleEnd: (G, B) => {
      if (beat(G, B, 1, 'hidetada') >= 0.3) G.flags.hd = true;
      const l = beat(G, B, 1, 'ieyasu'); if (l >= 0.16 || (l >= 0 && B.shock >= 11)) { G.flags.ie = true; SIM.say(G, '이에야스의 우마지루시가 쓰러졌습니다. 미카타가하라 이래 처음 있는 일입니다.', { kind: 'event', big: true, x: B.x, y: B.y }); }
    },
    onDestroy: (G, a) => { if (a.tag === 'ieyasu') G.flags.ie = true; if (a.tag === 'hidetada') G.flags.hd = true; if (a.tag === 'hideyori') G.flags.hideyori = true; if (a.tag === 'yukimura') G.sides[2].adj -= 6; if (a.tag === 'katsunaga') G.sides[2].adj -= 4; },
    aims: {
      1: [
        { nm: '도요토미를 끝낸다', why: '히데요리가 있는 한 떠도는 무사들은 오사카로 모입니다. 이에야스는 살아 있는 동안 이 일을 매듭지으려 했습니다.', need: [A.own(['오사카']), A.flag('hideyori', '히데요리를 벤다')], k: 1, win: '오사카성이 불길에 싸였습니다. 히데요리와 요도도노가 목숨을 끊고, 긴 싸움의 시대가 끝났습니다.' },
      ],
      2: [
        { nm: '이에야스를 쓰러뜨린다', why: '다이묘들은 이에야스가 두려워 모였습니다. 일흔넷의 오고쇼가 쓰러지면 그 두려움도 사라집니다.', need: [A.flag('ie', '이에야스의 본진을 무너뜨린다')], win: '이에야스의 본진이 무너지고 오고쇼가 쓰러졌습니다. 세상은 다시 어지러운 때로 돌아갑니다.' },
        { nm: '쇼군 히데타다를 쓰러뜨린다', why: '덴노지에서 이에야스를 치는 사이, 오카야마구치에서는 오노 하루후사가 히데타다의 본진까지 파고들었습니다.', need: [A.flag('hd', '히데타다의 본대를 크게 깨뜨리거나 히데타다를 벤다')], win: '쇼군의 본진이 무너졌습니다. 이을 사람을 잃은 이에야스가 싸움을 멈춥니다.' },
        { nm: '교토를 차지한다', why: '겨울의 군의에서 노부시게는 먼저 나아가 우지와 세타의 다리에서 막자고 했습니다. 천황이 있는 도읍을 쥐면 도쿠가와 쪽 다이묘들도 활을 당기기 어렵습니다.', need: [A.own(['교토', '후시미'])], hold: 3, win: '도요토미의 깃발이 도읍에 섰습니다. 조정이 화친을 권하고, 히데요시의 은혜를 입은 다이묘들이 군을 멈춥니다.' },
        { nm: '성을 지켜 낸다', out: true, win: '오사카성은 떨어지지 않았습니다. 한여름 더위와 병량에 지친 다이묘들이 화친을 말하기 시작합니다.' },
      ],
    },
    ai: {
      1: G => {
        const d = G.t / D, post = {}, F = G.flags, goals = [{ key: '교토', w: 4, hold: true }, { key: '오사카', w: 14 }];
        const van = ['todo', 'ii'], main = ['ieyasu', 'hidetada', 'maeda', 'tadanao', 'tadatomo', 'hosokawa'], yam = ['mizuno', 'date', 'tadateru'];
        for (const t of van) post[t] = d < 13 ? { go: '야오', stay: true } : { go: '오카야마구치', stay: true };
        for (const t of yam) post[t] = d < 13 ? { go: '도묘지', stay: true } : { go: '덴노지', stay: true };
        for (const t of main) post[t] = d < 13 ? { go: t === 'ieyasu' || t === 'hosokawa' ? '호시다' : '와카에', stay: true } : { go: t === 'hidetada' || t === 'maeda' ? '오카야마구치' : t === 'ieyasu' || t === 'hosokawa' ? '히라노' : '덴노지', stay: true };
        const y = byTag(G, 'yukimura'), fr = ['mizuno', 'tadanao', 'tadatomo'].map(t => byTag(G, t)).filter(a => a && near(G, a, '덴노지', 5));
        if (d > 14.6 && (fr.length || d > 17)) for (const t of [...van, ...yam, ...main]) if (t !== 'ieyasu') post[t] = { go: '오사카', assaultK: 3 };
        post.asano = d < 12 ? { go: '기시와다', stay: true } : { go: '사카이', stay: true };
        return { goals, post, agg: 1.05, reach: 40, massK: 1.25, siegeDays: 8 };
      },
      2: G => {
        const d = G.t / D, post = {}, goals = [{ key: '오사카', w: 12, hold: true }, { key: '덴노지', w: 7, hold: true }, { key: '오카야마구치', w: 5, hold: true }], ie = byTag(G, 'ieyasu');
        const all = ['yukimura', 'katsunaga', 'goto', 'susukida', 'shigenari', 'morichika', 'harunaga', 'harufusa'];
        if (d < 9) for (const t of all) post[t] = { go: '오사카', enter: true, stay: true };
        else if (d < 11.6) { post.goto = { go: '고쿠부', stay: true }; post.susukida = { go: '도묘지', stay: true }; post.yukimura = { go: '도묘지', stay: true }; post.katsunaga = { go: '도묘지', stay: true }; post.shigenari = { go: '와카에', stay: true }; post.morichika = { go: '야오', stay: true }; post.harunaga = { go: '오카야마구치', stay: true }; }
        else if (d < 12.3) for (const t of all) post[t] = { go: '오사카', enter: true, stay: true, firm: true }; // 하루를 쉬고 마지막 싸움에 나선다
        else { for (const t of all) post[t] = { go: t === 'harunaga' || t === 'harufusa' ? '오카야마구치' : '덴노지', stay: true }; if (ie && ie.inPl < 0 && near(G, ie, '덴노지', 9)) for (const t of ['yukimura', 'katsunaga', 'goto', 'harunaga', 'susukida']) post[t] = { attack: 'ieyasu' }; }
        if (d < 8 && d > 2.5) post.harufusa = { go: '사카이', stay: true };
        return { goals, post, agg: 1.05, reach: 14, massK: 1.05, fear: 2.4 };
      },
    },
  });
})();
