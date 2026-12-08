/* ================= Dekker: bjelkelag og etasjeskillere =================
 Et dekke hører til en etasje (lvl). Overkant (top) er fra etasjens gulv (normalt 0), tykkelse (thick) går nedover.
 Omrisset er fotavtrykket til veggene (edge outer: under veggene, som etasjeskiller oppå veggene under; inner: mellom
 veggenes innsider, standard i alle etasjer fra 8. desember 2026, se slabRaise i 02) eller frihånd (paths[0]).
 Bjelkelag: bjelker jb × jh (mm) med senteravstand cc, retning dir (grader, eller auto = over korteste spenn), gulvplate floor.
 Bare deklarasjoner her: filen lastes før 02_core.js. */
const SLAB_KINDS={bjelkelag:'Bjelkelag (tre)',betong:'Betongdekke'};
const SLAB_DEF={thick:250,top:0,edge:'inner',jh:198,jb:48,cc:600,dir:'auto',floor:22};
// Omrisset i plan (mot klokka)
function slabOutline(s){if(isFree(s))return s.paths[0].length>=3?ccw(s.paths[0]):null;const ws=fwalls(s);if(!ws.length)return null;
 const fp=footprint(ws);if(!fp)return null;if(s.edge!=='inner')return fp;const t=Math.max(...ws.filter(w=>T(w).ext).map(w=>T(w).t),...ws.map(w=>T(w).t).slice(0,1));return insetRing(fp,t)}
// Et dekke som følger veggene, blir frihånd med samme omriss (flyttes alene, eller et hjørne eller en kant dras).
// I 2. etasje og over hviler det fortsatt på ytterveggene under (under:1): med kant inner går de opp til overkant og får hakk,
// følger ny overkant og går ned igjen når dekket slettes, som før (slabInner, slabEdgeWalls i 02). Dekker tegnet på frihånd (hems) har ikke under.
function slabDetach(s){if(isFree(s))return;const o=slabOutline(s);s.paths=o?[o.map(rp)]:[];s.walls=[];if(lvlIdx(lvlOf(s))>0)s.under=1}
// Høyder over 1. etasjes gulv
const slabTop=s=>lvlZ(s.lvl)+(+s.top||0);
// Utsparingene i etasjen (0298_stair.js) trekkes fra: hull inne i dekket, og med polygon-clipping også hull over kanten (da kan dekket bli flere biter)
function slabSolids(s){const o=slabOutline(s);if(!o)return[];const z1=slabTop(s),z0=z1-(+s.thick);return slabCut(s,o).map(c=>({outer:c.outer,holes:c.holes,z0,z1}))}
// Bjelkenes retning: oppgitt i grader, ellers over det korteste spennet
function joistDir(s){if(s.dir!=null&&s.dir!=='auto'&&isFinite(+s.dir)){const a=+s.dir*Math.PI/180;return{x:Math.cos(a),y:Math.sin(a)}}
 const o=slabOutline(s);if(!o)return{x:1,y:0};let bi=0,bl=0;for(let i=0;i<o.length;i++){const l=V.dist(o[i],o[(i+1)%o.length]);if(l>bl){bl=l;bi=i}}
 const u=V.norm(V.sub(o[(bi+1)%o.length],o[bi])),v=V.perp(u),su=Math.max(...o.map(p=>V.dot(p,u)))-Math.min(...o.map(p=>V.dot(p,u))),sv=Math.max(...o.map(p=>V.dot(p,v)))-Math.min(...o.map(p=>V.dot(p,v)));
 return su<=sv?u:v}
// Bjelkene i plan: senterlinjer [[a,b],...] innenfor omrisset, med jb/2 klaring til kanten
// Bjelkene avbrytes i utsparingene (alle ringene i slabSolids, partall/oddetall), og rutenettet regnes fra det hele omrisset som før
function joistLines(s){if(s.kind!=='bjelkelag')return[];const o=slabOutline(s);if(!o)return[];const d=joistDir(s),n=V.perp(d),L=r=>r.map(p=>[V.dot(p,d),V.dot(p,n)]),loc=L(o);
 const c0=Math.min(...loc.map(p=>p[1]))+s.jb/2,c1=Math.max(...loc.map(p=>p[1]))-s.jb/2,cc=Math.max(100,+s.cc),cs=[];
 for(let c=c0;c<c1-1;c+=cc)cs.push(c);if(c1>c0)cs.push(c1);
 const S=slabSolids(s),rings=S.length===1&&!S[0].holes.length&&S[0].outer===o?[loc]:S.flatMap(x=>[x.outer,...x.holes]).map(L);
 const G=(a,c)=>V.add(V.mul(d,a),V.mul(n,c)),out=[];for(const c of cs)for(const[a,b]of scanRings(rings,c,false))out.push([G(a,c),G(b,c)]);return out}
