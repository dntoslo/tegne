import asyncio, math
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
        m=await Mo(); d=[o for o in m['openings'] if o['kind']=='door' and o['width']==900][0]
        # hengsel ved y=2945+450=3395, flate x=8000; buen radius 900 – punkt på 45 grader ute
        hx,hy=8000,3395; px,py=hx+900*math.cos(math.radians(-45)),hy+900*math.sin(math.radians(-45))
        s=await S(px,py); await pg.mouse.click(s['x'],s['y'])
        ok(await pg.evaluate('DNTTegn.selection()')==[d['id']],'klikk på slagbuen velger døra')
        s=await S(hx+600,hy); await pg.keyboard.press('Escape'); await pg.mouse.click(s['x'],s['y'])
        ok(await pg.evaluate('DNTTegn.selection()')==[d['id']],'klikk på dørbladet velger døra')
        await pg.select_option('#props select[data-f="door.style"]','snipp'); await pg.wait_for_timeout(100)
        m=await Mo(); ok([o for o in m['openings'] if o['id']==d['id']][0]['door']['style']=='snipp','snippvindu valgt')
        pipe=[q for q in m['posts'] if q['kind']=='pipe'][0]
        await pg.evaluate("id=>DNTTegn.select(id)",pipe['id']); await pg.wait_for_timeout(100)
        await pg.select_option('#props select[data-f=sq]','1'); await pg.wait_for_timeout(100)
        m=await Mo(); ok([q for q in m['posts'] if q['kind']=='pipe'][0]['sq']==1,'firkantet pipe')
        await pg.add_style_tag(content='main{grid-template-columns:minmax(0,1fr) 900px !important} #v3{height:520px !important}')
        await pg.evaluate('DNTTegn.view("E")'); await pg.wait_for_timeout(300); await pg.locator('#v3').screenshot(path=os.path.join(OUT,'t3_E.png'))
        open(os.path.join(OUT,'t3.ifc'),'w').write(await pg.evaluate('DNTTegn.toIFC()'))
        print('ERR',errs); await b.close()
asyncio.run(main())
