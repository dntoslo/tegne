"""Flytende panel til høyre, skjule og forstørre 3D, blank oppstart og egne veggtyper (8. desember 2026).
Kjør fra repo-roten: python tests/test_panel_veggtyper.py"""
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
        pg = await b.new_page(viewport={'width': 1500, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg)
        ev = pg.evaluate
        # blank oppstart uten ?eksempel og uten utkast
        await pg.goto(INDEX.replace('?eksempel', '')); await pg.wait_for_timeout(800)
        await ev("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1000)
        chk(await ev("DNTTegn.model().walls.length") == 0, 'uten utkast starter programmet blankt')
        await ev("localStorage.clear()")  # et utkast går foran ?eksempel
        await pg.goto(INDEX); await pg.wait_for_timeout(1200)
        chk(await ev("DNTTegn.model().walls.length") > 5, '?eksempel åpner Slettningsbu')

        pr = lambda: ev("parseFloat(document.querySelector('main').style.getPropertyValue('--pr'))")
        rect = lambda s: ev(f"document.querySelector('{s}').getBoundingClientRect().toJSON()")
        a = await rect('aside'); pw = await rect('#planWrap')
        chk(abs(pw['width'] - 1500) < 1 and a['right'] <= 1500 - 7 and a['top'] > pw['top'], 'planen fyller vinduet og panelet flyter over til høyre', (pw['width'], a['right']))
        chk(abs(await pr() - (a['width'] + 8)) < 1, '--pr er panelets bredde + 8', await pr())
        # 3D forstørres over planen
        await pg.click('#b3Big'); await pg.wait_for_timeout(400)
        v = await rect('#v3')
        chk(await ev("document.querySelector('#v3').parentNode.tagName") == 'MAIN' and v['width'] > 900 and v['height'] > 700, 'forstørr legger 3D over planen', (v['width'], v['height']))
        cw = await ev("document.querySelector('#c3d').width")
        chk(cw > 900, '3D-lerretet følger med i størrelse', cw)
        await pg.click('#b3Big'); await pg.wait_for_timeout(300)
        chk(await ev("document.querySelector('#v3').parentNode.tagName") == 'ASIDE', 'trykk igjen legger 3D tilbake i panelet')
        # skjul 3D
        await pg.click('#b3Hide'); await pg.wait_for_timeout(200)
        chk(await ev("getComputedStyle(document.querySelector('#v3c')).display") == 'none', 'pilen ned skjuler 3D')
        await pg.click('#b3Hide'); await pg.wait_for_timeout(200)
        chk(await ev("getComputedStyle(document.querySelector('#v3c')).display") != 'none', 'og viser det igjen')
        # skjul panelet
        await pg.click('#bPanelHide'); await pg.wait_for_timeout(200)
        chk(await ev("getComputedStyle(document.querySelector('aside')).display") == 'none' and await pr() == 0, 'panelet kan skjules, --pr blir 0')
        chk(await ev("getComputedStyle(document.querySelector('#bPanelShow')).display") != 'none', 'knappen Panel vises')
        await pg.reload(); await pg.wait_for_timeout(1200)
        chk(await ev("document.body.classList.contains('noPanel')"), 'skjult panel huskes etter omlasting')
        await pg.click('#bPanelShow'); await pg.wait_for_timeout(200)
        chk(await ev("getComputedStyle(document.querySelector('aside')).display") != 'none' and await pr() > 300, 'Panel henter det fram igjen')
        # K virker fortsatt med forstørret 3D
        await pg.click('#b3Big')
        await ev("document.activeElement&&document.activeElement.blur()")
        await pg.keyboard.press('k'); await pg.wait_for_timeout(200)
        chk(await ev("document.querySelector('#views .on').dataset.v") == 'N', 'K bytter til fasade også når 3D er stor')
        await pg.click('#b3Big'); await pg.keyboard.press('k'); await pg.keyboard.press('Shift+K'); await pg.keyboard.press('Shift+K')

        # egne veggtyper
        await ev("DNTTegn.select([])"); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        n0 = await ev("Object.keys(DNTTegn.model().types).length")
        await pg.click('[data-a=newtype]'); await pg.wait_for_timeout(300)
        ty = await ev("DNTTegn.model().types.egen1")
        chk(ty is not None and await ev("Object.keys(DNTTegn.model().types).length") == n0 + 1, 'Ny veggtype lager egen1', ty)
        foc = await ev("document.activeElement?.dataset?.tn")
        chk(foc == 'egen1', 'navnefeltet får fokus', foc)
        await pg.keyboard.type('Bod 48x98'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        chk(await ev("DNTTegn.model().types.egen1.name") == 'Bod 48x98', 'navnet lagres med Enter')
        f = pg.locator('[data-ty="egen1"]'); await f.fill('148'); await f.press('Enter'); await pg.wait_for_timeout(200)
        chk(await ev("DNTTegn.model().types.egen1.t") == 148, 'tykkelsen lagres', await ev("DNTTegn.model().types.egen1.t"))
        await pg.select_option('[data-trole="egen1"]', 'skjerm'); await pg.wait_for_timeout(200)
        t = await ev("DNTTegn.model().types.egen1")
        chk(t.get('skjerm') and not t.get('ext'), 'rollen levegg gir skjerm og ikke ext', t)
        await pg.select_option('[data-trole="egen1"]', 'ext'); await pg.wait_for_timeout(200)
        t = await ev("DNTTegn.model().types.egen1")
        chk(t.get('ext') and not t.get('skjerm'), 'rollen yttervegg gir ext', t)
        await pg.locator('[data-tcol="egen1"]').evaluate("(e)=>{e.value='#336699';e.dispatchEvent(new Event('change',{bubbles:true}))}"); await pg.wait_for_timeout(200)
        chk(await ev("DNTTegn.model().types.egen1.c") == '#336699', 'fargen lagres')
        # tomt navn avvises
        f = pg.locator('[data-tn="egen1"]'); await f.fill(''); await f.press('Enter'); await pg.wait_for_timeout(200)
        chk(await ev("DNTTegn.model().types.egen1.name") == 'Bod 48x98', 'tomt navn avvises')
        # vegg med ny type, sletting nektes, så tillates
        wid = await ev("DNTTegn.run('addWall',{a:{x:20000,y:0},b:{x:23000,y:0},type:'egen1'})")
        chk(await pg.locator('[data-tdel="egen1"]').is_disabled() if await pg.locator('[data-tdel="egen1"]').count() else True, 'slett-knappen er grå når typen brukes')
        try:
            await ev("DNTTegn.run('deleteType',{key:'egen1'})"); chk(False, 'deleteType nekter type i bruk')
        except Exception as e:
            chk('brukes av 1 vegg' in str(e), 'deleteType nekter type i bruk', str(e)[:90])
        await ev(f"DNTTegn.run('delete',{{ids:['{wid}']}})")
        await ev("DNTTegn.select([])"); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.click('[data-tdel="egen1"]'); await pg.wait_for_timeout(200)
        chk(await ev("!DNTTegn.model().types.egen1"), 'ubrukt type slettes med ×')
        await ev("DNTTegn.undo()")
        chk(await ev("!!DNTTegn.model().types.egen1"), 'angre henter typen tilbake')
        # API: ny nøkkel uten navn og ugyldig farge avvises
        for args, txt in [("{key:'x1'}", 'ny type uten navn'), ("{key:'yv',c:'rød'}", 'ugyldig farge'), ("{key:'yv',t:0}", 'tykkelse 0'), ("{key:'a b',name:'x'}", 'ugyldig nøkkel')]:
            try:
                await ev(f"DNTTegn.run('setType',{args})"); chk(False, txt + ' avvises')
            except Exception as e:
                chk(True, txt + ' avvises', str(e)[:70])
        chk(await ev("!DNTTegn.model().types.x1"), 'avvist ny type blir ikke liggende')
        # veggverktøyet kan bruke den nye typen
        await ev("DNTTegn.run('setType',{key:'egen2',name:'Test',t:200,ext:true})")
        opts = await ev("DNTTegn.model().types.egen2.name")
        chk(opts == 'Test', 'setType med ny nøkkel og navn virker i API-et')
        chk(not errs, 'ingen sidefeil', errs)
        # smal skjerm: panelet under planen
        await pg.set_viewport_size({'width': 800, 'height': 900}); await pg.wait_for_timeout(300)
        chk(await ev("getComputedStyle(document.querySelector('aside')).position") == 'static' and await pr() == 0, 'smal skjerm legger panelet under planen')
        await b.close()
    print(f'\n{ok} OK, {fail} FAIL')

asyncio.run(main())
