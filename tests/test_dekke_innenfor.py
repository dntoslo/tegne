"""Dekker innenfor ytterveggene (8. desember 2026, punkt 3 i docs/arbeidsko.md).
Nye etasjeskillere («Ny etasje», addLevel med slab) og nye dekker i 2. etasje og over (addSlab) får kant inner: dekket ligger mellom
ytterveggene, ytterveggene i etasjen under går opp til overkant av dekket, og ytterveggene over starter der. Innerveggene stopper under dekket.
Gulvet i etasjen over ligger der det gjorde før. Ny etasjehøyde, ny tykkelse og bytte av kant i panelet tar veggene med. Sletting av etasjen
setter ytterveggene ned til underkant igjen. Eldre filer (kant outer) åpnes uendret. Fasader, snitt, 3D og IFC.
Kontrollfunn samme kveld: en yttervegg som bare delvis står langs kanten (bod, L-hus) får hakk der den ligger inne under dekket, IfcSpace stopper under
etasjeskilleren, et tak som blir stående ved «Ny etasje» flyttes ikke, to dekker på samme bygg, og panelet for en eldre fil med kant inner."""
import asyncio, json, os, sys, copy
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(**launch_args())
        pg=await b.new_page(viewport={'width':1500,'height':950})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX.replace('?eksempel','')); await pg.wait_for_timeout(1500)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        note=lambda: pg.evaluate('DNTTegn.note()')
        SL=lambda i: pg.evaluate('id=>DNTTegn.slab(id)',i)
        async def hus():
            await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
            ids=[]
            for a,b_ in [((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))]:
                ids.append(await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':b_[0],'y':b_[1]},'type':'yv','height':2400}))
            iv=await R('addWall',{'a':{'x':4000,'y':0},'b':{'x':4000,'y':5000},'type':'iv','height':2400})
            return ids,iv
        def H(m,i): return [w for w in m['walls'] if w['id']==i][0]['height']
        t=await pg.evaluate("DNTTegn.model().types.yv.t")

        # 1. Ny etasje: etasjeskilleren innenfor ytterveggene
        ext,iv=await hus()
        l2=await R('addLevel',{}); m=await Mo(); L2=[l for l in m['levels'] if l['id']==l2][0]
        ok(L2['z']==2650, f"gulvet i 2. etasje ligger der det gjorde før (vegg 2400 + etasjeskiller 250): {L2['z']}")
        sl=[s for s in m['slabs'] if s['lvl']==l2]
        ok(len(sl)==1 and sl[0]['edge']=='inner', f"etasjeskilleren har kant inner: {[s['edge'] for s in sl]}")
        sid=sl[0]['id']; si=await SL(sid)
        ok(si['top']==2650 and si['bot']==2400, f"etasjeskilleren 2400..2650: {si}")
        want=(8000+t-2*t)*(5000+t-2*t)/1e6
        ok(abs(si['area']-want)<0.02, f"etasjeskilleren ligger mellom innsidene av ytterveggene: {si['area']} m² (ventet {want:.2f})")
        ok(all(H(m,i)==2650 for i in ext), f"ytterveggene i 1. etasje går opp til overkant av etasjeskilleren: {[H(m,i) for i in ext]}")
        ok(H(m,iv)==2400, f"innerveggen stopper under etasjeskilleren: {H(m,iv)}")
        w2=[w for w in m['walls'] if w['lvl']==l2]
        ok(len(w2)==4 and all(w['base']==0 and w['height']==2400 for w in w2), f"ytterveggene i 2. etasje starter på overkant av dekket og er like høye som før: {[(w['base'],w['height']) for w in w2]}")
        wt=[await pg.evaluate('id=>DNTTegn._wallTop(id)',i) for i in ext]
        ok(all(x==2650 for x in wt), f'veggprofilen (3D, fasader, ark) går til 2650: {wt}')

        # Fasaden: ingen kant ved underkant av dekket (dekket ligger bak ytterveggen), skjøten mellom veggene ved 2650
        geo=await pg.evaluate('DNTTegn._geo()')
        hl=[l.split(',') for l in geo['hlr']['S']]
        hz=lambda z: [l for l in hl if l[0]!='MONSTER' and abs(float(l[3])-z)<0.5 and abs(float(l[5])-z)<0.5 and abs(float(l[2])-float(l[4]))>1000]
        ok(not hz(2400), f"sørfasaden har ingen strek langs underkant av dekket (2400, kledningen ikke medregnet): {hz(2400)[:2]}")
        ok(hz(2650), 'sørfasaden har streken der veggene i de to etasjene møtes (2650)')
        # 3D: dekket ligger innenfor ytterveggene
        sm=[l for l in geo['mesh'] if l.startswith('M:'+sid+':')]
        xs=[float(q.split(',')[0]) for l in sm for q in l.split(':',2)[2].split(' ') if q]
        ok(sm and abs(min(xs)-t/2)<1 and abs(max(xs)-(8000-t/2))<1, f"3D: dekket går fra innside til innside av ytterveggene ({min(xs) if xs else None}..{max(xs) if xs else None})")

        # 2. Ny etasjehøyde: ytterveggene til overkant, innerveggen til underkant
        await R('updateLevel',{'id':l2,'z':3000}); m=await Mo()
        ok(all(H(m,i)==3000 for i in ext) and H(m,iv)==2750, f"ny etasjehøyde 3000: ytterveggene 3000, innerveggen 2750: {[H(m,i) for i in ext]}, {H(m,iv)}")
        # 3. Tykkere dekke: overkanten står, innerveggen kortes inn, ytterveggene står
        await R('updateSlab',{'id':sid,'thick':300}); m=await Mo()
        ok(all(H(m,i)==3000 for i in ext) and H(m,iv)==2700, f"dekke 300 mm: ytterveggene 3000, innerveggen 2700: {[H(m,i) for i in ext]}, {H(m,iv)}")
        # 4. Bytte av kant i panelet: oppå veggene under, og tilbake
        await pg.evaluate('id=>DNTTegn.level(id)',l2); await pg.keyboard.press('b'); await pg.evaluate('id=>DNTTegn.select([id])',sid); await pg.wait_for_timeout(200)
        opts=await pg.locator('#props select[data-f=edge] option').all_text_contents()
        ok(opts==['Innenfor ytterveggene','Oppå veggene under'], f"panelet har valget for kanten: {opts}")
        txt=await pg.locator('#props').inner_text()
        ok('går opp til overkant av dekket' in txt, 'panelet forklarer hva kanten betyr for veggene')
        await pg.select_option('#props select[data-f=edge]','outer'); await pg.wait_for_timeout(200); m=await Mo()
        s=[s for s in m['slabs'] if s['id']==sid][0]
        ok(s['edge']=='outer' and all(H(m,i)==2700 for i in ext) and H(m,iv)==2700, f"oppå veggene under: alle veggene stopper under dekket (2700): {[H(m,i) for i in ext]}")
        ok('stopper nå under dekket' in (await note()), f"melding om veggene: {await note()}")
        si=await SL(sid); want2=(8000+t)*(5000+t)/1e6
        ok(abs(si['area']-want2)<0.02, f"dekket ligger under veggene (ytterkant): {si['area']} m²")
        txt=await pg.locator('#props').inner_text()
        ok('alle veggene i etasjen under stopper under dekket' in txt, 'panelet forklarer kant outer')
        await pg.select_option('#props select[data-f=edge]','inner'); await pg.wait_for_timeout(200); m=await Mo()
        ok(all(H(m,i)==3000 for i in ext) and H(m,iv)==2700, f"innenfor igjen: ytterveggene opp til 3000: {[H(m,i) for i in ext]}")
        ok('går nå opp til overkant' in (await note()), f"melding om veggene: {await note()}")
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(100); m=await Mo()
        ok(all(H(m,i)==2700 for i in ext) and [s for s in m['slabs'] if s['id']==sid][0]['edge']=='outer', 'angre setter kanten og veggene tilbake i ett steg')
        await pg.keyboard.press('Control+y'); await pg.wait_for_timeout(100); m=await Mo()
        ok(all(H(m,i)==3000 for i in ext), 'gjør om')
        await pg.keyboard.press('Escape'); await pg.keyboard.press('v')

        # 5. Slett etasjen: ytterveggene går ned til underkant igjen, som innerveggen
        await R('deleteLevel',{'id':l2}); m=await Mo()
        ok(all(H(m,i)==2700 for i in ext) and H(m,iv)==2700, f"slett 2. etasje: ytterveggene ned til underkant (2700): {[H(m,i) for i in ext]}")
        await R('addLevel',{}); m=await Mo()
        ok(all(H(m,i)==2950 for i in ext) and H(m,iv)==2700, f"ny etasje igjen: ytterveggene opp til 2950 (2700 + 250): {[H(m,i) for i in ext]}")

        # 6. Tak flyttes opp, tre etasjer
        ext,iv=await hus()
        await R('addRoof',{'wall':ext[0],'kind':'gable','pitch':30})
        l2=await R('addLevel',{}); l3=await R('addLevel',{}); m=await Mo()
        e2=[w['id'] for w in m['walls'] if w['lvl']==l2]
        L3=[l for l in m['levels'] if l['id']==l3][0]
        ok(L3['z']==5300 and all(H(m,i)==2650 for i in ext) and all(H(m,i)==2650 for i in e2), f"tre etasjer: 3. etasje på 5300, ytterveggene i 1. og 2. etasje 2650: {L3['z']}, {[H(m,i) for i in e2]}")
        ok([r['lvl'] for r in m['roofs']]==[l3], 'taket er flyttet opp til 3. etasje')
        rf=await pg.evaluate('id=>DNTTegn.roof(id)',m['roofs'][0]['id'])
        ok(abs(rf['frame']['H']-(5300+2400))<1, f"raftehøyden er toppen av veggene i 3. etasje: {rf['frame']['H']}")

        # 7. Etasje uten dekke, så dekke med addSlab i 2. etasje: kant inner, ytterveggene opp til overkant
        ext,iv=await hus()
        l2=await R('addLevel',{'slab':0}); m=await Mo()
        ok(all(H(m,i)==2400 for i in ext), 'ny etasje uten dekke: veggene under står')
        await pg.evaluate('id=>DNTTegn.level(id)',l2)
        s2=await R('addSlab',{'kind':'bjelkelag'}); m=await Mo(); s=[x for x in m['slabs'] if x['id']==s2][0]
        ok(s['edge']=='inner' and all(H(m,i)==2650 for i in ext) and H(m,iv)==2400, f"addSlab i 2. etasje: kant inner, ytterveggene til 2650, innerveggen 2400: {s['edge']}, {[H(m,i) for i in ext]}")
        ok('går opp til overkant av dekket' in (await note()), f"melding: {await note()}")
        await R('delete',{'id':s2}); m=await Mo()
        ok(all(H(m,i)==2400 for i in ext), f"slett dekket: ytterveggene ned til underkant igjen: {[H(m,i) for i in ext]}")
        s3=await R('addSlab',{'kind':'betong','edge':'outer'}); m=await Mo()
        ok(all(H(m,i)==2400 for i in ext), 'addSlab med kant outer endrer ikke veggene')
        await R('delete',{'id':s3})
        # frihånd (hems): ingen vegger endres
        m=await Mo(); h0=[H(m,i) for i in ext]
        await R('addSlab',{'pts':[{'x':200,'y':200},{'x':3000,'y':200},{'x':3000,'y':4800},{'x':200,'y':4800}]}); m=await Mo()
        ok([H(m,i) for i in ext]==h0, 'dekke på frihånd endrer ikke veggene under')
        await pg.evaluate('id=>DNTTegn.level(id)',m['levels'][0]['id'])
        # 1. etasje: kant inner som før, ingen vegger under
        ext,iv=await hus(); s1=await R('addSlab',{'wall':ext[0]}); m=await Mo()
        ok([x for x in m['slabs'] if x['id']==s1][0]['edge']=='inner' and all(H(m,i)==2400 for i in ext), 'gulvbjelkelag i 1. etasje: kant inner, veggene står')

        # 8. Eldre fil med etasjeskiller oppå veggene åpnes uendret, og kanten kan byttes
        ext,iv=await hus(); l2=await R('addLevel',{}); await R('updateSlab',{'id':[s for s in (await Mo())['slabs'] if s['lvl']==l2][0]['id'],'edge':'outer'})
        old=await Mo(); old['walls']=[{**w,'height':2400} if w['lvl']!=l2 else w for w in old['walls']]
        await pg.evaluate('m=>DNTTegn.load(m)',old); m=await Mo()
        ok([s['edge'] for s in m['slabs']]==[s['edge'] for s in old['slabs']]==['outer'] and [w['height'] for w in m['walls']]==[w['height'] for w in old['walls']], 'eldre fil (kant outer) åpnes uendret')
        sid=m['slabs'][0]['id']; si=await SL(sid)
        ok(si['top']==2650 and si['bot']==2400 and abs(si['area']-(8000+t)*(5000+t)/1e6)<0.02, f"etasjeskilleren i den eldre fila ligger oppå veggene: {si}")
        await R('updateSlab',{'id':sid,'edge':'inner'}); m=await Mo()
        ok(all(H(m,i)==2650 for i in ext) and H(m,iv)==2400, 'kant inner i den eldre fila: ytterveggene opp til overkant, innerveggen står')

        # 9. Ark (snitt og fasader), PDF og IFC
        sh=await pg.evaluate('DNTTegn.sheets()'); svg=''.join(s['svg'] for s in sh)
        ok('SNITT' in svg.upper() and 'fill="#e8dcc4"' in svg or svg.count('#c8c8c8')>4, 'snittet tegnes med bjelkelaget')
        pdf=await pg.evaluate('DNTTegn.toPDF()'); open(os.path.join(OUT,'dekke_innenfor.pdf'),'wb').write(pdf.encode('latin-1'))
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'dekke_innenfor.ifc'),'w',encoding='utf-8').write(ifc)
        await pg.evaluate('DNTTegn.view("S")'); await pg.wait_for_timeout(300); await pg.locator('#v3').screenshot(path=os.path.join(OUT,'dekke_innenfor_sor.png'))
        await pg.evaluate('DNTTegn.view("3d")'); await pg.wait_for_timeout(300); await pg.locator('#v3').screenshot(path=os.path.join(OUT,'dekke_innenfor_3d.png'))
        # 10. Kontrollfunn 8. desember 2026 (kveld)
        async def vegger(L):
            await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})"); ids=[]
            for a,b_ in L: ids.append(await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':b_[0],'y':b_[1]},'type':'yv','height':2400}))
            return ids
        WT=lambda i,s_: pg.evaluate('([i,s])=>DNTTegn._wallTop(i,s)',[i,s_])
        # a) hus med bod inntil østveggen: østveggen er yttervegg bare nord for boden. Den går til overkant, men stopper under dekket inne ved boden.
        ids=await vegger([((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0)),((8000,0),(10000,0)),((10000,0),(10000,3000)),((10000,3000),(8000,3000))])
        await R('addLevel',{}); m=await Mo(); ost=ids[1]
        ok(H(m,ost)==2650 and all(H(m,i)==2650 for i in ids), f"bod inntil: alle ytterveggene i 1. etasje går til 2650, også østveggen: {[H(m,i) for i in ids]}")
        z1,z2=await WT(ost,1500),await WT(ost,4000)
        ok(z1==2400 and z2==2650, f"østveggen stopper under dekket inne ved boden (2400) og går til overkant nord for den (2650): {z1}, {z2}")
        geo=await pg.evaluate('DNTTegn._geo()'); hl=[l.split(',') for l in geo['hlr']['E']]
        top=[l for l in hl if l[0]!='MONSTER' and abs(float(l[3])-2650)<0.5 and abs(float(l[5])-2650)<0.5 and min(abs(float(l[2])),abs(float(l[4])))<3200 and max(abs(float(l[2])),abs(float(l[4])))>4800]
        ok(top, 'østfasaden: veggen går til 2650 der den er yttervegg (ingen glipe mot dekket)')
        open(os.path.join(OUT,'dekke_bod.ifc'),'w',encoding='utf-8').write(await pg.evaluate('DNTTegn.toIFC()'))
        # b) L-hus der nordveggen i rektangelet går inn i L-en: delen inne under dekket stopper under det
        ids=await vegger([((0,0),(10000,0)),((10000,0),(10000,4000)),((10000,4000),(0,4000)),((0,4000),(0,0)),((0,4000),(0,9000)),((0,9000),(4000,9000)),((4000,9000),(4000,4000))])
        await R('addLevel',{}); m=await Mo(); nv=ids[2]
        z1,z2=await WT(nv,8000),await WT(nv,2000)
        ok(H(m,nv)==2650 and z1==2400 and z2==2650, f"L-hus: nordveggen stopper under dekket inne i L-en (2400) og går til overkant der den er yttervegg (2650): {H(m,nv)}, {z1}, {z2}")
        open(os.path.join(OUT,'dekke_lhus.ifc'),'w',encoding='utf-8').write(await pg.evaluate('DNTTegn.toIFC()'))
        # c) hus uten innervegg: IfcSpace stopper under etasjeskilleren
        ids=await vegger([((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))])
        await R('addLevel',{}); await R('addLevel',{})
        open(os.path.join(OUT,'dekke_rom.ifc'),'w',encoding='utf-8').write(await pg.evaluate('DNTTegn.toIFC()'))
        # d) ny etasje uten kopierte vegger: taket som blir stående, flyttes ikke
        ids=await vegger([((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))])
        rid=await R('addRoof',{'wall':ids[0],'kind':'gable','pitch':30})
        await R('addLevel',{'copyWalls':0}); m=await Mo(); n_=await note(); rf=await pg.evaluate('id=>DNTTegn.roof(id)',rid)
        ok(abs(rf['frame']['H']-2400)<1 and all(H(m,i)==2400 for i in ids), f"taket som ble stående, ligger der det lå (raft 2400, veggene 2400): {rf['frame']['H']}, {[H(m,i) for i in ids]}")
        ok('ble stående' in n_ and 'står også i ro' in n_, f"meldingen sier at veggene under taket står i ro: {n_}")
        # e) to dekker på samme bygg: sletter eller endrer du det ene, holder det andre ytterveggene oppe
        ids=await vegger([((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))])
        l2=await R('addLevel',{}); await pg.evaluate('id=>DNTTegn.level(id)',l2)
        s2=await R('addSlab',{}); m=await Mo()
        ok(all(H(m,i)==2650 for i in ids), 'to dekker: ytterveggene 2650')
        await R('updateSlab',{'id':s2,'edge':'outer'}); m=await Mo()
        ok(all(H(m,i)==2650 for i in ids), f"det ene dekket byttet til oppå veggene: ytterveggene står, det andre holder dem oppe: {[H(m,i) for i in ids]}")
        await R('updateSlab',{'id':s2,'edge':'inner'}); await R('delete',{'id':s2}); m=await Mo()
        ok(all(H(m,i)==2650 for i in ids), f"det ene dekket slettet: ytterveggene står, det andre holder dem oppe: {[H(m,i) for i in ids]}")
        await R('deleteLevel',{'id':l2}); m=await Mo()
        ok(all(H(m,i)==2400 for i in ids), f"etasjen slettet: ytterveggene ned til 2400: {[H(m,i) for i in ids]}")
        # f) eldre fil med kant inner og ytterveggene under dekket: panelet sier fra
        ids=await vegger([((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))])
        l2=await R('addLevel',{}); old=await Mo(); old['walls']=[{**w,'height':2400} if w['lvl']!=l2 else w for w in old['walls']]
        await pg.evaluate('m=>DNTTegn.load(m)',old); m=await Mo()
        ok(all(H(m,i)==2400 for i in ids), 'eldre fil med kant inner åpnes uendret')
        await pg.evaluate('id=>DNTTegn.level(id)',l2); await pg.keyboard.press('b'); await pg.evaluate('id=>DNTTegn.select([id])',m['slabs'][0]['id']); await pg.wait_for_timeout(200)
        txt=await pg.locator('#props').inner_text()
        ok('4 yttervegger i etasjen under stopper under dekket' in txt, f"panelet sier at ytterveggene stopper under dekket: {txt[-300:]}")
        await pg.keyboard.press('Escape'); await pg.keyboard.press('v')
        ok(not errs, f'ingen sidefeil {errs[:3]}')
        await b.close()
    try:
        import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom
        f=ifcopenshell.open(os.path.join(OUT,'dekke_innenfor.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
        ok(len(l.statements)==0, f'IFC validering: {len(l.statements)} feil {l.statements[:2]}')
        st=ifcopenshell.geom.settings(); st.set(st.USE_WORLD_COORDS,True)
        tops={}
        for w in f.by_type('IfcWall'):
            sh_=ifcopenshell.geom.create_shape(st,w); v=sh_.geometry.verts; z=[v[i] for i in range(2,len(v),3)]
            sto=w.ContainedInStructure[0].RelatingStructure.Name if w.ContainedInStructure else '?'
            tops.setdefault(sto,[]).append((round(min(z),3),round(max(z),3),w.Name))
        e1=[x for x in tops.get('1. etasje',[])]
        ok(sorted(set(x[1] for x in e1))==[2.4,2.65], f"IFC: veggene i 1. etasje går til 2,40 (innervegg) og 2,65 m (yttervegger): {sorted(set(x[1] for x in e1))}")
        e2=tops.get('2. etasje',[])
        ok(e2 and all(x[0]==2.65 for x in e2), f"IFC: veggene i 2. etasje starter på 2,65 m: {sorted(set(x[0] for x in e2))}")
        sl=[x for x in f.by_type('IfcSlab') if x.PredefinedType=='FLOOR']
        bb=[]
        for s in sl:
            v=ifcopenshell.geom.create_shape(st,s).geometry.verts; xs=[v[i] for i in range(0,len(v),3)]; bb.append((round(min(xs),3),round(max(xs),3)))
        ok(any(abs(a-0.125)<0.002 and abs(c-7.875)<0.002 for a,c in bb), f"IFC: etasjeskilleren ligger mellom ytterveggene: {bb}")
        # kontrollfunnene: hakk i veggen i IFC, IfcSpace under etasjeskilleren
        for nm,wl,dr,want in [('dekke_bod',(8000,0),(0,1),(2.4,2.65)),('dekke_lhus',(10000,4000),(-1,0),(2.4,2.65))]:
            f=ifcopenshell.open(os.path.join(OUT,nm+'.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
            ok(len(l.statements)==0, f'{nm}.ifc validering: {len(l.statements)} feil {l.statements[:2]}')
            def at(w):
                c=w.ObjectPlacement.RelativePlacement.Location.Coordinates
                r=w.ObjectPlacement.RelativePlacement.RefDirection.DirectionRatios
                return abs(c[0]-wl[0])<1 and abs(c[1]-wl[1])<1 and abs(r[0]-dr[0])<1e-6 and abs(r[1]-dr[1])<1e-6 and w.ContainedInStructure and w.ContainedInStructure[0].RelatingStructure.Name=='1. etasje'
            ww=[w for w in f.by_type('IfcWall') if w.ObjectPlacement and w.Name!='Gavltrekant' and at(w)]
            it=[x for w in ww for x in w.Representation.Representations[0].Items]
            dz=sorted(round(x.Depth/1000,3) for x in it)
            ok(len(ww)==1 and len(it)>=2 and dz[0]==want[0] and dz[-1]==want[1], f'{nm}.ifc: veggen er delt i biter med høyde {want}: {dz}')
            ok(all(len(ifcopenshell.geom.create_shape(st,w).geometry.verts)>0 for w in f.by_type('IfcWall')), f'{nm}.ifc: alle veggene har geometri')
        f=ifcopenshell.open(os.path.join(OUT,'dekke_rom.ifc'))
        sp={}
        for x in f.by_type('IfcSpace'):
            v=ifcopenshell.geom.create_shape(st,x).geometry.verts; z=[v[i] for i in range(2,len(v),3)]; sp[x.Name]=(round(min(z),3),round(max(z),3))
        ok(sp.get('101')==(0.0,2.4) and sp.get('201')==(2.65,5.05), f'IfcSpace stopper under etasjeskilleren: {sp}')
    except ImportError: print('SKIP ifcopenshell')
    try:
        import pymupdf
        d=pymupdf.open(os.path.join(OUT,'dekke_innenfor.pdf')); [pg_.get_pixmap(dpi=110).save(os.path.join(OUT,f'dekke_innenfor_ark{i+1}.png')) for i,pg_ in enumerate(d)]; ok(True,f'PDF med {d.page_count} ark')
    except ImportError: print('SKIP pymupdf')
asyncio.run(main())
