/* ================= Tegningsark: plan, snitt og fasader til byggesøknad =================
 Visningene lages som enkle tegneelementer i modellmål (x høyre, y opp):
  {t:'l',a,b,w,ly,dash}  linje        {t:'p',rings,w,fill,ly,dash,open,parts}  flate/omriss
  {t:'t',p,s,h,ang,al,bold,ly}  tekst (h i modellmål, al = l/c/r, p = grunnlinjen)
 Arket plasserer visningene på papir (mm, y ned). SVG, PDF og DXF skrives fra de samme elementene. */
const LW={cut:0.5,vis:0.25,thin:0.13,ground:0.5,frame:0.5};
const DASH={dash:[2.5,1.2],dashdot:[6,1,0.8,1]};
const POCHE='#c8c8c8';
// Helvetica-bredder (1/1000 em) for å plassere tekst likt i SVG, PDF og DXF
const HW=(()=>{const w=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
 667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,
 556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],m={};
 w.forEach((x,i)=>m[String.fromCharCode(32+i)]=x);return Object.assign(m,{'æ':889,'ø':611,'å':556,'Æ':1000,'Ø':778,'Å':667,'²':333,'°':400,'±':584,'×':584,'é':556})})();
const textW=(s,h,b)=>[...String(s)].reduce((a,c)=>a+(HW[c]||556),0)/1000*h*(b?1.06:1);
const mm2=n=>(Math.round(n*100)/100).toString();
const kdec=(v,d=2)=>v.toFixed(d).replace('.',',');

function mkDraw(){const L=[];return{L,
 line(a,b,w,ly,dash){L.push({t:'l',a,b,w,ly,dash})},
 poly(rings,o){L.push({t:'p',rings,...o})},
 // linjeskift (\n): én tekst per linje, 1,4 × høyden under hverandre (vinkelrett på teksten), så skjerm, PDF og DXF viser det likt
 text(p,s,h,o={}){const a=(o.ang||0)*D2R;String(s).split('\n').forEach((t,i)=>L.push({t:'t',p:i?[p[0]+Math.sin(a)*i*1.4*h,p[1]-Math.cos(a)*i*1.4*h]:p,s:t,h,ang:0,al:'l',ly:'TEKST',...o}))}}}
const pt=p=>[p.x,p.y];

/* ---------- Geometrihjelpere ---------- */
function clipHalf(P,f){const out=[];for(let i=0;i<P.length;i++){const A=P[i],B=P[(i+1)%P.length],fa=f(A),fb=f(B);if(fa>=0)out.push(A);
 if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb);out.push({x:A.x+(B.x-A.x)*t,y:A.y+(B.y-A.y)*t})}}return out}
function segT(A,B,P,Q){const rx=B[0]-A[0],ry=B[1]-A[1],sx=Q[0]-P[0],sy=Q[1]-P[1],den=rx*sy-ry*sx;if(Math.abs(den)<1e-12)return null;
 const qx=P[0]-A[0],qy=P[1]-A[1],t=(qx*sy-qy*sx)/den,u=(qx*ry-qy*rx)/den;return t>1e-9&&t<1-1e-9&&u>=-1e-9&&u<=1+1e-9?t:null}
function inRings(x,y,rings){let c=false;for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
function ringArea2(r){let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=(r[j][0]+r[i][0])*(r[j][1]-r[i][1]);return a/2}
function unionRings(list){if(!list.length)return[];
 try{return polygonClipping.union(...list.map(r=>[[...r,r[0]]])).flatMap(p=>p.map(r=>r.slice(0,-1)))}catch(e){return list}}
// Hovedretninger for bygget: u langs mønet (eller lengste yttervegg), v på tvers
function mainAxis(){const wr=M.roofs.filter(r=>r.ridge),r=wr.length?wr.reduce((p,q)=>roofFrame(q).L>roofFrame(p).L?q:p):M.roofs.find(r=>(r.walls||[]).some(W))||M.roofs[0];let a=0;
 if(r)a=r.ang;else{const ws=M.walls.filter(w=>T(w).ext&&wlen(w)>1),b=(ws.length?ws:M.walls).reduce((p,w)=>!p||wlen(w)>wlen(p)?w:p,null);if(b){const d=wdir(b);a=Math.atan2(d.y,d.x)}}
 const u={x:Math.cos(a),y:Math.sin(a)};return{u,v:V.perp(u)}}
// Ytterkanter for bygget, eventuelt bare én etasje (lv)
function bldExtents(ax,lv){const inL=e=>!lv||lvlOf(e)===lv,ws=M.walls.filter(w=>inL(w)&&T(w).ext&&wlen(w)>1),pts=(ws.length?ws:M.walls.filter(w=>inL(w)&&wlen(w)>1)).flatMap(wallPoly);if(!pts.length)return null;
 const E={a0:1e18,a1:-1e18,b0:1e18,b1:-1e18};const add=(p,o)=>{const a=V.dot(p,ax.u),b=V.dot(p,ax.v);o.a0=Math.min(o.a0,a);o.a1=Math.max(o.a1,a);o.b0=Math.min(o.b0,b);o.b1=Math.max(o.b1,b)};
 pts.forEach(p=>add(p,E));const R={...E};M.roofs.filter(inL).forEach(r=>roofOutline(roofFrame(r)).forEach(p=>add(p,R)));M.posts.filter(inL).forEach(p=>add(p,R));
 // utvendige trapper (plattformen og løpet utenfor veggen): de automatiske målkjedene legges utenfor dem
 (M.stairs||[]).filter(st=>inL(st)&&st.kind==='ute').forEach(st=>stairGeom(st).outline.forEach(p=>add(p,R)));return{...E,R}}

/* ---------- Modellen som flater i 3D (for fasader og snitt) ---------- */
// look: retningen man ser i (plan). Runde stolper og piper tegnes som bokser vendt mot betrakteren.
// opt.pattern og opt.furn brukes bare av fasadene: snittet tegnes uten kledningsmønster og møbler (JLo 9. desember 2026).
function sceneFaces(look,opt={}){const faces=[],lines=[],P3=(p,z)=>[p.x,p.y,z],rt={x:look.y,y:-look.x};
 // fundament: prismer med hull. I fasadene vises bare det som er over terreng.
 // dekker er også prismer: betong (slabC) og bjelkelag (slabB) fylles i snittet, hver med sin farge
 const prisms=[...M.found.flatMap(f=>foundSolids(f).map(s=>[f,s,'found'])),...M.slabs.flatMap(sl=>slabSolids(sl).map(s=>[sl,s,sl.kind==='betong'?'slabC':'slabB']))];
 for(const[f,s,grp]of prisms){const z0=opt.above&&grp==='found'?Math.max(s.z0,M.site.ground):s.z0,z1=s.z1;if(z1-z0<1)continue;const o={id:f.id,grp,solid:true},rs=[s.outer,...s.holes];
  faces.push({rings:rs.map(r=>r.map(p=>P3(p,z0))),...o},{rings:rs.map(r=>r.map(p=>P3(p,z1))),...o});
  for(const r of rs)for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];faces.push({rings:[[P3(a,z0),P3(b,z0),P3(b,z1),P3(a,z1)]],...o})}}
 const prism=(ring2,ua,ub,map,o)=>{faces.push({rings:[ring2.map(q=>map(ua,q))],...o},{rings:[ring2.map(q=>map(ub,q))],...o});
  for(let i=0;i<ring2.length;i++){const q0=ring2[i],q1=ring2[(i+1)%ring2.length];faces.push({rings:[[map(ua,q0),map(ua,q1),map(ub,q1),map(ub,q0)]],...o})}};
 for(const w of M.walls){const pr=wallProfile(w);if(!pr)continue;const{t,d,n,parts,rmF,rmB}=pr,o={id:w.id,grp:'wall',solid:true};
  const fr=(s,z)=>P3(V.add(V.add(w.a,V.mul(d,rmF(s))),V.mul(n,t/2)),z),bk=(s,z)=>P3(V.add(V.add(w.a,V.mul(d,rmB(s))),V.mul(n,-t/2)),z);
  const hr=h=>[[h[0],h[2]],[h[1],h[2]],[h[1],h[3]],[h[0],h[3]]];
  // bitene av veggen (flere når en åpning uten dør går i full høyde, wallProfile)
  for(const{P:Pts,holes}of parts){
  faces.push({rings:[Pts.map(q=>fr(...q)),...holes.map(h=>hr(h).map(q=>fr(...q)))],...o},{rings:[Pts.map(q=>bk(...q)),...holes.map(h=>hr(h).map(q=>bk(...q)))],...o});
  for(const ring of[Pts,...holes.map(hr)])for(let i=0;i<ring.length;i++){const[a0,b0]=ring[i],[a1,b1]=ring[(i+1)%ring.length];faces.push({rings:[[fr(a0,b0),fr(a1,b1),bk(a1,b1),bk(a0,b0)]],...o})}}
  // åpning uten dør: ingen karmflate og ingen streker, hullet i veggen gir omrisset (og det bak synes gjennom)
  for(const op of M.openings.filter(x=>x.wall===w.id&&!isGap(x))){const g=openGeom(op,w),z0=lvlZ(w)+op.sill,Wd=op.width,Hd=op.height,nn=g.nC+g.os*g.fd/2;
   const Q=(x,y)=>P3(V.add(V.add(w.a,V.mul(d,g.sOf(x))),V.mul(n,nn)),z0+y),rect=(x0,y0,x1,y1)=>[Q(x0,y0),Q(x1,y0),Q(x1,y1),Q(x0,y1)];
   faces.push({rings:[rect(0,0,Wd,Hd)],id:op.id,grp:'open',solid:false});
   const R=(x0,y0,x1,y1,ly='SYNLIG')=>{const r=rect(x0,y0,x1,y1);for(let i=0;i<4;i++)lines.push({a:r[i],b:r[(i+1)%4],ly})};
   if(op.kind==='window'){const L=winLayout(op.win||WIN_DEF,Wd,Hd,op.hand);R(0,0,Wd,Hd);L.S.forEach(s=>R(s.x0,s.y0,s.x1,s.y1));L.bars.forEach(b=>R(b.x0,b.y0,b.x1,b.y1,'TYNN'));
    L.sym.forEach(([x0,y0,x1,y1])=>lines.push({a:Q(x0,y0),b:Q(x1,y1),ly:'SYMBOL',dash:'dash'}))}
   else{const f=60,st=op.door?.style||'tett';R(0,0,Wd,Hd);R(f,0,Wd-f,Hd-f);
    if(st==='glass'&&Wd>400)R(f+120,Hd*0.5,Wd-f-120,Hd-f-150,'TYNN');
    if(st==='snipp'&&Wd>400){const lock=op.hand==='R'?op.offset-Wd/2:op.offset+Wd/2,dir=op.hand==='R'?1:-1,a=lock+dir*(f+110),b=a+dir*150,xs=[a,b].map(s=>Wd/2+g.os*(op.offset-s));R(Math.min(...xs),350,Math.max(...xs),Hd-f-250,'TYNN')}
    if(st==='fylling'&&Wd>400){R(f+110,180,Wd-f-110,Hd*0.45,'TYNN');R(f+110,Hd*0.52,Wd-f-110,Hd-f-160,'TYNN')}}}}
 for(const r of M.roofs){const F=roofFrame(r),S=roofSection(r,F),map=(u,[v,z])=>P3(P2(F,u,v),z),cg=roofCutOf(r);
  // fløy skåret mot andre fløyer: flatene fra roofGeo (gavltrekant uten vegger bare på frie gavlender)
  if(cg){for(const f of roofFaces3(cg))faces.push({rings:f.rings,id:r.id,grp:'roof',solid:true,wing:1,...(cg.soft&&cg.soft.length?{soft:cg.soft}:{})});
   if(!(r.walls||[]).some(W)&&S.gable){const E=gableEnds(r,F);if(E[0])prism(S.gable,0,150,map,{id:r.id+'g1',grp:'wall',solid:true});if(E[1])prism(S.gable,F.L-150,F.L,map,{id:r.id+'g2',grp:'wall',solid:true})}continue}
  prism(S.sec,-F.g1,F.L+F.g2,map,{id:r.id,grp:'roof',solid:true});
  if(!(r.walls||[]).some(W)&&S.gable){prism(S.gable,0,150,map,{id:r.id+'g1',grp:'wall',solid:true});prism(S.gable,F.L-150,F.L,map,{id:r.id+'g2',grp:'wall',solid:true})}}
 // kledning og tekking som tynne streker på flatene (skjules der andre deler ligger foran)
 const pm=opt.pattern||'off';if(pm!=='off'){for(const w of M.walls)for(const[a,b]of wallPatternSegs(w,pm))lines.push({a,b,ly:'MONSTER'});
  for(const r of M.roofs)for(const[a,b]of roofPatternSegs(r,pm))lines.push({a,b,ly:'MONSTER'})}
 // trapper: hver del (løp, repos, plattform, vanger, trinn) er profilen (s langs delen, z opp) trukket ut over bredden
 for(const st of M.stairs){const S=stairParts(st);if(!S)continue;for(const q of S.parts)prism(q.prof.map(([u,z])=>[u,z]),q.u1,q.u0,(v,[u,z])=>P3(V.add(V.add(q.o,V.mul(q.d,u)),V.mul(q.nn,v)),q.z+z),{id:st.id,grp:'stair',solid:true})}
 // møbler (bare fasadene, når det er slått på med setSheet furnSec): bokser og omriss fra høyden over gulvet, tynne streker
 if(opt.furn)for(const f of M.furn){const L=FURN[f.type];if(!L)continue;const tf=furnTf(f),z=lvlZ(f)+(+f.z||0),o={id:f.id,grp:'furn',solid:true,ly:'TYNN'};
  const P=(zz,[x,y])=>{const g=tf([x,y]);return P3(g,zz)};
  if(f.type==='egen'){const loc=furnLocal(f);prism(loc,z,z+f.h,(zz,q)=>P(zz,q),o);continue}
  for(const[x0,y0,z0,x1,y1,z1]of L.box(f.w,f.d,f.h)){if(x1-x0<1||y1-y0<1||z1-z0<1)continue;prism([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],z+z0,z+z1,(zz,q)=>P(zz,q),o)}}
 for(const p of M.posts){if(p.z1-p.z0<1)continue;const round=p.kind==='pipe'?!p.sq:p.round,a=p.ang*D2R,ax=round?rt:{x:Math.cos(a),y:Math.sin(a)},ay=V.perp(ax);
  const hw=(p.kind==='pipe'?p.dia:p.w)/2,hd=(p.kind==='pipe'?p.dia:(round?p.w:p.d))/2,cn=[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([x,y])=>[x,y]);
  prism(cn,lvlZ(p)+p.z0,lvlZ(p)+p.z1,(z,[x,y])=>P3(V.add(p,V.add(V.mul(ax,x),V.mul(ay,y))),z),{id:p.id,grp:'post',solid:true})}
 return{faces,lines}}

/* ---------- Skjulte linjer: synlige deler av alle kanter i en ortografisk visning ---------- */
// cutD: bare det som ligger bak snittplanet tas med (dybde D = avstand mot betrakteren)
function hlr(sc,look,cutD){const e={x:-look.x,y:-look.y},rt={x:look.y,y:-look.x},pj=p=>[p[0]*rt.x+p[1]*rt.y,p[2],p[0]*e.x+p[1]*e.y,0];
 const clipR=r=>{if(cutD==null)return r;const out=[];for(let i=0;i<r.length;i++){const A=r[i],B=r[(i+1)%r.length],ga=cutD-A[2],gb=cutD-B[2];if(ga>=0)out.push(A);
  if((ga>=0)!==(gb>=0)){const t=ga/(ga-gb);out.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,cutD,1])}}return out};
 const occ=[],edges=new Map(),softP=new Map(),pjS=S=>{if(!softP.has(S))softP.set(S,S.map(([a,b])=>[pj(a),pj(b)]));return softP.get(S)};
 const key=p=>p[0].toFixed(1)+','+p[1].toFixed(1)+','+p[2].toFixed(1);
 const addEdge=(A,B,ly,dash,wg)=>{if(Math.hypot(B[0]-A[0],B[1]-A[1])<0.05)return;const k1=key(A),k2=key(B),k=(k1<k2?k1+'|'+k2:k2+'|'+k1)+(dash||'');if(!edges.has(k))edges.set(k,{A,B,ly,dash,wg})};
 for(const f of sc.faces){const rings=f.rings.map(r=>clipR(r.map(pj))).filter(r=>r.length>=3);if(!rings.length)continue;
  // sømmer mellom flater i samme plan fra to fløyer (soft) gir ingen strek
  const sp=f.soft?pjS(f.soft):null;
  for(const r of rings)for(let i=0;i<r.length;i++){const A=r[i],B=r[(i+1)%r.length];if(!(A[3]&&B[3])&&!(sp&&onSoft(A,B,sp)))addEdge(A,B,f.ly||'SYNLIG',undefined,f.wing)}
  const o=rings[0];let nx=0,ny=0,nd=0;for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length];nx+=(a[1]-b[1])*(a[2]+b[2]);ny+=(a[2]-b[2])*(a[0]+b[0]);nd+=(a[0]-b[0])*(a[1]+b[1])}
  const nn=Math.hypot(nx,ny,nd);if(nn<1e-9||Math.abs(nd)<1e-6*nn)continue;
  const bb=[1e18,1e18,-1e18,-1e18];for(const p of o){bb[0]=Math.min(bb[0],p[0]);bb[1]=Math.min(bb[1],p[1]);bb[2]=Math.max(bb[2],p[0]);bb[3]=Math.max(bb[3],p[1])}
  occ.push({rings,bb,dz:(X,Y)=>o[0][2]-(nx*(X-o[0][0])+ny*(Y-o[0][1]))/nd})}
 for(const l of sc.lines){let A=pj(l.a),B=pj(l.b);if(cutD!=null){const ga=cutD-A[2],gb=cutD-B[2];if(ga<0&&gb<0)continue;if(ga<0||gb<0){const t=ga/(ga-gb),C=[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,cutD,1];if(ga<0)A=C;else B=C}}addEdge(A,B,l.ly,l.dash)}
 const out=[],seen=new Set();
 for(const{A,B,ly,dash,wg}of edges.values()){const x0=Math.min(A[0],B[0]),x1=Math.max(A[0],B[0]),y0=Math.min(A[1],B[1]),y1=Math.max(A[1],B[1]);
  const cand=occ.filter(o=>o.bb[0]<=x1+0.1&&o.bb[2]>=x0-0.1&&o.bb[1]<=y1+0.1&&o.bb[3]>=y0-0.1),ts=[0,1];
  for(const o of cand)for(const r of o.rings)for(let i=0;i<r.length;i++){const t=segT(A,B,r[i],r[(i+1)%r.length]);if(t!=null)ts.push(t)}
  ts.sort((a,b)=>a-b);let run=null;
  // en strek fra skårne fløyer som allerede er med (kilrenna kommer fra begge fløyene), tas med én gang
  const push=()=>{const P=t=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t],a=P(run[0]),b=P(run[1]);if(wg){const k=[a,b].map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).sort().join('|')+ly;if(seen.has(k))return;seen.add(k)}out.push({a,b,ly,dash})};
  for(let i=0;i+1<ts.length;i++){const t0=ts[i],t1=ts[i+1];if(t1-t0<1e-7)continue;const tm=(t0+t1)/2,X=A[0]+(B[0]-A[0])*tm,Y=A[1]+(B[1]-A[1])*tm,Dm=A[2]+(B[2]-A[2])*tm;
   const hid=cand.some(o=>X>=o.bb[0]&&X<=o.bb[2]&&Y>=o.bb[1]&&Y<=o.bb[3]&&o.dz(X,Y)>Dm+0.5&&inRings(X,Y,o.rings));
   if(!hid){if(run&&Math.abs(run[1]-t0)<1e-9)run[1]=t1;else{if(run)push();run=[t0,t1]}}}
  if(run)push()}
 return out}
// Snittflater: der snittplanet skjærer de lukkede delene (vegger, tak, stolper), samlet per gruppe
function cutSection(sc,look,cutD){const e={x:-look.x,y:-look.y},rt={x:look.y,y:-look.x},pj=p=>[p[0]*rt.x+p[1]*rt.y,p[2],p[0]*e.x+p[1]*e.y];
 const segsBy={},glass=[];
 for(const f of sc.faces){const pts=[];for(const r0 of f.rings){const r=r0.map(pj);for(let i=0;i<r.length;i++){const A=r[i],B=r[(i+1)%r.length];
  if((A[2]-cutD)*(B[2]-cutD)<0){const t=(cutD-A[2])/(B[2]-A[2]);pts.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t])}}}
  if(pts.length<2)continue;let far=pts[0],fd=-1;for(const p of pts){const d=Math.hypot(p[0]-pts[0][0],p[1]-pts[0][1]);if(d>fd){fd=d;far=p}}
  const dx=far[0]-pts[0][0],dy=far[1]-pts[0][1];pts.sort((p,q)=>(p[0]*dx+p[1]*dy)-(q[0]*dx+q[1]*dy));
  for(let i=0;i+1<pts.length;i+=2){if(f.solid)(segsBy[f.id]||(segsBy[f.id]={grp:f.grp,s:[]})).s.push([pts[i],pts[i+1]]);else glass.push([pts[i],pts[i+1]])}}
 const K=p=>Math.round(p[0]*20)+','+Math.round(p[1]*20),groups={};
 for(const{grp,s}of Object.values(segsBy)){const used=new Array(s.length).fill(false),at=new Map();
  s.forEach((g,i)=>g.forEach(p=>{const k=K(p);if(!at.has(k))at.set(k,[]);at.get(k).push(i)}));
  for(let i=0;i<s.length;i++){if(used[i])continue;used[i]=true;const ring=[s[i][0],s[i][1]],k0=K(s[i][0]);let cur=s[i][1],ok=false;
   for(let n=0;n<s.length;n++){if(K(cur)===k0){ok=true;break}const j=(at.get(K(cur))||[]).find(j=>!used[j]);if(j==null)break;used[j]=true;const nx=K(s[j][0])===K(cur)?s[j][1]:s[j][0];ring.push(nx);cur=nx}
   if(ok){ring.pop();if(ring.length>=3&&Math.abs(ringArea2(ring))>1)(groups[grp]||(groups[grp]=[])).push(ring)}}}
 for(const g in groups)groups[g]=unionRings(groups[g]);
 return{groups,glass}}

/* ---------- Mål, koter og symboler ---------- */
// Målkjede langs retning d (enhetsvektor). Punktene P projiseres på mållinjen som ligger i avstand lineC langs n=perp(d).
function dimChain(D,k,P,d,lineC){let ang=Math.atan2(d.y,d.x);if(ang>Math.PI/2+1e-6){ang-=Math.PI;d=V.mul(d,-1)}if(ang<=-Math.PI/2+1e-6){ang+=Math.PI;d=V.mul(d,-1)}
 const n=V.perp(d),pts=P.map(p=>({p,s:V.dot(p,d)})).sort((a,b)=>a.s-b.s),onL=s=>V.add(V.mul(d,s),V.mul(n,lineC));
 const u=[];for(const q of pts)if(!u.length||q.s-u[u.length-1].s>1)u.push(q);if(u.length<2)return;
 // hjelpelinjer: fra litt utenfor punktet til litt forbi mållinjen
 for(const q of u){const c=V.dot(q.p,n),sg=Math.sign(lineC-c)||1;if(Math.abs(lineC-c)>1.5*k)D.line(pt(V.add(q.p,V.mul(n,sg*1.5*k))),pt(V.add(onL(q.s),V.mul(n,sg*1.5*k))),LW.thin,'MAAL')}
 D.line(pt(onL(u[0].s-2*k)),pt(onL(u[u.length-1].s+2*k)),LW.thin,'MAAL');
 const tk=V.mul(V.norm(V.add(d,n)),1.1*k);for(const q of u){const c=onL(q.s);D.line(pt(V.sub(c,tk)),pt(V.add(c,tk)),LW.vis,'MAAL')}
 const h=2*k;let lift=0;
 for(let i=0;i+1<u.length;i++){const L=u[i+1].s-u[i].s,s=String(Math.round(L)),tw=textW(s,h);lift=tw>L-0.6*k?(lift?0:1.1*h):0;
  D.text(pt(V.add(onL((u[i].s+u[i+1].s)/2),V.mul(n,0.8*k+lift))),s,h,{ang:ang/D2R,al:'c',ly:'MAAL'})}}
function koteTxt(z){const K=String(M.sheet.kote||'').replace(',','.');if(K!==''&&isFinite(+K))return'c+'+kdec(+K+z/1000);return Math.abs(z)<0.5?'±0,00':(z>0?'+':'-')+kdec(Math.abs(z)/1000)}
// Koter: gulv i hver etasje, gesims og møne, terreng
function levels(){const L=M.levels.map((l,i)=>({z:l.z,n:M.levels.length>1?'Gulv '+l.name:'Gulv'}));
 for(const r of M.roofs){const F=roofFrame(r),S=roofSection(r,F),a=(r.kind==='flat'?0:r.pitch)*D2R,g=F.H+r.thick/Math.cos(a);L.push({z:g,n:'Gesims'});if(r.kind!=='flat')L.push({z:S.top,n:r.kind==='gable'?'Møne':'Topp tak'})}
 L.push({z:M.site.ground,n:'Terreng'});const out=[];for(const l of L.sort((a,b)=>b.z-a.z))if(!out.some(o=>Math.abs(o.z-l.z)<30))out.push(l);return out}
// Kotene står fra øverst og ned. Ligger to høyder så nær at tekstene ville gått i hverandre, flyttes den nederste teksten ned.
// above: bare høyder fra terrenget og opp (fasadene med kjeller, der det som er under terreng er skjult)
function koteMarks(D,k,x,above){let prev=Infinity;for(const l of levels()){if(above&&l.z<(+M.site.ground||0)-1)continue;const y=l.z,ty=Math.min(y+0.7*k,prev-2.7*k);prev=ty;D.line([x,y],[x+18*k,y],LW.thin,'MAAL');
 D.poly([[[x+3*k,y],[x+1.8*k,y+2*k],[x+4.2*k,y+2*k]]],{fill:'#000',w:0,ly:'MAAL'});D.text([x+5*k,ty],koteTxt(l.z)+' '+l.n,2*k,{ly:'MAAL'})}}
// cut: intervaller (vannrett i visningen) der terrenglinja ikke tegnes (inne i en kjeller i snittet)
function terrain(D,x0,x1,cut){const g=M.site.ground;let x=x0;
 for(const[a,b]of(cut||[]).slice().sort((p,q)=>p[0]-q[0])){if(b<=x||a>=x1)continue;if(a>x)D.line([x,g],[a,g],LW.ground,'TERRENG');x=Math.max(x,b)}
 if(x<x1)D.line([x,g],[x1,g],LW.ground,'TERRENG')}
// Med kjeller stopper terrenglinja i snittet ved ytterflaten av kjellerveggene (9. desember 2026): der snittlinjen går gjennom fotavtrykket
// av et bygg i en etasje med gulvet under terreng, tegnes ikke terrenget. Uten kjeller er linja som før.
function terrainCut(c){const g=+M.site.ground||0,rt={x:c.f.y,y:-c.f.x},X=s=>V.dot(V.add(c.C,V.mul(c.t,s)),rt),out=[];
 for(const l of M.levels){if(!(l.z<-0.5&&l.z<g))continue;
  for(const ws of buildingsOn(l.id)){let fp=null;try{fp=footprint(ws)}catch(e){}if(!fp||fp.length<3)continue;
   const ts=[];for(let i=0;i<fp.length;i++){const a=fp[i],b=fp[(i+1)%fp.length],d=V.sub(b,a),I=inter(c.C,c.t,a,d);if(!I)continue;
    const u=V.dot(V.sub(I,a),d)/Math.max(1e-9,V.dot(d,d));if(u>=-1e-6&&u<=1+1e-6)ts.push(V.dot(V.sub(I,c.C),c.t))}
   ts.sort((p,q)=>p-q);for(let i=0;i+1<ts.length;i++){if(ts[i+1]-ts[i]<0.5)continue;if(inPoly(V.add(c.C,V.mul(c.t,(ts[i]+ts[i+1])/2)),fp)){const xa=X(ts[i]),xb=X(ts[i+1]);out.push([Math.min(xa,xb),Math.max(xa,xb)])}}}}
 return out}

/* ---------- Påtegning på arket: egne mål, merknader med pil og fritekst ----------
 Ligger i M.annots med view (plan, snitt, fasade-<retning>) og koordinater i visningens modellmål. h = tekststørrelse i mm på papiret. */
function drawAnnots(D,k,vk){for(const n of M.annots)if(n.view===vk)drawAnnot(D,k,n)}
function drawAnnot(D,k,n){{const i0=D.L.length,h=n.h*k;
 if(n.kind==='text')D.text([n.p.x,n.p.y],n.s,h);
 else if(n.kind==='note'){const P=n.p,Q=n.q,u=V.norm(V.sub(P,Q)),r=V.perp(u),bs=V.sub(P,V.mul(u,2.6*k));D.line(pt(Q),pt(bs),LW.thin,'TEKST');
  D.poly([[pt(P),pt(V.add(bs,V.mul(r,0.9*k))),pt(V.sub(bs,V.mul(r,0.9*k)))]],{fill:'#000',w:0,ly:'TEKST'});const right=Q.x>=P.x;
  D.text([Q.x+(right?1:-1)*1*k,Q.y-0.35*h+(String(n.s).split('\n').length-1)*0.7*h],n.s,h,{al:right?'l':'r'})}
 else if(ANN_FIGS.includes(n.kind))annFig(D,n,k);
 else{const d=annDir(n);if(V.dist(n.a,n.b)>1&&Math.abs(V.dot(V.sub(n.b,n.a),d))>1)dimChain(D,k,[n.a,n.b],d,V.dot(n.a,V.perp(dimDir(d)))+n.off)}
 for(const it of D.L.slice(i0))it.ann=n.id}}
// Figurer på arket (10. desember 2026): linje a til b, firkant med hjørnene a og b (rett i visningen), sirkel med midtpunkt a gjennom b,
// friform (poly) gjennom pts. Firkant, sirkel og friform kan være dekkende (hvit fyll, cover: også i DXF) eller ha skravur (45°, 2 mm på arket).
function annFig(D,n,k=1){const o={w:LW.vis,ly:'SYMBOL'};if(n.kind==='line'){D.line(pt(n.a),pt(n.b),LW.vis,'SYMBOL');return}
 const r=figRing(n);if(!r||r.length<2)return;if(n.open||r.length<3){D.poly([r],{...o,open:true});return}
 if(n.fill==='white'){o.fill='#ffffff';o.cover=1}if(n.fill&&n.edge===0)o.w=0;D.poly([r],o);
 if(n.fill==='hatch')for(const[a,b]of hatchSegs(r,2*k)){D.line(a,b,LW.thin,'SKRAVUR');D.L[D.L.length-1].hatch=1}}
function figRing(n){if(n.kind==='poly')return(n.pts||[]).map(pt);const a=n.a,b=n.b;if(!a||!b)return null;
 if(n.kind==='rect')return[[a.x,a.y],[b.x,a.y],[b.x,b.y],[a.x,b.y]];const r=V.dist(a,b);return Array.from({length:64},(_,i)=>[a.x+Math.cos(i/64*2*Math.PI)*r,a.y+Math.sin(i/64*2*Math.PI)*r])}
// Skravur: linjer på 45° med avstand sp, klippet til ringen (partall-regelen, så friform som krysser seg selv blir riktig nok)
function hatchSegs(r,sp){const s=Math.SQRT1_2,pr=p=>(p[1]-p[0])*s,al=p=>(p[0]+p[1])*s,ts=r.map(pr),lo=Math.min(...ts),hi=Math.max(...ts),out=[];
 if(!(sp>0)||(hi-lo)/sp>3000)return out;
 for(let c=Math.floor(lo/sp)*sp+sp/2;c<hi;c+=sp){const xs=[];
  for(let i=0;i<r.length;i++){const A=r[i],B=r[(i+1)%r.length],ta=pr(A)-c,tb=pr(B)-c;if((ta>0)!==(tb>0)){const t=ta/(ta-tb);xs.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t])}}
  xs.sort((p,q)=>al(p)-al(q));for(let i=0;i+1<xs.length;i+=2)out.push([xs[i],xs[i+1]])}
 return out}
const facadeKey=e=>'fasade-'+compass(e);
// Materialtekster for hver fasade: kledningen på den lengste veggen mot betrakteren (pil der det ikke er åpninger)
// og tekkingen på taket (pil på den synlige takflaten). Tekstene står til venstre for bygget.
function materialNotes(){const ax=mainAxis(),out=[],ext=M.walls.filter(w=>T(w).ext&&wlen(w)>1);if(!ext.length)return out;
 for(const e of[V.mul(ax.v,-1),ax.u,ax.v,V.mul(ax.u,-1)]){const look=V.mul(e,-1),rt={x:look.y,y:-look.x},X=p=>V.dot(p,rt),vk=facadeKey(e),x0=Math.min(...ext.flatMap(w=>wallPoly(w).map(X)));
  const w=ext.filter(w=>V.dot(V.mul(V.perp(wdir(w)),outSign(w)),e)>0.7&&cladOf(w)!=='ingen').sort((a,b)=>wlen(b)-wlen(a))[0];
  if(w){const ops=M.openings.filter(o=>o.wall===w.id),L=wlen(w),d=wdir(w),at=s=>V.add(V.add(w.a,V.mul(d,s)),V.mul(V.perp(d),outSign(w)*T(w).t/2));
   // pilen peker på veggen så nær teksten (venstre side i visningen) som mulig, utenom åpningene
   const cand=[0.12,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.88].map(f=>L*f).filter(ss=>!ops.some(o=>Math.abs(ss-o.offset)<o.width/2+150));
   const s=(cand.length?cand:[L*0.12]).reduce((a,b)=>X(at(b))<X(at(a))?b:a),q=at(s),B=w.base||0,z=lvlZ(w)+B+Math.min(1000,(w.height-B)*0.4);
   out.push({view:vk,kind:'note',p:{x:r1(X(q)),y:r1(z)},q:{x:r1(x0-600),y:r1(z+700)},s:CLAD[cladOf(w)].name,h:2.5})}
  for(const r of M.roofs){const F=roofFrame(r),S=roofSection(r,F);let best=null,bd=-1e18;
   // den synlige takflaten (nærmest betrakteren), og der på punktet nærmest teksten
   // en valmende: punktet midt mellom raftet i enden og grata (ellers peker pilen på takfoten)
   for(const[A,B]of roofTopEdges(r,S)){const vm=(A[0]+B[0])/2,dm=Math.min(vm+F.eo,F.W+F.eo-vm)/2;for(const u of[F.va?-F.g1+dm:-F.g1+1,F.L*0.15,F.L*0.3,F.L*0.7,F.L*0.85,F.vb?F.L+F.g2-dm:F.L+F.g2-1]){const p=P2(F,u,vm),z=F.va||F.vb?roofTopAt(r,F,p):(A[1]+B[1])/2,dd=Math.round(V.dot(p,e)/50)*50-X(p)*1e-5-(u<0||u>F.L?0.5:0);if(dd>bd){bd=dd;best={p,z}}}}
   if(best)out.push({view:vk,kind:'note',p:{x:r1(X(best.p)),y:r1(best.z)},q:{x:r1(x0-600),y:r1(S.top+400)},s:(ROOF_MATS[r.mat]?.name||'Tak')+(r.kind==='flat'?'':', '+dec(r.pitch)+'°'),h:2.5})}}
 return out}
// Målretning: h vannrett, v loddrett (høyder i snitt og fasader), a langs punktene
const annDir=n=>n.mode==='h'?{x:1,y:0}:n.mode==='v'?{x:0,y:1}:V.norm(V.sub(n.b,n.a));
const annNrm=n=>V.perp(dimDir(annDir(n)));
// Som i CAD: står mållinjen over eller under punktene blir målet vannrett, til siden blir det loddrett, ellers langs punktene
function autoDimMode(a,b,c){const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),y0=Math.min(a.y,b.y),y1=Math.max(a.y,b.y);if(x1-x0<1||y1-y0<1)return'a';
 const ox=c.x<x0?x0-c.x:c.x>x1?c.x-x1:0,oy=c.y<y0?y0-c.y:c.y>y1?c.y-y1:0;if(!ox&&!oy)return'a';return oy>=ox?'h':'v'}

/* ---------- Visninger ---------- */
// simple: bare bygningsdelene og romtekstene (uten mål, snittmarkering, nordpil og påtegning), til plan-DXF i 1:1
// Farge (setSheet color, ikke i plan-DXF i 1:1): veggene fylles med fargen til veggtypen, søyler i tre og møbler lyse. Ellers svart-hvitt som før.
const COL_POST='#c9a36a';
function viewPlan(k,simple,lv=LG()){const PL=kk=>M[kk].filter(e=>lvlOf(e)===lv);const D=mkDraw(),pieces=[],col=!simple&&!!M.sheet.color,byCol=new Map();
 for(const w of PL('walls')){if(wlen(w)<1)continue;const P=wallPoly(w),d=wdir(w),sv=p=>V.dot(V.sub(p,w.a),d),ops=PL('openings').filter(o=>o.wall===w.id).map(o=>[o.offset-o.width/2,o.offset+o.width/2]).sort((a,b)=>a[0]-b[0]);
  let cur=-1e9;const iv=[];for(const[a,b]of ops){iv.push([cur,a]);cur=Math.max(cur,b)}iv.push([cur,1e9]);
  for(const[a,b]of iv){if(b-a<1)continue;const q=clipHalf(clipHalf(P,p=>sv(p)-a),p=>b-sv(p));if(q.length>=3){pieces.push(q.map(pt));if(col){const c=T(w).c||POCHE;if(!byCol.has(c))byCol.set(c,[]);byCol.get(c).push(q.map(pt))}}}}
 if(col)for(const[c,ps]of byCol)D.poly(unionRings(ps),{fill:c,w:LW.cut,ly:'KONTUR',parts:ps,col:1});
 else if(pieces.length)D.poly(unionRings(pieces),{fill:POCHE,w:LW.cut,ly:'KONTUR',parts:pieces});
 for(const o of PL('openings')){const w=W(o.wall);if(!w)continue;const d=wdir(w),n=V.perp(d),t=T(w).t/2,c=V.add(w.a,V.mul(d,o.offset)),h=o.width/2,j1=V.add(c,V.mul(d,-h)),j2=V.add(c,V.mul(d,h));
  const L=(a,b,lw=LW.thin)=>D.line(pt(a),pt(b),lw,'SYNLIG');
  if(o.kind==='window'){L(V.add(j1,V.mul(n,t)),V.add(j2,V.mul(n,t)));L(V.add(j1,V.mul(n,-t)),V.add(j2,V.mul(n,-t)));const g=Math.min(t*0.35,30);
   L(V.add(j1,V.mul(n,g)),V.add(j2,V.mul(n,g)),LW.vis);L(V.add(j1,V.mul(n,-g)),V.add(j2,V.mul(n,-g)),LW.vis);
   const ns=o.win?.sashes||1;for(let i=1;i<ns;i++){const p=V.add(j1,V.mul(d,o.width*i/ns));L(V.add(p,V.mul(n,g)),V.add(p,V.mul(n,-g)))}}
  // åpning uten dør: overkanten over snittet som stiplede linjer i begge veggflatene, ingen når den går helt opp (openThru)
  else if(isGap(o)){if(!openThru(o))for(const sg of[1,-1])D.line(pt(V.add(j1,V.mul(n,sg*t))),pt(V.add(j2,V.mul(n,sg*t))),LW.thin,'SKJULT','dash')}
  else{const sg=o.swing>=0?1:-1,hinge=o.hand==='R'?j2:j1,other=o.hand==='R'?j1:j2,hf=V.add(hinge,V.mul(n,sg*t)),of=V.add(other,V.mul(n,sg*t)),le=V.add(hf,V.mul(n,sg*o.width));
   L(hf,le,LW.vis);const v0=V.sub(le,hf),v1=V.sub(of,hf),a0=Math.atan2(v0.y,v0.x);let da=Math.atan2(v1.y,v1.x)-a0;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;
   const arc=[];for(let i=0;i<=16;i++){const a=a0+da*i/16;arc.push([hf.x+Math.cos(a)*o.width,hf.y+Math.sin(a)*o.width])}D.poly([arc],{w:LW.thin,open:true,ly:'SYNLIG'})}}
 for(const p of postsOn(lv)){const circ=(r,n=28)=>Array.from({length:n},(_,i)=>[p.x+Math.cos(i/n*2*Math.PI)*r,p.y+Math.sin(i/n*2*Math.PI)*r]);
  if(p.kind==='pipe'){const outer=p.sq?postPoly({...p,w:p.dia,d:p.dia}).map(pt):circ(p.dia/2),inner=p.sq?postPoly({...p,w:p.dia*0.6,d:p.dia*0.6}).map(pt):circ(p.dia*0.3);
   D.poly([outer],{fill:'#ffffff',w:LW.cut,ly:'KONTUR'});D.poly([inner],{w:LW.thin,ly:'SYNLIG'})}
  else D.poly([p.round?circ(p.w/2):postPoly(p).map(pt)],{fill:col?COL_POST:POCHE,w:LW.cut,ly:'KONTUR',...(col?{col:1}:{})})}
 // trapper: løpet til plansnittet (1,2 m) heltrukket, trinnene over stiplet med bruddlinje, ganglinje med pil opp, OPP og NED, og opptrinn/inntrinn.
 // Ugjennomsiktige (10. desember 2026): hver trapp har hvit bunn, så den dekker en trapp under. Trappene fra etasjen under først, så de som starter her
 // (stairsOn). Møbler, utsparinger og tekst tegnes etter trappene. I DXF er bunnen ikke med (R12 har ingen dekkende flater).
 for(const st of stairsOn(lv)){const P=stairPlan(st,lv,k),ar=stairArea(st,lv);if(ar&&ar.length>=3)D.poly([ar.map(pt)],{fill:'#ffffff',w:0,ly:'SYMBOL',stair:st.id});
  for(const l of P.l)D.line(pt(l.a),pt(l.b),l.k==='vis'?LW.vis:LW.thin,l.k==='vis'?'SYNLIG':l.k==='thin'?'TYNN':l.k==='hid'?'SKJULT':'SYMBOL',l.k==='hid'||l.k==='hidsym'?'dash':undefined);
  for(const f of P.f)D.poly([f.pts.map(pt)],f.fill?{fill:'#000',w:0,ly:'SYMBOL'}:{w:LW.thin,open:!f.closed,ly:'SYMBOL'});
  for(const t of P.t)D.text([t.p.x+Math.sin(t.ang*D2R)*t.h*0.35,t.p.y-Math.cos(t.ang*D2R)*t.h*0.35],t.s,t.h,{al:'c',ang:t.ang,stair:st.id})}
 for(const f of PL('furn'))for(const q of furnPolys(f))D.poly([q.pts.map(pt)],{w:LW.thin,open:!q.closed,dash:q.dash?'dash':undefined,ly:'INVENTAR',...(col&&q.closed&&!q.dash?{fill:furnColor(f),col:1}:{})});
 // navnet på møblene som har det på (label, standard for egne møbler): 1,8 mm på arket, midt i møbelet, dreid med det
 for(const f of PL('furn'))if(furnLabelOn(f)){const h=1.8*k,a=furnLabelAng(f),c=furnLabelAt(f);D.text([c.x+Math.sin(a*D2R)*h*0.35,c.y-Math.cos(a*D2R)*h*0.35],furnName(f),h,{al:'c',ang:a,ly:'INVENTAR',fu:f.id})}
 // romskille: tynn stiplet linje utenfor veggene, laget ROMSKILLE
 for(const sp of PL('roomSplits'))for(const[a,b]of splitSegs(sp))D.line(pt(a),pt(b),LW.thin,'ROMSKILLE','dash');
 // utsparinger: i gulvet i etasjen omriss med kryss (trappeåpningen og hullet rundt en pipe uten kryss), i taket (dekket over) stiplet
 {const up=M.levels[lvlIdx(lv)+1]?.id;for(const o of M.slabOpenings){const own=lvlOf(o)===lv;if(!own&&(lvlOf(o)!==up||o.stair))continue;const r=openingRing(o);if(!r)continue;
  if(!own){D.poly([r.map(pt)],{w:LW.thin,dash:'dash',ly:'SKJULT'});continue}D.poly([r.map(pt)],{w:LW.vis,ly:'SYNLIG'});
  if(!o.stair&&!o.post&&r.length===4){D.line(pt(r[0]),pt(r[2]),LW.thin,'TYNN');D.line(pt(r[1]),pt(r[3]),LW.thin,'TYNN')}}}
 const kilSeen=new Set(),kilKey=l=>[l.a,l.b].map(p=>Math.round(p.x)+','+Math.round(p.y)).sort().join('|');
 for(const r of PL('roofs')){const F=roofFrame(r),cg=roofCutOf(r);
  // fløy skåret mot andre: ytterkanten (raft og gavl) stiplet, mønet der det synes, kilrenner og grater tynn heltrukket (én gang, begge fløyene har dem)
  if(cg){for(const l of cg.lines)if(l.t==='raft'||l.t==='gavl')D.line(pt(l.a),pt(l.b),LW.thin,'SKJULT','dash');else if(l.t==='mone')D.line(pt(l.a),pt(l.b),LW.thin,'SKJULT','dashdot');
    else if((l.t==='kil'||l.t==='grat')&&!kilSeen.has(kilKey(l))){kilSeen.add(kilKey(l));D.line(pt(l.a),pt(l.b),LW.thin,'TYNN')}continue}
  D.poly([roofOutline(F).map(pt)],{w:LW.thin,dash:'dash',ly:'SKJULT'});
  if(r.kind==='gable')D.line(pt(P2(F,-F.g1,F.W/2)),pt(P2(F,F.L+F.g2,F.W/2)),LW.thin,'SKJULT','dashdot')}
 for(const r of PL('rooms')){const g=roomRegion(r);if(!g)continue;const t=roomTitle(r),h=2.5*k,c=roomLabelAt(r,g);
  if(t)D.text([c.x,c.y+0.25*h],t,h,{al:'c',bold:true,room:r.id});D.text([c.x,c.y-1.15*h],dec(g.area/1e6,1)+' m²',2*k,{al:'c',room:r.id})}
 for(const t of PL('texts'))D.text([t.x+Math.sin(t.ang*D2R)*t.h*0.35,t.y-Math.cos(t.ang*D2R)*t.h*0.35],t.s,t.h,{al:'c',ang:t.ang,tx:t.id});
 if(simple)return D.L;
 const S=M.sheet,ax=mainAxis(),E=bldExtents(ax,lv);
 if(S.schedule)schedTags(D,k,PL('openings'));
 if(E&&S.autoDims)planDims(D,k,ax,E,lv);
 if(S.userDims)for(const m of PL('dims'))if(m.kind==='lin'){const g=linGeom(m);if(g.val>1)dimChain(D,k,[g.p1,g.p2],g.d,V.dot(g.e1,V.perp(g.d)))}
 const cut=cutLine(lv);if(cut)cutMarks(D,k,cut);
 if(E)northArrow(D,k,V.add(V.mul(ax.u,E.R.a1+20*k),V.mul(ax.v,E.R.b1+18*k)));
 drawAnnots(D,k,planKey(lv));return D.L}
function planDims(D,k,ax,E,lv=LG()){const PL=kk=>M[kk].filter(e=>lvlOf(e)===lv);const ext=PL('walls').filter(w=>T(w).ext&&wlen(w)>1),L=p=>({a:V.dot(p,ax.u),b:V.dot(p,ax.v)}),G=(a,b)=>V.add(V.mul(ax.u,a),V.mul(ax.v,b)),bp=ext.flatMap(wallPoly).map(L);
 const sides=[{al:'a',fx:'b',at:E.b0,out:-1,far:E.R.b0,d:ax.u},{al:'a',fx:'b',at:E.b1,out:1,far:E.R.b1,d:ax.u},{al:'b',fx:'a',at:E.a0,out:-1,far:E.R.a0,d:ax.v},{al:'b',fx:'a',at:E.a1,out:1,far:E.R.a1,d:ax.v}];
 for(const s of sides){const vals=[s.al==='a'?E.a0:E.b0,s.al==='a'?E.a1:E.b1];
  for(const p of bp)if(Math.abs(p[s.fx]-s.at)<40)vals.push(p[s.al]);
  for(const o of PL('openings')){const w=W(o.wall);if(!w||!T(w).ext||Math.abs(V.dot(wdir(w),s.d))<0.99)continue;if(!wallPoly(w).map(L).some(p=>Math.abs(p[s.fx]-s.at)<40))continue;
   const c=openCenter(o),dd=wdir(w);for(const sg of[-1,1])vals.push(L(V.add(c,V.mul(dd,sg*o.width/2)))[s.al])}
  const P=(v,fx)=>s.al==='a'?G(v,fx):G(fx,v),u=[...new Set(vals.map(v=>Math.round(v)))].sort((a,b)=>a-b);
  const lc=(off)=>V.dot(P(0,s.far+s.out*off*k),V.perp(dimDir(s.d)));
  if(u.length>2)dimChain(D,k,u.map(v=>P(v,s.at)),s.d,lc(7));
  dimChain(D,k,[P(u[0],s.at),P(u[u.length-1],s.at)],s.d,lc(u.length>2?14:7))}}
function dimDir(d){let a=Math.atan2(d.y,d.x);return a>Math.PI/2+1e-6||a<=-Math.PI/2+1e-6?V.mul(d,-1):d}
function northArrow(D,k,c){const r=4*k;const circ=Array.from({length:32},(_,i)=>[c.x+Math.cos(i/32*2*Math.PI)*r,c.y+Math.sin(i/32*2*Math.PI)*r]);D.poly([circ],{w:LW.thin,ly:'SYMBOL'});
 D.poly([[[c.x,c.y+r],[c.x-1.6*k,c.y-r*0.7],[c.x,c.y-r*0.3],[c.x+1.6*k,c.y-r*0.7]]],{fill:'#000',w:0,ly:'SYMBOL'});D.text([c.x,c.y+r+1.2*k],'N',3*k,{al:'c',bold:true,ly:'SYMBOL'})}
// Snittlinjen i plan, i retning t, sett mot f
// Snittet ligger på samme sted i alle etasjer. Markeringen i planen for en etasje går så langt som den etasjen (lv), så den ikke havner i målkjedene.
function cutLine(lv){const ax=mainAxis(),E=bldExtents(ax);if(!E)return null;const c=M.sheet.cut,across=c.dir!=='along';
 const n=across?ax.u:ax.v,t=across?ax.v:ax.u,lo=across?E.a0:E.b0,hi=across?E.a1:E.b1,pos=c.pos===''||c.pos==null?cutFree(across?(lo+hi)/2:lo+(hi-lo)*0.4,n,lo,hi):lo+(+c.pos);
 const Er=(lv&&bldExtents(ax,lv))||E,tl=across?Er.R.b0:Er.R.a0,th=across?Er.R.b1:Er.R.a1,G=s=>V.add(V.mul(n,pos),V.mul(t,s));
 return{C:G((tl+th)/2),p1:G(tl),p2:G(th),t,n,f:c.flip?V.mul(n,-1):n,lo,pos}}
// Kraftig strek like utenfor takkanten, pil i synsretningen og bokstaven ved pilspissen (holdes innenfor målkjedene)
// Automatisk snitt skal ikke gå på langs inne i en vegg: flytt det til nærmeste ledige sted
function cutFree(pos,n,lo,hi){const occ=M.walls.filter(w=>wlen(w)>1&&Math.abs(V.dot(V.norm(V.sub(w.b,w.a)),n))<0.1).map(w=>{const c=V.dot(w.a,n),h=T(w).t/2+150;return[c-h,c+h]});
 const free=p=>p>lo+300&&p<hi-300&&!occ.some(([a,b])=>p>a&&p<b);if(free(pos))return pos;
 for(let d=50;d<(hi-lo)/2;d+=50)for(const s of[1,-1])if(free(pos+s*d))return pos+s*d;return pos}
function cutMarks(D,k,c){for(const[p,sg]of[[c.p1,-1],[c.p2,1]]){const e=V.add(p,V.mul(c.t,sg*3*k)),i=V.add(e,V.mul(c.t,-sg*5*k));D.line(pt(e),pt(i),0.7,'KONTUR');
  const tip=V.add(e,V.mul(c.f,4.5*k)),bs=V.add(e,V.mul(c.f,2*k));D.line(pt(e),pt(bs),LW.vis,'SYMBOL');D.poly([[pt(tip),pt(V.add(bs,V.mul(c.t,1.1*k))),pt(V.add(bs,V.mul(c.t,-1.1*k)))]],{fill:'#000',w:0,ly:'SYMBOL'});
  const lp=V.add(tip,V.mul(c.f,2.8*k));D.text([lp.x,lp.y-1.25*k],'A',3.5*k,{al:'c',bold:true,ly:'SYMBOL'})}
 D.line(pt(V.add(c.p1,V.mul(c.t,-3*k))),pt(V.add(c.p2,V.mul(c.t,3*k))),LW.thin,'SYMBOL','dashdot')}
function elevBox(segs,extra=[]){let x0=1e18,x1=-1e18;for(const s of segs)for(const p of[s.a,s.b]){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0])}for(const x of extra){x0=Math.min(x0,x);x1=Math.max(x1,x)}return x0<x1?{x0,x1}:null}
// Takvinkel på tegningene der takflaten vises i sann vinkel (gavlfasader og snitt på tvers av mønet):
// vannrett strek fra et punkt på takflaten ut mot takfoten, bue ned til takflaten og vinkelen over streken.
function roofPitchMarks(D,k,look){const rt={x:look.y,y:-look.x};
 for(const r of M.roofs){if(r.kind==='flat'||!(+r.pitch>0)||!(r.walls||[]).some(W))continue;const F=roofFrame(r);if(Math.abs(V.dot(F.u,look))<0.9)continue;
  // fløy: ikke på en ende som går inn i en annen fløy
  if(r.ridge&&!freeEnds(r,F)[V.dot(F.u,look)>0?0:1])continue;
  const S=roofSection(r,F),a=r.pitch*D2R,t=Math.tan(a),th=r.thick/Math.cos(a),sg=Math.sign(V.dot(F.v,rt))||1,X=vv=>V.dot(V.add(F.o,V.mul(F.v,vv)),rt);
  const vEnd=r.kind==='gable'?F.W/2:F.W,vv=-F.eo+0.7*(vEnd+F.eo),z=F.H+t*vv+th,px=X(vv),L=16*k,R=10*k;
  D.line([px,z],[px-sg*L,z],LW.thin,'MAAL');
  const arc=[];for(let i=0;i<=12;i++){const q=a*i/12;arc.push([px-sg*R*Math.cos(q),z-R*Math.sin(q)])}for(let i=0;i+1<arc.length;i++)D.line(arc[i],arc[i+1],LW.thin,'MAAL');
  D.text([px-sg*R*0.75,z+1.2*k],String(Math.round(r.pitch*10)/10).replace('.',',')+'°',2.5*k,{al:'c',ly:'MAAL'})}}
// Med kjeller (en etasje under nullpunktet) viser fasadene bare det som er over terreng (9. desember 2026). Uten kjeller er fasadene som før.
function aboveGround(segs){if(!M.levels.some(l=>l.z<-0.5))return segs;const g=+M.site.ground||0,out=[];
 for(const s of segs){const a=s.a,b=s.b,ia=a[1]>=g-0.01,ib=b[1]>=g-0.01;if(ia&&ib){out.push(s);continue}if(!ia&&!ib)continue;
  const t=(g-a[1])/(b[1]-a[1]),m=[a[0]+(b[0]-a[0])*t,g];out.push({...s,a:ia?a:m,b:ib?b:m})}return out}
function viewFacade(e,k){const look=V.mul(e,-1),segs=aboveGround(hlr(sceneFaces(look,{above:true,pattern:patternMode(),furn:!!M.sheet.furnSec}),look,null));if(!segs.length)return null;const D=mkDraw();
 for(const s of segs)D.line(s.a,s.b,s.ly==='MONSTER'?0.09:s.ly==='TYNN'||s.ly==='SYMBOL'?LW.thin:LW.vis,s.ly,s.dash);
 const b=elevBox(segs);terrain(D,b.x0-600,b.x1+600);koteMarks(D,k,b.x1+800,M.levels.some(l=>l.z<-0.5));roofPitchMarks(D,k,look);drawAnnots(D,k,facadeKey(e));return D.L}
function viewSection(k){const c=cutLine();if(!c)return null;const e=V.mul(c.f,-1),cutD=V.dot(c.C,e)+0.37,sc=sceneFaces(c.f),segs=hlr(sc,c.f,cutD),cs=cutSection(sc,c.f,cutD),D=mkDraw();
 for(const s of segs)D.line(s.a,s.b,s.ly==='TYNN'||s.ly==='SYMBOL'?LW.thin:LW.vis,s.ly,s.dash);
 // gulvstrek i den nederste etasjen (±0, eller kjellergulvet) bare når den ikke har eget dekke
 const wr=cs.groups.wall||[];if(wr.length&&!M.slabs.some(s=>s.lvl===L0())){let x0=1e18,x1=-1e18;wr.flat().forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0])});const z0=LVL(L0()).z;D.line([x0,z0],[x1,z0],LW.cut,'KONTUR')}
 // betong (fundament, betongdekke) mørk grå, bjelkelag og trapp lyst treverk: bjelkelaget er ett felt i riktig tykkelse
 for(const g of['found','slabC','slabB','wall','roof','post','stair'])if(cs.groups[g]?.length)D.poly(cs.groups[g],{fill:g==='found'||g==='slabC'?'#a6a6a6':g==='stair'||g==='slabB'?'#e8dcc4':POCHE,w:LW.cut,ly:'KONTUR'});
 for(const[a,b]of cs.glass)D.line(a,b,LW.vis,'SYNLIG');
 const b=elevBox(segs,wr.flat().map(p=>p[0]).concat((cs.groups.roof||[]).flat().map(p=>p[0])));if(!b)return null;
 terrain(D,b.x0-600,b.x1+600,terrainCut(c));koteMarks(D,k,b.x1+800);roofPitchMarks(D,k,c.f);drawAnnots(D,k,'snitt');return D.L}

/* ---------- Dør- og vindusskjema (10. desember 2026) ----------
 Like åpninger (samme slag, dørtype eller hengsling, fag, bredde, høyde og brystning) er én type: D1, D2 … for dører og åpninger uten dør,
 V1, V2 … for vinduer, sortert etter bredde og høyde. M.sheet.schedule viser skjemaet som en egen tegning ('skjema') og typemerket ved hver
 åpning i planene på arket. Skjemaet tegnes i mm på papiret (uavhengig av målestokken). */
function schedKey(o){return o.kind==='door'?['D',o.door?.style||'tett',o.width,o.height].join('|'):['V',o.win?.op||'side',o.win?.sashes||1,o.width,o.height,+o.sill||0].join('|')}
function schedTypes(){const by={},T_={};for(const o of M.openings){const w=W(o.wall);if(!w)continue;const k=schedKey(o);(T_[k]=T_[k]||{k,kind:o.kind,o,ids:[],lv:new Set()}).ids.push(o.id);T_[k].lv.add(lvlOf(w))}
 const L=Object.values(T_),sort=(a,b)=>a.o.width-b.o.width||a.o.height-b.o.height||a.k.localeCompare(b.k),D=L.filter(t=>t.kind==='door').sort(sort),Wn=L.filter(t=>t.kind!=='door').sort(sort);
 D.forEach((t,i)=>t.nr='D'+(i+1));Wn.forEach((t,i)=>t.nr='V'+(i+1));const types=[...D,...Wn];for(const t of types)for(const id of t.ids)by[id]=t.nr;return{types,by}}
function schedDesc(t){const o=t.o;if(t.kind==='door')return DOOR_STYLES[o.door?.style||'tett']||'Dør';const n=o.win?.sashes||1;return(WIN_OPS[o.win?.op||'side']||'Vindu')+(n>1?', '+n+' fag':'')}
// Radene i skjemaet (også til DNTTegn.openingSchedule)
function schedRows(){return schedTypes().types.map(t=>({type:t.nr,kind:t.kind,desc:schedDesc(t),width:t.o.width,height:t.o.height,sill:t.kind==='door'?null:+t.o.sill||0,count:t.ids.length,levels:M.levels.filter(l=>t.lv.has(l.id)).map(l=>l.name),ids:t.ids.slice()}))}
function viewSchedule(k){const R=schedRows();if(!R.length)return null;const D=mkDraw(),multi=M.levels.length>1,rh=6;
 const cols=[['Type',13],['Beskrivelse',46],['Bredde × høyde',29],['Brystning',20],['Antall',15],...(multi?[['Etasje',34]]:[])],Wt=cols.reduce((a,c)=>a+c[1],0),n=R.length+1,H=n*rh;
 // papir-mm (y ned fra øverste kant) til visningens modellmål (y opp)
 const P=(x,y)=>[x*k,-y*k],L=(x0,y0,x1,y1,w)=>D.line(P(x0,y0),P(x1,y1),w,'TYNN');
 for(let i=0;i<=n;i++)L(0,i*rh,Wt,i*rh,i<=1||i===n?LW.vis:LW.thin);
 let x=0;for(const c of cols){L(x,0,x,H,x?LW.thin:LW.vis);x+=c[1]}L(Wt,0,Wt,H,LW.vis);
 const cell=(row,j,s,b)=>{const x0=cols.slice(0,j).reduce((a,c)=>a+c[1],0);D.text(P(x0+1.5,row*rh+rh*0.7),s,2.3*k,{bold:b})};
 cols.forEach((c,j)=>cell(0,j,c[0],true));
 R.forEach((r,i)=>[r.type,r.desc,fmt(r.width)+' × '+fmt(r.height),r.sill==null?'–':fmt(r.sill),String(r.count),...(multi?[r.levels.join(', ')]:[])].forEach((v,j)=>cell(i+1,j,v,j===0)));
 drawAnnots(D,k,'skjema');return D.L}
// Typemerket ved hver åpning i planen: utenfor yttervegger, ved dører på motsatt side av bladet
function schedTags(D,k,ops){const{by}=schedTypes();for(const o of ops){const w=W(o.wall),nr=by[o.id];if(!w||!nr)continue;const n=V.perp(wdir(w)),t=T(w).t/2,h=2*k;
 const sg=o.kind==='door'&&!isGap(o)?-(o.swing>=0?1:-1):T(w).ext?outSign(w):1,p=V.add(openCenter(o),V.mul(n,sg*(t+1.2*k+h*0.5)));
 D.text([p.x,p.y-0.35*h],nr,h,{al:'c',sched:o.id})}}

/* ---------- Ark: plassering, tegningshode og målestokk ---------- */
function itemsBox(L){const bb={x0:1e18,y0:1e18,x1:-1e18,y1:-1e18},add=(x,y)=>{bb.x0=Math.min(bb.x0,x);bb.x1=Math.max(bb.x1,x);bb.y0=Math.min(bb.y0,y);bb.y1=Math.max(bb.y1,y)};
 for(const it of L){if(it.t==='l'){add(...it.a);add(...it.b)}else if(it.t==='p')it.rings.forEach(r=>r.forEach(p=>add(...p)));
  else{const w=textW(it.s,it.h,it.bold),c=Math.cos(it.ang*D2R),s=Math.sin(it.ang*D2R),x0=it.al==='c'?-w/2:it.al==='r'?-w:0;
   for(const[x,y]of[[x0,-0.25*it.h],[x0+w,-0.25*it.h],[x0,0.8*it.h],[x0+w,0.8*it.h]])add(it.p[0]+x*c-y*s,it.p[1]+x*s+y*c)}}
 return bb}
// Flytter elementer fra modellmål (y opp) til papir-mm (y ned)
function placeItems(L,bb,k,px,py){const P=p=>[px+(p[0]-bb.x0)/k,py+(bb.y1-p[1])/k];
 return L.map(it=>it.t==='l'?{...it,a:P(it.a),b:P(it.b)}:it.t==='p'?{...it,rings:it.rings.map(r=>r.map(P)),parts:it.parts?.map(r=>r.map(P))}:{...it,p:P(it.p),h:it.h/k})}
const vpOf=vk=>(M.sheet.vp||{})[vk]||{};
const vkScale=vk=>vpOf(vk).scale||M.sheet.scale;
// Per tegning (vp): dims 0 skjuler målene (laget MAAL, også mål lagt på arket), text 0 skjuler tekst fra modellen (romnummer og navn, tekst,
// møbelnavn, trappetekst, typemerker). Påtegningstekst, symboler (nordpil, snittbokstav) og tallene i målene blir stående.
// bbf (2D-tegning med utsnitt): rammen til tegningen er utsnittet (og påtegningen), også når det er tomt
function sheetViews(){const ax=mainAxis(),out=[];const add=(key,vk,title,f,bbf)=>{const k=vkScale(vk),o=vpOf(vk);let L=f(k);
  if(L&&key!=='skjema'){if(o.dims===0)L=L.filter(it=>it.ly!=='MAAL');if(o.text===0&&key!=='2d')L=L.filter(it=>it.t!=='t'||it.ann||it.ly==='SYMBOL'||it.ly==='MAAL')}
  if(L&&(L.length||bbf))out.push({key,vk,title,L,k,...(bbf?{bb:bbf(L)}:{})})};
 // én plan per etasje, nedenfra. Påtegningen i 1. etasje har view 'plan' (som før), de andre 'plan-<etasje>' (også kjelleren, planKey).
 for(const l of M.levels)add('plan',planKey(l.id),M.levels.length>1?'Plan '+l.name:'Plan',k=>viewPlan(k,false,l.id));
 add('snitt','snitt','Snitt A-A',k=>viewSection(k));
 for(const e of[V.mul(ax.v,-1),ax.u,ax.v,V.mul(ax.u,-1)])add('fasade',facadeKey(e),'Fasade mot '+compass(e),k=>viewFacade(e,k));
 if(M.sheet.schedule)add('skjema','skjema','Dør- og vindusskjema',k=>viewSchedule(k));
 // 2D-tegningene med «Med på tegningsarket» (sheet) til slutt, så de ikke skyver snitt og fasader til et nytt ark
 for(const dw of M.drawings||[])if(dw.sheet)for(const v of d2Views(dw)){const c=vpOf(v.vk).clip;
  add('2d',v.vk,v.title,k=>view2d(dw,k,false,c,v.vk),c&&(L=>{const a=L.filter(it=>it.ann),b=a.length?itemsBox(a):null;return b?{x0:Math.min(c.x0,b.x0),y0:Math.min(c.y0,b.y0),x1:Math.max(c.x1,b.x1),y1:Math.max(c.y1,b.y1)}:{...c}}))}
 return out}
function dateNo(){const d=new Date();return String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear()}
// Visninger med fast plass (M.sheet.vp[vk].x/y/s) legges der. De andre fylles inn i rader og går utenom de faste og tegningshodet.
function buildSheets(){const S=M.sheet,[PW,PH]=SHEET_FORMATS[S.format]||SHEET_FORMATS.A3,FL=20,FT=10,FR=PW-10,FB=PH-10,TBW=TB_W,TBH=TB_H,gap=10,pad=8;
 const views=sheetViews(),sheets=[];const get=i=>{while(sheets.length<=i)sheets.push({W:PW,H:PH,items:[],views:[],place:[],used:[]});return sheets[i]};get(0);
 const put=(sh,v,bb,x,y,w,h,fixed)=>{const k=v.k,i0=sh.items.length;sh.items.push(...placeItems(v.L,bb,k,x,y));sh.place.push({vk:v.vk,key:v.key,title:v.title,x,y,w,h:h-9,bb,k,L:v.L,fixed});sh.used.push({x,y,w,h});
  sh.items.push({t:'t',p:[x,y+(bb.y1-bb.y0)/k+7],s:v.title.toUpperCase(),h:3.5,ang:0,al:'l',bold:true,ly:'TEKST'});
  if(v.key!=='skjema')sh.items.push({t:'t',p:[x+textW(v.title.toUpperCase(),3.5,true)+3,y+(bb.y1-bb.y0)/k+7],s:'1:'+k,h:2.5,ang:0,al:'l',ly:'TEKST'});
  for(let j=i0;j<sh.items.length;j++)sh.items[j].vk=v.vk;
  if(w>FR-FL-2*pad||h>FB-FT-2*pad)sh.tooBig=true;sh.views.push(v.key)};
 const dims=v=>{const bb=v.bb||itemsBox(v.L);return{bb,w:(bb.x1-bb.x0)/v.k,h:(bb.y1-bb.y0)/v.k+9}};
 const rest=[],locked=[];for(const v of views){const o=vpOf(v.vk);if(o.x!=null){const{bb,w,h}=dims(v);put(get(o.s||0),v,bb,o.x,o.y,w,h,true)}else if(o.ark)locked.push([v,o.ark-1]);else rest.push(v)}
 // Neste ledige plass på arket fra st (x, y, rowH), bortover og så nedover, utenom tegningene som står der og tegningshodet. false: ikke plass.
 const spot=(sh,st,w,h)=>{let guard=0;for(;;){if(++guard>400)return true;
   const right=st.y+h>FB-TBH-gap?FR-TBW-gap:FR-pad,hit=sh.used.find(r=>st.x<r.x+r.w+gap&&st.x+w+gap>r.x&&st.y<r.y+r.h+gap&&st.y+h+gap>r.y);
   if(!hit&&st.x+w<=right&&st.y+h<=FB-pad)return true;
   if(hit&&hit.x+hit.w+gap+w<=right){st.x=hit.x+hit.w+gap;continue}
   if(st.x>FL+pad+1||hit){st.x=FL+pad;st.y+=Math.max(st.rowH,hit?hit.y+hit.h-st.y:0)+gap;st.rowH=0;if(st.y+h<=FB-pad)continue}
   return false}};
 // tegninger med valgt ark (vp.ark, 10. desember 2026): første ledige plass på det arket. Får den ikke plass, legges den øverst til venstre, og arket får en melding.
 for(const[v,i]of locked){const{bb,w,h}=dims(v),sh=get(i),st={x:FL+pad,y:FT+pad,rowH:0};if(!spot(sh,st,w,h)&&sh.used.length){st.x=FL+pad;st.y=FT+pad;sh.full=true}put(sh,v,bb,st.x,st.y,w,h,false)}
 // de andre fylles inn fra ark 1 og videre
 let si=0,sh=sheets[0];const st={x:FL+pad,y:FT+pad,rowH:0};
 for(const v of rest){const{bb,w,h}=dims(v);
  while(!spot(sh,st,w,h)&&sh.used.length){si++;sh=get(si);st.x=FL+pad;st.y=FT+pad;st.rowH=0}
  put(sh,v,bb,st.x,st.y,w,h,false);st.x+=w+gap;st.rowH=Math.max(st.rowH,h)}
 // tomme ark bakerst tas bort, et tomt ark mellom to andre blir stående (en tegning er lagt på et senere ark)
 const last=sheets.reduce((m,s,i)=>s.views.length?i:m,0),out=sheets.slice(0,last+1);out.forEach((s,i)=>{s.idx=i;frameAndTitle(s,i,out.length,{FL,FT,FR,FB,TBW,TBH})});return out}
// Tegningshodet nederst til høyre: 120 × 46 mm
const TB_W=120,TB_H=46;
function frameAndTitle(sh,i,n,{FL,FT,FR,FB,TBW,TBH}){const S=M.sheet,it=sh.items,L=(a,b,w=LW.thin)=>it.push({t:'l',a,b,w,ly:'RAMME'}),T=(p,s,h,o={})=>it.push({t:'t',p,s:String(s),h,ang:0,al:'l',ly:'RAMME',...o});
 it.push({t:'p',rings:[[[FL,FT],[FR,FT],[FR,FB],[FL,FB]]],w:LW.frame,ly:'RAMME'});
 const x0=FR-TBW,y0=FB-TBH;it.push({t:'p',rings:[[[x0,y0],[FR,y0],[FR,FB],[x0,FB]]],w:LW.frame,ly:'RAMME',fill:'#ffffff'});sh.tb={x0,y0,x1:FR,y1:FB};
 const rows=[y0+10,y0+19,y0+28,y0+37];rows.forEach(y=>L([x0,y],[FR,y]));const xm=x0+TBW/2;L([xm,rows[0]],[xm,rows[2]]);
 [0.25,0.5,0.75].forEach(f=>L([x0+TBW*f,rows[2]],[x0+TBW*f,rows[3]]));L([xm,rows[3]],[xm,FB]);
 const has=new Set(sh.views),parts=[has.has('plan')&&'plan',has.has('snitt')&&'snitt',has.has('fasade')&&'fasader',has.has('skjema')&&'dør- og vindusskjema',has.has('2d')&&'2D-tegning'].filter(Boolean),inn=parts.length?(parts.length>1?parts.slice(0,-1).join(', ')+' og '+parts[parts.length-1]:parts[0]):'';
 const lab=(x,y,s)=>T([x+1.5,y+2.6],s,1.8),val=(x,y,s,b,h=2.6)=>T([x+1.5,y+7.2],s,h,{bold:b});
 const lh=7,lw=lh*LOGO.w/LOGO.h;it.push({t:'i',x:FR-1.25-lw,y:y0+1.5,w:lw,h:lh,ly:'RAMME'});
 T([x0+1.5,y0+3],'Tiltak',1.8);T([x0+1.5,y0+8.2],M.name,M.name.length>28?2.8:3.4,{bold:true});
 lab(x0,rows[0],'Tiltakshaver');val(x0,rows[0],S.owner);lab(xm,rows[0],'Eiendom');val(xm,rows[0],[S.gnr&&'Gnr/bnr '+S.gnr,S.kommune].filter(Boolean).join(', '));
 lab(x0,rows[1],'Adresse');val(x0,rows[1],S.addr);lab(xm,rows[1],'Innhold');val(xm,rows[1],inn.charAt(0).toUpperCase()+inn.slice(1));
 const ks=[...new Set(sh.place.filter(p=>p.key!=='skjema').map(p=>p.k))],mst=ks.length===1?'1:'+ks[0]:ks.length?'Som vist':'1:'+S.scale;
 const c4=[['Målestokk',mst+' ('+S.format+')'],['Dato',S.date||dateNo()],['Tegnet av',S.drawn],['Revisjon',S.rev||'-']];
 c4.forEach(([a,b],j)=>{lab(x0+TBW*j/4,rows[2],a);val(x0+TBW*j/4,rows[2],b,false,2.3)});
 lab(x0,rows[3],'Tegningsnr');T([x0+1.5,FB-1.8],(S.nr||'A')+(n>1?'-'+(i+1):''),5,{bold:true});
 lab(xm,rows[3],'Ark');T([xm+1.5,FB-2.4],(i+1)+' av '+n,2.6);
 if(sh.tooBig)T([FL+3,FT+5],'Tegningen er større enn arket. Velg større format eller mindre målestokk.',3,{bold:true});
 if(sh.full)T([FL+3,FT+(sh.tooBig?10:5)],'Tegningene får ikke plass på dette arket. Velg et annet ark for en av dem, eller større format.',3,{bold:true})}

/* ---------- SVG ---------- */
// preview: valgte påtegninger i rødt og midlertidige punkter (extra) for verktøyet. Eksporten bruker aldri preview.
function sheetSVG(sh,preview,extra=[]){const o=[];
 for(const it of sh.items)o.push(itemSVG(it,preview&&it.ann&&selHas(it.ann)));
 const c=v=>(Math.round(v*100)/100);
 if(preview&&selVk){const p=sh.place.find(q=>q.vk===selVk);if(p)o.push(`<rect x="${c(p.x-2)}" y="${c(p.y-2)}" width="${c(p.w+4)}" height="${c(p.h+13)}" fill="none" stroke="#d82d20" stroke-width="0.35" stroke-dasharray="2 1.2"/>`)}
 for(const p of extra)o.push(`<circle cx="${c(p[0])}" cy="${c(p[1])}" r="1.2" fill="none" stroke="#d82d20" stroke-width="0.35"/>`);
 return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sh.W} ${sh.H}" width="${sh.W}mm" height="${sh.H}mm"><rect width="${sh.W}" height="${sh.H}" fill="#fff"/><g stroke="#000" stroke-linecap="round" stroke-linejoin="round" fill="#000" font-family="Helvetica,Arial,sans-serif">${o.join('')}<g class="annOv" pointer-events="none"></g></g></svg>`}
function itemSVG(it,red){const o=[],c=v=>(Math.round(v*100)/100),da=it.dash?` stroke-dasharray="${DASH[it.dash].join(' ')}"`:'',k=red?'#d82d20':'#000',sc=red?` stroke="${k}"`:'';{
  if(it.t==='l')o.push(`<line x1="${c(it.a[0])}" y1="${c(it.a[1])}" x2="${c(it.b[0])}" y2="${c(it.b[1])}" stroke-width="${it.w}"${sc}${da}/>`);
  else if(it.t==='p'){const d=it.rings.map(r=>'M'+r.map(p=>c(p[0])+' '+c(p[1])).join('L')+(it.open?'':'Z')).join('');o.push(`<path d="${d}" fill="${it.fill?(red&&it.fill==='#000'?k:it.fill):'none'}" fill-rule="evenodd" stroke="${it.w||red?k:'none'}" stroke-width="${it.w||(red?0.25:0)}"${da}/>`)}
  else if(it.t==='i')o.push(`<image x="${c(it.x)}" y="${c(it.y)}" width="${c(it.w)}" height="${c(it.h)}" preserveAspectRatio="none" href="data:image/jpeg;base64,${LOGO.jpg}"/>`);
  else o.push(`<text stroke="none"${red?` fill="${k}"`:''} x="${c(it.p[0])}" y="${c(it.p[1])}" font-size="${c(it.h)}"${it.bold?' font-weight="700"':''}${it.al!=='l'?` text-anchor="${it.al==='c'?'middle':'end'}"`:''}${it.ang?` transform="rotate(${c(-it.ang)} ${c(it.p[0])} ${c(it.p[1])})"`:''}>${esc(it.s)}</text>`)}
 return o.join('')}

/* ---------- PDF (vektor, Helvetica, ett ark per side) ---------- */
function pdfStr(s){const map={'−':45,'–':150,'—':151,'…':133,'€':128,'’':146,'‘':145,'“':147,'”':148};let o='';
 for(const ch of String(s)){let c=ch.codePointAt(0);if(c>255||(c>126&&c<160))c=map[ch]??63;
  o+=c===40||c===41||c===92?'\\'+ch:c<32||c>126?'\\'+c.toString(8).padStart(3,'0'):ch}return'('+o+')'}
function toPDF(){const sheets=buildSheets(),objs=[],add=s=>{objs.push(s);return objs.length};
 add('<< /Type /Catalog /Pages 2 0 R >>');add('PAGES');add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 const kids=[],K=72/25.4,f=v=>(Math.round(v*1000)/1000).toString();
 // logoen som JPEG-bilde, hex-kodet så hele filen er ren ASCII
 const jb=atob(LOGO.jpg);let hex='';for(let i=0;i<jb.length;i++)hex+=jb.charCodeAt(i).toString(16).padStart(2,'0')+(i%40===39?'\n':'');hex+='>';
 const img=add(`<< /Type /XObject /Subtype /Image /Width ${LOGO.w} /Height ${LOGO.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${hex.length} >>\nstream\n${hex}\nendstream`);
 for(const sh of sheets){const H=sh.H,Y=y=>f(H-y),c=[`${f(K)} 0 0 ${f(K)} 0 0 cm`,'1 J 1 j 0 G'];
  const gray=hex=>{const v=parseInt(hex.slice(1),16);return[(v>>16)/255,((v>>8)&255)/255,(v&255)/255].map(x=>f(x)).join(' ')+' rg'};
  for(const it of sh.items){const ds=it.dash?`[${DASH[it.dash].join(' ')}] 0 d`:'[] 0 d';
   if(it.t==='l')c.push(`${f(it.w)} w ${ds} ${f(it.a[0])} ${Y(it.a[1])} m ${f(it.b[0])} ${Y(it.b[1])} l S`);
   else if(it.t==='p'){const path=it.rings.map(r=>r.map((p,i)=>`${f(p[0])} ${Y(p[1])} ${i?'l':'m'}`).join(' ')+(it.open?'':' h')).join(' ');
    if(it.fill){c.push(`${gray(it.fill)} ${path} f*`)}if(it.w)c.push(`${f(it.w)} w ${ds} ${path} S`)}
   else if(it.t==='i')c.push(`q ${f(it.w)} 0 0 ${f(it.h)} ${f(it.x)} ${f(H-it.y-it.h)} cm /Im1 Do Q`);
   else{const w=textW(it.s,it.h,it.bold),dx=it.al==='c'?-w/2:it.al==='r'?-w:0,a=it.ang*D2R,co=Math.cos(a),si=Math.sin(a),x=it.p[0]+dx*co,y=H-it.p[1]+dx*si;
    c.push(`BT /${it.bold?'F2':'F1'} ${f(it.h)} Tf 0 g ${f(co)} ${f(si)} ${f(-si)} ${f(co)} ${f(x)} ${f(y)} Tm ${pdfStr(it.s)} Tj ET`)}}
  const body=c.join('\n'),cs=add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
  kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(sh.W*K)} ${f(sh.H*K)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Im1 ${img} 0 R >> >> /Contents ${cs} 0 R >>`))}
 objs[1]=`<< /Type /Pages /Kids [${kids.map(k=>k+' 0 R').join(' ')}] /Count ${kids.length} >>`;
 const info=add(`<< /Title ${pdfStr(M.name+', tegninger')} /Producer (DNT Tegn) /Creator (DNT Tegn) >>`);
 let out='%PDF-1.4\n';const off=[];objs.forEach((s,i)=>{off.push(out.length);out+=`${i+1} 0 obj\n${s}\nendobj\n`});
 const xr=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('');
 return out+`trailer\n<< /Size ${objs.length+1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xr}\n%%EOF\n`}

/* ---------- DXF (R12, mm på papiret, ett ark ved siden av det andre) ---------- */
const DXF_LAYERS={MONSTER:8,INVENTAR:8,KONTUR:7,SYNLIG:7,TYNN:8,SKJULT:8,SYMBOL:8,MAAL:3,TEKST:7,SKRAVUR:9,TERRENG:7,RAMME:7};
// Nærmeste AutoCAD-farge (ACI) til en hex-farge: gråtonene 250 til 255 og fargehjulet 10 til 249 (24 fargetoner, fem lysheter, full og halv metning)
function aciOf(hex){const v=parseInt(hex.slice(1),16),R=v>>16,G=(v>>8)&255,B=v&255;let best=7,bd=1e9;const tr=(c,r,g,b)=>{const d=(R-r)**2+(G-g)**2+(B-b)**2;if(d<bd){bd=d;best=c}};
 // en farget farge (metning over 0,15) skal ikke bli grå
 const mx=Math.max(R,G,B),sat=mx?(mx-Math.min(R,G,B))/mx:0;if(sat<=0.15){tr(7,0,0,0);[[250,51],[251,80],[252,105],[253,130],[254,190],[255,255]].forEach(([c,x])=>tr(c,x,x,x))}const L=[255,204,153,127,76];
 for(let h=0;h<24;h++)for(let i=0;i<5;i++)for(const half of[0,1]){const H=h*15,f=x=>{const k=(x+H/60)%6;return Math.max(0,Math.min(k,4-k,1))},s=half?0.5:1,vv=L[i];
  tr(10+h*10+i*2+half,...[f(5),f(3),f(1)].map(x=>Math.round(vv*(1-s*x))))}return best}
function dxfStr(s){return[...String(s)].map(ch=>{const c=ch.codePointAt(0);return c<128?ch:'\\U+'+c.toString(16).toUpperCase().padStart(4,'0')}).join('')}
// ringArea2 har motsatt fortegn av vanlig skolisseformel, så standardretningen (exact false) gir ofte ingen trekanter. Den holdes for resten av DXF-en
// (uendret, tests/test_tak_regresjon.py, se known-bugs). exact (dekkende figurer og farge) bruker riktig retning, også for figurer med innhakk.
function earClip(r,exact){return earClip1(r,!!exact)}
function earClip1(r,flip){const P=r.slice();if((ringArea2(P)<0)!==flip)P.reverse();const tri=[],idx=P.map((_,i)=>i);let guard=0;
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),inT=(p,a,b,c)=>cross(a,b,p)>=0&&cross(b,c,p)>=0&&cross(c,a,p)>=0;
 while(idx.length>3&&guard++<5000){let cut=false;for(let i=0;i<idx.length;i++){const a=P[idx[(i+idx.length-1)%idx.length]],b=P[idx[i]],c=P[idx[(i+1)%idx.length]];
  if(cross(a,b,c)<=1e-9)continue;if(idx.some(j=>{const p=P[j];return p!==a&&p!==b&&p!==c&&inT(p,a,b,c)}))continue;tri.push([a,b,c]);idx.splice(i,1);cut=true;break}if(!cut)break}
 if(idx.length===3)tri.push(idx.map(i=>P[i]));return tri}
// Forenklet plan som DXF i modellmål (mm, 1:1, x øst, y nord), til rådgivere eller som underlag. Tekst i 1:100-størrelse.
// 2D-tegning på arket (10. desember 2026): strekene som linjer, flater og tekst i mkDraw, med samme geometri som på skjermen (d2Poly, d2Arrow, d2NoteTxt).
// Lag som er av, tas ikke med. Laget heter 2D_<lag> på arket og <lag> i DXF 1:1 (bare=true, uten påtegning). Dekkende fyll med fargen (ellers hvit og dekkende),
// skravur i svart med hs mm, ellers 2 mm på arket (i DXF 1:1 etter målestokken tegningen har på arket). Buer og sirkler blir polylinjer. Teksthøyden er i mm i tegningen, som i planen.
function view2d(dw,k,bare,clip,vk){const D=mkDraw(),xy=p=>[p.x,p.y],hk=bare?vkScale('tegning-'+dw.id):k,
  // 1:1: et lag som heter som et av de faste lagene (Skjult, Mål …), får 2D_ foran, så det ikke arver strektypen og fargen deres
  Ly=n=>{const d=dxfLay(n);return bare&&!(d in DXF_LAYERS)&&d!=='ROMSKILLE'?d:('2D_'+d).slice(0,31)};
 for(const e of M.draw2d){if(e.dwg!==dw.id)continue;const L=d2LayerOf(e,dw);if(!L.on)continue;const w=LW[e.w||L.w]||LW.vis,dash=(e.lt||L.lt)||undefined,ly=Ly(e.ly);
  if(e.kind==='text'){D.text(xy(e),e.s,e.h,{al:e.al||'l',ang:e.ang||0,ly});continue}
  if(e.kind==='line'||e.kind==='note'){D.line(xy(e.a),xy(e.b),w,ly,dash);if(e.kind==='note'){D.poly([d2Arrow(e).map(xy)],{fill:'#000',w:0,ly});const t=d2NoteTxt(e);D.text(xy(t),t.s,t.h,{al:t.al,ly})}continue}
  const P=d2Poly(e),r=P.pts.map(xy);
  if(e.fill&&d2Fillable(e)){const o={w:e.edge===0?0:w,ly,dash,own:1};if(e.fill==='solid'){if(e.fc&&e.fc!=='#ffffff'){o.fill=e.fc;o.col=1}else{o.fill='#ffffff';o.cover=1}}D.poly([r],o);
   if(e.fill==='hatch')for(const[a,b]of hatchSegs(r,Math.max(e.hs||2*hk,d2HatchMin(e)))){D.line(a,b,LW.thin,ly);D.L[D.L.length-1].hatch=1}continue}
  D.poly([r],{w,ly,dash,open:!P.closed})}
 if(clip)D.L.splice(0,D.L.length,...clipItems(D.L,clip));
 if(!bare)drawAnnots(D,k,vk||'tegning-'+dw.id);return D.L}
// Utsnitt (10. desember 2026): streker kuttes mot rektangelet C {x0, y0, x1, y1}, flater skjæres med polygon-clipping, og kanten kuttes som strek.
// Tekst tas med når festepunktet ligger innenfor. Påtegningen kuttes ikke (den legges til etterpå).
function clipSeg(a,b,C){let t0=0,t1=1;const dx=b[0]-a[0],dy=b[1]-a[1];
 for(const[p,q]of[[-dx,a[0]-C.x0],[dx,C.x1-a[0]],[-dy,a[1]-C.y0],[dy,C.y1-a[1]]]){if(Math.abs(p)<1e-12){if(q<0)return null;continue}const r=q/p;if(p<0){if(r>t1)return null;if(r>t0)t0=r}else{if(r<t0)return null;if(r<t1)t1=r}}
 if(t1-t0<1e-9)return null;return[[a[0]+dx*t0,a[1]+dy*t0],[a[0]+dx*t1,a[1]+dy*t1],t0>0,t1<1]}
// en strek gjennom punktene (lukket eller åpen) kuttet mot C: liste med åpne løp, eller hele når alt er innenfor
function clipRun(P,closed,C){const inC=p=>p[0]>=C.x0&&p[0]<=C.x1&&p[1]>=C.y0&&p[1]<=C.y1;if(P.every(inC))return[{pts:P,closed}];const out=[];let cur=null;
 const n=P.length;for(let i=0;i<(closed?n:n-1);i++){const c=clipSeg(P[i],P[(i+1)%n],C);if(!c){cur=null;continue}if(!cur||c[2]){cur=[c[0]];out.push(cur)}cur.push(c[1]);if(c[3])cur=null}
 // lukket: løpet som slutter i første punkt, henger sammen med det som begynner der
 if(closed&&out.length>1&&inC(P[0])){const f=out[0],l=out[out.length-1];if(Math.hypot(l[l.length-1][0]-f[0][0],l[l.length-1][1]-f[0][1])<1e-9){out.pop();out[0]=[...l,...f.slice(1)]}}
 return out.filter(r=>r.length>1).map(pts=>({pts,closed:false}))}
function clipItems(L,C){const out=[],inC=p=>p[0]>=C.x0&&p[0]<=C.x1&&p[1]>=C.y0&&p[1]<=C.y1,R=[[[C.x0,C.y0],[C.x1,C.y0],[C.x1,C.y1],[C.x0,C.y1],[C.x0,C.y0]]];
 for(const it of L){if(it.t==='t'){if(inC(it.p))out.push(it);continue}
  if(it.t==='l'){const c=clipSeg(it.a,it.b,C);if(c)out.push({...it,a:c[0],b:c[1]});continue}
  if(it.t!=='p')continue;const all=it.rings.every(r=>r.every(inC));if(all){out.push(it);continue}
  if(it.fill&&!it.open){let mp=[];try{mp=polygonClipping.intersection(it.rings.map(r=>[...r,r[0]]),R)}catch(e){}
   // ex: ringene fra polygon-clipping trianguleres med eksakt retning i toDXF (ellers kan en kuttet pilspiss forsvinne)
   for(const pg of mp)out.push({...it,w:0,ex:1,rings:pg.map(r=>r.slice(0,-1))})}
  if(it.w)for(const r of it.rings)for(const q of clipRun(r,!it.open,C))out.push({t:'p',rings:[q.pts],w:it.w,ly:it.ly,dash:it.dash,open:!q.closed})}
 return out}
// Lagnavn som DXF R12 tåler: store bokstaver, Æ Ø Å som AE OE AA, andre tegn blir _, høyst 31 tegn
const dxfLay=n=>String(n).toUpperCase().replace(/Æ/g,'AE').replace(/Ø/g,'OE').replace(/Å/g,'AA').replace(/[^A-Z0-9_$-]/g,'_').slice(0,31)||'0';
// DXF 1:1 av én 2D-tegning: koordinatene slik de er i tegningen (mm), som planDXF
function draw2dDXF(id){const dw=need(M.drawings.find(d=>d.id===id),'Fant ikke 2D-tegning '+id),L=view2d(dw,1,true);need(L.length,'Tegningen er tom eller har bare skjulte lag');
 // strekmønstrene er i mm på papiret: $LTSCALE etter målestokken tegningen har på arket, så stiplet synes i tegningen i mm
 const bb=itemsBox(L);return toDXF([{W:0,H:0,items:placeItems(L,bb,1,bb.x0,-bb.y1)}],vkScale('tegning-'+dw.id))}
function planDXF(){const L=viewPlan(100,true,M.levels.some(l=>l.id===curLvl)?curLvl:LG()),bb=itemsBox(L);return toDXF([{W:0,H:0,items:placeItems(L,bb,1,bb.x0,-bb.y1)}])}
function toDXF(given,lts=1){const sheets=given||buildSheets(),o=[],g=(c,v)=>o.push(String(c),String(v)),f=v=>(Math.round(v*1000)/1000).toString();
 g(0,'SECTION');g(2,'HEADER');g(9,'$ACADVER');g(1,'AC1009');g(9,'$MEASUREMENT');g(70,1);g(9,'$LTSCALE');g(40,lts);g(0,'ENDSEC');
 g(0,'SECTION');g(2,'TABLES');
 g(0,'TABLE');g(2,'LTYPE');g(70,3);
 for(const[n,desc,pat]of[['CONTINUOUS','Heltrukket',[]],['DASHED','Stiplet __ __',DASH.dash],['DASHDOT','Strekpunkt __ . __',DASH.dashdot]]){
  g(0,'LTYPE');g(2,n);g(70,0);g(3,desc);g(72,65);g(73,pat.length);g(40,f(pat.reduce((a,b)=>a+b,0)));pat.forEach((x,i)=>g(49,f(i%2?-x:x)))}
 // laget ROMSKILLE tas bare med når tegningen har romskiller (ellers er DXF-en som før)
 const LAYS={...DXF_LAYERS};if(sheets.some(sh=>sh.items.some(it=>it.ly==='ROMSKILLE')))LAYS.ROMSKILLE=8;
 // andre lag (2D-tegningene) får hvit/svart (7) og heltrukket; strektypen står på strekene
 for(const sh of sheets)for(const it of sh.items)if(it.ly&&!(it.ly in LAYS))LAYS[it.ly]=7;
 g(0,'ENDTAB');g(0,'TABLE');g(2,'LAYER');g(70,Object.keys(LAYS).length);
 for(const[n,col]of Object.entries(LAYS)){g(0,'LAYER');g(2,n);g(70,0);g(62,col);g(6,n==='SKJULT'||n==='ROMSKILLE'?'DASHED':'CONTINUOUS')}
 g(0,'ENDTAB');g(0,'TABLE');g(2,'STYLE');g(70,1);g(0,'STYLE');g(2,'STANDARD');g(70,0);g(40,0);g(41,1);g(50,0);g(71,0);g(42,2.5);g(3,'arial.ttf');g(4,'');g(0,'ENDTAB');
 g(0,'ENDSEC');g(0,'SECTION');g(2,'ENTITIES');
 sheets.forEach((sh,si)=>{const ox=si*(sh.W+20),X=x=>f(ox+x),Y=y=>f(sh.H-y),lt=d=>d==='dash'?'DASHED':d==='dashdot'?'DASHDOT':null;
  const line=(a,b,ly,d)=>{g(0,'LINE');g(8,ly);if(lt(d))g(6,lt(d));g(10,X(a[0]));g(20,Y(a[1]));g(30,0);g(11,X(b[0]));g(21,Y(b[1]));g(31,0)};
  const solid=(t,ly,c)=>{g(0,'SOLID');g(8,ly);if(c!=null)g(62,c);const q=t.length===3?[t[0],t[1],t[2],t[2]]:[t[0],t[1],t[3],t[2]];q.forEach((p,i)=>{g(10+i,X(p[0]));g(20+i,Y(p[1]));g(30+i,0)})};
  for(const it of sh.items){const ly=it.ly||'SYNLIG';
   if(it.t==='l')line(it.a,it.b,ly,it.dash);
   else if(it.t==='i'){/* R12 har ikke bilder: rød flate med navnet i stedet for logoen */const r=[[it.x,it.y],[it.x+it.w,it.y],[it.x+it.w,it.y+it.h],[it.x,it.y+it.h]];
    g(0,'SOLID');g(8,ly);g(62,1);[r[3],r[2],r[0],r[1]].forEach((p,i)=>{g(10+i,X(p[0]));g(20+i,Y(p[1]));g(30+i,0)});
    g(0,'TEXT');g(8,ly);g(10,X(it.x+2));g(20,Y(it.y+it.h*0.68));g(30,0);g(40,f(it.h*0.36));g(1,'DNT Oslo og Omegn');g(7,'STANDARD')}
   // hvit fyll hoppes over (R12 har ingen dekkende flater), unntatt dekkende figurer (cover), som får ACI 255 (hvit). Fargede flater i planen (col) får nærmeste ACI-farge.
   else if(it.t==='p'){if(it.fill&&(it.fill!=='#ffffff'||it.cover)){const fl=it.fill==='#000'||it.cover||it.own?ly:'SKRAVUR',c=it.cover?255:it.col?aciOf(it.fill):null;
     for(const r of(it.parts||it.rings))earClip(r,it.cover||it.col||it.ex).forEach(t=>solid(t,fl,c))}
    if(it.w)for(const r of it.rings){g(0,'POLYLINE');g(8,ly);if(lt(it.dash))g(6,lt(it.dash));g(66,1);g(10,0);g(20,0);g(30,0);g(70,it.open?0:1);
     for(const p of r){g(0,'VERTEX');g(8,ly);g(10,X(p[0]));g(20,Y(p[1]));g(30,0)}g(0,'SEQEND');g(8,ly)}}
   else{g(0,'TEXT');g(8,ly);g(10,X(it.p[0]));g(20,Y(it.p[1]));g(30,0);g(40,f(it.h*0.72));g(1,dxfStr(it.s));if(it.ang)g(50,f(it.ang));g(7,'STANDARD');
    if(it.al!=='l'){g(72,it.al==='c'?1:2);g(11,X(it.p[0]));g(21,Y(it.p[1]));g(31,0)}}}});
 g(0,'ENDSEC');g(0,'EOF');return o.join('\r\n')+'\r\n'}

/* ---------- Visning i programmet ---------- */
let sheetT=0,SHEETS=null,annDrag=null,SZ=1,sheetPan=null,selVk=null,vDrag=null;
// Tegningen (visningen) under et punkt på arket, med tittelen under
const viewAt=(sh,q)=>sh.place.find(p=>q[0]>=p.x-2&&q[0]<=p.x+p.w+2&&q[1]>=p.y-2&&q[1]<=p.y+p.h+11);
// Ny plass for en visning som dras: fester venstre/høyre kant, midten, topp og bunn til de andre visningene på arket (innen 3 mm)
function vDragPos(D,q){const p=D.pv;let x=p.x+q[0]-D.q0[0],y=p.y+q[1]-D.q0[1];const gx=[],gy=[];let bx=3,by=3,ax=null,ay=null;
 for(const o of D.sh.place){if(o===p)continue;
  for(const[a,b]of[[x,o.x],[x+p.w,o.x+o.w],[x+p.w/2,o.x+o.w/2],[x,o.x+o.w+10],[x+p.w,o.x-10]]){const d=Math.abs(a-b);if(d<bx){bx=d;ax={dx:b-a,g:b}}}
  for(const[a,b]of[[y,o.y],[y+p.h,o.y+o.h],[y,o.y+o.h+19],[y+p.h,o.y-19]]){const d=Math.abs(a-b);if(d<by){by=d;ay={dy:b-a,g:b}}}}
 if(ax){x+=ax.dx;gx.push(ax.g)}else x=Math.round(x*2)/2;if(ay){y+=ay.dy;gy.push(ay.g)}else y=Math.round(y*2)/2;return{x,y,gx,gy}}
// fyll og kantlinje for en ny figur (kantlinjen kan bare skrus av når figuren har fyll)
const annFillArgs=()=>ANN.fill?{fill:ANN.fill,...(ANN.edge?{}:{edge:0})}:{};
const ANN={mode:null,pts:[],vk:null,s:'Tekst',h:2.5,dimMode:'auto',mv:null,fill:'',edge:1},ANN_NAMES={text:'Tekst',note:'Merknad med pil',dim:'Mål',line:'Linje',rect:'Firkant',circle:'Sirkel',poly:'Friform'},ANN_KEYS={text:'X',note:'S',dim:'T',line:'L',rect:'K',circle:'C',poly:'O',move:'M'};
const FILL_NAMES={'':'Ingen',white:'Dekkende (hvit)',hatch:'Skravur'};
// det som sendes til updateAnnot når en påtegning er flyttet
const annUpd=n=>n.kind==='text'?{id:n.id,p:n.p}:n.kind==='note'?{id:n.id,p:n.p,q:n.q}:n.kind==='poly'?{id:n.id,pts:n.pts}:isFig(n)?{id:n.id,a:n.a,b:n.b}:{id:n.id,off:n.off};
const isFig=n=>!!n&&ANN_FIGS.includes(n.kind);
const ANN_MODES={...ANN_NAMES,move:'Flytt'};
function renderSheetsSoon(){clearTimeout(sheetT);sheetT=setTimeout(renderSheets,60)}
function renderSheets(){const box=$('#sheetWrap');if(!box||box.hidden)return;
 try{SHEETS=buildSheets()}catch(e){SHEETS=null;box.innerHTML=`<p class="sheetErr">Kunne ikke lage tegningene: ${esc(e.message)}</p>`;console.error(e);return}paintSheets();propsSoon()}
// Tegner arkene på nytt uten å regne ut tegningene (markering og verktøypunkter)
function paintSheets(){const box=$('#sheetWrap');if(!SHEETS||box.hidden)return;const top=box.scrollTop;
 const left=box.scrollLeft;box.innerHTML=SHEETS.map((s,i)=>`<figure class="sheet" data-i="${i}"><figcaption>Ark ${i+1} av ${SHEETS.length}${ANN.mode?' · <b>'+esc(ANN_MODES[ANN.mode])+':</b> '+esc(annHint()):''}</figcaption>${sheetSVG(s,true,annExtra(s))}</figure>`).join('');sizeSheets();box.scrollTop=top;box.scrollLeft=left;if(CROP)cropGhost()}
// Zoom på arket: SZ = 1 er arket tilpasset bredden på vinduet
// Grunnbredden (arket ved Tilpass) holdes fast mens man zoomer, så arket ikke endrer størrelse når en rullefelt kommer eller går
let sheetBase=0;
function sizeSheets(){const box=$("#sheetWrap");if(!box.classList.contains('zoomed')||!sheetBase)sheetBase=Math.min(box.clientWidth-120-PANEL_R,1500);
 box.querySelectorAll('.sheet').forEach(f=>{f.style.width=Math.round(sheetBase*SZ)+'px';f.style.maxWidth='none'})}
function annHint(){const n=ANN.pts.length;if(ANN.mode==='move')return n||ANN.mv?'Klikk der basispunktet skal flyttes til.':SEL.some(ANN_)?'Klikk et basispunkt.':selVk?'Klikk et basispunkt for tegningen.':'Klikk på en påtegning, eller i en tegning for å flytte hele tegningen (punktet blir basispunkt).';
 return ANN.mode==='text'?'Klikk der teksten skal stå.':ANN.mode==='note'?(n?'Klikk der teksten skal stå.':'Klikk punktet pilen skal peke på.'):
 ANN.mode==='line'?(n?'Klikk andre punkt.':'Klikk første punkt. Det fester seg til hjørner og linjeender.'):ANN.mode==='rect'?(n?'Klikk det motsatte hjørnet.':'Klikk første hjørne.'):ANN.mode==='circle'?(n?'Klikk et punkt på sirkelen.':'Klikk midtpunktet.'):ANN.mode==='poly'?(n<3?(n?'Klikk neste punkt.':'Klikk første punkt.'):'Klikk neste punkt, eller det første punktet (eller Enter) for å lukke figuren.'):
 ['Klikk første punkt. Det fester seg til hjørner og linjeender.','Klikk andre punkt.','Klikk der mållinjen skal ligge.'][n]||''}
const toPaper=(pl,p)=>[pl.x+(p.x-pl.bb.x0)/pl.k,pl.y+(pl.bb.y1-p.y)/pl.k];
function annExtra(sh){return ANN.pts.filter(q=>q.sh===sh).map(q=>toPaper(q.pl,q))}
function sheetHit(e){const svg=e.target.closest&&e.target.closest('svg'),fig=svg&&svg.closest('figure');if(!fig||!SHEETS)return null;const sh=SHEETS[+fig.dataset.i];
 const P=svg.createSVGPoint();P.x=e.clientX;P.y=e.clientY;const q=P.matrixTransform(svg.getScreenCTM().inverse()),pl=sh.place.find(p=>q.x>=p.x-4&&q.x<=p.x+p.w+4&&q.y>=p.y-4&&q.y<=p.y+p.h+4);
 return{sh,q:[q.x,q.y],pl,m:pl&&{x:pl.bb.x0+(q.x-pl.x)*pl.k,y:pl.bb.y1-(q.y-pl.y)*pl.k}}}
// Fest til ender av streker i tegningen (innen 2 mm på papiret), ellers rundet til 10 mm
// Fester også til andre påtegninger (endene av mål og hjelpelinjer), men ikke til den som flyttes (skip)
function annSnap(pl,m,skip){let best=null,bd=2*pl.k;for(const it of pl.L){if((skip&&it.ann===skip)||it.hatch)continue;const ps=it.t==='l'?[it.a,it.b]:it.t==='p'?it.rings.flat():[];
 // målepunktene på et mål er midt i de korte skrå markeringsstrekene
 if(it.t==='l'&&it.ly==='MAAL'&&Math.hypot(it.b[0]-it.a[0],it.b[1]-it.a[1])<3*pl.k)ps.push([(it.a[0]+it.b[0])/2,(it.a[1]+it.b[1])/2]);
 for(const p of ps){const d=Math.hypot(p[0]-m.x,p[1]-m.y);if(d<bd){bd=d;best={x:p[0],y:p[1]}}}}annSnap.hit=!!best;return best?rp(best):{x:Math.round(m.x/10)*10,y:Math.round(m.y/10)*10}}
function annAt(sh,q){let best=null,bd=1.5;const Q={x:q[0],y:q[1]};for(const it of sh.items){if(!it.ann||it.hatch)continue;let d=1e9;
 if(it.t==='l')d=segDist(Q,{x:it.a[0],y:it.a[1]},{x:it.b[0],y:it.b[1]}).d;else if(it.t==='p')d=Math.min(...it.rings.flatMap(r=>r.map((p,i)=>{const b=r[(i+1)%r.length];return segDist(Q,{x:p[0],y:p[1]},{x:b[0],y:b[1]}).d})));
 else if(!it.ang){const w=textW(it.s,it.h,it.bold),x0=it.p[0]-(it.al==='c'?w/2:it.al==='r'?w:0);if(q[0]>=x0-0.5&&q[0]<=x0+w+0.5&&q[1]>=it.p[1]-it.h&&q[1]<=it.p[1]+0.4*it.h)d=0}
 if(d<bd){bd=d;best=it.ann;annAt.item=it}}if(!best)annAt.item=null;return best}
// Samme verktøy igjen beholder verktøyet (som i planen). Mellomrom og Esc går til Velg.
function annMode(m){if(CROP){CROP=null;overlay(null,'')}ANN.mode=m||null;ANN.pts=[];ANN.vk=null;ANN.mv=null;$('#sheetWrap').style.cursor=ANN.mode?'crosshair':'';syncPal();renderProps();paintSheets()}
// Verktøyet blir stående aktivt etter hver påtegning (som i CAD). Den nye er valgt så den kan endres i panelet.
function annFinish(id){ANN.pts=[];ANN.vk=null;SEL=[id];renderProps();paintSheets()}
// Midlertidig påtegning (forhåndsvisning) som papirelementer i en plassert visning
function annPaper(n,pl){const D=mkDraw();drawAnnot(D,pl.k,n);return placeItems(D.L,pl.bb,pl.k,pl.x,pl.y)}
// Beskjær (10. desember 2026): med en visning av en 2D-tegning valgt viser Beskjær hele tegningen svakt der den ligger på arket, og et rektangel
// dras rundt det som skal vises (setSheet vp clip, i mm i tegningen). Har tegningen fast plass, flyttes plassen så det som vises, står der det sto.
let CROP=null;
function cropPl(){if(!CROP||!SHEETS)return null;for(const sh of SHEETS){const pl=sh.place.find(p=>p.vk===CROP.vk);if(pl)return{sh,pl}}return null}
function cropGhost(){const f=cropPl(),V=f&&d2ViewOf(f.pl.vk);if(!V){overlay(null,'');return}const{sh,pl}=f,c=vpOf(pl.vk).clip,P=p=>toPaper(pl,p);
 const g=placeItems(view2d(V.dw,pl.k,true),pl.bb,pl.k,pl.x,pl.y).map(it=>itemSVG(it,false)).join('');let h=`<g opacity="0.3">${g}</g>`;
 if(c){const a=P({x:c.x0,y:c.y1}),b=P({x:c.x1,y:c.y0});h+=`<rect x="${a[0]}" y="${a[1]}" width="${b[0]-a[0]}" height="${b[1]-a[1]}" fill="none" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1.2"/>`}
 if(CROP.q0){const[x0,y0]=CROP.q0,[x1,y1]=CROP.q1;h+=`<rect x="${Math.min(x0,x1)}" y="${Math.min(y0,y1)}" width="${Math.abs(x1-x0)}" height="${Math.abs(y1-y0)}" fill="#d82d20" fill-opacity="0.06" stroke="#d82d20" stroke-width="0.35"/>`}
 overlay(sh,h)}
function cropEnd(){const f=cropPl(),q0=CROP.q0,q1=CROP.q1;if(!f){CROP=null;overlay(null,'');return}
 if(Math.hypot(q1[0]-q0[0],q1[1]-q0[1])<2){CROP.q0=null;cropGhost();return}
 const{sh,pl}=f,vk=pl.vk,m=q=>({x:pl.bb.x0+(q[0]-pl.x)*pl.k,y:pl.bb.y1-(q[1]-pl.y)*pl.k}),a=m(q0),b=m(q1);
 const clip={x0:Math.min(a.x,b.x),y0:Math.min(a.y,b.y),x1:Math.max(a.x,b.x),y1:Math.max(a.y,b.y)},o={clip};
 if(vpOf(vk).x!=null){const an=pl.L.filter(it=>it.ann),ab=an.length?itemsBox(an):null,nb={x0:Math.min(clip.x0,ab?ab.x0:1e18),y1:Math.max(clip.y1,ab?ab.y1:-1e18)};
  Object.assign(o,{x:pl.x+(nb.x0-pl.bb.x0)/pl.k,y:pl.y+(pl.bb.y1-nb.y1)/pl.k,s:sh.idx||0})}
 CROP=null;overlay(null,'');try{run('setSheet',{vp:{[vk]:o}})}catch(e){paintSheets();renderProps()}}
function overlay(sh,html){document.querySelectorAll('#sheetWrap figure').forEach(f=>{const g=f.querySelector('.annOv');if(g)g.innerHTML=SHEETS[+f.dataset.i]===sh?html:''})}
function snapMark(pl,m,snapped){const[x,y]=toPaper(pl,m);return snapped?`<rect x="${x-1}" y="${y-1}" width="2" height="2" fill="none" stroke="#d82d20" stroke-width="0.3"/>`:`<path d="M${x-1.2} ${y}h2.4M${x} ${y-1.2}v2.4" stroke="#d82d20" stroke-width="0.25"/>`}
// Forhåndsvisning under musa: festepunkt, og påtegningen slik den blir med punktene som er klikket
function annPreview(H){if(!H||!H.pl){overlay(null,'');return}
 if(annDrag){const n=annMoved(annDrag,H);overlay(H.sh,n?annPaper(n,annDrag.pl).map(it=>itemSVG(it,true)).join(''):'');return}
 if(!ANN.mode){const id=annAt(H.sh,H.q);$('#sheetWrap').style.cursor=id||viewAt(H.sh,H.q)?'move':'';overlay(null,'');return}
 if(ANN.vk&&ANN.vk!==H.pl.vk){overlay(null,'');return}
 const m=annSnap(H.pl,H.m),P=ANN.pts,snapped=!!annSnap.hit;let n=null;
 if(ANN.mode==='move'){const g=P.length?annShift(ANN_(SEL[0]),V.sub(m,P[0])):null;overlay(H.sh,(g?annPaper(g,P[0].pl).map(it=>itemSVG(it,true)).join('')+`<path d="M${toPaper(P[0].pl,P[0]).join(' ')}L${toPaper(P[0].pl,m).join(' ')}" stroke="#d82d20" stroke-width="0.25" stroke-dasharray="1 0.8"/>`:'')+snapMark(H.pl,m,snapped));return}
 if(ANN.mode==='text')n={kind:'text',p:m,s:ANN.s||'Tekst',h:ANN.h};
 else if(ANN.mode==='note'&&P.length===1)n={kind:'note',p:P[0],q:m,s:ANN.s||'Tekst',h:ANN.h};
 else if(ANN.mode==='dim'&&P.length===1&&V.dist(P[0],m)>1)n={kind:'dim',a:P[0],b:m,off:0,h:ANN.h};
 else if(ANN.mode==='dim'&&P.length===2)n=newDim(P[0],P[1],m,H.pl);
 else if(ANN.mode==='poly'&&P.length)n={kind:'poly',pts:[...P,m],open:P.length<2,fill:ANN.fill,edge:ANN.edge};
 else if(ANN_FIGS.includes(ANN.mode)&&P.length===1&&V.dist(P[0],m)>=1)n={kind:ANN.mode,a:P[0],b:m,fill:ANN.fill,edge:ANN.edge};
 overlay(H.sh,(n?annPaper(n,H.pl).map(it=>itemSVG(it,true)).join(''):'')+snapMark(H.pl,m,snapped))}
// Påtegningen slik den blir etter dra. Merknad: tak i pilspissen flytter bare spissen, tak i teksten flytter bare teksten,
// tak i streken flytter hele. Mål: flytter mållinjen.
function annMoved(D,H){const n=ANN_(D.id);if(!n)return null;const dx=(H.q[0]-D.q0[0])*D.pl.k,dy=-(H.q[1]-D.q0[1])*D.pl.k,mv=p=>({x:r1(p.x+dx),y:r1(p.y+dy)});
 if(n.kind==='text')return{...n,p:mv(n.p)};
 if(n.kind==='note')return D.part==='tip'?{...n,p:mv(n.p)}:D.part==='text'?{...n,q:mv(n.q)}:{...n,p:mv(n.p),q:mv(n.q)};
 if(n.kind==='poly')return{...n,pts:n.pts.map(mv)};if(isFig(n))return{...n,a:mv(n.a),b:mv(n.b)};
 const nn=annNrm(n);return alignDim({...n,off:Math.round((n.off+dx*nn.x+dy*nn.y)/10)*10},D.pl,n.id)}
// Hvilken del av en merknad som ble truffet (mm på papiret)
function notePart(n,pl,q,it){if(n.kind!=='note')return'all';const tp=toPaper(pl,n.p);if(Math.hypot(tp[0]-q[0],tp[1]-q[1])<2.5)return'tip';return it&&it.t==='t'?'text':'all'}
// Nytt mål mellom a og b med mållinjen gjennom c. Retningen er valgt i panelet, eller automatisk ut fra c.
function newDim(a,b,c,pl){const mode=ANN.dimMode==='auto'?autoDimMode(a,b,c):ANN.dimMode,n={kind:'dim',a,b,mode,h:ANN.h};n.off=Math.round(V.dot(V.sub(c,a),annNrm(n))/10)*10;return pl?alignDim(n,pl):n}
// Mållinjen legger seg på linje med andre mål i samme retning når den er innen 2 mm på papiret (pen målsetting i kjeder)
function alignDim(n,pl,skip){const d=annDir(n),nn=annNrm(n),c0=V.dot(n.a,nn)+n.off;let best=null,bd=2*pl.k;alignDim.hit=false;
 for(const it of pl.L){if(it.t!=='l'||it.ly!=='MAAL'||(skip&&it.ann===skip))continue;const u={x:it.b[0]-it.a[0],y:it.b[1]-it.a[1]},L=Math.hypot(u.x,u.y);
  if(L<1||Math.abs(u.x*d.y-u.y*d.x)/L>1e-3)continue;const c=it.a[0]*nn.x+it.a[1]*nn.y,dd=Math.abs(c-c0);if(dd<bd&&dd>0.01){bd=dd;best=c}else if(dd<=0.01){best=c;bd=0}}
 if(best==null)return n;alignDim.hit=true;return{...n,off:r1(best-V.dot(n.a,nn))}}
// Hele påtegningen flyttet med v (Flytt-verktøyet): tekst og merknad flyttes helt, mål flytter mållinjen
function annShift(n,v){if(!n)return null;const mv=p=>({x:r1(p.x+v.x),y:r1(p.y+v.y)});if(n.kind==='text')return{...n,p:mv(n.p)};if(n.kind==='note')return{...n,p:mv(n.p),q:mv(n.q)};if(n.kind==='poly')return{...n,pts:n.pts.map(mv)};if(isFig(n))return{...n,a:mv(n.a),b:mv(n.b)};
 return{...n,off:Math.round((n.off+V.dot(v,annNrm(n)))/10)*10}}
const box_=()=>$('#sheetWrap');
// Tegningen slik den blir når den flyttes (dra, eller Flytt med basispunkt), med hjelpelinjene den fester seg til
function vGhost(D,n){const p=D.pv,dx=n.x-p.x,dy=n.y-p.y,W=D.sh.W,Hh=D.sh.H;
 overlay(D.sh,`<g transform="translate(${dx} ${dy})" opacity="0.55">${D.sh.items.filter(it=>it.vk===p.vk).map(it=>itemSVG(it,true)).join('')}</g><rect x="${n.x-2}" y="${n.y-2}" width="${p.w+4}" height="${p.h+13}" fill="none" stroke="#d82d20" stroke-width="0.35" stroke-dasharray="2 1.2"/>`+
  n.gx.map(g=>`<path d="M${g} 0V${Hh}" stroke="#d82d20" stroke-width="0.2" stroke-dasharray="1 1"/>`).join('')+n.gy.map(g=>`<path d="M0 ${g}H${W}" stroke="#d82d20" stroke-width="0.2" stroke-dasharray="1 1"/>`).join(''))}
box_().addEventListener('pointermove',e=>{if(sheetPan){const b=box_();b.scrollLeft-=e.clientX-sheetPan.x;b.scrollTop-=e.clientY-sheetPan.y;sheetPan.x=e.clientX;sheetPan.y=e.clientY;return}if(!SHEETS)return;
 if(vDrag){const H=sheetHit(e);if(!H||H.sh!==vDrag.sh)return;if(Math.hypot(H.q[0]-vDrag.q0[0],H.q[1]-vDrag.q0[1])>0.8)vDrag.moved=true;if(!vDrag.moved)return;
  const n=vDragPos(vDrag,H.q);vDrag.to=n;vGhost(vDrag,n);return}
 if(ANN.mv){const H=sheetHit(e);if(H&&H.sh===ANN.mv.sh)vGhost(ANN.mv,vDragPos(ANN.mv,H.q));return}
 if(CROP){if(CROP.q0){const H=sheetHit(e),f=cropPl();if(H&&f&&H.sh===f.sh){CROP.q1=H.q;cropGhost()}}return}
 annPreview(sheetHit(e))});
box_().addEventListener('pointerleave',()=>{if(CROP){if(!CROP.q0)cropGhost();return}if(!annDrag)overlay(null,'')});
box_().addEventListener('contextmenu',e=>e.preventDefault());
// Musehjul zoomer rundt musepekeren, som i planen
// Punktet under musa står i ro: samme brøkdel av arket (svg) før og etter (marger og bildetekst skaleres ikke). Står musa utenfor arket
// (på den grå flaten), holdes det nærmeste punktet på arket i ro der det er, så arket ikke skyves bort.
const sPad=(b,k)=>parseFloat(getComputedStyle(b)['padding'+k])||0,sSetPad=(b,k,v)=>{b.style['padding'+k]=Math.max(0,v)+'px'};
const SHEET_PAD={l:100,t:16,get r(){return 16+PANEL_R},b:16},SHEET_AX=[['Left','Right','l','r','scrollLeft','clientWidth','w'],['Top','Bottom','t','b','scrollTop','clientHeight','h']];
// størrelsen på arkene (alt innhold i boksen), med margen under det siste
function sheetExt(b){const rs=[...b.children].filter(c=>c.offsetParent!==null).map(c=>c.getBoundingClientRect());if(!rs.length)return{w:0,h:0};
 return{w:Math.max(...rs.map(r=>r.right))-Math.min(...rs.map(r=>r.left)),h:Math.max(...rs.map(r=>r.bottom))-Math.min(...rs.map(r=>r.top))+20}}
// Plasser arkene i én retning: o = start på arkene i boksen (luft foran minus rulling). Ligger o innenfor luften, flyttes arkene med luften
// og det rulles ikke. Ellers rulles det, og luften bak gjøres akkurat stor nok til å rulle så langt. Luften foran blir aldri større enn boksen.
function sheetPlace(b,o,[P1,P2,k1,k2,scr,cli,dim],x){const c=b[cli],b1=SHEET_PAD[k1],b2=SHEET_PAD[k2],size=x[dim];o=Math.min(o,c-b2);let p1=o,s=0;if(o<b1){p1=b1;s=b1-o}
 sSetPad(b,P1,p1);sSetPad(b,P2,Math.max(b2,s>0?Math.ceil(s+c-p1-size):Math.floor(c-p1-size)));b[scr]=s}
box_().addEventListener('wheel',e=>{if(!SHEETS)return;e.preventDefault();const b=box_(),svgs=[...b.querySelectorAll('.sheet svg')].filter(s=>!s.parentElement.closest('svg'));
 // står musa ved siden av arkene, brukes arket som ligger nærmest musa
 const gap=s=>{const r=s.getBoundingClientRect();return Math.hypot(Math.max(r.left-e.clientX,0,e.clientX-r.right),Math.max(r.top-e.clientY,0,e.clientY-r.bottom))};
 const g=svgs.find(s=>s.contains(e.target))||svgs.slice().sort((a,c)=>gap(a)-gap(c))[0],r0=g&&g.getBoundingClientRect();
 const cl=v=>Math.max(0,Math.min(1,v)),fx=r0?cl((e.clientX-r0.left)/r0.width):0,fy=r0?cl((e.clientY-r0.top)/r0.height):0,ax=r0?r0.left+fx*r0.width:0,ay=r0?r0.top+fy*r0.height:0;
 // Første zoom: arket slutter å være sentrert (klassen zoomed), og plassen til venstre blir luft i stedet, så ingenting hopper
 if(g&&!b.classList.contains('zoomed')){const sh=g.closest('.sheet'),ml=sh?sh.getBoundingClientRect().left-b.getBoundingClientRect().left-b.clientLeft-sPad(b,'Left')+b.scrollLeft:0;sSetPad(b,'Left',sPad(b,'Left')+Math.max(0,ml));b.classList.add('zoomed')}
 SZ=Math.max(0.4,Math.min(8,SZ*Math.exp(-e.deltaY*0.0015)));sizeSheets();if(!g)return;
 // første runde plasserer alltid (luften bak må passe til den nye størrelsen, også når punktet står i ro av seg selv)
 for(let k=0;k<3;k++){const r=g.getBoundingClientRect(),d=[r.left+fx*r.width-ax,r.top+fy*r.height-ay];if(k>0&&Math.abs(d[0])<0.3&&Math.abs(d[1])<0.3)break;
  const x=sheetExt(b);SHEET_AX.forEach((A,i)=>sheetPlace(b,sPad(b,A[0])-b[A[4]]-d[i],A,x))}},{passive:false});
function sheetFit(){SZ=1;const b=box_();for(const k of['Bottom','Right','Left','Top'])b.style['padding'+k]='';b.classList.remove('zoomed');sheetBase=0;sizeSheets();b.scrollTo(0,0)}
// Endrer vinduet størrelse mens arket er zoomet, hentes arket inn igjen så minst 200 px av det (eller hele) er synlig, og luften passer i boksen
function sheetNorm(){const b=box_();if(!b.classList.contains('zoomed'))return;const x=sheetExt(b);
 for(const A of SHEET_AX){const v=Math.min(x[A[6]],200),o=sPad(b,A[0])-b[A[4]];sheetPlace(b,Math.max(v-x[A[6]],Math.min(o,b[A[5]]-v)),A,x)}}
// sheetNorm bare når selve boksen har endret størrelse (vinduet), ikke når luften eller et rullefelt endres
let sheetBox='';
new ResizeObserver(()=>{if(!sheetOn)return;sizeSheets();const r=box_().getBoundingClientRect(),k=Math.round(r.width)+'x'+Math.round(r.height);if(k!==sheetBox){const was=sheetBox;sheetBox=k;if(was)sheetNorm()}}).observe(box_());
// Høyre og midtre knapp: dra panorerer. Høyreklikk uten å dra avbryter punktene som er klikket (når knappen slippes).
box_().addEventListener('pointerdown',e=>{if(e.button===1||e.button===2){e.preventDefault();sheetPan={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,rc:e.button===2};return}
 if(e.button!==0)return;
 // et klikk rett etter en ny tekst eller merknad (andre klikk i et dobbeltklikk) lager ikke en til oppå
 if((ANN.mode==='text'||ANN.mode==='note')&&!ANN.pts.length){const g=annGuard;if(performance.now()-g.t<450&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<6){e.preventDefault();return}}
 // dobbeltklikk: to trykk på samme sted, begge uten verktøy (et klikk som laget en påtegning, og så Esc og et raskt trykk for å dra den, er ikke dobbeltklikk)
 {const t=performance.now(),L=lastSheetDown;lastSheetDown={t,x:e.clientX,y:e.clientY,m:ANN.mode};if(!CROP&&!ANN.mode&&!L.m&&t-L.t<450&&Math.hypot(e.clientX-L.x,e.clientY-L.y)<6){e.preventDefault();lastSheetDown.t=0;annDrag=null;vDrag=null;sheetDbl(e);return}}
 const H=sheetHit(e);if(!H)return;e.preventDefault();
 if(CROP){const f=cropPl();if(!f||H.sh!==f.sh){toast('Dra rektangelet på arket der tegningen ligger');return}CROP.q0=CROP.q1=H.q;cropGhost();return}
 if(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))document.activeElement.blur();
 if(ANN.mode==='move'){
  // Flytt en hel tegning med basispunkt: første klikk er basispunktet, andre er der det skal
  if(ANN.mv){const D=ANN.mv;ANN.mv=null;overlay(null,'');if(H.sh!==D.sh){toast('Klikk på samme ark');paintSheets();return}const n=vDragPos(D,H.q);run('setSheet',{vp:{[D.pv.vk]:{x:n.x,y:n.y,s:D.sh.idx||0}}});return}
  if(!ANN.pts.length){const id=H.pl&&(annAt(H.sh,H.q)||(SEL.find(ANN_)||null));
   if(!id){const pv=(selVk&&H.sh.place.find(p=>p.vk===selVk))||viewAt(H.sh,H.q);if(!pv){toast('Klikk på en påtegning eller i en tegning først');return}
    SEL=[];selVk=pv.vk;ANN.mv={pv,sh:H.sh,q0:H.q};renderProps();paintSheets();return}
   const n=ANN_(id);if(n.view!==H.pl.vk){toast('Basispunktet må ligge i samme tegning som påtegningen');return}const m=annSnap(H.pl,H.m,id);
   SEL=[id];ANN.vk=H.pl.vk;ANN.pts=[{...m,pl:H.pl,sh:H.sh}];renderProps();paintSheets();return}
  if(!H.pl||H.pl.vk!==ANN.vk){toast('Klikk i samme tegning');return}const m=annSnap(H.pl,H.m,SEL[0]),g=annShift(ANN_(SEL[0]),V.sub(m,ANN.pts[0]));ANN.pts=[];ANN.vk=null;
  if(g)run('updateAnnot',annUpd(g));return}
 // Tekst og merknad: klikk på en tekst som finnes, åpner den i tekstvinduet (som i planen), og et klikk rett etter en ny tekst
 // (andre klikk i et dobbeltklikk) lager ikke en til oppå
 // Med Tekst gjelder det også tekst fra planen, som i planen (romnavn endres med dobbeltklikk i Velg, og med Merknad kan pilen peke på tekst)
 if((ANN.mode==='text'||ANN.mode==='note')&&!ANN.pts.length){const id=annAt(H.sh,H.q),n=id&&ANN_(id);if((n&&(n.kind==='text'||n.kind==='note'))||(!n&&ANN.mode==='text'&&textAt(H.sh,H.q)?.tx)){annGuard={t:performance.now(),x:e.clientX,y:e.clientY};sheetDbl(e);return}}
 if(ANN.mode){if(!H.pl){toast('Klikk inne i en av tegningene');return}if(ANN.vk&&ANN.vk!==H.pl.vk){toast('Klikk i samme tegning som første punkt');return}
  const m=annSnap(H.pl,H.m);ANN.vk=H.pl.vk;ANN.pts.push({...m,pl:H.pl,sh:H.sh});const P=ANN.pts,view=ANN.vk,xy=p=>({x:p.x,y:p.y}),guard=()=>{annGuard={t:performance.now(),x:e.clientX,y:e.clientY}};
  try{if(ANN.mode==='text'){guard();return annFinish(run('addAnnot',{view,kind:'text',p:xy(P[0]),s:ANN.s,h:ANN.h}))}
   if(ANN.mode==='note'&&P.length===2){guard();return annFinish(run('addAnnot',{view,kind:'note',p:xy(P[0]),q:xy(P[1]),s:ANN.s,h:ANN.h}))}
   if(ANN.mode==='dim'&&P.length===2&&V.dist(P[0],P[1])<1){P.pop();return}
   // friform: klikk på det første punktet (innen 1,5 mm på arket) eller Enter lukker figuren. Et klikk på samme punkt to ganger teller ikke.
   if(ANN.mode==='poly'){const L=P.length;if(L>=2&&V.dist(P[L-1],P[L-2])<1){P.pop();return}
    if(L===3&&V.dist(P[2],P[0])<1.5*H.pl.k){P.pop();toast('Friformen trenger minst 3 punkter før den lukkes');return}
    if(L>=4&&V.dist(P[L-1],P[0])<1.5*H.pl.k){P.pop();return annFinish(run('addAnnot',{view,kind:'poly',pts:P.map(xy),...annFillArgs()}))}}
   else if(ANN_FIGS.includes(ANN.mode)&&P.length===2){if(V.dist(P[0],P[1])<1){P.pop();return}return annFinish(run('addAnnot',{view,kind:ANN.mode,a:xy(P[0]),b:xy(P[1]),...(ANN.mode!=='line'&&annFillArgs())}))}
   if(ANN.mode==='dim'&&P.length===3){const n=newDim(P[0],P[1],P[2],H.pl);return annFinish(run('addAnnot',{view,kind:'dim',a:xy(n.a),b:xy(n.b),off:n.off,mode:n.mode,h:ANN.h}))}}catch(er){ANN.pts=[];ANN.vk=null}
  paintSheets();renderProps();return}
 const id=annAt(H.sh,H.q),it=annAt.item;SEL=id?[id]:[];if(id){const n=ANN_(id),pl=H.sh.place.find(p=>p.vk===n.view);if(pl)annDrag={id,q0:H.q,pl,part:notePart(n,pl,H.q,it)}}
 // ingen påtegning under musa: velg tegningen og dra den til ny plass på arket
 else{const pv=viewAt(H.sh,H.q);selVk=pv?pv.vk:null;if(pv)vDrag={pv,sh:H.sh,q0:H.q,moved:false}}
 renderProps();paintSheets()});
const ANN_=id=>M.annots.find(a=>a.id===id);
// Dobbeltklikk på arket: endre teksten i en påtegning der den står, eller målestokken for tegningen
// Arket tegnes på nytt ved hvert klikk, så nettleserens dblclick kommer ikke alltid. Dobbeltklikk kjennes igjen her i stedet.
let lastSheetDown={t:0,x:0,y:0},annGuard={t:0,x:0,y:0};
// Tekst fra modellen på arket (romnavn, tekst i planen) under et punkt
function textAt(sh,q){for(const it of sh.items){if(it.t!=='t'||!(it.room||it.tx))continue;
 if(it.ang){if(Math.hypot(q[0]-it.p[0],q[1]-it.p[1])<it.h*1.2)return it;continue}
 const w=textW(it.s,it.h,it.bold),x0=it.p[0]-(it.al==='c'?w/2:it.al==='r'?w:0);if(q[0]>=x0-0.5&&q[0]<=x0+w+0.5&&q[1]>=it.p[1]-it.h-0.3&&q[1]<=it.p[1]+0.4*it.h)return it}return null}
function sheetDbl(e){const H=sheetHit(e);if(!H)return;vDrag=null;overlay(null,'');const id=annAt(H.sh,H.q),n=id&&ANN_(id),X=e.clientX,Y=e.clientY;
 if(n&&(n.kind==='text'||n.kind==='note')){SEL=[id];renderProps();paintSheets();textEd(X,Y,n.kind==='note'?'Merknad':'Tekst',[{k:'s',label:'Tekst',v:n.s,multi:1},{k:'h',label:'Tekststørrelse (mm på arket)',v:n.h,num:1}],o=>run('updateAnnot',{id,s:o.s,h:numIn(o.h)}));return}
 if(n)return;
 // romnavn og tekst fra planen, og tegningshodet, endres der de står
 const it=textAt(H.sh,H.q),rm=it&&it.room&&ROOM(it.room),tx=it&&it.tx&&TXT(it.tx);
 if(rm){textEd(X,Y,'Rom',[{k:'nr',label:'Nummer',v:rm.nr},{k:'name',label:'Navn',v:rm.name||rm.func||'',wide:1}],o=>run('updateRoom',{id:rm.id,nr:o.nr,name:o.name}));return}
 if(tx){textEd(X,Y,'Tekst',[{k:'s',label:'Tekst',v:tx.s,wide:1},{k:'h',label:'Høyde (mm)',v:tx.h,num:1}],o=>run('updateText',{id:tx.id,s:o.s,h:numIn(o.h)}));return}
 const tb=H.sh.tb;if(tb&&H.q[0]>=tb.x0&&H.q[0]<=tb.x1&&H.q[1]>=tb.y0&&H.q[1]<=tb.y1){const S=M.sheet,F=[['name','Tiltak',M.name,1],['owner','Tiltakshaver',S.owner,1],['addr','Adresse',S.addr,1],['gnr','Gnr/bnr',S.gnr],['kommune','Kommune',S.kommune],['drawn','Tegnet av',S.drawn],['date','Dato',S.date],['nr','Tegningsnr',S.nr],['rev','Revisjon',S.rev]];
  textEd(X,Y,'Tegningshode',F.map(([k,label,v,wide])=>({k,label,v:v||'',wide})),o=>{const{name,...rest}=o;runBatch([...(name!==M.name?[['setName',{name}]]:[]),['setSheet',rest]])});return}
 const pv=viewAt(H.sh,H.q);if(!pv)return;selVk=pv.vk;renderProps();paintSheets();
 textEd(e.clientX,e.clientY,pv.title,[{k:'k',label:'Målestokk 1:',v:pv.k,num:1}],o=>{const v=Math.round(numIn(o.k));run('setSheet',{vp:{[pv.vk]:{scale:v===M.sheet.scale?'':v}}})})}
addEventListener('pointercancel',()=>{annDrag=null;sheetPan=null;if(vDrag){vDrag=null;overlay(null,'')}});
addEventListener('pointerup',e=>{const P_=sheetPan;sheetPan=null;
 if(CROP&&CROP.q0&&!P_){cropEnd();return}
 // høyreklikk uten å dra: som Esc (punktene, så verktøyet, så markeringen)
 if(P_&&P_.rc&&Math.hypot(e.clientX-P_.x0,e.clientY-P_.y0)<5){if(CROP){CROP=null;overlay(null,'');paintSheets();renderProps();return}if(ANN.pts.length||ANN.mv){ANN.pts=[];ANN.vk=null;ANN.mv=null;overlay(null,'');paintSheets();renderProps();return}
  if(ANN.mode){annMode(null);return}if(SEL.length||selVk){SEL=[];selVk=null;renderProps();paintSheets()}return}
 if(vDrag){const D=vDrag;vDrag=null;overlay(null,'');if(D.moved&&D.to)run('setSheet',{vp:{[D.pv.vk]:{x:D.to.x,y:D.to.y,s:D.sh.idx||0}}});return}
 if(!annDrag)return;const D=annDrag;annDrag=null;const H=sheetHit(e);overlay(null,'');if(!H)return;
 if(Math.hypot(H.q[0]-D.q0[0],H.q[1]-D.q0[1])<0.5)return;const n=annMoved(D,H);if(!n)return;
 run('updateAnnot',annUpd(n))});
// Hurtigtaster i arkvisningen, de samme som i planen der det finnes noe tilsvarende: M flytt, T mål, X tekst, P merknad med pil,
// F tilpass, Esc/mellomrom avslutter. Tegneverktøy for modellen (vegg, dør osv.) virker bare i planen og sender deg ikke dit.
addEventListener('keydown',e=>{if(!sheetOn||typingInField()||e.ctrlKey||e.metaKey||e.altKey||dlgOpen())return;
 // en åpen meny lukkes av Esc i den vanlige tastaturbehandlingen, uten at verktøyet bak avsluttes
 if(e.key==='Escape'&&($('#fileMenu').open||$('#snapMenu').open||$('#helpMenu').open))return;
 const k=e.key.toLowerCase(),stop=()=>{e.preventDefault();e.stopImmediatePropagation()},sh=e.shiftKey?-1:1;
 // Backspace tar bort siste klikkede punkt (eller basispunktet i Flytt). Midt i en påtegning sletter verken Backspace eller Delete noe,
 // og Backspace med et verktøy valgt sletter ikke (bruk Delete, eller Velg).
 if(e.key==='Backspace'||e.key==='Delete'){
  if(ANN.pts.length||ANN.mv){stop();if(e.key==='Backspace'){if(ANN.mv)ANN.mv=null;else{ANN.pts.pop();if(!ANN.pts.length)ANN.vk=null}overlay(null,'');paintSheets();renderProps()}return}
  if(annDrag||vDrag||(e.key==='Backspace'&&ANN.mode)){stop();return}}
 // tall og Enter gjentar flyttinger i planen. På arket gjør de ingenting.
 if(e.key==='Enter'&&ANN.mode==='poly'&&ANN.pts.length>=3){stop();try{annFinish(run('addAnnot',{view:ANN.vk,kind:'poly',pts:ANN.pts.map(p=>({x:p.x,y:p.y})),...annFillArgs()}))}catch(er){ANN.pts=[];ANN.vk=null;paintSheets();renderProps()}return}
 if(e.key==='Enter'||/^[0-9.,-]$/.test(e.key)){stop();return}
 // samme verktøytast igjen beholder verktøyet. Merknad med pil er en variant av Tekst: X, og S bytter mellom dem.
 const m={x:'text',t:'dim',m:'move',l:'line',k:'rect',c:'circle',o:'poly'}[k];
 if(m){stop();if(!(m==='text'&&ANN.mode==='note')&&ANN.mode!==m)annMode(m);return}
 if(k==='s'){stop();if(ANN.mode==='text'||ANN.mode==='note'){annMode(ANN.mode==='text'?'note':'text');toast(ANN.mode==='note'?'Merknad med pil (S tilbake til tekst)':'Tekst (S for merknad med pil)')}else toast('S bytter mellom tekst og merknad med pil. Trykk X først.');return}
 if(k==='p'){stop();toast('Merknad med pil: trykk X for tekst og så S');return}
 if(k==='f'){stop();sheetFit();return}
 // A går tilbake dit du var. Visningstastene V, G, B og R virker også fra arket.
 if(k==='a'){stop();setMainView(prevView||'plan');return}
 const mv={v:'plan',g:'found',b:'slab',r:'roof',y:'d2'}[k];if(mv){stop();setMainView(mv);return}
 // Tab: retning på mål, og tekststørrelse på tekst og merknad. Uten verktøy: på den valgte påtegningen.
 if(e.key==='Tab'){if($('#props').contains(document.activeElement))return;stop();const SZS=[2.5,3.5,5,7],mm=v=>String(v).replace('.',',')+' mm';
  if(ANN.mode==='dim'){ANN.dimMode=nextOf(['auto','h','v','a'],ANN.dimMode,sh);toast('Mål: '+DIM_WORDS[ANN.dimMode].toLowerCase()+' (Tab for neste)');renderProps();annPreview(null);return}
  if(ANN.mode==='text'||ANN.mode==='note'){ANN.h=nextOf(SZS,ANN.h,sh);toast('Tekststørrelse '+mm(ANN.h)+' (Tab for neste)');renderProps();return}
  const sa=SEL.length===1&&ANN_(SEL[0]);
  if(sa&&sa.kind==='dim'){const v=nextOf(['h','v','a'],sa.mode||'a',sh);run('updateAnnot',{id:sa.id,mode:v});toast('Mål: '+DIM_WORDS[v].toLowerCase()+' (Tab for neste)');return}
  if(isFig(sa)){toast('En figur har ingen tekststørrelse');return}
  if(sa){const v=nextOf(SZS,sa.h,sh);run('updateAnnot',{id:sa.id,h:v});toast('Tekststørrelse '+mm(v)+' (Tab for neste)');return}
  toast('Tab bytter retning på mål og størrelse på tekst. Velg Mål (T) eller Tekst (X), eller en påtegning.');return}
 if(k.length===1&&'wdnioqeh'.includes(k)){stop();toast('Det verktøyet tegner i modellen. Trykk V for planen, G for fundament, B for dekker eller R for tak.');return}
 // Mellomrom: tilbake til Velg. Esc: avbryt det som pågår (dra, punktene som er klikket), så verktøyet, så markeringen.
 if(e.key===' '){stop();annMode(null);return}
 if(e.key==='Escape'){stop();
  if(CROP){CROP=null;overlay(null,'');paintSheets();renderProps();return}
  if(annDrag||vDrag){annDrag=null;vDrag=null;overlay(null,'');paintSheets();return}
  if(ANN.pts.length||ANN.mv){ANN.pts=[];ANN.vk=null;ANN.mv=null;overlay(null,'');paintSheets();renderProps();return}
  if(ANN.mode){annMode(null);return}
  if(SEL.length||selVk){SEL=[];selVk=null;renderProps();paintSheets()}}},true);
function showSheets(on){if(on&&!sheetOn){prevView=mainView;lastOp=null;typed=''}sheetOn=on;const was=mainView;mainView=on?'sheet':prevView&&palHas(prevView,tool)?prevView:'plan';d2ViewSwap(was,mainView);$('#sheetWrap').hidden=!on;layoutUI(false);if(!on){CROP=null;ANN.mode=null;ANN.pts=[];ANN.mv=null;SEL=SEL.filter(id=>!ANN_(id))}
 // på arket kan bare påtegninger velges og slettes: det som var valgt i modellen, slippes
 else SEL=SEL.filter(id=>ANN_(id));
 if(on){if(tool!=='select')setTool('select');renderSheets()}else draw();syncPal();renderProps()}
syncPal();
const DIM_MODES={h:DIM_WORDS.h,v:DIM_WORDS.v,a:DIM_WORDS.a};
function annEditor(n){if(isFig(n))return`<h3>Valgt: ${esc(ANN_NAMES[n.kind].toLowerCase())}</h3>
 ${ANN_FILLABLE.includes(n.kind)?rowS('Fyll','fill',opts(FILL_NAMES,n.fill||'')):''}${n.fill?`<div class="lay"><input type="checkbox" id="annEdge"${n.edge===0?'':' checked'}><label for="annEdge">Kantlinje</label></div>`:''}
 <div class="btns"><button class="danger" data-a="annDel">Slett</button></div><p class="muted">Dra figuren for å flytte den, eller bruk Flytt (M) med basispunkt. Mellomrom går tilbake til Velg.</p>`;
 return`<h3>Valgt: ${esc(ANN_NAMES[n.kind].toLowerCase())}</h3>
 ${n.kind!=='dim'?'<div class="row"><label>Tekst</label><textarea data-f="s" rows="2"></textarea></div>':rowS('Retning','mode',opts(DIM_MODES,n.mode||'a'))}${rowN('Tekststørrelse (mm)','h',0.5)}${n.kind==='dim'?rowN('Avstand mållinje (mm)','off',50):''}
 <div class="btns"><button class="danger" data-a="annDel">Slett</button></div>
 <p class="muted">${n.kind==='note'?'Dra i pilspissen for å flytte bare spissen, i teksten for å flytte bare teksten, eller i streken for å flytte hele merknaden. ':n.kind==='dim'?'Dra målet for å flytte mållinjen. ':'Dra teksten for å flytte den. '}Mellomrom går tilbake til Velg.</p>`}
// Feltene for neste påtegning som lages
function annNewFields(){return ANN.mode==='dim'?`<div class="row" style="margin-top:8px"><label>Retning</label><select id="annD">${opts({auto:DIM_WORDS.auto+' (etter hvor du klikker)',...DIM_MODES},ANN.dimMode)}</select></div>`:
 `<div class="row" style="margin-top:8px"><label>${ANN.mode?'Tekst':'Tekst for ny'}</label><textarea id="annS" rows="2" title="Shift+Enter gir ny linje">${esc(ANN.s)}</textarea></div>`}
function panelSheet(P){const S=M.sheet,ax=mainAxis(),c=cutLine(),across=S.cut.dir!=='along',nDir=across?ax.u:ax.v,sa=SEL.length===1?ANN_(SEL[0]):null;
 // Er en påtegning valgt (og man ikke holder på å lage en ny), viser feltene den valgte. Ellers feltene for ny påtegning.
 const editSel=sa&&(!ANN.mode||ANN.mode==='move');
 // Påtegningsverktøyene står i menyen til venstre (JLo 10. desember 2026). Panelet viser feltene for verktøyet eller den valgte påtegningen,
 // som verktøypanelet i planen, og ellers tegningene og innstillingene for arket.
 const annOn=ANN.mode||editSel;
 P.innerHTML=annOn?`<h2>${editSel?'Påtegning':esc(ANN_MODES[ANN.mode])}</h2>
 ${!editSel&&ANN_FILLABLE.includes(ANN.mode)?`<div class="row" style="margin-top:8px"><label>Fyll</label><select id="annF">${opts(FILL_NAMES,ANN.fill)}</select></div>${ANN.fill?`<div class="lay"><input type="checkbox" id="annE"${ANN.edge?' checked':''}><label for="annE">Kantlinje</label></div>`:''}`:''}
 ${editSel||ANN.mode==='move'||ANN_FIGS.includes(ANN.mode)?'':annNewFields()+`<div class="row"><label>Tekststørrelse (mm)</label><input id="annH" class="num" type="number" step="0.5" min="1" value="${ANN.h}"></div>`}
 <div id="annEd">${editSel?annEditor(sa):''}</div>
 <p class="muted">${ANN.mode?esc(annHint())+' Du ser resultatet under musa før du klikker. En rød firkant betyr at punktet fester seg til tegningen. '+(ANN.mode==='dim'?'Tab bytter retning. ':ANN.mode==='move'||ANN_FIGS.includes(ANN.mode)?'':'Tab bytter tekststørrelse, S bytter mellom tekst og merknad med pil. ')+'Esc eller høyreklikk avbryter, mellomrom går tilbake til Velg.':''}</p>`
 :`<h2>Tegningsark</h2>
 ${viewList()}
 <div id="sheetForm"><h3>Tegningshode</h3>
 <div class="row"><label>Tiltak</label><input data-f="name"></div>
 <div class="row"><label>Tiltakshaver</label><input data-f="owner"></div>
 <div class="row"><label>Adresse</label><input data-f="addr"></div>
 <div class="row"><label>Gnr/bnr</label><input data-f="gnr" placeholder="12/34"></div>
 <div class="row"><label>Kommune</label><input data-f="kommune"></div>
 <div class="row"><label>Tegnet av</label><input data-f="drawn"></div>
 <div class="row"><label>Dato</label><input data-f="date" placeholder="${dateNo()} (i dag)"></div>
 <div class="row"><label>Tegningsnr</label><input data-f="nr" placeholder="A"></div>
 <div class="row"><label>Revisjon</label><input data-f="rev" placeholder="-"></div>
 ${rowS('Arkformat','format',Object.keys(SHEET_FORMATS).map(f=>`<option value="${f}">${f} liggende</option>`).join(''))}
 ${rowS('Målestokk (standard)','scale',SHEET_SCALES.map(s=>`<option value="${s}">1:${s}</option>`).join(''))}
 <div class="row"><label>Kote gulv (moh)</label><input class="num" data-f="kote" placeholder="tom: ±0 ved gulv"></div>
 <h3>Snitt A-A</h3>
 ${rowS('Retning','cut.dir','<option value="across">På tvers av mønet</option><option value="along">Langs mønet</option>')}
 <div class="row"><label>Fra ${compass(V.mul(nDir,-1))}veggen (mm)</label><input class="num" data-f="cut.pos" placeholder="${c?Math.round(c.pos-c.lo):''} (midt)"></div>
 <div class="lay"><input type="checkbox" id="sFlip"${S.cut.flip?' checked':''}><label for="sFlip">Se mot ${compass(V.mul(nDir,-1))} (ellers mot ${compass(nDir)})</label></div>
 <h3>Kledning og tekking</h3>
 ${rowS('Mønster på fasader','pattern','<option value="full">Fullt mønster</option><option value="corner">Bare ved hjørnene</option><option value="off">Av</option>')}
 <div class="btns"><button data-a="matnotes">${M.annots.some(n=>n.auto==='mat')?'Oppdater materialtekster':'Lag materialtekster på fasadene'}</button></div>
 <p class="muted">Kledningen velges på veggtypen (Prosjekt) eller på hver vegg, tekkingen på taket. Materialtekstene er vanlige merknader som kan flyttes, endres eller slettes.</p>
 <h3>Mål</h3>
 <div class="lay"><input type="checkbox" id="sAuto"${S.autoDims?' checked':''}><label for="sAuto">Automatiske mål rundt bygget</label></div>
 <div class="lay"><input type="checkbox" id="sUser"${S.userDims?' checked':''}><label for="sUser">Ta med mål tegnet i planen</label></div>
 <h3>Farge</h3>
 <div class="lay"><input type="checkbox" id="sColor"${S.color?' checked':''}><label for="sColor">Farge på planene (veggtypene, søyler og møbler)</label></div>
 <h3>Inventar</h3>
 <div class="lay"><input type="checkbox" id="sFurn"${S.furnSec?' checked':''}><label for="sFurn">Vis møbler på fasadene</label></div>
 <h3>Dør- og vindusskjema</h3>
 <div class="lay"><input type="checkbox" id="sSched"${S.schedule?' checked':''}><label for="sSched">Lag dør- og vindusskjema</label></div>
 <p class="muted">Like dører og vinduer samles i typer (D1, D2 … og V1, V2 …) med mål og antall. Typen står ved hver åpning i planene på arket.</p>
 <div class="btns"><button data-a="pdf">Eksporter PDF …</button><button data-a="dxf">Eksporter DXF …</button><button data-a="back">Tilbake til planen</button></div>
 <p class="muted">Tegningene lages fra modellen og oppdateres når du endrer den. DXF-en er i mm på papiret (1:${S.scale}), med lag for kontur, mål, tekst og skravur.</p></div>
 <h3>Bruk</h3>
<p class="muted">Tekst (X), merknad, mål (T), linje (L), firkant (K) og sirkel (C) velger du i menyen til venstre. Klikk på en påtegning for å velge og endre den, og dra for å flytte. Dobbeltklikk på tekst, romnavn eller tegningshodet for å skrive. Musehjulet zoomer, høyreklikk og dra panorerer, F tilpasser arket til vinduet. V går til planen, A tilbake dit du var.</p>`;
 P.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{b.blur();annMode(b.dataset.m)});
 P.querySelectorAll('select[data-vs]').forEach(s=>s.onchange=()=>{s.blur();run('setSheet',{vp:{[s.dataset.vs]:{scale:s.value}}})});
 P.querySelectorAll('[data-vauto]').forEach(b=>b.onclick=()=>{b.blur();run('setSheet',{vp:{[b.dataset.vauto]:{x:''}}})});
 P.querySelectorAll('[data-vsel]').forEach(td=>td.onclick=()=>{selVk=td.dataset.vsel;if(CROP&&CROP.vk!==selVk){CROP=null;overlay(null,'')}renderProps();paintSheets()});
 if($('#vArk')){const vk=selVk,B=a=>$('#viewOpts [data-a='+a+']');
  if(B('v2clip'))B('v2clip').onclick=e=>{e.currentTarget.blur();CROP={vk};renderProps();cropGhost()};if(B('v2all'))B('v2all').onclick=e=>{e.currentTarget.blur();run('setSheet',{vp:{[vk]:{clip:null}}})};
  if(B('v2copy'))B('v2copy').onclick=e=>{e.currentTarget.blur();const n=run('copyView2d',{view:vk});selVk=n;renderProps()};if(B('v2del'))B('v2del').onclick=e=>{e.currentTarget.blur();run('deleteView2d',{view:vk});selVk=null;renderProps()};$('#vArk').onchange=e=>{e.target.blur();run('setSheet',{vp:{[vk]:{x:'',ark:e.target.value}}})};
  for(const[id,key]of[['#vDims','dims'],['#vText','text']])if($(id))$(id).onchange=e=>run('setSheet',{vp:{[vk]:{[key]:e.target.checked?1:0}}})}
 const va=P.querySelector('[data-a=vautoall]');if(va)va.onclick=()=>{va.blur();const vp={};for(const[vk,o]of Object.entries(M.sheet.vp||{}))if(o.x!=null)vp[vk]={x:''};run('setSheet',{vp})};
 if($('#annS')){$('#annS').oninput=e=>{ANN.s=e.target.value};$('#annS').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();e.target.blur()}e.stopPropagation()}}if($('#annD'))$('#annD').onchange=e=>{ANN.dimMode=e.target.value;e.target.blur()};
 if($('#annF'))$('#annF').onchange=e=>{ANN.fill=e.target.value;e.target.blur();renderProps();paintSheets()};
 if($('#annE'))$('#annE').onchange=e=>{ANN.edge=e.target.checked?1:0;e.target.blur();paintSheets()};
 if($('#annH'))$('#annH').onchange=e=>{const v=+String(e.target.value).replace(',','.');if(v>0)ANN.h=v};
 if(editSel){const ed=$('#annEd');bindForm(ed,sa,(path,v)=>{try{run('updateAnnot',{id:sa.id,[path]:v})}catch(e){}});
  const ae=$('#annEdge');if(ae)ae.onchange=()=>{ae.blur();try{run('updateAnnot',{id:sa.id,edge:ae.checked?1:0})}catch(e){renderProps()}};ed.querySelector('[data-a=annDel]').onclick=()=>run('delete',{id:sa.id})}
 if(!$('#sheetForm'))return;
 bindForm($('#sheetForm'),{name:M.name,...S,cut:{...S.cut}},(path,v)=>{try{if(path==='name')run('setName',{name:v});else if(path.startsWith('cut.'))run('setSheet',{cut:{[path.slice(4)]:v}});else run('setSheet',{[path]:v})}catch(e){renderProps()}});
 $('#sFlip').onchange=e=>run('setSheet',{cut:{flip:e.target.checked?1:0}});$('#sAuto').onchange=e=>run('setSheet',{autoDims:e.target.checked?1:0});$('#sUser').onchange=e=>run('setSheet',{userDims:e.target.checked?1:0});$('#sFurn').onchange=e=>run('setSheet',{furnSec:e.target.checked?1:0});$('#sColor').onchange=e=>run('setSheet',{color:e.target.checked?1:0});$('#sSched').onchange=e=>run('setSheet',{schedule:e.target.checked?1:0});
 P.querySelector('[data-a=matnotes]').onclick=e=>{e.currentTarget.blur();const n=run('addMaterialNotes',{});toast(n?n+' materialtekster lagt på fasadene':'Fant ingen kledning eller tekking å skrive')};
 P.querySelector('[data-a=pdf]').onclick=exportPDF;P.querySelector('[data-a=dxf]').onclick=exportDXF;P.querySelector('[data-a=back]').onclick=()=>showSheets(false)}
async function exportPDF(){closeMenu();if(await writeFile(M.name+' tegninger.pdf',toPDF(),'application/pdf','.pdf',false))toast('PDF eksportert')}
async function exportDXF(){closeMenu();if(await writeFile(M.name+' tegninger.dxf',toDXF(),'application/dxf','.dxf',false))toast('DXF eksportert')}
$('#bSheetM').onclick=()=>{closeMenu();showSheets(true)};$('#bPdf').onclick=exportPDF;$('#bDxfOut').onclick=exportDXF;
$('#bPlanDxf').onclick=async()=>{closeMenu();if(await writeFile(M.name+' plan.dxf',planDXF(),'application/dxf','.dxf',false))toast('Plan eksportert som DXF (mm, 1:1)')};
// sheets(): place viser hvilke visninger (view) som finnes og hvilket koordinatområde de har, til addAnnot
Object.assign(window.DNTTegn,{sheets:()=>buildSheets().map(s=>({views:s.views,svg:sheetSVG(s),items:s.items.length,W:s.W,H:s.H,place:s.place.map(p=>({view:p.vk,title:p.title,x0:Math.round(p.bb.x0),y0:Math.round(p.bb.y0),x1:Math.round(p.bb.x1),y1:Math.round(p.bb.y1),paper:[p.x,p.y,p.w,p.h].map(v=>Math.round(v*10)/10)}))})),toPDF,toDXF:()=>toDXF(),planDXF,draw2dDXF,showSheets,example:()=>clone(EXAMPLE),
 // level(id): bytt etasje som vises og tegnes i (nye elementer havner der). Uten id: gir etasjen som vises.
 level:id=>{if(id)setLevel(id);return curLvl},levels:()=>clone(M.levels),
 // Til MCP-serveren: meldingen fra siste kommando, angre og gjør om, flere kommandoer som ett angresteg, filinnhold og oversikt
 _feedback:o=>Object.assign(FEEDBACK,o),
 // busy(): melding når brukeren holder på med noe i vinduet (flytting, draging, veggkjede, frihånd, mål, påtegning), ellers ''.
 // MCP-serveren venter med kommandoer da, så Esc eller angre hos brukeren ikke tar med seg det Claude gjorde.
 busy:()=>act?'flytter eller roterer':dragging()||txSnap?'drar noe':chain?'tegner vegger':rdraw?'tegner mønelinje':stdraw?'tegner trapp':sodraw?'tegner utsparing':fdraw&&tool==='rsplit'?'tegner romskille':fdraw?'tegner på frihånd':dimSt?'setter mål':sheetOn&&(ANN.pts.length||ANN.mv||annDrag||vDrag)?'arbeider på tegningsarket':textEd.cur?'skriver i et tekstvindu':'',
 // note(): meldingen fra siste kommando eller batch, med advarslene fra API-et til slutt
 note:()=>[cmdNote,...apiWarn].filter(Boolean).join(' '),blank:()=>emptyModel(),undo:()=>{undo();return hist.length},redo:()=>{redo();return hist.length},file:()=>fileData(),
 // batch([{cmd, args}]): alle stegene som ett angresteg, alt eller ingenting. "$n" (hele strengen) i args, også inne i objekter og lister,
 // byttes med resultatet fra steg n i samme batch, talt fra 1 som i feilmeldingene ("$1" = id-en fra første steg). "$$n" gir teksten "$n".
 batch:list=>{apiTouch++;need(Array.isArray(list),'batch tar en liste med steg: [{cmd, args}, …]');const snap=clone(M);cmdNote='';apiWarn=[];const out=[],done=[],warn=[];let i=0;
  const refs=(v,s)=>{if(typeof v==='string'){if(/^\$\$\d+$/.test(v))return v.slice(1);const m=v.match(/^\$(\d+)$/);if(!m)return v;const n=+m[1];
    need(n>=1,`${v} finnes ikke. Stegene telles fra 1, så $1 er resultatet fra første steg`);need(n<=s,s?`${v} viser til steg ${n}, men bare steg 1 til ${s} er kjørt før dette`:`${v} viser til steg ${n}, men det første steget kan ikke vise til et annet steg`);
    need(out[n-1]!=null,`${v}: steg ${n} (${done[n-1].cmd}) gir ikke noe resultat`);return out[n-1]}
   if(Array.isArray(v))return v.map(x=>refs(x,s));if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v))o[k]=refs(v[k],s);return o}return v};
  try{for(;i<list.length;i++){const s=list[i];need(s&&typeof s==='object'&&!Array.isArray(s),'Hvert steg må være et objekt {cmd, args}');need(CMD[s.cmd],unknownCmd(s.cmd));
    const a=refs(s.args==null?{}:s.args,i),w=apiCheck(s.cmd,a);const n=cmdNote;let r;try{r=cmdRun(s.cmd,a)}catch(e){if(w.length)e.message=String(e.message).replace(/[.\s]+$/,'')+'. '+w[0];throw e}
    // kommandoer som nullstiller meldingen (addLevel, deleteLevel), skal ikke ta med seg meldingene fra stegene før
    if(n&&!cmdNote.startsWith(n))cmdNote=n+(cmdNote?' '+cmdNote:'');
    out.push(r??null);done.push({cmd:s.cmd,args:a,res:r});warn.push(...w.map(t=>`Steg ${i+1}: ${t}`))}}
  catch(e){M=snap;cmdNote='';apiWarn=[];changed();throw new Error(`Steg ${i+1} (${list[i]&&list[i].cmd}): ${String(e.message).replace(/[.\s]+$/,'')}. Ingenting er endret.`)}
  syncRooms();addGone();lastNoop=sameModel(snap,M);if(!lastNoop){hist.push(snap);fut.length=0;done.forEach(s=>logCmd(s.cmd,s.args))}lastOp=null;changed();
  apiWarn=warn.concat(apiAfter(done));const nt=[cmdNote,...apiWarn].filter(Boolean).join(' ');if(nt)toast(nt,apiWarn.length?7000:5000);return out},
 summary:()=>{const per=M.levels.map(l=>{const on=k=>(M[k]||[]).filter(x=>lvlOf(x)===l.id);
   return{id:l.id,name:l.name,z:l.z,floor:floorNo(l.id),walls:on('walls').length,openings:M.openings.filter(o=>{const w=M.walls.find(v=>v.id===o.wall);return w&&lvlOf(w)===l.id}).length,
    rooms:on('rooms').map(r=>{const g=roomRegion(r);return{id:r.id,nr:r.nr,name:r.name,m2:g?Math.round(g.area/1e4)/100:null}}),
    roofs:on('roofs').length,slabs:on('slabs').length,stairs:on('stairs').length,slabOpenings:on('slabOpenings').length,roomSplits:on('roomSplits').length,posts:on('posts').length,furn:on('furn').length,buildings:buildingsOn(l.id).length}});
  // box: ytterflaten av veggene (omrisset i plan), senter: senterlinjene (a og b)
  const bx=ps=>ps.length?{x0:r1(Math.min(...ps.map(p=>p.x))),y0:r1(Math.min(...ps.map(p=>p.y))),x1:r1(Math.max(...ps.map(p=>p.x))),y1:r1(Math.max(...ps.map(p=>p.y)))}:null;
  const poly=w=>{try{return wallPoly(w)}catch(e){return[w.a,w.b]}};
  return{name:M.name,ulagret:unsaved(),levels:per,found:M.found.length,shown:curLvl,view:mainView,box:bx(M.walls.filter(w=>wlen(w)>=1).flatMap(poly)),senter:bx(M.walls.flatMap(w=>[w.a,w.b])),
   types:Object.fromEntries(Object.entries(M.types).map(([k,t])=>[k,t.name+' ('+t.t+' mm)'])),
   // 2D-tegningene med antall streker (strekene selv: DNTTegn.model().draw2d)
   drawings:(M.drawings||[]).map(d=>({id:d.id,name:d.name,streker:M.draw2d.filter(e=>e.dwg===d.id).length,arket:d.sheet?1:0,bakgrunn:d.bg?d.bg.lvl:null}))}},
 // roof(id): taket som flater og linjer etter skjæringen mot de andre fløyene, med meldinger (faste koder) i notes
 roof:id=>roofInfo(id),
 // stair(id): trappen utregnet (opptrinn, inntrinn, løpet, fri høyde, hullet) og kontrollen mot TEK17 § 12-14 (checks, avvik)
 stair:id=>stairInfo(id),
 // slabOpening(id): omrisset (pts), arealet, hva den følger (trapp, pipe) og dekkene den treffer
 slabOpening:id=>{const o=M.slabOpenings.find(x=>x.id===id);if(!o)return null;const r=openingRing(o),S=openingSlabs(o);
  return{id:o.id,lvl:lvlOf(o),shape:o.post||o.stair?'follows':o.shape,purpose:o.purpose,follows:o.stair?{stair:o.stair}:o.post?{post:o.post}:null,pts:r?r.map(rp):[],m2:r?Math.round(Math.abs(ringArea(r))/1e4)/100:0,slabs:S.slabs}},
 // stairRules(): regelprofilene, prosjektets profil og tallene fra TEK17 med kilde
 // roomSplit(id): romskillet med punktene, lengden, om det deler et rom (deler) og rommene på hver side (rom)
 roomSplit:id=>splitInfo(id),
 stairRules:()=>({project:M.site.stairRule||'generell',rules:clone(STAIR_RULES),tek:clone(STAIR_TEK)}),
 slab:id=>{const s=M.slabs.find(x=>x.id===id);if(!s)return null;const S=slabSolids(s),o=S[0],A=S.reduce((a,x)=>a+Math.abs(ringArea(x.outer))-x.holes.reduce((b,h)=>b+Math.abs(ringArea(h)),0),0);
  return o?{top:o.z1,bot:o.z0,joists:joistLines(s).length,area:r1(A/1e6*100)/100,holes:S.reduce((a,x)=>a+x.holes.length,0),openings:openingsOf(s),free:isFree(s),...(s.under?{under:true}:{}),pts:o.outer.map(rp)}:null},
 // foundation(id): antall prismer, ytre og indre mål (bredde, dybde), areal i m² og antall hjørner på første prisme, overkant og underkant
 foundation:id=>{const f=M.found.find(x=>x.id===id);if(!f)return null;const S=foundSolids(f),ext=r=>{if(!r)return null;const xs=r.map(p=>p.x),ys=r.map(p=>p.y);return[r1(Math.max(...xs)-Math.min(...xs)),r1(Math.max(...ys)-Math.min(...ys))]};
  return{solids:S.length,outer:ext(S[0]?.outer),inner:ext(S[0]?.holes[0]),m2:S[0]?Math.round(ringArea(S[0].outer)/1e4)/100:null,corners:S[0]?S[0].outer.length:0,top:foundTop(f),bot:Math.min(foundBot(f),foundTop(f)-10)}},
 // openingSchedule(): dør- og vindusskjemaet som rader (type D1/V1, beskrivelse, mål, brystning, antall, etasjer, id-ene)
 openingSchedule:()=>schedRows(),
 furniture:()=>Object.fromEntries(Object.entries(FURN).map(([k,f])=>[k,k==='egen'?{name:f.name,cat:f.cat,shapes:{...FURN_SHAPES},standard:FURN_SHAPE_DEF}:{name:f.name,cat:f.cat,w:f.w,d:f.d,h:f.h}])),
 // furn(id): møbelet med navn, form, mål, høyde over gulvet, om navnet vises, fargen, omrisset i planen (pts, hjørnene til editShape når hjorner er true)
 // og veggen baksiden står inntil (innen 5 mm), med offset (fra veggens a til midten) og side (1 = venstre side av a → b)
 furn:id=>{const f=M.furn.find(x=>x.id===id);if(!f)return null;const k=furnShapeOf(f),R=GRIP.furn.rings(f),q=furnShape(f).map(rp);const bw=furnBackWall(f),wall=bw?{id:bw.w.id,offset:bw.offset,side:bw.side}:null;
  return{id:f.id,type:f.type,name:furnName(f),...(k?{shape:k}:{}),x:f.x,y:f.y,ang:f.ang,w:f.w,d:f.d,h:f.h,z:+f.z||0,label:furnLabelOn(f),color:furnColor(f),lvl:lvlOf(f),
   pts:R.length?R[0].pts.map(rp):q,hjorner:R.length>0,wall}}});
// Lista over tegningene på arket: målestokk per tegning, og om den har fast plass
function viewList(){const P=(SHEETS||[]).flatMap((s,i)=>s.place.map(p=>({...p,ark:i+1}))),S=M.sheet;if(!P.length)return'';
 const anyFixed=P.some(p=>p.fixed);
 return`<h3>Tegninger på arket</h3><table><tbody>${P.map(p=>`<tr${p.vk===selVk?' style="color:var(--red);font-weight:650"':''}><td data-vsel="${esc(p.vk)}" style="cursor:pointer">${esc(p.title)}${SHEETS.length>1?` <span class="muted">ark ${p.ark}</span>`:''}</td>
  <td style="width:150px">${p.key==='skjema'?'':`<select data-vs="${esc(p.vk)}" aria-label="Målestokk for ${esc(p.title)}" style="width:100%;min-height:28px;padding:2px 4px"><option value="">Som arket (1:${S.scale})</option>${SHEET_SCALES.map(s=>`<option value="${s}"${vpOf(p.vk).scale===s?' selected':''}>1:${s}</option>`).join('')}</select>`}</td>
  <td style="width:58px;text-align:right">${p.fixed?`<button data-vauto="${esc(p.vk)}" title="La programmet plassere tegningen igjen" style="min-height:28px;padding:2px 6px">Auto</button>`:''}</td></tr>`).join('')}</tbody></table>
  ${anyFixed?'<div class="btns"><button data-a="vautoall">Plasser alle automatisk</button></div>':''}
  <p class="muted">Dra en tegning på arket for å flytte den. Den fester seg på linje med kantene til de andre tegningene. Tegninger du har flyttet, står fast, de andre fordeles rundt dem. Klikk på en tegning i lista eller på arket for å velge ark og hva den viser.</p>${viewOpts(P)}`}
// Den valgte tegningen: hvilket ark den skal på, og om mål og tekst fra modellen vises (10. desember 2026)
// 2D-tegning: utsnitt og kopier (10. desember 2026)
function viewOpts2d(p,o){const c=o.clip,V=d2ViewOf(p.vk);return`<div class="row"><label>Utsnitt</label><span>${c?fmt(c.x1-c.x0)+' × '+fmt(c.y1-c.y0)+' mm':'Hele tegningen'}</span></div>
  <div class="btns"><button data-a="v2clip" title="Hele tegningen vises svakt. Dra et rektangel rundt det som skal vises."${CROP&&CROP.vk===p.vk?' class="on"':''}>Beskjær</button>${c?'<button data-a="v2all">Hele tegningen</button>':''}<button data-a="v2copy" title="En kopi av visningen, så du kan vise flere deler av tegningen">Kopier visningen</button>${V&&V.k?'<button class="danger" data-a="v2del">Slett kopien</button>':''}</div>${CROP&&CROP.vk===p.vk?'<p class="muted">Dra et rektangel på arket rundt det som skal vises. Hele tegningen vises svakt. Esc avbryter.</p>':''}`}
function viewOpts(P){const p=P.find(q=>q.vk===selVk);if(!p)return'';const o=vpOf(p.vk),n=SHEETS.length,cur=p.fixed?(o.s||0)+1:o.ark||0;
 return`<div id="viewOpts"><h3>Valgt tegning: ${esc(p.title)}</h3>
  <div class="row"><label>Ark</label><select id="vArk" aria-label="Ark for ${esc(p.title)}"><option value="">Automatisk</option>${Array.from({length:Math.min(20,Math.max(n,cur)+1)},(_,i)=>`<option value="${i+1}"${cur===i+1?' selected':''}>Ark ${i+1}${i>=n?' (nytt ark)':''}</option>`).join('')}</select></div>
  ${p.key==='skjema'?'':`<div class="lay"><input type="checkbox" id="vDims"${o.dims===0?'':' checked'}><label for="vDims">Vis mål</label></div>
  ${p.key==='2d'?viewOpts2d(p,o):''}${p.key==='2d'?'':`<div class="lay"><input type="checkbox" id="vText"${o.text===0?'':' checked'}><label for="vText">Vis romnummer og annen tekst fra modellen</label></div>`}`}
  <p class="muted">${p.fixed?'Tegningen har fast plass på ark '+cur+'. Velger du et ark, finner programmet plassen der. ':'Velger du et ark, legges tegningen der og står der selv om andre tegninger endrer seg. '}${p.key==='skjema'?'':'Tekst og figurer du har lagt på arket, vises alltid.'}</p></div>`}
// Testkrok: geometrien som 3D, fasader og ark bygger på, avrundet til 0,1 mm (regresjonstesten for tak). Gulvplatene under 1. etasje
// (floorPlates3D) ligger i floor, ikke i mesh.
window.DNTTegn._geo=()=>{const q=x=>(Math.round(x*10)/10).toFixed(1),out={faces:{},hlr:{},mesh:[],floor:[]};
 const looks={N:{x:0,y:1},S:{x:0,y:-1},E:{x:1,y:0},W:{x:-1,y:0}};
 for(const[k,l]of Object.entries(looks)){const sc=sceneFaces(l,{pattern:'full'});
  out.faces[k]=sc.faces.map(f=>f.id+':'+f.grp+':'+f.rings.map(r=>r.map(p=>p.map(q).join(',')).join(' ')).join('|')).sort();
  out.hlr[k]=hlr(sc,l).map(s=>[s.ly,s.dash||'',...s.a.map(q),...s.b.map(q)].join(',')).sort()}
 if(R){build3D();R.grp.updateMatrixWorld(true);const v=new THREE.Vector3();
  R.grp.traverse(o=>{if(!o.geometry||!o.geometry.attributes.position)return;const a=o.geometry.attributes.position,ix=o.geometry.index,pts=[];
   for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);pts.push(q(v.x*1000)+','+q(v.y*1000)+','+q(v.z*1000))}
   const tri=ix?Array.from(ix.array).map(i=>pts[i]):pts;(o.userData.floor||o.parent&&o.parent.userData.floor?out.floor:out.mesh).push((o.isMesh?'M':'L')+':'+(o.userData.id||(o.parent&&o.parent.userData.id)||'')+':'+tri.join(' '))});out.mesh.sort();out.floor.sort()}
 return out};
// Taket til DNTTegn.roof: gruppe, flater (planflater med areal og 3D-punkter), linjer (møne, kilrenne, raft, gavl), ender og meldinger
function roofInfo(id){const r=ROOF(id);if(!r)return null;const F=roofFrame(r),g=roofParts(r),R=x=>Math.round(x*10)/10,a=(r.kind==='flat'?0:+r.pitch)*D2R,S=r.ridge?wingSolve(r):null;
 const p3=(P,p)=>[R(p.x),R(p.y),R(qz(P,p))],seen=new Set(),notes=[...(S?S.notes:[]),...(g.notes||[])].filter(n=>{const k=n.code+n.text;if(seen.has(k))return false;seen.add(k);return true});
 // ends: gavl, valm eller inne (i et annet tak). at (fløyer): hvor enden er festet, vegg, fri eller inne.
 const at=e=>S.ends[e]==='inne'?'inne':S.ends[e]==='vegg'?'vegg':'fri',end=e=>S&&S.ends[e]==='inne'?'inne':(e==='a'?F.va:F.vb)?'valm':'gavl',P=(s)=>V.add(V.mul(S.u,s),V.mul(S.v,S.mid));
 return{id:r.id,kind:r.kind,lvl:lvlOf(r),group:g.group,cut:!!g.cut,
  frame:{L:R(F.L),W:R(F.W),H:R(F.H),top:R(roofSection(r,F).top),ang:R(Math.atan2(F.u.y,F.u.x)/D2R),...(S?{ridge:{a:{x:R(P(S.sa).x),y:R(P(S.sa).y)},b:{x:R(P(S.sb).x),y:R(P(S.sb).y)}},w:S.W}:{})},
  faces:g.faces.map(f=>({plane:f.plane,pitch:r.kind==='flat'?0:+r.pitch,plan:Math.round(f.area/1e4)/100,area:Math.round(f.area/Math.cos(a)/1e4)/100,pts3d:f.rings[0].map(p=>p3(f.P,p)),holes:f.rings.slice(1).map(h=>h.map(p=>p3(f.P,p)))})),
  area:Math.round(g.area/Math.cos(a)/1e4)/100,
  lines:g.lines.map(l=>({t:l.t,a:{x:R(l.a.x),y:R(l.a.y),z:R(l.a.z)},b:{x:R(l.b.x),y:R(l.b.y),z:R(l.b.z)},len:R(Math.hypot(l.b.x-l.a.x,l.b.y-l.a.y))})),
  ends:{a:end('a'),b:end('b')},...(S?{at:{a:at('a'),b:at('b')}}:{}),
  // sømmer: der en flate grenser til en flate i samme plan i en annen fløy (ingen strek der)
  ...(g.seams&&g.seams.length?{seams:g.seams.map(sg=>{const[a,b]=sg.map(p=>({x:R(p.x),y:R(p.y),z:R(roofTopAt(r,F,p))}));return{a,b,len:R(Math.hypot(b.x-a.x,b.y-a.y))}})}:{}),notes}}
// Testkrok: overkanten av en vegg (høyeste punkt i profilen) og høyden på oversiden ved s mm fra a, fra gulvet i 1. etasje
// (testene) omrisset og hullene i veggens profil, s langs veggen og z over gulvet i 1. etasje
window.DNTTegn._hist=()=>hist.length;
// (testene) omvisningen: steget som vises, elementene det peker på, og første-besøk-kortet (tving: vis det likevel)
window.DNTTegn._tur={start:turStart,slutt:turSlutt,hilsen:o=>turHilsen(o||{}),state:()=>({i:TUR.i,n:TUR_STEG.length,tittel:TUR.i<0?null:TUR_STEG[TUR.i].t,maal:(TUR.els||[]).map(e=>e.id||e.tagName.toLowerCase()),vis:sheetOn?'sheet':mainView,tool,hilsen:!!$('#turHilsen')})};
// (testene) elementene i en tegning på arket (visningens modellmål), etter at mål og tekst er skjult etter vp
// (testene) punktet romteksten står på i planen (midt i rommet, eller flyttet med lab)
window.DNTTegn._roomLabel=id=>{const r=ROOM(id),g=r&&roomRegion(r);return g?roomLabelAt(r,g):null};
window.DNTTegn._viewItems=vk=>{const v=sheetViews().find(v=>v.vk===vk);return v?v.L:null};
// (testene) romskillet under musa i Velg (rødt), ellers null
window.DNTTegn._hoverSplit=()=>hover&&hover.splitId||null;
// (testene) strekene i en fasade sett fra retningen e ({x, y}, f.eks. {x:0,y:-1} = fasade mot sør): [[x, z], [x, z], lag], z over gulvet i 1. etasje
window.DNTTegn._facade=e=>(viewFacade(e,100)||[]).filter(i=>i.t==='l').map(i=>[i.a,i.b,i.ly]);
// (testene) strekene i snitt A-A, som _facade
window.DNTTegn._section=()=>(viewSection(100)||[]).filter(i=>i.t==='l').map(i=>[i.a,i.b,i.ly]);
// (testene) de fylte flatene i snitt A-A: farge, lag og ringene
window.DNTTegn._sectionPolys=()=>(viewSection(100)||[]).filter(i=>i.t==='p').map(i=>({fill:i.fill||null,ly:i.ly,rings:i.rings}));
// (testene) et punkt i modellen (mm, z over gulvet i 1. etasje) som skjermkoordinater i 3D-vinduet, med visningen som vises
window.DNTTegn._scr3=(x,y,z)=>{if(!R)return null;render3();const r=$('#c3d').getBoundingClientRect(),v=M3({x,y},z).project(R.mode==='3d'?R.cam:R.ocam);return{x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height}};
window.DNTTegn._wallProf=id=>{const w=W(id),pr=w&&wallProfile(w);return pr?{Pts:pr.Pts,holes:pr.holes,parts:pr.parts.map(p=>p.P),thru:pr.thru}:null};
window.DNTTegn._wallTop=(id,s)=>{const w=W(id),pr=w&&wallProfile(w);if(!pr)return null;if(s==null)return Math.max(...pr.Pts.map(p=>p[1]));
 let z=null;const P=pr.Pts;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];if((a[0]-s)*(b[0]-s)>0||Math.abs(b[0]-a[0])<1e-9)continue;const zz=a[1]+(b[1]-a[1])*(s-a[0])/(b[0]-a[0]);if(z==null||zz>z)z=zz}return z};
