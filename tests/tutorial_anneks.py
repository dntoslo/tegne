"""Guide: tegn et anneks med rom, hems og trapp. Skriptet følger stegene i hjelp/tutorial-anneks.md med mus og tastatur,
sjekker resultatet (OK/FAIL) og lager skjermbildene (hjelp/bilder/anneks-*.jpg), tegningsarket (hjelp/anneks-tegninger.pdf)
og eksempelfilen eksempler/Anneks.dnt.json. Kjør fra repo-roten: python tests/tutorial_anneks.py --skriv-repo,
deretter python tools/lag_hjelp.py --pdf. Uten --skriv-repo havner filene i tests/ut/repo/, og repoet endres ikke.
Pausene (wait_for_timeout) er korte og bare før skjermbildene, så 3D og panelet er tegnet ferdig."""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

ok_n = 0; fail_n = 0
# Merkelapper for oversiktsbildet: [velger, nummer, tekst, plassering]
MERK_JS = '''(()=>{const L=[['#fileMenu','1','Fil','under'],['#lvlSel','2','Etasje','under'],['#modes','3','Visningene','under'],
 ['#snapMenu','4','Snapp','under'],['#bHelp','5','Hjelp','under'],['#tools','6','Verktøyene','hoyre'],['#v3','7','3D og fasader','venstre'],
 ['#props','8','Panelet','venstre'],['#hud','9','Statuslinjen','over']];
 for(const[sel,n,t,pos]of L){const e=document.querySelector(sel);if(!e)continue;const r=e.getBoundingClientRect(),d=document.createElement('div');d.className='tutMerke';
  d.innerHTML='<b>'+n+'</b> '+t;d.style.cssText='position:fixed;z-index:99999;background:#d4202a;color:#fff;font:600 15px system-ui;padding:4px 10px 4px 4px;border-radius:14px;box-shadow:0 2px 6px rgba(0,0,0,.35);white-space:nowrap;pointer-events:none';
  d.querySelector('b').style.cssText='display:inline-block;background:#fff;color:#d4202a;border-radius:50%;width:20px;height:20px;text-align:center;line-height:20px;margin-right:4px';
  document.body.appendChild(d);const w=d.offsetWidth,h=d.offsetHeight;let x,y;
  if(pos==='under'){x=r.left+r.width/2-w/2;y=r.bottom+6}else if(pos==='over'){x=r.left+20;y=r.top-h-6}
  else if(pos==='hoyre'){x=r.right+8;y=r.top+r.height/2-h/2}else{x=r.left-w-8;y=r.top+40}
  d.style.left=Math.max(4,Math.min(innerWidth-w-4,x))+'px';d.style.top=Math.max(4,y)+'px';
  const o=document.createElement('div');o.className='tutMerke';o.style.cssText='position:fixed;z-index:99998;pointer-events:none;border:3px solid #d4202a;border-radius:8px;left:'+(r.left-3)+'px;top:'+(r.top-3)+'px;width:'+(r.width)+'px;height:'+(r.height)+'px';document.body.appendChild(o)}})()'''
def ok(c, m):
    global ok_n, fail_n
    if c: ok_n += 1
    else: fail_n += 1
    print(('OK   ' if c else 'FAIL ') + m)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1440, 'height': 880})
        errs = []; pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        ev = pg.evaluate
        Mo = lambda: ev('DNTTegn.model()')
        S = lambda x, y: ev('p=>DNTTegn._toS(p)', {'x': x, 'y': y})
        hud = lambda: ev("document.querySelector('#hud').textContent")
        async def shot(name, toast=False):
            if not toast: await ev("document.querySelector('#toast').classList.remove('show')")
            await neste_bilde(pg); await pg.wait_for_timeout(250)
            await pg.screenshot(path=repo_fil('hjelp', 'bilder', 'anneks-' + name + '.jpg'), type='jpeg', quality=82)
        async def field(sel, val):
            await pg.fill('#props ' + sel, str(val)); await pg.press('#props ' + sel, 'Enter'); await neste_bilde(pg)
        async def move(x, y, steps=4):
            s = await S(x, y); await pg.mouse.move(s['x'], s['y'], steps=steps); await neste_bilde(pg)
        async def click(x, y):
            s = await S(x, y); await pg.mouse.move(s['x'], s['y'], steps=3); await pg.mouse.click(s['x'], s['y']); await neste_bilde(pg)
        async def key(*k):
            for x in k: await pg.keyboard.press(x)
            await neste_bilde(pg)
        async def typ(t):
            await pg.keyboard.type(str(t)); await pg.keyboard.press('Enter'); await neste_bilde(pg)

        # ---------- 1. Nytt prosjekt ----------
        await pg.click('#fileMenu summary'); await neste_bilde(pg)
        await pg.click('#bNew'); await pg.wait_for_function("DNTTegn.model().walls.length===0"); await neste_bilde(pg)
        await field('input[data-f=name]', 'Anneks')
        m = await Mo(); ok(m['name'] == 'Anneks' and not m['walls'], 'nytt blankt prosjekt med navn Anneks')
        # vis området rundt annekset
        await ev("DNTTegn.run('addWall',{a:{x:-1500,y:-1500},b:{x:8700,y:6300}})"); await ev('DNTTegn.fit()'); await key('Control+z')

        # ---------- 2. Ytterveggene: 7200 x 4800 utvendig, mot klokka, høyre flate ----------
        await key('w')
        await pg.select_option('#props select[data-f=type]', 'yv'); await neste_bilde(pg)
        await field('input[data-f=height]', 2100)
        await pg.select_option('#props select[data-f=just]', 'R'); await neste_bilde(pg)
        await click(0, 0); await move(3000, 0); await typ(7200)
        await move(7200, 2400); await typ(4800)
        await move(3600, 4800); await shot('02-vegger-under-tegning')
        await typ(7200)
        await click(0, 0)
        await key(' '); await key('f')
        m = await Mo(); ws = m['walls']
        xs = [c for w in ws for c in (w['a']['x'], w['b']['x'])]; ys = [c for w in ws for c in (w['a']['y'], w['b']['y'])]
        ok(len(ws) == 4 and min(xs) == 125 and max(xs) == 7075 and min(ys) == 125 and max(ys) == 4675, f'fire yttervegger, 7200 x 4800 utvendig: x {min(xs)}..{max(xs)}, y {min(ys)}..{max(ys)}')
        ok(len(m['rooms']) == 1, 'rommet ble funnet automatisk')
        await shot('03-yttervegger')

        # ---------- 3. Innervegger: Tab til innervegg, klikk fra vegg til vegg ----------
        await key('w')
        for _ in range(6):
            if (await ev("document.querySelector('#props select[data-f=type]').value")) == 'iv': break
            await key('Tab')
        ok(await ev("document.querySelector('#props select[data-f=type]').value") == 'iv', 'Tab bytter veggtype til innervegg')
        await pg.select_option('#props select[data-f=just]', 'C'); await neste_bilde(pg)
        await click(4600, 250); await click(4600, 4550); await key('Escape')
        await click(4660, 2400); await move(6000, 2400); await shot('04-innervegg')
        await click(6950, 2400); await key(' ')
        m = await Mo(); iv = [w for w in m['walls'] if w['type'] == 'iv']
        ok(len(iv) == 2 and len(m['rooms']) == 3, f'to innervegger og tre rom: {len(iv)} vegger, {len(m["rooms"])} rom')

        # ---------- 4. Rom: navn ----------
        for (x, y), navn in [((2300, 2400), 'Stue'), ((5800, 3500), 'Soverom 1'), ((5800, 1300), 'Soverom 2')]:
            await key('o'); await click(x, y); await typ(navn)
        m = await Mo(); navn = sorted(r['name'] for r in m['rooms'])
        ok(navn == ['Soverom 1', 'Soverom 2', 'Stue'], f'rommene heter Stue, Soverom 1 og Soverom 2: {navn}')
        await key('Escape'); await shot('05-rom')

        # ---------- 5. Dører og vinduer ----------
        await key('d')
        await field('input[data-f=width]', 900)
        await move(2000, 125); await shot('06-dor')
        await click(2000, 125)
        await field('input[data-f=width]', 800)
        await click(4600, 3500)
        # den andre innerdøra er en kopi av den første: velg den, Ctrl+M, basispunkt, pek sørover og skriv avstanden
        await key(' '); await click(4600, 3500); d1 = await ev('DNTTegn.selection()')
        await key('Control+m'); await click(4600, 3500); await move(4600, 2500)
        ok('Kopierer' in await hud(), 'Ctrl+M: statuslinjen sier Kopierer')
        await typ(2500)
        m = await Mo(); dr = [o for o in m['openings'] if o['kind'] == 'door']
        ok(sorted(o['offset'] for o in dr if o['width'] == 800) == [750, 3250] and len(d1) == 1, f"innerdøra kopiert 2500 mm sørover: {[(o['offset'], o['width']) for o in dr]}")
        ok(len(dr) == 3, f'tre dører: ytterdør 900 og to innerdører 800: {[o["width"] for o in dr]}')
        # innerdørene slår ut i stua (venstre side av veggen, som går nordover)
        ok(all(o['swing'] == 1 for o in m['openings'] if o['width'] == 800), f"innerdørene slår ut i stua: {[(o['offset'], o['hand'], o['swing']) for o in m['openings'] if o['width'] == 800]}")
        await key('n')
        await pg.select_option('#props select[data-a=preset]', '2'); await neste_bilde(pg)
        await field('input[data-f=width]', 1200); await field('input[data-f=height]', 1100)
        for x, y in [(3500, 125), (125, 2400), (1100, 4675)]: await click(x, y)
        await pg.select_option('#props select[data-a=preset]', '3'); await neste_bilde(pg)
        await field('input[data-f=width]', 700); await field('input[data-f=height]', 1000)
        for x, y in [(5105, 4675), (7075, 945)]: await click(x, y)
        m = await Mo(); wn = [o for o in m['openings'] if o['kind'] == 'window']
        ok(len(wn) == 5 and sum(1 for o in wn if o['win']['my'] >= 1) == 5, f'fem vinduer med sprosser: {[(o["width"], o["win"]["mx"], o["win"]["my"]) for o in wn]}')
        await key(' '); await shot('07-dorer-og-vinduer')
        # oversiktsbilde med navn på delene av skjermbildet (merkene legges bare inn for bildet og fjernes etterpå)
        await click(2000, 125)
        await ev(MERK_JS)
        await shot('00-oversikt')
        await ev("document.querySelectorAll('.tutMerke').forEach(e=>e.remove())")
        await key('Escape')

        # ---------- 6. Hems: ny etasje over, lave knevegger ----------
        await pg.select_option('#lvlSel', '__ny'); await neste_bilde(pg)
        m = await Mo(); L2 = m['levels'][-1]['id']
        ok(len(m['levels']) == 2 and sum(1 for w in m['walls'] if w['lvl'] == L2) == 4, 'ny etasje over med kopi av ytterveggene')
        await key('Control+a')
        await field('input[data-f=height]', 150)
        m = await Mo(); kv = [w['height'] for w in m['walls'] if w['lvl'] == L2]
        ok(kv == [150] * 4, f'kneveggene er 150 høye: {kv}')
        ok([(l['name'], l['z']) for l in m['levels']] == [('1. etasje', 0), ('2. etasje', 2350)], f"hemsetasjen på 2350: {[(l['name'], l['z']) for l in m['levels']]}")
        await shot('08-knevegger')
        await key('Escape')

        # ---------- 7. Hemsen: gjør dekket mindre med grep (Ctrl og dra kanten) ----------
        await key('b'); await click(4000, 2400)
        m = await Mo(); sl = [x for x in m['slabs'] if x['lvl'] == L2][0]
        ok(await ev('DNTTegn.selection()') == [sl['id']], 'dekket er valgt i dekkevisningen')
        await shot('09-dekke-valgt')
        s0 = await S(250, 2400)
        await pg.keyboard.down('Control'); await pg.mouse.move(s0['x'], s0['y']); await pg.mouse.down(); await pg.keyboard.up('Control')
        await pg.mouse.move(s0['x'] + 60, s0['y'], steps=4); await neste_bilde(pg)
        await pg.keyboard.type('4285'); await pg.keyboard.press('Enter'); await pg.mouse.up(); await neste_bilde(pg)
        o = await ev('i=>DNTTegn.slab(i)', sl['id']); xs = sorted(round(q['x']) for q in o['pts'])
        ok(len(o['pts']) == 4 and xs[0] == 4535 and xs[-1] == 6950, f'hemsen ligger over soverommene, fra innerveggen til østveggen: {o["pts"]}')
        # tynnere dekke: hemsen er et bjelkelag på 150, og innerveggene under følger med opp til undersiden
        await field('input[data-f=thick]', 150)
        m = await Mo(); ok([x['thick'] for x in m['slabs']] == [150] and sorted({w['height'] for w in m['walls'] if w['type'] == 'iv'}) == [2200], f"dekket er 150 tykt, og innerveggene går opp til hemsen (2200), over dørene: {sorted({w['height'] for w in m['walls'] if w['type'] == 'iv'})}")
        await shot('10-hems')
        await key('v', 'Escape')

        # ---------- 8. Trapp til hemsen ----------
        await key('PageDown')
        ok(await ev('DNTTegn.level()') == 'L1', 'PgDn går til 1. etasje')
        await key('e')
        for _ in range(6):
            if (await ev("document.querySelector('#props select[data-f=kind]').value")) == 'bratt': break
            await key('Tab')
        ok(await ev("document.querySelector('#props select[data-f=kind]').value") == 'bratt', 'Tab bytter til bratt trapp til hems')
        await click(3255, 2400); await move(4300, 2400); await shot('11-trapp')
        await click(4500, 2400); await key(' ')
        m = await Mo(); st = m['stairs']
        so = await ev('i=>DNTTegn.stair(i)', st[0]['id']); xs = [q['x'] for q in so['outline']]
        ok(round(max(xs)) in range(4500, 4536) and not so['avvik'], f"trappen når opp til kanten av hemsen: {so['text']}, x {round(min(xs))}..{round(max(xs))}, avvik {so['avvik']}")
        ok(len(st) == 1 and st[0]['kind'] == 'bratt' and st[0]['to'] == L2, f'bratt trapp opp til hemsen: {[(x["kind"], x["x"], x["y"], x["ang"]) for x in st]}')

        # ---------- 9. Taket på hemsetasjen ----------
        await key('PageUp'); await key('r')
        await pg.select_option('#props select[data-f=kind]', 'gable'); await neste_bilde(pg)
        await field('input[data-f=pitch]', 27)
        await click(3600, 4675)
        m = await Mo(); ok(len(m['roofs']) == 1 and m['roofs'][0]['pitch'] == 27 and m['roofs'][0]['lvl'] == L2, 'saltak 27° på hemsetasjen')
        await ev('DNTTegn.view("3d")'); await pg.wait_for_timeout(300); await shot('12-tak-3d')
        await key('v', 'Escape')

        # ---------- 10. Fundament ----------
        await key('g')
        await pg.select_option('#props select[data-f=kind]', 'piles'); await neste_bilde(pg)
        await key('u')
        m = await Mo(); ok(len(m['found']) == 1, 'peler under annekset med U')
        await shot('13-fundament')
        await key('v')

        # ---------- 11. Inventar ----------
        ok(await ev('DNTTegn.level()') == 'L1', 'fundamentvisningen viste 1. etasje, og V blir der')
        async def mobel(g, x, y, q=0):
            await key('i'); await pg.click(f'#props [data-g={g}]'); await neste_bilde(pg); await move(x, y)
            for _ in range(q): await key('q')
            await click(x, y)
        # pipa i hjørnet ved ovnen: P, Tab til pipe, S gjør den firkantet, side 500
        await key('p')
        for _ in range(3):
            if (await ev("document.querySelector('#props select[data-f=kind]')?.value")) == 'pipe': break
            await key('Tab')
        if not await ev("document.querySelector('#props select[data-f=sq]')?.value==='1'"): await key('s')
        await field('input[data-f=dia]', 500)
        await click(500, 4300); await key(' ')
        m = await Mo(); pp = m['posts']
        ok(len(pp) == 1 and pp[0]['kind'] == 'pipe' and pp[0]['sq'] and pp[0]['dia'] == 500 and pp[0]['z1'] > 4000, f"firkantet pipe 500 som går over taket: {pp}")
        await mobel('jotul602', 700, 3840)
        await mobel('bord4', 950, 2395)
        await mobel('familiekoye', 6145, 3500)
        # køya på langs inntil innerveggen: S slår av inntil vegg (ellers kommer enden mot veggen), Q dreier 90°
        await key('i'); await pg.click('#props [data-g=koye2]'); await neste_bilde(pg); await key('s', 'q'); await move(5950, 1940); await shot('14-inventar'); await click(5950, 1940)
        await key(' ')
        # hemsen: én seng, og en kopi med Ctrl+M
        await key('PageUp')
        await mobel('seng1', 5950, 3225); await key(' ')
        sg = [f for f in (await Mo())['furn'] if f['type'] == 'seng1'][0]
        await click(sg['x'], sg['y']); await key('Control+m'); await click(sg['x'], sg['y']); await move(sg['x'], sg['y'] - 1200)
        await shot('15-hems-inventar')
        await typ(1850); await key(' ')
        m = await Mo(); fu = sorted(f['type'] for f in m['furn']); sg = sorted((f['x'], f['y'], f['ang']) for f in m['furn'] if f['type'] == 'seng1')
        ok(fu == sorted(['jotul602', 'bord4', 'familiekoye', 'koye2', 'seng1', 'seng1']), f'inventar i stua, soverommene og på hemsen: {fu}')
        ok(len(sg) == 2 and sg[0][0] == sg[1][0] and sg[1][1] - sg[0][1] == 1850 and sg[0][2] == sg[1][2], f'den andre senga er en kopi 1850 mm sørover: {sg}')
        await key('PageDown')

        # ---------- 12. Tegningsark ----------
        await key('a'); await pg.wait_for_timeout(400)
        sh = await ev('DNTTegn.sheets()')
        ok(len(sh) >= 1 and 'Anneks' in sh[0]['svg'] and 'Stue' in sh[0]['svg'], f'tegningsark med planene: {len(sh)} ark')
        # planene i 1:50: målestokk per tegning i lista i panelet
        planer = [q['view'] for q in sh[0]['place'] if q['view'].startswith('plan')]
        # A2, så begge planene får plass ved siden av hverandre i 1:50
        await pg.select_option('#props select[data-f=format]', 'A2'); await neste_bilde(pg)
        # snittet langs mønet, så hemsen og trappen synes
        await pg.select_option('#props select[data-f="cut.dir"]', 'along'); await neste_bilde(pg)
        ok((await Mo())['sheet']['cut']['dir'] == 'along', 'snitt A-A langs mønet')
        for v in planer + ['snitt']:
            await pg.select_option(f'#props select[data-vs="{v}"]', '50'); await neste_bilde(pg)
        # planene på ark 1, snittet og fasadene på ark 2: klikk tegningen i lista og velg arket
        for v, ark in [(v, '1') for v in planer + ['snitt']] + [(v, '2') for v in ['fasade-sør', 'fasade-øst', 'fasade-nord', 'fasade-vest']]:
            await pg.click(f'#props [data-vsel="{v}"]'); await neste_bilde(pg)
            await pg.select_option('#props #vArk', ark); await neste_bilde(pg)
        # fasadene også i 1:50, og dratt utover ark 2: to rader, like store mellomrom, klar av tegningshodet
        FAS = ['fasade-sør', 'fasade-øst', 'fasade-nord', 'fasade-vest']
        for v in FAS:
            await pg.select_option(f'#props select[data-vs="{v}"]', '50'); await neste_bilde(pg)
        MAAL = {'fasade-sør': (85, 50), 'fasade-øst': (353, 50), 'fasade-nord': (85, 215), 'fasade-vest': (353, 215)}
        for v in FAS:
            pa = [q for q in (await ev('DNTTegn.sheets()'))[1]['place'] if q['view'] == v][0]['paper']
            r = await ev("()=>{const s=document.querySelectorAll('#sheetWrap svg')[1];s.scrollIntoView({block:'center'});const b=s.getBoundingClientRect(),vb=s.viewBox.baseVal;return{x:b.x,y:b.y,k:b.width/vb.width}}")
            fra = (r['x'] + (pa[0] + pa[2] / 2) * r['k'], r['y'] + (pa[1] + pa[3] / 2) * r['k'])
            til = (fra[0] + (MAAL[v][0] - pa[0]) * r['k'], fra[1] + (MAAL[v][1] - pa[1]) * r['k'])
            await pg.mouse.move(*fra); await pg.mouse.down(); await pg.mouse.move(*til, steps=8); await pg.mouse.up(); await neste_bilde(pg)
        fp = {q['view']: q['paper'] for q in (await ev('DNTTegn.sheets()'))[1]['place']}
        def lap(a, b): return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] + 9 and b[1] < a[1] + a[3] + 9
        ok(all(abs(fp[v][0] - MAAL[v][0]) < 6 and abs(fp[v][1] - MAAL[v][1]) < 6 for v in FAS) and not any(lap(fp[a], fp[b]) for i, a in enumerate(FAS) for b in FAS[i + 1:]),
           f"fasadene i 1:50 er dratt utover ark 2 uten å overlappe: { {v: [round(x) for x in fp[v]] for v in FAS} }")
        await pg.click(f'#props [data-vsel="{planer[0]}"]'); await neste_bilde(pg)
        sh = await ev('DNTTegn.sheets()')
        plass = {q['view']: (i, q.get('scale')) for i, x in enumerate(sh) for q in x['place']}
        vpm = (await Mo())['sheet']['vp']
        ok(len(sh) == 2 and all(plass[v][0] == 0 for v in planer + ['snitt']) and all(plass[v][0] == 1 for v in FAS) and all(vpm[v]['scale'] == 50 for v in planer + ['snitt'] + FAS),
           f'planene og snittet på ark 1, fasadene på ark 2, alle i 1:50: {plass}')
        await ev("document.querySelector('#sheetWrap').scrollTop=0"); await shot('16-tegningsark')
        await ev("(()=>{const w=document.querySelector('#sheetWrap'),s=w.querySelectorAll('svg')[1];w.scrollTop+=s.getBoundingClientRect().top-w.getBoundingClientRect().top-30})()")
        await shot('17-fasader')
        await ev("document.querySelector('#sheetWrap').scrollTop=0")
        pdf = await ev('DNTTegn.toPDF()'); open(repo_fil('hjelp', 'anneks-tegninger.pdf'), 'wb').write(pdf.encode('latin-1'))
        await key('a')

        m = await Mo(); open(repo_fil('eksempler', 'Anneks.dnt.json'), 'w', encoding='utf-8').write(json.dumps(m, ensure_ascii=False, indent=1))

        print('ERR', errs); await b.close()
    print(f'{ok_n} OK, {fail_n} FAIL')

asyncio.run(main())
