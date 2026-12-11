"""Omvisningen «Vis meg rundt» (076_tur.js): Hjelp-menyen og lenkene til guiden, alle stegene med Enter og med knappene,
rammen rundt riktig element, Tak-modulen i ett steg og tilbake etterpå, Esc, tastene går ikke til verktøyene, musa utenfor kortet
endrer ikke tegningen, modellen og angrestakken er uendret, og kortet for første besøk vises ikke under testene."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
# elementene hvert steg peker på (id, eller taggen når elementet ikke har id), tom liste = midt i vinduet
# rammen glir til målet (transition), så testen leser målene rammen får, ikke der den er akkurat nå
BOKS='''const BOKS=()=>{const s=document.querySelector('#turBoks').style,l=parseFloat(s.left),t=parseFloat(s.top);return{left:l,top:t,right:l+parseFloat(s.width),bottom:t+parseFloat(s.height)}};'''
MAAL=[[],['modes'],['tools'],['tools'],['hud'],['aside'],['v3'],['props'],['bPanelHide'],['fileMenu'],['lvlSel','bUndo','bRedo'],['snapMenu','bFeedback'],['helpMenu'],[]]
TAK=3
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        st=lambda: pg.evaluate('DNTTegn._tur.state()')
        modell=lambda: pg.evaluate('JSON.stringify(DNTTegn.model())')

        # --- første besøk: ikke under testene (navigator.webdriver), men kan vises med tving ---
        await pg.evaluate("localStorage.removeItem('dnttegn.tur')")
        ok(await pg.evaluate('DNTTegn._tur.hilsen()')==False, 'kortet for første besøk vises ikke når navigator.webdriver er satt')
        # programmet viser kortet 1,5 s etter oppstart (setTimeout i 076_tur.js), så her må testen vente
        await pg.wait_for_timeout(1700)
        ok(await pg.locator('#turHilsen').count()==0 and await pg.evaluate("localStorage.getItem('dnttegn.tur')") is None, 'ingen hilsen etter oppstart under testene, og ingenting lagret')
        ok(await pg.evaluate('DNTTegn._tur.hilsen({tving:true})')==True and await pg.locator('#turHilsen').is_visible(), 'med tving vises kortet')
        ok('Vis meg rundt' in await pg.locator('#turHilsen').text_content() and await pg.evaluate("localStorage.getItem('dnttegn.tur')")=='1', 'kortet tilbyr omvisningen og huskes i localStorage')
        await pg.click('#turHilsenNei'); await neste_bilde(pg)
        ok(await pg.locator('#turHilsen').count()==0, 'Nei takk fjerner kortet')

        # --- utgangspunktet: Plan med Vegg valgt ---
        await pg.keyboard.press('w'); await neste_bilde(pg)
        s0=await st(); m0=await modell(); h0=await pg.evaluate('DNTTegn._hist()')
        ok(s0['vis']=='plan' and s0['tool']=='wall' and s0['i']==-1, 'start i Plan med Vegg')

        # --- Hjelp-menyen ---
        await pg.click('#bHelp'); await neste_bilde(pg)
        ok(await pg.evaluate("document.querySelector('#helpMenu').open") and await pg.locator('#bTur').is_visible(), 'Hjelp åpner menyen med Vis meg rundt')
        href=lambda sel: pg.locator(sel).get_attribute('href')
        ok(await href('#aGuide')=='hjelp/tutorial-anneks.html' and await href('#aGuidePdf')=='hjelp/tutorial-anneks.pdf' and await href('#aHjelp')=='hjelp/', 'menyen lenker til guiden (nett og PDF) og bruksanvisningen')
        ok(await href('#aFilm')=='hjelp/dnt-tegn.mp4' and await href('#aFilmClaude')=='hjelp/dnt-tegn-claude.mp4' and all(os.path.isfile(os.path.join(ROOT,'hjelp',f)) for f in ['dnt-tegn.mp4','dnt-tegn-claude.mp4']), 'menyen lenker til de to filmene, og filene finnes')
        ok(all([await pg.locator(s).get_attribute('target')=='_blank' for s in ['#aGuide','#aGuidePdf','#aFilm','#aFilmClaude','#aHjelp']]), 'lenkene åpnes i ny fane')
        await pg.keyboard.press('Escape'); await neste_bilde(pg)
        ok(not await pg.evaluate("document.querySelector('#helpMenu').open") and (await st())['tool']=='wall', 'Esc lukker menyen uten å avslutte verktøyet')
        await pg.click('#bHelp'); await pg.click('#bTur'); await neste_bilde(pg)
        s=await st()
        ok(s['i']==0 and s['n']==len(MAAL) and await pg.locator('#turKort').is_visible(), f'Vis meg rundt starter omvisningen ({s["n"]} steg)')
        ok(not await pg.evaluate("document.querySelector('#helpMenu').open"), 'menyen lukkes når omvisningen starter')

        async def sjekk_steg(i, hvordan):
            s=await st()
            ok(s['i']==i and s['maal']==MAAL[i], f'{hvordan}: steg {i+1} «{s["tittel"]}» peker på {s["maal"] or "midten"}')
            kort=await pg.evaluate("(()=>{const r=document.querySelector('#turKort').getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]})()")
            ok(kort[0]>=0 and kort[1]>=0 and kort[2]<=1500 and kort[3]<=900, f'{hvordan}: kortet i steg {i+1} er inne i vinduet')
            if MAAL[i]:
                synlig=all([await pg.locator('#'+m if m!='aside' else 'aside').first.is_visible() for m in MAAL[i]])
                # rammen ligger rundt alle elementene steget peker på
                inni=await pg.evaluate('''ids=>{'''+BOKS+'''const b=BOKS();
                  return ids.every(id=>{const r=(document.getElementById(id)||document.querySelector(id)).getBoundingClientRect();
                  return r.left>=b.left-1&&r.top>=b.top-1&&Math.min(r.right,innerWidth)<=b.right+1&&Math.min(r.bottom,innerHeight)<=b.bottom+1})}''', MAAL[i])
                ok(synlig and inni, f'{hvordan}: steg {i+1} har synlig mål med rammen rundt')
                # kortet dekker ikke målet
                over=await pg.evaluate('''()=>{'''+BOKS+'''const a=document.querySelector('#turKort').getBoundingClientRect(),b=BOKS();
                  return!(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom)}''')
                ok(not over, f'{hvordan}: kortet dekker ikke målet i steg {i+1}')
            if i==TAK:
                ok(s['vis']=='roof' and await pg.locator('#palT').text_content()=='Tak' and await pg.locator('#tools [data-k="roof:gable"]').is_visible(), f'{hvordan}: steg {i+1} viser Tak-modulen med takverktøyene')
            else:
                ok(s['vis']=='plan' and s['tool']=='wall', f'{hvordan}: steg {i+1} er i Plan med Vegg')

        # --- alle stegene med Enter, og w gjør ingenting ---
        for i in range(len(MAAL)):
            await sjekk_steg(i,'Enter')
            if i==2:
                await pg.keyboard.press('w'); await pg.keyboard.press('Delete'); await pg.keyboard.press('r'); await neste_bilde(pg)
                s=await st(); ok(s['i']==2 and s['tool']=='wall' and s['vis']=='plan', 'w, Delete og r under omvisningen når ikke programmet')
            if i==5:
                # musa utenfor kortet: klikk og hjul i planen endrer ingenting
                await pg.mouse.click(600,500); await pg.mouse.dblclick(500,400); await pg.mouse.wheel(0,300); await neste_bilde(pg)
                ok((await st())['i']==5 and await modell()==m0, 'klikk og hjul utenfor kortet endrer verken tegningen eller steget')
            await pg.keyboard.press('Enter'); await neste_bilde(pg)
        s=await st()
        ok(s['i']==-1 and await pg.locator('#turKort').count()==0 and await pg.locator('#turLag').count()==0, 'Enter på siste steg avslutter omvisningen')
        ok(s['vis']=='plan' and s['tool']=='wall', 'etterpå er visningen og verktøyet som før (Plan, Vegg)')

        # --- med knappene, og tilbake ---
        await pg.click('#bHelp'); await pg.click('#bTur'); await neste_bilde(pg)
        ok(await pg.locator('#turTilbake').is_disabled(), 'Tilbake er av i første steg')
        for i in range(len(MAAL)-1):
            await pg.click('#turNeste'); await neste_bilde(pg)
            await sjekk_steg(i+1,'Neste')
        ok(not await pg.locator('#turNeste').is_visible() and await pg.locator('#turGuide').is_visible() and await pg.locator('#turFerdig').is_visible(), 'siste steg har Åpne guiden og Ferdig')
        ok(await pg.locator('#turGuide').get_attribute('href')=='hjelp/tutorial-anneks.html' and await pg.locator('#turPdf').get_attribute('href')=='hjelp/tutorial-anneks.pdf', 'siste steg lenker til guiden og PDF-en')
        tekst=await pg.locator('#turKort').text_content()
        ok('Kom i gang' in tekst and 'hurtigtast' in tekst, 'siste steg nevner guiden og hurtigtastene')
        for _ in range(len(MAAL)-1-TAK):
            await pg.click('#turTilbake'); await neste_bilde(pg)
        ok((await st())['i']==TAK and (await st())['vis']=='roof', 'Tilbake går til Tak-steget, og Tak vises igjen')
        await pg.keyboard.press('ArrowLeft'); await neste_bilde(pg)
        s=await st(); ok(s['i']==TAK-1 and s['vis']=='plan' and s['tool']=='wall', 'pil venstre går ett steg tilbake, og Plan med Vegg er tilbake')
        await pg.keyboard.press('ArrowRight'); await neste_bilde(pg)
        ok((await st())['vis']=='roof', 'pil høyre går fram til Tak igjen')
        await pg.click('#turAvslutt'); await neste_bilde(pg)
        s=await st(); ok(s['i']==-1 and s['vis']=='plan' and s['tool']=='wall', 'Avslutt i Tak-steget setter tilbake Plan med Vegg')

        # --- Esc, fra tegningsarket ---
        await pg.evaluate("DNTTegn.mainView('sheet')"); await neste_bilde(pg)
        await pg.click('#bHelp'); await pg.click('#bTur'); await neste_bilde(pg)
        for _ in range(TAK): await pg.keyboard.press('ArrowRight')
        await neste_bilde(pg)
        ok((await st())['vis']=='roof', 'fra tegningsarket: Tak vises i Tak-steget')
        await pg.keyboard.press('Escape'); await neste_bilde(pg)
        s=await st(); ok(s['i']==-1 and s['vis']=='sheet' and await pg.locator('#sheetWrap').is_visible(), 'Esc avslutter og går tilbake til tegningsarket')
        await pg.keyboard.press('a'); await neste_bilde(pg)
        ok((await st())['vis']=='plan', 'A fra arket går tilbake til Plan som før omvisningen')
        await pg.keyboard.press('w'); await neste_bilde(pg)

        # --- panelet skjult: steget peker på knappen Panel ---
        await pg.click('#bPanelHide'); await neste_bilde(pg)
        await pg.click('#bHelp'); await pg.click('#bTur'); await neste_bilde(pg)
        for _ in range(5): await pg.keyboard.press('Enter')
        await neste_bilde(pg)
        s=await st(); ok(s['i']==5 and s['maal']==['bPanelShow'] and 'skjult' in await pg.locator('#turTekst').text_content(), 'med skjult panel peker Panelet-steget på knappen Panel')
        await pg.keyboard.press('Escape'); await pg.click('#bPanelShow'); await neste_bilde(pg)

        # --- modellen og angrestakken er uendret ---
        ok(await modell()==m0 and await pg.evaluate('DNTTegn._hist()')==h0, 'modellen og angrestakken er uendret etter omvisningene')
        ok(await pg.locator('#bUndo').is_disabled()==(h0==0), 'Angre-knappen er som før')

        # --- F1 åpner fortsatt bruksanvisningen ---
        async with pg.context.expect_page() as ny:
            await pg.keyboard.press('F1')
        side=await ny.value
        ok(side.url.rstrip('/').endswith('hjelp'), 'F1 åpner hjelp/ i ny fane')
        await side.close()

        # --- F1 slipper gjennom også mens omvisningen er åpen ---
        await pg.evaluate('DNTTegn._tur.start()'); await neste_bilde(pg)
        async with pg.context.expect_page() as ny:
            await pg.keyboard.press('F1')
        side=await ny.value; ok(side.url.rstrip('/').endswith('hjelp') and (await st())['i']==0, 'F1 under omvisningen åpner bruksanvisningen, og omvisningen står')
        await side.close(); await pg.keyboard.press('Escape'); await neste_bilde(pg)

        # --- midt i en veggkjede: Tak-steget bytter ikke modul og fullfører ikke noe ---
        await pg.keyboard.press('w')
        c=await pg.evaluate('DNTTegn._toS({x:0,y:0})'); await pg.mouse.click(c['x'],c['y'])
        c=await pg.evaluate('DNTTegn._toS({x:3000,y:0})'); await pg.mouse.move(c['x'],c['y'],steps=3); await neste_bilde(pg)
        m1=await modell(); h1=await pg.evaluate('DNTTegn._hist()')
        await pg.evaluate('DNTTegn._tur.start()'); await neste_bilde(pg)
        for _ in range(3): await pg.keyboard.press('Enter')
        await neste_bilde(pg); s=await st()
        ok(s['i']==3 and s['vis']=='plan' and s['tool']=='wall' and 'midt i noe' in await pg.locator('#turTekst').text_content(), f'Tak-steget midt i en veggkjede: blir i Plan og forklarer hvorfor: {s}')
        await pg.keyboard.press('Escape'); await neste_bilde(pg)
        ok(await modell()==m1 and await pg.evaluate('DNTTegn._hist()')==h1, 'veggkjeden er verken fullført eller forkastet av omvisningen')
        # veggkjeden lever fortsatt: neste klikk legger til en vegg
        n0=len((await pg.evaluate('DNTTegn.model()'))['walls'])
        c=await pg.evaluate('DNTTegn._toS({x:3000,y:2000})'); await pg.mouse.click(c['x'],c['y']); await neste_bilde(pg)
        ok(len((await pg.evaluate('DNTTegn.model()'))['walls'])==n0+1, 'veggkjeden fortsetter etter omvisningen')
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.keyboard.press('Control+z'); await neste_bilde(pg)
        # midt i en utsparing (første hjørne satt): heller ikke da byttes modul
        await pg.keyboard.press('h')
        c=await pg.evaluate('DNTTegn._toS({x:1000,y:1000})'); await pg.mouse.click(c['x'],c['y']); await neste_bilde(pg)
        await pg.evaluate('DNTTegn._tur.start()'); await neste_bilde(pg)
        for _ in range(3): await pg.keyboard.press('Enter')
        await neste_bilde(pg); s=await st()
        ok(s['vis']=='slab' and s['tool']=='sopen' and 'midt i noe' in await pg.locator('#turTekst').text_content(), f'Tak-steget midt i en utsparing: blir i Dekker: {s}')
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.keyboard.press('v'); await neste_bilde(pg)

        # --- lavt vindu: kortet holder seg innenfor, og Neste kan nås ---
        await pg.set_viewport_size({'width':900,'height':260}); await pg.evaluate('DNTTegn._tur.start()'); await neste_bilde(pg)
        bb=await pg.locator('#turKort').bounding_box()
        ok(bb['y']>=0 and bb['y']+bb['height']<=260+1, f'kortet går ikke under kanten i et lavt vindu: {bb}')
        await pg.keyboard.press('Escape'); await pg.set_viewport_size({'width':1500,'height':900}); await neste_bilde(pg)

        ok(not errs, 'ingen feil i siden'); print('ERR', errs)
        await b.close()
asyncio.run(main())
