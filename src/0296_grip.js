/* ================= Grep: hjørner og kanter på en figur (8. desember 2026) =================
 Et valgt dekke i dekkevisningen (B) får grep i hvert hjørne (t:'v') og midt på hver kant (t:'m').
 Dra et hjørne: flytter det. Dra et midtgrep: nytt hjørne der. Ctrl og dra et midtgrep: kanten flyttes parallelt.
 Klikk et hjørne og trykk Delete: hjørnet tas bort (minst tre igjen). Kommandoen editShape gjør det samme i API-et.
 GRIP[kind] beskriver figuren til en type element, så hull i dekker (punkt 6) og fundament kan få de samme grepene:
  rings(e) gir ringene [{pts, closed}] i den rekkefølgen indeksene i editShape viser til,
  detach(e) gjør figuren om til frihånd før den endres (et dekke som følger veggene, får paths),
  write(e, r, pts) lagrer ring r, min er færrest hjørner, view er visningen grepene vises i.
 Bare deklarasjoner her (lastes før 02_core.js). Musa og tastene ligger i 04_tools.js. */
const GRIP={slab:{name:'Dekket',view:'slab',min:3,
 // slabOutline er mot klokka, både for frihånd og for dekker som følger veggene, så indeksene er de samme før og etter detach
 rings:s=>{const o=slabOutline(s);return o&&o.length>=3?[{pts:o,closed:true}]:[]},
 detach:s=>slabDetach(s),
 write:(s,r,pts)=>{s.paths[r]=ccw(pts).map(rp);s.walls=[]}},
 // utsparing i dekket (0298_stair.js): rektangel og frihånd, og hull rundt en pipe (løsnes fra pipa). Hullet til en trapp følger trappen og har ingen grep.
 sopen:{name:'Utsparingen',view:'slab',tools:['sopen'],min:3,
  rings:o=>{if(o.stair)return[];const r=openingRing(o);return r&&r.length>=3?[{pts:ccw(r),closed:true}]:[]},
  detach:o=>{const r=openingRing(o);if(o.post)sopenDetach(o);if(r&&o.shape!=='poly'){o.shape='poly';o.pts=ccw(r).map(rp)}},
  write:(o,r,pts)=>{o.shape='poly';o.pts=ccw(pts).map(rp)}},
 // eget møbel (027_furn.js, 9. desember 2026) i planen: fri form og rektangel. Et hjørne på et rektangel endrer bredde og dybde (det motsatte
 // hjørnet står i ro), Ctrl og dra midt på en kant flytter kanten, og det blir fortsatt et rektangel. Nytt hjørne eller Delete gjør det til fri form.
 // Bibliotekets møbler og runde eller ovale møbler har ingen grep (målene endres i panelet eller tekstvinduet).
 // Kanten på et rektangel regnes i møbelets egne koordinater uten avrunding, så et dreid rektangel forblir et rektangel (furnEdge).
 furn:{name:'Møbelet',view:'plan',tools:['select','furn'],min:3,none:'Bare egne møbler med form rektangel eller fri form har hjørner som kan endres',
  rings:f=>{const k=furnShapeOf(f);return k==='rect'||k==='poly'?[{pts:ccw(furnShape(f)),closed:true}]:[]},
  detach:f=>{},
  write:(f,r,pts)=>furnWrite(f,pts),
  edit:(f,P,op,i,a)=>{if(op==='edge'&&furnShapeOf(f)==='rect'&&P.length===4)return furnEdge(f,P,i,+a.d||0);
   if(op!=='move'||furnShapeOf(f)!=='rect'||P.length!==4)return null;const j=(i+2)%4,A=(+f.ang||0)*Math.PI/180,c=Math.cos(A),s=Math.sin(A),o=P[j];
   const to=rp(a.to),q={x:(to.x-o.x)*c+(to.y-o.y)*s,y:-(to.x-o.x)*s+(to.y-o.y)*c},x0=Math.min(0,q.x),x1=Math.max(0,q.x),y0=Math.min(0,q.y),y1=Math.max(0,q.y);
   const L=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],k=L.findIndex(([x,y])=>Math.abs(x-q.x)<1e-9&&Math.abs(y-q.y)<1e-9),g=([x,y])=>({x:o.x+x*c-y*s,y:o.y+x*s+y*c});
   // det flyttede hjørnet beholder indeksen sin, og det skal ligge nøyaktig der musa er
   return L.map((_,m)=>m===i?{x:to.x,y:to.y}:g(L[(m-i+k+4)%4]))}}};
// endringen av figuren for elementet (GRIP.edit), ellers null (shapeEdit)
const gripEd=f=>{const G=GRIP[f.k];return G&&G.edit?(P,op,i,a)=>G.edit(f.e,P,op,i,a):null};
const SHAPE_OPS=['move','add','edge','remove'];
// Signert areal (positivt mot klokka)
function sArea(P){let a=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];a+=p.x*q.y-q.x*p.y}return a/2}
// Normalen ut av figuren for kanten i → i+1 (for en åpen strek: til høyre for retningen)
function edgeOut(P,closed,i){const j=(i+1)%P.length,d=V.norm(V.sub(P[j],P[i])),s=closed&&sArea(P)<0?-1:1;return V.mul({x:d.y,y:-d.x},s)}
// Ny figur etter én endring. P endres ikke. a.to = punkt (move, add), a.d = avstand utover i mm (edge).
// edge: kanten flyttes parallelt, og nabokantene beholder retningen (hjørnene glir langs dem). Er en nabokant nesten parallell
// med kanten (under 6°) eller mangler (enden av en åpen strek), flyttes hjørnet rett ut.
function shapeEdit(P,closed,op,i,a={}){const n=P.length,out=P.map(p=>({x:p.x,y:p.y}));
 if(op==='move')out[i]=rp(a.to);
 else if(op==='add'){const j=(i+1)%n;out.splice(i+1,0,rp(a.to||V.mul(V.add(P[i],P[j]),.5)))}
 else if(op==='remove')out.splice(i,1);
 else if(op==='edge'){const j=(i+1)%n,A=P[i],B=P[j],d=V.norm(V.sub(B,A)),off=V.mul(edgeOut(P,closed,i),+a.d||0),A2=V.add(A,off),B2=V.add(B,off);
  const slide=(Q,R,F)=>{if(!R)return F;const e=V.sub(Q,R);if(V.len(e)<1e-6)return F;const sn=Math.abs(d.x*e.y-d.y*e.x)/V.len(e);if(sn<0.1)return F;return inter(F,d,R,V.norm(e))||F};
  const pi=closed?(i-1+n)%n:i-1,nj=closed?(j+1)%n:j+1;
  out[i]=rp(slide(A,pi>=0&&pi!==j?P[pi]:null,A2));out[j]=rp(slide(B,nj<n&&nj!==i?P[nj]:null,B2))}
 return out}
// Punkter oppå hverandre (under 1 mm) slås sammen, så et hjørne som dras inn på nabohjørnet, forsvinner
function shapeClean(P,closed){const out=[];for(const p of P)if(!out.length||V.dist(p,out[out.length-1])>=1)out.push(p);
 if(closed)while(out.length>1&&V.dist(out[0],out[out.length-1])<1)out.pop();return out}
// Krysser to kanter hverandre (ikke naboer)?
function segsCross(a,b,c,d){const o=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x),d1=o(c,d,a),d2=o(c,d,b),d3=o(a,b,c),d4=o(a,b,d),e=1e-6;
 return((d1>e&&d2<-e)||(d1<-e&&d2>e))&&((d3>e&&d4<-e)||(d3<-e&&d4>e))}
function shapeSelfX(P,closed){const n=P.length,m=closed?n:n-1;for(let i=0;i<m;i++)for(let k=i+2;k<m;k++){if(closed&&i===0&&k===n-1)continue;
 if(segsCross(P[i],P[(i+1)%n],P[k],P[(k+1)%n]))return true}return false}
// Ligger to kanter som ikke er naboer, inntil hverandre (under 0,5 mm: et hjørne på en annen kant, to hjørner oppå hverandre),
// eller går en kant rett tilbake langs naboen (en pigg uten bredde)?
function shapeTouch(P,closed){const n=P.length,m=closed?n:n-1,E=k=>[P[k],P[(k+1)%n]];
 for(let i=0;i<m;i++){const[a,b]=E(i);
  if(closed||i>0){const p=P[(i-1+n)%n],e1=V.sub(a,p),e2=V.sub(b,a),l=V.len(e1)*V.len(e2);if(l>0&&Math.abs(e1.x*e2.y-e1.y*e2.x)/l<1e-3&&V.dot(e1,e2)<0)return true}
  for(let k=i+2;k<m;k++){if(closed&&i===0&&k===n-1)continue;const[c,d]=E(k);
   if(Math.min(segDist(a,c,d).d,segDist(b,c,d).d,segDist(c,a,b).d,segDist(d,a,b).d)<0.5)return true}}
 return false}
// Samme ring baklengs, dreid så hjørnet k har samme indeks (når et hjørne flyttes så figuren snur, beholder det indeksen sin)
function shapeKeep(Q,k){const n=Q.length,R=[...Q].reverse();k=((k%n)+n)%n;return Q.map((_,j)=>R[(((j+n-1-2*k)%n)+n)%n])}
// Ny figur etter én endring, kontrollert: {Q} eller {err} med melding. P er ringen før (mot klokka for lukkede ringer).
// Minst min hjørner, areal, krysser ikke seg selv, ingen hjørner eller kanter oppå hverandre (med mindre P hadde det fra før).
// En kant som flyttes forbi motsatt side (figuren snur, eller kanten snur retning), avvises. Snur figuren når et hjørne flyttes,
// legges den mot klokka igjen med det flyttede hjørnet på samme indeks.
function shapeResult(P,closed,op,i,a,min,name,ed){const raw=(ed&&ed(P,op,i,a))||shapeEdit(P,closed,op,i,a);let Q=shapeClean(raw,closed);
 if(Q.length<min)return{err:`${name} må ha minst ${min} hjørner`};
 if(op==='edge'){const n=P.length,j=(i+1)%n,e0=V.sub(P[j],P[i]),e1=V.sub(raw[j],raw[i]);if(V.len(e1)>=1&&V.dot(e0,e1)<0)return{err:'Kanten kan ikke flyttes forbi motsatt side'}}
 if(!closed)return{Q};
 if(ringArea(Q)<1e4)return{err:`${name} har ikke noe areal`};
 if(shapeSelfX(Q,closed))return{err:`${name} kan ikke krysse seg selv`};
 if(shapeTouch(Q,closed)&&!shapeTouch(P,closed))return{err:`${name} kan ikke ha hjørner eller kanter oppå hverandre`};
 if(Math.sign(sArea(Q))!==Math.sign(sArea(P))){if(op==='edge')return{err:'Kanten kan ikke flyttes forbi motsatt side'};Q=shapeKeep(Q,op==='add'?i+1:i)}
 return{Q}}
// Figuren og grepene til elementet som er valgt i visningen, ellers null (bare ett valgt, visningens verktøy, ikke frihånd eller M)
function gripEl(){if(sheetOn||act||fdraw||foundMovePick||SEL.length!==1)return null;const f=findEl(SEL[0]);if(!f)return null;const G=GRIP[f.k];
 // Inventar med fri form: hvert klikk er et hjørne i et nytt møbel (også på hjørnet av et annet møbel), så grepene vises ikke
 if(!G||tool!==G.view&&!(G.tools||[]).includes(tool)||mainView!==G.view||TS[tool]&&TS[tool].free||furnFd())return null;const R=G.rings(f.e);return R.length?{id:f.e.id,k:f.k,e:f.e,G,R}:null}
// Grepene i skjermkoordinater: hjørnene, og midt på kantene som er lange nok på skjermen
function gripList(g){const out=[];g.R.forEach((ring,r)=>{const P=ring.pts,n=P.length,m=ring.closed?n:n-1;
 P.forEach((p,i)=>out.push({r,i,t:'v',p}));
 for(let i=0;i<m;i++){const q=P[(i+1)%n];if(V.dist(toS(P[i]),toS(q))>=28)out.push({r,i,t:'m',p:V.mul(V.add(P[i],q),.5)})}});return out}
// Grepet under musa (hjørner foran midtgrep)
function hitGrip(s){const g=gripEl();if(!g)return null;let best=null,bd=8;for(const q of gripList(g)){const d=V.dist(toS(q.p),s)-(q.t==='v'?1:0);if(d<bd){bd=d;best=q}}
 return best?{...best,id:g.id}:null}
// Valgt hjørne (for Delete): gjelder bare så lenge det samme elementet er valgt og hjørnet ligger der det lå.
// Etter at et hjørne er tatt bort med Delete, er GSEL {id, gone, h (angresteg)}: neste Delete gir melding i stedet for å slette hele dekket.
let GSEL=null;
function gripGone(){const g=gripEl();return!!(GSEL&&GSEL.gone&&g&&GSEL.id===g.id&&hist.length===GSEL.h)}
function gripSel(){const g=gripEl();if(!GSEL||GSEL.gone||!g||GSEL.id!==g.id)return null;const ring=g.R[GSEL.r],p=ring&&ring.pts[GSEL.i];return p&&V.dist(p,GSEL.p)<0.5?GSEL:null}
function drawGrips(){const g=gripEl();if(!g)return;const gs=gripSel(),hv=hover&&hover.grip,dg=drag&&drag.type==='grip'?drag:null;
 for(const q of gripList(g)){const s=toS(q.p),on=(hv&&hv.r===q.r&&hv.i===q.i&&hv.t===q.t)||(dg&&dg.op!=='edge'&&dg.r===q.r&&q.t==='v'&&q.i===(dg.op==='add'?dg.i+1:dg.i));
  ctx.lineWidth=1.5;ctx.strokeStyle=C.red;
  if(q.t==='v'){const sel=gs&&gs.r===q.r&&gs.i===q.i,h=on||sel?5:4;ctx.fillStyle=sel?C.red:C.paper;ctx.fillRect(s.x-h,s.y-h,2*h,2*h);ctx.strokeRect(s.x-h,s.y-h,2*h,2*h)}
  else{const h=on?5:3.5;ctx.fillStyle=on?C.soft:C.paper;ctx.beginPath();ctx.moveTo(s.x,s.y-h);ctx.lineTo(s.x+h,s.y);ctx.lineTo(s.x,s.y+h);ctx.lineTo(s.x-h,s.y);ctx.closePath();ctx.fill();ctx.stroke()}}}
