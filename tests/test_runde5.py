"""Rettinger etter kontrollrunde 5 (7. desember 2026): klikk på en skjermvegg lager ikke fundament, dekke eller tak nummer to, vegg som går
forbi hjørnet og levegg mellom to bygg, carport (vegger som ikke lukker), bytte mellom ringmur, såle og peler, to tak som deler en vegg når en
etasje slettes, U velger frihåndsfundament, glipe uten polygon-clipping, stolpeverktøyet, Esc etter piltaster når API-et har endret modellen,
Enter på en knapp med fokus, fokus etter Tab på arket, hjulzoom oppe til venstre for arket og under siste ark, og draging rett etter ny tekst.
Etterpå: når høyden på en etasje med bare hems endres, står uthus og frittstående stolper i ro. Ytterkanten uten polygon-clipping følger
veggene (glipe, korte laftehoder, trinn, sprang med kort vegg, overlappende tilbygg), en dobbel levegg binder ikke to bygg sammen, og ringmur
uten vegg valgt går under det største bygget. Kontrollrunden etter det: smalt innhakk, doble vegger i begge rekkefølger, tilbygg og bislag nær
hjørnet, T-vegg ved skifte i veggtykkelse, korte vegger med laftet skillevegg, knekk på 2 grader, bislag mot flaten av et rotert hus, kort vegg
mellom to hus, og fundament og dekke uten vegg valgt med hytte og uthus. Runden etter det: sprangvegg tegnet litt for lang, laftet sprangvegg
med korte laftehoder, sprang med skjermvegg midt på, utspring og forskjøvet tilbygg (ett bygg), hytte og anneks tett inntil ved alle vinkler,
knekk på 6,5 grader med blandet tykkelse, kort skrå vegg inne i hjørnet, dypt smalt innhakk, tak uten vegg og takknappen, og en eldre fil
med ett fundament under flere bygg.
Sjekkene av bygg og fotavtrykk som bare bruker API-et, står i test_fotavtrykk.py (delt ut 9. desember 2026)."""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
JS_HELP = r"""
window.__fig=(si=0)=>document.querySelectorAll('#sheetWrap figure')[si].querySelector('svg');
window.__p2s=(px,py,si=0)=>{const svg=__fig(si),P=svg.createSVGPoint();P.x=px;P.y=py;const q=P.matrixTransform(svg.getScreenCTM());return{x:q.x,y:q.y}};
window.__place=(vk)=>{const S=DNTTegn.sheets();for(let i=0;i<S.length;i++){const p=S[i].place.find(q=>q.view===vk);if(p)return{...p,si:i}}return null};
window.__m2s=(vk,mx,my)=>{const p=__place(vk);const[x,y,w,h]=p.paper,k=(p.x1-p.x0)/w;return __p2s(x+(mx-p.x0)/k,y+(p.y1-my)/k,p.si)};
window.__center=(vk,mx,my)=>{const b=document.querySelector('#sheetWrap'),r=b.getBoundingClientRect(),s=__m2s(vk,mx,my);b.scrollLeft+=s.x-(r.left+r.width/2);b.scrollTop+=s.y-(r.top+r.height/2);return __m2s(vk,mx,my)};
0;
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def Rerr(c,a):
            return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        key=pg.keyboard.press
        async def clk(x,y):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=2); await pg.mouse.click(s['x'],s['y']); await neste_bilde(pg)
        ae=lambda: pg.evaluate("[document.activeElement.tagName,document.activeElement.id||'',JSON.stringify(document.activeElement.dataset)]")
        async def fresh():
            await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})"); await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
            await key('Escape'); await key('v'); await key(' ')
        async def wl(x1,y1,x2,y2,ty='yv',lvl=None):
            a={'a':{'x':x1,'y':y1},'b':{'x':x2,'y':y2},'type':ty,'height':2400}
            if lvl: a['lvl']=lvl
            return await R('addWall',a)
        async def house(x0=0,y0=0,w=6000,h=4000):
            return [await wl(x0+a[0],y0+a[1],x0+c[0],y0+c[1]) for a,c in [((0,0),(w,0)),((w,0),(w,h)),((w,h),(0,h)),((0,h),(0,0))]]
        async def fit():
            await R('addText',{'x':14000,'y':-6500,'s':'.','h':100}); await R('addText',{'x':-3500,'y':9000,'s':'.','h':100}); await pg.evaluate('DNTTegn.fit()'); await neste_bilde(pg)

        # ================= bygg, fundament, dekke og tak =================
        # skjermvegg fra hjørnet: klikk på husveggen og så på skjermveggen
        await fresh(); hus=await house(); SK=await wl(6000,4000,6000,6000); await fit()
        await key('g'); await clk(3000,0); await key('Escape'); await clk(6000,5200); m=await Mo(); t=await toast()
        ok(len(m['found'])==1 and SK not in m['found'][0]['walls'] and 'finnes allerede' in t, f"ringmur: klikk på skjermveggen etter husveggen lager ikke en til: {[len(f['walls']) for f in m['found']]}, {t}")
        await key('Escape'); await key('b'); await clk(3000,0); await key('Escape'); await clk(6000,5200); m=await Mo(); t=await toast()
        ok(len(m['slabs'])==1 and 'allerede' in t, f"dekke: klikk på skjermveggen etter husveggen lager ikke et til: {[len(s['walls']) for s in m['slabs']]}, {t}")
        await key('Escape'); await key('r'); await clk(3000,0); m=await Mo()
        ok(len(m['roofs'])==1 and len(m['roofs'][0]['walls'])==4, f"tak ved klikk på en husvegg ligger på husets fire vegger, ikke skjermveggen: {[len(r['walls']) for r in m['roofs']]}")
        await key('r'); await clk(6000,5200); m=await Mo()
        ok(len(m['roofs'])==1, f"tak: klikk på skjermveggen velger taket som finnes: {len(m['roofs'])}, {await toast()}")
        # skjermvegg i T mot midten av nordveggen, etter U
        await fresh(); hus=await house(); SKT=await wl(3000,4000,3000,6000); await fit()
        await key('g'); await key('u'); await clk(3000,5200); m=await Mo()
        ok(len(m['found'])==1 and len(m['found'][0]['walls'])==4, f"skjermvegg i T: U og så klikk på skjermveggen gir én ringmur: {[len(f['walls']) for f in m['found']]}, {await toast()}")
        await key('b'); await key('u'); await clk(3000,5200); m=await Mo()
        ok(len(m['slabs'])==1, f"skjermvegg i T: U og så klikk på skjermveggen gir ett dekke: {[len(s['walls']) for s in m['slabs']]}")
        await key('r'); await key('u'); await key('r'); await clk(3000,5200); m=await Mo()
        ok(len(m['roofs'])==1 and len(m['roofs'][0]['walls'])==4, f"skjermvegg i T: U og så klikk på skjermveggen gir ett tak: {[len(r['walls']) for r in m['roofs']]}")
        # levegg mellom hytte og uthus
        await fresh(); A=await house(); B=await house(9000,0,2500,2000); LV=await wl(6000,1000,9000,1000); await fit()
        await key('g'); await key('u'); m=await Mo()
        ok(len(m['found'])==1 and sorted(m['found'][0]['walls'])==sorted(A), f"levegg mellom to bygg: U gir ringmur under det største bygget uten leveggen: {[len(f['walls']) for f in m['found']]}")
        l2=await R('addLevel',{}); m=await Mo(); sl=[s for s in m['slabs'] if s['lvl']==l2]
        ok(len(sl)==2, f"levegg mellom to bygg: ny etasje gir ett dekke per bygg: {[len(s['walls']) for s in sl]}")
        # carport med tre vegger
        await fresh()
        for v in [(0,0,0,5000),(0,5000,3000,5000),(3000,5000,3000,0)]: await wl(*v)
        await fit()
        n0=len(errs); await key('g'); await clk(1500,5000); m=await Mo()
        ok(len(m['found'])==0 and 'lukker ikke' in await toast() and len(errs)==n0, f"carport: klikk med ringmur gir melding uten sidefeil: {await toast()} {errs[n0:]}")
        await key('u'); m=await Mo(); ok(len(m['found'])==0 and len(errs)==n0, f"carport: U lager ikke ringmur: {len(m['found'])}, {await toast()}")
        # U velger frihåndsfundamentet som finnes
        await fresh(); hus=await house(); fr=await R('addFound',{'kind':'ring','pts':[{'x':-125,'y':-125},{'x':6125,'y':-125},{'x':6125,'y':4125},{'x':-125,'y':4125}]}); await fit()
        await key('g'); await key('u'); sel=await pg.evaluate('DNTTegn.selection()'); m=await Mo()
        ok(len(m['found'])==1 and sel==[fr], f"U velger ringmuren på frihånd som finnes: {sel}, {await toast()}")


        # ================= stolper, felt og knapper =================
        await fresh(); hus=await house(); await fit(); await key('p'); await neste_bilde(pg)
        await pg.click('#props input[data-f=w]'); await key('Control+a'); await pg.keyboard.type('0'); await key('Enter'); await neste_bilde(pg)
        ok(await pg.input_value('#props input[data-f=w]')=='98' and 'over 0' in await toast(), f"stolpeverktøyet: bredde 0 avvises og settes tilbake: {await pg.input_value('#props input[data-f=w]')}, {await toast()}")
        await pg.select_option('#props select[data-f=kind]','pipe'); await neste_bilde(pg)
        n0=len(errs); np=len((await Mo())['posts']); await clk(2000,2000)
        ok(len((await Mo())['posts'])==np+1 and len(errs)==n0, f"pipe fra verktøyet lages: {len((await Mo())['posts'])-np}, {errs[n0:]}")
        await pg.click('#props input[data-f=z0]'); await key('Control+a'); await pg.keyboard.type('9000'); await key('Enter'); await neste_bilde(pg)
        np=len((await Mo())['posts']); await clk(4000,2000)
        ok(len((await Mo())['posts'])==np and 'Overkant' in await toast() and len(errs)==n0, f"pipe som starter over taket avvises med melding, uten sidefeil: {await toast()}, {errs[n0:]}")
        await pg.click('#props input[data-f=z0]'); await key('Control+a'); await pg.keyboard.type('0'); await key('Enter')
        await pg.select_option('#props select[data-f=kind]','post'); await key('Escape'); await key(' ')
        pp=await R('addPost',{'kind':'pipe','x':500,'y':500,'w':0,'dia':150}); e=await Rerr('updatePost',{'id':pp,'dia':200})
        ok(pp and e is None, f"pipe med bredde 0 (bredden brukes ikke) godtas og kan endres: {e}")
        # Esc etter piltast når API-et har endret modellen mens feltet hadde fokus
        await pg.evaluate('id=>DNTTegn.select(id)',hus[0]); await neste_bilde(pg)
        nt=len((await Mo())['texts']); await pg.click('#props input[data-f=height]'); await key('ArrowUp'); await neste_bilde(pg)
        await R('addText',{'x':500,'y':3000,'s':'API','h':200}); await key('Escape'); await neste_bilde(pg); m=await Mo()
        ok(len(m['texts'])==nt+1 and [w for w in m['walls'] if w['id']==hus[0]][0]['height']==2400, f"Esc etter piltast tar ikke bort det API-et laget: tekster {len(m['texts'])-nt}, høyde {[w for w in m['walls'] if w['id']==hus[0]][0]['height']}")
        await key('Escape')
        # Enter på «Legg til fra siste punkt» med fokus
        await key('w'); await clk(9000,6000); nw=len((await Mo())['walls'])
        await pg.click('#props input[data-f=len]'); await key('Control+a'); await pg.keyboard.type('2000'); await key('Tab'); await key('Control+a'); await pg.keyboard.type('0'); await key('Tab'); await neste_bilde(pg)
        a=await ae(); await key('Enter'); await neste_bilde(pg)
        ok('add' in a[2] and len((await Mo())['walls'])==nw+1, f"Enter på «Legg til fra siste punkt» legger til veggen: fokus {a}, vegger {len((await Mo())['walls'])-nw}")
        await key('Escape'); await key('Escape'); await key(' ')

        # ================= arket =================
        await fresh(); hus=await house(); await wl(3500,0,3500,4000,'iv'); await R('addRoof',{'wall':hus[0],'kind':'gable','pitch':27})
        await key('a'); await neste_bilde(pg); await pg.evaluate(JS_HELP)
        await pg.click('#props input[data-f="cut.pos"]'); await key('Control+a'); await pg.keyboard.type('1600'); await key('Tab'); await neste_bilde(pg)
        a=await ae(); ok(a[1]=='sFlip', f"arket: fokus står på «Se mot» etter Tab fra snittposisjonen, også etter omtegning: {a}")
        await pg.evaluate("document.activeElement.blur()")
        box='#sheetWrap'; svg0="document.querySelectorAll('#sheetWrap .sheet svg')"
        rect=lambda i=0: pg.evaluate(f"(()=>{{const r={svg0}[{i}].getBoundingClientRect();return[r.left,r.top,r.width,r.height]}})()")
        # zoom inn med musa oppe til venstre for et utzoomet ark
        await key('f'); await neste_bilde(pg); r=await rect(); await pg.mouse.move(r[0]+r[2]/2,r[1]+r[3]/2)
        for i in range(4): await pg.mouse.wheel(0,150); await neste_bilde(pg)
        r=await rect(); await pg.mouse.move(r[0]-60,r[1]-50); await pg.mouse.wheel(0,-150); await neste_bilde(pg)
        ov=await pg.evaluate(f"(()=>{{const b=document.querySelector('{box}');return[b.scrollWidth-b.clientWidth,b.scrollHeight-b.clientHeight]}})()")
        ok(ov[0]<=1 and ov[1]<=1, f"zoom inn med musa oppe til venstre for arket: ingen rulling når hele arket er inne i boksen: {ov}")
        # to ark, musa under det siste
        await R('setSheet',{'vp':{'snitt':{'x':30,'y':30,'s':1}}}); await neste_bilde(pg); await key('f'); await neste_bilde(pg)
        n=await pg.evaluate(f"{svg0}.length")
        if n>=2:
            r=await rect(0); await pg.mouse.move(r[0]+r[2]/2,r[1]+20)
            for i in range(5): await pg.mouse.wheel(0,150); await neste_bilde(pg)
            r2=await rect(1); bot=r2[1]+r2[3]; await pg.mouse.move(r2[0]+r2[2]/2,bot+60); await pg.mouse.wheel(0,-150); await neste_bilde(pg)
            r3=await rect(1); ok(abs(r3[1]+r3[3]-bot)<3, f"to ark, musa under det siste: bunnen av det siste arket står i ro: {round(r3[1]+r3[3]-bot,1)} px")
        else: ok(False, f'fikk ikke to ark: {n}')
        await R('setSheet',{'vp':None}); await neste_bilde(pg); await key('f'); await neste_bilde(pg)
        # dra en ny tekst rett etter at den er laget (er ikke dobbeltklikk)
        await pg.evaluate("__center('plan',2000,1300)"); await neste_bilde(pg); na=len((await Mo())['annots'])
        await key('x'); s=await pg.evaluate("__m2s('plan',2000,1300)"); await pg.mouse.move(s['x'],s['y']); await pg.mouse.click(s['x'],s['y']); await neste_bilde(pg)
        an=(await Mo())['annots']
        if len(an)==na+1:
            aid=an[-1]['id']; await R('updateAnnot',{'id':aid,'s':'Merke'}); await neste_bilde(pg); await key('Escape'); await key('Escape')
            tp=await pg.evaluate("(()=>{const t=[...document.querySelectorAll('#sheetWrap text')].find(x=>x.textContent==='Merke');if(!t)return null;const r=t.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()")
            await pg.mouse.move(tp['x'],tp['y']); await pg.mouse.down()
            for i in range(1,7): await pg.mouse.move(tp['x']+10*i,tp['y']+40*i/6); await neste_bilde(pg)
            await pg.mouse.up(); await neste_bilde(pg)
            a2=[q for q in (await Mo())['annots'] if q['id']==aid][0]; tx=await pg.evaluate("!!document.querySelector('#txEd')")
            ok(a2['p']['x']>2100 and not tx, f"tekst som dras rett etter at den er laget, flyttes (ikke dobbeltklikk): {a2['p']}, tekstvindu {tx}")
        else: ok(False, f'klikk med Tekst laget ingen påtegning: {await toast()}')
        ok(not errs, f'ingen sidefeil: {errs}')
        await b.close()

        # ================= uten polygon-clipping (nettleserpanelet i Claude-appen) =================
        b = await p.chromium.launch(**launch_args()); pg = await b.new_page(viewport={'width':1500,'height':900})
        await route(pg); await pg.route('**/polygon-clipping.umd.min.js', lambda r: r.abort()); await pg.goto(INDEX); await vent_klar(pg)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); key=pg.keyboard.press
        WT=lambda a,c,t='yv': R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':c[0],'y':c[1]},'type':t,'height':2400})
        P=lambda pts: [(pts[i],pts[(i+1)%len(pts)]) for i in range(len(pts))]
        H=P([(0,0),(8000,0),(8000,6000),(0,6000)])
        # knappen «Tak over det største bygget» med hytte, uthus og levegg: tak over hytta, og klikk på uthuset gir eget tak
        await fresh()
        A=[await WT(a,c) for a,c in H]; B=[await WT(a,c) for a,c in P([(9000,0),(12000,0),(12000,2500),(9000,2500)])]; await WT((8000,6000),(10500,6000))
        await pg.evaluate("DNTTegn.load(Object.assign(DNTTegn.model(),{roofs:[]}))"); await key('Escape'); await key('r'); await neste_bilde(pg)
        await pg.click('#props [data-a=allroof]'); await neste_bilde(pg); m=await pg.evaluate('DNTTegn.model()')
        ok(len(m['roofs'])==1 and sorted(m['roofs'][0]['walls'])==sorted(A), f"knappen Tak over det største bygget gir tak over hytta: {[len(r['walls']) for r in m['roofs']]}, {await toast()}")
        await fit(); await key('Escape'); await key('r'); await clk(10500,0); await neste_bilde(pg); m=await pg.evaluate('DNTTegn.model()')
        ok(len(m['roofs'])==2 and sorted(m['roofs'][1]['walls'])==sorted(B), f"klikk på uthuset med takverktøyet gir eget tak over uthuset: {[len(r['walls']) for r in m['roofs']]}")
        # eldre fil med ett fundament under hytte, levegg og uthus: U velger det som finnes under hytta, og klikk på uthuset lager ringmur under det
        for vei in ['U','klikk']:
            await fresh()
            A=[await WT(a,c) for a,c in H]; B=[await WT(a,c) for a,c in P([(10000,500),(13000,500),(13000,3000),(10000,3000)])]; L_=await WT((8000,2000),(10000,2000))
            await R('addFound',{'kind':'ring','walls':A+B+[L_]}); await fit(); await key('Escape'); await key('g'); await neste_bilde(pg)
            if vei=='U': await key('u')
            else: await clk(11500,500)
            await neste_bilde(pg); m=await pg.evaluate('DNTTegn.model()'); ts=await toast()
            if vei=='U': ok(len(m['found'])==1 and 'finnes allerede' in ts, f"eldre fil med fundament under flere bygg: U lager ikke en til under hytta: {[len(f['walls']) for f in m['found']]}, {ts}")
            else: ok(len(m['found'])==2 and sorted(m['found'][1]['walls'])==sorted(B), f"eldre fil med fundament under flere bygg: klikk legger ringmur under uthuset: {[len(f['walls']) for f in m['found']]}, {ts}")

        # vegg forbi hjørnet: U to ganger og klikk på forlengelsen gir ett fundament og ett dekke
        await fresh()
        for a,c in [((0,0),(10000,0)),((4000,0),(4000,3000)),((4000,3000),(0,3000)),((0,3000),(0,0))]: await WT(a,c)
        await fit(); await key('Escape'); await key('g'); await neste_bilde(pg)
        await key('u'); await key('u'); await key('Escape'); await clk(8000,0); await neste_bilde(pg)
        await key('Escape'); await key('Escape'); await key('b'); await neste_bilde(pg); await key('u'); await key('u'); await key('Escape'); await clk(8000,0)
        await neste_bilde(pg); m=await pg.evaluate('DNTTegn.model()')
        ok(len(m['found'])==1 and len(m['slabs'])==1, f"vegg forbi hjørnet: U og klikk gir ett fundament og ett dekke: {len(m['found'])}, {len(m['slabs'])}")
        # dekke med kant inner i laft med én yttervegg: klikk på tre vegger gir ett dekke
        await fresh()
        lw=[await WT(a,c,t) for a,c,t in [((0,0),(5500,0),'lv'),((5500,0),(5500,3500),'yv'),((5500,3500),(0,3500),'lv'),((0,3500),(0,0),'lv')]]
        await fit()
        for x,y in [(5500,1750),(2500,0),(0,1750)]:
            await key('Escape'); await key('Escape'); await key('b'); await neste_bilde(pg); await clk(x,y); await neste_bilde(pg)
        m=await pg.evaluate('DNTTegn.model()')
        ok(len(m['slabs'])==1, f"dekke med kant inner i laft: klikk på flere vegger gir ett dekke: {len(m['slabs'])}")
        # tilbygg etter ringmuren: U lager ingen ringmur nummer to, men sier at den bare dekker en del
        await fresh()
        for a,c in P([(0,0),(5000,0),(5000,4000),(0,4000)]): await WT(a,c)
        await fit(); await key('Escape'); await key('g'); await neste_bilde(pg); await key('u'); await neste_bilde(pg)
        for a,c in [((5000,1000),(7500,1000)),((7500,1000),(7500,3000)),((7500,3000),(5000,3000))]: await WT(a,c)
        await key('u'); await neste_bilde(pg); m=await pg.evaluate('DNTTegn.model()'); ts=await toast()
        ok(len(m['found'])==1 and 'bare dekker en del' in ts, f"tilbygg etter ringmuren: U lager ikke en ny ringmur under hele bygget: {len(m['found'])}, {ts}")
        await b.close()

asyncio.run(main())
