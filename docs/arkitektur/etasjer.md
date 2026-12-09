# Etasjer, etasjehøyder, kjeller og dekker innenfor ytterveggene

Les dette før du endrer `setLevelZ`, `addLevel`, `deleteLevel`, `updateLevel`, `floorCtx` eller `slabRaise`/`slabLower` (alt i `src/02_core.js`). Hva som er et bygg (`buildingsOn`) står i `bygg-fotavtrykk.md`.

## Etasjer i modellen

- `M.levels` [{id, name, z}] (z = gulv over 1. etasjes gulv), alltid nedenfra og opp. Vegger, stolper, tekst, rom, møbler, mål, dekker og tak har `lvl`. Åpninger følger veggen, fundament hører til den nederste etasjen (`L0()`).
- Høyder på elementene er fra etasjens gulv. 3D, ark og fasader legger til `lvlZ()` (wallProfile, roofFrame F.H, stolper, møbler, åpninger).
- `curLvl` er etasjen som vises (UI-tilstand, ikke i modellen). Nye elementer får `newLvl()`, og `lvl` i API-et kan være id eller navn (en etasje som ikke finnes, gir feil).
- Geometri som henger sammen (endsAt, tHost, tJoins, prepGroup, placeOpening, rom) gjelder bare innen samme etasje.
- Planen viser `here(liste)` og etasjen under som grå skisse.
- Rom nummereres per etasje (101…, 201…, 001… i kjelleren, `floorNo`). IFC: én IfcBuildingStorey per etasje.
- `LG()` er 1. etasje (nederste etasje med z over -0,5, ellers den øverste), `L0()` den nederste. `floorNo(id)` = etasjenummer fra 1. etasje (romnummer 001, 002 … for 0, -101 … for -1, `nextRoomNr`).
- `planKey(lv)`: planen til `LG()` heter `plan` på arket. `planKeys(g0)` flytter påtegning og `vp` når en annen etasje blir 1. etasje.
- Gulvet i 1. etasje er nullpunktet (`updateLevel` nekter å flytte det). `updateLevel` krever z under 0 for en kjeller og over -0,5 fra 1. etasje og opp.
- Fundamentvisningen viser alltid den nederste etasjen (`L0()`, kjelleren når den finnes). `postsOn(lv)` gir stolper og piper i etasjen, også piper fra etasjene under som går gjennom den.
- Snittmarkeringen i planen bruker etasjens utstrekning (`cutLine(lv)`), og et automatisk snitt flyttes ut av vegger det ellers ville gått på langs i (`cutFree`).
- `setLevel` nuller `lastOp`, så et nytt tall ikke endrer etasjen man kom fra.

## Etasjehøyder: hva som følger med

- `setLevelZ(l,z)` flytter etasjene over like mye og strekker vegger og stolper i etasjen under som nådde dekket og står under et dekke i etasjen (`underSlab`, `wallUnder`: midtpunktet i dekkets omriss eller innen halv veggtykkelse + 20 mm fra kanten).
- Piper fra etasjene under som går opp gjennom gulvet, forlenges like mye, men bare når de går opp gjennom etasjen (under et dekke, inne i et lukket bygg eller under et tak i etasjen eller over). Dekker med overkant ulik 0 regnes med.
- Vegger og stolper som når gulvet, følger etter `floorCtx` (regnes ut først når noe når gulvet):
  - Et bygg (`buildingsOn` i etasjen under) følger når det har noe av etasjen over seg: et dekke som overlapper (også en hems eller et dekke tvers over, `polysOverlap` med `insidePts`, så et L ikke gir falske treff), vegger over, rundt eller rett over veggene, eller tak over de fleste veggene.
  - Da følger også vegger som henger fast i det (skjermvegg, levegg, `att`) og innervegger og stolper inne i det. Innervegger og stolper hører til det innerste bygget de står i (`innermost`), så en bod inne i en hall og innerveggene i et uthus som en levegg treffer, står i ro med sitt bygg.
  - Vegger som ikke lukker et bygg (glipe, carport), følger samlet når noe i etasjen er over dem eller inne i dem. Det som selv står under noe i etasjen, følger (`over`).
  - For vegger som ikke er et bygg (de har ikke fotavtrykk) er et punkt inne når det er omsluttet av veggene i én veggruppe (`enclosed`, seksten retninger, der én kan slippe ut gjennom en glipe), aldri av vegger fra flere bygg, så et tun mellom byggene står i ro. Greinene `b.fp?…:enclosed(…)` i `inFp` og `hitsB` trengs for dette. Arealet for en gruppe uten fotavtrykk er boksen rundt veggene (`box`).
  - Stolper regnes med halve bredden, så en stolpe inntil veggen følger.
  - Regel (JLo): et uthus eller en terrassestolpe ved siden av står i ro, også når etasjen over bare har en hems. Er etasjen helt tom, følger alle som når gulvet.
- `addLevel` med z bruker `setLevelZ`, og flytter tak på etasjen under opp til den nye etasjen (følger de kopierte ytterveggene). Piper inne i takets omriss som gikk over raftet, forlenges like mye. Tak som også lå på innervegger, flyttes (innerveggene tas bort fra taket). Nye etasjer får første ledige navn «n. etasje», og ett dekke per bygg. `addLevel` løfter ikke veggene under et tak som blir stående (melding).
- `deleteLevel` flytter hvert tak ned for seg når veggene under ikke har tak, korter inn piper i det, og melder om tak som slettes. Den gjør dekker i andre etasjer som lå på veggene, om til frihånd, flytter taket ned når etasjen under har vegger på samme sted og ikke eget tak, og flytter påtegning og `M.sheet.vp` fra `plan-<id>` til `plan` når 1. etasje slettes.
- `updateSlab` med ny underkant strekker vegger og stolper under som nådde dekket.
- `addLevel` og `deleteLevel` fester endene av fløyer til veggene i den nye etasjen (`wingRemap`, se `tak.md`).

## Kjeller

- `addLevel {below:1}` (`addLevelBelow`) legger en etasje under den nederste (`unshift`), med negativ z (standard 2400 + thick under underkant av gulvet over), kopi av ytterveggene som `gm` (`type`), etasjeskiller i gulvet i etasjen over (`lvl` = den, `walls` = kjellerveggene, edge inner, `slabRaise`, ikke når det alt ligger et dekke der) og fundamentet flyttet ned.
- `foundMove`: fundamentet følger kjellerveggene via `map`, ellers `foundDetach`, og fast `top` flyttes. Bare fundamentet under bygget flyttes: på vegger når én av veggene er en yttervegg, på frihånd når det ligger under omrisset av ytterveggene (`lvlArea`, `freeIn`). En stripemur under en levegg eller et fundament ved siden av står i ro, og et på frihånd med overkant tom får fast overkant der det står. Regel: kjeller-flyttingen av fundament utvides ikke uten konkret behov.
- `setLevelZ` på en kjeller kaller `setLevelUp` (den gamle `setLevelZ`) på etasjen over og flytter så alle etasjene ned igjen (`foundShift` for fast `top`), så etasjen over står i ro og kjellerveggene strekkes. `foundShift(dz,ids)` flytter bare fundamentet under etasjene som flyttes. `carried` i `setLevelUp`: en vegg som en vegg over med base under 0 står på, strekkes også.
- Er 1. etasje slettet og bare kjellere igjen (alle under 0), flyttes den øverste som en kjeller (opp til høyst 0), og `addLevel` over gir 1. etasje på z 0.
- `deleteLevel` på den nederste kjelleren flytter fundamentet opp (`foundUp`, vegger på samme sted).
- `foundTop` tar med etasjehøyden (frihånd: veggene i `L0()`), og `foundBot` går `depth` under overkanten når den ligger under terreng minus `depth`.
- Fasadene viser bare det som er over terreng når en etasje ligger under 0 (`aboveGround`, testkrok `DNTTegn._facade(e)`), og kotene under terreng tas ikke med (`koteMarks` med `above`). I snittet stopper terrenglinja ved ytterflaten av kjellerveggene (`terrainCut`, testkrok `DNTTegn._section()`). Gulvplata i 3D ligger under `L0()`.
- «Ny etasje under» i etasjelista (`__nyu`) og Prosjekt (`newlvlb`, `newLevel(true)`).
- Test: `tests/test_kjeller.py`.

## Dekker innenfor ytterveggene (kant inner)

- Nye dekker har kant `inner` i alle etasjer, også etasjeskilleren fra `addLevel`. Eldre filer har `edge` lagret og åpnes uendret.
- `slabInner(s)` (inner, på vegger, 2. etasje eller over). `slabEdgeWalls(s)` gir ytterveggene i etasjen under langs kanten (midtpunktet innen halv veggtykkelse + 20 mm fra omrisset, eller en del langs kanten lengre enn veggtykkelsen + 40 mm, `wallSpans` deler senterlinjen i kant, naer, inne og ute).
- En slik vegg som også ligger inne under dekket (mot en bod, inne i et L), får et hakk der: `slabNotches()` (bufret) gir bitene, `wallProfile` (3D, ark, kledning) senker toppen til underkant av dekket, og IFC deler veggen i flere `IfcExtrudedAreaSolid`. IfcSpace stopper under underkant av et dekke på vegger i etasjen over.
- `slabRaise` (fra `addLevel` etter kopieringen av veggene, og `addSlab`) setter veggene som når opp i dekket, til overkant, så gulvet i etasjen over ligger der det gjorde. Innervegger stopper under dekket.
- `updateSlab` lar ytterveggene ved overkant følge overkanten (ny tykkelse flytter bare innerveggene), og bytte av kant flytter dem til overkant (inner) eller underkant (outer) med melding.
- `deleteLevel` og sletting av dekket (`delElement`) setter dem ned til underkant igjen (`slabLower`). `slabLower` og bytte til outer lar veggene stå når et annet dekke med kant inner holder dem oppe (`slabHeld`).
- Panelet sier fra når ytterveggene langs kanten stopper under et dekke med kant inner (`slabLow`, eldre filer). Panelet: «Innenfor ytterveggene» og «Oppå veggene under», med forklaring.
- `setLevelZ` tar dette med uten egen kode (`wallUnder` tar med halv veggtykkelse). Frihånd og kant outer endrer ingen vegger.
- Dekket i en etasje viser til veggene i etasjen under, som det hviler på.
- Test: `tests/test_dekke_innenfor.py`.
