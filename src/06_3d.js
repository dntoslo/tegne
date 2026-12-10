/* ================= 3D og fasader ================= */
let R=null,first3=true;
const VIEW={N:{v:[0,0,-1],t:'Fasade mot nord'},S:{v:[0,0,1],t:'Fasade mot sør'},E:{v:[1,0,0],t:'Fasade mot øst'},W:{v:[-1,0,0],t:'Fasade mot vest'}};
function init3D(){
 const c=$('#c3d'),renderer=new THREE.WebGLRenderer({canvas:c,antialias:true,alpha:true}),scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,1,0.05,800);
 scene.add(new THREE.HemisphereLight(0xffffff,0x8a8070,0.75));const sun=new THREE.DirectionalLight(0xffffff,0.65);sun.position.set(8,14,6);scene.add(sun);
 const grp=new THREE.Group();scene.add(grp);const ocam=new THREE.OrthographicCamera(-5,5,5,-5,0.1,800);
 R={renderer,scene,cam,ocam,mode:'3d',zoom:1,pan:{x:0,y:0},grp,orb:{th:-0.9,ph:1.0,r:16,t:new THREE.Vector3()},mats:{}};
 new ResizeObserver(()=>{const r=c.getBoundingClientRect();renderer.setPixelRatio(devicePixelRatio);renderer.setSize(r.width,r.height,false);cam.aspect=r.width/Math.max(1,r.height);cam.updateProjectionMatrix();render3()}).observe(c);
 let d3=null;c.addEventListener('contextmenu',e=>e.preventDefault());
 c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);d3={x:e.clientX,y:e.clientY,b:e.button,moved:false,shift:e.shiftKey}});
 c.addEventListener('pointermove',e=>{if(!d3)return;const dx=e.clientX-d3.x,dy=e.clientY-d3.y;if(Math.abs(dx)+Math.abs(dy)>2)d3.moved=true;d3.x=e.clientX;d3.y=e.clientY;
  if(R.mode!=='3d'){const wpp=(R.ocam.right-R.ocam.left)/Math.max(1,c.clientWidth);R.pan.x-=dx*wpp;R.pan.y+=dy*wpp;render3();return}
  const o=R.orb;if(d3.b===0){o.th-=dx*0.008;o.ph=Math.max(0.1,Math.min(1.55,o.ph-dy*0.008))}else{const k=o.r*0.0015,fw=new THREE.Vector3(Math.cos(o.th),0,Math.sin(o.th)),rt=new THREE.Vector3(-fw.z,0,fw.x);o.t.addScaledVector(rt,dx*k);o.t.y+=dy*k}render3()});
 c.addEventListener('pointerup',e=>{if(d3&&!d3.moved&&d3.b===0)pick3(e,d3.shift);d3=null});
 c.addEventListener('wheel',e=>{e.preventDefault();if(R.mode!=='3d'){R.zoom=Math.max(0.3,Math.min(30,R.zoom*Math.exp(-e.deltaY*0.0015)));render3();return}R.orb.r=Math.max(1,Math.min(300,R.orb.r*Math.exp(e.deltaY*0.0012)));render3()},{passive:false});warm3D()}
function setView(m){if(!R)return;R.mode=m;R.zoom=1;R.pan={x:0,y:0};document.querySelectorAll('#views button').forEach(b=>b.classList.toggle('on',b.dataset.v===m));$('#vlab').textContent=VIEW[m]?.t||'';$('#v3 .tip').hidden=m!=='3d';render3()}
document.querySelectorAll('#views button').forEach(b=>b.onclick=()=>setView(b.dataset.v));
// Panelet flyter til høyre og kan skjules, 3D kan skjules eller forstørres over planen (avtalt med JLo 8. desember 2026). Lagres i localStorage dnttegn.vis.
// PANEL_R = bredden panelet dekker av planen fra høyre (0 når det er skjult eller ligger under planen på smal skjerm). fit() og arket bruker den.
let PANEL_R=0;
const UI3=(()=>{const d={v3:'small',panel:1};try{const o=JSON.parse(localStorage.getItem('dnttegn.vis')||'{}');return{v3:['small','hidden','big'].includes(o.v3)?o.v3:'small',panel:o.panel===0?0:1}}catch(e){return d}})();
// På tegningsarket og i 2D-tegningen vises ikke 3D (JLo 10. desember 2026). Valget i UI3 (skjult, lite, stort) beholdes til du går tilbake.
function layoutUI(save=true){const v3=$('#v3'),main=$('main'),aside=$('aside'),no3=sheetOn||mainView==='d2',big=UI3.v3==='big'&&!no3,hid=UI3.v3==='hidden';
 document.body.classList.toggle('noPanel',!UI3.panel);v3.classList.toggle('hid',hid);v3.classList.toggle('no3',no3);
 if(big){if(v3.parentNode!==main)main.appendChild(v3)}else if(v3.parentNode!==aside)aside.prepend(v3);
 const bh=$('#b3Hide'),bb=$('#b3Big');bh.title=hid?'Vis 3D og fasader':'Skjul 3D og fasader';bh.querySelector('path').setAttribute('d',hid?'M8 5l6 6-6 6':'M5 8l6 6 6-6');
 bb.title=big?'Gjør 3D mindre igjen (tilbake i panelet)':'Forstørr 3D over planen';bb.querySelector('path').setAttribute('d',big?'M19 9h-6V3M3 13h6v6M13 9l7-7M9 13l-7 7':'M13 3h6v6M9 19H3v-6M19 3l-7 7M3 19l7-7');bb.classList.toggle('on',big);
 PANEL_R=UI3.panel&&!matchMedia('(max-width:900px)').matches?aside.offsetWidth+8:0;main.style.setProperty('--pr',PANEL_R+'px');
 if(save)try{localStorage.setItem('dnttegn.vis',JSON.stringify(UI3))}catch(e){}
 if(R)render3()}
function setUI3(k,v){UI3[k]=v;layoutUI();if(sheetOn){if($('#sheetWrap').classList.contains('zoomed'))sheetNorm();else sizeSheets()}draw()}
$('#b3Hide').onclick=e=>{setUI3('v3',UI3.v3==='hidden'?'small':'hidden');e.currentTarget.blur()};
$('#b3Big').onclick=e=>{setUI3('v3',UI3.v3==='big'?'small':'big');e.currentTarget.blur()};
$('#bPanelHide').onclick=()=>{setUI3('panel',0);$('#bPanelShow').focus()};
$('#bPanelShow').onclick=e=>{setUI3('panel',1);e.currentTarget.blur()};
matchMedia('(max-width:900px)').addEventListener('change',()=>layoutUI(false));
layoutUI(false);
function pick3(e,shiftKey){const c=$('#c3d'),r=c.getBoundingClientRect(),m=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),rc=new THREE.Raycaster();
 rc.setFromCamera(m,R.mode==='3d'?R.cam:R.ocam);const hit=rc.intersectObjects(R.grp.children,false).find(h=>h.object.isMesh&&h.object.userData.id);const id=hit?hit.object.userData.id:null;
 if(shiftKey&&id)SEL=selHas(id)?SEL.filter(x=>x!==id):[...SEL,id];else SEL=id?[id]:[];if(tool!=='select')setTool('select');changed(false)}
function mat(col,opts={}){const k=col+JSON.stringify(opts);return R.mats[k]||(R.mats[k]=new THREE.MeshLambertMaterial({color:col,...opts}))}
const edgeMat=()=>R.edgeMat||(R.edgeMat=new THREE.LineBasicMaterial({color:0x1d1f22}));
const dashMat=()=>R.dashMat||(R.dashMat=new THREE.LineDashedMaterial({color:0x1d1f22,dashSize:0.06,gapSize:0.04}));
const M3=(p,z)=>new THREE.Vector3(p.x/1000,z/1000,-p.y/1000);
function addMesh(geo,m,id,edges=true){const g=new THREE.Mesh(geo,m);g.userData.id=id;if(edges){const ed=new THREE.LineSegments(new THREE.EdgesGeometry(geo,20),edgeMat());ed.userData.edge=true;ed.visible=R.mode!=='3d';g.add(ed)}R.grp.add(g);return g}
function placeBasis(mesh,X,Y,Z,pos){mesh.matrixAutoUpdate=false;mesh.matrix.makeBasis(X,Y,Z);mesh.matrix.setPosition(pos);return mesh}
// Boks langs en vegg: s langs veggen, z opp, n på tvers fra senterlinjen
function wallBox(w,s0,s1,z0,z1,n0,n1,m,id){if(s1-s0<0.5||z1-z0<0.5||Math.abs(n1-n0)<0.5)return;const d=wdir(w),n=V.perp(d),c=V.add(V.add(w.a,V.mul(d,(s0+s1)/2)),V.mul(n,(n0+n1)/2));
 const g=addMesh(new THREE.BoxGeometry((s1-s0)/1000,(z1-z0)/1000,Math.abs(n1-n0)/1000),m,id);g.position.copy(M3(c,(z0+z1)/2));g.rotation.y=Math.atan2(d.y,d.x);return g}
function symLines(w,segs,nOff,id){if(!segs.length)return;const d=wdir(w),n=V.perp(d),pts=[];
 for(const[s0,z0,s1,z1]of segs)pts.push(M3(V.add(V.add(w.a,V.mul(d,s0)),V.mul(n,nOff)),z0),M3(V.add(V.add(w.a,V.mul(d,s1)),V.mul(n,nOff)),z1));
 const l=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),dashMat());l.computeLineDistances();l.userData.edge=true;l.userData.sym=id;l.visible=R.mode!=='3d';R.grp.add(l)}
// Øvre kant på en vegg som bærer et tak: følger takets underside (gavltrekant, pulttak)
// Under en fløy (exact, sprang i veggtoppen, 8. desember 2026): hvert tak gjelder bare der veggen ligger under rammen til taket (cv, intervall langs
// veggen). Der følger toppen den høyeste undersiden, også når den er lavere enn veggen. Utenfor rammen, men under utstikket (cx: raftutstikk og
// gavlutstikk, laftehoder og vegger forbi hjørnet), følger toppen den laveste undersiden der (zx, undersiden fortsetter ned i utstikket).
// Utenfor alle takene er toppen veggens egen høyde.
// Der et tak slutter, blir det et loddrett sprang: z(s, side) gir verdien rett til venstre (side -1) eller høyre (+1) for s.
// Uten fløy på veggen er alt som før: toppen er aldri lavere enn veggen, og hvert tak gjelder langs hele veggen.
function wallCover(w,d,F){const L=wlen(w),t=T(w).t+RIDGE_TOL+1,iv=x=>{let lo=-1e9,hi=1e9;
  for(const[ax,len,ga,gb]of[[F.u,F.L,x?F.g1:0,x?F.g2:0],[F.v,F.W,x?F.eo:0,x?F.eo:0]]){const c0=V.dot(V.sub(w.a,F.o),ax),dc=V.dot(d,ax),tol=Math.abs(dc)<0.5?t:1;
   if(Math.abs(dc)<1e-9){if(c0<-ga-tol||c0>len+gb+tol)return null;continue}
   const a=(-ga-tol-c0)/dc,b=(len+gb+tol-c0)/dc;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))}
  return hi>lo+0.5&&hi>-L&&lo<2*L?[lo,hi]:null};
 const cv=iv(0),cx=iv(1);return cx?{cv,cx}:null}
function wallTop(w){const d=wdir(w),tops=[],rs=M.roofs.filter(r=>(r.walls||[]).includes(w.id)),wing=rs.some(cutRoof),exact=rs.some(r=>r.ridge);for(const r of rs){const F=roofFrame(r),tn=Math.tan((r.kind==='flat'?0:r.pitch)*D2R),v0=V.dot(V.sub(w.a,F.o),F.v),dv=V.dot(d,F.v);
  const cov=exact?wallCover(w,d,F):null;if(exact&&!cov)continue;const n0=tops.length,u0=V.dot(V.sub(w.a,F.o),F.u),du=V.dot(d,F.u);
  // under en fløy: utstikket (zx, undersiden uten avgrensning til rammen, også valmplanene) og om veggen står under en gavltrekant i IFC (gab)
  const deco=gab=>{if(!exact)return;const zx=s=>{const v=v0+dv*s,u=u0+du*s;let z=r.kind==='gable'?F.H+tn*Math.min(v,F.W-v):r.kind==='shed'?F.H+tn*v:F.H;
    if(r.kind==='gable'){if(F.va)z=Math.min(z,F.H+tn*u);if(F.vb)z=Math.min(z,F.H+tn*(F.L-u))}return z};
   const out=s=>s>=cov.cx[0]&&s<=cov.cx[1]&&!(cov.cv&&s>cov.cv[0]&&s<cov.cv[1]),xb=[];
   for(const[p,q]of[[u0-v0,dv-du],[F.L-u0-v0,dv+du],[F.W-v0-u0,du+dv],[F.W-v0-F.L+u0,dv-du],[-u0,du],[F.L-u0,du],[-v0,dv],[F.W/2-v0,dv],[F.W-v0,dv]])if(Math.abs(q)>1e-9&&out(p/q))xb.push(p/q);
   for(let i=n0;i<tops.length;i++){const e=tops[i];e.cv=cov.cv;e.cx=cov.cx;e.zx=zx;e.gab=gab;e.brk=[...e.brk,...(cov.cv||[]),...cov.cx,...xb]}};
  // endeveggen under en valm er en raftvegg: overkanten i samme høyde som veggene langs raftet, uten gavltrekant
  if((F.va||F.vb)&&Math.abs(du)<0.2){const uc=V.dot(V.sub(V.mul(V.add(w.a,w.b),.5),F.o),F.u),tt=T(w).t+RIDGE_TOL,atA=F.va&&uc>=-tt&&uc<=tt,atB=F.vb&&uc>=F.L-tt&&uc<=F.L+tt;
   if(atA||atB){const z0=F.H+tn*Math.max(0,atA?uc:F.L-uc);tops.push({z:()=>z0,brk:[]});deco(false);if(!wing)break;continue}}
  const zv=v=>{v=Math.max(0,Math.min(F.W,v));return r.kind==='gable'?F.H+tn*Math.min(v,F.W-v):r.kind==='shed'?F.H+tn*v:F.H};
  let brk=Math.abs(dv)>1e-6?[0,F.W/2,F.W].map(vv=>(vv-v0)/dv):[];
  // valm: undersiden av valmplanene kapper gavlen (et kort tak med valm i den andre enden, eller en endevegg som er dreid litt)
  // (ikke veggene langs raftet: der ligger valmplanet over sideplanet)
  if(r.kind==='gable'&&(F.va||F.vb)&&Math.abs(du)<0.9){const uk=Math.abs(du)>1e-9?[0,F.L/2,F.L].map(uu=>(uu-u0)/du):[];
   const cap=s=>{const uu=u0+du*s;return Math.min(F.va?F.H+tn*Math.max(0,uu):Infinity,F.vb?F.H+tn*Math.max(0,F.L-uu):Infinity)},g=s=>zv(v0+dv*s);
   const bs=[...new Set([-5000,wlen(w)+5000,...brk,...uk])].sort((a,b)=>a-b),x=[];
   for(let i=0;i+1<bs.length;i++){const fa=g(bs[i])-cap(bs[i]),fb=g(bs[i+1])-cap(bs[i+1]);if(fa*fb<0)x.push(bs[i]+(bs[i+1]-bs[i])*fa/(fa-fb))}
   brk=[...brk,...uk,...x];tops.push({z:s=>Math.min(g(s),cap(s)),brk})}
  else tops.push({z:s=>zv(v0+dv*s),brk});
  // gavlvegg (på tvers av mønet, i en ende med gavltrekant): i IFC er gavltrekanten en egen del fra raftehøyden
  if(exact){const uc=V.dot(V.sub(V.mul(V.add(w.a,w.b),.5),F.o),F.u),tt=T(w).t+RIDGE_TOL,ge=r.kind==='flat'?[false,false]:gableEnds(r,F);
   deco(Math.abs(du)<0.2&&(ge[0]&&Math.abs(uc)<=tt||ge[1]&&Math.abs(uc-F.L)<=tt))}
  // uten fløyer på veggen gjelder det første taket som før. Med fløyer: den høyeste undersiden blant takene som har veggen.
  if(!wing)break}
 if(exact){if(!tops.length)return null;const H=lvlZ(w)+w.height,q=(s,sd)=>s+sd*1e-6,onC=(t,s,sd)=>{const x=q(s,sd);return t.cv&&x>=t.cv[0]&&x<=t.cv[1]},onX=(t,s,sd)=>{const x=q(s,sd);return x>=t.cx[0]&&x<=t.cx[1]};
  // under rammen til et tak: den høyeste undersiden. Bare under utstikk: den laveste. act gir taket som bestemmer toppen (null = veggens egen høyde)
  const act=(s,sd=0)=>{let m=-Infinity,e=null;for(const t of tops)if(onC(t,s,sd)){const z=t.z(s);if(z>m){m=z;e=t}}if(e)return{e,z:m,x:false};
   m=Infinity;for(const t of tops)if(onX(t,s,sd)){const z=t.zx(s);if(z<m){m=z;e=t}}return e?{e,z:m,x:true}:null};
  const z=(s,sd=0)=>{const a=act(s,sd);return a?a.z:H},L=wlen(w);
  const bs=[...new Set([-5000,L+5000,...tops.flatMap(t=>t.brk)])].sort((a,b)=>a-b),brk=[...bs];
  for(let i=0;i+1<bs.length;i++){const sm=(bs[i]+bs[i+1])/2;for(let a=0;a<tops.length;a++)for(let b=a+1;b<tops.length;b++){
   for(const[on,k]of[[onC,'z'],[onX,'zx']]){if(!on(tops[a],sm,0)||!on(tops[b],sm,0))continue;
    const f=s=>tops[a][k](s)-tops[b][k](s),fa=f(bs[i]),fb=f(bs[i+1]);if(fa*fb<0)brk.push(bs[i]+(bs[i+1]-bs[i])*fa/(fa-fb))}}}
  // IFC (wallLows): flat topp på den laveste siden der toppen er under utstikket eller under en gavltrekant, ellers den høyeste
  return{z,brk,exact:true,low:s=>{const a=act(s);return!!(a&&(a.x||a.e.gab))}}}
 if(tops.length<2)return tops[0]||null;
 const z=s=>Math.max(...tops.map(t=>t.z(s))),L=wlen(w),bs=[...new Set([-5000,L+5000,...tops.flatMap(t=>t.brk)])].sort((a,b)=>a-b),brk=[...bs];
 // der to tak krysser hverandre langs veggen, er det et knekkpunkt til
 for(let i=0;i+1<bs.length;i++)for(let a=0;a<tops.length;a++)for(let b=a+1;b<tops.length;b++){const f=s=>tops[a].z(s)-tops[b].z(s),fa=f(bs[i]),fb=f(bs[i+1]);if(fa*fb<0)brk.push(bs[i]+(bs[i+1]-bs[i])*fa/(fa-fb))}
 return{z,brk}}
// Biter av veggen der toppen under en fløy er lavere enn veggens høyde (sprang ned): [[s0, s1, z over 1. etasjes gulv], ...].
// IFC lager veggen som biter med flat topp, som hakkene under dekker: den høyeste z i biten, men den laveste der biten ligger under
// utstikket eller under en gavltrekant (som er en egen del i IFC fra raftehøyden), så veggen ikke stikker opp gjennom taket.
function wallLows(w){const top=wallTop(w);if(!top||!top.exact)return[];const H=lvlZ(w)+w.height,xs=[...new Set(top.brk)].sort((a,b)=>a-b),out=[];
 for(let i=0;i+1<xs.length;i++){const a=xs[i],b=xs[i+1];if(b-a<0.5)continue;const za=top.z(a,1),zb=top.z(b,-1),z=top.low((a+b)/2)?Math.min(za,zb):Math.max(za,zb);if(z<H-0.5){const p=out[out.length-1];if(p&&Math.abs(p[1]-a)<1e-6&&Math.abs(p[2]-z)<0.5)p[1]=b;else out.push([a,b,z])}}
 return out}
// Veggens profil sett fra +n-siden: omriss (s,z) med hakk for dører, hull for vinduer, gavl fra taket.
// rmF/rmB gir gjæret s-verdi i endene på forsiden (+n) og baksiden (-n). Brukes av 3D og tegningsarkene.
// Høyder i 3D og på tegningsarket er over gulvet i 1. etasje: etasjens høyde legges til
function wallProfile(w){const lz=lvlZ(w),B=lz+(w.base||0),H=lz+w.height,ops=M.openings.filter(o=>o.wall===w.id),t=T(w).t,d=wdir(w),P=wallPoly(w),sv=p=>V.dot(V.sub(p,w.a),d);
 const spa=sv(P[0]),sma=sv(P[3]),spb=sv(P[1]),smb=sv(P[2]),s0=Math.min(spa,sma),s1=Math.max(spb,smb);if(s1-s0<1)return null;
 // hakk der en yttervegg som går opp til overkant av et dekke, ligger inne under dekket (slabNotches i 02): der stopper den under dekket
 const nt=(slabNotches()[w.id]||[]).map(([a,b,z])=>[a<=0.5?s0:Math.max(s0,a),b>=wlen(w)-0.5?s1:Math.min(s1,b),z]).filter(([a,b,z])=>b-a>=1&&z>B+1);
 const top=wallTop(w),zt0=(x,sd=0)=>top?(top.exact?Math.max(B+10,top.z(x,sd)):Math.max(H,top.z(x))):H,nAt=x=>nt.find(([a,b])=>x>=a-0.01&&x<=b+0.01),zt=x=>{const n=nAt(x);return n?Math.min(n[2],zt0(x)):zt0(x)},flatTop=(a,b)=>Math.abs(zt(a)-H)<1&&Math.abs(zt(b)-H)<1&&zlo(a,b)>H-1;
 // laveste topp over en åpning: endene, og under en fløy også begge sider av knekk og sprang mellom dem (åpningen kappes mot den laveste)
 const zlo=(a,b)=>Math.min(zt(a),zt(b),...(top&&top.exact?top.brk.filter(x=>x>a&&x<b).flatMap(x=>[zt0(x,-1),zt0(x,1)]):[]));
 const bot=[],topN=[],holes=[],cuts=[],thru=[];
 // en dør i full høyde får en stripe på 2 mm over seg (karmen dekker den), en åpning uten dør (isGap) deler veggen i to biter (cuts, parts)
 for(const o of ops){const a=Math.max(s0+2,o.offset-o.width/2),b=Math.min(s1-2,o.offset+o.width/2);let z0=Math.max(B,lz+o.sill),z1=Math.min(zlo(a,b),lz+o.sill+o.height);if(b-a<1||z1-z0<1)continue;
  const tb=z0<=B+1,tt=z1>=H-1&&flatTop(a,b);if(tt)thru.push(o.id);if(tb&&tt){if(isGap(o)){cuts.push([a,b]);continue}z1=H-2}if(tb)bot.push([a,b,z1]);else if(tt)topN.push([a,b,z0]);else holes.push([a,b,z0,Math.min(z1,zlo(a,b)-2)])}
 const Pts=[[s0,B]];bot.sort((p,q)=>p[0]-q[0]).forEach(([a,b,z])=>Pts.push([a,B],[a,z],[b,z],[b,B]));Pts.push([s1,B]);
 const tops=[...new Set([s1,s0,...(top?top.brk:[]).filter(x=>x>s0+1&&x<s1-1)])].filter(x=>!nt.some(([a,b])=>x>a-0.5&&x<b+0.5)).map(x=>{
  // sprang i veggtoppen (under en fløy): to punkter over hverandre, først høyre side (omrisset går fra s1 mot s0)
  if(top&&top.exact){const zl=x===s0?null:zt0(x,-1),zr=x===s1?null:zt0(x,1);if(zl!=null&&zr!=null&&Math.abs(zl-zr)>0.5)return{s:x,p:[[x,zr],[x,zl]]};return{s:x,p:[[x,zr!=null?zr:zl]]}}
  return{s:x,p:[[x,zt0(x)]]}});
 for(const[a,b,z]of nt)tops.push({s:b,p:b>=s1-0.01?[[s1,z]]:[[b,zt0(b)],[b,z]]},{s:a,p:a<=s0+0.01?[[s0,z]]:[[a,z],[a,zt0(a)]]});
 topN.forEach(([a,b,z])=>{tops.push({s:b,p:[[b,H],[b,z]],n:1},{s:a,p:[[a,z],[a,H]],n:1})});
 tops.sort((p,q)=>q.s-p.s||((p.n||0)-(q.n||0))).forEach(e=>Pts.push(...e.p));
 const rmF=x=>Math.abs(x-s0)<0.01?spa:Math.abs(x-s1)<0.01?spb:x,rmB=x=>Math.abs(x-s0)<0.01?sma:Math.abs(x-s1)<0.01?smb:x;
 const hs=holes.filter(h=>h[3]-h[2]>=1);let parts=[{P:Pts,holes:hs}];
 // åpninger uten dør i full høyde: omrisset kappes i bitene mellom dem (P og hullene i hver bit). Pts er omrisset uten dem.
 if(cuts.length){const iv=[];let lo=s0;for(const[a,b]of cuts.sort((p,q)=>p[0]-q[0])){if(a-lo>=1)iv.push([lo,a]);lo=Math.max(lo,b)}if(s1-lo>=1)iv.push([lo,s1]);
  parts=iv.map(([l,h])=>({P:clipS(clipS(Pts,l,1),h,-1),holes:hs.filter(x=>(x[0]+x[1])/2>l&&(x[0]+x[1])/2<h)})).filter(p=>p.P.length>=3)}
 return{B,H,t,d,n:V.perp(d),Pts,holes:hs,parts,thru,s0,s1,rmF,rmB,zt}}
// Omrisset (s,z) kappet med en loddrett linje: sd 1 beholder s >= c, sd -1 beholder s <= c (Sutherland-Hodgman)
function clipS(P,c,sd){const out=[],inn=p=>sd*(p[0]-c)>=-1e-9;
 for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],ip=inn(p),iq=inn(q);if(ip)out.push(p);if(ip!==iq){const t=(c-p[0])/(q[0]-p[0]);out.push([c,p[1]+(q[1]-p[1])*t])}}
 return out.filter((p,i)=>{const q=out[(i+out.length-1)%out.length];return out.length<2||Math.abs(p[0]-q[0])>1e-6||Math.abs(p[1]-q[1])>1e-6})}
// Når en åpning (uten dør) går helt opp til toppen av veggen: ingen overkant i planen
function openThru(o){const w=W(o.wall),pr=w&&wallProfile(w);return!!pr&&pr.thru.includes(o.id)}
// Veggen som én form med hull for åpninger, gjæret i hjørnene og med gavl: gir rene linjer på fasadene
function wallMesh(w,m){const pr=wallProfile(w);if(!pr)return;const{t,d,parts,rmF,rmB}=pr,Pts=parts.flatMap(p=>p.P),holes=parts.flatMap(p=>p.holes);
 const shs=parts.map(({P,holes})=>{const sh=new THREE.Shape();P.forEach(([x,y],i)=>i?sh.lineTo(x/1000,y/1000):sh.moveTo(x/1000,y/1000));
  for(const[a,b,z0,z1]of holes){if(z1-z0<1)continue;const hp=new THREE.Path();hp.moveTo(a/1000,z0/1000);hp.lineTo(b/1000,z0/1000);hp.lineTo(b/1000,z1/1000);hp.lineTo(a/1000,z1/1000);hp.lineTo(a/1000,z0/1000);sh.holes.push(hp)}return sh});
 const geo=new THREE.ExtrudeGeometry(shs.length===1?shs[0]:shs,{depth:t/1000,bevelEnabled:false}),pos=geo.attributes.position,tt2=t/2000;
 for(let i=0;i<pos.count;i++){const x=pos.getX(i)*1000,z=pos.getZ(i);pos.setX(i,(z<tt2?rmF(x):rmB(x))/1000)}
 pos.needsUpdate=true;geo.computeVertexNormals();const n=V.perp(d);
 // egne kantlinjer (EdgesGeometry gir falske linjer fra trianguleringen rundt hull)
 const L=[],T1=t/1000,seg=(x0,y0,z0,x1,y1,z1)=>L.push(x0/1000,y0/1000,z0,x1/1000,y1/1000,z1);
 for(const[rm,z]of[[rmF,0],[rmB,T1]]){for(const{P}of parts)for(let i=0;i<P.length;i++){const[a0,b0]=P[i],[a1,b1]=P[(i+1)%P.length];seg(rm(a0),b0,z,rm(a1),b1,z)}
  for(const[a,b2,z0,z1]of holes)if(z1-z0>=1){seg(a,z0,z,b2,z0,z);seg(b2,z0,z,b2,z1,z);seg(b2,z1,z,a,z1,z);seg(a,z1,z,a,z0,z)}}
 for(const[x,y]of Pts)seg(rmF(x),y,0,rmB(x),y,T1);
 const mesh=addMesh(geo,m,w.id,false),eg=new THREE.BufferGeometry();eg.setAttribute('position',new THREE.Float32BufferAttribute(L,3));
 const ed=new THREE.LineSegments(eg,edgeMat());ed.userData.edge=true;ed.visible=R.mode!=='3d';mesh.add(ed);
 placeBasis(mesh,new THREE.Vector3(d.x,0,-d.y),new THREE.Vector3(0,1,0),new THREE.Vector3(d.y,0,d.x),M3(V.add(w.a,V.mul(n,t/2)),0))}
// Karmens plassering i veggen: os = utside, nC = karmens midtplan fra senterlinjen, sOf: x fra venstre sett utenfra -> s langs veggen
function openGeom(o,w){const t=T(w).t,os=outSign(w),fd=Math.max(40,Math.min(100,t-20));return{t,os,fd,nC:os*(t/2-fd/2-15),sOf:x=>o.offset-os*(x-o.width/2)}}
// åpning uten dør (isGap): bare hullet i veggen (wallProfile), uten karm, foring og blad. En usynlig flate midt i hullet
// (userData.pane) gjør at den kan velges i 3D og fasadene, og valgt får den rødt omriss og en svak rød flate i 3D.
function gapPane(o,w,red){const on=selHas(o.id),lz=lvlZ(w),z0=lz+o.sill,z1=Math.min(lz+w.height,z0+o.height);let s0=o.offset-o.width/2,s1=o.offset+o.width/2;
 const pr=wallProfile(w);if(pr){s0=Math.max(s0,pr.s0+2);s1=Math.min(s1,pr.s1-2)}if(s1-s0<1||z1-z0<1)return;
 const d=wdir(w),n=V.perp(d),t=T(w).t,pts=[],P=(s,z,k)=>M3(V.add(V.add(w.a,V.mul(d,s)),V.mul(n,k)),z);
 const g=addMesh(new THREE.BoxGeometry((s1-s0)/1000,(z1-z0)/1000,0.002),mat(red,{transparent:true,opacity:0.18,depthWrite:false,side:THREE.DoubleSide}),o.id,false);
 g.position.copy(P((s0+s1)/2,(z0+z1)/2,0));g.rotation.y=Math.atan2(d.y,d.x);g.userData.pane=1;g.userData.on=on;g.visible=on&&R.mode==='3d';if(!on)return;
 for(const k of[t/2+2,-t/2-2]){const r=[[s0,z0],[s1,z0],[s1,z1],[s0,z1]];for(let i=0;i<4;i++)pts.push(P(...r[i],k),P(...r[(i+1)%4],k))}
 R.selMat=R.selMat&&R.selMat.color.getStyle()===new THREE.Color(red).getStyle()?R.selMat:new THREE.LineBasicMaterial({color:red});
 const l=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),R.selMat);l.userData.id=o.id;R.grp.add(l)}
function buildOpening(o,w,red){if(isGap(o))return gapPane(o,w,red);const{t,os,fd,nC,sOf}=openGeom(o,w),on=selHas(o.id),z0=lvlZ(w)+o.sill,Wd=o.width,Hd=o.height;
 const frameM=mat(on?red:'#f4f1ea'),glassM=mat('#9cc7e0',{transparent:true,opacity:0.45});
 const box=(x0,x1,y0,y1,n0,n1,m)=>{const a=sOf(x0),b=sOf(x1);wallBox(w,Math.min(a,b),Math.max(a,b),z0+y0,z0+y1,n0,n1,m,o.id)};
 const n0=nC-fd/2,n1=nC+fd/2;
 if(o.kind==='window'){const L=winLayout(o.win||WIN_DEF,Wd,Hd,o.hand),f=L.f;
  box(0,f,0,Hd,n0,n1,frameM);box(Wd-f,Wd,0,Hd,n0,n1,frameM);box(f,Wd-f,0,f,n0,n1,frameM);box(f,Wd-f,Hd-f,Hd,n0,n1,frameM);
  for(const m of L.mull)box(m.x0,m.x1,m.y0,m.y1,n0,n1,frameM);
  for(const b of L.bars)box(b.x0,b.x1,b.y0,b.y1,nC-20,nC+20,frameM);
  for(const s of L.S)box(s.x0,s.x1,s.y0,s.y1,nC-4,nC+4,glassM);
  symLines(w,L.sym.map(([x0,y0,x1,y1])=>[sOf(x0),z0+y0,sOf(x1),z0+y1]),os*(t/2+3),o.id)}
 else{const f=60,leafM=mat(on?red:'#8a6a48'),st=o.door?.style||'tett',lt=40;
  box(0,f,0,Hd,n0,n1,frameM);box(Wd-f,Wd,0,Hd,n0,n1,frameM);box(f,Wd-f,Hd-f,Hd,n0,n1,frameM);
  box(f,Wd-f,0,Hd-f,nC-lt/2,nC+lt/2,leafM);
  if(st==='glass'&&Wd>400)box(f+120,Wd-f-120,Hd*0.5,Hd-f-150,nC-lt/2-3,nC+lt/2+3,glassM);
  if(st==='snipp'&&Wd>400){const lock=o.hand==='R'?o.offset-Wd/2:o.offset+Wd/2,dir=o.hand==='R'?1:-1,a=lock+dir*(f+110),b=a+dir*150;wallBox(w,Math.min(a,b),Math.max(a,b),z0+350,z0+Hd-f-250,nC-lt/2-3,nC+lt/2+3,glassM,o.id)}
  if(st==='fylling'&&Wd>400){box(f+110,Wd-f-110,180,Hd*0.45,nC-lt/2-3,nC+lt/2+3,leafM);box(f+110,Wd-f-110,Hd*0.52,Hd-f-160,nC-lt/2-3,nC+lt/2+3,leafM)}}}
// Gulvplaten under 1. etasje i 3D (150 mm, overkant i gulvet, 10 mm innenfor ytterkanten): én plate per bygg (buildingsOn) som følger
// ytterkanten (footprint), så innerhjørnet i et L-hus står åpent. Et bygg uten fotavtrykk får boksen rundt veggene sine. Uten lukkede bygg:
// boksen rundt ytterveggene i 1. etasje (eller alle veggene) som før. Platene har userData.floor (testkroken _geo holder dem utenfor mesh).
// Platen ligger under den nederste etasjen (kjelleren når den finnes, gulvet der er z0).
function floorPlates3D(){const lv=L0(),m=mat('#cfcac2'),z0=LVL(lv).z/1000;
 const box=ws=>{const pts=ws.flatMap(wallPoly);let a={x:1e18,y:1e18},b={x:-1e18,y:-1e18};pts.forEach(p=>{a.x=Math.min(a.x,p.x);a.y=Math.min(a.y,p.y);b.x=Math.max(b.x,p.x);b.y=Math.max(b.y,p.y)});
  if(b.x>a.x){const slab=addMesh(new THREE.BoxGeometry((b.x-a.x)/1000-0.02,0.15,(b.y-a.y)/1000-0.02),m,null,false);slab.position.set((a.x+b.x)/2000,z0-0.075,-(a.y+b.y)/2000);slab.userData.floor=true}};
 const sgn=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=(r[j].x-r[i].x)*(r[j].y+r[i].y);return s};
 const plate=fp=>{let r=sgn(fp)<0?fp.slice().reverse():fp;const ins=insetRing(r,10);
  // inntrukket ring bare når den er ren (ingen spisse hjørner som skyter ut, samme omløpsretning, mindre areal)
  if(ins.length===r.length&&ins.every((p,i)=>p&&isFinite(p.x)&&isFinite(p.y)&&V.dist(p,r[i])<60)&&sgn(ins)>0&&ringArea(ins)<ringArea(r))r=ins;
  const sh=new THREE.Shape(r.map(p=>new THREE.Vector2(p.x/1000,p.y/1000))),g=addMesh(new THREE.ExtrudeGeometry(sh,{depth:0.15,bevelEnabled:false}),m,null,false);g.userData.floor=true;
  placeBasis(g,new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,-1),new THREE.Vector3(0,1,0),new THREE.Vector3(0,z0-0.15,0))};
 let gs=[];try{gs=buildingsOn(lv)}catch(e){gs=[]}
 for(const g of gs){let fp=null;try{fp=footprint(g)}catch(e){fp=null}if(fp&&fp.length>=3&&ringArea(fp)>1)plate(fp);else box(g)}
 // frittstående yttervegger som ikke lukker et bygg (en gapahuk): boksen rundt hver veggruppe som ikke henger i et bygg, så den får
 // samme plate med og uten et hus ved siden av. Vegger som henger i et bygg (carport, levegg), får ingen.
 const w0=M.walls.filter(w=>lvlOf(w)===lv),ext=w0.filter(w=>T(w).ext&&wlen(w)>1),inB=new Set(gs.flat());let n=0;
 try{for(const g of wallGroups(ext))if(g.length>=2&&!g.some(w=>inB.has(w))){box(g);n++}}catch(e){}
 if(!gs.length&&!n)box(ext.length?ext:w0)}
// Kjent feil 41: bilder som tegnes før lerretet er vist første gang (det første sekundet etter at siden er lastet), går tapt i noen
// nettlesere, og 3D blir stående tom til neste endring. Derfor tegnes 3D på nytt i hvert bilde de første 5 sekundene.
function warm3D(){const t0=performance.now(),tick=()=>{if(!R)return;render3();if(performance.now()-t0<5000)requestAnimationFrame(tick)};requestAnimationFrame(tick)}
function build3D(){if(!R)return;R.grp.traverse(m=>m.geometry&&m.geometry.dispose());R.grp.clear();const red=css('--red');
 let mn={x:1e18,y:1e18},mx={x:-1e18,y:-1e18};const add=p=>{mn.x=Math.min(mn.x,p.x);mn.y=Math.min(mn.y,p.y);mx.x=Math.max(mx.x,p.x);mx.y=Math.max(mx.y,p.y)};
 for(const w of M.walls){const L=wlen(w);if(L<1)continue;const d=wdir(w),H=w.height,B=w.base||0,m=mat(selHas(w.id)?red:T(w).c);add(w.a);add(w.b);
  const ops=M.openings.filter(o=>o.wall===w.id);wallMesh(w,m);ops.forEach(o=>buildOpening(o,w,red))}
 // kledning og tekking som tynne grå streker i fasadevisningene (samme mønster som tegningsarket)
 {const pm=patternMode()==='off'?'off':'full',pts=[];for(const w of M.walls)for(const[a,b]of wallPatternSegs(w,pm))pts.push(M3({x:a[0],y:a[1]},a[2]),M3({x:b[0],y:b[1]},b[2]));
  for(const r of M.roofs)for(const[a,b]of roofPatternSegs(r,pm))pts.push(M3({x:a[0],y:a[1]},a[2]),M3({x:b[0],y:b[1]},b[2]));
  if(pts.length){R.patMat=R.patMat||new THREE.LineBasicMaterial({color:0x8a8d91});const l=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),R.patMat);l.userData.edge=true;l.visible=R.mode!=='3d';R.grp.add(l)}}
 for(const r of M.roofs){const F=roofFrame(r),S=roofSection(r,F),on=selHas(r.id),m=mat(on?red:ROOF_MATS[r.mat]?.c||'#555'),depth=F.L+F.g1+F.g2;
  roofOutline(F).forEach(add);
  // fløy som er skåret mot andre fløyer: egne flater fra roofGeo
  const cg=roofCutOf(r);if(cg){roofMesh3(cg,m,r.id);if(!(r.walls||[]).some(W)&&S.gable){const gm=mat(on?red:roofColorWall(r,F)),E=gableEnds(r,F);
   for(const end of[false,true]){if(!E[end?1:0])continue;const tw=150,X=new THREE.Vector3(F.v.x,0,-F.v.y),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(F.u.x,0,-F.u.y);
    placeBasis(addMesh(new THREE.ExtrudeGeometry(new THREE.Shape(S.gable.map(([a,b])=>new THREE.Vector2(a/1000,b/1000))),{depth:tw/1000,bevelEnabled:false}),gm,r.id),X,Y,Z,M3(P2(F,end?F.L-tw:0,0),0))}}continue}
  const X=new THREE.Vector3(F.v.x,0,-F.v.y),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(F.u.x,0,-F.u.y);
  const shp=pts=>new THREE.Shape(pts.map(([a,b])=>new THREE.Vector2(a/1000,b/1000)));
  placeBasis(addMesh(new THREE.ExtrudeGeometry(shp(S.sec),{depth:depth/1000,bevelEnabled:false}),m,r.id),X,Y,Z,M3(P2(F,-F.g1,0),0));
  // gavltrekanter: bare når taket ikke har vegger under seg (ellers bygges de inn i veggene)
  if(!(r.walls||[]).some(W)){const gm=mat(on?red:roofColorWall(r,F));
   if(S.gable)for(const end of[false,true]){const tw=150;placeBasis(addMesh(new THREE.ExtrudeGeometry(shp(S.gable),{depth:tw/1000,bevelEnabled:false}),gm,r.id),X,Y,Z,M3(P2(F,end?F.L-tw:0,0),0))}}}
 for(const p of M.posts){const on=selHas(p.id),h=p.z1-p.z0,zm=lvlZ(p)+(p.z0+p.z1)/2;if(h<1)continue;add(p);
  if(p.kind==='pipe'&&p.sq){const g=addMesh(new THREE.BoxGeometry(p.dia/1000,h/1000,p.dia/1000),mat(on?red:'#3b3d40'),p.id);g.position.copy(M3(p,zm));g.rotation.y=p.ang*D2R}
  else if(p.kind==='pipe'||p.round){const r=(p.kind==='pipe'?p.dia:p.w)/2000,g=addMesh(new THREE.CylinderGeometry(r,r,h/1000,24),mat(on?red:p.kind==='pipe'?'#3b3d40':'#9a7650'),p.id,false);g.position.copy(M3(p,zm));
   const ed=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2*r,h/1000,2*r)),edgeMat());ed.userData.edge=true;ed.visible=R.mode!=='3d';g.add(ed)}
  else{const g=addMesh(new THREE.BoxGeometry(p.w/1000,h/1000,p.d/1000),mat(on?red:'#9a7650'),p.id);g.position.copy(M3(p,zm));g.rotation.y=p.ang*D2R}}
 // møbler: bibliotekets som bokser, egne møbler som omrisset trukket opp fra høyden over gulvet (z) til z + h
 for(const f of M.furn){const L=FURN[f.type];if(!L)continue;const m=mat(selHas(f.id)?red:furnColor(f)),tf=furnTf(f),fz=lvlZ(f)+(+f.z||0);
  if(f.type==='egen'){const sh=new THREE.Shape(furnLocal(f).map(q=>{const g=tf(q);return new THREE.Vector2(g.x/1000,g.y/1000)}));
   placeBasis(addMesh(new THREE.ExtrudeGeometry(sh,{depth:f.h/1000,bevelEnabled:false}),m,f.id),new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,-1),new THREE.Vector3(0,1,0),new THREE.Vector3(0,fz/1000,0));continue}
  for(const[x0,y0,z0,x1,y1,z1]of L.box(f.w,f.d,f.h)){if(x1-x0<1||y1-y0<1||z1-z0<1)continue;const c=tf([(x0+x1)/2,(y0+y1)/2]);
   const g=addMesh(new THREE.BoxGeometry((x1-x0)/1000,(z1-z0)/1000,(y1-y0)/1000),m,f.id);g.position.copy(M3(c,fz+(z0+z1)/2));g.rotation.y=f.ang*D2R}}
 // dekker: plater (bjelkelag og betong) med gulvplata som egen tynn plate øverst for bjelkelag
 for(const s of M.slabs){const m=mat(selHas(s.id)?red:s.kind==='betong'?'#b4b4b4':'#d9c9a8');
  for(const o of slabSolids(s)){const sh=new THREE.Shape(o.outer.map(p=>new THREE.Vector2(p.x/1000,p.y/1000)));
   // utsparingene (0298_stair.js) er hull i plata
   for(const h of o.holes)sh.holes.push(new THREE.Path(h.map(p=>new THREE.Vector2(p.x/1000,p.y/1000))));
   placeBasis(addMesh(new THREE.ExtrudeGeometry(sh,{depth:(o.z1-o.z0)/1000,bevelEnabled:false}),m,s.id),new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,-1),new THREE.Vector3(0,1,0),new THREE.Vector3(0,o.z0/1000,0))}}
 // trapper: hver del (løp, repos, plattform, vanger og trinn) er en profil i (s, z) trukket ut over bredden, fra venstre kant (u1).
 // X langs delens retning, Y opp, Z mot høyre (høyrehendt).
 for(const st of M.stairs){const S=stairParts(st);if(!S)continue;const m=mat(selHas(st.id)?red:'#b48c5c');
  for(const q of S.parts){const sh=new THREE.Shape(q.prof.map(([u,z])=>new THREE.Vector2(u/1000,z/1000)));
   placeBasis(addMesh(new THREE.ExtrudeGeometry(sh,{depth:(q.u1-q.u0)/1000,bevelEnabled:false}),m,st.id),new THREE.Vector3(q.d.x,0,-q.d.y),new THREE.Vector3(0,1,0),new THREE.Vector3(q.d.y,0,q.d.x),M3(V.add(q.o,V.mul(q.nn,q.u1)),q.z))}}
 for(const f of M.found){const m=mat(selHas(f.id)?red:'#a4a7a9');
  for(const s of foundSolids(f)){const sh=new THREE.Shape(s.outer.map(p=>new THREE.Vector2(p.x/1000,p.y/1000)));
   for(const h of s.holes)sh.holes.push(new THREE.Path(h.map(p=>new THREE.Vector2(p.x/1000,p.y/1000))));
   placeBasis(addMesh(new THREE.ExtrudeGeometry(sh,{depth:(s.z1-s.z0)/1000,bevelEnabled:false}),m,f.id),new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,-1),new THREE.Vector3(0,1,0),new THREE.Vector3(0,s.z0/1000,0))}}
 if(mx.x>mn.x){floorPlates3D();
  const gw=(mx.x-mn.x)/1000+16,gd=(mx.y-mn.y)/1000+16,gp=new THREE.PlaneGeometry(gw,gd),gr=new THREE.Mesh(gp,mat('#c9cfb6',{side:THREE.DoubleSide}));
  gr.rotation.x=-Math.PI/2;gr.position.set((mn.x+mx.x)/2000,M.site.ground/1000,-(mn.y+mx.y)/2000);gr.userData.ground=true;
  const ge=new THREE.LineSegments(new THREE.EdgesGeometry(gp),edgeMat());ge.userData.edge=true;ge.visible=R.mode!=='3d';gr.add(ge);R.grp.add(gr);
  if(first3){R.orb.t.set((mn.x+mx.x)/2000,1.2,-(mn.y+mx.y)/2000);R.orb.r=Math.max(8,Math.hypot(mx.x-mn.x,mx.y-mn.y)/1000*1.5);first3=false}}
 render3()}
// Skåret fløy som ett nett: flatene trianguleres i sitt eget plan, med egne kantlinjer (bare kantene i flatene)
function roofMesh3(g,m,id){const pos=[],L=[],seen=new Set(),kk=p=>p.map(v=>Math.round(v*10)).join(',');
 // sidene langs en søm (seam) ligger inne i taket: de er med i IFC, men ikke i 3D (ellers en mørk strek i sømmen)
 for(const f of roofFaces3(g)){if(f.seam)continue;const R=f.rings.filter(r=>r.length>=3);if(!R.length)continue;let nx=0,ny=0,nz=0;const o=R[0];
  for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length];nx+=(a[1]-b[1])*(a[2]+b[2]);ny+=(a[2]-b[2])*(a[0]+b[0]);nz+=(a[0]-b[0])*(a[1]+b[1])}
  const ax=Math.abs(nx),ay=Math.abs(ny),az=Math.abs(nz),pr=az>=ax&&az>=ay?p=>new THREE.Vector2(p[0],p[1]):ax>=ay?p=>new THREE.Vector2(p[1],p[2]):p=>new THREE.Vector2(p[0],p[2]);
  const flat=R.flat();let tri=[];try{tri=THREE.ShapeUtils.triangulateShape(R[0].map(pr),R.slice(1).map(h=>h.map(pr)))}catch(e){tri=[]}
  for(const t of tri)for(const i of t){const p=flat[i];if(p){const v=M3({x:p[0],y:p[1]},p[2]);pos.push(v.x,v.y,v.z)}}
  for(const r of R)for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],k1=kk(a),k2=kk(b),k=k1<k2?k1+'|'+k2:k2+'|'+k1;if(k1===k2||seen.has(k))continue;seen.add(k);if(onSoft(a,b,g.soft))continue;
   const va=M3({x:a[0],y:a[1]},a[2]),vb=M3({x:b[0],y:b[1]},b[2]);L.push(va.x,va.y,va.z,vb.x,vb.y,vb.z)}}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
 const mm=m.side===THREE.DoubleSide?m:mat('#'+m.color.getHexString(),{side:THREE.DoubleSide}),mesh=addMesh(geo,mm,id,false);
 const eg=new THREE.BufferGeometry();eg.setAttribute('position',new THREE.Float32BufferAttribute(L,3));const ed=new THREE.LineSegments(eg,edgeMat());ed.userData.edge=true;ed.visible=R.mode!=='3d';mesh.add(ed)}
let whiteMat=null;
function render3(){if(!R)return;R.grp.traverse(o=>{if(o.userData.edge)o.visible=R.mode!=='3d';if(o.userData.pane)o.visible=o.userData.on&&R.mode==='3d'});
 if(R.mode!=='3d'){const bb=new THREE.Box3();R.grp.children.forEach(o=>{if(!o.userData.ground&&!o.userData.sym)bb.expandByObject(o)});
  R.renderer.setClearColor(0xffffff,1);if(bb.isEmpty()){R.renderer.clear();R.renderer.setClearColor(0x000000,0);return}
  const c=bb.getCenter(new THREE.Vector3()),sz=bb.getSize(new THREE.Vector3()),V3=VIEW[R.mode].v,el=R.renderer.domElement,asp=el.clientWidth/Math.max(1,el.clientHeight);
  const gy=M.site.ground/1000,ymin=Math.min(bb.min.y,gy),ymax=bb.max.y,cy=(ymin+ymax)/2,hgt=ymax-ymin+0.8,wdt=(V3[0]?sz.z:sz.x)+1.2,half=Math.max(wdt/2,hgt/2*asp)/R.zoom;
  Object.assign(R.ocam,{left:-half,right:half,top:half/asp,bottom:-half/asp});R.ocam.updateProjectionMatrix();
  const f=new THREE.Vector3(-V3[0],0,-V3[2]),rt=new THREE.Vector3().crossVectors(f,new THREE.Vector3(0,1,0)),tgt=new THREE.Vector3(c.x,cy,c.z).addScaledVector(rt,R.pan.x);tgt.y+=R.pan.y;
  R.ocam.position.copy(tgt).addScaledVector(new THREE.Vector3(V3[0],0,V3[2]),100);R.ocam.up.set(0,1,0);R.ocam.lookAt(tgt);
  whiteMat=whiteMat||new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  const sw=[];R.grp.traverse(o=>{if(o.isMesh){sw.push([o,o.material]);o.material=whiteMat}});R.renderer.render(R.scene,R.ocam);sw.forEach(([o,m])=>o.material=m);R.renderer.setClearColor(0x000000,0);return}
 const o=R.orb;R.cam.position.set(o.t.x+o.r*Math.sin(o.ph)*Math.cos(o.th),o.t.y+o.r*Math.cos(o.ph),o.t.z+o.r*Math.sin(o.ph)*Math.sin(o.th));R.cam.lookAt(o.t);R.renderer.render(R.scene,R.cam)}
