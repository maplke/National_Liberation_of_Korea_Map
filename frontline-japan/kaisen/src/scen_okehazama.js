/* ===== scen_okehazama.js ===== */
'use strict';
/* ============================================================
   1560 오케하자마 전역 (永祿三年)
   길게 늘어진 이마가와의 큰 군세와, 요시모토 본진 하나만 노리는 노부나가
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, beat } = SIM.H;
  SCEN.push({
    id: 'ok60', map: 'japan', xr: true, era: 'sen', name: '1560 오케하자마', op: '구쓰카케에서 오다카·나루미를 거쳐 기요스까지',
    year: 1560, start: [1560, 6, 20, 6], days: 18, minDay: 3, cmb: 1, sgK: 1, contact: 1.8, join: 2.4,
    sides: { 1: { nm: '오다군', kj: '織田方', c: '#8a6a1f', ink: '#fbf4e2' }, 2: { nm: '이마가와군', kj: '今川方', c: '#3f4f7f', ink: '#eef0f8' } },
    dateNote: '그레고리력 환산. 에이로쿠 3년 음력 5월 17일',
    lunar: [[1560, 6, 4, 5], [1560, 7, 4, 6]], nengo: [[1560, 1, 1, '에이로쿠 3년']],
    desc: '에이로쿠 3년 (1560) 음력 5월, 스루가·도토미·미카와를 거느린 이마가와 요시모토가 2만이 넘는 군세를 이끌고 오와리로 들어왔습니다. 나루미성과 오다카성은 이미 이마가와에 넘어갔고, 노부나가는 그 둘레에 단게·젠쇼지·나카지마·와시즈·마루네 보루를 쌓아 두 성의 길을 끊었습니다. 요시모토의 선봉은 오다카성에 병량을 넣고 보루를 칠 채비를 합니다. 노부나가가 기요스에서 움직일 수 있는 군사는 수천에 지나지 않습니다.',
    goal: {
      1: '성을 지키고만 있으면 집니다. 이마가와 군세는 여러 갈래로 길게 늘어져 있습니다. 요시모토의 본진이 홀로 떨어지는 때를 척후로 찾아 전력으로 치십시오. 본진을 회전에서 깨뜨리면 요시모토가 쓰러지고 싸움이 끝납니다. 큰비와 안개는 다가가는 군세를 가려 줍니다.',
      2: '오다카와 나루미를 구하고, 와시즈·마루네와 단게·젠쇼지 보루를 빼앗은 뒤 아쓰타와 기요스로 나아가십시오. 병력은 몇 배로 많지만 요시모토의 본진이 회전에서 무너지면 그대로 집니다. 본진 곁에 늘 다른 군세를 두십시오.' },
    intro: '에이로쿠 3년 5월 17일, 이마가와 요시모토의 본대가 지류에 이르렀습니다. 내일이면 구쓰카케성입니다.',
    places: [
      ['기요스', 'castle', 1, 3, 10, 60, { cap: 3000 }], ['나고야', 'castle', 1, 2, 2, 40, { kj: '那古野', cap: 1500 }], ['아쓰타', 'town', 1, 0, 3, 0, { kj: '熱田' }], ['이치노미야', 'town', 1, 0, 1],
      ['쓰시마', 'town', 1, 0, 2, 0, { at: [136.727, 35.165], kj: '津島' }],
      ['단게·젠쇼지 보루', 'castle', 1, 2, 2, 15, { cap: 800, at: [136.940, 35.097], kj: '善照寺砦', room: 3000 }], ['와시즈·마루네 보루', 'castle', 1, 1, 2, 10, { cap: 600, at: [136.942, 35.0665], kj: '丸根砦', room: 1500 }],
      ['가리야', 'castle', 1, 2, 1, 40, { at: [136.993, 34.990], kj: '刈谷', cap: 1200 }],
      ['나루미', 'castle', 2, 2, 3, 20, { steep: 0.4, at: [136.9465, 35.0822], kj: '鳴海', cap: 1500 }], ['오다카', 'castle', 2, 2, 3, 12, { steep: 0.3, room: 6000, at: [136.9345, 35.0637], kj: '大高', cap: 2500 }],
      ['구쓰카케', 'castle', 2, 2, 2, 30, { at: [137.0225, 35.0705], kj: '沓掛', cap: 5000 }], ['지류', 'town', 2, 0, 1, 0, { at: [137.043, 35.010], kj: '池鯉鮒' }],
      ['오카자키', 'castle', 2, 3, 4, 60], ['요시다', 'castle', 2, 2, 2, 60], ['하마마쓰', 'castle', 2, 2, 1, 60, { nm: '히쿠마', kj: '引馬' }], ['가케가와', 'castle', 2, 2, 1, 60], ['슨푸', 'town', 2, 0, 5, 0, { kj: '駿府' }],
      ['오케하자마', 'pass', 0, 0, 1, 0, { at: [136.9705, 35.0545], kj: '桶狭間', site: 'hills' }],
    ],
    subs: {
      nobu: [['모리 요시나리', 4, '森'], ['이케다 쓰네오키', 3, '池'], ['야나다 마사쓰나', 3, '梁'], ['마에다 도시이에', 3, '前']],
      yoshi: [['마쓰이 무네노부', 3, '松']], motoyasu: [['사카이 다다쓰구', 3, '酒'], ['이시카와 이에나리', 3, '石']],
    },
    armies: [
      { side: 1, tag: 'nobu', nm: '오다 본대', ldr: '오다 노부나가', mon: '織', sk: 5, men: 3000, mix: 'sen0', q: 1.45, at: '기요스', inPl: true, hq: true, mor: 90 },
      { side: 1, tag: 'shiba', nm: '시바타 군', ldr: '시바타 가쓰이에', mon: '柴', sk: 4, men: 1000, mix: 'sen0', q: 1.2, at: '나고야' },
      { side: 1, tag: 'hayashi', nm: '기요스 수비대', ldr: '하야시 히데사다', mon: '林', sk: 2, men: 800, mix: 'sen0', q: 0.95, at: '기요스', inPl: true, gar: true },
      { side: 1, tag: 'sakuN', nm: '젠쇼지 수비대', ldr: '사쿠마 노부모리', mon: '佐', sk: 3, men: 1000, mix: 'sen0', q: 1.1, at: '단게·젠쇼지 보루', inPl: true, gar: true, note: '단게 · 젠쇼지 · 나카지마 세 보루' },
      { side: 1, tag: 'sakuM', nm: '와시즈·마루네 수비대', ldr: '사쿠마 모리시게', mon: '佐', sk: 3, men: 800, mix: 'sen0', q: 1.1, at: '와시즈·마루네 보루', inPl: true, gar: true, note: '와시즈는 오다 히데토시가 지킨다' },
      { side: 1, tag: 'mizuno', nm: '미즈노 군', ldr: '미즈노 노부모토', mon: '水', sk: 3, men: 900, mix: 'sen0', q: 1, at: '가리야', inPl: true, gar: true },
      { side: 2, tag: 'yoshi', nm: '이마가와 본대', ldr: '이마가와 요시모토', mon: '今', sk: 4, men: 5000, mix: 'sen0', q: 1, at: '지류', hq: true },
      { side: 2, tag: 'motoyasu', nm: '미카와 선봉', ldr: '마쓰다이라 모토야스', mon: '葵', sk: 4, men: 2500, mix: 'sen0', q: 1.15, at: [137.030, 35.030], note: '오다카에 병량을 넣는 임무 · 훗날의 도쿠가와 이에야스' },
      { side: 2, tag: 'asahina', nm: '아사히나 군', ldr: '아사히나 야스토모', mon: '朝', sk: 3, men: 2000, mix: 'sen0', q: 1.05, at: [137.030, 35.030] },
      { side: 2, tag: 'ii', nm: '이이 군', ldr: '이이 나오모리', mon: '井', sk: 3, men: 1200, mix: 'sen0', q: 1.05, at: '구쓰카케' },
      { side: 2, tag: 'miura', nm: '미우라 군', ldr: '미우라 요시나리', mon: '三', sk: 3, men: 3000, mix: 'sen0', q: 0.95, at: '오카자키' },
      { side: 2, tag: 'katsura', nm: '가쓰라야마 군', ldr: '가쓰라야마 노부사다', mon: '葛', sk: 3, men: 4000, mix: 'sen0', q: 0.95, at: '오카자키', note: '기요스 쪽으로 나갈 별대' },
      { side: 2, tag: 'udono', nm: '오다카 수비대', ldr: '우도노 나가테루', mon: '鵜', sk: 2, men: 900, mix: 'sen0', q: 0.95, at: '오다카', inPl: true, gar: true },
      { side: 2, tag: 'okabe', nm: '나루미 수비대', ldr: '오카베 모토노부', mon: '岡', sk: 4, men: 800, mix: 'sen0', q: 1.2, at: '나루미', inPl: true, gar: true },
      { side: 2, tag: 'asai', nm: '구쓰카케 수비대', ldr: '아사이 마사토시', mon: '浅', sk: 2, men: 1500, mix: 'sen0', q: 0.95, at: '구쓰카케', inPl: true, gar: true },
    ],
    events: [
      { id: 'gungi', at: 1 * D + 14, side: 1, msg: '{D} 저녁: 기요스에서 군의가 열렸으나, 노부나가는 세상 이야기만 하다 가신들을 돌려보냈습니다.' },
      { id: 'atsumori', at: 1 * D + 21, side: 1, msg: '{D} 새벽: 노부나가가 아쓰모리 한 가락을 추고 서둘러 갑옷을 걸칩니다. 성안의 군사들 기세가 오릅니다.', run: G => { const a = byTag(G, 'nobu'); if (a) a.mor = Math.min(100, a.mor + 8); } },
      { id: 'niwaka', when: G => { // 요시모토가 성 밖에서 쉬고, 노부나가가 십 리 안에 다가왔으며, 곁에 다른 큰 군세가 없을 때
        const y = byTag(G, 'yoshi'), n = byTag(G, 'nobu'); if (!y || !n || y.inPl >= 0 || n.inPl >= 0 || y.st === 'march' || SIM.hyp(y.x - n.x, y.y - n.y) > 6) return false;
        let s = 0; for (const a of G.armies) if (!a.dead && a !== y && a.side === 2 && a.inPl < 0 && SIM.hyp(a.x - y.x, a.y - y.y) < 2.4) s += SIM.menOf(a); return s < 4000; },
        side: 1, msg: '{D}: 녹나무가 쓰러질 만큼 큰비와 우박이 이마가와 본진의 얼굴 쪽으로 몰아쳤습니다. 오다 군은 비에 가려 산기슭까지 다가섰습니다.', run: G => { const y = byTag(G, 'yoshi'), n = byTag(G, 'nobu'); y.mor = Math.max(30, y.mor - 45); y.ent = 0; y.ord = 'hold'; y.fat = Math.min(100, y.fat + 20); n.mor = 100; G.flags.niwaka = G.t; } },
      { id: 'forts', when: G => own(G, '와시즈·마루네 보루') === 2, side: 2, msg: '{D}: 와시즈와 마루네 보루가 떨어졌습니다. 요시모토는 진중에서 요곡 석 가락을 부르게 하며 기뻐합니다.' },
    ],
    onBattleEnd: (G, B) => {
      const l = beat(G, B, 2, 'yoshi'); if (l >= 0.12 || (l >= 0 && (B.shock >= 9 || G.flags.niwaka != null && B.t0 - G.flags.niwaka < 6))) { G.flags.yoshi = true; SIM.say(G, '이마가와 본진이 무너졌습니다. 요시모토는 가마를 버리고 물러나다 모리 신스케의 손에 쓰러졌습니다.', { kind: 'event', big: true, x: B.x, y: B.y }); }
      const n = beat(G, B, 1, 'nobu'); if (n >= 0.45) { G.flags.nobu = true; }
    },
    onDestroy: (G, a) => { if (a.tag === 'yoshi') G.flags.yoshi = true; if (a.tag === 'nobu') G.flags.nobu = true; },
    win: G => {
      if (G.flags.yoshi) return { side: 1, why: '이마가와 요시모토가 쓰러졌습니다. 총대장을 잃은 이마가와 군은 스루가로 무너져 돌아갑니다. 노부나가의 이름이 천하에 알려졌습니다.', kind: 'decisive' };
      if (G.flags.nobu) return { side: 2, why: '오다 본대가 들에서 무너졌습니다. 오와리에 요시모토를 막을 군세는 남지 않았습니다.', kind: 'decisive' };
      if (own(G, '기요스') === 2) return { side: 2, why: '기요스성이 떨어졌습니다. 오와리는 이마가와의 것이 되었습니다.', kind: 'decisive' };
      return null;
    },
    timeWin: G => held(G, 2, ['단게·젠쇼지 보루', '와시즈·마루네 보루', '아쓰타', '나고야', '나루미', '오다카']) >= 5
      ? { side: 2, why: '이마가와가 오와리 남쪽을 모두 손에 넣었습니다. 노부나가는 기요스에 갇혔습니다.', kind: 'time' }
      : { side: 1, why: '장마가 끝나도록 이마가와는 아쓰타를 넘지 못했습니다. 병량이 다한 요시모토가 군을 돌립니다.', kind: 'time' },
    ai: {
      1: G => {
        const y = byTag(G, 'yoshi'), n = byTag(G, 'nobu'), post = {}, goals = [{ key: '기요스', w: 6, hold: true }, { key: '아쓰타', w: 4, hold: true }, { key: '단게·젠쇼지 보루', w: 3, hold: true }];
        // 요시모토의 본진이 성 밖에 나와 있으면 곧장 노린다. 그 전에는 아쓰타·젠쇼지에서 숨을 죽인다
        const out = y && y.inPl < 0 && y.st !== 'rout', close = y && (near(G, y, '오케하자마', 2.2) || near(G, y, '아쓰타', 9));
        if (out && close) { post.nobu = { attack: 'yoshi' }; post.shiba = { attack: 'yoshi' }; }
        else if (G.t < 41) { post.nobu = { go: '기요스', enter: true, stay: true, firm: true }; post.shiba = { go: '나고야', enter: true, stay: true, firm: true }; }
        else if (G.t < 66) { post.nobu = { go: '단게·젠쇼지 보루', stay: true, firm: true }; post.shiba = { go: '단게·젠쇼지 보루', stay: true, firm: true }; }
        else { post.nobu = { go: G.t < 3.5 * D ? '단게·젠쇼지 보루' : '나고야', enter: true, stay: true, firm: true }; post.shiba = { go: '나고야', enter: true, stay: true }; }
        
        return { goals, post, agg: 1.3, reach: 30, massK: 1, fear: 2.2 };
      },
      2: G => {
        const t = G.t, post = {}, fortW = own(G, '와시즈·마루네 보루') === 2, fortZ = own(G, '단게·젠쇼지 보루') === 2;
        const goals = [{ key: '오다카', w: 4, hold: true }, { key: '나루미', w: 4, hold: true }, { key: '구쓰카케', w: 3, hold: true }];
        // 본대: 구쓰카케 → 오케하자마에서 숨을 돌리고 → 오다카
        post.yoshi = t < 48 ? { go: '구쓰카케', enter: true, stay: true, firm: true } : t < 60 ? { go: '오케하자마', stay: true, firm: true } : { go: '오다카', enter: true, stay: true, firm: true };
        if (t > 6 * D) post.yoshi = fortZ ? { go: '나루미', enter: true, stay: true } : { go: '오다카', enter: true, stay: true };
        if (!fortW && t < 40) { post.motoyasu = { go: '오다카', enter: true, stay: true, firm: true }; post.asahina = { go: '오다카', stay: true, firm: true }; } // 병량을 들인 뒤 19일 새벽에 친다
        else if (!fortW) { post.motoyasu = { go: '와시즈·마루네 보루', assaultK: 1.6 }; post.asahina = { go: '와시즈·마루네 보루', assaultK: 1.6 }; }
        else if (!fortZ) { goals.push({ key: '단게·젠쇼지 보루', w: 9 }); post.motoyasu = t < 4 * D ? { go: '오다카', enter: true, stay: true, firm: true } : null; post.asahina = t < 4 * D ? { go: '와시즈·마루네 보루', enter: true, stay: true, firm: true } : null; }
        else goals.push({ key: '아쓰타', w: 9 }, { key: '나고야', w: 6 }, { key: '기요스', w: 10 });
        post.miura = t < 4 * D && G.seed % 5 > 2 ? { follow: 'yoshi' } : t < 4 * D ? { go: '구쓰카케', stay: true, firm: true } : null; post.ii = t < 4 * D && G.seed % 5 < 3 ? { go: '구쓰카케', enter: true, stay: true, firm: true } : { follow: 'yoshi' };
        post.katsura = t < 4 * D ? { go: '지류', stay: true, firm: true } : null;
        for (const k in post) if (!post[k]) delete post[k];
        return { goals, post, agg: 0.9, reach: 36, massK: 1.2, siegeDays: 4 };
      },
    },
  });
})();
