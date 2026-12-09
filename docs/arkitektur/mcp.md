# MCP-serveren, skill-forsøket og innspillknappen

## MCP-serveren (`mcp/`)

- Python, `mcp` 2.x `MCPServer`, Playwright med Edge. Åpner DNT Tegn i et eget vindu og gir verktøyene `dnt_tegn_*`: kjor, flere, vegg, apning, tak, fundament, dekke, rom, romskille, mobel, trapp, utsparing, veggtype, etasje, oversikt, modell, angre, skjermbilde, apne, lagre, eksporter, hjelp, js. Kjører lokalt hos hver bruker, ingen hosting. Versjonen står i `mcp/pyproject.toml`.
- Instruksjonene i initialize: `INSTRUKSJONER` i `server.py`, under 40 linjer, med fast regel om yttervegger mot klokka.
- `kommando` er en enum (`KOMMANDOER`, lages fra `args.json`, testen sjekker at den er lik `DNTTegn.commands`). Typede verktøy med standardverdier og fortegn i skjemaet (pydantic), `steg` med skjema. Beskrivelsene, de gyldige verdiene og standardverdiene hentes fra `mcp/dnt_tegn_mcp/args.json` (laget av `tools/lag_api.py` fra `src/argumenter.json`) med `besk`, `gyldige` og `std` (0.2.11, 9. desember 2026). Det verktøyene har i tillegg (`punkter`, `lukket`, `kopi_av`, `slett`, `ny`, `id`), og grensene (`gt`, `ge`, `le`, mønstre), står i `server.py`. `uv run --with ./mcp` bygger pakken på nytt bare når `pyproject.toml` endres, så øk versjonen når `server.py` eller `args.json` endres. `Server.call_tool` gir norske skjemafeil (`norsk_feil`, nummer i lister fra 1, også for mønstre, `MONSTRE`, og unioner slås sammen uten interne navn) og advarsel om ukjente argumenter (`EKSTRA`).
- Objekter i argumentene (`Obj`: punkter, `over`, `win`, `door`, `ends`, `ridge`) avviser ukjente nøkler. `Steg` godtar `kommando` og `args:null` og gir advarsel om andre nøkler.
- Svarene har `melding` og `advarsler` (`DNTTegn.last()`).
- Serveren gjør ingen endringer mens `busy()` gir noe (flytting, draging, veggkjede, frihånd, mål, arket, tekstvindu), og laster siden på nytt når `DNTTegn` mangler.
- Den lagrer utkastet med en gang etter hver endring (`DNTTegn.saveDraft`) og lukker nettleseren pent når klienten lukker den (`levetid`, `NB.lukk`), så det siste ikke går tapt.
- Uten vindu har siden fast størrelse (`DNT_TEGN_VINDU`, standard 1400x900). Skjermbilde av plan, fundament, dekker og tak ruller til toppen og klipper til `#planWrap` uten panelet og hjelpelinja.
- `dnt_tegn_angre` sier fra når et steg byttet tegning (`DNTTegn.switched()`). `dnt_tegn_apne` sier fra med OBS når en ulagret tegning forkastes (`ulagret` i `summary`), og `dnt_tegn_lagre` gir tegningen navnet fra filnavnet når den heter «Nytt prosjekt».
- `dnt_tegn_veggtype`: setType og deleteType, med `kopi_av` og `slett`. `dnt_tegn_etasje` lager etasjer med `ny` (over eller under, kjeller) og argumentene til `addLevel`, og viser den nye etasjen.
- Bruksanvisningen for Claude: `mcp/dnt_tegn_mcp/api.md`. Argumentlista der lages fra `src/argumenter.json` (`python build.py`), utdypingen under «Mer om kommandoene» skrives for hånd. Testplan for en ny Claude-økt: `mcp/testplan.md`.
- Installering: `mcp/installer.ps1` (Fil → Koble Claude til DNT Tegn viser kommandoen `irm …/installer.ps1 | iex`, `showText` med eget kopieringsinnhold): `uv tool install --force`, legger `dnt-tegn` inn i `claude_desktop_config.json` (også Microsoft Store-varianten) med sikkerhetskopi, og i Claude Code. `DNT_TEGN_KILDE` peker skriptet til en lokal mappe (test).
- Test: `tests/test_mcp.py`, kjøres av `tests/kjor.py` med `uv run --with ./mcp`.
- Regel: nye elementer får ikke nødvendigvis eget typet verktøy (de kan kjøres med `dnt_tegn_kjor`), se regelen for nye funksjoner i CLAUDE.md.

## Skill-forsøket (`skill/`)

DNT Tegn som skill i sandkassen til claude.ai (uten MCP-server, også fra mobil). `skill/dnt-tegn/scripts/tegn.py` (`sjekk`, `kjor`) kjører programmet skjult i Chromium med index.html (bibliotekene er bakt inn), og `python tools/lag_skill.py` lager `tests/ut/dnt-tegn.zip`. Virker lokalt, ikke testet i claude.ai ennå, se `skill/README.md`.

## Innspillknappen (`src/075_innspill.js`)

- Knappen Innspill (`#bFeedback`) og skjemaet `#fbDlg`. Sender `{type, tekst, navn, kontekst, tegning}` med `fetch` til tabellen `dnt_tegn_innspill` i Supabase-prosjektet Dntoo-verktoy (les innspillene i SQL Editor der) (`FEEDBACK.url`, `FEEDBACK.key` = publishable-nøkkelen, `Prefer: return=minimal`).
- Tabellen og RLS (anon kan bare sette inn, vedlegg under 300 kB, tak på 30 innspill i timen og 200 i døgnet med triggeren `private.dnt_tegn_innspill_tak`) står i `docs/supabase-innspill.sql`.
- Vedlagt tegning er `clone(M)`, uten DXF-underlaget. Uten url og nøkkel vises teksten for kopiering. Konteksten har ingen e-post, IP eller lokal filsti (`adresse` er «lokal fil» utenfor http). Navnet huskes i localStorage `dnttegn.navn`. `dlgOpen()` tar med skjemaet, så hurtigtastene står i ro.
- Test: `tests/test_innspill.py`.
