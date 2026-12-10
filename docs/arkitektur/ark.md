# Tegningsark, snitt, fasader, påtegning, PDF og DXF

Kode: `src/08_sheet.js` (lastes etter `07_io.js`, så bare funksjonsdeklarasjoner herfra kan brukes ved oppstart), logoen i `src/09_logo.js`. Interaksjonen på arket (hjulzoom, dra, påtegning) er **fryst**: ingen utvidelser, kritiske feil rettes.

## Geometri og visninger

- `sceneFaces()` gir modellen som plane flater (vegger fra `wallProfile`, karmer, tak, stolper, møbler og kledningsmønster bare når de bes om). `hlr()` finner synlige linjer i en ortografisk visning (og bare det bak snittplanet), `cutSection()` lager snittflater.
- Visningene (`viewPlan/viewSection/viewFacade`) gir tegneelementer i modellmål. `buildSheets()` plasserer dem på A3/A2/A1 med ramme, tegningshode og målestokk.
- `sheetSVG`, `toPDF` (egen PDF-skriver, Helvetica/WinAnsi) og `toDXF` (R12, mm på papiret, lag per strektype) skriver de samme elementene. `DNTTegn.planDXF()` (Fil → Eksporter plan som DXF) gir planen i mm, 1:1.
- `unionRings` slår sammen omriss (gir listen uendret når polygon-clipping kaster en feil). `mainAxis` gir hovedretningene for bygget.
- Plan på arket: automatiske målkjeder, romtekster, snittmarkering og nordpil. Kotehøyder (`koteMarks`), takvinkel målsettes på snitt og fasader.
- DXF (R12) har ikke strektykkelser (fargene på lagene skiller dem), og buer i polylinjer blir rette. Runde stolper og piper er bokser i fasadene. Romtekster kan overlappe veggene i små rom.

## Snitt

**Regel (JLo):** snittet er enkelt. Ingen automatiske høydemål (fri høyde, gesims og møne legges på manuelt med Mål på arket ved behov). Ingen møbler (`M.sheet.furnSec` gjelder bare fasadene), ikke kledningsmønster, bjelkelag som ett felt i riktig tykkelse. Ikke rom og romskiller. Trapp som i dag, ikke utvid.

- Det som bare finnes for snittet: gulvstreken i den nederste etasjen uten eget dekke, glasstreken i åpninger som snittet går gjennom, `terrainCut` (terrenglinja stopper ved ytterflaten av kjellerveggene) og fyllfargene.
- Snittet: `cut.dir` (across eller along), `cut.pos` (mm fra ytterveggen eller tom) og `cut.flip` i `M.sheet`. Snittmarkeringen i planen: `cutLine(lv)` og `cutFree` (se `etasjer.md`).
- Testkroker: `DNTTegn._section()`, `DNTTegn._sectionPolys()` (de fylte flatene). Test: `tests/test_snitt_enkelt.py`.
- Hvorfor: `docs/plan-forenkling.md` avsnitt 5.

## Fasader

- Fire fasader N/Ø/S/V. Fasadene viser bare det som er over terreng (`aboveGround`, testkrok `DNTTegn._facade(e)`). Inventar på fasadene: `M.sheet.furnSec` (standard av).
- Kledningsmønster fra `029_clad.js` (se `vegger-mobler.md`), `M.sheet.pattern`. `materialNotes()` og kommandoen `addMaterialNotes` lager merknader med `auto:'mat'` på fasadene og erstatter de forrige.

## Påtegning (`M.annots`)

- `kind` text/note/dim og figurene `ANN_FIGS` line/rect/circle (10. desember 2026, `a` og `b`: linje fra a til b, firkant med motsatte hjørner, sirkel med midtpunkt a gjennom b, tegnes av `annFig` som 64-kant på lag SYMBOL). `view` = plan, snitt, skjema eller `fasade-<himmelretning>`. Koordinater i visningens modellmål: plan = x/y, snitt og fasader = vannrett posisjon og høyde z. `h` = tekststørrelse i mm på papiret. `DNTTegn.sheets()[i].place` gir visningene og koordinatområdet deres.
- Mål på arket har `mode` a (langs punktene), h (vannrett) eller v (loddrett). Ved klikk velges retningen automatisk som i CAD (`autoDimMode`: mållinje over/under punktene gir h, til siden gir v), eller fast i panelet. `DIM_WORDS` og `nextOf` (026) gir samme ord og rekkefølge for målretning overalt.
- Merknad med pil: dra pilspissen (`p`), teksten (`q`) eller streken (begge). Pilspissen ligger i visningens modellkoordinater og står i ro når arket organiseres om, men følger ikke etter hvis bygget flyttes.
- Linjeskift (10. desember 2026): tekst og merknad kan ha `\n` (Shift+Enter i tekstvinduet, i panelet og i feltet for ny tekst). `mkDraw().text` deler teksten i én tekst per linje, 1,4 × høyden under hverandre, og en merknad med flere linjer står midt på `q`. Gjelder alt som går gjennom `D.text`.
- Festing på arket (`annSnap`): ender av alle streker, også andre påtegninger, og målepunktene på mål (midt i markeringsstrekene). `alignDim` legger mållinjen på linje med andre mål i samme retning innen 2 mm på papiret.
- API: `addAnnot {view, kind:'text', p, s, h}`, `{view, kind:'note', p:pilspiss, q:tekst, s}` eller `{view, kind:'dim', a, b, off, mode:'a'|'h'|'v'}`, `updateAnnot`.

## Tegningene på arket og innstillinger

- `M.sheet.vp[visning] = {scale, x, y, s, ark, dims, text}` (målestokk per tegning, fast plass: øvre venstre hjørne i mm på ark nr. s). `buildSheets()` legger faste tegninger først, så tegninger med `ark` (1, 2 …) på sitt ark (`spot`, `sh.full` gir advarsel når de ikke får plass), og fyller resten inn rundt dem og tegningshodet (`TB_W`×`TB_H` = 120×46 mm, uten målestokkstrek). Bare tomme ark til slutt fjernes, så ark 4 gir fire ark.
- `dims: 0` tar bort alt på lag MAAL i den tegningen (også mål på arket, koter og takvinkel). `text: 0` tar bort tekst fra modellen (rom, møbelnavn, tekst), ikke påtegning eller SYMBOL. Filtrene brukes i `sheetViews`, ikke for skjemaet.
- Dør- og vindusskjema (`M.sheet.schedule`): `schedTypes` samler like åpninger (`schedKey`) i typene D1 … og V1 …, `viewSchedule` lager tabellen (visningen `skjema`, i papirmm × målestokk, uten målestokktekst), og `schedTags` setter typen ved hver åpning i planene. `DNTTegn.openingSchedule()`.
- Trappene i planen (`viewPlan`): `stairsOn(lv)` gir trappene fra etasjen under først og trappene som starter i etasjen sist, hver med hvit bunn (`stairArea`). Tegnes etter stolper og før møbler. DXF hopper over hvit fyll.
- I Velg dras en tegning (`vDrag`, `vDragPos` fester til kantene på de andre), og panelet har lista «Tegninger på arket» (`viewList`).
- `setSheet {vp:{snitt:{scale:50}}}`, `{vp:{plan:{x:30,y:20,s:0}}}`, `{vp:{plan:{x:''}}}` (auto igjen), `{vp:null}` (alt tilbake).
- Arkinnstillinger i `M.sheet` (tegningshode, format, målestokk, kote for gulv, snitt `cut.dir/pos/flip`, `autoDims`, `userDims`, `pattern`, `furnSec`), standard i `SHEET_DEF`.
- `setSheet {owner, addr, gnr, kommune, drawn, date, rev, nr, format:'A3'|'A2'|'A1', scale:20|50|100|200|500, kote:'1052,3'|'', autoDims, userDims, pattern, furnSec, vp, cut:{dir:'across'|'along', pos:mm fra ytterveggen|'', flip}}`.
- Påtegning og `vp` for planen i 1. etasje heter `plan` (`planKey`, se `etasjer.md`).

## Tastatur og mus på arket

- L linje, K firkant, C sirkel (`isFig`, to klikk, Tab gir bare en melding). X tekst, S bytter mellom tekst og merknad med pil (P gir bare en melding), T mål, M flytt med basispunkt (påtegning, eller hel tegning via `ANN.mv`), F tilpass, Tab målretning eller tekststørrelse (også på valgt påtegning). Esc og høyreklikk avbryter punktene, så verktøyet, så markeringen. Backspace tar bort siste punkt (`ANN.pts`, basispunktet `ANN.mv`), og Delete og Backspace sletter aldri midt i en påtegning. Tall og Enter svelges på arket. Visningstastene virker også fra arket, modellverktøy (W, D, N osv.) gir bare en melding.
- Med Tekst aktiv åpner klikk på en påtegning eller en tekst fra planen tekstvinduet, med merknad bare påtegninger (`annGuard` hindrer dobbel tekst). Dobbeltklikk (`sheetDbl`, to trykk på samme sted innen 450 ms, begge uten verktøy, `lastSheetDown.m`) på påtegning, romnavn (`room` på tekstelementet), tekst fra planen (`tx`) og tegningshodet (`sh.tb`) åpner tekstvindu.
- Ctrl+Z mens en påtegning eller tegning dras (`annDrag`, `vDrag`), avbryter draget.
- Figurer (`annFig`): line, rect og circle med `a`, `b`, og friform `poly` med `pts` (O, lukkes på første punkt innen 1,5 mm eller med Enter). rect, circle og poly kan ha `fill`: `white` (hvit fyll med `cover`, i DXF som SOLID med ACI 255) eller `hatch` (`hatchSegs`, 45° med 2 mm på arket, lag SKRAVUR, merket `hatch` så `annSnap` hopper over dem). `annUpd` gir argumentene til `updateAnnot` etter flytting. `edge: 0` (bare med fyll, Kantlinje i panelet, `ANN.edge` for en ny figur) gir fyllet uten omriss (`w: 0`). Fyllet tas bort, så tas `edge` bort.
- Farge (`M.sheet.color`, `setSheet color`): `viewPlan` fyller veggene per veggtype (`T(w).c`, union per farge), søyler `COL_POST` og lukkede møbler med fargen fra 3D (`furnColor(f)`, feltet heter nå bare Farge). Ikke i plan-DXF i 1:1. PDF bruker RGB, DXF får nærmeste ACI (`aciOf`, farget blir ikke grå). Flatene i planen som får farge, er merket `col` (bare de får ACI, ikke snittet). `earClip(r,true)` bruker riktig retning på ringen og gjelder bare `cover` og `col`. Resten av DXF-en bruker den gamle retningen, så den er uendret (se known-bugs). Skravurstrekene fanger ikke klikk (`annAt`), bare kanten gjør det.
- Påtegningsverktøyene står i paletten til venstre (`#tools [data-sa]`, 01_head.html), ikke i panelet (JLo 10. desember 2026). `panelSheet` viser bare feltene for verktøyet (`ANN.mode`) eller den valgte påtegningen når en av dem er aktiv, og ellers tegningene (`viewList`) og innstillingene for arket (`#sheetForm`).
- Er en påtegning valgt, viser panelet dens tekst og innstillinger (ikke feltet for ny). Arket tegner panelet med `propsSoon`, så fokus på en knapp eller avkrysningsboks blir stående.
- Musehjulet zoomer arket (`SZ`) rundt punktet under musa (står musa ved siden av arkene, holdes nærmeste punkt på arket nærmest musa i ro, og første runde plasserer alltid, så luften bak passer). Første steg gjør arket venstrestilt (klassen `zoomed` på `#sheetWrap`), og `sheetPlace` regner ut luft (padding) og rulling for hver retning, med luft foran som aldri blir større enn boksen. Grunnbredden `sheetBase` holdes fast mens man zoomer. Når vinduet endrer størrelse, henter `sheetNorm` arket inn igjen. `sheetFit` fjerner luften og klassen. Bildeteksten over arket brytes ikke (ellers hopper arket). Kandidat til forenkling.

## Logo

`09_logo.js`: DNT Oslo og Omegn-logoen (JPEG, base64) til tegningshodet. Lages av `python tools/lag_logo.py` fra `referanse/dnt-oslo-og-omegn-logo.png`, ikke rediger for hånd. PDF bruker bildet, DXF (R12) får en rød flate med navnet.

Tester: `tests/test_tegningsark.py` (lager `eksempler/Slettningsbu sikringshytte plan.dxf` med `--skriv-repo`), `tests/test_inventar_paategning.py`, `tests/test_tegning_markering.py`.
- 2D-tegninger på arket (10. desember 2026): visningene `tegning-<id>` og kopiene `tegning-<id>.<k>` fra `view2d`, med utsnitt (`vp.clip`, Beskjær), se `tegning2d.md`.
