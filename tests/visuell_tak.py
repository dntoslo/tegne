import asyncio
from playwright.async_api import async_playwright
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg)
        await pg.goto(INDEX); await pg.wait_for_timeout(500)
        await pg.evaluate("DNTTegn.load({name:'Tak',walls:[],types:null})")
        run=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a])
        def box(x0,y0,x1,y1):
            return [((x0,y0),(x1,y0)),((x1,y0),(x1,y1)),((x1,y1),(x0,y1)),((x0,y1),(x0,y0))]
        first=[]
        for k,(x0,y0) in enumerate([(0,0),(8000,0),(16000,0)]):
            ids=[]
            for a,bb in box(x0,y0,x0+5000,y0+4000): ids.append(await run('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400}))
            first.append(ids[0])
        await run('addRoof',{'wall':first[0],'kind':'gable','pitch':30})
        r2=await run('addRoof',{'wall':first[1],'kind':'shed','pitch':10,'hi':0})
        await run('addRoof',{'wall':first[2],'kind':'flat','thick':300})
        await pg.add_style_tag(content='main{grid-template-columns:minmax(0,1fr) 1000px !important} #v3{height:420px !important}')
        await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(300)
        for v in ['S','E','3d']:
            await pg.evaluate(f'DNTTegn.view("{v}")'); await pg.wait_for_timeout(250)
            await pg.locator('#v3').screenshot(path=os.path.join(OUT,f'roof_{v}.png'))
        open(os.path.join(OUT,'roofs.ifc'),'w').write(await pg.evaluate('DNTTegn.toIFC()'))
        print('ERR',errs); await b.close()
asyncio.run(main())
