"""Rett trapp (E), punkt 6 i docs/arbeidsko.md (8. desember 2026), etter docs/plan-trapper-utsparinger.md:
opptrinn og inntrinn regnes ut fra etasjehøyden, hullet i dekket over lages av trappen, kontroll mot TEK17 § 12-14 med regelprofil,
pil opp med OPP og NED, trinn over plansnittet stiplet, tekst «13 opptr. 181/260» på arket, 3D, snitt, DXF og IFC (IfcStair med IfcStairFlight).
Verktøyet med mus og tastatur: to klikk, skrevet lengde, Q, S, Esc, Delete og angre."""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
def area(P):
    a=0
    for i in range(len(P)):
        p,q=P[i],P[(i+1)%len(P)]; a+=p['x']*q['y']-q['x']*p['y']
    return abs(a/2)
def same_pts(A,B,tol=1):
    return len(A)==len(B) and all(any(abs(a['x']-b['x'])<=tol and abs(a['y']-b['y'])<=tol for b in B) for a in A)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1500)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.load({name:'Trapp',walls:[],types:null})")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def Rerr(c,a):
            return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        ST=lambda i: pg.evaluate('i=>DNTTegn.stair(i)',i)
        SL=lambda i: pg.evaluate('i=>DNTTegn.slab(i)',i)
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        hud=lambda: pg.evaluate("(document.querySelector('#hud')||{}).textContent||''")
        key=pg.keyboard.press
        def avvik(s): return sorted(c['key'] for c in s['checks'] if c['level']=='avvik')
        for a,bb in [((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})

        # ---------- API ----------
        e=await Rerr('addStair',{'x':1000,'y':2500})
        ok(e and 'ingen etasje over' in e, f'trapp uten etasje over gir feil: {e}')
        await R('addLevel',{'z':2350,'copyWalls':1,'slab':1,'thick':250})
        L=await pg.evaluate('DNTTegn.levels()'); L1,L2=L[0]['id'],L[1]['id']
        await pg.evaluate('i=>DNTTegn.level(i)',L1)
        sid=(await Mo())['slabs'][0]['id']; a0=(await SL(sid))['area']; j0=(await SL(sid))['joists']
        st=await R('addStair',{'x':1000,'y':2500,'ang':0})
        note=await pg.evaluate('DNTTegn.note()')
        s=await ST(st)
        ok(s['n']==13 and abs(s['rise']-180.8)<0.05 and s['going']==260 and s['run']==3120 and s['height']==2350,
           f"H 2350: 13 opptrinn à 180,8, inntrinn 260, løp 3120: n {s['n']} R {s['rise']} G {s['going']} løp {s['run']}")
        ok(s['to']==L2 and s['lvl']==L1 and s['rule']['key']=='generell' and not s['rule']['own'], f"trappen går til etasjen over, regelprofil generell fra prosjektet: {s['to']} {s['rule']}")
        ok(s['text']=='13 opptr. 181/260', f"teksten på arket: {s['text']}")
        ok(note and '13' in note and '260' in note, f'meldingen etter addStair: {note}')
        ok(s['hole'] and s['hole']['lvl']==L2 and len(s['hole']['pts'])==4 and s['under']==2100, f"hullet ligger i dekket i 2. etasje, 2100 under dekket: {s['hole']} {s['under']}")
        ok(s['headroom']is not None and s['headroom']>=2100 and avvik(s)==[], f"fri høyde {s['headroom']}, ingen avvik: {avvik(s)}")
        ok(not s['kontrollert'] and any('§ 12-14' in c['src'] for c in s['checks']), 'tallene er merket som ikke kontrollert, kildene peker på TEK17 § 12-14')
        o=await SL(sid); ha=area(s['hole']['pts'])/1e6
        ok(abs((a0-o['area'])-ha)<0.02 and o['holes']==1 and s['hole']['id'] in o['openings'], f"dekket blir mindre med hullet: {a0} -> {o['area']} (hull {ha:.2f} m²)")
        ok(o['joists']>j0, f'bjelkene stopper ved hullet (flere biter): {j0} -> {o["joists"]}')
        # hullet er like bredt som trappen pluss klaringen (20 mm hver side)
        xs=[p['x'] for p in s['hole']['pts']]; ys=[p['y'] for p in s['hole']['pts']]
        ok(abs(max(ys)-min(ys)-940)<1 and abs(max(xs)-(1000+3120))<1, f'hullet er 900 + 2 × 20 mm bredt og ender i toppen av løpet: x {min(xs)} til {max(xs)}, y {min(ys)} til {max(ys)}')

        # kontrollen
        await R('updateStair',{'id':st,'going':220}); s=await ST(st)
        ok('inntrinn' in avvik(s) and 'trinnformel' in avvik(s), f'inntrinn 220 gir avvik: {avvik(s)}')
        await R('updateStair',{'id':st,'going':'auto','w':800}); s=await ST(st)
        ok(avvik(s)==['bredde'], f'bredde 800 i en generell trapp gir avvik: {avvik(s)}')
        await R('updateStair',{'id':st,'rule':'boenhet'}); s=await ST(st)
        ok(avvik(s)==[] and s['rule']['own'], f'regelprofil boenhet på trappen selv: 800 er nok: {avvik(s)} {s["rule"]}')
        await R('updateStair',{'id':st,'rule':'','w':900,'rail':'L'}); s=await ST(st)
        ok(avvik(s)==['handloper'], f'håndløper bare på én side gir avvik: {avvik(s)}')
        await R('updateStair',{'id':st,'rail':'both'})
        await R('updateStair',{'id':st,'rule':'unntatt','going':200}); s=await ST(st)
        ok(avvik(s)==[] and all(c['level']=='info' for c in s['checks']), 'profilen unntatt gir bare opplysninger')
        await R('updateStair',{'id':st,'rule':'','going':'auto'})
        for bad,msg in [({'w':200},'300'),({'going':90},'going'),({'n':1},'n'),({'rt':400},'rt'),({'clear':-5},'clear')]:
            e=await Rerr('updateStair',{'id':st,**bad}); ok(e and msg in e, f'{bad} avvises: {e}')
        e=await Rerr('addStair',{'x':1000,'y':2500,'kind':'spiral'}); ok(e and 'Ukjent trapp' in e, f'ukjent trappetype: {e}')

        # setLevelZ: trappen følger etasjehøyden, prosjektprofil boenhet
        await R('setSite',{'stairRule':'boenhet'}); await R('updateLevel',{'id':L2,'z':2650}); s=await ST(st)
        h=s['hole']['pts']; hx=[p['x'] for p in h]
        ok(s['n']==15 and abs(s['rise']-176.7)<0.05 and s['going']==265 and s['rule']['key']=='boenhet', f"H 2650, boenhet: 15 opptrinn à {s['rise']}/{s['going']}")
        ok(abs(min(hx)-(1000+335))<1 and abs(max(hx)-min(hx)-3375)<1, f'hullet starter 335 mm inn og er 3375 mm langt: {min(hx)} til {max(hx)}')
        await R('updateLevel',{'id':L2,'z':3500}); s=await ST(st)
        ok('repos' in avvik(s), f'3500 mm uten repos gir avvik: {avvik(s)}')
        await R('updateLevel',{'id':L2,'z':2350}); await R('setSite',{'stairRule':'generell'})
        s=await ST(st); ok(s['n']==13 and avvik(s)==[], 'tilbake til 2350 og generell')
        await R('updateStair',{'id':st,'hole':0}); s=await ST(st)
        ok(s['hole'] is None and 'fri' in avvik(s) and len((await Mo())['slabOpenings'])==0, f'hole 0: ingen åpning, og fri høyde blir avvik: {avvik(s)}')
        await R('updateStair',{'id':st,'hole':1})

        # slette og angre, slette etasjen
        n0=len((await Mo())['slabOpenings'])
        await R('delete',{'id':st}); m=await Mo()
        ok(len(m['stairs'])==0 and len(m['slabOpenings'])==n0-1, 'slett trappen: hullet går også')
        await pg.evaluate('DNTTegn.undo()'); m=await Mo(); s=await ST(st)
        ok(len(m['stairs'])==1 and s['hole'] and len(m['slabOpenings'])==n0, 'angre: trappen og hullet er tilbake')
        hid=s['hole']['id']; await R('delete',{'id':hid}); s=await ST(st)
        ok(s['hole'] is None and (await Mo())['stairs'][0]['hole']==0, 'slett hullet alene: trappen får hole 0')
        await pg.evaluate('DNTTegn.undo()')
        await R('deleteLevel',{'id':L2}); m=await Mo(); note=await pg.evaluate('DNTTegn.note()')
        ok(len(m['stairs'])==0 and len(m['slabOpenings'])==0 and note and 'trapp' in note.lower(), f'slett etasjen over: trappen og hullet går, med melding: {note}')
        await pg.evaluate('DNTTegn.undo()'); ok(len((await Mo())['stairs'])==1, 'angre sletting av etasjen')

        # flytte og dreie: hullet følger
        await R('moveSelection',{'ids':[st],'dx':500,'dy':0}); s=await ST(st)
        ok(abs(min(p['x'] for p in s['hole']['pts'])-1500)<1, 'flytt trappen: hullet følger')
        await pg.evaluate('DNTTegn.undo()')
        await R('updateStair',{'id':st,'turn':1}); s2=await ST(st); s=await pg.evaluate('i=>DNTTegn.stair(i)',st)
        ok(s2['ang']==180 and abs(s2['x']-4120)<1, f"turn: trappen snus, samme fotavtrykk: ang {s2['ang']} x {s2['x']}")
        await pg.evaluate('DNTTegn.undo()')

        # arket, DXF og IFC
        sh=await pg.evaluate('DNTTegn.sheets()'); svg=''.join(x['svg'] for x in sh)
        ok('OPP' in svg and 'NED' in svg and '13 opptr. 181/260' in svg, 'arket: OPP i 1. etasje, NED i 2. etasje og «13 opptr. 181/260»')
        ok('stroke-dasharray' in svg, 'arket har stiplede streker (trinn over plansnittet)')
        dxf=await pg.evaluate('DNTTegn.toDXF()')
        ok('OPP' in dxf and 'NED' in dxf and 'SKJULT' in dxf, 'DXF har OPP, NED og laget SKJULT')
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'trapp.ifc'),'w',encoding='utf-8').write(ifc)
        ok(ifc.count('IFCSTAIR(')==1 and '.STRAIGHT_RUN_STAIR.' in ifc and ifc.count('IFCSTAIRFLIGHT(')==1 and ifc.count('IFCRELVOIDSELEMENT(')>=1, 'IFC: én IfcStair (rett løp), ett IfcStairFlight og hullet som IfcRelVoidsElement')
        try:
            import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom, ifcopenshell.util.element as UE
            f=ifcopenshell.open(os.path.join(OUT,'trapp.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
            ok(len(l.statements)==0, f'IFC validering: {len(l.statements)} feil {l.statements[:2]}')
            gs=ifcopenshell.geom.settings(); bad=[x.is_a() for x in f.by_type('IfcProduct') if x.Representation and not ifcopenshell.geom.create_shape(gs,x)]
            ok(not bad, f'alle IFC-produkter har geometri {bad}')
            fl=f.by_type('IfcStairFlight')[0]; ps=UE.get_psets(fl).get('Pset_StairFlightCommon',{})
            ok(ps.get('NumberOfRiser')==13 and ps.get('NumberOfTreads')==12 and abs(ps.get('TreadLength',0)-260)<0.5, f'Pset_StairFlightCommon: {ps}')
            stair=f.by_type('IfcStair')[0]; agg=[r for r in f.by_type('IfcRelAggregates') if r.RelatingObject==stair]
            ok(agg and fl in agg[0].RelatedObjects, 'IfcStair samler IfcStairFlight')
            gw=ifcopenshell.geom.settings(); gw.set('use-world-coords',True)
            v=ifcopenshell.geom.create_shape(gw,fl).geometry.verts; xs=v[0::3]; ys=v[1::3]; zs=v[2::3]
            ok(abs(max(zs)-min(zs)-2.35*12/13)<0.02 and abs(max(xs)-min(xs)-3.12)<0.02 and abs(max(ys)-min(ys)-0.9)<0.02 and abs(min(xs)-1.0)<0.02, f'trappeløpet i IFC: {max(xs)-min(xs):.3f} m langt, {max(ys)-min(ys):.3f} m bredt, {max(zs)-min(zs):.3f} m høyt, fra x {min(xs):.3f}')
            vo=[r for r in f.by_type('IfcRelVoidsElement') if r.RelatingBuildingElement.is_a('IfcSlab')]
            ok(len(vo)==1, f'hullet skjærer dekket i IFC: {len(vo)}')
        except ImportError: print('SKIP ifcopenshell')

        # 3D: trappen er med
        await pg.evaluate("DNTTegn.view('3d')"); await pg.wait_for_timeout(600)
        await pg.screenshot(path=os.path.join(OUT,'trapp_3d.png'))

        # ---------- verktøyet med mus og tastatur ----------
        await R('delete',{'id':st})
        await pg.evaluate("DNTTegn.mainView('plan')"); await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(200)
        await pg.mouse.click(5,5); await key('Escape'); await key('e'); await pg.mouse.move(700,450)
        ok('Klikk foten' in await hud(), f'E: trappeverktøyet: {(await hud())[:90]}')
        a=await S(1000,2500); c=await S(4000,2500)
        await pg.mouse.move(a['x'],a['y']); await pg.mouse.click(a['x'],a['y']); await pg.mouse.move(c['x'],c['y'])
        hd=await hud(); ok('13 opptr. 181/260' in hd and 'ingen avvik' in hd, f'statuslinjen viser trappen under musa: {hd[:160]}')
        await key('Escape'); await pg.mouse.move(c['x']+5,c['y'])
        ok('Klikk foten' in await hud(), 'Esc glemmer foten')
        await pg.mouse.click(a['x'],a['y']); await pg.mouse.click(c['x'],c['y'])
        m=await Mo(); ok(len(m['stairs'])==1 and abs(m['stairs'][0]['ang'])<0.5 and abs(m['stairs'][0]['x']-1000)<1, f"to klikk lager trappen mot øst: {[(x['x'],x['y'],x['ang']) for x in m['stairs']]}")
        st=m['stairs'][0]['id']; sel=await pg.evaluate('DNTTegn.selection()')
        ok(sel==[st], f'trappen er valgt etterpå: {sel}')
        s0=await ST(st); await key('q'); s=await ST(st)
        ok(s['ang']==90 and same_pts([s0['outline'][0]],[s0['outline'][0]]) , f"Q dreier trappen 90 grader: {s['ang']}")
        await key('Control+z'); s=await ST(st); ok(s['ang']==0, 'Ctrl+Z tilbake')
        await key('s'); s=await ST(st)
        ok(abs(s['ang']-180)<0.5 and same_pts(s['outline'],s0['outline']), f"S snur trappen med samme fotavtrykk: {s['ang']}")
        await key('Control+z')
        await key('Delete'); ok(len((await Mo())['stairs'])==0 and len((await Mo())['slabOpenings'])==0, 'Delete sletter trappen og hullet')
        await key('Control+z'); ok(len((await Mo())['stairs'])==1, 'Ctrl+Z henter den igjen')
        await R('delete',{'id':st})
        # skrevet lengde
        await key('e'); await pg.mouse.click(a['x'],a['y']); n=await S(1000,4000); await pg.mouse.move(n['x'],n['y'])
        for ch in '3600': await key(ch)
        await key('Enter'); m=await Mo()
        ok(len(m['stairs'])==1 and abs(m['stairs'][0]['ang']-90)<0.5 and abs(float(m['stairs'][0]['going'])-300)<0.1, f"skrevet lengde 3600 mot nord gir inntrinn 300: {[(x['ang'],x['going']) for x in m['stairs']]}")
        await pg.evaluate('DNTTegn.undo()')
        # Tab og S i verktøyet
        await key('e'); await key('Tab'); t=await toast(); ok('Trapp med repos, 90' in t, f'Tab bytter type: {t}')
        await key('Shift+Tab'); t=await toast(); ok('Rett trapp' in t, f'Shift+Tab tilbake: {t}')
        await key('s'); t=await toast(); ok('venstre kant' in t, f'S bytter hvor klikket er: {t}')
        await pg.mouse.click(a['x'],a['y']); await pg.mouse.click(c['x'],c['y']); m=await Mo()
        ok(len(m['stairs'])==1 and abs(m['stairs'][0]['y']-(2500-450))<1, f"klikket er venstre kant (nord, sett oppover mot øst): midten ligger 450 mm til høyre for klikket: y {m['stairs'][0]['y']}")
        await key('e'); await key('s'); await key('s'); await key('Escape')
        # øverste etasje: ingen etasje over
        await pg.evaluate('i=>DNTTegn.level(i)',L2); await key('e'); await pg.wait_for_timeout(100)
        ok('ingen etasje over' in await hud(), f'i øverste etasje: {(await hud())[:100]}')
        await pg.mouse.click(a['x'],a['y']); t=await toast(); ok('ingen etasje over' in t, f'klikk gir melding: {t}')
        # trappen kan velges i etasjen over gjennom hullet
        await key('Escape'); await key('Escape'); await pg.mouse.click(a['x']+40,a['y']+2); sel=await pg.evaluate('DNTTegn.selection()')
        ok(sel==[m['stairs'][0]['id']], f'klikk på trappen i 2. etasje (gjennom hullet) velger den: {sel}')
        panel=await pg.evaluate("document.querySelector('#props').textContent")
        ok('ikke kontrollert mot gjeldende TEK17' in panel and 'Snu' in panel, 'panelet viser kontrollen med forbeholdet og knappen Snu')
        # gammel fil uten trapper og utsparinger
        await pg.evaluate("DNTTegn.load({name:'Gammel',walls:[],levels:[{id:'L1',name:'1. etasje',z:0}]})"); m=await Mo()
        ok(m['stairs']==[] and m['slabOpenings']==[] and m['site'].get('stairRule')=='generell', 'eldre fil får tomme lister og regelprofil generell')
        print('\n'.join(errs) if errs else 'OK   ingen sidefeil')
        await b.close()
asyncio.run(main())
