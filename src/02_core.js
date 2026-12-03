/* ================= Grunnleggende verktøy ================= */
const $=s=>document.querySelector(s);
const clone=o=>JSON.parse(JSON.stringify(o));
const uid=p=>p+Math.random().toString(36).slice(2,8);
const V={add:(a,b)=>({x:a.x+b.x,y:a.y+b.y}),sub:(a,b)=>({x:a.x-b.x,y:a.y-b.y}),mul:(a,k)=>({x:a.x*k,y:a.y*k}),
 len:a=>Math.hypot(a.x,a.y),dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),norm:a=>{const l=Math.hypot(a.x,a.y)||1;return{x:a.x/l,y:a.y/l}},
 perp:a=>({x:-a.y,y:a.x}),dot:(a,b)=>a.x*b.x+a.y*b.y};
const D2R=Math.PI/180;
const fmt=n=>Math.round(n).toLocaleString('nb-NO');
const dec=(n,d=1)=>(Math.round(n*10**d)/10**d).toLocaleString('nb-NO');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r1=n=>Math.round(n*10)/10,rp=p=>({x:r1(p.x),y:r1(p.y)});
function inter(p,d,q,e){const c=d.x*e.y-d.y*e.x;if(Math.abs(c)<1e-9)return null;const s=((q.x-p.x)*e.y-(q.y-p.y)*e.x)/c;return{x:p.x+s*d.x,y:p.y+s*d.y}}
function compass(v){const a=(Math.atan2(v.y,v.x)/D2R+360)%360,n=['øst','nordøst','nord','nordvest','vest','sørvest','sør','sørøst'];return n[Math.round(a/45)%8]}

/* ================= Konstanter ================= */
const TYPES={
 yv:{name:'Yttervegg 198 bindingsverk',t:250,c:'#cdb894',ext:true},
 lv:{name:'Laftevegg 6"',t:150,c:'#b88a57',ext:true},
 iv:{name:'Innervegg 98',t:120,c:'#e2d8c8',ext:false},
 gm:{name:'Grunnmur betong 200',t:200,c:'#b4b4b4',ext:true}};
const ROOF_KINDS={gable:'Saltak',shed:'Pulttak',flat:'Flatt tak'};
const ROOF_MATS={papp:{name:'Takpapp',c:'#45474b'},torv:{name:'Torvtak',c:'#6e7a3c'},stal:{name:'Stålplater',c:'#5d6269'},skifer:{name:'Skifer',c:'#555b63'},stein:{name:'Takstein',c:'#9a4b31'}};
const WIN_OPS={side:'Sidehengslet',top:'Topphengslet',bottom:'Bunnhengslet',pivot:'Toppsving',slide:'Skyvevindu',fixed:'Fast vindu'};
const WIN_DEF={op:'side',sashes:1,mx:0,my:0,frame:60};
const WIN_PRESETS=[
 {name:'Sidehengslet, 1 fag',win:{op:'side',sashes:1,mx:0,my:0}},
 {name:'Sidehengslet, 2 fag',win:{op:'side',sashes:2,mx:0,my:0}},
 {name:'Sidehengslet, 2 fag med sprosse (4 ruter)',win:{op:'side',sashes:2,mx:0,my:1}},
 {name:'Sidehengslet, 1 fag med sprosser (6 ruter)',win:{op:'side',sashes:1,mx:1,my:2}},
 {name:'Topphengslet',win:{op:'top',sashes:1,mx:0,my:0}},
 {name:'Toppsving',win:{op:'pivot',sashes:1,mx:0,my:0}},
 {name:'Bunnhengslet lufteluke',win:{op:'bottom',sashes:1,mx:0,my:0}},
 {name:'Skyvevindu, 2 fag',win:{op:'slide',sashes:2,mx:0,my:0}},
 {name:'Fast vindu',win:{op:'fixed',sashes:1,mx:0,my:0}}];
const DOOR_STYLES={tett:'Tett dør',glass:'Dør med glassfelt',snipp:'Dør med snippvindu',fylling:'Fyllingsdør'};
// Tegningsark: tegningshode, format og snitt. cut.pos = avstand fra ytterveggen (tom = automatisk), cut.dir = across/along mønet
const SHEET_FORMATS={A3:[420,297],A2:[594,420],A1:[841,594]};
const SHEET_SCALES=[50,100,200];
const SHEET_DEF={owner:'DNT Oslo og Omegn',addr:'',gnr:'',kommune:'',drawn:'',date:'',rev:'',nr:'',format:'A3',scale:100,kote:'',pattern:'full',autoDims:1,userDims:0,cut:{dir:'across',pos:'',flip:0}};

/* ================= Datamodell ================= */
const LISTS={wall:'walls',open:'openings',dim:'dims',roof:'roofs',post:'posts',text:'texts',room:'rooms',furn:'furn',found:'found',slab:'slabs',annot:'annots'};
const KNAME={wall:'vegg',open:'åpning',dim:'mål',roof:'tak',post:'stolpe/pipe',text:'tekst',room:'rom',furn:'møbel',found:'fundament',slab:'dekke',annot:'påtegning'};
function migrate(m){m.schema='dnt-tegn/0.2';m.name=m.name||'Nytt prosjekt';for(const l of Object.values(LISTS))m[l]=Array.isArray(m[l])?m[l]:[];
 m.types=m.types||clone(TYPES);for(const[k,ty]of Object.entries(m.types))if(!ty.clad)ty.clad=CLAD_TYPE_DEF[k]||(ty.ext?'liggende':'ingen');m.site=Object.assign({ground:-600,autoRooms:true},m.site||{});
 for(const w of m.walls){w.base=+(w.base||0);w.height=+(w.height||2400)}
 for(const o of m.openings){o.hand=o.hand||'L';o.swing=o.swing||1;if(o.kind==='window')o.win=Object.assign({},WIN_DEF,o.win||{});if(o.kind==='door')o.door=Object.assign({style:'tett'},o.door||{})}
 for(const r of m.roofs){r.over=Object.assign({eave:400,g1:300,g2:300},r.over||{});r.walls=r.walls||[];r.hi=r.hi??1}
 for(const r of m.rooms){r.nr=r.nr??'';r.name=r.name??'';r.func=r.func??''}for(const p of m.posts){p.ang=p.ang||0}for(const t of m.texts){t.ang=t.ang||0;t.h=t.h||250}
 // etasjer: alt uten etasje hører til den første. Høyder på elementene er fra etasjens gulv.
 if(!Array.isArray(m.levels)||!m.levels.length)m.levels=[{id:'L1',name:'1. etasje',z:0}];for(const l of m.levels){l.z=+l.z||0;l.name=l.name||'Etasje'}
 const l0=m.levels[0].id,ids=new Set(m.levels.map(l=>l.id));for(const k of['walls','posts','texts','rooms','furn','dims','slabs','roofs'])for(const e of m[k])if(!ids.has(e.lvl))e.lvl=l0;
 m.slabs=m.slabs.filter(s=>SLAB_KINDS[s.kind]).map(s=>Object.assign({},SLAB_DEF,s,{walls:s.walls||[]}));
 m.found=m.found.filter(f=>FOUND_KINDS[f.kind]).map(f=>Object.assign({},FOUND_DEF,f,{walls:f.walls||[]}));
 m.furn=m.furn.filter(f=>FURN[f.type]);for(const f of m.furn){const L=FURN[f.type];f.ang=+f.ang||0;for(const k of['w','d','h'])f[k]=+f[k]||L[k]}
 m.sheet=Object.assign(clone(SHEET_DEF),m.sheet||{});m.sheet.cut=Object.assign(clone(SHEET_DEF.cut),m.sheet.cut||{});
 delete m.demo;return m}
const emptyModel=(name='Nytt prosjekt')=>migrate({name,types:clone(TYPES)});
let M=emptyModel(),U=null,fileHandle=null,SEL=[];
const hist=[],fut=[],LOG=[];
const ROOM=id=>M.rooms.find(r=>r.id===id),W=id=>M.walls.find(w=>w.id===id),O=id=>M.openings.find(o=>o.id===id),DIM=id=>M.dims.find(d=>d.id===id),
 ROOF=id=>M.roofs.find(r=>r.id===id),POST=id=>M.posts.find(p=>p.id===id),TXT=id=>M.texts.find(t=>t.id===id),FU=id=>M.furn.find(f=>f.id===id),FO=id=>M.found.find(f=>f.id===id),SL=id=>M.slabs.find(s=>s.id===id),ANNOT=id=>M.annots.find(a=>a.id===id);
function findEl(id){for(const[k,l]of Object.entries(LISTS)){const e=M[l].find(x=>x.id===id);if(e)return{k,e}}return null}
const T=w=>M.types[w.type]||{t:150,c:'#cccccc',name:String(w.type),ext:false};
const wlen=w=>V.dist(w.a,w.b),wdir=w=>V.norm(V.sub(w.b,w.a));

/* ================= Veggeometri ================= */
// Etasjer: curLvl er etasjen som vises og tegnes i (ikke del av modellen). lvlOf gir etasjen til et element.
let curLvl='L1';
const L0=()=>M.levels[0].id,LVL=id=>M.levels.find(l=>l.id===id)||M.levels[0];
function lvlOf(e){if(!e)return L0();if(e.lvl)return e.lvl;if(e.wall)return lvlOf(W(e.wall));if(e.walls&&e.walls.length)return lvlOf(W(e.walls[0]));return L0()}
const lvlZ=e=>LVL(typeof e==='string'?e:lvlOf(e)).z,onLvl=e=>lvlOf(e)===curLvl;
const lvlIdx=id=>Math.max(0,M.levels.findIndex(l=>l.id===id));
// Etasjen et nytt element får: oppgitt (finnes den) eller etasjen som vises
const newLvl=l=>l&&M.levels.some(x=>x.id===l)?l:M.levels.some(x=>x.id===curLvl)?curLvl:L0();
function endsAt(p,except){const ex=W(except),lv=ex?lvlOf(ex):curLvl,r=[];for(const w of M.walls){if(w.id===except||lvlOf(w)!==lv)continue;if(V.dist(w.a,p)<1)r.push({w,e:'a'});if(V.dist(w.b,p)<1)r.push({w,e:'b'})}return r}
// Vegg som et endepunkt står midt inne i (T mot senterlinjen)
function tHost(P,self){const sw=W(self),lv=sw?lvlOf(sw):curLvl;for(const h of M.walls){if(h.id===self||lvlOf(h)!==lv)continue;const L=wlen(h);if(L<1)continue;const d=wdir(h),v=V.sub(P,h.a),s=V.dot(v,d);if(s>1&&s<L-1&&Math.abs(V.dot(v,V.perp(d)))<1)return h}return null}
// Veggens omriss i plan: gjæret i hjørner, kuttet ved flaten i T-forbindelser
function wallPoly(w){const t=T(w).t/2,d=wdir(w);
 const side=(P,away)=>{const na=V.perp(away),j=endsAt(P,w.id);
  if(!j.length){const h=tHost(P,w.id);if(h){const dh=wdir(h),nh=V.perp(dh),sg=V.dot(away,nh)>=0?1:-1,fp=V.add(h.a,V.mul(nh,sg*T(h).t/2));
   const p1=inter(V.add(P,V.mul(na,t)),away,fp,dh),p2=inter(V.sub(P,V.mul(na,t)),away,fp,dh);if(p1&&p2&&V.dist(p1,P)<4*T(h).t&&V.dist(p2,P)<4*T(h).t)return[p1,p2]}}
  if(j.length===1){const o=j[0].w,e=V.norm(j[0].e==='a'?V.sub(o.b,o.a):V.sub(o.a,o.b)),to=T(o).t/2,ne=V.perp(e);
   const p1=inter(V.add(P,V.mul(na,t)),away,V.sub(P,V.mul(ne,to)),e),p2=inter(V.sub(P,V.mul(na,t)),away,V.add(P,V.mul(ne,to)),e),lim=4*Math.max(t,to);
   if(p1&&p2&&V.dist(p1,P)<lim&&V.dist(p2,P)<lim)return[p1,p2]}
  return[V.add(P,V.mul(na,t)),V.sub(P,V.mul(na,t))]};
 const A=side(w.a,d),B=side(w.b,V.mul(d,-1));return[A[0],B[1],B[0],A[1]]}
// Vegger som står med enden mot en vertsvegg (senterlinje eller flate). k = relativ plass langs verten.
function tJoins(w){const d=wdir(w),n=V.perp(d),L=wlen(w),t=T(w).t/2,r=[];if(L<1)return{host:w,list:r};
 for(const o of M.walls){if(o.id===w.id||lvlOf(o)!==lvlOf(w))continue;for(const e of['a','b']){const v=V.sub(o[e],w.a),s=V.dot(v,d),hs=V.dot(v,n),h=Math.abs(hs);
  if(s>1&&s<L-1&&(h<1||Math.abs(h-t)<1)){if(wlen(o)<1)continue;r.push({w:o,e,h:h<1?0:Math.sign(hs)*t,k:s/L,s,L})}}}return{host:w,list:r}}
// me = enden av verten som flyttes alene: da står T-veggene i ro (avstanden fra den faste enden holdes),
// ellers (hele verten flyttes eller roteres) følger de med forholdsmessig
function applyT(tj){if(!tj||wlen(tj.host)<1)return;const w=tj.host,d=wdir(w),n=V.perp(d),L=wlen(w);
 for(const j of tj.list){const s=tj.me==='a'?L-(j.L-j.s):tj.me==='b'?j.s:j.k*L;j.w[j.e]=rp(V.add(V.add(w.a,V.mul(d,s)),V.mul(n,j.h)))}}
// T-forbindelser for vegger der én ende flyttes: [{w,e}]
const tJoinsEnd=list=>list.map(({w,e})=>({...tJoins(w),me:e}));
const tjEx=tjs=>tjs.flatMap(tj=>tj.list.map(q=>q.w.id+q.e));
function clampOpenings(w){const L=wlen(w);for(const o of M.openings)if(o.wall===w.id){o.width=Math.min(o.width,L);o.offset=r1(Math.max(o.width/2,Math.min(L-o.width/2,o.offset)))}}
// Når et veggendepunkt flyttes, blir dører og vinduer stående: avstanden fra den andre enden holdes fast,
// så det er veggstykket mellom noden og nærmeste åpning som strekkes eller krympes.
// Kalles før flyttingen med endene som flyttes ({w,e}), og gir en funksjon som retter opp offset etterpå.
function keepOpenings(ends){const n={};for(const{w,e}of ends)(n[w.id]||(n[w.id]=new Set())).add(e);
 const snap=M.openings.filter(o=>n[o.wall]&&n[o.wall].size===1&&n[o.wall].has('a')).map(o=>{const w=W(o.wall);return{o,w,d:wlen(w)-o.offset}});
 return()=>{for(const s of snap)s.o.offset=r1(wlen(s.w)-s.d)}}
function moveEnd(w,e,to,join=true){const old={...w[e]},js=join?endsAt(old,w.id):[],tjs=join?tJoinsEnd([{w,e},...js]):[];
 const keep=keepOpenings([{w,e},...js,...tjs.flatMap(tj=>tj.list)]);
 js.forEach(j=>j.w[j.e]=rp(to));w[e]=rp(to);tjs.forEach(applyT);keep();M.walls.forEach(clampOpenings)}
const openCenter=o=>{const w=W(o.wall);return V.add(w.a,V.mul(wdir(w),o.offset))};
function openRect(o,pad=0){const w=W(o.wall),d=wdir(w),n=V.perp(d),t=T(w).t/2+pad,c=V.add(w.a,V.mul(d,o.offset)),h=o.width/2;
 return[V.add(V.add(c,V.mul(d,-h)),V.mul(n,t)),V.add(V.add(c,V.mul(d,h)),V.mul(n,t)),V.add(V.add(c,V.mul(d,h)),V.mul(n,-t)),V.add(V.add(c,V.mul(d,-h)),V.mul(n,-t))]}
function segDist(p,a,b){const ab=V.sub(b,a),L2=V.dot(ab,ab)||1;let t=V.dot(V.sub(p,a),ab)/L2;t=Math.max(0,Math.min(1,t));return{d:V.dist(p,V.add(a,V.mul(ab,t))),t}}
function inPoly(p,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){if((P[i].y>p.y)!==(P[j].y>p.y)&&p.x<(P[j].x-P[i].x)*(p.y-P[i].y)/(P[j].y-P[i].y)+P[i].x)c=!c}return c}
// Plasser en åpning på nærmeste vegg innen maxd (kan bytte vegg)
function placeOpening(o,c,maxd=800){let best=null,bd=Infinity;const lv=lvlOf(W(o.wall));for(const w of M.walls){if(wlen(w)<o.width||lvlOf(w)!==lv)continue;const r=segDist(c,w.a,w.b);if(r.d<bd){bd=r.d;best={w,t:r.t}}}
 if(best&&bd<=maxd){o.wall=best.w.id;o.offset=Math.round(best.t*wlen(best.w)/10)*10;clampOpenings(best.w)}}
// Vegger som henger sammen i hjørner med w0
function connected(w0){const seen=new Set([w0.id]),q=[w0];while(q.length){const w=q.pop();for(const e of['a','b'])for(const j of endsAt(w[e],w.id))if(!seen.has(j.w.id)){seen.add(j.w.id);q.push(j.w)}}return M.walls.filter(w=>seen.has(w.id))}
// Hvilken side av veggen som er ute (+1: normalen peker ut)
function outSign(w){const ws=connected(w);let cx=0,cy=0,n=0;for(const x of ws){cx+=x.a.x+x.b.x;cy+=x.a.y+x.b.y;n+=2}if(ws.length<3)return 1;
 const c={x:cx/n,y:cy/n},m=V.mul(V.add(w.a,w.b),.5);return V.dot(V.sub(m,c),V.perp(wdir(w)))>=0?1:-1}

/* ================= Tak ================= */
// Takets ramme: o = hjørne i ytterkant av vegg, u = mønets retning, v på tvers. Følger veggene automatisk.
function roofFrame(r){const u={x:Math.cos(r.ang),y:Math.sin(r.ang)},v=V.perp(u),ws=(r.walls||[]).map(W).filter(Boolean);
 if(ws.length){let a=1e18,b=-1e18,c=1e18,d=-1e18;for(const w of ws)for(const p of wallPoly(w)){const pu=V.dot(p,u),pv=V.dot(p,v);if(pu<a)a=pu;if(pu>b)b=pu;if(pv<c)c=pv;if(pv>d)d=pv}
  r.rect={o:rp(V.add(V.mul(u,a),V.mul(v,c))),L:r1(b-a),W:r1(d-c)};if(r.autoH!==false)r.eaveH=Math.max(...ws.map(w=>w.height))}
 const R0=r.rect||{o:{x:0,y:0},L:4000,W:4000};
 // F.H er høyden over 1. etasjes gulv: eaveH (fra takets egen etasje) pluss etasjens høyde
 let F={o:R0.o,u,v,L:R0.L,W:R0.W,H:(r.eaveH||2400)+lvlZ(r),g1:+r.over.g1,g2:+r.over.g2,eo:+r.over.eave};
 if(r.kind==='shed'&&!r.hi)F={...F,o:V.add(V.add(F.o,V.mul(u,F.L)),V.mul(v,F.W)),u:V.mul(u,-1),v:V.mul(v,-1),g1:F.g2,g2:F.g1};
 return F}
const P2=(F,uu,vv)=>V.add(V.add(F.o,V.mul(F.u,uu)),V.mul(F.v,vv));
const roofOutline=F=>[P2(F,-F.g1,-F.eo),P2(F,F.L+F.g2,-F.eo),P2(F,F.L+F.g2,F.W+F.eo),P2(F,-F.g1,F.W+F.eo)];
// Tverrsnitt (v, z) som ekstruderes langs u, pluss gavltrekanter
function roofSection(r,F){const a=(r.kind==='flat'?0:r.pitch)*D2R,t=Math.tan(a),th=r.thick/Math.cos(a),H=F.H,Wd=F.W,eo=F.eo;
 if(r.kind==='gable'){const zr=H+t*Wd/2;return{sec:[[-eo,H-t*eo],[Wd/2,zr],[Wd+eo,H-t*eo],[Wd+eo,H-t*eo+th],[Wd/2,zr+th],[-eo,H-t*eo+th]],gable:[[0,H],[Wd/2,zr],[Wd,H]],top:zr+th,ridge:Wd/2}}
 if(r.kind==='shed'){const zh=H+t*Wd;return{sec:[[-eo,H-t*eo],[Wd+eo,H+t*(Wd+eo)],[Wd+eo,H+t*(Wd+eo)+th],[-eo,H-t*eo+th]],gable:[[0,H],[Wd,zh],[Wd,H]],high:[[0,H],[F.L,H],[F.L,zh],[0,zh]],top:H+t*(Wd+eo)+th}}
 return{sec:[[-eo,H],[Wd+eo,H],[Wd+eo,H+r.thick],[-eo,H+r.thick]],top:H+r.thick}}
// Tykkelsen på veggen som gavltrekanten står på (u = 0 eller L), eller høy vegg for pulttak (v = W)
function roofWallT(r,F,where){const ws=(r.walls||[]).map(W).filter(Boolean);let t=0;
 for(const w of ws){const d=wdir(w),P=wallPoly(w);
  if(where==='high'){if(Math.abs(V.dot(d,F.v))>0.2)continue;if(P.some(p=>Math.abs(V.dot(V.sub(p,F.o),F.v)-F.W)<2))t=Math.max(t,T(w).t)}
  else{if(Math.abs(V.dot(d,F.u))>0.2)continue;const uu=where==='end'?F.L:0;if(P.some(p=>Math.abs(V.dot(V.sub(p,F.o),F.u)-uu)<2))t=Math.max(t,T(w).t)}}
 return t||150}
function roofColorWall(r,F){const ws=(r.walls||[]).map(W).filter(Boolean);return ws.length?T(ws[0]).c:'#cdb894'}
function roofTopZ(){let z=0;for(const r of M.roofs){const F=roofFrame(r);z=Math.max(z,roofSection(r,F).top)}return z}

/* ================= Mål ================= */
function RP(p){const r=p.ref;if(r){if(r.w&&W(r.w))return{...W(r.w)[r.e]};if(r.wp&&W(r.wp))return wallPoly(W(r.wp))[r.i];
 if(r.o&&O(r.o)&&W(O(r.o).wall)){const o=O(r.o),w=W(o.wall),d=wdir(w),n=V.perp(d),c=V.add(w.a,V.mul(d,o.offset));return V.add(V.add(c,V.mul(d,(r.j===1?-1:1)*o.width/2)),V.mul(n,r.side*T(w).t/2))}}return{x:p.x,y:p.y}}
function linGeom(m){const p1=RP(m.p1),p2=RP(m.p2);let d=m.mode==='h'?{x:1,y:0}:m.mode==='v'?{x:0,y:1}:V.norm(V.sub(p2,p1));if(V.dist(p1,p2)<1e-6&&m.mode==='a')d={x:1,y:0};
 const n=V.perp(d),e1=V.add(p1,V.mul(n,m.off)),e2=V.add(e1,V.mul(d,V.dot(V.sub(p2,p1),d)));return{p1,p2,e1,e2,d,n,val:Math.abs(V.dot(V.sub(p2,p1),d))}}
function angGeom(m){const c=RP(m.c),p1=RP(m.p1),p2=RP(m.p2);let a1=Math.atan2(p1.y-c.y,p1.x-c.x),a2=Math.atan2(p2.y-c.y,p2.x-c.x),sw=((a2-a1)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
 let swap=false;if(sw>Math.PI){[a1,a2]=[a2,a1];sw=2*Math.PI-sw;swap=true}return{c,a1,sw,swap,r:m.r,val:sw/D2R}}
// Flytt det et mål er festet til. Står punktet i et vegghjørne, flyttes veggen som står på tvers av målet.
function dimMovePt(r,v){if(r.o&&O(r.o)){const o=O(r.o),w=W(o.wall);o.offset+=V.dot(v,wdir(w));clampOpenings(w);return true}
 const w=W(r.w)||W(r.wp);if(!w)return false;const e=r.w?r.e:(r.i===1||r.i===2?'b':'a'),P={...w[e]},u=V.norm(v);
 const at=[w,...endsAt(P,w.id).map(j=>j.w)],perp=at.find(x=>Math.abs(V.dot(wdir(x),u))<0.1);
 if(perp)groupMove([perp.id],v);else moveEnd(w,e,V.add(P,v));return true}

/* ================= Flytt og roter flere objekter ================= */
function prepGroup(ids){const set=new Set(ids),walls=ids.map(W).filter(Boolean),wset=new Set(walls.map(w=>w.id));
 // bare vegger i samme etasje henger sammen i hjørnene
 const moving=(p,lv)=>walls.some(s=>lvlOf(s)===lv&&(V.dist(s.a,p)<1||V.dist(s.b,p)<1)),ends=[];
 for(const w of M.walls)for(const e of['a','b'])if(wset.has(w.id)||moving(w[e],lvlOf(w)))ends.push({w,e,p0:{...w[e]}});
 const ek=new Set(ends.map(q=>q.w.id+q.e)),hosts=new Set([...walls,...ends.map(q=>q.w)]);
 // verter der bare én ende flyttes (naboer som strekkes): T-veggene på dem skal stå i ro
 const tjs=[...hosts].map(tJoins).map(tj=>{const h=tj.host,ea=ek.has(h.id+'a'),eb=ek.has(h.id+'b');return{host:h,list:tj.list.filter(j=>!ek.has(j.w.id+j.e)),me:wset.has(h.id)?undefined:ea&&!eb?'a':eb&&!ea?'b':undefined}});
 const ops=ids.map(O).filter(o=>o&&W(o.wall)&&!wset.has(o.wall)).map(o=>({o,c0:openCenter(o)}));
 const pts=[],rfs=[];
 for(const id of ids){const f=findEl(id);if(!f)continue;
  if(f.k==='post'||f.k==='text'||f.k==='furn')pts.push({o:f.e,p0:{x:f.e.x,y:f.e.y},a0:f.e.ang||0,rot:true});
  if(f.k==='dim')for(const key of['p1','p2','c'])if(f.e[key]&&!f.e[key].ref)pts.push({o:f.e[key],p0:{x:f.e[key].x,y:f.e[key].y}});
  // fundament som flyttes alene løsrives fra veggene og flyttes som frihånd. Flyttes alle veggene med, følger det dem.
  if(f.k==='found'){if(!isFree(f.e)&&!f.e.walls.every(id=>set.has(id)))foundDetach(f.e);if(isFree(f.e))for(const path of f.e.paths)for(const q of path)pts.push({o:q,p0:{x:q.x,y:q.y}})}
  if(f.k==='slab'){if(!isFree(f.e)&&!f.e.walls.every(id=>set.has(id))){const o=slabOutline(f.e);f.e.paths=o?[o.map(rp)]:[];f.e.walls=[]}if(isFree(f.e))for(const q of f.e.paths[0])pts.push({o:q,p0:{x:q.x,y:q.y}})}}
 for(const r of M.roofs){const bound=(r.walls||[]).filter(W),all=bound.length&&bound.every(id=>wset.has(id));
  if(all||(set.has(r.id)&&!bound.length)){roofFrame(r);rfs.push({r,o0:{...r.rect.o},a0:r.ang,free:!bound.length})}}
 const keep=keepOpenings([...ends.filter(q=>!wset.has(q.w.id)),...tjs.flatMap(tj=>tj.list)]);
 return{ids:[...ids],ends,tjs,ops,pts,rfs,keep,ex:[...ek,...ids]}}
function applyGroup(G,Tf,ang=0){for(const q of G.ends)q.w[q.e]=rp(Tf(q.p0));
 G.tjs.forEach(applyT);G.keep();
 for(const{o,c0}of G.ops)placeOpening(o,Tf(c0));
 for(const p of G.pts){const n=Tf(p.p0);p.o.x=r1(n.x);p.o.y=r1(n.y);if(p.rot)p.o.ang=r1(p.a0+ang/D2R)}
 for(const f of G.rfs){f.r.ang=f.a0+ang;if(f.free)f.r.rect.o=rp(Tf(f.o0))}
 M.walls.forEach(clampOpenings)}
const tr=v=>p=>({x:p.x+v.x,y:p.y+v.y});
const rotT=(P,a)=>{const c=Math.cos(a),s=Math.sin(a);return p=>{const v=V.sub(p,P);return{x:P.x+v.x*c-v.y*s,y:P.y+v.x*s+v.y*c}}};
function groupMove(ids,v){applyGroup(prepGroup(ids),tr(v))}
function delElement(id){const f=findEl(id);if(!f)return;
 if(f.k==='wall'){M.walls=M.walls.filter(w=>w.id!==id);M.openings=M.openings.filter(o=>o.wall!==id);for(const r of M.roofs){if(r.walls.includes(id)){roofFrame(r);r.walls=r.walls.filter(x=>x!==id)}}
  for(const f of M.found)f.walls=f.walls.filter(x=>x!==id);M.found=M.found.filter(f=>f.walls.length||isFree(f));
  for(const s of M.slabs)s.walls=s.walls.filter(x=>x!==id);M.slabs=M.slabs.filter(s=>s.walls.length||isFree(s))}
 else M[LISTS[f.k]]=M[LISTS[f.k]].filter(x=>x.id!==id);SEL=SEL.filter(x=>x!==id)}

/* ================= Kommandolaget: mus, panel og Claude går alle hit ================= */
const need=(x,msg)=>{if(!x)throw new Error(msg);return x};
const num=(v,d)=>v==null||v===''?d:+v;
function setPath(o,path,val){const k=path.split('.');let x=o;for(let i=0;i<k.length-1;i++)x=x[k[i]]=x[k[i]]||{};x[k[k.length-1]]=val}
const CMD={
 addWall({a,b,type,height,base,lvl}){type=type||TS.wall.type;need(M.types[type],'Ukjent veggtype '+type);
  const w={id:uid('v'),a:rp(a),b:rp(b),type,height:num(height,TS.wall.height),base:num(base,TS.wall.base),lvl:newLvl(lvl)};M.walls.push(w);return w.id},
 updateWall({id,type,height,base,length,a,b,clad,join=true}){const w=need(W(id),'Fant ikke vegg '+id);if(clad!=null){need(clad===''||CLAD[clad],'Ukjent kledning '+clad);if(clad==='')delete w.clad;else w.clad=clad}
  if(type){need(M.types[type],'Ukjent veggtype');w.type=type}if(height!=null)w.height=+height;if(base!=null)w.base=+base;
  if(a)moveEnd(w,'a',a,join);if(b)moveEnd(w,'b',b,join);if(length)moveEnd(w,'b',V.add(w.a,V.mul(wdir(w),+length)),join);clampOpenings(w)},
 moveEndpoint({id,end,to,join=true}){moveEnd(need(W(id),'Fant ikke vegg '+id),end,to,join)},
 moveWall({id,dx=0,dy=0,join=true}){const w=need(W(id),'Fant ikke vegg '+id);if(join)groupMove([id],{x:+dx,y:+dy});else{w.a=rp(V.add(w.a,{x:+dx,y:+dy}));w.b=rp(V.add(w.b,{x:+dx,y:+dy}))}},
 rotateWall({id,angle,pivot='a'}){const w=need(W(id),'Fant ikke vegg '+id),P=pivot==='a'?{...w.a}:pivot==='b'?{...w.b}:pivot==='mid'?V.mul(V.add(w.a,w.b),.5):pivot;
  const tj=tJoins(w),f=rotT(P,(+angle)*D2R);w.a=rp(f(w.a));w.b=rp(f(w.b));applyT(tj);clampOpenings(w)},
 moveSelection({ids,dx=0,dy=0}){need(ids&&ids.length,'Ingen objekter valgt');groupMove(ids,{x:+dx,y:+dy})},
 rotateSelection({ids,angle,pivot}){need(ids&&ids.length,'Ingen objekter valgt');need(pivot,'Mangler dreiepunkt');applyGroup(prepGroup(ids),rotT(pivot,(+angle)*D2R),(+angle)*D2R)},
 addOpening({wall,kind='window',offset,width,height,sill,hand='L',swing=1,win,door}){const w=need(W(wall),'Fant ikke vegg '+wall);
  const d=kind==='door'?{width:900,height:2100,sill:0}:{width:1000,height:1000,sill:900};
  const o={id:uid('o'),wall,kind,offset:num(offset,wlen(w)/2),width:num(width,d.width),height:num(height,d.height),sill:num(sill,d.sill),hand,swing:+swing};
  if(kind==='window')o.win=Object.assign({},WIN_DEF,win||{});else o.door=Object.assign({style:'tett'},door||{});
  M.openings.push(o);clampOpenings(w);return o.id},
 updateOpening({id,...p}){const o=need(O(id),'Fant ikke åpning '+id);
  if(p.wall){need(W(p.wall),'Fant ikke vegg '+p.wall);o.wall=p.wall}
  for(const k of['offset','width','height','sill','swing'])if(p[k]!=null)o[k]=+p[k];
  if(p.hand)o.hand=p.hand;if(p.kind){o.kind=p.kind;migrate({openings:[o]})}
  if(p.win){o.win=Object.assign({},WIN_DEF,o.win||{},p.win);for(const k of['sashes','mx','my','frame'])o.win[k]=Math.max(0,+o.win[k]);o.win.sashes=Math.max(1,Math.min(6,Math.round(o.win.sashes)))}
  if(p.door)o.door=Object.assign({style:'tett'},o.door||{},p.door);clampOpenings(W(o.wall))},
 addDim(m){const d={id:uid('m'),...clone(m),lvl:newLvl(m.lvl)};need(d.kind==='lin'||d.kind==='ang','kind må være lin eller ang');if(d.kind==='lin'){d.mode=d.mode||'a';d.off=num(d.off,500)}M.dims.push(d);return d.id},
 updateDim({id,off,mode,r}){const d=need(DIM(id),'Fant ikke mål '+id);if(off!=null)d.off=+off;if(mode)d.mode=mode;if(r!=null)d.r=+r},
 setDimValue({id,value}){const m=need(DIM(id),'Fant ikke mål '+id);value=+value;need(isFinite(value)&&value>0,'Ugyldig målverdi');
  if(m.kind==='lin'){const g=linGeom(m),sg=V.dot(V.sub(g.p2,g.p1),g.d)>=0?1:-1,v=V.mul(g.d,sg*(value-g.val)),r1_=m.p1.ref,r2_=m.p2.ref;
   if(Math.abs(value-g.val)<0.05)return;
   if(r1_&&r2_&&r1_.o&&r1_.o===r2_.o){const o=O(r1_.o);o.width=value;clampOpenings(W(o.wall));return}
   if(r2_&&dimMovePt(r2_,v))return;if(r1_&&dimMovePt(r1_,V.mul(v,-1)))return;m.p2={x:m.p2.x+v.x,y:m.p2.y+v.y};return}
  const g=angGeom(m),dl=value-g.val;if(Math.abs(dl)<0.01)return;
  for(const[p,sgn]of[[m.p2,g.swap?-1:1],[m.p1,g.swap?1:-1]]){const r=p.ref,w=r&&(W(r.w)||W(r.wp));if(w){CMD.rotateWall({id:w.id,angle:sgn*dl,pivot:RP(m.c)});return}}
  throw new Error('Vinkelmålet er ikke festet til en vegg')},
 addRoof({wall,walls,kind='gable',pitch,ridge='long',ang,over,thick,mat,eaveH,hi=1}){
  const ws=walls?walls.map(W).filter(Boolean):wall?connected(need(W(wall),'Fant ikke vegg '+wall)):M.walls.filter(w=>T(w).ext&&onLvl(w));
  need(ws.length,'Fant ingen vegger å legge tak på');need(ROOF_KINDS[kind],'Ukjent taktype '+kind);
  const r={id:uid('r'),kind,walls:ws.map(w=>w.id),lvl:lvlOf(ws[0]),ang:0,pitch:num(pitch,27),over:Object.assign({eave:400,g1:300,g2:300},over||{}),thick:num(thick,250),mat:ROOF_MATS[mat]?mat:'papp',hi:hi?1:0,autoH:eaveH==null};
  if(eaveH!=null)r.eaveH=+eaveH;
  if(ang!=null)r.ang=(+ang)*D2R;else{const b=(wall&&W(wall))||ws.reduce((a,w)=>wlen(w)>wlen(a)?w:a),d=wdir(b);r.ang=Math.atan2(d.y,d.x);const F=roofFrame(r);if((ridge==='long'&&F.W>F.L)||(ridge==='short'&&F.L>F.W))r.ang+=Math.PI/2}
  r.ang=Math.atan2(Math.sin(r.ang),Math.cos(r.ang));if(r.ang>Math.PI/2+1e-6)r.ang-=Math.PI;if(r.ang<=-Math.PI/2+1e-6)r.ang+=Math.PI;
  roofFrame(r);M.roofs.push(r);return r.id},
 updateRoof({id,kind,pitch,over,thick,mat,eaveH,autoH,hi,turn}){const r=need(ROOF(id),'Fant ikke tak '+id);
  if(kind){need(ROOF_KINDS[kind],'Ukjent taktype');r.kind=kind}if(pitch!=null)r.pitch=Math.max(0,Math.min(75,+pitch));if(thick!=null)r.thick=Math.max(20,+thick);
  if(over)for(const k of['eave','g1','g2'])if(over[k]!=null)r.over[k]=+over[k];if(mat&&ROOF_MATS[mat])r.mat=mat;if(hi!=null)r.hi=+hi?1:0;
  if(autoH!=null)r.autoH=!!autoH;if(eaveH!=null){r.eaveH=+eaveH;r.autoH=false}if(turn){r.ang+=Math.PI/2;if(r.ang>Math.PI/2+1e-6)r.ang-=Math.PI}roofFrame(r)},
 addPost({kind='post',x,y,w,d,dia,z0,z1,ang=0,round=0,sq=0}){const p={id:uid('p'),kind:kind==='pipe'?'pipe':'post',x:r1(+x),y:r1(+y),w:num(w,98),d:num(d,98),dia:num(dia,150),z0:num(z0,0),z1:num(z1,2400),ang:+ang,round:+round?1:0,sq:+sq?1:0,lvl:newLvl(arguments[0].lvl)};
  M.posts.push(p);return p.id},
 updatePost({id,...p}){const q=need(POST(id),'Fant ikke stolpe/pipe '+id);for(const k of['x','y','w','d','dia','z0','z1','ang'])if(p[k]!=null)q[k]=+p[k];if(p.round!=null)q.round=+p.round?1:0;if(p.sq!=null)q.sq=+p.sq?1:0;if(p.kind)q.kind=p.kind==='pipe'?'pipe':'post'},
 addText({x,y,s,h,ang=0,lvl}){const t={id:uid('t'),x:r1(+x),y:r1(+y),s:String(s??'Tekst'),h:num(h,250),ang:+ang,lvl:newLvl(lvl)};M.texts.push(t);return t.id},
 updateText({id,...p}){const t=need(TXT(id),'Fant ikke tekst '+id);if(p.s!=null)t.s=String(p.s);for(const k of['x','y','h','ang'])if(p[k]!=null)t[k]=+p[k]},
 addFurn({type,x,y,ang=0,w,d,h}){const L=need(FURN[type],'Ukjent møbel '+type+'. Kjente: '+Object.keys(FURN).join(', '));
  const f={id:uid('f'),type,x:r1(+x),y:r1(+y),ang:r1(+ang),w:num(w,L.w),d:num(d,L.d),h:num(h,L.h),lvl:newLvl(arguments[0].lvl)};need(f.w>0&&f.d>0&&f.h>0,'Mål må være større enn 0');M.furn.push(f);return f.id},
 updateFurn({id,type,...p}){const f=need(FU(id),'Fant ikke møbel '+id);if(type&&type!==f.type){const L=need(FURN[type],'Ukjent møbel '+type);f.type=type;f.w=L.w;f.d=L.d;f.h=L.h}
  for(const k of['x','y','ang','w','d','h'])if(p[k]!=null){const v=+p[k];need(isFinite(v)&&(['x','y','ang'].includes(k)||v>0),'Ugyldig verdi for '+k);f[k]=r1(v)}},
 addFound({kind='ring',wall,walls,pts,paths,...p}){need(FOUND_KINDS[kind],'Ukjent fundament '+kind+'. Kjente: '+Object.keys(FOUND_KINDS).join(', '));
  const f={id:uid('g'),kind,walls:[],...clone(FOUND_DEF)};
  if(pts||paths)f.paths=checkPaths(paths||[pts],kind);
  else{const ws=walls?walls.map(W).filter(Boolean):wall?foundWallsFor(need(W(wall),'Fant ikke vegg '+wall),kind):M.walls.filter(w=>T(w).ext&&lvlOf(w)===L0());need(ws.length,'Fant ingen vegger å legge fundament under');f.walls=ws.map(w=>w.id)}
  CMD.updateFound({id:null,_f:f,...p});M.found.push(f);return f.id},
 updateFound({id,_f,...p}){const f=_f||need(FO(id),'Fant ikke fundament '+id);if(p.kind){need(FOUND_KINDS[p.kind],'Ukjent fundament');f.kind=p.kind}
  for(const k of['w','depth','thick','size','cc','inset']){if(p[k]==null)continue;const v=+String(p[k]).replace(',','.');need(isFinite(v)&&(k==='depth'||k==='inset'?v>=0:v>0),'Ugyldig verdi for '+k);f[k]=v}
  if(p.top!=null){const v=String(p.top).trim().replace(',','.');need(v===''||isFinite(+v),'Overkant må være et tall i mm eller tom');f.top=v===''?'':+v}
  if(p.round!=null)f.round=+p.round?1:0;if(p.walls){f.walls=p.walls.filter(x=>W(x));delete f.paths}if(p.paths||p.pts){f.paths=checkPaths(p.paths||[p.pts],f.kind);f.walls=[]}},
 // Materialtekster på fasadene (kledning og tekking) som merknader med pil. Erstatter de forrige automatiske.
 addMaterialNotes(){M.annots=M.annots.filter(n=>n.auto!=='mat');const L=materialNotes();for(const n of L)M.annots.push({id:uid('a'),...n,auto:'mat'});return L.length},
 addAnnot({view,kind='text',p,q,a,b,off,s,h,mode}){need(['text','note','dim'].includes(kind),'kind må være text, note eller dim');need(view,'Mangler view (plan, snitt eller fasade-<retning>)');
  const P=v=>v&&{x:r1(+v.x),y:r1(+v.y)},n={id:uid('a'),view:String(view),kind,h:num(h,2.5)};
  if(kind==='dim'){n.a=need(P(a),'Mangler a');n.b=need(P(b),'Mangler b');n.off=num(off,800);n.mode=['h','v'].includes(mode)?mode:'a'}else{n.p=need(P(p),'Mangler p');n.s=String(s??'Tekst');if(kind==='note')n.q=need(P(q),'Mangler q for merknaden')}
  M.annots.push(n);return n.id},
 updateAnnot({id,...u}){const n=need(ANNOT(id),'Fant ikke påtegning '+id);for(const k of['p','q','a','b'])if(u[k])n[k]={x:r1(+u[k].x),y:r1(+u[k].y)};
  if(u.s!=null)n.s=String(u.s);if(u.h!=null){need(+u.h>0,'Tekststørrelse må være over 0');n.h=+u.h}if(u.off!=null)n.off=+u.off;if(u.mode!=null){need(['a','h','v'].includes(u.mode),'Retning må være a, h eller v');n.mode=u.mode}},
 delete({id,ids}){(ids||[id]).forEach(delElement)},
 setName({name}){M.name=String(name)},
 setType({key,name,t,c,ext,clad,cladW}){const ty=M.types[key]||(M.types[key]={name:key,t:150,c:'#cccccc',ext:false,clad:'ingen'});if(clad!=null){need(CLAD[clad],'Ukjent kledning '+clad);ty.clad=clad}if(cladW!=null){need(+cladW>=30,'Bordbredde må være minst 30 mm');ty.cladW=+cladW}if(name)ty.name=name;if(t)ty.t=+t;if(c)ty.c=c;if(ext!=null)ty.ext=!!ext},
 setSheet({cut,...p}){const S=M.sheet;
  for(const k of['owner','addr','gnr','kommune','drawn','date','rev','nr','kote'])if(p[k]!=null)S[k]=String(p[k]).trim();
  if(S.kote!==''&&!isFinite(+S.kote.replace(',','.')))throw new Error('Kote for gulv må være et tall (meter over havet) eller tom');
  if(p.format!=null){need(SHEET_FORMATS[p.format],'Ukjent arkformat '+p.format);S.format=p.format}
  if(p.pattern!=null){need(['full','corner','off'].includes(p.pattern),'Mønster må være full, corner eller off');S.pattern=p.pattern}
  if(p.scale!=null){need(SHEET_SCALES.includes(+p.scale),'Målestokk må være '+SHEET_SCALES.map(s=>'1:'+s).join(', '));S.scale=+p.scale}
  for(const k of['autoDims','userDims'])if(p[k]!=null)S[k]=+p[k]&&p[k]!=='0'?1:0;
  if(cut){if(cut.dir!=null){need(['across','along'].includes(cut.dir),'Snittretning må være across eller along');S.cut.dir=cut.dir}
   if(cut.pos!=null){const v=String(cut.pos).trim().replace(',','.');need(v===''||isFinite(+v),'Snittets plassering må være et tall i mm eller tom');S.cut.pos=v===''?'':+v}if(cut.flip!=null)S.cut.flip=+cut.flip&&cut.flip!=='0'?1:0}},
 setSite({ground,autoRooms}){if(ground!=null)M.site.ground=+ground;if(autoRooms!=null)M.site.autoRooms=!!autoRooms},
 addRoom({x,y,nr,name,func,lvl}){const lv=newLvl(lvl),g=need(regionAt({x:+x,y:+y},lv),'Punktet ligger ikke i et lukket område');need(!M.rooms.some(r=>roomRegion(r)===g),'Området har allerede et rom');
  const r={id:uid('q'),x:g.label.x,y:g.label.y,nr:String(nr??nextRoomNr(lv)),name:String(name??''),func:String(func??''),lvl:lv};M.rooms.push(r);return r.id},
 // Etasjer. z = gulvhøyde over 1. etasjes gulv. Ny etasje over den øverste kan få etasjeskiller og kopi av ytterveggene under.
 addLevel({name,z,copyWalls=1,slab=1,thick}){const top=M.levels[M.levels.length-1],below=M.walls.filter(w=>lvlOf(w)===top.id),th=num(thick,SLAB_DEF.thick);
  const zz=z!=null?+z:top.z+(below.length?Math.max(...below.map(w=>w.height)):2400)+th;
  const l={id:uid('L'),name:String(name||(M.levels.length+1)+'. etasje'),z:r1(zz)};M.levels.push(l);
  const ext=below.filter(w=>T(w).ext);
  if(+slab&&ext.length){const s={id:uid('s'),kind:'bjelkelag',lvl:l.id,...clone(SLAB_DEF),thick:th,edge:'outer',walls:ext.map(w=>w.id)};M.slabs.push(s)}
  if(+copyWalls)for(const w of ext)M.walls.push({id:uid('v'),a:{...w.a},b:{...w.b},type:w.type,height:w.height,base:0,lvl:l.id,...(w.clad?{clad:w.clad}:{})});
  return l.id},
 updateLevel({id,name,z}){const l=need(M.levels.find(x=>x.id===id),'Fant ikke etasje '+id);if(name!=null)l.name=String(name);if(z!=null){need(isFinite(+z),'Ugyldig høyde');l.z=+z}
  M.levels.sort((a,b)=>a.z-b.z)},
 deleteLevel({id}){need(M.levels.length>1,'Den siste etasjen kan ikke slettes');need(M.levels.some(l=>l.id===id),'Fant ikke etasje '+id);
  const ws=M.walls.filter(w=>lvlOf(w)===id).map(w=>w.id);ws.forEach(delElement);
  for(const k of['posts','texts','rooms','furn','dims','slabs','roofs'])M[k]=M[k].filter(e=>lvlOf(e)!==id);
  M.levels=M.levels.filter(l=>l.id!==id);M.annots=M.annots.filter(n=>n.view!=='plan-'+id);if(curLvl===id)curLvl=L0()},
 // Dekker: bjelkelag (tre) eller betongdekke. Under veggene i en bygning (edge inner: mellom veggene, outer: under veggene) eller på frihånd.
 addSlab({kind='bjelkelag',wall,walls,pts,paths,lvl,...p}){need(SLAB_KINDS[kind],'Ukjent dekke '+kind+'. Kjente: '+Object.keys(SLAB_KINDS).join(', '));
  const s={id:uid('s'),kind,lvl:newLvl(lvl),walls:[],...clone(SLAB_DEF)};
  if(pts||paths)s.paths=checkPaths(paths||[pts],'ring');
  else{const ws=walls?walls.map(W).filter(Boolean):wall?foundWallsFor(need(W(wall),'Fant ikke vegg '+wall),'ring'):M.walls.filter(w=>T(w).ext&&lvlOf(w)===s.lvl);need(ws.length,'Fant ingen vegger å legge dekket under');s.walls=ws.map(w=>w.id)}
  if(p.edge==null&&lvlIdx(s.lvl)>0&&!s.paths)s.edge='outer';
  CMD.updateSlab({id:null,_s:s,...p});M.slabs.push(s);return s.id},
 updateSlab({id,_s,...p}){const s=_s||need(SL(id),'Fant ikke dekke '+id);if(p.kind){need(SLAB_KINDS[p.kind],'Ukjent dekke');s.kind=p.kind}
  for(const k of['thick','jh','jb','cc','floor']){if(p[k]==null)continue;const v=+String(p[k]).replace(',','.');need(isFinite(v)&&v>0,'Ugyldig verdi for '+k);s[k]=v}
  if(p.top!=null){const v=+String(p.top).replace(',','.');need(isFinite(v),'Ugyldig overkant');s.top=v}
  if(p.edge!=null){need(['inner','outer'].includes(p.edge),'edge må være inner eller outer');s.edge=p.edge}
  if(p.dir!=null){const v=String(p.dir);need(v==='auto'||isFinite(+v),'Retning må være auto eller grader');s.dir=v==='auto'?'auto':+v}
  if(p.paths||p.pts){s.paths=checkPaths(p.paths||[p.pts],'ring');s.walls=[]}},
 updateRoom({id,nr,name,func}){const r=need(ROOM(id),'Fant ikke rom '+id);if(nr!=null)r.nr=String(nr);if(name!=null)r.name=String(name);if(func!=null)r.func=String(func)},
 findRooms(){const a=M.site.autoRooms;M.site.autoRooms=true;syncRooms();M.site.autoRooms=a}
};
// Frihåndsfundament: lister med punkter. Ringmur, såle og peler trenger minst 3 punkter (lukket), stripemur minst 2.
function checkPaths(paths,kind){need(Array.isArray(paths)&&paths.length,'Mangler punkter');const min=kind==='stripe'?2:3;
 const out=paths.map(p=>(p||[]).map(q=>({x:r1(+q.x),y:r1(+q.y)})).filter(q=>isFinite(q.x)&&isFinite(q.y)));need(out.every(p=>p.length>=min),`${FOUND_KINDS[kind]} trenger minst ${min} punkter`);return kind==='stripe'?out:[out[0]]}
function logCmd(cmd,args){LOG.push({cmd,args});const li=document.createElement('li');li.textContent=JSON.stringify({cmd,args});$('#log').append(li);if($('#log').children.length>400)$('#log').firstChild.remove();$('#log').scrollTop=1e9}
function run(cmd,args={},opt={}){if(!CMD[cmd])throw new Error('Ukjent kommando: '+cmd);const snap=clone(M);
 try{const r=CMD[cmd](args);syncRooms();hist.push(snap);fut.length=0;logCmd(cmd,args);if(!opt.keepLast)lastOp=null;changed();return r}catch(e){M=snap;toast(e.message);throw e}}
let txSnap=null;
const beginTx=()=>{txSnap=clone(M)};
function endTx(cmd,args){if(!txSnap)return;syncRooms();hist.push(txSnap);fut.length=0;txSnap=null;logCmd(cmd,args);changed()}
function cancelTx(){if(txSnap){M=txSnap;txSnap=null}}
function undo(){if(act)cancelAct();if(!hist.length)return;fut.push(clone(M));M=hist.pop();lastOp=null;changed()}
function redo(){if(!fut.length)return;hist.push(clone(M));M=fut.pop();lastOp=null;changed()}
