"""Tutorial: tegn en utebod. Skriptet følger stegene i docs/tutorial-utebod.md med mus og tastatur,
sjekker resultatet (OK/FAIL) og lager skjermbildene til hjelpesiden (hjelp/bilder/) og eksempelfilen
eksempler/Utebod.dnt.json. Kjør fra repo-roten: python tests/tutorial_utebod.py --skriv-repo, deretter python build.py og python tools/lag_hjelp.py.
Uten --skriv-repo havner filene i tests/ut/repo/ (samme undermapper), og repoet endres ikke."""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1440,'height':880})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(800)
        Mo=lambda: pg.evaluate('DNTTegn.model()')
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        async def shot(name): await pg.wait_for_timeout(250); await pg.screenshot(path=repo_fil('hjelp','bilder',name+'.jpg'),type='jpeg',quality=82)
        async def field(sel,val): await pg.fill('#props '+sel,str(val)); await pg.press('#props '+sel,'Enter'); await pg.wait_for_timeout(80)
        async def move(x,y,steps=4): s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=steps)
        async def click(x,y): s=await S(x,y); await pg.mouse.move(s['x'],s['y'],steps=3); await pg.mouse.click(s['x'],s['y']); await pg.wait_for_timeout(80)

        # 1. Nytt prosjekt
        await pg.click('#fileMenu summary'); await shot('01-fil-meny')
        await pg.click('#bNew'); await pg.wait_for_timeout(3000)
        await field('input[data-f=name]','Utebod')
        m=await Mo(); ok(m['name']=='Utebod' and not m['walls'], 'nytt blankt prosjekt med navn Utebod')
        # vis området 0..3000 x 0..2400 godt
        await pg.evaluate("DNTTegn.run('addWall',{a:{x:-800,y:-800},b:{x:3800,y:3200}})"); await pg.evaluate('DNTTegn.fit()'); await pg.keyboard.press('Control+z')

        # 2. Vegger: ytterkant 3000 x 2400, høyde 2200, klikklinje på høyre flate (ytterkanten når man tegner mot klokka)
        await pg.keyboard.press('w'); await pg.wait_for_timeout(100)
        await pg.select_option('#props select[data-f=type]','lv'); await pg.wait_for_timeout(80)
        await field('input[data-f=height]',2200)
        await pg.select_option('#props select[data-f=just]','R'); await pg.wait_for_timeout(80)
        await shot('02-veggverktoy')
        await click(0,0); await move(1500,0); await pg.keyboard.type('3000'); await pg.keyboard.press('Enter')
        await move(3000,1200); await pg.keyboard.type('2400'); await pg.keyboard.press('Enter')
        await move(1500,2400); await shot('03-vegger-under-tegning')
        await pg.keyboard.type('3000'); await pg.keyboard.press('Enter')
        await click(0,0); await pg.wait_for_timeout(150)
        m=await Mo(); ws=m['walls']
        xs=[c for w in ws for c in (w['a']['x'],w['b']['x'])]; ys=[c for w in ws for c in (w['a']['y'],w['b']['y'])]
        ok(len(ws)==4 and min(xs)==75 and max(xs)==2925 and min(ys)==75 and max(ys)==2325 and all(w['height']==2200 for w in ws), f'fire vegger, ytterkant 3000 × 2400, høyde 2200: x {min(xs)}..{max(xs)}, y {min(ys)}..{max(ys)}')
        ok(len(m['rooms'])==1, 'rommet ble funnet automatisk')
        await pg.keyboard.press('Escape'); await pg.keyboard.press('f'); await pg.wait_for_timeout(150); await shot('04-vegger-ferdig')

        # 3. Dør midt på sørveggen
        await pg.keyboard.press('d'); await pg.wait_for_timeout(100)
        await field('input[data-f=width]',900); await field('input[data-f=height]',2000)
        await move(1500,75); await shot('05-dor')
        await click(1500,75)
        m=await Mo(); d=[o for o in m['openings'] if o['kind']=='door']; ok(len(d)==1 and d[0]['width']==900, f'dør 900 × 2000 i sørveggen: {len(d)}')

        # 4. Vindu i østveggen
        await pg.keyboard.press('n'); await pg.wait_for_timeout(100)
        await pg.select_option('#props select[data-a=preset]','0'); await pg.wait_for_timeout(80)
        await field('input[data-f=width]',600); await field('input[data-f=height]',600); await field('input[data-f=sill]',1200)
        await click(2925,1200)
        m=await Mo(); wn=[o for o in m['openings'] if o['kind']=='window']; ok(len(wn)==1 and wn[0]['width']==600 and wn[0]['sill']==1200, 'vindu 600 × 600 i østveggen')
        await pg.keyboard.press(' '); await pg.wait_for_timeout(80); await shot('06-dor-og-vindu')

        # 5. Pulttak 10 grader
        await pg.keyboard.press('r'); await pg.wait_for_timeout(100)
        await pg.select_option('#props select[data-f=kind]','shed'); await pg.wait_for_timeout(80)
        await field('input[data-f=pitch]',10); await field('input[data-f="over.eave"]',300); await field('input[data-f="over.g1"]',300); await field('input[data-f="over.g2"]',300)
        await move(1500,2325); await shot('07-takverktoy')
        await click(1500,2325); await pg.wait_for_timeout(150)
        m=await Mo(); ok(len(m['roofs'])==1 and m['roofs'][0]['kind']=='shed' and m['roofs'][0]['pitch']==10, 'pulttak 10° over boden')
        await pg.evaluate('DNTTegn.view("3d")'); await pg.wait_for_timeout(300); await shot('08-tak-3d')

        # 6. Rom: navn
        await pg.keyboard.press('o'); await pg.wait_for_timeout(80); await click(1500,1200); await pg.wait_for_timeout(100)
        await pg.keyboard.type('Utebod'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        m=await Mo(); ok(m['rooms'][0]['name']=='Utebod', f"rommet heter Utebod: {m['rooms'][0]}")
        await shot('09-rom')

        # 7. Fundament: peler
        await pg.keyboard.press('Escape'); await pg.keyboard.press('g'); await pg.wait_for_timeout(100)
        await pg.select_option('#props select[data-f=kind]','piles'); await pg.wait_for_timeout(80)
        await field('input[data-f=cc]',1500); await field('input[data-f=inset]',300)
        await pg.click('#props [data-a=allfound]'); await pg.wait_for_timeout(150)
        m=await Mo(); fid=m['found'][0]['id']; fi=await pg.evaluate('id=>DNTTegn.foundation(id)',fid)
        ok(len(m['found'])==1 and fi['solids']==9, f"peler under boden: {fi['solids']} stk")
        await shot('10-fundament')
        await pg.keyboard.press('v')

        # 8. Inventar: hylle inntil nordveggen
        await pg.keyboard.press('i'); await pg.wait_for_timeout(100); await pg.click('#props [data-g=hylle]'); await pg.wait_for_timeout(80)
        await move(1500,2000); await shot('11-inventar')
        await click(1500,2000)
        m=await Mo(); ok(len(m['furn'])==1 and m['furn'][0]['type']=='hylle', 'hylle inntil nordveggen')
        await pg.keyboard.press(' ')

        # 9. Tegningsark med merknad
        await pg.click('#bSheet'); await pg.wait_for_timeout(600)
        await pg.fill('#props input[data-f=addr]','Ved hovedhytta'); await pg.press('#props input[data-f=addr]','Enter'); await pg.wait_for_timeout(300)
        sh=await pg.evaluate('DNTTegn.sheets()'); svgEl=pg.locator('#sheetWrap svg').first; bb=await svgEl.bounding_box()
        def scr(view,X,Y):
            q=[q for q in sh[0]['place'] if q['view']==view][0]; px,py,pw,ph=q['paper']; k=pw/max(1,(q['x1']-q['x0']))
            return bb['x']+(px+(X-q['x0'])*k)/sh[0]['W']*bb['width'], bb['y']+(py+(q['y1']-Y)*k)/sh[0]['H']*bb['height']
        await pg.click('#props [data-a=matnotes]'); await pg.wait_for_timeout(400)
        ok(sum(1 for a in (await Mo())['annots'] if a.get('auto')=='mat')==8, 'materialtekster på fasadene (laft og takpapp)')
        sh=await pg.evaluate('DNTTegn.sheets()'); bb=await svgEl.bounding_box()  # tekstene endrer plasseringen på arket
        await pg.keyboard.press('x'); await pg.keyboard.press('s'); await pg.fill('#annS','Peler til fjell, boltes'); await pg.press('#annS','Tab')
        x,y=scr('fasade-sør',300,-300); await pg.mouse.move(x,y,steps=3); await pg.mouse.click(x,y)
        x,y=scr('fasade-sør',-700,-1000); await pg.mouse.move(x,y,steps=3); await shot('12-merknad')
        await pg.mouse.click(x,y); await pg.keyboard.press(' '); await pg.wait_for_timeout(300)
        m=await Mo(); ok(sum(1 for a in m['annots'] if not a.get('auto'))==1 and m['annots'][-1]['kind']=='note', 'merknad med pil på sørfasaden')
        await shot('13-tegningsark')
        sh=await pg.evaluate('DNTTegn.sheets()'); svg=sh[0]['svg']
        ok(len(sh)==1 and 'FASADE MOT SØR' in svg and 'Utebod' in svg and '3000' in svg and '2400' in svg, 'tegningsarket har plan, snitt, fasader og målene 3000 og 2400')
        pdf=await pg.evaluate('DNTTegn.toPDF()'); open(repo_fil('hjelp','utebod-tegninger.pdf'),'wb').write(pdf.encode('latin-1'))
        await pg.click('#bSheet'); await pg.wait_for_timeout(200)

        # eksempelfil
        m=await Mo(); open(repo_fil('eksempler','Utebod.dnt.json'),'w',encoding='utf-8').write(json.dumps(m,ensure_ascii=False,indent=1))
        # samme modell som eksempel i programmet (Fil → Åpne eksempel: Utebod). Kjør python build.py etterpå.
        open(repo_fil('src','066_utebod.js'),'w',encoding='utf-8',newline='\n').write(
            '/* Eksempel: utebod fra tutorialen (docs/tutorial-utebod.md). Laget av tests/tutorial_utebod.py, ikke rediger for hånd. */\n'
            'const EXAMPLE_UTEBOD='+json.dumps(m,ensure_ascii=False,separators=(',',':'))+';\n')
        print('ERR',errs); await b.close()
asyncio.run(main())
