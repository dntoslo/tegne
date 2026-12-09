"""Bygg og fotavtrykk med bare kall til API-et (delt ut av test_runde5.py 9. desember 2026, docs/plan-forenkling.md trinn F).
Hvilke vegger som lukker et bygg, ringmur og dekke under riktig bygg (vegg forbi hjørnet, carport, laft, glipe, levegg, flere bygg),
to tak som deler en vegg når en etasje slettes, hvilke vegger og stolper som følger når høyden på en etasje med hems endres,
og ytterkanten uten polygon-clipping (nettleserpanelet i Claude-appen): trinn, sprang, doble vegger, innhakk, tilbygg, bislag,
rotert hus, karnapp, kort vegg mellom to hus og de tre kontrollrundene etter hemsregelen (r12 og r13).
Sjekkene med mus og tastatur (U, klikk på vegger, takknappen) står fortsatt i test_runde5.py."""
import asyncio, math, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def Rerr(c,a):
            return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        async def fresh():
            await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})"); await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
        async def wl(x1,y1,x2,y2,ty='yv',lvl=None):
            a={'a':{'x':x1,'y':y1},'b':{'x':x2,'y':y2},'type':ty,'height':2400}
            if lvl: a['lvl']=lvl
            return await R('addWall',a)
        async def house(x0=0,y0=0,w=6000,h=4000):
            return [await wl(x0+a[0],y0+a[1],x0+c[0],y0+c[1]) for a,c in [((0,0),(w,0)),((w,0),(w,h)),((w,h),(0,h)),((0,h),(0,0))]]

        # ================= bygg, fundament, dekke og tak =================
        # vegg som går forbi hjørnet
        await fresh(); g=[await wl(0,0,7500,0),await wl(6000,0,6000,4000),await wl(6000,4000,0,4000),await wl(0,4000,0,0)]
        e=await Rerr('addFound',{'kind':'ring','wall':g[2]}); m=await Mo()
        ok(e is None and len(m['found'])==1 and len(m['found'][0]['walls'])==4, f"vegg som går forbi hjørnet: huset er lukket og får ringmur: {e}, {[len(f['walls']) for f in m['found']]}")
        # carport med tre vegger (klikk og U står i test_runde5.py)
        await fresh(); cp=[await wl(0,0,0,5000),await wl(0,5000,3000,5000),await wl(3000,5000,3000,0)]
        e=await Rerr('addFound',{'kind':'slab'}); ok(e and 'lukker ikke' in e, f"carport: såle under alle ytterveggene avvises: {e}")
        f=await R('addFound',{'kind':'ring','walls':cp}); e=await Rerr('updateFound',{'id':f,'kind':'slab'}); e2=await Rerr('updateFound',{'id':f,'kind':'piles'})
        ok(e is None and e2 is None, f"ringmur kan bli såle og peler (samme vegger): {e} / {e2}")
        st=await R('addFound',{'kind':'stripe','wall':cp[0]}); e=await Rerr('updateFound',{'id':st,'kind':'ring'})
        ok(e and 'Stripemuren' in e, f"stripemur under én vegg kan fortsatt ikke bli ringmur: {e}")
        # to tak som deler sørveggen, når 2. etasje slettes
        await fresh(); hus=await house(0,0,8000,4000); I1=await wl(4000,0,4000,4000,'iv')
        l2=await R('addLevel',{}); m=await Mo(); w2={(w['a']['x'],w['a']['y'],w['b']['x'],w['b']['y']):w['id'] for w in m['walls'] if w['lvl']==l2}
        S2,E2,N2,W2=w2[(0,0,8000,0)],w2[(8000,0,8000,4000)],w2[(8000,4000,0,4000)],w2[(0,4000,0,0)]; I2=await wl(4000,0,4000,4000,'iv',l2)
        await R('addRoof',{'walls':[S2,E2,N2]}); await R('addRoof',{'walls':[S2,I2,N2,W2]})
        await R('deleteLevel',{'id':l2}); m=await Mo(); t=await toast()
        ok(len(m['roofs'])==2 and 'slettet' not in t, f"to tak som deler en vegg flyttes begge ned når etasjen slettes: {len(m['roofs'])}, {t}")

        # ================= hems: uthus og frittstående stolper står i ro =================
        W=lambda m,i: [w for w in m['walls'] if w['id']==i][0]; P=lambda m,i: [q for q in m['posts'] if q['id']==i][0]
        async def hems_case(extra=None):
            await fresh(); hy=await house(); vb=await house(9000,0,2500,2000)
            ute=await R('addPost',{'kind':'post','x':3000,'y':-1500,'w':98,'d':98,'z0':0,'z1':2400})
            inne=await R('addPost',{'kind':'post','x':2000,'y':2000,'w':98,'d':98,'z0':0,'z1':2400})
            l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400})
            if extra: await extra(l2)
            return hy,vb,ute,inne,l2
        async def med_hems(l2): await R('addSlab',{'kind':'bjelkelag','pts':[{'x':0,'y':0},{'x':3000,'y':0},{'x':3000,'y':4000},{'x':0,'y':4000}],'lvl':l2,'top':1200})
        hy,vb,ute,inne,l2=await hems_case(med_hems); await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in hy) and P(m,inne)['z1']==2700, f"hems over hytta: hyttas vegger og stolpen inne følger: {[W(m,i)['height'] for i in hy]}, {P(m,inne)['z1']}")
        ok(all(W(m,i)['height']==2400 for i in vb) and P(m,ute)['z1']==2400, f"hems over hytta: vedboden og terrassestolpen står i ro: {[W(m,i)['height'] for i in vb]}, {P(m,ute)['z1']}")
        await pg.evaluate('DNTTegn.undo()'); m=await Mo()
        ok(all(W(m,i)['height']==2400 for i in hy) and [l['z'] for l in m['levels']][1]==2400, f"hems: angre (DNTTegn.undo) setter etasjen og veggene tilbake: {[l['z'] for l in m['levels']]}")
        # tom etasje: alt som når gulvet, følger som før
        hy,vb,ute,inne,l2=await hems_case(); await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in hy+vb) and P(m,ute)['z1']==2700, f"tom 2. etasje: alt som når gulvet, følger: {[W(m,i)['height'] for i in hy+vb]}, {P(m,ute)['z1']}")
        # vegger i 2. etasje bare over hytta
        async def vegger_over(l2):
            for a,c in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]: await wl(a[0],a[1],c[0],c[1],lvl=l2)
        hy,vb,ute,inne,l2=await hems_case(vegger_over); await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in hy) and all(W(m,i)['height']==2400 for i in vb) and P(m,ute)['z1']==2400 and P(m,inne)['z1']==2700,
           f"vegger i 2. etasje over hytta: hytta følger, vedboden og terrassestolpen står i ro: {[W(m,i)['height'] for i in hy+vb]}, {P(m,ute)['z1']}, {P(m,inne)['z1']}")
        # levegg mellom hytta og vedboden og skjermvegg fra hyttas hjørne: vedboden står i ro, veggene som henger fast i hytta, følger
        async def levegg(l2):
            lv_ref[:]=[await wl(6000,1000,9000,1000),await wl(0,4000,0,6000)]; await med_hems(l2)
        lv_ref=[]
        hy,vb,ute,inne,l2=await hems_case(levegg); await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in hy+lv_ref) and all(W(m,i)['height']==2400 for i in vb),
           f"hems og levegg mellom byggene: hytta, leveggen og skjermveggen følger, vedboden står i ro: {[W(m,i)['height'] for i in hy+lv_ref]}, {[W(m,i)['height'] for i in vb]}")
        # innervegg i vedboden i flukt med leveggen: hører til vedboden og står i ro
        async def flukt(l2):
            await wl(6000,1000,9000,1000); flukt_ref[:]=[await wl(9125,1000,10500,1000,'iv')]; await med_hems(l2)
        flukt_ref=[]
        hy,vb,ute,inne,l2=await hems_case(flukt); await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(W(m,flukt_ref[0])['height']==2400 and all(W(m,i)['height']==2400 for i in vb), f"innervegg i vedboden i flukt med leveggen står i ro med vedboden: {W(m,flukt_ref[0])['height']}")
        # hems som ligger tvers over hytta (stikker ut på begge sider, ingen hjørner inne)
        async def tvers(l2): await R('addSlab',{'kind':'bjelkelag','pts':[{'x':500,'y':-500},{'x':2000,'y':-500},{'x':2000,'y':4500},{'x':500,'y':4500}],'lvl':l2,'top':0})
        hy,vb,ute,inne,l2=await hems_case(tvers); await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in hy) and P(m,inne)['z1']==2700 and all(W(m,i)['height']==2400 for i in vb), f"dekke tvers over hytta: hytta og stolpen inne følger, vedboden står: {[W(m,i)['height'] for i in hy+vb]}, {P(m,inne)['z1']}")
        # bod under vegger i 2. etasje, der midtpunktene til veggene over ligger utenfor boden
        await fresh(); bod=await house(0,0,3000,2500); l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400})
        for a,c in [((0,0),(9000,0)),((9000,0),(9000,6000)),((9000,6000),(0,6000)),((0,6000),(0,0))]: await wl(a[0],a[1],c[0],c[1],lvl=l2)
        await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in bod), f"bod under veggene i 2. etasje følger: {[W(m,i)['height'] for i in bod]}")
        # 2. etasje kraget ut over en terrasse (vegger, uten dekke og tak): stolpen under følger, stolpen utenfor står
        await fresh(); hy=await house(); l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400})
        for a,c in [((0,0),(9000,0)),((9000,0),(9000,4000)),((9000,4000),(0,4000)),((0,4000),(0,0))]: await wl(a[0],a[1],c[0],c[1],lvl=l2)
        under=await R('addPost',{'kind':'post','x':7500,'y':2000,'w':98,'d':98,'z0':0,'z1':2400}); fri=await R('addPost',{'kind':'post','x':11000,'y':2000,'w':98,'d':98,'z0':0,'z1':2400})
        await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(P(m,under)['z1']==2700 and P(m,fri)['z1']==2400 and all(W(m,i)['height']==2700 for i in hy), f"utkraget 2. etasje: stolpen under følger, stolpen utenfor står: {P(m,under)['z1']}, {P(m,fri)['z1']}")
        # stolpe inntil veggflaten (henger fast i hytta)
        hy,vb,ute,inne,l2=await hems_case(med_hems); inntil=await R('addPost',{'kind':'post','x':3000,'y':-174,'w':98,'d':98,'z0':0,'z1':2400})
        await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(P(m,inntil)['z1']==2700 and P(m,ute)['z1']==2400, f"stolpe inntil veggflaten følger hytta, terrassestolpen står: {P(m,inntil)['z1']}, {P(m,ute)['z1']}")
        # laftet hytte med laftehoder (veggene stikker 300 mm forbi hjørnene): er et bygg, får ringmur og følger med hems
        await fresh(); lf=[]
        for a,c in [((-300,0),(6300,0)),((6000,-300),(6000,4300)),((6300,4000),(-300,4000)),((0,4300),(0,-300))]: lf.append(await wl(a[0],a[1],c[0],c[1],'lv'))
        vb=await house(9000,0,2500,2000); e=await Rerr('addFound',{'kind':'ring','wall':lf[0]})
        fd=await pg.evaluate('id=>DNTTegn.foundation(id)',(await Mo())['found'][-1]['id']) if e is None else None
        ok(e is None and fd['outer']==[6150,4150] and fd['inner']==[5750,3750], f"laftet hytte med laftehoder får ringmur under veggene, uten hodene: {e}, {fd}")
        # vegg som stikker 800 mm forbi hjørnet: ringmuren følger hytta, ikke stumpen
        await fresh(); fb=[await wl(a[0],a[1],c[0],c[1]) for a,c in [((-800,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]]
        fid=await R('addFound',{'kind':'ring','wall':fb[1]}); fd=await pg.evaluate('id=>DNTTegn.foundation(id)',fid)
        ok(fd['outer']==[6250,4250] and fd['inner']==[5850,3850], f"vegg forbi hjørnet: ringmuren har riktig inner- og ytterkant: {fd}")
        await fresh(); lf=[]
        for a,c in [((-300,0),(6300,0)),((6000,-300),(6000,4300)),((6300,4000),(-300,4000)),((0,4300),(0,-300))]: lf.append(await wl(a[0],a[1],c[0],c[1],'lv'))
        vb=await house(9000,0,2500,2000)
        l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400}); await med_hems(l2); await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in lf) and all(W(m,i)['height']==2400 for i in vb), f"laftet hytte med hems følger, vedboden står: {[W(m,i)['height'] for i in lf+vb]}")
        # glipe på 200 mm i et hjørne (lukker ikke): veggene og stolpen inne følger likevel samlet
        await fresh(); gl=[]
        for a,c in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,200))]: gl.append(await wl(a[0],a[1],c[0],c[1]))
        gi=await R('addPost',{'kind':'post','x':4500,'y':2000,'w':98,'d':98,'z0':0,'z1':2400}); l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400})
        await R('addSlab',{'kind':'bjelkelag','pts':[{'x':2000,'y':1000},{'x':4000,'y':1000},{'x':4000,'y':3000},{'x':2000,'y':3000}],'lvl':l2,'top':0})
        await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in gl) and P(m,gi)['z1']==2700, f"glipe på 200 mm med hems midt i: alle veggene og stolpen inne følger: {[W(m,i)['height'] for i in gl]}, {P(m,gi)['z1']}")
        # glipe der en strek fra stolpen går rett ut gjennom glipa (østveggen slutter 200 mm før nordveggen)
        await fresh(); gl=[]
        for a,c in [((0,0),(6000,0)),((6000,0),(6000,3800)),((6000,4000),(0,4000)),((0,4000),(0,0))]: gl.append(await wl(a[0],a[1],c[0],c[1]))
        gi=await R('addPost',{'kind':'post','x':4500,'y':2000,'w':98,'d':98,'z0':0,'z1':2400}); l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400})
        await R('addSlab',{'kind':'bjelkelag','pts':[{'x':300,'y':300},{'x':2500,'y':300},{'x':2500,'y':3700},{'x':300,'y':3700}],'lvl':l2,'top':0,'thick':200})
        await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in gl) and P(m,gi)['z1']==2700, f"glipe på 200 mm rett ut fra stolpen: veggene og stolpen følger: {[W(m,i)['height'] for i in gl]}, {P(m,gi)['z1']}")
        # laft: hoder på 1000 mm, svalgang, tilbygg med hoder inn i hovedhuset, to laftrom med midtveggen tegnet to ganger
        def laft(x0,y0,w_,h_,hd=300):
            return [((x0-hd,y0),(x0+w_+hd,y0)),((x0+w_,y0-hd),(x0+w_,y0+h_+hd)),((x0+w_+hd,y0+h_),(x0-hd,y0+h_)),((x0,y0+h_+hd),(x0,y0-hd))]
        async def ring_of(segs,ty='lv',hems=True):
            await fresh(); ids=[await wl(a[0],a[1],c[0],c[1],ty) for a,c in segs]; fid=await R('addFound',{'kind':'ring','wall':ids[0]})
            fd=await pg.evaluate('id=>DNTTegn.foundation(id)',fid) if isinstance(fid,str) else None
            l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400})
            if hems: await med_hems(l2)
            await R('updateLevel',{'id':l2,'z':2700}); m=await Mo(); return fd,[W(m,i)['height'] for i in ids]
        fd,h=await ring_of(laft(0,0,6000,4000,1000))
        ok(fd and fd['outer']==[6150,4150] and set(h)=={2700}, f"laftehoder på 1000 mm: ringmur under veggene, og hytta følger hemsen: {fd}, {h}")
        fd,h=await ring_of([((-300,0),(7500,0)),((6000,-300),(6000,4300)),((7500,4000),(-300,4000)),((0,4300),(0,-300))])
        ok(fd and fd['outer']==[6150,4150] and set(h)=={2700}, f"laft med svalgang (langveggene 1500 forbi gavlen): ringmur under hytta, og hytta følger: {fd}, {h}")
        fd,h=await ring_of(laft(0,0,6000,4000)+[((5700,750),(9300,750)),((9000,450),(9000,3550)),((9300,3250),(5700,3250))])
        ok(fd and fd['outer']==[9150,4150] and set(h)=={2700}, f"laftet tilbygg med hoder inn i hovedhuset: ett bygg, ringmur rundt begge: {fd}, {h}")
        fd,h=await ring_of(laft(0,0,4000,4000)+laft(4000,0,4000,4000),hems=False)
        ok(fd and fd['outer']==[8150,4150], f"to laftrom med midtveggen tegnet to ganger: ringmur uten stumper: {fd}")
        fd,h=await ring_of([((0,0),(8800,0)),((8000,0),(8000,3000)),((8000,3000),(6000,5000)),((6000,5000),(0,5000)),((0,5000),(0,0)),((4000,0),(4000,5000))],'yv',hems=False)
        ok(fd and fd['outer']==[8250,5250], f"skrått hjørne, skillevegg og vegg forbi hjørnet: ringmur uten tagger: {fd}")
        # L-hytte med L-hems: en bod i det indre hjørnet står i ro (midten av et L ligger utenfor L-et)
        await fresh(); Lh=[await wl(a[0],a[1],c[0],c[1]) for a,c in [((0,0),(12000,0)),((12000,0),(12000,5000)),((12000,5000),(5000,5000)),((5000,5000),(5000,12000)),((5000,12000),(0,12000)),((0,12000),(0,0))]]
        bod=await house(5600,5600,2500,2500); l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400})
        await R('addSlab',{'kind':'bjelkelag','pts':[{'x':0,'y':0},{'x':12000,'y':0},{'x':12000,'y':5000},{'x':5000,'y':5000},{'x':5000,'y':12000},{'x':0,'y':12000}],'lvl':l2,'top':1200})
        await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in Lh) and all(W(m,i)['height']==2400 for i in bod), f"L-hytte med L-hems: hytta følger, boden i det indre hjørnet står: {[W(m,i)['height'] for i in Lh+bod]}")
        # tun mellom fire bygg med vegger i 2. etasje: stolpen og uthuset midt i tunet står i ro
        await fresh(); bygg=[]; l2=None
        for x0,y0,w_,h_ in [(0,10000,20000,4000),(0,-4000,20000,4000),(-4250,-4000,4000,18000),(20250,-4000,4000,18000)]: bygg+=await house(x0,y0,w_,h_)
        tun_st=await R('addPost',{'kind':'post','x':5000,'y':3000,'w':98,'d':98,'z0':0,'z1':2400}); tun_uh=await house(12000,2000,3000,2500)
        l2=await R('addLevel',{'slab':0,'copyWalls':1,'z':2400}); m=await Mo()
        for w in [w for w in m['walls'] if w['lvl']==l2 and 12000<=min(w['a']['x'],w['b']['x']) and max(w['a']['x'],w['b']['x'])<=15000 and 2000<=min(w['a']['y'],w['b']['y'])<=4500]: await R('delete',{'ids':[w['id']]})
        await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in bygg) and P(m,tun_st)['z1']==2400 and all(W(m,i)['height']==2400 for i in tun_uh),
           f"tun mellom fire bygg: byggene følger, stolpen og uthuset i tunet står: {P(m,tun_st)['z1']}, {[W(m,i)['height'] for i in tun_uh]}")
        # bod inne i en hall med hems over den andre enden: boden og det som står i den, står i ro sammen
        await fresh(); hall=await house(0,0,20000,12000); bd=await house(12000,3000,4000,4000)
        bst=await R('addPost',{'kind':'post','x':14500,'y':5000,'w':98,'d':98,'z0':0,'z1':2400}); biv=await wl(13000,3125,13000,6875,'iv')
        hst=await R('addPost',{'kind':'post','x':8000,'y':6000,'w':98,'d':98,'z0':0,'z1':2400})
        l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400})
        await R('addSlab',{'kind':'bjelkelag','pts':[{'x':0,'y':0},{'x':6000,'y':0},{'x':6000,'y':12000},{'x':0,'y':12000}],'lvl':l2,'top':0})
        await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in hall) and P(m,hst)['z1']==2700 and all(W(m,i)['height']==2400 for i in bd+[biv]) and P(m,bst)['z1']==2400,
           f"bod inne i en hall: hallen følger, boden med innervegg og stolpe står samlet: {[W(m,i)['height'] for i in bd+[biv]]}, {P(m,bst)['z1']}, hall {P(m,hst)['z1']}")
        # levegg tvers gjennom huset og to bygg der veggene krysser: ringmuren følger huset, uten stumpene
        await fresh(); hg=await house(); lg=await wl(-1000,2000,7000,2000); fid=await R('addFound',{'kind':'ring','wall':hg[0]}); fd=await pg.evaluate('id=>DNTTegn.foundation(id)',fid)
        ok(fd['outer']==[6250,4250] and lg not in [f for f in (await Mo())['found'] if f['id']==fid][0]['walls'], f"levegg tvers gjennom huset: ringmuren følger huset uten stumpene: {fd}")
        await fresh(); k1=await house(); k2=await house(4000,2000,6000,4000); l2=await R('addLevel',{}); sl=[s for s in (await Mo())['slabs'] if s['lvl']==l2]
        ok(len(sl)==2, f"to bygg der veggene krysser midt på: ett dekke per bygg: {len(sl)}")
        # laftet hytte med tilbygg i bindingsverk (T): ringmuren uten laftehodene
        await fresh(); lf=[await wl(a[0],a[1],c[0],c[1],'lv') for a,c in [((-300,0),(6300,0)),((6000,-300),(6000,4300)),((6300,4000),(-300,4000)),((0,4300),(0,-300))]]
        tb=[await wl(a[0],a[1],c[0],c[1]) for a,c in [((6000,500),(9000,500)),((9000,500),(9000,3500)),((9000,3500),(6000,3500))]]
        fid=await R('addFound',{'kind':'ring','wall':lf[2]}); fd=await pg.evaluate('id=>DNTTegn.foundation(id)',fid)
        ok(fd['solids']==1 and fd['outer']==[9200,4150], f"laft med tilbygg (T): ringmuren går rundt begge, uten laftehodene: {fd}")
        # dekke over vedboden: da følger den også
        async def hems_og_bod(l2):
            await med_hems(l2); await R('addSlab',{'kind':'bjelkelag','wall':vb_ref[0],'lvl':l2})
        vb_ref=[]
        await fresh(); hy=await house(); vb=await house(9000,0,2500,2000); vb_ref[:]=vb
        l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400}); await hems_og_bod(l2); await R('updateLevel',{'id':l2,'z':2700}); m=await Mo()
        ok(all(W(m,i)['height']==2700 for i in hy+vb), f"dekke over vedboden også: begge byggene følger: {[W(m,i)['height'] for i in hy+vb]}")
        if errs: ok(False, f'ingen sidefeil: {errs}')
        await b.close()

        # ================= uten polygon-clipping (nettleserpanelet i Claude-appen) =================
        b = await p.chromium.launch(**launch_args()); pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.route('**/polygon-clipping.umd.min.js', lambda r: r.abort()); await pg.goto(INDEX); await vent_klar(pg)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a])
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        g=[await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':c[0],'y':c[1]},'type':'yv','height':2400}) for a,c in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,5))]]
        fid=await R('addFound',{'kind':'ring','wall':g[0]}); f=await pg.evaluate('id=>DNTTegn.foundation(id)',fid)
        l2=await R('addLevel',{}); m=await pg.evaluate('DNTTegn.model()'); sl=[s for s in m['slabs'] if s['lvl']==l2]; d=await pg.evaluate('id=>DNTTegn.slab(id)',sl[0]['id']) if sl else None
        ok(not await pg.evaluate('!!window.polygonClipping') and f['solids']==1 and d is not None, f"uten polygon-clipping: hus med 5 mm glipe får ringmur og dekke: {f}, {d}")
        # hytte med tilbygg som deler østveggen (T), hems midt i hytta, stolpe i tilbygget: alt følger, vedboden står
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        W2=lambda a,c: R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':c[0],'y':c[1]},'type':'yv','height':2400})
        hy=[await W2(a,c) for a,c in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0)),((6000,0),(9000,0)),((9000,0),(9000,4000)),((9000,4000),(6000,4000))]]
        vb=[await W2(a,c) for a,c in [((12000,0),(14500,0)),((14500,0),(14500,2000)),((14500,2000),(12000,2000)),((12000,2000),(12000,0))]]
        st=await R('addPost',{'kind':'post','x':7500,'y':2000,'w':98,'d':98,'z0':0,'z1':2400})
        l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400})
        await R('addSlab',{'kind':'bjelkelag','pts':[{'x':600,'y':600},{'x':2900,'y':600},{'x':2900,'y':3400},{'x':600,'y':3400}],'lvl':l2,'top':0})
        await R('updateLevel',{'id':l2,'z':2700}); m=await pg.evaluate('DNTTegn.model()'); hh=lambda i: [w for w in m['walls'] if w['id']==i][0]['height']
        ok([hh(i) for i in hy]==[2700]*7 and [q for q in m['posts'] if q['id']==st][0]['z1']==2700 and [hh(i) for i in vb]==[2400]*4,
           f"uten polygon-clipping: hytte med tilbygg (T) og hems følger med stolpen, vedboden står: {[hh(i) for i in hy+vb]}")
        fid=await R('addFound',{'kind':'ring','wall':hy[0]}); f=await pg.evaluate('id=>DNTTegn.foundation(id)',fid)
        ok(f['solids']==1 and f['outer']==[9250,4250], f"uten polygon-clipping: ringmur rundt hytte med tilbygg (T): {f}")
        # hus med skillevegg og hems over hele bygget (overkant 600): følger
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        hs=[await W2(a,c) for a,c in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0)),((3000,0),(3000,4000))]]
        l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400})
        await R('addSlab',{'kind':'bjelkelag','pts':[{'x':-125,'y':-125},{'x':6125,'y':-125},{'x':6125,'y':4125},{'x':-125,'y':4125}],'lvl':l2,'top':600})
        await R('updateLevel',{'id':l2,'z':2700}); m=await pg.evaluate('DNTTegn.model()'); hh=lambda i: [w for w in m['walls'] if w['id']==i][0]['height']
        ok([hh(i) for i in hs]==[2700]*5, f"uten polygon-clipping: hus med skillevegg og hems over hele bygget følger: {[hh(i) for i in hs]}")
        # laftet tilbygg med hoder inn i hovedhuset
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        lt=[await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':c[0],'y':c[1]},'type':'lv','height':2400}) for a,c in [((-300,0),(6300,0)),((6000,-300),(6000,4300)),((6300,4000),(-300,4000)),((0,4300),(0,-300)),((5700,750),(9300,750)),((9000,450),(9000,3550)),((9300,3250),(5700,3250))]]
        fid=await R('addFound',{'kind':'ring','wall':lt[0]}); f=await pg.evaluate('id=>DNTTegn.foundation(id)',fid)
        ok(f['solids']==1 and f['outer']==[9150,4150], f"uten polygon-clipping: laft med tilbygg (hoder inn i huset) får ringmur: {f}")

        # ytterkanten uten polygon-clipping: kantene følger veggene, trinn, sprang, overlappende vegger, doble vegger og flere bygg
        WT=lambda a,c,t='yv': R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':c[0],'y':c[1]},'type':t,'height':2400})
        FD=lambda fid: pg.evaluate('id=>DNTTegn.foundation(id)',fid)
        async def ring_nopc(segs,ty='yv'):
            await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
            ids=[await WT(q[0],q[1],q[2] if len(q)>2 else ty) for q in segs]
            fid=await pg.evaluate('([c,a])=>{try{return DNTTegn.run(c,a)}catch(e){return "FEIL "+e.message}}',['addFound',{'kind':'ring','wall':ids[0]}])
            return ({'feil':fid} if fid.startswith('FEIL') else await FD(fid)),ids
        f,_=await ring_nopc([((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(100,4000)),((0,4000),(0,0)),((3000,0),(3000,4000))])
        ok(f.get('outer')==[6250,4250] and f.get('m2')==26.56, f"uten polygon-clipping: glipe i hjørnet og skillevegg gir ringmur langs veggene: {f}")
        f,_=await ring_nopc([((-60,0),(6060,0)),((6000,-60),(6000,4060)),((6060,4000),(-60,4000)),((0,4060),(0,-60)),((3000,0),(3000,4000))],'lv')
        ok(f.get('outer')==[6150,4150] and f.get('corners')==4, f"uten polygon-clipping: laftehoder på 60 mm og skillevegg gir ringmur under veggene: {f}")
        f,_=await ring_nopc([((0,0),(3000,0)),((3000,0),(6000,0),'lv'),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0)),((2000,0),(2000,4000))])
        ok(f.get('corners')==6 and f.get('m2')==26.41, f"uten polygon-clipping: yv og lv etter hverandre i sørveggen gir et trinn i ringmuren: {f}")
        f,_=await ring_nopc([((0,0),(3000,0)),((3000,0),(6000,0),'lv'),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))])
        ok(f.get('corners')==6 and f.get('m2')==26.41, f"uten polygon-clipping: yv og lv etter hverandre i en enkel ring gir også et trinn: {f}")
        f,_=await ring_nopc([((0,0),(3000,-21)),((3000,-21),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0)),((2000,0),(2000,4000))])
        ok(f.get('corners')==5, f"uten polygon-clipping: knekk på 21 mm i sørveggen gir ett hjørne, ingen stump kant: {f}")
        sp=[((0,0),(4000,0)),((4000,0),(4000,200)),((4000,200),(8000,200)),((8000,200),(8000,6000)),((8000,6000),(0,6000)),((0,6000),(0,0))]
        f,_=await ring_nopc(sp)
        ok(f.get('outer')==[8250,6250] and f.get('m2')==50.76, f"uten polygon-clipping: sprang på 200 mm i fasaden gir ringmur rundt hele bygget: {f}")
        f,_=await ring_nopc(sp+[((2000,0),(2000,6000),'lv')])
        ok(f.get('outer')==[8250,6250] and f.get('m2')==50.76, f"uten polygon-clipping: sprang på 200 mm og laftet skillevegg gir ringmur rundt hele bygget: {f}")
        f,_=await ring_nopc(sp+[((1000,6000),(1000,8000)),((1000,8000),(3000,8000)),((3000,8000),(3000,6000))])
        ok(f.get('outer')==[8250,8250] and f.get('m2')==55.26, f"uten polygon-clipping: sprang på 200 mm og tilbygg mot nord gir ringmur rundt begge: {f}")
        f,_=await ring_nopc([((0,0),(10000,0)),((10000,0),(10000,9000)),((10000,9000),(0,9000)),((0,9000),(0,0)),((1600,0),(1600,-2300)),((1600,-2300),(4500,-2300)),
                             ((4500,-2300),(4500,0)),((4700,0),(4700,-1500)),((4700,-1500),(7300,-1500)),((7300,-1500),(7300,0))])
        ok(f.get('outer')==[10250,11550] and f.get('m2')==106.26 and f.get('corners')==10, f"uten polygon-clipping: to tilbygg med 200 mm mellom veggene gir én ringmur rundt alt: {f}")
        # levegg mellom to bygg tegnet to ganger: to bygg med hver sin ringmur, og bare bygget med dekke over følger etasjen
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        A=[await WT(a,c) for a,c in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]]
        B=[await WT(a,c) for a,c in [((10000,0),(14000,0)),((14000,0),(14000,4000)),((14000,4000),(10000,4000)),((10000,4000),(10000,0))]]
        for _ in range(2): await WT((6000,2000),(10000,2000))
        fa=await FD(await R('addFound',{'kind':'ring','wall':A[0]})); fb=await FD(await R('addFound',{'kind':'ring','wall':B[0]}))
        l2=await R('addLevel',{'slab':0,'copyWalls':0,'z':2400}); await R('addSlab',{'kind':'bjelkelag','wall':B[0],'lvl':l2,'top':0})
        await R('updateLevel',{'id':l2,'z':2700}); m=await pg.evaluate('DNTTegn.model()'); hh=lambda i: [w for w in m['walls'] if w['id']==i][0]['height']
        sb=[s for s in m['slabs'] if s['lvl']==l2]
        ok(fa['outer']==[6250,4250] and fb['outer']==[4250,4250] and len(sb)==1 and len(sb[0]['walls'])==4 and [hh(i) for i in B]==[2700]*4 and [hh(i) for i in A]==[2400]*4,
           f"uten polygon-clipping: levegg tegnet to ganger binder ikke to bygg sammen: {fa['outer']}, {fb['outer']}, dekke {[len(s['walls']) for s in sb]}, {[hh(i) for i in A+B]}")
        # ringmur uten vegg valgt med hus og en bod lenger sør: ringmuren går under det største bygget
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        for a,c in [((0,-6000),(2000,-6000)),((2000,-6000),(2000,-4000)),((2000,-4000),(0,-4000)),((0,-4000),(0,-6000)),((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]: await WT(a,c)
        f=await FD(await R('addFound',{'kind':'ring'}))
        ok(f['outer']==[6250,4250], f"uten polygon-clipping: ringmur uten vegg valgt går under huset, ikke under boden: {f}")

        # kontrollrunde etter hemsregelen: ytterkanten og byggene uten polygon-clipping (forventet = union av veggene)
        P=lambda pts: [(pts[i],pts[(i+1)%len(pts)]) for i in range(len(pts))]
        H=P([(0,0),(8000,0),(8000,6000),(0,6000)]); SK=[((2000,0),(2000,6000),'lv')]
        # smalt innhakk (smalere enn veggtykkelsen): veggene fyller det, og ringmuren går rett forbi med helt hull
        for bb,dd in [(100,240),(150,200),(240,100)]:
            f,_=await ring_nopc(P([(0,0),(4000,0),(4000,dd),(4000+bb,dd),(4000+bb,0),(8000,0),(8000,6000),(0,6000)]))
            ok(f.get('corners')==4 and f.get('m2')==51.56 and f.get('inner')==[7850,5850], f"uten polygon-clipping: smalt innhakk {bb}x{dd} gir rett ringmur med helt hull: {f}")
        # vegg tegnet to ganger: den ytterste følges, uansett rekkefølge
        f,_=await ring_nopc([((0,200),(8000,200))]+H+SK)
        ok(f.get('outer')==[8250,6250] and f.get('m2')==51.56, f"uten polygon-clipping: dobbel sørvegg, den indre tegnet først, gir ringmur under den ytre: {f}")
        f,_=await ring_nopc([((100,0),(100,6000),'lv')]+H+SK)
        ok(f.get('outer')==[8250,6250] and f.get('m2')==51.56, f"uten polygon-clipping: laftet vegg innenfor vestveggen, tegnet først, gir ringmur under vestveggen: {f}")
        f,_=await ring_nopc(H+SK+[((0,6050),(8000,6050),'lv')])
        ok(f.get('outer')==[8250,6250] and f.get('m2')==51.56 and f.get('corners')==4, f"uten polygon-clipping: dobbel nordvegg med samme ytterflate gir ringmur: {f}")
        f,_=await ring_nopc(H+SK+[((2000,6100),(6000,6100))])
        ok(f.get('outer')==[8250,6350] and f.get('m2')==51.96 and f.get('corners')==8, f"uten polygon-clipping: utspring utenpå nordveggen kommer med: {f}")
        # tilbygg og bislag nærmere hjørnet enn veggtykkelsen, og sprang med gjennomgående vegg: trinnet går langs yttersiden av husets vegg
        for navn,ws_,m2,hj,ut in [('tilbygg trukket 200 inn',H+[((8000,200),(11000,200)),((11000,200),(11000,3000)),((11000,3000),(8000,3000))],60.71,8,[11250,6250]),
                                  ('bislag 200 fra hjørnet',H+[((200,0),(200,-2500)),((200,-2500),(3000,-2500)),((3000,-2500),(3000,0))],59.19,8,[8250,8750]),
                                  ('sprang med gjennomgående vegg',[((0,0),(4000,0)),((4000,0),(4000,6000)),((4000,200),(8000,200)),((8000,200),(8000,6000)),((8000,6000),(0,6000)),((0,6000),(0,0))],50.76,6,[8250,6250])]:
            f,_=await ring_nopc(ws_)
            ok(f.get('m2')==m2 and f.get('corners')==hj and f.get('outer')==ut, f"uten polygon-clipping: {navn} gir trinn langs husets ytterside: {f}")
        # T-vegg der veggtykkelsen skifter: trinnet går der den tykke veggen slutter, ikke langs T-veggen
        f,_=await ring_nopc([((0,0),(3000,0)),((3000,0),(6000,0),'lv'),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0)),((3100,0),(3100,4000))])
        ok(f.get('m2')==26.41 and f.get('corners')==6, f"uten polygon-clipping: T-vegg 100 mm forbi skiftet mellom yv og lv: {f}")
        # korte vegger i et hjørne eller sprang når bygget har laftet skillevegg
        for navn,pts,m2,hj in [('skrått hjørne 150',[(0,0),(7850,0),(8000,150),(8000,6000),(0,6000)],51.54,5),
                               ('sprang 150x200 ved hjørnet',[(0,0),(7850,0),(7850,200),(8000,200),(8000,6000),(0,6000)],51.53,6),
                               ('Z-sprang',[(0,0),(4000,0),(4000,200),(4200,200),(4200,400),(8000,400),(8000,6000),(0,6000)],50.0,8),
                               ('smal utstikker',[(0,0),(4000,0),(4000,-200),(4150,-200),(4150,0),(8000,0),(8000,6000),(0,6000)],51.64,8)]:
            f,_=await ring_nopc(P(pts)+SK)
            ok(f.get('m2')==m2 and f.get('corners')==hj, f"uten polygon-clipping: {navn} med laftet skillevegg: {f}")
        # tilbygg trukket 200 inn i sør og nord, der nordveggen stiger 2 grader mot husets nordlinje: ingen pigg utenfor bygget
        f,_=await ring_nopc(H+[((8000,200),(12000,200)),((12000,200),(12000,5939.7)),((12000,5939.7),(8000,5800))])
        ok(f.get('corners')==8 and f.get('m2')==75.26 and f.get('outer')==[12250,6250], f"uten polygon-clipping: tilbygg med nordvegg som stiger 2 grader gir ingen pigg: {f}")
        # bislag festet til ytterflaten av et rotert hus (45 grader, avrundet til 0,1 mm): bislaget hører til bygget
        rt=lambda p: (round(math.cos(math.pi/4)*p[0]-math.sin(math.pi/4)*p[1],1),round(math.sin(math.pi/4)*p[0]+math.cos(math.pi/4)*p[1],1))
        f,ids=await ring_nopc([(rt(a),rt(c)) for a,c in H+[((2000,-125),(2000,-2000)),((2000,-2000),(5000,-2000)),((5000,-2000),(5000,-125))]])
        m=await pg.evaluate('DNTTegn.model()')
        ok(len(m['found'][-1]['walls'])==7 and f.get('m2')==58.06, f"uten polygon-clipping: bislag mot flaten av et rotert hus kommer med i ringmuren: {len(m['found'][-1]['walls'])} vegger, {f}")
        # karnapp med åtte kanter på omtrent 250 mm (noen litt kortere enn veggtykkelsen etter avrunding): hele karnappet hører til bygget
        rk=250/(2*math.sin(math.pi/16)); bue=[(round(4000+rk*math.cos(math.pi+math.pi*k/8),2),round(rk*math.sin(math.pi+math.pi*k/8),2)) for k in range(9)]
        f,ids=await ring_nopc(P([(0,0)]+bue+[(8000,0),(8000,6000),(0,6000)]))
        m=await pg.evaluate('DNTTegn.model()'); nw=len(m['found'][-1]['walls']) if m['found'] else 0
        ok(nw==13 and f.get('m2')==52.28 and f.get('corners')==13, f"uten polygon-clipping: karnapp med kanter på 250 mm hører til bygget: {nw} vegger, {f}")
        # kort vegg mellom to hus: husene blir ikke ett bygg (med levegg i T på den, eller husene tett inntil hverandre)
        for navn,bx,K,L in [('K 400 med levegg i T',6400,((6000,4000),(6400,4000)),((6200,4000),(6200,6000))),
                            ('K 200, ytterveggene overlapper',6200,((6000,0),(6200,0)),None),
                            ('K 250, husene inntil hverandre',6250,((6000,0),(6250,0)),None)]:
            await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
            A=[await WT(a,c) for a,c in P([(0,0),(6000,0),(6000,4000),(0,4000)])]
            B=[await WT(a,c) for a,c in P([(bx,0),(bx+4000,0),(bx+4000,4000),(bx,4000)])]
            await WT(*K)
            if L: await WT(*L)
            fb=await FD(await R('addFound',{'kind':'ring','wall':B[0]})); m=await pg.evaluate('DNTTegn.model()')
            l2=await R('addLevel',{}); m2_=await pg.evaluate('DNTTegn.model()'); sl=[s for s in m2_['slabs'] if s['lvl']==l2]
            ok(sorted(m['found'][-1]['walls'])==sorted(B) and fb['outer']==[4250,4250] and len(sl)==2,
               f"uten polygon-clipping: {navn} binder ikke to hus sammen: {m['found'][-1]['walls']==B}, {fb['outer']}, {len(sl)} dekker")
        # fundament og dekke uten vegg valgt med hytte og uthus: under hytta (det største bygget)
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        A=[await WT(a,c) for a,c in H]; B=[await WT(a,c) for a,c in P([(11000,0),(13500,0),(13500,2000),(11000,2000)])]
        fid=await R('addFound',{'kind':'ring'}); m=await pg.evaluate('DNTTegn.model()')
        ok(sorted(m['found'][0]['walls'])==sorted(A), f"uten polygon-clipping: ringmur uten vegg valgt har bare hyttas vegger: {len(m['found'][0]['walls'])}")
        l2=await R('addLevel',{'slab':0,'copyWalls':1}); await R('addSlab',{'kind':'bjelkelag','lvl':l2}); m=await pg.evaluate('DNTTegn.model()')
        sl=[s for s in m['slabs'] if s['lvl']==l2]; wl={w['id']:w for w in m['walls']}
        ok(len(sl)==1 and len(sl[0]['walls'])==4 and all(abs(wl[i]['a']['x'])<=8000 for i in sl[0]['walls']), f"uten polygon-clipping: dekke uten vegg valgt ligger over hytta: {[len(s['walls']) for s in sl]}")

        # kontrollrunde etter det (r12)
        UT=P([(11000,0),(14000,0),(14000,2000),(11000,2000)])
        async def ring_lagt(segs,ty='yv',extra=()):
            """ringmur ved klikk på første vegg, og ringmur uten vegg (med et uthus ved siden av): (fundament, antall vegger uten vegg, antall vegger i alt)"""
            f,ids=await ring_nopc(list(segs)+list(extra),ty)
            fid=await pg.evaluate('([c,a])=>{try{return DNTTegn.run(c,a)}catch(e){return "FEIL "+e.message}}',['addFound',{'kind':'ring'}])
            m=await pg.evaluate('DNTTegn.model()'); nw=len(m['found'][-1]['walls']) if not fid.startswith('FEIL') else fid
            return f,nw,len(segs)
        # sprangvegg tegnet litt for lang (stikker 2 mm forbi i hver ende) og sprangvegg i laft med laftehoder på 60 mm: veggen hører til bygget
        f,nw,n=await ring_lagt([((0,0),(8000,0)),((8000,0),(8000,6000)),((8000,6000),(4000,6000)),((4000,5998),(4000,6252)),((4000,6250),(0,6250)),((0,6250),(0,0))],extra=UT)
        ok(f.get('m2')==52.63 and f.get('corners')==6 and nw==n, f"uten polygon-clipping: sprangvegg 2 mm for lang i hver ende hører til bygget: {nw} av {n} vegger, {f}")
        f,nw,n=await ring_lagt([((0,0),(8000,0)),((8000,0),(8000,6000)),((8000,6000),(4000,6000)),((4000,5940),(4000,6210)),((4000,6150),(0,6150)),((0,6150),(0,0))],'lv',extra=UT)
        ok(f.get('m2') in (50.74,50.75) and f.get('corners')==6 and nw==n, f"uten polygon-clipping: laftet sprangvegg med laftehoder på 60 mm hører til bygget: {nw} av {n} vegger, {f}")
        f,nw,n=await ring_lagt([((0,0),(8000,0)),((8000,0),(8000,6000)),((8000,6000),(4000,6000)),((4000,6000),(4000,6400)),((4000,6400),(0,6400)),((0,6400),(0,0)),((4000,6200),(5500,6200))])
        ok(f.get('corners')==6 and f.get('m2')==53.26 and nw==n-1, f"uten polygon-clipping: sprang på 400 mm med en skjermvegg som møter sprangveggen midt på: {nw} av {n} vegger, {f}")
        # to korte vegger i samme bygg (utspring, tilbygg forskjøvet 200 mm uten vegg mellom): ett bygg, og fundament uten vegg går under det
        f,nw,n=await ring_lagt(P([(0,0),(3000,0),(3000,-200),(5000,-200),(5000,0),(8000,0),(8000,6000),(0,6000)]),extra=UT)
        ok(f.get('m2')==52.01 and f.get('corners')==8 and nw==n, f"uten polygon-clipping: utspring 200 mm med to korte vegger er ett bygg: {nw} av {n} vegger, {f}")
        tb=[((6000,0),(0,0)),((0,0),(0,6000)),((0,6000),(6000,6000)),((6000,0),(6000,200)),((6000,200),(10000,200)),((10000,200),(10000,6200)),((10000,6200),(6000,6200)),((6000,6200),(6000,6000))]
        f,nw,n=await ring_lagt(tb,extra=[((a[0]+2000,a[1]),(c[0]+2000,c[1])) for a,c in UT])
        ok(f.get('m2')==64.11 and f.get('corners')==8 and f.get('outer')==[10250,6450] and nw==n, f"uten polygon-clipping: tilbygg forskjøvet 200 mm uten vegg mellom er ett bygg: {nw} av {n} vegger, {f}")
        # hytte og anneks tett inntil med to korte lukkevegger: to bygg ved alle vinkler (avrundet til 0,1 mm som etter Roter)
        res=[]
        for g in [0,5,17,33,75]:
            a_=math.radians(g); rr=lambda p: (round(math.cos(a_)*p[0]-math.sin(a_)*p[1],1),round(math.sin(a_)*p[0]+math.cos(a_)*p[1],1))
            hy=H; an=P([(8250,0),(11250,0),(11250,4000),(8250,4000)]); kk=[((8000,0),(8250,0)),((8000,4000),(8250,4000))]
            f,_=await ring_nopc([(rr(a),rr(c)) for a,c in hy+an+kk]); m=await pg.evaluate('DNTTegn.model()')
            res.append((g,len(m['found'][-1]['walls']) if m['found'] else f))
        ok(all(x[1]==4 for x in res), f"uten polygon-clipping: hytte og anneks tett inntil med korte lukkevegger er to bygg ved alle vinkler: {res}")
        # knekk på 6,5 grader mellom yv og lv: gjæret som veggene (fem hjørner), også med skillevegg
        kn=[((0,0),(5000,0)),((5000,0),(10000,570),'lv'),((10000,570),(10000,7000)),((10000,7000),(0,7000)),((0,7000),(0,0))]
        f1,_=await ring_nopc(kn); f2,_=await ring_nopc(kn+[((3000,0),(3000,7000),'lv')])
        ok(f1.get('corners')==5 and f2.get('corners')==5 and f1.get('m2')==f2.get('m2'), f"uten polygon-clipping: knekk på 6,5 grader mellom yv og lv gir gjæret hjørne: {f1}, {f2}")
        # kort yttervegg på skrå inne i hjørnet: hjørnet er helt
        for navn,dg in [('yv 150',((150,0),(0,150),'yv')),('lv 177',((177,0),(0,177),'lv'))]:
            f,_=await ring_nopc(H+[dg])
            ok(f.get('corners')==4 and f.get('m2')==51.56, f"uten polygon-clipping: skrå {navn} inne i hjørnet kutter ikke hjørnet: {f}")
        # innhakk smalere enn veggtykkelsen og dypere enn den: veggene fyller det, og hullet i ringmuren er helt
        for bb,dd in [(200,400),(240,1000)]:
            f,_=await ring_nopc(P([(0,0),(4000,0),(4000,dd),(4000+bb,dd),(4000+bb,0),(8000,0),(8000,6000),(0,6000)]))
            ok(f.get('corners')==4 and f.get('m2')==51.56 and f.get('inner')==[7850,5850], f"uten polygon-clipping: dypt smalt innhakk {bb}x{dd} gir rett ringmur med helt hull: {f}")
        # tak uten vegg valgt med hytte, uthus og levegg: tak over hytta (takknappen og klikk står i test_runde5.py)
        await fresh()
        A=[await WT(a,c) for a,c in H]; B=[await WT(a,c) for a,c in P([(9000,0),(12000,0),(12000,2500),(9000,2500)])]; await WT((8000,6000),(10500,6000))
        await R('addRoof',{'kind':'gable'}); m=await pg.evaluate('DNTTegn.model()')
        ok(sorted(m['roofs'][0]['walls'])==sorted(A), f"tak uten vegg valgt ligger over det største bygget: {len(m['roofs'][0]['walls'])} vegger")

        # kontrollrunde etter det (r13)
        # laftet sprang like langt som laftetykkelsen (150,2 mm) med laftehoder på 300 mm: bygget lukker, ved 0 og 45 grader
        for g in [0,45]:
            a_=math.radians(g); rr=lambda p: (round(math.cos(a_)*p[0]-math.sin(a_)*p[1],1),round(math.sin(a_)*p[0]+math.cos(a_)*p[1],1))
            d=150.2; ls=[((-300,0),(3300,0)),((3000,-300),(3000,d+300)),((2700,d),(6300,d)),((6000,d-300),(6000,4300)),((6300,4000),(-300,4000)),((0,4300),(0,-300))]
            f,_=await ring_nopc([(rr(a),rr(c)) for a,c in ls],'lv'); m=await pg.evaluate('DNTTegn.model()')
            ok(f.get('m2')==25.07 and f.get('corners')==6 and len(m['found'][-1]['walls'])==6, f"uten polygon-clipping: laftet sprang på 150,2 mm med laftehoder lukker bygget ({g} grader): {f}")
        # fremspring på 150 mm i huset, bod 250 mm fra gavlen og en kort vegg i fugen: to bygg, ringmuren ved klikk på boden går bare under boden
        hus=P([(0,0),(7000,0),(7000,5000),(4500,5000),(4500,5150),(2500,5150),(2500,5000),(0,5000)])
        bod=P([(-250,1000),(-250,4000),(-2750,4000),(-2750,1000)])
        f,ids=await ring_nopc(bod+hus+[((0,2500),(-250,2500))]); m=await pg.evaluate('DNTTegn.model()')
        ok(f.get('outer')==[2750,3250] and len(m['found'][-1]['walls'])==4, f"uten polygon-clipping: fremspring på 150 mm binder ikke boden til huset: {len(m['found'][-1]['walls'])} vegger, {f}")
        # kasse av korte vegger i et innerhjørne og rundt et ytterhjørne: kassen ligger på ringmuren
        L_=P([(0,0),(8000,0),(8000,3000),(4000,3000),(4000,6000),(0,6000)])
        f,_=await ring_nopc(L_+[((4250,3000),(4250,3250)),((4250,3250),(4000,3250))])
        ok(f.get('corners')==8 and f.get('m2') in (39.62,39.63), f"uten polygon-clipping: kasse på 250 mm i innerhjørnet av et L kommer med: {f}")
        f,_=await ring_nopc(P([(0,0),(6000,0),(6000,4000),(0,4000)])+[((6000,3900),(6100,3900)),((6100,3900),(6100,4100)),((6100,4100),(5900,4100)),((5900,4100),(5900,4000))])
        ok(f.get('corners')==8 and f.get('m2')==26.64, f"uten polygon-clipping: kasse rundt et ytterhjørne kommer med: {f}")
        # sprang med den korte veggen tegnet to ganger: trinnet går langs yttersiden
        f,_=await ring_nopc([((0,0),(6000,0)),((6000,0),(6000,2000)),((6000,2000),(6200,2000)),((6200,2000),(6200,4000)),((6200,4000),(0,4000)),((0,4000),(0,0)),((6200,2000),(6000,2000))])
        ok(f.get('corners')==6 and f.get('m2')==27.01, f"uten polygon-clipping: sprang med kort vegg tegnet to ganger: {f}")
        # innhakk akkurat like bredt som veggtykkelsen (250): ingen spalte, og hullet i ringmuren er helt
        f,_=await ring_nopc(P([(0,0),(6000,0),(6000,4000),(3250,4000),(3250,3000),(3000,3000),(3000,4000),(0,4000)]))
        ok(f.get('outer')==[6250,4250] and f.get('m2')==26.56 and f.get('inner')==[5850,3850], f"uten polygon-clipping: innhakk like bredt som veggtykkelsen gir ingen spalte: {f}")
        # laftebygg uten fotavtrykk (sprang og laftehoder, rotert) og et større hus: ringmur uten vegg går under huset
        await fresh()
        a_=math.radians(30); rr=lambda p: (round(math.cos(a_)*p[0]-math.sin(a_)*p[1],1),round(math.sin(a_)*p[0]+math.cos(a_)*p[1],1))
        for a,c in [((-200,0),(3200,0)),((3000,-200),(3000,300)),((2800,100),(6200,100)),((6000,-100),(6000,4200)),((6200,4000),(-200,4000)),((0,4200),(0,-200))]: await WT(rr(a),rr(c),'lv')
        for a,c in P([(12000,0),(19000,0),(19000,5000),(12000,5000)]): await WT(a,c)
        f=await pg.evaluate('([c,a])=>{try{return DNTTegn.foundation(DNTTegn.run(c,a))}catch(e){return "FEIL "+e.message}}',['addFound',{'kind':'ring'}])
        ok(isinstance(f,dict) and f.get('outer')==[7250,5250], f"bygg uten fotavtrykk vinner ikke over et større hus: {f}")
        # to bygg: ringmur uten vegg i API-et sier at de andre byggene får det ved klikk på en vegg
        await fresh()
        for a,c in P([(0,0),(8000,0),(8000,6000),(0,6000)])+P([(12000,0),(16000,0),(16000,3000),(12000,3000)]): await WT(a,c)
        await pg.evaluate("DNTTegn.run('addFound',{kind:'ring'})"); await neste_bilde(pg); ts=await toast()
        ok('det største av 2 bygg' in ts and 'Klikk på en vegg i et annet bygg' in ts, f"ringmur uten vegg med to bygg: {ts}")
        if errs: ok(False, f'ingen sidefeil: {errs}')
        await b.close()

asyncio.run(main())
