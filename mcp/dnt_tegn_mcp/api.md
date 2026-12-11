# DNT Tegn, kommandoer for Claude

DNT Tegn er DNT Oslo og Omegns tegneprogram for bygningselementer (vegger, dører, vinduer, tak, fundament, dekker, rom, møbler). Programmet er åpent i et Edge-vindu som brukeren ser, og alt du gjør, vises der med en gang. Brukeren kan angre med Ctrl+Z. Bare bygningselementer, ikke tekniske fag (VVS, elektro).

## Koordinater, enheter og fortegn
- Alle mål i millimeter. x mot øst, y mot nord, z opp fra gulvet i etasjen. Gulvet i 1. etasje er 0.
- Alle vinkler i grader, positiv mot klokka sett ovenfra, 0 = øst (+x). Det gjelder `rotateWall`, `rotateSelection`, `ang` på tak, stolper, tekst og møbler, og `dir` på dekker.
- Vegger ligger på senterlinjen fra `a` til `b` (punkter `{x, y}`). `base` = underkant, `height` = overkant, begge over etasjens gulv. Vegger som møtes i endepunktene, gjæres. En vegg som ender på en annen vegg, gir T.
- **Ytterflate og senterlinje:** mål fra brukeren («hytte 7,2 × 4,8 m», «hus 8 × 5 m») er som regel utvendige mål, altså ytterflaten. Legg da senterlinjen halv veggtykkelse innenfor: laft `lv` (150) med ytterflate 0..7200 × 0..4800 gir senterlinjen 75..7125 × 75..4725, og `yv` (250) gir 125 inn. Spør brukeren hvis det er uklart. `box` i `dnt_tegn_oversikt` er ytterflaten, `senter` er senterlinjene.
- **Innervegg i T:** la enden av innerveggen ligge på **senterlinjen** til veggen den møter (f.eks. y = 75 mot en laftevegg med senterlinje y = 75), ikke på innsiden. Programmet kutter innerveggen ved flaten.
- `offset` på dører og vinduer = mm fra veggens `a` til **midten** av åpningen, langs a→b. `sill` = underkant av åpningen over etasjens gulv.
- Koordinatene rundes til 0,1 mm. Rom lages av seg selv i lukkede veggringer.
- `ground` (terrenget) er mm i forhold til gulvet i 1. etasje, negativ under (standard −600). Kote over havet settes med `setSheet {kote}`.

## Fast regel: yttervegger tegnes mot klokka
Tegn ytterveggene **mot klokka**, som en lukket ring der `b` på én vegg er `a` på den neste. Da gjelder:
- Utsiden er til **høyre** for a→b, innsiden til venstre.
- **Dør:** `hand:'L'` = hengsel til venstre sett utenfra (i enden mot `a`), `'R'` = til høyre (mot `b`). `swing:1` = slår **inn**, `swing:-1` = slår **ut**.
- **Vindu:** `hand:'L'` = hengsel til venstre sett utenfra. Gjelder sidehengslet vindu med ett fag. I fasaden peker spissen av åpningssymbolet (de to skrå strekene) mot hengselsiden.
- **Innervegger og generelt** (ingen utside): `hand:'L'` = hengsel i enden mot `a`, `'R'` = mot `b`. `swing:1` = døra slår mot **venstre** side av a→b, `swing:-1` mot høyre. Eksempel: innervegg fra (3000,75) til (3000,4725) går mot nord, så `swing:1` slår mot vest og `swing:-1` mot øst, og `hand:'L'` gir hengsel i sør.
- Kledning, karmer, vinduer og materialtekster rettes opp av programmet i et lukket hus, uansett tegneretning. **Dører gjør det ikke**: `hand` og `swing` følger a→b på veggen (valgt av JLo). I et hus tegnet med klokka blir døra speilet (hengsel til høyre sett utenfra, slår ut).
- Programmet advarer (`advarsler`) når ytterveggene går med klokka, når veggene i en ring går hver sin vei, og når en dør settes i en slik vegg.
- `dnt_tegn_vegg` med `punkter` og `lukket:true` snur en ring som går med klokka, så du slipper å tenke på det.
- I innerhjørnet av et L-, T- eller U-hus kan kledning og vindushengsel bli speilet på de to innerveggene (kjent feil). La ikke en levegg dele endepunkt med huset.

## Veggtyper (standard)
| nøkkel | navn | tykkelse |
|---|---|---|
| `yv` | Yttervegg 198 bindingsverk | 250 |
| `lv` | Laftevegg 6" | 150 |
| `iv` | Innervegg 98 | 120 |
| `gm` | Grunnmur betong 200 | 200 |
| `lg` | Levegg, gjerde, halvvegg (lukker aldri bygg eller rom) | 100 |

Kledningen følger veggtypen (`lv` laft, `yv` liggende panel, `gm` puss, `lg` stående) og kan endres per vegg med `updateWall {id, clad}` eller for typen med `setType {key, clad}`. Laft vises i fasadene som vannrette stokker (200 mm), uten laftehoder i hjørnene.

Filen kan ha egne typer (`egen1` …), se `types` i `dnt_tegn_oversikt`. Ny, endret eller slettet type: `dnt_tegn_veggtype` (`key`, `name`, `t`, `c`, `ext`, `skjerm`, `clad`, `cladW`, `kopi_av`, `slett`), som bruker `setType` og `deleteType`. En ny type trenger `name`, og `kopi_av` (f.eks. `yv`) tar med tykkelse, farge, rolle og kledning fra en annen type. Gi veggene typen med `dnt_tegn_vegg type=nøkkel` eller `updateWall {id, type}`. Eksempel: `{key:'bod48', name:'Bodvegg 48x98', kopi_av:'yv', t:148, clad:'staaende'}`. Nøkler som finnes på alle objekter i JavaScript (`__proto__`, `toString`, `constructor` osv.) avvises. Egne typer i en tom tegning gir `ulagret: true`. Slettes `yv`, må `dnt_tegn_vegg` få `type` (standard er `yv`). Brukeren finner det samme i panelet: «Ny veggtype …» og «Rediger veggtyper» ved veggtypen (veggverktøyet og en valgt vegg), og i Prosjekt-panelet.

## Verktøyene
| verktøy | bruk |
|---|---|
| `dnt_tegn_oversikt` | Først: etasjer nedenfra (med `floor`: 1 = 1. etasje, 0 = kjeller), antall elementer, rom med areal, veggtyper, `ulagret` (endret siden åpnet eller lagret), `box` (ytterflaten av veggene) og `senter` (senterlinjene) |
| `dnt_tegn_modell` | id-er, koordinater og verdier (hele modellen eller ett utvalg) |
| `dnt_tegn_vegg` | én vegg (`a`, `b`) eller en kjede (`punkter`, `lukket`), ett angresteg |
| `dnt_tegn_apning` | dør eller vindu (addOpening) |
| `dnt_tegn_tak` | tak (addRoof), også fløyer (`ridge` som mønelinje) og valm (`ends`) |
| `dnt_tegn_fundament` | ringmur, stripemur, såle eller peler (addFound) |
| `dnt_tegn_dekke` | bjelkelag eller betong (addSlab) |
| `dnt_tegn_rom` | nummer, navn og funksjon på et rom (updateRoom, eller addRoom når rommet ikke finnes) |
| `dnt_tegn_romskille` | deler et åpent rom uten vegg (addRoomSplit, eller updateRoomSplit med `id`), f.eks. stue og kjøkken |
| `dnt_tegn_mobel` | møbel fra biblioteket eller eget møbel (rektangel, rund, oval, fri form) med navn, farge og høyde over gulvet, inntil en vegg med `wall` eller `inntil` (addFurn, eller updateFurn med `id`) |
| `dnt_tegn_trapp` | trapp opp til etasjen over (addStair): rett, med repos (90° og 180°), bratt trapp eller stige til hems, eller utvendig med plattform, med hullet i dekket og kontrollen mot TEK17 |
| `dnt_tegn_utsparing` | hull i et dekke: rektangel, frihånd eller rundt en pipe (addSlabOpening) |
| `dnt_tegn_veggtype` | lag, endre eller slett en veggtype (setType, deleteType), også som kopi av en annen (`kopi_av`) |
| `dnt_tegn_kjor` | én kommando, alle kommandoene under |
| `dnt_tegn_flere` | flere kommandoer som ett angresteg, med `$n` |
| `dnt_tegn_skjermbilde` | plan, fundament, dekker, tak, ark, 3d, nord, sør, øst, vest |
| `dnt_tegn_angre`, `dnt_tegn_etasje` | angre og gjør om, bytt etasje, eller lag en ny etasje over eller under (`ny`: `over` eller `under`, kjeller). `dnt_tegn_apne` er også et angresteg: svaret fra `dnt_tegn_angre` sier fra (OBS) når et steg hentet fram tegningen som var åpen før |
| `dnt_tegn_lagre`, `dnt_tegn_apne`, `dnt_tegn_eksporter` | `.dnt.json`, PDF, IFC, DXF. `dnt_tegn_apne` forkaster tegningen som er åpen uten å spørre: sjekk `ulagret` i `dnt_tegn_oversikt` først (svaret sier også fra) |
| `dnt_tegn_js` | bare lesing (`DNTTegn.roof(id)`, `sheets()` …). Endre aldri modellen der |

Svarene fra verktøyene som endrer noe, har `melding` (fra programmet, f.eks. at taket ble lagt over det største av to bygg) og `advarsler` (ukjente argumenter som ikke ble brukt, vegger med klokka). Les begge.

## Flere kommandoer i ett kall: `dnt_tegn_flere` og `$n`
`steg` er en liste `[{"cmd": "addWall", "args": {...}}, ...]`. Alt kjøres som **ett angresteg**, alt eller ingenting. `"kommando"` godtas i stedet for `"cmd"`, og `"args": null` er det samme som `{}`. Andre nøkler i et steg gir en advarsel (`Steg n: ukjent nøkkel …`).
- En streng `"$n"` i `args` byttes med resultatet fra steg **n i samme kall, talt fra 1**: `"$1"` er id-en fra første steg. Det virker også inne i objekter og lister: `{"wall": "$1"}`, `{"walls": ["$1", "$2", "$3", "$4"]}`, `{"ids": ["$5"]}`.
- Bare hele strengen byttes (`"vegg $1"` blir stående). `"$$1"` gir teksten `"$1"`.
- `$n` kan bare vise til et steg før (ikke det samme eller senere), og steget må ha gitt et resultat (kommandoer som endrer noe, gir `null`).
- Feil: `Steg 5 (addOpening): $7 viser til steg 7, men bare steg 1 til 4 er kjørt før dette. Ingenting er endret.`
- I `dnt_tegn_kjor` virker ikke `$n` (gir feil), men `"$$1"` gir teksten `"$1"` der også.
- Svar: `{"resultater": [ett per steg], "melding": ..., "advarsler": [...]}`. Advarslene fra et steg begynner med `Steg n:`.
- Det samme finnes i programmet som `DNTTegn.batch(liste)`, så andre klienter kan bruke det.

## Kommandoene
Felles:
- `lvl` = etasje-id (f.eks. `L1`) eller navnet (`2. etasje`). Uten `lvl` havner nye elementer i etasjen som vises (`dnt_tegn_etasje`). En etasje som ikke finnes, gir feil (`Fant ikke etasje …`).
- Påkrevde argumenter er merket **fet**. Mangler de, kommer feilen `<kommando> mangler <argument>`.
- Ukjente argumenter brukes ikke og gir en advarsel, også i et steg i `dnt_tegn_flere` (hele steget kjøres, så les advarslene). En ukjent nøkkel **inne i** en verdi (`over.eaves`, `win.sash`, `door.stil`, `z` i et punkt i de typede verktøyene) er en ugyldig verdi og gir feil. Ugyldige verdier gir en feil som sier hvilket argument og hva som er gyldig, og ingenting endres.
- Et nytt fundament av samme type, et nytt dekke i samme etasje eller et nytt tak (ikke fløy) på vegger som alt har det, lages, men gir en advarsel (musa og U velger det som finnes). Sjekk `dnt_tegn_oversikt` først.
- Flagg tar `true`/`false` (også `1`/`0`). Vil du ha standardverdien, utelat argumentet. Send ikke `null` eller `''`.
- **Retur**: kommandoer som lager noe, gir id-en (prefikset står i lista). Alle andre gir `null`.
- Typer: `punkt` = `{x, y}` i mm, `punkter` = `[{x, y}, …]`, `id` = id-en til et element (fra `dnt_tegn_modell`), `ider` = liste med id-er, `flagg` = true eller false. I `update…` endres bare det som gis, og «som i `addX`» betyr samme betydning som der.

Lista under er laget fra argumentene i programmet (`src/argumenter.json`). Utdypingen står i «Mer om kommandoene».

<!-- START: laget av tools/lag_api.py fra src/argumenter.json. Ikke rediger her, endre src/argumenter.json og kjør python build.py -->

### Vegger

- `addWall {`**`a`**`, `**`b`**`, type, height, base, lvl}` → id `v…`. Ny vegg på senterlinjen fra a til b. Vegger som møtes i endepunktene, gjæres, og en vegg som ender på en annen, gir T. Feil: ukjent veggtype, a = b, height ikke over base.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **a** | punkt |  | startpunkt på senterlinjen |
| **b** | punkt |  | sluttpunkt på senterlinjen |
| type | tekst | verktøyets innstilling, ved oppstart yv | veggtype: yv, lv, iv, gm, lg eller en egen nøkkel (types i dnt_tegn_oversikt) |
| height | tall | verktøyets innstilling, ved oppstart 2400 | overkant i mm over etasjens gulv |
| base | tall | verktøyets innstilling, ved oppstart 0 | underkant i mm over etasjens gulv |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |

- `updateWall {`**`id`**`, type, height, base, length, a, b, clad, join}` → null. Endrer en vegg. Bare det som gis, endres.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | veggen |
| length | tall |  | ny lengde i mm, b flyttes langs a→b |
| clad | `''`, `ingen`, `liggende`, `staaende`, `tommermann`, `laft`, `plater`, `puss` |  | kledning på denne veggen ('' = som veggtypen) |
| join | flagg | `true` | naboer med ende i samme punkt følger med |

Ellers som i `addWall`: type, height, base, a, b.

- `moveEndpoint {`**`id`**`, `**`end`**`, `**`to`**`, join}` → null. Flytter én ende av en vegg. T-vegger og åpninger blir stående.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | veggen |
| **end** | `a`, `b` |  | enden som flyttes |
| **to** | punkt |  | det nye punktet |
| join | flagg | `true` | naboer med ende i samme punkt følger med |

- `moveWall {`**`id`**`, dx, dy, join}` → null. Flytter en vegg.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | veggen |
| dx | tall | `0` | mm mot øst |
| dy | tall | `0` | mm mot nord |
| join | flagg | `true` | naboene strekkes |

- `rotateWall {`**`id`**`, `**`angle`**`, pivot}` → null. Dreier en vegg. Hjørnenaboer følger ikke med.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | veggen |
| **angle** | tall |  | grader, positiv mot klokka |
| pivot | punkt eller `a`, `b`, `mid` | `a` | punktet det dreies om: a, b, mid eller {x, y} |

- `copyElements {`**`ids`**`, dx, dy}` → [id `f/o…`, …]. Kopierer inventar, dører og vinduer dx, dy mm. En kopi av en dør eller et vindu settes i veggen nærmest der den havner (høyst 800 mm unna). Andre elementer gir feil. Gir id-ene til kopiene i samme rekkefølge.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **ids** | ider |  | møbler, dører og vinduer |
| dx | tall | `0` | mm mot øst |
| dy | tall | `0` | mm mot nord |

- `moveSelection {`**`ids`**`, dx, dy}` → null. Flytter flere elementer samlet (vegger, åpninger, tak, fløyer, møbler, tekst …).

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **ids** | ider |  | elementene |
| dx | tall | `0` | mm mot øst |
| dy | tall | `0` | mm mot nord |

- `rotateSelection {`**`ids`**`, `**`angle`**`, `**`pivot`**`}` → null. Dreier flere elementer samlet.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **ids** | ider |  | elementene |
| **angle** | tall |  | grader, positiv mot klokka |
| **pivot** | punkt |  | punktet det dreies om |

- `setType {`**`key`**`, name, t, c, ext, skjerm, clad, cladW}` → null. Lager eller endrer en veggtype. En ny nøkkel lager en ny type og krever name (starter med t 150, ikke yttervegg). Nøkler som finnes på alle objekter i JavaScript (__proto__, toString …) avvises. Endret tykkelse gjelder alle vegger med typen.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **key** | tekst |  | nøkkelen: en som finnes endres (yv, lv, iv, gm, lg, egen1 …), en ny lages |
| name | tekst |  | navnet i lister og IFC, påkrevd for en ny type |
| t | tall |  | tykkelse i mm |
| c | tekst |  | farge i planen og 3D som #rrggbb |
| ext | flagg |  | true: yttervegg, lukker et bygg (fundament, dekke, tak) |
| skjerm | flagg |  | true: levegg, gjerde eller halvvegg, lukker aldri bygg eller rom |
| clad | `ingen`, `liggende`, `staaende`, `tommermann`, `laft`, `plater`, `puss` |  | kledning på fasadene (staaende = stående dobbelfals) |
| cladW | tall |  | bordbredde, stokkhøyde eller platebredde i mm (minst 30) |

- `deleteType {`**`key`**`}` → null. Sletter en veggtype, bare når ingen vegger bruker den.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **key** | tekst |  | nøkkelen |

### Dører og vinduer

- `addOpening {`**`wall`**`, kind, offset, width, height, sill, hand, swing, win, door}` → id `o…`. Dør, vindu eller åpning uten dør i en vegg. Åpningen følger veggen og får veggens etasje (ingen lvl). Overlappende åpninger avvises ikke.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **wall** | id |  | veggen |
| kind | `window`, `door` | `window` | window (vindu) eller door (dør, også åpning uten dør) |
| offset | tall | midt på veggen | mm fra veggens a til MIDTEN av åpningen langs a→b. Klemmes så åpningen ligger i veggen |
| width | tall | vindu 1000, dør 900 | bredde i mm, over 0 |
| height | tall | vindu 1000, dør 2100 | høyde i mm, over 0 |
| sill | tall | vindu 900, dør 0 | underkant av åpningen i mm over etasjens gulv |
| hand | `L`, `R` | `L` | hengselside. Dør: L = hengsel i enden mot a, R = mot b, så med yttervegg tegnet mot klokka er L hengsel til venstre sett utenfra. Vindu: L = hengsel til venstre sett utenfra (rettes opp av programmet) |
| swing | `1`, `-1` | `1` | bare dør: 1 = bladet slår til venstre for a→b, -1 = til høyre. Med yttervegg mot klokka: 1 = slår inn, -1 = slår ut |
| win | objekt |  | vinduet (bare for window). Standard sidehengslet med 1 fag, uten sprosser, ramme 60 mm |
| win.op | `side`, `top`, `bottom`, `pivot`, `slide`, `fixed` | `side` | hengsling: side, top (topphengslet), bottom, pivot (toppsving), slide (skyve), fixed (fast) |
| win.sashes | heltall | `1` | antall fag, 1 til 6 |
| win.mx | heltall | `0` | loddrette sprosser per fag |
| win.my | heltall | `0` | vannrette sprosser per fag |
| win.frame | tall | `60` | rammebredde i mm |
| door | objekt |  | dørtypen (bare for door) |
| door.style | `tett`, `glass`, `snipp`, `fylling`, `aapning` | `tett` | tett, glass (glassfelt), snipp (snippvindu), fylling (fyllingsdør) eller aapning (åpning uten dør: hull i veggen med dørens mål, uten karm og blad, hand og swing brukes ikke) |

- `updateOpening {`**`id`**`, wall, kind, offset, width, height, sill, hand, swing, win, door}` → null. Endrer en åpning. Kontrolleres som addOpening (kind, hand, swing, win.op og nøklene i win og door).

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | åpningen |
| wall | id |  | flytt åpningen til denne veggen |

Ellers som i `addOpening`: kind, offset, width, height, sill, hand, swing, win, door.

### Tak

- `addRoof {wall, walls, kind, pitch, ridge, ang, over, thick, mat, eaveH, hi, lvl, w, eave, ends}` → id `r…`. Tak over veggene, eller en fløy langs en mønelinje (ridge {a, b}, tak i vinkel). Uten wall, walls og ridge: over det største bygget i etasjen. Et hus som ikke er et rektangel, trenger én fløy per del.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| wall | id |  | tak over bygget denne veggen hører til |
| walls | ider |  | tak over akkurat disse veggene |
| kind | `gable`, `shed`, `flat` | `gable` | gable (saltak), shed (pulttak) eller flat |
| pitch | tall | `27` | takvinkel i grader fra vannrett, 0 til 75 (flatt tak 0) |
| ridge | objekt eller `long`, `short` | `long` | long: mønet langs den lengste siden, short: på tvers. {a: {x, y}, b: {x, y}} er en mønelinje og gir en fløy. Et punkt innen 50 mm fra midtpunktet av en vegg festes til veggen |
| ang | tall | fra ridge | mønets retning i grader mot klokka fra øst (overstyrer ridge long og short) |
| over | objekt |  | utstikk i mm vannrett fra veggenes ytterflate. Bare de som gis, endres |
| over.eave | tall | `400` | ved raftet (langs sidene). En ende med valm får eave rundt hele valmen, og g1 eller g2 for den enden brukes ikke (lagres, og gjelder igjen hvis enden blir gavl) |
| over.g1 | tall | `300` | ved gavlen der mønet starter (u = 0, ridge.a, vest når mønet går øst-vest) |
| over.g2 | tall | `300` | ved gavlen der mønet slutter (u = L, ridge.b) |
| thick | tall | `250` | taktykkelse i mm vinkelrett på takflaten (minst 20) |
| mat | `papp`, `torv`, `stal`, `skifer`, `stein` | `papp` | tekking |
| eaveH | tall | følger den høyeste veggen | underkant av taket i veggenes ytterflate, mm over etasjens gulv |
| hi | flagg | `true` | bare pulttak: true = høy side til venstre for mønets retning (med ang 0: nord) |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |
| w | tall | fra ytterveggene på hver side | bare fløy: fast bredde i mm (minst 300) |
| eave | punkt |  | bare fløy: et punkt på raftet, bredden blir 2 × avstanden til mønet |
| ends | objekt |  | gavl eller valm i hver ende, bare saltak. Gis bare den ene, blir den andre som før. Halvvalm finnes ikke |
| ends.a | `gavl`, `valm` | `gavl` | enden ved starten av mønet (u = 0, gavlen g1, ridge.a) |
| ends.b | `gavl`, `valm` | `gavl` | enden ved slutten av mønet (u = L, gavlen g2, ridge.b) |

- `updateRoof {`**`id`**`, kind, pitch, over, thick, mat, eaveH, autoH, hi, turn, ridge, w, eave, ends}` → null. Endrer et tak. Bytte til pulttak eller flatt tak tar bort ends.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | taket |
| pitch | tall |  | takvinkel i grader fra vannrett. Utenfor 0 til 75 settes den til nærmeste grense (addRoof gir feil) |
| thick | tall |  | taktykkelse i mm vinkelrett på takflaten. Under 20 settes den til 20 |
| autoH | flagg |  | true: automatisk raftehøyde igjen |
| turn | flagg |  | true: dreier mønet 90° (ikke fløyer) |
| ridge | objekt eller `long`, `short` |  | fløy: ny mønelinje, også bare a eller b (den andre enden står). {x, y, fri: 1} festes ikke til et veggmidtpunkt, og ref fra DNTTegn.model() kan sendes tilbake uendret |
| w | tall eller `''` |  | bare fløy: fast bredde i mm, '' = bredde fra veggene igjen |

Ellers som i `addRoof`: kind, over, mat, eaveH, hi, eave, ends.

### Fundament

- `addFound {kind, wall, walls, pts, paths, w, depth, thick, size, round, cc, inset, top}` → id `g…`. Fundament, alltid i den nederste etasjen (1. etasje, eller kjelleren). Uten wall, walls, pts og paths: under det største bygget i 1. etasje (stripemur under alle ytterveggene). Ringmur, såle og peler med wall krever vegger som lukker et bygg.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| kind | `ring`, `stripe`, `slab`, `piles` | `ring` | ring (ringmur under ytterveggene), stripe (stripemur under hver vegg), slab (såle) eller piles (peler) |
| wall | id |  | under bygget denne veggen hører til (stripe: bare under veggen) |
| walls | ider |  | under akkurat disse veggene, uten kontroll av at de lukker et bygg |
| pts | punkter |  | frihånd: én figur, minst 3 punkter (stripe 2). Vinner over wall og walls |
| paths | liste |  | frihånd: flere streker [[{x, y}, …], …] (stripe). Ring, såle og peler bruker bare den første |
| w | tall | `200` | murbredde i mm |
| depth | tall | `400` | dybde under terreng i mm. Underkant = terreng (setSite ground, standard -600) minus depth |
| thick | tall | `250` | tykkelse på såle i mm. Underkant = top minus thick |
| size | tall | `200` | pelens side eller diameter i mm |
| round | flagg | `false` | runde peler |
| cc | tall | `1800` | senteravstand mellom peler i mm |
| inset | tall | `300` | fra ytterkanten til ytterste pelerad i mm |
| top | tall | laveste underkant av veggene | overkant i mm over gulvet i 1. etasje |

- `updateFound {`**`id`**`, kind, walls, pts, paths, w, depth, thick, size, round, cc, inset, top}` → null. Endrer et fundament. DNTTegn.foundation(id) gir mål, areal, overkant og underkant.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | fundamentet |

Ellers som i `addFound`: kind, walls, pts, paths, w, depth, thick, size, round, cc, inset, top.

### Dekker

- `addSlab {kind, wall, walls, pts, paths, lvl, thick, top, edge, jh, jb, cc, floor, dir}` → id `s…`. Dekke: gulv på bjelkelag eller betong, etasjeskiller eller hems. Uten wall, walls, pts og paths: under det største bygget i etasjen.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| kind | `bjelkelag`, `betong` | `bjelkelag` | bjelkelag (tre) eller betong |
| wall | id |  | under bygget denne veggen hører til |
| walls | ider |  | under akkurat disse veggene |
| pts | punkter |  | frihånd: omrisset, minst 3 punkter (f.eks. en hems) |
| paths | liste |  | frihånd: bare den første lista brukes |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |
| thick | tall | `250` | tykkelse i mm, målt fra overkant og ned |
| top | tall | `0` | overkant i mm over etasjens gulv |
| edge | `inner`, `outer` | `inner` | inner: innenfor ytterveggene, i 2. etasje og over går ytterveggene under opp til overkant av dekket (innerveggene stopper under). outer: oppå veggene under (alle stopper under dekket) |
| jh | tall | `198` | bjelkehøyde i mm |
| jb | tall | `48` | bjelkebredde i mm |
| cc | tall | `600` | senteravstand mellom bjelkene i mm |
| floor | tall | `22` | gulvtykkelse oppå bjelkene i mm |
| dir | tall eller `auto` | `auto` | bjelkenes lengderetning i grader mot klokka fra øst (0 = øst-vest), eller auto (over korteste spenn) |

- `updateSlab {`**`id`**`, kind, walls, pts, paths, thick, top, edge, jh, jb, cc, floor, dir}` → null. Endrer et dekke. Ny underkant i 2. etasje og over strekker veggene under som nådde dekket. Bytte av edge flytter ytterveggene under til overkant (inner) eller underkant (outer).

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | dekket |

Ellers som i `addSlab`: kind, walls, pts, paths, thick, top, edge, jh, jb, cc, floor, dir.

- `editShape {`**`id`**`, `**`op`**`, `**`i`**`, ring, to, d}` → null. Endrer hjørner og kanter på et dekke, en utsparing eller et eget møbel, som grepene med musa. Indeksene er i pts fra DNTTegn.slab(id), slabOpening(id) eller furn(id), mot klokka fra 0.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | dekket, utsparingen (ikke hullet til en trapp) eller møbelet |
| **op** | `move`, `add`, `edge`, `remove` |  | move: flytt hjørne i til to. add: nytt hjørne på kant i (uten to: midt på). edge: flytt kant i parallelt d mm. remove: ta bort hjørne i |
| **i** | heltall |  | hjørnet, eller kanten fra hjørne i til i+1 (den siste tilbake til 0) |
| ring | heltall | `0` | 0 = omrisset |
| to | punkt |  | move og add: det nye punktet |
| d | tall |  | edge: mm utover (negativ innover) |

### Trapper og utsparinger

- `addStair {`**`x`**`, `**`y`**`, kind, ang, lvl, to, w, n, rt, going, nose, waist, rail, rule, hole, clear, z0, z1, label, side, n1, land, gap, lw}` → id `e…`. Trapp fra etasjen lvl opp til etasjen over, med hullet i dekket over og kontrollen mot TEK17 § 12-14 (en hjelp, ikke en godkjenning, tallene er ikke kontrollert). kind ute lager en utvendig trapp fra terrenget opp til en plattform i samme etasje.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **x** | tall |  | foten: midt på første opptrinn, mm mot øst. ute: midt på plattformens kant mot veggen |
| **y** | tall |  | foten: midt på første opptrinn, mm mot nord. ute: midt på plattformens kant mot veggen |
| kind | `straight`, `L`, `U`, `bratt`, `stige`, `ute` | `straight` | straight (rett), L (repos og sving 90°), U (repos og sving 180°), bratt (bratt trapp til hems, 60°, åpne trinn), stige (stige til hems, 75°) eller ute (utvendig med plattform) |
| ang | tall | `0` | retningen opp (første løp) i grader mot klokka fra øst. ute: retningen opp mot veggen |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |
| to | tekst | etasjen rett over | etasjen trappen kommer opp i. En trapp forbi en etasje avvises. ute: samme etasje (lvl) |
| w | tall | 900, bratt 700, stige 500 | bredde i mm |
| n | heltall eller `auto` | `auto` | antall opptrinn, eller auto (høyden delt på ønsket opptrinn rt) |
| rt | tall | `180` | ønsket opptrinn i mm når n er auto |
| going | tall eller `auto` | `auto` | inntrinn i mm, eller auto (rett trapp, repos og ute: 620 minus 2 ganger opptrinnet, minst 250. Bratt trapp og stige: fra stigningen 60° og 75°, minst 20 mm) |
| nose | tall | `0` | inntrinnets overstikk (nese) i mm, bratt trapp og stige |
| waist | tall | `200` | tykkelsen på trappeløpet under trinnene i mm |
| rail | `both`, `L`, `R`, `none` | `both` | håndløper |
| rule | `''`, `boenhet`, `generell`, `flere`, `uu`, `unntatt` | `''` | regelprofil for kontrollen mot TEK17 § 12-14. '' = prosjektets (setSite stairRule, standard generell). Bratt trapp og stige: unntatt når trappen ikke har egen |
| hole | flagg | `true` | lag hullet i dekket over, fra der fri høyde ellers blir for liten (0 tar bort hullet) |
| clear | tall | `20` | klaring rundt trappen i hullet, mm |
| z0 | tall eller `terreng` | 0, ute: terreng | foten over gulvet i etasjen, mm. terreng = setSite ground |
| z1 | tall | `0` | toppen i forhold til overkanten av dekket den kommer opp på, mm. ute: plattformen over gulvet i etasjen |
| label | tekst | OPP | teksten ved foten i planen |
| side | `L`, `R` | `L` | L og U: svingen sett oppover, L = til venstre, R = til høyre |
| n1 | heltall eller `auto` | `auto` | L og U: opptrinn før reposet (auto = halvparten, 2 til n minus 2) |
| land | tall eller `auto` | `auto` | dybden på reposet (L og U, auto = bredden) eller plattformen (ute, auto = 1200) i gangretningen, mm |
| gap | tall | `100` | U: trappeøyet mellom løpene, mm |
| lw | tall eller `auto` | `auto` | L: bredden på reposet på tvers av første løp (auto = bredden, det som er bredere ligger på siden andre løp går til). ute: bredden på plattformen langs veggen (auto = minst 1500) |

- `updateStair {`**`id`**`, kind, x, y, ang, lvl, to, w, n, rt, going, nose, waist, rail, rule, hole, clear, z0, z1, label, side, n1, land, gap, lw, turn, flip}` → null. Endrer en trapp. Ny kind tar med standard bredde og opptrinn for typen når de ikke er endret. n, going, n1, land og lw tar auto.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | trappen |
| turn | flagg |  | 1: snur trappen med samme fotavtrykk (L og U: foten i toppen og motsatt sving). Avvises for ute |
| flip | flagg |  | 1: speilvender svingen i L og U |

Ellers som i `addStair`: kind, x, y, ang, lvl, to, w, n, rt, going, nose, waist, rail, rule, hole, clear, z0, z1, label, side, n1, land, gap, lw.

- `addSlabOpening {shape, x, y, w, d, ang, pts, post, clear, purpose, slab, lvl}` → id `u…`. Hull i dekket i etasjen lvl (gulvet i etasjen): rektangel (x, y, w, d), frihånd (pts) eller rundt en pipe eller stolpe (post). Finnes hullet rundt pipa fra før, gis id-en til det. En trapp lager sitt eget hull.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| shape | `rect`, `poly` | rect, poly med pts | rektangel eller frihånd |
| x | tall |  | rektangel: midten, mm mot øst |
| y | tall |  | rektangel: midten, mm mot nord |
| w | tall | `600` | rektangel: bredde langs ang, mm |
| d | tall | `600` | rektangel: dybde på tvers, mm |
| ang | tall | `0` | rektangel: vinkel i grader |
| pts | punkter |  | frihånd: omrisset, minst 3 punkter |
| post | id |  | rundt denne pipa eller stolpen, i etasjen den går opp gjennom gulvet i |
| clear | tall | `50` | klaring rundt pipa i mm |
| purpose | `trapp`, `pipe`, `luke`, `annet` | `annet` | formål (luke = loftsluke) |
| slab | id |  | bare i dette dekket (samme etasje). Slettes dekket, gjelder hullet alle dekkene i etasjen igjen |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |

- `updateSlabOpening {`**`id`**`, x, y, w, d, ang, pts, clear, purpose, slab, free}` → null. Endrer et hull. Mål på et hull som følger en trapp eller pipe, gjør det fritt. Et hull på frihånd blir rektangel når x, y, w, d eller ang endres.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | hullet |
| free | flagg |  | 1: gjør hullet fritt fra trappen eller pipa uten å endre noe |

Ellers som i `addSlabOpening`: x, y, w, d, ang, pts, clear, purpose, slab.

### Etasjer

- `addLevel {name, z, copyWalls, slab, thick, below, type}` → id `L…`. Ny etasje over den øverste, eller under den nederste (below, kjeller). Etasjen som vises byttes ikke.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| name | tekst | «n. etasje», kjeller: «Kjeller», så «2. kjeller» | navnet |
| z | tall | over: øverste gulv + høyeste vegg + thick, kjeller: 2400 + thick under gulvet over | gulvet i mm over gulvet i 1. etasje, negativ for kjeller |
| copyWalls | flagg | `true` | kopier ytterveggene fra etasjen ved siden av |
| slab | flagg | `true` | etasjeskiller innenfor ytterveggene, ett bjelkelag per bygg. Kjeller: i gulvet i etasjen over, når det ikke ligger et dekke der fra før |
| thick | tall | `250` | tykkelsen på etasjeskilleren i mm |
| below | flagg | `false` | true: kjeller under den nederste etasjen |
| type | tekst | over: samme type, kjeller: gm | veggtypen de kopierte ytterveggene får |

- `updateLevel {`**`id`**`, name, z}` → null. Endrer navn eller gulvhøyde. z må ligge minst 500 mm over etasjen under, og gulvet i 1. etasje kan ikke flyttes. En kjeller må ha z under 0.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | etasjen |

Ellers som i `addLevel`: name, z.

- `deleteLevel {`**`id`**`}` → null. Sletter en etasje med alt i den.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | etasjen |

### Rom og romskille

- `addRoom {`**`x`**`, `**`y`**`, nr, name, func, lvl}` → id `q…`. Rom i et lukket område uten rom. Rom lages av seg selv, så endre heller rommet som finnes (updateRoom, DNTTegn.roomAt).

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **x** | tall |  | et punkt inne i rommet, mm mot øst |
| **y** | tall |  | et punkt inne i rommet, mm mot nord |
| nr | tekst | 101, 102 … i 1. etasje, 201 … i 2. etasje, 001 … i kjelleren | romnummer |
| name | tekst |  | romnavn, f.eks. Stue |
| func | tekst |  | funksjon, f.eks. Oppholdsrom |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |

- `updateRoom {`**`id`**`, nr, name, func, lab}` → null. Endrer nummer, navn og funksjon.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | rommet |
| lab | punkt eller `''` |  | flytt romteksten: mm fra midten av rommet. '' = tilbake til midten |

Ellers som i `addRoom`: nr, name, func.

- `findRooms {}` → null. Lager rom i alle etasjer.

- `addRoomSplit {`**`pts`**`, lvl}` → id `k…`. Romskille: en usynlig linje som deler et rom uten vegg (stue og kjøkken). Hver del blir et eget rom. Når linjen ikke deler noe rom, lages den likevel, med melding.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **pts** | punkter |  | minst 2 punkter fra vegg til vegg (eller til et annet romskille), minst 100 mm. Samme første og siste punkt (minst 3 hjørner) gir en lukket sone |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |

- `updateRoomSplit {`**`id`**`, pts}` → null. Endrer punktene i et romskille.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | romskillet |

Ellers som i `addRoomSplit`: pts.

### Tekst, mål, møbler og stolper

- `addText {`**`x`**`, `**`y`**`, s, h, ang, lvl}` → id `t…`. Tekst i planen, sentrert i (x, y).

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **x** | tall |  | midten, mm mot øst |
| **y** | tall |  | midten, mm mot nord |
| s | tekst | `Tekst` | teksten |
| h | tall | `250` | teksthøyde i mm i modellen |
| ang | tall | `0` | grader mot klokka |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |

- `updateText {`**`id`**`, x, y, s, h, ang}` → null. Endrer en tekst.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | teksten |

Ellers som i `addText`: x, y, s, h, ang.

- `addDim {`**`kind`**`, `**`p1`**`, `**`p2`**`, c, mode, off, r, lvl}` → id `m…`. Mål i planen. Et punkt kan festes: {x, y, ref: {w, e}} (endepunkt), {wp, i} (hjørne i veggomrisset), {o, j, side} (karmkant) eller {wm} (midtpunktet av veggen).

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **kind** | `lin`, `ang` |  | lin (lengde) eller ang (vinkel) |
| **p1** | punkt |  | første målepunkt |
| **p2** | punkt |  | andre målepunkt |
| c | punkt |  | vinkelmål: toppunktet (påkrevd for ang) |
| mode | `a`, `h`, `v` | `a` | a langs punktene, h vannrett, v loddrett |
| off | tall | `500` | avstand til mållinjen i mm. h: positiv mot nord, v: positiv mot vest, a: positiv til venstre for p1→p2 |
| r | tall |  | vinkelmål: buens radius i mm |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |

- `updateDim {`**`id`**`, off, mode, r}` → null. Endrer et mål.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | målet |

Ellers som i `addDim`: off, mode, r.

- `setDimValue {`**`id`**`, `**`value`**`}` → null. Gjør målet styrende: geometrien flyttes til verdien.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | målet |
| **value** | tall |  | mm, eller grader for vinkelmål |

- `addFurn {type, shape, x, y, ang, w, d, h, dia, pts, z, name, label, color, wall, inntil, offset, side, lvl}` → id `f…`. Møbel fra biblioteket (DNTTegn.furniture()) eller eget møbel. Med ang 0 går bredden langs x og baksiden mot nord. Uten wall og inntil kreves x og y. Møbelet følger ikke veggen etterpå.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| type | tekst | egen når shape eller pts er gitt | nøkkelen fra biblioteket (alle i DNTTegn.furniture(), f.eks. koye2, seng1, bord4, benk, skap, vedovn, kjokken, wc, servant, dusj) eller egen |
| shape | `rect`, `oval`, `poly` | `rect` | eget møbel: rect (rektangel w × d), oval (dia for rund, eller w × d) eller poly (fri form, hjørnene i pts) |
| x | tall |  | midten, mm mot øst. Med inntil: et punkt nær veggen |
| y | tall |  | midten, mm mot nord. Med inntil: et punkt nær veggen |
| ang | tall | `0` | dreining i grader mot klokka. Med 0 går bredden langs x og baksiden mot nord. Settes av wall og inntil |
| w | tall | fra biblioteket, eget møbel 1000, oval 800 | bredde i mm |
| d | tall | fra biblioteket, eget møbel 600, oval 800 | dybde i mm, fra fronten til baksiden |
| h | tall | fra biblioteket, eget møbel 750 | høyde i mm, fra z og opp |
| dia | tall |  | oval: diameter i mm (setter w og d) |
| pts | punkter |  | poly: hjørnene i planen, minst 3, krysser ikke seg selv |
| z | tall | `0` | høyde over gulvet i mm (overskap, hylle) |
| name | tekst | typenavnet, eget møbel: Eget møbel | navnet i planen, på arket og i IFC, høyst 80 tegn |
| label | flagg | på for eget møbel, av for biblioteket | vis navnet i planen og på arket |
| color | tekst | #b48c5c, sanitær #ecebe6 | farge i 3D som #rrggbb |
| wall | id |  | legg baksiden mot denne veggen |
| inntil | flagg |  | true: legg baksiden mot nærmeste vegg fra x, y |
| offset | tall | der x, y er, ellers midt på veggen | med wall eller inntil: mm fra veggens a til midten av møbelet |
| side | `1`, `-1` | siden x, y ligger på, ellers der det er et rom | med wall eller inntil: 1 = venstre side sett fra a mot b (innsiden av en yttervegg mot klokka), -1 = høyre |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |

- `updateFurn {`**`id`**`, type, shape, x, y, ang, w, d, h, dia, pts, z, name, label, color, wall, inntil, offset, side, lab}` → null. Endrer et møbel. Ny w eller d skalerer hjørnene i en fri form. Står baksiden inntil en vegg, blir den der når bare d endres. Tomt name, label '' og z 0 tas bort.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | møbelet |
| lab | punkt eller `''` |  | flytt navnet: mm fra midten i møbelets egne retninger (x langs bredden, y mot baksiden), følger med når møbelet dreies. '' = tilbake til midten |

Ellers som i `addFurn`: type, shape, x, y, ang, w, d, h, dia, pts, z, name, label, color, wall, inntil, offset, side.

- `addPost {`**`x`**`, `**`y`**`, kind, w, d, dia, z0, z1, ang, round, sq, lvl}` → id `p…`. Stolpe eller pipe.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **x** | tall |  | midten, mm mot øst |
| **y** | tall |  | midten, mm mot nord |
| kind | `post`, `pipe` | `post` | post (stolpe) eller pipe |
| w | tall | `98` | bredde i mm (rund stolpe: diameter) |
| d | tall | `98` | dybde i mm |
| dia | tall | `150` | pipe: diameter eller side i mm |
| z0 | tall | `0` | underkant i mm over etasjens gulv |
| z1 | tall | `2400` | overkant i mm over etasjens gulv |
| ang | tall | `0` | dreining i grader |
| round | flagg | `false` | rund stolpe |
| sq | flagg | `false` | firkantet pipe |
| lvl | tekst | etasjen som vises | etasje-id (f.eks. L1) eller navnet (f.eks. 2. etasje). En etasje som ikke finnes, gir feil |

- `updatePost {`**`id`**`, kind, x, y, w, d, dia, z0, z1, ang, round, sq}` → null. Endrer en stolpe eller pipe.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | stolpen eller pipa |

Ellers som i `addPost`: kind, x, y, w, d, dia, z0, z1, ang, round, sq.

### Sletting og prosjekt

- `delete {id, ids}` → null. Sletter ett eller flere elementer. En vegg tar med åpningene på den, men taket over blir stående.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| id | id |  | elementet |
| ids | ider |  | flere elementer |

- `setName {`**`name`**`}` → null. Navnet på tegningen (står i tegningshodet og er standard filnavn).

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **name** | tekst |  | navnet |

- `setSite {ground, autoRooms, stairRule}` → null. Tomta og prosjektet.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| ground | tall | `-600` | terrenget i mm i forhold til gulvet i 1. etasje, negativ under |
| autoRooms | flagg | `true` | lag rom av seg selv |
| stairRule | `boenhet`, `generell`, `flere`, `uu`, `unntatt` | `generell` | regelprofil for trappene (generell: bredde 900, fri høyde 2100. boenhet: 800 og 2000) |

### Tegningsarket

- `setSheet {owner, addr, gnr, kommune, drawn, date, rev, nr, kote, format, pattern, scale, autoDims, userDims, furnSec, color, schedule, vp, cut}` → null. Tegningshodet og innstillingene for arket. Tom date gir dagens dato.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| owner | tekst | `DNT Oslo og Omegn` | byggherre |
| addr | tekst |  | adresse |
| gnr | tekst |  | gårds- og bruksnummer |
| kommune | tekst |  | kommune |
| drawn | tekst |  | tegnet av |
| date | tekst |  | dato |
| rev | tekst |  | revisjon |
| nr | tekst |  | tegningsnummer |
| kote | tekst | `''` | meter over havet for gulvet i 1. etasje (komma godtas) |
| format | `A3`, `A2`, `A1` | `A3` | arkformat |
| pattern | `full`, `corner`, `off` | `full` | kledningsmønster på fasadene: full, corner (700 og 900 mm ved hjørner og gavler) eller off |
| scale | `20`, `50`, `100`, `200`, `500` | `100` | målestokk 1:n |
| autoDims | flagg | `true` | automatiske målkjeder i planen |
| userDims | flagg | `false` | målene fra planen på arket |
| furnSec | flagg | `false` | inventaret på fasadene (snittet viser aldri møbler) |
| color | flagg | `false` | farge på planene: veggene i fargen til veggtypen, søyler og møbler lyse (ellers svart-hvitt). Gjelder arket, PDF og DXF |
| schedule | flagg | `false` | dør- og vindusskjema som egen tegning (visningen skjema), og typen (D1, V1 …) ved hver åpning i planene |
| vp | objekt |  | per tegning: {<visning>: {scale, ark, dims, text, x, y, s, clip}}. clip (bare 2D-tegninger) = utsnitt {x0, y0, x1, y1} i mm i tegningen, null = hele tegningen. ark = arket tegningen legges automatisk på (1, 2 …, '' = automatisk). dims 0 skjuler målene, text 0 skjuler romnummer og annen tekst fra modellen. x, y = fast plass, øvre venstre hjørne i mm på ark nr. s (fra 0), x '' = automatisk. null = alt tilbake |
| cut | objekt |  | snittet |
| cut.dir | `across`, `along` | `across` | på tvers av eller langs mønet |
| cut.pos | tall eller `''` | `''` | mm fra ytterveggen, '' = automatisk |
| cut.flip | flagg | `false` | snu retningen snittet ses i |

- `addAnnot {`**`view`**`, kind, pts, fill, edge, p, q, a, b, off, s, h, mode}` → id `a…`. Påtegning på arket. Koordinatene er i visningens modellmål: plan = x og y, snitt og fasade = vannrett posisjon og høyde over gulvet i 1. etasje.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **view** | tekst |  | plan, plan-<etasje-id>, snitt, skjema, fasade-<retning> (f.eks. fasade-sør) eller tegning-<id> (2D-tegning med sheet). Fra DNTTegn.sheets()[i].place[].view |
| kind | `text`, `note`, `dim`, `line`, `rect`, `circle`, `poly` | `text` | text, note (merknad med pil), dim (mål), line (linje a til b), rect (firkant med hjørnene a og b), circle (sirkel med midtpunkt a gjennom b) eller poly (friform, lukket gjennom pts) |
| pts | punkter |  | poly: hjørnene i friformen, minst 3 |
| fill | `''`, `white`, `hatch` |  | rect, circle og poly: tom (bare omriss), white (dekkende, skjuler det som ligger under, også i DXF) eller hatch (skravur på 45°) |
| edge | flagg | `true` | rect, circle og poly med fyll: kantlinje rundt figuren. false gir bare fyllet (krever fill) |
| p | punkt |  | text: tekstens plass. note: pilspissen |
| q | punkt |  | note: tekstens plass |
| a | punkt |  | dim: første målepunkt. line: start. rect: et hjørne. circle: midtpunktet |
| b | punkt |  | dim: andre målepunkt. line: slutt. rect: det motsatte hjørnet. circle: et punkt på sirkelen |
| off | tall | `800` | dim: avstand til mållinjen. h: positiv opp, v: positiv mot venstre, a: positiv over |
| s | tekst | `Tekst` | teksten. \n gir linjeskift |
| h | tall | `2.5` | tekststørrelse i mm på papiret |
| mode | `a`, `h`, `v` | `a` | dim: a langs punktene, h vannrett, v loddrett |

- `updateAnnot {`**`id`**`, p, q, a, b, s, h, off, mode, pts, fill, edge}` → null. Endrer en påtegning.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | påtegningen |

Ellers som i `addAnnot`: p, q, a, b, s, h, off, mode, pts, fill, edge.

- `addMaterialNotes {}` → tall. Merknader om kledning og tekking på fasadene. Erstatter de forrige og gir antallet.

### 2D-tegninger

- `addDrawing {name, sheet}` → id `d…`. Ny 2D-tegning: egen tegning med streker, buer og tekst, uten kobling til etasjene. Den har laget 0 fra start.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| name | tekst | «2D-tegning n» | navnet (står på arket) |
| sheet | flagg | `true` | med på tegningsarket |

- `updateDrawing {`**`id`**`, name, sheet, cur, bg}` → null. Endrer navn, om tegningen er med på arket, gjeldende lag (nye streker havner der) og planen som bakgrunn.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | 2D-tegningen (d…) |
| name | tekst |  | nytt navn |
| sheet | flagg |  | med på tegningsarket |
| cur | tekst |  | gjeldende lag (må finnes) |
| bg | tekst eller `''` |  | etasjen hvis plan skal vises grått som bakgrunn (id eller navn). '' = ingen. Bakgrunnen kan festes til, men ikke endres, og kommer ikke på arket |

- `deleteDrawing {`**`id`**`}` → null. Sletter en 2D-tegning med alle strekene, påtegningen på arket og plassen på arket.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | 2D-tegningen |

- `copyView2d {`**`view`**`}` → id `tegning-…`. Kopierer visningen av en 2D-tegning på arket, med målestokk, utsnitt og valg, så flere deler av tegningen kan vises. Kopien får egen plass og egen påtegning.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **view** | tekst |  | visningen som kopieres: tegning-<id> eller tegning-<id>.<n> |

- `deleteView2d {`**`view`**`}` → null. Sletter en kopi av visningen av en 2D-tegning på arket, med påtegningen. Hovedvisningen slettes ikke.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **view** | tekst |  | kopien: tegning-<id>.<n> |

- `layer2d {`**`dwg`**`, `**`name`**`, rename, on, w, lt, del}` → null. Lag i en 2D-tegning: lager laget når det ikke finnes, endrer det ellers. rename gir nytt navn, del sletter (strekene går til laget 0).

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **dwg** | id |  | 2D-tegningen |
| **name** | tekst |  | lagnavnet |
| rename | tekst |  | nytt navn |
| on | flagg |  | synlig, og med på arket |
| w | `cut`, `vis`, `thin` |  | strektykkelse: cut (tykk, 0,5 mm), vis (middels, 0,25 mm) eller thin (tynn, 0,13 mm). Nytt lag: vis |
| lt | `''`, `dash`, `dashdot` |  | strektype: '' (hel), dash (stiplet) eller dashdot (strek-prikk). Nytt lag: '' |
| del | flagg |  | 1: slett laget |

- `add2d {`**`dwg`**`, `**`kind`**`, ly, a, b, pts, closed, x, y, r, ang, sw, s, h, al, lt, w, grp, fill, fc, edge, hs}` → id `y…`. Ny strek i en 2D-tegning: line (a, b), pline (pts, closed), circle (x, y, r), arc (x, y, r, ang, sw), text (x, y, s, h, ang, al) eller note (a, b, s, h). Sirkel og lukket polylinje kan ha fill, fc og edge. Mål i mm i tegningen, 1:1.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **dwg** | id |  | 2D-tegningen |
| **kind** | `line`, `pline`, `circle`, `arc`, `text`, `note` |  | line (linje), pline (polylinje), circle (sirkel), arc (bue), text (tekst) eller note (merknad med pil) |
| ly | tekst | gjeldende lag | laget. Et lag som ikke finnes, lages |
| a | punkt |  | line: start. note: pilspissen |
| b | punkt |  | line: slutt. note: der teksten står (pilen går fra a til b) |
| pts | punkter |  | pline: punktene [{x, y, bu}]. bu (valgfri) = bulge til neste punkt, som i DXF: tan(buevinkel/4), positiv mot klokka |
| closed | flagg | `false` | pline: lukket (siste punkt til det første) |
| x | tall |  | circle og arc: midtpunktet. text: festepunktet (grunnlinjen) |
| y | tall |  | circle og arc: midtpunktet. text: festepunktet (grunnlinjen) |
| r | tall |  | circle og arc: radius i mm |
| ang | tall | `0` | arc: startvinkelen. text: dreiningen. Grader mot klokka fra øst |
| sw | tall |  | arc: buens vinkel i grader fra ang, positiv mot klokka, negativ med klokka (0,1 til 359,9) |
| s | tekst |  | text og note: teksten. \n gir linjeskift |
| h | tall | `250` | text og note: teksthøyden i mm i tegningen |
| al | `l`, `c`, `r` | `l` | text: festepunktet er venstre ende, midten eller høyre ende |
| lt | `''`, `dash`, `dashdot` | lagets | strektype for denne streken. '' = lagets |
| w | `''`, `cut`, `vis`, `thin` | lagets | strektykkelse for denne streken. '' = lagets |
| grp | tekst |  | gruppen (z…) streken skal være med i |
| fill | `''`, `solid`, `hatch` |  | circle og lukket pline: tom (bare omriss), solid (dekkende, skjuler det som ligger under) eller hatch (skravur på 45°, 100 mm mellom strekene) |
| fc | tekst | hvit for solid, svart for hatch | fyllfarge #rrggbb. '' = standard |
| edge | flagg | `true` | med fyll: kantlinje rundt figuren. false gir bare fyllet (krever fill) |
| hs | tall | lik avstand på skjermen | skravur: avstand mellom strekene i mm i tegningen, minst 1. '' = lik avstand på skjermen uansett zoom |

- `add2dMany {`**`dwg`**`, `**`els`**`}` → [id `y…`, …]. Mange streker i én 2D-tegning i ett angresteg. Gir id-ene i samme rekkefølge. Høyst 60 000.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **dwg** | id |  | 2D-tegningen |
| **els** | liste |  | strekene: [{kind, ly, a, b, pts, closed, x, y, r, ang, sw, s, h, al, lt, w, grp}], som i add2d |

- `update2d {`**`id`**`, ly, a, b, pts, closed, x, y, r, ang, sw, s, h, al, lt, w, grp, fill, fc, edge, hs}` → null. Endrer en strek. kind kan ikke endres. grp '' tar streken ut av gruppen.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **id** | id |  | streken (y…) |

Ellers som i `add2d`: ly, a, b, pts, closed, x, y, r, ang, sw, s, h, al, lt, w, grp, fill, fc, edge, hs.

- `copy2d {`**`ids`**`, dx, dy}` → [id `y…`, …]. Kopierer strekene dx, dy mm. Grupper i kopien får nye gruppe-id-er. Gir id-ene til kopiene i samme rekkefølge.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **ids** | ider |  | strekene |
| dx | tall | `0` | mm mot øst |
| dy | tall | `0` | mm mot nord |

- `group2d {`**`ids`**`}` → id `z…`. Gjør strekene til én gruppe (samme 2D-tegning, minst to). Gir gruppe-id-en.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **ids** | ider |  | strekene |

- `ungroup2d {`**`ids`**`}` → null. Løser gruppene strekene er med i.

| argument | type | standard | beskrivelse |
|---|---|---|---|
| **ids** | ider |  | strekene (én fra hver gruppe holder) |

<!-- SLUTT: laget av tools/lag_api.py -->

## Mer om kommandoene

### Vegger
- `dnt_tegn_vegg` sender alltid `yv`, 2400 og 0 når type, høyde og underkant ikke er gitt. Taket over en slettet vegg blir stående: slett eller endre det også.

### Dører og vinduer
- Åpning uten dør (gjennomgang): `kind:'door'` med `door:{style:'aapning'}`. Hull i veggen med dørens mål (900 × 2100, terskel 0), uten karm, dørblad og slagbue. `hand` og `swing` brukes ikke. Planen viser overkanten stiplet (ikke når åpningen går helt opp til toppen av veggen, da deles veggen i to i 3D og på tegningene), IFC har bare `IfcOpeningElement` (ingen `IfcDoor`). Rommene på hver side er fortsatt egne rom (rom deles av veggene, ikke av åpningene).

### Tak
- Høyden på mønet: `eaveH + W/2·tan(pitch) + thick/cos(pitch)`, der W er bredden i ytterflaten. **Gesims** på arket er overkant av taket i veggens ytterflate: `eaveH + thick/cos(pitch)` (med `eaveH` 2400, `thick` 250 og 33° blir det +2,70). **Møne** på arket er toppen av taket. Et hus som ikke er et rektangel, får meldingen om å tegne fløyer.
- **Tak i vinkel (fløyer):** `addRoof {ridge:{a, b}, …}`. Hver fløy er et tak over et rektangel langs mønelinjen. Et punkt innen 50 mm fra midtpunktet av en vegg festes til veggen og følger den, et punkt ellers på en yttervegg på tvers av mønet festes også til veggen. Bredden finnes fra ytterveggene på hver side (mønet legges midt mellom), eller gis med `w` eller `eave`. En ende ved en vegg på tvers blir gavl i ytterflaten, en ende inne i en annen fløy forlenges til mønet treffer taket der. Fløyer i samme etasje skjæres mot hverandre, så kilrenner kommer av seg selv. En fløy med samme mønelinje som en som finnes, avvises. `ends.a` er enden ved `ridge.a`.
  L-hus med ytterflater 0..12000 × 0..6000 og fløy 6000..12000 × 6000..12000 (vegger på senterlinjen 125 mm inn): hovedtaket fra gavl til gavl, så fløyen fra gavlen og inn i hovedtaket:
  `addRoof {ridge:{a:{x:125,y:3000}, b:{x:11875,y:3000}}, kind:'gable', pitch:27}` og `addRoof {ridge:{a:{x:9000,y:11875}, b:{x:9000,y:3000}}, kind:'gable', pitch:27}`.
  Flytte en ende av mønet: `updateRoof {id, ridge:{b:{x, y}}}` (bare den ene enden, den andre står der den er). `ref:{wl}` må være en vegg i etasjen til taket, og punktet må ligge på veggen (ellers feil). Dreies mønet så veggen ikke lenger står på tvers (mer enn 5°), blir enden et fast punkt. En endring som gir samme mønelinje som en annen fløy, avvises. Hele fløyen flyttes med `moveSelection {ids:[fløyen], dx, dy}` (og dreies med `rotateSelection`): endene blir faste punkter og festes på nytt til veggen eller veggmidtpunktet de havner på. Vegger under en fløy følger undersiden av takene de står under (også ned, når veggen er høyere enn raftet), med loddrett sprang i toppen der et tak slutter. Laftehoder og vegger forbi hjørnet under utstikket følger undersiden av utstikket ned.
  Meldingskoder i `DNTTegn.roof(id).notes`: `midt` (mønet flyttet midt mellom veggene), `bredde` (vegg bare på én side), `uten_bredde` (ingen vegger, 4000 mm), `inne` (enden er forlenget inn i et annet tak), `skjot`, `kontroll` (skjæringen feilet), `valm_inne` (valm på en ende inne i et annet tak virker ikke).
- `DNTTegn.roof(id)` (med `dnt_tegn_js`) gir ramme (`frame {L, W, H, top, ang}`), flater, areal, linjer (`raft`, `gavl`, `mone`, `kil`, `grat`, `kant`), `ends` (gavl, valm, inne), `at` (vegg, fri, inne) og `seams`.

### Dekker
- `DNTTegn.slab(id)` gir overkant, underkant, antall bjelker, areal, `free` (frihånd), `under` (frihånd, men ligger fortsatt på veggene under, etter `editShape`) og hjørnene `pts`.
- `editShape`: `DNTTegn.slab(id).pts` gir hjørnene mot klokka. Et dekke som følger veggene, blir frihånd (veggene under endres ikke). I 2. etasje og over ligger det fortsatt på ytterveggene under (`under`): de følger ny overkant, bytte av `edge` og sletting som før.
  - `op:'move'`: et hjørne som havner oppå nabohjørnet (under 1 mm), slås sammen med det. Snur figuren (hjørnet flyttes over på andre siden), lagres den mot klokka igjen med det flyttede hjørnet på samme indeks.
  - `op:'add'`: flytt det nye hjørnet etterpå med `move` (`i+1`) for et innhakk.
  - `op:'edge'`: nabokantene beholder retningen, så hjørnene glir langs dem.
  - `op:'remove'`: minst tre hjørner igjen.
  - Feil (ingenting endres): dekket krysser seg selv, har hjørner eller kanter oppå hverandre (pigg, to hjørner på samme sted, et hjørne på en annen kant), har ikke noe areal, får færre enn tre hjørner, eller en kant flyttes forbi motsatt side. Et helt nytt omriss gis med `updateSlab {id, pts}`.

### Trapper og utsparinger (hull i dekker)
- `addStair`: trappen går opp til overkanten av dekket den kommer opp på (dekkets `top`), pluss `z1`. Foten i en utsparing i gulvet (hullet til trappen under) gir avviket `fot`. Bratt trapp og stige har åpne trinn mellom vanger.
- Utvendig trapp (`ute`): ligger `x, y` inne i en vegg på tvers (for eksempel på senterlinjen), flyttes punktet ut til ytterflaten, med melding. Plattformen er massiv, uten hull i noe dekke. `setSite ground` avvises når terrenget gjør en trapp med foten på terrenget lavere enn 300 mm.
- Alt regnes ut på nytt når etasjehøyden eller dekket endres. `melding` sier antall opptrinn, inntrinn og avvikene.
- `updateStair`: `turn:1` gir `n1` som antallet i det andre løpet (`'auto'` når det er det auto gir), og i L bytter `land` og `lw` plass. Bytte til eller fra `ute` setter `z0`, `z1`, `land` og `lw` tilbake (0 eller terreng og auto) når de ikke oppgis i samme kall, og `ute` setter `to` = etasjen og `z0:'terreng'`. `hole:0` tar bort hullet.
- `DNTTegn.stair(id)` gir `kind`, `name`, `n`, `rise` (opptrinn), `going`, `pitch` (grader), `run` (lengden på første løp), `flights` (`from`, `dir` i grader, `n`, `run`, `z`), `landing` (`kind` repos eller plattform, `pts`, `depth`, `width`, `z`), `side`, `n1`, `land`, `lw`, `gap`, `height`, `rg` (2R+G), `headroom` (minste fri høyde), `hole` (id, hjørnene `pts`, `m2`, `start`: løpet og avstanden der hullet begynner; L og U gir et hull med flere hjørner rundt det som trenger fri høyde), `text` («13 opptr. 181/260»), `checks` (kontrollen mot TEK17 § 12-14: `level` ok, avvik eller info, `msg`, `src`) og `avvik` (antall). Kontrollen er en hjelp, ikke en godkjenning, og tallene er ikke kontrollert mot gjeldende TEK17 (`kontrollert:false`). `DNTTegn.stairRules()` gir profilene og kilden.
- `addSlabOpening`: et hull rundt en pipe er tomt når pipa ikke lenger går opp gjennom gulvet i etasjen (`updatePost` sier fra), og kommer igjen når den gjør det. Et dekke i en annen etasje i `slab` gir feil. Hull kan gå over kanten av dekket og overlappe hverandre. `editShape {id: 'u…', …}` endrer hjørnene som på dekker (`DNTTegn.slabOpening(id).pts`), ikke på hullet til en trapp.
- `delete` på en trapp tar med hullet. Slettes hullet alene, lager trappen ikke nytt (`hole:0`). En pipe tar med hullene rundt seg. `DNTTegn.slab(id)` gir arealet uten hullene, `holes` og `openings`.

### Etasjer
- `addLevel`: med `slab` går ytterveggene under opp til overkant av etasjeskilleren, innerveggene stopper under, og en yttervegg som bare delvis står langs kanten, stopper under dekket der den ligger inne under det. Tak på etasjen under flyttes opp. Et tak som ikke kan flyttes (for eksempel med `copyWalls:false`), blir stående, og da står også ytterveggene under det i ro. Etasjen som vises byttes ikke: bruk `dnt_tegn_etasje` før du tegner der.
- **Kjeller:** `addLevel {below:1, …}` (eller `dnt_tegn_etasje {ny:"under"}`, som også viser den). Gulvet i 1. etasje er fortsatt 0, så `z` er negativ: standard 2400 + `thick` under gulvet over (−2650), eller 2400 under underkant av et dekke som alt ligger i gulvet over. Ytterveggene over kopieres med `type` og går opp til overkant av etasjeskilleren, som legges i gulvet i etasjen over (`lvl` = den etasjen, `walls` = kjellerveggene, edge inner), med mindre det alt ligger et dekke der. Går veggene over ned under gulvet (`base` under 0), stopper kjellerveggene under dem. Fundamentet under bygget flyttes ned og følger kjellerveggene (eller blir frihånd), og et fundament med fast `top` flyttes like mye. Fundament under en levegg eller ved siden av bygget står i ro. `M.levels` står nedenfra og opp. Rom i kjelleren: 001, 002 …, under den: −101, −102 …. En trapp i kjelleren går opp til 1. etasje.
- `updateLevel`: en kjeller må ligge minst 500 mm under etasjen over, og flyttes med etasjene under seg (etasjen over står i ro, kjellerveggene som når opp, strekkes). Er 1. etasje slettet og bare kjellere igjen, kan den øverste flyttes opp til høyst 0, og `addLevel` over (uten `z`) gir 1. etasje på z 0.
- `deleteLevel`: tak flyttes ned når etasjen under har vegger på samme sted. Ytterveggene under som gikk til overkant av et dekke med edge inner, går ned til underkant. Slettes den nederste kjelleren, flyttes fundamentet opp under veggene på samme sted i etasjen over, og etasjeskilleren i gulvet over blir frihånd.

### Rom og romskille
- Rom lages av seg selv, så bruk heller `dnt_tegn_rom` (som endrer rommet som finnes) eller `addRoom` i samme `dnt_tegn_flere` som veggene. `DNTTegn.roomAt(x, y, lvl)` gir id-en til rommet i punktet.
- Romskille: endene kan ligge på veggflaten eller inne i veggen. Hver del blir et eget rom med nummer, navn og areal, og eget IfcSpace (romskillet selv er ikke i IFC). Slett med `delete {id}`. `DNTTegn.roomSplit(id)` gir `{pts, closed, length, deler, rom: [{id, nr, name, m2}]}`. En ende som ligger i en vegg, følger veggen (flyttet, dreid, nytt endepunkt, ny lengde eller tykkelse), og hele romskillet følger når alle veggene rundt flyttes eller dreies. `melding` sier fra når to rom slås sammen. Romnavnet blir i den delen der punktet til rommet ligger.

### Møbler
- `editShape {id, op, i, to, d}` endrer hjørnene på eget rektangel og fri form (indeksene i `DNTTegn.furn(id).pts`). På et rektangel endrer `move` bredde og dybde (det motsatte hjørnet står i ro), `edge` flytter en kant (fortsatt rektangel, også dreid), og `add` gjør det til fri form.
- `offset` og `side` uten `wall` eller `inntil` gir feil. `updateFurn`: `shape:'poly'` gjør omrisset om til hjørner, tilbake til `rect` eller `oval` bruker boksen. `type` fra biblioteket tar bort formen og gir bibliotekets mål.
- `DNTTegn.furn(id)` → `{id, type, name, shape, x, y, ang, w, d, h, z, label, color, lvl, pts (omrisset i planen), hjorner (har grep), wall: {id, offset, side} | null}`. Inventar på fasadene: `setSheet {furnSec: 1}`.
- Eksempler: `{"cmd":"addFurn","args":{"type":"koye2","wall":"$1","offset":1200}}` (køye med baksiden mot veggen fra steg 1, 1200 mm fra a), `{"cmd":"addFurn","args":{"type":"skap","inntil":true,"x":7500,"y":4500,"z":1400,"name":"Overskap"}}`, `{"cmd":"addFurn","args":{"shape":"oval","dia":900,"x":3000,"y":2500,"name":"Rundt bord","color":"#8a6d4b"}}`, `{"cmd":"addFurn","args":{"pts":[{"x":5000,"y":1000},{"x":7000,"y":1000},{"x":7000,"y":2000},{"x":6000,"y":3000}],"name":"Hjørnesofa","h":850}}`.

### Sletting og prosjekt
- `setName`: `dnt_tegn_lagre` setter navnet fra filnavnet når tegningen heter «Nytt prosjekt».

### Tegningsarket
- `setSheet {pattern}` gjelder bare fasadene, snittet har ikke kledningsmønster. `vp:{<visning>:{scale, x, y, s}}`, `x:''` = automatisk, `vp:null` alt tilbake.
- `addAnnot`: `view` hentes fra `DNTTegn.sheets()[i].place[].view` (`fasade-sør` kan bli `fasade-sørøst` på et dreid hus). Fasade mot sør: x = modell-x, mot nord: −x, mot øst: y, mot vest: −y.

## Feil og advarsler
- En feil endrer ingenting og sier hvilket argument som er feil og hva som er gyldig, f.eks. `Ukjent veggtype yttervegg. Gyldige: yv, lv, iv, gm, lg`, `swing må være 1 eller -1, fikk 0`, `addOpening mangler wall`.
- Skjemafeil i de typede verktøyene: `Feil i argumentene til dnt_tegn_apning: kind må være 'window' eller 'door', fikk "dør".` Nummer i lister telles fra 1 (`steg 2.cmd`).
- Ukjente argumenter: `Ukjent argument i addOpening er ikke brukt: hnd. Gyldige: wall, kind, …` i `advarsler` (og i `DNTTegn.note()`).
- `Fant ikke vegg <id>`: hent id-ene med `dnt_tegn_modell`.

## Fasit: hus med senterlinje 8 × 5 m (8,25 × 5,25 m utvendig) i ett kall
Yttervegg `yv` (250 mm, høyde 2400) tegnet mot klokka med senterlinjen 0..8000 × 0..5000, så ytterflaten er −125..8125 × −125..5125 (8250 × 5250). Ber brukeren om et hus på 8 × 5 m utvendig, blir senterlinjen 125..7875 × 125..4875 i stedet. Fasiten har glassdør i sørveggen med hengsel til venstre sett utenfra som slår inn, vindu 1200 bredt i sør, vindu med to fag i nord, saltak 30° med takpapp og utstikk 500 ved raftet og 400 ved gavlene, ringmur 200 mm, 800 mm under terreng. Kjørt med `dnt_tegn_flere` (testen `tests/test_mcp.py`, 8. desember 2026):

```json
{"steg": [
 {"cmd": "addWall", "args": {"a": {"x": 0, "y": 0}, "b": {"x": 8000, "y": 0}, "type": "yv"}},
 {"cmd": "addWall", "args": {"a": {"x": 8000, "y": 0}, "b": {"x": 8000, "y": 5000}, "type": "yv"}},
 {"cmd": "addWall", "args": {"a": {"x": 8000, "y": 5000}, "b": {"x": 0, "y": 5000}, "type": "yv"}},
 {"cmd": "addWall", "args": {"a": {"x": 0, "y": 5000}, "b": {"x": 0, "y": 0}, "type": "yv"}},
 {"cmd": "addOpening", "args": {"wall": "$1", "kind": "door", "offset": 2000, "hand": "L", "swing": 1, "door": {"style": "glass"}}},
 {"cmd": "addOpening", "args": {"wall": "$1", "kind": "window", "offset": 5500, "width": 1200}},
 {"cmd": "addOpening", "args": {"wall": "$3", "kind": "window", "offset": 4000, "win": {"sashes": 2}}},
 {"cmd": "addRoof", "args": {"wall": "$1", "kind": "gable", "pitch": 30, "over": {"eave": 500, "g1": 400, "g2": 400}, "mat": "papp"}},
 {"cmd": "addFound", "args": {"wall": "$1", "kind": "ring", "w": 200, "depth": 800}}
]}
```

Svaret (id-ene lages tilfeldig, så de blir andre hver gang):

```json
{"resultater": ["v1h1isc", "vbbig7y", "vibr7wx", "vgi3oid", "ocpswfn", "od5mc95", "o5p56h1", "rjqd3st", "gdqkhte"], "melding": null, "advarsler": []}
```

Det som ble lagret og regnet ut:
- Døra: `{"wall": "v1h1isc", "kind": "door", "offset": 2000, "width": 900, "height": 2100, "sill": 0, "hand": "L", "swing": 1, "door": {"style": "glass"}}`. I planen har den hengsel i vest og slår inn mot nord.
- Taket (`DNTTegn.roof(id)`): `frame {L: 8250, W: 5250, H: 2400, top: 4204.2, ang: 0}` (ytterflaten av veggene, mønet øst-vest), `ends {a: gavl, b: gavl}`, areal 65,31 m².
- Ringmuren (`DNTTegn.foundation(id)`): ytterkant 8250 × 5250, innerkant 7850 × 4850, 43,31 m², overkant 0, underkant −1400 (terreng −600 minus 800).
- Rommet `101` på 36,81 m² ble laget av seg selv.
- Ett angresteg (`dnt_tegn_angre`) tar bort hele huset.

Sjekk etterpå med `dnt_tegn_skjermbilde`: `plan` (døra slår inn), `sør` (døra til venstre, vinduet til høyre med symbolspissen mot venstre, kledning ute, gavlutstikk), `3d` og `fundament`.
