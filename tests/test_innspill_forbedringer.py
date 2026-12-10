"""Forbedringer fra innspillene 8. til 10. desember 2026: ark per tegning, figurer på arket (linje, firkant, sirkel), skjule mål og tekst
per tegning, dør- og vindusskjema, ugjennomsiktige trapper, flyttbar tekst på rom og møbler, snapping til kantene på dører og vinduer,
dører og vinduer på linje, og Q som dreier det som settes inn og valgte dører.
Kjør fra repo-roten: python tests/test_innspill_forbedringer.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from playwright.async_api import async_playwright

ok = 0; fail = 0
def chk(c, t, v=''):
    global ok, fail
    if c: ok += 1; print('OK  ', t)
    else: fail += 1; print('FAIL', t, v)

P = lambda x, y: {'x': x, 'y': y}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1500, 'height': 950})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        ev = pg.evaluate
        R = lambda c, a: ev('([c,a])=>DNTTegn.run(c,a)', [c, a])
        Mo = lambda: ev('DNTTegn.model()')
        S = lambda x, y: ev('p=>DNTTegn._toS(p)', P(x, y))
        items = lambda vk: ev('vk=>DNTTegn._viewItems(vk)', vk)

        # hus 8 x 5 m på senterlinjen, mot klokka. Vindu i nordveggen med venstre kant (sett i planen) på x 2000.
        await ev("DNTTegn.load({name:'Innspill',walls:[],types:null})")
        ws = await ev("""()=>DNTTegn.batch([['addWall',{a:{x:0,y:0},b:{x:8000,y:0}}],['addWall',{a:{x:8000,y:0},b:{x:8000,y:5000}}],
          ['addWall',{a:{x:8000,y:5000},b:{x:0,y:5000}}],['addWall',{a:{x:0,y:5000},b:{x:0,y:0}}]].map(([cmd,args])=>({cmd,args})))""")
        south, north = ws[0], ws[2]
        win = await R('addOpening', {'wall': north, 'kind': 'window', 'offset': 5500, 'width': 1000})   # nordveggen går fra x 8000 mot vest: kantene x 2000 og 3000
        await ev('DNTTegn.fit()'); await neste_bilde(pg)

        # --- 7: snapping til kanten av vinduet (veggflaten innvendig, y 4875) ---
        await pg.keyboard.press('w'); q = await S(2015, 4868); await pg.mouse.move(q['x'], q['y'], steps=3); await pg.mouse.click(q['x'], q['y'])
        q = await S(2000, 3000); await pg.mouse.move(q['x'], q['y'], steps=3); await pg.mouse.click(q['x'], q['y']); await pg.keyboard.press('Escape'); await neste_bilde(pg)
        m = await Mo(); nw = m['walls'][-1]
        chk(len(m['walls']) == 5 and nw['a'] == P(2000, 4875), 'veggen starter i kanten av vinduet i veggflaten', nw['a'])
        await R('delete', {'id': nw['id']}); await pg.keyboard.press('Escape')

        # --- 7: dør på linje med kanten av vinduet i den parallelle veggen ---
        # (en dør 900 bred: venstre kant på x 2000 gir midten på 2450. Midten av vinduet, x 2500, er lenger unna.)
        await pg.keyboard.press('d'); q = await S(2462, 0); await pg.mouse.move(q['x'], q['y'], steps=3); await neste_bilde(pg)
        await pg.mouse.click(q['x'], q['y']); await neste_bilde(pg)
        m = await Mo(); d1 = [o for o in m['openings'] if o['kind'] == 'door'][-1]
        chk(abs(d1['offset'] - 2450) < 0.5, 'døra står med kanten rett ut for kanten av vinduet (x 2000)', d1['offset'])
        # --- 8: Q i dørverktøyet dreier døra som settes inn, uten å bytte verktøy ---
        chk(d1['hand'] == 'L' and d1['swing'] == 1, 'første dør: hengsel L, slår inn', d1)
        await pg.keyboard.press('q'); await neste_bilde(pg)
        q = await S(6000, 0); await pg.mouse.move(q['x'], q['y'], steps=3); await pg.mouse.click(q['x'], q['y']); await neste_bilde(pg)
        m = await Mo(); d2 = [o for o in m['openings'] if o['kind'] == 'door'][-1]
        chk(d2['id'] != d1['id'] and d2['hand'] == 'R' and d2['swing'] == 1, 'Q i dørverktøyet: neste dør får neste hengsel og slag (R, slår inn)', d2)
        # --- 8: Q med en valgt dør dreier den ---
        await pg.keyboard.press('Escape'); await ev('id=>DNTTegn.select(id)', d1['id']); await neste_bilde(pg)
        await pg.keyboard.press('q'); await neste_bilde(pg)
        o = [o for o in (await Mo())['openings'] if o['id'] == d1['id']][0]
        chk(o['hand'] == 'R' and o['swing'] == 1 and await ev('DNTTegn.selection()') == [d1['id']], 'Q med valgt dør: neste hengsel og slag', o)
        await pg.keyboard.press('Shift+Q'); await neste_bilde(pg)
        o = [o for o in (await Mo())['openings'] if o['id'] == d1['id']][0]
        chk(o['hand'] == 'L' and o['swing'] == 1, 'Shift+Q dreier tilbake', o)
        # --- 8: Q i møbelverktøyet dreier møbelet som settes inn ---
        await pg.keyboard.press('Escape'); await ev('DNTTegn.select([])'); await pg.keyboard.press('i'); await neste_bilde(pg)
        await pg.keyboard.press('q'); await neste_bilde(pg)
        q = await S(4000, 2500); await pg.mouse.move(q['x'], q['y'], steps=3); await pg.mouse.click(q['x'], q['y']); await neste_bilde(pg)
        m = await Mo(); fu = m['furn'][-1] if m['furn'] else None
        chk(fu and fu['ang'] == 90, 'Q i møbelverktøyet: møbelet settes inn dreid 90°', fu and fu['ang'])
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')

        # --- 6: flyttbar tekst på rom og møbler ---
        room = m['rooms'][0]
        def txt_at(L, key, idv):
            return [it for it in L if it['t'] == 't' and it.get(key) == idv]
        L0 = await items('plan'); r0 = txt_at(L0, 'room', room['id'])[0]['p']
        await R('updateRoom', {'id': room['id'], 'lab': P(500, -300)})
        L1 = await items('plan'); r1 = txt_at(L1, 'room', room['id'])[0]['p']
        chk(abs(r1[0] - r0[0] - 500) < 0.6 and abs(r1[1] - r0[1] + 300) < 0.6, 'romteksten flyttet 500 mot øst og 300 mot sør på arket', (r0, r1))
        await R('updateRoom', {'id': room['id'], 'lab': ''})
        chk('lab' not in [r for r in (await Mo())['rooms'] if r['id'] == room['id']][0], "lab '' tar romteksten tilbake til midten")
        # dra romteksten med musa (Velg)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        rl = await ev("id=>DNTTegn._roomLabel(id)", room['id'])
        q = await S(rl['x'], rl['y']); await pg.mouse.move(q['x'], q['y']); await pg.mouse.down()
        q2 = await S(rl['x'] + 800, rl['y'] + 400); await pg.mouse.move(q2['x'], q2['y'], steps=6); await pg.mouse.up(); await neste_bilde(pg)
        rr = [r for r in (await Mo())['rooms'] if r['id'] == room['id']][0]
        chk(rr.get('lab') and abs(rr['lab']['x'] - 800) <= 20 and abs(rr['lab']['y'] - 400) <= 20, 'romteksten dratt med musa, også oppå et møbel', rr.get('lab'))
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        chk('lab' not in [r for r in (await Mo())['rooms'] if r['id'] == room['id']][0], 'Ctrl+Z tar flyttingen av romteksten tilbake')
        # møbel med navn (sengenummer), navnet flyttet i møbelets egne retninger og dreid med møbelet
        await R('updateFurn', {'id': fu['id'], 'name': 'Seng 3', 'label': 1, 'lab': P(0, 600)})
        f1 = txt_at(await items('plan'), 'fu', fu['id'])
        chk(f1 and f1[0]['s'] == 'Seng 3', 'navnet på møbelet står i planen', f1)
        c = await ev("id=>DNTTegn.furn(id)", fu['id'])
        # ang 90: lokal y (mot baksiden) peker mot vest, så navnet står 600 mot vest for midten (grunnlinja er 0,35 × 180 mm forskjøvet langs teksten)
        chk(f1 and abs(f1[0]['p'][0] - (c['x'] - 600 + 63)) < 2, 'navnet er flyttet 600 mm i møbelets retning (mot vest når møbelet er dreid 90°)', (f1 and f1[0]['p'], c['x'], c['y']))
        await ev('id=>DNTTegn.select(id)', fu['id']); await neste_bilde(pg)
        chk(await pg.locator('#props [data-a=labreset]').count() == 1, 'panelet har knappen for navnet tilbake til midten')
        await pg.click('#props [data-a=labreset]'); await neste_bilde(pg)
        chk('lab' not in (await Mo())['furn'][-1], 'knappen tar navnet tilbake til midten')
        await ev('DNTTegn.select([])')

        # --- 5: trapper ugjennomsiktige, trappen som starter i etasjen ligger over trappen fra etasjen under ---
        L2 = await R('addLevel', {})
        L3 = await R('addLevel', {})
        s1 = await R('addStair', {'x': 6500, 'y': 800, 'ang': 90, 'lvl': 'L1'})
        s2 = await R('addStair', {'x': 6500, 'y': 800, 'ang': 90, 'lvl': L2})
        pl = await items('plan-' + L2)
        fills = [i for i, it in enumerate(pl) if it['t'] == 'p' and it.get('fill') == '#ffffff' and it.get('stair')]
        idx = {pl[i]['stair']: i for i in fills}
        last_s1 = max(i for i, it in enumerate(pl) if it.get('stair') == s1)
        chk(s1 in idx and s2 in idx and idx[s2] > last_s1, 'begge trappene har hvit bunn, og trappen som starter i etasjen tegnes over trappen fra etasjen under', (idx, last_s1))
        dxf = await ev('DNTTegn.toDXF()'); chk('ENTITIES' in dxf, 'DXF lages med ugjennomsiktige trapper (uten bunnen)')

        # --- 1: ark per tegning ---
        await R('setSheet', {'vp': {'snitt': {'ark': 2}}})
        sh = await ev('DNTTegn.sheets()')
        chk(len(sh) >= 2 and 'snitt' in sh[1]['views'] and 'snitt' not in sh[0]['views'], 'snittet på ark 2', [s['views'] for s in sh])
        await R('setSheet', {'vp': {'snitt': {'ark': 4}}})
        sh = await ev('DNTTegn.sheets()')
        chk(len(sh) == 4 and 'snitt' in sh[3]['views'], 'snittet på ark 4, de tomme arkene før blir stående', [s['views'] for s in sh])
        await ev('DNTTegn.showSheets(true)'); await neste_bilde(pg)
        await pg.click('#props td[data-vsel=snitt]'); await neste_bilde(pg)
        chk(await pg.locator('#vArk').count() == 1, 'panelet viser valget av ark for den valgte tegningen')
        await pg.select_option('#vArk', ''); await neste_bilde(pg)
        chk('ark' not in ((await Mo())['sheet'].get('vp') or {}).get('snitt', {}), 'Automatisk tar valget av ark bort')
        await pg.click('#props td[data-vsel=plan]'); await neste_bilde(pg)
        await pg.select_option('#vArk', '2'); await neste_bilde(pg)
        sh = await ev('DNTTegn.sheets()')
        chk((await Mo())['sheet']['vp']['plan'].get('ark') == 2 and 'plan' in sh[1]['views'], 'planen lagt på ark 2 fra panelet', [s['views'] for s in sh])
        bad = None
        try: await R('setSheet', {'vp': {'plan': {'ark': 0}}})
        except Exception as e: bad = str(e)
        chk(bad and 'ark' in bad, 'ark 0 avvises', bad)

        # --- 3: skjul mål og tekst per tegning ---
        Lp = await items('plan')
        chk(any(it.get('ly') == 'MAAL' for it in Lp) and any(it.get('room') for it in Lp), 'planen har mål og romtekst')
        await pg.uncheck('#vDims'); await neste_bilde(pg)
        Lp = await items('plan')
        chk(not any(it.get('ly') == 'MAAL' for it in Lp) and (await Mo())['sheet']['vp']['plan'].get('dims') == 0, 'Vis mål av: ingen mål i planen', (await Mo())['sheet']['vp'])
        await pg.uncheck('#vText'); await neste_bilde(pg)
        Lp = await items('plan')
        chk(not any(it.get('room') or it.get('fu') for it in Lp) and any(it['t'] == 't' and it.get('ly') == 'SYMBOL' for it in Lp), 'Vis tekst av: ingen romtekst eller møbelnavn, nordpilen står', None)
        await pg.check('#vDims'); await pg.check('#vText'); await neste_bilde(pg)
        chk('dims' not in (await Mo())['sheet']['vp']['plan'] and 'text' not in (await Mo())['sheet']['vp']['plan'], 'på igjen: nøklene tas bort')

        # --- 2: figurer på arket ---
        a1 = await R('addAnnot', {'view': 'plan', 'kind': 'line', 'a': P(-1000, -1000), 'b': P(9000, -1000)})
        a2 = await R('addAnnot', {'view': 'plan', 'kind': 'rect', 'a': P(500, 500), 'b': P(1500, 1200)})
        a3 = await R('addAnnot', {'view': 'plan', 'kind': 'circle', 'a': P(4000, 2500), 'b': P(4500, 2500)})
        Lp = await items('plan')
        chk(any(it.get('ann') == a1 and it['t'] == 'l' for it in Lp) and any(it.get('ann') == a2 and it['t'] == 'p' and len(it['rings'][0]) == 4 for it in Lp)
            and any(it.get('ann') == a3 and it['t'] == 'p' and len(it['rings'][0]) == 64 for it in Lp), 'linje, firkant og sirkel i planen på arket')
        bad = None
        try: await R('addAnnot', {'view': 'plan', 'kind': 'circle', 'a': P(1, 1), 'b': P(1, 1)})
        except Exception as e: bad = str(e)
        chk(bad is not None, 'sirkel uten radius avvises', bad)
        # tegn en linje med musa: L, to klikk i planen på arket
        await pg.click('#props td[data-vsel=plan]'); await pg.select_option('#vArk', ''); await neste_bilde(pg)
        sh = await ev('DNTTegn.sheets()'); pl0 = [q for q in sh[0]['place'] if q['view'] == 'plan'][0]
        box = await pg.locator('#sheetWrap figure').first.locator('svg').bounding_box()
        def paper(x, y):
            return box['x'] + x / sh[0]['W'] * box['width'], box['y'] + y / sh[0]['H'] * box['height']
        px, py, pw, ph = pl0['paper']
        n0 = len((await Mo())['annots'])
        await pg.keyboard.press('l'); await neste_bilde(pg)
        x1, y1 = paper(px + pw * 0.3, py + ph * 0.4); x2, y2 = paper(px + pw * 0.6, py + ph * 0.4)
        await pg.mouse.move(x1, y1); await pg.mouse.click(x1, y1); await neste_bilde(pg)
        await pg.mouse.move(x2, y2, steps=3); await pg.mouse.click(x2, y2); await neste_bilde(pg)
        an = (await Mo())['annots']
        chk(len(an) == n0 + 1 and an[-1]['kind'] == 'line' and an[-1]['view'] == 'plan', 'L og to klikk lager en linje på arket', an[-1])
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        # flytt figuren med Flytt (API) og slett
        await R('updateAnnot', {'id': a2, 'a': P(600, 600), 'b': P(1600, 1300)})
        chk([n for n in (await Mo())['annots'] if n['id'] == a2][0]['a'] == P(600, 600), 'firkanten flyttet')

        # --- 4: dør- og vindusskjema ---
        await R('addOpening', {'wall': south, 'kind': 'window', 'offset': 4500, 'width': 1000})
        await pg.check('#sSched'); await neste_bilde(pg)
        rows = await ev('DNTTegn.openingSchedule()')
        chk(any(r['type'] == 'V1' and r['count'] == 2 and r['width'] == 1000 for r in rows) and any(r['type'].startswith('D') for r in rows),
            'skjemaet samler like vinduer i én type (V1, 2 stk) og har dørene', rows)
        sh = await ev('DNTTegn.sheets()')
        chk(any('skjema' in s['views'] for s in sh), 'skjemaet er en egen tegning på arket', [s['views'] for s in sh])
        Lp = await items('plan')
        tags = [it['s'] for it in Lp if it.get('sched')]
        chk('V1' in tags and any(t.startswith('D') for t in tags), 'typene står ved åpningene i planen', tags)
        sk = await items('skjema')
        chk(any(it['t'] == 't' and it['s'] == 'V1' for it in sk) and any(it['t'] == 't' and it['s'] == 'Antall' for it in sk), 'skjemaet har overskriftene og radene', None)
        pdf = await ev('DNTTegn.toPDF()'); dxf = await ev('DNTTegn.toDXF()')
        chk(pdf.startswith('%PDF') and 'Brystning' in pdf and 'Brystning' in dxf, 'skjemaet i PDF og DXF')
        await R('setSheet', {'schedule': 0})
        chk(not any(it.get('sched') for it in await items('plan')), 'skjemaet av: ingen typer i planen')

        chk(not errs, 'ingen feil på siden', errs)
        await b.close()
    print(f'\n{ok} OK, {fail} FAIL')
    sys.exit(1 if fail else 0)

asyncio.run(main())
