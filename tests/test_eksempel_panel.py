import asyncio, json
from playwright.async_api import async_playwright
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,msg): print(('OK   ' if c else 'FAIL ')+msg)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await route(pg)
        await pg.goto(INDEX); await pg.wait_for_timeout(800)
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def click(x,y,dx=0,dy=0,dbl=False):
            s=await S(x,y); await pg.mouse.move(s['x']+dx,s['y']+dy,steps=2)
            if dbl: await pg.mouse.dblclick(s['x']+dx,s['y']+dy)
            else: await pg.mouse.click(s['x']+dx,s['y']+dy)
        m=await Mo(); ok(m['name'].startswith('Slettningsbu'),'eksempel lastes ved oppstart')
        # velg tak ved å klikke på mønelinjen
        await click(1000,2500)
        sel=await pg.evaluate('DNTTegn.selection()'); ok(len(sel)==1 and sel[0]==m['roofs'][0]['id'], 'klikk på mønet velger taket')
        txt=await pg.inner_text('#props'); ok('Utstikk gavl vest' in txt and 'Utstikk gavl øst' in txt, 'takpanel viser gavler med himmelretning')
        # dra gavl øst-utstikk til 800 i panelet
        await pg.fill('#props input[data-f="over.g2"]','800'); await pg.press('#props input[data-f="over.g2"]','Enter')
        m=await Mo(); ok(m['roofs'][0]['over']['g2']==800,'utstikk endret')
        # velg vindu i sør og endre til toppsving med 3 fag
        win=[o for o in m['openings'] if o['kind']=='window'][0]
        await click(1500,50)
        sel=await pg.evaluate('DNTTegn.selection()'); ok(sel==[win['id']], 'klikk velger vinduet')
        await pg.select_option('#props select[data-f="win.op"]','pivot'); await pg.wait_for_timeout(100)
        await pg.fill('#props input[data-f="win.sashes"]','3'); await pg.press('#props input[data-f="win.sashes"]','Enter'); await pg.wait_for_timeout(100)
        m=await Mo(); w2=[o for o in m['openings'] if o['id']==win['id']][0]; ok(w2['win']['op']=='pivot' and w2['win']['sashes']==3, f"vindu endret: {w2['win']}")
        ok(await pg.locator('#props svg.winprev').count()==1,'forhåndsvisning av vinduet vises')
        # dobbeltklikk på mål og endre lengde 8000 -> 8600
        dims=m['dims']; d=dims[0]
        await click(4000,-1300,dbl=True); await pg.wait_for_timeout(150)
        # tekstvinduet åpnes. Lukk det med Esc og bruk feltet i panelet (et klikk i planen ville bare lukket vinduet)
        ok(await pg.locator('#txEd').count()==1,'dobbeltklikk på målet åpner tekstvinduet'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(50)
        await pg.fill('#dimVal','8600'); await pg.press('#dimVal','Enter'); await pg.wait_for_timeout(150)
        m=await Mo(); east=[w for w in m['walls'] if abs(w['a']['x']-w['b']['x'])<1 and w['a']['x']>7000 and w['type']=='yv96'][0]
        ok(abs(east['a']['x']-8550)<1, f"målet styrer modellen: østvegg x={east['a']['x']}")
        r=m['roofs'][0]['rect']; ok(abs(r['L']-8600)<1, f"taket fulgte: L={r['L']}")
        posts=[q for q in m['posts'] if q['kind']=='post']; ok(abs(posts[0]['x']-8450)<1,'stolper står i ro (ikke valgt)')
        await pg.keyboard.press('Control+z'); m=await Mo(); east=[w for w in m['walls'] if abs(w['a']['x']-w['b']['x'])<1 and w['a']['x']>7000 and w['type']=='yv96'][0]; ok(abs(east['a']['x']-7950)<1,'angre målendring')
        # tekstverktøy
        await pg.keyboard.press('x'); await pg.fill('#props input[data-f=s]','Gang'); await pg.press('#props input[data-f=s]','Enter')
        await click(4700,2000); m=await Mo(); ok(m['texts'][-1]['s']=='Gang','tekst satt inn')
        # stolpe-verktøy: rund stolpe
        await pg.keyboard.press('p'); await pg.select_option('#props select[data-f=round]','1'); await click(9000,2500)
        m=await Mo(); ok(m['posts'][-1]['round']==1,'rund stolpe satt inn')
        # Q på dør snur den
        dr=[o for o in m['openings'] if o['kind']=='door'][0]; await pg.keyboard.press('q')
        w=[w for w in m['walls'] if w['id']==dr['wall']][0]
        cx=w['a']['x']+(w['b']['x']-w['a']['x'])*dr['offset']/max(1,abs(w['b']['x']-w['a']['x'])+abs(w['b']['y']-w['a']['y']))
        cy=w['a']['y']+(w['b']['y']-w['a']['y'])*dr['offset']/max(1,abs(w['b']['x']-w['a']['x'])+abs(w['b']['y']-w['a']['y']))
        await click(cx,cy); m=await Mo(); dr2=[o for o in m['openings'] if o['id']==dr['id']][0]
        ok((dr2['hand'],dr2['swing'])!=(dr['hand'],dr['swing']), f"Q snur døren: {dr['hand'],dr['swing']} -> {dr2['hand'],dr2['swing']}")
        # flytte et hjørne med M på endepunktet: innervegger skal sitte på samme sted
        await pg.keyboard.press(' '); await pg.keyboard.press('Escape'); await pg.keyboard.press('m')
        await click(7950,4950); s=await S(8950,4950); await pg.mouse.move(s['x'],s['y'],steps=5); await pg.keyboard.type('1000'); await pg.keyboard.press('Enter')
        m=await Mo(); B=[w for w in m['walls'] if w['type']=='iv96' and abs(w['a']['y']-2350)<5][0]
        ok(B['b']['x']>7900 and abs(B['b']['y']-2350)>1, f"T-vegg følger skjev yttervegg: {B['b']}")
        # IFC etter endringer
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'t2.ifc'),'w').write(ifc)
        print('ERR',errs); await b.close()
asyncio.run(main())
