# Historikk

Datoer, testrunder, MCP-versjoner og avtaler med JLo, flyttet hit fra CLAUDE.md 9. desember 2026 (trinn D i `docs/plan-forenkling.md`). Det som gjelder i dag, står som regler i CLAUDE.md og i `docs/arkitektur/`. Køen og avgjørelsene fra 8. og 9. desember 2026 står i `docs/arbeidsko.md`, og planene i `docs/plan-*.md`.

## Ferdig per 4. desember 2026

Vegger, dører (tett, glassfelt, snippvindu, fyllinger), vinduer (hengsling, fag, sprosser, ramme, forhåndsvalg, åpningssymboler), tak (saltak, pulttak, flatt), stolper og piper (runde og firkantede), tekst, automatiske rom med nettoareal, styrende mål, flervalg, Flytt og Roter, Shift-lås, gjentak med nytt tall, fasader N/Ø/S/V, DXF-underlag, IFC4-eksport (med IfcSpace, IfcRoof, gavltrekanter), tegningsark for byggesøknad (plan med automatiske målkjeder, romtekster, snittmarkering og nordpil, snitt A-A, fire fasader, kotehøyder, tegningshode, PDF og DXF). JLo valgte å hoppe over runden med nummererte åpne spørsmål for tegningsarkene. DNT Oslo og Omegn-logo i tegningshodet. Påtegning på arket (egne mål, merknader med pil, fritekst). Møbelbibliotek med 22 møbler (hytteinventar med Jøtul F 602, og sanitær), galleri, verktøy Inventar (I), i plan, 3D, ark og IFC. Fundament (G): ringmur, stripemur, såle, peler.

## Tidslinje

- **3. desember 2026:** flere etasjer og dekker (bjelkelag, etasjeskiller, betong). Hovedvisninger (plan, fundament, dekker, tak, tegningsark) med verktøystolpe på siden, snapping til utvendige og innvendige hjørner, rutenett og snappmeny, mål som legger seg på linje, flyttbare tegninger på arket med egen målestokk, smalere tegningshode. Utkast til planen for trapper.
- **4. desember 2026:** hurtigtastene gått gjennom og gjort like i alle visninger (felles regler avtalt med JLo). Frihånd for fundament og dekke avsluttes som veggkjeden. Takvinkel målsettes på snitt og fasader, retning på mål i planen kan overstyres (Tab). Dobbeltklikk åpner tekstvindu for tekst, rom, mål og takvinkel i planen og for påtegninger, romnavn og tegningshodet på arket.
- **Testrunder** (4. til 7. desember 2026):
  - Første runde med fire uavhengige testere: 47 funn rettet (felt og fokus, angre midt i flytting, markering per visning, sletting av etasjer, arket), test i `tests/test_felt_angre_etasjer.py`.
  - Andre runde: 27 funn (tomme angresteg, Tab mellom felt, tomme tallfelt, taster under draging, vegger som ikke lå under dekket, piper som ikke fulgte taket, tekstvinduet), `tests/test_tab_drag_dekke.py`.
  - Tredje runde: 18 funn (gjentak etter 0, tomt tall i tekstvinduet, Esc etter piltaster, knapper etter skriving, dekke per bygg, piper i andre bygg, pipa ved sletting av etasje, Ctrl+Z mens noe dras på arket, hjulzoom i store vinduer), `tests/test_runde3.py`.
  - Fjerde runde: 20 funn (skjermvegg og glipe i hjørnet, U med flere bygg, tak ved sletting av etasje, hems, avkrysningsboks etter Tab, gjør om etter Esc, hjulzoom ved siden av arket og ved nytt vindu), `tests/test_runde4.py`.
  - Femte og smalere runde: 12 funn (klikk på skjermvegg ga fundament, dekke eller tak nummer to, vegg forbi hjørnet og levegg mellom bygg, carport, to tak som deler en vegg, stolpeverktøyet, Enter på knapp, fokus på arket, hjulzoom ved kanten), `tests/test_runde5.py`.
- **7. desember 2026:** JLo avgjorde at uthus og frittstående stolper står i ro når høyden endres på en etasje med bare hems. Tre kontrollrunder rettet hvilke vegger som lukker et bygg og ytterkanten uten polygon-clipping (laft, svalgang, vegg forbi hjørnet, sprang, doble vegger, flere bygg, smalt innhakk, tilbygg og bislag nær hjørnet, korte vegger med skillevegg, knekk på få grader, kort vegg mellom to hus, rotert hus). En fjerde kontrollrunde rettet sprangvegger tegnet litt for lange, hytte og anneks tett inntil, knekk med blandet tykkelse, kort skrå vegg i hjørnet, dypt smalt innhakk, tak uten vegg og eldre filer med ett fundament under flere bygg. En femte kontrollrunde (r13) rettet laftet sprang like langt som laftetykkelsen, fremspring og bod med kort vegg i fugen, kasser i inner- og ytterhjørner, kort vegg tegnet to ganger, innhakk like bredt som veggtykkelsen, doble fundament og dekker ved vegg forbi hjørnet, kant inner og tilbygg, og hvilket bygg som er størst når et laftebygg står ved siden av et større hus. Sjekkene med bare API-kall står nå i `tests/test_fotavtrykk.py`, de med mus og tastatur i `tests/test_runde5.py`. Bygg i to etasjer kontrollert (glipe mot etasjeskilleren, etasjene over følger med, tak flyttes opp, piper gjennom etasjene, angre bytter etasje, snittmarkering, materialtekster og plan-DXF i riktig etasje).
- **8. desember 2026:**
  - Avtalt med JLo: i testfasen rettes bare kritiske feil, resten føres i `docs/known-bugs.md`. U legger bare under det største bygget, de andre byggene får det ved klikk, og hvert frittstående bygg får eget tak (ikke komplisert automatikk). PWA venter til MCP-serveren og innspillknappen er testet.
  - API-laget (`CMD_ARGS`, `apiCheck`, `apiAfter`).
  - MCP-server 0.2.0 (instruksjoner i initialize, `kommando` som enum, typede verktøy, norske skjemafeil). 0.2.1 (kveld): lagrer utkastet etter hver endring, lukker nettleseren pent, fast vindusstørrelse uten vindu, skjermbilde klippet til planen, strengere objekter i argumentene, `dnt_tegn_angre` sier fra om byttet tegning.
  - Innspillknappen og tabellen `dnt_tegn_innspill` i Supabase-prosjektet Dntoo-verktoy opprettet.
  - Gulvplate per bygg i 3D (`floorPlates3D`). `warm3D` rettet kjent feil 41.
  - Tak i vinkel, fase 1: fløyer med mønelinje (L, T, U, smalere fløy med lavere møne, pulttak og flatt tak mot saltak) skjæres mot hverandre i plan, 3D, fasader, snitt, PDF, DXF og IFC. Verktøyet Mønelinje, `DNTTegn.roof(id)`, `tests/test_tak_vinkel.py`. Samme dag: sprang i veggtoppen og grep for å dra endene av mønet (`tests/test_tak_grep.py`), og valm på fløyer og vanlige saltak (flyttet fram fra fase 3, `tests/test_valm.py`). Halvvalm gjenstår.
  - Dekker innenfor ytterveggene (punkt 3 i `docs/arbeidsko.md`): kant inner som standard, før `outer`.
  - Grep på hjørner og kanter av dekker (punkt 4, `src/0296_grip.js`).
  - Trapper og utsparinger, første del: utsparing (H) og rett trapp (E) med hull, kontroll mot TEK17 § 12-14, plan, 3D, snitt, ark, DXF og IFC. Andre del samme dag: trapp med repos (90° og 180°), bratt trapp og stige til hems, utvendig trapp med plattform (`tests/test_trapp_typer.py`). Svingt trapp og rekkverk gjenstår.
  - Egne veggtyper i Prosjekt-panelet.
- **9. desember 2026:**
  - Romskille, med kontrollrunde samme dag (endene følger veggene).
  - Kjeller (`addLevel {below:1}`), med kontrollfunn om hvilket fundament som flyttes.
  - Åpning uten dør (`door.style:'aapning'`).
  - «Ny veggtype …» og «Rediger veggtyper» ved veggtypen (JLo fant dem ikke i Prosjekt).
  - Eget møbel (`egen`), navn, høyde, farge, inntil vegg, grep.
  - MCP-server 0.2.5 (etter testen med en ny Claude-økt: `ulagret` i `summary`, OBS ved forkastet tegning, navn fra filnavnet), 0.2.6 (`dnt_tegn_veggtype`), 0.2.7 (`door.style` `aapning`), 0.2.8 (`dnt_tegn_etasje` med `ny`, `floor` i `summary`), 0.2.9 (`dnt_tegn_romskille`), 0.2.10 (`dnt_tegn_mobel`).
  - Skill-forsøket virker lokalt.
  - Planen for forenkling (`docs/plan-forenkling.md`): trinn A (`tests/kjor.py`), F (ingen faste pauser), B og C (bibliotekene bakt inn i index.html, reservegreinene borte), E (enklere snitt: ingen møbler, mønster eller bjelker, ingen automatiske høydemål), G (ny ytterkant med polygon-clipping, laft tegnes manuelt med utstikk) og D (denne filen, kortere CLAUDE.md og `docs/arkitektur/`). JLo godtok regelen for nye funksjoner, frysliste og at argumentene skal skrives ett sted (trinn I).
