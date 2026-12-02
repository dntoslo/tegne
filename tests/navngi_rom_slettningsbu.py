import asyncio, json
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
        await pg.goto(INDEX); await pg.wait_for_timeout(700)
        m=json.load(open(os.path.join(OUT,'slettningsbu.dnt.json')))
        await pg.evaluate("d=>DNTTegn.load(d)", m)
        run=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a])
        mm=await pg.evaluate('DNTTegn.model()')
        print('rom funnet', [(r['nr'],r['x'],r['y']) for r in mm['rooms']])
        drop=[t['id'] for t in mm['texts'] if t['s'] in ('101 Sov','100','WC')]
        await run('delete',{'ids':drop})
        names=[((1600,2150),'101','Sov','Soverom'),((5200,2050),'100','Gang','Gang'),((6300,700),'103','WC','WC'),((7380,700),'104','WC','WC'),((6850,1850),'102','Vindfang','Vindfang')]
        mm=await pg.evaluate('DNTTegn.model()')
        for (x,y),nr,name,func in names:
            rid=await pg.evaluate("([x,y])=>{const m=DNTTegn.model();return null}",[x,y])
        # finn rom via region i siden
        for (x,y),nr,name,func in names:
            rid=await pg.evaluate("([x,y])=>DNTTegn.roomAt(x,y)",[x,y])
            await run('updateRoom',{'id':rid,'nr':nr,'name':name,'func':func})
        mm=await pg.evaluate('DNTTegn.model()')
        print([(r['nr'],r['name'],round(r['x']),round(r['y'])) for r in mm['rooms']])
        json.dump(mm, open(os.path.join(OUT,'slettningsbu.dnt.json'),'w'), ensure_ascii=False, indent=1)
        print('ERR',errs); await b.close()
asyncio.run(main())
