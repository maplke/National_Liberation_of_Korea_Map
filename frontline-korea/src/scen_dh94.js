/* ===== scen_dh94.js ===== */
'use strict';
/* ============================================================
   1894 동학농민전쟁 (高宗三十一年): 두 번째 봉기, 공주 우금치
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, beat, powNear } = SIM.H;
  const spawn = (G, d) => SIM.addArmy(G, d);
  SCEN.push({
    id: 'dh94', map: 'korea', era: 'bak', name: '1894 동학농민전쟁', op: '논산에서 공주 우금치를 넘어 한성으로',
    year: 1894, start: [1894, 11, 9, 6], days: 62, minDay: 12, cmb: 1, sgK: 0.9, grit: { 1: 1.25, 2: 0.45 }, contact: 2, join: 4.5,
    sides: { 1: { nm: '농민군', kj: '農民軍', c: '#2f5d4a', ink: '#eef5ee' }, 2: { nm: '관군·일본군', kj: '官軍·日本軍', c: '#8b2e2a', ink: '#fbf1e6' } },
    dateNote: '양력. 고종 31년 음력 10월 12일',
    lunar: [[1894, 9, 29, 9], [1894, 10, 29, 10], [1894, 11, 27, 11], [1894, 12, 27, 12], [1895, 1, 26, 1]],
    nengo: [[1894, 1, 1, '고종 31년']],
    desc: '고종 31년 (1894) 가을, 봄에 황토현과 전주에서 이긴 농민군이 다시 일어섰습니다. 이번 상대는 경복궁을 짓밟은 일본군입니다. 전봉준의 남접과 손병희의 북접이 논산에서 만나 공주로 향합니다. 수는 몇만이지만 손에 든 것은 죽창과 화승총입니다. 공주 감영에는 신식 총을 든 경군과 일본군이 모여들고, 두 곳 사이에 우금치라는 낮은 고개가 있습니다.',
    goal: {
      1: '정면으로 우금치를 오르면 회선포와 신식 총이 기다립니다. 수가 많은 이점을 살려 효포와 이인, 두 길로 나누어 고개를 돌고, 밤과 안개와 산을 쓰십시오. 적이 다 모이기 전에 공주를 빼앗아 닷새를 지키면 이깁니다. 공주를 넘지 못해도 기한까지 전주를 지키면 절반의 승리입니다. 전봉준을 잃으면 집니다.',
      2: '공주의 고개를 지키며 증원을 기다리십시오. 일본군 후비 보병 19대대가 세 길로 내려옵니다. 농민군의 기세가 꺾이면 논산과 전주로 밀고 내려가 전봉준의 본대를 무너뜨리면 이깁니다.' },
    intro: '고종 31년 10월 12일, 논산 들이 흰옷과 깃발로 덮였습니다. 보국안민 (輔國安民), 척왜 (斥倭). 북소리가 공주로 움직이기 시작합니다.',
    places: [
      ['공주', 'castle', 2, 2, 12, 60, { nm: '공주 감영', kj: '公州監營', cap: 6000, room: 40000, big: true }], ['우금치', 'pass', 2, 0, 3, 0, { at: [127.112, 36.445], kj: '牛禁峙' }], ['이인', 'town', 2, 0, 1, 0, { at: [127.075, 36.385], kj: '利仁' }], ['효포', 'town', 2, 0, 1, 0, { at: [127.157, 36.436], kj: '孝浦' }], ['노성', 'town', 1, 0, 1, 0, { at: [127.135, 36.285], kj: '魯城' }], ['논산', 'town', 1, 0, 3], ['부여', 'town', 1, 0, 1], ['여산', 'town', 1, 0, 1], ['삼례', 'town', 1, 0, 2, 0, { at: [127.075, 35.915], kj: '參禮' }],
      ['전주', 'castle', 1, 2, 8, 60, { cap: 8000, big: true }], ['태인', 'town', 1, 0, 1], ['정읍', 'town', 1, 0, 1], ['고부', 'town', 1, 0, 1], ['남원', 'castle', 1, 2, 2, 60], ['광주', 'town', 1, 0, 1], ['장성', 'town', 1, 0, 1], ['순창', 'town', 1, 0, 1], ['나주', 'castle', 2, 3, 3, 120, { cap: 4000 }], ['장흥', 'town', 1, 0, 1], ['금산', 'town', 2, 0, 1], ['고산', 'town', 1, 0, 1], ['회덕', 'town', 1, 0, 1], ['옥천', 'town', 1, 0, 1], ['보은', 'town', 1, 0, 2],
      ['청주', 'castle', 2, 2, 4, 60, { cap: 3000 }], ['목천', 'castle', 1, 2, 2, 25, { nm: '세성산', kj: '細城山', cap: 4000, steep: 0.6, at: [127.24, 36.78] }], ['천안', 'town', 2, 0, 1], ['직산', 'town', 2, 0, 1], ['홍주', 'castle', 2, 3, 3, 90, { cap: 4000 }], ['예산', 'town', 1, 0, 1], ['해미', 'castle', 1, 2, 1, 30], ['서산', 'town', 1, 0, 1], ['충주', 'castle', 2, 1, 2, 60], ['음성', 'town', 1, 0, 1], ['괴산', 'town', 1, 0, 1],
      ['수원', 'castle', 2, 4, 4, 120, { nm: '화성', kj: '華城', cap: 6000 }], ['안성', 'town', 2, 0, 1], ['이천', 'town', 2, 0, 1], ['한양', 'castle', 2, 3, 10, 150, { nm: '한성', kj: '漢城', cap: 14000, room: 60000 }], ['제물포', 'port', 2, 0, 3], ['상주', 'town', 2, 0, 1], ['대구', 'castle', 2, 2, 3, 90], ['진주', 'castle', 2, 2, 2, 60], ['하동', 'town', 1, 0, 1],
    ],
    subs: { jeonbj: [['최경선', 3, '崔']], sonbh: [['손천민', 2, '天']], igyutae: [['성하영', 4, '成'], ['백낙완', 3, '白']], gimgn: [['이사명', 2, '仕']], sonhj: [['오권선', 3, '吳']] },
    armies: [
      { side: 1, tag: 'jeonbj', nm: '남접 본대', ldr: '전봉준', mon: '全', sk: 5, men: 14000, mix: 'dh', q: 0.85, mor: 94, at: '논산', hq: true },
      { side: 1, tag: 'sonbh', nm: '북접', ldr: '손병희', mon: '孫', sk: 4, men: 12000, mix: 'dh', q: 0.72, mor: 90, at: '보은' },
      { side: 1, tag: 'gimgn', nm: '김개남 군', ldr: '김개남', mon: '開', sk: 4, men: 8000, mix: 'dh', q: 0.78, mor: 88, at: '남원', lock: { until: 7 * D, why: '49일을 채워야 움직인다는 참언을 따라 남원에 머물러 있습니다' } },
      { side: 1, tag: 'sonhj', nm: '손화중 군', ldr: '손화중', mon: '華', sk: 4, men: 7000, mix: 'dh', q: 0.78, mor: 88, at: '광주' },
      { side: 1, tag: 'seseong', nm: '세성산 농민군', ldr: '김복용', mon: '福', sk: 3, men: 3500, mix: 'dh', q: 0.7, at: '목천', inPl: true, gar: true },
      { side: 1, tag: 'naepo', nm: '내포 농민군', ldr: '박인호', mon: '寅', sk: 3, men: 8000, mix: 'dh', q: 0.7, at: '해미' },
      { side: 1, tag: 'jeonjuR', nm: '전주 집강소 군', ldr: '송희옥', mon: '玉', sk: 2, men: 2500, mix: 'dh', q: 0.7, at: '전주', inPl: true, gar: true },
      { side: 2, tag: 'gongjuR', nm: '충청 감영군', ldr: '박제순', mon: '朴', sk: 3, men: 1400, mix: 'yg', q: 0.95, at: '공주', inPl: true, gar: true },
      { side: 2, tag: 'igyutae', nm: '선봉진', ldr: '이규태', mon: '圭', sk: 3, men: 2200, mix: 'ki', q: 3.3, mor: 86, at: '천안', hq: true },
      { side: 2, tag: 'idh', nm: '장위영', ldr: '이두황', mon: '斗', sk: 4, men: 1200, mix: 'ki', q: 3.3, mor: 84, at: '안성' },
      { side: 2, tag: 'hongju', nm: '홍주성 수비군', ldr: '이승우', mon: '勝', sk: 4, men: 2200, mix: 'yg', q: 1.25, mor: 86, at: '홍주', inPl: true, gar: true },
      { side: 2, tag: 'cheongju', nm: '청주 병영', ldr: '이장회', mon: '章', sk: 3, men: 1400, mix: 'yg', q: 1.1, at: '청주', inPl: true, gar: true },
      { side: 2, tag: 'najuR', nm: '나주성 수성군', ldr: '민종렬', mon: '種', sk: 4, men: 3000, mix: 'yg', q: 1.2, mor: 90, at: '나주', inPl: true, gar: true, note: '도통장 정석진' },
      { side: 2, tag: 'hansR', nm: '한성 수비대', ldr: '신정희', mon: '申', sk: 3, men: 2000, mix: 'ki', q: 1.8, at: '한양', inPl: true, gar: true },
      { side: 2, tag: 'suwonR', nm: '화성 유수군', ldr: '화성 유수', mon: '水', sk: 2, men: 800, mix: 'yg', q: 0.95, at: '수원', inPl: true, gar: true },
      { side: 2, tag: 'chungjuR', nm: '충주 병참 수비대', ldr: '충주 병참사령부', mon: '站', sk: 3, men: 500, mix: 'jpm', q: 5, at: '충주', inPl: true, gar: true },
    ],
    events: [
      { id: 'morio', at: 5 * D, side: 2, msg: '{D}: 모리오 대위의 일본군 중대가 서로를 따라 공주로 내려옵니다.', run: G => { const k = ['천안', '수원', '한양'].find(k => own(G, k) === 2); if (k) spawn(G, { side: 2, tag: 'morio', nm: '서로 중대', ldr: '모리오 마사이치', mon: '森', sk: 4, men: 700, mix: 'jpm', q: 7.5, mor: 90, at: k }); } },
      { id: 'dai19', at: 9 * D, side: 2, msg: '{D}: 후비 보병 제19대대가 용산을 떠났습니다. 대대장 미나미 고시로가 세 길로 나누어 농민군을 서남 바닷가로 몰아붙이려 합니다.', run: G => { const k = own(G, '한양') === 2 ? '한양' : '수원'; if (own(G, k) !== 2) return; spawn(G, { side: 2, tag: 'minami', nm: '중로 본대', ldr: '미나미 고시로', mon: '南', sk: 4, men: 800, mix: 'jpm', q: 7.5, mor: 90, at: k }); spawn(G, { side: 2, tag: 'dong', nm: '동로 중대', ldr: '마쓰키 마사야스', mon: '松', sk: 3, men: 600, mix: 'jpm', q: 7, mor: 88, at: own(G, '이천') === 2 ? '이천' : k }); spawn(G, { side: 2, tag: 'kyodo', nm: '교도중대', ldr: '이진호', mon: '軫', sk: 3, men: 500, mix: 'ki', q: 3.2, at: k }); } },
      { id: 'kim', at: 7 * D, side: 1, msg: '{D}: 김개남이 남원을 나서 전주로 향합니다.', run: () => { } },
      { id: 'tong', at: 15 * D, side: 2, msg: '{D}: 통위영과 경리청의 군사가 더 내려왔습니다.', run: G => { const k = ['천안', '수원', '한양'].find(k => own(G, k) === 2); if (k) spawn(G, { side: 2, tag: 'tongwi', nm: '통위영', ldr: '장용진', mon: '統', sk: 3, men: 1200, mix: 'ki', q: 2.8, at: k }); } },
      { id: 'gyeongun', when: G => G.t > 26 * D && own(G, '공주') === 2, side: 1, msg: '{D}: 전봉준이 관군과 이서에게 글을 보냈습니다. "같은 조선 사람끼리 싸우지 말고 함께 왜를 치자."', run: G => { for (const a of G.armies) if (!a.dead && a.side === 2 && ['igyutae', 'gongjuR', 'tongwi'].includes(a.tag)) a.mor = Math.max(45, a.mor - 5); } },
    ],
    tick: G => {
      const d = G.t / D; if (G.t % (8 * D) || d < 8 || d > 26) return;
      const k = ['삼례', '전주', '태인'].find(k => own(G, k) === 1); if (k) spawn(G, { side: 1, tag: '', nm: '전라도 후원군', ldr: '접주 연합', mon: '接', sk: 2, men: 1500, mix: 'dh', q: 0.7, mor: 84, at: k });
    },
    onCapture: (G, p) => { if (p.key === '공주' && p.side === 1) { G.flags.gj = G.t; G.sides[1].adj += 15; G.sides[2].adj -= 15; SIM.say(G, '공주 감영에 농민군의 깃발이 올랐습니다. 충청도의 고을마다 문이 열립니다.', { kind: 'event', big: true, side: 1 }); } if (p.key === '전주' && p.side === 2) G.sides[1].adj -= 15; },
    onDestroy: (G, a) => { if (a.tag === 'jeonbj') G.flags.jbj = 1; if (['minami', 'morio', 'igyutae'].includes(a.tag)) G.sides[2].adj -= 8; },
    win: G => {
      if (G.flags.jbj) return { side: 2, why: '전봉준의 본대가 흩어졌습니다. 순창 피노리에서 옛 부하의 고변으로 녹두장군이 붙잡혔습니다.', kind: 'decisive' };
      if (own(G, '공주') === 1 && G.flags.gj && G.t > G.flags.gj + 5 * D) return { side: 1, why: '농민군이 공주를 지켜 냈습니다. 한성으로 가는 길이 열리고 팔도에서 농민이 일어섭니다.', kind: 'decisive' };
      return null;
    },
    timeWin: G => own(G, '공주') === 1 ? { side: 1, why: '해가 저물도록 공주가 농민군의 손에 있습니다.', kind: 'time' } : own(G, '전주') === 1 && G.sides[1].will > G.sides[2].will ? { side: 1, why: '공주는 넘지 못했으나 농민군은 전라도를 지키며 겨울을 납니다.', kind: 'time' } : { side: 2, why: '농민군은 공주를 넘지 못했습니다. 겨울 들판에서 토벌이 이어집니다.', kind: 'time' },
    ai: {
      1: G => {
        const d = G.t / D, post = {}, j = byTag(G, 'jeonbj'), gj = own(G, '공주');
        const goals = [{ key: '공주', w: 14, hold: gj === 1 }, { key: '전주', w: 7, hold: true }, { key: '논산', w: 5, hold: true }];
        const m = j ? SIM.menOf(j) / j.men0 : 0, spent = G.flags.spent || (G.flags.spent = (gj === 2 && (m < 0.55 || d > 32)) ? G.t : 0);
        if (!spent) {
          post.jeonbj = d < 10 ? { go: '논산', stay: true } : { go: gj === 1 ? '공주' : own(G, '이인') === 2 ? '이인' : own(G, '우금치') === 2 ? '우금치' : '공주', assaultK: 5, stay: gj === 1 };
          post.sonbh = d < 10 ? { go: '논산', stay: true } : { go: gj === 1 ? '공주' : own(G, '효포') === 2 ? '효포' : '공주', assaultK: 5, stay: gj === 1 };
          post.gimgn = d < 7 ? { go: '남원', stay: true } : { go: d < 16 ? '전주' : '청주', assaultK: 6 };
        } else { post.jeonbj = { go: own(G, '논산') === 1 && d < 40 ? '논산' : '전주', stay: true }; post.sonbh = { go: '논산', stay: true }; post.gimgn = { go: '전주', enter: true, stay: true }; }
        post.sonhj = { go: '광주', stay: true }; post.naepo = d < 18 ? { go: '예산', stay: true } : { go: '홍주', assaultK: 4 };
        return { goals, post, agg: 1.05, reach: 24, massK: 1.2, siegeDays: 8, strike: 3 };
      },
      2: G => {
        const d = G.t / D, post = {}, goals = [{ key: '공주', w: 16, hold: own(G, '공주') === 2 }, { key: '홍주', w: 5, hold: true }, { key: '청주', w: 5, hold: true }, { key: '나주', w: 3, hold: true }, { key: '한양', w: 6, hold: true }, { key: '수원', w: 3, hold: true }];
        const push = G.flags.push || (G.flags.push = ((G.flags.spent && G.t > G.flags.spent + 3 * D) || d > 36) && own(G, '공주') === 2 ? G.t : 0);
        for (const t of ['igyutae', 'morio', 'tongwi']) post[t] = own(G, '공주') === 1 ? { go: '공주', assaultK: 4 } : { go: '우금치', stay: true, firm: true };
        post.idh = own(G, '목천') === 1 && d < 16 ? { go: '목천', assaultK: 3 } : own(G, '공주') === 1 ? { go: '공주', assaultK: 4 } : { go: '효포', stay: true, firm: true };
        post.minami = own(G, '공주') === 1 ? { go: '공주', assaultK: 4 } : { go: '공주', stay: true }; post.kyodo = { follow: 'minami' }; post.dong = { go: own(G, '괴산') === 1 ? '괴산' : own(G, '보은') === 1 ? '보은' : '청주', stay: true };
        if (push) { const k = ['이인', '노성', '논산', '여산', '삼례', '전주', '태인', '정읍'].find(k => own(G, k) === 1); if (k) for (const t of ['igyutae', 'morio', 'tongwi', 'minami', 'idh']) post[t] = { go: k, assaultK: 3 }; goals.push({ key: '논산', w: 8 }, { key: '전주', w: 10 }); }
        return { goals, post, agg: 1, reach: 26, massK: 1.05, siegeDays: 8, strike: 4 };
      },
    },
  });
})();
