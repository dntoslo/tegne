/* ================= Fundament: ringmur, stripemur, såle og peler =================
 Et fundament er knyttet til vegger (walls) og følger dem. Geometrien regnes ut som prismer {outer, holes, z0, z1} i mm.
 - ring: mur langs ytterkanten av veggene, bredde w, ytre flate i liv med ytterveggens utside
 - stripe: mur sentrert under hver vegg, bredde w
 - slab: såle/plate under hele fotavtrykket, tykkelse thick under topp
 - piles: peler i rutenett innenfor fotavtrykket, største senteravstand cc, avstand inset fra ytterkant til senter
 top = overkant (tom: laveste underkant av veggene), depth = dybde under terreng for ring, stripe og peler.
 Bare deklarasjoner her: filen lastes før 02_core.js. */
const FOUND_KINDS={ring:'Ringmur',stripe:'Stripemur',slab:'Såle',piles:'Peler'};
const FOUND_DEF={w:200,depth:400,thick:250,size:200,round:0,cc:1800,inset:300,top:''};
// Vegger som henger sammen (ende mot ende, eller ende mot en annen vegg): ett sett per bygg
// En veggende møter en annen vegg når den ligger innenfor halve tykkelsen av den (inntil flaten), så en liten glipe i et hjørne tåles.
// 0,5 mm slingringsmonn, for en ende festet til flaten av en rotert vegg kan havne litt utenfor etter avrunding til 0,1 mm.
const meetsWall=(p,v)=>segDist(p,v.a,v.b).d<=Math.max(1,(T(v).t||0)/2)+0.5;
function wallGroups(ws){const par=ws.map((_,i)=>i),f=i=>par[i]===i?i:(par[i]=f(par[i]));
 for(let i=0;i<ws.length;i++)for(let j=i+1;j<ws.length;j++){const a=ws[i],b=ws[j];
  if([a.a,a.b].some(p=>meetsWall(p,b))||[b.a,b.b].some(p=>meetsWall(p,a))||cornerCross(a,b))par[f(i)]=f(j)}
 const g=new Map();ws.forEach((w,i)=>{const r=f(i);if(!g.has(r))g.set(r,[]);g.get(r).push(w)});return[...g.values()]}
// Veggene som lukker et bygg: bare vegger som ligger på en lukket ring av vegger. Knutepunktene er veggender som møter en annen vegg, og steder
// der en annen vegg møter veggen (T). Hver vegg deles i biter mellom knutepunktene, og veggen blir med når minst én bit ligger på en ring
// (ikke er en bro i grafen). Da faller skjermvegger og andre vegger med fri ende bort, og det samme gjør en levegg som bare binder to bygg
// sammen. En vegg som stikker forbi et hjørne, blir med.
function wallGraph(ws){const n=ws.length,J=[],par=[],f=i=>par[i]===i?i:(par[i]=f(par[i])),uni=(a,b)=>{par[f(a)]=f(b)},
  add=(i,t)=>{J.push({i,t});par.push(J.length-1);return J.length-1},L=ws.map(wlen),on=(p,v)=>Math.max(0,Math.min(wlen(v),V.dot(V.sub(p,v.a),wdir(v)))),
  byW=i=>J.map((q,m)=>m).filter(m=>J[m].i===i).sort((a,b)=>J[a].t-J[b].t);
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i!==j)for(const[p,t]of[[ws[i].a,0],[ws[i].b,L[i]]])if(meetsWall(p,ws[j]))uni(add(i,t),add(j,on(p,ws[j])));
 // vegger som krysser hverandre nær enden på begge (laftehoder): krysningen er et knutepunkt på begge
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const x=cornerCross(ws[i],ws[j]);if(x)uni(add(i,x[0]),add(j,x[1]))}
 // knutepunkter tett på hverandre langs samme vegg (innen veggtykkelsen, med 0,5 mm for avrunding) er samme knutepunkt
 for(let i=0;i<n;i++){const k=byW(i),tol=Math.max(1,T(ws[i]).t||0)+0.5;for(let m=1;m<k.length;m++)if(J[k[m]].t-J[k[m-1]].t<=tol)uni(k[m],k[m-1])}
 // bitene mellom knutepunktene, med avstanden langs veggen i hver ende
 const E=[];for(let i=0;i<n;i++){let pr=null,pt=0;for(const m of byW(i)){const r=f(m);if(pr!=null&&r!==pr)E.push({i,a:pr,b:r,t0:pt,t1:J[m].t});pr=r;pt=J[m].t}}
 // en vegg tegnet to ganger gir like kanter mellom de samme to knutepunktene. De telles som én når broene finnes, så en dobbel levegg
 // ikke binder to bygg sammen
 const key=e=>e.a<e.b?e.a+','+e.b:e.b+','+e.a,K=new Map(),E1=[];for(const e of E){const k=key(e);if(!K.has(k)){K.set(k,E1.length);E1.push(e)}}
 const b1=bridges(E1),br=new Set();E.forEach((e,m)=>{if(b1.has(K.get(key(e))))br.add(m)});
 // vegger der alle knutepunktene er slått sammen til ett (et sprang i fasaden, også når veggen er tegnet litt for lang, en annen vegg møter
 // den eller endene er laftehoder på høyst 600 mm som i cornerCross), ligger helt inne i ett knutepunkt og har ingen bit. Veggen må treffe
 // knutepunktet to ulike steder
 const inNode=new Map();for(let i=0;i<n;i++){const k=byW(i);if(k.length<2)continue;const r=f(k[0]);
  if(k.every(m=>f(m)===r)&&J[k[k.length-1]].t-J[k[0]].t>0.5&&J[k[0]].t<=600.5&&J[k[k.length-1]].t>=L[i]-600.5){if(!inNode.has(r))inNode.set(r,[]);inNode.get(r).push(i)}}
 return{J,f,E,br,key,inNode}}
// Broene i en graf av kanter {a,b} (Tarjan): kanter som ikke ligger på noen ring. Gir numrene på kantene.
function bridges(E){const adj=new Map(),nb=x=>adj.get(x)||(adj.set(x,[]),adj.get(x));E.forEach((e,m)=>{nb(e.a).push([e.b,m]);nb(e.b).push([e.a,m])});
 const tin=new Map(),low=new Map(),br=new Set();let tm=0;
 const dfs=(u,pe)=>{tin.set(u,tm);low.set(u,tm++);for(const[v,m]of adj.get(u)){if(m===pe)continue;if(tin.has(v))low.set(u,Math.min(low.get(u),tin.get(v)));
   else{dfs(v,m);low.set(u,Math.min(low.get(u),low.get(v)));if(low.get(v)>tin.get(u))br.add(m)}}};
 for(const u of[...adj.keys()])if(!tin.has(u))dfs(u,-1);return br}
function wallCore(ws){const{E,br,inNode,key}=wallGraph(ws),ring=E.filter((e,m)=>!br.has(m)),keep=new Set(ring.map(e=>e.i)),on=new Set(ring.flatMap(e=>[e.a,e.b]));
 // en kort vegg i et knutepunkt på ringen (et sprang i fasaden, en kant i et karnapp) binder ringen sammen og blir med, men ikke når den står
 // mellom to bygg: veggene den møter, hører til minst to veggrupper som hver har en egen ring (to hus, ikke to deler av samme karnapp).
 // De legges til én og én, og gruppene regnes på nytt hver gang, så sidene i et fremspring kobler fronten til huset før en kort vegg
 // mellom huset og en bod vurderes
 let todo=[];for(const[r,is]of inNode)if(on.has(r))todo.push(...is);
 const ix=new Map(ws.map((w,i)=>[w,i])),touch=(w,v)=>meetsWall(w.a,v)||meetsWall(w.b,v)||meetsWall(v.a,w)||meetsWall(v.b,w);
 for(let ch=true;ch&&todo.length;){ch=false;const base=ws.filter((w,i)=>keep.has(i)),gs=wallGroups(base),gi=new Map();gs.forEach((g,k)=>g.forEach(w=>gi.set(w,k)));
  // har gruppen en egen ring? Bitene på ringen med vegger i gruppen (like biter én gang): biter - knutepunkter + deler >= 1
  const closed=gs.map(g=>{const s=new Set(g.map(w=>ix.get(w))),K=new Set(),N=new Map(),f=x=>{while(N.get(x)!==x)x=N.get(x);return x};let e=0,c=0;
   for(const x of ring){if(!s.has(x.i)||K.has(key(x)))continue;K.add(key(x));e++;for(const v of[x.a,x.b])if(!N.has(v)){N.set(v,v);c++}const a=f(x.a),b=f(x.b);if(a!==b){N.set(a,b);c--}}
   return e-N.size+c>=1});
  for(const i of todo){const ks=new Set(base.filter(v=>touch(ws[i],v)).map(v=>gi.get(v)));
   if([...ks].filter(k=>closed[k]).length<2){keep.add(i);todo=todo.filter(j=>j!==i);ch=true;break}}}
 return ws.filter((w,i)=>keep.has(i))}
// Lukker veggene et bygg? Minst tre vegger ligger på en lukket ring.
function closedWalls(ws){return wallCore(ws).length>=3}
// Byggene i en etasje: ytterveggene som lukker hvert bygg, ett sett per bygg (en levegg mellom to bygg binder dem ikke sammen)
function buildingsOn(lv){return wallGroups(wallCore(M.walls.filter(w=>T(w).ext&&lvlOf(w)===lv&&wlen(w)>1))).filter(g=>g.length>=3)}
// Det største av byggene gs: fotavtrykket med størst areal. Null når gs er tom (eller ingen har fotavtrykk).
function largestBuilding(gs){let best=null,ba=-1;for(const g of gs){const fp=footprint(g),a=fp?ringArea(fp):-1;if(fp&&a>ba){ba=a;best=g}}
 return best}
// addFound, addSlab og addRoof uten vegg: det største bygget i etasjen lv, eller null. Med flere bygg sier meldingen (cmdNote) at de andre
// byggene får det samme ved klikk på en vegg (eller med wall i API-et). hva = «Ringmur er lagt under».
function pickBuilding(lv,hva){const gs=buildingsOn(lv),best=largestBuilding(gs);if(!best)return null;
 if(gs.length>1)cmdNote=`${hva} det største av ${gs.length} bygg. Klikk på en vegg i et annet bygg for å legge det samme der.`;
 return best}
// Fotavtrykket (ytterkanten) av veggene: veggbitene som ligger på en ring i vegggrafen (wallGraph, uten broer: laftehoder, vegger forbi
// hjørnet og andre løse ender tas ikke med), og korte vegger inne i et knutepunkt på ringen (sprang). Hver bit blir en firkant, og firkantene
// slås sammen med polygon-clipping. Ytterste omriss av den største delen, mot klokka, uten punkter nærmere enn 1 mm og uten punkter på rett linje.
// Uten ring (en carport) brukes hele veggene. Enden av en bit (cut): gjæret mot en vegg som fortsetter nesten på linje, ellers mot den nærmeste
// veggen på tvers (hjørnet blir helt, et laftehode kappes i ytterflaten), og kappet langs senterlinjen til en vegg som går videre (T).
function footprint(ws){ws=ws.filter(w=>wlen(w)>1);if(!ws.length)return null;
 const G=wallGraph(ws),ring=G.E.filter((e,m)=>!G.br.has(m)),on=new Set(ring.flatMap(e=>[e.a,e.b])),R=new Map(),
  span=(i,s,e)=>{const r=R.get(i);R.set(i,r?[Math.min(r[0],s),Math.max(r[1],e)]:[s,e])},
  jt=(i,r)=>G.J.map((q,m)=>[q,m]).filter(([q,m])=>q.i===i&&G.f(m)===r).map(([q])=>q.t);
 for(const e of ring)span(e.i,Math.min(...jt(e.i,e.a)),Math.max(...jt(e.i,e.b)));
 for(const[r,is]of G.inNode)if(on.has(r))for(const i of is){const t=jt(i,r);span(i,Math.min(...t),Math.max(...t))}
 if(!ring.length)ws.forEach((w,i)=>R.set(i,[0,wlen(w)]));
 const node=(i,t)=>{const m=G.J.findIndex(q=>q.i===i&&Math.abs(q.t-t)<1e-6);return m<0?null:G.f(m)},ht=w=>(T(w).t||0)/2,
  pt=(i,t)=>V.add(ws[i].a,V.mul(wdir(ws[i]),t)),
  // veggene i knutepunktet ved enden t av vegg i, og den nærmeste av dem på tvers (minst 11,5 grader) som rekker fram til enden
  near=(i,t,u)=>{const r=node(i,t);if(r==null)return null;const p=pt(i,t),os=[...new Set(G.J.filter((q,m)=>q.i!==i&&G.f(m)===r).map(q=>q.i))];
   let k=null,kd=Infinity,ks=0;for(const x of os){const v=ws[x],s=V.dot(V.sub(p,v.a),wdir(v)),dd=segDist(p,v.a,v.b).d;
    if(Math.abs(V.dot(u,V.perp(wdir(v))))>=0.2&&s>=-0.5&&s<=wlen(v)+0.5&&dd<kd){kd=dd;k=x;ks=s}}
   return{r,os,k,ks}},
  // enden av vegg i ved t, ut i retning u: to punkter, venstre og høyre side sett utover
  cut=(i,t,u)=>{const w=ws[i],h=ht(w),p=pt(i,t),n=V.perp(u),sL=V.add(p,V.mul(n,h)),sR=V.sub(p,V.mul(n,h)),
    flat=()=>[sL,sR],X=near(i,t,u);
   if(!X)return flat();
   const{r,os,k,ks}=X,L=wlen(w),endI=t<0.5||t>L-0.5;
   // en vegg som fortsetter nesten i samme retning fra samme endepunkt: gjæret som i wallPoly, og rett av når de ligger på linje
   for(const k of os){const v=ws[k],tv=jt(k,r).find(x=>x<0.5||x>wlen(v)-0.5);if(!endI||tv==null)continue;
    const q=pt(k,tv),e=tv<0.5?wdir(v):V.mul(wdir(v),-1);if(V.dot(e,u)<0.98||V.dist(q,p)>1)continue;
    const ne=V.perp(e),hv=ht(v),a=inter(sL,u,V.add(q,V.mul(ne,hv)),e),b=inter(sR,u,V.sub(q,V.mul(ne,hv)),e),lim=4*Math.max(h,hv);
    return a&&b&&V.dist(a,p)<lim&&V.dist(b,p)<lim?[a,b]:flat()}
   if(k==null)return flat();
   // mot veggen på tvers: går den videre på begge sider (T), kappes enden langs senterlinjen av den. Har den enden sin her og vegg i som sin
   // nærmeste vegg, gjæres de mot hverandre: yttersiden av vegg i (bort fra den andre veggen) møter den ytterste flaten, innersiden den innerste.
   // Ellers går enden ut til den ytterste flaten (et hjørne med en liten glipe).
   const v=ws[k],dv=wdir(v),nv=V.perp(dv),hv=ht(v),[ka,kb]=R.get(k)||[0,wlen(v)],lim=4*Math.max(h,hv)+1,
    mit=q=>{const a=inter(sL,u,q[0],dv),b=inter(sR,u,q[1],dv);return a&&b&&V.dist(a,p)<=lim&&V.dist(b,p)<=lim?[a,b]:flat()};
   if(ks>ka+h+0.5&&ks<kb-h-0.5)return mit([v.a,v.a]);
   const atA=ks-ka<kb-ks,body=atA?dv:V.mul(dv,-1),far=V.dot(u,nv)>0?1:-1,F=V.add(v.a,V.mul(nv,far*hv)),N=V.sub(v.a,V.mul(nv,far*hv)),
    Y=near(k,atA?ka:kb,V.mul(body,-1));
   if(!Y||Y.k!==i)return mit([F,F]);
   return mit(V.dot(n,body)<0?[F,N]:[N,F])};
 // bitene samles per bygg (knutepunktene de henger sammen i), så to bygg med ytterflatene inntil hverandre ikke blir ett
 const P0=new Map(),fd=x=>{if(!P0.has(x))P0.set(x,x);while(P0.get(x)!==x)x=P0.get(x);return x},un=(a,b)=>P0.set(fd(a),fd(b));
 for(const e of ring){un('w'+e.i,'n'+e.a);un('w'+e.i,'n'+e.b)}
 for(const[r,is]of G.inNode)if(on.has(r))for(const i of is)un('w'+i,'n'+r);
 const rd=p=>[Math.round(p.x*100)/100,Math.round(p.y*100)/100],grp=new Map();
 for(const[i,[s,e]]of R){const w=ws[i],d=wdir(w),A=cut(i,s,V.mul(d,-1)),B=cut(i,e,d),g=ring.length?fd('w'+i):0;
  // A går ut fra a-enden og B fra b-enden, så A[0] og B[1] er på høyre side av veggen (sett fra a mot b)
  const P=[A[1],B[0],B[1],A[0]].map(rd);if(!grp.has(g))grp.set(g,[]);grp.get(g).push([[...P,P[0]]])}
 let best=null,ba=0;
 for(const polys of grp.values()){let U;try{U=polygonClipping.union(...polys)}catch(e){return null}
  for(const p of U){const r=p[0].slice(0,-1).map(([x,y])=>({x,y})),a=ringArea(r);if(a>ba){ba=a;best=r}}}
 return best?tidyRing(best):null}
// Rydder en ring: tar bort punkter nærmere enn 1 mm det neste og punkter som ligger på linja mellom naboene (innen 0,5 mm), og legger den mot klokka.
function tidyRing(r){r=r.slice();for(let ch=true;ch&&r.length>=3;){ch=false;
  for(let i=0;i<r.length&&r.length>=3;i++){const n=r.length,a=r[(i+n-1)%n],b=r[i],c=r[(i+1)%n],u=V.sub(b,a),v=V.sub(c,b),lu=Math.hypot(u.x,u.y),lv=Math.hypot(v.x,v.y);
   if(lv<1||Math.abs(u.x*v.y-u.y*v.x)<=0.5*Math.max(lu,lv)){r.splice(i,1);i--;ch=true}}}
 if(r.length<3)return null;let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j].x*r[i].y-r[i].x*r[j].y;return s<0?r.reverse():r}
// Flytt hver kant innover med d (ringen er mot klokka, så innsiden er til venstre) og finn nye hjørner
function insetRing(r,d){const n=r.length,L=[];for(let i=0;i<n;i++){const a=r[i],b=r[(i+1)%n],u=V.norm(V.sub(b,a)),nn=V.perp(u);L.push({p:V.add(a,V.mul(nn,d)),u})}
 return L.map((l,i)=>{const pl=L[(i+n-1)%n];return inter(pl.p,pl.u,l.p,l.u)||l.p})}
const fwalls=f=>(f.walls||[]).map(W).filter(Boolean);
const isFree=f=>!!(f.paths&&f.paths.length);
// overkant tom: laveste underkant av veggene, med etasjens høyde (en kjeller ligger under nullpunktet). Frihånd: veggene i den nederste etasjen.
function foundTop(f){if(f.top!==''&&f.top!=null&&isFinite(+f.top))return+f.top;const ws=isFree(f)?M.walls.filter(w=>lvlOf(w)===L0()):fwalls(f);
 return ws.length?Math.min(...ws.map(w=>lvlZ(w)+(w.base||0))):LVL(L0()).z}
// Ringmur, stripemur og peler går depth under terreng. Ligger overkanten lavere enn det (under en kjeller), går de depth under overkanten.
function foundBot(f){if(f.kind==='slab')return foundTop(f)-(+f.thick);const b=M.site.ground-(+f.depth),t=foundTop(f);return t-10<b?t-(+f.depth):b}
const ccw=r=>{let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=r[j].x*r[i].y-r[i].x*r[j].y;return a<0?r.slice().reverse():r.slice()};
// Stripemur langs en strek a-b, bredde w
const stripRect=(a,b,w)=>{const d=V.norm(V.sub(b,a)),n=V.perp(d),h=w/2;return[V.add(a,V.mul(n,-h)),V.add(b,V.mul(n,-h)),V.add(b,V.mul(n,h)),V.add(a,V.mul(n,h))]};
// Frihånd: paths er lister med punkter. Ringmur, såle og peler bruker paths[0] som ytterkant (lukket), stripemur følger hver strek.
// Løsriv et fundament fra veggene (ved flytting): punktene tas fra dagens geometri
function foundDetach(f){if(isFree(f))return;const ws=fwalls(f);if(f.kind==='stripe')f.paths=ws.map(w=>[{...w.a},{...w.b}]);else{const fp=footprint(ws);f.paths=fp?[fp.map(rp)]:[]}f.walls=[]}
// Alle prismer for et fundament: {outer:[{x,y}], holes:[[{x,y}]], z0, z1}
function foundSolids(f){const ws=fwalls(f),z1=foundTop(f),z0=Math.min(foundBot(f),z1-10),out=[],free=isFree(f);if(!ws.length&&!free)return out;
 if(f.kind==='stripe'){const segs=free?f.paths.flatMap(p=>p.slice(1).map((q,i)=>[p[i],q])):ws.map(w=>[w.a,w.b]);
  for(const[a,b]of segs)if(V.dist(a,b)>=1)out.push({outer:stripRect(a,b,+f.w),holes:[],z0,z1});return out}
 const fp=free?(f.paths[0].length>=3?ccw(f.paths[0]):null):footprint(ws);if(!fp)return out;
 if(f.kind==='ring'){out.push({outer:fp,holes:[insetRing(fp,+f.w).slice().reverse()],z0,z1});return out}
 if(f.kind==='slab'){out.push({outer:fp,holes:[],z0,z1});return out}
 // peler: rutenett i byggets hovedretning (lengste vegg)
 let u;if(ws.length)u=wdir(ws.reduce((p,w)=>wlen(w)>wlen(p)?w:p));else{let bi=0,bl=0;for(let i=0;i<fp.length;i++){const l=V.dist(fp[i],fp[(i+1)%fp.length]);if(l>bl){bl=l;bi=i}}u=V.norm(V.sub(fp[(bi+1)%fp.length],fp[bi]))}
 const v=V.perp(u),A=fp.map(p=>V.dot(p,u)),B=fp.map(p=>V.dot(p,v)),ins=+f.inset,cc=Math.max(300,+f.cc);
 const line=(lo,hi)=>{lo+=ins;hi-=ins;if(hi<=lo)return[(lo+hi)/2];const n=Math.ceil((hi-lo)/cc);return Array.from({length:n+1},(_,i)=>lo+(hi-lo)*i/n)};
 const s=+f.size/2;for(const a of line(Math.min(...A),Math.max(...A)))for(const b of line(Math.min(...B),Math.max(...B))){const c=V.add(V.mul(u,a),V.mul(v,b));if(!inPoly(c,fp))continue;
  const ring=f.round?Array.from({length:20},(_,i)=>V.add(c,{x:Math.cos(i/20*2*Math.PI)*s,y:Math.sin(i/20*2*Math.PI)*s})):[[-s,-s],[s,-s],[s,s],[-s,s]].map(([x,y])=>V.add(c,V.add(V.mul(u,x),V.mul(v,y))));
  out.push({outer:ring,holes:[],z0,z1,pile:true})}
 return out}
// Vegger et fundament skal ligge under når man klikker på en vegg
// ytterveggene i bygget veggen hører til, uten vegger med fri ende (skjermvegg)
// En skjermvegg, levegg eller innervegg hører til bygget den står inntil (også i T mot midten av en vegg). Hører veggen ikke til et lukket bygg,
// gis ytterveggene som henger sammen med den, uten vegger i lukkede bygg (en carport inntil et hus blir ikke ringmur rundt huset).
function foundWallsFor(w,kind){if(kind==='stripe')return[w];const gs=buildingsOn(lvlOf(w)),g=gs.find(g=>g.includes(w))||gs.find(g=>g.some(v=>meetsWall(w.a,v)||meetsWall(w.b,v)));if(g)return g;
 const ws=connected(w).filter(x=>T(x).ext),rest=ws.filter(v=>!gs.some(g=>g.includes(v)));return rest.length?rest:ws.length?ws:connected(w)}
