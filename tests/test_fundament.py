"""Fundament: ringmur, stripemur, såle og peler. Følger veggene, vises i snitt/fasader og eksporteres til IFC."""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1600,'height':1000})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        m=await Mo(); south=[w for w in m['walls'] if w['a']['y']==50 and w['b']['y']==50][0]
        # ringmur med verktøyet: klikk på sørveggen
        await pg.evaluate('DNTTegn.fit()'); await pg.keyboard.press('g'); await neste_bilde(pg)
        s=await S(3000,50); await pg.mouse.move(s['x'],s['y'],steps=3); await pg.mouse.click(s['x'],s['y']); await neste_bilde(pg)
        m=await Mo(); ring=m['found'][-1] if m['found'] else None
        ok(ring and ring['kind']=='ring' and len(ring['walls'])==4, f"ringmur under de fire ytterveggene: {ring and len(ring['walls'])}")
        # nytt klikk på samme vegg lager ikke en ringmur til, men velger den som finnes
        await pg.mouse.click(s['x'],s['y']); await neste_bilde(pg)
        m=await Mo(); ok(len(m['found'])==1 and await pg.evaluate('DNTTegn.selection()')==[ring['id']], f"ingen duplikat, eksisterende valgt: {len(m['found'])} fundament")
        ok('Ringmur' in await pg.locator('#props h2').inner_text() and await pg.locator('#props [data-fo]').count()==1, 'panelet viser valgt ringmur og lista')
        await pg.fill('#props input[data-f=w]','300'); await pg.press('#props input[data-f=w]','Enter'); await neste_bilde(pg)
        ok((await Mo())['found'][0]['w']==300, 'bredden endret i fundamentvisningen')
        await R('updateFound',{'id':ring['id'],'w':200})
        await pg.evaluate('DNTTegn.select([])'); s2=await S(150,2500); await pg.mouse.click(s2['x'],s2['y']); await neste_bilde(pg)
        ok(await pg.evaluate('DNTTegn.selection()')==[ring['id']], 'klikk på ringmuren inne i rommet velger den')
        await pg.locator('#planWrap').screenshot(path=os.path.join(OUT,'fundamentvisning.png'))
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        info=await pg.evaluate('id=>DNTTegn.foundation(id)',ring['id'])
        ok(info['solids']==1 and abs(info['outer'][0]-8000)<1 and abs(info['outer'][1]-5000)<1 and abs(info['inner'][0]-7600)<1, f"ringmur 8000×5000 ute, 200 bred: {info}")
        ok(info['top']==-270 and info['bot']==-1050, f"overkant = veggenes underkant (-270), underkant = terreng -650 - 400: {info['top']} / {info['bot']}")
        # følger veggen
        east=[w for w in m['walls'] if w['a']['x']==7950 and w['b']['x']==7950][0]
        await R('moveWall',{'id':east['id'],'dx':500})
        info=await pg.evaluate('id=>DNTTegn.foundation(id)',ring['id']); ok(abs(info['outer'][0]-8500)<1, f"ringmur fulgte østveggen: {info['outer']}")
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        # stripemur, såle, peler via API
        inner=[w for w in m['walls'] if abs(w['a']['x']-5750)<1 and abs(w['b']['x']-5750)<1][0]
        sid=await R('addFound',{'kind':'stripe','wall':inner['id'],'w':300})
        slab=await R('addFound',{'kind':'slab','thick':200,'top':-300})
        piles=await R('addFound',{'kind':'piles','cc':2000,'size':200,'round':1})
        pi=await pg.evaluate('id=>DNTTegn.foundation(id)',piles); ok(pi['solids']>=12, f"peler i rutenett: {pi['solids']} stk")
        si=await pg.evaluate('id=>DNTTegn.foundation(id)',slab); ok(si['top']==-300 and si['bot']==-500, f"såle 200 tykk under -300: {si['top']}/{si['bot']}")
        try: await R('addFound',{'kind':'kjeller'}); ok(False,'ukjent fundament avvist')
        except Exception: ok(True,'ukjent fundament avvist')
        await R('updateFound',{'id':piles,'cc':1000}); pj=await pg.evaluate('id=>DNTTegn.foundation(id)',piles); ok(pj['solids']>pi['solids'], f"tettere peler med c/c 1000: {pj['solids']}")
        await R('delete',{'ids':[slab,piles]})
        # panel
        await pg.evaluate('id=>DNTTegn.select(id)',sid); await neste_bilde(pg)
        ok('Stripemur' in await pg.locator('#props h2').inner_text(), 'panel for valgt fundament')
        # snitt og fasade
        sh=await pg.evaluate('DNTTegn.sheets()'); svg=sh[0]['svg']; open(os.path.join(OUT,'fundament.svg'),'w',encoding='utf-8').write(svg)
        ok('#a6a6a6' in svg, 'ringmuren er skåret og fylt i snittet')
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'fundament.ifc'),'w',encoding='utf-8').write(ifc)
        ok(ifc.count('IFCFOOTING(')==2 and 'IFCARBITRARYPROFILEDEFWITHVOIDS' in ifc, 'ringmur og stripemur som IfcFooting i IFC')
        pdf=await pg.evaluate('DNTTegn.toPDF()'); open(os.path.join(OUT,'fundament.pdf'),'wb').write(pdf.encode('latin-1'))
        # frihånd via API: ringmur rundt en vedbod øst for hytta
        fr=await R('addFound',{'kind':'ring','pts':[{'x':9500,'y':0},{'x':12500,'y':0},{'x':12500,'y':2000},{'x':9500,'y':2000}]})
        fi=await pg.evaluate('id=>DNTTegn.foundation(id)',fr); ok(fi['outer']==[3000,2000] and fi['inner']==[2600,1600], f"frihånds ringmur 3000×2000: {fi}")
        # frihånd med musa: såle, fire klikk og klikk på første punkt
        # bare endepunkter, så punktene havner der vi klikker og ikke på vegger i nærheten
        await pg.evaluate("DNTTegn.snap({hjorne:0,midt:0,vegg:0,linje:0,grid:0})")
        await pg.evaluate('DNTTegn.select([])'); await pg.keyboard.press('g'); await pg.select_option('#props select[data-f=kind]','slab'); await pg.check('#fFree'); await neste_bilde(pg)
        for X,Y in [(1000,1000),(3000,1000),(3000,2500),(1000,2500),(1000,1000)]:
            q=await S(X,Y); await pg.mouse.move(q['x'],q['y'],steps=2); await pg.mouse.click(q['x'],q['y']); await neste_bilde(pg)
        m=await Mo(); sl=m['found'][-1]; si=await pg.evaluate('id=>DNTTegn.foundation(id)',sl['id'])
        ok(sl['kind']=='slab' and sl.get('paths') and si['outer']==[2000,1500], f"såle tegnet på frihånd med musa: {si}")
        await pg.evaluate("DNTTegn.snap({hjorne:1,midt:1,vegg:1,linje:1})")
        # skrevne lengder i frihånd (stripemur): klikk start, pek østover, skriv 2500 Enter, Enter avslutter
        await pg.click('#props [data-a=newfound]'); await pg.select_option('#props select[data-f=kind]','stripe'); await neste_bilde(pg)
        q=await S(1000,3500); await pg.mouse.move(q['x'],q['y'],steps=2); await pg.mouse.click(q['x'],q['y']); q2=await S(2000,3500); await pg.mouse.move(q2['x'],q2['y'],steps=3)
        await pg.keyboard.type('2500'); await pg.keyboard.press('Enter'); await pg.keyboard.press('Enter'); await neste_bilde(pg)
        st=(await Mo())['found'][-1]; # startpunktet kan feste seg på linje med kanten av vinduet i sørveggen (x 1010), så lengden kontrolleres
        P=st['paths'][0]; ok(st['kind']=='stripe' and abs(P[1]['x']-P[0]['x']-2500)<0.5 and P[0]['y']==P[1]['y']==3500 and abs(P[0]['x']-1000)<=10, f"stripemur med skrevet lengde 2500: {st.get('paths')}")
        # Flytt (M) i fundamentvisningen med skrevet avstand: sålen 1000 mot sør
        await pg.click('#props [data-a=newfound]'); await pg.uncheck('#fFree'); await pg.evaluate('id=>DNTTegn.select(id)',sl['id']); await neste_bilde(pg)
        await pg.keyboard.press('m'); q=await S(1000,1000); await pg.mouse.move(q['x'],q['y'],steps=2); await pg.mouse.click(q['x'],q['y']); q2=await S(1000,200); await pg.mouse.move(q2['x'],q2['y'],steps=4)
        await pg.keyboard.type('1000'); await pg.keyboard.press('Enter'); await neste_bilde(pg)
        sl2=[f for f in (await Mo())['found'] if f['id']==sl['id']][0]
        ok(sl2['paths'][0][0]=={'x':1000,'y':0}, f"Flytt (M) i fundamentvisningen: {sl2['paths'][0][0]}")
        ok(await pg.locator('#bSheet').count() and await pg.evaluate("document.querySelector('#tools [data-t=found]').classList.contains('on')"), 'fortsatt i fundamentvisningen etter flytting')
        # dra ringmuren under hytta: den løsner fra veggene og flyttes
        a=await S(100,2500); b2=await S(100,2000); await pg.mouse.move(a['x'],a['y']); await pg.mouse.down(); await pg.mouse.move(b2['x'],b2['y'],steps=6); await pg.mouse.up(); await neste_bilde(pg)
        rg=[f for f in (await Mo())['found'] if f['id']==ring['id']][0]
        ok(rg.get('paths') and not rg['walls'] and abs(min(p['y'] for p in rg['paths'][0])+500)<1, f"ringmur dratt 500 mot sør, nå frihånd: {rg.get('paths',[[None]])[0][:2]}")
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        rg=[f for f in (await Mo())['found'] if f['id']==ring['id']][0]; ok(len(rg['walls'])==4 and not rg.get('paths'), 'angre fester ringmuren til veggene igjen')
        await pg.keyboard.press('Escape')
        # sletting av vegg fjerner den fra fundamentet
        await R('delete',{'id':inner['id']}); m=await Mo(); ok(not any(f['id']==sid for f in m['found']), 'stripemur forsvinner når veggen slettes')
        print('ERR',errs); await b.close()
    try:
        import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom
        f=ifcopenshell.open(os.path.join(OUT,'fundament.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
        ok(len(l.statements)==0, f'IFC validering: {len(l.statements)} feil {l.statements[:2]}')
        s=ifcopenshell.geom.settings(); bad=[x.is_a() for x in f.by_type('IfcProduct') if x.Representation and not ifcopenshell.geom.create_shape(s,x)]
        ok(not bad, f'alle IFC-produkter har geometri {bad}')
    except ImportError: print('SKIP ifcopenshell')
    try:
        import pymupdf
        d=pymupdf.open(os.path.join(OUT,'fundament.pdf')); d[0].get_pixmap(dpi=150).save(os.path.join(OUT,'fundament_pdf.png')); ok(True,'PDF lest')
    except ImportError: print('SKIP pymupdf')
asyncio.run(main())
