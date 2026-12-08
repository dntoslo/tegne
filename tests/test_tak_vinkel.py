"""Tak i vinkel, fase 1 (8. desember 2026): fløyer med mønelinje (ridge) som skjæres mot hverandre.
L-hus med like og ulike bredder, T, U, pulttak og flatt tak mot saltak, rotert hus, vegger under fløyene, etasjer, angre, IFC,
en stikkprøve på at flatene ikke overlapper, og verktøyet Mønelinje med mus og tastatur (klikk, skrevet lengde, piltast, Tab,
Backspace, Esc, Ctrl+Z, klikk på raftet, Enter). Tak uten ridge kontrolleres mot referansen i test_tak_regresjon.py."""
import asyncio, math, os, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
T27=math.tan(27*math.pi/180)
# L-hus: ytterflatene 0..12000 x 0..6000 (hovedhus) og 6000..12000 x 6000..12000 (fløy), vegger 250 mm
L_PTS=[(125,125),(11875,125),(11875,11875),(6125,11875),(6125,5875),(125,5875)]
OV={'eave':400,'g1':400,'g2':400}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(**launch_args()); pg=await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        RF=lambda i: pg.evaluate('i=>DNTTegn.roof(i)',i)
        async def Rerr(c,a): return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        key=pg.keyboard.press
        async def clk(x,y,n=1):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=2); await pg.mouse.click(s['x'],s['y'],click_count=n); await pg.wait_for_timeout(80)
        async def mv(x,y):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=2); await pg.wait_for_timeout(40)
        async def fresh():
            await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})"); await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
            await key('Escape'); await key('v'); await key(' ')
        async def ring(P,lvl=None,h=2400):
            ids=[]
            for i in range(len(P)):
                a=P[i]; c=P[(i+1)%len(P)]; x={'a':{'x':a[0],'y':a[1]},'b':{'x':c[0],'y':c[1]},'type':'yv','height':h}
                if lvl: x['lvl']=lvl
                ids.append(await R('addWall',x))
            return ids
        async def wing(a,b,kind='gable',**k):
            x={'ridge':{'a':{'x':a[0],'y':a[1]},'b':{'x':b[0],'y':b[1]}},'kind':kind,'pitch':27,'over':OV}; x.update(k)
            return await R('addRoof',x)
        def lines(info,t): return [l for l in info['lines'] if l['t']==t]
        def near(a,b,tol=1.5): return abs(a-b)<=tol
        async def fit():
            await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(100)
        def pt_in(p,poly):
            x,y=p; c=False
            for i in range(len(poly)):
                x1,y1=poly[i][0],poly[i][1]; x2,y2=poly[(i+1)%len(poly)][0],poly[(i+1)%len(poly)][1]
                if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
            return c
        def in_face(p,f): return pt_in(p,f['pts3d']) and not any(pt_in(p,h) for h in f['holes'])
        def zf(p,f):
            # planet gjennom tre punkter i flaten
            P=f['pts3d']; a=P[0]
            for i in range(1,len(P)-1):
                b_=P[i]; c=P[i+1]; ux,uy,uz=b_[0]-a[0],b_[1]-a[1],b_[2]-a[2]; vx,vy,vz=c[0]-a[0],c[1]-a[1],c[2]-a[2]
                nx,ny,nz=uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx
                if abs(nz)>1e-6: return a[2]-(nx*(p[0]-a[0])+ny*(p[1]-a[1]))/nz
            return None

        # ================= L-hus, like bredder =================
        await fresh(); L=await ring(L_PTS)
        r1=await wing((125,3000),(11875,3000)); r2=await wing((9000,11875),(9000,3000))
        A=await RF(r1); B=await RF(r2); m=await Mo()
        ok(A['at']=={'a':'vegg','b':'vegg'} and B['at']=={'a':'vegg','b':'inne'} and A['ends']=={'a':'gavl','b':'gavl'} and B['ends']=={'a':'gavl','b':'inne'}, f"L: endene {A['at']} {B['at']} {A['ends']} {B['ends']}")
        ok(A['frame']['W']==6000 and B['frame']['W']==6000 and near(A['frame']['top'],B['frame']['top']), f"L: bredde og mønehøyde {A['frame']} {B['frame']}")
        ok(B['frame']['ridge']['b']['y']==3000, f"L: fløyens møne forlenget til hovedmønet {B['frame']['ridge']}")
        K=lines(A,'kil'); KB=lines(B,'kil')
        ok(len(K)==2 and len(KB)==2 and all(near(k['len'],3400*math.sqrt(2)) for k in K), f"L: to kilrenner på (3000 + 400) x rot 2 {[k['len'] for k in K]}")
        ok(all(abs(abs(k['a']['x']-k['b']['x'])-abs(k['a']['y']-k['b']['y']))<2 for k in K), 'L: kilrennene går i 45 grader i plan')
        ok(any(near(k['a']['x'],9000) and near(k['a']['y'],3000) or near(k['b']['x'],9000) and near(k['b']['y'],3000) for k in K), 'L: kilrennene møtes i mønet (9000, 3000)')
        rn=[l for l in lines(A,'raft') if near(l['a']['y'],6400) and near(l['b']['y'],6400)]
        ok(len(rn)==1 and max(rn[0]['a']['x'],rn[0]['b']['x'])<=5601, f"L: raftet på nordsiden av hovedtaket er brutt ved fløyen {[(l['a']['x'],l['b']['x']) for l in rn]}")
        ok(not A['notes'] and all(n['code']=='inne' for n in B['notes']), f"L: ingen meldinger {A['notes']} {B['notes']}")
        # vegger: hovedhusets nordvegg vest for fløyen er raftvegg, østveggen er gavl opp under mønet
        # (oversiden av en raftvegg følger takets underside: 2400 + 125 x tan 27 på senterlinjen)
        zN=await pg.evaluate('id=>DNTTegn._wallTop(id)',L[4]); zE=await pg.evaluate('id=>DNTTegn._wallTop(id)',L[1]); zWw=await pg.evaluate('id=>DNTTegn._wallTop(id)',L[3]); EV=2400+125*T27
        zE9=await pg.evaluate('id=>DNTTegn._wallTop(id,9000)',L[1])
        ok(near(zN,EV) and near(zWw,EV), f'L: raftveggene står i raftehøyde {zN} {zWw}')
        ok(zE>3800 and near(zE9,EV), f'L: østveggen er gavl under hovedtaket og raftvegg under fløyen {zE} {zE9}')
        zG=await pg.evaluate('id=>DNTTegn._wallTop(id)',L[2])
        ok(zG>3800, f'L: gavlveggen på fløyen går opp under mønet {zG}')
        # stikkprøve: flatene overlapper ikke, og z er sammenhengende over kilrenna
        F=A['faces']+B['faces']; over=0; n=0
        for i in range(-300,12301,250):
            for j in range(-300,12301,250):
                c=[f for f in F if in_face((i+7,j+3),f)]
                if len(c)>1: over+=1
                if c: n+=1
        ok(over==0 and n>1500, f'L: ingen punkter ligger i to flater ({over} av {n})')
        k=K[0]; mx=(k['a']['x']+k['b']['x'])/2; my=(k['a']['y']+k['b']['y'])/2; dx=k['b']['x']-k['a']['x']; dy=k['b']['y']-k['a']['y']; ln=math.hypot(dx,dy); nx,ny=-dy/ln,dx/ln
        p1=(mx+nx*30,my+ny*30); p2=(mx-nx*30,my-ny*30); f1=[f for f in F if in_face(p1,f)]; f2=[f for f in F if in_face(p2,f)]
        ok(f1 and f2 and abs(zf(p1,f1[0])-zf(p2,f2[0]))<40, f'L: taket henger sammen over kilrenna {f1 and zf(p1,f1[0])} {f2 and zf(p2,f2[0])}')
        ok(near(A['area']+B['area'],sum(f['area'] for f in F),0.05), 'L: takflaten er summen av flatene')
        # IFC
        ifc=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'tak_vinkel_L.ifc'),'w',encoding='utf-8').write(ifc)
        # angre: ingen tomme angresteg, og angre tar bort fløyen
        h0=await pg.evaluate('DNTTegn.redo()'); await R('updateRoof',{'id':r2,'pitch':27}); h1=await pg.evaluate('DNTTegn.redo()')
        ok(h0==h1, f'lik takvinkel gir ikke et tomt angresteg {h0} {h1}')
        await pg.evaluate('DNTTegn.undo()'); m=await Mo()
        ok(len(m['roofs'])==1 and m['roofs'][0]['id']==r1, f'angre tar bort fløyen: {[r["id"] for r in m["roofs"]]}')
        await pg.evaluate('DNTTegn.redo()'); m=await Mo(); ok(len(m['roofs'])==2, 'gjør om gir fløyen tilbake')
        # flytt veggen: mønet følger midtpunktet (ref wm)
        rr=[r for r in m['roofs'] if r['id']==r2][0]
        ok(rr['ridge']['a'].get('ref',{}).get('wm')==L[2], f"fløyen er festet til midtpunktet av gavlveggen {rr['ridge']['a']}")
        # slett veggen fløyen tar bredden fra: bredden beholdes
        await R('delete',{'id':L[3]}); B2=await RF(r2); note=await pg.evaluate('DNTTegn.note()')
        ok(near(B2['frame']['W'],6000) and 'beholdt' in (note or ''), f"sletting av veggen beholder bredden {B2['frame']['W']} {note}")
        await pg.evaluate('DNTTegn.undo()')
        # U og klikk på vegg på et hus som ikke er rektangulært gir melding
        await pg.evaluate('DNTTegn.undo()'); await pg.evaluate('DNTTegn.undo()'); m=await Mo(); ok(not m['roofs'], 'tilbake til huset uten tak')
        await fit(); await key('r'); await key('u'); t=await toast()
        ok('ikke rektangulært' in t, f'U på L-hus: {t}')
        await pg.evaluate('DNTTegn.undo()'); await key('Escape'); await key('Escape')

        # ================= fløy som er smalere (lavere møne) =================
        await fresh(); await ring([(125,125),(11875,125),(11875,11875),(8125,11875),(8125,5875),(125,5875)])
        r1=await wing((125,3000),(11875,3000)); r2=await wing((10000,11875),(10000,3000))
        A=await RF(r1); B=await RF(r2)
        ok(B['frame']['W']==4000 and near(A['frame']['top']-B['frame']['top'],1000*T27,1), f"smal fløy: mønet er {A['frame']['top']-B['frame']['top']:.1f} lavere (1000 x tan 27)")
        mb=lines(B,'mone'); ymin=min(min(l['a']['y'],l['b']['y']) for l in mb)
        ok(len(mb)==1 and near(ymin,4000,2), f'smal fløy: mønet ender der det treffer hovedtaket (y = 4000) {ymin}')
        K=lines(A,'kil'); ok(len(K)==2 and all(near(k['len'],(2000+400)*math.sqrt(2),2) for k in K), f"smal fløy: kilrenner {[k['len'] for k in K]}")

        # ================= T-hus =================
        await fresh(); await ring([(125,125),(11875,125),(11875,5875),(8875,5875),(8875,11875),(3125,11875),(3125,5875),(125,5875)])
        r1=await wing((125,3000),(11875,3000)); r2=await wing((6000,11875),(6000,3000))
        A=await RF(r1); B=await RF(r2); rn=[l for l in lines(A,'raft') if near(l['a']['y'],6400)]
        ok(len(lines(A,'kil'))==2 and len(lines(B,'kil'))==2 and len(rn)==2, f"T: to kilrenner og raftet brutt i to {len(lines(A,'kil'))} {len(rn)}")

        # ================= U-hus =================
        await fresh(); await ring([(125,125),(13875,125),(13875,9875),(10125,9875),(10125,5875),(3875,5875),(3875,9875),(125,9875)])
        r1=await wing((125,3000),(13875,3000)); r2=await wing((2000,9875),(2000,3000)); r3=await wing((12000,9875),(12000,3000))
        I=[await RF(x) for x in (r1,r2,r3)]
        ok(len(set(tuple(x['group']) for x in I))==1 and all(x['cut'] for x in I), f"U: tre fløyer i samme gruppe {[x['group'] for x in I]}")
        ok(len(lines(I[0],'kil'))==4 and I[1]['ends']['b']=='inne' and I[2]['ends']['b']=='inne', f"U: fire kilrenner på hovedtaket {len(lines(I[0],'kil'))}")
        ok(not any(n['code']=='kontroll' for x in I for n in x['notes']), 'U: skjæringen er kontrollert uten feil')
        ifcU=await pg.evaluate('DNTTegn.toIFC()'); open(os.path.join(OUT,'tak_vinkel_U.ifc'),'w',encoding='utf-8').write(ifcU)

        # ================= pulttak og flatt tak mot saltak =================
        for kind in ('shed','flat'):
            await fresh(); await ring(L_PTS)
            r1=await wing((125,3000),(11875,3000)); r2=await wing((9000,11875),(9000,3000),kind=kind)
            A=await RF(r1); B=await RF(r2)
            ok(A['cut'] and B['area']>10 and not any(n['code']=='kontroll' for x in (A,B) for n in x['notes']), f"{kind} mot saltak: skåret uten feil ({B['area']} m2, {B['notes']})")
            sh=await pg.evaluate('DNTTegn.toIFC().length>1000'); ok(sh, f'{kind}: IFC lages')

        # ================= rotert 37 grader =================
        await fresh(); c,s_=math.cos(37*math.pi/180),math.sin(37*math.pi/180); rot=lambda x,y:(round(x*c-y*s_,1),round(x*s_+y*c,1))
        await ring([rot(*q) for q in L_PTS])
        r1=await wing(rot(125,3000),rot(11875,3000)); r2=await wing(rot(9000,11875),rot(9000,3000))
        A=await RF(r1); B=await RF(r2); K=lines(A,'kil')
        ok(len(K)==2 and all(near(k['len'],3400*math.sqrt(2),3) for k in K) and B['ends']['b']=='inne', f"rotert 37 grader: samme kilrenner {[k['len'] for k in K]} {B['ends']}")

        # ================= etasjer =================
        await fresh(); L1=await ring(L_PTS); l2=await R('addLevel',{'name':'2. etasje','z':2600,'copyWalls':1,'slab':0})
        lv=await pg.evaluate('DNTTegn.levels()'); l2=lv[1]['id']
        r1=await wing((125,3000),(11875,3000),lvl=l2); r2=await wing((9000,11875),(9000,3000),lvl=l2)
        A=await RF(r1); B=await RF(r2)
        ok(A['lvl']==l2 and B['lvl']==l2 and B['ends']['b']=='inne' and near(A['frame']['top'],4209.2+2600,1), f"L i 2. etasje: {A['lvl']} {A['frame']['top']}")
        await R('updateLevel',{'id':l2,'z':3000}); A=await RF(r1); B=await RF(r2)
        ok(near(A['frame']['top'],4209.2+3000,1) and near(B['frame']['top'],A['frame']['top']), f"ny etasjehøyde løfter fløyene {A['frame']['top']} {B['frame']['top']}")
        await R('deleteLevel',{'id':l2}); m=await Mo(); A=await RF(r1) if any(r['id']==r1 for r in m['roofs']) else None
        ok(A is not None and near(A['frame']['top'],4209.2,1), f"sletting av etasjen flytter fløyene ned {A and A['frame']['top']} {[r.get('lvl') for r in m['roofs']]}")

        # ================= verktøyet Mønelinje med mus og tastatur =================
        await fresh(); L=await ring(L_PTS)
        await R('addText',{'x':16000,'y':-3000,'s':'.','h':100}); await R('addText',{'x':-9000,'y':14000,'s':'.','h':100}); await fit()
        await key('r'); await key('s'); await key('s')
        on=await pg.evaluate("document.querySelector('#tools [data-k=\"roof:ridge\"]').classList.contains('on')")
        ok(on and 'mønelinje' in (await toast()), f'S to ganger i takverktøyet: tegn mønelinje {await toast()}')
        await key('s'); on=await pg.evaluate("document.querySelector('#tools [data-k=\"roof:ridge\"]').classList.contains('on')"); ok(not on, 'S igjen: mønet langs')
        await pg.click('#tools [data-k="roof:ridge"]'); await pg.wait_for_timeout(50)
        # første punkt på midtpunktet av vestveggen, så piltast og skrevet lengde
        await clk(125,3000); busy=await pg.evaluate('DNTTegn.busy()'); ok(busy=='tegner mønelinje', f'busy under mønelinjen: {busy}')
        await mv(6000,3100); await key('ArrowRight'); await pg.keyboard.type('11750'); await key('Enter'); m=await Mo()
        ok(len(m['roofs'])==1 and m['roofs'][0]['ridge']['b']['x']==11875 and m['roofs'][0]['ridge']['a'].get('ref',{}).get('wm')==L[5], f"skrevet lengde med piltast lager hovedtaket {m['roofs'] and m['roofs'][0]['ridge']}")
        # Backspace, Esc og Ctrl+Z avbryter bare punktene
        await clk(9000,11875); await key('Backspace'); busy=await pg.evaluate('DNTTegn.busy()'); ok(busy=='', 'Backspace tar bort punktet')
        await clk(9000,11875); await key('Control+z'); m=await Mo(); busy=await pg.evaluate('DNTTegn.busy()')
        ok(busy=='' and len(m['roofs'])==1, 'Ctrl+Z midt i mønelinjen avbryter bare den')
        await clk(9000,11875); await key('Escape'); tl=await pg.evaluate("document.querySelector('#tools [data-t=\"roof\"]').classList.contains('on')")
        ok(await pg.evaluate('DNTTegn.busy()')=='' and tl, 'Esc avbryter punktene, verktøyet står')
        # fløyen: klikk på midtpunktet av gavlveggen og på hovedmønet, lages med en gang (vegger på begge sider)
        await clk(9000,11875); await clk(9000,3000); m=await Mo()
        w2=[r for r in m['roofs'] if r['id']!=m['roofs'][0]['id']]
        ok(len(w2)==1 and w2[0]['ridge']['b']['y']==3000 and w2[0]['ridge']['a'].get('ref',{}).get('wm')==L[2], f"to klikk lager fløyen {w2 and w2[0]['ridge']}")
        I=await RF(w2[0]['id']); ok(len(lines(I,'kil'))==2, 'fløyen fra verktøyet har to kilrenner')
        # ark uten vegger: tredje klikk på raftet gir bredden, Tab bytter taktype midt i
        await clk(-3000,9000); await clk(-3000,3000); t=await toast(); ok('raftet' in t, f'uten vegger ber verktøyet om raftet: {t}')
        await key('Tab'); await key('Tab'); await key('Tab'); busy=await pg.evaluate('DNTTegn.busy()'); ok(busy=='tegner mønelinje', 'Tab bytter taktype og beholder punktene')
        await clk(-4500,6000); m=await Mo(); w3=m['roofs'][-1]
        ok(len(m['roofs'])==3 and w3.get('w')==3000, f"tredje klikk på raftet gir bredden {w3.get('w')}")
        # Enter etter to punkter: bredde fra veggene (her ingen, standard 4000 med melding)
        await clk(-8000,9000); await clk(-8000,12000); await key('Enter'); m=await Mo()
        ok(len(m['roofs'])==4, f'Enter etter to punkter lager fløyen {len(m["roofs"])}')
        # bytte av visning forkaster punktene
        await clk(-6000,13000); await key('v'); busy=await pg.evaluate('DNTTegn.busy()'); t=await toast()
        ok(busy=='' and 'forkastet' in t, f'bytte av visning forkaster mønelinjen: {t}')
        # panelet for en fløy
        await key('r'); await key(' '); await pg.evaluate(f"DNTTegn.select(['{w2[0]['id']}'])"); await pg.wait_for_timeout(100)
        txt=await pg.evaluate("document.querySelector('#props').textContent")
        ok('fløyer' in txt and 'Drei mønet' not in txt, f"panelet viser fløyen: {' '.join(txt.split())[:160]}")

        # ================= funn fra kontrollen 8. desember 2026 =================
        FOOT=[(0,0),(12000,0),(12000,12000),(6000,12000),(6000,6000),(0,6000)]
        def cover(F,poly,step=100,box=None):
            # punkter inne i poly (ytterflaten av veggene) som ikke ligger i noen flate, eller i flere
            xs=[p[0] for p in poly]; ys=[p[1] for p in poly]; x0,x1,y0,y1=box or (min(xs),max(xs),min(ys),max(ys)); hole=[]; dbl=[]
            x=x0+step/2+0.37
            while x<x1:
                y=y0+step/2+0.29
                while y<y1:
                    if pt_in((x,y),poly):
                        c=sum(1 for f in F if in_face((x,y),f))
                        if c==0: hole.append((round(x),round(y)))
                        if c>1: dbl.append((round(x),round(y)))
                    y+=step
                x+=step
            return hole,dbl
        # F1: litt høyere fløy (tykkere, brattere eller høyere raft) ender ved hovedmønet, ikke tvers gjennom hovedhuset
        for v in ({'thick':260},{'pitch':28},{'eaveH':2450},{'thick':400}):
            await fresh(); await ring(L_PTS); r1=await wing((125,3000),(11875,3000)); r2=await wing((9000,11875),(9000,3000),**v)
            A=await RF(r1); B=await RF(r2); F=A['faces']+B['faces']; h,d=cover(F,FOOT,150)
            ok(near(B['frame']['L'],9000) and near(B['frame']['ridge']['b']['y'],3000) and A['area']>80 and not h and not d,
               f"fløy {v}: ender ved hovedmønet (L {B['frame']['L']}, hovedtak {A['area']} m2), hull {h[:3]}, dobbelt {d[:3]}")
        # F16: en bod inntil gavlen (lavere tak) får sitt eget tak, og gavlen på hovedtaket står mot veggen
        await fresh(); await ring([(125,125),(11875,125),(11875,5875),(125,5875)]); await ring([(11875,1125),(15875,1125),(15875,4875),(11875,4875)],h=2200)
        rh=await R('addRoof',{'kind':'gable','pitch':27,'ridge':{'a':{'x':125,'y':3000},'b':{'x':11875,'y':3000}}})
        rb=await R('addRoof',{'kind':'gable','pitch':27,'ridge':{'a':{'x':15875,'y':3000},'b':{'x':11875,'y':3000}}})
        A=await RF(rh); B=await RF(rb)
        ok(near(A['frame']['ridge']['b']['x'],12000) and A['at']=={'a':'vegg','b':'vegg'} and B['area']>20, f"bod inntil gavlen: hovedtaket {A['frame']['ridge']} {A['at']}, boden {B['area']} m2")
        # F3: tykkere fløy med slakere vinkel gir ikke hull i innerhjørnet
        for nm,P,rr,kw in (('L',L_PTS,((125,3000),(11875,3000),(9000,11875),(9000,3000)),{'pitch':20,'thick':400}),
                           ('smalt L',[(125,125),(11875,125),(11875,11875),(8125,11875),(8125,5875),(125,5875)],((125,3000),(11875,3000),(10000,11875),(10000,3000)),{'thick':400})):
            await fresh(); await ring(P); r1=await R('addRoof',{'kind':'gable','pitch':27,'ridge':{'a':{'x':rr[0][0],'y':rr[0][1]},'b':{'x':rr[1][0],'y':rr[1][1]}}})
            x=dict(kw); x.update({'kind':'gable','ridge':{'a':{'x':rr[2][0],'y':rr[2][1]},'b':{'x':rr[3][0],'y':rr[3][1]}}}); x.setdefault('pitch',27); r2=await R('addRoof',x)
            A=await RF(r1); B=await RF(r2)
            foot=[(0,0),(12000,0),(12000,12000),(P[3][0]-125,12000),(P[3][0]-125,6000),(0,6000)]
            h,d=cover(A['faces']+B['faces'],foot,50,(P[3][0]-700,P[3][0]+700,5300,6700)); h2,d2=cover(A['faces']+B['faces'],foot,200)
            ok(not h and not d and not h2 and not d2, f"{nm} med tykkere fløy: ingen hull i innerhjørnet {h[:3]} {h2[:3]}, dobbelt {d[:3]} {d2[:3]}")
        # F2 og F21: dreid hus, både tegnet dreid og dreid med Roter: ingen flater uten areal, hele kilrenner, ingen ekstra raft
        async def clean(A,B,msg):
            K=lines(A,'kil'); KB=lines(B,'kil'); rB=lines(B,'raft')
            ok(all(f['plan']>=0.5 for f in A['faces']+B['faces']) and len(K)==2 and len(KB)==2 and all(near(k['len'],3400*math.sqrt(2),3) for k in K+KB)
               and len(rB)==2 and not lines(B,'kant') and not lines(A,'kant'), f"{msg}: flater {[f['plan'] for f in A['faces']+B['faces']]}, kil {[k['len'] for k in K+KB]}, raft {[l['len'] for l in rB]}")
        for deg in (10,30,37,53):
            await fresh(); c,s_=math.cos(deg*math.pi/180),math.sin(deg*math.pi/180); rot=lambda x,y:(round(x*c-y*s_,1),round(x*s_+y*c,1))
            await ring([rot(*q) for q in L_PTS]); r1=await wing(rot(125,3000),rot(11875,3000)); r2=await wing(rot(9000,11875),rot(9000,3000))
            await clean(await RF(r1),await RF(r2),f'tegnet dreid {deg} grader')
        await fresh(); L=await ring(L_PTS); r1=await wing((125,3000),(11875,3000)); r2=await wing((9000,11875),(9000,3000))
        await R('rotateSelection',{'ids':L,'angle':37,'pivot':{'x':0,'y':0}}); await clean(await RF(r1),await RF(r2),'dreid 37 grader med Roter')
        # F19: hovedmønet blir ikke skjevt når en vegg flyttes (bare den ene enden er festet til et veggmidtpunkt)
        await fresh(); L=await ring(L_PTS); r1=await wing((125,3000),(11875,3000)); r2=await wing((9000,11875),(9000,3000))
        await R('moveWall',{'id':L[0],'dx':0,'dy':-1000}); A=await RF(r1); rd=A['frame']['ridge']
        ok(near(rd['a']['y'],rd['b']['y'],0.2) and near(rd['a']['y'],2500,0.2) and near(A['frame']['W'],7000), f"flyttet sørvegg: mønet går langs veggene midt i huset {rd} {A['frame']['W']}")
        # F24: slettes alle veggene, beholder fløyene lengden (gavlen står der den var)
        await pg.evaluate('DNTTegn.undo()'); await R('delete',{'ids':L}); A=await RF(r1); B=await RF(r2)
        ok(near(A['frame']['L'],12000) and near(B['frame']['L'],9000) and len(A['faces'])==3 and len(B['faces'])==2, f"uten vegger: lengdene {A['frame']['L']} {B['frame']['L']}, flater {len(A['faces'])} {len(B['faces'])}")
        # F4 og F18: ny etasje over flytter fløyene opp og fester mønet til de kopierte veggene
        await fresh(); L=await ring(L_PTS); r1=await wing((125,3000),(11875,3000)); r2=await wing((9000,11875),(9000,3000))
        await R('addLevel',{'copyWalls':1,'slab':1}); m=await Mo(); l2=(await pg.evaluate('DNTTegn.levels()'))[1]['id']; w2={w['id'] for w in m['walls'] if w['lvl']==l2}
        refs=[r['ridge'][e]['ref'].get('wm') or r['ridge'][e]['ref'].get('wl') for r in m['roofs'] for e in ('a','b') if r['ridge'][e].get('ref')]
        ok(refs and all(x in w2 for x in refs) and all(r['lvl']==l2 for r in m['roofs']), f'ny etasje: mønet er festet til veggene i 2. etasje {refs}')
        g2=[w for w in m['walls'] if w['lvl']==l2 and near(w['a']['y'],11875) and near(w['b']['y'],11875)][0]
        await R('moveSelection',{'ids':[g2['id']],'dx':0,'dy':1000}); B=await RF(r2); ok(near(B['frame']['L'],10000) and B['at']['a']=='vegg', f"gavlveggen i 2. etasje flyttes: fløyen følger {B['frame']['L']} {B['at']}")
        await pg.evaluate('DNTTegn.undo()'); await R('moveSelection',{'ids':[L[2]],'dx':0,'dy':1000}); B=await RF(r2)
        ok(near(B['frame']['L'],9000), f"gavlveggen i 1. etasje flyttes: fløyen i 2. etasje står i ro {B['frame']['L']}")
        # F23: sletting av etasjen med en fløy gir ikke meldingen om bredden
        await fresh(); await ring([(125,125),(11875,125),(11875,5875),(125,5875)]); l2=await R('addLevel',{'copyWalls':0,'slab':0})
        await ring([(20125,125),(27875,125),(27875,5875),(20125,5875)],lvl=l2); await R('addRoof',{'kind':'gable','lvl':l2,'ridge':{'a':{'x':20125,'y':3000},'b':{'x':27875,'y':3000}}})
        await R('deleteLevel',{'id':l2}); nt=await pg.evaluate('DNTTegn.note()'); ok('beholdt' not in nt and 'slettet med etasjen' in nt, f'sletting av etasjen: {nt}')
        # F17: et vanlig tak i samme gruppe som en fløy dreies (bufferen nullstilles)
        await fresh(); await ring([(125,125),(11875,125),(11875,5875),(125,5875)]); await R('addRoof',{'kind':'gable','pitch':27,'ridge':{'a':{'x':125,'y':3000},'b':{'x':11875,'y':3000}}})
        bw=await ring([(3125,6125),(8875,6125),(8875,9875),(3125,9875)],h=2200); bt=await R('addRoof',{'walls':bw,'kind':'gable','pitch':35})
        f0=(await RF(bt))['lines']; await R('updateRoof',{'id':bt,'turn':True}); f1=(await RF(bt))['lines']
        ok(f0!=f1 and [l for l in f1 if l['t']=='mone' and near(l['a']['x'],l['b']['x'])], 'vanlig tak ved en fløy: dreid møne gir nye flater')
        # F20: overkanten av en vegg mellom to vanlige tak endres ikke av en fløy et annet sted
        await fresh(); A4=await ring([(0,0),(6000,0),(6000,5000),(0,5000)],h=2200)
        B3=[await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':b[0],'y':b[1]},'type':'yv','height':2200}) for a,b in (((6000,0),(10000,0)),((10000,0),(10000,5000)),((10000,5000),(6000,5000)))]
        await R('addRoof',{'walls':A4,'kind':'gable','pitch':30,'ridge':'short'}); await R('addRoof',{'walls':B3+[A4[1]],'kind':'gable','pitch':35,'ridge':'short'})
        zz=lambda: pg.evaluate('id=>[500,1500,2500,3500,4500].map(s=>Math.round(DNTTegn._wallTop(id,s)*10)/10)',A4[1]); z0=await zz()
        l2=await R('addLevel',{'copyWalls':0,'slab':0}); await ring([(30125,125),(39875,125),(39875,5875),(30125,5875)],lvl=l2)
        await R('addRoof',{'kind':'gable','lvl':l2,'ridge':{'a':{'x':30125,'y':3000},'b':{'x':39875,'y':3000}}}); z1=await zz()
        ok(z0==z1, f'felles vegg mellom to vanlige tak er uendret med en fløy i en annen etasje {z0} {z1}')
        # F22: fil med ufullstendig mønelinje lastes uten feil
        e=await pg.evaluate("()=>{try{DNTTegn.load({name:'x',walls:[{id:'w1',a:{x:0,y:0},b:{x:6000,y:0},type:'yv',height:2400}],roofs:[{id:'r1',kind:'gable',pitch:27,thick:250,ridge:{a:{x:0,y:3000}}},{id:'r2',kind:'gable',pitch:27,thick:250,ridge:{a:{x:0,y:3000},b:{x:null,y:0}}}]});return null}catch(e){return e.message}}")
        ok(e is None and not (await Mo())['roofs'], f'ufullstendig mønelinje i fil: {e}')
        # F10 og F14: samme mønelinje to ganger gir ikke duplikat, og meldingene har ett punktum
        await fresh(); await ring(L_PTS); await wing((125,3000),(11875,3000)); e=await Rerr('addRoof',{'kind':'gable','ridge':{'a':{'x':11875,'y':3000},'b':{'x':125,'y':3000}}})
        ok(e and 'finnes alt' in e and len((await Mo())['roofs'])==1, f'samme mønelinje i API-et: {e}')
        await R('addRoof',{'kind':'gable','ridge':{'a':{'x':-9000,'y':0},'b':{'x':-4000,'y':0}}}); nt=await pg.evaluate('DNTTegn.note()')
        ok(nt and '..' not in nt, f'meldingen har ett punktum: {nt}')
        # F5: IFC, F6: kilrennene i planen på arket (én gang), F7: kilrennene på fasadene (én gang)
        await fresh(); await ring(L_PTS); r1=await wing((125,3000),(11875,3000)); r2=await wing((9000,11875),(9000,3000))
        open(os.path.join(OUT,'tak_vinkel_L.ifc'),'w',encoding='utf-8').write(await pg.evaluate('DNTTegn.toIFC()'))
        dxf=(await pg.evaluate('DNTTegn.planDXF()')).split('\n'); kl=[]
        for i in range(len(dxf)-1):
            if dxf[i].strip()=='LINE' and dxf[i+1].strip()=='8' and dxf[i+2].strip()=='TYNN':
                g={dxf[j].strip():float(dxf[j+1]) for j in range(i+3,i+15,2) if dxf[j].strip() in ('10','20','11','21')}
                L_=math.hypot(g['11']-g['10'],g['21']-g['20'])
                if abs(L_-3400*math.sqrt(2))<5: kl.append(L_)
        ok(len(kl)==2, f'planen på arket viser de to kilrennene én gang hver {kl}')
        # kilrenna går fra raftet (2476,8 over gulvet) til mønet (4209,2)
        hl=await pg.evaluate('DNTTegn._geo().hlr'); kv={k:[x for x in v if '2476.8' in x and '4209.2' in x] for k,v in hl.items()}
        ok(all(len(x)==len(set(x)) for x in kv.values()) and kv['N'], f'fasadene: kilrennene er tegnet én gang {kv}')
        # F8, F9, F11, F12, F13, F15: verktøyet Mønelinje
        async def ridge_on():
            if not await pg.evaluate("document.querySelector('#tools [data-k=\"roof:ridge\"]').classList.contains('on')"):
                await pg.click('#tools [data-k="roof:ridge"]'); await pg.wait_for_timeout(50)
        await fresh(); L=await ring(L_PTS); await fit(); await key('r'); await ridge_on()
        await clk(125,3000); await clk(11875,3000); m=await Mo(); sel=await pg.evaluate('DNTTegn.selection()')
        await clk(9000,11875); await key('Delete'); m2=await Mo()
        ok(len(m2['roofs'])==1 and await pg.evaluate('DNTTegn.busy()')=='tegner mønelinje', f'Delete midt i en mønelinje sletter ikke fløyen som er valgt {len(m2["roofs"])} {sel}')
        await mv(9000,6000); await key('Escape'); hud=await pg.evaluate("document.querySelector('#hud').textContent")
        ok('bredde' not in hud, f'Esc tar bort utkastet straks: {hud[:80]}')
        await clk(125,3000); await clk(11875,3000); m=await Mo(); t=await toast()
        ok(len(m['roofs'])==1 and 'finnes fra før' in t, f'samme mønelinje med verktøyet velger fløyen som finnes: {len(m["roofs"])} {t}')
        await clk(3000,9000); await key('PageUp'); ok(await pg.evaluate('DNTTegn.busy()')=='tegner mønelinje', 'PgUp i øverste etasje beholder mønelinjen')
        await key(' '); t=await toast(); ok(await pg.evaluate('DNTTegn.busy()')=='' and 'forkastet' in t, f'mellomrom forkaster mønelinjen med melding: {t}')
        await fresh(); await ring(L_PTS); await fit(); await key('r'); await ridge_on()
        await pg.evaluate("DNTTegn.snap({midt:0})"); await clk(125,3040); await clk(11875,3040); await key('Enter'); m=await Mo(); w=m['roofs'][-1]
        ok(len(m['roofs'])==1 and not w['ridge']['a'].get('ref',{}).get('wm') and not w['ridge']['b'].get('ref',{}).get('wm') and near(w['ridge']['a']['y'],3040,10), f"uten festing til midtpunkt festes ikke punktet til midtpunktet av veggen (men følger gavlveggen, ref wl) {w['ridge']}")
        await pg.evaluate("DNTTegn.snap({midt:1})"); await pg.evaluate('DNTTegn.undo()')
        # S på en valgt fløy med pulttak snur høy side fram og tilbake
        await clk(2000,11000); await clk(2000,7000); await clk(3000,9000); m=await Mo(); sid=m['roofs'][-1]['id']
        await R('updateRoof',{'id':sid,'kind':'shed'}); await key(' '); await pg.evaluate(f"DNTTegn.select(['{sid}'])"); await pg.wait_for_timeout(50)
        hs=[]
        for _ in range(3):
            await key('s'); hs.append([r for r in (await Mo())['roofs'] if r['id']==sid][0]['hi'])
        ok(hs==[0,1,0], f'S snur høy side på en pulttak-fløy fram og tilbake {hs} {await toast()}')
        ok(not errs, f'ingen feil på siden {errs[:3]}')
        await b.close()
    try:
        import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom
        for nm,nr in (('L',2),('U',3)):
            f=ifcopenshell.open(os.path.join(OUT,f'tak_vinkel_{nm}.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
            ok(len(l.statements)==0, f'IFC {nm}: validering {len(l.statements)} feil {l.statements[:2]}')
            s=ifcopenshell.geom.settings(); bad=[x.is_a() for x in f.by_type('IfcProduct') if x.Representation and not ifcopenshell.geom.create_shape(s,x)]
            ok(not bad and len(f.by_type('IfcRoof'))==nr, f'IFC {nm}: {len(f.by_type("IfcRoof"))} IfcRoof, alle produkter har geometri {bad}')
            # flatene i brep vender utover: volumet med fortegn er positivt og omtrent flate x tykkelse (0,25 m)
            s.set(s.USE_WORLD_COORDS,True); vols=[]
            for x in f.by_type('IfcRoof'):
                g=ifcopenshell.geom.create_shape(s,x).geometry; V_=g.verts; F_=g.faces; vol=0
                for i in range(0,len(F_),3):
                    a_,b_,c_=[V_[3*F_[i+k]:3*F_[i+k]+3] for k in range(3)]
                    vol+=(a_[0]*(b_[1]*c_[2]-b_[2]*c_[1])-a_[1]*(b_[0]*c_[2]-b_[2]*c_[0])+a_[2]*(b_[0]*c_[1]-b_[1]*c_[0]))/6
                vols.append(round(vol,2))
            ok(all(3<v<30 for v in vols), f'IFC {nm}: volumet av takene {vols} m3 (flatene vender utover)')
    except ImportError: print('SKIP ifcopenshell')
asyncio.run(main())
