"""Grep på dekker (punkt 4 i docs/arbeidsko.md, 8. desember 2026): i dekkevisningen (B) får et valgt dekke grep i hjørnene og midt på kantene.
Dra et hjørne flytter det, dra midtpunktet lager et nytt hjørne, Ctrl og dra midtpunktet flytter kanten parallelt, Delete tar bort et valgt hjørne.
Festing, piltaster, Shift og skrevne mål. Et dekke som følger veggene, blir frihånd. Ett angresteg per drag, Esc, Ctrl+Z og «Slipp musa først».
Kommandoen editShape i API-et gjør det samme."""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
def area(P):
    a=0
    for i in range(len(P)):
        p,q=P[i],P[(i+1)%len(P)]; a+=p['x']*q['y']-q['x']*p['y']
    return a/2
def has(P,x,y,tol=0.6): return any(abs(p['x']-x)<=tol and abs(p['y']-y)<=tol for p in P)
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
        async def Rerr(c,a):
            return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        SL=lambda i: pg.evaluate('i=>DNTTegn.slab(i)',i)
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        hud=lambda: pg.evaluate("(document.querySelector('#hud')||{}).textContent||''")
        key=pg.keyboard.press
        for a,bb in [((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})

        # ---------- API: editShape ----------
        s1=await R('addSlab',{'kind':'bjelkelag'})
        o=await SL(s1); P=o['pts']
        ok(len(P)==4 and not o['free'] and area(P)>0, f'slab(id).pts gir hjørnene mot klokka, dekket følger veggene: {P}')
        x0,y0=P[0]['x'],P[0]['y']
        m0=await Mo()
        await R('editShape',{'id':s1,'op':'move','i':0,'to':{'x':x0-500,'y':y0}})
        o=await SL(s1)
        ok(o['free'] and has(o['pts'],x0-500,y0) and len(o['pts'])==4, f"move: hjørnet flyttes og dekket blir frihånd: {o['pts']}")
        await pg.evaluate('DNTTegn.undo()'); m1=await Mo()
        ok(json.dumps(m1['slabs'])==json.dumps(m0['slabs']), 'ett angresteg tilbake til dekket som følger veggene')
        a0=area(P)
        await R('editShape',{'id':s1,'op':'add','i':0})
        o=await SL(s1); mid=((P[0]['x']+P[1]['x'])/2,(P[0]['y']+P[1]['y'])/2)
        ok(len(o['pts'])==5 and has(o['pts'],*mid), f"add uten to: nytt hjørne midt på kanten {mid}")
        await R('editShape',{'id':s1,'op':'remove','i':1}); o=await SL(s1)
        ok(len(o['pts'])==4 and abs(area(o['pts'])-a0)<1, 'remove tar bort hjørnet igjen')
        L0=((P[1]['x']-P[0]['x'])**2+(P[1]['y']-P[0]['y'])**2)**.5
        await R('editShape',{'id':s1,'op':'edge','i':0,'d':500}); o=await SL(s1)
        ok(abs(area(o['pts'])-(a0+500*L0))<5 and len(o['pts'])==4, f"edge d=500: kanten flyttes 500 mm utover (areal {area(o['pts'])/1e6:.2f} m², ventet {(a0+500*L0)/1e6:.2f})")
        await R('editShape',{'id':s1,'op':'edge','i':0,'d':'-500'}); o=await SL(s1)
        ok(abs(area(o['pts'])-a0)<5, 'edge med negativ d (som tekst) flytter kanten innover igjen')
        # skrå nabokant: hjørnet glir langs nabokanten
        await R('editShape',{'id':s1,'op':'move','i':0,'to':{'x':x0+1000,'y':y0}}); o=await SL(s1); Q=o['pts']
        await R('editShape',{'id':s1,'op':'edge','i':0,'d':-1000}); o2=await SL(s1); Q2=o2['pts']
        # hjørne 0 skal ligge på linja fra hjørne 3 til der hjørne 0 var
        a,c,n=Q[3],Q[0],Q2[0]; cr=(c['x']-a['x'])*(n['y']-a['y'])-(c['y']-a['y'])*(n['x']-a['x'])
        ok(abs(cr)/((c['x']-a['x'])**2+(c['y']-a['y'])**2)**.5<1 and abs(n['y']-(Q[0]['y']+1000))<1, f'edge: hjørnet glir langs en skrå nabokant: {Q[0]} -> {n}')
        await pg.evaluate('DNTTegn.undo()'); await pg.evaluate('DNTTegn.undo()')
        e=await Rerr('editShape',{'id':s1,'op':'move','i':0,'to':{'x':10000,'y':2500}})
        ok(e and 'krysse seg selv' in e, f'et hjørne over på andre siden gir feil: {e}')
        e=await Rerr('editShape',{'id':s1,'op':'jump','i':0}); ok(e and 'op må være' in e, f'ukjent op: {e}')
        e=await Rerr('editShape',{'id':s1,'op':'move','i':9,'to':{'x':0,'y':0}}); ok(e and 'i må være' in e, f'i utenfor: {e}')
        e=await Rerr('editShape',{'id':s1,'op':'move','i':1}); ok(e and 'to må være' in e, f'move uten to: {e}')
        e=await Rerr('editShape',{'id':s1,'op':'edge','i':1}); ok(e and 'd må være' in e, f'edge uten d: {e}')
        e=await Rerr('editShape',{'id':s1,'op':'move','to':{'x':0,'y':0}}); ok(e and 'mangler i' in e, f'API-et krever i: {e}')
        W0=(await Mo())['walls'][0]['id']
        e=await Rerr('editShape',{'id':W0,'op':'remove','i':0}); ok(e and 'dekker' in e, f'editShape på en vegg gir feil: {e}')
        tri=await R('addSlab',{'pts':[{'x':10000,'y':0},{'x':12000,'y':0},{'x':11000,'y':1500}]})
        e=await Rerr('editShape',{'id':tri,'op':'remove','i':0}); ok(e and 'minst 3' in e, f'et dekke med tre hjørner mister ikke flere: {e}')
        await R('delete',{'id':tri})
        await pg.evaluate('m=>DNTTegn.load(m)',m0)
        await R('editShape',{'id':s1,'op':'move','i':0,'to':{'x':x0,'y':y0}})
        ok(not (await SL(s1))['free'], 'move til samme sted endrer ingenting (dekket følger fortsatt veggene)')

        # ---------- Musa og tastaturet ----------
        await pg.evaluate("DNTTegn.mainView('slab')"); await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(150)
        P=(await SL(s1))['pts']
        async def at(x,y): s=await S(x,y); return s['x'],s['y']
        async def select_slab():
            cx,cy=await at(4000,2500); await pg.mouse.click(cx,cy); await pg.wait_for_timeout(80)
        await select_slab()
        ok(await pg.evaluate('DNTTegn.selection()')==[s1], f"klikk i dekket velger det: {await pg.evaluate('DNTTegn.selection()')} {await pg.evaluate('DNTTegn.mainView()')} {await toast()}")
        ok('Dra et hjørne' in await hud(), f'statuslinjen forteller om grepene: {await hud()}')
        # dra et hjørne med piltast og skrevet avstand
        m0=await Mo()
        cx,cy=await at(P[0]['x'],P[0]['y'])
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx-30,cy-3,steps=4); await pg.wait_for_timeout(50)
        ok('Flytter hjørnet' in await hud(), f'statuslinjen under draget: {await hud()}')
        await key('ArrowLeft'); await pg.keyboard.type('600'); await key('Enter'); await pg.mouse.up(); await pg.wait_for_timeout(100)
        o=await SL(s1)
        ok(o['free'] and has(o['pts'],P[0]['x']-600,P[0]['y']), f"dra hjørnet, piltast og 600 Enter: hjørnet flyttes 600 mm vestover: {o['pts'][:2]}")
        await key('Control+z'); await pg.wait_for_timeout(80); m1=await Mo()
        ok(json.dumps(m1['slabs'])==json.dumps(m0['slabs']), 'ett angresteg for draget (Ctrl+Z gir dekket som følger veggene igjen)')
        # Esc midt i et drag
        await select_slab()
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx-60,cy+40,steps=4)
        mid_drag=(await SL(s1))['pts']
        await key('Escape'); await pg.mouse.up(); await pg.wait_for_timeout(80)
        ok(not has(mid_drag,P[0]['x'],P[0]['y']) and json.dumps((await Mo())['slabs'])==json.dumps(m0['slabs']), 'Esc midt i draget setter alt tilbake')
        # bokstav og Ctrl+Z midt i draget
        await select_slab()
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx-60,cy+40,steps=4)
        await key('w'); t=await toast()
        await key('Control+z'); await pg.mouse.up(); await pg.wait_for_timeout(80)
        ok('Slipp musa' in t, f'bokstav midt i draget: {t}')
        ok(json.dumps((await Mo())['slabs'])==json.dumps(m0['slabs']) and await pg.evaluate("document.querySelector('#bUndo').disabled")==False, 'Ctrl+Z midt i draget avbryter bare draget')
        # festing: et hjørne dras til ytterhjørnet av veggene
        await select_slab()
        gx,gy=await at(-125,-125)
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(gx-3,gy+2,steps=5); await pg.mouse.up(); await pg.wait_for_timeout(80)
        o=await SL(s1)
        ok(has(o['pts'],-125,-125), f"hjørnet fester seg til ytterhjørnet av veggene (-125, -125): {o['pts'][0]}")
        # Shift låser retningen
        Pn=o['pts']; i0=[k for k,q in enumerate(Pn) if has([q],-125,-125)][0]
        cx,cy=await at(-125,-125)
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx-40,cy+40,steps=4)
        await pg.keyboard.down('Shift'); await pg.mouse.move(cx-90,cy+30,steps=4); await pg.mouse.up(); await pg.keyboard.up('Shift'); await pg.wait_for_timeout(80)
        q=(await SL(s1))['pts'][i0]
        ok(abs(q['x']-q['y'])<2 and q['x']<-135, f'Shift låser retningen (diagonalt): {q}')
        await key('Control+z'); await key('Control+z'); await pg.wait_for_timeout(80)
        ok(json.dumps((await Mo())['slabs'])==json.dumps(m0['slabs']), 'to angresteg for to drag')

        # midtgrep: klikk legger et hjørne midt på kanten, dra lager et nytt hjørne der musa er
        await select_slab()
        mx,my=(P[0]['x']+P[1]['x'])/2,(P[0]['y']+P[1]['y'])/2
        sx,sy=await at(mx,my); await pg.mouse.click(sx,sy); await pg.wait_for_timeout(80)
        o=await SL(s1)
        ok(len(o['pts'])==5 and has(o['pts'],mx,my), 'klikk på punktet midt på en kant legger et hjørne der')
        ok('Hjørne' in await pg.inner_text('#props') and 'Delete' in await hud(), 'det nye hjørnet er valgt (panelet og statuslinjen)')
        await key('Delete'); await pg.wait_for_timeout(80); o=await SL(s1)
        ok(len(o['pts'])==4 and await pg.evaluate('DNTTegn.selection()')==[s1], 'Delete tar bort det valgte hjørnet, dekket blir stående')
        await key('Control+z'); await key('Control+z'); await pg.wait_for_timeout(80)
        await select_slab()
        await pg.mouse.move(sx,sy); await pg.mouse.down(); await pg.mouse.move(sx+5,sy-40,steps=4)
        await key('ArrowUp'); await pg.keyboard.type('800'); await key('Enter'); await pg.mouse.up(); await pg.wait_for_timeout(80)
        o=await SL(s1)
        ok(len(o['pts'])==5 and has(o['pts'],mx,my+800), f"dra midtpunktet, piltast og 800: nytt hjørne 800 mm inn i dekket (et innhakk): {o['pts']}")
        await key('Control+z'); await pg.wait_for_timeout(80)
        # Ctrl og dra midtpunktet: hele kanten flyttes parallelt
        await select_slab()
        await pg.keyboard.down('Control'); await pg.mouse.move(sx,sy); await pg.mouse.down(); await pg.keyboard.up('Control')
        await pg.mouse.move(sx,sy+40,steps=4); await pg.wait_for_timeout(50)
        h=await hud()
        await pg.keyboard.type('700'); await key('Enter'); await pg.mouse.up(); await pg.wait_for_timeout(80)
        o=await SL(s1)
        ok('Flytter kanten' in h and 'utover' in h, f'statuslinjen for kanten: {h}')
        ok(len(o['pts'])==4 and has(o['pts'],P[0]['x'],P[0]['y']-700) and has(o['pts'],P[1]['x'],P[1]['y']-700), f"Ctrl og dra midtpunktet, 700 Enter: kanten flyttes 700 mm ut: {o['pts']}")
        await key('Control+z'); await pg.wait_for_timeout(80)
        # Ctrl og dra med musa (uten tall)
        await select_slab()
        await pg.keyboard.down('Control'); await pg.mouse.move(sx,sy); await pg.mouse.down(); await pg.keyboard.up('Control')
        tx,ty=await at(mx+700,my+1000); await pg.mouse.move(tx,ty,steps=5); await pg.mouse.up(); await pg.wait_for_timeout(80)
        o=await SL(s1); ys=sorted(q['y'] for q in o['pts'])
        ok(len(o['pts'])==4 and abs(ys[0]-ys[1])<0.5 and 950<ys[0]-P[0]['y']<1050, f'Ctrl og dra: kanten står parallell og følger musa på tvers: {ys}')
        await key('Control+z'); await pg.wait_for_timeout(80)
        # et drag som gir en figur som krysser seg selv, forkastes
        await select_slab()
        cx,cy=await at(P[0]['x'],P[0]['y']); fx,fy=await at(10000,2500)
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(fx,fy,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(80)
        ok('krysse seg selv' in await toast() and json.dumps((await Mo())['slabs'])==json.dumps(m0['slabs']), f'et drag som krysser omrisset, forkastes med melding: {await toast()}')
        # et hjørne dratt oppå nabohjørnet forsvinner
        await select_slab()
        nx,ny=await at(P[1]['x'],P[1]['y'])
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(nx+2,ny+2,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(80)
        o=await SL(s1)
        ok(len(o['pts'])==3, f"et hjørne dratt oppå nabohjørnet slås sammen med det: {len(o['pts'])} hjørner")
        # Delete på et hjørne når det bare er tre igjen
        cx,cy=await at(o['pts'][0]['x'],o['pts'][0]['y']); await pg.mouse.click(cx,cy); await pg.wait_for_timeout(80)
        await key('Delete'); await pg.wait_for_timeout(80)
        ok(len((await SL(s1))['pts'])==3 and 'minst 3' in await toast() and await pg.evaluate('DNTTegn.selection()')==[s1], f'Delete på et av tre hjørner gir melding, dekket blir stående: {await toast()}')
        await key('Escape'); await pg.wait_for_timeout(50)
        ok(await pg.evaluate('DNTTegn.selection()')==[s1], 'Esc slipper først hjørnet, dekket er fortsatt valgt')
        await key('Control+z'); await pg.wait_for_timeout(80)
        ok(json.dumps((await Mo())['slabs'])==json.dumps(m0['slabs']), 'angre tilbake til dekket som følger veggene')

        # ---------- 2. etasje: dekket innenfor ytterveggene blir frihånd, ytterveggene under blir stående ved overkant ----------
        await pg.evaluate("DNTTegn.mainView('plan')")
        lv=await R('addLevel',{'copyWalls':1,'slab':1})
        md=await Mo(); s2=[s for s in md['slabs'] if s['lvl']==lv][0]['id']; h0=[w['height'] for w in md['walls'] if w['lvl']==md['levels'][0]['id']]
        await pg.evaluate('l=>DNTTegn.level(l)',lv); await pg.evaluate("DNTTegn.mainView('slab')"); await pg.wait_for_timeout(100)
        Q=(await SL(s2))['pts']
        await R('editShape',{'id':s2,'op':'move','i':2,'to':{'x':Q[2]['x']-1000,'y':Q[2]['y']}})
        md=await Mo(); h1=[w['height'] for w in md['walls'] if w['lvl']==md['levels'][0]['id']]
        ok((await SL(s2))['free'] and h0==h1, f'etasjeskilleren blir frihånd, veggene under er uendret: {h0} {h1}')

        # ---------- Kontrollfunn samme kveld ----------
        import re
        def depths(ifc): return sorted(re.findall(r"IFCEXTRUDEDAREASOLID\([^;]*,([0-9.E+-]+)\);",ifc))
        WALLS=[((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))]
        async def fresh(walls=WALLS):
            await pg.evaluate("DNTTegn.mainView('plan')"); await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
            return [await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400}) for a,bb in walls]
        # 7: en kant flyttet forbi motsatt side avvises
        await fresh(); s1=await R('addSlab',{'kind':'bjelkelag'}); P=(await SL(s1))['pts']
        e=await Rerr('editShape',{'id':s1,'op':'edge','i':2,'d':-7000})
        ok(e and 'forbi motsatt side' in e and not (await SL(s1))['free'], f'en kant som flyttes forbi motsatt side, avvises: {e}')
        await R('editShape',{'id':s1,'op':'edge','i':2,'d':-4000}); o=await SL(s1)
        ok(area(o['pts'])>0 and has(o['pts'],7875,875), f"en kant som flyttes innover, men ikke forbi, godtas: {o['pts']}")
        await pg.evaluate('DNTTegn.undo()')
        # 8: pigg, klemt hjørne og hjørne på en annen kant avvises
        e=await Rerr('editShape',{'id':s1,'op':'add','i':0,'to':{'x':9875,'y':125}})
        ok(e and 'oppå hverandre' in e, f'pigg uten bredde avvises: {e}')
        await R('editShape',{'id':s1,'op':'add','i':0}); await R('editShape',{'id':s1,'op':'add','i':3}); Q=(await SL(s1))['pts']
        e=await Rerr('editShape',{'id':s1,'op':'move','i':1,'to':Q[3]})
        ok(len(Q)==6 and e and 'oppå hverandre' in e, f'to hjørner oppå hverandre avvises: {e}')
        e=await Rerr('editShape',{'id':s1,'op':'move','i':1,'to':{'x':(Q[3]['x']+Q[4]['x'])/2+(Q[4]['x']-Q[3]['x'])/4,'y':Q[3]['y']}})
        ok(e and 'oppå hverandre' in e, f'et hjørne på en annen kant avvises: {e}')
        await R('editShape',{'id':s1,'op':'move','i':1,'to':{'x':4000,'y':1500}}); o=await SL(s1)
        ok(has(o['pts'],4000,1500) and len(o['pts'])==6, 'et vanlig innhakk godtas fortsatt')
        await pg.evaluate('DNTTegn.undo()'); await pg.evaluate('DNTTegn.undo()'); await pg.evaluate('DNTTegn.undo()')
        # 9: figuren snur når et hjørne flyttes, men hjørnet beholder indeksen
        await R('editShape',{'id':s1,'op':'remove','i':0}); T3=(await SL(s1))['pts']
        await R('editShape',{'id':s1,'op':'move','i':0,'to':{'x':27875,'y':20125}}); o=await SL(s1)
        ok(len(T3)==3 and has([o['pts'][0]],27875,20125) and area(o['pts'])>0, f"hjørnet som flyttes, har samme indeks etter at figuren snur: {o['pts']}")
        # 6: dekke med kant inner i 2. etasje beholder koblingen til ytterveggene under etter et grep
        ids=await fresh([((0,0),(8000,0)),((8000,0),(11000,0)),((11000,0),(11000,3000)),((11000,3000),(8000,3000)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))])
        L2=await R('addLevel',{'z':2650,'slab':0})
        s2=await R('addSlab',{'kind':'betong','lvl':L2,'walls':ids,'edge':'inner'})
        d0=depths(await pg.evaluate('DNTTegn.toIFC()'))
        await R('editShape',{'id':s2,'op':'add','i':0}); d1=depths(await pg.evaluate('DNTTegn.toIFC()'))
        ok((await SL(s2))['free'] and d0==d1 and len(d0)>8, f"hakket i veggen under dekket blir stående når dekket blir frihånd: {len(d0)} og {len(d1)} biter, {(await SL(s2))['free']}")
        await fresh(); L2=await R('addLevel',{'copyWalls':1,'slab':1}); md=await Mo(); L1=md['levels'][0]['id']
        s2=[x for x in md['slabs'] if x['lvl']==L2][0]['id']
        hx=lambda m: sorted(set(w['height'] for w in m['walls'] if w['lvl']==L1))
        await R('editShape',{'id':s2,'op':'add','i':0})
        ok(hx(await Mo())==[2650], f'etter grepet står ytterveggene ved overkant: {hx(await Mo())}')
        await R('updateSlab',{'id':s2,'top':200})
        ok(hx(await Mo())==[2850], f'ny overkant: ytterveggene under følger (frihånd fra vegger): {hx(await Mo())}')
        await R('updateSlab',{'id':s2,'edge':'outer'}); h_o=hx(await Mo())
        await R('updateSlab',{'id':s2,'edge':'inner'}); h_i=hx(await Mo())
        ok(h_o==[2600] and h_i==[2850], f'bytte av kant flytter ytterveggene under: {h_o} {h_i}')
        await R('updateSlab',{'id':s2,'top':0}); await R('delete',{'id':s2})
        ok(hx(await Mo())==[2400], f'slettes dekket, går ytterveggene ned igjen: {hx(await Mo())}')
        hems=await R('addSlab',{'lvl':L2,'pts':[{'x':125,'y':125},{'x':3000,'y':125},{'x':3000,'y':4875},{'x':125,'y':4875}]})
        ok(hx(await Mo())==[2400] and not (await Mo())['slabs'][-1].get('under'), 'et dekke tegnet på frihånd (hems) endrer fortsatt ingen vegger')

        # ---------- Musa: låsing, Ctrl, piltast på kanten, Delete to ganger, nytt tall ----------
        await fresh(); s1=await R('addSlab',{'kind':'bjelkelag'}); m0=await Mo()
        await pg.evaluate("DNTTegn.mainView('slab')"); await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(150)
        cx,cy=await at(125,125)
        for how in ['Escape','Control+z']:
            await select_slab()
            await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx-30,cy+3,steps=4)
            await key('ArrowLeft'); await key(how); await pg.mouse.up(); await pg.wait_for_timeout(60)
            await select_slab()
            await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx-60,cy+60,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(60)
            o=await SL(s1); q=[p_ for p_ in o['pts'] if p_['x']<0]
            ok(q and q[0]['y']<-100, f'{how} midt i draget slipper piltastlåsen, neste drag går dit musa går: {q}')
            await key('Control+z'); await pg.wait_for_timeout(60)
        ok(json.dumps((await Mo())['slabs'])==json.dumps(m0['slabs']), 'tilbake til dekket som følger veggene')
        # Ctrl holdes mens tallet skrives
        await select_slab(); sx,sy=await at(4000,125)
        await pg.keyboard.down('Control'); await pg.mouse.move(sx,sy); await pg.mouse.down(); await pg.mouse.move(sx,sy+40,steps=4)
        await pg.keyboard.type('700'); await pg.wait_for_timeout(60); h=await hud(); await key('Enter'); await pg.mouse.up(); await pg.keyboard.up('Control'); await pg.wait_for_timeout(60)
        o=await SL(s1)
        ok('700' in h and has(o['pts'],125,-575) and has(o['pts'],7875,-575), f"tall skrevet med Ctrl nede flytter kanten 700 mm: {h} {o['pts']}")
        await key('Control+z'); await pg.wait_for_timeout(60)
        # piltast på tvers av kanten
        await select_slab()
        await pg.keyboard.down('Control'); await pg.mouse.move(sx,sy); await pg.mouse.down(); await pg.keyboard.up('Control'); await pg.mouse.move(sx,sy+20,steps=3)
        await key('ArrowLeft'); t=await toast(); await pg.mouse.move(sx,sy+60,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(60)
        ys=sorted(q['y'] for q in (await SL(s1))['pts'])
        ok('kan ikke låses' in t and ys[0]<-100, f'piltast under kantdraget gir melding, og kanten følger musa: {t} {ys}')
        await key('Control+z'); await pg.wait_for_timeout(60)
        # Delete to ganger etter et valgt hjørne
        await select_slab(); await pg.mouse.click(sx,sy); await pg.wait_for_timeout(60)
        await key('Delete'); await pg.wait_for_timeout(40); n1=len((await SL(s1))['pts'])
        await key('Delete'); await pg.wait_for_timeout(40); t=await toast(); still=await SL(s1)
        ok(n1==4 and still and 'Delete igjen' in t, f'Delete nummer to etter et hjørne sletter ikke dekket, men gir melding: {t}')
        await key('Delete'); await pg.wait_for_timeout(40)
        ok(await SL(s1) is None, 'Delete en gang til sletter dekket')
        await key('Control+z'); await key('Control+z'); await key('Control+z'); await pg.wait_for_timeout(60)
        ok(json.dumps((await Mo())['slabs'])==json.dumps(m0['slabs']), 'angret tilbake')
        # nytt tall etter et grep-drag
        await select_slab()
        await pg.mouse.move(cx,cy); await pg.mouse.down(); await pg.mouse.move(cx-30,cy+2,steps=4); await key('ArrowLeft'); await pg.mouse.move(cx-50,cy+2,steps=3); await pg.mouse.up(); await pg.wait_for_timeout(60)
        await pg.keyboard.type('800'); await key('Enter'); await pg.wait_for_timeout(60); o=await SL(s1)
        ok(has(o['pts'],-675,125) and len(o['pts'])==4, f"nytt tall etter draget flytter hjørnet 800 mm fra der det var: {o['pts']}")
        await pg.keyboard.type('300'); await key('Enter'); await pg.wait_for_timeout(60); o=await SL(s1)
        ok(has(o['pts'],-175,125), f"og et tall til: {o['pts']}")
        await pg.keyboard.type('-9000'); await key('Enter'); await pg.wait_for_timeout(60); o=await SL(s1)
        ok(has(o['pts'],-175,125) and 'krysse' in await toast(), f"et tall som gir en ugyldig figur, avvises, og forrige står: {await toast()}")
        await key('Control+z'); await pg.wait_for_timeout(60)
        ok(json.dumps((await Mo())['slabs'])==json.dumps(m0['slabs']), 'ett angresteg for draget med nye tall')
        await key('Escape'); await select_slab()
        await pg.keyboard.down('Control'); await pg.mouse.move(sx,sy); await pg.mouse.down(); await pg.keyboard.up('Control'); await pg.mouse.move(sx,sy+40,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(60)
        await pg.keyboard.type('500'); await key('Enter'); await pg.wait_for_timeout(60); o=await SL(s1)
        ok(has(o['pts'],125,-375), f"nytt tall etter at kanten er dratt: {o['pts']}")
        await pg.evaluate('DNTTegn.toIFC()'); await pg.wait_for_timeout(1600)
        ok(not errs, f'ingen feil på siden: {errs[:3]}')
        await b.close()
asyncio.run(main())
