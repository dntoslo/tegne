# Known bugs (kjente feil) og forbedringsliste

Feil som er funnet i testing og ikke rettet. I testfasen rettes bare kritiske feil. Resten samles her og tas med videre.
Mål i mm, x øst, y nord. yv = yttervegg 250 mm, lv = laft 150 mm, lg = levegg, gjerde, halvvegg. «Uten pc» = uten polygon-clipping
(som nettleserpanelet i Claude-appen).

Sist oppdatert 8. desember 2026.

## Forbedringsliste (ønsker fra JLo)

Køen og rekkefølgen for punktene under står i `docs/arbeidsko.md` (avtalt med JLo 8. desember 2026).

- **Rekkverk rundt trappeåpninger** (8. desember 2026, senere): rekkverk på de frie kantene av en trappeåpning i plan, 3D, snitt og IFC. JLo valgte å vente med det.

- **Trapper mellom etasjer** (ønske, gjentatt 8. desember 2026): rett trapp først, så trapp med repos (90° og 180°), senere svingt trapp og utvendig trapp fra terreng. Trappen lager og holder ved like sin egen åpning i dekket over, og kontrolleres mot TEK17 § 12-14. Planen ligger i `docs/plan-trapper-utsparinger.md` (utkast 3. desember 2026), og de åpne spørsmålene i avsnitt 14 der må besvares før arbeidet starter. Står også som punkt 2 under «Neste steg» i `CLAUDE.md`.

- **Dekker innenfor ytterveggene, og ytterveggene møtes i toppen av etasjeskilleren** (ønske 8. desember 2026): et dekke skal som standard ligge innenfor ytterveggene (`edge:'inner'`), også etasjeskilleren fra «Ny etasje» og dekker som legges i 2. etasje eller høyere. I dag får de `edge:'outer'`, så dekket ligger oppå veggene under (`addLevel` i `02_core.js` linje 358, og `addSlab` linje 404). Ytterveggene i etasjen under skal da gå opp til overkant av etasjeskilleren, og ytterveggene i etasjen over starte der, så ytterveggen er sammenhengende utvendig og dekket ligger mellom veggene. Innerveggene stopper fortsatt under dekket. Må sees sammen med `setLevelZ` (vegger som strekkes når etasjehøyden endres), `wallUnder`, `underSlab`, snittet (`joistSection`), fasadene og IFC.
- **Endre dekker som er tegnet, ved å dra kanter og hjørner** (ønske 8. desember 2026): i dekkevisningen (B) skal man kunne velge et dekke og dra et hjørne (node) eller en kant til et nytt sted, med festing og skrevne mål som ellers, og legge til eller ta bort hjørner. Nye hjørner legges til ved å klikke på en kant (eller dobbeltklikke), så kanten kan trekkes inn og gi et innhakk eller en åpning i kanten av dekket. Hull inne i dekket (trapp, pipe, sjakt) tegnes som en egen lukket kontur inne i dekket som også kan endres med hjørner og kanter, se `docs/plan-trapper-utsparinger.md` (utsparinger i dekker). I dag kan et dekke bare flyttes i sin helhet (dra eller M), og et dekke som følger veggene, blir frihånd (`paths`) når det flyttes alene, som fundamentet (`foundDetach`). Et dekke som følger veggene, bør bli frihånd med en gang en kant eller et hjørne dras. Det samme bør gjelde fundament på frihånd. Må kunne angres som ett steg og virke med «Slipp musa først» og Esc som andre drag.

- **Egne veggtyper:** løst 8. desember 2026. Prosjekt → Veggtyper har navn, farge, tykkelse, rolle (yttervegg, innervegg, levegg), kledning, ny type og sletting av ubrukte typer (`setType`, `deleteType`).
- **Tak på bygg med arker og fløyer:** fase 1 (fløyer med mønelinje, L, T og U) er laget 8. desember 2026. Fase 2 og 3 i `docs/plan-tak-i-vinkel.md` gjenstår: arker og takopplett med egne arkvegger, sprang i veggtoppen under en fløy med annen raftehøyde, halvvalm (valm er laget 8. desember 2026), grep for å dra endene av mønet, «Gjør om til fløyer» og forslag til fløyer ved klikk og U, materialtekster og koter per fløy, og piper mot den skårne takflaten (`roofTopAt` finnes nå i `0297_roof.js` og brukes av materialtekstene, men ikke av pipene).

## Fundament, dekke og tak

U og takknappen gjelder bare det største bygget. Andre bygg får fundament, dekke og tak ved klikk på en vegg (avgjort av JLo 8. desember 2026).

| # | Feil | Gjenskaping | Alvor | Forslag |
|---|------|-------------|-------|---------|
| 1 | `addFound`, `addSlab` og `addRoof` uten vegg i API-et lager et duplikat når det største bygget allerede har et. | Ett hus, `run('addFound',{kind:'ring'})` to ganger. | Lav (bare API) | Gi id-en til det som finnes, uten endring, med melding. |
| 2 | B U i en etasje med et dekke tegnet på frihånd (hems) legger et fullt dekke oppå hemsen uten varsel. | Hus 5000×4000, ny etasje uten dekke, hems på frihånd i halve huset, B U. | Lav | Merknad i meldingen: «Det overlapper et dekke tegnet på frihånd (hems)». |
| 3 | Dekke med kant inner når ikke innsiden av laftveggene når bygget har vegger med ulik tykkelse (trekkes inn med den tykkeste veggen overalt). | Hus 5500×3500 med tre laftvegger og én yv, B U: dekket slutter 100 mm før laftveggene. | Lav | Trekk inn hver kant med tykkelsen til veggen kanten ligger langs (`insetRing` med tykkelse per kant). |
| 4 | Tilbygg etter at fundament eller dekke er lagt: U og klikk lager ikke et nytt, men sier at det bare dekker en del. Fundamentet utvides ikke av seg selv. | Hus, G U, tegn tilbygg, U. | Valg for JLo | Slette og klikke på nytt (som meldingen sier), eller la klikk utvide `walls` til hele bygget i ett angresteg. |
| 5 | Et tak fra en eldre fil med vegger fra to bygg regnes som tak for begge (riktig, taket dekker begge), men gir ikke varsel. | To hus og `addRoof {walls: alle 8}`. | Ønske | Varsel når et tak har vegger fra flere bygg. |
| 6 | Meldingen etter U («Klikk på en vegg i et annet bygg …») kommer også når de andre byggene allerede har fundament, dekke eller tak, eller når «det andre bygget» bare er en gapahuk, carport eller frittstående yttervegg (som ikke kan få fundament eller dekke). | Hytte og uthus med tak på begge, R U. Hus og gapahuk, G U. | Kosmetisk | For G og B: nevn andre bygg bare når `buildingsOn` har flere enn ett og noen mangler det. |
| 14 | R U uten noe lukket bygg (to gapahuker) gir ett tak over begge og mellomrommet. Det samme med `addRoof {}`. | To gapahuker med tre yv hver, 10 m fra hverandre, R U. | Lav | Bruk den største veggruppen (`wallGroups`) i stedet for alle ytterveggene. |
| 15 | Klikk på vegger som ikke lukker et bygg (gapahuk, gjerde av lg) i dekkevisningen lager et dekke uten flate (uten pc) eller formet som veggene (med pc), uten melding. Takvisningen legger tak over et gjerde av lg. Et lukket gjerde av lg (hundegård, gjerde rundt huset) får ringmur, dekke og tak ved klikk på gjerdet. | Gapahuk, B og klikk. L-gjerde av lg, R og klikk. Kvadrat av lg, G og klikk. | Lav | `addSlab` med vegg krever `closedWalls` som `addFound`. `foundWallsFor` tar bort skjermvegger i reserven `connected(w)` og gir melding «Et gjerde eller en levegg lukker ikke et bygg». |
| 16 | U midt i M-valg i fundamentvisningen bytter hva som flyttes (velger fundamentet under det største bygget). | To hus med ringmur, klikk på den lille, M, U, flytt. | Lav | Ta med `foundMovePick` i sperren for Tab, S, U og Q («Fullfør flyttingen først»). |
| 17 | U med frihånd på (S) legger likevel fundament eller dekke under bygget, i tillegg til frihåndsfiguren. | G, S, klikk fire punkter, U. | Lav | Når frihånd er på: fullfør figuren og gi meldingen «Frihånd er på. Slå den av med S for å legge under bygget.» |
| 18 | G U legger ringmur under et bygg som allerede har peler eller såle (Utebod-eksempelet). | Fil, Eksempel Utebod, G, U. | Lav | Finnes et lukket fundament av annen type under bygget, velg det og si fra. |
| 19 | Rettet 8. desember 2026: `addRoof` tar imot `lvl`. | | | |
| 39 | Slettes alle veggene under et vanlig tak (uten mønelinje), krymper taket til 250 mm langs den ene retningen: `delElement` regner `roofFrame` for hver vegg som slettes, så når bare én vegg er igjen, regnes `rect` fra den. Fantes før tak i vinkel, og referansen i `tests/ref/tak_regresjon.json` (uten_vegger, L 250) låser den fast. Fløyer har ikke feilen. | Hus (3125,6125)-(8875,9875), `addRoof {walls, kind:'flat'}`, `delete {ids: alle veggene}`: `rect` = {L 250, W 3750}. | Middels | Ta vare på `rect` fra før den første veggen slettes (som `wingWallGone` gjør for fløyer), og lag referansen på nytt. |
| 40 | En fløy med møne litt høyere enn taket den går inn i (under 300 mm, for eksempel 10 mm tykkere tak eller 1 grad brattere), ender ved mønet i det andre taket. Den lille gavlen over mønet og et trinn i kilrenna ved raftet (like høyt som forskjellen) blir tegnet. Er mønet mer enn 300 mm høyere (`RIDGE_STEP`), forlenges ikke enden. Raftutstikket på fløyen som går forbi gavlutstikket på hovedtaket (raft 400 mm og gavl 300 mm, standard), slutter ved veggen på hovedhuset, så ytterkanten får et hakk på 100 mm. | L-hus, fløy med `thick:260`. L-hus med standard utstikk. | Kosmetisk | Like høyder og like utstikk gir rene kilrenner. Senere: arkvegg (fase 2) under gavlen over mønet. |

## Bygg og ytterkant (wallCore, footprint)

| # | Feil | Gjenskaping | Alvor | Forslag |
|---|------|-------------|-------|---------|
| 7 | To bygg som deler et hjørnepunkt blir ett fundament med kryssende hull. | To rektangler som møtes i ett hjørne. | Lav | Del ringen i hjørnepunktet (`untangle`) og gi ett fundament per del. |
| 8 | Levegger tegnet som yttervegg (yv) som lukker en ring med husveggene, blir en del av bygget. | Hytte og uthus med to levegger av typen yv mellom. | Løst med veggtypen lg | Tegn levegger, gjerder og halvvegger med typen «Levegg, gjerde, halvvegg». Eldre filer må bytte type på leveggene (Tab). |
| 9 | Skrått sprang i laft (30 mm ut over 200 mm): innsiden av ringmuren krysser seg selv. Ytterkanten er riktig. | (0,0)-(6000,0)-(6000,2000) yv, (6000,2000)-(6030,2200)-(6030,4000) lv, resten yv. | Lav | I `outerFootprint`: ikke godta skjæringen for nesten parallelle kanter når neste kant går baklengs. Sikring: `untangle` på innsiden. |
| 10 | Kasse med sider på 250 mm rundt et ytterhjørne: to av kassens vegger faller ut av bygget (ingen fundament under dem). | Hus 6000×4000 og kasse (6000,3750)-(6250,3750)-(6250,4250)-(5750,4250)-(5750,4000). | Lav | Se på `wallCore`/`inNode` når alle knutepunktene langs kassen slås sammen. |
| 11 | Kort diagonal (100 til 177 mm) inne i et innerhjørne kutter hjørnet med noen få cm². | L-hus med vegg (4150,3000)-(4000,3150). | Kosmetisk | Ingen. |
| 12 | Anneks som berører husveggen innen 0,5 mm: tunet mellom dem fylles i ringmuren (regnes som lukket, som `meetsWall`). | Kontrollrunde r12, funn omriss4. | Valg for JLo | Berøring regnes som åpen når delen som faller bort er en spalte. |
| 13 | To hus 400 mm fra hverandre, forbundet med korte yttervegger lengre enn veggtykkelsen, blir ett bygg. | To hus og to vegger på 400 mm mellom dem. | Etter reglene | Tegn forbindelsen med typen lg hvis husene skal være to bygg. |

## Veggtypen lg (levegg, gjerde, halvvegg)

| # | Feil | Gjenskaping | Alvor | Forslag |
|---|------|-------------|-------|---------|
| 20 | En levegg eller et gjerde rundt en terrasse eller hage som er minst like dyp som huset, snur yttersiden av husveggen (`outSign`): kledningen havner på innsiden, og materialteksten forsvinner fra fasaden. Gjelder også innervegger og yv (eldre feil). | Hus 6000×4000, lg (0,0)-(0,-4000)-(6000,-4000)-(6000,0). | Middels | I `outSign`: regn midtpunktet bare av vegger uten `skjerm`, helst av fotavtrykket til bygget veggen hører til. |
| 21 | Levegg fra et hushjørne gir et hakk på 125×75 mm i hjørnet av huset (plan, 3D, fasader, ark). Det samme med innervegg (eldre feil). | Hus 6000×4000 og lg (6000,0)-(9000,0). | Kosmetisk | I `wallPoly`: gjær husveggene som om skjermveggen ikke var der, og behandle skjermveggen som en T mot flaten. |
| 22 | Romteksten legges oppå en halvvegg som går gjennom midten av rommet. | Hus 6000×4000 og lg (3000,0)-(3000,4000). | Kosmetisk | `labelPoint`: hold avstand også til skjermvegger inne i rommet. |
| 23 | IFC: levegger og gjerder får `IsExternal = FALSE`, også dører og vinduer i dem. | Hagegjerde av lg med dør, eksporter IFC. | Lav | For skjermtyper: `IsExternal` TRUE når veggen står utenfor fotavtrykket til et bygg. |
| 24 | Materialtekstene på fasadene tar ikke med kledningen på levegger. | Hus med levegg rundt hagen, `addMaterialNotes`. | Lav | Ta med skjermvegger i `materialNotes` når kledningen er ulik husets. |
| 25 | `setType {key:'lg', ext:true}` gir en type som lukker et bygg, men ikke et rom. | API. | Lav (bare API) | Avvis `ext` på en skjermtype, eller sett `skjerm` til false. |
| 26 | Velges levegg-typen i panelet for en vegg som deler to rom, slås rommene sammen og det ene navnet forsvinner. Tab på en valgt vegg hopper derfor over typen. | Hus med innervegg og to navngitte rom, velg lg i panelet. | Lav | La `syncRooms` huske navn, funksjon og nummer når et område slås sammen og deles igjen. |

## MCP-server og innspillknappen (kontrollrunde 8. desember 2026)

Rettet i samme runde (kritisk): `addDim` med `a`/`b` i stedet for `p1`/`p2` gjorde at planen ikke kunne tegnes (api.md var feil, og kommandoen avviser nå mål uten punkter), Claude kunne endre modellen midt i en flytting eller veggkjede hos brukeren (`DNTTegn.busy()`, MCP-serveren venter), siden ble stående uten DNT Tegn etter mislykket lasting, filstien med Windows-brukernavnet og DXF-underlaget ble sendt med innspill, og Supabase-tabellen tok imot rader på nesten 2 MB uten tak på antall (nå 300 kB, 30 i timen, 200 i døgnet).

| # | Feil | Gjenskaping | Alvor | Forslag |
|---|------|-------------|-------|---------|
| 27 | Feil som ikke er `ToolError` (fil låst av Acrobat eller OneDrive, skjermbilde som feiler), blir bare «Error executing tool …» uten årsak. | Ha PDF-en åpen i Acrobat og eksporter på nytt. | Middels | Fang `OSError` i `dnt_tegn_lagre` og `dnt_tegn_eksporter` og gi `ToolError` med sti og årsak. Send `evaluate` i skjermbildet gjennom samme feilbehandling som `js()`. |
| 28 | Edge-vinduet lukkes når MCP-serveren stopper (Claude startes på nytt). Arbeidet ligger da bare i utkastet i MCP-profilen og kommer tilbake neste gang. | Tegn for hånd i vinduet og start Claude Desktop på nytt. | Middels | Beskriv det i README (lagre til fil først), eller start Edge som egen prosess og koble til med `connect_over_cdp`. |
| 29 | `dnt_tegn_apne` godtar enhver JSON-fil og erstatter tegningen uten advarsel om ulagrede endringer. | `dnt_tegn_apne('pakke.json')`. | Lav | Avvis data uten `walls` og `types` (som `openModel`), og lagre en kopi `forrige.dnt.json` før åpning. |
| 30 | `dnt_tegn_angre` melder antallet som ble bedt om, ikke antallet som faktisk ble angret. | `dnt_tegn_angre(antall=50)` med ett angresteg. | Lav | Les `hist.length` før og etter hvert steg, og stopp når den ikke endres. |
| 31 | `dnt_tegn_js` velger funksjonskropp ut fra ordet `return`, så et uttrykk med `return` inne i en pilfunksjon gir `null`. | `DNTTegn.levels().map(l=>{return l.id})`. | Lav | Prøv som uttrykk først, og som funksjonskropp ved `SyntaxError`. |
| 32 | Relative stier lagres i `%USERPROFILE%\Documents`, ikke i Dokumenter-mappen når den er flyttet til OneDrive. | PC med Known Folder Move. | Lav | Hent mappen med `SHGetKnownFolderPath(FOLDERID_Documents)`. |
| 33 | `dnt_tegn_etasje` med ukjent id eller etasjenavnet gjør ingenting og melder ikke feil. | `dnt_tegn_etasje('2. etasje')`. | Lav | Gi `ToolError` når id-en ikke finnes, og godta navnet. |
| 34 | Ctrl+Enter i innspillskjemaet, eller Send etter Avbryt og ny åpning, kan sende samme innspill flere ganger mens det første er underveis. | Treg forbindelse, Ctrl+Enter tre ganger. | Lav | Flagg `fbBusy` i `sendFeedback`. |
| 35 | Esc lukker ikke innspillskjemaet når fokus står på body (etter klikk på overskriften). | Klikk på overskriften i skjemaet og trykk Esc. | Lav | La Esc-grenen i 04 lukke skjemaet med `closeFeedback()` når `fbOpen()`. |
| 36 | Ctrl+S, Ctrl+O og Ctrl+P i innspillskjemaet åpner nettleserens egne vinduer. | Ctrl+S i tekstfeltet. | Lav | `preventDefault` for disse i lytteren på `#fbDlg`. |
| 37 | Chrome rapporteres som Safari i konteksten til innspill. | Send innspill fra Chrome. | Lav | Velg Edg, Firefox, Chrome, Safari i fast rekkefølge. |
| 38 | Over 4000 tegn der tegn nr. 4000 er halve emojien, avvises hele innspillet av Postgres. | Lang tekst med emoji på grensen. | Lav | Kutt på kodepunkter: `Array.from(tekst).slice(0,4000).join('')`. |
| 41 | Kommer kommandoer i det første sekundet etter at siden er lastet (API eller MCP), blir 3D-visningen stående tom til neste endring eller bytte av visning. Fasadene og planen er riktige. Med vanlig tegning med mus skjer det ikke. Gjelder også tak uten mønelinje. | Last siden, `addWall` fire ganger med en gang, vent 2 s: 3D er tom. Én kommando til, så vises huset. | Lav | Bygg 3D (`build3D`, med `first3`) når `R` lages, hvis modellen er endret før det. |

## Tak i vinkel, fase 1 (8. desember 2026)

| # | Feil eller svakhet | Gjenskaping | Alvor | Forslag |
|---|------|-------------|-------|---------|
| T1 | Der en fløy ligger i flukt med gavlen på hovedtaket og utstikkene er ulike (raft 400 mot gavl 400 fra en annen kant), blir det en kort kant (`kant`) i takflaten i stedet for en ren skjøt. | L-hus med fløyen i flukt med østgavlen. | Kosmetisk | Juster utstikket på gavlen til fløyens raft når de ligger i flukt. |
| T2 | Undersiden av en fløy som går inn under en annen, får et trinn der oversiden til den andre ligger over den. Synlig bare i snitt gjennom kilrenna. | L-hus, snitt langs kilrenna. | Kosmetisk | Skjær undersiden mot undersiden til den andre fløyen. |
| T3 | Vegger under en fløy med annen raftehøyde enn hovedhuset får ikke sprang i toppen (fase 2). | Fløy med raftehøyde 2100 mot hovedhus 2400. | Lav | `wallTop` med brudd `zL/zR` som i planen avsnitt 6.5. |
| T4 | Piper bruker høyeste punkt på taket, ikke den skårne flaten der pipa står. | Pipe i kilrenna på et L-hus. | Lav | `roofTopAt(p)` fra flatene i `roofCutOf`. |
| T5 | Mønet på en fløy kan ikke dras i planen, og M på en fløy som følger veggene gir bare melding (fase 2). | Velg en fløy, M. | Lav | Grep i endene av mønet med festing. |
| T6 | Kledningen vises ikke på veggene i innerhjørnet av et L-hus (nordveggen på hovedhuset og vestveggen på fløyen). Gjelder også uten tak: `outSign` bruker midtpunktet av veggene, som ligger utenfor huset i et L. | L-hus, fasade mot nord. | Lav (fantes fra før) | `outSign` fra fotavtrykket (`footprint`) når bygget er lukket. |
| T7 | Materialtekster og koter på arket gjelder hele taket, ikke hver fløy. | L-hus, «Legg til materialtekster». | Lav | En tekst per fløy med egen tekking. |
| T8 | To mønelinjer som slutter fritt i samme punkt inne i et L-hus, gir en gavl på hver fløy der og et hjørne uten tak. Det kommer ingen melding. | JLos L-hus 8. desember 2026: mønelinjer fra vestveggen og sørveggen til (4490, 2960). | Middels | Melding (`notes`) når en fri ende ligger inne i huset, og forslag om å tegne fløyen helt til veggen med valm, eller til mønet på den andre fløyen. Løst med valm 8. desember 2026: fløyen tegnes helt til nordveggen med `ends:{b:'valm'}`, og hoveddelen inn i den (se `tests/test_valm.py`). Meldingen for en fri ende inne i huset er ikke laget. |
| T9 | Halvvalm er ikke laget. `ends` med `halvvalm` avvises med melding. | `updateRoof {ends:{a:'halvvalm'}}`. | Lav | Valmplanet forskjøvet til å starte i høyden `h` på gavlen (planen avsnitt 6.2). |
| T10 | `turn` (Drei mønet 90°) på et vanlig saltak med valm beholder `ends`, så valmen havner på de nye endene (u = 0 og u = L etter dreiningen). | Saltak med valm mot øst, Drei mønet 90°: valmen er mot sør eller nord. | Lav | Bytt eller nullstill `ends` ved `turn`, eller vis det i panelet. |
| T11 | Tekkingen kan gi små biter (rundt 2 mm) helt inntil grata, og vindskiene langs raftet kan gi doble streker oppå hverandre i fasadene (fantes fra før, synes ikke på papiret). | Saltak med valm, `DNTTegn.sheets()`, tell strekene på laget MONSTER ved grata. | Kosmetisk | Dropp streker kortere enn 5 mm etter klipping, og slå sammen like streker i `hlr`. |
| T12 | Der to flater i samme plan fra to fløyer møtes (`skjot`), tegnes det ingen strek lenger, siden sømmer mellom flater i samme plan aldri får strek. Meldingen `skjot` kommer fortsatt. | To fløyer med samme vinkel og raftehøyde i flukt. | Lav | Avklar med JLo om skjøten skal vises som tynn strek. |
| T13 | Valm på en fri ende (uten vegg på tvers) legger raftet ved enden av mønelinjen pluss utstikket ved takfoten. Det virker (prøvd med en fløy uten vegger), men er ikke kontrollert mot en konkret hytte, og takvisningen viser ikke hvor raftet ved enden havner før valmen er valgt. | Fløy med `w` og fri ende, `ends:{b:'valm'}`: raftet ved enden ligger 400 mm forbi mønelinjen. | Lav | Sjekk mot en konkret hytte før det tas i bruk. |
| T14 | Valmflaten har alltid samme vinkel som sidene. Egen vinkel på valmen er ikke mulig. | | Lav | Eget felt `pitchEnd` hvis det trengs. |
| T15 | To fløyer like brede på linje, som møtes i en felles gavlvegg (begge endene `inne`): raftutstikket får et hull ved skjøten (stripen x 11750 til 12000 i utstikket mot sør og nord), med `kant`-linjer der. Med valm på enden mot den andre faller valmen bort (`valm_inne`, riktig), og hullet blir mindre. Fantes fra fase 1, meldingen `skjot` sier at det bør være én fløy. | Ringer 125..11875 x 125..5875 og 11875..17875 x 125..5875, fløy (125, 3000)-(11875, 3000) og (17875, 3000)-(11875, 3000). | Lav | `wingStrips` og `extendInto` når begge endene er `inne` i hverandre, eller slå sammen til én fløy. |
| T16 | Vinkelmerket på gavlfasaden plasseres etter full halv bredde, også når gavlen er et trapes (kort tak med valm i den andre enden). Merket kan da havne litt over takflaten. | Saltak 2000 x 6000 med mønet på tvers og valm i den ene enden, fasaden mot gavlen. | Kosmetisk | Begrens punktet til skjæringen med valmplanet i `roofPitchMarks`. |

## Andre kjente begrensninger

Se «Kjente begrensninger» i `CLAUDE.md` (trapper, åpninger i dekker, terreng, IFC-import, DXF R12 uten strektykkelser, romtekster i små rom).
