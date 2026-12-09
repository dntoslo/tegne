/* ================= Kledning og tekking: mønster på fasadene =================
 Kledningen ligger på veggtypen (type.clad, type.cladW = bordbredde/stokkhøyde) og kan overstyres per vegg (w.clad).
 Mønsteret lages som streker på yttersiden av veggene og oppå takflatene i 3D (mm), og går gjennom samme
 beregning av synlige linjer som fasadene. mode: 'full' eller 'corner' (bare 700 mm inn fra hvert hjørne/gavl).
 Bare deklarasjoner her: filen lastes før 02_core.js. */
const CLAD={ingen:{name:'Ingen'},liggende:{name:'Liggende kledning',w:150},staaende:{name:'Stående dobbelfals',w:200},
 tommermann:{name:'Tømmermannskledning',w:200},laft:{name:'Laft',w:200},plater:{name:'Plater',w:1200},puss:{name:'Pusset mur'}};
const CLAD_TYPE_DEF={yv:'liggende',lv:'laft',iv:'ingen',gm:'puss',lg:'staaende'};
const cladOf=w=>w.clad||T(w).clad||'ingen';
const cladW=w=>+(T(w).cladW||CLAD[cladOf(w)]?.w||150);
// Skjæring mellom en rett strek (x = c eller z = c) og ringer (even-odd): gir intervallene som ligger inne i flaten
function scanRings(rings,c,vert){const xs=[];for(const r of rings)for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],ka=vert?a[0]:a[1],kb=vert?b[0]:b[1];
  if((ka>c)!==(kb>c)){const t=(c-ka)/(kb-ka);xs.push(vert?a[1]+(b[1]-a[1])*t:a[0]+(b[0]-a[0])*t)}}
 xs.sort((a,b)=>a-b);const out=[];for(let i=0;i+1<xs.length;i+=2)if(xs[i+1]-xs[i]>1)out.push([xs[i],xs[i+1]]);return out}
// Begrens intervaller til et område [lo,hi] (for 'corner')
const clipIv=(iv,lo,hi)=>iv.map(([a,b])=>[Math.max(a,lo),Math.min(b,hi)]).filter(([a,b])=>b-a>1);
// Kledningsstreker på yttersiden av en vegg: [[x,y,z],[x,y,z]]
function wallPatternSegs(w,mode){const c=cladOf(w);if(!mode||mode==='off'||c==='ingen'||c==='puss'||!CLAD[c])return[];const pr=wallProfile(w);if(!pr)return[];
 const{t,d,n,parts,holes,rmF,rmB,B}=pr,os=outSign(w),rm=os>0?rmF:rmB,off=os*(t/2+1),W=Math.max(30,cladW(w));
 // flere biter når en åpning uten dør går i full høyde (wallProfile)
 const outs=parts.map(p=>p.P.map(([s,z])=>[rm(s),z])),outer=outs.flat(),rings=[...outs,...holes.map(h=>[[h[0],h[2]],[h[1],h[2]],[h[1],h[3]],[h[0],h[3]]])];
 const s0=Math.min(...outer.map(p=>p[0])),s1=Math.max(...outer.map(p=>p[0])),z1=Math.max(...outer.map(p=>p[1])),cw=700;
 const P=(s,z)=>{const q=V.add(V.add(w.a,V.mul(d,s)),V.mul(n,off));return[q.x,q.y,z]},segs=[];
 const hz=z=>{let iv=scanRings(rings,z,false);if(mode==='corner')iv=[...clipIv(iv,s0,s0+cw),...clipIv(iv,s1-cw,s1)];for(const[a,b]of iv)segs.push([P(a,z),P(b,z)])};
 const vt=s=>{if(mode==='corner'&&s>s0+cw&&s<s1-cw)return;for(const[a,b]of scanRings(rings,s,true))segs.push([P(s,a),P(s,b)])};
 if(c==='liggende'||c==='laft')for(let z=B+W;z<z1-1;z+=W)hz(z);
 if(c==='staaende')for(let s=s0+W;s<s1-1;s+=W)vt(s);
 if(c==='tommermann')for(let s=s0+W;s<s1-1;s+=W){vt(s);if(s+W*0.3<s1-1)vt(s+W*0.3)}
 if(c==='plater'){for(let s=s0+W;s<s1-1;s+=W)vt(s);for(let z=B+2400;z<z1-1;z+=2400)hz(z)}
 return segs}
// Øverste flater på taket: kantene i tverrsnittet som ligger på oversiden
function roofTopEdges(r,S){return r.kind==='gable'?[[S.sec[5],S.sec[4]],[S.sec[4],S.sec[3]]]:[[S.sec[3],S.sec[2]]]}
// Tekkingsstreker oppå taket
function roofPatternSegs(r,mode){if(!mode||mode==='off')return[];const F=roofFrame(r),S=roofSection(r,F),u0=-F.g1,u1=F.L+F.g2,segs=[],cw=900;
 const inU=u=>mode!=='corner'||u<u0+cw||u>u1-cw;
 // skårne tak (fløyer og valm): stripene regnes fra raftet på begge sider, så de møtes i samme høyde ved grater og sømmer
 const cg=roofCutOf(r),byN=[];let ei=0;
 for(const E2 of roofTopEdges(r,S)){const[A,B]=cg&&ei===1?[E2[1],E2[0]]:E2,n0=segs.length,L=Math.hypot(B[0]-A[0],B[1]-A[1]);ei++;if(L<1)continue;
  const P=(u,dd)=>{const v=A[0]+(B[0]-A[0])*dd/L,z=A[1]+(B[1]-A[1])*dd/L+1,p=P2(F,u,v);return[p.x,p.y,z]};
  const along=(dd,ua=u0,ub=u1)=>{if(mode==='corner'){if(ua<u0+cw)segs.push([P(ua,dd),P(Math.min(ub,u0+cw),dd)]);if(ub>u1-cw)segs.push([P(Math.max(ua,u1-cw),dd),P(ub,dd)])}else segs.push([P(ua,dd),P(ub,dd)])};
  const fall=(u,da=0,db=L)=>{if(inU(u))segs.push([P(u,da),P(u,db)])};
  if(r.mat==='stal')for(let u=u0+300;u<u1-1;u+=300)fall(u);
  if(r.mat==='papp')for(let dd=900;dd<L-1;dd+=900)along(dd);
  if(r.mat==='stein'){for(let dd=350;dd<L-1;dd+=350)along(dd);for(let u=u0+300;u<u1-1;u+=300)fall(u)}
  if(r.mat==='skifer'){let k=0;for(let dd=0;dd<L-1;dd+=250,k++){if(dd>0)along(dd);for(let u=u0+(k%2?150:300);u<u1-1;u+=300)fall(u,dd,Math.min(L,dd+250))}}
  if(r.mat==='torv'){let k=0;for(let dd=200;dd<L-1;dd+=400,k++)for(let u=u0+(k%2?200:400);u<u1-1;u+=400)fall(u,dd,Math.min(L,dd+90))}
  byN.push({n:ei,segs:segs.slice(n0)})}
 // fløy skåret mot andre fløyer: strekene klippes mot det som er igjen av flatene
 if(!cg)return segs;if(!(F.va||F.vb))return clipSegsPlan(segs,cg.faces.map(f=>f.rings));
 // valm: hver takflate klippes mot sine egne områder, og valmflatene får eget mønster (langs raftet og fallet i enden)
 if(F.va)byN.push({n:3,segs:valmPattern(r,F,3,mode)});if(F.vb)byN.push({n:4,segs:valmPattern(r,F,4,mode)});
 return byN.flatMap(({n,segs})=>clipSegsPlan(segs,cg.faces.filter(f=>f.plane===n).map(f=>f.rings)))}
// Tekkingsstreker på en valmflate (n = 3 ved u = 0, 4 ved u = L): x langs raftet i enden (v), dd langs takflaten fra raftet
function valmPattern(r,F,n,mode){const a=(+r.pitch)*D2R,ca=Math.cos(a),t=Math.tan(a),th=(+r.thick)/ca,L=(F.W/2+F.eo)/ca,x0=-F.eo,x1=F.W+F.eo,cw=900,segs=[];
 const P=(x,dd)=>{const b=dd*ca,p=n===3?P2(F,-F.eo+b,x):P2(F,F.L+F.eo-b,x);return[p.x,p.y,F.H+th+t*(b-F.eo)+1]};
 const inX=x=>mode!=='corner'||x<x0+cw||x>x1-cw;
 const along=dd=>{if(mode==='corner'){segs.push([P(x0,dd),P(Math.min(x1,x0+cw),dd)]);segs.push([P(Math.max(x0,x1-cw),dd),P(x1,dd)])}else segs.push([P(x0,dd),P(x1,dd)])};
 const fall=(x,da=0,db=L)=>{if(inX(x))segs.push([P(x,da),P(x,db)])};
 if(r.mat==='stal')for(let x=x0+300;x<x1-1;x+=300)fall(x);
 if(r.mat==='papp')for(let dd=900;dd<L-1;dd+=900)along(dd);
 if(r.mat==='stein'){for(let dd=350;dd<L-1;dd+=350)along(dd);for(let x=x0+300;x<x1-1;x+=300)fall(x)}
 if(r.mat==='skifer'){let k=0;for(let dd=0;dd<L-1;dd+=250,k++){if(dd>0)along(dd);for(let x=x0+(k%2?150:300);x<x1-1;x+=300)fall(x,dd,Math.min(L,dd+250))}}
 if(r.mat==='torv'){let k=0;for(let dd=200;dd<L-1;dd+=400,k++)for(let x=x0+(k%2?200:400);x<x1-1;x+=400)fall(x,dd,Math.min(L,dd+90))}
 return segs}
// Klipp streker [[x,y,z],[x,y,z]] mot områder i plan (ringer med hull): delene som ligger inne i et område
function clipSegsPlan(segs,areas){const out=[];for(const[a,b]of segs){const ts=[0,1],dx=b[0]-a[0],dy=b[1]-a[1];
  for(const rs of areas)for(const r of rs)for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length],sx=q.x-p.x,sy=q.y-p.y,den=dx*sy-dy*sx;if(Math.abs(den)<1e-12)continue;
   const t=((p.x-a[0])*sy-(p.y-a[1])*sx)/den,u=((p.x-a[0])*dy-(p.y-a[1])*dx)/den;if(t>0&&t<1&&u>=0&&u<=1)ts.push(t)}
  ts.sort((x,y)=>x-y);const P=t=>[a[0]+dx*t,a[1]+dy*t,a[2]+(b[2]-a[2])*t];
  for(let i=0;i+1<ts.length;i++){if(ts[i+1]-ts[i]<1e-6)continue;const m=P((ts[i]+ts[i+1])/2),pm={x:m[0],y:m[1]};
   if(areas.some(rs=>inPoly(pm,rs[0])&&!rs.slice(1).some(h=>inPoly(pm,h))))out.push([P(ts[i]),P(ts[i+1])])}}
 return out}
const patternMode=()=>M.sheet&&M.sheet.pattern||'full';
