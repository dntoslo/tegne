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
pip install ezdxf pymupdf      # for test_tegningsark.py (leser DXF, lager PNG av PDF)
```
Uten npm (JLos PC): last ned de to filene fra CDN-adressene i `build.py` til `tests/node_modules/three/build/three.min.js` og `tests/node_modules/polygon-clipping/dist/polygon-clipping.umd.min.js`.
`build.py` leser og skriver UTF-8 eksplisitt (Windows bruker ellers cp1252).
- `test_*.py`: automatiske sjekker (skriver OK/FAIL). Kjør alle etter endringer.
- `visuell_*.py`: skjermbilder av fasader/3D til `tests/ut/` for øyekontroll.
- `tutorial_utebod.py`: følger tutorialen i `hjelp/tutorial-utebod.md` med mus og tastatur, sjekker hvert steg, og lager skjermbildene i `hjelp/bilder/`, `hjelp/utebod-tegninger.pdf`, `eksempler/Utebod.dnt.json` og `src/066_utebod.js` (eksempelet i Fil-menyen). Etterpå: `python build.py` og `python tools/lag_hjelp.py`.

## Hjelp

Bruksanvisning og tutorial skrives i Markdown i `hjelp/` (`bruksanvisning.md`, `tutorial-utebod.md`) og gjøres om til `hjelp/index.html` og `hjelp/tutorial-utebod.html` av `python tools/lag_hjelp.py` (krever `pip install markdown`). Hjelp-knappen i programmet åpner `hjelp/`. Oppdater hjelpen når verktøy eller hurtigtaster endres, og kjør `tutorial_utebod.py` på nytt hvis skjermbildene blir utdaterte.
- `lag_slettningsbu.py` + `navngi_rom_slettningsbu.py`: bygger eksempelet via API-et. Lim resultatet (`tests/ut/slettningsbu.dnt.json`) inn som `const EXAMPLE=` i `src/065_example.js`.
- IFC kontrolleres med IfcOpenShell (`pip install ifcopenshell`): `ifcopenshell.validate` skal gi 0 feil og alle produkter skal ha geometri.

## Arkitektur (src/)

- `027_furn.js`: møbelbiblioteket `FURN` (hytteinventar og sanitær) med plansymbol (`sym`), 3D-bokser (`box`) og IFC-klasse. Lokale koordinater: x langs bredden, y langs dybden, +y = baksiden mot veggen. `furnAtWall()` legger et møbel inntil nærmeste vegg. Bare deklarasjoner (lastes før `02_core.js`). Nytt møbel: legg til en oppføring her.
- `028_found.js`: fundament (`FOUND_KINDS`: ring, stripe, slab, piles). Knyttet til vegger og regnet ut fra dem: `footprint()` (ytterkontur), `insetRing()`, `foundSolids(f)` gir prismer `{outer, holes, z0, z1}`. `top` tom = laveste underkant av veggene, `depth` = dybde under terreng, `thick` for såle. IFC: IfcFooting (ringmur, stripemur), IfcSlab BASESLAB (såle), IfcPile (peler). Fasadene viser bare det som er over terreng.
- `029_clad.js`: kledning og tekking. `CLAD` (liggende, staaende, tommermann, laft, plater, puss, ingen) ligger på veggtypen (`type.clad`, `type.cladW`) og kan overstyres per vegg (`w.clad`). `wallPatternSegs()` og `roofPatternSegs()` gir streker på yttersiden av veggene og oppå takflatene (tekking fra `r.mat`), som går gjennom `hlr()` som linjer på laget MONSTER, så de skjules bak åpninger og andre deler. `M.sheet.pattern`: full, corner (700/900 mm ved hjørner og gavler) eller off. `materialNotes()` (08) og kommandoen `addMaterialNotes` lager merknader med `auto:'mat'` på fasadene og erstatter de forrige.
- `0295_slab.js`: dekker (`SLAB_KINDS`: bjelkelag, betong). `slabOutline()` (fotavtrykk av veggene, `edge` inner/outer, eller `paths` for frihånd), `slabSolids()` i høyde over 1. etasje, `joistDir()` (grader eller auto over korteste spenn), `joistLines()` bjelkenes senterlinjer. Dekkevisning (B) som fundamentvisningen. Snittet tegner bjelkelag med `joistSection()` (08).
- **Etasjer:** `M.levels` [{id, name, z}] (z = gulv over 1. etasjes gulv). Vegger, stolper, tekst, rom, møbler, mål, dekker og tak har `lvl`. Åpninger følger veggen, fundament hører til 1. etasje. Høyder på elementene er fra etasjens gulv; 3D, ark og fasader legger til `lvlZ()` (wallProfile, roofFrame F.H, stolper, møbler, åpninger). `curLvl` er etasjen som vises (UI-tilstand, ikke i modellen); nye elementer får `newLvl()`. Geometri som henger sammen (endsAt, tHost, tJoins, prepGroup, placeOpening, rom) gjelder bare innen samme etasje. Planen viser `here(liste)` og etasjen under som grå skisse. Rom nummereres per etasje (101…, 201…). IFC: én IfcBuildingStorey per etasje.
- `02_core.js`: modell `M` (schema `dnt-tegn/0.2`), `migrate()`, geometri (`wallPoly` med gjæring og T-kutt, `tJoins/applyT`), tak (`roofFrame`, `roofSection`), mål (`linGeom`, `setDimValue`), gruppeflytting (`prepGroup/applyGroup`), kommandoer `CMD`, `run()`, transaksjoner `beginTx/endTx`, angre.
- `025_rooms.js`: rom = hull i unionen av veggpolygonene (polygon-clipping). `syncRooms()` kjøres i hver kommando/transaksjon.
- `03_plan.js`: canvas-tegning av plan, treff (`hitAny`), markering (vindu/kryss).
- `04_tools.js`: verktøytilstand `TS`, snapping, vegg-kjede, Flytt/Roter (`act`), gjentak med nytt tall (`lastOp`), mus og tastatur, statuslinje.
- `05_panels.js`: egenskapspanel og verktøymenyer, vindusoppsett (`winLayout`) og SVG-forhåndsvisning.
- `06_3d.js`: 3D og fasader. Vegger er én ekstrudert form med hull, gjæret i endene og med gavl fra taket. Egne kantlinjer (ikke EdgesGeometry) for rene fasadestreker. Fasadene er ortografiske visninger med hvitt materiale og svarte kanter.
- `07_io.js`: `changed()`, DXF-import (underlag), IFC4-eksport, filer, `window.DNTTegn` (API), oppstart (utkast i localStorage `dnttegn.v2.utkast`, ellers eksempelet).
- `08_sheet.js`: tegningsark. `sceneFaces()` gir modellen som plane flater (vegger fra `wallProfile`, karmer, tak, stolper), `hlr()` finner synlige linjer i en ortografisk visning (og bare det bak snittplanet), `cutSection()` lager snittflater. Visningene (`viewPlan/viewSection/viewFacade`) gir tegneelementer i modellmål, `buildSheets()` plasserer dem på A3/A2/A1 med ramme, tegningshode og målestokk. `sheetSVG`, `toPDF` (egen PDF-skriver, Helvetica/WinAnsi) og `toDXF` (R12, mm på papiret, lag per strektype) skriver de samme elementene. Lastes etter `07_io.js`, så bare funksjonsdeklarasjoner herfra kan brukes ved oppstart.
- `09_logo.js`: DNT Oslo og Omegn-logoen (JPEG, base64) til tegningshodet. Lages av `python tools/lag_logo.py` fra `referanse/dnt-oslo-og-omegn-logo.png`, ikke rediger for hånd. PDF bruker bildet, DXF (R12) får en rød flate med navnet.
- Festing på arket (`annSnap`): ender av alle streker, også andre påtegninger, og målepunktene på mål (midt i markeringsstrekene). `alignDim` legger mållinjen på linje med andre mål i samme retning innen 2 mm på papiret.
- Fundament på frihånd: `paths` (lister med punkter) i stedet for `walls`. Ringmur, såle og peler bruker `paths[0]` som lukket ytterkant, stripemur følger hver strek. Et veggfundament som flyttes alene (Flytt, dra), løsrives med `foundDetach` og blir frihånd. I fundamentvisningen: «Tegn på frihånd» (klikk punkter, Enter eller klikk på første punkt avslutter, skrevne lengder virker), M flytter valgte fundament med basispunkt uten å forlate visningen, og fundament kan dras.
- Hurtigtaster blokkeres bare når man skriver i et tekstfelt (`typingInField`), ikke i avkrysningsbokser og knapper.
- Mål på arket har `mode` a (langs punktene), h (vannrett) eller v (loddrett). Ved klikk velges retningen automatisk som i CAD (`autoDimMode`: mållinje over/under punktene gir h, til siden gir v), eller fast i panelet. Merknad med pil: dra pilspissen (`p`), teksten (`q`) eller streken (begge). Pilspissen ligger i visningens modellkoordinater og står i ro når arket organiseres om, men følger ikke etter hvis bygget flyttes.
- Fundamentets fotavtrykk regnes direkte fra en lukket ring av yttervegger (`loopFootprint`), så det virker uten polygon-clipping (nettleserpanelet i Claude-appen har ikke nett og laster ikke CDN-bibliotekene, og det mister også utkastet ved omlasting).
- Påtegning på arket ligger i `M.annots` (`kind` text/note/dim, `view` = plan, snitt eller `fasade-<himmelretning>`, koordinater i visningens modellmål: plan = x/y, snitt og fasader = vannrett posisjon og høyde z, `h` = tekststørrelse i mm på papiret). `DNTTegn.sheets()[i].place` gir visningene og koordinatområdet deres.
- Arkinnstillinger ligger i `M.sheet` (tegningshode, format, målestokk, kote for gulv, snitt `cut.dir/pos/flip`, `autoDims`, `userDims`), standard i `SHEET_DEF`.

Regler:
- All endring av modellen skal gå gjennom `CMD` via `run()` eller en transaksjon (`beginTx` … `endTx(cmd,args)`), slik at angre, logg og rom virker.
- Mål i mm. x øst, y nord, z opp fra gulv. Vegger lagres på senterlinjen (`a`, `b`), `base` = underkant, `height` = overkant.
- Flyttes et veggendepunkt (også når en nabovegg flyttes), blir dører, vinduer og T-vegger stående: `keepOpenings()` og `applyT` med `me` (enden som flyttes, se `tJoinsEnd`) holder avstanden fra den andre enden fast, så veggen strekkes mellom noden og nærmeste brudd. Når hele verten flyttes eller roteres, følger T-veggene med forholdsmessig.
- Åpninger: `offset` = senter fra veggens `a`, `hand` L/R = hengsel ved j1/j2 langs veggen, `swing` ±1 = side av veggnormalen. Vindu `hand` er «sett utenfra».
- Tak følger veggene i `walls`. `ang` = mønets retning. `over.g1` er gavlen ved u = 0.

## Kommando-API (`window.DNTTegn.run(cmd, args)`)

`addWall, updateWall, moveEndpoint, moveWall, rotateWall, moveSelection, rotateSelection, addOpening, updateOpening, addDim, updateDim, setDimValue, addRoof, updateRoof, addPost, updatePost, addText, updateText, addRoom, updateRoom, findRooms, delete, setName, setType, setSite, setSheet, addFurn, updateFurn, addAnnot, updateAnnot, addFound, updateFound, addMaterialNotes, addLevel, updateLevel, deleteLevel, addSlab, updateSlab`.
Etasjer: `addLevel {name, z, copyWalls:1, slab:1, thick}` (over den øverste), `updateLevel {id, name, z}`, `deleteLevel {id}`. Bytt etasje med `DNTTegn.level(id)` før du tegner i den (nye elementer havner i etasjen som vises, eller oppgi `lvl`). Dekke: `addSlab {kind:'bjelkelag'|'betong', wall|walls|pts, lvl, thick, top, edge:'inner'|'outer', jh, jb, cc, dir:'auto'|grader, floor}`. Kledning: `setType {key, clad, cladW}`, `updateWall {id, clad}` ('' = som veggtypen), `setSheet {pattern}`.
`addFound`: `{kind:'ring'|'stripe'|'slab'|'piles', wall (bygget veggen hører til, eller bare veggen for stripe) eller walls, eller pts/paths for frihånd, w, depth, thick, top, size, round, cc, inset}`. Uten wall/walls: alle yttervegger.
`addFurn`: `{type, x, y, ang, w, d, h}` (type fra `DNTTegn.furniture()`). `addAnnot`: `{view, kind:'text', p, s, h}`, `{view, kind:'note', p:pilspiss, q:tekst, s}` eller `{view, kind:'dim', a, b, off, mode:'a'|'h'|'v'}`.
`setSheet`: `{owner, addr, gnr, kommune, drawn, date, rev, nr, format:'A3'|'A2'|'A1', scale:50|100|200, kote:'1052,3'|'', autoDims, userDims, cut:{dir:'across'|'along', pos:mm fra ytterveggen|'', flip}}`.
Hjelpere: `model(), selection(), select(ids), load(model), toIFC(), loadDXF(text), roomAt(x,y), view('N'|'S'|'E'|'W'|'3d'), fit(), sheets(), toPDF(), toDXF(), showSheets(on), furniture(), foundation(id), example(), level(id), levels(), slab(id)`.
Hurtigtaster i arkvisningen (samme bokstaver som i planen der det finnes noe tilsvarende): M flytt med basispunkt, T mål, X tekst, P merknad med pil, F tilpass, Esc avbryter, mellomrom går tilbake til Velg. Er en påtegning valgt, viser panelet dens tekst og innstillinger (ikke feltet for ny). Tegneverktøy for modellen (W, D, N osv.) gir bare en melding på arket, de sender ikke brukeren til planen. Musehjul zoomer arket (`SZ`), høyre/midtre museknapp panorerer. Q med møbler valgt dreier dem 90° (Shift+Q motsatt vei).
Fundamentvisning: når verktøyet Fundament (G) er aktivt, gråtones resten av planen, fundamentene tegnes fylt og kan velges og endres i panelet (med liste over alle). Klikk på en vegg som allerede har samme type, velger det som finnes i stedet for å lage duplikat.

## Status (2. desember 2026)

Ferdig: vegger, dører (tett/glassfelt/snippvindu/fyllinger), vinduer (hengsling, fag, sprosser, ramme, forhåndsvalg, åpningssymboler), tak (saltak/pulttak/flatt), stolper og piper (runde/firkantede), tekst, automatiske rom med nettoareal, styrende mål, flervalg, Flytt/Roter, Shift-lås, gjentak med nytt tall, fasader N/Ø/S/V, DXF-underlag, IFC4-eksport (inkl. IfcSpace, IfcRoof, gavltrekanter), tegningsark for byggesøknad (plan med automatiske målkjeder, romtekster, snittmarkering og nordpil, snitt A-A, fire fasader, kotehøyder, tegningshode, målestokkstrek, PDF og DXF). JLo valgte å hoppe over runden med nummererte åpne spørsmål for tegningsarkene. DNT Oslo og Omegn-logo i tegningshodet. Påtegning på arket (egne mål, merknader med pil, fritekst). Møbelbibliotek med 22 møbler (hytteinventar inkl. Jøtul F 602, og sanitær), galleri, verktøy Inventar (I), i plan, 3D, ark og IFC (IfcFurniture, IfcSanitaryTerminal). Fundament (G): ringmur, stripemur, såle, peler.
Jøtul F 602: 320 × 540 × 637 mm fra jotul.com (enhetene var feilmerket der). Røykrør og sikkerhetsavstander er ikke tegnet, må kontrolleres mot monteringsanvisningen.

Flere etasjer og dekker (bjelkelag, etasjeskiller, betong) er på plass (3. desember 2026).

Kjente begrensninger: ingen trapper eller åpninger i dekker, terreng bare som bakkelinje, tak i én etasje om gangen, buer i DXF-polylinjer blir rette, plansymboler for vindu er enkle, IFC-import mangler. Tegningsark: romtekster kan overlappe veggene i små rom, DXF (R12) har ikke strektykkelser (fargene på lagene skiller dem), runde stolper og piper er bokser i fasadene.

## Neste steg (prioritert av JLo)

1. Installerbar nettapp (PWA) med arbeidsmappe i OneDrive/SharePoint, nylig brukte filer og automatisk lagring. Sjekk først med sysadmin at installasjon av nettapper og mappetilgang er tillatt i Edge. Siden er publisert på https://dntoslo.github.io/tegne/. MCP-server venter.
2. Trapper og åpninger i dekker, terreng, BRA etter NS 3940. Møbelbiblioteket utvides etter JLos ønsker (målene er vanlige standardmål og bør kontrolleres mot DNTs hytter).

## Testcase: Slettningsbu sikringshytte

Se `docs/slettningsbu-maal.md` og `referanse/`. Originaltegningene (DWG fra 1996) ligger ikke i repoet, som er offentlig. I stedet ligger en forenklet plan i mm, 1:1, i `eksempler/Slettningsbu sikringshytte plan.dxf`, laget av programmet (`DNTTegn.planDXF()`, Fil → Eksporter plan som DXF). Den lages på nytt av `tests/test_tegningsark.py`.
Repoet er offentlig og publiseres med GitHub Pages fra `main` (rotmappa). Ikke legg inn personopplysninger, e-postadresser eller interne tegninger. Commit med GitHubs noreply-adresse (satt i repoets lokale git-config).

## Repo

GitHub: `dntoslo/tegne` (remote `origin`, gren `main`).
