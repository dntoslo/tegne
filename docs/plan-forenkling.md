# Plan for forenkling av DNT Tegn

Forslag, 9. desember 2026. Ingen kode er endret. Planen bygger på en kartlegging av koden, testene og CLAUDE.md. Tall for linjer, byte og tid er målt eller anslått, og det står når de er usikre.

Om ordene i planen:

- **Punkt 1 til 6** er de seks problemene fra samtalen (tabellen under). **Avsnitt 1 til 8** er overskriftene i dette dokumentet. **Trinn 1 til 6** er trinnene for punkt 1 i avsnitt 2. **Trinn A til H** er den samlede rekkefølgen i avsnitt 8. Samme sak kan derfor ha to navn, og da står begge, for eksempel «trinn G (punkt 1, trinn 5)».
- **Frys** betyr: ingen nye varianter eller utvidelser, men kritiske feil rettes fortsatt. Ingenting fjernes.
- **Reservegrein**: kode som bare brukes når et bibliotek mangler, for eksempel når siden er åpnet uten nett.
- **CDN**: bibliotekene (polygon-clipping og three.js) lastes fra nettet hver gang programmet åpnes. **Bake inn** betyr at de ligger i selve index.html.
- **polygon-clipping**: et bibliotek som slår sammen og trekker fra flater, for eksempel alle veggene til én figur (en union).
- **PWA**: nettside som kan installeres som et program.
- **Tokens**: enheten Claude måler tekstlengde i. Færre tokens gir mer plass til selve arbeidet.
- **Parallell kjøring**: flere testfiler kjøres samtidig i stedet for én om gangen.
- Avsnittet «Konkrete grep» under tester er skrevet for Claude Code og kan hoppes over.

JLo ba om en plan der tre punkter er stedene å starte:

- Punkt 1: bake inn polygon-clipping og fjerne egen reserveløsning.
- Punkt 5: raskere tester.
- Punkt 6: kortere CLAUDE.md.

I tillegg en vurdering av hva snittet faktisk skal vise, og hva som skal prioriteres i punkt 4 (at hver ny funksjon må inn overalt). IFC har lavest prioritet nå.

De seks punktene fra samtalen, til oversikt:

| Nr | Problem | I denne planen |
|---|---|---|
| 1 | Egen reserveløsning når polygon-clipping mangler | Start her |
| 2 | Programmet gjetter sammenhenger i stedet for å lagre dem | Senere, kort omtalt |
| 3 | For mange grensetilfeller er rettet | Senere, forslag til regel |
| 4 | Hver funksjon må inn overalt | Støttematrise og regel |
| 5 | Treg tilbakemelding fra tester | Start her |
| 6 | CLAUDE.md er blitt en detaljlogg | Start her |

## 1. Sammendrag

1. **Bake inn bibliotekene** (polygon-clipping og three.js) i index.html. Da virker rom, utsparinger, 3D og fasader også uten nett, og PWA-planen blir enklere. Ingen endring i selve tegnekoden. Lite arbeid, lav risiko.
2. **Fjerne de rene reservegreinene** for drift uten polygon-clipping. Det gir færre veier gjennom koden, men lite kode spart (anslagsvis 20 til 40 linjer, ikke talt nøyaktig). `enclosed` blir stående, fordi den også brukes med biblioteket lastet. Lav risiko.
3. **Bytte ut den egne ytterkant-logikken** (trinn G, som er punkt 1, trinn 5). Opprinnelig foreslått utsatt, fordi den endrer geometrien. **JLo 9. desember 2026:** godkjent. Laftevegger tegnes manuelt med utstikk («det er godt nok»), så ytterkanten trenger ingen egne regler for laft. **Gjort 9. desember 2026** etter en sammenligning (se «Trinn G, gjort 9. desember 2026» i avsnitt 8).
4. **Raskere tester** med et felles kjøreskript (`tests/kjor.py`), en rask kjerne på under ett minutt med parallell kjøring, og venting på at siden er klar i stedet for faste pauser. Full pakke anslagsvis 1,5 minutter i stedet for 4,5 med parallell kjøring, og under ett minutt når pausene også er borte (se tabellen i avsnitt 3).
5. **Kortere CLAUDE.md**: fra ca. 10 600 ord til ca. 1 200 til 1 600. Detaljene flyttes til temafiler i `docs/arkitektur/`, og historikken til `docs/historikk.md`.
6. **Snittet** skal først og fremst dokumentere høyder. Det mangler høydemål (fri høyde, gesims og møne fra terreng). Forskriften krever ikke disse målene, men kommunenes veiledere ber om dem. Bjelker, kledningsmønster og møbler i snittet ber ingen om, og de kan forenkles eller tas bort.
7. **Regel for nye funksjoner**: en ny elementtype trenger bare det byggesøknaden og angre krever. Typet MCP-verktøy, grep med mus, IFC og automatisk «følger med» kommer bare ved konkret behov. Argumentene til kommandoene skrives ett sted (trinn I, **gjort 9. desember 2026**).
8. **Rekkefølge**: tester først (kjøreskript og faste pauser, så resten kan sjekkes raskt), så polygon-clipping, så CLAUDE.md, så snittet. Punkt 2 og 3 tas senere.

## 2. Punkt 1: polygon-clipping

### Hva som er reserve, og hva som ikke er det

Det viktigste funnet: det meste av den egne geometrien er **ikke** reserve. Funksjonen `footprint()` i `src/028_found.js` prøver først den egne logikken (`loopFootprint`, så `outerFootprint`). Polygon-clipping brukes bare når ingen av dem gir en ring, også når biblioteket er lastet. Det er kontrollert i koden.

| Del | Hva den gjør | Brukes bare når polygon-clipping mangler? | Forslag |
|---|---|---|---|
| `loopFootprint`, `outerFootprint`, `untangle`, `cleanRing` (ca. 115 tette linjer, 11 kB) | Ytterkanten av bygget, med laft, sprang, doble vegger | Nei, brukes alltid | Byttet ut i trinn G (9. desember 2026) med en union fra polygon-clipping |
| `wallGraph`, `wallCore`, `bridges`, `buildingsOn`, `cornerCross` | Hvilke vegger som er et bygg | Nei | Behold. Polygon-clipping kan ikke erstatte dette |
| `enclosed` (seksten retninger) | Hva som er omsluttet av en gruppe vegger | Nei. `floorCtx` (src/02_core.js) bruker den alltid for vegger som ikke lukker et bygg (glipe, carport): `og` i etasjen over, `own` og `carries({g,fp:null})` | Behold |
| Greinene `b.fp?…:enclosed(…)` i `floorCtx` | Bygg uten fotavtrykk | Ja, i praksis | Fjern greinene, ikke selve `enclosed` |
| Bygg uten fotavtrykk i `largestBuilding` | Største bygg målt med boks | Ja, i praksis | Fjern |
| `!window.polygonClipping`-greiner i 025, 02, 0298, 05, 08 | Meldinger og tomme svar uten biblioteket | Ja | Fjern |
| Meldingen «krever nett» for 3D | Sperre når three.js mangler | Ja | Fjern når three.js er bakt inn |

### Trinn

| Trinn | Hva | Test |
|---|---|---|
| 1 | Legg polygon-clipping og three.js med lisenstekst i en ny mappe `vendor/`. `build.py` setter dem inn i index.html i stedet for CDN-lenkene. Ingen endring i `src/` | Hele pakken skal gi likt resultat. Åpne index.html med nett av, og i Claude-appens nettleserpanel |
| 2 | Forenkle `skill/` (`tegn.py`, `lag_skill.py`) og `tests/common.py`, som i dag kopierer eller ruter bibliotekene. MCP-serveren har ingen egen kopi (den åpner github.io eller en lokal index.html), men virker uten nett når bibliotekene er bakt inn | `test_mcp.py`, skill-`sjekk` og et utvalg tester |
| 3 | Kjør sjekkene «uten polygon-clipping» i `test_fotavtrykk.py` (og de tre med U, klikk og takknappen i `test_runde5.py`) med biblioteket lastet | Viser hvilke sjekker som faktisk avhenger av at biblioteket mangler. De fleste bør gi samme tall |
| 4 | Fjern de rene reservegreinene (tabellen over, `enclosed` blir stående) og tekstene om «krever nett» i hjelpen og `known-bugs.md` | Hele pakken, pluss en ekstra sjekk av hems og endret etasjehøyde |
| 5 | Trinn G, godkjent av JLo 9. desember 2026 og **gjort samme dag**: `outerFootprint` med flere er byttet mot en union fra polygon-clipping. Ingen egen regel for laft (lafteveggene tegnes manuelt med utstikk) | Sammenligningstest først (`tests/sammenlign_fotavtrykk.py`, `docs/fotavtrykk-sammenligning.md`) |
| 6 | Oppdater CLAUDE.md og temafilene | |

Størrelse på index.html: i dag ca. 740 kB. Med bare polygon-clipping ca. 770 kB, med begge bibliotekene ca. 1,37 MB. Det er uproblematisk lokalt og på GitHub Pages.

### Risiko

- **Trinn 1 til 4**: lav, så lenge `enclosed` blir stående. Når polygon-clipping er lastet, som er det vanlige i Edge og Chrome, endres ingen geometri. Det eneste som endres, er oppførselen når biblioteket manglet. Å fjerne `enclosed` helt ville derimot endre hva som følger med når etasjehøyden endres (glipe og carport), og er ikke med i planen.
- **Usikkert**: om det finnes helt spesielle tilfeller der polygon-clipping ikke gir noe fotavtrykk for et bygg, og der `enclosed` i dag redder resultatet gjennom `b.fp`-greinene. Trinn 3 skal avdekke det. **Sjekket i trinn C:** alle 145 byggene i referansen fikk fotavtrykk med biblioteket lastet.
- **Trinn 5**: høy. Fotavtrykket brukes av ringmur, såle, dekker med kant inner, gulvplata i 3D, omrisset på arket, kontrollen av tak på rektangel og valget av største bygg (U). Laftehus gikk alltid gjennom `outerFootprint`, så typiske DNT-hytter blir berørt. **Etter trinn G:** alle eksemplene og alle ferdige bygg i testene gir samme ytterkant innen 1 mm (se avsnitt 8).
- **Lisens**: begge bibliotekene er MIT. Den lokale kopien av polygon-clipping har verken lisensfil eller lisenskommentar. three.min.js har MIT-kommentaren i filhodet, men heller ingen lisensfil. Legg ved lisensfil for begge i `vendor/` (mappen der de innbakte bibliotekene skal ligge).

### Hvordan vi sjekker at eldre filer gir samme resultat

Fundament og dekker lagrer veggene de hører til, ikke ferdig geometri. Fotavtrykket regnes ut på nytt hver gang en fil åpnes. Derfor:

1. Lag et lite skript som åpner alle testmodellene og eksemplene (Slettningsbu, Utebod, JLos L-hus og modellene i testene), og skriver fotavtrykk, areal og antall hjørner per bygg til en referansefil, på samme måte som `tests/ref/tak_regresjon.json`.
2. Kjør det før og etter hvert trinn. Trinn 1 til 4 skal gi null avvik.
3. For trinn 5: regn begge metodene side om side og list avvikene med skjermbilde, så JLo kan se hva som endres før noe byttes.

## 3. Punkt 5: tester

### Hvor tiden går i dag

- 39 testfiler, 1839 sjekker, ingen feil i siste kjøring. Full kjøring tar ca. 4,5 minutter, én fil om gangen.
- **Faste pauser** utgjør ca. 122 sekunder i koden, mer enn 45 prosent av tiden. Etter at siden er åpnet, venter testene 0,5 til 1,6 sekunder, men siden er klar etter ca. 0,3 sekunder (målt).
- Å starte nettleseren er billig (ca. 1 sekund per fil).
- **`test_mcp.py` hoppes over** når den ikke kjøres med `uv run --with ./mcp` (pakkene `mcp` og `dnt_tegn_mcp` kan ikke importeres, og filen avslutter uten feil). Ved vanlig `python tests/test_mcp.py` gir den 0 OK uten FAIL, også når uv er installert. MCP-serveren blir altså ikke testet i den raske kjøringen.
- Bare 4 av 39 filer gir feilkode ved FAIL. De andre må leses som tekst.

Punktene over beskriver tilstanden før trinn A. Se «Trinn A, gjort 9. desember 2026» i avsnitt 8 for det som er endret.
- Hvorfor en kjøring tidligere tok rundt 30 minutter, er ikke kjent. Sannsynlige grunner er tester som hang (Playwright venter 30 sekunder per handling som feiler), flere kjøringer samtidig, eller at filene ble kjørt én og én med egne verktøykall. Usikkert.

### Rask kjerne og full pakke

| Pakke | Innhold | Tid (anslag) | Når |
|---|---|---|---|
| Rask kjerne | Kommandoer (`api_kommandoer`, `mcp`), rom (`romskille`, `rom`), fotavtrykk (ny `test_fotavtrykk.py`, `fundament`, `gulvplate_3d`), tak (`tak_regresjon`, `tak_vinkel`, `valm`), etasjer og dekker (`etasjer`, `kjeller`, `dekke_innenfor`), trapp (`trapp_typer`, `utsparing`), ark (`tegningsark`, `apning_uten_dor`) | 30 til 45 s parallelt | Etter hver endring |
| Full pakke | Alle `test_*.py`, også `test_mcp` med `uv` | Se tabellen under | Før commit |
| Sjelden | `visuell_*.py`, `tutorial_utebod.py`, ny referanse for tak | Varierer | Når skjermbilder eller referanser skal lages på nytt |

`test_mcp` tar ca. 25 s (målt i trinn A).

### Kjøreskript: `tests/kjor.py`

- `python tests/kjor.py --rask`, `--alle`, `--sjelden`, eller filnavn.
- `-j N` for antall samtidige filer (standard 4, fordi 3D uten skjermkort bruker mye prosessor).
- Tidsgrense per fil (300 sekunder, `--tid`), så en fil som henger, ikke stopper alt.
- Teller OK, FAIL, krasj (Traceback, Pythons feilutskrift), «ERR» med innhold, «HOPPET OVER» og «SKIP» (en pakke som ezdxf, pymupdf eller ifcopenshell mangler). En test som hoppes over, regnes som mangler, ikke som bestått.
- Skriver en tabell med tid per fil og lagrer utdata i `tests/ut/kjoring/`.

Parallell kjøring ser trygg ut, fordi hver fil har egen nettleser og egne filnavn i `tests/ut`. Unntaket er filer som skriver til repoet (under).

### Konkrete grep

1. **Felles hjelpefil**: utvid `tests/common.py` med det som i dag er kopiert inn i hver fil (`ok`, `chk`, `R`, `B`, oppsett av siden, innsamling av sidefeil, IFC-kontroll).
2. **Vent på at siden er klar** (`wait_for_function('window.DNTTegn')`, venter til programmet er lastet) i stedet for 0,5 til 1,6 sekunder fast.
3. **Kortere ventetid ved feil**: `set_default_timeout(5000)`, så en handling som feiler, ikke venter 30 sekunder.
4. **Vent på neste bilde** (to `requestAnimationFrame`, til nettleseren har tegnet skjermen på nytt) i stedet for faste pauser på 60 til 400 ms etter klikk og taster.
5. **Feilkode 1 ved FAIL** i alle filer. Erstattet i trinn A: `kjor.py` teller linjene, så filene er ikke endret.
6. **Del opp `test_runde5.py`** (26 sekunder, den tregeste): bygg og fotavtrykk ut i `test_fotavtrykk.py` med bare kall til API-et.
7. **Flytt skriving til repoet**: gjort i trinn A. `test_tegningsark.py` og `tutorial_utebod.py` skriver til repoet bare med `--skriv-repo`, ellers til `tests/ut/repo/`.
8. **Senere**: ordne kontrollrundene (`runde3`, `runde4`, `runde5`, `felt_angre_etasjer`, `tab_drag_dekke`) etter tema i stedet for etter når feilene ble funnet. Slå sammen de små, gamle testene (`rom`, `dor_pipe`, `tegning_markering`) med nyere filer som dekker det samme.

### Tid for full pakke

| | Én om gangen | Parallelt (4 samtidig) |
|---|---|---|
| Med faste pauser (før trinn F) | ca. 4,5 min (målt, 279 s) | ca. 1,3 min (målt i trinn A, 80 s) |
| Uten faste pauser (trinn F) | ca. 3 min (målt, 178 og 179 s) | under 1 min (målt, 56 s tre ganger) |

Parallell kjøring kom i trinn A, og oppryddingen av pausene i trinn F (se avsnitt 8).

## 4. Punkt 6: CLAUDE.md

### I dag

CLAUDE.md har 148 linjer, men ca. 10 600 ord, og lastes i hver økt (anslagsvis 18 000 til 20 000 tokens, ikke talt nøyaktig). Arkitekturavsnittet alene er ca. 7 500 ord. Det blander tre ting:

- varig kunnskap om koden,
- historikk (datoer, testrunder, «avtalt med JLo»),
- detaljer som også står i `mcp/dnt_tegn_mcp/api.md`, planfilene og hjelpen.

### Ny innholdsfortegnelse

1. Formål og avgrensning (5 linjer)
2. Bygg og kjør
3. Tester (kjøreskriptet, rask kjerne og full pakke, IFC-kontroll)
4. Regler (alle endringer gjennom `CMD`, mm og akser, yttervegger mot klokka, åpninger og endepunkter, oppdater `src/argumenter.json` (lager `CMD_ARGS` og api.md), oppdater hjelpen, testfase og `known-bugs.md`, offentlig repo, bokmål uten tankestrek, tak uten `ridge` skal gi samme geometri som før)
5. Datamodell i korte trekk (`M`, schema, `migrate`, etasjer og `lvl`, id-prefikser)
6. Kart over `src/`: én linje per fil i filnavnrekkefølge, med `mcp/`, `skill/`, `hjelp/` og `tools/`
7. Det som skjer automatisk (`syncRooms`, `splitFollow`, `slabRaise` og `slabLower`, `stairSync`, `setLevelZ`), ca. 6 linjer
8. Hvor detaljene står (tabell: tema til fil)
9. Neste steg (3 punkter)
10. Testcase og repo (4 linjer)

### Hvor detaljene flyttes

| Ny fil | Innhold fra dagens CLAUDE.md |
|---|---|
| `docs/arkitektur/etasjer.md` | Etasjehøyder, hva som følger med, kjeller, dekker innenfor ytterveggene |
| `docs/arkitektur/bygg-fotavtrykk.md` | Hva som er et bygg, ytterkanten, største bygg, U-tasten, kjente kanttilfeller som liste |
| `docs/arkitektur/tak.md` | Tak som følger veggene, fløyer, skjæring, valm, veggtopp under flere tak, mønelinje-verktøyet |
| `docs/arkitektur/trapper.md` | Trapper og utsparinger (peker til planfilen for bakgrunn) |
| `docs/arkitektur/dekker-grep.md` | Dekker og grep på hjørner og kanter |
| `docs/arkitektur/fundament.md` | Fundamenttyper og frihånd |
| `docs/arkitektur/rom-romskille.md` | Rom og romskiller |
| `docs/arkitektur/aapninger.md` | Dører, vinduer, åpning uten dør |
| `docs/arkitektur/ark.md` | Tegningsark, snitt, fasader, påtegning, PDF og DXF |
| `docs/arkitektur/ui-hurtigtaster.md` | Visninger, vinduet, felt og fokus, hurtigtaster (hvordan de er laget. Brukerens liste står i `hjelp/bruksanvisning.md`) |
| `docs/arkitektur/api.md` | Bare API-laget (`CMD_ARGS`, `apiCheck`, `apiAfter`, `batch`). Argumentene skrives i `src/argumenter.json`, og lista i `mcp/dnt_tegn_mcp/api.md` lages fra den |
| `docs/arkitektur/mcp.md` | MCP-serveren, installering, skill-forsøket, innspillknappen |
| `docs/historikk.md` | Testrundene, kontrollrundene, MCP-versjonene, datoer og avtaler |

Avgjørelser som i dag står som «avtalt med JLo (dato)», blir stående i temafilen som en regel uten dato. Datoen flyttes til historikken.

### Lengde før og etter (anslag)

| | Før | Etter |
|---|---|---|
| CLAUDE.md, ord | ca. 10 600 | 1 200 til 1 600 |
| CLAUDE.md, tokens per økt | ca. 18 000 til 20 000 | ca. 2 500 |
| Temafilene samlet, ord | | 8 000 til 9 000, kan krympes 20 til 30 prosent |

### Risiko

- **En ny økt vet ikke om skjulte sammenhenger.** Derfor punkt 7 og 8 i innholdsfortegnelsen: en kort liste over det som skjer automatisk, og en tabell «endrer du X, les Y først».
- **Funksjonsnavn må stå i temafilene**, så et søk i `docs/` finner dem.
- **`@import` hjelper ikke** (`@import` henter inn en annen fil i CLAUDE.md): importerte filer lastes også ved oppstart. Bruk vanlige stier. Regler som lastes bare når bestemte filer endres (`.claude/rules/`), kan prøves senere. Ikke testet her.
- **Pekere må oppdateres** i `README.md`, `known-bugs.md` og planfilene.
- **Ny regel for vedlikehold**: oppdater temafilen for området du endret, ikke CLAUDE.md.
- Flyttingen er en god anledning til å sjekke at detaljene stemmer med koden. Noe kan allerede være utdatert.

## 5. Snitt

### Hva byggesøknaden krever

| Kilde | Hva den sier om snitt |
|---|---|
| SAK10 § 5-4 ([lovdata.no](https://lovdata.no/forskrift/2010-03-26-488/§5-4)) | Krever bare «tegninger og målsatt situasjonsplan». Ingenting om innholdet i snittet |
| DiBKs veiledning til § 5-4 (versjonen for 2017 til 2023, uten lenke: gjengitt fra en eldre versjon, den gjeldende nettsiden er ikke lest) | Plan, snitt og fasader i vanlig detaljering, 1:100. Hovedmål skal stå på planer og snitt |
| Kommunenes veileder, antatt fra Norsk Kommunalteknisk Forening ut fra filen, forfatteren er ikke bekreftet (2015, brukt av blant annet [Stranda](https://www.stranda.kommune.no/_f/p1/ibf59f633-46e9-4365-a3aa-03adcd631d74/teikningar-kvavertkravd2015.pdf)) | Fri høyde i hver etasje, gesims- og mønehøyde fra gjennomsnittlig planert terreng, kote for gulv, eksisterende terreng stiplet og nytt heltrukket, yttervegger og tak i riktig tykkelse, takvinkel, snittmarkering i planen |
| [Sunndal kommune (2023)](https://www.sunndal.kommune.no/_f/p1/i35c6565f-a15e-4233-98e7-ed9da754e7fb/krav-til-tegninger-i-byggesak_2023.pdf) | Omtrent det samme, og i tillegg pipehøyde over tak |
| [Oslo kommune, Plan- og bygningsetaten](https://www.oslo.kommune.no/plan-bygg-og-eiendom/skal-du-bygge-rive-eller-endre/slik-sender-du-byggesoknad-pa-egen-hand/) | «Målsatte plan-, snitt- og fasadetegninger», ingen egen liste |

Usikkert: DiBKs gjeldende nettside for § 5-4 kunne ikke leses. Det er ikke bekreftet at teksten er uendret etter 2023. Hvordan høyder måles, kan også avgjøres av reguleringsplanen. Stranda og Sunndal er eksempler. Det er mer relevant å sjekke om kommunene der DNT har mange hytter (for eksempel Vang, Lom, Vinje eller Eidfjord) har egne krav til tegninger.

**Kort sagt: snittet i en byggesøknad dokumenterer høyder.** Forskriften sier ikke hva snittet skal inneholde. Høydemålene og terrenget kommer fra kommunenes veiledere, altså praksis i kommunene og ikke krav i forskriften. Bjelker, trappetrinn, møbler og kledningsmønster ber ingen av kildene om.

### Hva vi tegner i dag, og anbefaling

| Del | I dag | Hvem ber om det | Anbefaling |
|---|---|---|---|
| Vegger og tak skåret, i riktig tykkelse | Ja | Kommunene | Behold |
| Takvinkel | Ja, når snittet går på tvers av mønet | Kommunene | Behold |
| Kote for gulv, gesims og møne | Ja, som kotemerker | Kommunene | Behold |
| Snittmarkering i planen | Ja | Kommunene | Behold |
| **Fri høyde i hver etasje, målsatt** | **Nei** | **Kommunene**, og DiBK: hovedmål på snitt | Ikke automatisk (JLo 9. desember 2026): legges på manuelt med Mål på arket ved behov |
| **Gesims- og mønehøyde målsatt fra terreng** | **Nei**, bare kotemerker | **Kommunene** | Ikke automatisk, som over |
| Eksisterende og nytt terreng | Nei, bare én flat bakkelinje | Kommunene | Legg til sammen med terreng-punktet i «Neste steg». Ikke med i trinn E |
| Pipehøyde over tak | Nei | Noen kommuner | Valgfritt |
| Åpninger bak snittet | Ja, som streker | Ingen, men gir riktig bilde | Behold (felles med fasadene) |
| Bjelkelag med hver bjelke | Nei, gjort 9. desember 2026: ett felt i riktig tykkelse (`joistSection` er tatt bort) | Ingen | Gjort |
| Trapp | Ja, fylt med lys farge | Ingen | Behold som i dag, ikke utvid (rekkverk, svingt trapp) |
| Kledningsmønster | Nei, gjort 9. desember 2026 | Ingen | Gjort: av i snittet, beholdt i fasadene |
| Møbler (`furnSec`) | Nei, gjort 9. desember 2026: aldri i snittet. `furnSec` gjelder bare fasadene | Ingen | Gjort |
| Rom og romskiller | Nei | Ingen | Ikke legg til |
| Terrenglinje stoppet i kjeller (`terrainCut`) | Ja | Kommunene, delvis | Behold, men ikke utvid. Bygg på en terrengmodell senere |
| Fløyer og valm | Arver skjæringen fra taket | Kommunene, takformen | Ingen egen snittretting (kjent feil T2 er kosmetisk) |

Usikkert: «Gesims» regnes i dag som `F.H + r.thick / cos(takvinkel)` (src/08_sheet.js), altså rammens høyde pluss taktykkelsen målt loddrett: oversiden av taket rett over rammelinja. Det er ikke kontrollert at dette er der ytterflaten av veggen møter oversiden av taket, som kommunene måler fra. Det bør sjekkes mot én kjent tegning før høydemålene bygges på det.

Høydemål fra «gjennomsnittlig planert terreng» forutsetter terreng-punktet i «Neste steg». Til det er laget, kan målene bare gå fra bakkelinja (`M.site.ground`).

Den rene snittkoden er bare ca. 60 til 75 linjer. Det som gjør snittet komplisert, er at det arver all geometrien fra tak, trapp, dekke og fundament. Snittet blir enklere ved at disse ikke utvides, ikke ved å skrive om snittkoden.

### JLos avgjørelse og hva som er gjort (9. desember 2026)

JLo: «Mål i henhold til forskrift kan legges på manuelt dersom det er behov. Ta bort møbler og andre detaljer fra snittene som eventuelt kompliserer programmeringen.»

Derfor lages ingen automatiske høydemål i snittet. Høydemål legges på arket med Mål (T) når kommunen ber om dem. Gjort i `src/08_sheet.js`:

- **Møbler** vises aldri i snittet. `viewSection` kaller `sceneFaces` uten `furn`, og den hvite møbelflaten i snittet er tatt bort. `furnSec` blir i modellen (eldre filer) og gjelder nå bare fasadene. Panelet heter «Vis møbler på fasadene». Kjent feil om 32-kant i snitt er dermed løst for snittet.
- **Kledningsmønster** tegnes ikke i snittet (`sceneFaces` uten `pattern`), bare på fasadene.
- **Bjelkelag** er ett lyst felt (#e8dcc4) i hele tykkelsen, og betongdekket et grått felt som før. `joistSection` (ca. 12 linjer) er tatt bort. `joistLines` og `joistDir` brukes fortsatt i planen, panelet og API-et.
- Test i `tests/test_snitt_enkelt.py`, og testkroken `DNTTegn._sectionPolys()` (de fylte flatene i snittet). `tests/test_mobler.py` sjekker at snittet er likt med og uten `furnSec`.
- `tests/ref/tak_regresjon.json` har ny hash for arket og DXF i tre modeller (overlapp, to etasjer, rotert). Kontrollert mot koden før endringen: plan, fasadene og plasseringen på arket er like, og forskjellen i snittet er bare kledningsmønsteret (44 og 1 strek) og gulvstreken i bjelkelaget.

Annet som bare finnes for snittet, er sett gjennom. Det er lite igjen: gulvstreken i den nederste etasjen uten eget dekke, glasstreken i åpninger som snittet går gjennom, `terrainCut` og fyllfargene. Alt står, siden det er lite og gir riktig bilde. Forslag til senere, ikke gjort (felles med fasadene, så det krever et eget valg i `sceneFaces`, og gevinsten er liten):

- Åpningssymboler (stiplede streker), sprosser og dørfyllinger i vinduer og dører bak snittet kan droppes i snittet og bare vises på fasadene.
- Trinn og vanger i trappen kommer fra `stairParts`, som også 3D og IFC bruker. Snittet kunne vist trappen som ett skrått felt, men det gir ingen forenkling i koden.

## 6. Punkt 4: støttematrise

### Dagens støtte og anbefaling

J = ja, D = delvis, N = nei, i.a. = ikke aktuelt (elementet har ingen slik visning eller bruk). Siste kolonne er forslaget til hva som skal være kravet framover.

| Element | Plan | 3D | Fasade | Snitt | Ark, PDF, DXF | IFC | API | Typet MCP | Mus og grep | Anbefaling |
|---|---|---|---|---|---|---|---|---|---|---|
| Vegg | J | J | J | J | J | J | J | J | J | Behold alt |
| Åpning | J | J | J | J | J | J | J | J | J | Behold. Ikke flere varianter av glassfelt og fyllinger nå |
| Tak, vanlig | J | J | J | J | J | J | J | J | D | Behold |
| Tak, fløy og valm | J | J | J | J | J | J | J | J | J | Frys. Halvvalm og fase 2 og 3 utsettes |
| Fundament | J | J | J | J | D | J | J | J | D | Behold. Ikke utvid kjeller-flytting (1) |
| Dekke | J | J | D | J | D | J | J | J | J | Behold. Bjelker i snitt forenkles |
| Utsparing | J | J | i.a. | J | J | J | J | J | J | Behold |
| Trapp | J | J | J | J | J | J | J | J | D | Rett trapp og repos er nok. Frys bratt, stige, ute og TEK17-kontrollen til tallene er kontrollert |
| Stolpe og pipe | J | J | J | J | J | J | J | N | D | Behold. Ikke eget MCP-verktøy |
| Møbel | J | J | D | D | J | J | J | J | J | Behold, ikke frys nå (JLo 10. desember 2026: «vent med å fryse møbler»). Møblene er tatt bort i snittet (JLo 9. desember 2026), `furnSec` gjelder bare fasadene |
| Rom | J | N | N | N | J | J | J | J | D | Behold |
| Romskille | J | N | N | N | J | N | J | J | D | Behold. Vurder å fjerne at enden følger veggene (punkt 2) (2) |
| Tekst, mål, påtegning | J | N | D | D | J | N | J | N | J | Behold. Frys interaksjonen på arket |
| Etasje og kjeller | J | J | J | J | J | J | J | J | D | Behold. Forenkle «hva følger med» (punkt 2) |
| Veggtype og kledning | J | D | J | D | J | D | J | J | i.a. (endres i panelet) | Behold. Mønster av i snitt |

IFC som helhet: frys som den er (lavest prioritet).

Fundament: kan dras og flyttes med M, men har ikke grep på hjørner og kanter (`GRIP` har bare dekke, utsparing og møbel). Dekke i fasade: vises der dekket er synlig utenfra, for eksempel med kant outer.

(1) Kjeller-flyttingen (`foundMove`, `foundUp`, `foundShift`, `lvlArea`, `freeIn`, ca. 40 linjer i src/02_core.js) avgjør hvilket fundament som flyttes når en kjeller legges til eller slettes. Den virker for det vanlige tilfellet. Hver ny variant (flere bygg, fundament på frihånd, stripemur under levegg) har gitt nye kontrollfunn, så den bør ikke utvides uten konkret behov.

(2) Endene som følger veggene (`splitSnap`, `splitFollow`, ca. 30 tette linjer i src/025_rooms.js, pluss kall fra `cmdRun`, `endTx`, draging og flytting) ble laget og kontrollert 9. desember 2026, og har allerede en kjent begrensning i `known-bugs.md`. Brukeren mister, om den fjernes, at enden flytter seg når veggen flyttes eller blir tykkere, og må da flytte enden selv. Det er en avgjørelse for punkt 2, ikke nå.

Matrisen bygger på søk i koden, ikke på at hver celle er prøvd i programmet.

### Der vedlikeholdet koster mest

| Område | Omtrent størrelse | Forslag |
|---|---|---|
| Tak i vinkel, skjæring og valm | ca. 60 kB | Frys. Mulige forenklinger senere: sømmer i dreide L-hus, sprang i veggtoppen |
| Trapper og utsparinger | ca. 55 kB | Frys typene utover rett trapp og repos |
| Tegningsark, interaksjon | ca. 75 kB av 104 kB | Frys. Hjulzoom med luft og rulling er kandidat til forenkling |
| Etasjehøyder, hva som følger med | ca. 25 kB | Punkt 2 |
| Bygg og ytterkant | ca. 20 kB | Punkt 1, trinn 5 |
| Felt og fokus i panelet | mange små tilstander | Frys, ikke utvid |
| Samme argumenter skrevet 4 til 5 steder (`CMD_ARGS`, MCP-skjema, api.md, CLAUDE.md, hjelpen) | Ikke målt | Lag skjema og dokumentasjon fra `CMD_ARGS`, eller ha færre typede MCP-verktøy (trinn I). **Gjort 9. desember 2026:** fra `src/argumenter.json` |

### Regel for nye funksjoner (godtatt av JLo 9. desember 2026)

En ny elementtype regnes som ferdig når den har:

1. Datamodell (`LISTS`, `migrate`, sletting) og kommandoer i `CMD` med argumentene i `src/argumenter.json` (gir `CMD_ARGS`). Da følger angre, `dnt_tegn_kjor` og `batch` med uten ekstra arbeid.
2. Plan på skjermen, og kan velges.
3. Det byggesøknaden krever, og bare det: plan på arket, og fasade og snitt bare hvis elementet synes der. Helst fra felles geometri, så 3D, fasade og snitt kommer fra samme kilde.
4. Panel med tallfelt, beskrivelsene i `src/argumenter.json` (utdyping i api.md bare ved behov) og én linje i bruksanvisningen.
5. Én testfil.

Kan komme senere, ved behov: typet MCP-verktøy, grep og drag med mus, 3D utover det fasade og snitt gir.

Bare med konkret bestilling: egen IFC-klasse, regelkontroll mot TEK17 uten kontrollerte tall, automatisk «følger med» ved endret etasje eller flyttet vegg, eget DXF-lag.

Det som mangler utover dette, føres i `known-bugs.md` som ønske, ikke som feil.

### Prioritert i punkt 4

**JLo 9. desember 2026:** alle forslagene under er godtatt. Argumentene skrives ett sted (api.md og MCP-skjemaet fra `CMD_ARGS`), valgt framfor færre typede MCP-verktøy. Frys gjelder tak i vinkel, trappetyper utover rett trapp og repos og TEK17-kontrollen, interaksjonen på arket, felt og fokus i panelet, og IFC. Ingen nye varianter av elementene som finnes, nå. Kjeller-flyttingen av fundament utvides ikke. Mangler utover regelen for nye funksjoner føres som ønske i `known-bugs.md`.

1. **Regelen for nye funksjoner** (over). Den koster ingenting og hindrer at problemet vokser.
2. **Argumentene skrives ett sted** (trinn I): api.md og MCP-skjemaet lages fra `CMD_ARGS`, så en ny kommando bare skrives inn én gang. **Gjort 9. desember 2026** (se «Trinn I, gjort 9. desember 2026» i avsnitt 8).
3. **Frys de dyreste områdene** i tabellen «Der vedlikeholdet koster mest», og forenkle snittet (trinn E).

## 7. Punkt 2 og 3, kort

### Punkt 2: lagre sammenhenger i stedet for å gjette dem

I dag regner programmet ut hva som er et bygg, hva som skal følge med når en etasjehøyde endres, og hvilke vegger et romskille henger på. Det har gitt mange kontrollrunder. Mulige grep senere:

- **Etasjehøyde**: alt over gulvet flytter med etasjen, og vegger som når dekket, strekkes bare i etasjen som endres. Resten gjør brukeren selv. Dette erstatter mye av `floorCtx`.
- **Bygg**: lagre hvilke vegger som hører til et bygg når det lages (for eksempel med U eller et lukket veggtog), i stedet for å finne det ut fra geometrien hver gang.
- **Romskille**: står fast, og brukeren flytter det selv, i stedet for at enden følger veggen.

Alle tre endrer hvordan programmet oppfører seg, og eldre filer må kunne åpnes. Det krever avgjørelse fra JLo og en egen plan.

### Punkt 3: regel om grensetilfeller

Forslag til regel: et grensetilfelle rettes bare når det er funnet i en ekte DNT-tegning eller gir feil på byggesøknadstegningene. Ellers føres det i `known-bugs.md`. Det samsvarer med dagens avtale om at bare kritiske feil rettes i testfasen, men gjelder også etter testfasen.

## 8. Rekkefølge og omfang

| Trinn | Hva | Omfang (grovt) | Risiko |
|---|---|---|---|
| A | **Gjort 9. desember 2026.** Kjøreskript `tests/kjor.py`, `test_mcp` med `uv` og regnet med, skriving til repoet bak `--skriv-repo` (se under) | 1 økt | Lav |
| F | **Gjort 9. desember 2026.** Fjerne faste pauser (byttet med skript i én omgang, hver fil kjørt alene etterpå), dele `test_runde5.py` (skriving til repoet ble flyttet i trinn A) | 1 til 2 økter | Lav |
| B | **Gjort 9. desember 2026.** Bake inn polygon-clipping og three.js, forenkle skill og `tests/common.py` (punkt 1, trinn 1 og 2) | Under 1 økt | Lav |
| C | **Gjort 9. desember 2026.** Referansefil for fotavtrykk, kjøre sjekkene «uten polygon-clipping» (`test_fotavtrykk.py` og resten i `test_runde5.py`) med biblioteket, fjerne reservegreinene (punkt 1, trinn 3 og 4) | 1 økt | Lav til middels |
| D | **Gjort 9. desember 2026.** Ny CLAUDE.md og temafilene i `docs/arkitektur/`, `docs/historikk.md` (se under) | 1 til 2 økter | Lav (ingen kode), men må leses gjennom |
| E | **Gjort 9. desember 2026** (uten høydemål, JLos avgjørelse): møbler og mønster av i snittet, bjelkelag som ett felt. Se avsnitt 5 | 1 økt | Lav |
| I | **Gjort 9. desember 2026.** api.md og MCP-skjema fra `CMD_ARGS` (punkt 4), som nå skrives i `src/argumenter.json` | 1 økt | Lav til middels |
| G | **Gjort 9. desember 2026** (godkjent av JLo samme dag): bytte `outerFootprint` (punkt 1, trinn 5), etter sammenligning. Ingen egne regler for laft | 2 til 3 økter | Høy |
| H | Senere: punkt 2 (lagrede sammenhenger) | Egen plan | Høy |

«Økt» betyr en arbeidsøkt med Claude Code. Anslagene er grove.

Trinn A og F kommer først, fordi alle de andre trinnene skal sjekkes med testene. Trinn A alene gir bare gevinsten fra parallell kjøring (ca. 1,5 minutter), F gir resten. Bokstavene beholdes, så F står foran B i tabellen. Trinn I kan tas når som helst etter D.

### Trinn A, gjort 9. desember 2026

- `tests/kjor.py` (bare standardbiblioteket): `--rask`, `--alle` (standard), `--sjelden` eller filnavn, `-j N` (standard 4), `--tid S` (standard 300). Listene står øverst i filen. `test_fotavtrykk.py` kom i trinn F og er med i kjernen.
- `test_mcp.py` kjøres med `uv run --with ./mcp` når uv finnes, ellers HOPPET OVER (regnes som feil). Den gir 152 OK.
- Feil per fil: FAIL, Traceback, ERR med innhold, SKIP, exit-kode ulik 0, tidsgrense, eller 0 OK og 0 FAIL (unntatt `visuell_*.py`). Exit-kode 1 ved feil. Feilkoden telles av `kjor.py` fra linjene, testfilene er ikke endret for det.
- Ingen filer skrev samme fil i `tests/ut`. `test_tegningsark.py` og `tutorial_utebod.py` skriver til repoet bare med `--skriv-repo` eller `DNT_SKRIV_REPO=1` (`repo_fil` i `tests/common.py`), ellers til `tests/ut/repo/`. MCP-testen bruker egen midlertidig mappe.
- Målt på JLos PC, `--alle`: 1991 OK (1839 + 152 i `test_mcp`), 0 FAIL. Én om gangen (`-j 1`) 279 s, fire samtidig (`-j 4`) 80 og 81 s. `--rask` (16 filer) 31 s. Tregest: `test_runde5` 28 s og `test_mcp` 25 s.
- Venting på siden og kortere tidsgrense i Playwright er flyttet til trinn F sammen med pausene.

### Trinn F, gjort 9. desember 2026

- Hjelpere i `tests/common.py`: `route(pg)` setter også `set_default_timeout(5000)`, `vent_klar(pg)` etter `goto` og `reload` (venter på `window.DNTTegn`, så 50 ms for `fit()`, som kjøres 40 ms etter oppstart, og to bilder), og `neste_bilde(pg)` (to `requestAnimationFrame`, og først 70 ms når arket vises, fordi `renderSheetsSoon` venter 60 ms).
- Alle 657 faste pauser i `test_*.py` er byttet ut i én omgang med et skript (654), og hver fil er kjørt to ganger alene (`-j 1`) etterpå. Unntatt er tre som er der fordi programmet måler tid, med kommentar: `test_frihand_tab_tekst.py` og `test_mobler.py` (klikk på samme sted innen 450 ms regnes som dobbeltklikk) og `test_gulvplate_3d.py` (kjent feil 41: 3D skal vise huset etter 2 s). `test_mcp.py` har fortsatt to pauser (1 og 1,5 s) rundt lagring av utkastet og omlasting av siden, og er ikke endret.
- `test_fotavtrykk.py` (93 sjekker, bare API-kall) er delt ut av `test_runde5.py` (30 sjekker igjen, med mus og tastatur), til sammen 123 som før. Én sjekk (hems) bruker `DNTTegn.undo()` i stedet for Ctrl+Z, så tasteveien til angre etter `updateLevel` testes ikke lenger der. Den er med i `--rask`.
- Målt på JLos PC, `--alle`: 2004 OK, 0 FAIL hver gang. Fire samtidig (`-j 4`) 56, 56 og 56 s (før: 81 s samme dag). Én om gangen (`-j 1`) 178 og 179 s (før: 279 s i trinn A). `--rask` (17 filer) 25 s. Tregest: `test_mcp` 21 s, `test_fotavtrykk` 14 s, `test_runde4` 12 s (arket tegnes på nytt mange ganger).
- `visuell_*.py` og `tutorial_utebod.py` har fortsatt faste pauser (ikke med i `--alle`).

### Trinn D, gjort 9. desember 2026

- CLAUDE.md er skrevet om etter innholdsfortegnelsen i avsnitt 4: formål, bygg og kjør, tester med `kjor.py`, regler (også regelen for nye funksjoner, frysliste, grensetilfeller, ønsker i `known-bugs.md` og snitt uten automatiske høydemål), datamodell, kart over `src/` (én linje per fil), det som skjer automatisk, tabellen «Endrer du, les først», neste steg, testcase og repo. 10 690 ord før, ca. 1 650 etter (målt med `wc -w`).
- Detaljene står i `docs/arkitektur/` etter tabellen i avsnitt 4. **Avvik:** én fil til, `vegger-mobler.md` (vegger, veggtyper, kledning, stolper og møbler), fordi de ikke hørte hjemme i noen av de andre. Historikken (status, testrunder, kontrollrunder, MCP-versjoner, datoer og avtaler) står i `docs/historikk.md`.
- «Kjente begrensninger» er flyttet fra CLAUDE.md til `docs/known-bugs.md`.
- Kontrollert mot koden og rettet under flyttingen: `GRIP` har `slab`, `sopen` og `furn` (ikke bare `slab`), `footprint` gir null (ingen reserve) når polygon-clipping kaster en feil, skill-pakken har bare index.html, MCP-verktøylista (også hjelp, mobel, romskille, trapp, utsparing, veggtype), `window.DNTTegn` utvides i `src/08_sheet.js` (hjelperne for elementene og testkrokene), og `setSheet` tar også `furnSec` og `vp`.
- Alle funksjonsnavn i den gamle CLAUDE.md finnes i CLAUDE.md eller `docs/` (kontrollert med et skript som sammenligner navnene i backticks).
- Ny regel for vedlikehold: oppdater temafilen for området du endret, ikke CLAUDE.md.
- **Gjenstår:** temafilene er ikke krympet. De har ca. 10 300 ord (anslaget i avsnitt 4 var 8 000 til 9 000, som kunne krympes 20 til 30 prosent), og teksten er stort sett flyttet ordrett. De største er `ui-hurtigtaster.md` (felt og fokus), `ark.md` (hjulzoom) og `bygg-fotavtrykk.md` (`inNode`, `wallCore`). Krympes i en egen økt, og leses gjennom av JLo.

### Trinn B og C, gjort 9. desember 2026

- `vendor/` har `three.min.js` (r128) og `polygon-clipping.umd.min.js` (0.15.7), byte for byte like filene på CDN-adressene (SHA-256 i `vendor/README.md`), og lisensene (`LICENSE-three.txt`, `LICENSE-polygon-clipping.txt`, MIT). `build.py` setter dem inn som egne `<script>`-blokker før programmet. index.html er 1 370 394 byte i UTF-8 (før 738 944). `build.py` skrev tidligere antall tegn og kalte det byte, nå skriver den byte.
- `tests/common.py`: `route(pg)` stopper alle nettforespørsler (en test kan svare på egne adresser etterpå, som `test_innspill.py`), så hele pakken viser at programmet virker uten nett. `tests/node_modules` og `tests/package.json` er borte. `skill/` (`tegn.py`, `tools/lag_skill.py`) tar bare med index.html. Ny test `test_uten_nett.py`: ingen nettforespørsler, bibliotekene finnes, 3D, rom og ringmur.
- Referanse for fotavtrykket: `tests/ref_fotavtrykk.py` lager `tests/ref/fotavtrykk.json` (95 modeller: eksemplene, `tests/ref/*.dnt.json`, Slettningsbu og 91 modeller samlet fra `test_fotavtrykk.py`, 145 bygg), og `test_fotavtrykk_ref.py` sammenligner byggene, ringen (0,1 mm), areal, hjørner og største bygg per etasje. Laget med koden før trinn B. Null avvik etter trinn B og C.
- Trinn 3: sjekkene «uten polygon-clipping» i `test_fotavtrykk.py` og `test_runde5.py` ga samme resultat med biblioteket lastet. Den eneste som feilet, var selve kontrollen av at biblioteket manglet. Den er tatt bort, og alle sjekkene av geometrien står, nå med biblioteket (tekstene sier «ytterkant»). Ingen test er slettet. Etter kontrollen ser `ring_` i `test_fotavtrykk.py` også etter at vegggrafen alene gir ringen (testkroken `DNTTegn._graphFp`), så sjekkene fortsatt viser at ytterkanten ikke hviler på unionen fra polygon-clipping. Det trengs når grafen skal sammenlignes med unionen i trinn G. (Testkroken og den sjekken er tatt bort i trinn G, der grafen ikke lenger gir ringen alene.)
- Trinn 4: borte er `!window.polygonClipping` i `roomRegions`, `splitDivides`, `syncRooms`, `groupRigid`, `splitNote`, `footprint`, `unionRings` og romlista i panelet, meldingene om utsparinger «uten nett» (`openingSlabs` har ikke lenger `warn`, heller ikke i `DNTTegn.slabOpening`), meldingen om at 3D krever nett, og bygg uten fotavtrykk i `largestBuilding`. `slabCut` beholder reserven for hull helt inne, men bare når polygon-clipping kaster en feil.
- **Avvik fra planen:** i `floorCtx` er bare grenen i `inL2` (byggene i etasjen over) tatt bort. Greinene `b.fp?…:enclosed(…)` i `inFp` og `hitsB` står, fordi `carries({g,fp:null})` for vegger som ikke lukker et bygg (glipe, carport) går gjennom dem. De er altså ikke rene reservegreiner. Arealet for et bygg uten fotavtrykk i etasjen under er fortsatt boksen rundt veggene (`box`), som før, så `innermost` ikke velger det som innerste bygg.
- Hjelpen (`bruksanvisning.md`), `known-bugs.md`, README og CLAUDE.md er oppdatert. Målt på JLos PC, `--alle`: 2015 OK, 0 FAIL, 57 s.

### Trinn G, gjort 9. desember 2026

- **Ny `footprint()`** i `src/028_found.js`: veggbitene som ligger på en ring i vegggrafen (`wallGraph` uten broer) og korte vegger inne i et knutepunkt på ringen (`inNode`, sprang) blir firkanter som slås sammen med polygon-clipping. Ytterste omriss av den største delen, mot klokka, ryddet med `tidyRing` (punkter nærmere enn 1 mm og punkter på rett linje tas bort). Laftehoder, vegger forbi hjørnet og andre løse ender er broer og kommer ikke med. Enden av en bit gjæres mot veggen den møter: mot en vegg som fortsetter nesten på linje (rett av når de ligger på linje), ellers mot den nærmeste veggen på tvers. Har den veggen ikke enden sin der, går biten ut til den ytterste flaten (glipe i hjørnet), og går den videre på begge sider (T), kappes biten langs senterlinjen. Uten ring (carport) brukes hele veggene, som unionen gjorde før. Samme grensesnitt, så fundament, dekker, gulvplata, arket, `notRect` og `largestBuilding` er uendret. `wallGraph`, `wallCore`, `buildingsOn` og `enclosed` står.
- **Slettet:** `loopFootprint`, `outerFootprint`, `untangle`, `cleanRing`, den gamle `footprint` og `sArea` i 028 (`sArea` finnes fra før i `0296_grip.js`, med samme fortegn), og testkroken `DNTTegn._graphFp` i `08_sheet.js`. `src/028_found.js` gikk fra 243 linjer og 26 137 byte til 164 linjer og 17 241 byte (130 linjer fjernet, 51 lagt til, målt med `git diff --numstat`).
- **Sammenligning:** `tests/sammenlign_fotavtrykk.py` henter den gamle koden fra commit d480ecb med git, regner begge for alle modellene i `tests/ref/fotavtrykk.json` og alle veggsettene `footprint()` kalles med når `tests/test_*.py` kjøres (257 og 258 veggsett i to kjøringer), og skriver tabellen (`avvik.md`) og PNG-er til `tests/ut/fotavtrykk_sammenligning/`. Vurderingene står i `docs/fotavtrykk-sammenligning.md`. Alle unntatt fire er like innen 1 mm. De fire avvikene er godtatt (to er samme figur uten et overflødig punkt på rett linje, to er en halvferdig kasse rundt et ytterhjørne mens testen tegner). Første utkast ga 17 avvik, og de ble rettet i den nye metoden, ikke med spesialregler.
- **Tester:** sjekken av at vegggrafen gir ringen alene (`UTEN_GRAF` i `test_fotavtrykk.py`, via `_graphFp`) er tatt bort, fordi den bare testet den gamle koden. Alle de andre sjekkene av ytterkanten står uendret og består. `tests/ref/fotavtrykk.json` er laget på nytt (`python tests/ref_fotavtrykk.py`): forskjellene er startpunktet på ringen, avrunding under 0,1 mm og avvik nr. 1. `tests/ref/tak_regresjon.json` er ikke endret: taket bruker ikke fotavtrykket til geometrien (bare `notRect` til meldingen), og `test_tak_regresjon.py` består med den gamle referansen.
- Målt på JLos PC, `--alle`: 2015 OK, 0 FAIL, 58 s (før: 2016 OK, forskjellen er sjekken som er tatt bort).
- Kjente feil 7, 10 og 11 i `known-bugs.md` finnes fortsatt (kontrollert med den nye metoden, 10 hører til `wallCore`). Nr. 9 (innsiden av ringmuren krysset seg selv ved et skrått sprang i laft) er borte med den nye ytterkanten (kontrollert etterpå). Forslaget til 7 nevnte de slettede funksjonene og er skrevet om.
- **Kontrollen etter byttet** (9. desember 2026): to bygg med ytterflatene helt inntil hverandre ble ett fotavtrykk når `footprint` fikk veggene til begge, fordi unionen slår sammen biter som berører hverandre. Rettet: bitene samles per bygg (knutepunktene i vegggrafen) før unionen, og det største gis, som før. Sammenligningen kjørt på nytt: 260 veggsett, de samme fire avvikene. Spisse hjørner under ca. 29 grader får nå en avskåret spiss (ett hjørne mer, samme mål og areal), ført som feil 49 i `known-bugs.md`. Sammenligningsskriptet skriver tabellen til `tests/ut/fotavtrykk_sammenligning/avvik.md`, så vurderingene i `docs/fotavtrykk-sammenligning.md` ikke skrives over.
- **Mulig forenkling senere:** endene av bitene (`near` og `cut` i `footprint`, ca. 35 linjer) har egne gjæringsregler ved siden av `wallPoly` (terskelen 0,98, grensen 4 ganger største halve veggtykkelse, 0,2 for vegger på tvers, og regelen om gjensidig nærmeste vegg, som kom til for å få bort avvikene i sammenligningen). De kan gli fra `wallPoly` hvis den endres. Et forsøk verdt senere: klipp `wallPoly(w)` mot spennet til biten i stedet for å regne endene på nytt. Ikke gjort nå, fordi ytterkanten er lik den gamle i alle testene.

### Trinn I, gjort 9. desember 2026

- **Kilden:** `src/argumenter.json`. Per kommando gruppe (`g`), beskrivelse (`d`), retur (`ret`, prefikset til id-en, `tall` eller utelatt for null) og argumentene i rekkefølge (`a`). Per argument `req`, type (`t`: tall, heltall, tekst, flagg, punkt, punkter, id, ider, objekt, liste), gyldige verdier (`v`), verdier i tillegg til typen (`eller`, f.eks. `auto`), standard (`std` som verdi, `stdt` med ord), beskrivelse (`d`) og nøklene i et objekt (`k`: `win`, `door`, `over`, `ends`, `cut`). En `update…` arver type, verdier og beskrivelse fra kommandoen i `som`, og `_felles` gir `lvl`. Feltene er forklart i `_om` øverst i fila.
- **`build.py`** setter inn `const CMD_ARGS={kommando:'a!,b!,…'}` øverst i programmet (samme form som før, så `apiCheck` og `DNTTegn.args()` er uendret) og kjører `tools/lag_api.py`. Literalen i `src/02_core.js` er tatt bort. Valget falt på en JSON-fil i stedet for å hente `CMD_ARGS` fra programmet med Playwright, så generatoren og testen bare trenger standardbiblioteket og går på under ett sekund.
- **`tools/lag_api.py`** skriver argumentdelen av `mcp/dnt_tegn_mcp/api.md` mellom markørene START og SLUTT (signatur med fete påkrevde argumenter og retur, og en tabell med type, standard og beskrivelse per kommando, «som i `addX`» for arvede argumenter) og `mcp/dnt_tegn_mcp/args.json` (arven løst opp). `--sjekk` skriver ingenting og gir exit-kode 1 når en fil ikke er i takt. Det som før sto om hver kommando i api.md og ikke er argumenter (fløyer, kjeller, `editShape`, trapper, romskille, møbler), står nå for hånd under «Mer om kommandoene».
- **MCP-serveren 0.2.11:** `KOMMANDOER` lages fra `args.json`. De typede verktøyene er beholdt (JLos valg), men beskrivelsene, de gyldige verdiene (`Literal`) og standardverdiene hentes med `besk`, `gyldige` og `std`, også i `Vindu`, `Dor`, `Utstikk` og `Ender`. Det verktøyene har i tillegg (`punkter`, `lukket`, `kopi_av`, `slett`, `ny`, `id`), og grensene (`gt`, `ge`, `le`, mønstre), står i `server.py`.
- **Test:** `tests/test_api_dok.py` (i `--rask`, 16 sjekker): filene og `CMD_ARGS` i index.html er i takt med kilden, alle argumenter har type og beskrivelse, ingen ukjente felt (skrivefeil), ingen tankestrek, alle kommandoene står i api.md, kommandoene i `CMD` er de samme som i kilden, og `apiCheck` bruker argumentene.
- `--alle`: 2032 OK, 0 FAIL, 58 s.
- **Etter kontrollen (MCP 0.2.12):** arvede argumenter uten egen standard står samlet på én linje («Ellers som i `addX`: …») i stedet for som tabellrader, så api.md blir kortere. Det som sto både i lista og under «Mer om kommandoene», står nå bare i `src/argumenter.json`. Retningen ved `ang` 0 og `DNTTegn.furniture()` er tilbake i beskrivelsene av møbler, `id` i `updateLevel` og `deleteLevel` har typen id, og `updateRoof` sier at `pitch` og `thick` settes til grensen i stedet for å gi feil.

### Hva JLo må avgjøre

1. Skal **three.js** også bakes inn (index.html blir ca. 1,4 MB), eller bare polygon-clipping? **Avgjort og gjort 9. desember 2026:** begge er bakt inn (trinn B).
2. Skal vi **senere prøve å bytte ut den egne ytterkant-logikken** (trinn G), med risiko for at fotavtrykket for laftehus endres? Eller skal den fryses som den er? **Avgjort 9. desember 2026:** trinn G er godkjent og lagt i køen, og gjøres ved behov (JLo: «legg det i køen og implementer ved behov den integrerte algoritmen»). **Gjort 9. desember 2026** (se «Trinn G, gjort 9. desember 2026»). Laftevegger tegnes manuelt med utstikk, «det er godt nok», så ytterkanten trenger ingen egne regler for laft.
3. Møbler i snitt og fasader er **av som standard**. Er det greit at valget fjernes helt? **Avgjort 9. desember 2026:** aldri møbler i snittet, valget gjelder bare fasadene.
4. Er det greit at **bjelkelaget** vises som ett felt i snittet, uten hver bjelke? **Avgjort og gjort 9. desember 2026.**
5. Er det greit at **høydemålene i snittet** først går fra bakkelinja vi har i dag? Gjennomsnittlig planert terreng, som kommunene ber om, krever terreng-punktet i «Neste steg» og kommer først da. **Avgjort 9. desember 2026:** ingen automatiske høydemål, de legges på manuelt ved behov.
6. Kan **TEK17-kontrollen av trapper** og typene bratt, stige og ute fryses (ingen utvidelser, kritiske feil rettes) til tallene er kontrollert? **Avgjort 9. desember 2026:** ja, frys (se «Prioritert i punkt 4»).
7. Godtar du **regelen for nye funksjoner** (avsnitt 6) og **regelen om grensetilfeller** (avsnitt 7)? **Avgjort 9. desember 2026:** regelen for nye funksjoner er godtatt, sammen med de andre forslagene i punkt 4. Regelen om grensetilfeller er ikke avgjort særskilt, men står i CLAUDE.md under «Feil og ønsker» fra trinn D, sammen med regelen om at bare kritiske feil rettes i testfasen.
8. Skal `docs/arbeidsko.md` slås sammen med den nye historikkfilen? **Valgt i trinn D (det enkleste):** nei. `docs/arbeidsko.md` står som den er, og `docs/historikk.md` peker til den. Ingen tekst er flyttet mellom dem.
9. Skal api.md og MCP-skjemaet lages fra `CMD_ARGS` (trinn I), eller skal vi heller ha færre typede MCP-verktøy? **Avgjort 9. desember 2026:** fra `CMD_ARGS` (trinn I).
10. Lisenskommentaren til splaytree, som ligger i `vendor/polygon-clipping.umd.min.js`, har forfatterens e-postadresse (`@author`-linja), og den bakes inn i index.html i det offentlige repoet. Regelen er ingen e-postadresser i repoet, men dette er en offentlig tredjeparts lisensmerknad, uendret fra npm-pakken. Skal den stå (og regelen gjelde våre egne adresser), eller skal `build.py` ta adressen ut av kommentaren? **Avgjort 9. desember 2026:** den står uendret. Det er en offentlig lisensmerknad fra tredjeparts kode, og den stopper ikke commit. Regelen om e-postadresser gjelder tekst vi skriver selv.

### Det som er usikkert, samlet

- Linjetall og byte er målt fra kildefilene. Tidene for testene er målt fra en kjøring og kan variere.
- Om polygon-clipping kan gi tomt fotavtrykk i tilfeller der `enclosed` redder resultatet i dag. Ingen av de 145 byggene i referansen (trinn C) mangler fotavtrykk, men greinene for grupper uten fotavtrykk i `floorCtx` står (se trinn B og C).
- Om «gesims» i koden er der kommunene måler fra.
- DiBKs gjeldende veiledning er ikke lest, bare versjonen for 2017 til 2023.
- Hvor mye tid som spares på testene, og hvorfor en tidligere kjøring tok rundt 30 minutter.
- Støttematrisen bygger på søk i koden, ikke på at hver celle er prøvd.
