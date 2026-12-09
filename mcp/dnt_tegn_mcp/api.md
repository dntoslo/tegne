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

### Vegger
- `addWall {`**`a`**`, `**`b`**`, type, height, base, lvl}` → id `v…`. Standard: verktøyets innstilling, ved oppstart `type:'yv'`, `height:2400`, `base:0` (`dnt_tegn_vegg` sender alltid `yv`, 2400 og 0 når de ikke er gitt). Feil: ukjent veggtype (med liste), a = b, height ikke over base.
- `updateWall {`**`id`**`, type, height, base, length, a, b, clad, join}` → null. `length` flytter `b` langs a→b. `clad`: `ingen`, `liggende`, `staaende`, `tommermann`, `laft`, `plater`, `puss`, eller `''` for veggtypens kledning. `join` (standard true): naboer med ende i samme punkt følger med.
- `moveEndpoint {`**`id`**`, `**`end`**`:'a'|'b', `**`to`**`:{x,y}, join}` → null. T-vegger og åpninger blir stående.
- `moveWall {`**`id`**`, dx, dy, join}` → null. dx mot øst, dy mot nord (standard 0). Med `join` strekkes naboene.
- `rotateWall {`**`id`**`, `**`angle`**`, pivot}` → null. Grader, positiv mot klokka. `pivot`: `'a'` (standard), `'b'`, `'mid'` eller `{x,y}`. Hjørnenaboer følger ikke med.
- `moveSelection {`**`ids`**`, dx, dy}` og `rotateSelection {`**`ids`**`, `**`angle`**`, `**`pivot`**`:{x,y}}` → null. Flytter og dreier flere elementer samlet.
- `setType {`**`key`**`, name, t, c:'#rrggbb', ext, skjerm, clad, cladW}` → null. Ny nøkkel krever `name` (starter med t 150, ikke yttervegg). `ext:true` lukker bygg, `skjerm:true` lukker aldri bygg eller rom. `deleteType {`**`key`**`}` → null (bare når ingen vegger bruker den).

### Dører og vinduer
- `addOpening {`**`wall`**`, kind, offset, width, height, sill, hand, swing, win, door}` → id `o…`.

| arg | standard | merknad |
|---|---|---|
| kind | `'window'` | `'window'` eller `'door'` |
| offset | midt på veggen | mm fra `a` til midten. Klemmes så åpningen ligger i veggen |
| width | vindu 1000, dør 900 | over 0 |
| height | vindu 1000, dør 2100 | over 0 |
| sill | vindu 900, dør 0 | underkant over etasjens gulv |
| hand | `'L'` | `'L'` eller `'R'`, se regelen over |
| swing | 1 | 1 eller −1, bare dører, se regelen over |
| win | `{op:'side', sashes:1, mx:0, my:0, frame:60}` | `op`: side, top, bottom, pivot (toppsving), slide, fixed. `sashes` 1 til 6, `mx`/`my` sprosser |
| door | `{style:'tett'}` | `style`: tett, glass, snipp (snippvindu), fylling, aapning (åpning uten dør) |

  Åpningen følger veggen (ingen `lvl`). Overlappende åpninger avvises ikke.
  Åpning uten dør (gjennomgang): `kind:'door'` med `door:{style:'aapning'}`. Hull i veggen med dørens mål (900 × 2100, terskel 0), uten karm, dørblad og slagbue. `hand` og `swing` brukes ikke. Planen viser overkanten stiplet (ikke når åpningen går helt opp til toppen av veggen, da deles veggen i to i 3D og på tegningene), IFC har bare `IfcOpeningElement` (ingen `IfcDoor`). Rommene på hver side er fortsatt egne rom (rom deles av veggene, ikke av åpningene).
- `updateOpening {`**`id`**`, wall, kind, offset, width, height, sill, hand, swing, win, door}` → null. Kontrolleres som `addOpening` (`kind`, `hand`, `swing`, `win.op` og nøklene i `win` og `door`).

### Tak
- `addRoof {wall | walls, kind, pitch, ridge, ang, over, thick, mat, eaveH, hi, ends, lvl}` → id `r…`.

| arg | standard | merknad |
|---|---|---|
| wall / walls | det største bygget i etasjen | `wall`: bygget veggen hører til. `walls`: akkurat disse |
| kind | `'gable'` | gable (saltak), shed (pulttak), flat |
| pitch | 27 | grader fra vannrett, 0 til 75 |
| ridge | `'long'` | `'long'` (mønet langs lengste side), `'short'`, eller `{a:{x,y}, b:{x,y}}` = fløy (under) |
| ang | fra ridge | mønets retning i grader mot klokka fra øst |
| over | `{eave:400, g1:300, g2:300}` | utstikk i mm vannrett fra veggenes ytterflate: `eave` ved raftet, `g1` ved gavlen der u = 0 (vest når mønet går øst-vest), `g2` ved u = L. Bare de som gis, endres. En ende med valm får `eave` rundt hele valmen, og `g1`/`g2` for den enden brukes ikke (lagres, og gjelder igjen hvis enden blir gavl) |
| thick | 250 | mm vinkelrett på takflaten |
| mat | `'papp'` | papp, torv, stal, skifer, stein |
| eaveH | automatisk | underkant av taket i veggenes ytterflate, mm over etasjens gulv (standard: høyeste vegg) |
| hi | true | bare pulttak: høy side til venstre for mønets retning (med ang 0: nord) |
| ends | gavl i begge ender | `{a:'gavl'|'valm', b:'gavl'|'valm'}`, også bare én. `a` er enden ved u = 0 (samme ende som `g1`, vest når mønet går øst-vest), `b` ved u = L. Bare saltak. Halvvalm finnes ikke |

  Høyden på mønet: `eaveH + W/2·tan(pitch) + thick/cos(pitch)`, der W er bredden i ytterflaten. **Gesims** på arket er overkant av taket i veggens ytterflate: `eaveH + thick/cos(pitch)` (med `eaveH` 2400, `thick` 250 og 33° blir det +2,70). **Møne** på arket er toppen av taket. Et hus som ikke er et rektangel, får meldingen om å tegne fløyer.
- `updateRoof {`**`id`**`, kind, pitch, over, thick, mat, eaveH, autoH, hi, turn, ridge, w, eave, ends}` → null. `pitch` klemmes til 0 til 75, `thick` til minst 20. `turn:true` dreier mønet 90° (ikke fløyer). `ridge` kan ha bare `a` eller `b` (se fløyer under). `autoH:true` gir automatisk raftehøyde igjen. Bytte til pulttak eller flatt tak tar bort `ends`.
- **Tak i vinkel (fløyer):** `addRoof {ridge:{a, b}, kind, pitch, over, thick, mat, hi, w, eave:{x,y}, eaveH, ends, lvl}`. Hver fløy er et tak over et rektangel langs mønelinjen. Et punkt innen 50 mm fra midtpunktet av en vegg festes til veggen og følger den, et punkt ellers på en yttervegg på tvers av mønet festes også til veggen. Bredden finnes fra ytterveggene på hver side (mønet legges midt mellom), eller gis med `w` (minst 300 mm) eller `eave` (et punkt på raftet, bredden blir 2 × avstanden til mønet). En ende ved en vegg på tvers blir gavl i ytterflaten, en ende inne i en annen fløy forlenges til mønet treffer taket der. Fløyer i samme etasje skjæres mot hverandre, så kilrenner kommer av seg selv. En fløy med samme mønelinje som en som finnes, avvises. `ends.a` er enden ved `ridge.a`.
  L-hus med ytterflater 0..12000 × 0..6000 og fløy 6000..12000 × 6000..12000 (vegger på senterlinjen 125 mm inn): hovedtaket fra gavl til gavl, så fløyen fra gavlen og inn i hovedtaket:
  `addRoof {ridge:{a:{x:125,y:3000}, b:{x:11875,y:3000}}, kind:'gable', pitch:27}` og `addRoof {ridge:{a:{x:9000,y:11875}, b:{x:9000,y:3000}}, kind:'gable', pitch:27}`.
  Flytte en ende av mønet: `updateRoof {id, ridge:{b:{x, y}}}` (bare den ene enden, den andre står der den er). `{x, y, fri:1}` festes ikke til et veggmidtpunkt innen 50 mm, og `ref` fra `DNTTegn.model()` (`wm` eller `wl`) kan sendes tilbake uendret. `ref:{wl}` må være en vegg i etasjen til taket, og punktet må ligge på veggen (ellers feil). Dreies mønet så veggen ikke lenger står på tvers (mer enn 5°), blir enden et fast punkt. En endring som gir samme mønelinje som en annen fløy, avvises. Hele fløyen flyttes med `moveSelection {ids:[fløyen], dx, dy}` (og dreies med `rotateSelection`): endene blir faste punkter og festes på nytt til veggen eller veggmidtpunktet de havner på. Vegger under en fløy følger undersiden av takene de står under (også ned, når veggen er høyere enn raftet), med loddrett sprang i toppen der et tak slutter. Laftehoder og vegger forbi hjørnet under utstikket følger undersiden av utstikket ned.
  Meldingskoder i `DNTTegn.roof(id).notes`: `midt` (mønet flyttet midt mellom veggene), `bredde` (vegg bare på én side), `uten_bredde` (ingen vegger, 4000 mm), `inne` (enden er forlenget inn i et annet tak), `skjot`, `kontroll` (skjæringen feilet), `valm_inne` (valm på en ende inne i et annet tak virker ikke).
- `DNTTegn.roof(id)` (med `dnt_tegn_js`) gir ramme (`frame {L, W, H, top, ang}`), flater, areal, linjer (`raft`, `gavl`, `mone`, `kil`, `grat`, `kant`), `ends` (gavl, valm, inne), `at` (vegg, fri, inne) og `seams`.

### Fundament (alltid den nederste etasjen: 1. etasje, eller kjelleren)
- `addFound {kind, wall | walls | pts | paths, w, depth, thick, size, round, cc, inset, top}` → id `g…`.

| arg | standard | merknad |
|---|---|---|
| kind | `'ring'` | ring (ringmur), stripe (stripemur), slab (såle), piles (peler) |
| wall / walls | det største bygget (stripe: alle ytterveggene) | ring, såle og peler med `wall` krever vegger som lukker et bygg |
| pts / paths | | frihånd: `pts:[{x,y},…]` (én figur, minst 3 punkter, stripe 2) eller `paths:[[{x,y},…],…]` (ring, såle og peler bruker bare den første). Vinner over wall og walls |
| w | 200 | murbredde |
| depth | 400 | under terreng. Underkant = `ground − depth` (−600 − 400 = −1000 med standardverdiene) |
| thick | 250 | tykkelse på såle. Underkant = `top − thick` |
| size | 200 | pelens side eller diameter |
| round | false | runde peler |
| cc | 1800 | senteravstand mellom peler |
| inset | 300 | fra ytterkanten til ytterste pelerad |
| top | laveste underkant av veggene | mm over gulvet i 1. etasje |

- `updateFound {`**`id`**`, kind, walls, pts, paths, w, depth, thick, size, round, cc, inset, top}` → null. `DNTTegn.foundation(id)` gir mål, areal, overkant og underkant.

### Dekker
- `addSlab {kind, wall | walls | pts | paths, lvl, thick, top, edge, jh, jb, cc, floor, dir}` → id `s…`.

| arg | standard | merknad |
|---|---|---|
| kind | `'bjelkelag'` | bjelkelag (tre) eller betong |
| wall / walls / pts | det største bygget i etasjen | frihånd som for fundament (en hems) |
| thick | 250 | mm, fra overkant og ned |
| top | 0 | overkant i mm over etasjens gulv |
| edge | inner | inner: innenfor ytterveggene. I 2. etasje og over går ytterveggene i etasjen under opp til overkant av dekket (innerveggene stopper under). outer: oppå veggene under (alle veggene under stopper under dekket) |
| jh, jb, cc, floor | 198, 48, 600, 22 | bjelkehøyde, bjelkebredde, senteravstand, gulvtykkelse |
| dir | `'auto'` | bjelkenes lengderetning i grader mot klokka fra øst (0 = øst-vest), eller auto (over korteste spenn) |

- `updateSlab {`**`id`**`, kind, walls, pts, paths, thick, top, edge, jh, jb, cc, floor, dir}` → null. Ny underkant i 2. etasje og over strekker veggene under som nådde dekket (med edge inner: ytterveggene følger overkanten). Bytte av edge flytter ytterveggene under til overkant (inner) eller underkant (outer). `DNTTegn.slab(id)` gir overkant, underkant, antall bjelker, areal, `free` (frihånd), `under` (frihånd, men ligger fortsatt på veggene under, etter `editShape`) og hjørnene `pts`.
- `editShape {`**`id`**`, `**`op`**`, `**`i`**`, ring, to, d}` → null. Endrer hjørner og kanter på et dekke, som grepene i dekkevisningen. `DNTTegn.slab(id).pts` gir hjørnene mot klokka, og `i` teller fra 0 i den lista (kant `i` går fra hjørne `i` til `i+1`, den siste tilbake til hjørne 0). `ring` er 0 (omrisset). Et dekke som følger veggene, blir frihånd (veggene under endres ikke). I 2. etasje og over ligger det fortsatt på ytterveggene under (`under`): de følger ny overkant, bytte av `edge` og sletting som før.
  - `op:'move', i, to:{x,y}`: flytter hjørne `i`. Et hjørne som havner oppå nabohjørnet (under 1 mm), slås sammen med det. Snur figuren (hjørnet flyttes over på andre siden), lagres den mot klokka igjen med det flyttede hjørnet på samme indeks.
  - `op:'add', i, to`: nytt hjørne på kant `i` (uten `to`: midt på kanten). Flytt det etterpå med `move` (`i+1`) for et innhakk.
  - `op:'edge', i, d`: flytter kant `i` parallelt, `d` mm utover (negativ innover). Nabokantene beholder retningen, så hjørnene glir langs dem.
  - `op:'remove', i`: tar bort hjørne `i` (minst tre hjørner igjen).
  - Feil (ingenting endres): dekket krysser seg selv, har hjørner eller kanter oppå hverandre (pigg, to hjørner på samme sted, et hjørne på en annen kant), har ikke noe areal, får færre enn tre hjørner, eller en kant flyttes forbi motsatt side. Et helt nytt omriss gis med `updateSlab {id, pts}`.

### Trapper og utsparinger (hull i dekker)
- `addStair {`**`x`**`, `**`y`**`, kind, ang, lvl, to, w, n, rt, going, nose, waist, rail, rule, hole, clear, z0, z1, label}` → id `e…`. `kind`: `straight` (rett, standard), `L` (repos og sving 90°), `U` (repos og sving 180°), `bratt` (bratt trapp til hems, 60°, åpne trinn mellom vanger, bredde 700), `stige` (stige til hems, 75°, bredde 500) eller `ute` (utvendig trapp med plattform). `x, y` = midt på første opptrinn (foten), `ang` = retningen opp i første løp (grader, 0 = øst). Går fra `lvl` (etasjen som vises) opp til `to` (standard: etasjen rett over, ellers feil, eller `z1` mm over gulvet med `to` = samme etasje). `to` forbi en etasje avvises (én trapp per etasje). Trappen går opp til overkanten av dekket den kommer opp på (dekkets `top`), pluss `z1`. Foten i en utsparing i gulvet (hullet til trappen under) gir avviket `fot`. `w` bredde (900), `n` antall opptrinn (`'auto'`: høyden delt på ønsket opptrinn `rt`, 180), `going` inntrinn (`'auto'`: 620 − 2R, minst 250), `rail` håndløper (`both`, `L`, `R`, `none`), `rule` regelprofil (`''` = prosjektets, `boenhet`, `generell`, `flere`, `uu`, `unntatt`), `hole` (1: lager hullet i dekket over, fra der fri høyde ellers blir for liten til toppen, `clear` 20 mm klaring), `label` (teksten ved foten, standard OPP). L og U: `side` (`L` svinger til venstre sett oppover, standard, `R` til høyre), `n1` opptrinn før reposet (`'auto'` = halvparten, 2 til n − 2), `land` dybden på reposet (`'auto'` = bredden, L minst bredden), i L også `lw` bredden på reposet på tvers av første løp (`'auto'` = bredden, det som er bredere ligger på siden andre løp går til), `gap` trappeøyet i U (100). Bratt trapp og stige: `going` `'auto'` gir stigningen 60° og 75°, og regelprofilen er `unntatt` når trappen ikke har egen (bare opplysninger, ingen avvik). Utvendig trapp (`ute`): `x, y` = midt på plattformens kant mot veggen (ligger punktet inne i en vegg på tvers, for eksempel på senterlinjen, flyttes det ut til ytterflaten, med melding), `ang` = retningen opp mot veggen, `to` = samme etasje (annet avvises), `z0` standard `'terreng'` (`setSite ground`), `z1` plattformens høyde over gulvet (0), `land` dybden på plattformen (`'auto'` = 1200) og `lw` bredden langs veggen (`'auto'` = minst 1500). Plattformen er massiv, uten hull i noe dekke. `setSite ground` avvises når terrenget gjør en trapp med foten på terrenget lavere enn 300 mm. Alt regnes ut på nytt når etasjehøyden eller dekket endres. `melding` sier antall opptrinn, inntrinn og avvikene.
- `updateStair {`**`id`**`, … , turn, flip}` → null. Samme argumenter. `turn:1` snur trappen med samme fotavtrykk (L og U: foten flyttes til toppen av siste løp og svingen bytter side, `n1` blir antallet i det andre løpet, `'auto'` når det er det auto gir, og i L bytter `land` og `lw` plass; avvises for `ute`). `flip:1` speilvender svingen i L og U. Ny `kind` tar med standard bredde og opptrinn for typen når de ikke er endret, og `ute` setter `to` = etasjen og `z0:'terreng'`. Bytte til eller fra `ute` setter `z0`, `z1`, `land` og `lw` tilbake (0 eller terreng og auto) når de ikke oppgis i samme kall. `n`, `going`, `n1`, `land` og `lw` tar `'auto'`. `hole:0` tar bort hullet.
- `DNTTegn.stair(id)` gir `kind`, `name`, `n`, `rise` (opptrinn), `going`, `pitch` (grader), `run` (lengden på første løp), `flights` (`from`, `dir` i grader, `n`, `run`, `z`), `landing` (`kind` repos eller plattform, `pts`, `depth`, `width`, `z`), `side`, `n1`, `land`, `lw`, `gap`, `height`, `rg` (2R+G), `headroom` (minste fri høyde), `hole` (id, hjørnene `pts`, `m2`, `start`: løpet og avstanden der hullet begynner; L og U gir et hull med flere hjørner rundt det som trenger fri høyde), `text` («13 opptr. 181/260»), `checks` (kontrollen mot TEK17 § 12-14: `level` ok, avvik eller info, `msg`, `src`) og `avvik` (antall). Kontrollen er en hjelp, ikke en godkjenning, og tallene er ikke kontrollert mot gjeldende TEK17 (`kontrollert:false`). `DNTTegn.stairRules()` gir profilene og kilden.
- `setSite {stairRule}`: prosjektets regelprofil (standard `generell`: bredde 900, fri høyde 2100. `boenhet`: 800 og 2000).
- `addSlabOpening {x, y, w, d, ang, pts, post, clear, purpose, slab, lvl}` → id `u…`. Hull i dekket i etasjen `lvl` (gulvet i etasjen, standard den som vises): rektangel (`x, y` = midten, `w` langs `ang`, `d` på tvers, standard 600), frihånd (`pts`) eller rundt en pipe eller stolpe (`post`, `clear` 50 mm klaring, i etasjen pipa går opp gjennom gulvet i, finnes det fra før: id-en til det som finnes). `purpose`: `trapp`, `pipe`, `luke`, `annet`. `slab` begrenser hullet til ett dekke i samme etasje (et dekke i en annen etasje gir feil, og slettes dekket, gjelder hullet alle dekkene i etasjen igjen). Et hull rundt en pipe er tomt når pipa ikke lenger går opp gjennom gulvet i etasjen (`updatePost` sier fra), og kommer igjen når den gjør det. Hull over kanten av dekket og hull som overlapper, krever polygon-clipping (nett).
- `updateSlabOpening {`**`id`**`, x, y, w, d, ang, pts, clear, purpose, slab, free}` → null. Mål på et hull som følger en trapp eller pipe, gjør det fritt (`free:1` gjør det samme uten å endre noe). Et hull på frihånd blir rektangel når `x`, `y`, `w`, `d` eller `ang` endres. `editShape {id: 'u…', …}` endrer hjørnene som på dekker (`DNTTegn.slabOpening(id).pts`), ikke på hullet til en trapp.
- `delete` på en trapp tar med hullet. Slettes hullet alene, lager trappen ikke nytt (`hole:0`). En pipe tar med hullene rundt seg. `DNTTegn.slab(id)` gir arealet uten hullene, `holes` og `openings`.

### Etasjer
- `addLevel {name, z, copyWalls, slab, thick, below, type}` → id `L…`. Ny etasje over den øverste. Standard: navnet «n. etasje», `z` = øverste gulv + høyeste vegg der + `thick` (2650 over et tomt eller vanlig hus), `copyWalls:true` (kopi av ytterveggene), `slab:true` (etasjeskiller innenfor ytterveggene, ett bjelkelag per bygg, `thick` 250: ytterveggene under går opp til overkant av den, innerveggene stopper under, og en yttervegg som bare delvis står langs kanten, stopper under dekket der den ligger inne under det). Tak på etasjen under flyttes opp. Et tak som ikke kan flyttes (for eksempel med `copyWalls:false`), blir stående, og da står også ytterveggene under det i ro. Etasjen som vises byttes ikke: bruk `dnt_tegn_etasje` før du tegner der. `type`: veggtypen de kopierte ytterveggene får (standard samme type).
- **Kjeller:** `addLevel {below:1, name, z, copyWalls, slab, thick, type}` legger en etasje under den nederste (eller `dnt_tegn_etasje {ny:"under"}`, som også viser den). Gulvet i 1. etasje er fortsatt 0, så `z` er negativ: standard 2400 + `thick` under gulvet over (−2650), eller 2400 under underkant av et dekke som alt ligger i gulvet over. Navnet blir «Kjeller», så «2. kjeller». Ytterveggene over kopieres med `type` (standard `gm`, grunnmur betong 200) og går opp til overkant av etasjeskilleren, som legges i gulvet i etasjen over (`lvl` = den etasjen, `walls` = kjellerveggene, edge inner), med mindre det alt ligger et dekke der. Går veggene over ned under gulvet (`base` under 0), stopper kjellerveggene under dem. Fundamentet under bygget flyttes ned og følger kjellerveggene (eller blir frihånd), og et fundament med fast `top` flyttes like mye. Fundament under en levegg eller ved siden av bygget står i ro. `M.levels` står nedenfra og opp. Rom i kjelleren: 001, 002 …, under den: −101, −102 …. En trapp i kjelleren går opp til 1. etasje.
- `updateLevel {`**`id`**`, name, z}` → null. `z` må ligge minst 500 mm over etasjen under. Gulvet i 1. etasje kan ikke flyttes. En kjeller må ha `z` under 0 og minst 500 mm under etasjen over, og flyttes med etasjene under seg (etasjen over står i ro, kjellerveggene som når opp, strekkes). Er 1. etasje slettet og bare kjellere igjen, kan den øverste flyttes opp til høyst 0, og `addLevel` over (uten `z`) gir 1. etasje på z 0.
- `deleteLevel {`**`id`**`}` → null. Tak flyttes ned når etasjen under har vegger på samme sted. Ytterveggene under som gikk til overkant av et dekke med edge inner, går ned til underkant. Slettes den nederste kjelleren, flyttes fundamentet opp under veggene på samme sted i etasjen over, og etasjeskilleren i gulvet over blir frihånd.

### Rom, tekst, mål og møbler
- `addRoom {`**`x`**`, `**`y`**`, nr, name, func, lvl}` → id `q…`. Punktet må ligge i et lukket område uten rom. Rom lages av seg selv, så bruk heller `dnt_tegn_rom` (som endrer rommet som finnes) eller `addRoom` i samme `dnt_tegn_flere` som veggene. Nummer: 101, 102 … i 1. etasje, 201 … i 2. etasje, 001, 002 … i kjelleren.
- `updateRoom {`**`id`**`, nr, name, func}` → null. `findRooms {}` → null (lager rom i alle etasjer). `DNTTegn.roomAt(x, y, lvl)` gir id-en til rommet i punktet.
- `addRoomSplit {`**`pts`**`, lvl}` → id `k…`. Romskille: en usynlig linje som deler et rom uten vegg (stue, spisestue og kjøkken i ett åpent rom). `pts` er minst 2 punkter fra vegg til vegg, eller til et annet romskille. Endene kan ligge på veggflaten eller inne i veggen. Samme første og siste punkt (minst 3 hjørner) gir en lukket sone midt i rommet. Hver del blir et eget rom med nummer, navn og areal, og eget IfcSpace (romskillet selv er ikke i IFC). Når linjen ikke deler noe rom, lages den likevel, og `melding` sier fra. Linjen må være minst 100 mm.
- `updateRoomSplit {`**`id`**`, pts}` → null. Slett med `delete {id}`. `DNTTegn.roomSplit(id)` gir `{pts, closed, length, deler, rom: [{id, nr, name, m2}]}`. En ende som ligger i en vegg, følger veggen (flyttet, dreid, nytt endepunkt, ny lengde eller tykkelse), og hele romskillet følger når alle veggene rundt flyttes eller dreies. `melding` sier fra når to rom slås sammen. Romnavnet blir i den delen der punktet til rommet ligger.
- `addText {`**`x`**`, `**`y`**`, s, h, ang, lvl}` → id `t…`. Teksten sentreres i (x, y). `s` standard `'Tekst'`, `h` = teksthøyde i mm i modellen (standard 250), `ang` grader (0).
- `updateText {`**`id`**`, x, y, s, h, ang}` → null.
- `addDim {`**`kind`**`:'lin'|'ang', `**`p1`**`, `**`p2`**`, c, mode, off, r, lvl}` → id `m…` (mål i planen). `mode`: `'a'` langs punktene (standard), `'h'` vannrett, `'v'` loddrett. `off` = avstand til mållinjen (standard 500): mode h: positiv mot nord, mode v: positiv mot vest, mode a: positiv til venstre for p1→p2. Vinkelmål: `c` er toppunktet, `r` buens radius. Et punkt kan festes: `{x, y, ref:{w, e}}` (endepunkt), `{wp, i}` (hjørne i veggomrisset), `{o, j, side}` (karmkant) eller `{wm}` (midtpunktet av veggen).
- `updateDim {`**`id`**`, off, mode, r}` → null. `setDimValue {`**`id`**`, `**`value`**`}` → null: gjør målet styrende, geometrien flyttes (mm, eller grader for vinkelmål).
- `addFurn {type, shape, x, y, ang, w, d, h, dia, pts, z, name, label, color, wall, inntil, offset, side, lvl}` → id `f…`. Typene og målene: `DNTTegn.furniture()`. Med `ang:0` går bredden langs x og baksiden (mot veggen) mot nord. `type` fra biblioteket, eller `egen` (eget møbel, standard når `shape` eller `pts` er gitt) med `shape` `'rect'` (standard 1000 × 600 × 750), `'oval'` (`dia` for rund, eller `w` × `d`) eller `'poly'` (fri form, `pts` = hjørnene i planen, minst 3, krysser ikke seg selv). `z` = høyde over gulvet (overskap, hylle, standard 0), i 3D, fasader og IFC. `name` (høyst 80 tegn, tomt = typenavnet) står i planen og på arket når `label` er på (standard på for eget møbel, av for biblioteket). `color` `#rrggbb` i 3D. Uten `wall` og `inntil` kreves `x` og `y`.
- Inntil vegg: `wall` (id) eller `inntil:true` (nærmeste vegg i etasjen fra `x`, `y`) legger baksiden mot veggflaten og regner ut `x`, `y` og `ang`. `offset` = mm fra veggens `a` til midten av møbelet (som for åpninger, standard: der `x`, `y` er, ellers midt på veggen). `side` 1 = venstre side sett fra a mot b (innsiden av en yttervegg tegnet mot klokka), -1 = høyre (standard: siden punktet ligger på, ellers der det er et rom). `offset` og `side` uten `wall` eller `inntil` gir feil. Møbelet følger ikke veggen etterpå.
- `updateFurn {`**`id`**`, type, shape, x, y, ang, w, d, h, dia, pts, z, name, label, color, wall, inntil, offset, side}` → null. Ny `w` eller `d` skalerer hjørnene i en fri form. Står baksiden inntil en vegg, beholdes den der når bare `d` endres (uten `x`, `y` og `ang`), ellers står midtpunktet. `shape:'poly'` gjør omrisset om til hjørner, tilbake til `rect` eller `oval` bruker boksen. `type` fra biblioteket tar bort formen og gir bibliotekets mål. Tomt `name`, `label:''` og `z:0` tas bort. Hjørnene på eget rektangel og fri form: `editShape {id, op, i, to, d}` (som dekker, indeksene i `DNTTegn.furn(id).pts`). På et rektangel endrer `move` bredde og dybde (det motsatte hjørnet står i ro), `edge` flytter en kant (fortsatt rektangel, også dreid), og `add` gjør det til fri form.
- `DNTTegn.furn(id)` → `{id, type, name, shape, x, y, ang, w, d, h, z, label, color, lvl, pts (omrisset i planen), hjorner (har grep), wall: {id, offset, side} | null}`. Inventar på fasadene: `setSheet {furnSec: 1}` (standard av). Snittet viser aldri møbler.
- Eksempler: `{"cmd":"addFurn","args":{"type":"koye2","wall":"$1","offset":1200}}` (køye med baksiden mot veggen fra steg 1, 1200 mm fra a), `{"cmd":"addFurn","args":{"type":"skap","inntil":true,"x":7500,"y":4500,"z":1400,"name":"Overskap"}}`, `{"cmd":"addFurn","args":{"shape":"oval","dia":900,"x":3000,"y":2500,"name":"Rundt bord","color":"#8a6d4b"}}`, `{"cmd":"addFurn","args":{"pts":[{"x":5000,"y":1000},{"x":7000,"y":1000},{"x":7000,"y":2000},{"x":6000,"y":3000}],"name":"Hjørnesofa","h":850}}`.
- `addPost {`**`x`**`, `**`y`**`, kind, w, d, dia, z0, z1, ang, round, sq, lvl}` → id `p…`. `kind`: `'post'` (stolpe, standard) eller `'pipe'`. Standard `w`/`d` 98, `dia` 150 (pipe), `z0` 0, `z1` 2400 (underkant og overkant over etasjens gulv), `round:false`. `updatePost {`**`id`**`, …}` → null.

### Sletting og prosjekt
- `delete {`**`id`**`}` eller `delete {`**`ids`**`:[…]}` → null. En vegg tar med åpningene på den. Taket over blir stående: slett eller endre det også.
- `setName {`**`name`**`}` → null. Navnet står i tegningshodet på arket og er standard filnavn. `dnt_tegn_lagre` setter navnet fra filnavnet når tegningen heter «Nytt prosjekt». `setSite {ground, autoRooms, stairRule}` → null: `ground` mm i forhold til gulvet i 1. etasje (standard −600), `autoRooms` (standard true), `stairRule` (regelprofil for trappene, standard `generell`).

### Tegningsarket
- `setSheet {owner, addr, gnr, kommune, drawn, date, rev, nr, format, scale, kote, pattern, autoDims, userDims, furnSec, cut, vp}` → null. `furnSec:1` viser inventaret på fasadene (standard av, snittet viser aldri møbler). `pattern` gjelder bare fasadene, snittet har ikke kledningsmønster. Standard: `owner:'DNT Oslo og Omegn'`, `format:'A3'` (A3, A2, A1), `scale:100` (20, 50, 100, 200, 500), `kote:''` (meter over havet for gulvet, komma godtas), `pattern:'full'` (full, corner, off), `autoDims:true`, `userDims:false`, `cut:{dir:'across'|'along', pos:mm fra ytterveggen eller '', flip}`, `vp:{<visning>:{scale, x, y, s}}` (fast plass i mm på ark nr. s, `x:''` = automatisk, `vp:null` alt tilbake). Tom `date` gir dagens dato.
- `addAnnot {`**`view`**`, kind, p, q, a, b, off, s, h, mode}` → id `a…` (påtegning på arket).

| arg | merknad |
|---|---|
| view | `plan`, `plan-<etasje-id>`, `snitt`, `fasade-<retning>` (f.eks. `fasade-sør`, kan bli `fasade-sørøst` på et dreid hus). Hent dem fra `DNTTegn.sheets()[i].place[].view` |
| kind | `'text'` (standard), `'note'` (merknad med pil) eller `'dim'` (mål) |
| p | text: tekstens plass. note: pilspissen |
| q | note: tekstens plass |
| a, b | dim: målepunktene (ikke p1 og p2) |
| off | dim: avstand til mållinjen (standard 800). h: positiv opp, v: positiv mot venstre, a: positiv over |
| s | teksten (standard `'Tekst'`) |
| h | tekststørrelse i mm på papiret (standard 2,5) |
| mode | dim: `'a'` (standard), `'h'` eller `'v'` |

  Koordinatene er i visningens modellmål: plan = x og y. Snitt og fasade = vannrett posisjon og høyde over gulvet i 1. etasje (fasade mot sør: x = modell-x, mot nord: −x, mot øst: y, mot vest: −y).
- `updateAnnot {`**`id`**`, p, q, a, b, s, h, off, mode}` → null. `addMaterialNotes {}` → antall merknader (tall): kledning og tekking på fasadene, erstatter de forrige.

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
