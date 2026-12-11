/* ================= Verktøy og tilstand ================= */
const TS={wall:{type:'yv',height:2400,base:0,just:'C',len:3000,ang:0},
 door:{width:900,height:2100,sill:0,hand:'L',swing:1,door:{style:'tett'}},
 window:{width:1000,height:1000,sill:900,hand:'L',swing:1,win:{op:'side',sashes:2,mx:0,my:0,frame:60}},
 roof:{kind:'gable',pitch:27,ridge:'long',over:{eave:500,g1:400,g2:400},thick:250,mat:'papp',hi:1},
 post:{kind:'post',round:0,sq:0,w:98,d:98,dia:150,z0:0,z1:2400,ang:0,pipeTop:600},
 text:{s:'Rom',h:250},furn:{type:'koye2',ang:0,wall:1,w:800,d:2000,h:1700,shape:'rect',name:'',color:FURN_COLOR,z:0},slab:{kind:'bjelkelag',free:0,...SLAB_DEF},found:{kind:'ring',free:0,...FOUND_DEF},
 room:{},move:{dx:0,dy:0},rotate:{ang:90,pivot:'a'},dim:{kind:'lin',mode:'auto'},
 // trapp (E): type (Tab), bredde og hvor klikket ligger på første opptrinn (C midt, L venstre kant, R høyre kant sett oppover). Utsparing (H): formål og frihånd.
 stair:{kind:'straight',w:900,just:'C',rule:''},sopen:{free:0,purpose:'annet'},
 // romskille (J): punktene tegnes som frihånd (fdraw), som en åpen linje
 rsplit:{}};
// stdraw: foten av en ny trapp er klikket ({p}), for trapp med repos også punktet der reposet begynner ({q}, n1). sodraw: første hjørne av en ny utsparing ({a}).
let stdraw=null,sodraw=null;
// verktøyene med frihånd (fundament, dekke, utsparing)
const fdOn=()=>tool==='found'||tool==='slab'||tool==='sopen';
// eget møbel med fri form (Inventar, I): hjørnene klikkes som frihånd
const furnFd=()=>tool==='furn'&&TS.furn.type==='egen'&&TS.furn.shape==='poly';
// alt som tegnes punkt for punkt med fdraw: frihånd, romskille (J) og eget møbel med fri form
const fdAny=()=>fdOn()||tool==='rsplit'||furnFd();
let tool='select',hover=null,chain=null,drag=null,act=null,typed='',shift=false,lockDir=null,lockFrom=null,lastOp=null,dimSt=null,lockBy=null,lastAdd={t:0,s:{x:0,y:0}};
let mouseM={x:0,y:0},mouseS={x:0,y:0};
const KIND={skjaer:'Skjæring',paa:'På strek',treff:'Treffer strek',vinkelrett:'Vinkelrett',laas:'Låst retning',pkt:'Endepunkt',hjorne:'Hjørne',midt:'Midtpunkt',vegg:'På vegg',kryss:'Treffer vegg',linje:'På linje',mone:'På mønet',skille:'På romskille',grid:'Rutenett',senter:'Sentrum',kvadrant:'Kvadrant',orto:'',fri:''};

/* ================= Snapping ================= */
// Dører og vinduer på linje (10. desember 2026): midten rett ut for midten av en åpning i en parallell vegg, eller en av kantene rett ut for
// en kant på en slik åpning eller et vegghjørne, innen 10 px. Gir {off, guide, at} (guide: punktet den står på linje med, at: samme sted på veggen) eller null.
function openAlign(w,raw,hw,skip){const d=wdir(w),L=wlen(w),tol=10/view.s,refs=[];
 for(const o of here('openings')){if(o.id===skip)continue;const ow=W(o.wall);if(!ow||ow===w||Math.abs(V.dot(wdir(ow),d))<0.99)continue;const c=openCenter(o),od=wdir(ow);refs.push({...c,mid:1});for(const sg of[-1,1])refs.push(V.add(c,V.mul(od,sg*o.width/2)))}
 for(const x of here('walls'))if(x!==w&&wlen(x)>1)refs.push(...wallPoly(x));
 let best=null,bd=tol;for(const P of refs){const sp=V.dot(V.sub(P,w.a),d);for(const k of P.mid?[0]:[hw,-hw]){const off=sp+k;if(off<hw-0.5||off>L-hw+0.5)continue;const dd=Math.abs(off-raw);if(dd<bd){bd=dd;best={off:r1(off),guide:{x:P.x,y:P.y},at:V.add(w.a,V.mul(d,sp))}}}}
 return best}
// Dør eller vindu under musa (verktøyene D og N): veggen og plassen, festet på linje med andre åpninger og hjørner
function openHover(pm){const h=hitWall(pm,12);if(!h)return null;const hw=TS[tool].width/2,L=wlen(h.w),raw=Math.max(hw,Math.min(L-hw,h.t*L)),al=openAlign(h.w,raw,hw);
 return{wall:h.w.id,off:al?al.off:Math.max(hw,Math.min(L-hw,Math.round(raw/10)*10)),...(al?{oguide:{a:al.guide,b:al.at}}:{})}}
function wallLines(w){const d=wdir(w),n=V.perp(d),t=T(w).t/2,L=wlen(w);return[0,t,-t].map(o=>({p:V.add(w.a,V.mul(n,o)),d,L,ext:t}))}
const rnd=p=>{const g=SNAP.grid?SNAP.step:10;return{x:Math.round(p.x/g)*g,y:Math.round(p.y/g)*g}};
const rlen=L=>{const g=SNAP.grid?SNAP.step:10;return Math.round(L/g)*g};
// Hjørnene i veggens omriss (utvendig og innvendig, gjæret og T-kuttet), med ref slik at mål følger veggen
function wallCorners(skipWalls,exclude){const r=[];for(const w of M.walls){if(!onLvl(w)||wlen(w)<=1||skipWalls.includes(w.id)||exclude.includes(w.id+'a')||exclude.includes(w.id+'b'))continue;
 wallPoly(w).forEach((p,i)=>r.push({x:p.x,y:p.y,ref:{wp:w.id,i},hj:1}))}return r}
function snap(sp,{from=null,exclude=[],skipWalls=[]}={}){
 if(mainView==='d2')return snap2d(sp,{from,exclude:d2ExSet(exclude)});
 if(from&&lockDir){const r=snap(sp,{exclude,skipWalls});let k=V.dot(V.sub(r.p,from),lockDir);if(r.kind==='fri'||r.kind==='grid')k=rlen(k);
  return{p:rp(V.add(from,V.mul(lockDir,k))),kind:'laas',guide:r.kind!=='fri'?r.p:null}}
 const pm=toM(sp),tol=10/view.s,ok=w=>onLvl(w)&&!skipWalls.includes(w.id)&&wlen(w)>1;
 const eps=[];if(SNAP.pkt){for(const w of M.walls)if(onLvl(w))for(const e of['a','b'])if(!exclude.includes(w.id+e))eps.push({x:w[e].x,y:w[e].y,ref:{w:w.id,e}});
  for(const p of M.posts)if(onLvl(p)&&!exclude.includes(p.id))eps.push({x:p.x,y:p.y});
  // kantene på dører og vinduer (karmene i begge veggflatene og på senterlinjen), hjørnene i møbler og firkantede stolper (10. desember 2026)
  for(const o of here('openings')){const w=W(o.wall);if(!w||exclude.includes(o.id)||skipWalls.includes(o.id)||skipWalls.includes(o.wall))continue;const d=wdir(w),n=V.perp(d),t=T(w).t/2,c=openCenter(o);
   for(const sg of[-1,1]){const j=V.add(c,V.mul(d,sg*o.width/2));for(const u of[-t,0,t])eps.push(V.add(j,V.mul(n,u)))}}
  // (hjørnene i møbler og stolper gir bare direkte treff, ikke «på linje med», nol)
  for(const f of here('furn'))if(!exclude.includes(f.id)&&!skipWalls.includes(f.id)){const q=furnShape(f);if(q.length<=12)eps.push(...q.map(p=>({x:p.x,y:p.y,nol:1})))}
  for(const p of here('posts'))if(p.kind!=='pipe'&&!p.round&&!exclude.includes(p.id)&&!skipWalls.includes(p.id))eps.push(...postPoly(p).map(q=>({x:q.x,y:q.y,nol:1})))}
 if(SNAP.hjorne)eps.push(...wallCorners(skipWalls,exclude));
 // frihånd: punktene som allerede er klikket (særlig det første, for å lukke)
 if(fdraw&&fdAny())for(const p of fdraw.pts)eps.push({x:p.x,y:p.y,fd:1});
 // romskillene i etasjen: punktene (et nytt romskille kan slutte på et annet)
 if(SNAP.pkt)for(const sp of here('roomSplits'))if(!exclude.includes(sp.id))for(const q of sp.pts)eps.push({x:q.x,y:q.y});
 // hjørnene i utsparingene og trappene i etasjen
 if(SNAP.pkt){for(const o of here('slabOpenings')){const r=openingRing(o);if(r&&r.length<=8)eps.push(...r)}for(const st of here('stairs'))eps.push(...stairGeom(st).outline)}
 // grep: de andre hjørnene i figuren (slik de var) og hjørnene i de andre dekkene i etasjen
 if(SNAP.pkt&&drag&&drag.type==='grip'&&drag.snapPts)eps.push(...drag.snapPts);
 // mønelinjer i etasjen: endene og midtpunktet (en ny fløy kan starte eller slutte på mønet til en annen)
 // (også når enden av et møne dras, eller noe flyttes i takvisningen: fløyen som endres, er ikke med)
 const rOn=tool==='roof'||mainView==='roof',rSkip=new Set(drag&&drag.type==='ridge'?[drag.id]:act&&act.ids?act.ids:[]);
 if(SNAP.pkt&&rOn)for(const r of here('roofs'))if(r.ridge&&!rSkip.has(r.id)){const a=ridgePt(r.ridge.a),b=ridgePt(r.ridge.b);eps.push(a,b,V.mul(V.add(a,b),.5))}
 // med målverktøyet: punktene andre mål måler mellom (også kanter av dører og vinduer), så mål kan settes i kjede
 if(SNAP.pkt&&tool==='dim')for(const m of here('dims'))if(m.kind==='lin')for(const q of[m.p1,m.p2]){const P=RP(q);eps.push(q.ref?{x:P.x,y:P.y,ref:q.ref}:{x:P.x,y:P.y})}
 // hjørnene i etasjen under (den grå skissen) kan også festes til
 if(SNAP.pkt||SNAP.hjorne){const i=lvlIdx(curLvl);if(i>0){const lv=M.levels[i-1].id;for(const w of M.walls)if(lvlOf(w)===lv){if(SNAP.pkt)for(const e of['a','b'])eps.push({x:w[e].x,y:w[e].y});if(SNAP.hjorne)wallPoly(w).forEach(p=>eps.push({x:p.x,y:p.y,hj:1}))}}}
 let best=null,bd=tol;const cand=(p,kind,extra={})=>{const dd=V.dist(p,pm);if(dd<bd){bd=dd;best={p:rp(p),kind,...extra}}};
 // 1. endepunkter og hjørner i vegger, stolper og underlag, midtpunkter
 eps.forEach(p=>cand(p,p.hj?'hjorne':'pkt',p.ref?{ref:p.ref}:{}));
 // det første frihåndspunktet vinner når det er innenfor festeavstanden, så figuren kan lukkes
 if(fdraw&&fdraw.pts.length>=2){const f0=fdraw.pts[0];if(V.dist(f0,pm)<tol)best={p:rp(f0),kind:'pkt',close:true}}
 if(!best&&SNAP.pkt&&U&&U.on){const P=U.pts;for(let i=0;i<P.length;i+=2)if(Math.abs(P[i]-pm.x)<bd&&Math.abs(P[i+1]-pm.y)<bd)cand({x:P[i],y:P[i+1]},'pkt')}
 if(!best&&SNAP.midt)for(const w of M.walls)if(ok(w))cand(V.mul(V.add(w.a,w.b),.5),'midt',{wm:w.id});
 if(best)return best;
 // rutenettpunkt nær musa
 if(SNAP.grid){const g=SNAP.step;if(g*view.s>=6)cand({x:Math.round(pm.x/g)*g,y:Math.round(pm.y/g)*g},'grid');if(best)return best}
 // 2. rett vinkel fra forrige punkt: treff på vegg, eller på linje med et endepunkt
 let ray=null;if(from&&SNAP.linje){const v=V.sub(pm,from);if(V.len(v)>1){const a=Math.atan2(v.y,v.x),sa=Math.round(a/(Math.PI/4))*Math.PI/4;if(Math.abs(a-sa)<0.05)ray={x:Math.cos(sa),y:Math.sin(sa)}}}
 if(ray){if(SNAP.vegg)for(const w of M.walls)if(ok(w))for(const l of wallLines(w)){const I=inter(from,ray,l.p,l.d);if(!I)continue;const s=V.dot(V.sub(I,l.p),l.d);
   if(s<-l.ext||s>l.L+l.ext||V.dot(V.sub(I,from),ray)<=1)continue;cand(I,'kryss')}
  if(best)return best;
  for(const E of eps){if(E.nol)continue;const s=V.dot(V.sub(E,from),ray);if(s<=1)continue;const P=V.add(from,V.mul(ray,s));if(V.dist(P,E)<1)continue;cand(P,'linje',{guide:{x:E.x,y:E.y}})}
  if(best)return best}
 // 3. på en vegg (senterlinje eller flate)
 if(!ray&&SNAP.vegg&&rOn)for(const r of here('roofs'))if(r.ridge&&!rSkip.has(r.id)){const a=ridgePt(r.ridge.a),b=ridgePt(r.ridge.b),d=V.norm(V.sub(b,a)),L=V.dist(a,b),s=V.dot(V.sub(pm,a),d);if(s>0&&s<L)cand(V.add(a,V.mul(d,Math.round(s/10)*10)),'mone')}
 if(!ray&&SNAP.vegg)for(const w of M.walls)if(ok(w))for(const l of wallLines(w)){const s=V.dot(V.sub(pm,l.p),l.d);if(s<0||s>l.L)continue;cand(V.add(l.p,V.mul(l.d,Math.round(s/10)*10)),'vegg')}
 if(!ray&&SNAP.vegg)for(const sp of here('roomSplits'))if(!exclude.includes(sp.id))for(let i=1;i<sp.pts.length;i++){const a=sp.pts[i-1],L=V.dist(a,sp.pts[i]);if(L<1)continue;const d=V.norm(V.sub(sp.pts[i],a)),s=V.dot(V.sub(pm,a),d);if(s>0&&s<L)cand(onLineRound(a,d,s,L),'skille')}
 if(best)return best;
 if(ray){const L=rlen(V.dot(V.sub(pm,from),ray));return{p:rp(V.add(from,V.mul(ray,L))),kind:'orto'}}
 // 4. på linje med endepunkter i x og/eller y
 let gx=null,gy=null,bx=tol,by=tol;if(SNAP.linje)for(const E of eps){if(E.nol)continue;const dx=Math.abs(E.x-pm.x),dy=Math.abs(E.y-pm.y);if(dx<bx){bx=dx;gx=E}if(dy<by){by=dy;gy=E}}
 if(gx||gy){const r=rnd(pm);return{p:{x:gx?gx.x:r.x,y:gy?gy.y:r.y},kind:'linje',guide:gx&&{x:gx.x,y:gx.y},guide2:gy&&{x:gy.x,y:gy.y}}}
 if(from&&!SNAP.grid){const v=V.sub(pm,from),L=Math.round(V.len(v)/10)*10;return{p:rp(V.add(from,V.mul(V.norm(v),L))),kind:'fri'}}
 return{p:rnd(pm),kind:'fri'}}
// Punkt på en linje (a + d·s) med den koordinaten linjen går mest langs rundet til 10 mm, så et klikk på x = 6000 blir 6000 også når linjen starter på 125
function onLineRound(a,d,s,L){const P=V.add(a,V.mul(d,s)),k=Math.abs(d.x)>=Math.abs(d.y)?'x':'y',v=Math.round(P[k]/10)*10,t=(v-a[k])/d[k];return V.add(a,V.mul(d,t>0&&t<L?t:s))}
function endAt(s){let best=null,bd=9;for(const w of M.walls)if(onLvl(w))for(const e of['a','b']){const d=V.dist(toS(w[e]),s);if(d<bd){bd=d;best={w,e}}}return best}

/* ================= Gjenta siste operasjon med nytt tall ================= */
// noop: operasjonen endret ingenting og la ikke noe i angrehistorikken. Et nytt tall gjøres da fra det som står nå, uten å ta bort steget før.
function setLastOp(o){lastOp=Object.assign(o,{histLen:hist.length,s:{...mouseS},noop:lastNoop})}
const lastValid=()=>!!lastOp&&hist.length===lastOp.histLen&&(lastOp.noop||hist.length>0);
// Avviser kommandoen det nye tallet (meldingen vises av run), står det forrige resultatet igjen, og et nytt tall kan prøves
function redoLast(val){if(!lastValid())return false;const op=lastOp,cur=M;lastOp=null;if(!op.noop){M=hist.pop();fut.length=0}
 try{op.redo(val)}catch(e){if(!op.noop){hist.push(M);M=cur}lastOp=op;changed()}return true}
function opMove(ids,dir){return{kind:'move',what:'flyttingen',redo:L=>{run('moveSelection',{ids,dx:r1(dir.x*L),dy:r1(dir.y*L)},{keepLast:true});setLastOp(opMove(ids,dir))}}}
function opMoveEnd(id,e,p0,dir){return{kind:'move',what:'flyttingen',redo:L=>{run('moveEndpoint',{id,end:e,to:rp(V.add(p0,V.mul(dir,L)))},{keepLast:true});setLastOp(opMoveEnd(id,e,p0,dir))}}}
function opEndLen(id,e,other,dir){return{kind:'end',what:'lengden',redo:L=>{run('moveEndpoint',{id,end:e,to:rp(V.add(other,V.mul(dir,L)))},{keepLast:true});setLastOp(opEndLen(id,e,other,dir))}}}
function opRot(ids,pivot){return{kind:'rot',what:'vinkelen',redo:a=>{run('rotateSelection',{ids,angle:a,pivot},{keepLast:true});setLastOp(opRot(ids,pivot))}}}

/* ================= Vegg-kjede ================= */
function chainAdd(p){const ty=TS.wall.type,t=(M.types[ty]||TYPES.yv).t,j=TS.wall.just,sg=j==='L'?-1:j==='R'?1:0,c0=clone(chain),d=V.norm(V.sub(p,chain.from)),back={from:chain.from,prev:chain.prev,first:chain.first,hl:hist.length};
 const o=V.mul(V.perp(d),sg*t/2);let a=V.add(chain.from,o),b=V.add(p,o);const closing=V.dist(p,chain.start)<1&&chain.first;
 beginTx();if(sg&&chain.prev){const pw=W(chain.prev.id),I=pw&&inter(pw.a,chain.prev.d,a,d);if(I){pw.b=rp(I);a=I;logCmd('moveEndpoint',{id:pw.id,end:'b',to:rp(I)})}}
 // feil (for eksempel underkant over høyden i verktøyet): ingenting tegnes, kjeden står der den var
 let id;try{id=CMD.addWall({a,b,type:ty,height:TS.wall.height,base:TS.wall.base})}catch(e){cancelTx();toast(e.message);draw();return}const w=W(id);
 if(closing&&sg){const fw=W(chain.first.id),I=fw&&inter(w.a,d,fw.a,chain.first.d);if(I){w.b=rp(I);fw.a=rp(I);logCmd('moveEndpoint',{id:fw.id,end:'a',to:rp(I)})}}
 M.walls.forEach(clampOpenings);endTx('addWall',{a:w.a,b:w.b,type:ty,height:TS.wall.height,base:TS.wall.base});
 chain.back=[...(chain.back||[]),back];if(!chain.first)chain.first={id,d};chain.prev={id,d};if(closing)chain=null;else chain.from=p;unlockArrow();
 setLastOp({kind:'wall',what:'veggen',redo:L=>{chain=clone(c0);chainAdd(rp(V.add(c0.from,V.mul(d,L))))}})}

/* ================= Mål-verktøy ================= */
const ptOf=r=>r.ref?{x:r.p.x,y:r.p.y,ref:r.ref}:{x:r.p.x,y:r.p.y};
// Avstanden til mållinjen. Ligger den nær mållinjen til et annet mål i samme retning (innen 8 px), legges den på linje med det.
function dimOffFor(st,pm){const g=linGeom({...st,off:0}),raw=V.dot(V.sub(pm,g.e1),g.n);let best=null,bd=8/view.s;
 for(const m of here('dims')){if(m===st||m.id&&m.id===st.id||m.kind!=='lin')continue;const h=linGeom(m);if(Math.abs(g.d.x*h.d.y-g.d.y*h.d.x)>1e-3)continue;
  const c=V.dot(V.sub(h.e1,g.e1),g.n),dd=Math.abs(c-raw);if(dd<bd){bd=dd;best=c}}
 return best!=null?Math.round(best*10)/10:Math.round(raw/10)*10}
function dimClick(s,pm){const t=TS.dim;
 if(t.kind==='lin'){
  if(!dimSt){const r=snap(s);
   if(r.kind!=='pkt'&&r.kind!=='midt'&&r.kind!=='hjorne'){const o=hitOpening(pm);if(o){const w=W(o.wall),n=V.perp(wdir(w)),sd=V.dot(V.sub(pm,openCenter(o)),n)>=0?1:-1;
     if(dimClick.t&&performance.now()-dimClick.t<450&&V.dist(s,dimClick.s)<8)return;
     const p1={...RP({ref:{o:o.id,j:1,side:sd}}),ref:{o:o.id,j:1,side:sd}},p2={...RP({ref:{o:o.id,j:2,side:sd}}),ref:{o:o.id,j:2,side:sd}};run('addDim',{kind:'lin',mode:'a',p1,p2,off:sd*400});dimClick.t=performance.now();dimClick.s=s;return}
    // andre klikk i et dobbeltklikk på samme sted lager ikke et mål til
    const h=hitWall(pm,0);if(h){if(dimClick.t&&performance.now()-dimClick.t<450&&V.dist(s,dimClick.s)<8)return;const w=h.w,n=V.perp(wdir(w)),sd=V.dot(V.sub(pm,w.a),n)>=0?1:-1,i1=sd>0?0:3,i2=sd>0?1:2,P=wallPoly(w);
     run('addDim',{kind:'lin',mode:'a',p1:{...rp(P[i1]),ref:{wp:w.id,i:i1}},p2:{...rp(P[i2]),ref:{wp:w.id,i:i2}},off:sd*600});dimClick.t=performance.now();dimClick.s=s;return}}
   dimSt={p1:ptOf(r)};return}
  if(!dimSt.p2){const r=snap(s,{from:dimSt.p1});if(V.dist(r.p,dimSt.p1)<1)return;dimSt.p2=ptOf(r);unlockArrow();return}
  const md=dimModeNow(pm);run('addDim',{kind:'lin',mode:md,p1:dimSt.p1,p2:dimSt.p2,off:dimOffFor({...dimSt,mode:md},pm)});dimSt=null;return}
 const r=snap(s);if(!dimSt){dimSt={c:ptOf(r)};return}if(!dimSt.p1){dimSt.p1=ptOf(r);return}if(!dimSt.p2){dimSt.p2=ptOf(r);return}
 run('addDim',{kind:'ang',c:dimSt.c,p1:dimSt.p1,p2:dimSt.p2,r:Math.max(100,Math.round(V.dist(pm,RP(dimSt.c))/10)*10)});dimSt=null}
// Retningen på målet: fast (h, v, a) eller automatisk etter hvor mållinjen legges, som på tegningsarket
function dimModeNow(pm){const m=TS.dim.mode;if(m!=='auto'||!dimSt||!dimSt.p2)return m==='auto'?'a':m;return autoDimMode(RP(dimSt.p1),RP(dimSt.p2),pm)}
function dimPreview(pm){if(!dimSt||!dimSt.p2)return null;if(TS.dim.kind==='lin'){const md=dimModeNow(pm);return{kind:'lin',mode:md,p1:dimSt.p1,p2:dimSt.p2,off:dimOffFor({...dimSt,mode:md},pm)}}
 return{kind:'ang',c:dimSt.c,p1:dimSt.p1,p2:dimSt.p2,r:Math.max(100,V.dist(pm,RP(dimSt.c)))}}

/* ================= Tak-utkast for verktøyet ================= */
function roofDraft(wid){const t=TS.roof,w0=W(wid),ws=roofWallsFor(w0),r={id:'_',kind:t.kind,walls:ws.map(w=>w.id),ang:0,pitch:t.pitch,over:clone(t.over),thick:t.thick,mat:t.mat,hi:t.hi,autoH:true};
 const d=wdir(w0);r.ang=Math.atan2(d.y,d.x);const F=roofFrame(r);if((t.ridge==='long'&&F.W>F.L)||(t.ridge==='short'&&F.L>F.W))r.ang+=Math.PI/2;roofFrame(r);return r}

/* ================= Mønelinje: tak i vinkel (fløyer) ================= */
// rdraw {a, b, bt}: punktene mens mønelinjen tegnes. Etter to punkter lages fløyen med en gang når det er vegger på begge sider av mønet,
// ellers ventes det på et klikk på raftet (eller en skrevet bredde). Enter, høyreklikk og dobbeltklikk fullfører med bredde fra veggene.
let rdraw=null,rdDone=null;
const roofArgs=()=>{const t=TS.roof;return{kind:t.kind,pitch:t.pitch,over:clone(t.over),thick:t.thick,mat:t.mat,hi:t.hi}};
// punktet fra festingen: festet til et veggmidtpunkt (ref wm) bare når musa festet seg til midtpunktet, ellers fritt (fri:1)
const rPt=r=>r.kind==='midt'&&r.wm?{...r.p,wm:r.wm}:{...r.p},rIn=p=>p.wm?{x:p.x,y:p.y,ref:{wm:p.wm}}:{x:p.x,y:p.y,fri:1};
function ridgeDraft(b,w){if(!rdraw||!b||V.dist(rdraw.a,b)<100)return null;try{return wingObj({...roofArgs(),ridge:{a:rIn(rdraw.a),b:rIn(b)},...(w?{w}:{})},curLvl,'_')}catch(e){return null}}
function ridgeClick(s){const now=performance.now();if(!rdraw&&rdDone&&now-rdDone.t<450&&V.dist(s,rdDone.s)<8)return;
 if(!rdraw){const r=snap(s);rdraw={a:rPt(r)};typed='';unlockArrow();draw();return}
 if(!rdraw.b){const r=snap(s,{from:rdraw.a});if(V.dist(r.p,rdraw.a)<1)return;ridgeB(rPt(r),s);return}
 // andre klikk i et dobbeltklikk på det siste punktet: dobbeltklikket fullfører
 if(rdraw.bt&&now-rdraw.bt.t<450&&V.dist(s,rdraw.bt.s)<8)return;
 let w;try{w=eaveW(rdraw,snap(s).p)}catch(e){toast(e.message);return}finishRidge(w,s)}
function ridgeB(p,s){if(V.dist(p,rdraw.a)<100){toast('Mønelinjen må være minst 100 mm');return}rdraw.b=p;rdraw.bt={t:performance.now(),s:s||{x:-99,y:-99}};unlockArrow();typed='';
 const d=ridgeDraft(p);if(d&&!wingNeedsW(d)){finishRidge(null,s);return}
 toast('Fant ikke vegger på begge sider av mønet. Klikk på raftet eller skriv bredden, eller trykk Enter for bredde fra veggene.');refreshHover()}
function finishRidge(w,s){const R=rdraw;rdraw=null;typed='';unlockArrow();rdDone=s?{t:performance.now(),s}:null;if(!R||!R.b){draw();return}
 const args={...roofArgs(),ridge:{a:rIn(R.a),b:rIn(R.b)},...(w!=null?{w}:{})};
 // samme mønelinje en gang til: fløyen som finnes, velges (ingen duplikat)
 let d=null;try{d=wingDup(wingObj(args,curLvl,'_'))}catch(e){}if(d){SEL=[d.id];changed(false);toast('Fløyen finnes fra før og er valgt');return}
 let id;try{id=run('addRoof',args)}catch(e){draw();return}SEL=[id];changed(false);roofLvlNote()}
function ridgeBack(){if(!rdraw)return;if(rdraw.b){rdraw.b=null;rdraw.bt=null}else rdraw=null;unlockArrow();typed='';refreshHover()}
function ridgeDrop(){if(!rdraw)return false;rdraw=null;unlockArrow();typed='';if(hover)hover.roof=null;draw();hud();return true}

/* ================= Flytt (M) og Roter (Q), som i SketchUp ================= */
function setEnd(o,p){const keep=keepOpenings([{w:o.w,e:o.e},...o.joined,...o.tjs.flatMap(tj=>tj.list)]);
 o.w[o.e]=rp(p);o.joined.forEach(j=>j.w[j.e]=rp(p));o.tjs.forEach(applyT);keep();M.walls.forEach(clampOpenings)}
function startMove(ids,base){beginTx();const G=prepGroup(ids);act={type:'move',ids:[...ids],base,G,ex:G.ex,skip:ids.filter(id=>W(id))}}
function startMoveEnd(w,e){beginTx();const j=endsAt(w[e],w.id),tjs=tJoinsEnd([{w,e},...j]);
 act={type:'moveEnd',id:w.id,e,base:{...w[e]},p0:{...w[e]},o:{w,e,joined:j,tjs},ex:[w.id+'a',w.id+'b',...j.map(q=>q.w.id+q.e),...tjEx(tjs)],skip:[w.id,...j.map(q=>q.w.id)]}}
function applyMove(target){const dl=V.sub(target,act.base);act.dl=dl;if(act.copy)return;if(act.type==='moveEnd')setEnd(act.o,V.add(act.p0,dl));else applyGroup(act.G,tr(dl))}
// Kopier i planen (Ctrl+M, eller Ctrl ved klikket på basispunktet): kopiene lages med en gang i transaksjonen og flyttes som i Flytt.
// Bare inventar, dører og vinduer (canCopy). Esc avbryter og tar kopiene bort (cancelTx).
function planCopyTool(){if(act)return;setTool('move');d2copy=true;syncPal();renderProps();draw()}
function startCopy(ids,base){const src=ids.filter(id=>canCopy(findEl(id)));
 if(!src.length){toast('Bare inventar, dører og vinduer kan kopieres. Velg et møbel, en dør eller et vindu.');return false}
 if(src.length<ids.length)toast('Bare inventar, dører og vinduer kopieres. Det andre blir stående.');
 beginTx();let nids;try{nids=copyEls(src,{x:0,y:0},false)}catch(e){cancelTx();toast(e.message);return false}
 const G=prepGroup(nids);act={type:'move',ids:nids,src,base,G,ex:G.ex,skip:[],pcopy:true};SEL=nids;return true}
function finishCopy(A){const dl=A.dl||{x:0,y:0},back=m=>{cancelTx();SEL=A.src;toast(m,5000);changed(false)};
 if(V.len(dl)<0.5)return back('Kopieringen er avbrutt: kopien ville havnet oppå originalen. Flytt musa eller skriv en avstand.');
 const so=A.src.filter(id=>O(id)).map(O),nm=o=>o.kind==='door'?'døra':'vinduet',co=A.ids.map(O).filter(Boolean);
 const far=co.find((o,i)=>V.dist(openCenter(o),V.add(openCenter(so[i]),dl))>800);if(far)return back(`Kopien av ${nm(far)} havner ikke i en vegg. Kopieringen er avbrutt.`);
 const lap=co.find((o,i)=>openOverlap(o,so[i]));if(lap)return back(`Kopien av ${nm(lap)} overlapper originalen i samme vegg. Kopieringen er avbrutt.`);
 endTx('copyElements',{ids:A.src,dx:r1(dl.x),dy:r1(dl.y)});SEL=A.ids.filter(id=>findEl(id));changed(false)}
function startRot(ids,pivot,ang0){beginTx();act={type:'rot',ids:[...ids],pivot,ang0,ang:0,G:prepGroup(ids)}}
function applyRot(a){act.ang=a;applyGroup(act.G,rotT(act.pivot,a),a)}
function finishAct(){if(!act)return;const A=act;act=null;typed='';hover=null;lockDir=null;lockFrom=null;lockBy=null;
 if(A.type==='move'&&A.copy){d2FinishCopy(A);return}
 if(A.type==='move'&&A.pcopy){finishCopy(A);return}
 if(A.type==='move'){const dl=A.dl||{x:0,y:0};endTx('moveSelection',{ids:A.ids,dx:r1(dl.x),dy:r1(dl.y)});if(V.len(dl)>0.5)setLastOp(opMove(A.ids,V.norm(dl)))}
 else if(A.type==='moveEnd'){const to=rp(V.add(A.p0,A.dl||{x:0,y:0}));endTx('moveEndpoint',{id:A.id,end:A.e,to});if(A.dl&&V.len(A.dl)>0.5)setLastOp(opMoveEnd(A.id,A.e,A.p0,V.norm(A.dl)))}
 else if(A.type==='rot'){endTx('rotateSelection',{ids:A.ids,angle:Math.round(A.ang/D2R*100)/100,pivot:A.pivot});setLastOp(opRot(A.ids,A.pivot))}
 changed(false)}
function cancelAct(){if(act&&act.type!=='rotPick')cancelTx();if(act&&act.pcopy)SEL=act.src;act=null;typed='';hover=null;lockDir=null;lockFrom=null;lockBy=null;changed(false)}
const SW=[['L',1],['R',1],['R',-1],['L',-1]];
const GAP_TURN='En åpning uten dør har ingen hengsel eller slag å snu';
function doorTurn(o,dir=1){const i=SW.findIndex(([h,s])=>h===o.hand&&s===(o.swing>=0?1:-1)),[h,s]=SW[(i+dir+4)%4];return['updateOpening',{id:o.id,hand:h,swing:s}]}
function rotDoor(o){run(...doorTurn(o))}
// Det Q kan dreie uten å bytte verktøy: møbler, trapper og dører (ikke åpning uten dør)
const qTurnable=id=>{const f=findEl(id);return!!f&&(f.k==='furn'||f.k==='stair'||(f.k==='open'&&f.e.kind==='door'&&!isGap(f.e)))};
// Q mens noe settes inn (10. desember 2026): døra får neste hengsel og slag (som S), vinduet bytter hengselside, møbelet dreies 90°
function qPlace(dir){
 if(tool==='door'){if(TS.door.door.style==='aapning'){toast('Åpning uten dør har ingen hengsel eller slag');return}const i=SW.findIndex(([h,s])=>h===TS.door.hand&&s===(TS.door.swing>=0?1:-1)),[h,s]=SW[(i+dir+4)%4];TS.door.hand=h;TS.door.swing=s;toast('Dør: '+doorPos(h,s)+' (Q dreier videre)');renderProps();draw();return}
 if(tool==='window'){TS.window.hand=TS.window.hand==='L'?'R':'L';toast('Vindu: hengsler '+(TS.window.hand==='L'?'venstre':'høyre')+', sett utenfra');renderProps();draw();return}
 if(tool==='furn'){if(furnFd()){toast('Klikk hjørnene først. Når møbelet er laget, er det valgt, og Q dreier det.');return}TS.furn.ang=((+TS.furn.ang||0)+dir*90+360)%360;toast('Møbelet settes inn dreid '+TS.furn.ang+'°'+(TS.furn.wall?'. Inntil en vegg følger det veggen.':''));renderProps();refreshHover();draw();return}
 if(tool==='stair')toast(stdraw?'Retningen på trappen velges med neste klikk.':'Klikk foten av trappen og så retningen. Etterpå er trappen valgt, og Q dreier den.')}
function turnFurn(ids,deg){runBatch(ids.map(id=>{const f=findEl(id).e;return['updateFurn',{id,ang:((f.ang+deg)%360+360)%360}]}))}
function selCenter(ids){let a={x:1e18,y:1e18},b={x:-1e18,y:-1e18};for(const id of ids){const f=findEl(id);if(!f)continue;for(const s of shapesOf(f.k,f.e))for(const p of s.pts){a.x=Math.min(a.x,p.x);a.y=Math.min(a.y,p.y);b.x=Math.max(b.x,p.x);b.y=Math.max(b.y,p.y)}}
 return rp({x:(a.x+b.x)/2,y:(a.y+b.y)/2})}

/* ================= Mus ================= */
const sp=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))document.activeElement.blur();const s=sp(e),pm=toM(s),mod=e.ctrlKey||e.metaKey;shift=e.shiftKey;mouseS=s;mouseM=pm;$('#fileMenu').open=false;$('#snapMenu').open=false;$('#helpMenu').open=false;
 // høyre og midtre knapp: dra panorerer, også midt i en tegning. Høyreklikk uten å dra avslutter eller avbryter (rightClick, når knappen slippes).
 if(e.button===1||e.button===2){drag={type:'pan',last:s,s0:s,rc:e.button===2,moved:false};return}
 lastOp=null;
 if(mainView==='d2')return d2Down(e,s,pm,mod);
 if(tool==='select')return downSelect(e,s,pm,mod);
 if(tool==='wall'){const r=snap(s,{from:chain?.from});if(!chain)chain={from:r.p,start:r.p};else if(V.dist(r.p,chain.from)>1)chainAdd(r.p);typed='';draw();return}
 if(tool==='door'||tool==='window'){const h=openHover(pm);if(h)run('addOpening',{wall:h.wall,kind:tool,offset:h.off,...clone(TS[tool])});else drag={type:'pan',last:s};return}
 if(tool==='roof'&&TS.roof.ridge==='draw'){ridgeClick(s);return}
 if(tool==='roof'){const g=hitRidgeGrip(s);if(g){ridgeGripDown(g,s);return}const h=hitWall(pm,8);if(h){const ex=roofOver(h.w);if(ex){setTool('select');SEL=[ex.id];changed(false);toast('Bygget har allerede tak. Det er valgt, så du kan endre det i panelet (eller slette det først).');return}
  const t=TS.roof;let id;try{id=run('addRoof',{wall:h.w.id,kind:t.kind,pitch:t.pitch,ridge:t.ridge,over:clone(t.over),thick:t.thick,mat:t.mat,hi:t.hi})}catch(er){return}setTool('select');SEL=[id];changed(false);roofLvlNote()}else drag={type:'pan',last:s};return}
 // to raske klikk på samme sted (dobbeltklikk) skal ikke lage to like stolper, tekster eller møbler
 if(tool==='post'||tool==='text'||tool==='furn'){const now=performance.now();if(now-lastAdd.t<450&&V.dist(s,lastAdd.s)<6)return;lastAdd={t:now,s}}
 // klikk på en tekst med Tekst-verktøyet endrer den i stedet for å legge en ny oppå
 if(tool==='text'&&hitText(pm)){editAt(s,e.clientX,e.clientY);return}
 // pipa går over taket: roofTopZ er over gulvet i 1. etasje, pipens høyder er fra gulvet i etasjen den står i
 if(tool==='post'){const r=snap(s),t=TS.post,a={kind:t.kind,x:r.p.x,y:r.p.y,w:t.w,d:t.round?t.w:t.d,dia:t.dia,z0:t.z0,z1:t.z1,ang:t.ang,round:t.round,sq:t.sq};if(t.kind==='pipe')a.z1=Math.max(roofTopZ()-lvlZ(newLvl()),2400)+(+t.pipeTop);try{run('addPost',a)}catch(er){}return}
 if(tool==='text'){const r=snap(s);const id=run('addText',{x:r.p.x,y:r.p.y,s:TS.text.s,h:TS.text.h});return}
 if(tool==='found'){
  // Flytt (M) i fundamentvisningen: første klikk er basispunkt, andre plasserer
  if(act){finishAct();return}
  if(foundMovePick){foundMovePick=false;const ids=SEL.filter(id=>findEl(id)?.k==='found');if(ids.length){startMove(ids,snap(s).p);changed(true)}return}
  // frihånd: hvert klikk legger til et punkt, klikk på første punkt lukker
  if(TS.found.free){fdClick(s);return}
  // klikk på et fundament velger det (og kan dras). Klikk på en vegg legger til nytt, men velger det som finnes hvis veggen allerede har samme type.
  const fo=hitFound(pm);if(fo){SEL=[fo.id];changed(false);drag={type:'group',ids:[fo.id],grab:snap(s).p,s0:s,moved:false};return}
  const h=hitWall(pm,8);if(!h){SEL=SEL.filter(id=>findEl(id)?.k!=='found');changed(false);drag={type:'pan',last:s};return}
  const k=TS.found.kind,ex=foundAt(h.w,k);
  if(ex){SEL=[ex.id];changed(false);toast(k!=='stripe'&&foundCovers(ex,foundWallsFor(h.w,k),h.w)===2?partMsg('en '+FOUND_KINDS[k].toLowerCase()):`${FOUND_KINDS[k]} finnes allerede under ${k==='stripe'?'denne veggen':'bygget'}. Endre den i panelet, eller slett den først.`);return}
  let id;try{id=run('addFound',{wall:h.w.id,...foundArgs()})}catch(er){return}SEL=[id];changed(false);return}
 if(tool==='stair'){stairClick(s);return}
 if(tool==='rsplit'){fdClick(s);return}
 if(tool==='slab'||tool==='sopen'){if(GSEL&&GSEL.gone)GSEL=null;
  if(act){finishAct();return}
  if(foundMovePick){foundMovePick=false;const ids=SEL.filter(id=>['slab','sopen'].includes(findEl(id)?.k));if(ids.length){startMove(ids,snap(s).p);changed(true)}return}
  if(TS[tool].free){fdClick(s);return}
  if(tool==='sopen'&&sodraw){const r=snap(s,{from:sodraw.a});sopenRect(sodraw.a,r.p);return}
  // grep på det valgte dekket eller den valgte utsparingen: hjørne (flytt), midt på kanten (nytt hjørne, Ctrl: flytt kanten)
  const gh=hitGrip(s);if(gh){gripDown(gh,s,mod);return}
  // klikk i en utsparing velger den (den kan dras). En trappeåpning velges også, men flyttes den alene, blir den fri.
  const so=hitSopen(pm);if(so){SEL=[so.id];changed(false);drag={type:'group',ids:[so.id],grab:snap(s).p,s0:s,moved:false};return}
  if(tool==='sopen'){sopenClick(s,pm);return}
  const sl=hitSlab(pm);if(sl){SEL=[sl.id];changed(false);drag={type:'group',ids:[sl.id],grab:snap(s).p,s0:s,moved:false};return}
  const h=hitWall(pm,8);if(!h){SEL=SEL.filter(id=>findEl(id)?.k!=='slab');changed(false);drag={type:'pan',last:s};return}
  const ex=slabAt(h.w);
  if(ex){SEL=[ex.id];changed(false);toast(foundCovers(ex,foundWallsFor(h.w,'ring'),h.w)===2?partMsg('et dekke'):'Etasjen har allerede et dekke under bygget. Endre det i panelet, eller slett det først.');return}
  let id;try{id=run('addSlab',{wall:h.w.id,...slabArgs()})}catch(er){return}SEL=[id];changed(false);return}
 if(tool==='furn'){if(GSEL&&GSEL.gone)GSEL=null;const gh=!fdraw&&hitGrip(s);if(gh){gripDown(gh,s,mod);return}
  // eget møbel med fri form: hjørnene klikkes som frihånd (finishFdraw)
  if(furnFd()){fdClick(s);return}
  // klikk på et møbel velger det (og det kan dras), som tekst og fundament. Dobbeltklikk åpner tekstvinduet for det, uten et nytt møbel oppå.
  const fu=hitFurn(pm);if(fu){SEL=[fu.id];changed(false);drag={type:'group',ids:[fu.id],grab:snap(s).p,s0:s,moved:false};return}
  const g=furnGhost(s,pm);try{run('addFurn',{...furnArgs(),x:g.x,y:g.y,ang:g.ang})}catch(er){}return}
 if(tool==='dim'){dimClick(s,pm);draw();return}
 if(tool==='room'){const g=regionAt(pm);if(!g){toast('Klikk inne i et område som er lukket av vegger');return}const q=M.rooms.find(x=>onLvl(x)&&roomRegion(x)===g);const id=q?q.id:run('addRoom',{x:pm.x,y:pm.y});setTool('select');SEL=[id];changed(false);setTimeout(()=>{const i=$('#props [data-f="name"]');if(i)i.focus()},0);return}
 if(tool==='move')return downMove(e,s,pm);
 if(tool==='rotate')return downRotate(e,s,pm)});
// Utsparing (H): klikk på en pipe gir hull rundt pipa (finnes det, velges det), ellers første hjørne av et rektangel
function sopenClick(s,pm){const p=hitPost(pm);
 if(p){const lv=postHoleLvl(p,curLvl),ex=lv&&postHole(p.id,lv);if(ex){SEL=[ex.id];changed(false);toast((p.kind==='pipe'?'Pipa':'Stolpen')+' har allerede en utsparing. Den er valgt.');return}
  let id;try{id=run('addSlabOpening',{post:p.id})}catch(er){return}SEL=[id];changed(false);if(lvlOf(SOP(id))!==curLvl)toast(`Utsparingen ligger i gulvet i ${LVL(lvlOf(SOP(id))).name}, der ${p.kind==='pipe'?'pipa':'stolpen'} går opp gjennom dekket.`);return}
 sodraw={a:snap(s).p};typed='';draw()}
function sopenRect(a,b){const w=Math.abs(b.x-a.x),d=Math.abs(b.y-a.y);if(w<50||d<50){toast('Utsparingen må være minst 50 × 50 mm. Klikk det motsatte hjørnet, eller skriv bredde;dybde.');return}
 sodraw=null;typed='';let id;try{id=run('addSlabOpening',{x:r1((a.x+b.x)/2),y:r1((a.y+b.y)/2),w:r1(w),d:r1(d),purpose:TS.sopen.purpose})}catch(er){draw();return}SEL=[id];changed(false)}
// Trapp (E): første klikk er foten (midt på første opptrinn, eller kanten med S), andre klikk eller en skrevet lengde gir retningen opp
const stairBase=()=>{const t=TS.stair,lv=newLvl(),K=STAIR_KIND[t.kind]?t.kind:'straight';return{...clone(STAIR_DEF),kind:K,w:t.w,rt:STAIR_KIND[K].rt,rule:t.rule,z0:K==='ute'?'terreng':0,lvl:lv,to:K==='ute'?lv:lvlAbove(lv)}};
const stairTurnK=()=>TS.stair.kind==='L'||TS.stair.kind==='U';
// a: første klikk, to: et punkt i retningen. For utvendig trapp er a midt på plattformens kant mot veggen, og retningen er ut fra veggen (ned trappen).
function stairDraft(a,to,ex={}){const b=stairBase();if(!b.to)return null;const v=to?V.sub(to,a):{x:1,y:0};if(V.len(v)<1)return null;let d=V.norm(v);if(b.kind==='ute')d=V.mul(d,-1);
 const ang=Math.atan2(d.y,d.x)/D2R,j=TS.stair.just,hw=(b.kind==='ute'?Math.max(1500,b.w):b.w)/2,off=j==='L'?-hw:j==='R'?hw:0;
 let c=V.add(a,V.mul(V.perp(d),off));if(b.kind==='ute')c=stairWallFace(c,d,b.lvl)||c;return{...b,...ex,x:r1(c.x),y:r1(c.y),ang:r1(ang),id:'_'}}
// Trapp med repos: siden andre løp går til, etter hvilken side av første løp musa står på
function stairSideAt(m){const p=stdraw.p,d=V.norm(V.sub(stdraw.q,p));return d.x*(m.y-p.y)-d.y*(m.x-p.x)>=0?'L':'R'}
// Trapp med repos: lengden L på første løp gir antall opptrinn før reposet (n1)
function stairN1(dr,L){const g=stairGeom(dr);return Math.min(Math.max(2,Math.round(L/g.G)+1),Math.max(2,g.n-2))}
// Trappen under musa (spøkelset): før første klikk mot øst, så i retningen musa peker. Med repos: n1 etter avstanden, så siden.
function stairHover(m){if(!stdraw)return stairDraft(m,V.add(m,{x:1,y:0}));
 if(stdraw.q)return stairDraft(stdraw.p,stdraw.q,{n1:stdraw.n1,side:stairSideAt(m)});
 const dr=stairDraft(stdraw.p,m);if(!dr||!stairTurnK())return dr;return{...dr,n1:stairN1(dr,V.dot(V.sub(m,stdraw.p),stairDir(dr)))}}
function stairClick(s){if(TS.stair.kind!=='ute'&&!lvlAbove(newLvl())){toast('Det er ingen etasje over. Legg til en etasje først (Ny etasje i panelet), så går trappen opp til den. Tab bytter til utvendig trapp med plattform.');return}
 if(!stdraw){stdraw={p:snap(s).p};typed='';draw();return}
 if(stdraw.q){stairMake(stairHover(snap(s).p));return}
 const r=snap(s,{from:stdraw.p});if(V.dist(r.p,stdraw.p)<1)return;
 if(stairTurnK()){stairLeg(r.p);return}stairMake(stairDraft(stdraw.p,r.p))}
// Trapp med repos: andre klikk (eller skrevet lengde L) gir retningen og lengden på første løp. Så velger tredje klikk siden.
function stairLeg(q,L){const p=stdraw.p,dr=stairDraft(p,q);if(!dr)return;const g=stairGeom(dr);
 if(g.n<4){toast(`En trapp med repos trenger minst 4 opptrinn, her blir det ${g.n}. Tab bytter type.`);return}
 const n1=stairN1(dr,L!=null?L:V.dot(V.sub(q,p),g.d));stdraw.q=V.add(p,V.mul(stairDir(dr),100));stdraw.n1=n1;typed='';unlockArrow();
 toast(`Første løp: ${n1} opptrinn, ${fmt((n1-1)*g.G)} mm. Klikk på siden andre løp skal gå til.`);refreshHover()}
function stairMake(d,going){if(!d)return;stdraw=null;typed='';const a={kind:d.kind,x:d.x,y:d.y,ang:d.ang,w:d.w};if(d.rule)a.rule=d.rule;if(going)a.going=going;
 if(d.kind==='L'||d.kind==='U'){a.n1=d.n1;a.side=d.side||'L'}
 let id;try{id=run('addStair',a)}catch(er){draw();return}setTool('select');SEL=[id];changed(false)}
// Statuslinjen for trappen under musa: opptrinn, inntrinn, løpet og kontrollen (grønt uten avvik, rødt med)
function stairHudTxt(d){if(!d)return'';const g=stairGeom(d),av=stairChecks(d,g).filter(c=>c.level==='avvik');
 return` · <b>${stairInfoText(g)}</b>, løp ${fmt(g.Ls)} mm, ${dec(g.H/1000,2)} m opp · `+(av.length?`<span style="color:var(--red)"><b>${av.length} avvik:</b> ${esc(av.map(c=>c.msg).join('. '))}</span>`:'<span style="color:#2a7a2a">ingen avvik fra TEK17 § 12-14</span>')}
// Drei trapper og møbler 90° (Q): møbler om sitt midtpunkt, trapper om midten av trappen (boksen rundt den)
// (dører: neste hengsel og slag, Shift+Q motsatt vei)
function turnEls(ids,deg){runBatch(ids.map(id=>{const f=findEl(id).e;if(findEl(id).k==='furn')return['updateFurn',{id,ang:((f.ang+deg)%360+360)%360}];if(findEl(id).k==='open')return doorTurn(f,deg<0?-1:1);
 const g=stairGeom(f),c=g.mid,a=deg*D2R,v=V.sub(f,c),n={x:c.x+v.x*Math.cos(a)-v.y*Math.sin(a),y:c.y+v.x*Math.sin(a)+v.y*Math.cos(a)};
 return['updateStair',{id,x:r1(n.x),y:r1(n.y),ang:r1((((+f.ang||0)+deg)%360+360)%360)}]}))}
function downSelect(e,s,pm,mod){const one=selOne();
 if(!e.shiftKey&&!mod){const g=hitRidgeGrip(s);if(g){ridgeGripDown(g,s);return}}
 // grep på et valgt eget møbel (hjørner og kanter, 0296_grip.js). Ctrl og dra midt på en kant flytter kanten.
 if(!e.shiftKey){const gh=hitGrip(s);if(gh){gripDown(gh,s,mod);return}if(GSEL&&GSEL.gone)GSEL=null}
 // navnet på et valgt møbel, eller nummer og navn på et rom: dra for å flytte teksten (lab, 10. desember 2026)
 if(!e.shiftKey&&!mod){const lb=hitLabel(s);if(lb){SEL=[lb.id];changed(false);drag={type:'lab',k:lb.k,id:lb.id,p0:lb.p,m0:pm,s0:s,moved:false};return}}
 if(one&&one.k==='wall'&&!e.shiftKey&&!mod){const w=one.e;for(const e2 of['a','b'])if(V.dist(toS(w[e2]),s)<9){const j=endsAt(w[e2],w.id),tjs=tJoinsEnd([{w,e:e2},...j]);
  drag={type:'end',o:{w,e:e2,joined:j,tjs},w,e:e2,other:{...w[e2==='a'?'b':'a']},ex:[w.id+'a',w.id+'b',...j.map(q=>q.w.id+q.e),...tjEx(tjs)],skip:[w.id,...j.map(q=>q.w.id)],s0:s,moved:false};return}}
 const id=hitAny(s);
 if(id){if(e.shiftKey&&mod)SEL=SEL.filter(x=>x!==id);else if(e.shiftKey)SEL=selHas(id)?SEL.filter(x=>x!==id):[...SEL,id];else if(mod){if(!selHas(id))SEL=[...SEL,id]}else if(!selHas(id))SEL=[id];
  changed(false);
  if(!e.shiftKey&&!mod&&selHas(id)){const f=findEl(id);
   if(SEL.length===1&&f.k==='wall')drag={type:'wall',w:f.e,m0:pm,s0:s,moved:false};
   else if(SEL.length===1&&f.k==='open')drag={type:'open',o:f.e,s0:s,moved:false};
   else if(SEL.length===1&&f.k==='dim')drag={type:'dim',m:f.e,s0:s,moved:false};
   else if(!(SEL.length===1&&(f.k==='roof'||f.k==='room')))drag={type:'group',ids:[...SEL],grab:snap(s).p,s0:s,moved:false}}
  return}
 drag={type:'band',s0:s,s1:s,mode:e.shiftKey?(mod?'sub':'toggle'):(mod?'add':'replace'),base:[...SEL],moved:false}}
function downMove(e,s,pm){if(act){finishAct();return}
 // i takvisningen flyttes bare tak og piper, ikke vegghjørner
 const cp=mainView==='plan'&&(d2copy||e.ctrlKey||e.metaKey),ea=mainView==='roof'||cp?null:endAt(s);if(ea&&(!SEL.length||(SEL.length===1&&SEL[0]===ea.w.id))){SEL=[ea.w.id];startMoveEnd(ea.w,ea.e);changed(true);return}
 if(!SEL.length){const id=hitAny(s);if(!id){drag={type:'pan',last:s};return}SEL=[id]}
 if(cp){if(startCopy(SEL,snap(s).p))changed(true);return}
 // en fløy (mønelinje) flyttes med hele mønelinjen (prepGroup). Et vanlig tak følger veggene.
 if(SEL.every(id=>{const r=ROOF(id);return r&&!r.ridge&&(r.walls||[]).some(W)})){toast('Taket følger veggene. Flytt veggene, så følger taket med.');return}
 startMove(SEL,snap(s).p);changed(true)}
function downRotate(e,s,pm){
 if(act&&act.type==='rot'){finishAct();return}
 if(act&&act.type==='rotPick'){const ref=snap(s).p;if(V.dist(ref,act.pivot)<1)return;const A=act;act=null;startRot(A.ids,A.pivot,Math.atan2(ref.y-A.pivot.y,ref.x-A.pivot.x));changed(true);return}
 const o=hitOpening(pm)||hitDoorSwing(pm);if(o&&(SEL.length<2||selHas(o.id))){SEL=[o.id];if(isGap(o))toast(GAP_TURN);else if(o.kind==='door')rotDoor(o);else toast('Vinduer har ingen slagretning å snu');return}
 const fh=hitAny(s);if(fh&&findEl(fh).k==='furn'&&(SEL.length<2||selHas(fh))){SEL=[fh];turnFurn([fh],e.shiftKey?-90:90);return}
 if(!SEL.length){const id=hitAny(s);if(!id){drag={type:'pan',last:s};return}SEL=[id]}
 const pivot=snap(s).p,one=selOne();
 if(one&&one.k==='wall'){const w=one.e,far=V.dist(w.a,pivot)>V.dist(w.b,pivot)?w.a:w.b;startRot(SEL,pivot,Math.atan2(far.y-pivot.y,far.x-pivot.x))}
 else act={type:'rotPick',ids:[...SEL],pivot};
 changed(true)}
cv.addEventListener('pointermove',e=>{const s=sp(e),pm=toM(s);shift=e.shiftKey;mouseM=pm;mouseS=s;
 if(lastOp&&lastOp.kind==='wall'&&V.dist(s,lastOp.s)>6)lastOp=null;
 if(drag)return moveDrag(e,s,pm);
 if(act)return moveAct(e,s,pm);
 hoverFor(s,pm);draw()});
function moveDrag(e,s,pm){
 if(drag.type==='d2grip'){d2GripMove(s);return}
 if(drag.type==='pan'){if(drag.s0&&V.dist(s,drag.s0)>4)drag.moved=true;view.ox+=s.x-drag.last.x;view.oy+=s.y-drag.last.y;drag.last=s;draw();return}
 if(drag.type==='band'){drag.s1=s;if(V.dist(s,drag.s0)>3)drag.moved=true;draw();return}
 if(!drag.moved){if(V.dist(s,drag.s0)<3)return;drag.moved=true;beginTx();
  if(drag.type==='wall'){drag.G=prepGroup([drag.w.id]);drag.n=V.perp(wdir(drag.w))}
  if(drag.type==='group')drag.G=prepGroup(drag.ids);
  if(drag.type==='grip')gripStart(drag)}
 if(drag.type==='end'){const r=snap(s,{from:drag.other,exclude:drag.ex,skipWalls:drag.skip});hover=r;drag.to=r.p;setEnd(drag.o,r.p)}
 if(drag.type==='wall'){let dl=V.sub(pm,drag.m0);if(!e.shiftKey)dl=V.mul(drag.n,V.dot(dl,drag.n));dl=rnd(dl);drag.dl=dl;applyGroup(drag.G,tr(dl))}
 if(drag.type==='group'){const r=snap(s,{from:drag.grab,exclude:drag.G.ex,skipWalls:drag.ids});hover=r;drag.dl=V.sub(r.p,drag.grab);applyGroup(drag.G,tr(drag.dl))}
 if(drag.type==='grip')gripMove(drag,s);
 if(drag.type==='lab'){const p=rnd(V.add(drag.p0,V.sub(pm,drag.m0)));if(drag.k==='room'){const r=ROOM(drag.id),g=r&&roomRegion(r);if(g)labArg(r,{x:p.x-g.label.x,y:p.y-g.label.y})}else{const f=FU(drag.id);if(f)labArg(f,furnLabFor(f,p))}}
 if(drag.type==='ridge')ridgeGripMove(drag,s);
 if(drag.type==='open'){placeOpening(drag.o,pm,Math.max(T(W(drag.o.wall)).t/2+300,30/view.s));const w=W(drag.o.wall),al=w&&openAlign(w,drag.o.offset,drag.o.width/2,drag.o.id);
  if(al)drag.o.offset=al.off;hover=al?{oguide:{a:al.guide,b:al.at}}:null}
 if(drag.type==='dim'){if(drag.m.kind==='lin')drag.m.off=dimOffFor(drag.m,pm);else drag.m.r=Math.max(100,Math.round(V.dist(pm,RP(drag.m.c))/10)*10)}
 if(txSnap)splitFollow(txSplit);changed(true)}
function moveAct(e,s,pm){
 if(act.type==='move'||act.type==='moveEnd'){const r=snap(s,{from:act.base,exclude:act.ex,skipWalls:act.skip});hover=r;applyMove(r.p)}
 else if(act.type==='rot'){const a=Math.atan2(pm.y-act.pivot.y,pm.x-act.pivot.x),st=(e.shiftKey?1:15)*D2R;let da=a-act.ang0;da=Math.atan2(Math.sin(da),Math.cos(da));applyRot(Math.round(da/st)*st);hover={p:act.pivot,kind:'pkt'}}
 else if(act.type==='rotPick')hover=snap(s);
 if(txSnap)splitFollow(txSplit);changed(true)}
/* Grep på et valgt dekke (0296_grip.js): drag={type:'grip', id, r (ring), i, op (move, add, edge), p0 (punktet som dras fra)}.
 Første bevegelse: beginTx, figuren blir frihånd (detach), og P er ringen slik den var. Hver bevegelse regner figuren på nytt fra P.
 Slipp: kontroll (minst tre hjørner, areal, krysser ikke seg selv), ellers forkastes endringen med melding. Ett angresteg (editShape). */
function gripDown(gh,s,mod){const g=gripEl(),P=g.R[gh.r].pts;
 if(gh.t==='v'){GSEL={id:gh.id,r:gh.r,i:gh.i,p:{...P[gh.i]}};drag={type:'grip',id:gh.id,r:gh.r,i:gh.i,op:'move',p0:{...P[gh.i]},s0:s,moved:false}}
 else{GSEL=null;drag={type:'grip',id:gh.id,r:gh.r,i:gh.i,op:mod?'edge':'add',p0:rp(gh.p),s0:s,moved:false}}
 changed(false)}
function gripStart(D){const f=findEl(D.id);if(!f)return;const G=GRIP[f.k];G.detach(f.e);const ring=G.rings(f.e)[D.r];if(!ring)return;
 D.P=ring.pts.map(p=>({x:p.x,y:p.y}));D.closed=ring.closed;if(D.op==='edge')D.n=edgeOut(D.P,D.closed,D.i);
 const skip=D.op==='move'?[D.i]:D.op==='edge'?[D.i,(D.i+1)%D.P.length]:[],other=f.k==='slab'?here('slabs').filter(x=>x.id!==D.id).flatMap(x=>{try{return slabOutline(x)||[]}catch(e){return[]}}):[];
 D.snapPts=[...D.P.filter((p,j)=>!skip.includes(j)),...other].map(p=>({x:p.x,y:p.y}))}
function gripMove(D,s){const f=findEl(D.id);if(!f||!D.P)return;const r=snap(s,{from:D.p0});let a;
 if(D.op==='edge'){D.d=r1(V.dot(V.sub(r.p,D.p0),D.n));a={d:D.d};D.to=rp(V.add(D.p0,V.mul(D.n,D.d)));hover={...r,p:D.to}}else{a={to:r.p};D.to=r.p;hover=r}
 const ed=gripEd(f),res=shapeResult(D.P,D.closed,D.op,D.i,a,GRIP[f.k].min,'',ed);GRIP[f.k].write(f.e,D.r,res.Q||(ed&&ed(D.P,D.op,D.i,a))||shapeEdit(D.P,D.closed,D.op,D.i,a))}
// a: endelig endring (skrevet tall), ellers der musa slapp
function gripEnd(D,a){const f=findEl(D.id);if(!f||!D.P){cancelTx();changed(false);return}const G=GRIP[f.k];
 if(!a)a=D.op==='edge'?{d:D.d||0}:{to:D.to||D.p0};
 const{Q,err}=shapeResult(D.P,D.closed,D.op,D.i,a,G.min,G.name,gripEd(f));
 if(err){cancelTx();GSEL=null;toast(err+'. Endringen er forkastet.');changed(false);return}
 if(Q.length===D.P.length&&Q.every((q,j)=>V.dist(q,D.P[j])<0.05)){cancelTx();changed(false);return}
 G.write(f.e,D.r,Q);
 // hjørnet som ble flyttet eller laget, er valgt, så Delete kan ta det bort
 if(D.op!=='edge'){const t=rp(a.to),R=G.rings(f.e)[D.r],j=R?R.pts.findIndex(q=>V.dist(q,t)<0.05):-1;GSEL=j>=0?{id:D.id,r:D.r,i:j,p:{...R.pts[j]}}:null}
 endTx('editShape',{id:D.id,...(D.r?{ring:D.r}:{}),op:D.op,i:D.i,...(D.op==='edge'?{d:a.d}:{to:rp(a.to)})});
 // gjentak med nytt tall (som etter Flytt og en veggende): samme hjørne i samme retning, eller kanten samme vei
 if(D.op==='edge'){if(Math.abs(a.d)>0.5)setLastOp(opGrip(D,{sg:a.d<0?-1:1}))}else{const v=V.sub(a.to,D.p0);if(V.len(v)>0.5)setLastOp(opGrip(D,{dir:V.norm(v)}))}}
function opGrip(D,o){return{kind:'move',what:D.op==='edge'?'kanten':'hjørnet',redo:L=>{
  const to=o.dir&&rp(V.add(D.p0,V.mul(o.dir,L))),args={id:D.id,...(D.r?{ring:D.r}:{}),op:D.op,i:D.i,...(D.op==='edge'?{d:r1(o.sg*L)}:{to})};
  run('editShape',args,{keepLast:true});setLastOp(opGrip(D,o));const f=findEl(D.id);
  if(to&&f){const R=GRIP[f.k].rings(f.e)[D.r],j=R?R.pts.findIndex(q=>V.dist(q,to)<0.05):-1;GSEL=j>=0?{id:D.id,r:D.r,i:j,p:{...R.pts[j]}}:null;changed(false)}}}}
// Klikk uten å dra: på et midtpunkt legges et nytt hjørne midt på kanten (og velges). Et hjørne er valgt allerede (gripDown).
function gripClick(D){if(D.op!=='add')return;const f=findEl(D.id);if(!f)return;try{run('editShape',{id:D.id,...(D.r?{ring:D.r}:{}),op:'add',i:D.i})}catch(e){return}
 const R=GRIP[f.k].rings(findEl(D.id).e)[D.r],j=R?R.pts.findIndex(q=>V.dist(q,D.p0)<0.05):-1;GSEL=j>=0?{id:D.id,r:D.r,i:j,p:{...R.pts[j]}}:null;changed(false)}
// Skrevet avstand mens et grep dras: hjørnet flyttes så langt i retningen musa peker (eller den låste), kanten så langt ut eller inn
function gripTyped(L,dirTo){const D=drag;let a;
 if(D.op==='edge')a={d:r1(L*((D.d||0)<0?-1:1))};
 else{const d=dirTo(D.p0,D.to||mouseM);if(V.len(d)<0.5){toast('Pek i retningen du vil dra, og skriv avstanden');return}a={to:rp(V.add(D.p0,V.mul(d,L)))}}
 drag=null;lockDir=null;lockFrom=null;lockBy=null;gripEnd(D,a)}
function gripHud(ty){const D=drag;if(!D.moved)return D.op==='edge'?'Dra for å flytte kanten':D.op==='add'?'Dra for å lage et nytt hjørne, eller slipp for å legge det midt på kanten':'Dra for å flytte hjørnet, eller slipp for å velge det';
 const v=D.op==='edge'?`Flytter kanten <b>${fmt(Math.abs(D.d||0))}</b> mm ${(D.d||0)<0?'innover':'utover'}`:`${D.op==='add'?'Nytt hjørne':'Flytter hjørnet'} <b>${fmt(D.to?V.dist(D.p0,D.to):0)}</b> mm`;
 return v+(ty||' · skriv avstand og trykk Enter')+(D.op==='edge'?'':' · Shift eller piltast låser retningen')+' · Esc avbryter'}
function gripHelp(){const g=gripEl();if(g&&g.k==='furn'&&furnShapeOf(g.e)==='rect')return`Rektangel: dra et hjørne for å endre bredde og dybde (det motsatte hjørnet står i ro), Ctrl og dra midt på en kant flytter kanten. Dra midt på en kant for et nytt hjørne (da blir det fri form). Dra inne i møbelet for å flytte det, dobbeltklikk for navn og mål.`;
 return`Dra et hjørne for å flytte det. Dra punktet midt på en kant for et nytt hjørne (klikk legger det midt på), Ctrl og dra flytter hele kanten. ${gripSel()?'Hjørnet er valgt: Delete tar det bort, Esc slipper det.':'Klikk et hjørne og trykk Delete for å ta det bort.'} Dra inne i ${g?.k==='sopen'?'hullet':g?.k==='furn'?'møbelet':'dekket'} for å flytte det, M flytter med basispunkt.`}
/* Grep i endene av mønet på en valgt fløy (takvisningen, 8. desember 2026, T5): drag={type:'ridge', id, e (a eller b), p0 (enden før), other (den andre enden)}.
 Festing som i verktøyet Mønelinje: midtpunktet av en vegg gir ref wm (følger veggen), ellers fritt punkt (fri), og en ende på en vegg på tvers
 festes til veggen (ridgeAttach). Piltast og Shift låser retningen fra den andre enden, et skrevet tall er lengden på mønelinjen. Ett angresteg (updateRoof). */
function ridgeGripEl(){if(sheetOn||act||rdraw||mainView!=='roof'||SEL.length!==1)return null;if(!(tool==='select'||(tool==='roof'&&TS.roof.ridge!=='draw')))return null;
 const r=ROOF(SEL[0]);return r&&r.ridge&&onLvl(r)?r:null}
function hitRidgeGrip(s){if(drag)return null;const r=ridgeGripEl();if(!r)return null;let best=null,bd=8;for(const e of['a','b']){const p=ridgePt(r.ridge[e]),d=V.dist(toS(p),s);if(d<bd){bd=d;best={id:r.id,e,p}}}return best}
function ridgeGripDown(g,s){const r=ROOF(g.id),o=g.e==='a'?'b':'a';drag={type:'ridge',id:g.id,e:g.e,p0:{...g.p},other:ridgePt(r.ridge[o]),s0:s,moved:false};hover={rgrip:g};changed(false)}
// punktet fra festingen: veggmidtpunkt (ref wm) bare når musa festet seg til midtpunktet, ellers fritt (fri:1, så det ikke hopper til et midtpunkt innen 50 mm)
const ridgeGripPt=r=>r.kind==='midt'&&r.wm?{x:r.p.x,y:r.p.y,ref:{wm:r.wm}}:{x:r.p.x,y:r.p.y,fri:1};
function ridgeGripMove(D,s){const r=snap(s,{from:D.other});hover={...r,rgrip:{id:D.id,e:D.e}};D.to=r.p;if(V.dist(r.p,D.other)<100){D.short=true;return}D.short=false;D.pt=ridgeGripPt(r);
 try{CMD.updateRoof({id:D.id,ridge:{[D.e]:D.pt}})}catch(e){}}
// pt: endelig punkt (skrevet lengde), ellers der musa slapp. Kommandoen kjøres på nytt fra modellen før draget, så angresteget er det samme som i API-et.
function ridgeGripEnd(D,pt){if(!pt&&(D.short||!D.pt)){cancelTx();toast('Mønelinjen må være minst 100 mm. Endringen er forkastet.');changed(false);return}pt=pt||D.pt;
 cancelTx();beginTx();try{CMD.updateRoof({id:D.id,ridge:{[D.e]:pt}})}catch(e){cancelTx();toast(e.message.replace(/[.\s]+$/,'')+'. Endringen er forkastet.');changed(false);return}
 endTx('updateRoof',{id:D.id,ridge:{[D.e]:pt}});const v=V.sub(ridgePt(ROOF(D.id).ridge[D.e]),D.other);if(!lastNoop&&V.len(v)>0.5)setLastOp(opRidgeLen(D.id,D.e,D.other,V.norm(v)))}
function opRidgeLen(id,e,other,dir){return{kind:'end',what:'lengden på mønet',redo:L=>{if(!(L>=100)){const m='Mønelinjen må være minst 100 mm';toast(m);throw new Error(m)}const p=rp(V.add(other,V.mul(dir,L)));
 run('updateRoof',{id,ridge:{[e]:{x:p.x,y:p.y,fri:1}}},{keepLast:true});setLastOp(opRidgeLen(id,e,other,dir))}}}
// Skrevet lengde mens enden dras: mønelinjen blir så lang, fra den andre enden i retningen musa peker (eller den låste)
function ridgeTyped(L,dirTo){const D=drag;if(!(L>=100)){toast('Mønelinjen må være minst 100 mm');return}const d=dirTo(D.other,D.to||mouseM);if(V.len(d)<0.5){toast('Pek i retningen du vil dra, og skriv lengden');return}
 const p=rp(V.add(D.other,V.mul(d,L)));drag=null;lockDir=null;lockFrom=null;lockBy=null;ridgeGripEnd(D,{x:p.x,y:p.y,fri:1});changed(false)}
function ridgeHud(ty){const D=drag;if(!D.moved)return'Dra enden av mønet. Den fester seg til midtpunktet av en vegg, vegger og andre mønelinjer.';
 return`Lengde på mønet <b>${fmt(D.to?V.dist(D.other,D.to):0)}</b> mm${ty||' · skriv lengden og trykk Enter'} · Shift eller piltast låser retningen · Esc avbryter`}
const ridgeHelp='Dra en ende av mønet for å flytte den (fester seg til midtpunktet av en vegg, vegger og andre mønelinjer). M flytter hele fløyen.';
// Møbel under musa: inntil nærmeste vegg (baksiden mot veggen) hvis det er slått på, ellers på snappunktet med valgt vinkel
// argumentene til addFurn fra verktøyet (et eget møbel får form, navn, farge og høyde over gulvet)
const furnArgs=()=>{const t=TS.furn,a={type:t.type,w:t.w,d:t.d,h:t.h};if(+t.z)a.z=+t.z;if(t.type==='egen'){a.shape=t.shape;if(String(t.name||'').trim())a.name=t.name;if(t.color)a.color=t.color}return a};
function furnGhost(s,pm){const t=TS.furn,wp=t.wall?furnAtWall(pm,t.w,t.d):null;if(wp)return wp;
 const r=snap(s);return{x:r.p.x,y:r.p.y,ang:+t.ang||0}}
const foundArgs=()=>{const t=TS.found,a={kind:t.kind};for(const k of Object.keys(FOUND_DEF))a[k]=t[k];return a};
const slabArgs=()=>{const t=TS.slab,a={kind:t.kind};for(const k of Object.keys(SLAB_DEF))if(t[k]!=null&&t[k]!=='')a[k]=t[k];if(t.edge==='auto')delete a.edge;return a};
let fdraw=null,foundMovePick=false;
// Avslutt frihåndstegningen: lukket for ringmur, såle, peler og dekker, åpen strek for stripemur
// quiet: avsluttet av Esc, høyreklikk eller bytte av verktøy, visning eller etasje. Figuren beholdes når det er nok punkter.
function finishFdraw(quiet){const fd=fdraw;fdraw=null;typed='';unlockArrow();if(!fd)return;const isSlab=tool==='slab',isHole=tool==='sopen',min=fdMin();
 // romskille: en åpen linje (eller lukket når den sluttet på første punkt). Verktøyet står, som veggkjeden.
 if(tool==='rsplit'){const P=fd.pts.filter((p,i,a)=>!i||V.dist(p,a[i-1])>=1);if(P.length<2){if(P.length||!quiet)toast('Romskillet trenger minst 2 punkter'+(quiet&&P.length?'. Punktet er forkastet.':''));draw();return}
  try{const id=run('addRoomSplit',{pts:P});if(!cmdNote){const rs=splitRooms(M.roomSplits.find(x=>x.id===id)).map(r=>roomTitle(r)||'rom');toast(rs.length>1?'Rommet er delt: '+rs.join(' og '):'Romskillet er tegnet',4000)}}catch(e){}draw();return}
 // like punkter etter hverandre, og et siste punkt oppå det første, tas bort
 const P=fd.pts.filter((p,i,a)=>!i||V.dist(p,a[i-1])>=1);if(min===3&&P.length>1&&V.dist(P[0],P[P.length-1])<1)P.pop();
 if(P.length<min){if(P.length||!quiet)toast(`${fdName()} trenger minst ${min} punkter${quiet&&P.length?'. Punktene er forkastet.':''}`);draw();return}
 if(min===3&&ringArea(P)<1e4){toast(`${fdName()} har ikke noe areal. Punktene er forkastet.`);draw();return}
 if(tool==='furn'){try{const id=run('addFurn',{...furnArgs(),shape:'poly',pts:P});SEL=[id];changed(false)}catch(e){}return}
 try{const id=isHole?run('addSlabOpening',{pts:P,purpose:TS.sopen.purpose}):isSlab?run('addSlab',{...slabArgs(),pts:P}):run('addFound',{...foundArgs(),pts:P});SEL=[id];changed(false)}catch(e){}}
const fdMin=()=>tool==='rsplit'||tool==='found'&&TS.found.kind==='stripe'?2:3;
const fdName=()=>tool==='furn'?'Møbelet':tool==='slab'?'Dekket':tool==='sopen'?'Utsparingen':tool==='rsplit'?'Romskillet':FOUND_KINDS[TS.found.kind];
// Klikk i frihånd: nytt punkt. Klikk på første punkt lukker. Klikk på siste punkt igjen (eller dobbeltklikk) avslutter.
// fdDone: når figuren nettopp ble fullført med et klikk, startes ikke en ny figur av klikk nummer to i et dobbeltklikk
let fdDone=null;
function fdClick(s){if(!fdraw&&fdDone&&performance.now()-fdDone.t<450&&V.dist(s,fdDone.s)<8)return;
 const fd=fdraw||(fdraw={pts:[]}),n=fd.pts.length,r=snap(s,{from:fd.pts[n-1]}),min=fdMin();
 // romskille: klikk på første punkt (etter minst 3) lukker linjen rundt en sone
 if(tool==='rsplit'&&n>=2&&V.dist(r.p,fd.pts[0])<1){if(n>=3){fd.pts.push({...fd.pts[0]});finishFdraw();fdDone={t:performance.now(),s}}else toast('Et lukket romskille trenger minst 3 hjørner');return}
 if(min===3&&n>=2&&V.dist(r.p,fd.pts[0])<1){if(n>=3){finishFdraw();fdDone={t:performance.now(),s}}else toast(fdName()+' trenger minst 3 hjørner før du lukker');return}
 if(n&&V.dist(r.p,fd.pts[n-1])<1){if(n>=min){finishFdraw();fdDone={t:performance.now(),s}}return}
 fd.pts.push(r.p);unlockArrow();typed='';draw()}
function hoverFor(s,pm){
 if(mainView==='d2'){d2Hover(s);return}
 // grep i endene av mønet på en valgt fløy (takvisningen)
 const rg=hitRidgeGrip(s);if(rg){hover={rgrip:rg};cv.style.cursor='move';return}if(hover&&hover.rgrip){hover=null;cv.style.cursor=tool==='select'?'default':tool==='move'?'move':'crosshair'}
 if(tool==='rsplit'){cv.style.cursor='crosshair';hover=snap(s,{from:fdraw&&fdraw.pts[fdraw.pts.length-1]});return}
 if(tool==='stair'){cv.style.cursor='crosshair';const r=snap(s,{from:stdraw&&!stdraw.q?stdraw.p:null});hover=r;const d=stairHover(r.p);if(d)hover.stair=d;return}
 if(tool==='sopen'&&(sodraw||TS.sopen.free||foundMovePick)){cv.style.cursor='crosshair';const last=sodraw?sodraw.a:fdraw&&fdraw.pts[fdraw.pts.length-1];hover=snap(s,{from:last});return}
 if(tool==='sopen'){const gh=hitGrip(s);if(gh){hover={grip:gh,sopenId:gh.id};cv.style.cursor=gh.t==='v'?'move':'copy';return}const so=hitSopen(pm);if(so){hover={sopenId:so.id};cv.style.cursor='move';return}const p=hitPost(pm);cv.style.cursor=p?'copy':'crosshair';hover=snap(s);return}
 if(tool==='slab'&&(TS.slab.free||foundMovePick)){cv.style.cursor='crosshair';const last=fdraw&&fdraw.pts[fdraw.pts.length-1];hover=snap(s,{from:last});return}
 if(tool==='slab'){const gh=hitGrip(s);if(gh){hover={grip:gh,slabId:gh.id};cv.style.cursor=gh.t==='v'?'move':'copy';return}const so=hitSopen(pm);if(so){hover={sopenId:so.id};cv.style.cursor='move';return}const sl=hitSlab(pm);if(sl){hover={slabId:sl.id};cv.style.cursor='move';return}cv.style.cursor='crosshair';hover=null;return}
 if(tool==='found'&&(TS.found.free||foundMovePick)){cv.style.cursor='crosshair';const last=fdraw&&fdraw.pts[fdraw.pts.length-1];hover=snap(s,{from:last});return}
 if(tool==='found'){const fo=hitFound(pm);if(fo){hover={foundId:fo.id};cv.style.cursor='move';return}cv.style.cursor='crosshair';
  // forhåndsvisningen viser bare det et klikk vil lage (ikke ringmur under vegger som ikke lukker et bygg)
  const h=hitWall(pm,8),k=TS.found.kind,fw=h&&foundWallsFor(h.w,k);hover=h&&!foundAt(h.w,k)&&(k==='stripe'||closedWalls(fw))?{found:{...foundArgs(),walls:fw.map(w=>w.id)}}:null;return}
 if(tool==='furn'){if(furnFd()||fdraw){cv.style.cursor='crosshair';hover=snap(s,{from:fdraw&&fdraw.pts[fdraw.pts.length-1]});return}const gh=hitGrip(s);if(gh){hover={grip:gh};cv.style.cursor=gh.t==='v'?'move':'copy';return}
  if(hitFurn(pm)){cv.style.cursor='move';hover=null;return}
  cv.style.cursor='crosshair';const g=furnGhost(s,pm),t=TS.furn;hover={furn:{type:t.type,shape:t.shape,...g,w:t.w,d:t.d}};return}
 if(tool==='wall')hover=snap(s,{from:chain?.from});
 else if(tool==='door'||tool==='window')hover=openHover(pm);
 else if(tool==='roof'&&TS.roof.ridge==='draw'){cv.style.cursor='crosshair';const r=snap(s,{from:rdraw&&!rdraw.b?rdraw.a:null});hover=r;
  if(rdraw){let w=null;if(rdraw.b){try{w=eaveW(rdraw,r.p)}catch(e){}}const d=ridgeDraft(rdraw.b||rPt(r),w);if(d)hover.roof=d}}
 else if(tool==='roof'){const h=hitWall(pm,8);hover=h?{roof:roofDraft(h.w.id)}:null}
 else if(['post','text','move','rotate'].includes(tool))hover=snap(s);
 else if(tool==='dim')hover=dimSt&&dimSt.p2?null:snap(s,{from:dimSt&&TS.dim.kind==='lin'?dimSt.p1:null});
 // Velg: romskillet under musa blir rødt (en tynn stiplet linje er ellers vanskelig å treffe)
 else if(tool==='select'){const gh=hitGrip(s);if(gh){hover={grip:gh};cv.style.cursor=gh.t==='v'?'move':'copy';return}cv.style.cursor='default';const id=hitAny(s),f=id&&findEl(id);hover=f&&f.k==='rsplit'?{splitId:id}:null}
 else hover=null}
// mister planen musa midt i et drag (vindusbytte o.l.), avbrytes draget, så tastene ikke venter på et slipp som aldri kommer
cv.addEventListener('lostpointercapture',()=>{if(!drag)return;if(dragging()&&txSnap)cancelTx();drag=null;lockDir=null;lockFrom=null;lockBy=null;changed(false)});
cv.addEventListener('pointerup',()=>{if(!drag)return;const D=drag;drag=null;
 if(D.type==='pan'){if(D.rc&&!D.moved)rightClick();return}
 if(D.type==='d2grip'){d2GripEnd(D);return}
 if(D.type==='band'){if(D.moved){const a=toM(D.s0),b=toM(D.s1),R={x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),y0:Math.min(a.y,b.y),y1:Math.max(a.y,b.y)},ids=bandSelect(R,D.s1.x<D.s0.x);
   if(D.mode==='replace')SEL=ids;else if(D.mode==='add')SEL=[...new Set([...D.base,...ids])];else if(D.mode==='sub'){const I=new Set(ids);SEL=D.base.filter(x=>!I.has(x))}
   else{const s2=new Set(D.base);ids.forEach(x=>s2.has(x)?s2.delete(x):s2.add(x));SEL=[...s2]}}
  else if(D.mode==='replace')SEL=[];changed(false);return}
 if(D.type==='grip'&&!D.moved)gripClick(D);
 if(D.moved){
  if(D.type==='end'){endTx('moveEndpoint',{id:D.w.id,end:D.e,to:D.to});const v=V.sub(D.to,D.other);if(V.len(v)>1)setLastOp(opEndLen(D.w.id,D.e,D.other,V.norm(v)))}
  if(D.type==='wall'){endTx('moveSelection',{ids:[D.w.id],dx:D.dl.x,dy:D.dl.y});if(V.len(D.dl)>0.5)setLastOp(opMove([D.w.id],V.norm(D.dl)))}
  if(D.type==='group'){endTx('moveSelection',{ids:D.ids,dx:r1(D.dl.x),dy:r1(D.dl.y)});if(V.len(D.dl)>0.5)setLastOp(opMove(D.ids,V.norm(D.dl)))}
  if(D.type==='grip')gripEnd(D);
  if(D.type==='ridge')ridgeGripEnd(D);
  if(D.type==='open')endTx('updateOpening',{id:D.o.id,wall:D.o.wall,offset:D.o.offset});
  if(D.type==='lab'){const o=D.k==='room'?ROOM(D.id):FU(D.id);endTx(D.k==='room'?'updateRoom':'updateFurn',{id:D.id,lab:o&&o.lab?{...o.lab}:''})}
  if(D.type==='dim')endTx('updateDim',D.m.kind==='lin'?{id:D.m.id,off:D.m.off}:{id:D.m.id,r:D.m.r})}
 if(tool==='select')hover=null;lockDir=null;lockFrom=null;lockBy=null;draw()});
/* ================= Tekstvindu: dobbeltklikk på tekst endrer den der den står ================= */
// fields: [{k, label, v, num, wide}]. Enter eller klikk utenfor lagrer, Esc avbryter.
function textEd(cx,cy,title,fields,save){closeTextEd(false);const d=document.createElement('div');d.id='txEd';
 d.innerHTML=`<b>${esc(title)}</b>${fields.map((f,i)=>f.multi?`<label>${esc(f.label)}<textarea data-i="${i}" rows="${Math.min(8,Math.max(2,String(f.v??'').split('\n').length))}" style="width:260px">${esc(String(f.v??''))}</textarea></label>`:`<label>${esc(f.label)}<input data-i="${i}"${f.color?' type="color"':''}${f.num?' class="num" inputmode="decimal"':''}${f.ph?` placeholder="${esc(f.ph)}"`:''} value="${esc(String(f.v??''))}"${f.wide?' style="width:260px"':''}></label>`).join('')}<span class="muted">Enter lagrer${fields.some(f=>f.multi)?', Shift+Enter gir ny linje':''}, Esc avbryter</span>`;
 document.body.appendChild(d);const r=d.getBoundingClientRect(),x=Math.max(8,Math.min(innerWidth-r.width-8,cx-r.width/2)),y=Math.max(8,Math.min(innerHeight-r.height-8,cy-r.height-14));d.style.left=x+'px';d.style.top=y+'px';
 // uendret: ingenting lagres (og det blir ikke noe tomt angresteg)
 // tall sammenlignes som tall (2,5 er det samme som 2.5)
 const same=(f,v)=>{if(!f.num)return v===String(f.v??'');try{return numIn(v)===+f.v}catch(e){return false}};
 const ins=[...d.querySelectorAll('input,textarea')];textEd.cur={d,t0:performance.now(),cx,cy,ok:()=>{const vals={};fields.forEach((f,i)=>vals[f.k]=ins[i].value);if(fields.every((f,i)=>same(f,ins[i].value)))return;try{save(vals)}catch(er){toast(er.message)}}};
 // Ctrl+S, Ctrl+O og Ctrl+P lagrer teksten og går videre til programmet (lagre, åpne, PDF)
 // Tab går rundt mellom feltene i vinduet, så fokus ikke havner bak det
 ins.forEach((i,k)=>i.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&['s','o','p'].includes(e.key.toLowerCase())){closeTextEd(true);return}
  if(e.key==='Tab'){e.preventDefault();const n=ins[(k+(e.shiftKey?-1:1)+ins.length)%ins.length];n.focus();if(n.type!=='color')n.select()}
  else if(e.key==='Enter'&&!(e.shiftKey&&i.tagName==='TEXTAREA')){e.preventDefault();closeTextEd(true)}else if(e.key==='Escape'){e.preventDefault();closeTextEd(false)}e.stopPropagation()});
 // klikk på tittelen eller teksten i vinduet tar ikke fokus fra feltet
 d.addEventListener('mousedown',e=>{if(e.target.tagName!=='INPUT'&&e.target.tagName!=='TEXTAREA'&&e.target.tagName!=='LABEL')e.preventDefault()});
 setTimeout(()=>{ins[0].focus();if(ins[0].select)ins[0].select()},0)}
// Har feltene i tekstvinduet likevel mistet fokus, lukker Esc vinduet og Enter lagrer, i stedet for at tastene går til tegningen bak
addEventListener('keydown',e=>{const c=textEd.cur;if(!c||c.d.contains(document.activeElement))return;
 if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();e.stopPropagation();closeTextEd(e.key==='Enter');return}
 if(e.key==='Tab'){e.preventDefault();e.stopPropagation();const i=c.d.querySelector('input,textarea');if(i){i.focus();i.select()}}},true);
function closeTextEd(saveIt){const c=textEd.cur;if(!c)return;textEd.cur=null;c.d.remove();if(saveIt)c.ok()}
// klikk utenfor lagrer og lukker, men ikke andre klikk i dobbeltklikket som åpnet vinduet
// Klikket som lukker, brukes ikke til noe annet (det skal ikke lage en ny tekst der man klikket). Knapper virker fortsatt (click).
addEventListener('pointerdown',e=>{const c=textEd.cur;if(!c||c.d.contains(e.target))return;if(performance.now()-c.t0<450&&Math.hypot(e.clientX-c.cx,e.clientY-c.cy)<8){e.preventDefault();e.stopPropagation();return}closeTextEd(true);if(e.target.closest&&e.target.closest('#plan,#sheetWrap'))e.stopPropagation()},true);
// tomt felt er ikke 0
const numIn=v=>{const t=String(v).replace(',','.').replace(/\s/g,''),n=+t;if(t===''||!isFinite(n))throw new Error('Skriv et tall');return n};
// romteksten i planen (nummer og navn, areal under)
function hitRoomLabel(s){for(const r of here('rooms')){const g=roomRegion(r);if(!g)continue;const q=toS(roomLabelAt(r,g)),px=Math.max(10,Math.min(18,220*view.s)),w=Math.max(40,(roomTitle(r)||'Rom').length*px*0.33);
 if(Math.abs(s.x-q.x)<w&&s.y>q.y-px*1.2&&s.y<q.y+px*1.2)return r}return null}
// Tekst som kan dras: navnet på et møbel som er valgt (alene), eller romteksten. Romteksten går foran møbler, trapper og dekker under den
// (det er da den trenger å flyttes), men ikke foran vegger, dører, vinduer, stolper, tekst og mål. {k, id, p} eller null.
function hitLabel(s){if(mainView!=='plan')return null;const one=selOne();
 if(one&&one.k==='furn'&&furnLabelOn(one.e)){const f=one.e,px=Math.min(14,150*view.s),c=toS(furnLabelAt(f)),a=furnLabelAng(f)*D2R,dx=s.x-c.x,dy=s.y-c.y,u=dx*Math.cos(a)-dy*Math.sin(a),v=dx*Math.sin(a)+dy*Math.cos(a);
  if(px>=6&&Math.abs(u)<furnName(f).length*px*0.3+4&&Math.abs(v)<px*0.8)return{k:'furn',id:f.id,p:furnLabelAt(f)}}
 const r=hitRoomLabel(s);if(!r)return null;const id=hitAny(s),k=id&&findEl(id)?.k;if(id&&id!==r.id&&!['room','furn','stair','sopen','found','slab'].includes(k))return null;return{k:'room',id:r.id,p:roomLabelAt(r,roomRegion(r))}}
function editAt(s,cx,cy){const pm=toM(s),dm=hitDim(s);
 if(mainView==='roof'){const rf=hitRoof(s)||here('roofs').find(r=>inRoof(pm,r));if(rf&&rf.kind!=='flat'){SEL=[rf.id];changed(false);textEd(cx,cy,ROOF_KINDS[rf.kind],[{k:'p',label:'Takvinkel (°)',v:rf.pitch,num:1}],o=>run('updateRoof',{id:rf.id,pitch:numIn(o.p)}));return true}return false}
 if(dm&&dm.kind==='lin'){SEL=[dm.id];changed(false);const g=linGeom(dm);textEd(cx,cy,'Mål (styrende)',[{k:'v',label:'Lengde (mm)',v:Math.round(g.val),num:1}],o=>run('setDimValue',{id:dm.id,value:numIn(o.v)}));return true}
 if(dm){SEL=[dm.id];changed(false);const g=angGeom(dm);textEd(cx,cy,'Vinkelmål',[{k:'v',label:'Vinkel (°)',v:Math.round(g.val*10)/10,num:1}],o=>run('setDimValue',{id:dm.id,value:numIn(o.v)}));return true}
 const tx=hitText(pm);if(tx){SEL=[tx.id];changed(false);textEd(cx,cy,'Tekst',[{k:'s',label:'Tekst',v:tx.s,wide:1},{k:'h',label:'Høyde (mm)',v:tx.h,num:1}],o=>run('updateText',{id:tx.id,s:o.s,h:numIn(o.h)}));return true}
 const fu=(tool==='select'||tool==='furn')&&hitFurn(pm);if(fu){SEL=[fu.id];changed(false);furnEd(fu,cx,cy);return true}
 const rm=hitRoomLabel(s)||(tool==='select'&&!hitWall(pm,2)&&(()=>{const g=regionAt(pm);return g&&here('rooms').find(x=>roomRegion(x)===g)})());
 if(rm){SEL=[rm.id];changed(false);textEd(cx,cy,'Rom',[{k:'nr',label:'Nummer',v:rm.nr},{k:'name',label:'Navn',v:rm.name||rm.func||'',wide:1}],o=>run('updateRoom',{id:rm.id,nr:o.nr,name:o.name}));return true}
 const rf=hitRoof(s)||(mainView==='roof'&&here('roofs').find(r=>inRoof(pm,r)));
 if(rf&&rf.kind!=='flat'){SEL=[rf.id];changed(false);textEd(cx,cy,ROOF_KINDS[rf.kind],[{k:'p',label:'Takvinkel (°)',v:rf.pitch,num:1}],o=>run('updateRoof',{id:rf.id,pitch:numIn(o.p)}));return true}
 return false}
// Tekstvinduet for et møbel (dobbeltklikk): navn, mål, høyde over gulvet, dreining og farge. Bare det som er endret, sendes til updateFurn.
function furnEd(f,cx,cy){const F=[{k:'name',label:'Navn',v:f.name||'',wide:1,ph:FURN[f.type]?FURN[f.type].name:''},{k:'w',label:furnShapeOf(f)==='oval'?'Bredde, diameter (mm)':'Bredde (mm)',v:r1(f.w),num:1},{k:'d',label:'Dybde (mm)',v:r1(f.d),num:1},
  {k:'h',label:'Høyde (mm)',v:r1(f.h),num:1},{k:'z',label:'Høyde over gulvet (mm)',v:r1(+f.z||0),num:1},{k:'ang',label:'Dreining (°)',v:r1(+f.ang||0),num:1},{k:'color',label:'Farge',v:furnColor(f),color:1}];
 textEd(cx,cy,furnName(f),F,o=>{const a={id:f.id};for(const q of F){const v=o[q.k];if(q.num){const n=numIn(v);if(n!==+q.v)a[q.k]=n}else if(v!==String(q.v))a[q.k]=v}
  if(Object.keys(a).length>1)run('updateFurn',a)})}
cv.addEventListener('dblclick',e=>{if(mainView==='d2'){d2Dbl();return}if(tool==='roof'&&TS.roof.ridge==='draw'){if(rdraw&&rdraw.b)finishRidge(null,sp(e));else ridgeDrop();return}if(tool==='wall'){chain=null;unlockArrow();draw();return}if(fdraw&&fdAny()){if(fdraw.pts.length<2){fdraw=null;typed='';unlockArrow();
  // Inventar med fri form: dobbeltklikk på et møbel (punktet fra første klikk forkastes) åpner tekstvinduet for det
  if(furnFd())editAt(sp(e),e.clientX,e.clientY);draw();return}finishFdraw();return}if(fdraw||act||chain)return;const s=sp(e);
 // første klikk i dobbeltklikket kan ha startet et mål: det glemmes når tekstvinduet åpnes
 if(!['select','text','dim','room','roof','furn'].includes(tool)&&mainView!=='roof')return;if(editAt(s,e.clientX,e.clientY)&&dimSt){dimSt=null;draw()}});
cv.addEventListener('wheel',e=>{e.preventDefault();const s=sp(e),k=Math.exp(-e.deltaY*0.0015),m=toM(s);view.s=Math.max(0.002,Math.min(3,view.s*k));view.ox=s.x-m.x*view.s;view.oy=s.y+m.y*view.s;draw()},{passive:false});
// Hovedvisninger: plan, fundament, dekker, tak og tegningsark. Hver har sine verktøy i paletten på siden.
const VIEW_NAMES={plan:'Plan',found:'Fundament',slab:'Dekker',roof:'Tak',d2:'2D-tegning',sheet:'Tegningsark'},VIEW_OF={found:'found',slab:'slab',sopen:'slab',roof:'roof'};
let prevView='plan';
const palHas=(v,t)=>!!document.querySelector(`#tools [data-t="${t}"][data-in~="${v}"]`);
// Det som kan velges i hver visning: i fundament-, dekke- og takvisningen bare det visningen viser
const VIEW_KINDS={found:['found'],slab:['slab','sopen'],roof:['roof','post'],d2:['d2']};
const selectableIn=(v,id)=>{const f=findEl(id),k=f?.k;if(!k)return false;if(v==='d2')return k==='d2'&&f.e.dwg===curDwg;return VIEW_KINDS[v]?VIEW_KINDS[v].includes(k):!['found','slab','annot','d2'].includes(k)};
function setTool(t){d2Flush();if(sheetOn&&t!=='select')showSheets(false);if(act)cancelAct();if(fdraw)finishFdraw(true);if(ridgeDrop())toast('Mønelinjen er forkastet');foundMovePick=false;dimSt=null;stdraw=null;sodraw=null;tool=t;
 // fundamentet hører til 1. etasje: fundamentvisningen viser alltid den
 if(t==='found'&&curLvl!==L0()){curLvl=L0();SEL=SEL.filter(id=>findEl(id)?.k==='found');renderLevels();toast('Fundamentet hører til '+LVL(L0()).name+', som vises nå')}
 lockDir=null;lockFrom=null;lockBy=null;chain=null;typed='';hover=null;lastOp=null;d2copy=false;
 if(!sheetOn){const was=mainView;mainView=VIEW_OF[t]||(palHas(mainView,t)?mainView:'plan');d2ViewSwap(was,mainView);SEL=SEL.filter(id=>selectableIn(mainView,id))}
 cv.style.cursor=t==='select'?'default':t==='move'?'move':'crosshair';syncPal();renderProps();draw()}
function setMainView(v){if(!VIEW_NAMES[v])return;if(v==='sheet'){if(!sheetOn)showSheets(true);return}
 if(sheetOn)showSheets(false);if(v==='d2'&&!DWG(curDwg))curDwg=M.drawings[0]?.id||null;const was=mainView;mainView=v;d2ViewSwap(was,v);setTool(v==='plan'||v==='d2'?'select':v)}
function syncPal(){const v=mainView,fk=VIEW_OF[tool]&&TS[tool];$('#palT').textContent=v==='sheet'?'Ark':VIEW_NAMES[v];
 document.querySelectorAll('#tools [data-in]').forEach(b=>b.hidden=!b.dataset.in.split(' ').includes(v));
 document.querySelectorAll('#tools [data-t]').forEach(b=>b.classList.toggle('on',!sheetOn&&b.dataset.t===tool));
 document.querySelectorAll('#tools [data-k]').forEach(b=>{const[t,k]=b.dataset.k.split(':');b.classList.toggle('on',!sheetOn&&(k==='ridge'?TS.roof.ridge==='draw':TS[t].kind===k)&&(tool===t||v===t))});
 document.querySelectorAll('#tools [data-free]').forEach(b=>b.classList.toggle('on',!!(fk&&fk.free)));
 document.querySelectorAll('#tools [data-fm]').forEach(b=>b.classList.toggle('on',foundMovePick||!!(act&&act.type==='move'&&fdOn())));
 document.querySelectorAll('#tools [data-sa]').forEach(b=>{const a=b.dataset.sa;b.classList.toggle('on',sheetOn&&(a==='sel'?!ANN.mode:ANN.mode===a))});
 document.querySelectorAll('#modes [data-mv]').forEach(b=>{const on=b.dataset.mv===v;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)})}
// Tab (Shift+Tab bakover): bytt type i verktøyet som er i bruk. Samme tast i alle verktøy som har flere typer.
let winPreset=-1;
const DIM_CYCLE={auto:'Mål: automatisk retning',h:'Mål: vannrett',v:'Mål: loddrett',a:'Mål: langs punktene',ang:'Mål: vinkel'};
const CYCLE={
 wall:()=>({get:()=>TS.wall.type,set:v=>{TS.wall.type=v},vals:Object.keys(M.types),name:v=>M.types[v].name}),
 door:()=>({get:()=>TS.door.door.style,set:v=>{TS.door.door.style=v},vals:Object.keys(DOOR_STYLES),name:v=>DOOR_STYLES[v]}),
 window:()=>({get:()=>{const w=TS.window.win,i=WIN_PRESETS.findIndex(p=>Object.entries(p.win).every(([k,x])=>w&&w[k]===x));return String(i<0?winPreset:i)},set:v=>{winPreset=+v;Object.assign(TS.window.win,clone(WIN_PRESETS[+v].win))},vals:WIN_PRESETS.map((_,i)=>String(i)),name:v=>WIN_PRESETS[+v].name}),
 roof:()=>({get:()=>TS.roof.kind,set:v=>{TS.roof.kind=v},vals:Object.keys(ROOF_KINDS),name:v=>ROOF_KINDS[v]}),
 post:()=>({get:()=>TS.post.kind,set:v=>{TS.post.kind=v},vals:['post','pipe'],name:v=>v==='pipe'?'Pipe':'Stolpe'}),
 found:()=>({get:()=>TS.found.kind,set:v=>{TS.found.kind=v},vals:Object.keys(FOUND_KINDS),name:v=>FOUND_KINDS[v]}),
 slab:()=>({get:()=>TS.slab.kind,set:v=>{TS.slab.kind=v},vals:Object.keys(SLAB_KINDS),name:v=>SLAB_KINDS[v]}),
 dim:()=>({get:()=>TS.dim.kind==='ang'?'ang':TS.dim.mode,set:v=>{if((v==='ang')!==(TS.dim.kind==='ang'))dimSt=null;if(v==='ang')TS.dim.kind='ang';else{TS.dim.kind='lin';TS.dim.mode=v}},vals:Object.keys(DIM_CYCLE),name:v=>DIM_CYCLE[v]}),
 furn:()=>({get:()=>TS.furn.type,set:v=>pickFurn(v),vals:Object.keys(FURN),name:v=>FURN[v].name}),
 stair:()=>({get:()=>TS.stair.kind,set:v=>{const o=STAIR_KIND[TS.stair.kind]||STAIR_KIND.straight;if(+TS.stair.w===o.w)TS.stair.w=STAIR_KIND[v].w;TS.stair.kind=v;stdraw=null;typed=''},vals:Object.keys(STAIR_KINDS),name:v=>STAIR_KINDS[v]+', bredde '+fmt(TS.stair.kind===v?TS.stair.w:STAIR_KIND[v].w)+' mm'}),
 sopen:()=>({get:()=>TS.sopen.purpose,set:v=>{TS.sopen.purpose=v},vals:Object.keys(SOPEN_PURPOSE),name:v=>SOPEN_PURPOSE[v]}),
 text:()=>({get:()=>String(TS.text.h),set:v=>{TS.text.h=+v},vals:['150','250','350','500'],name:v=>'Teksthøyde '+v+' mm'})};
function cycleType(dir=1){
 // ett element valgt (i Velg, eller i fundament- og dekkevisningen uten frihånd): bytt typen på det valgte
 const one=selOne();if(one&&!fdraw&&(tool==='select'||(fdOn()&&!TS[tool].free&&(one.k===tool||(tool==='slab'&&one.k==='sopen'))))&&cycleSel(one,dir))return;
 const c=CYCLE[tool]&&CYCLE[tool]();if(!c){toast(tool==='select'?'Tab bytter type på det som er valgt, eller i verktøyet du tegner med':'Tab bytter type i verktøy med flere typer');return}
 const v=nextOf(c.vals,c.get(),dir);c.set(v);
 // i fundament- og dekkevisningen gjelder Tab det neste du tegner: fjern markeringen så panelet viser innstillingene for nytt
 if(fdOn())SEL=[];toast(c.name(v)+' (Tab for neste)');syncPal();renderProps();draw();if(rdraw)refreshHover()}
// Tab på valgt element: neste type, som én kommando som kan angres
function cycleSel(one,dir){const e=one.e,id=e.id,say=t=>toast(t+' (Tab for neste, Ctrl+Z angrer)');let v;
 switch(one.k){
  // typer som ikke lukker rom (levegg, gjerde, halvvegg) hoppes over, ellers slås rommene sammen og mister navnet underveis. Velg dem i panelet.
  case'wall':{const sk=k=>M.types[k].skjerm&&!M.types[e.type]?.skjerm;v=nextOf(Object.keys(M.types).filter(k=>!sk(k)),e.type,dir);run('updateWall',{id,type:v});say(M.types[v].name);return true}
  case'open':if(e.kind==='door'){v=nextOf(Object.keys(DOOR_STYLES),e.door?.style||'tett',dir);run('updateOpening',{id,door:{style:v}});say(DOOR_STYLES[v]);return true}
   {const cur=WIN_PRESETS.findIndex(p=>Object.entries(p.win).every(([k,x])=>e.win&&e.win[k]===x)),i=(((cur<0?(dir>0?-1:0):cur)+dir)%WIN_PRESETS.length+WIN_PRESETS.length)%WIN_PRESETS.length;
    run('updateOpening',{id,win:clone(WIN_PRESETS[i].win)});say(WIN_PRESETS[i].name);return true}
  case'roof':v=nextOf(Object.keys(ROOF_KINDS),e.kind,dir);run('updateRoof',{id,kind:v});say(ROOF_KINDS[v]+(cmdNote?'. '+cmdNote.replace(/[.\s]+$/,''):''));return true;
  case'slab':v=nextOf(Object.keys(SLAB_KINDS),e.kind,dir);run('updateSlab',{id,kind:v});say(SLAB_KINDS[v]);return true;
  case'found':if(isFree(e)&&e.kind==='stripe'&&e.paths.every(p=>p.length<3)){toast('En stripemur med to punkter kan ikke bli en annen type. Tegn den på nytt på frihånd.');return true}
   v=nextOf(Object.keys(FOUND_KINDS),e.kind,dir);run('updateFound',{id,kind:v});say(FOUND_KINDS[v]);return true;
  case'dim':if(e.kind!=='lin')return false;v=nextOf(['h','v','a'],e.mode||'a',dir);run('updateDim',{id,mode:v});say('Mål: '+DIM_WORDS[v].toLowerCase());return true;
  case'post':v=e.kind==='pipe'?'post':'pipe';run('updatePost',{id,kind:v});say(v==='pipe'?'Pipe':'Stolpe');return true;
  case'text':v=nextOf([150,250,350,500],e.h,dir);run('updateText',{id,h:v});say('Teksthøyde '+v+' mm');return true;
  // et eget møbel bytter form (rektangel, rund eller oval, fri form), bibliotekets møbler bytter type (ikke til eget møbel)
  case'furn':if(e.type==='egen'){v=nextOf(Object.keys(FURN_SHAPES),furnShapeOf(e),dir);run('updateFurn',{id,shape:v});say(FURN_SHAPES[v]);return true}
   v=nextOf(Object.keys(FURN).filter(k=>k!=='egen'),e.type,dir);run('updateFurn',{id,type:v});say(FURN[v].name);return true;
  // trapp: neste type som går (en utvendig trapp i 2. etasje eller en trapp med repos med for få opptrinn hoppes over)
  case'stair':{const K=Object.keys(STAIR_KINDS);v=e.kind;for(let i=0;i<K.length;i++){v=nextOf(K,v,dir);if(v===e.kind)break;try{run('updateStair',{id,kind:v});say(STAIR_KINDS[v]);return true}catch(er){}}toast('Fant ingen annen trappetype som passer her');return true}
  case'stair':toast('Bare rett trapp finnes ennå. Svingte trapper kommer senere.');return true;
  case'sopen':v=nextOf(Object.keys(SOPEN_PURPOSE),e.purpose||'annet',dir);run('updateSlabOpening',{id,purpose:v});say(SOPEN_PURPOSE[v]);return true}
 return false}
// S: det andre valget i verktøyet (side, hengsel, mønets retning, form, frihånd), for det som tegnes eller det som er valgt
const JUST_NAMES={C:'senterlinje',L:'venstre flate',R:'høyre flate'};
function doorPos(h,s){return`hengsel ${h==='R'?'høyre':'venstre'}, slår mot side ${s>=0?1:2}`}
function sideKey(){const one=selOne();
 if(tool==='select'&&one){const e=one.e;
  if(one.k==='open'&&isGap(e)){toast(GAP_TURN+'. Tab bytter dørtype.');return}
  if(one.k==='open'&&e.kind==='door'){rotDoor(e);const o=O(e.id);toast('Dør: '+doorPos(o.hand,o.swing)+' (S for neste)');return}
  if(one.k==='open'){const nh=e.hand==='L'?'R':'L';run('updateOpening',{id:e.id,hand:nh});toast('Vindu: hengsler '+(nh==='R'?'høyre':'venstre')+', sett utenfra');return}
  if(one.k==='roof'){if(e.kind==='flat'){toast('Flatt tak har ingen mønretning');return}
   // fløy med mønelinje: S snur høy side på pulttak, saltaket følger mønelinjen
   if(e.ridge){if(e.kind==='shed'){run('updateRoof',{id:e.id,hi:e.hi?0:1});toast('Pulttaket er snudd (S for neste)')}else toast('Mønet på en fløy følger mønelinjen. Dra endene av mønet, eller drei fløyen med Q.');return}if(e.kind==='shed'&&e.hi)run('updateRoof',{id:e.id,hi:0});else run('updateRoof',{id:e.id,turn:true,...(e.kind==='shed'?{hi:1}:{})});toast(e.kind==='shed'?'Pulttaket er snudd (S for neste)':'Mønet er dreid 90°');return}
  if(one.k==='post'){if(e.kind==='pipe')run('updatePost',{id:e.id,sq:e.sq?0:1});else run('updatePost',{id:e.id,round:e.round?0:1});const p=POST(e.id);toast((p.kind==='pipe'?'Pipe':'Stolpe')+': '+((p.kind==='pipe'?p.sq:!p.round)?'firkantet':'rund'));return}
  if(one.k==='furn'){turnFurn([e.id],180);toast('Møbelet er snudd 180°');return}
  if(one.k==='stair'){if(e.kind==='ute'){toast('En utvendig trapp kan ikke snus, plattformen ligger alltid øverst. Q dreier den.');return}try{run('updateStair',{id:e.id,turn:1})}catch(er){return}toast('Trappen er snudd, samme fotavtrykk (S for neste)');return}
  toast('S snur dør, vindu, tak, stolpe, pipe, møbel og trapp som er valgt');return}
 switch(tool){
  case'wall':TS.wall.just=nextOf(['C','L','R'],TS.wall.just);toast('Klikklinje: '+JUST_NAMES[TS.wall.just]+' (S for neste)');break;
  case'door':{if(TS.door.door.style==='aapning'){toast('Åpning uten dør har ingen hengsel eller slag. Tab bytter dørtype.');break}const i=SW.findIndex(([h,s])=>h===TS.door.hand&&s===(TS.door.swing>=0?1:-1)),[h,s]=SW[(i+1)%4];TS.door.hand=h;TS.door.swing=s;toast('Dør: '+doorPos(h,s)+' (S for neste)');break}
  case'window':TS.window.hand=TS.window.hand==='L'?'R':'L';toast('Vindu: hengsler '+(TS.window.hand==='L'?'venstre':'høyre')+', sett utenfra');break;
  // S går rundt: mønet langs, mønet på tvers, tegn mønelinje (pulttak også høy side, flatt tak bare klikk på vegg eller mønelinje)
  case'roof':{const t=TS.roof;if(t.ridge==='draw'){ridgeDrop();t.ridge='long';t.hi=1}else if(t.kind==='flat')t.ridge='draw';else if(t.kind==='shed'&&t.hi)t.hi=0;else{t.hi=1;t.ridge=t.ridge==='long'?'short':'draw'}
   toast(t.ridge==='draw'?ROOF_KINDS[t.kind]+': tegn mønelinje (S for neste)':t.kind==='flat'?'Flatt tak: klikk på en vegg (S for mønelinje)':(t.kind==='shed'?'Pulttak: ':'Saltak: ')+'mønet langs '+(t.ridge==='long'?'lengste':'korteste')+' side'+(t.kind==='shed'?', høy side '+(t.hi?1:2):'')+' (S for neste)');break}
  case'post':{const t=TS.post;if(t.kind==='pipe')t.sq=t.sq?0:1;else t.round=t.round?0:1;toast((t.kind==='pipe'?'Pipe: ':'Stolpe: ')+((t.kind==='pipe'?t.sq:!t.round)?'firkantet':'rund'));break}
  // fri form tegnes hjørne for hjørne: inntil vegg gjelder ikke der, og valget endres ikke i det skjulte
  case'furn':if(furnFd()){toast('Fri form tegnes hjørne for hjørne, så S (inntil vegg) gjelder ikke her. Tab bytter møbel.');break}TS.furn.wall=TS.furn.wall?0:1;toast(TS.furn.wall?'Møbelet legges inntil nærmeste vegg':'Møbelet legges fritt med valgt vinkel');break;
  case'stair':TS.stair.just=nextOf(['C','L','R'],TS.stair.just);toast('Klikket er '+{C:'midt på første opptrinn',L:'venstre kant av første opptrinn',R:'høyre kant av første opptrinn'}[TS.stair.just]+' (S for neste)');refreshHover();break;
  case'found':case'slab':case'sopen':{const t=TS[tool];sodraw=null;if(t.free&&fdraw)finishFdraw(true);t.free=t.free?0:1;toast(t.free?'Frihånd på: klikk hjørnene':'Frihånd av: klikk på vegger, eller klikk for å velge');break}
  default:toast('S bytter side eller måte: klikklinje (vegg), hengsel og slag (dør), hengselside (vindu), mønets retning (tak), form (stolpe, pipe), inntil vegg (inventar), side av trappen og frihånd (fundament, dekke, utsparing)');return}
 syncPal();renderProps();draw()}
// Tak som allerede ligger over bygget veggen hører til (i etasjen som vises)
// (en skjermvegg hører til bygget den står inntil)
function roofOver(w){const m=V.mul(V.add(w.a,w.b),0.5),bw=foundWallsFor(w,'ring').map(x=>x.id);
 return here('roofs').find(r=>(r.walls||[]).some(id=>id===w.id||bw.includes(id))||(()=>{try{return inPoly(m,roofOutline(roofFrame(r)))}catch(e){return false}})())}
// Fundament (av type k) eller dekke (i etasjen som vises) som alt finnes under bygget veggen hører til, også på frihånd.
// foundCovers(f,g,w) gjelder både fundament og dekke: 0 dekker ikke bygget g, 1 dekker hele, 2 dekker bare en del (bygget har fått et tilbygg
// etter at fundamentet eller dekket ble lagt). Et fundament eller dekke på vegger dekker bygget når ytterkanten av bygget ligger innenfor
// ytterkanten av veggene det står på (innen 1 mm), så en vegg forbi hjørnet og et dekke med kant inner regnes med. En eldre fil kan ha ett
// fundament med vegger fra flere bygg og omrisset rundt bare det største. Det dekker ikke de andre byggene (0, omrisset overlapper dem ikke).
// På frihånd: alle veggene i bygget ligger under omrisset. Et dekke kan vise til veggene i etasjen under (etasjeskilleren fra «Ny etasje»),
// så for dekker sammenlignes ytterkantene også når ingen vegg er felles.
function foundCovers(f,g,w){if(isFree(f))return closedWalls(g)&&g.every(v=>nearPoly(midW(v),f.paths[0],(T(v).t||0)/2))?1:0;
 const share=(w&&f.walls.includes(w.id))||g.some(v=>f.walls.includes(v.id));if(!share&&!M.slabs.includes(f))return 0;
 const fg=closedWalls(g)&&footprint(g),ff=fg&&footprint(fwalls(f));if(!ff)return share?1:0;if(fg.every(p=>nearPoly(p,ff,-19)))return 1;
 return share&&polysOverlap(ff,fg)&&g.some(v=>!f.walls.includes(v.id))?2:0}
function foundAt(w,k){const bw=foundWallsFor(w,k);return M.found.find(f=>f.kind===k&&(k==='stripe'?f.walls.includes(w.id):foundCovers(f,bw,w)))}
function slabAt(w){const bw=foundWallsFor(w,'ring');return here('slabs').find(x=>foundCovers(x,bw,w))}
// melding når det som finnes, bare dekker en del av bygget. nm = «en ringmur» eller «et dekke»
const partMsg=(nm,n=1)=>{const pr=nm.startsWith('et ')?'det':'den';return`${n>1?n+' bygg':'Bygget'} har ${nm} som bare dekker en del (tilbygg?). Slett ${pr}, og klikk på en vegg i bygget for å legge en ny under hele bygget.`};
// Varsel når taket legges i en etasje mens det finnes tak i en annen
function roofLvlNote(){const o=[...new Set(M.roofs.filter(r=>!onLvl(r)).map(r=>LVL(lvlOf(r)).name))];if(o.length)toast(`Taket er lagt i ${LVL(curLvl).name}. Det finnes også tak i ${o.join(' og ')} (stiplet i takvisningen).`)}
// U: fundament (G) eller dekke (B) under det største bygget i etasjen, eller tak (R) over det. De andre byggene får det samme ved klikk på
// en vegg (enkelt å forstå, og enkelt å gjøre for KI med wall i API-et). Finnes det allerede, velges det. Uten lukket bygg: melding for
// fundament og dekke, og tak over alle ytterveggene (en gapahuk alene).
const midW=w=>V.mul(V.add(w.a,w.b),0.5),gHas=(g,ids)=>(ids||[]).some(id=>g.some(w=>w.id===id));
// slutten av meldingen: «bygget.», eller med flere veggrupper i etasjen «det største bygget. Klikk på en vegg i et annet bygg …»
function bldTail(lv,g,nm,pre){const more=wallGroups(M.walls.filter(w=>T(w).ext&&lvlOf(w)===lv&&wlen(w)>1)).some(q=>!q.some(w=>g.includes(w)));
 return more?` det største bygget. Klikk på en vegg i et annet bygg for å legge ${nm} ${pre} det.`:' bygget.'}
function underAll(){try{
 if(mainView==='found'){if(fdraw)finishFdraw(true);const k=TS.found.kind,nm=FOUND_KINDS[k].toLowerCase();
  if(k==='stripe'){toast('Stripemur legges under én vegg om gangen. Bytt til ringmur, såle eller peler (Tab).');return}
  const g=largestBuilding(buildingsOn(L0()));
  if(!g||!footprint(g)){toast('Ytterveggene lukker ikke et bygg, så det kan ikke bli '+nm+' her. Tegn på frihånd (S), eller bruk stripemur.');return}
  const ex=M.found.find(f=>f.kind===k&&foundCovers(f,g));
  if(ex){SEL=[ex.id];changed(false);toast(foundCovers(ex,g)===2?partMsg('en '+nm):FOUND_KINDS[k]+' finnes allerede under'+bldTail(L0(),g,nm,'under'));return}
  const id=run('addFound',{...foundArgs(),walls:g.map(w=>w.id)});SEL=[id];changed(false);toast(FOUND_KINDS[k]+' under'+bldTail(L0(),g,nm,'under'));return}
 if(mainView==='slab'){if(fdraw)finishFdraw(true);
  const g=largestBuilding(buildingsOn(curLvl));
  if(!g||!footprint(g)){toast('Ytterveggene lukker ikke et bygg, så dekket kan ikke legges under dem. Tegn på frihånd (S).');return}
  const ex=here('slabs').find(s=>foundCovers(s,g));
  if(ex){SEL=[ex.id];changed(false);toast(foundCovers(ex,g)===2?partMsg('et dekke'):'Etasjen har allerede dekke under'+bldTail(curLvl,g,'dekke','under'));return}
  const id=run('addSlab',{...slabArgs(),walls:g.map(w=>w.id)});SEL=[id];changed(false);toast(SLAB_KINDS[TS.slab.kind]+' under'+bldTail(curLvl,g,'dekke','under'));return}
 if(mainView==='roof'){const t=TS.roof;if(ridgeDrop())toast('Mønelinjen er forkastet');const ra=()=>({kind:t.kind,pitch:t.pitch,ridge:t.ridge==='draw'?'long':t.ridge,over:clone(t.over),thick:t.thick,mat:t.mat,hi:t.hi});
  const g=largestBuilding(buildingsOn(curLvl));
  if(g){const ex=here('roofs').find(r=>gHas(g,r.walls));
   if(ex){SEL=[ex.id];changed(false);toast('Tak finnes allerede over'+bldTail(curLvl,g,'tak','over'));return}
   const id=run('addRoof',{...ra(),walls:g.map(w=>w.id)});setTool('select');SEL=[id];changed(false);toast(ROOF_KINDS[t.kind]+' over'+bldTail(curLvl,g,'tak','over')+(notRect(g)?' '+NOT_RECT:''));roofLvlNote();return}
  const ex=here('roofs')[0];if(ex){SEL=[ex.id];changed(false);toast('Etasjen har allerede tak');return}
  const id=run('addRoof',ra());setTool('select');SEL=[id];changed(false);toast(ROOF_KINDS[t.kind]+' over ytterveggene');roofLvlNote();return}
 toast('U legger fundament (G) eller dekke (B) under det største bygget, og tak (R) over det')}catch(e){}}
// K: 3D og fasadene i vinduet øverst til høyre (Shift+K bakover)
function cycle3D(dir){const cur=document.querySelector('#views button.on')?.dataset.v||'3d',v=nextOf(['3d','N','E','S','W'],cur,dir);setView(v);toast(v==='3d'?'3D':'Fasade mot '+{N:'nord',E:'øst',S:'sør',W:'vest'}[v])}
// M i fundament- og dekkevisningen: flytt det valgte med basispunkt uten å forlate visningen
function startFoundMove(){const kk=mainView==='slab'?['slab','sopen']:['found'],nm=mainView==='slab'?'det som er valgt':'fundamentet';sodraw=null;
 if(SEL.some(id=>kk.includes(findEl(id)?.k))){foundMovePick=true;hover=null;toast(`Klikk et basispunkt, så der ${nm} skal. Du kan skrive en avstand.`)}else toast(mainView==='slab'?'Velg et dekke eller en utsparing først':'Velg et fundament først');syncPal();draw()}
document.querySelectorAll('#tools button').forEach(b=>b.onclick=()=>{b.blur();const d=b.dataset;
 if(d.t){setTool(d.t);return}
 if(d.k){const[t,k]=d.k.split(':');if(k==='ridge'){if(TS.roof.ridge==='draw'){ridgeDrop();TS.roof.ridge='long'}else TS.roof.ridge='draw'}else TS[t].kind=k;if(tool!==t)setTool(t);else{syncPal();renderProps();draw()}return}
 if(d.free){if(fdOn())sideKey();return}
 if(d.fm){if(fdraw)finishFdraw(true);if(!act)startFoundMove();return}
 if(d.sa){const a=d.sa;if(a==='fit')return sheetFit();if(a==='pdf')return exportPDF();if(a==='dxf')return exportDXF();annMode(a==='sel'?null:a);syncPal()}});
document.querySelectorAll('#modes [data-mv]').forEach(b=>b.onclick=()=>{b.blur();const v=b.dataset.mv;if(v==='sheet'&&sheetOn)setMainView(prevView||'plan');else setMainView(v)});
/* ================= Snappmeny ================= */
function renderSnapMenu(){const L=$('#snapList');if(!L)return;
 L.innerHTML=Object.entries(SNAP_NAMES).map(([k,t])=>`<label><input type="checkbox" data-sn="${k}"${SNAP[k]?' checked':''}>${t}</label>`).join('')+
  `<div class="row"><label for="snapStep">Rutenett (mm)</label><input id="snapStep" class="num" list="snapSteps" value="${SNAP.step}"><datalist id="snapSteps">${[100,300,600,1200].map(v=>`<option value="${v}">`).join('')}</datalist></div>
  <div class="btns" style="margin:4px 6px"><button data-sn-all="1">Alt på</button><button data-sn-all="0">Bare rutenett</button></div>
  <p class="muted" style="margin:4px 6px;max-width:300px">Rutenettet tegnes i planen når det er slått på. Uten noe å feste til rundes punktene til rutenettet.</p>`;
 L.querySelectorAll('[data-sn]').forEach(c=>c.onchange=()=>setSnap({[c.dataset.sn]:c.checked?1:0}));
 const st=L.querySelector('#snapStep');st.onchange=()=>setSnap({step:st.value});st.onkeydown=e=>{if(e.key==='Enter')st.blur()};
 L.querySelectorAll('[data-sn-all]').forEach(b=>b.onclick=()=>setSnap(b.dataset.snAll==='1'?{pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:1}:{pkt:0,hjorne:0,midt:0,vegg:0,linje:0,grid:1}))}
renderSnapMenu();

/* ================= Tastatur ================= */
function applyTyped(){
 if(mainView==='d2'&&D2D&&isD2Tool(tool)){d2ApplyTyped();return}
 // utsparing: bredde;dybde fra første hjørne (ett tall gir et kvadrat), i retningen musa peker
 if(tool==='sopen'&&sodraw){const v=typed.split(';').map(x=>parseFloat(x.replace(',','.')));typed='';const w=v[0],d=v.length>1?v[1]:v[0];if(!(w>0&&d>0)){toast('Skriv bredde;dybde i mm, for eksempel 1200;900');draw();return}
  const m=hover&&hover.p?hover.p:mouseM,a=sodraw.a;sopenRect(a,{x:a.x+(m.x<a.x?-w:w),y:a.y+(m.y<a.y?-d:d)});return}
 const L=parseFloat(typed.replace(',','.'));typed='';if(!isFinite(L)){draw();return}
 const dirTo=(from,tgt)=>{const v=V.sub(tgt,from);if(lockDir)return V.mul(lockDir,V.dot(v,lockDir)<0?-1:1);return V.len(v)<0.5?{x:0,y:0}:V.norm(v)};
 if(act&&act.type==='rot'){applyRot(L*D2R);finishAct();return}
 if(act&&(act.type==='move'||act.type==='moveEnd')){const d=dirTo(act.base,hover?hover.p:mouseM);if(V.len(d)<0.5){toast('Pek i retningen du vil flytte, og skriv avstanden');return}applyMove(V.add(act.base,V.mul(d,L)));finishAct();return}
 if(act)return;
 // mønelinje: lengden fra første punkt, så bredden
 if(rdraw){if(!rdraw.b){const d=dirTo(rdraw.a,hover&&hover.p?hover.p:mouseM);if(L>0&&V.len(d)>0.5)ridgeB(rp(V.add(rdraw.a,V.mul(d,L))));else draw();return}
  if(!(L>=300)){toast('Bredden må være minst 300 mm');draw();return}finishRidge(L);return}
 // trapp: lengden på løpet (fra første til øverste opptrinn) i retningen musa peker. Inntrinnet blir lengden delt på antall inntrinn.
 if(tool==='stair'&&stdraw){const d=dirTo(stdraw.p,hover&&hover.p?hover.p:mouseM);if(V.len(d)<0.5){toast('Pek i retningen trappen skal gå opp, og skriv lengden');return}
  if(stdraw.q){typed='';toast('Klikk på siden andre løp skal gå til, eller trykk Enter');draw();return}
  const dr=stairDraft(stdraw.p,V.add(stdraw.p,d)),g=dr&&stairGeom(dr);if(!g)return;
  // trapp med repos: tallet er lengden på første løp (gir antall opptrinn før reposet)
  if(stairTurnK()){if(!(L>0)){toast('Lengden må være over 0');return}stairLeg(V.add(stdraw.p,d),L);return}
  const gl=g.KD.open?30:100;if(!(L>=gl*(g.n-1))){toast('Lengden er for kort for '+g.n+' opptrinn');return}stairMake(dr,r1(L/(g.n-1)));return}
 if(fdAny()&&fdraw&&fdraw.pts.length){const last=fdraw.pts[fdraw.pts.length-1],d=dirTo(last,hover&&hover.p?hover.p:mouseM);if(L>0&&V.len(d)>0.5){fdraw.pts.push(rp(V.add(last,V.mul(d,L))));unlockArrow()}refreshHover();return}
 if(drag&&drag.type==='end'&&drag.moved){if(!(L>0)){toast('Lengden må være over 0');return}const d=dirTo(drag.other,drag.to||mouseM);if(V.len(d)<0.5)return;const p=rp(V.add(drag.other,V.mul(d,L)));setEnd(drag.o,p);const D=drag;drag=null;
  endTx('moveEndpoint',{id:D.w.id,end:D.e,to:p});setLastOp(opEndLen(D.w.id,D.e,D.other,d));lockDir=null;lockFrom=null;lockBy=null;changed(false);return}
 if(drag&&drag.type==='grip'&&drag.moved){gripTyped(L,dirTo);return}
 if(drag&&drag.type==='ridge'&&drag.moved){ridgeTyped(L,dirTo);return}
 // en vegg kan ikke få lengde 0
 if(tool==='wall'&&chain){if(lastValid()&&lastOp.kind==='wall'){if(!(L>0)){toast('Lengden må være over 0');draw();return}redoLast(L);draw();return}
  const d=dirTo(chain.from,hover?hover.p:mouseM);if(L>0&&V.len(d)>0.5)chainAdd(rp(V.add(chain.from,V.mul(d,L))));draw();return}
 if(lastValid()){if((lastOp.kind==='end'||lastOp.kind==='wall')&&!(L>0)){toast('Lengden må være over 0');draw();return}redoLast(L);return}
 draw()}
// Skriver man i et tekstfelt, skal tastene gå dit. Avkrysningsbokser og knapper hindrer ikke hurtigtastene.
const typingInField=()=>{const a=document.activeElement;return!!a&&(a.tagName==='TEXTAREA'||a.tagName==='SELECT'||(a.tagName==='INPUT'&&!['checkbox','radio','button','range','color'].includes(a.type)))};
// Høyreklikk uten å dra: avslutt det som tegnes (vegg, frihånd), avbryt det som ikke kan beholdes (Flytt, Roter, mål, flytt valgte)
function rightClick(){if(act){cancelAct();syncPal();return}if(mainView==='d2'&&D2D){typed='';d2Esc();return}if(stdraw||sodraw){stdraw=sodraw=null;typed='';draw();return}if(rdraw){if(rdraw.b)finishRidge(null);else ridgeDrop();return}if(fdraw&&fdraw.pts.length){finishFdraw(true);return}if(chain){chain=null;unlockArrow();draw();return}
 if(foundMovePick){foundMovePick=false;syncPal();draw();return}if(dimSt){dimSt=null;draw()}}
// Backspace (og Ctrl+Z) i veggkjeden: fjern siste vegg, kjeden fortsetter fra punktet før
function chainBack(){const b=chain&&chain.back&&chain.back[chain.back.length-1];if(!b){chain=null;draw();return}
 if(hist.length!==b.hl+1){chain=null;undo();return}chain.back.pop();undo();Object.assign(chain,{from:b.from,prev:b.prev,first:b.first});lastOp=null;unlockArrow();refreshHover()}
// Punktet retningen låses fra (Shift eller piltast): veggkjede, frihånd, mål, Flytt og dra
function lockSrc(){const hp=hover&&hover.p;
 if(mainView==='d2'&&D2D&&D2D.pts.length&&isD2Tool(tool))return{from:d2From(),to:hp};
 if(tool==='wall'&&chain)return{from:chain.from,to:hp};
 if(rdraw&&!rdraw.b)return{from:rdraw.a,to:hp};
 if(fdraw&&fdraw.pts.length)return{from:fdraw.pts[fdraw.pts.length-1],to:hp};
 if(stdraw)return{from:stdraw.p,to:hp};if(sodraw)return{from:sodraw.a,to:hp};
 if(tool==='dim'&&TS.dim.kind==='lin'&&dimSt&&dimSt.p1&&!dimSt.p2)return{from:RP(dimSt.p1),to:hp};
 if(act&&(act.type==='move'||act.type==='moveEnd'))return{from:act.base,to:act.dl?V.add(act.base,act.dl):null};
 if(drag&&drag.type==='end')return{from:drag.other,to:drag.to};
 if(drag&&drag.type==='grip'&&drag.op!=='edge')return{from:drag.p0,to:drag.to};
 if(drag&&drag.type==='ridge')return{from:drag.other,to:drag.to};
 if(drag&&drag.type==='group'&&drag.dl)return{from:drag.grab,to:V.add(drag.grab,drag.dl)};
 return null}
function unlockArrow(){if(lockBy==='arrow'){lockDir=null;lockFrom=null;lockBy=null}}
function refreshHover(){cv.dispatchEvent(new PointerEvent('pointermove',{clientX:lastClient.x,clientY:lastClient.y}))}
// Velg i visningen du er i: i fundament- og dekkevisningen er det visningens eget verktøy uten frihånd
function toSelect(){if(act)cancelAct();if(fdraw)finishFdraw(true);if(ridgeDrop())toast('Mønelinjen er forkastet');
 if(mainView==='found'||mainView==='slab'){TS[mainView].free=0;setTool(mainView)}else setTool('select')}
// Ctrl+A: alt som kan velges i visningen du er i
// Piper fra etasjene under som går gjennom etasjen, er med (postsOn), som når de klikkes
function selectAllInView(){if(sheetOn){SEL=M.annots.map(n=>n.id);renderProps();paintSheets();return}
 if(mainView==='d2'){if(act||drag)return;if(tool!=='select')setTool('select');SEL=d2Shown(dwgCur()).map(e=>e.id);changed(false);return}
 if(fdraw||chain||act||dimSt||rdraw||stdraw||sodraw)return;const v=mainView;
 // utsparinger som følger en trapp eller pipe, er ikke med (de følger den når den flyttes)
 const fo=x=>!x.stair&&!x.post;
 const L=v==='found'?M.found:v==='slab'?[...here('slabs'),...here('slabOpenings').filter(fo)]:v==='roof'?[...here('roofs'),...postsOn(curLvl)]:[...Object.values(LISTS).filter(l=>!['annots','slabs','found','posts','slabOpenings'].includes(l)).flatMap(l=>M[l].filter(onLvl)),...postsOn(curLvl),...here('slabOpenings').filter(fo)];
 if((v==='plan'||v==='roof')&&tool!=='select')setTool('select');SEL=L.map(x=>x.id);changed(false)}
const dlgOpen=()=>$('#dlg').style.display==='flex'||fbOpen();
addEventListener('keydown',e=>{const inField=typingInField(),mod=e.ctrlKey||e.metaKey,K=e.key.toLowerCase();
 // vinduet med tekst (IFC, logg) og menyene: Esc lukker, og tastene går ikke til verktøyene bak
 if(dlgOpen()){if(e.key==='Escape'){e.preventDefault();$('#dlg').style.display='none'}return}
 if(e.key==='Escape'&&($('#fileMenu').open||$('#snapMenu').open||$('#helpMenu').open)){$('#fileMenu').open=false;$('#snapMenu').open=false;$('#helpMenu').open=false;return}
 if(e.key==='Shift'&&!e.repeat&&!lockDir){const f=lockSrc();if(f&&f.to&&V.dist(f.from,f.to)>1){lockDir=V.norm(V.sub(f.to,f.from));lockFrom=f.from;lockBy='shift';draw()}}
 // filer: Ctrl+S lagre, Ctrl+Shift+S lagre som, Ctrl+O åpne, Ctrl+P PDF av tegningsarket, F1 hjelp
 // et felt som er under skriving, bekreftes før lagring og eksport
 if(mod&&['s','o','p'].includes(K)&&inField)document.activeElement.blur();
 if(mod&&K==='s'){e.preventDefault();save(e.shiftKey);return}
 if(mod&&K==='o'){e.preventDefault();$('#bOpen').click();return}
 if(mod&&K==='p'){e.preventDefault();exportPDF();return}
 if(e.key==='F1'){e.preventDefault();window.open('hjelp/','_blank','noopener');return}
 if(inField)return;
 if(mod&&K==='z'&&!e.shiftKey&&!sheetOn){if(rdraw){e.preventDefault();ridgeDrop();return}if(chain&&chain.back&&chain.back.length){e.preventDefault();chainBack();return}if(fdraw&&fdraw.pts.length){e.preventDefault();fdraw.pts.pop();if(!fdraw.pts.length)fdraw=null;unlockArrow();refreshHover();return}
  if(stdraw||sodraw){e.preventDefault();stdraw=sodraw=null;typed='';unlockArrow();refreshHover();return}
  if(mainView==='d2'&&D2D&&isD2Tool(tool)){e.preventDefault();d2Back();return}}
 if(mod&&K==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
 if(mod&&K==='y'){e.preventDefault();redo();return}
 if(mod&&K==='a'){e.preventDefault();selectAllInView();return}
 // mens noe dras med musa venter visning, etasje, verktøy, Tab, S, U og Q til musa slippes
 if(dragging()&&!mod&&(e.key==='PageUp'||e.key==='PageDown'||e.key==='Tab'||e.key===' '||/^[a-zæøå]$/.test(K))){e.preventDefault();toast('Slipp musa først, eller avbryt med Esc');return}
 // 2D-tegningen har egne taster (04b_d2view.js). Det den ikke tar, går videre hit.
 if(mainView==='d2'&&!sheetOn&&d2Key(e,K,mod))return;
 // Ctrl+M: kopier inventar, dører og vinduer i planen
 if(mod&&!e.altKey&&!e.shiftKey&&K==='m'&&mainView==='plan'&&!sheetOn){e.preventDefault();if(dragging())return;planCopyTool();return}
 // M i kopiering går tilbake til vanlig Flytt (som i 2D)
 if(!mod&&!e.altKey&&K==='m'&&tool==='move'&&d2copy&&mainView==='plan'&&!sheetOn){e.preventDefault();if(act||dragging())return;setTool('move');return}
 // fundament og dekke: Enter avslutter frihånd. M flytter valgte uten å forlate visningen (frihånd fullføres først).
 if((tool==='rsplit'||furnFd())&&e.key==='Enter'&&fdraw&&!typed){e.preventDefault();finishFdraw();return}
 if(fdOn()){
  if(e.key==='Enter'&&fdraw&&!typed){e.preventDefault();finishFdraw();return}
  if(!mod&&!e.altKey&&K==='m'){e.preventDefault();if(act)return;if(fdraw)finishFdraw(true);startFoundMove();return}}
 const typing=(mainView==='d2'&&D2D&&D2D.pts.length&&isD2Tool(tool))||(fdraw&&fdraw.pts.length)||(tool==='wall'&&chain)||rdraw||stdraw||sodraw||act||(drag&&(drag.type==='end'||drag.type==='grip'||drag.type==='ridge')&&drag.moved)||lastValid();
 const DG={Period:'.',Comma:',',NumpadDecimal:'.',Minus:'-',NumpadSubtract:'-'},ch=(sodraw||(mainView==='d2'&&D2D&&tool==='d2rect'))&&e.key===';'?';':/^(Digit|Numpad)\d$/.test(e.code)?e.code.slice(-1):DG[e.code]||(/^[0-9.,-]$/.test(e.key)?e.key:null);
 // mens noe dras, tas tallet også med Ctrl nede (Ctrl og dra flytter en kant på dekket, og Ctrl holdes gjerne)
 if(typing&&ch&&(!mod||(drag&&drag.moved&&(drag.type==='grip'||drag.type==='end'||drag.type==='ridge')))){e.preventDefault();typed+=ch;draw();return}
 if(typing&&e.key==='Backspace'&&typed){e.preventDefault();typed=typed.slice(0,-1);draw();return}
 // Backspace mens du tegner: fjern siste punkt (frihånd, mål) eller siste vegg (veggkjeden). Sletter aldri det som er valgt.
 if(e.key==='Backspace'&&!mod){if(fdraw&&fdraw.pts.length){e.preventDefault();fdraw.pts.pop();if(!fdraw.pts.length)fdraw=null;unlockArrow();refreshHover();return}
  if(chain){e.preventDefault();chainBack();return}
  if(rdraw){e.preventDefault();ridgeBack();return}
  if(stdraw&&stdraw.q){e.preventDefault();delete stdraw.q;delete stdraw.n1;refreshHover();return}
  if(stdraw||sodraw){e.preventDefault();stdraw=sodraw=null;unlockArrow();refreshHover();return}
  if(dimSt){e.preventDefault();if(dimSt.p2)dimSt.p2=null;else if(dimSt.p1&&dimSt.c)dimSt.p1=null;else dimSt=null;draw();return}}
 if(e.key==='Enter'&&typed){e.preventDefault();applyTyped();return}
 // Enter uten tall avslutter: veggkjeden, og Flytt og Roter der musa er
 if(e.key==='Enter'&&!mod){if(tool==='stair'&&stdraw&&stdraw.q){e.preventDefault();stairMake(stairHover(mouseM));return}if(rdraw){e.preventDefault();if(rdraw.b)finishRidge(null);else ridgeDrop();return}if(chain){e.preventDefault();chain=null;unlockArrow();draw();return}if(act&&act.type!=='rotPick'){e.preventDefault();finishAct();syncPal();return}}
 // mellomrom: avslutt det som tegnes og gå til Velg i visningen du er i
 if(e.key===' '){e.preventDefault();toSelect();return}
 // Esc: avbryt det som pågår (frihånd fullføres), så Velg i visningen, så fjern markeringen
 if(e.key==='Escape'){lastOp=null;typed='';
  if(act){cancelAct();syncPal();return}
  if(stdraw||sodraw){stdraw=sodraw=null;unlockArrow();draw();return}
  if(fdraw){finishFdraw(true);return}
  if(foundMovePick){foundMovePick=false;syncPal();draw();return}
  if(dimSt){dimSt=null;draw();return}
  if(chain){chain=null;unlockArrow();draw();return}
  if(ridgeDrop())return;
  if(drag&&drag.type!=='pan'&&drag.type!=='band'){cancelTx();drag=null;lockDir=null;lockFrom=null;lockBy=null;changed(false);return}
  if(gripSel()){GSEL=null;changed(false);return}
  if(fdOn()&&TS[tool].free){TS[tool].free=0;toast('Frihånd av. Klikk for å velge.');syncPal();renderProps();draw();return}
  const sel=mainView==='found'||mainView==='slab'?mainView:'select';if(tool!==sel){setTool(sel);return}SEL=[];changed(false);return}
 // Delete og Backspace sletter det som er valgt og synlig i visningen (på arket bare påtegninger), aldri mens noe tegnes
 // Backspace sletter bare i Velg (og i fundament- og dekkevisningen uten frihånd), aldri i et tegneverktøy, så ett Backspace for mye ikke sletter noe
 if(e.key==='Backspace'&&!mod&&!sheetOn&&!(tool==='select'||(fdOn()&&!TS[tool].free))){e.preventDefault();return}
 // et valgt hjørne på dekket tas bort (dekket blir stående)
 if((e.key==='Delete'||e.key==='Backspace')&&!dragging()&&gripSel()){e.preventDefault();const g=GSEL;try{run('editShape',{id:g.id,ring:g.r,op:'remove',i:g.i});GSEL={id:g.id,gone:1,h:hist.length};changed(false)}catch(er){}return}
 // rett etter at et hjørne er tatt bort, sletter ikke Delete hele dekket (bare neste gang)
 if((e.key==='Delete'||e.key==='Backspace')&&!dragging()&&gripGone()){e.preventDefault();GSEL=null;toast(`Hjørnet er tatt bort. Klikk et hjørne til for å ta det bort, eller trykk Delete igjen for å slette hele ${gripEl()?.k==='furn'?'møbelet':'dekket'}.`,5000);changed(false);return}
 if((e.key==='Delete'||e.key==='Backspace')&&SEL.length&&!act&&!chain&&!fdraw&&!dimSt&&!rdraw&&!stdraw&&!sodraw&&!foundMovePick&&!dragging()&&!(D2D&&isD2Tool(tool))){e.preventDefault();const ids=sheetOn?SEL.filter(id=>ANNOT(id)):SEL.filter(id=>findEl(id));if(ids.length)run('delete',{ids});return}
 // PgUp/PgDn: etasjen over/under (frihånd fullføres først). Arket viser alle etasjene.
 if(e.key==='PageUp'||e.key==='PageDown'){e.preventDefault();if(sheetOn){toast('Arket viser alle etasjene. Bytt etasje i planen.');return}if(act)return;if(chain){chain=null;unlockArrow()}
  const i=lvlIdx(curLvl)+(e.key==='PageUp'?1:-1);if(M.levels[i]){if(ridgeDrop())toast('Mønelinjen er forkastet');setLevel(M.levels[i].id)}return}
 // Tab, S, U og Q endrer modellen: ikke midt i en flytting eller mens noe dras
 if(!mod&&!e.altKey&&(e.key==='Tab'||['s','u','q'].includes(K))&&act){e.preventDefault();toast('Fullfør flyttingen først (klikk eller Enter), eller avbryt med Esc');return}
 // en endring som blir avvist, gir melding fra run og ikke en feil på siden
 if(e.key==='Tab'&&!mod&&!e.altKey){if($('#props').contains(document.activeElement))return;e.preventDefault();try{cycleType(e.shiftKey?-1:1)}catch(er){renderProps()}return}
 // piltaster mens du tegner eller flytter: venstre/høyre låser vannrett, opp/ned loddrett, samme tast igjen løser opp
 if(/^Arrow(Left|Right|Up|Down)$/.test(e.key)&&!mod&&drag&&drag.type==='grip'&&drag.op==='edge'){e.preventDefault();toast('Kanten flyttes alltid rett ut eller inn, så retningen kan ikke låses');return}
 if(/^Arrow(Left|Right|Up|Down)$/.test(e.key)&&!mod){const f=lockSrc();if(f){e.preventDefault();const d=/Left|Right/.test(e.key)?{x:1,y:0}:{x:0,y:1};
  if(lockBy==='arrow'&&lockDir&&Math.abs(V.dot(lockDir,d))>0.99)unlockArrow();else{lockDir=d;lockFrom=f.from;lockBy='arrow'}refreshHover();draw();return}}
 if(mod||e.altKey)return;
 // Q mens en dør eller et vindu settes inn: drei det som settes inn, ikke bytt til Roter
 if(K==='q'&&!act&&(tool==='door'||tool==='window')){e.preventDefault();qPlace(e.shiftKey?-1:1);return}
 // Q med møbler, trapper og dører valgt: drei dem 90° (møbler om sitt eget midtpunkt, trapper om midten av løpet, dører: neste hengsel og slag),
 // Shift+Q motsatt vei, uten å bytte verktøy
 if(K==='q'&&!act&&SEL.length&&SEL.every(qTurnable)){e.preventDefault();turnEls(SEL,e.shiftKey?-90:90);return}
 // Q med møbel- eller trappeverktøyet: drei møbelet som settes inn (trappen får retningen ved neste klikk)
 if(K==='q'&&!act&&(tool==='furn'||tool==='stair')){e.preventDefault();qPlace(e.shiftKey?-1:1);return}
 if(K==='s'){e.preventDefault();try{sideKey()}catch(er){renderProps()}return}
 if(K==='u'){e.preventDefault();underAll();return}
 if(K==='k'){e.preventDefault();cycle3D(e.shiftKey?-1:1);return}
 // visninger: V plan, A tegningsark, G fundament, B dekker, R tak (R i takvisningen: legg til)
 if(K==='v'){e.preventDefault();setMainView('plan');return}
 if(K==='y'){e.preventDefault();setMainView('d2');return}
 if(K==='a'){e.preventDefault();setMainView('sheet');return}
 const map={w:'wall',l:'wall',d:'door',n:'window',r:'roof',p:'post',x:'text',o:'room',m:'move',q:'rotate',t:'dim',i:'furn',g:'found',b:'slab',e:'stair',h:'sopen',j:'rsplit'};
 // samme verktøytast igjen beholder verktøyet og det som tegnes
 if(map[K]){e.preventDefault();if(map[K]!==tool)setTool(map[K]);return}if(K==='f')fit()});
let lastClient={x:0,y:0};cv.addEventListener('pointermove',e=>{lastClient={x:e.clientX,y:e.clientY}},true);
addEventListener('keyup',e=>{shift=e.shiftKey;if(e.key==='Shift'&&lockDir&&lockBy==='shift'){lockDir=null;lockFrom=null;lockBy=null;cv.dispatchEvent(new PointerEvent('pointermove',{clientX:lastClient.x,clientY:lastClient.y}))}});

/* ================= Statuslinje ================= */
// Statuslinje for frihåndstegning av fundament og dekke
function fdHud(nm){const n=fdraw?fdraw.pts.length:0,last=n&&fdraw.pts[n-1],L=last&&hover&&hover.p?`Lengde <b>${fmt(V.dist(last,hover.p))}</b> mm · `:'',open=tool==='found'&&TS.found.kind==='stripe';
 return n?L+(typed?'':'skriv lengde og trykk Enter · ')+(open?'Enter, Esc, høyreklikk eller dobbeltklikk avslutter':'klikk på første punkt (ringen), Enter, Esc eller høyreklikk lukker')+' · Backspace fjerner siste punkt · Shift eller piltast låser retningen':
  `Frihånd: klikk første punkt for ${nm}. Punktene fester seg til hjørner og vegger. Tab bytter type, S slår frihånd av.`}
function hud(){const ty=typed?` · skrevet: <b>${esc(typed)}</b> (Enter)`:'',re=lastValid()&&!act&&!drag?` · skriv et nytt tall og trykk Enter for å endre ${lastOp.what||'forrige'}`:'';let h='';
 if(mainView==='d2'&&!sheetOn){$('#hud').innerHTML=hud2d(ty,re)+(act?'':ty);return}
 switch(tool){
  case'select':if(drag&&drag.type==='ridge'){h=ridgeHud(ty);break}if(drag&&drag.type==='grip'){h=gripHud(ty);break}h=gripEl()?gripHelp():ridgeGripEl()?ridgeHelp+' Delete sletter.':SEL.length>1?`<b>${SEL.length}</b> objekter valgt. Dra for å flytte, M flytter med basispunkt, ${mainView==='plan'?'Ctrl+M kopierer inventar, dører og vinduer, ':''}Q roterer, Delete sletter.`:SEL.length===1&&selOne()?.k==='rsplit'?'Romskille: dra for å flytte, M flytter med basispunkt, Q roterer. Punktene endres i panelet. Delete sletter.':SEL.length?'Dra for å flytte. Tab bytter type, S snur. Dobbeltklikk på tekst og mål for å endre. Delete sletter.':'Klikk for å velge. Dra mot høyre: alt som er helt innenfor. Dra mot venstre: alt som berøres. Høyreklikk og dra for å panorere. Dobbeltklikk på tekst og mål for å endre.';break;
  case'wall':h=chain?`Lengde <b>${hover?.p?fmt(V.dist(chain.from,hover.p)):'–'}</b> mm${ty||' · skriv lengde og trykk Enter'} · Shift eller piltast låser retningen · Backspace fjerner siste vegg · Enter, Esc eller høyreklikk avslutter`:`Klikk startpunkt. Klikklinje: ${JUST_NAMES[TS.wall.just]} (S bytter). Tab bytter veggtype. Egne veggtyper: «Ny veggtype …» i panelet.`;break;
  case'door':case'window':{const gap=tool==='door'&&TS.door.door.style==='aapning';h=gap?'Klikk på en vegg for å sette inn en åpning uten dør. Tab bytter dørtype.':`Klikk på en vegg for å sette inn ${tool==='door'?'dør ('+doorPos(TS.door.hand,TS.door.swing)+')':'vindu'}. Tab bytter type, S eller Q ${tool==='door'?'dreier døra (hengsel og slag)':'bytter hengselside'}. Den fester seg på linje med andre dører, vinduer og hjørner.`;break}
  case'roof':if(drag&&drag.type==='ridge'){h=ridgeHud(ty);break}if(ridgeGripEl()){h=ridgeHelp+' Klikk på en yttervegg for nytt tak.';break}if(TS.roof.ridge==='draw'){const L=rdraw&&!rdraw.b&&hover&&hover.p?`Lengde <b>${fmt(V.dist(rdraw.a,hover.p))}</b> mm · `:'',Wd=hover&&hover.roof?` (bredde <b>${fmt(roofFrame(hover.roof).W)}</b> mm)`:'';
   h=`<b>Mønelinje</b>, ${ROOF_KINDS[TS.roof.kind].toLowerCase()}${Wd} · `+(!rdraw?'Klikk start på mønet. Det fester seg til midtpunktet av en vegg. Tab bytter taktype, S bytter måte.':!rdraw.b?L+(typed?'':'skriv lengde og trykk Enter · ')+'klikk slutten av mønet · Shift eller piltast låser retningen · Backspace fjerner punktet · Esc avbryter':'Klikk på raftet for bredden, eller skriv bredden · Enter, høyreklikk eller dobbeltklikk bruker bredden fra veggene · Backspace fjerner siste punkt · Esc avbryter');break}
   h=`Klikk på en yttervegg for ${ROOF_KINDS[TS.roof.kind].toLowerCase()} over bygget den hører til, eller trykk U. Tab bytter taktype${TS.roof.kind==='flat'?'':', S mønets retning'}.`;break;
  case'post':h=`Klikk for å sette ${TS.post.kind==='pipe'?'en pipe':'en stolpe'}. Tab: stolpe eller pipe, S: rund eller firkantet.`;break;
  case'text':h=`Klikk der teksten skal stå (høyde ${TS.text.h} mm, Tab bytter). Klikk eller dobbeltklikk på en tekst for å endre den.`;break;
  case'slab':h=TS.slab.free?fdHud('dekket'):drag&&drag.type==='grip'?gripHud(ty):gripEl()?gripHelp():`Dekkevisning for ${esc(LVL(curLvl).name)}. Klikk på et dekke for å endre det, Delete sletter. Klikk på en yttervegg for nytt dekke under bygget, eller trykk U. S: frihånd.`;break;
  case'stair':{const d=hover&&hover.stair,K=TS.stair.kind,J={C:'midt',L:'venstre kant',R:'høyre kant'}[TS.stair.just],lk=' · Shift eller piltast låser retningen · Esc avbryter';
   h=K!=='ute'&&!lvlAbove(newLvl())?'Trapp: det er ingen etasje over. Legg til en etasje først, så går trappen opp til den. Tab bytter til utvendig trapp med plattform.':
   `<b>${esc(STAIR_KINDS[K])}</b> (Tab bytter) · `+(!stdraw?(K==='ute'?`Klikk ved døra, på plattformens kant mot veggen (${J}, S bytter).`:`Klikk foten av trappen (${{C:'midt på første opptrinn',L:'venstre kant',R:'høyre kant'}[TS.stair.just]}, S bytter).`)+` Bredde ${fmt(TS.stair.w)} mm.`
    :stdraw.q?'Klikk på siden andre løp skal gå til, eller trykk Enter · Backspace går tilbake · Esc avbryter'
    :stairTurnK()?`Klikk der reposet begynner${ty||', eller skriv lengden på første løp og trykk Enter'}`+lk
    :K==='ute'?`Klikk retningen ut fra veggen, ned trappen${ty||', eller skriv lengden på trappeløpet og trykk Enter'}`+lk
    :`Klikk retningen opp${ty||', eller skriv lengden på løpet og trykk Enter'}`+lk)+stairHudTxt(d);break}
  case'sopen':h=TS.sopen.free?fdHud('utsparingen'):drag&&drag.type==='grip'?gripHud(ty):sodraw?`Klikk det motsatte hjørnet${ty||', eller skriv bredde;dybde og trykk Enter'} · Esc avbryter`:gripEl()?gripHelp():`Utsparing (${esc(SOPEN_PURPOSE[TS.sopen.purpose].toLowerCase())}, Tab bytter) i dekket i ${esc(LVL(curLvl).name)}: klikk to hjørner, eller klikk på en pipe for hull rundt den. S: frihånd.`;break;
  case'found':h=TS.found.free?fdHud(FOUND_KINDS[TS.found.kind].toLowerCase()):'Fundamentvisning. Klikk på et fundament for å endre det, Delete sletter. '+(TS.found.kind==='stripe'?'Klikk på en vegg for ny stripemur.':`Klikk på en yttervegg for ny ${FOUND_KINDS[TS.found.kind].toLowerCase()}, eller trykk U.`)+' Tab bytter type, S: frihånd.';break;
  case'furn':h=furnFd()?fdHud('møbelet'):drag&&drag.type==='grip'?gripHud(ty):gripEl()?gripHelp():`Klikk for å sette inn ${esc((TS.furn.type==='egen'?'eget møbel ('+FURN_SHAPES[TS.furn.shape].toLowerCase()+')':FURN[TS.furn.type].name).toLowerCase())}.${TS.furn.wall?' Nær en vegg legges baksiden inntil veggen.':''} Tab bytter møbel, S inntil vegg av/på, Q dreier det som settes inn. Klikk på et møbel velger det, og Q dreier det. Dobbeltklikk på et møbel for navn og mål.`;break;
  case'rsplit':{const n=fdraw?fdraw.pts.length:0,last=n&&fdraw.pts[n-1];h=n?(last&&hover&&hover.p?`Lengde <b>${fmt(V.dist(last,hover.p))}</b> mm · `:'')+(typed?'':'skriv lengde og trykk Enter · ')+'Enter, Esc, høyreklikk eller dobbeltklikk avslutter'+(n>=3?' · klikk på første punkt for en lukket sone':'')+' · Backspace fjerner siste punkt · Shift eller piltast låser retningen':
   'Romskille: klikk fra vegg til vegg (eller til et annet romskille) for å dele rommet uten vegg. Punktene fester seg til veggflater, hjørner og andre romskiller.';break}
  case'room':h=M.site.autoRooms!==false?'Rom lages automatisk når vegger lukker et område. Klikk i et rom for å gi det nummer og navn.':'Klikk inne i et lukket område for å lage et rom.';break;
  case'dim':h=TS.dim.kind==='lin'?`<b>${DIM_WORDS[TS.dim.mode]}</b>${TS.dim.mode==='auto'&&dimSt&&dimSt.p2?' ('+DIM_WORDS[dimModeNow(mouseM)].toLowerCase()+')':''} (Tab bytter) · `+(!dimSt?'Klikk første punkt, eller klikk inne i en vegg, dør eller et vindu for automatisk mål.':!dimSt.p2?'Klikk andre punkt. Shift eller piltast låser retningen.':'Flytt for å plassere mållinjen, klikk for å sette.'):(!dimSt?'Klikk toppunktet for vinkelen.':!dimSt.p1?'Klikk et punkt på første ben.':!dimSt.p2?'Klikk et punkt på andre ben.':'Flytt for radius, klikk for å sette.');break;
  case'move':{const cp=act?act.pcopy:d2copy;h=act?`${cp?'Kopierer':'Flytter'} <b>${fmt(act.dl?V.len(act.dl):0)}</b> mm${ty||' · skriv avstand og trykk Enter'} · Shift eller piltast låser retningen · klikk eller Enter plasserer, Esc eller høyreklikk avbryter`:cp?(SEL.length?`Kopier: klikk et basispunkt for ${SEL.length>1?SEL.length+' valgte objekter':'det valgte objektet'}. Bare inventar, dører og vinduer kopieres.`:'Kopier: klikk på et møbel, en dør eller et vindu, og så basispunktet. Eller velg først.'):(SEL.length?`Klikk et basispunkt for ${SEL.length>1?SEL.length+' valgte objekter':'det valgte objektet'}. ${mainView==='plan'?'Ctrl+M kopierer inventar, dører og vinduer i stedet.':''}`:'Klikk på et objekt eller et vegghjørne for å ta tak i det.');break}
  case'rotate':h=act?(act.type==='rotPick'?'Klikk et referansepunkt som gir startretningen.':`Vinkel <b>${dec((act.ang||0)/D2R)}°</b> (15°-trinn, Shift gir 1°)${ty||' · skriv grader og trykk Enter'} · klikk for å plassere`):'Klikk en dør for å snu den 90°. Klikk et dreiepunkt for det som er valgt.';break}
 $('#hud').innerHTML=h+(act||chain||drag||(tool==='stair'&&stdraw)||(tool==='sopen'&&sodraw)?'':ty)+re}
