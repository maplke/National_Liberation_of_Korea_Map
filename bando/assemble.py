#!/usr/bin/env python3
"""영지전 · 한반도 단일 HTML 조립:  python3 assemble.py <출력 index.html>"""
import sys, re
from pathlib import Path
R = Path(__file__).resolve().parent
rd = lambda f: (R / f).read_text(encoding='utf-8')
fl = 'const FL = ((CSIM) => {\n' + '\n'.join(rd('vendor/fl/' + f) for f in ('engine.js', 'ai.js', 'ops.js', 'tac.js', 'plan.js', 'real.js', 'post.js', 'battle.js')) + '\nreturn BAT;\n})(SIM);'
base = rd('vendor/base.js')
assert base.count('baseLabels(P.c)') == 1
base = base.replace('baseLabels(P.c)', 'plateLabels(P.c)')  # 바탕에 얹는 글씨만 영지전의 것으로 바꾼다
fb = rd('vendor/fbui.js')
for a, b in (("['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']", "['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해']"), ('${k.koku}の刻', '${k.koku}시')):
    assert fb.count(a) == 1, a; fb = fb.replace(a, b)
js = [rd('data/map.js').strip()] + [rd('vendor/' + f) for f in ('fields.js', 'posts.js', 'water.js', 'gens.js', 'engine.js')] + [rd('data/world.js')] + [rd('src/' + f + '.js') for f in ('world', 'core', 'house', 'kin', 'diplo', 'court', 'war', 'grand', 'ai')] + [fl, fb, rd('src/bridge.js'), rd('src/ui.js').replace('/*BASE*/', base)]
js = '\n'.join(js); assert '</script' not in js
out = rd('src/shell.html')
for k, v in (('/*TACBASE*/', rd('vendor/tacbase.css')), ('/*TACCSS*/', rd('vendor/fbui.css')), ('/*JS*/', js)):
    assert out.count(k) == 1, k; out = out.replace(k, v)
Path(sys.argv[1]).write_text(out, encoding='utf-8'); print(sys.argv[1], len(out.encode()) // 1024, 'KiB')
