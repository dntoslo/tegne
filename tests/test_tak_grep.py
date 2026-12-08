"""Tak i vinkel, punkt 5 i docs/arbeidsko.md (8. desember 2026): sprang i veggtoppen og grep i endene av mønet.
Sprang (T3): en vegg under en fløy følger undersiden av takene den ligger under, og der et tak slutter, går toppen loddrett opp eller ned.
Fløy med raftehøyde 2100 mot hovedhus 2400, både med gjennomgående østvegg og med delt østvegg, vindu over spranget, IFC.
Grep (T5): i takvisningen har en valgt fløy grep i endene av mønet. Dra med festing (veggmidtpunkt, vegg, andre mønelinjer),
piltast, Shift, skrevet lengde, gjentak med nytt tall, Esc, Ctrl+Z, «Slipp musa først», for kort og duplikat. M flytter hele fløyen.
updateRoof med bare den ene enden i API-et."""
import asyncio, math, os, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
T27=math.tan(27*math.pi/180)
L_PTS=[(125,125),(11875,125),(11875,11875),(6125,11875),(6125,5875),(125,5875)]
OV={'eave':400,'g1':400,'g2':400}
def near(a,b,tol=1.5): return a is not None and b is not None and abs(a-b)<=tol
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(**launch_args()); pg=await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1600)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def Rerr(c,a): return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        WT=lambda i,s_: pg.evaluate('([i,s])=>DNTTegn._wallTop(i,s)',[i,s_])
        WP=lambda i: pg.evaluate('i=>DNTTegn._wallProf(i)',i)
        RO=lambda i: pg.evaluate('i=>DNTTegn.model().roofs.find(r=>r.id===i)',i)
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        hud=lambda: pg.evaluate("(document.querySelector('#hud')||{}).textContent||''")
        nh=lambda: pg.evaluate('DNTTegn._hist()')
        key=pg.keyboard.press
        async def fresh():
            await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})"); await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
            await key('Escape'); await key('v'); await key(' ')
        async def ring(P,h=2400):
            ids=[]
            for i in range(len(P)):
                a=P[i]; c=P[(i+1)%len(P)]; ids.append(await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':c[0],'y':c[1]},'type':'yv','height':h}))
            return ids
        async def wing(a,b_,**k):
            x={'ridge':{'a':{'x':a[0],'y':a[1]},'b':{'x':b_[0],'y':b_[1]}},'kind':'gable','pitch':27,'over':OV}; x.update(k)
            return await R('addRoof',x)
        def jumps(P,s,tol=2):
            # to punkter etter hverandre med samme s (loddrett strek) nær s: gir [z1, z2]
            out=[]
            for i in range(len(P)):
                a=P[i]; c=P[(i+1)%len(P)]
                if abs(a[0]-c[0])<0.01 and abs(a[0]-s)<=tol and abs(a[1]-c[1])>1: out.append(sorted([a[1],c[1]]))
            return out
        EV=125*T27   # undersiden på senterlinjen av en raftvegg ligger 125 x tan 27 over raftet

        # ================= Sprang: gjennomgående østvegg, fløy med raftehøyde 2100 =================
        await fresh(); L=await ring(L_PTS)
        r1=await wing((125,3000),(11875,3000)); r2=await wing((9000,11875),(9000,3000),eaveH=2100)
        zS=await WT(L[1],3000); zA=await WT(L[1],5800); zB=await WT(L[1],6300); zN=await WT(L[1],11000)
        ok(zS>3800 and near(zA,2400+75*T27,2) and near(zB,2100+EV) and near(zN,2100+EV), f'østveggen: gavl under hovedtaket, raftet til fløyen (2100) nord for hovedhuset {zS:.0f} {zA:.0f} {zB:.0f} {zN:.0f}')
        P=(await WP(L[1]))['Pts']; J=jumps(P,5875)
        ok(len(J)==1 and near(J[0][0],2100+EV) and near(J[0][1],2400), f'østveggen har et loddrett sprang ved ytterkanten av hovedhuset (y = 6000) fra 2400 ned til fløyen: {J}')
        zW=await WT(L[3],3000)
        ok(near(zW,2100+EV), f'raftveggen på fløyen (2400 høy) følger undersiden av fløyen (2100): {zW:.0f}')
        zM=await WT(L[4],3000); zSo=await WT(L[0],6000)
        ok(near(zM,2400+EV) and near(zSo,2400+EV), f'veggene under hovedtaket er som før {zM:.0f} {zSo:.0f}')
        # vindu over spranget kappes mot den laveste siden
        await R('addOpening',{'wall':L[1],'kind':'window','offset':5875,'width':1000,'height':1400,'sill':900})
        H=(await WP(L[1]))['holes']
        ok(len(H)==1 and H[0][3]<=2100+EV-1.5 and H[0][3]>2000, f'vindu over spranget: hullet kappes under den laveste toppen {H}')
        # 3D og ark uten feil, IFC med biter av veggen
        await pg.evaluate("DNTTegn.view('3d')"); await pg.wait_for_timeout(200); await pg.evaluate("DNTTegn.view('E')"); await pg.wait_for_timeout(200)
        sh=await pg.evaluate('DNTTegn.sheets().length')
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'tak_sprang.ifc'),'w',encoding='utf-8').write(ifc)
        ok(sh>0 and 'IFCWALL' in ifc and not errs, f'3D, ark og IFC uten feil {errs[:2]}')
        # angre: fløyen med vanlig raftehøyde gir ikke sprang
        await R('updateRoof',{'id':r2,'autoH':1}); z2=await WT(L[1],6300); P=(await WP(L[1]))['Pts']
        ok(near(z2,2400+EV) and not jumps(P,5875), f'fløy med samme raftehøyde: ikke noe sprang {z2:.0f} {jumps(P,5875)}')

        # ================= Sprang: delt østvegg, veggene under fløyen 2100 (raftehøyde fra veggene) =================
        await fresh()
        segs=[((125,125),(11875,125),2400),((11875,125),(11875,6000),2400),((11875,6000),(11875,11875),2100),((11875,11875),(6125,11875),2100),((6125,11875),(6125,5875),2100),((6125,5875),(125,5875),2400),((125,5875),(125,125),2400)]
        D=[await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':c[0],'y':c[1]},'type':'yv','height':h}) for a,c,h in segs]
        q1=await wing((125,3000),(11875,3000)); q2=await wing((9000,11875),(9000,3000))
        o2=await RO(q2)
        zE=[await WT(D[2],s_) for s_ in (200,3000,5700)]
        ok(o2['eaveH']==2100 and all(near(z,2100+EV) for z in zE), f'delt østvegg: delen under fløyen står i raftehøyden til fløyen (før ble den løftet til 2400 av hovedtaket): {o2["eaveH"]} {[round(z) for z in zE]}')
        zS2=await WT(D[1],3000); zS3=await WT(D[1],5800)
        ok(zS2>3800 and near(zS3,2400+75*T27,2), f'delen under hovedtaket er gavl {zS2:.0f} {zS3:.0f}')
        ifc2=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'tak_sprang_delt.ifc'),'w',encoding='utf-8').write(ifc2)
        try:
            import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom
            for nm in ('tak_sprang','tak_sprang_delt'):
                f=ifcopenshell.open(os.path.join(OUT,nm+'.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
                st=ifcopenshell.geom.settings(); bad=[x.is_a() for x in f.by_type('IfcProduct') if x.Representation and not ifcopenshell.geom.create_shape(st,x)]
                ok(len(l.statements)==0 and not bad, f'IFC {nm}: {len(l.statements)} feil, produkter uten geometri {bad}')
            f=ifcopenshell.open(os.path.join(OUT,'tak_sprang.ifc')); st=ifcopenshell.geom.settings(); st.set(st.USE_WORLD_COORDS,True)
            ws=[x for x in f.by_type('IfcWall') if x.Tag==L[1]]
            g=ifcopenshell.geom.create_shape(st,ws[0]).geometry; vs=g.verts
            zn=max(vs[3*i+2] for i in range(len(vs)//3) if vs[3*i+1]>6.5)
            zs=max(vs[3*i+2] for i in range(len(vs)//3) if vs[3*i+1]<5.5)
            ok(abs(zn-(2100+EV)/1000)<0.002 and abs(zs-2.4)<0.002, f'IFC: østveggen er 2,4 m under hovedtaket (gavlen er egen) og følger fløyen (2,1 m + 125 x tan 27) nord for den {zs} {zn}')
            # gavlveggen i nord under fløyen (2400 høy, raft 2100): kappes ved raftet, gavltrekanten er egen fra 2,1 m (kontrollfunn 8. desember 2026)
            wn=[x for x in f.by_type('IfcWall') if x.Tag==L[2]]; vs=ifcopenshell.geom.create_shape(st,wn[0]).geometry.verts
            zg=max(vs[3*i+2] for i in range(len(vs)//3))
            gt=[x for x in f.by_type('IfcWall') if x.Name=='Gavltrekant' and min(v for k,v in enumerate(ifcopenshell.geom.create_shape(st,x).geometry.verts) if k%3==1)>11.0]
            zg0=min(ifcopenshell.geom.create_shape(st,gt[0]).geometry.verts[2::3]) if gt else None
            ok(abs(zg-2.1)<0.002 and zg0 is not None and abs(zg0-2.1)<0.002, f'IFC: gavlveggen under fløyen står til 2,1 m, der gavltrekanten begynner (før 2,4 m, gjennom taket) {zg} {zg0}')
        except ImportError: print('SKIP ifcopenshell')

        # ================= Laftehoder og vegger forbi raftet under utstikket til en lavere fløy =================
        await fresh()
        segs=[((125,125),(11875,125)),((11875,125),(11875,12175)),((12175,11875),(5825,11875)),((6125,12175),(6125,5875)),((6125,5875),(125,5875)),((125,5875),(125,125))]
        F=[await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':c[0],'y':c[1]},'type':'yv','height':2400}) for a,c in segs]
        await wing((125,3000),(11875,3000)); await wing((9000,11875),(9000,3000),eaveH=2100)
        Pe=[q for q in (await WP(F[1]))['Pts'] if q[1]>0 and q[0]>11000]; Pn=[q for q in (await WP(F[2]))['Pts'] if q[1]>0 and (q[0]<175 or q[0]>6175)]; Pw=[q for q in (await WP(F[3]))['Pts'] if q[1]>0]
        ok(Pe and max(q[1] for q in Pe)<=2100+EV+0.5, f'laftehodet på østveggen under gavlutstikket følger fløyen (før 2400 gjennom utstikket): {[(round(a),round(z)) for a,z in Pe]}')
        ok(Pn and max(q[1] for q in Pn)<=2100.5 and min(q[1] for q in Pn)>1900, f'laftehodene på gavlveggen følger undersiden av raftutstikket ned: {[(round(a),round(z)) for a,z in Pn]}')
        ok(Pw and max(q[1] for q in Pw)<=2100+EV+0.5, f'vestveggen på fløyen med laftehode står i raftehøyden hele veien: {[(round(a),round(z)) for a,z in Pw]}')
        ifc3=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'tak_sprang_laft.ifc'),'w',encoding='utf-8').write(ifc3)
        try:
            import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom
            f=ifcopenshell.open(os.path.join(OUT,'tak_sprang_laft.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
            st=ifcopenshell.geom.settings(); st.set(st.USE_WORLD_COORDS,True)
            def zmax(tag,cond=lambda x,y:True):
                x=[w for w in f.by_type('IfcWall') if w.Tag==tag][0]; v=ifcopenshell.geom.create_shape(st,x).geometry.verts
                return max(v[3*i+2] for i in range(len(v)//3) if cond(v[3*i],v[3*i+1]))
            ze=zmax(F[1],lambda x,y:y>6.5); zn2=zmax(F[2]); zw=zmax(F[3])
            ok(len(l.statements)==0 and ze<=(2100+EV)/1000+0.002 and zn2<=2.1+0.002 and zw<=(2100+EV)/1000+0.002, f'IFC med laftehoder: ingen vegg over fløyen {ze} {zn2} {zw}, {len(l.statements)} feil')
        except ImportError: print('SKIP ifcopenshell')

        # ================= Grep i endene av mønet =================
        await fresh(); L=await ring(L_PTS)
        r1=await wing((125,3000),(11875,3000)); r2=await wing((9000,11875),(9000,3000))
        await pg.evaluate("DNTTegn.mainView('roof')"); await key(' '); await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(150)
        await pg.evaluate('i=>DNTTegn.select([i])',r2); await pg.wait_for_timeout(80)
        ok('Dra en ende av mønet' in await hud(), f'statuslinjen forteller om grepene: {await hud()}')
        m0=await Mo(); h0=await nh()
        async def at(x,y): s=await S(x,y); return s['x'],s['y']
        # hover gir flyttemarkør
        bx,by=await at(9000,3000); await pg.mouse.move(bx+1,by+1); await pg.wait_for_timeout(50)
        ok(await pg.evaluate("document.querySelector('#plan canvas,canvas').style.cursor")=='move', 'musa over grepet gir flyttemarkør')
        # dra enden b, piltast opp og skrevet lengde
        await pg.mouse.move(bx,by); await pg.mouse.down(); await pg.mouse.move(bx+20,by-40,steps=4); await pg.wait_for_timeout(50)
        h=await hud(); bz=await pg.evaluate('DNTTegn.busy()')
        ok('Lengde på mønet' in h and bz, f'statuslinjen under draget og busy(): {h} / {bz}')
        await key('ArrowUp'); await pg.keyboard.type('7000'); await key('Enter'); await pg.mouse.up(); await pg.wait_for_timeout(100)
        o=await RO(r2)
        ok(near(o['ridge']['b']['x'],9000,0.5) and near(o['ridge']['b']['y'],11875-7000,0.5) and await nh()==h0+1, f"piltast og 7000 Enter: mønet blir 7000 mm, rett sørover fra nordveggen: {o['ridge']['b']}")
        # gjentak med nytt tall
        await pg.keyboard.type('8000'); await key('Enter'); await pg.wait_for_timeout(80); o=await RO(r2)
        ok(near(o['ridge']['b']['y'],11875-8000,0.5) and await nh()==h0+1, f"nytt tall etter draget: 8000 mm {o['ridge']['b']}")
        await pg.keyboard.type('50'); await key('Enter'); await pg.wait_for_timeout(80); o2=await RO(r2); t=await toast()
        ok('minst 100 mm' in t and o2['ridge']==o['ridge'] and await nh()==h0+1, f"for kort tall etter draget gir melding og lar mønet stå: {t} {o2['ridge']['b']}")
        await pg.keyboard.type('7500'); await key('Enter'); await pg.wait_for_timeout(80); o2=await RO(r2)
        ok(near(o2['ridge']['b']['y'],11875-7500,0.5) and await nh()==h0+1, f"et nytt tall virker etterpå: {o2['ridge']['b']}")
        await key('Control+z'); await pg.wait_for_timeout(80)
        ok(json.dumps((await Mo())['roofs'])==json.dumps(m0['roofs']), 'ett angresteg tilbake til mønet før draget')
        # Esc midt i draget
        await pg.evaluate('i=>DNTTegn.select([i])',r2)
        await pg.mouse.move(bx,by); await pg.mouse.down(); await pg.mouse.move(bx+60,by-50,steps=4); mid=await RO(r2)
        await key('Escape'); await pg.mouse.up(); await pg.wait_for_timeout(80)
        ok(not near(mid['ridge']['b']['x'],9000,0.5) and json.dumps((await Mo())['roofs'])==json.dumps(m0['roofs']) and await nh()==h0, 'Esc midt i draget setter mønet tilbake, uten angresteg')
        # bokstav og Ctrl+Z midt i draget
        await pg.mouse.move(bx,by); await pg.mouse.down(); await pg.mouse.move(bx+60,by-50,steps=4)
        await key('w'); t=await toast(); await key('Control+z'); await pg.mouse.up(); await pg.wait_for_timeout(80)
        ok('Slipp musa' in t and json.dumps((await Mo())['roofs'])==json.dumps(m0['roofs']) and await nh()==h0, f'bokstav gir «Slipp musa først», Ctrl+Z avbryter bare draget: {t}')
        # festing til mønet på hovedtaket (mønelinjen til en annen fløy)
        tx,ty=await at(7000,3000)
        await pg.mouse.move(bx,by); await pg.mouse.down(); await pg.mouse.move(tx+3,ty-2,steps=5); await pg.mouse.up(); await pg.wait_for_timeout(80)
        o=await RO(r2); b2=o['ridge']['b']
        ok(near(b2['y'],3000,0.5) and abs(b2['x']-7000)<120, f'enden fester seg til mønet på hovedtaket: {b2}')
        await key('Control+z'); await pg.wait_for_timeout(80)
        # festing til midtpunktet av en vegg (ref wm): vestveggen på fløyen, og enden følger veggen
        ax,ay=await at(9000,11875); mx,my=await at(6125,8875)
        await pg.mouse.move(ax,ay); await pg.mouse.down(); await pg.mouse.move(mx+3,my+2,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(80)
        o=await RO(r2)
        ok((o['ridge']['a'].get('ref') or {}).get('wm')==L[3], f"enden fester seg til midtpunktet av vestveggen (ref wm): {o['ridge']['a']}")
        await key('Control+z'); await pg.wait_for_timeout(80)
        # festing til en vegg på tvers (ref wl): ikke midtpunktet av nordveggen (mønet står rett nord-sør fra (10500, 3000))
        await R('updateRoof',{'id':r2,'ridge':{'b':{'x':10500,'y':3000}}}); await pg.evaluate('i=>DNTTegn.select([i])',r2)
        wx,wy=await at(10500,11875)
        await pg.mouse.move(ax,ay); await pg.mouse.down(); await pg.mouse.move(wx+2,wy+3,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(80)
        o=await RO(r2); ra=o['ridge']['a']
        ok((ra.get('ref') or {}).get('wl')==L[2] and abs(ra['x']-10500)<20, f'enden på nordveggen (ikke midtpunktet) festes til veggen (ref wl): {ra}')
        await key('Control+z'); await key('Control+z'); await pg.wait_for_timeout(80)
        ok(json.dumps((await Mo())['roofs'])==json.dumps(m0['roofs']), 'angre etter hvert drag gir mønet fra før')
        # Shift låser retningen fra den andre enden
        await pg.mouse.move(bx,by); await pg.mouse.down(); await pg.mouse.move(bx+5,by-60,steps=4)
        await pg.keyboard.down('Shift'); await pg.mouse.move(bx+80,by-90,steps=4); await pg.mouse.up(); await pg.keyboard.up('Shift'); await pg.wait_for_timeout(80)
        o=await RO(r2)
        ok(abs(o['ridge']['b']['x']-9000)<3 and o['ridge']['b']['y']>3100, f"Shift låser retningen langs mønet: {o['ridge']['b']}")
        await key('Control+z'); await pg.wait_for_timeout(80)
        # for kort mønelinje forkastes
        ex,ey=await at(9000,11875-50)
        await pg.mouse.move(bx,by); await pg.mouse.down(); await pg.mouse.move(ex,ey,steps=8); await pg.mouse.up(); await pg.wait_for_timeout(80)
        ok('minst 100 mm' in await toast() and json.dumps((await Mo())['roofs'])==json.dumps(m0['roofs']), f'for kort mønelinje forkastes med melding: {await toast()}')
        # dra mønet oppå mønelinjen til den andre fløyen: avvises (duplikat)
        e=await Rerr('updateRoof',{'id':r2,'ridge':{'a':{'x':125,'y':3000},'b':{'x':11875,'y':3000}}})
        ok(e and 'finnes alt' in e, f'updateRoof som gir samme mønelinje som en annen fløy, avvises: {e}')
        # API: bare den ene enden
        await R('updateRoof',{'id':r2,'ridge':{'b':{'x':9000,'y':4000}}}); o=await RO(r2)
        ok(o['ridge']['b']=={'x':9000,'y':4000} and (o['ridge']['a'].get('ref') or {}).get('wm')==L[2], f"updateRoof med bare b: a står der den var (festet til nordveggen): {o['ridge']}")
        # ref wl i API-et beholdes
        await R('updateRoof',{'id':r2,'ridge':{'a':{'x':10500,'y':11875,'fri':1},'b':{'x':10500,'y':4000}}}); o=await RO(r2); ra=o['ridge']['a']
        await R('updateRoof',{'id':r2,'ridge':{'a':ra}}); o2=await RO(r2)
        ok((ra.get('ref') or {}).get('wl')==L[2] and o2['ridge']['a']==ra, f'ref wl fra modellen sendes tilbake uendret: {ra} {o2["ridge"]["a"]}')
        e=await Rerr('updateRoof',{'id':r2,'ridge':{}}); ok(e and 'trenger' in e, f'ridge uten a og b gir feil: {e}')
        # enden som står i ro, slipper ref wl når mønet dreies bort fra å stå på tvers av veggen (som når hele mønelinjen skrives på nytt)
        await R('updateRoof',{'id':r2,'ridge':{'b':{'x':6500,'y':9000,'fri':1}}}); o=await RO(r2); ra=o['ridge']['a']
        ok(ra.get('ref') is None and near(ra['x'],10500,0.5) and near(ra['y'],11875,0.5), f'mønet dreid 54° fra veggen: enden på nordveggen er et fast punkt: {ra}')
        await R('moveSelection',{'ids':[L[2]],'dx':0,'dy':600}); o=await RO(r2)
        ok(near(o['ridge']['a']['y'],11875,0.5), f"nordveggen flyttes: enden står i ro {o['ridge']['a']}")
        await pg.evaluate('DNTTegn.undo()'); await pg.evaluate('DNTTegn.undo()')
        # ref wl til en vegg parallelt med mønet, et punkt som ikke ligger på veggen, eller en vegg i en annen etasje: feil
        e=await Rerr('updateRoof',{'id':r2,'ridge':{'a':{'x':9000,'y':11875,'ref':{'wl':L[1],'n':0}}}})
        ok(e and 'ligger ikke på veggen' in e, f'ref wl til østveggen for et punkt på nordveggen avvises (før flyttet enden seg 2875 mm): {e}')
        # «Ny etasje» flytter takene opp til den nye etasjen, så nordveggen ligger i etasjen under
        lv2=await R('addLevel',{'name':'2. etasje','z':2700}); o=await RO(r2)
        e=await Rerr('updateRoof',{'id':r2,'ridge':{'a':{'x':10500,'y':11875,'ref':{'wl':L[2],'n':0}}}})
        ok(o['lvl']==lv2 and e and 'etasjen' in e, f'ref wl til en vegg i en annen etasje avvises: {e}')
        await pg.evaluate('DNTTegn.undo()')
        await pg.evaluate('m=>DNTTegn.load(m)',m0); await pg.evaluate("DNTTegn.mainView('roof')"); await key(' ')

        # ================= M på en fløy flytter hele mønelinjen =================
        await pg.evaluate('i=>DNTTegn.select([i])',r2); h0=await nh()
        await key('m'); await pg.wait_for_timeout(50)
        ox,oy=await at(9000,11875); await pg.mouse.click(ox,oy); await pg.wait_for_timeout(50)
        await pg.mouse.move(ox-40,oy+3,steps=4); await key('ArrowLeft'); await pg.keyboard.type('1000'); await key('Enter'); await pg.wait_for_timeout(100)
        o=await RO(r2)
        ok(near(o['ridge']['a']['x'],8000,0.5) and near(o['ridge']['b']['x'],8000,0.5) and near(o['ridge']['b']['y'],3000,0.5) and await nh()==h0+1, f"M, basispunkt, piltast og 1000: hele mønelinjen flyttes 1000 mm vestover: {o['ridge']}")
        ok((o['ridge']['a'].get('ref') or {}).get('wl')==L[2], f"enden på nordveggen festes til veggen der den havnet: {o['ridge']['a']}")
        tt=await toast(); ok('følger veggene' not in tt, f'ingen melding om at taket følger veggene: {tt}')
        await key('Control+z'); await pg.wait_for_timeout(80)
        ok(json.dumps((await Mo())['roofs'])==json.dumps(m0['roofs']), 'ett angresteg for M på fløyen')
        # API: moveSelection med bare fløyen
        await R('moveSelection',{'ids':[r2],'dx':-3000,'dy':0}); o=await RO(r2)
        ok(near(o['ridge']['a']['x'],6000,0.5) and (o['ridge']['a'].get('ref') or {}).get('wm') is None, f"moveSelection flytter mønelinjen: {o['ridge']}")
        await pg.evaluate('DNTTegn.undo()')
        await R('rotateSelection',{'ids':[r2],'angle':90,'pivot':{'x':9000,'y':7437.5}}); o=await RO(r2)
        ok(near(o['ridge']['a']['x'],4562.5,0.2) and near(o['ridge']['a']['y'],7437.5,0.2) and near(o['ridge']['b']['x'],13437.5,0.2), f"rotateSelection dreier mønelinjen: {o['ridge']}")
        await pg.evaluate('DNTTegn.undo()')
        ok(json.dumps((await Mo())['roofs'])==json.dumps(m0['roofs']), 'angre etter moveSelection og rotateSelection gir fløyen fra før')
        # flyttes til midtpunktet av en vegg: festes der (ref wm)
        await R('moveSelection',{'ids':[r2],'dx':0,'dy':0}); o=await RO(r2)
        ok((o['ridge']['a'].get('ref') or {}).get('wm')==L[2], f"flytting 0: enden på midtpunktet av nordveggen er fortsatt festet dit: {o['ridge']['a']}")
        # et vanlig tak (uten mønelinje) gir fortsatt melding
        await fresh(); await ring([(0,0),(6000,0),(6000,4000),(0,4000)]); rr=await R('addRoof',{'kind':'gable'})
        await pg.evaluate("DNTTegn.mainView('roof')"); await key(' '); await pg.evaluate('i=>DNTTegn.select([i])',rr); await key('m')
        cx,cy=await at(3000,2000); await pg.mouse.click(cx,cy); await pg.wait_for_timeout(80)
        ok('følger veggene' in await toast(), f'M på et vanlig tak gir melding som før: {await toast()}')
        ok(not errs, f'ingen feil på siden {errs[:3]}')
        await b.close()
if __name__=='__main__': asyncio.run(main())
