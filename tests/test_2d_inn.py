"""2D-tegninger: planen som bakgrunn (trinn 4) og DXF inn som streker (trinn 5), 10. desember 2026, docs/plan-2d-modul.md.
Kjør fra repo-roten: python tests/test_2d_inn.py"""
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
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ut'); os.makedirs(OUT, exist_ok=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        ev = pg.evaluate
        R = lambda c, a: ev('([c,a])=>DNTTegn.run(c,a)', [c, a])
        Mo = lambda: ev('DNTTegn.model()')
        await ev("localStorage.setItem('dnttegn.snap',JSON.stringify({grid:0}))")
        await ev("DNTTegn.load(DNTTegn.example())")
        m = await Mo(); lg = [l for l in m['levels'] if l['z'] == 0][0]['id']
        w0 = m['walls'][0]
        # --- planen som bakgrunn ---
        dA = await R('addDrawing', {'name': 'Detalj mot planen'})
        await pg.mouse.move(700, 450); await pg.keyboard.press('y'); await neste_bilde(pg)
        chk(await pg.locator('#d2Bg').count() == 1, 'panelet har valget av bakgrunn')
        await pg.select_option('#d2Bg', lg); await neste_bilde(pg)
        chk((await Mo())['drawings'][-1]['bg'] == {'lvl': lg}, 'bakgrunnen velges i panelet')
        await pg.keyboard.press('f'); await neste_bilde(pg)
        BG = lambda x, y, t: ev(f"([x,y,t])=>d2BgNear(DNTTegn.model().drawings.find(d=>d.id==='{dA}'),{{x,y}},t)", [x, y, t])
        near = await BG(w0['a']['x'], w0['a']['y'], 400)
        chk(len(near) > 0, 'hjørnene i planen er med i bakgrunnen', near[:3])
        chk(await ev(f"(()=>{{const a=DNTTegn._toS({{x:-1e5,y:0}}),b=DNTTegn._toS({{x:1e5,y:0}});return b.x-a.x<1e5}})()"), 'F viser bakgrunnen i en tom tegning')
        await pg.screenshot(path=os.path.join(OUT, '2d_bakgrunn.png'))
        # festing: start en linje rett ved et hjørne i planen
        q = near[0]; s = await ev('p=>DNTTegn._toS(p)', q)
        await pg.keyboard.press('l'); await pg.mouse.move(s['x'] + 3, s['y'] - 2); await neste_bilde(pg)
        await pg.mouse.click(s['x'] + 3, s['y'] - 2); await neste_bilde(pg)
        s2 = await ev('p=>DNTTegn._toS(p)', P(q['x'] + 3000, q['y'] + 1234))
        await pg.mouse.move(s2['x'], s2['y']); await pg.mouse.click(s2['x'], s2['y']); await neste_bilde(pg)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await neste_bilde(pg)
        ln = [e for e in (await Mo())['draw2d'] if e['dwg'] == dA and e['kind'] == 'line']
        chk(ln and abs(ln[0]['a']['x'] - q['x']) < 0.01 and abs(ln[0]['a']['y'] - q['y']) < 0.01, 'linjen fester seg til hjørnet i planen', (ln[:1], q))
        # bakgrunnen kan ikke velges
        await pg.mouse.click(s['x'], s['y']); await neste_bilde(pg)
        sel = await ev('DNTTegn.selection()') if await ev("typeof DNTTegn.selection==='function'") else []
        chk(all(str(i).startswith('y') for i in sel), 'bakgrunnen kan ikke velges', sel)
        # følger modellen
        await R('addWall', {'a': P(30000, 30000), 'b': P(34000, 30000)})
        chk(len(await BG(30000, 30000, 400)) > 0, 'bakgrunnen følger endringer i planen')
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        chk(len(await BG(30000, 30000, 400)) == 0, 'og angre')
        # ikke på arket
        await R('updateDrawing', {'id': dA, 'sheet': 1})
        L1 = await ev(f"view2d(DNTTegn.model().drawings.find(d=>d.id==='{dA}'),50).length")
        chk(L1 == len([e for e in (await Mo())['draw2d'] if e['dwg'] == dA]), 'bakgrunnen kommer ikke på arket', L1)
        # etasjen slettes: bakgrunnen blir borte
        up = await R('addLevel', {'name': 'Loft'})
        await R('updateDrawing', {'id': dA, 'bg': up}); await R('deleteLevel', {'id': up})
        chk((await Mo())['drawings'][-1]['bg'] is None and len(await BG(w0['a']['x'], w0['a']['y'], 400)) == 0, 'bakgrunnen blir borte når etasjen slettes')
        # --- DXF inn ---
        import ezdxf
        doc = ezdxf.new('R2000'); doc.header['$INSUNITS'] = 4; msp = doc.modelspace()
        doc.layers.add('VEGG', linetype='DASHED'); doc.layers.add('SKJULT').off(); doc.layers.add('Ærlig lag')
        msp.add_line((0, 0), (5000, 0), dxfattribs={'layer': 'VEGG'})
        msp.add_lwpolyline([(0, 1000, 0, 0, 0), (2000, 1000, 0, 0, 1), (2000, 3000, 0, 0, 0), (0, 3000, 0, 0, 0)], format='xyseb', close=True, dxfattribs={'layer': 'Ærlig lag'})
        msp.add_circle((4000, 2000), 500, dxfattribs={'layer': 'SKJULT'})
        msp.add_arc((7000, 0), 1000, 0, 90)
        msp.add_text('Bærende vegg %%c100', dxfattribs={'height': 180, 'layer': 'VEGG'}).set_placement((100, -500))
        msp.add_mtext('Linje 1\\PLinje 2', dxfattribs={'char_height': 100, 'insert': (3000, -1000), 'attachment_point': 7})
        blk = doc.blocks.new('DOR'); blk.add_line((0, 0), (900, 0)); blk.add_arc((0, 0), 900, 0, 90)
        msp.add_blockref('DOR', (10000, 0), dxfattribs={'layer': 'VEGG'})
        msp.add_blockref('DOR', (15000, 0), dxfattribs={'layer': 'VEGG', 'xscale': -1})
        msp.add_ellipse((0, 8000), (1000, 0), 0.5)
        h = msp.add_hatch(); h.paths.add_polyline_path([(0, 0), (100, 0), (100, 100)])
        pd = os.path.join(OUT, '2d_inn_test.dxf'); doc.saveas(pd)
        byt = list(open(pd, 'rb').read())
        r = await ev("([b,n])=>DNTTegn.dxfTil2d(dxfDecode(new Uint8Array(b)),n)", [byt, 'Testtegning'])
        m = await Mo(); dI = r['id']; E = [e for e in m['draw2d'] if e['dwg'] == dI]; dw = [d for d in m['drawings'] if d['id'] == dI][0]
        chk(r['n'] == len(E) == 10, 'alle strekene er lest inn (blokkene sprengt)', (r, len(E)))
        chk(r['skip'].get('HATCH') == 1 and r['skip'].get('ELLIPSE') == 1, 'det som ikke leses, telles', r['skip'])
        chk(dw['sheet'] == 0 and dw['name'] == 'Testtegning', 'tegningen er ikke på arket', dw)
        chk(dw['layers'].get('SKJULT', {}).get('on') == 0 and dw['layers']['VEGG']['lt'] == 'dash' and 'Ærlig lag' in dw['layers'], 'lagene med av og på, strektype og æøå', dw['layers'])
        ln = [e for e in E if e['kind'] == 'line' and not e.get('grp')]
        chk(len(ln) == 1 and ln[0]['a'] == P(0, 0) and ln[0]['b'] == P(5000, 0) and ln[0]['ly'] == 'VEGG', 'linjen i mm på laget sitt', ln)
        pl = [e for e in E if e['kind'] == 'pline'][0]
        chk(pl['closed'] == 1 and len(pl['pts']) == 4 and pl['pts'][1].get('bu') == 1, 'polylinjen med bue (bulge)', pl)
        tx = {e['s']: e for e in E if e['kind'] == 'text'}
        chk('Bærende vegg Ø100' in tx and abs(tx['Bærende vegg Ø100']['h'] - 250) < 0.2, 'TEXT med Ø og høyden delt på 0,72', list(tx))
        chk('Linje 1\nLinje 2' in tx, 'MTEXT med linjeskift', list(tx))
        G = {}
        for e in E:
            if e.get('grp'): G.setdefault(e['grp'], []).append(e)
        chk(len(G) == 2 and all(len(v) == 2 for v in G.values()) and all(e['ly'] == 'VEGG' for v in G.values() for e in v), 'hver blokk er én gruppe, lag 0 arver laget', {k: [e['kind'] for e in v] for k, v in G.items()})
        import math
        def ends(a):
            a0, a1 = math.radians(a['ang']), math.radians(a['ang'] + a['sw'])
            return sorted([(round(a['x'] + a['r'] * math.cos(t)), round(a['y'] + a['r'] * math.sin(t))) for t in (a0, a1)])
        arcs = [e for e in E if e['kind'] == 'arc' and e.get('grp')]
        ae = sorted([ends(a) for a in arcs])
        chk(ae == sorted([[(10000, 900), (10900, 0)], [(14100, 0), (15000, 900)]]), 'buen i den speilede blokken er speilet', ae)
        # rettelser etter gjennomgangen: smultring, ekstrusjon på LINE, loddrett justering, ^ i MTEXT, lange MTEXT
        doc2 = ezdxf.new('R2000'); doc2.header['$INSUNITS'] = 4; m2 = doc2.modelspace()
        m2.add_lwpolyline([(0, 0, 0, 0, 1), (100, 0, 0, 0, 1)], format='xyseb', close=True)
        m2.add_line((1000, 0), (2000, 0), dxfattribs={'extrusion': (0, 0, -1)})
        t = m2.add_text('Midt', dxfattribs={'height': 100}); t.set_placement((5000, 5000), align=ezdxf.enums.TextEntityAlignment.MIDDLE_CENTER)
        m2.add_mtext('BRA 23 m\\S2^;', dxfattribs={'char_height': 100, 'insert': (0, 9000)})
        m2.add_mtext('ord ' * 100, dxfattribs={'char_height': 100, 'insert': (0, 12000)})
        p2 = os.path.join(OUT, '2d_inn_rett.dxf'); doc2.saveas(p2)
        r2 = await ev("([b,n])=>DNTTegn.dxfTil2d(dxfDecode(new Uint8Array(b)),n)", [list(open(p2, 'rb').read()), 'Rett'])
        E2 = [e for e in (await Mo())['draw2d'] if e['dwg'] == r2['id']]
        sm = [e for e in E2 if e['kind'] == 'pline']
        chk(sm and len(sm[0]['pts']) == 3 and sm[0]['pts'][0].get('bu') == 1, 'smultring (to punkter med bue) leses', sm)
        l2 = [e for e in E2 if e['kind'] == 'line']
        chk(l2 and l2[0]['a']['x'] == 1000, 'ekstrusjon speiler ikke linjer', l2)
        tm = [e for e in E2 if e['kind'] == 'text' and e['s'] == 'Midt']
        chk(tm and tm[0]['al'] == 'c' and abs(tm[0]['y'] - 4950) < 1, 'midtstilt tekst får grunnlinjen under midten', tm)
        T2 = [e['s'] for e in E2 if e['kind'] == 'text']
        chk('BRA 23 m²' in T2, 'opphøyd 2 i MTEXT', T2)
        chk(any(s.startswith('ord ord') and 'ordord' not in s for s in T2), 'lang MTEXT beholder mellomrommene', [s[:60] for s in T2])
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        # ett angresteg
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        m = await Mo(); chk(not any(d['id'] == dI for d in m['drawings']) and not any(e['dwg'] == dI for e in m['draw2d']), 'angre tar bort hele importen')
        await pg.keyboard.press('Control+y'); await neste_bilde(pg)
        chk(any(d['id'] == dI for d in (await Mo())['drawings']), 'gjør om gir den tilbake')
        # rundtur: DXF 1:1 ut gir de samme linjene
        d1 = await ev(f"DNTTegn.draw2dDXF('{dI}')"); p1 = os.path.join(OUT, '2d_inn_rundtur.dxf'); open(p1, 'w', newline='').write(d1)
        d2 = ezdxf.readfile(p1); L2 = [(tuple(round(v) for v in e.dxf.start)[:2], tuple(round(v) for v in e.dxf.end)[:2]) for e in d2.modelspace().query('LINE') if e.dxf.layer == 'VEGG']
        chk(((0, 0), (5000, 0)) in L2, 'rundtur gjennom DXF 1:1', L2[:4])
        # cp850 (tegninger fra DOS-tiden)
        raw = '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nTEXT\n8\n0\n10\n0\n20\n0\n40\n100\n1\nSør for Åsen, ærlig\n0\nENDSEC\n0\nEOF\n'
        t850 = await ev("b=>dxfDecode(new Uint8Array(b))", list(raw.encode('cp850')))
        t1252 = await ev("b=>dxfDecode(new Uint8Array(b))", list(raw.encode('cp1252')))
        chk('Sør for Åsen, ærlig' in t850 and 'Sør for Åsen, ærlig' in t1252, 'tegnsettet: cp850 og windows-1252 kjennes igjen')
        tu = await ev("b=>dxfDecode(new Uint8Array(b))", list(raw.replace('AC1009', 'AC1027').encode('utf-8')))
        chk('Sør for Åsen, ærlig' in tu, 'AC1021 og nyere leses som UTF-8')
        # knappen i panelet
        await ev("DNTTegn.mainView('d2')"); await neste_bilde(pg)
        n0 = len((await Mo())['drawings'])
        async with pg.expect_file_chooser() as fc:
            await pg.click('#props [data-a=d2imp]')
        await (await fc.value).set_files(pd); await pg.wait_for_function(f"DNTTegn.model().drawings.length>{n0}"); await neste_bilde(pg)
        m = await Mo(); chk(m['drawings'][-1]['name'] == '2d_inn_test' and (await ev('DNTTegn._d2()'))['cur'] == m['drawings'][-1]['id'], 'Les inn DXF i panelet lager og viser tegningen', m['drawings'][-1]['name'])
        await pg.screenshot(path=os.path.join(OUT, '2d_inn.png'))
        print('ERR', errs); chk(not errs, 'ingen feil på siden', errs)
        await b.close()
    print(f'{ok} OK, {fail} FAIL')

asyncio.run(main())
