"""Kjører testene, flere filer samtidig. Kjør fra hvor som helst:

  python tests/kjor.py            alle tests/test_*.py (samme som --alle)
  python tests/kjor.py --rask     den raske kjernen (lista RASK under)
  python tests/kjor.py --sjelden  visuell_*.py, tutorial_utebod.py og tutorial_anneks.py (skjermbilder, skriver til tests/ut/repo/)
  python tests/kjor.py test_valm.py test_kjeller   enkeltfiler (med eller uten .py og tests/), ikke sammen med --rask, --alle eller --sjelden
  -j N    antall filer samtidig (standard 4)
  --tid S tidsgrense per fil i sekunder (standard 300)

Hver fil kjøres som egen prosess. Utdata per fil står i tests/ut/kjoring/<navn>.txt.
En fil regnes som feil når den har FAIL, Traceback, ERR med innhold, exit-kode ulik 0, går over tidsgrensen,
eller gir 0 OK og 0 FAIL (unntatt visuell_*.py, som bare lager skjermbilder). HOPPET OVER (test_mcp.py uten uv) og SKIP-linjer
(en pakke som ezdxf, pymupdf eller ifcopenshell mangler) regnes ikke som bestått. Exit-kode 1 ved feil.
Testene får PYTHONIOENCODING=utf-8 (som når de kjøres alene i en terminal med UTF-8), ellers samme miljø.
Bare standardbiblioteket."""
import argparse, glob, os, re, shutil, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed

# Den raske kjernen (docs/plan-forenkling.md, avsnitt 3).
RASK = ['test_api_kommandoer', 'test_api_dok', 'test_mcp', 'test_romskille', 'test_rom', 'test_fotavtrykk', 'test_fundament', 'test_gulvplate_3d',
        'test_tak_regresjon', 'test_tak_vinkel', 'test_valm', 'test_etasjer', 'test_kjeller', 'test_dekke_innenfor',
        'test_trapp_typer', 'test_utsparing', 'test_tegningsark', 'test_apning_uten_dor', 'test_fotavtrykk_ref', 'test_uten_nett']
ALLE = 'test_*.py'
SJELDEN = ['visuell_*.py', 'tutorial_utebod.py', 'tutorial_anneks.py']

TESTS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TESTS)
UT = os.path.join(TESTS, 'ut', 'kjoring')


def filer(monstre):
    ut = []
    for m in monstre:
        m = os.path.basename(m)
        if not m.endswith('.py'): m += '.py'
        treff = sorted(glob.glob(os.path.join(TESTS, m)))
        if not treff: sys.exit(f'Finner ikke {m} i tests/')
        ut += [os.path.basename(t) for t in treff if os.path.basename(t) not in ut]
    return ut


def drep(p):
    """Stopper prosessen og nettleserne den har startet."""
    if os.name == 'nt':
        subprocess.run(['taskkill', '/T', '/F', '/PID', str(p.pid)], capture_output=True)
    else:
        p.kill()


def kjor(fil, tid):
    navn = fil[:-3]
    env = {**os.environ, 'PYTHONIOENCODING': 'utf-8'}
    if fil == 'test_mcp.py':
        uv = shutil.which('uv')
        if not uv:
            return {'navn': navn, 'ok': 0, 'fail': 0, 'tid': 0.0, 'feil': [], 'hoppet': True,
                    'tekst': 'HOPPET OVER: uv finnes ikke (uv run --with ./mcp python tests/test_mcp.py)\n'}
        cmd = [uv, 'run', '--with', './mcp', 'python', 'tests/test_mcp.py']
    else:
        cmd = [sys.executable, os.path.join('tests', fil)]
    t0 = time.time(); feil = []
    p = subprocess.Popen(cmd, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        b, _ = p.communicate(timeout=tid)
    except subprocess.TimeoutExpired:
        drep(p)
        try: b, _ = p.communicate(timeout=30)
        except subprocess.TimeoutExpired: b = b''
        feil.append(f'over tidsgrensen {tid} s')
    sek = time.time() - t0
    tekst = b.decode('utf-8', 'replace').replace('\r\n', '\n')
    linjer = tekst.splitlines()
    nok = sum(1 for l in linjer if re.match(r'OK\b', l))
    nfail = sum(1 for l in linjer if re.match(r'FAIL\b', l))
    hoppet = any(l.startswith('HOPPET OVER') for l in linjer)
    ntb = tekst.count('Traceback')
    nerr = sum(1 for l in linjer if re.match(r'ERR\b', l) and l[3:].strip() not in ('', '[]'))
    nskip = sum(1 for l in linjer if re.match(r'SKIP\b', l))
    if nfail: feil.append(f'{nfail} FAIL')
    if ntb: feil.append(f'{ntb} Traceback')
    if nerr: feil.append(f'{nerr} ERR med innhold')
    if nskip: feil.append(f'{nskip} SKIP (pakke mangler)')
    if p.returncode and not feil: feil.append(f'exit-kode {p.returncode}')
    # visuell_*.py lager bare skjermbilder og har ingen OK-linjer
    if not nok and not nfail and not hoppet and not feil and not navn.startswith('visuell_'): feil.append('0 OK og 0 FAIL')
    return {'navn': navn, 'ok': nok, 'fail': nfail, 'tid': sek, 'feil': feil, 'hoppet': hoppet, 'tekst': tekst}


def main():
    ap = argparse.ArgumentParser(description='Kjører testene i DNT Tegn, flere samtidig.')
    g = ap.add_mutually_exclusive_group()
    g.add_argument('--rask', action='store_true', help='den raske kjernen')
    g.add_argument('--alle', action='store_true', help='alle tests/test_*.py (standard)')
    g.add_argument('--sjelden', action='store_true', help='visuell_*.py, tutorial_utebod.py og tutorial_anneks.py')
    ap.add_argument('filer', nargs='*', help='enkeltfiler')
    ap.add_argument('-j', type=int, default=4, help='antall filer samtidig (standard 4)')
    ap.add_argument('--tid', type=float, default=300, help='tidsgrense per fil i sekunder (standard 300)')
    a = ap.parse_args()
    if a.filer and (a.rask or a.alle or a.sjelden): ap.error('gi enten filnavn eller --rask, --alle, --sjelden, ikke begge')
    try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception: pass
    liste = filer(a.filer) if a.filer else filer(RASK) if a.rask else filer(SJELDEN) if a.sjelden else filer([ALLE])
    os.makedirs(UT, exist_ok=True)
    print(f'Kjører {len(liste)} filer, {a.j} samtidig, tidsgrense {a.tid:g} s', flush=True)
    t0 = time.time(); res = []
    with ThreadPoolExecutor(max_workers=max(1, a.j)) as ex:
        fut = {ex.submit(kjor, f, a.tid): f for f in liste}
        for f in as_completed(fut):
            r = f.result(); res.append(r)
            with open(os.path.join(UT, r['navn'] + '.txt'), 'w', encoding='utf-8') as fh: fh.write(r['tekst'])
            st = 'HOPPET OVER' if r['hoppet'] and not r['feil'] else ('FEIL: ' + ', '.join(r['feil']) if r['feil'] else 'ok')
            print(f"  {r['navn']}: {r['ok']} OK, {r['fail']} FAIL, {r['tid']:.1f} s, {st}", flush=True)
    tot = time.time() - t0
    res.sort(key=lambda r: -r['tid'])
    w = max(len(r['navn']) for r in res)
    print(f"\n{'Fil'.ljust(w)}  {'OK':>5} {'FAIL':>5} {'s':>7}  Merknad")
    for r in res:
        m = ', '.join(r['feil']) or ('HOPPET OVER' if r['hoppet'] else '')
        print(f"{r['navn'].ljust(w)}  {r['ok']:>5} {r['fail']:>5} {r['tid']:>7.1f}  {m}")
    nfeil = sum(1 for r in res if r['feil'] or r['hoppet'])
    print(f"\nTOTALT {sum(r['ok'] for r in res)} OK, {sum(r['fail'] for r in res)} FAIL, {nfeil} filer med feil, {tot:.0f} s")
    print(f'Utdata per fil: {os.path.relpath(UT, ROOT)}')
    sys.exit(1 if nfeil else 0)


if __name__ == '__main__':
    main()
