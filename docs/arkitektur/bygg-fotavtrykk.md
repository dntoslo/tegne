# Bygg, ytterkant (fotavtrykk), største bygg og U

Kode: `src/028_found.js` (`wallGraph`, `wallCore`, `buildingsOn`, `footprint`, `largestBuilding`, `pickBuilding`, `foundWallsFor`), `src/02_core.js` (`enclosed`, `roofWallsFor`) og `src/04_tools.js` (`foundCovers`, `underAll`). Fotavtrykket brukes av ringmur, såle, dekker med kant inner, gulvplata i 3D, omrisset på arket, `notRect` (tak på rektangel) og valget av største bygg (U). Endrer du det, kjør `tests/test_fotavtrykk.py`, `tests/test_fotavtrykk_ref.py` (mot `tests/ref/fotavtrykk.json`, lages av `python tests/ref_fotavtrykk.py`) og `tests/test_runde5.py`.

## Hva som er et bygg

- `buildingsOn(lv)`: ytterveggene (`ext`) i etasjen som lukker hvert bygg, ett sett per bygg. `closedWalls` = minst tre vegger på en ring.
- `wallCore` beholder bare vegger som ligger på en lukket ring. `wallGraph` deler hver vegg i biter mellom knutepunktene: ender som møter en vegg, T, og krysninger som er hjørner (`cornerCross`: den ene veggen ender høyst 600 mm etter krysningen, som et laftehode eller en gavl ved svalgang, eller begge ender høyst 1500 mm etter). `wallGroups` kobler dem også. En levegg tvers gjennom midt på huset eller to bygg som overlapper mye, regnes ikke.
- Biter som er broer (`bridges`), faller bort. Like biter mellom de samme knutepunktene (en vegg tegnet to ganger) telles som én, så en dobbel levegg ikke binder to bygg sammen.
- Knutepunkter langs samme vegg innen veggtykkelsen + 0,5 mm er ett knutepunkt.
- En vegg der alle knutepunktene langs den er ett og som treffer det to ulike steder (et sprang i fasaden, også når veggen er tegnet litt for lang, en annen vegg møter den eller endene er laftehoder på høyst 600 mm), ligger inne i ett knutepunkt (`inNode`). Den blir med når knutepunktet ligger på ringen, men ikke når veggene den møter, hører til to veggrupper som hver har en egen ring, så en kort vegg mellom to hus ikke slår dem sammen, mens kantene i et karnapp blir med. `wallCore` legger dem til én og én og regner gruppene på nytt hver gang, så sidene i et fremspring kobler fronten til huset før en kort vegg mot en bod vurderes.
- Da faller skjermvegger og leveggen mellom to bygg bort, mens en vegg som stikker forbi hjørnet, blir med. Byggene er `wallGroups` av det som er igjen.
- En ende møter en vegg innenfor halv veggtykkelse + 0,5 mm (`meetsWall`), så små glipper tåles, også en ende festet til flaten av en rotert vegg (avrundet til 0,1 mm).
- Veggtypen `lg` (`skjerm:true`, `ext:false`) lukker aldri et bygg, fordi `buildingsOn` bare tar `ext`.

## Ytterkanten: `footprint(ws)`

- Veggbitene som ligger på en ring i vegggrafen (`wallGraph` uten broer, så laftehoder, vegger forbi hjørnet og andre løse ender faller bort) og korte vegger inne i et knutepunkt på ringen (`inNode`, sprang) blir firkanter som slås sammen med polygon-clipping.
- Bitene samles per bygg (knutepunktene de henger sammen i) før unionen, så to bygg med ytterflatene inntil hverandre ikke blir ett. Det største gis.
- Ytterste omriss av den største delen, mot klokka, ryddet med `tidyRing` (punkter nærmere enn 1 mm og punkter på rett linje innen 0,5 mm tas bort).
- Enden av en bit (`cut`, med `near`): gjæret mot en vegg som fortsetter nesten på linje fra samme endepunkt (rett av når de ligger på linje, terskel 0,98, innen 4 ganger største halve veggtykkelse), ellers mot den nærmeste veggen på tvers (minst 0,2 i sinus, ca. 11,5 grader) som rekker fram til enden. Gjæret når den veggen har enden sin der og vegg i som sin nærmeste, ellers ut til den ytterste flaten, så en liten glipe i hjørnet fylles. Langs senterlinjen til en vegg som går videre på begge sider (T).
- Uten ring (en carport) brukes hele veggene.
- Kaster polygon-clipping en feil, gir `footprint` null.
- Ingen egne regler for laft (JLo: laftevegger tegnes manuelt med utstikk, «det er godt nok»).
- `insetRing(r,d)` flytter hver kant innover (ringen er mot klokka).
- Sammenligningen med den gamle metoden (`loopFootprint`, `outerFootprint`, slettet) står i `docs/fotavtrykk-sammenligning.md`. `tests/sammenlign_fotavtrykk.py` skriver tabellen til `tests/ut/fotavtrykk_sammenligning/`.
- Kjente avvik og kanttilfeller: `docs/known-bugs.md`, avsnittet «Bygg og ytterkant» (blant annet spisse hjørner under ca. 29 grader).
- Mulig forenkling senere: `near` og `cut` har egne gjæringsregler ved siden av `wallPoly`. Et forsøk verdt: klipp `wallPoly(w)` mot spennet til biten.

## Største bygg og U

- `largestBuilding(gs)`: fotavtrykket med størst areal, null når ingen har fotavtrykk.
- `addFound`, `addSlab` og `addRoof` uten `wall`/`walls` tar det største bygget i etasjen (`pickBuilding`). Med flere bygg legger de en melding i `cmdNote` om at de andre byggene får det samme ved klikk på en vegg (i API-et: `wall`).
- U (`underAll` i 04) legger fundament eller dekke under det største bygget i etasjen, eller tak over det, og velger det som finnes når bygget har det fra før (ingen duplikat). Regel (JLo): de andre byggene får det ved klikk på en vegg, og hvert frittstående bygg får eget tak, ikke komplisert automatikk. Meldingen (`bldTail`) peker på de andre byggene når etasjen har flere veggrupper.
- Uten lukket bygg gir U melding for fundament og dekke, og tak over alle ytterveggene (en gapahuk alene). Knappene «Under det største bygget» og «Tak over det største bygget» gjør det samme som U.
- `foundWallsFor` gir bygget veggen hører til (fra `buildingsOn`, også for en skjermvegg, levegg eller innervegg som står inntil), og ellers ytterveggene som henger sammen med den, uten vegger i lukkede bygg. `addRoof` med `wall` bruker det samme (`roofWallsFor`).
- Klikk i fundament-, dekke- og takvisningen ser etter det som finnes under hele bygget (`foundAt`, `slabAt`, `roofOver`).
- `foundCovers` (gjelder også dekker): 0 nei, 1 hele, 2 bare en del etter et tilbygg, og da gir U og klikk melding i stedet for et nytt. Et fundament eller dekke på vegger dekker bygget når ytterkanten av bygget ligger innenfor ytterkanten av veggene det står på, så en vegg forbi hjørnet og et dekke med kant inner regnes med, og en eldre fil med ett fundament under flere bygg ikke sperrer de andre byggene. Et dekke på frihånd dekker bygget når veggene ligger under omrisset. Et dekke på vegger kan vise til veggene i etasjen under (etasjeskilleren fra «Ny etasje»), så for dekker sammenlignes ytterkantene også uten felles vegger.
- `addFound` med `wall` eller uten vegger avviser ringmur, såle og peler når veggene ikke lukker et bygg. `updateFound` sjekker det samme ved bytte fra stripemur eller med nye `walls` i samme kall, mens ringmur, såle og peler alltid kan byttes seg imellom. Klikk som avvises, fanges (melding, ingen sidefeil).

## Gulvplata i 3D

`floorPlates3D` (06): én ekstrudert plate per bygg (`buildingsOn`, `footprint`, 10 mm inn, 150 mm) under `L0()`, og boksen rundt hver gruppe av yttervegger som ikke henger i et bygg (`wallGroups`, minst to vegger, en gapahuk), ellers boksen rundt veggene. Den har `userData.floor` og ligger i `floor`, ikke `mesh`, i testkroken `_geo`.
