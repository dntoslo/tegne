"""Gulvplaten under 1. etasje i 3D (8. desember 2026, punkt 1 i docs/arbeidsko.md): én plate per bygg som følger ytterkanten (footprint),
10 mm innenfor, 150 mm tykk med overkant i gulvet. JLos L-hus (tests/ref/jlo_lhus.dnt.json): ingen plate i innerhjørnet. To bygg gir to plater
uten plate i mellomrommet, et rotert hus gir en rotert plate, og uten lukket bygg (tre vegger) blir det boksen rundt veggene som før.
Kontrollfunn: en gapahuk får samme plate med et hus ved siden av, to gapahuker hver sin, en carport inntil huset ingen.
Kjent feil 41: kommandoer med en gang etter at siden er lastet, skal gi et hus i 3D (ikke tom visning)."""
import asyncio, base64, json, os, sys, math
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
JLO=os.path.join(ROOT,'tests','ref','jlo_lhus.dnt.json')

def plates(geo):
    """Platene fra _geo().floor: liste med {top:[trekanter i plan], ys:(min,max)}. Verden: x, y opp, z = -y i plan."""
    out=[]
    for line in geo['floor']:
        if not line.startswith('M:'): continue
        P=[tuple(map(float,t.split(','))) for t in line.split(':',2)[2].split(' ') if t]
        tri=[P[i:i+3] for i in range(0,len(P)-2,3)]
        top=[[(p[0],-p[2]) for p in t] for t in tri if all(abs(p[1])<0.2 for p in t)]
        out.append({'top':top,'ys':(min(p[1] for p in P),max(p[1] for p in P))})
    return out
def tarea(t):
    (ax,ay),(bx,by),(cx,cy)=t; return abs((bx-ax)*(cy-ay)-(cx-ax)*(by-ay))/2
def in_tri(p,t):
    (ax,ay),(bx,by),(cx,cy)=t; x,y=p
    d1=(x-bx)*(ay-by)-(ax-bx)*(y-by); d2=(x-cx)*(by-cy)-(bx-cx)*(y-cy); d3=(x-ax)*(cy-ay)-(cx-ax)*(y-ay)
    return not ((d1<0 or d2<0 or d3<0) and (d1>0 or d2>0 or d3>0))
def covered(pl,p): return any(in_tri(p,t) for t in pl['top'])
def any_cov(PL,p): return sum(1 for pl in PL if covered(pl,p))
def top_area(pl): return sum(tarea(t) for t in pl['top'])/1e6

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(**launch_args())
        # Kjent feil 41: fire vegger med en gang etter at siden er lastet (blank start), så skal 3D vise huset etter 2 s
        pg=await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX.replace('?eksempel',''))
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a])
        for a,b_ in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':b_[0],'y':b_[1]},'type':'yv'})
        await pg.wait_for_timeout(2000)  # fast pause: testen måler at 3D er tegnet innen 2 s (warm3D)
        png=await pg.locator('#c3d').screenshot()
        n=await pg.evaluate("""async b64=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
          const x=c.getContext('2d');x.drawImage(im,0,0);const d=x.getImageData(0,0,c.width,c.height-30).data,bg=[d[0],d[1],d[2]];let n=0,t=0;
          for(let i=0;i<d.length;i+=4){t++;if(Math.abs(d[i]-bg[0])+Math.abs(d[i+1]-bg[1])+Math.abs(d[i+2]-bg[2])>60)n++}return n/t}""",base64.b64encode(png).decode())
        ok(n>0.05, f'kjent feil 41: 3D viser huset når kommandoene kom med en gang etter lasting ({n*100:.1f} % av bildet)')
        await pg.close()

        pg=await b.new_page(viewport={'width':1500,'height':900})
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a])
        G=lambda: pg.evaluate('DNTTegn._geo()')
        async def fresh(n): await pg.evaluate("n=>DNTTegn.load({name:n,walls:[],types:null})",n)
        async def box(x0,y0,x1,y1,typ='yv'):
            ids=[]
            for a,b_ in [((x0,y0),(x1,y0)),((x1,y0),(x1,y1)),((x1,y1),(x0,y1)),((x0,y1),(x0,y0))]:
                ids.append(await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':b_[0],'y':b_[1]},'type':typ}))
            return ids
        t=await pg.evaluate("DNTTegn.model().types.yv.t"); h=t/2

        # JLos L-hus
        await pg.evaluate('m=>DNTTegn.load(m)',json.load(open(JLO,encoding='utf-8'))); await neste_bilde(pg)
        geo=await G(); PL=plates(geo)
        ok(len(PL)==1, f'L-hus: én gulvplate ({len(PL)})')
        pl=PL[0] if PL else {'top':[],'ys':(0,0)}
        ok(abs(pl['ys'][0]+150)<0.2 and abs(pl['ys'][1])<0.2, f"L-hus: platen er 150 mm med overkant i gulvet {pl['ys']}")
        inner=[(0,-1500),(-2000,-2500),(1700,600),(1000,0)]
        ok(not any(covered(pl,q) for q in inner), f'L-hus: ingen plate i innerhjørnet {[q for q in inner if covered(pl,q)]}')
        ins=[(4000,0),(0,3000),(-2900,4900),(6900,-2900),(2100,800),(7000,5000)]
        ok(all(covered(pl,q) for q in ins), f'L-hus: platen dekker huset helt ut til ytterveggene {[q for q in ins if not covered(pl,q)]}')
        outs=[(7110,0),(0,5080),(-3130,3000),(4000,-3160)]
        ok(not any(covered(pl,q) for q in outs), f'L-hus: platen ligger 10 mm innenfor ytterkanten {[q for q in outs if covered(pl,q)]}')
        x0,x1,y0,y1,xi,yi=-3010-h+10,6990+h-10,-3040-h+10,4960+h-10,1990-h+10,960-h+10
        want=((x1-x0)*(y1-yi)+(x1-xi)*(yi-y0))/1e6
        ok(abs(top_area(pl)-want)<0.01, f'L-hus: arealet av platen {top_area(pl):.3f} m² = L-formen {want:.3f} m²')
        ok(geo['mesh'] and not any(l.startswith('M::') and ',-150.0,' in l for l in geo['mesh']), 'gulvplaten ligger ikke i mesh i _geo (regresjonen for tak)')

        # to bygg: to plater, ingen i mellomrommet
        await fresh('To bygg'); await box(0,0,6000,4000); await box(9000,0,12000,3000)
        PL=plates(await G())
        ok(len(PL)==2 and any_cov(PL,(7500,1500))==0 and any_cov(PL,(3000,2000))==1 and any_cov(PL,(10500,1500))==1 and any_cov(PL,(10500,3500))==0,
           f'to bygg: hver sin plate og ingen plate mellom dem ({len(PL)})')
        # bygg med levegg ved siden av: leveggen får ingen plate
        await R('addWall',{'a':{'x':6000+h,'y':2000},'b':{'x':8500,'y':2000},'type':'lg'})
        PL=plates(await G())
        ok(len(PL)==2 and any_cov(PL,(7500,2000))==0, 'levegg mellom byggene får ingen plate')

        # rotert hus: platen følger huset, ikke boksen rundt
        await fresh('Rotert'); c,s=math.cos(math.radians(30)),math.sin(math.radians(30))
        P=[(0,0),(7000,0),(7000,4500),(0,4500)]; P=[(round(x*c-y*s,1),round(x*s+y*c,1)) for x,y in P]
        for i in range(4): await R('addWall',{'a':{'x':P[i][0],'y':P[i][1]},'b':{'x':P[(i+1)%4][0],'y':P[(i+1)%4][1]},'type':'yv'})
        PL=plates(await G()); rot=lambda x,y:(x*c-y*s,x*s+y*c)
        want=(7000+2*h-20)*(4500+2*h-20)/1e6
        ok(len(PL)==1 and abs(top_area(PL[0])-want)<0.01 and covered(PL[0],rot(3500,2250)) and not covered(PL[0],rot(-400,2250)) and not covered(PL[0],(6000,500)),
           f'rotert hus: platen er det dreide rektangelet ({PL and top_area(PL[0]):.3f} m², {want:.3f})')

        # tre vegger (gapahuk), ikke lukket: boksen rundt veggene som før
        await fresh('Gapahuk')
        for a,b_ in [((0,0),(4000,0)),((4000,0),(4000,3000)),((0,3000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':b_[0],'y':b_[1]},'type':'yv'})
        PL=plates(await G()); want=((4000+2*h)/1000-0.02)*((3000+h)/1000-0.02)
        ok(len(PL)==1 and abs(top_area(PL[0])-want)<0.01, f'uten lukket bygg: boksen rundt veggene som før ({PL and top_area(PL[0]):.3f} m², {want:.3f})')
        # kontrollfunn: samme gapahuk med et lukket hus ved siden av beholder platen sin, og huset får sin egen
        await box(0,-8000,6000,-4000)
        PL=plates(await G()); ga=[pl for pl in PL if covered(pl,(2000,1500))]
        ok(len(PL)==2 and len(ga)==1 and abs(top_area(ga[0])-want)<0.01 and any_cov(PL,(3000,-6000))==1 and any_cov(PL,(3000,-2000))==0,
           f'gapahuk ved siden av et lukket hus: samme plate som alene, og huset får sin ({len(PL)} plater)')
        # to frittstående gapahuker uten hus: hver sin plate, ingen mellom dem
        await fresh('To gapahuker')
        for dx in (0,8000):
            for a,b_ in [((0,0),(4000,0)),((4000,0),(4000,3000)),((0,3000),(0,0))]:
                await R('addWall',{'a':{'x':a[0]+dx,'y':a[1]},'b':{'x':b_[0]+dx,'y':b_[1]},'type':'yv'})
        PL=plates(await G())
        ok(len(PL)==2 and any_cov(PL,(2000,1500))==1 and any_cov(PL,(10000,1500))==1 and any_cov(PL,(6000,1500))==0, f'to gapahuker: hver sin plate ({len(PL)})')
        # carport av yttervegger inntil huset: ingen plate under carporten
        await fresh('Carport'); await box(0,0,6000,4000)
        await R('addWall',{'a':{'x':6000+h,'y':0},'b':{'x':9000,'y':0},'type':'yv'})
        await R('addWall',{'a':{'x':9000,'y':0},'b':{'x':9000,'y':3000},'type':'yv'})
        PL=plates(await G())
        ok(len(PL)==1 and any_cov(PL,(7500,1500))==0, f'carport inntil huset: ingen plate under carporten ({len(PL)})')
        await fresh('En vegg'); await R('addWall',{'a':{'x':0,'y':0},'b':{'x':4000,'y':0},'type':'yv'})
        ok(len(plates(await G()))==1, 'én vegg alene: boksen rundt den som før')
        await fresh('Tom'); ok(not plates(await G()), 'tomt prosjekt: ingen gulvplate')

        # andre etasje endrer ikke platen, og den følger veggene når de flyttes
        await fresh('Flytt'); ids=await box(0,0,6000,4000); await R('addLevel',{'z':2700})
        PL=plates(await G()); ok(len(PL)==1 and abs(top_area(PL[0])-(6000+2*h-20)*(4000+2*h-20)/1e6)<0.01, 'to etasjer: én plate under 1. etasje')
        await pg.evaluate("DNTTegn.level(DNTTegn.levels()[0].id)")
        await R('moveWall',{'id':ids[1],'dx':1000,'dy':0})
        PL=plates(await G()); ok(len(PL)==1 and covered(PL[0],(6500,2000)), 'platen følger ytterveggen som flyttes')
        await pg.locator('#v3').screenshot(path=os.path.join(OUT,'gulvplate_3d.png'))
        ok(not errs, 'ingen sidefeil '+str(errs[:3]))
        await b.close()
asyncio.run(main())
