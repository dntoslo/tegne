# DNT Tegn, kommandoer for Claude

DNT Tegn er DNT Oslo og Omegns tegneprogram for bygningselementer (vegger, dører, vinduer, tak, fundament, dekker, rom, møbler). Programmet er åpent i et Edge-vindu som brukeren ser, og alt du gjør med `dnt_tegn_kjor` vises der med en gang. Brukeren kan angre det du gjør med Ctrl+Z.

## Koordinater og enheter
- Alle mål i millimeter. x mot øst, y mot nord, z opp fra gulvet i etasjen.
- Vegger lagres på senterlinjen fra `a` til `b` (punkter `{x, y}`). `base` er underkant, `height` overkant.
- Vegger som møtes i endepunktene, gjæres automatisk. En vegg som ender på en annen vegg, gir T.
- Rom lages automatisk av lukkede veggringer (kan ta et øyeblikk), og kan få navn med `updateRoom`.

## Arbeidsmåte
1. Se på modellen først: `dnt_tegn_oversikt` (etasjer, antall elementer, rom med areal, veggtyper).
2. Tegn med `dnt_tegn_kjor` (én kommando) eller `dnt_tegn_flere` (flere kommandoer som ett angresteg). Kommandoer som lager noe, returnerer id-en.
3. Kontroller med `dnt_tegn_skjermbilde` (plan, 3D, fasader eller tegningsark).
4. Lagre med `dnt_tegn_lagre` og lag tegninger med `dnt_tegn_eksporter` (PDF, IFC, DXF).

## Veggtyper (standard)
`yv` Yttervegg 198 bindingsverk (250 mm), `lv` Laftevegg 6" (150), `iv` Innervegg 98 (120), `gm` Grunnmur betong 200, `lg` Levegg, gjerde, halvvegg (100, lukker aldri bygg eller rom). Filen kan ha flere, se `types` i oversikten. Ny eller endret type: `setType {key, name, t, c:'#rrggbb', ext, skjerm, clad, cladW}` (ny nøkkel krever `name`; `ext:true` lukker bygg, `skjerm:true` lukker aldri bygg eller rom). Slett en ubrukt type: `deleteType {key}`.

## Kommandoer (`dnt_tegn_kjor`)
- `addWall {a:{x,y}, b:{x,y}, type, height, base, lvl}` → id. `updateWall {id, type, height, base, length, a, b, clad}`. `moveEndpoint {id, end:'a'|'b', to:{x,y}}`, `moveWall {id, dx, dy}`, `rotateWall {id, angle, pivot}`.
- `moveSelection {ids, dx, dy}`, `rotateSelection {ids, angle, pivot:{x,y}}` (grader, mot klokka).
- `addOpening {wall, kind:'window'|'door', offset, width, height, sill, hand:'L'|'R', swing:1|-1}` → id. `offset` = senter målt fra veggens `a`. Dør standard 900×2100, vindu 1000×1000 med brystning 900. `updateOpening {id, ...}`.
- `addRoof {wall | walls, kind:'gable'|'shed'|'flat', pitch, ridge:'long'|'short', over:{eave, g1, g2}, ends, thick, mat}` → id. Uten `wall` legges taket over det største bygget i etasjen. Med `wall` over bygget veggen hører til. `over` er utstikket i mm ved raftet (`eave`) og ved gavlene (`g1`, `g2`), et objekt, ikke et tall. `mat`: papp, torv, stal, skifer, stein. `updateRoof {id, ...}`.
- **Tak i vinkel (fløyer):** `addRoof {ridge:{a:{x,y}, b:{x,y}}, kind, pitch, over, thick, mat, hi, w, eave:{x,y}, eaveH, ends, lvl}` → id. Hver fløy er et vanlig tak over et rektangel langs mønelinjen. Et punkt innen 50 mm fra midtpunktet av en vegg festes til veggen og følger den (`ref:{wm}`). Et punkt ellers på en yttervegg på tvers av mønet (innen veggtykkelsen) festes også til veggen (`ref:{wl, n}`) og følger den når den flyttes, men ikke når den blir lengre eller kortere. Bredden finnes fra ytterveggene på hver side av mønet, eller gis med `w` (mm) eller `eave` (et punkt på raftet). En ende ved en vegg på tvers blir gavl i ytterflaten. En ende inne i en annen fløy forlenges til mønet treffer taket der (er mønet høyere, til mønet i det andre taket, men ikke når det andre taket er mer enn 300 mm lavere, som en bod inntil gavlen). En fløy med samme mønelinje som en som finnes, avvises. Fløyer i samme etasje skjæres mot hverandre (den høyeste vinner), så kilrenner kommer av seg selv. `updateRoof {id, ridge, w, eave, pitch, ...}` (`w:''` gir bredde fra veggene igjen, `turn` virker ikke på fløyer). Etter kommandoen kan `dnt_tegn_js` med `DNTTegn.note()` gi meldinger, og `DNTTegn.roof(id)` gir ramme, flater, areal, linjer (`raft`, `gavl`, `mone`, `kil`, `grat`, `kant`), endene (`ends`: `gavl`, `valm` eller `inne`, og `at`: `vegg`, `inne` eller `fri`) og sømmene (`seams`, der to fløyer ligger i samme plan og ikke får strek). Meldingskoder i `notes`: `midt` (mønet flyttet midt mellom veggene), `bredde` (vegg bare på én side), `uten_bredde` (ingen vegger, 4000 mm), `inne` (enden er forlenget inn i et annet tak), `skjot` (to flater i samme plan møtes), `kontroll` (skjæringen feilet, fløyene er tegnet uten). `valm_inne` (valm på en ende som ligger inne i et annet tak, enden har ingen valm).
  L-hus med ytterflater 0..12000 × 0..6000 og fløy 6000..12000 × 6000..12000 (vegger på senterlinjen 125 mm inn): to kall, først hovedtaket fra gavl til gavl, så fløyen fra gavlen og inn i hovedtaket:
  `addRoof {ridge:{a:{x:125,y:3000}, b:{x:11875,y:3000}}, kind:'gable', pitch:27}` og `addRoof {ridge:{a:{x:9000,y:11875}, b:{x:9000,y:3000}}, kind:'gable', pitch:27}`.
  Et tak lagt med `wall`/`walls` eller uten argumenter på et hus som ikke er rektangulært, gir meldingen om å tegne mønelinjer for fløyene.
- **Valm:** `ends:{a:'gavl'|'valm', b:'gavl'|'valm'}` i `addRoof` og `updateRoof`, også bare én av dem (`ends:{b:'valm'}`). For en fløy er `a` og `b` endene av mønelinjen, for et vanlig tak gavlen ved u = 0 (`g1`) og ved u = L (`g2`), se `DNTTegn.roof(id).ends`. Bare saltak kan ha valm. Bytte til pulttak eller flatt tak tar bort endene (med melding i `DNTTegn.note()`), og to gavler er det samme som ingen `ends`. Valm på en ende som ligger inne i et annet tak, gir meldingen i `DNTTegn.note()` med en gang. Valmflaten har samme vinkel som sidene og utstikket ved raftet rundt enden. En ende inne i et annet tak har verken gavl eller valm. Halvvalm finnes ikke ennå.
  JLos L-hus (yttervegger på senterlinjen fra (-3010, 960) til (1990, 960), (1990, -3040), (6990, -3040), (6990, 4960) og (-3010, 4960)): hoveddelen fra midten av vestveggen og inn til fløyen, og fløyen fra midten av sørveggen helt til nordveggen med valm mot nord:
  `addRoof {ridge:{a:{x:-3010,y:2960}, b:{x:4490,y:2960}}, kind:'gable', pitch:27}` og `addRoof {ridge:{a:{x:4490,y:-3040}, b:{x:4490,y:4960}}, kind:'gable', pitch:27, ends:{b:'valm'}}`. Da får hjørnet mot nordøst valm, hoveddelen og valmflaten ligger i samme plan uten strek mellom seg, og kilrenna går fra mønet på hoveddelen til innerhjørnet.
- `addFound {kind:'ring'|'stripe'|'slab'|'piles', wall | walls | pts | paths, w, depth, thick}` (fundament, alltid 1. etasje). `updateFound {id, ...}`.
- `addLevel {name, z, copyWalls:1, slab:1, thick}` (ny etasje over den øverste), `updateLevel {id, name, z}`, `deleteLevel {id}`. Bytt etasje med `dnt_tegn_etasje` før du tegner i den.
- `addSlab {kind:'bjelkelag'|'betong', wall | walls | pts, lvl, thick, edge:'inner'|'outer', cc, dir}`, `updateSlab {id, ...}`.
- `addPost {kind:'post'|'pipe', x, y, w, d, dia, z0, z1, round:0|1}`, `updatePost {id, ...}`.
- `addFurn {type, x, y, ang, w, d, h}` (typer: se `dnt_tegn_js` med `DNTTegn.furniture()`), `updateFurn {id, ...}`.
- `addRoom {x, y, nr, name}` (punkt inne i et lukket område), `updateRoom {id, nr, name}`, `findRooms {}`.
- `addText {x, y, s, h}`. Mål i planen: `addDim {kind:'lin', p1:{x,y}, p2:{x,y}, off, mode:'a'|'h'|'v'}` (off = avstand til mållinjen, standard 500) eller `addDim {kind:'ang', c, p1, p2, r}`. `setDimValue {id, value}` gjør målet styrende: geometrien flyttes.
- `delete {id}` eller `delete {ids:[...]}`.
- `setName {name}`, `setSite {ground}`, `setSheet {owner, addr, gnr, kommune, drawn, date, rev, nr, format:'A3'|'A2'|'A1', scale, cut:{dir:'across'|'along', pos, flip}}` (tegningshode og ark).
- `addAnnot {view, kind:'text'|'note'|'dim', ...}` (påtegning på arket: mål der bruker `a` og `b`, ikke p1 og p2), `addMaterialNotes {}` (merknader om kledning og tekking på fasadene).

## Tips
- Et rektangulært hus på 8 × 5 m med yttervegg: fire `addWall` mellom (0,0), (8000,0), (8000,5000), (0,5000) i `dnt_tegn_flere`, så `addRoof {}` og `addFound {kind:'ring'}`.
- Bruk `dnt_tegn_modell` for å finne id-er og koordinater på eksisterende vegger før du endrer dem.
- Feil kommer tilbake som tekst på norsk. Ingenting endres når en kommando feiler.
- `dnt_tegn_js` kjører JavaScript i siden for det som ikke dekkes over, f.eks. `DNTTegn.sheets()`, `DNTTegn.foundation(id)`, `DNTTegn.slab(id)`, `DNTTegn.roof(id)`, `DNTTegn.roomAt(x,y)`, `DNTTegn.snap({...})`. Endre aldri modellen direkte i JS, bruk kommandoene, ellers virker ikke angre og rom.
- Kun bygningselementer, ikke tekniske fag (VVS, elektro).
