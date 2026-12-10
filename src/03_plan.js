/* ================= Plan: visning og tegning ================= */
const cv=$('#plan'),ctx=cv.getContext('2d');let view={s:0.08,ox:200,oy:600},dpr=1,CW=0,CH=0;
const toS=p=>({x:p.x*view.s+view.ox,y:-p.y*view.s+view.oy}),toM=p=>({x:(p.x-view.ox)/view.s,y:-(p.y-view.oy)/view.s});
function resize(){const r=cv.getBoundingClientRect();dpr=devicePixelRatio||1;CW=r.width;CH=r.height;cv.width=Math.max(1,CW*dpr);cv.height=Math.max(1,CH*dpr);draw()}
const probe=document.createElement('i');probe.style.display='none';document.body.append(probe);
const css=n=>{probe.style.color=`var(${n})`;return getComputedStyle(probe).color};
function path(pts){ctx.beginPath();pts.forEach((p,i)=>{const s=toS(p);i?ctx.lineTo(s.x,s.y):ctx.moveTo(s.x,s.y)});ctx.closePath()}
function line(a,b){const p=toS(a),q=toS(b);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke()}
let raf=0;const draw=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;drawNow()})};
let C={};
function drawNow(){
 C={ink:css('--ink'),paper:css('--paper'),grid:css('--grid'),red:css('--red'),under:css('--under'),mute:css('--mute'),soft:css('--redsoft'),selw:css('--selw'),selc:css('--selc'),roof:css('--roof')};
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=C.paper;ctx.fillRect(0,0,CW,CH);ctx.setLineDash([]);
 if(mainView==='d2'){drawD2();return}
 drawGrid();drawUnderlay();drawGhost();drawRooms();drawFound();drawSlabs();drawStairs();drawSlabOpenings();drawFurn();drawRoomSplits();drawWalls();drawOpenings();drawPosts();drawRoofs();drawTexts();drawRoomLabels();
 for(const m of here('dims'))drawDim(m,selHas(m.id));
 // Dekkevisning: som fundamentvisningen, med bjelkene tegnet
 // (også med Utsparing, H). Utsparingene tegnes med omriss (valgt eller under musa: rødt), og pipene vises, så de kan klikkes.
 if(mainView==='slab'){ctx.fillStyle=C.paper;ctx.globalAlpha=0.72;ctx.fillRect(0,0,CW,CH);ctx.globalAlpha=1;
  for(const s of here('slabs')){const on=selHas(s.id)||(hover&&hover.slabId===s.id);drawSlabSolid(s,on?C.red:C.ink,on?C.soft:'#d9c9a8')}
  for(const o of here('slabOpenings')){const r=openingRing(o);if(!r)continue;const on=selHas(o.id)||(hover&&hover.sopenId===o.id);path(r);ctx.strokeStyle=on?C.red:C.ink;ctx.lineWidth=on?2:1.2;ctx.setLineDash(o.stair?[6,4]:[]);ctx.stroke();ctx.setLineDash([]);
   if(on){ctx.save();ctx.globalAlpha=.35;ctx.fillStyle=C.soft;ctx.fill();ctx.restore()}}
  for(const p of postsOn(curLvl))if(p.kind==='pipe'){const q=toS(p);ctx.strokeStyle=C.ink;ctx.lineWidth=1;ctx.beginPath();ctx.arc(q.x,q.y,Math.max(3,p.dia/2*view.s),0,7);ctx.stroke()}
  drawGrips()}
 // grep på et valgt eget møbel (fri form og rektangel) i planen
 if(mainView==='plan')drawGrips();
 // Fundamentvisning: resten av planen gråtones, fundamentene tegnes fylt og kan velges
 if(tool==='found'){ctx.fillStyle=C.paper;ctx.globalAlpha=0.72;ctx.fillRect(0,0,CW,CH);ctx.globalAlpha=1;
  for(const f of here('found')){const on=selHas(f.id)||(hover&&hover.foundId===f.id);ctx.globalAlpha=0.9;drawFoundSolid(f,on?C.red:C.ink,on?C.soft:'#a4a7a9');ctx.globalAlpha=1}}
 // Takvisning: resten gråtones, takflatene fylles svakt og piper/stolper vises tydelig
 if(mainView==='roof'){ctx.fillStyle=C.paper;ctx.globalAlpha=0.6;ctx.fillRect(0,0,CW,CH);ctx.globalAlpha=1;
  // tak i andre etasjer vises stiplet i grått, så du ser at det finnes tak der
  ctx.strokeStyle=C.mute;ctx.lineWidth=1;ctx.setLineDash([6,4]);for(const r of M.roofs)if(!onLvl(r)){try{path(roofOutline(roofFrame(r)));ctx.stroke()}catch(e){}}ctx.setLineDash([]);
  for(const r of here('roofs')){ctx.fillStyle=selHas(r.id)?C.soft:C.roof;ctx.globalAlpha=selHas(r.id)?.8:.12;const cg=roofCutOf(r);if(cg){for(const f of cg.faces){ctx.beginPath();for(const ring of f.rings)ring.forEach((p,i)=>{const q=toS(p);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)}),ctx.closePath();ctx.fill('evenodd')}}else{path(roofOutline(roofFrame(r)));ctx.fill()}ctx.globalAlpha=1}drawRoofs();drawPosts()}
 drawOverlays();hud()}
function drawFoundSolid(f,col,fill){ctx.strokeStyle=col;ctx.lineWidth=1.6;for(const sol of foundSolids(f)){foundPath(sol);ctx.fillStyle=fill;ctx.fill('evenodd');ctx.stroke()}}
function drawGrid(){const g=SNAP.grid&&SNAP.step*view.s>=8?SNAP.step:0,step=g||(view.s*1000>=18?1000:view.s*10000>=18?10000:0);if(!step)return;
 ctx.strokeStyle=C.grid;ctx.lineWidth=1;const a=toM({x:0,y:CH}),b=toM({x:CW,y:0});ctx.beginPath();
 for(let x=Math.floor(a.x/step)*step;x<=b.x;x+=step){const s=toS({x,y:0}).x;ctx.moveTo(s,0);ctx.lineTo(s,CH)}
 for(let y=Math.floor(a.y/step)*step;y<=b.y;y+=step){const s=toS({x:0,y}).y;ctx.moveTo(0,s);ctx.lineTo(CW,s)}
 if(g){ctx.save();ctx.strokeStyle=C.mute;ctx.globalAlpha=.28;ctx.stroke();ctx.restore()}else ctx.stroke()}
function drawUnderlay(){if(!U||!U.on)return;
 ctx.save();ctx.setTransform(dpr*view.s,0,0,-dpr*view.s,dpr*view.ox,dpr*view.oy);ctx.lineWidth=1/view.s;ctx.strokeStyle=C.under;ctx.globalAlpha=U.alpha;
 for(const L of Object.values(U.layers))if(L.on&&L.path)ctx.stroke(L.path);ctx.restore();
 ctx.save();ctx.fillStyle=C.under;ctx.globalAlpha=U.alpha;for(const t of U.texts){const px=t.h*view.s;if(px<5||!U.layers[t.layer]?.on)continue;const p=toS(t.p);
  ctx.translate(p.x,p.y);ctx.rotate(-t.r);ctx.font=px+'px system-ui';ctx.fillText(t.s,0,0);ctx.setTransform(dpr,0,0,dpr,0,0)}ctx.restore()}
function drawRooms(){for(const r of here('rooms')){const g=roomRegion(r);if(!g)continue;ctx.beginPath();for(const ring of[g.ring,...g.isl]){ring.forEach((q,i)=>{const s=toS(q);i?ctx.lineTo(s.x,s.y):ctx.moveTo(s.x,s.y)});ctx.closePath()}
 ctx.fillStyle=selHas(r.id)?C.soft:C.grid;ctx.globalAlpha=selHas(r.id)?1:0.55;ctx.fill('evenodd');ctx.globalAlpha=1}}
function drawRoomLabels(){for(const r of here('rooms')){const g=roomRegion(r);if(!g)continue;const s=toS(roomLabelAt(r,g)),px=Math.max(10,Math.min(18,220*view.s)),on=selHas(r.id),t=roomTitle(r)||'Rom';
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=on?C.red:C.ink;ctx.font=`650 ${px}px system-ui`;ctx.fillText(t,s.x,s.y-px*0.55);
 ctx.font=`${px*0.8}px system-ui`;ctx.fillStyle=on?C.red:C.mute;ctx.fillText(dec(g.area/1e6,1)+' m²',s.x,s.y+px*0.6);ctx.textAlign='start';ctx.textBaseline='alphabetic'}}
function drawWalls(){const polys=here('walls').map(w=>[w,wallPoly(w)]).sort((p,q)=>T(p[0]).t-T(q[0]).t);
 // strek først, så fyll oppå: gir sammenhengende omriss uten skjøter
 ctx.lineJoin='round';ctx.strokeStyle=C.ink;ctx.lineWidth=3;polys.forEach(([w,p])=>{path(p);ctx.stroke()});
 // fyll vegger av samme type i én bane, så det ikke blir skjøter mellom dem
 const groups=new Map();polys.forEach(([w,p])=>{const c=selHas(w.id)?C.soft:T(w).c;if(!groups.has(c))groups.set(c,[]);groups.get(c).push(p)});
 for(const[c,ps]of groups){ctx.beginPath();for(const p of ps){p.forEach((q,i)=>{const s=toS(q);i?ctx.lineTo(s.x,s.y):ctx.moveTo(s.x,s.y)});ctx.closePath()}ctx.fillStyle=c;ctx.fill()}}
function drawOpenings(){
 for(const o of here('openings')){const w=W(o.wall);if(!w)continue;const d=wdir(w),n=V.perp(d),t=T(w).t/2,c=V.add(w.a,V.mul(d,o.offset)),h=o.width/2;
  path(openRect(o,2/view.s));ctx.fillStyle=C.paper;ctx.fill();
  const on=selHas(o.id);ctx.strokeStyle=on?C.red:C.ink;ctx.lineWidth=on?2:1.2;
  const j1=V.add(c,V.mul(d,-h)),j2=V.add(c,V.mul(d,h));
  line(V.add(j1,V.mul(n,t)),V.add(j1,V.mul(n,-t)));line(V.add(j2,V.mul(n,t)),V.add(j2,V.mul(n,-t)));
  if(o.kind==='window'){line(V.add(j1,V.mul(n,t)),V.add(j2,V.mul(n,t)));line(V.add(j1,V.mul(n,-t)),V.add(j2,V.mul(n,-t)));
   const g=Math.min(t*0.35,30);line(V.add(j1,V.mul(n,g)),V.add(j2,V.mul(n,g)));line(V.add(j1,V.mul(n,-g)),V.add(j2,V.mul(n,-g)));
   const ns=o.win?.sashes||1;for(let i=1;i<ns;i++){const p=V.add(j1,V.mul(d,o.width*i/ns));line(V.add(p,V.mul(n,g)),V.add(p,V.mul(n,-g)))}}
  // åpning uten dør: bare hullet, med overkanten (over snittet) som stiplede linjer i begge veggflatene, ingen når den går helt opp (openThru)
  else if(isGap(o)){if(openThru(o))continue;ctx.lineWidth=on?1.5:1;ctx.setLineDash([5,4]);line(V.add(j1,V.mul(n,t)),V.add(j2,V.mul(n,t)));line(V.add(j1,V.mul(n,-t)),V.add(j2,V.mul(n,-t)));ctx.setLineDash([])}
  else{const sg=o.swing>=0?1:-1,hinge=o.hand==='R'?j2:j1,other=o.hand==='R'?j1:j2,hf=V.add(hinge,V.mul(n,sg*t)),of=V.add(other,V.mul(n,sg*t));
   const leafEnd=V.add(hf,V.mul(n,sg*o.width));line(hf,leafEnd);ctx.setLineDash([4,3]);ctx.beginPath();
   const v0=V.sub(leafEnd,hf),v1=V.sub(of,hf),a0=Math.atan2(v0.y,v0.x);let da=Math.atan2(v1.y,v1.x)-a0;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;
   for(let i=0;i<=20;i++){const a=a0+da*i/20,s=toS({x:hf.x+Math.cos(a)*o.width,y:hf.y+Math.sin(a)*o.width});i?ctx.lineTo(s.x,s.y):ctx.moveTo(s.x,s.y)}ctx.stroke();ctx.setLineDash([])}}}
// Fundament ligger under gulvet: stiplet omriss, rødt og fylt når valgt
function foundPath(sol){ctx.beginPath();for(const ring of[sol.outer,...sol.holes]){ring.forEach((q,i)=>{const s=toS(q);i?ctx.lineTo(s.x,s.y):ctx.moveTo(s.x,s.y)});ctx.closePath()}}
function drawFoundOne(f,col,fill){ctx.strokeStyle=col;ctx.lineWidth=1.2;ctx.setLineDash([6,4]);for(const sol of foundSolids(f)){foundPath(sol);if(fill){ctx.fillStyle=fill;ctx.fill('evenodd')}ctx.stroke()}ctx.setLineDash([])}
// Elementene i etasjen som vises (curLvl)
const here=k=>M[k].filter(onLvl);
// Etasjen under som grå skisse, så det er lett å plassere vegger over veggene under
function drawGhost(){const i=lvlIdx(curLvl);if(i<1)return;const lv=M.levels[i-1].id;ctx.save();ctx.strokeStyle=C.under;ctx.lineWidth=1;ctx.setLineDash([5,4]);ctx.globalAlpha=.8;
 for(const w of M.walls)if(lvlOf(w)===lv){path(wallPoly(w));ctx.stroke()}ctx.restore()}
// Dekker: stiplet omriss i planen, i dekkevisningen fylt med bjelkene
function drawSlabs(){if(mainView==='slab')return;ctx.save();ctx.setLineDash([3,5]);ctx.lineWidth=1;for(const s of here('slabs')){ctx.strokeStyle=selHas(s.id)?C.red:C.mute;for(const sol of slabSolids(s)){foundPath(sol);ctx.stroke()}}ctx.restore()}
function drawSlabSolid(s,col,fill){ctx.save();ctx.globalAlpha=.9;for(const sol of slabSolids(s)){foundPath(sol);ctx.fillStyle=fill;ctx.fill('evenodd');ctx.strokeStyle=col;ctx.lineWidth=1.6;ctx.stroke()}
 ctx.strokeStyle=col;ctx.lineWidth=Math.max(1,s.jb*view.s);ctx.globalAlpha=.55;for(const[a,b]of joistLines(s))line(a,b);ctx.restore()}
const hitSlab=pm=>[...here('slabs')].reverse().find(s=>slabSolids(s).some(o=>inPoly(pm,o.outer)&&!o.holes.some(h=>inPoly(pm,h))));
// Utsparinger i planen: i etasjen (hull i gulvet) heltrukket med kryss (trappeåpningen uten kryss, trappen tegnes der), i etasjen under (i taket) stiplet.
// Hullet rundt en pipe tegnes bare som omriss.
function drawSlabOpenings(){if(mainView==='slab')return;const i=lvlIdx(curLvl),up=M.levels[i+1]&&M.levels[i+1].id;ctx.save();
 for(const o of M.slabOpenings){const own=lvlOf(o)===curLvl;if(!own&&lvlOf(o)!==up)continue;if(!own&&o.stair)continue;const r=openingRing(o);if(!r)continue;const on=selHas(o.id);
  ctx.strokeStyle=on?C.red:own?C.ink:C.mute;ctx.lineWidth=on?2:1;ctx.setLineDash(own?[]:[6,4]);path(r);ctx.stroke();
  if(own&&!o.stair&&!o.post){ctx.lineWidth=on?1.4:.8;const n=r.length,a=r[0],c=r[Math.floor(n/2)];line(a,c);if(n===4)line(r[1],r[3])}}
 ctx.restore()}
// Trappene i etasjen (og trappene fra etasjen under, sett gjennom hullet). k: mm i modellen per «papir-mm», så piler og tekst får en fast størrelse på skjermen.
// Trappene er ugjennomsiktige (bunn i papirfargen): trappene fra etasjen under først, så de som starter her (stairsOn), så den øverste dekker den under.
function drawStairs(){for(const st of stairsOn(curLvl))drawStairSym(st,selHas(st.id)?C.red:C.ink,selHas(st.id))}
function drawStairSym(st,col,on){const g=stairGeom(st),k=Math.min(4.5/view.s,g.w/7),P=stairPlan(st,curLvl,k),ar=stairArea(st,curLvl);ctx.save();
 if(ar&&ar.length>=3){ctx.fillStyle=C.paper;path(ar);ctx.fill()}ctx.strokeStyle=ctx.fillStyle=col;
 if(on&&lvlOf(st)===curLvl){ctx.save();ctx.globalAlpha=.35;ctx.fillStyle=C.soft;path(g.outline);ctx.fill();ctx.restore()}
 for(const l of P.l){ctx.lineWidth=l.k==='vis'?(on?2:1.5):1;ctx.setLineDash(l.k==='hid'||l.k==='hidsym'?[6,4]:[]);line(l.a,l.b)}ctx.setLineDash([]);
 for(const f of P.f){ctx.lineWidth=1;ctx.beginPath();f.pts.forEach((p,i)=>{const q=toS(p);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)});if(f.closed)ctx.closePath();if(f.fill)ctx.fill();else ctx.stroke()}
 ctx.textAlign='center';ctx.textBaseline='middle';for(const t of P.t){const px=t.h*view.s;if(px<5)continue;const q=toS(t.p);ctx.save();ctx.translate(q.x,q.y);ctx.rotate(-t.ang*D2R);ctx.font=px+'px system-ui';ctx.fillText(t.s,0,0);ctx.restore()}
 ctx.restore()}
// Trappen under musa: hele løpet i etasjen den starter i, hullet i etasjen den kommer opp i
const hitStair=pm=>M.stairs.slice().reverse().find(st=>{if(lvlOf(st)!==curLvl&&st.to!==curLvl)return false;const a=stairArea(st,curLvl);return a&&inPoly(pm,a)});
// Utsparingen under musa (only: bare de som ikke følger en trapp eller pipe)
const hitSopen=(pm,only)=>here('slabOpenings').slice().reverse().find(o=>{if(only&&(o.stair||o.post))return false;const r=openingRing(o);return r&&inPoly(pm,r)});
function drawFound(){if(tool==='found')return;for(const f of here('found')){const on=selHas(f.id);drawFoundOne(f,on?C.red:C.mute,on?C.soft:null)}}
const hitFound=pm=>[...here('found')].reverse().find(f=>foundSolids(f).some(s=>inPoly(pm,s.outer)&&!s.holes.some(h=>inPoly(pm,h))));
function strokeFurn(f,col,lw){ctx.strokeStyle=col;ctx.lineWidth=lw;for(const q of furnPolys(f)){ctx.setLineDash(q.dash?[4,3]:[]);ctx.beginPath();q.pts.forEach((p,i)=>{const s=toS(p);i?ctx.lineTo(s.x,s.y):ctx.moveTo(s.x,s.y)});if(q.closed)ctx.closePath();ctx.stroke()}ctx.setLineDash([])}
// Romskille: tynn stiplet linje, bare der den ligger utenfor veggene (splitSegs). Valgt eller under musa: rødt.
function drawRoomSplits(){ctx.save();for(const s of here('roomSplits')){const on=selHas(s.id)||(hover&&hover.splitId===s.id);ctx.strokeStyle=on?C.red:C.ink;ctx.lineWidth=on?2:1;ctx.setLineDash([8,5]);
 for(const[a,b]of splitSegs(s))line(a,b)}ctx.restore()}
// Romskillet under musa (innen 5 px fra linjen)
const hitSplit=pm=>{const tol=5/view.s;return here('roomSplits').slice().reverse().find(s=>s.pts.some((p,i)=>i&&segDist(pm,s.pts[i-1],p).d<tol))};
function drawFurn(){for(const f of here('furn')){const on=selHas(f.id);if(on){path(furnShape(f));ctx.fillStyle=C.soft;ctx.fill()}strokeFurn(f,on?C.red:C.ink,on?1.6:1);if(furnLabelOn(f))drawFurnLabel(f,on?C.red:C.ink)}}
// Navnet på møbelet midt i det (eller flyttet, lab), dreid med møbelet (aldri på hodet). 150 mm høyt, høyst 14 px, og ikke når det blir for smått å lese.
function drawFurnLabel(f,col){const px=Math.min(14,150*view.s);if(px<6)return;const s=toS(furnLabelAt(f));ctx.save();ctx.translate(s.x,s.y);ctx.rotate(-furnLabelAng(f)*D2R);ctx.font=`${px}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.lineWidth=3;ctx.strokeStyle=C.paper;ctx.strokeText(furnName(f),0,0);ctx.fillStyle=col;ctx.fillText(furnName(f),0,0);ctx.restore()}
// Møbelet under musa (det øverste)
const hitFurn=pm=>[...here('furn')].reverse().find(f=>inPoly(pm,furnShape(f)));
function postPoly(p){const c=Math.cos(p.ang*D2R),s=Math.sin(p.ang*D2R),hw=p.w/2,hd=p.d/2;return[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([x,y])=>({x:p.x+x*c-y*s,y:p.y+x*s+y*c}))}
function drawPosts(){for(const p of postsOn(curLvl)){const on=selHas(p.id);ctx.strokeStyle=on?C.red:C.ink;ctx.lineWidth=on?2:1.3;ctx.fillStyle=on?C.soft:C.paper;
 if(p.kind==='pipe'&&p.sq){const P=postPoly({...p,w:p.dia,d:p.dia}),Q=postPoly({...p,w:p.dia*0.6,d:p.dia*0.6});path(P);ctx.fill();ctx.stroke();path(Q);ctx.stroke()}
 else if(p.kind==='pipe'){const s=toS(p),R=Math.max(2,p.dia/2*view.s);ctx.beginPath();ctx.arc(s.x,s.y,R,0,7);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(s.x,s.y,R*0.55,0,7);ctx.stroke()}
 else if(p.round){const s=toS(p),R=Math.max(2,p.w/2*view.s);ctx.beginPath();ctx.arc(s.x,s.y,R,0,7);ctx.fill();ctx.stroke();const k=R*0.7;ctx.beginPath();ctx.moveTo(s.x-k,s.y-k);ctx.lineTo(s.x+k,s.y+k);ctx.moveTo(s.x+k,s.y-k);ctx.lineTo(s.x-k,s.y+k);ctx.stroke()}
 else{const P=postPoly(p);path(P);ctx.fill();ctx.stroke();line(P[0],P[2]);line(P[1],P[3])}}}
function drawRoofs(){for(const r of here('roofs')){const F=roofFrame(r),on=selHas(r.id),col=on?C.red:C.roof,cg=roofCutOf(r);ctx.strokeStyle=col;ctx.lineWidth=on?2:1.3;
 // fløy skåret mot andre fløyer: ytterkanten stiplet, mønet strek-prikk der det synes, kilrenner tynn heltrukket strek
 if(cg){for(const l of cg.lines){if(l.t==='raft'||l.t==='gavl')ctx.setLineDash([9,5]);else if(l.t==='mone')ctx.setLineDash([16,4,3,4]);else{ctx.setLineDash([]);ctx.lineWidth=on?1.6:1}line(l.a,l.b);ctx.lineWidth=on?2:1.3}}
 else{ctx.setLineDash([9,5]);path(roofOutline(F));ctx.stroke();
 if(r.kind==='gable'){ctx.setLineDash([16,4,3,4]);line(P2(F,-F.g1,F.W/2),P2(F,F.L+F.g2,F.W/2))}}
 // mønelinjen slik den er tegnet, med grep i endene, når fløyen er valgt
 // (grepet under musa eller som dras, er fylt og større: takvisningen, ridgeGripEl i 04)
 if(r.ridge&&on){ctx.setLineDash([]);ctx.lineWidth=1;const a=ridgePt(r.ridge.a),b=ridgePt(r.ridge.b);line(a,b);const hg=drag&&drag.type==='ridge'?drag:hover&&hover.rgrip;
  for(const[e,p]of[['a',a],['b',b]]){const q=toS(p),hi=hg&&hg.id===r.id&&hg.e===e,h=hi?5:4;ctx.fillStyle=hi?C.red:C.paper;ctx.fillRect(q.x-h,q.y-h,2*h,2*h);ctx.strokeRect(q.x-h,q.y-h,2*h,2*h)}ctx.lineWidth=2}
 ctx.setLineDash([]);
 if(r.kind==='shed'){const a=P2(F,F.L/2,F.W*0.8),b=P2(F,F.L/2,F.W*0.2),sa=toS(a),sb=toS(b),u=V.norm(V.sub(sb,sa));line(a,b);ctx.beginPath();ctx.moveTo(sb.x,sb.y);ctx.lineTo(sb.x-u.x*10-u.y*5,sb.y-u.y*10+u.x*5);ctx.lineTo(sb.x-u.x*10+u.y*5,sb.y-u.y*10-u.x*5);ctx.closePath();ctx.fillStyle=col;ctx.fill()}
 const m=toS(P2(F,F.L/2,r.kind==='gable'?F.W/2:F.W/2)),lab=`${ROOF_KINDS[r.kind]}${r.kind==='flat'?'':' '+dec(r.pitch)+'°'}`;
 ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';const tw=ctx.measureText(lab).width;ctx.fillStyle=C.paper;ctx.globalAlpha=.8;ctx.fillRect(m.x-tw/2-3,m.y-18,tw+6,15);ctx.globalAlpha=1;ctx.fillStyle=col;ctx.fillText(lab,m.x,m.y-4);ctx.textAlign='start';ctx.textBaseline='alphabetic'}}
function textBox(t){const w=Math.max(1,t.s.length)*t.h*0.6,h=t.h*1.25,c=Math.cos(t.ang*D2R),s=Math.sin(t.ang*D2R);return[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y])=>({x:t.x+x*c-y*s,y:t.y+x*s+y*c}))}
function drawTexts(){for(const t of here('texts')){const px=t.h*view.s;if(px<3)continue;const on=selHas(t.id),s=toS(t);
 ctx.save();ctx.translate(s.x,s.y);ctx.rotate(-t.ang*D2R);ctx.font=`600 ${px}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=on?C.red:C.ink;ctx.fillText(t.s,0,0);ctx.restore();
 if(on){ctx.strokeStyle=C.red;ctx.lineWidth=1;ctx.setLineDash([3,3]);path(textBox(t));ctx.stroke();ctx.setLineDash([])}}}
function drawDim(m,on){ctx.save();ctx.strokeStyle=ctx.fillStyle=on?C.red:C.ink;ctx.lineWidth=1;ctx.font='12px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';
 if(m.kind==='lin'){const g=linGeom(m),k=1/view.s;
  for(const[p,e]of[[g.p1,g.e1],[g.p2,g.e2]]){const v=V.sub(e,p),L=V.len(v);if(L*view.s>5){const u=V.norm(v);line(V.add(p,V.mul(u,4*k)),V.add(e,V.mul(u,6*k)))}}
  line(V.add(g.e1,V.mul(g.d,-6*k)),V.add(g.e2,V.mul(g.d,6*k)));
  const tick=V.mul(V.norm(V.add(g.d,g.n)),5*k);ctx.lineWidth=2;for(const e of[g.e1,g.e2])line(V.sub(e,tick),V.add(e,tick));
  const sm=toS(V.mul(V.add(g.e1,g.e2),.5));let ang=-Math.atan2(g.d.y,g.d.x);if(ang>Math.PI/2+1e-6)ang-=Math.PI;if(ang<-Math.PI/2-1e-6)ang+=Math.PI;
  ctx.translate(sm.x,sm.y);ctx.rotate(ang);ctx.fillText(fmt(g.val),0,-3)}
 else{const g=angGeom(m),sc=toS(g.c),R=g.r*view.s;ctx.beginPath();ctx.arc(sc.x,sc.y,R,-g.a1,-g.a1-g.sw,true);ctx.stroke();
  for(const a of[g.a1,g.a1+g.sw])line(g.c,V.add(g.c,{x:Math.cos(a)*g.r*1.08,y:Math.sin(a)*g.r*1.08}));
  const am=g.a1+g.sw/2;ctx.textBaseline='middle';ctx.fillText(dec(g.val)+'°',sc.x+Math.cos(am)*(R+18),sc.y-Math.sin(am)*(R+14))}
 ctx.restore()}
function dimLabel(a,b,off){const d=V.norm(V.sub(b,a)),n=V.perp(d),m=V.add(V.mul(V.add(a,b),.5),V.mul(n,off)),s=toS(m);
 let ang=-Math.atan2(d.y,d.x);if(ang>Math.PI/2)ang-=Math.PI;if(ang<-Math.PI/2)ang+=Math.PI;
 ctx.save();ctx.translate(s.x,s.y);ctx.rotate(ang);ctx.font='600 12px system-ui';const tx=fmt(V.dist(a,b));const tw=ctx.measureText(tx).width;
 ctx.fillStyle=C.paper;ctx.fillRect(-tw/2-4,-9,tw+8,18);ctx.fillStyle=C.red;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(tx,0,0);ctx.restore()}
function drawOverlays(){
 if(lockDir&&lockFrom){ctx.strokeStyle=C.red;ctx.lineWidth=1;ctx.setLineDash([2,4]);line(V.add(lockFrom,V.mul(lockDir,-1e5)),V.add(lockFrom,V.mul(lockDir,1e5)));ctx.setLineDash([])}
 if(act&&(act.type==='move'||act.type==='moveEnd')&&act.dl){ctx.strokeStyle=C.red;ctx.lineWidth=1;ctx.setLineDash([6,4]);line(act.base,V.add(act.base,act.dl));ctx.setLineDash([])}
 if(act&&(act.type==='rot'||act.type==='rotPick')){const p=toS(act.pivot);ctx.strokeStyle=C.red;ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(p.x,p.y,5,0,7);ctx.stroke();
  if(act.type==='rot'){ctx.beginPath();ctx.arc(p.x,p.y,40,-act.ang0,-act.ang0-(act.ang||0),(act.ang||0)>0);ctx.stroke();ctx.setLineDash([4,3]);
   line(act.pivot,V.add(act.pivot,V.mul({x:Math.cos(act.ang0),y:Math.sin(act.ang0)},60/view.s)));ctx.setLineDash([])}
  else{ctx.setLineDash([4,3]);line(act.pivot,hover?hover.p:mouseM);ctx.setLineDash([])}}
 if(drag&&drag.type==='grip'&&drag.moved&&drag.to){ctx.strokeStyle=C.red;ctx.lineWidth=1;ctx.setLineDash([6,4]);line(drag.p0,drag.to);ctx.setLineDash([])}
 const one=selOne();
 if(one&&one.k==='wall'&&tool==='select'){const w=one.e;ctx.fillStyle=C.paper;ctx.strokeStyle=C.red;ctx.lineWidth=2;
  for(const p of[w.a,w.b]){const s=toS(p);ctx.beginPath();ctx.arc(s.x,s.y,6,0,7);ctx.fill();ctx.stroke()}dimLabel(w.a,w.b,T(w).t/2+250)}
 if(one&&one.k==='furn'&&tool==='select'){const R=furnRect(one.e);dimLabel(R[0],R[1],-180);dimLabel(R[1],R[2],-180)}
 if(tool==='wall'&&chain&&hover){const ty=M.types[TS.wall.type]||TYPES.yv,sg=TS.wall.just==='L'?-1:TS.wall.just==='R'?1:0,o=V.mul(V.perp(V.norm(V.sub(hover.p,chain.from))),sg*ty.t/2);
  const fake={id:'_',a:V.add(chain.from,o),b:V.add(hover.p,o),type:TS.wall.type};
  if(V.dist(fake.a,fake.b)>1){ctx.globalAlpha=.55;path(wallPoly(fake));ctx.fillStyle=ty.c;ctx.fill();ctx.strokeStyle=C.red;ctx.lineWidth=1.5;ctx.stroke();ctx.globalAlpha=1;dimLabel(fake.a,fake.b,ty.t/2+250)}}
 if((tool==='door'||tool==='window')&&hover&&hover.wall&&W(hover.wall)){const w=W(hover.wall),d=wdir(w),n=V.perp(d),t=T(w).t/2+60,c=V.add(w.a,V.mul(d,hover.off)),h=TS[tool].width/2;
  ctx.strokeStyle=C.red;ctx.lineWidth=2;path([V.add(V.add(c,V.mul(d,-h)),V.mul(n,t)),V.add(V.add(c,V.mul(d,h)),V.mul(n,t)),V.add(V.add(c,V.mul(d,h)),V.mul(n,-t)),V.add(V.add(c,V.mul(d,-h)),V.mul(n,-t))]);ctx.stroke()
  // døra under musa med hengsel og slag (S bytter)
  if(tool==='door'&&TS.door.door.style!=='aapning'){const sg=TS.door.swing>=0?1:-1,t0=T(w).t/2,R_=TS.door.hand==='R',hf=V.add(V.add(c,V.mul(d,R_?h:-h)),V.mul(n,sg*t0)),of=V.add(V.add(c,V.mul(d,R_?-h:h)),V.mul(n,sg*t0)),wd=2*h,le=V.add(hf,V.mul(n,sg*wd));
   ctx.lineWidth=1.5;line(hf,le);ctx.setLineDash([4,3]);ctx.beginPath();const v0=V.sub(le,hf),v1=V.sub(of,hf),a0=Math.atan2(v0.y,v0.x);let da=Math.atan2(v1.y,v1.x)-a0;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;
   for(let i=0;i<=20;i++){const a=a0+da*i/20,q=toS({x:hf.x+Math.cos(a)*wd,y:hf.y+Math.sin(a)*wd});i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)}ctx.stroke();ctx.setLineDash([])}}
 if(tool==='roof'&&hover&&hover.roof){const F=roofFrame(hover.roof);ctx.strokeStyle=C.red;ctx.lineWidth=2;ctx.setLineDash([9,5]);path(roofOutline(F));ctx.stroke();
  if(hover.roof.kind==='gable'){ctx.setLineDash([16,4,3,4]);line(P2(F,-F.g1,F.W/2),P2(F,F.L+F.g2,F.W/2))}ctx.setLineDash([])}
 // mønelinje under tegning: strek fra første punkt til musa (eller til andre punkt)
 if(tool==='roof'&&rdraw){const b=rdraw.b||(hover&&hover.p);ctx.strokeStyle=C.red;ctx.lineWidth=2;if(b){line(rdraw.a,b);if(!rdraw.b)dimLabel(rdraw.a,b,250)}
  for(const p of[rdraw.a,rdraw.b])if(p){const q=toS(p);ctx.fillStyle=C.red;ctx.fillRect(q.x-4,q.y-4,8,8)}}
 if(tool==='found'&&hover&&hover.found){drawFoundOne(hover.found,C.red,null)}
 // frihåndsfundament under tegning: punktene, strek til musa og fundamentet slik det blir
 if(fdAny()&&fdraw&&fdraw.pts.length){const pts=[...fdraw.pts,...(hover&&hover.p?[hover.p]:[])],k=TS.found.kind;
  if(tool==='rsplit'){}else if(tool!=='found'){if(pts.length>=3){ctx.save();ctx.globalAlpha=.45;path(pts);ctx.fillStyle=C.soft;ctx.fill();ctx.restore()}}
  else if(pts.length>=(k==='stripe'?2:3))drawFoundOne({...foundArgs(),walls:[],paths:[pts]},C.red,C.soft);
  // ring rundt første punkt: klikk der for å lukke
  if(fdraw.pts.length>=(tool==='rsplit'?3:2)&&!(tool==='found'&&k==='stripe')){const a=toS(fdraw.pts[0]);ctx.strokeStyle=C.red;ctx.lineWidth=1;ctx.beginPath();ctx.arc(a.x,a.y,8,0,7);ctx.stroke()}
  ctx.strokeStyle=C.red;ctx.lineWidth=1.5;ctx.setLineDash([]);ctx.beginPath();pts.forEach((p,i)=>{const q=toS(p);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)});ctx.stroke();
  for(const p of fdraw.pts){const q=toS(p);ctx.fillStyle=C.red;ctx.fillRect(q.x-3,q.y-3,6,6)}
  if(hover&&hover.p)dimLabel(fdraw.pts[fdraw.pts.length-1],hover.p,250)}
 if(tool==='furn'&&hover&&hover.furn){ctx.globalAlpha=.8;strokeFurn(hover.furn,C.red,1.5);ctx.globalAlpha=1}
 // trappen under musa (E): løpet slik det blir, rødt når det har avvik fra TEK17
 if(tool==='stair'&&hover&&hover.stair){ctx.globalAlpha=.85;drawStairSym(hover.stair,C.red,false);ctx.globalAlpha=1;if(stdraw){const q=toS(stdraw.p);ctx.fillStyle=C.red;ctx.fillRect(q.x-4,q.y-4,8,8)}}
 // utsparing (H): rektangelet fra første hjørne til musa
 if(tool==='sopen'&&sodraw){const b=hover&&hover.p?hover.p:mouseM,a=sodraw.a,r=[a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}];ctx.save();ctx.globalAlpha=.45;path(r);ctx.fillStyle=C.soft;ctx.fill();ctx.restore();ctx.strokeStyle=C.red;ctx.lineWidth=1.5;path(r);ctx.stroke();
  dimLabel(a,{x:b.x,y:a.y},b.y>a.y?-250:250);dimLabel({x:b.x,y:a.y},b,b.x>a.x?-250:250)}
 if(tool==='post'&&hover&&hover.p){const s=toS(hover.p),R=Math.max(3,(TS.post.kind==='pipe'?TS.post.dia/2:Math.max(TS.post.w,TS.post.d)/2)*view.s);ctx.strokeStyle=C.red;ctx.lineWidth=1.5;ctx.beginPath();
  if(TS.post.kind==='pipe')ctx.arc(s.x,s.y,R,0,7);else ctx.rect(s.x-R,s.y-R,2*R,2*R);ctx.stroke()}
 if(tool==='dim'){const pv=dimPreview(mouseM);if(pv)drawDim(pv,true);else if(dimSt){const a=toS(RP(dimSt.c||dimSt.p1)),b=toS(hover?hover.p:mouseM);ctx.strokeStyle=C.red;ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([])}}
 if(drag&&drag.type==='band'&&drag.moved){const a=drag.s0,b=drag.s1,cross=b.x<a.x,col=cross?C.selc:C.selw;ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=1.2;
  ctx.globalAlpha=.08;ctx.fillRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));ctx.globalAlpha=1;if(cross)ctx.setLineDash([6,4]);
  ctx.strokeRect(Math.min(a.x,b.x)+.5,Math.min(a.y,b.y)+.5,Math.abs(b.x-a.x),Math.abs(b.y-a.y));ctx.setLineDash([])}
 // dør eller vindu på linje med en annen åpning eller et hjørne: stiplet hjelpelinje
 if(hover&&hover.oguide){const a=toS(hover.oguide.a),b=toS(hover.oguide.b);ctx.strokeStyle=C.red;ctx.lineWidth=1;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=1.5}
 const showSnap=hover&&hover.kind&&hover.p&&(lockDir||(mainView==='d2'&&(isD2Tool(tool)||(drag&&drag.type==='d2grip')))||(['wall','dim','move','rotate','post','text','found','slab','rsplit'].includes(tool)||(tool==='roof'&&TS.roof.ridge==='draw'))||(drag&&(drag.type==='end'||drag.type==='group')));
 if(showSnap){const s=toS(hover.p);ctx.strokeStyle=C.red;ctx.lineWidth=1.5;
  for(const g of[hover.guide,hover.guide2])if(g){const a=toS(g);ctx.setLineDash([5,4]);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(s.x,s.y);ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=1.5}
  ctx.beginPath();switch(hover.kind){case'pkt':ctx.rect(s.x-6,s.y-6,12,12);break;case'senter':ctx.arc(s.x,s.y,6,0,7);ctx.moveTo(s.x-3,s.y);ctx.lineTo(s.x+3,s.y);ctx.moveTo(s.x,s.y-3);ctx.lineTo(s.x,s.y+3);break;case'kvadrant':case'hjorne':ctx.moveTo(s.x,s.y-8);ctx.lineTo(s.x+8,s.y);ctx.lineTo(s.x,s.y+8);ctx.lineTo(s.x-8,s.y);ctx.closePath();break;
   case'grid':ctx.arc(s.x,s.y,3,0,7);ctx.moveTo(s.x-8,s.y);ctx.lineTo(s.x+8,s.y);ctx.moveTo(s.x,s.y-8);ctx.lineTo(s.x,s.y+8);break;case'midt':ctx.moveTo(s.x,s.y-7);ctx.lineTo(s.x+7,s.y+5);ctx.lineTo(s.x-7,s.y+5);ctx.closePath();break;
   case'vinkelrett':ctx.moveTo(s.x-7,s.y-7);ctx.lineTo(s.x-7,s.y+7);ctx.lineTo(s.x+7,s.y+7);ctx.moveTo(s.x-7,s.y);ctx.lineTo(s.x,s.y);ctx.lineTo(s.x,s.y+7);break;
   case'vegg':case'kryss':case'mone':case'skille':case'skjaer':case'paa':case'treff':ctx.moveTo(s.x-6,s.y-6);ctx.lineTo(s.x+6,s.y+6);ctx.moveTo(s.x+6,s.y-6);ctx.lineTo(s.x-6,s.y+6);break;case'linje':ctx.arc(s.x,s.y,5,0,7);break;
   default:ctx.moveTo(s.x-7,s.y);ctx.lineTo(s.x+7,s.y);ctx.moveTo(s.x,s.y-7);ctx.lineTo(s.x,s.y+7)}ctx.stroke();
  if(KIND[hover.kind]){ctx.font='600 12px system-ui';ctx.fillStyle=C.red;ctx.fillText(KIND[hover.kind],s.x+10,s.y-10)}}}

/* ================= Treff og markering ================= */
function hitWall(pm,extra=4){let best=null,bd=1e18;for(const w of here('walls')){const r=segDist(pm,w.a,w.b);if(r.d<T(w).t/2+extra/view.s&&r.d<bd){bd=r.d;best={w,t:r.t}}}return best}
function hitOpening(pm){return here('openings').find(o=>W(o.wall)&&inPoly(pm,openRect(o,4/view.s)))}
function hitDoorSwing(pm){const tol=5/view.s;return here('openings').find(o=>{if(o.kind!=='door'||isGap(o)||!W(o.wall))return false;const w=W(o.wall),d=wdir(w),n=V.perp(d),t=T(w).t/2,c=V.add(w.a,V.mul(d,o.offset)),h=o.width/2,sg=o.swing>=0?1:-1;
 const hinge=V.add(c,V.mul(d,o.hand==='R'?h:-h)),other=V.add(c,V.mul(d,o.hand==='R'?-h:h)),hf=V.add(hinge,V.mul(n,sg*t)),of=V.add(other,V.mul(n,sg*t)),le=V.add(hf,V.mul(n,sg*o.width));
 if(segDist(pm,hf,le).d<tol)return true;if(Math.abs(V.dist(pm,hf)-o.width)>tol)return false;const v=V.sub(pm,hf);return V.dot(v,V.sub(le,hf))>=-tol&&V.dot(v,V.sub(of,hf))>=-tol})}
function hitPost(pm){const tol=4/view.s;return postsOn(curLvl).find(p=>p.kind==='pipe'?V.dist(pm,p)<p.dia/2+tol:inPoly(pm,postPoly({...p,w:p.w+2*tol,d:p.d+2*tol})))}
function hitText(pm){return here('texts').find(t=>inPoly(pm,textBox(t)))}
function hitDim(s){const pm=toM(s),tol=6/view.s;return here('dims').find(m=>{if(m.kind==='lin'){const g=linGeom(m);return segDist(pm,g.e1,g.e2).d<tol}
 const g=angGeom(m),a=Math.atan2(pm.y-g.c.y,pm.x-g.c.x),da=((a-g.a1)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);return Math.abs(V.dist(pm,g.c)-g.r)<tol&&da<=g.sw})}
function hitRoof(s){const pm=toM(s),tol=6/view.s;return here('roofs').find(r=>{const F=roofFrame(r),cg=roofCutOf(r);if(cg)return cg.lines.some(l=>segDist(pm,l.a,l.b).d<tol);const P=roofOutline(F);for(let i=0;i<4;i++)if(segDist(pm,P[i],P[(i+1)%4]).d<tol)return true;
 return r.kind==='gable'&&segDist(pm,P2(F,-F.g1,F.W/2),P2(F,F.L+F.g2,F.W/2)).d<tol})}
function hitAny(s){if(mainView==='d2')return hit2d(s);if(mainView==='roof'){const pm=toM(s),p=hitPost(pm);if(p)return p.id;const r=hitRoof(s);if(r)return r.id;const ri=here('roofs').slice().reverse().find(r=>inRoof(pm,r));return ri?ri.id:null}
// Ligger punktet innenfor taket? For en skåret fløy: der fløyen synes etter skjæringen (så klikk på hovedtaket ikke treffer fløyen under)
function inRoof(p,r){const cg=roofCutOf(r);if(!cg)return inPoly(p,roofOutline(roofFrame(r)));return cg.faces.some(f=>inPoly(p,f.rings[0])&&!f.rings.slice(1).some(h=>inPoly(p,h)))}
 const pm=toM(s),dm=hitDim(s);if(dm)return dm.id;const o=hitOpening(pm)||hitDoorSwing(pm);if(o)return o.id;const p=hitPost(pm);if(p)return p.id;
 const t=hitText(pm);if(t)return t.id;const w=hitWall(pm);if(w&&w.w&&segDist(pm,w.w.a,w.w.b).d<T(w.w).t/2)return w.w.id;
 const rs=hitSplit(pm);if(rs)return rs.id;
 const fu=hitFurn(pm);if(fu)return fu.id;
 const st=hitStair(pm);if(st)return st.id;const so=hitSopen(pm,true);if(so)return so.id;
 if(!w){const fo=hitFound(pm);if(fo&&(fo.kind!=='slab'||!regionAt(pm)))return fo.id}if(w)return w.w.id;const r=hitRoof(s);if(r)return r.id;const g=regionAt(pm),q=g&&here('rooms').find(x=>roomRegion(x)===g);return q?q.id:null}
const selHas=id=>SEL.includes(id);
function selOne(){return SEL.length===1?findEl(SEL[0]):null}
// 2D-strekene kan bare være valgt i 2D-visningen, og bare i tegningen som vises og på synlige lag. I 2D-visningen kan ikke noe annet være valgt.
function pruneSel(){SEL=SEL.filter(id=>{const f=findEl(id);return f&&(f.k==='d2'?mainView==='d2'&&f.e.dwg===curDwg&&d2LayerOf(f.e,DWG(curDwg)).on:mainView!=='d2')})}
function shapesOf(k,e){
 if(k==='wall')return[{pts:wallPoly(e),closed:true,area:true}];
 if(k==='open')return W(e.wall)?[{pts:openRect(e),closed:true,area:true}]:[];
 if(k==='dim'){if(e.kind==='lin'){const g=linGeom(e);return[{pts:[g.e1,g.e2]}]}const g=angGeom(e),pts=[];for(let i=0;i<=12;i++){const a=g.a1+g.sw*i/12;pts.push(V.add(g.c,{x:Math.cos(a)*g.r,y:Math.sin(a)*g.r}))}return[{pts}]}
 if(k==='roof')return[{pts:roofOutline(roofFrame(e)),closed:true}];
 if(k==='post')return[{pts:e.kind==='pipe'?postPoly({...e,w:e.dia,d:e.dia,ang:e.sq?e.ang:0}):postPoly(e),closed:true,area:true}];
 if(k==='text')return[{pts:textBox(e),closed:true,area:true}];
 if(k==='room'){const g=roomRegion(e);return g?[{pts:g.ring,closed:true}]:[]}
 if(k==='furn')return[{pts:furnShape(e),closed:true,area:true}];
 if(k==='rsplit')return[{pts:e.pts}];
 if(k==='found')return foundSolids(e).map(s=>({pts:s.outer,closed:true}));
 if(k==='slab')return slabSolids(e).map(s=>({pts:s.outer,closed:true}));
 if(k==='stair')return[{pts:stairGeom(e).outline,closed:true,area:true}];
 // en utsparing som følger en trapp eller pipe, velges sammen med den (ikke med vindu)
 if(k==='sopen'){if(e.stair||e.post)return[];const r=openingRing(e);return r?[{pts:r,closed:true,area:true}]:[]}
 return[]}
function segRect(a,b,R){let t0=0,t1=1;const dx=b.x-a.x,dy=b.y-a.y;
 for(const[p,q]of[[-dx,a.x-R.x0],[dx,R.x1-a.x],[-dy,a.y-R.y0],[dy,R.y1-a.y]]){if(p===0){if(q<0)return false}else{const r=q/p;if(p<0){if(r>t1)return false;if(r>t0)t0=r}else{if(r<t0)return false;if(r<t1)t1=r}}}return true}
const inRect=(p,R)=>p.x>=R.x0&&p.x<=R.x1&&p.y>=R.y0&&p.y<=R.y1;
// Venstre→høyre: alt som er helt omsluttet. Høyre→venstre: alt som berøres.
// Piper fra etasjene under som går gjennom etasjen (postsOn), er med. Bare det som kan velges i visningen (selectableIn), tas med.
function bandSelect(R,crossing){if(mainView==='d2')return band2d(R,crossing);const out=[],pIds=new Set(postsOn(curLvl).map(p=>p.id));
 for(const[k,l]of Object.entries(LISTS))for(const e of M[l]){if(k==='annot'||k==='slab'||(k==='post'?!pIds.has(e.id):!onLvl(e)))continue;if(mainView==='roof'&&k!=='roof'&&k!=='post')continue;if(mainView==='slab'&&k!=='sopen')continue;if(crossing&&k==='room')continue;const sh=shapesOf(k,e);if(!sh.length)continue;const pts=sh.flatMap(s=>s.pts);
  if(!crossing){if(pts.every(p=>inRect(p,R)))out.push(e.id);continue}
  let hit=pts.some(p=>inRect(p,R));
  for(const s of sh){if(hit)break;const n=s.pts.length;for(let i=0;i<(s.closed?n:n-1);i++)if(segRect(s.pts[i],s.pts[(i+1)%n],R)){hit=true;break}
   if(!hit&&s.area&&inPoly({x:(R.x0+R.x1)/2,y:(R.y0+R.y1)/2},s.pts))hit=true}
  if(hit)out.push(e.id)}
 return out.filter(id=>selectableIn(mainView,id))}
