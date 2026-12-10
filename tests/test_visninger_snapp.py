"""Hovedvisninger (plan, fundament, dekker, tak, tegningsark) med egne verktøy, snapping til hjørner og rutenett, og snappmenyen."""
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
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        vis=lambda sel: pg.locator(sel).is_visible()
        for a,bb in [((0,0),(5000,0)),((5000,0),(5000,3000)),((5000,3000),(0,3000)),((0,3000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv'})
        t=(await Mo())['types']['yv']['t']; h=t/2
        await pg.evaluate('DNTTegn.fit()'); await neste_bilde(pg)

        # --- hovedvisninger ---
        ok(await vis('#tools [data-t=wall]') and not await vis('#tools [data-k="found:ring"]'), 'Plan viser planverktøyene, ikke fundamentverktøyene')
        ok(await pg.locator('#modes [data-mv=plan]').get_attribute('class')=='on', 'Plan er valgt hovedvisning ved start')
        await pg.click('#modes [data-mv=found]'); await neste_bilde(pg)
        ok(await pg.evaluate('DNTTegn.mainView()')=='found' and await pg.locator('#palT').text_content()=='Fundament', 'Fundament-fanen åpner fundamentvisningen')
        ok(not await vis('#tools [data-t=wall]') and await vis('#tools [data-k="found:piles"]'), 'fundamentvisningen viser fundamenttypene i paletten')
        await pg.click('#tools [data-k="found:piles"]'); await neste_bilde(pg)
        ok(await pg.input_value('#props select[data-f=kind]')=='piles', 'Peler i paletten velger peler i panelet')
        s=await S(2500,0); await pg.mouse.click(s['x'],s['y']); await neste_bilde(pg)
        ok([f['kind'] for f in (await Mo())['found']]==['piles'], 'klikk på vegg legger inn peler')
        await pg.keyboard.press(' '); await neste_bilde(pg)
        ok(await pg.evaluate('DNTTegn.mainView()')=='found' and 'on' in (await pg.locator('#tools [data-t=found]').get_attribute('class')), 'mellomrom blir i fundamentvisningen')
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await neste_bilde(pg)
        ok(await pg.evaluate('DNTTegn.mainView()')=='found' and await pg.evaluate('DNTTegn.selection()')==[], 'Esc fjerner markeringen, men blir i fundamentvisningen')
        await pg.click('#modes [data-mv=plan]'); await neste_bilde(pg)
        await pg.keyboard.press('b'); await neste_bilde(pg)
        ok(await pg.evaluate('DNTTegn.mainView()')=='slab' and await vis('#tools [data-k="slab:betong"]'), 'B åpner dekkevisningen med dekketypene')
        await pg.keyboard.press('r'); await neste_bilde(pg)
        ok(await pg.evaluate('DNTTegn.mainView()')=='roof' and await vis('#tools [data-k="roof:shed"]') and await vis('#tools [data-t=post]'), 'R åpner takvisningen med taktyper og pipe')
        await pg.click('#tools [data-k="roof:shed"]'); s=await S(2500,0); await pg.mouse.click(s['x'],s['y']); await neste_bilde(pg)
        ok([r['kind'] for r in (await Mo())['roofs']]==['shed'], 'pulttak lagt inn fra takvisningen')
        ok(await pg.evaluate('DNTTegn.mainView()')=='roof', 'blir i takvisningen etter at taket er lagt inn')
        s=await S(2500,1500); await pg.mouse.click(s['x'],s['y']); await neste_bilde(pg)
        rid=(await Mo())['roofs'][0]['id']
        ok(await pg.evaluate('DNTTegn.selection()')==[rid], 'klikk inne i bygget velger taket i takvisningen (ikke rom eller vegg)')
        await pg.click('#bSheet'); await neste_bilde(pg)
        ok(await vis('#sheetWrap') and await vis('#tools [data-sa=note]') and not await vis('#tools [data-k="roof:shed"]'), 'Tegningsark viser påtegningsverktøyene i paletten')
        # påtegningene står i menyen til venstre, ikke i panelet, og 3D vises ikke på arket (JLo 10. desember 2026)
        ok(all([await vis(f'#tools [data-sa={k}]') for k in ['text','note','dim','line','rect','circle','move']]) and await pg.locator('#props [data-m]').count()==0, 'alle påtegningene i menyen til venstre, ingen i panelet')
        ok(await pg.locator('#v3c').is_hidden() and await pg.locator('#props [data-vsel]').first.is_visible() , '3D er skjult på arket, panelet viser tegningene')
        await pg.click('#tools [data-sa=rect]'); await neste_bilde(pg)
        ok(await pg.locator('#tools [data-sa=rect].on').count()==1 and 'Firkant' in await pg.inner_text('#props h2') and await pg.locator('#sheetForm').count()==0, 'Firkant i menyen: panelet viser bare verktøyet')
        ok(await vis('#bPanelHide'), 'Skjul panelet finnes på arket')
        await pg.click('#bPanelHide'); await neste_bilde(pg)
        ok(await pg.locator('aside').is_hidden() and await vis('#bPanelShow'), 'panelet kan skjules på arket og hentes med Panel')
        await pg.click('#bPanelShow'); await neste_bilde(pg)
        ok(await vis('aside'), 'Panel henter panelet tilbake på arket')
        await pg.click('#tools [data-sa=text]'); await neste_bilde(pg)
        ok(await pg.locator('#tools [data-sa=text].on').count()==1, 'Tekst i paletten slår på tekstverktøyet på arket')
        await pg.keyboard.press(' '); await neste_bilde(pg)
        ok('on' in (await pg.locator('#tools [data-sa=sel]').get_attribute('class')), 'mellomrom gir Velg i paletten')
        await pg.click('#bSheet'); await neste_bilde(pg)
        ok(await pg.locator('#sheetWrap').is_hidden() and await pg.evaluate('DNTTegn.mainView()')=='roof', 'Tegningsark en gang til går tilbake til takvisningen')
        ok(await vis('#v3c') or await pg.evaluate("JSON.parse(localStorage.getItem('dnttegn.vis')||'{}').v3==='hidden'"), '3D vises igjen utenfor arket')
        await pg.keyboard.press('y'); await neste_bilde(pg); ok(await pg.locator('#v3c').is_hidden(), '3D er skjult i 2D-tegningen')
        await pg.keyboard.press('v'); await neste_bilde(pg); ok(await vis('#v3c'), '3D tilbake i planen')
        await pg.click('#modes [data-mv=plan]'); await neste_bilde(pg)

        # --- snapping til hjørner (utvendig og innvendig) ---
        await pg.keyboard.press('t')
        async def dim(p1,p2,off):
            for x,y in (p1,p2,off):
                s=await S(x,y); await pg.mouse.move(s['x']+3,s['y']+2,steps=3); await pg.mouse.click(s['x']+3,s['y']+2); await neste_bilde(pg)
            return (await Mo())['dims'][-1]
        d=await dim((-h,-h),(5000+h,-h),(2500,-900))
        val=abs(d['p2']['x']-d['p1']['x'])
        ok(abs(val-(5000+t))<1 and d['p1'].get('ref',{}).get('wp'), f'mål mellom utvendige hjørner = {val:.0f} (forventet {5000+t:.0f}), festet til veggen')
        d=await dim((h,h),(5000-h,h),(2500,900))
        val=abs(d['p2']['x']-d['p1']['x'])
        ok(abs(val-(5000-t))<1, f'mål mellom innvendige hjørner = {val:.0f} (forventet {5000-t:.0f})')
        await pg.keyboard.press('Escape')

        # --- mållinjen legger seg på linje med et annet mål ---
        await pg.evaluate('DNTTegn.select([])'); await pg.evaluate('DNTTegn.fit()'); await neste_bilde(pg)
        n0=len((await Mo())['dims'])
        await pg.keyboard.press('t')
        d=await dim((-h,3000+h),(2500,3000+h),(1200,3000+h+900))
        off0=d['off']; ok(len((await Mo())['dims'])==n0+1, f'første mål over bygget, off={off0}')
        # andre mål i kjede: starter i punktet det første målte til, mållinjen klikkes litt ved siden av den første
        d2=await dim((2500,3000+h),(5000+h,3000+h),(3800,3000+h+900+30))
        ok(abs(d2['off']-off0)<0.5, f'mållinjen fester seg til det andre målet: {d2["off"]} = {off0}')
        ok(d2['p1']['x']==d['p2']['x'] and d2['p1']['y']==d['p2']['y'], f'andre mål starter der det første sluttet: {d2["p1"]}')
        await pg.keyboard.press('Escape')

        # --- tegningsark: smalt tegningshode, flytte tegninger og målestokk per tegning ---
        await pg.click('#bSheet'); await neste_bilde(pg)
        sh=(await pg.evaluate('DNTTegn.sheets()'))[0]
        ok(sh['svg'].count('#000"')>=0 and 'Ark' in sh['svg'], 'tegningshodet har arknummer')
        fac=[p for p in sh['place'] if p['view'].startswith('fasade')][0]
        await R('setSheet',{'vp':{fac['view']:{'scale':50}}})
        sh=(await pg.evaluate('DNTTegn.sheets()')); pl=[p for s in sh for p in s['place'] if p['view']==fac['view']][0]
        ok(pl['paper'][2]>1.7*fac['paper'][2], f"fasaden i 1:50 er dobbelt så bred på arket: {fac['paper'][2]} til {pl['paper'][2]}")
        ok('1:50' in ''.join(s['svg'] for s in sh) and 'Som vist' in sh[0]['svg'] or len(sh)>1, 'ulik målestokk vises ved tegningen og som «Som vist» i hodet')
        await R('setSheet',{'vp':{fac['view']:{'scale':''}}}); await neste_bilde(pg)
        # dra planen med musa
        sh=(await pg.evaluate('DNTTegn.sheets()'))[0]; pp=[p for p in sh['place'] if p['view']=='plan'][0]
        box=await pg.locator('#sheetWrap figure svg').first.bounding_box(); f=box['width']/sh['W']
        x0=box['x']+(pp['paper'][0]+pp['paper'][2]/2)*f; y0=box['y']+(pp['paper'][1]+pp['paper'][3]/2)*f
        await pg.mouse.move(x0,y0); await pg.mouse.down(); await pg.mouse.move(x0+20*f,y0+15*f,steps=6); await pg.mouse.up(); await neste_bilde(pg)
        vp=(await Mo())['sheet']['vp'].get('plan',{})
        ok(abs(vp.get('x',0)-(pp['paper'][0]+20))<3.5 and abs(vp.get('y',0)-(pp['paper'][1]+15))<3.5, f"planen dratt 20/15 mm: {pp['paper'][:2]} til {vp}")
        sh2=(await pg.evaluate('DNTTegn.sheets()'))[0]; pp2=[p for p in sh2['place'] if p['view']=='plan'][0]
        ok(abs(pp2['paper'][0]-vp['x'])<0.2, 'planen står der den ble sluppet')
        ok(await pg.locator('#props [data-vauto=plan]').count()==1, 'panelet viser Auto for planen som er flyttet')
        await pg.click('#props [data-vauto=plan]'); await neste_bilde(pg)
        ok('plan' not in (await Mo())['sheet']['vp'], 'Auto plasserer planen automatisk igjen')
        await pg.select_option('#props select[data-vs=snitt]','50'); await neste_bilde(pg)
        ok((await Mo())['sheet']['vp']['snitt']['scale']==50, 'målestokk for snittet valgt i panelet')
        await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        await pg.click('#modes [data-mv=plan]'); await neste_bilde(pg)

        # --- snappmeny og rutenett ---
        await pg.click('#snapMenu summary'); await neste_bilde(pg)
        ok(await pg.locator('#snapList input[data-sn]').count()==6, 'snappmenyen har seks valg')
        await pg.click('#snapList [data-sn-all="0"]'); await neste_bilde(pg)
        await pg.fill('#snapStep','600'); await pg.press('#snapStep','Enter')
        sn=await pg.evaluate('DNTTegn.snap()')
        ok(sn['grid']==1 and sn['pkt']==0 and sn['hjorne']==0 and sn['step']==600, f'Bare rutenett: {sn}')
        ok(await pg.evaluate("JSON.parse(localStorage.getItem('dnttegn.snap')).grid")==1, 'snappvalget huskes i nettleseren')
        await pg.keyboard.press('Escape'); await pg.mouse.click(5,5)
        await pg.keyboard.press('w')
        for x,y in ((1234,1567),(3020,1610)):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=3); await pg.mouse.click(s['x'],s['y']); await neste_bilde(pg)
        await pg.keyboard.press('Escape')
        w=(await Mo())['walls'][-1]
        ok(w['a']=={'x':1200,'y':1800} and w['b']=={'x':3000,'y':1800}, f'vegg tegnet på rutenettet: {w["a"]} til {w["b"]}')
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0})")
        print('ERR', errs)
        await b.close()
asyncio.run(main())
