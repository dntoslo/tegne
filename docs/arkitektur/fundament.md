# Fundament

Kode: `src/028_found.js`, verktøyet i `src/04_tools.js`. Hvilket bygg fundamentet legges under, og `foundCovers`, står i `bygg-fotavtrykk.md`. Flytting ved kjeller (`foundMove`, `foundUp`, `foundShift`) står i `etasjer.md`.

- `FOUND_KINDS`: ring (ringmur), stripe (stripemur), slab (såle), piles (peler). Knyttet til vegger og regnet ut fra dem: `footprint()` (ytterkant), `insetRing()`, `foundSolids(f)` gir prismer `{outer, holes, z0, z1}`.
- `top` tom = laveste underkant av veggene, `depth` = dybde under terreng, `thick` for såle. `foundTop` og `foundBot`, se `etasjer.md`.
- Fundament hører til den nederste etasjen (`L0()`).
- IFC: IfcFooting (ringmur, stripemur), IfcSlab BASESLAB (såle), IfcPile (peler). Fasadene viser bare det som er over terreng.
- Fundament på frihånd: `paths` (lister med punkter) i stedet for `walls`. Ringmur, såle og peler bruker `paths[0]` som lukket ytterkant, stripemur følger hver strek. Et veggfundament som flyttes alene (Flytt, dra), løsrives med `foundDetach` og blir frihånd.
- Fundamentvisningen (G): når verktøyet Fundament er aktivt, gråtones resten av planen, fundamentene tegnes fylt og kan velges og endres i panelet (med liste over alle). Klikk på en vegg som allerede har samme type, velger det som finnes i stedet for å lage duplikat. «Tegn på frihånd» (klikk punkter, Enter eller klikk på første punkt avslutter, skrevne lengder virker). M flytter valgte fundament med basispunkt uten å forlate visningen, og fundament kan dras. Fundament har ikke grep på hjørner og kanter.
- Frihånd (fundament, dekke): Enter, Esc, høyreklikk, dobbeltklikk eller klikk på første punkt fullfører (`finishFdraw`). Bytte av visning, etasje, verktøy eller frihånd av fullfører også. For få punkter eller null areal forkastes med melding. `fdDone` hindrer at andre klikk i et dobbeltklikk starter en ny frihåndsfigur.
- `apiAfter` advarer om et nytt fundament av samme type der det alt finnes et.
- API: `addFound {kind:'ring'|'stripe'|'slab'|'piles', wall (bygget veggen hører til, eller bare veggen for stripe) eller walls, eller pts/paths for frihånd, w, depth, thick, top, size, round, cc, inset}`. Uten wall/walls: det største bygget i den nederste etasjen (`L0()`, kjelleren når den finnes), og for stripemur alle yttervegger. `updateFound`, hjelper `DNTTegn.foundation(id)`.
- Test: `tests/test_fundament.py`.
