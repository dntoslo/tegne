"""Fotavtrykket som før: byggene, ringen (0,1 mm), areal, hjørner og største bygg per etasje for alle modellene i
tests/ref/fotavtrykk.json (eksemplene, tests/ref/*.dnt.json, Slettningsbu og byggene fra test_fotavtrykk.py) skal være like
referansen. Referansen lages med python tests/ref_fotavtrykk.py (se der)."""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ref_fotavtrykk import REF, beregn
def ok(c, m): print(('OK   ' if c else 'FAIL ') + m)

ref = json.load(open(REF, encoding='utf-8'))
modeller = {**ref['filer'], **{f'test_fotavtrykk #{i + 1}': m for i, m in enumerate(ref['test_fotavtrykk'])}}
res, errs = asyncio.run(beregn(modeller))
avvik = []
for k, r in ref['fotavtrykk'].items():
    s = res.get(k)
    if s != r:
        avvik.append(k)
        for i, (a, b) in enumerate(zip(r, s or [])):
            if a != b: print('   ', k, 'etasje', i + 1, 'før', json.dumps(a)[:300], 'nå', json.dumps(b)[:300])
n = sum(len(l['bygg']) for v in ref['fotavtrykk'].values() for l in v)
ok(not avvik, f'fotavtrykket som i referansen for {len(ref["fotavtrykk"])} modeller og {n} bygg, avvik: {avvik[:10]}')
ok(not errs, 'ingen sidefeil ' + str(errs[:3]))
