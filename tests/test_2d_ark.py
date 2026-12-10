"""2D-tegninger på tegningsarket, i PDF og i DXF (trinn 3 i den forenklede planen, 10. desember 2026, docs/plan-2d-modul.md):
view2d med linje, polylinje, sirkel, bue, tekst med flere linjer, merknad, dekkende fyll med farge og skravur, lag som er av,
påtegning på tegning-<id>, «Med på tegningsarket», tegningshodet, og DXF 1:1 per tegning (koordinater, lag, teksthøyde).
Kjør fra repo-roten: python tests/test_2d_ark.py"""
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
        pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        ev = pg.evaluate
        R = lambda c, a: ev('([c,a])=>DNTTegn.run(c,a)', [c, a])
        Mo = lambda: ev('DNTTegn.model()')
        async def feil(c, a):
            try: await R(c, a); return None
            except Exception as e: return str(e)
        await ev("DNTTegn.load({name:'2D ark',walls:[],types:null})")
        dA = await R('addDrawing', {'name': 'Detalj takfot'})
        await R('layer2d', {'dwg': dA, 'name': 'Bærende', 'w': 'cut', 'lt': 'dash'})
        await R('layer2d', {'dwg': dA, 'name': 'Skjult lag'})
        ids = await R('add2dMany', {'dwg': dA, 'els': [
            {'kind': 'line', 'ly': 'Bærende', 'a': P(0, 0), 'b': P(4000, 0)},
            {'kind': 'pline', 'closed': True, 'pts': [P(0, 500), P(1000, 500), P(1000, 1500), P(0, 1500)], 'fill': 'solid', 'fc': '#3366cc'},
            {'kind': 'circle', 'x': 2500, 'y': 1000, 'r': 500, 'fill': 'hatch', 'hs': 100},
            {'kind': 'circle', 'x': 3700, 'y': 1000, 'r': 200, 'fill': 'solid', 'edge': False},
            {'kind': 'arc', 'x': 2000, 'y': 3000, 'r': 800, 'ang': 0, 'sw': 90},
            {'kind': 'text', 'x': 100, 'y': 2500, 's': 'Første linje\nAndre linje', 'h': 200},
            {'kind': 'note', 'a': P(1000, 0), 'b': P(1500, -800), 's': 'Bjelke', 'h': 200},
            {'kind': 'line', 'ly': 'Skjult lag', 'a': P(9000, 9000), 'b': P(9500, 9000)}]})
        await R('layer2d', {'dwg': dA, 'name': 'Skjult lag', 'on': 0})

        # --- view2d ---
        L = await ev(f"view2d(DNTTegn.model().drawings.find(d=>d.id==='{dA}'),20)")
        lys = sorted({it['ly'] for it in L})
        chk(lys == ['2D_0', '2D_BAERENDE'], 'lagene heter 2D_<lag>, renset, og skjulte lag er ikke med', lys)
        bl = [it for it in L if it['t'] == 'l' and it['ly'] == '2D_BAERENDE']
        chk(len(bl) == 1 and bl[0]['dash'] == 'dash' and abs(bl[0]['w'] - 0.5) < 1e-9, 'strektype og tykkelse fra laget', bl)
        sol = [it for it in L if it['t'] == 'p' and it.get('fill') == '#3366cc']
        chk(len(sol) == 1 and sol[0].get('col') == 1 and sol[0]['w'] > 0, 'dekkende fyll med fargen og kantlinje', sol)
        cov = [it for it in L if it['t'] == 'p' and it.get('cover') == 1]
        chk(len(cov) == 1 and cov[0]['w'] == 0, 'dekkende uten farge er hvit og dekker, uten kantlinje', cov)
        hat = [it for it in L if it.get('hatch')]
        chk(8 <= len(hat) <= 16, f'skravur med 100 mm i sirkelen med diameter 1 000: {len(hat)} streker')
        arc = [it for it in L if it['t'] == 'p' and it.get('open')]
        chk(len(arc) == 1 and len(arc[0]['rings'][0]) >= 10, 'buen blir en åpen polylinje', arc)
        tx = [it for it in L if it['t'] == 't']
        chk([t['s'] for t in tx] == ['Første linje', 'Andre linje', 'Bjelke'], 'tekst med to linjer og teksten i merknaden', [t['s'] for t in tx])
        chk(abs(tx[1]['p'][1] - (2500 - 280)) < 0.01, 'andre linje står 1,4 × høyden under', tx[1]['p'])
        tri = [it for it in L if it['t'] == 'p' and it.get('fill') == '#000']
        chk(len(tri) == 1 and len(tri[0]['rings'][0]) == 3, 'pilspissen i merknaden er en svart trekant')

        # --- arket ---
        sh = await ev('DNTTegn.sheets()')
        pl = [q for s in sh for q in s['place'] if q['view'] == 'tegning-' + dA]
        chk(len(pl) == 1 and pl[0]['title'] == 'Detalj takfot', '2D-tegningen ligger på arket med navnet som tittel', [q['view'] for s in sh for q in s['place']])
        svg = ''.join(s['svg'] for s in sh)
        chk('Første linje' in svg and 'Andre linje' in svg and '2D-tegning' in svg, 'teksten og «2D-tegning» under Innhold kommer på arket')
        # påtegning på tegningen
        an = await R('addAnnot', {'view': 'tegning-' + dA, 'kind': 'text', 'p': P(0, -1500), 's': 'Snitt gjennom takfot'})
        svg = ''.join(s['svg'] for s in await ev('DNTTegn.sheets()'))
        chk(an and 'Snitt gjennom takfot' in svg, 'påtegning på tegning-<id>')
        chk('Fant ikke' in (await feil('addAnnot', {'view': 'tegning-dfinnesikke', 'kind': 'text', 'p': P(0, 0), 's': 'x'}) or ''), 'påtegning på en 2D-tegning som ikke finnes, avvises')
        # PDF og DXF av arket
        pdf = await ev('DNTTegn.toPDF()'); dxf = await ev('DNTTegn.toDXF()')
        pp = os.path.join(OUT, '2d_ark.pdf'); dp = os.path.join(OUT, '2d_ark.dxf')
        open(pp, 'wb').write(pdf.encode('latin-1')); open(dp, 'w', newline='').write(dxf)
        chk(pdf.startswith('%PDF') and '2D_BAERENDE' in dxf, 'PDF og DXF av arket med 2D-laget')
        # Med på tegningsarket av
        await R('updateDrawing', {'id': dA, 'sheet': 0})
        sh = await ev('DNTTegn.sheets()')
        chk(not any(q['view'] == 'tegning-' + dA for s in sh for q in s['place']), 'uten «Med på tegningsarket» er tegningen ikke på arket')
        await pg.keyboard.press('Control+z')
        # avkrysningen i panelet
        await pg.mouse.move(700, 450); await pg.keyboard.press('y'); await neste_bilde(pg)
        await pg.keyboard.press('Escape'); await neste_bilde(pg)
        cb = pg.locator('#d2Sheet'); chk(await cb.count() == 1 and await cb.is_checked(), 'avkrysningen vises i panelet')
        await cb.uncheck(); await neste_bilde(pg)
        d = [x for x in (await Mo())['drawings'] if x['id'] == dA][0]
        chk(not d.get('sheet'), 'avkrysningen tar tegningen av arket', d.get('sheet'))
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        chk(await pg.locator('#props [data-a=d2dxf]').count() == 1, 'knappen DXF 1:1 i panelet')

        # --- DXF 1:1 ---
        d1 = await ev(f"DNTTegn.draw2dDXF('{dA}')")
        p1 = os.path.join(OUT, '2d_ark_1til1.dxf'); open(p1, 'w', newline='').write(d1)
        chk('Snitt gjennom takfot' not in d1 and 'SKJULT_LAG' not in d1, 'DXF 1:1 er uten påtegning og uten lag som er av')
        await R('add2d', {'dwg': dA, 'kind': 'line', 'ly': 'Skjult lag', 'a': P(0, 0), 'b': P(1, 1)})
        await R('delete', {'ids': [e['id'] for e in (await Mo())['draw2d'] if e['dwg'] == dA]})
        chk('tom' in (await ev(f"(()=>{{try{{DNTTegn.draw2dDXF('{dA}');return ''}}catch(e){{return e.message}}}})()") or ''), 'tom tegning gir melding')
        # --- rettelser etter gjennomgangen ---
        dB = await R('addDrawing', {'name': 'Lag og fyll'})
        await R('layer2d', {'dwg': dB, 'name': 'Skjult'})
        await R('layer2d', {'dwg': dB, 'name': 'Et veldig langt lagnavn for detaljer i takfot'})
        await R('add2dMany', {'dwg': dB, 'els': [
            {'kind': 'line', 'ly': 'Skjult', 'a': P(0, 0), 'b': P(3000, 0)},
            {'kind': 'line', 'ly': 'Et veldig langt lagnavn for detaljer i takfot', 'a': P(0, 200), 'b': P(3000, 200)},
            {'kind': 'pline', 'closed': True, 'pts': [P(0, 500), P(1000, 500), P(1000, 1500), P(0, 1500)], 'fill': 'solid', 'fc': '#ffffff'},
            {'kind': 'pline', 'closed': True, 'pts': [P(2000, 500), P(3000, 500), P(3000, 1500), P(2000, 1500)], 'fill': 'hatch'},
            {'kind': 'circle', 'ly': 'Skjult', 'x': 1500, 'y': 3000, 'r': 400, 'fill': 'solid', 'fc': '#cc3333'}]})
        L = await ev(f"view2d(DNTTegn.model().drawings.find(d=>d.id==='{dB}'),50)")
        chk(all(len(it['ly']) <= 31 for it in L), 'lagnavnene på arket er høyst 31 tegn', sorted({it['ly'] for it in L}))
        chk(any(it.get('cover') == 1 for it in L if it['t'] == 'p'), 'hvit valgt som fyllfarge dekker som standardfyllet')
        sc = await ev(f"(DNTTegn.model().sheet.vp||{{}})['tegning-{dB}']?.scale||DNTTegn.model().sheet.scale")
        dB1 = await ev(f"DNTTegn.draw2dDXF('{dB}')"); pB = os.path.join(OUT, '2d_ark_lag.dxf'); open(pB, 'w', newline='').write(dB1)
        # rekkefølgen på arket: 2D-tegningene kommer etter snitt og fasader
        await ev("DNTTegn.load(DNTTegn.example())")
        d3 = await R('addDrawing', {'name': 'Lang detalj'})
        await R('add2d', {'dwg': d3, 'kind': 'line', 'a': P(0, 0), 'b': P(100000, 0)})
        sh = await ev('DNTTegn.sheets()'); vs = [[q['view'] for q in s['place']] for s in sh]
        chk('snitt' in vs[0] and 'tegning-' + d3 in vs[-1], '2D-tegningen skyver ikke snitt og fasader til et nytt ark', vs)
        print('ERR', errs); chk(not errs, 'ingen feil på siden', errs)
        await b.close()
    try:
        import ezdxf
        doc = ezdxf.readfile(p1); msp = doc.modelspace()
        chk(len(doc.audit().errors) == 0, 'DXF 1:1: ezdxf audit uten feil')
        lines = [e for e in msp.query('LINE') if e.dxf.layer == 'BAERENDE']
        chk(len(lines) == 1 and abs(lines[0].dxf.start.x) < 0.01 and abs(lines[0].dxf.end.x - 4000) < 0.01 and abs(lines[0].dxf.start.y) < 0.01, 'DXF 1:1: koordinatene slik de er i tegningen (mm)', [(e.dxf.start, e.dxf.end) for e in lines])
        chk(lines and lines[0].dxf.linetype == 'DASHED', 'DXF 1:1: strektypen fra laget')
        chk({'0', 'BAERENDE'} <= {l.dxf.name for l in doc.layers}, 'DXF 1:1: lagene i lagtabellen', [l.dxf.name for l in doc.layers])
        tt = {e.dxf.text: e for e in msp.query('TEXT')}
        chk('Andre linje' in tt and abs(tt['Andre linje'].dxf.height - 200 * 0.72) < 0.01 and abs(tt['Andre linje'].dxf.insert.y - 2220) < 0.01, 'DXF 1:1: tekst med linjeskift og teksthøyde × 0,72', {k: (v.dxf.insert, v.dxf.height) for k, v in tt.items()})
        db = ezdxf.readfile(pB); mb = db.modelspace(); lay = {l.dxf.name: l for l in db.layers}
        chk('2D_SKJULT' in lay and lay['2D_SKJULT'].dxf.linetype == 'CONTINUOUS' and 'SKJULT' not in {e.dxf.layer for e in mb}, 'DXF 1:1: laget Skjult får 2D_ foran og er heltrukket', sorted(lay))
        chk(all(len(n) <= 31 for n in lay), 'DXF 1:1: lagnavnene er høyst 31 tegn')
        so = [e for e in mb.query('SOLID')]
        chk(any(e.dxf.color == 255 for e in so), 'DXF 1:1: hvit fyllfarge blir dekkende (ACI 255)')
        chk(any(e.dxf.layer == '2D_SKJULT' and e.dxf.color != 255 for e in so) and not any(e.dxf.layer == 'SKRAVUR' for e in so), 'DXF 1:1: farget fyll ligger på laget til figuren, ikke SKRAVUR', sorted({(e.dxf.layer, e.dxf.color) for e in so}))
        hl = [e for e in mb.query('LINE') if e.dxf.layer == '0' and 2000 < e.dxf.start.x < 3001 and 500 <= e.dxf.start.y <= 1500]
        chk(0 < len(hl) <= 2 * 1000 / (2 * sc) + 4, f'DXF 1:1: skravuren etter målestokken på arket (1:{sc}): {len(hl)} streker')
        chk(abs(db.header.get('$LTSCALE', 1) - sc) < 1e-9, f'DXF 1:1: $LTSCALE er målestokken (1:{sc})', db.header.get('$LTSCALE'))
        doc2 = ezdxf.readfile(dp); chk(len(doc2.audit().errors) == 0 and '2D_BAERENDE' in [l.dxf.name for l in doc2.layers], 'DXF av arket: audit uten feil, 2D-laget i lagtabellen')
    except ImportError: print('SKIP ezdxf ikke installert')
    try:
        import fitz
        t = fitz.open(pp)[0].get_text(); chk('Første linje' in t and 'Andre linje' in t and 'Bjelke' in t, 'PDF: teksten fra 2D-tegningen kan leses')
    except ImportError: print('SKIP pymupdf ikke installert')
    print(f'\n{ok} OK, {fail} FAIL'); sys.exit(1 if fail else 0)

asyncio.run(main())
