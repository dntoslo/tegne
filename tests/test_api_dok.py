"""Argumentene skrives ett sted (trinn I i docs/plan-forenkling.md, 9. desember 2026): src/argumenter.json er kilden, og
mcp/dnt_tegn_mcp/api.md (delen mellom markørene), mcp/dnt_tegn_mcp/args.json og CMD_ARGS i index.html lages fra den av build.py
(tools/lag_api.py). Testen feiler når noen har endret src/argumenter.json uten å kjøre python build.py, eller har lagt til en
kommando i programmet uten argumentene. Bare standardbiblioteket og Playwright."""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import lag_api


def ok(c, m, info=''):
    print(('OK   ' if c else 'FAIL ') + m + ('' if c else f'  {info}'))


async def main():
    kilde = lag_api.les()
    K = lag_api.kommandoer(kilde)
    L = lag_api.los(kilde)

    # filene er i takt med kilden (python build.py er kjørt)
    for p, innhold in lag_api.filer().items():
        gammel = open(p, encoding='utf-8').read() if os.path.exists(p) else None
        ok(gammel == innhold, f'{os.path.relpath(p, ROOT)} er i takt med src/argumenter.json (ellers: python build.py)')
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    cmd_args = 'const CMD_ARGS=' + json.dumps(lag_api.argumenter(kilde), ensure_ascii=False, separators=(',', ':')) + ';'
    ok(cmd_args in html, 'CMD_ARGS i index.html er i takt med src/argumenter.json (ellers: python build.py)')

    # kilden er hel: hver kommando har gruppe og beskrivelse, hvert argument type og beskrivelse (egen, arvet eller felles)
    mangler = [f'{c}: g eller d' for c, s in K.items() if not s.get('g') or not s.get('d')]
    for c, s in L.items():
        for n, x in s['a'].items():
            if 't' not in x or not (x.get('d') or x.get('som')):
                mangler.append(f'{c}.{n}')
            for kn, kx in x.get('k', {}).items():
                if 't' not in kx or not kx.get('d'):
                    mangler.append(f'{c}.{n}.{kn}')
    ok(not mangler, 'alle kommandoer og argumenter har type og beskrivelse', mangler)
    feil_som = [c for c, s in K.items() if s.get('som') and s['som'] not in K]
    ok(not feil_som, 'som viser til kommandoer som finnes', feil_som)
    typer = {'tall', 'heltall', 'tekst', 'flagg', 'punkt', 'punkter', 'id', 'ider', 'objekt', 'liste'}
    ukjent = [f'{c}.{n}: {x.get("t")}' for c, s in L.items() for n, x in s['a'].items() if x.get('t') not in typer]
    ok(not ukjent, 'typene er kjente', ukjent)
    felt = set(lag_api.FELT)
    rart = [f'{c}.{n}: {k}' for c, s in K.items() for n, x in s.get('a', {}).items() for k in x if k not in felt]
    rart += [f'{c}: {k}' for c, s in K.items() for k in s if k not in ('g', 'd', 'ret', 'som', 'a')]
    ok(not rart, 'ingen ukjente felt i src/argumenter.json (skrivefeil)', rart)
    tekst = open(lag_api.KILDE, encoding='utf-8').read() + open(lag_api.API_MD, encoding='utf-8').read()
    ok(not re.search('[\u2013\u2014]', tekst), 'ingen tankestrek i src/argumenter.json og api.md')

    # api.md har hver kommando med signatur, og påkrevde argumenter er fete
    md = open(lag_api.API_MD, encoding='utf-8').read()
    del_ = md[md.find(lag_api.START):md.find(lag_api.SLUTT)]
    borte = [c for c in K if f'- `{c} {{' not in del_]
    ok(not borte, 'api.md har alle kommandoene', borte)
    ok('`addWall {`**`a`**`, `**`b`**`, type, height, base, lvl}` → id `v…`' in del_, 'api.md: signatur med fete påkrevde argumenter og retur')
    ok('| hand | `L`, `R` | `L` |' in del_ and '| win.op |' in del_, 'api.md: gyldige verdier, standard og nøklene i objekter')

    # programmet: kommandoene i CMD er de samme som i kilden, og apiCheck bruker argumentene
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX.replace('?eksempel', '')); await pg.wait_for_function('window.DNTTegn')
        kom = await pg.evaluate('DNTTegn.commands')
        ok(sorted(kom) == sorted(K), 'kommandoene i programmet (CMD) har argumenter i src/argumenter.json', set(kom) ^ set(K))
        ok(await pg.evaluate('DNTTegn.args()') == lag_api.argumenter(kilde), 'DNTTegn.args() er argumentene fra src/argumenter.json')
        try:
            await pg.evaluate("DNTTegn.run('addOpening',{})"); m = ''
        except Exception as e:
            m = str(e)
        ok('addOpening mangler wall' in m, 'manglende påkrevd argument gir feil', m)
        await pg.evaluate("DNTTegn.run('setName',{name:'x',navn:'y'})")
        adv = await pg.evaluate('DNTTegn.last().advarsler')
        ok(any('navn' in a and 'Gyldige: name' in a for a in adv), 'ukjent argument gir advarsel med de gyldige', adv)
        ok(not errs, 'ingen sidefeil', errs)
        await b.close()


asyncio.run(main())
