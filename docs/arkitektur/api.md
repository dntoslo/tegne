# Kommandoer, angre og API-laget

Argumentene til hver kommando skrives ett sted: `src/argumenter.json` (gruppe, beskrivelse og retur per kommando, og type, standardverdi, gyldige verdier og beskrivelse per argument, `som` for arv i `update…`, `_felles` for `lvl`). `python build.py` setter inn `CMD_ARGS` øverst i index.html og kjører `tools/lag_api.py`, som lager argumentdelen av `mcp/dnt_tegn_mcp/api.md` (mellom markørene START og SLUTT, resten er skrevet for hånd) og `mcp/dnt_tegn_mcp/args.json` (MCP-serveren). `tests/test_api_dok.py` (i `--rask`) feiler når noe ikke er i takt, eller når en kommando i `CMD` mangler i `src/argumenter.json` (trinn I i `docs/plan-forenkling.md`, 9. desember 2026).

## Kommandoer og transaksjoner (`src/02_core.js`)

- All endring av modellen går gjennom `CMD` via `run()` eller en transaksjon (`beginTx` … `endTx(cmd,args)`), slik at angre, logg, rom (`syncRooms`) og romskiller (`splitFollow`) virker. `runBatch()` kjører flere som ett steg.
- `cmdRun` kjører kommandoen. Kommandoer kan legge en melding i `cmdNote`, som `run()` viser.
- `run()`, `endTx()` og `runBatch()` lager ikke angresteg når modellen er uendret (`lastNoop`, `sameModel`). Gjentak med nytt tall etter en slik operasjon (`lastOp.noop`) gjøres fra det som står nå, uten `hist.pop()`.
- `undoTo(n)` går tilbake til angresteg n uten gjør om (Esc i et felt etter piltaster).
- Angre og gjør om bytter til etasjen som ble endret (`showUndoLvl`, også etasjer med ny høyde eller nytt navn), men blir stående når noe i etasjen som vises, ble endret.
- `changed()` (07) tegner alt på nytt etter en endring.
- Gruppeflytting: `prepGroup/applyGroup`. Mål: `linGeom`, `setDimValue`. `addDim` avviser mål uten `p1` og `p2` (og `c` for vinkel).
- `postOk` krever mål over 0 for målene formen bruker (pipe: `dia`, rund stolpe: `w`, firkantet: `w` og `d`) og overkant over underkant. Verktøypanelet for stolper avviser det samme.

Kommandoene: `addWall, updateWall, moveEndpoint, moveWall, rotateWall, moveSelection, rotateSelection, addOpening, updateOpening, addDim, updateDim, setDimValue, addRoof, updateRoof, addPost, updatePost, addText, updateText, addRoom, updateRoom, findRooms, delete, setName, setType, setSite, setSheet, addFurn, updateFurn, addAnnot, updateAnnot, addFound, updateFound, addMaterialNotes, addLevel, updateLevel, deleteLevel, addSlab, updateSlab, editShape, addSlabOpening, updateSlabOpening, addStair, updateStair, deleteType, addRoomSplit, updateRoomSplit` (fasit: `DNTTegn.commands`).

## API-laget

- `CMD_ARGS` (fra `src/argumenter.json`) lister argumentene til hver kommando (`!` = påkrevd). `DNTTegn.run` og `batch` kaller `apiCheck` (manglende argumenter gir feil, ukjente gir advarsel i `apiWarn`) og `apiAfter`. Musa og panelene går utenom.
- `apiAfter` advarer når ytterveggene går med klokka eller hver sin vei (`ringDir`), for dører i slike vegger, og om et nytt fundament (samme type), dekke (samme etasje) eller tak (ikke fløy) der det alt finnes et.
- Feilene sier hvilket argument og hva som er gyldig (`typeErr`, `roofKindErr`, `overIn`, `wallsIn`, `numArg`, `isPt`), og flagg tolkes likt (`flag`: true/false, 1/0, '1'/'0', 'true'/'false').
- `DNTTegn.batch([{cmd,args}])`: flere kommandoer som ett angresteg, alt eller ingenting. `"$n"` i args byttes med resultatet fra steg n talt fra 1, også inne i objekter og lister, `"$$n"` gir teksten. `DNTTegn.run` gjør `"$$n"` om til `"$n"` som `batch`.
- `lvl` i nye elementer kan være id eller navn (`newLvl`). Bytt etasje med `DNTTegn.level(id)` før du tegner i den, eller oppgi `lvl`.

## Hjelpere på `window.DNTTegn` (`src/07_io.js`, utvidet i `src/08_sheet.js` med arket, hjelperne for elementene og testkrokene)

`batch`, `summary()` (box = ytterflaten av veggene, senter = senterlinjene, `ulagret`, `floor`), `saveDraft()`, `switched()`, `note()` (meldingen og advarslene), `last()` ({melding, advarsler}), `args()` (CMD_ARGS, `!` = påkrevd), `undo()`, `redo()`, `file()`, `blank()`, `busy()`, `model()`, `selection()`, `select(ids)`, `load(model)`, `toIFC()`, `loadDXF(text)`, `roomAt(x,y,lvl)`, `view('N'|'S'|'E'|'W'|'3d')`, `mainView('plan'|'found'|'slab'|'roof'|'sheet')`, `snap({pkt,hjorne,midt,vegg,linje,grid,step})`, `fit()`, `sheets()`, `toPDF()`, `toDXF()`, `planDXF()`, `showSheets(on)`, `furniture()`, `furn(id)`, `foundation(id)`, `example()`, `level(id)`, `levels()`, `slab(id)`, `roof(id)`, `stair(id)`, `slabOpening(id)`, `stairRules()`, `roomSplit(id)`.

Testkroker begynner med `_` (`_geo`, `_facade`, `_section`, `_sectionPolys`, `_scr3`, `_hoverSplit`).

## Kortversjon av argumentene

Fullt i `src/argumenter.json` og `mcp/dnt_tegn_mcp/api.md`. Elementvise detaljer i temafilene.

- Etasjer: `addLevel {name, z, copyWalls:1, slab:1, thick, type, below}`, `updateLevel {id, name, z}`, `deleteLevel {id}` (`etasjer.md`).
- Veggtype: `setType {key, name, t, c, ext, skjerm, clad, cladW}` (ny nøkkel lager ny type og krever navn), `deleteType {key}` (bare når ingen vegger bruker den). Kledning: `setType {key, clad, cladW}`, `updateWall {id, clad}` ('' = som veggtypen), `setSheet {pattern}` (`vegger-mobler.md`).
- `addFurn {type, shape, x, y, ang, w, d, h, dia, pts, z, name, label, color, wall, inntil, offset, side, lvl}` (`vegger-mobler.md`).
- `addFound` (`fundament.md`), `addSlab` og `editShape` (`dekker-grep.md`), `addRoof` og `updateRoof` (`tak.md`), `addStair` og `addSlabOpening` (`trapper.md`), `addRoomSplit` (`rom-romskille.md`), `addAnnot` og `setSheet` (`ark.md`).

## Filer og oppstart (`src/07_io.js`)

- DXF-import (underlag), IFC4-eksport, filer (`loadModel` avbryter flytting, draging og frihånd før den nye modellen settes, `LOADED` i 02 merker modellen før og etter, for `switched()`).
- `unsaved()` og `markSaved()`: `SAVED_MARK` er angresteget da tegningen sist ble åpnet med `loadModel` eller lagret. `unsaved()` teller også endrede veggtyper (`typesEdited`).
- Oppstart: utkast i localStorage `dnttegn.v2.utkast`, ellers blank (`?eksempel` åpner eksempelet).
