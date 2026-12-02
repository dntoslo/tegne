"""Lager src/09_logo.js fra referanse/dnt-oslo-og-omegn-logo.png (JPEG på hvit bunn, base64).
Kjør fra repo-roten: python tools/lag_logo.py  (krever pip install pillow), deretter python build.py"""
import base64, io
from PIL import Image
im = Image.open('referanse/dnt-oslo-og-omegn-logo.png').convert('RGBA')
bg = Image.new('RGB', im.size, (255, 255, 255)); bg.paste(im, mask=im.split()[3])
buf = io.BytesIO(); bg.save(buf, 'JPEG', quality=95, subsampling=0)
b64 = base64.b64encode(buf.getvalue()).decode('ascii')
open('src/09_logo.js', 'w', encoding='utf-8', newline='\n').write(
    '/* DNT Oslo og Omegn-logo til tegningshodet. Laget av tools/lag_logo.py, ikke rediger for hånd. */\n'
    f"const LOGO={{w:{im.size[0]},h:{im.size[1]},jpg:'{b64}'}};\n")
print(im.size, len(b64), 'tegn base64')
