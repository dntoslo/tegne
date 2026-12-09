"""Møbler (9. desember 2026): eget møbel (rektangel, rund eller oval, fri form) med navn og farge, navn i planen og på arket,
høyde over gulvet (z) i 3D, fasader og IFC (snittet viser aldri møbler), inntil vegg i API-et (wall, inntil, offset, side), grep på hjørnene
(fri form og rektangel), tekstvinduet ved dobbeltklikk, verktøyet (I) med galleriet, Tab og eldre filer.
Kjør fra repo-roten: python tests/test_mobler.py"""
import asyncio, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from playwright.async_api import async_playwright

ok = 0; fail = 0
def chk(c, t, v=''):
    global ok, fail
    if c: ok += 1; print('OK  ', t)
    else: fail += 1; print('FAIL', t, v)

P = lambda x, y: {'x': x, 'y': y}
near = lambda a, b, t=0.6: abs(a - b) <= t

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1500, 'height': 950})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1600)
        ev = pg.evaluate

        # --- eldre filer: Utebod (en hylle) åpnes uendret, og møblene får ingen nye nøkler ---
        ute = json.load(open(os.path.join(ROOT, 'eksempler', 'Utebod.dnt.json'), encoding='utf-8'))
        await ev('m=>DNTTegn.load(m)', ute)
        m = await ev('DNTTegn.model()')
        chk(m['furn'] == ute['furn'], 'eldre fil: møblene er uendret etter åpning', m['furn'])
        f0 = await ev("id=>DNTTegn.furn(id)", ute['furn'][0]['id'])
        chk(f0['name'] == 'Hylle/reol' and f0['label'] is False and f0['z'] == 0, 'bibliotekets møbel: typenavnet, navnet vises ikke, z 0', f0)
        await ev("m=>DNTTegn.load(m)", {**ute, 'furn': [{'id': 'fx', 'type': 'egen', 'shape': 'sirkel', 'x': 1, 'y': 2, 'ang': 0, 'w': 500, 'd': 400, 'h': 700, 'lvl': 'L1'},
                                                    {'id': 'fy', 'type': 'egen', 'shape': 'poly', 'loc': [{'x': 1}], 'x': 1, 'y': 2, 'ang': 0, 'w': 500, 'd': 400, 'h': 700, 'lvl': 'L1'}]})
        m = await ev('DNTTegn.model()')
        chk([f['shape'] for f in m['furn']] == ['rect', 'rect'] and 'loc' not in m['furn'][1], 'ukjent form og fri form uten hjørner blir rektangel', m['furn'])

        # --- hus 8 x 5 m på senterlinjen, yttervegg 250 (innvendig 125 til 7875, 125 til 4875) ---
        await ev("DNTTegn.load({name:'Møbler',walls:[],types:null})")
        await ev("localStorage.removeItem('dnttegn.snap')")
        await ev("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R = lambda c, a: ev('([c,a])=>DNTTegn.run(c,a)', [c, a])
        F = lambda i: ev('id=>DNTTegn.furn(id)', i)
        Mf = lambda i: ev('id=>DNTTegn.model().furn.find(f=>f.id===id)', i)
        async def err(c, a):
            try: await R(c, a); return None
            except Exception as e: return str(e)
        ws = []
        for a, bb in [((0, 0), (8000, 0)), ((8000, 0), (8000, 5000)), ((8000, 5000), (0, 5000)), ((0, 5000), (0, 0))]:
            ws.append(await R('addWall', {'a': P(*a), 'b': P(*bb), 'type': 'yv', 'height': 2400}))
        S, Ø, N, V = ws
        h0 = await ev('DNTTegn._hist()')

        # --- 1. eget møbel: rektangel, rund, oval, fri form ---
        lib = await ev('DNTTegn.furniture()')
        chk(lib['egen']['name'] == 'Eget møbel' and set(lib['egen']['shapes']) == {'rect', 'oval', 'poly'}, 'furniture() har Eget møbel med formene', lib['egen'])
        r1 = await R('addFurn', {'shape': 'rect', 'x': 2000, 'y': 2000, 'w': 1400, 'd': 700, 'h': 760, 'name': 'Arbeidsbord', 'color': '#336699'})
        f = await F(r1)
        chk(f['type'] == 'egen' and f['shape'] == 'rect' and f['w'] == 1400 and f['d'] == 700 and f['h'] == 760 and f['name'] == 'Arbeidsbord' and f['color'] == '#336699',
            'rektangel med navn, mål og farge', f)
        chk(f['label'] is True, 'et eget møbel viser navnet som standard', f)
        rund = await R('addFurn', {'shape': 'oval', 'dia': 900, 'x': 4000, 'y': 2500})
        f = await F(rund)
        chk(f['w'] == 900 and f['d'] == 900 and f['shape'] == 'oval' and f['name'] == 'Eget møbel' and len(f['pts']) == 32, 'rund med diameter (32 hjørner i omrisset)', f)
        oval = await R('addFurn', {'type': 'egen', 'shape': 'oval', 'w': 1600, 'd': 900, 'x': 4000, 'y': 1000, 'name': 'Ovalt bord'})
        f = await F(oval)
        xs = [q['x'] for q in f['pts']]; ys = [q['y'] for q in f['pts']]
        chk(near(max(xs) - min(xs), 1600) and near(max(ys) - min(ys), 900), 'oval med bredde og dybde', f)
        poly = await R('addFurn', {'pts': [P(5000, 1000), P(7000, 1000), P(7000, 2000), P(6000, 3000)], 'name': 'Hjørnesofa', 'h': 850})
        f = await F(poly)
        chk(f['shape'] == 'poly' and f['x'] == 6000 and f['y'] == 2000 and f['w'] == 2000 and f['d'] == 2000 and f['hjorner'],
            'fri form fra hjørnene: midt i boksen, bredde og dybde fra boksen', f)
        chk([(q['x'], q['y']) for q in f['pts']] == [(5000, 1000), (7000, 1000), (7000, 2000), (6000, 3000)], 'fri form: hjørnene i planen er de samme', f['pts'])
        mf = await Mf(poly)
        chk(mf['loc'][0] == {'x': -1000, 'y': -1000} and 'pts' not in mf, 'fri form lagres lokalt (loc) i modellen', mf)
        chk(await ev('DNTTegn._hist()') == h0 + 4, 'hvert møbel er ett angresteg')
        for a, frag in [({'x': 0, 'y': 0}, 'trenger type'), ({'shape': 'trekant', 'x': 0, 'y': 0}, 'shape må være'),
                        ({'shape': 'poly', 'pts': [P(0, 0), P(1000, 0)]}, 'minst 3'),
                        ({'shape': 'poly', 'pts': [P(0, 0), P(1000, 0), P(0, 1000), P(1000, 1000)]}, 'krysse seg selv'),
                        ({'shape': 'poly', 'x': 1, 'y': 1}, 'trenger pts'),
                        ({'type': 'wc', 'x': 0, 'y': 0, 'dia': 400}, 'gjelder bare eget møbel'),
                        ({'shape': 'rect', 'x': 0, 'y': 0, 'dia': 400}, 'bare shape oval'),
                        ({'shape': 'rect', 'x': 0, 'y': 0, 'color': 'blå'}, 'color må være'),
                        ({'shape': 'rect', 'x': 0, 'y': 0, 'w': 0}, 'større enn 0'),
                        ({'shape': 'rect', 'x': 0, 'y': 0, 'z': 'høyt'}, 'z må være et tall')]:
            e = await err('addFurn', a)
            chk(e and frag in e, f'addFurn avviser {a}', e)
        chk(await ev('DNTTegn._hist()') == h0 + 4, 'avviste kommandoer endrer ingenting')

        # --- 2 og 3. navn, label og høyde over gulvet på alle møbler ---
        hylle = await R('addFurn', {'type': 'hylle', 'x': 1500, 'y': 4000, 'z': 1200, 'name': 'Hylle over benken', 'label': True})
        f = await F(hylle)
        chk(f['z'] == 1200 and f['label'] is True and f['name'] == 'Hylle over benken', 'bibliotekets møbel med z, navn og label', f)
        await R('updateFurn', {'id': hylle, 'name': '', 'label': '', 'z': 0})
        mf = await Mf(hylle)
        chk('name' not in mf and 'label' not in mf and 'z' not in mf, 'tomt navn, tom label og z 0 tas bort fra modellen', mf)
        await R('updateFurn', {'id': hylle, 'z': 1200, 'label': 1})
        await R('updateFurn', {'id': r1, 'label': False})
        chk((await F(r1))['label'] is False, 'navnet kan skrus av på et eget møbel')
        await R('updateFurn', {'id': r1, 'label': ''})

        # --- 4. inntil vegg i API-et ---
        skap = await R('addFurn', {'type': 'skap', 'wall': N, 'offset': 1000})
        f = await F(skap)
        # nordveggen går fra (8000,5000) til (0,5000): offset 1000 gir x = 7000, innsiden er sør (venstre side av a → b)
        chk(f['x'] == 7000 and f['y'] == 4875 - 300 and f['ang'] == 0, 'wall og offset: baksiden mot nordveggen, 1000 mm fra a', f)
        chk(f['wall'] == {'id': N, 'offset': 1000, 'side': 1}, 'furn(id) finner veggen, offset og side', f['wall'])
        benk = await R('addFurn', {'shape': 'rect', 'w': 1200, 'd': 400, 'inntil': True, 'x': 300, 'y': 2500, 'name': 'Benk'})
        f = await F(benk)
        chk(f['x'] == 125 + 200 and f['y'] == 2500 and f['ang'] == 90 and f['wall']['id'] == V, 'inntil: nærmeste vegg (vest), baksiden mot veggen', f)
        ute_b = await R('addFurn', {'type': 'benk', 'wall': S, 'offset': 4000, 'side': -1})
        f = await F(ute_b)
        chk(f['x'] == 4000 and f['y'] == -125 - 200 and f['ang'] == 0 and f['wall']['side'] == -1, 'side -1: på utsiden av sørveggen, baksiden mot veggen', f)
        midt = await R('addFurn', {'type': 'vedkasse', 'wall': Ø})
        f = await F(midt)
        chk(f['y'] == 2500 and f['x'] == 7875 - 250 and f['wall']['side'] == 1, 'uten offset: midt på veggen, på siden der rommet er', f)
        for a, frag in [({'type': 'skap', 'wall': 'vfinnesikke'}, 'Fant ikke veggen'), ({'type': 'skap', 'wall': N, 'offset': 9000}, 'offset må være mellom 0'),
                        ({'type': 'skap', 'wall': N, 'side': 2}, 'side må være 1'), ({'type': 'skap', 'inntil': True}, 'inntil trenger x og y')]:
            e = await err('addFurn', a)
            chk(e and frag in e, f'inntil vegg avviser {a}', e)
        await R('updateFurn', {'id': skap, 'wall': Ø, 'offset': 1000})
        f = await F(skap)
        chk(f['x'] == 7875 - 300 and f['y'] == 1000 and f['ang'] == 270 and f['wall']['id'] == Ø, 'updateFurn med wall flytter møbelet til østveggen', f)
        await R('updateFurn', {'id': skap, 'x': 3000, 'y': 4500, 'inntil': True})
        f = await F(skap)
        chk(f['x'] == 3000 and f['y'] == 4575 and f['ang'] == 0, 'updateFurn med inntil og nytt punkt: nordveggen', f)

        # --- updateFurn: form, mål og hjørner ---
        await R('updateFurn', {'id': poly, 'w': 1000})
        f = await F(poly)
        chk(f['w'] == 1000 and [q['x'] for q in f['pts']] == [5500, 6500, 6500, 6000], 'ny bredde skalerer hjørnene i en fri form', f['pts'])
        await R('updateFurn', {'id': poly, 'pts': [P(5000, 1000), P(7000, 1000), P(7000, 2000), P(6000, 3000)]})
        chk((await F(poly))['w'] == 2000, 'updateFurn med pts gir nye hjørner')
        await R('updateFurn', {'id': rund, 'shape': 'poly'})
        f = await F(rund)
        chk(f['shape'] == 'poly' and len(f['pts']) == 32 and f['hjorner'], 'rund til fri form: 32 hjørner', f['shape'])
        await R('updateFurn', {'id': rund, 'shape': 'oval', 'dia': 1000})
        f = await F(rund)
        chk(f['shape'] == 'oval' and f['w'] == 1000 and f['d'] == 1000 and not f['hjorner'], 'tilbake til rund med ny diameter, uten grep', f)
        await R('updateFurn', {'id': hylle, 'type': 'egen'})
        f = await F(hylle)
        chk(f['type'] == 'egen' and f['shape'] == 'rect' and f['w'] == 1000 and f['z'] == 1200, 'type egen: rektangel med de samme målene', f)
        await R('updateFurn', {'id': hylle, 'type': 'hylle'})
        mf = await Mf(hylle)
        chk(mf['type'] == 'hylle' and 'shape' not in mf, 'tilbake til biblioteket: formen tas bort', mf)
        e = await err('updateFurn', {'id': hylle, 'shape': 'oval'})
        chk(e and 'gjelder bare eget møbel' in e, 'shape avvises på bibliotekets møbel', e)

        # --- editShape: rektangel og fri form ---
        f = await F(r1)  # 1400 x 700 rundt (2000, 2000): hjørnene (1300,1650) (2700,1650) (2700,2350) (1300,2350)
        await R('editShape', {'id': r1, 'op': 'move', 'i': 2, 'to': P(2900, 2500)})
        f = await F(r1)
        chk(f['shape'] == 'rect' and f['w'] == 1600 and f['d'] == 850 and f['pts'][0] == P(1300, 1650), 'hjørnet på et rektangel endrer bredde og dybde, det motsatte står i ro', f)
        await R('editShape', {'id': r1, 'op': 'edge', 'i': 0, 'd': 150})
        f = await F(r1)
        chk(f['shape'] == 'rect' and f['d'] == 1000 and f['pts'][0]['y'] == 1500, 'kanten flyttes: fortsatt rektangel', f)
        await R('editShape', {'id': r1, 'op': 'add', 'i': 1})
        f = await F(r1)
        chk(f['shape'] == 'poly' and len(f['pts']) == 5, 'nytt hjørne: fri form', f)
        await R('editShape', {'id': r1, 'op': 'remove', 'i': 2})
        f = await F(r1)
        chk(f['shape'] == 'poly' and len(f['pts']) == 4, 'hjørnet tas bort', f)
        e = await err('editShape', {'id': hylle, 'op': 'move', 'i': 0, 'to': P(0, 0)})
        chk(e and 'Bare egne møbler' in e, 'editShape på bibliotekets møbel avvises', e)
        e = await err('editShape', {'id': poly, 'op': 'move', 'i': 3, 'to': P(6000, 0)})
        chk(e and ('krysse' in e or 'areal' in e) and (await F(poly))['pts'][3] == P(6000, 3000), 'editShape som krysser omrisset avvises', e)
        # dreid fri form: hjørnene ligger fortsatt der de ble lagt
        await R('updateFurn', {'id': poly, 'ang': 30})
        f = await F(poly); q0 = f['pts'][1]
        await R('editShape', {'id': poly, 'op': 'move', 'i': 1, 'to': {'x': q0['x'] + 100, 'y': q0['y']}})
        f2 = await F(poly)
        chk(near(f2['pts'][1]['x'], q0['x'] + 100, 0.2) and near(f2['pts'][1]['y'], q0['y'], 0.2) and f2['ang'] == 30, 'dreid fri form: hjørnet flyttes dit det skal', (q0, f2['pts'][1]))
        await R('updateFurn', {'id': poly, 'ang': 0, 'pts': [P(5000, 1000), P(7000, 1000), P(7000, 2000), P(6000, 3000)]})

        # --- 3D: høyde over gulvet og egne møbler ---
        await R('updateFurn', {'id': r1, 'z': 300})
        g = await ev('DNTTegn._geo()')
        def zs(i):
            out = []
            for m_ in g['mesh']:
                if m_.startswith('M:' + i + ':'):
                    for t in m_.split(':', 2)[2].split(' '):
                        out.append(float(t.split(',')[1]))
            return out
        z1 = zs(r1)
        chk(z1 and near(min(z1), 300, 0.2) and near(max(z1), 1060, 0.2), '3D: eget møbel fra z 300 til z + h', (min(z1) if z1 else None, max(z1) if z1 else None))
        zh = zs(hylle)
        chk(zh and near(min(zh), 1200, 0.2), '3D: bibliotekets møbel løftet til z', min(zh) if zh else None)
        zr = zs(rund)
        chk(zr and near(max(zr), 750, 0.2), '3D: rundt møbel', max(zr) if zr else None)

        # --- arket: navn i planen og på fasadene, ingen møbler i snittet ---
        sv = (await ev('DNTTegn.sheets()'))[0]['svg']
        chk('Arbeidsbord' in sv and 'Hjørnesofa' in sv and 'Benk' in sv, 'navnene på egne møbler står på arket')
        chk('Klesskap' not in sv and 'Vedkasse' not in sv, 'bibliotekets møbler uten label har ikke navn på arket')
        chk('Hylle/reol' in sv, 'bibliotekets møbel med label har navnet på arket')
        dxf = await ev('DNTTegn.toDXF()')
        chk('Arbeidsbord' in dxf, 'navnet kommer med i DXF')
        sec0 = await ev('DNTTegn._section()'); fac0 = await ev('DNTTegn._facade({x:0,y:-1})')
        await R('setSheet', {'furnSec': 1})
        chk((await ev('DNTTegn.model()'))['sheet'].get('furnSec') == 1, 'setSheet furnSec slår inventar på fasadene på')
        sec1 = await ev('DNTTegn._section()'); fac1 = await ev('DNTTegn._facade({x:0,y:-1})')
        # snittet viser aldri møbler (JLo 9. desember 2026): likt med og uten furnSec, og ingen møbellag
        chk(sec1 == sec0, 'snittet er likt med inventar slått på (ingen møbler i snittet)', (len(sec0), len(sec1)))
        chk(len(fac1) > len(fac0), 'fasaden mot sør viser benken utenfor sørveggen', (len(fac0), len(fac1)))
        await R('updateFurn', {'id': hylle, 'z': 0})  # (hylla på 1200 rakk over veggene, 2400)
        await R('updateFurn', {'id': ute_b, 'z': 500})
        fz = [l for l in await ev('DNTTegn._facade({x:0,y:-1})') if l[2] == 'TYNN']
        lo = min(min(l[0][1], l[1][1]) for l in fz); hi = max(max(l[0][1], l[1][1]) for l in fz)
        chk(near(lo, 500, 1) and near(hi, 950, 1), 'fasaden: benken står på z 500 (til 950)', (lo, hi))
        await R('updateFurn', {'id': ute_b, 'z': 0})
        await R('setSheet', {'furnSec': 0})
        chk('furnSec' not in (await ev('DNTTegn.model()'))['sheet'], 'av igjen: tas bort fra modellen')
        chk(len(await ev('DNTTegn._section()')) == len(sec0), 'snittet uten møbler som før')

        # --- IFC ---
        ifc = await ev('DNTTegn.toIFC()'); open(os.path.join(OUT, 'mobler.ifc'), 'w', encoding='utf-8').write(ifc)
        chk("'Hj\\X2\\00F8\\X0\\rnesofa'" in ifc or "'Hjørnesofa'" in ifc, 'IFC: eget møbel med navnet', re.findall(r"IFCFURNITURE\([^,]*,\$,'([^']*)'", ifc)[:6])
        chk(ifc.count('IFCFURNITURE(') == len((await ev('DNTTegn.model()'))['furn']), 'IFC: ett IfcFurniture per møbel')
        try:
            import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom
            fi = ifcopenshell.open(os.path.join(OUT, 'mobler.ifc')); lg = ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(fi, lg)
            chk(len(lg.statements) == 0, 'IFC validerer uten feil', lg.statements[:3])
            st = ifcopenshell.geom.settings(); bad = []
            for el in fi.by_type('IfcFurniture'):
                try: ifcopenshell.geom.create_shape(st, el)
                except Exception: bad.append(el.Name)
            chk(not bad, 'IFC: alle møblene har geometri', bad)
        except ImportError:
            print('SKIP ifcopenshell')

        # --- UI: verktøyet, galleriet, fri form med musa ---
        await ev('DNTTegn.fit()'); await pg.wait_for_timeout(200)
        Sc = lambda x, y: ev('p=>DNTTegn._toS(p)', P(x, y))
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        await pg.keyboard.press('i'); await pg.wait_for_timeout(150)
        chk(await pg.locator('#props [data-g="egen:poly"]').count() == 1 and await pg.locator('#props [data-g="egen:oval"]').count() == 1, 'galleriet har Eget møbel med formene')
        await pg.locator('#props [data-g="egen:poly"]').click(); await pg.wait_for_timeout(100)
        n0 = len((await ev('DNTTegn.model()'))['furn'])
        for x, y in [(2000, 3200), (3000, 3200), (3000, 4000), (2000, 4400)]:
            s = await Sc(x, y); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(60)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        m = await ev('DNTTegn.model()'); nf = m['furn'][-1]
        chk(len(m['furn']) == n0 + 1 and nf['shape'] == 'poly' and len(nf['loc']) == 4, 'fri form tegnet med fire klikk og Enter', nf)
        chk(await ev('DNTTegn.selection()') == [nf['id']], 'det nye møbelet er valgt')
        # rektangel med klikk (uten inntil vegg)
        await pg.locator('#props [data-g="egen:rect"]').click(); await pg.wait_for_timeout(80)
        if await pg.locator('#fWall').is_checked(): await pg.locator('#fWall').click()
        await pg.locator('#props [data-f="name"]').fill('Kiste'); await pg.locator('#props [data-f="name"]').press('Enter')
        s = await Sc(5000, 4000); await pg.mouse.move(s['x'], s['y'], steps=2); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(100)
        nf = (await ev('DNTTegn.model()'))['furn'][-1]
        chk(nf['shape'] == 'rect' and nf['name'] == 'Kiste' and near(nf['x'], 5000, 15) and nf['w'] == 1000, 'rektangel med navn fra verktøyet', nf)
        kiste = nf['id']
        # Tab på et valgt eget møbel bytter form
        await pg.keyboard.press('Space'); await ev('id=>DNTTegn.select([id])', kiste); await pg.wait_for_timeout(80)
        await pg.keyboard.press('Tab'); await pg.wait_for_timeout(80)
        chk((await Mf(kiste))['shape'] == 'oval', 'Tab på et valgt eget møbel bytter form', (await Mf(kiste))['shape'])
        await ev('DNTTegn.undo()')
        # dobbeltklikk: tekstvinduet
        s = await Sc(5000, 4000); await pg.mouse.dblclick(s['x'], s['y']); await pg.wait_for_timeout(200)
        chk(await pg.locator('#txEd').count() == 1, 'dobbeltklikk på møbelet åpner tekstvinduet')
        txt = await pg.locator('#txEd').inner_text()
        chk(all(w in txt for w in ['Navn', 'Bredde', 'Dybde', 'Høyde over gulvet', 'Dreining', 'Farge']), 'tekstvinduet har navn, mål, z, dreining og farge', txt)
        await pg.keyboard.press('Control+a'); await pg.keyboard.type('Vedkiste')
        for _ in range(4): await pg.keyboard.press('Tab')
        await pg.keyboard.press('Control+a'); await pg.keyboard.type('450')
        hb = await ev('DNTTegn._hist()')
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        mf = await Mf(kiste)
        chk(mf['name'] == 'Vedkiste' and mf['z'] == 450 and mf['w'] == 1000, 'tekstvinduet lagrer navn og høyde over gulvet', mf)
        chk(await ev('DNTTegn._hist()') == hb + 1, 'tekstvinduet gir ett angresteg')
        # grep: dra hjørnet på det valgte rektangelet
        await pg.keyboard.press('Escape'); await ev('id=>DNTTegn.select([id])', kiste); await pg.wait_for_timeout(80)
        f = await F(kiste); c0 = f['pts'][2]
        s = await Sc(c0['x'], c0['y']); t = await Sc(c0['x'] + 300, c0['y'] + 200)
        await pg.mouse.move(s['x'], s['y']); await pg.mouse.down(); await pg.mouse.move(s['x'] + 10, s['y'] - 10, steps=3); await pg.mouse.move(t['x'], t['y'], steps=4); await pg.mouse.up()
        await pg.wait_for_timeout(100)
        f2 = await F(kiste)
        chk(f2['shape'] == 'rect' and near(f2['w'], 1300, 20) and near(f2['d'], 800, 20) and f2['pts'][0] == f['pts'][0], 'dra hjørnet på et rektangel: bredde og dybde, det motsatte hjørnet står i ro', f2)
        await ev('DNTTegn.undo()')
        chk((await F(kiste))['w'] == 1000, 'angre tar draget tilbake')
        # fri form: klikk et hjørne og Delete tar det bort
        nid = await R('addFurn', {'pts': [P(500, 500), P(1500, 500), P(1500, 1200), P(1000, 1500), P(500, 1200)], 'name': 'Femkant'})
        await ev('id=>DNTTegn.select([id])', nid); await pg.wait_for_timeout(100)
        s = await Sc(1000, 1500); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(80)
        await pg.keyboard.press('Delete'); await pg.wait_for_timeout(80)
        f = await F(nid)
        chk(f is not None and len(f['pts']) == 4, 'Delete på et valgt hjørne tar bort hjørnet, ikke møbelet', f and f['pts'])
        # navn i planen på alle (ett angresteg)
        await pg.keyboard.press('i'); await pg.wait_for_timeout(100)
        hb = await ev('DNTTegn._hist()')
        await pg.locator('#props [data-a=lblall]').click(); await pg.wait_for_timeout(80)
        labs = lambda: ev("DNTTegn.model().furn.map(f=>DNTTegn.furn(f.id).label)")
        chk(all(await labs()) and await ev('DNTTegn._hist()') == hb + 1, 'Vis navn på alle møbler: ett angresteg')
        await pg.locator('#props [data-a=lblnone]').click(); await pg.wait_for_timeout(80)
        chk(not any(await labs()), 'Skjul navn på alle')
        # panelet for et valgt møbel
        await pg.keyboard.press('Space'); await ev('id=>DNTTegn.select([id])', kiste); await pg.wait_for_timeout(100)
        await pg.locator('#props [data-f="label"]').check(); await pg.wait_for_timeout(60)
        chk((await F(kiste))['label'] is True, 'panelet: avkrysningsboksen viser navnet')
        await pg.locator('#props [data-f="z"]').fill('600'); await pg.locator('#props [data-f="z"]').press('Enter'); await pg.wait_for_timeout(60)
        chk((await Mf(kiste))['z'] == 600, 'panelet: høyde over gulvet')
        await pg.screenshot(path=os.path.join(OUT, 'mobler.png'))

        # flytt og drei: navnet følger med (midt i møbelet)
        await R('moveSelection', {'ids': [kiste], 'dx': 200, 'dy': 0}); await R('rotateSelection', {'ids': [kiste], 'angle': 90, 'pivot': P(5200, 4000)})
        f = await F(kiste)
        chk(f['ang'] == 90 and near(f['x'], 5200, 1), 'flytt og drei virker på et eget møbel', f)

        # ===== kontrollfunnene 9. desember 2026 (nytt hus, samme mål) =====
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        await ev("DNTTegn.load({name:'Møbler 2',walls:[],types:null})")
        ws = []
        for a, bb in [((0, 0), (8000, 0)), ((8000, 0), (8000, 5000)), ((8000, 5000), (0, 5000)), ((0, 5000), (0, 0))]:
            ws.append(await R('addWall', {'a': P(*a), 'b': P(*bb), 'type': 'yv', 'height': 2400}))
        S, Ø, N, V = ws
        # 1. offset og side uten wall eller inntil gir feil (ble oversett uten melding)
        o = await R('addFurn', {'shape': 'rect', 'x': 4000, 'y': 2000})
        hb = await ev('DNTTegn._hist()')
        e = await err('updateFurn', {'id': o, 'offset': 100})
        chk(e and 'bare sammen med wall' in e and await ev('DNTTegn._hist()') == hb, 'updateFurn med offset uten wall eller inntil gir feil', e)
        e = await err('addFurn', {'type': 'egen', 'x': 4000, 'y': 2000, 'offset': 1000, 'side': -1})
        chk(e and 'bare sammen med wall' in e, 'addFurn med offset og side uten wall gir feil', e)
        e = await err('updateFurn', {'id': o, 'side': 1})
        chk(e and 'bare sammen med wall' in e, 'updateFurn med side uten wall gir feil', e)
        # 2. ny dybde på et møbel inntil en vegg: baksiden står inntil veggen
        i2 = await R('addFurn', {'shape': 'rect', 'w': 1000, 'd': 500, 'wall': S, 'offset': 2000})
        chk((await F(i2))['y'] == 375, 'inntil sørveggen: y 375', await F(i2))
        await R('updateFurn', {'id': i2, 'd': 800})
        f = await F(i2)
        chk(f['y'] == 525 and f['x'] == 2000 and f['wall'] and f['wall']['id'] == S, 'ny dybde: baksiden står fortsatt mot sørveggen', f)
        bv = await R('addFurn', {'type': 'benk', 'wall': Ø, 'offset': 2500})
        await R('updateFurn', {'id': bv, 'd': 600})
        f = await F(bv)
        chk(near(f['x'], 7875 - 300, 0.2) and f['wall'] and f['wall']['id'] == Ø, 'ny dybde ved østveggen (dreid 90°): baksiden står inntil', f)
        await R('updateFurn', {'id': o, 'd': 900})
        f = await F(o)
        chk(f['x'] == 4000 and f['y'] == 2000, 'ny dybde på et møbel midt i rommet: midtpunktet står', f)
        await R('updateFurn', {'id': i2, 'd': 600, 'y': 1000})
        chk((await F(i2))['y'] == 1000, 'ny dybde med nytt punkt: punktet gjelder')
        # 4. kanten på et dreid rektangel: fortsatt rektangel (API og Ctrl og dra med musa)
        for ang in (30, 45):
            d4 = await R('addFurn', {'shape': 'rect', 'x': 3000, 'y': 2500, 'w': 1000, 'd': 600, 'ang': ang})
            await R('editShape', {'id': d4, 'op': 'edge', 'i': 1, 'd': 400})
            f = await F(d4)
            chk(f['shape'] == 'rect' and near(f['w'], 1400, 0.11) and near(f['d'], 600, 0.11) and f['ang'] == ang, f'kanten på et rektangel dreid {ang}°: fortsatt rektangel', f)
            await R('delete', {'ids': [d4]})
        d4 = await R('addFurn', {'shape': 'rect', 'x': 3000, 'y': 2500, 'w': 1000, 'd': 600, 'ang': 30})
        await ev('DNTTegn.fit()'); await pg.keyboard.press('Space'); await ev('id=>DNTTegn.select([id])', d4); await pg.wait_for_timeout(120)
        f = await F(d4); a_, b_ = f['pts'][1], f['pts'][2]
        mx, my = (a_['x'] + b_['x']) / 2, (a_['y'] + b_['y']) / 2
        import math
        nx, ny = math.cos(math.radians(30)), math.sin(math.radians(30))
        s = await Sc(mx, my); t = await Sc(mx + nx * 400, my + ny * 400)
        await pg.keyboard.down('Control'); await pg.mouse.move(s['x'], s['y']); await pg.mouse.down()
        await pg.mouse.move(s['x'] + 6, s['y'] - 3, steps=3); await pg.mouse.move(t['x'], t['y'], steps=5); await pg.mouse.up(); await pg.keyboard.up('Control')
        await pg.wait_for_timeout(100)
        f = await F(d4)
        chk(f['shape'] == 'rect' and f['w'] > 1200 and f['ang'] == 30, 'Ctrl og dra kanten på et dreid rektangel: fortsatt rektangel', f)
        await R('delete', {'ids': [d4]})
        # 3. dobbeltklikk på et møbel med Inventar (I) lager ikke et nytt møbel
        bord = await R('addFurn', {'shape': 'rect', 'x': 3000, 'y': 2500, 'name': 'Bord'})
        await pg.keyboard.press('Escape'); await pg.keyboard.press('i'); await pg.wait_for_timeout(100)
        await pg.locator('#props [data-g="egen:rect"]').click(); await pg.wait_for_timeout(80)
        for wall_on in (False, True):
            if await pg.locator('#fWall').is_checked() != wall_on: await pg.locator('#fWall').click(); await pg.wait_for_timeout(60)
            n0 = len((await ev('DNTTegn.model()'))['furn']); hb = await ev('DNTTegn._hist()')
            s = await Sc(3000, 2500); await pg.mouse.move(s['x'], s['y'], steps=2); await pg.mouse.dblclick(s['x'], s['y']); await pg.wait_for_timeout(200)
            tx = await pg.locator('#txEd b').inner_text() if await pg.locator('#txEd').count() else ''
            chk(len((await ev('DNTTegn.model()'))['furn']) == n0 and await ev('DNTTegn._hist()') == hb and tx == 'Bord',
                f'dobbeltklikk på et møbel med I (inntil vegg {"på" if wall_on else "av"}): tekstvinduet for møbelet, ikke et nytt', (tx, n0))
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(60)
        chk(await ev('DNTTegn.selection()') == [bord], 'klikk på et møbel med I velger det')
        n0 = len((await ev('DNTTegn.model()'))['furn'])
        s = await Sc(6000, 2500); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(100)
        chk(len((await ev('DNTTegn.model()'))['furn']) == n0 + 1, 'klikk ved siden av et møbel med I lager et nytt')
        # 6. fargefeltet slipper fokus etter valget, så Q virker
        await pg.keyboard.press('Space'); await ev('id=>DNTTegn.select([id])', bord); await pg.wait_for_timeout(120)
        cf = pg.locator('#props input[type=color][data-f="color"]')
        await cf.focus(); await cf.evaluate("i=>{i.value='#224466';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}")
        await pg.wait_for_timeout(100)
        chk((await Mf(bord))['color'] == '#224466', 'panelet: fargen lagres')
        chk(await ev("document.activeElement.type") != 'color', 'fargefeltet slipper fokus etter valget', await ev("document.activeElement.type"))
        await pg.keyboard.press('q'); await pg.wait_for_timeout(80)
        chk((await Mf(bord))['ang'] == 90, 'Q dreier møbelet etter fargevalget', (await Mf(bord))['ang'])
        await ev('DNTTegn.undo()')
        # 5, 7 og 8. fri form: klikk på hjørnet av et møbel starter frihånd, dobbeltklikk åpner tekstvinduet, S endrer ingenting
        await pg.keyboard.press('i'); await pg.wait_for_timeout(80)
        await pg.locator('#props [data-g="egen:rect"]').click(); await pg.wait_for_timeout(80)
        w0 = await pg.locator('#fWall').is_checked()
        await pg.locator('#props [data-g="egen:poly"]').click(); await pg.wait_for_timeout(80)
        await pg.keyboard.press('s'); await pg.wait_for_timeout(80)
        await pg.locator('#props [data-g="egen:rect"]').click(); await pg.wait_for_timeout(80)
        chk(await pg.locator('#fWall').is_checked() == w0, 'S i fri form endrer ikke inntil vegg', w0)
        await pg.locator('#props [data-g="egen:poly"]').click(); await pg.wait_for_timeout(80)
        for x, y in [(5000, 1000), (6000, 1000), (6000, 2000), (5000, 2000)]:
            s = await Sc(x, y); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(80)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        n0 = len((await ev('DNTTegn.model()'))['furn'])
        await pg.wait_for_timeout(500)
        s = await Sc(6000, 2000); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(80)
        chk(await ev('DNTTegn.busy()') == 'tegner på frihånd', 'fri form: klikk på hjørnet av forrige møbel starter neste', await ev('DNTTegn.busy()'))
        for x, y in [(7000, 2000), (7000, 3000)]:
            await pg.wait_for_timeout(500); s = await Sc(x, y); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(80)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        m = await ev('DNTTegn.model()')
        chk(len(m['furn']) == n0 + 1 and len(m['furn'][-1]['loc']) == 3, 'fri form fra hjørnet av et annet møbel', m['furn'][-1])
        n0 = len(m['furn']); hb = await ev('DNTTegn._hist()')
        await pg.wait_for_timeout(500)
        s = await Sc(3000, 2500); await pg.mouse.dblclick(s['x'], s['y']); await pg.wait_for_timeout(200)
        tx = await pg.locator('#txEd b').inner_text() if await pg.locator('#txEd').count() else ''
        chk(tx == 'Bord' and len((await ev('DNTTegn.model()'))['furn']) == n0 and await ev('DNTTegn._hist()') == hb and await ev('DNTTegn.busy()') == 'skriver i et tekstvindu',
            'fri form: dobbeltklikk på et møbel åpner tekstvinduet', (tx, len((await ev('DNTTegn.model()'))['furn']), n0, await ev('DNTTegn._hist()'), hb, await ev('DNTTegn.busy()')))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(60)
        chk(not await ev('DNTTegn.busy()'), 'fri form: ingen frihånd igjen etter dobbeltklikket', await ev('DNTTegn.busy()'))

        chk(not errs, 'ingen sidefeil', errs[:3])
        await b.close()
    print(f'\n{ok} OK, {fail} FAIL')

asyncio.run(main())
