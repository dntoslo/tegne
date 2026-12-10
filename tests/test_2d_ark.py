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
        # --- utsnitt og kopier av visningen ---
        dC = await R('addDrawing', {'name': 'Utsnitt'}); vk = 'tegning-' + dC
        await R('add2dMany', {'dwg': dC, 'els': [
            {'kind': 'line', 'a': P(0, 0), 'b': P(10000, 0)},
            {'kind': 'pline', 'closed': True, 'pts': [P(0, 1000), P(4000, 1000), P(4000, 3000), P(0, 3000)], 'fill': 'solid', 'fc': '#3366cc'},
            {'kind': 'text', 'x': 500, 'y': 2000, 's': 'Inne', 'h': 200},
            {'kind': 'text', 'x': 8000, 'y': 2000, 's': 'Ute', 'h': 200}]})
        CL = {'x0': -500, 'y0': -500, 'x1': 2000, 'y1': 4000}
        await R('setSheet', {'vp': {vk: {'clip': CL}}})
        chk((await Mo())['sheet']['vp'][vk]['clip'] == CL, 'utsnittet lagres på visningen')
        L = await ev(f"view2d(DNTTegn.model().drawings.find(d=>d.id==='{dC}'),50,false,{{x0:-500,y0:-500,x1:2000,y1:4000}},'{vk}')")
        ln = [it for it in L if it['t'] == 'l']
        chk(len(ln) == 1 and abs(ln[0]['b'][0] - 2000) < 0.01 and abs(ln[0]['a'][0]) < 0.01, 'linjen kuttes ved kanten av utsnittet', ln)
        fl = [it for it in L if it['t'] == 'p' and it.get('fill') == '#3366cc']
        chk(fl and max(q[0] for it in fl for r in it['rings'] for q in r) <= 2000.01 and fl[0]['w'] == 0, 'fyllet skjæres mot utsnittet', fl)
        eg = [it for it in L if it['t'] == 'p' and not it.get('fill')]
        chk(len(eg) == 1 and eg[0]['open'] and len(eg[0]['rings'][0]) == 4 and max(q[0] for q in eg[0]['rings'][0]) <= 2000.01, 'kanten blir én åpen strek innenfor', eg)
        chk([it['s'] for it in L if it['t'] == 't'] == ['Inne'], 'tekst utenfor utsnittet tas ikke med')
        sh = await ev('DNTTegn.sheets()'); pl = [q for s_ in sh for q in s_['place'] if q['view'] == vk][0]
        chk([pl['x0'], pl['y0'], pl['x1'], pl['y1']] == [-500, -500, 2000, 4000], 'rammen til tegningen på arket er utsnittet', pl)
        chk('Error' in (await feil('setSheet', {'vp': {'snitt': {'clip': CL}}}) or 'Error') and 'bare' in (await feil('setSheet', {'vp': {'snitt': {'clip': CL}}}) or ''), 'utsnitt bare på 2D-tegninger')
        chk('minst 10' in (await feil('setSheet', {'vp': {vk: {'clip': {'x0': 0, 'y0': 0, 'x1': 5, 'y1': 100}}}}) or ''), 'for lite utsnitt avvises')
        # kopi
        c2 = await R('copyView2d', {'view': vk})
        m = await Mo()
        chk(c2 == vk + '.2' and m['sheet']['vp'][c2]['clip'] == CL, 'kopien får samme utsnitt', (c2, m['sheet']['vp'].get(c2)))
        await R('setSheet', {'vp': {c2: {'clip': {'x0': 7000, 'y0': 1000, 'x1': 10500, 'y1': 2500}}}})
        a2 = await R('addAnnot', {'view': c2, 'kind': 'text', 'p': P(7500, 2200), 's': 'Detalj B'})
        sh = await ev('DNTTegn.sheets()'); ps = {q['view']: q for s_ in sh for q in s_['place']}
        chk(c2 in ps and ps[c2]['title'] == 'Utsnitt (2)' and vk in ps, 'begge visningene ligger på arket', list(ps))
        svg = ''.join(s_['svg'] for s_ in sh)
        chk('Ute' in svg and 'Inne' in svg and 'Detalj B' in svg, 'kopien viser en annen del av tegningen, med egen påtegning')
        chk('Hovedvisningen' in (await feil('deleteView2d', {'view': vk}) or ''), 'hovedvisningen kan ikke slettes')
        await R('deleteView2d', {'view': c2}); m = await Mo()
        chk(c2 not in m['sheet']['vp'] and not any(n['view'] == c2 for n in m['annots']) and 'views' not in [d for d in m['drawings'] if d['id'] == dC][0], 'kopien slettes med påtegningen')
        await pg.keyboard.press('Control+z'); m = await Mo()
        chk(c2 in m['sheet']['vp'] and any(n['view'] == c2 for n in m['annots']), 'angre gir kopien tilbake')
        # lagre og åpne
        await ev("DNTTegn.load(JSON.parse(JSON.stringify(DNTTegn.model())))")
        chk(any(q['view'] == c2 for s_ in await ev('DNTTegn.sheets()') for q in s_['place']), 'kopien er med etter lagre og åpne')
        # Beskjær på arket med musa: hele tegningen svakt, dra rektangel
        await ev("DNTTegn.mainView('sheet')"); await neste_bilde(pg)
        await pg.click(f'#props td[data-vsel="{vk}"]'); await neste_bilde(pg)
        await pg.click('#viewOpts [data-a=v2clip]'); await neste_bilde(pg)
        chk(await pg.locator('.annOv g[opacity="0.3"]').count() == 1, 'Beskjær viser hele tegningen svakt')
        sh = await ev('DNTTegn.sheets()'); si = [i for i, s_ in enumerate(sh) if any(q['view'] == vk for q in s_['place'])][0]
        pl = [q for q in sh[si]['place'] if q['view'] == vk][0]; k = (pl['x1'] - pl['x0']) / pl['paper'][2]
        tp = lambda x, y: [pl['paper'][0] + (x - pl['x0']) / k, pl['paper'][1] + (pl['y1'] - y) / k]
        cl = lambda q: ev("([i,x,y])=>{const svg=document.querySelectorAll('#sheetWrap figure')[i].querySelector('svg');const p=svg.createSVGPoint();p.x=x;p.y=y;const r=p.matrixTransform(svg.getScreenCTM());return{x:r.x,y:r.y}}", [si, q[0], q[1]])
        s0 = await cl(tp(-200, 3500))
        await ev("y=>{document.querySelector('#sheetWrap').scrollTop+=y-250}", s0['y']); await neste_bilde(pg)
        s0 = await cl(tp(-200, 3500)); s1 = await cl(tp(3000, -300))
        await pg.mouse.move(s0['x'], s0['y']); await pg.mouse.down(); await pg.mouse.move(s1['x'], s1['y'], steps=5); await pg.mouse.up(); await neste_bilde(pg)
        c = (await Mo())['sheet']['vp'][vk]['clip']
        chk(abs(c['x0'] + 200) < 3 * k and abs(c['x1'] - 3000) < 3 * k and abs(c['y0'] + 300) < 3 * k and abs(c['y1'] - 3500) < 3 * k, 'utsnittet dras på arket (også utenfor det som vises)', c)
        chk(await pg.locator('.annOv g[opacity="0.3"]').count() == 0, 'Beskjær avsluttes når rektangelet er dratt')
        await pg.click('#viewOpts [data-a=v2clip]'); await pg.keyboard.press('Escape'); await neste_bilde(pg)
        chk(await pg.locator('.annOv g[opacity="0.3"]').count() == 0 and (await Mo())['sheet']['vp'][vk]['clip'] == c, 'Esc avbryter Beskjær')
        await pg.click('#viewOpts [data-a=v2clip]'); await neste_bilde(pg)
        await pg.mouse.move(5, 5); await pg.mouse.move(s0['x'], s0['y']); await neste_bilde(pg)
        chk(await pg.locator('.annOv g[opacity="0.3"]').count() == 1, 'tegningen vises svakt igjen etter at musa har vært utenfor arket')
        await pg.keyboard.press('x'); await neste_bilde(pg)
        chk(await pg.locator('.annOv g[opacity="0.3"]').count() == 0, 'et verktøy avslutter Beskjær')
        await pg.keyboard.press('Escape'); await pg.click('#viewOpts [data-a=v2clip]'); await neste_bilde(pg)
        await pg.mouse.click(s0['x'], s0['y'], button='right'); await neste_bilde(pg)
        chk(await pg.locator('.annOv g[opacity="0.3"]').count() == 0 and (await Mo())['sheet']['vp'][vk]['clip'] == c, 'høyreklikk avbryter Beskjær')
        await pg.click(f'#props td[data-vsel="{vk}"]'); await neste_bilde(pg)
        await pg.click('#viewOpts [data-a=v2all]'); await neste_bilde(pg)
        chk('clip' not in (await Mo())['sheet']['vp'].get(vk, {}), 'Hele tegningen tar bort utsnittet')
        # fast plass: det som vises, blir stående på arket når utsnittet endres
        await R('setSheet', {'vp': {vk: {'x': 30, 'y': 30, 's': si}}}); await neste_bilde(pg)
        sh = await ev('DNTTegn.sheets()'); pl = [q for q in sh[si]['place'] if q['view'] == vk][0];
        k = (pl['x1'] - pl['x0']) / pl['paper'][2]; before = [pl['paper'][0] + (500 - pl['x0']) / k, pl['paper'][1] + (pl['y1'] - 2000) / k]
        await pg.click(f'#props td[data-vsel="{vk}"]'); await pg.click('#viewOpts [data-a=v2clip]'); await neste_bilde(pg)
        tp = lambda x, y: [pl['paper'][0] + (x - pl['x0']) / k, pl['paper'][1] + (pl['y1'] - y) / k]
        s0 = await cl(tp(200, 2600))
        await ev("y=>{document.querySelector('#sheetWrap').scrollTop+=y-250}", s0['y']); await neste_bilde(pg)
        s0 = await cl(tp(200, 2600)); s1 = await cl(tp(3800, 1200))
        await pg.mouse.move(s0['x'], s0['y']); await pg.mouse.down(); await pg.mouse.move(s1['x'], s1['y'], steps=5); await pg.mouse.up(); await neste_bilde(pg)
        sh = await ev('DNTTegn.sheets()'); pl2 = [q for q in sh[si]['place'] if q['view'] == vk][0]
        after = [pl2['paper'][0] + (500 - pl2['x0']) / k, pl2['paper'][1] + (pl2['y1'] - 2000) / k]
        chk(abs(after[0] - before[0]) < 1 and abs(after[1] - before[1]) < 1, 'med fast plass står innholdet i ro når det beskjæres', (before, after))
        # kuttet pilspiss blir flate i DXF fra arket
        dN = await R('addDrawing', {'name': 'Pil'})
        await R('add2d', {'dwg': dN, 'kind': 'note', 'a': P(0, 0), 'b': P(2000, 0), 's': 'Pil'})
        L = await ev(f"view2d(DNTTegn.model().drawings.find(d=>d.id==='{dN}'),50,false,{{x0:50,y0:-1000,x1:3000,y1:1000}},'tegning-{dN}')")
        pa = [it for it in L if it['t'] == 'p' and it.get('fill') == '#000']
        tri = await ev("r=>earClip(r,true).length", pa[0]['rings'][0]) if pa else 0
        chk(pa and len(pa[0]['rings'][0]) >= 4 and pa[0].get('ex') == 1 and tri >= 2, 'kuttet pilspiss trianguleres i DXF', (pa, tri))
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
