import asyncio
from playwright.async_api import async_playwright
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg)
        await pg.goto(INDEX); await pg.wait_for_timeout(700)
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y}); Mo=lambda: pg.evaluate('DNTTegn.model()')
        area=lambda nr: pg.evaluate("nr=>{const m=DNTTegn.model();return m.rooms.find(r=>r.nr===nr)}",nr)
        await pg.keyboard.press('o'); s=await S(1500,1000); await pg.mouse.click(s['x'],s['y'])
        sel=await pg.evaluate('DNTTegn.selection()'); r=await area('101'); ok(sel==[r['id']],'romverktøy velger rommet')
        await pg.fill('#props input[data-f=name]','Soverom 6 køyer'); await pg.press('#props input[data-f=name]','Enter')
        r=await area('101'); ok(r['name']=='Soverom 6 køyer','navn endret')
        # flytt innervegg A1 1000 mot øst: soverommet blir større
        m=await Mo(); a1=[w for w in m['walls'] if abs(w['a']['x']-3150)<1 and abs(w['b']['x']-3150)<1][0]
        before=await pg.evaluate("()=>document.querySelector('#props').innerText")
        await pg.evaluate("id=>DNTTegn.run('moveSelection',{ids:[id],dx:500,dy:0})",a1['id'])
        await pg.evaluate("id=>DNTTegn.select(id)",r['id']); txt=await pg.inner_text('#props')
        ok('17,77' in txt, 'areal oppdatert etter flytting: '+[l for l in txt.split('\n') if 'Nettoareal' in l][0])
        # fjern vegg E mellom WC-ene -> rommene slås sammen
        m=await Mo(); e=[w for w in m['walls'] if abs(w['a']['x']-6850)<1 and abs(w['b']['x']-6850)<1][0]
        await pg.evaluate("id=>DNTTegn.run('delete',{id})",e['id']); m=await Mo()
        ok(len(m['rooms'])==4, f"rom slått sammen: {[ (q['nr'],q['name']) for q in m['rooms']]}")
        await pg.keyboard.press('Control+z'); m=await Mo(); ok(len(m['rooms'])==5,'angre gir tilbake rommet')
        print('ERR',errs); await b.close()
asyncio.run(main())
