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
// Fotavtrykket: ytterkonturen av veggene (største sammenhengende flate), mot klokka, uten punkter på rett linje
// Når veggene danner én lukket ring (vanlig for yttervegger), regnes fotavtrykket direkte fra utsiden av veggene.
// Trenger ikke polygon-clipping, så det virker også uten nett.
// En liten glipe i et hjørne (innenfor halv veggtykkelse, som meetsWall) tåles: hjørnet regnes ut fra veggflatene.
function loopFootprint(ws){if(ws.length<3)return null;const tl=w=>Math.max(1,(T(w).t||0)/2),nr=(w,p)=>Math.min(V.dist(w.a,p),V.dist(w.b,p));
 const used=new Set([ws[0].id]),seq=[{w:ws[0],d:wdir(ws[0]),s:ws[0].a,e:ws[0].b}];let cur=ws[0].b;
 while(seq.length<2||V.dist(cur,seq[0].s)>Math.max(tl(seq[0].w),tl(seq[seq.length-1].w))){const lw=seq[seq.length-1].w,nx=ws.filter(w=>!used.has(w.id)&&nr(w,cur)<=Math.max(tl(w),tl(lw))).sort((a,b)=>nr(a,cur)-nr(b,cur))[0];if(!nx)return null;used.add(nx.id);
  const fw=V.dist(nx.a,cur)<=V.dist(nx.b,cur),s=fw?nx.a:nx.b,e=fw?nx.b:nx.a;seq.push({w:nx,d:V.norm(V.sub(e,s)),s,e});cur=e;if(seq.length>ws.length)return null}
 if(used.size!==ws.length)return null;let A=0;for(const q of seq)A+=q.s.x*q.e.y-q.e.x*q.s.y;const sg=A>0?1:-1;
 // ute er til høyre når ringen går mot klokka
 const L=seq.map(q=>({p:V.add(q.s,V.mul(V.perp(q.d),-sg*T(q.w).t/2)),u:q.d,s:q.s,h:T(q.w).t/2})),n=L.length;
 // vegger etter hverandre på linje med ulik tykkelse gir et trinn der de møtes, og en knekk på opptil 11 grader skjæres bare nær møtepunktet
 const H=L.map((l,i)=>{const pl=L[(i+n-1)%n],cr=Math.abs(pl.u.x*l.u.y-pl.u.y*l.u.x),x=cr>1e-6?inter(pl.p,pl.u,l.p,l.u):null;
  if(x&&(cr>=0.2||V.dist(x,l.s)<=4*Math.max(pl.h,l.h)+1))return[x];const q=V.add(pl.p,V.mul(pl.u,V.dot(V.sub(l.s,pl.p),pl.u)));return V.dist(q,l.p)>0.5?[q,l.p]:[q]});
 // en kant som går baklengs (et innhakk smalere enn veggtykkelsen, som veggene fyller) gir ingen ring her, og outerFootprint tar over
 for(let i=0;i<n;i++){const a=H[i][H[i].length-1],b=H[(i+1)%n][0];if(V.dot(V.sub(b,a),L[i].u)<-0.5)return null}
 let r=H.flat();if(sg<0)r=r.reverse();return r}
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
// Ytterkanten av et bygg uten polygon-clipping: bitene som ligger på en ring (wallGraph), følges rundt utenfra, mot klokka med skarpeste sving
// til høyre, fra det nederste knutepunktet. Hver kant er veggens egen senterlinje flyttet ut halv veggtykkelse, og kantene skjæres med hverandre
// som i loopFootprint. Tåler T (skillevegger, tilbygg), krysninger (laftehoder, svalgang), vegger forbi hjørnet, skrå hjørner og vegger som
// overlapper. Et tun inne i bygget kommer med. Er veggene flere bygg som ikke henger sammen, gis det største (som med polygon-clipping).
function outerFootprint(ws){const G=wallGraph(ws),EPS=1e-3;
 // en vegg tegnet to ganger gir like kanter mellom de samme knutepunktene. Begge er med, og den som ligger ytterst, følges (pick).
 const E=G.E.filter((e,m)=>!G.br.has(m));
 if(E.length<3)return null;
 const P=new Map();G.J.forEach((q,m)=>{const r=G.f(m),w=ws[q.i],p=V.add(w.a,V.mul(wdir(w),q.t)),s=P.get(r)||{x:0,y:0,n:0};s.x+=p.x;s.y+=p.y;s.n++;P.set(r,s)});
 const pos=r=>{const s=P.get(r);return{x:s.x/s.n,y:s.y/s.n}},adj=new Map(),nb=x=>adj.get(x)||(adj.set(x,[]),adj.get(x)),ang=d=>Math.atan2(d.y,d.x);
 E.forEach((e,m)=>{const d=wdir(ws[e.i]);nb(e.a).push({to:e.b,m,d,i:e.i});nb(e.b).push({to:e.a,m,d:V.mul(d,-1),i:e.i})});
 // veggene som har en bit på ringen i hvert knutepunkt
 const nodeW=new Map();E.forEach(e=>{for(const r of[e.a,e.b]){if(!nodeW.has(r))nodeW.set(r,new Set());nodeW.get(r).add(e.i)}});
 const ht=w=>(T(w).t||0)/2,face=(w,d)=>V.add(w.a,V.mul(V.perp(d),-ht(w))),
  // høyre flate (utsiden) av kanten: mindre er lenger ut
  off=x=>V.dot(ws[x.i].a,V.perp(x.d))-ht(ws[x.i]),
  // kanten med minst nøkkel, og ved lik nøkkel den som ligger lengst ut (to vegger fra samme knutepunkt i samme retning, eller en vegg tegnet to ganger)
  pick=(xs,key)=>{let best=null,bk=0;for(const x of xs){const k=key(x);if(!best||k<bk-EPS||k<=bk+EPS&&off(x)<off(best)-0.5){best=x;bk=k}}return best},
  // svingen fra kanten man kom på, skarpest til høyre er minst. Tilbake langs en parallell vegg er skarpest når den ligger til høyre, ellers verst.
  turn=(cur,x)=>{let b=ang(x.d)-ang(V.mul(cur.d,-1));while(b<=0)b+=2*Math.PI;while(b>2*Math.PI)b-=2*Math.PI;
   return b<EPS||b>2*Math.PI-EPS?(V.dot(V.sub(ws[x.i].a,ws[cur.i].a),V.perp(cur.d))<-0.5?0:2*Math.PI):b},
  a0=x=>{let a=ang(x.d);if(a<-0.01)a+=2*Math.PI;return a},
  // aldri rett tilbake til knutepunktet man kom fra (langs en vegg tegnet to ganger), så lenge det finnes andre veier
  trace=s=>{const first=pick(adj.get(s),a0),seq=[];let cur=first,from=s;
   for(let k=0;k<=2*E.length+2;k++){seq.push({i:cur.i,d:cur.d,p:pos(from),r:from});const v=cur.to,c0=adj.get(v).filter(x=>x.m!==cur.m),c=c0.filter(x=>x.to!==from),
    best=pick(c.length?c:c0.length?c0:adj.get(v),x=>turn(cur,x));
    if(v===s&&best.m===first.m&&best.to===first.to)return seq;from=v;cur=best}
   return null},
  // punktet på vegg i i knutepunktet r som ligger lengst fram (mx) eller lengst bak langs u
  ext=(i,r,u,mx)=>{let best=null,bv=0;G.J.forEach((q,m)=>{if(q.i!==i||G.f(m)!==r)return;const p=V.add(ws[i].a,V.mul(wdir(ws[i]),q.t)),v=V.dot(p,u);if(!best||(mx?v>bv:v<bv)){best=p;bv=v}});return best},
  // rekker flaten til vegg i (høyre side for retning d) fra p1 til p2? Veggens omriss (wallPoly, som polygon-clipping bruker) må ha hjørner på
  // flaten som spenner over begge punktene. En vegg som er gjæret i hjørnet, rekker ut til ytterkanten, en vegg kuttet mot andre (T) gjør det ikke.
  reach=(i,d,p1,p2)=>{const w=ws[i],sp=face(w,d),n=V.perp(d),s=wallPoly(w).filter(p=>Math.abs(V.dot(V.sub(p,sp),n))<1).map(p=>V.dot(p,d));if(!s.length)return false;
   const lo=Math.min(...s)-1,hi=Math.max(...s)+1;return[p1,p2].every(p=>{const v=V.dot(p,d);return v>=lo&&v<=hi})},
  // korte vegger i knutepunktet (inNode) som går fra veggen før til veggen etter (skrått hjørne, sprang, Z, utspring): kanten følger yttersiden
  // av dem. Den første starter på veggen før, og hver neste der den forrige slutter (nærmest først), til det ikke er flere. Ugyldig når den siste
  // ikke møter veggen etter, når en kant går baklengs (et innhakk smalere enn veggtykkelsen, som veggene fyller), eller når nesten parallelle
  // kanter skjæres langt unna.
  chain=(pl,l)=>{const S=G.inNode.get(l.r);if(!S||!S.length)return null;const Pw=ws[pl.i],Nw=ws[l.i],used=new Set(),F=[];let cw=Pw,q=null;
   for(;;){let nx=null,bs=Infinity;
    for(const i of S){if(used.has(i))continue;const w=ws[i];
     // en vegg tegnet to ganger følges én gang
     if([...used].some(j=>{const v=ws[j];return V.dist(v.a,w.a)<1&&V.dist(v.b,w.b)<1||V.dist(v.a,w.b)<1&&V.dist(v.b,w.a)<1}))continue;for(const[s,e]of[[w.a,w.b],[w.b,w.a]]){
     const sc=q?(V.dist(s,q)<=Math.max(ht(w),ht(cw))+0.5?V.dist(s,q):meetsWall(s,cw)?1e4+segDist(s,cw.a,cw.b).d:Infinity):meetsWall(s,Pw)?segDist(s,Pw.a,Pw.b).d:Infinity;
     if(sc<bs){bs=sc;nx={i,s,e}}}}
    if(!nx)break;used.add(nx.i);const w=ws[nx.i],d=V.norm(V.sub(nx.e,nx.s));F.push({p:face(w,d),u:d,h:ht(w),s:nx.s});cw=w;q=nx.e}
   if(!q||!meetsWall(q,Nw))return null;
   const Ls=[pl,...F,l],J=[...F.map(f=>f.s),q],vs=[];
   for(let k=1;k<Ls.length;k++){const A=Ls[k-1],B=Ls[k],cr=Math.abs(A.u.x*B.u.y-A.u.y*B.u.x),x=cr>1e-6?inter(A.p,A.u,B.p,B.u):null;
    if(!x||cr<0.2&&V.dist(x,J[k-1])>4*Math.max(A.h,B.h)+1)return null;vs.push(x)}
   for(let k=1;k<vs.length;k++)if(V.dot(V.sub(vs[k],vs[k-1]),F[k-1].u)<-0.5)return null;
   return vs},
  ring=seq=>{if(!seq)return null;
   // biter av samme vegg etter hverandre er én kant
   const runs=[];for(const q of seq)if(!runs.length||runs[runs.length-1].i!==q.i)runs.push(q);if(runs.length>1&&runs[runs.length-1].i===runs[0].i){const q=runs.pop();runs[0]={...runs[0],p:q.p,r:q.r}}
   if(runs.length<3)return null;
   const L=runs.map(q=>{const w=ws[q.i];return{p:face(w,q.d),u:q.d,n:q.p,r:q.r,h:ht(w),i:q.i}}),n=L.length,pr=(l,p)=>V.add(l.p,V.mul(l.u,V.dot(V.sub(p,l.p),l.u)));
   let r=[];for(let k=0;k<n;k++){const pl=L[(k+n-1)%n],l=L[k],cr=Math.abs(pl.u.x*l.u.y-pl.u.y*l.u.x),xi=cr>1e-6?inter(pl.p,pl.u,l.p,l.u):null,
     // nesten parallelle linjer (en knekk på opptil 11 grader) skjæres bare når skjæringen ligger der veggene gjæres (wallPoly)
     x=xi&&(cr>=0.2||V.dist(xi,l.n)<=4*Math.max(pl.h,l.h)+1)?xi:null;
    // begge veggene rekker ut til skjæringen (gjæret eller krysser i hjørnet): et vanlig hjørne, også med en kort vegg på skrå inne i hjørnet,
    // men ikke når kjeden av korte vegger går utenfor hjørnet (en kasse i et inner- eller ytterhjørne)
    const c=chain(pl,l);
    if(x&&reach(pl.i,pl.u,x,x)&&reach(l.i,l.u,x,x)){const cvx=pl.u.x*l.u.y-pl.u.y*l.u.x>0,
      ou=p=>{const a=V.dot(V.sub(p,pl.p),V.perp(pl.u))<-0.5,b=V.dot(V.sub(p,l.p),V.perp(l.u))<-0.5;return cvx?a||b:a&&b};
     if(!(c&&c.some(ou))){r.push(x);continue}}
    if(c){r.push(...c);continue}
    if(x){r.push(x);continue}
    // ellers et trinn ved knutepunktet. Ligger veggene på samme linje (ulik tykkelse), går trinnet der den ytterste veggen slutter.
    // Er de forskjøvet (sprang, tilbygg eller bislag nær et hjørne), går trinnet langs yttersiden av veggen på tvers som ligger lengst ut
    // og rekker ut til ytterkanten.
    const Pw=ws[pl.i],Nw=ws[l.i],col=cr<1e-3&&Math.abs(V.dot(V.sub(Nw.a,Pw.a),V.perp(pl.u)))<1,ut=V.dot(V.sub(l.p,pl.p),V.perp(pl.u))<0;
    const q=col&&(ut?ext(l.i,l.r,l.u,false):ext(pl.i,l.r,pl.u,true))||l.n,a=pr(pl,q),b=pr(l,q);if(V.dist(a,b)<=0.5){r.push(a);continue}
    let best=null;if(!col){const d0=V.norm(V.sub(b,a)),rt=V.mul(V.perp(d0),-1);let bs=-Infinity;
     for(const i of new Set([...(G.inNode.get(l.r)||[]),...(nodeW.get(l.r)||[])])){const w=ws[i];let d=wdir(w);if(Math.abs(d.x*l.u.y-d.y*l.u.x)<=0.5)continue;if(V.dot(d,d0)<0)d=V.mul(d,-1);
      const sp=face(w,d),p1=inter(pl.p,pl.u,sp,d),p2=inter(sp,d,l.p,l.u);if(!p1||!p2||!reach(i,d,p1,p2))continue;const sc=V.dot(sp,rt);if(sc>bs){bs=sc;best=[p1,p2]}}}
    if(best)r.push(...best);else r.push(a,b)}
   r=untangle(r);if(!r)return null;
   const out=[];for(let k=0;k<r.length;k++){const a=r[(k+r.length-1)%r.length],b=r[k],c=r[(k+1)%r.length],cr=(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);if(Math.abs(cr)>1e-3*V.dist(a,b)*V.dist(b,c)+1e-9)out.push(b)}
   return out.length>=3&&sArea(out)>0?out:null};
 // hvert sammenhengende bygg for seg, fra det nederste knutepunktet i det
 const comp=new Map(),low=new Map();
 for(const r0 of adj.keys())if(!comp.has(r0)){comp.set(r0,r0);const st=[r0];while(st.length){const u=st.pop();for(const x of adj.get(u))if(!comp.has(x.to)){comp.set(x.to,r0);st.push(x.to)}}}
 for(const[r,c]of comp){const p=pos(r),s=low.get(c);if(!s||p.y<s.p.y-0.5||Math.abs(p.y-s.p.y)<=0.5&&p.x<s.p.x)low.set(c,{r,p})}
 let best=null,ba=0;for(const{r}of low.values()){const R=ring(trace(r)),a=R?sArea(R):0;if(a>ba){ba=a;best=R}}
 return best}
// Arealet av en ring med fortegn (positivt mot klokka)
function sArea(r){let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=r[j].x*r[i].y-r[i].x*r[j].y;return a/2}
// Løs opp en ring som krysser seg selv (vegger som overlapper, som to tilbygg tett inntil hverandre): ringen deles der to kanter krysser,
// eller der et hjørne ligger på en annen kant (et innhakk smalere enn veggtykkelsen, som veggene fyller), og delen med størst areal mot
// klokka beholdes. Gir null når det ikke går.
function untangle(r){const onE=(p,a,b)=>{const L=V.dist(a,b);if(L<1)return-1;const t=V.dot(V.sub(p,a),V.sub(b,a))/(L*L);if(t<=1e-6||t>=1-1e-6)return-1;
  return V.dist(p,V.add(a,V.mul(V.sub(b,a),t)))<=0.5?t:-1};
 for(let g=0;g<50;g++){const n=r.length;let hit=null;
  for(let i=0;i<n&&!hit;i++)for(let j=i+2;j<n&&!hit;j++){if(i===0&&j===n-1)continue;const x=segCross(r[i],r[i+1],r[j],r[(j+1)%n]);if(x)hit=[i,j,x[0]]}
  for(let i=0;i<n&&!hit;i++)for(let j=i+2;j<n&&!hit;j++){if(i===0&&j===n-1)continue;let t=onE(r[j],r[i],r[i+1]);if(t>=0){hit=[i,j,t];break}
   if(onE(r[i+1],r[j],r[(j+1)%n])>=0)hit=[i,j,1-1e-9]}
  if(!hit)return r;const[i,j,t]=hit,X=V.add(r[i],V.mul(V.sub(r[i+1],r[i]),t)),A=[X,...r.slice(i+1,j+1)],B=[...r.slice(0,i+1),X,...r.slice(j+1)];
  r=sArea(A)>=sArea(B)?A:B;if(r.length<3)return null}
 return null}
// Lukker veggene et bygg? Minst tre vegger ligger på en lukket ring.
function closedWalls(ws){return wallCore(ws).length>=3}
// Byggene i en etasje: ytterveggene som lukker hvert bygg, ett sett per bygg (en levegg mellom to bygg binder dem ikke sammen)
function buildingsOn(lv){return wallGroups(wallCore(M.walls.filter(w=>T(w).ext&&lvlOf(w)===lv&&wlen(w)>1))).filter(g=>g.length>=3)}
// Rydder en ring: tar bort punkter nærmere enn 1 mm det neste, og punkter der ringen snur rett tilbake (en spalte med null bredde, som et
// innhakk akkurat like bredt som veggtykkelsen gir). Gjentas til ingen endring. Under tre punkter gir null.
function cleanRing(r){if(!r)return r;r=r.slice();for(let g=0;g<200;g++){const n=r.length;if(n<3)return null;let k=-1;
  for(let i=0;i<n&&k<0;i++){const a=r[(i+n-1)%n],b=r[i],c=r[(i+1)%n],u=V.sub(b,a),v=V.sub(c,b),lu=Math.hypot(u.x,u.y),lv=Math.hypot(v.x,v.y);
   if(lv<1||lu>0&&Math.abs(u.x*v.y-u.y*v.x)<=0.5*Math.max(lu,lv)&&V.dot(u,v)<0)k=i}
  if(k<0)return r;r.splice(k,1)}return r}
// Det største av byggene gs: fotavtrykket med størst areal. Bygg uten fotavtrykk regnes bare når ingen har det, og da de som lukker (closedWalls)
// først, med boksen rundt veggene som areal. Null når gs er tom.
function largestBuilding(gs){const c=gs.map(g=>({g,fp:footprint(g)})),cl=c.filter(x=>closedWalls(x.g)),pool=c.some(x=>x.fp)?c.filter(x=>x.fp):cl.length?cl:c;
 let best=null,ba=-1;for(const{g,fp}of pool){const xs=g.flatMap(w=>[w.a.x,w.b.x]),ys=g.flatMap(w=>[w.a.y,w.b.y]),
  a=fp?ringArea(fp):(Math.max(...xs)-Math.min(...xs))*(Math.max(...ys)-Math.min(...ys));if(a>ba){ba=a;best=g}}
 return best}
// addFound, addSlab og addRoof uten vegg: det største bygget i etasjen lv, eller null. Med flere bygg sier meldingen (cmdNote) at de andre
// byggene får det samme ved klikk på en vegg (eller med wall i API-et). hva = «Ringmur er lagt under».
function pickBuilding(lv,hva){const gs=buildingsOn(lv),best=largestBuilding(gs);if(!best)return null;
 if(gs.length>1)cmdNote=`${hva} det største av ${gs.length} bygg. Klikk på en vegg i et annet bygg for å legge det samme der.`;
 return best}
// Fotavtrykket (ytterkanten) av veggene: én enkel ring (loopFootprint), ellers ytterkanten av vegggrafen (outerFootprint), og til sist
// polygon-clipping (union av veggene) når grafen ikke gir en ring.
function footprint(ws){ws=ws.filter(w=>wlen(w)>1);const lp=cleanRing(loopFootprint(ws)||outerFootprint(ws));if(lp)return lp;if(!window.polygonClipping||!ws.length)return null;
 const q=v=>Math.round(v*100)/100,polys=ws.map(w=>{const P=wallPoly(w).map(p=>[q(p.x),q(p.y)]);return[[...P,P[0]]]});
 let U;try{U=polygonClipping.union(...polys)}catch(e){return null}if(!U.length)return null;
 let best=null,ba=0;for(const p of U){const r=p[0].slice(0,-1).map(([x,y])=>({x,y})),a=ringArea(r);if(a>ba){ba=a;best=r}}
 let r=best;const sa=(()=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=(r[j].x-r[i].x)*(r[j].y+r[i].y);return s})();if(sa<0)r=r.slice().reverse();
 const out=[];for(let i=0;i<r.length;i++){const a=r[(i+r.length-1)%r.length],b=r[i],c=r[(i+1)%r.length],cr=(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);if(Math.abs(cr)>1e-3*V.dist(a,b)*V.dist(b,c)+1e-9)out.push(b)}
 return out.length>=3?out:null}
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
