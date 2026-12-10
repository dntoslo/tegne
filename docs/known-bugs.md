# Known bugs (kjente feil) og forbedringsliste

Feil som er funnet i testing og ikke rettet. I testfasen rettes bare kritiske feil. Resten samles her og tas med videre.
Mål i mm, x øst, y nord. yv = yttervegg 250 mm, lv = laft 150 mm, lg = levegg, gjerde, halvvegg.

Sist oppdatert 10. desember 2026.

## Forbedringsliste (ønsker fra JLo)

Køen og rekkefølgen for punktene under står i `docs/arbeidsko.md` (avtalt med JLo 8. desember 2026).

- **Rekkverk rundt trappeåpninger** (8. desember 2026, senere): rekkverk på de frie kantene av en trappeåpning i plan, 3D, snitt og IFC. JLo valgte å vente med det.

- **Trapper mellom etasjer** (ønske, gjentatt 8. desember 2026). Første og andre del er laget 8. desember 2026 (utsparing, rett trapp, trapp med repos 90° og 180°, bratt trapp og stige til hems, utvendig trapp med plattform, se avsnittet under). Svingt trapp gjenstår. Opprinnelig ønske: rett trapp først, så trapp med repos (90° og 180°), senere svingt trapp og utvendig trapp fra terreng. Trappen lager og holder ved like sin egen åpning i dekket over, og kontrolleres mot TEK17 § 12-14. Planen ligger i `docs/plan-trapper-utsparinger.md` (utkast 3. desember 2026), og de åpne spørsmålene i avsnitt 14 der må besvares før arbeidet starter.

- **Dekker innenfor ytterveggene:** løst 8. desember 2026 (punkt 3 i `docs/arbeidsko.md`, test i `tests/test_dekke_innenfor.py`). Nye etasjeskillere og dekker har kant inner, ytterveggene i etasjen under går opp til overkant, innerveggene stopper under, og panelet har valget for kanten. Gjenstår (lav): et dekke med kant inner som forsvinner fordi alle veggene det følger, slettes, setter ikke ytterveggene under ned til underkant (sletting av selve dekket og av etasjen gjør det), og ytterveggene under følger ikke med når et dekke på vegger blir frihånd og deretter får kant outer. Kontrollfunnene samme kveld er rettet (delvis yttervegg mot bod og i L-hus, IfcSpace, tak som blir stående, to dekker, panelet for eldre filer). Gjenstår også (lav): ytterveggene under et tak som ble stående ved «Ny etasje», går ikke opp av seg selv når taket flyttes eller slettes senere (panelet sier fra, og bytte av kant fram og tilbake fører dem opp). Hakket i en delvis yttervegg vises i 3D, på arket og i IFC, men `height` på veggen er overkant av dekket, så panelet for veggen viser den høyden. IfcSpace tar ikke hensyn til dekker på frihånd (hems).
- **Endre dekker som er tegnet, ved å dra kanter og hjørner:** laget 8. desember 2026 (punkt 4 i `docs/arbeidsko.md`, `src/0296_grip.js`, kommandoen `editShape`, test i `tests/test_grep_dekke.py`). Gjenstår (lav): grepene finnes på dekker, utsparinger (`GRIP.sopen`) og møbler (`GRIP.furn`), men ikke på fundament på frihånd (en oppføring i `GRIP` med `paths` som ringer, stripemur som åpne streker). Et nytt hjørne legges med klikk eller drag på punktet midt på kanten, ikke med klikk eller dobbeltklikk et vilkårlig sted på kanten. Grepene på et dekke som følger veggene, ligger på omrisset slik det er nå, og dekket blir frihånd ved første endring, så det følger ikke veggene etterpå (som når det flyttes alene). Rettet samme kveld etter kontrollen: et dekke i 2. etasje og over som blir frihånd av et grep, ligger fortsatt på ytterveggene under (`under`), så hakk, ny overkant, bytte av kant og sletting virker som før. Låst retning blir ikke hengende etter Esc eller Ctrl+Z midt i et drag (gjaldt også veggender), tall tas med Ctrl nede, piltast under kantdraget gir melding, Delete to ganger sletter ikke dekket, nytt tall etter et grep-drag virker, og pigg, klemt hjørne, hjørne på en annen kant og en kant forbi motsatt side avvises. Gjenstår (lav): flyttes en kant innover så en yttervegg under ikke lenger står langs kanten, blir veggen stående ved overkant og går ikke ned når dekket slettes (den hører ikke lenger til dekket). Flyttes et hjørne så figuren snur, beholder det flyttede hjørnet indeksen, men nabohjørnene bytter plass i lista.

- **Åpning uten dør** (9. desember 2026, `door.style:'aapning'`, test i `tests/test_apning_uten_dor.py`): laget. Gjenstår (lav): IFC har bare IfcOpeningElement uten egne egenskaper (ingen Pset med høyde og bredde, og den er ikke med i romgrensene). I 3D er åpningen bare hullet, uten foring eller listverk. (Rettet 9. desember 2026: den kan velges og vises som valgt i 3D og fasadene, og en åpning som går helt opp har ingen stiplet overkant i planen og ingen veggstripe over seg.)

- **Laftehoder i fasadene og 3D** (fra testen med en ny Claude-økt, 9. desember 2026): laft vises i dag bare som vannrette stokker, uten laftehoder i hjørnene. Laftehoder (stokkendene som stikker forbi hjørnet) i fasader, 3D og plan ville gjort laftede hytter mer gjenkjennelige.

- **Egne veggtyper:** løst 8. desember 2026. Prosjekt → Veggtyper har navn, farge, tykkelse, rolle (yttervegg, innervegg, levegg), kledning, ny type og sletting av ubrukte typer (`setType`, `deleteType`). 9. desember 2026 (JLo fant den ikke): «Ny veggtype …» og «Rediger veggtyper» ved veggtypen i veggverktøyet og panelet for en valgt vegg, og MCP-verktøyet `dnt_tegn_veggtype` (test i `tests/test_veggtype_knapper.py`). Gjenstår (lav): knappene finnes ikke når flere vegger er valgt.
- **Tak på bygg med arker og fløyer:** fase 1 (fløyer med mønelinje, L, T og U) er laget 8. desember 2026. Fase 2 og 3 i `docs/plan-tak-i-vinkel.md` gjenstår: arker og takopplett med egne arkvegger, halvvalm (valm, sprang i veggtoppen under en fløy med annen raftehøyde og grep for å dra endene av mønet er laget 8. desember 2026), «Gjør om til fløyer» og forslag til fløyer ved klikk og U, materialtekster og koter per fløy, og piper mot den skårne takflaten (`roofTopAt` finnes nå i `0297_roof.js` og brukes av materialtekstene, men ikke av pipene).

## Innspill fra brukere (8. til 10. desember 2026)

Kom inn med knappen Innspill (tabellen `dnt_tegn_innspill` i Supabase). Alle er sendt som forbedringsforslag, og ingen er kritiske feil.

**Gjort 10. desember 2026** (bestilt av JLo, `tests/test_innspill_forbedringer.py`):
- Velge ark for en tegning (`vp[visning].ark`), linje, firkant og sirkel på arket (L, K, C), skjule mål og tekst per tegning (`dims`, `text`), dør- og vindusskjema (`schedule`).
- Trapper er ikke gjennomsiktige: trappen som starter i etasjen tegnes over trappen fra etasjen under. Møbler og tekst står over trappene.
- Flytte romteksten og navnet på et møbel (`lab`, dra med musa). Alle møbler kunne allerede vise navnet («Vis navnet i planen og på arket»).
- Snapping til kantene på dører og vinduer og hjørnene i møbler og stolper. Dører og vinduer på linje med andre åpninger og hjørner.
- Q dreier det som settes inn (dør, vindu, møbel) og valgte dører.

**Gjenstår etter dette**
- **DXF uten trappebunn:** DXF hopper over hvit fyll, så trappene over hverandre kan gi rotete streker i DXF.
- **Figurene på arket** har fast strektykkelse og ingen fyll eller stiplet strek. Firkanten kan ikke dreies.
- **Skjemaet** står på arket som én tegning. Blir lista lengre enn arket, deles den ikke.
- **Flyttet romtekst** står fast i forhold til midten av rommet. Endres rommet mye, kan teksten havne utenfor.
- **Q i trappeverktøyet** dreier ikke (retningen gis med klikket).

**Nye ønsker fra JLo (10. desember 2026)**
- **Areal på rom av og på per tegning på arket:** en avkrysning «Vis areal» ved siden av «Vis mål» og «Vis romnummer og tekst», så rommene kan stå med nummer og navn uten areal. Panelet på arket står på Frys-lista, så JLo bestemmer når.
- **Dekkende figurer og enkel skravur på arket:** firkant, sirkel og en ny friform-figur (lukket polylinje) kan være dekkende (hvit fyll som skjuler det som ligger under) eller ha enkel skravur (skrå streker), så man kan skjule eller markere det man selv mener er fornuftig. Hvit fyll må også med i DXF (i dag hoppes den over, se trappene).
- **Svart-hvitt eller farge på plantegningene:** et valg (av/på) for om planene på arket, i PDF og i DXF tegnes i svart-hvitt eller med farger (for eksempel veggtyper, møbler og trapper i farge).
- **Påtegningene i menyen til venstre på arket, og ingen 3D der** (JLo 10. desember 2026): på tegningsarket flyttes verktøyene for påtegning (tekst, mål, linje, firkant, sirkel og så videre) til paletten til venstre og tas helt bort fra panelet til høyre. 3D-visningen skjules mens arket vises, siden den ikke trengs der. Da kommer lista med tegningene tydeligere fram i panelet til høyre. Interaksjonen på arket er på fryselista, så dette venter til JLo prioriterer det.
- **Angre på tvers av plan og 2D** (gjennomgang av trinn 2a, 10. desember 2026, lav): Ctrl+Z i planen kan angre en endring i en 2D-tegning uten at noe synes, og omvendt. Angre bytter ikke til 2D eller til tegningen som ble endret (etter angret sletting av en tegning vises en annen). Angre virker riktig, det er bare ikke synlig. Ønske: bytt til tegningen som ble endret, som angre bytter etasje i planen.

**Større ønske**
- **Egen 2D-modul for frihåndstegning** (10. desember): tegne fritt i 2D, hente utsnitt til tegningsarkene, og importere og eksportere CAD-filer for å jobbe videre på gamle tegninger eller tegninger fra andre. Utredet i `docs/plan-2d-modul.md`, ikke startet.

## Romskille (9. desember 2026)

- **Ikke i IFC:** delene blir egne IfcSpace, men selve romskillet (linjen) er ikke med i IFC (for eksempel som IfcVirtualElement). IfcSpace bruker bare ytterkanten av rommet, så en lukket sone midt i et rom blir ikke trukket fra IfcSpace for rommet rundt (arealet i programmet er riktig).
- **Endene følger veggen langs romskillets retning:** en ende som ligger i en vegg som flyttes, dreies, får nytt endepunkt eller ny tykkelse, flyttes langs linjen til veggflaten. Er linjen nesten parallell med veggen, eller treffer den ikke lenger veggen, står enden like langt ut på veggen som før, og da kan romskillet slutte å dele rommet (meldingen sier fra at rommene er slått sammen). Punktene midt på en linje med flere punkter står i ro.
- **Grep:** punktene endres med tall i panelet, ikke ved å dra dem i planen. Et punkt kan ikke legges til eller tas bort i panelet (tegn linjen på nytt).
- **Arket:** romtekstene for små deler kan komme oppå den stiplede linjen.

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
| 15 | Klikk på vegger som ikke lukker et bygg (gapahuk, gjerde av lg) i dekkevisningen lager et dekke formet som veggene, uten melding. Takvisningen legger tak over et gjerde av lg. Et lukket gjerde av lg (hundegård, gjerde rundt huset) får ringmur, dekke og tak ved klikk på gjerdet. | Gapahuk, B og klikk. L-gjerde av lg, R og klikk. Kvadrat av lg, G og klikk. | Lav | `addSlab` med vegg krever `closedWalls` som `addFound`. `foundWallsFor` tar bort skjermvegger i reserven `connected(w)` og gir melding «Et gjerde eller en levegg lukker ikke et bygg». |
| 16 | U midt i M-valg i fundamentvisningen bytter hva som flyttes (velger fundamentet under det største bygget). | To hus med ringmur, klikk på den lille, M, U, flytt. | Lav | Ta med `foundMovePick` i sperren for Tab, S, U og Q («Fullfør flyttingen først»). |
| 17 | U med frihånd på (S) legger likevel fundament eller dekke under bygget, i tillegg til frihåndsfiguren. | G, S, klikk fire punkter, U. | Lav | Når frihånd er på: fullfør figuren og gi meldingen «Frihånd er på. Slå den av med S for å legge under bygget.» |
| 18 | G U legger ringmur under et bygg som allerede har peler eller såle (Utebod-eksempelet). | Fil, Eksempel Utebod, G, U. | Lav | Finnes et lukket fundament av annen type under bygget, velg det og si fra. |
| 19 | Rettet 8. desember 2026: `addRoof` tar imot `lvl`. | | | |
| 39 | Slettes alle veggene under et vanlig tak (uten mønelinje), krymper taket til 250 mm langs den ene retningen: `delElement` regner `roofFrame` for hver vegg som slettes, så når bare én vegg er igjen, regnes `rect` fra den. Fantes før tak i vinkel, og referansen i `tests/ref/tak_regresjon.json` (uten_vegger, L 250) låser den fast. Fløyer har ikke feilen. | Hus (3125,6125)-(8875,9875), `addRoof {walls, kind:'flat'}`, `delete {ids: alle veggene}`: `rect` = {L 250, W 3750}. | Middels | Ta vare på `rect` fra før den første veggen slettes (som `wingWallGone` gjør for fløyer), og lag referansen på nytt. |
| 40 | En fløy med møne litt høyere enn taket den går inn i (under 300 mm, for eksempel 10 mm tykkere tak eller 1 grad brattere), ender ved mønet i det andre taket. Den lille gavlen over mønet og et trinn i kilrenna ved raftet (like høyt som forskjellen) blir tegnet. Er mønet mer enn 300 mm høyere (`RIDGE_STEP`), forlenges ikke enden. Raftutstikket på fløyen som går forbi gavlutstikket på hovedtaket (raft 400 mm og gavl 300 mm, standard), slutter ved veggen på hovedhuset, så ytterkanten får et hakk på 100 mm. | L-hus, fløy med `thick:260`. L-hus med standard utstikk. | Kosmetisk | Like høyder og like utstikk gir rene kilrenner. Senere: arkvegg (fase 2) under gavlen over mønet. |

## Bygg og ytterkant (wallCore, footprint)

Ytterkanten (`footprint`) er byttet 9. desember 2026 (trinn G i `docs/plan-forenkling.md`): veggbitene på ringen i vegggrafen slås sammen med polygon-clipping, i stedet for den egne logikken (`loopFootprint`, `outerFootprint`, `untangle`, `cleanRing`). Alle eksemplene og alle ferdige bygg i testene gir samme ytterkant innen 1 mm (`docs/fotavtrykk-sammenligning.md`). Feil 7, 9, 10 og 11 under er kontrollert på nytt med den nye metoden (9. desember 2026): 7, 10 og 11 finnes fortsatt, 9 er borte. Godtatt grensetilfelle: en kasse rundt et ytterhjørne som er halvferdig tegnet (to eller tre av fire vegger), kommer nå med i ytterkanten, fordi `wallCore` regner de korte veggene som en del av bygget. Ferdig kasse gir samme ytterkant som før.

| # | Feil | Gjenskaping | Alvor | Forslag |
|---|------|-------------|-------|---------|
| 7 | To bygg som deler et hjørnepunkt blir ett fundament med kryssende hull. | To rektangler som møtes i ett hjørne. | Lav | Finnes fortsatt (kontrollert 9. desember 2026, trinn G): ett fundament under begge. Gi ett fundament per bygg når to bygg bare møtes i et punkt (`wallGroups`). |
| 8 | Levegger tegnet som yttervegg (yv) som lukker en ring med husveggene, blir en del av bygget. | Hytte og uthus med to levegger av typen yv mellom. | Løst med veggtypen lg | Tegn levegger, gjerder og halvvegger med typen «Levegg, gjerde, halvvegg». Eldre filer må bytte type på leveggene (Tab). |
| 9 | Skrått sprang i laft (30 mm ut over 200 mm): innsiden av ringmuren krysser seg selv. Ytterkanten er riktig. | (0,0)-(6000,0)-(6000,2000) yv, (6000,2000)-(6030,2200)-(6030,4000) lv, resten yv. | Rettet med trinn G | Kontrollert 9. desember 2026: med den nye ytterkanten (6 hjørner, 26,53 m²) krysser innsiden av ringmuren (`insetRing`) ikke lenger seg selv (indre mål 5850 × 3850, før 5850 × 4412). Igjen: ved knekken går yttersiden av den tykkere yv-veggen 52 mm forbi laftveggen, en spiss 20 mm bred (gjæringen av flater med ulik tykkelse). Kosmetisk. |
| 10 | Kasse med sider på 250 mm rundt et ytterhjørne: to av kassens vegger faller ut av bygget (ingen fundament under dem). | Hus 6000×4000 og kasse (6000,3750)-(6250,3750)-(6250,4250)-(5750,4250)-(5750,4000). | Lav | Se på `wallCore`/`inNode` når alle knutepunktene langs kassen slås sammen. |
| 11 | Kort diagonal (100 til 177 mm) inne i et innerhjørne kutter hjørnet med noen få cm². | L-hus med vegg (4150,3000)-(4000,3150). | Kosmetisk | Ingen. |
| 12 | Anneks som berører husveggen innen 0,5 mm: tunet mellom dem fylles i ringmuren (regnes som lukket, som `meetsWall`). | Kontrollrunde r12, funn omriss4. | Valg for JLo | Berøring regnes som åpen når delen som faller bort er en spalte. |
| 49 | Spisse hjørner under ca. 29 grader får en avskåret spiss (ett hjørne mer) i ytterkanten: gjæringen i `footprint` begrenses til 4 ganger største halve veggtykkelse, ellers kappes enden rett av. Endret med trinn G (før: spiss). Samme ytre mål og areal. | Trekant (0,0)-(8000,0)-(0,1500) yv, ringmur: 5 hjørner (før 4), indre mål 7725 × 1446,5 (før 7742,7 × 1449,8). | Kosmetisk | Ingen, neppe aktuelt for DNT-hytter. |
| 50 | Rettet 9. desember 2026 (kontrollen av trinn G): to bygg med ytterflatene helt inntil hverandre ble ett fotavtrykk når `footprint` fikk veggene til begge (fundament eller dekke med vegger i flere bygg, `foundCovers`, `foundDetach`). Bitene samles nå per bygg før unionen, og det største gis, som før. | Hus 0..6000 × 0..4000 og anneks 6250..10000 × 0..3000 (yv), `addFound {kind:'slab', walls: alle 8}`: 6250 × 4250, 26,56 m² (feilen ga 10250 × 4250). | | |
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
| 27 | Rettet 8. desember 2026 (MCP 0.2.0): `OSError` ved lagring og eksport gir feil med sti og årsak, skjermbildet går gjennom feilbehandlingen, og uventede feil sier årsaken. | | | |
| 28 | Edge-vinduet lukkes når MCP-serveren stopper (Claude startes på nytt). Arbeidet ligger da bare i utkastet i MCP-profilen og kommer tilbake neste gang. | Tegn for hånd i vinduet og start Claude Desktop på nytt. | Middels | Beskriv det i README (lagre til fil først), eller start Edge som egen prosess og koble til med `connect_over_cdp`. |
| 29 | Rettet 8. desember 2026 (MCP 0.2.0): `dnt_tegn_apne` avviser JSON uten `walls` og `types`, og beskrivelsen sier at tegningen som er åpen, forkastes uten varsel. | | | |
| 30 | Rettet 8. desember 2026 (MCP 0.2.0): `dnt_tegn_angre` melder hvor mange steg som faktisk ble angret. | | | |
| 31 | Rettet 8. desember 2026 (MCP 0.2.0): `dnt_tegn_js` prøver som uttrykk først, og som funksjonskropp ved syntaksfeil. | | | |
| 32 | Relative stier lagres i `%USERPROFILE%\Documents`, ikke i Dokumenter-mappen når den er flyttet til OneDrive. | PC med Known Folder Move. | Lav | Hent mappen med `SHGetKnownFolderPath(FOLDERID_Documents)`. |
| 33 | Rettet 8. desember 2026 (MCP 0.2.0): `dnt_tegn_etasje` gir feil for ukjent etasje og godtar navnet. | | | |
| 34 | Ctrl+Enter i innspillskjemaet, eller Send etter Avbryt og ny åpning, kan sende samme innspill flere ganger mens det første er underveis. | Treg forbindelse, Ctrl+Enter tre ganger. | Lav | Flagg `fbBusy` i `sendFeedback`. |
| 35 | Esc lukker ikke innspillskjemaet når fokus står på body (etter klikk på overskriften). | Klikk på overskriften i skjemaet og trykk Esc. | Lav | La Esc-grenen i 04 lukke skjemaet med `closeFeedback()` når `fbOpen()`. |
| 36 | Ctrl+S, Ctrl+O og Ctrl+P i innspillskjemaet åpner nettleserens egne vinduer. | Ctrl+S i tekstfeltet. | Lav | `preventDefault` for disse i lytteren på `#fbDlg`. |
| 37 | Chrome rapporteres som Safari i konteksten til innspill. | Send innspill fra Chrome. | Lav | Velg Edg, Firefox, Chrome, Safari i fast rekkefølge. |
| 38 | Over 4000 tegn der tegn nr. 4000 er halve emojien, avvises hele innspillet av Postgres. | Lang tekst med emoji på grensen. | Lav | Kutt på kodepunkter: `Array.from(tekst).slice(0,4000).join('')`. |
| 42 | Dører følger a→b på veggen og rettes ikke opp av programmet (valgt av JLo 8. desember 2026). Et hus tegnet med klokka gir speilede dører. API-et advarer (`apiAfter`), og `dnt_tegn_vegg` med `lukket:true` snur ringen, men `dnt_tegn_apning` tar ikke imot «inn/ut» og «venstre/høyre sett utenfra» direkte. | Hus med klokka, `addOpening {kind:'door'}`. | Lav | Egne argumenter `slag:'inn'|'ut'` og `hengsel:'venstre'|'hoyre'` i `dnt_tegn_apning`, regnet om med `ringDir`. |
| 43 | Advarselen om vegger med klokka (`ringDir`) gjelder bare én enkel ring av yttervegger. Et hus med T-vegger i ytterringen, flere ringer som henger sammen, eller endepunkter som ikke treffer innen 1 mm, gir ingen advarsel. | L-hus med en yttervegg som ender midt på en annen. | Lav | Bruk ytterkanten (`footprint`) og retningen til hver vegg langs den. |
| 44 | Kontrollen i API-et dekker ikke alt i faktaarket: `updateLevel` godtar tomt navn, `addDim` kontrollerer ikke `ref` på punktene, og `addRoof` med `walls` sjekker ikke at veggene lukker et bygg. (`updateOpening` kontrolleres som `addOpening`, og duplikat fra `addFound`, `addSlab` og `addRoof` gir advarsel, rettet 8. desember 2026 om kvelden.) | `updateLevel {id, name:''}`. | Lav | Samme mønster som `addOpening` (liste over gyldige verdier). |
| 45 | Skjemaene i de typede verktøyene og listene over gyldige verdier i programmet (`CLAD`, `ROOF_MATS`, `WIN_OPS`, `DOOR_STYLES`) er skrevet to steder. Bare kommandolista kontrolleres av testen. | Ny tekking i `ROOF_MATS`. | Lav | Hent listene fra `DNTTegn` ved oppstart av serveren, eller test dem i `tests/test_mcp.py`. |
| 46 | Et feilstavet argument på øverste nivå (f.eks. `ender` i stedet for `ends` i `addRoof`) gir bare en advarsel, og kommandoen kjøres med standardverdien (gavl i begge ender). I et langt `dnt_tegn_flere` kan huset bli liggende med feil tak hvis klienten ikke leser advarslene. Beholdt som advarsel fordi det var bestillingen (arbeidskøen, punkt 2). Ukjente nøkler **inne i** en verdi (`over.eaves`, `win.sash`) gir feil fra 8. desember 2026 om kvelden. | `dnt_tegn_kjor addRoof {pitch:30, ender:{b:'valm'}}`. | Lav | La de typede verktøyene og `dnt_tegn_flere` avvise ukjente argumenter (feil endrer ingenting), eller gi et valg `streng`. JLo avgjør. |
| 47 | Skjermbildet av planen klipper bort panelet og hjelpelinja, men i et smalt synlig vindu (under 900 px) er planen bare 60 % av vinduets høyde, så bildet blir lite. | Edge-vindu 774 x 464 og `dnt_tegn_skjermbilde plan`. | Lav | Gjør planen høyere midlertidig mens bildet tas, eller bruk `page.set_viewport_size` uten vindu. |
| 48 | Testen med en ny Claude-økt (9. desember 2026): `over.g2` på en ende med valm brukes ikke (valmen får `eave` rundt), og det kom ingen advarsel. Nå forklart i hjelpen. | `addRoof {over:{g2:300}, ends:{b:'valm'}}` gir 500 mm utstikk på valmenden. | Lav | Advarsel i `apiAfter` når `g1`/`g2` gis for en ende med valm. |
| 41 | Rettet 8. desember 2026: bildene som ble tegnet før 3D-lerretet var vist første gang, gikk tapt (det var ikke `R` som manglet). 3D tegnes nå på nytt i hvert bilde de første 5 sekundene (`warm3D`), test i `tests/test_gulvplate_3d.py`. | | | |

## Tak i vinkel, fase 1 (8. desember 2026)

| # | Feil eller svakhet | Gjenskaping | Alvor | Forslag |
|---|------|-------------|-------|---------|
| T1 | Der en fløy ligger i flukt med gavlen på hovedtaket og utstikkene er ulike (raft 400 mot gavl 400 fra en annen kant), blir det en kort kant (`kant`) i takflaten i stedet for en ren skjøt. | L-hus med fløyen i flukt med østgavlen. | Kosmetisk | Juster utstikket på gavlen til fløyens raft når de ligger i flukt. |
| T2 | Undersiden av en fløy som går inn under en annen, får et trinn der oversiden til den andre ligger over den. Synlig bare i snitt gjennom kilrenna. | L-hus, snitt langs kilrenna. | Kosmetisk | Skjær undersiden mot undersiden til den andre fløyen. |
| T3 | Rettet 8. desember 2026: vegger under en fløy følger undersiden av takene de står under, med loddrett sprang der et tak slutter (`wallTop` med `exact`, `wallCover`). Test i `tests/test_tak_grep.py`. Kontrollfunn samme kveld rettet: gavlveggen under en lavere fløy kappes ved raftet i IFC (gavltrekanten er egen), laftehoder og vegger forbi raftet under utstikket følger undersiden av utstikket, for kort tall i gjentak etter grep-drag gir melding, `ref wl` slippes når mønet dreies bort fra veggen, og `ref wl` til feil vegg eller etasje avvises i API-et. | | | |
| T4 | Piper bruker høyeste punkt på taket, ikke den skårne flaten der pipa står. | Pipe i kilrenna på et L-hus. | Lav | `roofTopAt(p)` fra flatene i `roofCutOf`. |
| T5 | Rettet 8. desember 2026: grep i endene av mønet i takvisningen, og M (og Q) på en fløy flytter hele mønelinjen. Test i `tests/test_tak_grep.py`. | | | |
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
| T17 | En vegg under en fløy som er høyere enn raftet til fløyen, kappes ned til undersiden av taket (bevisst, se avgjørelsene i `docs/arbeidsko.md`). Vanlige tak uten mønelinje lar fortsatt veggen stå over taket, som før. | Vanlig saltak med raftehøyde 2100 over vegger på 2400. | Lav | Gjør det samme for alle tak når regresjonsreferansen kan lages på nytt. |
| T18 | I IFC er biten av en vegg under en fløy som er lavere enn veggen, en flat bit med den høyeste toppen i biten (som hakkene under dekker). Under et skrått tak (en dreid vegg under en pulttakfløy) kan den stikke litt opp i taket i IFC, men ikke i 3D og på arket. | Pulttakfløy over en vegg som er høyere enn raftet. | Kosmetisk | Del biten i flere, eller bruk profilen til veggen i IFC. |
| T19 | Grepene på mønet viser ikke hvor gavlen eller enden havner før musa slippes (taket tegnes på nytt mens det dras, men enden kan flytte seg til en vegg på tvers). Et drag som gir samme mønelinje som en annen fløy, blir stående der det sist var gyldig og forkastes når musa slippes. | Dra en ende oppå enden av en annen fløy. | Kosmetisk | Melding i statuslinjen under draget. |

## Trapper og utsparinger (8. desember 2026)

Laget: utsparing (H) og trapp (E) med typene rett, repos 90° og 180°, bratt trapp, stige og utvendig med plattform, punkt 6 i `docs/arbeidsko.md`, test i `tests/test_trapp.py`, `tests/test_utsparing.py` og `tests/test_trapp_typer.py`. Gjenstår:

- **Svingt trapp** (vindeltrinn, fase 5 i planen) er ikke laget.
- **Snu (S) en trapp med repos** legger foten i toppen av siste løp og svinger motsatt vei, med samme fotavtrykk (rettet etter kontrollfunn 8. desember 2026, kveld: i L bytter reposets dybde `land` og bredde `lw` plass). `n1` blir `auto` når antallet er det auto gir, så en fast `n1` som tilfeldigvis er lik halvparten, blir auto etter to snuinger.
- **Utvendig trapp og etasjehøyden:** `setSite ground` avvises når en trapp med foten på terrenget blir lavere enn 300 mm, men å endre høyden på en etasje (`updateLevel z`) med en utvendig trapp kontrolleres ikke på samme måte. Punktet flyttes ut til ytterflaten bare når trappen lages (`addStair` og verktøyet), ikke når den flyttes eller dras inn i en vegg senere.
- **Tekstene ved trappen på arket** legges utenfor langs sidene når de ikke får plass i løpet (stige, bratt trapp, kort utvendig trapp). De kan da komme borti snittmarkeringen eller andre tegninger ved siden av trappen.
- **Utvendig trapp** går bare fra terrenget (eller `z0`) opp til en plattform i samme etasje. Plattformen er massiv (ikke dekke på stolper), og terrenget er flatt (`setSite ground`). Trapp fra terrenget opp til en annen etasje, og trapp med repos ute, finnes ikke. Plattformen kontrolleres ikke mot døra (plassering og slagretning).
- **Bratt trapp og stige** er tegnet med vanger og trinnplater uten neser. Stigen er en bratt leider med trinn, ikke en stige med runde trinn. Unntaket i TEK17 (hems, ikke rømningsvei) kontrolleres ikke, det står bare i kontrollen.
- **Hullet til en trapp med repos** er et polygon rundt det som trenger fri høyde.
- **Rekkverk og håndløper** tegnes ikke (JLo valgte å vente), heller ikke rundt plattformen på en utvendig trapp. `rail` brukes bare i kontrollen.
- **TEK17-tallene** i `STAIR_TEK` og `STAIR_RULES` er ikke kontrollert mot gjeldende versjon (`kontrollert:false`, panelet sier fra). Avstand fra dør til trapp og rekkverk rundt åpningen kontrolleres ikke.
- **Neser** (`nose`) finnes i modellen, men tegnes ikke og er ikke i panelet. Rett trapp og trapp med repos er lukkede (massivt løp med `waist`), bare bratt trapp og stige er åpne.
- **Trappens hull** har ikke grep (det følger trappen). Vil man endre det, må det løsrives (flytt det alene eller `free:1`), og da lager trappen ikke hull lenger (`hole:0`).
- **En trapp går bare én etasje opp**, fra gulvet (`z0`) til overkanten av dekket i etasjen rett over (`z1` kan justere). `to` forbi en etasje avvises (rettet etter kontrollfunn 8. desember 2026, kveld). En trapp fra terreng finnes bare som utvendig trapp med plattform i samme etasje. Står foten på et dekke med `top` ulik 0 i sin egen etasje, følger ikke `z0` med av seg selv.
- **Utsparing bundet til ett dekke** (`slab`): kan settes i API-et, men panelet har ikke noe felt for det. Slettes dekket, gjelder hullet alle dekkene i etasjen igjen.
- **Avsatser** ved foten og toppen av trappen er ikke en del av modellen og kontrolleres ikke. Reposet i L og U og plattformen kontrolleres (dybde minst bredden, og 1500 mm for flere boenheter).
- **Skjermbildene i tutorialen og hjelpen** viser verktøystolpen uten knappene Trapp og Utsparing, og hjelpen har ikke bilder av trappetypene (`tutorial_utebod.py` er ikke kjørt på nytt).
- **Plansymbolet** i etasjen over viser hele trappen under hullet med NED. Trapper som går gjennom flere etasjer over hverandre, er ikke prøvd.

## Kjeller (9. desember 2026)

Laget 9. desember 2026 (`addLevel {below:1}`, «Ny etasje under», test i `tests/test_kjeller.py`). Gjenstår (lav):
- **IFC:** ingen egen detalj for kjelleren (IFC har lav prioritet, JLo 9. desember 2026). Den blir en vanlig IfcBuildingStorey med negativ Elevation, grunnmuren er IfcWall som andre vegger, og fundamentet ligger i den nederste etasjen. Ingen egenskap for at veggene står mot terreng, og ingen fuktsikring, drenering eller isolasjon.
- **Grunnmuren kopieres på senterlinjen** til veggen over. Med grunnmur 200 under en yttervegg 250 ligger ytterflaten av grunnmuren 25 mm innenfor veggen over. Ønskes den i liv med ytterflaten, må veggene flyttes for hånd.
- **Vinduer, dører og innervegger** kopieres ikke ned. Kjellervinduer, trapperom og skillevegger tegnes for hånd. Piper og stolper i 1. etasje forlenges ikke ned i kjelleren.
- **Fasadene** skjuler det som ligger under terreng bare når bygget har en etasje under 0. Uten kjeller vises vegger som går under terreng (base under terrenget) som før. Terrenget er fortsatt bare en vannrett linje, så en kjeller i skrånende terreng (sokkel) kan ikke vises.
- **Slettes kjelleren**, blir etasjeskilleren i gulvet over liggende som et dekke på frihånd (som når en annen etasje slettes). Fundamentet flyttes opp under veggene på samme sted i etasjen over, men bare når det er den nederste etasjen som slettes.
- **Slettes 1. etasje** mens det finnes en kjeller, blir den neste etasjen over nullpunktet 1. etasje (romnummer og planen «plan» på arket følger den). Finnes ingen etasje over 0, blir den øverste kjelleren 1. etasje i romnummer og på arket, men står i samme høyde under 0. Den kan flyttes opp til 0 (med fundamentet), og en ny etasje over blir 1. etasje på 0 (rettet 9. desember 2026). Navnet «Kjeller» endres ikke av seg selv.
- **Terrenget i snittet** stopper ved ytterflaten av kjellerveggene, men bare for bygg som er lukket i kjelleren (`buildingsOn`). En kjeller med åpne vegger får terrenglinja tvers gjennom som før.
- **Ringmur, stripemur og peler** under en kjeller går `depth` under overkanten (kjellergulvet), ikke under terreng. Et fundament i en eldre fil med overkant lavere enn terreng minus `depth` (før 10 mm tykt) får samme regel.

## Møbler (9. desember 2026)

Eget møbel, navn, høyde over gulvet, inntil vegg i API-et og grep er laget 9. desember 2026 (test i `tests/test_mobler.py`). Gjenstår (lav):
- **IFC:** et eget møbel er bare et ekstrudert omriss (IfcFurniture med navnet, ingen farge, ingen egenskaper). Bibliotekets møbler er fortsatt en boks.
- **Rund og oval** er en 32-kant. På fasadene (når inventaret er slått på) kan kantene mellom flatene vises som tynne loddrette streker. I snittet er dette løst 9. desember 2026: snittet viser aldri møbler (JLos avgjørelse, `docs/plan-forenkling.md` avsnitt 5).
- **Inntil vegg** gjelder bare når møbelet legges eller endres med `wall` eller `inntil`. Flyttes veggen etterpå, blir møbelet stående.
- **Navnet i planen** kan overlappe andre streker i små møbler, og står i møbelets midte også for en fri form der midten ligger utenfor (et L).
- **Grep** finnes bare i planen (ikke på arket og i 3D), og ikke på runde og ovale møbler eller bibliotekets møbler.

## Andre kjente begrensninger

- Ingen svingt trapp eller rekkverk.
- Terreng bare som bakkelinje (`M.site.ground`).
- Tak i én etasje om gangen.
- Buer i DXF-polylinjer blir rette, og DXF (R12) har ikke strektykkelser (fargene på lagene skiller dem).
- Plansymboler for vindu er enkle.
- IFC-import mangler.
- Tegningsark: romtekster kan overlappe veggene i små rom, og runde stolper og piper er bokser i fasadene.

Hvordan koden er bygd, står i `docs/arkitektur/` (oversikt i CLAUDE.md). Nye grensetilfeller føres her og rettes bare når de er funnet i en ekte DNT-tegning eller gir feil på byggesøknadstegningene. Mangler utover regelen for nye funksjoner i CLAUDE.md føres som ønske, ikke som feil.
