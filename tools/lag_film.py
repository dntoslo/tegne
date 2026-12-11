"""Kort film om DNT Tegn (rundt 65 s, uten lyd) til kollegaer. Skriptet tegner annekset fra guiden (hjelp/tutorial-anneks.md)
med mus og tastatur i et vindu på 1920 x 1080, tar opp skjermen og lager en MP4 med tekster, tastemerker og musepeker.
Kjør fra repo-roten: python tools/lag_film.py. Filmen havner i tests/ut/film/dnt-tegn.mp4, med --skriv-repo i hjelp/dnt-tegn.mp4.
Krever playwright og imageio-ffmpeg (pip install imageio-ffmpeg, har med seg ffmpeg).
Med --musikk FIL legges musikk på (lydfila ligger ikke i repoet, bare filmen). Lyden jevnes ut (loudnorm) og tones ut de siste 2,5 s.
Opptaket er bilder fra nettleseren (Page.startScreencast) med tidsstempel, satt sammen til 30 bilder i sekundet.
Pausene er med vilje: de styrer tempoet i filmen."""
import asyncio, os, sys, json, base64, shutil, subprocess
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tests'))
from common import *
import imageio_ffmpeg

UT = os.path.join(OUT, 'film'); BILDER = os.path.join(UT, 'bilder')
MAL = repo_fil('hjelp', 'dnt-tegn.mp4') if SKRIV_REPO else os.path.join(UT, 'dnt-tegn.mp4')
MUSIKK = sys.argv[sys.argv.index('--musikk') + 1] if '--musikk' in sys.argv else None
W, H, DSF = 1536, 864, 1.25   # 1920 x 1080 i filmen, med litt større skrift enn 1920 x 1080 direkte

# Lag oppå programmet, bare for filmen: musepeker, klikkring, tastemerker, tekst nederst og tittelkort.
FILM_JS = r'''(()=>{if(window.FILM)return;const css=document.createElement('style');css.textContent=`
#fPek{position:fixed;left:0;top:0;width:26px;height:26px;z-index:100003;pointer-events:none;transform:translate(-3px,-2px)}
.fRing{position:fixed;z-index:100002;pointer-events:none;width:34px;height:34px;margin:-17px 0 0 -17px;border:3px solid #d4202a;border-radius:50%;animation:fRing .5s ease-out forwards}
@keyframes fRing{from{transform:scale(.3);opacity:1}to{transform:scale(1.4);opacity:0}}
#fTast{position:fixed;left:50%;bottom:62px;transform:translateX(-50%);z-index:100001;pointer-events:none;display:flex;gap:8px;transition:opacity .3s}
#fTast span{background:#1d1d1b;color:#fff;font:600 24px system-ui;padding:6px 16px;border-radius:8px;border-bottom:4px solid #555;box-shadow:0 3px 10px rgba(0,0,0,.35)}
#fTekst{position:fixed;left:24px;bottom:62px;z-index:100001;pointer-events:none;max-width:44%;background:rgba(29,29,27,.88);color:#fff;font:600 27px system-ui;
 padding:12px 22px 12px 18px;border-left:8px solid #d4202a;border-radius:4px;opacity:0;transform:translateY(12px);transition:opacity .35s,transform .35s}
#fTekst.vis{opacity:1;transform:none}
#fKort{position:fixed;inset:0;z-index:100004;pointer-events:none;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;transition:opacity .5s;font-family:system-ui;color:#1d1d1b}
#fKort .tit{font:800 96px system-ui;letter-spacing:-1px}#fKort .tit b{color:#d4202a}
#fKort .und{font:500 38px system-ui;color:#444}#fKort .sm{font:500 28px system-ui;color:#666;margin-top:18px}
#fKort .strek{width:120px;height:8px;background:#d4202a;border-radius:4px}`;document.head.appendChild(css);
const pek=document.createElement('div');pek.id='fPek';pek.innerHTML='<svg viewBox="0 0 26 26" width="26" height="26"><path d="M3 2 L3 21 L8 16.5 L11.5 24 L15 22.5 L11.5 15 L18 15 Z" fill="#fff" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/></svg>';
document.body.appendChild(pek);const tast=document.createElement('div');tast.id='fTast';document.body.appendChild(tast);
const tekst=document.createElement('div');tekst.id='fTekst';document.body.appendChild(tekst);
addEventListener('mousemove',e=>{pek.style.left=e.clientX+'px';pek.style.top=e.clientY+'px'},true);
addEventListener('pointermove',e=>{pek.style.left=e.clientX+'px';pek.style.top=e.clientY+'px'},true);
addEventListener('mousedown',e=>{const r=document.createElement('div');r.className='fRing';r.style.left=e.clientX+'px';r.style.top=e.clientY+'px';document.body.appendChild(r);setTimeout(()=>r.remove(),600)},true);
let tt=0;window.FILM={
 tast(...k){tast.innerHTML=k.map(x=>'<span>'+x+'</span>').join('');tast.style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>tast.style.opacity=0,1400)},
 tekst(s){if(!s){tekst.classList.remove('vis');return}if(tekst.classList.contains('vis')){tekst.classList.remove('vis');setTimeout(()=>{tekst.innerHTML=s;tekst.classList.add('vis')},300)}else{tekst.innerHTML=s;tekst.classList.add('vis')}},
 kort(html){let k=document.querySelector('#fKort');if(!k){k=document.createElement('div');k.id='fKort';document.body.appendChild(k)}k.innerHTML=html;k.style.opacity=1},
 bortKort(){const k=document.querySelector('#fKort');if(k){k.style.opacity=0;setTimeout(()=>k.remove(),600)}}}})()'''

TITTEL = '<div class="strek"></div><div class="tit">DNT <b>Tegn</b></div><div class="und">Tegn bygget. Tegningene kommer av seg selv.</div>'
SLUTT = ('<div class="strek"></div><div class="tit">Prøv selv</div><div class="und">dntoslo.github.io/tegne</div>'
         '<div class="sm">Hjelp → Kom i gang · guiden tar deg gjennom dette annekset steg for steg</div>')

async def main():
    shutil.rmtree(BILDER, ignore_errors=True); os.makedirs(BILDER)
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=DSF)
        errs = []; pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        await route(pg); await pg.goto(INDEX); await vent_klar(pg)
        ev = pg.evaluate
        Mo = lambda: ev('DNTTegn.model()')
        S = lambda x, y: ev('p=>DNTTegn._toS(p)', {'x': x, 'y': y})
        await ev(FILM_JS)
        mus = {'x': W / 2, 'y': H / 2}
        async def vent(ms): await pg.wait_for_timeout(ms)
        async def gli(x, y, ms=450):
            """Myk musebevegelse i skjermkoordinater (Playwright flytter ellers musa på et øyeblikk)."""
            n = max(4, int(ms / 30)); x0, y0 = mus['x'], mus['y']
            for i in range(1, n + 1):
                t = i / n; e = t * t * (3 - 2 * t)
                await pg.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e); await vent(ms / n)
            mus['x'], mus['y'] = x, y
        async def til(x, y, ms=500):
            s = await S(x, y); await gli(s['x'], s['y'], ms); await neste_bilde(pg)
        async def klikk(x, y, ms=500):
            await til(x, y, ms); await pg.mouse.click(mus['x'], mus['y']); await neste_bilde(pg); await vent(80)
        async def tast(k, vis=None, pause=450):
            await ev('v=>FILM.tast(...v)', [vis or k.upper()]); await pg.keyboard.press(k); await neste_bilde(pg); await vent(pause)
        async def skriv(t, pause=450):
            await ev('v=>FILM.tast(...v)', [str(t) + ' ↵'])
            await pg.keyboard.type(str(t), delay=110); await pg.keyboard.press('Enter'); await neste_bilde(pg); await vent(pause)
        async def tekst(s): await ev('s=>FILM.tekst(s)', s)
        async def felt(sel, val):
            await pg.fill('#props ' + sel, str(val)); await pg.press('#props ' + sel, 'Enter'); await neste_bilde(pg)

        # ---------- før opptaket: blankt prosjekt bak tittelkortet ----------
        await ev('h=>FILM.kort(h)', TITTEL)
        await pg.click('#fileMenu summary'); await neste_bilde(pg)
        await pg.click('#bNew'); await pg.wait_for_function("DNTTegn.model().walls.length===0"); await neste_bilde(pg)
        await felt('input[data-f=name]', 'Anneks')
        await ev("DNTTegn.run('addWall',{a:{x:-1500,y:-1500},b:{x:8700,y:6300}})"); await ev('DNTTegn.fit()'); await pg.keyboard.press('Control+z')
        await ev("document.querySelector('#toast').classList.remove('show')"); await pg.mouse.move(mus['x'], mus['y']); await neste_bilde(pg)

        # ---------- opptak: bildene fra nettleseren med tidsstempel ----------
        cdp = await pg.context.new_cdp_session(pg); rammer = []
        def ramme(f):
            i = len(rammer); fil = os.path.join(BILDER, f'{i:05d}.jpg')
            open(fil, 'wb').write(base64.b64decode(f['data'])); rammer.append((fil, f['metadata']['timestamp']))
            asyncio.ensure_future(cdp.send('Page.screencastFrameAck', {'sessionId': f['sessionId']}))
        cdp.on('Page.screencastFrame', ramme)
        await cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'maxWidth': 1920, 'maxHeight': 1080})
        await vent(2200); await ev('FILM.bortKort()'); await vent(500)

        # 1. Ytterveggene med skrevne mål
        await tekst('Alt har en hurtigtast. Klikk, og skriv målet.')
        await tast('w', pause=500)
        await pg.select_option('#props select[data-f=type]', 'yv'); await felt('input[data-f=height]', 2100)
        await pg.select_option('#props select[data-f=just]', 'R'); await neste_bilde(pg)
        await klikk(0, 0); await til(3000, 0, 600); await skriv(7200, 500)
        await til(7200, 2400, 600); await skriv(4800, 500)
        await til(3600, 4800, 600); await skriv(7200, 500)
        await klikk(0, 0, 600); await tast(' ', 'Mellomrom', 900)

        # 2. Innervegger: rommene finnes av seg selv
        await tekst('Rommene finner seg selv, med areal.')
        await tast('w', pause=300)
        for _ in range(6):
            if (await ev("document.querySelector('#props select[data-f=type]').value")) == 'iv': break
            await pg.keyboard.press('Tab'); await neste_bilde(pg)
        await pg.select_option('#props select[data-f=just]', 'C'); await neste_bilde(pg)
        await klikk(4600, 250); await klikk(4600, 4550, 700); await pg.keyboard.press('Escape'); await vent(700)
        await klikk(4660, 2400); await klikk(6950, 2400, 700); await tast(' ', 'Mellomrom', 300)
        await til(2300, 2600, 700); await vent(1800)

        # 3. Dører og vinduer, og en kopi med Ctrl+M
        await tekst('Dører og vinduer. Ctrl+M kopierer.')
        await tast('d', pause=300); await felt('input[data-f=width]', 900); await til(1200, 125, 500); await klikk(2000, 125, 700); await vent(300)
        await felt('input[data-f=width]', 800); await klikk(4600, 3500, 600); await vent(300)
        await tast(' ', 'Mellomrom', 300); await klikk(4600, 3500, 400)
        await tast('Control+m', 'Ctrl+M', 300); await klikk(4600, 3500, 300); await til(4600, 2500, 800); await skriv(2500, 700)
        await tast('n', pause=300)
        await pg.select_option('#props select[data-a=preset]', '2'); await neste_bilde(pg)
        await felt('input[data-f=width]', 1200); await felt('input[data-f=height]', 1100)
        for x, y in [(3500, 125), (125, 2400), (1100, 4675)]: await klikk(x, y, 450)
        await pg.select_option('#props select[data-a=preset]', '3'); await neste_bilde(pg)
        await felt('input[data-f=width]', 700); await felt('input[data-f=height]', 1000)
        for x, y in [(5105, 4675), (7075, 945)]: await klikk(x, y, 450)
        await tast(' ', 'Mellomrom', 1000)

        # 4. Ny etasje, hems og trapp. Hemsen gjøres mindre i bakgrunnen (som i guiden: over soverommene, 150 tykk)
        await tekst('Ny etasje med hems, og trapp opp.')
        await pg.select_option('#lvlSel', '__ny'); await neste_bilde(pg); await vent(900)
        await tast('Control+a', 'Ctrl+A', 300); await felt('input[data-f=height]', 150); await vent(900); await pg.keyboard.press('Escape')
        m = await Mo(); L2 = m['levels'][-1]['id']; sl = [x for x in m['slabs'] if x['lvl'] == L2][0]
        await ev("a=>DNTTegn.run('updateSlab',a)", {'id': sl['id'], 'walls': [], 'paths': [[{'x': 4535, 'y': 250}, {'x': 6950, 'y': 250}, {'x': 6950, 'y': 4550}, {'x': 4535, 'y': 4550}]], 'thick': 150})
        await neste_bilde(pg); await vent(600)
        await tast('PageDown', 'PgDn', 500)
        await tast('e', pause=300)
        for _ in range(6):
            if (await ev("document.querySelector('#props select[data-f=kind]').value")) == 'bratt': break
            await pg.keyboard.press('Tab'); await neste_bilde(pg)
        await klikk(3255, 2400, 600); await til(4100, 2400, 900); await klikk(4500, 2400, 500); await tast(' ', 'Mellomrom', 1200)

        # 5. Tak og 3D
        await tekst('Tak, og 3D som følger med.')
        await tast('PageUp', 'PgUp', 400); await tast('r', pause=300)
        await pg.select_option('#props select[data-f=kind]', 'gable'); await neste_bilde(pg); await felt('input[data-f=pitch]', 27)
        await til(2500, 4675, 600); await klikk(3600, 4675, 500); await vent(900)
        await tast(' ', 'Mellomrom', 300)
        # stor 3D med knappen over 3D-vinduet, dra for å dreie, og tilbake
        bb = await pg.locator('#b3Big').bounding_box(); await gli(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2, 600)
        await pg.mouse.click(mus['x'], mus['y']); await neste_bilde(pg); await vent(1200)
        c = await pg.locator('#v3c').bounding_box()
        await gli(c['x'] + c['width'] * 0.40, c['y'] + c['height'] * 0.55, 500); await pg.mouse.down()
        await gli(c['x'] + c['width'] * 0.62, c['y'] + c['height'] * 0.50, 2800); await pg.mouse.up(); await vent(1200)
        bb = await pg.locator('#b3Big').bounding_box(); await gli(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2, 500)
        await pg.mouse.click(mus['x'], mus['y']); await neste_bilde(pg); await pg.keyboard.press('Escape')

        # 6. Inventar fra biblioteket
        await tekst('Inventar fra biblioteket.')
        await tast('PageDown', 'PgDn', 400)
        async def mobel(g, x, y):
            await pg.keyboard.press('i'); await neste_bilde(pg); await pg.click(f'#props [data-g={g}]'); await neste_bilde(pg); await vent(300); await klikk(x, y, 650); await vent(250)
        await ev('v=>FILM.tast(...v)', ['I'])
        await mobel('bord4', 950, 2395); await mobel('familiekoye', 6145, 3500)
        await pg.keyboard.press('i'); await neste_bilde(pg); await pg.click('#props [data-g=koye2]'); await neste_bilde(pg)
        await pg.keyboard.press('s'); await pg.keyboard.press('q'); await vent(300); await klikk(5950, 1940, 650); await tast(' ', 'Mellomrom', 1200)

        # 7. Tegningsarket: lages av seg selv fra modellen, slik programmet setter det opp uten noen innstillinger
        await tekst('Plan, snitt og fasader lages av seg selv.')
        await tast('a', pause=300); await vent(1200)
        await ev("document.querySelector('#sheetWrap').scrollTop=0")
        await vent(3200)
        n = await ev("document.querySelectorAll('#sheetWrap svg').length")
        for k in range(1, n):
            f0 = await ev("document.querySelector('#sheetWrap').scrollTop")
            for i in range(1, 41):
                await ev("([k,t,f])=>{const w=document.querySelector('#sheetWrap'),s=w.querySelectorAll('svg')[k];const m=s.getBoundingClientRect().top-w.getBoundingClientRect().top+w.scrollTop-20;w.scrollTop=f+(m-f)*t}",
                         [k, 1 - (1 - i / 40) ** 3, f0])
                await vent(33)
            await vent(3400)
        await tekst('')

        # sluttkort
        await ev('h=>FILM.kort(h)', SLUTT); await vent(4500)
        await cdp.send('Page.stopScreencast'); await vent(200)
        print('feil i siden:', errs); await b.close()

    # ---------- MP4: hvert bilde står til det neste kom, 30 bilder i sekundet ----------
    liste = os.path.join(UT, 'bilder.txt')
    with open(liste, 'w', encoding='utf-8') as f:
        for i, (fil, t) in enumerate(rammer):
            d = (rammer[i + 1][1] - t) if i + 1 < len(rammer) else 0.5
            f.write(f"file '{fil.replace(os.sep, '/')}'\nduration {max(d, 0.001):.4f}\n")
        f.write(f"file '{rammer[-1][0].replace(os.sep, '/')}'\n")
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    subprocess.run([ff, '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', liste,
                    '-vf', 'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:white,fps=30,scale=out_range=tv,format=yuv420p',
                    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-preset', 'slow', '-crf', '22', '-movflags', '+faststart', MAL], check=True)
    lengde = rammer[-1][1] - rammer[0][1]
    if MUSIKK:
        stum = os.path.join(UT, 'stum.mp4'); shutil.move(MAL, stum); d = lengde + 0.5
        subprocess.run([ff, '-y', '-loglevel', 'error', '-i', stum, '-i', MUSIKK, '-filter_complex',
                        f'[1:a]atrim=0:{d:.2f},asetpts=PTS-STARTPTS,loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:d=0.3,afade=t=out:st={d - 2.5:.2f}:d=2.5[a]',
                        '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', MAL], check=True)
        os.remove(stum)
    print(f'{len(rammer)} bilder, {lengde:.1f} s, {os.path.getsize(MAL) / 1e6:.1f} MB: {MAL}')

asyncio.run(main())
