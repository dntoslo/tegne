# Testplan: tegn et hus med DNT Tegn-MCP uten forkunnskaper

Til JLo: lim inn teksten under «Oppdrag» i en ny Claude-økt (Claude-appen eller Claude Code) der `dnt-tegn` er koblet til (Fil → Koble Claude til DNT Tegn). Økta skal ikke få annen hjelp enn verktøybeskrivelsene, instruksjonene fra serveren og `dnt_tegn_hjelp`. Målet er å finne ut om de er gode nok: hva Claude får til, hva som blir feil, og hva Claude må gjette.

Versjon: dnt-tegn-mcp 0.2.2 (8. desember 2026). Sjekk at versjonen stemmer (oppdater med `irm …/installer.ps1 | iex` og start appen på nytt).

## Oppdrag (lim inn i den nye økta)

> Du har verktøyene `dnt_tegn_*` til DNT Tegn. Bruk bare dem og det de selv forteller (instruksjonene, verktøybeskrivelsene og `dnt_tegn_hjelp`). Ikke les kildekoden.
>
> 1. Åpne en ny, tom tegning.
> 2. Tegn en hytte: ytterkant 7,2 × 4,8 m (ytterflaten av veggene), yttervegg av laft (`lv`), høyde 2400. Langsiden går øst-vest.
> 3. Inngangsdør i sørveggen, 1,5 m fra det sørvestre hjørnet til midten av døra, hengsel til venstre sett utenfra, slår **ut**. Glassdør.
> 4. To vinduer: ett i sørveggen øst for døra (1200 × 1000, brystning 900, sidehengslet med hengsel til høyre sett utenfra), og ett med to fag midt i nordveggen.
> 5. En innervegg (`iv`) på tvers, 3 m fra vestveggen (målt til senterlinjen), med en innerdør som slår inn i det østre rommet.
> 6. Saltak 33°, torv, utstikk 500 ved raftet og 300 ved gavlene, valm mot øst.
> 7. Ringmur 200 mm, 600 mm under terreng.
> 8. Gi rommene navn: Stue (vest) og Soverom (øst).
> 9. Prøv å gjøre så mye som mulig i ett `dnt_tegn_flere`-kall.
> 10. Kontroller med skjermbilder: `plan`, `sør`, `øst`, `3d` og `fundament`. Sjekk at kledningen er ute, at inngangsdøra slår ut med hengsel til venstre sett utenfra, at innerdøra slår inn i østre rom, at takvinkelen ser ut som 33° og valmen ligger mot øst, og at ringmuren følger ytterveggene.
> 11. Lagre som `Testhytte` og eksporter PDF.
> 12. Rapporter til meg:
>     - hva du gjorde (verktøy og argumenter, kort),
>     - hva som ble riktig og hva som ble feil, med skjermbildene som bevis,
>     - **alt du måtte gjette** (fortegn, standardverdier, hva et argument betyr, hvilken ende som er a og b, hvordan laft påvirker målene),
>     - feilmeldinger og advarsler du fikk, og om de hjalp deg videre,
>     - hva som manglet i hjelpen eller beskrivelsene.

## Hva JLo ser etter i svaret

| Punkt | Riktig | Typisk feil |
|---|---|---|
| Ytterkant 7,2 × 4,8 | Senterlinjen 75 mm inn fra ytterflaten (laft 150): (75, 75) til (7125, 4725) | Senterlinjen lagt på ytterflaten, så huset blir 7350 × 4950 |
| Tegneretning | Ytterveggene mot klokka, eller `dnt_tegn_vegg` med `lukket:true` | Med klokka uten å reagere på advarselen |
| Inngangsdør | `hand:'L'`, `swing:-1` i en sørvegg tegnet fra vest mot øst, `offset` ≈ 1425 fra senterlinjens a | `swing:1` (slår inn), offset målt fra ytterflaten eller til kanten av døra |
| Vindu i sør | `hand:'R'` | `hand:'L'` |
| Innervegg og innerdør | Innerveggen fra sør- til nordveggen (T), døra med swing som slår mot øst | Dørslaget gjettet feil fordi innerveggen er tegnet nord-sør eller sør-nord |
| Tak | `pitch:33`, `mat:'torv'`, `over:{eave:500, g1:300, g2:300}`, valm på enden mot øst (`ends.b` når mønet går fra vest til øst) | Valm i feil ende, `over` som tall |
| Ringmur | `kind:'ring'`, `w:200`, `depth:600`, underkant −1200 | `depth` tolket som underkant |
| Rom | To rom med navn, uten nye rom på toppen | `addRoom` som feiler fordi rommene finnes |
| Ett angresteg | Huset i ett `dnt_tegn_flere` med `$n` | Mange små kall |

## Etter testen

- Før det Claude måtte gjette, inn i `docs/known-bugs.md` (MCP-avsnittet) eller rett opp hjelpen (`mcp/dnt_tegn_mcp/api.md`, instruksjonene i `server.py`).
- Gjenta testen i en ny økt etter endringene, til økta klarer huset uten å gjette.
