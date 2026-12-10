"""2D-tegninger, trinn 2b (10. desember 2026, docs/plan-2d-modul.md): tegneverktøyene L (linje i kjede, Tab polylinje), K firkant, C sirkel,
B bue (tre punkter, Tab med senter) og X tekst, skrevne mål, låst retning, Backspace, Enter, Esc, og snapping med skjæring og på streken.
Kjør fra repo-roten: python tests/test_2d_verktoy.py"""
import asyncio, os, sys, math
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
# klikk som ikke fester seg til noe, havner innenfor en skjermpiksel (rundet til 0,1 mm)
pq = lambda q, x, y, t=15: q is not None and near(q['x'], x, t) and near(q['y'], y, t)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        ev = pg.evaluate
        R = lambda c, a: ev('([c,a])=>DNTTegn.run(c,a)', [c, a])
        Mo = lambda: ev('DNTTegn.model()')
        St = lambda: ev('DNTTegn._d2()')
        await ev("DNTTegn.load({name:'2D verktøy',walls:[],types:null})")
        await ev("localStorage.setItem('dnttegn.snap',JSON.stringify({grid:0}))")
        dA = await R('addDrawing', {'name': 'Verktøy'})
        await pg.mouse.move(700, 450); await pg.keyboard.press('y'); await neste_bilde(pg)
        # en ramme så visningen får en målestokk der klikkene treffer godt
        await R('add2dMany', {'dwg': dA, 'els': [{'kind': 'line', 'a': P(-2000, -2000), 'b': P(20000, -2000)}, {'kind': 'line', 'a': P(-2000, 8000), 'b': P(20000, 8000)}]})
        await pg.keyboard.press('f'); await neste_bilde(pg)
        S = lambda x, y: ev('p=>DNTTegn._toS(p)', P(x, y))
        async def flytt(x, y):
            s = await S(x, y); await pg.mouse.move(s['x'], s['y']); await neste_bilde(pg)
        async def klikk(x, y):
            s = await S(x, y); await pg.mouse.move(s['x'], s['y']); await pg.mouse.click(s['x'], s['y']); await neste_bilde(pg)
        async def tast(*k):
            for x in k: await pg.keyboard.press(x)
            await neste_bilde(pg)
        async def skriv(t):
            await pg.keyboard.type(t); await pg.keyboard.press('Enter'); await neste_bilde(pg)
        nye = lambda m, n0: m['draw2d'][n0:]
        n0 = len((await Mo())['draw2d'])

        # --- L: linje i kjede ---
        await tast('l'); st = await St()
        chk(st['tool'] == 'd2line' and await ev('DNTTegn.mainView()') == 'd2', 'L gir linjeverktøyet i 2D', st)
        chk(await pg.locator('#tools [data-t=d2line]').is_visible() and await pg.locator('#tools [data-t=d2arc]').is_visible(), 'knappene for tegneverktøyene vises i paletten i 2D')
        await klikk(0, 0); await klikk(3000, 0); await klikk(3000, 2000)
        m = await Mo(); L = nye(m, n0)
        chk(len(L) == 2 and all(e['kind'] == 'line' for e in L) and L[0]['a'] == P(0, 0) and L[0]['b'] == P(3000, 0) and L[1]['b'] == P(3000, 2000), 'tre klikk gir to linjer i kjede', L)
        chk(all(e['ly'] == '0' for e in L), 'nye streker går på gjeldende lag', [e['ly'] for e in L])
        # skrevet lengde i retningen musa peker
        await flytt(3000, 3000); await pg.keyboard.type('1500'); await neste_bilde(pg)
        chk('1500' in (await St())['hud'], 'det skrevne tallet vises i linja nederst', (await St())['hud'])
        await tast('Enter'); L = nye(await Mo(), n0)
        chk(len(L) == 3 and L[2]['b'] == P(3000, 3500) or (len(L) == 3 and near(L[2]['b']['y'] - L[2]['a']['y'], 1500, 0.2)), 'skrevet 1500 og Enter gir linje 1500 mm mot musa', L[-1])
        # Backspace angrer siste linje i kjeden
        await tast('Backspace'); L = nye(await Mo(), n0)
        chk(len(L) == 2 and (await St())['draft'] == 3, 'Backspace tar bort siste linje, kjeden fortsetter fra punktet før', (len(L), (await St())['draft']))
        # piltast låser retningen
        await flytt(4200, 2300); await tast('ArrowLeft'); await pg.keyboard.type('1000'); await tast('Enter')
        L = nye(await Mo(), n0)
        chk(len(L) == 3 and L[2]['b'] == P(4000, 2000), 'piltast låser vannrett, skrevet 1000 gir 1000 mm rett øst', L[-1])
        await tast('Enter'); st = await St()
        chk(st['draft'] == 0 and st['tool'] == 'd2line', 'Enter avslutter kjeden og beholder verktøyet', st)
        # Ctrl+Z etter kjeden angrer siste linje som vanlig
        await tast('Control+z'); chk(len(nye(await Mo(), n0)) == 2, 'Ctrl+Z etter kjeden angrer siste linje')
        await tast('Control+y'); chk(len(nye(await Mo(), n0)) == 3, 'Ctrl+Y gjør den igjen')
        # høyreklikk avslutter
        await klikk(0, 4000); await klikk(1000, 4000); s = await S(2000, 4000); await pg.mouse.click(s['x'], s['y'], button='right'); await neste_bilde(pg)
        chk((await St())['draft'] == 0 and len(nye(await Mo(), n0)) == 4, 'høyreklikk avslutter kjeden', (await St())['draft'])
        n1 = len((await Mo())['draw2d'])

        # --- snapping: endepunkt, skjæring, på streken ---
        await flytt(3000 + 30, 30); hv = (await St())['hv']
        chk(hv and hv['kind'] == 'pkt' and hv['p'] == P(3000, 0), 'musa nær et endepunkt fester seg til det', hv)
        await flytt(1500 + 20, 2); hv = (await St())['hv']
        chk(hv and hv['kind'] == 'midt' and hv['p'] == P(1500, 0), 'midtpunkt på en linje', hv)
        await R('add2dMany', {'dwg': dA, 'els': [{'kind': 'line', 'a': P(6000, 0), 'b': P(9000, 3000)}, {'kind': 'line', 'a': P(6000, 2000), 'b': P(9000, -1000)}]})
        await flytt(7000 + 25, 1000 - 10); hv = (await St())['hv']
        chk(hv and hv['kind'] == 'skjaer' and near(hv['p']['x'], 7000) and near(hv['p']['y'], 1000), 'skjæringen mellom to linjer', hv)
        await flytt(6500 + 15, 500 - 15); hv = (await St())['hv']
        chk(hv and hv['kind'] in ('paa', 'midt'), 'nær en linje (ikke endepunkt) fester seg på streken', hv)
        await flytt(6300 + 10, 300 - 10); hv = (await St())['hv']
        chk(hv and hv['kind'] == 'paa' and near(hv['p']['x'], hv['p']['y'] + 6000, 1), 'på streken: punktet ligger på linjen', hv)
        n1 = len((await Mo())['draw2d'])

        # --- Tab: polylinje ---
        await tast('Tab'); chk((await St())['pline'] == 1, 'Tab bytter til polylinje')
        await klikk(10000, 0); await klikk(12000, 0); await klikk(12000, 2000); await klikk(10000, 0)
        E = nye(await Mo(), n1)
        chk(len(E) == 1 and E[0]['kind'] == 'pline' and E[0].get('closed') and len(E[0]['pts']) == 3, 'klikk på første punkt lukker polylinjen', E)
        await klikk(10000, 4000); await klikk(11000, 4000); await klikk(11000, 5000); await tast('Enter')
        E = nye(await Mo(), n1)
        chk(len(E) == 2 and E[1]['kind'] == 'pline' and not E[1].get('closed') and len(E[1]['pts']) == 3, 'Enter lagrer polylinjen åpen', E[-1])
        await klikk(13000, 4000); await klikk(14000, 4000); await tast('Backspace'); chk((await St())['draft'] == 1, 'Backspace tar bort siste punkt i polylinjen')
        await tast('Escape'); chk((await St())['draft'] == 0 and len(nye(await Mo(), n1)) == 2, 'Esc med ett punkt lager ingenting')
        await tast('Tab'); chk((await St())['pline'] == 0, 'Tab igjen gir linjer')
        n1 = len((await Mo())['draw2d'])

        # --- K: firkant ---
        await tast('k'); chk((await St())['tool'] == 'd2rect', 'K gir firkant')
        await klikk(0, 6000); await flytt(500, 7000); await pg.keyboard.type('1200;900'); await tast('Enter')
        E = nye(await Mo(), n1)
        chk(len(E) == 1 and E[0]['kind'] == 'pline' and E[0]['closed'] and sorted(round(q['x'] - E[0]['pts'][0]['x']) for q in E[0]['pts']) == [0, 0, 1200, 1200] and sorted(round(q['y'] - E[0]['pts'][0]['y']) for q in E[0]['pts']) == [0, 0, 900, 900] and pq(E[0]['pts'][0], 0, 6000), 'skrevet 1200;900 gir firkant 1200 x 900 mot musa', E)
        await klikk(2000, 6000); await klikk(2500, 6000)
        chk(len(nye(await Mo(), n1)) == 1 and (await St())['draft'] == 1, 'firkant uten høyde lages ikke')
        await klikk(3000, 7000); chk(len(nye(await Mo(), n1)) == 2, 'to klikk gir firkant')
        n1 = len((await Mo())['draw2d'])

        # --- C: sirkel ---
        await tast('c'); await klikk(16000, 6000); await pg.keyboard.type('750'); await tast('Enter')
        E = nye(await Mo(), n1)
        chk(len(E) == 1 and E[0]['kind'] == 'circle' and pq(E[0], 16000, 6000) and E[0]['r'] == 750, 'C, klikk og 750 Enter gir sirkel med radius 750', E)
        await klikk(18000, 6000); await klikk(19000, 6000)
        E = nye(await Mo(), n1); chk(len(E) == 2 and near(E[1]['r'], 1000, 15), 'to klikk gir sirkel med radius til punktet', E[-1])
        c0 = E[0]; await flytt(c0['x'] + 750 + 20, c0['y'] + 10); hv = (await St())['hv']
        chk(hv and hv['kind'] == 'kvadrant' and pq(hv['p'], c0['x'] + 750, c0['y'], 0.2), 'kvadranten på sirkelen', hv)
        n1 = len((await Mo())['draw2d'])

        # --- B: bue gjennom tre punkter ---
        await tast('b'); await klikk(14000, 0); await klikk(16000, 0); await klikk(15000, 1000)
        E = nye(await Mo(), n1)
        chk(len(E) == 1 and E[0]['kind'] == 'arc' and near(E[0]['x'], 15000, 5) and near(E[0]['y'], 0, 5) and near(E[0]['r'], 1000, 5) and near(abs(E[0]['sw']), 180, 1), 'bue gjennom tre punkter', E)
        await klikk(14000, 3000); await klikk(16000, 3000); await klikk(15000, 3000)
        chk(len(nye(await Mo(), n1)) == 1, 'tre punkter på en linje gir ingen bue')
        await tast('Escape')
        await tast('Tab'); chk((await St())['arcC'] == 1, 'Tab gir bue med senter')
        await klikk(18000, 0); await klikk(19000, 0); await pg.keyboard.type('90'); await tast('Enter')
        E = nye(await Mo(), n1)
        chk(len(E) == 2 and E[1]['kind'] == 'arc' and pq(E[1], 18000, 0) and near(E[1]['r'], 1000, 15) and near(E[1]['ang'], 0, 1.5) and near(E[1]['sw'], 90), 'senter, start og 90 Enter gir kvart bue', E[-1])
        await tast('Tab'); n1 = len((await Mo())['draw2d'])

        # --- X: tekst ---
        await tast('x'); await klikk(0, -1000)
        chk(await pg.locator('#txEd').is_visible(), 'X og klikk åpner tekstvinduet')
        await pg.keyboard.type('Bod'); await tast('Enter')
        E = nye(await Mo(), n1)
        chk(len(E) == 1 and E[0]['kind'] == 'text' and E[0]['s'] == 'Bod' and pq(E[0], 0, -1000), 'teksten lagres der du klikket', E)
        await klikk(3000, -1000); await tast('Escape')
        chk(len(nye(await Mo(), n1)) == 1, 'Esc i tekstvinduet lager ingen tekst')

        # --- panelet og laget ---
        await R('layer2d', {'dwg': dA, 'name': 'Ny'}); await R('updateDrawing', {'id': dA, 'cur': 'Ny'})
        await tast('l'); n1 = len((await Mo())['draw2d']); await klikk(0, -1500); await klikk(1000, -1500); await tast('Enter')
        E = nye(await Mo(), n1); chk(len(E) == 1 and E[0]['ly'] == 'Ny', 'streken går på laget som er gjeldende', E)
        chk(await pg.locator('#props select[data-f=cur]').count() == 1, 'panelet viser laget for nye streker')
        # Mellomrom går til Velg, og V til planen midt i en kjede lager ingenting mer
        await klikk(0, -1800); await tast(' '); st = await St()
        chk(st['tool'] == 'select' and st['draft'] == 0 and len(nye(await Mo(), n1)) == 1, 'Mellomrom avslutter og går til Velg', st)
        # --- rettelser etter gjennomgangen ---
        # polylinje lagres når verktøyet byttes (som med Enter)
        await tast('l', 'Tab'); n2 = len((await Mo())['draw2d'])
        await klikk(0, -3000); await klikk(1000, -3000); await klikk(1000, -2500); await tast('k')
        E = nye(await Mo(), n2)
        chk(len(E) == 1 and E[0]['kind'] == 'pline' and len(E[0]['pts']) == 3 and (await St())['tool'] == 'd2rect', 'bytte verktøy midt i polylinjen lagrer den', E)
        # tynn firkant: andre hjørne festes ikke til rett vinkel fra første
        n2 = len((await Mo())['draw2d']); await klikk(4000, -4000); await klikk(6400, -3900)
        E = nye(await Mo(), n2)
        chk(len(E) == 1 and E[0]['kind'] == 'pline' and 80 < abs(E[0]['pts'][2]['y'] - E[0]['pts'][0]['y']) < 120, 'firkant 2400 x 100 med to klikk', E)
        # gjør om og Delete midt i en linjekjede
        await tast('l', 'Tab'); chk((await St())['pline'] == 0, 'tilbake til linjer')
        n2 = len((await Mo())['draw2d']); await klikk(8000, -3000); await klikk(9000, -3000); await klikk(9000, -2000)
        await tast('Backspace'); await tast('Control+y')
        chk(len(nye(await Mo(), n2)) == 1, 'Ctrl+Y midt i kjeden gjør ikke om (kjeden og angre holdes i takt)')
        await ev('DNTTegn.select(DNTTegn.model().draw2d[0].id)'); await neste_bilde(pg)
        chk(len(await ev('DNTTegn.selection()')) == 1 and (await St())['draft'] == 2, 'en strek er valgt mens kjeden pågår')
        nb = len((await Mo())['draw2d']); await tast('Delete')
        chk(len((await Mo())['draw2d']) == nb, 'Delete sletter ikke noe midt i kjeden')
        await pg.click('#bUndo'); await neste_bilde(pg)
        chk(len(nye(await Mo(), n2)) == 0 and (await St())['draft'] == 1, 'Angre-knappen midt i kjeden tar bort siste linje som Backspace', (len(nye(await Mo(), n2)), (await St())['draft']))
        await tast('Escape')
        # slak bue: endepunktene treffer punktene
        await tast('b'); n2 = len((await Mo())['draw2d'])
        await R('add2dMany', {'dwg': dA, 'els': [{'kind': 'line', 'a': P(0, 9000), 'b': P(-1000, 9000)}, {'kind': 'line', 'a': P(10000, 9000), 'b': P(11000, 9000)}]})
        await pg.keyboard.press('f'); await neste_bilde(pg)
        n2 = len((await Mo())['draw2d'])
        await klikk(0, 9000); await klikk(10000, 9000)
        g = await ev("p=>DNTTegn._toS(p)", P(5000, 9300)); await pg.mouse.click(g['x'], g['y']); await neste_bilde(pg)
        E = nye(await Mo(), n2)
        if E and E[0]['kind'] == 'arc':
            a = E[0]; e0 = (a['x'] + a['r'] * math.cos(math.radians(a['ang'])), a['y'] + a['r'] * math.sin(math.radians(a['ang'])))
            e1 = (a['x'] + a['r'] * math.cos(math.radians(a['ang'] + a['sw'])), a['y'] + a['r'] * math.sin(math.radians(a['ang'] + a['sw'])))
            d0 = min(math.dist(e0, (0, 9000)), math.dist(e1, (0, 9000))); d1 = min(math.dist(e0, (10000, 9000)), math.dist(e1, (10000, 9000)))
            chk(d0 < 0.2 and d1 < 0.2, f'slak bue: endepunktene treffer linjene ({d0:.3f}, {d1:.3f} mm, r {a["r"]})')
        else: chk(False, 'slak bue lages', E)
        # på streken på en polylinje med bulge: punktet ligger på den ekte buen
        q = await ev("()=>{const e={kind:'pline',pts:[{x:0,y:0,bu:1},{x:10000,y:0}]};return d2On({x:5000,y:-4990},e)}")
        chk(q and abs(math.dist((q['x'], q['y']), (5000, 0)) - 5000) < 0.01, 'på streken på en bulge ligger på buen, ikke på korden', q)
        # --- snapping som i planen: treff, hjelpelinjer, vinkelrett ---
        await tast('Escape', 'Escape')
        await R('delete', {'ids': [e['id'] for e in (await Mo())['draw2d']]})
        await R('add2dMany', {'dwg': dA, 'els': [{'kind': 'line', 'a': P(0, 0), 'b': P(4000, 0)}, {'kind': 'line', 'a': P(6000, -2000), 'b': P(6000, 2000)},
            {'kind': 'line', 'a': P(8000, 3000), 'b': P(9000, 3000)}, {'kind': 'line', 'a': P(10000, -3000), 'b': P(14000, -1000)}, {'kind': 'line', 'a': P(-1000, -4000), 'b': P(-1000, 4000)}]})
        await pg.keyboard.press('f'); await neste_bilde(pg)
        await tast('l'); await klikk(2000, 1500)
        await flytt(6000 + 15, 1500 + 8); hv = (await St())['hv']
        chk(hv and hv['kind'] == 'treff' and pq(hv['p'], 6000, 1500, 0.2), 'vannrett fra forrige punkt: der linjen treffer en strek', hv)
        await flytt(8000 + 20, 1500 + 10); hv = (await St())['hv']
        chk(hv and hv['kind'] == 'linje' and pq(hv['p'], 8000, 1500, 0.2) and hv.get('p'), 'hjelpelinje: vannrett fra forrige punkt, på linje med et endepunkt', hv)
        await flytt(3000 + 30, 3000 + 20); hv = (await St())['hv']
        chk(hv and hv['kind'] == 'linje' and hv['p']['y'] == 3000 and near(hv['p']['x'], 3030, 15), 'hjelpelinje i y: på linje med endepunktet (8000, 3000)', hv)
        await tast('Escape'); await klikk(11000, 1000)
        await flytt(12400 + 20, -1800 + 10); hv = (await St())['hv']
        chk(hv and hv['kind'] == 'vinkelrett' and pq(hv['p'], 12400, -1800, 0.5), 'vinkelrett fra forrige punkt ned på en skrå linje', hv)
        await klikk(12400 + 20, -1800 + 10)
        E = (await Mo())['draw2d'][-1]
        chk(E['kind'] == 'line' and pq(E['b'], 12400, -1800, 0.5), 'linjen ender vinkelrett på den skrå linjen', E)
        await tast('Escape')
        # hele mm når du zoomer inn
        s0 = await S(2000, 1500)
        for _ in range(14): await pg.mouse.wheel(0, -300)
        await neste_bilde(pg)
        chk(await ev('d2Step()') == 1, 'zoomet inn: punktene rundes til hele mm', await ev('d2Step()'))
        await pg.keyboard.press('f'); await neste_bilde(pg)
        chk(await ev('d2Step()') in (5, 10), 'zoomet ut: 5 eller 10 mm', await ev('d2Step()'))
        # målet i mm ved musa mens du tegner
        await tast('l'); await klikk(-500, -3000); await flytt(1500, -3000)
        chk('2 000 mm' in (await St())['hud'].replace('\xa0', ' '), 'lengden i mm vises mens du tegner', (await St())['hud'])
        await tast('Escape')

        # --- fyll med farge og kantlinje ---
        await tast('k'); await pg.select_option('#d2nF', 'solid'); await neste_bilde(pg)
        chk(await pg.locator('#d2nC').count() == 1 and await pg.locator('#d2nE').is_checked(), 'Fyll i panelet gir fargevelger og Kantlinje')
        await ev("()=>{const c=document.querySelector('#d2nC');c.value='#3366cc';c.dispatchEvent(new Event('change'))}"); await neste_bilde(pg)
        await pg.click('#d2nE'); await neste_bilde(pg)
        n2 = len((await Mo())['draw2d']); await klikk(6500, -1500); await klikk(8500, -500)
        E = nye(await Mo(), n2)
        chk(len(E) == 1 and E[0].get('fill') == 'solid' and E[0].get('fc') == '#3366cc' and E[0].get('edge') == 0, 'firkant med dekkende blått fyll uten kantlinje', E)
        runs = await ev("d2Paths(dwgCur()).runs.filter(r=>r.e).length")
        chk(runs == 1, 'figuren med fyll tegnes for seg, i rekkefølge', runs)
        rid = E[0]['id']
        await tast(' '); await klikk(7500, -1000)
        chk(await ev('DNTTegn.selection()') == [rid], 'klikk inne i en figur med fyll velger den')
        chk(await pg.locator('#d2eF').count() == 1, 'panelet for den valgte figuren har Fyll')
        await pg.select_option('#d2eF', 'hatch'); await neste_bilde(pg)
        f = [e for e in (await Mo())['draw2d'] if e['id'] == rid][0]
        chk(f.get('fill') == 'hatch', 'Fyll i panelet endrer til skravur', f)
        await pg.select_option('#d2eF', ''); await neste_bilde(pg)
        f = [e for e in (await Mo())['draw2d'] if e['id'] == rid][0]
        chk('fill' not in f and 'edge' not in f, 'Ingen tar bort fyll og kantlinjevalget', f)
        await tast('Control+z', 'Control+z'); await neste_bilde(pg)
        f = [e for e in (await Mo())['draw2d'] if e['id'] == rid][0]
        chk(f.get('fill') == 'solid', 'angre gir fyllet tilbake', f)
        # API
        async def feil(c, a):
            try: await R(c, a); return None
            except Exception as e: return str(e)
        chk('lukket' in (await feil('add2d', {'dwg': dA, 'kind': 'pline', 'pts': [P(0, 0), P(100, 0), P(100, 100)], 'fill': 'solid'}) or ''), 'fyll på en åpen polylinje avvises')
        chk('Kantlinjen' in (await feil('add2d', {'dwg': dA, 'kind': 'circle', 'x': 0, 'y': 0, 'r': 100, 'edge': False}) or ''), 'edge false uten fyll avvises')
        chk('#rrggbb' in (await feil('add2d', {'dwg': dA, 'kind': 'circle', 'x': 0, 'y': 0, 'r': 100, 'fill': 'solid', 'fc': 'blå'}) or ''), 'fc som ikke er en farge avvises')
        pl = await R('add2d', {'dwg': dA, 'kind': 'pline', 'closed': True, 'pts': [P(15000, 4000), P(16000, 4000), P(16000, 5000)], 'fill': 'hatch'})
        await R('update2d', {'id': pl, 'closed': False}); f = [e for e in (await Mo())['draw2d'] if e['id'] == pl][0]
        chk('fill' not in f, 'polylinje som åpnes, mister fyllet', f)

        # --- merknad med pil ---
        await tast('s'); chk((await St())['tool'] == 'd2note', 'S gir merknad i 2D')
        n2 = len((await Mo())['draw2d']); await klikk(4000, -3500); await klikk(5500, -2500)
        chk(await pg.locator('#txEd').is_visible(), 'andre klikk åpner tekstvinduet')
        await pg.keyboard.type('Ny bjelke'); await tast('Enter')
        E = nye(await Mo(), n2)
        chk(len(E) == 1 and E[0]['kind'] == 'note' and E[0]['s'] == 'Ny bjelke' and pq(E[0]['a'], 4000, -3500) and pq(E[0]['b'], 5500, -2500), 'merknaden lagres med pil og tekst', E)
        nid = E[0]['id']
        cp = await R('copy2d', {'ids': [nid], 'dx': 1000, 'dy': 0}); m = await Mo(); c2 = [e for e in m['draw2d'] if e['id'] == cp[0]][0]
        chk(c2['kind'] == 'note' and near(c2['a']['x'], E[0]['a']['x'] + 1000) and c2['s'] == 'Ny bjelke', 'merknaden kan kopieres', c2)
        await tast(' '); s5 = await S(E[0]['a']['x'] + (E[0]['b']['x'] - E[0]['a']['x']) / 2, E[0]['a']['y'] + (E[0]['b']['y'] - E[0]['a']['y']) / 2); await pg.mouse.click(s5['x'], s5['y']); await neste_bilde(pg)
        chk(await ev('DNTTegn.selection()') == [nid] and await pg.locator('#props textarea[data-f=s]').count() == 1, 'klikk på pilen velger merknaden, med teksten i panelet')
        # lagre og åpne: merknad og fyll blir med
        m = await Mo(); await ev('m=>DNTTegn.load(m)', m); m2 = await Mo()
        k2 = {e['id']: e for e in m2['draw2d']}
        chk(k2.get(nid, {}).get('kind') == 'note' and k2.get(rid, {}).get('fill') == 'solid' and k2.get(rid, {}).get('fc') == '#3366cc', 'merknad og fyll blir med når fila åpnes igjen')
        # --- rettelser etter andre gjennomgang ---
        # det som ligger under en dekkende figur, velges ikke der figuren dekker
        await R('delete', {'ids': [e['id'] for e in (await Mo())['draw2d']]})
        ids = await R('add2dMany', {'dwg': dA, 'els': [{'kind': 'line', 'a': P(0, 0), 'b': P(4000, 0)}, {'kind': 'text', 'x': 500, 'y': 200, 's': 'Under', 'h': 200},
            {'kind': 'note', 'a': P(3000, 300), 'b': P(3500, 600), 's': 'Pil under', 'h': 200},
            {'kind': 'pline', 'closed': True, 'pts': [P(-500, -1000), P(4500, -1000), P(4500, 1000), P(-500, 1000)], 'fill': 'solid'},
            {'kind': 'note', 'a': P(6000, 3000), 'b': P(5000, 3000), 's': 'En lang tekst til venstre', 'h': 300}]})
        await pg.keyboard.press('f'); await neste_bilde(pg)
        await tast(' '); await klikk(2000, 0)
        chk(await ev('DNTTegn.selection()') == [ids[3]], 'klikk på en strek under en dekkende figur velger figuren', (await ev('DNTTegn.selection()'), ids))
        rs = await ev("d2Paths(dwgCur()).runs.map(r=>r.e?'fyll':'strek:'+r.texts.length)")
        chk(rs[:2] == ['strek:2', 'fyll'], 'tekst og merknad under fyllet tegnes før fyllet', rs)
        # F tar med teksten i merknaden (teksten står til venstre for b)
        tl = await ev("()=>{const t=d2TextBox(d2NoteTxt(DNTTegn.model().draw2d.find(e=>e.s==='En lang tekst til venstre')));return Math.min(...t.map(q=>q.x))}")
        sx = (await S(tl, 3000))['x']; cvx = 0
        chk(sx >= cvx - 1, 'F viser hele teksten i merknaden', (sx, cvx))
        # vindusvalg med kryssing over bare teksten i merknaden
        a1 = await S(4400, 3250); a2 = await S(4200, 2850)
        await pg.mouse.move(a1['x'], a1['y']); await pg.mouse.down(); await pg.mouse.move(a2['x'], a2['y'], steps=4); await pg.mouse.up(); await neste_bilde(pg)
        chk(ids[4] in await ev('DNTTegn.selection()'), 'kryssende vindus­valg over teksten velger merknaden', await ev('DNTTegn.selection()'))
        # skravur: tettere i små figurer
        sp = await ev("[d2HatchSp({kind:'circle',x:0,y:0,r:40,hs:5}),d2HatchSp({kind:'pline',closed:1,pts:[{x:0,y:0},{x:500000,y:0},{x:500000,y:500000}],hs:5})]")
        chk(sp[0] == 5 and sp[1] > 5, f'skravur: valgt avstand, glissere bare i svært store figurer: {sp}')
        # rett vinkel fra forrige punkt treffer buen i en polylinje
        await R('add2d', {'dwg': dA, 'kind': 'pline', 'pts': [{'x': 7000, 'y': -1000, 'bu': 0.4142136}, P(9000, 1000)]})
        await tast('Escape', 'f', 'l'); await klikk(5800, -800)
        g = await ev("()=>{const B=d2Bulge({x:7000,y:-1000},{x:9000,y:1000},0.4142136);return B}")
        # vannrett fra (5800,-800): skjæring med buen
        import math as _m
        cx, cy, rr = g['c']['x'], g['c']['y'], g['r']; dy = -800 - cy; xs = [cx - _m.sqrt(rr * rr - dy * dy), cx + _m.sqrt(rr * rr - dy * dy)]
        xh = [x for x in xs if 7000 - 1 <= x <= 9000 + 1]
        if xh:
            await flytt(xh[0] + 10, -800 + 5); hv = (await St())['hv']
            chk(hv and hv['kind'] == 'treff' and pq(hv['p'], xh[0], -800, 0.5), 'vannrett fra forrige punkt treffer buen i en polylinje', (hv, xh))
        else: chk(False, 'testoppsettet for buen', xs)
        await tast('Escape')
        # --- skravur: lik avstand på skjermen, eller valgt avstand i mm ---
        await R('delete', {'ids': [e['id'] for e in (await Mo())['draw2d']]})
        await R('add2dMany', {'dwg': dA, 'els': [{'kind': 'line', 'a': P(-2000, -2000), 'b': P(20000, -2000)}, {'kind': 'line', 'a': P(-2000, 8000), 'b': P(20000, 8000)}]})
        await tast('Escape', 'f')
        hc = await R('add2d', {'dwg': dA, 'kind': 'circle', 'x': 3000, 'y': 3000, 'r': 2000, 'fill': 'hatch'})
        sc = lambda: ev("(()=>{const a=DNTTegn._toS({x:0,y:0}),b=DNTTegn._toS({x:1000,y:0});return (b.x-a.x)/1000})()")
        px1 = await ev(f"d2HatchSp(d2Find('{hc}'))") * await sc()
        c0 = await S(3000, 3000); await pg.mouse.move(c0['x'], c0['y']); await pg.mouse.wheel(0, -400); await neste_bilde(pg)
        px2 = await ev(f"d2HatchSp(d2Find('{hc}'))") * await sc(); await tast('f')
        chk(abs(px1 - 12) < 0.01 and abs(px2 - 12) < 0.01, 'skravuren har lik avstand på skjermen uansett zoom', (px1, px2))
        await R('update2d', {'id': hc, 'hs': 200})
        e = await ev(f"d2Find('{hc}')")
        chk(e.get('hs') == 200 and await ev(f"d2HatchSp(d2Find('{hc}'))") == 200, 'valgt avstand i skravuren (hs 200 mm)', e)
        await R('update2d', {'id': hc, 'fill': ''}); e = await ev(f"d2Find('{hc}')")
        chk('hs' not in e, 'hs fjernes når fyllet fjernes', e)
        chk('minst 1' in (await feil('add2d', {'dwg': dA, 'kind': 'circle', 'x': 0, 'y': 0, 'r': 100, 'fill': 'hatch', 'hs': 0.5}) or ''), 'hs under 1 mm avvises')
        # feltet Avstand i panelet for verktøyet
        await tast('c'); await ev("document.querySelector('#d2nF').value='hatch';document.querySelector('#d2nF').dispatchEvent(new Event('change'))"); await neste_bilde(pg)
        hi = pg.locator('#d2nH'); chk(await hi.count() == 1, 'feltet Avstand vises for skravur')
        await hi.fill('150'); await hi.press('Enter'); await neste_bilde(pg)
        await klikk(10000, 3000); await klikk(11000, 3000)
        e = (await Mo())['draw2d'][-1]
        chk(e['kind'] == 'circle' and e.get('fill') == 'hatch' and e.get('hs') == 150, 'ny sirkel får skravur med 150 mm', e)
        await ev("document.querySelector('#d2nF').value='';document.querySelector('#d2nF').dispatchEvent(new Event('change'))"); await tast('Escape', ' ')
        # --- snapmarkøren: firkant på punkt, også i 2D ---
        await tast('l'); await flytt(3000 + 30, 5000 + 30)
        hv = (await St())['hv']; chk(hv and hv['kind'] == 'kvadrant', 'snapper til toppen av sirkelen (kvadrant)', hv)
        await tast('Escape', ' ')
        # --- grep: dra endene og nodene ---
        ln = await R('add2d', {'dwg': dA, 'kind': 'line', 'a': P(8000, 0), 'b': P(12000, 0)})
        pl = await R('add2d', {'dwg': dA, 'kind': 'pline', 'pts': [P(8000, 2000), P(10000, 2000), P(10000, 4000)]})
        await ev(f"DNTTegn.select(['{ln}'])"); await neste_bilde(pg)
        g = await ev(f"d2Grips(d2Find('{ln}')).map(q=>q.k)")
        chk(g == ['a', 'b'], 'grep på endene av den valgte linjen', g)
        a = await S(12000, 0); t = await S(10000, 4000 + 40)
        await pg.mouse.move(a['x'], a['y']); await pg.mouse.down(); await pg.mouse.move(t['x'], t['y'], steps=5); await neste_bilde(pg)
        await pg.mouse.up(); await neste_bilde(pg)
        e = await ev(f"d2Find('{ln}')")
        chk(pq(e['b'], 10000, 4000, 0.5) and pq(e['a'], 8000, 0, 0.1), 'enden snapper til punktet i polylinjen', e)
        await tast('Control+z'); e = await ev(f"d2Find('{ln}')")
        chk(pq(e['b'], 12000, 0, 0.1), 'ett angresteg', e)
        # node midt i polylinjen
        await ev(f"DNTTegn.select(['{pl}'])"); await neste_bilde(pg)
        a = await S(10000, 2000); t = await S(11000, 2000)
        await pg.mouse.move(a['x'], a['y']); await pg.mouse.down(); await pg.mouse.move(t['x'], t['y'], steps=5); await pg.mouse.up(); await neste_bilde(pg)
        e = await ev(f"d2Find('{pl}')")
        chk(pq(e['pts'][1], 11000, 2000, 1) and pq(e['pts'][0], 8000, 2000, 0.1), 'noden i polylinjen flyttes', e['pts'])
        # Esc avbryter dra
        a = await S(8000, 2000); t = await S(7000, 1000)
        await pg.mouse.move(a['x'], a['y']); await pg.mouse.down(); await pg.mouse.move(t['x'], t['y'], steps=5); await tast('Escape'); await pg.mouse.up(); await neste_bilde(pg)
        e = await ev(f"d2Find('{pl}')"); chk(pq(e['pts'][0], 8000, 2000, 0.1), 'Esc avbryter dra i grepet', e['pts'])
        # radius i sirkelen
        await ev(f"DNTTegn.select(['{hc}'])"); await neste_bilde(pg)
        a = await S(5000, 3000); t = await S(5500, 3000)
        await pg.mouse.move(a['x'], a['y']); await pg.mouse.down(); await pg.mouse.move(t['x'], t['y'], steps=5); await pg.mouse.up(); await neste_bilde(pg)
        e = await ev(f"d2Find('{hc}')"); chk(abs(e['r'] - 2500) < 1 and e['x'] == 3000, 'grep på sirkelen endrer radius', e)
        # bue: slutten flyttes, radius beholdes
        ar = await R('add2d', {'dwg': dA, 'kind': 'arc', 'x': 15000, 'y': 3000, 'r': 1000, 'ang': 0, 'sw': 90})
        args = await ev(f"d2GripArgs(d2Find('{ar}'),'e',{{x:14000,y:3000}})"); chk(abs(args['sw'] - 180) < 1e-6, 'bue: slutten dras til 180°', args)
        args = await ev(f"d2GripArgs(d2Find('{ar}'),'s',{{x:15000,y:2000}})"); chk(abs(args['ang'] - 270) < 1e-6 and abs(args['sw'] - 180) < 1e-6, 'bue: starten dras til 270°', args)
        await ev("DNTTegn.select([])")
        # --- linjeskift i tekst og merknad ---
        tx = await R('add2d', {'dwg': dA, 'kind': 'text', 'x': 1000, 'y': 6000, 's': 'Linje 1\r\nLinje to', 'h': 200})
        e = await ev(f"d2Find('{tx}')"); chk(e['s'] == 'Linje 1\nLinje to', 'linjeskift lagres som \\n', e['s'])
        bx = await ev(f"(()=>{{const b=d2TextBox(d2Find('{tx}'));return [Math.min(...b.map(q=>q.y)),Math.max(...b.map(q=>q.y))]}})()")
        chk(abs(bx[0] - (6000 - 280)) < 1 and abs(bx[1] - 6200) < 1, 'boksen rundt teksten har begge linjene', bx)
        # dobbeltklikk med Velg retter teksten, Shift+Enter gir ny linje
        await tast(' '); s0 = await S(1300, 6100)
        await pg.mouse.dblclick(s0['x'], s0['y']); await neste_bilde(pg)
        ta = pg.locator('#txEd textarea'); chk(await ta.count() == 1, 'tekstvinduet har felt med flere linjer')
        await ta.press('Control+End'); await ta.press('Shift+Enter'); await pg.keyboard.type('Linje 3'); await ta.press('Enter'); await neste_bilde(pg)
        e = await ev(f"d2Find('{tx}')"); chk(e['s'] == 'Linje 1\nLinje to\nLinje 3', 'Shift+Enter gir ny linje, Enter lagrer', e['s'])
        nt = await R('add2d', {'dwg': dA, 'kind': 'note', 'a': P(3000, 7000), 'b': P(4000, 7500), 's': 'A\nB\nC', 'h': 200})
        t = await ev(f"d2NoteTxt(d2Find('{nt}'))"); chk(abs(t['y'] - (7500 - 80 + 280)) < 0.5, 'merknad med tre linjer står midt på punktet', t)
        # på arket: én tekst per linje
        its = await ev("(()=>{const D=mkDraw();D.text([0,0],'a\\nb',2.5);return D.L.map(i=>[i.s,i.p[0],i.p[1]])})()")
        chk(its == [['a', 0, 0], ['b', 0, -3.5]], 'arket: linjene står 1,4 × høyden under hverandre', its)
        # ingen tegning: verktøyet sier fra
        chk(not errs, 'ingen feil på siden', errs)
        await b.close()
    print(f'\n{ok} OK, {fail} FAIL'); sys.exit(1 if fail else 0)

asyncio.run(main())
