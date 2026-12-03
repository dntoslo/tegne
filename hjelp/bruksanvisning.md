# Bruksanvisning for DNT Tegn

DNT Tegn er et enkelt tegneprogram for bygningselementer, laget for DNT Oslo og Omegn. Du tegner vegger, dører, vinduer, tak, fundament og inventar i plan, ser bygget i 3D og fasader, og lager tegningsark til byggesøknad. Tegningen kan eksporteres som PDF, DXF og IFC.

Programmet kjører i nettleseren (Edge eller Chrome) på <https://dntoslo.github.io/tegne/>. Ingenting sendes til en server. Tegningene lagres som filer på din maskin.

Ny i programmet? Start med [tutorialen: tegn en utebod](tutorial-utebod.md).

## Skjermbildet

- **Øverst:** Fil-menyen, angre og gjør om, verktøyene, Zoom til alt og Tegningsark.
- **Til venstre:** planen. Det er her du tegner.
- **Til høyre:** 3D og fasader øverst, og under det panelet med innstillinger for verktøyet eller det du har valgt.
- **Nederst til venstre:** statuslinjen forteller hva verktøyet venter på.

Mål er alltid i millimeter. x går mot øst, y mot nord, og høyder regnes fra gulvet.

## Filer og lagring

| I Fil-menyen | Hva det gjør |
|---|---|
| Nytt blankt prosjekt | Starter med en tom tegning. Angre henter tilbake den forrige. |
| Åpne eksempel | Slettningsbu sikringshytte eller uteboden fra tutorialen. |
| Åpne, Lagre, Lagre som | Tegningen lagres som én `.dnt.json`-fil. Legg den gjerne i OneDrive eller SharePoint for deling og versjonshistorikk. |
| Importer DXF som underlag | Legger en DXF-tegning under planen, som du kan tegne oppå og feste punkter til. Lagene kan slås av og på. |
| Eksporter IFC4 | Bygningsmodell til rådgivere og FDV. |
| Tegningsark som PDF eller DXF | Plan, snitt og fasader i 1:100 med tegningshode. |
| Plan som DXF (mm, 1:1) | Forenklet plan i modellmål, uten mål og symboler. |

Programmet husker også siste tegning i nettleseren, men bare i den nettleseren på den maskinen. Lagre som fil når du er ferdig.

## Verktøy og hurtigtaster

| Tast | Verktøy | Slik bruker du det |
|---|---|---|
| Mellomrom | Velg | Klikk for å velge. Dra mot høyre for alt som er helt innenfor, mot venstre for alt som berøres. Shift-klikk legger til eller fjerner. |
| W | Vegg | Klikk punkt for punkt. Skriv lengden og trykk Enter. Esc avslutter. |
| D | Dør | Klikk på en vegg. |
| N | Vindu | Klikk på en vegg. Velg ferdig type, hengsling, antall fag og sprosser i panelet. |
| R | Tak | Klikk på en yttervegg. Saltak, pulttak eller flatt tak. |
| P | Stolpe og pipe | Klikk der den skal stå. |
| O | Rom | Klikk i et rom for å gi det nummer og navn. |
| G | Fundament | Ringmur, stripemur, såle eller peler. Åpner fundamentvisningen. |
| B | Dekke | Bjelkelag og etasjeskiller. Åpner dekkevisningen. |
| PgUp / PgDn | Etasje | Bytt til etasjen over eller under. |
| I | Inventar | Møbler og sanitær fra galleriet. |
| X | Tekst | Klikk der teksten skal stå. |
| M | Flytt | Klikk et basispunkt og så der det skal. Skriv avstand og trykk Enter. Klikk på et vegghjørne for å flytte bare hjørnet. |
| Q | Roter | Velg noe, klikk dreiepunkt, retning og vinkel. Klikk på en dør for å snu den. Med møbler valgt dreier Q dem 90°. |
| T | Mål | Klikk to punkter og så der mållinjen skal ligge. Klikk inne i en vegg, dør eller et vindu for automatisk mål. |
| F | Zoom til alt | |
| Ctrl+Z / Ctrl+Y | Angre / gjør om | |
| Ctrl+A, Delete | Velg alt, slett valgte | |
| Ctrl+S | Lagre | |

Rull med musehjulet for å zoome. Hold inne høyre museknapp og dra for å panorere.

## Tegne presist

- **Festepunkter:** Musa fester seg til endepunkter, midtpunkter, vegger og linjer. Et symbol og en tekst ved musa viser hva den har festet seg til.
- **Skrevne tall:** Mens du tegner, flytter eller roterer, kan du skrive et tall og trykke Enter. Retningen er der musa peker.
- **Endre forrige operasjon:** Skriver du et nytt tall og trykker Enter uten å gjøre noe annet, endres den forrige operasjonen. Det gjelder lengden på forrige vegg, avstanden du flyttet og vinkelen du roterte.
- **Shift låser retningen** mens du tegner eller flytter, så du kan feste til et punkt langt unna uten å miste retningen.
- **Klikklinje** for vegger: tegn etter senterlinjen, venstre flate eller høyre flate. Tegner du rundt bygget mot klokka, er høyre flate utsiden.

## Endre det du har tegnet

Velg en ting, så viser panelet til høyre alle innstillingene: lengde, høyde, veggtype, mål på dører og vinduer, takvinkel og utstikk, og så videre. Skriv ny verdi og trykk Enter.

- **Vegger:** Dra en vegg for å flytte den på tvers. Velg en vegg og dra et av endepunktene (de runde håndtakene) for å flytte hjørnet. Vegger som henger sammen, følger med. Dører, vinduer og vegger som står inntil, blir stående. Det er veggstykket mellom hjørnet og nærmeste åpning som strekkes.
- **Dører og vinduer:** Dra dem langs veggen, også over til en annen vegg.
- **Mål styrer modellen:** Dobbeltklikk et mål og skriv ny verdi. Da flyttes veggen, døra eller vinduet.
- **Tak og fundament** følger veggene de ligger på.
- **Rom** finnes automatisk når vegger lukker et område, med nettoareal målt mellom veggflatene.

## Etasjer

Lista øverst til venstre (ved Fil) viser etasjen du ser og tegner i. **PgUp** og **PgDn** bytter etasje.

- **Ny etasje:** velg **+ Ny etasje over** i lista (eller **Ny etasje over** under Prosjekt). Den nye etasjen legges over den øverste, får en etasjeskiller (bjelkelag 250 mm) og en kopi av ytterveggene i etasjen under. Gulvhøyden blir toppen av veggene under pluss etasjeskilleren.
- **Etasjen under** vises som grå, stiplet skisse, og hjørnene i den kan festes til. Da er det enkelt å sette nye vegger rett over de gamle.
- **Høyder** på vegger, dører, vinduer, stolper og møbler er fra gulvet i sin etasje. Rom nummereres per etasje: 101, 102 i 1. etasje og 201, 202 i 2. etasje.
- **Endre etasjer** under **Prosjekt → Etasjer** (klikk på tomt område i planen): navn og gulvhøyde (over gulvet i 1. etasje). Der kan du også slette etasjen som vises, med alt i den. Angre henter den tilbake.
- **Taket** legges på etasjen du står i. Har du lagt til en etasje over, slett taket i etasjen under og legg et nytt i den øverste.
- På **tegningsarket** får hver etasje sin egen plan, og kotene viser gulvet i hver etasje. I **IFC** blir hver etasje en egen IfcBuildingStorey.

## Dekker: bjelkelag og etasjeskiller

Trykk **B** (Dekke). Planen blir gråtonet, og dekkene i etasjen tegnes med bjelkene.

- **Klikk på en yttervegg** for å legge et dekke under bygget, eller klikk **Under alle yttervegger i etasjen**. Du kan også krysse av for **Tegn på frihånd** og klikke hjørnene.
- **Kant:** i 1. etasje legges dekket mellom ytterveggene (gulvbjelkelag), i etasjene over legges det under veggene (etasjeskiller som hviler på veggene under). Det kan endres i panelet.
- **Bjelkelag (tre):** bjelkehøyde, bjelkebredde, senteravstand (c/c), bjelkeretning og gulvplate. Bjelkene legges over korteste spenn hvis du ikke oppgir retning. **Betongdekke** har bare tykkelse.
- **Overkant** er fra gulvet i etasjen (normalt 0), og tykkelsen går nedover.
- I **snittet** vises bjelkene skåret der snittet går på tvers av dem. Går snittet langs bjelkene, vises bjelkesonen som et lyst felt. Når 1. etasje har eget dekke, tegnes det i stedet for gulvstreken.
- Klikk på et dekke for å endre det, eller velg det i lista. **M** flytter, Delete sletter, Esc går tilbake. I IFC blir dekker IfcSlab (FLOOR).

## Fundament

Trykk **G**. Resten av planen blir gråtonet, og fundamentene tegnes fylt.

- **Ringmur, såle og peler:** Klikk på en yttervegg for å legge fundamentet under bygget, eller klikk **Under alle yttervegger**.
- **Stripemur:** Klikk på veggen den skal ligge under.
- **Frihånd:** Kryss av for **Tegn på frihånd** og klikk hjørnene. Klikk på første punkt eller trykk Enter for å avslutte. Skrevne lengder virker som for vegger.
- **Endre:** Klikk på et fundament, eller velg det i lista i panelet. Bredde, dybde under terreng, overkant og pelavstand endres i panelet.
- **Flytte:** Velg fundamentet, trykk **M**, klikk basispunkt og nytt punkt. Du kan også dra det. Et fundament som flyttes alene, løsner fra veggene.

## Inventar

Trykk **I** og velg i galleriet: køyer, senger, bord, benker, stoler, vedovner (blant annet Jøtul F 602), vedkasse, kjøkkenbenk, gassbluss, skap, hyller, WC, tørrklosett, servant og dusj. Klikk nær en vegg, så legges møbelet inntil med baksiden mot veggen. Mål for neste møbel settes i panelet før du klikker. Q dreier valgte møbler 90°.

Målene er vanlige standardmål. Kontroller dem mot det som faktisk skal inn.

## Kledning og tekking

Kledningen vises som mønster på fasadene, i snittet og i fasadevisningene øverst til høyre. Mønsteret skjules der vinduer, dører, tak og stolper ligger foran.

- **Kledning** velges på veggtypen under **Prosjekt → Veggtyper** (klikk på tomt område i planen for å se Prosjekt): liggende kledning, stående dobbelfals, tømmermannskledning, laft, plater, pusset mur eller ingen. Bordbredden (stokkhøyden for laft) settes ved siden av.
- **Én vegg med annen kledning:** velg veggen og velg **Kledning** i panelet. «Som veggtypen» går tilbake til veggtypens kledning.
- **Tekking** velges på taket (Tekking): takpapp, torvtak, stålplater, skifer eller takstein.
- **På tegningsarket** velger du **Mønster på fasader**: fullt mønster, bare ved hjørnene eller av. Knappen **Lag materialtekster på fasadene** legger en merknad for kledning og tekking på hver fasade. Trykker du igjen, erstattes de. De kan flyttes, endres og slettes som andre påtegninger.
- I DXF ligger mønsteret på et eget lag, MONSTER.

## 3D og fasader

Øverst til høyre ser du bygget i 3D. Dra for å rotere, bruk hjulet for zoom og høyreklikk for å panorere. Knappene **Nord, Øst, Sør, Vest** viser fasadene. Du kan klikke på ting i 3D for å velge dem.

## Tegningsark

Klikk **Tegningsark** øverst. Programmet lager plan, snitt A-A og fire fasader med:

- automatiske målkjeder rundt bygget i planen
- romnavn og areal, snittmarkering og nordpil
- koter for gulv, gesims, møne og terreng
- tegningshode med DNT Oslo og Omegn-logo, og målestokkstrek

I panelet fyller du inn tegningshodet (tiltak, tiltakshaver, adresse, gnr/bnr, kommune, tegnet av, dato, tegningsnummer og revisjon). Der velger du også arkformat (A3, A2, A1), målestokk (1:50, 1:100, 1:200), kote for gulv og hvor snittet skal gå. Får ikke tegningene plass på ett ark, fordeles de på flere.

**Påtegning på arket** (ligger bare på arket, ikke i modellen):

| Tast | Påtegning |
|---|---|
| X | Tekst |
| P | Merknad med pil: klikk der pilen skal peke, så der teksten skal stå |
| T | Mål: klikk to punkter og så mållinjen. Over eller under punktene blir målet vannrett, til siden blir det loddrett. |
| M | Flytt med basispunkt |
| Mellomrom | Tilbake til Velg |
| F | Tilpass arket til vinduet |

Du ser påtegningen under musa før du klikker. En rød firkant betyr at punktet fester seg til tegningen eller til et annet mål. Mållinjen legger seg på linje med andre mål når du er nær. Klikk på en påtegning for å endre den. Dra for å flytte den. På en merknad flytter du pilspissen, teksten eller hele merknaden etter hvor du tar tak. Musehjulet zoomer arket.

**Eksport:** Eksporter PDF (vektor, A3 eller større) eller DXF (i mm på papiret, med lag for kontur, mål, tekst og skravur).

## Om programmet

- Programmet er en prototype. Kjente begrensninger: ingen trapper eller åpninger i dekker, terreng bare som bakkelinje, og tak legges i én etasje om gangen.
- Kildekoden ligger på <https://github.com/dntoslo/tegne>.
- Alt du gjør med musa, finnes også som kommandoer (se **Kommandoer** nederst i panelet til høyre). Claude bruker de samme kommandoene.
