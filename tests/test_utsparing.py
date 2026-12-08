"""Utsparing i dekker (H), punkt 6 i docs/arbeidsko.md (8. desember 2026), etter docs/plan-trapper-utsparinger.md:
rektangel, frihånd og hull rundt en pipe (50 mm klaring), arealet og bjelkene i dekket, grep, M, dra, sletting og angre,
eldre filer, plan på arket og IFC (IfcOpeningElement med IfcRelVoidsElement)."""
import asyncio, os, sys, json, math
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
def area(P):
    a=0
    for i in range(len(P)):
        p,q=P[i],P[(i+1)%len(P)]; a+=p['x']*q['y']-q['x']*p['y']
    return abs(a/2)
def ctr(P): return (sum(p['x'] for p in P)/len(P), sum(p['y'] for p in P)/len(P))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1500)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.load({name:'Utsparing',walls:[],types:null})")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def Rerr(c,a):
            return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        SO=lambda i: pg.evaluate('i=>DNTTegn.slabOpening(i)',i)
        SL=lambda i: pg.evaluate('i=>DNTTegn.slab(i)',i)
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        hud=lambda: pg.evaluate("(document.querySelector('#hud')||{}).textContent||''")
        sel=lambda: pg.evaluate('DNTTegn.selection()')
        key=pg.keyboard.press
        for a,bb in [((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})
        await R('addLevel',{'z':2350,'copyWalls':1,'slab':1,'thick':250})
        L=await pg.evaluate('DNTTegn.levels()'); L1,L2=L[0]['id'],L[1]['id']
        sid=(await Mo())['slabs'][0]['id']; s0=await SL(sid)

        # ---------- API ----------
        u=await R('addSlabOpening',{'x':6000,'y':2500,'w':800,'d':600,'purpose':'luke','lvl':L2}); o=await SO(u); s1=await SL(sid)
        ok(o['m2']==0.48 and o['slabs']==[sid] and o['lvl']==L2 and o['purpose']=='luke', f'loftsluke 800 × 600 i dekket i 2. etasje: {o}')
        ok(abs(s0['area']-s1['area']-0.48)<0.011 and s1['holes']==1 and s1['openings']==[u], f"dekket blir 0,48 m² mindre: {s0['area']} -> {s1['area']}")
        ok(s1['joists']>s0['joists'], f"bjelkene stopper ved luka: {s0['joists']} -> {s1['joists']} biter")
        await R('updateSlabOpening',{'id':u,'w':1000}); o=await SO(u); ok(o['m2']==0.6, f'w 1000 gir 0,6 m²: {o["m2"]}')
        await R('updateSlabOpening',{'id':u,'ang':90}); o=await SO(u); xs=[q['x'] for q in o['pts']]
        ok(abs(max(xs)-min(xs)-600)<1, f'ang 90 dreier luka: {max(xs)-min(xs)} mm i x')
        await R('updateSlabOpening',{'id':u,'ang':0,'w':800})
        for bad,msg in [({'w':20},'50 × 50'),({'purpose':'vindu'},'Ukjent formål'),({'clear':-1},'0 til 1000')]:
            e=await Rerr('updateSlabOpening',{'id':u,**bad}); ok(e and msg in e, f'{bad} avvises: {e}')
        e=await Rerr('addSlabOpening',{'w':800}); ok(e and 'trenger x og y' in e, f'uten plassering: {e}')
        u2=await R('addSlabOpening',{'x':20000,'y':2500,'lvl':L2}); n=await pg.evaluate('DNTTegn.note()')
        ok('treffer ikke noe dekke' in n and (await SO(u2))['slabs']==[], f'utenfor dekket gir melding: {n}')
        await R('delete',{'id':u2})
        # frihånd og editShape
        u3=await R('addSlabOpening',{'pts':[{'x':1000,'y':1000},{'x':2000,'y':1000},{'x':1500,'y':1800}],'lvl':L2}); o=await SO(u3)
        ok(o['shape']=='poly' and abs(o['m2']-0.4)<0.01, f'frihånd (trekant) gir 0,4 m²: {o["m2"]}')
        await R('editShape',{'id':u3,'op':'move','i':2,'to':{'x':1500,'y':2000}}); o=await SO(u3)
        ok(abs(o['m2']-0.5)<0.01, f'editShape flytter hjørnet: {o["m2"]}')
        await R('editShape',{'id':u,'op':'add','i':0}); o=await SO(u)
        ok(o['shape']=='poly' and len(o['pts'])==5 and o['m2']==0.48, f'editShape på et rektangel gjør det til frihånd: {len(o["pts"])} hjørner')
        await pg.evaluate('DNTTegn.undo()'); o=await SO(u); ok(o['shape']=='rect', 'angre gir rektangelet igjen')
        await R('updateSlabOpening',{'id':u3,'w':500}); o=await SO(u3)
        ok(o['shape']=='rect', f'et mål på en frihåndsutsparing gjør den til et rektangel rundt omrisset: {o["shape"]}')
        await R('delete',{'id':u3})
        await R('moveSelection',{'ids':[u],'dx':-500,'dy':0}); o=await SO(u); c=ctr(o['pts'])
        ok(abs(c[0]-5500)<1, f'moveSelection flytter luka: {c}')
        await pg.evaluate('DNTTegn.undo()')

        # hull rundt en pipe
        await pg.evaluate('i=>DNTTegn.level(i)',L1)
        await R('addPost',{'kind':'pipe','x':3000,'y':3500,'dia':200,'z0':0,'z1':6000}); pid=(await Mo())['posts'][0]['id']
        up=await R('addSlabOpening',{'post':pid}); o=await SO(up); c=ctr(o['pts']); r=((o['pts'][0]['x']-c[0])**2+(o['pts'][0]['y']-c[1])**2)**.5
        ok(o['lvl']==L2 and o['follows']=={'post':pid} and o['purpose']=='pipe' and len(o['pts'])==24, f"pipa i 1. etasje får hull i gulvet i 2. etasje: {o['lvl']} {o['follows']} {len(o['pts'])} hjørner")
        ok(abs(r-150)<1 and abs(c[0]-3000)<1, f'radius 100 + 50 mm klaring: {r:.1f}')
        again=await R('addSlabOpening',{'post':pid}); n=await pg.evaluate('DNTTegn.note()')
        ok(again==up and 'allerede' in n and len((await Mo())['slabOpenings'])==2, f'ny utsparing rundt samme pipe gir den som finnes: {n}')
        await R('updatePost',{'id':pid,'x':3500}); o=await SO(up); c=ctr(o['pts'])
        ok(abs(c[0]-3500)<1, f'flytt pipa: hullet følger: {c}')
        await R('updateSlabOpening',{'id':up,'clear':100}); o=await SO(up); c=ctr(o['pts']); r=((o['pts'][0]['x']-c[0])**2+(o['pts'][0]['y']-c[1])**2)**.5
        ok(abs(r-200)<1 and o['follows'], f'klaring 100: radius {r:.1f}, følger fortsatt pipa')
        await R('delete',{'id':pid}); m=await Mo()
        ok(not any(x.get('post')==pid for x in m['slabOpenings']), 'slett pipa: hullet går også')
        await pg.evaluate('DNTTegn.undo()'); o=await SO(up); ok(o and o['follows']=={'post':pid}, 'angre: pipa og hullet er tilbake')
        await R('updateSlabOpening',{'id':up,'free':1}); o=await SO(up)
        ok(o['follows'] is None and o['shape']=='poly' and len(o['pts'])==24, f'free 1: hullet blir fritt med samme omriss: {o["shape"]}')
        await pg.evaluate('DNTTegn.undo()')
        await R('moveSelection',{'ids':[up],'dx':0,'dy':-300}); o=await SO(up)
        ok(o['follows'] is None and abs(ctr(o['pts'])[1]-3200)<1, 'hullet flyttet alene: løsrives fra pipa og flyttes')
        await pg.evaluate('DNTTegn.undo()')
        p2=await R('addPost',{'kind':'pipe','x':5000,'y':1000,'dia':200,'z0':0,'z1':2000})
        e=await Rerr('addSlabOpening',{'post':p2}); ok(e and 'går ikke opp gjennom gulvet' in e, f'pipe som ikke når dekket: {e}')
        await R('delete',{'id':p2})

        # ---------- verktøyet ----------
        await pg.evaluate('i=>DNTTegn.level(i)',L2); await pg.evaluate("DNTTegn.mainView('slab')"); await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(200)
        await pg.mouse.click(5,5); await key('Escape'); await key('h'); await pg.mouse.move(700,450); await pg.wait_for_timeout(100)
        h=await hud(); ok('Utsparing (loftsluke' in h or 'Utsparing (' in h, f'H: utsparingsverktøyet i dekkevisningen: {h[:110]}')
        await key('Tab'); t=await toast(); ok('Pipegjennomføring' in t or 'Loftsluke' in t or 'Trappe' in t or 'Utsparing' in t, f'Tab bytter formål: {t}')
        a=await S(1000,1000); c2=await S(2200,1900)
        await pg.mouse.click(a['x'],a['y']); await pg.mouse.move(c2['x'],c2['y']); await pg.mouse.click(c2['x'],c2['y'])
        m=await Mo(); new=[x for x in m['slabOpenings'] if x['id'] not in (u,up)]
        ok(len(new)==1 and abs(new[0]['w']-1200)<1 and abs(new[0]['d']-900)<1 and abs(new[0]['x']-1600)<1, f"to klikk gir 1200 × 900: {[(x['x'],x['y'],x['w'],x['d']) for x in new]}")
        u4=new[0]['id']; ok(await sel()==[u4], 'den nye er valgt')
        await key('Control+z'); ok(len((await Mo())['slabOpenings'])==2, 'Ctrl+Z tar den bort')
        await pg.mouse.click(a['x'],a['y']); await pg.mouse.move(c2['x'],c2['y'])
        for ch in '1200;900': await pg.keyboard.type(ch)
        await key('Enter'); m=await Mo(); new=[x for x in m['slabOpenings'] if x['id'] not in (u,up)]
        ok(len(new)==1 and abs(new[0]['w']-1200)<1 and abs(new[0]['d']-900)<1 and abs(new[0]['x']-1600)<1 and abs(new[0]['y']-1450)<1, f"skrevet 1200;900 mot musa: {[(x['x'],x['y'],x['w'],x['d']) for x in new]}")
        u4=new[0]['id']
        await pg.mouse.click(a['x'],a['y']); await key('Escape'); await pg.mouse.move(700,450); await pg.wait_for_timeout(50)
        ok('Klikk det motsatte' not in await hud(), 'Esc glemmer første hjørne')
        # klikk i en utsparing velger den, også med Dekke-verktøyet
        await key('Escape'); await key('Escape'); await key('b')
        lc=await S(6000,2500); await pg.mouse.click(lc['x'],lc['y']); ok(await sel()==[u], f'klikk i luka med dekkeverktøyet velger luka: {await sel()}')
        panel=await pg.evaluate("document.querySelector('#props').textContent")
        ok('Loftsluke' in panel and '0,48' in panel, 'panelet viser utsparingen med formål og areal')
        # grep: dra et hjørne (luka 800 × 600 har hjørne i (5600, 2200)) 300 mm mot vest (piltast og skrevet avstand)
        await key('h'); await pg.mouse.click(lc['x'],lc['y']); ok(await sel()==[u], 'valgt med H')
        g0=await S(5600,2200); g1=await S(5300,2200)
        await pg.mouse.move(g0['x'],g0['y']); await pg.mouse.down(); await pg.mouse.move(g0['x']-30,g0['y']-3,steps=4); await pg.wait_for_timeout(50)
        await key('ArrowLeft'); await pg.keyboard.type('300'); await key('Enter'); await pg.mouse.up(); await pg.wait_for_timeout(100)
        o=await SO(u); ok(o['shape']=='poly' and any(abs(q['x']-5300)<2 and abs(q['y']-2200)<2 for q in o['pts']), f"dra et hjørne med grep: {o['shape']} {o['pts']}")
        await key('Control+z'); o=await SO(u); ok(o['shape']=='rect', 'Ctrl+Z: ett angresteg tilbake til rektangelet')
        # M flytter med basispunkt
        await pg.mouse.click(lc['x'],lc['y']); await key('m'); b0=await S(6000,2500); b1=await S(6000,3000)
        await pg.mouse.click(b0['x'],b0['y']); await pg.mouse.move(b1['x'],b1['y'],steps=4); await pg.mouse.click(b1['x'],b1['y'])
        o=await SO(u); c=ctr(o['pts']); ok(abs(c[1]-3000)<2 and abs(c[0]-6000)<2, f'M flytter luka 500 mm nordover: {c}')
        await key('Control+z')
        # Delete
        await key('Escape'); await pg.mouse.click(lc['x'],lc['y']); await key('Delete'); ok(not await SO(u), 'Delete sletter luka')
        await key('Control+z'); ok(await SO(u), 'Ctrl+Z henter den')
        # klikk på pipa med H i 1. etasje: hullet finnes og velges
        await pg.evaluate('i=>DNTTegn.level(i)',L1); await key('h'); pp=await S(3500,3500)
        await pg.mouse.click(pp['x'],pp['y']); t=await toast();  ok(await sel()==[up] and 'allerede' in t, f'klikk på pipa: utsparingen finnes og velges: {t}')
        # Ctrl+A tar ikke med hull som følger noe
        await pg.evaluate('i=>DNTTegn.level(i)',L2); await key('Escape'); await key('Escape'); await key('b'); await key('Control+a'); s_=await sel()
        ok(u in s_ and up not in s_, f'Ctrl+A i dekkevisningen tar med luka, ikke hullet som følger pipa: {s_}')

        # ---------- arket, DXF og IFC ----------
        await key('Escape'); await pg.evaluate("DNTTegn.mainView('plan')")
        sh=await pg.evaluate('DNTTegn.sheets()'); ok(len(sh)>=1, 'arket lages')
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'utsparing.ifc'),'w',encoding='utf-8').write(ifc)
        no=len((await Mo())['slabOpenings'])
        ok(ifc.count('IFCOPENINGELEMENT(')>=no and ifc.count('IFCRELVOIDSELEMENT(')>=no, f'IFC: {no} utsparinger som IfcOpeningElement')
        try:
            import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom, ifcopenshell.util.element as UE
            f=ifcopenshell.open(os.path.join(OUT,'utsparing.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
            ok(len(l.statements)==0, f'IFC validering: {len(l.statements)} feil {l.statements[:2]}')
            gs=ifcopenshell.geom.settings(); bad=[x.is_a() for x in f.by_type('IfcProduct') if x.Representation and not ifcopenshell.geom.create_shape(gs,x)]
            ok(not bad, f'alle IFC-produkter har geometri {bad}')
            vo=[r for r in f.by_type('IfcRelVoidsElement') if r.RelatingBuildingElement.is_a('IfcSlab')]
            pu=sorted(UE.get_psets(r.RelatedOpeningElement).get('Pset_OpeningElementCommon',{}).get('Purpose','') for r in vo)
            ok(len(vo)==no and 'Loftsluke' in pu and 'Pipegjennomføring' in pu, f'hullene skjærer dekket, med formål: {pu}')
        except ImportError: print('SKIP ifcopenshell')

        # ---------- eldre fil ----------
        m=await Mo(); m['slabOpenings'].append({'id':'ux','k':'sopen','stair':'finnes_ikke','lvl':L2})
        m['slabOpenings'].append({'id':'uy','k':'sopen','post':'finnes_ikke','lvl':L2})
        await pg.evaluate('m=>DNTTegn.load(m)',m); m2=await Mo()
        ok(not any(x['id'] in ('ux','uy') for x in m2['slabOpenings']) and len(m2['slabOpenings'])==no, 'utsparinger som viser til en trapp eller pipe som ikke finnes, tas bort ved lasting')
        await pg.evaluate("DNTTegn.load({name:'Gammel',walls:[],slabs:[]})"); m=await Mo()
        ok(m['slabOpenings']==[] and m['stairs']==[], 'eldre fil uten lister')
        print('\n'.join(errs) if errs else 'OK   ingen sidefeil')
        await b.close()
asyncio.run(main())
