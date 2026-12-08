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
        await pg.goto(INDEX); await pg.wait_for_timeout(500)
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def click(x,y,dx=0,dy=0,mods=None):
            s=await S(x,y); await pg.mouse.move(s['x']+dx,s['y']+dy,steps=2)
            if mods: await pg.keyboard.down(mods)
            await pg.mouse.click(s['x']+dx,s['y']+dy)
            if mods: await pg.keyboard.up(mods)
        # set view so that -2000..12000 x -2000..8000 visible
        await pg.evaluate("DNTTegn.run('addWall',{a:{x:-2000,y:-2000},b:{x:12000,y:8000}})")
        await pg.evaluate("DNTTegn.fit()"); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(100)
        # 1) tegne firkant med skrevne lengder og gjentak
        await pg.keyboard.press('w'); await click(0,0)
        s=await S(3000,0); await pg.mouse.move(s['x'],s['y'],steps=4)
        await pg.keyboard.type('5000'); await pg.keyboard.press('Enter')
        await pg.keyboard.type('6000'); await pg.keyboard.press('Enter')   # gjentak: skal endre forrige til 6000
        m=await Mo(); ok(len(m['walls'])==1 and abs(m['walls'][0]['b']['x']-6000)<1, f"gjentak endrer forrige vegg: {[(w['a'],w['b']) for w in m['walls']]}")
        s=await S(6000,3000); await pg.mouse.move(s['x'],s['y'],steps=4)
        await pg.keyboard.type('4000'); await pg.keyboard.press('Enter')
        m=await Mo(); ok(len(m['walls'])==2 and abs(m['walls'][1]['b']['y']-4000)<1, f"ny vegg etter musebevegelse: {m['walls'][1]['b']}")
        s=await S(3000,4000); await pg.mouse.move(s['x'],s['y'],steps=4); await pg.keyboard.type('6000'); await pg.keyboard.press('Enter')
        await click(0,0)
        await pg.keyboard.press('Escape')
        m=await Mo(); ok(len(m['walls'])==4, f"firkant lukket: {len(m['walls'])} vegger")
        # 2) markering: venstre->hoyre rundt bare vegg 2 (x=6000)
        await pg.keyboard.press(' ')
        a=await S(5700,-500); bb=await S(6300,4500)
        await pg.mouse.move(a['x'],a['y']); await pg.mouse.down(); await pg.mouse.move(bb['x'],bb['y'],steps=6); await pg.mouse.up()
        sel=await pg.evaluate('DNTTegn.selection()'); ok(len(sel)==1, f"vindu-markering velger bare omsluttet vegg: {len(sel)}")
        # hoyre->venstre (crossing) samme rektangel: skal treffe vegg 2 + vegg 1 + vegg 3
        await pg.mouse.move(bb['x'],bb['y']); await pg.mouse.down(); await pg.mouse.move(a['x'],a['y'],steps=6); await pg.mouse.up()
        sel=await pg.evaluate('DNTTegn.selection()'); ok(len(sel)==3, f"kryss-markering velger berørte: {len(sel)}")
        # 3) flytte markert gruppe med M og skrevet avstand, deretter gjentak
        await pg.keyboard.press('Escape')
        a=await S(5700,-500); bb=await S(6300,4500)
        await pg.mouse.move(a['x'],a['y']); await pg.mouse.down(); await pg.mouse.move(bb['x'],bb['y'],steps=6); await pg.mouse.up()
        await pg.keyboard.press('m'); await click(6000,2000); s=await S(7000,2000); await pg.mouse.move(s['x'],s['y'],steps=5)
        await pg.keyboard.type('1000'); await pg.keyboard.press('Enter')
        m=await Mo(); w2=[w for w in m['walls'] if abs(w['a']['x']-w['b']['x'])<1 and w['a']['x']>3000][0]
        ok(abs(w2['a']['x']-7000)<1, f"flytt 1000: x={w2['a']['x']}")
        await pg.keyboard.type('500'); await pg.keyboard.press('Enter')
        m=await Mo(); w2=[w for w in m['walls'] if abs(w['a']['x']-w['b']['x'])<1 and w['a']['x']>3000][0]
        ok(abs(w2['a']['x']-6500)<1, f"gjentak flytt 500: x={w2['a']['x']}")
        # naboveggene strukket
        w1=[w for w in m['walls'] if abs(w['a']['y'])<1 and abs(w['b']['y'])<1][0]
        ok(abs(max(w1['a']['x'],w1['b']['x'])-6500)<1, f"nabovegg strukket til {w1}")
        # 4) dor, vindu-meny i verktoy, vindu med preset
        await pg.keyboard.press('n'); await pg.wait_for_timeout(100)
        await pg.select_option('#props select[data-a=preset]','2'); await pg.wait_for_timeout(100)
        await click(2000,0)
        m=await Mo(); o=m['openings'][-1]; ok(o['win']['sashes']==2 and o['win']['my']==1, f"vindu med 2 fag og sprosse: {o['win']}")
        # 5) tak via verktoy
        await pg.keyboard.press('r'); await click(3000,0)
        m=await Mo(); ok(len(m['roofs'])==1, f"tak laget: {m['roofs'][0]['rect'] if m['roofs'] else None}")
        sel=await pg.evaluate('DNTTegn.selection()'); ok(len(sel)==1 and sel[0]==m['roofs'][0]['id'],'nytt tak er valgt')
        # endre takvinkel i panel
        await pg.fill('#props input[data-f=pitch]','35'); await pg.press('#props input[data-f=pitch]','Enter'); await pg.wait_for_timeout(100)
        m=await Mo(); ok(m['roofs'][0]['pitch']==35,'takvinkel endret til 35')
        # taket folger veggen: flytt ostvegg 500 til hoyre
        L0=m['roofs'][0]['rect']['L']
        await pg.evaluate("ids=>DNTTegn.run('moveSelection',{ids,dx:500,dy:0})", [w2['id']])
        m=await Mo(); ok(abs(m['roofs'][0]['rect']['L']-L0-500)<1, f"tak fulgte veggen: L {L0} -> {m['roofs'][0]['rect']['L']}")
        # 6) rotere gruppe 90 grader med Q, gjentak med 45
        await pg.keyboard.press('v'); await pg.keyboard.press('Control+a')   # V: tilbake til planen (mellomrom blir i takvisningen)
        n_all=len(await pg.evaluate('DNTTegn.selection()'))
        await pg.keyboard.press('q'); await click(0,0); await click(3000,0); s=await S(0,3000); await pg.mouse.move(s['x'],s['y'],steps=5)
        await pg.keyboard.type('90'); await pg.keyboard.press('Enter')
        m=await Mo(); xs=[round(w['b']['x']) for w in m['walls']]; ys=[round(w['b']['y']) for w in m['walls']]
        ok(min(xs)<-3000, f"rotert 90 grader (alle {n_all}): x {xs}")
        await pg.keyboard.type('0'); await pg.keyboard.press('Enter')
        m2=await Mo(); xs2=[round(w['b']['x']) for w in m2['walls']]; ok(min(xs2)>=-1, f"gjentak 0 grader setter tilbake: {xs2}")
        # 7) slette flere
        await pg.keyboard.press(' '); await pg.keyboard.press('Control+a'); await pg.keyboard.press('Delete')
        m=await Mo(); ok(len(m['walls'])==0 and len(m['roofs'])==0, 'alt slettet')
        await pg.keyboard.press('Control+z'); m=await Mo(); ok(len(m['walls'])==4,'angre henter tilbake')
        print('ERR',errs); await b.close()
asyncio.run(main())
