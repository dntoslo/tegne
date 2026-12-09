import glob,os
# Slår sammen src/ til index.html, med bibliotekene fra vendor/ bakt inn (three.js r128 og polygon-clipping 0.15.7, se vendor/README.md),
# så programmet virker uten nett. Leser og skriver UTF-8 (Windows bruker ellers cp1252).
src=sorted(glob.glob('./src/*'))
rd=lambda f:open(f,encoding='utf-8').read()
head=rd([f for f in src if f.endswith('.html')][0])
js='\n'.join(rd(f) for f in src if f.endswith('.js'))
def lib(f):
    t=rd('./vendor/'+f)
    if '</script' in t.lower(): raise SystemExit(f'vendor/{f} inneholder </script')
    return '<script>/* vendor/'+f+' */\n'+t.rstrip('\n')+'\n</script>\n'
out=head+lib('three.min.js')+lib('polygon-clipping.umd.min.js')+'<script>\n{\n'+js+'\n}\n</script>\n</body>\n</html>\n'
open('./index.html','w',encoding='utf-8',newline='\n').write(out)
print(len(out.encode('utf-8')),'byte')
