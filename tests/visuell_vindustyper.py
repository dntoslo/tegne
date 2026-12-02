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
        await pg.evaluate("DNTTegn.load({name:'Vindustyper',walls:[],types:null})")
        run=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a])
        P=[(0,0),(13000,0),(13000,3000),(0,3000)]; ids=[]
        for i in range(4):
            a=P[i]; bb=P[(i+1)%4]; ids.append(await run('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400}))
        presets=[{'op':'side','sashes':1},{'op':'side','sashes':2},{'op':'side','sashes':2,'my':1},{'op':'side','sashes':1,'mx':1,'my':2},{'op':'top','sashes':1},{'op':'pivot','sashes':1},{'op':'bottom','sashes':1},{'op':'slide','sashes':2},{'op':'fixed','sashes':1}]
        for k,pr in enumerate(presets):
            await run('addOpening',{'wall':ids[0],'kind':'window','offset':900+k*1400,'width':1100 if pr.get('sashes',1)==2 else 900,'height':1100,'sill':800,'win':pr})
        await run('addOpening',{'wall':ids[2],'kind':'door','offset':2000,'width':900,'height':2100,'door':{'style':'glass'}})
        await run('addOpening',{'wall':ids[2],'kind':'door','offset':5000,'width':900,'height':2100,'door':{'style':'fylling'}})
        await pg.add_style_tag(content='main{grid-template-columns:minmax(0,1fr) 1100px !important} #v3{height:420px !important}')
        await pg.wait_for_timeout(300)
        await pg.evaluate('DNTTegn.view("S")'); await pg.wait_for_timeout(300)
        await pg.locator('#v3').screenshot(path=os.path.join(OUT,'wt_S.png'))
        await pg.evaluate('DNTTegn.view("N")'); await pg.wait_for_timeout(300)
        await pg.locator('#v3').screenshot(path=os.path.join(OUT,'wt_N.png'))
        print('ERR',errs); await b.close()
asyncio.run(main())
