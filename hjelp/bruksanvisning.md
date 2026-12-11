# Bruksanvisning for DNT Tegn

DNT Tegn er et enkelt tegneprogram for bygningselementer, laget for DNT Oslo og Omegn. Du tegner vegger, dører, vinduer, tak, fundament og inventar i plan, ser bygget i 3D og fasader, og lager tegningsark til byggesøknad. Tegningen kan eksporteres som PDF, DXF og IFC.

Programmet kjører i nettleseren (Edge eller Chrome) på <https://dntoslo.github.io/tegne/>. Ingenting sendes til en server. Tegningene lagres som filer på din maskin.

Ny i programmet? Velg **Hjelp → Vis meg rundt** i programmet for en kort omvisning, og følg guiden [Kom i gang med DNT Tegn](tutorial-anneks.md), der du tegner et anneks med hems og trapp (også [som PDF](tutorial-anneks.pdf)). En kortere øvelse er [tutorialen: tegn en utebod](tutorial-utebod.md).

## Skjermbildet

- **Øverst:** Fil-menyen, etasje, angre og gjør om, hovedvisningene (Plan, Fundament, Dekker, Tak, 2D og Tegningsark), Zoom til alt, Snapp-menyen og Hjelp.
- **Hjelp-menyen:** **Vis meg rundt** er en kort omvisning som peker på delene av vinduet og sier hva de heter (Enter går videre, Esc avslutter, tegningen endres ikke). Menyen lenker også til guiden «Kom i gang» (nettside og PDF) og til denne bruksanvisningen. Første gang programmet åpnes, tilbys omvisningen i et lite kort nederst.
- **Planen** fyller vinduet. Det er her du tegner. Verktøyene for hovedvisningen du er i, ligger i en stolpe langs venstre kant.
- **Panelet til høyre** flyter over planen: 3D og fasader øverst, og under det innstillinger for verktøyet eller det du har valgt. Pilen øverst til høyre i panelet skjuler det, og knappen **Panel** henter det fram igjen.
- **Nederst til venstre:** statuslinjen forteller hva verktøyet venter på.

Mål er alltid i millimeter. x går mot øst, y mot nord, og høyder regnes fra gulvet.

## Filer og lagring

| I Fil-menyen | Hva det gjør |
|---|---|
| Nytt blankt prosjekt | Starter med en tom tegning. Angre henter tilbake den forrige. Programmet starter også blankt når det ikke finnes et utkast fra sist. |
| Åpne eksempel | Slettningsbu sikringshytte eller uteboden fra tutorialen. |
| Åpne, Lagre, Lagre som | Tegningen lagres som én `.dnt.json`-fil. Legg den gjerne i OneDrive eller SharePoint for deling og versjonshistorikk. |
| Importer DXF som underlag | Legger en DXF-tegning under planen, som du kan tegne oppå og feste punkter til. Lagene kan slås av og på. |
| Eksporter IFC4 | Bygningsmodell til rådgivere og FDV. |
| Tegningsark som PDF eller DXF | Plan, snitt og fasader i 1:100 med tegningshode. |
| Plan som DXF (mm, 1:1) | Forenklet plan i modellmål, uten mål og symboler. |

Programmet husker også siste tegning i nettleseren, men bare i den nettleseren på den maskinen. Lagre som fil når du er ferdig.

## Hovedvisninger

Programmet har seks hovedvisninger. Du bytter med fanene øverst, eller med hurtigtastene. Hver visning har sine egne verktøy i stolpen til venstre.

| Visning | Tast | Verktøy til venstre |
|---|---|---|
| Plan | V | Velg, vegg, dør, vindu, stolpe og pipe, rom, inventar, tekst, mål, flytt og roter. |
| Fundament | G | Velg eller legg til, ringmur, stripemur, såle, peler, frihånd og flytt. Resten av planen er gråtonet. |
| Dekker | B | Velg eller legg til, bjelkelag, betong, frihånd og flytt. Dra hjørner og kanter på et valgt dekke. |
| Tak | R | Velg, legg til, saltak, pulttak, flatt tak, stolpe og pipe, og flytt. Her velger du bare tak og piper, så du ikke treffer vegger og rom ved et uhell. |
| 2D | Y | Tegn, velg, flytt og roter streker i egne 2D-tegninger (se 2D-tegninger under). |
| Tegningsark | A | Velg, tekst, merknad med pil, mål, flytt, tilpass, PDF og DXF. |

Visningstastene V, G, B, R, Y og A virker overalt, også fra tegningsarket. Trykker du A en gang til, kommer du tilbake til visningen du var i. Et planverktøy (for eksempel W) tar deg fra fundament, dekker og tak til planen. På tegningsarket gir planverktøyene bare en melding, så du ikke forlater arket ved et uhell.

Mellomrom går til Velg i visningen du står i. Esc avbryter det du holder på med, og fjerner markeringen når det ikke er noe mer å avbryte.

## Verktøy og hurtigtaster

| Tast | Verktøy | Slik bruker du det |
|---|---|---|
| Mellomrom | Velg | Klikk for å velge. Dra mot høyre for alt som er helt innenfor, mot venstre for alt som berøres. Shift-klikk legger til eller fjerner. |
| W | Vegg | Klikk punkt for punkt. Skriv lengden og trykk Enter. Esc, Enter, høyreklikk eller dobbeltklikk avslutter. Tab bytter veggtype, og **Ny veggtype …** i panelet lager en egen (se [Egne veggtyper](#egne-veggtyper)). Bruk **Levegg, gjerde, halvvegg** for levegger, gjerder og halvvegger innendørs: de lukker aldri et bygg eller et rom. |
| D | Dør | Klikk på en vegg. Du ser døra med hengsel og slag under musa før du klikker. Tab bytter dørtype: tett dør, glassfelt, snippvindu, fyllingsdør og **Åpning uten dør** (se under). |
| N | Vindu | Klikk på en vegg. Velg ferdig type, hengsling, antall fag og sprosser i panelet. |
| R | Tak | Klikk på en yttervegg. Saltak, pulttak eller flatt tak. Hvert frittstående bygg får eget tak. Åpner takvisningen. S går rundt: mønet langs, mønet på tvers, tegn mønelinje (se Tak i vinkel). |
| P | Stolpe og pipe | Klikk der den skal stå. |
| O | Rom | Klikk i et rom for å gi det nummer og navn. |
| J | Romskille | Deler et åpent rom uten vegg, for eksempel stue og kjøkken. Klikk fra vegg til vegg (se [Romskille](#romskille-j)). |
| G | Fundament | Ringmur, stripemur, såle eller peler. Åpner fundamentvisningen. |
| B | Dekke | Bjelkelag og etasjeskiller. Åpner dekkevisningen. |
| H | Utsparing | Hull i dekket: klikk to hjørner, skriv bredde;dybde, tegn på frihånd (S) eller klikk på en pipe. Åpner dekkevisningen. |
| E | Trapp | Trapp til etasjen over: klikk foten og retningen opp, eller skriv lengden. Tab bytter type (rett, med repos 90° og 180°, bratt trapp, stige, utvendig med plattform). Trappen lager hullet i dekket selv. |
| PgUp / PgDn | Etasje | Bytt til etasjen over eller under. |
| I | Inventar | Møbler og sanitær fra galleriet. |
| X | Tekst | Klikk der teksten skal stå. |
| M | Flytt | Klikk et basispunkt og så der det skal. Skriv avstand og trykk Enter. Klikk på et vegghjørne for å flytte bare hjørnet. |
| Ctrl+M | Kopier | Kopierer inventar, dører og vinduer: klikk et basispunkt og så der kopien skal, eller skriv avstanden. Ctrl ved klikket på basispunktet i Flytt gjør det samme. En kopi av en dør eller et vindu settes i veggen nærmest der den havner. |
| Q | Roter | Velg noe, klikk dreiepunkt, retning og vinkel. Klikk på en dør for å snu den. Med møbler, trapper eller dører valgt dreier Q dem 90° (en dør får neste hengsel og slag). Mens du setter inn en dør, et vindu eller et møbel, dreier Q det du setter inn. |
| T | Mål | Klikk to punkter og så der mållinjen skal ligge. Klikk inne i en vegg, dør eller et vindu for automatisk mål. |
| F | Zoom til alt | På tegningsarket: tilpass arket til vinduet. |
| K | 3D og fasader | Går gjennom 3D, nord, øst, sør og vest i vinduet øverst til høyre. Shift+K går motsatt vei. |
| Y | 2D-tegning | Egne 2D-tegninger uten kobling til etasjene. PgUp og PgDn bytter tegning (se [2D-tegninger](#2d-tegninger-y)). |
| Ctrl+Z / Ctrl+Y | Angre / gjør om | Mens du tegner vegger, tar Ctrl+Z bort siste vegg i kjeden. Midt i en flytting, et mål eller mens du drar noe, avbryter Ctrl+Z bare det. Er endringen bare i en annen etasje enn den du ser, bytter programmet til den etasjen. Gjør om venter til du er ferdig med det du tegner. Det som ikke endret noe, blir ikke angresteg. |
| Ctrl+A, Delete | Velg alt i visningen, slett valgte | I fundamentvisningen velges bare fundament, i dekkevisningen bare dekker, i takvisningen bare tak og piper. Bytter du visning, slippes det som ikke hører til visningen. |
| Ctrl+S, Ctrl+Shift+S | Lagre, lagre som | |
| Ctrl+O | Åpne fil | |
| Ctrl+P | PDF av tegningsarket | |
| F1 | Bruksanvisningen | Hjelp-menyen øverst har også omvisningen og guiden. |

**Samme taster i alle verktøy.** Disse tastene gjør det samme i alle verktøy der det gir mening:

| Tast | Hva den gjør |
|---|---|
| Tab | Bytter type: veggtype, dørtype, ferdig vindustype, taktype, stolpe eller pipe, fundamenttype, dekketype, målretning og møbel. Shift+Tab går motsatt vei. Er noe valgt, bytter Tab typen på det (kan angres). |
| S | Bytter side eller måte: klikklinje for vegg (senter, venstre, høyre), hengsel og slag for dør, hengselside for vindu, mønets retning for tak, rund eller firkantet stolpe og pipe, inntil vegg for inventar, og frihånd av og på for fundament og dekke. Med en dør, et vindu, et tak, en stolpe eller et møbel valgt snur S det som er valgt. |
| U | Under det største bygget: fundament i fundamentvisningen, dekke i dekkevisningen, tak over det i takvisningen. De andre byggene får det samme når du klikker på en av veggene deres. Har bygget det fra før, blir det valgt. Knappen i panelet gjør det samme. |
| Q | Roter. Med møbler, trapper eller dører valgt dreier Q dem 90° (Shift+Q motsatt vei). I dør-, vindus- og inventarverktøyet dreier Q det du setter inn, uten å bytte verktøy. |
| Piltastene | Låser retningen mens du tegner eller flytter: høyre og venstre gir vannrett, opp og ned gir loddrett. Samme tast igjen låser opp. |
| Enter | Avslutter det du tegner (veggkjede, frihånd), eller bruker tallet du har skrevet. |
| Esc | Avslutter eller avbryter det du holder på med. En frihåndsfigur blir fullført (har den for få punkter, forkastes den med en melding). Deretter går Esc til Velg og fjerner markeringen. |
| Backspace | Tar bort siste punkt mens du tegner (siste vegg i kjeden, siste frihåndspunkt, siste målpunkt), eller siste siffer i tallet du skriver. Backspace sletter det som er valgt bare i Velg. Delete sletter i alle verktøy. |
| Høyreklikk | Avslutter som Esc når du ikke drar. Hold inne og dra for å panorere. |
| Dobbeltklikk | Avslutter veggkjeden og frihånd. På tekst, romnavn, mål og takvinkel åpnes et lite vindu der du skriver ny verdi. |

Bytter du visning, etasje eller verktøy midt i en frihåndsfigur, blir figuren fullført. Mens du drar noe med musa, venter bokstavtastene, mellomrom, Tab og PgUp/PgDn til du slipper (du får en melding). Rull med musehjulet for å zoome. Hold inne høyre museknapp og dra for å panorere.

**Felt i panelet:** Enter lagrer verdien og Esc setter tilbake den forrige. Begge slipper feltet, så hurtigtastene virker igjen med en gang, uten at Enter eller Esc avslutter det du tegner eller fjerner markeringen. Tab går til neste felt som vanlig, også til avkrysningsbokser og knapper, og en knapp virker med første klikk rett etter at du har skrevet i et felt. Esc etter piltaster i et tallfelt setter tilbake verdien uten å legge igjen angresteg. Står et tallfelt tomt, eller er tallet ugyldig, settes det tilbake med meldingen «Skriv et tall». En verdi som avvises (for eksempel underkant over høyden), settes tilbake med en gang. Desimaler kan skrives med komma eller punktum. Nedtrekkslister og knapper slipper også fokus når du har valgt eller klikket.

## Tegne presist

- **Festepunkter:** Musa fester seg til endepunkter på senterlinjen, hjørner på utsiden og innsiden av veggene, midtpunkter, vegger (senterlinje og flater) og linjer, kantene på dører og vinduer (i begge veggflatene og på senterlinjen), og hjørnene i møbler og firkantede stolper.
- **Dører og vinduer på linje:** Når du setter inn eller drar en dør eller et vindu, fester midten seg rett ut for midten av en dør eller et vindu i en parallell vegg, og kantene rett ut for kantene på dem eller et vegghjørne. En rød stiplet linje viser hva den står på linje med. Et symbol og en tekst ved musa viser hva den har festet seg til: firkant for endepunkt, rombe for hjørne, trekant for midtpunkt. Mål du setter mellom hjørner, følger veggen når den flyttes.
- **Snapp-menyen** øverst bestemmer hva musa skal feste seg til. Slå av det som er i veien, eller slå på **Rutenett** og velg avstanden (for eksempel 600 mm). Da tegnes rutenettet i planen, og punkter som ikke fester seg til noe annet, havner på rutenettet. Lengder du tegner langs en rett vinkel, rundes også til rutenettet. **Bare rutenett** slår av alt annet. Valgene huskes i nettleseren.
- **Mål i planen:** Mållinjen legger seg på linje med andre mål i samme retning når du er nær, så flere mål blir liggende på én linje. Med målverktøyet fester musa seg også til punktene andre mål måler mellom (også kantene på dører og vinduer), så du kan sette mål i kjede.
- **Skrevne tall:** Mens du tegner, flytter eller roterer, kan du skrive et tall og trykke Enter. Retningen er der musa peker.
- **Endre forrige operasjon:** Skriver du et nytt tall og trykker Enter uten å gjøre noe annet, endres den forrige operasjonen. Det gjelder lengden på forrige vegg, avstanden du flyttet og vinkelen du roterte. Endret den forrige operasjonen ingenting (for eksempel Flytt 0), gjøres det nye tallet fra der du står. En vegg kan ikke få lengde 0.
- **Shift låser retningen** mens du holder den inne, når du tegner eller flytter, så du kan feste til et punkt langt unna uten å miste retningen. **Piltastene** låser også retningen, uten at du må holde inne: høyre eller venstre gir vannrett, opp eller ned gir loddrett. Samme tast igjen låser opp, og låsen slippes etter neste punkt.
- **Retning på mål:** Tab bytter mellom automatisk, vannrett, loddrett og langs punktene, både når du tegner et mål og når et mål er valgt.
- **Klikklinje** for vegger: tegn etter senterlinjen, venstre flate eller høyre flate. Tegner du rundt bygget mot klokka, er høyre flate utsiden.

## Endre det du har tegnet

Velg en ting, så viser panelet til høyre alle innstillingene: lengde, høyde, veggtype, mål på dører og vinduer, takvinkel og utstikk, og så videre. Skriv ny verdi og trykk Enter.

- **Vegger:** Dra en vegg for å flytte den på tvers. Velg en vegg og dra et av endepunktene (de runde håndtakene) for å flytte hjørnet. Vegger som henger sammen, følger med. Dører, vinduer og vegger som står inntil, blir stående. Det er veggstykket mellom hjørnet og nærmeste åpning som strekkes.
- **Dører og vinduer:** Dra dem langs veggen, også over til en annen vegg.
- **Åpning uten dør:** En gjennomgang i veggen, for eksempel mellom gang og stue. Velg dørtypen **Åpning uten dør** i dørverktøyet (Tab) eller i panelet for en dør som er valgt. Den har samme bredde, høyde og terskel som en dør, men ingen karm, dørblad eller slag. I planen er den et hull i veggen med overkanten stiplet (ingen overkant når den går helt opp til toppen av veggen), i 3D, snitt og fasader et hull. Klikk i hullet i 3D eller fasaden velger den, og valgt får den rødt omriss. Rommene på hver side er fortsatt egne rom med eget navn og areal. S og Q gjør ingenting med den.
- **Mål styrer modellen:** Dobbeltklikk et mål og skriv ny verdi. Da flyttes veggen, døra eller vinduet.
- **Skriv rett i tegningen:** Dobbeltklikk på en tekst, et romnavn eller et tak (i takvisningen) for å endre tekst, romnummer, romnavn eller takvinkel. Det samme virker på tegningsarket, også for tegningshodet. Endrer du ingenting, blir det ikke noe angresteg (2,5 og 2.5 er det samme tallet). Enter eller et klikk utenfor vinduet lagrer, og klikket gjør ikke noe annet. Esc lukker uten å lagre. Tab går mellom feltene i vinduet. Et tomt tallfelt gir meldingen «Skriv et tall». Ctrl+S, Ctrl+O og Ctrl+P lagrer teksten først.
- **Bytt type eller side:** Velg noe og trykk Tab for neste type (veggtype, dørtype, taktype og så videre), eller S for å snu (dør, vindu, tak, stolpe, møbel). Begge kan angres.
- **Levegg, gjerde og halvvegg:** tegn dem med veggtypen **Levegg, gjerde, halvvegg** (Tab i veggverktøyet). Den lukker aldri et bygg eller et rom, så en levegg mellom hytta og uthuset binder dem ikke sammen, og en halvvegg deler ikke rommet. Høyden settes i panelet.
- **Tak og fundament** følger veggene de ligger på. Klikker du med takverktøyet på en vegg der bygget allerede har tak, velges taket i stedet for at det lages et til. Et tak som følger veggene, flyttes ved å flytte veggene (M på taket gir en melding).
- **Rom** finnes automatisk når vegger lukker et område, med nettoareal målt mellom veggflatene.

<a id="egne-veggtyper"></a>

## Egne veggtyper

Programmet har fem veggtyper fra start: yttervegg, laftevegg, innervegg, grunnmur og levegg (gjerde, halvvegg). Du kan lage så mange egne du vil, for eksempel en bodvegg på 148 mm eller en tykkere yttervegg.

- **Ny veggtype …:** trykk knappen under **Veggtype** i panelet, eller velg **Ny veggtype …** nederst i lista. Det virker i veggverktøyet (W) og når en vegg er valgt. Den nye typen er en kopi av typen du sto på, og får navnet «Ny veggtype 1». Skriv et nytt navn med en gang (feltet har fokus) og trykk Enter.
- **Hvem får den nye typen:** i veggverktøyet blir den valgt, så veggene du tegner etterpå får den. Er en vegg valgt, får veggen den nye typen med en gang (Ctrl+Z tar bort både typen og byttet).
- **Rediger veggtyper:** åpner alle veggtypene rett i panelet, under knappene. Der endrer du navn, farge (i planen og 3D), tykkelse, hva typen gjør og kledning med bordbredde. **Lukk veggtyper** lukker det igjen. Det samme står alltid under **Prosjekt → Veggtyper** (trykk Esc til ingenting er valgt).
- **Hva typen gjør:** en **yttervegg** lukker et bygg (fundament, dekke og tak legges under og over det), en **innervegg** deler rom, og en **levegg eller et gjerde** lukker aldri et bygg eller et rom.
- **Tykkelsen** gjelder alle veggene med typen. Skal bare noen vegger bli tykkere, lager du en ny type og gir den til dem.
- **Slette:** × sletter en type ingen vegger bruker. Tallet ved × er hvor mange vegger som bruker typen.
- **Tab** i veggverktøyet går gjennom alle typene, også de egne. På en valgt vegg hoppes levegger og gjerder over (typer med rollen levegg), så rommene ikke slås sammen underveis. Gi veggen en slik type i lista Veggtype i panelet. Står veggen alt som levegg, går Tab gjennom alle.

Veggtypene lagres i tegningen (`.dnt.json`), og navnet kommer med i IFC som materiale.

## Tak i vinkel (L-hus, T-hus og fløyer)

Et hus som ikke er rektangulært, får tak med én fløy per del av huset. Klikker du på en vegg eller trykker U på et slikt hus, får du et vanlig tak over hele huset og en melding om å tegne mønelinjer.

1. Trykk R for takvisningen, og trykk S til statuslinjen sier **Mønelinje** (eller klikk **Mønelinje** i verktøystolpen).
2. Klikk start og slutt på mønet. Punktene fester seg til midtpunktet av en vegg (og følger veggen når den flyttes), til endene og midten av andre mønelinjer og til mønet på et annet tak. Et punkt på en yttervegg på tvers av mønet følger også veggen når den flyttes, selv om det ikke er midt på veggen. Du kan skrive lengden og trykke Enter, og piltaster eller Shift låser retningen.
3. Finner programmet vegger på begge sider av mønet, lages fløyen med en gang. Ellers klikker du på raftet (eller skriver bredden), eller trykker Enter for å bruke bredden fra veggene.

**L-hus:** to mønelinjer. Den første går fra gavl til gavl over hovedhuset. Den andre går fra gavlen på fløyen og inn til mønet på hovedtaket. Fløyene skjæres mot hverandre, så kilrennene kommer av seg selv. En smalere fløy får lavere møne, og mønet stopper der det treffer hovedtaket.

- Tab bytter taktype, også midt i en mønelinje. Backspace tar bort siste punkt, Esc og Ctrl+Z avbryter punktene, og bytte av visning, etasje eller verktøy forkaster dem.
- Panelet for en fløy viser hvor mange fløyer taket har, endene (mot vegg, inne i et annet tak, fri), gavl eller valm på endene, bredden og meldinger. Kryss av for **Fast bredde** for å skrive bredden selv.
- **Flytte en ende av mønet:** velg fløyen i takvisningen (mellomrom og klikk på taket). Endene av mønet får små firkanter (grep). Dra en firkant: den fester seg til midtpunktet av en vegg, til vegger og til andre mønelinjer. Skriv lengden på mønet og trykk Enter for et nøyaktig mål, og piltaster eller Shift låser retningen fra den andre enden. Esc avbryter, og Ctrl+Z angrer hele draget i ett steg. Etterpå kan du skrive et nytt tall og trykke Enter for å endre lengden igjen.
- **Flytte hele fløyen:** velg fløyen og trykk M, klikk et basispunkt og klikk der det skal (eller skriv avstanden). Endene fester seg til veggen eller midtpunktet de havner på. Q dreier fløyen på samme måte. Vanlige tak følger fortsatt veggene, så der gir M en melding.
- **Vegger under fløyer med ulik raftehøyde:** veggene følger undersiden av taket de står under. Går en vegg under både hovedtaket og en lavere fløy, får toppen et loddrett sprang der hovedtaket slutter, og en vegg som er høyere enn raftet til fløyen, kappes ned til taket. Et vindu over spranget kappes under den laveste delen. Laftehoder og vegger som stikker forbi hjørnet under utstikket, følger undersiden av utstikket.
- Arker, takopplett og halvvalm kommer senere.

**Valm:** velg et saltak (en fløy eller et vanlig tak), og velg **Gavl** eller **Valm** i lista **Ende mot** nord, sør, øst eller vest i panelet. Valmflaten får samme vinkel som sidene, og raftet med utstikket ved takfoten går rundt enden. Utstikket ved gavlen vises bare for ender med gavl. Ender inne i et annet tak har verken gavl eller valm, og panelet viser **Inne i et annet tak**. Bare saltak kan ha valm, og bytter du til pulttak eller flatt tak, blir endene gavl igjen. Valm angres med Ctrl+Z som alt annet.

**L-hus med valm på hjørnet:** tegn mønet på fløyen fra midten av gavlveggen og helt fram til veggen på den andre siden av huset, og mønet på hoveddelen fra midten av den andre gavlveggen og inn til mønet på fløyen. Velg fløyen og sett enden mot veggen den går helt fram til, til **Valm**. Da ligger valmflaten i samme plan som siden av hoveddelen, uten strek mellom dem, og kilrenna går fra mønet på hoveddelen til innerhjørnet. Mønet på hoveddelen blir lavere når den er smalere enn fløyen.

<a id="romskille-j"></a>
## Romskille (J)

Et romskille deler ett åpent rom i flere rom uten vegg, for eksempel stue, spisestue og kjøkken. Hver del blir et eget rom med nummer, navn og areal i planen, på tegningsarket og i IFC.

- Trykk **J** (eller **Romskille** i verktøystolpen) og klikk punktene fra vegg til vegg. Punktene fester seg til veggflatene, hjørnene og andre romskiller. Linjen kan også slutte på et annet romskille, så et rom kan deles i tre.
- Enter, Esc, høyreklikk eller dobbeltklikk avslutter linjen. Skriv en lengde og trykk Enter for et punkt i nøyaktig avstand, og hold Shift eller trykk en piltast for å låse retningen. Backspace tar bort siste punkt.
- Klikk på første punkt (etter minst tre punkter) for å lukke linjen rundt en sone midt i rommet, for eksempel et spisested.
- Når linjen ikke når fra vegg til vegg, sier programmet fra, og rommet er ikke delt. Velg linjen og rett punktene i panelet, eller tegn den på nytt.
- Linjen tegnes tynn og stiplet i planen og på arket (laget ROMSKILLE i DXF), men ikke i 3D og fasadene.
- Rommet beholder navnet i den delen der romteksten står. Gi de andre delene navn med **Rom (O)** eller dobbeltklikk på romteksten.
- Velg linjen med et klikk på den. Den flyttes med **M** eller ved å dra den, roteres med **Q** og slettes med Delete. En ende som ligger i en vegg, følger veggen når veggen flyttes, dreies, blir lengre eller får ny tykkelse, og hele linjen følger med når hele huset flyttes eller dreies. Slås to rom sammen fordi ingen vegg eller romskille skiller dem lenger, sier programmet fra.

## Etasjer

Lista øverst til venstre (ved Fil) viser etasjen du ser og tegner i. **PgUp** og **PgDn** bytter etasje.

- **Ny etasje:** velg **+ Ny etasje over** i lista (eller **Ny etasje over** under Prosjekt). Den nye etasjen legges over den øverste, får første ledige navn (2. etasje, 3. etasje …), en etasjeskiller (bjelkelag 250 mm) for hvert bygg og en kopi av ytterveggene i etasjen under. En vegg med fri ende (skjermvegg), en vegg som stikker forbi hjørnet, laftehoder der veggene krysser hverandre (også svalgang), eller en liten glipe i et hjørne hindrer ikke at bygget regnes som lukket. Ringmur, såle og dekke følger da selve bygget, uten laftehodene og stumpene. En levegg mellom to bygg gjør dem ikke til ett bygg. Gulvhøyden blir toppen av veggene under pluss etasjeskilleren. Etasjeskilleren legges innenfor ytterveggene: ytterveggene i etasjen under går opp til overkant av den, og ytterveggene i den nye etasjen starter der, så ytterveggen er sammenhengende utvendig. Innerveggene stopper under etasjeskilleren.
- **Kjeller:** velg **+ Ny etasje under** i lista (eller **Ny etasje under** under Prosjekt). Den nye etasjen legges under den nederste og heter Kjeller (en etasje under den igjen heter 2. kjeller). Gulvet i 1. etasje er fortsatt nullpunktet, så kjelleren får negativ gulvhøyde, standard 2400 mm pluss etasjeskilleren under gulvet over. Ytterveggene i etasjen over kopieres ned som grunnmur (betong 200), og etasjeskilleren legges i gulvet i etasjen over, innenfor kjellerveggene, så de går opp til overkant av den. Ligger det alt et dekke i gulvet der (et gulv på grunn i 1. etasje), blir det etasjeskilleren. Går veggene over ned under gulvet (underkant under 0), stopper kjellerveggene under dem. Fundamentet under bygget flyttes ned under kjelleren og følger kjellerveggene. Fundament som ikke hører til bygget (under en levegg eller ved siden av), står i ro. Rommene i kjelleren nummereres 001, 002 …, og i en etasje under kjelleren -101, -102 …. Endrer du gulvhøyden i kjelleren, står etasjene over i ro, og kjellerveggene som når opp til etasjen over, strekkes. Kjelleren må ligge under 0 og minst 500 mm under etasjen over. Sletter du kjelleren, flyttes fundamentet opp under veggene på samme sted i etasjen over. Trappen fra kjelleren går opp til 1. etasje. På fasadene vises bare det som er over terreng når bygget har kjeller, og i snittet stopper terrenget ved ytterflaten av kjellerveggene. Sletter du 1. etasje så bare kjelleren er igjen, kan kjelleren flyttes opp til 0, og en ny etasje over blir 1. etasje med gulvet på 0.
- **Etasjen under** vises som grå, stiplet skisse, og hjørnene i den kan festes til. Da er det enkelt å sette nye vegger rett over de gamle.
- **Høyder** på vegger, dører, vinduer, stolper og møbler er fra gulvet i sin etasje. Rom nummereres per etasje: 101, 102 i 1. etasje, 201, 202 i 2. etasje og 001, 002 i kjelleren.
- **Endre etasjer** under **Prosjekt → Etasjer** (klikk på tomt område i planen): navn og gulvhøyde (over gulvet i 1. etasje). Endrer du gulvhøyden, flyttes etasjene over like mye, og veggene og stolpene i etasjen under som står under etasjeskilleren og når opp til den, strekkes (eller kortes inn), så det ikke blir glipe. Har etasjen bare en hems eller noen vegger, følger bare byggene som har noe av etasjen over seg. Et uthus eller en terrassestolpe ved siden av blir stående. Piper som går opp gjennom gulvet, forlenges like mye. En frittstående pipe eller en pipe i et annet bygg blir stående. Etasjen må ligge minst 500 mm over etasjen under. Gulvet i 1. etasje er nullpunktet for alle høyder og kan ikke flyttes (bruk kote for gulv på tegningsarket for høyden over havet). Der kan du også slette etasjen som vises, med alt i den. Angre henter den tilbake.
- **Slette en etasje:** Dekker i etasjen over som lå på veggene som slettes, blir liggende som frihåndsdekker med samme omriss. Taket i etasjen flyttes ned til etasjen under hvis den har vegger på samme sted og de ikke har tak fra før (du får en melding). Et uthus med eget tak i etasjen under hindrer ikke dette. Piper som stikker opp gjennom taket, kortes inn like mye. Ytterveggene i etasjen under som gikk opp til overkant av etasjeskilleren, går ned til underkant igjen, som innerveggene. Et tak som ikke kan flyttes ned, slettes med etasjen, og du får en melding om det. Påtegningene og plasseringen på arket følger planen til hver etasje, også når 1. etasje slettes.
- **Tykkelsen på etasjeskilleren:** Endrer du tykkelsen eller overkanten på et dekke, følger veggene og stolpene i etasjen under som står under dekket og når opp til det, med. Vegger i etasjen under som ikke ligger under dekket, blir stående. Det gjelder også når overkanten på dekket er over gulvet. Ligger dekket innenfor ytterveggene, følger ytterveggene overkanten og innerveggene underkanten.
- **Taket** legges på etasjen du står i. Legger du til en etasje over en etasje med tak, flyttes taket opp til den nye etasjen og følger de kopierte ytterveggene. Piper som stikker opp gjennom taket, forlenges like mye. I takvisningen vises tak i andre etasjer stiplet, og du får en melding hvis du legger et nytt tak mens det finnes tak i en annen etasje.
- **Fundamentet** hører til den nederste etasjen (1. etasje, eller kjelleren når den finnes). Trykker du G fra en annen etasje, viser programmet den.
- **Piper og stolper** som går opp gjennom etasjene over, vises og kan velges i planen for hver etasje de går gjennom. En pipe du setter i en etasje, får høyde nok til å gå over taket.
- På **tegningsarket** får hver etasje sin egen plan, og kotene viser gulvet i hver etasje. I **IFC** blir hver etasje en egen IfcBuildingStorey.

## Dekker: bjelkelag og etasjeskiller

Trykk **B** (Dekke). Planen blir gråtonet, og dekkene i etasjen tegnes med bjelkene.

- **Klikk på en yttervegg** for å legge et dekke under bygget, eller klikk **Under det største bygget** (U). Andre bygg får dekke når du klikker på en av veggene deres. Tab bytter mellom bjelkelag og betong. Har bygget dekke fra før, blir det valgt i stedet (også når du klikker på en skjermvegg inntil bygget).
- **Frihånd:** trykk S (eller kryss av for **Tegn på frihånd**) og klikk hjørnene. Klikk på første punkt, Enter, Esc, høyreklikk eller dobbeltklikk avslutter. Backspace tar bort siste punkt. Skrevne lengder og piltastene virker som for vegger.
- **Kant:** dekket legges **innenfor ytterveggene** i alle etasjer (gulvbjelkelag i 1. etasje, etasjeskiller i etasjene over). I 2. etasje og over går da ytterveggene i etasjen under opp til overkant av dekket, og innerveggene stopper under det. Velger du **Oppå veggene under** i panelet, ligger dekket under ytterveggene i etasjen over, og alle veggene i etasjen under stopper under dekket. Bytter du kant, følger ytterveggene under med, og du får en melding. Sletter du dekket, går ytterveggene under ned til underkant igjen. En yttervegg som bare delvis står langs kanten (mot en bod eller inne i et L), går også opp til overkant, men den delen som ligger inne under dekket, stopper under det. Tegninger fra før 8. desember 2026 åpnes uendret. Der ligger etasjeskilleren som regel oppå veggene. Har en eldre tegning kant innenfor, står ytterveggene under dekket, og panelet sier fra. Bytt da til «Oppå veggene under» og tilbake for å føre dem opp. Har etasjen under et tak som blir stående ved «Ny etasje», står ytterveggene under taket i ro.
- **Bjelkelag (tre):** bjelkehøyde, bjelkebredde, senteravstand (c/c), bjelkeretning og gulvplate. Bjelkene legges over korteste spenn hvis du ikke oppgir retning. **Betongdekke** har bare tykkelse.
- **Overkant** er fra gulvet i etasjen (normalt 0), og tykkelsen går nedover.
- I **snittet** vises bjelkelaget som ett lyst felt i hele tykkelsen (uten hver bjelke), og betongdekket som et grått felt. Når 1. etasje har eget dekke, tegnes det i stedet for gulvstreken.
- Klikk på et dekke for å endre det, eller velg det i lista. **M** flytter, Delete sletter. Esc fjerner markeringen. **V** går tilbake til planen. I IFC blir dekker IfcSlab (FLOOR).
- **Hjørner og kanter:** et valgt dekke får en firkant i hvert hjørne og et lite punkt midt på hver kant.
  - **Dra et hjørne** for å flytte det. Klikk et hjørne for å velge det (det fylles rødt), og trykk **Delete** for å ta det bort. Dekket må ha minst tre hjørner. Esc slipper hjørnet. Rett etter at et hjørne er tatt bort, gir Delete bare en melding, så du ikke sletter hele dekket ved et uhell. Trykk Delete en gang til for å slette dekket.
  - **Dra punktet midt på en kant** for å lage et nytt hjørne der musa slipper (for eksempel et innhakk). Et klikk uten å dra legger hjørnet midt på kanten.
  - **Ctrl og dra punktet midt på en kant** flytter hele kanten parallelt. Nabokantene beholder retningen. Kanten går alltid rett ut eller inn, så piltastene låser ingenting her. Du kan holde Ctrl nede mens du skriver tallet.
  - Punktene fester seg som ellers (hjørner, vegger, linjer, rutenett). Piltast eller Shift låser retningen, og et tall og Enter flytter akkurat så langt (for en kant: utover når du drar utover, innover når du drar innover). Esc eller Ctrl+Z avbryter draget, og hvert drag er ett angresteg. Etter at du har sluppet, kan du skrive et nytt tall og trykke Enter for å endre avstanden, som etter Flytt.
  - Et dekke som følger veggene, blir tegnet på frihånd når et hjørne eller en kant endres. Veggene under endres ikke. I 2. etasje og over ligger dekket fortsatt på ytterveggene under: de følger ny overkant, bytte av kant og sletting som før. Et drag som gir et dekke som krysser seg selv, har hjørner eller kanter oppå hverandre, eller der en kant flyttes forbi motsatt side, forkastes med en melding. Et hjørne som dras oppå nabohjørnet, slås sammen med det.

## Utsparinger i dekker (H)

Trykk **H** (Utsparing). Dekkevisningen åpnes, og hullene vises med kryss.

- **Rektangel:** klikk to hjørner. Etter første klikk kan du skrive `bredde;dybde` (for eksempel `1200;900`) og trykke Enter. Rektangelet legges mot musa.
- **Frihånd:** trykk S og klikk hjørnene, som for dekker.
- **Rundt en pipe:** klikk på pipa. Hullet legges i gulvet i etasjen der pipa går opp gjennom dekket, med 50 mm klaring, og følger pipa når den flyttes eller endres. Slettes pipa, går hullet også. Har pipa hull fra før, blir det valgt.
- **Tab** bytter formål: trappeåpning, pipegjennomføring, loftsluke eller utsparing. Formålet står i panelet og i IFC.
- Klikk i et hull for å velge det (også med Dekke-verktøyet). Et valgt hull får de samme grepene som et dekke (dra hjørner og kanter), og et rektangel blir da frihånd. **M** flytter, Delete sletter. Et hull som følger en pipe eller trapp, blir fritt når du flytter det alene. Gjøres pipa så kort at den ikke går opp gjennom gulvet, blir det ikke noe hull der før den gjøres høyere igjen.
- Dekket blir mindre med arealet av hullet, og bjelkene stopper ved kanten. I planen vises hullet med kryss i sin etasje og stiplet i etasjen under. I 3D og IFC er hullet skåret ut av dekket (IfcOpeningElement).
- Hull som går utover kanten av dekket eller overlapper hverandre, trekkes også fra dekket.

## Trapper (E)

Trykk **E** (Trapp) i planen. Trappen går fra etasjen du står i til etasjen over, så legg til etasjen over først. **Tab** bytter type (også på en valgt trapp), og typen kan velges i panelet:

- **Rett trapp**: ett løp.
- **Trapp med repos, 90°** og **180°**: to løp med et repos mellom. Klikk foten, så der første løp slutter (eller skriv lengden på første løp), og til slutt på den siden andre løp skal gå til. Enter bruker siden musa står på. Backspace tar bort siste klikk. I panelet velger du svingretningen, antall opptrinn før reposet, dybden på reposet, bredden på reposet (90°, det som er bredere enn trappen ligger på siden andre løp går til) og trappeøyet (180°). **Speilvend** bytter svingretning.
- **Bratt trapp til hems** (60°, 700 mm bred) og **Stige til hems** (75°, 500 mm bred): åpne trinn mellom vanger. De er unntatt de vanlige kravene i TEK17 § 12-14, så kontrollen gir bare opplysninger (velg en annen regelprofil i panelet hvis trappen skal kontrolleres).
- **Utvendig trapp med plattform**: fra terrenget opp til en plattform foran inngangen, i samme etasje (trenger ingen etasje over). Klikk på veggen der inngangen er, og pek ut fra huset. Plattformen legges inntil ytterflaten av veggen, også når du klikker midt i veggen. Plattformen er 1200 mm dyp og minst 1500 mm bred, og høyden er gulvet i etasjen (endre i panelet). Terrenget settes under Prosjekt, og kan ikke legges så høyt at trappen går mindre enn 300 mm opp. Bytter du til en annen type, settes plattformens mål og høyder tilbake.

- **Klikk foten** (midt på første opptrinn) og så **retningen opp**. Du kan også peke i retningen og skrive lengden på løpet og trykke Enter. Shift og piltastene låser retningen. **S** bytter hvor klikket er: midt, venstre kant eller høyre kant av første opptrinn (sett oppover trappen). Esc avbryter.
- Statuslinja viser trappen under musa, for eksempel «13 opptr. 181/260, løp 3 120 mm», og om den har avvik fra TEK17 § 12-14.
- **Opptrinn og inntrinn** regnes ut fra etasjehøyden: antall opptrinn rundt 180 mm, og inntrinnet fra 2R + G = 620. Du kan overstyre antallet, inntrinnet og bredden (standard 900 mm) i panelet. Endres etasjehøyden eller overkanten av dekket over, regnes trappen ut på nytt. En trapp går bare én etasje opp, så lag én trapp per etasje.
- **Hullet i dekket over** lages av trappen, så langt det trengs for fri høyde over trappen (20 mm klaring på hver side). Det følger trappen og kan ikke dras for seg. Sletter du hullet, lager trappen ikke hull før du krysser av for «Lag hull i dekket over» i panelet igjen.
- **Kontrollen** i panelet viser hva som er i orden og hva som er avvik: inntrinn, 2R + G, bredde, fri høyde, høydeforskjell uten repos, håndløper og om foten står i et hull i gulvet (hullet til trappen fra etasjen under). Regelprofilen velges for hele prosjektet under Prosjekt (standard: generell, 0,9 m bredde og 2,1 m fri høyde), og kan overstyres for hver trapp. Tallene er ikke kontrollert mot gjeldende TEK17, og kontrollen er en hjelp, ikke en godkjenning. Rekkverk rundt trappeåpningen tegnes ikke.
- **Trapper er ikke gjennomsiktige.** Trappen som starter i etasjen, dekker trappen som kommer opp fra etasjen under, i planen og på arket. Møbler og tekst står over trappene. I DXF er trappene uten den hvite bunnen.
- **Q** dreier en valgt trapp 90°, **S** snur den (opp blir ned, en trapp med repos svinger da motsatt vei, og trappen dekker det samme som før). En utvendig trapp kan ikke snus. **M** flytter, og hullet følger. Delete sletter trappen med hullet.
- **I planen og på arket** peker pilen alltid opp. Den står med OPP i etasjen der trappen starter og NED i etasjen over. Trinnene over plansnittet (1,2 m) er stiplet, med skrå bruddlinje. Arket har tekst som «13 opptr. 181/260». Knappen **Legg snittet gjennom trappen** i panelet legger snitt A-A langs trappen.
- I 3D, snitt og IFC er trappen løp med trinn (IfcStair med IfcStairFlight), og reposet og plattformen er IfcSlab (LANDING). Bratt trapp og stige har vanger (IfcMember) og trinn. Svingt trapp (vindeltrinn) og rekkverk finnes ikke.

## Fundament

Trykk **G**. Resten av planen blir gråtonet, og fundamentene tegnes fylt.

- **Ringmur, såle og peler:** Klikk på en yttervegg for å legge fundamentet under bygget, eller klikk **Under det største bygget** (U). Andre bygg får fundament når du klikker på en av veggene deres. Tab bytter type. Veggene må lukke et bygg (en skjermvegg som stikker ut, tas ikke med). Lukker de ikke, for eksempel en carport med tre vegger, bruker du stripemur eller tegner på frihånd. Har bygget fundament av samme type fra før, blir det valgt i stedet. Ringmur, såle og peler kan alltid byttes seg imellom med Tab.
- **Stripemur:** Klikk på veggen den skal ligge under. En stripemur under vegger som ikke lukker et bygg (for eksempel én innervegg), kan ikke byttes til ringmur, såle eller peler. Legg dem under ytterveggene i stedet.
- **Frihånd:** Trykk S (eller kryss av for **Tegn på frihånd**) og klikk hjørnene. Klikk på første punkt, Enter, Esc, høyreklikk eller dobbeltklikk avslutter. Backspace tar bort siste punkt. Skrevne lengder og piltastene virker som for vegger.
- **Endre:** Klikk på et fundament, eller velg det i lista i panelet. Bredde, dybde under terreng, overkant og pelavstand endres i panelet.
- **Flytte:** Velg fundamentet, trykk **M**, klikk basispunkt og nytt punkt. Du kan også dra det. Et fundament som flyttes alene, løsner fra veggene.

## Inventar

Trykk **I** og velg i galleriet: køyer, senger, bord, benker, stoler, vedovner (blant annet Jøtul F 602), vedkasse, kjøkkenbenk, gassbluss, skap, hyller, WC, tørrklosett, servant og dusj. Klikk nær en vegg, så legges møbelet inntil med baksiden mot veggen. Mål for neste møbel settes i panelet før du klikker. Klikk på et møbel som står der fra før, velger det (det kan dras) i stedet for å legge et nytt oppå. Q dreier valgte møbler 90°.

**Eget møbel.** Øverst i galleriet ligger «Eget møbel» i tre former:
- **Rektangel:** klikk der det skal stå. Bredde, dybde og høyde settes i panelet før du klikker.
- **Rund eller oval:** som rektangelet. Like bredde og dybde gir et rundt bord, og i panelet heter bredden da diameter.
- **Fri form:** klikk hjørnene som når du tegner et dekke på frihånd. Enter, høyreklikk, dobbeltklikk eller klikk på første hjørne avslutter, og Backspace tar bort siste hjørne. Første hjørne kan ligge på hjørnet av et annet møbel, så grepene vises ikke mens fri form er valgt (bruk Velg for å endre hjørnene). Inntil vegg (S) gjelder ikke fri form.

Gi møbelet navn og farge (fargen brukes i 3D) i panelet. Tab på et valgt eget møbel bytter form.

**Navn i planen.** Et eget møbel viser navnet midt i møbelet, i planen og på tegningsarket. For andre møbler slår du det på med «Vis navnet i planen og på arket» i panelet. Står det ikke noe navn, brukes typenavnet. Navnet følger møbelet når det flyttes eller dreies, og står aldri opp ned. Velg møbelet og dra i navnet for å flytte bare navnet, for eksempel et sengenummer ut av køya. Knappen «Navnet til midten» setter det tilbake. Romteksten (nummer, navn og areal) flyttes på samme måte: dra i den i Velg. «Teksten til midten» i panelet for rommet setter den tilbake. Knappene «Vis navn på alle møbler» og «Skjul navn på alle møbler» i panelet for Inventar gjør det samme for alle møblene på én gang (ett angresteg).

**Høyde over gulvet.** Feltet «Høyde over gulvet» løfter møbelet, for eksempel et overskap eller en hylle på veggen. Det vises i 3D og i IFC, og på fasadene når «Vis møbler på fasadene» er krysset av i panelet for tegningsarket (standard av). Snittet viser aldri møbler.

**Endre et møbel.** Dobbeltklikk på møbelet (i Velg og i Inventar) åpner et vindu med navn, bredde, dybde, høyde, høyde over gulvet, dreining og farge. Står møbelet med baksiden inntil en vegg, blir baksiden stående der når dybden endres. Et valgt rektangel og en valgt fri form har grep på hjørnene og midt på kantene:
- Dra et hjørne på et rektangel: bredden og dybden endres, og det motsatte hjørnet står i ro.
- Dra et hjørne på en fri form: hjørnet flyttes.
- Dra midt på en kant: et nytt hjørne (et rektangel blir da fri form). Et klikk på midtpunktet legger hjørnet midt på kanten.
- Ctrl og dra midt på en kant: kanten flyttes parallelt (et rektangel er fortsatt et rektangel, også når det er dreid).
- Klikk et hjørne og trykk Delete: hjørnet tas bort. Esc slipper hjørnet.

Runde, ovale møbler og møbler fra biblioteket har ikke grep. Endre dem i panelet.

Målene er vanlige standardmål. Kontroller dem mot det som faktisk skal inn.

## Kledning og tekking

Kledningen vises som mønster på fasadene og i fasadevisningene øverst til høyre, men ikke i snittet. Mønsteret skjules der vinduer, dører, tak og stolper ligger foran.

- **Egne veggtyper:** se avsnittet [Egne veggtyper](#egne-veggtyper). Kledningen er en del av veggtypen.
- **Kledning** velges på veggtypen (**Rediger veggtyper** ved veggtypen, eller **Prosjekt → Veggtyper**): liggende kledning, stående dobbelfals, tømmermannskledning, laft, plater, pusset mur eller ingen. Bordbredden (stokkhøyden for laft) settes ved siden av.
- **Én vegg med annen kledning:** velg veggen og velg **Kledning** i panelet. «Som veggtypen» går tilbake til veggtypens kledning.
- **Tekking** velges på taket (Tekking): takpapp, torvtak, stålplater, skifer eller takstein.
- **På tegningsarket** velger du **Mønster på fasader**: fullt mønster, bare ved hjørnene eller av. Knappen **Lag materialtekster på fasadene** legger en merknad for kledning og tekking på hver fasade. Trykker du igjen, erstattes de. De kan flyttes, endres og slettes som andre påtegninger.
- I DXF ligger mønsteret på et eget lag, MONSTER.

## 3D og fasader

Øverst i panelet til høyre ser du bygget i 3D. Dra for å rotere, bruk hjulet for zoom og høyreklikk for å panorere. Knappene **Nord, Øst, Sør, Vest** viser fasadene, og **K** går gjennom 3D og fasadene (Shift+K motsatt vei). Du kan klikke på ting i 3D for å velge dem. Under den nederste etasjen vises en grå gulvplate som følger ytterkanten av hvert bygg (et L-hus får en L-formet plate). Er ikke veggene lukket rundt et bygg (en gapahuk), blir platen et rektangel rundt veggene. Vegger som henger i et bygg uten å lukke det, som en carport eller en levegg, får ingen plate.

Knappene til høyre over 3D-bildet: pilen ned skjuler 3D (og gir mer plass til innstillingene), de to pilene forstørrer 3D over hele planen (trykk igjen for å gjøre det mindre), og pilen mot høyre skjuler hele panelet. Valgene huskes til neste gang.

## 2D-tegninger (Y)

Egne 2D-tegninger med linjer, polylinjer, sirkler, buer og tekst, uten kobling til etasjene. Trykk **Y** eller klikk **2D** øverst. Første gang lager du en tegning med **Ny 2D-tegning** i panelet til høyre. Lista øverst viser 2D-tegningene i stedet for etasjene, og **PgUp** og **PgDn** bytter tegning. Hver tegning husker sin egen zoom.

- **Velg:** klikk på en strek. Er den i en gruppe, velges hele gruppen. Shift veksler, Ctrl legger til, Shift+Ctrl tar bort. Dra fra venstre for det som er helt innenfor, fra høyre for alt som berøres. **Ctrl+A** velger alt på lagene som vises. Det som er valgt, får små firkanter på endene og nodene. Dra en firkant for å flytte punktet, med snapping som når du tegner (Esc avbryter). På en sirkel endrer firkantene på kanten radiusen, og sentrum flytter den. Dobbeltklikk på en tekst eller merknad for å rette teksten.
- **M** flytter med basispunkt, **Ctrl+M** kopierer, **Q** roterer. Skriv avstand eller vinkel og trykk Enter, som i planen.
- **G** grupperer det valgte, **Shift+G** løser opp gruppen. **Delete** sletter.
- **Panelet:** uten noe valgt ser du tegningene (ny, nytt navn, slett) og lagene: gjeldende lag (nye streker havner der), vis eller skjul, bredde (snitt, synlig, tynn) og strektype (hel, stiplet, strekpunkt). En valgt strek har lag, strektype, bredde og mål. Er flere valgt, kan du endre lag, strektype og bredde på alle.

**Tegne:** verktøyene står i paletten til venstre. Nye streker havner på gjeldende lag (velges i panelet mens verktøyet er valgt). Skriv et tall og trykk Enter i stedet for å klikke: lengden går i retningen musa peker. **Shift** eller en piltast låser retningen. Esc, Enter, høyreklikk eller dobbeltklikk avslutter, og samme tast igjen beholder verktøyet. Tegningen er 1:1 i mm: målet vises ved musa mens du tegner, og frie punkter rundes til hele mm når du har zoomet inn (5 eller 10 mm når du har zoomet ut).

| Tast | Verktøy | Slik virker det |
|---|---|---|
| L | Linje | Klikk punkt etter punkt, hver linje for seg. Backspace angrer siste linje. **Tab** gir polylinje (én strek): Enter lagrer den åpen, klikk på første punkt lukker den. |
| K | Firkant | To hjørner, eller første hjørne og skriv bredde;høyde (ett tall gir kvadrat). |
| C | Sirkel | Midtpunkt og et punkt på sirkelen, eller skriv radius. |
| B | Bue | Start, slutt og et punkt på buen. **Tab** gir bue med senter: senter, start (radius) og slutten mot klokka, eller skriv buevinkelen (negativ: med klokka). |
| X | Tekst | Klikk der teksten skal stå, skriv teksten og høyden. Høyde og justering for neste tekst står i panelet. |
| S | Merknad | Klikk der pilen skal peke, så der teksten skal stå, og skriv teksten. |

I tekst og merknad gir **Shift+Enter** ny linje, og Enter lagrer. Det gjelder også på arket.

Punktene fester seg som i planen: til endepunkter, midtpunkter, sentrum, kvadranter, skjæringer og på strekene, og fra forrige punkt vannrett, loddrett eller 45° til der linjen treffer en strek, vinkelrett ned på en strek, og med stiplede hjelpelinjer på linje med punkter i tegningen (slås av og på i Snapp-menyen). Hva punktet fester seg til, vises med et merke og et navn ved musa, som når du tegner vegger: firkant på endepunkter, trekant på midtpunkter og så videre.

**Fyll:** firkant, sirkel og lukket polylinje kan ha **Fyll** (Ingen, Dekkende eller Skravur), med **Farge** og **Kantlinje**, som på arket. Velg det i panelet før du tegner, eller for figuren som er valgt. En dekkende figur skjuler det som ligger under. Klikk inne i en figur med fyll for å velge den. Skravuren har lik avstand på skjermen uansett zoom, eller den avstanden i mm du skriver i **Avstand**.

**På tegningsarket og som DXF:** en 2D-tegning med **Med på tegningsarket** krysset av (i panelet når ingenting er valgt) ligger på arket som en egen tegning, med navnet som tittel, og kommer med i PDF og DXF. Målestokk, plass og påtegning virker som for de andre tegningene. Lag som er av, tas ikke med. Knappen **DXF 1:1** lagrer tegningen alene som DXF i mm, med koordinatene slik de er i tegningen. Buer og sirkler blir polylinjer, og skravur blir svart på arket.

**Utsnitt og kopier på arket:** velg 2D-tegningen på arket. **Beskjær** viser hele tegningen svakt, og du drar et rektangel rundt det som skal vises (Esc avbryter). **Hele tegningen** tar bort utsnittet. **Kopier visningen** lager en visning til av samme tegning, med samme målestokk og utsnitt, men egen plass og egen påtegning, så du kan vise flere deler av tegningen. **Slett kopien** fjerner den. Teksten i 2D-tegningen er i mm i tegningen og blir større eller mindre med målestokken. Tekst som skal ha fast størrelse på arket, legger du på som påtegning.

**Planen som bakgrunn:** velg en etasje under **Bakgrunn** i panelet. Planen for etasjen vises grått under strekene, og punktene fester seg til hjørnene i den, så du kan tegne detaljer som passer med planen. Bakgrunnen kan ikke velges eller endres her, og den kommer ikke på tegningsarket. Den følger med når planen endres.

**Les inn DXF:** knappen **Les inn DXF …** i panelet gjør en DXF-fil om til en ny 2D-tegning med streker du kan endre. Lagene blir med (også om de er av, og stiplede streker), og hver blokk (dør, symbol) blir én gruppe som velges samlet. Æ, ø og å leses riktig også fra gamle DOS-tegninger. Tegningen kommer ikke på arket før du krysser av for det, så du kan rydde bort ramme og tegningshode først. Skravur, ellipser, splines og attributter leses ikke, og meldingen sier hvor mange det gjaldt. Angre (Ctrl+Z) tar bort hele innlesingen. En DWG-fil må lagres som DXF først, for eksempel med DWG TrueView eller ODA File Converter, som er gratis.

## Tegningsark

Klikk **Tegningsark** øverst, eller trykk **A**. Programmet lager plan, snitt A-A og fire fasader med:

- automatiske målkjeder rundt bygget i planen
- romnavn og areal, snittmarkering og nordpil
- koter for gulv, gesims, møne og terreng
- et enkelt snitt: vegger, tak, dekker, fundament og trapper skåret, og det som ligger bak snittet som streker. Møbler, kledningsmønster og hver bjelke i bjelkelaget tegnes ikke i snittet. Høydemål (fri høyde, gesims og møne) legger du på selv med Mål (T) på arket ved behov.
- et kompakt tegningshode (120 × 46 mm) med DNT Oslo og Omegn-logo

Påtegningsverktøyene (tekst, merknad, mål, linje, firkant, sirkel og flytt) står i menyen til venstre. Panelet til høyre viser tegningene på arket og innstillingene, eller feltene for verktøyet eller påtegningen du har valgt. 3D vises ikke på arket.

I panelet fyller du inn tegningshodet (tiltak, tiltakshaver, adresse, gnr/bnr, kommune, tegnet av, dato, tegningsnummer og revisjon). Der velger du også arkformat (A3, A2, A1), standard målestokk, kote for gulv og hvor snittet skal gå. Får ikke tegningene plass på ett ark, fordeles de på flere.

**Flytte tegningene og velge målestokk per tegning:** Dra en tegning (plan, snitt eller fasade) dit du vil ha den på arket. Den fester seg på linje med kantene til de andre tegningene, og røde stiplede linjer viser hva den er på linje med. En tegning du har flyttet, står fast. De andre fordeles rundt den. Under **Tegninger på arket** i panelet velger du målestokk for hver tegning (1:20, 1:50, 1:100, 1:200 eller 1:500, eller som arket), og **Auto** lar programmet plassere en flyttet tegning igjen. Har tegningene på et ark ulik målestokk, står det «Som vist» i tegningshodet, og målestokken står ved hver tegning.

**Velge ark og skjule mål og tekst per tegning:** Klikk på en tegning under **Tegninger på arket** i panelet. Under lista velger du **Ark** (Automatisk, Ark 1, Ark 2 …). En tegning med valgt ark ligger alltid der, og de andre fordeles på arkene som før. Får den ikke plass, får du en advarsel. **Vis mål** og **Vis romnummer og tekst** slår av og på målene og teksten fra modellen (romnummer, romnavn, møbelnavn, tekst) for den ene tegningen. Påtegning du har lagt på arket, står alltid.

**Dør- og vindusskjema:** Kryss av for **Dør- og vindusskjema** i panelet. Like dører og vinduer samles i typer (D1, D2 … og V1, V2 …) med beskrivelse, bredde × høyde, brystning og antall. Skjemaet blir en egen tegning på arket, og typen står ved hver dør og hvert vindu i planene.

**Påtegning på arket** (ligger bare på arket, ikke i modellen). Velg verktøyet i menyen til venstre eller med tasten:

| Tast | Påtegning |
|---|---|
| X | Tekst. S bytter mellom tekst og merknad med pil (klikk der pilen skal peke, så der teksten skal stå). Tab bytter tekststørrelse. |
| L | Linje: klikk start og slutt. |
| K | Firkant: klikk to motsatte hjørner. |
| C | Sirkel: klikk midtpunktet og så et punkt på sirkelen. |
| O | Friform: klikk hjørnene, og lukk figuren ved å klikke på det første punktet eller trykke Enter. |
| T | Mål: klikk to punkter og så mållinjen. Over eller under punktene blir målet vannrett, til siden blir det loddrett. Tab bytter retning. |
| M | Flytt med basispunkt: en påtegning, eller en hel tegning (klikk i tegningen) |
| Mellomrom | Tilbake til Velg |
| Esc, høyreklikk | Avbryt punktene du har klikket, så verktøyet, så markeringen. Er Fil- eller Snapp-menyen åpen, lukker Esc bare den. |
| Backspace | Tar bort siste punkt du har klikket. Midt i en påtegning sletter verken Backspace eller Delete noe. I Velg sletter Delete og Backspace den valgte påtegningen. |
| F | Tilpass arket til vinduet |
| A | Tilbake til visningen du var i. V, G, B, R og Y går til plan, fundament, dekker, tak og 2D. |
| Ctrl+P | Lag PDF |

Firkant, sirkel og friform kan ha **Fyll** (i panelet når verktøyet eller figuren er valgt): Ingen, Dekkende (hvit, skjuler det som ligger under, også i DXF) eller Skravur (skrå streker). Med fyll kan du ta bort **Kantlinje**, så bare fyllet vises.

**Farge på planene:** Kryss av for **Farge** i panelet. Da fylles veggene i planene med fargen til veggtypen, søyler får lys farge og møbler fargen de har i 3D (**Farge** på møbelet), på arket, i PDF og i DXF. Uten avkrysning er tegningene svart-hvitt som før.

**Smal skjerm:** **Skjul panelet** øverst i panelet gir arket hele bredden. **Panel** oppe til høyre henter det tilbake.

Samme verktøytast to ganger beholder verktøyet, som i planen. Er en påtegning valgt, bytter Tab retning på målet eller størrelse på teksten.

Dobbeltklikk på en påtegning, et romnavn, en tekst fra planen eller tegningshodet for å skrive ny tekst. Med Tekst (X) aktiv holder det å klikke på en påtegning eller en tekst fra planen som finnes (romnavn endres med dobbeltklikk). Med merknad aktiv gjelder det påtegningene. Ctrl+Z midt i en påtegning eller en flytting tar bare bort punktene, og Ctrl+Z mens du drar en påtegning eller en tegning avbryter draget. Musehjulet zoomer rundt punktet under musa. Tall og Enter gjør ingenting på arket. Romnavn og tekst fra planen endres i modellen, så de blir riktige overalt. Dobbeltklikk i en tegning for å velge målestokk for den.

Klikk i en tom del av en tegning for å velge og flytte tegningen. Du ser påtegningen under musa før du klikker. En rød firkant betyr at punktet fester seg til tegningen eller til et annet mål. Mållinjen legger seg på linje med andre mål når du er nær. Klikk på en påtegning for å endre den. Dra for å flytte den. På en merknad flytter du pilspissen, teksten eller hele merknaden etter hvor du tar tak. Musehjulet zoomer arket, og punktet under musa står i ro, også når arket er mindre enn vinduet. F (Tilpass) setter arket tilbake midt i vinduet.

**Eksport:** Eksporter PDF (vektor, A3 eller større) eller DXF (i mm på papiret, med lag for kontur, mål, tekst og skravur).

## Om programmet

- Kjente begrensninger: ingen svingt trapp og ikke rekkverk, terreng bare som bakkelinje, og tak legges i én etasje om gangen.
- Kildekoden ligger på <https://github.com/dntoslo/tegne>.
- Alt du gjør med musa, finnes også som kommandoer (se **Kommandoer** nederst i panelet til høyre). Claude bruker de samme kommandoene.
- **Innspill:** Knappen Innspill øverst til høyre sender et forbedringsforslag, en feil eller et spørsmål rett til oss. Navn er valgfritt. Det som sendes med automatisk (visning, verktøy, nettleser, siste feilmeldinger), ser du i skjemaet før du sender. Tegningen sendes bare med hvis du krysser av for det. Ctrl+Enter sender, Esc lukker.
- **Claude kan tegne for deg:** Velg Fil → Koble Claude til DNT Tegn og lim kommandoen inn i PowerShell (én gang per PC). Da kan Claude Desktop eller Claude Code åpne DNT Tegn i et eget Edge-vindu, tegne vegger, dører, tak og fundament, ta skjermbilder og lagre PDF, IFC og DXF. Du ser alt i vinduet og kan angre med Ctrl+Z. Claude tegner ytterveggene mot klokka (fast regel), så dører og vinduer får riktig side. Et hus Claude tegner i ett kall, er ett angresteg.
