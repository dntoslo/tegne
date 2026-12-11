# Kom i gang med DNT Tegn

Denne guiden har to deler. Del 1 forklarer kort hva DNT Tegn er, hva skjermbildet består av og hvordan du jobber med tastaturet. Del 2 er et eksempel du følger steg for steg: du tegner et lite anneks med hems og trapp, fra blankt ark til ferdige tegningsark.

## Del 1: Om programmet

### Hva er DNT Tegn?

DNT Tegn er et tegneprogram for bygninger, laget for DNT Oslo og Omegn. Det kjører i nettleseren (Edge eller Chrome) på <https://dntoslo.github.io/tegne/>, uten installasjon og uten innlogging. Tegningen lagres som en fil på din maskin eller i OneDrive og SharePoint, og sendes ingen steder med mindre du selv legger den ved et innspill (knappen **Innspill**).

Du tegner bygget i plan, og programmet bygger resten selv:

- **Vegger, dører og vinduer** med veggtyper, dørtyper, vindustyper og sprosser.
- **Rom** med nummer og areal, som regnes ut på nytt når du flytter en vegg.
- **Etasjer, hems, dekker og trapper.** Trappen regner ut trinnene og lager hullet i dekket.
- **Tak** (saltak, pulttak, flatt tak, valm og tak i vinkel), **fundament** (ringmur, stripemur, såle, peler) og **inventar** (køyer, senger, bord, ovner, sanitær).
- **3D og fasader**, som oppdateres mens du tegner.
- **Tegningsark** med plan, snitt og fasader, mål, koter og tegningshode, som PDF og DXF. Hver tegning kan ha sin egen målestokk og sitt eget ark.
- **2D-tegninger** for detaljer og skisser, og innlesing av DXF.
- **IFC** til rådgivere og FDV.
- **Claude** kan tegne i programmet for deg (**Fil → Koble Claude til DNT Tegn**).

### Slik jobber du: alt har en hurtigtast

Hvert verktøy har en bokstav, og den står ved knappen i verktøystolpen. Du kommer langt med én hånd på tastaturet og én på musa (alle tastene står til slutt i guiden):

- **Trykk bokstaven** for verktøyet (W vegg, D dør, N vindu …), **klikk** i tegningen, **skriv målet** og trykk **Enter**. Du trenger ikke å klikke i et felt først. Alle mål er i millimeter.
- **Mellomrom** går ut av verktøyet du står i og tilbake til **Velg**. Med Velg klikker du på det du vil endre, og panelet viser det.
- **Esc** avbryter det du holder på med, for eksempel en veggkjede. Neste Esc går til Velg, og én til fjerner markeringen.
- **Tab** bytter type (veggtype, dørtype, taktype, trappetype), **S** bytter side, og **Q** snur og dreier.
- **M** flytter det du har valgt, og **Ctrl+M** kopierer møbler, dører og vinduer: klikk et basispunkt, pek og skriv avstanden.
- **Ctrl+Z** angrer alt, også en ny etasje. **Ctrl+Y** gjør om.


<div class="sideskift"></div>

### Skjermbildet

I programmet viser **Hjelp → Vis meg rundt** hvor alt er.

![Skjermbildet med navn på delene](bilder/anneks-00-oversikt.jpg)

1. **Fil:** nytt prosjekt, åpne, lagre, eksempler, import og eksport.
2. **Etasje:** etasjen du ser og tegner i. Her lager du også nye etasjer.
3. **Visningene:** Plan, Fundament, Dekker, Tak, 2D og Tegningsark. Klikk for å bytte, eller bruk tastene V, G, B, R, Y og A. Hver visning har sine egne verktøy.
4. **Snapp:** hva musa fester seg til (hjørner, midtpunkter, vegger, rutenett).
5. **Hjelp:** omvisning i programmet, denne guiden og bruksanvisningen.
6. **Verktøyene:** stolpen til venstre. Den viser verktøyene i visningen du står i. Bokstaven ved hvert verktøy er hurtigtasten.
7. **3D og fasader:** bygget i 3D, eller fasaden mot nord, øst, sør eller vest.
8. **Panelet:** innstillingene for det du holder på med. Har du valgt et verktøy, viser panelet hva det tegner (for eksempel veggtype og høyde). Har du klikket på noe i tegningen, viser panelet målene og egenskapene til det, og du kan endre dem der. Er ingenting valgt, viser det prosjektet og etasjene.
9. **Statuslinjen:** forteller hva verktøyet venter på, og hvilke taster som virker akkurat nå. Se hit når du er usikker.

Panelet kan skjules med pilen øverst til høyre i det, og hentes fram igjen med knappen **Panel**.

<div class="sideskift"></div>

## Del 2: Eksempel, tegn et anneks med hems og trapp

Du tegner et anneks på 7,2 × 4,8 m utvendig, med stue og to soverom, en hems over soverommene og en bratt trapp fra stua opp til hemsen. Taket er saltak på 27°. Det tar 20 til 30 minutter. Hvert steg slutter med tastene du brukte.

Det ferdige annekset kan lastes ned som fil: [Anneks.dnt.json](../eksempler/Anneks.dnt.json) (åpne den med **Fil → Åpne**). Tegningsarkene finnes som [PDF](anneks-tegninger.pdf).

### 1. Start et nytt prosjekt

Klikk **Fil → Nytt blankt prosjekt**. Skriv **Anneks** i feltet **Navn** i panelet og trykk Enter.

Enter lagrer feltet og slipper det, så hurtigtastene virker igjen med en gang.

### 2. Tegn ytterveggene

Trykk **W** (Vegg). Panelet viser innstillingene for veggen du skal tegne. Sett dem slik:

- **Veggtype:** Yttervegg 198 bindingsverk
- **Høyde:** 2100
- **Klikklinje:** Høyre flate

Når du tegner rundt bygget mot klokka (østover, nordover, vestover, sørover), er høyre flate utsiden. Da blir målene du skriver, utvendige mål.

1. Klikk et startpunkt i planen.
2. Pek mot høyre (øst), skriv **7200** og trykk Enter.
3. Pek opp (nord), skriv **4800** og trykk Enter.
4. Pek mot venstre (vest), skriv **7200** og trykk Enter.
5. Klikk på startpunktet for å lukke ringen.

![Vegger under tegning](bilder/anneks-02-vegger-under-tegning.jpg)

Lengden vises ved musa mens du tegner. Skriver du feil tall, skriver du et nytt og trykker Enter uten å flytte musa: da endres den forrige veggen. **Backspace** tar bort siste vegg i kjeden.

Trykk **mellomrom** for å gå ut av veggverktøyet og **F** for å zoome til hele tegningen. Programmet fant rommet innenfor veggene selv og regnet ut arealet.

![Ferdige yttervegger](bilder/anneks-03-yttervegger.jpg)

**Taster:** W vegg, Enter bruker tallet, Backspace angrer siste vegg, mellomrom går ut av verktøyet, F zoomer til alt.

### 3. Tegn innerveggene

Trykk **W** igjen, og trykk **Tab** til veggtypen er **Innervegg 98**. Tab blar gjennom veggtypene, så du slipper å bruke lista. Sett **Klikklinje** til **Senterlinje**.

1. Klikk på innsiden av sørveggen omtrent 4,5 m fra vestveggen, pek rett opp og klikk på innsiden av nordveggen. Trykk **Esc**.
2. Klikk på den nye innerveggen midt på, pek østover og klikk på innsiden av østveggen. Trykk **mellomrom** for å gå ut av verktøyet.

![Innervegg under tegning](bilder/anneks-04-innervegg.jpg)

Musa fester seg til veggflater, hjørner og midtpunkter, og et lite merke viser hva den har festet seg til. Hold **Shift** eller trykk en **piltast** for å låse retningen. Nå er det tre rom.

**Taster:** Tab bytter type, Esc avslutter veggkjeden, Shift eller piltast låser retningen.

### 4. Gi rommene navn

Trykk **O** (Rom) og klikk i det store rommet. Skriv **Stue** og trykk Enter. Gjør det samme for **Soverom 1** (nordøst) og **Soverom 2** (sørøst). Rommene får nummer (101, 102, 103) og areal automatisk, og arealet følger med når du flytter en vegg.

![Rommene](bilder/anneks-05-rom.jpg)

**Taster:** O rom.

### 5. Dører og vinduer

Trykk **D** (Dør). Sett **Bredde** til 900 i panelet og klikk på sørveggen i stua. Du ser døra med hengsel og slag under musa før du klikker.

![Dørverktøyet](bilder/anneks-06-dor.jpg)

Sett **Bredde** til 800 og klikk på innerveggen ut mot Soverom 1. Døra skal slå ut i stua. Mens du setter inn en dør, bytter **S** og **Q** hengsel og slagretning, og **Tab** bytter dørtype. Slår en dør feil vei etterpå, trykker du **mellomrom** (Velg) og så **Q** (Roter), og klikker på døra: hvert klikk snur hengsel og slag en kvart runde.

Døra til Soverom 2 er lik, så du kan kopiere den. Trykk **mellomrom** og klikk på døra du nettopp satte inn. Trykk **Ctrl+M** (Kopier), klikk midt på døra som basispunkt, pek sørover, skriv **2500** og trykk Enter. Kopien får samme bredde, hengsel og slagretning. Kopier virker for inventar, dører og vinduer, og en kopi av en dør eller et vindu legger seg i veggen nærmest der du slipper den.

Trykk **N** (Vindu). Velg **Ferdig type: Sidehengslet, 2 fag med sprosse (4 ruter)**, sett **Bredde** 1200 og **Høyde** 1100, og klikk på veggene i stua mot sør, vest og nord. Velg så **Sidehengslet, 1 fag med sprosser (6 ruter)**, sett **Bredde** 700 og **Høyde** 1000, og klikk på nordveggen i Soverom 1 og østveggen i Soverom 2, et stykke fra innerveggen. Antall fag og sprosser kan også stilles hver for seg i panelet.

Trykk **mellomrom** for å gå ut av vindusverktøyet. Klikk på en dør eller et vindu: panelet viser målene, og du kan endre dem der eller dra åpningen langs veggen.

![Dører og vinduer](bilder/anneks-07-dorer-og-vinduer.jpg)

**Taster:** D dør, N vindu, S og Q snur, Tab bytter type, Ctrl+M kopierer, mellomrom går ut av verktøyet.

### 6. Lag hemsetasjen

Hemsen er en egen etasje over soverommene. Åpne lista **Etasje** øverst og velg **+ Ny etasje over**. Programmet lager **2. etasje** på 2350 mm (vegghøyden pluss 250 mm etasjeskiller), med et dekke over hele bygget og en kopi av ytterveggene. Ytterveggene i 1. etasje går nå opp til gulvet i 2. etasje. 1. etasje vises grått og stiplet under, så du ser hvor du er.

Ytterveggene i 2. etasje skal bare være en lav kant som taket hviler på. Trykk **Ctrl+A** for å velge alt i etasjen. Panelet viser **Endre 4 vegger**. Skriv **150** i **Høyde** og trykk Enter. Trykk **Esc** for å fjerne markeringen.

![Kneveggene valgt](bilder/anneks-08-knevegger.jpg)

**Taster:** Ctrl+A velger alt i visningen, PgUp og PgDn bytter etasje.

### 7. Gjør dekket om til en hems

Trykk **B** (Dekke). Dekkevisningen viser dekkene med bjelkene, og resten er grått. Klikk inne i dekket for å velge det. Det får en firkant i hvert hjørne og et punkt midt på hver kant.

![Dekket valgt](bilder/anneks-09-dekke-valgt.jpg)

Hold **Ctrl** og dra punktet midt på vestkanten innover mot øst. Hele kanten flytter seg. Skriv **4285** og trykk Enter. Nå ligger hemsen bare over soverommene, fra innerveggen mot stua til østveggen, og bjelkene er lagt på nytt.

En hems trenger ikke et tykt etasjeskille. Skriv **150** i **Tykkelse** i panelet og trykk Enter. Undersiden av hemsen kommer da på 2200, og innerveggene under følger med opp, så dørene på 2100 får plass under.

![Hemsen](bilder/anneks-10-hems.jpg)

Du kan også dra et hjørne, eller dra et kantpunkt uten Ctrl for å lage et nytt hjørne. **V** tar deg tilbake til planen.

**Taster:** B dekker, Ctrl og dra flytter en kant, Enter bruker tallet, V plan.

### 8. Trappen opp til hemsen

Trykk **PgDn** for å gå ned til 1. etasje. Trykk **E** (Trapp), og trykk **Tab** til typen er **Bratt trapp til hems**.

Klikk foten av trappen midt i stua, omtrent 1,3 m vest for innerveggen. Pek mot øst, mot hemsen. Statuslinjen viser antall trinn og lengden på trappen mens du peker. Klikk for å sette den, og trykk **mellomrom** for å gå ut av trappeverktøyet.

![Trappen](bilder/anneks-11-trapp.jpg)

Trappen regner ut trinnene fra høyden opp til hemsen, og den lager selv hullet i dekket over hvis den går inn under hemsen. Her ender den ved kanten av hemsen, så det trengs ikke noe hull. I planen står OPP i 1. etasje og NED på hemsen.

**Taster:** E trapp, Tab bytter trappetype, PgUp og PgDn bytter etasje.

### 9. Taket

Trykk **PgUp** for å gå til 2. etasje, og trykk **R** (Tak). Takvisningen åpnes med takverktøyene i stolpen. Velg **Saltak**, sett **Takvinkel** til 27, og klikk på en av ytterveggene. Taket legges over hele bygget, med mønet langs den lange siden.

Se på 3D øverst i panelet. Dra for å rotere, rull for å zoome. Trykk **K** for å bla gjennom 3D og fasadene mot nord, øst, sør og vest.

![Taket i 3D](bilder/anneks-12-tak-3d.jpg)

**Taster:** R tak, K 3D og fasader.

### 10. Fundament

Trykk **G** (Fundament). Velg **Type: Peler** i panelet, og trykk **U** for å legge fundament under det største bygget. Fundamentet hører alltid til den nederste etasjen, så programmet viser 1. etasje.

![Fundamentet](bilder/anneks-13-fundament.jpg)

U virker likt i dekker og tak: dekke eller tak over det største bygget med ett tastetrykk.

**Taster:** G fundament, U under det største bygget.

### 11. Inventar

Du står i 1. etasje etter fundamentet. Først pipa: trykk **P** (Stolpe og pipe) og **Tab** til **Pipe**. Trykk **S** for firkantet pipe, sett **Side** til 500 i panelet, og klikk i det nordvestre hjørnet av stua. Pipa får selv høyde nok til å gå over taket.

Trykk **I** (Inventar). Galleriet i panelet har hytteinventar og sanitær. Klikk **Vedovn Jøtul F 602** og sett den inntil vestveggen like sør for pipa, og **Spisebord, 4 personer** foran vinduet i vestveggen. Sett **Familiekøye** i Soverom 1. Nær en vegg legger møbelet seg med baksiden mot veggen.

**Køye, 2 høyder** skal ligge på langs inntil innerveggen i Soverom 2. Klikk den i galleriet, trykk **S** (så den ikke settes med enden mot veggen) og **Q** (dreier den 90°), og klikk inntil innerveggen.

![Inventar](bilder/anneks-14-inventar.jpg)

Trykk **PgUp** og sett en **Enkeltseng** på hemsen, med hodeenden mot østveggen. Den andre senga er en kopi: trykk **mellomrom**, klikk på senga, trykk **Ctrl+M**, klikk et basispunkt på senga, pek sørover, skriv **1850** og trykk Enter.

![Den andre senga kopieres med Ctrl+M](bilder/anneks-15-hems-inventar.jpg)

Velg et møbel og trykk **Q** for å dreie det 90°. **M** (Flytt) flytter alt du har valgt: klikk et basispunkt, pek og skriv avstanden. **Ctrl+M** gjør det samme, men lager en kopi.

**Taster:** P stolpe og pipe, I inventar, S inntil vegg av og på, Q dreier, M flytter, Ctrl+M kopierer, Delete sletter.

### 12. Tegningsarkene

Trykk **A** (Tegningsark). Programmet setter opp plan for hver etasje, snitt og fasader i 1:100 med mål, koter og tegningshode. Tegningene følger modellen, så alt du endrer i planen, er med på arket med en gang. Fyll inn tegningshodet i panelet.

Hver tegning kan ha sin egen målestokk og sitt eget ark. Gjør slik i panelet:

1. Sett **Arkformat** til **A2 liggende**, så det blir plass til større planer.
2. Sett **Snitt A-A, Retning** til **Langs mønet**, så snittet viser hemsen og trappen.
3. Under **Tegninger på arket** velger du **1:50** for Plan 1. etasje, Plan 2. etasje og Snitt A-A.
4. Klikk på Plan 1. etasje i lista og velg **Ark: Ark 1**. Gjør det samme for Plan 2. etasje og Snitt A-A.
5. Klikk på hver av fasadene og velg **Ark: Ark 2**, så fasadene får sitt eget ark. Velg **1:50** for fasadene også.
6. Fasadene legges tett øverst til venstre på ark 2. Dra dem utover arket, to og to i hver rad, så de fyller arket og står klar av tegningshodet. En tegning du har dratt, blir stående der du slapp den.

![Planene og snittet i 1:50 på ark 1](bilder/anneks-16-tegningsark.jpg)

![Fasadene i 1:50 fordelt på ark 2](bilder/anneks-17-fasader.jpg)

Dra en tegning for å flytte den på arket. Stolpen til venstre har verktøy for tekst, merknad med pil og mål på arket, og eksport til PDF og DXF. **Ctrl+P** lager PDF av alle arkene. Trykk **A** igjen for å komme tilbake dit du var.

**Taster:** A tegningsark (og tilbake), Ctrl+P PDF.

### 13. Lagre

Trykk **Ctrl+S** og lagre som `Anneks.dnt.json`, gjerne i en OneDrive- eller SharePoint-mappe. Programmet husker siste tegning i nettleseren, men bare i den nettleseren på den maskinen.

Gjorde du noe feil underveis? **Ctrl+Z** angrer, og **Ctrl+Y** gjør om. Alt kan angres, også en ny etasje.

### Prøv selv

- Klikk på en vegg og endre **Høyde** i panelet, eller dra et vindu langs veggen. 3D, snittet og fasadene følger med.
- Trykk **Y** for 2D: egne tegninger med streker, buer og tekst, for eksempel en detalj. Du kan også lese inn en DXF der.
- Klikk på taket i takvisningen og prøv **Pulttak**, eller endre utstikkene.
- Legg et mål på arket med **T**: klikk to punkter og så der mållinjen skal ligge.
- **Fil → Koble Claude til DNT Tegn** viser hvordan Claude kan tegne i programmet for deg.

## Alle tastene

| Tast | Hva den gjør |
|---|---|
| V, G, B, R, Y, A | Plan, Fundament, Dekker, Tak, 2D, Tegningsark |
| Mellomrom | Går ut av verktøyet, til Velg |
| W, D, N | Vegg, dør, vindu |
| O, J | Rom, romskille |
| E, H | Trapp, utsparing i dekket |
| P, I, X, T | Stolpe og pipe, inventar, tekst, mål |
| M, Q | Flytt, roter (snur dører og dreier møbler 90°) |
| Tab | Bytter type: veggtype, dørtype, vindustype, taktype, trappetype |
| S | Bytter side: klikklinje, hengsel, frihånd |
| U | Under det største bygget: fundament, dekke, tak |
| Enter, Esc | Bruk tallet eller avslutt, avbryt |
| Backspace | Tar bort siste punkt eller siste vegg |
| Shift, piltastene | Låser retningen |
| PgUp, PgDn | Etasjen over, etasjen under |
| F, K | Zoom til alt, 3D og fasader |
| Ctrl+Z, Ctrl+Y | Angre, gjør om |
| Ctrl+A, Delete | Velg alt, slett |
| Ctrl+S, Ctrl+O, Ctrl+P | Lagre, åpne, PDF |
| F1 | Hjelp |

Se [bruksanvisningen](bruksanvisning.md) for alle verktøy og detaljer.
