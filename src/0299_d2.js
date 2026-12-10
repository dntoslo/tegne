/* ================= 2D-tegninger (trinn 1, 10. desember 2026) ================= */
// Egne 2D-tegninger uten kobling til etasjene (docs/plan-2d-modul.md). M.drawings er tegningene, M.draw2d strekene (k d2 i LISTS).
// Fila har bare funksjoner (den kjøres før 02_core.js). Kommandoene står i CMD.
// Tegning: {id 'd…', name, sheet 0|1 (med på tegningsarket), layers {navn: {on 0|1, w 'cut'|'vis'|'thin', lt ''|'dash'|'dashdot'}}, cur (gjeldende lag), bg null|{lvl}}
// Strek: {id 'y<n>', dwg, ly, kind, lt?, w?, grp?} og geometrien:
//   line {a, b}, pline {pts [{x, y, bu?}], closed}, circle {x, y, r}, arc {x, y, r, ang (start), sw (grader mot klokka, ikke 0, høyst ±359,9)},
//   text {x, y, s, h (mm i tegningen), ang, al 'l'|'c'|'r'}, note {a (pilspissen), b (der teksten står), s, h} (merknad med pil)
// Fyll på sirkel og lukket polylinje: fill 'solid'|'hatch', fc '#rrggbb' (fyllfarge, ellers hvit for solid og svart for skravur), edge 0 = uten kantlinje,
// hs = avstand mellom strekene i skravuren i mm (uten: lik avstand på skjermen). Tekst og merknad kan ha linjeskift (\n).
function D2_KINDS(){return['line','pline','circle','arc','text','note']}
function D2_FILLS(){return['solid','hatch']}
function D2_W(){return['cut','vis','thin']}
function D2_LT(){return['','dash','dashdot']}
function d2Layer(){return{on:1,w:'vis',lt:''}}
// Lagnavn: bare egne nøkler i layers (ikke toString, constructor, __proto__ fra Object.prototype)
function d2HasLy(dw,ly){return Object.prototype.hasOwnProperty.call(dw.layers,ly)}
function d2LyName(ly){ly=String(ly);need(ly.length&&ly.length<=80,'Lagnavnet må ha 1 til 80 tegn');need(!(ly in Object.prototype),`Lagnavnet ${ly} er reservert i JavaScript. Velg et annet.`);return ly}
// gruppe-id fra brukeren: z<n> flytter løpenummeret forbi n, så en ny gruppe ikke får samme id
function d2GrpArg(g){g=String(g);const q=/^z(\d+)$/.exec(g);if(q)M.d2seq=Math.max(+M.d2seq||1,+q[1]+1);return g}
function DWG(id){return(M.drawings||[]).find(d=>d.id===id)}
// neste id: løpenummer i modellen (uid() kan kollidere ved titusenvis av streker)
function d2Id(){M.d2seq=(+M.d2seq||1);return'y'+(M.d2seq++)}
function d2Grp(){M.d2seq=(+M.d2seq||1);return'z'+(M.d2seq++)}
// Oppslag på id for strekene (findEl): et Map som lages på nytt når lista er byttet eller har endret lengde
// visningen (04b_d2view.js): tegningen som vises, zoom per tegning, teller for omtegning, Ctrl+M (kopier)
let curDwg=null,D2VIEW={},D2VER=0,d2copy=false;
let D2IDX={arr:null,len:-1,map:null};
function d2Find(id){const a=M.draw2d;if(D2IDX.arr!==a||D2IDX.len!==a.length){D2IDX={arr:a,len:a.length,map:new Map(a.map(e=>[e.id,e]))}}
 const e=D2IDX.map.get(id);return e&&e.id===id?e:a.find(x=>x.id===id)}
function d2Pt(v,k){need(isPt(v),`${k} må være et punkt {x, y}, fikk ${JSON.stringify(v)}`);return{x:r1(+v.x),y:r1(+v.y)}}
// Én strek fra argumentene (add2d, add2dMany, update2d). o = strek som endres, eller null for en ny. Gir streken.
function d2Build(p,o,dw){const n=o||{id:null,dwg:dw.id,ly:dw.cur||'0',kind:p.kind};
 if(!o){need(D2_KINDS().includes(p.kind),`kind må være ${D2_KINDS().join(', ')}, fikk ${JSON.stringify(p.kind)}`)}
 else if(p.kind!=null)need(p.kind===o.kind,'kind kan ikke endres (slett og lag på nytt)');
 if(p.ly!=null&&p.ly!==''){const ly=d2LyName(p.ly);if(!d2HasLy(dw,ly))dw.layers[ly]=d2Layer();n.ly=ly}
 if(p.lt!=null){if(p.lt==='')delete n.lt;else{need(D2_LT().includes(p.lt),`lt må være '', dash eller dashdot, fikk ${JSON.stringify(p.lt)}`);n.lt=p.lt}}
 if(p.w!=null){if(p.w==='')delete n.w;else{need(D2_W().includes(p.w),`w må være cut, vis eller thin, fikk ${JSON.stringify(p.w)}`);n.w=p.w}}
 const k=n.kind,has=x=>p[x]!=null&&p[x]!=='';
 if(k==='line'||k==='note'){if(p.a!=null)n.a=d2Pt(p.a,'a');if(p.b!=null)n.b=d2Pt(p.b,'b');need(n.a&&n.b,k==='note'?'En merknad trenger a (pilspissen) og b (der teksten står)':'En linje trenger a og b');need(V.dist(n.a,n.b)>=0.5,'a og b kan ikke være samme punkt')}
 if(k==='pline'){if(p.pts!=null){need(Array.isArray(p.pts),'pts må være en liste med punkter');n.pts=p.pts.map((q,i)=>{const r=d2Pt(q,`pts[${i}]`);if(q.bu!=null&&+q.bu){need(isFinite(+q.bu),`pts[${i}].bu må være et tall`);r.bu=Math.round(+q.bu*1e6)/1e6}return r})}
  if(p.closed!=null)n.closed=flag(p.closed,0)?1:0;n.closed=n.closed?1:0;need(n.pts&&n.pts.length>=(n.closed?3:2),n.closed?'En lukket polylinje trenger minst 3 punkter':'En polylinje trenger minst 2 punkter')}
 if(k==='circle'||k==='arc'||k==='text'){for(const x of['x','y'])if(has(x))n[x]=r1(numArg(p[x],x));need(isFinite(n.x)&&isFinite(n.y),`${k==='text'?'Teksten':k==='arc'?'Buen':'Sirkelen'} trenger x og y`)}
 if(k==='circle'||k==='arc'){if(has('r'))n.r=r1(numArg(p.r,'r'));need(n.r>0,'Radius (r) må være over 0')}
 // buevinklene lagres med 6 desimaler: 0,1° flytter endepunktet r × 0,0009 (over 200 mm på en slak bue med radius 250 m)
 if(k==='arc'){const rD=v=>Math.round(v*1e6)/1e6;if(has('ang'))n.ang=rD(((numArg(p.ang,'ang','','grader')%360)+360)%360)%360;if(has('sw'))n.sw=rD(numArg(p.sw,'sw','','grader'));n.ang=n.ang||0;
  need(isFinite(n.sw)&&Math.abs(n.sw)>=0.1&&Math.abs(n.sw)<360,'sw (buens vinkel) må være mellom 0,1 og 359,9 grader, negativ med klokka')}
 if(k==='text'||k==='note'){if(p.s!=null)n.s=String(p.s).replace(/\r\n?/g,'\n');need(n.s&&n.s.trim(),'Teksten kan ikke være tom');need(n.s.length<=500,'Teksten kan ha høyst 500 tegn');
  if(has('h'))n.h=r1(numArg(p.h,'h'));if(n.h==null)n.h=250;need(n.h>0,'Teksthøyden (h) må være over 0')}
 if(k==='text'){if(has('ang'))n.ang=r1(numArg(p.ang,'ang',0,'grader'));n.ang=n.ang||0;
  if(p.al!=null&&p.al!==''){need(['l','c','r'].includes(p.al),`al må være l, c eller r, fikk ${JSON.stringify(p.al)}`);n.al=p.al}n.al=n.al||'l'}
 // fyll (sirkel og lukket polylinje), fyllfarge og kantlinje. En polylinje som åpnes, mister fyllet.
 const fillable=k==='circle'||(k==='pline'&&n.closed);
 if(p.fill!=null){if(p.fill===''){delete n.fill;delete n.edge}else{need(D2_FILLS().includes(p.fill),`fill må være solid, hatch eller tom, fikk ${JSON.stringify(p.fill)}`);need(fillable,'Fyll gjelder bare sirkel og lukket polylinje');n.fill=p.fill}}
 if(p.fc!=null){if(p.fc==='')delete n.fc;else{need(/^#[0-9a-f]{6}$/i.test(String(p.fc)),`fc må være en farge som #rrggbb, fikk ${JSON.stringify(p.fc)}`);n.fc=String(p.fc).toLowerCase()}}
 if(n.fill&&!fillable){delete n.fill;delete n.edge}
 if(p.hs!=null){if(p.hs==='')delete n.hs;else{const v=numArg(p.hs,'hs','','mm');need(v>=1,'hs (avstand i skravuren) må være minst 1 mm');n.hs=r1(v)}}
 if(!n.fill)delete n.hs;
 if(p.edge!=null){if(flag(p.edge,1))delete n.edge;else{need(n.fill,'Kantlinjen kan bare skrus av når figuren har fyll');n.edge=0}}
 if(!n.fill)delete n.edge;
 return n}
// Gyldig strek ved åpning av en fil (migrate)
function d2Ok(e,dw){try{const n=d2Build(e,null,dw);return n}catch(err){return null}}
// migrate: tegningene, lagene, strekene som har en tegning og gyldig geometri, og løpenummeret
function d2Migrate(m){m.drawings=Array.isArray(m.drawings)?m.drawings.filter(d=>d&&typeof d.id==='string'&&d.id):[];const lv=new Set(m.levels.map(l=>l.id)),seen=new Set();
 m.drawings=m.drawings.filter(d=>!seen.has(d.id)&&seen.add(d.id));
 for(const d of m.drawings){d.name=String(d.name||'2D-tegning');d.sheet=d.sheet?1:0;if(!d.layers||typeof d.layers!=='object'||Array.isArray(d.layers))d.layers={};
  for(const k of Object.keys(d.layers))if(k in Object.prototype||!d.layers[k]||typeof d.layers[k]!=='object')delete d.layers[k];if(!d2HasLy(d,'0'))d.layers['0']=d2Layer();
  for(const L of Object.values(d.layers)){L.on=L.on===0||L.on===false?0:1;if(!D2_W().includes(L.w))L.w='vis';if(!D2_LT().includes(L.lt))L.lt=''}
  if(!d2HasLy(d,String(d.cur)))d.cur='0';if(!d.bg||!lv.has(d.bg.lvl))d.bg=null;
  // kopiene av visningen på arket: [{k}] med k = 2, 3 …
  const ks=new Set();d.views=Array.isArray(d.views)?d.views.filter(v=>v&&/^\d+$/.test(String(v.k))&&!ks.has(String(v.k))&&ks.add(String(v.k))).map(v=>({k:String(v.k)})):[];if(!d.views.length)delete d.views}
 const D=new Map(m.drawings.map(d=>[d.id,d]));let mx=0;
 // d2Build bruker M bare gjennom need og r1, ikke modellen
 m.draw2d=m.draw2d.filter(e=>{if(!e||typeof e.id!=='string'||!D.has(e.dwg))return false;const dw=D.get(e.dwg),n=d2Ok({...e,ly:e.ly==null||e.ly===''||String(e.ly) in Object.prototype?'0':e.ly},dw);if(!n)return false;
  const keep={...n,id:e.id,dwg:e.dwg};if(e.grp&&!(String(e.grp) in Object.prototype))keep.grp=String(e.grp);Object.keys(e).forEach(k=>delete e[k]);Object.assign(e,keep);
  const q=/^[yz](\d+)$/.exec(e.id);if(q)mx=Math.max(mx,+q[1]);if(e.grp){const g=/^z(\d+)$/.exec(e.grp);if(g)mx=Math.max(mx,+g[1])}return true});
 const ids=new Set();m.draw2d=m.draw2d.filter(e=>!ids.has(e.id)&&ids.add(e.id));
 m.d2seq=Math.max(+m.d2seq||1,mx+1)}
// Punktene på en strek som flyttes (prepGroup): punktobjektene, og bue og tekst med dreining
function d2Pts(e){if(e.kind==='line'||e.kind==='note')return[{o:e.a,p0:{...e.a}},{o:e.b,p0:{...e.b}}];if(e.kind==='pline')return e.pts.map(q=>({o:q,p0:{x:q.x,y:q.y}}));
 return[{o:e,p0:{x:e.x,y:e.y},a0:e.ang||0,rot:e.kind!=='circle'}]}
// Grupper: en strek i en gruppe tar med hele gruppen når den velges, flyttes, dreies, kopieres eller slettes fra musa (trinn 2). Kommandoene tar bare id-ene de får.
// Visningene av en 2D-tegning på arket (10. desember 2026): hovedvisningen tegning-<id> og kopiene tegning-<id>.<k> (dw.views [{k}]).
// Utsnittet står i M.sheet.vp[vk].clip {x0, y0, x1, y1} i mm i tegningen. «Med på tegningsarket» (sheet) gjelder alle visningene.
function d2Views(dw){return[{vk:'tegning-'+dw.id,title:dw.name},...(dw.views||[]).map(v=>({vk:'tegning-'+dw.id+'.'+v.k,title:dw.name+' ('+v.k+')',k:v.k}))]}
function d2ViewOf(vk){const m=/^tegning-([^.\s]+)(?:\.(\d+))?$/.exec(String(vk));if(!m)return null;const dw=(M.drawings||[]).find(d=>d.id===m[1]);
 if(!dw||(m[2]&&!(dw.views||[]).some(v=>v.k===m[2])))return null;return{dw,k:m[2]||''}}
