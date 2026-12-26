#!/usr/bin/env python3
"""전선 사령부 (원본 단일 HTML) + 일본 지도·시나리오·이노 화풍 렌더러 → frontline-japan/index.html

사용: python3 assemble.py <원본 전선 사령부 index.html> <mapdata.js> <출력 index.html>
"""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
src_path, map_path, out_path = sys.argv[1:4]
lines = Path(src_path).read_text(encoding='utf-8').split('\n')


def must_replace(s, old, new, count=1):
    n = s.count(old)
    if n != count:
        raise SystemExit(f'패치 실패 ({n}회 발견, {count}회 기대): {old[:80]!r}')
    return s.replace(old, new)


# ---------------- 구획 나누기 ----------------
i_script = lines.index('<script>')
i_end = lines.index('</script>')
head = '\n'.join(lines[:i_script])
assert lines[i_script + 1].startswith('const MAPDATA = ')
code = lines[i_script + 2:i_end]
tail = '\n'.join(lines[i_end + 1:])

mods, cur = {}, None
order = []
for ln in code:
    m = re.match(r'^/\* ===== (\S+) ===== \*/$', ln)
    if m:
        cur = m.group(1); order.append(cur); mods[cur] = []
    if cur:
        mods[cur].append(ln)
pre = code[:code.index('/* ===== engine.js ===== */')]


def strip_scen(ls):
    out, skip = [], None
    for ln in ls:
        if skip:
            if re.match(skip, ln):
                skip = None
            continue
        if re.match(r'^SCEN\.push\(', ln):
            skip = r'^\}\);$'; continue
        if ln == '(() => {':
            skip = r'^\}\)\(\);$'; continue
        if ln.startswith('SCEN.sort('):
            continue
        out.append(ln)
    return out


for k in ('scen.js', 'scen2.js', 'scen_kr.js'):
    mods[k] = strip_scen(mods[k])
txt = {k: '\n'.join(v) for k, v in mods.items()}

# ---------------- 엔진: 사인 곡선 (상송) 투영 ----------------
e = txt['engine.js']
e = must_replace(e, 'M.P = (lon, lat) => [(lon - raw.bbox[0]) * raw.kx, (raw.bbox[3] - lat) * raw.ky];',
    'if (raw.proj) { const pj = raw.proj; M.P = (lon, lat) => [(lon - pj.lon0) * pj.kx * Math.cos(lat * Math.PI / 180) - pj.x0, (pj.lat1 - lat) * raw.ky];'
    ' M.L = (x, y) => { const lat = pj.lat1 - y / raw.ky; return [pj.lon0 + (x + pj.x0) / (pj.kx * Math.cos(lat * Math.PI / 180)), lat]; }; }\n'
    '  else { M.P = (lon, lat) => [(lon - raw.bbox[0]) * raw.kx, (raw.bbox[3] - lat) * raw.ky]; M.L = (x, y) => [x / raw.kx + raw.bbox[0], raw.bbox[3] - y / raw.ky]; }')
e = must_replace(e, 'at: [city.x / M.kx + M.bbox[0], M.bbox[3] - city.y / M.ky]', 'at: M.L(city.x, city.y)')
# 시나리오가 정하는 부대 이름 (번호로 만드는 새 편성 부대)
e = must_replace(e, "  if (typeof tok === 'string') return tok;\n  const n = tok;",
    "  if (typeof tok === 'string') return tok;\n  const n = tok;\n  if (G.sc.unitNm) { const r = G.sc.unitNm(nat, ty, n); if (r) return r; }")
# 농성 부대 피해 배율 (시나리오가 u.dmul을 정한다: 성에 든 수비대 등)
e = must_replace(e, "      tm /= (1 + 0.5 * d.ent);\n      if (d.st === 'retreat') tm *= 1.6;", "      tm /= (1 + 0.5 * d.ent);\n      if (d.dmul) tm *= d.dmul;\n      if (d.st === 'retreat') tm *= 1.6;")
txt['engine.js'] = e
txt['ai.js'] = must_replace(txt['ai.js'], "const mine = G.units.filter(u => !u.dead && u.side === side && u.st === 'ok' && !nav(u) && (autoOnly ? isAuto(G, u) : true));",
    "const mine = G.units.filter(u => !u.dead && u.side === side && u.st === 'ok' && !nav(u) && !u.pin && (autoOnly ? isAuto(G, u) : true)); // pin: 시나리오가 묶어 둔 농성 부대")

s = txt['scen.js']
s = must_replace(s, '  const M = G.M; const [lon0, , , lat1] = M.bbox;\n  for (let i = 0; i < M.N; i++) {\n    if (M.land[i] !== 1 || G.own[i] !== 2) continue;\n    const lon = M.cx(i) / M.kx + lon0, lat = lat1 - M.cy(i) / M.ky;',
    '  const M = G.M;\n  for (let i = 0; i < M.N; i++) {\n    if (M.land[i] !== 1 || G.own[i] !== 2) continue;\n    const [lon, lat] = M.L(M.cx(i), M.cy(i));')
txt['scen.js'] = s
s = txt['scen2.js']
s = must_replace(s, '  const M = G.M; const [lon0, , , lat1] = M.bbox; let n = 0;', '  const M = G.M; let n = 0;')
s = must_replace(s, '    const lon = M.cx(i) / M.kx + lon0, lat = lat1 - M.cy(i) / M.ky;\n    if (!test(lon, lat)) continue;',
    '    const [lon, lat] = M.L(M.cx(i), M.cy(i));\n    if (!test(lon, lat)) continue;')
txt['scen2.js'] = s

# ---------------- UI: 이노 화풍 ----------------
u = txt['ui.js']
INO_PAL = ("    japan: { sea: '#e7dcc0', open: '#e8dab0', forest: '#d2d39f', marsh: '#cdd5b3', hills: '#dccf9e', mount: '#cdc595', urban: '#dfc59c', desert: '#e8dab0', impass: '#c2b68a' },\n"
           "    kyushu: { sea: '#e7dcc0', open: '#e8dab0', forest: '#d2d39f', marsh: '#cdd5b3', hills: '#dccf9e', mount: '#cdc595', urban: '#dfc59c', desert: '#e8dab0', impass: '#c2b68a' },\n"
           "    kyushu45: { sea: '#e7dcc0', open: '#e8dab0', forest: '#d2d39f', marsh: '#cdd5b3', hills: '#dccf9e', mount: '#cdc595', urban: '#dfc59c', desert: '#e8dab0', impass: '#c2b68a' },\n")
u = must_replace(u, '  const PAL = {\n', '  const PAL = {\n' + INO_PAL)
ino = (HERE / 'ino.js').read_text(encoding='utf-8')
u = must_replace(u, '  /* ---------------- 기본 지도 ---------------- */\n  function drawBase() {\n',
    ino + '\n  /* ---------------- 기본 지도 ---------------- */\n  function drawBase() {\n    if (G.M.raw.style === \'ino\') return drawBaseIno();\n')
# 도시: 이노 도의 성하 표시 (붉은 동그라미)와 한자 지명
u = must_replace(u, "      } else { c.fillStyle = '#2d2c27'; c.fillRect(sx - (ct.size >= 2 ? 2.5 : 1.8), sy - (ct.size >= 2 ? 2.5 : 1.8), ct.size >= 2 ? 5 : 3.6, ct.size >= 2 ? 5 : 3.6); }",
    "      } else if (M.raw.style === 'ino' && M.raw.castle && M.raw.castle.includes(ct.nm)) { c.fillStyle = '#b8402c'; c.strokeStyle = '#2d2c27'; c.lineWidth = 1; c.beginPath(); c.arc(sx, sy, ct.size >= 2 ? 3.6 : 2.8, 0, Math.PI * 2); c.fill(); c.stroke(); }\n"
    "      else { c.fillStyle = '#2d2c27'; c.fillRect(sx - (ct.size >= 2 ? 2.5 : 1.8), sy - (ct.size >= 2 ? 2.5 : 1.8), ct.size >= 2 ? 5 : 3.6, ct.size >= 2 ? 5 : 3.6); }")
u = must_replace(u, "      c.fillStyle = vp ? '#1f1d18' : '#3b3a33'; c.fillText(label, sx + 8, sy - 1);\n    }",
    "      c.fillStyle = vp ? '#1f1d18' : '#3b3a33'; c.fillText(label, sx + 8, sy - 1);\n"
    "      const kj = M.raw.kanji && M.raw.kanji[ct.nm];\n"
    "      if (kj && (vp || V.s > 0.9)) { c.font = `600 ${fs - 1.5}px ${MINCHO}`; c.lineWidth = 2.6; c.strokeStyle = 'rgba(246,240,222,.85)'; c.strokeText(kj, sx + 8, sy + fs - 1); c.fillStyle = '#8a3324'; c.fillText(kj, sx + 8, sy + fs - 1); }\n"
    "    }")
u = must_replace(u, "const e = sc.era || (sc.year >= 1946 ? '한반도' : '제2차 세계대전');", "const e = sc.era || '일본 열도';")
# 확대 한계: 원작은 9배(1km = 9px)까지. 일본 지도는 고갯길과 숙역을 보려면 더 들어가야 한다
u = must_replace(u, "V.s = clamp(V.s, minS, 9);", "V.s = clamp(V.s, minS, 48);")
txt['ui.js'] = u

# ---------------- 머리말과 도움말 ----------------
h = head
h = must_replace(h, '<title>전선 사령부</title>', '<title>전선 사령부 · 일본 열도</title>\n<meta name="claude:search" content="이노 다다타카의 대일본연해여지전도(1821) 화풍으로 그린 일본 지도 위의 실시간 작전 워게임입니다. 사단·번병 부대를 군단과 군으로 묶어 이동·공세·전선 명령을 내리고, 보급과 성곽과 가도가 승패를 가릅니다. 1868 보신 전쟁, 1877 세이난 전쟁, 1945 올림픽 작전(가상) 시나리오가 있고 AI와 겨루거나 여럿이 할 수 있습니다. 고지도 스타일 전략 시뮬레이션, 실시간 전술 게임.">')
h = must_replace(h, 'family=Black+Han+Sans&', 'family=Black+Han+Sans&family=Shippori+Mincho:wght@500;700&')
h = must_replace(h, '<div class="kicker">제2차 세계대전 · 실시간 작전 시뮬레이션</div>\n        <h1>전선 사령부</h1>',
    '<div class="kicker">大日本沿海輿地全圖 · 실시간 기동·전투 시뮬레이션</div>\n        <h1>전선 사령부 <span style="font-family:\'Shippori Mincho\',serif;font-weight:700;color:#b8402c;font-size:.62em;vertical-align:.18em">日本</span></h1>')
h = must_replace(h, '<p class="lede">사단을 군단과 군으로 묶어 전선을 긋고 공세를 지시하십시오. 도로는 진격 속도를, 철도는 보급과 병력 수송을, 거점 도시는 승패를 결정합니다.</p>',
    '<p class="lede">이노 다다타카가 17년에 걸쳐 걸으며 잰 대일본연해여지전도 (1821) 위에서 군을 움직이십시오. 붉은 측량선은 가도, 푸른 선은 강, 붉은 동그라미는 성하 마을입니다. 가도는 진격 속도를, 항구와 성은 보급과 승패를 결정합니다.</p>')
h = must_replace(h, '통영 상륙 작전처럼 짧은 작전은', '짧은 작전은')
h = must_replace(h, '벨기에·네덜란드·루마니아 같은 나라는 혼자 전쟁에서 빠집니다.', '보신 전쟁의 구막부처럼 동맹 안의 작은 세력은 혼자 전쟁에서 빠집니다 (에도 무혈 개성).')
i0 = h.index('          <h3>대대 규모 작전 (통영 상륙 작전)</h3>')
i1 = h.index('        </section>', i0)
JP_HELP = '''          <h3>이노 도 (대일본연해여지전도)</h3>
          <ul>
            <li>지도는 이노 다다타카 측량대가 1800~1816년에 잰 해안선과 가도를 1821년 막부에 바친 대일본연해여지전도의 화풍으로 다시 그렸습니다. 원본 소도처럼 교토를 지나는 경선 (京都 中度)을 중심으로 한 사인 곡선 투영이고, 위쪽의 「西一度」「東三度」 같은 글은 교토 기준 경도입니다.</li>
            <li>붉은 선은 측량대가 걸은 가도 (도카이도·나카센도·오슈 가도 등), 푸른 선은 강, 녹색 언덕 무늬는 산지, 붉은 동그라미는 성하 마을입니다. 바다로 뻗은 가는 선은 나침반 방위선이고, 붉은 별 (☆)은 측량대가 천문 관측을 한 곳입니다.</li>
            <li>지형과 강은 오늘날의 고도 자료에서 뽑아 이노 도의 모습에 맞춰 단순하게 그렸습니다.</li>
            <li>주요 가도의 노선은 인문학 오픈데이터 공동이용센터(CODH)의 「에도 주요 가도 데이터셋」(doi:10.20676/00000452, CC BY-SA 4.0)을 따랐고, 여기 없는 와키오칸 (미노지·슨슈 왕환·나카미치 왕환·이다 가도 등)은 당대 도중도의 역참과 고개를 이어 그렸습니다. 붉은 점선은 바다를 건너는 나루 (도카이도 七里の渡し)로, 배로만 건너므로 육군은 사야지로 돌아갑니다.</li>
            <li><b>통행 불가 (険)</b>: 가도가 지나지 않는 해발 700m 이상의 산지는 모두 막혀 있습니다 (갈색 빗금과 테두리). 가도와 성하 마을 둘레는 골짜기처럼 열려 있어, 산을 넘으려면 가도가 넘는 고개 (우스이·와다·노무기·기소지·미사카 등)를 따라가야 합니다. 테두리는 고도를 매끄럽게 다듬은 등치선이고, 칸의 절반 이상이 테두리 안이면 그 칸은 들어갈 수 없습니다.</li>
            <li><b>습지 (沢)</b>: 푸른 갈대 무늬와 점선 테두리는 해발 몇 m의 근세 저습지와 갯벌 (에치고 평야의 潟, 간토의 소택지, 노비 輪中, 야쓰시로 해안 등)과 에조치의 습원입니다. 지나갈 수는 있지만 매우 느리고 보급이 어렵습니다. 가도가 지나는 칸은 길로 다닙니다.</li>
          </ul>
          <h3>1868 보신 전쟁</h3>
          <ul>
            <li>부대 하나가 번병 1~2천 명입니다. 철도는 없고, 가도와 항구가 보급을 나릅니다. 구막부 해군의 가이요마루가 오사카만에 있습니다.</li>
            <li>구막부 (에도)는 전쟁 의지가 꺾이면 에도를 내주고 물러납니다 (에도 무혈 개성). 그 뒤 탈주병이 아이즈로 가고, 오우에쓰 열번 동맹이 마지막까지 싸웁니다. 아이즈 와카마쓰가 떨어지면 전쟁이 끝납니다.</li>
            <li>교토에 비단 깃발이 오르면 요도·쓰 번이, 오사카가 떨어지면 긴키·도카이의 여러 번이 신정부로 돌아섭니다. 8월 무렵 아키타 번이 동맹을 떠납니다.</li>
          </ul>
          <h3>1877 세이난 전쟁</h3>
          <ul>
            <li>규슈 지도는 한 칸이 3km로 촘촘합니다. 사쓰마군 대대는 처음에 매우 강하지만 보충이 적고, 정부군은 하카타·나가사키 항구와 해군을 통해 끝없이 증원됩니다.</li>
            <li>구마모토성은 진대 수비대가 지키는 요새입니다. 3월 19일 충배군이 야쓰시로 해안에, 4월 27일 별동 여단이 가고시마에 상륙합니다.</li>
          </ul>
          <h3>1945 올림픽 작전 (가상)</h3>
          <ul>
            <li>일어나지 않은 작전입니다. 미군은 세 해안 교두보에서 시작하고, X+3일에 제9군단이 가이몬다케 앞에 상륙합니다. 함정 전대가 해안 14km 안의 일본군을 함포로 칩니다.</li>
            <li>일본군은 해안 진지에 굳게 자리 잡고 있고, 북규슈의 제56군에서 철도로 사단을 내려보냅니다. 처음 열흘은 특공 공격으로 미군 해상 보급이 줄어듭니다.</li>
          </ul>
'''
h = h[:i0] + JP_HELP + h[i1:]
head = h

mapdata = Path(map_path).read_text(encoding='utf-8').strip()
assert mapdata.startswith('const MAPDATA = ')
scen_jp = (HERE / 'scen_jp.js').read_text(encoding='utf-8')

body = []
body += pre
for k in order:
    body.append(txt[k])
    if k == 'scen_kr.js':
        body.append(scen_jp)
out = head + '\n<script>\n' + mapdata + '\n' + '\n'.join(body) + '\n</script>\n' + tail
Path(out_path).write_text(out, encoding='utf-8')
print('wrote', out_path, len(out.encode()) // 1024, 'KB')
