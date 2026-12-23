/* ===== scen_mikatagahara.js ===== */
'use strict';
/* ============================================================
   1572~73 미카타가하라 (元龜三年)
   서쪽으로 나선 신겐의 큰 군세와, 하마마쓰의 이에야스. 후타마타성의 물과 노부나가의 짧은 원군
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, beat } = SIM.H;
  SCEN.push({
    id: 'mk72', map: 'japan', xr: true, era: 'sen', name: '1572 미카타가하라', op: '이누이에서 후타마타·하마마쓰를 거쳐 미카와까지',
    year: 1572, start: [1572, 11, 28, 6], days: 80, minDay: 8, cmb: 1, sgK: 0.32, grit: { 1: 0.45 },
    sides: { 1: { nm: '도쿠가와·오다군', kj: '德川方', c: '#2f5a4a', ink: '#eef6f0' }, 2: { nm: '다케다군', kj: '武田方', c: '#8b2e2a', ink: '#fbf1e6' } },
    dateNote: '그레고리력 환산. 겐키 3년 음력 10월 13일',
    lunar: [[1572, 11, 16, 10], [1572, 12, 15, 11], [1573, 1, 14, 12], [1573, 2, 12, 1], [1573, 3, 14, 2]], nengo: [[1572, 1, 1, '겐키 3년'], [1573, 2, 12, '겐키 4년']],
    desc: '겐키 3년 (1572) 겨울, 다케다 신겐이 호조와 화친을 맺고 2만 5천이 넘는 군세를 이끌어 서쪽으로 나섰습니다. 본대는 신슈에서 이누이로 내려와 도토미의 작은 성들을 하루 만에 삼켰고, 야마가타 마사카게는 미카와로, 아키야마 노부토모는 미노의 이와무라성으로 향합니다. 도쿠가와 이에야스가 하마마쓰에서 움직일 수 있는 군사는 8천 남짓입니다. 노부나가는 아자이·아사쿠라와 혼간지에 묶여 많은 원군을 보낼 수 없습니다.',
    goal: {
      1: '하마마쓰와 이에야스를 지키며 시간을 버십시오. 후타마타성은 물이 귀하지만 오래 버틸 수 있습니다. 노부나가의 원군 3천은 해가 바뀔 무렵에야 옵니다. 신겐이 하마마쓰를 지나쳐 갈 때 뒤를 칠지, 성에 남을지는 여러분이 정합니다. 기한까지 하마마쓰와 미카와의 성들을 지키면 이깁니다.',
      2: '후타마타를 떨어뜨리고 하마마쓰로 나아가십시오. 굳은 성을 치는 데 시간을 쓰기보다, 미카와로 가는 척 이에야스를 들로 끌어내는 편이 낫습니다. 이에야스를 쓰러뜨리거나 하마마쓰를 빼앗으면 이기고, 기한까지 후타마타와 도토미·미카와의 성 셋을 손에 넣어도 이깁니다.' },
    intro: '겐키 3년 10월 13일, 신겐의 본대가 이누이성에 들었습니다. 다다라이와 이이다의 성은 이미 떨어졌습니다.',
    places: [
      ['하마마쓰', 'castle', 1, 3, 12, 120, { steep: 0.9, cap: 8000, room: 16000 }], ['후타마타', 'castle', 1, 3, 4, 50, { steep: 1.5, kj: '二俣', cap: 1500 }], ['가케가와', 'castle', 1, 3, 3, 90, { steep: 1.2, cap: 2000 }], ['다카텐진', 'castle', 1, 3, 3, 70, { steep: 1, at: [138.036, 34.698], kj: '高天神', cap: 1500 }],
      ['구노', 'castle', 1, 1, 1, 50, { at: [137.935, 34.760], kj: '久野', cap: 600 }], ['요시다', 'castle', 1, 3, 3, 90, { steep: 1.1, cap: 3000 }], ['노다', 'castle', 1, 2, 2, 40, { steep: 0.7, at: [137.4535, 34.880], kj: '野田', cap: 700 }], ['오카자키', 'castle', 1, 3, 5, 90, { steep: 1.2, cap: 3000 }],
      ['이와무라', 'castle', 1, 3, 2, 25, { steep: 0.6, kj: '岩村', cap: 1000 }], ['기요스', 'castle', 1, 3, 2, 60], ['기후', 'castle', 1, 4, 4, 90], ['아라이', 'town', 1, 0, 1], ['신시로', 'town', 0, 0, 1],
      ['미카타가하라', 'pass', 0, 0, 2, 0, { at: [137.7135, 34.7665], kj: '三方ヶ原', site: 'plain' }], ['이이노야', 'town', 0, 0, 1, 0, { at: [137.683, 34.828], kj: '井伊谷' }],
      ['이누이', 'castle', 2, 2, 2, 60, { at: [137.8785, 34.9585], kj: '犬居', cap: 2000 }], ['나가시노', 'castle', 2, 2, 2, 40, { at: [137.5605, 34.9240], kj: '長篠', cap: 700 }], ['쓰쿠데', 'castle', 2, 2, 1, 40, { at: [137.424, 34.975], kj: '作手', cap: 1000 }],
      ['다나카', 'castle', 2, 2, 1, 60, { at: [138.275, 34.873], kj: '田中' }], ['슨푸', 'town', 2, 0, 3], ['이다', 'castle', 2, 2, 2, 90], ['다카토', 'castle', 2, 3, 2, 90], ['고후', 'town', 2, 0, 8, 0, { nm: '쓰쓰지가사키', kj: '躑躅ヶ崎' }],
    ],
    subs: {
      ieyasu: [['혼다 다다카쓰', 4, '本'], ['사카키바라 야스마사', 4, '榊'], ['오쿠보 다다요', 3, '大']], sakai: [['오스가 야스타카', 3, '須']],
      enpei: [['히라테 히로히데', 2, '平'], ['미즈노 노부모토', 3, '水']], shingen: [['나이토 마사토요', 4, '内'], ['쓰치야 마사쓰구', 3, '土'], ['다케다 노부카도', 3, '廉'], ['아나야마 노부타다', 3, '穴']],
      katsuyori: [['사나다 노부쓰나', 3, '真']], baba: [['오야마다 노부시게', 3, '小']],
    },
    armies: [
      { side: 1, tag: 'ieyasu', nm: '도쿠가와 본대', ldr: '도쿠가와 이에야스', mon: '葵', sk: 5, men: 5000, q: 1.2, at: '하마마쓰', inPl: true, hq: true },
      { side: 1, tag: 'ishikawa', nm: '이시카와 군', ldr: '이시카와 가즈마사', mon: '石', sk: 4, men: 2000, q: 1.1, at: '하마마쓰', inPl: true },
      { side: 1, tag: 'sakai', nm: '사카이 군', ldr: '사카이 다다쓰구', mon: '酒', sk: 4, men: 2500, q: 1.1, at: '요시다', inPl: true },
      { side: 1, tag: 'enpei', nm: '오다 원군', ldr: '사쿠마 노부모리', mon: '織', sk: 3, men: 3000, mix: 'senG', q: 1, at: '오카자키', note: '사쿠마 노부모리 · 히라테 히로히데 · 미즈노 노부모토', lock: { until: 40 * D, why: '노부나가의 명을 기다립니다. 원군은 1월 7일 (음력 11월 24일)에야 떠납니다' } },
      { side: 1, tag: 'hamaR', nm: '하마마쓰 수비대', ldr: '도리이 모토타다', mon: '鳥', sk: 3, men: 1200, q: 1.05, at: '하마마쓰', inPl: true, gar: true },
      { side: 1, tag: 'nakane', nm: '후타마타 수비대', ldr: '나카네 마사테루', mon: '中', sk: 3, men: 1200, q: 1.05, at: '후타마타', inPl: true, gar: true },
      { side: 1, tag: 'ienari', nm: '가케가와 수비대', ldr: '이시카와 이에나리', mon: '石', sk: 3, men: 1800, q: 1.05, at: '가케가와', inPl: true, gar: true },
      { side: 1, tag: 'ogasa', nm: '다카텐진 수비대', ldr: '오가사와라 나가타다', mon: '小', sk: 3, men: 1000, q: 1, at: '다카텐진', inPl: true, gar: true },
      { side: 1, tag: 'suganuma', nm: '노다 수비대', ldr: '스가누마 사다미쓰', mon: '菅', sk: 3, men: 500, q: 1.15, at: '노다', inPl: true, gar: true },
      { side: 1, tag: 'nobuyasu', nm: '오카자키 수비대', ldr: '마쓰다이라 노부야스', mon: '葵', sk: 3, men: 2000, q: 1.05, at: '오카자키', inPl: true, gar: true },
      { side: 1, tag: 'iwamura', nm: '이와무라 수비대', ldr: '도야마 가신단', mon: '遠', sk: 2, men: 500, q: 0.9, at: '이와무라', inPl: true, gar: true },
      { side: 2, tag: 'shingen', nm: '다케다 본대', ldr: '다케다 신겐', mon: '武', sk: 5, men: 11000, mix: 'senB', q: 1.2, at: '이누이', hq: true, mor: 92 },
      { side: 2, tag: 'katsuyori', nm: '가쓰요리 군', ldr: '다케다 가쓰요리', mon: '勝', sk: 4, men: 4000, mix: 'senB', q: 1.2, at: '이누이' },
      { side: 2, tag: 'baba', nm: '바바 군', ldr: '바바 노부하루', mon: '馬', sk: 5, men: 4000, mix: 'senB', q: 1.2, at: [137.86, 34.94] },
      { side: 2, tag: 'yamagata', nm: '야마가타 군', ldr: '야마가타 마사카게', mon: '山', sk: 5, men: 5000, mix: 'senB', q: 1.25, at: '나가시노' },
      { side: 2, tag: 'akiyama', nm: '아키야마 군', ldr: '아키야마 노부토모', mon: '秋', sk: 4, men: 3000, q: 1.1, at: '이다' },
      { side: 2, tag: 'hojo', nm: '호조 원군', ldr: '호조 원군', mon: '北', sk: 3, men: 2000, q: 1, at: '다나카' },
      { side: 2, tag: 'amano', nm: '이누이 수비대', ldr: '아마노 가게쓰라', mon: '天', sk: 2, men: 700, q: 0.95, at: '이누이', inPl: true, gar: true },
      { side: 2, tag: 'nagaS', nm: '나가시노 수비대', ldr: '나가시노 스가누마 가', mon: '菅', sk: 2, men: 400, q: 0.95, at: '나가시노', inPl: true, gar: true },
    ],
    events: [
      { id: 'raft', when: G => { const p = G.PL['후타마타']; return p && p.side === 1 && p.sg && G.t - p.sg.t0 > 26 * D; }, side: 2, msg: '{D}: 다케다 군이 덴류강 위쪽에서 뗏목을 떠내려 보내 후타마타성의 물 긷는 망루를 부쉈습니다. 성안의 물이 마릅니다.', run: G => { const p = G.PL['후타마타']; p.food = Math.min(p.food, 6); } },
      { id: 'enpei', at: 40 * D, side: 1, msg: '{D}: 노부나가가 보낸 원군 3천이 오카자키를 떠납니다. 사쿠마 노부모리와 히라테 히로히데가 이끕니다.' },
    ],
    onBattleEnd: (G, B) => {
      if (B.assault >= 0) return; const l = beat(G, B, 1, 'ieyasu');
      if (l >= 0.5) G.flags.ie = true; else if (l >= 0.12 && !G.flags.karashi) { G.flags.karashi = true; SIM.say(G, '이에야스가 얼마 안 되는 말 탄 무사에 둘러싸여 하마마쓰로 달립니다. 가신들이 이름을 대신 외치며 막아섭니다.', { kind: 'event', big: true, side: 1, x: B.x, y: B.y }); G.flags.field = true; }
      if (beat(G, B, 2, 'shingen') >= 0.35) G.flags.sh = true;
    },
    onDestroy: (G, a) => { if (a.tag === 'ieyasu') G.flags.ie = true; if (a.tag === 'shingen') G.flags.sh = true; },
    win: G => {
      if (G.flags.ie) return { side: 2, why: '도쿠가와 이에야스가 쓰러졌습니다. 도토미와 미카와는 다케다 앞에 열렸습니다.', kind: 'decisive' };
      if (G.flags.sh) return { side: 1, why: '신겐의 본진이 무너졌습니다. 서쪽으로 가려던 뜻은 도토미에서 꺾였습니다.', kind: 'decisive' };
      if (own(G, '하마마쓰') === 2) return { side: 2, why: '하마마쓰성이 떨어졌습니다. 이에야스는 도토미를 잃었습니다.', kind: 'decisive' };
      return null;
    },
    timeWin: G => {
      const n = held(G, 2, ['후타마타', '가케가와', '다카텐진', '구노', '노다', '요시다', '오카자키', '이와무라']), f = G.flags.field;
      return own(G, '후타마타') === 2 && n >= (f ? 4 : 5) ? { side: 2, why: '신겐이 도토미와 미카와의 성들을 차례로 손에 넣었습니다. 이에야스는 하마마쓰에 갇힌 채 봄을 맞습니다.', kind: 'time' }
        : { side: 1, why: '봄이 오도록 하마마쓰와 미카와가 버텼습니다. 병이 깊어진 신겐이 가이로 군을 돌립니다.', kind: 'time' };
    },
    ai: {
      1: G => {
        const s = byTag(G, 'shingen'), d = G.t / D, post = {}, goals = [{ key: '하마마쓰', w: 12, hold: true }, { key: '요시다', w: 4, hold: true }, { key: '오카자키', w: 5, hold: true }];
        const e = byTag(G, 'enpei'), ready = G.seed % 2 && e && near(G, e, '하마마쓰', 6), pass = s && s.inPl < 0 && (near(G, s, '미카타가하라', 6) || near(G, s, '이이노야', 6));
        if (ready && pass) for (const t of ['ieyasu', 'ishikawa', 'enpei']) post[t] = { attack: 'shingen' };
        else for (const t of ['ieyasu', 'ishikawa']) post[t] = { go: '하마마쓰', enter: true, stay: true, firm: true };
        if (!(ready && pass)) post.enpei = { go: '하마마쓰', enter: true, stay: true };
        post.sakai = d > 45 ? { go: '요시다', enter: true, stay: true } : { go: '요시다', enter: true, stay: true };
        return { goals, post, agg: 0.8, reach: 24, massK: 1.3, fear: 1.5 };
      },
      2: G => {
        const d = G.t / D, post = {}, F2 = own(G, '후타마타') === 2, goals = [{ key: '이누이', w: 2, hold: true }, { key: '나가시노', w: 2, hold: true }], ie = byTag(G, 'ieyasu');
        if (!F2) { for (const t of ['shingen', 'katsuyori', 'baba']) post[t] = { go: '후타마타', assaultK: d > 14 ? 3 : 6 }; post.yamagata = d < 6 ? { go: '이이노야' } : { go: '후타마타', assaultK: 4 }; }
        else {
          if (!G.flags.f2) G.flags.f2 = G.t; const q = (G.t - G.flags.f2) / D;
          const all = ['shingen', 'katsuyori', 'baba', 'yamagata', 'hojo'];
          if (ie && ie.inPl < 0 && ie.st !== 'rout' && near(G, ie, '하마마쓰', 14)) for (const t of all) post[t] = { attack: 'ieyasu' };
          else if (q < 8) for (const t of all) post[t] = { go: '미카타가하라', stay: true };           // 끌어낸다
          else if (own(G, '노다') === 1 && q < 34) for (const t of all) post[t] = { go: '노다', assaultK: 4 }; // 미카와로
          else goals.push({ key: '요시다', w: 8 }, { key: '구노', w: 4 }, { key: '가케가와', w: 5 }, { key: '다카텐진', w: 5 }, { key: '오카자키', w: 6 });
          post.hojo = { follow: 'shingen' };
        }
        if (!F2) post.hojo = d < 8 ? { go: '다나카', stay: true } : { go: '구노', assaultK: 3 };
        post.akiyama = own(G, '이와무라') === 1 ? { go: '이와무라', assaultK: 4 } : { go: '이와무라', stay: true };
        return { goals, post, agg: 1.1, reach: 44, massK: 1.2, siegeDays: 16 };
      },
    },
  });
})();
