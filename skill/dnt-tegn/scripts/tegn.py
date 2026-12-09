"""DNT Tegn uten vindu, for sandkassen i claude.ai (og andre steder uten MCP-serveren).

  python tegn.py sjekk
      Sjekker det som trengs: Playwright, Chromium og nett. Skriver en rapport.

  python tegn.py kjor STEG.json [--inn MODELL.dnt.json] [--ut MAPPE] [--navn NAVN] [--ifc] [--dxf]
      Åpner DNT Tegn skjult, laster MODELL (ellers blank tegning), kjører stegene i STEG.json
      som ett angresteg (DNTTegn.batch, liste med {"cmd": ..., "args": {...}}), og lagrer
      NAVN.dnt.json, NAVN.pdf og NAVN-plan.png i MAPPE (standard /mnt/user-data/outputs eller ./ut).
      STEG.json kan også være en tom liste [] for bare å eksportere en modell.

Programmet (index.html) og bibliotekene (three.js, polygon-clipping) ligger i pakken (mappen app/),
så siden trenger ikke nett. Bare Chromium må finnes eller kunne lastes ned.
"""
import json, os, shutil, subprocess, sys, time, socket
from pathlib import Path

HER = Path(__file__).resolve().parent.parent  # skill-mappen
APP = HER / "app"
INDEX = APP / "index.html"
THREE = APP / "three.min.js"
PC = APP / "polygon-clipping.umd.min.js"
ARGS = ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"]
SYS_CHROME = ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"]


def standard_ut():
    for p in ("/mnt/user-data/outputs", "/mnt/outputs"):
        if os.path.isdir(p) and os.access(p, os.W_OK):
            return Path(p)
    return Path.cwd() / "ut"


def nett(vert, port=443, tid=4):
    try:
        socket.create_connection((vert, port), tid).close()
        return "åpen"
    except Exception as e:
        return f"stengt ({type(e).__name__})"


def https(url, tid=8):
    import urllib.request
    try:
        with urllib.request.urlopen(url, timeout=tid) as r:
            return f"HTTP {r.status}"
    except Exception as e:
        return f"feil ({str(e)[:80]})"


def har_playwright():
    try:
        import playwright  # noqa: F401
        return True
    except ImportError:
        return False


def installer_playwright(logg):
    logg.append("Installerer playwright med pip ...")
    r = subprocess.run([sys.executable, "-m", "pip", "install", "-q", "playwright"], capture_output=True, text=True)
    logg.append("  pip: " + ("ok" if r.returncode == 0 else r.stderr.strip()[-300:]))
    return har_playwright()


def installer_chromium(logg):
    logg.append("Laster ned Chromium med playwright install ...")
    r = subprocess.run([sys.executable, "-m", "playwright", "install", "chromium"], capture_output=True, text=True)
    logg.append("  playwright install: " + ("ok" if r.returncode == 0 else (r.stderr or r.stdout).strip()[-300:]))
    return r.returncode == 0


def start(pw, logg):
    """Prøv Playwrights egen Chromium, så systemets, så nedlasting."""
    forsok = [("Playwright-Chromium", {})] + [(p, {"executable_path": p}) for p in SYS_CHROME if os.path.exists(p)]
    for navn, ekstra in forsok:
        try:
            b = pw.chromium.launch(headless=True, args=ARGS, **ekstra)
            logg.append(f"Chromium startet: {navn} ({b.version})")
            return b
        except Exception as e:
            logg.append(f"{navn}: {str(e).splitlines()[0][:200]}")
    if installer_chromium(logg):
        b = pw.chromium.launch(headless=True, args=ARGS)
        logg.append(f"Chromium startet etter nedlasting ({b.version})")
        return b
    raise SystemExit("Fant ikke Chromium og fikk ikke lastet den ned.\n" + "\n".join(logg))


def apne_side(b):
    side = b.new_page(viewport={"width": 1400, "height": 900})
    feil = []
    side.on("pageerror", lambda e: feil.append(str(e)))
    side.route("**/three.min.js", lambda r: r.fulfill(path=str(THREE), content_type="application/javascript"))
    side.route("**/polygon-clipping.umd.min.js", lambda r: r.fulfill(path=str(PC), content_type="application/javascript"))
    side.goto(INDEX.as_uri())
    side.wait_for_function("window.DNTTegn && DNTTegn.commands", timeout=30000)
    return side, feil


def sjekk():
    logg = [f"Python {sys.version.split()[0]} på {sys.platform}"]
    for f in (INDEX, THREE, PC):
        logg.append(f"{f.name}: {'finnes' if f.exists() else 'MANGLER'}")
    logg.append("Nett (TCP 443):")
    for v in ("pypi.org", "files.pythonhosted.org", "cdn.playwright.dev", "playwright.azureedge.net",
              "playwright.download.prss.microsoft.com", "dntoslo.github.io", "cdnjs.cloudflare.com", "cdn.jsdelivr.net"):
        logg.append(f"  {v}: {nett(v)}")
    logg.append(f"  https://pypi.org/simple/playwright/: {https('https://pypi.org/simple/playwright/')}")
    logg.append(f"  https://dntoslo.github.io/tegne/: {https('https://dntoslo.github.io/tegne/')}")
    logg.append(f"PLAYWRIGHT_BROWSERS_PATH={os.environ.get('PLAYWRIGHT_BROWSERS_PATH', '(ikke satt)')}")
    for p in SYS_CHROME + [shutil.which("chromium") or "", shutil.which("chrome") or ""]:
        if p and os.path.exists(p):
            logg.append(f"Systemets Chromium: {p}")
    if not har_playwright() and not installer_playwright(logg):
        logg.append("RESULTAT: playwright mangler og kan ikke installeres.")
        print("\n".join(logg)); return 1
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        try:
            b = start(pw, logg)
        except SystemExit as e:
            print(str(e)); return 1
        t = time.time()
        side, feil = apne_side(b)
        logg.append(f"DNT Tegn lastet på {time.time() - t:.1f} s, {len(side.evaluate('DNTTegn.commands'))} kommandoer")
        pdf = side.evaluate("DNTTegn.batch([{cmd:'addWall',args:{a:{x:0,y:0},b:{x:4000,y:0}}}]), DNTTegn.toPDF().length")
        logg.append(f"Prøvetegning og PDF: {pdf // 1024} kB")
        if feil:
            logg.append("Sidefeil: " + " | ".join(feil[:3]))
        b.close()
    logg.append("RESULTAT: DNT Tegn virker her.")
    print("\n".join(logg)); return 0


def kjor(argv):
    import argparse
    ap = argparse.ArgumentParser(prog="tegn.py kjor")
    ap.add_argument("steg"); ap.add_argument("--inn"); ap.add_argument("--ut"); ap.add_argument("--navn")
    ap.add_argument("--ifc", action="store_true"); ap.add_argument("--dxf", action="store_true")
    a = ap.parse_args(argv)
    steg = json.loads(Path(a.steg).read_text(encoding="utf-8-sig"))
    ut = Path(a.ut) if a.ut else standard_ut(); ut.mkdir(parents=True, exist_ok=True)
    logg = []
    if not har_playwright() and not installer_playwright(logg):
        raise SystemExit("playwright mangler. Kjør tegn.py sjekk.")
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        b = start(pw, logg)
        side, feil = apne_side(b)
        if a.inn:
            side.evaluate("m => DNTTegn.load(m)", json.loads(Path(a.inn).read_text(encoding="utf-8-sig")))
        res = {"resultat": None, "feil": None}
        if steg:
            try:
                res["resultat"] = side.evaluate("s => DNTTegn.batch(s)", steg)
            except Exception as e:
                res["feil"] = str(e).split("\n")[0].replace("Page.evaluate: ", "").replace("Error: ", "")
        sist = side.evaluate("DNTTegn.last ? DNTTegn.last() : {melding: DNTTegn.note()}")
        res.update(sist or {})
        navn = a.navn or side.evaluate("DNTTegn.summary().name") or "tegning"
        navn = "".join(c for c in navn if c not in '<>:"/\\|?*').strip() or "tegning"
        filer = {}
        def skriv(ending, tekst, koding="utf-8"):
            p = ut / f"{navn}{ending}"; p.write_bytes(tekst.encode(koding, errors="replace")); filer[ending] = str(p)
        skriv(".dnt.json", side.evaluate("DNTTegn.file()"))
        skriv(".pdf", side.evaluate("DNTTegn.toPDF()"), "latin-1")
        if a.ifc: skriv(".ifc", side.evaluate("DNTTegn.toIFC()"))
        if a.dxf: skriv(".dxf", side.evaluate("DNTTegn.toDXF()"))
        side.evaluate("DNTTegn.mainView('plan'); DNTTegn.fit()")
        side.wait_for_timeout(300)
        png = ut / f"{navn}-plan.png"
        el = side.query_selector("#planWrap")
        (el or side).screenshot(path=str(png)); filer["plan.png"] = str(png)
        res["oversikt"] = side.evaluate("DNTTegn.summary()")
        res["filer"] = filer
        if feil: res["sidefeil"] = feil[:5]
        b.close()
    print(json.dumps(res, ensure_ascii=False, indent=1))
    return 1 if res["feil"] else 0


if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in ("sjekk", "kjor"):
        print(__doc__); sys.exit(2)
    sys.exit(sjekk() if sys.argv[1] == "sjekk" else kjor(sys.argv[2:]))
