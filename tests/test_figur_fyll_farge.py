"""Tegningsarket (10. desember 2026): dekkende figurer og skravur, friform (O), farge på planene, og Skjul panelet på arket."""
import asyncio, os, re, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c, m): print(('OK   ' if c else 'FAIL ') + m)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1600, 'height': 1000})
        errs = []; pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        R = lambda c, a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)', [c, a]); Mo = lambda: pg.evaluate('DNTTegn.model()')
        async def Rerr(c, a):
            try: await R(c, a); return None
            except Exception as e: return str(e)
        An = lambda m, i: [x for x in m['annots'] if x['id'] == i][0]

        # --- API: friform, fyll og feil ---
        sh = await pg.evaluate('DNTTegn.sheets()'); pl = [q for q in sh[0]['place'] if q['view'] == 'plan'][0]
        cx, cy = (pl['x0'] + pl['x1']) / 2, (pl['y0'] + pl['y1']) / 2
        P = lambda x, y: {'x': x, 'y': y}
        rid = await R('addAnnot', {'view': 'plan', 'kind': 'rect', 'a': P(cx - 1500, cy - 1000), 'b': P(cx + 1500, cy + 1000), 'fill': 'white'})
        cid = await R('addAnnot', {'view': 'snitt', 'kind': 'circle', 'a': P(0, 1500), 'b': P(600, 1500), 'fill': 'hatch'})
        pid = await R('addAnnot', {'view': 'plan', 'kind': 'poly', 'pts': [P(cx - 3000, cy), P(cx - 2000, cy + 1500), P(cx - 1000, cy)], 'fill': 'hatch'})
        m = await Mo()
        ok(An(m, rid)['fill'] == 'white' and An(m, cid)['fill'] == 'hatch' and len(An(m, pid)['pts']) == 3 and 'a' not in An(m, pid), 'firkant dekkende, sirkel og friform med skravur')
        e1 = await Rerr('addAnnot', {'view': 'plan', 'kind': 'line', 'a': P(0, 0), 'b': P(1000, 0), 'fill': 'white'})
        e2 = await Rerr('addAnnot', {'view': 'plan', 'kind': 'poly', 'pts': [P(0, 0), P(1000, 0)]})
        e3 = await Rerr('addAnnot', {'view': 'plan', 'kind': 'rect', 'a': P(0, 0), 'b': P(1000, 1000), 'fill': 'rød'})
        e4 = await Rerr('updateAnnot', {'id': rid, 'pts': [P(0, 0), P(1, 0), P(0, 1)]})
        ok(all([e1, e2, e3, e4]) and 'fill' in e1 and '3' in e2, f'feil: fyll på linje, friform med 2 punkter, ukjent fyll, pts på firkant: {[e1, e2, e3, e4]}')
        e5 = await Rerr('addAnnot', {'view': 'plan', 'kind': 'poly', 'pts': [P(0, 0), P(1000, 0), P(2000, 0)]})
        ok(e5 and 'areal' in e5, f'friform uten areal avvist: {e5}')
        dup = await R('addAnnot', {'view': 'plan', 'kind': 'poly', 'fill': 'white', 'pts': [P(0, 0), P(3000, 0), P(3000, 0), P(3000, 2000), P(0, 2000), P(0, 0)]})
        ok(len(An(await Mo(), dup)['pts']) == 4, 'friform: like punkter og sluttpunkt likt det første tas bort')
        ar = await pg.evaluate("id=>{const it=buildSheets().flatMap(s=>s.items).find(i=>i.ann===id&&i.cover);const t=earClip(it.rings[0],true);return [t.reduce((a,t)=>a+Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[2][0]-t[0][0])*(t[1][1]-t[0][1]))/2,0),Math.abs(ringArea2(it.rings[0]))]}", dup)
        ok(abs(ar[0] - ar[1]) < 0.01 * ar[1], f'dekkende friform helt fylt i DXF: {ar}')
        bow = await R('addAnnot', {'view': 'plan', 'kind': 'poly', 'pts': [P(0, 0), P(1000, 1000), P(0, 1000), P(1000, 0)]})
        ok(bool(bow), 'friform som krysser seg selv godtas')
        await R('delete', {'ids': [dup, bow]})
        ok(len((await Mo())['annots']) == len(m['annots']), 'feilene endrer ingenting')
        await R('updateAnnot', {'id': rid, 'fill': ''}); ok('fill' not in An(await Mo(), rid), 'fill tom tar bort fyllet')
        await R('updateAnnot', {'id': rid, 'fill': 'white'})
        await R('updateAnnot', {'id': pid, 'pts': [P(cx - 3000, cy), P(cx - 2000, cy + 1500), P(cx - 1000, cy), P(cx - 2000, cy - 500)]})
        ok(len(An(await Mo(), pid)['pts']) == 4, 'updateAnnot endrer punktene i friformen')
        # kantlinje av på figurer med fyll
        e1 = await R('addAnnot', {'view': 'plan', 'kind': 'rect', 'a': P(cx + 9000, cy), 'b': P(cx + 10000, cy + 800), 'fill': 'white', 'edge': False})
        ok(An(await Mo(), e1).get('edge') == 0, 'edge false lagres på figuren med fyll')
        it_e = await pg.evaluate("id=>buildSheets().flatMap(x=>x.items).filter(i=>i.ann===id&&i.t==='p').map(i=>({w:i.w||0,fill:i.fill||null}))", e1)
        ok(it_e and all(i['w'] == 0 and i['fill'] == '#ffffff' for i in it_e), f'uten kantlinje: bare fyllet på arket {it_e}')
        ok('Kantlinjen' in (await Rerr('addAnnot', {'view': 'plan', 'kind': 'rect', 'a': P(0, 0), 'b': P(500, 500), 'edge': False}) or '').replace('kantlinjen', 'Kantlinjen'), 'edge false uten fyll avvises')
        await R('updateAnnot', {'id': e1, 'edge': True}); ok('edge' not in An(await Mo(), e1), 'edge true tar kantlinjen tilbake')
        await R('updateAnnot', {'id': e1, 'edge': 0}); await R('updateAnnot', {'id': e1, 'fill': ''})
        ok('edge' not in An(await Mo(), e1) and 'fill' not in An(await Mo(), e1), 'fyll tatt bort gir kantlinjen tilbake')
        await R('delete', {'ids': [e1]})
        sv = await pg.evaluate("[itemSVG({t:'p',rings:[[[0,0],[10,0],[10,10]]],w:0,fill:'#ffffff',cover:1},true),itemSVG({t:'p',rings:[[[0,0],[10,0],[10,10]]],w:0,fill:'#ffffff',cover:1},false)]")
        ok('stroke="#d82d20"' in sv[0] and 'stroke="none"' in sv[1], 'figur uten kantlinje: tynn rød kant når den er valgt eller tegnes, ingen kant ellers')

        # --- arket, PDF og DXF ---
        items = await pg.evaluate("id=>{const s=buildSheets();return s.flatMap(x=>x.items).filter(i=>i.ann===id).map(i=>({t:i.t,ly:i.ly,fill:i.fill||null,cover:!!i.cover,hatch:!!i.hatch}))}", pid)
        hl = [i for i in items if i['hatch']]
        ok(len(hl) >= 3 and all(i['ly'] == 'SKRAVUR' for i in hl), f'skravur i friformen: {len(hl)} streker på laget SKRAVUR')
        it_r = await pg.evaluate("id=>buildSheets().flatMap(x=>x.items).filter(i=>i.ann===id).map(i=>({fill:i.fill||null,cover:!!i.cover}))", rid)
        ok(any(i['fill'] == '#ffffff' and i['cover'] for i in it_r), 'dekkende firkant har hvit fyll')
        dxf = await pg.evaluate('DNTTegn.toDXF()')
        ok(re.search(r'SOLID\r\n8\r\n\w+\r\n62\r\n255\r\n', dxf) is not None, 'dekkende firkant som hvite SOLID (ACI 255) i DXF')
        pdf = await pg.evaluate('DNTTegn.toPDF()')
        ok('1 1 1 rg' in pdf, 'hvit fyll i PDF')
        # skravuren er ikke festepunkter
        snap_h = await pg.evaluate("id=>{const s=buildSheets(),pl=s.flatMap(x=>x.place).find(p=>p.vk==='plan');return pl.L.filter(i=>i.hatch).length}", pid)
        ok(snap_h >= 3, 'skravurstrekene er merket (annSnap hopper over dem)')

        # --- farge ---
        svg0 = (await pg.evaluate('DNTTegn.sheets()'))[0]['svg']
        ok('#cdb894' not in svg0.lower() and '#c8c8c8' in svg0.lower(), 'svart-hvitt som standard: veggene grå')
        await R('setSheet', {'color': 1})
        svg1 = (await pg.evaluate('DNTTegn.sheets()'))[0]['svg'].lower()
        ok('#cdb894' in svg1 or '#b88a57' in svg1, 'farge: veggene i fargen til veggtypen')
        dxf1 = await pg.evaluate('DNTTegn.toDXF()')
        ok(re.search(r'SOLID\r\n8\r\nSKRAVUR\r\n62\r\n(43|23)\r\n', dxf1) is not None, 'farge: veggene får fargen til veggtypen i DXF (ACI 43 eller 23)')
        sec = await pg.evaluate("buildSheets().flatMap(s=>s.items).filter(i=>i.vk==='snitt'&&i.col).length")
        ok(sec == 0, 'farge gjelder bare planene, ikke snittet')
        ok((await Mo())['sheet'].get('color') == 1, 'color lagres på arket')
        aci = await pg.evaluate("[aciOf('#ff0000'),aciOf('#ffffff'),aciOf('#000000'),aciOf('#cdb894')]")
        ok(aci[0] == 10 and aci[1] == 255 and aci[2] == 7 and 10 <= aci[3] <= 249, f'nærmeste ACI: {aci}')
        fu = await R('addFurn', {'type': 'egen', 'shape': 'rect', 'x': cx, 'y': cy, 'w': 800, 'd': 600, 'color': '#3366cc'})
        fc = await pg.evaluate("()=>buildSheets().flatMap(s=>s.items).filter(i=>i.ly==='INVENTAR'&&i.col).map(i=>i.fill)")
        ok('#3366cc' in fc, f'farge: møbelet får fargen det har i 3D {fc}')
        await R('delete', {'ids': [fu]})
        await R('setSheet', {'color': 0}); ok('color' not in (await Mo())['sheet'], 'color 0 tar bort valget')
        plan_dxf = await pg.evaluate('DNTTegn.planDXF()')
        ok('\r\n62\r\n255' not in plan_dxf, 'plan-DXF i 1:1 uten påtegning og uten farge')

        # --- med musa ---
        await pg.click('#bSheet'); await neste_bilde(pg)
        ok(await pg.locator('#sColor').count() == 1, 'avkrysning for farge i panelet')
        await pg.click('#sColor'); await neste_bilde(pg)
        ok((await Mo())['sheet'].get('color') == 1, 'avkrysningen slår på farge')
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        ok('color' not in (await Mo())['sheet'], 'angre slår av farge igjen')
        svgEl = pg.locator('#sheetWrap svg').first
        sh = await pg.evaluate('DNTTegn.sheets()'); bb0 = await svgEl.bounding_box()
        def scr(view, X, Y):
            q = [q for q in sh[0]['place'] if q['view'] == view][0]; px, py, pw, ph = q['paper']; k = pw / max(1, (q['x1'] - q['x0']))
            return bb0['x'] + (px + (X - q['x0']) * k) / sh[0]['W'] * bb0['width'], bb0['y'] + (py + (q['y1'] - Y) * k) / sh[0]['H'] * bb0['height']
        await pg.keyboard.press('o'); await neste_bilde(pg)
        ok(await pg.locator('#tools [data-sa=poly].on').count() == 1 and await pg.locator('#annF').count() == 1, 'O gir Friform, med Fyll i panelet')
        await pg.select_option('#annF', 'hatch')
        n0 = len((await Mo())['annots'])
        pts = [(cx + 2000, cy + 2000), (cx + 4000, cy + 2000), (cx + 4000, cy + 3500), (cx + 2500, cy + 3000)]
        for X, Y in pts:
            x, y = scr('plan', X, Y); await pg.mouse.move(x, y, steps=2); await pg.mouse.click(x, y); await neste_bilde(pg)
        ok(len((await Mo())['annots']) == n0, 'friformen er ikke ferdig før den lukkes')
        x, y = scr('plan', *pts[0]); await pg.mouse.move(x, y, steps=2); await pg.mouse.click(x, y); await neste_bilde(pg)
        m = await Mo(); nw = m['annots'][-1]
        ok(len(m['annots']) == n0 + 1 and nw['kind'] == 'poly' and len(nw['pts']) == 4 and nw.get('fill') == 'hatch', f"klikk på første punkt lukker friformen med skravur: {nw}")
        await pg.keyboard.press(' '); await neste_bilde(pg)
        ok(await pg.locator('#annEd select[data-f=fill]').count() == 1, 'mellomrom: den nye friformen er valgt, med Fyll i panelet')
        await pg.select_option('#annEd select[data-f=fill]', 'white'); await neste_bilde(pg)
        ok(An(await Mo(), nw['id']).get('fill') == 'white', 'Fyll i panelet endrer den valgte')
        # Enter lukker
        await pg.keyboard.press('o'); await neste_bilde(pg)
        for X, Y in [(cx + 2000, cy - 2000), (cx + 3000, cy - 2000), (cx + 2500, cy - 3000)]:
            x, y = scr('plan', X, Y); await pg.mouse.move(x, y, steps=2); await pg.mouse.click(x, y); await neste_bilde(pg)
        await pg.keyboard.press('Enter'); await neste_bilde(pg)
        m = await Mo(); ok(len(m['annots']) == n0 + 2 and len(m['annots'][-1]['pts']) == 3, 'Enter lukker friformen')
        # flytt friformen med M
        f2 = m['annots'][-1]; await pg.keyboard.press('m'); await neste_bilde(pg)
        x, y = scr('plan', *[(p['x'], p['y']) for p in f2['pts']][0]); await pg.mouse.click(x, y); await neste_bilde(pg)
        await pg.mouse.move(x + 60, y + 30, steps=3); await pg.mouse.click(x + 60, y + 30); await neste_bilde(pg)
        f3 = An(await Mo(), f2['id'])
        ok(f3['pts'][0]['x'] > f2['pts'][0]['x'] + 50 and len(f3['pts']) == 3, f"Flytt (M) flytter friformen: {f2['pts'][0]} -> {f3['pts'][0]}")
        # firkant med fyll fra panelet
        await pg.keyboard.press('k'); await neste_bilde(pg); await pg.select_option('#annF', 'white')
        for X, Y in [(cx - 4000, cy + 3000), (cx - 3000, cy + 3800)]:
            x, y = scr('plan', X, Y); await pg.mouse.click(x, y); await neste_bilde(pg)
        ok((await Mo())['annots'][-1].get('fill') == 'white', 'firkant med dekkende fyll fra panelet')
        await pg.keyboard.press('l'); await neste_bilde(pg)
        ok(await pg.locator('#annF').count() == 0, 'linje har ikke fyll')
        # kantlinje av for en ny figur med fyll, og på den valgte
        await pg.keyboard.press('k'); await neste_bilde(pg)
        ok(await pg.locator('#annE').is_checked(), 'Kantlinje er på som standard når figuren har fyll')
        await pg.click('#annE'); await neste_bilde(pg)
        for X, Y in [(cx - 6000, cy + 3000), (cx - 5000, cy + 3800)]:
            x, y = scr('plan', X, Y); await pg.mouse.click(x, y); await neste_bilde(pg)
        nk = (await Mo())['annots'][-1]
        ok(nk.get('fill') == 'white' and nk.get('edge') == 0, f'ny firkant uten kantlinje fra panelet {nk}')
        await pg.click('#annE'); await neste_bilde(pg)
        await pg.keyboard.press('l'); await neste_bilde(pg)
        # friform: klikk på første punkt etter to punkter lukker ikke (ingen flat figur)
        await pg.keyboard.press('o'); await neste_bilde(pg); n1 = len((await Mo())['annots'])
        for X, Y in [(cx + 5000, cy - 2000), (cx + 6000, cy - 2000), (cx + 5000, cy - 2000)]:
            x, y = scr('plan', X, Y); await pg.mouse.click(x, y); await neste_bilde(pg)
        await pg.keyboard.press('Enter'); await neste_bilde(pg)
        ok(len((await Mo())['annots']) == n1, 'Enter med to punkter lager ingen friform (klikket på første punkt ble ikke lagt til)')
        x, y = scr('plan', cx + 5500, cy - 3000); await pg.mouse.click(x, y); await neste_bilde(pg)
        await pg.keyboard.press('Enter'); await neste_bilde(pg)
        m = await Mo(); ok(len(m['annots']) == n1 + 1 and len(m['annots'][-1]['pts']) == 3, f"så tredje punkt og Enter: friform med 3 punkter: {m['annots'][-1].get('pts')}")
        await pg.keyboard.press('Escape'); await pg.keyboard.press(' ')
        # dekkende friform med innhakk: SOLID-ene ligger inne i figuren
        did = await R('addAnnot', {'view': 'plan', 'kind': 'poly', 'fill': 'white', 'pts': [P(cx, cy), P(cx + 3000, cy + 1500), P(cx, cy + 3000), P(cx + 1000, cy + 1500)]})
        tri = await pg.evaluate("id=>{const it=buildSheets().flatMap(s=>s.items).find(i=>i.ann===id&&i.cover);return earClip(it.rings[0],true).map(t=>[(t[0][0]+t[1][0]+t[2][0])/3,(t[0][1]+t[1][1]+t[2][1])/3,inRings((t[0][0]+t[1][0]+t[2][0])/3,(t[0][1]+t[1][1]+t[2][1])/3,it.rings)])}", did)
        ok(len(tri) == 2 and all(t[2] for t in tri), f'dekkende pil-form: trekantene ligger inne i figuren: {tri}')
        # klikk inne i en skravert figur velger ikke figuren (bare kanten)
        hid = [x for x in (await Mo())['annots'] if x['kind'] == 'poly' and x.get('fill') == 'hatch' and x['view'] == 'plan'][0]
        xs = [q['x'] for q in hid['pts']]; ys = [q['y'] for q in hid['pts']]
        inside = await pg.evaluate("([id,q])=>{const s=buildSheets();for(const sh of s){const r=annAt(sh,q);if(r)return r}return null}", [hid['id'], [0, 0]])
        sel_in = await pg.evaluate("id=>{const s=buildSheets()[0];const it=s.items.find(i=>i.ann===id&&i.t==='p');const r=it.rings[0];const cxp=r.reduce((a,p)=>a+p[0],0)/r.length,cyp=r.reduce((a,p)=>a+p[1],0)/r.length;return annAt(s,[cxp,cyp])}", hid['id'])
        ok(sel_in != hid['id'], f'klikk midt i en skravert figur treffer ikke figuren: {sel_in}')
        await pg.keyboard.press(' ')
        # Skjul panelet på arket
        await pg.click('#bPanelHide'); await neste_bilde(pg)
        ok(await pg.locator('aside').is_hidden(), 'Skjul panelet virker på arket')
        await pg.click('#bPanelShow'); await neste_bilde(pg)
        ok(await pg.locator('aside').is_visible(), 'Panel henter det tilbake')
        ok(not errs, 'ingen feil på siden: ' + '; '.join(errs))
        await b.close()

asyncio.run(main())
