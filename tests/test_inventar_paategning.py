"""Møbelbibliotek (inventar og sanitær) og påtegning på tegningsarket (tekst, merknad med pil, egne mål)."""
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
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(700)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        lib = await pg.evaluate('DNTTegn.furniture()')
        ok(len(lib)>=15 and {'Hytteinventar','Sanitær'}=={f['cat'] for k,f in lib.items() if k!='egen'} and lib['egen']['cat']=='Eget møbel', f'biblioteket har {len(lib)} møbler i to kategorier, og Eget møbel')
        # inventarverktøyet: klikk nær sørveggen i soverommet
        await pg.evaluate('DNTTegn.fit()'); await pg.keyboard.press('i'); await pg.wait_for_timeout(100)
        s=await S(1500,500); await pg.mouse.move(s['x'],s['y'],steps=3); await pg.mouse.click(s['x'],s['y'])
        f=(await Mo())['furn'][-1]
        ok(f['type']=='koye2' and abs(f['ang']%360-180)<0.1 and abs(f['y']-1100)<1, f'køye inntil sørveggen med baksiden mot veggen: {f}')
        await pg.keyboard.press('Escape')
        await R('addFurn',{'type':'wc','x':6300,'y':500,'ang':180})
        await R('addFurn',{'type':'bord6','x':1600,'y':3400})
        try: await R('addFurn',{'type':'flygel','x':0,'y':0}); ok(False,'ukjent møbel avvist')
        except Exception: ok(True,'ukjent møbel avvist')
        bid=(await Mo())['furn'][-1]['id']; await R('rotateSelection',{'ids':[bid],'angle':90,'pivot':{'x':1600,'y':3400}})
        ok([x for x in (await Mo())['furn'] if x['id']==bid][0]['ang']==90, 'rotasjon av møbel')
        await pg.evaluate('id=>DNTTegn.select(id)',bid); await pg.wait_for_timeout(100)
        ok('Spisebord' in await pg.locator('#props h2').inner_text(), 'panel for valgt møbel')
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'inventar.ifc'),'w',encoding='utf-8').write(ifc)
        ok('IFCFURNITURE(' in ifc and 'IFCSANITARYTERMINAL(' in ifc and '.TOILETPAN.' in ifc, 'møbler og WC i IFC')
        # påtegning via API
        await R('addAnnot',{'view':'plan','kind':'text','p':{'x':4000,'y':-1500},'s':'Ny vedbod bygges senere'})
        await R('addAnnot',{'view':'fasade-sør','kind':'note','p':{'x':1500,'y':1200},'q':{'x':500,'y':2700},'s':'Kledning: liggende panel'})
        await R('addAnnot',{'view':'snitt','kind':'dim','a':{'x':0,'y':0},'b':{'x':0,'y':2100},'off':-800})
        sh=await pg.evaluate('DNTTegn.sheets()'); svg=sh[0]['svg']
        ok('Ny vedbod bygges senere' in svg and 'Kledning: liggende panel' in svg and '>2100<' in svg, 'tekst, merknad og mål kommer på arket')
        vs=[p['view'] for s in sh for p in s['place']]
        ok(len(sh)==1 and set(vs)=={'plan','snitt','fasade-sør','fasade-nord','fasade-øst','fasade-vest'}, f'sheets() viser visningene på {len(sh)} ark: '+', '.join(vs))
        pdf=await pg.evaluate('DNTTegn.toPDF()'); ok('Ny vedbod bygges senere' in pdf and '/Im1 Do' in pdf, 'påtegning og logo i PDF')
        open(os.path.join(OUT,'inventar.pdf'),'wb').write(pdf.encode('latin-1'))
        dxf=await pg.evaluate('DNTTegn.toDXF()'); ok('Ny vedbod bygges senere' in dxf and 'INVENTAR' in dxf, 'påtegning og inventar i DXF')
        # påtegning med musa i arkvisningen
        await pg.click('#bSheet'); await pg.wait_for_timeout(500)
        n0=len((await Mo())['annots'])
        await pg.click('#props button[data-m=text]'); await pg.fill('#annS','Prøvetekst')
        svgEl=pg.locator('#sheetWrap svg').first; bb=await svgEl.bounding_box()
        pl=[p for p in sh[0]['place'] if p['view']=='plan'][0]; x,y,w,h=pl['paper']  # klikk midt i planen (mm på papiret)
        await pg.mouse.click(bb['x']+(x+w*0.3)/sh[0]['W']*bb['width'], bb['y']+(y+h*0.5)/sh[0]['H']*bb['height']); await pg.wait_for_timeout(400)
        m=await Mo(); ok(len(m['annots'])==n0+1 and m['annots'][-1]['s']=='Prøvetekst' and m['annots'][-1]['view']=='plan', f"tekst satt i planen med musa: {m['annots'][-1] if m['annots'] else None}")
        await pg.keyboard.press(' '); await pg.wait_for_timeout(150)
        ok(not await pg.locator('#props button[data-m=text].on').count(), 'mellomrom går tilbake til Velg')
        ok(await pg.locator('#annEd h3').count()==1 and await pg.input_value('#annEd input[data-f=s]')=='Prøvetekst' and not await pg.locator('#annS').count(), 'panelet viser teksten til den valgte, ikke feltet for ny tekst')
        await pg.fill('#annEd input[data-f=s]','Endret tekst'); await pg.press('#annEd input[data-f=s]','Enter'); await pg.wait_for_timeout(300)
        ok((await Mo())['annots'][-1]['s']=='Endret tekst', 'tekst endret i panelet')
        await pg.keyboard.press('Delete'); await pg.wait_for_timeout(300)
        ok(len((await Mo())['annots'])==n0, 'Delete sletter påtegningen')
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300)
        ok(len((await Mo())['annots'])==n0+1, 'angre henter den tilbake')
        # dra en tekst med musa: finn teksten "Ny vedbod" på skjermen
        async def text_pos(s):
            return await pg.evaluate("""s=>{const t=[...document.querySelectorAll('#sheetWrap text')].find(x=>x.textContent===s);const r=t.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}}""",s)
        a0=[x for x in (await Mo())['annots'] if x.get('s')=='Ny vedbod bygges senere'][0]; await pg.keyboard.press(' ')
        t=await text_pos('Ny vedbod bygges senere'); await pg.mouse.move(t['x'],t['y']); await pg.mouse.down(); await pg.mouse.move(t['x']+40,t['y']+25,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(400)
        a1=[x for x in (await Mo())['annots'] if x['id']==a0['id']][0]
        ok(a1['p']['x']>a0['p']['x']+100 and a1['p']['y']<a0['p']['y']-100, f"tekst dratt med musa: {a0['p']} -> {a1['p']}")
        # merknad: dra pilspissen flytter bare spissen, dra teksten flytter bare teksten
        def scr(view,X,Y):
            p=[q for q in sh[0]['place'] if q['view']==view][0]; px,py,pw,ph=p['paper']; k=pw/max(1,(p['x1']-p['x0']))
            return bb0['x']+(px+(X-p['x0'])*k)/sh[0]['W']*bb0['width'], bb0['y']+(py+(p['y1']-Y)*k)/sh[0]['H']*bb0['height']
        bb0=await svgEl.bounding_box(); sh=await pg.evaluate('DNTTegn.sheets()')
        nt=[x for x in (await Mo())['annots'] if x['kind']=='note'][0]
        tx,ty=scr('fasade-sør',nt['p']['x'],nt['p']['y']); await pg.mouse.move(tx,ty); await pg.mouse.down(); await pg.mouse.move(tx+20,ty+10,steps=5); await pg.mouse.up(); await pg.wait_for_timeout(400)
        n1=[x for x in (await Mo())['annots'] if x['id']==nt['id']][0]
        ok(n1['p']!=nt['p'] and n1['q']==nt['q'], f"dra pilspissen flytter bare spissen: {nt['p']}->{n1['p']}, tekst {n1['q']}")
        t=await text_pos('Kledning: liggende panel'); await pg.mouse.move(t['x'],t['y']); await pg.mouse.down(); await pg.mouse.move(t['x']-25,t['y']-10,steps=5); await pg.mouse.up(); await pg.wait_for_timeout(400)
        n2=[x for x in (await Mo())['annots'] if x['id']==nt['id']][0]
        ok(n2['p']==n1['p'] and n2['q']!=n1['q'], f"dra teksten flytter bare teksten, pilspissen står: {n2['p']}")
        # mål mellom skrå punkter: mållinjen over punktene gir vannrett mål, til siden gir loddrett
        await pg.keyboard.press('t'); await pg.wait_for_timeout(100)
        for X,Y in [(0,0),(8000,5000),(4000,7500)]:
            sx,sy=scr('plan',X,Y); await pg.mouse.move(sx,sy,steps=2); await pg.mouse.click(sx,sy); await pg.wait_for_timeout(120)
        d1=(await Mo())['annots'][-1]; ok(d1['kind']=='dim' and d1['mode']=='h' and abs(abs(d1['b']['x']-d1['a']['x'])-8000)<1, f"vannrett mål 8000 mellom skrå hjørner: {d1}")
        for X,Y in [(0,0),(8000,5000),(10500,2500)]:
            sx,sy=scr('plan',X,Y); await pg.mouse.move(sx,sy,steps=2); await pg.mouse.click(sx,sy); await pg.wait_for_timeout(120)
        d2=(await Mo())['annots'][-1]; ok(d2['mode']=='v', f"loddrett mål når mållinjen ligger til siden: {d2['mode']}")
        # nytt mål fester seg til linjen til det første (7500) når mållinjen legges 1 mm ved siden av
        for X,Y in [(0,0),(4000,5000),(2000,7600)]:
            sx,sy=scr('plan',X,Y); await pg.mouse.move(sx,sy,steps=2); await pg.mouse.click(sx,sy); await pg.wait_for_timeout(120)
        d3=(await Mo())['annots'][-1]; ok(d3['mode']=='h' and abs(d3['a']['y']+d3['off']-7500)<0.5, f"mållinjen la seg på linje med målet ved siden av: y={d3['a']['y']+d3['off']}")
        # startpunkt fester seg til enden av et annet mål: klikk nær enden av mållinjen til d1 (x=8000, y=7500)
        for X,Y in [(8040,7530),(8000,0),(9500,3000)]:
            sx,sy=scr('plan',X,Y); await pg.mouse.move(sx,sy,steps=2); await pg.mouse.click(sx,sy); await pg.wait_for_timeout(120)
        d4=(await Mo())['annots'][-1]; ok(abs(d4['a']['x']-8000)<1 and abs(d4['a']['y']-7500)<1, f"startpunktet festet seg til enden av et annet mål: {d4['a']}")
        svg=(await pg.evaluate('DNTTegn.sheets()'))[0]['svg']; ok('>8000<' in svg and '>5000<' in svg, 'målene viser 8000 og 5000')
        await pg.keyboard.press(' ')
        # Flytt (M) med basispunkt på arket: hurtigtasten sender ikke tilbake til planen
        await pg.keyboard.press('m'); await pg.wait_for_timeout(100)
        ok(await pg.locator('#sheetWrap').is_visible(), 'M i arkvisningen blir i arket')
        t=await text_pos('Ny vedbod bygges senere'); await pg.mouse.click(t['x'],t['y']); await pg.mouse.move(t['x']-30,t['y'],steps=3); await pg.mouse.click(t['x']-30,t['y']); await pg.wait_for_timeout(400)
        a2=[x for x in (await Mo())['annots'] if x['id']==a0['id']][0]; ok(a2['p']['x']<a1['p']['x']-100, f"Flytt (M) med basispunkt: {a1['p']} -> {a2['p']}")
        await pg.keyboard.press('Escape'); await pg.keyboard.press('w'); await pg.wait_for_timeout(100)
        ok(await pg.locator('#sheetWrap').is_visible(), 'W i arkvisningen sender deg ikke til planen')
        w0=(await svgEl.bounding_box())['width']; bb=await svgEl.bounding_box()
        await pg.mouse.move(bb['x']+bb['width']*0.3,bb['y']+bb['height']*0.3); await pg.mouse.wheel(0,-400); await pg.wait_for_timeout(200)
        w1=(await pg.locator('#sheetWrap svg').first.bounding_box())['width']; ok(w1>w0*1.5, f'musehjulet zoomer arket: {round(w0)} -> {round(w1)} px')
        await pg.keyboard.press('f'); await pg.wait_for_timeout(100)
        ok(abs((await pg.locator('#sheetWrap svg').first.bounding_box())['width']-w0)<2, 'F tilpasser arket igjen')
        await pg.locator('#sheetWrap').screenshot(path=os.path.join(OUT,'paategning.png'))
        print('ERR',errs); await b.close()
    try:
        import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom
        f=ifcopenshell.open(os.path.join(OUT,'inventar.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
        ok(len(l.statements)==0, f'IFC validering: {len(l.statements)} feil {l.statements[:2]}')
        s=ifcopenshell.geom.settings(); bad=[x.is_a() for x in f.by_type('IfcProduct') if x.Representation and not ifcopenshell.geom.create_shape(s,x)]
        ok(not bad, f'alle IFC-produkter har geometri {bad}')
    except ImportError: print('SKIP ifcopenshell')
    try:
        import pymupdf
        d=pymupdf.open(os.path.join(OUT,'inventar.pdf')); d[0].get_pixmap(dpi=150).save(os.path.join(OUT,'inventar_pdf.png')); ok(True,'PDF lest av pymupdf')
    except ImportError: print('SKIP pymupdf')
asyncio.run(main())
