"""Åpning uten dør (9. desember 2026): door.style 'aapning', en gjennomgang i veggen med dørens mål, uten karm, blad og slag.
Dørverktøyet (Tab), panelet, addOpening/updateOpening, S og Q, plan, 3D, fasader, ark, DXF og IFC, og at rommene på hver side er egne rom.
Kjør fra repo-roten: python tests/test_apning_uten_dor.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from playwright.async_api import async_playwright

ok = 0; fail = 0
def chk(c, t, v=''):
    global ok, fail
    if c: ok += 1; print('OK  ', t, v)
    else: fail += 1; print('FAIL', t, v)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1500, 'height': 950})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1600)
        ev = pg.evaluate
        await ev("localStorage.removeItem('dnttegn.snap')")
        await ev("DNTTegn.load({name:'Test',walls:[],types:null})")
        await ev("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R = lambda c, a: ev('([c,a])=>DNTTegn.run(c,a)', [c, a]); Mo = lambda: ev('DNTTegn.model()')
        ws = []
        for a, bb in [((0, 0), (6000, 0)), ((6000, 0), (6000, 4000)), ((6000, 4000), (0, 4000)), ((0, 4000), (0, 0))]:
            ws.append(await R('addWall', {'a': {'x': a[0], 'y': a[1]}, 'b': {'x': bb[0], 'y': bb[1]}, 'type': 'yv', 'height': 2400}))
        iv = await R('addWall', {'a': {'x': 3000, 'y': 125}, 'b': {'x': 3000, 'y': 3875}, 'type': 'iv', 'height': 2400})
        await R('addRoof', {'kind': 'gable', 'pitch': 30})
        await ev('DNTTegn.fit()'); await pg.wait_for_timeout(150)
        S = lambda x, y: ev('p=>DNTTegn._toS(p)', {'x': x, 'y': y})
        key = pg.keyboard.press
        toast = lambda: ev("(document.querySelector('#toast')||{}).textContent||''")
        hud = lambda: ev("(document.querySelector('#hud')||{}).textContent||''")
        O = lambda i: ev('i=>DNTTegn.model().openings.find(o=>o.id===i)', i)
        async def clk(x, y):
            s = await S(x, y); await pg.mouse.move(s['x'], s['y'], steps=2); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(60)
        rooms0 = len((await Mo())['rooms'])
        chk(rooms0 == 2, 'to rom på hver side av innerveggen', rooms0)

        # --- API ---
        g = await R('addOpening', {'wall': iv, 'kind': 'door', 'offset': 1875, 'door': {'style': 'aapning'}})
        o = await O(g)
        chk(o['kind'] == 'door' and o['door']['style'] == 'aapning' and o['width'] == 900 and o['height'] == 2100 and o['sill'] == 0,
            'addOpening med door.style aapning: dørens mål (900 x 2100, terskel 0)', o)
        last = await ev('DNTTegn.last()')
        chk(not last['advarsler'], 'ingen advarsler', last)
        m = await Mo()
        r1 = await ev('DNTTegn.roomAt(1500,2000)'); r2 = await ev('DNTTegn.roomAt(4500,2000)')
        chk(len(m['rooms']) == 2 and r1 and r2 and r1 != r2, 'rommene på hver side er fortsatt egne rom', (len(m['rooms']), r1, r2))
        try:
            await R('addOpening', {'wall': iv, 'kind': 'door', 'door': {'style': 'aapen'}}); chk(False, 'ukjent door.style avvises')
        except Exception as e:
            chk('aapning' in str(e), 'ukjent door.style gir feil med aapning blant de gyldige', str(e)[:160])
        d = await R('addOpening', {'wall': ws[0], 'kind': 'door', 'offset': 1500, 'door': {'style': 'tett'}})
        await R('updateOpening', {'id': d, 'door': {'style': 'aapning'}})
        chk((await O(d))['door']['style'] == 'aapning', 'updateOpening til aapning')
        await R('updateOpening', {'id': d, 'door': {'style': 'glass'}})
        dd = await O(d)
        chk(dd['door']['style'] == 'glass' and dd['hand'] == 'L' and dd['swing'] == 1, 'og tilbake til dør med hengsel og slag som før', dd)
        # med klokka: ingen advarsel om hengsel og slag for en åpning uten dør
        cw = []
        for a, bb in [((10000, 0), (10000, 3000)), ((10000, 3000), (13000, 3000)), ((13000, 3000), (13000, 0)), ((13000, 0), (10000, 0))]:
            cw.append(await R('addWall', {'a': {'x': a[0], 'y': a[1]}, 'b': {'x': bb[0], 'y': bb[1]}, 'type': 'yv', 'height': 2400}))
        await R('addOpening', {'wall': cw[0], 'kind': 'door', 'door': {'style': 'aapning'}})
        last = await ev('DNTTegn.last()')
        chk(not any('Døra' in a for a in last['advarsler']), 'yttervegg med klokka: ingen advarsel om hengsel og slag for åpningen', last)
        await R('addOpening', {'wall': cw[0], 'kind': 'door', 'offset': 600, 'width': 800})
        last = await ev('DNTTegn.last()')
        chk(any('Døra' in a for a in last['advarsler']), 'men fortsatt for en vanlig dør', last)
        await R('delete', {'ids': cw})
        await ev('DNTTegn.fit()'); await pg.wait_for_timeout(150)

        # --- plan: velg ved klikk i åpningen, ikke på slagbuen; S og Q snur ikke ---
        await key('v'); await key('Escape')
        await clk(3000, 1875)
        chk(await ev('DNTTegn.selection()') == [g], 'klikk i åpningen velger den')
        await clk(3000 + 60 + 600, 1875 - 450 + 300)
        chk(await ev('DNTTegn.selection()') != [g], 'der slagbuen ville vært, velges den ikke')
        await ev('i=>DNTTegn.select([i])', g); await pg.wait_for_timeout(100)
        h2 = await ev("document.querySelector('#props h2')?.textContent||''")
        chk(h2.startswith('Åpning uten dør'), 'panelet: overskrift Åpning uten dør', h2)
        chk(await ev("!document.querySelector('#props [data-a=hand]')&&!document.querySelector('#props [data-a=swing]')"), 'panelet: ingen knapper for hengsel og slag')
        chk(await ev("document.querySelector('#props select[data-f=\"door.style\"]').value") == 'aapning', 'panelet: dørtypen står på Åpning uten dør')
        before = await O(g); nh = await ev('DNTTegn._hist()')
        await key('s'); await pg.wait_for_timeout(80)
        chk(await O(g) == before and await ev('DNTTegn._hist()') == nh and 'hengsel' in await toast(), 'S på en valgt åpning: ingen endring, melding', await toast())
        await key('q'); await clk(3000, 1875)
        chk(await O(g) == before and await ev('DNTTegn._hist()') == nh, 'Q og klikk på åpningen: ingen endring', await toast())
        await key('Escape'); await key('v'); await ev('i=>DNTTegn.select([i])', g); await pg.wait_for_timeout(80)
        await key('Tab'); await pg.wait_for_timeout(80)
        chk((await O(g))['door']['style'] == 'tett', 'Tab på en valgt åpning: neste dørtype (tett dør)', (await O(g))['door'])
        await key('Shift+Tab'); await pg.wait_for_timeout(80)
        chk((await O(g))['door']['style'] == 'aapning', 'Shift+Tab: tilbake til åpning uten dør')
        # panelet på en vanlig dør: velg Åpning uten dør i lista
        await ev('i=>DNTTegn.select([i])', d); await pg.wait_for_timeout(80)
        await pg.select_option('#props select[data-f="door.style"]', 'aapning'); await pg.wait_for_timeout(120)
        chk((await O(d))['door']['style'] == 'aapning', 'panelet: dørtypen kan settes til Åpning uten dør')
        chk(await ev("!document.querySelector('#props [data-a=hand]')"), 'panelet tegnes på nytt uten hengselknappene')
        await ev('DNTTegn.undo()')
        chk((await O(d))['door']['style'] == 'glass', 'angre setter dørtypen tilbake')

        # --- dørverktøyet: Tab til Åpning uten dør, S gir melding, klikk på veggen ---
        await key('Escape'); await key('d'); await pg.wait_for_timeout(60)
        for _ in range(8):
            if await ev("document.querySelector('#props select[data-f=\"door.style\"]')?.value") == 'aapning': break
            await key('Tab'); await pg.wait_for_timeout(60)
        chk(await ev("document.querySelector('#props select[data-f=\"door.style\"]')?.value") == 'aapning' and 'Åpning uten dør' in await toast(),
            'dørverktøyet: Tab går til Åpning uten dør', await toast())
        await key('s'); await pg.wait_for_timeout(60)
        chk('ingen hengsel' in await toast(), 'S i dørverktøyet med åpning: melding', await toast())
        s = await S(4500, 0); await pg.mouse.move(s['x'], s['y'], steps=3); await pg.wait_for_timeout(80)
        chk('åpning uten dør' in await hud(), 'statuslinja sier åpning uten dør', await hud())
        n0 = len((await Mo())['openings'])
        await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(100)
        m = await Mo(); nw = m['openings'][-1]
        chk(len(m['openings']) == n0 + 1 and nw['kind'] == 'door' and nw['door']['style'] == 'aapning' and nw['wall'] == ws[0], 'klikk på veggen setter inn åpning uten dør', nw)
        await key('Escape'); await key('v')

        # --- 3D og fasader: ingen karm og blad, bare hullet ---
        geo = await ev('DNTTegn._geo()')
        mg = [x for x in geo['mesh'] if x.split(':')[1] == g]
        md = [x for x in geo['mesh'] if x.split(':')[1] == d]
        chk(len(mg) == 1 and mg[0].startswith('M:') and len(md) > 1, '3D: bare den usynlige flaten i hullet for åpningen (dør har karm og blad)', (len(mg), len(md)))
        fo = [x for k in geo['faces'] for x in geo['faces'][k] if x.startswith(g + ':')]
        chk(not fo, 'fasader og snitt: ingen karmflate for åpningen', fo[:2])
        wall_hole = [x for x in geo['faces']['E'] if x.startswith(iv + ':') and ',1550.0,2100.0 ' in x and ',2450.0,2100.0 ' in x]
        chk(wall_hole, 'innerveggen har hullet (hakk i omrisset opp til 2100)', [x[:300] for x in geo['faces']['E'] if x.startswith(iv + ':')][:2])

        # --- åpning i full høyde: ingen veggstripe over og ingen overkant i planen (kontrollfunn 9. desember 2026) ---
        pd0 = await ev('DNTTegn.planDXF()')
        cntS = lambda t: sum(1 for a, b2 in zip(t.split('\n'), t.split('\n')[1:]) if a.strip() == '8' and b2.strip() == 'SKJULT')
        g3 = await R('addOpening', {'wall': iv, 'kind': 'door', 'offset': 700, 'width': 800, 'height': 2400, 'door': {'style': 'aapning'}})
        wp = await ev('i=>DNTTegn._wallProf(i)', iv)
        chk(g3 in wp['thru'] and g not in wp['thru'] and len(wp['parts']) == 2, 'full høyde: veggen deles i to biter, åpningen går helt opp', (wp['thru'], len(wp['parts'])))
        zs = [p[1] for r in wp['parts'] for p in r]
        chk(not any(2390 < z < 2399.9 for z in zs), 'ingen veggstripe på 2 mm over åpningen', sorted(set(zs)))
        geo = await ev('DNTTegn._geo()')
        fe = [x for x in geo['faces']['E'] if x.startswith(iv + ':')]
        chk(fe and not any(',2398.0' in x for x in fe), 'fasader og snitt: ingen flate ved 2398', [x[:200] for x in fe if ',2398.0' in x][:2])
        m3 = [x for x in geo['mesh'] if x.split(':')[1] == iv]
        chk(m3 and not any(',2398.0,' in x for x in m3), '3D: veggen har ingen stripe ved 2398')
        pd1 = await ev('DNTTegn.planDXF()')
        chk(cntS(pd1) == cntS(pd0), 'plan-DXF: ingen stiplet overkant for en åpning som går helt opp', (cntS(pd0), cntS(pd1)))
        dd2 = await R('addOpening', {'wall': iv, 'kind': 'door', 'offset': 3200, 'width': 800, 'height': 2400})
        wp = await ev('i=>DNTTegn._wallProf(i)', iv)
        chk(len(wp['parts']) == 2 and any(abs(p[1] - 2398) < 0.01 for r in wp['parts'] for p in r), 'en dør i full høyde deler ikke veggen (karmen dekker stripen)', len(wp['parts']))
        await R('delete', {'ids': [dd2]})
        ifc3 = await ev('DNTTegn.toIFC()')
        chk('IFCOPENINGELEMENT(' in ifc3 and not errs, 'IFC lages med åpningen i full høyde', errs[:2])
        await R('delete', {'ids': [g3]})
        chk(len((await ev('i=>DNTTegn._wallProf(i)', iv))['parts']) == 1, 'slettet: veggen er én bit igjen')

        # --- 3D og fasader: valgt åpning er rød, og den kan velges med klikk i hullet ---
        await ev("DNTTegn.select([])"); await ev("DNTTegn.view('S')"); await pg.wait_for_timeout(200)
        geo = await ev('DNTTegn._geo()')
        chk(not [x for x in geo['mesh'] if x.startswith('L:' + nw['id'] + ':')], 'ikke valgt: ingen rødt omriss')
        await ev('i=>DNTTegn.select([i])', nw['id']); await pg.wait_for_timeout(100)
        geo = await ev('DNTTegn._geo()')
        chk([x for x in geo['mesh'] if x.startswith('L:' + nw['id'] + ':')], 'valgt: rødt omriss rundt hullet i 3D og fasadene')
        await ev("DNTTegn.select([])"); await pg.wait_for_timeout(100)
        roofs = [r['id'] for r in (await Mo())['roofs']]
        for v in ['S', '3d']:
            if v == '3d': await R('delete', {'ids': roofs})   # taket ligger foran hullet sett ovenfra
            await ev('v=>DNTTegn.view(v)', v); await pg.wait_for_timeout(250)
            sp = await ev('([x,y,z])=>DNTTegn._scr3(x,y,z)', [nw['offset'], 0, 1050])
            await pg.mouse.move(sp['x'], sp['y']); await pg.mouse.down(); await pg.mouse.up(); await pg.wait_for_timeout(150)
            chk(await ev('DNTTegn.selection()') == [nw['id']], f'klikk i hullet velger åpningen ({v})', (await ev('DNTTegn.selection()'), sp))
            await ev("DNTTegn.select([])")
        await ev('DNTTegn.undo()')
        chk(len((await Mo())['roofs']) == len(roofs), 'taket er tilbake')
        await ev("DNTTegn.view('S')")

        # --- ark og DXF ---
        p1 = await ev('DNTTegn.planDXF()')
        await R('updateOpening', {'id': g, 'door': {'style': 'tett'}})
        p0 = await ev('DNTTegn.planDXF()')
        await ev('DNTTegn.undo()')
        cnt = lambda t: sum(1 for a, b2 in zip(t.split('\n'), t.split('\n')[1:]) if a.strip() == '8' and b2.strip() == 'SKJULT')
        n1 = cnt(p1); n0 = cnt(p0)
        chk(n1 >= n0 + 2, 'plan-DXF: overkanten som to stiplede linjer på laget SKJULT', (n0, n1))
        sh = await ev('DNTTegn.sheets()')
        chk(sh and all(x['svg'] for x in sh), 'tegningsarket lages', len(sh))
        dxf = await ev('DNTTegn.toDXF()'); pdf = await ev('DNTTegn.toPDF().length')
        chk(len(dxf) > 1000 and pdf > 1000, 'ark-DXF og PDF lages')

        # --- IFC ---
        ifc = await ev('DNTTegn.toIFC()'); open(os.path.join(OUT, 'apning_uten_dor.ifc'), 'w', encoding='utf-8').write(ifc)
        m = await Mo(); gaps = [o for o in m['openings'] if o['kind'] == 'door' and o['door']['style'] == 'aapning']
        doors = [o for o in m['openings'] if o['kind'] == 'door' and o['door']['style'] != 'aapning']
        chk(ifc.count('IFCDOOR(') == len(doors) and ifc.count('IFCOPENINGELEMENT(') == len(m['openings']) and len(gaps) == 2,
            'IFC: åpninger uten dør er bare IfcOpeningElement (ingen IfcDoor)', (ifc.count('IFCDOOR('), len(doors), ifc.count('IFCOPENINGELEMENT(')))
        try:
            import ifcopenshell, ifcopenshell.validate
            f = ifcopenshell.open(os.path.join(OUT, 'apning_uten_dor.ifc')); l = ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f, l)
            chk(len(l.statements) == 0, 'IFC validerer', l.statements[:2])
            nm = [x.Name for x in f.by_type('IfcOpeningElement')]
            chk(nm.count('Åpning uten dør') == 2, 'IFC: åpningene heter Åpning uten dør', nm)
            fills = {r.RelatingOpeningElement.id() for r in f.by_type('IfcRelFillsElement')}
            chk(not any(x.id() in fills for x in f.by_type('IfcOpeningElement') if x.Name == 'Åpning uten dør'), 'IFC: ingenting fyller åpningene')
        except ImportError:
            print('SKIP ifcopenshell')

        # --- eldre fil: dører åpnes uendret ---
        ex = await ev('DNTTegn.example()'); await ev('m=>DNTTegn.load(m)', ex)
        m = await Mo()
        chk([o['door'] for o in m['openings'] if o['kind'] == 'door'] == [o['door'] for o in ex['openings'] if o['kind'] == 'door'], 'eksempelet: dørene er uendret')
        chk(not errs, 'ingen sidefeil', errs[:3])
        await b.close()
    print(f'\n{ok} OK, {fail} FAIL')
    sys.exit(1 if fail else 0)

asyncio.run(main())
