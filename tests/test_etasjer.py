"""Flere etasjer og dekker (bjelkelag og etasjeskiller): plan per etasje, høyder, rom, tak, tegningsark og IFC."""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':950})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(700)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        m=await Mo(); ok(len(m['levels'])==1 and all(w['lvl']=='L1' for w in m['walls']), 'eksempelet har én etasje, alt i 1. etasje')
        l1=m['levels'][0]['id']; ext1=[w for w in m['walls'] if w['type']=='yv96']
        # gulvbjelkelag i 1. etasje, mellom ytterveggene
        s1=await R('addSlab',{'kind':'bjelkelag','wall':ext1[0]['id'],'thick':270,'jh':223,'jb':48,'cc':600})
        si=await pg.evaluate('id=>DNTTegn.slab(id)',s1)
        ok(si['top']==0 and si['bot']==-270 and si['joists']>=8, f"gulvbjelkelag 270 mm under gulvet med bjelker c/c 600: {si}")
        ok(abs(si['area']-7.8*4.8)<0.2, f"bjelkelaget ligger mellom ytterveggene (7,8 × 4,8 m): {si['area']} m²")
        # ny etasje over
        l2=await R('addLevel',{}); m=await Mo(); L2=[l for l in m['levels'] if l['id']==l2][0]
        ok(len(m['levels'])==2 and L2['z']==2350 and L2['name']=='2. etasje', f"2. etasje på +2350 (vegg 2100 + etasjeskiller 250): {L2}")
        w2=[w for w in m['walls'] if w['lvl']==l2]; ok(len(w2)==4, f'ytterveggene kopiert til 2. etasje: {len(w2)}')
        es=[s for s in m['slabs'] if s['lvl']==l2]; ok(len(es)==1 and es[0]['edge']=='inner', 'etasjeskiller under 2. etasje, innenfor ytterveggene (8. desember 2026)')
        esi=await pg.evaluate('id=>DNTTegn.slab(id)',es[0]['id']); ok(esi['top']==2350 and esi['bot']==2100, f"etasjeskilleren ligger der den gjorde (2100..2350): {esi}")
        r2=[r for r in m['rooms'] if r['lvl']==l2]; ok(len(r2)==1 and r2[0]['nr']=='201', f"rom i 2. etasje får nummer 201: {[r['nr'] for r in r2]}")
        ok(await pg.evaluate('DNTTegn.level()')==l1, 'kommandoen bytter ikke etasje på skjermen')
        await pg.evaluate('id=>DNTTegn.level(id)',l2); ok(await pg.evaluate('DNTTegn.level()')==l2, 'DNTTegn.level bytter til 2. etasje')
        # tegning i 2. etasje: ny vegg havner der, og hjørner i 1. etasje henger ikke sammen med 2. etasje
        await pg.evaluate('DNTTegn.fit()')
        nw=await R('addWall',{'a':{'x':4000,'y':50},'b':{'x':4000,'y':4950},'type':'iv96'}); m=await Mo()
        ok([w for w in m['walls'] if w['id']==nw][0]['lvl']==l2 and len([r for r in m['rooms'] if r['lvl']==l2])==2, '2. etasje deles i to rom av en ny vegg (rommene i 1. etasje er urørt)')
        ok(len([r for r in m['rooms'] if r['lvl']==l1])==5, 'rommene i 1. etasje er de samme fem')
        e1=[w for w in m['walls'] if w['lvl']==l1 and w['a']['x']==7950 and w['b']['x']==7950][0]
        await R('moveWall',{'id':e1['id'],'dx':300}); m=await Mo()
        ok(all(w['a']['x']<=7950 and w['b']['x']<=7950 for w in m['walls'] if w['lvl']==l2), 'flytting av østveggen i 1. etasje drar ikke med veggene i 2. etasje')
        await pg.keyboard.press('Control+z')
        ok(await pg.evaluate('DNTTegn.level()')==l1, 'angre viser 1. etasje, der endringen ble angret')
        await pg.evaluate('id=>DNTTegn.level(id)',l2)
        # bare elementer i etasjen som vises kan velges
        await pg.keyboard.press('Control+a'); sel=await pg.evaluate('DNTTegn.selection()'); m=await Mo()
        ids2={e['id'] for k in ['walls','rooms'] for e in m[k] if e.get('lvl')==l2}
        ok(set(sel)>=ids2 and not any(w['id'] in sel for w in m['walls'] if w.get('lvl')==l1), f'Ctrl+A velger bare 2. etasje ({len(sel)} valgt)')
        print('     uten etasje:',[(k,e['id']) for k in ['walls','rooms','posts','texts','furn','dims','roofs','slabs'] for e in m[k] if 'lvl' not in e])
        await pg.keyboard.press('Escape')
        # tak på 2. etasje: flytt taket fra 1. til 2. etasje
        await R('delete',{'id':m['roofs'][0]['id']}); rid=await R('addRoof',{'wall':w2[0]['id'],'kind':'gable','pitch':27})
        m=await Mo(); rf=[r for r in m['roofs'] if r['id']==rid][0]; ok(rf['lvl']==l2, 'taket hører til 2. etasje')
        # PgDn/PgUp bytter etasje, lista i toppen viser begge
        await pg.keyboard.press('PageDown'); ok(await pg.evaluate('DNTTegn.level()')==l1, 'PgDn går til 1. etasje')
        ok(await pg.locator('#lvlSel option').count()==4, 'etasjelista har to etasjer, «Ny etasje over» og «Ny etasje under» (9. desember 2026)')
        await pg.keyboard.press('PageUp'); ok(await pg.evaluate('DNTTegn.level()')==l2, 'PgUp går til 2. etasje')
        # tegningsark: plan for hver etasje, koter og bjelker i snittet
        sh=await pg.evaluate('DNTTegn.sheets()'); views=[p['view'] for s in sh for p in s['place']]; svg=''.join(s['svg'] for s in sh)
        ok('plan' in views and 'plan-'+l2 in views, f'en plan for hver etasje: {views}')
        ok('PLAN 1. ETASJE' in svg and 'PLAN 2. ETASJE' in svg, 'plantitlene har etasjenavnet')
        ok('+2,35 Gulv 2. etasje' in svg, 'kote for gulvet i 2. etasje')
        ok('fill="#e8dcc4"' in svg or svg.count('fill="#c8c8c8"')>20, 'bjelkelagene er tegnet i snittet')
        pdf=await pg.evaluate('DNTTegn.toPDF()'); open(os.path.join(OUT,'etasjer.pdf'),'wb').write(pdf.encode('latin-1'))
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'etasjer.ifc'),'w',encoding='utf-8').write(ifc)
        ok(ifc.count('IFCBUILDINGSTOREY(')==2 and ifc.count('.FLOOR.)')==2, 'IFC har to etasjer og to dekker (IfcSlab FLOOR)')
        await pg.evaluate('DNTTegn.view("S")'); await pg.wait_for_timeout(300); await pg.locator('#v3').screenshot(path=os.path.join(OUT,'etasjer_sor.png'))
        await pg.evaluate('DNTTegn.view("3d")'); await pg.wait_for_timeout(300); await pg.locator('#v3').screenshot(path=os.path.join(OUT,'etasjer_3d.png'))
        await pg.locator('#planWrap').screenshot(path=os.path.join(OUT,'etasjer_plan2.png'))
        # dekkevisning: klikk på dekket velger det, panelet kan endre c/c
        await pg.keyboard.press('PageDown'); await pg.keyboard.press('b'); await pg.wait_for_timeout(100)
        q=await S(2000,1500); await pg.mouse.click(q['x'],q['y']); await pg.wait_for_timeout(150)
        ok(await pg.evaluate('DNTTegn.selection()')==[s1], 'klikk i dekkevisningen velger bjelkelaget')
        await pg.locator('#planWrap').screenshot(path=os.path.join(OUT,'dekkevisning.png'))
        await pg.fill('#props input[data-f=cc]','400'); await pg.press('#props input[data-f=cc]','Enter'); await pg.wait_for_timeout(150)
        ok((await pg.evaluate('id=>DNTTegn.slab(id)',s1))['joists']>si['joists'], 'tettere bjelker med c/c 400')
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        # slett 2. etasje og angre
        await R('deleteLevel',{'id':l2}); m=await Mo(); ok(len(m['levels'])==1 and not any(w['lvl']==l2 for w in m['walls']), 'slett etasje fjerner alt i den')
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(100); m=await Mo(); ok(len(m['levels'])==2, 'angre henter etasjen tilbake')
        print('ERR',errs); await b.close()
    try:
        import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom
        f=ifcopenshell.open(os.path.join(OUT,'etasjer.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
        ok(len(l.statements)==0, f'IFC validering: {len(l.statements)} feil {l.statements[:2]}')
        s=ifcopenshell.geom.settings(); bad=[x.is_a() for x in f.by_type('IfcProduct') if x.Representation and not ifcopenshell.geom.create_shape(s,x)]
        ok(not bad, f'alle IFC-produkter har geometri {bad}')
        st={x.Name:x.Elevation for x in f.by_type('IfcBuildingStorey')}; ok(st.get('2. etasje')==2350.0, f'etasjene i IFC: {st}')
    except ImportError: print('SKIP ifcopenshell')
    try:
        import pymupdf
        d=pymupdf.open(os.path.join(OUT,'etasjer.pdf')); [pg_.get_pixmap(dpi=110).save(os.path.join(OUT,f'etasjer_ark{i+1}.png')) for i,pg_ in enumerate(d)]; ok(True,f'PDF med {d.page_count} ark')
    except ImportError: print('SKIP pymupdf')
asyncio.run(main())
