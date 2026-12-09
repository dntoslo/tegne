# Dekker og grep på hjørner og kanter

Kant inner, `slabRaise` og `slabLower` står i `etasjer.md`.

## Dekker (`src/0295_slab.js`)

- `SLAB_KINDS`: bjelkelag, betong. `slabOutline()` (fotavtrykk av veggene, `edge` inner/outer, eller `paths` for frihånd), `slabSolids()` i høyde over 1. etasje, `joistDir()` (grader eller auto over korteste spenn), `joistLines()` bjelkenes senterlinjer (planen, panelet og API-et).
- I snittet er bjelkelaget ett felt i riktig tykkelse, uten bjelker.
- Dekkevisning (B) virker som fundamentvisningen (se `fundament.md`): frihånd, M flytter, dekker kan dras.
- `apiAfter` advarer om et nytt dekke i en etasje som alt har et.
- API: `addSlab {kind:'bjelkelag'|'betong', wall|walls|pts, lvl, thick, top, edge:'inner'|'outer', jh, jb, cc, dir:'auto'|grader, floor}` (edge inner er standard: ytterveggene under går til overkant), `updateSlab`, hjelper `DNTTegn.slab(id)`.

## Grep (`src/0296_grip.js`)

- `GRIP[kind]` beskriver figuren til en type element (`rings`, `detach`, `write`, `min`, `view`, `tools`). I dag `slab`, `sopen` (utsparinger, ikke trappens hull) og `furn` (egne møbler med form rektangel eller fri form, `edit`-kroken `gripEd`, se `vegger-mobler.md`). Fundament på frihånd kan få grep ved å legge til en oppføring (ønske i `known-bugs.md`).
- `slab`: omrisset fra `slabOutline`, mot klokka, og `slabDetach` gjør et dekke som følger veggene, om til frihånd. `slabDetach` setter `under:1` i 2. etasje og over: dekket ligger fortsatt på ytterveggene under (`slabInner`, `slabEdgeWalls`, hakk, ny overkant, kant, sletting og IfcSpace som for et dekke på vegger), og det gjør også `updateSlab` med `pts` på et dekke på vegger. Dekker tegnet på frihånd (hems) har ikke `under`.
- `shapeEdit` (move, add, edge, remove), `shapeClean` (hjørner under 1 mm slås sammen), `shapeResult` (kontroll: minst tre hjørner, areal, krysser ikke seg selv, `shapeTouch`: ingen hjørner eller kanter oppå hverandre med mindre de var der fra før, en kant flyttes ikke forbi motsatt side, og en figur som snur når et hjørne flyttes, legges mot klokka med hjørnet på samme indeks, `shapeKeep`). `sArea` gir fortegnet areal.
- `gripEl`, `gripList`, `hitGrip`, `drawGrips` og `GSEL` (valgt hjørne, gjelder så lenge det ligger der det lå, `gripSel`).
- Musa i 04 (`gripDown`, `gripStart`, `gripMove`, `gripEnd`, `gripClick`, `gripTyped`): `drag.type='grip'`, beginTx ved første bevegelse, ett angresteg `editShape` ved slipp, ugyldig figur forkastes med melding, og `opGrip` gir gjentak med nytt tall.
- Bruk: dra hjørne, dra midtpunkt (nytt hjørne, klikk = midt på), Ctrl og dra midtpunkt (kanten parallelt), klikk hjørne og Delete (tar det bort), Esc slipper hjørnet før dekket. Shift låser retningen under draget, men ikke for en kant (piltast gir melding). Tall tas med Ctrl nede mens noe dras. Esc, Ctrl+Z og `lostpointercapture` midt i et drag løser opp låst retning.
- Etter Delete på et hjørne gir neste Delete melding (`GSEL.gone`, `gripGone`), ikke sletting av dekket. `redoLast` setter tilbake forrige resultat når et nytt tall avvises.
- API: `editShape {id, op:'move'|'add'|'edge'|'remove', i, to, d, ring}` (indeksene i `DNTTegn.slab(id).pts`, kant i = hjørne i til i+1, `d` utover), på dekker, utsparinger og møbler.
- Test: `tests/test_grep_dekke.py`.
