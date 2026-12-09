# Plan: tak i vinkel (fløyer med mønelinje)

**Merknad 9. desember 2026:** three.js og polygon-clipping er nå bakt inn i index.html (trinn B i `docs/plan-forenkling.md`), og programmet virker uten nett. Det som står her om drift og tester uten polygon-clipping eller CDN, og varsler om det, er avløst og skal ikke bygges inn igjen.

Utkast 8. desember 2026. Dette er en plan for implementeringen. Den inneholder ikke kode. Planen bygger på `src/` slik koden ser ut 8. desember 2026, og på tre designforslag: tegnet raft med takstreker, vektet straight skeleton og fløyer som skjæres mot hverandre. Påstandene som betyr mest, er kontrollert mot koden. Linjenumre er ikke oppgitt, fordi filene endres parallelt.

Ønsket fra JLo: «Takmodulen må forbedres slik at man kan få tak som går i vinkel. Eksempelvis ved at man kan manuelt tegne opp mønelinjer og ytterkanter.»

## 1. Mål og avgrensning

- **Tak i vinkel:** L-, T- og U-formede hytter og vinkelhus skal få riktige kilrenner, der raftet brytes og fløyene går inn i hverandre.
- **Fløy og ark på et eksisterende tak:** et tilbygg med eget saltak eller pulttak inn mot hovedtaket, og en ark på takflaten.
- **Mønelinjen tegnes for hånd**, med mus og tastatur. Bredden finnes fra veggene, eller fra et klikk på raftet (ytterkanten).
- **Gamle tak og filer skal se nøyaktig ut som i dag.** Et tak uten mønelinje går gjennom dagens kode uten endring.
- **Claude skal kunne gjøre det samme gjennom API-et** og få tilbakemelding uten skjermbilde (`DNTTegn.roof(id)`).
- **Alle visninger følger med:** plan, takvisning, 3D, fasader, snitt, tegningsark (PDF og DXF) og IFC.

Utenfor planen:
- Valm over en fri ytterkant med skrå hjørner (straight skeleton), se avsnitt 2.
- Mansard og usymmetrisk saltak.
- Takvinduer og hull for piper.
- Sperrer og åser.
- Tak som går over flere etasjer i samme objekt.

Valm og halvvalm på endene av en fløy kom i fase 3 (avsnitt 12). Valm ble flyttet fram og laget 8. desember 2026, både på fløyer og på vanlige saltak (`ends`, se avsnitt 12). Halvvalm gjenstår.

## 2. Valg av løsning

### 2.1 Vurdering av forslagene

| | 1. Raft og takstreker | 2. Straight skeleton | 3. Fløyer som skjæres |
|---|---|---|---|
| Passer ønsket «tegne mønelinjer» | Delvis: strekene er hint, og programmet flytter dem | Nei: mønet regnes ut og kan bare flyttes etterpå | Ja: mønelinjen er inndataen |
| Vinkelhus L, T, U | Ja | Ja | Ja |
| Ark på takflaten | Nei | Nei (senere fase) | Ja |
| Fløy med lavere møne | Ja | Ja | Ja |
| Valm | Ja | Ja | Senere, billig (ett plan til per ende) |
| Skrå og uregelmessige hjørner | Ja | Ja | Nei |
| Lett å forstå for brukere som ikke kan CAD | Svak («tegnet» er ikke «fått») | Middels | God: «ett saltak per fløy» |
| Enkelt for Claude gjennom API | Svakt (topologi og feilkoder) | Middels (kantindekser) | Godt (`ridge:{a,b}`) |
| Gamle filer | Migrering av alle tak | Migrering av alle tak | Ingen migrering |
| Teknisk risiko | Høy (løser og skjelett) | Høy (symmetriske hus gir like hendelser) | Lav til middels |
| Omfang | Ca. 6 uker | Ca. 22 dager ± 40 % | Ca. 12 til 15 dager |

DNTs bygg er stort sett rettvinklede hytter, uthus, vinkelhus og tilbygg med ark eller fløy. Valm og skrå hjørner er sjeldne. Forslag 3 dekker derfor nesten alt som trengs, for en brøkdel av risikoen, og det er det eneste forslaget som gir arker.

### 2.2 Anbefalt hovedlinje

**Hovedlinjen er forslag 3, fløyer med mønelinje.** Et tak i vinkel består av flere fløyer. Hver fløy er et vanlig saltak, pulttak eller flatt tak over et rektangel, som i dag. Fløyene i samme etasje som overlapper, skjæres mot hverandre.

Disse ideene hentes fra de andre forslagene:
- **Fra forslag 2:**
  - `roofUnderZ` og `roofTopAt`, der z regnes ut fra planene for takflatene
  - `DNTTegn.roof(id)` med flater og linjer
  - kontroll etter hver beregning
  - `IfcFacetedBrep` for flater som er skåret
- **Fra forslag 1:**
  - meldinger med faste koder i `DNTTegn.roof(id).notes`, så Claude kan lese hva som gikk galt
  - regresjonstest mot dagens geometri som første krav

I tillegg innfører planen en forenkling som ikke stod i noen av forslagene: skjæringen regnes i 2D (avsnitt 6). Hver fløy gir en høydefunksjon over planet, og den høyeste fløyen vinner. Det trengs ingen 3D-boolsk operasjon, og samme regel gir kilrenner, hull for ark og valm (fase 3).

### 2.3 Slik dekkes JLos ønske

- **Mønelinjer** tegnes direkte, med Mønelinje i takvisningen (avsnitt 9).
- **Ytterkanter:** et tredje klikk på raftet gir bredden, og det gjelder fløyer uten vegger (ark, overbygg, gapahuk). En fri ytterkant i flere knekker med valm (skjelett) er utsatt, se spørsmål 1.

### 2.4 Kontrollert mot koden

Disse forholdene i koden bestemmer valgene i planen:

1. **`hlr` tegner alle kantene i hver ring som synlige linjer.** Flater må derfor leveres som én polygon per takplan, ikke som konvekse biter. Ellers kommer falske skjøter på fasadene. Sideflater i samme plan, for eksempel gavlenden, må slås sammen.
2. **`cutSection` setter sammen løkker per `f.id` og slår dem sammen med `unionRings`.** Uten polygon-clipping returnerer `unionRings` listen uendret. Et snitt gjennom en kilrenne får da en skjøt mellom fløyene, noe som er akseptabelt. Et snitt gjennom én fløy blir som i dag.
3. **`wallTop` gir én z per s (`{z(s), brk}`).** Et sprang i veggtoppen, som ved en ark i flukt med fasaden, kan ikke uttrykkes i dag. `brk` må få verdi til venstre og høyre (avsnitt 6.5).
4. **`roofFrame` setter `eaveH` til den høyeste `w.height` blant veggene.** For en hovedfløy der arkveggen er høyere, blir det feil. Fløyer med mønelinje må bruke veggene langs raftet (avsnitt 6.1).
5. **`addRoof` tar ikke imot `lvl`** (known-bugs nr. 19). Det må rettes i fase 1, fordi Claude skal tegne fløyer i andre etasje.
6. **`floorCtx`, `addLevel`, `deleteLevel` og `setLevelZ` bruker `roofOutline` per tak.** Fløyene er fortsatt rektangler, så disse virker videre uten endring.
7. **`roofSection` legger mønet midt mellom raftene (`W/2`).** Fløyene beholder dette, så mønet legges midt mellom veggene.

## 3. Hva som finnes fra før og kan gjenbrukes

| Sted | Hva | Betydning |
|---|---|---|
| `02_core.js` `roofFrame`, `roofSection`, `P2`, `roofOutline` | Rammen og tverrsnittet for ett tak | Hver fløy bruker dem uendret. Bare rammen regnes fra mønelinjen. |
| `08_sheet.js` `sceneFaces` | Eneste kilde til tak på arket | Får den riktige flater, følger `hlr`, `cutSection`, PDF og DXF med. |
| `029_clad.js` `scanRings` | Partall/oddetall over flere ringer | Tekkingen klippes mot flaten som er igjen etter skjæringen. |
| `02_core.js` `RP` og målrefs | Punkter som følger vegger | Endene på mønet kan følge midtpunktet av en vegg (ny ref `wm`). |
| `04_tools.js` veggkjede og frihånd | Klikk, skrevne lengder, piltaster, Shift, Backspace, Esc | Mønelinjen tegnes med de samme reglene. |
| `04_tools.js` `roofOver` | Velger taket som finnes i stedet for å lage duplikat | Utvides til å finne fløyen over veggen. |
| `07_io.js` `toIFC` | `IfcRoof` med geometri, `Pset_RoofCommon` | Uskårne fløyer eksporteres som i dag. Skårne fløyer får brep. |

## 4. Datamodell

### 4.1 Nye felt på et tak i `M.roofs`

Alle feltene er valgfrie. Et tak uten `ridge` er et vanlig tak som i dag.

```
{ id:'r7', kind:'gable'|'shed'|'flat', lvl, pitch, over:{eave,g1,g2}, thick, mat, hi, autoH, eaveH,
  ridge:{a:{x,y,ref?}, b:{x,y,ref?}},   // ny: tegnet mønelinje (pulttak og flatt tak: lengdeaksen)
  w:6400,                               // ny: fast bredde mellom raftene, ytterkant vegg, uten utstikk
  ends:{a:'gavl'|'valm', b:...},       // valm laget 8. desember 2026, standard gavl, halvvalm gjenstår
  walls, ang, rect }                    // cache: settes av roofFrame når ridge finnes
```

- **`ridge`:** punktene slik de ble tegnet. `ref:{wm:veggid}` betyr midtpunktet på en vegg, og da følger enden veggen når den flyttes, som mål gjør i dag. Gjelder både pulttak og flatt tak, der linjen er takets lengdeakse og `hi` gir høy side som i dag.
- **`w`:** fast bredde. Uten `w` finnes bredden fra veggene (avsnitt 6.1). Et klikk på raftet i verktøyet setter `w`.
- **`walls`, `ang` og `rect`** regnes ut av `roofFrame` når `ridge` finnes. `walls` er ytterveggene som ligger under fløyens ramme. Det gjør at `autoH`, gavler, `prepGroup` og `roofOver` virker som før.

### 4.2 Fløygrupper

Ingen gruppe lagres. `roofGroups(lvl)` gir sammenhengende komponenter av tak i samme etasje der omrissene overlapper.

En gruppe skjæres bare når **minst én** av fløyene har `ridge`. To gamle tak som overlapper (som i `test_runde5`), ser derfor ut som i dag. Panelet tilbyr «Gjør om til fløyer», som setter `ridge` fra midtlinjen i `rect`.

### 4.3 migrate

- Ingen endring av gamle tak, og schemaet beholdes.
- En eldre versjon som åpner en ny fil, ignorerer `ridge` og legger taket over boksen rundt veggene. Det er en grei nedgradering.

### 4.4 Sletting, flytting og etasjer

- **`delElement` på en vegg:** `walls` regnes på nytt. Er den slettede veggen den eneste som holdt bredden, brukes siste bredde som `w`, med melding.
- **`prepGroup` og `applyGroup`:** når alle veggene i fløyen flyttes eller roteres, flyttes `ridge` med. En fløy uten vegger flyttes når den er valgt, som frie tak i dag. Ender med `ref` følger veggen sin.
- **`addLevel`, `deleteLevel` og `setLevelZ`:** uendret, fordi hver fløy har rektangelet sitt. Det må testes med en L (avsnitt 11).

## 5. Kommando-API

- **`addRoof`:** `{ridge:{a,b}, w, eave:{x,y}, kind, pitch, over, thick, mat, eaveH, hi, lvl, ends}`
  - Uten `ridge` virker kommandoen som i dag.
  - `eave` er et punkt på raftet og gir `w` = 2 × avstanden fra mønet.
  - `lvl` tas imot, som i `addSlab`. Dette retter known-bugs nr. 19.
  - Punktene festes til et veggmidtpunkt innen 50 mm (`ref:{wm}`), som i verktøyet.
- **`updateRoof`:** `{id, ridge, w, ends, ...}` pluss dagens felt.
  - `w:''` betyr bredde fra veggene igjen.
  - `turn` avvises med melding for fløyer med mønelinje, fordi retningen settes av `ridge`.
- **`DNTTegn.roof(id)`:**
  - `{group:[id...], faces:[{plane, pitch, area, pts3d}], lines:[{t:'mone'|'kil'|'grat'|'raft'|'gavl', a, b, z}], ends:{a,b}, notes:[{code, text}]}`
  - Kodene i `notes` er:
    - `midt`: mønet er flyttet til midten
    - `bredde`: fant ikke vegg på én side, så bredden er symmetrisk
    - `uten_bredde`: fant ingen vegger, og standard 4000 er brukt
    - `inne`: enden er forlenget inn i en annen fløy
    - `skjot`: to fløyer på linje med samme vinkel gir en skjøt
- **Meldinger:** `addRoof` legger en melding i `cmdNote`, for eksempel «Mønet er lagt midt mellom veggene (flyttet 120 mm)».
- **Dokumentasjon:** `mcp/dnt_tegn_mcp/api.md` får et eget avsnitt med et eksempel på et L-hus (to kall) og en ark.

## 6. Geometri

Ny fil `src/0297_roof.js` med bare funksjonsdeklarasjoner, slik som 028 og 0295. Den lastes før `02_core.js`.

### 6.1 Rammen for en fløy (`roofFrame` med `ridge`)

- **Retning:** `u = norm(b − a)`, `v = perp(u)`, og `ang` settes fra u.
- **Bredde:**
  - Med `w`: symmetrisk om den tegnede linjen.
  - Uten `w`: på hver side finnes nærmeste yttervegg som er parallell (under 5°) og overlapper møneintervallet. Kanten er veggens ytterflate. Mønet legges midt mellom de to kantene, så `roofSection` kan brukes uendret.
  - Finnes vegg bare på én side, blir det symmetrisk med melding `bredde`.
- **Ende ved en vegg:** ligger enden innen halv veggtykkelse + 50 mm fra en vegg på tvers, flyttes den til veggens ytterflate. Det er en gavl med `g1`/`g2` som i dag.
- **Ende inne i en annen fløy B:** enden forlenges langs u til mønelinjen treffer oversiden av B, med `g = 0`. Formelen er: finn u der `zmøne + th = topB(P(u))`, med `topB` fra 6.2. Treffer den ikke (fløyen er høyest), forlenges den til mønet i B (ellers ytterkanten av B), men ikke når B er mer enn 300 mm lavere enn mønet (en bod eller et nabobygg inntil gavlen). Endret etter kontrollen 8. desember 2026: før gikk fløyen tvers gjennom hovedhuset når mønet var 10 mm høyere. Dette regnes etter at fløyer med to frie ender har fått rammen sin, og bare én runde. Melding `inne`.
- **Fri ende:** enden blir liggende der den er tegnet, og blir en gavl. Det passer for gapahuk og overbygg.
- **`walls`:** ytterveggene der senterlinjen ligger innenfor rammen, med toleranse halv tykkelse.
- **`autoH`:** høyden fra veggene langs raftet, altså parallelle vegger ved v ≈ 0 og v ≈ W. Den høyden som har størst samlet lengde, gjelder, ikke den høyeste. Uten slike vegger brukes `eaveH`.

### 6.2 Høyde per fløy

For fløy k er `top_k(x,y)` den laveste av takplanene på oversiden innenfor omrisset `E_k` (rammen med utstikk). `bot_k` er det samme for undersiden:
- saltak: to plan
- pulttak og flatt tak: ett plan
- valm (laget 8. desember 2026): ett plan til per valmende
- halvvalm: valmplanet forskjøvet til å starte i høyden `h` på gavlen

Hver takflate f har et konvekst område `R_f` der planet er lavest. Formelen er den samme som `roofSection` i dag, så en uskåret fløy gir nøyaktig dagens tverrsnitt.

### 6.3 Skjæring (øvre omhylling i 2D)

Regelen er at den høyeste fløyen vinner der fløyer overlapper. Fra flaten f i fløy k fjernes, for hver annen fløy j i gruppen, dette området:

`T(j,f) = E_j ∩ {top_j > Q_f + 1 mm} ∩ (ramme_j ∪ {Q_f > bot_j})`

Her er `Q_f` planet til flaten f, og `ramme_j` er rammen til j uten utstikk.

- **Inne i rammen til den høyere fløyen** fjernes den lavere helt. Det gir hullet i hovedtaket under en ark og det brutte raftet mellom kilrennene.
- **I utstikket til den høyere fløyen** fjernes den lavere bare der den ville stikke gjennom undersiden. Hovedtaket ligger altså urørt under utstikket på en ark, mens raftbordet i innerhjørnet på en L kappes ved kilrenna.
- **Lik høyde:** ved likhet vinner fløyen som ble tegnet først.

Alle områdene er snitt av halvplan og dermed konvekse, fordi `top_j` er den laveste av noen plan. Det trengs bare tre hjelpere, til sammen cirka 200 linjer, uten polygon-clipping:
- `clipHP(poly, plan)`: klipp mot ett halvplan
- `minusConvex(P, R)`: gir konvekse biter
- `mergePieces(biter)`: kanter delt ved T-knutepunkter, motsatte kanter kanselleres, og resultatet blir ringer

Hver flate ender dermed som én polygon (med eventuelle hull), som avsnitt 2.4 punkt 1 krever.

### 6.4 Solid per fløy

`roofGeo(lvl)` gir per fløy:
- `faces`: overside og underside per flate som én ring, og sideflater langs randen. Der fløyen er skåret, er sideflaten loddrett langs kilrenna i plan. Sideflater i samme plan slås sammen.
- `lines`: møne, kilrenner, grater, raft og gavler, i 3D og i plan
- `notes`

Fløyer uten overlapp går det raske sporet og bruker dagens prisme av `S.sec`, uendret. Resultatet bufres og nulles i `changed()`.

**Kontroll etter beregning (`roofCheck`):**
- z på oversiden er kontinuerlig langs kilrennene innen 1 mm
- ingen punkter er dekket av to fløyer utenfor unntaket for utstikk (stikkprøver i testen)
- summen av flatene, projisert, er lik unionen av omrissene

Feiler kontrollen, tegnes fløyen uskåret med melding. Ingenting forsvinner.

Med ulik vinkel på to fløyer har undersiden et lite trinn under kilrenna, fordi tykkelsen målt loddrett er ulik. Det synes bare innenfra i 3D og godtas.

### 6.5 Vegger, gavler og arkvegger

- **`wallTop(w)`** gir z langs veggen som den høyeste undersiden blant fløyene som har veggen i `walls`, aldri lavere enn veggens høyde. Bruddpunktene er der vegglinjen krysser linjene fra `roofGeo`.
  - En vegg som bare hovedfløyen viser til, får derfor raftehøyden også der en fløy er bygget inntil, som i dag.
  - `brk` får formen `{s, zL, zR}`, så `wallProfile` kan tegne et loddrett sprang ved kanten av en ark.
  - **Laget 8. desember 2026 (avvik):** i stedet for `{s, zL, zR}` gir `z(s, side)` verdien på hver side av et knekkpunkt. Under en fløy gjelder hvert tak bare der veggen ligger under rammen (`wallCover`), og toppen følger undersiden også når den er lavere enn veggen (en vegg på 2400 under en fløy med raft 2100 kappes ned). Uten fløy på veggen er alt som før. IFC deler veggen i biter med flat topp (`wallLows`). Test i `tests/test_tak_grep.py`.
- **Arkvegger (fase 2):** der en fløy står på en annen fløy uten egen vegg under kanten, lages en loddrett flate fra oversiden av den nedre fløyen til undersiden av fløyen. Flaten er 150 mm tykk, som gavltrekanten for tak uten vegger i dag. Det gir arksider og arkfront for et takopplett, og den samme koden erstatter dagens gavltrekant for tak uten vegger.

### 6.6 Piper og etasjer

- `roofTopAt(x,y)` gir oversiden av omhyllingen i punktet. En ny pipe får `z1` derfra pluss et tillegg. Tillegget **må kontrolleres** mot TEK17 og monteringsanvisningen til pipa, og står som en innstilling med merknad.
- `roofTopZ()` blir det høyeste punktet i `roofGeo`.
- `floorCtx` og etasjerutinene bruker fortsatt omrisset per fløy.

## 7. Plan og takvisning

- **`drawRoofs` (03) og planen på arket (08)**, per gruppe:
  - ytterkanten av unionen stiplet, med `mergePieces` på omrissene
  - mønet med strek-prikk, klippet til der fløyen er synlig
  - kilrenner og grater med tynn heltrukket strek
  - pil for pulttak og etikett per fløy som i dag
  - mønelinjen til en valgt fløy med grep i endene
- **`hitRoof`** treffer omriss, møne og innsiden av området til fløyen etter skjæringen, så klikk på hovedtaket ikke treffer fløyen under.
- **Forhåndsvisning** mens mønelinjen tegnes: rammen, de beregnede kilrennene og bredden i statuslinjen.

## 8. 3D, snitt, fasader og IFC

### 8.1 3D (06)

Fløyer uten overlapp lages som `ExtrudeGeometry`, uendret. Skårne fløyer lages som `BufferGeometry` fra `roofGeo` (ringene triangulert med `THREE.ShapeUtils` i flatens egne koordinater), og får egne kantlinjer fra `lines`, slik veggene allerede gjør.

### 8.2 Tegningsark (08)

- **`sceneFaces`:** tar flatene fra `roofGeo` med `grp:'roof'` og `id` = fløyens id. `hlr` og `cutSection` endres ikke.
- **Tekking (029):** `roofPatternSegs` lager strekene per fløy som i dag og klipper dem mot det som er igjen av flaten med `scanRings`. `roofTopEdges` per fløy virker videre.
- **Koter:** «Gesims» og «Møne» per fløy. Like verdier innen 5 mm slås sammen.
- **Materialtekster:** én pil per tekking, satt på den største synlige flaten.
- **`roofPitchMarks`:** per fløy som i dag, men bare på en fri gavlende, ikke på en ende som går inn i en annen fløy.
- **`mainAxis`:** fløyen med lengst rektangel.

### 8.3 IFC4 (07)

- **Fase 1:** én `IfcRoof` per fløy, som i dag. En uskåret fløy eksporteres uendret (ekstrudering). En skåret fløy får `IfcFacetedBrep` fra samme flater som i 3D. Gavltrekantene som egne `IfcWall` lages bare på frie gavlender. Mottakerne får dermed samme struktur som før.
- **Fase 4:** én `IfcRoof` per gruppe, uten egen geometri, med `IfcRelAggregates` til én `IfcSlab .ROOF.` per takflate (`Pset_SlabCommon` med PitchAngle og IsExternal). Testen «alle produkter skal ha geometri» må da unnta aggregatet. Avklares med rådgiver først (spørsmål 5).
- **Kontroll:** `ifcopenshell.validate` skal gi 0 feil i alle faser.

## 9. Verktøy og brukergrensesnitt

### 9.1 Takvisningen (R)

- **Ny knapp: Mønelinje** (`data-k="roof:ridge"`) under Saltak, Pulttak og Flatt.
- **Klikk på en vegg og U** virker som i dag, med denne forskjellen: er huset ikke et rektangel (fotavtrykket har mer enn fire hjørner), gir `run` meldingen «Huset er ikke rektangulært. Tegn mønelinjer for fløyene (S eller Mønelinje)». I fase 3 foreslås fløyene automatisk i stedet (spørsmål 3).

### 9.2 Hurtigtaster

Tastene følger de felles reglene fra 4. desember 2026:
- **S** i takverktøyet går rundt: mønet langs, mønet på tvers, tegn mønelinje. Statuslinjen viser hvilken måte som gjelder. Med en fløy valgt snur S høy side på pulttak.
- **Tab** bytter taktype, også midt i en mønelinje.
- **Backspace** tar bort siste punkt.
- **Enter, høyreklikk eller dobbeltklikk** etter to punkter fullfører med bredde fra veggene.
- **Esc** avbryter punktene, så verktøyet.
- **Piltaster og Shift** låser retning, og skrevne lengder virker som i veggkjeden.
- **Ctrl+Z** midt i mønelinjen avbryter bare den.
- **Bytte av visning, etasje eller verktøy** forkaster punktene med melding.

### 9.3 Tegne en fløy

1. Klikk start og slutt på mønet. Festing skjer til midtpunkter av vegger (gir `ref:{wm}`), endepunkter, andre mønelinjer og rutenett.
2. Finner programmet vegger på begge sider, lages fløyen med en gang.
3. Ellers ber statuslinjen om et tredje klikk på raftet, som gir `w`. Det gjelder ark, overbygg og gapahuk.

### 9.4 Vanlige oppgaver i hjelpen

- **L-hus:** to mønelinjer. Den første går fra gavl til gavl over hovedhuset. Den andre går fra gavlen på fløyen og inn i hovedtaket.
- **Ark i flukt med fasaden:** tegn fasadeveggen i tre deler, og gi midtre del arkens raftehøyde. Tegn mønelinjen fra midtpunktet på den midtre veggen og inn i hovedtaket.
- **Takopplett:** mønelinje og klikk på raftet. Gi raftehøyden i panelet.

### 9.5 Panel og redigering

- **`panelRoof`:** for fløyer med mønelinje viser panelet i tillegg:
  - «Del av tak med N fløyer»
  - «Bredde: fra veggene / fast» med tallfelt
  - endene (gavl, og valm og halvvalm i fase 3)
  - meldingene fra `notes`
- **`roofStats`:** takflaten blir summen av flatene etter skjæringen. L × B vises per fløy.
- **Grep** i endene av mønet dras med festing. Det kan angres, og «Slipp musa først» gjelder som ellers (fase 2). Laget 8. desember 2026: festing til veggmidtpunkt, vegg og andre mønelinjer, piltast og Shift fra den andre enden, skrevet lengde på mønet, gjentak med nytt tall, ett angresteg (`updateRoof` med bare den ene enden).
- **M** flytter fløyer uten vegger. På fløyer som følger veggene, gir M melding som i dag. Endret 8. desember 2026: M (og Q) på en fløy flytter hele mønelinjen, og endene festes på nytt der de havner. Vanlige tak gir fortsatt melding.

## 10. Filer som endres

| Fil | Endring |
|---|---|
| `0297_roof.js` (ny) | `roofGroups`, `roofGeo`, halvplan, `minusConvex`, `mergePieces`, `roofCheck`, `roofTopAt`, `roofUnderZ` |
| `02_core.js` | `roofFrame` med mønelinje, `addRoof` og `updateRoof` (`ridge`, `w`, `ends`, `lvl`), `RP` (`wm`), `prepGroup`/`applyGroup`, `delElement`, `roofTopZ` |
| `03_plan.js` | `drawRoofs`, `hitRoof`, forhåndsvisning |
| `04_tools.js` | Mønelinje (punkter, festing, taster), S i tre trinn, `roofOver` per fløy, melding for hus som ikke er rektangulære, grep |
| `05_panels.js` | `roofForm`, `roofStats`, `panelRoof` |
| `06_3d.js` | takmesh for skårne fløyer, `wallTop` med `roofGeo` og sprang, arkvegger |
| `08_sheet.js` | `sceneFaces`, koter, `roofPitchMarks`, plan |
| `029_clad.js` | tekking klippet mot flaten |
| `07_io.js` | IFC (brep, senere aggregat), `DNTTegn.roof` |
| `01_head.html` | knappen Mønelinje |
| Dokumentasjon | `mcp/dnt_tegn_mcp/api.md`, `hjelp/bruksanvisning.md` (deretter `python tools/lag_hjelp.py`), CLAUDE.md (nå `docs/arkitektur/tak.md`), `docs/known-bugs.md` |

## 11. Tester

- **Ny `tests/test_tak_vinkel.py`**, med fasit regnet for hånd:
  - **L-hus** med to saltak, samme bredde 6000, samme vinkel 27° og samme raftehøyde: like mønehøyder, kilrenner på 45° i plan med lengde 3000 · √2 innen 1 mm, og raftet på hovedfløyen brutt.
  - **Fløy med bredde 4000:** mønet er (6000 − 4000)/2 · tan 27° lavere, og kilrenna ender på flaten i det punktet man har regnet ut.
  - **T og U.**
  - **Ark på hovedtak:** arealet av hullet er lik rammen til arken, og hovedtaket ligger urørt under utstikket.
  - **Pulttak mot saltak og flatt mot saltak.**
  - **Rotert 37°.**
  - **Vegger:** gavlen på fløyen går til mønet, veggen på hovedhuset under fløyen har raftehøyden, og arkfronten har sprang (`wallProfile`).
  - **Etasjer:** L-tak i 2. etasje, `addLevel`, `deleteLevel` og `setLevelZ`.
  - **Angre:** etter hver kommando, og ingen tomme angresteg.
- **Egenskapstest:** 200 tilfeldige kombinasjoner av to til tre fløyer. `roofCheck` skal bestå, 10 000 stikkprøver skal ikke gi punkter i to fløyer (utenom unntaket i utstikket), og oversiden skal være kontinuerlig.
- **Regresjon:** Slettningsbu, Utebod, `visuell_tak.py` og `test_runde5` skal gi samme `sceneFaces`, `hlr`-linjer og IFC-mengder som før innen 1 mm. Det raske sporet skal sørge for det.
- **Uten polygon-clipping:** testene kjøres også uten biblioteket, og skjæringen skal gi samme resultat.
- **IFC:** `ifcopenshell.validate` gir 0 feil, og alle produkter har geometri.
- **Mus og tastatur:**
  - R, S til Mønelinje, klikk på to veggmidtpunkter, Enter
  - tredje klikk på raftet
  - Tab, Backspace, Esc og Ctrl+Z underveis
  - grep
- **MCP:** `test_mcp.py` med `addRoof {ridge}` og `DNTTegn.roof`.
- **Visuelt:** `visuell_tak.py` får L, T og ark i 3D og på fasadene.
- **Til slutt:** alle eksisterende `test_*.py` kjøres. Deretter en testrunde med uavhengige testere, som tidligere.

## 12. Faser

**Fase 0. Avklaringer (liten)**
- Svar på spørsmålene i avsnitt 14.
- Egen gren `tak-vinkel`. Den flettes inn etter at testfasen er avsluttet (spørsmål 6).

**Fase 1. Vinkelhus (første leveranse, cirka 6 til 7 dager)**
- `roofFrame` med mønelinje, bredde fra veggene og `w`, og ender mot vegg eller inn i en annen fløy.
- `roofGeo` med skjæring, raskt spor og `roofCheck`.
- 3D, `wallTop`, `sceneFaces` (fasader, snitt, PDF, DXF), plan og takvisning.
- IFC med én `IfcRoof` per fløy (brep når den er skåret).
- API: `addRoof`/`updateRoof` med `ridge`, `w` og `lvl`, og `DNTTegn.roof`. Verktøyet Mønelinje med to klikk og Enter.
- Ferdig når `test_tak_vinkel.py` (L, T, U, fløy med lavere møne) og alle gamle tester gir OK.
- Gir verdi med en gang: L-, T- og U-hytter kan tegnes riktig både med mus og gjennom Claude.

**Fase 2. Ark og takopplett (cirka 3 dager)**
- Fløy uten vegger med klikk på raftet, sprang i veggtoppen (laget 8. desember 2026), arkvegger og hull i hovedtaket.
- Grep på mønelinjen (laget 8. desember 2026), og «Gjør om til fløyer» for gamle tak som overlapper.
- Tekking klippet, koter og materialtekster.

**Fase 3. Valm, halvvalm og forslag (cirka 3 dager)**
- `ends` med ekstra plan per ende, også i 3D, ark og IFC. Valm er laget 8. desember 2026, flyttet fram fra fase 3 etter ønske fra JLo (L-huset hans). Det gjelder fløyer og vanlige saltak: `ends:{a,b}` med gavl eller valm, valmflaten med samme vinkel som sidene og raftet rundt enden, grater (`grat`), flater i samme plan fra to fløyer uten strek mellom seg (sømmer), endeveggen under valmen uten gavltrekant, tekking på valmflatene, IFC `HIP_ROOF` med brep, og lister i panelet. Test i `tests/test_valm.py`. Halvvalm gjenstår.
- Automatisk forslag til fløyer når man klikker eller trykker U på et hus som ikke er rektangulært. Rettvinklet fotavtrykk deles langs den lengste veggen, og fløyene får gavl på endene.

**Fase 4. IFC-aggregat og pynt (cirka 2 til 3 dager)**
- `IfcRoof` per gruppe med `IfcSlab .ROOF.` per flate, etter svar fra rådgiver.
- Hjelp, skjermbilder (`tutorial_utebod.py` hvis paletten endres) og testrunde.

Sum: cirka 14 til 17 dager. Erfaringen fra testrundene tilsier at man bør regne med det øvre tallet.

## 13. Risiko

| # | Risiko | Tiltak |
|---|---|---|
| R1 | Skjæreregelen er ikke bevist for tre eller flere fløyer som overlapper delvis. | `roofCheck` etter hver beregning med uskåret fløy og melding ved feil, og egenskapstesten med 200 kombinasjoner. |
| R2 | Flater som ligger inntil hverandre, kan gi z-kamp i `hlr`, så korte kanter blir borte eller dobbelt (nøklene er rundet til 0,1 mm). | Sideflater langs kilrenner deles av begge fløyene. Testen sjekker at kilrennesegmentet finnes nøyaktig én gang på fasaden. |
| R3 | Bredden fra veggene bommer ved karnapp og sprang. | Meldingene `bredde` og `midt`, fast `w` i panelet, og klikk på raftet. |
| R4 | To fløyer på linje med samme vinkel gir en skjøt på flaten. | Melding `skjot` med råd om å tegne én fløy. |
| R5 | `wallProfile` med sprang kan gi feil polygon når en åpning ligger ved spranget. | Egen test med vindu i arkfronten. Åpningen kappes mot den laveste av zL og zR. |
| R6 | Endringen berører filer som nettopp er stabilisert i testrundene. | Egen gren, raskt spor for alle tak uten mønelinje, og regresjonstest på hele eksempelsamlingen før fletting. |
| R7 | Mønet følger ikke veggene når de strekkes, unntatt ender med `ref:{wm}`. | Festing til veggmidtpunkt er standard i verktøyet og API-et. Ender uten ref gir et punkt i `notes`. |
| R8 | Valm over skrå eller uregelmessige hjørner kan ikke lages. | Står i `docs/known-bugs.md`. Straight skeleton kan bli en senere plan hvis det trengs (spørsmål 1). |
| R9 | Høyden på pipa over taket er et regelkrav. | Tillegget står som en innstilling merket **må kontrolleres**, med samme merknad som for Jøtul F 602. |

## 14. Åpne spørsmål til JLo

1. **Holder rettvinklede fløyer med symmetrisk saltak, pulttak eller flatt tak, eller trengs en fri ytterkant med skrå hjørner og valm rundt (straight skeleton)?** Anbefalt: fløyer nå. Skjelettet tas bare opp igjen hvis en konkret hytte trenger det.
2. **Er det greit at S i takverktøyet går rundt «mønet langs, mønet på tvers, tegn mønelinje», i tillegg til knappen Mønelinje?** Anbefalt: ja. Det følger regelen om at S gir side eller måte, og det trengs ingen ny bokstav (E og H er satt av til trapp og utsparing).
3. **Hva skal skje ved klikk eller U på et hus som ikke er rektangulært?** Anbefalt: i fase 1 som i dag (boks rundt veggene) med melding om å tegne mønelinjer. I fase 3 et automatisk forslag med gavl på endene av fløyene, ikke valm.
4. **Skal arksider og arkfront på et takopplett lages automatisk som 150 mm flater, mens arken i flukt med fasaden tegnes med en egen, høyere vegg?** Anbefalt: ja til begge.
5. **Holder én `IfcRoof` per fløy (som i dag, med brep når den er skåret) til rådgiverne, eller trengs `IfcRoof` med én `IfcSlab ROOF` per takflate?** Anbefalt: én per fløy i fase 1. Sjekk med én rådgiver før fase 4.
6. **Når skal arbeidet gjøres?** Anbefalt: på egen gren nå, mens PWA venter på testing av MCP og innspill. Flettes inn først når testfasen er avsluttet, i tråd med avtalen om bare kritiske feil i testfasen.

### Svar fra JLo 8. desember 2026

1. Fløyer (rettvinklede fløyer med mønelinje). Fri ytterkant med straight skeleton lages ikke nå.
2. Ja, S går rundt mønet langs, mønet på tvers og tegn mønelinje, i tillegg til knappen Mønelinje.
3. Ikke besvart, anbefalingen følges: i fase 1 som i dag med melding om å tegne mønelinjer, automatisk forslag i fase 3.
4. Ja til begge: takopplett lages automatisk, ark i flukt tegnes med en delt fasadevegg.
5. Ikke besvart, anbefalingen følges: én `IfcRoof` per fløy i fase 1.
6. Rett i `main` nå (ikke egen gren). Arbeidet starter med fase 1.

Svar 8. desember 2026, senere samme dag: av det som gjenstår av fase 2 og 3 skal sprang i veggtoppen og grep for å dra mønet lages nå. Arker og takopplett og forslag til fløyer ved U venter. Halvvalm skal ikke lages.

## 15. Kilder

- Kode: `src/02_core.js`, `028_found.js`, `029_clad.js`, `03_plan.js`, `04_tools.js`, `05_panels.js`, `06_3d.js`, `07_io.js`, `08_sheet.js` og `01_head.html`, lest 8. desember 2026.
- Designforslagene «tegnet raft og takstreker», «vektet straight skeleton» og «fløyer som skjæres mot hverandre», 8. desember 2026.
- Felkel og Obdržálek (1998), «Straight Skeleton Implementation», bare som grunnlag for vurderingen i avsnitt 2.
- buildingSMART IFC4: IfcRoof, IfcSlab (PredefinedType ROOF), IfcFacetedBrep og IfcRelAggregates. Slås opp i skjemaet som følger med IfcOpenShell før fase 4.