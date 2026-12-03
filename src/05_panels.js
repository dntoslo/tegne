/* ================= Egenskapspanel og verktøymenyer ================= */
const getPath=(o,p)=>p.split('.').reduce((x,k)=>x==null?x:x[k],o);
const opts=(obj,cur)=>Object.entries(obj).map(([k,n])=>`<option value="${esc(k)}"${String(k)===String(cur)?' selected':''}>${esc(typeof n==='string'?n:n.name)}</option>`).join('');
function typeOpts(cur){return Object.entries(M.types).map(([k,t])=>`<option value="${esc(k)}"${k===cur?' selected':''}>${esc(t.name)} (${t.t})</option>`).join('')}
const rowN=(lbl,f,step=10,extra='')=>`<div class="row"><label>${lbl}</label><input class="num" type="number" step="${step}" data-f="${f}"${extra}></div>`;
const rowS=(lbl,f,options)=>`<div class="row"><label>${lbl}</label><select data-f="${f}">${options}</select></div>`;
// Kobler felt med data-f="sti" til et objekt; onSet(sti, verdi) kalles ved endring
function bindForm(P,obj,onSet){P.querySelectorAll('[data-f]').forEach(i=>{const path=i.dataset.f,val=getPath(obj,path);
 if(i.type==='checkbox')i.checked=!!val;else if(val!=null)i.value=String(typeof val==='number'?Math.round(val*100)/100:val);
 if(i.tagName==='INPUT')i.onkeydown=e=>{if(e.key==='Enter'){i.blur()}else if(e.key==='Escape'){i.value=String(val??'');i.blur()}};
 i.onchange=()=>{let v=i.type==='checkbox'?i.checked:i.value;if(i.type==='number'||i.dataset.num!=null){v=+String(v).replace(',','.');if(!isFinite(v))return}onSet(path,v)}})}
const argsFor=(path,v)=>{const a={};setPath(a,path,v);return a};
function runBatch(list){if(!list.length)return;const snap=clone(M);try{for(const[c,a]of list)CMD[c](a);syncRooms();hist.push(snap);fut.length=0;list.forEach(([c,a])=>logCmd(c,a));lastOp=null;changed()}catch(e){M=snap;toast(e.message)}}

let sheetOn=false;
// Panelet tegnes ikke på nytt mens man skriver i et felt i det (ellers mister man det man skriver). Knapper og avkrysningsbokser hindrer ikke.
function renderProps(){const P=$('#props');if(P.contains(document.activeElement)&&typingInField())return;
 if(sheetOn)return panelSheet(P);
 if(tool!=='select'&&renderTool(P))return;
 const one=selOne();
 if(SEL.length>1)return panelMulti(P);
 if(one&&one.k!=='annot')return({room:panelRoom,wall:panelWall,open:panelOpen,dim:panelDim,roof:panelRoof,post:panelPost,text:panelText,furn:panelFurn,found:panelFound,slab:panelSlab})[one.k](P,one.e);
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
 return`${rowS('Taktype','kind',opts(ROOF_KINDS,r.kind))}
 ${r.kind!=='flat'?rowN('Takvinkel (°)','pitch',0.5):''}
 ${isTool?rowS('Mønet går','ridge','<option value="long">Langs lengste side</option><option value="short">Langs korteste side</option>'):''}
 ${r.kind==='shed'?rowS('Høy side','hi',named?`<option value="1">Mot ${compass(v)}</option><option value="0">Mot ${compass(V.mul(v,-1))}</option>`:'<option value="1">Side 1</option><option value="0">Side 2</option>'):''}
 ${rowN('Utstikk takfot (mm)','over.eave',10)}
 ${rowN(named?`Utstikk gavl ${compass(V.mul(u,-1))}`:'Utstikk gavl 1','over.g1',10)}${rowN(named?`Utstikk gavl ${compass(u)}`:'Utstikk gavl 2','over.g2',10)}
 ${rowN('Tykkelse (mm)','thick',10)}
 ${rowS('Tekking','mat',opts(ROOF_MATS,r.mat))}`}
function roofStats(r){const F=roofFrame(r),S=roofSection(r,F),a=(r.kind==='flat'?0:r.pitch)*D2R,Lx=(F.L+F.g1+F.g2)/1000;
 const area=r.kind==='gable'?2*Lx*((F.W/2+F.eo)/1000)/Math.cos(a):r.kind==='shed'?Lx*((F.W+2*F.eo)/1000)/Math.cos(a):Lx*(F.W+2*F.eo)/1000;
 return`<table><tbody><tr><td>Raftehøyde (fra veggene)</td><td class="num">${fmt(F.H)} mm</td></tr><tr><td>Høyeste punkt</td><td class="num">${fmt(S.top)} mm</td></tr>
 <tr><td>Fotavtrykk under tak</td><td class="num">${dec(F.L/1000,2)} × ${dec(F.W/1000,2)} m</td></tr><tr><td>Takflate</td><td class="num">${dec(area,1)} m²</td></tr></tbody></table>`}

/* ---------- Verktøymenyer ---------- */
const furnOpts=cur=>FURN_CATS.map(c=>`<optgroup label="${esc(c)}">${Object.entries(FURN).filter(([k,f])=>f.cat===c).map(([k,f])=>`<option value="${k}"${k===cur?' selected':''}>${esc(f.name)} (${f.w}×${f.d})</option>`).join('')}</optgroup>`).join('');
// Plansymbolet som liten SVG, til panelene
function furnSVG(type,w,d,bw=150,bh=110){const L=FURN[type],sc=Math.min(bw/w,bh/d),X=x=>(x*sc+w*sc/2+6).toFixed(1),Y=y=>(-y*sc+d*sc/2+6).toFixed(1);
 return`<svg class="winprev" width="${(w*sc+12).toFixed(0)}" height="${(d*sc+12).toFixed(0)}" aria-label="Plansymbol, baksiden opp"><g stroke="currentColor" fill="none" stroke-width="1">${L.sym(w,d).map(q=>`<path d="M${q.p.map(([x,y])=>X(x)+' '+Y(y)).join('L')}${q.c?'Z':''}"${q.dash?' stroke-dasharray="4 3"':''}/>`).join('')}</g></svg>`}
function panelFurn(P,f){P.innerHTML=`<h2>${esc(FURN[f.type].name)}</h2>
  <div class="row"><label>Type</label><select data-f="type">${furnOpts(f.type)}</select></div>
  ${rowN('Bredde (mm)','w')}${rowN('Dybde (mm)','d')}${rowN('Høyde (mm)','h')}${rowN('Vinkel (°)','ang',1)}${rowN('x (mm)','x')}${rowN('y (mm)','y')}
  ${furnSVG(f.type,f.w,f.d)}
  <div class="btns"><button data-a="turn">Snu 180°</button><button class="danger" data-a="del">Slett</button></div>
  <p class="muted">Dra for å flytte, Q roterer. Baksiden er øverst i symbolet over.</p>`;
 bindForm(P,f,(path,v)=>run('updateFurn',{id:f.id,[path]:v}));
 P.querySelector('[data-a=turn]').onclick=()=>run('updateFurn',{id:f.id,ang:((f.ang+180)%360)});P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:f.id})}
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
function pickFurn(k){const L=FURN[k];if(!L)return;Object.assign(TS.furn,{type:k,w:L.w,d:L.d,h:L.h});renderProps();draw()}
const TNAME={slab:'Dekke',found:'Fundament',furn:'Inventar',room:'Rom',wall:'Vegg',door:'Dør',window:'Vindu',roof:'Tak',post:'Stolpe og pipe',text:'Tekst',move:'Flytt',rotate:'Roter',dim:'Mål'};
// Liste over fundamentene i modellen (fundamentvisningen)
function foundList(){return M.found.length?`<h3>Fundament i modellen</h3><table><tbody>${M.found.map(f=>`<tr data-fo="${esc(f.id)}" style="cursor:pointer${selHas(f.id)?';color:var(--red);font-weight:650':''}"><td>${esc(FOUND_KINDS[f.kind])}</td><td class="num">${f.kind==='piles'?foundSolids(f).length+' peler':f.kind==='slab'?f.thick+' mm':f.w+' mm'}, ${isFree(f)?'frihånd':'under '+f.walls.length+' vegg'+(f.walls.length===1?'':'er')}</td></tr>`).join('')}</tbody></table>`:''}
function bindFoundList(P){P.querySelectorAll('[data-fo]').forEach(tr=>tr.onclick=()=>{document.activeElement?.blur?.();SEL=[tr.dataset.fo];changed(false)})}
function renderTool(P){const t=TS[tool];if(!t)return false;
 if(tool==='slab'){const one=selOne();if(one&&one.k==='slab'){panelSlab(P,one.e);P.insertAdjacentHTML('beforeend',`<div class="btns"><button data-a="newslab">Nytt dekke</button></div>${slabList()}`);
  P.querySelectorAll('[data-sl]').forEach(tr=>tr.onclick=()=>{SEL=[tr.dataset.sl];changed(false)});P.querySelector('[data-a=newslab]').onclick=e=>{e.currentTarget.blur();SEL=[];changed(false)};return true}}
 if(tool==='found'){const one=selOne();if(one&&one.k==='found'){panelFound(P,one.e);P.insertAdjacentHTML('beforeend',`<div class="btns"><button data-a="newfound">Nytt fundament</button></div>${foundList()}`);
  bindFoundList(P);P.querySelector('[data-a=newfound]').onclick=e=>{e.currentTarget.blur();SEL=[];changed(false)};return true}}
 let h=`<h2>${TNAME[tool]}: ${tool==='found'?'nytt fundament':'innstillinger'}</h2>`;
 const setT=(path,v)=>{setPath(t,path,v);renderProps();draw()};
 if(tool==='wall')h+=`${rowS('Veggtype','type',typeOpts(t.type))}${rowN('Høyde (mm)','height')}${rowN('Underkant (mm)','base')}
  ${rowS('Klikklinje','just','<option value="C">Senterlinje</option><option value="L">Venstre flate</option><option value="R">Høyre flate</option>')}
  <h3>Neste vegg med tall</h3>${rowN('Lengde (mm)','len')}${rowN('Retning (°)','ang',1)}
  <div class="btns"><button data-a="add">Legg til fra siste punkt</button></div><p class="muted">Klikk et startpunkt i planen først. 0° er mot høyre (øst), 90° opp (nord). Underkant under 0 gir kledning ned forbi gulvet.</p>`;
 if(tool==='door')h+=`${rowN('Bredde (mm)','width')}${rowN('Høyde (mm)','height')}${rowN('Terskel (mm)','sill')}${rowS('Dørtype','door.style',opts(DOOR_STYLES,t.door.style))}<p class="muted">Klikk på en vegg for å sette inn. Snu døren med Q etterpå.</p>`;
 if(tool==='window')h+=`${rowN('Bredde (mm)','width')}${rowN('Høyde (mm)','height')}${rowN('Brystning (mm)','sill')}${winForm(t)}`;
 if(tool==='roof')h+=roofForm(t,null,true)+`<div class="btns"><button data-a="allroof">Tak over alle yttervegger</button></div><p class="muted">Klikk på en yttervegg for å legge tak over bygget den hører til.</p>`;
 if(tool==='post')h+=`${rowS('Type','kind','<option value="post">Stolpe</option><option value="pipe">Pipe</option>')}
  ${t.kind==='pipe'?`<div class="row"><label>Form</label><select data-f="sq" data-num><option value="0">Rund</option><option value="1">Firkantet</option></select></div>${rowN(t.sq?'Side (mm)':'Diameter (mm)','dia')}${rowN('Starter i høyde (mm)','z0')}${rowN('Over høyeste tak (mm)','pipeTop')}`:`<div class="row"><label>Form</label><select data-f="round" data-num><option value="0">Firkantet</option><option value="1">Rund</option></select></div>${t.round?rowN('Diameter (mm)','w'):rowN('Bredde (mm)','w')+rowN('Dybde (mm)','d')+rowN('Vinkel (°)','ang',1)}${rowN('Underkant (mm)','z0')}${rowN('Overkant (mm)','z1')}`}`;
 if(tool==='slab')h+=`<p class="muted" style="margin-top:0">Etasje: <b>${esc(LVL(curLvl).name)}</b></p>${slabFields(t)}
  <div class="lay"><input type="checkbox" id="sFree"${t.free?' checked':''}><label for="sFree">Tegn på frihånd</label></div>
  <div class="btns">${t.free?'':'<button data-a="allslab">Under alle yttervegger i etasjen</button>'}</div>
  <p class="muted">${t.free?'Klikk hjørnene. Klikk på første punkt eller trykk Enter for å lukke.':'Klikk på en yttervegg for å legge dekket under bygget den hører til.'} Velg et dekke og trykk M for å flytte det. Esc går tilbake.</p>${slabList()}`;
 if(tool==='found')h+=`${rowS('Type','kind',opts(FOUND_KINDS,t.kind))}
  <div class="lay"><input type="checkbox" id="fFree"${t.free?' checked':''}><label for="fFree">Tegn på frihånd</label></div>${foundFields(t)}
  <div class="btns">${t.kind!=='stripe'&&!t.free?'<button data-a="allfound">Under alle yttervegger</button>':''}</div>
  <p class="muted">${t.free?(t.kind==='stripe'?'Klikk punktene langs stripemuren. Enter avslutter.':'Klikk hjørnene i ytterkant av fundamentet. Klikk på første punkt eller trykk Enter for å lukke.')+' Punktene fester seg til hjørner og vegger, Shift låser retningen, og du kan skrive en lengde og trykke Enter. Esc avbryter.':(t.kind==='stripe'?'Klikk på veggen stripemuren skal ligge under.':'Klikk på en yttervegg for å legge fundamentet under bygget den hører til.')+' Fundamentet følger veggene når de flyttes.'} Velg et fundament og trykk M for å flytte det, eller dra det. Et fundament som flyttes alene, løsner fra veggene. Planen er gråtonet så lenge du er i fundamentvisningen. Klikk på et fundament for å endre det. Esc går tilbake.</p>${foundList()}`;
 if(tool==='furn'){h+=`<div class="row"><label>Møbel</label><select data-f="type">${furnOpts(t.type)}</select></div>
  ${FURN_CATS.map(c=>`<h3>${esc(c)}</h3><div class="gal">${Object.entries(FURN).filter(([k,f])=>f.cat===c).map(([k,f])=>`<button data-g="${k}"${k===t.type?' class="on"':''} title="${esc(f.name)}, ${f.w} × ${f.d} mm">${furnSVG(k,f.w,f.d,64,52)}<span>${esc(f.name)}</span></button>`).join('')}</div>`).join('')}
  <h3>Mål for neste møbel</h3>${rowN('Bredde (mm)','w')}${rowN('Dybde (mm)','d')}${rowN('Høyde (mm)','h')}
  <div class="lay"><input type="checkbox" id="fWall"${t.wall?' checked':''}><label for="fWall">Legg inntil nærmeste vegg</label></div>
  ${t.wall?'':rowN('Vinkel (°)','ang',90)}
  <p class="muted">Klikk i planen for å sette inn. Velg et møbel og trykk Q for å dreie det 90° (Shift+Q motsatt vei). Målene kan også endres etterpå.</p>`}
 if(tool==='text')h+=`<div class="row"><label>Tekst</label><input data-f="s"></div>${rowN('Høyde (mm)','h')}<p class="muted">Klikk der teksten skal stå, for eksempel romnavn.</p>`;
 if(tool==='room'){const regs=roomRegions(),tot=here('rooms').reduce((s,r)=>s+(roomRegion(r)?.area||0),0);
  h+=`<div class="lay"><input type="checkbox" id="rAutoRooms"${M.site.autoRooms!==false?' checked':''}><label for="rAutoRooms">Lag rom automatisk når vegger lukker et område</label></div>
  <div class="btns"><button data-a="findrooms">Finn alle rom nå</button></div>
  <table style="margin-top:10px"><tbody>${here('rooms').map(r=>`<tr data-room="${esc(r.id)}" style="cursor:pointer"><td>${esc(roomTitle(r)||'Rom')}</td><td class="num">${dec((roomRegion(r)?.area||0)/1e6,1)} m²</td></tr>`).join('')||'<tr><td class="muted">Ingen rom ennå</td></tr>'}
  <tr><td><b>Sum nettoareal</b></td><td class="num"><b>${dec(tot/1e6,1)} m²</b></td></tr></tbody></table>
  <p class="muted">${regs.length} lukkede områder. Nettoareal er målt innvendig mellom veggflatene. ${window.polygonClipping?'':'Biblioteket for romberegning lastet ikke (krever nett).'}</p>`}
 if(tool==='move'){const ids=SEL.filter(id=>findEl(id));
  h+=ids.length?`${rowN('Δx (mm)','dx')}${rowN('Δy (mm)','dy')}<div class="btns"><button data-a="mv">Flytt ${ids.length>1?ids.length+' valgte':'valgt objekt'}</button></div>`:'<p class="muted">Klikk på et objekt eller et vegghjørne for å ta tak i det, eller velg noe først for å flytte med tall.</p>';
  h+='<p class="muted">Hold Shift for å låse retningen og fange punkter langt unna. Skriv avstand og trykk Enter. Et nytt tall etterpå endrer flyttingen.</p>'}
 if(tool==='rotate'){const one=selOne();
  h+=SEL.length?`${rowN('Vinkel (°)','ang',1)}${one&&one.k==='wall'?rowS('Dreiepunkt','pivot','<option value="a">Startpunkt</option><option value="mid">Midtpunkt</option><option value="b">Sluttpunkt</option>'):''}<div class="btns"><button data-a="rot">Roter ${SEL.length>1?SEL.length+' valgte':'valgt objekt'}</button></div><p class="muted">Positiv vinkel er mot klokka.${one&&one.k==='wall'?'':' Dreier rundt midten av det valgte.'}</p>`
   :'<p class="muted">Klikk en dør for å snu den 90°. Velg noe først for å rotere det, eller klikk et objekt for å velge dreiepunkt.</p>'}
 if(tool==='dim')h+=`${rowS('Type','kind','<option value="lin">Lengde</option><option value="ang">Vinkel</option>')}${t.kind==='lin'?rowS('Retning','mode','<option value="a">Langs punktene</option><option value="h">Horisontal</option><option value="v">Vertikal</option>'):''}<p class="muted">Mål festet til vegghjørner, dører og vinduer følger med når modellen endres. Dobbeltklikk et mål for å skrive inn ny verdi.</p>`;
 P.innerHTML=h;bindForm(P,t,(path,v)=>{if(path==='kind'&&tool==='dim')dimSt=null;if(tool==='furn'&&path==='type')return pickFurn(v);setT(path,v)});
 P.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>pickFurn(b.dataset.g));
 bindPreset(P,win=>{t.win=Object.assign({},t.win,win);renderProps()});
 P.querySelector('[data-a=allfound]')?.addEventListener('click',()=>{try{const id=run('addFound',foundArgs());SEL=[id];changed(false)}catch(e){}});
 if(tool==='found')bindFoundList(P);
 if(tool==='slab'){P.querySelectorAll('[data-sl]').forEach(tr=>tr.onclick=()=>{SEL=[tr.dataset.sl];changed(false)});
  $('#sFree')?.addEventListener('change',e=>{t.free=e.target.checked?1:0;fdraw=null;renderProps();draw()});
  P.querySelector('[data-a=allslab]')?.addEventListener('click',e=>{e.currentTarget.blur();try{const id=run('addSlab',slabArgs());SEL=[id];changed(false)}catch(er){}})}
 $('#fFree')?.addEventListener('change',e=>{t.free=e.target.checked?1:0;fdraw=null;renderProps();draw()});
 $('#fWall')?.addEventListener('change',e=>{t.wall=e.target.checked?1:0;renderProps()});
 $('#rAutoRooms')?.addEventListener('change',e=>run('setSite',{autoRooms:e.target.checked}));
 P.querySelector('[data-a=findrooms]')?.addEventListener('click',()=>run('findRooms',{}));
 P.querySelectorAll('[data-room]').forEach(tr=>tr.onclick=()=>{SEL=[tr.dataset.room];setTool('select');changed(false)});
 P.querySelector('[data-a=add]')?.addEventListener('click',()=>{if(!chain){toast('Klikk et startpunkt i planen først');return}const r=t.ang*D2R;chainAdd(rp({x:chain.from.x+Math.cos(r)*t.len,y:chain.from.y+Math.sin(r)*t.len}));draw()});
 P.querySelector('[data-a=allroof]')?.addEventListener('click',()=>{try{const id=run('addRoof',{kind:t.kind,pitch:t.pitch,ridge:t.ridge,over:clone(t.over),thick:t.thick,mat:t.mat,hi:t.hi});setTool('select');SEL=[id];changed(false)}catch(e){}});
 P.querySelector('[data-a=mv]')?.addEventListener('click',()=>{const one=selOne();if(one&&one.k==='open')run('updateOpening',{id:one.e.id,offset:one.e.offset+t.dx});else run('moveSelection',{ids:[...SEL],dx:t.dx,dy:t.dy})});
 P.querySelector('[data-a=rot]')?.addEventListener('click',()=>{const one=selOne();if(one&&one.k==='wall')run('rotateWall',{id:one.e.id,angle:t.ang,pivot:t.pivot});else run('rotateSelection',{ids:[...SEL],angle:t.ang,pivot:selCenter(SEL)})});
 return true}

/* ---------- Valgte objekter ---------- */
function panelWall(P,w){const d=wdir(w),ang=(Math.atan2(d.y,d.x)/D2R+360)%360;
 P.innerHTML=`<h2>Vegg</h2>${rowS('Type','type',typeOpts(w.type))}
  <div class="row"><label>Lengde (mm)</label><input class="num" type="number" step="10" data-f="length" value="${Math.round(wlen(w))}"></div>
  ${rowN('Høyde (mm)','height')}${rowN('Underkant (mm)','base')}
  ${rowS('Kledning','clad',`<option value="">Som veggtypen (${esc(CLAD[T(w).clad||'ingen']?.name||'Ingen')})</option>`+opts(CLAD,w.clad))}
  <div class="row"><label>Retning</label><span class="num">${dec(ang)}°</span></div>
  <div class="row"><label>Start x / y</label><span class="num">${fmt(w.a.x)} / ${fmt(w.a.y)}</span></div>
  <div class="btns"><button data-a="door">Sett inn dør midt på</button><button data-a="window">Sett inn vindu midt på</button><button class="danger" data-a="del">Slett</button></div>
  <p class="muted">Lengden endres fra startpunktet. Vegger som henger i enden, eller står mot veggen, følger med.</p>`;
 bindForm(P,{...w,clad:w.clad||'',length:Math.round(wlen(w))},(path,v)=>run('updateWall',{id:w.id,[path]:v}));
 P.querySelector('[data-a=door]').onclick=()=>run('addOpening',{wall:w.id,kind:'door',...clone(TS.door)});
 P.querySelector('[data-a=window]').onclick=()=>run('addOpening',{wall:w.id,kind:'window',...clone(TS.window)});
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:w.id})}
function panelOpen(P,o){const w=W(o.wall),isD=o.kind==='door';
 P.innerHTML=`<h2>${isD?'Dør':'Vindu'} i ${esc(T(w).name.toLowerCase())}</h2>${rowN('Bredde (mm)','width')}${rowN('Høyde (mm)','height')}${rowN(isD?'Terskel (mm)':'Brystning (mm)','sill')}
  <div class="row"><label>Fra veggstart (mm)</label><input class="num" type="number" step="10" data-f="edge"></div>
  ${isD?rowS('Dørtype','door.style',opts(DOOR_STYLES,o.door?.style))+'<div class="btns"><button data-a="hand">Bytt hengselside</button><button data-a="swing">Bytt slagretning</button></div>':winForm(o)}
  <div class="btns"><button class="danger" data-a="del">Slett</button></div><p class="muted">«Fra veggstart» er målt til nærmeste karmside. Dra ${isD?'døren':'vinduet'} for å flytte det, også til en annen vegg.</p>`;
 bindForm(P,{...o,edge:Math.round(o.offset-o.width/2)},(path,v)=>run('updateOpening',path==='edge'?{id:o.id,offset:v+o.width/2}:{id:o.id,...argsFor(path,v)}));
 bindPreset(P,win=>run('updateOpening',{id:o.id,win}));
 P.querySelector('[data-a=hand]')?.addEventListener('click',()=>run('updateOpening',{id:o.id,hand:o.hand==='L'?'R':'L'}));
 P.querySelector('[data-a=swing]')?.addEventListener('click',()=>run('updateOpening',{id:o.id,swing:-o.swing}));
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:o.id})}
function panelDim(P,m){const g=m.kind==='lin'?linGeom(m):angGeom(m);
 P.innerHTML=`<h2>${m.kind==='lin'?'Lengdemål':'Vinkelmål'}</h2><div class="row"><label>${m.kind==='lin'?'Mål (mm)':'Vinkel (°)'}</label><input class="num" id="dimVal" type="number" step="${m.kind==='lin'?10:0.5}" value="${m.kind==='lin'?Math.round(g.val):Math.round(g.val*10)/10}"></div>
  <p class="muted">Skriv ny verdi og trykk Enter. Modellen flyttes etter målet.</p>`+
  (m.kind==='lin'?`${rowN('Avstand (mm)','off',50)}${rowS('Retning','mode','<option value="a">Langs punktene</option><option value="h">Horisontal</option><option value="v">Vertikal</option>')}`:rowN('Radius (mm)','r',50))+`<div class="btns"><button class="danger" data-a="del">Slett</button></div>`;
 bindForm(P,m,(path,v)=>run('updateDim',{id:m.id,[path]:v}));
 const dv=$('#dimVal');dv.onchange=()=>{try{run('setDimValue',{id:m.id,value:+String(dv.value).replace(',','.')})}catch(e){}dv.blur();renderProps()};
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:m.id})}
function panelRoof(P,r){const F=roofFrame(r);
 P.innerHTML=`<h2>Tak</h2>${roofForm(r,F,false)}
  <div class="row"><label>Raftehøyde (mm)</label><input class="num" type="number" step="10" data-f="eaveH"></div>
  <div class="lay"><input type="checkbox" id="rAuto"${r.autoH!==false?' checked':''}><label for="rAuto">Raftehøyde følger veggene</label></div>
  ${roofStats(r)}
  <div class="btns"><button data-a="turn">Drei mønet 90°</button><button class="danger" data-a="del">Slett</button></div>
  <p class="muted">Taket følger ytterveggene: flytter du en vegg, endres taket. Gavltrekantene lages automatisk.</p>`;
 bindForm(P,{...r,eaveH:Math.round(F.H)},(path,v)=>run('updateRoof',{id:r.id,...argsFor(path,v)}));
 $('#rAuto').onchange=e=>run('updateRoof',{id:r.id,autoH:e.target.checked});
 P.querySelector('[data-a=turn]').onclick=()=>run('updateRoof',{id:r.id,turn:true});
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:r.id})}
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
  <p class="muted">Rommet følger veggene. ${M.site.autoRooms!==false?'Det lages på nytt automatisk så lenge veggene lukker området.':''}</p>
  <div class="btns"><button class="danger" data-a="del">Slett</button></div>`;
 bindForm(P,r,(path,v)=>run('updateRoom',{id:r.id,[path]:v}));P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:r.id})}
function panelText(P,t){P.innerHTML=`<h2>Tekst</h2><div class="row"><label>Tekst</label><input data-f="s"></div>${rowN('Høyde (mm)','h')}${rowN('Vinkel (°)','ang',1)}
  <div class="btns"><button class="danger" data-a="del">Slett</button></div>`;
 bindForm(P,t,(path,v)=>run('updateText',{id:t.id,[path]:v}));P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:t.id})}
function panelMulti(P){const els=SEL.map(findEl).filter(Boolean),cnt={};els.forEach(f=>{const k=f.k==='open'?(f.e.kind==='door'?'dør':'vindu'):KNAME[f.k];cnt[k]=(cnt[k]||0)+1});
 const walls=els.filter(f=>f.k==='wall').map(f=>f.e),wins=els.filter(f=>f.k==='open'&&f.e.kind==='window').map(f=>f.e);
 P.innerHTML=`<h2>${els.length} objekter valgt</h2><table><tbody>${Object.entries(cnt).map(([k,n])=>`<tr><td>${esc(k[0].toUpperCase()+k.slice(1))}</td><td class="num">${n}</td></tr>`).join('')}</tbody></table>
  ${walls.length?`<h3>Endre ${walls.length} vegger</h3>${rowS('Type','type','<option value="">Uendret</option>'+typeOpts(''))}${rowN('Høyde (mm)','height')}${rowN('Underkant (mm)','base')}`:''}
  ${wins.length?`<h3>Endre ${wins.length} vinduer</h3><div class="row"><label>Vindustype</label><select data-a="preset"><option value="">Velg …</option>${WIN_PRESETS.map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('')}</select></div>${rowN('Bredde (mm)','width')}${rowN('Høyde (mm)','wh')}${rowN('Brystning (mm)','sill')}`:''}
  <div class="btns"><button data-a="mv">Flytt (M)</button><button data-a="rot">Roter (Q)</button><button class="danger" data-a="del">Slett alle</button></div>`;
 bindForm(P,{},(path,v)=>{if(path==='type'&&!v)return;if(['type','height','base'].includes(path)&&walls.length)return runBatch(walls.map(w=>['updateWall',{id:w.id,[path]:v}]));
  const k=path==='wh'?'height':path;runBatch(wins.map(o=>['updateOpening',{id:o.id,[k]:v}]))});
 bindPreset(P,win=>runBatch(wins.map(o=>['updateOpening',{id:o.id,win}])));
 P.querySelector('[data-a=mv]').onclick=()=>setTool('move');P.querySelector('[data-a=rot]').onclick=()=>setTool('rotate');
 P.querySelector('[data-a=del]').onclick=()=>run('delete',{ids:[...SEL]})}
function panelModel(P){const sums={};M.walls.forEach(w=>{sums[w.type]=(sums[w.type]||0)+wlen(w)});
 const nd=M.openings.filter(o=>o.kind==='door').length,nw=M.openings.length-nd;
 // (tallene under gjelder hele bygget, alle etasjer)
 P.innerHTML=`<h2>Prosjekt</h2><div class="row"><label>Navn</label><input data-f="name"></div>
 <table><tbody>${Object.entries(sums).map(([k,v])=>`<tr><td>${esc(T({type:k}).name)}</td><td class="num">${dec(v/1000,2)} m</td></tr>`).join('')||'<tr><td class="muted">Ingen vegger ennå</td></tr>'}
 <tr><td>Rom / sum nettoareal</td><td class="num">${M.rooms.length} / ${dec(M.rooms.reduce((s,r)=>s+(roomRegion(r)?.area||0),0)/1e6,1)} m²</td></tr><tr><td>Dører / vinduer</td><td class="num">${nd} / ${nw}</td></tr><tr><td>Tak / stolper og piper</td><td class="num">${M.roofs.length} / ${M.posts.length}</td></tr></tbody></table>
 <h3>Etasjer</h3>
 <table><tbody>${[...M.levels].reverse().map(l=>`<tr${l.id===curLvl?' style="font-weight:650"':''}><td><input style="width:100%;min-height:28px" data-ln="${esc(l.id)}" value="${esc(l.name)}" aria-label="Navn på etasjen"></td><td class="num"><input class="num" style="width:76px;min-height:28px" data-lz="${esc(l.id)}" type="number" step="10" value="${l.z}" aria-label="Gulvhøyde"> mm</td><td class="num">${l.id===curLvl?'vises':`<button style="min-height:28px;padding:2px 8px" data-lgo="${esc(l.id)}">Vis</button>`}</td></tr>`).join('')}</tbody></table>
 <div class="btns"><button data-a="newlvl">Ny etasje over</button>${M.levels.length>1?`<button class="danger" data-a="dellvl">Slett ${esc(LVL(curLvl).name)}</button>`:''}</div>
 <p class="muted">Høyden er gulvet i etasjen over gulvet i 1. etasje. Ny etasje legges over den øverste, med etasjeskiller (bjelkelag 250 mm) og en kopi av ytterveggene under. Bytt etasje i lista øverst, eller med PgUp og PgDn.</p>
 <h3>Veggtyper</h3>
 <table><tbody>${Object.entries(M.types).map(([k,t])=>`<tr><td><span class="chip" style="background:${esc(t.c)}"></span>${esc(t.name)}</td><td class="num"><input class="num" style="width:76px;min-height:28px" data-ty="${esc(k)}" type="number" step="1" value="${t.t}"> mm</td></tr>
  <tr><td colspan="2" style="padding-bottom:8px"><select style="min-height:28px;padding:2px 6px" data-tc="${esc(k)}" aria-label="Kledning for ${esc(t.name)}">${opts(CLAD,t.clad||'ingen')}</select>${CLAD[t.clad]?.w?` <input class="num" style="width:66px;min-height:28px" data-tw="${esc(k)}" type="number" step="10" value="${t.cladW||CLAD[t.clad].w}" aria-label="Bordbredde"> mm ${t.clad==='laft'?'stokk':t.clad==='plater'?'plate':'bord'}`:''}</td></tr>`).join('')}</tbody></table>
 <p class="muted">Kledningen vises som mønster på fasadene og i tegningsarket. Den kan overstyres på hver vegg.</p>
 <h3>Tomt</h3>${rowN('Terreng (mm)','ground',10)}
 <p class="muted">Terreng er høyden på bakken i forhold til gulvet, og vises som bakkelinje på fasadene.</p>`;
 bindForm(P,{name:M.name,ground:M.site.ground},(path,v)=>path==='name'?run('setName',{name:v}):run('setSite',{ground:v}));
 P.querySelectorAll('[data-ty]').forEach(i=>i.onchange=()=>run('setType',{key:i.dataset.ty,t:+i.value}));
 P.querySelectorAll('[data-tc]').forEach(i=>i.onchange=()=>{i.blur();run('setType',{key:i.dataset.tc,clad:i.value})});
 P.querySelectorAll('[data-tw]').forEach(i=>i.onchange=()=>{try{run('setType',{key:i.dataset.tw,cladW:+i.value})}catch(e){}});
 P.querySelectorAll('[data-ln]').forEach(i=>i.onchange=()=>run('updateLevel',{id:i.dataset.ln,name:i.value}));
 P.querySelectorAll('[data-lz]').forEach(i=>i.onchange=()=>{try{run('updateLevel',{id:i.dataset.lz,z:+i.value})}catch(e){}});
 P.querySelectorAll('[data-lgo]').forEach(b=>b.onclick=()=>{b.blur();setLevel(b.dataset.lgo)});
 P.querySelector('[data-a=newlvl]').onclick=e=>{e.currentTarget.blur();const id=run('addLevel',{});setLevel(id);toast('Ny etasje med etasjeskiller og ytterveggene fra etasjen under')};
 P.querySelector('[data-a=dellvl]')?.addEventListener('click',e=>{e.currentTarget.blur();const l=LVL(curLvl);if(confirm(`Slette ${l.name} med alt som er tegnet i den? Angre (Ctrl+Z) henter den tilbake.`))run('deleteLevel',{id:l.id})})}
// Bytt etasje som vises og tegnes i
function setLevel(id){if(!M.levels.some(l=>l.id===id))return;curLvl=id;SEL=SEL.filter(x=>{const f=findEl(x);return f&&(f.k==='annot'||onLvl(f.e))});if(tool!=='select')setTool(tool);changed(false);if(typeof fit==='function')draw()}
function renderLevels(){const s=$('#lvlSel');if(!s)return;if(!M.levels.some(l=>l.id===curLvl))curLvl=L0();
 s.innerHTML=[...M.levels].reverse().map(l=>`<option value="${esc(l.id)}"${l.id===curLvl?' selected':''}>${esc(l.name)}</option>`).join('')+'<option value="__ny">+ Ny etasje over</option>';s.hidden=false}
$('#lvlSel').onchange=e=>{const v=e.target.value;e.target.blur();if(v==='__ny'){const id=run('addLevel',{});setLevel(id);toast('Ny etasje med etasjeskiller og ytterveggene fra etasjen under');return}setLevel(v)};
// Dekke: verktøy og valgt dekke
function slabFields(s){return`${rowS('Type','kind',opts(SLAB_KINDS,s.kind))}${rowN('Tykkelse (mm)','thick')}${rowN('Overkant fra gulvet (mm)','top')}
 ${rowS('Kant',  'edge',(s.edge==='auto'?'<option value="auto">Automatisk (mellom veggene i 1. etasje, under veggene ellers)</option>':'')+'<option value="inner">Mellom veggene (innside)</option><option value="outer">Under veggene (utside)</option>')}
 ${s.kind==='bjelkelag'?`${rowN('Bjelkehøyde (mm)','jh')}${rowN('Bjelkebredde (mm)','jb')}${rowN('Senteravstand c/c (mm)','cc',50)}<div class="row"><label>Bjelkeretning (°)</label><input class="num" data-f="dir" placeholder="auto"></div>${rowN('Gulvplate (mm)','floor')}`:''}`}
function slabList(){const L=here('slabs');return L.length?`<h3>Dekker i ${esc(LVL(curLvl).name)}</h3><table><tbody>${L.map(s=>`<tr data-sl="${esc(s.id)}" style="cursor:pointer${selHas(s.id)?';color:var(--red);font-weight:650':''}"><td>${esc(SLAB_KINDS[s.kind])}</td><td class="num">${s.thick} mm${s.kind==='bjelkelag'?`, ${s.jb}×${s.jh} c/c ${s.cc}`:''}</td></tr>`).join('')}</tbody></table>`:''}
function panelSlab(P,s){const sol=slabSolids(s)[0];
 P.innerHTML=`<h2>${esc(SLAB_KINDS[s.kind])}</h2>${slabFields(s)}
  <table><tbody><tr><td>Overkant / underkant</td><td class="num">${sol?fmt(sol.z1)+' / '+fmt(sol.z0):'–'} mm</td></tr>${s.kind==='bjelkelag'?`<tr><td>Antall bjelker</td><td class="num">${joistLines(s).length}</td></tr>`:''}<tr><td>Plassering</td><td class="num">${isFree(s)?'Frihånd':'Følger '+s.walls.length+' vegger'}</td></tr></tbody></table>
  <div class="btns"><button class="danger" data-a="del">Slett</button></div>
  <p class="muted">Høydene er over gulvet i 1. etasje. Dekket følger veggene. Bjelkeretning tom = over korteste spenn.${tool!=='slab'?' Trykk B for dekkevisningen.':''}</p>`;
 bindForm(P,{...s,dir:s.dir==='auto'?'':s.dir},(path,v)=>{try{run('updateSlab',{id:s.id,[path]:path==='dir'&&v===''?'auto':v})}catch(e){}});P.querySelector('[data-a=del]').onclick=()=>run('delete',{id:s.id})}
