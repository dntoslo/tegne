# Utredning: 2D-modul for frihåndstegning med CAD inn og ut

Status: utredning, ikke startet (10. desember 2026). Bestilt av JLo etter innspill fra en bruker.

**Valgt av JLo 10. desember 2026:** A alene er ikke interessant. Gamle tegninger må kunne importeres i den nye modulen som streker man kan endre, og brukes som utgangspunkt for nye tegninger. Det betyr B (DXF inn som 2D-elementer man kan velge, flytte, endre og slette). A blir eventuelt bare en del av B. Hvor 2D-tegningene hører hjemme: **egne 2D-tegninger uten kobling til planen** (JLo 10. desember 2026). Det kan være nyttig å kunne legge planene inn som bakgrunn i 2D-modulen.

## Ønsket

Tegne fritt i 2D, hente utsnitt av det til tegningsarkene, og importere og eksportere CAD-filer (DWG eller DXF), for å jobbe videre på gamle tegninger og tegninger fra andre.

## Det som finnes i dag

- **DXF inn som underlag** (`parseDXF`, `flatten` i `07_io.js`): linjer, polylinjer, sirkler, buer, tekst og blokker leses, legges som grått underlag i planen med lag som kan slås av og på, og musa fester seg til strekene. Underlaget lagres i `.dnt.json`. Det kan ikke endres, og det kommer ikke på arket.
- **DXF ut** (`toDXF`, `planDXF`): hele arket i papirmm, eller planen i mm 1:1, R12 med lag.
- **Påtegning på arket** (`M.annots`): tekst, merknad, mål og nå linje, firkant og sirkel per tegning. Dette er allerede en liten 2D-modul, men den hører til en visning av modellen.
- **DWG** kan ikke leses eller skrives. DWG er et lukket format. De frie bibliotekene (LibreDWG, GPL) er store, og lisensen passer dårlig med et program som skal være lisensfritt og bakes inn i én fil.

## Tre måter å gjøre det på

### A. Underlaget på arket (minst)

Et DXF-underlag kan legges på arket som egen tegning (visningen `underlag`), med målestokk, utsnitt (rektangel i modellmm) og lagene som er slått på. Påtegning (linje, firkant, sirkel, tekst, mål) legges oppå med verktøyene som finnes.

- Gir: gamle tegninger på arket, med rettelser og tekst oppå, i PDF og DXF.
- Gir ikke: endre strekene i den gamle tegningen.
- Omfang: lite. `sheetViews` får en visning til, `flatten` gir strekene, påtegning virker som før.
- Risiko: lav. Rører ikke modellen.

### B. Egen 2D-tegning (frihånd) som elementtype

Ny liste `M.draw2d` (id-prefiks `y`): linjer, polylinjer, sirkler, buer og tekst med lag, strektype og etasje. Tegnes i planen med egne verktøy, kan velges, flyttes, roteres, kopieres og slettes som andre elementer (gjennom `CMD`, med angre). Kommer med i planen på arket og i DXF. DXF-import kan legge strekene inn som slike elementer i stedet for som underlag («Gjør underlaget redigerbart»).

- Gir: tegne og rette fritt, gamle tegninger blir redigerbare, alt havner på arket.
- Gir ikke: at strekene blir vegger, dører og rom. De er bare streker.
- Omfang: middels til stort. Etter regelen for nye funksjoner: datamodell, kommandoer, argumenter, plan, valg, arket, panel, test. I tillegg verktøy for linje, bue og trim, og festing (som finnes).
- Risiko: middels. Mange nye verktøy i planen, som er det området der feil oftest oppstår. Interaksjonen på arket er frosset, så verktøyene bør ligge i planen.

### C. Fra 2D til modell (størst)

Som B, og i tillegg «gjør disse strekene til vegger»: to parallelle linjer blir en vegg med tykkelse, åpninger i dem blir dører og vinduer.

- Gir: gamle tegninger blir modeller.
- Omfang: stort og usikkert. Gjenkjenning av vegger fra streker blir aldri helt riktig, og hver tegning trenger opprydding.
- Risiko: høy. Bør vente til B har vært i bruk en stund.

## DWG

Ingen av løsningene leser DWG direkte. Det praktiske er at DWG lagres som DXF i programmet den kommer fra (AutoCAD, DWG TrueView er gratis, ODA File Converter er gratis å laste ned). Det skrives i bruksanvisningen. Å bake inn en DWG-leser anbefales ikke (lisens og størrelse).

## Byggeplan (10. desember 2026)

Laget av tre uavhengige utkast (minst mulig først, risiko først, brukeren først). En dommer vurderte dem mot koden, slo dem sammen, og en kritiker gikk gjennom resultatet. Rettelsene fra kritikken er tatt inn. Ikke startet. JLo svarte på spørsmålene 10. desember 2026 (se «Svar fra JLo» til slutt), og svarene er tatt inn i planen.

**Kort:** hver 2D-tegning er en egen tegning uten kobling til etasjene. Den tegnes og endres i en ny hovedvisning, **2D-tegning** (tasten Y). Strekene er vanlige elementer i modellen, så angre, Flytt, Roter og Slett virker som ellers. DXF leses inn som streker man kan endre. En etasjeplan kan legges inn som grå bakgrunn som man kan feste seg til, men ikke endre. En 2D-tegning kan legges på tegningsarket som en egen tegning, og kommer da med i PDF og DXF.

### Datamodell

- `M.drawings` (utenfor `LISTS`, som `M.levels`): `{id 'd…', name, sheet 0|1, layers {navn: {on, w 'cut'|'vis'|'thin', lt ''|'dash'|'dashdot'}}, cur, bg null|{lvl}, src null|{file, k, off {x,y}}, view}`. Laget `0` finnes alltid. `view` husker utsnittet per tegning. Importerte tegninger får `sheet 0`, nye tomme `sheet 1`. Målestokk og plass på arket i `M.sheet.vp['tegning-<id>']`.
- `M.draw2d` i `LISTS` som `d2`, sist i lista, id `'y'+M.d2seq++` (løpenummer, ikke `uid()`, som kan kollidere ved titusenvis av id-er). Felt `{id, dwg, ly, kind, lt?, w?, grp?}` og geometri:
  - `line`: `a`, `b`
  - `pline`: `pts [{x, y, bu?}]`, `closed` (bulge per punkt)
  - `arc`: `x, y, r, ang, sw` (sw 360 = sirkel). Bue er et eget objekt med eget verktøy (JLo).
  - `text`: `x, y, s, h` (mm i tegningen), `ang`, `al`. MTEXT deles i én tekst per linje.
- Strekene har ingen `lvl` og skal aldri med i planen: `selectAllInView`, `bandSelect`, `selectableIn`, `here`, `hitAny` og løkkene over `LISTS` med `onLvl` hopper over `d2` utenfor 2D-visningen (ellers gir `lvlOf` dem den nederste etasjen). Heller ikke i 3D, IFC, rom eller bygg.
- `migrate`: tomme lister, kjente `kind`, gyldige punkter, `dwg` som finnes, lag som mangler opprettes, `d2seq` rettes opp, `bg` mot en etasje som ikke finnes blir null. `deleteLevel` setter `bg` til null. `loadModel` og `blank` nullstiller `curDwg`.
- Kommandoene ligger i `CMD` i `02_core.js` (ny fil `src/0299_d2.js` har bare funksjoner: leseren og hjelpere), argumentene i `src/argumenter.json` (gruppe «2D-tegning»):
  - `addDrawing`, `updateDrawing`, `deleteDrawing` (sletter strekene, `vp` og påtegning for tegningen), `layer2d`
  - `add2d`, `update2d`, `copy2d` (Forleng og `importDXF` er tatt ut, se Trinn)
  - Grupper (JLo: blokker fra DXF velges som én ting): `grp` på strekene i gruppen, og `group2d {ids}` og `ungroup2d {grp}` for å lage og løse grupper selv. Klikk velger hele gruppen. Flytt, Roter og Kopier tar gruppen med, og `copy2d` gir kopien en ny `grp`.
  - Flytt, Roter og Slett gjennom `moveSelection`, `rotateSelection` og `delete`. `prepGroup` får en gren for `d2` (punktene som `{o, p0}`, bue og tekst med `rot`).
- Ytelse: `findEl` slår opp `y…` i et `Map`, `delete` har en samlet gren med `Set`, `exclude` blir `Set`. `logCmd` og `LOG` lagrer en forkortet `importDXF`. `saveDraft` sier fra når lagringen i nettleseren er full. Innspill tar ikke med 2D-tegningene.

### Visningen og verktøyene

- Ny hovedvisning `d2` med knapp og tasten **Y**. PageUp og PageDown blar mellom tegningene. Panelet uten noe valgt: tegningene (ny, gi nytt navn, slett), «Med på tegningsarket», bakgrunn og laglista (av/på, tykkelse, strektype, gjeldende lag). Med noe valgt: lag og tallfelt.
- En avgrenset gren først i `keydown` og i musehendelsene for `d2`, etter vakten for drag. Den tar bokstaver, tall, Backspace, Enter og Tab selv, så veggkjeden (`typing`, `applyTyped`, `chainBack`, `cycleType`) ikke brukes. V, A og F slipper gjennom.
- Tastene som på arket: **L** linje i kjede (Tab: polylinje), **K** firkant, **C** sirkel, **B** bue (start, slutt og et punkt på buen, eller midtpunkt, radius og vinkler skrevet inn), **X** tekst, **G** grupper det som er valgt (Shift+G løser gruppen), **M** flytt (Ctrl: kopi), **Q** roter, Delete, Ctrl+A, Esc og mellomrom. Skrevne lengder og låst retning som ellers.
- `hit2d` og vindusvalg (fra venstre helt inne, fra høyre berørt). `draw2d` med én `Path2D` per lag og strektype. `snap2d` med endepunkt, midtpunkt, sentrum, kvadrant, skjæring og på strek, med en romlig indeks per tegning.
- Grep på endene og nodene er bygget etter JLos ønske.

### DXF inn

- Filen leses som bytes og dekodes før kommandoen: `$ACADVER` under AC1021 som 8-bits tegnsett, nyere som UTF-8. Testtegningen viser at `$DWGCODEPAGE` ikke kan stoles på: den sier ANSI_1252, men Ø og Å i tekstene er lagret som 0x9D og 0x8F, altså DOS-tegnsettet cp850 (tegningen er laget i DOS-tiden). Leseren teller bytene i tekstene: 0x86, 0x8F, 0x91, 0x92, 0x9B og 0x9D uten 0xE5, 0xE6 og 0xF8 gir cp850, ellers windows-1252. Dialogen før import viser et par tekster, og tegnsettet kan byttes der. `\U+XXXX`, `%%c`, `%%d` og `%%p` oversettes. Underlaget leses på samme måte, så «Gjør til 2D-tegning» fra underlaget også får æøå.
- Ny leser `parseDXF2` beholder rekkefølgen på gruppekodene (bulge), lagtabellen og hopper over papirrommet. Den gamle `parseDXF` og `flatten` (underlaget) står uendret.
- LINE, LWPOLYLINE og POLYLINE (med bulge), CIRCLE, ARC, ELLIPSE og SPLINE (som polylinje), TEXT, MTEXT og synlige ATTRIB, SOLID. INSERT og DIMENSION sprenges med felles `grp`, lag 0 arver laget fra innsettingen, speiling snur buene. Ekstrusjon (0,0,-1) speiles. HATCH er av som standard. Det som hoppes over, telles i meldingen.
- Teksthøyden deles på 0,72 ved import og ganges med 0,72 ved eksport (versalhøyde), så den ikke krymper.
- Enhet fra `$INSUNITS`, ellers `guessK`. Langt fra origo (over 1 km): flyttes til 0,0, forskyvningen i `src.off`.
- Dialog før import: lagliste med antall elementer, der lag kan velges bort. Advarsel over 20 000 elementer, avvises over 60 000.
- Menyvalget «Importer DXF som 2D-tegning» og knappen «Gjør til 2D-tegning» i underlagspanelet. Ett angresteg. DWG lagres som DXF først (DWG TrueView eller ODA File Converter).

### Planen som bakgrunn

`bg {lvl}` velges i panelet. `drawBg2d` tegner `viewPlan(100,true,lvl)` grått under strekene, bufret til modellen endres, og tåler at etasjen er borte. Man fester seg til endepunktene i den, men kan ikke velge eller endre den. En importert tegning rettes inn mot planen med Ctrl+A og Flytt eller Roter med basispunkt. Bakgrunnen kommer ikke på arket.

### Arket og eksport

- `sheetViews` legger hver tegning med `sheet 1` til som visningen `tegning-<id>` (`view2d` med `mkDraw`, lag som er av tas ikke med, laget heter `2D_<lag>`, påtegning med `drawAnnots`). Målestokk, plass, valg av ark, PDF og DXF virker da som for de andre tegningene. Interaksjonen og panelet på arket endres ikke. Avkrysningene for mål og tekst gjelder 2D-tegningen som andre.
- `addAnnot` godtar visningen `tegning-<id>`. Tegningshodet får «2D-tegning» under Innhold.
- `toDXF` tar med 2D-lagene i lagtabellen, med navn renset for R12 (store bokstaver, Æ AE, Ø OE, Å AA, høyst 31 tegn).
- DXF 1:1 av én tegning (JLo: må finnes, lokale koordinater holder): ekte LINE, ARC, CIRCLE, POLYLINE og TEXT i mm, med koordinatene slik de er i tegningen. Forskyvningen fra importen legges ikke tilbake, og `src.off` trengs ikke. Knapp i panelet og `DNTTegn.draw2dDXF(id)`.
- Advarsel når en stor tegning legges på arket.

### MCP

`dnt_tegn_skjermbilde` får visningen `2d`. `dnt_tegn_modell` og `dnt_tegn_oversikt` gir antall streker per tegning i stedet for alle strekene. Import av en DXF fra disk via MCP er ikke med i første omgang. Ny MCP-versjon.

### Trinn

Status 10. desember 2026: alle trinnene er bygget (1, 2, 3 arket, 4 bakgrunn og 5 DXF inn). Bakgrunnen viser planen som på arket uten mål, «Les inn DXF» ligger i 2D-panelet, og importerte tegninger er ikke på arket før det krysses av (JLo). Trinn 1, 2a og 2b er bygget (se `docs/arkitektur/tegning2d.md`), og etter JLos ønsker også snapping som i planen, fyll (dekkende og skravur med farge, kantlinje og avstand), merknad med pil, linjeskift i tekst og grep på endene og nodene.

**Forenklet 10. desember 2026 (JLo):** Forleng (E, `extend2d`) er tatt ut. Trinn 4 kommer før trinn 3, fordi det ikke avhenger av DXF inn. Bakgrunnen kommer før DXF inn, fordi man kan ville tegne detaljer som skal passe med planen uansett om man har en DXF. Trinn 6 er delt ut på hvert trinn (dokumentasjon og MCP følger med koden). Det som står under Datamodell, DXF inn og Arket og eksport ovenfor, gjelder med disse endringene.

1. **Datamodell, kommandoer og målebenk.** Bygget.
2. **Visningen og verktøyene.** Bygget.
3. **Arket, PDF og DXF ut (S til M), tidligere trinn 4. Bygget 10. desember 2026.** `view2d(dw,k)` gjør strekene om til det `mkDraw` har (linje, flate og tekst) med samme geometri som skjermen (`d2Poly`, `d2Arrow`, `d2NoteTxt`, `hatchSegs`). Dekkende fyll med fargen, skravur i svart. `sheetViews` tar med tegningene med `sheet 1`, `addAnnot` godtar `tegning-<id>`. Lagnavnene renses for DXF (`dxfLay`), og lagtabellen i `toDXF` lages fra elementene. DXF 1:1 per tegning lages som `planDXF` (gjennom `toDXF`), ikke med egen skriver: buer og sirkler blir polylinjer (ekte ARC og CIRCLE på bestilling). Avkrysning «Med på tegningsarket» og knappen «DXF 1:1» i panelet, «2D-tegning» under Innhold, `dnt_tegn_skjermbilde` med 2D. Ingen advarsel for store tegninger. Felles skravuravstand for skjerm og ark. Død kode fjernes.
4. **Planen som bakgrunn (S til M), tidligere trinn 5 uten Forleng.** `drawBg2d` og valget i panelet, med festing til endepunktene. Se «Planen som bakgrunn».
5. **DXF inn (M), tidligere trinn 3, forenklet.** Ingen `parseDXF2`, ingen dialog, ingen egen kommando. Fila leses som bytes: AC1021 og nyere som UTF-8, eldre som windows-1252, og cp850-tegnene (å, æ, ø) byttes etterpå når bytene viser cp850. Det samme gjelder underlaget. `parseDXF` beholdes (bulge i POLYLINE legges til), og en ny vandrer `d2FromDXF` etter mønster av `flatten` lager strekene. Ett `grp` per INSERT og DIMENSION på øverste nivå. Ugyldige elementer sorteres bort med `d2Ok`, så `beginTx`, `addDrawing`, `add2dMany`, `endTx` med en kort logg. Enhet med `guessK`, lag slås av i laglista etterpå. ELLIPSE, SPLINE, HATCH, SOLID, ATTRIB, ekstrusjon og bulge i LWPOLYLINE telles og hoppes over (known-bugs). Én testfil laget med ezdxf til `tests/ut/`, og rundtur med DXF 1:1 (geometri, ikke antall, siden buer blir polylinjer). `dnt_tegn_modell` og `dnt_tegn_oversikt` gir antall streker per tegning. DWG til DXF i bruksanvisningen.

Tatt ut: Forleng, `parseDXF2`, dialogen før import og valg av tegnsett, kommandoen `importDXF`, `src.off`, advarselen for store tegninger på arket, egen DXF-skriver, importtesten med 50 000 linjer.

Utsatt, bare på bestilling: trim og offset, speile og skalere, blokker beholdt som blokker, bakgrunnen på arket, strekfarger og farget skravur på arket, ekte ARC og CIRCLE i DXF ut, at streker blir vegger (C). Foreslått lagt i Frys-lista etter DXF inn, fordi CAD ikke har noen naturlig slutt.

### Risiko

- **Minne og fart:** angre kloner hele modellen per steg. Måles i trinn 1 før noe annet bygges.
- **Taster og mus** i `04_tools.js`, der feil oftest oppstår. Grenen for 2D ligger først og er avgrenset.
- **DXF-særheter** uten en ekte fil å teste med.
- **Filstørrelse:** `.dnt.json` og utkastet i nettleseren (omtrent 5 MB) blir store med mange streker.
- **Personvern:** gamle tegninger er interne. De skal ikke i repoet, i testfilene, i eksemplene eller i innspill.

### Svar fra JLo (10. desember 2026)

1. **Testtegning:** en plan fra 1993 (DXF, AutoCAD 2004-format) ligger lokalt hos JLo, ikke i repoet. Den har omtrent 1 200 elementer i modellrommet og 1 600 når blokkene er sprengt: LINE, TEXT, INSERT, ARC, LWPOLYLINE og CIRCLE, 32 lag, 14 blokker (dører, pil, pipe og anonyme blokker med streker), 16 speilede dører, ingen bulge, ingen papirrom og ingen ekstrusjon. `$INSUNITS` er 0, og tegningen er i mm i målestokk 1:50 på et A1-ark med ramme og tegningshode (omtrent 42 × 30 m). Æ, ø og å er lagret i DOS-tegnsettet cp850. Den er liten nok til at grensene og ytelsen ikke er noe problem for denne fila. Målebenken med 20 000 streker gjelder større tegninger.
2. **Blokker:** som én ting der det går. Lag grupper.
3. **DXF ut:** må kunne eksporteres 1:1, men bare med lokale koordinater.
4. **Tastene** er greie.
5. **Bue** skal være et eget objekt (tasten B i 2D-tegning).
