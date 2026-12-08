"""Trappetyper, punkt 6 andre del i docs/arbeidsko.md (8. desember 2026): trapp med repos (90° og 180°), bratt trapp og stige til hems
(regelprofilen unntatt) og utvendig trapp fra terrenget med plattform foran døra. Bygger på rett trapp (tests/test_trapp.py).
Sjekker løpene, reposet, hullet (L-form og U med trappeøye), snu og speilvend med samme fotavtrykk, kontrollen (repos, reposdybde,
unntatt, plattform), arket, 3D, IFC (QUARTER_TURN_STAIR, HALF_TURN_STAIR, IfcSlab LANDING, IfcMember STRINGER) og verktøyet med
mus og tastatur (Tab bytter type, tre klikk for repos, skrevet lengde, Backspace, Enter, utvendig trapp ved veggen)."""
import asyncio, os, sys, json, re
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
def inpoly(p,P):
    x,y=p; c=False
    for i in range(len(P)):
        a,b=P[i],P[(i+1)%len(P)]
        if (a['y']>y)!=(b['y']>y) and x<(b['x']-a['x'])*(y-a['y'])/(b['y']-a['y'])+a['x']: c=not c
    return c
def area(P):
    a=0
    for i in range(len(P)):
        p,q=P[i],P[(i+1)%len(P)]; a+=p['x']*q['y']-q['x']*p['y']
    return abs(a/2)
def same_pts(A,B,tol=1):
    return len(A)==len(B) and all(any(abs(a['x']-b['x'])<=tol and abs(a['y']-b['y'])<=tol for b in B) for a in A)
def box(P): xs=[p['x'] for p in P]; ys=[p['y'] for p in P]; return (round(min(xs)),round(min(ys)),round(max(xs)),round(max(ys)))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1500)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.load({name:'Trappetyper',walls:[],types:null})")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def Rerr(c,a):
            return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        ST=lambda i: pg.evaluate('i=>DNTTegn.stair(i)',i)
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        hud=lambda: pg.evaluate("(document.querySelector('#hud')||{}).textContent||''")
        panel=lambda: pg.evaluate("document.querySelector('#props').textContent")
        key=pg.keyboard.press
        def avvik(s): return sorted(c['key'] for c in s['checks'] if c['level']=='avvik')
        for a,bb in [((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})
        await R('addLevel',{'z':2350,'copyWalls':1,'slab':1,'thick':250})
        L=await pg.evaluate('DNTTegn.levels()'); L1,L2=L[0]['id'],L[1]['id']
        await pg.evaluate('i=>DNTTegn.level(i)',L1)

        # ---------- trapp med repos, 90° ----------
        sl=await R('addStair',{'kind':'L','x':1000,'y':1000,'ang':0}); s=await ST(sl)
        f=s['flights']
        ok(s['kind']=='L' and s['n']==13 and s['n1']==7 and len(f)==2 and f[0]['n']==7 and f[1]['n']==6 and f[0]['run']==1560 and f[1]['run']==1300,
           f"L: 13 opptrinn, 7 før reposet og 6 etter, løpene 1560 og 1300: {s['n']} {s['n1']} {[(x['n'],x['run']) for x in f]}")
        ok(f[1]['dir']==90 and abs(f[1]['from']['x']-3010)<1 and abs(f[1]['from']['y']-1450)<1 and abs(f[1]['z']-7*2350/13)<0.2,
           f"andre løp går mot nord (til venstre) fra ytterkanten av reposet, 7 opptrinn opp: {f[1]}")
        ok(s['landing'] and s['landing']['kind']=='repos' and s['landing']['depth']==900 and s['land']==900 and abs(s['landing']['z']-1265.4)<0.2,
           f"reposet er 900 × 900 og ligger 7 × 180,8 opp: {s['landing']}")
        ok(box(s['outline'])==(1000,550,3460,2750) and len(s['outline'])==6, f"fotavtrykket er en L: {box(s['outline'])} {len(s['outline'])} hjørner")
        h=s['hole']
        ok(h and h['lvl']==L2 and len(h['pts'])==6 and box(h['pts'])==(1000,530,3480,2750) and h['start']=={'flight':0,'s':0}, f"hullet er en L over hele trappen med 20 mm klaring: {h and (box(h['pts']),len(h['pts']),h['start'])}")
        ok(avvik(s)==[] and s['headroom']==2100, f"ingen avvik, fri høyde {s['headroom']}: {avvik(s)}")
        keys=[c['key'] for c in s['checks']]
        ok('repos_dybde' in keys and 'repos' in keys, f'kontrollen har reposdybde og høyde mellom repos: {keys}')
        o0=s['outline']
        await R('updateStair',{'id':sl,'turn':1}); s=await ST(sl)
        ok(s['ang']==270 and s['side']=='R' and s['n1']==6 and same_pts(s['outline'],o0), f"snu: samme fotavtrykk, går ned mot sør og svinger til høyre: {s['ang']} {s['side']} {s['n1']}")
        await pg.evaluate('DNTTegn.undo()')
        await R('updateStair',{'id':sl,'flip':1}); s=await ST(sl)
        ok(s['side']=='R' and s['flights'][1]['dir']==270 and box(s['outline'])==(1000,-750,3460,1450), f"speilvend: andre løp går mot sør: {s['flights'][1]['dir']} {box(s['outline'])}")
        await pg.evaluate('DNTTegn.undo()')
        await R('updateStair',{'id':sl,'n1':4}); s=await ST(sl)
        ok(s['flights'][0]['n']==4 and s['flights'][1]['n']==9, f"n1 4: løpene {[x['n'] for x in s['flights']]}")
        for bad,msg in [({'n1':12},'n1'),({'land':700},'90°'),({'side':'X'},'side'),({'n1':1},'n1')]:
            e=await Rerr('updateStair',{'id':sl,**bad}); ok(e and msg in e, f'{bad} avvises: {e}')
        await R('updateStair',{'id':sl,'n1':'auto','land':1200}); s=await ST(sl)
        ok(s['land']==1200 and box(s['outline'])[2]==1000+1560+1200 and avvik(s)==[], f"reposet 1200 dypt: {s['land']} {box(s['outline'])}")
        await R('updateStair',{'id':sl,'land':'auto'})
        e=await Rerr('updateStair',{'id':sl,'flip':1,'kind':'straight'}); ok(e and 'flip' in e, f'flip på rett trapp avvises: {e}')

        # ---------- trapp med repos, 180° ----------
        su=await R('addStair',{'kind':'U','x':4200,'y':1000,'ang':0}); s=await ST(su); f=s['flights']
        ok(f[1]['dir']==180 and abs(f[1]['from']['x']-(4200+1560))<1 and abs(f[1]['from']['y']-2000)<1 and s['gap']==100,
           f"U: andre løp går tilbake mot vest, 900 + 100 mm til siden: {f[1]}")
        ok(s['landing']['width']==1900 and box(s['outline'])==(4200,550,6660,2450) and len(s['outline'])==8, f"reposet er 2 × 900 + 100 bredt, fotavtrykket: {s['landing']['width']} {box(s['outline'])} {len(s['outline'])}")
        h=s['hole']
        ok(h and inpoly((5000,1500),h['pts']) and box(h['pts'])==(4200,530,6680,2470), f"hullet tar med trappeøyet mellom løpene: {h and box(h['pts'])}")
        o0=s['outline']; await R('updateStair',{'id':su,'turn':1}); s=await ST(su)
        ok(s['ang']==0 and s['side']=='R' and abs(s['x']-4460)<1 and abs(s['y']-2000)<1 and same_pts(s['outline'],o0), f"snu U: samme fotavtrykk, foten der andre løp sluttet: {s['x']},{s['y']} {s['side']}")
        await pg.evaluate('DNTTegn.undo()')
        # repos: høydeforskjell mellom repos, reposdybde for flere boenheter
        await R('updateLevel',{'id':L2,'z':3500}); s=await ST(su); s2=await ST(sl)
        st0=await R('addStair',{'x':1000,'y':4000,'ang':0}); s3=await ST(st0)
        ok('repos' in avvik(s3) and 'repos' not in avvik(s) and 'repos' not in avvik(s2), f"3500 mm: rett trapp gir avvik for repos, trapp med repos ikke: {avvik(s3)} {avvik(s)} {avvik(s2)}")
        await R('delete',{'id':st0}); await R('updateLevel',{'id':L2,'z':2350})
        await R('updateStair',{'id':su,'rule':'flere','w':1100}); s=await ST(su)
        ok('repos_lengde' in avvik(s), f"flere boenheter: reposet 1100 er for kort (1500): {avvik(s)}")
        await R('updateStair',{'id':su,'land':1500}); s=await ST(su)
        ok('repos_lengde' not in avvik(s) and avvik(s)==[], f"reposet 1500 dypt: {avvik(s)}")
        await R('updateStair',{'id':su,'rule':'','w':900,'land':'auto'})
        # hullet begynner i andre løp når reposet har nok fri høyde (2650, boenhet, to opptrinn før reposet)
        await R('updateLevel',{'id':L2,'z':2650}); await R('updateStair',{'id':su,'rule':'boenhet','n1':2}); s=await ST(su)
        ok(s['hole']['start']['flight']==1 and len(s['hole']['pts'])==4 and avvik(s)==[] and s['headroom']>=2000, f"hullet bare over andre løp: {s['hole']['start']} {len(s['hole']['pts'])} hjørner, fri høyde {s['headroom']}")
        await R('updateStair',{'id':su,'rule':'','n1':'auto'}); await R('updateLevel',{'id':L2,'z':2350})

        # ---------- bratt trapp og stige til hems ----------
        sb=await R('addStair',{'kind':'bratt','x':7000,'y':4500,'ang':180}); s=await ST(sb)
        ok(s['rule']['key']=='unntatt' and not s['rule']['own'] and s['w']==700 and all(c['level']=='info' for c in s['checks']) and abs(s['pitch']-60)<2,
           f"bratt trapp: 700 bred, stigning {s['pitch']}°, regelprofil unntatt, bare opplysninger: {s['rule']} {avvik(s)}")
        ok(s['going']==round(s['rise']/1.732/5)*5 and any(c['key']=='unntatt' and 'rømningsvei' in c['msg'] for c in s['checks']), f"inntrinnet fra 60°: {s['rise']}/{s['going']}, og unntaket er forklart")
        ok(s['hole'] and s['hole']['lvl']==L2, 'bratt trapp lager hull i dekket over')
        await R('updateStair',{'id':sb,'rule':'generell'}); s=await ST(sb)
        ok('inntrinn' in avvik(s) and 'bredde' in avvik(s), f"med regelprofil generell gir den avvik: {avvik(s)}")
        await R('updateStair',{'id':sb,'rule':''})
        ss=await R('addStair',{'kind':'stige','x':2000,'y':4000,'ang':90}); s=await ST(ss)
        ok(s['text'].startswith('Stige, ') and s['w']==500 and s['pitch']>70 and s['avvik']==0, f"stige: {s['text']}, {s['w']} mm, {s['pitch']}°")
        e=await Rerr('updateStair',{'id':ss,'going':20}); ok(e and '30' in e, f'inntrinn under 30 avvises for stige: {e}')

        # ---------- utvendig trapp med plattform ----------
        sx=await R('addStair',{'kind':'ute','x':8100,'y':2500,'ang':180}); s=await ST(sx)
        ok(s['to']==L1 and s['z0']==-600 and s['height']==600 and s['n']==4 and s['going']==320 and s['avvik']==0, f"ute: fra terrenget (−600) opp til plattformen, 4 × 150/320, ingen avvik: {s['z0']} {s['n']} {s['rise']}/{s['going']} {avvik(s)}")
        ok(s['landing']['kind']=='plattform' and s['lw']==1500 and s['land']==1200 and box(s['outline'])==(8125,1750,10285,3250) and s['x']==8125, f"plattformen 1500 × 1200 inntil ytterflaten (punktet inne i veggen flyttes ut), trappen ut fra den: {box(s['outline'])} {s['x']}")
        ok('ytterflaten' in await pg.evaluate('DNTTegn.note()'), 'melding om at punktet i veggen er flyttet ut til ytterflaten')
        ok(s['hole'] is None and any(c['key']=='plattform' and '12-15' in c['msg'] for c in s['checks']), 'ingen hull, og rekkverk over 0,5 m er nevnt')
        await R('setSite',{'ground':-300}); s=await ST(sx)
        ok(s['height']==300 and s['n']==2 and box(s['outline'])[0]==8125, f"terrenget −300: 2 opptrinn, plattformen står ved veggen: {s['n']} {box(s['outline'])}")
        await R('setSite',{'ground':-600})
        for bad,msg in [({'turn':1},'snus'),({'z1':-450},'Plattformen ligger bare'),({'to':L2},'samme etasje'),({'lw':600},'minst like bred')]:
            e=await Rerr('updateStair',{'id':sx,**bad}); ok(e and msg in e, f'{bad} avvises: {e}')
        await R('updateStair',{'id':sx,'z0':-900}); s=await ST(sx); ok(s['height']==900, f"foten oppgitt (z0 −900): {s['height']}")
        await R('updateStair',{'id':sx,'z0':'terreng'}); s=await ST(sx); ok(s['height']==600, 'z0 terreng igjen')
        e=await Rerr('addStair',{'kind':'ute','x':0,'y':0,'to':L2}); ok(e and 'samme etasje' in e, f'addStair ute med to avvises: {e}')

        # ---------- arket, 3D og IFC ----------
        sh=await pg.evaluate('DNTTegn.sheets()'); svg=''.join(x['svg'] for x in sh)
        ok(svg.count('>OPP<')>=5 and svg.count('>NED<')>=4 and 'Stige, ' in svg, f"arket: OPP {svg.count('>OPP<')}, NED {svg.count('>NED<')} og stigen")
        await pg.evaluate("DNTTegn.view('3d')"); await pg.wait_for_timeout(800)
        await pg.screenshot(path=os.path.join(OUT,'trapp_typer_3d.png'))
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'trapp_typer.ifc'),'w',encoding='utf-8').write(ifc)
        ok('.QUARTER_TURN_STAIR.' in ifc and '.HALF_TURN_STAIR.' in ifc and ".USERDEFINED.)" in ifc and ifc.count('.LANDING.)')==3 and ifc.count('.STRINGER.)')==4,
           'IFC: kvartsving, halvsving, stige (USERDEFINED), tre LANDING (to repos og plattformen) og fire vanger')
        try:
            import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom, ifcopenshell.util.element as UE
            fi=ifcopenshell.open(os.path.join(OUT,'trapp_typer.ifc')); lg=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(fi,lg)
            ok(len(lg.statements)==0, f'IFC validering: {len(lg.statements)} feil {lg.statements[:2]}')
            gs=ifcopenshell.geom.settings(); bad=[x.is_a() for x in fi.by_type('IfcProduct') if x.Representation and not ifcopenshell.geom.create_shape(gs,x)]
            ok(not bad, f'alle IFC-produkter har geometri {bad}')
            gw=ifcopenshell.geom.settings(); gw.set('use-world-coords',True)
            st=[x for x in fi.by_type('IfcStair') if x.PredefinedType=='QUARTER_TURN_STAIR'][0]
            kids=[o for r in fi.by_type('IfcRelAggregates') if r.RelatingObject==st for o in r.RelatedObjects]
            fl=[k for k in kids if k.is_a('IfcStairFlight')]; ld=[k for k in kids if k.is_a('IfcSlab')]
            ok(len(fl)==2 and len(ld)==1 and ld[0].PredefinedType=='LANDING', f'L i IFC: to løp og reposet: {[k.is_a() for k in kids]}')
            v=ifcopenshell.geom.create_shape(gw,ld[0]).geometry.verts; xs=v[0::3]; ys=v[1::3]; zs=v[2::3]
            ok(abs(max(zs)-7*2.35/13)<0.01 and abs(min(xs)-2.56)<0.01 and abs(max(xs)-3.46)<0.01 and abs(min(ys)-0.55)<0.01 and abs(max(ys)-1.45)<0.01, f'reposet i IFC: x {min(xs):.3f}-{max(xs):.3f}, y {min(ys):.3f}-{max(ys):.3f}, topp {max(zs):.3f}')
            v=ifcopenshell.geom.create_shape(gw,[k for k in fl if k.Name=='Trappeløp 2'][0]).geometry.verts; xs=v[0::3]; ys=v[1::3]; zs=v[2::3]
            ok(abs(min(ys)-1.45)<0.01 and abs(max(ys)-2.75)<0.01 and abs(max(zs)-2.35*12/13)<0.01 and abs(max(xs)-min(xs)-0.9)<0.01, f'andre løp i IFC går mot nord: y {min(ys):.3f}-{max(ys):.3f}, topp {max(zs):.3f}')
            ex=[x for x in fi.by_type('IfcStair') if UE.get_psets(x).get('Pset_StairCommon',{}).get('IsExternal')]
            ok(len(ex)==1 and [k.Name for r in fi.by_type('IfcRelAggregates') if r.RelatingObject==ex[0] for k in r.RelatedObjects if k.is_a('IfcSlab')]==['Plattform'], 'den utvendige trappen er IsExternal og har plattformen')
            v=ifcopenshell.geom.create_shape(gw,[k for r in fi.by_type('IfcRelAggregates') if r.RelatingObject==ex[0] for k in r.RelatedObjects if k.is_a('IfcSlab')][0]).geometry.verts; zs=v[2::3]
            ok(abs(min(zs)+0.6)<0.01 and abs(max(zs))<0.01, f'plattformen står fra terrenget til gulvet: {min(zs):.3f} til {max(zs):.3f}')
            lad=[x for x in fi.by_type('IfcStair') if x.PredefinedType=='USERDEFINED'][0]
            ok(lad.ObjectType=='Stige', f'stigen har ObjectType Stige: {lad.ObjectType}')
        except ImportError: print('SKIP ifcopenshell')

        # ---------- verktøyet med mus og tastatur ----------
        m=await Mo(); await R('delete',{'ids':[x['id'] for x in m['stairs']]})
        await pg.evaluate("DNTTegn.mainView('plan')"); await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(200)
        await pg.mouse.click(5,5); await key('Escape'); await key('e'); await key('Tab')
        t=await toast(); ok('Trapp med repos, 90' in t, f'E og Tab: trapp med repos: {t}')
        await pg.mouse.move(700,450); ok('Trapp med repos, 90' in await hud() and 'Klikk foten' in await hud(), f'statuslinjen: {(await hud())[:80]}')
        a=await S(1000,1000); q=await S(2560,1000)
        await pg.mouse.click(a['x'],a['y']); await pg.mouse.move(q['x'],q['y'])
        ok('der reposet begynner' in await hud(), f'andre klikk: {(await hud())[:80]}')
        await pg.mouse.click(q['x'],q['y']); t=await toast(); await pg.mouse.move(q['x']+1,q['y']-1)
        ok('Første løp: 7 opptrinn' in t and 'siden andre løp' in await hud(), f'andre klikk gir første løp: {t}')
        n=await S(2000,2200); await pg.mouse.move(n['x'],n['y']); await pg.mouse.click(n['x'],n['y'])
        m=await Mo(); st=m['stairs'][0] if m['stairs'] else {}
        ok(len(m['stairs'])==1 and st.get('kind')=='L' and st.get('side')=='L' and st.get('n1')==7 and abs(st.get('ang',9))<0.5, f"tre klikk: trapp med repos til venstre: {[(x['kind'],x.get('side'),x.get('n1'),x['ang']) for x in m['stairs']]}")
        ok(await pg.evaluate('DNTTegn.selection()')==[st.get('id')] and 'Andre løp svinger' in await panel() and 'Speilvend' in await panel(), 'trappen er valgt og panelet har svingretning og Speilvend')
        await key('Tab'); m=await Mo(); t=await toast()
        ok(m['stairs'][0]['kind']=='U' and '180' in t, f"Tab på valgt trapp bytter type: {m['stairs'][0]['kind']} {t}")
        await key('Control+z'); m=await Mo(); ok(m['stairs'][0]['kind']=='L', 'Ctrl+Z tilbake')
        await key('Control+z'); ok(len((await Mo())['stairs'])==0, 'Ctrl+Z tar bort trappen')
        # Backspace, skrevet lengde og Enter
        await key('e'); await pg.mouse.click(a['x'],a['y']); await pg.mouse.move(q['x'],q['y']); await pg.mouse.click(q['x'],q['y'])
        await key('Backspace'); ok('der reposet begynner' in await hud(), f'Backspace går tilbake til andre klikk: {(await hud())[:60]}')
        for ch in '1040': await key(ch)
        await key('Enter'); t=await toast(); ok('Første løp: 5 opptrinn' in t, f'skrevet lengde 1040 gir 5 opptrinn før reposet: {t}')
        n=await S(2000,500); await pg.mouse.move(n['x'],n['y']); await key('Enter'); m=await Mo()
        ok(len(m['stairs'])==1 and m['stairs'][0]['side']=='R' and m['stairs'][0]['n1']==5, f"Enter: andre løp til høyre (musa er sør for trappen): {[(x.get('side'),x.get('n1')) for x in m['stairs']]}")
        await key('Delete')
        # Esc avbryter
        await key('e'); await pg.mouse.click(a['x'],a['y']); await pg.mouse.click(q['x'],q['y']); await key('Escape'); await pg.mouse.move(q['x']+3,q['y']+3)
        ok(len((await Mo())['stairs'])==0 and 'Klikk foten' in await hud(), f"Esc etter to klikk avbryter uten trapp: {len((await Mo())['stairs'])} {(await hud())[:50]}")
        # utvendig trapp ved sørveggen: klikk ved veggen og så ut fra veggen
        for i in range(4): await key('Tab')
        t=await toast(); ok('Utvendig trapp' in t, f'Tab fire ganger til: utvendig trapp: {t}')
        await pg.mouse.move(700,450); ok('plattformens kant mot veggen' in await hud(), f'statuslinjen for utvendig trapp: {(await hud())[:90]}')
        a=await S(4000,-100); c=await S(4000,-700)
        await pg.mouse.click(a['x'],a['y']); await pg.mouse.move(c['x'],c['y']); await pg.mouse.click(c['x'],c['y'])
        m=await Mo(); st=m['stairs'][0] if m['stairs'] else {}
        ok(len(m['stairs'])==1 and st.get('kind')=='ute' and abs(st.get('ang',9)-90)<0.5 and st.get('to')==L1 and abs(st.get('y',0)+125)<0.5 and abs(st.get('x',0)-4000)<1, f"utvendig trapp: går opp mot nord til plattformen ved sørveggen: {[(x['kind'],x['x'],x['y'],x['ang'],x['to']) for x in m['stairs']]}")
        ok('Plattformens dybde' in await panel() and 'Snu' not in await panel(), 'panelet har plattformen og ikke Snu')
        await key('s'); t=await toast(); ok('kan ikke snus' in t, f'S på utvendig trapp: {t}')
        s=await ST(st['id']); ok(box(s['outline'])[3]<=-90 and box(s['outline'])[1]<-2000, f"trappen ligger utenfor veggen: {box(s['outline'])}")
        await key('Delete')
        # øverste etasje: bare utvendig trapp går
        await pg.evaluate('i=>DNTTegn.level(i)',L2); await key('e'); await pg.mouse.move(700,450)
        ok('plattformens kant' in await hud(), 'i øverste etasje virker utvendig trapp (svalgang)')
        await key('Tab'); await pg.mouse.move(701,450); ok('ingen etasje over' in await hud(), f'rett trapp i øverste etasje: {(await hud())[:70]}')
        await key('Escape'); await key('Escape'); await pg.evaluate('i=>DNTTegn.level(i)',L1)

        # ---------- hems: stige ved kanten og bratt trapp gjennom hemsen ----------
        await pg.evaluate("DNTTegn.load({name:'Hems',walls:[],types:null})")
        for a,bb in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})
        await R('addLevel',{'z':2400,'copyWalls':0,'slab':0})
        L=await pg.evaluate('DNTTegn.levels()'); H1,H2=L[0]['id'],L[1]['id']
        hems=await R('addSlab',{'pts':[{'x':0,'y':0},{'x':2500,'y':0},{'x':2500,'y':4000},{'x':0,'y':4000}],'lvl':H2})
        await pg.evaluate('i=>DNTTegn.level(i)',H1)
        sg=await R('addStair',{'kind':'stige','x':3200,'y':2000,'ang':180}); s=await ST(sg)
        ok(s['to']==H2 and not s['hole']['pts'] and s['headroom'] is None and s['avvik']==0 and box(s['outline'])[0]>2500, f"stige ved kanten av hemsen: ingen hull, ingen avvik: {box(s['outline'])} {s['hole']}")
        sb=await R('addStair',{'kind':'bratt','x':2200,'y':3000,'ang':180}); s=await ST(sb)
        ok(s['hole'] and s['hole']['lvl']==H2 and hems in s['slabs'] and s['avvik']==0, f"bratt trapp gjennom hemsen lager hull i den: {s['slabs']} {s['hole'] and s['hole']['id']}")
        o=await pg.evaluate('i=>DNTTegn.slab(i)',hems); ok(o['holes']==1, f"hemsen har hullet: {o['holes']}")
        # eldre fil: en utvendig trapp med to i etasjen over får to = lvl
        await pg.evaluate("DNTTegn.load({name:'Gammel',walls:[],levels:[{id:'L1',name:'1. etasje',z:0},{id:'L2',name:'2. etasje',z:2400}],stairs:[{id:'e1',kind:'ute',lvl:'L1',to:'L2',x:0,y:0,ang:0,z0:'terreng'},{id:'e2',kind:'U',lvl:'L1',x:3000,y:0,ang:0,side:'Q'}]})")
        m=await Mo(); ok(m['stairs'][0]['to']=='L1' and m['stairs'][1]['to']=='L2' and m['stairs'][1]['side']=='L' and m['stairs'][1]['n1']=='auto', f"eldre fil: {[(x['kind'],x['to'],x['side']) for x in m['stairs']]}")
        # ---------- kontrollfunn (8. desember 2026, kveld) ----------
        await pg.evaluate("DNTTegn.load({name:'Funn',walls:[],types:null})")
        for a,bb in [((0,0),(12000,0)),((12000,0),(12000,8000)),((12000,8000),(0,8000)),((0,8000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})
        await R('addLevel',{'z':2600,'copyWalls':1,'slab':1,'thick':250})
        L=await pg.evaluate('DNTTegn.levels()'); F1,F2=L[0]['id'],L[1]['id']; await pg.evaluate('i=>DNTTegn.level(i)',F1)
        MS=lambda i: pg.evaluate('i=>DNTTegn.model().stairs.find(x=>x.id===i)',i)
        # snu en L-trapp med repos dypere enn bredden: samme fotavtrykk, land og lw bytter plass, og to ganger gir samme trapp
        for side in ['L','R']:
            for ang in [0,37]:
                sid=await R('addStair',{'kind':'L','x':4000,'y':3000,'ang':ang,'side':side,'land':1400}); s0=await ST(sid)
                await R('updateStair',{'id':sid,'turn':1}); s1=await ST(sid); m1=await MS(sid)
                await R('updateStair',{'id':sid,'turn':1}); s2=await ST(sid); m2=await MS(sid)
                ok(same_pts(s0['outline'],s1['outline']) and s1['land']==900 and s1['lw']==1400 and m1['land']=='auto' and m1['lw']==1400 and s1['landing']['width']==1400,
                   f"L {side} {ang}°, repos 900 × 1400: snu gir samme fotavtrykk, reposet 1400 bredt og 900 dypt: {box(s0['outline'])} {box(s1['outline'])} {s1['land']} {s1['lw']}")
                ok(same_pts(s0['outline'],s2['outline']) and abs(s2['x']-s0['x'])<0.5 and abs(s2['y']-s0['y'])<0.5 and m2['land']==1400 and m2['lw']=='auto' and m2['n1']=='auto' and m2['side']==side,
                   f"L {side} {ang}°: snudd to ganger er samme trapp (n1 auto igjen): {s2['x']},{s2['y']} {m2['land']} {m2['lw']} {m2['n1']}")
                await R('delete',{'id':sid})
        sid=await R('addStair',{'kind':'L','x':4000,'y':3000,'ang':0,'lw':1300}); s=await ST(sid)
        ok(s['landing']['width']==1300 and box(s['outline'])[3]==round(3450+400+s['flights'][1]['run']) and s['hole'] and len(s['hole']['pts'])>=6, f"L med bredere repos (lw 1300): andre løp går fra ytterkanten: {box(s['outline'])} {s['landing']}")
        e=await Rerr('updateStair',{'id':sid,'lw':600}); ok(e and 'minst like bredt' in e, f'lw smalere enn trappen avvises: {e}')
        await R('delete',{'id':sid})
        su=await R('addStair',{'kind':'U','x':4000,'y':3000,'ang':0}); await R('updateStair',{'id':su,'turn':1}); await R('updateStair',{'id':su,'turn':1})
        m=await MS(su); ok(m['n1']=='auto', f"U snudd to ganger: n1 er auto: {m['n1']}"); await R('delete',{'id':su})
        # utvendig trapp på senterlinjen av veggen: plattformen inntil ytterflaten
        sx=await R('addStair',{'kind':'ute','x':6000,'y':0,'ang':90}); s=await ST(sx)
        ok(s['y']==-125 and box(s['outline'])[3]==-125, f"ute på senterlinjen: plattformen står inntil ytterflaten (y −125): {s['y']} {box(s['outline'])}")
        # nytt terreng som gjør trappen for lav, avvises
        for gr in [-250,0,200]:
            e=await Rerr('setSite',{'ground':gr}); ok(e and 'passer ikke' in e and 'minst 300' in e, f'terreng {gr} avvises: {e}')
        m=await Mo(); ok(m['site']['ground']==-600, f"terrenget står på −600: {m['site']['ground']}")
        await R('setSite',{'ground':-900}); s=await ST(sx); ok(s['height']==900, f"lavere terreng går: {s['height']}"); await R('setSite',{'ground':-600})
        # bytte fra utvendig trapp tar ikke med z0, z1, land og lw
        await R('updateStair',{'id':sx,'z1':-150,'z0':-700,'land':1500,'lw':2000}); await R('updateStair',{'id':sx,'kind':'stige'})
        m=await MS(sx); s=await ST(sx)
        ok(m['z1']==0 and m['z0']==0 and m['land']=='auto' and m['lw']=='auto' and m['to']==F2 and s['height']==2600, f"ute til stige: z0, z1, land og lw tilbake, går opp til gulvet over: {m['z0']} {m['z1']} {m['land']} {m['lw']} {s['height']}")
        await R('updateStair',{'id':sx,'z0':100}); await R('updateStair',{'id':sx,'kind':'ute'}); m=await MS(sx)
        ok(m['z0']=='terreng' and m['z1']==0, f"stige til ute: foten på terrenget igjen: {m['z0']} {m['z1']}")
        # arket: målkjeden under bygget ligger utenfor den utvendige trappen
        sh=await pg.evaluate('DNTTegn.sheets()'); pl=[q for x in sh for q in x['place'] if q['view']=='plan'][0]; s=await ST(sx)
        ok(pl['y0']<box(s['outline'])[1]-600, f"planen på arket går mer enn 600 mm forbi trappen (målkjedene utenfor): {pl['y0']} {box(s['outline'])[1]}")
        await R('delete',{'id':sx})
        # stigen på arket: OPP og teksten ligger utenfor på hver side (stigen er smalere og kortere enn teksten)
        sg=await R('addStair',{'kind':'stige','x':6000,'y':4000,'ang':0}); sh=await pg.evaluate('DNTTegn.sheets()'); svg=''.join(x['svg'] for x in sh)
        it=(await ST(sg))['text']
        def ty(t):
            mm=re.search(r'<text[^>]*x="([-\d.]+)" y="([-\d.]+)" font-size="([-\d.]+)"[^>]*>'+re.escape(t)+'<',svg); return mm and [float(mm.group(i)) for i in (1,2,3)]
        a1=ty('OPP'); a2=ty(it.replace('à','&agrave;')) or ty(it)
        ok(a1 and a2 and abs(a1[1]-a2[1])>6, f"stigen: OPP og «{it}» ligger på hver sin side utenfor stigen: {a1} {a2}")
        # Tab i trappeverktøyet beholder en egen bredde
        await key('Escape'); await key('e'); await pg.evaluate("()=>{const i=document.querySelector('#props [data-f=w]');i.focus();i.value='1000';i.dispatchEvent(new Event('change'))}")
        await key('Enter'); await pg.mouse.move(700,450); await key('Tab'); await key('Shift+Tab')
        v=await pg.evaluate("document.querySelector('#props [data-f=w]').value"); ok(v=='1000', f'Tab og Shift+Tab beholder bredden 1000: {v}')
        await key('Escape'); await key('Escape')
        print('\n'.join(errs) if errs else 'OK   ingen sidefeil')
        await b.close()
asyncio.run(main())
