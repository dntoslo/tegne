/* ================= Trapper og utsparinger i dekker (8. desember 2026) =================
 Etter docs/plan-trapper-utsparinger.md med JLos svar i avsnitt 14 (fase 1: utsparing, fase 2: rett trapp).
 Utsparing (M.slabOpenings, k 'sopen'): hull i dekkene i sin etasje (lvl, gulvdekket i etasjen). shape rect (x, y = senter, w langs ang,
 d på tvers), poly (pts), eller koblet: stair (hullet trappen lager, stairGeom) eller post (rundt en pipe eller stolpe, clear mm klaring).
 slabSolids (0295) trekker hullene fra dekket: med polygon-clipping som differanse (også hull over kanten og hull som overlapper),
 uten bare hull som ligger helt inne i omrisset (nettleserpanelet i Claude-appen).
 Trapp (M.stairs, k 'stair'): starter i lvl og kommer opp i to (etasjen rett over). x, y = midt på første opptrinn, ang = retningen opp (grader).
 n og going er auto eller tall. Resten regnes ut hver gang (stairGeom), så trappen og hullet følger etasjehøyden og dekket over.
 Regelprofilen (rule) er prosjektets (M.site.stairRule, standard generell) når trappen ikke har egen.
 Bare deklarasjoner her (lastes før 02_core.js). */
const SOPEN_PURPOSE={trapp:'Trappeåpning',pipe:'Pipegjennomføring',luke:'Loftsluke',annet:'Utsparing'};
const SOPEN_DEF={shape:'rect',w:600,d:600,ang:0,clear:50,purpose:'annet',slab:''};
const STAIR_KINDS={straight:'Rett trapp'};
const STAIR_DEF={kind:'straight',w:900,n:'auto',rt:180,going:'auto',nose:0,waist:200,rail:'both',rule:'',hole:1,clear:20,z0:0,z1:0,label:''};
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
const stairRule=st=>{const k=st.rule&&STAIR_RULES[st.rule]?st.rule:STAIR_RULES[M.site.stairRule]?M.site.stairRule:'generell';return{key:k,own:!!(st.rule&&STAIR_RULES[st.rule]),...STAIR_RULES[k]}};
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
 if(op.stair){const st=STAIR(op.stair),g=st&&stairGeom(st);if(g&&g.hole){const h=g.hole,c=g.P((h.s0+h.s1)/2,0);Object.assign(op,{shape:'rect',x:r1(c.x),y:r1(c.y),w:r1(h.s1-h.s0),d:r1(2*h.u),ang:r1(+st.ang||0)})}
  else Object.assign(op,{shape:'rect',x:r1(+st?.x||0),y:r1(+st?.y||0),w:600,d:600,ang:0});if(st)st.hole=0;delete op.stair}
 else{const p=M.posts.find(q=>q.id===op.post),r=p&&postRing(op,p);if(p&&r){const pipe=p.kind==='pipe',round=pipe?!p.sq:!!p.round,c=Math.max(0,+op.clear||0);
   if(round)Object.assign(op,{shape:'poly',pts:r.map(rp)});else Object.assign(op,{shape:'rect',x:r1(p.x),y:r1(p.y),w:r1((pipe?+p.dia:+p.w)+2*c),d:r1((pipe?+p.dia:+p.d)+2*c),ang:r1(+p.ang||0)})}
  delete op.post}}

/* ---------- Trapp ---------- */
const stairDir=st=>{const a=(+st.ang||0)*D2R;return{x:Math.cos(a),y:Math.sin(a)}};
// Alt som regnes ut: høyde, opptrinn, inntrinn, løpet, dekket over, hullet, fri høyde og plansnittet.
// s langs løpet fra første opptrinn, u på tvers (positiv til venstre når man går opp). Trinnforkantlinjen: z = R + s·R/G over trappens fot.
// Trappen går opp til gulvet i etasjen over: overkanten av dekket den kommer opp på (top), pluss z1.
function stairGeom(st){const A=LVL(st.lvl),B=LVL(st.to||st.lvl),z0=+st.z0||0,z1=+st.z1||0,rule=stairRule(st),footZ=A.z+z0;
 const rt=Math.max(100,+st.rt||180),w=Math.max(100,+st.w||STAIR_DEF.w);
 const d=stairDir(st),nn=V.perp(d),O={x:+st.x||0,y:+st.y||0},P=(s,u)=>V.add(V.add(O,V.mul(d,s)),V.mul(nn,u));
 const run=H=>{const n=isAuto(st.n)?Math.max(2,Math.round(Math.max(H,1)/rt)):Math.max(2,Math.round(+st.n)),R=H/n;
  const G=isAuto(st.going)?Math.max(STAIR_TEK.going,round5(620-2*R)):Math.max(50,+st.going),Ls=(n-1)*G;return{n,R,G,Ls,outline:[P(0,-w/2),P(Ls,-w/2),P(Ls,w/2),P(0,w/2)]}};
 // dekkene i etasjen trappen kommer opp i som ligger over trappen
 const over=(ol,Ls)=>B.id===A.id?[]:M.slabs.filter(s=>{if(lvlOf(s)!==B.id)return false;let o=null;try{o=slabOutline(s)}catch(e){}return o&&(polysOverlap(o,ol)||inPoly(P(Ls/2,0),o))});
 let H=(B.z+z1)-footZ,q=run(H),S=over(q.outline,q.Ls);const top=S.length?Math.max(...S.map(s=>+s.top||0)):0;
 if(Math.abs(top)>0.01){H+=top;q=run(H);S=over(q.outline,q.Ls)}
 const{n,R,G,Ls,outline}=q;
 // U = undersiden av dekket over, målt fra trappens fot
 let U=Infinity,t=0;const slabs=S.map(s=>s.id);for(const s of S){U=Math.min(U,slabTop(s)-(+s.thick)-footZ);t=Math.max(t,+s.thick)}
 // hullet: fra der fri høyde over trinnforkantlinjen ellers blir for liten (s_k), til toppen av løpet (dekkekanten trappen henges på)
 const hr=rule.hr||2100,c=Math.max(0,+st.clear||0);let hole=null,sk=Ls;
 if(isFinite(U)){sk=Math.max(0,Math.min(Ls,(U-hr-R)*G/R));if(+st.hole!==0&&Ls-sk>=1){const wc=w/2+c;hole={s0:sk,s1:Ls,u:wc,ring:[P(sk,-wc),P(Ls,-wc),P(Ls,wc),P(sk,wc)]}}}
 // minste fri høyde: rett før hullet (eller over hele løpet uten hull), men aldri mer enn høyden under dekket
 const s0=hole?hole.s0:Ls,headroom=isFinite(U)?(s0>0?U-R-s0*R/G:U):null;
 const sc=Math.max(0,Math.min(Ls,(PLAN_CUT-z0-R)*G/R));
 return{H,n,R,G,Ls,w,d,nn,O,P,outline,U,t,slabs,hr,sk,hole,headroom,sc,rg:2*R+G,rule,footZ}}
// Sideprofilen av løpet i (s, z) fra trappens fot: sagtann for trinnene, underside parallell med linja gjennom de indre hjørnene (waist lenger ned),
// loddrett mot dekkekanten. Det øverste opptrinnet er dekkekanten. Gir også venstre kant ved foten (origo for 3D og IFC).
function stairSolid(st){const g=stairGeom(st);if(!(g.H>=1))return null;const{n,R,G,Ls}=g,wst=Math.max(20,+st.waist||200),P=[[0,0],[0,R]];
 for(let i=1;i<n-1;i++){P.push([i*G,i*R],[i*G,(i+1)*R])}
 P.push([Ls,(n-1)*R]);const sw=wst*G/R;
 if(sw<Ls)P.push([Ls,(n-1)*R-wst],[sw,0]);else P.push([Ls,0]);
 return{prof:P,g,w:g.w,d:g.d,left:g.P(0,g.w/2),z:g.footZ}}
// Kontroll mot TEK17 § 12-14: [{key, ok, level (ok, avvik, info), msg, value, limit, src}]. Profilen unntatt gir bare opplysninger.
function stairChecks(st,g=stairGeom(st)){const r=g.rule,info=!!r.info,C=[],add=(key,ok,msg,value,limit,ledd)=>C.push({key,ok,level:ok==null||info?'info':ok?'ok':'avvik',msg,value,limit,src:'TEK17 § 12-14 '+ledd});
 add('jevn',true,`${g.n} like opptrinn à ${dec(g.R,1)} mm`,r1(g.R),null,'(1) c');
 add('inntrinn',g.G>=STAIR_TEK.going-0.01,`Inntrinn ${fmt(g.G)} mm, minst ${STAIR_TEK.going}`,r1(g.G),STAIR_TEK.going,'(1) d');
 add('trinnformel',g.rg>=STAIR_TEK.rg0-0.01&&g.rg<=STAIR_TEK.rg1+0.01,`2R+G = ${dec(g.rg,0)} mm, skal være ${STAIR_TEK.rg0} til ${STAIR_TEK.rg1}`,r1(g.rg),STAIR_TEK.rg0+' til '+STAIR_TEK.rg1,'(1) c og d');
 if(r.w)add('bredde',g.w>=r.w-0.01,`Bredde ${fmt(g.w)} mm, minst ${fmt(r.w)} (${r.name.toLowerCase()})`,g.w,r.w,r.ledd);
 if(g.headroom==null)add('fri',null,'Fri høyde er ikke kontrollert: det er ikke noe dekke over trappen',null,r.hr,r.ledd);
 else if(isFinite(g.U)&&g.U<g.hr-0.5)add('fri',false,`Rommet under dekket er for lavt: ${fmt(g.U)} mm under dekket, fri høyde skal være minst ${fmt(g.hr)}`,r1(g.U),g.hr,r.ledd);
 else add('fri',g.headroom>=g.hr-0.5,`Minste fri høyde ${fmt(g.headroom)} mm, minst ${fmt(g.hr)}`+(+st.hole===0?' (trappen lager ikke hull i dekket)':''),r1(g.headroom),g.hr,r.ledd);
 add('repos',g.H<=STAIR_TEK.rise+0.5,`Høydeforskjell ${fmt(g.H)} mm uten repos, høyst ${fmt(STAIR_TEK.rise)}`,r1(g.H),STAIR_TEK.rise,'(1) e');
 if(r.land)add('repos_lengde',null,`Repos og avsatser skal være minst ${fmt(r.land)} mm i gangretningen (${r.name.toLowerCase()}). Det er ikke kontrollert av programmet`,null,r.land,r.ledd);
 add('handloper',st.rail==='both',`Håndløper: ${(STAIR_RAIL[st.rail]||st.rail).toLowerCase()}, skal være på begge sider`,st.rail,'both','(1) a og b');
 if(r.note)add('uu',null,r.note,null,null,r.ledd);
 // foten må stå på et gulv: ikke i en utsparing i dekket i etasjen trappen starter i (hullet til trappen fra etasjen under)
 const fo=stairFootHole(st,g);if(fo)C.push({key:'fot',ok:false,level:'avvik',msg:`Foten av trappen står i ${fo.stair?'hullet til trappen fra etasjen under':'en utsparing i gulvet'} (${fo.id})`,value:fo.id,limit:null,src:'Modellen'});
 add('rekkverk',null,'Rekkverk rundt trappeåpningen og avstand til dører er ikke kontrollert (§ 12-15 og § 12-14 (1))',null,null,'(1)');
 return C}
// Utsparingen i gulvet trappen starter i som foten står i (eller null). Foten = første trinn, litt innenfor kantene.
function stairFootHole(st,g){if(!M.slabOpenings||!M.slabOpenings.length)return null;const e=Math.min(10,g.w/4),s1=Math.max(1,Math.min(g.G,g.Ls||g.G)),
  f=[g.P(0,-g.w/2+e),g.P(s1,-g.w/2+e),g.P(s1,g.w/2-e),g.P(0,g.w/2-e)];
 for(const op of M.slabOpenings){if(lvlOf(op)!==st.lvl||op.stair===st.id)continue;const r=openingRing(op);if(!r||r.length<3||!polysOverlap(r,f))continue;
  if(openingSlabs(op).slabs.length)return op}return null}
const stairAvvik=st=>stairChecks(st).filter(c=>c.level==='avvik');
// Teksten ved trappen på arket, for eksempel «13 opptr. 181/260»
const stairInfoText=g=>`${g.n} opptr. ${Math.round(g.R)}/${Math.round(g.G)}`;
// Plansymbolet i etasjen lv, k = mm i modellen per mm på papiret (målestokken). Gir streker {a, b, k} (vis, thin, hid, sym),
// figurer {pts, k, fill, closed} og tekster {p, s, h (mm i modellen), ang}. I etasjen trappen starter i: løpet til plansnittet heltrukket,
// trinnene over stiplet, skrå bruddlinje i snittet, ganglinje med sirkel ved foten og pil opp, OPP og teksten med opptrinn og inntrinn.
// I etasjen over: trinnene som ses gjennom hullet, ganglinje med pil opp (pilen peker alltid opp trappen) og NED.
function stairPlan(st,lv,k=100){const g=stairGeom(st),{P,w,G,Ls,n,d}=g,L=[],F=[],X=[],seg=(s0,u0,s1,u1,kk)=>L.push({a:P(s0,u0),b:P(s1,u1),k:kk});
 const deg=(Math.atan2(d.y,d.x)/D2R+360)%360,ta=deg>90.01&&deg<=270.01?deg-180:deg,flip=ta!==deg?-1:1;
 const arrow=(s,kk)=>{const al=Math.min(2.5*k,Ls*0.4),aw=0.9*k;F.push({pts:[P(s,0),P(s-al,aw),P(s-al,-aw)],k:kk,fill:1,closed:1})};
 const txt=(s,u,t,h)=>X.push({p:P(s,u),s:t,h,ang:ta});
 if(lvlOf(st)===lv){const sc=g.sc;
  for(const u of[-w/2,w/2]){if(sc>0)seg(0,u,sc,u,'vis');if(sc<Ls)seg(sc,u,Ls,u,'hid')}
  for(let i=0;i<n;i++){const s=i*G;seg(s,-w/2,s,w/2,s<=sc+0.5?'thin':'hid')}
  // bruddlinje: skrå strek over løpet (60°) med et lite knekk på midten
  if(sc>0.5&&sc<Ls-0.5){const e=w*0.29,Q=t=>[sc+e*(2*t-1),w*(t-0.5)],z=Math.min(0.12*w,0.8*k),a=Q(0),b=Q(0.44),c=Q(0.56),m=Q(0.5),pts=[P(...a),P(...b),P(m[0]+z,m[1]),P(m[0]-z,m[1]),P(...c),P(...Q(1))];F.push({pts,k:'sym'})}
  // ganglinje midt i løpet, heltrukket til snittet og stiplet over, pil i toppen og sirkel ved foten
  if(sc>0)seg(0,0,sc,0,'sym');if(sc<Ls)seg(sc,0,Ls,0,'hidsym');arrow(Ls,'sym');
  const rc=Math.min(0.9*k,w*0.12);F.push({pts:Array.from({length:16},(_,i)=>P(Math.cos(i/16*2*Math.PI)*rc,Math.sin(i/16*2*Math.PI)*rc)),k:'sym',closed:1});
  const h1=2*k,h2=1.8*k;txt(Math.min(Math.max(G,3.2*k),Ls*0.5),flip*w*0.26,st.label||'OPP',h1);const it=stairInfoText(g),tl=it.length*h2*0.6,si=sc<Ls-0.5?Math.max(Ls/2,Math.min(sc+tl/2+k,Ls-tl/2)):Ls/2;txt(si,-flip*w*0.27,it,h2)}
 else if(st.to===lv&&st.to!==st.lvl){const s0=g.hole?g.hole.s0:0;
  for(const u of[-w/2,w/2])seg(s0,u,Ls,u,'thin');
  for(let i=0;i<n;i++){const s=i*G;if(s>=s0-0.5)seg(s,-w/2,s,w/2,'thin')}
  seg(s0,0,Ls,0,'sym');arrow(Ls,'sym');txt(Math.max(s0+G*0.5,Ls-Math.max(G,3.2*k)),flip*w*0.26,'NED',2*k)}
 return{l:L,f:F,t:X}}
// Omrisset trappen har i etasjen lv (til klikk): hele løpet der den starter, hullet (eller løpet) i etasjen over
function stairArea(st,lv){const g=stairGeom(st);if(lvlOf(st)===lv)return g.outline;if(st.to===lv&&st.to!==st.lvl)return g.hole?[g.P(g.hole.s0,-g.w/2),g.P(g.Ls,-g.w/2),g.P(g.Ls,g.w/2),g.P(g.hole.s0,g.w/2)]:g.outline;return null}
// Utsparingen trappen lager (eller null)
const stairHoleOf=st=>M.slabOpenings.find(o=>o.stair===st.id);
// Snittet gjennom trappen (setSheet cut): planet langs løpet, gjennom midten av trappen
function stairCut(st){const g=stairGeom(st),ax=mainAxis(),E=bldExtents(ax);if(!E)return null;const c=g.P(g.Ls/2,0),along=Math.abs(V.dot(g.d,ax.u))>=Math.abs(V.dot(g.d,ax.v));
 return along?{dir:'along',pos:r1(V.dot(c,ax.v)-E.b0)}:{dir:'across',pos:r1(V.dot(c,ax.u)-E.a0)}}
// Hullet trappen lager: finnes når hole ikke er 0 og trappen går opp til en annen etasje, og ligger i etasjen trappen kommer opp i
function stairSync(st){const has=stairHoleOf(st),want=+st.hole!==0&&st.to&&st.to!==st.lvl;
 if(want&&!has)M.slabOpenings.push({id:uid('u'),...clone(SOPEN_DEF),purpose:'trapp',stair:st.id,lvl:st.to});
 else if(!want&&has)M.slabOpenings=M.slabOpenings.filter(o=>o!==has);
 else if(has)has.lvl=st.to}
// Kontroll av målene (feil gir melding, og kommandoen gjøres ikke)
function stairOk(st){const ia=lvlIdx(st.lvl),ib=lvlIdx(st.to);if(ib<ia)throw new Error('Trappen må gå opp: to må være samme etasje som lvl eller etasjen rett over');
 if(ib>ia+1)throw new Error(`Trappen kan bare gå til etasjen rett over (${LVL(lvlAbove(st.lvl)).name}), ikke forbi en etasje. Lag én trapp per etasje.`);
 const g=stairGeom(st);if(!(g.H>=300))throw new Error(`Trappen må gå minst 300 mm opp, nå ${fmt(g.H)} mm. Sjekk etasjene, z0 og z1.`);
 if(g.H>8000)throw new Error('Trappen kan gå høyst 8000 mm opp');if(+st.w<300)throw new Error('Trappen må være minst 300 mm bred');
 if(!isAuto(st.n)&&(+st.n<2||+st.n>60))throw new Error('Antall opptrinn (n) må være 2 til 60');if(!isAuto(st.going)&&(+st.going<100||+st.going>600))throw new Error('Inntrinnet (going) må være 100 til 600 mm');
 if(+st.rt<100||+st.rt>300)throw new Error('Ønsket opptrinn (rt) må være 100 til 300 mm');if(+st.waist<20)throw new Error('Tykkelsen under trinnene (waist) må være minst 20 mm');
 if(+st.clear<0||+st.clear>1000)throw new Error('Klaringen rundt trappen (clear) må være 0 til 1000 mm')}
// Rektangelet rundt en ring, langs den lengste kanten: {x, y, w, d, ang}
function polyRect(r){let bi=0,bl=-1;for(let i=0;i<r.length;i++){const l=V.dist(r[i],r[(i+1)%r.length]);if(l>bl){bl=l;bi=i}}
 const u=V.norm(V.sub(r[(bi+1)%r.length],r[bi])),v=V.perp(u),A=r.map(p=>V.dot(p,u)),B=r.map(p=>V.dot(p,v)),a0=Math.min(...A),a1=Math.max(...A),b0=Math.min(...B),b1=Math.max(...B);
 const c=V.add(V.mul(u,(a0+a1)/2),V.mul(v,(b0+b1)/2));let ang=Math.atan2(u.y,u.x)/D2R;ang=((ang%180)+180)%180;
 return{x:r1(c.x),y:r1(c.y),w:r1(a1-a0),d:r1(b1-b0),ang:r1(ang)}}
// Utsparingene som treffer dekket s
const openingsOf=s=>M.slabOpenings.filter(o=>openingSlabs(o).slabs.includes(s.id)).map(o=>o.id);
// DNTTegn.stair(id): alt som er regnet ut, og kontrollen
function stairInfo(id){const st=STAIR(id);if(!st)return null;const g=stairGeom(st),C=stairChecks(st,g),h=stairHoleOf(st);
 return{id:st.id,kind:st.kind,lvl:st.lvl,to:st.to,x:st.x,y:st.y,ang:st.ang,w:g.w,n:g.n,rise:r1(g.R),going:r1(g.G),run:r1(g.Ls),height:r1(g.H),rg:r1(g.rg),
  headroom:g.headroom==null?null:r1(g.headroom),under:isFinite(g.U)?r1(g.U):null,slabs:g.slabs,hole:h?{id:h.id,lvl:h.lvl,pts:g.hole?g.hole.ring.map(rp):[],from:g.hole?r1(g.hole.s0):null}:null,
  rule:{key:g.rule.key,name:g.rule.name,own:g.rule.own},text:stairInfoText(g),outline:g.outline.map(rp),checks:C,avvik:C.filter(c=>c.level==='avvik').length,kontrollert:STAIR_TEK.kontrollert}}
