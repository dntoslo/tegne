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


async def typede(s, tmp):
    """De typede verktøyene, fasiten fra api.md, $n, feil og advarsler (0.2.0, 8. desember 2026)."""
    import base64
    J = lambda r: json.loads(tekst(r))
    await s.call_tool("dnt_tegn_apne", {"fil": "ny"})
    # fasiten: ett dnt_tegn_flere-kall med $n. Svaret lagres i tests/ut/fasit_mcp.json (kopiert inn i api.md).
    fasit = json.loads((ROT / "tests" / "ref" / "fasit_hus.json").read_text(encoding="utf-8"))
    r = await s.call_tool("dnt_tegn_flere", {"steg": fasit})
    sv = J(r)
    sjekk("fasit: ni resultater uten advarsler", not r.is_error and len(sv["resultater"]) == 9 and all(sv["resultater"]) and sv["advarsler"] == [], sv)
    m = J(await s.call_tool("dnt_tegn_modell", {}))
    rf = J(await s.call_tool("dnt_tegn_js", {"kode": f"DNTTegn.roof('{sv['resultater'][7]}')"}))
    fo = J(await s.call_tool("dnt_tegn_js", {"kode": f"DNTTegn.foundation('{sv['resultater'][8]}')"}))
    o = J(await s.call_tool("dnt_tegn_oversikt", {}))
    dor = next(x for x in m["openings"] if x["kind"] == "door")
    sjekk("fasit: døra i sørveggen, hengsel L, slår inn", dor["wall"] == sv["resultater"][0] and dor["hand"] == "L" and dor["swing"] == 1
          and dor["door"]["style"] == "glass", dor)
    sjekk("fasit: saltak 30 grader med utstikk", rf["frame"]["L"] == 8250 and rf["frame"]["W"] == 5250 and abs(rf["frame"]["top"] - 4204.2) < 1, rf["frame"])
    sjekk("fasit: ringmur 800 under terreng", fo["bot"] == -1400 and fo["outer"] == [8250, 5250], fo)
    rom = o["levels"][0]["rooms"]
    sjekk("fasit: ett rom", len(rom) == 1 and rom[0]["m2"] > 36, rom)
    UT = ROT / "tests" / "ut"
    UT.mkdir(exist_ok=True)
    (UT / "fasit_mcp.json").write_text(json.dumps({"inn": {"steg": fasit}, "ut": sv, "tak": {k: rf[k] for k in ("frame", "ends", "area") if k in rf},
                                                    "ringmur": fo, "rom": rom, "dor": dor}, ensure_ascii=False, indent=1), encoding="utf-8")
    for v in ["plan", "sør", "3d"]:
        b = await s.call_tool("dnt_tegn_skjermbilde", {"visning": v})
        bilde = [c for c in b.content if getattr(c, "type", "") == "image"]
        if bilde:
            d = bilde[0].data
            (UT / f"fasit_{v}.png").write_bytes(base64.b64decode(d) if isinstance(d, str) else d)
    r = tekst(await s.call_tool("dnt_tegn_angre", {"antall": 1}))
    o = J(await s.call_tool("dnt_tegn_oversikt", {}))
    sjekk("fasit: ett angresteg tar bort hele huset", o["levels"][0]["walls"] == 0 and o["found"] == 0 and r.startswith("Angret 1"), r)
    r = tekst(await s.call_tool("dnt_tegn_angre", {"antall": 50}))
    sjekk("angre melder hvor mange steg som ble angret", "Det var ikke flere steg" in r, r)
    await s.call_tool("dnt_tegn_apne", {"fil": "ny"})

    # dnt_tegn_vegg: lukket ring med klokka snus
    r = J(await s.call_tool("dnt_tegn_vegg", {"punkter": [{"x": 0, "y": 0}, {"x": 0, "y": 4000}, {"x": 6000, "y": 4000}, {"x": 6000, "y": 0}], "lukket": True}))
    v = r["vegger"]
    sjekk("dnt_tegn_vegg snur en ring med klokka", r["snudd"] and len(v) == 4 and v[0]["a"] == {"x": 6000, "y": 0} and v[0]["b"] == {"x": 6000, "y": 4000}
          and r["advarsler"] and "snudd" in r["advarsler"][-1], r)
    sjekk("advarselen om at ringen er snudd, kommer én gang", sum("snudd" in a for a in r["advarsler"]) == 1, r["advarsler"])
    w = J(await s.call_tool("dnt_tegn_modell", {"utvalg": "walls"}))
    sjekk("veggene har typen og høyden fra standardverdiene", all(x["type"] == "yv" and x["height"] == 2400 and x["base"] == 0 for x in w), w[0])
    sor = next(x["id"] for x in v if x["a"]["y"] == 0 and x["b"]["y"] == 0)
    f = await s.call_tool("dnt_tegn_vegg", {"a": {"x": 0, "y": 9000}, "b": {"x": 1000, "y": 9000}, "type": "yttervegg"})
    sjekk("ukjent veggtype i dnt_tegn_vegg sier hva som er gyldig", f.is_error and "Gyldige: yv, lv, iv, gm, lg" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_vegg", {"a": {"x": 0, "y": 9000}})
    sjekk("dnt_tegn_vegg uten b gir feil", f.is_error and "a og b" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_vegg", {"a": {"x": "null", "y": 9000}, "b": {"x": 1000, "y": 9000}})
    sjekk("skjemafeil på norsk med argumentet", f.is_error and "a.x må være et tall" in tekst(f), tekst(f))

    # dnt_tegn_apning
    r = J(await s.call_tool("dnt_tegn_apning", {"wall": sor, "kind": "door", "offset": 1500, "hand": "R", "swing": -1, "door": {"style": "snipp"}, "hnd": "L"}))
    op = next(x for x in J(await s.call_tool("dnt_tegn_modell", {"utvalg": "openings"})) if x["id"] == r["id"])
    sjekk("dnt_tegn_apning lager dør med hand, swing og stil", op["hand"] == "R" and op["swing"] == -1 and op["door"]["style"] == "snipp" and op["sill"] == 0, op)
    sjekk("ukjent argument i et typet verktøy gir advarsel", any("hnd" in a and "Gyldige" in a for a in r["advarsler"]), r)
    # åpning uten dør (0.2.7, 9. desember 2026)
    r = J(await s.call_tool("dnt_tegn_apning", {"wall": sor, "kind": "door", "offset": 3000, "width": 1000, "door": {"style": "aapning"}}))
    op = next(x for x in J(await s.call_tool("dnt_tegn_modell", {"utvalg": "openings"})) if x["id"] == r["id"])
    sjekk("dnt_tegn_apning lager åpning uten dør med dørens høyde", op["kind"] == "door" and op["door"]["style"] == "aapning" and op["height"] == 2100
          and op["width"] == 1000 and not r["advarsler"], (op, r))
    f = await s.call_tool("dnt_tegn_apning", {"wall": sor, "kind": "door", "door": {"style": "aapen"}})
    sjekk("ukjent door.style gir feil med aapning blant de gyldige", f.is_error and "aapning" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_apning", {"wall": sor, "kind": "dør"})
    sjekk("ugyldig kind gir norsk feil med gyldige verdier", f.is_error and "kind må være 'window' eller 'door'" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_apning", {"wall": sor, "kind": "door", "win": {"sashes": 2}})
    sjekk("win på en dør avvises", f.is_error and "win gjelder bare vinduer" in tekst(f), tekst(f))
    r = J(await s.call_tool("dnt_tegn_apning", {"wall": sor, "offset": 4500, "win": {"op": "side", "sashes": 2}}))
    sjekk("vindu med to fag", bool(r["id"]) and not r["advarsler"], r)

    # dnt_tegn_tak med valm, dnt_tegn_fundament, dnt_tegn_dekke
    r = J(await s.call_tool("dnt_tegn_tak", {"pitch": 35, "over": {"eave": 600}, "mat": "torv", "ends": {"a": "valm"}}))
    rf = next(x for x in J(await s.call_tool("dnt_tegn_modell", {"utvalg": "roofs"})) if x["id"] == r["id"])
    sjekk("dnt_tegn_tak: valm, utstikk og tekking", rf["pitch"] == 35 and rf["over"]["eave"] == 600 and rf["over"]["g1"] == 300 and rf["mat"] == "torv"
          and rf.get("ends", {}).get("a") == "valm", rf)
    f = await s.call_tool("dnt_tegn_tak", {"pitch": 80})
    sjekk("takvinkel over 75 avvises i skjemaet", f.is_error and "pitch må være høyst 75" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_tak", {"kind": "shed", "ends": {"a": "valm"}})
    sjekk("valm på pulttak avvises av programmet", f.is_error and "Valm gjelder bare saltak" in tekst(f), tekst(f))
    r = J(await s.call_tool("dnt_tegn_fundament", {"kind": "piles", "round": True, "cc": 2000}))
    fu = J(await s.call_tool("dnt_tegn_modell", {"utvalg": "found"}))[0]
    sjekk("dnt_tegn_fundament: runde peler", fu["kind"] == "piles" and fu["round"] == 1 and fu["cc"] == 2000, fu)
    r = J(await s.call_tool("dnt_tegn_fundament", {"pts": [{"x": 8000, "y": 0}, {"x": 9000, "y": 0}], "kind": "stripe"}))
    sjekk("dnt_tegn_fundament på frihånd", bool(r["id"]), r)
    r = J(await s.call_tool("dnt_tegn_dekke", {"kind": "betong", "dir": 0, "thick": 200}))
    sl = J(await s.call_tool("dnt_tegn_modell", {"utvalg": "slabs"}))[0]
    sjekk("dnt_tegn_dekke: betong med retning 0", sl["kind"] == "betong" and sl["dir"] == 0 and sl["thick"] == 200, sl)
    f = await s.call_tool("dnt_tegn_dekke", {"edge": "midt"})
    sjekk("ugyldig edge gir norsk feil", f.is_error and "edge" in tekst(f) and "'inner'" in tekst(f), tekst(f))

    # dnt_tegn_trapp og dnt_tegn_utsparing (8. desember 2026): uten etasje over gir trappen feil, med etasje lages hullet
    f = await s.call_tool("dnt_tegn_trapp", {"x": 1000, "y": 2500})
    sjekk("trapp uten etasje over gir feil", f.is_error and "ingen etasje over" in tekst(f), tekst(f))
    await s.call_tool("dnt_tegn_kjor", {"kommando": "addLevel", "args": {"z": 2350}})
    await s.call_tool("dnt_tegn_js", {"kode": "DNTTegn.level(DNTTegn.levels()[0].id)"})
    r = J(await s.call_tool("dnt_tegn_trapp", {"x": 1000, "y": 2500, "ang": 0}))
    sjekk("dnt_tegn_trapp: 13 opptrinn og hull i dekket over", r["trapp"]["n"] == 13 and r["trapp"]["going"] == 260 and r["trapp"]["hole"] is not None
          and "13 opptrinn" in (r.get("melding") or ""), r)
    r = J(await s.call_tool("dnt_tegn_utsparing", {"x": 6000, "y": 2500, "w": 800, "d": 600, "purpose": "luke", "lvl": "2. etasje"}))
    sjekk("dnt_tegn_utsparing: loftsluke i dekket", r["utsparing"]["m2"] == 0.48 and len(r["utsparing"]["slabs"]) == 1, r)
    f = await s.call_tool("dnt_tegn_utsparing", {"w": 800})
    sjekk("utsparing uten plassering gir feil", f.is_error and "Gi x og y" in tekst(f), tekst(f))
    # trapp med repos (punkt 6 andre del): to løp og et repos, sving til høyre
    r = J(await s.call_tool("dnt_tegn_trapp", {"x": 3000, "y": 1000, "ang": 0, "kind": "L", "side": "R", "n1": 5}))
    t = r["trapp"]
    sjekk("dnt_tegn_trapp kind L: to løp og repos", t["kind"] == "L" and len(t["flights"]) == 2 and t["flights"][0]["n"] == 5
          and t["landing"]["kind"] == "repos" and t["side"] == "R", r)
    await s.call_tool("dnt_tegn_angre", {"antall": 4})

    # dnt_tegn_rom: rommet finnes (laget av seg selv), og endres
    r = J(await s.call_tool("dnt_tegn_rom", {"x": 3000, "y": 2000, "name": "Stue", "func": "Oppholdsrom"}))
    sjekk("dnt_tegn_rom navngir rommet som finnes", not r["laget"] and r["rom"]["name"] == "Stue" and r["rom"]["m2"] > 20, r)
    r2 = J(await s.call_tool("dnt_tegn_rom", {"id": r["id"], "nr": "1"}))
    sjekk("dnt_tegn_rom med id", r2["rom"]["nr"] == "1" and r2["rom"]["name"] == "Stue", r2)
    f = await s.call_tool("dnt_tegn_rom", {"x": 20000, "y": 20000, "name": "Ute"})
    sjekk("rom utenfor et lukket område gir feil", f.is_error and "lukket område" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_rom", {"name": "Stue"})
    sjekk("rom uten id og punkt gir feil", f.is_error and "id, eller x og y" in tekst(f), tekst(f))

    # dnt_tegn_romskille (0.2.9, 9. desember 2026): deler stua i to rom uten vegg, melding når linjen ikke når fram
    r = J(await s.call_tool("dnt_tegn_romskille", {"punkter": [{"x": 4000, "y": 125}, {"x": 4000, "y": 4875}]}))
    sjekk("dnt_tegn_romskille deler rommet i to", r["romskille"]["deler"] and len(r["romskille"]["rom"]) == 2 and not r.get("melding"), r)
    r2 = J(await s.call_tool("dnt_tegn_romskille", {"id": r["id"], "punkter": [{"x": 4000, "y": 125}, {"x": 4000, "y": 3000}]}))
    sjekk("dnt_tegn_romskille med id: kortere linje deler ikke, og gir melding", not r2["romskille"]["deler"]
          and "vegg til vegg" in (r2.get("melding") or ""), r2)
    f = await s.call_tool("dnt_tegn_romskille", {"punkter": [{"x": 0, "y": 0}]})
    sjekk("romskille med ett punkt gir feil", f.is_error and "minst 2 punkter" in tekst(f), tekst(f))
    await s.call_tool("dnt_tegn_angre", {"antall": 2})

    # dnt_tegn_mobel (0.2.10, 9. desember 2026): bibliotek inntil vegg, eget møbel (fri form, rund), endring, z og feil
    sor = J(await s.call_tool("dnt_tegn_js", {"kode": "DNTTegn.model().walls.find(w=>w.a.y===0&&w.b.y===0&&w.b.x>w.a.x).id"}))
    r = J(await s.call_tool("dnt_tegn_mobel", {"type": "skap", "wall": sor, "offset": 2000}))
    m1 = r["mobel"]
    sjekk("dnt_tegn_mobel: skap inntil sørveggen, 2000 fra a, baksiden mot veggen", m1["wall"] and m1["wall"]["id"] == sor and m1["wall"]["offset"] == 2000
          and m1["wall"]["side"] == 1 and abs(m1["ang"] - 180) < 0.1 and m1["y"] == 125 + 300 and not r.get("advarsler"), r)
    r = J(await s.call_tool("dnt_tegn_mobel", {"shape": "poly", "name": "Hjørnesofa", "color": "#336699", "h": 850,
                                               "pts": [{"x": 5000, "y": 1000}, {"x": 7000, "y": 1000}, {"x": 7000, "y": 2000}, {"x": 6000, "y": 3000}]}))
    sjekk("dnt_tegn_mobel: eget møbel med fri form, navn og farge", r["mobel"]["shape"] == "poly" and r["mobel"]["name"] == "Hjørnesofa"
          and r["mobel"]["hjorner"] and len(r["mobel"]["pts"]) == 4 and r["mobel"]["label"], r)
    r2 = J(await s.call_tool("dnt_tegn_mobel", {"id": r["id"], "z": 300, "label": False}))
    sjekk("dnt_tegn_mobel med id endrer z og navnet i planen", r2["mobel"]["z"] == 300 and r2["mobel"]["label"] is False, r2)
    r3 = J(await s.call_tool("dnt_tegn_mobel", {"shape": "oval", "dia": 900, "x": 3000, "y": 2500, "name": "Rundt bord"}))
    sjekk("dnt_tegn_mobel: rundt bord", r3["mobel"]["w"] == 900 and r3["mobel"]["d"] == 900 and r3["mobel"]["shape"] == "oval", r3)
    f = await s.call_tool("dnt_tegn_mobel", {"x": 1, "y": 1})
    sjekk("dnt_tegn_mobel uten type eller form gir feil", f.is_error and "Gi type" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_mobel", {"type": "wc", "x": 1, "y": 1, "color": "rød"})
    sjekk("dnt_tegn_mobel med ugyldig farge gir skjemafeil", f.is_error and "color" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_mobel", {"shape": "poly", "pts": [{"x": 0, "y": 0}, {"x": 1000, "y": 0}]})
    sjekk("dnt_tegn_mobel: fri form med to hjørner gir feil", f.is_error and "minst 3" in tekst(f), tekst(f))
    await s.call_tool("dnt_tegn_angre", {"antall": 4})

    # $n i dnt_tegn_flere, også inne i lister, og feil når det viser feil
    f0 = J(await s.call_tool("dnt_tegn_oversikt", {}))["levels"][0]["walls"]
    r = J(await s.call_tool("dnt_tegn_flere", {"steg": [
        {"cmd": "addWall", "args": {"a": {"x": 20000, "y": 0}, "b": {"x": 23000, "y": 0}, "type": "lg"}},
        {"cmd": "addWall", "args": {"a": {"x": 23000, "y": 0}, "b": {"x": 23000, "y": 2000}, "type": "lg"}},
        {"cmd": "updateWall", "args": {"id": "$2", "height": 1200}},
        {"cmd": "delete", "args": {"ids": ["$1", "$2"]}}]}))
    f1 = J(await s.call_tool("dnt_tegn_oversikt", {}))["levels"][0]["walls"]
    sjekk("$n i et objekt og i en liste", r["resultater"][2] is None and f1 == f0, (r, f0, f1))
    f = await s.call_tool("dnt_tegn_flere", {"steg": [{"cmd": "addOpening", "args": {"wall": "$1"}}]})
    sjekk("$1 i første steg gir feil", f.is_error and "Steg 1 (addOpening)" in tekst(f) and "første steget" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_kjor", {"kommando": "addOpening", "args": {"wall": "$1"}})
    sjekk("$1 i dnt_tegn_kjor gir feil", f.is_error and "bare i DNTTegn.batch" in tekst(f), tekst(f))
    r = J(await s.call_tool("dnt_tegn_kjor", {"kommando": "addText", "args": {"x": 0, "y": 0, "tekst": "Hei"}}))
    sjekk("ukjent argument i dnt_tegn_kjor gir advarsel fra programmet", any("tekst" in a for a in r["advarsler"]), r)

    # yttervegger med klokka gir advarsel, og døra i dem
    r = J(await s.call_tool("dnt_tegn_flere", {"steg": [
        {"cmd": "addWall", "args": {"a": {"x": 0, "y": 20000}, "b": {"x": 0, "y": 24000}}},
        {"cmd": "addWall", "args": {"a": {"x": 0, "y": 24000}, "b": {"x": 5000, "y": 24000}}},
        {"cmd": "addWall", "args": {"a": {"x": 5000, "y": 24000}, "b": {"x": 5000, "y": 20000}}},
        {"cmd": "addWall", "args": {"a": {"x": 5000, "y": 20000}, "b": {"x": 0, "y": 20000}}},
        {"cmd": "addOpening", "args": {"wall": "$4", "kind": "door"}}]}))
    sjekk("vegger med klokka og dør i dem gir advarsler", any("med klokka" in a for a in r["advarsler"]) and any("Døra" in a for a in r["advarsler"]), r)


async def kontrollfunn(s):
    """Kontrollfunnene 8. desember 2026 (kveld)."""
    J = lambda r: json.loads(tekst(r))
    await s.call_tool("dnt_tegn_apne", {"fil": "ny"})
    # gamle kall til dnt_tegn_flere: "kommando" i stedet for "cmd", og args null
    r = await s.call_tool("dnt_tegn_flere", {"steg": [{"kommando": "addWall", "args": {"a": {"x": 0, "y": 0}, "b": {"x": 4000, "y": 0}}},
                                                      {"cmd": "setSite", "args": None, "kommentar": "tom"}]})
    sv = J(r) if not r.is_error else {}
    sjekk("kommando i stedet for cmd og args null godtas i dnt_tegn_flere", not r.is_error and sv["resultater"][0], tekst(r))
    sjekk("ukjent nøkkel i et steg gir advarsel", any("Steg 2" in a and "kommentar" in a for a in sv.get("advarsler", [])), sv)
    # ukjente nøkler inne i objekter gir feil med de gyldige
    await s.call_tool("dnt_tegn_vegg", {"punkter": [{"x": 0, "y": 0}, {"x": 8000, "y": 0}, {"x": 8000, "y": 5000}, {"x": 0, "y": 5000}], "lukket": True})
    f = await s.call_tool("dnt_tegn_tak", {"over": {"eaves": 900}})
    sjekk("over.eaves gir feil med de gyldige", f.is_error and "over.eaves er ukjent" in tekst(f) and "eave, g1, g2" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_vegg", {"a": {"x": 0, "y": 0, "z": 5}, "b": {"x": 1, "y": 0}})
    sjekk("punkt med z gir feil", f.is_error and "a.z er ukjent" in tekst(f), tekst(f))
    # union-feil uten interne navn
    f = await s.call_tool("dnt_tegn_tak", {"ridge": "langs"})
    sjekk("ridge som feil tekst gir én lesbar feil", f.is_error and "ridge må være 'long' eller 'short', eller et objekt" in tekst(f)
          and "literal" not in tekst(f) and "Monelinje" not in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_dekke", {"dir": "nord"})
    sjekk("dir som feil tekst gir én lesbar feil", f.is_error and "dir må være et tall, eller 'auto'" in tekst(f) and "float" not in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_tak", {"ridge": {"a": {"x": 0, "y": 0}}})
    sjekk("mønelinje uten b sier at b mangler", f.is_error and "ridge.b mangler" in tekst(f) and "'long'" not in tekst(f), tekst(f))
    # ukjent etasje gir feil
    f = await s.call_tool("dnt_tegn_vegg", {"a": {"x": 0, "y": 0}, "b": {"x": 4000, "y": 0}, "lvl": "2. etasje"})
    sjekk("ukjent lvl gir feil", f.is_error and "Fant ikke etasje 2. etasje" in tekst(f), tekst(f))
    # duplikat fundament gir advarsel
    J(await s.call_tool("dnt_tegn_fundament", {}))
    r = J(await s.call_tool("dnt_tegn_fundament", {}))
    sjekk("fundament nummer to gir advarsel", any("alt har samme type fundament" in a for a in r["advarsler"]), r)
    o = J(await s.call_tool("dnt_tegn_oversikt", {}))
    sjekk("oversikt: box er ytterflaten og senter senterlinjene", o["box"] == {"x0": -125, "y0": -125, "x1": 8125, "y1": 5125}
          and o["senter"]["x1"] == 8000, (o["box"], o.get("senter")))
    # skjermbilde av planen etter 3d: siden står øverst
    await s.call_tool("dnt_tegn_skjermbilde", {"visning": "3d"})
    await s.call_tool("dnt_tegn_skjermbilde", {"visning": "plan"})
    y = J(await s.call_tool("dnt_tegn_js", {"kode": "scrollY"}))
    sjekk("plan etter 3d: siden står øverst", y == 0, y)
    # angre forbi en åpning sier at tegningen er byttet
    await s.call_tool("dnt_tegn_kjor", {"kommando": "setName", "args": {"name": "Hytta"}})
    await s.call_tool("dnt_tegn_apne", {"fil": "ny"})
    await s.call_tool("dnt_tegn_vegg", {"a": {"x": 0, "y": 0}, "b": {"x": 4000, "y": 0}})
    r = tekst(await s.call_tool("dnt_tegn_angre", {"antall": 2}))
    sjekk("angre forbi en åpning sier at en annen tegning er åpen", "Angret 2 steg" in r and "OBS: steg 2" in r and "Hytta" in r, r)
    r = tekst(await s.call_tool("dnt_tegn_angre", {"antall": 1, "gjor_om": True}))
    sjekk("gjør om av en åpning sier det også", "gjorde om at en tegning ble åpnet" in r, r)


async def ulagret(s, tmp):
    """ulagret i oversikten, varsel i dnt_tegn_apne og navn ved lagring (0.2.5, 9. desember 2026, fra testen med en ny økt)."""
    J = lambda r: json.loads(tekst(r))
    await s.call_tool("dnt_tegn_apne", {"fil": "ny"})
    sjekk("ulagret: ny tegning er ikke ulagret", J(await s.call_tool("dnt_tegn_oversikt", {}))["ulagret"] is False)
    await s.call_tool("dnt_tegn_vegg", {"a": {"x": 0, "y": 0}, "b": {"x": 3000, "y": 0}})
    sjekk("ulagret: en vegg gjør tegningen ulagret", J(await s.call_tool("dnt_tegn_oversikt", {}))["ulagret"] is True)
    r = tekst(await s.call_tool("dnt_tegn_lagre", {"fil": "Hytte A"}))
    o = J(await s.call_tool("dnt_tegn_oversikt", {}))
    sjekk("lagre gir navn fra filnavnet når tegningen heter Nytt prosjekt", o["name"] == "Hytte A" and "Hytte A" in r, (o["name"], r))
    sjekk("lagre: ikke ulagret etterpå", o["ulagret"] is False, o)
    fil = json.loads((tmp / "filer" / "Hytte A.dnt.json").read_text(encoding="utf-8"))
    sjekk("lagre: navnet er med i filen", fil["name"] == "Hytte A", fil["name"])
    await s.call_tool("dnt_tegn_kjor", {"kommando": "setName", "args": {"name": "Seterbu"}})
    r = tekst(await s.call_tool("dnt_tegn_lagre", {"fil": "annet"}))
    sjekk("lagre beholder et navn som er satt", J(await s.call_tool("dnt_tegn_oversikt", {}))["name"] == "Seterbu" and "navnet" not in r, r)
    r = tekst(await s.call_tool("dnt_tegn_apne", {"fil": "ny"}))
    sjekk("apne uten ulagrede endringer gir ingen OBS", "OBS" not in r, r)
    await s.call_tool("dnt_tegn_vegg", {"a": {"x": 0, "y": 0}, "b": {"x": 2500, "y": 0}})
    r = tekst(await s.call_tool("dnt_tegn_apne", {"fil": "eksempel"}))
    sjekk("apne sier fra om ulagret tegning", "OBS" in r and "ikke lagret" in r, r)
    await s.call_tool("dnt_tegn_angre", {"antall": 1})
    w = J(await s.call_tool("dnt_tegn_modell", {"utvalg": "walls"}))
    sjekk("angre henter den ulagrede tegningen tilbake", len(w) == 1 and w[0]["b"]["x"] == 2500, w)
    await s.call_tool("dnt_tegn_apne", {"fil": "Hytte A"})
    sjekk("ulagret: en tegning som er åpnet fra fil, er ikke ulagret", J(await s.call_tool("dnt_tegn_oversikt", {}))["ulagret"] is False)


async def veggtype(s, verktoy, ins):
    """dnt_tegn_veggtype: lage, kopiere, endre og slette egne veggtyper (0.2.6, 9. desember 2026, JLo fant ikke funksjonen)."""
    J = lambda r: json.loads(tekst(r))
    sk = verktoy["dnt_tegn_veggtype"].input_schema
    sjekk("veggtype: skjema med key påkrevd og kledning som enum", sk.get("required") == ["key"] and "staaende" in json.dumps(sk["properties"]["clad"])
          and "boolean" in json.dumps(sk["properties"]["slett"]), sk.get("required"))
    sjekk("veggtype: nevnt i instruksjonene", "dnt_tegn_veggtype" in ins)
    await s.call_tool("dnt_tegn_apne", {"fil": "ny"})
    r = await s.call_tool("dnt_tegn_veggtype", {"key": "bod48", "name": "Bodvegg 48x98", "kopi_av": "yv", "t": 148})
    v = J(r)
    sjekk("veggtype: ny type som kopi av yv med egen tykkelse", not r.is_error and v["type"]["t"] == 148 and v["type"]["ext"] is True
          and v["type"]["clad"] == "liggende" and v["type"]["c"] and v["typer"]["bod48"] == "Bodvegg 48x98 (148 mm)" and v["advarsler"] == [], v)
    await s.call_tool("dnt_tegn_vegg", {"punkter": [{"x": 0, "y": 0}, {"x": 3000, "y": 0}, {"x": 3000, "y": 2000}, {"x": 0, "y": 2000}], "lukket": True, "type": "bod48"})
    v = J(await s.call_tool("dnt_tegn_veggtype", {"key": "bod48", "clad": "staaende", "cladW": 180, "c": "#8A6D4B"}))
    sjekk("veggtype: endring av kledning og farge, fire vegger bruker den", v["type"]["clad"] == "staaende" and v["type"]["cladW"] == 180
          and v["type"]["c"] == "#8a6d4b" and v["vegger"] == 4 and v["type"]["name"] == "Bodvegg 48x98", v)
    v = J(await s.call_tool("dnt_tegn_veggtype", {"key": "gjerde2", "name": "Gjerde", "skjerm": True, "t": 60}))
    sjekk("veggtype: ny levegg uten kopi", v["type"]["skjerm"] is True and v["type"]["ext"] is False and v["type"]["t"] == 60, v)
    f = await s.call_tool("dnt_tegn_veggtype", {"key": "ny3"})
    sjekk("veggtype: ny type uten navn gir feil", f.is_error and "trenger et navn" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_veggtype", {"key": "bod 48", "name": "x"})
    sjekk("veggtype: ugyldig nøkkel gir norsk skjemafeil", f.is_error and "key må bestå av bokstaver" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_veggtype", {"key": "bod48", "c": "brun"})
    sjekk("veggtype: ugyldig farge gir norsk skjemafeil", f.is_error and "#rrggbb" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_veggtype", {"key": "x1", "name": "X", "ext": True, "skjerm": True})
    sjekk("veggtype: ext og skjerm samtidig avvises", f.is_error and "skjerm" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_veggtype", {"key": "x2", "name": "X", "kopi_av": "finnes-ikke"})
    sjekk("veggtype: ukjent kopi_av gir feil med gyldige", f.is_error and "Gyldige" in tekst(f) and "yv" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_veggtype", {"key": "bod48", "slett": True})
    sjekk("veggtype: sletting avvises når vegger bruker typen", f.is_error and "brukes av 4 vegger" in tekst(f), tekst(f))
    v = J(await s.call_tool("dnt_tegn_veggtype", {"key": "gjerde2", "slett": True}))
    sjekk("veggtype: sletting av ubrukt type", v["type"] is None and "gjerde2" not in v["typer"], v)
    o = J(await s.call_tool("dnt_tegn_oversikt", {}))
    sjekk("veggtype: oversikten viser den egne typen", "bod48" in o["types"] and "gjerde2" not in o["types"], o["types"])
    r = tekst(await s.call_tool("dnt_tegn_angre", {"antall": 1}))
    o = J(await s.call_tool("dnt_tegn_oversikt", {}))
    sjekk("veggtype: angre henter den slettede typen tilbake", "gjerde2" in o["types"], r)
    h = tekst(await s.call_tool("dnt_tegn_hjelp", {}))
    sjekk("veggtype: hjelpen nevner verktøyet", "dnt_tegn_veggtype" in h)
    # funn fra kontrollen 9. desember 2026
    for k in ["__proto__", "toString", "constructor"]:
        f = await s.call_tool("dnt_tegn_veggtype", {"key": k, "name": "X", "t": 77})
        sjekk(f"veggtype: nøkkelen {k} avvises", f.is_error and "reservert" in tekst(f), tekst(f))
    sjekk("veggtype: Object.prototype er urørt", J(await s.call_tool("dnt_tegn_js", {"kode": "({}).t===undefined&&({}).name===undefined"})) is True)
    f = await s.call_tool("dnt_tegn_veggtype", {"key": "x5", "name": "X5", "kopi_av": "hasOwnProperty"})
    sjekk("veggtype: kopi_av hasOwnProperty gir feil", f.is_error and "Ukjent veggtype i kopi_av" in tekst(f), tekst(f))
    f = await s.call_tool("dnt_tegn_vegg", {"a": {"x": 0, "y": 0}, "b": {"x": 1000, "y": 0}, "type": "toString"})
    sjekk("veggtype: dnt_tegn_vegg med type toString avvises", f.is_error and "Ukjent veggtype toString" in tekst(f), tekst(f))
    await s.call_tool("dnt_tegn_apne", {"fil": "ny"})
    await s.call_tool("dnt_tegn_veggtype", {"key": "bod48", "name": "Bodvegg", "kopi_av": "yv", "t": 148})
    sjekk("veggtype: en egen type i en tom tegning gir ulagret", J(await s.call_tool("dnt_tegn_oversikt", {}))["ulagret"] is True)
    r = tekst(await s.call_tool("dnt_tegn_apne", {"fil": "ny"}))
    sjekk("veggtype: dnt_tegn_apne sier fra når egne typer forkastes", "OBS" in r, r)
    v = J(await s.call_tool("dnt_tegn_veggtype", {"key": "yv", "slett": True}))
    sjekk("veggtype: sletting av yv gir advarsel om type i dnt_tegn_vegg", any("dnt_tegn_vegg" in x for x in v["advarsler"]), v["advarsler"])
    await s.call_tool("dnt_tegn_apne", {"fil": "ny"})


async def main():
    tmp = Path(tempfile.mkdtemp(prefix="dnttegn-mcp-"))
    env = {**os.environ, "DNT_TEGN_URL": str(ROT / "index.html"), "DNT_TEGN_SKJULT": "1",
           "DNT_TEGN_MAPPE": str(tmp / "filer"), "DNT_TEGN_PROFIL": str(tmp / "profil")}
    par = StdioServerParameters(command=sys.executable, args=["-m", "dnt_tegn_mcp.server"], env=env)
    async with stdio_client(par) as (r, w), ClientSession(r, w) as s:
        init = await s.initialize()
        verktoy = {t.name: t for t in (await s.list_tools()).tools}
        navn = set(verktoy)
        sjekk("verktøyene finnes", {"dnt_tegn_kjor", "dnt_tegn_flere", "dnt_tegn_skjermbilde", "dnt_tegn_eksporter", "dnt_tegn_vegg",
                                     "dnt_tegn_apning", "dnt_tegn_tak", "dnt_tegn_fundament", "dnt_tegn_dekke", "dnt_tegn_rom",
                                     "dnt_tegn_trapp", "dnt_tegn_utsparing", "dnt_tegn_veggtype", "dnt_tegn_romskille", "dnt_tegn_mobel"} <= navn, navn)
        ins = init.instructions or ""
        sjekk("instruksjoner under 40 linjer med regelen om mot klokka", 10 < len(ins.splitlines()) < 40 and "MOT klokka" in ins
              and "$n" in ins and "dnt_tegn_js" in ins, len(ins.splitlines()))
        sjekk("versjon 0.2.17", init.server_info.version == "0.2.17", init.server_info)
        sjekk("ingen tankestrek i instruksjoner og beskrivelser", not any(c in ins + "".join(t.description or "" for t in verktoy.values()) for c in "\u2013\u2014"))
        enum = verktoy["dnt_tegn_kjor"].input_schema["properties"]["kommando"]
        enum = enum.get("enum") or next((x.get("enum") for x in enum.get("anyOf", []) if x.get("enum")), None)
        sjekk("kommando i dnt_tegn_kjor er enum", bool(enum) and "addWall" in enum, verktoy["dnt_tegn_kjor"].input_schema)
        fl = json.dumps(verktoy["dnt_tegn_flere"].input_schema)
        sjekk("steg i dnt_tegn_flere har skjema med cmd som enum", '"cmd"' in fl and '"addRoof"' in fl and "$n" in fl)
        ap = verktoy["dnt_tegn_apning"].input_schema["properties"]
        sjekk("dnt_tegn_apning har typede hand, swing og offset med fortegn", "enum" in json.dumps(ap["hand"]) and "slår inn" in json.dumps(ap["swing"], ensure_ascii=False)
              and "MIDTEN" in json.dumps(ap["offset"], ensure_ascii=False), ap["swing"])
        sjekk("dnt_tegn_apning: door.style har aapning (åpning uten dør)", '"aapning"' in json.dumps(verktoy["dnt_tegn_apning"].input_schema), ap["door"])
        fu = verktoy["dnt_tegn_fundament"].input_schema["properties"]
        sjekk("round er ekte boolean", "boolean" in json.dumps(fu["round"]), fu["round"])
        sjekk("dnt_tegn_apne advarer om at tegningen forkastes", "forkastes" in (verktoy["dnt_tegn_apne"].description or ""))
        sjekk("dnt_tegn_js lister lesefunksjonene og advarer", all(w in (verktoy["dnt_tegn_js"].description or "") for w in ["roomAt", "sheets()", "endre aldri"]))

        h = tekst(await s.call_tool("dnt_tegn_hjelp", {}))
        sjekk("hjelp har kommandoene", "addWall" in h and "addRoof" in h)

        await s.call_tool("dnt_tegn_apne", {"fil": "ny"})
        kom = json.loads(tekst(await s.call_tool("dnt_tegn_js", {"kode": "DNTTegn.commands"})))
        sjekk("enum er lik kommandoene i programmet", sorted(kom) == sorted(enum), set(kom) ^ set(enum))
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
        f = await s.call_tool("dnt_tegn_flere", {"steg": [steg[0], {"cmd": "addOpening", "args": {"wall": "finnes-ikke"}}]})
        o2 = json.loads(tekst(await s.call_tool("dnt_tegn_oversikt", {})))
        sjekk("feil i flere endrer ingenting", f.is_error and "Steg 2" in tekst(f) and o2["levels"][0]["walls"] == 4, tekst(f))

        f = await s.call_tool("dnt_tegn_flere", {"steg": [steg[0], {"cmd": "tull"}]})
        sjekk("ukjent kommando i steg 2 gir norsk feil med gyldige", f.is_error and "steg 2.cmd" in tekst(f) and "addWall" in tekst(f), tekst(f)[:200])
        f = await s.call_tool("dnt_tegn_kjor", {"kommando": "tull", "args": {}})
        sjekk("ukjent kommando i dnt_tegn_kjor gir norsk feil", f.is_error and "kommando må være" in tekst(f), tekst(f)[:120])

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
        # fra 2D-tegningen, der 3D er skjult (0.2.15)
        await s.call_tool("dnt_tegn_js", {"kode": "DNTTegn.mainView('d2')"})
        b = await s.call_tool("dnt_tegn_skjermbilde", {"visning": "nord"})
        bilde = [c for c in b.content if getattr(c, "type", "") == "image"]
        sjekk("skjermbilde nord fra 2D-tegningen", bilde and len(bilde[0].data) > 2000, tekst(b))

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
        f = await s.call_tool("dnt_tegn_etasje", {"id": "2. etasje"})
        sjekk("ukjent etasje gir feil", f.is_error and "Fant ikke etasje" in tekst(f), tekst(f))
        e = json.loads(tekst(await s.call_tool("dnt_tegn_etasje", {"id": "1. etasje"})))
        sjekk("etasje med navn", e["vises"] == "L1", e)
        # kjeller (0.2.8, 9. desember 2026): ny etasje under, vises etterpå, fundamentet flyttes ned
        e = json.loads(tekst(await s.call_tool("dnt_tegn_etasje", {"ny": "under"})))
        sjekk("etasje: ny under lager kjelleren og viser den", e["etasjer"][0]["name"] == "Kjeller" and e["etasjer"][0]["z"] < 0
              and e["vises"] == e["etasjer"][0]["id"] and "Fundamentet er flyttet ned" in (e["melding"] or ""), e)
        o = json.loads(tekst(await s.call_tool("dnt_tegn_oversikt", {})))
        sjekk("etasje: kjelleren har rom 001", [r["nr"] for r in o["levels"][0]["rooms"]] == ["001"], o["levels"][0])
        f = await s.call_tool("dnt_tegn_etasje", {"z": -3000})
        sjekk("etasje: z uten ny gir feil", f.is_error and "sammen med ny" in tekst(f), tekst(f))
        await s.call_tool("dnt_tegn_angre", {"antall": 1})
        e = json.loads(tekst(await s.call_tool("dnt_tegn_etasje", {"id": "1. etasje"})))
        sjekk("etasje: angre tar bort kjelleren", len(e["etasjer"]) == 1, e)
        (tmp / "filer" / "pakke.json").write_text('{"name": "x"}', encoding="utf-8")
        f = await s.call_tool("dnt_tegn_apne", {"fil": "pakke.json"})
        sjekk("dnt_tegn_apne avviser JSON som ikke er en tegning", f.is_error and "ikke en DNT Tegn-tegning" in tekst(f), tekst(f))
        j = json.loads(tekst(await s.call_tool("dnt_tegn_js", {"kode": "DNTTegn.levels().map(l=>{return l.id})"})))
        sjekk("js uttrykk med return i en pilfunksjon", j == ["L1"], j)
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

        await typede(s, tmp)
        await kontrollfunn(s)
        await ulagret(s, tmp)
        await veggtype(s, verktoy, ins)
        # det siste som tegnes, skal være med i neste økt selv om klienten lukkes med en gang
        await s.call_tool("dnt_tegn_apne", {"fil": "ny"})
        await s.call_tool("dnt_tegn_vegg", {"a": {"x": 0, "y": 0}, "b": {"x": 4321, "y": 0}})

    # ny økt med samme profil og et smalt vindu (panelet under planen)
    env2 = {**env, "DNT_TEGN_VINDU": "774x464"}
    par = StdioServerParameters(command=sys.executable, args=["-m", "dnt_tegn_mcp.server"], env=env2)
    async with stdio_client(par) as (r, w), ClientSession(r, w) as s:
        await s.initialize()
        w = json.loads(tekst(await s.call_tool("dnt_tegn_modell", {"utvalg": "walls"})))
        sjekk("veggen fra forrige økt er tatt vare på (lukket like etter)", len(w) == 1 and w[0]["b"]["x"] == 4321, w)
        await s.call_tool("dnt_tegn_flere", {"steg": json.loads((ROT / "tests" / "ref" / "fasit_hus.json").read_text(encoding="utf-8"))})
        for v in ["3d", "plan", "fundament"]:
            b = await s.call_tool("dnt_tegn_skjermbilde", {"visning": v})
        import base64, struct
        d = [c for c in b.content if getattr(c, "type", "") == "image"][0].data
        d = base64.b64decode(d) if isinstance(d, str) else d
        bw, bh = struct.unpack(">II", d[16:24])
        info = json.loads(tekst(await s.call_tool("dnt_tegn_js", {"kode": "const r=document.querySelector('#planWrap').getBoundingClientRect();return{y:scrollY,w:innerWidth,h:Math.round(r.height),top:Math.round(r.top)}"})))
        sjekk("smalt vindu: skjermbilde av fundament etter 3d er tegneflaten, ikke 3D (siden rullet til toppen)", info["y"] == 0 and abs(bh - info["h"]) <= 2 and abs(bw - info["w"]) <= 2, (bw, bh, info))

    print(f"\n{ok} OK, {fail} FAIL")
    sys.exit(1 if fail else 0)


asyncio.run(main())
