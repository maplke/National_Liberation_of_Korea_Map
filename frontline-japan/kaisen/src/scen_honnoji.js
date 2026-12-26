/* ===== scen_honnoji.js ===== */
'use strict';
/* ============================================================
   1582 혼노지의 변에서 야마자키까지 (天正十年)
   교토를 쥔 아케치 미쓰히데, 빗추에 묶인 하시바 히데요시,
   병사가 흩어진 오사카의 오다 노부타카, 호라가토게의 쓰쓰이 준케이
   ============================================================ */
(() => {
  const D = 24, A = SIM.AIM;
  const near = (G, a, key, r) => { const p = G.PL[key]; return p && SIM.hyp(a.x - p.x, a.y - p.y) < r; };
  const byTag = (G, t) => G.armies.find(a => !a.dead && (a.tag === t || (a.gens && a.gens.some(g => g.tag === t))));
  const powNear = (G, side, key, r) => { const p = G.PL[key]; let s = 0; for (const a of G.armies) if (!a.dead && a.side === side && a.inPl < 0 && SIM.hyp(a.x - p.x, a.y - p.y) < r) s += SIM.menOf(a); return s; };
  const own = (G, k) => G.PL[k] && G.PL[k].side;
  const WAVER = ['tsutsui', 'hosokawa'];
  const SETTSU = ['ikeda', 'nakagawa', 'takayama'];
  const MORI = ['kikkawa', 'kobaya'];
  const J = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 !== 0 ? a : b); };

  SCEN.push({
    id: 'hn82', map: 'japan', era: 'sen', name: '1582 혼노지의 변', op: '교토에서 아즈치·야마자키까지, 주고쿠 대회군',
    year: 1582, start: [1582, 7, 1, 9], days: 32, minDay: 4, cmb: 1, sgK: 0.8,
    sides: { 1: { nm: '하시바·오다군', kj: '織田方', c: '#8b2e2a', ink: '#fbf1e6' }, 2: { nm: '아케치군', kj: '明智方', c: '#3a5a7a', ink: '#eef2f8' } },
    dateNote: '그레고리력 환산. 덴쇼 10년 음력 6월 2일',
    lunar: [[1582, 6, 30, 6], [1582, 7, 29, 7]], nengo: [[1582, 1, 1, '덴쇼 10년']],
    desc: '덴쇼 10년 (1582) 음력 6월 2일 새벽, 주고쿠로 가던 아케치 미쓰히데의 1만 3천이 길을 돌려 교토 혼노지를 에워쌌습니다. 오다 노부나가는 불길 속에 스스로 목숨을 끊었고, 니조 고쇼의 노부타다도 뒤를 따랐습니다. 오다 가의 큰 장수들은 모두 멀리 있습니다. 하시바 히데요시는 빗추 다카마쓰성을 물에 잠기게 하고 모리 군과 맞서고 있고, 시바타 가쓰이에는 엣추 우오즈에서 우에스기와 싸우는 중이며, 시코쿠로 건너가려던 오다 노부타카와 니와 나가히데의 군은 소식을 듣자 흩어지기 시작했습니다. 사카이를 구경하던 도쿠가와 이에야스는 몇 안 되는 가신과 함께 이가의 산길로 달아납니다.',
    goal: {
      1: '히데요시는 모리와 화의를 맺기 전까지 다카마쓰를 떠날 수 없습니다. 화의가 맺어지면 서둘러 히메지를 거쳐 아마가사키로 돌아오십시오. 히데요시가 셋쓰에 닿으면 이케다·나카가와·다카야마가 합류하고, 쓰쓰이 준케이도 마음을 돌립니다. 늦으면 미쓰히데가 오미와 기나이를 굳힙니다. 모리를 너무 오래 내버려 두거나 히데요시가 크게 지면, 모리 군이 화의를 깨고 뒤를 칩니다.',
      2: '미쓰히데가 노린 것은 노부나가의 목만이 아니라 그 뒤의 기나이였습니다. 오다의 장수들이 돌아오기 전에 오미를 굳히십시오. 아즈치·나가하마·사와야마를 손에 넣으면 오미의 국인들이 따릅니다. 셋쓰의 장수들과 오사카의 노부타카는 아직 약합니다. 쓰쓰이 준케이와 호소카와 후지타카는 [설득]으로 끌어들이십시오. 히데요시가 돌아오면 야마자키의 좁은 길에서 맞아야 합니다.' },
    intro: '덴쇼 10년 6월 2일 (양력 7월 1일) 아침, 혼노지가 불탔습니다. "적은 혼노지에 있다." 아케치 군이 교토를 장악했습니다.',
    places: [
      // ---------- 아케치 ----------
      ['교토', 'town', 2, 0, 10, 0, { kj: '京' }],
      ['사카모토', 'castle', 2, 3, 6, 70, { at: [135.865, 35.07], kj: '坂本', cap: 3000 }],
      ['가메오카', 'castle', 2, 3, 5, 60, { nm: '단바 가메야마', kj: '龜山', cap: 2500 }],
      ['후쿠치야마', 'castle', 2, 2, 2, 40],
      ['쇼류지', 'castle', 2, 1, 2, 20, { at: [135.700, 34.925], kj: '勝龍寺', cap: 1200 }],
      ['후시미', 'town', 2, 0, 1], ['오쓰', 'town', 2, 0, 1],
      ['고리야마', 'castle', 2, 3, 3, 50, { at: [135.783, 34.650], kj: '郡山', cap: 3000 }],
      ['미야즈', 'castle', 2, 2, 2, 50, { at: [135.195, 35.540], kj: '宮津', cap: 2000 }],
      ['사루카케', 'castle', 2, 3, 2, 60, { at: [133.700, 34.640], kj: '猿掛' }],
      // ---------- 오다 ----------
      ['아즈치', 'castle', 1, 4, 10, 80, { at: [136.140, 35.155], kj: '安土', cap: 4000, big: true }],
      ['세타', 'castle', 1, 2, 1, 20, { at: [135.905, 34.970], kj: '瀬田', cap: 800 }],
      ['히노', 'castle', 1, 2, 1, 40, { at: [136.255, 35.010], kj: '日野', cap: 1500 }],
      ['나가하마', 'castle', 1, 2, 3, 30, { at: [136.270, 35.380], kj: '長濱' }],
      ['사와야마', 'castle', 1, 3, 3, 40, { at: [136.272, 35.290], kj: '佐和山' }],
      ['오사카', 'castle', 1, 3, 6, 60, { cap: 5000 }], ['사카이', 'town', 1, 0, 2],
      ['아마가사키', 'castle', 1, 2, 2, 30, { at: [135.420, 34.720], kj: '尼崎' }],
      ['이타미', 'castle', 1, 3, 2, 40, { at: [135.400, 34.785], kj: '伊丹', cap: 2500 }],
      ['이바라키', 'castle', 1, 2, 1, 30, { at: [135.570, 34.815], kj: '茨木', cap: 1500 }],
      ['다카쓰키', 'castle', 1, 2, 1, 30, { at: [135.620, 34.850], kj: '高槻', cap: 1500 }],
      ['효고', 'town', 1, 0, 1], ['아카시', 'town', 1, 0, 1],
      ['히메지', 'castle', 1, 3, 4, 70, { cap: 3000 }], ['오카야마', 'castle', 1, 3, 3, 60, { cap: 4000 }],
      ['비추 다카마쓰', 'castle', 1, 1, 1, 0, { at: [133.820, 34.680], kj: '備中高松' }],
      ['마쓰가시마', 'castle', 1, 2, 2, 40, { at: [136.580, 34.620], kj: '松ヶ島' }],
      ['기요스', 'castle', 1, 3, 4, 50], ['기후', 'castle', 1, 4, 4, 50], ['오카자키', 'castle', 1, 3, 2, 40],
      ['후쿠이', 'castle', 1, 3, 3, 50, { nm: '기타노쇼', kj: '北ノ庄' }],
      ['우오즈', 'castle', 1, 2, 1, 20, { at: [137.410, 36.820], kj: '魚津' }],
      // ---------- 가운데 ----------
      ['야마자키', 'pass', 0, 0, 3, 0, { at: [135.676, 34.897], kj: '山崎·天王山' }],
      ['호라가토게', 'pass', 0, 0, 0, 0, { at: [135.730, 34.800], kj: '洞ヶ峠' }],
      ['나라', 'town', 0, 0, 1],
    ],
    subs: {
      akechi: [['후지타 덴고', 3, '藤'], ['미조오 시게토모', 3, '溝']], saito: [['아케치 시게토모', 3, '茂']], hidemitsu: [['이세 사다오키', 2, '伊']],
      hide: [['구로다 간베에', 5, '官'], ['하치스카 마사카쓰', 3, '蜂']], hidenaga: [['호리 히데마사', 4, '堀'], ['나카무라 가즈우지', 3, '中']],
      shibata: [['사쿠마 모리마사', 4, '盛'], ['마에다 도시이에', 4, '利']], nobutaka: [['하치야 요리타카', 2, '蜂']],
      ieyasu: [['혼다 다다카쓰', 5, '本'], ['사카이 다다쓰구', 4, '酒']], kikkawa: [['깃카와 모토나가', 3, '元']],
    },
    armies: [
      // ---------- 아케치 ----------
      { side: 2, tag: 'akechi', nm: '아케치 본대', ldr: '아케치 미쓰히데', mon: '桔', sk: 4, men: 8000, mix: 'senG', q: 1.05, at: '교토', hq: true, note: '혼노지를 친 주력 · 후지타 덴고 · 미조오 시게토모' },
      { side: 2, tag: 'saito', nm: '사이토 군', ldr: '사이토 도시미쓰', mon: '斎', sk: 4, men: 3500, q: 1.1, at: '교토', note: '혼노지 선봉' },
      { side: 2, tag: 'hidemitsu', nm: '아케치 히데미쓰 군', ldr: '아케치 히데미쓰', mon: '秀', sk: 4, men: 3000, q: 1.05, at: '교토' },
      { side: 2, tag: 'sakamoto', nm: '사카모토 수비대', ldr: '아케치 루스이', mon: '桔', sk: 2, men: 1200, q: 0.9, at: '사카모토', inPl: true, gar: true },
      { side: 2, tag: 'tanba', nm: '단바 군', ldr: '마쓰다 마사치카', mon: '松', sk: 3, men: 2500, q: 0.95, at: '가메오카', note: '단바 국인중' },
      { side: 2, tag: 'fukuchi', nm: '후쿠치야마 수비대', ldr: '아케치 히데미쓰 가신', mon: '福', sk: 2, men: 800, q: 0.85, at: '후쿠치야마', inPl: true, gar: true },
      { side: 2, tag: 'kyogoku', nm: '교고쿠·아쓰지 군', ldr: '교고쿠 다카쓰구', mon: '京', sk: 2, men: 1800, q: 0.85, at: [136.230, 35.450], note: '옛 아자이 가신들과 함께 나가하마를 노린다' },
      { side: 2, tag: 'takedaM', nm: '와카사 다케다 군', ldr: '다케다 모토아키', mon: '武', sk: 2, men: 1500, q: 0.85, at: '오바마' },
      { side: 2, tag: 'tsutsui', nm: '쓰쓰이 군', ldr: '쓰쓰이 준케이', mon: '筒', sk: 3, men: 6000, q: 1.0, at: '고리야마', waver: { to: 1, k: 0.55 }, truce: 1, passive: true, note: '아케치의 요리키. 형세를 살핀다' },
      { side: 2, tag: 'hosokawa', nm: '호소카와 군', ldr: '호소카와 후지타카', mon: '細', sk: 3, men: 3000, q: 1.05, at: '미야즈', waver: { to: 1, k: 0.4 }, truce: 1, passive: true, note: '호소카와 다다오키 · 미쓰히데의 사돈' },
      // 모리: 화의 중. 히데요시가 크게 지면 화의를 깬다
      { side: 2, tag: 'kikkawa', nm: '깃카와 군', ldr: '깃카와 모토하루', mon: '吉', sk: 4, men: 10000, q: 1.05, at: [133.740, 34.690], passive: true, truce: 1, note: '하시바를 뒤쫓자고 주장한다' },
      { side: 2, tag: 'kobaya', nm: '고바야카와 군', ldr: '고바야카와 다카카게', mon: '小', sk: 4, men: 10000, q: 1.0, at: '사루카케', passive: true, truce: 1, note: '화의를 지키자고 주장한다' },
      // ---------- 하시바·오다 ----------
      { side: 1, tag: 'hide', nm: '하시바 본대', ldr: '하시바 히데요시', mon: '瓢', sk: 5, men: 16000, q: 1.05, at: '비추 다카마쓰', hq: true, note: '구로다 간베에 · 하치스카 마사카쓰',
        lock: { cond: G => G.flags.mouri && G.t >= G.flags.mouriT + 2 * D + 2, why: '모리와 화의를 맺고 (7월 3일, 음력 6월 4일) 모리 군이 물러나는 것을 확인한 뒤에야 진을 거둘 수 있습니다 (7월 5일 오후, 음력 6월 6일)' } },
      { side: 1, tag: 'hidenaga', nm: '하시바 히데나가 군', ldr: '하시바 히데나가', mon: '瓢', sk: 4, men: 8000, q: 1.0, at: [133.860, 34.700], note: '호리 히데마사 · 나카무라 가즈우지',
        lock: { cond: G => G.flags.mouri && G.t >= G.flags.mouriT + 2 * D + 2, why: '모리와의 화의가 맺어지고 모리 군이 물러나기를 기다립니다 (7월 5일 오후, 음력 6월 6일)' } },
      { side: 1, tag: 'ukita', nm: '우키타 군', ldr: '우키타 다다이에', mon: '宇', sk: 3, men: 8000, q: 0.95, at: '오카야마', note: '어린 히데이에를 대신한 우키타 가의 원로. 모리를 막는다' },
      { side: 1, tag: 'himeji', nm: '히메지 수비대', ldr: '하시바 가신단', mon: '瓢', sk: 2, men: 1000, q: 0.85, at: '히메지', inPl: true, gar: true },
      { side: 1, tag: 'nobutaka', nm: '오다 노부타카 군', ldr: '오다 노부타카', mon: '織', sk: 3, men: 4000, q: 0.85, at: '오사카', note: '시코쿠 원정군. 병사의 절반이 달아났다' },
      { side: 1, tag: 'niwa', nm: '니와 군', ldr: '니와 나가히데', mon: '丹', sk: 4, men: 3000, q: 1.0, at: '사카이' },
      { side: 1, tag: 'ikeda', nm: '이케다 군', ldr: '이케다 쓰네오키', mon: '池', sk: 4, men: 4000, q: 1.0, at: '이타미', inPl: true,
        lock: { cond: G => G.flags.hideSettsu || G.t >= 10 * D || G.flags.settsuHit, why: '셋쓰의 장수들은 히데요시가 돌아오기를 기다리며 성을 지킵니다' } },
      { side: 1, tag: 'nakagawa', nm: '나카가와 군', ldr: '나카가와 기요히데', mon: '中', sk: 3, men: 2500, q: 1.0, at: '이바라키', inPl: true,
        lock: { cond: G => G.flags.hideSettsu || G.t >= 10 * D || G.flags.settsuHit, why: '셋쓰의 장수들은 히데요시가 돌아오기를 기다리며 성을 지킵니다' } },
      { side: 1, tag: 'takayama', nm: '다카야마 군', ldr: '다카야마 우콘', mon: '高', sk: 3, men: 2000, q: 1.05, at: '다카쓰키', inPl: true,
        lock: { cond: G => G.flags.hideSettsu || G.t >= 10 * D || G.flags.settsuHit, why: '셋쓰의 장수들은 히데요시가 돌아오기를 기다리며 성을 지킵니다' } },
      { side: 1, tag: 'yamaoka', nm: '세타 수비대', ldr: '야마오카 가게타카', mon: '山', sk: 3, men: 700, q: 0.95, at: '세타', inPl: true, gar: true, note: '세타 다리를 불태웠다' },
      { side: 1, tag: 'gamo', nm: '가모 군', ldr: '가모 가타히데', mon: '蒲', sk: 3, men: 1500, q: 1.0, at: '히노', inPl: true, gar: true, note: '노부나가의 처자를 지킨다' },
      { side: 1, tag: 'azuchi', nm: '아즈치 루스이', ldr: '오다 가신단', mon: '織', sk: 2, men: 600, q: 0.75, at: '아즈치', inPl: true, gar: true },
      { side: 1, tag: 'nobukatsu', nm: '오다 노부카쓰 군', ldr: '오다 노부카쓰', mon: '織', sk: 2, men: 6000, q: 0.9, at: '마쓰가시마',
        lock: { until: 5 * D, why: '이세에서 군을 모으고 있습니다 (7월 6일, 음력 6월 7일 출진)' } },
      { side: 1, tag: 'shibata', nm: '시바타 군', ldr: '시바타 가쓰이에', mon: '柴', sk: 5, men: 15000, q: 1.1, at: '우오즈', note: '사쿠마 모리마사 · 마에다 도시이에',
        lock: { until: 9 * D, why: '엣추에서 우에스기 군과 맞서고 있습니다. 7월 10일 (음력 6월 11일)에야 군을 돌릴 수 있습니다' } },
      { side: 1, tag: 'sassa', nm: '삿사 군', ldr: '삿사 나리마사', mon: '佐', sk: 4, men: 4000, q: 1.0, at: '도야마', fixed: true, note: '우에스기를 막으려 엣추에 남는다' },
      { side: 1, tag: 'ieyasu', nm: '도쿠가와 군', ldr: '도쿠가와 이에야스', mon: '葵', sk: 5, men: 8000, q: 1.1, at: '오카자키', note: '이가를 넘어 오카자키로 돌아왔다 · 혼다 다다카쓰 · 사카이 다다쓰구',
        lock: { until: 11 * D, why: '이가 넘기로 오카자키에 돌아와 군을 모으고 있습니다 (7월 12일, 음력 6월 13일 출진)' } },
    ],
    init: G => {
      for (const t of ['sakamoto', 'fukuchi', 'himeji', 'yamaoka', 'gamo', 'azuchi']) { const a = byTag(G, t); if (a) a.gar = true; }
      const a = byTag(G, 'akechi'); if (a) a.mor = Math.max(a.mor, 80);
      const n = byTag(G, 'nobutaka'); if (n) n.mor = Math.min(n.mor, 55);
    },
    events: [
      { id: 'gamo', at: 1 * D + 10, side: 1, msg: '{D}: 아즈치성의 가모 가타히데가 노부나가의 처자를 모시고 히노성으로 물러났습니다. 아즈치에는 루스이 몇백만 남습니다.' },
      { id: 'news', at: 1 * D + 13, side: 1, msg: '{D} 밤: 아케치가 모리에게 보낸 밀사가 하시바 진에 붙잡혔습니다. 히데요시는 노부나가의 죽음을 알고, 소식을 감춘 채 모리와 화의를 서두릅니다.' },
      { id: 'mouri', at: 2 * D + 2, msg: '{D}: 빗추 다카마쓰성주 시미즈 무네하루가 성병의 목숨을 대신해 배 위에서 할복했습니다. 하시바와 모리의 화의가 맺어졌습니다.',
        run: G => { G.flags.mouri = true; G.flags.mouriT = G.t; } },
      { id: 'tsuda', at: 3 * D + 6, side: 1, msg: '{D}: 오다 노부타카와 니와 나가히데가 오사카성 센칸야구라의 쓰다 노부즈미를 쳤습니다. 미쓰히데의 사위라 의심받은 탓입니다. 흩어지던 병사들이 조금 돌아옵니다.',
        run: G => { const n = byTag(G, 'nobutaka'); if (n) { n.mor = Math.min(90, n.mor + 12); for (const k in n.units) n.units[k] *= 1.15; n.men0 *= 1.15; } } },
      { id: 'court', when: G => G.t >= 6 * D && own(G, '교토') === 2 && own(G, '아즈치') === 2, side: 2, msg: '{D}: 조정과 교토의 사찰이 미쓰히데를 맞았습니다. 미쓰히데는 은자를 바치고 교토의 세금을 덜어 줍니다.',
        run: G => { G.sides[2].adj += 6; } },
      { id: 'shibataGo', at: 9 * D, side: 1, msg: '{D}: 시바타 가쓰이에가 우오즈를 내주고 엣추에서 군을 돌립니다. 기타노쇼를 거쳐 오미로 향합니다.' },
      { id: 'ieyasuGo', at: 11 * D, side: 1, msg: '{D}: 도쿠가와 이에야스가 오카자키를 나서 오와리 나루미로 군을 냅니다.' },
    ],
    tick: G => {
      const F = G.flags, hide = byTag(G, 'hide');
      if (!F.hideHime && hide && near(G, hide, '히메지', 10)) {
        F.hideHime = true; hide.mor = Math.min(100, hide.mor + 12); hide.fat = Math.max(0, (hide.fat || 0) - 25);
        SIM.say(G, '하시바 본대가 히메지성에 들어왔습니다. 히데요시는 성의 금은과 쌀을 남김없이 병사들에게 나눠 주고 "이제 돌아올 일은 없다"고 말합니다.', { kind: 'event', big: true, side: 1, x: hide.x, y: hide.y });
      }
      if (!F.hideSettsu && hide && (near(G, hide, '아마가사키', 12) || near(G, hide, '니시노미야', 8))) {
        F.hideSettsu = true;
        SIM.say(G, '히데요시가 셋쓰에 닿았습니다. 이케다 쓰네오키 · 나카가와 기요히데 · 다카야마 우콘이 인질을 보내고 하시바의 깃발 아래 모입니다.', { kind: 'event', big: true, side: 1 });
        // 쓰쓰이: 아직 아케치가 붙잡지 못했다면 하시바에게 서약서를 보낸다 (싸우지는 않는다)
        const t = byTag(G, 'tsutsui');
        if (t && t.side === 2 && t.waver) {
          t.side = 1; t.waver = null; t.passive = true; t.truce = 2; t.lock = null;
          SIM.say(G, '호라가토게: 쓰쓰이 준케이가 하시바에게 서약서를 보냈습니다. 고리야마성의 6천은 아케치를 돕지 않습니다.', { kind: 'event', big: true, x: t.x, y: t.y });
          G.sides[2].adj -= 6;
        }
      }
      // 셋쓰의 성이 공격받으면 장수들이 곧장 움직인다
      if (!F.settsuHit) for (const k of ['이타미', '이바라키', '다카쓰키', '오사카']) { const p = G.PL[k]; if (p && (p.sg || p.side === 2)) { F.settsuHit = true; break; } }
      // 하시바가 먼저 모리를 치면 화의는 깨진다
      if (!F.moriGo && !F.hideBeaten && MORI.some(t => { const m = byTag(G, t); return m && m.bat >= 0; })) {
        F.moriGo = true; F.moriBroke = true; G.sides[1].adj -= 4;
        for (const t of MORI) { const m = byTag(G, t); if (m && m.side === 2) { m.passive = false; m.truce = 0; } }
        SIM.say(G, '하시바가 화의를 어기고 모리 군을 쳤습니다. 모리 군이 화의를 버리고 맞섭니다.', { kind: 'event', big: true });
      }
      // 모리: 히데요시가 크게 지거나 오래 셋쓰에 닿지 못하면 화의를 깬다
      if (!F.moriGo && (F.hideBeaten || (F.mouri && !F.hideHime && G.t > F.mouriT + 6 * D))) {
        F.moriGo = true;
        for (const t of MORI) { const a = byTag(G, t); if (a && a.side === 2) { a.passive = false; a.truce = 0; a.mor = Math.max(a.mor, 75); } }
        SIM.say(G, F.hideBeaten ? '하시바가 크게 졌다는 소식에 깃카와 모토하루가 화의를 찢고 동쪽으로 군을 냅니다. 고바야카와 다카카게도 더는 말리지 않습니다.'
          : '하시바가 빗추에서 머뭇거리는 사이 노부나가의 죽음이 모리 진영에 알려졌습니다. 깃카와 모토하루가 화의를 깨고 군을 냅니다.', { kind: 'event', big: true });
      }
    },
    onCapture: (G, p, old) => {
      const F = G.flags;
      if (p.side === 2 && ['아즈치', '나가하마', '사와야마'].includes(p.key) && !F['omi_' + p.key]) {
        F['omi_' + p.key] = true;
        const men = p.key === '아즈치' ? 2500 : 1200;
        const a = SIM.addArmy(G, { side: 2, nm: '오미 국인중', ldr: p.key === '아즈치' ? '고토 다카하루' : '오미 국인', sk: 2, men, q: 0.85, at: p.key, tag: 'omi' });
        SIM.say(G, `${J(p.nm, '이', '가')} 아케치의 손에 들어왔습니다. 오미의 국인 ${men.toLocaleString()}명이 아케치 깃발 아래 모입니다.${p.key === '아즈치' ? ' 미쓰히데는 아즈치성의 금은을 나눠 줍니다.' : ''}`, { kind: 'event', big: true, side: 2, x: a ? a.x : p.x, y: a ? a.y : p.y });
        if (p.key === '아즈치') G.sides[2].adj += 4;
      }
      if (p.key === '사카모토' && p.side === 1) SIM.say(G, '사카모토성이 떨어졌습니다. 아케치 히데미쓰가 덴슈에 불을 지릅니다.', { kind: 'event', big: true });
    },
    onDestroy: (G, a) => {
      if (a.tag === 'akechi') { G.flags.mitsuDead = true; SIM.say(G, '아케치 미쓰히데가 사카모토로 달아나다 오구루스의 대숲에서 쓰러졌습니다.', { kind: 'event', big: true }); }
      if (a.tag === 'hide') { G.flags.hideDead = true; SIM.say(G, '하시바 히데요시가 전사했습니다.', { kind: 'event', big: true }); }
      if (a.tag === 'saito' || a.tag === 'hidemitsu') G.sides[2].adj -= 6;
      if (a.tag === 'shibata' || a.tag === 'nobutaka' || a.tag === 'niwa') G.sides[1].adj -= 5;
    },
    // 쓰쓰이·호소카와: 가까운 큰 회전에서 하시바가 확실히 우세하면 돌아선다
    onBattleHour: (G, B, P) => {
      if (B.s[1].men0 < 6000 || B.s[2].men0 < 6000 || B.hrs < 2) return;
      for (const t of WAVER) {
        const w = byTag(G, t); if (!w || !w.waver || w.side !== 2) continue;
        if (SIM.hyp(w.x - B.x, w.y - B.y) > 12) continue;
        const R = P[0] / Math.max(1, P[1]);
        const p = Math.min(0.7, w.waver.k * (R - 0.95));
        if (p > 0 && G.rng() < p) {
          w.side = 1; w.waver = null; w.truce = 0; w.passive = false; w.mor = Math.max(w.mor, 80);
          for (const a of SIM.inBattle(G, B, 2)) a.mor = Math.max(0, a.mor - 12);
          G.sides[2].adj -= 8;
          SIM.joinBattle(G, B, w);
          SIM.say(G, `${J(w.ldr, '이', '가')} 아케치를 버렸습니다! ${w.nm} ${Math.round(SIM.menOf(w)).toLocaleString()}명이 하시바 편에 섭니다.`, { kind: 'event', big: true, x: w.x, y: w.y });
          B.log.push({ t: G.t, msg: `${w.ldr} 이반` });
        }
      }
    },
    waverInfo: (G, w) => {
      if (!w.waver || w.side !== 2) return null;
      const who = w.tag === 'tsutsui' ? '쓰쓰이 준케이는 미쓰히데의 요리키로 그 덕을 입었지만, 오다 가의 원수가 되기를 꺼립니다.' : '호소카와 후지타카는 미쓰히데의 오랜 벗이자 사돈이지만, 상투를 자르고 노부나가의 상을 치르며 거절의 뜻을 보였습니다.';
      return `${who} 명령을 따르지 않고 형세를 살핍니다. 히데요시가 셋쓰에 닿기 전에 [설득]에 성공하면 아케치를 따릅니다. 그러지 못하면 하시바 쪽으로 기울고, 근처의 큰 회전에서 하시바가 우세하면 돌아설 수도 있습니다.`;
    },
    persuade: (G, w) => {
      if (!w.waver || w.side !== 2) return { ok: false, msg: '설득할 까닭이 없습니다' };
      const key = 'pers_' + w.tag, last = G.flags[key];
      if (last != null && G.t - last < 24) return { ok: false, msg: `사자가 아직 돌아오지 않았습니다 (${24 - (G.t - last)}시간 뒤 다시)` };
      G.flags[key] = G.t;
      const held = ['아즈치', '나가하마', '사와야마', '오사카'].filter(k => own(G, k) === 2).length;
      const ak = byTag(G, 'akechi'), close = ak && SIM.hyp(ak.x - w.x, ak.y - w.y) < 25;
      const dw = G.sides[2].will - G.sides[1].will;
      const base = w.tag === 'tsutsui' ? 0.12 : 0.03;
      const p = SIM.clamp(base + 0.004 * dw + 0.03 * held + (close ? 0.08 : 0) - (G.flags.hideHime ? 0.08 : 0), 0.03, 0.55);
      if (G.rng() < p) {
        w.waver = null; w.truce = 0; w.passive = false; w.lock = null; w.mor = Math.max(w.mor, 70);
        SIM.say(G, `${J(w.ldr, '이', '가')} 미쓰히데의 사자를 맞아 출진을 약속했습니다. ${J(w.nm, '이', '가')} 아케치의 명령을 따릅니다.`, { kind: 'event', side: 2, big: true, x: w.x, y: w.y });
        return { ok: true, msg: '설득에 성공했습니다' };
      }
      return { ok: false, msg: `${J(w.ldr, '은', '는')} 확답을 피했습니다 (성공 확률 약 ${Math.round(p * 100)}%). 기나이를 더 굳히거나 가까이 다가가면 마음이 움직일지 모릅니다.` };
    },
    onBattleEnd: (G, B) => {
      const hideIn = [...B.s[1].ids].some(i => { const a = G.A.get(i); return a && (a.tag === 'hide' || a.tag === 'hidenaga'); });
      if (B.winner === 2 && hideIn && B.s[1].men0 >= 10000 && (B.shock || 0) >= 4) G.flags.hideBeaten = true;
      if (B.winner === 1 && B.s[2].men0 >= 8000) G.flags.akechiBroken = true;
    },
    aims: {
      1: [
        { nm: '주군의 원수를 갚는다', why: '미쓰히데를 벤 사람이 오다 가의 뒷일을 정합니다. 히데요시가 밤낮으로 달린 까닭도 다른 장수보다 먼저 닿으려는 것이었습니다.', need: [A.flag('mitsuDead', '아케치 미쓰히데를 벤다')], win: '아케치 미쓰히데가 쓰러졌습니다. "사흘 천하"가 끝나고, 주군의 원수를 갚은 하시바 히데요시가 오다 가의 앞자리에 섭니다.' },
        { nm: '기나이를 되찾는다', why: '교토의 조정과 오미·단바의 본거지를 함께 잃으면 미쓰히데를 따를 사람은 없습니다.', need: [A.own(['교토']), A.own(['사카모토', '단바 가메야마', '쇼류지', '아즈치'], 3)], hold: 1, win: '교토와 아케치의 성들이 오다의 손으로 돌아왔습니다. 갈 곳을 잃은 아케치 가는 무너졌습니다.' },
        { nm: '기한까지 형세를 쥔다', out: true, win: '한 달이 지났습니다. 미쓰히데는 끝내 기나이를 굳히지 못했고, 오다의 장수들이 사방에서 모여듭니다.' },
      ],
      2: [
        { nm: '히데요시를 벤다', why: '가장 먼저 돌아온 히데요시가 쓰러지면 남은 장수들은 서로를 살피며 움직이지 못합니다.', need: [A.flag('hideDead', '하시바 히데요시를 벤다')], win: '하시바 히데요시가 쓰러졌습니다. 오다 가의 장수들은 흩어지고, 기나이는 아케치의 것이 되었습니다.' },
        { nm: '돌아온 군세를 물리친다', why: '히데요시가 야마자키에서 지면 원수를 갚는다는 이름은 빛을 잃고, 모리가 화의를 깨고 뒤를 칩니다.', need: [A.flag('hideBeaten', '하시바의 본대를 회전에서 크게 이긴다'), A.own(['교토', '사카모토'])], hold: 5, win: '주고쿠에서 돌아온 군세가 야마자키를 넘지 못했습니다. 모리가 화의를 깼고, 망설이던 이들이 미쓰히데에게 사자를 보냅니다.' },
        { nm: '기나이와 오미를 굳힌다', why: '미쓰히데는 호소카와에게 "쉰 날이나 백 날 안에 기나이를 다지고 물러나겠다"고 써 보냈습니다. 오미의 성을 쥐어 북쪽의 시바타를 막고, 사위와 요리키를 끌어들이는 것이 그 셈이었습니다.', from: 12, need: [A.own(['교토', '사카모토', '아즈치']), A.own(['나가하마', '사와야마'], 1), A.own(['쇼류지', '단바 가메야마'])], hold: 6, win: '오미와 야마시로와 단바가 하나로 이어졌습니다. 오미의 국인과 교토의 조정이 미쓰히데를 따르고, 멀리 있던 오다의 장수들은 제 땅부터 살핍니다.' },
        { nm: '오사카까지 차지한다', why: '오사카는 셋쓰의 목이자 서쪽에서 오는 군세를 막을 가장 큰 성입니다.', from: 10, need: [A.own(['교토', '아즈치', '오사카', '사카모토'])], win: '교토 · 아즈치 · 오사카를 손에 넣었습니다. 조정은 미쓰히데를 기나이의 주인으로 인정합니다.' },
        { nm: '한 달을 버틴다', why: '시간이 흐르면 오다의 장수들은 서로 다투기 시작합니다.', end: true, need: [A.own(['교토', '사카모토']), A.test('전의가 상대보다 크게 뒤지지 않는다', G => G.sides[2].will >= G.sides[1].will - 10)], win: '한 달이 지나도록 교토와 사카모토는 아케치의 손에 있습니다. 미쓰히데의 천하는 사흘로 끝나지 않았습니다.' },
      ],
    },
    ai: {
      1: G => {
        const F = G.flags, d = G.t / D, post = {};
        const goals = [{ key: '오사카', w: 6, hold: true }, { key: '히메지', w: 4, hold: true }, { key: '오카야마', w: 4, hold: true }, { key: '기타노쇼', w: 3, hold: true }];
        // 주고쿠 대회군: 히메지 → 아마가사키 → 야마자키
        if (!F.hideHime) { post.hide = { go: '히메지', fm: true }; post.hidenaga = { go: '히메지', fm: true }; }
        else if (!F.hideSettsu) { post.hide = { go: '아마가사키', fm: true }; post.hidenaga = { go: '아마가사키', fm: true }; }
        const ak = byTag(G, 'akechi');
        const atYama = ak && (near(G, ak, '쇼류지', 8) || near(G, ak, '야마자키', 8));
        if (F.hideSettsu) {
          const allin = ['hide', 'hidenaga', 'nobutaka', 'niwa', ...SETTSU];
          if (atYama && !F.akechiBroken) for (const t of allin) post[t] = { attack: 'akechi' };
          else goals.push({ key: '쇼류지', w: 8 }, { key: '교토', w: 14 }, { key: '사카모토', w: 12 }, { key: '단바 가메야마', w: 8 }, { key: '아즈치', w: 5 });
        } else {
          for (const t of SETTSU) post[t] = { go: { ikeda: '이타미', nakagawa: '이바라키', takayama: '다카쓰키' }[t], stay: true, enter: true };
          post.nobutaka = { go: '오사카', stay: true, enter: true }; post.niwa = { go: '오사카', stay: true };
        }
        post.ukita = F.moriGo ? { go: '오카야마', enter: true, stay: true } : { go: '오카야마', stay: true };
        if (F.moriGo) { post.hidenaga = post.hidenaga || { go: '히메지', stay: true }; }
        post.shibata = d < 13 ? { go: '기타노쇼', fm: true } : { go: '나가하마' };
        if (d >= 13) goals.push({ key: '나가하마', w: 4 }, { key: '사와야마', w: 4 });
        post.nobukatsu = { go: own(G, '아즈치') === 2 ? '히노' : '마쓰가시마', stay: true };
        post.ieyasu = d < 16 ? { go: '기요스', stay: true } : { go: '기후', stay: true };
        post.gamo = { go: '히노', stay: true, enter: true };
        return { goals, post, agg: 1, reach: 40, massK: 1.3, siegeDays: 6 };
      },
      2: G => {
        const F = G.flags, d = G.t / D, post = {};
        const goals = [{ key: '교토', w: 12, hold: true }, { key: '사카모토', w: 10, hold: true }, { key: '단바 가메야마', w: 6, hold: true }, { key: '쇼류지', w: 4, hold: true }];
        // 처음 며칠: 오미를 손에 넣는다. 히데요시가 하리마에 돌아오면 야마자키에 모인다
        const gather = F.hideHime || F.hideSettsu;
        if (own(G, '아즈치') !== 2) {
          post.hidemitsu = own(G, '세타') === 1 ? { go: '세타', assaultK: 3 } : { go: '아즈치', assaultK: 3 };
          goals.push({ key: '아즈치', w: 10 }, { key: '세타', w: 3 });
        } else post.hidemitsu = gather ? { go: '사카모토', enter: true, stay: true } : { go: '아즈치', enter: true, stay: true };
        post.akechi = gather ? { go: '쇼류지', stay: true } : d < 1.5 ? { go: '오쓰', stay: true } : d < 5 && own(G, '아즈치') !== 2 ? { go: '아즈치', assaultK: 3 } : d < 7 ? { go: '교토', stay: true } : { go: '호라가토게', stay: true };
        post.saito = gather ? { go: '야마자키', stay: true } : { go: '교토', stay: true };
        post.tanba = gather ? { go: '야마자키', stay: true } : { go: '단바 가메야마', stay: true };
        // 야마자키에서 하시바가 붙었으면 맞받아친다
        const hide = byTag(G, 'hide');
        if (gather && hide && near(G, hide, '야마자키', 10) && !F.akechiBroken) for (const t of ['akechi', 'saito', 'tanba']) post[t] = { attack: 'hide' };
        if (F.akechiBroken) { post.akechi = { go: '사카모토', enter: true }; post.saito = { go: '사카모토', enter: true }; post.tanba = { go: '단바 가메야마', enter: true }; post.hidemitsu = { go: '사카모토', enter: true }; }
        post.kyogoku = { go: '나가하마', assaultK: 3 }; post.takedaM = { go: '사와야마', assaultK: 3 };
        if (own(G, '나가하마') === 2) post.kyogoku = { go: '나가하마', enter: true, stay: true };
        if (own(G, '사와야마') === 2) post.takedaM = { go: '사와야마', enter: true, stay: true };
        post.omi = { go: '아즈치', stay: true };
        post.tsutsui = { go: '고리야마', stay: true };
        if (F.moriGo) { post.kikkawa = { go: '오카야마', assaultK: 4 }; post.kobaya = { go: '히메지' }; goals.push({ key: '오카야마', w: 5 }, { key: '히메지', w: 4 }); }
        if (F.hideBeaten) goals.push({ key: '오사카', w: 10 }, { key: '이타미', w: 4 });
        return { goals, post, agg: F.hideBeaten ? 1 : 0.7, reach: 30, massK: 1.3, siegeDays: 8, fear: 1.5 };
      },
    },
  });
})();
