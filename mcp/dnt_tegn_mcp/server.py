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

VERSJON = "0.2.22"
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

# Argumentene til kommandoene (laget av tools/lag_api.py fra src/argumenter.json, ikke rediger args.json). Kommandoene, beskrivelsene,
# gyldige verdier og standardverdiene i de typede verktøyene hentes herfra, så de bare skrives ett sted.
# tests/test_mcp.py sjekker at kommandoene er de samme som i programmet (DNTTegn.commands).
ARGS: dict[str, Any] = {k: v for k, v in json.loads((Path(__file__).parent / "args.json").read_text(encoding="utf-8")).items()
                        if not k.startswith("_")}
KOMMANDOER = tuple(ARGS)


def arg(cmd: str, navn: str, *nokler: str) -> dict[str, Any]:
    """Argumentet navn i kommandoen cmd, eller en nøkkel inne i det (arg("addOpening", "win", "op"))."""
    a = ARGS[cmd]["a"][navn]
    for k in nokler:
        a = a["k"][k]
    return a


def std(cmd: str, navn: str, *nokler: str) -> Any:
    """Standardverdien (std) til argumentet."""
    return arg(cmd, navn, *nokler)["std"]


def gyldige(cmd: str, navn: str, *nokler: str) -> Any:
    """Literal med de gyldige verdiene (v), eller verdiene som godtas i tillegg til typen (eller)."""
    a = arg(cmd, navn, *nokler)
    return Literal[tuple(a.get("v") or a["eller"])]  # type: ignore[valid-type]


def besk(cmd: str, navn: str, *nokler: str, foran: str = "", etter: str = "", standard: bool = True) -> str:
    """Beskrivelsen av argumentet, med standardverdien i parentes: «foran beskrivelse (standard x)etter»."""
    a = arg(cmd, navn, *nokler)
    t = foran + a.get("d", "")
    if standard and ("std" in a or a.get("stdt")):
        v = a.get("std", a.get("stdt"))
        v = ("''" if v == "" else v) if isinstance(v, str) else json.dumps(v)
        t += f" (standard {v})"
    return t + etter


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
    eave: float | None = Field(None, description=besk("addRoof", "over", "eave"))
    g1: float | None = Field(None, description=besk("addRoof", "over", "g1"))
    g2: float | None = Field(None, description=besk("addRoof", "over", "g2"))


class Monelinje(Obj):
    """Mønelinje for en fløy (tak i vinkel). Et punkt innen 50 mm fra midtpunktet av en vegg festes til veggen."""
    a: Punkt = Field(description="starten av mønet (enden ends.a)")
    b: Punkt = Field(description="slutten av mønet (enden ends.b)")


class Ender(Obj):
    """Endene av et saltak. Gis bare den ene, blir den andre som før. Halvvalm finnes ikke."""
    a: gyldige("addRoof", "ends", "a") | None = Field(None, description=besk("addRoof", "ends", "a"))
    b: gyldige("addRoof", "ends", "b") | None = Field(None, description=besk("addRoof", "ends", "b"))


class Vindu(Obj):
    """Vinduet. Standard: sidehengslet med 1 fag, uten sprosser, ramme 60 mm."""
    op: gyldige("addOpening", "win", "op") | None = Field(None, description=besk("addOpening", "win", "op"))
    sashes: int | None = Field(None, ge=1, le=6, description=besk("addOpening", "win", "sashes"))
    mx: int | None = Field(None, ge=0, description=besk("addOpening", "win", "mx"))
    my: int | None = Field(None, ge=0, description=besk("addOpening", "win", "my"))
    frame: float | None = Field(None, gt=0, description=besk("addOpening", "win", "frame"))


class Dor(Obj):
    style: gyldige("addOpening", "door", "style") = Field(description=besk("addOpening", "door", "style"))


Lvl = Annotated[str | None, Field(description=besk("addWall", "lvl"))]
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
        "slabs, levels, types, sheet, annots, site, drawings, draw2d"))] = "") -> str:
    """Hele modellen som JSON, eller ett utvalg. Bruk den for å finne id-er, koordinater og verdier før du endrer noe. Endrer ingenting.
    Hele modellen gir antall 2D-streker per tegning i draw2d. Strekene selv står i utvalget draw2d."""
    m = await NB.js("DNTTegn.model()")
    if utvalg:
        if utvalg not in m:
            raise ToolError(f"Ukjent utvalg '{utvalg}'. Velg blant: {', '.join(m)}")
        return ut(m[utvalg])
    if isinstance(m.get("draw2d"), list):
        per = {}
        for e in m["draw2d"]:
            per[e.get("dwg")] = per.get(e.get("dwg"), 0) + 1
        m["draw2d"] = {"antall_per_tegning": per, "merknad": "strekene står i utvalget draw2d"}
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
        type: Annotated[str, Field(description=besk("addWall", "type", standard=False))] = "yv",
        height: Annotated[float, Field(description=besk("addWall", "height", standard=False))] = 2400,
        base: Annotated[float, Field(description=besk("addWall", "base", standard=False))] = 0,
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
        wall: Annotated[str, Field(description=besk("addOpening", "wall", etter=" (id fra dnt_tegn_vegg eller dnt_tegn_modell)"))],
        kind: Annotated[gyldige("addOpening", "kind"), Field(description=besk("addOpening", "kind"))] = std("addOpening", "kind"),
        offset: Annotated[Mm, Field(description=besk("addOpening", "offset"))] = None,
        width: Annotated[Mm, Field(gt=0, description=besk("addOpening", "width"))] = None,
        height: Annotated[Mm, Field(gt=0, description=besk("addOpening", "height"))] = None,
        sill: Annotated[Mm, Field(description=besk("addOpening", "sill"))] = None,
        hand: Annotated[gyldige("addOpening", "hand"), Field(description=besk("addOpening", "hand"))] = std("addOpening", "hand"),
        swing: Annotated[gyldige("addOpening", "swing"), Field(description=besk("addOpening", "swing"))] = std("addOpening", "swing"),
        win: Annotated[Vindu | None, Field(description=besk("addOpening", "win"))] = None,
        door: Annotated[Dor | None, Field(description=besk("addOpening", "door", etter=". {\"style\": \"aapning\"} gir åpning uten dør"))] = None,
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
        wall: Annotated[str | None, Field(description=besk("addRoof", "wall"))] = None,
        walls: Annotated[list[str] | None, Field(description=besk("addRoof", "walls"))] = None,
        kind: Annotated[gyldige("addRoof", "kind"), Field(description=besk("addRoof", "kind"))] = std("addRoof", "kind"),
        pitch: Annotated[Mm, Field(ge=0, le=75, description=besk("addRoof", "pitch"))] = None,
        ridge: Annotated[gyldige("addRoof", "ridge") | Monelinje | None, Field(description=besk(
            "addRoof", "ridge", etter=". Tak i vinkel, L-, T- og U-hus: én fløy per del, hver fra gavl til gavl eller inn i den andre"))] = None,
        ang: Annotated[Mm, Field(description=besk("addRoof", "ang"))] = None,
        over: Annotated[Utstikk | None, Field(description=besk("addRoof", "over"))] = None,
        thick: Annotated[Mm, Field(gt=0, description=besk("addRoof", "thick"))] = None,
        mat: Annotated[gyldige("addRoof", "mat") | None, Field(description=besk("addRoof", "mat"))] = None,
        eaveH: Annotated[Mm, Field(description=besk("addRoof", "eaveH"))] = None,
        hi: Annotated[bool | None, Field(description=besk("addRoof", "hi"))] = None,
        ends: Annotated[Ender | None, Field(description=besk("addRoof", "ends"))] = None,
        w: Annotated[Mm, Field(ge=300, description=besk("addRoof", "w"))] = None,
        eave: Annotated[Punkt | None, Field(description=besk("addRoof", "eave"))] = None,
        lvl: Lvl = None,
) -> str:
    """Legg tak (addRoof). Uten wall, walls og ridge legges taket over det største bygget i etasjen. Taket følger veggene: flyttes en vegg, følger taket med. Et hus som ikke er et rektangel, trenger én fløy per del (ridge som mønelinje). Finnes det alt et tak over bygget, lager den likevel et nytt og gir en advarsel (sjekk dnt_tegn_oversikt først). Gir {id, melding, advarsler}. Kontroller takvinkel og utstikk med dnt_tegn_skjermbilde (sør, øst, 3d)."""
    a = args_av(wall=wall, walls=walls, kind=kind, pitch=pitch, ridge=ridge, ang=ang, over=over, thick=thick, mat=mat,
                eaveH=eaveH, hi=hi, ends=ends, w=w, eave=eave, lvl=lvl)
    r = await kjor("addRoof", a)
    return svar({"id": r["resultat"], "melding": r.get("melding"), "advarsler": r.get("advarsler", [])})


@mcp.tool()
async def dnt_tegn_fundament(
        kind: Annotated[gyldige("addFound", "kind"), Field(description=besk("addFound", "kind"))] = std("addFound", "kind"),
        wall: Annotated[str | None, Field(description=besk("addFound", "wall"))] = None,
        walls: Annotated[list[str] | None, Field(description=besk("addFound", "walls"))] = None,
        pts: Annotated[list[Punkt] | None, Field(description=besk("addFound", "pts"))] = None,
        paths: Annotated[list[list[Punkt]] | None, Field(description=besk("addFound", "paths"))] = None,
        w: Annotated[Mm, Field(gt=0, description=besk("addFound", "w"))] = None,
        depth: Annotated[Mm, Field(ge=0, description=besk("addFound", "depth"))] = None,
        thick: Annotated[Mm, Field(gt=0, description=besk("addFound", "thick"))] = None,
        size: Annotated[Mm, Field(gt=0, description=besk("addFound", "size"))] = None,
        round: Annotated[bool | None, Field(description=besk("addFound", "round"))] = None,
        cc: Annotated[Mm, Field(gt=0, description=besk("addFound", "cc"))] = None,
        inset: Annotated[Mm, Field(ge=0, description=besk("addFound", "inset"))] = None,
        top: Annotated[Mm, Field(description=besk("addFound", "top"))] = None,
) -> str:
    """Legg fundament (addFound), alltid i den nederste etasjen (1. etasje, eller kjelleren når den finnes). Uten wall, walls, pts og paths: under det største bygget (stripemur under alle ytterveggene). Ringmur, såle og peler krever vegger som lukker et bygg. Følger veggene når de flyttes. Finnes det alt samme type fundament under bygget, lager den likevel et nytt og gir en advarsel (sjekk dnt_tegn_oversikt først). Gir {id, melding, advarsler}. Kontroller med dnt_tegn_skjermbilde('fundament')."""
    a = args_av(kind=kind, wall=wall, walls=walls, pts=pts, paths=paths, w=w, depth=depth, thick=thick, size=size,
                round=round, cc=cc, inset=inset, top=top)
    r = await kjor("addFound", a)
    return svar({"id": r["resultat"], "melding": r.get("melding"), "advarsler": r.get("advarsler", [])})


@mcp.tool()
async def dnt_tegn_dekke(
        kind: Annotated[gyldige("addSlab", "kind"), Field(description=besk("addSlab", "kind"))] = std("addSlab", "kind"),
        wall: Annotated[str | None, Field(description=besk("addSlab", "wall"))] = None,
        walls: Annotated[list[str] | None, Field(description=besk("addSlab", "walls"))] = None,
        pts: Annotated[list[Punkt] | None, Field(description=besk("addSlab", "pts"))] = None,
        paths: Annotated[list[list[Punkt]] | None, Field(description=besk("addSlab", "paths"))] = None,
        lvl: Lvl = None,
        thick: Annotated[Mm, Field(gt=0, description=besk("addSlab", "thick"))] = None,
        top: Annotated[Mm, Field(description=besk("addSlab", "top"))] = None,
        edge: Annotated[gyldige("addSlab", "edge") | None, Field(description=besk("addSlab", "edge"))] = None,
        jh: Annotated[Mm, Field(gt=0, description=besk("addSlab", "jh"))] = None,
        jb: Annotated[Mm, Field(gt=0, description=besk("addSlab", "jb"))] = None,
        cc: Annotated[Mm, Field(gt=0, description=besk("addSlab", "cc"))] = None,
        floor: Annotated[Mm, Field(gt=0, description=besk("addSlab", "floor"))] = None,
        dir: Annotated[float | gyldige("addSlab", "dir") | None, Field(description=besk("addSlab", "dir"))] = None,
) -> str:
    """Legg et dekke (addSlab): gulv på bjelkelag eller betong, etasjeskiller eller hems. Uten wall, walls, pts og paths: under det største bygget i etasjen. Ligger i etasjen som vises (eller lvl). Finnes det alt et dekke under bygget i etasjen, lager den likevel et nytt og gir en advarsel (sjekk dnt_tegn_oversikt først). Gir {id, melding, advarsler}. Kontroller med dnt_tegn_skjermbilde('dekker'). Ny etasje med etasjeskiller lages med dnt_tegn_etasje (ny over eller under), ikke her."""
    a = args_av(kind=kind, wall=wall, walls=walls, pts=pts, paths=paths, lvl=lvl, thick=thick, top=top, edge=edge,
                jh=jh, jb=jb, cc=cc, floor=floor, dir=dir)
    r = await kjor("addSlab", a)
    return svar({"id": r["resultat"], "melding": r.get("melding"), "advarsler": r.get("advarsler", [])})


@mcp.tool()
async def dnt_tegn_trapp(
        x: Annotated[float, Field(description=besk("addStair", "x"))],
        y: Annotated[float, Field(description=besk("addStair", "y"))],
        kind: Annotated[gyldige("addStair", "kind") | None, Field(description=besk("addStair", "kind"))] = None,
        ang: Annotated[float | None, Field(description=besk("addStair", "ang"))] = None,
        lvl: Lvl = None,
        to: Annotated[str | None, Field(description=besk("addStair", "to"))] = None,
        w: Annotated[Mm, Field(gt=0, description=besk("addStair", "w"))] = None,
        side: Annotated[gyldige("addStair", "side") | None, Field(description=besk("addStair", "side"))] = None,
        n1: Annotated[int | gyldige("addStair", "n1") | None, Field(description=besk("addStair", "n1"))] = None,
        land: Annotated[float | gyldige("addStair", "land") | None, Field(description=besk("addStair", "land"))] = None,
        gap: Annotated[Mm, Field(ge=0, description=besk("addStair", "gap"))] = None,
        lw: Annotated[float | gyldige("addStair", "lw") | None, Field(description=besk("addStair", "lw"))] = None,
        z0: Annotated[float | gyldige("addStair", "z0") | None, Field(description=besk("addStair", "z0"))] = None,
        z1: Annotated[float | None, Field(description=besk("addStair", "z1"))] = None,
        n: Annotated[int | gyldige("addStair", "n") | None, Field(description=besk("addStair", "n"))] = None,
        going: Annotated[float | gyldige("addStair", "going") | None, Field(description=besk("addStair", "going"))] = None,
        rt: Annotated[Mm, Field(gt=0, description=besk("addStair", "rt"))] = None,
        rail: Annotated[gyldige("addStair", "rail") | None, Field(description=besk("addStair", "rail"))] = None,
        rule: Annotated[gyldige("addStair", "rule") | None, Field(description=besk("addStair", "rule"))] = None,
        hole: Annotated[bool | None, Field(description=besk("addStair", "hole"))] = None,
        clear: Annotated[Mm, Field(ge=0, description=besk("addStair", "clear"))] = None,
        label: Annotated[str | None, Field(description=besk("addStair", "label"))] = None,
) -> str:
    """Legg en trapp (addStair) fra etasjen som vises (eller lvl) opp til etasjen over: rett, med repos (L 90°, U 180°), bratt trapp eller stige til hems. kind ute lager en utvendig trapp fra terrenget opp til en plattform foran inngangen i samme etasje (trenger ingen etasje over). Opptrinn, inntrinn, løpene, reposet og hullet i dekket over regnes ut, og følger etasjehøyden og dekket. Gir {id, melding, trapp: {kind, n, rise, going, run, pitch, flights, landing, headroom, hole, checks, avvik, text}, advarsler}. Les avvik og checks (kontrollen mot TEK17 § 12-14, en hjelp og ikke en godkjenning; bratt trapp og stige er unntatt de vanlige kravene). Trappen tegnes i plan, 3D, snitt og IFC. Endre med dnt_tegn_kjor updateStair (turn: 1 snur den, flip: 1 speilvender svingen, kind bytter type). Uten etasje over: lag en etasje først (dnt_tegn_etasje med ny). Fra en kjeller går trappen opp til 1. etasje. Svingt trapp og rekkverk finnes ikke."""
    a = args_av(x=x, y=y, kind=kind, ang=ang, lvl=lvl, to=to, w=w, n=n, going=going, rt=rt, rail=rail, rule=rule,
                hole=None if hole is None else (1 if hole else 0), clear=clear, label=label, side=side, n1=n1, land=land,
                gap=gap, lw=lw, z0=z0, z1=z1)
    r = await NB.js("(a)=>{const id=DNTTegn.run('addStair',a);return{id,...DNTTegn.last(),trapp:DNTTegn.stair(id)}}", a, endrer=True)
    return svar(r)


@mcp.tool()
async def dnt_tegn_utsparing(
        x: Annotated[Mm, Field(description=besk("addSlabOpening", "x"))] = None,
        y: Annotated[Mm, Field(description=besk("addSlabOpening", "y"))] = None,
        w: Annotated[Mm, Field(gt=0, description=besk("addSlabOpening", "w"))] = None,
        d: Annotated[Mm, Field(gt=0, description=besk("addSlabOpening", "d"))] = None,
        ang: Annotated[float | None, Field(description=besk("addSlabOpening", "ang"))] = None,
        pts: Annotated[list[Punkt] | None, Field(description=besk("addSlabOpening", "pts"))] = None,
        post: Annotated[str | None, Field(description=besk("addSlabOpening", "post"))] = None,
        clear: Annotated[Mm, Field(ge=0, description=besk("addSlabOpening", "clear"))] = None,
        purpose: Annotated[gyldige("addSlabOpening", "purpose") | None, Field(description=besk("addSlabOpening", "purpose"))] = None,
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
        key: Annotated[str, Field(pattern=MONSTER_NOKKEL, description=besk("setType", "key", etter=". Bokstaver, tall, - og _"))],
        name: Annotated[str | None, Field(max_length=80, description=besk("setType", "name", etter=", f.eks. Bodvegg 48x98"))] = None,
        t: Annotated[Mm, Field(gt=0, le=2000, description=besk("setType", "t", etter=" (ny type uten kopi_av: 150)"))] = None,
        c: Annotated[str | None, Field(pattern=MONSTER_FARGE, description=besk("setType", "c", etter=" (ny type uten kopi_av: #cccccc)"))] = None,
        ext: Annotated[bool | None, Field(description=besk("setType", "ext", etter=". false: innervegg (ny type uten kopi_av: false)"))] = None,
        skjerm: Annotated[bool | None, Field(description=besk("setType", "skjerm", etter=" (setter ext false)"))] = None,
        clad: Annotated[gyldige("setType", "clad") | None, Field(description=besk("setType", "clad"))] = None,
        cladW: Annotated[Mm, Field(ge=30, description=besk("setType", "cladW"))] = None,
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
        x: Annotated[Mm, Field(description=besk("addRoom", "x", etter=" (i stedet for id)"))] = None,
        y: Annotated[Mm, Field(description=besk("addRoom", "y", etter=" (i stedet for id)"))] = None,
        nr: Annotated[str | None, Field(description=besk("addRoom", "nr"))] = None,
        name: Annotated[str | None, Field(description=besk("addRoom", "name"))] = None,
        func: Annotated[str | None, Field(description=besk("addRoom", "func"))] = None,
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
        punkter: Annotated[list[Punkt] | None, Field(description=besk(
            "addRoomSplit", "pts", etter=". Endene kan ligge på veggflaten eller inne i veggen (senterlinjen)"))] = None,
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
        type: Annotated[str | None, Field(description=besk("addFurn", "type"))] = None,
        shape: Annotated[gyldige("addFurn", "shape") | None, Field(description=besk("addFurn", "shape"))] = None,
        name: Annotated[str | None, Field(max_length=80, description=besk("addFurn", "name"))] = None,
        color: Annotated[str | None, Field(pattern=MONSTER_FARGE, description=besk("addFurn", "color"))] = None,
        x: Annotated[Mm, Field(description=besk("addFurn", "x"))] = None,
        y: Annotated[Mm, Field(description=besk("addFurn", "y"))] = None,
        ang: Annotated[float | None, Field(description=besk("addFurn", "ang"))] = None,
        w: Annotated[Mm, Field(gt=0, description=besk("addFurn", "w"))] = None,
        d: Annotated[Mm, Field(gt=0, description=besk("addFurn", "d", etter=". Ved endring står baksiden i ro når den er inntil en vegg"))] = None,
        h: Annotated[Mm, Field(gt=0, description=besk("addFurn", "h"))] = None,
        dia: Annotated[Mm, Field(gt=0, description=besk("addFurn", "dia"))] = None,
        z: Annotated[float | None, Field(description=besk("addFurn", "z"))] = None,
        pts: Annotated[list[Punkt] | None, Field(description=besk("addFurn", "pts"))] = None,
        label: Annotated[bool | None, Field(description=besk("addFurn", "label"))] = None,
        wall: Annotated[str | None, Field(description=besk("addFurn", "wall", etter=". Følger ikke veggen etterpå"))] = None,
        inntil: Annotated[bool | None, Field(description=besk("addFurn", "inntil", etter=" (eller fra midten av møbelet ved endring)"))] = None,
        offset: Annotated[Mm, Field(ge=0, description=besk("addFurn", "offset"))] = None,
        side: Annotated[gyldige("addFurn", "side") | None, Field(description=besk("addFurn", "side"))] = None,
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
        z: Annotated[float | None, Field(description=besk("addLevel", "z", foran="ny etasje: "))] = None,
        name: Annotated[str | None, Field(description=besk("addLevel", "name", foran="ny etasje: "))] = None,
        copyWalls: Annotated[bool | None, Field(description=besk("addLevel", "copyWalls", foran="ny etasje: "))] = None,
        slab: Annotated[bool | None, Field(description=besk("addLevel", "slab", foran="ny etasje: "))] = None,
        thick: Annotated[float | None, Field(gt=0, description=besk("addLevel", "thick", foran="ny etasje: "))] = None,
        type: Annotated[str | None, Field(description=besk("addLevel", "type", foran="ny etasje: "))] = None,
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


VISNINGER = {"plan": "plan", "fundament": "found", "dekker": "slab", "tak": "roof", "ark": "sheet", "2d": "d2"}
FASADER = {"3d": "3d", "nord": "N", "sor": "S", "sør": "S", "ost": "E", "øst": "E", "vest": "W",
           "n": "N", "s": "S", "e": "E", "w": "W"}


@mcp.tool()
async def dnt_tegn_skjermbilde(visning: Annotated[str, Field(description=(
        "plan, fundament, dekker, tak, ark (tegningsarket), 2d (2D-tegningen som vises), 3d, nord, sør, øst eller vest (fasade sett fra den siden)"))] = "plan") -> Image:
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
                await side.evaluate("(v)=>{{const mv=DNTTegn.mainView();if(mv==='sheet'||mv==='d2')DNTTegn.mainView('plan')};DNTTegn.view(v)}", FASADER[v])
                await side.wait_for_timeout(500)
                el = await side.query_selector("#v3")
                try:
                    png = await (el.screenshot(type="png") if el else side.screenshot(type="png"))
                finally:
                    # el.screenshot ruller 3D-vinduet fram (i et smalt vindu ligger det under planen): rull tilbake
                    await side.evaluate("()=>{scrollTo(0,0);if(document.scrollingElement)document.scrollingElement.scrollTop=0}")
            else:
                raise ToolError("Ukjent visning. Bruk plan, fundament, dekker, tak, ark, 2d, 3d, nord, sør, øst eller vest.")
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
