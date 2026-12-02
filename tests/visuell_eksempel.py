import asyncio
from playwright.async_api import async_playwright
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await route(pg)
        await pg.goto(INDEX); await pg.wait_for_timeout(900)
        await pg.screenshot(path=os.path.join(OUT,'h_plan.png'))
        # stor fasadevisning: gjør sidekolonnen bred
        await pg.add_style_tag(content='main{grid-template-columns:minmax(0,1fr) 900px !important} #v3{height:520px !important}')
        await pg.wait_for_timeout(300)
        for v in ['S','E','N','W','3d']:
            await pg.evaluate(f'DNTTegn.view("{v}")'); await pg.wait_for_timeout(250)
            await pg.locator('#v3').screenshot(path=os.path.join(OUT,f'h_{v}.png'))
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'slettningsbu.ifc'),'w').write(ifc)
        print('ERR',errs); await b.close()
asyncio.run(main())
