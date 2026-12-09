"""Referanse for fotavtrykket (docs/plan-forenkling.md, avsnitt 2, «Hvordan vi sjekker at eldre filer gir samme resultat»).

  python tests/ref_fotavtrykk.py           lager tests/ref/fotavtrykk.json med koden som er bygd nå (index.html)
  python tests/ref_fotavtrykk.py --samle   samler også modellene fra test_fotavtrykk.py på nytt (ellers brukes de som står i referansen)

Modellene: eksempler/*.dnt.json, tests/ref/*.dnt.json, Slettningsbu (?eksempel) og byggene test_fotavtrykk.py lager
(modellen som er åpen hver gang testen åpner en ny med DNTTegn.load). For hver etasje: byggene (buildingsOn), fotavtrykket
(footprint, ringen avrundet til 0,1 mm), areal (mm², avrundet til 1), antall hjørner, veggene i bygget og hvilket bygg som er størst
(largestBuilding). Modellene lagres i referansen, så testen (test_fotavtrykk_ref.py) regner på de samme.
Referansen ble laget 9. desember 2026 med koden før bibliotekene ble bakt inn (trinn B og C), og laget på nytt samme dag med den nye
ytterkanten (trinn G). Avvikene mellom den gamle og den nye står i docs/fotavtrykk-sammenligning.md."""
import asyncio, glob, json, os, runpy, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common
from common import ROOT, OUT, launch_args, route, vent_klar
REF = os.path.join(ROOT, 'tests', 'ref', 'fotavtrykk.json')

# Testkrok, settes inn i blokken i en kopi av index.html (som tests/ref/geo_hook.js)
HOOK = r'''
window.DNTTegn._fotavtrykk=()=>{const q=x=>Math.round(x*10)/10;
 return M.levels.map(l=>{const gs=buildingsOn(l.id),big=largestBuilding(gs);
  return{lvl:l.id,bygg:gs.map(g=>{const fp=footprint(g);
   return{vegger:g.map(w=>w.id).sort(),hjorner:fp?fp.length:0,areal:fp?Math.round(Math.abs(ringArea(fp))):null,
    ring:fp?fp.map(p=>[q(p.x),q(p.y)]):null}}),storst:big?gs.indexOf(big):-1}})};
'''


def krok_url():
    """En kopi av index.html med testkroken, i tests/ut/."""
    src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    i = src.rindex('\n}\n</script>')
    src = src[:i] + '\n' + HOOK + src[i:]
    p = os.path.join(OUT, 'fotavtrykk_index.html')
    open(p, 'w', encoding='utf-8', newline='\n').write(src)
    return 'file://' + p + '?eksempel'


def samle():
    """Kjører test_fotavtrykk.py og tar vare på modellen som er åpen hver gang testen kaller DNTTegn.load."""
    modeller = []
    INIT = '''(()=>{let v;Object.defineProperty(window,'DNTTegn',{configurable:true,get(){return v},set(x){v=x;const L=x.load;
      x.load=function(){try{const m=x.model();if(m.walls&&m.walls.length)window.__samle(JSON.stringify(m))}catch(e){}return L.apply(this,arguments)}}})})()'''
    gammel = common.route

    async def route2(pg):
        await gammel(pg)
        if not getattr(pg, '_samler', False):
            pg._samler = True
            await pg.expose_function('__samle', lambda s: modeller.append(s))
            await pg.add_init_script(INIT)
    common.route = route2
    try:
        runpy.run_path(os.path.join(ROOT, 'tests', 'test_fotavtrykk.py'), run_name='__main__')
    finally:
        common.route = gammel
    ut, sett = [], set()
    for s in modeller:
        if s not in sett:
            sett.add(s); ut.append(json.loads(s))
    return ut


def modeller_fra_filer():
    out = {}
    for f in sorted(glob.glob(os.path.join(ROOT, 'eksempler', '*.dnt.json')) + glob.glob(os.path.join(ROOT, 'tests', 'ref', '*.dnt.json'))):
        out[os.path.relpath(f, ROOT).replace(os.sep, '/')] = json.load(open(f, encoding='utf-8'))
    return out


async def beregn(modeller):
    """Fotavtrykket for hver modell (navn -> modell). Gir (resultat, sidefeil)."""
    from playwright.async_api import async_playwright
    url = krok_url()
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(url); await vent_klar(pg)
        res = {'?eksempel': await pg.evaluate('DNTTegn._fotavtrykk()')}
        for k, m in modeller.items():
            await pg.evaluate('m=>DNTTegn.load(m)', m)
            res[k] = await pg.evaluate('DNTTegn._fotavtrykk()')
        await b.close()
    return res, errs


def main():
    gammel = json.load(open(REF, encoding='utf-8')) if os.path.exists(REF) else None
    fra_test = samle() if ('--samle' in sys.argv or not gammel) else gammel['test_fotavtrykk']
    modeller = {**modeller_fra_filer(), **{f'test_fotavtrykk #{i + 1}': m for i, m in enumerate(fra_test)}}
    res, errs = asyncio.run(beregn(modeller))
    ref = {'filer': {k: v for k, v in modeller.items() if not k.startswith('test_')}, 'test_fotavtrykk': fra_test, 'fotavtrykk': res}
    json.dump(ref, open(REF, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    n = sum(len(l['bygg']) for v in res.values() for l in v)
    print(f'Referanse lagret: {REF} ({len(res)} modeller, {n} bygg, {os.path.getsize(REF) // 1024} kB)', errs[:3])


if __name__ == '__main__':
    main()
