"""Egne veggtyper rett ved veggtypen (9. desember 2026, JLo fant ikke funksjonen i Prosjekt-panelet):
knappene «Ny veggtype …» og «Rediger veggtyper» i veggverktøyet (W) og panelet for en valgt vegg, valget «Ny veggtype …» i lista,
og at den nye typen velges for verktøyet eller veggen (ett angresteg).
Kjør fra repo-roten: python tests/test_veggtype_knapper.py"""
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
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1200)
        ev = pg.evaluate
        await ev("localStorage.removeItem('dnttegn.snap')")
        await ev("DNTTegn.load({name:'Test',walls:[],types:null})")
        await ev("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R = lambda c, a: ev('([c,a])=>DNTTegn.run(c,a)', [c, a]); Mo = lambda: ev('DNTTegn.model()')
        for a, bb in [((0, 0), (6000, 0)), ((6000, 0), (6000, 4000)), ((6000, 4000), (0, 4000)), ((0, 4000), (0, 0))]:
            await R('addWall', {'a': {'x': a[0], 'y': a[1]}, 'b': {'x': bb[0], 'y': bb[1]}, 'type': 'yv', 'height': 2400})
        await R('addText', {'x': 9500, 'y': -6500, 's': '.', 'h': 100}); await R('addText', {'x': -500, 'y': 5000, 's': '.', 'h': 100})
        await ev('DNTTegn.fit()'); await pg.wait_for_timeout(150)
        S = lambda x, y: ev('p=>DNTTegn._toS(p)', {'x': x, 'y': y})
        key = pg.keyboard.press
        hud = lambda: ev("(document.querySelector('#hud')||{}).textContent||''")
        toast = lambda: ev("(document.querySelector('#toast')||{}).textContent||''")
        nhist = lambda: ev("DNTTegn._hist()")
        async def clk(x, y):
            s = await S(x, y); await pg.mouse.move(s['x'], s['y'], steps=2); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(60)
        W0 = (await Mo())['walls'][0]['id']

        # --- veggverktøyet ---
        await ev("document.activeElement&&document.activeElement.blur()")
        await key('w'); await pg.wait_for_timeout(150)
        chk(await pg.locator('#props [data-a=newtype]').count() == 1 and await pg.locator('#props [data-a=types]').count() == 1,
            'veggverktøyet har knappene Ny veggtype og Rediger veggtyper')
        chk('Ny veggtype' in await pg.locator('#props [data-a=newtype]').inner_text() and await pg.locator('#props [data-a=types]').inner_text() == 'Rediger veggtyper',
            'knappetekstene', await pg.locator('#props [data-a=types]').inner_text())
        chk(await ev("[...document.querySelectorAll('#props select[data-f=type] option')].some(o=>o.value==='+ny'&&o.textContent.startsWith('Ny veggtype'))"),
            'lista Veggtype har valget Ny veggtype … til slutt')
        chk('Ny veggtype' in await hud(), 'statuslinja nevner Ny veggtype', await hud())
        chk(await pg.locator('#typesEd').count() == 0, 'redigeringen er lukket fra start')
        await pg.click('#props [data-a=types]'); await pg.wait_for_timeout(150)
        chk(await pg.locator('#typesEd [data-tn=yv]').count() == 1 and await pg.locator('#props [data-a=types]').inner_text() == 'Lukk veggtyper',
            'Rediger veggtyper åpner redigeringen i panelet')
        chk(await ev("document.activeElement===document.body||!document.querySelector('#props').contains(document.activeElement)"), 'knappen slipper fokus')
        # endre tykkelsen på innerveggen i redigeringen
        f = pg.locator('#typesEd [data-ty=iv]'); await f.fill('98'); await f.press('Enter'); await pg.wait_for_timeout(150)
        chk((await Mo())['types']['iv']['t'] == 98, 'tykkelsen endres fra redigeringen i veggverktøyet', (await Mo())['types']['iv']['t'])
        await ev("DNTTegn.undo()"); await pg.wait_for_timeout(100)
        chk((await Mo())['types']['iv']['t'] == 120 and await pg.locator('#typesEd').count() == 1, 'angre, og redigeringen står fortsatt åpen')

        # Ny veggtype … i verktøyet
        h0 = await nhist()
        await pg.click('#props [data-a=newtype]'); await pg.wait_for_timeout(200)
        ty = (await Mo())['types'].get('egen1')
        chk(ty and ty['t'] == 250 and ty['ext'] and ty.get('clad') == 'liggende' and await nhist() == h0 + 1, 'Ny veggtype lager egen1 som kopi av typen verktøyet bruker (ett angresteg)', ty)
        chk(await ev("document.querySelector('#props select[data-f=type]').value") == 'egen1', 'den nye typen er valgt i veggverktøyet')
        chk(await ev("document.activeElement?.dataset?.tn") == 'egen1', 'navnefeltet til den nye typen får fokus')
        chk('Ny veggtype 1' in await toast(), 'melding om den nye typen', await toast())
        await pg.keyboard.type('Bodvegg 48x98'); await key('Enter'); await pg.wait_for_timeout(150)
        chk((await Mo())['types']['egen1']['name'] == 'Bodvegg 48x98', 'navnet lagres med Enter')
        chk(await ev("!document.querySelector('#props').contains(document.activeElement)"), 'Enter slipper fokus')
        f = pg.locator('#typesEd [data-ty=egen1]'); await f.fill('148'); await f.press('Enter'); await pg.wait_for_timeout(150)
        # tegn en vegg med musa: den får den nye typen
        n0 = len((await Mo())['walls'])
        await clk(0, -3000); await clk(4000, -3000); await key('Escape'); await pg.wait_for_timeout(150)
        ws = (await Mo())['walls']
        chk(len(ws) == n0 + 1 and ws[-1]['type'] == 'egen1', 'veggen som tegnes med musa, får den nye typen', ws[-1]['type'])
        # valget i lista lager også en ny type
        await pg.select_option('#props select[data-f=type]', '+ny'); await pg.wait_for_timeout(200)
        chk('egen2' in (await Mo())['types'] and (await Mo())['types']['egen2']['t'] == 148 and await ev("document.activeElement?.dataset?.tn") == 'egen2',
            'Ny veggtype … i lista lager egen2 som kopi av den valgte, med fokus i navnet')
        await key('Escape'); await pg.wait_for_timeout(100)
        chk(await ev("document.querySelector('#props select[data-f=type]').value") == 'egen2', 'egen2 er valgt i verktøyet')
        # angre: typen forsvinner, og verktøyet går tilbake til en type som finnes
        await ev("document.activeElement&&document.activeElement.blur()")
        await key('Control+z'); await pg.wait_for_timeout(150)
        chk('egen2' not in (await Mo())['types'], 'Ctrl+Z tar bort den nye typen')
        vt = await ev("document.querySelector('#props select[data-f=type]').value")
        chk(vt in (await Mo())['types'], 'verktøyet bruker en type som finnes etter angre', vt)
        await clk(0, -5000); await clk(3000, -5000); await key('Escape'); await pg.wait_for_timeout(150)
        ws2 = (await Mo())['walls']
        chk(len(ws2) == len(ws) + 1, 'veggverktøyet virker etter angre av en ny type', ws2[-1]['type'])
        await ev("DNTTegn.undo()")
        # lukk redigeringen
        await pg.click('#props [data-a=types]'); await pg.wait_for_timeout(120)
        chk(await pg.locator('#typesEd').count() == 0 and await pg.locator('#props [data-a=types]').inner_text() == 'Rediger veggtyper', 'Lukk veggtyper lukker redigeringen')

        # --- en valgt vegg ---
        await key('Space'); await pg.wait_for_timeout(80)
        await ev('id=>DNTTegn.select(id)', W0); await pg.wait_for_timeout(120)
        chk(await pg.locator('#props h2').first.inner_text() == 'Vegg' and await pg.locator('#props [data-a=newtype]').count() == 1, 'panelet for en valgt vegg har knappene')
        await pg.click('#props [data-a=types]'); await pg.wait_for_timeout(150)
        chk(await pg.locator('#typesEd [data-tn=egen1]').count() == 1, 'Rediger veggtyper åpner redigeringen ved den valgte veggen')
        await pg.select_option('#typesEd [data-tc=egen1]', 'staaende'); await pg.wait_for_timeout(150)
        chk((await Mo())['types']['egen1']['clad'] == 'staaende', 'kledningen på typen endres ved veggen')
        h0 = await nhist()
        await pg.click('#props [data-a=newtype]'); await pg.wait_for_timeout(200)
        m = await Mo(); w = next(x for x in m['walls'] if x['id'] == W0)
        chk('egen2' in m['types'] and w['type'] == 'egen2' and m['types']['egen2']['t'] == 250 and await nhist() == h0 + 1,
            'Ny veggtype ved en valgt vegg lager en kopi av veggens type og gir den til veggen (ett angresteg)', (w['type'], await nhist() - h0))
        chk(await ev("document.activeElement?.dataset?.tn") == 'egen2', 'navnefeltet får fokus')
        await pg.keyboard.type('Gavlvegg'); await key('Tab'); await pg.wait_for_timeout(150)
        chk((await Mo())['types']['egen2']['name'] == 'Gavlvegg', 'navnet lagres med Tab')
        await ev("document.activeElement&&document.activeElement.blur()")
        await ev("DNTTegn.undo()"); await ev("DNTTegn.undo()"); await pg.wait_for_timeout(120)
        m = await Mo(); w = next(x for x in m['walls'] if x['id'] == W0)
        chk('egen2' not in m['types'] and w['type'] == 'yv', 'angre tar bort både typen og byttet på veggen', w['type'])
        # valget i lista for en valgt vegg
        await ev('id=>DNTTegn.select(id)', W0); await pg.wait_for_timeout(120)
        await pg.select_option('#props select[data-f=type]', '+ny'); await pg.wait_for_timeout(200)
        m = await Mo(); w = next(x for x in m['walls'] if x['id'] == W0)
        chk(w['type'] == 'egen2' and m['types']['egen2']['t'] == 250, 'Ny veggtype … i lista ved en valgt vegg gir veggen den nye typen', w['type'])
        await key('Escape'); await pg.wait_for_timeout(80)
        # hurtigtastene virker etter Esc i navnefeltet
        await key('w'); await pg.wait_for_timeout(120)
        chk(await ev("document.querySelector('#tools .on')?.dataset?.t") == 'wall', 'W virker etter Esc i navnefeltet')
        # Prosjekt-panelet har fortsatt redigeringen og knappen
        await key('Space'); await ev("DNTTegn.select([])"); await key('Escape'); await pg.wait_for_timeout(150)
        chk(await pg.locator('#props h2').first.inner_text() == 'Prosjekt' and await pg.locator('#props [data-tn=egen2]').count() == 1
            and 'Ny veggtype' in await pg.locator('#props [data-a=newtype]').inner_text(), 'Prosjekt-panelet har veggtypene og Ny veggtype …')
        # --- funn fra kontrollen 9. desember 2026 ---
        await ev("DNTTegn.load({name:'Kontroll',walls:[],types:null})"); await pg.wait_for_timeout(100)
        await ev("document.activeElement&&document.activeElement.blur()")
        await key('Space'); await key('w'); await pg.wait_for_timeout(150)
        await pg.select_option('#props select[data-f=type]', 'iv'); await pg.wait_for_timeout(120)
        h0 = await nhist()
        await pg.click('#props [data-a=newtype]'); await pg.wait_for_timeout(200)
        chk('egen1' in (await Mo())['types'] and (await Mo())['types']['egen1']['t'] == 120, 'Ny veggtype i verktøyet kopierer Innervegg')
        await key('Escape'); await key('Control+z'); await pg.wait_for_timeout(150)
        chk('egen1' not in (await Mo())['types'] and await pg.locator('#props select[data-f=type]').input_value() == 'iv',
            'angre av Ny veggtype setter verktøyet tilbake til typen det sto på (iv)', await pg.locator('#props select[data-f=type]').input_value())
        # Ctrl+Z rett etter Ny veggtype, med fokus i navnefeltet
        await pg.click('#props [data-a=newtype]'); await pg.wait_for_timeout(200)
        chk(await ev("document.activeElement?.dataset?.tn") == 'egen1', 'navnefeltet har fokus etter Ny veggtype')
        await key('Control+z'); await pg.wait_for_timeout(150)
        chk('egen1' not in (await Mo())['types'] and await nhist() == h0, 'Ctrl+Z i navnefeltet før det er endret angrer den nye typen', await nhist() - h0)
        chk(await pg.locator('#props select[data-f=type]').input_value() == 'iv', 'og verktøyet står på iv igjen')
        await pg.click('#props [data-a=newtype]'); await pg.wait_for_timeout(200)
        await pg.keyboard.type('Bodvegg'); await key('Control+z'); await pg.wait_for_timeout(120)
        chk('egen1' in (await Mo())['types'], 'Ctrl+Z etter at navnet er skrevet er vanlig angre i feltet')
        await key('Escape'); await ev("DNTTegn.undo()"); await pg.wait_for_timeout(100)
        # nøkler som finnes på alle objekter i JavaScript
        for k in ['__proto__', 'toString', 'constructor', 'hasOwnProperty']:
            r = await ev("k=>{try{DNTTegn.run('setType',{key:k,name:'X',t:77});return 'ok'}catch(e){return e.message}}", k)
            chk(r != 'ok' and 'reservert' in r, f'setType {k} avvises', r)
        chk(await ev("({}).t===undefined&&({}).name===undefined&&typeof ({}).toString==='function'"), 'Object.prototype er urørt')
        r = await ev("()=>{try{DNTTegn.run('addWall',{a:{x:0,y:0},b:{x:1000,y:0},type:'toString'});return 'ok'}catch(e){return e.message}}")
        chk(r.startswith('Ukjent veggtype toString'), 'addWall med type toString avvises', r)
        r = await ev("()=>{try{DNTTegn.run('deleteType',{key:'constructor'});return 'ok'}catch(e){return e.message}}")
        chk(r.startswith('Ukjent veggtype constructor'), 'deleteType constructor avvises', r)
        # ulagret: en egen veggtype i en tom tegning
        await ev("DNTTegn.load(DNTTegn.blank())"); await pg.wait_for_timeout(80)
        chk(await ev("DNTTegn.summary().ulagret") is False, 'tom tegning er ikke ulagret')
        await R('setType', {'key': 'bod48', 'name': 'Bodvegg', 't': 148})
        chk(await ev("DNTTegn.summary().ulagret") is True, 'en egen veggtype i en tom tegning gir ulagret')
        await ev("DNTTegn.undo()")
        chk(await ev("DNTTegn.summary().ulagret") is False, 'angret igjen: ikke ulagret')
        # fil fra før uten egne typer åpnes uendret
        await ev("DNTTegn.load({name:'Gammel',walls:[],types:null})"); await pg.wait_for_timeout(100)
        chk(sorted((await Mo())['types']) == ['gm', 'iv', 'lg', 'lv', 'yv'], 'en tom fil har bare standardtypene', sorted((await Mo())['types']))
        chk(not errs, 'ingen sidefeil', errs)
        await b.close()
    print(f'\n{ok} OK, {fail} FAIL')
    sys.exit(1 if fail else 0)

asyncio.run(main())
