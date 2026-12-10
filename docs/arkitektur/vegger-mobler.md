# Vegger, veggtyper, kledning, stolper og møbler

## Vegger (`src/02_core.js`, 3D i `src/06_3d.js`)

- Vegger lagres på senterlinjen (`a`, `b`), `base` = underkant, `height` = overkant. `wallPoly` gir omrisset med gjæring og T-kutt (`tJoins/applyT`).
- `wallProfile` gir veggen sett fra siden (gavl fra taket, hakk under dekker, sprang i veggtoppen, åpninger) til 3D, ark og kledning. I 3D er hver vegg én ekstrudert form med hull, gjæret i endene og med gavl fra taket. Egne kantlinjer (ikke EdgesGeometry) gir rene fasadestreker. Fasadene er ortografiske visninger med hvitt materiale og svarte kanter.
- Yttervegger tegnes mot klokka (se CLAUDE.md). Flytting av endepunkter: se `aapninger.md`.

## Veggtyper

- `TYPES` i 02: yv (yttervegg 250 mm), lv (laftevegg 150), iv (innervegg 120), gm (grunnmur betong 200), lg (levegg, gjerde, halvvegg 100).
- `lg` har `skjerm:true` og `ext:false`: den lukker aldri et bygg (`buildingsOn` tar bare `ext`) eller et rom (`roomRegions` hopper over `skjerm`). `migrate` legger `lg` til i eldre filer. Tab på en valgt vegg (`cycleSel`) hopper over skjermtyper, så rom ikke slås sammen underveis (de velges i panelet).
- Egne veggtyper (nøkler `egen1`, `egen2` …): redigeringen `typesHTML`/`bindTypes` står i Prosjekt-panelet (`panelModel`) og åpnes med «Rediger veggtyper» (`typesTools`, `TYPES_OPEN`) i veggverktøyet og panelet for en valgt vegg. «Ny veggtype …» (knapp, og `NEW_TYPE` sist i lista Veggtype) kaller `newWallType(src, wall)`: kopi av typen, velges i verktøyet, og en valgt vegg får den i samme angresteg (`runBatch`). Ctrl+Z i navnefeltet før navnet er endret angrer den nye typen.
- `changed()` setter `TS.wall.type` til en type som finnes (etter angre den typen verktøyet sto på før, `WT_PREV`).
- Oppslag på veggtyper i kommandoene bruker `hasType` (egen nøkkel, ikke arvet), og `setType` avviser nøkler som finnes på `Object.prototype` (`__proto__`, `toString`).
- API: `setType`, `deleteType` (se `api.md`). MCP: `dnt_tegn_veggtype`. Tester: `tests/test_panel_veggtyper.py`, `tests/test_veggtype_knapper.py`, `tests/test_u_veggtype.py`.

## Kledning og tekking (`src/029_clad.js`)

- `CLAD` (liggende, staaende, tommermann, laft, plater, puss, ingen) ligger på veggtypen (`type.clad`, `type.cladW`) og kan overstyres per vegg (`w.clad`).
- `wallPatternSegs()` og `roofPatternSegs()` gir streker på yttersiden av veggene og oppå takflatene (tekking fra `r.mat`), som går gjennom `hlr()` som linjer på laget MONSTER, så de skjules bak åpninger og andre deler. `valmPattern` gir tekking på valmflatene.
- `M.sheet.pattern`: full, corner (700/900 mm ved hjørner og gavler) eller off. Bare på fasadene, ikke i snittet.
- Test: `tests/test_kledning.py`.

## Stolper og piper

- `addPost`, `updatePost`: runde eller firkantede stolper og piper. `postOk` (se `api.md`). `postsOn(lv)` og piper gjennom etasjene: `etasjer.md`. Utsparing rundt en pipe: `trapper.md`.
- Ikke eget typet MCP-verktøy.

## Møbler (`src/027_furn.js`)

- Møbelbiblioteket `FURN` (hytteinventar og sanitær, blant annet Jøtul F 602) med plansymbol (`sym`), 3D-bokser (`box`) og IFC-klasse (IfcFurniture, IfcSanitaryTerminal). Lokale koordinater: x langs bredden, y langs dybden, +y = baksiden mot veggen. Bare deklarasjoner (lastes før `02_core.js`). Nytt møbel: legg til en oppføring her. Målene er vanlige standardmål og bør kontrolleres mot DNTs hytter.
- Jøtul F 602: 320 × 540 × 637 mm fra jotul.com (enhetene var feilmerket der). Røykrør og sikkerhetsavstander er ikke tegnet, må kontrolleres mot monteringsanvisningen.
- `furnAtWall()` legger et møbel inntil nærmeste vegg.
- Eget møbel: type `egen` med `shape` rect, oval eller poly (`FURN_SHAPES`, hjørnene lokalt i `loc`, `furnFromPts`, `furnPtsOk`, `furnWrite`). `furnLocal`/`furnShape` gir omrisset.
- Alle møbler kan ha `name`, `label` (`furnLabelOn`: standard på for egen), `z` (høyde over gulvet, 3D, fasader, IFC) og `color`.
- `furnPlace` legger møbelet inntil `wall` eller nærmeste vegg (`inntil`) med `offset` og `side` (uten `wall`/`inntil` gir de feil, `furnWallArgs`). `furnBackWall` finner veggen baksiden står inntil (`DNTTegn.furn(id).wall`, og `updateFurn` med bare ny `d` beholder baksiden der). `furnExtra` (02) sjekker feltene.
- Grep `GRIP.furn` (0296, rektangel med `edit`-kroken `gripEd`, kanten i lokale koordinater `furnEdge`, ikke i Inventar med fri form). Tekstvinduet `furnEd` (04) ved dobbeltklikk (i Inventar velger klikk på et møbel det i stedet for å legge et nytt). Navnet i planen `drawFurnLabel` (03) og på arket (laget INVENTAR).
- Verktøy Inventar (I), galleri. Q roterer valgte møbler 90°.
- Inventar på fasadene: `M.sheet.furnSec` (standard av). Snittet viser aldri møbler. Møbler står ikke på fryslista: nye møbler i biblioteket legges til etter JLos ønsker (Neste steg i CLAUDE.md).
- API: `addFurn {type, shape, x, y, ang, w, d, h, dia, pts, z, name, label, color, wall, inntil, offset, side, lvl}` (type fra `DNTTegn.furniture()`, `egen` med `shape` rect, oval eller poly; `wall`/`inntil` legger baksiden mot veggen, `offset` fra a, `side` 1 venstre for a→b), `updateFurn` det samme med `id`. MCP: `dnt_tegn_mobel`.
- Test: `tests/test_mobler.py`.
- `lab` {x, y}: navnet flyttet, i møbelets egne retninger fra midten (`furnLabelAt`, `furnLabFor`). Dras i Velg når møbelet er valgt alene (`hitLabel`, drag `lab`, `updateFurn {lab}`), `lab:''` tilbake til midten.
