"""U og takknappen gjelder bare det største bygget (8. desember 2026): de andre byggene får fundament, dekke og tak ved klikk på en vegg,
og hvert frittstående bygg får eget tak. Veggtypen «Levegg, gjerde, halvvegg» (lg) lukker aldri et bygg eller et rom."""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
P=lambda pts: [(pts[i],pts[(i+1)%len(pts)]) for i in range(len(pts))]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        key=pg.keyboard.press
        async def clk(x,y):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=2); await pg.mouse.click(s['x'],s['y']); await pg.wait_for_timeout(100)
        async def fresh():
            await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})"); await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
            await key('Escape'); await key('v'); await key(' ')
        WT=lambda a,c,t='yv': R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':c[0],'y':c[1]},'type':t,'height':2400})
        async def fit():
            await R('addText',{'x':16000,'y':-6500,'s':'.','h':100}); await R('addText',{'x':-3500,'y':9000,'s':'.','h':100}); await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(100)
        H=P([(0,0),(8000,0),(8000,6000),(0,6000)]); UT=P([(11000,0),(14000,0),(14000,3000),(11000,3000)])

        # ---------- U i fundament-, dekke- og takvisningen: bare det største bygget ----------
        await fresh(); A=[await WT(a,c) for a,c in H]; B=[await WT(a,c) for a,c in UT]; await fit()
        await key('g'); await pg.wait_for_timeout(80); await key('u'); await pg.wait_for_timeout(100); m=await Mo(); ts=await toast()
        ok(len(m['found'])==1 and sorted(m['found'][0]['walls'])==sorted(A) and 'det største bygget' in ts and 'Klikk på en vegg i et annet bygg' in ts,
           f"G U: ringmur under hytta, og meldingen sier at uthuset får den ved klikk: {[len(f['walls']) for f in m['found']]}, {ts}")
        await key('u'); await pg.wait_for_timeout(80); m=await Mo(); ts=await toast()
        ok(len(m['found'])==1 and 'finnes allerede' in ts, f"G U igjen: ingen ny ringmur: {len(m['found'])}, {ts}")
        await clk(12500,0); m=await Mo()
        ok(len(m['found'])==2 and sorted(m['found'][1]['walls'])==sorted(B), f"G, klikk på uthuset: egen ringmur under uthuset: {[len(f['walls']) for f in m['found']]}")
        await key('Escape'); await key('Escape'); await key('b'); await pg.wait_for_timeout(80); await key('u'); await pg.wait_for_timeout(100); m=await Mo()
        ok(len(m['slabs'])==1 and sorted(m['slabs'][0]['walls'])==sorted(A), f"B U: dekke under hytta: {[len(s['walls']) for s in m['slabs']]}, {await toast()}")
        await key('Escape'); await key('Escape'); await key('b'); await clk(12500,0); m=await Mo()
        ok(len(m['slabs'])==2, f"B, klikk på uthuset: eget dekke: {len(m['slabs'])}")
        await key('Escape'); await key('Escape'); await key('r'); await pg.wait_for_timeout(80); await key('u'); await pg.wait_for_timeout(100); m=await Mo(); ts=await toast()
        ok(len(m['roofs'])==1 and sorted(m['roofs'][0]['walls'])==sorted(A) and 'over det største bygget' in ts, f"R U: tak over hytta: {[len(r['walls']) for r in m['roofs']]}, {ts}")
        await key('Escape'); await key('r'); await clk(12500,0); m=await Mo()
        ok(len(m['roofs'])==2 and sorted(m['roofs'][1]['walls'])==sorted(B), f"R, klikk på uthuset: eget tak over uthuset: {[len(r['walls']) for r in m['roofs']]}")
        await key('Escape'); await key('r'); await key('u'); await pg.wait_for_timeout(80); m=await Mo()
        ok(len(m['roofs'])==2 and 'finnes allerede' in await toast(), f"R U igjen: ingen nytt tak: {len(m['roofs'])}, {await toast()}")
        await key('Control+z'); await pg.wait_for_timeout(60); m=await Mo()
        ok(len(m['roofs'])==1, f"Ctrl+Z tar bort taket over uthuset (ett angresteg per klikk): {len(m['roofs'])}")

        # ett bygg: meldingen nevner ikke andre bygg
        await fresh(); A=[await WT(a,c) for a,c in H]; await fit()
        await key('g'); await pg.wait_for_timeout(80); await key('u'); await pg.wait_for_timeout(100); ts=await toast()
        ok('under bygget' in ts and 'annet bygg' not in ts, f"ett bygg: «… under bygget»: {ts}")
        await key('Escape'); await key('Escape'); await key('r'); await pg.wait_for_timeout(80)
        await pg.click('#props [data-a=allroof]'); await pg.wait_for_timeout(120); m=await Mo()
        ok(len(m['roofs'])==1 and sorted(m['roofs'][0]['walls'])==sorted(A), f"knappen Tak over det største bygget: {[len(r['walls']) for r in m['roofs']]}, {await toast()}")

        # gapahuk (tre vegger) og dohus: U gir tak over dohuset, og klikk på gapahuken gir eget tak over den
        await fresh()
        G=[await WT(a,c) for a,c in [((0,0),(8000,0)),((8000,0),(8000,4000)),((8000,4000),(0,4000))]]
        D=[await WT(a,c) for a,c in P([(12000,0),(13500,0),(13500,1500),(12000,1500)])]; await fit()
        await key('r'); await pg.wait_for_timeout(80); await key('u'); await pg.wait_for_timeout(100); m=await Mo(); ts=await toast()
        ok(len(m['roofs'])==1 and sorted(m['roofs'][0]['walls'])==sorted(D) and 'Klikk på en vegg i et annet bygg' in ts, f"gapahuk og dohus: U gir tak over dohuset og peker på gapahuken: {ts}")
        await key('Escape'); await key('r'); await clk(4000,4000); m=await Mo()
        ok(len(m['roofs'])==2 and sorted(m['roofs'][1]['walls'])==sorted(G), f"gapahuk: klikk gir eget tak over gapahuken: {[len(r['walls']) for r in m['roofs']]}")
        # gapahuk alene: U gir tak over ytterveggene
        await fresh(); G=[await WT(a,c) for a,c in [((0,0),(8000,0)),((8000,0),(8000,4000)),((8000,4000),(0,4000))]]; await fit()
        await key('r'); await pg.wait_for_timeout(80); await key('u'); await pg.wait_for_timeout(100); m=await Mo()
        ok(len(m['roofs'])==1 and sorted(m['roofs'][0]['walls'])==sorted(G), f"gapahuk alene: U gir tak over ytterveggene: {[len(r['walls']) for r in m['roofs']]}")
        await key('Escape'); await key('g'); await pg.wait_for_timeout(80); await key('u'); await pg.wait_for_timeout(80); m=await Mo()
        ok(len(m['found'])==0 and 'lukker ikke' in await toast(), f"gapahuk alene: G U gir melding, ikke ringmur: {await toast()}")

        # ---------- veggtypen lg: levegg, gjerde, halvvegg ----------
        await fresh()
        t=await pg.evaluate("DNTTegn.model().types.lg")
        ok(t and t.get('skjerm') and not t.get('ext') and t['name']=='Levegg, gjerde, halvvegg', f"veggtypen lg finnes: {t}")
        A=[await WT(a,c) for a,c in H]; B=[await WT(a,c) for a,c in UT]
        await WT((8000,500),(11000,500),'lg'); await WT((8000,2500),(11000,2500),'lg')
        await R('addFound',{'kind':'ring','wall':A[0]}); await R('addFound',{'kind':'ring','wall':B[0]}); m=await Mo()
        ok([sorted(f['walls']) for f in m['found']]==[sorted(A),sorted(B)], f"to levegger av typen lg binder ikke hytte og uthus sammen: {[len(f['walls']) for f in m['found']]}")
        l2=await R('addLevel',{}); m=await Mo(); sl=[s for s in m['slabs'] if s['lvl']==l2]
        ok(len(sl)==2, f"ny etasje: ett dekke per bygg, leveggene er ikke med: {[len(s['walls']) for s in sl]}")
        await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
        await R('findRooms',{}); m=await Mo(); r1=[r for r in m['rooms'] if r['lvl']==m['levels'][0]['id']]
        ok(len(r1)==2, f"levegger av typen lg lager ikke et rom av tunet mellom byggene: {len(r1)} rom")
        await R('addWall',{'a':{'x':4000,'y':0},'b':{'x':4000,'y':3000},'type':'lg','height':1100}); await R('findRooms',{}); m=await Mo()
        r1=[r for r in m['rooms'] if r['lvl']==m['levels'][0]['id']]
        ok(len(r1)==2, f"halvvegg av typen lg deler ikke rommet: {len(r1)} rom")
        # sammenligning: med yttervegger blir leveggene en del av bygget (derfor egen type)
        await fresh(); A=[await WT(a,c) for a,c in H]; B=[await WT(a,c) for a,c in UT]
        await WT((8000,500),(11000,500)); await WT((8000,2500),(11000,2500))
        await R('addFound',{'kind':'ring','wall':A[0]}); m=await Mo()
        ok(len(m['found'][0]['walls'])>4, f"(sammenligning) levegger tegnet som yttervegg blir en del av bygget: {len(m['found'][0]['walls'])} vegger")
        # Tab i veggverktøyet når veggtypen lg
        await fresh(); await key('w'); seen=[]
        for _ in range(6):
            seen.append(await pg.evaluate("DNTTegn.model() && document.querySelector('#props select[data-f=type]')?.value || ''")); await key('Tab'); await pg.wait_for_timeout(40)
        ok('lg' in seen, f"Tab i veggverktøyet går også til levegg, gjerde, halvvegg: {seen}")
        await key('Escape'); await key('Escape')
        # eldre fil uten lg får typen
        t=await pg.evaluate("()=>{DNTTegn.load({name:'Eldre',walls:[],types:{yv:{name:'Yttervegg',t:250,c:'#cdb894',ext:true}}});return DNTTegn.model().types}")
        ok('lg' in t and t['lg'].get('skjerm') and 'yv' in t, f"eldre fil får veggtypen lg: {sorted(t)}")

        # ---------- kritiske funn i kontrollrunden ----------
        # B U og klikk i 2. etasje etter «Ny etasje»: etasjeskilleren som finnes, velges (den viser til veggene i etasjen under)
        await fresh(); A=[await WT(a,c) for a,c in H]; B=[await WT(a,c) for a,c in UT]; await fit()
        l2=await R('addLevel',{}); await pg.evaluate('id=>DNTTegn.level(id)',l2); n0=len([s for s in (await Mo())['slabs'] if s['lvl']==l2])
        await key('Escape'); await key('b'); await pg.wait_for_timeout(80); await key('u'); await pg.wait_for_timeout(100); ts=await toast()
        n1=len([s for s in (await Mo())['slabs'] if s['lvl']==l2])
        await key('Escape'); await key('Escape'); await key('b'); await clk(4000,0); await key('Escape'); await key('Escape'); await key('b'); await clk(12500,0)
        n2=len([s for s in (await Mo())['slabs'] if s['lvl']==l2])
        ok(n0==2 and n1==2 and n2==2 and 'allerede' in ts, f"B U og klikk i 2. etasje lager ikke en etasjeskiller nummer to: {n0}, {n1}, {n2}, {ts}")
        sid=[s['id'] for s in (await Mo())['slabs'] if s['lvl']==l2][0]; await R('updateSlab',{'id':sid,'edge':'inner'})
        await key('Escape'); await key('Escape'); await key('b'); await clk(4000,0); n3=len([s for s in (await Mo())['slabs'] if s['lvl']==l2])
        ok(n3==2, f"etasjeskiller med kant inner: klikk på veggen i 2. etasje lager ikke et til: {n3}")
        await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
        # åpne eksempel, nytt og load midt i Flytt: den nye tegningen blir stående
        for navn,js in [('eksempel',"document.querySelector('#bExUtebod')||null"),('load',None)]:
            await fresh(); A=[await WT(a,c) for a,c in H]; await fit(); await key('Escape'); await key(' ')
            await clk(4000,0); await key('m'); await clk(4000,0); s_=await S(4000,-1500); await pg.mouse.move(s_['x'],s_['y'],steps=3); await pg.wait_for_timeout(60)
            await pg.evaluate("DNTTegn.load({name:'Ny fil',walls:[{id:'w1',a:{x:0,y:0},b:{x:3000,y:0},type:'yv',height:2400}],types:null})")
            await key('Escape'); await pg.wait_for_timeout(80); m=await Mo()
            ok(m['name']=='Ny fil' and len(m['walls'])==1, f"load midt i Flytt: den nye tegningen blir stående: {m['name']}, {len(m['walls'])} vegger")
            break
        # Tab på en valgt vegg hopper over levegg-typen, så rommene beholder navnene
        await fresh(); A=[await WT(a,c) for a,c in H]; I=await R('addWall',{'a':{'x':4000,'y':0},'b':{'x':4000,'y':6000},'type':'iv','height':2400}); await R('findRooms',{})
        m=await Mo(); r0=sorted(r['id'] for r in m['rooms'])
        for r in m['rooms']: await R('updateRoom',{'id':r['id'],'name':'Rom '+r['id']})
        await fit(); await key('Escape'); await key(' '); await pg.evaluate('id=>DNTTegn.select([id])',I); seen=[]
        for _ in range(4):
            await key('Tab'); await pg.wait_for_timeout(60); m=await Mo(); seen.append([w['type'] for w in m['walls'] if w['id']==I][0])
        m=await Mo(); nm=sorted(r.get('name','') for r in m['rooms'])
        ok('lg' not in seen and len(m['rooms'])==2 and all(n.startswith('Rom ') for n in nm), f"Tab på valgt vegg hopper over levegg-typen og rommene beholder navnene: {seen}, {nm}")
        ok(not errs, f"ingen sidefeil: {errs}")
        await b.close()

asyncio.run(main())
