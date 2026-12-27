'use strict';
// 단위: 1 = 1m. 화면은 항상 북쪽이 위인 탑뷰.
const W = 4800, H = 3600, C = 16;

const ROADS = {
  lane:   { name: '소로', hw: 5,  lanes: 1, sp: 28, cost: 4,  up: .006, rank: 0, zone: 1, desc: '좁은 흙길. 싸지만 금방 막힙니다.' },
  street: { name: '가로', hw: 7,  lanes: 2, sp: 45, cost: 8,  up: .012, rank: 1, zone: 1, desc: '시가지의 기본 도로입니다.' },
  avenue: { name: '대로', hw: 13, lanes: 4, sp: 62, cost: 20, up: .035, rank: 2, zone: 1, mile: 1, desc: '많은 차량을 받는 간선도로입니다.' },
  high:   { name: '국도', hw: 9,  lanes: 4, sp: 95, cost: 26, up: .04,  rank: 3, zone: 0, mile: 2, desc: '빠른 도로. 길가에 건물을 지을 수 없습니다.' }
};
// cap = 칸(16m)당 인구 또는 일자리
const ZONES = [null,
  { id: 1, name: '주택지',   short: '주', col: '#d8b93c', cap: 4.2, res: 1, w: [1, 2], d: [2, 3], min: 1, pw: .4, desc: '단독주택이 들어섭니다.' },
  { id: 2, name: '공동주택', short: '주', col: '#d07c2c', cap: 13,  res: 1, w: [2, 3], d: [3, 4], min: 2, pw: .4, mile: 2, desc: '아파트와 연립. 인구가 많아야 수요가 생깁니다.' },
  { id: 3, name: '상업지',   short: '상', col: '#c8473c', cap: 6,   w: [1, 3], d: [2, 3], min: 1, pw: .9, desc: '점포와 시장. 주민이 손님입니다.' },
  { id: 4, name: '업무지',   short: '업', col: '#4a7ea6', cap: 11,  w: [2, 3], d: [3, 4], min: 2, pw: .9, mile: 3, desc: '사무소와 은행. 학교가 가까우면 잘 자랍니다.' },
  { id: 5, name: '공업지',   short: '공', col: '#80628f', cap: 5,   w: [2, 4], d: [3, 4], min: 2, pw: 1.3, pol: 1, desc: '공장. 일자리를 주지만 매연을 냅니다.' }
];
// r = 도로를 따라 미치는 거리(m)
const SERV = {
  wtower:  { cat: 'util', name: '급수탑',       cost: 3500,  up: 45,  w: 32, d: 32, water: 900, desc: '어디서나 물을 공급합니다. 하루 900톤.' },
  intake:  { cat: 'util', name: '정수장',       cost: 14000, up: 160, w: 64, d: 48, water: 6000, wet: 1, mile: 1, desc: '물가 도로에 놓습니다. 하루 6,000톤.' },
  outfall: { cat: 'util', name: '하수 배출구',  cost: 2500,  up: 30,  w: 24, d: 24, sew: 1500, wet: 1, pol: 2, desc: '물가 도로에 놓습니다. 하루 1,500톤. 주변이 더러워집니다.' },
  sewp:    { cat: 'util', name: '하수처리장',   cost: 24000, up: 260, w: 96, d: 64, sew: 9000, wet: 1, mile: 3, desc: '물가 도로에 놓습니다. 하루 9,000톤.' },
  psmall:  { cat: 'util', name: '소형 발전소',  cost: 6000,  up: 110, w: 48, d: 48, power: 1600, pol: 2, desc: '1,600kW. 매연이 조금 납니다.' },
  pbig:    { cat: 'util', name: '화력발전소',   cost: 30000, up: 460, w: 112, d: 80, power: 10000, pol: 6, mile: 2, desc: '10,000kW. 주택지에서 멀리 두세요.' },
  clinic:  { cat: 'pub', name: '의원',     cost: 5000,  up: 90,  w: 32, d: 32, kind: 'health', r: 800, desc: '가까운 주민의 건강을 돌봅니다.' },
  hosp:    { cat: 'pub', name: '병원',     cost: 22000, up: 380, w: 80, d: 64, kind: 'health', r: 2100, mile: 3, desc: '넓은 지역을 맡는 종합병원입니다.' },
  school:  { cat: 'pub', name: '초등학교', cost: 6500,  up: 110, w: 64, d: 64, kind: 'edu', r: 850, desc: '학교가 가까우면 주택과 사무소가 발전합니다.' },
  high:    { cat: 'pub', name: '고등학교', cost: 15000, up: 240, w: 96, d: 64, kind: 'edu', r: 1500, mile: 2, desc: '더 먼 곳까지 통학합니다.' },
  univ:    { cat: 'pub', name: '대학',     cost: 45000, up: 620, w: 160, d: 112, kind: 'edu', r: 3000, mile: 4, desc: '시 전체의 교육 수준을 끌어올립니다.' },
  fire:    { cat: 'pub', name: '소방서',   cost: 5500,  up: 95,  w: 32, d: 32, kind: 'fire', r: 1100, desc: '불이 번지기 전에 끕니다.' },
  pbox:    { cat: 'pub', name: '파출소',   cost: 2500,  up: 45,  w: 16, d: 24, kind: 'police', r: 500, desc: '작은 구역의 치안을 맡습니다.' },
  police:  { cat: 'pub', name: '경찰서',   cost: 9000,  up: 160, w: 48, d: 32, kind: 'police', r: 1400, mile: 1, desc: '넓은 구역의 치안을 맡습니다.' },
  hall:    { cat: 'pub', name: '시청',     cost: 40000, up: 300, w: 80, d: 80, hall: 1, one: 1, mile: 3, desc: '시 전체 만족도가 오르고 세수가 5% 늘어납니다.' },
  plaza:   { cat: 'park', name: '광장',       cost: 1800,  up: 18,  w: 32, d: 32, kind: 'park', r: 380, desc: '작은 쉼터입니다.' },
  park:    { cat: 'park', name: '근린공원',   cost: 4000,  up: 35,  w: 64, d: 48, kind: 'park', r: 650, desc: '동네 공원. 땅값이 오릅니다.' },
  bigpark: { cat: 'park', name: '시민공원',   cost: 16000, up: 130, w: 144, d: 112, kind: 'park', r: 1300, mile: 2, desc: '못과 숲길이 있는 큰 공원입니다.' },
  stad:    { cat: 'park', name: '공설운동장', cost: 28000, up: 240, w: 144, d: 112, kind: 'park', r: 1900, mile: 3, desc: '시민 모두가 찾는 경기장입니다.' },
  depot:   { cat: 'tran', name: '전차 차고', cost: 9000,  up: 150, w: 64, d: 48, depot: 1, mile: 1, desc: '전차 선로와 이어진 도로에 놓으면 전차가 다닙니다.' },
  station: { cat: 'tran', name: '기차역',    cost: 18000, up: 220, w: 112, d: 32, rail: 1, one: 1, mile: 1, desc: '철길 120m 안쪽 도로에 놓습니다. 상업과 공업이 살아납니다.' }
};
const MILES = [
  { pop: 0, name: '마을' }, { pop: 400, name: '면', gift: 8000 }, { pop: 1200, name: '읍', gift: 15000 },
  { pop: 3000, name: '시', gift: 30000 }, { pop: 7000, name: '중도시', gift: 50000 },
  { pop: 14000, name: '대도시', gift: 80000 }, { pop: 26000, name: '광역 대도시', gift: 150000 }
];
const COVER = { health: '의료', edu: '교육', fire: '소방', police: '치안', park: '공원' };

const ERAS = [
  { name: '1920년대 동판', year: 1920, print: '동판 2색 인쇄', paper: '#e8dab7', margin: '#dccca4', ink: '#2b2118', water: '#cdd3bd', wline: '#4f6f72', cont: '#a07c4c', ca: .55, wood: null, tree: '#5d6238', hach: 1, shade: 0,
    road: { lane: '#efe4c4', street: '#f3e9cc', avenue: '#e8cf98', high: '#dcb877' }, house: '#3a2c20', shop: '#6d2f22', work: '#33404a', built: '#e2cfa2', grid: '#8a7550', accent: '#8f2f20' },
  // 1930년대: 「통영읍전도」. 시가지는 산호색 한 판, 산은 올리브색, 바다는 잿빛
  { name: '1930년대 읍전도', year: 1930, print: '석판 4색 인쇄', cart: 'box', paper: '#efe3cd', margin: '#e6d8bf', ink: '#3a2e2a', case: '#a5473a', water: '#c3c9c2', wline: '#6f8482', soft: 1, cont: '#8f8a68', ca: .45, wood: '#c5c49d', dots: 1, tree: '#747a48', shade: .1,
    road: { lane: '#f6ecd8', street: '#f8efdc', avenue: '#fbf4e4', high: '#e8a08a' }, house: '#8d3a30', built: '#eeb8a4', grid: '#9a8468', accent: '#c2402f', lots: [0, '#e6705c', '#d95a48', '#c93f33', '#b04a52', '#d08068'], base: '#ea7a66' },
  // 1940년대: JANIS 통영포 도면. 분홍 종이에 먹 한 색, 빗금 시가지, 점 찍은 갯벌, 붉은 동그라미
  { name: '1940년대 군용 도면', year: 1940, print: '먹 1색, 붉은색 덧찍기', cart: 'plan', paper: '#ecc4b4', margin: '#e2b5a4', ink: '#231a1a', water: '#e6b8a8', wline: '#3b2a2a', bare: 1, stip: 1, cont: '#7a5148', ca: .38, wood: null, tree: '#5d423c', sparse: 1, shade: 0, ring: '#c4262b', sans: 1, dual: 1,
    road: { lane: '#ecc4b4', street: '#f3d3c5', avenue: '#f8dfd3', high: '#f8dfd3' }, house: '#231a1a', built: '#ddab9a', grid: '#5a3f3a', accent: '#b81f26', lots: [0, '#d9a392', '#d9a392', '#6b5350', '#a98074', '#cf9a89'], pat: [0, [4], [3], [2.4], [3, 1], [6, 1]], base: '#d9a392' },
  // 1950년대: 미 육군 지도창 여수 도엽. 푸른 바다와 방안선, 갈색 등고선, 주황 시가지, 붉은 도로와 지명
  { name: '1950년대 지형도', year: 1950, print: '오프셋 5색 인쇄', cart: 'ams', paper: '#f4f3ec', margin: '#e9eaee', ink: '#1f2126', water: '#b9cbea', wline: '#3f5fae', depth: 1, cont: '#a8683f', ca: .85, wood: '#c9d5b4', tree: '#6f9468', shade: .1, gridOn: 1, sans: 1, dual: '#c4262b', paddy: '#4a6cc0',
    road: { lane: '#f4f3ec', street: '#f3b9a6', avenue: '#d2503c', high: '#b8322a' }, house: '#6a4a2c', built: '#f3d9a0', grid: '#4a6fd0', accent: '#c4262b', lots: [0, '#f0bf5c', '#eaa53c', '#e2862e', '#d9954a', '#c9a878'], base: '#efbf62' }
];
const eraOf = y => y < 1930 ? 0 : y < 1940 ? 1 : y < 1950 ? 2 : 3;

const RNAMES = '한빛 솔내 버들 가온 새터 느티 달맞이 물레 나루 은행 돌담 샘골 참새미 까치 매화 두레 아침 너른 배꽃 밤실 갈대 푸른 대숲 모래내 안골 윗말 아랫말 장터 우물 서당 구름 별내 마루 살구 진달래 제비 옹기 누에 연못 소금'.split(' ');
const CNAMES = ['새여울', '한들', '버드내', '미리내', '솔나루', '너른들', '갈마루', '모래여울'];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const hyp = Math.hypot;
function RNG(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// 매큔-라이샤워식 로마자. 옛 군용 지도처럼 한글 지명 옆에 붙인다
function roman(w) {
  const I = 'k kk n t tt r m p pp s ss * ch tch ch\' k\' t\' p\' h'.split(' '), V = 'a ae ya yae ŏ e yŏ ye o wa wae oe yo u wŏ we wi yu ŭ ŭi i'.split(' '), F = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
  let o = '', pf = null; for (const c of w) { const n = c.charCodeAt(0) - 0xAC00; if (n < 0 || n > 11171) { o += c; pf = null; continue; } let i = I[n / 588 | 0], v = V[(n % 588) / 28 | 0], f = F[n % 28];
    if (i === '*') i = ''; if (pf !== null) { const voiced = pf === '' || 'nmngl'.includes(pf); if (!i && 'ktp'.includes(pf) && pf) o = o.slice(0, -1) + { k: 'g', t: 's', p: 'b' }[pf]; else if (!i && pf === 'l') o = o.slice(0, -1) + 'r'; else if (voiced) i = { k: 'g', t: 'd', p: 'b', ch: 'j' }[i] || i; if (pf === 'l' && i === 'r') i = 'l'; if ((i === 'n' || i === 'm') && 'ktp'.includes(pf) && pf) o = o.slice(0, -1) + { k: 'ng', t: 'n', p: 'm' }[pf]; if (i === 'r' && pf && pf !== 'l') i = 'n'; }
    o += i + v + f; pf = f; } return o.toUpperCase();
}
const won = n => Math.round(n).toLocaleString('ko-KR');
