"""Test av MCP-serveren (mcp/). Starter serveren som en egen prosess, uten vindu, mot lokal index.html.

Kjør:  uv run --with ./mcp python tests/test_mcp.py
"""
import asyncio, json, os, sys, tempfile
from pathlib import Path

try:
    from mcp import ClientSession, StdioServerParameters, stdio_client
    import dnt_tegn_mcp  # noqa: F401
except ImportError:
    print("HOPPET OVER: kjør med  uv run --with ./mcp python tests/test_mcp.py")
    sys.exit(0)

ROT = Path(__file__).resolve().parent.parent
ok = fail = 0


def sjekk(navn, betingelse, info=""):
    global ok, fail
    if betingelse:
        ok += 1; print("OK  ", navn)
    else:
        fail += 1; print("FAIL", navn, info)


def tekst(r):
    return "".join(getattr(c, "text", "") for c in r.content)


async def main():
    tmp = Path(tempfile.mkdtemp(prefix="dnttegn-mcp-"))
    env = {**os.environ, "DNT_TEGN_URL": str(ROT / "index.html"), "DNT_TEGN_SKJULT": "1",
           "DNT_TEGN_MAPPE": str(tmp / "filer"), "DNT_TEGN_PROFIL": str(tmp / "profil")}
    par = StdioServerParameters(command=sys.executable, args=["-m", "dnt_tegn_mcp.server"], env=env)
    async with stdio_client(par) as (r, w), ClientSession(r, w) as s:
        await s.initialize()
        navn = {t.name for t in (await s.list_tools()).tools}
        sjekk("verktøyene finnes", {"dnt_tegn_kjor", "dnt_tegn_flere", "dnt_tegn_skjermbilde", "dnt_tegn_eksporter"} <= navn, navn)

        h = tekst(await s.call_tool("dnt_tegn_hjelp", {}))
        sjekk("hjelp har kommandoene", "addWall" in h and "addRoof" in h)

        await s.call_tool("dnt_tegn_apne", {"fil": "ny"})
        o = json.loads(tekst(await s.call_tool("dnt_tegn_oversikt", {})))
        sjekk("ny tegning er tom", o["levels"][0]["walls"] == 0, o)

        steg = [{"cmd": "addWall", "args": {"a": {"x": a[0], "y": a[1]}, "b": {"x": b[0], "y": b[1]}, "type": "yv"}}
                for a, b in [((0, 0), (8000, 0)), ((8000, 0), (8000, 5000)), ((8000, 5000), (0, 5000)), ((0, 5000), (0, 0))]]
        r1 = json.loads(tekst(await s.call_tool("dnt_tegn_flere", {"steg": steg})))
        sjekk("fire vegger gir fire id-er", len(r1["resultater"]) == 4 and all(r1["resultater"]), r1)
        v0 = r1["resultater"][0]

        r2 = json.loads(tekst(await s.call_tool("dnt_tegn_kjor", {"kommando": "addOpening", "args": {"wall": v0, "kind": "door", "offset": 2000}})))
        sjekk("dør gir id", bool(r2["resultat"]), r2)
        r3 = json.loads(tekst(await s.call_tool("dnt_tegn_kjor", {"kommando": "addRoof", "args": {}})))
        sjekk("tak gir id", bool(r3["resultat"]), r3)
        await s.call_tool("dnt_tegn_kjor", {"kommando": "addFound", "args": {"kind": "ring"}})

        o = json.loads(tekst(await s.call_tool("dnt_tegn_oversikt", {})))
        l = o["levels"][0]
        sjekk("oversikten teller", l["walls"] == 4 and l["openings"] == 1 and l["roofs"] == 1 and o["found"] == 1, o)

        f = await s.call_tool("dnt_tegn_kjor", {"kommando": "addOpening", "args": {"wall": "finnes-ikke"}})
        sjekk("feil gir norsk melding", f.is_error and "Fant ikke vegg" in tekst(f), tekst(f))
        f = await s.call_tool("dnt_tegn_flere", {"steg": [steg[0], {"cmd": "tull"}]})
        o2 = json.loads(tekst(await s.call_tool("dnt_tegn_oversikt", {})))
        sjekk("feil i flere endrer ingenting", f.is_error and "Steg 2" in tekst(f) and o2["levels"][0]["walls"] == 4, tekst(f))

        await s.call_tool("dnt_tegn_angre", {"antall": 1})
        o3 = json.loads(tekst(await s.call_tool("dnt_tegn_oversikt", {})))
        sjekk("angre tar bort fundamentet", o3["found"] == 0, o3)
        await s.call_tool("dnt_tegn_angre", {"antall": 1, "gjor_om": True})
        o3 = json.loads(tekst(await s.call_tool("dnt_tegn_oversikt", {})))
        sjekk("gjør om legger det tilbake", o3["found"] == 1, o3)

        w = json.loads(tekst(await s.call_tool("dnt_tegn_modell", {"utvalg": "walls"})))
        sjekk("modell med utvalg", len(w) == 4 and w[0]["id"] == v0)

        for v in ["plan", "3d", "sør", "ark"]:
            b = await s.call_tool("dnt_tegn_skjermbilde", {"visning": v})
            bilde = [c for c in b.content if getattr(c, "type", "") == "image"]
            sjekk(f"skjermbilde {v}", bilde and len(bilde[0].data) > 2000, tekst(b))

        await s.call_tool("dnt_tegn_lagre", {"fil": "Testbu"})
        p = tmp / "filer" / "Testbu.dnt.json"
        sjekk("lagret fil", p.exists() and json.loads(p.read_text(encoding="utf-8"))["walls"])
        for fmt, navn_ut, start in [("pdf", "Testbu.pdf", b"%PDF"), ("ifc", "Testbu.ifc", b"ISO-10303-21"), ("dxf", "Testbu.dxf", b"0"), ("plan-dxf", "Testbu plan.dxf", b"0")]:
            await s.call_tool("dnt_tegn_eksporter", {"format": fmt, "fil": navn_ut})
            q = tmp / "filer" / navn_ut
            sjekk(f"eksport {fmt}", q.exists() and q.read_bytes().lstrip().startswith(start), q)

        await s.call_tool("dnt_tegn_apne", {"fil": "eksempel"})
        o = json.loads(tekst(await s.call_tool("dnt_tegn_oversikt", {})))
        sjekk("eksempelet åpnes", o["levels"][0]["walls"] > 4)
        r = await s.call_tool("dnt_tegn_apne", {"fil": "Testbu"})
        o = json.loads(tekst(await s.call_tool("dnt_tegn_oversikt", {})))
        sjekk("lagret fil åpnes igjen", o["levels"][0]["walls"] == 4 and o["found"] == 1, tekst(r))

        e = json.loads(tekst(await s.call_tool("dnt_tegn_etasje", {})))
        sjekk("etasjer", e["vises"] == "L1" and len(e["etasjer"]) == 1, e)
        j = json.loads(tekst(await s.call_tool("dnt_tegn_js", {"kode": "Object.keys(DNTTegn.furniture()).length"})))
        sjekk("js uttrykk", isinstance(j, int) and j > 10, j)
        j = json.loads(tekst(await s.call_tool("dnt_tegn_js", {"kode": "const n=DNTTegn.model().walls.length; return n*2"})))
        sjekk("js med return", j == 8, j)

        # mål med feil argumenter (a, b i stedet for p1, p2) avvises, og planen kan fortsatt tegnes
        f = await s.call_tool("dnt_tegn_kjor", {"kommando": "addDim", "args": {"kind": "lin", "a": {"x": 0, "y": 0}, "b": {"x": 1000, "y": 0}}})
        sjekk("addDim uten p1 og p2 avvises", f.is_error and "p1" in tekst(f), tekst(f))
        r = json.loads(tekst(await s.call_tool("dnt_tegn_kjor", {"kommando": "addDim", "args": {"kind": "lin", "p1": {"x": 0, "y": 0}, "p2": {"x": 8000, "y": 0}}})))
        b = await s.call_tool("dnt_tegn_skjermbilde", {"visning": "plan"})
        sjekk("addDim med p1 og p2 virker, planen tegnes", bool(r["resultat"]) and not b.is_error, tekst(b))

        # brukeren tegner vegger i vinduet: Claude venter
        await s.call_tool("dnt_tegn_js", {"kode": "const c=document.querySelector('#plan'),r=c.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;"
            "dispatchEvent(new KeyboardEvent('keydown',{key:'w',bubbles:true}));"
            "for(const t of ['pointerdown','pointerup'])c.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,button:0,buttons:t==='pointerdown'?1:0,pointerId:1,bubbles:true,isPrimary:true}));"
            "return DNTTegn.busy()"})
        opptatt = json.loads(tekst(await s.call_tool("dnt_tegn_js", {"kode": "DNTTegn.busy()"})))
        f = await s.call_tool("dnt_tegn_kjor", {"kommando": "addWall", "args": {"a": {"x": 0, "y": 9000}, "b": {"x": 1000, "y": 9000}}})
        sjekk("kommando venter mens brukeren tegner", opptatt == "tegner vegger" and f.is_error and "Ingenting er endret" in tekst(f), (opptatt, tekst(f)))
        await s.call_tool("dnt_tegn_js", {"kode": "dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return DNTTegn.busy()"})
        f = await s.call_tool("dnt_tegn_kjor", {"kommando": "addWall", "args": {"a": {"x": 0, "y": 9000}, "b": {"x": 1000, "y": 9000}}})
        sjekk("etter Esc virker kommandoen igjen", not f.is_error, tekst(f))

        # siden navigeres bort: lastes på nytt (utkastet beholdes)
        await asyncio.sleep(1)  # utkastet lagres litt etter siste endring
        await s.call_tool("dnt_tegn_js", {"kode": "setTimeout(()=>location.href='about:blank',50),1"})
        await asyncio.sleep(1.5)
        o = await s.call_tool("dnt_tegn_oversikt", {})
        sjekk("siden lastes på nytt når DNT Tegn mangler", not o.is_error and json.loads(tekst(o))["levels"][0]["walls"] == 5, tekst(o)[:200])

    print(f"\n{ok} OK, {fail} FAIL")
    sys.exit(1 if fail else 0)


asyncio.run(main())
