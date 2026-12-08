"""MCP-server for DNT Tegn.

Åpner DNT Tegn i et Edge-vindu (Playwright) og gir Claude verktøy som kaller
programmets eget API (window.DNTTegn). Brukeren ser det som tegnes, og kan
fortsette for hånd i samme vindu. Alt går gjennom kommandoene i programmet,
så angre, rom og tegninger virker som vanlig.

Miljøvariabler:
  DNT_TEGN_URL    adressen til programmet (standard https://dntoslo.github.io/tegne/)
                  eller en lokal index.html
  DNT_TEGN_MAPPE  mappen relative filstier lagres i (standard Dokumenter/DNT Tegn)
  DNT_TEGN_KANAL  nettleser: msedge (standard), chrome eller chromium
  DNT_TEGN_PROFIL mappe for nettleserprofilen (utkastet lagres der)
  DNT_TEGN_SKJULT 1 = uten vindu (brukes av testene)
"""

from __future__ import annotations

import asyncio
import json
import os
from pathlib import Path
from typing import Any

from mcp.server.mcpserver import Image, MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from playwright.async_api import BrowserContext, Page, async_playwright

URL = os.environ.get("DNT_TEGN_URL", "https://dntoslo.github.io/tegne/")
if URL and not URL.startswith(("http://", "https://", "file:")):
    URL = Path(URL).expanduser().resolve().as_uri()
KANAL = os.environ.get("DNT_TEGN_KANAL", "msedge")
SKJULT = os.environ.get("DNT_TEGN_SKJULT") == "1"  # uten vindu (tester)
LOKAL = Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".local" / "share")
PROFIL = Path(os.environ.get("DNT_TEGN_PROFIL") or LOKAL / "dnt-tegn-mcp" / "profil")
API_TEKST = (Path(__file__).parent / "api.md").read_text(encoding="utf-8")


def mappe() -> Path:
    m = os.environ.get("DNT_TEGN_MAPPE")
    if m:
        return Path(m).expanduser()
    dok = Path.home() / "Documents"
    return (dok if dok.exists() else Path.home()) / "DNT Tegn"


def sti(s: str, ending: str) -> Path:
    p = Path(s).expanduser()
    if not p.is_absolute():
        p = mappe() / p
    if ending and not p.name.lower().endswith(ending):
        p = p.with_name(p.name + ending)
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


class Nettleser:
    """Ett Edge-vindu med DNT Tegn, startet første gang et verktøy brukes."""

    def __init__(self) -> None:
        self.pw = None
        self.ctx: BrowserContext | None = None
        self.page: Page | None = None
        self.lock = asyncio.Lock()

    async def side(self) -> Page:
        if self.page and not self.page.is_closed():
            try:
                if await self.page.evaluate("!!(window.DNTTegn && window.DNTTegn.summary)"):
                    return self.page
            except Exception:
                pass
            # siden er åpen, men uten DNT Tegn (navigert bort, eller første lasting feilet): last på nytt
            await self.last(self.page, alltid=True)
            return self.page
        if self.ctx:
            try:
                await self.ctx.close()
            except Exception:
                pass
            self.ctx = None
        if not self.pw:
            self.pw = await async_playwright().start()
        PROFIL.mkdir(parents=True, exist_ok=True)
        feil = []
        for kanal in [KANAL, "msedge", "chrome", None]:
            try:
                self.ctx = await self.pw.chromium.launch_persistent_context(
                    str(PROFIL), channel=kanal, headless=SKJULT, no_viewport=True,
                    args=["--start-maximized"])
                break
            except Exception as e:  # prøv neste nettleser
                feil.append(f"{kanal or 'chromium'}: {str(e).splitlines()[0]}")
        if not self.ctx:
            raise ToolError("Fant ingen nettleser å åpne DNT Tegn i. " + "; ".join(feil))
        self.page = self.ctx.pages[0] if self.ctx.pages else await self.ctx.new_page()
        await self.last(self.page)
        return self.page

    async def last(self, side: Page, alltid: bool = False) -> None:
        try:
            if alltid or not side.url.startswith(URL.split("#")[0]):
                await side.goto(URL)
            await side.wait_for_function("window.DNTTegn && window.DNTTegn.summary", timeout=60000)
        except Exception as e:
            raise ToolError(f"Fikk ikke lastet DNT Tegn fra {URL}. Sjekk nettforbindelsen og prøv igjen. "
                            f"({str(e).splitlines()[0]})") from None

    async def js(self, kode: str, arg: Any = None, endrer: bool = False) -> Any:
        async with self.lock:
            side = await self.side()
            try:
                if endrer:
                    # vent med endringer mens brukeren holder på med noe i vinduet, ellers kan Esc eller
                    # angre hos brukeren ta med seg det Claude gjorde
                    opptatt = await side.evaluate("DNTTegn.busy()")
                    if opptatt:
                        raise ToolError(f"Brukeren {opptatt} i DNT Tegn-vinduet. Vent til det er ferdig "
                                        "(eller be brukeren trykke Esc), og prøv igjen. Ingenting er endret.")
                return await side.evaluate(kode, arg)
            except ToolError:
                raise
            except Exception as e:
                tekst = str(e)
                # Playwright legger til stakk og kode, behold bare meldingen
                for linje in tekst.splitlines():
                    if "Error:" in linje:
                        tekst = linje.split("Error:", 1)[1].strip()
                        break
                raise ToolError(tekst) from None


NB = Nettleser()
mcp = MCPServer(
    name="dnt-tegn",
    title="DNT Tegn",
    instructions=(
        "Tegneprogram for bygninger (DNT Oslo og Omegn). Les dnt_tegn_hjelp før du tegner første gang. "
        "Mål i mm, x øst, y nord. Svar brukeren på bokmål."),
    version="0.1.0",
)


def ut(v: Any) -> str:
    return json.dumps(v, ensure_ascii=False, indent=1)


@mcp.tool()
async def dnt_tegn_hjelp() -> str:
    """Bruksanvisning for Claude: koordinater, veggtyper og alle kommandoer med argumenter. Les denne før du tegner første gang."""
    return API_TEKST


@mcp.tool()
async def dnt_tegn_oversikt() -> str:
    """Kort oversikt over tegningen som er åpen: navn, etasjer, antall vegger, åpninger, tak, dekker, rom med areal, veggtyper og utstrekning (mm). Åpner DNT Tegn i Edge hvis det ikke er åpent."""
    return ut(await NB.js("DNTTegn.summary()"))


@mcp.tool()
async def dnt_tegn_modell(utvalg: str = "") -> str:
    """Hele modellen som JSON, eller bare ett utvalg: walls, openings, roofs, posts, rooms, texts, dims, furn, found, slabs, levels, types, sheet, annots. Bruk den for å finne id-er og koordinater."""
    m = await NB.js("DNTTegn.model()")
    if utvalg:
        if utvalg not in m:
            raise ToolError(f"Ukjent utvalg '{utvalg}'. Velg blant: {', '.join(m)}")
        return ut(m[utvalg])
    return ut(m)


@mcp.tool()
async def dnt_tegn_kjor(kommando: str, args: dict[str, Any] | None = None) -> str:
    """Kjør én kommando i DNT Tegn, f.eks. addWall {a:{x,y}, b:{x,y}, type:'yv'}. Gir id-en til det som ble laget og eventuell melding fra programmet. Se dnt_tegn_hjelp for kommandoene. Brukeren kan angre med Ctrl+Z."""
    r = await NB.js("([c,a])=>{const r=DNTTegn.run(c,a);return{resultat:r??null,melding:DNTTegn.note()||null}}",
                    [kommando, args or {}], endrer=True)
    return ut(r)


@mcp.tool()
async def dnt_tegn_flere(steg: list[dict[str, Any]]) -> str:
    """Kjør flere kommandoer etter hverandre som ett angresteg: [{"cmd":"addWall","args":{...}}, ...]. Feiler ett steg, endres ingenting. Gir resultatet fra hvert steg (id-er) i samme rekkefølge."""
    liste = [{"cmd": s.get("cmd") or s.get("kommando"), "args": s.get("args") or {}} for s in steg]
    r = await NB.js("(l)=>({resultater:DNTTegn.batch(l),melding:DNTTegn.note()||null})", liste, endrer=True)
    return ut(r)


@mcp.tool()
async def dnt_tegn_angre(antall: int = 1, gjor_om: bool = False) -> str:
    """Angre de siste stegene (eller gjør om med gjor_om=true)."""
    n = await NB.js("([n,g])=>{let h;for(let i=0;i<n;i++)h=g?DNTTegn.redo():DNTTegn.undo();return h}",
                    [max(1, antall), gjor_om], endrer=True)
    return f"{'Gjort om' if gjor_om else 'Angret'} {antall} steg. Angresteg igjen: {n}."


@mcp.tool()
async def dnt_tegn_etasje(id: str = "") -> str:
    """Bytt etasje som vises og tegnes i (id fra oversikten, f.eks. L1). Uten id: gir etasjene og hvilken som vises. Nye elementer havner i etasjen som vises."""
    r = await NB.js("(id)=>({vises:DNTTegn.level(id||undefined),etasjer:DNTTegn.levels()})", id)
    return ut(r)


VISNINGER = {"plan": "plan", "fundament": "found", "dekker": "slab", "tak": "roof", "ark": "sheet"}
FASADER = {"3d": "3d", "nord": "N", "sor": "S", "sør": "S", "ost": "E", "øst": "E", "vest": "W",
           "n": "N", "s": "S", "e": "E", "w": "W"}


@mcp.tool()
async def dnt_tegn_skjermbilde(visning: str = "plan") -> Image:
    """Skjermbilde av DNT Tegn for å kontrollere det som er tegnet. visning: plan, fundament, dekker, tak, ark (tegningsarket), 3d, nord, sør, øst eller vest (fasade). Planen tilpasses vinduet først."""
    v = visning.strip().lower()
    async with NB.lock:
        side = await NB.side()
        if v in VISNINGER:
            await side.evaluate("(v)=>{DNTTegn.mainView(v);if(v!=='sheet')DNTTegn.fit()}", VISNINGER[v])
            await side.wait_for_timeout(400)
            png = await side.screenshot(type="png")
        elif v in FASADER:
            await side.evaluate("(v)=>{if(DNTTegn.mainView()==='sheet')DNTTegn.mainView('plan');DNTTegn.view(v)}", FASADER[v])
            await side.wait_for_timeout(500)
            el = await side.query_selector("#v3")
            png = await (el.screenshot(type="png") if el else side.screenshot(type="png"))
        else:
            raise ToolError("Ukjent visning. Bruk plan, fundament, dekker, tak, ark, 3d, nord, sør, øst eller vest.")
    return Image(data=png, format="png")


@mcp.tool()
async def dnt_tegn_apne(fil: str) -> str:
    """Åpne en tegning (.dnt.json) fra disk, eller 'eksempel' (Slettningsbu) eller 'ny' (tom tegning). Erstatter tegningen som er åpen i vinduet, så lagre den først hvis den skal tas vare på. Relative stier er fra DNT Tegn-mappen i Dokumenter."""
    if fil.strip().lower() in ("ny", "tom"):
        await NB.js("DNTTegn.load(DNTTegn.blank())", endrer=True)
        return "Ny, tom tegning er åpnet."
    if fil.strip().lower() == "eksempel":
        await NB.js("DNTTegn.load(DNTTegn.example())", endrer=True)
        return "Eksempelet Slettningsbu er åpnet."
    p = Path(fil).expanduser()
    if not p.is_absolute():
        p = mappe() / p
    if not p.exists() and p.with_name(p.name + ".dnt.json").exists():
        p = p.with_name(p.name + ".dnt.json")
    if not p.exists():
        raise ToolError(f"Fant ikke {p}")
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
    except ValueError as e:
        raise ToolError(f"{p.name} er ikke en gyldig tegning: {e}") from None
    await NB.js("(d)=>DNTTegn.load(d)", data, endrer=True)
    return f"Åpnet {p}.\n" + ut(await NB.js("DNTTegn.summary()"))


@mcp.tool()
async def dnt_tegn_lagre(fil: str) -> str:
    """Lagre tegningen som .dnt.json. Relativ sti lagres i DNT Tegn-mappen i Dokumenter. Finnes filen, overskrives den."""
    p = sti(fil, ".dnt.json" if not fil.lower().endswith(".json") else "")
    p.write_text(await NB.js("DNTTegn.file()"), encoding="utf-8")
    return f"Lagret {p}"


EKSPORT = {
    "pdf": ("DNTTegn.toPDF()", ".pdf", "latin-1"),
    "ifc": ("DNTTegn.toIFC()", ".ifc", "utf-8"),
    "dxf": ("DNTTegn.toDXF()", ".dxf", "utf-8"),
    "plan-dxf": ("DNTTegn.planDXF()", ".dxf", "utf-8"),
}


@mcp.tool()
async def dnt_tegn_eksporter(format: str, fil: str) -> str:
    """Eksporter tegningen. format: pdf (tegningsarkene: plan, snitt, fasader), ifc (IFC4 til rådgivere og FDV), dxf (tegningsarkene) eller plan-dxf (planen i mm, 1:1). Relativ sti lagres i DNT Tegn-mappen i Dokumenter."""
    f = format.strip().lower()
    if f not in EKSPORT:
        raise ToolError("Ukjent format. Bruk pdf, ifc, dxf eller plan-dxf.")
    kode, ending, koding = EKSPORT[f]
    p = sti(fil, ending)
    tekst = await NB.js(kode)
    p.write_bytes(tekst.encode(koding, errors="replace"))
    return f"Eksportert {p} ({p.stat().st_size // 1024} kB)"


@mcp.tool()
async def dnt_tegn_js(kode: str) -> str:
    """Kjør JavaScript i DNT Tegn-siden og få resultatet som JSON, for det kommandoene ikke dekker (f.eks. DNTTegn.sheets(), DNTTegn.furniture(), DNTTegn.roomAt(x,y), DNTTegn.foundation(id)). Et uttrykk gir verdien, kode med return kjøres som funksjon. Endre ikke modellen direkte, bruk kommandoene."""
    if "return" in kode:
        fn = "async()=>{" + kode + "}"
    else:
        fn = "async()=>(" + kode + ")"
    return ut(await NB.js(fn))


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
