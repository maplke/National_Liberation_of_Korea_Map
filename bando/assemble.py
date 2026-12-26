#!/usr/bin/env python3
"""영지전 · 한반도 단일 HTML 조립:  python3 assemble.py <출력 index.html>"""
import sys, re
from pathlib import Path
R = Path(__file__).resolve().parent
rd = lambda f: (R / f).read_text(encoding='utf-8')
fl = 'const FL = ((CSIM) => {\n' + '\n'.join(rd('vendor/fl/' + f) for f in ('engine.js', 'ai.js', 'ops.js', 'tac.js', 'plan.js', 'real.js', 'post.js', 'battle.js')) + '\nreturn BAT;\n})(SIM);'
base = rd('vendor/base.js')
assert base.count('baseLabels(P.c)') == 1
for a, b in (("x.createRadialGradient(r() * n, r() * n, 0, r() * n, r() * n, 40 + r() * 60)", "((u, v, q) => x.createRadialGradient(u, v, 0, u, v, q))(80 + r() * 96, 80 + r() * 96, 40 + r() * 36)"),  # 얼룩이 뿔 모양으로 찢어지던 것
             ("(0.09 + 0.05 * t)", "(0.13 + 0.05 * t)"), ("'rgba(112,96,62,.13)'", "idx ? 'rgba(98,70,40,.34)' : 'rgba(112,86,52,.2)'"), ("'rgba(168,74,48,.82)'", "'rgba(184,48,32,.88)'"), ("`rgba(140,98,62,${clamp(0.3 + V.s * 0.16, 0.3, 0.66)})`", "`rgba(180,66,46,${clamp(0.26 + V.s * 0.16, 0.26, 0.62)})`"), ("'rgba(250,243,222,.72)'", "'rgba(250,243,222,.5)'"),
             ("'rgba(170,140,90,.07)'", "'rgba(170,140,90,.012)'"),  # 256픽셀마다 되풀이되던 얼룩 무늬를 뺀다
             ("c.setLineDash([]); c.restore();\n    yield; const land", "c.setLineDash([]); c.restore();\n    c.save(); c.lineWidth = 0.55; for (const [cx, cy] of R.compass) { const [sx, sy] = toS(cx, cy), L = Math.max(V.w, V.h) * 2; for (let a = 0; a < 16; a++) { const t = a * Math.PI / 8; c.strokeStyle = a % 4 === 0 ? 'rgba(170,50,35,.28)' : 'rgba(170,50,35,.15)'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.sin(t) * L, sy - Math.cos(t) * L); c.stroke(); } } c.restore();\n    yield; const land")):
    assert base.count(a) == 1, (base.count(a), a); base = base.replace(a, b)
base = base.replace('baseLabels(P.c)', 'plateLabels(P.c)')  # 바탕에 얹는 글씨만 영지전의 것으로 바꾼다
fb = rd('vendor/fbui.js')
for a, b in (("['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']", "['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해']"), ('${k.koku}の刻', '${k.koku}시')):
    assert fb.count(a) == 1, a; fb = fb.replace(a, b)
js = [rd('data/map.js').strip()] + [rd('vendor/' + f) for f in ('fields.js', 'posts.js', 'water.js', 'gens.js', 'engine.js')] + [rd('data/world.js')] + [rd('src/' + f + '.js') for f in ('world', 'core', 'house', 'kin', 'diplo', 'court', 'war', 'grand', 'cause', 'ai')] + [fl, fb, rd('src/bridge.js'), rd('src/ui.js').replace('/*BASE*/', base).replace('/*MAP*/', rd('src/uimap.js')).replace('/*POL*/', rd('src/uipol.js')).replace('/*LAW*/', rd('src/uilaw.js'))]
js = '\n'.join(js); assert '</script' not in js
out = rd('src/shell.html')
for k, v in (('/*TACBASE*/', rd('vendor/tacbase.css')), ('/*TACCSS*/', rd('vendor/fbui.css')), ('/*JS*/', js)):
    assert out.count(k) == 1, k; out = out.replace(k, v)
Path(sys.argv[1]).write_text(out, encoding='utf-8'); print(sys.argv[1], len(out.encode()) // 1024, 'KiB')
