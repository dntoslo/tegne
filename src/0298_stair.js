/* ================= Trapper og utsparinger i dekker (8. desember 2026) =================
 Etter docs/plan-trapper-utsparinger.md med JLos svar i avsnitt 14 (fase 1: utsparing, fase 2: rett trapp).
 Utsparing (M.slabOpenings, k 'sopen'): hull i dekkene i sin etasje (lvl, gulvdekket i etasjen). shape rect (x, y = senter, w langs ang,
 d på tvers), poly (pts), eller koblet: stair (hullet trappen lager, stairGeom) eller post (rundt en pipe eller stolpe, clear mm klaring).
 slabSolids (0295) trekker hullene fra dekket: med polygon-clipping som differanse (også hull over kanten og hull som overlapper),
 uten bare hull som ligger helt inne i omrisset (nettleserpanelet i Claude-appen).
 Trapp (M.stairs, k 'stair'): starter i lvl og kommer opp i to (etasjen rett over). x, y = midt på første opptrinn, ang = retningen opp (grader).
 n og going er auto eller tall. Resten regnes ut hver gang (stairGeom), så trappen og hullet følger etasjehøyden og dekket over.
 Regelprofilen (rule) er prosjektets (M.site.stairRule, standard generell) når trappen ikke har egen.
 Typer (kind, punkt 6 andre del, 8. desember 2026): straight (rett), L (repos og 90° sving), U (repos og 180°), bratt og stige (åpne, til hems,
 regelprofil unntatt når trappen ikke har egen), ute (fra terrenget opp til en plattform i samme etasje, x, y = midt på plattformens kant
 mot veggen). Løpene (F), reposet (lnd) og plattformen (plat) regnes ut i stairGeom, og stairParts gir delene til 3D, snitt og IFC.
 Bare deklarasjoner her (lastes før 02_core.js). */
const SOPEN_PURPOSE={trapp:'Trappeåpning',pipe:'Pipegjennomføring',luke:'Loftsluke',annet:'Utsparing'};
const SOPEN_DEF={shape:'rect',w:600,d:600,ang:0,clear:50,purpose:'annet',slab:''};
const STAIR_KINDS={straight:'Rett trapp',L:'Trapp med repos, 90°',U:'Trapp med repos, 180°',bratt:'Bratt trapp til hems',stige:'Stige til hems',ute:'Utvendig trapp med plattform'};
// Per type: standard bredde (w) og ønsket opptrinn (rt). bratt og stige: stigningsvinkel for auto inntrinn (deg), åpne med vanger
// (sv = vangens høyde vinkelrett på løpet, ts = tykkelse) og trinn (tt = tykkelse), og regelprofilen unntatt. ute: plattform øverst.
const STAIR_KIND={straight:{w:900,rt:180},L:{w:900,rt:180},U:{w:900,rt:180},
 bratt:{w:700,rt:200,deg:60,open:1,sv:200,ts:48,tt:40,rule:'unntatt'},stige:{w:500,rt:250,deg:75,open:1,sv:90,ts:40,tt:35,rule:'unntatt'},ute:{w:900,rt:180}};
// side: svingretningen for L og U sett oppover (L = til venstre, mot klokka). n1: opptrinn før reposet (auto = halvparten). land: dybden på
// reposet eller plattformen i gangretningen (auto = bredden, plattform 1200). gap: trappeøyet mellom løpene i U. lw: bredden på plattformen (auto = minst 1500), eller
// på reposet i L på tvers av første løp (auto = bredden, det som er bredere ligger på siden andre løp går til).
const STAIR_DEF={kind:'straight',w:900,n:'auto',rt:180,going:'auto',nose:0,waist:200,rail:'both',rule:'',hole:1,clear:20,z0:0,z1:0,label:'',side:'L',n1:'auto',land:'auto',gap:100,lw:'auto'};
const STAIR_SIDE={L:'Til venstre (mot klokka)',R:'Til høyre (med klokka)'};
const stairTurns=st=>st.kind==='L'||st.kind==='U';
const STAIR_RAIL={both:'Begge sider',L:'Bare venstre side',R:'Bare høyre side',none:'Ingen'};
// TEK17 § 12-14 som data (kilde og dato), så tallene kan rettes uten å endre koden. kontrollert: false til JLo har sjekket dem mot gjeldende versjon.
const STAIR_TEK={src:'TEK17 § 12-14, DiBKs utskrift med veiledning datert 30.09.2021 (versjonen fra 01.10.2020)',kontrollert:false,going:250,rg0:600,rg1:640,rise:3300};
const STAIR_RULES={
 boenhet:{name:'Internt i en boenhet',w:800,hr:2000,ledd:'(1) h'},
 generell:{name:'Generell, rette løp',w:900,hr:2100,ledd:'(1) h'},
 flere:{name:'Hovedtrapp for flere boenheter',w:1100,hr:2100,land:1500,ledd:'(2) a og d'},
 uu:{name:'Universell utforming',w:1200,hr:2100,ledd:'(3)',note:'Hovedtrapp med krav om universell utforming: håndløper 0,3 m forbi øverste og nederste trinn, farefelt og oppmerksomhetsfelt (ikke kontrollert av programmet)'},
 unntatt:{name:'Unntatt: stige, loftstrapp, bare drift',info:1,hr:2000,ledd:'(5) b'}};
// Plansnittet i planen: 1,2 m over gulvet (JLo). Trinn over snittet stiples, med skrå bruddlinje.
const PLAN_CUT=1200;
const STAIR=id=>M.stairs.find(s=>s.id===id),SOP=id=>M.slabOpenings.find(o=>o.id===id);
const isAuto=v=>v==null||v===''||v==='auto';
const round5=v=>Math.round(v/5)*5;
// Regelprofilen: trappens egen, ellers typens (unntatt for bratt trapp og stige), ellers prosjektets
const stairRule=st=>{const own=!!(st.rule&&STAIR_RULES[st.rule]),kd=(STAIR_KIND[st.kind]||{}).rule,k=own?st.rule:kd||(STAIR_RULES[M.site.stairRule]?M.site.stairRule:'generell');return{key:k,own,...STAIR_RULES[k]}};
const rectRing=(x,y,w,d,ang)=>{const a=(+ang||0)*D2R,u={x:Math.cos(a),y:Math.sin(a)},v=V.perp(u),c={x:+x,y:+y};return[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>V.add(c,V.add(V.mul(u,i*w/2),V.mul(v,j*d/2))))};
// Etasjen rett over (eller null)
const lvlAbove=id=>{const i=M.levels.findIndex(l=>l.id===id);return i>=0&&M.levels[i+1]?M.levels[i+1].id:null};

/* ---------- Utsparing ---------- */
// Ringen i plan (mot klokka), eller null når den ikke har noe omriss (en trapp uten dekke over, en pipe som er borte)
function openingRing(op){
 if(op.stair){const st=STAIR(op.stair);if(!st)return null;const g=stairGeom(st);return g.hole?g.hole.ring:null}
 if(op.post){const p=M.posts.find(q=>q.id===op.post);if(!p||!postThrough(p,lvlOf(op)))return null;return postRing(op,p)}
 if(op.shape==='poly')return op.pts&&op.pts.length>=3?ccw(op.pts):null;
 return +op.w>0&&+op.d>0?rectRing(op.x,op.y,+op.w,+op.d,op.ang):null}
// Går pipa (eller stolpen) p opp gjennom gulvet i etasjen lv? (Gjøres pipa kortere, blir hullet tomt til den går gjennom igjen.)
function postThrough(p,lv){const l=M.levels.find(x=>x.id===lv);if(!l)return false;const z0=lvlZ(p)+(+p.z0||0),z1=lvlZ(p)+(+p.z1||0);return l.z>z0+1&&l.z<z1-1}
// Omrisset rundt pipa med klaringen (uten kontrollen over)
function postRing(op,p){const c=Math.max(0,+op.clear||0),pipe=p.kind==='pipe',round=pipe?!p.sq:!!p.round,a=+p.w||0,b=pipe?+p.dia:round?+p.w:+p.d;
  if(round){const r=(pipe?+p.dia:a)/2+c,N=24;return Array.from({length:N},(_,i)=>({x:p.x+Math.cos(2*Math.PI*i/N)*r,y:p.y+Math.sin(2*Math.PI*i/N)*r}))}
  return rectRing(p.x,p.y,(pipe?+p.dia:a)+2*c,b+2*c,p.ang)}
// Ligger ringen r helt inne i omrisset o (ikke inntil kanten)?
function ringInside(r,o){if(!r.every(p=>inPoly(p,o)&&o.every((q,k)=>segDist(p,q,o[(k+1)%o.length]).d>1)))return false;
 for(let i=0;i<r.length;i++)for(let j=0;j<o.length;j++)if(segCross(r[i],r[(i+1)%r.length],o[j],o[(j+1)%o.length]))return false;return true}
// Utsparingene som treffer dekket s (omriss o): inne (helt inne i omrisset) og over kanten (part)
function slabHoleInfo(s,o){const out={inne:[],part:[]};if(!o||!M.slabOpenings||!M.slabOpenings.length)return out;
 for(const op of M.slabOpenings){if(lvlOf(op)!==lvlOf(s)||!opOnSlab(op,s))continue;const r=openingRing(op);if(!r||r.length<3||ringArea(r)<1)continue;
  if(ringInside(r,o))out.inne.push({id:op.id,r:ccw(r)});else if(polysOverlap(o,r))out.part.push({id:op.id,r:ccw(r)})}
 return out}
// Dekket med hullene: [{outer, holes}] i plan. Med polygon-clipping trekkes alle hullene fra (også over kanten og når de overlapper).
function slabCut(s,o){const h=slabHoleInfo(s,o);if(!h.inne.length&&!h.part.length)return[{outer:o,holes:[]}];
 if(window.polygonClipping){try{const q=v=>Math.round(v*100)/100,P=r=>{const a=r.map(p=>[q(p.x),q(p.y)]);return[[...a,a[0]]]};
  const D=polygonClipping.difference(P(o),...[...h.inne,...h.part].map(x=>P(x.r))),out=[];
  for(const poly of D){const R=poly.map(r=>r.slice(0,-1).map(([x,y])=>({x,y})));if(!R[0]||R[0].length<3||ringArea(R[0])<1)continue;out.push({outer:ccw(R[0]),holes:R.slice(1).filter(r=>r.length>=3).map(r=>ccw(r).reverse())})}
  return out}catch(e){}}
 // uten polygon-clipping: bare hull helt inne i omrisset, og ikke hull som overlapper et annet (panelet sier fra)
 const ok=[];for(const x of h.inne)if(!ok.some(y=>polysOverlap(x.r,y.r)))ok.push(x);
 return[{outer:o,holes:ok.map(x=>x.r.slice().reverse())}]}
// Utsparingen kan gjelde dekket s: den er ikke bundet til et dekke, eller dekket den er bundet til, er s eller finnes ikke lenger (slettet)
const opOnSlab=(op,s)=>!op.slab||op.slab===s.id||!M.slabs.some(x=>x.id===op.slab&&lvlOf(x)===lvlOf(op));
// Hvilke dekker utsparingen treffer, og om den går utenfor dekket uten polygon-clipping (melding i panelet)
function openingSlabs(op){const r=openingRing(op),out={slabs:[],warn:''};if(!r)return out;
 for(const s of M.slabs){if(lvlOf(s)!==lvlOf(op)||!opOnSlab(op,s))continue;const o=slabOutline(s);if(!o)continue;
  if(ringInside(r,o)){out.slabs.push(s.id);if(!window.polygonClipping&&M.slabOpenings.some(x=>x!==op&&lvlOf(x)===lvlOf(op)&&(()=>{const q=openingRing(x);return q&&polysOverlap(q,r)})()))out.warn='Utsparingen overlapper en annen. Uten nett (polygon-clipping) vises den ikke.'}
  else if(polysOverlap(o,r)){out.slabs.push(s.id);if(!window.polygonClipping)out.warn='Utsparingen går utenfor dekket. Uten nett (polygon-clipping) vises bare hull som ligger helt inne i dekket.'}}
 return out}
// Utsparingen som pipa (eller stolpen) har i etasjen lv
const postHole=(pid,lv)=>M.slabOpenings.find(o=>o.post===pid&&lvlOf(o)===lv);
// Etasjen pipa går opp gjennom gulvet i: etasjen som vises når pipa går gjennom den, ellers den første over pipas etasje
function postHoleLvl(p,cur){const thr=l=>postThrough(p,l.id);
 const c=M.levels.find(l=>l.id===cur);if(c&&thr(c))return c.id;const l=M.levels.find(thr);return l?l.id:null}
// En koblet utsparing (trapp eller pipe) blir fri med samme omriss (rect når det går, ellers poly)
function sopenDetach(op){if(!op.stair&&!op.post)return;
 if(op.stair){const st=STAIR(op.stair),g=st&&stairGeom(st);if(g&&g.hole&&g.hole.poly)Object.assign(op,{shape:'poly',pts:ccw(g.hole.ring).map(rp)});
  else if(g&&g.hole){const h=g.hole,c=g.P((h.s0+h.s1)/2,0);Object.assign(op,{shape:'rect',x:r1(c.x),y:r1(c.y),w:r1(h.s1-h.s0),d:r1(2*h.u),ang:r1(+st.ang||0)})}
  else Object.assign(op,{shape:'rect',x:r1(+st?.x||0),y:r1(+st?.y||0),w:600,d:600,ang:0});if(st)st.hole=0;delete op.stair}
 else{const p=M.posts.find(q=>q.id===op.post),r=p&&postRing(op,p);if(p&&r){const pipe=p.kind==='pipe',round=pipe?!p.sq:!!p.round,c=Math.max(0,+op.clear||0);
   if(round)Object.assign(op,{shape:'poly',pts:r.map(rp)});else Object.assign(op,{shape:'rect',x:r1(p.x),y:r1(p.y),w:r1((pipe?+p.dia:+p.w)+2*c),d:r1((pipe?+p.dia:+p.d)+2*c),ang:r1(+p.ang||0)})}
  delete op.post}}

/* ---------- Trapp ---------- */
const stairDir=st=>{const a=(+st.ang||0)*D2R;return{x:Math.cos(a),y:Math.sin(a)}};
// Foten over gulvet i etasjen trappen starter i: et tall, eller terreng (M.site.ground er høyden over gulvet i 1. etasje)
const stairZ0=(st,A=LVL(st.lvl))=>st.z0==='terreng'?(+M.site.ground||0)-A.z:(+st.z0||0);
// Punkter i (s, u) gjort om til plan med P. Med sving til høyre (sg -1) speiles u. Doble punkter og punkter midt på en rett strek tas bort.
function stairRing(T,P,sg){let r=(sg<0?T.map(([s,u])=>[s,-u]).reverse():T).map(([s,u])=>P(s,u));
 r=r.filter((p,i)=>V.dist(p,r[(i+1)%r.length])>0.5);
 return r.filter((p,i)=>{const a=r[(i+r.length-1)%r.length],b=r[(i+1)%r.length],l=V.dist(a,b);return!(l>0.5&&Math.abs((p.x-a.x)*(b.y-a.y)-(p.y-a.y)*(b.x-a.x))/l<0.5&&V.dot(V.sub(p,a),V.sub(b,p))>0)})}
// Alt som regnes ut: høyde, opptrinn, inntrinn, løpene, reposet eller plattformen, dekket over, hullet, fri høyde og plansnittet.
// Trappens ramme: O = foten (midt på første opptrinn), s langs d (retningen opp i første løp), u på tvers (positiv til venstre når man går opp).
// Hvert løp f har sin egen ramme (f.o, f.d, f.P), antall opptrinn f.n, lengde f.L = (f.n − 1)·G og høyde f.z over foten.
// Trinnforkantlinjen i et løp: z = f.z + R + s·R/G over trappens fot. Trappen går opp til gulvet i etasjen over: overkanten av dekket den
// kommer opp på (top), pluss z1. En utvendig trapp (ute) går fra terrenget (z0) opp til plattformen i samme etasje (z1).
function stairGeom(st){const A=LVL(st.lvl),B=LVL(st.to||st.lvl),K=STAIR_KIND[st.kind]?st.kind:'straight',KD=STAIR_KIND[K],z0=stairZ0(st,A),z1=+st.z1||0,rule=stairRule(st),footZ=A.z+z0;
 const rt=Math.max(100,+st.rt||KD.rt),w=Math.max(100,+st.w||KD.w),hw=w/2,sg=st.side==='R'?-1:1,wst=Math.max(20,+st.waist||200);
 const d=stairDir(st),nn=V.perp(d),A0={x:+st.x||0,y:+st.y||0};
 // inntrinnet: oppgitt, ellers fra stigningsvinkelen (bratt trapp og stige) eller 620 − 2R (minst 250)
 const goingOf=R=>!isAuto(st.going)?Math.max(KD.deg?20:50,+st.going):KD.deg?Math.max(20,round5(R/Math.tan(KD.deg*D2R))):Math.max(STAIR_TEK.going,round5(620-2*R));
 const run=H=>{let n;if(!isAuto(st.n))n=Math.max(2,Math.round(+st.n));else{n=Math.max(2,Math.round(Math.max(H,1)/rt));
   // vanlige trapper: ett opptrinn til når 2R+G ellers blir for stor (600 mm opp til en plattform gir 4 × 150 i stedet for 3 × 200)
   if(!KD.deg&&isAuto(st.going))while(n<60&&2*(H/n)+goingOf(H/n)>STAIR_TEK.rg1+0.01)n++}
  const R=H/n,G=goingOf(R),fl=[];let n1=null,n2=null,land=null,lw=null,gap=0,lnd=null,plat=null,T,O=A0,uo=null;
  if(K==='L'||K==='U'){n1=Math.min(Math.max(2,isAuto(st.n1)?Math.round(n/2):Math.round(+st.n1)),Math.max(2,n-2));n2=Math.max(1,n-n1);
   land=isAuto(st.land)?w:Math.max(1,+st.land);const L1=(n1-1)*G,L2=Math.max(0,(n2-1)*G),E=L1+land;
   fl.push({s:0,u:0,dx:1,dy:0,n:n1,L:L1,z:0});
   // L: andre løp går til siden fra den ytre kanten av reposet. U: andre løp går tilbake ved siden av det første, med trappeøyet gap imellom.
   // L: reposet er lw bredt på tvers av første løp (auto = bredden), og det som er bredere enn løpet, ligger på siden andre løp går til
   // (uo = ytterkanten der andre løp begynner). Snu bytter land og lw, så fotavtrykket blir det samme.
   if(K==='L'){lw=isAuto(st.lw)?w:Math.max(w,+st.lw);uo=lw-hw;fl.push({s:E-hw,u:sg*uo,dx:0,dy:sg,n:n2,L:L2,z:n1*R,hang:1});
    lnd={s0:L1,s1:E,u0:sg>0?-hw:-uo,u1:sg>0?uo:hw};T=[[0,-hw],[E,-hw],[E,uo+L2],[E-w,uo+L2],[E-w,uo],[L1,uo],[L1,hw],[0,hw]]}
   else{gap=Math.max(0,+st.gap||0);const b=L1-L2,u2=3*hw+gap;fl.push({s:L1,u:sg*(w+gap),dx:-1,dy:0,n:n2,L:L2,z:n1*R,hang:1});
    lnd={s0:L1,s1:E,u0:sg>0?-hw:-u2,u1:sg>0?u2:hw};T=[[0,-hw],[E,-hw],[E,u2],[b,u2],[b,hw+gap],[L1,hw+gap],[L1,hw],[0,hw]]}
   Object.assign(lnd,{zt:n1*R,zb:(n1-1)*R-wst})}
  else{const Ls=(n-1)*G;fl.push({s:0,u:0,dx:1,dy:0,n,L:Ls,z:0});T=[[0,-hw],[Ls,-hw],[Ls,hw],[0,hw]];
   // utvendig trapp: plattformen øverst (land dyp, lw bred), og x, y er midt på plattformens kant mot veggen
   if(K==='ute'){land=isAuto(st.land)?1200:Math.max(1,+st.land);lw=isAuto(st.lw)?Math.max(1500,w):Math.max(1,+st.lw);const l2=Math.max(lw,w)/2;
    plat={s0:Ls,s1:Ls+land,u0:-lw/2,u1:lw/2,zt:n*R,zb:0};O=V.sub(A0,V.mul(d,Ls+land));T=[[0,-hw],[Ls,-hw],[Ls,-l2],[Ls+land,-l2],[Ls+land,l2],[Ls,l2],[Ls,hw],[0,hw]]}}
  const P=(s,u)=>V.add(V.add(O,V.mul(d,s)),V.mul(nn,u));
  const F=fl.map(f=>{const fd=V.add(V.mul(d,f.dx),V.mul(nn,f.dy)),fn=V.perp(fd),o=P(f.s,f.u);return{...f,o,d:fd,nn:fn,P:(s,u)=>V.add(V.add(o,V.mul(fd,s)),V.mul(fn,u))}});
  const Ss=T.map(q=>q[0]),Us=T.map(q=>q[1]*sg),mid=P((Math.min(...Ss)+Math.max(...Ss))/2,(Math.min(...Us)+Math.max(...Us))/2);
  return{n,R,G,n1,n2,land,lw,gap,uo,O,P,F,lnd,plat,outline:stairRing(T,P,sg),mid,Ls:F.reduce((a,f)=>a+f.L,0)}};
 // dekkene i etasjen trappen kommer opp i som ligger over trappen
 const over=q=>B.id===A.id?[]:M.slabs.filter(s=>{if(lvlOf(s)!==B.id)return false;let o=null;try{o=slabOutline(s)}catch(e){}return o&&(polysOverlap(o,q.outline)||inPoly(q.mid,o))});
 let H=(B.z+z1)-footZ,q=run(H),S=over(q);const top=S.length?Math.max(...S.map(s=>+s.top||0)):0;
 if(Math.abs(top)>0.01){H+=top;q=run(H);S=over(q)}
 const{n,R,G,F,P,O,outline,Ls}=q;
 // U = undersiden av dekket over, målt fra trappens fot
 let U=Infinity,t=0;const slabs=S.map(s=>s.id);for(const s of S){U=Math.min(U,slabTop(s)-(+s.thick)-footZ);t=Math.max(t,+s.thick)}
 // hullet: fra der fri høyde over trinnforkantlinjen ellers blir for liten, til toppen (dekkekanten trappen henges på). hs = der hullet begynner {f, s}.
 // Med repos: hullet begynner i første løp (og tar med reposet og andre løp) eller i andre løp. U-trappen tar med trappeøyet mellom løpene.
 const hr=rule.hr||2100,c=Math.max(0,+st.clear||0),zn=(f,s)=>f.z+R+s*R/G;let hole=null,sk=F[0].L,hs=null,headroom=null;
 if(isFinite(U)){
  if(F.length===1){const L0=F[0].L;sk=Math.max(0,Math.min(L0,(U-hr-R)*G/R));if(+st.hole!==0&&L0-sk>=1){const wc=w/2+c;hole={s0:sk,s1:L0,u:wc,ring:[P(sk,-wc),P(L0,-wc),P(L0,wc),P(sk,wc)]};hs={f:0,s:sk}}
   // minste fri høyde: rett før hullet (eller over hele løpet uten hull), men aldri mer enn høyden under dekket
   const s0=hole?hole.s0:L0;headroom=s0>0?U-R-s0*R/G:U}
  else{const[f1,f2]=F,hw=w/2,L1=f1.L,L2=f2.L,E=L1+q.land,b=L1-L2,u2=3*hw+q.gap+c,uo=q.uo==null?hw:q.uo,s1=Math.max(0,(U-hr-R)*G/R);let T2,h0;
   if(s1<L1){const a=s1;h0={f:0,s:a};headroom=a>0?U-zn(f1,a):U;
    T2=st.kind==='L'?[[a,-hw-c],[E+c,-hw-c],[E+c,uo+L2],[E-w-c,uo+L2],[E-w-c,uo+c],...(uo>hw+0.5?[[Math.max(a,L1-c),uo+c],[Math.max(a,L1-c),hw+c]]:[]),[a,hw+c]]:[[a,-hw-c],[E+c,-hw-c],[E+c,u2],[b,u2],[b,hw+c],[a,hw+c]]}
   else{const s2=Math.max(0,Math.min(L2,(U-hr-R-f2.z)*G/R));h0={f:1,s:s2};headroom=s2>0?U-zn(f2,s2):U-f2.z;
    T2=st.kind==='L'?[[E-w-c,uo+s2],[E+c,uo+s2],[E+c,uo+L2],[E-w-c,uo+L2]]:[[b,hw+q.gap-c],[L1-s2,hw+q.gap-c],[L1-s2,u2],[b,u2]]}
   if(+st.hole!==0){const ring=stairRing(T2,P,st.side==='R'?-1:1);hole={ring,poly:1,area:Math.abs(ringArea(ring))};hs=h0}else headroom=U-H}}
 // plansnittet (1,2 m over gulvet) i hvert løp: s der trinnforkantlinjen passerer snittet
 for(const f of F)f.sc=Math.max(0,Math.min(f.L,(PLAN_CUT-z0-f.z-R)*G/R));
 return{H,n,R,G,Ls,w,d,nn,O,P,outline,U,t,slabs,hr,sk,hole,hs,headroom,sc:F[0].sc,rg:2*R+G,rule,footZ,z0,kind:K,KD,F,sg,
  n1:q.n1,n2:q.n2,land:q.land,lw:q.lw,gap:q.gap,lnd:q.lnd,plat:q.plat,mid:q.mid,deg:Math.atan2(R,G)/D2R}}
// Sideprofilen av et løp i (s, z): sagtann for trinnene og det øverste opptrinnet mot dekkekanten (eller reposet). Undersiden:
// floor = parallell med trinnene, waist lenger ned, til gulvet. hang = som floor, men ned til waist under foten (andre løp står på reposet).
// solid = loddrett ned til foten (utvendig trapp, massiv).
function flightProf(n,R,G,wst,mode){const Ls=(n-1)*G,P=[[0,mode==='hang'?-wst:0],[0,R]];for(let i=1;i<n-1;i++)P.push([i*G,i*R],[i*G,(i+1)*R]);P.push([Ls,(n-1)*R]);
 if(mode==='solid')P.push([Ls,0]);else if(mode==='hang')P.push([Ls,(n-1)*R-wst]);else{const sw=wst*G/R;if(sw<Ls)P.push([Ls,(n-1)*R-wst],[sw,0]);else P.push([Ls,0])}
 return P}
// Delene av trappen som prismer: profil prof i (s, z) i rammen (o, d, nn), trukket ut over u0 … u1, z = høyden over 0 i modellen.
// kind: flight (løp), landing (repos), platform (plattform), stringer (vange) og tread (trinn i en åpen trapp). Til 3D, snitt, fasader og IFC.
function stairParts(st){const g=stairGeom(st);if(!(g.H>=1))return null;const{F,R,G,w,KD}=g,hw=w/2,wst=Math.max(20,+st.waist||200),parts=[],fr={o:g.O,d:g.d,nn:g.nn};
 const add=(f,prof,u0,u1,z,kind,ex)=>parts.push({prof,u0,u1,o:f.o,d:f.d,nn:f.nn,z:g.footZ+z,kind,...ex});
 if(KD.open){const f=F[0],Ls=f.L,H=g.H,ts=Math.min(KD.ts,w/4),hv=Math.max(R+20,KD.sv*Math.hypot(G,R)/G),sb=(hv-R)*G/R,no=Math.max(0,+st.nose||0);
  // vangene følger trinnforkantlinjen (overkant) og er hv høye loddrett, trinnene ligger mellom dem
  const sp=sb<Ls?[[0,0],[0,R],[Ls,H],[Ls,H-hv],[sb,0]]:[[0,0],[0,R],[Ls,H],[Ls,0]];
  add(f,sp,hw-ts,hw,0,'stringer');add(f,sp,-hw,-hw+ts,0,'stringer');
  for(let i=1;i<f.n;i++)add(f,[[(i-1)*G-no,i*R-KD.tt],[i*G,i*R-KD.tt],[i*G,i*R],[(i-1)*G-no,i*R]],-hw+ts,hw-ts,0,'tread',{i})}
 else{F.forEach((f,i)=>{if(f.n>=2)add(f,flightProf(f.n,R,G,wst,g.kind==='ute'?'solid':f.hang?'hang':'floor'),-hw,hw,f.z,'flight',{fi:i})});
  for(const[b,kind]of[[g.lnd,'landing'],[g.plat,'platform']])if(b)add(fr,[[b.s0,b.zb],[b.s1,b.zb],[b.s1,b.zt],[b.s0,b.zt]],b.u0,b.u1,0,kind)}
 return{parts,g}}
// Kontroll mot TEK17 § 12-14: [{key, ok, level (ok, avvik, info), msg, value, limit, src}]. Profilen unntatt gir bare opplysninger.
function stairChecks(st,g=stairGeom(st)){const r=g.rule,info=!!r.info,C=[],add=(key,ok,msg,value,limit,ledd)=>C.push({key,ok,level:ok==null||info?'info':ok?'ok':'avvik',msg,value,limit,src:'TEK17 § 12-14 '+ledd});
 const turn=g.F.length>1,ute=g.kind==='ute';
 if(r.key==='unntatt')add('unntatt',null,`${STAIR_KINDS[g.kind]}, stigning ${dec(g.deg,0)}°. Unntatt fra kravene bare når trappen, leideren eller stigen går til areal som ikke er måleverdig (hems) eller bare er for drift, og ikke i rømningsvei`,r1(g.deg),null,'(5) b');
 add('jevn',true,`${g.n} like opptrinn à ${dec(g.R,1)} mm`,r1(g.R),null,'(1) c');
 add('inntrinn',g.G>=STAIR_TEK.going-0.01,`Inntrinn ${fmt(g.G)} mm, minst ${STAIR_TEK.going}`,r1(g.G),STAIR_TEK.going,'(1) d');
 add('trinnformel',g.rg>=STAIR_TEK.rg0-0.01&&g.rg<=STAIR_TEK.rg1+0.01,`2R+G = ${dec(g.rg,0)} mm, skal være ${STAIR_TEK.rg0} til ${STAIR_TEK.rg1}`,r1(g.rg),STAIR_TEK.rg0+' til '+STAIR_TEK.rg1,'(1) c og d');
 if(r.w)add('bredde',g.w>=r.w-0.01,`Bredde ${fmt(g.w)} mm, minst ${fmt(r.w)} (${r.name.toLowerCase()})`,g.w,r.w,r.ledd);
 if(ute)add('fri',null,'Utvendig trapp uten dekke over: fri høyde er ikke kontrollert',null,r.hr,r.ledd);
 else if(g.headroom==null)add('fri',null,'Fri høyde er ikke kontrollert: det er ikke noe dekke over trappen',null,r.hr,r.ledd);
 else if(isFinite(g.U)&&g.U<g.hr-0.5)add('fri',false,`Rommet under dekket er for lavt: ${fmt(g.U)} mm under dekket, fri høyde skal være minst ${fmt(g.hr)}`,r1(g.U),g.hr,r.ledd);
 else add('fri',g.headroom>=g.hr-0.5,`Minste fri høyde ${fmt(g.headroom)} mm, minst ${fmt(g.hr)}`+(+st.hole===0?' (trappen lager ikke hull i dekket)':''),r1(g.headroom),g.hr,r.ledd);
 if(turn){const fr=Math.max(g.n1,g.n2)*g.R;add('repos',fr<=STAIR_TEK.rise+0.5,`Høydeforskjell ${fmt(fr)} mm mellom gulv og repos, høyst ${fmt(STAIR_TEK.rise)}`,r1(fr),STAIR_TEK.rise,'(1) e');
  add('repos_dybde',g.land>=g.w-0.5,`Reposet er ${fmt(g.land)} mm dypt, minst like dypt som trappen er bred (${fmt(g.w)})`,r1(g.land),g.w,'(1) e');
  if(r.land)add('repos_lengde',g.land>=r.land-0.5,`Reposet er ${fmt(g.land)} mm dypt, minst ${fmt(r.land)} (${r.name.toLowerCase()})`,r1(g.land),r.land,r.ledd)}
 else{add('repos',g.H<=STAIR_TEK.rise+0.5,`Høydeforskjell ${fmt(g.H)} mm uten repos, høyst ${fmt(STAIR_TEK.rise)}`,r1(g.H),STAIR_TEK.rise,'(1) e');
  if(r.land&&ute)add('repos_lengde',g.land>=r.land-0.5,`Plattformen er ${fmt(g.land)} mm dyp, minst ${fmt(r.land)} (${r.name.toLowerCase()})`,r1(g.land),r.land,r.ledd);
  else if(r.land)add('repos_lengde',null,`Repos og avsatser skal være minst ${fmt(r.land)} mm i gangretningen (${r.name.toLowerCase()}). Det er ikke kontrollert av programmet`,null,r.land,r.ledd)}
 if(ute)add('plattform',null,`Plattformen er ${fmt(g.lw)} × ${fmt(g.land)} mm og ligger ${fmt(g.H)} mm over foten av trappen`+(g.H>500?'. Nivåforskjell over 0,5 m skal sikres med rekkverk (TEK17 § 12-15), det er ikke kontrollert av programmet':''),r1(g.H),500,'(1)');
 add('handloper',st.rail==='both',`Håndløper: ${(STAIR_RAIL[st.rail]||st.rail).toLowerCase()}, skal være på begge sider`,st.rail,'both','(1) a og b');
 if(r.note)add('uu',null,r.note,null,null,r.ledd);
 // foten må stå på et gulv: ikke i en utsparing i dekket i etasjen trappen starter i (hullet til trappen fra etasjen under)
 const fo=stairFootHole(st,g);if(fo)C.push({key:'fot',ok:false,level:'avvik',msg:`Foten av trappen står i ${fo.stair?'hullet til trappen fra etasjen under':'en utsparing i gulvet'} (${fo.id})`,value:fo.id,limit:null,src:'Modellen'});
 add('rekkverk',null,ute?'Rekkverk langs trappen og plattformen og avstand til dører er ikke kontrollert (§ 12-15 og § 12-14 (1))':'Rekkverk rundt trappeåpningen og avstand til dører er ikke kontrollert (§ 12-15 og § 12-14 (1))',null,null,'(1)');
 return C}
// Utsparingen i gulvet trappen starter i som foten står i (eller null). Foten = første trinn, litt innenfor kantene.
function stairFootHole(st,g){if(!M.slabOpenings||!M.slabOpenings.length)return null;const f=g.F[0],e=Math.min(10,g.w/4),s1=Math.max(1,Math.min(g.G,f.L||g.G)),
  q=[f.P(0,-g.w/2+e),f.P(s1,-g.w/2+e),f.P(s1,g.w/2-e),f.P(0,g.w/2-e)];
 for(const op of M.slabOpenings){if(lvlOf(op)!==st.lvl||op.stair===st.id)continue;const r=openingRing(op);if(!r||r.length<3||!polysOverlap(r,q))continue;
  if(openingSlabs(op).slabs.length)return op}return null}
const stairAvvik=st=>stairChecks(st).filter(c=>c.level==='avvik');
// Teksten ved trappen på arket, for eksempel «13 opptr. 181/260» (stige: antall trinn og avstanden i høyden)
const stairInfoText=g=>g.kind==='stige'?`Stige, ${g.n-1} trinn à ${Math.round(g.R)}`:`${g.n} opptr. ${Math.round(g.R)}/${Math.round(g.G)}`;
// Plansymbolet i etasjen lv, k = mm i modellen per mm på papiret (målestokken). Gir streker {a, b, k} (vis, thin, hid, sym, hidsym),
// figurer {pts, k, fill, closed} og tekster {p, s, h (mm i modellen), ang}. I etasjen trappen starter i: løpene til plansnittet heltrukket,
// trinnene over stiplet, skrå bruddlinje i snittet, reposet og plattformen heltrukket under snittet og stiplet over, ganglinje med sirkel
// ved foten og pil opp, OPP og teksten med opptrinn og inntrinn. I etasjen over: det som ses gjennom hullet, ganglinje med pil opp
// (pilen peker alltid opp trappen) og NED.
function stairPlan(st,lv,k=100){const g=stairGeom(st),{w,G,F}=g,hw=w/2,L=[],Fg=[],X=[];
 const seg=(f,s0,u0,s1,u1,kk)=>L.push({a:f.P(s0,u0),b:f.P(s1,u1),k:kk}),line=(a,b,kk)=>L.push({a,b,k:kk});
 const angOf=f=>{const deg=(Math.atan2(f.d.y,f.d.x)/D2R+360)%360,ta=deg>90.01&&deg<=270.01?deg-180:deg;return{ta,flip:ta!==deg?-1:1}};
 const arrow=(f,s,kk)=>{const al=Math.min(2.5*k,Math.max(f.L,G)*0.4),aw=0.9*k;Fg.push({pts:[f.P(s,0),f.P(s-al,aw),f.P(s-al,-aw)],k:kk,fill:1,closed:1})};
 const txt=(f,s,u,t,h)=>X.push({p:f.P(s,u),s:t,h,ang:angOf(f).ta});
 const box=(b,kk)=>{const c=[g.P(b.s0,b.u0),g.P(b.s1,b.u0),g.P(b.s1,b.u1),g.P(b.s0,b.u1)];for(let i=0;i<4;i++)line(c[i],c[(i+1)%4],kk)};
 // ganglinjen over reposet: fra toppen av første løp, gjennom reposet, til foten av andre løp
 const walkL=()=>{const[f1,f2]=F,a=f1.P(f1.L,0);if(g.kind==='L')return[a,g.P(f1.L+g.land-hw,0),f2.o];const m=f1.L+g.land/2;return[a,g.P(m,0),g.P(m,g.sg*(w+g.gap)),f2.o]};
 const last=F[F.length-1],f0=F[0];
 if(lvlOf(st)===lv){
  for(const f of F){const sc=f.sc,Lf=f.L;
   for(const u of[-hw,hw]){if(sc>0)seg(f,0,u,sc,u,'vis');if(sc<Lf)seg(f,sc,u,Lf,u,'hid')}
   for(let i=0;i<f.n;i++){const s=i*G;seg(f,s,-hw,s,hw,s<=sc+0.5?'thin':'hid')}
   // bruddlinje: skrå strek over løpet (60°) med et lite knekk på midten
   if(sc>0.5&&sc<Lf-0.5){const e=w*0.29,Q=t=>[sc+e*(2*t-1),w*(t-0.5)],z=Math.min(0.12*w,0.8*k),a=Q(0),b=Q(0.44),c=Q(0.56),m=Q(0.5),pts=[f.P(...a),f.P(...b),f.P(m[0]+z,m[1]),f.P(m[0]-z,m[1]),f.P(...c),f.P(...Q(1))];Fg.push({pts,k:'sym'})}}
  // ganglinje midt i løpene, heltrukket til snittet og stiplet over
  for(const f of F){if(f.sc>0)seg(f,0,0,f.sc,0,'sym');if(f.sc<f.L)seg(f,f.sc,0,f.L,0,'hidsym')}
  if(g.lnd){const low=g.z0+g.lnd.zt<=PLAN_CUT+0.5;box(g.lnd,low?'vis':'hid');const W=walkL();for(let i=0;i+1<W.length;i++)line(W[i],W[i+1],low?'sym':'hidsym')}
  if(g.plat)box(g.plat,g.z0+g.plat.zt<=PLAN_CUT+0.5?'vis':'hid');
  arrow(last,last.L,'sym');
  const rc=Math.min(0.9*k,w*0.12);Fg.push({pts:Array.from({length:16},(_,i)=>f0.P(Math.cos(i/16*2*Math.PI)*rc,Math.sin(i/16*2*Math.PI)*rc)),k:'sym',closed:1});
  // OPP og teksten med opptrinn ligger inne i løpet når det er plass, ellers utenfor langs hver sin side (stige, bratt trapp, kort utvendig trapp).
  // Utenfor slutter teksten ved toppen av løpet når det er en plattform der.
  const Ls=f0.L,sc=f0.sc,fl=angOf(f0).flip,h1=2*k,h2=1.8*k,lb=st.label||'OPP',ol=lb.length*h1*0.6,it=stairInfoText(g),tl=it.length*h2*0.6;
  const out=(tw,h)=>[g.plat?Math.min(Ls/2,Ls-tw/2-0.3*k):Ls/2,hw+0.6*k+h/2];
  if(w>=4.2*k&&ol<=Ls-Math.min(2.5*k,Math.max(Ls,G)*0.4)-0.3*k)txt(f0,Math.min(Math.max(G,3.2*k),Ls*0.5),fl*w*0.26,lb,h1);else{const[s,u]=out(ol,h1);txt(f0,s,fl*u,lb,h1)}
  if(w>=4.4*k&&tl<=Ls-0.5*k){const si=sc<Ls-0.5?Math.max(Ls/2,Math.min(sc+tl/2+k,Ls-tl/2)):Ls/2;txt(f0,si,-fl*w*0.27,it,h2)}else{const[s,u]=out(tl,h2);txt(f0,s,-fl*u,it,h2)}}
 else if(st.to===lv&&st.to!==st.lvl){const hs=g.hs;
  // det som ses gjennom hullet: fra der hullet begynner (hs), uten hull hele trappen
  F.forEach((f,i)=>{if(hs&&i<hs.f)return;const s0=hs&&i===hs.f?hs.s:0;
   for(const u of[-hw,hw])seg(f,s0,u,f.L,u,'thin');
   for(let j=0;j<f.n;j++){const s=j*G;if(s>=s0-0.5)seg(f,s,-hw,s,hw,'thin')}
   seg(f,s0,0,f.L,0,'sym')});
  if(g.lnd&&(!hs||hs.f===0)){box(g.lnd,'thin');const W=walkL();for(let i=0;i+1<W.length;i++)line(W[i],W[i+1],'sym')}
  arrow(last,last.L,'sym');const s0=hs&&hs.f===F.length-1?hs.s:0;txt(last,Math.max(s0+G*0.5,last.L-Math.max(G,3.2*k)),angOf(last).flip*w*0.26,'NED',2*k)}
 return{l:L,f:Fg,t:X}}
// Omrisset trappen har i etasjen lv (til klikk): hele trappen der den starter, hullet (eller trappen) i etasjen over
function stairArea(st,lv){const g=stairGeom(st);if(lvlOf(st)===lv)return g.outline;if(st.to===lv&&st.to!==st.lvl){if(!g.hole)return g.outline;if(g.hole.poly)return g.hole.ring;
  return[g.P(g.hole.s0,-g.w/2),g.P(g.hole.s1,-g.w/2),g.P(g.hole.s1,g.w/2),g.P(g.hole.s0,g.w/2)]}return null}
// Utsparingen trappen lager (eller null)
const stairHoleOf=st=>M.slabOpenings.find(o=>o.stair===st.id);
// Snittet gjennom trappen (setSheet cut): planet langs første løp, gjennom midten av det
function stairCut(st){const g=stairGeom(st),ax=mainAxis(),E=bldExtents(ax);if(!E)return null;const f=g.F[0],c=f.P(f.L/2,0),along=Math.abs(V.dot(g.d,ax.u))>=Math.abs(V.dot(g.d,ax.v));
 return along?{dir:'along',pos:r1(V.dot(c,ax.v)-E.b0)}:{dir:'across',pos:r1(V.dot(c,ax.u)-E.a0)}}
// Hullet trappen lager: finnes når hole ikke er 0 og trappen går opp til en annen etasje, og ligger i etasjen trappen kommer opp i
function stairSync(st){const has=stairHoleOf(st),want=+st.hole!==0&&st.to&&st.to!==st.lvl;
 if(want&&!has)M.slabOpenings.push({id:uid('u'),...clone(SOPEN_DEF),purpose:'trapp',stair:st.id,lvl:st.to});
 else if(!want&&has)M.slabOpenings=M.slabOpenings.filter(o=>o!==has);
 else if(has)has.lvl=st.to}
// Utvendig trapp: ligger punktet p inne i en vegg i etasjen lv som står på tvers av retningen d (opp mot veggen), gis punktet på ytterflaten
// på siden trappen går ut til (klikk på veggen eller senterlinjen ved døra). Ellers null.
function stairWallFace(p,d,lv){let best=null;
 for(const w of M.walls){if(lvlOf(w)!==lv||wlen(w)<1||Math.abs(V.dot(wdir(w),d))>0.5)continue;const sd=segDist(p,w.a,w.b),h=T(w).t/2;
  if(sd.d<h-0.5&&sd.t>0&&sd.t<1&&(!best||sd.d<best.d))best={w,d:sd.d,t:sd.t,h}}
 if(!best)return null;const w=best.w,c=V.add(w.a,V.mul(V.sub(w.b,w.a),best.t)),n=V.perp(wdir(w));return V.add(c,V.mul(n,(V.dot(n,d)>0?-1:1)*best.h))}
// Kontroll av målene (feil gir melding, og kommandoen gjøres ikke)
function stairOk(st){const K=st.kind,KD=STAIR_KIND[K]||STAIR_KIND.straight,ia=lvlIdx(st.lvl),ib=lvlIdx(st.to);
 if(K==='ute'&&st.to!==st.lvl)throw new Error('En utvendig trapp går fra terrenget opp til en plattform i samme etasje (to må være lik lvl)');
 if(ib<ia)throw new Error('Trappen må gå opp: to må være samme etasje som lvl eller etasjen rett over');
 if(ib>ia+1)throw new Error(`Trappen kan bare gå til etasjen rett over (${LVL(lvlAbove(st.lvl)).name}), ikke forbi en etasje. Lag én trapp per etasje.`);
 const g=stairGeom(st);if(!(g.H>=300))throw new Error(K==='ute'?`Plattformen ligger bare ${fmt(g.H)} mm over foten av trappen. Trappen må gå minst 300 mm opp: senk terrenget (Prosjekt, setSite ground), hev plattformen (z1) eller oppgi foten (z0).`:`Trappen må gå minst 300 mm opp, nå ${fmt(g.H)} mm. Sjekk etasjene, z0 og z1.`);
 if(g.H>8000)throw new Error('Trappen kan gå høyst 8000 mm opp');if(+st.w<300)throw new Error('Trappen må være minst 300 mm bred');
 const gl=KD.open?30:100;
 if(!isAuto(st.n)&&(+st.n<2||+st.n>60))throw new Error('Antall opptrinn (n) må være 2 til 60');if(!isAuto(st.going)&&(+st.going<gl||+st.going>600))throw new Error(`Inntrinnet (going) må være ${gl} til 600 mm`);
 if(+st.rt<100||+st.rt>300)throw new Error('Ønsket opptrinn (rt) må være 100 til 300 mm');if(+st.waist<20)throw new Error('Tykkelsen under trinnene (waist) må være minst 20 mm');
 if(+st.clear<0||+st.clear>1000)throw new Error('Klaringen rundt trappen (clear) må være 0 til 1000 mm');
 if(!isAuto(st.land)&&(+st.land<300||+st.land>5000))throw new Error(`${K==='ute'?'Plattformen':'Reposet'} (land) må være 300 til 5000 mm dypt`);
 if(stairTurns(st)){if(g.n<4)throw new Error(`En trapp med repos trenger minst 4 opptrinn, nå ${g.n}. Velg rett trapp, eller flere opptrinn (n).`);
  if(!isAuto(st.n1)&&(+st.n1<2||+st.n1>g.n-2))throw new Error(`Opptrinn før reposet (n1) må være 2 til ${g.n-2} (antall opptrinn minus 2), eller auto`);
  if(K==='L'&&g.land<g.w-0.5)throw new Error(`Reposet i en trapp med 90° sving må være minst like dypt som trappen er bred (land ${fmt(g.land)} mm, bredde ${fmt(g.w)})`);
  if(K==='L'&&!isAuto(st.lw)&&(+st.lw<g.w-0.5||+st.lw>10000))throw new Error(`Reposet i en trapp med 90° sving må være minst like bredt som trappen (lw ${fmt(+st.lw)} mm, bredde ${fmt(g.w)}) og høyst 10000 mm, eller auto`);
  if(+st.gap<0||+st.gap>3000)throw new Error('Trappeøyet (gap) må være 0 til 3000 mm')}
 if(K==='ute'){if(!isAuto(st.lw)&&(+st.lw<300||+st.lw>10000))throw new Error('Plattformen (lw) må være 300 til 10000 mm bred');
  if(g.lw<g.w-0.5)throw new Error(`Plattformen (lw ${fmt(g.lw)} mm) må være minst like bred som trappen (${fmt(g.w)})`)}}
// Rektangelet rundt en ring, langs den lengste kanten: {x, y, w, d, ang}
function polyRect(r){let bi=0,bl=-1;for(let i=0;i<r.length;i++){const l=V.dist(r[i],r[(i+1)%r.length]);if(l>bl){bl=l;bi=i}}
 const u=V.norm(V.sub(r[(bi+1)%r.length],r[bi])),v=V.perp(u),A=r.map(p=>V.dot(p,u)),B=r.map(p=>V.dot(p,v)),a0=Math.min(...A),a1=Math.max(...A),b0=Math.min(...B),b1=Math.max(...B);
 const c=V.add(V.mul(u,(a0+a1)/2),V.mul(v,(b0+b1)/2));let ang=Math.atan2(u.y,u.x)/D2R;ang=((ang%180)+180)%180;
 return{x:r1(c.x),y:r1(c.y),w:r1(a1-a0),d:r1(b1-b0),ang:r1(ang)}}
// Utsparingene som treffer dekket s
const openingsOf=s=>M.slabOpenings.filter(o=>openingSlabs(o).slabs.includes(s.id)).map(o=>o.id);
// DNTTegn.stair(id): alt som er regnet ut, og kontrollen. flights: løpene (foten, retningen, opptrinn, lengde, høyde over foten),
// landing: reposet eller plattformen (hjørnene og høyden over foten), side, n1, land, lw og gap for trapp med repos og utvendig trapp.
function stairInfo(id){const st=STAIR(id);if(!st)return null;const g=stairGeom(st),C=stairChecks(st,g),h=stairHoleOf(st),b=g.lnd||g.plat;
 const deg=v=>r1(((Math.atan2(v.y,v.x)/D2R)%360+360)%360);
 return{id:st.id,kind:g.kind,name:STAIR_KINDS[g.kind],lvl:st.lvl,to:st.to,x:st.x,y:st.y,ang:st.ang,w:g.w,n:g.n,rise:r1(g.R),going:r1(g.G),run:r1(g.Ls),height:r1(g.H),rg:r1(g.rg),
  pitch:r1(g.deg),z0:r1(g.z0),headroom:g.headroom==null?null:r1(g.headroom),under:isFinite(g.U)?r1(g.U):null,slabs:g.slabs,
  hole:h?{id:h.id,lvl:h.lvl,pts:g.hole?g.hole.ring.map(rp):[],from:g.hole&&!g.hole.poly?r1(g.hole.s0):null,start:g.hs?{flight:g.hs.f,s:r1(g.hs.s)}:null,m2:g.hole?Math.round(Math.abs(ringArea(g.hole.ring))/1e4)/100:0}:null,
  flights:g.F.map(f=>({from:rp(f.o),dir:deg(f.d),n:f.n,run:r1(f.L),z:r1(f.z)})),
  landing:b?{kind:g.lnd?'repos':'plattform',pts:[g.P(b.s0,b.u0),g.P(b.s1,b.u0),g.P(b.s1,b.u1),g.P(b.s0,b.u1)].map(rp),depth:r1(b.s1-b.s0),width:r1(b.u1-b.u0),z:r1(b.zt)}:null,
  side:stairTurns(st)?st.side:null,n1:g.n1,land:g.land==null?null:r1(g.land),lw:g.lw==null?null:r1(g.lw),gap:g.kind==='U'?g.gap:null,
  rule:{key:g.rule.key,name:g.rule.name,own:g.rule.own},text:stairInfoText(g),outline:g.outline.map(rp),checks:C,avvik:C.filter(c=>c.level==='avvik').length,kontrollert:STAIR_TEK.kontrollert}}
