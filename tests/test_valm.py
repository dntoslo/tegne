"""Valm (8. desember 2026, flyttet fram fra fase 3 i docs/plan-tak-i-vinkel.md): ends:{a,b} med gavl eller valm på saltak, fløyer og vanlige tak.
JLos L-hus (tests/ref/jlo_lhus.dnt.json) gjort om gjennom API-et og med panelet: fløyen fra sørveggen til nordveggen med valm mot nord,
hoveddelen inn i fløyen. Gavl bare mot vest og sør, valmflaten mot nord i samme plan som nordsiden av hoveddelen, uten strek mellom dem
(plan, takvisning, 3D-kanter, fasader og DXF). Ellers vanlig saltak med valm i én og begge ender, kort fløy (pyramide og mønet på tvers),
T- og U-hus, rotert hus, valm i 2. etasje, angre og gjør om, meldinger og avvisninger, migrate, wallTop for endeveggen og IFC."""
import asyncio, math, os, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
T27=math.tan(27*math.pi/180); TH=250/math.cos(27*math.pi/180)
JLO=os.path.join(ROOT,'tests','ref','jlo_lhus.dnt.json')
MAIN,WING='rkqofg5','r64qq7s'
OV={'eave':500,'g1':400,'g2':400}

def pt_in(p,poly):
    x,y=p; c=False
    for i in range(len(poly)):
        x1,y1=poly[i][0],poly[i][1]; x2,y2=poly[(i+1)%len(poly)][0],poly[(i+1)%len(poly)][1]
        if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c
def in_face(p,f): return pt_in(p,f['pts3d']) and not any(pt_in(p,h) for h in f['holes'])
def cover(F,rects,step=97):
    """Punkter inne i unionen av rektanglene (omrisset med utstikk): uten flate (hull) eller i flere flater (dobbelt). Punktene nær kantene hoppes over."""
    x0=min(r[0] for r in rects); x1=max(r[1] for r in rects); y0=min(r[2] for r in rects); y1=max(r[3] for r in rects); hole=[]; dbl=[]; n=0
    x=x0+3.37
    while x<x1:
        y=y0+3.29
        while y<y1:
            inside=any(r[0]+2<x<r[1]-2 and r[2]+2<y<r[3]-2 for r in rects)
            edge=any(r[0]-2<=x<=r[1]+2 and r[2]-2<=y<=r[3]+2 for r in rects) and not inside
            if not edge:
                c=sum(1 for f in F if in_face((x,y),f)); n+=1
                if inside and c==0: hole.append((round(x),round(y)))
                if c>1 or (not inside and c>0): dbl.append((round(x),round(y)))
            y+=step
        x+=step
    return hole,dbl,n
def lines(info,t): return [l for l in info['lines'] if l['t']==t]
def near(a,b,tol=1.5): return abs(a-b)<=tol
def has_line(L,a,b,tol=2):
    for l in L:
        p=(l['a']['x'],l['a']['y']); q=(l['b']['x'],l['b']['y'])
        if (math.dist(p,a)<tol and math.dist(q,b)<tol) or (math.dist(p,b)<tol and math.dist(q,a)<tol): return True
    return False
def d2seg(p,a,b):
    ax,ay=a; bx,by=b; dx,dy=bx-ax,by-ay; L2=dx*dx+dy*dy; t=0 if L2==0 else max(0,min(1,((p[0]-ax)*dx+(p[1]-ay)*dy)/L2)); return math.hypot(p[0]-ax-dx*t,p[1]-ay-dy*t)
def d3seg(p,a,b):
    d=[b[i]-a[i] for i in range(3)]; L2=sum(x*x for x in d); t=0 if L2==0 else max(0,min(1,sum((p[i]-a[i])*d[i] for i in range(3))/L2)); return math.dist(p,[a[i]+d[i]*t for i in range(3)])
def on_any(a,b,segs,tol,dist):
    return math.dist(a,b)>5*tol and any(dist(a,s[0],s[1])<tol and dist(b,s[0],s[1])<tol for s in segs)
def dxf_lines(t):
    L=t.split('\n'); P=[(L[i].strip(),L[i+1].rstrip('\r')) for i in range(0,len(L)-1,2)]; out=[]; i=0
    while i<len(P):
        if P[i]==('0','LINE'):
            d={}; j=i+1
            while j<len(P) and P[j][0]!='0': d[P[j][0]]=P[j][1]; j+=1
            out.append((d.get('8'),(float(d['10']),float(d['20'])),(float(d['11']),float(d['21'])))); i=j
        else: i+=1
    return out
# Sømmene i JLos hus (fasit regnet for hånd): nordsiden av hoveddelen mot valmflaten, oppå takflaten, og den loddrette kanten i raftet ved x = 1865
zN=lambda y: 2400+TH+T27*(5085-y)
SEAM3=[((3990,2960,zN(2960)),(3990,5085,zN(5085))),((3990,5085,zN(5085)),(1865,5085,zN(5085))),((1865,5085,zN(5085)),(1865,5585,zN(5585))),
       ((1865,5585,zN(5585)),(1865,5585,zN(5585)-TH))]

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(**launch_args()); pg=await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1600)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        RF=lambda i: pg.evaluate('i=>DNTTegn.roof(i)',i)
        async def Rerr(c,a): return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        WT=lambda i: pg.evaluate('i=>DNTTegn._wallTop(i)',i)
        key=pg.keyboard.press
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
        async def wing(a,b,**k):
            x={'ridge':{'a':{'x':a[0],'y':a[1]},'b':{'x':b[0],'y':b[1]}},'kind':'gable','pitch':27,'over':OV}; x.update(k)
            return await R('addRoof',x)
        async def jlo():
            await pg.evaluate('m=>DNTTegn.load(m)',json.load(open(JLO,encoding='utf-8'))); await pg.wait_for_timeout(50)

        # ================= JLos L-hus gjennom API-et =================
        await jlo()
        A0=await RF(MAIN); B0=await RF(WING)
        ok(A0['ends']=={'a':'gavl','b':'gavl'} and B0['ends']=={'a':'gavl','b':'gavl'} and 'ends' not in [k for r in (await Mo())['roofs'] for k in r], f"JLo før: gavl i alle ender {A0['ends']} {B0['ends']}")
        for bad,word in (({'b':'halvvalm'},'Halvvalm'),({'c':'valm'},'Ukjent ende'),({'b':'tull'},'Ugyldig ende'),('valm','{a, b}')):
            e=await Rerr('updateRoof',{'id':WING,'ends':bad}); ok(e and word in e, f"ends {bad} avvises: {e}")
        n0=await pg.evaluate('DNTTegn.model().roofs.length')
        await R('updateRoof',{'id':WING,'ridge':{'a':{'x':4490,'y':-3040},'b':{'x':4490,'y':4960}},'ends':{'b':'valm'}})
        A=await RF(MAIN); B=await RF(WING); m=await Mo(); rw=[r for r in m['roofs'] if r['id']==WING][0]
        ok(rw['ends']=={'a':'gavl','b':'valm'} and len(m['roofs'])==n0, f"fløyen har ends {rw.get('ends')}")
        ok(A['ends']=={'a':'gavl','b':'inne'} and B['ends']=={'a':'gavl','b':'valm'} and A['at']=={'a':'vegg','b':'inne'} and B['at']=={'a':'vegg','b':'vegg'},
           f"JLo: endene hoveddel {A['ends']} {A['at']}, fløy {B['ends']} {B['at']}")
        ok(near(B['frame']['ridge']['b']['y'],5085) and near(A['frame']['ridge']['b']['x'],3990), f"fløyen til nordveggen, hoveddelen inn til (3990, 2960): {B['frame']['ridge']} {A['frame']['ridge']}")
        G=lines(B,'grat')
        ok(len(G)==2 and has_line(G,(4490,2460),(7615,5585)) and has_line(G,(4490,2460),(3990,2960)), f"JLo: grat fra toppen (4490, 2460) til hjørnet (7615, 5585) og til mønet på hoveddelen (3990, 2960): {[(l['a'],l['b']) for l in G]}")
        ok(not lines(A,'grat'), 'JLo: hoveddelen har ingen grat')
        ok(has_line(lines(A,'kil'),(3990,2960),(1365,335)) and has_line(lines(B,'kil'),(3990,2960),(1365,335)) and len(lines(A,'kil'))==1 and len(lines(B,'kil'))==1,
           f"JLo: kilrenne fra (3990, 2960) til innerhjørnet (1365, 335) {[(l['a'],l['b']) for l in lines(A,'kil')]}")
        ok(has_line(lines(A,'mone'),(-3535,2960),(3990,2960)) and has_line(lines(B,'mone'),(4490,-3565),(4490,2460)), 'JLo: mønene går fra gavlene til (3990, 2960) og (4490, 2460)')
        ok(near(B['frame']['top']-A['frame']['top'],T27*500,0.5), f"JLo: mønet på hoveddelen er {B['frame']['top']-A['frame']['top']:.1f} mm lavere (500 x tan 27 = 254,8)")
        gav=lines(A,'gavl')+lines(B,'gavl')
        ok(gav and all(near(l['a']['x'],-3535) and near(l['b']['x'],-3535) or near(l['a']['y'],-3565) and near(l['b']['y'],-3565) for l in gav), f"JLo: gavl bare mot vest og sør {[(l['a'],l['b']) for l in gav]}")
        rn=sorted([sorted([l['a']['x'],l['b']['x']]) for l in lines(A,'raft')+lines(B,'raft') if near(l['a']['y'],5585) and near(l['b']['y'],5585)])
        cov=rn[0][0]; okr=True
        for s0,s1 in rn:
            if s0>cov+0.5: okr=False
            cov=max(cov,s1)
        ok(okr and near(rn[0][0],-3535) and near(cov,7615), f"JLo: raftet mot nord går i ett fra -3535 til 7615 {rn}")
        ok(not lines(A,'kant') and not lines(B,'kant'), 'JLo: ingen løse kanter')
        sm=A.get('seams',[]); smB=B.get('seams',[])
        ok(near(sum(s['len'] for s in sm),4750,1) and near(sum(s['len'] for s in smB),4750,1), f"JLo: sømmen mellom nordsiden og valmflaten er 2125 + 2125 + 500 mm {[(s['a'],s['b']) for s in sm]}")
        plan=sum(f['plan'] for f in A['faces']+B['faces'])
        ok(near(plan,82.91,0.02), f"JLo: takflatene i plan {plan:.2f} m2 = omrisset med utstikk 82,91 m2")
        ok(near(A['area']+B['area'],82.91/math.cos(27*math.pi/180),0.05), f"JLo: takflate {A['area']} + {B['area']} m2")
        h,d,n=cover(A['faces']+B['faces'],[(-3535,3990,335,5585),(1365,7615,-3565,5585)],97)
        ok(not h and not d and n>5000, f"JLo: ingen hull og ingen doble flater ({n} punkter) {h[:3]} {d[:3]}")
        vf=[f for f in B['faces'] if f['plane']==4]
        ok(len(vf)==1 and all(near(p[2],zN(p[1]),0.3) for p in vf[0]['pts3d']), 'JLo: valmflaten har samme vinkel som sidene og ligger i samme plan som nordsiden av hoveddelen')
        ok(not [x for x in A['notes']+B['notes'] if x['code'] in ('skjot','kontroll','valm_inne')], f"JLo: ingen melding om skjøt eller kontroll {A['notes']+B['notes']}")
        # endeveggen under valmen er en raftvegg, gavlveggene har gavltrekant
        wn=await WT('v977mo3'); we=await WT('vo67nt0'); ws=await WT('varvp5e'); wsor=await WT('vzbiv9r'); wv=await WT('vvlqzia')
        ok(near(wn,ws,0.1) and near(we,ws,0.1) and near(ws,2400+T27*125,0.2) and wsor>3500 and wv>3400, f"JLo wallTop: nord {wn:.1f}, øst {we:.1f}, sør i hoveddelen {ws:.1f}, gavl sør {wsor:.1f}, gavl vest {wv:.1f}")
        # ingen strek i sømmen: fasader (hlr), 3D-kanter, plan-DXF og fasade-DXF
        geo=await pg.evaluate('DNTTegn._geo()')
        looks={'N':(0,1),'S':(0,-1)}
        for k,(lx,ly) in looks.items():
            rt=(ly,-lx); pj=lambda P:(P[0]*rt[0]+P[1]*rt[1],P[2])
            segs=[(pj(a),pj(b)) for a,b in SEAM3]; bad=[]
            for s in geo['hlr'][k]:
                q=s.split(','); v=list(map(float,q[2:6]))
                if on_any((v[0],v[1]),(v[2],v[3]),segs,1.0,d2seg): bad.append(s)
            ok(not bad, f"JLo fasade (ser mot {k}): ingen strek i sømmen {bad[:3]}")
        bad=[]
        for mline in geo['mesh']:
            if not mline.startswith('L:'+MAIN) and not mline.startswith('L:'+WING): continue
            pts=[list(map(float,t.split(','))) for t in mline.split(':',2)[2].split(' ') if t]
            pts=[(q[0],-q[2],q[1]) for q in pts]
            for i in range(0,len(pts)-1,2):
                if on_any(pts[i],pts[i+1],SEAM3,1.0,d3seg): bad.append((pts[i],pts[i+1]))
        ok(not bad, f"JLo 3D: ingen kantlinje i sømmen {bad[:3]}")
        pd=dxf_lines(await pg.evaluate('DNTTegn.planDXF()'))
        ok(any(abs(a[1]-5585)<0.5 and abs(b_[1]-5585)<0.5 for _,a,b_ in pd), 'plan-DXF har raftet i modellkoordinater')
        bad=[(ly,a,b_) for ly,a,b_ in pd if on_any(a,b_,[((3990,2960),(3990,5085)),((1865,5085),(1865,5585))],1.0,d2seg)]
        ok(not bad, f"JLo plan-DXF: ingen strek i sømmen {bad[:3]}")
        ok(len([1 for ly,a,b_ in pd if ly=='TYNN' and (math.dist(a,(4490,2460))<1 or math.dist(b_,(4490,2460))<1)])==2, 'JLo plan-DXF: to grater fra toppen av valmen (tynn heltrukket strek)')
        sh=await pg.evaluate('DNTTegn.sheets().map(s=>({W:s.W,H:s.H,place:s.place}))')
        dx=dxf_lines(await pg.evaluate('DNTTegn.toDXF()')); found=False
        for si,s in enumerate(sh):
            for pl in s['place']:
                if pl['view']!='fasade-nord': continue
                found=True; k=100; ox=si*(s['W']+20); px,py=pl['paper'][0],pl['paper'][1]
                tp=lambda P:(ox+px+(-P[0]-pl['x0'])/k, s['H']-(py+(pl['y1']-P[2])/k))
                segs=[(tp(a),tp(b_)) for a,b_ in SEAM3]
                bad=[(ly,a,b_) for ly,a,b_ in dx if on_any(a,b_,segs,0.03,d2seg)]
                ok(not bad, f"JLo DXF, fasade mot nord: ingen strek i sømmen {bad[:3]}")
                # kontroll av omregningen: grata fra toppen av valmen til hjørnet finnes på fasaden
                g1=(tp((4490,2460,2400+TH+T27*2625)),tp((7615,5585,2400+TH-T27*500)))
                ok(any(on_any(a,b_,[g1],0.05,d2seg) for ly,a,b_ in dx), 'JLo DXF, fasade mot nord: grata finnes (omregningen stemmer)')
        ok(found,'fasade mot nord finnes på arket')
        # materialtekster og PDF med valm
        await R('addMaterialNotes',{}); pdf=await pg.evaluate('DNTTegn.toPDF()')
        an=[a for a in (await Mo())['annots'] if a.get('auto')=='mat' and a.get('s','').startswith('Takpapp')]
        ok(pdf.startswith('%PDF') and an, f"JLo: materialtekster ({len(an)}) og PDF med valm")
        # valm på enden som ligger inne i fløyen: ingen endring i geometrien, men melding
        e=await Rerr('updateRoof',{'id':MAIN,'ends':{'b':'valm'}}); A2=await RF(MAIN); nt=await pg.evaluate('DNTTegn.note()')
        ok('ligger inne i et annet tak' in nt, f"updateRoof med valm på en ende inne i et annet tak gir melding i note(): {nt}")
        ok(e is None and A2['ends']['b']=='inne' and near(A2['area'],A['area'],0.01) and any(x['code']=='valm_inne' for x in A2['notes']), f"valm på en ende inne i et annet tak: ingen endring, melding {[x['text'] for x in A2['notes'] if x['code']=='valm_inne']}")
        await pg.evaluate('DNTTegn.undo()')
        # angre og gjør om
        await pg.evaluate('DNTTegn.undo()'); await pg.evaluate('DNTTegn.undo()'); B1=await RF(WING)
        await pg.evaluate('DNTTegn.redo()'); await pg.evaluate('DNTTegn.redo()'); B2=await RF(WING)
        ok(B1['ends']=={'a':'gavl','b':'gavl'} and B2['ends']=={'a':'gavl','b':'valm'} and near(B2['area'],B['area'],0.01), f"angre og gjør om: {B1['ends']} {B2['ends']}")
        # IFC for JLos hus
        open(os.path.join(OUT,'valm_jlo.ifc'),'w',encoding='utf-8').write(await pg.evaluate('DNTTegn.toIFC()'))

        # ================= JLos L-hus med panelet =================
        await jlo(); await R('updateRoof',{'id':WING,'ridge':{'a':{'x':4490,'y':-3040},'b':{'x':4490,'y':4960}}})
        await pg.evaluate("DNTTegn.mainView('roof')"); await key(' '); await pg.evaluate(f"DNTTegn.select(['{WING}'])"); await pg.wait_for_timeout(150)
        txt=' '.join((await pg.evaluate("document.querySelector('#props').textContent")).split())
        sel=await pg.evaluate("[...document.querySelectorAll('#props select[data-f^=\"ends.\"]')].map(s=>s.dataset.f+':'+s.value+':'+s.closest('.row').querySelector('label').textContent)")
        ok(sel==['ends.a:gavl:Ende mot sør','ends.b:gavl:Ende mot nord'] and 'Utstikk gavl nord' in txt, f"panelet: endene {sel}")
        h0=await pg.evaluate('DNTTegn.model()')
        await pg.select_option('#props select[data-f="ends.b"]','valm'); await pg.wait_for_timeout(150)
        B=await RF(WING); txt=' '.join((await pg.evaluate("document.querySelector('#props').textContent")).split())
        foc=await pg.evaluate("document.activeElement&&document.activeElement.tagName")
        ok(B['ends']['b']=='valm' and 'Utstikk gavl nord' not in txt and 'Utstikk gavl sør' in txt and 'Valm bruker utstikket ved takfoten' in txt and foc!='SELECT', f"panelet: valm mot nord, gavlutstikket mot nord er borte (fokus {foc})")
        ok(len(lines(B,'grat'))==2 and B['ends']=={'a':'gavl','b':'valm'}, 'panelet gir samme tak som API-et')
        await pg.select_option('#props select[data-f="ends.b"]','valm'); await pg.wait_for_timeout(80)
        await key('Control+z'); await pg.wait_for_timeout(100); B=await RF(WING)
        ok(B['ends']['b']=='gavl', f"ett angresteg for valget i panelet (og ikke noe tomt steg): {B['ends']}")
        await key('Control+y'); await pg.wait_for_timeout(100); B=await RF(WING); ok(B['ends']['b']=='valm', 'gjør om (Ctrl+Y) gir valm igjen')
        await pg.evaluate(f"DNTTegn.select(['{MAIN}'])"); await pg.wait_for_timeout(100)
        txt=' '.join((await pg.evaluate("document.querySelector('#props').textContent")).split())
        sel=await pg.evaluate("[...document.querySelectorAll('#props select[data-f^=\"ends.\"]')].map(s=>s.dataset.f)")
        ok(sel==['ends.a'] and 'Ende mot vest' in txt and 'Ende mot øst' in txt and 'Inne i et annet tak' in txt, f"panelet: hoveddelen har gavl mot vest og «Inne i et annet tak» mot øst {sel}")
        ok('Utstikk gavl øst' not in txt and 'Utstikk gavl vest' in txt, 'panelet: ingen gavlutstikk for enden som ligger inne i fløyen')
        await pg.evaluate(f"DNTTegn.select(['{WING}'])"); await pg.wait_for_timeout(100)
        txt=' '.join((await pg.evaluate("document.querySelector('#props').textContent")).split())
        ok('Endene: gavl mot vegg og valm mot vegg.' in txt, f"panelet: teksten øverst sier valm for nordenden {txt[:160]}")
        await R('updateRoof',{'id':MAIN,'ends':{'b':'valm'}}); await pg.evaluate(f"DNTTegn.select(['{MAIN}'])"); await pg.wait_for_timeout(100)
        sel=await pg.evaluate("[...document.querySelectorAll('#props select[data-f^=\"ends.\"]')].map(s=>s.dataset.f+':'+s.value)")
        ok(sel==['ends.a:gavl','ends.b:valm'], f"panelet: valm lagret på enden inne i fløyen kan tas bort i lista {sel}")
        await pg.select_option('#props select[data-f="ends.b"]','gavl'); await pg.wait_for_timeout(100)
        m=await Mo(); ok('ends' not in [r for r in m['roofs'] if r['id']==MAIN][0], 'panelet: valmen på enden inne i fløyen er tatt bort')
        await pg.evaluate("DNTTegn.mainView('plan')")

        # ================= vanlig saltak med valm i én og begge ender =================
        await fresh(); W1=await ring([(125,125),(7875,125),(7875,4875),(125,4875)])
        e=await Rerr('addRoof',{'wall':W1[0],'kind':'shed','ends':{'a':'valm'}}); ok(e and 'bare saltak' in e, f"addRoof: valm på pulttak avvises: {e}")
        r=await R('addRoof',{'wall':W1[0],'kind':'gable','pitch':27,'over':OV,'ends':{'b':'valm'}}); I=await RF(r)
        ok(I['ends']=={'a':'gavl','b':'valm'} and I['cut'] and len(I['faces'])==3, f"saltak med valm mot øst: {I['ends']}, {len(I['faces'])} flater")
        ok(len(lines(I,'grat'))==2 and has_line(lines(I,'grat'),(5500,2500),(8500,-500)) and has_line(lines(I,'grat'),(5500,2500),(8500,5500)) and has_line(lines(I,'mone'),(-400,2500),(5500,2500)),
           f"saltak, valm i én ende: grater og møne {[(l['t'],l['a'],l['b']) for l in I['lines'] if l['t'] in ('grat','mone')]}")
        ok(near(sum(f['plan'] for f in I['faces']),8.9*6.0,0.01) and all(near(l['a']['x'],-400) and near(l['b']['x'],-400) for l in lines(I,'gavl')) and len(lines(I,'gavl'))==2, f"saltak, valm i én ende: areal {sum(f['plan'] for f in I['faces'])} og gavl bare mot vest")
        wt=[await WT(w) for w in W1]
        ok(near(wt[1],2400+T27*125,0.2) and wt[3]>3600 and near(wt[0],wt[1],0.2), f"saltak: endeveggen under valmen er raftvegg {[round(x,1) for x in wt]}")
        h,d,n=cover(I['faces'],[(-400,8500,-500,5500)],83); ok(not h and not d, f"saltak, valm i én ende: ingen hull eller doble flater {h[:3]} {d[:3]}")
        await R('updateRoof',{'id':r,'ends':{'a':'valm'}}); I=await RF(r)
        ok(I['ends']=={'a':'valm','b':'valm'} and len(I['faces'])==4 and len(lines(I,'grat'))==4 and not lines(I,'gavl') and has_line(lines(I,'mone'),(2500,2500),(5500,2500)),
           f"saltak med valm i begge ender: {I['ends']}, møne {[(l['a'],l['b']) for l in lines(I,'mone')]}")
        ok(near(sum(f['plan'] for f in I['faces']),9.0*6.0,0.01) and near(I['frame']['top'],2400+T27*2500+TH,0.5), f"saltak, valm i begge ender: areal {sum(f['plan'] for f in I['faces'])}, topp {I['frame']['top']}")
        wt=[await WT(w) for w in W1]; ok(all(near(x,2400+T27*125,0.2) for x in wt), f"saltak, valm i begge ender: alle veggene er raftvegger {[round(x,1) for x in wt]}")
        h,d,n=cover(I['faces'],[(-500,8500,-500,5500)],83); ok(not h and not d, f"saltak, valm i begge ender: ingen hull eller doble flater {h[:3]} {d[:3]}")
        # 3D, fasader og IFC uten feil, og ingen gavltrekant
        geo=await pg.evaluate('DNTTegn._geo()')
        ok(not any(f.split(':')[0].endswith(('g1','g2')) for f in geo['faces']['N']), 'saltak med valm: ingen gavltrekant i fasadene')
        open(os.path.join(OUT,'valm_saltak.ifc'),'w',encoding='utf-8').write(await pg.evaluate('DNTTegn.toIFC()'))
        # tekking på valmflatene: strekene ligger på flatene (høyden fra planet) og innenfor valmflaten
        await R('setSheet',{'pattern':'full'}); fl=await pg.evaluate("DNTTegn._geo().hlr.S.filter(s=>s.startsWith('MONSTER')).length")
        ok(fl>0, f"tekkingsstreker på fasaden med valm ({fl})")
        # bytte til pulttak tar bort ends, valm på pulttak avvises, gavl godtas
        await R('updateRoof',{'id':r,'kind':'shed'}); m=await Mo(); rr=[x for x in m['roofs'] if x['id']==r][0]
        ok('ends' not in rr, f"bytte til pulttak tar bort ends {rr.get('ends')}")
        e=await Rerr('updateRoof',{'id':r,'ends':{'b':'valm'}}); ok(e and 'bare saltak' in e, f"valm på pulttak avvises: {e}")
        e=await Rerr('updateRoof',{'id':r,'ends':{'b':'gavl'}}); ok(e is None, 'gavl på pulttak godtas (ingen endring)')
        e=await Rerr('updateRoof',{'id':r,'kind':'flat','ends':{'a':'valm'}}); ok(e and 'bare saltak' in e, 'flatt tak med valm i samme kall avvises')
        await R('updateRoof',{'id':r,'kind':'gable','ends':{'a':'valm','b':'gavl'}}); I=await RF(r); ok(I['ends']=={'a':'valm','b':'gavl'}, f"tilbake til saltak med valm mot vest {I['ends']}")
        await R('updateRoof',{'id':r,'ends':{'a':'gavl'}}); m=await Mo(); rr=[x for x in m['roofs'] if x['id']==r][0]
        ok('ends' not in rr, 'to gavler lagres som ingen ends')

        # ================= kort fløy: pyramide og mønet på tvers =================
        await fresh(); W2=await ring([(125,125),(5875,125),(5875,5875),(125,5875)])
        r=await R('addRoof',{'wall':W2[0],'kind':'gable','pitch':27,'over':OV,'ends':{'a':'valm','b':'valm'}}); I=await RF(r)
        G=lines(I,'grat')
        ok(len(I['faces'])==4 and len(G)==4 and not lines(I,'mone') and all(has_line(G,(3000,3000),c) for c in ((-500,-500),(6500,-500),(6500,6500),(-500,6500))), f"pyramide: fire grater til toppen (3000, 3000) {[(l['a'],l['b']) for l in G]}")
        ok(near(I['frame']['top'],2400+T27*3000+TH,0.5) and near(sum(f['plan'] for f in I['faces']),49.0,0.01), f"pyramide: topp {I['frame']['top']} og areal")
        h,d,n=cover(I['faces'],[(-500,6500,-500,6500)],71); ok(not h and not d, f"pyramide: ingen hull eller doble flater {h[:3]} {d[:3]}")
        await fresh(); W3=await ring([(125,125),(3875,125),(3875,5875),(125,5875)])
        r=await R('addRoof',{'wall':W3[0],'kind':'gable','pitch':27,'over':OV,'ridge':'short','ends':{'a':'valm','b':'valm'}}); I=await RF(r); M_=lines(I,'mone')
        ok(len(M_)==1 and near(M_[0]['len'],2000,1) and len(lines(I,'grat'))==4 and near(I['frame']['top'],2400+T27*2000+TH,0.5), f"kort fløy (4000 langs mønet, 6000 bred): mønet på tvers {[(l['a'],l['b']) for l in M_]}, topp {I['frame']['top']}")
        h,d,n=cover(I['faces'],[(-500,4500,-500,6500)],71); ok(not h and not d, f"kort fløy: ingen hull eller doble flater {h[:3]} {d[:3]}")
        open(os.path.join(OUT,'valm_kort.ifc'),'w',encoding='utf-8').write(await pg.evaluate('DNTTegn.toIFC()'))

        # ================= T-hus og U-hus med valm =================
        await fresh(); await ring([(125,125),(11875,125),(11875,5875),(125,5875)]); await ring([(4125,125),(4125,-5875),(7875,-5875),(7875,125)])
        rm=await wing((125,3000),(11875,3000),ends={'a':'valm','b':'valm'}); rs=await wing((6000,-5875),(6000,3000),ends={'a':'valm'})
        A=await RF(rm); B=await RF(rs)
        ok(A['ends']=={'a':'valm','b':'valm'} and B['ends']=={'a':'valm','b':'inne'}, f"T: endene {A['ends']} {B['ends']}")
        ok(len(lines(A,'grat'))==4 and len(lines(B,'grat'))==2 and len(lines(A,'kil'))==2 and len(lines(B,'kil'))==2 and not lines(A,'kant') and not lines(B,'kant'), f"T: grater og kilrenner {[l['t'] for l in A['lines']]} {[l['t'] for l in B['lines']]}")
        h,d,n=cover(A['faces']+B['faces'],[(-500,12500,-500,6500),(3500,8500,-6500,0)],97); ok(not h and not d, f"T: ingen hull eller doble flater {h[:3]} {d[:3]}")
        await fresh(); await ring([(125,125),(11875,125),(11875,4875),(125,4875)]); await ring([(125,4875),(125,10875),(3875,10875),(3875,4875)]); await ring([(8125,4875),(8125,10875),(11875,10875),(11875,4875)])
        rm=await wing((125,2500),(11875,2500)); u1=await wing((2000,10875),(2000,2500),ends={'a':'valm'}); u2=await wing((10000,10875),(10000,2500),ends={'a':'valm'})
        A=await RF(rm); B=await RF(u1); C=await RF(u2)
        ok(B['ends']=={'a':'valm','b':'inne'} and C['ends']=={'a':'valm','b':'inne'} and len(lines(B,'grat'))==2 and len(lines(C,'grat'))==2 and len(lines(A,'kil'))==4, f"U: valm mot nord på begge fløyene {B['ends']} {C['ends']}")
        h,d,n=cover(A['faces']+B['faces']+C['faces'],[(-400,12400,-500,5500),(-500,4500,5000,11500),(7500,12500,5000,11500)],97); ok(not h and not d, f"U: ingen hull eller doble flater {h[:3]} {d[:3]}")
        open(os.path.join(OUT,'valm_u.ifc'),'w',encoding='utf-8').write(await pg.evaluate('DNTTegn.toIFC()'))

        # ================= rotert hus =================
        await fresh(); c,s_=math.cos(37*math.pi/180),math.sin(37*math.pi/180); rot=lambda x,y:(round(x*c-y*s_,1),round(x*s_+y*c,1))
        W4=await ring([rot(125,125),rot(7875,125),rot(7875,4875),rot(125,4875)])
        r=await R('addRoof',{'wall':W4[0],'kind':'gable','pitch':27,'over':OV,'ends':{'a':'valm','b':'valm'}}); I=await RF(r); G=lines(I,'grat')
        ok(len(G)==4 and all(near(l['len'],3000*math.sqrt(2),2) for l in G) and near(lines(I,'mone')[0]['len'],3000,2) and near(sum(f['plan'] for f in I['faces']),54.0,0.02) and all(f['plan']>0.5 for f in I['faces']),
           f"rotert 37 grader: grater {[l['len'] for l in G]}, møne {[l['len'] for l in lines(I,'mone')]}")
        wt=[await WT(w) for w in W4]; ok(all(near(x,2400+T27*125,0.3) for x in wt), f"rotert: alle veggene er raftvegger {[round(x,1) for x in wt]}")

        # ================= valm i 2. etasje =================
        await fresh(); W5=await ring([(125,125),(7875,125),(7875,4875),(125,4875)])
        await R('addLevel',{'z':2700,'copyWalls':1,'slab':1}); l2=(await pg.evaluate('DNTTegn.levels()'))[1]['id']; await pg.evaluate(f"DNTTegn.level('{l2}')")
        w2=[w['id'] for w in (await Mo())['walls'] if w['lvl']==l2]
        r=await R('addRoof',{'wall':w2[0],'kind':'gable','pitch':27,'over':OV,'ends':{'a':'valm','b':'valm'},'lvl':l2}); I=await RF(r)
        zs=[p[2] for f in I['faces'] for p in f['pts3d']]
        ok(I['lvl']==l2 and near(I['frame']['H'],5100) and near(min(zs),5100+TH-T27*500,0.5) and near(max(zs),5100+TH+T27*2500,0.5), f"2. etasje: raft {I['frame']['H']}, høyder {min(zs):.1f} til {max(zs):.1f}")
        wt=[await WT(w) for w in w2]; ok(all(near(x,2700+2400+T27*125,0.3) for x in wt), f"2. etasje: endeveggene er raftvegger {[round(x,1) for x in wt]}")
        await R('updateLevel',{'id':l2,'z':3000}); I=await RF(r); ok(near(I['frame']['H'],5400), f"2. etasje: taket følger ny etasjehøyde {I['frame']['H']}")
        await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")

        # ================= migrate =================
        mm={'name':'Eldre','walls':[],'types':None,'roofs':[
            {'id':'ra','kind':'shed','walls':[],'ang':0,'pitch':10,'over':{'eave':400,'g1':300,'g2':300},'thick':200,'mat':'papp','rect':{'o':{'x':0,'y':0},'L':4000,'W':3000},'ends':{'a':'valm','b':'gavl'}},
            {'id':'rb','kind':'gable','walls':[],'ang':0,'pitch':27,'over':{'eave':400,'g1':300,'g2':300},'thick':200,'mat':'papp','rect':{'o':{'x':8000,'y':0},'L':6000,'W':4000},'ends':{'a':'valm','b':'tull'}},
            {'id':'rc','kind':'gable','walls':[],'ang':0,'pitch':27,'over':{'eave':400,'g1':300,'g2':300},'thick':200,'mat':'papp','rect':{'o':{'x':0,'y':9000},'L':6000,'W':4000},'ends':{'a':'gavl','b':'gavl'}}]}
        await pg.evaluate('m=>DNTTegn.load(m)',mm); m=await Mo(); rs_={r['id']:r for r in m['roofs']}
        ok('ends' not in rs_['ra'] and rs_['rb']['ends']=={'a':'valm','b':'gavl'} and 'ends' not in rs_['rc'], f"migrate: valm bare på saltak, ugyldige ender blir gavl {[r.get('ends') for r in m['roofs']]}")
        I=await RF('rb'); ok(I['cut'] and len(lines(I,'grat'))==2 and I['ends']=={'a':'valm','b':'gavl'}, 'migrate: tak uten vegger med valm virker')

        # ================= rettinger etter kontrollrunden 8. desember 2026 =================
        # dreid L-hus: valmflaten og nordsiden av hoveddelen er samme plan (søm), ingen falsk kilrenne
        def rotm(deg):
            m=json.load(open(JLO,encoding='utf-8')); c,s_=math.cos(deg*math.pi/180),math.sin(deg*math.pi/180)
            f=lambda p:{'x':round(p['x']*c-p['y']*s_,1),'y':round(p['x']*s_+p['y']*c,1)}
            for w in m['walls']: w['a'].update(f(w['a'])); w['b'].update(f(w['b']))
            for r in m['roofs']:
                if r.get('ridge'):
                    for e in ('a','b'): r['ridge'][e].update(f(r['ridge'][e]))
            return m,f,(c,s_)
        for deg in (1,10,30,45,137):
            m,f,(c,s_)=rotm(deg); await pg.evaluate('m=>DNTTegn.load(m)',m)
            await R('updateRoof',{'id':WING,'ridge':{'a':f({'x':4490,'y':-3040}),'b':f({'x':4490,'y':4960})},'ends':{'b':'valm'}})
            A=await RF(MAIN); B=await RF(WING)
            ok(len(A.get('seams',[]))==3 and len(B.get('seams',[]))==3 and len(lines(A,'kil'))==1 and len(lines(B,'kil'))==1 and len(lines(B,'grat'))==2 and not lines(A,'kant') and not lines(B,'kant')
               and near(A['area'],39.28,0.02) and near(B['area'],53.78,0.02), f"dreid {deg} grader: søm, én kilrenne og samme areal {len(A.get('seams',[]))} {len(lines(A,'kil'))} {len(lines(B,'kil'))} {A['area']} {B['area']}")
            if deg==30:
                rs=[(p[0]*c-p[1]*s_,p[0]*s_+p[1]*c,p[2]) for sg in SEAM3 for p in sg]; sm3=[(rs[i],rs[i+1]) for i in range(0,len(rs),2)]
                geo=await pg.evaluate('DNTTegn._geo()'); bad=[]
                for mline in geo['mesh']:
                    if not mline.startswith('L:'+MAIN) and not mline.startswith('L:'+WING): continue
                    pts=[list(map(float,t.split(','))) for t in mline.split(':',2)[2].split(' ') if t]; pts=[(q[0],-q[2],q[1]) for q in pts]
                    for i in range(0,len(pts)-1,2):
                        if on_any(pts[i],pts[i+1],sm3,1.0,d3seg): bad.append((pts[i],pts[i+1]))
                ok(not bad, f"dreid 30 grader: ingen kantlinje i sømmen i 3D {bad[:2]}")
        await jlo(); await R('updateRoof',{'id':WING,'ridge':{'a':{'x':4490,'y':-3040},'b':{'x':4490,'y':4960}},'ends':{'b':'valm'}})
        ids=[x['id'] for k in ('walls','roofs','posts') for x in (await Mo())[k]]
        await R('rotateSelection',{'ids':ids,'angle':29,'pivot':{'x':0,'y':0}}); A=await RF(MAIN); B=await RF(WING)
        ok(len(A.get('seams',[]))==3 and len(lines(A,'kil'))==1 and len(lines(B,'kil'))==1 and near(A['area'],39.28,0.02), f"Roter 29 grader: søm og én kilrenne {len(A.get('seams',[]))} {len(lines(A,'kil'))} {len(lines(B,'kil'))}")
        # valmenden følger nordveggen (ref wl), også når den flyttes mer enn veggtykkelsen
        for dy in (200,600,-200):
            await jlo(); await R('updateRoof',{'id':WING,'ridge':{'a':{'x':4490,'y':-3040},'b':{'x':4490,'y':4960}},'ends':{'b':'valm'}})
            rb=[r for r in (await Mo())['roofs'] if r['id']==WING][0]['ridge']['b']
            await R('moveWall',{'id':'v977mo3','dy':dy}); A=await RF(MAIN); B=await RF(WING)
            h,d,n=cover(A['faces']+B['faces'],[(-3535,3990,335,5585+dy),(1365,7615,-3565,5585+dy)],97)
            ok(rb.get('ref',{}).get('wl')=='v977mo3' and B['at']['b']=='vegg' and near(B['frame']['ridge']['b']['y'],5085+dy) and len(A.get('seams',[]))==3 and not lines(A,'kant') and not lines(B,'kant') and not h and not d,
               f"nordveggen flyttet {dy} mm: valmen følger {rb.get('ref')} {B['at']} {B['frame']['ridge']['b']} hull {h[:2]} doble {d[:2]}")
        # materialteksten for fløyen på fasaden mot nord peker på valmflaten, ikke på takfoten
        await R('addMaterialNotes',{}); an=[a for a in (await Mo())['annots'] if a.get('auto')=='mat' and a['view']=='fasade-nord' and a.get('s','').startswith('Takpapp')]
        ok(an and all(a['p']['y']>2400+TH-T27*500+100 for a in an), f"materialtekst mot nord peker på takflaten {[a['p'] for a in an]}")
        # bytte til pulttak tar bort valmen med melding, og feilmeldingen fra batch har ikke dobbelt punktum
        await R('updateRoof',{'id':WING,'kind':'shed'}); nt=await pg.evaluate('DNTTegn.note()'); ok('Valmen er tatt bort' in nt, f"pulttak: melding om at valmen er tatt bort: {nt}")
        e=await pg.evaluate("()=>{try{DNTTegn.batch([{cmd:'updateRoof',args:{id:'r64qq7s',kind:'gable'}},{cmd:'updateRoof',args:{id:'r64qq7s',ends:{b:'halvvalm'}}}]);return null}catch(e){return e.message}}")
        ok(e and '..' not in e and e.endswith('Ingenting er endret.'), f"batch: feilmelding uten dobbelt punktum: {e}")
        # kort saltak med valm i den ene enden: gavlen er et trapes under valmplanet (vegg og IFC)
        await fresh(); W6=await ring([(125,125),(2125,125),(2125,6125),(125,6125)])
        await R('addRoof',{'wall':W6[0],'kind':'gable','pitch':27,'over':OV,'ridge':'short','ends':{'a':'valm'}})
        wt=[await WT(w) for w in W6]
        ok(near(wt[1],2400+T27*2125,0.5) and near(wt[0],2400+T27*125,0.3), f"kort saltak: gavlveggen går opp til undersiden av valmplanet {[round(x,1) for x in wt]}")
        open(os.path.join(OUT,'valm_kortsaltak.ifc'),'w',encoding='utf-8').write(await pg.evaluate('DNTTegn.toIFC()'))
        # endevegg under valm dreid 5 grader: ingen gavltrekant gjennom valmen
        await fresh(); W7=await ring([(125,125),(7875,125),(7875,4875),(125,4875)])
        await R('addRoof',{'wall':W7[0],'kind':'gable','pitch':27,'over':OV,'ends':{'b':'valm'}}); await R('rotateWall',{'id':W7[1],'angle':5,'pivot':'a'})
        wt=[await WT(w) for w in W7]; ok(wt[1]<2400+T27*600 and wt[3]>3600, f"dreid endevegg under valmen får ingen gavltrekant {[round(x,1) for x in wt]}")

        ok(not errs,'ingen sidefeil '+str(errs[:3]))
        await b.close()
    try:
        import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom
        for nm,nr in (('jlo',2),('saltak',1),('kort',1),('u',3)):
            f=ifcopenshell.open(os.path.join(OUT,f'valm_{nm}.ifc')); l=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(f,l)
            ok(len(l.statements)==0, f'IFC {nm}: validering {len(l.statements)} feil {l.statements[:2]}')
            s=ifcopenshell.geom.settings(); bad=[x.is_a() for x in f.by_type('IfcProduct') if x.Representation and not ifcopenshell.geom.create_shape(s,x)]
            ok(not bad and len(f.by_type('IfcRoof'))==nr, f'IFC {nm}: {len(f.by_type("IfcRoof"))} IfcRoof, alle produkter har geometri {bad}')
            s.set(s.USE_WORLD_COORDS,True); vols=[]
            for x in f.by_type('IfcRoof'):
                g=ifcopenshell.geom.create_shape(s,x).geometry; V_=g.verts; F_=g.faces; vol=0
                for i in range(0,len(F_),3):
                    a_,b_,c_=[V_[3*F_[i+k]:3*F_[i+k]+3] for k in range(3)]
                    vol+=(a_[0]*(b_[1]*c_[2]-b_[2]*c_[1])-a_[1]*(b_[0]*c_[2]-b_[2]*c_[0])+a_[2]*(b_[0]*c_[1]-b_[1]*c_[0]))/6
                vols.append(round(vol,2))
            ok(all(v>1 for v in vols), f'IFC {nm}: positivt volum for takene {vols} m3')
            hip=[x.PredefinedType for x in f.by_type('IfcRoof')]
            ok('HIP_ROOF' in hip and not [x for x in f.by_type('IfcWall') if x.Name=='Gavltrekant' and nm in ('kort',)], f'IFC {nm}: valmtak er HIP_ROOF {hip}')
        f=ifcopenshell.open(os.path.join(OUT,'valm_kortsaltak.ifc')); s=ifcopenshell.geom.settings(); s.set(s.USE_WORLD_COORDS,True)
        gz=[max(v for v in ifcopenshell.geom.create_shape(s,x).geometry.verts[2::3]) for x in f.by_type('IfcWall') if x.Name=='Gavltrekant']
        ok(len(gz)==1 and gz[0]<=(2400+T27*2250)/1000+0.002, f'IFC kort saltak: én gavltrekant, ikke høyere enn valmplanet {gz}')
    except ImportError: print('SKIP ifcopenshell')
if __name__=='__main__': asyncio.run(main())
