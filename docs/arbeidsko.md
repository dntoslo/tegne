# Arbeidskø og avgjørelser (fra 8. desember 2026)

JLo gikk gjennom forbedringslisten 8. desember 2026 og satte arbeidet i kø, mens JLo er borte. Rekkefølgen er avtalt med JLo. Ved valg JLo ikke har svart på, velger Claude det som passer best med planene og svarene, skriver valget her under «Avgjørelser tatt underveis», og fortsetter. Alt committes lokalt etter hvert punkt når hele testpakken gir OK, og pushes til `main` når alt er klart.

## Køen

1. **Valm** (ferdig 8. desember 2026, før køen startet) og **gulvplaten i 3D** (ferdig 8. desember 2026, `floorPlates3D`, test i `tests/test_gulvplate_3d.py`): platen under 1. etasje i 3D skal følge ytterkanten av huset (`footprint`), ikke en firkant rundt veggene (fylte innerhjørnet i et L-hus). Kjent feil 41 (tom 3D rett etter lasting) er rettet samtidig.
2. **MCP-serveren**: instruksjoner i initialize (under 40 linjer), `kommando` som enum, typede verktøy (`dnt_tegn_vegg`, `dnt_tegn_apning`, `dnt_tegn_tak`, `dnt_tegn_fundament`, `dnt_tegn_dekke`, `dnt_tegn_rom`), skjema for `steg` i `dnt_tegn_flere`, `$n` i et steg viser til resultatet fra steg n i samme runde, standardverdier og fortegn i skjemaene, fasiteksempel (hus 8 × 5 m), feil som sier hva som er gyldig, advarsel om ukjente argumenter, bedre verktøybeskrivelser. Fast regel: yttervegger tegnes mot klokka (dører følger tegneretningen, programmet retter det ikke opp, valgt av JLo). Testplan for en ny Claude-økt i `mcp/testplan.md`.
3. **Dekker innenfor ytterveggene**: nye etasjeskillere og dekker legges innenfor ytterveggene. Ytterveggen i etasjen under går opp til overkant av etasjeskilleren, og ytterveggen over starter der. Innervegger stopper under dekket. Eldre filer åpnes uendret, og panelet har et valg for kanten.
4. **Grep på dekker**: dra hjørner og kanter (kanten parallelt), dra midtpunktet på en kant for å lage et nytt hjørne, Delete på et valgt hjørne. Et dekke som følger veggene, blir frihånd når det endres. De samme grepene skal virke på hull inne i dekket når hull finnes (punkt 6).
5. **Tak**: sprang i veggtoppen under en fløy med annen raftehøyde, og grep for å dra endene av mønet.
6. **Trapper og utsparinger** etter `docs/plan-trapper-utsparinger.md` med JLos svar i avsnitt 14: utsparing (H), rett trapp (E), stige eller bratt trapp til hems, trapp med repos, utvendig trapp med plattform.

Venter (ikke i køen): arker og takopplett, forslag til fløyer ved U, rekkverk rundt trappeåpninger, svingt trapp. Halvvalm skal ikke lages.

## Avgjørelser tatt underveis

Valg Claude har tatt uten svar fra JLo. JLo bør se over dem.

- **Valm, 8. desember 2026:** en ende av en mønelinje som ligger på en yttervegg på tvers av mønet, festes nå til veggen (`ref:{wl, n}`), også når punktet ikke er midtpunktet. Enden følger veggen når den flyttes på tvers, men ikke når veggen blir lengre eller kortere. Før sto slike punkter i ro, og da ble det hull når veggen ble flyttet.
- **Gulvplaten i 3D, 8. desember 2026:** hvert bygg (`buildingsOn` i 1. etasje) får sin egen plate etter ytterkanten. Et bygg uten fotavtrykk får boksen rundt sine egne vegger. Yttervegger som ikke lukker et bygg og ikke henger i et bygg (en frittstående gapahuk), får boksen rundt sin egen veggruppe (minst to vegger), også når det står et hus ved siden av (endret etter kontrollfunn samme dag, før fikk gapahuken ingen plate når det fantes et lukket bygg). Vegger som henger i et bygg (levegg, carport), får ingen plate. Uten lukket bygg får hver veggruppe sin boks, og er det ingen gruppe med minst to vegger (én vegg alene), er det som før: boksen rundt ytterveggene. Platen er fortsatt 10 mm innenfor ytterkanten og 150 mm tykk.
- **Regresjonstesten for tak, 8. desember 2026:** gulvplaten er med i 3D-delen av `tests/test_tak_regresjon.py`, så den endringen var ikke til å unngå. Referansen er ikke laget på nytt: den har fått `mesh_uten_plate`, regnet med koden før endringen (forrige commit) uten gulvplata, og det ble kontrollert at den gamle koden ga nøyaktig samme 3D som referansen. Testen sammenligner nå 3D uten gulvplata. Flater, linjer, ark, DXF og IFC er sammenlignet som før.
- **Kjent feil 41, 8. desember 2026:** årsaken var ikke at `R` manglet (den lages ved oppstart), men at bildene som tegnes før lerretet er vist første gang, går tapt. Forslaget i listen ville derfor ikke virket. 3D tegnes i stedet på nytt i hvert bilde de første 5 sekundene etter oppstart.
