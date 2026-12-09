"""Sammenligner den gamle og den nye metoden for fotavtrykket (trinn G i docs/plan-forenkling.md).

  python tests/sammenlign_fotavtrykk.py          regner begge for alle bygg og skriver avvikene
  -j N                                            antall testfiler samtidig (standard 4)

Gammel: loopFootprint, outerFootprint, untangle, cleanRing og footprint fra src/028_found.js i commit GAMMEL (før byttet), hentet med git
og lagt inn som footprintOld. Ny: footprint() i index.html.
Byggene: alle modellene i tests/ref/fotavtrykk.json (eksemplene, tests/ref/*.dnt.json, Slettningsbu og modellene fra test_fotavtrykk.py),
og alle veggsett som footprint() kalles med når testene tests/test_*.py kjøres (unntatt test_mcp.py og test_fotavtrykk_ref.py).
Testene kjøres med en kopi av index.html der footprint() også regner den gamle metoden og melder fra om hvert nytt veggsett.
Avvik: ulikt antall hjørner, eller største avstand mellom ringene over 1 mm, eller bare én av dem gir et fotavtrykk.
Skriver tests/ut/fotavtrykk_sammenligning/ (et PNG per bygg med avvik: veggene grå, gammel rød, ny blå, og avvik.json)
og tabellen tests/ut/fotavtrykk_sammenligning/avvik.md (tall og filnavn). Vurderingene og konklusjonen står i docs/fotavtrykk-sammenligning.md,
som skriptet ikke rører. Krever git og Pillow."""
import asyncio, json, math, os, runpy, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common
from common import ROOT, OUT, launch_args, vent_klar
UT = os.path.join(OUT, 'fotavtrykk_sammenligning')
DOK = os.path.join(UT, 'avvik.md')  # vurderingene står i docs/fotavtrykk-sammenligning.md
GAMMEL = 'd480ecb'
GAMLE = ('loopFootprint', 'outerFootprint', 'untangle', 'cleanRing', 'footprint')


def gammel_kode():
    """De gamle funksjonene fra GAMMEL, med footprint omdøpt til footprintOld."""
    src = subprocess.run(['git', 'show', GAMMEL + ':src/028_found.js'], cwd=ROOT, capture_output=True, text=True, encoding='utf-8', check=True).stdout
    ut, med = [], False
    for l in src.splitlines():
        if l.startswith(('function ', 'const ', '//')):
            med = any(l.startswith(f'function {n}(') for n in GAMLE)
        if med: ut.append(l)
    return chr(10).join(ut).replace('function footprint(', 'function footprintOld(')


HOOK = r'''
{const __ny=footprint,seen=new Set();window.__fpCmp=[];
 footprint=function(ws){const b=__ny(ws);try{const w1=ws.filter(w=>wlen(w)>1),key=JSON.stringify(w1.map(w=>[w.a,w.b,T(w).t]).sort());
  if(w1.length&&!seen.has(key)){seen.add(key);const a=footprintOld(ws),q=r=>r?r.map(p=>[Math.round(p.x*100)/100,Math.round(p.y*100)/100]):null,
   rec={walls:w1.map(w=>[w.a.x,w.a.y,w.b.x,w.b.y,T(w).t]),old:q(a),ny:q(b)};window.__fpCmp.push(rec);if(window.__fpRec)window.__fpRec(JSON.stringify(rec))}}
  catch(e){if(window.__fpRec)window.__fpRec(JSON.stringify({err:String(e)}))}return b}}
window.DNTTegn._alleFp=()=>{for(const l of M.levels)for(const g of buildingsOn(l.id))footprint(g);return window.__fpCmp};
'''


def krok_index():
    src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    i = src.rindex('\n}\n</script>')
    src = src[:i] + '\n' + gammel_kode() + '\n' + HOOK + src[i:]
    p = os.path.join(OUT, 'sammenlign_index.html')
    open(p, 'w', encoding='utf-8', newline='\n').write(src)
    return p


def en_test(fil, ut):
    """Kjører én testfil med kroken (i denne prosessen) og skriver veggsettene til ut."""
    rec = []
    common.INDEX = 'file://' + krok_index_sti + '?eksempel'
    gammel = common.route

    async def route2(pg):
        await gammel(pg)
        if not getattr(pg, '_fp', False):
            pg._fp = True
            await pg.expose_function('__fpRec', lambda s: rec.append(json.loads(s)))
    common.route = route2
    stdout = sys.stdout
    sys.stdout = open(os.devnull, 'w', encoding='utf-8')
    try:
        runpy.run_path(os.path.join(ROOT, 'tests', fil), run_name='__main__')
    except SystemExit as e:
        if e.code not in (None, 0): rec.append({'err': f'{fil}: {e!r}'})
    except BaseException as e:
        rec.append({'err': f'{fil}: {e!r}'})
    finally:
        sys.stdout = stdout
    json.dump(rec, open(ut, 'w', encoding='utf-8'))


async def fra_ref():
    from playwright.async_api import async_playwright
    ref = json.load(open(os.path.join(ROOT, 'tests', 'ref', 'fotavtrykk.json'), encoding='utf-8'))
    modeller = {**ref['filer'], **{f'test_fotavtrykk #{i + 1}': m for i, m in enumerate(ref['test_fotavtrykk'])}}
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        await common.route(pg); await pg.goto('file://' + krok_index_sti + '?eksempel'); await vent_klar(pg)
        out = [dict(r, kilde='?eksempel') for r in await pg.evaluate('DNTTegn._alleFp()')]
        for k, m in modeller.items():
            n = await pg.evaluate('()=>window.__fpCmp.length')
            await pg.evaluate('m=>DNTTegn.load(m)', m)
            out += [dict(r, kilde=k) for r in (await pg.evaluate('DNTTegn._alleFp()'))[n:]]
        await b.close()
    return out


def avstand(p, a, b):
    ab = (b[0] - a[0], b[1] - a[1]); L2 = ab[0] ** 2 + ab[1] ** 2 or 1
    t = max(0, min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / L2))
    return math.hypot(p[0] - a[0] - t * ab[0], p[1] - a[1] - t * ab[1])


def til_ring(p, r):
    return min(avstand(p, r[i], r[(i + 1) % len(r)]) for i in range(len(r)))


def areal(r):
    return abs(sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r)))) / 2


def sammenlign(rec):
    o, n = rec.get('old'), rec.get('ny')
    if not o and not n: return None
    if not o or not n: return {'da': None, 'dh': None, 'maks': None, 'ho': len(o or []), 'hn': len(n or [])}
    maks = max(max(til_ring(p, n) for p in o), max(til_ring(p, o) for p in n))
    return {'da': round((areal(n) - areal(o)) / 1e6, 4), 'ho': len(o), 'hn': len(n), 'maks': round(maks, 1)}


def tegn(rec, fil):
    from PIL import Image, ImageDraw
    pts = [(w[0], w[1]) for w in rec['walls']] + [(w[2], w[3]) for w in rec['walls']] + (rec['old'] or []) + (rec['ny'] or [])
    x0 = min(p[0] for p in pts) - 600; x1 = max(p[0] for p in pts) + 600
    y0 = min(p[1] for p in pts) - 600; y1 = max(p[1] for p in pts) + 600
    S = 900 / max(x1 - x0, y1 - y0)
    im = Image.new('RGB', (int((x1 - x0) * S) + 1, int((y1 - y0) * S) + 1), 'white'); d = ImageDraw.Draw(im)
    P = lambda p: ((p[0] - x0) * S, (y1 - p[1]) * S)
    for w in rec['walls']:
        a, b, h = (w[0], w[1]), (w[2], w[3]), w[4] / 2
        L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; nx, ny = -(b[1] - a[1]) / L * h, (b[0] - a[0]) / L * h
        d.polygon([P((a[0] + nx, a[1] + ny)), P((b[0] + nx, b[1] + ny)), P((b[0] - nx, b[1] - ny)), P((a[0] - nx, a[1] - ny))], fill=(215, 215, 215), outline=(160, 160, 160))
    for r, c, wd in [(rec['old'], (220, 0, 0), 5), (rec['ny'], (0, 60, 230), 2)]:
        if r: d.line([P(p) for p in r + [r[0]]], fill=c, width=wd)
    im.save(fil)


def main():
    global krok_index_sti
    if '--en' in sys.argv:
        i = sys.argv.index('--en'); krok_index_sti = sys.argv[i + 3]
        en_test(sys.argv[i + 1], sys.argv[i + 2]); return
    j = int(sys.argv[sys.argv.index('-j') + 1]) if '-j' in sys.argv else 4
    os.makedirs(UT, exist_ok=True)
    for f in os.listdir(UT): os.remove(os.path.join(UT, f))
    krok_index_sti = krok_index()
    alle = asyncio.run(fra_ref())
    tester = sorted(f for f in os.listdir(os.path.join(ROOT, 'tests')) if f.startswith('test_') and f.endswith('.py')
                    and f not in ('test_mcp.py', 'test_fotavtrykk_ref.py'))

    def kjor(f):
        ut = os.path.join(UT, f[:-3] + '.json')
        subprocess.run([sys.executable, os.path.abspath(__file__), '--en', f, ut, krok_index_sti], cwd=ROOT,
                       env={**os.environ, 'PYTHONIOENCODING': 'utf-8'}, capture_output=True, timeout=600)
        r = json.load(open(ut, encoding='utf-8')) if os.path.exists(ut) else [{'err': f + ': ingen utdata'}]
        os.remove(ut) if os.path.exists(ut) else None
        return [dict(x, kilde=f) for x in r]
    with ThreadPoolExecutor(j) as ex:
        for r in ex.map(kjor, tester): alle += r
    feil = [r for r in alle if 'err' in r]
    sett, bygg = set(), []
    for r in alle:
        if 'err' in r: continue
        k = json.dumps(sorted(r['walls']))
        if k in sett: continue
        sett.add(k); bygg.append(r)
    avvik = []
    for r in bygg:
        s = sammenlign(r)
        if s is None: continue
        if s['maks'] is None or s['ho'] != s['hn'] or s['maks'] > 1:
            avvik.append((r, s))
    rader = []
    for k, (r, s) in enumerate(avvik, 1):
        fil = f'avvik_{k:03d}.png'
        try: tegn(r, os.path.join(UT, fil))
        except Exception as e: fil = f'(ingen PNG: {e})'
        rader.append((k, r['kilde'], len(r['walls']), s, fil))
    json.dump([dict(r, **s, nr=k) for k, (r, s) in enumerate(avvik, 1)], open(os.path.join(UT, 'avvik.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    lik = sum(1 for r in bygg if sammenlign(r) is not None) - len(avvik)
    tom = sum(1 for r in bygg if sammenlign(r) is None)
    lin = ['# Fotavtrykk: gammel og ny metode', '',
           'Laget av `python tests/sammenlign_fotavtrykk.py` (trinn G i `docs/plan-forenkling.md`). Vurderingene står i `docs/fotavtrykk-sammenligning.md`.',
           'Bilder i samme mappe: veggene grå, gammel ytterkant rød, ny blå. Avvik = ulikt antall hjørner, største avstand mellom ringene over 1 mm,',
           'eller bare én metode gir fotavtrykk. Areal i m² (ny minus gammel), avstand i mm.', '',
           f'Veggsett regnet: {len(bygg)}. Like (innen 1 mm, samme antall hjørner): {lik}. Uten fotavtrykk i begge: {tom}. Avvik: {len(avvik)}.'
           + (f' Feil under kjøringen: {len(feil)}.' if feil else ''), '',
           '| Nr | Kilde | Vegger | Hjørner før | Hjørner nå | Areal endret | Største avstand | Vurdering | Bilde |', '|---|---|---|---|---|---|---|---|---|']
    for k, kilde, nv, s, fil in rader:
        lin.append(f"| {k} | {kilde} | {nv} | {s['ho']} | {s['hn']} | {'' if s['da'] is None else s['da']} | {'' if s['maks'] is None else s['maks']} |  | {fil} |")
    open(DOK, 'w', encoding='utf-8', newline='\n').write('\n'.join(lin) + '\n')
    print(f'{len(bygg)} veggsett, {lik} like, {tom} uten fotavtrykk, {len(avvik)} avvik, {len(feil)} feil', [f['err'] for f in feil][:5])
    print(f'Skrev {DOK} og {UT}')


krok_index_sti = None
if __name__ == '__main__':
    main()
