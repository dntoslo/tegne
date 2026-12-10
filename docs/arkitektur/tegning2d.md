# 2D-tegninger

Egne 2D-tegninger uten kobling til etasjene, bestilt av JLo 10. desember 2026. Planen og trinnene står i `docs/plan-2d-modul.md`. Trinn 1 (datamodell, kommandoer, målebenk), 2a (visningen) og 2b (tegneverktøyene) er bygget. DXF inn (3), arket (4) og bakgrunn (5) gjenstår.

## Datamodell (`src/0299_d2.js`, kommandoene i `CMD` i `02_core.js`)

- `M.drawings`: `{id 'd…', name, sheet 0|1, layers {navn: {on, w, lt}}, cur, bg null|{lvl}}`. Laget `0` finnes alltid. `w` er `cut`, `vis` eller `thin` (som `LW` på arket), `lt` er `''`, `dash` eller `dashdot`.
- `M.draw2d` (k `d2` i `LISTS`, sist): `{id 'y<n>', dwg, ly, kind, lt?, w?, grp?}` med geometrien `line {a, b}`, `pline {pts [{x, y, bu?}], closed}`, `circle {x, y, r}`, `arc {x, y, r, ang, sw}`, `text {x, y, s, h, ang, al}`. `lt` og `w` på streken går foran lagets.
- Id-ene er løpenummer (`M.d2seq`, `d2Id`, `d2Grp`), fordi `uid()` kan kollidere med titusenvis av streker. `d2Migrate` retter løpenummeret opp etter de høyeste id-ene i fila.
- `d2Build(p, o, dw)` kontrollerer og lager en strek (brukes av `add2d`, `add2dMany`, `update2d` og `d2Migrate`). Et lag som ikke finnes, lages.
- `lvlOf` gir `'d2'` for en strek, så den aldri er på en etasje: `onLvl`, `here`, Ctrl+A og vindusvalg i planen tar den ikke med. `selectableIn` slipper den ikke gjennom i andre visninger.
- `findEl` slår opp `y…` i et `Map` (`d2Find`), som lages på nytt når lista er byttet eller har endret lengde. `delete` sletter 2D-streker i én runde gjennom lista.
- Flytt og Roter: `prepGroup` legger punktene inn (`d2Pts`). Bue og tekst dreies med (`rot`), sirkelen ikke.
- `deleteDrawing` tar med strekene, påtegning med visningen `tegning-<id>` og `M.sheet.vp['tegning-<id>']`. `deleteLevel` tar bort en bakgrunn i etasjen.
- Lagnavn sjekkes med `d2HasLy` (egne nøkler), og navn som finnes i `Object.prototype` (`__proto__`, `toString` …) avvises (`d2LyName`). En gruppe-id `z<n>` fra brukeren flytter løpenummeret (`d2GrpArg`).
- En 2D-strek kan bare være valgt i visningen `d2`, og bare i tegningen som vises (`pruneSel`, `selectableIn`). I `d2` kan ikke noe annet være valgt.
- Innspill legger ikke ved 2D-tegningene (`fbModelCopy`). `saveDraft` sier fra én gang når utkastet i nettleseren blir for stort. Logglinja kortes til 2 000 tegn.

## Visningen (trinn 2a, `src/04b_d2view.js`)

- Hovedvisningen `d2` (Y, knappen 2D). `curDwg` er tegningen som vises (UI-tilstand i `0299_d2.js`, ikke i modellen). `changed()` setter den til første tegning når den er borte (angret, slettet, ny fil). `loadModel` nullstiller.
- Zoom per tegning: `D2VIEW[id]`, og planens zoom i `D2VIEW._plan`. `d2ViewSwap(fra, til)` kalles der `mainView` endres (`setMainView`, `setTool`, `showSheets`). `setDrawing(id)` bytter tegning (PgUp/PgDn, `#lvlSel`, panelet). `fit()` går til `d2Fit()` i `d2`.
- Tegning: `drawNow` går til `drawD2()`. Strekene samles i én `Path2D` per bredde og strektype i mm (`d2Paths`, lagret til `D2VER` økes i `changed()`), og strekes med transformasjonen til visningen. Det valgte strekes rødt oppå (`D2H`). Tekst tegnes i skjermpunkter. Bulge i polylinjer gir ekte buer (`d2Bulge`, positiv mot klokka som i DXF).
- Treff og valg: `hit2d` (nærmeste innen 6 px), `band2d`, `d2Expand` (hele grupper). `d2Down` erstatter `downSelect`, `downMove` og `downRotate` i `d2`. Strekene kan ikke dras med musa (flytt med M).
- Flytt og Roter bruker den vanlige `act` (`startMove`, `startRot`, `finishAct`, skrevet tall, Shift og piltaster). Kopi (Ctrl+M, eller Ctrl ved første klikk) setter `act.copy`. `finishAct` går da til `d2FinishCopy`, som legger modellen tilbake og kjører `copy2d`.
- Snapping: `snap()` går til `snap2d()` i `d2` (endepunkt, midtpunkt, sentrum, kvadrant, rutenett, 45° fra forrige punkt, låst retning). `exclude` gjøres om til et `Set` én gang per liste (`d2ExSet`). Etter endepunktene: skjæring mellom rette stykker nær musa (`d2Segs`, `d2SegX`, kind `skjaer`, høyst 60 stykker), punktene i det som tegnes, så på streken (`d2On`, kind `paa`, slås av med «På vegg» i Snapp-menyen).
- Romlig indeks (trinn 2b): `d2Index(dw)` er et rutenett over strekene på synlige lag i tegningen som vises, med ruter på omtrent to ganger snittavstanden, og strekene som dekker over 64 ruter i en egen liste. Laget på nytt når `D2VER` eller `M.draw2d` endres. `d2Near(dw,p,tol)` gir kandidatene til `hit2d` og `snap2d`.
- Tegneverktøyene (trinn 2b): `d2line` (L, Tab: polylinje, `D2T.pline`), `d2rect` (K), `d2circle` (C), `d2arc` (B, Tab: med senter, `D2T.arcC`), `d2text` (X). `D2D` holder punktene som er klikket og, i linjekjeden, id-ene til linjene (`back`) så Backspace kan angre dem. `d2Add` lager streken med `add2d` på `dw.cur`. Skrevne tall går til `d2ApplyTyped` fra `applyTyped`, og `lockSrc`, `typing`, høyreklikk, dobbeltklikk og Ctrl+Z ser etter `D2D`. Forhåndsvisningen (`d2Preview`) strekes rødt stiplet i `drawD2`. Panelet `panel2dTool` har lag for nye streker og innstillingene for verktøyet. `d2SnapFrom` gir punktet snappingen regner rett vinkel fra (ingen for firkanten og punktet på buen, senteret for slutten av buen med senter). `d2Flush` (fra `setTool` og `setDrawing`) lagrer en polylinje som er i gang, som Enter. `undo` midt i tegningen går til `d2Back`, `redo` og Delete venter til tegningen er avsluttet. Buevinklene (`ang`, `sw`) lagres med 6 desimaler, og buen gjennom tre punkter regner vinklene fra det avrundede senteret, så endepunktene treffer punktene. Testene står i `tests/test_2d_verktoy.py`.
- Taster: `d2Key` kommer etter vakten for drag i keydown og tar PgUp/PgDn, Ctrl+M, Tab, M, Q, G og Shift+G, L, K, C, B og X, og Enter, Esc og Backspace mens noe tegnes. V, A, F, tall, Enter, Esc, Mellomrom, Delete og piltaster går videre til de vanlige. Andre bokstaver gir en melding. På arket gir Y 2D-visningen.
- Panelet: `panel2d` (tegningene og lagene), `panel2dOne` (én strek), `panel2dMulti` (lag, strektype og bredde på alle, med `runBatch`). `#lvlSel` viser tegningene i `d2` (`renderLevels`).
- 3D bygges ikke på nytt mens strekene flyttes (`changed(true)` i `d2`), og bygges når du går ut av `d2`. Angre i `d2` bytter ikke etasje (`showUndoLvl`).

## Målebenk (`tests/test_2d.py`, 10. desember 2026)

20 000 linjer i én tegning, Chromium i testen: `add2dMany` omtrent 2 s med overføringen, flytt, dreie og kopiere 5 000, slette 10 000 og angre 15 til 80 ms, omtrent 200 MB etter 50 angresteg. Kopi ved skriving i angre trengs ikke nå. Arket er målt (`DNTTegn.sheets()`), men strekene kommer først på arket i trinn 4, så den målingen må gjentas da.

Visningen med 20 000 linjer (trinn 2a): omtrent 70 ms per bilde når musa beveges over tegningen og 100 ms per bilde når alt flyttes med M. Det holder nå. Romlig indeks for treff og snapping kommer i trinn 2b.
