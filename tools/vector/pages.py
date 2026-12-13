"""Writes tools/<theme>/pages.css into skins/<theme>.css, between its pages marks (the pages drawn as posters): vector and acid.
   A rule's page is its first word: "H .qtile" is Home's (PAGES below); every selector of a list has its own.
   py -I tools/vector/pages.py [acid]   (from the repo's root)"""
import re, sys
W = sys.argv[1] if len(sys.argv) > 1 else 'vector'; M = {'vector':'vh', 'acid':'ac'}[W]
S = 'skins/' + W + '.css'; A, B = '/* ⟪%s-pages⟫ written by tools/vector/pages.py from tools/%s/pages.css: edit that, not this */' % (M, W), '/* ⟪/%s-pages⟫ */' % M
R = ':root[data-skin="' + W + '"]'; N = ':not(.zen,.embedded,.beta)'
PAGES = { 'H':R + '[data-pg="home"]:not(.zen,:has(body.pollfocus))', 'FP':R + '[data-pg="free"]' + N, 'TI':R + '[data-pg="timetable"]' + N, 'CA':R + '[data-pg="calendar"]' + N, 'CAD':R + '[data-mode="dark"][data-pg="calendar"]' + N,
  'RV':R + '[data-pg="revision"]' + N, 'RS':R + '[data-pg="resources"]' + N, 'FI':R + '[data-pg="finder"]' + N, 'MJ':R + '[data-pg="mahjong"]' + N, 'NT':R + '[data-pg="notes"]' + N, 'TF':R + '[data-pg="themes"]' + N,
  'G':R + '[data-pg="games"]' + N,
  **{k + 'D':R + '[data-mode="dark"][data-pg="' + v + '"]' + N for k, v in (('MJ', 'mahjong'), ('NT', 'notes'), ('TF', 'themes'), ('TI', 'timetable'), ('RV', 'revision'))}, 'RSF':'html[data-fx="on"][data-skin="' + W + '"][data-pg="resources"]' + N,
  'AP':R + ':is([data-pg="free"],[data-pg="revision"],[data-pg="resources"],[data-pg="finder"],[data-pg="mahjong"],[data-pg="notes"],[data-pg="themes"])' + N,
  'ALL':R + ':is([data-pg="games"],[data-pg="revision"],[data-pg="resources"],[data-pg="finder"],[data-pg="mahjong"],[data-pg="notes"],[data-pg="themes"])' + N }
t = open('tools/' + W + '/pages.css', encoding='utf-8').read()
parts = re.split(r'(/\*.*?\*/|"[^"\n]*")', t, flags=re.S)                                                  # (never inside a comment or a string)
for i in range(0, len(parts), 2): parts[i] = re.sub(r'(?<![\w.#>-])(ALL|AP|MJD|NTD|TFD|TID|RVD|RSF|H|FP|TI|CAD|CA|RV|RS|FI|MJ|NT|TF|G)(?=[ {.:])', lambda m: PAGES[m[1]], parts[i])
t = ''.join(parts).strip()
b = open(S, 'rb').read(); nl = '\r\n' if b'\r\n' in b else '\n'; s = b.decode('utf-8').replace('\r\n', '\n')
if A not in s: s = s.rstrip('\n') + '\n\n' + A + '\n' + B + '\n'
s = s[:s.index(A) + len(A)] + '\n' + t + '\n' + s[s.index(B):]
open(S, 'wb').write(s.replace('\n', nl).encode('utf-8')); print(W + '.css', len(s))
