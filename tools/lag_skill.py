"""Lager skill-pakken dnt-tegn.zip (til claude.ai) i tests/ut/.
Tar med skill/dnt-tegn/, index.html, bibliotekene fra tests/node_modules og mcp/dnt_tegn_mcp/api.md.
Kjør fra repo-roten etter python build.py: python tools/lag_skill.py"""
import os, zipfile

ROT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KILDE = os.path.join(ROT, "skill", "dnt-tegn")
NM = os.path.join(ROT, "tests", "node_modules")
EKSTRA = {
    "app/index.html": os.path.join(ROT, "index.html"),
    "app/three.min.js": os.path.join(NM, "three", "build", "three.min.js"),
    "app/polygon-clipping.umd.min.js": os.path.join(NM, "polygon-clipping", "dist", "polygon-clipping.umd.min.js"),
    "references/api.md": os.path.join(ROT, "mcp", "dnt_tegn_mcp", "api.md"),
}
UT = os.path.join(ROT, "tests", "ut", "dnt-tegn.zip")

os.makedirs(os.path.dirname(UT), exist_ok=True)
with zipfile.ZipFile(UT, "w", zipfile.ZIP_DEFLATED) as z:
    for mappe, _, filer in os.walk(KILDE):
        for f in filer:
            if f.endswith(".pyc"):
                continue
            p = os.path.join(mappe, f)
            z.write(p, "dnt-tegn/" + os.path.relpath(p, KILDE).replace(os.sep, "/"))
    for navn, p in EKSTRA.items():
        z.write(p, "dnt-tegn/" + navn)
print(f"Laget {UT} ({os.path.getsize(UT) // 1024} kB)")
