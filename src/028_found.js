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
function loopFootprint(ws){if(ws.length<3)return null;const used=new Set([ws[0].id]),seq=[{w:ws[0],d:wdir(ws[0]),s:ws[0].a,e:ws[0].b}];let cur=ws[0].b;
 while(V.dist(cur,seq[0].s)>1){const nx=ws.find(w=>!used.has(w.id)&&(V.dist(w.a,cur)<1||V.dist(w.b,cur)<1));if(!nx)return null;used.add(nx.id);
  const fw=V.dist(nx.a,cur)<1,s=fw?nx.a:nx.b,e=fw?nx.b:nx.a;seq.push({w:nx,d:V.norm(V.sub(e,s)),s,e});cur=e;if(seq.length>ws.length)return null}
 if(used.size!==ws.length)return null;let A=0;for(const q of seq)A+=q.s.x*q.e.y-q.e.x*q.s.y;const sg=A>0?1:-1;
 // ute er til høyre når ringen går mot klokka
 const L=seq.map(q=>({p:V.add(q.s,V.mul(V.perp(q.d),-sg*T(q.w).t/2)),u:q.d})),n=L.length;
 let r=L.map((l,i)=>{const pl=L[(i+n-1)%n];return inter(pl.p,pl.u,l.p,l.u)||l.p});if(sg<0)r=r.reverse();return r}
function footprint(ws){const lp=loopFootprint(ws.filter(w=>wlen(w)>1));if(lp)return lp;if(!window.polygonClipping||!ws.length)return null;
 const q=v=>Math.round(v*100)/100,polys=ws.filter(w=>wlen(w)>1).map(w=>{const P=wallPoly(w).map(p=>[q(p.x),q(p.y)]);return[[...P,P[0]]]});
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
function foundTop(f){if(f.top!==''&&f.top!=null&&isFinite(+f.top))return+f.top;const ws=isFree(f)?M.walls:fwalls(f);return ws.length?Math.min(...ws.map(w=>w.base||0)):0}
function foundBot(f){return f.kind==='slab'?foundTop(f)-(+f.thick):M.site.ground-(+f.depth)}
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
function foundWallsFor(w,kind){if(kind==='stripe')return[w];const ws=connected(w).filter(x=>T(x).ext);return ws.length?ws:connected(w)}
