"""Enkelt snitt (9. desember 2026, docs/plan-forenkling.md avsnitt 5): JLo avgjorde at snittet ikke skal ha møbler eller andre detaljer
som kompliserer programmeringen. Snittet har ingen møbler (heller ikke med furnSec, som bare gjelder fasadene), ikke kledningsmønster
(bare fasadene), og bjelkelaget er ett felt i riktig tykkelse uten hver bjelke. Vegger, dekker, tak, kotemerker og terreng står.
Kjør fra repo-roten: python tests/test_snitt_enkelt.py"""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

n_ok = 0; n_fail = 0
def ok(c, m, v=''):
    global n_ok, n_fail
    if c: n_ok += 1; print('OK   ' + m)
    else: n_fail += 1; print('FAIL ' + m, v)

def zr(p):
    zs = [q[1] for r in p['rings'] for q in r]
    return min(zs), max(zs)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1500, 'height': 950})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX.replace('?eksempel', '')); await pg.wait_for_timeout(1500)
        R = lambda c, a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)', [c, a]); Mo = lambda: pg.evaluate('DNTTegn.model()')
        await pg.evaluate("DNTTegn.load({name:'Snitt',walls:[],types:null})")
        for a, b_ in [((0, 0), (8000, 0)), ((8000, 0), (8000, 5000)), ((8000, 5000), (0, 5000)), ((0, 5000), (0, 0))]:
            await R('addWall', {'a': {'x': a[0], 'y': a[1]}, 'b': {'x': b_[0], 'y': b_[1]}, 'type': 'yv', 'height': 2400})
        l2 = await R('addLevel', {})
        await R('addRoof', {'kind': 'gable', 'pitch': 30, 'lvl': l2})
        sid = [s for s in (await Mo())['slabs'] if s['lvl'] == l2][0]['id']
        await R('updateSlab', {'id': sid, 'kind': 'bjelkelag'})
        sl = await pg.evaluate('id=>DNTTegn.slab(id)', sid)
        ok(sl['joists'] > 3, 'etasjeskilleren er et bjelkelag med bjelker i planen', sl['joists'])
        # et stort møbel midt i huset, så snittlinjen går gjennom det
        await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
        await R('addFurn', {'type': 'egen', 'shape': 'rect', 'x': 4000, 'y': 2500, 'ang': 0, 'w': 6000, 'd': 3500, 'h': 900})

        sec0 = await pg.evaluate('DNTTegn._section()'); pol0 = await pg.evaluate('DNTTegn._sectionPolys()')
        ok(len(sec0) > 10 and len(pol0) > 3, 'snittet tegnes', (len(sec0), len(pol0)))
        # 1. ingen møbler, heller ikke med furnSec
        await R('setSheet', {'furnSec': 1})
        sec1 = await pg.evaluate('DNTTegn._section()'); pol1 = await pg.evaluate('DNTTegn._sectionPolys()')
        ok(sec1 == sec0 and pol1 == pol0, 'snittet er det samme med inventar slått på (furnSec gjelder bare fasadene)')
        ok(not any(q['ly'] == 'INVENTAR' or q['fill'] == '#ffffff' for q in pol1), 'ingen møbelflater i snittet')
        await R('setSheet', {'furnSec': 0})
        # 2. kledningsmønster bare på fasadene
        await R('setSheet', {'pattern': 'full'})
        fac = await pg.evaluate('DNTTegn._facade({x:0,y:-1})'); sec = await pg.evaluate('DNTTegn._section()')
        ok(any(l[2] == 'MONSTER' for l in fac), 'fasaden har kledningsmønster')
        ok(not any(l[2] == 'MONSTER' for l in sec), 'snittet har ikke kledningsmønster')
        # L-huset fra tests/test_tak_regresjon.py («overlapp»): her ga den gamle koden kledningsmønster i snittet (44 streker)
        cur = await Mo()
        await pg.evaluate("DNTTegn.load({name:'Overlapp',walls:[],types:null})")
        async def box(x0, y0, x1, y1, h=2400):
            ids = []
            for a, b_ in [((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))]:
                ids.append(await R('addWall', {'a': {'x': a[0], 'y': a[1]}, 'b': {'x': b_[0], 'y': b_[1]}, 'type': 'yv', 'height': h}))
            return ids
        wa = await box(0, 0, 8000, 6000); wb = await box(8000, 1000, 12000, 5000, 2200)
        await R('addRoof', {'wall': wa[0], 'kind': 'gable', 'pitch': 27})
        await R('addRoof', {'walls': wb, 'kind': 'gable', 'pitch': 35, 'ridge': 'short'})
        await R('setSheet', {'pattern': 'full'})
        secL = await pg.evaluate('DNTTegn._section()')
        ok(len(secL) > 10 and not any(l[2] == 'MONSTER' for l in secL), 'snittet i L-huset har ikke kledningsmønster',
           (len(secL), sum(l[2] == 'MONSTER' for l in secL)))
        await pg.evaluate('m=>DNTTegn.load(m)', cur)
        # 3. bjelkelaget er ett felt i hele tykkelsen (2400 til 2650), uten bjelker
        pol = await pg.evaluate('DNTTegn._sectionPolys()')
        tre = [q for q in pol if q['fill'] == '#e8dcc4']
        ok(len(tre) == 1 and len(tre[0]['rings']) == 1 and abs(zr(tre[0])[0] - 2400) < 1 and abs(zr(tre[0])[1] - 2650) < 1,
           'bjelkelaget er ett lyst felt fra 2400 til 2650', [(zr(q), len(q['rings'])) for q in tre])
        inne = [q for q in pol if q['fill'] not in ('#e8dcc4',) and zr(q)[0] > 2399 and zr(q)[1] < 2651]
        ok(not inne, 'ingen skårne bjelker eller bjelkesone i dekket', [zr(q) for q in inne])
        sec = await pg.evaluate('DNTTegn._section()')
        ok(not any(abs(l[0][1] - l[1][1]) < 0.5 and 2400 < l[0][1] < 2650 for l in sec if l[2] == 'KONTUR'), 'ingen strek for gulvplata inne i bjelkelaget')
        # betongdekke: grått felt i samme tykkelse
        await R('updateSlab', {'id': sid, 'kind': 'betong'})
        pol = await pg.evaluate('DNTTegn._sectionPolys()')
        ok(any(q['fill'] == '#a6a6a6' for q in pol) and not any(q['fill'] == '#e8dcc4' for q in pol), 'betongdekket er et grått felt')
        # 4. det som skal stå: vegger og tak skåret, kotemerker, takvinkel, terreng
        await R('updateSlab', {'id': sid, 'kind': 'bjelkelag'})
        pol = await pg.evaluate('DNTTegn._sectionPolys()')
        gr = [q for q in pol if q['fill'] == '#c8c8c8']
        ok(len(gr) == 2 and sum(len(q['rings']) for q in gr) >= 3, 'vegger (to sider, samlet over etasjene) og tak er skåret (grå flater)', [(q['fill'], len(q['rings'])) for q in pol])
        svg = ''.join(s['svg'] for s in await pg.evaluate('DNTTegn.sheets()'))
        ok('Gulv 2. etasje' in svg and 'Møne' in svg and 'Terreng' in svg and '30°' in svg, 'kotemerker og takvinkel står på arket')
        ok(not errs, 'ingen sidefeil', errs[:3])
        await b.close()
    print(f'\n{n_ok} OK, {n_fail} FAIL')

asyncio.run(main())
