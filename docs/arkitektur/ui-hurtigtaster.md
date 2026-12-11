# Visninger, vinduet, snapping, felt og fokus, hurtigtaster

Hvordan grensesnittet er laget. Brukerens liste over hurtigtaster står i `hjelp/bruksanvisning.md` (oppdater den og kjør `python tools/lag_hjelp.py` når tastene endres). Felt og fokus i panelet er **fryst**: ingen nye tilstander, kritiske feil rettes.

## Hovedvisninger

- `mainView` er plan, found, slab, roof, d2 (2D-tegningene, se `tegning2d.md`) eller sheet (i `026_snap.js`, sammen med `SNAP`). Fanene `#modes [data-mv]` øverst, verktøystolpen `#tools` til venstre i planen.
- Knappene har `data-in` (visningene de vises i) og enten `data-t` (verktøy), `data-k` (`verktøy:type`, f.eks. `roof:shed`), `data-free`, `data-fm` (flytt i fundament/dekke) eller `data-sa` (påtegning på arket).
- `setTool()` utleder visningen (found, slab, roof gir sin visning, et verktøy som ikke finnes i visningen gir plan), `setMainView(v)`, `syncPal()` (kalles også fra `renderProps`). `setTool` beholder bare det som kan velges i visningen (`selectableIn`, `VIEW_KINDS`), og vindusmarkering bruker det samme.

## Vinduet

- Planen fyller `main`, og panelet (`aside`) flyter over til høyre. `#v3` (3D) har en knapperad `#v3bar` med skjul (`#b3Hide`), forstørr (`#b3Big`, flytter `#v3` inn i `main` over planen) og skjul panel (`#bPanelHide`, `#bPanelShow` henter det). På tegningsarket og i 2D-visningen skjuler `layoutUI` 3D i `#v3` (klassen `no3`: bare knapperaden med «Skjul panelet» står igjen) uten å endre `UI3`, så valget står når du går tilbake (`showSheets` og `d2ViewSwap` kaller `layoutUI(false)`).
- Tilstanden `UI3 {v3:'small'|'hidden'|'big', panel}` lagres i localStorage `dnttegn.vis`, og `layoutUI()` (06) setter `PANEL_R` (bredden panelet dekker) og CSS-variabelen `--pr`, som `fit()`, `#hud`, `#sheetWrap` og `SHEET_PAD.r` bruker. Under 900 px bredde ligger panelet under planen.
- `05_panels.js`: egenskapspanel og verktøymenyer, vindusoppsett (`winLayout`) og SVG-forhåndsvisning.
- Uten utkast starter programmet blankt, `?eksempel` i adressen åpner Slettningsbu (testene bruker det).
- 3D: `warm3D` tegner 3D i hvert bilde de første 5 sekundene (kjent feil 41 i `known-bugs.md`). K = 3D og fasader (`cycle3D`, Shift+K motsatt).

## Snapping og mål i planen

- `SNAP` (pkt, hjorne, midt, vegg, linje, grid, step), lagret i localStorage `dnttegn.snap`, `setSnap()`.
- `snap()` i 04: endepunkter, hjørner i veggomrisset (`wallCorners`, ref `{wp,i}` så mål følger veggen), midtpunkter, rutenettpunkt, rett vinkel/treff på vegg, på vegg, på linje. Med rutenett på rundes frie punkter og lengder langs rette vinkler til `SNAP.step`.
- Mål i planen: `dimOffFor` legger mållinjen på linje med andre mål i samme retning (8 px), og målverktøyet fester til punktene andre mål måler mellom. Retning på mål i planen kan overstyres (Tab).
- `03_plan.js`: canvas-tegning av planen, treff (`hitAny`), markering (vindu/kryss). `04_tools.js`: verktøytilstand `TS`, vegg-kjede, Flytt/Roter med basispunkt (`act`), gjentak med nytt tall (`lastOp`), mus og tastatur, statuslinje.
- Kantene på dører og vinduer (begge veggflater og senterlinjen) er endepunkter i `snap()`. Hjørnene i møbler (`furnShape`, høyst 12) og firkantede stolper gir bare direkte treff (`nol`, ikke «på linje med»).
- `openAlign(w,raw,hw,skip)`: dør eller vindu på linje. Midten mot midten av åpninger i parallelle vegger, kantene mot kantene på dem og mot vegghjørner, innen 10 px. Brukes av `openHover` (verktøyene D og N) og drag av åpning. `hover.oguide` gir den røde stiplede linja (03).

## Felt og fokus

- Hurtigtaster blokkeres bare når man skriver i et tekstfelt (`typingInField`), ikke i avkrysningsbokser og knapper.
- Felles feltregler i `05_panels.js` (window capture, før arkets tastebehandling): Enter i et tekst- eller tallfelt bekrefter, Esc setter tilbake verdien fra fokus (`_v0`), begge slipper fokus og går ikke videre til hurtigtastene. Nedtrekkslister slipper fokus ved change (`bindForm`), knapper etter klikk (også Angre, Gjør om og Tilpass). Enter på en knapp med fokus trykker knappen og går ikke til hurtigtastene.
- Hoppes panelet over mens et felt har fokus, tegnes det når feltet slippes (`propsStale`). Under en change fra et panelfelt (`inPropsChange`) venter omtegningen til fokus har landet, så Tab til neste felt virker. Panelet tegnes heller ikke mens en museknapp er nede i det (`propsPtr`). Står fokus på en knapp eller avkrysningsboks (Tab fra et felt), tegner `propsLater` panelet og setter fokus tilbake på samme element (`focusKey`), mens et felt eller en liste med fokus venter til det slippes.
- `_ok` i `bindForm` er siste godtatte verdi, og en avvist verdi settes tilbake til den med en gang. `numField` gjør det samme for tallfelt med egen behandling. Tomt eller ugyldig tall i `bindForm` og etasjehøyden gir «Skriv et tall» og settes tilbake. Avvist endring fra Tab, S eller nedtrekksliste gir melding fra `run` og tegner panelet på nytt (ingen sidefeil).
- Esc etter piltaster i et tallfelt tar bort stegene feltet lagret, også når verdien er tilbake der den var, og henter gjør om-lista fra før feltet (`_h0`, `_f0` fra focusin, `undoTo(n,f)`). Har API-et endret modellen mens feltet hadde fokus (`apiTouch`, telles av `DNTTegn.run` og `load`), tas ingen steg bort.
- Tekstvinduet (`textEd`) lagrer bare når noe er endret (tall sammenlignes som tall, og `numIn` avviser tomt felt). Tab går rundt mellom feltene, og har de mistet fokus, lukker Esc vinduet og Enter lagrer. Klikk utenfor i planen eller på arket lagrer og lukker, og klikket brukes ikke til noe annet. Ctrl+S, Ctrl+O og Ctrl+P lagrer teksten og går videre. Dobbeltklikk åpner tekstvindu for tekst, rom, mål og takvinkel i planen. `dlgOpen()` tar med dialogene (også innspillskjemaet), så hurtigtastene står i ro.

## Hurtigtaster (felles regler i keydown i `04_tools.js` og arkets keydown i `08_sheet.js`)

- Visninger: V plan, G fundament, B dekker, R tak, A tegningsark (A igjen går til `prevView`). Visningstastene virker også fra arket.
- Samme verktøytast to ganger beholder verktøyet. Mellomrom = Velg i visningen du står i (`toSelect`). Esc avbryter i rekkefølge: act, frihånd (fullføres), M-valg, mål, veggkjede, dra, frihånd av, Velg, markering.
- Tab = type (`CYCLE`, og `cycleSel` på et valgt element, kan angres). S = side eller måte (`sideKey`: klikklinje, dørens hengsel og slag `doorPos`, vinduets hengsel, mønets retning, rund/firkantet, inntil vegg, frihånd). U = under (eller over) det største bygget (`underAll`). Q = roter (møbler valgt: 90°). I = Inventar, J = romskille, E = trapp, H = utsparing.
- Piltaster låser retning (`lockBy='arrow'`, samme tast låser opp, slippes etter neste punkt). Shift låser mens den holdes (`lockBy='shift'`).
- Backspace tar bort siste punkt i frihånd, veggkjeden og målet. Ctrl+Z mens du tegner vegger tar bort siste vegg i kjeden.
- Høyreklikk virker når knappen slippes uten å dra (`rightClick`), ellers panorerer høyre og midtre knapp.
- Backspace sletter bare i Velg (og i fundament og dekke uten frihånd), Delete i alle verktøy.
- Ctrl+Z midt i `act`, en draging (`dragging()`), et mål (`dimSt`), M-valg i fundament eller en påtegning på arket avbryter bare det. Gjør om nektes (melding) midt i veggkjede, frihånd, mål eller påtegning.
- Mens noe dras, gir bokstaver, mellomrom, Tab og PgUp/PgDn bare meldingen «Slipp musa først», og `lostpointercapture` avbryter draget. Tab, S, U og Q midt i en flytting gir bare en melding.
- Dobbeltklikk på et mål med Mål-verktøyet glemmer målet første klikk startet.
- Ctrl+A velger alt i visningen (`selectAllInView`). Ctrl+S, Ctrl+Shift+S, Ctrl+O, Ctrl+P (PDF), F1 (hjelp).
- Tastene på arket står i `ark.md`, grep i `dekker-grep.md`, mønelinjen i `tak.md`, trapp og utsparing i `trapper.md`.
- Q (10. desember 2026): i dør- og vindusverktøyet `qPlace` (døra: neste hengsel og slag i `SW`, vinduet: bytter hand). Med valg der alt er `qTurnable` (møbler, trapper, dører uten åpning uten dør) `turnEls` (dører via `doorTurn`). I inventarverktøyet dreier `qPlace` `TS.furn.ang` 90°. I trappeverktøyet bare en melding. Ellers Roter.

## Kopier i planen (Ctrl+M)

- Bare inventar, dører og vinduer (`canCopy`, `copyEls` i `02_core.js`, kommandoen `copyElements`). Vegger, tak og fundament kopieres ikke (JLo 11. des 2026).
- `planCopyTool` setter Flytt med `d2copy` (samme flagg som Ctrl+M i 2D, nullstilles i `setTool`). Ctrl ved klikket på basispunktet i Flytt gjør det samme for ett klikk.
- `startCopy` lager kopiene med en gang inne i en transaksjon og flytter dem som i Flytt (`act.pcopy`, `prepGroup` på kopiene, så dører og vinduer settes i nærmeste vegg underveis). `finishCopy` gir `endTx('copyElements',{ids: originalene, dx, dy})`. Null avstand, eller en dør eller et vindu som havner mer enn 800 mm fra en vegg, avbryter med `cancelTx`. Esc (`cancelAct`) tar bort kopiene og velger originalene igjen.
- Knappen «Kopier (Ctrl+M)» står i panelet for møbler, åpninger og flere valgte (når noe av det kan kopieres). Testen er `tests/test_kopier.py`.

## Omvisning og Hjelp-menyen (`076_tur.js`)

- **Hjelp** (`#helpMenu`, summary `#bHelp`) er en meny som Fil og Snapp: Vis meg rundt (`#bTur`), Guide: kom i gang (`hjelp/tutorial-anneks.html`), Guiden som PDF (`hjelp/tutorial-anneks.pdf`), de to filmene (`hjelp/dnt-tegn.mp4` og `hjelp/dnt-tegn-claude.mp4`) og Bruksanvisning (`hjelp/`). Lenkene åpnes i ny fane. F1 åpner fortsatt `hjelp/`. Esc og klikk utenfor lukker menyen. Headeren har z-index 7, over panelet (6), så menyene til høyre ikke havner bak panelet.
- **Omvisningen** (`turStart`, `turSlutt`, stegene i `TUR_STEG`): et lag over hele vinduet (`#turLag`) tar musa, en ramme (`#turBoks`) går rundt elementet steget peker på og dimmer resten med `box-shadow`, og kortet (`#turKort`) står ved siden av, innenfor vinduet (regnes på nytt ved `resize`). Steg uten mål står midt i vinduet. Et steg kan ha en reserve (`alt`, `xAlt`) når målet ikke synes, for eksempel knappen Panel når panelet er skjult.
- Tastene fanges i capture-fasen på `window` (`keydown` og `keyup`) og når ikke programmet: Enter og pil høyre neste, pil venstre tilbake, Esc avslutter, mellomrom trykker knappen i kortet som har fokus.
- Omvisningen kjører ingen kommandoer. Steget med `vis:'roof'` bytter til Tak for å vise at verktøyene skifter med modulen. Visning, verktøy, valgte, etasje og `prevView` lagres før byttet og settes tilbake når du går til et annet steg eller avslutter (`turBytt`, `turTilbake`).
- **Første besøk**: `turHilsen` viser et lite kort nederst (Ny i DNT Tegn? Vis meg rundt) 1,5 s etter oppstart, én gang (`localStorage` `dnttegn.tur`, settes også når omvisningen startes). Ikke når `navigator.webdriver` er satt (testene), i en ramme, med noe i adressen (`?eksempel`, `#…`) eller med et vindu åpent. `turHilsen({tving:true})` viser det likevel.
- Testkrok: `DNTTegn._tur` (`start`, `slutt`, `hilsen`, `state`). Test: `tests/test_omvisning.py`.
