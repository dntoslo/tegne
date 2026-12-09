# Dører, vinduer og åpning uten dør

- Åpninger følger veggen. `offset` = senter fra veggens `a`, `hand` L/R = hengsel ved j1/j2 langs veggen, `swing` ±1 = side av veggnormalen. Vindu `hand` er «sett utenfra». I lukkede hus med yttervegger mot klokka er `hand` L = hengsel til venstre sett utenfra og `swing` 1 = slår inn.
- Kledning og vinduer rettes opp av programmet i lukkede hus. Dører gjør det ikke, de følger a→b (valgt av JLo). `apiAfter` advarer for dører i yttervegger som går med klokka.
- Flyttes et veggendepunkt (også når en nabovegg flyttes), blir dører, vinduer og T-vegger stående: `keepOpenings()` og `applyT` med `me` (enden som flyttes, se `tJoinsEnd`) holder avstanden fra den andre enden fast, så veggen strekkes mellom noden og nærmeste brudd. Når hele verten flyttes eller roteres, følger T-veggene med forholdsmessig.
- S = side (`sideKey`: dørens hengsel og slag `doorPos`, vinduets hengsel).
- Dører: tett, glassfelt, snippvindu, fyllinger. Vinduer: hengsling, fag, sprosser, ramme, forhåndsvalg, åpningssymboler. Regel: ikke flere varianter nå.
- `updateOpening` kontrolleres som `addOpening` (`openCheck`, også ukjente nøkler i `win` og `door`).

## Åpning uten dør

- `kind:'door'` med `door.style:'aapning'` (`DOOR_STYLES`, `isGap(o)` i 02). Dørens mål, ingen karm, blad eller slag.
- Planen tegner overkanten stiplet (SKJULT på arket), men ikke når åpningen går helt opp (`openThru`, `thru` fra `wallProfile`).
- Går den i full høyde under flat veggtopp, deler `wallProfile` veggen i biter (`parts`, `clipS`, en dør får fortsatt stripen på 2 mm som karmen dekker), og `wallMesh`, `sceneFaces` og `wallPatternSegs` tegner hver bit.
- `buildOpening` (06) lager bare en usynlig flate i hullet (`gapPane`, `userData.pane`, kan velges med klikk i 3D og fasadene, valgt: rødt omriss og svak rød flate i 3D), og karmflaten i `sceneFaces` (08) hoppes over. IFC har bare IfcOpeningElement (ingen IfcDoor).
- S og Q gir melding (`GAP_TURN`), `apiAfter` advarer ikke om tegneretningen.
- MCP: `door.style` `aapning` i `dnt_tegn_apning`.
- Test: `tests/test_apning_uten_dor.py` (testkroken `DNTTegn._scr3(x,y,z)` gir skjermpunktet i 3D-vinduet).
