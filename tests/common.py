"""Felles oppsett for testene. Kjør fra repo-roten: python3 tests/<fil>.py
Krever: pip install playwright && python -m playwright install chromium, og (cd tests && npm install)."""
import os, sys
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# ?eksempel: start med Slettningsbu som før (uten utkast starter programmet ellers blankt)
INDEX='file://'+os.path.join(ROOT,'index.html')+'?eksempel'
NM=os.path.join(ROOT,'tests','node_modules')
THREE=os.path.join(NM,'three','build','three.min.js')
PC=os.path.join(NM,'polygon-clipping','dist','polygon-clipping.umd.min.js')
OUT=os.path.join(ROOT,'tests','ut'); os.makedirs(OUT,exist_ok=True)
CHROME=os.environ.get('CHROME')  # valgfritt: sti til egen Chrome
def launch_args():
    a={'args':['--use-gl=swiftshader','--enable-unsafe-swiftshader']}
    if CHROME: a['executable_path']=CHROME
    return a
async def route(pg):
    """Felles oppsett av en ny side: bibliotekene fra tests/node_modules i stedet for CDN, og 5 s tidsgrense for handlinger
    (Playwright venter ellers 30 s før en handling som ikke lar seg gjøre, gir feil)."""
    pg.set_default_timeout(5000)
    await pg.route('**/three.min.js', lambda r: r.fulfill(path=THREE, content_type='application/javascript'))
    await pg.route('**/polygon-clipping.umd.min.js', lambda r: r.fulfill(path=PC, content_type='application/javascript'))
# Venting uten faste pauser. Hendelser fra Playwright (klikk, taster, evaluate) behandles før kallet returnerer, men planen,
# panelet og 3D tegnes i neste bilde (requestAnimationFrame), og noen ting venter på en tidtaker i programmet.
NESTE_BILDE='''()=>new Promise(r=>{
  // tegningsarket tegnes 60 ms etter siste endring (renderSheetsSoon i 08_sheet.js)
  const ark=document.querySelector('#sheetWrap'), vent=ark&&!ark.hidden?70:0;
  setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(r)),vent)})'''
async def neste_bilde(pg):
    """Venter til nettleseren har tegnet to bilder (og arket er tegnet på nytt når det vises), i stedet for en fast pause."""
    await pg.evaluate(NESTE_BILDE)
async def vent_klar(pg):
    """Venter til programmet er lastet etter goto eller reload, i stedet for en fast pause."""
    await pg.wait_for_function('window.DNTTegn')
    # fit() kjøres 40 ms etter oppstart (07_io.js), og skjermkoordinatene i testene forutsetter at den er gjort
    await pg.wait_for_timeout(50); await neste_bilde(pg)
# Filer som hører til repoet (eksempler/, hjelp/, src/) skrives bare med flagget --skriv-repo (eller DNT_SKRIV_REPO=1). Ellers havner de i
# tests/ut/repo/ med samme undermapper, så testene kan kjøres samtidig (tests/kjor.py) uten å endre repoet.
SKRIV_REPO=os.environ.get('DNT_SKRIV_REPO')=='1' or '--skriv-repo' in sys.argv
def repo_fil(*deler):
    """Sti for en fil som lages til repoet: i repoet med --skriv-repo, ellers under tests/ut/repo/."""
    p=os.path.join(ROOT if SKRIV_REPO else os.path.join(OUT,'repo'),*deler)
    os.makedirs(os.path.dirname(p),exist_ok=True); return p
