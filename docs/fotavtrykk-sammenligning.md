# Fotavtrykk: gammel og ny metode

Tabellen er laget av `python tests/sammenlign_fotavtrykk.py` (trinn G i `docs/plan-forenkling.md`), og vurderingene er skrevet for hånd her.
Skriptet skriver ikke denne filen: tabellen, `avvik.json` og bildene havner i `tests/ut/fotavtrykk_sammenligning/` (ikke i repoet): veggene grå, gammel ytterkant rød, ny blå. Avvik = ulikt antall hjørner, største avstand mellom ringene over 1 mm,
eller bare én metode gir fotavtrykk. Areal i m² (ny minus gammel), avstand i mm.

Veggsett regnet: 258. Like (innen 1 mm, samme antall hjørner): 254. Uten fotavtrykk i begge: 0. Avvik: 4.

| Nr | Kilde | Vegger | Hjørner før | Hjørner nå | Areal endret | Største avstand | Vurdering | Bilde |
|---|---|---|---|---|---|---|---|---|
| 1 | test_fotavtrykk #90 | 8 | 5 | 4 | 0.0 | 0.0 | Godtatt. Samme figur. Den gamle hadde et overflødig punkt på rett linje (3125, 4125) i innhakket like bredt som veggtykkelsen | avvik_001.png |
| 2 | test_fotavtrykk.py | 6 | 4 | 8 | 0.02 | 100.0 | Godtatt, grensetilfelle bare i kontrolltest. Halvferdig kasse rundt et ytterhjørne (2 av 4 vegger, mens testen tegner). wallCore regner de korte veggene som en del av bygget (inNode), og nå kommer de med i omrisset. Ferdig kasse er lik | avvik_002.png |
| 3 | test_fotavtrykk.py | 7 | 4 | 8 | 0.055 | 141.4 | Godtatt, som nr. 2 (3 av 4 vegger) | avvik_003.png |
| 4 | test_tak_grep.py | 7 | 7 | 6 | 0.0 | 0.0 | Godtatt. Samme figur. Den gamle hadde et overflødig punkt på rett linje (12000, 6000) der to vegger møtes på linje | avvik_004.png |

Kjøres skriptet igjen, sammenlignes `tests/ut/fotavtrykk_sammenligning/avvik.md` med tabellen over. Kjørt på nytt etter kontrollen
(9. desember 2026, med bitene samlet per bygg): 260 veggsett, de samme fire avvikene. Antall veggsett kan variere med én eller to mellom kjøringer,
fordi noen tester tegner med mus og tastatur.

## Konklusjon (9. desember 2026)

- Alle bygg i eksemplene (Slettningsbu, Utebod, JLos L-hus) og alle ferdige bygg i testene gir samme ytterkant som før, innen 1 mm og med
  samme antall hjørner. Det gjelder også laft med laftehoder, vegger forbi hjørnet, sprang, skrå hjørner, karnapp, glipe i hjørnet,
  knekk på få grader, innhakk og tilbygg.
- De fire avvikene er godtatt: to er samme figur uten et overflødig punkt, og to er en halvferdig kasse mens testen tegner.
- Første utkast av den nye metoden ga 17 avvik. De ble rettet i den nye metoden (gjæring mot veggen på tvers, nærmeste vegg, glipe i hjørnet),
  ikke med spesialregler for enkelttilfeller.
- Referansen `tests/ref/fotavtrykk.json` er laget på nytt. Forskjellene der er startpunktet på ringen og avrunding under 0,1 mm (areal under
  0,0001 m²), i tillegg til avvik nr. 1.

## Avvik funnet i kontrollen, utenfor testene

- **To bygg med ytterflatene helt inntil hverandre** (hus 0..6000 og anneks 6250..10000, flatene møtes i x = 6125) ble ett fotavtrykk når
  `footprint` fikk veggene til begge, fordi unionen slår sammen biter som berører hverandre. Rettet: bitene samles per bygg (knutepunktene
  de henger sammen i) før unionen, og det største bygget gis, som før (6250 x 4250, 26,56 m²).
- **Spisse hjørner under ca. 29 grader** får en avskåret spiss: gjæringen begrenses til 4 ganger største halve veggtykkelse, ellers kappes
  enden rett av. Trekant (0,0)-(8000,0)-(0,1500) i yv: gammel 4 hjørner, ny 5, samme ytre mål og areal. Godtatt, neppe aktuelt for
  DNT-hytter (ført i `docs/known-bugs.md`).
