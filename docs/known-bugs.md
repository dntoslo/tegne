# Known bugs (kjente feil) og forbedringsliste

Feil som er funnet i testing og ikke rettet. I testfasen rettes bare kritiske feil. Resten samles her og tas med videre.
Mål i mm, x øst, y nord. yv = yttervegg 250 mm, lv = laft 150 mm, lg = levegg, gjerde, halvvegg. «Uten pc» = uten polygon-clipping
(som nettleserpanelet i Claude-appen).

Sist oppdatert 8. desember 2026.

## Forbedringsliste (ønsker fra JLo)

- **Egne veggtyper:** definere nye veggtyper i panelet (navn, tykkelse, farge, yttervegg eller ikke, kledning). API-et har `setType`, men panelet kan bare endre kledningen.
- **Tak på bygg med arker og fløyer:** tak som består av flere deler (hovedtak med ark, vinkelbygg med fløyer) og skjæres mot hverandre. I dag er hvert tak ett saltak, pulttak eller flatt tak over én rektangulær ramme.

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
| 19 | `addRoof` i API-et tar ikke imot `lvl` (taket havner i etasjen som vises). | `run('addRoof',{lvl:l2})` mens 1. etasje vises. | Lav (bare API) | Ta imot `lvl` som `addSlab` gjør. |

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

## Andre kjente begrensninger

Se «Kjente begrensninger» i `CLAUDE.md` (trapper, åpninger i dekker, terreng, IFC-import, DXF R12 uten strektykkelser, romtekster i små rom).
