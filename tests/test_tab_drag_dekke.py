"""Rettinger etter kontrollrunde 2 (4. desember 2026): Tab til neste felt i panelet, tomt tallfelt, piltaster og Esc i tallfelt,
dobbeltklikk på mål med Mål-verktøyet, Ctrl+Z og taster mens noe dras, Ctrl+Z midt i et mål, M på tak, gjør om midt i veggkjeden,
Ctrl+S i tekstvinduet, ingen tomme angresteg, dekke og etasjehøyde endrer bare vegger under dekket, piper følger taket og står riktig i 2. etasje,
melding når taket flyttes ned, angre blir i etasjen, avvist type i fundamentpanelet, ledige etasjenavn, stripemur med flere streker,
og arket (Esc i «Tekst for ny», klikk på tekst fra planen, klikk utenfor tekstvinduet, første hjulsteg, Ctrl+Z midt i Flytt, 2,5 = 2.5)."""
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
        await pg.evaluate("window.__saved=[];window.showSaveFilePicker=async o=>{window.__saved.push(o.suggestedName);return{createWritable:async()=>({write:async d=>{},close:async()=>{}})}};0")
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def Rerr(c,a):
            return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        sel=lambda: pg.evaluate('DNTTegn.selection()')
        mv=lambda: pg.evaluate('DNTTegn.mainView()')
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        hud=lambda: pg.evaluate("(document.querySelector('#hud')||{}).textContent||''")
        key=pg.keyboard.press
        for a,bb in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})
        await R('addText',{'x':9500,'y':-6500,'s':'.','h':100}); await R('addText',{'x':-500,'y':5000,'s':'.','h':100})
        await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(100)
        W0=(await Mo())['walls'][0]['id']; L1=(await Mo())['levels'][0]['id']
        async def clk(x,y,button='left'):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=2); await pg.mouse.click(s['x'],s['y'],button=button); await pg.wait_for_timeout(60)
        async def ntexts(): return len((await Mo())['texts'])

        # --- Tab til neste felt etter en endring ---
        await pg.evaluate('id=>DNTTegn.select(id)',W0); await pg.wait_for_timeout(80)
        await pg.click('#props input[data-f=height]'); await key('Control+a'); await pg.keyboard.type('2600'); await key('Tab'); await pg.wait_for_timeout(80)
        a=await pg.evaluate("[document.activeElement.tagName,document.activeElement.dataset.f||'']")
        await pg.keyboard.type('5'); await pg.wait_for_timeout(80)
        ok(a==['INPUT','base'] and await mv()=='plan' and await sel()==[W0] and (await Mo())['walls'][0]['height']==2600, f'Tab etter en endring går til neste felt, og det som skrives havner der: {a}, {await mv()}')
        await key('Escape'); await pg.wait_for_timeout(50)
        ok((await Mo())['walls'][0].get('base',0)==0, 'Esc i neste felt angrer det som ble skrevet der')
        # tomt tallfelt
        await pg.click('#props input[data-f=height]'); await key('Control+a'); await key('Backspace'); await key('Enter'); await pg.wait_for_timeout(80)
        ok((await Mo())['walls'][0]['height']==2600 and 'tall' in await toast() and await pg.input_value('#props input[data-f=height]')=='2600', f'tomt tallfelt settes tilbake med melding: {await toast()}')
        e=await Rerr('updateWall',{'id':W0,'height':-100}); ok(e is not None and (await Mo())['walls'][0]['height']==2600, f'negativ høyde avvises: {e}')
        # piltaster og Esc i et tallfelt
        await pg.click('#props input[data-f=height]'); await key('ArrowUp'); await key('ArrowUp'); await key('Escape'); await pg.wait_for_timeout(100)
        ok((await Mo())['walls'][0]['height']==2600 and await pg.input_value('#props input[data-f=height]')=='2600', f"Esc etter piltaster setter tilbake: {(await Mo())['walls'][0]['height']}")
        await R('updateWall',{'id':W0,'height':2400})

        # --- ingen tomme angresteg ---
        await R('setName',{'name':'Før'}); await R('setName',{'name':'Før'}); await key('Escape'); await key('Control+z'); await pg.wait_for_timeout(50)
        ok((await Mo())['name']=='Test', 'en kommando som ikke endrer noe, gir ikke angresteg')

        # --- Ctrl+Z og taster mens noe dras ---
        await R('addText',{'x':3000,'y':2000,'s':'Merk','h':200}); n0=await ntexts()
        await pg.evaluate('id=>DNTTegn.select(id)',W0); s=await S(6000,0); await pg.mouse.move(s['x'],s['y']); await pg.mouse.down()
        await key('Control+z'); s2=await S(6000,-800); await pg.mouse.move(s2['x'],s2['y'],steps=5); await pg.mouse.up(); await pg.wait_for_timeout(80)
        m=await Mo(); ok(await ntexts()==n0 and m['walls'][0]['b']['x']==6000 and m['walls'][0]['b']['y']==0, f"Ctrl+Z med musa nede avbryter draget og angrer ikke steget før: tekster {await ntexts()}, hjørne {m['walls'][0]['b']}")
        await key('Control+z'); ok(await ntexts()==n0-1, 'neste Ctrl+Z angrer teksten (ingen tomt steg fra draget)'); await key('Control+y')
        await pg.evaluate('id=>DNTTegn.select(id)',W0); s=await S(3000,0); await pg.mouse.move(s['x'],s['y']); await pg.mouse.down(); s2=await S(3000,-500); await pg.mouse.move(s2['x'],s2['y'],steps=5)
        await key('r'); await key('PageUp'); v=await mv(); t=await toast(); await pg.mouse.up(); await pg.wait_for_timeout(80)
        ok(v=='plan' and 'Slipp musa' in t, f'R og PgUp venter mens en vegg dras: {v}, {t}')
        await key('Control+z')
        # Ctrl+Z midt i et mål
        await key('t'); await clk(500,500); await key('Control+z'); await pg.wait_for_timeout(50)
        ok(await ntexts()==n0 and 'andre punkt' not in await hud(), f'Ctrl+Z midt i et mål tar bort målet og angrer ikke steget før: {await ntexts()} tekster')
        # dobbeltklikk på et mål med Mål-verktøyet
        did=await R('addDim',{'kind':'lin','p1':{'x':0,'y':-1000},'p2':{'x':6000,'y':-1000},'off':0})
        s=await S(3000,-1000); await pg.mouse.dblclick(s['x'],s['y']); await pg.wait_for_timeout(150)
        ed=await pg.locator('#txEd').count(); await key('Escape'); await pg.wait_for_timeout(50)
        ok(ed==1 and 'andre punkt' not in await hud(), f'dobbeltklikk på et mål med Mål åpner tekstvinduet og etterlater ikke et halvt mål: {await hud()}')
        await key('Escape'); await key(' ')

        # --- M på et tak, gjør om midt i veggkjeden ---
        rid=await R('addRoof',{'wall':W0,'kind':'gable','pitch':27})
        await key('r'); await key(' '); await pg.evaluate('id=>DNTTegn.select(id)',rid); await key('m'); await clk(3000,2000); await pg.wait_for_timeout(50)
        ok('følger veggene' in await toast(), f'M på et tak gir melding: {await toast()}')
        await key('Escape'); await key('v')
        await key('w'); await clk(9000,1000); await clk(9000,3000); await clk(11000,3000); nw=len((await Mo())['walls'])
        await key('Control+z'); await key('Control+y'); await pg.wait_for_timeout(50)
        ok(len((await Mo())['walls'])==nw-1 and 'Avslutt' in await toast(), f'gjør om midt i veggkjeden venter til kjeden er avsluttet: {await toast()}')
        await key('Escape'); await key('Escape'); await key(' ')

        # --- Ctrl+S i tekstvinduet lagrer teksten og fila ---
        s=await S(3000,2000); await pg.mouse.dblclick(s['x'],s['y']); await pg.wait_for_timeout(150)
        await pg.keyboard.type('Ny'); await key('Control+s'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#txEd').count()==0 and 'Ny' in [t['s'] for t in (await Mo())['texts']] and len(await pg.evaluate('window.__saved'))==1, f"Ctrl+S i tekstvinduet lagrer teksten og fila: {await pg.evaluate('window.__saved')}")

        # --- dekke og etasjehøyde endrer bare vegger under dekket ---
        for a,bb in [((8000,0),(10000,0)),((10000,0),(10000,2000)),((10000,2000),(8000,2000)),((8000,2000),(8000,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})
        m=await Mo(); hus=[w['id'] for w in m['walls'][:4]]; bod=[w['id'] for w in m['walls'] if w['a']['x']>=8000]
        # pipe midt i bygget, over taket
        pid=await R('addPost',{'kind':'pipe','x':3000,'y':2000,'dia':300,'z0':0,'z1':4400})
        l2=await R('addLevel',{}); m=await Mo()
        # boden skal være i én etasje: kopiene av veggene og dekket over den tas bort
        ids=[w['id'] for w in m['walls'] if w['lvl']==l2 and w['a']['x']>=8000]; ids+=[s['id'] for s in m['slabs'] if s['lvl']==l2 and set(s['walls'])<=set(bod)]
        await R('delete',{'ids':ids}); m=await Mo()
        ok(m['roofs'][0]['lvl']==l2 and [q for q in m['posts'] if q['id']==pid][0]['z1']==4400+2650 and 'Pipa' in await toast(), f"pipa forlenges når taket flyttes opp: {[q for q in m['posts'] if q['id']==pid][0]['z1']}, {await toast()}")
        sl=[s for s in m['slabs'] if s['lvl']==l2][0]
        await R('updateSlab',{'id':sl['id'],'thick':300}); m=await Mo(); H={w['id']:w['height'] for w in m['walls']}
        ok(all(H[i]==2650 for i in hus) and all(H[i]==2400 for i in bod), f'tykkere dekke innenfor ytterveggene: ytterveggene i hytta står ved overkant, boden (dekket slettet) er tilbake på 2400 (hytta {H[hus[0]]}, boden {H[bod[0]]})')
        await pg.evaluate('id=>DNTTegn.level(id)',l2); await key('Control+z'); await pg.wait_for_timeout(50)
        ok(await pg.evaluate('DNTTegn.level()')==l2, 'angre av dekketykkelse i 2. etasje blir stående i 2. etasje')
        await R('updateLevel',{'id':l2,'z':3000}); m=await Mo(); H={w['id']:w['height'] for w in m['walls']}
        ok(all(H[i]==3000 for i in hus) and all(H[i]==2400 for i in bod) and [q for q in m['posts'] if q['id']==pid][0]['z1']==4400+3000, f"høyere 2. etasje: hytta {H[hus[0]]}, boden {H[bod[0]]}, pipa {[q for q in m['posts'] if q['id']==pid][0]['z1']}")
        await key('Control+z')
        # samme høyde gir ikke angresteg
        await R('addText',{'x':1000,'y':1000,'s':'Sist','h':200}); await R('updateLevel',{'id':l2,'z':(await Mo())['levels'][1]['z']}); await key('Control+z')
        ok('Sist' not in [t['s'] for t in (await Mo())['texts']], 'samme etasjehøyde gir ikke angresteg')
        # pipe tegnet med verktøyet i 2. etasje står fra gulvet i etasjen
        await pg.evaluate('id=>DNTTegn.level(id)',l2); await key('p'); await key('Tab'); np0=len((await Mo())['posts']); await clk(1500,1000); await pg.wait_for_timeout(50)
        q=(await Mo())['posts'][-1]; ok(len((await Mo())['posts'])==np0+1 and q['kind']=='pipe' and 3000<q['z1']<5500, f"pipe i 2. etasje får høyde fra gulvet i etasjen: z1={q['z1']}")
        await key('Escape'); await key(' ')
        # tom høyde for en etasje settes tilbake
        await pg.evaluate("DNTTegn.select([])"); await clk(-300,-3000); await pg.wait_for_timeout(100)
        f=f'#props input[data-lz="{l2}"]'
        if await pg.locator(f).count():
            z0=(await Mo())['levels'][1]['z']; await pg.click(f); await key('Control+a'); await key('Backspace'); await key('Enter'); await pg.wait_for_timeout(80)
            ok((await Mo())['levels'][1]['z']==z0 and 'tall' in await toast(), f'tom etasjehøyde settes tilbake: {await toast()}')
        else: ok(False,'fant ikke høydefeltet for 2. etasje i prosjektpanelet')
        # ledige etasjenavn og melding når taket flyttes ned
        l3=await R('addLevel',{}); await R('deleteLevel',{'id':l2}); l4=await R('addLevel',{})
        names=[l['name'] for l in (await Mo())['levels']]; ok(len(set(names))==len(names), f'etasjene får ulike navn: {names}')
        await R('deleteLevel',{'id':l4}); ok('flyttet ned' in await toast(), f'melding når taket flyttes ned: {await toast()}')
        await key('Control+z'); await key('Control+z'); await key('Control+z'); await key('Control+z')

        # --- fundament: avvist type gir melding, ikke sidefeil, og stripemur med flere streker ---
        await pg.evaluate('id=>DNTTegn.level(id)',L1)
        fid=await R('addFound',{'kind':'stripe','pts':[{'x':12000,'y':0},{'x':14000,'y':0}]})
        await key('g'); await pg.evaluate('id=>DNTTegn.select(id)',fid); await pg.wait_for_timeout(80)
        n_err=len(errs); await pg.select_option('#props select[data-f=kind]','slab'); await pg.wait_for_timeout(120)
        k=[f for f in (await Mo())['found'] if f['id']==fid][0]['kind']
        ok(k=='stripe' and len(errs)==n_err and await pg.input_value('#props select[data-f=kind]')=='stripe', f"avvist type i fundamentpanelet: {k}, lista {await pg.input_value('#props select[data-f=kind]')}, feil {errs[n_err:]}")
        f2=await R('addFound',{'kind':'stripe','paths':[[{'x':12000,'y':3000},{'x':14000,'y':3000},{'x':14000,'y':4000}],[{'x':15000,'y':3000},{'x':16000,'y':3000}]]})
        e=await Rerr('updateFound',{'id':f2,'kind':'ring'}); ok(e and 'streker' in e, f'stripemur med flere streker blir ikke lukket: {e}')
        await key('v')

        # --- arket ---
        await R('addText',{'x':1500,'y':3000,'s':'Planekst','h':250})
        aid=await R('addAnnot',{'view':'plan','kind':'text','p':{'x':3000,'y':1000},'s':'Gammel','h':2.5})
        await key('a'); await pg.wait_for_timeout(400); await key('Escape'); await key('Escape')
        svgEl=pg.locator('#sheetWrap svg').first
        async def text_pos(s):
            return await pg.evaluate("""s=>{const t=[...document.querySelectorAll('#sheetWrap text')].find(x=>x.textContent===s);if(!t)return null;const r=t.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}}""",s)
        # Esc i «Tekst for ny»
        if await pg.locator('#annS').count():
            old=await pg.input_value('#annS'); await pg.click('#annS'); await key('End'); await pg.keyboard.type(' KASTES'); await key('Escape')
            await key('x'); na=len((await Mo())['annots']); pp=await text_pos('Gammel'); await pg.mouse.click(pp['x']+80,pp['y']+60); await pg.wait_for_timeout(150)
            an=(await Mo())['annots']; ok(len(an)==na+1 and an[-1]['s']==old, f"Esc i «Tekst for ny» gjelder også neste tekst: {an[-1]['s'] if an else None}")
            await key('Control+z'); await pg.wait_for_timeout(500)
        else: ok(False,'fant ikke feltet Tekst for ny')
        # klikk på tekst fra planen med Tekst aktiv åpner den
        na=len((await Mo())['annots']); pp=await text_pos('Planekst'); await pg.mouse.click(pp['x'],pp['y']); await pg.wait_for_timeout(150)
        ok(await pg.locator('#txEd').count()==1 and len((await Mo())['annots'])==na, 'klikk på tekst fra planen med Tekst aktiv åpner tekstvinduet')
        await pg.keyboard.type('X'); await pg.wait_for_timeout(500)
        # klikk utenfor tekstvinduet lagrer og lager ikke en ny tekst
        pp2=await text_pos('Gammel'); await pg.mouse.click(pp2['x']+150,pp2['y']+120); await pg.wait_for_timeout(150)
        ok(len((await Mo())['annots'])==na and any(t['s'].endswith('X') for t in (await Mo())['texts']), 'klikk utenfor tekstvinduet lagrer, uten ny påtegning')
        # 2,5 er det samme som 2.5
        await pg.wait_for_timeout(500); await key(' '); pp=await text_pos('Gammel'); await pg.mouse.dblclick(pp['x'],pp['y']); await pg.wait_for_timeout(150)
        await key('Tab'); await key('Control+a'); await pg.keyboard.type('2,5'); await key('Enter'); await pg.wait_for_timeout(80)
        await key('Control+z'); ok(not any(t['s'].endswith('X') for t in (await Mo())['texts']), '2,5 for 2.5 i tekstvinduet gir ikke angresteg')
        await key('Control+y')
        # Ctrl+Z midt i Flytt på arket
        await pg.evaluate('id=>DNTTegn.select(id)',aid); await key('m'); pp=await text_pos('Gammel'); await pg.mouse.click(pp['x'],pp['y']); await pg.wait_for_timeout(80)
        nt=await ntexts(); await key('Control+z'); await pg.wait_for_timeout(80)
        ok(await ntexts()==nt and aid in [a['id'] for a in (await Mo())['annots']], 'Ctrl+Z midt i Flytt på arket tar bort basispunktet og angrer ikke steget før')
        await key('Escape'); await key('Escape')
        # første hjulsteg fra Tilpass i nedre del av arket
        await key('f'); await pg.wait_for_timeout(100); bb=await svgEl.bounding_box()
        mx,my=bb['x']+bb['width']*0.5,bb['y']+bb['height']*0.85; fx=(mx-bb['x'])/bb['width']; fy=(my-bb['y'])/bb['height']
        await pg.mouse.move(mx,my); await pg.mouse.wheel(0,-100); await pg.wait_for_timeout(100)
        b2=await svgEl.bounding_box(); px,py=b2['x']+fx*b2['width'],b2['y']+fy*b2['height']
        ok(abs(px-mx)<3 and abs(py-my)<3, f'første hjulsteg fra Tilpass holder punktet under musa: {round(px-mx,1)}, {round(py-my,1)} px')
        await key('f'); await key('v')

        ok(not errs, 'ingen feil på siden: '+'; '.join(errs[:3]))
        await b.close()
asyncio.run(main())
