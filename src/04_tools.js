/* ================= Verktøy og tilstand ================= */
const TS={wall:{type:'yv',height:2400,base:0,just:'C',len:3000,ang:0},
 door:{width:900,height:2100,sill:0,hand:'L',swing:1,door:{style:'tett'}},
 window:{width:1000,height:1000,sill:900,hand:'L',swing:1,win:{op:'side',sashes:2,mx:0,my:0,frame:60}},
 roof:{kind:'gable',pitch:27,ridge:'long',over:{eave:500,g1:400,g2:400},thick:250,mat:'papp',hi:1},
 post:{kind:'post',round:0,sq:0,w:98,d:98,dia:150,z0:0,z1:2400,ang:0,pipeTop:600},
 text:{s:'Rom',h:250},furn:{type:'koye2',ang:0,wall:1,w:800,d:2000,h:1700},slab:{kind:'bjelkelag',free:0,...SLAB_DEF,edge:'auto'},found:{kind:'ring',free:0,...FOUND_DEF},
 room:{},move:{dx:0,dy:0},rotate:{ang:90,pivot:'a'},dim:{kind:'lin',mode:'a'}};
let tool='select',hover=null,chain=null,drag=null,act=null,typed='',shift=false,lockDir=null,lockFrom=null,lastOp=null,dimSt=null;
let mouseM={x:0,y:0},mouseS={x:0,y:0};
const KIND={laas:'Låst retning',pkt:'Endepunkt',midt:'Midtpunkt',vegg:'På vegg',kryss:'Treffer vegg',linje:'På linje',orto:'',fri:''};

/* ================= Snapping ================= */
function wallLines(w){const d=wdir(w),n=V.perp(d),t=T(w).t/2,L=wlen(w);return[0,t,-t].map(o=>({p:V.add(w.a,V.mul(n,o)),d,L,ext:t}))}
const rnd=p=>({x:Math.round(p.x/10)*10,y:Math.round(p.y/10)*10});
function snap(sp,{from=null,exclude=[],skipWalls=[]}={}){
 if(from&&lockDir){const r=snap(sp,{exclude,skipWalls});let k=V.dot(V.sub(r.p,from),lockDir);if(r.kind==='fri')k=Math.round(k/10)*10;
  return{p:rp(V.add(from,V.mul(lockDir,k))),kind:'laas',guide:r.kind!=='fri'?r.p:null}}
 const pm=toM(sp),tol=10/view.s,ok=w=>onLvl(w)&&!skipWalls.includes(w.id)&&wlen(w)>1;
 const eps=[];for(const w of M.walls)if(onLvl(w))for(const e of['a','b'])if(!exclude.includes(w.id+e))eps.push({x:w[e].x,y:w[e].y,ref:{w:w.id,e}});
 for(const p of M.posts)if(onLvl(p)&&!exclude.includes(p.id))eps.push({x:p.x,y:p.y});
 // hjørnene i etasjen under (den grå skissen) kan også festes til
 {const i=lvlIdx(curLvl);if(i>0){const lv=M.levels[i-1].id;for(const w of M.walls)if(lvlOf(w)===lv)for(const e of['a','b'])eps.push({x:w[e].x,y:w[e].y})}}
 let best=null,bd=tol;const cand=(p,kind,extra={})=>{const dd=V.dist(p,pm);if(dd<bd){bd=dd;best={p:rp(p),kind,...extra}}};
 // 1. endepunkter i vegger, stolper og underlag, midtpunkter
 eps.forEach(p=>cand(p,'pkt',p.ref?{ref:p.ref}:{}));
 if(!best&&U&&U.on){const P=U.pts;for(let i=0;i<P.length;i+=2)if(Math.abs(P[i]-pm.x)<bd&&Math.abs(P[i+1]-pm.y)<bd)cand({x:P[i],y:P[i+1]},'pkt')}
 if(!best)for(const w of M.walls)if(ok(w))cand(V.mul(V.add(w.a,w.b),.5),'midt');
 if(best)return best;
 // 2. rett vinkel fra forrige punkt: treff på vegg, eller på linje med et endepunkt
 let ray=null;if(from){const v=V.sub(pm,from);if(V.len(v)>1){const a=Math.atan2(v.y,v.x),sa=Math.round(a/(Math.PI/4))*Math.PI/4;if(Math.abs(a-sa)<0.05)ray={x:Math.cos(sa),y:Math.sin(sa)}}}
 if(ray){for(const w of M.walls)if(ok(w))for(const l of wallLines(w)){const I=inter(from,ray,l.p,l.d);if(!I)continue;const s=V.dot(V.sub(I,l.p),l.d);
   if(s<-l.ext||s>l.L+l.ext||V.dot(V.sub(I,from),ray)<=1)continue;cand(I,'kryss')}
  if(best)return best;
  for(const E of eps){const s=V.dot(V.sub(E,from),ray);if(s<=1)continue;const P=V.add(from,V.mul(ray,s));if(V.dist(P,E)<1)continue;cand(P,'linje',{guide:{x:E.x,y:E.y}})}
  if(best)return best}
 // 3. på en vegg (senterlinje eller flate)
 if(!ray)for(const w of M.walls)if(ok(w))for(const l of wallLines(w)){const s=V.dot(V.sub(pm,l.p),l.d);if(s<0||s>l.L)continue;cand(V.add(l.p,V.mul(l.d,Math.round(s/10)*10)),'vegg')}
 if(best)return best;
 if(ray){const L=Math.round(V.dot(V.sub(pm,from),ray)/10)*10;return{p:rp(V.add(from,V.mul(ray,L))),kind:'orto'}}
 // 4. på linje med endepunkter i x og/eller y
 let gx=null,gy=null,bx=tol,by=tol;for(const E of eps){const dx=Math.abs(E.x-pm.x),dy=Math.abs(E.y-pm.y);if(dx<bx){bx=dx;gx=E}if(dy<by){by=dy;gy=E}}
 if(gx||gy){const r=rnd(pm);return{p:{x:gx?gx.x:r.x,y:gy?gy.y:r.y},kind:'linje',guide:gx&&{x:gx.x,y:gx.y},guide2:gy&&{x:gy.x,y:gy.y}}}
 if(from){const v=V.sub(pm,from),L=Math.round(V.len(v)/10)*10;return{p:rp(V.add(from,V.mul(V.norm(v),L))),kind:'fri'}}
 return{p:rnd(pm),kind:'fri'}}
function endAt(s){let best=null,bd=9;for(const w of M.walls)if(onLvl(w))for(const e of['a','b']){const d=V.dist(toS(w[e]),s);if(d<bd){bd=d;best={w,e}}}return best}

/* ================= Gjenta siste operasjon med nytt tall ================= */
function setLastOp(o){lastOp=Object.assign(o,{histLen:hist.length,s:{...mouseS}})}
const lastValid=()=>!!lastOp&&hist.length>0&&hist.length===lastOp.histLen;
function redoLast(val){if(!lastValid())return false;const op=lastOp;lastOp=null;M=hist.pop();fut.length=0;op.redo(val);return true}
function opMove(ids,dir){return{kind:'move',what:'flyttingen',redo:L=>{run('moveSelection',{ids,dx:r1(dir.x*L),dy:r1(dir.y*L)},{keepLast:true});setLastOp(opMove(ids,dir))}}}
function opMoveEnd(id,e,p0,dir){return{kind:'move',what:'flyttingen',redo:L=>{run('moveEndpoint',{id,end:e,to:rp(V.add(p0,V.mul(dir,L)))},{keepLast:true});setLastOp(opMoveEnd(id,e,p0,dir))}}}
function opEndLen(id,e,other,dir){return{kind:'end',what:'lengden',redo:L=>{run('moveEndpoint',{id,end:e,to:rp(V.add(other,V.mul(dir,L)))},{keepLast:true});setLastOp(opEndLen(id,e,other,dir))}}}
function opRot(ids,pivot){return{kind:'rot',what:'vinkelen',redo:a=>{run('rotateSelection',{ids,angle:a,pivot},{keepLast:true});setLastOp(opRot(ids,pivot))}}}

/* ================= Vegg-kjede ================= */
function chainAdd(p){const ty=TS.wall.type,t=(M.types[ty]||TYPES.yv).t,j=TS.wall.just,sg=j==='L'?-1:j==='R'?1:0,c0=clone(chain),d=V.norm(V.sub(p,chain.from));
 const o=V.mul(V.perp(d),sg*t/2);let a=V.add(chain.from,o),b=V.add(p,o);const closing=V.dist(p,chain.start)<1&&chain.first;
 beginTx();if(sg&&chain.prev){const pw=W(chain.prev.id),I=pw&&inter(pw.a,chain.prev.d,a,d);if(I){pw.b=rp(I);a=I;logCmd('moveEndpoint',{id:pw.id,end:'b',to:rp(I)})}}
 const id=CMD.addWall({a,b,type:ty,height:TS.wall.height,base:TS.wall.base}),w=W(id);
 if(closing&&sg){const fw=W(chain.first.id),I=fw&&inter(w.a,d,fw.a,chain.first.d);if(I){w.b=rp(I);fw.a=rp(I);logCmd('moveEndpoint',{id:fw.id,end:'a',to:rp(I)})}}
 M.walls.forEach(clampOpenings);endTx('addWall',{a:w.a,b:w.b,type:ty,height:TS.wall.height,base:TS.wall.base});
 if(!chain.first)chain.first={id,d};chain.prev={id,d};if(closing)chain=null;else chain.from=p;
 setLastOp({kind:'wall',what:'veggen',redo:L=>{chain=clone(c0);chainAdd(rp(V.add(c0.from,V.mul(d,L))))}})}

/* ================= Mål-verktøy ================= */
const ptOf=r=>r.ref?{x:r.p.x,y:r.p.y,ref:r.ref}:{x:r.p.x,y:r.p.y};
function dimOffFor(st,pm){const g=linGeom({...st,off:0});return Math.round(V.dot(V.sub(pm,g.e1),g.n)/10)*10}
function dimClick(s,pm){const t=TS.dim;
 if(t.kind==='lin'){
  if(!dimSt){const r=snap(s);
   if(r.kind!=='pkt'&&r.kind!=='midt'){const o=hitOpening(pm);if(o){const w=W(o.wall),n=V.perp(wdir(w)),sd=V.dot(V.sub(pm,openCenter(o)),n)>=0?1:-1;
     const p1={...RP({ref:{o:o.id,j:1,side:sd}}),ref:{o:o.id,j:1,side:sd}},p2={...RP({ref:{o:o.id,j:2,side:sd}}),ref:{o:o.id,j:2,side:sd}};run('addDim',{kind:'lin',mode:'a',p1,p2,off:sd*400});return}
    const h=hitWall(pm,0);if(h){const w=h.w,n=V.perp(wdir(w)),sd=V.dot(V.sub(pm,w.a),n)>=0?1:-1,i1=sd>0?0:3,i2=sd>0?1:2,P=wallPoly(w);
     run('addDim',{kind:'lin',mode:'a',p1:{...rp(P[i1]),ref:{wp:w.id,i:i1}},p2:{...rp(P[i2]),ref:{wp:w.id,i:i2}},off:sd*600});return}}
   dimSt={p1:ptOf(r),mode:t.mode};return}
  if(!dimSt.p2){const r=snap(s,{from:dimSt.p1});if(V.dist(r.p,dimSt.p1)<1)return;dimSt.p2=ptOf(r);return}
  run('addDim',{kind:'lin',mode:dimSt.mode,p1:dimSt.p1,p2:dimSt.p2,off:dimOffFor(dimSt,pm)});dimSt=null;return}
 const r=snap(s);if(!dimSt){dimSt={c:ptOf(r)};return}if(!dimSt.p1){dimSt.p1=ptOf(r);return}if(!dimSt.p2){dimSt.p2=ptOf(r);return}
 run('addDim',{kind:'ang',c:dimSt.c,p1:dimSt.p1,p2:dimSt.p2,r:Math.max(100,Math.round(V.dist(pm,RP(dimSt.c))/10)*10)});dimSt=null}
function dimPreview(pm){if(!dimSt||!dimSt.p2)return null;if(TS.dim.kind==='lin')return{kind:'lin',mode:dimSt.mode,p1:dimSt.p1,p2:dimSt.p2,off:dimOffFor(dimSt,pm)};
 return{kind:'ang',c:dimSt.c,p1:dimSt.p1,p2:dimSt.p2,r:Math.max(100,V.dist(pm,RP(dimSt.c)))}}

/* ================= Tak-utkast for verktøyet ================= */
function roofDraft(wid){const t=TS.roof,w0=W(wid),ws=connected(w0),r={id:'_',kind:t.kind,walls:ws.map(w=>w.id),ang:0,pitch:t.pitch,over:clone(t.over),thick:t.thick,mat:t.mat,hi:t.hi,autoH:true};
 const d=wdir(w0);r.ang=Math.atan2(d.y,d.x);const F=roofFrame(r);if((t.ridge==='long'&&F.W>F.L)||(t.ridge==='short'&&F.L>F.W))r.ang+=Math.PI/2;roofFrame(r);return r}

/* ================= Flytt (M) og Roter (Q), som i SketchUp ================= */
function setEnd(o,p){const keep=keepOpenings([{w:o.w,e:o.e},...o.joined,...o.tjs.flatMap(tj=>tj.list)]);
 o.w[o.e]=rp(p);o.joined.forEach(j=>j.w[j.e]=rp(p));o.tjs.forEach(applyT);keep();M.walls.forEach(clampOpenings)}
function startMove(ids,base){beginTx();const G=prepGroup(ids);act={type:'move',ids:[...ids],base,G,ex:G.ex,skip:ids.filter(id=>W(id))}}
function startMoveEnd(w,e){beginTx();const j=endsAt(w[e],w.id),tjs=tJoinsEnd([{w,e},...j]);
 act={type:'moveEnd',id:w.id,e,base:{...w[e]},p0:{...w[e]},o:{w,e,joined:j,tjs},ex:[w.id+'a',w.id+'b',...j.map(q=>q.w.id+q.e),...tjEx(tjs)],skip:[w.id,...j.map(q=>q.w.id)]}}
function applyMove(target){const dl=V.sub(target,act.base);act.dl=dl;if(act.type==='moveEnd')setEnd(act.o,V.add(act.p0,dl));else applyGroup(act.G,tr(dl))}
function startRot(ids,pivot,ang0){beginTx();act={type:'rot',ids:[...ids],pivot,ang0,ang:0,G:prepGroup(ids)}}
function applyRot(a){act.ang=a;applyGroup(act.G,rotT(act.pivot,a),a)}
function finishAct(){if(!act)return;const A=act;act=null;typed='';hover=null;lockDir=null;lockFrom=null;
 if(A.type==='move'){const dl=A.dl||{x:0,y:0};endTx('moveSelection',{ids:A.ids,dx:r1(dl.x),dy:r1(dl.y)});if(V.len(dl)>0.5)setLastOp(opMove(A.ids,V.norm(dl)))}
 else if(A.type==='moveEnd'){const to=rp(V.add(A.p0,A.dl||{x:0,y:0}));endTx('moveEndpoint',{id:A.id,end:A.e,to});if(A.dl&&V.len(A.dl)>0.5)setLastOp(opMoveEnd(A.id,A.e,A.p0,V.norm(A.dl)))}
 else if(A.type==='rot'){endTx('rotateSelection',{ids:A.ids,angle:Math.round(A.ang/D2R*100)/100,pivot:A.pivot});setLastOp(opRot(A.ids,A.pivot))}
 changed(false)}
function cancelAct(){if(act&&act.type!=='rotPick')cancelTx();act=null;typed='';hover=null;lockDir=null;lockFrom=null;changed(false)}
const SW=[['L',1],['R',1],['R',-1],['L',-1]];
function rotDoor(o){const i=SW.findIndex(([h,s])=>h===o.hand&&s===(o.swing>=0?1:-1)),[h,s]=SW[(i+1)%4];run('updateOpening',{id:o.id,hand:h,swing:s})}
function turnFurn(ids,deg){runBatch(ids.map(id=>{const f=findEl(id).e;return['updateFurn',{id,ang:((f.ang+deg)%360+360)%360}]}))}
function selCenter(ids){let a={x:1e18,y:1e18},b={x:-1e18,y:-1e18};for(const id of ids){const f=findEl(id);if(!f)continue;for(const s of shapesOf(f.k,f.e))for(const p of s.pts){a.x=Math.min(a.x,p.x);a.y=Math.min(a.y,p.y);b.x=Math.max(b.x,p.x);b.y=Math.max(b.y,p.y)}}
 return rp({x:(a.x+b.x)/2,y:(a.y+b.y)/2})}

/* ================= Mus ================= */
const sp=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))document.activeElement.blur();const s=sp(e),pm=toM(s),mod=e.ctrlKey||e.metaKey;shift=e.shiftKey;mouseS=s;mouseM=pm;$('#fileMenu').open=false;
 if(e.button===1||e.button===2){if(e.button===2&&act){cancelAct();return}if(e.button===2&&chain){chain=null;draw();return}if(e.button===2&&dimSt){dimSt=null;draw();return}drag={type:'pan',last:s};return}
 lastOp=null;
 if(tool==='select')return downSelect(e,s,pm,mod);
 if(tool==='wall'){const r=snap(s,{from:chain?.from});if(!chain)chain={from:r.p,start:r.p};else if(V.dist(r.p,chain.from)>1)chainAdd(r.p);typed='';draw();return}
 if(tool==='door'||tool==='window'){const h=hitWall(pm,12);if(h)run('addOpening',{wall:h.w.id,kind:tool,offset:Math.round(h.t*wlen(h.w)/10)*10,...clone(TS[tool])});else drag={type:'pan',last:s};return}
 if(tool==='roof'){const h=hitWall(pm,8);if(h){const t=TS.roof,id=run('addRoof',{wall:h.w.id,kind:t.kind,pitch:t.pitch,ridge:t.ridge,over:clone(t.over),thick:t.thick,mat:t.mat,hi:t.hi});setTool('select');SEL=[id];changed(false)}else drag={type:'pan',last:s};return}
 if(tool==='post'){const r=snap(s),t=TS.post,a={kind:t.kind,x:r.p.x,y:r.p.y,w:t.w,d:t.round?t.w:t.d,dia:t.dia,z0:t.z0,z1:t.z1,ang:t.ang,round:t.round,sq:t.sq};if(t.kind==='pipe')a.z1=Math.max(roofTopZ(),2400)+(+t.pipeTop);run('addPost',a);return}
 if(tool==='text'){const r=snap(s);const id=run('addText',{x:r.p.x,y:r.p.y,s:TS.text.s,h:TS.text.h});return}
 if(tool==='found'){
  // Flytt (M) i fundamentvisningen: første klikk er basispunkt, andre plasserer
  if(act){finishAct();return}
  if(foundMovePick){foundMovePick=false;const ids=SEL.filter(id=>findEl(id)?.k==='found');if(ids.length){startMove(ids,snap(s).p);changed(true)}return}
  // frihånd: hvert klikk legger til et punkt, klikk på første punkt lukker
  if(TS.found.free){const fd=fdraw||(fdraw={pts:[]}),r=snap(s,{from:fd.pts[fd.pts.length-1]});
   if(fd.pts.length>=3&&TS.found.kind!=='stripe'&&V.dist(r.p,fd.pts[0])<1){finishFdraw();return}
   if(!fd.pts.length||V.dist(r.p,fd.pts[fd.pts.length-1])>1)fd.pts.push(r.p);else if(TS.found.kind==='stripe'&&fd.pts.length>=2){finishFdraw();return}
   typed='';draw();return}
  // klikk på et fundament velger det (og kan dras). Klikk på en vegg legger til nytt, men velger det som finnes hvis veggen allerede har samme type.
  const fo=hitFound(pm);if(fo){SEL=[fo.id];changed(false);drag={type:'group',ids:[fo.id],grab:snap(s).p,s0:s,moved:false};return}
  const h=hitWall(pm,8);if(!h){SEL=SEL.filter(id=>findEl(id)?.k!=='found');changed(false);drag={type:'pan',last:s};return}
  const k=TS.found.kind,ex=M.found.find(f=>f.kind===k&&f.walls.includes(h.w.id));
  if(ex){SEL=[ex.id];changed(false);toast(`${FOUND_KINDS[k]} finnes allerede under denne veggen. Endre den i panelet, eller slett den først.`);return}
  const id=run('addFound',{wall:h.w.id,...foundArgs()});SEL=[id];changed(false);return}
 if(tool==='slab'){
  if(act){finishAct();return}
  if(foundMovePick){foundMovePick=false;const ids=SEL.filter(id=>findEl(id)?.k==='slab');if(ids.length){startMove(ids,snap(s).p);changed(true)}return}
  if(TS.slab.free){const fd=fdraw||(fdraw={pts:[]}),r=snap(s,{from:fd.pts[fd.pts.length-1]});
   if(fd.pts.length>=3&&V.dist(r.p,fd.pts[0])<1){finishFdraw();return}
   if(!fd.pts.length||V.dist(r.p,fd.pts[fd.pts.length-1])>1)fd.pts.push(r.p);typed='';draw();return}
  const sl=hitSlab(pm);if(sl){SEL=[sl.id];changed(false);drag={type:'group',ids:[sl.id],grab:snap(s).p,s0:s,moved:false};return}
  const h=hitWall(pm,8);if(!h){SEL=SEL.filter(id=>findEl(id)?.k!=='slab');changed(false);drag={type:'pan',last:s};return}
  const ex=M.slabs.find(x=>onLvl(x)&&x.walls.includes(h.w.id));
  if(ex){SEL=[ex.id];changed(false);toast('Etasjen har allerede et dekke under denne veggen. Endre det i panelet, eller slett det først.');return}
  const id=run('addSlab',{wall:h.w.id,...slabArgs()});SEL=[id];changed(false);return}
 if(tool==='furn'){const g=furnGhost(s,pm),t=TS.furn;run('addFurn',{type:t.type,x:g.x,y:g.y,ang:g.ang,w:t.w,d:t.d,h:t.h});return}
 if(tool==='dim'){dimClick(s,pm);draw();return}
 if(tool==='room'){const g=regionAt(pm);if(!g){toast('Klikk inne i et område som er lukket av vegger');return}const q=M.rooms.find(x=>onLvl(x)&&roomRegion(x)===g);const id=q?q.id:run('addRoom',{x:pm.x,y:pm.y});setTool('select');SEL=[id];changed(false);setTimeout(()=>{const i=$('#props [data-f="name"]');if(i)i.focus()},0);return}
 if(tool==='move')return downMove(e,s,pm);
 if(tool==='rotate')return downRotate(e,s,pm)});
function downSelect(e,s,pm,mod){const one=selOne();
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
 const ea=endAt(s);if(ea&&(!SEL.length||(SEL.length===1&&SEL[0]===ea.w.id))){SEL=[ea.w.id];startMoveEnd(ea.w,ea.e);changed(true);return}
 if(!SEL.length){const id=hitAny(s);if(!id){drag={type:'pan',last:s};return}SEL=[id]}
 startMove(SEL,snap(s).p);changed(true)}
function downRotate(e,s,pm){
 if(act&&act.type==='rot'){finishAct();return}
 if(act&&act.type==='rotPick'){const ref=snap(s).p;if(V.dist(ref,act.pivot)<1)return;const A=act;act=null;startRot(A.ids,A.pivot,Math.atan2(ref.y-A.pivot.y,ref.x-A.pivot.x));changed(true);return}
 const o=hitOpening(pm)||hitDoorSwing(pm);if(o&&(SEL.length<2||selHas(o.id))){SEL=[o.id];if(o.kind==='door')rotDoor(o);else toast('Vinduer har ingen slagretning å snu');return}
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
 if(drag.type==='pan'){view.ox+=s.x-drag.last.x;view.oy+=s.y-drag.last.y;drag.last=s;draw();return}
 if(drag.type==='band'){drag.s1=s;if(V.dist(s,drag.s0)>3)drag.moved=true;draw();return}
 if(!drag.moved){if(V.dist(s,drag.s0)<3)return;drag.moved=true;beginTx();
  if(drag.type==='wall'){drag.G=prepGroup([drag.w.id]);drag.n=V.perp(wdir(drag.w))}
  if(drag.type==='group')drag.G=prepGroup(drag.ids)}
 if(drag.type==='end'){const r=snap(s,{from:drag.other,exclude:drag.ex,skipWalls:drag.skip});hover=r;drag.to=r.p;setEnd(drag.o,r.p)}
 if(drag.type==='wall'){let dl=V.sub(pm,drag.m0);if(!e.shiftKey)dl=V.mul(drag.n,V.dot(dl,drag.n));dl=rnd(dl);drag.dl=dl;applyGroup(drag.G,tr(dl))}
 if(drag.type==='group'){const r=snap(s,{from:drag.grab,exclude:drag.G.ex,skipWalls:drag.ids});hover=r;drag.dl=V.sub(r.p,drag.grab);applyGroup(drag.G,tr(drag.dl))}
 if(drag.type==='open')placeOpening(drag.o,pm,Math.max(T(W(drag.o.wall)).t/2+300,30/view.s));
 if(drag.type==='dim'){if(drag.m.kind==='lin')drag.m.off=dimOffFor(drag.m,pm);else drag.m.r=Math.max(100,Math.round(V.dist(pm,RP(drag.m.c))/10)*10)}
 changed(true)}
function moveAct(e,s,pm){
 if(act.type==='move'||act.type==='moveEnd'){const r=snap(s,{from:act.base,exclude:act.ex,skipWalls:act.skip});hover=r;applyMove(r.p)}
 else if(act.type==='rot'){const a=Math.atan2(pm.y-act.pivot.y,pm.x-act.pivot.x),st=(e.shiftKey?1:15)*D2R;let da=a-act.ang0;da=Math.atan2(Math.sin(da),Math.cos(da));applyRot(Math.round(da/st)*st);hover={p:act.pivot,kind:'pkt'}}
 else if(act.type==='rotPick')hover=snap(s);
 changed(true)}
// Møbel under musa: inntil nærmeste vegg (baksiden mot veggen) hvis det er slått på, ellers på snappunktet med valgt vinkel
function furnGhost(s,pm){const t=TS.furn,wp=t.wall?furnAtWall(pm,t.w,t.d):null;if(wp)return wp;
 const r=snap(s);return{x:r.p.x,y:r.p.y,ang:+t.ang||0}}
const foundArgs=()=>{const t=TS.found,a={kind:t.kind};for(const k of Object.keys(FOUND_DEF))a[k]=t[k];return a};
const slabArgs=()=>{const t=TS.slab,a={kind:t.kind};for(const k of Object.keys(SLAB_DEF))if(t[k]!=null&&t[k]!=='')a[k]=t[k];if(t.edge==='auto')delete a.edge;return a};
let fdraw=null,foundMovePick=false;
// Avslutt frihåndstegningen: lukket for ringmur, såle, peler og dekker, åpen strek for stripemur
function finishFdraw(){const fd=fdraw;fdraw=null;typed='';if(!fd)return;const isSlab=tool==='slab',min=!isSlab&&TS.found.kind==='stripe'?2:3;
 if(fd.pts.length<min){toast(`${isSlab?'Dekket':FOUND_KINDS[TS.found.kind]} trenger minst ${min} punkter`);draw();return}
 try{const id=isSlab?run('addSlab',{...slabArgs(),pts:fd.pts}):run('addFound',{...foundArgs(),pts:fd.pts});SEL=[id];changed(false)}catch(e){}}
function hoverFor(s,pm){
 if(tool==='slab'&&(TS.slab.free||foundMovePick)){cv.style.cursor='crosshair';const last=fdraw&&fdraw.pts[fdraw.pts.length-1];hover=snap(s,{from:last});return}
 if(tool==='slab'){const sl=hitSlab(pm);if(sl){hover={slabId:sl.id};cv.style.cursor='move';return}cv.style.cursor='crosshair';hover=null;return}
 if(tool==='found'&&(TS.found.free||foundMovePick)){cv.style.cursor='crosshair';const last=fdraw&&fdraw.pts[fdraw.pts.length-1];hover=snap(s,{from:last});return}
 if(tool==='found'){const fo=hitFound(pm);if(fo){hover={foundId:fo.id};cv.style.cursor='move';return}cv.style.cursor='crosshair';
  const h=hitWall(pm,8),k=TS.found.kind;hover=h&&!M.found.some(f=>f.kind===k&&f.walls.includes(h.w.id))?{found:{...foundArgs(),walls:foundWallsFor(h.w,k).map(w=>w.id)}}:null;return}
 if(tool==='furn'){const g=furnGhost(s,pm),t=TS.furn;hover={furn:{type:t.type,...g,w:t.w,d:t.d}};return}
 if(tool==='wall')hover=snap(s,{from:chain?.from});
 else if(tool==='door'||tool==='window'){const h=hitWall(pm,12),hw=TS[tool].width/2;hover=h?{wall:h.w.id,off:Math.max(hw,Math.min(wlen(h.w)-hw,h.t*wlen(h.w)))}:null}
 else if(tool==='roof'){const h=hitWall(pm,8);hover=h?{roof:roofDraft(h.w.id)}:null}
 else if(['post','text','move','rotate'].includes(tool))hover=snap(s);
 else if(tool==='dim')hover=dimSt&&dimSt.p2?null:snap(s,{from:dimSt&&TS.dim.kind==='lin'?dimSt.p1:null});
 else hover=null}
cv.addEventListener('pointerup',()=>{if(!drag)return;const D=drag;drag=null;
 if(D.type==='band'){if(D.moved){const a=toM(D.s0),b=toM(D.s1),R={x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),y0:Math.min(a.y,b.y),y1:Math.max(a.y,b.y)},ids=bandSelect(R,D.s1.x<D.s0.x);
   if(D.mode==='replace')SEL=ids;else if(D.mode==='add')SEL=[...new Set([...D.base,...ids])];else if(D.mode==='sub')SEL=D.base.filter(x=>!ids.includes(x));
   else{const s2=new Set(D.base);ids.forEach(x=>s2.has(x)?s2.delete(x):s2.add(x));SEL=[...s2]}}
  else if(D.mode==='replace')SEL=[];changed(false);return}
 if(D.moved){
  if(D.type==='end'){endTx('moveEndpoint',{id:D.w.id,end:D.e,to:D.to});const v=V.sub(D.to,D.other);if(V.len(v)>1)setLastOp(opEndLen(D.w.id,D.e,D.other,V.norm(v)))}
  if(D.type==='wall'){endTx('moveSelection',{ids:[D.w.id],dx:D.dl.x,dy:D.dl.y});if(V.len(D.dl)>0.5)setLastOp(opMove([D.w.id],V.norm(D.dl)))}
  if(D.type==='group'){endTx('moveSelection',{ids:D.ids,dx:r1(D.dl.x),dy:r1(D.dl.y)});if(V.len(D.dl)>0.5)setLastOp(opMove(D.ids,V.norm(D.dl)))}
  if(D.type==='open')endTx('updateOpening',{id:D.o.id,wall:D.o.wall,offset:D.o.offset});
  if(D.type==='dim')endTx('updateDim',D.m.kind==='lin'?{id:D.m.id,off:D.m.off}:{id:D.m.id,r:D.m.r})}
 if(tool==='select')hover=null;lockDir=null;lockFrom=null;draw()});
cv.addEventListener('dblclick',e=>{if(tool==='wall'){chain=null;draw();return}const s=sp(e),dm=hitDim(s),tx=hitText(toM(s));
 if(dm){SEL=[dm.id];changed(false);setTimeout(()=>{const i=$('#dimVal');if(i){i.focus();i.select()}},0)}
 else if(tx){SEL=[tx.id];changed(false);setTimeout(()=>{const i=$('#props [data-f="s"]');if(i){i.focus();i.select()}},0)}});
cv.addEventListener('wheel',e=>{e.preventDefault();const s=sp(e),k=Math.exp(-e.deltaY*0.0015),m=toM(s);view.s=Math.max(0.002,Math.min(3,view.s*k));view.ox=s.x-m.x*view.s;view.oy=s.y+m.y*view.s;draw()},{passive:false});
function setTool(t){if(sheetOn&&t!=='select')showSheets(false);if(act)cancelAct();fdraw=null;foundMovePick=false;dimSt=null;tool=t;lockDir=null;lockFrom=null;chain=null;typed='';hover=null;lastOp=null;
 document.querySelectorAll('#tools button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
 cv.style.cursor=t==='select'?'default':t==='move'?'move':'crosshair';renderProps();draw()}
document.querySelectorAll('#tools button').forEach(b=>b.onclick=()=>{setTool(b.dataset.t);b.blur()});

/* ================= Tastatur ================= */
function applyTyped(){const L=parseFloat(typed.replace(',','.'));typed='';if(!isFinite(L)){draw();return}
 const dirTo=(from,tgt)=>{const v=V.sub(tgt,from);if(lockDir)return V.mul(lockDir,V.dot(v,lockDir)<0?-1:1);return V.len(v)<0.5?{x:0,y:0}:V.norm(v)};
 if(act&&act.type==='rot'){applyRot(L*D2R);finishAct();return}
 if(act&&(act.type==='move'||act.type==='moveEnd')){const d=dirTo(act.base,hover?hover.p:mouseM);if(V.len(d)<0.5){toast('Pek i retningen du vil flytte, og skriv avstanden');return}applyMove(V.add(act.base,V.mul(d,L)));finishAct();return}
 if(act)return;
 if((tool==='found'||tool==='slab')&&fdraw&&fdraw.pts.length){const last=fdraw.pts[fdraw.pts.length-1],d=dirTo(last,hover&&hover.p?hover.p:mouseM);if(L>0&&V.len(d)>0.5)fdraw.pts.push(rp(V.add(last,V.mul(d,L))));draw();return}
 if(drag&&drag.type==='end'&&drag.moved){const d=dirTo(drag.other,drag.to||mouseM);if(V.len(d)<0.5)return;const p=rp(V.add(drag.other,V.mul(d,L)));setEnd(drag.o,p);const D=drag;drag=null;
  endTx('moveEndpoint',{id:D.w.id,end:D.e,to:p});setLastOp(opEndLen(D.w.id,D.e,D.other,d));lockDir=null;lockFrom=null;changed(false);return}
 if(tool==='wall'&&chain){if(lastValid()&&lastOp.kind==='wall'){redoLast(L);draw();return}
  const d=dirTo(chain.from,hover?hover.p:mouseM);if(L>0&&V.len(d)>0.5)chainAdd(rp(V.add(chain.from,V.mul(d,L))));draw();return}
 if(lastValid()){redoLast(L);return}
 draw()}
// Skriver man i et tekstfelt, skal tastene gå dit. Avkrysningsbokser og knapper hindrer ikke hurtigtastene.
const typingInField=()=>{const a=document.activeElement;return!!a&&(a.tagName==='TEXTAREA'||a.tagName==='SELECT'||(a.tagName==='INPUT'&&!['checkbox','radio','button','range'].includes(a.type)))};
addEventListener('keydown',e=>{const inField=typingInField(),mod=e.ctrlKey||e.metaKey;
 if(e.key==='Shift'&&!e.repeat&&!lockDir){let from=null,to=null;
  if(tool==='wall'&&chain&&hover&&hover.p){from=chain.from;to=hover.p}
  else if(act&&(act.type==='move'||act.type==='moveEnd')&&act.dl){from=act.base;to=V.add(act.base,act.dl)}
  else if(drag&&drag.type==='end'&&drag.to){from=drag.other;to=drag.to}
  else if(drag&&drag.type==='group'&&drag.dl){from=drag.grab;to=V.add(drag.grab,drag.dl)}
  if(from&&to&&V.dist(from,to)>1){lockDir=V.norm(V.sub(to,from));lockFrom=from;draw()}}
 if(mod&&e.key.toLowerCase()==='s'){e.preventDefault();save();return}
 if(inField)return;
 if(mod&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
 if(mod&&e.key.toLowerCase()==='y'){e.preventDefault();redo();return}
 if(mod&&e.key.toLowerCase()==='a'){e.preventDefault();setTool('select');SEL=Object.values(LISTS).filter(l=>l!=='annots'&&l!=='slabs').flatMap(l=>M[l].filter(onLvl).map(x=>x.id));changed(false);return}
 // fundamentvisningen: Enter avslutter frihånd, Esc avbryter, M flytter valgte fundament uten å forlate visningen
 if(tool==='found'||tool==='slab'){const kk=tool==='slab'?'slab':'found',nm=tool==='slab'?'dekket':'fundamentet';
  if(e.key==='Enter'&&fdraw&&!typed){e.preventDefault();finishFdraw();return}
  if(e.key==='Escape'&&(fdraw||foundMovePick)&&!act){fdraw=null;foundMovePick=false;typed='';draw();return}
  if(!mod&&!e.altKey&&e.key.toLowerCase()==='m'&&!act&&!fdraw){e.preventDefault();if(SEL.some(id=>findEl(id)?.k===kk)){foundMovePick=true;hover=null;toast(`Klikk et basispunkt, så der ${nm} skal. Du kan skrive en avstand.`)}else toast(tool==='slab'?'Velg et dekke først':'Velg et fundament først');draw();return}}
 const typing=((tool==='found'||tool==='slab')&&fdraw&&fdraw.pts.length)||(tool==='wall'&&chain)||act||(drag&&drag.type==='end'&&drag.moved)||lastValid();
 const DG={Period:'.',Comma:',',NumpadDecimal:'.',Minus:'-',NumpadSubtract:'-'},ch=/^(Digit|Numpad)\d$/.test(e.code)?e.code.slice(-1):DG[e.code]||(/^[0-9.,-]$/.test(e.key)?e.key:null);
 if(typing&&ch&&!mod){e.preventDefault();typed+=ch;draw();return}
 if(typing&&e.key==='Backspace'&&typed){e.preventDefault();typed=typed.slice(0,-1);draw();return}
 if(e.key==='Enter'&&typed){e.preventDefault();applyTyped();return}
 if(e.key===' '){e.preventDefault();if(act)cancelAct();setTool('select');return}
 if(e.key==='Escape'){lastOp=null;typed='';if(act){cancelAct();return}if(dimSt){dimSt=null;draw();return}if(chain){chain=null;draw();return}
  if(drag&&drag.type!=='pan'&&drag.type!=='band'){cancelTx();drag=null;changed(false);return}
  if(tool!=='select'){setTool('select');return}SEL=[];changed(false);return}
 if((e.key==='Delete'||e.key==='Backspace')&&SEL.length&&!act&&!chain){e.preventDefault();run('delete',{ids:[...SEL]});return}
 // PgUp/PgDn: etasjen over/under
 if((e.key==='PageUp'||e.key==='PageDown')&&!act&&!chain){e.preventDefault();const i=lvlIdx(curLvl)+(e.key==='PageUp'?1:-1);if(M.levels[i])setLevel(M.levels[i].id);return}
 if(mod||e.altKey)return;
 // Q med bare møbler valgt: drei dem 90° om sitt eget midtpunkt (Shift+Q motsatt vei), uten å bytte verktøy
 if(e.key.toLowerCase()==='q'&&!act&&SEL.length&&SEL.every(id=>findEl(id)?.k==='furn')){e.preventDefault();turnFurn(SEL,e.shiftKey?-90:90);return}
 const k=e.key.toLowerCase(),map={v:'select',w:'wall',l:'wall',d:'door',n:'window',r:'roof',p:'post',x:'text',o:'room',m:'move',q:'rotate',t:'dim',i:'furn',g:'found',b:'slab'};
 if(map[k]){setTool(map[k]);return}if(k==='f')fit()});
let lastClient={x:0,y:0};cv.addEventListener('pointermove',e=>{lastClient={x:e.clientX,y:e.clientY}},true);
addEventListener('keyup',e=>{shift=e.shiftKey;if(e.key==='Shift'&&lockDir){lockDir=null;lockFrom=null;cv.dispatchEvent(new PointerEvent('pointermove',{clientX:lastClient.x,clientY:lastClient.y}))}});

/* ================= Statuslinje ================= */
function hud(){const ty=typed?` · skrevet: <b>${esc(typed)}</b> (Enter)`:'',re=lastValid()&&!act&&!drag?` · skriv et nytt tall og trykk Enter for å endre ${lastOp.what||'forrige'}`:'';let h='';
 switch(tool){
  case'select':h=SEL.length>1?`<b>${SEL.length}</b> objekter valgt. Dra for å flytte, M flytter med basispunkt, Q roterer, Delete sletter.`:SEL.length?'Dra for å flytte. Shift-klikk legger til eller fjerner. Ctrl+A velger alt. Delete sletter.':'Klikk for å velge. Dra mot høyre: alt som er helt innenfor. Dra mot venstre: alt som berøres. Høyreklikk og dra for å panorere.';break;
  case'wall':h=chain?`Lengde <b>${hover?.p?fmt(V.dist(chain.from,hover.p)):'–'}</b> mm${ty||' · skriv lengde og trykk Enter'} · Shift låser retningen · Esc avslutter`:'Klikk startpunkt. Fester seg til endepunkter, midtpunkter, vegger og linjer.';break;
  case'door':case'window':h=`Klikk på en vegg for å sette inn ${tool==='door'?'dør':'vindu'} med innstillingene til høyre.`;break;
  case'roof':h='Klikk på en yttervegg for å legge tak over bygget den hører til. Taket følger veggene når du endrer dem.';break;
  case'post':h=`Klikk for å sette ${TS.post.kind==='pipe'?'en pipe':'en stolpe'}. Fester seg til endepunkter og linjer.`;break;
  case'text':h='Klikk der teksten skal stå. Dobbeltklikk på en tekst for å endre den.';break;
  case'slab':h=`Dekkevisning for ${esc(LVL(curLvl).name)}. Klikk på et dekke for å endre det, Delete sletter. `+(TS.slab.free?'Klikk hjørnene, klikk på første punkt eller Enter for å lukke.':'Klikk på en yttervegg for nytt dekke under bygget.')+' Esc går tilbake.';break;
  case'found':h='Fundamentvisning. Klikk på et fundament for å endre det, Delete sletter. '+(TS.found.kind==='stripe'?'Klikk på en vegg for ny stripemur.':`Klikk på en yttervegg for ny ${FOUND_KINDS[TS.found.kind].toLowerCase()}.`)+' Esc går tilbake.';break;
  case'furn':h=`Klikk for å sette inn ${esc(FURN[TS.furn.type].name.toLowerCase())}.${TS.furn.wall?' Nær en vegg legges baksiden inntil veggen.':''} Q roterer valgte møbler, M flytter.`;break;
  case'room':h=M.site.autoRooms!==false?'Rom lages automatisk når vegger lukker et område. Klikk i et rom for å gi det nummer og navn.':'Klikk inne i et lukket område for å lage et rom.';break;
  case'dim':h=TS.dim.kind==='lin'?(!dimSt?'Klikk første punkt, eller klikk inne i en vegg, dør eller et vindu for automatisk mål.':!dimSt.p2?'Klikk andre punkt.':'Flytt for å plassere mållinjen, klikk for å sette.'):(!dimSt?'Klikk toppunktet for vinkelen.':!dimSt.p1?'Klikk et punkt på første ben.':!dimSt.p2?'Klikk et punkt på andre ben.':'Flytt for radius, klikk for å sette.');break;
  case'move':h=act?`Flytter <b>${fmt(act.dl?V.len(act.dl):0)}</b> mm${ty||' · skriv avstand og trykk Enter'} · Shift låser retningen · klikk for å plassere, Esc avbryter`:(SEL.length?`Klikk et basispunkt for ${SEL.length>1?SEL.length+' valgte objekter':'det valgte objektet'}.`:'Klikk på et objekt eller et vegghjørne for å ta tak i det.');break;
  case'rotate':h=act?(act.type==='rotPick'?'Klikk et referansepunkt som gir startretningen.':`Vinkel <b>${dec((act.ang||0)/D2R)}°</b> (15°-trinn, Shift gir 1°)${ty||' · skriv grader og trykk Enter'} · klikk for å plassere`):'Klikk en dør for å snu den 90°. Klikk et dreiepunkt for det som er valgt.';break}
 $('#hud').innerHTML=h+(act||chain||drag?'':ty)+re}
