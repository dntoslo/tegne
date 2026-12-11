# DNT Tegn

Lisensfritt tegneprogram for bygningselementer i DNT Oslo og Omegn, laget for å kunne styres både med mus og av Claude (via et kommando-API og en MCP-server).

## Kom i gang

Bruk programmet på https://dntoslo.github.io/tegne/ eller åpne `index.html` i Edge eller Chrome.

Ny i programmet? Se filmene [DNT Tegn på 70 sekunder](hjelp/dnt-tegn.mp4) og [Claude tegner](hjelp/dnt-tegn-claude.mp4), følg guiden [Kom i gang med DNT Tegn](hjelp/tutorial-anneks.md) (også [som PDF](hjelp/tutorial-anneks.pdf)) og les [bruksanvisningen](hjelp/bruksanvisning.md). Alt finnes også under Hjelp-knappen i programmet. Modellen lagres som én `.dnt.json`-fil på PC-en (Fil → Lagre). Legg filene i en OneDrive- eller SharePoint-synket mappe for deling og versjonshistorikk. 3D-biblioteket (three.js) og rombiblioteket (polygon-clipping) er bakt inn i `index.html` (fra `vendor/`), så programmet virker uten nett.

Første gang programmet åpnes vises eksempelet *Slettningsbu sikringshytte*, tegnet opp fra tegningen fra 1996. Fil → Nytt blankt prosjekt gir en tom tegning.

## Det programmet kan

- Vegger med veggtyper, høyde og underkant, gjæring i hjørner og automatisk kutting av innervegger mot veggflaten.
- Dører (tett, glassfelt, fyllinger) og vinduer med hengsling (side, topp, bunn, toppsving, skyve, fast), antall fag, sprosser og rammebredde.
- Tak: saltak, pulttak og flatt tak med takvinkel, utstikk på takfot og hver gavl, tykkelse og tekking. Taket følger veggene, og gavltrekantene bygges inn i gavlveggene.
- Rom som finnes automatisk når vegger lukker et område, med nummer, navn, funksjon og nettoareal. Rommene følger veggene og eksporteres som IfcSpace med areal.
- Stolper og piper (runde eller firkantede), og tekst.
- Mål som styrer modellen: endre et mål, så flyttes veggen, døren eller vinduet.
- Fasader mot nord, øst, sør og vest som oppdateres mens du tegner, med åpningssymboler på vinduene.
- Import av DXF som underlag, eksport til IFC4 (vegger, åpninger, dører, vinduer, tak, gavler, stolper, pipe, egenskapssett).
- Fundament (tasten G): ringmur, stripemur, såle eller peler. Verktøyet åpner en fundamentvisning der resten av planen er gråtonet. Klikk på en yttervegg (eller veggen for stripemur) for nytt fundament, eller tegn det på frihånd. Klikk på et fundament for å endre det, og flytt det med M eller ved å dra. Fundamentet følger veggene og vises i 3D, snitt, fasader (over terreng) og IFC.
- Inventar (tasten I), med galleri: køyer, senger, bord, benker, stoler, vedovn Jøtul F 602, generell vedovn, vedkasse, kjøkkenbenk, gassbluss, skap og hyller, og sanitær (WC, tørrklosett, servant, dusj). Klikker du nær en vegg, legges møbelet inntil veggen.
- Tegningsark for byggesøknad (knappen Tegningsark): plan med målkjeder, romtekster og snittmarkering, snitt A-A og fasader mot alle fire himmelretninger, med kotehøyder, tegningshode og målestokk. Velg A3, A2 eller A1 og 1:50, 1:100 eller 1:200. Legg til egne mål, merknader med pil og tekst direkte på arket. Eksporteres som PDF og DXF.

## Hurtigtaster (som i SketchUp)

| Tast | Funksjon |
|---|---|
| Mellomrom | Velg / avbryt |
| W eller L | Vegg |
| D / N | Dør / Vindu |
| R | Tak |
| P | Stolpe og pipe |
| O | Rom |
| X | Tekst |
| M | Flytt (klikk et hjørne for å flytte bare hjørnet) |
| Q | Roter (klikk en dør for å snu den 90°) |
| T | Mål |
| I | Inventar (møbler og sanitær). Q dreier valgte møbler 90° |
| G | Fundament |
| X / P / T / M i arkvisningen | Tekst / merknad med pil / mål / flytt på arket. Musehjul zoomer, F tilpasser |
| F | Zoom til alt |
| Shift | Lås retningen mens du tegner eller flytter |
| Ctrl+A, Delete | Velg alt, slett valgte |
| Ctrl+Z / Ctrl+Y | Angre / gjør om |

Markering: dra mot høyre for alt som er helt innenfor, mot venstre for alt som berøres. Shift-klikk legger til eller fjerner, Ctrl-klikk legger til.

Tall: skriv et tall og trykk Enter mens du tegner, flytter eller roterer. Skriver du et nytt tall og trykker Enter uten å gjøre noe annet, endres forrige operasjon.

## Kode

Kildekoden ligger i `src/` og bygges til én fil:

```
python3 build.py    # lager index.html (src/ og bibliotekene i vendor/)
```

| Fil | Innhold |
|---|---|
| `src/01_head.html` | HTML og CSS |
| `src/02_core.js` | Datamodell, geometri, tak, mål og kommandolaget (`CMD`) |
| `src/025_rooms.js` | Automatisk romgjenkjenning (polygon-clipping) |
| `src/03_plan.js` | Tegning av planen, treff og markering |
| `src/04_tools.js` | Verktøy, snapping, mus og tastatur |
| `src/05_panels.js` | Egenskapspanel og verktøymenyer |
| `src/06_3d.js` | 3D og fasader (three.js) |
| `src/065_example.js` | Eksempelmodellen |
| `src/07_io.js` | DXF, IFC, filer og oppstart |
| `src/08_sheet.js` | Tegningsark: fasader og snitt med skjulte linjer, plan, tegningshode, PDF og DXF |

## Kommando-API

Alt som gjøres med musa går gjennom de samme kommandoene, som også er tilgjengelige som `window.DNTTegn.run(kommando, argumenter)`. Det er dette API-et MCP-serveren for Claude skal bruke.

`addWall`, `updateWall`, `moveEndpoint`, `moveWall`, `rotateWall`, `moveSelection`, `rotateSelection`, `addOpening`, `updateOpening`, `addDim`, `updateDim`, `setDimValue`, `addRoof`, `updateRoof`, `addPost`, `updatePost`, `addText`, `updateText`, `addRoom`, `updateRoom`, `findRooms`, `delete`, `setName`, `setType`, `setSite`, `setSheet`.

Mål er i millimeter. x mot øst, y mot nord, z opp fra gulv.

Eksempel:

```json
[{"cmd":"addWall","args":{"a":{"x":0,"y":0},"b":{"x":4000,"y":0},"type":"yv","height":2400}},
 {"cmd":"addRoof","args":{"walls":["<vegg-id>"],"kind":"gable","pitch":27}}]
```

## Tester

`python tests/kjor.py --rask` (ca. 25 s) etter endringer, `python tests/kjor.py --alle` (ca. 1 min) før commit. Oppsett og regler står i `CLAUDE.md`, og hvordan koden er bygd i `docs/arkitektur/`.

## Videre

MCP-serveren (`mcp/`), flere etasjer, dekker og trapper er laget. Neste steg står i `CLAUDE.md`, kjente feil og ønsker i `docs/known-bugs.md`, og historikken i `docs/historikk.md`.
