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

/* ---------- DXF inn som 2D-tegning (trinn 5, 10. desember 2026) ---------- */
// Tegnsettet: AC1021 (AutoCAD 2007) og nyere er UTF-8. Eldre er windows-1252, men tegninger fra DOS-tiden har æ, ø og å i cp850
// ($DWGCODEPAGE kan ikke stoles på). cp850 velges når bytene for å, Å, æ, Æ, ø, Ø i cp850 finnes og de i windows-1252 ikke gjør det.
const CP850="\u00c7\u00fc\u00e9\u00e2\u00e4\u00e0\u00e5\u00e7\u00ea\u00eb\u00e8\u00ef\u00ee\u00ec\u00c4\u00c5\u00c9\u00e6\u00c6\u00f4\u00f6\u00f2\u00fb\u00f9\u00ff\u00d6\u00dc\u00f8\u00a3\u00d8\u00d7\u0192\u00e1\u00ed\u00f3\u00fa\u00f1\u00d1\u00aa\u00ba\u00bf\u00ae\u00ac\u00bd\u00bc\u00a1\u00ab\u00bb\u2591\u2592\u2593\u2502\u2524\u00c1\u00c2\u00c0\u00a9\u2563\u2551\u2557\u255d\u00a2\u00a5\u2510\u2514\u2534\u252c\u251c\u2500\u253c\u00e3\u00c3\u255a\u2554\u2569\u2566\u2560\u2550\u256c\u00a4\u00f0\u00d0\u00ca\u00cb\u00c8\u0131\u00cd\u00ce\u00cf\u2518\u250c\u2588\u2584\u00a6\u00cc\u2580\u00d3\u00df\u00d4\u00d2\u00f5\u00d5\u00b5\u00fe\u00de\u00da\u00db\u00d9\u00fd\u00dd\u00af\u00b4\u00ad\u00b1\u2017\u00be\u00b6\u00a7\u00f7\u00b8\u00b0\u00a8\u00b7\u00b9\u00b3\u00b2\u25a0\u00a0";
function dxfDecode(u){const head=new TextDecoder('windows-1252').decode(u.subarray(0,Math.min(u.length,8192))),m=/\$ACADVER\s*\r?\n\s*1\s*\r?\n\s*(AC\d+)/.exec(head);
 if(m&&m[1]>='AC1021')return new TextDecoder('utf-8').decode(u);
 // gyldig UTF-8 med tegn over ASCII (en fil skrevet av et skript uten $ACADVER): tekst i 1252 eller cp850 er nesten aldri gyldig UTF-8
 if(u.some(b=>b>=0x80))try{return new TextDecoder('utf-8',{fatal:true}).decode(u)}catch(e){}
 let c=0,w=0;for(let i=0;i<u.length;i++){const b=u[i];if(b<0x80)continue;if(b===0x86||b===0x8F||b===0x91||b===0x92||b===0x9B||b===0x9D)c++;else if(b===0xE5||b===0xE6||b===0xF8||b===0xC5||b===0xC6||b===0xD8)w++}
 if(!c||w)return new TextDecoder('windows-1252').decode(u);
 let s='';for(let i=0;i<u.length;i+=8192){let t='';const e=Math.min(u.length,i+8192);for(let j=i;j<e;j++){const b=u[j];t+=b<0x80?String.fromCharCode(b):CP850[b-0x80]}s+=t}return s}
// tekst fra DXF: %%c Ø, %%d °, %%p ±, \U+XXXX, og formateringen i MTEXT (\P er linjeskift)
function dxfText(s,mt){s=String(s||'');if(mt)s=s.replace(/\\P/g,'\n').replace(/\\~/g,' ').replace(/\\S([^;]*?)([\^#\/])([^;]*);/g,(_,a,s,b)=>{if(s!=='^')return a+'/'+b;const t=(a.trim()||b.trim());return({'2':'²','3':'³'})[t]||t}).replace(/\\[ACFHQTWacfhqtw][^;\\]*;/g,'').replace(/\\[LlOoKkNn]/g,'').replace(/\\([{}\\])/g,'\u0001$1').replace(/[{}]/g,'').replace(/\u0001/g,'');
 return s.replace(/\\U\+([0-9a-fA-F]{4})/g,(_,h)=>String.fromCharCode(parseInt(h,16))).replace(/%%[cC]/g,'Ø').replace(/%%[dD]/g,'°').replace(/%%[pP]/g,'±').replace(/%%[uUoOkK]/g,'').replace(/%%(\d{3})/g,(_,n)=>String.fromCharCode(+n)).replace(/%%%/g,'%')}
// D fra parseDXF, k = mm per enhet. Gir {els: streker til add2dMany (grp = lokal gruppe per blokk), layers {navn: {on, lt}}, skip {type: antall}}.
// Blokker (INSERT) og mål (DIMENSION) sprenges og blir én gruppe hver. Lag 0 i en blokk arver laget fra innsettingen. Speilede blokker snur buene,
// og tekst holdes lesbar. Ekstrusjon (0, 0, -1) speiles. Skjev skalering gjør buer om til polylinjer.
// typene med koordinater i OCS: ekstrusjon (0, 0, -1) speiler x. LINE, MTEXT og DIMENSION er i WCS.
const D2_OCS=new Set(['CIRCLE','ARC','LWPOLYLINE','POLYLINE','TEXT','INSERT']);
function d2FromDXF(D,k){const els=[],skip={},layers={},cnt=t=>skip[t]=(skip[t]||0)+1,R=v=>Math.round(v*10)/10;let gn=0;
 for(const e of D.layers||[]){const n=((e.g[2]||[''])[0]).trim();if(!n)continue;const col=+((e.g[62]||[0])[0]),fl=+((e.g[70]||[0])[0]),lt=((e.g[6]||[''])[0]).toUpperCase();
  layers[n]={on:col<0||(fl&1)?0:1,lt:/CENTER|DASHDOT|PHANTOM|DIVIDE/.test(lt)?'dashdot':/DASH|HIDDEN|DOT/.test(lt)?'dash':''}}
 const ap=(T,x,y)=>({x:T.a*x+T.c*y+T.e,y:T.b*x+T.d*y+T.f}),mul=(T,U)=>({a:T.a*U.a+T.c*U.b,b:T.b*U.a+T.d*U.b,c:T.a*U.c+T.c*U.d,d:T.b*U.c+T.d*U.d,e:T.a*U.e+T.c*U.f+T.e,f:T.b*U.e+T.d*U.f+T.f});
 const Pt=(T,x,y)=>{const p=ap(T,x,y);return{x:R(p.x),y:R(p.y)}},used=new Set();
 const walk=(list,T,lo,grp,depth)=>{for(const e of list){const g=e.g,n=(c,j=0)=>+((g[c]||[])[j]??0);let l=((g[8]||['0'])[0]).trim()||'0';if(l==='0'&&lo)l=lo;
  if(els.length>60000)throw new Error('DXF-filen gir over 60 000 streker. Høyst 60 000 kan leses inn.');
  const Te=g[230]&&n(230)<0&&D2_OCS.has(e.type)?mul(T,{a:-1,b:0,c:0,d:1,e:0,f:0}):T,det=Te.a*Te.d-Te.b*Te.c,sx=Math.hypot(Te.a,Te.b),sy=Math.hypot(Te.c,Te.d),
   uni=Math.abs(sx-sy)<=1e-6*Math.max(sx,sy)&&Math.abs(Te.a*Te.c+Te.b*Te.d)<=1e-6*sx*sy,push=o=>{used.add(l);els.push({ly:l,...o,...(grp?{grp}:{})})};
  switch(e.type){
   case'LINE':{const a=Pt(Te,n(10),n(20)),b=Pt(Te,n(11),n(21));if(Math.hypot(a.x-b.x,a.y-b.y)>=0.5)push({kind:'line',a,b});break}
   case'LWPOLYLINE':case'POLYLINE':{if(e.type==='POLYLINE'&&(n(70)&(16|64))){cnt('POLYLINE (3D-flate)');break}
    let V0;if(e.type==='POLYLINE')V0=e.verts.filter(v=>!(v.vf&16));else{V0=[];for(const[c,v]of e.seq){if(c===10)V0.push({x:+v,y:0,bu:0});else if(c===20&&V0.length)V0[V0.length-1].y=+v;else if(c===42&&V0.length)V0[V0.length-1].bu=+v||0}}
    const pts=[];for(const v of V0){const p=Pt(Te,v.x,v.y);if(v.bu&&uni)p.bu=det<0?-v.bu:v.bu;const q=pts[pts.length-1];if(q&&Math.hypot(q.x-p.x,q.y-p.y)<0.5){if(p.bu)q.bu=p.bu;else delete q.bu;continue}pts.push(p)}
    if(!uni&&V0.some(v=>v.bu))cnt('bue i skjevt skalert blokk (rett strek)');
    let closed=n(70)&1?1:0;if(pts.length>2&&Math.hypot(pts[0].x-pts[pts.length-1].x,pts[0].y-pts[pts.length-1].y)<0.5){const q=pts.pop();if(q.bu)pts[pts.length-1].bu=pts[pts.length-1].bu||0;closed=1}
    // lukket med to punkter (smultring, sirkel som to buer): åpen med første punkt til slutt
    if(closed&&pts.length===2){pts.push({x:pts[0].x,y:pts[0].y});closed=0}
    if(!closed&&pts.length)delete pts[pts.length-1].bu;
    if(pts.length>=(closed?3:2))push({kind:'pline',pts,closed});break}
   case'CIRCLE':case'ARC':{const cx=n(10),cy=n(20),r=n(40);if(!(r>0))break;const full=e.type==='CIRCLE';let a0=full?0:n(50),sw=full?360:((n(51)-a0)%360+360)%360;if(sw<1e-9)sw=360;
    if(!uni){const N=Math.max(8,Math.ceil(sw/5)),pts=[];for(let j=0;j<=N;j++){if(sw===360&&j===N)break;const a=(a0+sw*j/N)*D2R;pts.push(Pt(Te,cx+r*Math.cos(a),cy+r*Math.sin(a)))}push({kind:'pline',pts,closed:sw===360?1:0});break}
    const c=Pt(Te,cx,cy),rr=R(r*sx);if(!(rr>0))break;if(sw===360){push({kind:'circle',x:c.x,y:c.y,r:rr});break}
    const q=ap(Te,cx,cy),ang=a=>{const p=ap(Te,cx+r*Math.cos(a*D2R),cy+r*Math.sin(a*D2R));return Math.atan2(p.y-q.y,p.x-q.x)/D2R},st=det<0?ang(a0+sw):ang(a0);
    push({kind:'arc',x:c.x,y:c.y,r:rr,ang:((st%360)+360)%360,sw:Math.min(Math.max(sw,0.1),359.9)});break}
   case'TEXT':case'MTEXT':{const mt=e.type==='MTEXT';let s=mt?dxfText(e.seq.filter(([c])=>c===3||c===1).map(([,v])=>v).join(''),true):dxfText((g[1]||[''])[0]);s=s.replace(/\s+$/,'');if(!s.trim())break;if(s.length>500){s=s.slice(0,500);cnt('tekst over 500 tegn (kortet ned)')}
    const h=n(40)||2.5;let x=n(10),y=n(20),al='l',rot=n(50)*D2R;
    if(mt){if(g[11])rot=Math.atan2(n(21),n(11));const at=n(71)||1,col=(at-1)%3,row=Math.floor((at-1)/3),nl=s.split('\n').length,H=h+(nl-1)*1.667*h;al=['l','c','r'][col];
     const dy=row===0?-h:row===1?H/2-h:(nl-1)*1.667*h;x-=Math.sin(rot)*dy;y+=Math.cos(rot)*dy}
    else{const h72=n(72),v73=n(73);if(g[11]&&(h72===1||h72===2||h72===4||(v73&&h72!==3&&h72!==5))){x=n(11);y=n(21);al=h72===2?'r':h72===1||h72===4?'c':'l';
     // loddrett: grunnlinjen ligger under midten (73 = 2, eller 72 = 4) og toppen (73 = 3), og over bunnen (73 = 1)
     const dy=v73===3?-h:v73===2||h72===4?-h/2:v73===1?0.3*h:0;x-=Math.sin(rot)*dy;y+=Math.cos(rot)*dy}}
    const p0=ap(Te,x,y),d=ap(Te,x+Math.cos(rot),y+Math.sin(rot)),u=ap(Te,x-Math.sin(rot)*h,y+Math.cos(rot)*h),hh=Math.hypot(u.x-p0.x,u.y-p0.y);
    let a=Math.atan2(d.y-p0.y,d.x-p0.x)/D2R;a=((a%360)+360)%360;if(det<0&&a>90&&a<=270){a-=180;al=al==='l'?'r':al==='r'?'l':al}
    push({kind:'text',x:R(p0.x),y:R(p0.y),s,h:Math.max(0.1,R(hh/0.72)),ang:R(a>180?a-360:a),al});break}
   case'INSERT':case'DIMENSION':{const b=D.blocks[((g[2]||[''])[0]).trim()];if(!b){cnt(e.type+' uten blokk');break}if(depth>8){cnt('blokk i blokk over 8 nivåer');break}
    const G=grp||'g'+(++gn);if(e.type==='DIMENSION'){walk(b.ents,Te,l,G,depth+1);break}
    const bx=g[41]?n(41):1,by=g[42]?n(42):1,ro=n(50)*D2R,co=Math.cos(ro),si=Math.sin(ro),cols=Math.min(1000,Math.max(1,n(70)||1)),rows=Math.min(1000,Math.max(1,n(71)||1));
    for(let ci=0;ci<cols;ci++)for(let ri=0;ri<rows;ri++){const ox=ci*n(44),oy=ri*n(45);
     walk(b.ents,mul(Te,mul({a:1,b:0,c:0,d:1,e:n(10)+ox*co-oy*si,f:n(20)+ox*si+oy*co},mul({a:co*bx,b:si*bx,c:-si*by,d:co*by,e:0,f:0},{a:1,b:0,c:0,d:1,e:-b.base.x,f:-b.base.y}))),l,G,depth+1)}break}
   case'SEQEND':case'ATTDEF':case'VIEWPORT':case'ENDBLK':break;
   default:cnt(e.type)}}};
 walk(D.ents,{a:k,b:0,c:0,d:k,e:0,f:0},null,null,0);
 // grupper med bare én strek er ingen gruppe
 const gc={};for(const e of els)if(e.grp)gc[e.grp]=(gc[e.grp]||0)+1;for(const e of els)if(e.grp&&gc[e.grp]<2)delete e.grp;
 const L={};for(const n of used)L[n]=layers[n]||{on:1,lt:''};return{els,layers:L,skip}}
// Leser DXF-teksten inn som en ny 2D-tegning (ett angresteg). Gir {id, n, skip}. Ikke på arket før det krysses av (JLo).
function d2ImportDXF(text,name){const D=parseDXF(text),k=guessK(D),r=d2FromDXF(D,k);need(r.els.length,'Fant ingen streker i DXF-filen');need(r.els.length<=60000,`DXF-filen har ${fmt(r.els.length)} streker. Høyst 60 000 kan leses inn.`);
 const lyOk=n=>n.length<=80&&!(n in Object.prototype)?n:('_'+n).slice(0,80);let id;
 beginTx();try{id=CMD.addDrawing({name:String(name||'DXF').slice(0,80),sheet:0});const map={};
  for(const[n,L]of Object.entries(r.layers))CMD.layer2d({dwg:id,name:lyOk(n),on:L.on,lt:L.lt});
  const els=r.els.map(e=>({...e,ly:lyOk(e.ly),...(e.grp?{grp:map[e.grp]||(map[e.grp]=d2Grp())}:{})}));
  CMD.add2dMany({dwg:id,els})}catch(e){cancelTx();throw e}
 endTx('importDXF',{streker:r.els.length,lag:Object.keys(r.layers).length});return{id,n:r.els.length,skip:r.skip}}

