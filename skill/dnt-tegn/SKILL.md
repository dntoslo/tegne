---
name: dnt-tegn
description: Tegner bygg i DNT Tegn (DNT Oslo og Omegns tegneprogram for bygningselementer) uten MCP-server, og gir PDF med plan, snitt og fasader, IFC eller DXF. Bruk skillen når noen ber om å tegne en hytte, bu, bod, uthus, anneks eller et annet bygg med DNT Tegn, vil ha byggesøknadstegninger fra mål, eller laster opp en .dnt.json og ber om endringer eller PDF. Ikke for tekniske fag (VVS, elektro).
---

# DNT Tegn i sandkassen

Programmet kjøres skjult i Chromium med `scripts/tegn.py`. Programmet og bibliotekene ligger i `app/`, så siden trenger ikke nett.

## Arbeidsflyt

1. Første gang i en samtale: `python scripts/tegn.py sjekk`. Feiler den, vis brukeren rapporten og stopp. Er et domene stengt, si hvilket, hva det trengs til, og at Petter må åpne det for organisasjonen.
2. Skriv stegene som JSON (liste med `{"cmd": ..., "args": {...}}`) til en fil, og kjør
   `python scripts/tegn.py kjor steg.json --navn "Navn" [--inn forrige.dnt.json] [--ifc] [--dxf]`.
   Alle stegene er ett angresteg, alt eller ingenting. `"$n"` i et argument er resultatet (id-en) fra steg n, talt fra 1.
3. Les svaret: `feil` (ingenting ble endret), `melding` og `advarsler` (ukjente argumenter blir ikke brukt), `oversikt`.
4. Se på `NAVN-plan.png` før du sier at det er ferdig. Gi brukeren PDF-en og `.dnt.json`.
5. Endringer senere: kjør med `--inn` på forrige `.dnt.json`, så tegningen fortsetter. Les modellen (id-er) fra `.dnt.json`.

Kommandoene, argumentene og et fasiteksempel står i `references/api.md`. Les den før du tegner første gang. Avsnittene om `dnt_tegn_*`-verktøyene gjelder MCP-serveren: her brukes kommandonavnene (`addWall`, `addOpening`, `addRoof` osv.) i `kjor`.

## Regler

- Mål i mm. x mot øst, y mot nord, z opp fra gulvet i etasjen. Vinkler i grader mot klokka, 0 = øst.
- Vegger ligger på senterlinjen fra a til b. Mål fra brukeren («hus 7,2 x 4,8 m») er som regel ytterflaten: legg senterlinjen halv veggtykkelse innenfor. Spør hvis det er uklart.
- Yttervegger tegnes MOT klokka som en lukket ring (b på én vegg er a på den neste). Da er utsiden til høyre for a→b.
- Dør: `hand` L = hengsel til venstre sett utenfra, `swing` 1 = slår inn. `offset` = mm fra veggens a til midten av åpningen.
- Veggtyper: yv yttervegg 250, lv laftevegg 150, iv innervegg 120, gm grunnmur 200, lg levegg 100.
- Tegningshodet settes med `setSheet` (`owner`, `addr`, `gnr`, `kommune`, `drawn`, `date`). Ikke legg inn personopplysninger brukeren ikke har gitt.
- Svar på bokmål. Ikke bruk tankestrek.
