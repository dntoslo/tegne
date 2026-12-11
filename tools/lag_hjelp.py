"""Lager hjelpesidene hjelp/index.html (bruksanvisning), hjelp/tutorial-anneks.html (guiden) og hjelp/tutorial-utebod.html
fra Markdown-filene i hjelp/. Kjør fra repo-roten: python tools/lag_hjelp.py  (krever pip install markdown).
Med --pdf lages også hjelp/tutorial-anneks.pdf, skrevet ut fra HTML-siden med Chromium (krever playwright).
Skjermbildene i hjelp/bilder/ lages av python tests/tutorial_anneks.py --skriv-repo og tests/tutorial_utebod.py --skriv-repo
(uten flagget havner de i tests/ut/repo/)."""
import re, sys, os, markdown

SIDER = [('bruksanvisning.md', 'index.html', 'Bruksanvisning'), ('tutorial-anneks.md', 'tutorial-anneks.html', 'Kom i gang'), ('tutorial-utebod.md', 'tutorial-utebod.html', 'Tutorial: utebod')]
MAL = '''<!DOCTYPE html>
<html lang="no"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{tittel} · DNT Tegn</title>
<style>
:root{{color-scheme:light dark;--bg:light-dark(#fff,#16181a);--ink:light-dark(#1d1f22,#e7e5e1);--mute:light-dark(#6b6e73,#9a9da2);--line:light-dark(#d9d6d0,#3a3d41);--soft:light-dark(#f4f2ee,#202326);--red:#d82d20}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}}
header{{border-bottom:1px solid var(--line);padding:10px 16px;display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center}}
header b{{display:flex;gap:8px;align-items:center}}header b i{{width:14px;height:14px;background:var(--red);border-radius:2px;display:inline-block}}
header a{{color:var(--ink);text-decoration:none;padding:4px 2px;border-bottom:2px solid transparent}}header a.on{{border-color:var(--red)}}
header a.app{{margin-left:auto;background:var(--red);color:#fff;border-radius:6px;padding:5px 12px}}
main{{max-width:860px;margin:0 auto;padding:16px 16px 60px}}
h1{{font-size:28px;line-height:1.25;margin:18px 0 10px}}h2{{font-size:21px;margin:34px 0 8px;padding-top:6px;border-top:1px solid var(--line)}}
a{{color:var(--red)}}img{{max-width:100%;height:auto;border:1px solid var(--line);border-radius:6px;display:block;margin:10px 0 4px}}
table{{border-collapse:collapse;width:100%;font-size:15px;margin:10px 0;display:block;overflow-x:auto}}th,td{{text-align:left;vertical-align:top;padding:6px 10px 6px 0;border-bottom:1px solid var(--line)}}
th{{font-weight:650}}code{{background:var(--soft);padding:1px 5px;border-radius:4px;font-size:.92em}}
li{{margin:3px 0}}
@media print{{:root{{color-scheme:light}}header{{display:none}}body{{font-size:11pt;line-height:1.5}}main{{max-width:none;padding:0}}
h1{{margin-top:0}}.sideskift{{break-before:page}}h2,h3{{break-after:avoid}}h2{{margin-top:22px}}img{{break-inside:avoid;max-height:12.5cm;width:auto;margin:8px auto 4px}}tr,li{{break-inside:avoid}}a{{color:inherit}}}}
</style></head><body>
<header><b><i></i>DNT Tegn</b>{nav}<a class="app" href="../">Åpne programmet</a></header>
<main>
{innhold}
</main></body></html>
'''
for kilde, ut, tittel in SIDER:
    md = open('hjelp/' + kilde, encoding='utf-8').read()
    for k, u, _ in SIDER: md = md.replace('(' + k + ')', '(' + u + ')')
    html = markdown.markdown(md, extensions=['tables'])
    nav = ''.join(f'<a href="{u}"{" class=on" if u == ut else ""}>{t}</a>' for _, u, t in SIDER)
    h1 = re.search(r'<h1>(.*?)</h1>', html).group(1)
    open('hjelp/' + ut, 'w', encoding='utf-8', newline='\n').write(MAL.format(tittel=h1, nav=nav, innhold=html))
    print('laget hjelp/' + ut)

if '--pdf' in sys.argv:
    from playwright.sync_api import sync_playwright
    kilde = 'file:///' + os.path.abspath('hjelp/tutorial-anneks.html').replace(os.sep, '/')
    with sync_playwright() as p:
        b = p.chromium.launch(**({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
        pg = b.new_page(); pg.route('http*://**', lambda r: r.abort()); pg.goto(kilde); pg.emulate_media(media='print')
        # lenkene i PDF-en skal gå til nettsidene, ikke til filene på maskinen som laget den
        pg.evaluate("b=>document.querySelectorAll('a[href]').forEach(a=>{const h=a.getAttribute('href');if(!/^(https?:|mailto:|#)/.test(h))a.href=new URL(h,b).href})", 'https://dntoslo.github.io/tegne/hjelp/')
        pg.pdf(path='hjelp/tutorial-anneks.pdf', format='A4', margin={'top': '16mm', 'bottom': '16mm', 'left': '16mm', 'right': '16mm'},
               display_header_footer=True, header_template='<span></span>',
               footer_template='<div style="font:8pt system-ui;color:#777;width:100%;text-align:center">DNT Tegn · Kom i gang · <span class=pageNumber></span> av <span class=totalPages></span></div>')
        b.close()
    print('laget hjelp/tutorial-anneks.pdf')
