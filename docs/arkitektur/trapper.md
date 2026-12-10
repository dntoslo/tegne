# Trapper og utsparinger i dekker

Kode: `src/0298_stair.js` (bare deklarasjoner). Bakgrunn og JLos svar: `docs/plan-trapper-utsparinger.md` (avsnitt 14). **Frys:** trappetyper utover rett trapp og repos (bratt, stige, ute) og TEK17-kontrollen utvides ikke før tallene er kontrollert. Kritiske feil rettes. Svingt trapp og rekkverk mangler (`docs/known-bugs.md`).

## Utsparinger (`M.slabOpenings`, k `sopen`, id `u…`)

- `shape` rect (`x, y` = senter, `w` langs `ang`, `d`) eller poly (`pts`), eller koblet til en trapp (`stair`) eller pipe/stolpe (`post`, `clear` 50 mm, 24-kant).
- Hullet ligger i `lvl` (gulvdekket i etasjen), `openingRing`, `openingSlabs`, og `slabCut` trekker det fra dekket i `slabSolids` (polygon-clipping; kaster den en feil, bare hull helt inne).
- `postHoleLvl` finner etasjen der pipa går gjennom gulvet, og `postThrough` gjør hullet tomt (ring null) når pipa ikke lenger går gjennom gulvet i sin etasje (`updatePost` sier fra).
- `slab` på et hull binder det til ett dekke i samme etasje (`opOnSlab`: et slettet dekke gjør hullet ubundet).
- Flyttes et koblet hull alene, løsrives det (`sopenDetach`, en trapp får `hole:0`).
- Grep på hull: `GRIP.sopen` (0296, ikke på trappens hull). Hull som følger en trapp eller pipe, er ikke med i Ctrl+A og vindusmarkering.
- IFC: IfcOpeningElement med IfcRelVoidsElement.

## Trapper (`M.stairs`, k `stair`, id `e…`)

- `x, y` = midt på første opptrinn, `ang` = retningen opp, `lvl` → `to` (etasjen rett over, `stairOk` avviser `to` forbi en etasje, `migrate` retter eldre filer), `n` og `going` auto eller tall.
- `kind` (`STAIR_KINDS`, `STAIR_KIND` med standard per type):
  - straight.
  - L og U: to løp med repos, `side` L/R sett oppover, `n1` opptrinn før reposet, `land` dybden, i L også `lw` bredden på tvers (det som er bredere enn løpet ligger på svingsiden), `gap` trappeøyet i U.
  - bratt og stige: åpne trinn mellom vanger, auto inntrinn fra 60° og 75°, regelprofil `unntatt` når trappen ikke har egen (`stairRule`).
  - ute: fra terrenget (`z0:'terreng'` = `M.site.ground`), opp til en plattform `land` × `lw` i samme etasje, `to` = `lvl`, `x, y` = midt på plattformens kant mot veggen. Et punkt inne i en vegg på tvers flyttes ut til ytterflaten (`stairWallFace`, også i verktøyet). `setSite ground` avvises når en trapp med `z0:'terreng'` ikke lenger går 300 mm opp (`stairOk`).
- Bytte av `kind` til eller fra ute setter `z0`, `z1`, `land` og `lw` tilbake.
- Høyden går til overkanten av dekket over (`top` på dekkene trappen kommer opp på) pluss `z1`.
- `stairGeom` regner alt: H, n, R, G, løpene `F` med egen ramme, reposet `lnd`, plattformen `plat`, omrisset fra `stairRing`, dekket over `U`, hullet fra `sk` der fri høyde ellers blir for liten, `headroom`, plansnittet `sc` ved `PLAN_CUT` 1200.
- `stairSync` lager og holder hullet i `to`.
- `stairChecks` mot `STAIR_TEK` og `STAIR_RULES` (boenhet, generell, flere, uu, unntatt; prosjektets `M.site.stairRule`, standard generell, kan overstyres med `rule`), `kontrollert:false` til JLo har sjekket tallene. Foten i en utsparing i gulvet gir avviket `fot` (`stairFootHole`), og `land` i profilen flere nevnes som ikke kontrollert (`repos_lengde`).
- `stairPlan` gir plansymbolet per løp (pil opp, repos og plattform, OPP/NED, stiplet over snittet med skrå bruddlinje, «13 opptr. 181/260», utenfor langs sidene når teksten ikke får plass i løpet) til lerretet og arket.
- `stairParts` gir delene som prismer (løp, repos, plattform, vange, trinn) til 3D, snitt og IFC. IFC: IfcStair (`.STRAIGHT_RUN_STAIR.`, `.QUARTER_TURN_STAIR.`, `.HALF_TURN_STAIR.`, stige `.USERDEFINED.` med ObjectType Stige) uten egen geometri samler IfcStairFlight per løp, IfcSlab `.LANDING.` og IfcMember `.STRINGER.`.
- Ugjennomsiktige (10. desember 2026): `stairsOn(lv)` gir trappene fra etasjen under først. `drawStairSym` og `viewPlan` fyller `stairArea` med papirfarge før strekene, så trappen som starter i etasjen dekker den under. Planen tegner trapper, utsparinger og så møbler.

## Verktøy

- E trapp (plan): to klikk eller skrevet lengde, L og U tre klikk der skrevet lengde er første løp, Tab = type, S = klikklinje, Q dreier og S snur en valgt trapp.
- H utsparing (dekkevisningen): to klikk eller `b;d`, S frihånd, klikk på pipe, Tab formål.

## API

- `addStair {x, y, kind:'straight'|'L'|'U'|'bratt'|'stige'|'ute', ang, lvl, to, w, n, rt, going, waist, rail:'both'|'L'|'R'|'none', rule, hole, clear, z0, z1, label, side, n1, land, gap, lw}`.
- `updateStair {id, …, turn:1, flip:1}`: turn snur med samme fotavtrykk (L og U får foten i toppen og motsatt sving, `n1` blir auto når det er det auto gir, L bytter `land` og `lw`, avvises for ute). flip speilvender svingen.
- `addSlabOpening {x, y, w, d, ang, purpose:'trapp'|'pipe'|'luke'|'annet', lvl}`, `{pts}` eller `{post, clear}`, `updateSlabOpening {id, …, free:1}`. `setSite {stairRule}`.
- Hjelpere: `stair(id)` (tallene, hullet, `checks`, `avvik`, `text`), `slabOpening(id)` (`pts`, `m2`, `slabs`, `follows`) og `stairRules()`. MCP: `dnt_tegn_trapp`, `dnt_tegn_utsparing`.
- Tester: `tests/test_trapp.py`, `tests/test_utsparing.py`, `tests/test_trapp_kontroll.py` (kontrollfunnene), `tests/test_trapp_typer.py` (typene).
