"""Felles oppsett for testene. Kjør fra repo-roten: python3 tests/<fil>.py
Krever: pip install playwright && python -m playwright install chromium, og (cd tests && npm install)."""
import os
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
    await pg.route('**/three.min.js', lambda r: r.fulfill(path=THREE, content_type='application/javascript'))
    await pg.route('**/polygon-clipping.umd.min.js', lambda r: r.fulfill(path=PC, content_type='application/javascript'))
