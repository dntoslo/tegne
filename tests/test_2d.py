"""2D-tegninger, trinn 1 (10. desember 2026, docs/plan-2d-modul.md): tegningene og lagene, strekene (linje, polylinje, sirkel, bue, tekst),
flytte, dreie, kopiere, gruppere, slette, angre, lagre og åpne, at ingenting fra 2D kommer med i planen, og en målebenk med 20 000 streker.
Kjør fra repo-roten: python tests/test_2d.py   (--maal skriver tidene til tests/ut/2d_maal.json)"""
import asyncio, json, os, sys, time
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
        pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        ev = pg.evaluate
        R = lambda c, a: ev('([c,a])=>DNTTegn.run(c,a)', [c, a])
        Mo = lambda: ev('DNTTegn.model()')
        async def feil(c, a):
            try: await R(c, a); return None
            except Exception as e: return str(e)

        # --- et hus i planen, så det kan sjekkes at 2D ikke blander seg inn ---
        await ev("DNTTegn.load({name:'2D',walls:[],types:null})")
        await ev("""()=>DNTTegn.batch([['addWall',{a:{x:0,y:0},b:{x:6000,y:0}}],['addWall',{a:{x:6000,y:0},b:{x:6000,y:4000}}],
          ['addWall',{a:{x:6000,y:4000},b:{x:0,y:4000}}],['addWall',{a:{x:0,y:4000},b:{x:0,y:0}}]].map(([cmd,args])=>({cmd,args})))""")
        plan0 = await Mo()

        # --- tegningene og lagene ---
        d1 = await R('addDrawing', {'name': 'Eksisterende plan'})
        m = await Mo(); dw = m['drawings'][0]
        chk(d1.startswith('d') and dw['name'] == 'Eksisterende plan' and dw['sheet'] == 1 and dw['cur'] == '0' and dw['layers'] == {'0': {'on': 1, 'w': 'vis', 'lt': ''}} and dw['bg'] is None,
            'addDrawing: navn, med på arket, laget 0', dw)
        d2 = await R('addDrawing', {'sheet': 0})
        chk([d['name'] for d in (await Mo())['drawings']] == ['Eksisterende plan', '2D-tegning 2'], 'standardnavn 2D-tegning 2')
        await R('layer2d', {'dwg': d1, 'name': 'VEGG', 'w': 'cut'})
        await R('layer2d', {'dwg': d1, 'name': 'MAAL', 'lt': 'dash', 'on': 0})
        await R('updateDrawing', {'id': d1, 'cur': 'VEGG', 'bg': '1. etasje'})
        dw = (await Mo())['drawings'][0]
        chk(dw['layers']['VEGG']['w'] == 'cut' and dw['layers']['MAAL'] == {'on': 0, 'w': 'vis', 'lt': 'dash'} and dw['cur'] == 'VEGG' and dw['bg'] == {'lvl': 'L1'},
            'lag med tykkelse, strektype og av, gjeldende lag, planen som bakgrunn', dw)
        chk('finnes ikke' in (await feil('updateDrawing', {'id': d1, 'cur': 'X'}) or ''), 'gjeldende lag må finnes')
        chk('Fant ikke etasje' in (await feil('updateDrawing', {'id': d1, 'bg': 'L9'}) or '') or 'finnes ikke' in (await feil('updateDrawing', {'id': d1, 'bg': 'L9'}) or ''), 'bakgrunn i en etasje som ikke finnes, avvises')

        # --- strekene ---
        y1 = await R('add2d', {'dwg': d1, 'kind': 'line', 'a': P(0, 0), 'b': P(1000, 0)})
        y2 = await R('add2d', {'dwg': d1, 'kind': 'pline', 'pts': [P(0, 0), {'x': 1000, 'y': 0, 'bu': 0.5}, P(1000, 1000)], 'closed': 1, 'ly': 'NY'})
        y3 = await R('add2d', {'dwg': d1, 'kind': 'circle', 'x': 500, 'y': 500, 'r': 200})
        y4 = await R('add2d', {'dwg': d1, 'kind': 'arc', 'x': 0, 'y': 0, 'r': 300, 'ang': 0, 'sw': 90})
        y5 = await R('add2d', {'dwg': d1, 'kind': 'text', 'x': 100, 'y': 100, 's': 'SKOGADALSBØEN', 'h': 175})
        m = await Mo(); E = {e['id']: e for e in m['draw2d']}
        chk(all(y and y.startswith('y') for y in (y1, y2, y3, y4, y5)) and len(m['draw2d']) == 5, 'fem streker med id y…', [y1, y2, y3, y4, y5])
        chk(E[y1]['ly'] == 'VEGG' and E[y2]['ly'] == 'NY' and 'NY' in m['drawings'][0]['layers'], 'gjeldende lag, og et nytt lag lages av seg selv')
        chk(E[y2]['pts'][1]['bu'] == 0.5 and E[y2]['closed'] == 1 and E[y4]['sw'] == 90 and E[y5]['s'] == 'SKOGADALSBØEN' and E[y5]['al'] == 'l', 'bulge, lukket, bue og tekst med æøå', E)
        for c, a, t in [('add2d', {'dwg': d1, 'kind': 'line', 'a': P(1, 1), 'b': P(1, 1)}, 'samme punkt'),
                        ('add2d', {'dwg': d1, 'kind': 'pline', 'pts': [P(0, 0)]}, 'minst 2'),
                        ('add2d', {'dwg': d1, 'kind': 'pline', 'pts': [P(0, 0), P(1, 0)], 'closed': 1}, 'minst 3'),
                        ('add2d', {'dwg': d1, 'kind': 'circle', 'x': 0, 'y': 0, 'r': 0}, 'Radius'),
                        ('add2d', {'dwg': d1, 'kind': 'arc', 'x': 0, 'y': 0, 'r': 5, 'sw': 360}, 'sw'),
                        ('add2d', {'dwg': d1, 'kind': 'text', 'x': 0, 'y': 0, 's': ' '}, 'tom'),
                        ('add2d', {'dwg': d1, 'kind': 'ellipse'}, 'kind må være'),
                        ('add2d', {'dwg': 'dfinnes', 'kind': 'line', 'a': P(0, 0), 'b': P(1, 0)}, 'Fant ikke 2D-tegning'),
                        ('add2d', {'dwg': d1, 'kind': 'line', 'a': P(0, 0), 'b': P(1, 0), 'w': 'feit'}, 'w må være')]:
            f = await feil(c, a); chk(f and t in f, f'avvises: {t}', f)
        n0 = len((await Mo())['draw2d'])
        chk(await feil('add2dMany', {'dwg': d1, 'els': [{'kind': 'line', 'a': P(0, 0), 'b': P(5, 0)}, {'kind': 'line', 'a': P(0, 0), 'b': P(0, 0)}]}) and len((await Mo())['draw2d']) == n0,
            'add2dMany med én feil legger ikke inn noe')
        await R('update2d', {'id': y3, 'r': 250, 'ly': 'MAAL', 'lt': 'dashdot'})
        e = [e for e in (await Mo())['draw2d'] if e['id'] == y3][0]
        chk(e['r'] == 250 and e['ly'] == 'MAAL' and e['lt'] == 'dashdot' and e['x'] == 500, 'update2d endrer radius, lag og strektype', e)
        chk('kind kan ikke endres' in (await feil('update2d', {'id': y3, 'kind': 'line'}) or ''), 'kind kan ikke endres')

        # --- flytte, dreie, kopiere ---
        await R('moveSelection', {'ids': [y1, y2, y3, y4, y5], 'dx': 1000, 'dy': 500})
        E = {e['id']: e for e in (await Mo())['draw2d']}
        chk(E[y1]['a'] == P(1000, 500) and E[y2]['pts'][2] == {'x': 2000, 'y': 1500} and E[y2]['pts'][1]['bu'] == 0.5 and E[y3]['x'] == 1500 and E[y5]['y'] == 600,
            'moveSelection flytter alle punktene, bulge står', E)
        await R('rotateSelection', {'ids': [y1, y4, y5], 'angle': 90, 'pivot': P(1000, 500)})
        E = {e['id']: e for e in (await Mo())['draw2d']}
        chk(E[y1]['b'] == P(1000, 1500) and E[y4]['ang'] == 90 and E[y5]['ang'] == 90, 'rotateSelection dreier linje, bue og tekst', (E[y1], E[y4]['ang'], E[y5]['ang']))
        g = await R('group2d', {'ids': [y1, y4]})
        cp = await R('copy2d', {'ids': [y1, y4, y5], 'dx': 0, 'dy': -2000})
        E = {e['id']: e for e in (await Mo())['draw2d']}
        chk(len(cp) == 3 and E[cp[0]]['a'] == P(1000, -1500) and E[cp[0]]['grp'] == E[cp[1]]['grp'] != g and 'grp' not in E[cp[2]], 'copy2d flytter kopien, og gruppen får ny id', [E[c] for c in cp])
        await R('ungroup2d', {'ids': [y1]})
        chk(not any(e.get('grp') == g for e in (await Mo())['draw2d']), 'ungroup2d løser gruppen')
        chk('samme 2D-tegning' in (await feil('group2d', {'ids': [y1, await R('add2d', {'dwg': d2, 'kind': 'line', 'a': P(0, 0), 'b': P(1, 0)})]}) or ''), 'en gruppe må være i én tegning')

        # --- ingenting fra 2D i planen ---
        await ev('DNTTegn.select([])'); await pg.keyboard.press('Control+a'); await neste_bilde(pg)
        sel = await ev('DNTTegn.selection()')
        chk(sel and not any(s.startswith('y') for s in sel), 'Ctrl+A i planen tar ikke med 2D-strekene', sel)
        await ev('DNTTegn.select([])')
        # vindusvalg med musa over hele huset, der 2D-strekene ligger oppå veggene (y1 går langs sørveggen)
        await ev('DNTTegn.fit()'); await neste_bilde(pg)
        S = lambda x, y: ev('p=>DNTTegn._toS(p)', P(x, y))
        q0 = await S(-500, 4500); q1 = await S(6500, -2500)
        await pg.mouse.move(q0['x'], q0['y']); await pg.mouse.down(); await pg.mouse.move(q1['x'], q1['y'], steps=6); await pg.mouse.up(); await neste_bilde(pg)
        sel = await ev('DNTTegn.selection()')
        chk(sel and not any(s.startswith('y') for s in sel), 'vindusvalg i planen tar ikke med 2D-strekene', sel)
        await ev('DNTTegn.select([])')
        # en 2D-strek kan ikke velges i planen (før trinn 2), og kommandoene virker etterpå
        await ev('id=>DNTTegn.select([id])', y1)
        chk(await ev('DNTTegn.selection()') == [], 'select med en 2D-strek i planen gir tomt valg', await ev('DNTTegn.selection()'))
        await R('setName', {'name': '2D etter valg'})
        chk((await Mo())['name'] == '2D etter valg', 'kommandoene virker etter forsøket på å velge en 2D-strek')
        m = await Mo(); chk(m['walls'] == plan0['walls'] and m['rooms'] == plan0['rooms'], 'veggene og rommene er uendret')

        # --- lagnavn som finnes i JavaScript (Object.prototype) avvises, og ødelegger ingenting ---
        for nm in ['__proto__', 'constructor', 'toString']:
            f = await feil('layer2d', {'dwg': d1, 'name': nm, 'lt': 'dash'})
            chk(f and 'reservert' in f, f'lagnavnet {nm} avvises', f)
        f = await feil('add2d', {'dwg': d1, 'kind': 'line', 'a': P(0, 0), 'b': P(1, 0), 'ly': 'toString'})
        chk(f and 'reservert' in f, 'add2d med laget toString avvises', f)
        chk(await ev("({}).lt===undefined && ({}).on===undefined && Object.w===undefined"), 'Object.prototype er urørt')
        chk('finnes ikke' in (await feil('updateDrawing', {'id': d1, 'cur': 'valueOf'}) or ''), 'gjeldende lag valueOf avvises')
        # teksthøyde 0 avvises (blir ikke stille 250)
        f = await feil('add2d', {'dwg': d1, 'kind': 'text', 'x': 0, 'y': 0, 's': 'x', 'h': 0})
        chk(f and 'Teksthøyden' in f, 'teksthøyde 0 avvises', f)
        # en gruppe-id fra brukeren (z<n>) flytter løpenummeret, så en ny gruppe ikke får samme id
        seq = (await Mo())['d2seq']
        yg = await R('add2d', {'dwg': d1, 'kind': 'line', 'a': P(0, 0), 'b': P(1, 0), 'grp': f'z{seq + 3}'})
        ga = await R('add2d', {'dwg': d1, 'kind': 'line', 'a': P(0, 0), 'b': P(2, 0)}); gb = await R('add2d', {'dwg': d1, 'kind': 'line', 'a': P(0, 0), 'b': P(3, 0)})
        gn = await R('group2d', {'ids': [ga, gb]})
        chk(gn != f'z{seq + 3}', 'ny gruppe får ikke samme id som en gruppe brukeren har gitt', (gn, seq))
        await R('delete', {'ids': [yg, ga, gb]})

        # --- lag: nytt navn og slett ---
        await R('layer2d', {'dwg': d1, 'name': 'NY', 'rename': 'TAK'})
        m = await Mo(); chk('TAK' in m['drawings'][0]['layers'] and 'NY' not in m['drawings'][0]['layers'] and [e for e in m['draw2d'] if e['id'] == y2][0]['ly'] == 'TAK', 'laget får nytt navn, strekene følger')
        await R('layer2d', {'dwg': d1, 'name': 'TAK', 'del': 1})
        m = await Mo(); chk('TAK' not in m['drawings'][0]['layers'] and [e for e in m['draw2d'] if e['id'] == y2][0]['ly'] == '0', 'laget slettes, strekene går til 0')

        # --- slett, angre, lagre og åpne ---
        await R('delete', {'ids': [y3, y5]})
        chk(not any(e['id'] in (y3, y5) for e in (await Mo())['draw2d']), 'delete sletter streker')
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        chk(sum(e['id'] in (y3, y5) for e in (await Mo())['draw2d']) == 2, 'Ctrl+Z tar dem tilbake')
        saved = await ev('DNTTegn.fileData()') if await ev("typeof DNTTegn.fileData==='function'") else json.dumps(await Mo())
        mm = json.loads(saved); seq = mm['d2seq']
        await ev("DNTTegn.load({name:'tom',walls:[],types:null})")
        chk((await Mo())['draw2d'] == [] and (await Mo())['drawings'] == [], 'ny tegning: ingen 2D')
        await ev('m=>DNTTegn.load(m)', mm)
        m = await Mo()
        chk(m['draw2d'] == mm['draw2d'] and m['drawings'] == mm['drawings'] and m['d2seq'] == seq, 'lagret og åpnet: like 2D-tegninger og løpenummer', (len(m['draw2d']), len(mm['draw2d'])))
        yn = await R('add2d', {'dwg': d1, 'kind': 'line', 'a': P(0, 0), 'b': P(1, 1)})
        chk(yn not in [e['id'] for e in mm['draw2d']], 'ny strek etter åpning får en ny id', yn)
        # eldre eller ødelagt fil: streker uten tegning, ukjent kind og ugyldig geometri tas bort, løpenummeret rettes opp
        bad = {**mm, 'd2seq': 1, 'draw2d': mm['draw2d'] + [{'id': 'y900', 'dwg': 'dborte', 'kind': 'line', 'a': P(0, 0), 'b': P(1, 0)},
                                                           {'id': 'y901', 'dwg': d1, 'kind': 'spline'}, {'id': 'y902', 'dwg': d1, 'kind': 'circle', 'x': 0, 'y': 0, 'r': -1},
                                                           {'id': 'y903', 'dwg': d1, 'kind': 'line', 'a': P(0, 0), 'b': P(9, 9), 'ly': 'FINNES_IKKE'}],
               'drawings': mm['drawings'] + [{'id': d1, 'name': 'dobbel'}, {'name': 'uten id'}]}
        await ev('m=>DNTTegn.load(m)', bad)
        m = await Mo(); ids = [e['id'] for e in m['draw2d']]
        chk('y900' not in ids and 'y901' not in ids and 'y902' not in ids and 'y903' in ids and len(m['drawings']) == 2 and 'FINNES_IKKE' in m['drawings'][0]['layers'] and m['d2seq'] > 903,
            'migrate: ugyldige streker og tegninger tas bort, lag som mangler lages, løpenummeret rettes opp', (ids[-3:], m['d2seq'], [d['name'] for d in m['drawings']]))
        # en etasje som slettes, tas bort som bakgrunn
        L2 = await R('addLevel', {})
        await R('updateDrawing', {'id': d1, 'bg': L2}); await R('deleteLevel', {'id': L2})
        chk([d for d in (await Mo())['drawings'] if d['id'] == d1][0]['bg'] is None, 'slettet etasje: bakgrunnen tas bort')
        # deleteDrawing tar med strekene, påtegning og plassen på arket
        await R('setSheet', {'vp': {f'tegning-{d1}': {'scale': 50}}})
        await R('deleteDrawing', {'id': d1})
        m = await Mo()
        chk(not any(e['dwg'] == d1 for e in m['draw2d']) and len(m['drawings']) == 1 and f'tegning-{d1}' not in m['sheet']['vp'], 'deleteDrawing sletter strekene og plassen på arket')
        await ev("DNTTegn.load({name:'bare 2D',walls:[],types:null})")
        chk(await ev('DNTTegn.unsaved()') is False, 'en tom tegning er ikke ulagret')
        dx = await R('addDrawing', {}); await R('add2d', {'dwg': dx, 'kind': 'line', 'a': P(0, 0), 'b': P(1, 0)})
        chk(await ev('DNTTegn.unsaved()') is True, 'en tegning med bare 2D regnes som ulagret')

        # ================= del 2: visningen (trinn 2a), mus og tastatur =================
        await ev("DNTTegn.load({name:'2D-visning',walls:[],types:null})")
        await ev("""()=>DNTTegn.batch([['addWall',{a:{x:0,y:0},b:{x:6000,y:0}}],['addWall',{a:{x:6000,y:0},b:{x:6000,y:4000}}]].map(([cmd,args])=>({cmd,args})))""")
        await pg.mouse.move(700, 450); await pg.keyboard.press('y'); await neste_bilde(pg)
        st = await ev('DNTTegn._d2()')
        chk(await ev('DNTTegn.mainView()') == 'd2' and st['cur'] is None and 'ingen tegning' in st['hud'] and '__d2ny' in st['lvlSel'], 'Y viser 2D uten tegning, med Ny 2D-tegning i lista', st)
        await pg.click('#props [data-a=d2new]'); await neste_bilde(pg)
        st = await ev('DNTTegn._d2()'); m = await Mo(); dA = m['drawings'][0]['id']
        chk(st['cur'] == dA and len(m['drawings']) == 1, 'Ny 2D-tegning i panelet lager og viser tegningen', st)
        await R('add2dMany', {'dwg': dA, 'els': [{'kind': 'line', 'a': P(0, 0), 'b': P(2000, 0)}, {'kind': 'line', 'a': P(0, 1000), 'b': P(2000, 1000)},
            {'kind': 'circle', 'x': 4000, 'y': 500, 'r': 500}, {'kind': 'arc', 'x': 6000, 'y': 0, 'r': 1000, 'ang': 0, 'sw': 90},
            {'kind': 'pline', 'pts': [P(0, 3000), {'x': 2000, 'y': 3000, 'bu': 1}, P(2000, 4000)]}, {'kind': 'text', 'x': 0, 'y': 5000, 's': 'Hytte', 'h': 400}]})
        ys = [e['id'] for e in (await Mo())['draw2d']]
        await pg.keyboard.press('f'); await neste_bilde(pg)
        S = lambda x, y: ev('p=>DNTTegn._toS(p)', P(x, y))
        async def klikk(x, y, mod=None):
            s = await S(x, y)
            if mod: await pg.keyboard.down(mod)
            await pg.mouse.click(s['x'], s['y'])
            if mod: await pg.keyboard.up(mod)
            await neste_bilde(pg)
        await klikk(1000, 0)
        chk(await ev('DNTTegn.selection()') == [ys[0]], 'klikk på en linje velger den', await ev('DNTTegn.selection()'))
        chk('Linje' in await pg.inner_text('#props h2'), 'panelet viser linjen', await pg.inner_text('#props h2'))
        await klikk(4500, 500, 'Shift')
        chk(set(await ev('DNTTegn.selection()')) == {ys[0], ys[2]}, 'Shift+klikk legger sirkelen til')
        await klikk(6000 + 707, 707)
        chk(await ev('DNTTegn.selection()') == [ys[3]], 'klikk på buen velger den (og bare den)')
        await klikk(2000 + 500, 3500)
        chk(await ev('DNTTegn.selection()') == [ys[4]], 'klikk på buen i polylinjen (bulge) velger polylinjen', await ev('DNTTegn.selection()'))
        # panelet: radius på sirkelen
        await klikk(4500, 500)
        await pg.fill('#props [data-f=r]', '800'); await pg.press('#props [data-f=r]', 'Enter'); await neste_bilde(pg)
        chk([e for e in (await Mo())['draw2d'] if e['id'] == ys[2]][0]['r'] == 800, 'radius endret i panelet')
        # vindusvalg fra venstre: bare det som er helt innenfor
        a, c = await S(-500, -500), await S(2500, 1500)
        await pg.mouse.move(a['x'], a['y']); await pg.mouse.down(); await pg.mouse.move(c['x'], c['y'], steps=4); await pg.mouse.up(); await neste_bilde(pg)
        chk(set(await ev('DNTTegn.selection()')) == {ys[0], ys[1]}, 'vindusvalg fra venstre velger de to linjene', await ev('DNTTegn.selection()'))
        # G grupperer, og et klikk velger da hele gruppen
        await pg.keyboard.press('g'); await neste_bilde(pg)
        g = [e.get('grp') for e in (await Mo())['draw2d'][:2]]
        chk(g[0] and g[0] == g[1], 'G grupperer de valgte', g)
        await pg.keyboard.press('Escape'); await klikk(1000, 1000)
        chk(set(await ev('DNTTegn.selection()')) == {ys[0], ys[1]}, 'klikk på en strek i gruppen velger hele gruppen')
        # M: flytt gruppen 500 mm til høyre med skrevet avstand
        await pg.keyboard.press('m'); await klikk(0, 0)
        e2 = await S(3000, 0); await pg.mouse.move(e2['x'], e2['y'], steps=3); await neste_bilde(pg)
        await pg.keyboard.type('500'); await pg.keyboard.press('Enter'); await neste_bilde(pg)
        m = await Mo(); L0 = [e for e in m['draw2d'] if e['id'] == ys[0]][0]
        chk(L0['a'] == P(500, 0) and L0['b'] == P(2500, 0), 'M med basispunkt og 500 Enter flytter gruppen', L0)
        # Ctrl+M kopierer
        await pg.keyboard.press('Control+m'); st = await ev('DNTTegn._d2()')
        chk(st['tool'] == 'move' and st['copy'], 'Ctrl+M: flytt i kopimodus', st)
        await klikk(500, 0); e2 = await S(500, -3000); await pg.mouse.move(e2['x'], e2['y'], steps=3)
        await pg.keyboard.type('2000'); await pg.keyboard.press('Enter'); await neste_bilde(pg)
        m = await Mo(); sel = await ev('DNTTegn.selection()')
        nye = [e for e in m['draw2d'] if e['id'] in sel]
        chk(len(m['draw2d']) == 8 and len(nye) == 2 and sorted(e['a']['y'] for e in nye) == [-2000, -1000] and nye[0]['grp'] != g[0] and nye[0]['grp'] == nye[1]['grp'],
            'Ctrl+M og 2000 Enter: kopien står 2 m ned, med egen gruppe, og er valgt', [(e['a'], e.get('grp')) for e in nye])
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        chk(len((await Mo())['draw2d']) == 6, 'Ctrl+Z tar kopien bort i ett steg')
        # Q: roter teksten 90° om sitt eget punkt
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await klikk(300, 5100)
        chk(await ev('DNTTegn.selection()') == [ys[5]], 'klikk på teksten velger den', await ev('DNTTegn.selection()'))
        await pg.keyboard.press('q'); await klikk(0, 5000); await klikk(2000, 5000)
        await pg.keyboard.type('90'); await pg.keyboard.press('Enter'); await neste_bilde(pg)
        t = [e for e in (await Mo())['draw2d'] if e['id'] == ys[5]][0]
        chk(t['ang'] == 90 and t['x'] == 0 and t['y'] == 5000, 'Q med dreiepunkt, referanse og 90 Enter dreier teksten', t)
        # Shift+G løser opp, Delete sletter
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await klikk(1500, 0); await pg.keyboard.press('Shift+G'); await neste_bilde(pg)
        chk(not any(e.get('grp') for e in (await Mo())['draw2d']), 'Shift+G løser opp gruppen')
        await pg.keyboard.press('Escape'); await klikk(1500, 0); await pg.keyboard.press('Delete'); await neste_bilde(pg)
        chk(len((await Mo())['draw2d']) == 5 and ys[0] not in [e['id'] for e in (await Mo())['draw2d']], 'Delete sletter den valgte streken')
        # Ctrl+A velger det som er på synlige lag
        await R('add2d', {'dwg': dA, 'kind': 'line', 'a': P(0, -500), 'b': P(100, -500), 'ly': 'Skjult'}); await R('layer2d', {'dwg': dA, 'name': 'Skjult', 'on': 0})
        await pg.keyboard.press('Control+a'); await neste_bilde(pg)
        chk(len(await ev('DNTTegn.selection()')) == 5, 'Ctrl+A velger strekene på synlige lag', len(await ev('DNTTegn.selection()')))
        # ukjent tast og planens taster gjør ingenting i 2D
        await pg.keyboard.press('Escape'); n0 = len((await Mo())['walls'])
        await pg.keyboard.press('w'); await pg.keyboard.press('k'); await neste_bilde(pg)
        chk(await ev('DNTTegn.mainView()') == 'd2' and (await ev('DNTTegn._d2()'))['tool'] == 'select', 'W og K bytter ikke verktøy eller visning i 2D')
        # PgUp/PgDn mellom tegningene, og zoomen huskes per tegning
        vA = (await ev('DNTTegn._d2()'))['view']
        dB = await R('addDrawing', {'name': 'Snitt'}); await R('add2d', {'dwg': dB, 'kind': 'line', 'a': P(0, 0), 'b': P(100000, 0)})
        await pg.keyboard.press('PageUp'); await neste_bilde(pg); st = await ev('DNTTegn._d2()')
        chk(st['cur'] == dB and st['view'] != vA and await ev('DNTTegn.selection()') == [], 'PgUp viser neste tegning, zoomet til den', st['cur'])
        await pg.keyboard.press('PageDown'); await neste_bilde(pg); st = await ev('DNTTegn._d2()')
        chk(st['cur'] == dA and st['view'] == vA, 'PgDn tilbake: samme zoom som før', (st['view'], vA))
        # V til planen og Y tilbake: planen og strekene blandes ikke
        await klikk(4500, 500); await pg.keyboard.press('v'); await neste_bilde(pg)
        chk(await ev('DNTTegn.mainView()') == 'plan' and await ev('DNTTegn.selection()') == [], 'V: til planen, 2D-valget tas bort')
        await pg.keyboard.press('Control+a'); await neste_bilde(pg)
        chk(all(i.startswith('v') for i in await ev('DNTTegn.selection()')), 'Ctrl+A i planen tar ikke strekene', await ev('DNTTegn.selection()'))
        await pg.keyboard.press('y'); await neste_bilde(pg); st = await ev('DNTTegn._d2()')
        chk(st['cur'] == dA and st['view'] == vA and await ev('DNTTegn.selection()') == [], 'Y tilbake: samme tegning og zoom, planvalget tas bort')
        # angre en ny tegning mens den vises: tilbake til en tegning som finnes
        await pg.select_option('#lvlSel', '__d2ny'); await neste_bilde(pg)
        chk(len((await Mo())['drawings']) == 3, 'Ny 2D-tegning fra lista øverst')
        await pg.keyboard.press('Control+z'); await neste_bilde(pg); st = await ev('DNTTegn._d2()')
        chk(st['cur'] in (dA, dB) and len((await Mo())['drawings']) == 2, 'angret ny tegning: en annen tegning vises', st['cur'])
        # lagpanelet: skjul og vis et lag, nytt lag blir gjeldende
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        if st['cur'] != dA: await pg.keyboard.press('PageDown'); await neste_bilde(pg)
        await pg.fill('#props [data-a=d2lnew]', 'Mål'); await pg.press('#props [data-a=d2lnew]', 'Enter'); await neste_bilde(pg)
        dwA = [d for d in (await Mo())['drawings'] if d['id'] == dA][0]
        chk('Mål' in dwA['layers'] and dwA['cur'] == 'Mål', 'nytt lag i panelet blir gjeldende lag', dwA['cur'])
        await pg.uncheck('#props [data-lon="0"]'); await neste_bilde(pg)
        chk([d for d in (await Mo())['drawings'] if d['id'] == dA][0]['layers']['0']['on'] == 0, 'avkrysning skjuler laget 0')
        await pg.keyboard.press('a'); await neste_bilde(pg); await pg.keyboard.press('a'); await neste_bilde(pg)
        chk(await ev('DNTTegn.mainView()') == 'd2', 'A og A igjen: tilbake til 2D fra arket')
        # --- rettelser etter gjennomgangen av trinn 2a ---
        await ev("DNTTegn.load({name:'2a-retting',walls:[],types:null})")
        dC = await R('addDrawing', {'name': 'C'}); dD = await R('addDrawing', {'name': 'D'})
        yc = await R('add2dMany', {'dwg': dC, 'els': [{'kind': 'line', 'a': P(0, 0), 'b': P(2000, 0), 'grp': 'z500'}, {'kind': 'line', 'a': P(0, 1000), 'b': P(2000, 1000), 'grp': 'z500'},
            {'kind': 'line', 'a': P(0, 2000), 'b': P(2000, 2000), 'ly': 'Hjelp'}]})
        yd = await R('add2d', {'dwg': dD, 'kind': 'line', 'a': P(0, 0), 'b': P(500, 0), 'grp': 'z500'})
        await ev('DNTTegn.mainView("d2")')
        if (await ev('DNTTegn._d2()'))['cur'] != dC: await pg.keyboard.press('PageDown')
        await pg.keyboard.press('f'); await neste_bilde(pg)
        await klikk(1000, 0)
        chk(set(await ev('DNTTegn.selection()')) == set(yc[:2]), 'gruppe med samme id i en annen tegning: bare strekene i tegningen som vises', await ev('DNTTegn.selection()'))
        # kopi: originalene står i ro mens musa flyttes, og panelet har ingen knapper
        await pg.keyboard.press('Control+m'); await klikk(0, 0)
        e2 = await S(0, -3000); await pg.mouse.move(e2['x'], e2['y'], steps=3); await neste_bilde(pg)
        L0 = [e for e in (await Mo())['draw2d'] if e['id'] == yc[0]][0]
        chk(L0['a'] == P(0, 0), 'Ctrl+M: originalen står i ro under kopieringen', L0['a'])
        chk(await pg.locator('#props button').count() == 0 and 'Fullfør' in await pg.inner_text('#props'), 'panelet har ingen knapper mens noe kopieres')
        # ny tegning fra lista midt i kopieringen: kopieringen avbrytes, ingen feil
        await pg.select_option('#lvlSel', '__d2ny'); await neste_bilde(pg)
        m = await Mo()
        chk(len(m['drawings']) == 3 and len(m['draw2d']) == 4 and not errs, 'Ny 2D-tegning midt i en kopiering: kopieringen avbrytes, tegningen lages', (len(m['drawings']), len(m['draw2d']), errs))
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        chk(len((await Mo())['drawings']) == 2 and all(e['a'] == P(0, 0) for e in (await Mo())['draw2d'] if e['id'] == yc[0]), 'Ctrl+Z tar bare den nye tegningen bort')
        # et lag som skjules, tar strekene bort fra valget
        if (await ev('DNTTegn._d2()'))['cur'] != dC: await pg.keyboard.press('PageDown'); await neste_bilde(pg)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Control+a'); await neste_bilde(pg)
        chk(yc[2] in await ev('DNTTegn.selection()'), 'Ctrl+A tar med laget Hjelp når det vises')
        await R('layer2d', {'dwg': dC, 'name': 'Hjelp', 'on': 0})
        chk(yc[2] not in await ev('DNTTegn.selection()'), 'skjult lag: strekene tas bort fra valget', await ev('DNTTegn.selection()'))
        chk(not errs, 'ingen feil på siden i 2D-visningen', errs)

        # --- målebenk: 20 000 streker ---
        await ev("DNTTegn.load({name:'Målebenk',walls:[],types:null})")
        dm = await R('addDrawing', {'name': 'Stor'})
        els = [{'kind': 'line', 'a': P(i * 10, (i % 200) * 50), 'b': P(i * 10 + 500, (i % 200) * 50)} for i in range(20000)]
        t = time.perf_counter(); ids = await R('add2dMany', {'dwg': dm, 'els': els}); t_add = time.perf_counter() - t
        chk(len(ids) == 20000 and len(set(ids)) == 20000, '20 000 streker med unike id-er')
        tid = await ev("""async ids=>{const T={},t=f=>{const s=performance.now();f();return Math.round(performance.now()-s)};
          T.flytt=t(()=>DNTTegn.run('moveSelection',{ids,dx:100,dy:0}));
          T.dreie=t(()=>DNTTegn.run('rotateSelection',{ids:ids.slice(0,5000),angle:90,pivot:{x:0,y:0}}));
          T.kopi=t(()=>DNTTegn.run('copy2d',{ids:ids.slice(0,5000),dx:0,dy:20000}));
          T.en=t(()=>DNTTegn.run('add2d',{dwg:DNTTegn.model().drawings[0].id,kind:'line',a:{x:0,y:0},b:{x:1,y:1}}));
          T.slett=t(()=>DNTTegn.run('delete',{ids:ids.slice(0,10000)}));
          T.angre=t(()=>DNTTegn.undo());
          T.ark=t(()=>DNTTegn.sheets());
          for(let i=0;i<40;i++)DNTTegn.run('update2d',{id:ids[i],a:{x:i,y:-5}});
          T.hist=DNTTegn._hist?DNTTegn._hist():null;
          T.mb=performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null;return T}""", ids)
        tid['add2dMany_ms'] = round(t_add * 1000)
        # visningen med 20 000 streker: musa over tegningen, og Ctrl+A og M med musa (tid per bilde)
        await ev('DNTTegn.mainView("d2")'); await pg.keyboard.press('f'); await neste_bilde(pg)
        t = time.perf_counter()
        for i in range(10): await pg.mouse.move(600 + i * 7, 400 + i * 3); await neste_bilde(pg)
        tid['sveve_bilde_ms'] = round((time.perf_counter() - t) * 100)
        await pg.keyboard.press('Control+a'); await neste_bilde(pg); await pg.keyboard.press('m'); await pg.mouse.click(600, 400); await neste_bilde(pg)
        t = time.perf_counter()
        for i in range(10): await pg.mouse.move(620 + i * 9, 420 + i * 4); await neste_bilde(pg)
        tid['flytt_bilde_ms'] = round((time.perf_counter() - t) * 100)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        print('     målebenk (ms, MB):', tid)
        if '--maal' in sys.argv:
            os.makedirs(OUT, exist_ok=True); json.dump(tid, open(os.path.join(OUT, '2d_maal.json'), 'w'), indent=1)
        # grensene fra planen: en kommando under omtrent 100 ms holder ikke på en vanlig PC i testen, så her kontrolleres det som må til for å bruke programmet
        chk(tid['ark'] < 5000, 'arket lages på under 5 s med 20 000 streker i modellen', tid['ark'])
        chk(tid['flytt'] < 3000 and tid['slett'] < 3000 and tid['en'] < 1500 and tid['angre'] < 3000, 'flytt, slett, én ny strek og angre på 20 000 streker under noen sekunder', tid)
        chk(tid['sveve_bilde_ms'] < 300 and tid['flytt_bilde_ms'] < 600, 'musa over og flytting med 20 000 streker gir nye bilder raskt nok', (tid['sveve_bilde_ms'], tid['flytt_bilde_ms']))
        chk(tid['mb'] is None or tid['mb'] < 1500, 'minnet etter 50 angresteg er under 1,5 GB', tid.get('mb'))

        chk(not errs, 'ingen feil på siden', errs)
        await b.close()
    print(f'\n{ok} OK, {fail} FAIL')
    sys.exit(1 if fail else 0)

asyncio.run(main())
