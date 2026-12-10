/* ================= Endringer og autolagring ================= */
const DRAFT_KEY='dnttegn.v2.utkast';let r3=0;
// lagret tilstand: angresteget da tegningen sist ble åpnet eller lagret til fil. unsaved() er true når tegningen har innhold og er endret siden (MCP: ulagret i summary, varsel i dnt_tegn_apne)
let SAVED_MARK=null;const markSaved=()=>{SAVED_MARK={n:hist.length,top:hist[hist.length-1]}};
// egne eller endrede veggtyper teller også (typene lages gjerne før veggene)
const typesEdited=()=>JSON.stringify(M.types)!==JSON.stringify(emptyModel().types);
const unsaved=()=>(['walls','roofs','found','slabs','posts','texts','furn','stairs','dims','annots','slabOpenings','roomSplits','drawings','draw2d'].some(k=>(M[k]||[]).length)||typesEdited())&&!(SAVED_MARK&&SAVED_MARK.n===hist.length&&SAVED_MARK.top===hist[hist.length-1]);
function changed(dragging){D2VER++;const nd=DWG(curDwg)?curDwg:M.drawings[0]?.id||null;if(nd!==curDwg){curDwg=nd;if(mainView==='d2'){SEL=[];d2ViewLoad()}}pruneSel();if(!hasType(TS.wall.type))TS.wall.type=WT_PREV&&WT_PREV.key===TS.wall.type&&hasType(WT_PREV.prev)?WT_PREV.prev:Object.keys(M.types).find(k=>M.types[k].ext)||Object.keys(M.types)[0];renderLevels();draw();if(!dragging||!$('#props').contains(document.activeElement))renderProps();
 // 3D bygges ikke mens strekene i 2D-tegningen dras eller flyttes (de er ikke i 3D)
 if(!r3&&!(dragging&&mainView==='d2'))r3=requestAnimationFrame(()=>{r3=0;build3D()});if(sheetOn)renderSheetsSoon();$('#fname').textContent=M.name+(fileHandle?' · '+fileHandle.name:'');
 $('#bUndo').disabled=!hist.length;$('#bRedo').disabled=!fut.length;
 clearTimeout(changed.t);changed.t=setTimeout(saveDraft,400)}
// utkastet i nettleseren. MCP-serveren lagrer det med en gang etter hver endring (DNTTegn.saveDraft), så det ikke går tapt når serveren lukkes like etter.
// Er lagringen i nettleseren full (store 2D-tegninger), sier programmet fra én gang per økt.
function saveDraft(){clearTimeout(changed.t);try{localStorage.setItem(DRAFT_KEY,JSON.stringify(M))}catch(e){if(!saveDraft.full){saveDraft.full=1;toast('Tegningen er for stor til utkastet i nettleseren. Lagre den som fil (Ctrl+S).',8000)}}}

/* ================= DXF-import (underlag) ================= */
function parseDXF(text){const L=text.split(/\r?\n/),P=[];for(let i=0;i+1<L.length;i+=2)P.push([parseInt(L[i]),L[i+1].replace(/\s+$/,''),L[i+1].replace(/\r$/,'')]);
 let i=0,sec=null,cb=null,ins=0;const blocks={},ents=[],layers=[];
 // seq: gruppekodene i rekkefølge (bulge per punkt i LWPOLYLINE, tekstbitene i MTEXT)
 const read=()=>{const type=P[i][1].trim();i++;const g={},seq=[];while(i<P.length&&P[i][0]!==0){(g[P[i][0]]||(g[P[i][0]]=[])).push(P[i][1]);seq.push([P[i][0],P[i][2]]);i++}return{type,g,seq}};
 while(i<P.length){const[c,v0]=P[i],v=v0.trim();
  if(c===0&&v==='SECTION'){sec=(P[i+1]||[0,''])[1].trim();i+=2;continue}if(c===0&&v==='ENDSEC'){sec=null;i++;continue}
  if(sec==='HEADER'&&c===9&&v==='$INSUNITS'){ins=parseInt(P[i+1][1]);i+=2;continue}
  if(sec==='TABLES'&&c===0&&v==='LAYER'){layers.push(read());continue}
  if(c===0&&(sec==='ENTITIES'||sec==='BLOCKS')){
   if(v==='BLOCK'){const e=read();cb={name:(e.g[2]||[''])[0].trim(),base:{x:+(e.g[10]||[0])[0],y:+(e.g[20]||[0])[0]},ents:[]};blocks[cb.name]=cb;continue}
   if(v==='ENDBLK'){read();cb=null;continue}
   const e=read();if(e.type==='POLYLINE'){e.verts=[];while(i<P.length&&P[i][0]===0&&P[i][1].trim()==='VERTEX'){const vx=read();e.verts.push({x:+(vx.g[10]||[0])[0],y:+(vx.g[20]||[0])[0],bu:+(vx.g[42]||[0])[0]||0,vf:+(vx.g[70]||[0])[0]||0})}if(i<P.length&&P[i][1].trim()==='SEQEND')read()}
   (cb?cb.ents:ents).push(e);continue}
  i++}
 return{blocks,ents,ins,layers}}
function flatten(D,k){const layers={},texts=[],pts=[];const lay=n=>layers[n]||(layers[n]={segs:[],on:true});
 const seg=(a,b,l,snapIt)=>{lay(l).segs.push(a.x,a.y,b.x,b.y);if(snapIt)pts.push(a.x,a.y,b.x,b.y)};
 const walk=(list,TF,lo,depth)=>{for(const e of list){const g=e.g,n=(c,j=0)=>+((g[c]||[])[j]??0);let l=((g[8]||['0'])[0]).trim();if(l==='0'&&lo)l=lo;
  switch(e.type){
   case'LINE':seg(TF(n(10),n(20)),TF(n(11),n(21)),l,true);break;
   case'LWPOLYLINE':case'POLYLINE':{const ps=e.type==='POLYLINE'?e.verts.map(p=>TF(p.x,p.y)):(g[10]||[]).map((x,j)=>TF(+x,+(g[20]||[])[j]));
    for(let j=0;j+1<ps.length;j++)seg(ps[j],ps[j+1],l,true);if((n(70)&1)&&ps.length>2)seg(ps[ps.length-1],ps[0],l,true);break}
   case'CIRCLE':case'ARC':{const cx=n(10),cy=n(20),r=n(40);let a0=e.type==='ARC'?n(50):0,a1=e.type==='ARC'?n(51):360;if(a1<=a0)a1+=360;
    const N=Math.max(6,Math.ceil((a1-a0)/10));let prev=null;for(let j=0;j<=N;j++){const a=(a0+(a1-a0)*j/N)*D2R,p=TF(cx+r*Math.cos(a),cy+r*Math.sin(a));if(prev)seg(prev,p,l,false);prev=p}
    if(e.type==='ARC'){const s=TF(cx+r*Math.cos(a0*D2R),cy+r*Math.sin(a0*D2R)),f=TF(cx+r*Math.cos(a1*D2R),cy+r*Math.sin(a1*D2R));pts.push(s.x,s.y,f.x,f.y)}break}
   case'TEXT':case'MTEXT':{let s=(g[3]||[]).join('')+((g[1]||[''])[0]);s=s.replace(/\\P/g,' ').replace(/\\[A-Za-z][^;]*;/g,'').replace(/[{}]/g,'').trim();if(!s)break;
    const x=n(10),y=n(20),h=n(40)||100,r=n(50)*D2R,p=TF(x,y),q=TF(x+Math.cos(r),y+Math.sin(r)),hh=V.dist(p,TF(x-Math.sin(r)*h,y+Math.cos(r)*h));
    texts.push({p,r:Math.atan2(q.y-p.y,q.x-p.x),h:hh,s,layer:l});lay(l);break}
   case'INSERT':case'DIMENSION':{const b=D.blocks[((g[2]||[''])[0]).trim()];if(!b||depth>8)break;
    if(e.type==='DIMENSION'){walk(b.ents,TF,l,depth+1);break}
    const sx=g[41]?n(41):1,sy=g[42]?n(42):1,ro=n(50)*D2R,px=n(10),py=n(20),co=Math.cos(ro),si=Math.sin(ro);
    walk(b.ents,(x,y)=>{x=(x-b.base.x)*sx;y=(y-b.base.y)*sy;return TF(x*co-y*si+px,x*si+y*co+py)},l,depth+1);break}}}};
 walk(D.ents,(x,y)=>({x:x*k,y:y*k}),null,0);
 for(const L of Object.values(layers)){const p=new Path2D();const s=L.segs;for(let j=0;j<s.length;j+=4){p.moveTo(s[j],s[j+1]);p.lineTo(s[j+2],s[j+3])}L.path=p}
 return{layers,texts,pts:new Float64Array(pts)}}
function guessK(D){if(D.ins===4)return 1;if(D.ins===5)return 10;if(D.ins===6)return 1000;if(D.ins===1)return 25.4;
 const f=flatten(D,1),p=f.pts;let a=1e18,b=-1e18;for(let j=0;j<p.length;j+=2){a=Math.min(a,p[j]);b=Math.max(b,p[j])}return(b-a)<300?1000:1}
function loadDXF(text,name){const D=parseDXF(text);const k=guessK(D);U={D,k,name,alpha:0.85,on:true,raw:text,...flatten(D,k)};renderLayers();changed();planFit();
 const n=Object.values(U.layers).reduce((s,l)=>s+l.segs.length/4,0);toast(`Underlag lastet: ${fmt(n)} linjer i ${Object.keys(U.layers).length} lag`)}
function renderLayers(){const P=$('#layers');if(!U){P.hidden=true;return}P.hidden=false;
 P.innerHTML=`<h2>Underlag: ${esc(U.name)}</h2>
 <div class="row"><label>Enhet i filen</label><select id="uk">${[[1,'mm'],[10,'cm'],[1000,'m'],[25.4,'tommer']].map(([v,t])=>`<option value="${v}"${v==U.k?' selected':''}>${t}</option>`).join('')}</select></div>
 <div class="row"><label>Synlighet</label><input id="ua" type="range" min="0.15" max="1" step="0.05" value="${U.alpha}"></div>
 <div class="lay"><input type="checkbox" id="uon"${U.on?' checked':''}> <label for="uon">Vis underlag</label></div>
 <div style="max-height:180px;overflow:auto;margin-top:6px">${Object.keys(U.layers).sort().map(n=>`<div class="lay"><input type="checkbox" data-l="${esc(n)}"${U.layers[n].on?' checked':''}> ${esc(n)} <span class="muted">${fmt(U.layers[n].segs.length/4)}</span></div>`).join('')}</div>
 <div class="btns"><button id="uDel" class="danger">Fjern underlag</button></div>`;
 $('#uk').onchange=e=>{const on={};for(const[n,l]of Object.entries(U.layers))on[n]=l.on;Object.assign(U,flatten(U.D,+e.target.value));U.k=+e.target.value;for(const n in on)if(U.layers[n])U.layers[n].on=on[n];planFit()};
 $('#ua').oninput=e=>{U.alpha=+e.target.value;draw()};$('#uon').onchange=e=>{U.on=e.target.checked;draw()};
 P.querySelectorAll('[data-l]').forEach(c=>c.onchange=()=>{U.layers[c.dataset.l].on=c.checked;draw()});$('#uDel').onclick=()=>{U=null;renderLayers();draw()}}
// underlaget hører til planen: står du i 2D, zoomes planen til alt når du går tilbake til den
function planFit(){if(mainView==='d2')delete D2VIEW._plan;else fit()}
function fit(){if(mainView==='d2'){d2Fit();return}let a={x:1e18,y:1e18},b={x:-1e18,y:-1e18};const add=p=>{a.x=Math.min(a.x,p.x);a.y=Math.min(a.y,p.y);b.x=Math.max(b.x,p.x);b.y=Math.max(b.y,p.y)};
 M.walls.forEach(w=>{add(w.a);add(w.b)});M.roofs.forEach(r=>roofOutline(roofFrame(r)).forEach(add));M.posts.forEach(add);M.texts.forEach(add);M.dims.forEach(d=>{if(d.kind==='lin'){const g=linGeom(d);add(g.e1);add(g.e2)}});
 if(U&&U.on)for(let j=0;j<U.pts.length;j+=2)add({x:U.pts[j],y:U.pts[j+1]});
 if(a.x>b.x){a={x:-5000,y:-5000};b={x:5000,y:5000}}const w=Math.max(1000,b.x-a.x),h=Math.max(1000,b.y-a.y);
 const L=CW>500?90:0,Rr=CW-L-PANEL_R>300?PANEL_R:0;view.s=Math.min((CW-L-Rr)/w,CH/h)*0.85;view.ox=(CW+L-Rr)/2-(a.x+w/2)*view.s;view.oy=CH/2+(a.y+h/2)*view.s;first3=true;build3D();draw()}

/* ================= IFC4-eksport ================= */
function ifcGuid(){const c='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$',b=crypto.getRandomValues(new Uint8Array(16));let n=0n;for(const x of b)n=(n<<8n)|BigInt(x);let s='';for(let i=0;i<22;i++){s=c[Number(n%64n)]+s;n/=64n}return s}
function ifcStr(s){return"'"+String(s).replace(/\\/g,'\\\\').replace(/'/g,"''").replace(/[^\x20-\x7e]/g,ch=>'\\X2\\'+ch.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0')+'\\X0\\')+"'"}
function toIFC(){const L=[];let id=0;const E=s=>{L.push(`#${++id}=${s};`);return'#'+id};const f=n=>{let s=String(Math.round(n*1000)/1000);if(!/[.eE]/.test(s))s+='.';return s};
 const G=()=>`'${ifcGuid()}'`;
 const pt=(x,y,z)=>E(`IFCCARTESIANPOINT((${f(x)},${f(y)}${z==null?'':','+f(z)}))`),dir=(x,y,z)=>E(`IFCDIRECTION((${f(x)},${f(y)},${f(z)}))`);
 const O0=pt(0,0,0),Z=dir(0,0,1),X=dir(1,0,0),A0=E(`IFCAXIS2PLACEMENT3D(${O0},${Z},${X})`);
 const ctxM=E(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${A0},$)`),body=E(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${ctxM},$,.MODEL_VIEW.,$)`);
 const units=E(`IFCUNITASSIGNMENT((${E('IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)')},${E('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)')},${E('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)')},${E('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)')}))`);
 const proj=E(`IFCPROJECT(${G()},$,${ifcStr(M.name)},$,$,$,$,(${ctxM}),${units})`);
 const plSite=E(`IFCLOCALPLACEMENT($,${A0})`),site=E(`IFCSITE(${G()},$,'Tomt',$,$,${plSite},$,$,.ELEMENT.,$,$,$,$,$)`);
 const plBld=E(`IFCLOCALPLACEMENT(${plSite},${A0})`),bld=E(`IFCBUILDING(${G()},$,${ifcStr(M.name)},$,$,${plBld},$,$,.ELEMENT.,$,$,$)`);
 // én IfcBuildingStorey per etasje, plassert i gulvhøyden. Elementene får høyder fra sin etasjes gulv.
 const STO={};for(const l of M.levels){const p=E(`IFCLOCALPLACEMENT(${plBld},${E(`IFCAXIS2PLACEMENT3D(${pt(0,0,l.z)},$,$)`)})`);STO[l.id]={pl:p,z:l.z,st:E(`IFCBUILDINGSTOREY(${G()},$,${ifcStr(l.name)},$,$,${p},$,$,.ELEMENT.,${f(l.z)})`),c:[],sp:[]}}
 const SO=e=>STO[lvlOf(e)]||STO[L0()],S0=STO[L0()];
 E(`IFCRELAGGREGATES(${G()},$,$,$,${proj},(${site}))`);E(`IFCRELAGGREGATES(${G()},$,$,$,${site},(${bld}))`);E(`IFCRELAGGREGATES(${G()},$,$,$,${bld},(${Object.values(STO).map(s=>s.st).join(',')}))`);
 const shape=ex=>E(`IFCPRODUCTDEFINITIONSHAPE($,$,(${E(`IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',(${ex}))`)}))`);
 const extrude=(prof,h)=>E(`IFCEXTRUDEDAREASOLID(${prof},${E(`IFCAXIS2PLACEMENT3D(${O0},$,$)`)},${Z},${f(h)})`);
 const rectProf=(px,py,w,d)=>E(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${E(`IFCAXIS2PLACEMENT2D(${pt(px,py)},$)`)},${f(w)},${f(d)})`);
 const polyProf=P=>{const ps=P.map(([a,b])=>pt(a,b));return E(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${E(`IFCPOLYLINE((${ps.join(',')},${ps[0]}))`)})`)};
 // lukket skall av plane flater (ringer med [x,y,z], første ring er ytterkanten)
 const brep=fs=>{const loop=r=>{const q=r.filter((p,i)=>{const n=r[(i+1)%r.length];return Math.hypot(n[0]-p[0],n[1]-p[1],n[2]-p[2])>0.01});return q.length>=3?E(`IFCPOLYLOOP((${q.map(p=>pt(p[0],p[1],p[2])).join(',')}))`):null};
  const faces=fs.map(f=>{const b=f.rings.map((r,i)=>{const l=loop(r);return l?E(`${i?'IFCFACEBOUND':'IFCFACEOUTERBOUND'}(${l},.T.)`):null});return b[0]?E(`IFCFACE((${b.filter(Boolean).join(',')}))`):null}).filter(Boolean);
  return E(`IFCPRODUCTDEFINITIONSHAPE($,$,(${E(`IFCSHAPEREPRESENTATION(${body},'Body','Brep',(${E(`IFCFACETEDBREP(${E(`IFCCLOSEDSHELL((${faces.join(',')}))`)})`)}))`)}))`)};
 const place=(rel,o,ax,ref)=>E(`IFCLOCALPLACEMENT(${rel},${E(`IFCAXIS2PLACEMENT3D(${o},${ax},${ref})`)})`);
 const pset=(els,name,props)=>{const ps=E(`IFCPROPERTYSET(${G()},$,${ifcStr(name)},$,(${props.map(([k,v])=>E(`IFCPROPERTYSINGLEVALUE(${ifcStr(k)},$,${v},$)`)).join(',')}))`);E(`IFCRELDEFINESBYPROPERTIES(${G()},$,$,$,(${els.join(',')}),${ps})`)};
 const B=v=>`IFCBOOLEAN(${v?'.T.':'.F.'})`,LB=s=>`IFCLABEL(${ifcStr(s)})`,IN=n=>`IFCINTEGER(${Math.round(n)})`;
 const byType={};
 for(const w of M.walls){const Lw=wlen(w);if(Lw<1)continue;const d=wdir(w),t=T(w).t,base=w.base||0,n0=V.perp(d);
  const pl=place(SO(w).pl,pt(w.a.x,w.a.y,base),Z,dir(d.x,d.y,0));
  const loc=wallPoly(w).map(p=>{const v=V.sub(p,w.a);return[V.dot(v,d),V.dot(v,n0)]});
  // hakk der veggen ligger inne under et dekke med kant inner (slabNotches): biter med hver sin høyde i samme form
  // og biter der toppen er lavere under en fløy (wallLows, sprang i veggtoppen). Overlapper de, gjelder den laveste.
  const nt0=[...(slabNotches()[w.id]||[]).map(([a,b,z])=>[a<=0.5?-1e9:a,b>=Lw-0.5?1e9:b,z-lvlZ(w)-base]),...wallLows(w).map(([a,b,z])=>[a,b,z-lvlZ(w)-base])].filter(x=>x[2]>1);
  const nt=[],nx=[...new Set(nt0.flatMap(([a,b])=>[a,b]))].sort((a,b)=>a-b);let body=null;
  for(let i=0;i+1<nx.length;i++){const a=nx[i],b=nx[i+1],c=nt0.filter(x=>x[0]<=a+1e-6&&x[1]>=b-1e-6);if(c.length)nt.push([a,b,Math.min(...c.map(x=>x[2]))])}
  if(nt.length){const cut=(P,s,keep)=>{const r=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],ip=keep(p[0]),iq=keep(q[0]);if(ip)r.push(p);if(ip!==iq){const k=(s-p[0])/(q[0]-p[0]);r.push([s,p[1]+(q[1]-p[1])*k])}}return r};
   const strip=(a,b)=>cut(cut(loc,a,x=>x>=a),b,x=>x<=b),xs=[-1e9,...nt.flatMap(([a,b])=>[a,b]),1e9],items=[];
   for(let i=0;i+1<xs.length;i++){const a=xs[i],b=xs[i+1],n=nt.find(x=>x[0]===a&&x[1]===b),h=n?n[2]:w.height-base,P=strip(a,b);if(b-a>0.5&&P.length>=3&&h>1)items.push(extrude(polyProf(P),h))}
   body=items.join(',')}
  const wall=E(`IFCWALL(${G()},$,${ifcStr(T(w).name)},$,${ifcStr(T(w).name)},${pl},${shape(body||extrude(polyProf(loc),w.height-base))},${ifcStr(w.id)},.STANDARD.)`);SO(w).c.push(wall);(byType[w.type]||(byType[w.type]=[])).push(wall);
  pset([wall],'Pset_WallCommon',[['IsExternal',B(T(w).ext)],['Reference',`IFCIDENTIFIER(${ifcStr(T(w).name)})`]]);
  for(const o of M.openings.filter(o=>o.wall===w.id)){const opl=place(pl,pt(o.offset,0,o.sill-base),Z,X);
   const op=E(`IFCOPENINGELEMENT(${G()},$,${ifcStr(isGap(o)?DOOR_STYLES.aapning:'Åpning')},$,$,${opl},${shape(extrude(rectProf(0,0,o.width,t+20),o.height))},$,.OPENING.)`);
   E(`IFCRELVOIDSELEMENT(${G()},$,$,$,${wall},${op})`);
   // åpning uten dør: bare hullet (IfcOpeningElement), ingen IfcDoor som fyller det
   if(isGap(o))continue;const fpl=E(`IFCLOCALPLACEMENT(${opl},${A0})`);let el;
   if(o.kind==='door'){el=E(`IFCDOOR(${G()},$,${ifcStr(DOOR_STYLES[o.door?.style]||'Dør')},$,$,${fpl},${shape(extrude(rectProf(0,0,o.width,60),o.height))},$,${f(o.height)},${f(o.width)},.DOOR.,${o.hand==='R'?'.SINGLE_SWING_RIGHT.':'.SINGLE_SWING_LEFT.'},$)`);
    pset([el],'Pset_DoorCommon',[['IsExternal',B(T(w).ext)],['Reference',`IFCIDENTIFIER(${ifcStr(DOOR_STYLES[o.door?.style]||'Dør')})`]])}
   else{const wn=o.win||WIN_DEF,n=Math.round(wn.sashes||1),part=n===1?'.SINGLE_PANEL.':n===2?'.DOUBLE_PANEL_VERTICAL.':n===3?'.TRIPLE_PANEL_VERTICAL.':'.USERDEFINED.';
    el=E(`IFCWINDOW(${G()},$,${ifcStr(WIN_OPS[wn.op]+' vindu')},$,$,${fpl},${shape(extrude(rectProf(0,0,o.width,60),o.height))},$,${f(o.height)},${f(o.width)},.WINDOW.,${part},${n>3?ifcStr(n+' fag'):'$'})`);
    pset([el],'Pset_WindowCommon',[['IsExternal',B(T(w).ext)],['Reference',`IFCIDENTIFIER(${ifcStr(WIN_OPS[wn.op])})`]]);
    pset([el],'DNT_Vindu',[['Hengsling',LB(WIN_OPS[wn.op]+(wn.op==='side'&&n===1?(o.hand==='R'?', høyre':', venstre'):''))],['AntallFag',IN(n)],['SprosserLoddrett',IN(wn.mx||0)],['SprosserVannrett',IN(wn.my||0)],['Ramme',`IFCPOSITIVELENGTHMEASURE(${f(wn.frame||60)})`]])}
   E(`IFCRELFILLSELEMENT(${G()},$,$,$,${op},${el})`);SO(w).c.push(el)}}
 // taket regnes i høyde over 1. etasje: plasseres i sin etasje med etasjehøyden trukket fra
 for(const r of M.roofs){const F=roofFrame(r),S=roofSection(r,F),ax=dir(F.u.x,F.u.y,0),rf=dir(F.v.x,F.v.y,0),P0=P2(F,-F.g1,0),RS=SO(r),rz=-RS.z,cg=roofCutOf(r);
  // en fløy som er skåret mot andre fløyer, får flatene som IfcFacetedBrep (samme flater som i 3D). Ellers ekstrudering som før.
  const rpl=cg?place(RS.pl,pt(0,0,rz),Z,X):place(RS.pl,pt(P0.x,P0.y,rz),ax,rf),rsh=cg?brep(roofFaces3(cg)):shape(extrude(polyProf(S.sec),F.L+F.g1+F.g2));
  const hip=F.va||F.vb,roof=E(`IFCROOF(${G()},$,${ifcStr(ROOF_KINDS[r.kind]+(r.kind==='flat'?'':' '+r.pitch+'°')+(hip?' med valm':''))},$,$,${rpl},${rsh},$,${hip?'.HIP_ROOF.':r.kind==='gable'?'.GABLE_ROOF.':r.kind==='shed'?'.SHED_ROOF.':'.FLAT_ROOF.'})`);RS.c.push(roof);
  pset([roof],'Pset_RoofCommon',[['IsExternal',B(true)],['Reference',`IFCIDENTIFIER(${ifcStr(ROOF_MATS[r.mat]?.name||'Tak')})`]]);
  const gables=[];
  if(S.gable)for(const end of[false,true]){if(cg&&!gableEnds(r,F)[end?1:0])continue;const tw=roofWallT(r,F,end?'end':'start'),Pg=P2(F,end?F.L-tw:0,0);gables.push(E(`IFCWALL(${G()},$,'Gavltrekant',$,$,${place(RS.pl,pt(Pg.x,Pg.y,rz),ax,rf)},${shape(extrude(polyProf(S.gable),tw))},$,.STANDARD.)`))}
  if(S.high){const tw=roofWallT(r,F,'high'),Ph=P2(F,0,F.W);gables.push(E(`IFCWALL(${G()},$,'Overvegg pulttak',$,$,${place(RS.pl,pt(Ph.x,Ph.y,rz),dir(-F.v.x,-F.v.y,0),dir(F.u.x,F.u.y,0))},${shape(extrude(polyProf(S.high),tw))},$,.STANDARD.)`))}
  if(gables.length){RS.c.push(...gables);pset(gables,'Pset_WallCommon',[['IsExternal',B(true)]])}}
 for(const p of M.posts){const h=p.z1-p.z0;if(h<1)continue;const a=p.ang*D2R,pl=place(SO(p).pl,pt(p.x,p.y,p.z0),Z,dir(Math.cos(a),Math.sin(a),0));
  if(p.kind==='pipe'){const prof=p.sq?rectProf(0,0,p.dia,p.dia):E(`IFCCIRCLEPROFILEDEF(.AREA.,$,${E(`IFCAXIS2PLACEMENT2D(${pt(0,0)},$)`)},${f(p.dia/2)})`);
   SO(p).c.push(E(`IFCBUILDINGELEMENTPROXY(${G()},$,'Pipe',$,'Pipe',${pl},${shape(extrude(prof,h))},$,$)`))}
  else{const prof=p.round?E(`IFCCIRCLEPROFILEDEF(.AREA.,$,${E(`IFCAXIS2PLACEMENT2D(${pt(0,0)},$)`)},${f(p.w/2)})`):rectProf(0,0,p.w,p.d);SO(p).c.push(E(`IFCCOLUMN(${G()},$,${p.round?"'Rund stolpe'":"'Stolpe'"},$,$,${pl},${shape(extrude(prof,h))},$,.COLUMN.)`))}}
 // møbler: boksen (bibliotekets) eller omrisset (eget møbel), fra høyden over gulvet (z). Navnet er det egne navnet, ellers typenavnet.
 for(const fu of M.furn){const L=FURN[fu.type];if(!L)continue;const a=fu.ang*D2R,pl=place(SO(fu).pl,pt(fu.x,fu.y,+fu.z||0),Z,dir(Math.cos(a),Math.sin(a),0)),[cls,pre]=L.ifc;
  const shp=shape(extrude(fu.type==='egen'&&furnShapeOf(fu)!=='rect'?polyProf(furnLocal(fu)):rectProf(0,0,fu.w,fu.d),fu.h)),nm=ifcStr(furnName(fu));
  SO(fu).c.push(E(`${cls.toUpperCase()}(${G()},$,${nm},$,${pre==='USERDEFINED'?nm:'$'},${pl},${shp},$,.${pre}.)`))}
 // fundament: ringmur og stripemur som IfcFooting (STRIP_FOOTING), såle som IfcSlab (BASESLAB), peler som IfcPile
 const polyline=r=>{const ps=r.map(p=>pt(p.x,p.y));return E(`IFCPOLYLINE((${ps.join(',')},${ps[0]}))`)};
 for(const f of M.found)for(const s of foundSolids(f)){const prof=s.holes.length?E(`IFCARBITRARYPROFILEDEFWITHVOIDS(.AREA.,$,${polyline(s.outer)},(${s.holes.map(polyline).join(',')}))`):E(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${polyline(s.outer)})`);
  const pl=place(S0.pl,pt(0,0,s.z0-S0.z),Z,X),shp=shape(extrude(prof,s.z1-s.z0)),nm=ifcStr(FOUND_KINDS[f.kind]);
  S0.c.push(f.kind==='slab'?E(`IFCSLAB(${G()},$,${nm},$,$,${pl},${shp},$,.BASESLAB.)`):f.kind==='piles'?E(`IFCPILE(${G()},$,'Pel',$,$,${pl},${shp},$,.NOTDEFINED.,$)`):E(`IFCFOOTING(${G()},$,${nm},$,$,${pl},${shp},$,.STRIP_FOOTING.)`))}
 // dekker: IfcSlab FLOOR i sin etasje, overkant fra etasjens gulv
 for(const s of M.slabs){const SS=STO[s.lvl]||S0;for(const o of slabSolids(s)){const pl=place(SS.pl,pt(0,0,o.z0-SS.z),Z,X),shp=shape(extrude(E(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${polyline(o.outer)})`),o.z1-o.z0));
  const nm=s.kind==='bjelkelag'?`Bjelkelag ${s.jb}x${s.jh} c/c ${s.cc}`:SLAB_KINDS[s.kind],el=E(`IFCSLAB(${G()},$,${ifcStr(nm)},$,$,${pl},${shp},$,.FLOOR.)`);SS.c.push(el);
  pset([el],'Pset_SlabCommon',[['IsExternal',B(false)],['Reference',`IFCIDENTIFIER(${ifcStr(SLAB_KINDS[s.kind])})`]]);
  // utsparingene inne i dekket: IfcOpeningElement (litt tykkere enn dekket) med IfcRelVoidsElement. Utsparinger over kanten er alt trukket fra omrisset.
  for(const h of o.holes){const c={x:h.reduce((a,p)=>a+p.x,0)/h.length,y:h.reduce((a,p)=>a+p.y,0)/h.length},op=M.slabOpenings.find(x=>lvlOf(x)===s.lvl&&(()=>{const r=openingRing(x);return r&&h.some(p=>inPoly(p,r)||r.some(q=>V.dist(p,q)<1))||r&&inPoly(c,r)})()),pu=SOPEN_PURPOSE[op?.purpose]||'Utsparing';
   const oe=E(`IFCOPENINGELEMENT(${G()},$,${ifcStr(pu)},$,$,${place(pl,pt(0,0,-10),Z,X)},${shape(extrude(E(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${polyline(ccw(h))})`),o.z1-o.z0+20))},${op?ifcStr(op.id):'$'},.OPENING.)`);
   E(`IFCRELVOIDSELEMENT(${G()},$,$,$,${el},${oe})`);pset([oe],'Pset_OpeningElementCommon',[['Purpose',LB(pu)]])}}}
 // trapper: IfcStair (samler, uten egen geometri) med delene: IfcStairFlight per løp (sideprofilen trukket ut over bredden), repos og plattform
 // som IfcSlab .LANDING., og i en åpen trapp (bratt trapp, stige) vangene som IfcMember .STRINGER. og trinnene samlet i ett IfcStairFlight.
 // Stige har ingen egen type i IFC4 (USERDEFINED med ObjectType Stige). Kontrollen mot TEK17 i DNT_Trapp.
 const ST_PRE={straight:'STRAIGHT_RUN_STAIR',bratt:'STRAIGHT_RUN_STAIR',ute:'STRAIGHT_RUN_STAIR',L:'QUARTER_TURN_STAIR',U:'HALF_TURN_STAIR',stige:'USERDEFINED'};
 for(const st of M.stairs){const S=stairParts(st);if(!S)continue;const g=S.g,SS=SO(st),stp=place(SS.pl,pt(g.O.x,g.O.y,g.z0),Z,dir(g.d.x,g.d.y,0)),nm=STAIR_KINDS[g.kind]||'Trapp';
  const stair=E(`IFCSTAIR(${G()},$,${ifcStr(nm)},$,${g.kind==='stige'?ifcStr('Stige'):'$'},${stp},$,${ifcStr(st.id)},.${ST_PRE[g.kind]||'NOTDEFINED'}.)`);SS.c.push(stair);
  // delens plassering i trappens ramme: origo på venstre kant ved starten, lokal X langs delen, lokal Z (Axis) mot høyre, lokal Y opp
  const loc=q=>{const p=V.sub(V.add(q.o,V.mul(q.nn,q.u1)),g.O),dl={x:V.dot(q.d,g.d),y:V.dot(q.d,g.nn)};return place(stp,pt(V.dot(p,g.d),V.dot(p,g.nn),q.z-g.footZ),dir(dl.y,-dl.x,0),dir(dl.x,dl.y,0))};
  const body=q=>extrude(polyProf(q.prof),q.u1-q.u0),len=v=>`IFCPOSITIVELENGTHMEASURE(${f(v)})`,cnt=n=>`IFCCOUNTMEASURE(${f(n)})`,av=stairAvvik(st),kids=[],fls=[];
  const fcom=(n)=>[['NumberOfRiser',cnt(n)],['NumberOfTreads',cnt(n-1)],['RiserHeight',len(g.R)],['TreadLength',len(g.G)],...(g.headroom!=null&&g.headroom>0?[['Headroom',len(g.headroom)]]:[])];
  for(const q of S.parts.filter(q=>q.kind==='flight')){const fr=g.F[q.fi],fl=E(`IFCSTAIRFLIGHT(${G()},$,${ifcStr(g.F.length>1?'Trappeløp '+(q.fi+1):'Trappeløp')},$,$,${loc(q)},${shape(body(q))},$,${fr.n},${fr.n-1},${f(g.R)},${f(g.G)},.STRAIGHT.)`);kids.push(fl);fls.push([fl,fr.n])}
  const tr=S.parts.filter(q=>q.kind==='tread');
  if(tr.length){const fl=E(`IFCSTAIRFLIGHT(${G()},$,${ifcStr(g.kind==='stige'?'Trinn i stigen':'Trinn')},$,$,${loc(tr[0])},${shape(tr.map(body).join(','))},$,${g.n},${g.n-1},${f(g.R)},${f(g.G)},.STRAIGHT.)`);kids.push(fl);fls.push([fl,g.n])}
  for(const q of S.parts.filter(q=>q.kind==='stringer'))kids.push(E(`IFCMEMBER(${G()},$,'Vange',$,$,${loc(q)},${shape(body(q))},$,.STRINGER.)`));
  for(const q of S.parts.filter(q=>q.kind==='landing'||q.kind==='platform'))kids.push(E(`IFCSLAB(${G()},$,${ifcStr(q.kind==='platform'?'Plattform':'Repos')},$,$,${loc(q)},${shape(body(q))},$,.LANDING.)`));
  E(`IFCRELAGGREGATES(${G()},$,$,$,${stair},(${kids.join(',')}))`);
  const nt=g.F.reduce((a,x)=>a+x.n-1,0);
  pset([stair],'Pset_StairCommon',[['NumberOfRiser',cnt(g.n)],['NumberOfTreads',cnt(nt)],['RiserHeight',len(g.R)],['TreadLength',len(g.G)],...(+st.nose>0?[['NosingLength',len(+st.nose)]]:[]),['RequiredHeadroom',len(g.hr)],['IsExternal',B(g.kind==='ute')]]);
  for(const[fl,n]of fls)pset([fl],'Pset_StairFlightCommon',fcom(n));
  pset([stair],'DNT_Trapp',[['Type',LB(nm)],['Regelprofil',LB(g.rule.name)],['Avvik',IN(av.length)],['Avvik_tekst',LB(av.map(c=>c.msg).join('. ')||'Ingen')],['Kontrollert_mot_gjeldende_TEK17',B(STAIR_TEK.kontrollert)],['Kilde',LB(STAIR_TEK.src)]])}
 for(const r of M.rooms){const g=roomRegion(r);if(!g)continue;const lw=M.walls.filter(w=>lvlOf(w)===lvlOf(r)),li=lvlIdx(lvlOf(r)),lz=lvlZ(lvlOf(r));
  // høyden: laveste vegg i etasjen, men ikke over underkant av et dekke på vegger (eller endret fra vegger, under) i etasjen over som ligger over rommet
  // (med kant inner går ytterveggene opp til overkant av dekket)
  const ub=M.slabs.filter(s=>(!isFree(s)||s.under)&&lvlIdx(lvlOf(s))===li+1).map(s=>{let o=null;try{o=slabOutline(s)}catch(e){}return o&&polysOverlap(o,g.ring)?slabTop(s)-(+s.thick)-lz:null}).filter(z=>z!=null&&z>1);
  const hmin=Math.min(lw.length?Math.min(...lw.map(w=>w.height)):2400,...ub);
  const sp=E(`IFCSPACE(${G()},$,${ifcStr(r.nr||'Rom')},$,$,${place(SO(r).pl,O0,Z,X)},${shape(extrude(polyProf(g.ring.map(p=>[p.x,p.y])),hmin))},${ifcStr(r.name||r.func||'')},.ELEMENT.,.INTERNAL.,$)`);SO(r).sp.push(sp);
  pset([sp],'Pset_SpaceCommon',[['Reference',`IFCIDENTIFIER(${ifcStr(r.func||r.name||'Rom')})`],['IsExternal',B(false)]]);
  const q=E(`IFCELEMENTQUANTITY(${G()},$,'Qto_SpaceBaseQuantities',$,$,(${E(`IFCQUANTITYAREA('NetFloorArea',$,$,${f(g.area/1e6)},$)`)},${E(`IFCQUANTITYLENGTH('NetPerimeter',$,$,${f(g.perim)},$)`)}))`);E(`IFCRELDEFINESBYPROPERTIES(${G()},$,$,$,(${sp}),${q})`)}
 for(const S of Object.values(STO))if(S.sp.length)E(`IFCRELAGGREGATES(${G()},$,$,$,${S.st},(${S.sp.join(',')}))`);
 for(const[k,els]of Object.entries(byType))E(`IFCRELASSOCIATESMATERIAL(${G()},$,$,$,(${els.join(',')}),${E(`IFCMATERIAL(${ifcStr(M.types[k].name)},$,$)`)})`);
 for(const S of Object.values(STO))if(S.c.length)E(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${G()},$,$,$,(${S.c.join(',')}),${S.st})`);
 const now=new Date().toISOString().slice(0,19);
 return`ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [ReferenceView]'),'2;1');\nFILE_NAME(${ifcStr(M.name+'.ifc')},'${now}',(''),('DNT Oslo og Omegn'),'DNT Tegn 0.2','DNT Tegn prototype','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${L.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`}

/* ================= Filer: lagres lokalt på PC-en ================= */
// lange meldinger står lenger
function toast(m,ms){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),ms||Math.min(7000,Math.max(2800,String(m).length*45)))}
// copy: det Kopier-knappen kopierer, når det ikke er hele teksten (f.eks. bare kommandoen i en veiledning)
function showText(title,text,copy){$('#dlgT').textContent=title;$('#dlgTx').value=text;$('#dlg').dataset.copy=copy||'';$('#dlgCopy').textContent=copy?'Kopier kommandoen':'Kopier';$('#dlg').style.display='flex'}
$('#dlgClose').onclick=()=>$('#dlg').style.display='none';$('#dlgCopy').onclick=()=>{navigator.clipboard.writeText($('#dlg').dataset.copy||$('#dlgTx').value).then(()=>toast('Kopiert'),()=>toast('Kunne ikke kopiere'))};
function fileData(){const out=clone(M);if(U)out.underlay={name:U.name,k:U.k,alpha:U.alpha,dxf:U.raw||null};return JSON.stringify(out,null,1)}
const framed=(()=>{try{return window.top!==window}catch(e){return true}})();
async function writeFile(name,data,mime,ext,useHandle,forcePick){
 if(framed){showText('Lagring til disk virker ikke i forhåndsvisningen. Kopier innholdet og lagre det som '+name+', eller åpne index.html lokalt.',data);return false}
 if(useHandle&&fileHandle&&!forcePick){try{const w=await fileHandle.createWritable();await w.write(data);await w.close();return true}catch(e){}}
 if(window.showSaveFilePicker){try{const h=await showSaveFilePicker({suggestedName:name,types:[{description:ext,accept:{[mime]:[ext]}}]});const w=await h.createWritable();await w.write(data);await w.close();if(useHandle)fileHandle=h;return true}catch(e){if(e.name==='AbortError')return false}}
 try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:mime}));a.download=name;document.body.append(a);a.click();a.remove();return true}catch(e){}
 showText('Lagring er sperret her. Kopier innholdet og lagre det som '+name,data);return false}
async function save(asNew){if(await writeFile(M.name+'.dnt.json',fileData(),'application/json','.json',true,asNew)){markSaved();toast('Lagret'+(fileHandle?' til '+fileHandle.name:''));changed(false)}}
function loadModel(d,handle){const ul=d.underlay;delete d.underlay;
 // avbryt flytting, draging og frihånd i den gamle tegningen først (cancelAct ville ellers lagt den gamle modellen tilbake etterpå)
 setTool('select');if(drag){drag=null}if(txSnap)cancelTx();const s0=clone(M);LOADED.add(s0);hist.push(s0);fut.length=0;M=migrate(d);curLvl=LG();curDwg=M.drawings[0]?.id||null;D2VIEW={};syncRooms();SEL=[];fileHandle=handle||null;U=null;lastOp=null;
 if(ul&&ul.dxf){try{loadDXF(ul.dxf,ul.name);U.alpha=ul.alpha||0.85;if(ul.k&&ul.k!==U.k){Object.assign(U,flatten(U.D,ul.k));U.k=ul.k}}catch(e){}}
 renderLayers();first3=true;setTool('select');markSaved();changed();fit()}
function openModel(text,handle){const d=JSON.parse(text);if(!d.walls||!d.types)throw new Error('Ikke en DNT Tegn-fil');loadModel(d,handle);toast('Åpnet '+M.name)}
const closeMenu=()=>$('#fileMenu').open=false;
$('#bSave').onclick=()=>{closeMenu();save(false)};$('#bSaveAs').onclick=()=>{closeMenu();save(true)};
$('#bOpen').onclick=async()=>{closeMenu();if(window.showOpenFilePicker&&!framed){try{const[h]=await showOpenFilePicker({types:[{description:'DNT Tegn',accept:{'application/json':['.json']}}]});openModel(await(await h.getFile()).text(),h);return}catch(e){if(e.name==='AbortError')return}}$('#fOpen').click()};
$('#fOpen').onchange=async e=>{const f=e.target.files[0];if(f)try{openModel(await f.text())}catch(er){toast(er.message)}e.target.value=''};
$('#bDxf').onclick=()=>{closeMenu();$('#fDxf').click()};
$('#fDxf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{loadDXF(dxfDecode(new Uint8Array(await f.arrayBuffer())),f.name)}catch(er){toast('Kunne ikke lese DXF: '+er.message)}e.target.value=''};
$('#bIfc').onclick=async()=>{closeMenu();const s=toIFC();if(await writeFile(M.name+'.ifc',s,'application/x-step','.ifc',false))toast('IFC eksportert')};
$('#bNew').onclick=()=>{closeMenu();loadModel(emptyModel());toast('Nytt blankt prosjekt. Angre (Ctrl+Z) henter tilbake det forrige.')};
$('#bExample').onclick=()=>{closeMenu();if(!EXAMPLE){toast('Eksempelet mangler i denne versjonen');return}loadModel(clone(EXAMPLE));toast('Åpnet eksempel: '+EXAMPLE.name)};
$('#bExample2').onclick=()=>{closeMenu();loadModel(clone(EXAMPLE_UTEBOD));toast('Åpnet eksempel: Utebod')};
// knappene slipper fokus, så mellomrom og Enter ikke trykker dem en gang til
$('#bUndo').onclick=e=>{e.currentTarget.blur();undo()};$('#bRedo').onclick=e=>{e.currentTarget.blur();redo()};$('#bFit').onclick=e=>{e.currentTarget.blur();sheetOn?sheetFit():fit()};
$('#bRun').onclick=()=>{try{let c=JSON.parse($('#cmdIn').value);if(!Array.isArray(c))c=[c];c.forEach(x=>run(x.cmd,x.args||{}));toast(c.length+' kommando(er) kjørt');fit()}catch(e){toast(e.message)}};
$('#bCopyLog').onclick=()=>showText('Kommandologg',JSON.stringify(LOG,null,1));
document.addEventListener('pointerdown',e=>{if(!$('#fileMenu').contains(e.target))closeMenu()});

/* ================= API for Claude og testing ================= */
// run(c,a): én kommando. Manglende argumenter gir feil, ukjente gir advarsel (note() og last()). $n virker bare i batch.
// "$$n" gir teksten "$n", som i batch
const unDollar=v=>typeof v==='string'?(/^\$\$\d+$/.test(v)?v.slice(1):v):Array.isArray(v)?v.map(unDollar):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,unDollar(x)])):v;
window.DNTTegn={run:(c,a)=>{apiTouch++;if(a==null)a={};let w;
  try{const ref=a&&typeof a==='object'&&JSON.stringify(a).match(/"\$(\d+)"/);need(!ref,`${ref&&ref[0].slice(1,-1)} viser til et steg i en batch, og virker bare i DNTTegn.batch (dnt_tegn_flere). Skriv "$$${ref&&ref[1]}" for teksten ${ref&&ref[0].slice(1,-1)}`);if(a&&typeof a==='object')a=unDollar(a);w=apiCheck(c,a)}catch(e){toast(e.message);throw e}
  let r;try{r=run(c,a)}catch(e){if(w.length)e.message=String(e.message).replace(/[.\s]+$/,'')+'. '+w[0];throw e}
  apiWarn=w.concat(apiAfter([{cmd:c,res:r}]));if(apiWarn.length)toast([cmdNote,...apiWarn].filter(Boolean).join(' '),7000);return r},
 commands:Object.keys(CMD),args:()=>clone(CMD_ARGS),saveDraft:()=>{saveDraft();return true},
 // unsaved(): endret siden tegningen ble åpnet eller lagret til fil. markSaved(): MCP-serveren har lagret den
 unsaved:()=>unsaved(),markSaved:()=>{markSaved();return true},
 // switched(): true når siste angre eller gjør om byttet tegning (angret eller gjorde om at en tegning ble åpnet, se LOADED)
 switched:()=>LOADED.has(M),
 // last(): meldingen fra programmet og advarslene fra API-et etter siste run eller batch, hver for seg (MCP-serveren)
 last:()=>({melding:cmdNote||null,advarsler:[...apiWarn]}),model:()=>clone(M),selection:()=>[...SEL],select:ids=>{SEL=(Array.isArray(ids)?ids:[ids]).filter(id=>findEl(id));pruneSel();changed(false)},
 load:d=>{apiTouch++;return loadModel(clone(d))},roomAt:(x,y,lvl)=>{const g=regionAt({x:+x,y:+y},lvl&&M.levels.some(l=>l.id===lvl)?lvl:curLvl),q=g&&M.rooms.find(r=>roomRegion(r)===g);return q?q.id:null},toIFC:()=>toIFC(),
 // DXF-tekst inn som ny 2D-tegning (som «Les inn DXF» i 2D-panelet). Gir {id, n, skip}.
 dxfTil2d:(text,name)=>{apiTouch++;const r=d2ImportDXF(String(text),name||'DXF');if(mainView==='d2')d2ImportShow(r);return r},loadDXF:(t,n='underlag.dxf')=>loadDXF(t,n),setTool,view:v=>setView(v),fit,
 mainView:v=>{if(v)setMainView(v);return mainView},snap:o=>{if(o)setSnap(o);return{...SNAP}},
 // testkrok for 2D-visningen (trinn 2a)
 _d2:()=>({cur:curDwg,tool,view:{...view},hud:$('#hud').textContent,copy:d2copy,hv:hover&&hover.kind?{kind:hover.kind,p:hover.p}:null,draft:D2D?D2D.pts.length:0,pline:D2T.pline,arcC:D2T.arcC,lvlSel:[...$('#lvlSel').options].map(o=>o.value)}),
 _toS:p=>{const r=cv.getBoundingClientRect(),s=toS(p);return{x:s.x+r.left,y:s.y+r.top}}};

/* ================= Oppstart ================= */
{let loaded=false;try{const d=localStorage.getItem(DRAFT_KEY);if(d){const m=JSON.parse(d);if(m&&m.walls){M=migrate(m);loaded=true}}}catch(e){}
 // uten utkast starter programmet med et blankt prosjekt (avtalt med JLo 8. desember 2026). ?eksempel i adressen åpner Slettningsbu (testene).
 if(!loaded&&EXAMPLE&&/[?&]eksempel(?![\w])/.test(location.search))M=migrate(clone(EXAMPLE));
 syncRooms();setTool('select');init3D();new ResizeObserver(resize).observe(cv);resize();changed(false);setTimeout(fit,40)}
