# DNT Tegn, kontekst for Claude Code

## Formål

Lisensfritt tegneprogram for bygningselementer i DNT Oslo og Omegn. Eier: JLo (bygningsansvarlig, driftsansvarlig selvbetjente hytter). Brukes internt. Kun bygningselementer, ikke tekniske fag (VVS, elektro).
- Interaktivt planverktøy med SketchUp-lik bruk (hurtigtaster, snapping, Flytt/Roter med basispunkt, skrevne tall), der Claude kan gjøre de samme operasjonene gjennom kommando-API-et og MCP-serveren.
- Egen enkel parametrisk datamodell er sannheten. IFC4 er format ut (og senere inn), ikke intern modell.
- Data lagres lokalt som `.dnt.json` (gjerne i OneDrive/SharePoint-mappe). Ingen server.
- Sluttprodukter: 2D-tegninger til byggesøknad (plan, snitt, fasader 1:100, PDF og DXF) og IFC til rådgivere og FDV.

## Bygg og kjør

```
python build.py          # slår sammen src/ og bibliotekene i vendor/ til index.html, og lager api.md og args.json (tools/lag_api.py)
```
Åpne `index.html` i Edge eller Chrome. three.js r128 og polygon-clipping 0.15.7 ligger i `vendor/` (med lisens, se `vendor/README.md`) og bakes inn, så programmet virker uten nett. Koden regner med at begge finnes. `build.py` leser og skriver UTF-8 eksplisitt (Windows bruker ellers cp1252).
`src/*.html` og `src/*.js` settes sammen i filnavnrekkefølge (`025_` kommer før `02_`), og JS-filene kjøres i én blokk `{ ... }`. Først i blokken setter `build.py` inn `const CMD_ARGS=` fra `src/argumenter.json`, som ellers ikke tas med. `const` som brukes ved oppstart må ligge før `07_io.js` (derfor `065_example.js`).

## Tester

```
pip install playwright && python -m playwright install chromium
pip install ezdxf pymupdf ifcopenshell   # tegningsark (DXF, PNG av PDF) og IFC-kontroll
python tests/kjor.py --rask    # rask kjerne, ca. 25 s, etter hver endring
python tests/kjor.py --alle    # alle test_*.py, ca. 1 min, før commit (også test_mcp.py med uv)
```
- `kjor.py`: `-j N` (standard 4), `--tid S` (standard 300), `--sjelden` (`visuell_*.py`, `tutorial_utebod.py`) eller filnavn. Listene står øverst i filen. Feil: FAIL, Traceback, ERR, krasj, tidsgrense, 0 OK, HOPPET OVER eller SKIP (en pakke mangler). Exit-kode 1 ved feil. Utdata per fil i `tests/ut/kjoring/`.
- Enkeltfil: `python tests/<fil>.py` (sett `CHROME=/sti/til/chrome` ved behov). Felles hjelpere i `tests/common.py`: `route(pg)` stopper alle nettforespørsler, `vent_klar(pg)` etter `goto` og `reload`, `neste_bilde(pg)` etter klikk og taster. Ingen faste pauser (`await pg.wait_for_timeout`), unntatt der programmet måler tid (dobbeltklikk 450 ms, `warm3D`), med kommentar.
- Filene skriver til `tests/ut/` med unike navn. Filer til repoet skrives bare med `--skriv-repo` (eller `DNT_SKRIV_REPO=1`, `repo_fil`), ellers til `tests/ut/repo/`.
- IFC kontrolleres med IfcOpenShell: `ifcopenshell.validate` skal gi 0 feil, og alle produkter skal ha geometri.
- `python tools/lag_film.py --skriv-repo --musikk <mp3>` tegner annekset fra guiden og lager filmen `hjelp/dnt-tegn.mp4` (krever `pip install imageio-ffmpeg`). Musikkfila (Artlist, lisensiert for video) ligger ikke i repoet. `hjelp/dnt-tegn-claude.mp4` er klippet fra JLos egne skjermopptak og lages ikke av et skript i repoet.
- `tutorial_anneks.py --skriv-repo` følger `hjelp/tutorial-anneks.md` (guiden) og lager `hjelp/bilder/anneks-*.jpg`, `hjelp/anneks-tegninger.pdf` og `eksempler/Anneks.dnt.json`. Kjør `python tools/lag_hjelp.py --pdf` etterpå for `hjelp/tutorial-anneks.pdf`.
- `tutorial_utebod.py --skriv-repo` følger `hjelp/tutorial-utebod.md` med mus og tastatur og lager skjermbildene i `hjelp/bilder/`, `hjelp/utebod-tegninger.pdf`, `eksempler/Utebod.dnt.json` og `src/066_utebod.js`. Kjør `python build.py` og `python tools/lag_hjelp.py` etterpå.
- `lag_slettningsbu.py` og `navngi_rom_slettningsbu.py` bygger Slettningsbu via API-et. Lim `tests/ut/slettningsbu.dnt.json` inn som `const EXAMPLE=` i `src/065_example.js`.

## Regler

**Kode**
- All endring av modellen går gjennom `CMD` via `run()` eller en transaksjon (`beginTx` … `endTx(cmd,args)`), slik at angre, logg og rom virker.
- Mål i mm. x øst, y nord, z opp fra etasjens gulv. Vinkler i grader mot klokka, 0 = øst. Vegger lagres på senterlinjen (`a`, `b`), `base` = underkant, `height` = overkant.
- Yttervegger tegnes mot klokka, som en lukket ring. Da er utsiden til høyre for a→b. `apiAfter` advarer når de går med klokka.
- Åpninger: `offset` = senter fra veggens `a`, `hand` L/R = hengsel ved j1/j2 langs veggen, `swing` ±1 = side av veggnormalen, vindu `hand` er «sett utenfra». Flyttes et veggendepunkt, blir dører, vinduer og T-vegger stående (`keepOpenings()`, `applyT` med `me`). Når hele verten flyttes eller roteres, følger T-veggene forholdsmessig.
- Tak uten `ridge` skal gi nøyaktig samme geometri som før (`tests/test_tak_regresjon.py`).
- Snittet har ingen automatiske høydemål. Høydemål legges på manuelt med Mål på arket ved behov.
- Argumentene til kommandoene skrives bare i `src/argumenter.json` (type, standard, gyldige verdier, beskrivelse). `python build.py` lager `CMD_ARGS` i index.html, argumentdelen av `mcp/dnt_tegn_mcp/api.md` og `mcp/dnt_tegn_mcp/args.json`, som MCP-skjemaet henter beskrivelser, gyldige verdier og standardverdier fra. `tests/test_api_dok.py` feiler når de ikke er i takt.
- Ny kommando: metoden i `CMD` (02), en oppføring i `src/argumenter.json` (`g`, `d`, `ret`, `a`, eller `som` for en `update…`), `python build.py`. Behøver den mer forklaring, skriv den under «Mer om kommandoene» i api.md (utenfor de genererte markørene). `dnt_tegn_kjor` tar den med når MCP-serveren er bygget og installert på nytt, fordi enum-lista kommer fra `args.json` i pakken. Et typet MCP-verktøy er valgfritt, og henter da teksten med `besk`, `gyldige` og `std` i `server.py`. Øk versjonen i `server.py`, `mcp/pyproject.toml` og `tests/test_mcp.py` når `server.py` eller `args.json` endres, altså også hver gang `src/argumenter.json` endres (`uv run --with ./mcp` bygger pakken på nytt bare når versjonen er ny).
- Endres verktøy eller hurtigtaster: oppdater `hjelp/bruksanvisning.md` (og `tutorial-anneks.md`, `tutorial-utebod.md` og stegene i `src/076_tur.js`) og kjør `python tools/lag_hjelp.py` (krever `pip install markdown`). Kjør `tutorial_utebod.py --skriv-repo` på nytt når skjermbildene blir utdaterte.
- Endrer du et område, oppdater temafilen i `docs/arkitektur/`, ikke CLAUDE.md. Datoer og testrunder føres i `docs/historikk.md`.

**Nye funksjoner (JLo)**. En ny elementtype er ferdig når den har:
1. Datamodell (`LISTS`, `migrate`, sletting) og kommandoer i `CMD` med argumentene i `src/argumenter.json`.
2. Plan på skjermen, og kan velges.
3. Det byggesøknaden krever, og bare det: plan på arket, fasade og snitt bare hvis elementet synes der, helst fra felles geometri.
4. Panel med tallfelt, beskrivelsene i `src/argumenter.json` (utdyping under «Mer om kommandoene» i api.md bare ved behov) og én linje i bruksanvisningen.
5. Én testfil.

Ved behov senere: typet MCP-verktøy, grep og drag med mus, 3D utover det fasade og snitt gir. Bare på bestilling: egen IFC-klasse, regelkontroll mot TEK17 uten kontrollerte tall, automatisk «følger med» ved endret etasje eller flyttet vegg, eget DXF-lag.

**Frys** (ingen nye varianter eller utvidelser, kritiske feil rettes): tak i vinkel, trappetyper utover rett trapp og repos, TEK17-kontrollen, interaksjonen på arket, felt og fokus i panelet, IFC. Ingen nye varianter av elementene som finnes, nå. Kjeller-flyttingen av fundament utvides ikke.

**Feil og ønsker**
- I testfasen rettes bare kritiske feil. Resten føres i `docs/known-bugs.md`.
- Et grensetilfelle rettes bare når det er funnet i en ekte DNT-tegning eller gir feil på byggesøknadstegningene. Ellers føres det i `known-bugs.md`.
- Mangler utover regelen for nye funksjoner føres som ønske i `known-bugs.md`, ikke som feil.

**Tekst og repo**
- Svar og tekster i appen på bokmål. Ikke bruk tankestrek, bruk komma eller punktum.
- Repoet er offentlig og publiseres med GitHub Pages fra `main` (rotmappa). Ikke legg inn personopplysninger, e-postadresser eller interne tegninger (lisensmerknader i `vendor/` står uendret). Commit med GitHubs noreply-adresse (satt i repoets lokale git-config).

## Datamodell i korte trekk

- `M` (schema `dnt-tegn/0.2`), `migrate()` oppgraderer eldre filer. Elementlistene står i `LISTS` (k → liste): `walls`, `openings`, `dims`, `roofs`, `posts`, `texts`, `rooms`, `furn`, `found`, `slabs`, `annots`, `stairs`, `slabOpenings`, `roomSplits`, `draw2d` (2D-strekene). I tillegg `levels`, `types` (veggtypene), `site`, `sheet` (standard i `SHEET_DEF`) og `drawings` (2D-tegningene, uten kobling til etasjene).
- Id-prefikser (`uid`): vegg `v`, åpning `o`, mål `m`, tak `r`, stolpe `p`, tekst `t`, rom `q`, møbel `f`, fundament `g`, dekke `s`, påtegning `a`, trapp `e`, utsparing `u`, romskille `k`, etasje `L`, 2D-tegning `d`. 2D-streker har løpenummer `y<n>` og grupper `z<n>` (`M.d2seq`), ikke `uid`.
- Etasjer: `M.levels` [{id, name, z}] nedenfra og opp, z = gulv over 1. etasjes gulv. Elementene har `lvl`, og høyder er fra etasjens gulv (`lvlZ()`). `LG()` = 1. etasje, `L0()` = den nederste. `curLvl` er bare UI-tilstand.
- Fundament og dekker lagrer veggene de hører til (eller `paths`/`pts` på frihånd), ikke ferdig geometri. Fotavtrykk regnes ut på nytt hver gang.

## Kart over koden

`src/` i filnavnrekkefølge:
- `01_head.html`: HTML, CSS og knapper.
- `025_rooms.js`: rom (hull i unionen av veggene), romskiller, `syncRooms`.
- `026_snap.js`: `SNAP`, `mainView`, `DIM_WORDS`.
- `027_furn.js`: møbelbiblioteket `FURN` og egne møbler.
- `028_found.js`: fundament, `wallGraph`/`wallCore`/`buildingsOn` (hva som er et bygg), `footprint` (ytterkant), `largestBuilding`.
- `0295_slab.js`: dekker, bjelkeretning.
- `0296_grip.js`: grep på hjørner og kanter (`GRIP`, `editShape`).
- `0297_roof.js`: fløyer, skjæring, valm.
- `0298_stair.js`: trapper og utsparinger, TEK17-kontroll.
- `0299_d2.js`: 2D-tegninger (bare funksjoner: `d2Build`, `d2Migrate`, `d2Find`). Kommandoene står i `CMD`.
- `04b_d2view.js`: visningen og verktøyene for 2D-tegninger (`drawD2`, `snap2d`, `hit2d`, grep).
- `029_clad.js`: kledning og tekking (mønster på fasadene).
- `02_core.js`: modell, `migrate`, `TYPES`, geometri (`wallPoly`, `tJoins`), `roofFrame`, etasjer (`setLevelZ`, `floorCtx`), `CMD`, `run`, transaksjoner, angre. `CMD_ARGS` kommer fra `src/argumenter.json` (build.py).
- `03_plan.js`: tegning av planen, treff, markering.
- `04_tools.js`: verktøy, snapping, mus og tastatur, `underAll` (U).
- `05_panels.js`: egenskapspanel, verktøymenyer, felt og fokus, veggtyper.
- `065_example.js`, `066_utebod.js`: eksemplene (genereres).
- `06_3d.js`: 3D og fasadegeometri, `wallTop`, `layoutUI`.
- `075_innspill.js`: innspillknappen.
- `076_tur.js`: omvisningen «Vis meg rundt» og Hjelp-menyen.
- `07_io.js`: `changed()`, filer, DXF-import, IFC4-eksport, `window.DNTTegn`, oppstart.
- `08_sheet.js`: tegningsark, snitt, fasader, PDF, DXF, resten av API-et og testkrokene.
- `09_logo.js`: logoen (genereres av `tools/lag_logo.py`).

Andre mapper: `mcp/` (MCP-server og `api.md`), `skill/` (forsøk med skill i claude.ai), `hjelp/` (bruksanvisning og tutorial), `tools/` (`lag_api.py`, `lag_hjelp.py`, `lag_logo.py`, `lag_skill.py`), `vendor/` (bibliotekene), `tests/`, `eksempler/`, `referanse/`.

## Det som skjer automatisk

Endrer du noe her, les temafilen først. Det er her nye feil oftest oppstår.
- `syncRooms` etter hver kommando og transaksjon: rommene regnes ut på nytt, rompunkt og navn følger.
- `splitFollow` (fra `cmdRun`, `endTx` og under drag): enden av et romskille følger veggen den sitter i.
- `slabRaise` og `slabLower`: ytterveggene under et dekke med kant inner går til overkant, og ned igjen når dekket eller etasjen slettes.
- `stairSync`: trappen lager og holder hullet i dekket over.
- `setLevelZ` og `floorCtx`: ny etasjehøyde flytter etasjene over og strekker vegger, stolper og piper som når dekket.
- `addLevel` og `deleteLevel` kopierer vegger, lager etasjeskiller, flytter tak og fundament (kjeller) og fester fløyer på nytt (`wingRemap`).
- Fløyer og tak på vegger regnes ut fra veggene hver gang (`wingFrame`, `roofGeo`), og `wallTop` gir veggtoppen under flere tak.

## Hvor detaljene står

| Endrer du | Les først |
|---|---|
| Etasjer, etasjehøyde, kjeller, dekke med kant inner | `docs/arkitektur/etasjer.md` |
| Hva som er et bygg, ytterkant, største bygg, U | `docs/arkitektur/bygg-fotavtrykk.md` |
| Tak, fløyer, valm, veggtopp, mønelinje | `docs/arkitektur/tak.md` |
| Trapper og utsparinger | `docs/arkitektur/trapper.md` |
| Dekker og grep | `docs/arkitektur/dekker-grep.md` |
| Fundament | `docs/arkitektur/fundament.md` |
| Rom og romskiller | `docs/arkitektur/rom-romskille.md` |
| Dører, vinduer, åpning uten dør | `docs/arkitektur/aapninger.md` |
| Vegger, veggtyper, kledning, stolper, møbler | `docs/arkitektur/vegger-mobler.md` |
| Tegningsark, snitt, fasader, påtegning, PDF, DXF | `docs/arkitektur/ark.md` |
| Visninger, vinduet, felt og fokus, hurtigtaster | `docs/arkitektur/ui-hurtigtaster.md` |
| Kommandoer, angre, API-laget, `DNTTegn` | `docs/arkitektur/api.md` |
| MCP-serveren, skill, innspillknappen | `docs/arkitektur/mcp.md` |
| 2D-tegninger (egne tegninger, DXF inn som streker) | `docs/arkitektur/tegning2d.md`, `docs/plan-2d-modul.md` |
| Argumentene til kommandoene | `src/argumenter.json` (kilden), `mcp/dnt_tegn_mcp/api.md` (laget fra den, med utdyping) |
| Kjente feil, ønsker og begrensninger | `docs/known-bugs.md` |
| Historikk, testrunder, MCP-versjoner | `docs/historikk.md`, `docs/arbeidsko.md` |
| Planer | `docs/plan-forenkling.md`, `docs/plan-tak-i-vinkel.md`, `docs/plan-trapper-utsparinger.md` |

## Neste steg (prioritert av JLo)

1. Installerbar nettapp (PWA) med arbeidsmappe i OneDrive/SharePoint, nylig brukte filer og automatisk lagring. Sjekk først med sysadmin at installasjon av nettapper og mappetilgang er tillatt i Edge. Siden er publisert på https://dntoslo.github.io/tegne/. Venter til MCP-serveren og innspillknappen er testet.
2. Terreng, BRA etter NS 3940. Møbelbiblioteket utvides etter JLos ønsker.
3. Kjente feil og ønsker i `docs/known-bugs.md` (blant annet fase 2 og 3 av tak i vinkel i `docs/plan-tak-i-vinkel.md`, og punkt 2 i `docs/plan-forenkling.md`: lagre sammenhenger i stedet for å gjette dem).

## Testcase og repo

Slettningsbu sikringshytte: se `docs/slettningsbu-maal.md` og `referanse/`. Originaltegningene (DWG fra 1996) ligger ikke i repoet. I stedet ligger en forenklet plan i mm, 1:1, i `eksempler/Slettningsbu sikringshytte plan.dxf`, laget av programmet (`DNTTegn.planDXF()`) og på nytt av `python tests/test_tegningsark.py --skriv-repo`.
GitHub: `dntoslo/tegne` (remote `origin`, gren `main`).
