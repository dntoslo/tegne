# DNT Tegn – kontekst for Claude Code

Lisensfritt tegneprogram for bygningselementer i DNT Oslo og Omegn. Eier: JLo (bygningsansvarlig, driftsansvarlig selvbetjente hytter). Brukes internt. Kun bygningselementer, ikke tekniske fag (VVS, elektro). Svar og tekster i appen på bokmål. Ikke bruk tankestrek i tekst, bruk komma eller punktum.

## Mål og retning

- Interaktivt planverktøy med SketchUp-lik bruk (hurtigtaster, snapping, Flytt/Roter med basispunkt, skrevne tall) der Claude kan gjøre de samme operasjonene gjennom kommando-API-et.
- Egen enkel parametrisk datamodell er sannheten. IFC4 er format ut (og senere inn), ikke intern modell.
- Data lagres lokalt som `.dnt.json` (gjerne i OneDrive/SharePoint-mappe). Ingen server.
- Sluttprodukter: IFC til rådgivere/FDV, og 2D-tegninger til byggesøknad (plan, snitt, fasader 1:100, PDF og DXF).

## Bygg og kjør

```
python3 build.py          # slår sammen src/ til index.html
```
Åpne `index.html` i Edge/Chrome. three.js r128 og polygon-clipping 0.15.7 lastes fra CDN (cdnjs / jsdelivr).
Alt i `src/*.js` kjøres i én blokk `{ ... }` i rekkefølge etter filnavn. `const` som brukes ved oppstart må ligge før `07_io.js` (derfor `065_example.js`).

## Tester

```
pip install playwright && python -m playwright install chromium
(cd tests && npm install)      # lokale kopier av CDN-bibliotekene
python3 tests/test_tegning_markering.py   # osv. Sett CHROME=/sti/til/chrome ved behov
```
- `test_*.py`: automatiske sjekker (skriver OK/FAIL). Kjør alle etter endringer.
- `visuell_*.py`: skjermbilder av fasader/3D til `tests/ut/` for øyekontroll.
- `lag_slettningsbu.py` + `navngi_rom_slettningsbu.py`: bygger eksempelet via API-et. Lim resultatet (`tests/ut/slettningsbu.dnt.json`) inn som `const EXAMPLE=` i `src/065_example.js`.
- IFC kontrolleres med IfcOpenShell (`pip install ifcopenshell`): `ifcopenshell.validate` skal gi 0 feil og alle produkter skal ha geometri.

## Arkitektur (src/)

- `02_core.js`: modell `M` (schema `dnt-tegn/0.2`), `migrate()`, geometri (`wallPoly` med gjæring og T-kutt, `tJoins/applyT`), tak (`roofFrame`, `roofSection`), mål (`linGeom`, `setDimValue`), gruppeflytting (`prepGroup/applyGroup`), kommandoer `CMD`, `run()`, transaksjoner `beginTx/endTx`, angre.
- `025_rooms.js`: rom = hull i unionen av veggpolygonene (polygon-clipping). `syncRooms()` kjøres i hver kommando/transaksjon.
- `03_plan.js`: canvas-tegning av plan, treff (`hitAny`), markering (vindu/kryss).
- `04_tools.js`: verktøytilstand `TS`, snapping, vegg-kjede, Flytt/Roter (`act`), gjentak med nytt tall (`lastOp`), mus og tastatur, statuslinje.
- `05_panels.js`: egenskapspanel og verktøymenyer, vindusoppsett (`winLayout`) og SVG-forhåndsvisning.
- `06_3d.js`: 3D og fasader. Vegger er én ekstrudert form med hull, gjæret i endene og med gavl fra taket. Egne kantlinjer (ikke EdgesGeometry) for rene fasadestreker. Fasadene er ortografiske visninger med hvitt materiale og svarte kanter.
- `07_io.js`: `changed()`, DXF-import (underlag), IFC4-eksport, filer, `window.DNTTegn` (API), oppstart (utkast i localStorage `dnttegn.v2.utkast`, ellers eksempelet).

Regler:
- All endring av modellen skal gå gjennom `CMD` via `run()` eller en transaksjon (`beginTx` … `endTx(cmd,args)`), slik at angre, logg og rom virker.
- Mål i mm. x øst, y nord, z opp fra gulv. Vegger lagres på senterlinjen (`a`, `b`), `base` = underkant, `height` = overkant.
- Åpninger: `offset` = senter fra veggens `a`, `hand` L/R = hengsel ved j1/j2 langs veggen, `swing` ±1 = side av veggnormalen. Vindu `hand` er «sett utenfra».
- Tak følger veggene i `walls`. `ang` = mønets retning. `over.g1` er gavlen ved u = 0.

## Kommando-API (`window.DNTTegn.run(cmd, args)`)

`addWall, updateWall, moveEndpoint, moveWall, rotateWall, moveSelection, rotateSelection, addOpening, updateOpening, addDim, updateDim, setDimValue, addRoof, updateRoof, addPost, updatePost, addText, updateText, addRoom, updateRoom, findRooms, delete, setName, setType, setSite`.
Hjelpere: `model(), selection(), select(ids), load(model), toIFC(), loadDXF(text), roomAt(x,y), view('N'|'S'|'E'|'W'|'3d'), fit()`.

## Status (2. desember 2026)

Ferdig: vegger, dører (tett/glassfelt/snippvindu/fyllinger), vinduer (hengsling, fag, sprosser, ramme, forhåndsvalg, åpningssymboler), tak (saltak/pulttak/flatt), stolper og piper (runde/firkantede), tekst, automatiske rom med nettoareal, styrende mål, flervalg, Flytt/Roter, Shift-lås, gjentak med nytt tall, fasader N/Ø/S/V, DXF-underlag, IFC4-eksport (inkl. IfcSpace, IfcRoof, gavltrekanter).

Kjente begrensninger: én etasje, ingen dekker/trapper/terreng utover bakkelinje, buer i DXF-polylinjer blir rette, plansymboler for vindu er enkle, IFC-import mangler.

## Neste steg (prioritert av JLo)

1. Tegningsark for søknad: plan, snitt og fasader i 1:100 med tegningshode, målestokk, kotehøyder, romtekster, eksport til PDF og DXF. JLos ønske for 2D-tegninger: lag først som visning med nummererte åpne spørsmål/antakelser, revider etter kommentarer, fjern spørsmålene når den er ferdig, eksporter PDF og DXF.
2. MCP-server så Claude kan lese markering og kjøre kommandoer i det åpne programmet (samme mønster som JLos lokale SketchUp-MCP).
3. Flere etasjer, dekker, trapper, terreng, BRA etter NS 3940.

## Testcase: Slettningsbu sikringshytte

Se `docs/slettningsbu-maal.md` og `referanse/`. DWG-filene kan ikke leses i sandkassen (R13 og 2018). Konverter til DXF (AutoCAD, DWG TrueView eller ODA File Converter) og bruk Fil → Importer DXF.

## Repo

GitHub: `dntoslo/tegne`. Claude-appen manglet tilgang til repoet i chat-økten; sjekk tilgang før push.
