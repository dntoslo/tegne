"""Rettinger etter testrunden 4. desember 2026: Enter og Esc i panelfelt (bekrefter eller angrer, uten å virke som hurtigtast),
nedtrekkslister slipper fokus, Backspace sletter bare i Velg, markering per visning, angre midt i en flytting, tak uten duplikat,
piper fra etasjen under i Ctrl+A og vindusmarkering, etasjer (1. etasje er nullpunktet, sletting flytter tak ned og gjør dekker om til frihånd,
påtegning på planene følger med, dekketykkelse strekker veggene under, angre når etasjen er borte), frihånd mellom stripemur og ringmur,
og arket (Backspace tar bort punkter, Delete sletter ikke midt i en påtegning, tall og Enter gjør ingenting, klikk på tekst åpner den,
høyreklikk avslutter verktøyet, Esc lukker menyen først, musehjulet zoomer rundt musa)."""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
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
        sel=lambda: pg.evaluate('DNTTegn.selection()')
        active=lambda: pg.evaluate('document.activeElement.tagName')
        key=pg.keyboard.press
        for a,bb in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})
        await R('addText',{'x':9500,'y':-6500,'s':'.','h':100}); await R('addText',{'x':-500,'y':5000,'s':'.','h':100})
        await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(100)
        W0=(await Mo())['walls'][0]['id']; L1=(await Mo())['levels'][0]['id']
        async def clk(x,y,button='left'):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=2); await pg.mouse.click(s['x'],s['y'],button=button); await pg.wait_for_timeout(60)

        # --- Enter og Esc i et felt i panelet ---
        await pg.evaluate('id=>DNTTegn.select(id)',W0); await pg.wait_for_timeout(100)
        f='#props input[data-f=height]'
        await pg.click(f); await pg.fill(f,'2700'); await key('Enter'); await pg.wait_for_timeout(100)
        w=(await Mo())['walls'][0]
        ok(w['height']==2700 and await sel()==[W0] and await active()=='BODY', f"Enter i et felt lagrer, beholder markeringen og slipper fokus: {w['height']}, {await sel()}, {await active()}")
        await pg.click(f); await pg.fill(f,'9999'); await key('Escape'); await pg.wait_for_timeout(100)
        ok((await Mo())['walls'][0]['height']==2700 and await sel()==[W0] and await pg.input_value(f)=='2700' and await active()=='BODY', 'Esc i et felt angrer verdien og beholder markeringen')
        await R('updateWall',{'id':W0,'height':2400})
        await pg.evaluate('id=>DNTTegn.select(id)',W0); await pg.wait_for_timeout(100)
        await pg.select_option('#props select[data-f=type]','iv'); await pg.wait_for_timeout(100)
        ok(await active()!='SELECT' and (await Mo())['walls'][0]['type']=='iv', f'nedtrekkslista slipper fokus etter valget: {await active()}')
        await R('updateWall',{'id':W0,'type':'yv'})
        # en knapp beholder ikke fokus etter klikk
        await pg.click('#bFit'); ok(await active()!='BUTTON','knappen Tilpass slipper fokus')

        # --- Backspace sletter bare i Velg, markering per visning ---
        await key('w'); await pg.evaluate('id=>DNTTegn.select(id)',W0); await key('Backspace'); await pg.wait_for_timeout(60)
        ok(len((await Mo())['walls'])==4, 'Backspace med Vegg aktiv sletter ikke den valgte veggen')
        await key('Escape'); await key('Escape'); await key(' ')
        await pg.evaluate('id=>DNTTegn.select(id)',W0); await key('g'); await pg.wait_for_timeout(60)
        ok(await sel()==[], f'G slipper veggen som var valgt (fundamentvisningen viser bare fundament): {await sel()}')
        await key('v')

        # --- angre midt i en flytting avbryter bare flyttingen ---
        await R('setName',{'name':'Før'})
        await pg.evaluate('id=>DNTTegn.select(id)',W0); await key('m'); await clk(3000,0)
        s=await S(3000,-1500); await pg.mouse.move(s['x'],s['y'],steps=4); await pg.wait_for_timeout(60)
        await key('Control+z'); await pg.wait_for_timeout(100); m=await Mo()
        ok(m['walls'][0]['a']['y']==0 and m['name']=='Før', f"Ctrl+Z midt i en flytting avbryter flyttingen og angrer ikke steget før: y={m['walls'][0]['a']['y']}, navn {m['name']}")
        await key('Control+y'); await pg.wait_for_timeout(60)
        ok((await Mo())['name']=='Før', 'gjør om etter avbrutt flytting endrer ingenting')

        # --- tak: klikk på en vegg som allerede har tak, velger taket ---
        rid=await R('addRoof',{'wall':W0,'kind':'gable','pitch':27})
        await key('r'); await pg.evaluate("DNTTegn.setTool('roof')"); await clk(6000,2000)
        ok(len((await Mo())['roofs'])==1 and await sel()==[rid], f"taket lages ikke to ganger, det som finnes velges: {len((await Mo())['roofs'])} tak, valgt {await sel()}")
        await key('v')

        # --- 1. etasje er nullpunktet, ny etasje må ligge over den øverste ---
        e=await Rerr('updateLevel',{'id':L1,'z':300})
        ok(e and 'nullpunktet' in e and (await Mo())['levels'][0]['z']==0, f'gulvet i 1. etasje kan ikke flyttes: {e}')
        ok(await pg.evaluate("document.querySelector('#props input[data-lz]')!==null") is not None, 'etasjelista finnes i panelet')
        e=await Rerr('addLevel',{'z':200}); ok(e and '500' in e and len((await Mo())['levels'])==1, f'ny etasje for lavt avvises: {e}')

        # --- ny etasje, dekketykkelse strekker veggene under ---
        l2=await R('addLevel',{}); m=await Mo()
        ok([r['lvl'] for r in m['roofs']]==[l2], 'taket flyttes opp til 2. etasje')
        sl=[s for s in m['slabs'] if s['lvl']==l2][0]
        await R('updateSlab',{'id':sl['id'],'thick':300}); m=await Mo()
        he=sorted(set(w['height'] for w in m['walls'] if w.get('lvl',L1)==L1 and m['types'][w['type']].get('ext')))
        hi=sorted(set(w['height'] for w in m['walls'] if w.get('lvl',L1)==L1 and not m['types'][w['type']].get('ext')))
        ok(he==[2650] and hi in ([],[2350]), f'tykkere etasjeskiller innenfor ytterveggene: ytterveggene under står ved overkant, innerveggene kortes inn til underkanten: {he}, {hi}')
        await key('Control+z')

        # --- pipe fra 1. etasje i Ctrl+A og vindusmarkering i 2. etasje ---
        pid=await R('addPost',{'kind':'pipe','x':3000,'y':2000,'dia':300,'z0':0,'z1':9000})
        await pg.evaluate('id=>DNTTegn.level(id)',l2); await key(' '); await key('Control+a'); await pg.wait_for_timeout(60)
        ok(pid in await sel(), 'Ctrl+A i 2. etasje tar med pipa fra 1. etasje')
        await key('Escape'); a=await S(-900,-1000); c=await S(7000,5000)   # start utenfor takutstikket
        await pg.mouse.move(a['x'],a['y']); await pg.mouse.down(); await pg.mouse.move(c['x'],c['y'],steps=6); await pg.mouse.up(); await pg.wait_for_timeout(100)
        ok(pid in await sel(), f'vindusmarkering i 2. etasje tar med pipa: {len(await sel())} valgt')
        await key('Escape'); await R('delete',{'id':pid})

        # --- sletting av etasjer ---
        l3=await R('addLevel',{}); m=await Mo()
        s3=[s for s in m['slabs'] if s['lvl']==l3][0]
        await R('deleteLevel',{'id':l2}); m=await Mo(); s3b=[s for s in m['slabs'] if s['id']==s3['id']]
        ok(s3b and s3b[0].get('paths') and not s3b[0]['walls'], f'dekket i 3. etasje blir frihånd når etasjen under slettes: {s3b and s3b[0].get("paths")}')
        await key('Control+z'); m=await Mo(); ok(len(m['levels'])==3, 'angre henter etasjen tilbake')
        await pg.evaluate('id=>DNTTegn.level(id)',l3)
        await R('deleteLevel',{'id':l3}); m=await Mo()
        ok([r['lvl'] for r in m['roofs']]==[l2] and len(m['roofs'][0]['walls'])==4, f"taket flyttes ned til 2. etasje når 3. etasje slettes: {[r['lvl'] for r in m['roofs']]}")
        ok(await pg.evaluate('DNTTegn.level()')==l2, 'visningen går til etasjen under den slettede')
        # angre når etasjen som vises, ikke finnes lenger
        l3=await R('addLevel',{}); await pg.evaluate('id=>DNTTegn.level(id)',l3); await key('Control+z'); await pg.wait_for_timeout(60)
        cur=await pg.evaluate('DNTTegn.level()'); ok(cur in [l['id'] for l in (await Mo())['levels']], f'angre av ny etasje mens den vises: viser en etasje som finnes ({cur})')
        # påtegning og plassering på arket følger planene når 1. etasje slettes
        await R('addAnnot',{'view':'plan','kind':'text','p':{'x':0,'y':0},'s':'En'})
        await R('addAnnot',{'view':'plan-'+l2,'kind':'text','p':{'x':0,'y':0},'s':'To'})
        await R('setSheet',{'vp':{'plan':{'scale':50},'plan-'+l2:{'scale':20}}})
        await R('deleteLevel',{'id':L1}); m=await Mo()
        vs={a['s']:a['view'] for a in m['annots']}
        ok(vs.get('To')=='plan' and 'En' not in vs and m['sheet']['vp'].get('plan',{}).get('scale')==20 and ('plan-'+l2) not in m['sheet']['vp'], f"påtegning og målestokk følger planen til etasjen som blir 1. etasje: {vs}, {m['sheet']['vp']}")
        await key('Control+z'); await pg.evaluate('id=>DNTTegn.level(id)',L1)

        # --- frihånd: ringmur til stripemur og tilbake ---
        fid=await R('addFound',{'kind':'ring','pts':[{'x':8000,'y':0},{'x':10000,'y':0},{'x':10000,'y':2000},{'x':8000,'y':2000}]})
        await R('updateFound',{'id':fid,'kind':'stripe'}); f1=[f for f in (await Mo())['found'] if f['id']==fid][0]['paths'][0]
        ok(len(f1)==5 and f1[0]==f1[-1], f'ringmur til stripemur går rundt hele figuren: {len(f1)} punkter')
        await R('updateFound',{'id':fid,'kind':'slab'}); f2=[f for f in (await Mo())['found'] if f['id']==fid][0]['paths'][0]
        ok(len(f2)==4, f'stripemur tilbake til såle: {len(f2)} hjørner')
        await R('delete',{'id':fid})

        # --- arket ---
        aid=await R('addAnnot',{'view':'plan','kind':'text','p':{'x':3000,'y':2000},'s':'Gammel','h':3.5})
        await key('a'); await pg.wait_for_timeout(400)
        sh=await pg.evaluate('DNTTegn.sheets()'); svgEl=pg.locator('#sheetWrap svg').first; bb=await svgEl.bounding_box()
        def scr(view,X,Y):
            p=[q for q in sh[0]['place'] if q['view']==view][0]; px,py,pw,ph=p['paper']; k=pw/max(1,(p['x1']-p['x0']))
            return bb['x']+(px+(X-p['x0'])*k)/sh[0]['W']*bb['width'], bb['y']+(py+(p['y1']-Y)*k)/sh[0]['H']*bb['height']
        n0=len((await Mo())['annots'])
        await pg.evaluate('id=>DNTTegn.select(id)',aid); await key('t')
        for X,Y in [(500,500),(2500,500)]: x,y=scr('plan',X,Y); await pg.mouse.click(x,y); await pg.wait_for_timeout(80)
        await key('Delete'); await pg.wait_for_timeout(60)
        ok(len((await Mo())['annots'])==n0, 'Delete midt i et mål sletter ikke noe')
        await key('Backspace'); await key('Backspace'); await key('Backspace'); await pg.wait_for_timeout(60)
        ok(len((await Mo())['annots'])==n0, 'Backspace tar bort punktene og sletter ikke påtegninger')
        await pg.wait_for_timeout(500)
        for X,Y in [(500,500),(2500,500),(2500,-300)]: x,y=scr('plan',X,Y); await pg.mouse.click(x,y); await pg.wait_for_timeout(500)
        dm=[a for a in (await Mo())['annots'] if a['kind']=='dim']
        ok(len(dm)==1 and dm[0]['a']['x']==500, f"etter Backspace begynner målet på nytt: {dm and (dm[0]['a'],dm[0]['b'])}")
        # tall og Enter på arket endrer ikke modellen
        w0=json.dumps((await Mo())['walls']); await key('7'); await key('Enter'); await pg.wait_for_timeout(60)
        ok(json.dumps((await Mo())['walls'])==w0 and await pg.evaluate('DNTTegn.mainView()')=='sheet', 'tall og Enter på arket gjør ingenting')
        # høyreklikk uten punkter avslutter verktøyet
        x,y=scr('plan',1000,1000); await pg.mouse.click(x,y,button='right'); await pg.wait_for_timeout(100)
        ok(not await pg.locator('#props button[data-m=dim].on').count(), 'høyreklikk uten punkter avslutter Mål på arket')
        # klikk på en tekst med Tekst aktiv åpner tekstvinduet, og lager ikke en ny oppå
        n1=len((await Mo())['annots'])
        t=await pg.evaluate("""s=>{const t=[...document.querySelectorAll('#sheetWrap text')].find(x=>x.textContent===s);const r=t.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}}""",'Gammel')
        await key('x'); await pg.mouse.dblclick(t['x'],t['y']); await pg.wait_for_timeout(200)
        ok(len((await Mo())['annots'])==n1 and await pg.locator('#txEd').is_visible(), f"dobbeltklikk på en tekst med Tekst aktiv åpner tekstvinduet: {len((await Mo())['annots'])-n1} nye")
        await key('Escape'); await pg.wait_for_timeout(100)
        ok(not await pg.locator('#txEd').is_visible() and len((await Mo())['annots'])==n1, 'Esc lukker tekstvinduet uten endring')
        # Esc med Fil-menyen åpen lukker menyen og beholder verktøyet
        await key('t'); await pg.evaluate("document.querySelector('#fileMenu').open=true"); await key('Escape'); await pg.wait_for_timeout(60)
        ok(not await pg.evaluate("document.querySelector('#fileMenu').open") and await pg.locator('#props button[data-m=dim].on').count()==1, 'Esc lukker Fil-menyen og lar Mål stå')
        await key('Escape')
        # musehjulet zoomer rundt punktet under musa
        bb=await svgEl.bounding_box(); mx,my=bb['x']+bb['width']*0.4,bb['y']+bb['height']*0.5
        fx=(mx-bb['x'])/bb['width']; fy=(my-bb['y'])/bb['height']
        await pg.mouse.move(mx,my)
        for _ in range(4): await pg.mouse.wheel(0,-200); await pg.wait_for_timeout(60)
        b2=await svgEl.bounding_box(); px,py=b2['x']+fx*b2['width'],b2['y']+fy*b2['height']
        ok(abs(px-mx)<4 and abs(py-my)<4, f'musehjulet zoomer rundt musa: punktet flyttet seg {round(px-mx)}, {round(py-my)} px')
        await key('f'); await key('v')

        ok(not errs, 'ingen feil på siden: '+'; '.join(errs[:3]))
        await b.close()
asyncio.run(main())
