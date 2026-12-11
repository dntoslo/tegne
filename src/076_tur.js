/* ================= Omvisning: «Vis meg rundt» (Hjelp-menyen) =================
   Peker på delene av vinduet og sier hva de heter (JLo 11. desember 2026, unntak fra fryslisten).
   Kjører ingen kommandoer og endrer ikke modellen. Bare visningen byttes til Tak i ett steg, og settes tilbake etterpå.
   Mens omvisningen er åpen, tar den tastene (Enter og pil høyre neste, pil venstre tilbake, Esc avslutter) og musa utenfor kortet.
   Første besøk: et lite kort nederst tilbyr omvisningen én gang (localStorage dnttegn.tur), ikke under testene (navigator.webdriver). */
const TUR_KEY='dnttegn.tur',TUR_GUIDE='hjelp/tutorial-anneks.html',TUR_PDF='hjelp/tutorial-anneks.pdf';
// m: elementet som vises (velger eller liste, rammen går rundt alle), alt: reserve når m ikke synes (xAlt er teksten da),
// vis: modulen som vises i steget. Steg uten m står midt i vinduet.
const TUR_STEG=[
 {t:'Vis meg rundt',x:'Her ser du hvor ting er i DNT Tegn og hva de heter. Gå videre med <b>Enter</b> eller pil høyre, tilbake med pil venstre. <b>Esc</b> avslutter. Omvisningen endrer ikke tegningen din.'},
 {m:'#modes',t:'Modulene',x:'Programmet er delt i moduler: <b>Plan</b> (V), <b>Fundament</b> (G), <b>Dekker</b> (B), <b>Tak</b> (R), <b>2D</b> (Y) og <b>Tegningsark</b> (A). Klikk på en fane eller trykk bokstaven for å bytte.'},
 {m:'#tools',t:'Verktøyene',x:'Verktøyene står i stripa til venstre. Bokstaven på knappen er hurtigtasten. I Plan er det for eksempel <b>W</b> vegg, <b>D</b> dør, <b>N</b> vindu, <b>O</b> rom, <b>E</b> trapp og <b>T</b> mål. Mellomrom går tilbake til Velg.'},
 {m:'#tools',vis:'roof',t:'Verktøyene skifter med modulen',xOpptatt:'Hver modul har sine egne verktøy i stripa. I <b>Tak</b> er det for eksempel saltak, pulttak, flatt tak og mønelinje. Du er midt i noe nå, så omvisningen bytter ikke modul for å vise det.',x:'Nå vises modulen <b>Tak</b>, og stripa har fått takverktøyene: saltak, pulttak, flatt tak og mønelinje. Hver modul har sine egne verktøy. Når du går videre, kommer du tilbake dit du var.'},
 {m:'#hud',t:'Statuslinja',x:'Nederst står det hva verktøyet venter på, og tallene du skriver. Du kan skrive mål mens du tegner, for eksempel 4000 og Enter for en vegg på 4 meter.'},
 {m:'aside',alt:'#bPanelShow',t:'Panelet',x:'<b>Panelet</b> er feltet til høyre. Øverst ser du bygget i 3D og fasadene, under står innstillingene for det du holder på med.',xAlt:'<b>Panelet</b> er skjult nå. Knappen <b>Panel</b> henter det fram igjen. Der ser du bygget i 3D, fasadene og innstillingene.'},
 {m:'#v3',alt:'aside',t:'3D og fasader',x:'Øverst i panelet vises bygget i 3D. Dra for å rotere og bruk hjulet for å zoome. Nord, Øst, Sør og Vest viser fasadene, og <b>K</b> bytter mellom dem.'},
 {m:'#props',alt:'aside',t:'Innstillinger og egenskaper',x:'Her står innstillingene for verktøyet du har valgt, for eksempel veggtype og høyde. Har du merket noe, står egenskapene til det her, og du endrer dem ved å skrive nye tall. Mål er i millimeter.'},
 {m:'#bPanelHide',alt:'#bPanelShow',t:'Skjul og vis panelet',xIngen:'På en smal skjerm ligger panelet under tegningen. Rull ned for å komme til det.',x:'Pila skjuler panelet når du vil ha mer plass til tegningen. Knappen <b>Panel</b> øverst til høyre henter det tilbake.'},
 {m:'#fileMenu',t:'Fil',x:'Under <b>Fil</b> lager du nytt prosjekt, åpner (Ctrl+O) og lagrer (Ctrl+S), åpner eksemplene og eksporterer PDF, DXF og IFC. Tegningen lagres som utkast i nettleseren mens du jobber, men lagre den som fil for å ta vare på den.'},
 {m:['#lvlSel','#bUndo','#bRedo'],t:'Etasje og angre',x:'Her velger du etasjen du tegner i, eller du blar med PgUp og PgDn. Pilene angrer (<b>Ctrl+Z</b>) og gjør om (<b>Ctrl+Y</b>).'},
 {m:['#snapMenu','#bFeedback'],t:'Snapp og Innspill',x:'<b>Snapp</b> bestemmer hva punktene fester seg til, som hjørner, midtpunkt, vegger og rutenett. Med <b>Innspill</b> sender du forslag, feil eller spørsmål om programmet.'},
 {m:'#helpMenu',t:'Hjelp',x:'Under <b>Hjelp</b> finner du denne omvisningen, guiden og bruksanvisningen. <b>F1</b> åpner bruksanvisningen.'},
 {t:'Alt har hurtigtaster',x:`Alle moduler og verktøy har en hurtigtast. Den står på knappen, og den vises når du holder musa over. Med én hånd på tastaturet og én på musa går det fort.<br><br>Vil du prøve? Guiden <b>Kom i gang</b> forklarer programmet og tar deg steg for steg gjennom et lite anneks med rom, hems og trapp. Den finnes også <a href="${TUR_PDF}" target="_blank" rel="noopener" id="turPdf">som PDF</a>.`}];
// i: steget som vises (-1 = lukket), fra: visningen da omvisningen startet, byttet: visningen før et steg byttet modul
const TUR={i:-1,fra:null,byttet:null};
// er noe under arbeid (veggkjede, frihånd, flytt, 2D-strek, påtegning, utsnitt)? Da byttes ikke modul, for setTool ville fullført eller forkastet det.
const turOpptatt=()=>!!(chain||fdraw||rdraw||stdraw||sodraw||foundMovePick||act||drag||dimSt||D2D||ANN.mode||CROP);
const turSynlig=el=>{if(!el||el.closest('[hidden]'))return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(el).visibility!=='hidden'};
// elementene steget peker på (tom liste: midt i vinduet), og om reserven ble brukt
function turMaal(st){for(const[m,alt]of[[st.m,false],[st.alt,true]]){if(!m)continue;const els=[].concat(m).map(s=>document.querySelector(s)).filter(turSynlig);if(els.length)return{els,alt}}return{els:[],alt:!!st.m}}
function turLag(){if($('#turLag'))return;
 const lag=document.createElement('div');lag.id='turLag';
 // musa utenfor kortet når ikke tegningen
 for(const ev of['pointerdown','pointerup','click','dblclick','contextmenu','wheel'])lag.addEventListener(ev,e=>{e.preventDefault();e.stopPropagation()},{passive:false});
 const boks=document.createElement('div');boks.id='turBoks';
 const k=document.createElement('div');k.id='turKort';k.setAttribute('role','dialog');k.setAttribute('aria-modal','true');k.setAttribute('aria-labelledby','turTittel');
 k.innerHTML=`<h3 id="turTittel"></h3><div id="turTekst"></div><div class="turBunn"><span id="turTeller"></span><span class="sp"></span>
<button id="turAvslutt" title="Avslutt omvisningen (Esc)">Avslutt</button><button id="turTilbake" title="Forrige (pil venstre)">Tilbake</button>
<button id="turNeste" class="on" title="Neste (Enter eller pil høyre)">Neste</button><a id="turGuide" class="turKnapp" href="${TUR_GUIDE}" target="_blank" rel="noopener">Åpne guiden</a>
<button id="turFerdig" class="on" title="Avslutt omvisningen (Enter)">Ferdig</button></div>`;
 document.body.append(lag,boks,k);
 $('#turAvslutt').onclick=()=>turSlutt();$('#turTilbake').onclick=()=>turVis(TUR.i-1);$('#turNeste').onclick=()=>turVis(TUR.i+1);
 $('#turFerdig').onclick=()=>turSlutt();$('#turGuide').addEventListener('click',()=>setTimeout(turSlutt,0))}
// bytter modul for et steg, og tilbake (visning, verktøy, valgt, etasje og forrige visning er bare UI-tilstand)
function turBytt(v){if(!TUR.byttet&&turOpptatt())return false;if(!TUR.byttet)TUR.byttet={v:sheetOn?'sheet':mainView,tool,sel:[...SEL],lvl:curLvl,prev:prevView};if(mainView!==v||sheetOn)setMainView(v);return true}
function turTilbake(){const b=TUR.byttet;if(!b)return;TUR.byttet=null;
 if((sheetOn?'sheet':mainView)!==b.v)setMainView(b.v);if(b.v!=='sheet'&&tool!==b.tool)setTool(b.tool);
 if(curLvl!==b.lvl&&M.levels.some(l=>l.id===b.lvl))curLvl=b.lvl;prevView=b.prev;SEL=b.sel.filter(id=>findEl(id));changed(false)}
function turVis(i){if(i<0||i>=TUR_STEG.length)return;TUR.i=i;const st=TUR_STEG[i],siste=i===TUR_STEG.length-1;
 const byttet=st.vis?turBytt(st.vis):(turTilbake(),true);
 const{els,alt}=turMaal(st);TUR.els=els;
 $('#turTittel').textContent=st.t;$('#turTekst').innerHTML=!byttet&&st.xOpptatt?st.xOpptatt:!els.length&&st.xIngen?st.xIngen:alt&&st.xAlt?st.xAlt:st.x;$('#turTeller').textContent=`${i+1} av ${TUR_STEG.length}`;
 $('#turTilbake').disabled=i===0;$('#turNeste').hidden=siste;$('#turAvslutt').hidden=siste;$('#turGuide').hidden=!siste;$('#turFerdig').hidden=!siste;
 // på smal skjerm ruller hele siden (panelet ligger under planen): rull målet inn, både ned og opp igjen
 if(els[0]){const b=els[0].getBoundingClientRect();if(b.top<0||b.top>innerHeight*0.8)els[0].scrollIntoView({block:'nearest'})}
 turPlasser();requestAnimationFrame(turPlasser)}
// rammen rundt målet og kortet ved siden av, innenfor vinduet. Uten mål står kortet midt i vinduet (rammen er da et punkt midt i).
function turPlasser(){if(TUR.i<0)return;const boks=$('#turBoks'),k=$('#turKort'),W=innerWidth,H=innerHeight,m=8,pad=5;
 let r=null;for(const el of TUR.els||[]){const b=el.getBoundingClientRect();r=r?{l:Math.min(r.l,b.left),t:Math.min(r.t,b.top),r:Math.max(r.r,b.right),b:Math.max(r.b,b.bottom)}:{l:b.left,t:b.top,r:b.right,b:b.bottom}}
 if(r){r={l:Math.max(2,r.l-pad),t:Math.max(2,r.t-pad),r:Math.min(W-2,r.r+pad),b:Math.min(H-2,r.b+pad)};boks.classList.remove('tom')}
 else{r={l:W/2,t:H/2,r:W/2,b:H/2};boks.classList.add('tom')}
 Object.assign(boks.style,{left:r.l+'px',top:r.t+'px',width:(r.r-r.l)+'px',height:(r.b-r.t)+'px'});
 const cw=k.offsetWidth,ch=k.offsetHeight,g=14,cl=(v,a,b)=>Math.max(a,Math.min(b,v));let x,y;
 if(boks.classList.contains('tom')){x=(W-cw)/2;y=(H-ch)/2}
 else{const lav=r.b-r.t<H/3,fri={under:H-r.b-g-m>=ch,over:r.t-g-m>=ch,hoyre:W-r.r-g-m>=cw,venstre:r.l-g-m>=cw};
  const rek=lav?['under','over','hoyre','venstre']:['hoyre','venstre','under','over'],s=rek.find(s=>fri[s])||'midt';
  if(s==='under'||s==='over'){x=r.l;y=s==='under'?r.b+g:r.t-g-ch}else if(s==='hoyre'||s==='venstre'){x=s==='hoyre'?r.r+g:r.l-g-cw;y=r.t}else{x=(W-cw)/2;y=(H-ch)/2}}
 k.style.left=cl(x,m,W-cw-m)+'px';k.style.top=cl(y,m,H-ch-m)+'px'}
// tastene går til omvisningen og ikke til verktøyene (fanges før programmets egne lyttere)
// Tastene til nettleseren slipper gjennom: F-tastene (F1 åpner bruksanvisningen, F5 laster på nytt) og Ctrl med R, F, L, T, W, +, - og 0.
const turSlipp=e=>/^F\d+$/.test(e.key)||((e.ctrlKey||e.metaKey)&&/^[rflwtRFLWT+\-=0]$/.test(e.key));
function turTast(e){if(TUR.i<0||turSlipp(e))return;e.stopImmediatePropagation();if(e.type!=='keydown'){if(e.key===' '||e.key==='Enter')e.preventDefault();return}
 const k=e.key,i=TUR.i,a=document.activeElement,iKort=a&&a!==document.body&&$('#turKort').contains(a);
 if(k==='Tab'){if(!iKort){e.preventDefault();(TUR.i===TUR_STEG.length-1?$('#turFerdig'):$('#turNeste')).focus()}return}
 e.preventDefault();
 if(k==='Escape')turSlutt();
 else if((k===' '||k==='Enter')&&iKort&&a.id!=='turNeste'&&a.id!=='turFerdig')a.click();
 else if(k===' '&&iKort){if(i===TUR_STEG.length-1)turSlutt();else turVis(i+1)}
 else if(k==='Enter'||k==='ArrowRight'){if(i===TUR_STEG.length-1)turSlutt();else turVis(i+1)}
 else if(k==='ArrowLeft')turVis(i-1)}
addEventListener('keydown',turTast,true);addEventListener('keyup',turTast,true);
addEventListener('resize',()=>turPlasser());addEventListener('scroll',()=>turPlasser(),true);
function turStart(){turHilsenBort();if(TUR.i>=0)return;
 for(const d of document.querySelectorAll('details.menu[open]'))d.open=false;
 if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
 turLag();TUR.fra={v:sheetOn?'sheet':mainView,tool};TUR.byttet=null;document.body.classList.add('tur');
 try{localStorage.setItem(TUR_KEY,'1')}catch(e){}
 turVis(0)}
function turSlutt(){if(TUR.i<0)return;turTilbake();TUR.i=-1;TUR.els=[];document.body.classList.remove('tur');
 for(const id of['#turLag','#turBoks','#turKort'])$(id)?.remove();
 // tilbake til visningen omvisningen startet fra (turTilbake har gjort det, dette er for sikkerhets skyld)
 const f=TUR.fra;TUR.fra=null;if(f&&(sheetOn?'sheet':mainView)!==f.v)setMainView(f.v)}
// Første besøk: et lite kort som ikke stenger for noe. Vises én gang, ikke under testene, i en ramme eller når adressen har noe med seg.
function turHilsen(o={}){if(TUR.i>=0||$('#turHilsen'))return false;
 if(!o.tving){try{if(localStorage.getItem(TUR_KEY))return false}catch(e){return false}
  if(navigator.webdriver||framed||location.search||location.hash||dlgOpen())return false}
 try{localStorage.setItem(TUR_KEY,'1')}catch(e){}
 const d=document.createElement('div');d.id='turHilsen';d.setAttribute('role','status');
 d.innerHTML='<span>Ny i DNT Tegn?</span><button id="turHilsenJa" class="on">Vis meg rundt (1 minutt)</button><button id="turHilsenNei" title="Omvisningen ligger under Hjelp">Nei takk</button>';
 document.body.append(d);$('#turHilsenJa').onclick=turStart;$('#turHilsenNei').onclick=turHilsenBort;return true}
function turHilsenBort(){$('#turHilsen')?.remove()}
$('#bTur').onclick=()=>{$('#helpMenu').open=false;turStart()};
for(const a of document.querySelectorAll('#helpMenu a'))a.addEventListener('click',()=>{$('#helpMenu').open=false});
document.addEventListener('pointerdown',e=>{if(!$('#helpMenu').contains(e.target))$('#helpMenu').open=false});
// etter oppstarten (07_io.js), når planen er tegnet
setTimeout(()=>turHilsen(),1500);
