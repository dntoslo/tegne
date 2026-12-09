"""Tegningsark: plan, snitt og fasader i 1:100 med PDF- og DXF-eksport.
Krever i tillegg: pip install ezdxf pymupdf (pymupdf brukes til å lage PNG av PDF-en for øyekontroll)."""
import asyncio, os, sys, re
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1600,'height':1000})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await route(pg)
        await pg.goto(INDEX); await pg.wait_for_timeout(700)
        sh = await pg.evaluate('DNTTegn.sheets()')
        ok(len(sh)==1, f'eksempelet får plass på ett A3-ark: {len(sh)} ark')
        views = [v for s in sh for v in s['views']]
        ok(views.count('plan')==1 and views.count('snitt')==1 and views.count('fasade')==4, f'plan, snitt og fire fasader: {views}')
        svg = sh[0]['svg']
        for t in ['PLAN','SNITT A-A','FASADE MOT NORD','FASADE MOT SØR','FASADE MOT ØST','FASADE MOT VEST','1:100','Møne','Gesims','Terreng','±0,00','101 Sov','m²','8000','5000','Tiltakshaver','DNT Oslo og Omegn','Slettningsbu']:
            ok(t in svg, 'arket har '+t)
        open(os.path.join(OUT,'tegningsark.svg'),'w',encoding='utf-8').write(svg)
        # tegningshode og snitt går gjennom kommandoene
        await pg.evaluate("DNTTegn.run('setSheet',{gnr:'45/2',kommune:'Lesja',drawn:'JLo',kote:'1052,3',cut:{pos:1500}})")
        m = await pg.evaluate('DNTTegn.model()')
        ok(m['sheet']['gnr']=='45/2' and m['sheet']['cut']['pos']==1500, 'setSheet lagres i modellen')
        svg2 = (await pg.evaluate('DNTTegn.sheets()'))[0]['svg']
        ok('c+1052,30' in svg2 and 'Gnr/bnr 45/2, Lesja' in svg2, 'kote og eiendom vises i tegningen')
        try:
            await pg.evaluate("DNTTegn.run('setSheet',{scale:75})"); ok(False,'ugyldig målestokk avvist')
        except Exception: ok(True,'ugyldig målestokk avvist')
        await pg.evaluate("DNTTegn.run('setSheet',{scale:50})")
        n50 = len(await pg.evaluate('DNTTegn.sheets()'))
        ok(n50>1, f'1:50 på A3 deles på flere ark: {n50}')
        await pg.evaluate("DNTTegn.run('setSheet',{scale:100,kote:'',gnr:'',kommune:'',drawn:'',cut:{pos:''}})")
        # forenklet plan i 1:1: brukes også som eksempelfil i eksempler/ (python tests/test_tegningsark.py --skriv-repo lager den på nytt, ellers til tests/ut/repo/)
        pdxf = await pg.evaluate('DNTTegn.planDXF()')
        open(repo_fil('eksempler','Slettningsbu sikringshytte plan.dxf'),'w',newline='').write(pdxf)
        n0 = await pg.evaluate("t=>{DNTTegn.loadDXF(t,'plan.dxf');return 1}", pdxf)
        ok('LINE' in pdxf and 'KONTUR' in pdxf and '101 Sov' in pdxf and 'MAAL' not in pdxf.split('ENTITIES')[1], 'forenklet plan-DXF uten mål, med vegger og romtekster')
        pdf = await pg.evaluate('DNTTegn.toPDF()')
        dxf = await pg.evaluate('DNTTegn.toDXF()')
        open(os.path.join(OUT,'tegningsark.pdf'),'wb').write(pdf.encode('latin-1'))
        open(os.path.join(OUT,'tegningsark.dxf'),'w',newline='').write(dxf)
        ok(pdf.startswith('%PDF-1.4') and pdf.rstrip().endswith('%%EOF'), 'PDF har hode og slutt')
        # xref-tabellen peker på riktige objekter
        xr = int(re.search(r'startxref\n(\d+)', pdf).group(1)); offs=[int(l[:10]) for l in pdf[xr:].split('\n')[3:] if re.match(r'^\d{10} 00000 n',l)]
        ok(all(pdf[o:].startswith(f'{i+1} 0 obj') for i,o in enumerate(offs)), f'PDF xref stemmer ({len(offs)} objekter)')
        # visning i programmet
        await pg.click('#bSheet'); await pg.wait_for_timeout(400)
        ok(await pg.locator('#sheetWrap svg').count()==1, 'arkvisning vises i programmet')
        ok(await pg.locator('#props h2').inner_text()=='Tegningsark', 'panelet viser innstillinger for arket')
        await pg.fill('#props input[data-f=addr]','Slettningsvegen 1'); await pg.press('#props input[data-f=addr]','Enter'); await pg.wait_for_timeout(300)
        ok('Slettningsvegen 1' in await pg.locator('#sheetWrap').inner_html(), 'adresse fra panelet kommer på arket')
        await pg.locator('#sheetWrap').screenshot(path=os.path.join(OUT,'tegningsark_visning.png'))
        await pg.keyboard.press('w'); await pg.wait_for_timeout(100)
        ok(await pg.locator('#sheetWrap').is_visible(), 'W i arkvisningen blir i arket')
        await pg.click('#bSheet'); await pg.wait_for_timeout(100)
        ok(await pg.locator('#sheetWrap').is_hidden(), 'Tegningsark-knappen går tilbake til planen')
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(100)
        m = await pg.evaluate('DNTTegn.model()'); ok(m['sheet']['addr']=='', 'angre virker på tegningshodet')
        print('ERR',errs); await b.close()
    try:
        import ezdxf, ezdxf.bbox
        doc = ezdxf.readfile(os.path.join(OUT,'tegningsark.dxf')); msp=doc.modelspace()
        c = {}
        for e in msp: c[e.dxftype()] = c.get(e.dxftype(),0)+1
        ok(c.get('LINE',0)>200 and c.get('TEXT',0)>30 and c.get('SOLID',0)>10, f'DXF leses av ezdxf: {c}')
        txt = ' '.join(e.dxf.text for e in msp.query('TEXT'))
        ok('\\U+00D8' in txt or 'Ø' in txt, 'DXF-tekst med æøå')
        aud = doc.audit(); ok(len(aud.errors)==0, f'ezdxf audit: {len(aud.errors)} feil')
        pd = ezdxf.readfile(repo_fil('eksempler','Slettningsbu sikringshytte plan.dxf')); ext = ezdxf.bbox.extents(pd.modelspace())
        ok(pd.audit().has_errors is False and abs(ext.extmin.x-0)<600 and abs(ext.extmax.x-8000)<1200, f'plan-DXF i mm 1:1: x {round(ext.extmin.x)}..{round(ext.extmax.x)}, y {round(ext.extmin.y)}..{round(ext.extmax.y)}')
    except ImportError: print('SKIP ezdxf ikke installert')
    try:
        import fitz
        d = fitz.open(os.path.join(OUT,'tegningsark.pdf')); ok(d.page_count==1 and abs(d[0].rect.width-420/25.4*72)<1, f'PDF A3 liggende: {d[0].rect}')
        t = d[0].get_text(); ok('FASADE MOT SØR' in t and 'Møne' in t, 'PDF-tekst med æøå kan leses')
        d[0].get_pixmap(dpi=150).save(os.path.join(OUT,'tegningsark_pdf.png'))
    except ImportError: print('SKIP pymupdf ikke installert')
asyncio.run(main())
