# DNT Tegn

Lisensfritt tegneprogram for bygningselementer i DNT Oslo og Omegn, laget for å kunne styres både med mus og av Claude (via et kommando-API, senere en MCP-server). Prototype.

## Kom i gang

Åpne `index.html` i Edge eller Chrome. Modellen lagres som én `.dnt.json`-fil på PC-en (Fil → Lagre). Legg filene i en OneDrive- eller SharePoint-synket mappe for deling og versjonshistorikk. Programmet trenger nett for 3D-biblioteket (three.js) og rombiblioteket (polygon-clipping) fra CDN.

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
| F | Zoom til alt |
| Shift | Lås retningen mens du tegner eller flytter |
| Ctrl+A, Delete | Velg alt, slett valgte |
| Ctrl+Z / Ctrl+Y | Angre / gjør om |

Markering: dra mot høyre for alt som er helt innenfor, mot venstre for alt som berøres. Shift-klikk legger til eller fjerner, Ctrl-klikk legger til.

Tall: skriv et tall og trykk Enter mens du tegner, flytter eller roterer. Skriver du et nytt tall og trykker Enter uten å gjøre noe annet, endres forrige operasjon.

## Kode

Kildekoden ligger i `src/` og bygges til én fil:

```
python3 build.py    # lager index.html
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

## Kommando-API

Alt som gjøres med musa går gjennom de samme kommandoene, som også er tilgjengelige som `window.DNTTegn.run(kommando, argumenter)`. Det er dette API-et MCP-serveren for Claude skal bruke.

`addWall`, `updateWall`, `moveEndpoint`, `moveWall`, `rotateWall`, `moveSelection`, `rotateSelection`, `addOpening`, `updateOpening`, `addDim`, `updateDim`, `setDimValue`, `addRoof`, `updateRoof`, `addPost`, `updatePost`, `addText`, `updateText`, `addRoom`, `updateRoom`, `findRooms`, `delete`, `setName`, `setType`, `setSite`.

Mål er i millimeter. x mot øst, y mot nord, z opp fra gulv.

Eksempel:

```json
[{"cmd":"addWall","args":{"a":{"x":0,"y":0},"b":{"x":4000,"y":0},"type":"yv","height":2400}},
 {"cmd":"addRoof","args":{"walls":["<vegg-id>"],"kind":"gable","pitch":27}}]
```

## Tester

Se `CLAUDE.md` for hvordan testene kjøres.

## Videre

1. MCP-server, slik at Claude kan lese markeringen og kjøre kommandoer i det åpne programmet.
2. Tegningsark for søknad: plan, snitt og fasader i 1:100 med tegningshode, målestokk og kotehøyder, eksport til PDF og DXF.
3. Flere etasjer, dekker, trapper og terreng.
