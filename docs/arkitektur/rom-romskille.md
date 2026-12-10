# Rom og romskiller

Kode: `src/025_rooms.js`.

## Rom

- Rom = hull i unionen av veggpolygonene (polygon-clipping, `roomRegions`). `syncRooms()` kjøres i hver kommando og transaksjon.
- Veggtypen `lg` (`skjerm`) deler aldri rom (`roomRegions` hopper over `skjerm`). Tab på en valgt vegg (`cycleSel`) hopper over skjermtyper, så rom ikke slås sammen underveis.
- Rom deles av veggene, ikke av åpningene.
- Rom nummereres per etasje (`floorNo`, `nextRoomNr`, se `etasjer.md`). Automatiske rom med nettoareal, IfcSpace i IFC.
- `syncRooms` legger rom som slås sammen i en etasje med romskiller (eller med navn) i `roomsGone`, og `goneNote` gir meldingen.
- API: `addRoom`, `updateRoom`, `findRooms`, hjelper `roomAt(x,y,lvl)`. Romnavn på arket åpnes med dobbeltklikk.
- Test: `tests/test_rom.py`.
- `lab` {x, y}: romteksten flyttet fra `g.label` (midten), `roomLabelAt(r,g)`. Dras i Velg (`hitLabel`): romteksten går foran møbler, trapper, utsparinger, fundament og dekker under den, ikke foran vegger, åpninger, stolper, tekst og mål.

## Romskiller (`M.roomSplits`, k `rsplit`, id `k…`, `{pts, lvl}`)

- Deler et rom uten vegg. `roomRegions` legger `splitStrips` (1 mm brede striper, frie ender forlenget 2 mm) inn i unionen av veggene, så hver del blir et rom (eget nummer, areal, IfcSpace).
- `splitPts` sjekker punktene (minst 2, lukket = samme første og siste punkt med minst 3 hjørner, minst 100 mm). `splitDivides` og `splitNote` gir melding når linjen ikke deler. `splitSegs` gir delene utenfor veggene (stiplet i planen, `drawRoomSplits`, og på arket, laget ROMSKILLE i DXF bare når det brukes). `splitInfo` gir `DNTTegn.roomSplit(id)`.
- `syncRooms` holder rompunktet i nærmeste del innen 5 mm (navnet blir stående når linjen går gjennom punktet).
- `splitRooms` ser etter rom langs hele linjen (hver 100 mm), så et romskille gjennom en innervegg får med alle rommene.
- Romskillet følger veggene: `splitSnap` tar vare på veggene og hver åpne ende som ligger i en vegg eller på et annet romskille, og `splitFollow` flytter enden langs romskillets egen retning til samme avstand fra veggflaten når veggen er endret (flyttet, dreid, nytt endepunkt, ny lengde, ny tykkelse). Det kjøres av `cmdRun` (run, runBatch, `DNTTegn.batch`), `endTx` og under drag og flytting (`txSplit` fra `beginTx`). Romskiller som kommandoen selv endret, står. Kandidat til forenkling (punkt 2 i `docs/plan-forenkling.md`).
- Flyttes eller dreies hele huset, følger romskiller og rompunkter som ligger helt i det, som en helhet (`groupRigid` i `prepGroup`).
- Verktøyet `rsplit` (J, plan) bruker `fdraw` (`fdAny`): punkter som frihånd, klikk på første punkt lukker, verktøyet står etterpå. Festingen tar med punkter og linjer på romskiller (`skille`) og runder koordinaten linjen går mest langs til 10 mm (`onLineRound`). Romskillet under musa i Velg blir rødt (`hover.splitId`, testkroken `DNTTegn._hoverSplit`).
- Ikke i 3D, fasader og IFC.
- API: `addRoomSplit {pts, lvl}` (melding når den ikke deler), `updateRoomSplit {id, pts}`, hjelper `roomSplit(id)` (`deler`, `rom`, `length`, `closed`). MCP: `dnt_tegn_romskille`.
- Test: `tests/test_romskille.py`.
