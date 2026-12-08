"""Rettinger etter kontrollrunde 3 (5. desember 2026): nytt tall etter en operasjon som ikke endret noe, tomt tall i tekstvinduet,
Tab og Esc i tekstvinduet, Esc etter piltaster i et tallfelt (ingen ekstra angresteg), klikk på en knapp rett etter skriving i et felt,
Tab fra et felt til en avkrysningsboks, avvist verdi settes tilbake med en gang, dobbeltklikk på vegg med Mål, lengde 0 i veggkjeden,
negativ veggtykkelse, ett dekke per bygg, piper som bare forlenges når de går gjennom etasjen, pipa kortes inn når en etasje slettes,
angre av etasjehøyde blir i etasjen, dekke med overkant ulik 0, stripemur under én vegg, Ctrl+Z mens noe dras på arket og hjulzoom
når arket er mindre enn vinduet."""
import asyncio, os, sys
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
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        key=pg.keyboard.press
        async def clk(x,y,button='left'):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=2); await pg.mouse.click(s['x'],s['y'],button=button); await pg.wait_for_timeout(60)
        async def hover(x,y):
            s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=3); await pg.wait_for_timeout(40)
        def wall(m,i): return [w for w in m['walls'] if w['id']==i][0]
        def post(m,i): return [q for q in m['posts'] if q['id']==i][0]
        ae=lambda: pg.evaluate("[document.activeElement.tagName,document.activeElement.type||'',document.activeElement.id||document.activeElement.dataset.f||document.activeElement.dataset.i||'']")

        hus=[]
        for a,bb in [((0,0),(6000,0)),((6000,0),(6000,4000)),((6000,4000),(0,4000)),((0,4000),(0,0))]:
            hus.append(await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400}))
        IV=await R('addWall',{'a':{'x':3500,'y':125},'b':{'x':3500,'y':3875},'type':'iv','height':2400})
        TX=await R('addText',{'x':1500,'y':1000,'s':'Inngang','h':250})
        await R('addText',{'x':13500,'y':-6500,'s':'.','h':100}); await R('addText',{'x':-3500,'y':7000,'s':'.','h':100})
        await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(100)
        W0=hus[0]

        # --- nytt tall etter en operasjon som ikke endret noe ---
        await pg.evaluate('id=>DNTTegn.select(id)',IV); await key('m'); await clk(3500,2000); await hover(5000,2000)
        await pg.keyboard.type('500'); await key('Enter'); await pg.wait_for_timeout(60); x1=wall(await Mo(),IV)['a']['x']
        await pg.keyboard.type('0'); await key('Enter'); await pg.wait_for_timeout(60); x2=wall(await Mo(),IV)['a']['x']
        await pg.keyboard.type('700'); await key('Enter'); await pg.wait_for_timeout(60); x3=wall(await Mo(),IV)['a']['x']
        ok((x1,x2,x3)==(4000,3500,4200), f'nytt tall virker også etter et tall som ga samme modell: {x1}, {x2}, {x3}')
        await key('Control+z'); await pg.wait_for_timeout(50)
        ok(wall(await Mo(),IV)['a']['x']==3500 and TX in [t['id'] for t in (await Mo())['texts']], 'ett Ctrl+Z tar bort flyttingen, steget før står')
        await key('Escape'); await key(' ')

        # --- tekstvinduet: tomt tall, Tab rundt, Esc uten fokus ---
        s=await S(1500,1000); await pg.mouse.dblclick(s['x'],s['y']); await pg.wait_for_timeout(150)
        await key('Tab'); a1=await ae(); await key('Tab'); a2=await ae()
        ok(await pg.locator('#txEd').count()==1 and a1[2]=='1' and a2[2]=='0', f'Tab går rundt mellom feltene i tekstvinduet: {a1}, {a2}')
        await key('Tab'); await key('Control+a'); await key('Backspace'); await key('Enter'); await pg.wait_for_timeout(80)
        t=[t for t in (await Mo())['texts'] if t['id']==TX][0]
        ok(t['h']==250 and 'tall' in await toast(), f"tom høyde i tekstvinduet gir melding og lagres ikke: h={t['h']}, {await toast()}")
        s=await S(1500,1000); await pg.mouse.dblclick(s['x'],s['y']); await pg.wait_for_timeout(150)
        await pg.evaluate('document.activeElement.blur()'); await key('Escape'); await pg.wait_for_timeout(50)
        ok(await pg.locator('#txEd').count()==0, 'Esc lukker tekstvinduet også når feltene har mistet fokus')
        e=await Rerr('updateText',{'id':TX,'h':-200}); ok(e is not None, f'negativ teksthøyde avvises: {e}')

        # --- Esc etter piltaster gir ikke ekstra angresteg ---
        await R('setName',{'name':'N1'}); await pg.evaluate('id=>DNTTegn.select(id)',IV); await pg.wait_for_timeout(80)
        await pg.click('#props input[data-f=height]'); await key('ArrowUp'); await key('ArrowUp'); await key('ArrowUp'); await pg.wait_for_timeout(50)
        hh=wall(await Mo(),IV)['height']; await key('Escape'); await pg.wait_for_timeout(80); h2=wall(await Mo(),IV)['height']
        await key('Control+z'); await pg.wait_for_timeout(50); m=await Mo()
        ok(hh>2400 and h2==2400 and wall(m,IV)['height']==2400 and m['name']=='Test', f"Esc etter piltaster setter tilbake, og Ctrl+Z angrer steget før feltet: {hh}, {h2}, {wall(m,IV)['height']}, {m['name']}")
        await key('Control+y'); await key('Escape')

        # --- klikk på en knapp rett etter skriving i et felt ---
        await key('w'); await clk(9000,6000); nw=len((await Mo())['walls'])
        await pg.click('#props input[data-f=len]'); await key('Control+a'); await pg.keyboard.type('2500')
        bx=await pg.locator('#props [data-a=add]').bounding_box(); await pg.mouse.move(bx['x']+bx['width']/2,bx['y']+bx['height']/2)
        await pg.mouse.down(); await pg.wait_for_timeout(110); await pg.mouse.up(); await pg.wait_for_timeout(100)
        m=await Mo(); ok(len(m['walls'])==nw+1 and abs(m['walls'][-1]['b']['x']-m['walls'][-1]['a']['x'])==2500, f"knappen virker med første klikk etter skriving i et felt: {len(m['walls'])-nw} vegg")
        await key('Escape'); await key('Escape'); await key('Control+z'); await key(' ')

        # --- avvist verdi settes tilbake med en gang, også når fokus er i neste felt ---
        await pg.evaluate('id=>DNTTegn.select(id)',W0); await pg.wait_for_timeout(80)
        await pg.click('#props input[data-f=base]'); await key('Control+a'); await pg.keyboard.type('3000'); await key('Tab'); await pg.wait_for_timeout(150)
        v=await pg.input_value('#props input[data-f=base]')
        ok(v in ('0','') and wall(await Mo(),W0).get('base',0)==0 and 'underkanten' in await toast(), f'avvist underkant står ikke igjen i feltet: «{v}», {await toast()}')
        await key('Escape'); await key('Escape')

        # --- Tab fra et tallfelt til en avkrysningsboks ---
        rid=await R('addRoof',{'wall':W0,'kind':'gable','pitch':27}); await key('r'); await key(' '); await pg.evaluate('id=>DNTTegn.select(id)',rid); await pg.wait_for_timeout(100)
        await pg.click('#props input[data-f=eaveH]'); await key('Control+a'); await pg.keyboard.type('2700'); await key('Tab'); await pg.wait_for_timeout(150)
        a=await ae(); ok(a[1]=='checkbox' and a[2]=='rAuto', f'Tab fra rafthøyde havner i avkrysningsboksen: {a}')
        await key('Escape'); await key('Escape'); await pg.evaluate("DNTTegn.run('delete',{ids:[DNTTegn.model().roofs[0].id]})"); await key('v')

        # --- dobbeltklikk på en vegg med Mål, lengde 0 i veggkjeden, negativ veggtykkelse ---
        await key('t'); nd=len((await Mo())['dims']); s=await S(1500,0); await pg.mouse.dblclick(s['x'],s['y']); await pg.wait_for_timeout(150)
        ok(len((await Mo())['dims'])==nd+1, f"dobbeltklikk på en vegg med Mål lager ett mål: {len((await Mo())['dims'])-nd}")
        await key('Escape'); await key('Escape')
        await key('w'); await clk(9000,0); await clk(11000,0); nw=len((await Mo())['walls']); await pg.keyboard.type('0'); await key('Enter'); await pg.wait_for_timeout(60)
        m=await Mo(); ok(len(m['walls'])==nw and all(w['a']!=w['b'] for w in m['walls']) and 'over 0' in await toast(), f'0 som nytt tall i veggkjeden lager ingen vegg: {await toast()}')
        await key('Escape'); await key('Escape'); await key('Control+z'); await key(' ')
        e=await Rerr('setType',{'key':'yv','t':-200}); ok(e is not None and (await Mo())['types']['yv']['t']==250, f'negativ veggtykkelse avvises: {e}')

        # --- to bygg: ett dekke per bygg, og begge følger etasjehøyden ---
        bod=[]
        for a,bb in [((8000,0),(10000,0)),((10000,0),(10000,2000)),((10000,2000),(8000,2000)),((8000,2000),(8000,0))]:
            bod.append(await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400}))
        P1=await R('addPost',{'kind':'pipe','x':2000,'y':2000,'dia':300,'z0':0,'z1':4400})
        P2=await R('addPost',{'kind':'pipe','x':-3000,'y':-3000,'dia':300,'z0':0,'z1':3500})
        l2=await R('addLevel',{}); m=await Mo(); sl2=[s for s in m['slabs'] if s['lvl']==l2]
        ok(len(sl2)==2, f'ny etasje over to bygg gir ett dekke per bygg: {len(sl2)}')
        await pg.evaluate('id=>DNTTegn.level(id)',l2)
        await R('updateLevel',{'id':l2,'z':3000}); m=await Mo()
        ok(all(wall(m,i)['height']==3000 for i in hus+bod) and wall(m,IV)['height']==2750, f'begge byggene følger etasjehøyden (ytterveggene til overkant av dekket, innerveggen til underkant): hytta {wall(m,hus[0])["height"]}, boden {wall(m,bod[0])["height"]}, innervegg {wall(m,IV)["height"]}')
        ok(post(m,P1)['z1']==4750 and post(m,P2)['z1']==3500, f"bare pipa i bygget forlenges: {post(m,P1)['z1']}, frittstående {post(m,P2)['z1']}")
        await key('Control+z'); await pg.wait_for_timeout(50)
        ok(await pg.evaluate('DNTTegn.level()')==l2 and wall(await Mo(),hus[0])['height']==2650, 'angre av etasjehøyden mens 2. etasje vises, blir stående i 2. etasje')
        # dekke med overkant ulik 0
        hs=[s for s in sl2 if any(x in hus for x in s['walls'])][0]
        await R('updateSlab',{'id':hs['id'],'top':100}); h1=wall(await Mo(),hus[0])['height']
        await R('updateLevel',{'id':l2,'z':3000}); h2=wall(await Mo(),hus[0])['height']
        ok(h1==2750 and h2==3100, f'dekke med overkant 100: ytterveggene følger både overkanten av dekket og etasjehøyden: {h1}, {h2}')
        await key('Control+z'); await key('Control+z'); await R('deleteLevel',{'id':l2}); await pg.evaluate('id=>DNTTegn.level(id)',(await Mo())['levels'][0]['id'])

        # --- pipa forlenges med taket og kortes inn når etasjen slettes ---
        await R('addRoof',{'wall':W0,'kind':'gable','pitch':27})
        l2=await R('addLevel',{}); z_up=post(await Mo(),P1)['z1']
        await R('deleteLevel',{'id':l2}); z_dn=post(await Mo(),P1)['z1']; t=await toast()
        ok(z_up==4400+2650 and z_dn==4400 and 'kortet inn' in t, f'pipa følger taket opp og ned: {z_up}, {z_dn}, {t}')

        # --- stripemur under én vegg kan ikke bli ringmur ---
        fid=await R('addFound',{'kind':'stripe','wall':IV}); await key('g'); await pg.evaluate('id=>DNTTegn.select(id)',fid); await pg.wait_for_timeout(80)
        n_err=len(errs); await key('Tab'); await pg.wait_for_timeout(80)
        k=[f for f in (await Mo())['found'] if f['id']==fid][0]['kind']
        ok(k=='stripe' and 'lukker' in await toast() and len(errs)==n_err, f'stripemur under én vegg blir ikke lukket fundament: {k}, {await toast()}')
        f2=await R('addFound',{'kind':'stripe','walls':hus}); e=await Rerr('updateFound',{'id':f2,'kind':'ring'})
        ok(e is None, f'stripemur under ytterveggene kan bli ringmur: {e}')
        await key('v')

        # --- arket: Ctrl+Z mens en påtegning dras ---
        await R('setName',{'name':'Steg'}); aid=await R('addAnnot',{'view':'plan','kind':'text','p':{'x':3000,'y':1000},'s':'Gammel','h':2.5})
        await key('a'); await pg.wait_for_timeout(400); await key('Escape'); await key('Escape')
        async def text_pos(s):
            return await pg.evaluate("""s=>{const t=[...document.querySelectorAll('#sheetWrap text')].find(x=>x.textContent===s);if(!t)return null;const r=t.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}}""",s)
        pp=await text_pos('Gammel'); p0=[a for a in (await Mo())['annots'] if a['id']==aid][0]['p']
        await pg.mouse.move(pp['x'],pp['y']); await pg.mouse.down(); await pg.mouse.move(pp['x']+30,pp['y']+20,steps=4)
        await key('Control+z'); await pg.mouse.move(pp['x']+60,pp['y']+40,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(100)
        m=await Mo(); p1=[a for a in m['annots'] if a['id']==aid][0]['p']
        ok(m['name']=='Steg' and p1==p0, f"Ctrl+Z mens en påtegning dras avbryter draget og angrer ikke steget før: {m['name']}, {p0} -> {p1}")

        # --- hjulzoom når arket er mindre enn vinduet ---
        svgEl=pg.locator('#sheetWrap .sheet svg').first
        async def drift(w,h,fxs,fys,n=3):
            await pg.set_viewport_size({'width':w,'height':h}); await pg.wait_for_timeout(200); await key('f'); await pg.wait_for_timeout(150)
            bb=await svgEl.bounding_box(); mx,my=bb['x']+bb['width']*fxs,bb['y']+bb['height']*fys; await pg.mouse.move(mx,my); worst=0
            for i in range(n):
                await pg.mouse.wheel(0,-100); await pg.wait_for_timeout(120); b2=await svgEl.bounding_box()
                worst=max(worst,abs(b2['x']+fxs*b2['width']-mx),abs(b2['y']+fys*b2['height']-my))
            for i in range(n):
                await pg.mouse.wheel(0,100); await pg.wait_for_timeout(120); b2=await svgEl.bounding_box()
                worst=max(worst,abs(b2['x']+fxs*b2['width']-mx),abs(b2['y']+fys*b2['height']-my))
            return round(worst,1)
        for (w,h,fx,fy) in [(1100,900,0.5,0.5),(1280,1300,0.5,0.9),(2560,1300,0.05,0.5),(2560,1300,0.95,0.5),(1500,900,0.5,0.85)]:
            d=await drift(w,h,fx,fy); ok(d<2, f'hjulzoom inn og ut holder punktet under musa ({w}x{h}, {fx},{fy}): {d} px')
        await key('f'); await pg.wait_for_timeout(100)
        st=await pg.evaluate("(()=>{const b=document.querySelector('#sheetWrap');return[b.classList.contains('zoomed'),b.style.paddingLeft,b.style.paddingRight]})()")
        ok(st==[False,'',''], f'Tilpass tar bort luften fra zoomen: {st}')
        await pg.set_viewport_size({'width':1500,'height':900}); await key('v')

        ok(not errs, 'ingen feil på siden: '+'; '.join(errs[:3]))
        await b.close()
asyncio.run(main())
