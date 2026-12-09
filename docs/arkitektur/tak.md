# Tak, fløyer, skjæring og valm

Kode: `roofFrame` og `roofSection` i `src/02_core.js`, fløyer og skjæring i `src/0297_roof.js`, `wallTop` i `src/06_3d.js`, verktøyet i `src/04_tools.js`. Bakgrunn og fase 2 og 3 (arker, halvvalm, forslag til fløyer): `docs/plan-tak-i-vinkel.md`. Tak i vinkel er **fryst**: ingen nye varianter, kritiske feil rettes.

**Regel:** tak uten `ridge` skal gi nøyaktig samme geometri som før. En gruppe skjæres bare når minst én fløy har `ridge`. Test: `tests/test_tak_regresjon.py` mot `tests/ref/tak_regresjon.json` (`--lag` lager referansen på nytt).

## Tak som følger veggene

- Tak følger veggene i `walls`. `ang` = mønets retning. `over.g1` er gavlen ved u = 0.
- `NOT_RECT` er meldingen når et tak legges på vegger som ikke er et rektangel (`notRect`).
- M på et tak som følger veggene, gir melding. Takverktøyet velger taket som finnes (`roofOver`) i stedet for å lage duplikat. `apiAfter` advarer om et nytt tak (ikke fløy) der det alt finnes et.
- Tak i én etasje om gangen.

## Fløyer (`ridge`)

- Et tak med `ridge:{a,b}` er en fløy: saltak, pulttak eller flatt tak over et rektangel langs mønelinjen (pulttak og flatt tak: lengdeaksen). `walls`, `ang`, `rect` og `eaveH` regnes ut fra mønelinjen. `wingFrame` (kalles fra `roofFrame` når `ridge` finnes) setter dem som cache.
- `ridge.a/b` er `{x,y}`, `{x,y,ref:{wm:vegg}}` (midtpunktet av veggen, følger veggen, `ridgePt`) eller `{x,y,ref:{wl:vegg,n}}` (et annet punkt på en yttervegg på tvers av mønet, `ridgeAttach` i `wingObj` og `updateRoof`: punktet flyttes bare på tvers av veggen, så en valmende følger nordveggen i JLos L-hus). En ende med `wl` på en vegg som ikke lenger står innen 5° på tvers av mønet, blir et fast punkt i `ridgeAttach`, og `ridgeIn` avviser `wl` til en vegg i en annen etasje eller et punkt som ikke ligger på veggen.
- `wingSolve(r)` finner bredden fra nærmeste parallelle yttervegg på hver side (ytterflatene, mønet legges midt mellom, `w` gir fast bredde), ender ved en vegg på tvers (`vegg`, gavl i ytterflaten), og ender inne i en annen fløy forlenges til mønet treffer oversiden av den (`inne`, uten utstikk, `extendInto`). Er mønet høyere enn det andre taket, ender det ved mønet der, men ikke når det andre taket er mer enn `RIDGE_STEP` (300 mm) lavere (en bod eller et nabobygg inntil gavlen beholder sitt tak).
- Uten fast bredde legges mønet langs ytterveggene på begge sider (`wingAlign`), så en ende som følger en flyttet vegg, ikke gir et skjevt møne.
- Raftehøyden er veggene langs raftet med størst samlet lengde.
- `wingObj` lager fløyen uten å legge den i modellen (verktøyet), `wingNeedsW` sier om det mangler vegg på en side.
- En ny fløy med samme mønelinje som en som finnes (`wingDup`), avvises i API-et og velges i verktøyet.
- `wingWallGone` (fra `delete`) beholder bredden som `w` når veggen som holdt den, slettes, og gjør `ref` til faste punkter (en ende ved en gavlvegg som slettes, blir stående der gavlen var).
- `addLevel` og `deleteLevel` fester endene til veggene i den nye etasjen (`wingRemap`).
- M, `moveSelection` og `rotateSelection` på en fløy uten alle veggene flytter hele mønelinjen (`whole` i `prepGroup`, `wingPlace` fester endene på nytt).

## Skjæring

- Fløyer i samme etasje som overlapper (`roofGroups`), skjæres i 2D (`roofGeo`, `RG_CACHE`): hvert plan beholder det området der det er høyest (likt: tidligst i `M.roofs`), og undersiden kuttes der oversiden til en annen fløy ligger over den.
- Biter smalere enn 0,2 mm (avrunding på et dreid hus) tas bort (`thin`), og `mergePieces` fester punkter innen 0,1 mm. `snapPlanes` (i `roofGeo`) gjør plan i to fløyer som er like innen 0,5 mm over omrissene, helt like, så et dreid L-hus (veggender avrundet til 0,1 mm) gir søm og ikke falsk kilrenne.
- Der en fløy ikke har raftutstikk (`wingStrips`), skjærer den heller ikke bort noe av de andre. Raftremser som ville ligget inne i et annet hus, tas bort (`wingStrips`).
- `wingParts` gir flater (`top`, `bot`, `sides`), linjer (`raft`, `gavl`, `mone`, `kil`, `kant`, `grat`) og areal. Undersiden og sidene vender utover (riktig volum i IFC).
- `roofCheck` kontrollerer resultatet, og ellers tegnes fløyene uten skjæring med meldingen `kontroll`.
- `roofCutOf(r)` gir skjæringen (null for vanlige tak), `roofFaces3` flatene til 3D, ark og IFC (brep). IFC: én IfcRoof per fløy, brep når den er skåret.
- Flater i samme plan fra to fløyer som møtes (`roofSeams`), får ingen strek: sømmene ligger i `g.seams`, sidene langs dem får `seam:1`, og `g.soft` (3D-streker i sømmen) hoppes over i `hlr` og `roofMesh3` (`onSoft`). Sidene langs en søm er med i IFC, men ikke i 3D, og oversiden deles i endene av sømmene (ingen sprekker).

## Valm

- `ends:{a,b}` med `gavl` eller `valm` (`ROOF_ENDS`, `endsIn` sjekker og gir melding, `halvvalm` avvises, to gavler sletter `ends`), bare på saltak (`hasValm`). For fløyer gjelder det endene av mønelinjen, ellers u = 0 og u = L. Bytte til pulttak eller flatt tak tar bort `ends`.
- `cutRoof(r)` (fløy eller valm) avgjør om taket går gjennom skjæringen, så et vanlig saltak med valm også får `roofCutOf`, `wingParts`, `roofFaces3` og brep i IFC (`HIP_ROOF`).
- `frameValm` setter `va`/`vb` på rammen og bytter `g1`/`g2` til utstikket ved takfoten, men ikke på en ende som er `inne` (melding `valm_inne`).
- `wingPlanes` gir valmplanene (n = 3 ved u = 0, n = 4 ved u = L) med samme vinkel, og hvert plan beholder området der det er lavest. `extendInto` legger knekkpunkter mellom alle planparene når det andre taket har valm.
- `wingParts` deler kantene ved hjørnene til de andre flatene og gir `grat` (skrå kant mellom egne flater, tynn heltrukket) og `mone`, og raftet går rundt valmenden.
- `gableEnds(r,F)` gir endene med gavltrekant (fri og ikke valm, brukes i 06, 07 og 08), og `roofTopAt(r,F,p)` høyden på oversiden i et punkt (materialtekstene). `valmPattern` (029) gir tekking på valmflatene, og strekene på skårne tak måles fra raftet.
- Endeveggen under en valm får raftehøyden i `wallTop` (ingen gavltrekant), og undersiden av valmplanet kapper gavlen på de andre veggene på tvers (en dreid endevegg, og et kort tak med valm i den andre enden der `roofSection` gir gavlen som trapes).
- Test: `tests/test_valm.py` med JLos L-hus (`tests/ref/jlo_lhus.dnt.json`).

## Veggtopp under flere tak (`wallTop`)

- Vegger under flere tak får høyeste tak. `wallTop` tar bare med flere tak når ett av takene på veggen er en fløy.
- Har ett av takene `ridge` (`exact`, sprang i veggtoppen), gjelder hvert tak bare der veggen ligger under rammen (`wallCover`, `cv`). Toppen følger den høyeste undersiden der (også lavere enn veggen). Under utstikket utenfor rammen (`cx`, laftehoder og vegger forbi hjørnet) følger toppen den laveste undersiden der (`zx`, undersiden fortsetter ned), og ellers har veggen sin egen høyde.
- `z(s, side)` gir verdien på hver side av et sprang, så `wallProfile` tegner det loddrett (åpninger kappes mot den laveste siden, `zlo`).
- IFC lager veggen i biter med flat topp (`wallLows`, som hakkene under dekker): den laveste z i biten under utstikket og under en gavltrekant (`gab`, gavltrekanten er egen del fra raftehøyden), ellers den høyeste.

## Verktøyet Mønelinje og grep på mønet

- `TS.roof.ridge` er `long`, `short` eller `draw`. S går rundt (mønet langs, på tvers, tegn mønelinje), og knappen `data-k="roof:ridge"` slår `draw` av og på.
- Punktene ligger i `rdraw {a, b, bt}` (04): første klikk, andre klikk (fester til veggmidtpunkt, ender og midtpunkt på andre mønelinjer, `mone` = på mønet; et punkt festes til veggen bare når musa festet seg til midtpunktet, ellers sendes `fri:1`). Fløyen lages med en gang når det er vegger på begge sider (`wingNeedsW`). Ellers gir et tredje klikk på raftet bredden (`eaveW`), eller en skrevet bredde. Enter, høyreklikk og dobbeltklikk etter to punkter bruker bredden fra veggene.
- Backspace tar bort siste punkt, Esc og Ctrl+Z avbryter punktene (`ridgeDrop`), og bytte av verktøy, visning eller etasje forkaster dem med melding. Piltaster, Shift og skrevne lengder virker som i veggkjeden (`lockSrc`, `applyTyped`). `busy()` gir «tegner mønelinje».
- Grep på mønet: i takvisningen har en valgt fløy grep i endene (`ridgeGripEl`, `hitRidgeGrip`, `drag.type==='ridge'` i 04). Dra fester som verktøyet (midtpunkt gir `ref wm`, ellers `fri`, så `ridgeAttach`), piltast og Shift låser fra den andre enden, et skrevet tall er lengden på mønet (gjentak med `opRidgeLen`), og slipp kjører `updateRoof {id, ridge:{e: punkt}}` på nytt fra modellen før draget (ett angresteg). `updateRoof` tar `ridge` med bare `a` eller `b`, beholder `ref wl` fra modellen (`ridgeIn`) og avviser duplikat (`wingDup`).
- Panelet for en fløy (`wingInfo` i 05) viser antall fløyer, endene, fast bredde og meldingene, og har ikke «Drei mønet 90°». Panelet har listene «Ende mot …» (Gavl/Valm).
- I takvisningen gråtones planen og bare tak og piper kan velges.

## API

- `addRoof {ridge:{a:{x,y},b:{x,y}}, kind, pitch, over, thick, mat, hi, w, eave:{x,y}, eaveH, lvl, ends}` lager en fløy (a eller b innen 50 mm fra midtpunktet av en vegg festes til veggen). `w` = fast bredde, `eave` = et punkt på raftet (bredden blir to ganger avstanden til mønet). `addRoof` tar også imot `lvl` for tak uten ridge.
- `updateRoof {id, ridge, w, eave, ends}` (`w:''` = bredde fra veggene igjen). `turn` avvises for fløyer.
- Meldingskoder i `notes`: `midt`, `bredde`, `uten_bredde`, `inne`, `skjot`, `kontroll`, `valm_inne`.
- `DNTTegn.roof(id)` gir ramme, flater med 3D-punkter, areal, linjer med lengde i plan (også `grat`), `ends` (gavl, valm, inne), `at` (vegg, fri, inne, bare fløyer), `seams` og meldingene.
- Tester: `tests/test_tak_vinkel.py`, `tests/test_tak_grep.py`, `tests/test_valm.py`, `tests/test_tak_regresjon.py`.
