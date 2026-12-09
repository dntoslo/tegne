# Plan: trapper og utsparinger i dekker

**Merknad 9. desember 2026:** three.js og polygon-clipping er nå bakt inn i index.html (trinn B i `docs/plan-forenkling.md`), og programmet virker uten nett. Det som står her om drift og tester uten polygon-clipping eller CDN, og varsler om det, er avløst og skal ikke bygges inn igjen.

**Status 8. desember 2026:** fase 1 (utsparing) og fase 2 (rett trapp) er laget i `src/0298_stair.js` (ikke `0296_stair.js`, det navnet var tatt av grepene), med test i `tests/test_trapp.py` og `tests/test_utsparing.py`. Avvik fra planen og valg underveis står i `docs/arbeidsko.md` under «Avgjørelser tatt underveis». Fase 3 og 4 (trapp med repos 90° og 180°, bratt trapp og stige til hems, utvendig trapp med plattform) er laget samme dag som typer (`kind`) på trappen, med test i `tests/test_trapp_typer.py`. Fase 5 (svingt trapp) og rekkverk gjenstår, se `docs/known-bugs.md`.

Utkast 3. desember 2026, hurtigtastene oppdatert 4. desember 2026 etter hurtigtastrevisjonen. Dette er en plan for implementeringen, ikke kode. Planen bygger på `src/` slik koden ser ut etter at flere etasjer og dekker kom på plass (se CLAUDE.md). TEK17-tallene er hentet fra DiBKs utskrift av § 12-14 (se Kilder). Tall som må sjekkes mot gjeldende versjon før bruk, er merket **må kontrolleres**.

## 1. Mål og avgrensning

- **Utsparing (hull) i dekker:** trappeåpning, pipegjennomføring, loftsluke og fritt hull. Hullet skal vises i plan, dekkevisning, 3D, snitt og IFC.
- **Trapper mellom etasjer:** rett trapp først, deretter trapp med repos (90° og 180°). Senere kommer svingt trapp med vinkeltrinn og utvendig trapp fra terreng.
- **Trappen lager sin egen utsparing** i dekket over og holder den oppdatert. Lengden på hullet regnes ut fra kravet til fri høyde.
- **Kontroll mot TEK17 § 12-14.** Det skal gå tydelig fram hva som er oppfylt, hva som ikke er det, og hvilke tall som ikke er kontrollert.
- **Mus, tastatur og API:** alt skal kunne gjøres med mus og tastatur og gjennom kommando-API-et (`DNTTegn.run`). Alle endringer går gjennom `CMD`, slik at angre, logg og rom virker.

Utenfor planen: statisk dimensjonering (vekslinger, vanger), brannkrav til gjennomføringer, heis og sjakter.

## 2. Hva som finnes fra før og kan gjenbrukes

| Sted | Hva | Betydning |
|---|---|---|
| `0295_slab.js` `slabSolids(s)` | Gir allerede `{outer, holes:[], z0, z1}`. | Utsparinger legges inn som `holes`, i samme format som ringmuren i `foundSolids`. |
| `08_sheet.js` `sceneFaces` | Prismeløkka for fundament og dekker lager sideflater også for `holes`. | Snitt og fasader får kantene i hullet uten ny kode. |
| `029_clad.js` `scanRings` | Partall/oddetall over flere ringer. | `joistLines` avbryter bjelkene i hullet bare ved å sende med hullringene. |
| `07_io.js` `toIFC`, vegger | `IfcOpeningElement` + `IfcRelVoidsElement` for dører og vinduer. | Samme mønster brukes for hull i `IfcSlab`. |
| `02_core.js` `prepGroup` | Flytter og roterer objekter med `x, y, ang` (stolper, tekst, møbler). | Trapp og rektangulære utsparinger kan bruke samme gren. |
| `LISTS`, `KNAME`, `findEl`, `delElement` | Generisk valg, sletting og logg. | Nye lister får valg, sletting og angre nesten gratis. |
| `furnPolys`, brukt både i `03_plan.js` og `08_sheet.js` | Én geometrifunksjon og to tegnere. | Samme oppskrift brukes for trappens plansymbol. |
| `04_tools.js` `VIEW_OF`, `data-in`, `syncPal` | Hvert verktøy hører til en hovedvisning. | Utsparing legges i Dekker-visningen, trapp i Plan. |

Disse små tingene må rettes på veien:

- **`build3D`** bruker bare `o.outer` for dekker. Hullene må legges til slik fundamentløkka gjør (`sh.holes.push`).
- **`drawSlabSolid`** fyller med `ctx.fill()` (nonzero). Bruk `fill('evenodd')` som for fundamentet, ellers blir hullet fylt.
- **`hitSlab`** sjekker bare `outer`. Et klikk i hullet skal treffe utsparingen, ikke dekket.
- **`joistSection`** finner bare skjæringer med `slabOutline`. Den må bruke alle ringene fra `slabSolids`, ellers tegnes bjelker over hullet i snittet.
- **`toIFC`** skriver bare ytterkonturen for dekker. Hullene legges til som åpningselementer (avsnitt 8).

## 3. Datamodell

Mål er i mm og vinkler i grader, som for stolper, tekst og møbler. Høyder på elementene er fra etasjens gulv, som før.

### 3.1 Utsparing i dekke: `M.slabOpenings`

Utsparingene ligger i en egen liste, ikke som et felt inne i dekket. Grunnene:

- Utsparingen kan velges, flyttes og slettes som andre objekter (via `LISTS`).
- Den overlever at dekket slettes og lages på nytt, for eksempel ved `addLevel`.
- Den kan skjære flere dekker i samme etasje.
- Trapp og pipe kan peke på den uten å kjenne dekkets id.

`LISTS.sopen='slabOpenings'`, `KNAME.sopen='utsparing'`, id lages med `uid('u')`.

| Felt | Verdi | Standard | Forklaring |
|---|---|---|---|
| `id` | `u…` | | |
| `lvl` | etasje-id | etasjen som vises | Etasjen der gulvdekket har hullet (samme `lvl` som dekket). |
| `shape` | `rect`, `poly` | `rect` | |
| `x`, `y` | mm | | Senter (rect). |
| `w`, `d` | mm | 600 × 600 | Bredde langs `ang`, dybde på tvers. |
| `ang` | grader | 0 | |
| `pts` | `[{x,y}]` | | Frihånd, minst 3 punkter (poly). |
| `stair` | trapp-id eller tom | | Geometrien regnes fra trappen, og `x, y, w, d, ang` brukes ikke. |
| `post` | stolpe/pipe-id eller tom | | Hull rundt pipa som følger pipa. |
| `clear` | mm | trapp 20, pipe 50 (**må kontrolleres** mot monteringsanvisningen for pipa) | Klaring mellom trapp eller pipe og dekkekanten. |
| `purpose` | `trapp`, `pipe`, `luke`, `annet` | etter type | Vises i panelet og som `Purpose` i IFC. |
| `slab` | dekke-id eller tom | tom | Tom betyr alle dekker i etasjen som hullet overlapper. |

Nye funksjoner (bare deklarasjoner, i `0295_slab.js`):

- **`openingRing(op)`** gir ringen i plan, mot klokka:
  - rect fra `x, y, w, d, ang`
  - poly fra `pts`
  - `stair` fra `stairHole(st)` (se 3.4)
  - `post` fra pipas mål pluss `clear`
- **`slabHoles(s)`** gir ringene til utsparingene i `s.lvl` som overlapper dekket. Ringene har motsatt omløpsretning, som `insetRing(...).reverse()` i ringmuren.
- **`slabSolids(s)`** gir `holes: slabHoles(s)`.

Hull som går ut over dekkekanten:

- Når polygon-clipping er lastet, brukes `difference`.
- Uten polygon-clipping (nettleserpanelet i Claude-appen laster ikke CDN) tas bare hull som ligger helt inne i omrisset med. Panelet varsler da «Utsparingen går utenfor dekket». Se risiko R3.

### 3.2 Trapp: `M.stairs`

`LISTS.stair='stairs'`, `KNAME.stair='trapp'`, id lages med `uid('tr')`.

Ny fil `src/0296_stair.js` inneholder `STAIR_KINDS`, `STAIR_DEF`, `STAIR_RULES` og geometrifunksjonene. `build.py` sorterer filnavnet etter `0295_slab.js` og før `029_clad.js` og `02_core.js`. Dermed finnes konstantene når `migrate()` kjøres ved oppstart.

`STAIR_KINDS={straight:'Rett trapp', L:'Trapp med repos, 90°', U:'Trapp med repos, 180°'}`. Senere kommer `winder:'Kvartsvingt trapp'`.

| Felt | Verdi | Standard | Forklaring |
|---|---|---|---|
| `id` | `tr…` | | |
| `kind` | `straight`, `L`, `U` | `straight` | |
| `lvl` | etasje-id | etasjen som vises | Etasjen trappen **starter** i. Trappen hører til denne etasjen (valg, Ctrl+A, IFC-etasje). |
| `to` | etasje-id | etasjen over `lvl` | Etasjen trappen kommer opp i. Kan være lik `lvl` for utvendig trapp fra terreng. |
| `z0` | mm eller `terreng` | 0 | Trappens fot over gulvet i `lvl`. `terreng` betyr `M.site.ground`. |
| `z1` | mm | 0 | Toppen over gulvet i `to`, normalt dekkets overkant (0). |
| `x`, `y` | mm | | Midt på første opptrinn (trappens fot), som senterlinjen for vegger. |
| `ang` | grader | | Retningen man går **opp** i første løp. |
| `w` | mm | 900 | Bredden på trappeløpet. |
| `n` | `auto` eller heltall | `auto` | Antall opptrinn. |
| `rt` | mm | 180 | Ønsket opptrinn når `n` er `auto`. Dette er en programinnstilling, ikke et TEK-tall. |
| `going` | `auto` eller mm | `auto` | Inntrinn. `auto` gir 620 - 2 × opptrinn, avrundet til 5 mm og aldri under minstekravet i regelprofilen. |
| `nose` | mm | 0 | Utspring (trinnforkanten stikker ut over opptrinnet under). |
| `waist` | mm | 200 | Trappeløpets tykkelse målt loddrett (vange eller plate). Brukes bare til tegning og 3D. |
| `open` | 0/1 | 0 | Åpne opptrinn (fase 4). |
| `turn` | `L`, `R` | `L` | Svingretning for `L` og `U`. Venstre er mot klokka. |
| `n1` | `auto` eller heltall | `auto` | Opptrinn i første løp, inkludert opptrinnet opp til reposet. |
| `land` | `auto` eller mm | `auto` | Reposdybde. `auto` er lik `w`. |
| `lw` | `auto` eller mm | `auto` | L: reposets bredde på tvers av første løp (laget 8. desember 2026, så S kan snu trappen med samme fotavtrykk). `auto` er lik `w`, det som er bredere ligger på svingsiden. Utvendig trapp: plattformens bredde. |
| `gap` | mm | 100 | Avstanden mellom løpene i `U` (trappeøye). |
| `rail` | `both`, `L`, `R`, `none` | `both` | Sidene som har håndløper og rekkverk. |
| `rule` | nøkkel i `STAIR_RULES` | se spørsmål 2 | Regelprofil for kontrollen. |
| `hole` | 0/1 | 1 | Lag utsparingen i dekket over og hold den oppdatert. |
| `clear` | mm | 20 | Klaring mellom trappens sider og dekkekanten. |
| `label` | tekst | tom | Tom gir «OPP» og «NED». Ellers egen tekst, for eksempel «OPP TIL HEMS». Kan endres med dobbeltklikk. |

Alle `auto`-felt regnes ut på nytt hver gang, slik tak følger veggene. Endres etasjehøyden, får trappen nytt antall trinn og ny utsparing uten at noe må lagres på nytt.

### 3.3 Avledede størrelser: `stairGeom(st)`

Én funksjon brukes av plan, 3D, snitt, IFC og kontrollen, slik `slabSolids` og `foundSolids` gjør i dag.

Høyde, opptrinn og inntrinn:

- `H` = (gulv i `to` + `z1`) - (gulv i `lvl` + `z0`), der gulv er `LVL(id).z`.
- `n` er oppgitt verdi, ellers `max(2, round(H / rt))`.
- Opptrinnet `R = H / n`. Opptrinnene er alltid like store (TEK17 § 12-14 (1) c).
- Inntrinnet `G` er oppgitt verdi, ellers `round5(620 - 2R)`. Det begrenses nedover av profilens minste inntrinn.

Trappetyper:

- **Rett trapp:** `n - 1` inntrinn og løpslengde `Ls = (n - 1) × G`. Øverste «trinn» er gulvet i etasjen over.
- **`L`:**
  - Første løp har `n1` opptrinn og `n1 - 1` inntrinn.
  - Reposet er `land × lw` (standard `w × w`) i høyden `n1 × R`.
  - Andre løp har `n - n1` opptrinn og `n - n1 - 1` inntrinn og er dreid ±90°.
  - `n1 auto` er `round(n / 2)`.
- **`U`:** som `L`, men andre løp er dreid 180° og forskjøvet `w + gap` sideveis. Reposet er `land × (2w + gap)`.

Funksjonen returnerer `{H, n, R, G, flights:[{o, d, n, w, z0, steps}], landing, outline, walk (ganglinje), cut (hvor plansnittet går), headroom}`.

Lokale koordinater for et løp: `s` går langs løpet (0 ved første opptrinn), `u` går på tvers (0 i midten) og `z` går opp. Trinnforkantlinjen går gjennom alle trinnforkantene. For et løp som starter i `z0` er den `zn(s) = z0 + R + s × R / G`.

### 3.4 Kobling mellom trapp og utsparing

`addStair` med `hole:1` lager i samme kommando en utsparing `{lvl: st.to, stair: st.id, purpose:'trapp'}`, slik at alt er ett angresteg. Utsparingen har ingen egen geometri. `openingRing` spør `stairHole(st)`.

Størrelsen på utsparingen for en rett trapp:

- **På tvers:** `w + 2 × clear`.
- **Langs løpet:** fra `s_k` til `Ls`. Toppen (`Ls`) er dekkekanten som trappen henges på.

Slik regnes `s_k`:

1. `U` er undersiden av dekket over, målt fra trappens fot: `U = H - z1 - t`, der `t` er tykkelsen på dekket i `to` (den største hvis det er flere dekker).
2. `hr` er kravet til fri høyde i regelprofilen.
3. Fri høyde over trinnforkantlinjen skal være `U - zn(s) ≥ hr`. Det gir `s_k = (U - hr - R) × G / R`.
4. Er `s_k < 0`, må hullet gå over hele løpet (`s_k = 0`).
5. Er `U < hr`, er rommet under for lavt uansett, og kontrollen melder avvik.

Målemetoden (loddrett fra linjen gjennom trinnforkantene) er vanlig praksis, men **må kontrolleres**.

Regneeksempler med programmets standard (`rt` 180, `G` avrundet til 5 mm):

| Etasjehøyde H | Dekke t | Underside U | n × R | G | 2R+G | Løp Ls | Hull ved fri høyde 2,0 m | Hull ved 2,1 m |
|---|---|---|---|---|---|---|---|---|
| 2350 (vegg 2100 + dekke 250, som `addLevel` lager i dag) | 250 | 2100 | 13 × 180,8 | 260 | 621,5 | 3120 | hele løpet, 3120 | hele løpet, 3120 |
| 2650 (romhøyde 2400) | 250 | 2400 | 15 × 176,7 | 265 | 618,3 | 3710 | 3375 | 3525 |

Den første linjen er viktig for hyttene. Med 2,1 m romhøyde i 1. etasje må hullet dekke hele trappeløpet. Med krav om 2,1 m fri høyde er det heller ingen margin foran trappefoten, fordi `U` er lik `hr`. Programmet skal si dette tydelig i stedet for å lage et for kort hull.

For `L` og `U` lager `stairHole` hullet som en mangekant av rektangler. Rektanglene dekker de delene av løpene og reposet der fri høyde ellers ikke holder:

- For `L` blir hullet en L-form.
- For `U` blir det et rektangel over begge løpene og reposet, avkortet i første løp etter `s_k`.

Hullet lages analytisk i trappens lokale koordinater, så det virker uten polygon-clipping.

### 3.5 Hvilken etasje trappen hører til

- Trappen hører til `lvl`, altså etasjen den starter i. Den velges og flyttes der, Ctrl+A tar den med der, og i IFC ligger den i den etasjen.
- Trappen tegnes også i `to` med «NED». Der kan den velges ved klikk, men ikke med Ctrl+A eller vindusvalg.
- Utsparingen hører til `to`, fordi det er gulvdekket i `to` den går gjennom. Dekker har overkant i sin etasje og tykkelse nedover.
- Trapp fra etasje 1 til 3 uten stopp i etasje 2 støttes ikke i første omgang. `to` må være etasjen rett over, eller lik `lvl`.

### 3.6 migrate()

- `LISTS` får `stair` og `sopen`. Dagens løkke lager da tomme lister i gamle filer.
- Løkka som gir alt uten etasje verdien `l0`, får `stairs` og `slabOpenings` i tillegg.
- **Trapper:**
  - `M.stairs = M.stairs.filter(s => STAIR_KINDS[s.kind]).map(s => Object.assign({}, STAIR_DEF, s))`.
  - Tall gjøres om med `+`.
  - En `to` som ikke finnes, settes til etasjen over, eller til `lvl` hvis det ikke finnes noen etasje over.
- **Utsparinger:** fjern dem som peker på en trapp eller pipe som ikke finnes, og rect/poly uten gyldige mål.
- **Skjema:** kan bli stående som `dnt-tegn/0.2`, fordi det bare kommer nye lister og ingen felt endrer betydning. En eldre versjon av programmet lar ukjente lister ligge i modellen og lagrer dem tilbake, fordi `migrate` ikke sletter dem. Den viser dem bare ikke.

### 3.7 Sletting, flytting og etasjer

- **`delElement`:** sletter du en trapp, slettes også utsparinger med `stair === id`. Sletter du en pipe, slettes utsparinger med `post === id`.
- **`deleteLevel`:** sletter trapper der `lvl` eller `to` er etasjen, og utsparinger der `lvl` er etasjen.
- **`updateLevel` (ny høyde):** ingenting trenger å gjøres, fordi trappen og hullet regnes ut på nytt. Med fast `n` endres opptrinnet, og kontrollen varsler.
- **Sletting av et dekke** lar utsparingene ligge, fordi de hører til etasjen. De dukker opp igjen i et nytt dekke.
- **`prepGroup`:**
  - Trapper og rect-utsparinger legges i samme gren som stolper og møbler (`x, y, ang`, `rot:true`).
  - Poly-utsparinger flyttes som frihåndsfundament, ved at punktene flyttes.
  - Koblede utsparinger følger av seg selv.
- **Ctrl+A og vindusvalg** i planen tar med trapper og frie utsparinger i etasjen, slik at hele bygget kan flyttes med M.
- **`fit()`** tar med trappene.

## 4. Kommando-API

Navnene følger samme stil som de andre kommandoene (`addX`/`updateX`). Feilmeldinger skrives på bokmål via `need()`.

**`addSlabOpening {lvl, shape:'rect'|'poly', x, y, w, d, ang, pts, post, clear, purpose, slab}`** gir id.

- Med `post` regnes hullet rundt pipa.
- Feil: «Utsparingen trenger bredde og dybde over 0», «Fant ikke pipe …».
- Advarsel, ikke feil: «Etasjen har ikke noe dekke». Hullet lagres og vises når dekket kommer.

**`updateSlabOpening {id, …samme felt}`**. Gir du `x, y, w, d` til en koblet utsparing, løsner den og blir fri, slik et fundament som flyttes alene gjør.

**`addStair {kind, lvl, to, x, y, ang, w, n, rt, going, nose, waist, turn, n1, land, gap, rail, rule, hole, clear, z0, z1, label, just}`** gir id.

- `just` (`C`, `L`, `R`) gjør om et punkt på venstre eller høyre kant til senter, som klikklinjen for vegger. Feltet lagres ikke.
- Med `hole:1` lages utsparingen i samme kommando.

**`updateStair {id, …samme felt, flip, turnAround}`**.

- `flip` bytter svingretning.
- `turnAround` snur trappen, slik at fot og topp bytter plass med samme fotavtrykk.

**`delete`** virker som før.

Nye hjelpere i `window.DNTTegn`, som `slab(id)` og `foundation(id)`:

- **`stair(id)`** gir `{H, n, R, G, sum2RG, run, flights, headroomMin, holeId, hole:{w,d,area}, checks:[{key, ok, level, msg, value, limit, src}]}`.
- **`slabOpening(id)`** gir `{area, slabs:[id], ring}`.
- **`stairRules()`** gir regelprofilene, slik at Claude kan vise hvilke tall som brukes.

Eksempel som Claude kan kjøre:

```js
DNTTegn.run('addStair',{x:1200,y:600,ang:90,w:900,lvl:'L1',to:'L2',rule:'boenhet'})
DNTTegn.run('addSlabOpening',{post:'p_pipe1',clear:50,purpose:'pipe'})
```

Når fase 1 og 2 er ferdige, får CLAUDE.md de nye kommandoene i lista og et avsnitt om `0296_stair.js`. (Laget som `src/0298_stair.js`. Avsnittet står nå i `docs/arkitektur/trapper.md`.)

## 5. Plansymbol

Én funksjon `stairPlan(st, lv)` i `0296_stair.js` gir strekene for etasjen `lv`:

- strekene som `[{pts, kind}]`, der `kind` er `synlig`, `skjult`, `knekk` eller `gang`
- pilspiss og tekst i tillegg

Både `03_plan.js` (lerretet) og `viewPlan` i `08_sheet.js` tegner fra denne funksjonen, slik `furnPolys` brukes i dag.

Plansnittet ligger i `PLAN_CUT = 1000` mm over etasjens gulv. Det er en konstant som kan bli en innstilling i `M.sheet` (spørsmål 4).

**I etasjen trappen starter i (`lvl`):**

- Løpets sidekanter og opptrinnslinjene er heltrukne opp til snittet. Snittet går der trinnforkantlinjen passerer `PLAN_CUT`.
- En knekklinje (skrå strek over løpet, ca. 60°) viser hvor trappen er skåret.
- Trinn over snittet er stiplet (lag SKJULT) eller utelatt (spørsmål 5).
- Ganglinjen går midt i løpet. Den har en liten sirkel ved første opptrinn, pil i gangretningen og teksten «OPP» ved foten. For `L` og `U` knekker ganglinjen gjennom midten av reposet.
- Kanten av utsparingen i dekket over er tynt stiplet (overliggende kant).

**I etasjen trappen kommer opp i (`to`):**

- Kanten av utsparingen er heltrukket, fordi dekkekanten ligger under plansnittet og er synlig.
- Trinnene som ses gjennom hullet, er tynt heltrukne. Trinn under dekket tegnes ikke.
- Ganglinjen har pil ned trappen og teksten «NED» ved toppen. Alternativet er at pilen alltid peker oppover (spørsmål 3).
- Rekkverk langs de frie kantene av hullet tegnes som dobbel tynn strek (fase 3).

**Utsparing uten trapp:**

- I sin egen etasje: omrisset er heltrukket med diagonalkryss (tynne streker). For pipegjennomføring tegnes pipa som i dag, og klaringen som et tynt omriss.
- I etasjen under: omrisset er stiplet (dekke over). Dette kan slås av.

Linjetyper og lag på arket (`LW` og `DXF_LAYERS` finnes fra før):

- Løpets kanter: `LW.vis`, lag SYNLIG.
- Trinn: `LW.thin`, SYNLIG.
- Trinn over snittet: `LW.thin`, SKJULT med `dash`.
- Knekklinje, ganglinje og pil: SYMBOL.
- «OPP» og «NED»: TEKST, med høyde 2 mm på papiret.
- Valgfri tekst ved trappen, for eksempel «13 opptr. 181/260» (spørsmål 11).

På lerretet brukes de samme strekene:

- Trappen er rød når den er valgt, og grå i dekkevisningen og takvisningen.
- Den tegnes etter `drawSlabs` og før `drawFurn` og `drawWalls`, slik at veggene dekker kanten der trappen står inntil.

Den grå skissen av etasjen under (`drawGhost`) trenger ikke trappen, fordi trappen allerede tegnes med «NED».

## 6. 3D

`stairSolids(st)` gir løp og repos som prismer. Den er felles kilde for 3D, snitt og IFC.

- **Løp (lukket trapp):** sideprofilen i `(s, z)` ekstruderes over bredden `u = -w/2 … w/2`. Profilen har:
  - sagtann for trinnene
  - underside parallell med trinnforkantlinjen, `waist` lenger ned
  - loddrett avslutning ved foten og mot dekkekanten
- **Repos:** `{outer, holes:[], z0, z1}` med `z1 = n1 × R` og tykkelse `waist`.
- **Åpen trapp (fase 4):** trinnplater som bokser (40 mm) og to vanger som skrå prismer (48 mm).

I `build3D`:

- Profilen blir en `ExtrudeGeometry`, plassert med `placeBasis` (X langs løpet, Y opp, Z på tvers), slik veggene og taket gjør.
- Kantlinjene lages med `EdgesGeometry`. Profilen har ingen hull, så det gir rene trinnkanter i fasadevisningene.
- `userData.id` er trappens id, så et klikk i 3D velger trappen.
- Dekker får hull slik fundamentet har.
- Rekkverk tegnes som tynne bokser (fase 3).

## 7. Snitt og fasader

- **`sceneFaces`:** legg til `prism(f.ring, -w/2, w/2, map, {id: st.id, grp:'stair', solid:true})` for hvert løp, og legg reposet i prismeløkka med `grp:'stair'`. Hull i dekker kommer automatisk, fordi `slabSolids` gir `holes`.
- **`viewSection`:** legg `stair` inn i lista over grupper som fylles (`POCHE`). Trappetrinn bak snittplanet tegnes av `hlr` som synlige kanter.
- **`joistSection`:** regn skjæringer med alle ringene i dekket, slik at bjelkesonen og de skårne bjelkene stopper ved hullet.
- **Snitt gjennom trappen:** byggesøknader har ofte snittet gjennom trappen. En ny knapp i arkpanelet, «Legg snittet gjennom trappen», setter `cut.dir` og `cut.pos` fra trappens midtlinje (fase 2).
- **Fasader:** innvendige trapper skjules av veggene i `hlr`. Utvendige trapper (fase 4) vises.
- **Tid:** `hlr` er kvadratisk i antall kanter og flater. Et løp med 13 opptrinn gir rundt 30 flater. Tiden måles i testen (se R5).

## 8. IFC4

Attributtrekkefølge, enumverdier og navn på Pset er kontrollert mot IFC4-skjemaet i IfcOpenShell 0.9.0.

**Trappen:**

- `IfcStair(GlobalId, OwnerHistory, Name, Description, ObjectType, ObjectPlacement, Representation, Tag, PredefinedType)`.
  - `PredefinedType` er `STRAIGHT_RUN_STAIR` (rett), `QUARTER_TURN_STAIR` (`L` med repos), `HALF_TURN_STAIR` (`U` med repos) og senere `QUARTER_WINDING_STAIR`.
  - Trappen har ingen egen geometri (`$`). Delene har geometrien.
- `IfcStairFlight(…, Tag, NumberOfRisers, NumberOfTreads, RiserHeight, TreadLength, PredefinedType)` med `STRAIGHT`, ett per løp.
- Repos er `IfcSlab` med `.LANDING.`.
- Rekkverk (fase 3) er `IfcRailing` med `.HANDRAIL.` eller `.GUARDRAIL.`.

**Relasjoner:**

- `IfcRelAggregates(trapp, (løp, repos, rekkverk langs trappen))`.
- Bare `IfcStair` står i `IfcRelContainedInSpatialStructure` (etasjen `lvl`). Delene skal ikke stå der i tillegg.
- Rekkverk rundt hullet hører til etasjen `to`.

**Plassering av et løp:**

- Lokal X er løpets retning.
- Lokal Z (`Axis`) er vannrett mot høyre når man går opp: `(d.y, -d.x, 0)`. Da blir lokal Y loddrett opp.
- Origo ligger på venstre kant ved første opptrinn.
- Profilen `(s, z)` blir `IfcArbitraryClosedProfileDef` og ekstruderes `w` langs lokal Z.

Dette er samme oppbygging som taket har i dag (`place(RS.pl, …, ax, rf)`), og som veggene i 3D. Høydene er relative til etasjen, som for veggene.

**Egenskaper:**

- `Pset_StairCommon` på trappen:
  - `NumberOfRiser` (entall i Pset, men `NumberOfRisers` i attributtet), `NumberOfTreads`, `RiserHeight`, `TreadLength`
  - `NosingLength`, bare når verdien er større enn 0
  - `RequiredHeadroom`, `IsExternal`
- `Pset_StairFlightCommon` på løpene: `NumberOfRiser`, `NumberOfTreads`, `RiserHeight`, `TreadLength` og `Headroom` (beregnet minste fri høyde).
- Egen `DNT_Trapp` med regelprofil, 2R+G og resultatet av kontrollen som tekst.

**Utsparinger:**

- For hvert dekke og hver utsparing som skjærer det, lages `IfcOpeningElement(…, .OPENING.)` og `IfcRelVoidsElement(dekke, åpning)`. Dette er samme mønster som for dører og vinduer i veggene.
  - Åpningen plasseres relativt til dekkets plassering.
  - Kroppen er den ekstruderte ringen med dybde `t + 20`, og den starter 10 mm under dekket.
- Åpningene står ikke i `IfcRelContainedInSpatialStructure`.
- `Pset_OpeningElementCommon.Purpose` er «Trappeåpning», «Pipegjennomføring», «Loftsluke» eller «Utsparing».
- Dekkets kropp beholder hele omrisset, og leseren trekker fra hullet.
  - Alternativet er `IfcArbitraryProfileDefWithVoids` i selve dekket, som for ringmuren. Det gir ikke rådgiverne et eget åpningsobjekt.
  - Velg derfor åpningselement (se R6).
- Dagens test «alle produkter har geometri» hopper over produkter uten `Representation`, så `IfcStair` uten egen kropp består. Løpene, reposet og åpningene må ha geometri.

## 9. Verktøy og brukergrensesnitt

### 9.1 Hvor verktøyene ligger

- **Trapp i Plan-visningen:** ny knapp `data-t="stair" data-in="plan"` etter Inventar, med `<kbd>E</kbd>` (forslag, se 9.2). Trappen er et planelement som møbler og dører, og den tegnes der man ser veggene.
- **Utsparing i Dekker-visningen:** nytt verktøy `data-t="sopen" data-in="slab"`, med `VIEW_OF.sopen='slab'` og `<kbd>H</kbd>` (forslag, se 9.2).
  - Frihånd-knappen (`data-free`) gjelder også her.
  - Klikk på en pipe med verktøyet lager en pipegjennomføring.
- **Trappetyper som underknapper:** `data-k="stair:straight"`, `stair:L` og `stair:U`. De vises bare når Trapp er aktivt (ny `data-when="stair"` i `syncPal`), slik at Plan-paletten ikke blir lengre i vanlig bruk.

### 9.2 Hurtigtaster

Etter hurtigtastrevisjonen (4. desember 2026) er disse bokstavene tatt: A (tegningsark), B, D, F, G, I, K (3D og fasader), L, M, N, O, P, Q, R, S (side eller måte), T, U (under det største bygget), V (plan), W og X. Tab bytter type, S bytter side eller måte, Q dreier, piltastene låser retning. Ledige: C, E, H, J, Y, Z.

Forslag (spørsmål 1):

- **E = Trapp** (som i etasjetrapp, siden T er Mål). Fra Dekker- eller Takvisningen går E til Plan med Trapp aktivt, slik G og B bytter visning.
- **H = Utsparing** (hull). Bytter til Dekker-visningen.
- **Tab** bytter trappetype (Rett, L, U), både for neste trapp og for en trapp som er valgt, slik Tab bytter veggtype og dekketype.
- **S** bytter svingretning (venstre eller høyre) mens trappen plasseres og på en valgt trapp, slik S snur dører.
- **Q** med bare trapper og møbler valgt dreier dem 90° (Shift+Q motsatt vei), slik det virker for møbler.
- **Piltast** låser retningen på løpet, som for vegger.
- **M, Delete, Esc, mellomrom og PgUp/PgDn** virker som for andre objekter.
- **Utsparing:** Tab bytter formål (trappeåpning, pipe, luke, fritt hull), S slår frihånd av og på, som for fundament og dekke.

### 9.3 Plassere med musa

**Rett trapp:**

1. Klikk trappens fot.
   - Punktet fester seg som i veggverktøyet (hjørner, vegger, flater, rutenett).
   - «Klikklinje» i panelet (venstre kant, senter, høyre kant) gjør det lett å legge trappen inntil en vegg.
2. Flytt musa.
   - Et spøkelse viser løpet i den retningen, med 45°-trinn og Shift-lås som for vegger.
   - Lengden kommer av høyden og inntrinnet, ikke av musa.
   - Statuslinja viser for eksempel: «13 opptrinn à 180,8, inntrinn 260, 2R+G = 621, løp 3 120 mm. Fri høyde krever hull over hele løpet.»
   - Teksten er grønn eller rød etter kontrollen.
3. Skriv et tall og trykk Enter for å oppgi løpslengden. Inntrinnet regnes ut av den, slik lengde virker for vegger. Kontrollen varsler hvis inntrinnet blir for lite.
4. Klikk igjen. Trappen lages med utsparing, og verktøyet går til Velg med trappen valgt og panelet åpent, slik Tak gjør.
5. Høyreklikk eller Esc avbryter plasseringen. Det blir ingen halvferdige trapper.

**`L` og `U`:**

- Andre klikk er hjørnet der reposet begynner, og `n1` regnes av avstanden.
- Tredje klikk velger side for andre løp (venstre eller høyre for første løp).

Trappens hjørner, fot og topp og hjørnene i utsparinger blir festepunkter i `snap()` for etasjen som vises. I `hitAny` kommer trappen etter møbler og før fundament og rom. I `to`-etasjen treffes trappen innenfor hullet.

**Utsparing:**

- **Rektangel:** klikk to motstående hjørner. Du kan også skrive `bredde;dybde` og trykke Enter etter første klikk (semikolon, som SketchUp med norsk tallformat).
- **Frihånd:** klikk hjørnene. Enter, Esc, høyreklikk, dobbeltklikk eller klikk på første punkt lukker formen, og Backspace tar bort siste punkt, på samme måte som for frihåndsmur og frihåndsdekke.

### 9.4 Panel og dobbeltklikk

**Trapp** (både verktøy og valgt trapp):

- Felt: Type, Fra etasje og Til etasje, Bredde, Antall opptrinn (`auto`), Inntrinn (`auto`), Utspring, Svingretning og Opptrinn før repos (`L`/`U`), Reposdybde, Håndløper på, Regelprofil, Tekst (OPP/NED), Lag utsparing (avkrysning) og Klaring.
- Under feltene en tabell med høyde, opptrinn, inntrinn, 2R+G, løpslengde, minste fri høyde og hullets mål.
- Så «Kontroll mot TEK17 § 12-14» som en liste med OK, avvik og «ikke kontrollert», med paragraf og grense.
- Knapper: Snu, Speilvend og Slett.

**Utsparing:**

- Felt: Formål, Bredde, Dybde, Vinkel, x og y (for fri utsparing) og Klaring (for pipe).
- Viser «Følger trapp/pipe/frihånd» og areal.
- Knapp: Slett.
- Dekkevisningen viser en liste over utsparingene i etasjen, under dekkelista.

**Dobbeltklikk** på en trapp eller utsparing velger den og setter fokus i første felt i panelet, slik det virker for tekst og mål i dag. Dobbeltklikk på «OPP» eller «NED» setter fokus i Tekst.

## 10. Kontroll mot TEK17 § 12-14

Tallene ligger i `STAIR_RULES` i `0296_stair.js` som data med kilde, dato og `kontrollert: false`. Da kan JLo rette dem uten å endre kode. Så lenge `kontrollert` er `false`, viser panelet «Tallene er ikke kontrollert mot gjeldende TEK17».

Kilden er DiBKs utskrift av § 12-14 med veiledning, datert 30.09.2021 (versjonen fra 01.10.2020). DiBK har senere hatt endringer i § 12-14 på høring. **Alle tall i tabellen må kontrolleres mot gjeldende versjon på dibk.no før kontrollen tas i bruk.**

| Krav | Tall i kilden | Gjelder | Ledd |
|---|---|---|---|
| Jevn stigning, likt opptrinn i hele trappen | | alle | (1) c |
| Inntrinn i ganglinjen | minst 250 mm, likt i rette løp | alle | (1) d |
| Trinnformel (preakseptert) | 2 opptrinn + 1 inntrinn = 620 mm ± 20 mm, målt langs ganglinjen | alle | (1) c og d |
| Håndløper | på begge sider, minst én med overkant 0,8 til 0,9 m over trinnforkant | alle | (1) a og b |
| Repos | ved høydeforskjell over 3,3 m | alle | (1) e |
| Reposdybde (preakseptert) | minst bredden på trappeløpet. Repos som skal stanse fall i trapp uten retningsendring: minst 1,8 m | alle | (1) e |
| Bredde og fri høyde, rette løp | minst 0,90 m og 2,1 m | generelt | (1) h |
| Bredde og fri høyde, internt i boenhet | minst 0,80 m og 2,0 m | i boenhet | (1) h |
| Trapp uten rette løp | 0,10 m bredere enn over. At trapp med repos og to rette løp regnes som rette løp, **må kontrolleres** | svingt trapp | (1) i |
| Håndløper som stikker mer enn 0,10 m inn i løpet | bredden økes tilsvarende | alle | (1) h |
| Dør mot trapp (preakseptert) | minst 0,5 m fra trappens start eller slutt, 0,3 m internt i boenhet | alle | (1) |
| Hovedtrapp for mer enn én boenhet | bredde minst 1,10 m, fri høyde 2,1 m, repos med atkomst minst 1,5 m dypt | flere boenheter | (2) a og d |
| Svingt trapp, indre ganglinje | inntrinn minst 0,15 m (0,20 m i rømningsvei for mange) | svingt trapp | (2) e |
| Hovedtrapp i byggverk med krav om universell utforming | bredde minst 1,20 m, håndløper 0,3 m forbi øverste og nederste trinn, farefelt og oppmerksomhetsfelt | universell utforming | (3) |
| Trapp, leider eller stige bare for drift, eller til areal som ikke er måleverdig | unntatt, men ikke i rømningsvei | for eksempel hems | (5) b |

TEK17 har ikke et eget maksimum for opptrinnet. Med inntrinn på minst 250 og 2R+G på høyst 640 blir opptrinnet høyst 195 mm. Programmets `rt` på 180 er bare et startpunkt.

Regelprofiler (`rule`):

- **`boenhet`:** internt i en boenhet (bredde 800, fri høyde 2000).
- **`generell`:** andre trapper med rette løp (900, 2100).
- **`flere`:** hovedtrapp som betjener mer enn én boenhet (1100, 2100, repos 1500).
- **`uu`:** hovedtrapp i byggverk med krav om universell utforming (1200, 2100, pluss håndløper og felt som påminnelse).
- **`unntatt`:** stige og loftstrapp til hems, eller trapp bare for drift. Gir bare opplysninger, ingen avvik.

Hvilken profil som gjelder for DNTs hytter (fritidsbolig, overnatting for allmennheten, byggverk for publikum), må avgjøres av den som prosjekterer (spørsmål 2).

Kontrollene programmet gjør:

1. **Inntrinn, 2R+G, bredde og antall trinn mellom repos** fra `stairGeom`. Høydeforskjell over 3300 uten repos gir avvik.
2. **Fri høyde:** minste `U - zn(s)` over løpene, regnet mot alle dekker i `to` med hullene trukket fra. Senere også mot taket i etasjen. Panelet viser hvor høyden er lavest.
3. **Reposdybde** mot bredden. I tillegg 1500 for `flere`, og 1800 for rette trapper med repos uten retningsendring.
4. **Håndløper:** `rail` må være `both`, ellers avvik.
5. **Avstand til dører** i vegger i samme etasje, målt til første og siste trinnforkant (fase 3).
6. **Rekkverk rundt hullet:** nivåforskjell over 0,5 m skal sikres (§ 12-5). Høyde og åpninger i rekkverk står i § 12-15 og er ikke lagt inn (**må kontrolleres**).

Kontrollen er en hjelp, ikke en godkjenning. Det skal stå både i panelet og i bruksanvisningen.

## 11. Tester

Nye testfiler skrives i samme stil som `tests/test_etasjer.py`: Playwright, `ok()` som skriver OK/FAIL, og IfcOpenShell til slutt.

**`tests/test_utsparing.py` (fase 1):**

- Åpne eksempelet, kjør `addLevel` og deretter `addSlabOpening` med rect 1000 × 3000 i dekket i 2. etasje.
  - `DNTTegn.slab(id).area` skal minke med 3 m².
  - `slabOpening(id).slabs` skal være dekket.
- Bjelkelaget: ingen bjelkestrek krysser hullet. Sjekkes med `joistLines` via en hjelper.
- Frihånd med musa i dekkevisningen: U, klikk punktene, avslutt med Enter. Gjenta med høyreklikk som avslutning.
- Pipegjennomføring:
  - `addPost` med en pipe gjennom dekket, deretter `addSlabOpening {post}`.
  - Flytt pipa: hullet følger.
  - Slett pipa: hullet forsvinner.
  - Angre: begge kommer tilbake.
- Klikk i hullet i dekkevisningen velger utsparingen, ikke dekket.
- Tegningsark: hullet vises med kryss i planen for 2. etasje og stiplet i 1. etasje. Snittet har ingen bjelker i hullet.
- IFC:
  - `IFCOPENINGELEMENT` og `IFCRELVOIDSELEMENT` med dekket finnes.
  - 0 valideringsfeil, og alle produkter har geometri.
  - Dekkets volum fra `ifcopenshell.geom` er `(A - a) × t` innen 1 %.
- En gammel fil uten de nye listene åpnes (migrate) og lagres ellers uendret.
- Utsparing delvis utenfor dekket uten polygon-clipping (blokker CDN-ruten): ingen sidefeil, og varsel i panelet.

**`tests/test_trapp.py` (fase 2):**

- `addStair` rett fra 1. til 2. etasje:
  - `stair(id)` gir 13 opptrinn à 180,8, inntrinn 260 og løp 3120 (tabellen i 3.4).
  - Hullet dekker hele løpet.
- Høyere etasje (`updateLevel z` 2650, vegger 2400): 15 opptrinn, og hullets lengde er 3375 med profil `boenhet`.
- Kontroll:
  - `going:220` gir avvik på inntrinn.
  - `w:700` gir avvik på bredde.
  - `rail:'L'` gir avvik på håndløper.
  - H over 3300 uten repos gir avvik.
- Musa:
  - S, klikk fot og klikk retning gir trapp med riktig `ang`.
  - Skrevet lengde gir riktig inntrinn.
  - Esc og høyreklikk avbryter uten å lage noe.
- Flytt (M) og roter (Q 90°): hullet følger. Slett trappen: hullet forsvinner. Angre: begge kommer tilbake i ett steg.
- Tegningsark:
  - «OPP» i planen for 1. etasje og «NED» i 2. etasje, og knekklinjen finnes.
  - Snitt gjennom trappen (knappen) gir fylt trappeløp.
- IFC:
  - `IFCSTAIR(` med `.STRAIGHT_RUN_STAIR.`.
  - Ett `IFCSTAIRFLIGHT(` med 13 opptrinn og 12 inntrinn.
  - `IFCRELAGGREGATES` fra trappen til løpet, og trappen ligger i 1. etasje.
  - 0 valideringsfeil, og løpet har geometri.
- Tid: `DNTTegn.sheets()` med to trapper skal holde seg under et fast tak, for eksempel 1,5 s på JLos PC. Grensen **må måles først**.

**`tests/test_trapp_repos.py` (fase 3):**

- `L` og `U` med reposhøyde `n1 × R` og hull i L-form.
- `QUARTER_TURN_STAIR` og `HALF_TURN_STAIR` med to løp og et `.LANDING.`.
- Kontroll av reposdybde.

**`tests/visuell_trapp.py`:** skjermbilder av plan i begge etasjer, 3D, snitt og fasade til `tests/ut/`.

De eksisterende testene skal fortsatt gå, særlig:

- `test_visninger_snapp.py` (paletten og hurtigtastene)
- `test_etasjer.py`
- `test_tegningsark.py`
- `test_fundament.py`

Endres paletten, må `tutorial_utebod.py` kjøres på nytt for å lage nye skjermbilder i hjelpen.

## 12. Faser

**Fase 0. Avklaringer (liten)**

- Svar på spørsmålene i avsnitt 14.
- Bekreft E for Trapp og H for Utsparing (hurtigtastrevisjonen er ferdig).
- Kontroller tallene i `STAIR_RULES` mot gjeldende TEK17.

**Fase 1. Utsparing i dekke (middels)**

- Modell: `slabOpenings`, `migrate`, `LISTS`, `openingRing`, `slabHoles` og hull i `slabSolids`.
- Kommandoene `addSlabOpening` og `updateSlabOpening`, og hjelperen `slabOpening(id)`.
- Dekkevisningen: verktøyet Utsparing (H) med rektangel, frihånd og pipe. Treff, valg, flytt (M) og liste i panelet.
- Plan: omriss med kryss i sin etasje og stiplet i etasjen under, også på tegningsark og i DXF.
- 3D med hull, avbrutte bjelker, `joistSection` med hull og IFC med åpningselementer.
- Ferdig når `test_utsparing.py` og alle gamle tester gir OK, og IFC-filen åpnes med hull i en IFC-leser.

**Fase 2. Rett trapp (stor)**

- `0296_stair.js`: `STAIR_DEF`, `STAIR_RULES`, `stairGeom`, `stairHole`, `stairSolids`, `stairPlan` og `stairChecks`.
- Kommandoene `addStair` og `updateStair`, hjelperne `stair(id)` og `stairRules()`, og automatisk koblet utsparing.
- Verktøyet Trapp (E) med spøkelse, statuslinje, skrevet lengde og klikklinje, og panel med kontroll.
- Plansymbol på lerretet og på arket: knekklinje, OPP/NED og stiplet over snittet.
- 3D, `sceneFaces`, snitt med fylt løp, knapp for snitt gjennom trappen og IFC med `IfcStair` og `IfcStairFlight`.
- Hjelp: nytt avsnitt i `hjelp/bruksanvisning.md`, deretter `python tools/lag_hjelp.py`. CLAUDE.md oppdateres (nå `docs/arkitektur/trapper.md`).

**Fase 3. Trapp med repos (middels)**

- `L` og `U` med repos, hull i L-form og `IfcSlab .LANDING.`.
- Kontroll av repos.
- Håndløper og rekkverk langs trappen og rundt hullet, i plan, 3D og som `IfcRailing`.
- Kontroll av avstand til dører.

**Fase 4. Utvendig trapp og enkle trapper (liten til middels)**

- Trapp fra terreng (`lvl = to`, `z0:'terreng'`). Eksempel: trappen og plattformen foran østdørene på Slettningsbu, som ikke er tegnet i dag.
- Åpen trapp med trinnplater og vanger.
- Profilen `unntatt` for loftstrapp og stige til hems.

**Fase 5. Svingte trapper (stor, senere)**

- Kvartsvingt og halvsvingt trapp med vinkeltrinn, og balansering av trinnene.
- Kontroll av inntrinn i indre ganglinje (0,15 m) og breddetillegget på 0,10 m.
- `QUARTER_WINDING_STAIR` og `WINDER` i IFC.

BRA etter NS 3940, som er neste punkt på prioriteringslista, bør komme etter fase 1, fordi arealet av utsparingene trengs der. Hvordan trappeåpninger regnes i BRA, **må kontrolleres** i NS 3940.

## 13. Risiko

| # | Risiko | Tiltak |
|---|---|---|
| R1 | Nye taster kolliderer med de faste reglene fra hurtigtastrevisjonen (Tab type, S side, U under alle). | Bruk de samme reglene for trapp og utsparing. Hold trappekoden i `0296_stair.js`, med små kroker i de andre filene. |
| R2 | TEK17-tallene er fra 2021, og § 12-14 har vært på høring. | Legg tallene som data i `STAIR_RULES` med kilde og dato, og vis en merknad til de er kontrollert. |
| R3 | Uten nett finnes ikke polygon-clipping (Claude-appen). | Hull regnes analytisk og som ringer inne i omrisset. Bare hull over dekkekanten trenger `difference`, og uten den gir de et varsel. |
| R4 | Hull som berører dekkekanten eller hverandre, gir feil i trianguleringen (`ExtrudeGeometry`) og i `cutSection`. | Krymp hullet 1 mm fra kanten, slå sammen overlappende hull i samme dekke, og test med hull inntil yttervegg. |
| R5 | `hlr` blir treg med mange trinnflater. | Mål tiden i testen. Ved behov: hopp over løp som ligger helt bak en vegg sett fra fasaden, eller slå sammen trinnflater. |
| R6 | IFC-filen er merket ReferenceView, og noen lesere viser ikke boolske hull. | Samme løsning som for vinduer og dører i dag. Kontroller i minst to lesere, for eksempel IfcOpenShell og en BIM-viser rådgiverne bruker. |
| R7 | Lav romhøyde (2,1 m) gjør at hullet må dekke hele løpet, og fri høyde kan ikke oppfylles. | Kontrollen sier det tydelig og viser hvor høyden er lavest. Programmet lager ikke et for kort hull uten å si fra. |
| R8 | Feil etasje for trappen gir rot i valg, Ctrl+A og IFC. | Klar regel: trappen hører til `lvl` og hullet til `to` (avsnitt 3.5), med tester. |
| R9 | Bjelkelag med hull trenger vekslinger som ikke er dimensjonert. | Tegn vekslingene forenklet, og skriv i panelet at dimensjoneringen må gjøres av rådgiver. |
| R10 | Pipegjennomføring har brannkrav til avstand og produkt. | Standard klaring er bare et forslag (**må kontrolleres** mot monteringsanvisningen), med samme merknad som for Jøtul F 602 i dag. |
| R11 | Plansymbolet følger ikke det rådgivere og kommunen forventer. | Avklar med JLo (spørsmål 3 til 5) før fase 2, og vis et skjermbilde av symbolet før det låses. |
| R12 | Skjermbildene i hjelpen blir utdaterte når paletten endres. | Kjør `tutorial_utebod.py` på nytt i fase 2. |

## 14. Åpne spørsmål til JLo

1. Er E for Trapp og H for Utsparing greit? S og U er tatt av hurtigtastrevisjonen (side og under det største bygget).
2. Hvilken regelprofil skal være standard for DNTs hytter: `boenhet` (0,80 m og 2,0 m), `generell` (0,90 m og 2,1 m) eller `uu` (1,20 m)? Bør det være én innstilling per prosjekt i stedet for per trapp?
3. Pil i planen: skal det være «OPP» med pil opp i nedre etasje og «NED» med pil ned i øvre, eller skal pilen alltid peke oppover?
4. Skal plansnittet ligge 1,0 m eller 1,2 m over gulvet?
5. Skal trinn over plansnittet være stiplet eller utelatt?
6. Skal standard trappebredde være 900 mm eller 800 mm?
7. Er 50 mm klaring rundt pipe et greit forslag, eller finnes en annen verdi fra produktene dere bruker?
8. Skal trappen lage hull automatisk også når hullet må dekke hele løpet, eller bare varsle?
9. Trengs utvendig trapp og plattform foran inngangen (fase 4) før trapp med repos?
10. Trenger hyttene loftstrapp eller stige til hems (profil `unntatt`) tidlig?
11. Skal arket vise tekst ved trappen, for eksempel «13 opptr. 181/260»?
12. Skal rekkverk rundt trappeåpningen tegnes automatisk på de frie kantene?

### Svar fra JLo 8. desember 2026

1. Ja: E for Trapp og H for Utsparing (godtatt med resten av anbefalingene).
2. Regelprofil `generell` (0,90 m bredde og 2,1 m fri høyde) som standard, én innstilling per prosjekt som kan overstyres per trapp.
3. Pilen peker alltid opp trappen, med «OPP» i nedre og «NED» i øvre etasje.
4. Plansnittet ligger 1,2 m over gulvet.
5. Trinn over plansnittet vises stiplet, med skrå bruddlinje.
6. Standard trappebredde 900 mm (følger profilen `generell`).
7. 50 mm klaring rundt pipe er godtatt.
8. Trappen lager hullet i dekket automatisk.
9. og 10. Etter rett trapp kommer stige eller bratt trapp til hems, trapp med repos (90° og 180°) og utvendig trapp med plattform. Svingt trapp kommer senere.
11. Ja, tekst ved trappen på arket, for eksempel «13 opptr. 181/260».
12. Rekkverk rundt trappeåpningen lages ikke nå (føres på forbedringslisten).

Hull inne i dekket skal kunne endres med de samme grepene som kantene på dekket (dra hjørner og kanter, legge til hjørner). Grepene finnes fra 8. desember 2026 (`src/0296_grip.js`): legg til `GRIP.sopen` med `rings` fra `openingRing`, `detach` som gjør en rect om til poly (`pts`), `write` til `pts` og `view:'slab'`, og la `gripEl` og `editShape` ta utsparinger.

## 15. Kilder

- DiBK: [§ 12-14. Trapp, byggteknisk forskrift med veiledning](https://dibk.no/regelverk/byggteknisk-forskrift-tek17/12/iii/12-14/), lest som DiBKs utskrift datert 30.09.2021 (versjonen fra 01.10.2020). Terminologien følger NS-EN 14076:2013. SINTEF Byggforsk 324.301, som DiBK viser til, er ikke lest.
- IFC4: attributter, enumverdier og Pset-navn er slått opp i skjemaet som følger med IfcOpenShell 0.9.0.
- Kode: `src/02_core.js`, `0295_slab.js`, `028_found.js`, `029_clad.js`, `03_plan.js`, `04_tools.js`, `05_panels.js`, `06_3d.js`, `07_io.js` og `08_sheet.js` slik de var 3. desember 2026, mens de ble endret parallelt. Linjenumre er derfor ikke oppgitt.
