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
 gm:{name:'Grunnmur betong 200',t:200,c:'#b4b4b4',ext:true},
 // skjerm: lukker aldri et bygg eller et rom (levegg, gjerde, halvvegg innendørs)
 lg:{name:'Levegg, gjerde, halvvegg',t:100,c:'#c9b48a',ext:false,skjerm:true}};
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
const DOOR_STYLES={tett:'Tett dør',glass:'Dør med glassfelt',snipp:'Dør med snippvindu',fylling:'Fyllingsdør',aapning:'Åpning uten dør'};
// Åpning uten dør (gjennomgang): door.style 'aapning'. Hull i veggen med dørens mål, uten karm, blad og slag. Hengsel og slag (hand, swing) brukes ikke.
// Figurer på tegningsarket (påtegning): linje fra a til b, firkant med hjørnene a og b, sirkel med midtpunkt a gjennom b
// figurer på arket. poly = friform (lukket, pts). rect, circle og poly kan ha fill: white (dekkende) eller hatch (skravur)
const ANN_FIGS=['line','rect','circle','poly'],ANN_FILLS=['white','hatch'],ANN_FILLABLE=['rect','circle','poly'];
// Punktene i en friform: like punkter etter hverandre (under 1 mm) og et sluttpunkt likt det første tas bort. Feil når de ligger på en linje.
function polyPts(pts){need(Array.isArray(pts)&&pts.every(isPt),'pts må være en liste med punkter {x, y}');const q=[];
 for(const v of pts){const p={x:r1(+v.x),y:r1(+v.y)};if(!q.length||V.dist(q[q.length-1],p)>=1)q.push(p)}while(q.length>1&&V.dist(q[0],q[q.length-1])<1)q.pop();
 need(q.length>=3,'Friform (poly) trenger minst 3 ulike punkter');const f=q.reduce((a,p)=>V.dist(p,q[0])>V.dist(a,q[0])?p:a,q[0]),d=V.sub(f,q[0]),L=Math.hypot(d.x,d.y);
 need(q.some(p=>Math.abs(d.x*(p.y-q[0].y)-d.y*(p.x-q[0].x))/L>=1),'Friformen har ikke noe areal (punktene ligger på en linje)');return q}
const isGap=o=>!!o&&o.kind==='door'&&o.door?.style==='aapning';
// Tegningsark: tegningshode, format og snitt. cut.pos = avstand fra ytterveggen (tom = automatisk), cut.dir = across/along mønet
const SHEET_FORMATS={A3:[420,297],A2:[594,420],A1:[841,594]};
const SHEET_SCALES=[20,50,100,200,500];
const SHEET_DEF={owner:'DNT Oslo og Omegn',addr:'',gnr:'',kommune:'',drawn:'',date:'',rev:'',nr:'',format:'A3',scale:100,kote:'',pattern:'full',autoDims:1,userDims:0,cut:{dir:'across',pos:'',flip:0}};

/* ================= Datamodell ================= */
const LISTS={wall:'walls',open:'openings',dim:'dims',roof:'roofs',post:'posts',text:'texts',room:'rooms',furn:'furn',found:'found',slab:'slabs',annot:'annots',stair:'stairs',sopen:'slabOpenings',rsplit:'roomSplits',d2:'draw2d'};
const KNAME={wall:'vegg',open:'åpning',dim:'mål',roof:'tak',post:'stolpe/pipe',text:'tekst',room:'rom',furn:'møbel',found:'fundament',slab:'dekke',annot:'påtegning',stair:'trapp',sopen:'utsparing',rsplit:'romskille',d2:'2D-strek'};
function migrate(m){m.schema='dnt-tegn/0.2';m.name=m.name||'Nytt prosjekt';for(const l of Object.values(LISTS))m[l]=Array.isArray(m[l])?m[l]:[];
 m.types=m.types||clone(TYPES);if(!m.types.lg)m.types.lg=clone(TYPES.lg);for(const[k,ty]of Object.entries(m.types))if(!ty.clad)ty.clad=CLAD_TYPE_DEF[k]||(ty.ext?'liggende':'ingen');m.site=Object.assign({ground:-600,autoRooms:true,stairRule:'generell'},m.site||{});if(!STAIR_RULES[m.site.stairRule])m.site.stairRule='generell';
 for(const w of m.walls){w.base=+(w.base||0);w.height=+(w.height||2400)}
 for(const o of m.openings){o.hand=o.hand||'L';o.swing=o.swing||1;if(o.kind==='window')o.win=Object.assign({},WIN_DEF,o.win||{});if(o.kind==='door')o.door=Object.assign({style:'tett'},o.door||{})}
 for(const r of m.roofs){r.over=Object.assign({eave:400,g1:300,g2:300},r.over||{});r.walls=r.walls||[];r.hi=r.hi??1;
  // valm: bare gavl eller valm, og bare på saltak. To gavler er det samme som ingen ends.
  if(r.ends!=null){const e=r.ends&&typeof r.ends==='object'?{a:r.ends.a==='valm'?'valm':'gavl',b:r.ends.b==='valm'?'valm':'gavl'}:{a:'gavl',b:'gavl'};if(r.kind!=='gable'||e.a==='gavl'&&e.b==='gavl')delete r.ends;else r.ends=e}}
 // en mønelinje uten gyldige punkter a og b: taket blir et vanlig tak når det har rektangel og retning, ellers tas det bort
 const okPt=p=>p&&typeof p==='object'&&p.x!=null&&p.y!=null&&p.x!==''&&p.y!==''&&isFinite(+p.x)&&isFinite(+p.y);
 m.roofs=m.roofs.filter(r=>{if(r.ridge==null)return true;if(okPt(r.ridge.a)&&okPt(r.ridge.b))return true;delete r.ridge;return!!(r.rect&&isFinite(+r.ang)&&isFinite(+r.rect.L)&&isFinite(+r.rect.W))});
 for(const r of m.rooms){r.nr=r.nr??'';r.name=r.name??'';r.func=r.func??''}for(const p of m.posts){p.ang=p.ang||0}for(const t of m.texts){t.ang=t.ang||0;t.h=t.h||250}
 // etasjer: alt uten etasje hører til den første. Høyder på elementene er fra etasjens gulv.
 if(!Array.isArray(m.levels)||!m.levels.length)m.levels=[{id:'L1',name:'1. etasje',z:0}];for(const l of m.levels){l.z=+l.z||0;l.name=l.name||'Etasje'}
 // romskille (9. desember 2026): minst to gyldige punkter
 m.roomSplits=m.roomSplits.filter(s=>s&&Array.isArray(s.pts)&&s.pts.length>=2&&s.pts.every(okPt)).map(s=>({...s,pts:s.pts.map(p=>({x:+p.x,y:+p.y}))}));
 const l0=m.levels[0].id,ids=new Set(m.levels.map(l=>l.id));for(const k of['walls','posts','texts','rooms','furn','dims','slabs','roofs','stairs','slabOpenings','roomSplits'])for(const e of m[k])if(!ids.has(e.lvl))e.lvl=l0;
 // trapper og utsparinger (8. desember 2026): standardverdier, etasjen trappen går opp til, og hull som viser til noe som er borte, tas bort
 m.stairs=m.stairs.filter(st=>STAIR_KINDS[st.kind||'straight']&&isFinite(+st.x)&&isFinite(+st.y)).map(st=>{const q=Object.assign({},STAIR_DEF,st);q.ang=+q.ang||0;
  const i=m.levels.findIndex(l=>l.id===q.lvl),j=m.levels.findIndex(l=>l.id===q.to);if(!ids.has(q.to)||(j!==i&&j!==i+1))q.to=m.levels[i+1]?m.levels[i+1].id:q.lvl;
  if(q.kind==='ute')q.to=q.lvl;if(q.side!=='R')q.side='L';return q});
 const sids=new Set(m.stairs.map(st=>st.id)),pids=new Set(m.posts.map(p=>p.id));
 m.slabOpenings=m.slabOpenings.filter(o=>o&&(o.stair?sids.has(o.stair):o.post?pids.has(o.post):true)).map(o=>Object.assign({},SOPEN_DEF,o));
 for(const o of m.slabOpenings)if(o.stair){const st=m.stairs.find(x=>x.id===o.stair);o.lvl=st.to}
 m.slabs=m.slabs.filter(s=>SLAB_KINDS[s.kind]).map(s=>Object.assign({},SLAB_DEF,s,{walls:s.walls||[]}));
 m.found=m.found.filter(f=>FOUND_KINDS[f.kind]).map(f=>Object.assign({},FOUND_DEF,f,{walls:f.walls||[]}));
 m.furn=m.furn.filter(f=>FURN[f.type]);for(const f of m.furn){const L=f.type==='egen'?FURN_SHAPE_DEF[furnShapeOf(f)]:FURN[f.type];f.ang=+f.ang||0;for(const k of['w','d','h'])f[k]=+f[k]||L[k];
  // eget møbel (9. desember 2026): ukjent form blir rektangel, fri form uten gyldige hjørner blir rektangel
  if(f.type==='egen'){if(!FURN_SHAPES[f.shape])f.shape='rect';if(f.shape==='poly'&&!(Array.isArray(f.loc)&&f.loc.length>=3&&f.loc.every(okPt))){f.shape='rect';delete f.loc}}
  if(f.z!=null&&!isFinite(+f.z))delete f.z}
 // 2D-tegninger (10. desember 2026): tegningene, lagene og strekene (0299_d2.js)
 d2Migrate(m);
 m.sheet=Object.assign(clone(SHEET_DEF),m.sheet||{});m.sheet.cut=Object.assign(clone(SHEET_DEF.cut),m.sheet.cut||{});if(!m.sheet.vp||typeof m.sheet.vp!=='object')m.sheet.vp={};
 delete m.demo;return m}
const emptyModel=(name='Nytt prosjekt')=>migrate({name,types:clone(TYPES)});
let M=emptyModel(),U=null,fileHandle=null,SEL=[];
const hist=[],fut=[],LOG=[];
// Angresteg som er en åpnet tegning (loadModel): modellen før og etter åpningen merkes, så DNTTegn.switched() kan si at angre eller gjør om byttet tegning
const LOADED=new WeakSet();
const ROOM=id=>M.rooms.find(r=>r.id===id),W=id=>M.walls.find(w=>w.id===id),O=id=>M.openings.find(o=>o.id===id),DIM=id=>M.dims.find(d=>d.id===id),
 ROOF=id=>M.roofs.find(r=>r.id===id),POST=id=>M.posts.find(p=>p.id===id),TXT=id=>M.texts.find(t=>t.id===id),FU=id=>M.furn.find(f=>f.id===id),FO=id=>M.found.find(f=>f.id===id),SL=id=>M.slabs.find(s=>s.id===id),ANNOT=id=>M.annots.find(a=>a.id===id);
// (2D-strekene, id y…, slås opp i et Map, d2Find)
function findEl(id){if(typeof id==='string'&&id[0]==='y'){const e=d2Find(id);if(e)return{k:'d2',e}}for(const[k,l]of Object.entries(LISTS)){const e=M[l].find(x=>x.id===id);if(e)return{k,e}}return null}
const T=w=>M.types[w.type]||{t:150,c:'#cccccc',name:String(w.type),ext:false};
const wlen=w=>V.dist(w.a,w.b),wdir=w=>V.norm(V.sub(w.b,w.a));

/* ================= Veggeometri ================= */
// Etasjer: curLvl er etasjen som vises og tegnes i (ikke del av modellen). lvlOf gir etasjen til et element.
let curLvl='L1';
// M.levels står nedenfra og opp, så L0() er den nederste etasjen (kjelleren når den finnes). Fundamentet hører til den.
const L0=()=>M.levels[0].id,LVL=id=>M.levels.find(l=>l.id===id)||M.levels[0];
// 1. etasje (9. desember 2026, kjeller): den nederste etasjen med gulvet i eller over nullpunktet (z = 0). Etasjene under den er kjellere (z under 0).
// Uten kjeller er det den første etasjen, som før. Er ingen etasje over nullpunktet (1. etasje slettet), den øverste.
const LG=()=>{const l=M.levels.find(l=>l.z>-0.5);return(l||M.levels[M.levels.length-1]).id};
// etasjenummeret etter plassering i forhold til 1. etasje: 1 = 1. etasje, 2 = 2. etasje, 0 = kjeller, -1 = etasjen under kjelleren
const floorNo=id=>lvlIdx(id)-lvlIdx(LG())+1;
// planen for 1. etasje heter «plan» på arket (påtegning og plassering), de andre «plan-<etasje>»
const planKey=lv=>lv===LG()?'plan':'plan-'+lv;
// En 2D-strek hører ikke til noen etasje ('d2'), så den kommer aldri med i planen (onLvl, here, valg og Ctrl+A).
function lvlOf(e){if(!e)return L0();if(e.dwg)return'd2';if(e.lvl)return e.lvl;if(e.wall)return lvlOf(W(e.wall));if(e.walls&&e.walls.length)return lvlOf(W(e.walls[0]));return L0()}
const lvlZ=e=>LVL(typeof e==='string'?e:lvlOf(e)).z,onLvl=e=>lvlOf(e)===curLvl;
// Stolper og piper i en etasje: sine egne, og de som går opp gjennom den (forbi 1 m over gulvet), som en pipe fra etasjen under
const postsOn=lv=>{const z=LVL(lv).z+1000;return M.posts.filter(p=>lvlOf(p)===lv||(lvlZ(p)+(+p.z0)<z&&lvlZ(p)+(+p.z1)>z))};
const lvlIdx=id=>Math.max(0,M.levels.findIndex(l=>l.id===id));
// Etasjen et nytt element får: oppgitt (id, eller navnet uten hensyn til store og små bokstaver) eller etasjen som vises.
// En oppgitt etasje som ikke finnes, gir feil (før havnet elementet stille i etasjen som vises).
const newLvl=l=>{if(l!=null&&l!==''){const x=M.levels.find(v=>v.id===l)||M.levels.find(v=>String(v.name).toLowerCase()===String(l).trim().toLowerCase());
 if(!x)throw new Error(`Fant ikke etasje ${l}. Etasjene: ${M.levels.map(v=>v.id+' ('+v.name+')').join(', ')}`);return x.id}
 return M.levels.some(x=>x.id===curLvl)?curLvl:LG()};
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
function roofFrame(r){if(r.ridge)return wingFrame(r);const u={x:Math.cos(r.ang),y:Math.sin(r.ang)},v=V.perp(u),ws=(r.walls||[]).map(W).filter(Boolean);
 if(ws.length){let a=1e18,b=-1e18,c=1e18,d=-1e18;for(const w of ws)for(const p of wallPoly(w)){const pu=V.dot(p,u),pv=V.dot(p,v);if(pu<a)a=pu;if(pu>b)b=pu;if(pv<c)c=pv;if(pv>d)d=pv}
  r.rect={o:rp(V.add(V.mul(u,a),V.mul(v,c))),L:r1(b-a),W:r1(d-c)};if(r.autoH!==false)r.eaveH=Math.max(...ws.map(w=>w.height))}
 const R0=r.rect||{o:{x:0,y:0},L:4000,W:4000};
 // F.H er høyden over 1. etasjes gulv: eaveH (fra takets egen etasje) pluss etasjens høyde
 let F={o:R0.o,u,v,L:R0.L,W:R0.W,H:(r.eaveH||2400)+lvlZ(r),g1:+r.over.g1,g2:+r.over.g2,eo:+r.over.eave};
 if(r.kind==='shed'&&!r.hi)F={...F,o:V.add(V.add(F.o,V.mul(u,F.L)),V.mul(v,F.W)),u:V.mul(u,-1),v:V.mul(v,-1),g1:F.g2,g2:F.g1};
 return frameValm(r,F)}
const P2=(F,uu,vv)=>V.add(V.add(F.o,V.mul(F.u,uu)),V.mul(F.v,vv));
const roofOutline=F=>[P2(F,-F.g1,-F.eo),P2(F,F.L+F.g2,-F.eo),P2(F,F.L+F.g2,F.W+F.eo),P2(F,-F.g1,F.W+F.eo)];
// Tverrsnitt (v, z) som ekstruderes langs u, pluss gavltrekanter
function roofSection(r,F){const a=(r.kind==='flat'?0:r.pitch)*D2R,t=Math.tan(a),th=r.thick/Math.cos(a),H=F.H,Wd=F.W,eo=F.eo;
 // valm: toppen er lavere når fløyen er kortere enn bredden (pyramide, mønet på tvers)
 if(r.kind==='gable'){const zr=H+t*Wd/2,top=F.va||F.vb?H+t*Math.min(Wd/2,F.va&&F.vb?F.L/2:F.L+(F.va?F.g2:F.g1))+th:zr+th;
  // valm i den andre enden av et kort tak: valmplanet skjærer toppen av gavlen (trapes), så gavlen ikke stikker opp gjennom taket
  const c=(F.va||F.vb)&&!(F.va&&F.vb)?F.L:Infinity,gable=c<Wd/2?[[0,H],[c,H+t*c],[Wd-c,H+t*c],[Wd,H]]:[[0,H],[Wd/2,zr],[Wd,H]];
  return{sec:[[-eo,H-t*eo],[Wd/2,zr],[Wd+eo,H-t*eo],[Wd+eo,H-t*eo+th],[Wd/2,zr+th],[-eo,H-t*eo+th]],gable,top,ridge:Wd/2}}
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
function RP(p){const r=p.ref;if(r){if(r.wm&&W(r.wm))return ridgePt(p);if(r.w&&W(r.w))return{...W(r.w)[r.e]};if(r.wp&&W(r.wp))return wallPoly(W(r.wp))[r.i];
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
  if(f.k==='slab'){if(!isFree(f.e)&&!f.e.walls.every(id=>set.has(id)))slabDetach(f.e);if(isFree(f.e))for(const q of f.e.paths[0])pts.push({o:q,p0:{x:q.x,y:q.y}})}
  // trapp: foten og retningen (hullet følger). Utsparing: midtpunkt og retning, eller hjørnene. En utsparing som flyttes uten trappen eller pipa, blir fri.
  if(f.k==='stair')pts.push({o:f.e,p0:{x:f.e.x,y:f.e.y},a0:f.e.ang||0,rot:true});
  if(f.k==='sopen'){if(f.e.stair&&!set.has(f.e.stair)||f.e.post&&!set.has(f.e.post))sopenDetach(f.e);
   if(!f.e.stair&&!f.e.post){if(f.e.shape==='poly')for(const q of f.e.pts||[])pts.push({o:q,p0:{x:q.x,y:q.y}});else pts.push({o:f.e,p0:{x:f.e.x,y:f.e.y},a0:f.e.ang||0,rot:true})}}
  // romskille: alle punktene (et lukket romskille har det første punktet to ganger, begge flyttes like mye)
  if(f.k==='rsplit')for(const q of f.e.pts)pts.push({o:q,p0:{x:q.x,y:q.y}});
  // 2D-strek: punktene, og bue og tekst dreies med
  if(f.k==='d2')pts.push(...d2Pts(f.e))}
 // romskiller og rom som ikke er valgt, men ligger helt i det som flyttes eller dreies (hele huset): følger med som en helhet (groupRigid).
 // Andre ender av romskiller i vegger som endres, følger etter med splitFollow (cmdRun, endTx, under drag).
 if(walls.length)pts.push(...groupRigid(set,walls));
 for(const r of M.roofs){const bound=(r.walls||[]).filter(W),all=bound.length&&bound.every(id=>wset.has(id));
  if(all||(set.has(r.id)&&!bound.length)){roofFrame(r);rfs.push({r,o0:{...r.rect.o},a0:r.ang,free:!bound.length,rd:r.ridge&&clone(r.ridge)})}
  // en fløy som flyttes uten veggene sine (M, moveSelection, rotateSelection): hele mønelinjen flyttes, og endene festes på nytt der de havner (whole)
  else if(set.has(r.id)&&r.ridge){roofFrame(r);rfs.push({r,rd:clone(r.ridge),whole:true})}}
 const keep=keepOpenings([...ends.filter(q=>!wset.has(q.w.id)),...tjs.flatMap(tj=>tj.list)]);
 return{ids:[...ids],ends,tjs,ops,pts,rfs,keep,ex:[...ek,...ids]}}
// Romskiller og rompunkter som følger valgte vegger som en helhet: et åpent romskille når begge endene ligger i valgte vegger (eller på et romskille som følger),
// et lukket romskille og et rom når området det ligger i, bare grenser mot dem (hvert hjørne og midt på hver kant i omrisset).
function groupRigid(set,walls){const rig=new Set(),out=[],RS=M.roomSplits||[];
 const inW=(q,lv,pad)=>walls.some(w=>lvlOf(w)===lv&&wlen(w)>1&&segDist(q,w.a,w.b).d<=T(w).t/2+pad);
 const onRig=(q,lv)=>RS.some(o=>rig.has(o.id)&&lvlOf(o)===lv&&o.pts.some((p,j)=>j&&segDist(q,o.pts[j-1],p).d<=SPLIT_EXT+0.5));
 const by=(q,lv)=>inW(q,lv,2)||onRig(q,lv);
 const bounded=(g,lv)=>!!g&&g.ring.every((p,i)=>by(p,lv)&&by(V.mul(V.add(p,g.ring[(i+1)%g.ring.length]),.5),lv));
 const lvs=new Set(walls.map(lvlOf));let more=RS.length>0;
 while(more){more=false;for(const sp of RS){if(set.has(sp.id)||rig.has(sp.id)||!lvs.has(lvlOf(sp)))continue;const lv=lvlOf(sp);let ok;
   if(splitClosed(sp)){const regs=roomRegions(lv,sp.id),g=regs.find(g=>sp.pts.some(p=>inPoly(p,g.ring)));ok=bounded(g,lv)}
   else ok=[sp.pts[0],sp.pts[sp.pts.length-1]].every(q=>inW(q,lv,SPLIT_EXT+0.5)||onRig(q,lv));
   if(ok){rig.add(sp.id);more=true}}}
 for(const sp of RS)if(rig.has(sp.id))for(const q of sp.pts)out.push({o:q,p0:{x:q.x,y:q.y}});
 for(const r of M.rooms)if(lvs.has(lvlOf(r))&&bounded(roomRegion(r),lvlOf(r)))out.push({o:r,p0:{x:r.x,y:r.y}});
 return out}
function applyGroup(G,Tf,ang=0){for(const q of G.ends)q.w[q.e]=rp(Tf(q.p0));
 G.tjs.forEach(applyT);G.keep();
 for(const{o,c0}of G.ops)placeOpening(o,Tf(c0));
 for(const p of G.pts){const n=Tf(p.p0);p.o.x=r1(n.x);p.o.y=r1(n.y);if(p.rot)p.o.ang=r1(p.a0+ang/D2R)}
 // fløyer: punktene på mønelinjen følger med (ender festet til en vegg følger veggen sin)
 for(const f of G.rfs){if(f.whole&&f.r.ridge){wingPlace(f.r,f.rd,Tf);continue}
  if(f.rd&&f.r.ridge){for(const e of['a','b'])if(!f.r.ridge[e].ref||f.r.ridge[e].ref.wl){const n=Tf(f.rd[e]);f.r.ridge[e]={...f.r.ridge[e],x:r1(n.x),y:r1(n.y)}}continue}f.r.ang=f.a0+ang;if(f.free)f.r.rect.o=rp(Tf(f.o0))}
 M.walls.forEach(clampOpenings)}
// Fløyen flyttet eller dreid som helhet: endene blir faste punkter. Et punkt som havner på midtpunktet av en vegg (innen 0,5 mm), festes til veggen (ref wm),
// og en ende på en vegg på tvers av mønet festes til den (ridgeAttach), som når mønelinjen tegnes.
function wingPlace(r,rd,Tf){const lv=lvlOf(r);for(const e of['a','b']){const n=Tf(rd[e]),q={x:r1(n.x),y:r1(n.y)},w=M.walls.find(w=>lvlOf(w)===lv&&wlen(w)>1&&V.dist(V.mul(V.add(w.a,w.b),.5),q)<0.5);
  r.ridge[e]=w?{...q,ref:{wm:w.id}}:q}ridgeAttach(r)}
const tr=v=>p=>({x:p.x+v.x,y:p.y+v.y});
const rotT=(P,a)=>{const c=Math.cos(a),s=Math.sin(a);return p=>{const v=V.sub(p,P);return{x:P.x+v.x*c-v.y*s,y:P.y+v.x*s+v.y*c}}};
// Kopier inventar, dører og vinduer v mm (copyElements, Ctrl+M i planen). Andre elementer gir feil, før noe endres.
// En kopi av en dør eller et vindu settes i veggen nærmest der den havner (placeOpening, høyst 800 mm unna), og den kan ikke overlappe originalen i samme vegg.
// check=false (Ctrl+M i planen): kopiene lages på originalene og flyttes etterpå, finishCopy kontrollerer. Gir id-ene til kopiene i samme rekkefølge.
const canCopy=f=>!!f&&(f.k==='furn'||f.k==='open');
function copyEls(ids,v,check=true){if(check)need(V.len(v)>=0.5,'Kopien ville havnet oppå originalen. Gi en avstand (dx, dy).');const src=ids.map(id=>{const f=findEl(id);need(f,'Fant ikke '+id);need(canCopy(f),`Bare inventar, dører og vinduer kan kopieres (${id} er ${KNAME[f.k]||f.k})`);return f});
 return src.map(f=>{const c=clone(f.e);
  if(f.k==='furn'){c.id=uid('f');c.x=r1(c.x+v.x);c.y=r1(c.y+v.y);M.furn.push(c);return c.id}
  c.id=uid('o');const p=V.add(openCenter(f.e),v);M.openings.push(c);placeOpening(c,p);
  if(check){const nm=f.e.kind==='door'?'døra':'vinduet';need(V.dist(openCenter(c),p)<=800,`Kopien av ${nm} havner ikke i en vegg. Flytt den kortere, eller nærmere en vegg.`);need(!openOverlap(c,f.e),`Kopien av ${nm} overlapper originalen i samme vegg. Flytt den lenger langs veggen, eller til en annen vegg.`)}return c.id})}
const openOverlap=(a,b)=>a.wall===b.wall&&Math.abs(a.offset-b.offset)<(a.width+b.width)/2-0.5;
function groupMove(ids,v){applyGroup(prepGroup(ids),tr(v))}
function delElement(id){const f=findEl(id);if(!f)return;
 if(f.k==='wall'){wingWallGone(id);M.walls=M.walls.filter(w=>w.id!==id);M.openings=M.openings.filter(o=>o.wall!==id);for(const r of M.roofs){if(r.walls.includes(id)){roofFrame(r);r.walls=r.walls.filter(x=>x!==id)}}
  for(const f of M.found)f.walls=f.walls.filter(x=>x!==id);M.found=M.found.filter(f=>f.walls.length||isFree(f));
  for(const s of M.slabs)s.walls=s.walls.filter(x=>x!==id);M.slabs=M.slabs.filter(s=>s.walls.length||isFree(s))}
 else{if(f.k==='slab'){slabLower(f.e);for(const o of M.slabOpenings)if(o.slab===id)o.slab=''}
  // en trapp tar med seg hullet sitt, en pipe utsparingene rundt seg. Slettes hullet til en trapp alene, lager trappen ikke nytt.
  if(f.k==='stair'||f.k==='post')M.slabOpenings=M.slabOpenings.filter(o=>o[f.k]!==id);
  if(f.k==='sopen'&&f.e.stair){const st=STAIR(f.e.stair);if(st)st.hole=0}
  M[LISTS[f.k]]=M[LISTS[f.k]].filter(x=>x.id!==id)}SEL=SEL.filter(x=>x!==id)}

/* ================= Kommandolaget: mus, panel og Claude går alle hit ================= */
const need=(x,msg)=>{if(!x)throw new Error(msg);return x};
const num=(v,d)=>v==null||v===''?d:+v;
function setPath(o,path,val){const k=path.split('.');let x=o;for(let i=0;i<k.length-1;i++)x=x[k[i]]=x[k[i]]||{};x[k[k.length-1]]=val}
// Kontroll av argumenter (API-et og panelene): feilene sier hvilket argument som er feil og hva som er gyldig.
// isPt: et punkt {x, y} med tall. flag: 1/0 fra true/false, 1/0 og '1'/'0'/'true'/'false' (d når verdien mangler).
// numArg: et tall eller standardverdien d (mangler eller ''), ellers feil med navnet på argumentet.
const isPt=p=>!!p&&typeof p==='object'&&p.x!=null&&p.y!=null&&p.x!==''&&p.y!==''&&isFinite(+p.x)&&isFinite(+p.y);
const flag=(v,d)=>v==null||v===''?d:v===true?1:v===false?0:typeof v==='string'?(/^(1|true|ja)$/i.test(v.trim())?1:0):+v?1:0;
// Valgfritt på alle møbler: name (tomt = typenavnet), label (navnet i planen, '' = standard), z (høyde over gulvet, 0 tas bort), color (#rrggbb, '' = standard)
// Flyttet tekst (navnet på møbler, nummer og navn på rom): lab = {x, y} i mm fra standardplassen. '' eller null tar den bort.
function labArg(o,v){if(v==null||v===''){delete o.lab;return}need(isPt(v),`lab må være et punkt {x, y} (mm fra standardplassen) eller '', fikk ${JSON.stringify(v)}`);const x=r1(+v.x),y=r1(+v.y);if(Math.abs(x)<0.5&&Math.abs(y)<0.5)delete o.lab;else o.lab={x,y}}
function furnExtra(f,p){if('lab' in p)labArg(f,p.lab);if(p.name!=null){const n=String(p.name).trim();need(n.length<=80,'name kan ha høyst 80 tegn');if(n)f.name=n;else delete f.name}
 if(p.label!=null){if(p.label==='')delete f.label;else f.label=flag(p.label,0)}
 if(p.z!=null&&p.z!==''){const z=numArg(p.z,'z');if(Math.abs(z)<0.05)delete f.z;else f.z=r1(z)}
 if(p.color!=null){const c=String(p.color).trim().toLowerCase();if(!c)delete f.color;else{need(/^#[0-9a-f]{6}$/.test(c),`color må være en farge som #rrggbb, fikk ${JSON.stringify(p.color)}`);f.color=c}}}
const valid=o=>(Array.isArray(o)?o:Object.keys(o)).join(', ');
const numArg=(v,k,d,unit='mm')=>{if(v==null||v==='')return d;need(typeof v!=='boolean'&&typeof v!=='object'&&isFinite(+v),`${k} må være et tall (${unit}), fikk ${JSON.stringify(v)}`);return +v};
const typeErr=t=>`Ukjent veggtype ${t}. Gyldige: ${valid(M.types)}`;
// veggtypen finnes i M.types (egen nøkkel, ikke arvet som toString eller __proto__)
const hasType=k=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(M.types,k);
// vegger fra en liste med id-er (walls): alle må finnes
const roofKindErr=k=>`Ukjent taktype ${k}. Gyldige: gable (saltak), shed (pulttak), flat (flatt tak)`;
// utstikk {eave, g1, g2} i mm (bare tallene som er gitt)
// Kontroll av kind, hand, swing, win og door i addOpening og updateOpening. Ukjente nøkler i win og door gir feil (før lagret stille).
function openCheck({kind,hand,swing,win,door}){
 if(kind!=null)need(kind==='window'||kind==='door',`Ukjent kind ${kind}. Gyldige: window, door`);
 if(hand!=null&&hand!=='')need(hand==='L'||hand==='R',`hand må være L eller R, fikk ${JSON.stringify(hand)}`);
 if(swing!=null)need(+swing===1||+swing===-1,`swing må være 1 eller -1, fikk ${JSON.stringify(swing)}`);
 if(win!=null){need(typeof win==='object'&&!Array.isArray(win),'win må være et objekt {op, sashes, mx, my, frame}');const bad=Object.keys(win).filter(k=>!(k in WIN_DEF));
  need(!bad.length,`Ukjent win.${bad[0]}. Gyldige: ${Object.keys(WIN_DEF).join(', ')}`);if(win.op!=null)need(WIN_OPS[win.op],`Ukjent win.op ${win.op}. Gyldige: ${valid(WIN_OPS)}`);for(const k of['sashes','mx','my','frame'])numArg(win[k],'win.'+k)}
 if(door!=null){need(typeof door==='object'&&!Array.isArray(door),'door må være et objekt {style}');const bad=Object.keys(door).filter(k=>k!=='style');need(!bad.length,`Ukjent door.${bad[0]}. Gyldig: style`);
  if(door.style!=null)need(DOOR_STYLES[door.style],`Ukjent door.style ${door.style}. Gyldige: ${valid(DOOR_STYLES)}`)}}
function overIn(o){if(o==null)return o;need(typeof o==='object'&&!Array.isArray(o),'over må være et objekt {eave, g1, g2} med utstikk i mm');const r={};
 for(const[k,v]of Object.entries(o)){need(['eave','g1','g2'].includes(k),`Ukjent over.${k}. Gyldige: eave, g1, g2`);if(v!=null&&v!=='')r[k]=numArg(v,'over.'+k)}return r}
const wallsIn=ws=>{need(Array.isArray(ws),'walls må være en liste med vegg-id-er');return ws.map(id=>need(W(id),'Fant ikke vegg '+id))};
const CMD={
 addWall({a,b,type,height,base,lvl}){type=type||TS.wall.type;need(hasType(type),typeErr(type));
  need(isPt(a)&&isPt(b),'addWall trenger a og b som punkter {x, y} i mm');need(V.dist({x:+a.x,y:+a.y},{x:+b.x,y:+b.y})>=1,'Veggen har ingen lengde (a og b er samme punkt)');
  const w={id:uid('v'),a:rp({x:+a.x,y:+a.y}),b:rp({x:+b.x,y:+b.y}),type,height:numArg(height,'height',TS.wall.height),base:numArg(base,'base',TS.wall.base),lvl:newLvl(lvl)};
  need(w.height>w.base+10,'Høyden må være over underkanten (height større enn base)');M.walls.push(w);return w.id},
 updateWall({id,type,height,base,length,a,b,clad,join=true}){const w=need(W(id),'Fant ikke vegg '+id);join=flag(join,1);if(clad!=null){need(clad===''||CLAD[clad],`Ukjent kledning ${clad}. Gyldige: ${valid(CLAD)}, eller '' for veggtypens kledning`);if(clad==='')delete w.clad;else w.clad=clad}
  if(type){need(hasType(type),typeErr(type));w.type=type}
  if(base!=null){need(isFinite(+base),'Ugyldig underkant: base må være et tall (mm)');w.base=+base}if(height!=null){need(isFinite(+height),'Ugyldig høyde: height må være et tall (mm)');w.height=+height}
  if(height!=null||base!=null)need(w.height>(w.base||0)+10,'Høyden må være over underkanten');
  for(const[k,p]of[['a',a],['b',b]])if(p)need(isPt(p),`${k} må være et punkt {x, y} i mm`);if(length!=null&&length!=='')need(isFinite(+length),'length må være et tall (mm)');
  if(a)moveEnd(w,'a',a,join);if(b)moveEnd(w,'b',b,join);if(length)moveEnd(w,'b',V.add(w.a,V.mul(wdir(w),+length)),join);clampOpenings(w)},
 moveEndpoint({id,end,to,join=true}){const w=need(W(id),'Fant ikke vegg '+id);need(end==='a'||end==='b',`end må være a eller b, fikk ${JSON.stringify(end)}`);need(isPt(to),'moveEndpoint trenger to som punkt {x, y} i mm');moveEnd(w,end,{x:+to.x,y:+to.y},flag(join,1))},
 moveWall({id,dx=0,dy=0,join=true}){const w=need(W(id),'Fant ikke vegg '+id);const v={x:numArg(dx,'dx',0),y:numArg(dy,'dy',0)};if(flag(join,1))groupMove([id],v);else{w.a=rp(V.add(w.a,v));w.b=rp(V.add(w.b,v))}},
 rotateWall({id,angle,pivot='a'}){const w=need(W(id),'Fant ikke vegg '+id),P=pivot==='a'?{...w.a}:pivot==='b'?{...w.b}:pivot==='mid'?V.mul(V.add(w.a,w.b),.5):pivot;
  need(angle!=null&&angle!==''&&isFinite(+angle),'angle må være grader (positiv mot klokka)');need(isPt(P),`pivot må være a, b, mid eller et punkt {x, y}, fikk ${JSON.stringify(pivot)}`);
  const tj=tJoins(w),f=rotT({x:+P.x,y:+P.y},(+angle)*D2R);w.a=rp(f(w.a));w.b=rp(f(w.b));applyT(tj);clampOpenings(w)},
 copyElements({ids,dx=0,dy=0}){need(Array.isArray(ids)&&ids.length,'Ingen objekter valgt (ids: [id, …])');return copyEls(ids,{x:numArg(dx,'dx',0),y:numArg(dy,'dy',0)})},
 moveSelection({ids,dx=0,dy=0}){need(Array.isArray(ids)&&ids.length,'Ingen objekter valgt (ids: [id, …])');groupMove(ids,{x:numArg(dx,'dx',0),y:numArg(dy,'dy',0)})},
 rotateSelection({ids,angle,pivot}){need(Array.isArray(ids)&&ids.length,'Ingen objekter valgt (ids: [id, …])');need(isPt(pivot),'Mangler dreiepunkt (pivot: {x, y})');need(angle!=null&&angle!==''&&isFinite(+angle),'angle må være grader (positiv mot klokka)');
  const P={x:+pivot.x,y:+pivot.y};applyGroup(prepGroup(ids),rotT(P,(+angle)*D2R),(+angle)*D2R)},
 addOpening({wall,kind='window',offset,width,height,sill,hand='L',swing=1,win,door}){need(wall!=null&&wall!=='','Mangler wall (id til veggen åpningen skal sitte i)');const w=need(W(wall),'Fant ikke vegg '+wall);
  need(kind==='window'||kind==='door',`Ukjent kind ${kind}. Gyldige: window, door`);need(hand==='L'||hand==='R',`hand må være L eller R, fikk ${JSON.stringify(hand)}`);need(+swing===1||+swing===-1,`swing må være 1 eller -1, fikk ${JSON.stringify(swing)}`);
  for(const[k,v]of[['width',width],['height',height]])if(v!=null&&v!=='')need(numArg(v,k)>0,`${k} må være over 0`);openCheck({win,door});
  const d=kind==='door'?{width:900,height:2100,sill:0}:{width:1000,height:1000,sill:900};
  const o={id:uid('o'),wall,kind,offset:numArg(offset,'offset',wlen(w)/2),width:numArg(width,'width',d.width),height:numArg(height,'height',d.height),sill:numArg(sill,'sill',d.sill),hand,swing:+swing};
  if(kind==='window')o.win=Object.assign({},WIN_DEF,win||{});else o.door=Object.assign({style:'tett'},door||{});
  M.openings.push(o);clampOpenings(w);return o.id},
 updateOpening({id,...p}){const o=need(O(id),'Fant ikke åpning '+id);openCheck(p);
  if(p.wall){need(W(p.wall),'Fant ikke vegg '+p.wall);o.wall=p.wall}
  for(const k of['offset','width','height','sill','swing'])if(p[k]!=null){const v=+p[k];need(isFinite(v)&&(!['width','height'].includes(k)||v>0),k==='width'?'Bredden må være over 0':k==='height'?'Høyden må være over 0':'Ugyldig verdi for '+k);o[k]=v}
  if(p.hand)o.hand=p.hand;if(p.kind){o.kind=p.kind;migrate({openings:[o]})}
  if(p.win){o.win=Object.assign({},WIN_DEF,o.win||{},p.win);for(const k of['sashes','mx','my','frame'])o.win[k]=Math.max(0,+o.win[k]);o.win.sashes=Math.max(1,Math.min(6,Math.round(o.win.sashes)))}
  if(p.door)o.door=Object.assign({style:'tett'},o.door||{},p.door);clampOpenings(W(o.wall))},
 addDim(m){const d={...clone(m),id:uid('m'),lvl:newLvl(m.lvl)};need(d.kind==='lin'||d.kind==='ang',`kind må være lin eller ang, fikk ${JSON.stringify(d.kind)}`);
  if(d.mode!=null)need(['a','h','v'].includes(d.mode),`mode må være a (langs punktene), h (vannrett) eller v (loddrett), fikk ${JSON.stringify(d.mode)}`);
  for(const k of['off','r'])if(d[k]!=null&&d[k]!=='')d[k]=numArg(d[k],k);
  // målepunktene må finnes (ellers kan ikke planen tegnes): p1 og p2, og c for vinkelmål
  for(const k of d.kind==='ang'?['c','p1','p2']:['p1','p2']){need(d[k]&&typeof d[k]==='object',`Målet mangler punktet ${k} ({x, y})`);let q=null;try{q=RP(d[k])}catch(e){}need(q&&isFinite(q.x)&&isFinite(q.y),`Punktet ${k} i målet er ugyldig`)}
  if(d.kind==='lin'){d.mode=d.mode||'a';d.off=num(d.off,500)}M.dims.push(d);return d.id},
 updateDim({id,off,mode,r}){const d=need(DIM(id),'Fant ikke mål '+id);if(off!=null&&off!=='')d.off=numArg(off,'off');if(mode){need(['a','h','v'].includes(mode),`mode må være a, h eller v, fikk ${JSON.stringify(mode)}`);d.mode=mode}if(r!=null&&r!=='')d.r=numArg(r,'r')},
 setDimValue({id,value}){const m=need(DIM(id),'Fant ikke mål '+id);value=+value;need(isFinite(value)&&value>0,'Ugyldig målverdi: value må være mm (lengdemål) eller grader (vinkelmål) over 0');
  if(m.kind==='lin'){const g=linGeom(m),sg=V.dot(V.sub(g.p2,g.p1),g.d)>=0?1:-1,v=V.mul(g.d,sg*(value-g.val)),r1_=m.p1.ref,r2_=m.p2.ref;
   if(Math.abs(value-g.val)<0.05)return;
   if(r1_&&r2_&&r1_.o&&r1_.o===r2_.o){const o=O(r1_.o);o.width=value;clampOpenings(W(o.wall));return}
   if(r2_&&dimMovePt(r2_,v))return;if(r1_&&dimMovePt(r1_,V.mul(v,-1)))return;m.p2={x:m.p2.x+v.x,y:m.p2.y+v.y};return}
  const g=angGeom(m),dl=value-g.val;if(Math.abs(dl)<0.01)return;
  for(const[p,sgn]of[[m.p2,g.swap?-1:1],[m.p1,g.swap?1:-1]]){const r=p.ref,w=r&&(W(r.w)||W(r.wp));if(w){CMD.rotateWall({id:w.id,angle:sgn*dl,pivot:RP(m.c)});return}}
  throw new Error('Vinkelmålet er ikke festet til en vegg')},
 addRoof({wall,walls,kind='gable',pitch,ridge='long',ang,over,thick,mat,eaveH,hi=1,lvl,w,eave,ends}){
  // kontroll av argumentene (felles for vanlige tak og fløyer). eaveH '' er automatisk som når den mangler.
  need(ROOF_KINDS[kind],roofKindErr(kind));if(mat!=null)need(ROOF_MATS[mat],`Ukjent tekking (mat) ${mat}. Gyldige: ${valid(ROOF_MATS)}`);
  pitch=numArg(pitch,'pitch',27,'grader');need(pitch>=0&&pitch<=75,`pitch må være mellom 0 og 75 grader, fikk ${pitch}`);thick=numArg(thick,'thick',250);need(thick>0,'thick må være over 0 (mm)');
  over=overIn(over);if(eaveH==='')eaveH=undefined;if(eaveH!=null)eaveH=numArg(eaveH,'eaveH');hi=flag(hi,1);if(ang!=null&&ang!=='')ang=numArg(ang,'ang',0,'grader');else ang=undefined;
  need(ridge==='long'||ridge==='short'||(ridge&&typeof ridge==='object'&&!Array.isArray(ridge)),`ridge må være long, short eller en mønelinje {a:{x, y}, b:{x, y}}, fikk ${JSON.stringify(ridge)}`);
  // fløy: mønelinjen er tegnet (ridge {a, b}). Bredden fra veggene på hver side, fast (w), eller fra et punkt på raftet (eave).
  if(ridge&&typeof ridge==='object')return addWing({kind,pitch,ridge,over,thick,mat,eaveH,hi,lvl,w,eave,ends});
  need((w==null||w==='')&&!eave,'w og eave gjelder bare fløyer med mønelinje (ridge: {a, b})');
  // klikk på en vegg: ytterveggene i bygget den hører til (uten skjermvegger), ellers alle veggene som henger sammen med den.
  // Uten vegg: det største bygget i etasjen (alle ytterveggene når ingen lukker et bygg). lvl: etasjen (ellers den som vises).
  const lv=newLvl(lvl),ws=walls?wallsIn(walls):wall?roofWallsFor(need(W(wall),'Fant ikke vegg '+wall)):pickBuilding(lv,'Taket er lagt over')||M.walls.filter(w=>T(w).ext&&lvlOf(w)===lv);
  need(ws.length,'Fant ingen vegger å legge tak på');
  const r={id:uid('r'),kind,walls:ws.map(w=>w.id),lvl:lvlOf(ws[0]),ang:0,pitch,over:Object.assign({eave:400,g1:300,g2:300},over||{}),thick,mat:ROOF_MATS[mat]?mat:'papp',hi,autoH:eaveH==null};
  if(eaveH!=null)r.eaveH=eaveH;if(ends!=null)endsIn(r,ends);
  if(ang!=null)r.ang=(+ang)*D2R;else{const b=(wall&&W(wall))||ws.reduce((a,w)=>wlen(w)>wlen(a)?w:a),d=wdir(b);r.ang=Math.atan2(d.y,d.x);const F=roofFrame(r);if((ridge==='long'&&F.W>F.L)||(ridge==='short'&&F.L>F.W))r.ang+=Math.PI/2}
  r.ang=Math.atan2(Math.sin(r.ang),Math.cos(r.ang));if(r.ang>Math.PI/2+1e-6)r.ang-=Math.PI;if(r.ang<=-Math.PI/2+1e-6)r.ang+=Math.PI;
  roofFrame(r);M.roofs.push(r);
  // et hus som ikke er rektangulært, får tak over boksen rundt veggene som før, med råd om å tegne fløyer
  if(notRect(ws))cmdNote=(cmdNote?cmdNote+' ':'')+NOT_RECT;
  return r.id},
 updateRoof({id,kind,pitch,over,thick,mat,eaveH,autoH,hi,turn,ridge,w,eave,ends}){const r=need(ROOF(id),'Fant ikke tak '+id);turn=flag(turn,0);
  if(turn&&(r.ridge||ridge))need(false,'Mønet på en fløy følger mønelinjen. Flytt endene (ridge), eller drei fløyen (Q, rotateSelection).');
  // ridge med bare a eller b: den andre enden står der den er (grepene i takvisningen). En fløy med samme mønelinje som en annen avvises.
  if(ridge!=null){need(ridge&&typeof ridge==='object'&&(ridge.a||ridge.b)&&(r.ridge||ridge.a&&ridge.b),'Mønelinjen trenger punktene a og b ({x, y})');
   const a=ridge.a?ridgeIn(ridge.a,lvlOf(r)):r.ridge.a,b=ridge.b?ridgeIn(ridge.b,lvlOf(r)):r.ridge.b;need(V.dist(ridgePt(a),ridgePt(b))>=100,'Mønelinjen er for kort (under 100 mm)');r.ridge={a,b};ridgeAttach(r);
   const dp=wingDup(r);need(!dp,`Det finnes alt en fløy med denne mønelinjen (${dp&&dp.id})`)}
  if(w!=null){need(r.ridge,'Fast bredde gjelder bare fløyer med mønelinje');if(w==='')delete r.w;else{need(isFinite(+w)&&+w>=300,'Bredden må være minst 300 mm');r.w=r1(+w)}}
  if(eave){need(r.ridge,'Raftet gjelder bare fløyer med mønelinje');r.w=eaveW(r.ridge,eave)}
  // pulttak og flatt tak har ikke valm: bytte fra saltak tar bort ends
  const hv0=hasValm(r);if(kind){need(ROOF_KINDS[kind],roofKindErr(kind));r.kind=kind;if(kind!=='gable')delete r.ends}if(ends!=null)endsIn(r,ends);if(pitch!=null&&pitch!=='')r.pitch=Math.max(0,Math.min(75,numArg(pitch,'pitch',0,'grader')));if(thick!=null&&thick!=='')r.thick=Math.max(20,numArg(thick,'thick'));
  over=overIn(over);if(over)for(const k of['eave','g1','g2'])if(over[k]!=null)r.over[k]=over[k];if(mat){need(ROOF_MATS[mat],`Ukjent tekking (mat) ${mat}. Gyldige: ${valid(ROOF_MATS)}`);r.mat=mat}if(hi!=null)r.hi=flag(hi,1);
  if(autoH!=null)r.autoH=!!flag(autoH,1);if(eaveH!=null&&eaveH!==''){r.eaveH=numArg(eaveH,'eaveH');r.autoH=false}if(turn){r.ang+=Math.PI/2;if(r.ang>Math.PI/2+1e-6)r.ang-=Math.PI}roofFrame(r);
  // meldinger: valm tatt bort ved bytte av taktype, og valm på en ende som ligger inne i et annet tak (virker ikke)
  const nt=[];if(hv0&&!hasValm(r)&&kind&&kind!=='gable')nt.push('Valmen er tatt bort, fordi valm bare gjelder saltak');
  if(r.ridge&&hasValm(r)&&(ends!=null||ridge!=null||kind))for(const n of wingSolve(r).notes)if(n.code==='valm_inne')nt.push(n.text.replace(/[.\s]+$/,''));
  if(nt.length)cmdNote=(cmdNote?cmdNote+' ':'')+nt.join('. ')+'.'},
 addPost({kind='post',x,y,w,d,dia,z0,z1,ang=0,round=0,sq=0}){need(kind==='post'||kind==='pipe',`Ukjent kind ${kind}. Gyldige: post (stolpe), pipe (pipe)`);need(isPt({x,y}),'addPost trenger x og y (midtpunktet i mm)');
  for(const[k,v]of[['w',w],['d',d],['dia',dia],['z0',z0],['z1',z1],['ang',ang]])numArg(v,k,0,k==='ang'?'grader':'mm');round=flag(round,0);sq=flag(sq,0);postOk({kind,round,w:num(w,98),d:num(d,98),dia:num(dia,150),z0:num(z0,0),z1:num(z1,2400)});const p={id:uid('p'),kind:kind==='pipe'?'pipe':'post',x:r1(+x),y:r1(+y),w:num(w,98),d:num(d,98),dia:num(dia,150),z0:num(z0,0),z1:num(z1,2400),ang:+ang,round:+round?1:0,sq:+sq?1:0,lvl:newLvl(arguments[0].lvl)};
  M.posts.push(p);return p.id},
 updatePost({id,...p}){const q=need(POST(id),'Fant ikke stolpe/pipe '+id);for(const k of['x','y','w','d','dia','z0','z1','ang'])if(p[k]!=null){need(isFinite(+p[k]),'Skriv et tall for '+k);q[k]=+p[k]}
  if(p.round!=null)q.round=flag(p.round,0);if(p.sq!=null)q.sq=flag(p.sq,0);if(p.kind){need(p.kind==='post'||p.kind==='pipe',`Ukjent kind ${p.kind}. Gyldige: post, pipe`);q.kind=p.kind}postOk(q);
  // utsparinger rundt pipa i etasjer den ikke lenger går opp gjennom, er tomme (hullet kommer igjen når pipa går gjennom)
  const gone=M.slabOpenings.filter(o=>o.post===q.id&&!postThrough(q,lvlOf(o)));if(gone.length)cmdNote=`${q.kind==='pipe'?'Pipa':'Stolpen'} går ikke lenger opp gjennom gulvet i ${gone.map(o=>LVL(lvlOf(o)).name).join(' og ')}, så det er ikke noe hull der (${gone.map(o=>o.id).join(', ')}). Slett utsparingen, eller gjør ${q.kind==='pipe'?'pipa':'stolpen'} høyere.`},
 addText({x,y,s,h,ang=0,lvl}){need(isPt({x,y}),'addText trenger x og y (midten av teksten i mm)');ang=numArg(ang,'ang',0,'grader');const t={id:uid('t'),x:r1(+x),y:r1(+y),s:String(s??'Tekst'),h:num(h,250),ang:+ang,lvl:newLvl(lvl)};need(t.h>0,'Teksthøyden må være over 0');M.texts.push(t);return t.id},
 updateText({id,...p}){const t=need(TXT(id),'Fant ikke tekst '+id);if(p.h!=null)need(+p.h>0,'Teksthøyden må være over 0');if(p.s!=null)t.s=String(p.s);for(const k of['x','y','h','ang'])if(p[k]!=null){need(isFinite(+p[k]),'Skriv et tall for '+k);t[k]=+p[k]}},
 // Møbler: type fra biblioteket, eller eget møbel (type egen, eller shape/pts gitt): shape rect, oval (dia = rund) eller poly (pts = hjørnene i planen).
 // name, label (navnet i planen), z (høyde over gulvet), color (3D). wall eller inntil legger baksiden mot veggen (furnPlace, 027_furn.js).
 addFurn(A){const{x,y,ang=0,w,d,h,lvl}=A;let type=A.type;if(type==null||type==='')type=A.shape!=null||A.pts!=null?'egen':null;
  need(type,'addFurn trenger type (et møbel fra biblioteket, se DNTTegn.furniture()) eller shape (eget møbel: rect, oval eller poly)');
  const L=need(FURN[type],'Ukjent møbel '+type+'. Kjente: '+Object.keys(FURN).join(', '));
  const f={id:uid('f'),type,x:null,y:null,ang:r1(numArg(ang,'ang',0,'grader')),w:0,d:0,h:0,lvl:newLvl(lvl)};
  let shape='';if(type==='egen'){shape=A.shape==null||A.shape===''?(A.pts!=null?'poly':'rect'):A.shape;need(FURN_SHAPES[shape],`shape må være ${Object.keys(FURN_SHAPES).join(', ')}, fikk ${JSON.stringify(A.shape)}`);f.shape=shape}
  else need(A.shape==null&&A.pts==null&&A.dia==null,'shape, pts og dia gjelder bare eget møbel (type egen)');
  const D=type==='egen'?FURN_SHAPE_DEF[shape]:L;for(const k of['w','d','h','dia'])numArg(A[k],k);
  f.w=num(w,D.w);f.d=num(d,D.d);f.h=num(h,D.h);if(A.dia!=null&&A.dia!==''){need(shape==='oval','dia gjelder bare shape oval (rund)');f.w=f.d=+A.dia}
  need(f.w>0&&f.d>0&&f.h>0,'Mål må være større enn 0 (w, d og h i mm)');furnExtra(f,A);const atW=furnWallArgs(A);
  if(shape==='poly'){need(A.pts!=null,'Fri form (shape poly) trenger pts: hjørnene i planen, minst 3');furnFromPts(f,furnPtsOk(A.pts))}
  else if(atW)furnPlace(f,A);
  else{need(isPt({x,y}),'addFurn trenger x og y (midtpunktet i mm), eller wall (veggen møbelet skal stå inntil)');f.x=r1(+x);f.y=r1(+y)}
  if(shape==='poly'&&atW)furnPlace(f,{...A,x:null,y:null});
  M.furn.push(f);return f.id},
 updateFurn({id,type,...p}){const f=need(FU(id),'Fant ikke møbel '+id);const atW=furnWallArgs(p),given=k=>p[k]!=null&&p[k]!=='';
  // står baksiden inntil en vegg, beholdes den der når dybden endres (ellers går møbelet inn i veggen). Ikke når plassen eller vinkelen også gis.
  const bk=!atW&&given('d')&&!given('x')&&!given('y')&&!given('ang')&&p.pts==null&&furnBackWall(f,1,true)?furnTf(f)([0,f.d/2]):null;
  if(type&&type!==f.type){const L=need(FURN[type],'Ukjent møbel '+type+'. Kjente: '+Object.keys(FURN).join(', '));
   if(type==='egen'){f.type=type;f.shape='rect'}else{f.type=type;f.w=L.w;f.d=L.d;f.h=L.h;delete f.shape;delete f.loc}}
  if(f.type!=='egen')need(p.shape==null&&p.pts==null&&p.dia==null,'shape, pts og dia gjelder bare eget møbel (type egen)');
  if(p.shape!=null&&p.shape!==''&&p.shape!==furnShapeOf(f)){need(FURN_SHAPES[p.shape],`shape må være ${Object.keys(FURN_SHAPES).join(', ')}, fikk ${JSON.stringify(p.shape)}`);
   // til fri form: hjørnene i omrisset slik det er (en oval får 32 hjørner). Fra fri form: boksen.
   if(p.shape==='poly'){if(p.pts==null)furnFromPts(f,furnShape(f))}else{f.shape=p.shape;delete f.loc}}
  for(const k of['x','y','ang','w','d','h','dia'])if(p[k]!=null&&p[k]!==''){const v=+p[k];need(isFinite(v)&&(['x','y','ang'].includes(k)||v>0),'Ugyldig verdi for '+k)}
  if(p.dia!=null&&p.dia!==''){need(furnShapeOf(f)==='oval','dia gjelder bare shape oval (rund)');p.w=p.d=p.dia}
  if(p.pts!=null){need(f.type==='egen','pts gjelder bare eget møbel');if(p.ang!=null&&p.ang!=='')f.ang=r1(+p.ang);furnFromPts(f,furnPtsOk(p.pts))}
  // fri form: ny bredde eller dybde skalerer hjørnene
  const sx=p.w!=null&&p.w!==''?+p.w/f.w:1,sy=p.d!=null&&p.d!==''?+p.d/f.d:1;if(p.pts==null&&furnShapeOf(f)==='poly'&&f.loc&&(sx!==1||sy!==1))f.loc=f.loc.map(q=>({x:r2_(q.x*sx),y:r2_(q.y*sy)}));
  for(const k of['x','y','ang','w','d','h'])if(p[k]!=null&&p[k]!==''&&!(p.pts!=null&&k!=='h'))f[k]=r1(+p[k]);
  furnExtra(f,p);
  if(bk){const A=(+f.ang||0)*Math.PI/180,Y={x:-Math.sin(A),y:Math.cos(A)};f.x=r1(bk.x-Y.x*f.d/2);f.y=r1(bk.y-Y.y*f.d/2)}
  if(atW)furnPlace(f,p)},
 addFound({kind='ring',wall,walls,pts,paths,...p}){need(FOUND_KINDS[kind],'Ukjent fundament '+kind+'. Kjente: '+Object.keys(FOUND_KINDS).join(', '));
  const f={id:uid('g'),kind,walls:[],...clone(FOUND_DEF)};
  if(pts||paths)f.paths=checkPaths(paths||[pts],kind);
  else{const ws=walls?wallsIn(walls):wall?foundWallsFor(need(W(wall),'Fant ikke vegg '+wall),kind):kind!=='stripe'&&pickBuilding(L0(),FOUND_KINDS[kind]+' er lagt under')||M.walls.filter(w=>T(w).ext&&lvlOf(w)===L0());need(ws.length,'Fant ingen vegger å legge fundament under');f.walls=ws.map(w=>w.id);
   // ringmur, såle og peler under en vegg eller under alle ytterveggene krever at veggene lukker et bygg (ellers stripemur, eller frihånd)
   if(!walls&&kind!=='stripe')need(closedWalls(ws),`${wall?'Veggene':'Ytterveggene'} lukker ikke et bygg, så det kan ikke bli ${FOUND_KINDS[kind].toLowerCase()} her. Bruk stripemur under hver vegg, eller tegn fundamentet på frihånd (S).`)}
  CMD.updateFound({id:null,_f:f,...p});M.found.push(f);return f.id},
 updateFound({id,_f,...p}){const f=_f||need(FO(id),'Fant ikke fundament '+id);if(p.kind){need(FOUND_KINDS[p.kind],'Ukjent fundament '+p.kind+'. Kjente: '+Object.keys(FOUND_KINDS).join(', '));const was=f.kind;f.kind=p.kind;
   // en stripemur under vegger som ikke lukker et bygg (for eksempel én innervegg), kan ikke bli lukket fundament. Det samme gjelder nye vegger i samme kall.
   // Mellom ringmur, såle og peler kan det alltid byttes, for veggene er de samme.
   if(!isFree(f)&&!p.paths&&!p.pts&&p.kind!=='stripe'&&p.kind!==was&&(was==='stripe'||p.walls))need(closedWalls((p.walls||f.walls).map(W).filter(Boolean)),was==='stripe'?`Stripemuren ligger under vegger som ikke lukker et bygg, og kan ikke bli ${FOUND_KINDS[p.kind].toLowerCase()}. Klikk på en yttervegg med ${FOUND_KINDS[p.kind]} for å legge den under bygget.`:`Veggene lukker ikke et bygg, så det kan ikke bli ${FOUND_KINDS[p.kind].toLowerCase()} her.`);
   // frihånd: en lukket figur blir en stripemur rundt (første punkt igjen til slutt), en stripemur blir lukket (minst 3 punkter og et areal)
   if(isFree(f)&&!p.paths&&!p.pts&&(was==='stripe')!==(p.kind==='stripe')){
    if(p.kind==='stripe'){const r=f.paths[0];f.paths=[[...r.map(q=>({...q})),{...r[0]}]]}
    else{need(f.paths.length===1,`Stripemuren har ${f.paths.length} streker og kan ikke bli ${FOUND_KINDS[p.kind].toLowerCase()}. Tegn den på nytt på frihånd.`);
     const r=f.paths[0].map(q=>({...q}));if(r.length>2&&Math.hypot(r[0].x-r[r.length-1].x,r[0].y-r[r.length-1].y)<1)r.pop();f.paths=checkPaths([r],p.kind)}}}
  for(const k of['w','depth','thick','size','cc','inset']){if(p[k]==null)continue;const v=+String(p[k]).replace(',','.');need(isFinite(v)&&(k==='depth'||k==='inset'?v>=0:v>0),'Ugyldig verdi for '+k);f[k]=v}
  if(p.top!=null){const v=String(p.top).trim().replace(',','.');need(v===''||isFinite(+v),'Overkant må være et tall i mm eller tom');f.top=v===''?'':+v}
  if(p.round!=null)f.round=flag(p.round,0);if(p.walls){f.walls=wallsIn(p.walls).map(w=>w.id);delete f.paths}if(p.paths||p.pts){f.paths=checkPaths(p.paths||[p.pts],f.kind);f.walls=[]}},
 // Materialtekster på fasadene (kledning og tekking) som merknader med pil. Erstatter de forrige automatiske.
 addMaterialNotes(){M.annots=M.annots.filter(n=>n.auto!=='mat');const L=materialNotes();for(const n of L)M.annots.push({id:uid('a'),...n,auto:'mat'});return L.length},
 addAnnot({view,kind='text',p,q,a,b,pts,off,s,h,mode,fill,edge}){need(['text','note','dim',...ANN_FIGS].includes(kind),`kind må være text, note, dim, line, rect, circle eller poly, fikk ${JSON.stringify(kind)}`);need(view,'Mangler view (plan, snitt eller fasade-<retning>)');
  need(/^(plan(-\S+)?|snitt|skjema|fasade-\S+|tegning-\S+)$/.test(String(view)),`Ukjent view ${view}. Gyldige: plan, plan-<etasje-id>, snitt, skjema, fasade-<retning>, tegning-<2D-tegning-id> (se DNTTegn.sheets()[i].place)`);
  if(String(view).startsWith('tegning-'))need(d2ViewOf(view),`Fant ikke 2D-tegningen eller kopien i ${view}`);
  const P=v=>{if(v==null)return null;need(isPt(v),`Punktene skrives som {x, y}, fikk ${JSON.stringify(v)}`);return{x:r1(+v.x),y:r1(+v.y)}},n={id:uid('a'),view:String(view),kind,h:numArg(h,'h',2.5,'mm på papiret')};need(n.h>0,'Tekststørrelse (h) må være over 0 (mm på papiret)');
  if(mode!=null&&mode!=='')need(['a','h','v'].includes(mode),`mode må være a, h eller v, fikk ${JSON.stringify(mode)}`);
  if(kind==='poly'){need(pts!=null,'Friform (poly) trenger pts med minst 3 punkter');n.pts=polyPts(pts);delete n.h}
  else if(ANN_FIGS.includes(kind)){n.a=need(P(a),'Mangler a');n.b=need(P(b),'Mangler b');need(V.dist(n.a,n.b)>=1,'a og b kan ikke være samme punkt');delete n.h}
  else if(kind==='dim'){n.a=need(P(a),'Mangler a');n.b=need(P(b),'Mangler b');n.off=numArg(off,'off',800);n.mode=['h','v'].includes(mode)?mode:'a'}else{n.p=need(P(p),'Mangler p');n.s=String(s??'Tekst');if(kind==='note')n.q=need(P(q),'Mangler q for merknaden')}
  if(fill!=null&&fill!==''){need(ANN_FILLABLE.includes(kind),'fill gjelder bare rect, circle og poly');need(ANN_FILLS.includes(fill),`fill må være white, hatch eller tom, fikk ${JSON.stringify(fill)}`);n.fill=fill}
  if(!flag(edge,1)){need(n.fill,'edge: kantlinjen kan bare skrus av på en figur med fyll (fill white eller hatch)');n.edge=0}
  M.annots.push(n);return n.id},
 updateAnnot({id,...u}){const n=need(ANNOT(id),'Fant ikke påtegning '+id);for(const k of['p','q','a','b'])if(u[k]){need(isPt(u[k]),`${k} må være et punkt {x, y}`);n[k]={x:r1(+u[k].x),y:r1(+u[k].y)}}
  if(u.pts!=null){need(n.kind==='poly','pts gjelder bare friform (poly)');n.pts=polyPts(u.pts)}
  if(u.fill!=null){if(u.fill===''){delete n.fill;delete n.edge}else{need(ANN_FILLABLE.includes(n.kind),'fill gjelder bare rect, circle og poly');need(ANN_FILLS.includes(u.fill),'fill må være white, hatch eller tom');n.fill=u.fill}}
  if(u.edge!=null){if(flag(u.edge,1))delete n.edge;else{need(n.fill,'edge: kantlinjen kan bare skrus av på en figur med fyll (fill white eller hatch)');n.edge=0}}
  if(u.s!=null)n.s=String(u.s);if(u.h!=null){need(+u.h>0,'Tekststørrelse må være over 0');n.h=+u.h}if(u.off!=null&&u.off!=='')n.off=numArg(u.off,'off');if(u.mode!=null){need(['a','h','v'].includes(u.mode),'Retning må være a, h eller v');n.mode=u.mode}},
 delete({id,ids}){const L=ids!=null?ids:[id];need(Array.isArray(L)&&L.length&&L.every(x=>x!=null&&x!==''),'delete trenger id eller ids: [id, …]');for(const x of L)need(findEl(x),'Fant ikke '+x);
  // 2D-streker slettes samlet (én gang gjennom lista, ikke én gang per strek)
  const y=new Set(L.filter(x=>findEl(x).k==='d2'));if(y.size){M.draw2d=M.draw2d.filter(e=>!y.has(e.id));SEL=SEL.filter(x=>!y.has(x))}L.filter(x=>!y.has(x)).forEach(delElement)},
 /* ---------- 2D-tegninger (10. desember 2026, docs/plan-2d-modul.md) ---------- */
 addDrawing({name,sheet}){const n=String(name??'').trim()||'2D-tegning '+((M.drawings.length||0)+1);need(n.length<=80,'Navnet kan ha høyst 80 tegn');
  const id=uid('d');M.drawings.push({id,name:n,sheet:flag(sheet,1)?1:0,layers:{'0':d2Layer()},cur:'0',bg:null});return id},
 updateDrawing({id,name,sheet,cur,bg}){const d=need(DWG(id),'Fant ikke 2D-tegning '+id);
  if(name!=null){const n=String(name).trim();need(n,'Navnet kan ikke være tomt');need(n.length<=80,'Navnet kan ha høyst 80 tegn');d.name=n}
  if(sheet!=null)d.sheet=flag(sheet,0)?1:0;
  if(cur!=null){const c=String(cur);need(d2HasLy(d,c),`Laget ${c} finnes ikke. Lag: ${valid(d.layers)}`);d.cur=c}
  if(bg!==undefined){if(bg==null||bg===''){d.bg=null}else{d.bg={lvl:newLvl(bg)}}}},
 deleteDrawing({id}){need(DWG(id),'Fant ikke 2D-tegning '+id);M.drawings=M.drawings.filter(d=>d.id!==id);M.draw2d=M.draw2d.filter(e=>e.dwg!==id);
  const vk='tegning-'+id,mine=v=>v===vk||String(v).startsWith(vk+'.');M.annots=M.annots.filter(a=>!mine(a.view));if(M.sheet.vp)for(const k of Object.keys(M.sheet.vp))if(mine(k))delete M.sheet.vp[k];SEL=SEL.filter(x=>findEl(x))},
 // kopi av en visning av en 2D-tegning på arket: samme målestokk, utsnitt og valg, egen plass og egen påtegning
 copyView2d({view}){const V=need(d2ViewOf(view),`Fant ikke visningen ${view}. Visningene heter tegning-<id> og tegning-<id>.<n> (se DNTTegn.sheets()[i].place)`),dw=V.dw;
  dw.views=dw.views||[];let n=2;while(dw.views.some(v=>v.k===String(n)))n++;need(dw.views.length<20,'Høyst 20 kopier per tegning');dw.views.push({k:String(n)});const vk='tegning-'+dw.id+'.'+n;
  const o={...((M.sheet.vp||{})[view]||{})};delete o.x;delete o.y;delete o.s;if(o.clip)o.clip={...o.clip};if(Object.keys(o).length){M.sheet.vp=M.sheet.vp||{};M.sheet.vp[vk]=o}else if(M.sheet.vp)delete M.sheet.vp[vk];dw.sheet=1;return vk},
 deleteView2d({view}){const V=need(d2ViewOf(view),`Fant ikke visningen ${view}`);need(V.k,'Hovedvisningen kan ikke slettes. Ta tegningen av arket med updateDrawing sheet 0, eller slett tegningen');
  V.dw.views=V.dw.views.filter(v=>v.k!==V.k);if(!V.dw.views.length)delete V.dw.views;M.annots=M.annots.filter(a=>a.view!==view);if(M.sheet.vp)delete M.sheet.vp[view];SEL=SEL.filter(x=>findEl(x))},
 // lag: nytt (navnet finnes ikke), endret (on, w, lt), nytt navn (rename) eller slettet (del: strekene går til laget 0)
 layer2d({dwg,name,rename,on,w,lt,del}){const d=need(DWG(dwg),'Fant ikke 2D-tegning '+dwg);need(name!=null&&String(name)!=='','Mangler name (lagnavnet)');const ly=d2LyName(name);
  if(flag(del,0)){need(ly!=='0','Laget 0 kan ikke slettes');need(d2HasLy(d,ly),'Fant ikke laget '+ly);for(const e of M.draw2d)if(e.dwg===dwg&&e.ly===ly)e.ly='0';delete d.layers[ly];if(d.cur===ly)d.cur='0';return}
  const L=d2HasLy(d,ly)?d.layers[ly]:(d.layers[ly]=d2Layer());
  if(on!=null)L.on=flag(on,1)?1:0;
  if(w!=null){need(D2_W().includes(w),`w må være cut, vis eller thin, fikk ${JSON.stringify(w)}`);L.w=w}
  if(lt!=null){need(D2_LT().includes(lt),`lt må være '', dash eller dashdot, fikk ${JSON.stringify(lt)}`);L.lt=lt}
  if(rename!=null&&String(rename)!==ly){const nn=d2LyName(rename);need(ly!=='0','Laget 0 kan ikke få nytt navn');need(!d2HasLy(d,nn),`Laget ${nn} finnes allerede`);
   d.layers[nn]=L;delete d.layers[ly];for(const e of M.draw2d)if(e.dwg===dwg&&e.ly===ly)e.ly=nn;if(d.cur===ly)d.cur=nn}},
 add2d({dwg,...p}){const d=need(DWG(dwg),'Fant ikke 2D-tegning '+dwg);const n=d2Build(p,null,d);n.id=d2Id();if(p.grp!=null&&p.grp!=='')n.grp=d2GrpArg(p.grp);M.draw2d.push(n);return n.id},
 // mange streker i ett angresteg (DXF-importen bruker den også): els = [{kind, …}], gir id-ene
 add2dMany({dwg,els}){const d=need(DWG(dwg),'Fant ikke 2D-tegning '+dwg);need(Array.isArray(els)&&els.length,'els må være en liste med streker [{kind, …}]');need(els.length<=60000,'Høyst 60 000 streker om gangen');
  const out=els.map((p,i)=>{let n;try{n=d2Build(p||{},null,d)}catch(e){throw new Error(`els[${i}]: ${e.message}`)}if(p.grp!=null&&p.grp!=='')n.grp=d2GrpArg(p.grp);return n});
  for(const n of out){n.id=d2Id();M.draw2d.push(n)}return out.map(n=>n.id)},
 update2d({id,dwg,grp,...p}){const e=need(findEl(id)?.k==='d2'&&d2Find(id),'Fant ikke 2D-strek '+id);need(dwg==null||dwg===e.dwg,'En strek kan ikke flyttes til en annen tegning');
  const t=clone(e);d2Build(p,t,DWG(e.dwg));Object.keys(e).forEach(k=>delete e[k]);Object.assign(e,t);if(grp!==undefined){if(grp==null||grp==='')delete e.grp;else e.grp=d2GrpArg(grp)}},
 // kopier strekene dx, dy (mm). Grupper i kopien får nye gruppe-id-er. Gir id-ene til kopiene i samme rekkefølge.
 copy2d({ids,dx=0,dy=0}){need(Array.isArray(ids)&&ids.length,'copy2d trenger ids: [id, …]');const v={x:numArg(dx,'dx',0),y:numArg(dy,'dy',0)},gm=new Map();
  const src=ids.map(id=>{const f=findEl(id);need(f&&f.k==='d2','Fant ikke 2D-strek '+id);return f.e});
  return src.map(e=>{const n=clone(e);n.id=d2Id();if(e.grp){if(!gm.has(e.grp))gm.set(e.grp,d2Grp());n.grp=gm.get(e.grp)}
   for(const q of d2Pts(n)){q.o.x=r1(q.p0.x+v.x);q.o.y=r1(q.p0.y+v.y)}M.draw2d.push(n);return n.id})},
 // grupper: strekene får en felles gruppe (gir gruppe-id z…). ungroup2d løser gruppene strekene er i.
 group2d({ids}){need(Array.isArray(ids)&&ids.length>=2,'En gruppe trenger minst to streker (ids: [id, …])');const E=ids.map(id=>{const f=findEl(id);need(f&&f.k==='d2','Fant ikke 2D-strek '+id);return f.e});
  need(E.every(e=>e.dwg===E[0].dwg),'Strekene må være i samme 2D-tegning');const g=d2Grp();for(const e of E)e.grp=g;return g},
 ungroup2d({ids}){need(Array.isArray(ids)&&ids.length,'ungroup2d trenger ids: [id, …]');const G=new Set(ids.map(id=>{const f=findEl(id);need(f&&f.k==='d2','Fant ikke 2D-strek '+id);return f.e.grp}).filter(Boolean));
  for(const e of M.draw2d)if(G.has(e.grp))delete e.grp},
 setName({name}){need(name!=null,'Mangler name');M.name=String(name)},
 // veggtype: ny nøkkel lager en ny type (krever navn), ellers endres den som finnes. skjerm (levegg) lukker aldri bygg eller rom, ext lukker bygg.
 setType({key,name,t,c,ext,skjerm,clad,cladW}){need(typeof key==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(key),'Ugyldig nøkkel for veggtypen (bokstaver, tall, - og _)');need(!(key in Object.prototype),`Nøkkelen ${key} er reservert i JavaScript. Velg en annen, f.eks. egen1`);const nu=!hasType(key);
  if(nu)need(name!=null&&String(name).trim(),'En ny veggtype trenger et navn');
  const ty=nu?(M.types[key]={name:key,t:150,c:'#cccccc',ext:false,clad:'ingen'}):M.types[key];
  if(clad!=null){need(CLAD[clad],`Ukjent kledning ${clad}. Gyldige: ${valid(CLAD)}`);ty.clad=clad}if(cladW!=null&&cladW!==''){need(+cladW>=30,'Bordbredde må være minst 30 mm');ty.cladW=+cladW}
  if(name!=null){const n=String(name).trim();need(n,'Navnet på veggtypen kan ikke være tomt');need(n.length<=80,'Navnet er for langt (høyst 80 tegn)');ty.name=n}
  if(t!=null&&t!==''){need(isFinite(+t)&&+t>0,'Veggtykkelsen må være over 0');need(+t<=2000,'Veggtykkelsen kan høyst være 2000 mm');ty.t=+t}
  if(c){need(/^#[0-9a-f]{6}$/i.test(c),'Fargen må skrives som #rrggbb');ty.c=c.toLowerCase()}
  if(skjerm!=null){if(flag(skjerm,0)){ty.skjerm=true;ty.ext=false}else delete ty.skjerm}
  if(ext!=null){ty.ext=!!flag(ext,0);if(ty.ext)delete ty.skjerm}},
 // sletter en veggtype som ingen vegger bruker
 deleteType({key}){need(hasType(key),`Ukjent veggtype ${key}. Gyldige: ${valid(M.types)}`);const n=M.walls.filter(w=>w.type===key).length;
  need(!n,`${M.types[key].name} brukes av ${n} ${n===1?'vegg':'vegger'}. Bytt type på dem først.`);need(Object.keys(M.types).length>1,'Den siste veggtypen kan ikke slettes');
  delete M.types[key];if(!M.types[TS.wall.type])TS.wall.type=Object.keys(M.types).find(k=>M.types[k].ext)||Object.keys(M.types)[0]},
 setSheet({cut,...p}){const S=M.sheet;
  for(const k of['owner','addr','gnr','kommune','drawn','date','rev','nr','kote'])if(p[k]!=null)S[k]=String(p[k]).trim();
  if(S.kote!==''&&!isFinite(+S.kote.replace(',','.')))throw new Error('Kote for gulv må være et tall (meter over havet) eller tom');
  if(p.format!=null){need(SHEET_FORMATS[p.format],'Ukjent arkformat '+p.format);S.format=p.format}
  if(p.pattern!=null){need(['full','corner','off'].includes(p.pattern),'Mønster må være full, corner eller off');S.pattern=p.pattern}
  if(p.scale!=null){need(SHEET_SCALES.includes(+p.scale),'Målestokk må være '+SHEET_SCALES.map(s=>'1:'+s).join(', '));S.scale=+p.scale}
  for(const k of['autoDims','userDims'])if(p[k]!=null)S[k]=+p[k]&&p[k]!=='0'?1:0;
  // inventar på fasadene (9. desember 2026, snittet viser aldri møbler): av som standard, og lagres bare når det er slått på
  if(p.furnSec!=null){if(flag(p.furnSec,0))S.furnSec=1;else delete S.furnSec}
  // dør- og vindusskjema som egen tegning på arket (10. desember 2026): av som standard, lagres bare når det er på
  if(p.schedule!=null){if(flag(p.schedule,0))S.schedule=1;else delete S.schedule}
  // farge på planene (10. desember 2026): av som standard (svart-hvitt), lagres bare når det er på
  if(p.color!=null){if(flag(p.color,0))S.color=1;else delete S.color}
  // Visningene på arket: vp = {visning: {scale, x, y, s}}. x/y = øvre venstre hjørne i mm på ark nr. s (fra 0). null fjerner.
  if(p.vp===null)S.vp={};
  else if(p.vp!=null){S.vp=S.vp||{};for(const[vk,o]of Object.entries(p.vp)){if(o===null){delete S.vp[vk];continue}const c={...(S.vp[vk]||{})};
   if('scale' in o){if(o.scale===''||o.scale==null)delete c.scale;else{need(SHEET_SCALES.includes(+o.scale),'Målestokk må være '+SHEET_SCALES.map(s=>'1:'+s).join(', '));c.scale=+o.scale}}
   // ark: tegningen legges automatisk på ark nr. ark (fra 1). dims og text 0: målene og teksten fra modellen vises ikke i den tegningen.
   if('ark' in o){if(o.ark===''||o.ark==null)delete c.ark;else{const n=+o.ark;need(Number.isInteger(n)&&n>=1&&n<=20,'ark må være et heltall fra 1 til 20, eller tom (automatisk)');c.ark=n}}
   for(const k of['dims','text'])if(k in o){if(flag(o[k],1))delete c[k];else c[k]=0}
   // utsnitt av en 2D-tegning: rektangel i mm i tegningen. null eller '' = hele tegningen
   if('clip' in o){if(o.clip==null||o.clip===''){delete c.clip}else{need(d2ViewOf(vk),'clip gjelder bare visningene av 2D-tegninger (tegning-<id>)');const q=o.clip;
    need(q&&typeof q==='object'&&['x0','y0','x1','y1'].every(k=>q[k]!==''&&q[k]!=null&&isFinite(+q[k])),'clip skrives som {x0, y0, x1, y1} i mm i tegningen');
    const x0=Math.min(+q.x0,+q.x1),x1=Math.max(+q.x0,+q.x1),y0=Math.min(+q.y0,+q.y1),y1=Math.max(+q.y0,+q.y1);need(x1-x0>=10&&y1-y0>=10,'Utsnittet må være minst 10 × 10 mm');c.clip={x0:r1(x0),y0:r1(y0),x1:r1(x1),y1:r1(y1)}}}
   if('x' in o){if(o.x===''||o.x==null){delete c.x;delete c.y;delete c.s}else{need(isFinite(+o.x)&&isFinite(+o.y),'Plassering må være tall (mm på arket)');c.x=Math.round(+o.x*10)/10;c.y=Math.round(+o.y*10)/10;c.s=Math.max(0,Math.round(+o.s||0))}}
   if(Object.keys(c).length)S.vp[vk]=c;else delete S.vp[vk]}}
  if(cut){if(cut.dir!=null){need(['across','along'].includes(cut.dir),'Snittretning må være across eller along');S.cut.dir=cut.dir}
   if(cut.pos!=null){const v=String(cut.pos).trim().replace(',','.');need(v===''||isFinite(+v),'Snittets plassering må være et tall i mm eller tom');S.cut.pos=v===''?'':+v}if(cut.flip!=null)S.cut.flip=+cut.flip&&cut.flip!=='0'?1:0}},
 setSite({ground,autoRooms,stairRule}){if(stairRule!=null){need(STAIR_RULES[stairRule],`Ukjent regelprofil ${JSON.stringify(stairRule)}. Gyldige: ${Object.keys(STAIR_RULES).join(', ')}`);M.site.stairRule=stairRule}if(ground!=null){need(ground!==''&&typeof ground!=='boolean'&&isFinite(+ground),`ground må være et tall (mm i forhold til gulvet i 1. etasje, negativ under), fikk ${JSON.stringify(ground)}`);M.site.ground=+ground;
   // trapper med foten på terrenget (utvendig trapp) må fortsatt gå minst 300 mm opp
   for(const st of M.stairs)if(st.z0==='terreng'){try{stairOk(st)}catch(e){throw new Error(`Terrenget på ${fmt(+ground)} mm passer ikke med ${st.kind==='ute'?'den utvendige trappen':'trappen'} ${st.id}: ${e.message}`)}}}
  if(autoRooms!=null)M.site.autoRooms=!!flag(autoRooms,1)},
 addRoom({x,y,nr,name,func,lvl}){need(isPt({x,y}),'addRoom trenger x og y (et punkt inne i rommet, mm)');const lv=newLvl(lvl),g=need(regionAt({x:+x,y:+y},lv),'Punktet ligger ikke i et lukket område');need(!M.rooms.some(r=>roomRegion(r)===g),'Området har allerede et rom');
  const r={id:uid('q'),x:g.label.x,y:g.label.y,nr:String(nr??nextRoomNr(lv)),name:String(name??''),func:String(func??''),lvl:lv};M.rooms.push(r);return r.id},
 // Etasjer. z = gulvhøyde over 1. etasjes gulv. Ny etasje over den øverste kan få etasjeskiller og kopi av ytterveggene under.
 // below:1 legger etasjen under den nederste (kjeller, addLevelBelow). type: veggtypen de kopierte ytterveggene får (standard samme type, under: gm).
 addLevel({name,z,copyWalls=1,slab=1,thick,below,type}){if(type!=null&&type!=='')need(M.types[type],typeErr(type));else type=null;
  if(flag(below,0))return addLevelBelow({name,z,copyWalls,slab,thick,type});
  const top=M.levels[M.levels.length-1],wsU=M.walls.filter(w=>lvlOf(w)===top.id),th=numArg(thick,'thick',SLAB_DEF.thick);cmdNote='';
  copyWalls=flag(copyWalls,1);slab=flag(slab,1);need(th>0,'thick må være over 0 (mm)');if(z==='')z=undefined;if(z!=null)numArg(z,'z',0,'mm over gulvet i 1. etasje');
  // bare kjellere igjen (1. etasje er slettet): den nye etasjen blir 1. etasje med gulvet i nullpunktet
  const g0=top.z<-0.5;if(g0){need(z==null||Math.abs(+z)<0.5,'Alle etasjene ligger under nullpunktet (1. etasje er slettet), så den nye etasjen blir 1. etasje med gulvet på z 0. Utelat z.');z=0;need(top.z<-500,`Den nye etasjen må ligge minst 500 mm over ${top.name} (gulvet der er ${top.z} mm)`)}
  if(z!=null&&z!=='')need(isFinite(+z)&&+z>top.z+500,`Den nye etasjen må ligge minst 500 mm over ${top.name} (gulvet der er ${top.z} mm)`);
  // først rett over veggene i etasjen under, så til oppgitt høyde (da strekkes veggene som når opp til dekket)
  // navnet er det første ledige «n. etasje» (etter sletting kan «3. etasje» være i bruk når det finnes to etasjer)
  // kjellere telles ikke med (1. etasje og opp)
  let n=g0?1:M.levels.length-lvlIdx(LG())+1;while(M.levels.some(x=>x.name===n+'. etasje'))n++;
  const eave=top.z+(wsU.length?Math.max(...wsU.map(w=>w.height)):2400);
  const l={id:uid('L'),name:String(name||n+'. etasje'),z:r1(eave+th)};M.levels.push(l);
  const ext=wsU.filter(w=>T(w).ext),map={};
  // ett dekke per bygg (ytterveggene som lukker hvert bygg, uten vegger med fri ende), ellers ett dekke under alle ytterveggene
  // etasjeskilleren ligger innenfor ytterveggene (kant inner, 8. desember 2026, før under veggene)
  const nsl=[];if(+slab&&ext.length){const gs=buildingsOn(top.id);for(const g of gs.length?gs:[ext]){const s={id:uid('s'),kind:'bjelkelag',lvl:l.id,...clone(SLAB_DEF),thick:th,edge:'inner',walls:g.map(w=>w.id)};M.slabs.push(s);nsl.push(s)}}
  if(+copyWalls)for(const w of ext){const id=uid('v');map[w.id]=id;M.walls.push({id,a:{...w.a},b:{...w.b},type:type||w.type,height:w.height,base:0,lvl:l.id,...(w.clad&&(!type||type===w.type)?{clad:w.clad}:{})})}
  // et tak på etasjen under flyttes opp til den nye etasjen og følger de kopierte ytterveggene
  // innervegger taket var lagt på (for eksempel en innervegg fra et innvendig hjørne), kopieres ikke, så taket følger bare ytterveggene
  // ender på en mønelinje som er festet til veggmidtpunkter, festes til de kopierte veggene (ellers fast punkt)
  const moved=[];for(const r of M.roofs.filter(r=>lvlOf(r)===top.id)){if(r.ridge)try{roofFrame(r)}catch(e){}const ws=(r.walls||[]).filter(id=>W(id)&&T(W(id)).ext).map(id=>map[id]);if(ws.length<3||ws.some(x=>!x))continue;r.walls=ws;r.lvl=l.id;wingRemap(r,map);moved.push(r)}
  // piper som gikk opp gjennom taket, forlenges like mye som taket flyttes
  let piped=0;if(moved.length){const dz=l.z-top.z;for(const p of M.posts)if(p.kind==='pipe'&&lvlIdx(lvlOf(p))<=lvlIdx(top.id)&&lvlZ(p)+(+p.z1)>eave+1&&moved.some(r=>{try{return inPoly(p,roofOutline(roofFrame(r)))}catch(e){return false}})){p.z1=r1(+p.z1+dz);piped++}}
  if(moved.length)cmdNote=`Taket er flyttet opp til ${l.name}.`+(piped?` ${piped>1?'Pipene er':'Pipa er'} forlenget opp gjennom taket.`:'');else if(M.roofs.some(r=>lvlOf(r)===top.id))cmdNote=`Taket på ${top.name} ble stående. Flytt det eller slett det om det skal ligge over ${l.name}.`;
  // ytterveggene under går opp til overkant av etasjeskilleren (etter kopieringen, så veggene i den nye etasjen får samme høyde som før)
  // men ikke veggene under et tak som ble stående i etasjen under (taket skal ligge der det lå)
  {const done=new Set(),stay=new Set(M.roofs.filter(r=>lvlOf(r)===top.id).flatMap(r=>r.walls||[]));let held=0;for(const s of nsl){slabRaise(s,done,stay);held+=slabEdgeWalls(s).filter(w=>stay.has(w.id)).length}
   if(held)cmdNote+=` Ytterveggene under taket står også i ro, så de når ikke opp til overkant av etasjeskilleren.`}
  if(z!=null&&isFinite(+z)&&Math.abs(+z-l.z)>=1)(g0?setLevelUp:setLevelZ)(l,+z);
  if(g0)l.z=0;
  return l.id},
 updateLevel({id,name,z}){const l=need(M.levels.find(x=>x.id===id),'Fant ikke etasje '+id);if(name!=null)l.name=String(name);
  if(z!=null&&z!==''){need(isFinite(+z),'Ugyldig høyde: z må være et tall (mm over gulvet i 1. etasje)');const i=M.levels.indexOf(l);if(Math.abs(+z-l.z)<0.5)return;
   const gi=lvlIdx(LG());need(i!==gi||Math.abs(l.z)>0.5,'Gulvet i 1. etasje er nullpunktet for høydene og kan ikke flyttes. Endre de andre etasjene, eller kote for gulv på tegningsarket.');
   // en kjeller (under 1. etasje) flyttes med etasjene under seg, og må ligge under nullpunktet og minst 500 mm under etasjen over
   if(i<gi){need(+z<-0.5,'En kjeller ligger under gulvet i 1. etasje, så z må være under 0');need(+z<M.levels[i+1].z-500,'Etasjen må ligge minst 500 mm under etasjen over')}
   // 1. etasje er slettet og bare kjellere er igjen: den øverste kan flyttes ned, eller opp til 0 (da blir den 1. etasje igjen)
   else if(l.z<-0.5){need(+z<0.5,'Alle etasjene ligger under nullpunktet (1. etasje er slettet), så z kan være høyst 0. Med z 0 blir etasjen 1. etasje.');if(+z>-0.5)z=0}
   else{need(+z>-0.5,'Etasjene fra 1. etasje og opp ligger over nullpunktet. Bruk Ny etasje under (addLevel med below:1) for en kjeller.');need(!i||+z>M.levels[i-1].z+500,'Etasjen må ligge minst 500 mm over etasjen under')}
   setLevelZ(l,+z)}},
 deleteLevel({id}){need(M.levels.length>1,'Den siste etasjen kan ikke slettes');need(M.levels.some(l=>l.id===id),'Fant ikke etasje '+id);cmdNote='';
  for(const d of M.drawings)if(d.bg&&d.bg.lvl===id)d.bg=null;
  const i=M.levels.findIndex(l=>l.id===id),lb=M.levels[i-1],ws=M.walls.filter(w=>lvlOf(w)===id).map(w=>w.id);
  // dekker i andre etasjer som ligger på veggene som slettes, blir frihånd med samme omriss
  for(const s of M.slabs)if(lvlOf(s)!==id&&!isFree(s)&&s.walls.some(x=>ws.includes(x))){const o=slabOutline(s);if(o&&o.length>=3){s.paths=[o.map(q=>({x:r1(q.x),y:r1(q.y)}))];s.walls=[]}}
  // dekker innenfor ytterveggene i etasjen som slettes: ytterveggene under som gikk opp til overkant, går ned til underkant igjen (som før «Ny etasje»)
  if(lb){const done=new Set(),gone=new Set(M.slabs.filter(s=>lvlOf(s)===id));for(const s of gone)slabLower(s,done,gone)}
  // tak i etasjen flyttes ned når etasjen under har vegger på samme sted (og ikke har tak fra før)
  // piper som gikk opp gjennom taket, kortes inn like mye som taket flyttes ned
  // per tak: det flyttes ned når veggene under finnes og ikke har tak fra før (et uthus med eget tak i etasjen under hindrer ikke)
  // takene som lå i etasjen under før slettingen (et tak som nettopp er flyttet ned, hindrer ikke det neste)
  let down=0,piped=0,lost=0;if(lb){const at=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)<1,same=(w,v)=>at(w.a,v.a)&&at(w.b,v.b)||at(w.a,v.b)&&at(w.b,v.a),had=new Set(M.roofs.filter(q=>lvlOf(q)===lb.id).flatMap(q=>q.walls||[]));
   for(const r of M.roofs.filter(r=>lvlOf(r)===id)){const old=(r.walls||[]).map(W),m=old.map(w=>w&&M.walls.find(v=>lvlOf(v)===lb.id&&same(w,v)));
    if(m.length&&m.every(Boolean)&&!m.some(v=>had.has(v.id))){const e0=M.levels[i].z+Math.max(...old.map(w=>w.height)),e1=lb.z+Math.max(...m.map(v=>v.height)),dz=r1(e0-e1);
     let o=null;try{o=roofOutline(roofFrame(r))}catch(e){}
     const mp={};for(const w of M.walls)if(lvlOf(w)===id){const v=M.walls.find(v=>lvlOf(v)===lb.id&&same(w,v));if(v)mp[w.id]=v.id}wingRemap(r,mp);
     r.walls=m.map(v=>v.id);r.lvl=lb.id;down++;
     if(o&&dz>0)for(const p of M.posts)if(p.kind==='pipe'&&lvlIdx(lvlOf(p))<i&&lvlZ(p)+(+p.z1)>e0+1&&inPoly(p,o)){p.z1=r1(Math.max(+p.z1-dz,(+p.z0||0)+100));piped++}}}}
  // takene som slettes med etasjen, tas bort før veggene (ellers gir en fløy melding om bredden som er beholdt)
  lost=M.roofs.filter(r=>lvlOf(r)===id).length;M.roofs=M.roofs.filter(r=>lvlOf(r)!==id);
  // den nederste kjelleren slettes: fundamentet flyttes opp under etasjen over (følger veggene på samme sted der, ellers frihånd)
  const G0=LG();let fUp=0;if(i===0&&i<lvlIdx(G0))fUp=foundUp(M.levels[0],M.levels[1]);
  ws.forEach(delElement);
  for(const k of['posts','texts','rooms','furn','dims','slabs','roofs','roomSplits'])M[k]=M[k].filter(e=>lvlOf(e)!==id);
  // trapper som starter eller kommer opp i etasjen, og utsparingene i den, slettes med etasjen
  const st0=M.stairs.length;M.stairs=M.stairs.filter(st=>st.lvl!==id&&st.to!==id);const sids=new Set(M.stairs.map(st=>st.id)),pids=new Set(M.posts.map(p=>p.id));
  M.slabOpenings=M.slabOpenings.filter(o=>lvlOf(o)!==id&&(!o.stair||sids.has(o.stair))&&(!o.post||pids.has(o.post)));const stLost=st0-M.stairs.length;
  // påtegning og plassering på arket: planen for 1. etasje heter «plan», de andre «plan-<id>» (planKey). Slettes 1. etasje, blir den neste
  // etasjen over nullpunktet 1. etasje (LG), og planen dens får navnet «plan» (planKeys)
  const vp=M.sheet.vp||{},pk=planKey(id);M.annots=M.annots.filter(n=>n.view!==pk);delete vp[pk];
  M.levels=M.levels.filter(l=>l.id!==id);planKeys(G0);if(curLvl===id)curLvl=lb?lb.id:L0();
  if(fUp)cmdNote=`Fundamentet er flyttet opp under ${LVL(L0()).name}.`;
  if(down)cmdNote=`Taket er flyttet ned til ${lb.name}.`+(piped?` ${piped>1?'Pipene er':'Pipa er'} kortet inn like mye.`:'');
  if(lost)cmdNote+=(cmdNote?' ':'')+(lost>1?`${lost} tak ble slettet med etasjen.`:'Et tak ble slettet med etasjen.')+' Ctrl+Z henter tilbake.';
  if(stLost)cmdNote+=(cmdNote?' ':'')+(stLost>1?`${stLost} trapper ble slettet med etasjen.`:'En trapp ble slettet med etasjen.')+(lost?'':' Ctrl+Z henter tilbake.')},
 // Dekker: bjelkelag (tre) eller betongdekke. Under veggene i en bygning (edge inner: mellom ytterveggene, standard, outer: oppå veggene under) eller på frihånd.
 addSlab({kind='bjelkelag',wall,walls,pts,paths,lvl,...p}){need(SLAB_KINDS[kind],'Ukjent dekke '+kind+'. Kjente: '+Object.keys(SLAB_KINDS).join(', '));
  const s={id:uid('s'),kind,lvl:newLvl(lvl),walls:[],...clone(SLAB_DEF)};
  if(pts||paths)s.paths=checkPaths(paths||[pts],'ring','Dekket');
  else{const ws=walls?wallsIn(walls):wall?foundWallsFor(need(W(wall),'Fant ikke vegg '+wall),'ring'):pickBuilding(s.lvl,'Dekket er lagt under')||M.walls.filter(w=>T(w).ext&&lvlOf(w)===s.lvl);need(ws.length,'Fant ingen vegger å legge dekket under');s.walls=ws.map(w=>w.id)}
  CMD.updateSlab({id:null,_s:s,...p});M.slabs.push(s);
  // innenfor ytterveggene (standard i alle etasjer fra 8. desember 2026): ytterveggene i etasjen under som når opp i dekket, går opp til overkant
  if(slabRaise(s))cmdNote+=(cmdNote?' ':'')+'Ytterveggene i etasjen under går opp til overkant av dekket.';
  return s.id},
 updateSlab({id,_s,...p}){const s=_s||need(SL(id),'Fant ikke dekke '+id);
  // vegger og stolper i etasjen under som når opp til dekket og ligger under det (før endringen)
  // med kant inner også ytterveggene som går opp til overkant (wt). E0: ytterveggene langs kanten (før endringen).
  let u0=null,t0=null,in0=false,E0=null,wt=[],lb=null,ws=[],ps=[];if(!_s){const li=lvlIdx(lvlOf(s));lb=li>0?M.levels[li-1]:null;if(lb){t0=slabTop(s);u0=t0-(+s.thick);in0=slabInner(s);E0=new Set(slabEdgeWalls(s));
   wt=in0?[...E0].filter(w=>Math.abs(lb.z+w.height-t0)<=1):[];
   ws=M.walls.filter(w=>lvlOf(w)===lb.id&&!wt.includes(w)&&Math.abs(lb.z+w.height-u0)<=1&&wallUnder(w,s));ps=M.posts.filter(q=>lvlOf(q)===lb.id&&q.kind!=='pipe'&&q.z1!=null&&Math.abs(lb.z+(+q.z1)-u0)<=1&&underSlab(q,s))}}
  if(p.kind){need(SLAB_KINDS[p.kind],'Ukjent dekke '+p.kind+'. Kjente: '+Object.keys(SLAB_KINDS).join(', '));s.kind=p.kind}
  for(const k of['thick','jh','jb','cc','floor']){if(p[k]==null)continue;const v=+String(p[k]).replace(',','.');need(isFinite(v)&&v>0,'Ugyldig verdi for '+k);s[k]=v}
  if(p.top!=null){const v=+String(p.top).replace(',','.');need(isFinite(v),'Ugyldig overkant');s.top=v}
  if(p.edge!=null){need(['inner','outer'].includes(p.edge),'edge må være inner eller outer');s.edge=p.edge}
  if(p.dir!=null){const v=String(p.dir).trim();need(v===''||v==='auto'||isFinite(+v),`Retning (dir) må være auto eller grader mot klokka fra øst, fikk ${JSON.stringify(p.dir)}`);s.dir=v===''||v==='auto'?'auto':+v}
  if(p.paths||p.pts){const w0=!_s&&!isFree(s);s.paths=checkPaths(p.paths||[p.pts],'ring','Dekket');s.walls=[];if(w0&&lvlIdx(lvlOf(s))>0)s.under=1}else if(p.walls&&!_s){s.walls=wallsIn(p.walls).map(w=>w.id);need(s.walls.length,'walls kan ikke være tom');delete s.paths;delete s.under}
  // ny underkant: vegger og stolper i etasjen under som nådde opp til dekket, følger med, så det ikke blir glipe
  // kant byttet til inner: ytterveggene langs kanten går opp til overkant. Byttet til outer: de går ned til underkant, som innerveggene.
  if(u0!=null){const t1=slabTop(s),u1=t1-(+s.thick),in1=slabInner(s),du=r1(u1-u0);let up=0,down=0;
   const setTop=(w,z)=>{const h=r1(z-lb.z);if(Math.abs(h-w.height)<0.05)return false;need(h>(w.base||0)+100,'Veggene i etasjen under blir for lave');w.height=h;return true};
   for(const w of ws){if(in1&&!in0&&E0.has(w)){if(setTop(w,t1))up++}else setTop(w,u1)}
   for(const w of wt){if(in1)setTop(w,t1);else if(!slabHeld(w,new Set([s]))&&setTop(w,u1))down++}
   if(du)for(const q of ps)q.z1=r1(+q.z1+du);
   if(up)cmdNote=`${up>1?up+' yttervegger':'En yttervegg'} i etasjen under går nå opp til overkant av dekket.`;
   if(down)cmdNote=`${down>1?down+' yttervegger':'En yttervegg'} i etasjen under stopper nå under dekket.`}},
 // Hjørner og kanter på et dekke (grepene i dekkevisningen, 0296_grip.js). ring 0 = omrisset, i = hjørnet (indeksene i DNTTegn.slab(id).pts).
 // move: hjørne i til to. add: nytt hjørne på kanten i → i+1 (to, ellers midt på). edge: kanten i → i+1 flyttes d mm utover (negativ innover).
 // remove: hjørne i tas bort. Et dekke som følger veggene, blir frihånd.
 editShape({id,ring=0,op,i,to,d}){const f=need(findEl(id),'Fant ikke '+id),G=need(GRIP[f.k],`editShape virker på dekker (id s…), utsparinger (id u…) og egne møbler (id f…), ikke på ${KNAME[f.k]||f.k}`);
  need(SHAPE_OPS.includes(op),`op må være ${SHAPE_OPS.join(', ')}, fikk ${JSON.stringify(op)}`);
  const R=G.rings(f.e),r=+ring;need(R.length,G.none||G.name+' har ikke noe omriss å endre');need(Number.isInteger(r)&&R[r],`ring må være 0${R.length>1?' til '+(R.length-1):''}, fikk ${JSON.stringify(ring)}`);
  const{pts:P,closed}=R[r],n=P.length,k=+i,top=op==='edge'||op==='add'?(closed?n-1:n-2):n-1;
  need(i!==''&&i!=null&&Number.isInteger(k)&&k>=0&&k<=top,`i må være ${op==='edge'||op==='add'?'en kant':'et hjørne'} fra 0 til ${top}, fikk ${JSON.stringify(i)}`);
  const a={};if(op==='move'||(op==='add'&&to!=null)){need(isPt(to),`to må være et punkt {x, y} i mm, fikk ${JSON.stringify(to)}`);a.to={x:+to.x,y:+to.y}}
  if(op==='edge'){const v=+String(d??'').replace(',','.');need(d!=null&&d!==''&&isFinite(v),`d må være avstanden i mm (positiv utover, negativ innover), fikk ${JSON.stringify(d)}`);a.d=v}
  if(op==='remove')need(n-1>=G.min,`${G.name} må ha minst ${G.min} hjørner`);
  const{Q,err}=shapeResult(P,closed,op,k,a,G.min,G.name,gripEd(f));need(!err,err);
  if(Q.length===n&&Q.every((q,j)=>V.dist(q,P[j])<0.05))return;
  G.detach(f.e);G.write(f.e,r,Q)},
 // Utsparing i dekket (hull): rektangel (x, y = midten, w langs ang, d på tvers), frihånd (pts), eller rundt en pipe eller stolpe (post, clear mm klaring).
 // lvl = etasjen dekket hører til (gulvet i etasjen). En pipe får hullet i etasjen den går opp gjennom gulvet i (den som vises når pipa går gjennom den).
 addSlabOpening({shape,x,y,w,d,ang,pts,post,clear,purpose,slab,lvl}){const o={id:uid('u'),...clone(SOPEN_DEF)};
  if(post!=null&&post!==''){const p=need(POST(post),'Fant ikke pipe eller stolpe '+post);
   const lv=lvl!=null&&lvl!==''?newLvl(lvl):postHoleLvl(p,curLvl);need(lv,`${p.kind==='pipe'?'Pipa':'Stolpen'} går ikke opp gjennom gulvet i noen etasje over. Gjør den høyere, eller legg utsparingen med x, y, w og d.`);
   const had=postHole(p.id,lv);if(had){cmdNote=`${p.kind==='pipe'?'Pipa':'Stolpen'} har allerede en utsparing i ${LVL(lv).name} (${had.id}).`;return had.id}
   Object.assign(o,{post:p.id,lvl:lv,purpose:p.kind==='pipe'?'pipe':'annet'})}
  else{o.lvl=newLvl(lvl);if(pts!=null||shape==='poly'){o.shape='poly';o.pts=checkPaths([pts],'ring','Utsparingen')[0]}
   else{need(isPt({x,y}),'addSlabOpening trenger x og y (midten i mm), pts (frihånd) eller post (en pipe)');o.x=r1(+x);o.y=r1(+y)}}
  CMD.updateSlabOpening({id:null,_o:o,w,d,ang,clear,purpose,slab});M.slabOpenings.push(o);
  const S=openingSlabs(o);if(!S.slabs.length)cmdNote=(cmdNote?cmdNote+' ':'')+`Utsparingen treffer ikke noe dekke i ${LVL(o.lvl).name} ennå.`;
  return o.id},
 // free: 1 gjør en utsparing som følger en trapp eller pipe, fri (samme omriss). Mål på en koblet utsparing gjør den også fri.
 // Et mål (x, y, w, d, ang) på en frihåndsutsparing gjør den til et rektangel rundt omrisset først.
 updateSlabOpening({id,_o,x,y,w,d,ang,pts,clear,purpose,slab,free}){const o=_o||need(SOP(id),'Fant ikke utsparing '+id);
  const has=v=>v!=null&&v!=='',N=(v,k,u='mm')=>has(v)?numArg(typeof v==='string'?v.replace(',','.'):v,k,null,u):null;
  const v={x:N(x,'x'),y:N(y,'y'),w:N(w,'w'),d:N(d,'d'),ang:N(ang,'ang','grader'),clear:N(clear,'clear')},geo=['x','y','w','d','ang'].some(k=>v[k]!=null);
  if(!_o&&(flag(free,0)||(geo||pts!=null)&&(o.stair||o.post)))sopenDetach(o);
  if(pts!=null){o.shape='poly';o.pts=checkPaths([pts],'ring','Utsparingen')[0]}
  else if(geo&&o.shape==='poly'&&!_o){const r=openingRing(o);if(r)Object.assign(o,{shape:'rect'},polyRect(r));delete o.pts}
  for(const k of['x','y','w','d','ang'])if(v[k]!=null)o[k]=r1(v[k]);
  if(v.clear!=null){need(v.clear>=0&&v.clear<=1000,'Klaringen (clear) må være 0 til 1000 mm');o.clear=r1(v.clear)}
  if(has(purpose)){need(SOPEN_PURPOSE[purpose],`Ukjent formål ${JSON.stringify(purpose)}. Gyldige: ${Object.keys(SOPEN_PURPOSE).join(', ')}`);o.purpose=purpose}
  if(slab!=null){need(slab===''||SL(slab),'Fant ikke dekke '+slab);if(slab)need(lvlOf(SL(slab))===lvlOf(o),`Dekket ${slab} ligger i ${LVL(lvlOf(SL(slab))).name}, utsparingen i ${LVL(lvlOf(o)).name}. Velg et dekke i samme etasje, eller slab '' (alle dekkene i etasjen).`);o.slab=slab}
  if(o.shape==='rect'&&!o.post&&!o.stair)need(+o.w>=50&&+o.d>=50,'Utsparingen må være minst 50 × 50 mm')},
 // Trapp: x, y = midt på første opptrinn (foten), ang = retningen opp (grader mot klokka fra øst). lvl = etasjen den starter i, to = etasjen den kommer opp i
 // (standard: etasjen rett over). n og going er auto eller tall. Trappen lager hullet i dekket over (hole 1) og regnes ut på nytt når etasjene endres.
 // Typene: straight, L og U (repos), bratt og stige (til hems), ute (fra terrenget til en plattform, x, y = midt på plattformens kant mot veggen).
 addStair({kind='straight',x,y,ang=0,lvl,to,...p}){need(STAIR_KINDS[kind],`Ukjent trapp ${JSON.stringify(kind)}. Gyldige: ${Object.keys(STAIR_KINDS).join(', ')} (svingte trapper kommer senere)`);
  need(isPt({x,y}),kind==='ute'?'addStair trenger x og y (utvendig trapp: midt på plattformens kant mot veggen, mm)':'addStair trenger x og y (midt på første opptrinn, mm)');const lv=newLvl(lvl),KD=STAIR_KIND[kind];
  const st={id:uid('e'),...clone(STAIR_DEF),kind,w:KD.w,rt:KD.rt,z0:kind==='ute'?'terreng':0,x:r1(+x),y:r1(+y),ang:r1(numArg(ang,'ang',0,'grader')),lvl:lv,to:null};
  if(kind==='ute'){need(to==null||to===''||newLvl(to)===lv,'En utvendig trapp går fra terrenget opp til en plattform i samme etasje. Utelat to.');st.to=lv}
  else if(to!=null&&to!=='')st.to=newLvl(to);else{st.to=lvlAbove(lv);if(!st.to){need(p.z1!=null&&p.z1!=='','Det er ingen etasje over. Legg til en etasje først (addLevel), eller oppgi z1 (høyden trappen går opp til, mm over gulvet). En utvendig trapp til en plattform er kind ute.');st.to=lv}}
  // utvendig trapp med punktet inne i veggen (senterlinjen): plattformen legges inntil ytterflaten
  const fp=kind==='ute'&&stairWallFace(st,stairDir(st),lv);if(fp){st.x=r1(fp.x);st.y=r1(fp.y)}
  CMD.updateStair({id:null,_s:st,...p});M.stairs.push(st);stairSync(st);
  const g=stairGeom(st),av=stairAvvik(st);cmdNote=`Trappen har ${g.n} opptrinn à ${dec(g.R,1)} mm og inntrinn ${fmt(g.G)} mm.`+(fp?' Punktet lå inne i veggen, så plattformen står inntil ytterflaten.':'')+(av.length?' Avvik: '+av.map(c=>c.msg).join('. ')+'.':'');
  return st.id},
 // turn: 1 snur trappen (foten flyttes til toppen og retningen snus, samme fotavtrykk). flip: 1 speilvender en trapp med repos (side).
 // Ny type tar med standard bredde og opptrinn for typen når de ikke er endret, og ute setter to = lvl og foten på terrenget. Bytte til
 // eller fra ute setter z0, z1, land og lw tilbake (de betyr noe annet der).
 updateStair({id,_s,turn,flip,...p}){const st=_s||need(STAIR(id),'Fant ikke trapp '+id);
  const has=v=>v!=null&&v!=='',N=(v,k,u='mm')=>numArg(typeof v==='string'?v.replace(',','.'):v,k,null,u);
  if(p.kind!=null&&p.kind!==st.kind){need(STAIR_KINDS[p.kind],`Ukjent trapp ${JSON.stringify(p.kind)}. Gyldige: ${Object.keys(STAIR_KINDS).join(', ')}`);
   const o=STAIR_KIND[st.kind]||STAIR_KIND.straight,nk=STAIR_KIND[p.kind];if(!has(p.w)&&+st.w===o.w)st.w=nk.w;if(!has(p.rt)&&+st.rt===o.rt)st.rt=nk.rt;
   // z0, z1, land og lw betyr noe annet i en utvendig trapp (foten på terrenget, plattformen i forhold til eget gulv, plattformens mål),
   // så de settes tilbake når typen byttes til eller fra ute, med mindre de oppgis i samme kall
   const cross=(p.kind==='ute')!==(st.kind==='ute');
   if(cross){for(const k of['land','lw'])if(p[k]==null)st[k]='auto';if(!has(p.z1))st.z1=0;if(!has(p.z0))st.z0=p.kind==='ute'?'terreng':0}
   if(p.kind==='ute')st.to=st.lvl;else if(st.kind==='ute'&&!has(p.to))st.to=lvlAbove(st.lvl)||st.lvl;
   st.kind=p.kind}
  for(const k of['x','y','ang','w','rt','nose','waist','clear','z0','z1','gap'])if(has(p[k])){if(k==='z0'&&String(p[k]).trim()==='terreng')st.z0='terreng';else st[k]=r1(N(p[k],k,k==='ang'?'grader':'mm'))}
  for(const k of['n','going','n1','land','lw'])if(p[k]!=null){if(isAuto(p[k]))st[k]='auto';else st[k]=r1(N(p[k],k,k==='n'||k==='n1'?'stk':'mm'))}
  if(p.side!=null){need(STAIR_SIDE[p.side],`Ukjent side ${JSON.stringify(p.side)}. Gyldige: L (svinger til venstre) og R (til høyre)`);st.side=p.side}
  if(flag(flip,0)){need(stairTurns(st),'flip (speilvend) gjelder bare trapp med repos (kind L eller U)');st.side=st.side==='R'?'L':'R'}
  if(has(p.lvl)){st.lvl=newLvl(p.lvl);if(!has(p.to)&&!_s)st.to=lvlAbove(st.lvl)||st.lvl}if(has(p.to))st.to=newLvl(p.to);
  if(st.kind==='ute'){need(!has(p.to)||st.to===st.lvl,'En utvendig trapp går fra terrenget opp til en plattform i samme etasje (to må være lik lvl)');st.to=st.lvl}
  if(p.rail!=null){need(STAIR_RAIL[p.rail],`Ukjent håndløper ${JSON.stringify(p.rail)}. Gyldige: ${Object.keys(STAIR_RAIL).join(', ')}`);st.rail=p.rail}
  if(p.rule!=null){need(p.rule===''||STAIR_RULES[p.rule],`Ukjent regelprofil ${JSON.stringify(p.rule)}. Gyldige: ${Object.keys(STAIR_RULES).join(', ')}, eller '' (prosjektets)`);st.rule=p.rule}
  if(p.hole!=null)st.hole=flag(p.hole,1);if(p.label!=null)st.label=String(p.label);
  if(flag(turn,0)){const g=stairGeom(st);need(g.kind!=='ute','En utvendig trapp kan ikke snus, plattformen ligger alltid øverst. Drei den med Q (rotateSelection), eller flytt den.');
   const lf=g.F[g.F.length-1],e=lf.P(lf.L,0);st.x=r1(e.x);st.y=r1(e.y);
   if(g.F.length===1)st.ang=r1(((+st.ang||0)+180)%360);
   else{st.ang=r1(((Math.atan2(-lf.d.y,-lf.d.x)/D2R)%360+360)%360);st.side=st.side==='R'?'L':'R';
    // opptrinn før reposet: det andre løpet blir det første (auto igjen når det er det auto gir), og i L bytter reposets dybde og bredde plass
    const n1=g.n-g.n1;st.n1=n1===Math.min(Math.max(2,Math.round(g.n/2)),Math.max(2,g.n-2))?'auto':n1;
    if(g.kind==='L'){const ld=st.land,lb=st.lw;st.land=isAuto(lb)?'auto':lb;st.lw=isAuto(ld)?'auto':ld}}}
  stairOk(st);if(!_s)stairSync(st)},
 updateRoom({id,nr,name,func,...o}){const r=need(ROOM(id),'Fant ikke rom '+id);if('lab' in o)labArg(r,o.lab);if(nr!=null)r.nr=String(nr);if(name!=null)r.name=String(name);if(func!=null)r.func=String(func)},
 findRooms(){const a=M.site.autoRooms;M.site.autoRooms=true;syncRooms();M.site.autoRooms=a},
 // Romskille (9. desember 2026): en linje som deler et rom uten vegg (stue, spisestue og kjøkken). pts: minst 2 punkter, lukket når siste punkt er det første.
 // Linjen må nå fra vegg til vegg (eller til et annet romskille) for å dele. Ellers lages den likevel, med melding.
 addRoomSplit({pts,lvl}){const s={id:uid('k'),pts:splitPts(pts),lvl:newLvl(lvl)};M.roomSplits.push(s);splitNote(s);return s.id},
 updateRoomSplit({id,pts}){const s=need(M.roomSplits.find(x=>x.id===id),'Fant ikke romskille '+id);if(pts!=null){s.pts=splitPts(pts);splitNote(s)}}
};
/* ================= API-et (DNTTegn.run og DNTTegn.batch, MCP-serveren) ================= */
// Argumentene til hver kommando: CMD_ARGS = {kommando: 'a!,b!,type,…'}, ! = påkrevd. Den skrives ikke her, men i src/argumenter.json
// (med beskrivelse, type, standardverdi og gyldige verdier), og build.py setter den inn øverst i index.html. tools/lag_api.py lager api.md og
// MCP-skjemaet fra den samme fila. apiCheck avviser manglende argumenter og gir advarsel om ukjente. Gjelder bare API-et, ikke musa og panelene.
// punktene i et romskille: minst 2, like punkter etter hverandre tas bort, siste punkt innen 1 mm fra det første lukker linjen (minst 3 hjørner)
function splitPts(pts){need(Array.isArray(pts)&&pts.length>=2,'pts må være en liste med minst 2 punkter {x, y} i mm');need(pts.length<=500,'Romskillet har for mange punkter (høyst 500)');
 for(const p of pts)need(isPt(p),`Punktene skrives som {x, y} i mm, fikk ${JSON.stringify(p)}`);
 const P=pts.map(p=>rp({x:+p.x,y:+p.y})).filter((p,i,a)=>!i||V.dist(p,a[i-1])>=1);need(P.length>=2,'Romskillet har ingen lengde (punktene er like)');
 const n=P.length;if(n>2&&V.dist(P[0],P[n-1])<1){need(n>=4,'Et lukket romskille trenger minst 3 hjørner');P[n-1]={...P[0]}}
 let L=0;for(let i=1;i<P.length;i++)L+=V.dist(P[i-1],P[i]);need(L>=100,'Romskillet er for kort (under 100 mm)');return P}
function splitNote(s){if(!splitDivides(s))cmdNote=(cmdNote?cmdNote+' ':'')+'Romskillet deler ikke noe rom. Det må gå fra vegg til vegg, eller til et annet romskille.'}
const unknownCmd=c=>`Ukjent kommando: ${c}. Gyldige: ${Object.keys(CMD).join(', ')}`;
// Kontroll før kommandoen kjøres fra API-et: kommandoen finnes, args er et objekt, de påkrevde argumentene er med. Gir advarsler om ukjente argumenter.
function apiCheck(cmd,args){need(CMD[cmd],unknownCmd(cmd));need(args&&typeof args==='object'&&!Array.isArray(args),`Argumentene til ${cmd} må være et objekt {…}`);
 const spec=(CMD_ARGS[cmd]||'').split(',').filter(Boolean),keys=spec.map(k=>k.replace('!','')),bad=Object.keys(args).filter(k=>!keys.includes(k)),
  miss=spec.filter(k=>k.endsWith('!')).map(k=>k.slice(0,-1)).filter(k=>args[k]==null||args[k]==='');
 if(miss.length)throw new Error(`${cmd} mangler ${miss.join(' og ')}`+(bad.length?` (ukjent: ${bad.join(', ')})`:'')+`. Argumenter: ${keys.join(', ')}`);
 return bad.length?[`${bad.length>1?'Ukjente argumenter':'Ukjent argument'} i ${cmd} er ikke brukt: ${bad.join(', ')}. Gyldige: ${keys.join(', ')||'ingen'}`]:[]}
// Retningen rundt en lukket ring av yttervegger: 1 mot klokka (utsiden til høyre for a→b), -1 med klokka, 2 når veggene i ringen går hver sin vei,
// 0 når veggen ikke ligger i én enkel ring (T, flere ringer, åpen kjede).
function ringDir(w){const ws=connected(w).filter(x=>T(x).ext);if(ws.length<3||!ws.includes(w))return 0;const k=p=>Math.round(p.x)+','+Math.round(p.y),deg=new Map();
 for(const x of ws)for(const p of[x.a,x.b])deg.set(k(p),(deg.get(k(p))||0)+1);if(deg.size!==ws.length||[...deg.values()].some(n=>n!==2))return 0;
 const A=new Set(ws.map(x=>k(x.a)));if(A.size!==ws.length)return 2;let s=0;for(const x of ws)s+=x.a.x*x.b.y-x.b.x*x.a.y;return s>0?1:-1}
// Advarsler etter API-kommandoer: yttervegger tegnet med klokka (fast regel: mot klokka) og dører i slike vegger (dørene følger a→b, valgt av JLo)
function apiAfter(steps){const out=[],seen=new Set();
 for(const{cmd,res}of steps){
  if(cmd==='addWall'&&res&&W(res)&&T(W(res)).ext){const w=W(res),d=ringDir(w),key=connected(w).map(x=>x.id).sort().join();if((d===-1||d===2)&&!seen.has(key)){seen.add(key);
   out.push(d===-1?'Ytterveggene er tegnet med klokka (utsiden til venstre for a→b). Regelen er mot klokka. Kledning og vinduer rettes opp av programmet, men dører følger a→b, så hand og swing blir speilet.':'Ytterveggene i ringen går ikke samme vei rundt. Regelen er mot klokka (b på én vegg er a på den neste). Dører følger a→b på sin vegg.')}}
  // et nytt fundament (samme type), dekke (samme etasje) eller tak (ikke fløy) under eller over et bygg som alt har det: musa og U velger det som finnes,
  // API-et lager et nytt, så si fra
  if((cmd==='addFound'||cmd==='addSlab')&&res){const isF=cmd==='addFound',x=(isF?M.found:M.slabs).find(e=>e.id===res),w=x&&x.walls&&x.walls.length&&W(x.walls[0]);
   if(w&&!(isF&&x.kind==='stripe')){let d=[];try{const bw=foundWallsFor(w,'ring');d=(isF?M.found.filter(o=>o.kind===x.kind):M.slabs.filter(o=>lvlOf(o)===lvlOf(x))).filter(o=>o!==x&&foundCovers(o,bw,w))}catch(e){}
    if(d.length)out.push(`${isF?FOUND_KINDS[x.kind]:'Dekket'} ${res} ligger under et bygg som alt har ${isF?'samme type fundament':'et dekke i samme etasje'} (${d.map(o=>o.id).join(', ')}), så nå er det to. Slett det ene med delete hvis det ikke var meningen.`)}}
  if(cmd==='addRoof'&&res){const r=M.roofs.find(e=>e.id===res);if(r&&!r.ridge){const d=M.roofs.filter(o=>o!==r&&!o.ridge&&lvlOf(o)===lvlOf(r)&&(o.walls||[]).some(id=>r.walls.includes(id)));
   if(d.length)out.push(`Taket ${res} ligger på vegger som alt har tak (${d.map(o=>o.id).join(', ')}), så nå er det to. Slett det ene med delete hvis det ikke var meningen, eller endre det som fantes med updateRoof.`)}}
  if(cmd==='addOpening'&&res&&O(res)){const o=O(res),w=W(o.wall);if(o.kind==='door'&&!isGap(o)&&w&&T(w).ext&&ringDir(w)===-1)out.push(`Døra ${res} sitter i en yttervegg som er tegnet med klokka (utsiden til venstre for a→b). Da gir hand L hengsel til høyre sett utenfra, og swing 1 slår ut.`)}}
 return out}
// Frihåndsfundament: lister med punkter. Ringmur, såle og peler trenger minst 3 punkter (lukket), stripemur minst 2.
// name: hva figuren heter i meldingen (fundamentets type, eller «Dekket»)
function checkPaths(paths,kind,name){need(Array.isArray(paths)&&paths.length,'Mangler punkter (pts: [{x, y}, …] eller paths: [[{x, y}, …], …])');const min=kind==='stripe'?2:3,nm=name||FOUND_KINDS[kind];
 need(paths.every(Array.isArray),'paths er en liste av lister med punkter: [[{x, y}, …], …]. Bruk pts for én figur.');
 for(const p of paths)for(const q of p)need(isPt(q),`Punktene skrives som {x, y} i mm, fikk ${JSON.stringify(q)}`);
 const out=paths.map(p=>(p||[]).map(q=>({x:r1(+q.x),y:r1(+q.y)})).filter(q=>isFinite(q.x)&&isFinite(q.y)));need(out.every(p=>p.length>=min),`${nm} trenger minst ${min} punkter`);
 if(min===3)need(Math.abs(ringArea(out[0]))>=1e4,`${nm} har ikke noe areal`);return kind==='stripe'?out:[out[0]]}
// Ny gulvhøyde for en etasje: etasjene over følger med like mye, og veggene og stolpene i etasjen under som nådde opp til dekket, strekkes (eller kortes inn), så det ikke blir glipe.
// Bare det som ligger under et dekke i etasjen strekkes (har etasjen ingen dekker: det som når helt opp til gulvet).
// Piper fra etasjene under som går opp gjennom gulvet i etasjen, forlenges like mye (de går gjennom taket over).
// En kjeller (under 1. etasje) flyttes med etasjene under seg, og etasjen over står i ro: veggene og stolpene i kjelleren som når opp til
// etasjen over, strekkes. Det er det samme som å løfte etasjen over (med alt over den) og så flytte hele bygget ned igjen, så setLevelUp gjør jobben.
// Fundamentet med fast overkant (top) følger den nederste etasjen.
// Er 1. etasje slettet og bare kjellere igjen (alle under nullpunktet), flyttes den øverste som en kjeller (med etasjene under).
function setLevelZ(l,z){const i=M.levels.indexOf(l);if(i<0||i>=lvlIdx(LG())&&!(l.z<-0.5))return setLevelUp(l,z);const d=r1(l.z-z);if(!d)return;
 const ids=M.levels.slice(0,i+1).map(x=>x.id);foundShift(-d,ids);
 if(M.levels[i+1])setLevelUp(M.levels[i+1],M.levels[i+1].z+d);for(const x of M.levels)x.z=r1(x.z-d)}
// Fundamentet under kjelleren (etasjene ids som flyttes) følger med: fast overkant flyttes like mye (overkant tom følger veggene).
// Et fundament som ikke hører til kjelleren (stripemur under en levegg i 1. etasje, frihånd ved siden av bygget), står i ro, og et på frihånd
// med overkant tom (følger veggene i den nederste etasjen) får fast overkant der det står. Kalles før etasjene flyttes.
function foundShift(dz,ids){const P=lvlArea(ids);
 for(const f of M.found){const fixed=f.top!==''&&f.top!=null&&isFinite(+f.top);
  const mine=isFree(f)?freeIn(f,P):fwalls(f).some(w=>ids.includes(lvlOf(w)));
  if(mine){if(fixed)f.top=r1(+f.top+dz)}else if(!fixed&&isFree(f))f.top=r1(foundTop(f))}}
// Omrisset av byggene i etasjene ids (fotavtrykket av hvert bygg og hver yttervegg). null når etasjene ikke har yttervegger (da følger alt).
function lvlArea(ids){const ws=M.walls.filter(w=>ids.includes(lvlOf(w))&&T(w).ext&&wlen(w)>1);if(!ws.length)return null;const P=[];
 for(const lv of ids)for(const g of buildingsOn(lv)){try{const fp=footprint(g);if(fp&&fp.length>=3)P.push(fp)}catch(e){}}
 for(const w of ws)P.push(wallPoly(w));return P}
// Ligger et fundament på frihånd under omrisset P (et punkt inne, en kant som krysser, eller omrisset inne i ringen)?
function freeIn(f,P){if(!P)return true;
 for(const p of f.paths||[]){const segs=p.slice(1).map((q,k)=>[p[k],q]);if(f.kind!=='stripe'&&p.length>=3)segs.push([p[p.length-1],p[0]]);
  const pts=[...p,...segs.map(([a,b])=>V.mul(V.add(a,b),0.5))];
  for(const R of P){if(pts.some(q=>inPoly(q,R)))return true;
   if(segs.some(([a,b])=>R.some((q,k)=>segCross(a,b,q,R[(k+1)%R.length]))))return true;
   if(f.kind!=='stripe'&&p.length>=3&&R.some(q=>inPoly(q,p)))return true}}
 return false}
// Påtegning og plassering på arket når en annen etasje er blitt 1. etasje (g0 var 1. etasje før): «plan» følger etasjen den hørte til
function planKeys(g0){const g1=LG();if(g0===g1)return;const vp=M.sheet.vp||(M.sheet.vp={}),k0='plan-'+g0,k1='plan-'+g1,has=M.levels.some(l=>l.id===g0);
 for(const n of M.annots){if(n.view==='plan')n.view=k0;else if(n.view===k1)n.view='plan'}if(!has)M.annots=M.annots.filter(n=>n.view!==k0);
 const a=vp.plan,b=vp[k1];delete vp.plan;delete vp[k1];if(a&&has)vp[k0]=a;if(b)vp.plan=b}
// Fundamentet under den nederste etasjen fra flyttes til etasjen til (ny kjeller under, eller kjelleren slettes): et fundament på vegger følger
// veggene på samme sted i til (map: vegg i fra → vegg i til), ellers blir det frihånd med samme omriss. Fast overkant flyttes med høydeforskjellen.
// Gir antallet fundament som er flyttet. Bare fundamentet under bygget (omrisset av ytterveggene i fra) flyttes:
// på vegger når én av veggene er en yttervegg (ext, ikke en levegg), på frihånd når det ligger under omrisset (freeIn).
// Et fundament på frihånd utenfor med overkant tom (følger veggene i den nederste etasjen) får fast overkant der det står.
// ext: veggene i fra som hører til bygget (standard ytterveggene). Kalles før den nye etasjen legges inn (eller før kjelleren slettes).
function foundMove(fra,til,map,ext){const dz=r1(til.z-fra.z),P=lvlArea([fra.id]),E=ext||(id=>T(W(id)).ext);let n=0;
 for(const f of M.found){const fixed=f.top!==''&&f.top!=null&&isFinite(+f.top);
  if(isFree(f)){if(!freeIn(f,P)){if(!fixed)f.top=r1(foundTop(f));continue}if(fixed){f.top=r1(+f.top+dz);n++}continue}
  if(!f.walls.length||!f.walls.every(id=>W(id)&&lvlOf(W(id))===fra.id)||!f.walls.some(E))continue;n++;
  if(f.walls.every(id=>map[id])){f.walls=f.walls.map(id=>map[id]);if(f.top!==''&&f.top!=null&&isFinite(+f.top))f.top=r1(+f.top+dz)}
  else{const t=foundTop(f);foundDetach(f);f.top=r1(t+dz)}}
 return n}
// kjelleren lo slettes: veggene i etasjen over (hi) som står på samme sted som veggene i kjelleren
function foundUp(lo,hi){const at=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)<1,same=(w,v)=>at(w.a,v.a)&&at(w.b,v.b)||at(w.a,v.b)&&at(w.b,v.a),map={};
 for(const w of M.walls)if(lvlOf(w)===lo.id){const v=M.walls.find(v=>lvlOf(v)===hi.id&&same(w,v));if(v)map[w.id]=v.id}return foundMove(lo,hi,map,()=>true)}
// Ny etasje under den nederste (kjeller, 9. desember 2026, addLevel med below:1). Gulvet i 1. etasje er fortsatt nullpunktet, så kjelleren får z under 0.
// Ytterveggene i etasjen over kopieres (standard som grunnmur gm, type), etasjeskilleren legges i gulvet i etasjen over (innenfor ytterveggene, så
// ytterveggene i kjelleren går opp til overkant av den), og fundamentet flyttes ned under kjelleren. Et dekke som alt ligger i gulvet i etasjen
// over (et gulv på grunn i 1. etasje), blir etasjeskilleren. Standard høyde: 2400 mm fra kjellergulvet til underkant av etasjeskilleren.
function addLevelBelow({name,z,copyWalls,slab,thick,type}){const up=M.levels[0],th=numArg(thick,'thick',SLAB_DEF.thick);cmdNote='';
 copyWalls=flag(copyWalls,1);slab=flag(slab,1);need(th>0,'thick må være over 0 (mm)');if(z==='')z=undefined;if(z!=null)numArg(z,'z',0,'mm over gulvet i 1. etasje, negativ under');
 const wt=type||(M.types.gm?'gm':null),ext=M.walls.filter(w=>lvlOf(w)===up.id&&T(w).ext),old=M.slabs.filter(s=>lvlOf(s)===up.id);
 // underkant av gulvet i etasjen over: dekkene som finnes, eller etasjeskilleren som lages
 const und=old.length?Math.min(...old.map(s=>(+s.top||0)-(+s.thick||0))):+slab&&ext.length?-th:0;
 if(z==null)z=r1(up.z+und-2400);need(+z<up.z-500,`Den nye etasjen må ligge minst 500 mm under ${up.name} (gulvet der er ${up.z} mm)`);
 // navnet: Kjeller, så «2. kjeller» osv. Ligger den over nullpunktet (1. etasje er slettet), blir den 1. etasje.
 let nm=name;if(!nm){if(+z<-0.5){nm='Kjeller';for(let n=2;M.levels.some(x=>x.name===nm);n++)nm=n+'. kjeller'}else{nm='1. etasje';for(let n=1;M.levels.some(x=>x.name===nm);n++)nm='Etasje '+n}}
 // fundament på frihånd ved siden av bygget med overkant tom (følger den nederste etasjen) får fast overkant før kjelleren legges inn
 {const P=lvlArea([up.id]);for(const f of M.found)if(isFree(f)&&!(f.top!==''&&f.top!=null&&isFinite(+f.top))&&!freeIn(f,P))f.top=r1(foundTop(f))}
 const G0=LG(),l={id:uid('L'),name:String(nm),z:r1(+z)};M.levels.unshift(l);
 const map={},cp=[];if(+copyWalls)for(const w of ext){const id=uid('v'),t=wt||w.type;map[w.id]=id;const v={id,a:{...w.a},b:{...w.b},type:t,height:r1(up.z-l.z),base:0,lvl:l.id,...(w.clad&&t===w.type?{clad:w.clad}:{})};M.walls.push(v);cp.push(v)}
 // etasjeskilleren i gulvet i etasjen over: ett dekke per bygg i kjelleren (eller per bygg i etasjen over når veggene ikke kopieres),
 // ikke under et bygg som alt har et dekke der
 const src=cp.length?l.id:up.id,sw=cp.length?cp:ext;let made=0;
 if(+slab&&sw.length){const gs=buildingsOn(src);for(const g of gs.length?gs:[sw]){if(old.some(s=>{try{return foundCovers(s,g)}catch(e){return false}}))continue;
  M.slabs.push({id:uid('s'),kind:'bjelkelag',lvl:up.id,...clone(SLAB_DEF),thick:th,edge:'inner',walls:g.map(w=>w.id)});made++}}
 // kjellerveggene under et dekke stopper under det, og ytterveggene langs kanten av et dekke med kant inner går opp til overkant
 const sl=M.slabs.filter(s=>lvlOf(s)===up.id);
 for(const w of cp){const u=sl.filter(s=>{try{return wallUnder(w,s)}catch(e){return false}}).map(s=>up.z+(+s.top||0)-(+s.thick||0));if(u.length){const h=r1(Math.min(...u)-l.z);if(h>100)w.height=h}}
 {const done=new Set();for(const s of sl)slabRaise(s,done)}
 // en vegg over som går ned under gulvet (base under 0), står på kjellerveggen: kjellerveggen går opp til underkanten av den
 for(const w of ext){const v=W(map[w.id]);if(v&&(+w.base||0)<0){const h=r1(up.z+(+w.base)-l.z);if(h>(v.base||0)+100&&h<v.height)v.height=h}}
 const nf=foundMove(up,l,map);planKeys(G0);
 cmdNote=`${l.name} er lagt under ${up.name}`+(cp.length?` med ${cp.length} ${cp.length>1?'yttervegger':'yttervegg'} (${T(cp[0]).name})`:'')+(made?' og etasjeskiller i gulvet over':'')+'.'+(nf?` Fundamentet er flyttet ned under ${l.name}.`:'');
 return l.id}
function setLevelUp(l,z){const i=M.levels.indexOf(l),old=l.z,dz=r1(z-old);if(!dz)return;
 // Vegger og stolper i etasjen under som når opp til et dekke i etasjen (mellom underkant og overkant, også med overkant ulik 0) og står under det.
 // De som når opp til gulvet, følger etter floorCtx: når bygget de står i eller henger fast i, har noe av etasjen over seg, eller når de selv
 // står under noe i etasjen. Et uthus eller en terrassestolpe ved siden av står i ro. Er etasjen tom (ingen dekker, vegger eller tak), følger alle.
 // Piper fra etasjene under forlenges når de går opp gjennom etasjen (under et dekke, inne i veggene eller under et tak i etasjen eller over),
 // ikke en frittstående pipe eller en pipe i et annet bygg.
 const lb=M.levels[i-1];if(lb){const sl=M.slabs.filter(s=>lvlOf(s)===l.id),lwi=M.walls.filter(w=>lvlOf(w)===l.id),
   ros=M.roofs.filter(r=>lvlIdx(lvlOf(r))>=i).map(r=>{try{return roofOutline(roofFrame(r))}catch(e){return null}}).filter(Boolean),
   empty=!sl.length&&!lwi.length&&!ros.length;
  // regnes ut første gang noe når gulvet
  let K=null;const ctx=()=>K||(K=floorCtx(l,lb,sl,lwi,ros)),floorW=w=>empty||ctx().wall(w),floorP=p=>empty||ctx().post(p);
  // når opp til gulvet (og følger etter regelen over), eller til et dekke den står under (en hems høyere oppe tar ikke bort regelen for gulvet)
  const hits=(t,under,fl)=>t>=old-1&&t<=old+1&&fl()||sl.some(s=>{const top=old+(+s.top||0),bot=top-(+s.thick||0);return t>=bot-1&&t<=top+1&&under(s)});
  // en vegg i etasjen som går ned under gulvet (base under 0) og står rett på veggen under (en kjeller under et hus med base under 0), drar den med
  const carried=w=>{const t=lb.z+w.height;return lwi.some(v=>(+v.base||0)<-1&&Math.abs(old+(+v.base)-t)<=1&&segDist(V.mul(V.add(v.a,v.b),0.5),w.a,w.b).d<=(T(w).t||0)/2+20)};
  for(const w of M.walls)if(lvlOf(w)===lb.id&&(hits(lb.z+w.height,s=>wallUnder(w,s),()=>floorW(w))||carried(w))){need(w.height+dz>(w.base||0)+100,'Veggene i etasjen under blir for lave');w.height=r1(w.height+dz)}
  for(const p of M.posts)if(lvlOf(p)===lb.id&&p.kind!=='pipe'&&p.z1!=null&&hits(lb.z+(+p.z1),s=>underSlab(p,s),()=>floorP(p)))p.z1=r1(+p.z1+dz);
  const fps=buildingsOn(l.id).map(g=>{try{return footprint(g)}catch(e){return null}}).filter(Boolean),
   thru=p=>sl.some(s=>underSlab(p,s))||fps.some(o=>inPoly(p,o))||ros.some(o=>inPoly(p,o));
  for(const p of M.posts)if(p.kind==='pipe'&&lvlIdx(lvlOf(p))<i&&lvlZ(p)+(+p.z1)>old+1&&thru(p))p.z1=r1(+p.z1+dz)}
 for(let j=i;j<M.levels.length;j++)M.levels[j].z=r1(M.levels[j].z+dz)}
// Hva i etasjen under (lb) som følger med når det når gulvet i etasjen l (setLevelZ). sl, lwi og ros er dekkene og veggene i l og takene i l og over.
// Et bygg (buildingsOn) følger når det har noe av etasjen over seg: et dekke som overlapper (også en hems eller et dekke tvers over), vegger over,
// rundt eller rett over veggene, eller tak over de fleste veggene. Da følger også vegger som henger fast i det (skjermvegg, levegg), og innervegger
// og stolper inne i det. Innervegger og stolper hører til det innerste bygget de står i, så en bod inne i en hall følger bare når boden har noe over seg.
// Vegger som ikke lukker et bygg (glipe, carport), følger samlet når noe i etasjen er over dem eller inne i dem. Det som selv står under noe, følger.
// Byggene har nesten alltid fotavtrykk (footprint gir null bare når polygon-clipping kaster en feil). Et bygg i etasjen under (B) uten fotavtrykk, og en
// gruppe av vegger som ikke lukker et bygg (own, carries med fp null), har et punkt inne når det er omsluttet av veggene (enclosed), og arealet er boksen rundt veggene.
function floorCtx(l,lb,sl,lwi,ros){
 const mid=w=>V.mul(V.add(w.a,w.b),0.5),ht=w=>(T(w).t||0)/2,near=(p,ws,pad=0)=>ws.some(w=>segDist(p,w.a,w.b).d<=ht(w)+pad+20),
  pr=p=>(+p.round?(+p.w||0):Math.max(+p.w||0,+p.d||0))/2,outl=s=>{try{return slabOutline(s)}catch(e){return null}},
  fpOf=g=>{try{return footprint(g)}catch(e){return null}},
  box=g=>{const xs=g.flatMap(w=>[w.a.x,w.b.x]),ys=g.flatMap(w=>[w.a.y,w.b.y]);return(Math.max(...xs)-Math.min(...xs))*(Math.max(...ys)-Math.min(...ys))},
  // byggene i etasjen over (med fotavtrykk), og grupper av vegger der som ikke lukker et bygg
  L2=buildingsOn(l.id).map(g=>({g,fp:fpOf(g)})),c2=new Set(L2.flatMap(b=>b.g)),og=wallGroups(lwi.filter(w=>wlen(w)>1&&!c2.has(w))),
  inL2=p=>L2.some(b=>!!b.fp&&inPoly(p,b.fp))||og.some(g=>enclosed(p,g)),
  B=buildingsOn(lb.id).map(g=>{const fp=fpOf(g);return{g,fp,area:fp?ringArea(fp):box(g)}}),core=new Set(B.flatMap(b=>b.g)),
  inFp=(p,b)=>b.fp?inPoly(p,b.fp):enclosed(p,b.g),
  innermost=p=>{let r=null;for(const b of B)if(inFp(p,b)&&(!r||b.area<r.area))r=b;return r},
  hitsB=(o,b)=>!!o&&o.length>=3&&(b.fp?polysOverlap(o,b.fp):[...o,...insidePts(o)].some(q=>enclosed(q,b.g))||b.g.some(w=>inPoly(mid(w),o))||o.some((q,k)=>b.g.some(w=>segCross(q,o[(k+1)%o.length],w.a,w.b)))),
  carries=b=>sl.some(s=>hitsB(outl(s),b))||lwi.some(v=>inFp(mid(v),b)||near(mid(v),b.g))||b.g.some(w=>near(mid(w),lwi)||inL2(mid(w)))||
   L2.some(x=>x.fp&&hitsB(x.fp,b))||ros.some(o=>b.g.filter(w=>inPoly(mid(w),o)).length*2>b.g.length),
  CB=B.filter(carries),over=(p,pad=0)=>sl.some(s=>underSlab(p,s,pad))||ros.some(o=>inPoly(p,o))||near(p,lwi,pad)||inL2(p),
  // de andre veggene: innervegger hører til bygget de står i, resten (skjermvegg, levegg, vegger som ikke lukker) grupperes
  rest=M.walls.filter(w=>lvlOf(w)===lb.id&&wlen(w)>1&&!core.has(w)&&!innermost(mid(w))),
  gr=wallGroups([...CB.flatMap(b=>b.g),...rest]),
  own=gr.filter(g=>!g.some(w=>core.has(w))&&(carries({g,fp:null})||g.some(w=>over(mid(w),ht(w))))),
  att=new Set([...gr.filter(g=>g.some(w=>core.has(w))),...own].flat()),attW=[...att];
 return{
  wall:w=>{if(att.has(w))return true;if(core.has(w))return false;const b=innermost(mid(w));return b?CB.includes(b):over(mid(w),ht(w))},
  post:p=>{const b=innermost(p);if(b&&CB.includes(b)||CB.some(x=>near(p,x.g,pr(p)))||near(p,attW,pr(p)))return true;if(b)return false;
   return own.some(g=>enclosed(p,g))||over(p,pr(p))}}}
// Ligger et punkt under dekket? Inne i omrisset, eller så nær kanten (pad) at det bærer dekket. En vegg regnes fra midtpunktet, med halv tykkelse.
function nearPoly(p,o,pad=0){if(!o||o.length<3)return false;if(inPoly(p,o))return true;
 for(let k=0;k<o.length;k++)if(segDist(p,o[k],o[(k+1)%o.length]).d<=pad+20)return true;return false}
function underSlab(p,s,pad=0){return nearPoly(p,slabOutline(s),pad)}
// Krysser to streker hverandre (ikke bare berøring i en ende eller langs hverandre)? Gir andelene [t, u] langs dem, ellers null.
function segCross(a,b,c,d){const r=V.sub(b,a),s=V.sub(d,c),den=r.x*s.y-r.y*s.x;if(Math.abs(den)<1e-9*(V.dot(r,r)+V.dot(s,s)))return null;
 const q=V.sub(c,a),t=(q.x*s.y-q.y*s.x)/den,u=(q.x*r.y-q.y*r.x)/den;return t>1e-6&&t<1-1e-6&&u>1e-6&&u<1-1e-6?[t,u]:null}
// Er krysningen mellom to vegger et hjørne (laftehoder, svalgang, vegger forbi hjørnet)? Ja når den ene veggen ender høyst 600 mm etter krysningen
// (et hode), eller begge ender høyst 1500 mm etter den. Gir avstandene i mm langs veggene, ellers null. En levegg tvers gjennom midt på huset
// eller to bygg som overlapper mye, regnes ikke.
function cornerCross(v,w){const x=segCross(v.a,v.b,w.a,w.b);if(!x)return null;const L1=wlen(v),L2=wlen(w),t=x[0]*L1,u=x[1]*L2,a=Math.min(t,L1-t),b=Math.min(u,L2-u);
 return Math.min(a,b)<=600.5||Math.max(a,b)<=1500.5?[t,u]:null}
// Er punktet omsluttet av veggene (senterlinjene)? Streker ut fra punktet i seksten retninger treffer en vegg (én kan slippe ut gjennom en glipe).
// Brukes når fotavtrykket mangler, med veggene i ett bygg eller én gruppe om gangen.
function enclosed(p,ws){if(!ws||ws.length<2)return false;let miss=0;
 for(let k=0;k<16;k++){const a=k*Math.PI/8+0.1,r={x:Math.cos(a),y:Math.sin(a)};
  if(!ws.some(w=>{const s=V.sub(w.b,w.a),den=r.x*s.y-r.y*s.x;if(Math.abs(den)<1e-12)return false;const q=V.sub(w.a,p),t=(q.x*s.y-q.y*s.x)/den,u=(q.x*r.y-q.y*r.x)/den;return t>0&&u>=-1e-9&&u<=1+1e-9})&&++miss>1)return false}
 return true}
// Punkter like innenfor hver kant av omrisset (5 mm inn fra midten av kanten), også for et L eller U
function insidePts(o){const r=[];for(let k=0;k<o.length;k++){const a=o[k],b=o[(k+1)%o.length],L=V.dist(a,b);if(L<1)continue;
 const m=V.mul(V.add(a,b),0.5),n=V.mul(V.perp(V.sub(b,a)),5/L),p=V.add(m,n);r.push(inPoly(p,o)?p:V.sub(m,n))}return r}
// Overlapper to omriss (mer enn å berøre hverandre)? Kanter som krysser, eller et hjørne eller et punkt like innenfor en kant godt inne i det andre
// (like omriss overlapper, to omriss som bare ligger inntil hverandre gjør det ikke).
function polysOverlap(o,P){if(!o||!P||o.length<3||P.length<3)return false;
 for(let i=0;i<o.length;i++)for(let j=0;j<P.length;j++)if(segCross(o[i],o[(i+1)%o.length],P[j],P[(j+1)%P.length]))return true;
 const inside=(p,R)=>inPoly(p,R)&&R.every((q,k)=>segDist(p,q,R[(k+1)%R.length]).d>1);
 return[...o,...insidePts(o)].some(p=>inside(p,P))||[...P,...insidePts(P)].some(p=>inside(p,o))}
const wallUnder=(w,s)=>underSlab(V.mul(V.add(w.a,w.b),0.5),s,(T(w).t||0)/2);
// Dekke innenfor ytterveggene (kant inner, på vegger eller endret fra vegger til frihånd (under:1), i 2. etasje eller over): ytterveggene i etasjen under går opp til overkant av dekket,
// innerveggene stopper under det. Kant outer: dekket ligger oppå veggene under. Frihånd og 1. etasje: ingen vegger under.
const slabInner=s=>s.edge==='inner'&&(!isFree(s)||!!s.under)&&lvlIdx(lvlOf(s))>0;
// Veggens senterlinje delt i biter mot omrisset o (s = avstand fra a): kant (langs en kant av omrisset, innen pad og nesten parallell),
// naer (innen pad, på tvers), inne (inne i omrisset, lenger enn pad fra kanten) eller ute
function wallSpans(w,o,pad){const L=wlen(w),d=wdir(w),bs=[0,L];
 for(let k=0;k<o.length;k++){const q=o[k],e=V.sub(o[(k+1)%o.length],q),qa=V.sub(q,w.a),den=d.x*e.y-d.y*e.x;bs.push(V.dot(qa,d));
  if(Math.abs(den)>1e-9){const u=(qa.x*d.y-qa.y*d.x)/den;if(u>=-1e-9&&u<=1+1e-9)bs.push((qa.x*e.y-qa.y*e.x)/den)}}
 const S=[...new Set(bs.filter(x=>x>=0&&x<=L).map(x=>Math.round(x*100)/100))].sort((a,b)=>a-b),out=[];
 for(let i=0;i+1<S.length;i++){const a=S[i],b=S[i+1];if(b-a<0.5)continue;const m=V.add(w.a,V.mul(d,(a+b)/2));let dm=Infinity,par=false;
  for(let k=0;k<o.length;k++){const q=o[k],r=o[(k+1)%o.length],sd=segDist(m,q,r).d;if(sd<dm){dm=sd;const e=V.sub(r,q),le=Math.hypot(e.x,e.y);par=le>0&&Math.abs(d.x*e.y-d.y*e.x)/le<0.2}}
  const k=dm<=pad?(par?'kant':'naer'):inPoly(m,o)?'inne':'ute',l=out[out.length-1];if(l&&l.k===k&&Math.abs(l.b-a)<0.01)l.b=b;else out.push({a,b,k})}
 return out}
// Ytterveggene i etasjen under som står langs kanten av et dekke på vegger: midtpunktet innen halv veggtykkelse + 20 mm fra omrisset,
// eller en del av veggen langs kanten som er lengre enn veggtykkelsen + 40 mm (en vegg som bare delvis er yttervegg, mot en bod eller i et L)
function slabEdgeWalls(s){if(!s||(isFree(s)&&!s.under))return[];const li=lvlIdx(lvlOf(s));if(li<1)return[];const lb=M.levels[li-1];let o=null;try{o=slabOutline(s)}catch(e){}if(!o||o.length<3)return[];
 return M.walls.filter(w=>{if(lvlOf(w)!==lb.id||!T(w).ext||wlen(w)<=1)return false;const m=V.mul(V.add(w.a,w.b),0.5),pad=(T(w).t||0)/2+20;
  if(o.some((q,k)=>segDist(m,q,o[(k+1)%o.length]).d<=pad))return true;
  return wallSpans(w,o,pad).filter(x=>x.k==='kant').reduce((n,x)=>n+x.b-x.a,0)>2*pad})}
// Hakk i toppen av ytterveggene som går opp til overkant av et dekke med kant inner: den delen av veggen som ligger inne under dekket
// (ikke langs kanten), stopper under dekket, som en innervegg. Gir {veggid: [[s0, s1, z over 1. etasjes gulv], ...]}. Brukes av wallProfile (3D, ark) og IFC.
let NOTCH_CACHE={key:null,val:null};
function slabNotches(){if(!M.slabs.some(slabInner))return{};const key=JSON.stringify([M.slabs,M.walls,M.levels,M.types]);if(NOTCH_CACHE.key===key)return NOTCH_CACHE.val;
 const out={};for(const s of M.slabs){if(!slabInner(s))continue;let o=null;try{o=slabOutline(s)}catch(e){}if(!o||o.length<3)continue;
  const lb=M.levels[lvlIdx(lvlOf(s))-1],t1=slabTop(s),u=t1-(+s.thick);
  for(const w of slabEdgeWalls(s)){if(Math.abs(lb.z+w.height-t1)>1)continue;const pad=(T(w).t||0)/2+20;
   for(const x of wallSpans(w,o,pad))if(x.k==='inne'&&x.b-x.a>=1)(out[w.id]||(out[w.id]=[])).push([x.a,x.b,u])}}
 for(const k in out){const l=out[k].sort((p,q)=>p[0]-q[0]),m=[];for(const x of l){const p=m[m.length-1];if(p&&x[0]<=p[1]+0.5){p[1]=Math.max(p[1],x[1]);p[2]=Math.min(p[2],x[2])}else m.push([...x])}out[k]=m}
 NOTCH_CACHE={key,val:out};return out}
// Kant inner: ytterveggene langs kanten som når opp i dekket (mellom underkant og overkant), går opp til overkant. Gir antallet. done: vegger som er tatt.
function slabRaise(s,done=new Set(),skip){if(!slabInner(s))return 0;const lb=M.levels[lvlIdx(lvlOf(s))-1],t1=slabTop(s),u=t1-(+s.thick);let n=0;
 for(const w of slabEdgeWalls(s)){if(done.has(w)||skip&&skip.has(w.id))continue;const z=lb.z+w.height;if(z>=u-1&&z<t1-0.5){done.add(w);w.height=r1(t1-lb.z);n++}}return n}
// Holder et annet dekke med kant inner (ikke i gone) veggen oppe til overkant? Da står den når dette dekket slettes eller endres.
const slabHeld=(w,gone)=>M.slabs.some(x=>!gone.has(x)&&slabInner(x)&&lvlIdx(lvlOf(x))===lvlIdx(lvlOf(w))+1&&Math.abs(lvlZ(w)+w.height-slabTop(x))<=1&&slabEdgeWalls(x).includes(w));
// Motsatt (dekket slettes, alene eller med etasjen): ytterveggene langs kanten som går opp til overkant, går ned til underkant
// (ikke når et annet dekke med kant inner som blir liggende, holder veggen oppe)
function slabLower(s,done=new Set(),gone=new Set([s])){if(!slabInner(s))return 0;const lb=M.levels[lvlIdx(lvlOf(s))-1],t1=slabTop(s),u=t1-(+s.thick);let n=0;
 for(const w of slabEdgeWalls(s)){if(done.has(w))continue;if(Math.abs(lb.z+w.height-t1)<=1&&u-lb.z>(w.base||0)+100&&!slabHeld(w,gone)){done.add(w);w.height=r1(u-lb.z);n++}}return n}
function logCmd(cmd,args){LOG.push({cmd,args});const li=document.createElement('li'),js=JSON.stringify({cmd,args});li.textContent=js.length>2000?js.slice(0,2000)+' …':js;$('#log').append(li);if($('#log').children.length>400)$('#log').firstChild.remove();$('#log').scrollTop=1e9}
// cmdNote: en melding fra kommandoen, som vises når den er kjørt. lastNoop: kommandoen endret ingenting (da blir det ikke noe angresteg eller logglinje).
// apiWarn: advarsler fra siste kommando i API-et (ukjente argumenter, vegger med klokka), med i DNTTegn.note() og DNTTegn.last()
let cmdNote='',lastNoop=false,apiWarn=[];
const sameModel=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// cmdRun: én kommando, og romskillene følger veggene etterpå (splitFollow). Brukes av run, runBatch og DNTTegn.batch.
function cmdRun(cmd,args){const S=splitSnap(),r=CMD[cmd](args);splitFollow(S);return r}
// etter syncRooms: rom som er slått sammen i en etasje med romskiller, legges til meldingen
const addGone=()=>{const g=goneNote();if(g)cmdNote=cmdNote?cmdNote+' '+g:g};
function run(cmd,args={},opt={}){if(!CMD[cmd])throw new Error(unknownCmd(cmd));const snap=clone(M);cmdNote='';apiWarn=[];
 try{const r=cmdRun(cmd,args);syncRooms();addGone();lastNoop=sameModel(snap,M);if(!lastNoop){hist.push(snap);fut.length=0;logCmd(cmd,args)}if(!opt.keepLast)lastOp=null;changed();if(cmdNote)toast(cmdNote,5000);return r}catch(e){M=snap;toast(e.message);throw e}}
// txSplit: romskillene og veggene da transaksjonen startet (splitSnap), så romskillene følger veggene under drag og flytting (splitFollow)
let txSnap=null,txSplit=null;
const beginTx=()=>{txSnap=clone(M);txSplit=splitSnap()};
function endTx(cmd,args){if(!txSnap)return;apiWarn=[];splitFollow(txSplit);txSplit=null;syncRooms();lastNoop=sameModel(txSnap,M);if(!lastNoop){hist.push(txSnap);fut.length=0;logCmd(cmd,args)}txSnap=null;changed();const g=goneNote();if(g)toast(g,5000)}
function cancelTx(){if(txSnap){M=txSnap;txSnap=null}txSplit=null}
// Midt i en flytting (act) eller mens noe dras, avbryter angre bare den (som Esc), uten å angre steget før
// Det samme gjelder et mål eller en påtegning på arket med punkter klikket, og M i fundament- og dekkevisningen før basispunktet.
const dragging=()=>!!drag&&drag.type!=='pan'&&drag.type!=='band';
// mål på stolper og piper: bredde, dybde og diameter over 0, overkant over underkant
// bare målene formen bruker: pipe = diameter (eller side), rund stolpe = bredde som diameter, firkantet stolpe = bredde og dybde
function postOk(q){for(const k of q.kind==='pipe'?['dia']:+q.round?['w']:['w','d'])need(q[k]==null||+q[k]>0,'Målene på stolpen eller pipa må være over 0');need(q.z1==null||+q.z1>(+q.z0||0)+10,'Overkant må være over underkant')}
// tak på en vegg: ytterveggene i bygget den hører til (uten skjermvegger), ellers ytterveggene som henger sammen med den
function roofWallsFor(w){return foundWallsFor(w,'ring')}
// tilbake til angresteg nr. n uten å legge det angrede i gjør om (Esc i et felt etter piltaster)
function undoTo(n,f){if(txSnap||hist.length<=n)return false;M=hist[n];hist.length=n;if(f){fut.length=0;fut.push(...f)}lastOp=null;changed();return true}
function undo(){if(act){cancelAct();syncPal();return}
 // 2D: angre midt i det som tegnes tar bort siste punkt eller linje (som Backspace), så kjeden og angre-lista følges
 if(D2D&&isD2Tool(tool)&&!d2Back.busy){d2Back();return}if(rdraw){ridgeDrop();return}if(dragging()){if(txSnap)cancelTx();drag=null;typed='';lockDir=null;lockFrom=null;lockBy=null;changed(false);return}
 if(dimSt){dimSt=null;draw();return}if(foundMovePick){foundMovePick=false;syncPal();draw();return}
 if(sheetOn&&(ANN.pts.length||ANN.mv)){ANN.pts=[];ANN.vk=null;ANN.mv=null;overlay(null,'');paintSheets();renderProps();return}
 // en påtegning eller tegning som dras på arket, avbrytes (den flyttes ikke når musa slippes)
 if(sheetOn&&(annDrag||vDrag)){annDrag=null;vDrag=null;overlay(null,'');paintSheets();return}
 if(!hist.length)return;const b=M,f=clone(M);fut.push(f);M=hist.pop();if(LOADED.has(M))LOADED.add(f);lastOp=null;showUndoLvl(b,'angret');changed()}
// Gjør om midt i en veggkjede eller noe annet som tegnes, ville gitt en kjede som fortsetter fra feil sted: avslutt først
function redo(){if(act||txSnap||dragging()||(sheetOn&&(annDrag||vDrag))||!fut.length)return;if(chain||fdraw||dimSt||rdraw||stdraw||sodraw||(D2D&&isD2Tool(tool))||(sheetOn&&(ANN.pts.length||ANN.mv))){toast('Avslutt det du tegner først (Enter eller Esc), så gjør om');return}
 const b=M,h=clone(M);hist.push(h);M=fut.pop();if(LOADED.has(M))LOADED.add(h);lastOp=null;showUndoLvl(b,'gjort om');changed()}
// Angre og gjør om i en annen etasje enn den som vises: bytt til etasjen som ble endret, så du ser hva som skjedde
function lvlIn(m,e){if(!e)return m.levels[0].id;if(e.lvl)return e.lvl;const w=id=>m.walls.find(x=>x.id===id);if(e.wall)return lvlIn(m,w(e.wall));if(e.walls&&e.walls.length)return lvlIn(m,w(e.walls[0]));return m.levels[0].id}
// Kandidatene er etasjene til elementene som ble endret, i rekkefølge. Den første som finnes etter angre, vises.
// Finnes ikke etasjen som vises lenger (en ny etasje ble angret), vises den øverste av kandidatene eller den øverste etasjen.
function showUndoLvl(b,what){const a=M,has=id=>a.levels.some(l=>l.id===id),c=[];
 for(const k of['walls','openings','posts','texts','rooms','furn','dims','slabs','roofs','stairs','slabOpenings','roomSplits']){const A=new Map((a[k]||[]).map(e=>[e.id,JSON.stringify(e)])),B=new Map((b[k]||[]).map(e=>[e.id,JSON.stringify(e)]));
  for(const e of a[k]||[])if(B.get(e.id)!==A.get(e.id))c.push(lvlIn(a,e));
  for(const e of b[k]||[])if(!A.has(e.id))c.push(lvlIn(b,e))}
 // etasjer med ny høyde eller nytt navn (angre høyden på 2. etasje mens 2. etasje vises, blir stående der)
 for(const l of a.levels){const o=(b.levels||[]).find(x=>x.id===l.id);if(!o||o.z!==l.z||o.name!==l.name)c.push(l.id)}
 const name=id=>a.levels.find(l=>l.id===id).name;
 if(!has(curLvl)){const lv=c.find(has)||a.levels[a.levels.length-1].id;curLvl=lv;if(typeof mainView!=='undefined'&&mainView==='d2')return;SEL=[];toast(`Viser ${name(lv)}, etasjen du sto i finnes ikke lenger`);return}
 if(typeof mainView!=='undefined'&&(mainView==='found'||mainView==='d2'))return;
 // ble noe endret i etasjen som vises, blir den stående
 if(c.includes(curLvl))return;
 const lv=c.find(has);if(!lv||lv===curLvl)return;curLvl=lv;SEL=[];toast(`Viser ${name(lv)}, der endringen ble ${what}`)}
