"""Programmet virker uten nett (9. desember 2026, trinn B i docs/plan-forenkling.md): three.js og polygon-clipping er bakt inn i index.html
(fra vendor/). Siden åpnes med alle nettforespørsler stoppet: ingen forespørsler, begge bibliotekene finnes, 3D tegnes, rom finnes og
fotavtrykket regnes ut. index.html har ingen script-lenker til nettet."""
import asyncio, os, re, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c, m): print(('OK   ' if c else 'FAIL ') + m)

async def main():
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    ok(not re.search(r'<script[^>]+src=', html), 'index.html har ingen <script src> (bibliotekene er bakt inn)')
    for f in ('three.min.js', 'polygon-clipping.umd.min.js'):
        lib = open(os.path.join(ROOT, 'vendor', f), encoding='utf-8').read().rstrip('\n')
        ok(lib in html, f'vendor/{f} ligger uendret i index.html')
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        nett = []
        def stopp(r):
            nett.append(r.request.url); return r.abort()
        await route(pg)
        await pg.route(lambda u: not u.startswith(('file:', 'data:', 'blob:', 'about:')), stopp)
        await pg.goto(INDEX); await vent_klar(pg)
        ok(not nett, f'ingen nettforespørsler ved oppstart: {nett[:5]}')
        ok(await pg.evaluate('!!window.THREE && !!window.polygonClipping'), 'three.js og polygon-clipping finnes')
        # 3D er startet (rendereren finnes, _scr3 gir et skjermpunkt) og scenen har vegger og tak (mesh fra three.js)
        scr = await pg.evaluate("DNTTegn._scr3(0,0,0)")
        mesh = await pg.evaluate("DNTTegn._geo().mesh.filter(m=>m.startsWith('M:')).length")
        ok(scr is not None and mesh > 0, f'3D er startet og tegnet: skjermpunkt {scr}, {mesh} flater')
        rom = await pg.evaluate("DNTTegn.summary().levels.flatMap(l=>l.rooms).filter(r=>r.m2>0).length")
        ok(rom > 0, f'Slettningsbu har rom med areal (polygon-clipping): {rom}')
        f = await pg.evaluate("DNTTegn.foundation(DNTTegn.run('addFound',{kind:'ring'}))")
        ok(f and f.get('solids') == 1 and f.get('m2', 0) > 0, f'ringmur under bygget regnes ut: {f}'[:200])
        ok(not nett and not errs, f'ingen nettforespørsler eller sidefeil til slutt: {nett[:3]}, {errs[:3]}')
        await b.close()
asyncio.run(main())
