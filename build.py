import glob,os
src=sorted(glob.glob('./src/*'))
rd=lambda f:open(f,encoding='utf-8').read()
head=rd([f for f in src if f.endswith('.html')][0])
js='\n'.join(rd(f) for f in src if f.endswith('.js'))
out=head+'<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>\n<script src="https://cdn.jsdelivr.net/npm/polygon-clipping@0.15.7/dist/polygon-clipping.umd.min.js"></script>\n<script>\n{\n'+js+'\n}\n</script>\n</body>\n</html>\n'
open('./index.html','w',encoding='utf-8',newline='\n').write(out)
print(len(out),'bytes')
