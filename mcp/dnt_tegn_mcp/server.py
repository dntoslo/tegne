"""MCP-server for DNT Tegn.

Åpner DNT Tegn i et Edge-vindu (Playwright) og gir Claude verktøy som kaller
programmets eget API (window.DNTTegn). Brukeren ser det som tegnes, og kan
fortsette for hånd i samme vindu. Alt går gjennom kommandoene i programmet,
så angre, rom og tegninger virker som vanlig.

De typede verktøyene (dnt_tegn_vegg, _apning, _tak, _fundament, _dekke, _rom)
har skjema med standardverdier og fortegn. Kontrollen av verdiene og "$n" i
dnt_tegn_flere ligger i programmet (DNTTegn.run og DNTTegn.batch), så andre
klienter får det samme. Dette laget sender bare videre, gir norske feil for
skjemaet og advarer om ukjente argumenter.

Miljøvariabler:
  DNT_TEGN_URL    adressen til programmet (standard https://dntoslo.github.io/tegne/)
                  eller en lokal index.html
  DNT_TEGN_MAPPE  mappen relative filstier lagres i (standard Dokumenter/DNT Tegn)
  DNT_TEGN_KANAL  nettleser: msedge (standard), chrome eller chromium
  DNT_TEGN_PROFIL mappe for nettleserprofilen (utkastet lagres der)
  DNT_TEGN_SKJULT 1 = uten vindu (brukes av testene)
  DNT_TEGN_VINDU  størrelsen på siden uten vindu, f.eks. 774x464 (standard 1400x900)
"""

from __future__ import annotations

import asyncio
import json
import os
import re
from contextlib import asynccontextmanager
from contextvars import ContextVar
from pathlib import Path
from typing import Annotated, Any, Literal

from mcp.server.mcpserver import Image, MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from playwright.async_api import BrowserContext, Page, async_playwright
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

VERSJON = "0.2.10"
URL = os.environ.get("DNT_TEGN_URL", "https://dntoslo.github.io/tegne/")
if URL and not URL.startswith(("http://", "https://", "file:")):
    URL = Path(URL).expanduser().resolve().as_uri()
KANAL = os.environ.get("DNT_TEGN_KANAL", "msedge")
SKJULT = os.environ.get("DNT_TEGN_SKJULT") == "1"  # uten vindu (tester)
_v = re.fullmatch(r"\s*(\d+)\s*[xX]\s*(\d+)\s*", os.environ.get("DNT_TEGN_VINDU", ""))
VINDU = {"width": int(_v[1]), "height": int(_v[2])} if _v else {"width": 1400, "height": 900}
LOKAL = Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".local" / "share")
PROFIL = Path(os.environ.get("DNT_TEGN_PROFIL") or LOKAL / "dnt-tegn-mcp" / "profil")
API_TEKST = (Path(__file__).parent / "api.md").read_text(encoding="utf-8")

# Kommandoene i programmet (DNTTegn.commands). tests/test_mcp.py sjekker at lista er lik den i programmet.
KOMMANDOER = (
    "addWall", "updateWall", "moveEndpoint", "moveWall", "rotateWall", "moveSelection", "rotateSelection",
    "addOpening", "updateOpening", "addDim", "updateDim", "setDimValue", "addRoof", "updateRoof",
    "addPost", "updatePost", "addText", "updateText", "addFurn", "updateFurn", "addFound", "updateFound",
    "addMaterialNotes", "addAnnot", "updateAnnot", "delete", "setName", "setType", "deleteType",
    "setSheet", "setSite", "addRoom", "addLevel", "updateLevel", "deleteLevel", "addSlab", "updateSlab",
    "editShape", "addSlabOpening", "updateSlabOpening", "addStair", "updateStair", "updateRoom", "findRooms",
    "addRoomSplit", "updateRoomSplit",
)
Kommando = Literal[KOMMANDOER]  # type: ignore[valid-type]

INSTRUKSJONER = """\
DNT Tegn: tegneprogram for bygningselementer i DNT Oslo og Omegn (vegger, dører, vinduer, tak, fundament, dekker, rom).
Programmet er åpent i et Edge-vindu som brukeren ser. Svar brukeren på bokmål.

Koordinater og enheter
- Alle mål i mm. x mot øst, y mot nord, z opp fra gulvet i etasjen. Vinkler i grader, positiv mot klokka sett ovenfra, 0 = øst.
- Vegger ligger på senterlinjen fra a til b. height = overkant, base = underkant, begge over etasjens gulv.
- Mål fra brukeren («hus 7,2 x 4,8 m») er som regel ytterflaten: legg senterlinjen halv veggtykkelse innenfor. Spør hvis det er uklart.
- offset på dører og vinduer = mm fra veggens a til midten av åpningen.

Fast regel: yttervegger tegnes MOT klokka, som en lukket ring der b på én vegg er a på den neste.
- Da er utsiden til høyre for a→b og innsiden til venstre.
- Dør: hand L = hengsel til venstre sett utenfra, R = til høyre. swing 1 = slår inn, -1 = slår ut.
  Generelt (også innervegger): hand L = hengsel i enden mot a, swing 1 = slår mot venstre side av a→b.
- Kledning og vinduer rettes opp av programmet i lukkede hus. Dører gjør det ikke, de følger a→b (valgt av JLo).
- Programmet advarer når ytterveggene går med klokka. dnt_tegn_vegg med punkter og lukket=true snur en ring som går med klokka.

Veggtyper (standard): yv yttervegg 250 mm, lv laftevegg 150, iv innervegg 120, gm grunnmur betong 200,
lg levegg/gjerde/halvvegg 100 (lukker aldri bygg eller rom). Filen kan ha egne typer, se dnt_tegn_oversikt.
Egen veggtype (lag, endre, slett): dnt_tegn_veggtype, og gi den til veggene med type = nøkkelen.

Arbeidsmåte
1. dnt_tegn_oversikt først (etasjer, antall elementer, rom, veggtyper). dnt_tegn_modell gir id-er og koordinater.
2. Tegn med de typede verktøyene: dnt_tegn_vegg, dnt_tegn_apning, dnt_tegn_tak, dnt_tegn_fundament, dnt_tegn_dekke, dnt_tegn_rom,
   dnt_tegn_trapp (rett, med repos, bratt trapp eller stige til hems, utvendig med plattform, lager også hullet i dekket over)
   dnt_tegn_utsparing (hull i et dekke), dnt_tegn_romskille (deler et åpent rom, f.eks. stue og kjøkken, uten vegg)
   og dnt_tegn_mobel (møbel fra biblioteket eller eget møbel, inntil en vegg med wall eller inntil).
   Ny etasje over eller under (kjeller, negativ z) med dnt_tegn_etasje (ny). Andre kommandoer (flytte, endre, slette, tekst, mål, ark) med dnt_tegn_kjor.
3. Et helt hus som ett angresteg: dnt_tegn_flere. "$n" i et argument byttes med resultatet fra steg n i samme kall,
   talt fra 1, f.eks. {"wall": "$1"} = id-en til veggen fra første steg.
4. Kontroller med dnt_tegn_skjermbilde: plan (utsiden, dørslaget), sør/nord/øst/vest og 3d (takvinkel, utstikk), fundament.
5. Lagre med dnt_tegn_lagre, og lag tegninger med dnt_tegn_eksporter (pdf, ifc, dxf).
- dnt_tegn_hjelp har alle kommandoene med standardverdier, returverdier og et fasiteksempel (senterlinje 8 x 5 m).
- Les "advarsler" i svarene: ukjente argumenter blir ikke brukt. En feil endrer ingenting.
- Brukeren kan angre med Ctrl+Z, og du med dnt_tegn_angre.
- Endre aldri modellen direkte med dnt_tegn_js. Bruk kommandoene, ellers virker ikke angre, rom og tegningene.
- dnt_tegn_apne forkaster tegningen som er åpen, uten å spørre. Står ulagret: true i oversikten, lagre først eller spør brukeren.
- Bare bygningselementer, ikke tekniske fag (VVS, elektro).
"""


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
    try:
        p.parent.mkdir(parents=True, exist_ok=True)
    except OSError as e:
        raise ToolError(f"Fikk ikke laget mappen {p.parent}: {e.strerror or e}") from None
    return p


def skriv(p: Path, data: bytes) -> None:
    try:
        p.write_bytes(data)
    except OSError as e:
        raise ToolError(f"Fikk ikke skrevet {p}: {e.strerror or e}. Er filen åpen i et annet program (Acrobat, OneDrive)?") from None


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
                # uten vindu: fast størrelse (ellers blir siden smal, og panelet legger seg under planen)
                vis = {"viewport": VINDU} if SKJULT else {"no_viewport": True}
                self.ctx = await self.pw.chromium.launch_persistent_context(
                    str(PROFIL), channel=kanal, headless=SKJULT, args=["--start-maximized"], **vis)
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

    async def lukk(self) -> None:
        """Lagre utkastet og lukk nettleseren pent, så det siste som ble tegnet, er skrevet til profilen (Chromium venter
        ellers noen sekunder med å skrive localStorage til disk, og det går tapt når prosessen avsluttes)."""
        try:
            if self.page and not self.page.is_closed():
                await asyncio.wait_for(self.page.evaluate("window.DNTTegn&&DNTTegn.saveDraft&&DNTTegn.saveDraft()"), 2)
        except Exception:
            pass
        try:
            if self.ctx:
                await asyncio.wait_for(self.ctx.close(), 8)
        except Exception:
            pass
        try:
            if self.pw:
                await asyncio.wait_for(self.pw.stop(), 3)
        except Exception:
            pass
        self.ctx = self.page = self.pw = None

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
                svar_ = await side.evaluate(kode, arg)
                if endrer:
                    # utkastet skrives med en gang (programmet venter ellers 400 ms), så det ikke går tapt om serveren lukkes like etter
                    await side.evaluate("DNTTegn.saveDraft&&DNTTegn.saveDraft()")
                return svar_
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


# Ukjente argumenter til verktøyene (navn som ikke står i skjemaet), satt for hvert kall av Server.call_tool
EKSTRA: ContextVar[list[str]] = ContextVar("ekstra", default=[])


# Navn pydantic legger inn i stedet (loc) for hvilken del av en union som feilet, f.eks. "literal['long','short']", "float" og "Monelinje".
# De tas bort, og feilene for samme argument slås sammen: «ridge må være 'long' eller 'short', eller et objekt».
ENKLE_TYPER = {"float", "int", "str", "bool", "dict", "list", "none", "Steg"}


def er_merke(p: Any) -> bool:
    return isinstance(p, str) and ("[" in p or "'" in p or p in ENKLE_TYPER or p in MODELLER)


def gyldige_nokler(loc: tuple) -> str:
    """Nøklene modellen der en ukjent nøkkel sto, har (for meldingen om ukjent nøkkel)."""
    for p in reversed(loc[:-1]):
        if isinstance(p, int):
            continue
        m = MODELLER.get(p) or MODELLER.get(FELT_MODELL.get(p, ""))
        if m:
            return ", ".join(m.model_fields)
        break
    return ""


# mønstrene i skjemaet, forklart (dnt_tegn_veggtype)
MONSTER_NOKKEL = r"^[A-Za-z0-9_-]{1,40}$"
MONSTER_FARGE = r"^#[0-9a-fA-F]{6}$"
MONSTRE = {MONSTER_NOKKEL: "må bestå av bokstaver (a til z), tall, - og _, høyst 40 tegn",
           MONSTER_FARGE: "må skrives som #rrggbb, f.eks. #8a6d4b"}


def norsk_feil(verktoy: str, exc: ValidationError) -> str:
    """Skjemafeil fra pydantic på norsk: hvilket argument, hva som er gyldig og hva som kom inn."""
    grupper: dict[str, list] = {}
    for e in exc.errors():
        # nummer i lister telles fra 1, som stegene og "$n" (steg 2.cmd = cmd i andre steg)
        sted = ""
        for p in e["loc"]:
            if er_merke(p):
                continue
            sted += f" {p + 1}" if isinstance(p, int) else ("." if sted else "") + str(p)
        sted = sted or "argumentene"
        t, ctx = e["type"], e.get("ctx") or {}
        if t == "missing":
            m = "mangler (påkrevd)"
        elif t == "extra_forbidden":
            g = gyldige_nokler(e["loc"])
            m = "er ukjent" + (f". Gyldige her: {g}" if g else "")
        elif t == "literal_error":
            m = "må være " + str(ctx.get("expected", "")).replace(" or ", " eller ")
        elif t in ("float_parsing", "float_type", "int_parsing", "int_type", "int_from_float", "finite_number"):
            m = "må være et tall"
        elif t in ("bool_parsing", "bool_type"):
            m = "må være true eller false"
        elif t in ("dict_type", "model_type", "model_attributes_type"):
            m = "må være et objekt"
        elif t in ("list_type", "tuple_type"):
            m = "må være en liste"
        elif t == "string_type":
            m = "må være tekst"
        elif t in ("greater_than", "greater_than_equal", "less_than", "less_than_equal"):
            ord_ = {"greater_than": "over", "greater_than_equal": "minst", "less_than": "under",
                    "less_than_equal": "høyst"}[t]
            g = next(iter(ctx.values()), "")
            m = f"må være {ord_} {int(g) if isinstance(g, float) and g.is_integer() else g}"
        elif t == "string_pattern_mismatch":
            m = MONSTRE.get(ctx.get("pattern"), f"må passe mønsteret {ctx.get('pattern')}")
        elif t == "string_too_long":
            m = f"kan ha høyst {ctx.get('max_length')} tegn"
        elif t == "too_short":
            m = f"må ha minst {ctx.get('min_length')} elementer"
        elif t == "too_long":
            m = f"kan ha høyst {ctx.get('max_length')} elementer"
        else:
            m = e["msg"]
        fikk = "" if t in ("missing", "extra_forbidden") else f", fikk {json.dumps(e.get('input'), ensure_ascii=False, default=str)[:80]}"
        grupper.setdefault(sted, []).append((m, fikk))
    deler = []
    for sted, liste in grupper.items():
        # en union der et objekt ble gitt: feilen inne i objektet sier mer enn at det skulle vært et tall eller en tekst
        if any(a.startswith(sted + ".") or a.startswith(sted + " ") for a in grupper if a != sted):
            continue
        ms = list(dict.fromkeys(m for m, _ in liste))
        if len(ms) > 1 and all(m.startswith("må være ") for m in ms):
            tekst = "må være " + ", eller ".join(m[len("må være "):] for m in ms)
        else:
            tekst = "; ".join(ms)
        deler.append(f"{sted} {tekst}{liste[0][1]}")
    return f"Feil i argumentene til {verktoy}: " + "; ".join(deler) + ". Ingenting er endret."


class Server(MCPServer):
    """MCPServer med norske feil for skjemaet og advarsel om ukjente argumenter (de ble før ignorert stille)."""

    async def call_tool(self, name: str, arguments: dict[str, Any], context: Any = None) -> Any:
        tool = self._tool_manager.get_tool(name)
        kjente = set((tool.parameters or {}).get("properties", {})) if tool else set()
        ukjente = sorted(set(arguments or {}) - kjente) if tool else []
        merke = EKSTRA.set([f"Ukjent argument {k} i {name} er ikke brukt. Gyldige: {', '.join(sorted(kjente)) or 'ingen'}"
                            for k in ukjente])
        try:
            return await super().call_tool(name, arguments, context)
        except ToolError as e:
            if isinstance(e.__cause__, ValidationError):
                raise ToolError(norsk_feil(name, e.__cause__)) from None
            tekst = str(e)
            if type(e).__name__ == "UnexpectedToolError":
                arsak = e.__cause__
                raise ToolError(f"Uventet feil i {name}: {type(arsak).__name__}: {arsak}" if arsak else tekst) from None
            for prefiks in (f"Error executing tool {name}: ", f"Error executing tool {name}"):
                if tekst.startswith(prefiks):
                    tekst = tekst[len(prefiks):] or tekst
                    break
            raise ToolError(tekst) from None
        finally:
            EKSTRA.reset(merke)


NB = Nettleser()


@asynccontextmanager
async def levetid(_app: Any):
    """Når klienten lukker serveren: lagre utkastet og lukk nettleseren pent (ellers kan det siste som ble tegnet, gå tapt)."""
    try:
        yield {}
    finally:
        await NB.lukk()


mcp = Server(name="dnt-tegn", title="DNT Tegn", instructions=INSTRUKSJONER, version=VERSJON, lifespan=levetid)


def ut(v: Any) -> str:
    return json.dumps(v, ensure_ascii=False, indent=1)


def svar(r: dict[str, Any], **mer: Any) -> str:
    """Svar fra et verktøy som endrer modellen: resultatet, meldingen fra programmet og alle advarslene."""
    egne = list(r.get("advarsler") or []) + list(mer.pop("advarsler", None) or [])
    r = {**r, **mer}
    # hver advarsel én gang, i rekkefølge
    r["advarsler"] = list(dict.fromkeys(EKSTRA.get() + egne))
    return ut(r)


async def kjor(cmd: str, args: dict[str, Any]) -> dict[str, Any]:
    return await NB.js("([c,a])=>{const r=DNTTegn.run(c,a);return{resultat:r??null,...DNTTegn.last()}}",
                       [cmd, args], endrer=True)


async def flere(steg: list[dict[str, Any]]) -> dict[str, Any]:
    return await NB.js("(l)=>({resultater:DNTTegn.batch(l),...DNTTegn.last()})", steg, endrer=True)


def args_av(**a: Any) -> dict[str, Any]:
    """Argumentene som er gitt (None utelates, så programmets standardverdier gjelder). Modeller blir objekter."""
    out = {}
    for k, v in a.items():
        if v is None:
            continue
        if isinstance(v, BaseModel):
            v = v.model_dump(exclude_none=True)
        elif isinstance(v, list):
            v = [x.model_dump(exclude_none=True) if isinstance(x, BaseModel) else
                 [y.model_dump(exclude_none=True) for y in x] if isinstance(x, list) else x for x in v]
        out[k] = v
    return out


# ---------------------------------------------------------------- skjemaer

class Obj(BaseModel):
    """Objekt i et argument. En ukjent nøkkel (over.eaves, win.sash) gir feil: verdien er da ugyldig (ukjente argumenter på
    øverste nivå gir bare advarsel)."""
    model_config = ConfigDict(extra="forbid")


class Punkt(Obj):
    """Et punkt i plan, mm."""
    x: float = Field(description="mm mot øst")
    y: float = Field(description="mm mot nord")


class Steg(BaseModel):
    """Ett steg i dnt_tegn_flere. "kommando" godtas for cmd og null for args (som før 0.2.0). Andre nøkler gir advarsel."""
    model_config = ConfigDict(extra="allow")

    @model_validator(mode="before")
    @classmethod
    def gamle_navn(cls, v: Any) -> Any:
        if isinstance(v, dict):
            v = dict(v)
            if "cmd" not in v and "kommando" in v:
                v["cmd"] = v.pop("kommando")
            if "args" in v and v["args"] is None:
                v["args"] = {}
        return v

    cmd: Kommando = Field(description="Kommandoen, f.eks. addWall. Se dnt_tegn_hjelp for argumentene.")
    args: dict[str, Any] = Field(default_factory=dict, description=(
        'Argumentene til kommandoen. En streng "$n" (hele strengen, også inne i objekter og lister) byttes med '
        'resultatet fra steg n i samme kall, talt fra 1: {"wall": "$1"} er id-en fra første steg. "$$1" gir teksten "$1".'))


class Utstikk(Obj):
    """Takutstikk, mm vannrett i plan, målt fra ytterflaten av veggene."""
    eave: float | None = Field(None, description="ved raftet (langs sidene), standard 400")
    g1: float | None = Field(None, description="ved gavlen der mønet starter (u = 0, ridge.a), standard 300")
    g2: float | None = Field(None, description="ved gavlen der mønet slutter (u = L, ridge.b), standard 300")


class Monelinje(Obj):
    """Mønelinje for en fløy (tak i vinkel). Et punkt innen 50 mm fra midtpunktet av en vegg festes til veggen."""
    a: Punkt = Field(description="starten av mønet (enden ends.a)")
    b: Punkt = Field(description="slutten av mønet (enden ends.b)")


Ende = Literal["gavl", "valm"]


class Ender(Obj):
    """Endene av et saltak. Gis bare den ene, blir den andre som før. Halvvalm finnes ikke."""
    a: Ende | None = Field(None, description="enden ved starten av mønet (u = 0, gavlen g1)")
    b: Ende | None = Field(None, description="enden ved slutten av mønet (u = L, gavlen g2)")


class Vindu(Obj):
    """Vinduet. Standard: sidehengslet med 1 fag, uten sprosser, ramme 60 mm."""
    op: Literal["side", "top", "bottom", "pivot", "slide", "fixed"] | None = Field(
        None, description="hengsling: side, top (topphengslet), bottom, pivot (toppsving), slide (skyve), fixed (fast)")
    sashes: int | None = Field(None, ge=1, le=6, description="antall fag, 1 til 6 (standard 1)")
    mx: int | None = Field(None, ge=0, description="loddrette sprosser per fag (standard 0)")
    my: int | None = Field(None, ge=0, description="vannrette sprosser per fag (standard 0)")
    frame: float | None = Field(None, gt=0, description="rammebredde i mm (standard 60)")


class Dor(Obj):
    style: Literal["tett", "glass", "snipp", "fylling", "aapning"] = Field(
        description=("tett, glass (glassfelt), snipp (snippvindu), fylling (fyllingsdør) eller aapning (åpning uten dør: "
                     "hull i veggen med dørens mål, uten karm og blad, hand og swing brukes ikke). Standard tett."))


Lvl = Annotated[str | None, Field(description=(
    "etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). Standard: etasjen som vises. En etasje som ikke finnes, gir feil"))]
MODELLER = {m.__name__: m for m in (Punkt, Steg, Utstikk, Monelinje, Ender, Vindu, Dor)}
# argumentet en modell står i (for «Gyldige her» i meldingen om en ukjent nøkkel)
FELT_MODELL = {"a": "Punkt", "b": "Punkt", "punkter": "Punkt", "pts": "Punkt", "paths": "Punkt", "eave": "Punkt",
               "over": "Utstikk", "ridge": "Monelinje", "ends": "Ender", "win": "Vindu", "door": "Dor", "steg": "Steg"}
Mm = float | None

# ---------------------------------------------------------------- verktøy


@mcp.tool()
async def dnt_tegn_hjelp() -> str:
    """Bruksanvisning for Claude: koordinater og fortegn, ytterflate og senterlinje, den faste regelen om yttervegger mot klokka, alle kommandoene med argumenter, standardverdier og returverdier, "$n" i dnt_tegn_flere, og et fasiteksempel (hus med senterlinje 8 x 5 m i ett kall). Les den før du tegner første gang. Endrer ingenting."""
    return API_TEKST


@mcp.tool()
async def dnt_tegn_oversikt() -> str:
    """Kort oversikt over tegningen som er åpen: navn, etasjer (id, gulvhøyde), antall vegger, åpninger, tak, dekker, stolper og bygg per etasje, rom med areal, veggtyper (nøkkel og navn), ulagret (true = endret siden tegningen ble åpnet eller lagret, lagre før dnt_tegn_apne), box = utstrekningen av ytterflaten av veggene og senter = utstrekningen av senterlinjene (mm). Bruk den først. Åpner DNT Tegn i Edge hvis det ikke er åpent. Endrer ingenting."""
    return ut(await NB.js("DNTTegn.summary()"))


@mcp.tool()
async def dnt_tegn_modell(utvalg: Annotated[str, Field(description=(
        "tomt for hele modellen, eller ett utvalg: walls, openings, roofs, posts, rooms, texts, dims, furn, found, "
        "slabs, levels, types, sheet, annots, site"))] = "") -> str:
    """Hele modellen som JSON, eller ett utvalg. Bruk den for å finne id-er, koordinater og verdier før du endrer noe. Endrer ingenting."""
    m = await NB.js("DNTTegn.model()")
    if utvalg:
        if utvalg not in m:
            raise ToolError(f"Ukjent utvalg '{utvalg}'. Velg blant: {', '.join(m)}")
        return ut(m[utvalg])
    return ut(m)


@mcp.tool()
async def dnt_tegn_kjor(
        kommando: Annotated[Kommando, Field(description="Kommandoen. Argumentene står i dnt_tegn_hjelp.")],
        args: Annotated[dict[str, Any] | None, Field(description=(
            "Argumentene som objekt, f.eks. {\"id\": \"v1abc23\", \"dx\": 500} for moveWall. Mål i mm, vinkler i grader."))] = None,
) -> str:
    """Kjør én kommando i DNT Tegn. Bruk den for det de typede verktøyene ikke dekker: endre (updateWall, updateOpening, updateRoof …), flytte og dreie (moveWall, rotateWall, moveSelection), slette (delete), etasjer (addLevel), tekst, mål, møbler, stolper, veggtyper og tegningsarket. Gir {resultat (id-en til det som ble laget, ellers null), melding, advarsler}. En feil endrer ingenting og sier hvilket argument som er feil. Ett angresteg. "$n" virker ikke her, bare i dnt_tegn_flere."""
    return svar(await kjor(kommando, args or {}))


@mcp.tool()
async def dnt_tegn_flere(
        steg: Annotated[list[Steg], Field(min_length=1, description=(
            'Stegene i rekkefølge: [{"cmd": "addWall", "args": {...}}, {"cmd": "addOpening", "args": {"wall": "$1"}}]'))],
) -> str:
    """Kjør flere kommandoer som ett angresteg, alt eller ingenting. Bruk den for et helt hus eller en del av et hus i ett kall: vegger, åpninger, tak og fundament. "$n" i et argument er resultatet fra steg n i samme kall, talt fra 1 (steg 1 er "$1"). Gir {resultater (ett per steg, null for kommandoer som ikke lager noe), melding, advarsler}. Feiler ett steg, sier feilen hvilket (Steg n), og ingenting er endret."""
    mer = [f"Steg {i}: ukjent nøkkel {', '.join(sorted(s.model_extra))} er ikke brukt. Et steg er {{cmd, args}}."
           for i, s in enumerate(steg, 1) if s.model_extra]
    return svar(await flere([{"cmd": s.cmd, "args": s.args} for s in steg]), advarsler=mer)


@mcp.tool()
async def dnt_tegn_vegg(
        a: Annotated[Punkt | None, Field(description="startpunkt på senterlinjen (én vegg, sammen med b)")] = None,
        b: Annotated[Punkt | None, Field(description="sluttpunkt på senterlinjen (én vegg, sammen med a)")] = None,
        punkter: Annotated[list[Punkt] | None, Field(min_length=2, description=(
            "i stedet for a og b: en kjede av vegger gjennom punktene (senterlinjen), én vegg mellom hvert par"))] = None,
        lukket: Annotated[bool, Field(description=(
            "true: kjeden lukkes (siste punkt kobles til det første), og en ring som går med klokka snus, "
            "så veggene går mot klokka med utsiden til høyre for a→b"))] = False,
        type: Annotated[str, Field(description="veggtype: yv, lv, iv, gm, lg eller en egen nøkkel fra dnt_tegn_oversikt")] = "yv",
        height: Annotated[float, Field(description="overkant i mm over etasjens gulv")] = 2400,
        base: Annotated[float, Field(description="underkant i mm over etasjens gulv")] = 0,
        lvl: Lvl = None,
) -> str:
    """Tegn én vegg (a, b) eller en kjede av vegger (punkter), som ett angresteg. Yttervegger skal gå MOT klokka (utsiden til høyre for a→b): gi en lukket ring med lukket=true, så snus den om nødvendig. Vegger som møtes i endepunktene, gjæres. Rom lages av seg selv i lukkede ringer. Gir {vegger: [{id, a, b}], snudd, melding, advarsler}. Lager ikke dører, vinduer, tak eller fundament (bruk dnt_tegn_apning, dnt_tegn_tak, dnt_tegn_fundament, eller alt i ett med dnt_tegn_flere)."""
    if punkter is None:
        if a is None or b is None:
            raise ToolError("Gi enten a og b (én vegg) eller punkter (en kjede). Ingenting er endret.")
        pts = [a, b]
        lukket = False
    else:
        if a is not None or b is not None:
            raise ToolError("Gi enten a og b eller punkter, ikke begge. Ingenting er endret.")
        pts = list(punkter)
        if lukket and len(pts) > 3 and (pts[0].x, pts[0].y) == (pts[-1].x, pts[-1].y):
            pts = pts[:-1]  # første punkt gjentatt til slutt
        if lukket and len(pts) < 3:
            raise ToolError("En lukket kjede trenger minst 3 punkter. Ingenting er endret.")
    snudd = False
    if lukket:
        areal = sum(p.x * q.y - q.x * p.y for p, q in zip(pts, pts[1:] + pts[:1])) / 2
        if abs(areal) < 1:
            raise ToolError("Punktene ligger på en linje, så ringen har ikke noe areal. Ingenting er endret.")
        if areal < 0:
            pts = pts[::-1]
            snudd = True
    par = list(zip(pts, pts[1:] + (pts[:1] if lukket else [])))
    felles = args_av(type=type, height=height, base=base, lvl=lvl)
    r = await flere([{"cmd": "addWall", "args": {"a": p.model_dump(), "b": q.model_dump(), **felles}} for p, q in par])
    vegger = [{"id": i, "a": p.model_dump(), "b": q.model_dump()} for i, (p, q) in zip(r["resultater"], par)]
    mer = ["Punktene gikk med klokka, så rekkefølgen er snudd: veggene går mot klokka med utsiden til høyre for a→b."] if snudd else []
    return svar({"vegger": vegger, "snudd": snudd, "melding": r.get("melding")}, advarsler=r.get("advarsler", []) + mer)


@mcp.tool()
async def dnt_tegn_apning(
        wall: Annotated[str, Field(description="id-en til veggen (fra dnt_tegn_vegg eller dnt_tegn_modell)")],
        kind: Annotated[Literal["window", "door"], Field(description="window (vindu) eller door (dør)")] = "window",
        offset: Annotated[Mm, Field(description="mm fra veggens a til MIDTEN av åpningen langs a→b (standard: midt på veggen)")] = None,
        width: Annotated[Mm, Field(gt=0, description="bredde i mm (standard vindu 1000, dør 900)")] = None,
        height: Annotated[Mm, Field(gt=0, description="høyde i mm (standard vindu 1000, dør 2100)")] = None,
        sill: Annotated[Mm, Field(description="underkant av åpningen i mm over etasjens gulv (standard vindu 900, dør 0)")] = None,
        hand: Annotated[Literal["L", "R"], Field(description=(
            "hengselside. Dør: L = hengsel i enden mot a, R = mot b. Med yttervegg tegnet mot klokka er L hengsel til "
            "venstre sett utenfra. Vindu: L = hengsel til venstre sett utenfra (rettes opp av programmet)"))] = "L",
        swing: Annotated[Literal[1, -1], Field(description=(
            "bare dør: 1 = bladet slår til venstre for a→b, -1 = til høyre. Med yttervegg mot klokka: 1 = slår inn, -1 = slår ut"))] = 1,
        win: Annotated[Vindu | None, Field(description="vinduet (bare for window)")] = None,
        door: Annotated[Dor | None, Field(description="dørtypen (bare for door). {\"style\": \"aapning\"} gir åpning uten dør")] = None,
) -> str:
    """Sett en dør, en åpning uten dør (kind door, door {"style": "aapning"}) eller et vindu i en vegg (addOpening). Åpningen følger veggen og får veggens etasje. Overlappende åpninger avvises ikke, så sjekk med skjermbilde. Dører følger a→b på veggen og rettes ikke opp av programmet: tegn ytterveggene mot klokka, så gjelder beskrivelsen av hand og swing (programmet advarer ellers). Gir {id, melding, advarsler}."""
    a = args_av(wall=wall, kind=kind, offset=offset, width=width, height=height, sill=sill, hand=hand, swing=swing)
    if win is not None:
        if kind != "window":
            raise ToolError("win gjelder bare vinduer (kind: window). Ingenting er endret.")
        a["win"] = win.model_dump(exclude_none=True)
    if door is not None:
        if kind != "door":
            raise ToolError("door gjelder bare dører (kind: door). Ingenting er endret.")
        a["door"] = door.model_dump(exclude_none=True)
    r = await kjor("addOpening", a)
    return svar({"id": r["resultat"], "melding": r.get("melding"), "advarsler": r.get("advarsler", [])})


@mcp.tool()
async def dnt_tegn_tak(
        wall: Annotated[str | None, Field(description="tak over bygget denne veggen hører til")] = None,
        walls: Annotated[list[str] | None, Field(description="tak over akkurat disse veggene (id-er)")] = None,
        kind: Annotated[Literal["gable", "shed", "flat"], Field(description="gable (saltak), shed (pulttak) eller flat")] = "gable",
        pitch: Annotated[Mm, Field(ge=0, le=75, description="takvinkel i grader fra vannrett, 0 til 75 (standard 27, flatt tak 0)")] = None,
        ridge: Annotated[Literal["long", "short"] | Monelinje | None, Field(description=(
            "long: mønet langs den lengste siden (standard), short: på tvers. Et objekt {a, b} er en mønelinje og gir "
            "en fløy (tak i vinkel, L-, T- og U-hus: én fløy per del, hver fra gavl til gavl eller inn i den andre)"))] = None,
        ang: Annotated[Mm, Field(description="mønets retning i grader mot klokka fra øst (overstyrer ridge long/short)")] = None,
        over: Annotated[Utstikk | None, Field(description="utstikk i mm (standard eave 400, g1 300, g2 300)")] = None,
        thick: Annotated[Mm, Field(gt=0, description="taktykkelse i mm vinkelrett på takflaten (standard 250)")] = None,
        mat: Annotated[Literal["papp", "torv", "stal", "skifer", "stein"] | None, Field(description="tekking (standard papp)")] = None,
        eaveH: Annotated[Mm, Field(description=(
            "underkant av taket i veggenes ytterflate, mm over etasjens gulv (standard: følger den høyeste veggen)"))] = None,
        hi: Annotated[bool | None, Field(description=(
            "bare pulttak: true = høy side til venstre for mønets retning (med ang 0: nord), false = motsatt. Standard true"))] = None,
        ends: Annotated[Ender | None, Field(description="gavl eller valm i hver ende (bare saltak). Standard gavl i begge")] = None,
        w: Annotated[Mm, Field(ge=300, description="bare fløy: fast bredde i mm (standard: fra ytterveggene på hver side)")] = None,
        eave: Annotated[Punkt | None, Field(description="bare fløy: et punkt på raftet, bredden blir 2 x avstanden til mønet")] = None,
        lvl: Lvl = None,
) -> str:
    """Legg tak (addRoof). Uten wall, walls og ridge legges taket over det største bygget i etasjen. Taket følger veggene: flyttes en vegg, følger taket med. Et hus som ikke er et rektangel, trenger én fløy per del (ridge som mønelinje). Finnes det alt et tak over bygget, lager den likevel et nytt og gir en advarsel (sjekk dnt_tegn_oversikt først). Gir {id, melding, advarsler}. Kontroller takvinkel og utstikk med dnt_tegn_skjermbilde (sør, øst, 3d)."""
    a = args_av(wall=wall, walls=walls, kind=kind, pitch=pitch, ridge=ridge, ang=ang, over=over, thick=thick, mat=mat,
                eaveH=eaveH, hi=hi, ends=ends, w=w, eave=eave, lvl=lvl)
    r = await kjor("addRoof", a)
    return svar({"id": r["resultat"], "melding": r.get("melding"), "advarsler": r.get("advarsler", [])})


@mcp.tool()
async def dnt_tegn_fundament(
        kind: Annotated[Literal["ring", "stripe", "slab", "piles"], Field(description=(
            "ring (ringmur under ytterveggene), stripe (stripemur under hver vegg), slab (såle) eller piles (peler)"))] = "ring",
        wall: Annotated[str | None, Field(description="under bygget denne veggen hører til (stripe: bare under veggen)")] = None,
        walls: Annotated[list[str] | None, Field(description="under akkurat disse veggene (id-er), uten kontroll av at de lukker et bygg")] = None,
        pts: Annotated[list[Punkt] | None, Field(description="frihånd: én figur, minst 3 punkter (stripe: 2)")] = None,
        paths: Annotated[list[list[Punkt]] | None, Field(description="frihånd: flere streker (stripe). Ring, såle og peler bruker bare den første")] = None,
        w: Annotated[Mm, Field(gt=0, description="murbredde i mm (standard 200)")] = None,
        depth: Annotated[Mm, Field(ge=0, description="dybde under terreng i mm (standard 400). Underkant = terreng (setSite ground, standard -600) minus depth")] = None,
        thick: Annotated[Mm, Field(gt=0, description="tykkelse på såle i mm (standard 250)")] = None,
        size: Annotated[Mm, Field(gt=0, description="pelens side eller diameter i mm (standard 200)")] = None,
        round: Annotated[bool | None, Field(description="runde peler (standard false)")] = None,
        cc: Annotated[Mm, Field(gt=0, description="senteravstand mellom peler i mm (standard 1800)")] = None,
        inset: Annotated[Mm, Field(ge=0, description="fra ytterkanten til ytterste pelerad i mm (standard 300)")] = None,
        top: Annotated[Mm, Field(description="overkant i mm over gulvet i 1. etasje (standard: laveste underkant av veggene)")] = None,
) -> str:
    """Legg fundament (addFound), alltid i den nederste etasjen (1. etasje, eller kjelleren når den finnes). Uten wall, walls, pts og paths: under det største bygget (stripemur under alle ytterveggene). Ringmur, såle og peler krever vegger som lukker et bygg. Følger veggene når de flyttes. Finnes det alt samme type fundament under bygget, lager den likevel et nytt og gir en advarsel (sjekk dnt_tegn_oversikt først). Gir {id, melding, advarsler}. Kontroller med dnt_tegn_skjermbilde('fundament')."""
    a = args_av(kind=kind, wall=wall, walls=walls, pts=pts, paths=paths, w=w, depth=depth, thick=thick, size=size,
                round=round, cc=cc, inset=inset, top=top)
    r = await kjor("addFound", a)
    return svar({"id": r["resultat"], "melding": r.get("melding"), "advarsler": r.get("advarsler", [])})


@mcp.tool()
async def dnt_tegn_dekke(
        kind: Annotated[Literal["bjelkelag", "betong"], Field(description="bjelkelag (tre) eller betong")] = "bjelkelag",
        wall: Annotated[str | None, Field(description="under bygget denne veggen hører til")] = None,
        walls: Annotated[list[str] | None, Field(description="under akkurat disse veggene (id-er)")] = None,
        pts: Annotated[list[Punkt] | None, Field(description="frihånd: omrisset, minst 3 punkter (f.eks. en hems)")] = None,
        paths: Annotated[list[list[Punkt]] | None, Field(description="frihånd: bare den første lista brukes")] = None,
        lvl: Lvl = None,
        thick: Annotated[Mm, Field(gt=0, description="tykkelse i mm, målt fra overkant og ned (standard 250)")] = None,
        top: Annotated[Mm, Field(description="overkant i mm over etasjens gulv (standard 0)")] = None,
        edge: Annotated[Literal["inner", "outer"] | None, Field(description=(
            "inner (standard): innenfor ytterveggene, i 2. etasje og over går ytterveggene under opp til overkant av dekket. "
            "outer: oppå veggene under"))] = None,
        jh: Annotated[Mm, Field(gt=0, description="bjelkehøyde i mm (standard 198)")] = None,
        jb: Annotated[Mm, Field(gt=0, description="bjelkebredde i mm (standard 48)")] = None,
        cc: Annotated[Mm, Field(gt=0, description="senteravstand mellom bjelkene i mm (standard 600)")] = None,
        floor: Annotated[Mm, Field(gt=0, description="gulvtykkelse oppå bjelkene i mm (standard 22)")] = None,
        dir: Annotated[float | Literal["auto"] | None, Field(description=(
            "bjelkenes lengderetning i grader mot klokka fra øst (0 = øst-vest), eller auto (over korteste spenn, standard)"))] = None,
) -> str:
    """Legg et dekke (addSlab): gulv på bjelkelag eller betong, etasjeskiller eller hems. Uten wall, walls, pts og paths: under det største bygget i etasjen. Ligger i etasjen som vises (eller lvl). Finnes det alt et dekke under bygget i etasjen, lager den likevel et nytt og gir en advarsel (sjekk dnt_tegn_oversikt først). Gir {id, melding, advarsler}. Kontroller med dnt_tegn_skjermbilde('dekker'). Ny etasje med etasjeskiller lages med dnt_tegn_etasje (ny over eller under), ikke her."""
    a = args_av(kind=kind, wall=wall, walls=walls, pts=pts, paths=paths, lvl=lvl, thick=thick, top=top, edge=edge,
                jh=jh, jb=jb, cc=cc, floor=floor, dir=dir)
    r = await kjor("addSlab", a)
    return svar({"id": r["resultat"], "melding": r.get("melding"), "advarsler": r.get("advarsler", [])})


@mcp.tool()
async def dnt_tegn_trapp(
        x: Annotated[float, Field(description="foten: midt på første opptrinn, mm mot øst. Utvendig trapp (ute): midt på plattformens kant mot veggen")],
        y: Annotated[float, Field(description="foten: midt på første opptrinn, mm mot nord. Utvendig trapp (ute): midt på plattformens kant mot veggen")],
        kind: Annotated[Literal["straight", "L", "U", "bratt", "stige", "ute"] | None, Field(description=(
            "type: straight (rett, standard), L (repos og sving 90°), U (repos og sving 180°), bratt (bratt trapp til hems, 60°, åpen), "
            "stige (stige til hems, 75°) eller ute (utvendig trapp fra terrenget opp til en plattform foran inngangen, i samme etasje)"))] = None,
        ang: Annotated[float | None, Field(description="retningen opp trappen (første løp) i grader mot klokka fra øst (0 = går opp mot øst, standard). Utvendig trapp: retningen opp mot veggen")] = None,
        lvl: Lvl = None,
        to: Annotated[str | None, Field(description="etasjen trappen kommer opp i: etasjen rett over (standard). En trapp forbi en etasje avvises, lag én trapp per etasje. Utvendig trapp: samme etasje (lvl)")] = None,
        w: Annotated[Mm, Field(gt=0, description="bredde i mm (standard 900, bratt trapp 700, stige 500)")] = None,
        side: Annotated[Literal["L", "R"] | None, Field(description="L og U: svingen sett oppover, L = til venstre (standard), R = til høyre")] = None,
        n1: Annotated[int | Literal["auto"] | None, Field(description="L og U: opptrinn i første løp før reposet, eller auto (halvparten)")] = None,
        land: Annotated[float | Literal["auto"] | None, Field(description="dybden på reposet (L, U, auto = bredden) eller plattformen (ute, auto = 1200) i gangretningen, mm")] = None,
        gap: Annotated[Mm, Field(ge=0, description="U: trappeøyet mellom løpene, mm (standard 100)")] = None,
        lw: Annotated[float | Literal["auto"] | None, Field(description="ute: bredden på plattformen langs veggen, mm, eller auto (minst 1500). L: bredden på reposet på tvers av første løp, minst bredden (auto), det som er bredere ligger på siden andre løp går til")] = None,
        z0: Annotated[float | Literal["terreng"] | None, Field(description="foten over gulvet i etasjen, mm (standard 0). ute: terreng (standard, setSite ground) eller et tall")] = None,
        z1: Annotated[float | None, Field(description="toppen i forhold til gulvet den kommer opp på, mm (standard 0). ute: plattformen i forhold til gulvet i etasjen")] = None,
        n: Annotated[int | Literal["auto"] | None, Field(description="antall opptrinn, eller auto (standard: høyden delt på ønsket opptrinn rt)")] = None,
        going: Annotated[float | Literal["auto"] | None, Field(description="inntrinn i mm, eller auto (rett trapp, repos og ute: 620 minus 2 ganger opptrinnet, minst 250. Bratt trapp og stige: fra stigningen 60° og 75°, ned til 30 mm)")] = None,
        rt: Annotated[Mm, Field(gt=0, description="ønsket opptrinn i mm når n er auto (standard 180)")] = None,
        rail: Annotated[Literal["both", "L", "R", "none"] | None, Field(description="håndløper: both (standard), L, R eller none")] = None,
        rule: Annotated[Literal["", "boenhet", "generell", "flere", "uu", "unntatt"] | None, Field(description=(
            "regelprofil for kontrollen mot TEK17 § 12-14. Tom = prosjektets (setSite stairRule, standard generell)"))] = None,
        hole: Annotated[bool | None, Field(description="lag hull i dekket over (standard true)")] = None,
        clear: Annotated[Mm, Field(ge=0, description="klaring rundt trappen i hullet, mm (standard 20)")] = None,
        label: Annotated[str | None, Field(description="teksten ved foten i planen (standard OPP)")] = None,
) -> str:
    """Legg en trapp (addStair) fra etasjen som vises (eller lvl) opp til etasjen over: rett, med repos (L 90°, U 180°), bratt trapp eller stige til hems. kind ute lager en utvendig trapp fra terrenget opp til en plattform foran inngangen i samme etasje (trenger ingen etasje over). Opptrinn, inntrinn, løpene, reposet og hullet i dekket over regnes ut, og følger etasjehøyden og dekket. Gir {id, melding, trapp: {kind, n, rise, going, run, pitch, flights, landing, headroom, hole, checks, avvik, text}, advarsler}. Les avvik og checks (kontrollen mot TEK17 § 12-14, en hjelp og ikke en godkjenning; bratt trapp og stige er unntatt de vanlige kravene). Trappen tegnes i plan, 3D, snitt og IFC. Endre med dnt_tegn_kjor updateStair (turn: 1 snur den, flip: 1 speilvender svingen, kind bytter type). Uten etasje over: lag en etasje først (dnt_tegn_etasje med ny). Fra en kjeller går trappen opp til 1. etasje. Svingt trapp og rekkverk finnes ikke."""
    a = args_av(x=x, y=y, kind=kind, ang=ang, lvl=lvl, to=to, w=w, n=n, going=going, rt=rt, rail=rail, rule=rule,
                hole=None if hole is None else (1 if hole else 0), clear=clear, label=label, side=side, n1=n1, land=land,
                gap=gap, lw=lw, z0=z0, z1=z1)
    r = await NB.js("(a)=>{const id=DNTTegn.run('addStair',a);return{id,...DNTTegn.last(),trapp:DNTTegn.stair(id)}}", a, endrer=True)
    return svar(r)


@mcp.tool()
async def dnt_tegn_utsparing(
        x: Annotated[Mm, Field(description="rektangel: midten, mm mot øst")] = None,
        y: Annotated[Mm, Field(description="rektangel: midten, mm mot nord")] = None,
        w: Annotated[Mm, Field(gt=0, description="rektangel: bredde langs ang, mm (standard 600)")] = None,
        d: Annotated[Mm, Field(gt=0, description="rektangel: dybde på tvers, mm (standard 600)")] = None,
        ang: Annotated[float | None, Field(description="rektangel: vinkel i grader (standard 0)")] = None,
        pts: Annotated[list[Punkt] | None, Field(description="frihånd: omrisset, minst 3 punkter")] = None,
        post: Annotated[str | None, Field(description="rundt denne pipa eller stolpen (id), i etasjen den går opp gjennom gulvet i")] = None,
        clear: Annotated[Mm, Field(ge=0, description="klaring rundt pipa i mm (standard 50)")] = None,
        purpose: Annotated[Literal["trapp", "pipe", "luke", "annet"] | None, Field(description="formål: trapp, pipe, luke (loftsluke) eller annet (standard)")] = None,
        lvl: Lvl = None,
) -> str:
    """Lag et hull i dekket i en etasje (addSlabOpening): rektangel (x, y, w, d), frihånd (pts) eller rundt en pipe (post). lvl er etasjen dekket hører til (gulvet i etasjen, standard etasjen som vises). En trapp lager sitt eget hull, så bruk ikke denne for trapper. Gir {id, melding, utsparing: {pts, m2, slabs}, advarsler}. Hullet trekkes fra dekket i plan, 3D, snitt og IFC (IfcOpeningElement)."""
    if post is None and pts is None and (x is None or y is None):
        raise ToolError("Gi x og y (rektangel), pts (frihånd) eller post (en pipe). Ingenting er endret.")
    a = args_av(x=x, y=y, w=w, d=d, ang=ang, pts=pts, post=post, clear=clear, purpose=purpose, lvl=lvl)
    r = await NB.js("(a)=>{const id=DNTTegn.run('addSlabOpening',a);return{id,...DNTTegn.last(),utsparing:DNTTegn.slabOpening(id)}}", a, endrer=True)
    return svar(r)


@mcp.tool()
async def dnt_tegn_veggtype(
        key: Annotated[str, Field(pattern=MONSTER_NOKKEL, description=(
            "nøkkelen til veggtypen: en som finnes (yv, lv, iv, gm, lg eller en egen fra dnt_tegn_oversikt) endres, "
            "en ny (f.eks. egen1, bod48) lages. Bokstaver, tall, - og _"))],
        name: Annotated[str | None, Field(max_length=80, description="navnet i lister og IFC, f.eks. Bodvegg 48x98. Påkrevd for en ny type")] = None,
        t: Annotated[Mm, Field(gt=0, le=2000, description="tykkelse i mm (ny type uten kopi_av: 150)")] = None,
        c: Annotated[str | None, Field(pattern=MONSTER_FARGE, description="farge i planen og 3D som #rrggbb (ny type uten kopi_av: #cccccc)")] = None,
        ext: Annotated[bool | None, Field(description="true: yttervegg, lukker et bygg (fundament, dekke, tak). false: innervegg (ny type uten kopi_av: false)")] = None,
        skjerm: Annotated[bool | None, Field(description="true: levegg, gjerde eller halvvegg, lukker aldri bygg eller rom (setter ext false)")] = None,
        clad: Annotated[Literal["ingen", "liggende", "staaende", "tommermann", "laft", "plater", "puss"] | None, Field(description=(
            "kledning på fasadene: ingen, liggende, staaende (stående dobbelfals), tommermann, laft, plater eller puss"))] = None,
        cladW: Annotated[Mm, Field(ge=30, description="bordbredde, stokkhøyde eller platebredde i mm (minst 30)")] = None,
        kopi_av: Annotated[str | None, Field(description=(
            "bare for en ny type: kopier tykkelse, farge, rolle og kledning fra denne typen (f.eks. yv), og endre det du gir i tillegg"))] = None,
        slett: Annotated[bool, Field(description=(
            "true: slett veggtypen (deleteType). Går bare når ingen vegger bruker den. "
            "Er yv slettet, må dnt_tegn_vegg få type (standard der er yv)"))] = False,
) -> str:
    """Lag, endre eller slett en veggtype (setType, deleteType). Ny nøkkel lager en ny type (krever name, kopier gjerne en standardtype med kopi_av), en nøkkel som finnes endres (bare det du gir). Endret tykkelse gjelder alle vegger med typen. Gir {key, type: {name, t, c, ext, skjerm, clad, cladW} eller null når den er slettet, vegger (antall vegger med typen), typer (alle veggtypene), melding, advarsler}. Gi veggene typen med dnt_tegn_vegg type=key, eller dnt_tegn_kjor updateWall {id, type}. Brukeren finner det samme i panelet: Ny veggtype … og Rediger veggtyper ved veggtypen."""
    if slett:
        if any(v is not None for v in (name, t, c, ext, skjerm, clad, cladW, kopi_av)):
            raise ToolError("slett=true sletter veggtypen og tar ikke andre argumenter. Ingenting er endret.")
        r = await NB.js("(k)=>{DNTTegn.run('deleteType',{key:k});return{...DNTTegn.last()}}", key, endrer=True)
        typer = await NB.js("()=>DNTTegn.summary().types")
        mer = ["yv er slettet: gi dnt_tegn_vegg type, standardverdien der er yv."] if key == "yv" else []
        return svar({"key": key, "type": None, "vegger": 0, "typer": typer, "melding": r.get("melding")}, advarsler=r.get("advarsler", []) + mer)
    if ext and skjerm:
        raise ToolError("ext og skjerm kan ikke begge være true: en levegg (skjerm) lukker aldri et bygg. Ingenting er endret.")
    a = args_av(key=key, name=name, t=t, c=c, ext=ext, skjerm=skjerm, clad=clad, cladW=cladW)
    r = await NB.js("""([a,kopi])=>{const T=DNTTegn.model().types;
        const har=k=>Object.prototype.hasOwnProperty.call(T,k);
        if(kopi!=null){if(har(a.key))throw new Error('kopi_av gjelder bare en ny veggtype, og '+a.key+' finnes alt');
         const s=har(kopi)?T[kopi]:null;if(!s)throw new Error('Ukjent veggtype i kopi_av: '+kopi+'. Gyldige: '+Object.keys(T).join(', '));
         const b={t:s.t,c:s.c,ext:!!s.ext,skjerm:!!s.skjerm,clad:s.clad||'ingen'};if(s.cladW)b.cladW=s.cladW;
         for(const k of Object.keys(b))if(a[k]===undefined)a[k]=b[k];if(a.ext)a.skjerm=false;if(a.skjerm)a.ext=false}
        DNTTegn.run('setType',a);const l=DNTTegn.last(),m=DNTTegn.model(),t=m.types[a.key];
        return{key:a.key,type:{name:t.name,t:t.t,c:t.c,ext:!!t.ext,skjerm:!!t.skjerm,clad:t.clad||'ingen',...(t.cladW?{cladW:t.cladW}:{})},
         vegger:m.walls.filter(w=>w.type===a.key).length,typer:DNTTegn.summary().types,...l}}""", [a, kopi_av], endrer=True)
    return svar(r)


@mcp.tool()
async def dnt_tegn_rom(
        id: Annotated[str | None, Field(description="id-en til rommet som skal endres")] = None,
        x: Annotated[Mm, Field(description="et punkt inne i rommet, mm mot øst (i stedet for id)")] = None,
        y: Annotated[Mm, Field(description="et punkt inne i rommet, mm mot nord (i stedet for id)")] = None,
        nr: Annotated[str | None, Field(description="romnummer (standard 101, 102 … i 1. etasje, 201 … i 2. etasje, 001, 002 … i kjelleren)")] = None,
        name: Annotated[str | None, Field(description="romnavn, f.eks. Stue")] = None,
        func: Annotated[str | None, Field(description="funksjon, f.eks. Oppholdsrom")] = None,
        lvl: Lvl = None,
) -> str:
    """Gi et rom nummer, navn og funksjon. Rom lages av seg selv i lukkede veggringer, så finnes det et rom i punktet (x, y), endres det (updateRoom), ellers lages det (addRoom). Med id endres det rommet. Gir {id, laget, rom: {id, nr, name, m2}, melding, advarsler}. Tegner ikke vegger. Et punkt utenfor et lukket område gir feil."""
    if id is None and (x is None or y is None):
        raise ToolError("Gi id, eller x og y for et punkt inne i rommet. Ingenting er endret.")
    a = args_av(id=id, x=x, y=y, nr=nr, name=name, func=func, lvl=lvl)
    r = await NB.js("""(a)=>{let id=a.id||DNTTegn.roomAt(a.x,a.y,a.lvl),laget=false;const u={};for(const k of['nr','name','func'])if(a[k]!=null)u[k]=a[k];
        let l={melding:null,advarsler:[]};
        if(id){if(Object.keys(u).length){DNTTegn.run('updateRoom',{id,...u});l=DNTTegn.last()}}
        else{id=DNTTegn.run('addRoom',{x:a.x,y:a.y,...(a.lvl?{lvl:a.lvl}:{}),...u});laget=true;l=DNTTegn.last()}
        const rom=DNTTegn.summary().levels.flatMap(v=>v.rooms).find(r=>r.id===id)||null;return{id,laget,rom,...l}}""", a, endrer=True)
    return svar(r)


@mcp.tool()
async def dnt_tegn_romskille(
        punkter: Annotated[list[Punkt] | None, Field(description=(
            "linjen fra vegg til vegg (eller til et annet romskille), minst 2 punkter. Endene kan ligge på veggflaten eller "
            "inne i veggen (senterlinjen). Samme første og siste punkt (minst 3 hjørner) gir en lukket sone"))] = None,
        id: Annotated[str | None, Field(description="id-en til et romskille som skal endres (updateRoomSplit) i stedet for å lage et nytt")] = None,
        lvl: Lvl = None,
) -> str:
    """Del et rom uten vegg (addRoomSplit, eller updateRoomSplit med id): en usynlig linje, f.eks. mellom stue, spisestue og kjøkken i ett åpent rom. Hver del blir et eget rom med nummer, navn og areal (gi dem navn med dnt_tegn_rom), og eget IfcSpace. Linjen tegnes stiplet i planen og på arket, ikke i 3D og fasadene. Gir {id, melding, romskille: {pts, closed, length, deler, rom: [{id, nr, name, m2}]}, advarsler}. deler=false og en melding når linjen ikke når fra vegg til vegg. Slett med dnt_tegn_kjor delete {id}."""
    if punkter is None:
        raise ToolError("Gi punkter (minst 2), fra vegg til vegg. Ingenting er endret.")
    a = args_av(id=id, pts=punkter, lvl=lvl)
    if id is not None and lvl is not None:
        raise ToolError("lvl gjelder bare et nytt romskille. Ingenting er endret.")
    r = await NB.js("""(a)=>{const id=a.id?(DNTTegn.run('updateRoomSplit',a),a.id):DNTTegn.run('addRoomSplit',a);
        return{id,...DNTTegn.last(),romskille:DNTTegn.roomSplit(id)}}""", a, endrer=True)
    return svar(r)


@mcp.tool()
async def dnt_tegn_mobel(
        type: Annotated[str | None, Field(description=(
            "møbel fra biblioteket: nøkkelen fra DNTTegn.furniture() (f.eks. koye2, seng1, bord4, benk, skap, vedovn, kjokken, wc, servant, dusj), "
            "eller egen for eget møbel. Utelatt med shape eller pts: egen"))] = None,
        shape: Annotated[Literal["rect", "oval", "poly"] | None, Field(description=(
            "eget møbel: rect (rektangel w × d, standard), oval (rund med dia, eller oval w × d) eller poly (fri form: hjørnene i pts)"))] = None,
        name: Annotated[str | None, Field(max_length=80, description="navnet i planen, på arket og i IFC (tomt = typenavnet, eget møbel: Eget møbel)")] = None,
        color: Annotated[str | None, Field(pattern=MONSTER_FARGE, description="farge i 3D som #rrggbb (standard #b48c5c, sanitær #ecebe6)")] = None,
        x: Annotated[Mm, Field(description="midten av møbelet, mm mot øst. Med inntil: et punkt nær veggen")] = None,
        y: Annotated[Mm, Field(description="midten av møbelet, mm mot nord. Med inntil: et punkt nær veggen")] = None,
        ang: Annotated[float | None, Field(description=(
            "dreining i grader mot klokka (standard 0: bredden langs x, baksiden mot nord). Settes av wall og inntil"))] = None,
        w: Annotated[Mm, Field(gt=0, description="bredde i mm (standard fra biblioteket, eget møbel 1000, oval 800)")] = None,
        d: Annotated[Mm, Field(gt=0, description="dybde i mm, fra fronten til baksiden (standard fra biblioteket, eget møbel 600, oval 800). Ved endring står baksiden i ro når den er inntil en vegg")] = None,
        h: Annotated[Mm, Field(gt=0, description="høyde i mm, fra z og opp (standard fra biblioteket, eget møbel 750)")] = None,
        dia: Annotated[Mm, Field(gt=0, description="oval: diameter i mm (rundt møbel, setter w og d)")] = None,
        z: Annotated[float | None, Field(description="høyde over gulvet i mm, f.eks. 1400 for et overskap (standard 0)")] = None,
        pts: Annotated[list[Punkt] | None, Field(description="poly: hjørnene i planen (globale mm), minst 3, krysser ikke seg selv")] = None,
        label: Annotated[bool | None, Field(description="vis navnet i planen og på arket (standard: på for eget møbel, av for biblioteket)")] = None,
        wall: Annotated[str | None, Field(description="legg møbelet med baksiden mot denne veggen (id). Følger ikke veggen etterpå")] = None,
        inntil: Annotated[bool | None, Field(description="true: legg baksiden mot nærmeste vegg fra x, y (eller fra midten av møbelet ved endring)")] = None,
        offset: Annotated[Mm, Field(ge=0, description="med wall eller inntil: mm fra veggens a til midten av møbelet langs veggen (standard: der x, y er, ellers midt på veggen)")] = None,
        side: Annotated[Literal[1, -1] | None, Field(description=(
            "med wall eller inntil: 1 = venstre side av veggen sett fra a mot b (innsiden av en yttervegg tegnet mot klokka), -1 = høyre. "
            "Standard: siden x, y ligger på, ellers siden der det er et rom"))] = None,
        lvl: Lvl = None,
        id: Annotated[str | None, Field(description="id-en til et møbel som skal endres (updateFurn) i stedet for å lage et nytt")] = None,
) -> str:
    """Sett inn eller endre et møbel (addFurn, eller updateFurn med id): fra biblioteket (type) eller eget møbel med navn og farge, som rektangel, rund eller oval, eller fri form (pts). z løfter møbelet over gulvet (overskap, hylle). wall eller inntil legger baksiden mot en vegg, med offset langs veggen og side, og regner ut x, y og ang. Gir {id, melding, mobel: {type, name, shape, x, y, ang, w, d, h, z, label, color, pts (omrisset), hjorner, wall: {id, offset, side} når baksiden står mot en vegg}, advarsler}. Hjørnene på eget rektangel og fri form endres med dnt_tegn_kjor editShape {id, op, i, to, d} (indeksene i pts). Møbler på fasadene: dnt_tegn_kjor setSheet {furnSec: 1} (snittet viser aldri møbler). Slett med dnt_tegn_kjor delete {id}."""
    if id is None and type is None and shape is None and pts is None:
        raise ToolError("Gi type (et møbel fra biblioteket), shape (eget møbel) eller pts (fri form), eller id for å endre et møbel. Ingenting er endret.")
    if id is not None and lvl is not None:
        raise ToolError("lvl gjelder bare et nytt møbel. Ingenting er endret.")
    a = args_av(id=id, type=type, shape=shape, name=name, color=color, x=x, y=y, ang=ang, w=w, d=d, h=h, dia=dia, z=z, pts=pts,
                label=None if label is None else (1 if label else 0), wall=wall, inntil=None if inntil is None else (1 if inntil else 0),
                offset=offset, side=side, lvl=lvl)
    r = await NB.js("""(a)=>{const id=a.id?(DNTTegn.run('updateFurn',a),a.id):DNTTegn.run('addFurn',a);
        return{id,...DNTTegn.last(),mobel:DNTTegn.furn(id)}}""", a, endrer=True)
    return svar(r)


@mcp.tool()
async def dnt_tegn_angre(
        antall: Annotated[int, Field(ge=1, description="antall steg")] = 1,
        gjor_om: Annotated[bool, Field(description="true = gjør om i stedet for å angre")] = False,
) -> str:
    """Angre de siste stegene (eller gjør om med gjor_om=true). Ett kall til dnt_tegn_flere eller dnt_tegn_vegg er ett steg. Sier hvor mange steg som faktisk ble angret, og om et steg var at en annen tegning ble åpnet (dnt_tegn_apne er også et angresteg, så angre kan hente fram tegningen som var åpen før)."""
    r = await NB.js("""([n,g])=>{let i=0,byttet=[];for(;i<n;i++){const f=DNTTegn.model();const h=g?DNTTegn.redo():DNTTegn.undo();
        if(JSON.stringify(DNTTegn.model())===JSON.stringify(f))break;if(DNTTegn.switched())byttet.push(i+1)}
        const s=DNTTegn.summary();return{n:i,byttet,navn:s.name,vegger:s.levels.reduce((a,l)=>a+l.walls,0)}}""", [antall, gjor_om], endrer=True)
    hva = "Gjort om" if gjor_om else "Angret"
    n = r["n"]
    t = f"{hva} {n} steg." + ("" if n == antall else f" Det var ikke flere steg å {'gjøre om' if gjor_om else 'angre'}.")
    if r["byttet"]:
        steg = ", ".join(str(i) for i in r["byttet"])
        tilbake = "dnt_tegn_angre" if gjor_om else "dnt_tegn_angre med gjor_om=true"
        t += (f" OBS: steg {steg} {'gjorde om' if gjor_om else 'angret'} at en tegning ble åpnet, så nå er en annen tegning åpen: "
              f"«{r['navn']}» med {r['vegger']} vegger. Sjekk med dnt_tegn_oversikt, og bruk {tilbake} for å komme tilbake.")
    return t


@mcp.tool()
async def dnt_tegn_etasje(
        id: Annotated[str, Field(description="etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). Tomt: bare vis etasjene")] = "",
        ny: Annotated[Literal["over", "under"] | None, Field(description=(
            "lag en ny etasje (addLevel): over = over den øverste, under = kjeller under den nederste (negativ z, rom 001, 002 …, "
            "fundamentet flyttes ned under den). Den nye etasjen vises etterpå"))] = None,
        z: Annotated[float | None, Field(description=(
            "ny etasje: gulvhøyden i mm over gulvet i 1. etasje, negativ for kjeller (standard: over = øverste gulv + høyeste vegg + thick, "
            "under = 2400 + thick under gulvet over)"))] = None,
        name: Annotated[str | None, Field(description="ny etasje: navnet (standard «n. etasje», under: «Kjeller», så «2. kjeller»)")] = None,
        copyWalls: Annotated[bool | None, Field(description="ny etasje: kopier ytterveggene fra etasjen ved siden av (standard true)")] = None,
        slab: Annotated[bool | None, Field(description="ny etasje: etasjeskiller (standard true). under: i gulvet i etasjen over, når det ikke ligger et dekke der fra før")] = None,
        thick: Annotated[float | None, Field(gt=0, description="ny etasje: tykkelsen på etasjeskilleren i mm (standard 250)")] = None,
        type: Annotated[str | None, Field(description="ny etasje: veggtypen de kopierte ytterveggene får (standard: over samme type, under gm grunnmur)")] = None,
) -> str:
    """Bytt etasje som vises og tegnes i, eller lag en ny etasje over eller under (ny). Nye elementer havner i etasjen som vises, med mindre lvl gis. Uten id og ny: gir etasjene (nedenfra og opp, z = gulvet over gulvet i 1. etasje) og hvilken som vises."""
    if ny:
        a = args_av(z=z, name=name, copyWalls=copyWalls, slab=slab, thick=thick, type=type)
        if ny == "under":
            a["below"] = True
        r = await kjor("addLevel", a)
        L = await NB.js("(id)=>{DNTTegn.level(id);return DNTTegn.levels()}", r["resultat"])
        return svar({"id": r["resultat"], "vises": r["resultat"], "etasjer": L, "melding": r.get("melding"), "advarsler": r.get("advarsler", [])})
    if any(v is not None for v in (z, name, copyWalls, slab, thick, type)):
        raise ToolError("z, name, copyWalls, slab, thick og type brukes bare sammen med ny (over eller under)")
    r = await NB.js("""(id)=>{const L=DNTTegn.levels();let v;if(id){const l=L.find(x=>x.id===id)||L.find(x=>x.name.toLowerCase()===id.toLowerCase());
        if(!l)return{feil:'Fant ikke etasje '+id+'. Etasjene: '+L.map(x=>x.id+' ('+x.name+')').join(', ')};v=DNTTegn.level(l.id)}else v=DNTTegn.level();return{vises:v,etasjer:L}}""", id)
    if r.get("feil"):
        raise ToolError(r["feil"])
    return ut(r)


VISNINGER = {"plan": "plan", "fundament": "found", "dekker": "slab", "tak": "roof", "ark": "sheet"}
FASADER = {"3d": "3d", "nord": "N", "sor": "S", "sør": "S", "ost": "E", "øst": "E", "vest": "W",
           "n": "N", "s": "S", "e": "E", "w": "W"}


@mcp.tool()
async def dnt_tegn_skjermbilde(visning: Annotated[str, Field(description=(
        "plan, fundament, dekker, tak, ark (tegningsarket), 3d, nord, sør, øst eller vest (fasade sett fra den siden)"))] = "plan") -> Image:
    """Skjermbilde av DNT Tegn for å kontrollere det som er tegnet: utsiden og dørslaget i planen, takvinkel og utstikk i fasadene og 3D, fundamentet i fundamentvisningen. Plan, fundament, dekker og tak tilpasses vinduet først, og bildet er bare tegneflaten (uten panelet og hjelpelinja). Bytter visning i vinduet, men endrer ikke modellen."""
    v = visning.strip().lower()
    async with NB.lock:
        side = await NB.side()
        try:
            if v in VISNINGER:
                # rull til toppen (et skjermbilde av 3D i et smalt vindu ruller siden ned), og skjul hjelpelinja og en forstørret 3D
                await side.evaluate("""(v)=>{scrollTo(0,0);if(document.scrollingElement)document.scrollingElement.scrollTop=0;
                    DNTTegn.mainView(v);if(v!=='sheet')DNTTegn.fit()}""", VISNINGER[v])
                await side.wait_for_timeout(400)
                klipp = await side.evaluate("""()=>{for(const s of['#hud','main>#v3']){const e=document.querySelector(s);if(e)e.style.visibility='hidden'}
                    const el=document.querySelector('#planWrap'),r=el.getBoundingClientRect(),
                     pr=parseFloat(getComputedStyle(document.querySelector('main')).getPropertyValue('--pr'))||0,
                     x=Math.max(0,r.left),y=Math.max(0,r.top),w=Math.min(innerWidth,r.right-pr)-x,h=Math.min(innerHeight,r.bottom)-y;
                    return w>100&&h>100?{x,y,width:w,height:h}:null}""")
                try:
                    png = await side.screenshot(type="png", clip=klipp) if klipp else await side.screenshot(type="png")
                finally:
                    await side.evaluate("()=>{for(const s of['#hud','#v3']){const e=document.querySelector(s);if(e)e.style.visibility=''}}")
            elif v in FASADER:
                await side.evaluate("(v)=>{if(DNTTegn.mainView()==='sheet')DNTTegn.mainView('plan');DNTTegn.view(v)}", FASADER[v])
                await side.wait_for_timeout(500)
                el = await side.query_selector("#v3")
                try:
                    png = await (el.screenshot(type="png") if el else side.screenshot(type="png"))
                finally:
                    # el.screenshot ruller 3D-vinduet fram (i et smalt vindu ligger det under planen): rull tilbake
                    await side.evaluate("()=>{scrollTo(0,0);if(document.scrollingElement)document.scrollingElement.scrollTop=0}")
            else:
                raise ToolError("Ukjent visning. Bruk plan, fundament, dekker, tak, ark, 3d, nord, sør, øst eller vest.")
        except ToolError:
            raise
        except Exception as e:
            raise ToolError(f"Fikk ikke tatt skjermbilde: {str(e).splitlines()[0]}") from None
    return Image(data=png, format="png")


@mcp.tool()
async def dnt_tegn_apne(fil: Annotated[str, Field(description=(
        "sti til en .dnt.json (relativ sti er fra DNT Tegn-mappen i Dokumenter), eller 'eksempel' (Slettningsbu) eller 'ny' (tom tegning)"))]) -> str:
    """Åpne en tegning fra disk, eksempelet eller en ny, tom tegning. ADVARSEL: tegningen som er åpen i vinduet, forkastes uten å spørre hvis den ikke er lagret. Se etter ulagret: true i dnt_tegn_oversikt først, og lagre med dnt_tegn_lagre (eller spør brukeren) hvis den skal tas vare på. Svaret sier fra når en ulagret tegning ble forkastet. Den kan hentes tilbake med dnt_tegn_angre eller Ctrl+Z, men ikke etter at vinduet er lukket."""
    forrige = await NB.js("({navn: DNTTegn.summary().name, ulagret: DNTTegn.unsaved ? DNTTegn.unsaved() : false})")
    obs = (f"\nOBS: den forrige tegningen («{forrige['navn']}») var ikke lagret. dnt_tegn_angre henter den tilbake."
           if forrige.get("ulagret") else "")
    if fil.strip().lower() in ("ny", "tom"):
        await NB.js("DNTTegn.load(DNTTegn.blank())", endrer=True)
        return "Ny, tom tegning er åpnet." + obs
    if fil.strip().lower() == "eksempel":
        await NB.js("DNTTegn.load(DNTTegn.example())", endrer=True)
        return "Eksempelet Slettningsbu er åpnet." + obs
    p = Path(fil).expanduser()
    if not p.is_absolute():
        p = mappe() / p
    if not p.exists() and p.with_name(p.name + ".dnt.json").exists():
        p = p.with_name(p.name + ".dnt.json")
    if not p.exists():
        raise ToolError(f"Fant ikke {p}")
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
    except (ValueError, OSError) as e:
        raise ToolError(f"{p.name} er ikke en gyldig tegning: {e}") from None
    if not isinstance(data, dict) or not isinstance(data.get("walls"), list) or not isinstance(data.get("types"), dict):
        raise ToolError(f"{p.name} er ikke en DNT Tegn-tegning (mangler walls og types). Ingenting er endret.")
    await NB.js("(d)=>DNTTegn.load(d)", data, endrer=True)
    return f"Åpnet {p}.{obs}\n" + ut(await NB.js("DNTTegn.summary()"))


@mcp.tool()
async def dnt_tegn_lagre(fil: Annotated[str, Field(description="filnavn eller sti. Relativ sti lagres i DNT Tegn-mappen i Dokumenter, .dnt.json legges til")]) -> str:
    """Lagre tegningen som .dnt.json. Finnes filen, overskrives den uten å spørre. Heter tegningen «Nytt prosjekt», får den navnet fra filnavnet (setName, ett angresteg), ellers endres ikke tegningen. Navnet står i tegningshodet på arket og endres med dnt_tegn_kjor setName."""
    p = sti(fil, ".dnt.json" if not fil.lower().endswith(".json") else "")
    navn = ""
    if (await NB.js("DNTTegn.summary().name")) == "Nytt prosjekt":
        navn = p.name[:-len(".dnt.json")] if p.name.lower().endswith(".dnt.json") else p.stem
        if navn:
            await kjor("setName", {"name": navn})
    skriv(p, (await NB.js("DNTTegn.file()")).encode("utf-8"))
    await NB.js("DNTTegn.markSaved ? DNTTegn.markSaved() : null")
    return f"Lagret {p}" + (f". Tegningen har fått navnet «{navn}» (står i tegningshodet)." if navn else "")


EKSPORT = {
    "pdf": ("DNTTegn.toPDF()", ".pdf", "latin-1"),
    "ifc": ("DNTTegn.toIFC()", ".ifc", "utf-8"),
    "dxf": ("DNTTegn.toDXF()", ".dxf", "utf-8"),
    "plan-dxf": ("DNTTegn.planDXF()", ".dxf", "utf-8"),
}


@mcp.tool()
async def dnt_tegn_eksporter(
        format: Annotated[Literal["pdf", "ifc", "dxf", "plan-dxf"], Field(description=(
            "pdf (tegningsarkene: plan, snitt, fasader), ifc (IFC4 til rådgivere og FDV), dxf (tegningsarkene) eller plan-dxf (planen i mm, 1:1)"))],
        fil: Annotated[str, Field(description="filnavn eller sti. Relativ sti lagres i DNT Tegn-mappen i Dokumenter")],
) -> str:
    """Eksporter tegningen til fil. Finnes filen, overskrives den. Endrer ikke tegningen. Tegningshodet (eier, adresse, gnr/bnr) settes med dnt_tegn_kjor setSheet før eksport."""
    kode, ending, koding = EKSPORT[format]
    p = sti(fil, ending)
    tekst = await NB.js(kode)
    skriv(p, tekst.encode(koding, errors="replace"))
    return f"Eksportert {p} ({p.stat().st_size // 1024} kB)"


@mcp.tool()
async def dnt_tegn_js(kode: Annotated[str, Field(description="et JavaScript-uttrykk, eller en funksjonskropp med return")]) -> str:
    """Kjør JavaScript i DNT Tegn-siden og få resultatet som JSON. Bare for å LESE det kommandoene og de andre verktøyene ikke gir. Lesefunksjonene på DNTTegn: summary(), model(), levels(), level(), selection(), roomAt(x, y, lvl), roof(id) (ramme, flater, areal, linjer, ender, meldinger), slab(id) (høyder, areal, hjørnene pts til editShape), stair(id) (trappen utregnet og kontrollen mot TEK17), slabOpening(id), stairRules(), foundation(id), sheets() (visningene på arket med koordinatområde, til addAnnot), furniture() (møbeltypene), commands, args() (argumentene til hver kommando, ! = påkrevd), note(), last(), busy(), file(), toIFC(), toDXF(), planDXF(). ADVARSEL: endre aldri modellen direkte her (DNTTegn.load eller endringer i objektene). Bruk kommandoene, ellers virker ikke angre, rom og tegningene."""
    async def prov(fn: str) -> Any:
        return await NB.js(fn)
    try:
        return ut(await prov("async()=>(" + kode + ")"))
    except ToolError as e:
        if "SyntaxError" not in str(e) and "Unexpected" not in str(e) and "unexpected" not in str(e):
            raise
    return ut(await prov("async()=>{" + kode + "}"))


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
