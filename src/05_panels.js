/* ================= Egenskapspanel og verktøymenyer ================= */
const getPath=(o,p)=>p.split('.').reduce((x,k)=>x==null?x:x[k],o);
const opts=(obj,cur)=>Object.entries(obj).map(([k,n])=>`<option value="${esc(k)}"${String(k)===String(cur)?' selected':''}>${esc(typeof n==='string'?n:n.name)}</option>`).join('');
const TYPE_ROLES={ext:'Yttervegg',inner:'Innervegg',skjerm:'Levegg, gjerde'};
const typeRole=t=>t.skjerm?'skjerm':t.ext?'ext':'inner';
// withNew: siste valg i lista er «Ny veggtype …» (NEW_TYPE), som lager en ny type (veggverktøyet og en valgt vegg)
const NEW_TYPE='+ny';
function typeOpts(cur,withNew){return Object.entries(M.types).map(([k,t])=>`<option value="${esc(k)}"${k===cur?' selected':''}>${esc(t.name)} (${t.t})</option>`).join('')+(withNew?`<option value="${NEW_TYPE}">Ny veggtype …</option>`:'')}
/* ---------- Egne veggtyper ----------
   Redigeringen (typesHTML, bindTypes) står i Prosjekt-panelet, og kan åpnes rett i panelet for veggverktøyet og en valgt vegg
   med «Rediger veggtyper» (TYPES_OPEN, huskes til den lukkes). «Ny veggtype …» (knapp eller siste valg i lista) kopierer typen,
   gir den til veggen eller verktøyet, åpner redigeringen og setter fokus i navnefeltet. */
let TYPES_OPEN=false;
// siste «Ny veggtype …»: nøkkelen og typen veggverktøyet sto på før, så angre setter den tilbake (changed i 07)
let WT_PREV=null;
const TYPES_HELP='Egne veggtyper får navn, tykkelse, farge, rolle (yttervegg, innervegg eller levegg) og kledning. Kledningen vises som mønster på fasadene og i tegningsarket, og kan overstyres på hver vegg. En type kan slettes når ingen vegger bruker den.';
function typesHTML(){return`<div class="types">${Object.entries(M.types).map(([k,t])=>{const n=M.walls.filter(w=>w.type===k).length,cw=CLAD[t.clad]?.w;return`<div class="ty">
  <div class="tyA"><input type="color" data-tcol="${esc(k)}" value="${esc(t.c)}" aria-label="Farge på ${esc(t.name)}" title="Farge i planen og 3D"><input data-tn="${esc(k)}" value="${esc(t.name)}" maxlength="80" aria-label="Navn på veggtypen"><span class="tyT"><input class="num" data-ty="${esc(k)}" type="number" step="1" min="1" value="${t.t}" aria-label="Tykkelse for ${esc(t.name)}"> mm</span></div>
  <div class="tyB"><select data-trole="${esc(k)}" aria-label="Hva veggtypen gjør" title="Yttervegger lukker et bygg (fundament, dekke, tak). Levegg og gjerde lukker aldri bygg eller rom.">${opts(TYPE_ROLES,typeRole(t))}</select><select data-tc="${esc(k)}" aria-label="Kledning for ${esc(t.name)}">${opts(CLAD,t.clad||'ingen')}</select>${cw?`<span class="tyT"><input class="num" data-tw="${esc(k)}" type="number" step="10" value="${t.cladW||cw}" aria-label="Bordbredde"> ${t.clad==='laft'?'stokk':t.clad==='plater'?'plate':'bord'}</span>`:''}
  <span class="tyN" title="Vegger med denne typen">${n||''}</span><button class="tyDel" data-tdel="${esc(k)}" ${n?`disabled title="Brukes av ${n} ${n===1?'vegg':'vegger'}"`:'title="Slett veggtypen"'} aria-label="Slett ${esc(t.name)}">×</button></div></div>`}).join('')}</div>`}
function bindTypes(P){
 P.querySelectorAll('[data-ty]').forEach(i=>i.onchange=()=>numField(i,v=>run('setType',{key:i.dataset.ty,t:v})));
 P.querySelectorAll('[data-tc]').forEach(i=>i.onchange=()=>{i.blur();run('setType',{key:i.dataset.tc,clad:i.value})});
 P.querySelectorAll('[data-tw]').forEach(i=>i.onchange=()=>numField(i,v=>run('setType',{key:i.dataset.tw,cladW:v})));
 P.querySelectorAll('[data-tn]').forEach(i=>i.onchange=()=>{const k=i.dataset.tn;try{run('setType',{key:k,name:i.value})}catch(e){i.value=M.types[k].name}});
 P.querySelectorAll('[data-tcol]').forEach(i=>i.onchange=()=>{try{run('setType',{key:i.dataset.tcol,c:i.value})}catch(e){}});
 P.querySelectorAll('[data-trole]').forEach(i=>i.onchange=()=>{i.blur();const r=i.value;try{run('setType',{key:i.dataset.trole,ext:r==='ext',skjerm:r==='skjerm'})}catch(e){renderProps()}});
 P.querySelectorAll('[data-tdel]').forEach(b=>b.onclick=()=>{b.blur();try{run('deleteType',{key:b.dataset.tdel})}catch(e){}})}
// Knappene «Ny veggtype …» og «Rediger veggtyper» med redigeringen under når den er åpen (veggverktøyet og en valgt vegg)
function typesTools(){return`<div class="btns"><button data-a="newtype" title="Lag en ny veggtype (kopi av denne) med eget navn, tykkelse, farge og kledning">Ny veggtype …</button><button data-a="types" aria-expanded="${TYPES_OPEN}" title="Endre navn, tykkelse, farge, rolle og kledning på veggtypene. Det samme står i Prosjekt-panelet (Esc til ingenting er valgt).">${TYPES_OPEN?'Lukk veggtyper':'Rediger veggtyper'}</button></div>
 ${TYPES_OPEN?`<div id="typesEd"><h3>Veggtyper</h3>${typesHTML()}<p class="muted">${TYPES_HELP}</p></div>`:''}`}
// src: typen som kopieres. wall: id til veggen som får den nye typen (ett angresteg med typen).
function bindTypesTools(P,src,wall){
 P.querySelector('[data-a=newtype]')?.addEventListener('click',e=>{e.currentTarget.blur();newWallType(src,wall)});
 P.querySelector('[data-a=types]')?.addEventListener('click',e=>{e.currentTarget.blur();TYPES_OPEN=!TYPES_OPEN;renderProps();if(TYPES_OPEN)$('#typesEd')?.scrollIntoView({block:'nearest'})});
 if(TYPES_OPEN)bindTypes(P)}
function newWallType(srcKey,wall){const src=M.types[srcKey]||Object.values(M.types)[0]||TYPES.yv,prev=TS.wall.type;let i=1;while(M.types['egen'+i])i++;const key='egen'+i;
 const a={key,name:'Ny veggtype '+i,t:src.t,c:src.c,ext:!!src.ext,skjerm:!!src.skjerm,clad:src.clad||'ingen',...(src.cladW?{cladW:src.cladW}:{})};
 if(wall&&W(wall))runBatch([['setType',a],['updateWall',{id:wall,type:key}]]);else try{run('setType',a)}catch(e){}
 if(!M.types[key]){renderProps();return null}
 TS.wall.type=key;WT_PREV={key,prev};TYPES_OPEN=true;renderProps();draw();
 toast(`${a.name} er laget${wall?' og gitt til veggen':' og valgt i veggverktøyet'}. Skriv navnet og trykk Enter.`,4000);
 setTimeout(()=>{const f=document.querySelector(`#props [data-tn="${key}"]`);if(f){f.scrollIntoView({block:'nearest'});f.focus();f.select();
  // Ctrl+Z før navnet er endret angrer den nye typen (feltet har fått fokus av programmet, ikke av brukeren)
  f.addEventListener('keydown',ev=>{if((ev.ctrlKey||ev.metaKey)&&!ev.shiftKey&&!ev.altKey&&ev.key.toLowerCase()==='z'&&f.value===a.name&&M.types[key]?.name===a.name){ev.preventDefault();ev.stopPropagation();f.blur();undo()}})}},0);return key}
const rowN=(lbl,f,step=10,extra='')=>`<div class="row"><label>${lbl}</label><input class="num" type="number" step="${step}" data-f="${f}"${extra}></div>`;
const rowS=(lbl,f,options)=>`<div class="row"><label>${lbl}</label><select data-f="${f}">${options}</select></div>`;
// Kobler felt med data-f="sti" til et objekt; onSet(sti, verdi) kalles ved endring
// _ok: siste verdi i feltet som modellen har godtatt. En verdi som avvises, settes tilbake til den med en gang, også når fokus allerede er i neste felt.
function bindForm(P,obj,onSet){P.querySelectorAll('[data-f]').forEach(i=>{const path=i.dataset.f,val=getPath(obj,path);
 if(i.type==='checkbox')i.checked=!!val;else if(val!=null)i.value=String(typeof val==='number'?Math.round(val*100)/100:val);
 i._ok=i.type==='checkbox'?i.checked:i.value;
 // tekst med flere linjer: Enter lagrer, Shift+Enter gir ny linje
 if(i.tagName==='TEXTAREA')i.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();i.blur()}else if(e.key==='Escape'){i.value=String(val??'');i.blur()}e.stopPropagation()};
 if(i.tagName==='INPUT')i.onkeydown=e=>{if(e.key==='Enter'){i.blur()}else if(e.key==='Escape'){i.value=String(val??'');i.blur()}};
 // en nedtrekksliste slipper fokus etter valget, så hurtigtastene virker igjen med en gang
 // et tomt tallfelt (eller et tall nettleseren ikke kan lese) settes tilbake, det blir ikke 0. En endring som avvises, gir melding fra run, og panelet tegnes på nytt.
 // det samme gjør et fargefelt når fargen er valgt
 i.onchange=()=>{let v=i.type==='checkbox'?i.checked:i.value;if(i.tagName==='SELECT'||i.type==='color')i.blur();
  const back=()=>{if(i.type==='checkbox')i.checked=i._ok;else i.value=i._ok};
  if(i.type==='number'||i.dataset.num!=null){
   if(String(v).trim()===''){toast('Skriv et tall');back();return}v=+String(v).replace(',','.');if(!isFinite(v)){toast('Skriv et tall');back();return}}
  try{onSet(path,v);i._ok=i.type==='checkbox'?i.checked:i.value}catch(er){back();renderProps()}}})}
// tallfelt med egen behandling: tomt eller ugyldig tall gir melding, og feltet settes tilbake (også når kommandoen avviser verdien)
function numField(i,f){if(i._ok==null)i._ok=i.defaultValue;const v=String(i.value).trim().replace(',','.');if(v===''||!isFinite(+v)){toast('Skriv et tall');i.value=i._ok;return}try{f(+v);i._ok=i.value}catch(e){i.value=i._ok}}
const argsFor=(path,v)=>{const a={};setPath(a,path,v);return a};
/* Felles regler for felt, lister og knapper, så hurtigtastene virker igjen med en gang:
   Enter i et tekst- eller tallfelt bekrefter, Esc setter tilbake verdien feltet hadde, og begge slipper fokus (uten å gjøre noe mer).
   En nedtrekksliste slipper fokus når noe er valgt, og en bokstav eller Esc på en valgt liste slipper fokus (bokstaven går til hurtigtasten).
   Knapper slipper fokus etter klikk. Tekstvinduet (#txEd) og kommandofeltet har egne regler. */
const plainField=t=>t&&t.tagName==='INPUT'&&!['checkbox','radio','button','range','file','color'].includes(t.type);
// _h0: angrehistorikken da feltet fikk fokus, så Esc kan ta bort stegene piltastene lagret
// apiTouch telles opp av DNTTegn.run og load. Har API-et endret modellen mens feltet hadde fokus, tas ingen steg bort (de er ikke bare feltets).
let apiTouch=0;
addEventListener('focusin',e=>{const t=e.target;if(plainField(t)||t.tagName==='TEXTAREA'){t._v0=t.value;t._live=false;t._h0=hist.length;t._f0=fut.slice();t._a0=apiTouch}},true);
// Et panel som venter (propsStale), tegnes når ingen museknapp er nede i panelet (ellers byttes knappen ut mellom mus ned og mus opp, og
// klikket blir borte) og ingen skriver i et felt eller har en liste åpen i det. Står fokus på en knapp eller avkrysningsboks i panelet (Tab fra et felt),
// tegnes panelet med en gang, så det viser det modellen har, og fokus settes tilbake på det samme elementet.
let propsPtr=false;
const focusKey=a=>{if(a.id)return'#'+CSS.escape(a.id);const d=Object.entries(a.dataset)[0];if(d)return`${a.tagName}[data-${d[0].replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${CSS.escape(d[1])}"]`;
 const all=[...$('#props').querySelectorAll(a.tagName)];return{tag:a.tagName,i:all.indexOf(a)}};
function propsLater(){setTimeout(()=>{if(!propsStale||propsPtr)return;const P=$('#props'),a=document.activeElement,inP=!!a&&a!==document.body&&P.contains(a);
 if(inP&&(plainField(a)||a.tagName==='SELECT'||a.tagName==='TEXTAREA'))return;const k=inP?focusKey(a):null;renderProps();if(!k)return;
 const n=typeof k==='string'?P.querySelector(k):P.querySelectorAll(k.tag)[k.i];if(n&&n.focus)n.focus()},0)}
// Omtegning som ikke kommer fra panelet (arket tegnes på nytt litt etter en endring): står fokus på en knapp eller avkrysningsboks i panelet,
// tegnes det med propsLater, så fokus blir stående på samme element. Ellers som renderProps.
function propsSoon(){const a=document.activeElement;if(a&&a!==document.body&&$('#props').contains(a)&&!plainField(a)&&a.tagName!=='SELECT'&&a.tagName!=='TEXTAREA'){propsStale=true;propsLater()}else renderProps()}
addEventListener('focusout',e=>{if(propsStale&&$('#props').contains(e.target))propsLater()},true);
addEventListener('pointerdown',e=>{if($('#props').contains(e.target))propsPtr=true},true);
for(const ev of['pointerup','pointercancel'])addEventListener(ev,()=>{if(!propsPtr)return;propsPtr=false;propsLater()},true);
addEventListener('keydown',e=>{const t=document.activeElement;if(!t||t===document.body||t.closest('#txEd,#dlg,#fbDlg'))return;
 const halt=()=>{e.preventDefault();e.stopImmediatePropagation()};
 // Enter på en knapp med fokus (Tab dit) trykker knappen, og går ikke til hurtigtastene (som ellers avslutter veggkjeden eller svelges på arket)
 if(t.tagName==='BUTTON'&&e.key==='Enter'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.stopImmediatePropagation();return}
 if(t.tagName==='SELECT'){if(e.key==='Escape'){halt();t.blur()}else if(e.key.length===1&&e.key!==' '&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();t.blur()}return}
 // Esc: input-hendelsen gir verdien tilbake til det som leser feltet mens man skriver (Tekst for ny på arket). Ble verdien lagret mens feltet hadde fokus
 // (piltastene i et tallfelt lagrer hvert steg), lagres den gamle verdien igjen.
 // Stegene som ble lagret mens feltet hadde fokus, tas bort fra angrehistorikken (undoTo), så Ctrl+Z etterpå ikke gir tilbake verdien man avbrøt.
 // Er verdien alt tilbake på utgangspunktet (piltast opp og så ned), tas stegene bort likevel. Gjør om-lista fra før feltet hentes tilbake.
 if(plainField(t)){if(e.key==='Enter'){halt();t.blur()}else if(e.key==='Escape'){halt();const ch=t._v0!=null&&t.value!==t._v0;if(ch){t.value=t._v0;t.dispatchEvent(new Event('input',{bubbles:true}))}
   if(t._live&&!(t._h0!=null&&t._a0===apiTouch&&undoTo(t._h0,t._f0))&&ch)t.dispatchEvent(new Event('change',{bubbles:true}));t._live=false;t.blur()}return}
 // tekst med flere linjer: Esc gir teksten fra før tilbake (også til det som leser feltet mens man skriver), og lagrer ikke
 if(t.tagName==='TEXTAREA'&&e.key==='Escape'){halt();if(t._v0!=null&&t.value!==t._v0){t.value=t._v0;t.dispatchEvent(new Event('input',{bubbles:true}))}t.blur()}},true);
document.addEventListener('change',e=>{const t=e.target;if(!t)return;if(t===document.activeElement&&plainField(t))t._live=true;if(t.tagName==='SELECT')t.blur();
 if($('#props').contains(t)){inPropsChange=true;setTimeout(()=>{inPropsChange=false},0)}},true);
addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button,summary');if(b&&!b.closest('#txEd')&&document.activeElement===b)b.blur()});
function runBatch(list){if(!list.length)return;const snap=clone(M);try{for(const[c,a]of list)cmdRun(c,a);syncRooms();lastNoop=sameModel(snap,M);if(!lastNoop){hist.push(snap);fut.length=0;list.forEach(([c,a])=>logCmd(c,a))}lastOp=null;changed();const g=goneNote();if(g)toast(g,5000)}catch(e){M=snap;toast(e.message)}}

let sheetOn=false,propsStale=false;
// Panelet tegnes ikke på nytt mens man skriver i et felt i det (ellers mister man det man skriver). Knapper og avkrysningsbokser hindrer ikke.
// Det tegnes i stedet når feltet slippes (propsStale).
// Under en change fra et felt i panelet er fokus på vei til neste felt (Tab, eller klikk i et annet felt). Da venter omtegningen til fokus har landet:
// lander det i et felt i panelet, tegnes panelet når det slippes.
let inPropsChange=false;
function renderProps(){const P=$('#props');syncPal();if(P.contains(document.activeElement)&&typingInField()){propsStale=true;return}
 if(inPropsChange&&(!document.activeElement||document.activeElement===document.body)){propsStale=true;propsLater();return}
 propsStale=false;
 if(sheetOn)return panelSheet(P);
 if(mainView==='d2')return panel2d(P);
 if(tool!=='select'&&renderTool(P))return;
 const one=selOne();
 if(SEL.length>1)return panelMulti(P);
 if(one&&one.k!=='annot'&&one.k!=='d2'){({room:panelRoom,wall:panelWall,open:panelOpen,dim:panelDim,roof:panelRoof,post:panelPost,text:panelText,furn:panelFurn,found:panelFound,slab:panelSlab,stair:panelStair,sopen:panelSopen,rsplit:panelRSplit})[one.k](P,one.e);P.querySelectorAll('[data-a=cp]').forEach(b=>b.onclick=planCopyTool);return}
 panelModel(P)}

/* ---------- Vindu: oppsett av fag, sprosser og åpningssymbol (x mot høyre sett utenfra, y opp) ---------- */
function winLayout(win,Wd,Hd,hand){const f=Math.max(10,Math.min(win.frame||60,Wd/4,Hd/4)),n=Math.max(1,Math.round(win.sashes||1)),bw=Math.min(28,f*0.6),sw=(Wd-2*f-(n-1)*f)/n;
 const S=[],mull=[],bars=[],sym=[];
 for(let i=0;i<n;i++){const x0=f+i*(sw+f),x1=x0+sw,y0=f,y1=Hd-f,ym=(y0+y1)/2,xm=(x0+x1)/2;
  const h=win.op==='side'?(n===1?(hand==='R'?'R':'L'):(i<n/2?'L':'R')):({top:'T',bottom:'B',pivot:'P',slide:'S'})[win.op]||null;
  if(i<n-1)mull.push({x0:x1,x1:x1+f,y0,y1});
  for(let k=1;k<=(win.mx|0);k++){const x=x0+(x1-x0)*k/((win.mx|0)+1);bars.push({x0:x-bw/2,x1:x+bw/2,y0,y1})}
  for(let k=1;k<=(win.my|0);k++){const y=y0+(y1-y0)*k/((win.my|0)+1);bars.push({x0,x1,y0:y-bw/2,y1:y+bw/2})}
  if(h==='L')sym.push([x1,y1,x0,ym],[x1,y0,x0,ym]);
  if(h==='R')sym.push([x0,y1,x1,ym],[x0,y0,x1,ym]);
  if(h==='T')sym.push([x0,y0,xm,y1],[x1,y0,xm,y1]);
  if(h==='B')sym.push([x0,y1,xm,y0],[x1,y1,xm,y0]);
  if(h==='P')sym.push([x1,y1,x0,ym],[x1,y0,x0,ym],[x0,y1,x1,ym],[x0,y0,x1,ym]);
  if(h==='S'){const dir=i%2?-1:1,a=x0+(x1-x0)*.2,b=x1-(x1-x0)*.2,[s0,e0]=dir>0?[a,b]:[b,a],k=Math.min(60,(x1-x0)*.12);sym.push([s0,ym,e0,ym],[e0,ym,e0-dir*k,ym+k*.6],[e0,ym,e0-dir*k,ym-k*.6])}
  S.push({x0,x1,y0,y1,h})}
 return{f,S,mull,bars,sym}}
function winSVG(win,Wd,Hd,hand){const L=winLayout(win,Wd,Hd,hand),sc=Math.min(170/Wd,130/Hd),w=Wd*sc,h=Hd*sc,X=x=>(x*sc+6).toFixed(1),Y=y=>((Hd-y)*sc+6).toFixed(1);
 const rect=(r,fill)=>`<rect x="${X(r.x0)}" y="${Y(r.y1)}" width="${((r.x1-r.x0)*sc).toFixed(1)}" height="${((r.y1-r.y0)*sc).toFixed(1)}" fill="${fill}"/>`;
 return`<svg class="winprev" width="${(w+12).toFixed(0)}" height="${(h+12).toFixed(0)}" viewBox="0 0 ${(w+12).toFixed(0)} ${(h+12).toFixed(0)}" aria-label="Vindu sett utenfra"><g stroke="currentColor" stroke-width="1">
 <rect x="6" y="6" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="none"/>${L.S.map(s=>rect(s,'rgba(120,170,210,.18)')).join('')}${L.mull.map(m=>rect(m,'none')).join('')}${L.bars.map(b=>rect(b,'currentColor')).join('')}
 ${L.sym.map(s=>`<line x1="${X(s[0])}" y1="${Y(s[1])}" x2="${X(s[2])}" y2="${Y(s[3])}" stroke-dasharray="4 3"/>`).join('')}</g></svg>`}
function winForm(o){const w=o.win||WIN_DEF;
 return`<h3>Vindustype</h3>
 <div class="row"><label>Ferdig type</label><select data-a="preset"><option value="">Velg …</option>${WIN_PRESETS.map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('')}</select></div>
 ${rowS('Hengsling','win.op',opts(WIN_OPS,w.op))}
 ${rowN('Antall fag','win.sashes',1,' min="1" max="6"')}
 ${w.op==='side'&&Math.round(w.sashes)===1?rowS('Hengsler','hand','<option value="L">Venstre, sett utenfra</option><option value="R">Høyre, sett utenfra</option>'):''}
 ${rowN('Sprosser loddrett','win.mx',1,' min="0" max="6"')}${rowN('Sprosser vannrett','win.my',1,' min="0" max="6"')}
 ${rowN('Ramme (mm)','win.frame',5,' min="20" max="200"')}
 ${winSVG(w,o.width,o.height,o.hand)}
 <p class="muted">Sprosser gjelder hvert fag. Åpningssymbolet er som på fasadetegninger: spissen peker mot hengslene.</p>`}
function bindPreset(P,apply){const s=P.querySelector('[data-a=preset]');if(s)s.onchange=()=>{const p=WIN_PRESETS[+s.value];if(p)apply(clone(p.win))}}
function roofForm(r,F,isTool){const u={x:Math.cos(r.ang||0),y:Math.sin(r.ang||0)},v=V.perp(u),named=!isTool;
 // endene på et saltak i panelet: gavl eller valm, eller inne i et annet tak (uten valg). Gavlutstikket vises bare for gavlender.
 const S=named&&r.ridge?wingSolve(r):null,inne=e=>!!S&&S.ends[e]==='inne',endOf=e=>(r.ends&&r.ends[e])||'gavl',ends=named&&r.kind==='gable',gv=e=>!inne(e)&&!(ends&&endOf(e)==='valm');
 // en ende inne i et annet tak har ikke gavlutstikk og ikke valm. Er valm lagret der (API-et), vises lista så den kan tas bort.
 const endRow=e=>{const lbl=`Ende mot ${compass(e==='a'?V.mul(u,-1):u)}`;return inne(e)&&endOf(e)!=='valm'?`<div class="row"><label>${lbl}</label><span class="muted">Inne i et annet tak</span></div>`:rowS(lbl,'ends.'+e,opts(ROOF_ENDS,endOf(e)))};
 return`${rowS('Taktype','kind',opts(ROOF_KINDS,r.kind))}
 ${r.kind!=='flat'?rowN('Takvinkel (°)','pitch',0.5):''}
 ${isTool?rowS('Mønet går','ridge','<option value="long">Langs lengste side</option><option value="short">Langs korteste side</option><option value="draw">Tegn mønelinje</option>'):''}
 ${r.kind==='shed'?rowS('Høy side','hi',named?`<option value="1">Mot ${compass(v)}</option><option value="0">Mot ${compass(V.mul(v,-1))}</option>`:'<option value="1">Side 1</option><option value="0">Side 2</option>'):''}
 ${ends?endRow('a')+endRow('b'):''}
 ${rowN('Utstikk takfot (mm)','over.eave',10)}
 ${gv('a')?rowN(named?`Utstikk gavl ${compass(V.mul(u,-1))}`:'Utstikk gavl 1','over.g1',10):''}${gv('b')?rowN(named?`Utstikk gavl ${compass(u)}`:'Utstikk gavl 2','over.g2',10):''}
 ${ends&&['a','b'].some(e=>endOf(e)==='valm'&&!inne(e))?'<p class="muted">Valm bruker utstikket ved takfoten rundt enden.</p>':''}
 ${rowN('Tykkelse (mm)','thick',10)}
 ${rowS('Tekking','mat',opts(ROOF_MATS,r.mat))}`}
function roofStats(r){const F=roofFrame(r),S=roofSection(r,F),a=(r.kind==='flat'?0:r.pitch)*D2R,Lx=(F.L+F.g1+F.g2)/1000,cg=roofCutOf(r);
 // en fløy som er skåret mot andre fløyer: flaten etter skjæringen
 const area=cg?cg.area/Math.cos(a)/1e6:r.kind==='gable'?2*Lx*((F.W/2+F.eo)/1000)/Math.cos(a):r.kind==='shed'?Lx*((F.W+2*F.eo)/1000)/Math.cos(a):Lx*(F.W+2*F.eo)/1000;
 return`<table><tbody><tr><td>Raftehøyde (fra veggene)</td><td class="num">${fmt(F.H)} mm</td></tr><tr><td>Høyeste punkt</td><td class="num">${fmt(S.top)} mm</td></tr>
 <tr><td>Fotavtrykk under tak</td><td class="num">${dec(F.L/1000,2)} × ${dec(F.W/1000,2)} m</td></tr><tr><td>Takflate</td><td class="num">${dec(area,1)} m²</td></tr></tbody></table>`}

/* ---------- Verktøymenyer ---------- */
const furnOpts=cur=>FURN_CATS.map(c=>`<optgroup label="${esc(c)}">${Object.entries(FURN).filter(([k,f])=>f.cat===c).map(([k,f])=>`<option value="${k}"${k===cur?' selected':''}>${esc(f.name)} (${f.w}×${f.d})</option>`).join('')}</optgroup>`).join('')
 +`<optgroup label="Eget møbel"><option value="egen"${cur==='egen'?' selected':''}>Eget møbel (rektangel, rund eller oval, fri form)</option></optgroup>`;
// Plansymbolet som liten SVG, til panelene (et eget møbel: omrisset, f gir formen)
function furnSVG(type,w,d,bw=150,bh=110,f){const L=FURN[type],sc=Math.min(bw/w,bh/d),X=x=>(x*sc+w*sc/2+6).toFixed(1),Y=y=>(-y*sc+d*sc/2+6).toFixed(1);
 const sym=type==='egen'?[{p:furnLocal({type,w,d,shape:'rect',...(f||{}),w,d}),c:true}]:L.sym(w,d);
 return`<svg class="winprev" width="${(w*sc+12).toFixed(0)}" height="${(d*sc+12).toFixed(0)}" aria-label="Plansymbol, baksiden opp"><g stroke="currentColor" fill="none" stroke-width="1">${sym.map(q=>`<path d="M${q.p.map(([x,y])=>X(x)+' '+Y(y)).join('L')}${q.c?'Z':''}"${q.dash?' stroke-dasharray="4 3"':''}/>`).join('')}</g></svg>`}
// Hjørnene på et valgt eget møbel (grepene), som for dekker: valgt hjørne kan tas bort
function gripPanel(what){const g=gripEl();if(!g)return'';const gs=gripSel();return`<h3>Hjørner og kanter</h3>${gs?`<p>Hjørne ${gs.i+1} er valgt (${fmt(gs.p.x)}, ${fmt(gs.p.y)}).</p><div class="btns"><button data-a="gripdel">Ta bort hjørnet <kbd>Delete</kbd></button></div>`:''}<p class="muted">${gripHelp()}${what||''}</p>`}
function bindGripDel(P){const gd=P.querySelector('[data-a=gripdel]');if(gd)gd.onclick=e=>{e.currentTarget.blur();const g=gripSel();if(g){try{run('editShape',{id:g.id,ring:g.r,op:'remove',i:g.i})}catch(er){renderProps()}}}}
function panelFurn(P,f){const egen=f.type==='egen',k=furnShapeOf(f);P.innerHTML=`<h2>${esc(furnName(f))}</h2>
  <div class="row"><label>Type</label><select data-f="type">${furnOpts(f.type)}</select></div>
  ${egen?rowS('Form','shape',opts(FURN_SHAPES,k)):''}
  <div class="row"><label>Navn</label><input data-f="name" maxlength="80" placeholder="${esc(FURN[f.type].name)}"></div>
  <div class="lay"><input type="checkbox" id="fuLab" data-f="label"><label for="fuLab">Vis navnet i planen og på arket</label></div>
  ${rowN(k==='oval'?'Bredde, diameter (mm)':'Bredde (mm)','w')}${rowN('Dybde (mm)','d')}${rowN('Høyde (mm)','h')}${rowN('Høyde over gulvet (mm)','z')}${rowN('Vinkel (°)','ang',1)}${rowN('x (mm)','x')}${rowN('y (mm)','y')}
  <div class="row"><label>Farge</label><input type="color" data-f="color" aria-label="Farge"></div>
  ${furnSVG(f.type,f.w,f.d,150,110,f)}
  ${gripPanel()}
  <div class="btns"><button data-a="turn">Snu 180°</button><button data-a="cp">Kopier (Ctrl+M)</button>${f.lab?'<button data-a="labreset">Navnet til midten</button>':''}<button class="danger" data-a="del">Slett</button></div>
  <p class="muted">Dra for å flytte, Q roterer.${furnLabelOn(f)?' Dra i navnet for å flytte bare navnet.':''} Baksiden er øverst i symbolet over. Dobbeltklikk på møbelet for navn og mål. ${egen?'Tab bytter form.':'Tab bytter møbel.'}${k==='oval'?' Lik bredde og dybde gir et rundt møbel.':''}</p>`;
 bindForm(P,{...f,name:f.name||'',label:furnLabelOn(f),z:+f.z||0,color:furnColor(f),shape:k},(path,v)=>run('updateFurn',{id:f.id,[path]:v}));bindGripDel(P);
 P.querySelector('[data-a=turn]').onclick=()=>run('updateFurn',{id:f.id,ang:((f.ang+180)%360)});P.querySelector('[data-a=labreset]')?.addEventListener('click',()=>run('updateFurn',{id:f.id,lab:''}));P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:f.id})}
// Feltene som gjelder for hver fundamenttype
function foundFields(f){const top=`<div class="row"><label>Overkant (mm)</label><input class="num" data-f="top" placeholder="${f.walls?fmt(foundTop({...f,top:''})):'tom'}: veggenes underkant"></div>`;
 if(f.kind==='slab')return rowN('Tykkelse (mm)','thick')+top;
 if(f.kind==='piles')return`<div class="row"><label>Form</label><select data-f="round" data-num><option value="0">Firkantet</option><option value="1">Rund</option></select></div>
  ${rowN(f.round?'Diameter (mm)':'Side (mm)','size')}${rowN('Største c/c (mm)','cc',100)}${rowN('Fra ytterkant til senter (mm)','inset')}${rowN('Dybde under terreng (mm)','depth')}${top}`;
 return rowN('Bredde (mm)','w')+rowN('Dybde under terreng (mm)','depth')+top}
function panelFound(P,f){const n=foundSolids(f).length;
 P.innerHTML=`<h2>${esc(FOUND_KINDS[f.kind])}</h2>${rowS('Type','kind',opts(FOUND_KINDS,f.kind))}${foundFields(f)}
  <table><tbody><tr><td>Overkant / underkant</td><td class="num">${fmt(foundTop(f))} / ${fmt(Math.min(foundBot(f),foundTop(f)-10))} mm</td></tr>${f.kind==='piles'?`<tr><td>Antall peler</td><td class="num">${n}</td></tr>`:''}<tr><td>Plassering</td><td class="num">${isFree(f)?'Frihånd':'Følger '+f.walls.length+' vegg'+(f.walls.length===1?'':'er')}</td></tr></tbody></table>
  <div class="btns"><button class="danger" data-a="del">Slett</button></div>
  <p class="muted">Høyder er i mm fra gulv. Terreng er ${fmt(M.site.ground)} mm. Fundamentet følger veggene.${tool!=='found'?' Trykk G for fundamentvisningen, der resten av planen er gråtonet.':''}</p>`;
 bindForm(P,f,(path,v)=>run('updateFound',{id:f.id,[path]:v}));P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:f.id})}
// Velg møbel i galleriet: standardmålene fra biblioteket blir målene for neste møbel
// Eget møbel: k = egen eller egen:form (rect, oval, poly), med standardmålene for formen
function pickFurn(k){const[ty,sh]=String(k).split(':'),L=FURN[ty];if(!L)return;const t=TS.furn;
 if(ty==='egen'){const shape=FURN_SHAPES[sh]?sh:FURN_SHAPES[t.shape]?t.shape:'rect',D=FURN_SHAPE_DEF[shape];if(fdraw&&shape!=='poly')finishFdraw(true);Object.assign(t,{type:ty,shape,w:D.w,d:D.d,h:D.h})}
 else{if(fdraw)finishFdraw(true);Object.assign(t,{type:ty,w:L.w,d:L.d,h:L.h})}renderProps();draw()}
const TNAME={rsplit:'Romskille',stair:'Trapp',sopen:'Utsparing',slab:'Dekke',found:'Fundament',furn:'Inventar',room:'Rom',wall:'Vegg',door:'Dør',window:'Vindu',roof:'Tak',post:'Stolpe og pipe',text:'Tekst',move:'Flytt',rotate:'Roter',dim:'Mål'};
// Liste over fundamentene i modellen (fundamentvisningen)
function foundList(){return M.found.length?`<h3>Fundament i modellen</h3><table><tbody>${M.found.map(f=>`<tr data-fo="${esc(f.id)}" style="cursor:pointer${selHas(f.id)?';color:var(--red);font-weight:650':''}"><td>${esc(FOUND_KINDS[f.kind])}</td><td class="num">${f.kind==='piles'?foundSolids(f).length+' peler':f.kind==='slab'?f.thick+' mm':f.w+' mm'}, ${isFree(f)?'frihånd':'under '+f.walls.length+' vegg'+(f.walls.length===1?'':'er')}</td></tr>`).join('')}</tbody></table>`:''}
function bindFoundList(P){P.querySelectorAll('[data-fo]').forEach(tr=>tr.onclick=()=>{document.activeElement?.blur?.();SEL=[tr.dataset.fo];changed(false)})}
// Frihånd: samme hjelpetekst for fundament og dekke
const fdHelp=min=>(min===2?'Klikk punktene langs stripemuren.':'Klikk hjørnene. Klikk på første punkt for å lukke.')+' Enter, Esc, høyreklikk eller dobbeltklikk avslutter figuren. Backspace tar bort siste punkt. Punktene fester seg til hjørner og vegger, Shift eller en piltast låser retningen, og du kan skrive en lengde og trykke Enter.';
const freeNote=(t,what)=>t.free?`<p class="muted">Frihånd er på (S slår av). Klikk i planen for å tegne ${what}. Esc avslutter figuren du tegner. Uten figur slår Esc av frihånd, og Esc en gang til slipper det som er valgt.</p>`:'';
function renderTool(P){const t=TS[tool];if(!t)return false;
 // en valgt utsparing i dekkevisningen (Dekke eller Utsparing): panelet for den, med lista over utsparingene
 if(tool==='slab'||tool==='sopen'){const one=selOne();if(one&&one.k==='sopen'){panelSopen(P,one.e);P.insertAdjacentHTML('beforeend',`${tool==='sopen'?freeNote(t,'en ny utsparing'):''}${sopenList()}`);bindSopenList(P);return true}}
 if(tool==='slab'){const one=selOne();if(one&&one.k==='slab'){panelSlab(P,one.e);const gs=gripSel();P.insertAdjacentHTML('beforeend',`${gripEl()?`<h3>Hjørner og kanter</h3>${gs?`<p>Hjørne ${gs.i+1} er valgt (${fmt(gs.p.x)}, ${fmt(gs.p.y)}).</p><div class="btns"><button data-a="gripdel">Ta bort hjørnet <kbd>Delete</kbd></button></div>`:''}<p class="muted">${gripHelp()}${isFree(one.e)?'':' Dekket blir tegnet på frihånd når et hjørne eller en kant endres.'}</p>`:''}<div class="btns"><button data-a="newslab">Nytt dekke</button></div>${freeNote(t,'et nytt dekke')}${slabList()}`);
  const gd=P.querySelector('[data-a=gripdel]');if(gd)gd.onclick=e=>{e.currentTarget.blur();const g=gripSel();if(g){try{run('editShape',{id:g.id,ring:g.r,op:'remove',i:g.i})}catch(er){renderProps()}}};
  P.querySelectorAll('[data-sl]').forEach(tr=>tr.onclick=()=>{SEL=[tr.dataset.sl];changed(false)});P.querySelector('[data-a=newslab]').onclick=e=>{e.currentTarget.blur();SEL=[];changed(false)};P.insertAdjacentHTML('beforeend',sopenList());bindSopenList(P);return true}}
 if(tool==='found'){const one=selOne();if(one&&one.k==='found'){panelFound(P,one.e);P.insertAdjacentHTML('beforeend',`<div class="btns"><button data-a="newfound">Nytt fundament</button></div>${freeNote(t,'et nytt fundament')}${foundList()}`);
  bindFoundList(P);P.querySelector('[data-a=newfound]').onclick=e=>{e.currentTarget.blur();SEL=[];changed(false)};return true}}
 let h=`<h2>${tool==='move'&&d2copy?'Kopier':TNAME[tool]}: ${tool==='found'?'nytt fundament':'innstillinger'}</h2>`;
 const setT=(path,v)=>{setPath(t,path,v);renderProps();draw()};
 if(tool==='wall')h+=`${rowS('Veggtype','type',typeOpts(t.type,1))}${typesTools()}${rowN('Høyde (mm)','height')}${rowN('Underkant (mm)','base')}
  ${rowS('Klikklinje','just','<option value="C">Senterlinje</option><option value="L">Venstre flate</option><option value="R">Høyre flate</option>')}
  <h3>Neste vegg med tall</h3>${rowN('Lengde (mm)','len')}${rowN('Retning (°)','ang',1)}
  <div class="btns"><button data-a="add">Legg til fra siste punkt</button></div><p class="muted">Klikk et startpunkt i planen først. 0° er mot høyre (øst), 90° opp (nord). Underkant under 0 gir kledning ned forbi gulvet.</p>`;
 if(tool==='door')h+=`${rowN('Bredde (mm)','width')}${rowN('Høyde (mm)','height')}${rowN('Terskel (mm)','sill')}${rowS('Dørtype','door.style',opts(DOOR_STYLES,t.door.style))}${t.door.style==='aapning'?'<p class="muted">Åpning uten dør: et hull i veggen med dørens mål, uten karm, dørblad og slag. Rommene på hver side er fortsatt egne rom. Tab bytter dørtype.</p>':`<p class="muted">Neste dør: <b>${doorPos(t.hand,t.swing>=0?1:-1)}</b>. S bytter hengsel og slag, Tab bytter dørtype. Du ser døra under musa før du klikker på veggen. En dør som er valgt, snus med S.</p>`}`;
 if(tool==='window')h+=`${rowN('Bredde (mm)','width')}${rowN('Høyde (mm)','height')}${rowN('Brystning (mm)','sill')}${winForm(t)}`;
 if(tool==='roof')h+=roofForm(t,null,true)+`<div class="btns"><button data-a="allroof">Tak over det største bygget <kbd>U</kbd></button></div><p class="muted">${t.ridge==='draw'?'Tegn mønelinjen for en fløy: klikk start og slutt på mønet (det fester seg til midtpunktet av en vegg). Med vegger på begge sider lages fløyen med en gang, ellers klikker du på raftet. Et L-hus får to mønelinjer: én over hovedhuset fra gavl til gavl, og én fra gavlen på fløyen og inn i hovedtaket.':'Klikk på en yttervegg for å legge tak over bygget den hører til. Hvert frittstående bygg får eget tak. Er huset ikke rektangulært, tegner du mønelinjer for fløyene (S).'} Tab bytter taktype, S går rundt: mønet langs, på tvers, tegn mønelinje. V går tilbake til planen.</p>`;
 if(tool==='post')h+=`${rowS('Type','kind','<option value="post">Stolpe</option><option value="pipe">Pipe</option>')}
  ${t.kind==='pipe'?`<div class="row"><label>Form</label><select data-f="sq" data-num><option value="0">Rund</option><option value="1">Firkantet</option></select></div>${rowN(t.sq?'Side (mm)':'Diameter (mm)','dia')}${rowN('Starter i høyde (mm)','z0')}${rowN('Over høyeste tak (mm)','pipeTop')}`:`<div class="row"><label>Form</label><select data-f="round" data-num><option value="0">Firkantet</option><option value="1">Rund</option></select></div>${t.round?rowN('Diameter (mm)','w'):rowN('Bredde (mm)','w')+rowN('Dybde (mm)','d')+rowN('Vinkel (°)','ang',1)}${rowN('Underkant (mm)','z0')}${rowN('Overkant (mm)','z1')}`}`;
 if(tool==='slab')h+=`<p class="muted" style="margin-top:0">Etasje: <b>${esc(LVL(curLvl).name)}</b></p>${slabFields(t)}
  <div class="lay"><input type="checkbox" id="sFree"${t.free?' checked':''}><label for="sFree">Tegn på frihånd</label></div>
  <div class="btns">${t.free?'':'<button data-a="allslab">Under det største bygget <kbd>U</kbd></button>'}</div>
  <p class="muted">${t.free?fdHelp(3):'Klikk på en yttervegg for å legge dekket under bygget den hører til.'+(lvlIdx(curLvl)>0&&t.edge==='inner'?' Innenfor ytterveggene: ytterveggene i etasjen under går opp til overkant av dekket.':'')} Tab bytter type, S slår frihånd av og på. Velg et dekke og trykk M for å flytte det. V går tilbake til planen.</p>${slabList()}`;
 if(tool==='stair'){const up=lvlAbove(curLvl),K=t.kind||'straight',r=stairRule({rule:t.rule,kind:K}),ute=K==='ute',turn=K==='L'||K==='U',kr=STAIR_KIND[K].rule;
  const how=ute?`Trappen går fra terrenget (${fmt(M.site.ground)} mm, Prosjekt) opp til en plattform i ${esc(LVL(curLvl).name)}. Klikk ved døra, på plattformens kant mot veggen, og så retningen ut fra veggen (ned trappen), eller skriv lengden på trappeløpet. Plattformen er 1500 × 1200 mm (endres i panelet etterpå).`
   :!up?'Det er ingen etasje over. Legg til en etasje i Prosjekt-panelet først, eller velg utvendig trapp (Tab).'
   :`Trappen går fra ${esc(LVL(curLvl).name)} opp til ${esc(LVL(up).name)} (${fmt(LVL(up).z-LVL(curLvl).z)} mm). Klikk foten (første opptrinn), og så `+(turn?`der reposet begynner (eller skriv lengden på første løp), og til slutt siden andre løp skal gå til.`:'retningen opp, eller skriv lengden på løpet.')
    +(STAIR_KIND[K].open?` Åpen trapp med vanger, stigning ${STAIR_KIND[K].deg}° (inntrinnet regnes ut fra den), og trappen lager hullet i dekket over.`:' Opptrinn og inntrinn regnes ut (ønsket opptrinn 180 mm, 2R+G = 620), og trappen lager hullet i dekket over.');
  h+=`${rowS('Type','kind',opts(STAIR_KINDS,K))}${rowN('Bredde (mm)','w')}${rowS('Klikket er','just',ute?'<option value="C">Midt på plattformen</option><option value="L">Venstre kant (sett mot veggen)</option><option value="R">Høyre kant (sett mot veggen)</option>':'<option value="C">Midt på første opptrinn</option><option value="L">Venstre kant (sett oppover)</option><option value="R">Høyre kant (sett oppover)</option>')}
  ${rowS('Regelprofil','rule',`<option value="">${kr?'Unntatt (stige og bratt trapp)':`Prosjektets (${esc(STAIR_RULES[M.site.stairRule]?.name||'Generell')})`}</option>`+opts(STAIR_RULES,t.rule))}
  <p class="muted">${how} ${r.info?'Regelprofilen unntatt gir bare opplysninger, ingen avvik (TEK17 § 12-14 (5) b: til hems eller bare for drift, ikke i rømningsvei).':`Kravene er fra ${esc(r.name.toLowerCase())}: bredde minst ${fmt(r.w||0)} mm, fri høyde ${fmt(r.hr)} mm.`} Tab bytter type, S bytter hvor klikket ligger, Q dreier en valgt trapp 90°, og S på en valgt trapp snur den.</p>`}
 if(tool==='sopen'){h=`<h2>Utsparing: ny</h2><p class="muted" style="margin-top:0">Hull i dekket i <b>${esc(LVL(curLvl).name)}</b></p>${rowS('Formål','purpose',opts(SOPEN_PURPOSE,t.purpose))}
  <div class="lay"><input type="checkbox" id="oFree"${t.free?' checked':''}><label for="oFree">Tegn på frihånd</label></div>
  <p class="muted">${t.free?fdHelp(3):'Klikk to hjørner, eller klikk det første og skriv bredde;dybde (for eksempel 1200;900) og trykk Enter. Klikk på en pipe for hull rundt den (50 mm klaring).'} En trapp lager sitt eget hull. Tab bytter formål, S slår frihånd av og på. Hullet kan endres med grepene i hjørnene, og flyttes med M. V går tilbake til planen.</p>${sopenList()}`}
 if(tool==='found')h+=`${rowS('Type','kind',opts(FOUND_KINDS,t.kind))}
  <div class="lay"><input type="checkbox" id="fFree"${t.free?' checked':''}><label for="fFree">Tegn på frihånd</label></div>${foundFields(t)}
  <div class="btns">${t.kind!=='stripe'&&!t.free?'<button data-a="allfound">Under det største bygget <kbd>U</kbd></button>':''}</div>
  <p class="muted">${t.free?fdHelp(t.kind==='stripe'?2:3):(t.kind==='stripe'?'Klikk på veggen stripemuren skal ligge under.':'Klikk på en yttervegg for å legge fundamentet under bygget den hører til.')+' Fundamentet følger veggene når de flyttes.'} Tab bytter type, S slår frihånd av og på. Velg et fundament og trykk M for å flytte det, eller dra det. Et fundament som flyttes alene, løsner fra veggene. Planen er gråtonet så lenge du er i fundamentvisningen. Klikk på et fundament for å endre det. V går tilbake til planen.</p>${foundList()}`;
 if(tool==='furn'){const egen=t.type==='egen',poly=egen&&t.shape==='poly';
  h+=`<div class="row"><label>Møbel</label><select data-f="type">${furnOpts(t.type)}</select></div>
  <h3>Eget møbel</h3><div class="gal">${Object.entries(FURN_SHAPES).map(([k,n])=>{const D=FURN_SHAPE_DEF[k],f={type:'egen',shape:k,w:D.w,d:D.d,loc:[{x:-500,y:-300},{x:500,y:-300},{x:500,y:0},{x:0,y:300},{x:-500,y:300}]};
   return`<button data-g="egen:${k}"${egen&&t.shape===k?' class="on"':''} title="Eget møbel: ${esc(n.toLowerCase())}">${furnSVG('egen',D.w,D.d,64,52,f)}<span>${esc(n)}</span></button>`}).join('')}</div>
  ${FURN_CATS.map(c=>`<h3>${esc(c)}</h3><div class="gal">${Object.entries(FURN).filter(([k,f])=>f.cat===c).map(([k,f])=>`<button data-g="${k}"${k===t.type?' class="on"':''} title="${esc(f.name)}, ${f.w} × ${f.d} mm">${furnSVG(k,f.w,f.d,64,52)}<span>${esc(f.name)}</span></button>`).join('')}</div>`).join('')}
  <h3>Neste møbel</h3>${egen?`${rowS('Form','shape',opts(FURN_SHAPES,t.shape))}<div class="row"><label>Navn</label><input data-f="name" maxlength="80" placeholder="Eget møbel"></div>
   <div class="row"><label>Farge</label><input type="color" data-f="color" aria-label="Farge"></div>`:''}
  ${poly?'':rowN(egen&&t.shape==='oval'?'Bredde, diameter (mm)':'Bredde (mm)','w')+rowN('Dybde (mm)','d')}${rowN('Høyde (mm)','h')}${rowN('Høyde over gulvet (mm)','z')}
  ${poly?'':`<div class="lay"><input type="checkbox" id="fWall"${t.wall?' checked':''}><label for="fWall">Legg inntil nærmeste vegg</label></div>${t.wall?'':rowN('Vinkel (°)','ang',90)}`}
  <p class="muted">${poly?'Fri form: '+fdHelp(3):'Klikk i planen for å sette inn. Klikk på et møbel for å velge det (det kan dras), og trykk Q for å dreie det 90° (Shift+Q motsatt vei). Målene kan også endres etterpå.'} ${egen?'Et eget møbel viser navnet i planen. ':''}Dobbeltklikk på et møbel for navn og mål.</p>
  <h3>Navn i planen</h3><div class="btns"><button data-a="lblall">Vis navn på alle møbler</button><button data-a="lblnone">Skjul navn på alle</button></div>
  <p class="muted">Gjelder møblene som finnes nå. Hvert møbel kan slås av og på i panelet når det er valgt.</p>`}
 if(tool==='text')h+=`<div class="row"><label>Tekst</label><input data-f="s"></div>${rowN('Høyde (mm)','h')}<p class="muted">Klikk der teksten skal stå, for eksempel romnavn.</p>`;
 if(tool==='room'){const regs=roomRegions(),tot=here('rooms').reduce((s,r)=>s+(roomRegion(r)?.area||0),0);
  h+=`<div class="lay"><input type="checkbox" id="rAutoRooms"${M.site.autoRooms!==false?' checked':''}><label for="rAutoRooms">Lag rom automatisk når vegger lukker et område</label></div>
  <div class="btns"><button data-a="findrooms">Finn alle rom nå</button></div>
  <table style="margin-top:10px"><tbody>${here('rooms').map(r=>`<tr data-room="${esc(r.id)}" style="cursor:pointer"><td>${esc(roomTitle(r)||'Rom')}</td><td class="num">${dec((roomRegion(r)?.area||0)/1e6,1)} m²</td></tr>`).join('')||'<tr><td class="muted">Ingen rom ennå</td></tr>'}
  <tr><td><b>Sum nettoareal</b></td><td class="num"><b>${dec(tot/1e6,1)} m²</b></td></tr></tbody></table>
  <p class="muted">${regs.length} lukkede områder. Nettoareal er målt innvendig mellom veggflatene.</p>`}
 if(tool==='rsplit')h+=`<p class="muted" style="margin-top:0">Etasje: <b>${esc(LVL(curLvl).name)}</b></p>
  <p>Et romskille deler et rom uten vegg, for eksempel stue, spisestue og kjøkken i ett åpent rom. Hver del blir et eget rom med nummer, navn og areal.</p>
  <p class="muted">Klikk punktene fra vegg til vegg, eller til et annet romskille. Enter, Esc, høyreklikk eller dobbeltklikk avslutter linjen, og klikk på første punkt lukker den rundt en sone. Punktene fester seg til veggflater, hjørner og andre romskiller. Shift eller en piltast låser retningen, og du kan skrive en lengde og trykke Enter. Backspace tar bort siste punkt. Linjen tegnes stiplet i planen og på arket, men ikke i 3D og fasadene.</p>${splitList()}`;
 if(tool==='move'){const ids=SEL.filter(id=>findEl(id));
  h+=ids.length?`${rowN('Δx (mm)','dx')}${rowN('Δy (mm)','dy')}<div class="btns"><button data-a="mv">${d2copy?'Kopier':'Flytt'} ${ids.length>1?ids.length+' valgte':'valgt objekt'}</button></div>`:`<p class="muted">${d2copy?'Klikk på et møbel, en dør eller et vindu, og så basispunktet, eller velg først for å kopiere med tall.':'Klikk på et objekt eller et vegghjørne for å ta tak i det, eller velg noe først for å flytte med tall.'}</p>`;
  h+=d2copy?'<p class="muted">Bare inventar, dører og vinduer kopieres. En kopi av en dør eller et vindu settes i veggen nærmest der den havner. Hold Shift for å låse retningen. Skriv avstand og trykk Enter.</p>':'<p class="muted">Hold Shift for å låse retningen og fange punkter langt unna. Skriv avstand og trykk Enter. Et nytt tall etterpå endrer flyttingen.</p>'}
 if(tool==='rotate'){const one=selOne();
  h+=SEL.length?`${rowN('Vinkel (°)','ang',1)}${one&&one.k==='wall'?rowS('Dreiepunkt','pivot','<option value="a">Startpunkt</option><option value="mid">Midtpunkt</option><option value="b">Sluttpunkt</option>'):''}<div class="btns"><button data-a="rot">Roter ${SEL.length>1?SEL.length+' valgte':'valgt objekt'}</button></div><p class="muted">Positiv vinkel er mot klokka.${one&&one.k==='wall'?'':' Dreier rundt midten av det valgte.'}</p>`
   :'<p class="muted">Klikk en dør for å snu den 90°. Velg noe først for å rotere det, eller klikk et objekt for å velge dreiepunkt.</p>'}
 if(tool==='dim')h+=`${rowS('Type','kind','<option value="lin">Lengde</option><option value="ang">Vinkel</option>')}${t.kind==='lin'?rowS('Retning','mode',opts({auto:DIM_WORDS.auto+' (etter hvor mållinjen legges)',h:DIM_WORDS.h,v:DIM_WORDS.v,a:DIM_WORDS.a},t.mode)):''}<p class="muted">Tab bytter mellom automatisk, vannrett, loddrett, langs punktene og vinkel. Med automatisk blir målet vannrett når du legger mållinjen over eller under punktene, og loddrett når du legger den til siden. Mål festet til vegghjørner, dører og vinduer følger med når modellen endres. Dobbeltklikk et mål for å skrive inn ny verdi.</p>`;
 // stolpe og pipe: mål over 0 og overkant over underkant, som for en valgt stolpe (en avvist verdi settes tilbake)
 const postBad=(path,v)=>{if(tool!=='post')return'';if(['w','d','dia'].includes(path)&&!(+v>0))return'Målene på stolpen eller pipa må være over 0';
  if(t.kind!=='pipe'&&(path==='z0'||path==='z1')&&!((path==='z1'?+v:+t.z1)>(path==='z0'?+v:+t.z0)+10))return'Overkant må være over underkant';return''};
 P.innerHTML=h;bindForm(P,t,(path,v)=>{if(path==='kind'&&tool==='dim')dimSt=null;if(path==='ridge'&&v!=='draw'&&tool==='roof'&&ridgeDrop())toast('Mønelinjen er forkastet');if(tool==='furn'&&path==='type')return pickFurn(v);if(tool==='furn'&&path==='shape'){pickFurn('egen:'+v);return}if(tool==='wall'&&path==='type'&&v===NEW_TYPE){newWallType(t.type);return}if(tool==='stair'&&path==='kind'){const c=CYCLE.stair();c.set(v);syncPal();renderProps();draw();return}const bad=postBad(path,v);if(bad){toast(bad);throw new Error(bad)}setT(path,v)});
 P.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>pickFurn(b.dataset.g));
 if(tool==='wall')bindTypesTools(P,t.type);
 bindPreset(P,win=>{t.win=Object.assign({},t.win,win);renderProps()});
 P.querySelector('[data-a=allfound]')?.addEventListener('click',()=>underAll());
 if(tool==='found')bindFoundList(P);
 if(tool==='slab'){P.querySelectorAll('[data-sl]').forEach(tr=>tr.onclick=()=>{SEL=[tr.dataset.sl];changed(false)});
  $('#sFree')?.addEventListener('change',e=>{if(fdraw)finishFdraw(true);t.free=e.target.checked?1:0;renderProps();draw()});
  P.querySelector('[data-a=allslab]')?.addEventListener('click',e=>{e.currentTarget.blur();underAll()})}
 $('#fFree')?.addEventListener('change',e=>{if(fdraw)finishFdraw(true);t.free=e.target.checked?1:0;renderProps();draw()});
 $('#oFree')?.addEventListener('change',e=>{if(fdraw)finishFdraw(true);sodraw=null;t.free=e.target.checked?1:0;renderProps();draw()});
 if(tool==='sopen')bindSopenList(P);
 P.querySelectorAll('[data-rs]').forEach(tr=>tr.onclick=()=>{SEL=[tr.dataset.rs];setTool('select');changed(false)});
 $('#fWall')?.addEventListener('change',e=>{t.wall=e.target.checked?1:0;renderProps()});
 // navn i planen på alle møbler (ett angresteg)
 for(const[a,on]of[['lblall',1],['lblnone',0]])P.querySelector(`[data-a=${a}]`)?.addEventListener('click',e=>{e.currentTarget.blur();const L=M.furn.filter(f=>furnLabelOn(f)!==!!on);
  if(!M.furn.length){toast('Det er ingen møbler i tegningen');return}if(!L.length){toast(on?'Alle møblene viser navnet':'Ingen møbler viser navnet');return}runBatch(L.map(f=>['updateFurn',{id:f.id,label:on}]));toast(`${L.length} møbler ${on?'viser':'viser ikke'} navnet`)});
 $('#rAutoRooms')?.addEventListener('change',e=>run('setSite',{autoRooms:e.target.checked}));
 P.querySelector('[data-a=findrooms]')?.addEventListener('click',()=>run('findRooms',{}));
 P.querySelectorAll('[data-room]').forEach(tr=>tr.onclick=()=>{SEL=[tr.dataset.room];setTool('select');changed(false)});
 P.querySelector('[data-a=add]')?.addEventListener('click',()=>{if(!chain){toast('Klikk et startpunkt i planen først');return}const r=t.ang*D2R;chainAdd(rp({x:chain.from.x+Math.cos(r)*t.len,y:chain.from.y+Math.sin(r)*t.len}));draw()});
 P.querySelector('[data-a=allroof]')?.addEventListener('click',e=>{e.currentTarget.blur();underAll()});
 P.querySelector('[data-a=mv]')?.addEventListener('click',()=>{if(act){toast('Fullfør det du holder på med først (klikk eller Enter), eller avbryt med Esc');return}if(d2copy){const ids=SEL.filter(id=>canCopy(findEl(id)));if(!ids.length){toast('Bare inventar, dører og vinduer kan kopieres');return}try{SEL=run('copyElements',{ids,dx:t.dx,dy:t.dy});changed(false)}catch(e){}return}const one=selOne();if(one&&one.k==='open')run('updateOpening',{id:one.e.id,offset:one.e.offset+t.dx});else run('moveSelection',{ids:[...SEL],dx:t.dx,dy:t.dy})});
 P.querySelector('[data-a=rot]')?.addEventListener('click',()=>{const one=selOne();if(one&&one.k==='wall')run('rotateWall',{id:one.e.id,angle:t.ang,pivot:t.pivot});else run('rotateSelection',{ids:[...SEL],angle:t.ang,pivot:selCenter(SEL)})});
 return true}

/* ---------- Valgte objekter ---------- */
function panelWall(P,w){const d=wdir(w),ang=(Math.atan2(d.y,d.x)/D2R+360)%360;
 P.innerHTML=`<h2>Vegg</h2>${rowS('Type','type',typeOpts(w.type,1))}${typesTools()}
  <div class="row"><label>Lengde (mm)</label><input class="num" type="number" step="10" data-f="length" value="${Math.round(wlen(w))}"></div>
  ${rowN('Høyde (mm)','height')}${rowN('Underkant (mm)','base')}
  ${rowS('Kledning','clad',`<option value="">Som veggtypen (${esc(CLAD[T(w).clad||'ingen']?.name||'Ingen')})</option>`+opts(CLAD,w.clad))}
  <div class="row"><label>Retning</label><span class="num">${dec(ang)}°</span></div>
  <div class="row"><label>Start x / y</label><span class="num">${fmt(w.a.x)} / ${fmt(w.a.y)}</span></div>
  <div class="btns"><button data-a="door">Sett inn dør midt på</button><button data-a="window">Sett inn vindu midt på</button><button class="danger" data-a="del">Slett</button></div>
  <p class="muted">Lengden endres fra startpunktet. Vegger som henger i enden, eller står mot veggen, følger med.</p>`;
 bindForm(P,{...w,clad:w.clad||'',length:Math.round(wlen(w))},(path,v)=>{if(path==='type'&&v===NEW_TYPE){newWallType(w.type,w.id);return}run('updateWall',{id:w.id,[path]:v})});
 bindTypesTools(P,w.type,w.id);
 P.querySelector('[data-a=door]').onclick=()=>run('addOpening',{wall:w.id,kind:'door',...clone(TS.door)});
 P.querySelector('[data-a=window]').onclick=()=>run('addOpening',{wall:w.id,kind:'window',...clone(TS.window)});
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:w.id})}
function panelOpen(P,o){const w=W(o.wall),isD=o.kind==='door',gap=isGap(o);
 P.innerHTML=`<h2>${gap?'Åpning uten dør':isD?'Dør':'Vindu'} i ${esc(T(w).name.toLowerCase())}</h2>${rowN('Bredde (mm)','width')}${rowN('Høyde (mm)','height')}${rowN(isD?'Terskel (mm)':'Brystning (mm)','sill')}
  <div class="row"><label>Fra veggstart (mm)</label><input class="num" type="number" step="10" data-f="edge"></div>
  ${isD?rowS('Dørtype','door.style',opts(DOOR_STYLES,o.door?.style))+(gap?'':'<div class="btns"><button data-a="hand">Bytt hengselside</button><button data-a="swing">Bytt slagretning</button></div>'):winForm(o)}
  <div class="btns"><button data-a="cp">Kopier (Ctrl+M)</button><button class="danger" data-a="del">Slett</button></div><p class="muted">${gap?'Hull i veggen uten karm og dørblad. Rommene på hver side er fortsatt egne rom. «Fra veggstart» er målt til nærmeste side av åpningen. Dra åpningen for å flytte den, også til en annen vegg.':`«Fra veggstart» er målt til nærmeste karmside. Dra ${isD?'døren':'vinduet'} for å flytte det, også til en annen vegg.`}</p>`;
 bindForm(P,{...o,edge:Math.round(o.offset-o.width/2)},(path,v)=>run('updateOpening',path==='edge'?{id:o.id,offset:v+o.width/2}:{id:o.id,...argsFor(path,v)}));
 bindPreset(P,win=>run('updateOpening',{id:o.id,win}));
 P.querySelector('[data-a=hand]')?.addEventListener('click',()=>run('updateOpening',{id:o.id,hand:o.hand==='L'?'R':'L'}));
 P.querySelector('[data-a=swing]')?.addEventListener('click',()=>run('updateOpening',{id:o.id,swing:-o.swing}));
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:o.id})}
function panelDim(P,m){const g=m.kind==='lin'?linGeom(m):angGeom(m);
 P.innerHTML=`<h2>${m.kind==='lin'?'Lengdemål':'Vinkelmål'}</h2><div class="row"><label>${m.kind==='lin'?'Mål (mm)':'Vinkel (°)'}</label><input class="num" id="dimVal" type="number" step="${m.kind==='lin'?10:0.5}" value="${m.kind==='lin'?Math.round(g.val):Math.round(g.val*10)/10}"></div>
  <p class="muted">Skriv ny verdi og trykk Enter. Modellen flyttes etter målet.</p>`+
  (m.kind==='lin'?`${rowN('Avstand (mm)','off',50)}${rowS('Retning','mode',opts({h:DIM_WORDS.h,v:DIM_WORDS.v,a:DIM_WORDS.a},m.mode||'a'))}<p class="muted">Tab bytter retning på et valgt mål.</p>`:rowN('Radius (mm)','r',50))+`<div class="btns"><button class="danger" data-a="del">Slett</button></div>`;
 bindForm(P,m,(path,v)=>run('updateDim',{id:m.id,[path]:v}));
 const dv=$('#dimVal');dv.onchange=()=>{try{run('setDimValue',{id:m.id,value:+String(dv.value).replace(',','.')})}catch(e){}dv.blur();renderProps()};
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:m.id})}
function panelRoof(P,r){const F=roofFrame(r),wg=r.ridge?wingInfo(r):null;
 P.innerHTML=`<h2>${wg?'Tak (fløy)':'Tak'}</h2>${wg?wg.head:''}${roofForm(r,F,false)}${wg?wg.rows:''}
  <div class="row"><label>Raftehøyde (mm)</label><input class="num" type="number" step="10" data-f="eaveH"></div>
  <div class="lay"><input type="checkbox" id="rAuto"${r.autoH!==false?' checked':''}><label for="rAuto">Raftehøyde følger veggene</label></div>
  ${roofStats(r)}
  <div class="btns">${wg?'':'<button data-a="turn">Drei mønet 90°</button>'}<button class="danger" data-a="del">Slett</button></div>
  ${wg?wg.notes:'<p class="muted">Taket følger ytterveggene: flytter du en vegg, endres taket. Gavltrekantene lages automatisk'+(hasValm(r)?' der enden er gavl':'')+'.</p>'}`;
 bindForm(P,{...r,eaveH:Math.round(F.H),w:r.w||'',ends:{a:(r.ends&&r.ends.a)||'gavl',b:(r.ends&&r.ends.b)||'gavl'}},(path,v)=>run('updateRoof',{id:r.id,...argsFor(path,v)}));
 const wf=$('#rWfix');if(wf)wf.onchange=e=>{try{run('updateRoof',{id:r.id,w:e.target.checked?Math.round(F.W):''})}catch(er){renderProps()}};
 $('#rAuto').onchange=e=>run('updateRoof',{id:r.id,autoH:e.target.checked});
 const tb=P.querySelector('[data-a=turn]');if(tb)tb.onclick=()=>run('updateRoof',{id:r.id,turn:true});
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:r.id})}
// Fløy med mønelinje: hvor mange fløyer taket har, bredde fra veggene eller fast, endene og meldingene
function wingInfo(r){const lv=lvlOf(r),g=roofGeo(lv).groups.find(q=>q.includes(r.id))||[r.id],n=g.length,inf=roofInfo(r.id),E=e=>{const x=inf.ends[e]==='valm'?'valm':'gavl';return inf.ends[e]==='inne'?'inne i et annet tak':inf.at[e]==='vegg'?x+' mot vegg':'fri '+x};
 const fixed=+r.w>0;
 return{head:`<p class="muted" style="margin-top:0">${n>1?`Del av tak med ${n} fløyer.`:'Fløy med mønelinje.'} Endene: ${E('a')} og ${E('b')}.</p>`,
  rows:`<div class="lay"><input type="checkbox" id="rWfix"${fixed?' checked':''}><label for="rWfix">Fast bredde (ellers fra veggene)</label></div>${fixed?rowN('Bredde (mm)','w',10):`<p class="muted">Bredde fra veggene: ${fmt(roofFrame(r).W)} mm</p>`}`,
  notes:`${inf.notes.filter(x=>x.code!=='inne').map(x=>`<p class="muted">${esc(x.text.replace(/[.\s]+$/,''))}.</p>`).join('')}<p class="muted">Fløyen følger mønelinjen og ytterveggene. Dra endene av mønet i takvisningen, eller flytt og drei hele fløyen med M og Q.</p>`}}
function panelPost(P,p){const pipe=p.kind==='pipe';
 P.innerHTML=`<h2>${pipe?'Pipe':'Stolpe'}</h2>${rowS('Type','kind','<option value="post">Stolpe</option><option value="pipe">Pipe</option>')}
  ${pipe?`<div class="row"><label>Form</label><select data-f="sq" data-num><option value="0">Rund</option><option value="1">Firkantet</option></select></div>`+rowN(p.sq?'Side (mm)':'Diameter (mm)','dia')+(p.sq?rowN('Vinkel (°)','ang',1):''):`<div class="row"><label>Form</label><select data-f="round" data-num><option value="0">Firkantet</option><option value="1">Rund</option></select></div>`+(p.round?rowN('Diameter (mm)','w'):rowN('Bredde (mm)','w')+rowN('Dybde (mm)','d')+rowN('Vinkel (°)','ang',1))}
  ${rowN('Underkant (mm)','z0')}${rowN('Overkant (mm)','z1')}${rowN('x (mm)','x')}${rowN('y (mm)','y')}
  <div class="btns"><button class="danger" data-a="del">Slett</button></div>`;
 bindForm(P,p,(path,v)=>run('updatePost',{id:p.id,[path]:v}));P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:p.id})}
function panelRoom(P,r){const g=roomRegion(r);
 P.innerHTML=`<h2>Rom</h2><div class="row"><label>Romnummer</label><input data-f="nr"></div><div class="row"><label>Navn</label><input data-f="name"></div>
  ${rowS('Funksjon','func',ROOM_FUNCS.map(f=>`<option value="${esc(f)}">${esc(f||'Ikke valgt')}</option>`).join(''))}
  <table><tbody><tr><td>Nettoareal</td><td class="num">${g?dec(g.area/1e6,2):'–'} m²</td></tr><tr><td>Omkrets innvendig</td><td class="num">${g?dec(g.perim/1000,2):'–'} m</td></tr></tbody></table>
  <p class="muted">Rommet følger veggene. ${M.site.autoRooms!==false?'Det lages på nytt automatisk så lenge veggene lukker området.':''} Dra i romteksten i planen for å flytte den.</p>
  <div class="btns">${r.lab?'<button data-a="labreset">Teksten til midten</button>':''}<button class="danger" data-a="del">Slett</button></div>`;
 bindForm(P,r,(path,v)=>run('updateRoom',{id:r.id,[path]:v}));P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:r.id});P.querySelector('[data-a=labreset]')?.addEventListener('click',()=>run('updateRoom',{id:r.id,lab:''}))}
// Romskille: rommene på hver side, punktene (kan endres) og lengden
function splitList(){const L=here('roomSplits');return L.length?`<h3>Romskiller i ${esc(LVL(curLvl).name)}</h3><table><tbody>${L.map(s=>{const i=splitInfo(s.id);return`<tr data-rs="${esc(s.id)}" style="cursor:pointer"><td>${i.rom.length?esc(i.rom.map(r=>[r.nr,r.name].filter(Boolean).join(' ')||'Rom').join(' / ')):'Deler ikke noe rom'}</td><td class="num">${dec(i.length/1000,2)} m</td></tr>`}).join('')}</tbody></table>`:''}
function panelRSplit(P,s){const i=splitInfo(s.id),cl=i.closed,n=cl?s.pts.length-1:s.pts.length;
 P.innerHTML=`<h2>Romskille</h2><p class="muted" style="margin-top:0">Etasje: <b>${esc(LVL(lvlOf(s)).name)}</b>. Lengde ${dec(i.length/1000,2)} m${cl?', lukket sone':''}.</p>
  ${i.deler?`<p>Deler ${i.rom.length>1?'rommet i':'rommet'}: <b>${esc(i.rom.map(r=>[r.nr,r.name].filter(Boolean).join(' ')||'Rom').join(', '))}</b>. Hver del er et eget rom med nummer, navn og areal.</p>`:'<p style="color:var(--red)"><b>Romskillet deler ikke noe rom.</b> Det må gå fra vegg til vegg, eller til et annet romskille. Flytt endepunktene inn til veggflaten (under), eller tegn det på nytt.</p>'}
  <h3>Punkter</h3>${Array.from({length:n},(_,k)=>`<div class="row"><label>Punkt ${k+1} x / y</label><div class="row2"><input class="num" type="number" step="10" data-f="pts.${k}.x" aria-label="Punkt ${k+1} x"><input class="num" type="number" step="10" data-f="pts.${k}.y" aria-label="Punkt ${k+1} y"></div></div>`).join('')}
  <div class="btns"><button class="danger" data-a="del">Slett</button></div>
  <p class="muted">Romskillet tegnes stiplet i planen og på arket, ikke i 3D og fasadene. Flytt det med M eller ved å dra det, og en ende i en vegg følger veggen når den flyttes. Klikk i et av rommene for å gi det navn.</p>`;
 bindForm(P,s,(path,v)=>{const o={pts:clone(s.pts)};setPath(o,path,v);if(cl&&path.startsWith('pts.0.'))o.pts[o.pts.length-1]={...o.pts[0]};run('updateRoomSplit',{id:s.id,pts:o.pts})});
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:s.id})}
function panelText(P,t){P.innerHTML=`<h2>Tekst</h2><div class="row"><label>Tekst</label><input data-f="s"></div>${rowN('Høyde (mm)','h')}${rowN('Vinkel (°)','ang',1)}
  <div class="btns"><button class="danger" data-a="del">Slett</button></div>`;
 bindForm(P,t,(path,v)=>run('updateText',{id:t.id,[path]:v}));P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:t.id})}
function panelMulti(P){const els=SEL.map(findEl).filter(Boolean),cnt={};els.forEach(f=>{const k=f.k==='open'?(isGap(f.e)?'åpning':f.e.kind==='door'?'dør':'vindu'):KNAME[f.k];cnt[k]=(cnt[k]||0)+1});
 const walls=els.filter(f=>f.k==='wall').map(f=>f.e),wins=els.filter(f=>f.k==='open'&&f.e.kind==='window').map(f=>f.e);
 P.innerHTML=`<h2>${els.length} objekter valgt</h2><table><tbody>${Object.entries(cnt).map(([k,n])=>`<tr><td>${esc(k[0].toUpperCase()+k.slice(1))}</td><td class="num">${n}</td></tr>`).join('')}</tbody></table>
  ${walls.length?`<h3>Endre ${walls.length} vegger</h3>${rowS('Type','type','<option value="">Uendret</option>'+typeOpts(''))}${rowN('Høyde (mm)','height')}${rowN('Underkant (mm)','base')}`:''}
  ${wins.length?`<h3>Endre ${wins.length} vinduer</h3><div class="row"><label>Vindustype</label><select data-a="preset"><option value="">Velg …</option>${WIN_PRESETS.map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('')}</select></div>${rowN('Bredde (mm)','width')}${rowN('Høyde (mm)','wh')}${rowN('Brystning (mm)','sill')}`:''}
  <div class="btns"><button data-a="mv">Flytt (M)</button>${els.some(canCopy)?'<button data-a="cp">Kopier (Ctrl+M)</button>':''}<button data-a="rot">Roter (Q)</button><button class="danger" data-a="del">Slett alle</button></div>`;
 bindForm(P,{},(path,v)=>{if(path==='type'&&!v)return;if(['type','height','base'].includes(path)&&walls.length)return runBatch(walls.map(w=>['updateWall',{id:w.id,[path]:v}]));
  const k=path==='wh'?'height':path;runBatch(wins.map(o=>['updateOpening',{id:o.id,[k]:v}]))});
 bindPreset(P,win=>runBatch(wins.map(o=>['updateOpening',{id:o.id,win}])));
 P.querySelector('[data-a=mv]').onclick=()=>setTool('move');P.querySelectorAll('[data-a=cp]').forEach(b=>b.onclick=planCopyTool);P.querySelector('[data-a=rot]').onclick=()=>setTool('rotate');
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{ids:[...SEL]})}
function panelModel(P){const sums={};M.walls.forEach(w=>{sums[w.type]=(sums[w.type]||0)+wlen(w)});
 const ng=M.openings.filter(isGap).length,nd=M.openings.filter(o=>o.kind==='door').length-ng,nw=M.openings.length-nd-ng;
 // (tallene under gjelder hele bygget, alle etasjer)
 P.innerHTML=`<h2>Prosjekt</h2><div class="row"><label>Navn</label><input data-f="name"></div>
 <table><tbody>${Object.entries(sums).map(([k,v])=>`<tr><td>${esc(T({type:k}).name)}</td><td class="num">${dec(v/1000,2)} m</td></tr>`).join('')||'<tr><td class="muted">Ingen vegger ennå</td></tr>'}
 <tr><td>Rom / sum nettoareal</td><td class="num">${M.rooms.length} / ${dec(M.rooms.reduce((s,r)=>s+(roomRegion(r)?.area||0),0)/1e6,1)} m²</td></tr><tr><td>Dører / vinduer</td><td class="num">${nd} / ${nw}</td></tr>${ng?`<tr><td>Åpninger uten dør</td><td class="num">${ng}</td></tr>`:''}<tr><td>Tak / stolper og piper</td><td class="num">${M.roofs.length} / ${M.posts.length}</td></tr></tbody></table>
 <h3>Etasjer</h3>
 <table><tbody>${[...M.levels].reverse().map(l=>`<tr${l.id===curLvl?' style="font-weight:650"':''}><td><input style="width:100%;min-height:28px" data-ln="${esc(l.id)}" value="${esc(l.name)}" aria-label="Navn på etasjen"></td><td class="num"><input class="num" style="width:76px;min-height:28px" data-lz="${esc(l.id)}" type="number" step="10" value="${l.z}" aria-label="Gulvhøyde"${l.id===LG()&&Math.abs(l.z)<0.5?' disabled title="Gulvet i 1. etasje er nullpunktet for høydene"':''}> mm</td><td class="num">${l.id===curLvl?'vises':`<button style="min-height:28px;padding:2px 8px" data-lgo="${esc(l.id)}">Vis</button>`}</td></tr>`).join('')}</tbody></table>
 <div class="btns"><button data-a="newlvl">Ny etasje over</button><button data-a="newlvlb">Ny etasje under</button>${M.levels.length>1?`<button class="danger" data-a="dellvl">Slett ${esc(LVL(curLvl).name)}</button>`:''}</div>
 <p class="muted">Høyden er gulvet i etasjen over gulvet i 1. etasje (en kjeller har negativ høyde). Ny etasje over legges over den øverste, med etasjeskiller (bjelkelag 250 mm) og en kopi av ytterveggene under. Ny etasje under (kjeller) legges under den nederste, med ytterveggene over kopiert som grunnmur og etasjeskiller i gulvet over, og fundamentet flyttes ned under den. Bytt etasje i lista øverst, eller med PgUp og PgDn.</p>
 <h3>Veggtyper</h3>
 ${typesHTML()}
 <div class="btns"><button data-a="newtype">Ny veggtype …</button></div>
 <p class="muted">${TYPES_HELP} Ny veggtype kopierer typen veggverktøyet bruker.</p>
 <h3>Trapper</h3><div class="row"><label>Regelprofil</label><select data-srule="1">${opts(STAIR_RULES,M.site.stairRule||'generell')}</select></div>
 <p class="muted">Kravene trappene kontrolleres mot (TEK17 § 12-14). En trapp kan ha egen profil. Kontrollen er en hjelp, ikke en godkjenning.</p>
 <h3>Tomt</h3>${rowN('Terreng (mm)','ground',10)}
 <p class="muted">Terreng er høyden på bakken i forhold til gulvet, og vises som bakkelinje på fasadene.</p>`;
 bindForm(P,{name:M.name,ground:M.site.ground},(path,v)=>path==='name'?run('setName',{name:v}):run('setSite',{ground:v}));
 bindTypes(P);
 P.querySelector('[data-srule]').onchange=e=>{e.target.blur();try{run('setSite',{stairRule:e.target.value})}catch(er){renderProps()}};
 P.querySelector('[data-a=newtype]').onclick=e=>{e.currentTarget.blur();newWallType(TS.wall.type)};
 P.querySelectorAll('[data-ln]').forEach(i=>i.onchange=()=>run('updateLevel',{id:i.dataset.ln,name:i.value}));
 // en høyde som ikke går, settes tilbake (meldingen kommer fra run)
 P.querySelectorAll('[data-lz]').forEach(i=>i.onchange=()=>{const v=String(i.value).trim().replace(',','.');if(v===''||!isFinite(+v))toast('Skriv et tall');else try{run('updateLevel',{id:i.dataset.lz,z:+v})}catch(e){}
  if(document.activeElement!==i)renderProps();else i.value=LVL(i.dataset.lz).z});
 P.querySelectorAll('[data-lgo]').forEach(b=>b.onclick=()=>{b.blur();setLevel(b.dataset.lgo)});
 P.querySelector('[data-a=newlvl]').onclick=e=>{e.currentTarget.blur();newLevel()};
 P.querySelector('[data-a=newlvlb]').onclick=e=>{e.currentTarget.blur();newLevel(true)};
 P.querySelector('[data-a=dellvl]')?.addEventListener('click',e=>{e.currentTarget.blur();const l=LVL(curLvl),kj=lvlIdx(l.id)<lvlIdx(LG()),fo=l.id===L0()&&(kj?M.found.length>0:M.found.some(f=>f.walls.some(w=>lvlOf(W(w))===l.id)));
  if(confirm(`Slette ${l.name} med alt som er tegnet i den?${fo?(kj?` Fundamentet flyttes opp under ${M.levels[1].name}.`:' Fundamentet under veggene slettes også.'):''} Etasjene ${kj?'over og under':'over'} blir stående i samme høyde. Angre (Ctrl+Z) henter den tilbake.`))run('deleteLevel',{id:l.id})})}
// below: ny etasje under den nederste (kjeller), meldingen kommer fra kommandoen
function newLevel(below){const id=run('addLevel',below?{below:1}:{});const nt=cmdNote;setLevel(id);toast(below?nt:'Ny etasje med etasjeskiller og ytterveggene fra etasjen under.'+(nt?' '+nt:''),5000)}
// Bytt etasje som vises og tegnes i. Fundamentet hører til 1. etasje, så fra fundamentvisningen går du til planen.
// et nytt tall etter bytte av etasje skal ikke endre noe i etasjen man kom fra
function setLevel(id){if(!M.levels.some(l=>l.id===id))return;if(fdraw)finishFdraw(true);lastOp=null;typed='';if(mainView==='found'&&id!==L0())setMainView('plan');curLvl=id;SEL=SEL.filter(x=>{const f=findEl(x);return f&&(f.k==='annot'||onLvl(f.e))});if(tool!=='select'){const cp=d2copy;setTool(tool);if(cp&&tool==='move'&&mainView==='plan')d2copy=true}changed(false);if(typeof fit==='function')draw()}
function renderLevels(){const s=$('#lvlSel');if(!s)return;if(!M.levels.some(l=>l.id===curLvl))curLvl=LG();
 // i 2D-visningen viser lista 2D-tegningene
 if(mainView==='d2'){s.title='2D-tegningen du ser og tegner i (PgUp/PgDn bytter)';s.setAttribute('aria-label','2D-tegning');s.innerHTML=(M.drawings.length?'':'<option value="" selected disabled>Ingen 2D-tegning</option>')+M.drawings.map(d=>`<option value="${esc(d.id)}"${d.id===curDwg?' selected':''}>${esc(d.name)}</option>`).join('')+'<option value="__d2ny">+ Ny 2D-tegning</option>';s.hidden=false;return}
 s.title='Etasjen du ser og tegner i (PgUp/PgDn bytter)';s.setAttribute('aria-label','Etasje');
 s.innerHTML=[...M.levels].reverse().map(l=>`<option value="${esc(l.id)}"${l.id===curLvl?' selected':''}>${esc(l.name)}</option>`).join('')+'<option value="__ny">+ Ny etasje over</option><option value="__nyu">+ Ny etasje under</option>';s.hidden=false}
$('#lvlSel').onchange=e=>{const v=e.target.value;e.target.blur();if(mainView==='d2'){if(v==='__d2ny')d2NewDrawing();else setDrawing(v);renderLevels();return}if(v==='__ny'||v==='__nyu'){newLevel(v==='__nyu');return}setLevel(v)};
// Dekke: verktøy og valgt dekke
function slabFields(s){return`${rowS('Type','kind',opts(SLAB_KINDS,s.kind))}${rowN('Tykkelse (mm)','thick')}${rowN('Overkant fra gulvet (mm)','top')}
 ${rowS('Kant','edge','<option value="inner">Innenfor ytterveggene</option><option value="outer">Oppå veggene under</option>')}
 ${s.kind==='bjelkelag'?`${rowN('Bjelkehøyde (mm)','jh')}${rowN('Bjelkebredde (mm)','jb')}${rowN('Senteravstand c/c (mm)','cc',50)}<div class="row"><label>Bjelkeretning (°)</label><input class="num" data-f="dir" placeholder="auto"></div>${rowN('Gulvplate (mm)','floor')}`:''}`}
function slabList(){const L=here('slabs');return L.length?`<h3>Dekker i ${esc(LVL(curLvl).name)}</h3><table><tbody>${L.map(s=>`<tr data-sl="${esc(s.id)}" style="cursor:pointer${selHas(s.id)?';color:var(--red);font-weight:650':''}"><td>${esc(SLAB_KINDS[s.kind])}</td><td class="num">${s.thick} mm${s.kind==='bjelkelag'?`, ${s.jb}×${s.jh} c/c ${s.cc}`:''}</td></tr>`).join('')}</tbody></table>`:''}
// kant inner, men ytterveggene langs kanten stopper under dekket (en eldre tegning, eller veggene under et tak som ble stående ved «Ny etasje»)
// en vegg som en vegg over står rett på (veggen over går ned under gulvet, som i en kjeller under et hus med base under 0), regnes ikke
function slabLow(s){const t1=slabTop(s),on=w=>M.walls.some(v=>lvlOf(v)===lvlOf(s)&&Math.abs(lvlZ(v)+(+v.base||0)-lvlZ(w)-w.height)<=1&&segDist(V.mul(V.add(v.a,v.b),0.5),w.a,w.b).d<=(T(w).t||0)/2+20),
 n=slabEdgeWalls(s).filter(w=>lvlZ(w)+w.height<t1-1&&!on(w)).length;
 return n?` Men ${n>1?n+' yttervegger':'én yttervegg'} i etasjen under stopper under dekket (en eldre tegning, eller veggene under et tak). Bytt til «Oppå veggene under» og tilbake for å føre dem opp til overkant.`:''}
function panelSlab(P,s){const sol=slabSolids(s)[0];
 P.innerHTML=`<h2>${esc(SLAB_KINDS[s.kind])}</h2>${slabFields(s)}
  <table><tbody><tr><td>Overkant / underkant</td><td class="num">${sol?fmt(sol.z1)+' / '+fmt(sol.z0):'–'} mm</td></tr>${s.kind==='bjelkelag'?`<tr><td>Antall bjelker</td><td class="num">${joistLines(s).length}</td></tr>`:''}<tr><td>Plassering</td><td class="num">${isFree(s)?'Frihånd':'Følger '+s.walls.length+' vegger'}</td></tr></tbody></table>
  <div class="btns"><button class="danger" data-a="del">Slett</button></div>
  <p class="muted">Høydene er over gulvet i 1. etasje. ${isFree(s)&&!s.under?'Dekket er tegnet på frihånd.':(isFree(s)?'Omrisset er endret for hånd, og dekket ligger fortsatt på veggene under.':'Dekket følger veggene.')+(lvlIdx(lvlOf(s))>0?(s.edge==='inner'?' Innenfor ytterveggene: ytterveggene i etasjen under går opp til overkant av dekket, innerveggene stopper under det.'+slabLow(s):' Oppå veggene under: alle veggene i etasjen under stopper under dekket.')+' Bytter du kant, følger ytterveggene under med.':'')} Bjelkeretning tom = over korteste spenn.${tool!=='slab'?' Trykk B for dekkevisningen.':''}</p>`;
 bindForm(P,{...s,dir:s.dir==='auto'?'':s.dir},(path,v)=>{try{run('updateSlab',{id:s.id,[path]:path==='dir'&&v===''?'auto':v})}catch(e){}});P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:s.id})}

/* ---------- Trapp og utsparing (0298_stair.js) ---------- */
// Kontrollen mot TEK17 som liste: OK, Avvik (rødt) eller Info, med kilden som verktøytips
function stairCheckList(C){return`<table class="checks"><tbody>${C.map(c=>`<tr title="${esc(c.src)}"><td style="width:54px;font-weight:650;color:${c.level==='avvik'?'var(--red)':c.level==='ok'?'#2a7a2a':'var(--mute)'}">${c.level==='avvik'?'Avvik':c.level==='ok'?'OK':'Info'}</td><td>${esc(c.msg)}</td></tr>`).join('')}</tbody></table>`}
function panelStair(P,st){const g=stairGeom(st),C=stairChecks(st,g),av=C.filter(c=>c.level==='avvik').length,h=stairHoleOf(st),K=g.kind,turn=g.F.length>1,ute=K==='ute',kr=STAIR_KIND[K].rule;
 const row=(a,b)=>`<tr><td>${a}</td><td class="num">${b}</td></tr>`,ph=(f,lbl,v)=>`<div class="row"><label>${lbl}</label><input class="num" data-f="${f}" placeholder="auto (${v})"></div>`;
 const holeTxt=h&&g.hole?(g.hole.poly?dec(g.hole.area/1e6,2)+' m²':fmt(g.hole.s1-g.hole.s0)+' × '+fmt(2*g.hole.u)+' mm'):+st.hole===0?'nei':'ikke noe dekke over';
 P.innerHTML=`<h2>${esc(STAIR_KINDS[K]||'Trapp')}</h2>
  <p class="muted" style="margin-top:0">${ute?`Fra terrenget opp til plattformen i ${esc(LVL(st.lvl).name)}`:`Fra ${esc(LVL(st.lvl).name)} til ${esc(LVL(st.to).name)}`}. <b>${esc(stairInfoText(g))}</b>${av?`, <span style="color:var(--red)">${av} avvik</span>`:''}</p>
  ${rowS('Type','kind',opts(STAIR_KINDS,K))}
  ${rowN('Bredde (mm)','w')}
  <div class="row"><label>Antall opptrinn</label><input class="num" data-f="n" placeholder="auto (${g.n})"></div>
  <div class="row"><label>Inntrinn (mm)</label><input class="num" data-f="going" placeholder="auto (${fmt(g.G)})"></div>
  ${rowN('Ønsket opptrinn (mm)','rt',5)}
  ${turn?`${rowS('Andre løp svinger','side',opts(STAIR_SIDE,st.side||'L'))}${ph('n1','Opptrinn før reposet',g.n1)}${ph('land','Reposets dybde (mm)',fmt(g.land))}${K==='L'?ph('lw','Reposets bredde (mm)',fmt(g.lw)):''}${K==='U'?rowN('Trappeøye (mm)','gap',10):''}`:''}
  ${ute?`${ph('land','Plattformens dybde (mm)',fmt(g.land))}${ph('lw','Plattformens bredde (mm)',fmt(g.lw))}<div class="row"><label>Plattformen (mm over gulvet)</label><input class="num" type="number" step="10" data-f="z1"></div><div class="row"><label>Foten (mm over gulvet)</label><input class="num" data-f="z0" placeholder="terreng (${fmt(g.z0)})"></div>`:''}
  ${rowS('Håndløper','rail',opts(STAIR_RAIL,st.rail))}
  ${rowS('Regelprofil','rule',`<option value="">${kr?'Unntatt (stige og bratt trapp)':`Prosjektets (${esc(STAIR_RULES[M.site.stairRule]?.name||'Generell')})`}</option>`+opts(STAIR_RULES,st.rule))}
  ${ute?'':`<div class="lay"><input type="checkbox" data-f="hole" id="stHole"><label for="stHole">Lag hull i dekket over</label></div>
  ${+st.hole!==0?rowN('Klaring rundt trappen (mm)','clear',5):''}`}
  ${rowN(ute?'Retning opp, mot veggen (°)':'Retning opp (°)','ang',1)}${rowN('x (mm)','x')}${rowN('y (mm)','y')}
  <div class="row"><label>Tekst ved foten</label><input data-f="label" placeholder="OPP"></div>
  <table><tbody>${row(ute?'Høyde fra foten til plattformen':'Høyde fra gulv til gulv',fmt(g.H)+' mm')}${row('Opptrinn × antall',dec(g.R,1)+' × '+g.n)}
  ${row('Inntrinn × antall',fmt(g.G)+' × '+g.F.reduce((a,f)=>a+f.n-1,0))}${row('2R+G',dec(g.rg,0)+' mm')}${row('Stigning',dec(g.deg,0)+'°')}
  ${turn?g.F.map((f,i)=>row(`Løp ${i+1}`,`${f.n} opptrinn, ${fmt(f.L)} mm`)).join('')+row('Reposet',`${K==='L'?fmt(g.lw)+' × ':''}${fmt(g.land)} mm${K==='L'?'':' dypt'}, ${fmt(g.lnd.zt)} mm opp`):row('Lengde på løpet',fmt(g.Ls)+' mm')}
  ${ute?row('Plattformen',`${fmt(g.lw)} × ${fmt(g.land)} mm`):row('Minste fri høyde',g.headroom==null?'ikke noe dekke over':fmt(g.headroom)+' mm')+row('Hull i dekket',holeTxt)}</tbody></table>
  <h3>Kontroll mot TEK17 § 12-14</h3>${stairCheckList(C)}
  <p class="muted">${STAIR_TEK.kontrollert?'':'Tallene er ikke kontrollert mot gjeldende TEK17. '}Kilde: ${esc(STAIR_TEK.src)}. Kontrollen er en hjelp, ikke en godkjenning.</p>
  <div class="btns">${ute?'':'<button data-a="turn">Snu <kbd>S</kbd></button>'}${turn?'<button data-a="flip">Speilvend</button>':''}<button data-a="cut">Legg snittet gjennom trappen</button><button class="danger" data-a="del">Slett</button></div>
  <p class="muted">${ute?'Trappen og plattformen følger terrenget (Prosjekt). Plattformen står inntil veggen der du klikket, og trappen går ut fra den.':'Trappen og hullet følger etasjehøyden og dekket over.'} Dra for å flytte, Q dreier 90°, Tab bytter type. Tomme felt med auto regnes ut. Rekkverk er ikke tegnet.</p>`;
 const auto=['n','going','n1','land','lw'];
 bindForm(P,{...st,kind:K,...Object.fromEntries(auto.map(k=>[k,isAuto(st[k])?'':st[k]])),z0:st.z0==='terreng'?'':st.z0},(path,v)=>run('updateStair',{id:st.id,[path]:auto.includes(path)&&String(v).trim()===''?'auto':path==='z0'&&String(v).trim()===''?'terreng':v}));
 const on=(a,f)=>{const b=P.querySelector(`[data-a=${a}]`);if(b)b.onclick=e=>{e.currentTarget.blur();try{f()}catch(er){}}};
 on('turn',()=>run('updateStair',{id:st.id,turn:1}));on('flip',()=>run('updateStair',{id:st.id,flip:1}));
 on('cut',()=>{const c=stairCut(st);if(!c){toast('Fant ikke bygget å legge snittet i');return}run('setSheet',{cut:{dir:c.dir,pos:c.pos}});toast('Snitt A-A går nå gjennom trappen (se tegningsarket, A)')});
 on('del',()=>run('delete',{id:st.id}))}
function panelSopen(P,o){const r=openingRing(o),S=openingSlabs(o),st=o.stair&&STAIR(o.stair),pp=o.post&&POST(o.post),free=!o.stair&&!o.post,gp=gripEl(),gs=gp&&gripSel();
 P.innerHTML=`<h2>${esc(SOPEN_PURPOSE[o.purpose]||'Utsparing')}</h2><p class="muted" style="margin-top:0">Hull i dekket i ${esc(LVL(lvlOf(o)).name)}</p>
  ${rowS('Formål','purpose',opts(SOPEN_PURPOSE,o.purpose))}
  ${st?`<p>Følger trappen. Endre trappen, så følger hullet med.</p>`:pp?`<p>Følger ${pp.kind==='pipe'?'pipa':'stolpen'}.</p>${rowN('Klaring (mm)','clear',5)}`:o.shape==='poly'?`<p>Tegnet på frihånd, ${(o.pts||[]).length} hjørner.</p>`:`${rowN('Bredde (mm)','w')}${rowN('Dybde (mm)','d')}${rowN('Vinkel (°)','ang',1)}${rowN('x, midten (mm)','x')}${rowN('y, midten (mm)','y')}`}
  <table><tbody><tr><td>Areal</td><td class="num">${r?dec(Math.abs(ringArea(r))/1e6,2):'–'} m²</td></tr><tr><td>Dekker</td><td class="num">${S.slabs.length?S.slabs.map(id=>esc(SLAB_KINDS[SL(id)?.kind]||id)).join(', '):'treffer ikke noe dekke'}</td></tr></tbody></table>
  ${gp?`<h3>Hjørner og kanter</h3>${gs?`<p>Hjørne ${gs.i+1} er valgt (${fmt(gs.p.x)}, ${fmt(gs.p.y)}).</p><div class="btns"><button data-a="gripdel">Ta bort hjørnet <kbd>Delete</kbd></button></div>`:''}<p class="muted">${gripHelp()}${free?'':' Hullet blir fritt (følger ikke lenger) når et hjørne eller en kant endres.'}</p>`:''}
  <div class="btns">${free?'':`<button data-a="free">Gjør fri</button>`}<button class="danger" data-a="del">Slett</button></div>
  <p class="muted">${mainView==='slab'?'':'Trykk B for dekkevisningen, der hullet kan endres med grepene. '}${st?'Slettes hullet, lager trappen ikke nytt (slå det på igjen i panelet for trappen).':'Flytt med M eller dra.'}</p>`;
 bindForm(P,o,(path,v)=>run('updateSlabOpening',{id:o.id,[path]:v}));
 const gd=P.querySelector('[data-a=gripdel]');if(gd)gd.onclick=e=>{e.currentTarget.blur();const g=gripSel();if(g){try{run('editShape',{id:g.id,ring:g.r,op:'remove',i:g.i})}catch(er){renderProps()}}};
 P.querySelector('[data-a=free]')?.addEventListener('click',e=>{e.currentTarget.blur();run('updateSlabOpening',{id:o.id,free:1})});
 P.querySelector('[data-a=del]').onclick=e=>{e.currentTarget.blur();run('delete',{id:o.id})}}
function sopenList(){const L=here('slabOpenings');return L.length?`<h3>Utsparinger i ${esc(LVL(curLvl).name)}</h3><table><tbody>${L.map(o=>{const r=openingRing(o);return`<tr data-so="${esc(o.id)}" style="cursor:pointer${selHas(o.id)?';color:var(--red);font-weight:650':''}"><td>${esc(SOPEN_PURPOSE[o.purpose]||'Utsparing')}</td><td class="num">${r?dec(Math.abs(ringArea(r))/1e6,2)+' m²':'–'}${o.stair?', følger trappen':o.post?', følger pipa':''}</td></tr>`}).join('')}</tbody></table>`:''}
function bindSopenList(P){P.querySelectorAll('[data-so]').forEach(tr=>tr.onclick=()=>{document.activeElement?.blur?.();SEL=[tr.dataset.so];changed(false)})}
