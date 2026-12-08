# Tutorial: tegn en utebod

I denne tutorialen tegner du en enkel utebod fra start til ferdig tegningsark. Det tar 10 til 15 minutter. Du lærer de viktigste verktøyene: vegger med skrevne mål, dør, vindu, tak, rom, fundament, inventar og tegningsark med merknad.

Uteboden er 3,0 × 2,4 m utvendig, med 6" laftevegger, 2,2 m vegghøyde, pulttak på 10°, én dør mot sør, ett vindu mot øst, og står på peler.

Den ferdige boden finnes også som eksempel i programmet: **Fil → Åpne eksempel: Utebod**. Du kan [laste ned tegningsarket som PDF](utebod-tegninger.pdf).

Alle mål er i millimeter. Du skriver tall rett på tastaturet mens du tegner, og trykker Enter.

## 1. Start et nytt prosjekt

Åpne programmet på <https://dntoslo.github.io/tegne/>. Klikk **Fil → Nytt blankt prosjekt**. Skriv **Utebod** i feltet Navn til høyre og trykk Enter.

![Fil-menyen](bilder/01-fil-meny.jpg)

## 2. Tegn veggene

Trykk **W** (eller klikk **Vegg**). Til høyre velger du:

- **Veggtype:** Laftevegg 6"
- **Høyde:** 2200
- **Klikklinje:** Høyre flate

Klikklinje bestemmer hvilken side av veggen du tegner etter. Når du tegner rundt bygget mot klokka (østover, nordover, vestover, sørover), er høyre flate utsiden. Da blir målene du skriver, utvendige mål.

![Veggverktøyet](bilder/02-veggverktoy.jpg)

1. Klikk et startpunkt i planen.
2. Pek mot høyre (øst), skriv **3000** og trykk Enter.
3. Pek opp (nord), skriv **2400** og trykk Enter.
4. Pek mot venstre (vest), skriv **3000** og trykk Enter.
5. Klikk på startpunktet for å lukke. Det røde kvadratet viser at du treffer punktet.

![Vegger under tegning](bilder/03-vegger-under-tegning.jpg)

Lengden vises ved musa mens du tegner. Hold **Shift** for å låse retningen. Skriver du feil tall, kan du skrive et nytt tall og trykke Enter med en gang. Da endres den forrige veggen.

Når veggene lukker et område, lager programmet et rom med nettoareal automatisk. Trykk **Esc** for å avslutte veggverktøyet og **F** for å zoome til hele tegningen.

![Ferdige vegger](bilder/04-vegger-ferdig.jpg)

## 3. Sett inn døra

Trykk **D** (Dør). Sett **Bredde** til 900 og **Høyde** til 2000. Klikk midt på sørveggen. Du ser døra i rødt der den havner før du klikker.

![Dørverktøyet](bilder/05-dor.jpg)

Døra kan snus etterpå: velg **Roter (Q)** og klikk på døra. Hvert klikk dreier hengsel og slagretning en kvart runde.

## 4. Sett inn vinduet

Trykk **N** (Vindu). Velg **Ferdig type: Sidehengslet, 1 fag**, og sett **Bredde** 600, **Høyde** 600 og **Brystning** 1200. Klikk på østveggen.

Trykk **mellomrom** for å gå tilbake til Velg. Klikk på døra eller vinduet for å endre mål, type eller plassering i panelet til høyre. Du kan også dra dem langs veggen.

![Dør og vindu](bilder/06-dor-og-vindu.jpg)

## 5. Legg på taket

Trykk **R**, eller fanen **Tak** øverst. Takvisningen åpnes med takverktøyene i stolpen til venstre. Velg **Pulttak** der (eller **Taktype** i panelet), **Takvinkel** 10 og 300 mm utstikk på takfot og begge gavler. Klikk på en av ytterveggene. Taket legges over hele bygget og følger veggene hvis du endrer dem senere.

![Takverktøyet](bilder/07-takverktoy.jpg)

Taket blir valgt, og panelet viser innstillingene. Under **Høy side** velger du hvilken side som skal være høyest. Se resultatet i 3D øverst til høyre. Dra for å rotere, bruk hjulet for zoom, og klikk **Nord, Øst, Sør, Vest** for fasadene.

![Taket i 3D](bilder/08-tak-3d.jpg)

## 6. Gi rommet navn

Trykk **O** (Rom) og klikk inne i boden. Skriv **Utebod** og trykk Enter. Navnet og arealet vises i planen og på tegningsarket.

![Rommet](bilder/09-rom.jpg)

## 7. Legg inn fundament

Trykk **G** (Fundament). Planen blir gråtonet, så du ser fundamentet tydelig. Velg **Type: Peler**, sett **Største c/c** til 1500 og **Fra ytterkant til senter** til 300, og klikk **Under det største bygget** (eller trykk **U**). Boden får ni peler.

![Fundamentvisningen](bilder/10-fundament.jpg)

Klikk på et fundament for å endre det. Du kan også trykke **S** (frihånd) og klikke hjørnene selv. Trykk **V** for å gå tilbake til planen.

## 8. Sett inn en hylle

Trykk **I** (Inventar) og klikk **Hylle/reol** i galleriet. Pek nær nordveggen inne i boden. Hylla legger seg inntil veggen med baksiden mot veggen. Klikk for å sette den inn.

![Inventar](bilder/11-inventar.jpg)

Velg et møbel og trykk **Q** for å dreie det 90°. Mål og vinkel endres i panelet.

## 9. Lag tegningsarket

Klikk fanen **Tegningsark** øverst, eller trykk **A**. Påtegningsverktøyene og eksport til PDF og DXF ligger i stolpen til venstre. Programmet lager plan, snitt og fasader i 1:100 på et A3-ark, med mål, koter og tegningshode. Fasadene viser laften som liggende streker og takpappen som baner, fordi kledningen følger veggtypen og tekkingen følger taket. Fyll inn tegningshodet i panelet til høyre, for eksempel **Adresse**.

Klikk **Lag materialtekster på fasadene** under Kledning og tekking. Hver fasade får en merknad for kledningen («Laft») og en for tekkingen («Takpapp, 10°»).

Legg til en egen merknad: trykk **X** (Tekst) og så **S** for merknad med pil, skriv teksten i feltet **Tekst**, klikk der pilen skal peke, og klikk der teksten skal stå. Du ser merknaden under musa før du klikker.

![Merknad på arket](bilder/12-merknad.jpg)

Trykk **mellomrom** for å gå tilbake til Velg. Klikk på en påtegning for å endre teksten, og dra den for å flytte den.

![Ferdig tegningsark](bilder/13-tegningsark.jpg)

Klikk **Eksporter PDF** eller **Eksporter DXF** i panelet for å lagre tegningene.

## 10. Lagre

Trykk **Ctrl+S** (eller **Fil → Lagre**) og lagre som `Utebod.dnt.json`, gjerne i en OneDrive- eller SharePoint-mappe. Programmet husker også siste tegning i nettleseren, men det er bare i den nettleseren på den maskinen.

## Prøv selv

- Gjør boden lengre: trykk **M** (Flytt), klikk på østveggen, pek østover, skriv **500** og trykk Enter. Sør- og nordveggen strekkes, taket, rommet og fundamentet følger med, og døra blir stående.
- Bytt til saltak i panelet for taket.
- Bytt pelene til ringmur.
- Legg til et mål på arket med **T**: klikk to punkter og så der mållinjen skal ligge.

Se [bruksanvisningen](bruksanvisning.md) for alle verktøy og hurtigtaster.
