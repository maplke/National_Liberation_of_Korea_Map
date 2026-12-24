/* ===== scen_ryoto.js ===== */
'use strict';
/* ============================================================
   열도전 (列島戰) · 메이고쿠 안세이 9년 · 미노 계승혈전
   설정: 「열도전 통합 설정집」의 정사만 쓴다. 각본 사건은 없다.
   병력: 실효 석고 1만석당 250명 (아시가루 1인 = 40석)
   거성 배치·능력치·병종 비율 중 설정집에 없는 것은 게임용 제안치다.
   ============================================================ */
(() => {
  const D = 24, A = SIM.AIM, own = SIM.H.own;
  const K = 250; // 1만석당 병력
  const foeNear = (G, side, key, r) => { const p = G.PL[key]; let s = 0; if (p) for (const a of G.armies) if (!a.dead && a.side !== side && a.inPl < 0 && SIM.hyp(a.x - p.x, a.y - p.y) < r) s += SIM.menOf(a); return s; };
  const byTag = (G, t) => G.armies.find(a => !a.dead && (a.tag === t || (a.gens && a.gens.some(g => g.tag === t))));
  // 음력 한 달은 29·30일을 번갈아 쓴다. 세계에 양력은 없으므로 안에서만 쓰는 날짜에 얹는다
  const Y = 1531, L0 = Date.UTC(Y, 3, 7);
  const lunar = []; for (let i = 0, d = 0; i < 6; i++) { const t = new Date(L0 + d * 864e5); lunar.push([t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), 3 + i]); d += i % 2 ? 29 : 30; }

  SCEN.push({
    id: 'rt09', map: 'japan', era: 'rt', cal: 'lunar', name: '안세이 9년 · 미노 계승혈전', yearTxt: '안세이 9년 봄',
    op: '세키가하라·기후·나고야에서 오사카까지',
    year: Y, start: [Y, 4, 7, 6], days: 100, minDay: 6, cmb: 1, sgK: 0.75,
    sides: { 1: { nm: '사사키 측', kj: '佐咲方', c: '#2b2723', ink: '#efe6d2' }, 2: { nm: '미노·나츠메 측', kj: '美濃·夏目方', c: '#a8452c', ink: '#fbf1e6' } },
    dateNote: '음력. 안세이 9년 3월 1일',
    lunar, nengo: [[Y, 1, 1, '안세이 9년']],
    desc: '안세이 8년 11월, 전국대신 사사키 슈스케가 오사카에서 죽었습니다. 아들 토미라마가 제2대 전국대신에 올랐으나, 다음 사람을 정하는 법은 어디에도 없습니다. 이듬해 미노 자치령의 좌장 후와 겐스케가 묘지를 쿠로하라로 바꾸고 계승혈전을 선포했습니다. 나츠메가 황거 나고야를 점령하고 임시 조령을 냈습니다. 오오모리는 날인을 거부했습니다. 사사키를 겨누는 54만석이 황거 바로 옆에 있습니다.',
    goal: {
      1: '이름을 칭한 미노를 꺾으십시오. 기후를 곧장 치는 길과, 세키가하라와 나고야의 두 관문을 닫아 미노를 가두는 길이 있습니다. 오사카를 잃으면 집니다. 야마토 4가는 사사키 편이지만 제 성을 지킬 뿐 함께 움직이지 않습니다. 이세는 주인이 없는 땅입니다.',
      2: '사사키를 꺾어야 쿠로하라의 이름이 온전히 미노의 것이 됩니다. 오사카를 떨어뜨리거나, 들에서 토미라마를 꺾거나, 야마토를 떼어 내십시오. 그때까지 기후와 나고야를 지키십시오. 미노는 혼자서는 아무 데도 갈 수 없습니다. 서쪽 관문은 세키가하라, 동쪽 관문은 나고야입니다.' },
    intro: '안세이 9년 3월. 미노가 계승혈전을 선포했습니다. 세키가하라의 봄이 다가옵니다.',
    // 거점: [이름, 종류, 편, 성벽, 승점, 병량, 옵션]
    places: [
      // ---- 사사키 · 셋츠·카와치·이즈미·키이 98.4만석 ----
      ['오사카', 'castle', 1, 5, 14, 180, { cap: 25000, big: true, kj: '大坂', note: '사사키 본진' }],
      ['효고', 'castle', 1, 2, 3, 50, { nm: '고베', kj: '神戶', note: '「고베의 표범」의 주둔지' }],
      ['사카이', 'town', 1, 0, 2], ['기시와다', 'castle', 1, 2, 2, 40, { at: [135.371, 34.461], kj: '岸和田' }],
      ['와카야마', 'castle', 1, 3, 3, 60], ['다나베', 'town', 1, 0, 1], ['신구', 'town', 1, 0, 1],
      ['히라카타', 'town', 1, 0, 1], ['니시노미야', 'town', 1, 0, 1],
      // ---- 타카마 · 야마토 45만석 (4가) ----
      // 남부 야마토에는 가도가 없어 네 집의 성을 나라 한 곳에 묶는다
      ['나라', 'castle', 1, 2, 4, 80, { room: 14000, kj: '奈良', note: '야마토 4가 (미와·우네비·카구야마·미미나시)가 각자 제 성을 지킨다' }],
      // ---- 미노 자치령 54만석 ----
      ['기후', 'castle', 2, 4, 6, 60, { cap: 5000, kj: '岐阜', note: '미노 좌장의 거성 (제안)' }], ['오가키', 'castle', 2, 3, 4, 50, { cap: 5000 }],
      ['이누야마', 'castle', 2, 2, 2, 40], ['가노', 'town', 2, 0, 1], ['다지미', 'town', 2, 0, 1],
      ['다루이', 'town', 2, 0, 2, 0, { at: [136.53, 35.37], kj: '垂井', note: '후와군' }],
      ['세키가하라', 'pass', 2, 0, 3, 0, { kj: '關ヶ原', site: 'basin', note: '미노의 서쪽 관문' }],
      // ---- 오와리 직할령 57.2만석 · 나츠메 점령 ----
      ['나고야', 'castle', 2, 4, 12, 120, { cap: 15000, big: true, kj: '名古屋', note: '황거. 나츠메가 점령' }],
      ['기요스', 'town', 2, 0, 2], ['아쓰타', 'town', 2, 0, 1], ['이치노미야', 'town', 2, 0, 1],
      // ---- 나츠메 · 미카와·도토미·스루가 69.6만석 ----
      ['하마마쓰', 'castle', 2, 4, 6, 80, { note: '나츠메 본진' }], ['요시다', 'castle', 2, 2, 2, 40, { nm: '도요하시', kj: '豊橋' }],
      ['오카자키', 'castle', 2, 3, 3, 50], ['가케가와', 'castle', 2, 2, 2, 40], ['슨푸', 'castle', 2, 3, 3, 60], ['누마즈', 'town', 2, 0, 1],
      // ---- 이세 56.7만석 · 주인 없는 땅 ----
      ['구와나', 'castle', 0, 2, 2, 30], ['욧카이치', 'town', 0, 0, 1], ['가메야마', 'castle', 0, 2, 2, 30], ['쓰', 'castle', 0, 2, 2, 30],
      ['이세', 'town', 0, 0, 3, 0, { note: '이세신궁. 오오모리가 제사를 쥔다' }], ['스즈카 고개', 'pass', 0, 0, 0, 0, { at: [136.33, 34.885], kj: '鈴鹿峠' }],
      // ---- 야마시로 (지위 미결) ----
      ['교토', 'town', 0, 0, 3], ['후시미', 'town', 0, 0, 1],
    ],
    subs: {
      ryoma: [['나츠메 시게노부', 3, '夏']],
    },
    armies: [
      // ---------- 사사키 측: 사사키 98.4만 = 24,600 ----------
      { side: 1, tag: 'tomirama', nm: '사사키 본대', ldr: '사사키 토미라마', mon: '佐', sk: 4, men: 11000, mix: 'rtC', q: 1.05, at: '오사카', hq: true, note: '제2대 전국대신' },
      { side: 1, tag: 'yoshihara', nm: '고베의 표범', ldr: '사사키 요시하라', mon: '豹', sk: 5, men: 4200, mix: 'rtC', q: 1.25, at: '고베', note: '호피 띠를 두른 고베 주둔 정예' },
      { side: 1, tag: 'osakaG', nm: '오사카 수비대', ldr: '사사키 가신단', mon: '佐', sk: 3, men: 4000, mix: 'rt', q: 0.95, at: '오사카', inPl: true, gar: true },
      { side: 1, tag: 'kii', nm: '키이 군', ldr: '키이 국인 중', mon: '紀', sk: 2, men: 3200, mix: 'rt', q: 0.9, at: '와카야마', inPl: true, gar: true },
      { side: 1, tag: 'izumi', nm: '이즈미 군', ldr: '이즈미 국인 중', mon: '泉', sk: 2, men: 2200, mix: 'rt', q: 0.9, at: '기시와다', inPl: true, gar: true },
      // ---------- 야마토 4가: 45만 = 11,250. 친사사키. 함께 움직인 적이 없다 ----------
      { side: 1, tag: 'miwa', nm: '미와가', ldr: '미와가 당주', mon: '輪', sk: 2, men: 2850, mix: 'rt', q: 0.9, at: '나라', inPl: true, gar: true },
      { side: 1, tag: 'miminashi', nm: '미미나시가', ldr: '미미나시가 당주', mon: '耳', sk: 2, men: 2800, mix: 'rt', q: 0.9, at: '나라', inPl: true, gar: true },
      { side: 1, tag: 'unebi', nm: '우네비가', ldr: '우네비가 당주', mon: '畝', sk: 2, men: 2800, mix: 'rt', q: 0.9, at: '나라', inPl: true, gar: true },
      { side: 1, tag: 'kaguyama', nm: '카구야마가', ldr: '카구야마가 당주', mon: '香', sk: 2, men: 2800, mix: 'rt', q: 0.9, at: '나라', inPl: true, gar: true },
      // ---------- 미노 자치령: 54만 = 13,500 ----------
      { side: 2, tag: 'gensuke', nm: '미노 좌장 본진', ldr: '쿠로하라노 후와 겐스케', mon: '黒', sk: 4, men: 2500, mix: 'rt', q: 1.0, at: '기후', inPl: true, gar: true, hq: true, note: '계승혈전을 선포한 미노의 좌장' },
      { side: 2, tag: 'kentaro', nm: '미노 군', ldr: '쿠로하라노 후와 켄타로', mon: '不', sk: 4, men: 6500, mix: 'rt', q: 1.05, at: '오가키', note: '겐스케의 동생. 군을 이끈다' },
      { side: 2, tag: 'kenta', nm: '미노의 이무기', ldr: '쿠로하라노 후와 켄타', mon: '龍', sk: 5, men: 2500, mix: 'rtC', q: 1.25, at: '다루이', note: '「미노의 용」이 이끄는 미노의 정예' },
      { side: 2, tag: 'mino9', nm: '미노 9가', ldr: '미노 10가 무장', mon: '美', sk: 2, men: 2000, mix: 'rt', q: 0.9, at: '이누야마', inPl: true, gar: true, note: '후와를 뺀 아홉 집의 병력' },
      // ---------- 나츠메: 69.6만 = 17,400 ----------
      { side: 2, tag: 'ryoma', nm: '나츠메 본대', ldr: '나츠메 료마', mon: '夏', sk: 3, men: 8000, mix: 'rtC', q: 0.95, at: '나고야', note: '황거를 점령하고 임시 조령을 냈다' },
      { side: 2, tag: 'ujisawa', nm: '우지사와 군', ldr: '나츠메 우지사와', mon: '夏', sk: 2, men: 2500, mix: 'rt', q: 0.9, at: '오카자키' },
      { side: 2, tag: 'nagoyaG', nm: '나고야 수비대', ldr: '나츠메 가신단', mon: '夏', sk: 2, men: 2000, mix: 'rt', q: 0.9, at: '나고야', inPl: true, gar: true },
      { side: 2, tag: 'hamaG', nm: '하마마쓰 수비대', ldr: '도토미 국인 중', mon: '遠', sk: 2, men: 2100, mix: 'rt', q: 0.9, at: '하마마쓰', inPl: true, gar: true },
      { side: 2, tag: 'sunpuG', nm: '슨푸 수비대', ldr: '스루가 국인 중', mon: '駿', sk: 2, men: 1600, mix: 'rt', q: 0.9, at: '슨푸', inPl: true, gar: true },
      { side: 2, tag: 'yoshidaG', nm: '도요하시 수비대', ldr: '미카와 국인 중', mon: '三', sk: 2, men: 1200, mix: 'rt', q: 0.9, at: '도요하시', inPl: true, gar: true },
    ],
    // ---------- 참전 가문: 시작할 때 판도를 정한다. 기본은 중립 (영지는 지나갈 수만 있다) ----------
    houses: [
      { id: 'tsuda', nm: '츠다', kj: '津田', mon: '津', c: '#24406b', seki: 71.3, note: '다카마쓰·오카야마. 사성의 청. 바닷길을 쥔 캐스팅보트',
        places: [['다카마쓰', 'castle', 0, 4, 5, 90, { note: '츠다 본진' }], ['오카야마', 'castle', 0, 4, 4, 80, { note: '츠다 본토 거점' }], ['쓰야마', 'castle', 0, 2, 1, 40], ['마루가메', 'castle', 0, 2, 1, 40]],
        armies: [
          { tag: 'masahide', nm: '츠다 본대', ldr: '츠다 마사히데', mon: '津', sk: 4, men: 9000, mix: 'rt', q: 1.0, at: '오카야마' },
          { tag: 'bitchu', nm: '빗추 군', ldr: '츠다 가신단', mon: '津', sk: 2, men: 3500, mix: 'rt', q: 0.95, at: '오카야마' },
          { tag: 'takamatsuG', nm: '다카마쓰 수비대', ldr: '사누키 국인 중', mon: '讃', sk: 2, men: 3800, mix: 'rt', q: 0.95, at: '다카마쓰', inPl: true, gar: true },
          { tag: 'tsuyamaG', nm: '쓰야마 수비대', ldr: '미마사카 국인 중', mon: '作', sk: 2, men: 1500, mix: 'rt', q: 0.9, at: '쓰야마', inPl: true, gar: true },
        ] },
      { id: 'kanemaru', nm: '카네마루', kj: '金丸', mon: '金', c: '#5b3a78', seki: 71, note: '가마쿠라. 사성의 자. 실효 약 71만석 (명목 115.9)',
        places: [['가마쿠라', 'castle', 0, 3, 6, 90, { at: [139.553, 35.319], kj: '鎌倉', note: '카네마루 본진' }], ['오다와라', 'castle', 0, 4, 3, 80], ['고후', 'castle', 0, 3, 2, 50], ['하치오지', 'town', 0, 0, 1], ['미시마', 'town', 0, 0, 1]],
        armies: [
          { tag: 'yoritomo', nm: '카네마루 본대', ldr: '카네마루 요리토모', mon: '金', sk: 4, men: 9000, mix: 'rtC', q: 1.0, at: '가마쿠라' },
          { tag: 'kai', nm: '카이 군', ldr: '카이 국인 중', mon: '甲', sk: 3, men: 3500, mix: 'rtC', q: 0.95, at: '고후' },
          { tag: 'musashi', nm: '무사시 군', ldr: '무사시 국인 중', mon: '武', sk: 2, men: 2250, mix: 'rt', q: 0.85, at: '하치오지' },
          { tag: 'odawaraG', nm: '오다와라 수비대', ldr: '사가미 국인 중', mon: '相', sk: 2, men: 3000, mix: 'rt', q: 0.95, at: '오다와라', inPl: true, gar: true },
        ] },
      { id: 'kareino', nm: '카레이노', kj: '華靈王', mon: '華', c: '#6d2a4a', seki: 25, note: '오미 오츠. 검사단. 상비 약 6,000',
        places: [['오쓰', 'castle', 0, 3, 4, 60, { note: '카레이노 본진' }], ['구사쓰', 'town', 0, 0, 1], ['세타', 'town', 0, 0, 1, 0, { at: [135.905, 34.975], kj: '瀨田' }]],
        armies: [
          { tag: 'musashiK', nm: '카레이노 본대', ldr: '카레이노 무사시', mon: '華', sk: 4, men: 3500, mix: 'rtS', q: 1.2, at: '오쓰' },
          { tag: 'fuyokei', nm: '무절 검사단', ldr: '부여계', mon: '扶', sk: 4, men: 1500, mix: 'rtS', q: 1.25, at: '오쓰', note: '검두. 왕가의 방계' },
          { tag: 'seta', nm: '세타 군', ldr: '세타 모리카타', mon: '瀨', sk: 3, men: 1000, mix: 'rt', q: 0.95, at: '구사쓰' },
        ] },
      { id: 'hino', nm: '히노', kj: '日野', mon: '日', c: '#3d5a36', seki: 26, note: '단바. 산악전·유격·공병. 약 7,000',
        places: [['야카미', 'castle', 0, 3, 2, 50, { at: [135.24, 35.07], kj: '八上' }], ['후쿠치야마', 'castle', 0, 2, 2, 40], ['히카미', 'town', 0, 0, 1, 0, { at: [135.04, 35.17], kj: '氷上' }], ['가메오카', 'town', 0, 0, 1]],
        subs: { masamori: [['히노 마사카게', 4, '景'], ['히노 마사노리', 3, '則']] },
        armies: [
          { tag: 'masamori', nm: '히노 본대', ldr: '히노 마사모리', mon: '日', sk: 4, men: 4000, mix: 'rtM', q: 1.05, at: '야카미' },
          { tag: 'hikami', nm: '히카미 군', ldr: '히카미가', mon: '氷', sk: 3, men: 1000, mix: 'rtK', q: 1.05, at: '히카미', note: '수렵·정찰' },
          { tag: 'sohei', nm: '산사의 승도', ldr: '존황계 산사 승도', mon: '僧', sk: 2, men: 500, mix: 'rtM', q: 1.0, at: '가메오카' },
          { tag: 'fukuchiG', nm: '후쿠치야마 수비대', ldr: '후쿠치야마가', mon: '福', sk: 2, men: 1500, mix: 'rtM', q: 0.95, at: '후쿠치야마', inPl: true, gar: true },
        ] },
      { id: 'shimazu', nm: '시마즈', kj: '島津', mon: '島', c: '#6b6a62', seki: 50, note: '가고시마. 궁시·매복·후위. 약 50만석 (미결)',
        places: [['가고시마', 'castle', 0, 4, 5, 90, { note: '시마즈 본진' }], ['이즈미', 'castle', 0, 2, 1, 40], ['미야코노조', 'castle', 0, 2, 1, 40], ['구마모토', 'castle', 0, 3, 3, 60, { note: '안세이 9년 병탄한 히고' }]],
        subs: { hisamitsu: [['이주인 타다무네', 3, '伊'], ['타네가시마 토키타카', 3, '種']] },
        armies: [
          { tag: 'hisamitsu', nm: '시마즈 본대', ldr: '시마즈 히사미츠', mon: '島', sk: 4, men: 8000, mix: 'rtB', q: 1.15, at: '가고시마' },
          { tag: 'higoG', nm: '히고 수비대', ldr: '시마즈 가신단', mon: '島', sk: 2, men: 2500, mix: 'rtB', q: 0.95, at: '구마모토', inPl: true, gar: true },
          { tag: 'izumiG', nm: '이즈미 수비대', ldr: '사쓰마 국인 중', mon: '薩', sk: 2, men: 2000, mix: 'rtB', q: 1.0, at: '이즈미', inPl: true, gar: true },
        ] },
      { id: 'akatama', nm: '아카타마', kj: '明玉', mon: '明', c: '#8a6a1e', seki: 38, note: '분고 후나이. 실효 약 38만석. 돈으로 낭인을 쓴다',
        places: [['후나이', 'castle', 0, 3, 4, 70, { note: '아카타마 본진' }], ['사이키', 'castle', 0, 2, 1, 40, { at: [131.90, 32.96], kj: '佐伯' }], ['노베오카', 'castle', 0, 2, 1, 40, { note: '휴가 북부 최전선' }]],
        armies: [
          { tag: 'masanori', nm: '아카타마 본대', ldr: '아카타마 마사노리', mon: '明', sk: 3, men: 5000, mix: 'rt', q: 0.9, at: '후나이', note: '낭인을 상시 고용한다' },
          { tag: 'hayato', nm: '아가타 군', ldr: '아가타 하야토', mon: '縣', sk: 4, men: 2500, mix: 'rtC', q: 1.05, at: '노베오카' },
          { tag: 'saikiG', nm: '사이키 수비대', ldr: '사이키 무네요시', mon: '佐', sk: 2, men: 1000, mix: 'rt', q: 0.9, at: '사이키', inPl: true, gar: true },
          { tag: 'hita', nm: '히타 군', ldr: '히타 카게타다', mon: '日', sk: 2, men: 1000, mix: 'rt', q: 0.9, at: [130.94, 33.32] },
        ] },
      { id: 'omura', nm: '오무라', kj: '大村', mon: '大', c: '#6e4b2f', seki: 30, note: '히젠. 실효 약 30만석 (미결). 상비 약 7,500',
        places: [['오무라', 'castle', 0, 3, 3, 60, { note: '오무라 본진' }], ['사가', 'castle', 0, 2, 2, 40], ['가라쓰', 'castle', 0, 2, 1, 40], ['히라도', 'town', 0, 0, 1]],
        armies: [
          { tag: 'naochika', nm: '오무라 본대', ldr: '오무라 나오치카', mon: '大', sk: 3, men: 3500, mix: 'rt', q: 1.0, at: '오무라' },
          { tag: 'isahaya', nm: '이사하야 군', ldr: '이사하야 사네카타', mon: '諫', sk: 2, men: 1500, mix: 'rt', q: 0.95, at: '오무라' },
          { tag: 'saga', nm: '사가 군', ldr: '사가 요리쓰라', mon: '佐', sk: 3, men: 1500, mix: 'rt', q: 0.95, at: '사가' },
          { tag: 'karatsuG', nm: '가라쓰 수비대', ldr: '가라쓰 시게토', mon: '唐', sk: 2, men: 1000, mix: 'rt', q: 0.95, at: '가라쓰', inPl: true, gar: true },
        ] },
      { id: 'ashitaka', nm: '아시타카', kj: '葦高', mon: '葦', c: '#4a5d6b', seki: 52.1, note: '리쿠추·리쿠오. 에미시 경보병 약 9,000',
        places: [['모리오카', 'castle', 0, 3, 4, 60, { note: '아시타카 거성 (제안)' }], ['미즈사와', 'town', 0, 0, 1], ['하치노헤', 'town', 0, 0, 1], ['노헤지', 'town', 0, 0, 1]],
        subs: { ashitakaL: [['쿠로가네', 4, '鐵']] },
        armies: [
          { tag: 'ashitakaL', nm: '아시타카 본대', ldr: '아시타카 당주', mon: '葦', sk: 4, men: 6000, mix: 'rtK', q: 1.15, at: '모리오카', note: '열일곱 살 당주. 에미시 군단' },
          { tag: 'rikuo', nm: '리쿠오 군', ldr: '에미시 군단', mon: '蝦', sk: 3, men: 2000, mix: 'rtK', q: 1.1, at: '하치노헤' },
          { tag: 'mizusawa', nm: '미즈사와 군', ldr: '아시타카 관료단', mon: '葦', sk: 2, men: 1000, mix: 'rtK', q: 1.0, at: '미즈사와' },
        ] },
    ],
    events: [],
    onDestroy: (G, a) => {
      if (a.tag === 'tomirama') { G.sides[1].adj -= 25; G.flags.tomi = true; }
      if (a.tag === 'gensuke') G.sides[2].adj -= 25;
      if (a.tag === 'ryoma') G.sides[2].adj -= 12;
      if (a.tag === 'yoshihara' || a.tag === 'kenta') G.sides[a.side].adj -= 6;
    },
    aims: {
      1: [
        { nm: '미노를 꺾는다', why: '계승혈전은 쿠로하라의 갈래끼리 이름을 다투는 법도입니다. 이름을 칭한 후와를 꺾으면 싸움은 끝납니다.', need: [A.own(['기후']), A.own(['오가키', '나고야'], 1)], hold: 2, win: '기후가 떨어졌습니다. 쿠로하라의 이름을 건 싸움은 사사키의 승리로 끝났습니다.' },
        { nm: '두 관문을 닫아 미노를 가둔다', why: '미노는 사방이 막힌 분지입니다. 서쪽 관문은 세키가하라, 동쪽 관문은 나고야입니다. 둘을 닫으면 미노는 아무 데도 갈 수 없고, 황거에서 낸 임시 조령도 힘을 잃습니다.', need: [A.own(['세키가하라', '나고야'])], hold: 10, win: '세키가하라와 나고야가 닫혔습니다. 갇힌 미노 10가가 하나씩 후와를 떠나고, 임시 조령은 거두어졌습니다.' },
        { nm: '형세에서 앞선다', why: '전국대신의 자리는 아직 사사키에게 있습니다. 앞선 채로 여름을 맞으면 자리는 그대로 남습니다.', end: true, need: [A.own(['오사카']), { e: (G, s) => ({ t: '기후나 나고야를 빼앗았거나, 전의가 상대보다 10 넘게 높다', ok: own(G, '기후') === s || own(G, '나고야') === s || G.sides[1].will > G.sides[2].will + 10 }) }], win: '기한이 다 되었습니다. 형세는 사사키 쪽에 있습니다.' },
      ],
      2: [
        { nm: '오사카를 떨어뜨린다', why: '분가가 본가를 꺾으면 쿠로하라의 이름을 가져갑니다. 오사카는 사사키의 본진입니다.', need: [A.own(['오사카'])], win: '오사카가 떨어졌습니다. 쿠로하라의 이름이 미노로 돌아갑니다.' },
        { nm: '사사키의 당주를 꺾는다', why: '소료의 자리는 싸움으로 옮겨 갑니다. 토미라마가 쓰러지면 다음 사람을 정하는 법은 어디에도 없습니다.', need: [A.flag('tomi', '토미라마를 벤다'), A.own(['세키가하라', '기후'])], win: '사사키 토미라마가 쓰러졌습니다. 쿠로하라의 이름은 미노의 것이 되었습니다.' },
        { nm: '야마토를 사사키에게서 떼어 낸다', why: '야마토 4가가 사사키를 떠나는 순간이 곧 사사키의 몰락이 공인되는 순간입니다.', need: [A.own(['나라'])], hold: 5, win: '야마토 4가가 사사키를 떠났습니다. 사사키의 몰락을 이제 누구도 부정하지 않습니다.' },
        { nm: '쿠로하라의 이름을 지킨다', out: true, win: '여름이 깊도록 사사키는 미노를 꺾지 못했습니다. 후와는 쿠로하라의 이름을 지켰습니다.' },
      ],
    },
    ai: {
      1: G => {
        const post = {}, hp = G.sc._hp || {};
        const goals = [{ key: '오사카', w: 12, hold: true }, { key: '고베', w: 3, hold: true }, { key: '나라', w: 3, hold: true }, { key: '와카야마', w: 2, hold: true },
          { key: '세키가하라', w: 6 }, { key: '오가키', w: 8 }, { key: '기후', w: 12 }, { key: '나고야', w: 11 }, { key: '이누야마', w: 2 },
          { key: '구와나', w: 3 }, { key: '가메야마', w: 2 }, { key: '쓰', w: 1.5 }, { key: '교토', w: 2 }];
        for (const k in hp) goals.push({ key: k, w: (G.PL[k] ? G.PL[k].vp : 1) * (hp[k] === 1 ? 0.6 : 0.8), hold: hp[k] === 1 });
        for (const t of ['miwa', 'miminashi', 'unebi', 'kaguyama']) post[t] = { go: '나라', stay: true, enter: true };
        // 고베의 표범은 본대와 함께 싸운다. 오사카가 위태로우면 돌아온다
        if (byTag(G, 'tomirama') && byTag(G, 'yoshihara')) post.yoshihara = foeNear(G, 1, '오사카', 40) > 5000 ? { go: '오사카', stay: true } : { follow: 'tomirama' };
        return { goals, post, agg: 0.9, reach: 40, massK: 1.25, siegeDays: 10 };
      },
      2: G => {
        const post = {}, hp = G.sc._hp || {};
        // 미노는 먼저 서쪽 관문을 막는다. 군을 다 모으기 전까지 세키가하라에 진을 친다
        // 나츠메는 그동안 황거를 지키고, 그 뒤로는 미노 군과 함께 움직인다 (따로 나서다 각개로 깨지지 않게)
        if (G.t < 12 * D && G.PL['세키가하라'].side === 2) { post.kentaro = { go: '세키가하라', stay: true }; post.kenta = { go: '세키가하라', stay: true }; post.ryoma = { go: '나고야', stay: true }; post.ujisawa = { go: '오카자키', stay: true }; }
        else if (byTag(G, 'kentaro') && byTag(G, 'ryoma')) post.ryoma = foeNear(G, 2, '나고야', 45) > 4000 ? { go: '나고야', stay: true, enter: foeNear(G, 2, '나고야', 15) > 9000 } : { follow: 'kentaro' };
        const goals = [{ key: '기후', w: 12, hold: true }, { key: '오가키', w: 7, hold: true }, { key: '나고야', w: 12, hold: true }, { key: '하마마쓰', w: 5, hold: true }, { key: '세키가하라', w: 5, hold: true },
          { key: '오사카', w: 8 }, { key: '교토', w: 2 }, { key: '나라', w: 3 }, { key: '구와나', w: 3 }, { key: '가메야마', w: 2 }, { key: '쓰', w: 1.5 }, { key: '고베', w: 2 }];
        for (const k in hp) goals.push({ key: k, w: (G.PL[k] ? G.PL[k].vp : 1) * (hp[k] === 2 ? 0.6 : 0.8), hold: hp[k] === 2 });
        return { goals, post, agg: 0.85, reach: 36, massK: 1.3, siegeDays: 10 };
      },
    },
  });
})();
