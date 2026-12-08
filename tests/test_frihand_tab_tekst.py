"""Frihånd for fundament og dekke (forhåndsvisning, lukke på første punkt, høyreklikk avslutter), Tab bytter type i verktøyet,
automatisk målretning i planen, takvinkel på snitt og fasader, og dobbeltklikk som åpner tekstvindu i planen og på arket."""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        for a,bb in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv'})
        await R('addRoof',{'wall':(await Mo())['walls'][0]['id'],'kind':'gable','pitch':27})
        # tekster i hjørnene utvider visningen, så det er plass til frihånd øst og sør for bygget
        await R('addText',{'x':9500,'y':-6500,'s':'.','h':100}); await R('addText',{'x':-500,'y':5000,'s':'.','h':100})
        await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(100)
        async def clk(x,y,button='left',dx=0):
            s=await S(x,y); await pg.mouse.move(s['x']+dx,s['y'],steps=2); await pg.mouse.click(s['x']+dx,s['y'],button=button); await pg.wait_for_timeout(60)

        # --- frihånd dekke: forhåndsvisning og lukke ved å klikke nær første punkt ---
        await pg.keyboard.press('b'); await pg.click('#tools [data-free]'); await pg.wait_for_timeout(100)
        ok(await pg.evaluate("document.querySelector('#tools [data-free]').classList.contains('on')"), 'Frihånd slått på i dekkevisningen')
        for x,y in [(7000,500),(8500,500),(8500,3000)]: await clk(x,y)
        s=await S(7000,3000); await pg.mouse.move(s['x'],s['y'],steps=3); await pg.wait_for_timeout(80)
        px=await pg.evaluate("(()=>{const c=document.querySelector('#plan'),x=c.getContext('2d'),r=c.getBoundingClientRect(),p=DNTTegn._toS({x:7750,y:1500});const d=x.getImageData((p.x-r.left)*devicePixelRatio,(p.y-r.top)*devicePixelRatio,1,1).data;return[...d]})()")
        ok(px[0]>px[2]+10, f'forhåndsvisning av dekket vises mens du tegner (farge {px[:3]})')
        await clk(7000,3000); await clk(7000,500,dx=4)   # klikk 4 px ved siden av første punkt: skal feste og lukke
        sl=[x for x in (await Mo())['slabs']]
        ok(len(sl)==1 and sl[0].get('paths') and len(sl[0]['paths'][0])==4, f"frihåndsdekke lukket på første punkt: {sl and sl[0].get('paths')}")
        info=await pg.evaluate('id=>DNTTegn.slab(id)',sl[0]['id']) if sl else None
        ok(info is not None, f'dekket finnes og kan leses: {info}')
        # høyreklikk avslutter (vent litt: et klikk på samme sted rett etter at figuren ble lukket, regnes som andre klikk i et dobbeltklikk)
        await pg.wait_for_timeout(500)
        for x,y in [(7000,500),(8000,500),(8000,1500)]: await clk(x,y)
        await clk(8000,1500,button='right')
        ok(len((await Mo())['slabs'])==2, 'høyreklikk avslutter frihåndsdekket')
        ok(await pg.evaluate('DNTTegn.mainView()')=='slab', 'blir i dekkevisningen etter høyreklikk')
        # Tab bytter dekketype
        k0=await pg.input_value('#props select[data-f=kind]'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(80)
        k1=await pg.input_value('#props select[data-f=kind]'); ok(k0!=k1, f'Tab bytter dekketype: {k0} til {k1}')
        await pg.keyboard.press('Shift+Tab'); ok(await pg.input_value('#props select[data-f=kind]')==k0, 'Shift+Tab går tilbake')

        # --- frihånd stripemur og ringmur ---
        await pg.keyboard.press('g'); await pg.wait_for_timeout(80)
        while await pg.input_value('#props select[data-f=kind]')!='stripe': await pg.keyboard.press('Tab')
        ok(True, 'Tab blar til stripemur')
        if not await pg.evaluate("document.querySelector('#tools [data-free]').classList.contains('on')"): await pg.click('#tools [data-free]')
        for x,y in [(7000,-1500),(8500,-1500),(8500,-2500)]: await clk(x,y)
        await clk(8500,-2500,button='right')
        st=[f for f in (await Mo())['found'] if f['kind']=='stripe']
        ok(len(st)==1 and len(st[0]['paths'][0])==3, f"stripemur på frihånd avsluttet med høyreklikk: {st and st[0]['paths']}")
        await pg.keyboard.press('Tab'); await pg.keyboard.press('Shift+Tab'); await pg.keyboard.press('Shift+Tab')
        kind=await pg.input_value('#props select[data-f=kind]'); ok(kind=='ring', f'Shift+Tab til ringmur: {kind}')
        for x,y in [(7000,-3500),(8500,-3500),(8500,-5000),(7000,-5000)]: await clk(x,y)
        await clk(7000,-3500,dx=3)
        rg=[f for f in (await Mo())['found'] if f['kind']=='ring' and f.get('paths')]
        ok(len(rg)==1, 'ringmur på frihånd lukket ved klikk nær første punkt')
        # høyreklikk med for få punkter avbryter uten feil
        await clk(7000,-6000); await clk(7500,-6000,button='right')
        ok(len([f for f in (await Mo())['found'] if f['kind']=='ring'])==1, 'høyreklikk med to punkter på ringmur lager ikke noe')
        await pg.keyboard.press(' ')
        ok(await pg.evaluate('DNTTegn.mainView()')=='found', 'mellomrom blir i fundamentvisningen')
        await pg.click('#modes [data-mv=plan]')

        # --- Tab i andre verktøy ---
        await pg.keyboard.press('w'); t0=await pg.input_value('#props select[data-f=type]'); await pg.keyboard.press('Tab')
        ok(await pg.input_value('#props select[data-f=type]')!=t0, 'Tab bytter veggtype')
        await pg.keyboard.press('Escape'); await pg.keyboard.press('r'); await pg.keyboard.press('Tab')
        ok(await pg.input_value('#props select[data-f=kind]')=='shed', 'Tab bytter taktype (saltak til pulttak)')
        await pg.keyboard.press('Shift+Tab'); await pg.click('#modes [data-mv=plan]')

        # --- mål i planen: automatisk retning og overstyring med Tab ---
        await pg.keyboard.press('t')
        ok(await pg.input_value('#props select[data-f=mode]')=='auto', 'målretning er automatisk som standard')
        await R('addPost',{'kind':'post','x':1000,'y':1000,'w':98,'d':98}); await R('addPost',{'kind':'post','x':3000,'y':2500,'w':98,'d':98})
        await clk(1000,1000); await clk(3000,2500); await clk(2000,3300)
        d=(await Mo())['dims'][-1]; ok(d['mode']=='h', f"mållinje over punktene gir vannrett mål: {d['mode']}")
        await clk(1000,1000); await clk(3000,2500); await clk(3700,1700)
        d=(await Mo())['dims'][-1]; ok(d['mode']=='v', f"mållinje til siden gir loddrett mål: {d['mode']}")
        await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab')
        ok(await pg.input_value('#props select[data-f=mode]')=='a', 'Tab tre ganger: langs punktene')
        await clk(1000,1000); await clk(3000,2500); await clk(2000,3300)
        d=(await Mo())['dims'][-1]; ok(d['mode']=='a', f"overstyrt til langs punktene: {d['mode']}")
        await pg.keyboard.press('Tab')
        ok(await pg.input_value('#props select[data-f=kind]')=='ang', 'Tab videre gir vinkelmål')
        await pg.keyboard.press('Tab'); await pg.keyboard.press('Escape')

        # --- dobbeltklikk åpner tekstvindu ---
        tid=await R('addText',{'x':2000,'y':-1200,'s':'Gammel','h':250})
        s=await S(2000,-1200); await pg.mouse.dblclick(s['x'],s['y']); await pg.wait_for_timeout(150)
        ok(await pg.locator('#txEd').count()==1, 'dobbeltklikk på tekst åpner tekstvindu')
        await pg.keyboard.press('Control+a'); await pg.keyboard.type('Ny tekst'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        ok([t['s'] for t in (await Mo())['texts'] if t['id']==tid]==['Ny tekst'], 'teksten er endret')
        await pg.wait_for_timeout(100)
        s=await S(4500,3000); await pg.mouse.dblclick(s['x'],s['y']); await pg.wait_for_timeout(150)
        ok(await pg.locator('#txEd input').count()==2, 'dobbeltklikk i rommet åpner nummer og navn')
        await pg.keyboard.press('Tab'); await pg.keyboard.type('Stue'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        ok(any(r.get('name')=='Stue' for r in (await Mo())['rooms']), 'romnavnet er endret')
        await pg.keyboard.press('Escape')
        # takvinkel med dobbeltklikk på taket i takvisningen
        await pg.keyboard.press('r'); await pg.keyboard.press(' '); s=await S(3000,2000); await pg.mouse.dblclick(s['x'],s['y']); await pg.wait_for_timeout(150)
        ok(await pg.locator('#txEd').count()==1, 'dobbeltklikk på taket åpner takvinkel')
        await pg.keyboard.press('Control+a'); await pg.keyboard.type('30'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        ok((await Mo())['roofs'][0]['pitch']==30, 'takvinkelen er endret til 30')
        await pg.click('#modes [data-mv=plan]')

        # --- takvinkel på snitt og gavlfasader ---
        sh=await pg.evaluate('DNTTegn.sheets()'); svg=''.join(x['svg'] for x in sh)
        ok(svg.count('>30°<')>=3, f"takvinkel 30° på snitt og begge gavlfasader ({svg.count('>30°<')} steder)")
        open(os.path.join(OUT,'takvinkel.svg'),'w',encoding='utf-8').write(sh[0]['svg'])

        # --- dobbeltklikk på arket ---
        await pg.click('#bSheet'); await pg.wait_for_timeout(500)
        sh=(await pg.evaluate('DNTTegn.sheets()'))[0]; pv=[q for q in sh['place'] if q['view']=='snitt'][0]
        box=await pg.locator('#sheetWrap figure svg').first.bounding_box(); f=box['width']/sh['W']
        await pg.mouse.dblclick(box['x']+(pv['paper'][0]+pv['paper'][2]/2)*f, box['y']+(pv['paper'][1]+pv['paper'][3]/2)*f); await pg.wait_for_timeout(200)
        ok(await pg.locator('#txEd').count()==1, 'dobbeltklikk på en tegning på arket åpner målestokken')
        await pg.keyboard.press('Control+a'); await pg.keyboard.type('50'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        ok((await Mo())['sheet']['vp'].get('snitt',{}).get('scale')==50, 'snittet fikk 1:50 fra tekstvinduet')
        await pg.keyboard.press('t'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(80)
        ok(await pg.input_value('#annD')=='h', 'Tab på arket bytter målretning')
        print('ERR', errs)
        await b.close()
asyncio.run(main())
