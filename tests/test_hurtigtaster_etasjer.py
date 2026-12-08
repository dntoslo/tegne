"""Hurtigtaster som er like i alle visninger (V plan, A ark, G, B, R, S side, U under alle, K 3D og fasader, Tab på valgt,
piltaster låser retning, Backspace, Esc og høyreklikk avslutter frihånd, Ctrl+A i visningen), tastene på arket (X, S, T, Tab, Esc),
og etasjer: gulvhøyde som flytter etasjene over og strekker veggene under, tak som flyttes opp, angre som bytter etasje, piper gjennom etasjene."""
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
        mv=lambda: pg.evaluate('DNTTegn.mainView()')
        key=pg.keyboard.press
        for a,bb in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})
        await R('addText',{'x':9500,'y':-6500,'s':'.','h':100}); await R('addText',{'x':-500,'y':5000,'s':'.','h':100})
        await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(100)
        async def clk(x,y,button='left'):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=2); await pg.mouse.click(s['x'],s['y'],button=button); await pg.wait_for_timeout(60)

        # --- visningstaster: V plan, A ark og A tilbake, G/B/R også fra arket ---
        await key('r'); ok(await mv()=='roof','R gir takvisningen')
        await key('a'); ok(await mv()=='sheet','A gir tegningsarket')
        await key('a'); ok(await mv()=='roof','A igjen går tilbake til takvisningen')
        await key('a'); await key('g'); ok(await mv()=='found','G virker fra arket')
        await key('v'); ok(await mv()=='plan','V gir planen')
        await key('a'); await key('w'); ok(await mv()=='sheet','W på arket gir bare en melding (blir på arket)')
        await key('v')

        # --- U: fundament under alle yttervegger, ikke duplikat ---
        await key('g'); await key('u'); await pg.wait_for_timeout(50)
        ok(len((await Mo())['found'])==1,'U legger ringmur under alle yttervegger')
        await key('u'); ok(len((await Mo())['found'])==1,'U igjen lager ikke duplikat')
        # Ctrl+A i fundamentvisningen velger bare fundament
        await key('Control+a'); sel=await pg.evaluate('DNTTegn.selection()'); fo=[f['id'] for f in (await Mo())['found']]
        ok(sel and all(s in fo for s in sel), f'Ctrl+A i fundamentvisningen velger bare fundament ({sel})')
        await key('Escape'); await key('Escape')

        # --- frihånd dekke: Backspace tar bort siste punkt, Esc fullfører ---
        await key('b'); await key('s')
        ok(await pg.evaluate("document.querySelector('#tools [data-free]').classList.contains('on')"),'S slår på frihånd i dekkevisningen')
        for x,y in [(7000,500),(8500,500),(9000,2500),(8500,3000)]: await clk(x,y)
        await key('Backspace'); await key('Escape'); await pg.wait_for_timeout(60)
        sl=(await Mo())['slabs']
        ok(len(sl)==1 and len(sl[0]['paths'][0])==3, f"Backspace tok bort siste punkt og Esc fullførte dekket: {sl and sl[0].get('paths')}")
        # for få punkter forkastes med melding
        await clk(7000,500); await key('Escape'); ok(len((await Mo())['slabs'])==1,'Esc med ett punkt lager ikke dekke')
        # høyreklikk uten å dra avslutter (når knappen slippes)
        for x,y in [(7000,-500),(8500,-500),(8500,-1500)]: await clk(x,y)
        await clk(8500,-1500,button='right'); ok(len((await Mo())['slabs'])==2,'høyreklikk avslutter frihåndsdekket')
        # bytte visning midt i frihånd fullfører figuren
        await key('s'); await key('s')
        for x,y in [(7000,-2500),(8500,-2500),(8500,-3500)]: await clk(x,y)
        await key('v'); ok(len((await Mo())['slabs'])==3 and await mv()=='plan','V midt i frihånd fullfører dekket og går til planen')

        # --- piltast låser retningen for veggen ---
        await key('w'); await clk(0,-3000)
        await key('ArrowRight'); s=await S(2000,-1500); await pg.mouse.move(s['x'],s['y'],steps=3)
        await pg.keyboard.type('3000'); await key('Enter'); await key('Escape'); await key('Escape')
        w=(await Mo())['walls'][-1]
        ok(abs(w['b']['x']-3000)<1 and abs(w['b']['y']+3000)<1, f"piltast låste retningen mot øst: {w['a']} til {w['b']}")
        # Ctrl+Z i veggkjeden: siste vegg
        nw=len((await Mo())['walls'])

        # --- Tab på valgt vegg bytter type (kan angres), S på valgt dør snur den ---
        await pg.evaluate('id=>DNTTegn.select([id])',w['id']); t0=w['type']
        await key('Tab'); t1=[x for x in (await Mo())['walls'] if x['id']==w['id']][0]['type']
        ok(t1!=t0, f'Tab på valgt vegg bytter type ({t0} til {t1})')
        await key('Control+z'); t2=[x for x in (await Mo())['walls'] if x['id']==w['id']][0]['type']
        ok(t2==t0,'angre setter typen tilbake')
        await key('Escape')
        ww=(await Mo())['walls'][0]['id']
        did=await R('addOpening',{'wall':ww,'kind':'door','offset':3000,'width':900,'height':2100})
        o0=[o for o in (await Mo())['openings'] if o['id']==did][0]
        await pg.evaluate('id=>DNTTegn.select([id])',did); await key('s')
        o1=[o for o in (await Mo())['openings'] if o['id']==did][0]
        ok((o0.get('hand'),o0.get('swing'))!=(o1.get('hand'),o1.get('swing')), f"S snur valgt dør ({o0.get('hand')},{o0.get('swing')}) til ({o1.get('hand')},{o1.get('swing')})")
        await key('Escape')
        # S i dørverktøyet bytter hengsel og slag for neste dør
        await key('d'); h0=await pg.evaluate("document.querySelector('#props').textContent.match(/Neste dør: ([^.]*)/)?.[1]")
        await key('s'); h1=await pg.evaluate("document.querySelector('#props').textContent.match(/Neste dør: ([^.]*)/)?.[1]")
        ok(h0 and h1 and h0!=h1, f'S i dørverktøyet: {h0} til {h1}')
        await key(' ')

        # --- K går gjennom 3D og fasadene ---
        v0=await pg.evaluate("document.querySelector('#views .on')?.dataset.v")
        await key('k'); v1=await pg.evaluate("document.querySelector('#views .on')?.dataset.v")
        await key('Shift+K'); v2=await pg.evaluate("document.querySelector('#views .on')?.dataset.v")
        ok(v0!=v1 and v2==v0, f'K bytter 3D og fasade ({v0} til {v1}), Shift+K tilbake ({v2})')

        # --- arket: X tekst, S merknad, T mål, Tab retning, Esc ---
        await key('a'); await key('x')
        on=lambda a: pg.evaluate(f"document.querySelector('#tools [data-sa={a}]')?.classList.contains('on')")
        ok(await on('text'),'X gir tekst på arket')
        await key('s'); ok(await on('note'),'S bytter til merknad med pil')
        await key('x'); ok(await on('note'),'X igjen beholder verktøyet (som i planen)')
        await key('t'); ok(await on('dim'),'T gir mål på arket')
        await key('Tab'); txt=await pg.evaluate("document.querySelector('#annD')?.value")
        ok(txt=='h', f'Tab bytter retning på mål (automatisk til vannrett): {txt}')
        await key('Escape'); ok(await on('sel'),'Esc går tilbake til Velg på arket')
        await key('p'); ok(await on('sel'),'P på arket gir bare en melding')
        await key('v')

        # --- etasjer: ny etasje med oppgitt høyde strekker veggene under ---
        ro=await R('addRoof',{'wall':ww,'kind':'gable','pitch':27})
        l2=await R('addLevel',{'z':2700})
        m=await Mo(); L1=m['levels'][0]['id']
        h1=[x['height'] for x in m['walls'] if (x.get('lvl') or L1)==L1 and x['a']['y']>=0 and x['b']['y']>=0]
        ok(all(abs(h-2700)<1 for h in h1), f'ytterveggene i 1. etasje strekkes opp til overkant av dekket (2700, dekket ligger innenfor): {h1}')
        r=[x for x in m['roofs'] if x['id']==ro][0]
        ok(r.get('lvl')==l2, f"taket er flyttet opp til den nye etasjen ({r.get('lvl')} / {l2})")
        l3=await R('addLevel',{})
        z3=[l['z'] for l in (await Mo())['levels'] if l['id']==l3][0]
        await R('updateLevel',{'id':l2,'z':3000})
        m=await Mo(); z3b=[l['z'] for l in m['levels'] if l['id']==l3][0]
        ok(abs(z3b-z3-300)<1, f'etasjen over følger med når gulvhøyden endres ({z3} til {z3b})')
        h1=[x['height'] for x in m['walls'] if (x.get('lvl') or L1)==L1 and x['a']['y']>=0 and x['b']['y']>=0]
        ok(all(abs(h-3000)<1 for h in h1), f'ytterveggene under strekkes når gulvhøyden endres: {h1}')
        try: await R('updateLevel',{'id':l2,'z':100}); ok(False,'etasjen kan ikke legges under etasjen under')
        except Exception: ok(True,'etasjen kan ikke legges under etasjen under')

        # --- pipe fra 1. etasje vises i planen for 2. etasje ---
        await pg.evaluate('id=>DNTTegn.level(id)',L1)
        await R('addPost',{'kind':'pipe','x':3000,'y':2000,'dia':300,'z0':0,'z1':9000})
        await pg.evaluate('id=>DNTTegn.level(id)',l2)
        hit=await pg.evaluate("(()=>{const s=DNTTegn._toS({x:3000,y:2000});const e=new PointerEvent('pointerdown',{clientX:s.x,clientY:s.y,button:0,bubbles:true,pointerId:1});document.querySelector('#plan').dispatchEvent(e);document.querySelector('#plan').dispatchEvent(new PointerEvent('pointerup',{clientX:s.x,clientY:s.y,button:0,bubbles:true,pointerId:1}));return DNTTegn.selection()})()")
        pid=[x['id'] for x in (await Mo())['posts']][-1]
        ok(pid in hit, f'pipa fra 1. etasje kan velges i planen for 2. etasje ({hit})')
        await key('Escape')

        # --- angre i en annen etasje bytter til etasjen som ble endret ---
        await key('w'); await clk(1000,1000); await clk(3000,1000); await key('Escape'); await key('Escape')
        await pg.evaluate('id=>DNTTegn.level(id)',L1)
        await key('Control+z'); cur=await pg.evaluate('DNTTegn.level()')
        ok(cur==l2, f'angre bytter til etasjen der endringen ble angret ({cur})')

        # --- fundamentvisningen viser alltid 1. etasje ---
        await pg.evaluate('id=>DNTTegn.level(id)',l2); await key('g')
        ok(await pg.evaluate('DNTTegn.level()')==L1,'G fra 2. etasje viser 1. etasje (fundamentet hører til der)')
        await key('v')

        ok(not errs, 'ingen sidefeil '+' '.join(errs[:3]))
        await b.close()
asyncio.run(main())
