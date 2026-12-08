"""Innspillknappen: skjemaet, tastene mens man skriver, og det som sendes til Supabase (avlyttet, ingenting sendes ut)."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c, m): print(('OK   ' if c else 'FAIL ') + m)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(500)
        vis = lambda: pg.evaluate("getComputedStyle(document.querySelector('#fbDlg')).display")
        tool = lambda: pg.evaluate("document.querySelector('#tools .on')?.dataset.t||''")

        await pg.click('#bFeedback'); await pg.wait_for_timeout(100)
        ok(await vis() == 'flex', 'knappen åpner skjemaet')
        ok(await pg.evaluate("document.activeElement.id") == 'fbText', 'fokus i tekstfeltet')
        ctx = json.loads(await pg.text_content('#fbCtx'))
        ok({'visning', 'verktoy', 'etasje', 'nettleser', 'feil'} <= set(ctx) and 'navn' not in ctx, 'konteksten vises før sending')
        t0 = await tool()
        await pg.keyboard.type('Veldig fint, men vil ha trapper. W D R A G')
        ok(await tool() == t0 and await pg.evaluate("DNTTegn.mainView()") == 'plan', 'hurtigtaster virker ikke mens man skriver')
        await pg.keyboard.press('Tab'); await pg.keyboard.type('Kari')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
        ok(await vis() == 'none', 'Esc lukker')
        await pg.click('#bFeedback')
        ok(await pg.input_value('#fbText') == 'Veldig fint, men vil ha trapper. W D R A G', 'teksten står igjen etter Esc')

        ok(ctx['adresse'] == 'lokal fil', 'filstien (med brukernavnet) sendes ikke')
        # uten oppsett: teksten vises for kopiering
        await pg.evaluate("DNTTegn._feedback({url:'',key:''})")
        await pg.click('#fbSend'); await pg.wait_for_timeout(100)
        ok(await vis() == 'none' and 'trapper' in await pg.input_value('#dlgTx'), 'uten Supabase-oppsett vises teksten for kopiering')
        await pg.click('#dlgClose')

        # med oppsett: avlytt forespørselen
        sendt = []
        async def svar(route):
            sendt.append(route.request); await route.fulfill(status=201, body='')
        await pg.route('https://eksempel.supabase.co/**', svar)
        await pg.evaluate("DNTTegn._feedback({url:'https://eksempel.supabase.co',key:'sb_publishable_test'})")
        dxf = '0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n1000\n21\n0\n0\nENDSEC\n0\nEOF\n'
        await pg.evaluate("t=>DNTTegn.loadDXF(t,'hemmelig.dxf')", dxf)
        ok(await pg.evaluate("!!JSON.parse(DNTTegn.file()).underlay"), 'testen har et DXF-underlag')
        await pg.click('#bFeedback'); await pg.fill('#fbText', 'x'); await pg.click('#fbSend'); await pg.wait_for_timeout(100)
        ok(not sendt and 'Skriv litt' in await pg.inner_text('#fbMsg'), 'for kort tekst sendes ikke')
        await pg.fill('#fbText', 'Dørverktøyet burde huske siste bredde'); await pg.select_option('#fbKind', 'forslag')
        await pg.fill('#fbName', 'Kari'); await pg.check('#fbModel')
        await pg.keyboard.press('Control+Enter'); await pg.wait_for_timeout(400)
        ok(len(sendt) == 1, 'Ctrl+Enter sender')
        if sendt:
            r = sendt[0]; body = json.loads(r.post_data); h = r.headers
            ok(r.url == 'https://eksempel.supabase.co/rest/v1/dnt_tegn_innspill' and r.method == 'POST', 'riktig adresse')
            ok(h.get('apikey') == 'sb_publishable_test' and 'return=minimal' in h.get('prefer', ''), 'nøkkel og return=minimal (anon kan ikke lese)')
            ok(body['type'] == 'forslag' and body['navn'] == 'Kari' and body['tekst'].startswith('Dørverktøyet'), 'innholdet')
            ok(body['tegning'] and body['tegning']['walls'], 'tegningen legges ved når det er krysset av')
            ok('underlay' not in body['tegning'] and 'hemmelig' not in r.post_data, 'DXF-underlaget sendes ikke med tegningen')
            ok('e-post' not in json.dumps(body) and '@' not in json.dumps(body['kontekst']), 'ingen e-post i konteksten')
        ok(await vis() == 'none' and 'Takk' in await pg.evaluate("document.querySelector('#toast').textContent"), 'takk-melding og lukket')
        ok(await pg.input_value('#fbText') == '' and not await pg.is_checked('#fbModel'), 'skjemaet tømmes etter sending')
        await pg.click('#bFeedback')
        ok(await pg.input_value('#fbName') == 'Kari', 'navnet huskes lokalt')
        await pg.fill('#fbText', 'Uten tegning'); await pg.click('#fbSend'); await pg.wait_for_timeout(300)
        ok(len(sendt) == 2 and json.loads(sendt[1].post_data)['tegning'] is None, 'uten avkrysning sendes ikke tegningen')

        # feil fra serveren: teksten står igjen
        await pg.unroute('https://eksempel.supabase.co/**')
        await pg.route('https://eksempel.supabase.co/**', lambda r: r.fulfill(status=401, body='{"message":"nei"}'))
        await pg.click('#bFeedback'); await pg.fill('#fbText', 'Dette feiler'); await pg.click('#fbSend'); await pg.wait_for_timeout(300)
        ok(await vis() == 'flex' and 'Kunne ikke sende' in await pg.inner_text('#fbMsg') and await pg.input_value('#fbText') == 'Dette feiler', 'feil gir melding og beholder teksten')
        ok(not await pg.is_disabled('#fbSend'), 'Send kan prøves igjen')
        await pg.mouse.click(5, 880); await pg.wait_for_timeout(100)
        ok(await vis() == 'none', 'klikk utenfor lukker')
        await pg.keyboard.press('w'); await pg.wait_for_timeout(50)
        ok(await tool() == 'wall', 'hurtigtastene virker igjen etter lukking')
        # Koble Claude til DNT Tegn: veiledning med kommandoen, Kopier tar bare kommandoen
        await pg.keyboard.press('Escape'); await pg.click('#fileMenu summary'); await pg.click('#bClaude'); await pg.wait_for_timeout(100)
        cmd = 'irm https://raw.githubusercontent.com/dntoslo/tegne/main/mcp/installer.ps1 | iex'
        ok(await pg.evaluate("getComputedStyle(document.querySelector('#dlg')).display") == 'flex' and cmd in await pg.input_value('#dlgTx'), 'Koble Claude viser veiledningen med kommandoen')
        ok(await pg.evaluate("document.querySelector('#dlg').dataset.copy") == cmd and await pg.inner_text('#dlgCopy') == 'Kopier kommandoen', 'Kopier tar bare kommandoen')
        ok(not await pg.evaluate("document.querySelector('#fileMenu').open"), 'Fil-menyen lukkes')
        await pg.click('#dlgClose')
        await pg.evaluate("DNTTegn._feedback({url:'',key:''})"); await pg.click('#bFeedback'); await pg.fill('#fbText', 'vanlig tekstvindu'); await pg.click('#fbSend'); await pg.wait_for_timeout(100)
        ok(await pg.evaluate("document.querySelector('#dlg').dataset.copy") == '' and await pg.inner_text('#dlgCopy') == 'Kopier', 'andre tekstvinduer kopierer hele teksten som før')
        await pg.click('#dlgClose')
        ok(not errs, 'ingen sidefeil ' + str(errs))
        await b.close()

asyncio.run(main())
