/* ================= Tak i vinkel: fløyer med mønelinje (fase 1, 8. desember 2026) =================
 Et tak med ridge:{a,b} er en fløy: et vanlig saltak, pulttak eller flatt tak over et rektangel, der mønelinjen er tegnet
 (pulttak og flatt tak: lengdeaksen). Bredden finnes fra ytterveggene på hver side av mønet, eller er fast (w).
 Enden ved en vegg på tvers flyttes til veggens ytterflate (gavl). En ende inne i en annen fløy forlenges til mønet treffer
 oversiden av den (inne, uten utstikk). Fløyer i samme etasje som overlapper, skjæres mot hverandre i 2D: den høyeste vinner
 (roofGeo). Tak uten ridge går gjennom dagens kode uten endring, og en gruppe skjæres bare når minst én fløy har ridge.
 Bare funksjonsdeklarasjoner her: filen lastes før 02_core.js. */

// Festing til veggmidtpunkt i API-et, og hvor nær en vegg på tvers enden må ligge (pluss halv veggtykkelse)
const RIDGE_TOL=50;
// En ende forlenges ikke inn i et tak som er mer enn så mye lavere enn mønet (en bod eller et nabobygg inntil gavlen)
const RIDGE_STEP=300;
// Meldingen når et tak legges over et hus som ikke er rektangulært (klikk på vegg, U og addRoof med vegger)
const NOT_RECT='Huset er ikke rektangulært. Tegn mønelinjer for fløyene (S eller Mønelinje).';
// Valm (8. desember 2026, flyttet fram fra fase 3): ends:{a,b} med 'gavl' eller 'valm', bare på saltak. Mangler ends, er begge endene gavl.
// a er starten av mønelinjen (vanlige tak: enden ved u = 0, gavlutstikk g1) og b slutten (u = L, g2).
const ROOF_ENDS={gavl:'Gavl',valm:'Valm'};
const hasValm=r=>!!(r&&r.kind==='gable'&&r.ends&&(r.ends.a==='valm'||r.ends.b==='valm'));
// Tak som går gjennom skjæringen i roofGeo: fløyer med mønelinje og tak med valm
const cutRoof=r=>!!(r&&(r.ridge||hasValm(r)));
// Valm på rammen: F.va (ved u = 0) og F.vb (ved u = L). Raftet går rundt valmenden med utstikket ved takfoten (ikke gavlutstikket).
// En ende som ligger inne i en annen fløy (S.ends 'inne'), har ingen valm. Tak uten valm får samme ramme som før.
function frameValm(r,F,S){if(!hasValm(r))return F;const va=r.ends.a==='valm'&&!(S&&S.ends.a==='inne'),vb=r.ends.b==='valm'&&!(S&&S.ends.b==='inne');
 return{...F,va,vb,g1:va?F.eo:F.g1,g2:vb?F.eo:F.g2}}
// ends fra API-et og panelet: {a, b} med gavl eller valm, også bare den ene. To gavler lagres som ingen ends.
function endsIn(r,ends){need(ends&&typeof ends==='object'&&!Array.isArray(ends),'Endene skrives som {a, b} med gavl eller valm');
 const e={a:(r.ends&&r.ends.a)||'gavl',b:(r.ends&&r.ends.b)||'gavl'};
 for(const[k,v]of Object.entries(ends)){need(k==='a'||k==='b',`Ukjent ende ${k}. Bruk a (starten av mønet) eller b (slutten).`);
  need(v==='gavl'||v==='valm',v==='halvvalm'?'Halvvalm er ikke laget ennå. Bruk gavl eller valm.':`Ugyldig ende ${v}. Bruk gavl eller valm.`);e[k]=v}
 if(e.a==='valm'||e.b==='valm'){need(r.kind==='gable','Valm gjelder bare saltak');r.ends=e}else delete r.ends}
// Punktet på mønelinjen: ref {wm: vegg} er midtpunktet av veggen (følger veggen når den flyttes)
// ref {wl: vegg, n}: enden ligger på en vegg på tvers av mønet, n mm fra senterlinjen. Punktet flyttes bare på tvers av veggen,
// så enden følger veggen når den flyttes, men ikke når veggen blir lengre eller kortere.
function ridgePt(p){const r=p&&p.ref;if(r&&r.wm&&W(r.wm)){const w=W(r.wm);return V.mul(V.add(w.a,w.b),.5)}
 if(r&&r.wl&&W(r.wl)){const w=W(r.wl),n=V.perp(wdir(w)),q={x:+p.x,y:+p.y};return V.add(q,V.mul(n,(+r.n||0)-V.dot(V.sub(q,w.a),n)))}return{x:+p.x,y:+p.y}}
// Ender som ligger på en yttervegg på tvers av mønet (innen veggtykkelsen, ikke festet til midtpunktet), festes til veggen (ref wl).
// Slik følger en valm- eller gavlende veggen når den flyttes, også når mønelinjen ikke er tegnet til midtpunktet (JLos L-hus).
function ridgeAttach(r){const lv=lvlOf(r),A=ridgePt(r.ridge.a),B=ridgePt(r.ridge.b),d=V.sub(B,A);if(V.len(d)<1)return;const u=V.norm(d);
 for(const e of['a','b']){let q=r.ridge[e];
  // en ende festet til en vegg som ikke lenger står på tvers av mønet (innen 5°), eller i en annen etasje, blir et fast punkt og kan festes på nytt
  // (grepet dreier mønet med den andre enden i ro, så modellen blir den samme som når hele mønelinjen skrives på nytt)
  if(q.ref&&q.ref.wl){const w=W(q.ref.wl);if(!w||lvlOf(w)===lv&&Math.abs(V.dot(wdir(w),u))<=Math.sin(5*D2R))continue;const p=rp(ridgePt(q));q=r.ridge[e]={x:p.x,y:p.y}}
  else if(q.ref)continue;
  const p={x:+q.x,y:+q.y};let best=null;
  for(const w of M.walls){if(lvlOf(w)!==lv||!T(w).ext||wlen(w)<=1)continue;const wd=wdir(w),t=T(w).t/2;if(Math.abs(V.dot(wd,u))>Math.sin(5*D2R))continue;
   const n=V.perp(wd),off=V.dot(V.sub(p,w.a),n),s=V.dot(V.sub(p,w.a),wd);if(Math.abs(off)>t+1||s<-t||s>wlen(w)+t)continue;
   if(!best||Math.abs(off)<Math.abs(best.off))best={w,off}}
  if(best)r.ridge[e]={x:q.x,y:q.y,ref:{wl:best.w.id,n:r1(best.off)}}}}
// Takets tverrsnitt: tan til vinkelen og loddrett tykkelse
function roofK(r){const a=(r.kind==='flat'?0:+r.pitch)*D2R;return{t:Math.tan(a),th:(+r.thick)/Math.cos(a)}}
// Ytterkant og høyde for en fløy. ext = forleng ender inn i andre fløyer (én runde, mot de andres grunnramme).
// Gir {u,v,mid,W,sa,sb,ga,gb,ends:{a,b},notes,walls,eaveH,wW} i fløyens akser (u fra a mot b, v til venstre, mid = mønets v).
function wingSolve(r,ext=true){const lv=lvlOf(r),A=ridgePt(r.ridge.a),B=ridgePt(r.ridge.b),dd=V.sub(B,A),notes=[];let u=V.len(dd)>0.5?V.norm(dd):{x:1,y:0};
 const ws=M.walls.filter(w=>lvlOf(w)===lv&&T(w).ext&&wlen(w)>1);
 // bredde fra veggene: mønet legges parallelt med ytterveggene langs raftet (en ende som følger en vegg, gir ikke et skjevt møne)
 if(!(+r.w>0)){const a=wingAlign(ws,u,A,B);if(a)u=a}
 const v=V.perp(u),c0=V.dot(A,v);let sa=V.dot(A,u),sb=Math.max(V.dot(B,u),sa+1);
 const par=w=>Math.abs(V.dot(wdir(w),u))>Math.cos(5*D2R),perp=w=>Math.abs(V.dot(wdir(w),u))<Math.sin(5*D2R);
 const cOf=w=>(V.dot(w.a,v)+V.dot(w.b,v))/2,sOf=w=>(V.dot(w.a,u)+V.dot(w.b,u))/2,ov=(a0,a1,b0,b1)=>Math.min(Math.max(a0,a1),b1)-Math.max(Math.min(a0,a1),b0);
 // bredden: nærmeste parallelle yttervegg på hver side som overlapper mønet, kanten er veggens ytterflate
 let Wd,mid=c0,wW=[];
 if(+r.w>0)Wd=+r.w;
 else{const best={};for(const w of ws){if(!par(w)||ov(V.dot(w.a,u),V.dot(w.b,u),sa,sb)<=1)continue;const c=cOf(w)-c0,t=T(w).t/2;if(Math.abs(c)<t+1)continue;
   const k=c>0?'p':'m';if(!best[k]||Math.abs(c)<Math.abs(best[k].c))best[k]={w,c,f:c+Math.sign(c)*t}}
  if(best.p&&best.m){Wd=best.p.f-best.m.f;mid=c0+(best.p.f+best.m.f)/2;wW=[best.m.w.id,best.p.w.id];const sh=mid-c0;
   if(Math.abs(sh)>=1)notes.push({code:'midt',text:`Mønet er lagt midt mellom veggene (flyttet ${fmt(Math.abs(sh))} mm)`})}
  else if(best.p||best.m){const b=best.p||best.m;Wd=2*Math.abs(b.f);wW=[b.w.id];notes.push({code:'bredde',text:'Fant vegg bare på den ene siden av mønet, så bredden er lagt likt på begge sider. Skriv bredden i panelet, eller tegn veggen.'})}
  else{Wd=4000;notes.push({code:'uten_bredde',text:'Fant ingen vegger langs mønet, så bredden er satt til 4000 mm. Skriv bredden i panelet.'})}}
 Wd=Math.max(100,Wd);
 // ender: ved en vegg på tvers flyttes enden til veggens ytterflate (gavl)
 const ends={a:'fri',b:'fri'},endWall={};
 for(const[e,dir]of[['a',-1],['b',1]]){const s=e==='a'?sa:sb,P=V.add(V.mul(u,s),V.mul(v,mid));let best=null;
  for(const w of ws){if(!perp(w))continue;const t=T(w).t/2,sw=sOf(w);if(Math.abs(sw-s)>t+RIDGE_TOL)continue;if(segDist(P,w.a,w.b).d>t+RIDGE_TOL)continue;
   const f=sw+dir*t;if(!best||Math.abs(sw-s)<Math.abs(best.sw-s))best={sw,f,w}}
  if(best){if(e==='a')sa=best.f;else sb=best.f;ends[e]='vegg';endWall[e]=best.w.id}}
 // raftehøyde: veggene langs raftet. Høyden med størst samlet lengde gjelder (ikke den høyeste).
 const eaves=ws.filter(w=>par(w)&&[mid-Wd/2,mid+Wd/2].some(c=>Math.abs(cOf(w)-c)<=T(w).t/2+RIDGE_TOL)&&ov(V.dot(w.a,u),V.dot(w.b,u),sa,sb)>1);
 let eaveH=+r.eaveH||2400;if(r.autoH!==false&&eaves.length){const sum={};for(const w of eaves){const k=w.height;sum[k]=(sum[k]||0)+Math.max(0,ov(V.dot(w.a,u),V.dot(w.b,u),sa,sb))}
  eaveH=+Object.entries(sum).sort((p,q)=>q[1]-p[1]||q[0]-p[0])[0][0]}
 let ga=+r.over.g1,gb=+r.over.g2;
 // forleng ender som ligger inne i en annen fløy (eller et annet tak) til mønet treffer oversiden av den
 const strips=[];
 if(ext){const K=roofK(r),cHi=r.kind==='shed'?(r.hi?mid+Wd/2:mid-Wd/2):mid,zA=(eaveH+lvlZ(r))+K.t*(r.kind==='shed'?Wd:r.kind==='gable'?Wd/2:0)+K.th;
  const others=M.roofs.filter(q=>q!==r&&q.id!==r.id&&lvlOf(q)===lv);
  for(const[e,dir]of[['a',-1],['b',1]]){const s=e==='a'?sa:sb,probe=V.add(V.mul(u,s+dir*10),V.mul(v,mid));
   for(const q of others){const Fq=q.ridge?wingFrameOf(q,wingSolve(q,false)):roofFrame(q),rq=frameRect(Fq);if(!inPoly(probe,rq)||rq.some((p,i)=>segDist(probe,p,rq[(i+1)%4]).d<1))continue;
    const x2=extendInto(u,v,cHi,zA,e==='a'?sb:sa,dir,q,Fq,mid);if(x2==null)continue;
    // når ikke taket q opp til mønet, er q et lavere tak (en bod inntil gavlen): enden blir stående. Litt høyere møne (under RIDGE_STEP) ender ved mønet i q.
    if(x2.miss!=null&&x2.miss>RIDGE_STEP)continue;
    const s2=x2.s;if(x2.ent!=null)strips.push({s:x2.ent,dir});
    if(e==='a')sa=s2;else sb=s2;ends[e]='inne';if(e==='a')ga=0;else gb=0;
    notes.push({code:'inne',text:`Enden ved ${e==='a'?'starten':'slutten'} av mønet er forlenget inn i taket ${q.id}`});break}}}
 if(sb-sa<1)sb=sa+1;
 if(hasValm(r))for(const e of['a','b'])if(r.ends[e]==='valm'&&ends[e]==='inne')notes.push({code:'valm_inne',text:`Enden ved ${e==='a'?'starten':'slutten'} av mønet ligger inne i et annet tak, så den har ikke valm`});
 // veggene fløyen ligger på: yttervegger langs raftet, og vegger på tvers ved en gavl
 const walls=ws.filter(w=>{const t=T(w).t/2+RIDGE_TOL;if(par(w))return[mid-Wd/2,mid+Wd/2].some(c=>Math.abs(cOf(w)-c)<=t)&&ov(V.dot(w.a,u),V.dot(w.b,u),sa,sb)>1;
  if(perp(w))return[['a',sa],['b',sb]].some(([e,s])=>ends[e]==='vegg'&&Math.abs(sOf(w)-s)<=2*T(w).t/2+RIDGE_TOL)&&ov(V.dot(w.a,v),V.dot(w.b,v),mid-Wd/2,mid+Wd/2)>1;return false}).map(w=>w.id);
 return{u,v,mid,W:Wd,sa,sb,ga,gb,ends,notes,walls,eaveH,wW,endWall,strips}}
// Retningen til ytterveggene langs raftet: nærmeste parallelle vegg (under 5°) på hver side av mønet, og veggene er parallelle (under 0,5°).
// Gir null når mønet alt går langs veggene, eller når det ikke er vegger på begge sider.
function wingAlign(ws,u,A,B){const v=V.perp(u),c0=V.dot(A,v),s0=Math.min(V.dot(A,u),V.dot(B,u)),s1=Math.max(V.dot(A,u),V.dot(B,u)),best={};
 for(const w of ws){const d=wdir(w);if(Math.abs(V.dot(d,u))<=Math.cos(5*D2R))continue;const a0=V.dot(w.a,u),a1=V.dot(w.b,u);if(Math.min(Math.max(a0,a1),s1)-Math.max(Math.min(a0,a1),s0)<=1)continue;
  const c=(V.dot(w.a,v)+V.dot(w.b,v))/2-c0;if(Math.abs(c)<T(w).t/2+1)continue;const k=c>0?'p':'m';if(!best[k]||Math.abs(c)<Math.abs(best[k].c))best[k]={d:V.dot(d,u)<0?V.mul(d,-1):d,c}}
 if(!best.p||!best.m||V.dot(best.p.d,best.m.d)<Math.cos(0.5*D2R))return null;const d=V.norm(V.add(best.p.d,best.m.d));return V.dot(d,u)<1-1e-12?d:null}
// Rammen (som roofFrame gir) ut fra en løsning fra wingSolve
function wingFrameOf(r,S){const o=rp(V.add(V.mul(S.u,S.sa),V.mul(S.v,S.mid-S.W/2))),L=r1(S.sb-S.sa),Wd=r1(S.W);
 let F={o,u:S.u,v:S.v,L,W:Wd,H:(S.eaveH||2400)+lvlZ(r),g1:S.ga,g2:S.gb,eo:+r.over.eave};
 if(r.kind==='shed'&&!r.hi)F={...F,o:V.add(V.add(F.o,V.mul(S.u,F.L)),V.mul(S.v,F.W)),u:V.mul(S.u,-1),v:V.mul(S.v,-1),g1:F.g2,g2:F.g1};return frameValm(r,F,S)}
// roofFrame for en fløy: legger cache (ang, rect, walls, eaveH) på taket, som for vanlige tak
function wingFrame(r){for(const e of['a','b']){const q=r.ridge[e];if(q&&q.ref&&(q.ref.wm&&W(q.ref.wm)||q.ref.wl&&W(q.ref.wl))){const p=rp(ridgePt(q));q.x=p.x;q.y=p.y}}const S=wingSolve(r,true);r.ang=Math.atan2(S.u.y,S.u.x);const F=wingFrameOf(r,S);
 r.rect={o:rp(V.add(V.mul(S.u,S.sa),V.mul(S.v,S.mid-S.W/2))),L:F.L,W:F.W};r.walls=S.walls;if(r.autoH!==false)r.eaveH=S.eaveH;return F}
// Rammen uten utstikk (ytterkant av veggene)
const frameRect=F=>[P2(F,0,0),P2(F,F.L,0),P2(F,F.L,F.W),P2(F,0,F.W)];
// Oversiden av et tak i et punkt i plan (gyldig innenfor omrisset med utstikk)
function roofTopIn(q,F,p){const K=roofK(q),vv=V.dot(V.sub(p,F.o),F.v);let s=q.kind==='gable'?Math.min(vv,F.W-vv):q.kind==='shed'?vv:0;
 if(F.va||F.vb){const uu=V.dot(V.sub(p,F.o),F.u);if(F.va)s=Math.min(s,uu);if(F.vb)s=Math.min(s,F.L-uu)}return F.H+K.t*s+K.th}
// Forleng mønet (linjen c = cHi langs u, høyeste punkt zA) inn i taket q: første punkt fra den andre enden (sOther) der oversiden av q
// er like høy. Treffer den ikke (mønet er høyest), til mønet i q der linjen krysser det, ellers til ytterkanten av q, og miss sier hvor
// mye lavere q er. Ligger mønet lavere enn raftet til q, til veggen (rammen) i q.
function extendInto(u,v,cHi,zA,sOther,dir,q,Fq,mid){const E=roofOutline(Fq),R=frameRect(Fq),P=s=>V.add(V.mul(u,s),V.mul(v,cHi));
 const span=(poly,c)=>{let lo=Infinity,hi=-Infinity;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=V.dot(a,v)-c,db=V.dot(b,v)-c;
   if(Math.abs(da)<1e-9){const s=V.dot(a,u);lo=Math.min(lo,s);hi=Math.max(hi,s)}if(da*db<0){const t=da/(da-db),s=V.dot(V.add(a,V.mul(V.sub(b,a),t)),u);lo=Math.min(lo,s);hi=Math.max(hi,s)}}return lo<=hi?[lo,hi]:null};
 const ie=span(E,cHi),ir=span(R,mid);if(!ie)return null;
 // bruddpunkt: der linjen krysser mønet i q (saltak)
 const f=s=>roofTopIn(q,Fq,P(s))-zA,br=[];let rb=null;if(q.kind==='gable'){const dv=V.dot(u,Fq.v);if(Math.abs(dv)>1e-9){const s=(V.dot(Fq.o,Fq.v)+Fq.W/2-cHi*V.dot(v,Fq.v))/dv;br.push(s);rb=s}}
 // valm i q: knekk der linjen krysser gratene (og mønet) mellom takplanene, så oversiden er rett mellom bruddpunktene
 if(Fq.va||Fq.vb){const Q=wingPlanes(q,Fq),z=(P0,s)=>qz(P0,P(s));for(let i=0;i<Q.length;i++)for(let j=i+1;j<Q.length;j++){const a=z(Q[i],1)-z(Q[i],0)-(z(Q[j],1)-z(Q[j],0));
   if(Math.abs(a)>1e-9)br.push((z(Q[j],0)-z(Q[i],0))/a)}}
 let s0=dir>0?Math.max(ie[0],sOther+1):Math.min(ie[1],sOther-1),s1=dir>0?ie[1]:ie[0];if((s1-s0)*dir<=0)return null;
 const pts=[s0,...br.filter(s=>(s-s0)*dir>0&&(s1-s)*dir>0).sort((a,b)=>(a-b)*dir),s1];let hit=null;
 if(f(s0)>=-0.5)hit=s0;else for(let i=0;i+1<pts.length;i++){const fa=f(pts[i]),fb=f(pts[i+1]);if(fb>=-0.5){hit=fa===fb?pts[i+1]:pts[i]+(pts[i+1]-pts[i])*Math.min(1,Math.max(0,(-fa)/(fb-fa)));break}}
 const ent=ir?(dir>0?ir[0]:ir[1]):null;
 if(hit==null){const top=Math.max(...pts.map(f)),b=Fq.va||Fq.vb?(rb!=null&&(rb-s0)*dir>0&&(s1-rb)*dir>0?rb:null):pts.slice(1,-1)[0];return{s:b!=null?b:s1,ent,miss:-top}}
 // lavere enn raftet på q: helt inn til veggen
 if(ent!=null&&(ent-hit)*dir>0)hit=ent;
 return{s:hit,ent}}
// Utstikket langs raftet på en fløy slutter der fløyen går inn i rammen til den andre (ingen raftremse inne i det andre huset)
function wingStrips(r){if(!r.ridge)return[];const S=wingSolve(r),E=ccw2(roofOutline(wingFrameOf(r,S))),out=[];
 for(const{s,dir}of S.strips){const h=hpNorm(dir*S.u.x,dir*S.u.y,-dir*s);if(!h)continue;const base=clipHP(E,h);if(!base.length)continue;
  for(const g of[hpNorm(-S.v.x,-S.v.y,S.mid-S.W/2),hpNorm(S.v.x,S.v.y,-(S.mid+S.W/2))]){const q=g&&clipHP(base,g);if(q&&q.length&&!thin(q))out.push(ccw2(q))}}
 return out}

/* ---------- Plan og halvplan: skjæring i 2D uten polygon-clipping ---------- */
// Plan z = c + gx·x + gy·y (oversiden). Underside = plan − th.
function wingPlanes(r,F){const K=roofK(r),pl=(z0,k)=>({gx:k*F.v.x,gy:k*F.v.y,c:z0-k*V.dot(F.o,F.v),th:K.th}),E=roofOutline(F);
 // valm: ett plan til per valmende (3 ved u = 0, 4 ved u = L) med samme vinkel. Hvert plan gjelder der det er lavest (konvekse områder),
 // så korte fløyer (pyramide, mønet på tvers) og valm i én ende virker uten egne tilfeller.
 if(r.kind==='gable'&&(F.va||F.vb)){const z0=F.H+K.th,pd=(n,d,off)=>({n,gx:K.t*d.x,gy:K.t*d.y,c:z0+K.t*(off-V.dot(F.o,d)),th:K.th});
  const Q=[pd(1,F.v,0),pd(2,V.mul(F.v,-1),F.W),...(F.va?[pd(3,F.u,0)]:[]),...(F.vb?[pd(4,V.mul(F.u,-1),F.L)]:[])],E0=ccw2(E);
  return Q.map(P=>{let R=E0;for(const q of Q){if(q===P)continue;const h=hpNorm(q.gx-P.gx,q.gy-P.gy,q.c-P.c);if(h)R=clipHP(R,h);if(!R.length)break}return{...P,R:R.length?ccw2(R):[]}})
   .filter(P=>P.R.length>=3&&!thin(P.R))}
 if(r.kind==='gable'){const half=(v0,v1)=>[P2(F,-F.g1,v0),P2(F,F.L+F.g2,v0),P2(F,F.L+F.g2,v1),P2(F,-F.g1,v1)];
  return[{n:1,...pl(F.H+K.th,K.t),R:ccw2(half(-F.eo,F.W/2))},{n:2,...pl(F.H+K.th+K.t*F.W,-K.t),R:ccw2(half(F.W/2,F.W+F.eo))}]}
 return[{n:1,...pl(F.H+K.th,r.kind==='shed'?K.t:0),R:ccw2(E)}]}
const qz=(P,p)=>P.c+P.gx*p.x+P.gy*p.y;
function ccw2(P){let a=0;for(let i=0,j=P.length-1;i<P.length;j=i++)a+=(P[j].x+P[i].x)*(P[j].y-P[i].y);return a>0?P.slice().reverse():P.slice()}
// sArea (0296): areal med fortegn, positivt mot klokka
// halvplan {a,b,c}: a·x + b·y + c ≥ 0 beholdes
function clipHP(P,h){const out=[],d=P.map(p=>h.a*p.x+h.b*p.y+h.c),e=1e-7;
 for(let i=0;i<P.length;i++){const j=(i+1)%P.length,p=P[i],q=P[j];if(d[i]>=-e)out.push(p);
  if((d[i]>e&&d[j]<-e)||(d[i]<-e&&d[j]>e)){const t=d[i]/(d[i]-d[j]);out.push({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t})}}
 return out.length>=3?out:[]}
const hpNorm=(a,b,c)=>{const l=Math.hypot(a,b);return l<1e-12?null:{a:a/l,b:b/l,c:c/l}};
// halvplanene som gir det indre av en konveks polygon mot klokka
const edgeHPs=P=>P.map((a,i)=>{const b=P[(i+1)%P.length];return hpNorm(-(b.y-a.y),b.x-a.x,(b.y-a.y)*a.x-(b.x-a.x)*a.y)}).filter(Boolean);
// Biter smalere enn 0,2 mm (avrundingsfeil der kanter fra to tak nesten faller sammen, særlig på et dreid hus) tas bort
const thin=P=>{let per=0;for(let i=0;i<P.length;i++)per+=V.dist(P[i],P[(i+1)%P.length]);return!(per>0)||2*Math.abs(sArea(P))/per<0.2};
// P minus C (begge konvekse): konvekse biter
function minusConvex(P,C){const out=[];let rest=P;for(const h of edgeHPs(C)){if(rest.length<3)break;const o=clipHP(rest,{a:-h.a,b:-h.b,c:-h.c});if(o.length>=3&&!thin(o))out.push(o);rest=clipHP(rest,h)}
 return out}
// Konvekse biter som ligger inntil hverandre, gjøres om til ringer (ytterring mot klokka, hull med klokka).
// Kanter deles ved T-knutepunkter, motsatte kanter kanselleres, og punkter på linje tas bort (keep: behold dem).
function mergePieces(pieces,keep){const pool=new Map(),G=0.1,pts=[];
 const key=p=>{const gx=Math.round(p.x/G),gy=Math.round(p.y/G);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){const k=(gx+dx)+','+(gy+dy),q=pool.get(k);if(q&&Math.abs(q.x-p.x)<=G&&Math.abs(q.y-p.y)<=G)return q.k}
  const k=gx+','+gy;const q={x:p.x,y:p.y,k};pool.set(k,q);pts.push(q);return k};
 const P=pieces.filter(p=>p.length>=3&&!thin(p)).map(p=>ccw2(p).map(q=>pool.get(key(q))));
 const E=new Map();const add=(a,b)=>{if(a.k===b.k)return;const k=a.k+'>'+b.k,r=b.k+'>'+a.k;if(E.has(r)){const n=E.get(r);if(n.n>1)n.n--;else E.delete(r);return}if(E.has(k))E.get(k).n++;else E.set(k,{a,b,n:1})};
 for(const poly of P)for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],d=V.sub(b,a),L2=V.dot(d,d);if(L2<1e-12)continue;
  const on=pts.filter(q=>q.k!==a.k&&q.k!==b.k).map(q=>{const t=V.dot(V.sub(q,a),d)/L2;if(t<=1e-9||t>=1-1e-9)return null;const c=(d.x*(q.y-a.y)-d.y*(q.x-a.x))/Math.sqrt(L2);return Math.abs(c)<G?{q,t}:null}).filter(Boolean).sort((x,y)=>x.t-y.t);
  let prev=a;for(const{q}of on){add(prev,q);prev=q}add(prev,b)}
 const out=new Map();for(const e of E.values())for(let i=0;i<e.n;i++)(out.get(e.a.k)||out.set(e.a.k,[]).get(e.a.k)).push(e);
 const rings=[];
 for(const[k0,list]of out)while(list.length){let e=list.pop();const ring=[e.a];let guard=0;
  while(e.b.k!==k0&&guard++<100000){const nx=out.get(e.b.k);if(!nx||!nx.length)break;
   // ved et knutepunkt med flere kanter (to deler som møtes i et punkt): den som svinger mest til venstre, så hver del blir en egen ring
   let bi=0;if(nx.length>1){const din=V.norm(V.sub(e.b,e.a));let ba=-Infinity;nx.forEach((c,i)=>{const dc=V.norm(V.sub(c.b,c.a)),ang=Math.atan2(din.x*dc.y-din.y*dc.x,V.dot(din,dc));if(ang>ba){ba=ang;bi=i}})}
   e=nx.splice(bi,1)[0];ring.push(e.a)}
  if(ring.length>=3)rings.push(keep?ring.map(p=>({x:p.x,y:p.y})):cleanCol(ring))}
 const outer=rings.filter(r=>r.length>=3&&sArea(r)>0.5),holes=rings.filter(r=>r.length>=3&&sArea(r)<-0.5);
 // sArea er positiv mot klokka med denne formelen: ytterringer har positivt areal
 const polys=outer.map(o=>({outer:o,holes:[]}));
 for(const h of holes){let best=null,ba=Infinity;for(const p of polys){const A=Math.abs(sArea(p.outer));if(A<ba&&inPoly(h[0],p.outer)){ba=A;best=p}}if(best)best.holes.push(h)}
 return polys}
// punkter på rett linje (innen 0,2 mm) og punkter nærmere enn 0,1 mm tas bort
function cleanCol(r){let P=r.map(p=>({x:p.x,y:p.y})),ch=true;while(ch&&P.length>3){ch=false;for(let i=0;i<P.length;i++){const a=P[(i+P.length-1)%P.length],b=P[i],c=P[(i+1)%P.length],
  d1=V.sub(b,a),d2=V.sub(c,b),l1=V.len(d1),l2=V.len(d2);if(l1<0.1||l2<0.1||Math.abs(d1.x*d2.y-d1.y*d2.x)/Math.max(l1,l2)<0.2&&V.dot(d1,d2)>0){P.splice(i,1);ch=true;break}}}return P}

/* ---------- Fløyene i en etasje: grupper, skjæring, flater og linjer ---------- */
// Grupper av tak i samme etasje der omrissene (med utstikk) overlapper
function roofGroups(lv,list){const rs=list||M.roofs.filter(r=>lvlOf(r)===lv),E=rs.map(r=>{try{return roofOutline(roofFrame(r))}catch(e){return null}}),par=rs.map((_,i)=>i);
 const find=i=>par[i]===i?i:(par[i]=find(par[i]));for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++)if(E[i]&&E[j]&&polysOverlap(E[i],E[j]))par[find(i)]=find(j);
 const g={};rs.forEach((r,i)=>(g[find(i)]||(g[find(i)]=[])).push(r));return Object.values(g)}
// Bufret per etasje: nullstilles når tak, vegger, typer eller etasjer endres
let RG_CACHE=new Map();
function roofGeo(lv,extra){const rs=[...M.roofs.filter(r=>lvlOf(r)===lv),...(extra||[])];if(!rs.some(cutRoof))return{byId:{},groups:rs.map(r=>[r.id])};
 const key=extra?null:JSON.stringify([lv,rs.map(r=>r.ridge?{...r,rect:0,walls:0,ang:0,eaveH:r.autoH===false?r.eaveH:0}:r),M.walls.filter(w=>lvlOf(w)===lv),M.types,M.levels]);
 if(key&&RG_CACHE.has(key))return RG_CACHE.get(key);
 const out={byId:{},groups:[]};
 // et tak med valm skjæres også alene (valmflatene regnes som flater, som en skåret fløy)
 for(const grp of roofGroups(lv,rs)){out.groups.push(grp.map(r=>r.id));if(!grp.some(cutRoof)||grp.length<2&&!hasValm(grp[0]))continue;
  const W8=grp.map(r=>{const F=roofFrame(r);return{r,F,E:ccw2(roofOutline(F)),R:ccw2(frameRect(F)),P:wingPlanes(r,F),X:wingStrips(r)}});
  snapPlanes(W8);
  for(const k of W8){let g;try{g=wingCut(k,W8.filter(j=>j!==k),grp)}catch(e){g=null}
   if(!g||!roofCheck(k,g)){g=wingCut(k,[],grp);g.notes.push({code:'kontroll',text:'Skjæringen mot de andre fløyene ga feil, så fløyen er tegnet uten skjæring. Prøv å flytte mønelinjen litt.'})}
   g.group=grp.map(r=>r.id);g.cut=true;out.byId[k.r.id]=g}
  // to fløyer på linje med samme vinkel gir en skjøt (bare sidene: en valmflate i samme plan som siden på en annen fløy er ønsket, som i et L med valm rundt hjørnet)
  for(let i=0;i<W8.length;i++)for(let j=i+1;j<W8.length;j++)if(W8[i].P.some(p=>p.n<=2&&W8[j].P.some(q=>q.n<=2&&Math.abs(p.gx-q.gx)<1e-6&&Math.abs(p.gy-q.gy)<1e-6&&Math.abs(p.c-q.c)<0.5)))
   out.byId[W8[j].r.id].notes.push({code:'skjot',text:'To fløyer ligger på linje med samme vinkel, og det blir en skjøt mellom dem. Tegn heller én fløy over hele lengden.'});
  roofSeams(W8,out.byId)}
 if(key){if(RG_CACHE.size>12)RG_CACHE.clear();RG_CACHE.set(key,out)}return out}
// Plan i to fløyer som er like innen 0,5 mm over begge omrissene, gjøres helt like (planet i fløyen som kom først, gjelder).
// På et dreid hus er veggendene avrundet til 0,1 mm, så hellingen i nordsiden av hoveddelen og valmflaten i et L skiller seg med
// rundt 1e-5. Uten dette ble de skåret mot hverandre langs en tilfeldig linje (falsk kilrenne) i stedet for å gi en søm.
function snapPlanes(W8){for(let i=0;i<W8.length;i++)for(let j=i+1;j<W8.length;j++){const pts=[...W8[i].E,...W8[j].E];
  for(const q of W8[j].P)for(const p of W8[i].P){if(p.gx===q.gx&&p.gy===q.gy&&p.c===q.c)break;
   if(pts.every(x=>Math.abs(qz(p,x)-qz(q,x))<0.5)){q.gx=p.gx;q.gy=p.gy;q.c=p.c;break}}}}
// Flater fra to fløyer som ligger i samme plan og grenser til hverandre (nordsiden av hoveddelen og valmflaten i et L): grensen er en søm.
// Den gir ingen linje (plan, ark), sidene langs den merkes (seam), og soft gir 3D-strekene som ikke tegnes (3D-kanter og hlr):
// sømmen oppe og nede, og loddrette kanter i endene der raftet fortsetter rett fram eller enden ligger inne i taket.
function roofSeams(W8,byId){const same=(p,q)=>Math.abs(p.gx-q.gx)<1e-6&&Math.abs(p.gy-q.gy)<1e-6&&Math.abs(p.c-q.c)<0.5,S=new Map(),pairs=[];
 const add=(id,s)=>(S.get(id)||S.set(id,[]).get(id)).push(s);
 for(let i=0;i<W8.length;i++)for(let j=i+1;j<W8.length;j++){const gi=byId[W8[i].r.id],gj=byId[W8[j].r.id];if(!gi||!gj)continue;
  for(const fi of gi.faces)for(const fj of gj.faces){if(!same(fi.P,fj.P))continue;
   for(const ri of fi.rings)for(let a=0;a<ri.length;a++){const p0=ri[a],p1=ri[(a+1)%ri.length],d=V.sub(p1,p0),L=V.len(d);if(L<0.5)continue;const u=V.mul(d,1/L);
    for(const rj of fj.rings)for(let b=0;b<rj.length;b++){const q0=rj[b],q1=rj[(b+1)%rj.length],off=q=>Math.abs(u.x*(q.y-p0.y)-u.y*(q.x-p0.x));if(off(q0)>0.3||off(q1)>0.3)continue;
     const t0=V.dot(V.sub(q0,p0),u),t1=V.dot(V.sub(q1,p0),u),s0=Math.max(0,Math.min(t0,t1)),s1=Math.min(L,Math.max(t0,t1));if(s1-s0<0.5)continue;
     const seg=[V.add(p0,V.mul(u,s0)),V.add(p0,V.mul(u,s1))];add(W8[i].r.id,seg);add(W8[j].r.id,seg);pairs.push({i,j,seg,P:fi.P})}}}}
 if(!pairs.length)return;
 for(const[id,sm]of S){const k=W8.find(x=>x.r.id===id),g=byId[id];if(!g.cutFaces)continue;const g2=wingParts(k,g.cutFaces,g.cutOthers,sm);
  Object.assign(g,{top:g2.top,bot:g2.bot,sides:g2.sides,lines:g2.lines,seams:sm});g.soft=g.soft||[]}
 const P3=(p,z)=>[p.x,p.y,z],onSm=(a,b,sm)=>sm.some(([p,q])=>segDist(a,p,q).d<0.3&&segDist(b,p,q).d<0.3);
 for(const{i,j,seg,P}of pairs){const ws=[W8[i],W8[j]],ths=[...new Set(ws.map(k=>roofK(k.r).th))],soft=[];
  for(const th of ths)soft.push([P3(seg[0],qz(P,seg[0])-th),P3(seg[1],qz(P,seg[1])-th)]);soft.push([P3(seg[0],qz(P,seg[0])),P3(seg[1],qz(P,seg[1]))]);
  // loddrett kant i enden av sømmen: bort når kantene som møtes der (utenom sømmene) fortsetter rett fram, eller når det ikke er noen (inne i taket)
  for(const p of seg){const dirs=[];
   for(const k of ws){const g=byId[k.r.id];for(const pg of g.union||[])for(const ring of[pg.outer,...pg.holes])for(let a=0;a<ring.length;a++){const A=ring[a],B=ring[(a+1)%ring.length];
    if(V.dist(A,B)<0.05||onSm(A,B,g.seams||[]))continue;if(V.dist(A,p)<0.3)dirs.push(V.norm(V.sub(B,A)));else if(V.dist(B,p)<0.3)dirs.push(V.norm(V.sub(A,B)));
    else if(segDist(p,A,B).d<0.3){const d=V.norm(V.sub(B,A));dirs.push(d,V.mul(d,-1))}}}
   if(!dirs.length||dirs.length===2&&V.dot(dirs[0],dirs[1])<-0.9999)for(const th of ths)soft.push([P3(p,qz(P,p)),P3(p,qz(P,p)-th)])}
  for(const k of ws)byId[k.r.id].soft.push(...soft)}}
// Ligger streken A-B (3D) på en av strekene i soft (sømmer mellom flater i samme plan)?
const segD3=(p,a,b)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2];let t=L2>0?((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1]+(p[2]-a[2])*d[2])/L2:0;t=Math.max(0,Math.min(1,t));
 return Math.hypot(p[0]-a[0]-d[0]*t,p[1]-a[1]-d[1]*t,p[2]-a[2]-d[2]*t)};
const onSoft=(A,B,S)=>!!S&&S.length>0&&S.some(([a,b])=>segD3(A,a,b)<0.5&&segD3(B,a,b)<0.5);
// Skjær flatene i fløyen k mot de andre (others). Høyeste fløy vinner, ved likhet den som ble tegnet først.
// Inne i rammen til den høyere fjernes den lavere helt. I utstikket bare der den stikker gjennom undersiden.
function wingCut(k,others,grp){const order=r=>grp.indexOf(r);const faces=[];
 const X=k.X||wingStrips(k.r);
 for(const f of k.P){let pieces=[f.R];for(const C of X)pieces=pieces.flatMap(p=>minusConvex(p,C));
  for(const j of others){const top=[];let none=false;
   for(const g of j.P){const h=hpNorm(g.gx-f.gx,g.gy-f.gy,g.c-f.c);if(h){top.push(h);continue}const dc=g.c-f.c;
    if(dc>0.5||(Math.abs(dc)<=0.5&&order(j.r)<order(k.r)))continue;none=true}
   if(none)continue;let base=j.E;for(const h of top){base=clipHP(base,h);if(!base.length)break}if(!base.length)continue;
   const T=[];let inR=base;for(const h of edgeHPs(j.R)){inR=clipHP(inR,h);if(!inR.length)break}if(inR.length)T.push(inR);
   for(const g of j.P){const h=hpNorm(f.gx-g.gx,f.gy-g.gy,f.c-g.c+g.th-0.5);const q=h?clipHP(base,h):(f.c-g.c+g.th-0.5>0?base:[]);if(q.length)T.push(q)}
   // der j ikke har raftutstikk (inne i rammen til et annet tak), skjærer j heller ikke bort noe
   for(const C of T){let cs=[ccw2(C)];for(const Sx of j.X||[])cs=cs.flatMap(c=>minusConvex(c,Sx));for(const c of cs){pieces=pieces.flatMap(p=>minusConvex(p,ccw2(c)));if(!pieces.length)break}if(!pieces.length)break}}
  faces.push({f,pieces,polys:mergePieces(pieces)})}
 const g=wingParts(k,faces,others);g.cutFaces=faces;g.cutOthers=others;return g}
// Flater (overside, underside, sider), linjer og areal for en fløy etter skjæringen
function wingParts(k,faces,others,seams){const{r,F}=k,K=roofK(r),notes=[],eps=0.6,valm=!!(F.va||F.vb),SM=seams||[];
 const loc=p=>({u:V.dot(V.sub(p,F.o),F.u),v:V.dot(V.sub(p,F.o),F.v)}),zTop=p=>Math.min(...k.P.map(P=>qz(P,p))),P3=(p,z)=>[p.x,p.y,z];
 // kanter på en søm mot en flate i samme plan fra en annen fløy (roofSeams)
 const onSeam=(a,b)=>SM.length>0&&SM.some(([p,q])=>segDist(a,p,q).d<0.3&&segDist(b,p,q).d<0.3);
 // del kanten (a, b) i punktene pts som ligger på den
 const split=(a,b,pts)=>{const d=V.sub(b,a),L2=V.dot(d,d),ts=[];if(L2<1e-12)return[];for(const q of pts){const t=V.dot(V.sub(q,a),d)/L2;if(t<=1e-6||t>=1-1e-6)continue;
   if(Math.abs(d.x*(q.y-a.y)-d.y*(q.x-a.x))/Math.sqrt(L2)<0.2)ts.push(t)}ts.sort((p,q)=>p-q);const P=[a,...ts.map(t=>V.add(a,V.mul(d,t))),b],out=[];
  for(let i=0;i+1<P.length;i++)if(V.dist(P[i],P[i+1])>0.05)out.push([P[i],P[i+1]]);return out};
 // ringene vender utover (IfcClosedShell): oversiden mot klokka sett ovenfra, undersiden og sidene motsatt
 const top=[],bot=[],lines=[],fs=[],smPts=SM.flat();
 // ringene i oversiden og undersiden deles i endene av sømmene, så flatene fra to fløyer har de samme hjørnene der (ingen sprekker i 3D)
 const spl=ring=>{if(!SM.length)return ring;const rr=[];for(let i=0;i<ring.length;i++){const s=split(ring[i],ring[(i+1)%ring.length],smPts);rr.push(...(s.length?s.map(x=>x[0]):[ring[i]]))}return rr};
 for(const{f,polys}of faces)for(const pg of polys){const rs=[pg.outer,...pg.holes].map(spl);top.push({n:f.n,rings:rs.map(r=>r.map(p=>P3(p,qz(f,p))))});bot.push({n:f.n,rings:rs.map(r=>r.map(p=>P3(p,qz(f,p)-f.th)).reverse())});
  const A=Math.abs(sArea(pg.outer))-pg.holes.reduce((s,h)=>s+Math.abs(sArea(h)),0);fs.push({plane:f.n,poly:pg,area:A,P:f})}
 // sidene langs randen av hele fløyen: like kanter etter hverandre på samme linje blir én flate (gavlen er én flate som i dag).
 // Sider langs en søm merkes (seam): de er med i det lukkede skallet (IFC), men gir ingen streker.
 const all=faces.flatMap(x=>x.pieces),U=mergePieces(all,true),sides=[];
 for(const pg of U)for(const ring0 of[pg.outer,...pg.holes]){let ring=ring0;
  if(SM.length){const rr=[];for(let i=0;i<ring0.length;i++){const s=split(ring0[i],ring0[(i+1)%ring0.length],smPts);rr.push(...(s.length?s.map(x=>x[0]):[ring0[i]]))}ring=rr}
  const n=ring.length,dirOf=i=>V.norm(V.sub(ring[(i+1)%n],ring[i])),fl=ring.map((p,i)=>onSeam(p,ring[(i+1)%n]));
  let st=0;for(let i=0;i<n;i++){const a=dirOf((i+n-1)%n),b=dirOf(i);if(Math.abs(a.x*b.y-a.y*b.x)>1e-4||V.dot(a,b)<0||fl[i]!==fl[(i+n-1)%n]){st=i;break}}ring=[...ring.slice(st),...ring.slice(0,st)];const fr=[...fl.slice(st),...fl.slice(0,st)];
  let ch=[ring[0]],cs=fr[0];const flush=()=>{if(ch.length>=2){const s={rings:[[...ch.map(p=>P3(p,zTop(p))),...ch.slice().reverse().map(p=>P3(p,zTop(p)-K.th))].reverse()]};if(cs)s.seam=1;sides.push(s)}};
  for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n];if(ch.length>=2){const d0=V.norm(V.sub(ch[ch.length-1],ch[ch.length-2])),d1=V.norm(V.sub(b,a));if(Math.abs(d0.x*d1.y-d0.y*d1.x)>1e-4||V.dot(d0,d1)<0||fr[i]!==cs){flush();ch=[a];cs=fr[i]}}ch.push(b)}flush()}
 // linjer: raft, gavl, møne (der begge flatene i saltaket finnes), grater (valm), kilrenner mot andre fløyer. Raftet går rundt en valmende.
 const onE=(a,b)=>{const A=loc(a),B=loc(b);if(Math.abs(A.v+F.eo)<eps&&Math.abs(B.v+F.eo)<eps||Math.abs(A.v-F.W-F.eo)<eps&&Math.abs(B.v-F.W-F.eo)<eps)return'raft';
  if(Math.abs(A.u+F.g1)<eps&&Math.abs(B.u+F.g1)<eps)return F.va?'raft':'gavl';if(Math.abs(A.u-F.L-F.g2)<eps&&Math.abs(B.u-F.L-F.g2)<eps)return F.vb?'raft':'gavl';return null};
 const onRidge=(a,b)=>r.kind==='gable'&&Math.abs(loc(a).v-F.W/2)<eps&&Math.abs(loc(b).v-F.W/2)<eps;
 const L3=(t,a,b,P)=>lines.push({t,a:{x:a.x,y:a.y,z:P?qz(P,a):zTop(a)},b:{x:b.x,y:b.y,z:P?qz(P,b):zTop(b)}});
 // valm: flaten i samme fløy på utsiden av kanten (a, b), i samme høyde (grat eller møne mellom to egne flater)
 const own=(x,a,b)=>{const d=V.sub(b,a),l=V.len(d);if(l<1e-9)return null;const m=V.mul(V.add(a,b),.5),o=V.add(m,{x:d.y/l,y:-d.x/l});
  return fs.find(y=>y!==x&&y.plane!==x.plane&&inPoly(o,y.poly.outer)&&!y.poly.holes.some(h=>inPoly(o,h))&&Math.abs(qz(y.P,m)-qz(x.P,m))<0.5)||null};
 const rid={1:[],2:[]},cutPts=valm||SM.length?[...fs.flatMap(y=>[y.poly.outer,...y.poly.holes].flat()),...smPts]:null;
 for(const x of fs)for(const ring of[x.poly.outer,...x.poly.holes])for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];
  if(x.plane<=2&&onRidge(a,b)){rid[x.plane].push([loc(a).u,loc(b).u].sort((p,q)=>p-q));continue}const e=onE(a,b);
  let run=null;const emit=()=>{if(run)L3(run.t,run.a,run.b,x.P);run=null};
  for(const[p,q]of cutPts?split(a,b,cutPts):[[a,b]]){let t=null;
   // biter under 1 mm (avrunding ved et hjørne på et dreid hus) blir en del av streken foran, og gir ingen egen strek
   if(V.dist(p,q)<1){if(run)run.b=q;continue}
   if(onSeam(p,q))t=null;
   else if(e)t=e;
   else{const y=valm?own(x,p,q):null;
    if(y)t=x.plane<y.plane?(Math.abs(qz(x.P,p)-qz(x.P,q))<0.5?'mone':'grat'):null;
    else{const m=V.mul(V.add(p,q),.5),zf=qz(x.P,m),zo=others&&others.length?Math.max(-Infinity,...others.filter(j=>inPoly(m,j.E)||j.E.some((pp,i2)=>segDist(m,pp,j.E[(i2+1)%j.E.length]).d<1)).map(j=>Math.min(...j.P.map(P=>qz(P,m))))):-Infinity;
     t=Math.abs(zo-zf)<3?'kil':'kant'}}
   if(run&&t===run.t)run.b=q;else{emit();if(t)run={t,a:p,b:q}}}
  emit()}
 if(r.kind==='gable'){const iv=[];for(const[a0,a1]of rid[1])for(const[b0,b1]of rid[2]){const s0=Math.max(a0,b0),s1=Math.min(a1,b1);if(s1-s0>0.5)iv.push([s0,s1])}
  iv.sort((p,q)=>p[0]-q[0]);const mg=[];for(const x of iv){const l=mg[mg.length-1];if(l&&x[0]<=l[1]+0.5)l[1]=Math.max(l[1],x[1]);else mg.push([...x])}
  for(const[s0,s1]of mg)L3('mone',P2(F,s0,F.W/2),P2(F,s1,F.W/2))}
 const area=fs.reduce((s,x)=>s+x.area,0),Eu=k.E;
 return{top,bot,sides,lines,faces:fs.map(x=>({plane:x.plane,area:x.area,rings:[x.poly.outer,...x.poly.holes],P:x.P})),area,union:U,notes,F,Earea:Math.abs(sArea(Eu))}}
// Kontroll etter skjæringen: flatene er gyldige, ligger innenfor omrisset og er ikke større enn det
function roofCheck(k,g){if(!g)return false;if(!(g.area>=0)||g.area>g.Earea+1)return false;
 for(const f of g.faces)for(const r of f.rings)for(const p of r)if(!isFinite(p.x)||!isFinite(p.y)||!(inPoly(p,k.E)||k.E.some((q,i)=>segDist(p,q,k.E[(i+1)%4]).d<1)))return false;
 return true}
// Fløyens del av roofGeo (null for tak som ikke er skåret: de tegnes som i dag)
function roofCutOf(r){if(!r||!r.id||!M.roofs.some(cutRoof))return null;const g=roofGeo(lvlOf(r));return g.byId[r.id]||null}
// Flater og linjer for et tak, også et som ikke er skåret (til DNTTegn.roof og panelet)
function roofParts(r){const c=roofCutOf(r);if(c)return c;const F=roofFrame(r),k={r,F,E:ccw2(roofOutline(F)),R:ccw2(frameRect(F)),P:wingPlanes(r,F)};
 const g=wingParts(k,k.P.map(f=>({f,pieces:[f.R],polys:mergePieces([f.R])})));g.group=[r.id];g.cut=false;return g}
// Flatene som 3D-ringer [[x,y,z]...] (overside, underside og sider) til sceneFaces, 3D og IFC
const roofFaces3=g=>[...g.top,...g.bot,...g.sides];

/* ---------- Kommandoene: ny fløy, punkter på mønelinjen, bredde fra raftet ---------- */
// Punkt på mønelinjen fra API-et eller verktøyet: festes til midtpunktet av en vegg innen 50 mm (ref wm), eller oppgitt ref.
// fri:1 festes ikke (verktøyet sender det når punktet ikke er festet til et veggmidtpunkt).
function ridgeIn(p,lv){need(p&&typeof p==='object'&&isFinite(+p.x)&&isFinite(+p.y)||p&&p.ref&&p.ref.wm,'Mønelinjen trenger punktene a og b ({x, y})');
 if(p.ref&&p.ref.wm&&W(p.ref.wm))return{...rp(ridgePt(p)),ref:{wm:p.ref.wm}};
 // ref wl: veggen må være i etasjen til taket, og punktet må ligge på veggen (innen halv veggtykkelse), ellers flyttes enden stille over til veggen
 if(p.ref&&p.ref.wl&&W(p.ref.wl)&&isFinite(+p.x)&&isFinite(+p.y)){const w=W(p.ref.wl),t=T(w).t/2,wd=wdir(w),v=V.sub({x:+p.x,y:+p.y},w.a),off=V.dot(v,V.perp(wd)),s=V.dot(v,wd);
  need(lvlOf(w)===lv,`Veggen ${w.id} i ref.wl er ikke i etasjen til taket`);
  need(Math.abs(off)<=t+1&&s>=-t&&s<=wlen(w)+t,`Punktet (${r1(+p.x)}, ${r1(+p.y)}) ligger ikke på veggen ${w.id} i ref.wl. Bruk et punkt på veggen, eller ta bort ref.`);
  return{...rp(ridgePt(p)),ref:{wl:p.ref.wl,n:r1(+p.ref.n||0)}}}const q={x:r1(+p.x),y:r1(+p.y)};if(p.fri)return q;let best=null,bd=RIDGE_TOL+1e-6;
 for(const w of M.walls){if(lvlOf(w)!==lv||wlen(w)<=1)continue;const m=V.mul(V.add(w.a,w.b),.5),d=V.dist(m,q);if(d<=bd){bd=d;best=w}}
 return best?{...rp(V.mul(V.add(best.a,best.b),.5)),ref:{wm:best.id}}:q}
// Bredden fra et punkt på raftet: to ganger avstanden fra mønelinjen
function eaveW(ridge,e){need(e&&isFinite(+e.x)&&isFinite(+e.y),'Raftet trenger et punkt {x, y}');const a=ridgePt(ridge.a),b=ridgePt(ridge.b),n=V.perp(V.norm(V.sub(b,a))),w=r1(2*Math.abs(V.dot(V.sub({x:+e.x,y:+e.y},a),n)));
 need(w>=300,'Raftet ligger for nær mønet (bredden må være minst 300 mm)');return w}
function addWing(a){const lv=newLvl(a.lvl),r=wingObj(a,lv,uid('r')),d=wingDup(r);need(!d,`Det finnes alt en fløy med denne mønelinjen (${d&&d.id}). Velg den og endre den i panelet.`);roofFrame(r);M.roofs.push(r);
 const nt=[...wingSolve(r).notes,...((roofGeo(lv).byId[r.id]||{}).notes||[])].filter(n=>n.code!=='inne').map(n=>n.text);
 if(nt.length)cmdNote=(cmdNote?cmdNote+' ':'')+nt.map(t=>t.replace(/[.\s]+$/,'')).join('. ')+'.';
 return r.id}
// Fløyen som addWing lager, uten å legge den i modellen (også forhåndsvisningen i verktøyet Mønelinje)
function wingObj(a,lv,id){need(ROOF_KINDS[a.kind],'Ukjent taktype '+a.kind);need(a.ridge&&a.ridge.a&&a.ridge.b,'Mønelinjen trenger punktene a og b ({x, y})');
 const A=ridgeIn(a.ridge.a,lv),B=ridgeIn(a.ridge.b,lv);need(V.dist(ridgePt(A),ridgePt(B))>=100,'Mønelinjen er for kort (under 100 mm)');
 const r={id,kind:a.kind,lvl:lv,ridge:{a:A,b:B},walls:[],ang:0,pitch:num(a.pitch,27),over:Object.assign({eave:400,g1:300,g2:300},a.over||{}),thick:num(a.thick,250),mat:ROOF_MATS[a.mat]?a.mat:'papp',hi:a.hi?1:0,autoH:a.eaveH==null};
 if(a.eaveH!=null){need(isFinite(+a.eaveH),'Ugyldig raftehøyde');r.eaveH=+a.eaveH}
 if(a.w!=null&&a.w!==''){need(isFinite(+a.w)&&+a.w>=300,'Bredden må være minst 300 mm');r.w=r1(+a.w)}else if(a.eave)r.w=eaveW(r.ridge,a.eave);
 if(a.ends!=null)endsIn(r,a.ends);
 ridgeAttach(r);return r}
// Trenger fløyen en bredde (w) fordi det ikke er vegger på begge sider av mønet?
const wingNeedsW=r=>wingSolve(r,false).notes.some(n=>n.code==='bredde'||n.code==='uten_bredde');
// Er ytterkanten av veggene noe annet enn et rektangel (flere enn fire hjørner)?
function notRect(ws){try{const fp=closedWalls(ws)&&footprint(ws);return!!fp&&cleanCol(fp).length>4}catch(e){return false}}
// En vegg slettes: bredden den holdt for en fløy, beholdes som fast bredde (mønet legges midt mellom veggene og langs dem), og ender
// festet til den får fast punkt: der gavlen var (ytterflaten av veggen) når veggen var gavlvegg, ellers midtpunktet av veggen
function wingWallGone(id){for(const r of M.roofs){if(!r.ridge)continue;let S=null;try{S=wingSolve(r)}catch(e){}
  for(const e of['a','b']){const q=r.ridge[e],gv=S&&S.ends[e]==='vegg'&&S.endWall[e]===id;if(!gv&&!(q.ref&&(q.ref.wm===id||q.ref.wl===id)))continue;
   const p=ridgePt(q),g=gv?V.add(p,V.mul(S.u,(e==='a'?S.sa:S.sb)-V.dot(p,S.u))):p;r.ridge[e]={x:r1(g.x),y:r1(g.y)}}
  if(!(+r.w>0)&&S&&S.wW.includes(id)){r.w=r1(S.W);const A=ridgePt(r.ridge.a),B=ridgePt(r.ridge.b),d=V.norm(V.sub(B,A));
   if(Math.abs(S.mid-V.dot(A,S.v))>=0.5||Math.abs(V.dot(d,S.v))>1e-9)for(const[e,P0]of[['a',A],['b',B]]){const p=V.add(V.mul(S.u,V.dot(P0,S.u)),V.mul(S.v,S.mid));r.ridge[e]={x:r1(p.x),y:r1(p.y)}}
   cmdNote=(cmdNote?cmdNote+' ':'')+`Bredden på taket (${fmt(S.W)} mm) er beholdt, fordi veggen som holdt den, er slettet.`}}}
// Ender festet til et veggmidtpunkt flyttes til veggen map[id] (samme vegg i en annen etasje), eller får fast punkt når den mangler
function wingRemap(r,map){if(!r.ridge)return;for(const e of['a','b']){const q=r.ridge[e],k=q.ref&&(q.ref.wm?'wm':q.ref.wl?'wl':null);if(!k)continue;const n=map[q.ref[k]];
  if(n&&W(n))r.ridge[e]={...q,ref:{...q.ref,[k]:n}};else{const p=ridgePt(q);r.ridge[e]={x:r1(p.x),y:r1(p.y)}}}}
// En fløy i samme etasje med samme mønelinje (innen 1 mm, i begge retninger)
function wingDup(r){const a=ridgePt(r.ridge.a),b=ridgePt(r.ridge.b),at=(p,q)=>V.dist(p,q)<1;
 return M.roofs.find(q=>q!==r&&q.id!==r.id&&q.ridge&&lvlOf(q)===lvlOf(r)&&(()=>{const c=ridgePt(q.ridge.a),d=ridgePt(q.ridge.b);return at(a,c)&&at(b,d)||at(a,d)&&at(b,c)})())||null}
// Hvilke gavlender i rammen som er frie (ikke inne i en annen fløy): [ved u = 0, ved u = L]
function freeEnds(r,F){if(!r.ridge)return[true,true];const S=wingSolve(r),fl=r.kind==='shed'&&!r.hi;return[S.ends[fl?'b':'a']!=='inne',S.ends[fl?'a':'b']!=='inne']}
// Ender med gavltrekant (fri gavl uten valm): [ved u = 0, ved u = L]
function gableEnds(r,F){const f=freeEnds(r,F);return[f[0]&&!F.va,f[1]&&!F.vb]}
// Oversiden av taket i et punkt i plan: laveste av takplanene (også valmplanene)
function roofTopAt(r,F,p){return Math.min(...wingPlanes(r,F).map(P=>qz(P,p)))}
// Linjene i plan for en skåret fløy: raft og gavl (ytterkant), møne og kilrenner
const roofPlanLines=g=>g.lines;
