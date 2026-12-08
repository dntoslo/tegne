"""Rettinger etter kontrollrunde 4 (5. desember 2026): lengde 0 etter avsluttet veggkjede og mens et hjørne dras, avkrysningsboks etter Tab,
Esc etter piltast opp og ned, gjør om etter Esc, veggtykkelse settes tilbake til siste godtatte, nytt tall etter bytte av etasje, mål på stolper,
skjermvegg (vegg med fri ende) og glipe i hjørnet hindrer ikke dekke og ringmur, hems, pipe i en mindre etasje, fundament med nye vegger,
U med to bygg, tak ved sletting av etasje når et uthus har tak, tak på innervegg ved ny etasje, ringmur under vegger som ikke lukker,
og hjulzoom med musa ved siden av arket, nytt vindu etter zoom, rullefelt og bildeteksten på arket."""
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
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def Rerr(c,a):
            return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        key=pg.keyboard.press
        async def clk(x,y):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=2); await pg.mouse.click(s['x'],s['y']); await pg.wait_for_timeout(60)
        async def hover(x,y):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=3); await pg.wait_for_timeout(40)
        def wall(m,i): return [w for w in m['walls'] if w['id']==i][0]
        ae=lambda: pg.evaluate("[document.activeElement.tagName,document.activeElement.type||'',document.activeElement.id||document.activeElement.dataset.f||'']")
        async def fresh():
            await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})"); await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
        async def house(x0=0,y0=0,w=6000,h=4000,ty='yv'):
            ids=[]
            for a,bb in [((0,0),(w,0)),((w,0),(w,h)),((w,h),(0,h)),((0,h),(0,0))]:
                ids.append(await R('addWall',{'a':{'x':x0+a[0],'y':y0+a[1]},'b':{'x':x0+bb[0],'y':y0+bb[1]},'type':ty,'height':2400}))
            return ids
        async def fit():
            await R('addText',{'x':13500,'y':-6500,'s':'.','h':100}); await R('addText',{'x':-3500,'y':9000,'s':'.','h':100}); await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(100)

        # ================= plan og panel =================
        await fresh(); hus=await house(); await fit(); W0=hus[0]
        # lengde 0 etter at veggkjeden er avsluttet
        await key('w'); await clk(9000,6000); await hover(11000,6000); await pg.keyboard.type('2000'); await key('Enter'); await key('Enter'); await pg.wait_for_timeout(60)
        nw=len((await Mo())['walls']); await pg.keyboard.type('0'); await key('Enter'); await pg.wait_for_timeout(60); m=await Mo()
        ok(len(m['walls'])==nw and all(w['a']!=w['b'] for w in m['walls']) and 'over 0' in await toast(), f'0 som nytt tall etter avsluttet veggkjede lager ingen vegg med lengde 0: {await toast()}')
        await key('Escape'); await key(' ')
        # lengde 0 mens et hjørne dras
        FW=await R('addWall',{'a':{'x':9000,'y':9000},'b':{'x':11000,'y':9000},'type':'iv','height':2400})
        await pg.evaluate('id=>DNTTegn.select(id)',FW); s=await S(11000,9000); await pg.mouse.move(s['x'],s['y']); await pg.mouse.down()
        s2=await S(12000,9000); await pg.mouse.move(s2['x'],s2['y'],steps=5); await pg.keyboard.type('0'); await key('Enter'); await pg.mouse.up(); await pg.wait_for_timeout(80)
        w=wall(await Mo(),FW); ok(w['a']!=w['b'], f"0 skrevet mens et hjørne dras gir ingen vegg med lengde 0: {w['a']} til {w['b']}")
        await key('Escape'); await key('Escape')
        # avkrysningsboks etter Tab viser det modellen har
        rid=await R('addRoof',{'wall':W0,'kind':'gable','pitch':27}); await key('r'); await key(' '); await pg.evaluate('id=>DNTTegn.select(id)',rid); await pg.wait_for_timeout(100)
        await pg.click('#props input[data-f=eaveH]'); await key('Control+a'); await pg.keyboard.type('2600'); await key('Tab'); await pg.wait_for_timeout(150)
        a=await ae(); chk=await pg.evaluate("document.querySelector('#rAuto').checked"); auto=[r for r in (await Mo())['roofs'] if r['id']==rid][0].get('autoH')
        ok(a[2]=='rAuto' and chk==(auto is not False), f'avkrysningsboksen etter Tab viser modellen og har fokus: {a}, boks {chk}, autoH {auto}')
        await key('Escape'); await key('Escape'); await R('delete',{'id':rid}); await key('v')
        # piltast opp og ned, så Esc
        await R('setName',{'name':'N1'}); await R('setName',{'name':'N2'}); await pg.evaluate('id=>DNTTegn.select(id)',W0); await pg.wait_for_timeout(80)
        await pg.click('#props input[data-f=height]'); await key('ArrowUp'); await key('ArrowDown'); await key('Escape'); await pg.wait_for_timeout(60)
        await key('Control+z'); await pg.wait_for_timeout(50); m=await Mo()
        ok(m['name']=='N1' and wall(m,W0)['height']==2400, f"piltast opp og ned og Esc: Ctrl+Z angrer steget før feltet: {m['name']}, {wall(m,W0)['height']}")
        # gjør om etter Esc
        await pg.evaluate('id=>DNTTegn.select(id)',W0); await pg.wait_for_timeout(80)
        await pg.click('#props input[data-f=height]'); await key('ArrowUp'); await key('Escape'); await pg.wait_for_timeout(60); await key('Control+y'); await pg.wait_for_timeout(50)
        ok((await Mo())['name']=='N2', f"gjør om virker etter Esc i et felt: {(await Mo())['name']}")
        await key('Escape')
        # veggtykkelse settes tilbake til siste godtatte
        await pg.evaluate("DNTTegn.select([])"); await key(' '); await clk(-2500,-3000); await pg.wait_for_timeout(100)
        f='#props input[data-ty="yv"]'
        if await pg.locator(f).count():
            await pg.click(f); await key('Control+a'); await pg.keyboard.type('230'); await key('Tab'); await pg.wait_for_timeout(80)
            await key('Shift+Tab'); await key('Control+a'); await pg.keyboard.type('0'); await key('Tab'); await pg.wait_for_timeout(120)
            v=await pg.input_value(f); ok(v=='230' and (await Mo())['types']['yv']['t']==230, f'veggtykkelse som avvises, settes tilbake til siste godtatte: {v}')
            await key('Escape'); await key('Escape')
        else: ok(False,'fant ikke tykkelsesfeltet for yttervegg')
        # nytt tall etter bytte av etasje
        l2=await R('addLevel',{}); await pg.evaluate('id=>DNTTegn.level(id)',(await Mo())['levels'][0]['id']); await key(' ')
        IV=await R('addWall',{'a':{'x':3000,'y':125},'b':{'x':3000,'y':3875},'type':'iv','height':2400})
        await pg.evaluate('id=>DNTTegn.select(id)',IV); await key('m'); await clk(3000,2000); await hover(4500,2000); await pg.keyboard.type('500'); await key('Enter'); await pg.wait_for_timeout(60)
        await key('PageUp'); await pg.wait_for_timeout(60); await pg.keyboard.type('300'); await key('Enter'); await pg.wait_for_timeout(60)
        ok(wall(await Mo(),IV)['a']['x']==3500, f"nytt tall etter bytte av etasje endrer ikke etasjen under: {wall(await Mo(),IV)['a']['x']}")
        await key('PageDown'); await key('Escape')
        # mål på stolper
        P=await R('addPost',{'x':1000,'y':1000,'w':98,'d':98})
        e1=await Rerr('updatePost',{'id':P,'w':0}); e2=await Rerr('updatePost',{'id':P,'z1':-100}); e3=await Rerr('addPost',{'x':0,'y':0,'w':-5})
        ok(e1 and e2 and e3, f'stolpe med bredde 0, overkant under underkant eller negativ bredde avvises: {e1} / {e2}')

        # ================= etasjer og bygg =================
        # skjermvegg ved huset og et uthus: begge byggene får dekke, og huset følger etasjehøyden
        await fresh(); hus=await house(); SK=await R('addWall',{'a':{'x':6000,'y':4000},'b':{'x':6000,'y':6000},'type':'yv','height':2400}); bod=await house(8000,0,2000,2000); await fit()
        l2=await R('addLevel',{}); m=await Mo(); sl=[s for s in m['slabs'] if s['lvl']==l2]
        hs=[s for s in sl if set(s['walls'])==set(hus)]
        ok(len(sl)==2 and len(hs)==1, f"skjermvegg: huset og uthuset får hvert sitt dekke, uten skjermveggen: {[len(s['walls']) for s in sl]}")
        await R('updateLevel',{'id':l2,'z':3000}); m=await Mo()
        ok(all(wall(m,i)['height']==3000 for i in hus+bod), f"huset med skjermvegg følger etasjehøyden (ytterveggene går til overkant av dekket): {wall(m,hus[0])['height']}, uthuset {wall(m,bod[0])['height']}")
        await R('deleteLevel',{'id':l2})
        # ringmur under huset med skjermvegg: uten skjermveggen, og Tab går rundt alle typene
        fid=await R('addFound',{'kind':'ring','wall':hus[0]}); fo=[f for f in (await Mo())['found'] if f['id']==fid][0]
        ok(set(fo['walls'])==set(hus), f"ringmur under huset tar ikke med skjermveggen: {len(fo['walls'])} vegger")
        await key('g'); await pg.evaluate('id=>DNTTegn.select(id)',fid); await pg.wait_for_timeout(80); kinds=[]
        for i in range(4):
            await key('Tab'); await pg.wait_for_timeout(60); kinds.append([f for f in (await Mo())['found'] if f['id']==fid][0]['kind'])
        ok(kinds==['stripe','slab','piles','ring'], f'Tab går rundt alle fundamenttypene og tilbake til ringmur: {kinds}')
        await key('v')
        # glipe på 5 mm i et hjørne
        await fresh(); g5=[]
        for a,bb in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,5))]:
            g5.append(await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400}))
        await house(8000,0,2000,2000); l2=await R('addLevel',{}); sl=[s for s in (await Mo())['slabs'] if s['lvl']==l2]
        ok(len(sl)==2, f'glipe på 5 mm i et hjørne: begge byggene får dekke: {len(sl)}')
        # hems: veggene under følger når etasjen flyttes
        await fresh(); hus=await house(); l2=await R('addLevel',{'slab':0,'z':2400})
        await R('addSlab',{'kind':'bjelkelag','pts':[{'x':0,'y':0},{'x':3000,'y':0},{'x':3000,'y':4000},{'x':0,'y':4000}],'lvl':l2,'top':1200})
        await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(wall(m,i)['height']==2700 for i in hus), f"etasje med hems: veggene som når gulvet følger: {[wall(m,i)['height'] for i in hus]}")
        # pipe i en mindre 2. etasje med en skillevegg som ender fritt
        await fresh(); hus=await house(); PP=await R('addPost',{'kind':'pipe','x':1500,'y':2000,'dia':300,'z0':0,'z1':6000})
        l2=await R('addLevel',{'slab':0,'copyWalls':0})
        for a,bb in [((0,0),(3000,0)),((3000,0),(3000,4000)),((3000,4000),(0,4000)),((0,4000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400,'lvl':l2})
        await R('addWall',{'a':{'x':1500,'y':0},'b':{'x':1500,'y':1500},'type':'iv','height':2400,'lvl':l2})
        z0=(await Mo())['levels'][1]['z']; await R('updateLevel',{'id':l2,'z':z0+250}); q=[x for x in (await Mo())['posts'] if x['id']==PP][0]
        ok(q['z1']==6250, f"pipa i den mindre 2. etasjen forlenges, også med en skillevegg som ender fritt: {q['z1']}")
        # fundament: ny type og nye vegger i samme kall
        await fresh(); hus=await house(); IV=await R('addWall',{'a':{'x':3000,'y':125},'b':{'x':3000,'y':3875},'type':'iv','height':2400})
        fid=await R('addFound',{'kind':'stripe','wall':IV}); e=await Rerr('updateFound',{'id':fid,'kind':'ring','walls':hus})
        ok(e is None, f'stripemur kan bli ringmur når ytterveggene oppgis i samme kall: {e}')
        # ringmur under vegger som ikke lukker (carport) avvises
        cp=[]
        for a,bb in [((10000,0),(13000,0)),((13000,0),(13000,3000)),((13000,3000),(10000,3000))]:
            cp.append(await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400}))
        e=await Rerr('addFound',{'kind':'ring','wall':cp[0]}); ok(e and 'lukker ikke' in e, f'ringmur under vegger som ikke lukker et bygg avvises: {e}')
        # U med to bygg
        await fresh(); hus=await house(); bod=await house(8000,0,2000,2000); await fit()
        await key('g'); await pg.wait_for_timeout(60)
        await pg.evaluate("DNTTegn.select([])"); n0=len((await Mo())['found'])
        if await pg.locator('#props select[data-f=kind]').count(): await pg.select_option('#props select[data-f=kind]','ring')
        await key('u'); await pg.wait_for_timeout(80); fs=(await Mo())['found']
        ok(len(fs)==n0+1 and fs[-1]['kind']=='ring' and sorted(fs[-1]['walls'])==sorted(hus) and 'Klikk på en vegg i et annet bygg' in await toast(),
           f"U i fundamentvisningen gir ringmur under det største bygget: {[(f['kind'],len(f['walls'])) for f in fs]}, {await toast()}")
        await key('u'); await pg.wait_for_timeout(80); ok(len((await Mo())['found'])==n0+1 and 'finnes' in await toast(), f'U igjen lager ikke flere: {await toast()}')
        await key('Control+z'); await pg.wait_for_timeout(50); ok(len((await Mo())['found'])==n0, 'Ctrl+Z tar bort ringmuren')
        l2=await R('addLevel',{'slab':0}); await pg.evaluate('id=>DNTTegn.level(id)',l2); await key('b'); await pg.evaluate("DNTTegn.select([])"); await key('u'); await pg.wait_for_timeout(80)
        sl=[s for s in (await Mo())['slabs'] if s['lvl']==l2]; ok(len(sl)==1, f'U i dekkevisningen gir ett dekke under det største bygget: {len(sl)}, {await toast()}')
        await key('r'); await key('u'); await pg.wait_for_timeout(80); rf=[r for r in (await Mo())['roofs'] if r['lvl']==l2]
        ok(len(rf)==1 and len(rf[0]['walls'])==4, f'U i takvisningen gir tak over det største bygget: {len(rf)}, {await toast()}')
        await key('v'); await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
        # sletting av etasje: husets tak flyttes ned selv om uthuset har tak i etasjen under
        await fresh(); hus=await house(); await R('addRoof',{'wall':hus[0],'kind':'gable','pitch':27}); l2=await R('addLevel',{})
        bod=await house(8000,0,2000,2000); await R('addRoof',{'wall':bod[0],'kind':'gable','pitch':27,'lvl':(await Mo())['levels'][0]['id']})
        await R('deleteLevel',{'id':l2}); m=await Mo()
        ok(len(m['roofs'])==2 and all(r['lvl']==m['levels'][0]['id'] for r in m['roofs']), f"husets tak flyttes ned når uthuset har tak i etasjen under: {len(m['roofs'])} tak, {await toast()}")
        # L-formet hus med innervegg fra det innvendige hjørnet: taket flyttes opp ved ny etasje
        await fresh(); L=[]
        for a,bb in [((0,0),(8000,0)),((8000,0),(8000,3000)),((8000,3000),(4000,3000)),((4000,3000),(4000,6000)),((4000,6000),(0,6000)),((0,6000),(0,0))]:
            L.append(await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400}))
        await R('addWall',{'a':{'x':4000,'y':3000},'b':{'x':4000,'y':0},'type':'iv','height':2400})
        rid=await R('addRoof',{'wall':L[1],'kind':'gable','pitch':27}); l2=await R('addLevel',{})
        ok([r for r in (await Mo())['roofs'] if r['id']==rid][0]['lvl']==l2, f'tak på et L-formet hus med innervegg i hjørnet flyttes opp: {await toast()}')

        # ================= arket =================
        await fresh(); hus=await house(); await key('a'); await pg.wait_for_timeout(500); await key('Escape'); await key('Escape')
        svgEl=pg.locator('#sheetWrap .sheet svg').first
        async def visible():
            return await pg.evaluate("""(()=>{const b=document.querySelector('#sheetWrap'),s=document.querySelector('#sheetWrap .sheet svg'),pr=document.querySelector('#planWrap')||b.parentElement;
              const r=s.getBoundingClientRect(),q=pr.getBoundingClientRect(),w=Math.max(0,Math.min(r.right,q.right)-Math.max(r.left,q.left)),h=Math.max(0,Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top));
              return{vis:Math.round(w),visH:Math.round(h),sw:Math.round(r.width),bw:Math.round(b.getBoundingClientRect().width),pw:Math.round(q.width),pl:b.style.paddingLeft}})()""")
        # musa på den grå flaten ved siden av arket
        await key('f'); await pg.wait_for_timeout(150)
        for rnd in range(3):
            bb=await svgEl.bounding_box(); await pg.mouse.move(bb['x']+bb['width']*0.8,bb['y']+bb['height']*0.5)
            for i in range(4): await pg.mouse.wheel(0,100); await pg.wait_for_timeout(60)
            await pg.mouse.move(130,450)
            for i in range(4): await pg.mouse.wheel(0,-100); await pg.wait_for_timeout(60)
        v=await visible(); ok(v['vis']>150 and v['bw']<=v['pw']+1, f'zoom med musa ved siden av arket: arket blir synlig og luften vokser ikke: {v}')
        # nytt, mindre vindu etter zoom ut
        await pg.set_viewport_size({'width':1920,'height':1080}); await pg.wait_for_timeout(200); await key('f'); await pg.wait_for_timeout(150)
        bb=await svgEl.bounding_box(); await pg.mouse.move(bb['x']+bb['width']*0.9,bb['y']+bb['height']*0.6)
        for i in range(3): await pg.mouse.wheel(0,100); await pg.wait_for_timeout(80)
        await pg.set_viewport_size({'width':1366,'height':768}); await pg.wait_for_timeout(300)
        v=await visible(); ok(v['vis']>=min(200,v['sw'])-1 and v['bw']<=v['pw']+1, f'arket er synlig etter at vinduet er gjort mindre: {v}')
        await pg.set_viewport_size({'width':1500,'height':900}); await pg.wait_for_timeout(200)
        # bildeteksten hopper ikke etter første klikk med Mål når arket er zoomet ut
        await key('f'); await pg.wait_for_timeout(150); bb=await svgEl.bounding_box(); await pg.mouse.move(bb['x']+bb['width']*0.5,bb['y']+bb['height']*0.5)
        for i in range(8): await pg.mouse.wheel(0,100); await pg.wait_for_timeout(60)
        await key('t'); b1=await svgEl.bounding_box(); await pg.mouse.click(b1['x']+b1['width']*0.3,b1['y']+b1['height']*0.4); await pg.wait_for_timeout(100); b2=await svgEl.bounding_box()
        ok(abs(b2['y']-b1['y'])<1, f"arket står i ro etter første klikk med Mål når det er zoomet ut: {round(b2['y']-b1['y'],1)} px")
        await key('Escape'); await key('Escape'); await key('f'); await key('v')
        ok(not errs, 'ingen feil på siden: '+'; '.join(errs[:3]))
        await b.close()

        # rullefelt etter zoom ut (Chromium med synlige rullefelt, som Edge på Windows)
        la=launch_args(); la['ignore_default_args']=['--hide-scrollbars']
        b = await p.chromium.launch(**la); pg = await b.new_page(viewport={'width':1500,'height':900})
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(500)
        await pg.keyboard.press('a'); await pg.wait_for_timeout(500); await pg.keyboard.press('f'); await pg.wait_for_timeout(150)
        sv=pg.locator('#sheetWrap .sheet svg').first; bb=await sv.bounding_box(); await pg.mouse.move(bb['x']+bb['width']*0.5,bb['y']+bb['height']*0.5)
        res=[]
        for i in range(4):
            await pg.mouse.wheel(0,100); await pg.wait_for_timeout(120)
            res.append(await pg.evaluate("(()=>{const b=document.querySelector('#sheetWrap');return[b.scrollWidth-b.clientWidth,b.scrollHeight-b.clientHeight]})()"))
        ok(all(r[0]<=0 and r[1]<=0 for r in res), f'zoom ut gir ikke rullefelt når hele arket får plass: {res}')
        await b.close()
asyncio.run(main())
