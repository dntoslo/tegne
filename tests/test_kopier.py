"""Kopier inventar, dører og vinduer (copyElements, Ctrl+M i planen, Ctrl ved basispunktet i Flytt, Kopier-knappen i panelet).
Kopien flyttes med musa eller skrevet avstand, dører og vinduer settes i nærmeste vegg, Esc og null avstand avbryter,
vegger kopieres ikke, og én kopiering er ett angresteg."""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c, m): print(('OK   ' if c else 'FAIL ') + m)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1400, 'height': 860})
        errs = []; pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        ev = pg.evaluate
        Mo = lambda: ev('DNTTegn.model()')
        R = lambda c, a: ev('([c,a])=>DNTTegn.run(c,a)', [c, a])
        S = lambda x, y: ev('p=>DNTTegn._toS(p)', {'x': x, 'y': y})
        hud = lambda: ev("document.querySelector('#hud').textContent")
        sel = lambda: ev('DNTTegn.selection()')
        async def move(x, y):
            s = await S(x, y); await pg.mouse.move(s['x'], s['y'], steps=4); await neste_bilde(pg)
        async def click(x, y, mod=None):
            s = await S(x, y); await pg.mouse.move(s['x'], s['y'], steps=3)
            if mod: await pg.keyboard.down(mod)
            await pg.mouse.click(s['x'], s['y'])
            if mod: await pg.keyboard.up(mod)
            await neste_bilde(pg)
        async def key(*k):
            for x in k: await pg.keyboard.press(x)
            await neste_bilde(pg)
        async def typ(t):
            await pg.keyboard.type(str(t)); await pg.keyboard.press('Enter'); await neste_bilde(pg)

        # --- et hus 6000 x 4000 (senterlinjen), et vindu i sørveggen og et bord ---
        await ev("DNTTegn.load({walls:[],openings:[]})")
        ids = await ev("""DNTTegn.batch([[0,0,6000,0],[6000,0,6000,4000],[6000,4000,0,4000],[0,4000,0,0]].map(([x1,y1,x2,y2])=>({cmd:'addWall',args:{a:{x:x1,y:y1},b:{x:x2,y:y2},type:'yv'}})))""")
        sor, ost = ids[0], ids[1]
        win = await R('addOpening', {'wall': sor, 'kind': 'window', 'offset': 1500, 'width': 1000})
        dor = await R('addOpening', {'wall': ost, 'kind': 'door', 'offset': 1200, 'width': 900, 'swing': -1})
        bord = await R('addFurn', {'type': 'bord4', 'x': 2000, 'y': 1500, 'ang': 30})
        await ev('DNTTegn.fit()'); await neste_bilde(pg)
        m0 = await Mo(); h0 = await ev('DNTTegn._hist()')

        # --- kommandoen ---
        r = await R('copyElements', {'ids': [bord, win], 'dx': 1000, 'dy': 0})
        m = await Mo(); f2 = [f for f in m['furn'] if f['id'] == r[0]]; o2 = [o for o in m['openings'] if o['id'] == r[1]]
        ok(len(r) == 2 and r[0].startswith('f') and r[1].startswith('o') and r[0] != bord and r[1] != win, 'copyElements gir nye id-er i samme rekkefølge')
        ok(f2 and f2[0]['x'] == 3000 and f2[0]['y'] == 1500 and f2[0]['type'] == 'bord4' and f2[0]['ang'] == 30, 'kopien av bordet ligger 1000 mm mot øst, med samme type og vinkel')
        ok(o2 and o2[0]['wall'] == sor and o2[0]['offset'] == 2500 and o2[0]['width'] == 1000 and o2[0]['win'] == [o for o in m['openings'] if o['id'] == win][0]['win'], 'kopien av vinduet sitter i samme vegg, 1000 mm lenger bort, med samme vindustype')
        await key('Control+z'); ok(await Mo() == m0, 'Ctrl+Z tar bort begge kopiene i ett steg')
        r = await R('copyElements', {'ids': [win], 'dx': 4500, 'dy': 2000})
        o2 = [o for o in (await Mo())['openings'] if o['id'] == r[0]][0]
        ok(o2['wall'] == ost and o2['offset'] == 2000, 'et vindu kopiert bort til østveggen settes i østveggen')
        await key('Control+z')
        fe = await ev("()=>{try{DNTTegn.run('copyElements',{ids:[%r],dx:100});return ''}catch(e){return e.message}}" % sor)
        ok('Bare inventar, dører og vinduer' in fe and await Mo() == m0, 'en vegg kan ikke kopieres, og ingenting endres')
        fe = await ev("()=>{try{DNTTegn.run('copyElements',{ids:[%r],dx:0,dy:2000});return ''}catch(e){return e.message}}" % win)
        ok('havner ikke i en vegg' in fe and await Mo() == m0, 'et vindu som havner midt i rommet, gir feil')
        fe = await ev("()=>{try{DNTTegn.run('copyElements',{ids:[%r],dx:0,dy:300});return ''}catch(e){return e.message}}" % win)
        ok('overlapper originalen' in fe and await Mo() == m0, 'en kopi som havner oppå vinduet i samme vegg, gir feil')
        fe = await ev("()=>{try{DNTTegn.run('copyElements',{ids:[%r]});return ''}catch(e){return e.message}}" % bord)
        ok('oppå originalen' in fe and await Mo() == m0, 'kopi uten avstand gir feil')

        # --- Ctrl+M med bordet valgt, skrevet avstand ---
        await key('Escape', 'Escape'); await click(2000, 1500)
        ok(await sel() == [bord], 'bordet er valgt')
        ok(await pg.locator('#props button[data-a=cp]').count() == 1, 'panelet for møbelet har knappen Kopier (Ctrl+M)')
        await key('Control+m')
        ok('Kopier' in await hud(), 'Ctrl+M: statuslinjen sier Kopier')
        ok((await pg.locator('#props h2').first.text_content()).startswith('Kopier'), 'panelet heter Kopier')
        # kopier med tall i panelet: Δy 3000 og knappen
        await pg.fill('#props input[data-f=dy]', '1000'); await pg.press('#props input[data-f=dy]', 'Enter'); await neste_bilde(pg)
        await pg.click('#props button[data-a=mv]'); await neste_bilde(pg)
        m = await Mo(); ny = [f for f in m['furn'] if f['id'] != bord]
        ok(len(ny) == 1 and ny[0]['y'] == 2500 and ny[0]['x'] == 2000, 'knappen i panelet kopierer med tallene (Δy 1000)')
        await key('Control+z'); await key(' '); await click(2000, 1500); await key('Control+m')
        await click(2000, 1500); await move(2000, 2500)
        ok('Kopierer' in await hud() and len((await Mo())['furn']) == 2, 'kopien følger musa, statuslinjen sier Kopierer')
        await typ(1200)
        m = await Mo(); ny = [f for f in m['furn'] if f['id'] != bord]
        ok(len(m['furn']) == 2 and ny and ny[0]['x'] == 2000 and ny[0]['y'] == 2700 and [f for f in m['furn'] if f['id'] == bord][0]['y'] == 1500, 'skrevet 1200 mot nord: kopien 1200 mm over, originalen står')
        ok(await sel() == [ny[0]['id']], 'kopien er valgt etterpå')
        ok(await ev('DNTTegn._hist()') == h0 + 1, 'én kopiering er ett angresteg')
        await key('Control+z'); ok(await Mo() == m0, 'Ctrl+Z tar bort kopien')

        # --- Flytt (M) med Ctrl ved basispunktet: vinduet til østveggen med musa ---
        await key(' '); await click(1500, 0); ok(await sel() == [win], 'vinduet er valgt')
        await key('m'); ok('Ctrl+M kopierer' in await hud(), 'Flytt nevner Ctrl+M')
        await click(1500, 0, 'Control'); await move(6000, 2000); await click(6000, 2000)
        m = await Mo(); ny = [o for o in m['openings'] if o['id'] not in (win, dor)]
        ok(len(ny) == 1 and ny[0]['wall'] == ost and abs(ny[0]['offset'] - 2000) <= 10 and ny[0]['kind'] == 'window', 'Ctrl ved basispunktet kopierer vinduet, og kopien settes i østveggen')
        ok([o for o in m['openings'] if o['id'] == win][0]['offset'] == 1500, 'originalvinduet står i ro')
        await key('Control+z')

        # --- Esc avbryter, null avstand avbryter ---
        await key(' '); await click(2000, 1500); await key('Control+m'); await click(2000, 1500); await move(2800, 1500)
        await key('Escape')
        ok(await Mo() == m0 and await sel() == [bord], 'Esc tar bort kopien, og originalen er valgt igjen')
        await key(' '); await click(2000, 1500); await key('Control+m'); await click(2000, 1500); await click(2000, 1500)
        ok(await Mo() == m0 and await ev('DNTTegn._hist()') == h0, 'klikk på basispunktet igjen: ingen kopi og ingen angresteg')
        ok('avbrutt' in await ev("document.querySelector('#toast').textContent"), 'meldingen sier at kopieringen er avbrutt')

        # --- døra: kopien får samme slagretning ---
        await key(' '); await click(6000, 1200); ok(await sel() == [dor], 'døra er valgt')
        await pg.click('#props button[data-a=cp]'); await neste_bilde(pg)
        await click(6000, 1200); await move(6000, 2500); await typ(1500)
        m = await Mo(); ny = [o for o in m['openings'] if o['id'] not in (win, dor)]
        ok(len(ny) == 1 and ny[0]['wall'] == ost and ny[0]['offset'] == 2700 and ny[0]['swing'] == -1 and ny[0]['kind'] == 'door', 'Kopier-knappen: døra kopiert 1500 mm langs østveggen med samme slagretning')
        await key('Control+z')

        # --- blandet utvalg: bare møbelet kopieres ---
        await key(' '); await click(2000, 1500); await click(3000, 0, 'Shift')
        s2 = await sel()
        if len(s2) < 2: await ev("([a,b])=>DNTTegn.select([a,b])", [bord, sor]); s2 = await sel()
        ok(sorted(s2) == sorted([bord, sor]), 'bordet og sørveggen er valgt')
        ok(await pg.locator('#props button[data-a=cp]').count() == 1, 'panelet for flere valgte har Kopier når noe kan kopieres')
        await key('Control+m'); await click(2000, 1500); await move(2000, 800); await typ(800)
        m = await Mo()
        ok(len(m['furn']) == 2 and len(m['walls']) == 4, 'bare møbelet kopieres, veggen blir stående alene')
        await key('Control+z')

        # --- bare vegger valgt: ingen kopi ---
        await key(' '); await click(3000, 0); await key('Control+m'); await click(3000, 0)
        ok(await Mo() == m0 and 'Bare inventar' in await ev("document.querySelector('#toast').textContent"), 'en vegg kan ikke kopieres med Ctrl+M, og meldingen sier hva som kan')
        await key('Escape')

        # --- kontrollrunden: knappen midt i en kopiering, etasjebytte, M, vegghjørne, vindu ut fra veggen ---
        h1 = await ev('DNTTegn._hist()')
        await key(' '); await click(2000, 1500); await key('Control+m'); await click(2000, 1500); await move(2000, 2500)
        await pg.click('#props button[data-a=mv]'); await neste_bilde(pg)
        ok(len((await Mo())['furn']) == 2 and await ev('DNTTegn._hist()') == h1, 'Kopier-knappen i panelet gjør ingenting midt i en kopiering')
        await key('Escape'); ok(await Mo() == m0, 'Esc etterpå: som før')
        await R('addLevel', {}); m1 = await Mo(); h1 = await ev('DNTTegn._hist()')
        await key(' '); await click(2000, 1500); await key('Control+m'); await key('PageUp', 'PageDown')
        ok('Kopier' in await hud(), 'Ctrl+M overlever bytte av etasje')
        await click(2000, 1500); await move(2000, 2500); await typ(1000)
        m = await Mo(); ok(sorted((f['x'], f['y']) for f in m['furn']) == [(2000, 1500), (2000, 2500)], 'etter etasjebyttet kopieres bordet, originalen står')
        await key('Control+z'); ok(await Mo() == m1, 'Ctrl+Z tar bort kopien')
        await key(' '); await click(2000, 1500); await key('Control+m'); await key('m')
        ok('Kopier' not in await hud(), 'M i kopiering går tilbake til vanlig Flytt')
        await key(' '); await key('Escape', 'Escape'); await key('Control+m'); await click(6000, 0)
        ok(await Mo() == m1, 'Ctrl+M og klikk på et vegghjørne flytter ikke hjørnet')
        await key('Escape')
        await key(' '); await click(1500, 0); await key('Control+m'); await click(1500, 0); await move(1500, 400); await click(1500, 400)
        ok(await Mo() == m1 and 'overlapper' in await ev("document.querySelector('#toast').textContent"), 'vinduet dratt rett ut fra veggen: ingen kopi oppå originalen')
        await key('Escape'); await key('Control+z')
        ok(await Mo() == m0, 'modellen er som før etter alle angrestegene')
        ok(not errs, 'ingen feil på siden ' + str(errs[:3]))
        await b.close()

asyncio.run(main())
