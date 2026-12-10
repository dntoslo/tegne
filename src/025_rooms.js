/* ================= Rom: finnes automatisk som lukkede områder mellom veggene ================= */
const ROOM_FUNCS=['','Soverom','Stue','Kjøkken','Spiserom','Bad','WC','Dusj','Gang','Vindfang','Bod','Vedbod','Proviantrom','Teknisk rom','Tørkerom','Annet'];
let roomCache={key:'',list:[]};
function ringArea(r){let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=(r[j].x+r[i].x)*(r[j].y-r[i].y);return Math.abs(a/2)}
function ringPerim(r){let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=V.dist(r[i],r[j]);return s}
function edgeDist(p,ring){let m=1e18;for(let i=0,j=ring.length-1;i<ring.length;j=i++)m=Math.min(m,segDist(p,ring[j],ring[i]).d);return m}
function labelPoint(ring,isl){let a=0,cx=0,cy=0;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const f=ring[j].x*ring[i].y-ring[i].x*ring[j].y;a+=f;cx+=(ring[j].x+ring[i].x)*f;cy+=(ring[j].y+ring[i].y)*f}
 const inside=p=>inPoly(p,ring)&&!isl.some(o=>inPoly(p,o));let best=a?{x:cx/(3*a),y:cy/(3*a)}:ring[0],bd=inside(best)?edgeDist(best,ring):-1;
 const xs=ring.map(p=>p.x),ys=ring.map(p=>p.y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 if(bd<Math.min(x1-x0,y1-y0)*0.3)for(let i=1;i<24;i++)for(let j=1;j<24;j++){const p={x:x0+(x1-x0)*i/24,y:y0+(y1-y0)*j/24};if(!inside(p))continue;const d=edgeDist(p,ring);if(d>bd){bd=d;best=p}}
 return rp(best)}
// Romskille (9. desember 2026): en linje som deler et rom uten vegg (M.roomSplits, {id, pts, lvl}, lukket når siste punkt er det første).
// Linjen legges som en smal stripe (SPLIT_W, 1 mm) i unionen sammen med veggene, så rommet blir to hull (to rom). Endene forlenges SPLIT_EXT (2 mm),
// så en linje som slutter i en veggflate eller på et annet romskille, når inn i det. Uten romskiller er unionen den samme som før.
const SPLIT_W=1,SPLIT_EXT=2;
const splitClosed=s=>s.pts.length>3&&V.dist(s.pts[0],s.pts[s.pts.length-1])<1;
function splitStrips(s){const P=s.pts,n=P.length,cl=splitClosed(s),out=[];
 for(let i=0;i<n-1;i++){const a=P[i],b=P[i+1],L=V.dist(a,b);if(L<0.5)continue;const d=V.mul(V.sub(b,a),1/L),h=V.mul(V.perp(d),SPLIT_W/2),
  A=V.sub(a,V.mul(d,i===0&&!cl?SPLIT_EXT:SPLIT_W/2)),B=V.add(b,V.mul(d,i===n-2&&!cl?SPLIT_EXT:SPLIT_W/2)),Q=[V.add(A,h),V.add(B,h),V.sub(B,h),V.sub(A,h)];
  out.push([[...Q.map(p=>[p.x,p.y]),[Q[0].x,Q[0].y]]])}return out}
// Alle lukkede områder i en etasje: hullene i unionen av veggene (og romskillene) i etasjen. skip: et romskille som ikke tas med (splitDivides), uten buffer.
function roomRegions(lv=curLvl,skip){const ws=M.walls.filter(w=>lvlOf(w)===lv&&!T(w).skjerm);if(!ws.length)return[];
 const sp=(M.roomSplits||[]).filter(s=>lvlOf(s)===lv&&s.id!==skip);
 const key=lv+JSON.stringify(ws.map(w=>[w.a,w.b,w.type]))+JSON.stringify(M.types)+(sp.length?JSON.stringify(sp.map(s=>s.pts)):'');if(!skip&&roomCache[lv]&&roomCache[lv].key===key)return roomCache[lv].list;
 const polys=ws.filter(w=>wlen(w)>1).map(w=>{const d=V.mul(wdir(w),1),P=wallPoly(w),Q=[V.sub(P[0],d),V.add(P[1],d),V.add(P[2],d),V.sub(P[3],d)];return[[...Q.map(p=>[p.x,p.y]),[Q[0].x,Q[0].y]]]});
 for(const s of sp)polys.push(...splitStrips(s));
 let Un=[];try{Un=polygonClipping.union(...polys)}catch(e){return[]}
 const toPts=r=>r.slice(0,-1).map(([x,y])=>({x,y})),outers=Un.map(p=>toPts(p[0])),list=[];
 Un.forEach(p=>p.slice(1).forEach(h=>{const ring=toPts(h),isl=outers.filter(o=>inPoly(o[0],ring)),area=ringArea(ring)-isl.reduce((s,o)=>s+ringArea(o),0);
  if(area>1e5)list.push({ring,isl,area,perim:ringPerim(ring),label:labelPoint(ring,isl)})}));
 if(!skip)roomCache[lv]={key,list};return list}
// Deler romskillet et rom? (flere lukkede områder med det enn uten). Rommene på hver side: områdene som ligger inntil linjen
// (punkter langs hver strek, omtrent hver 100 mm, så et romskille som krysser en innervegg eller går gjennom flere rom, får med alle).
const splitDivides=s=>roomRegions(lvlOf(s),s.id).length<roomRegions(lvlOf(s)).length;
function splitRooms(s){const lv=lvlOf(s),P=[];
 for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],ab=V.sub(s.pts[i],a),N=Math.min(200,Math.max(2,Math.ceil(V.len(ab)/100)));for(let k=0;k<N;k++)P.push(V.add(a,V.mul(ab,(k+.5)/N)))}
 const near=g=>P.some(m=>edgeDist(m,g.ring)<2||g.isl.some(o=>edgeDist(m,o)<2));
 const regs=roomRegions(lv).filter(near);return M.rooms.filter(r=>lvlOf(r)===lv&&regs.includes(roomRegion(r)))}
// Romskillet følger veggene (9. desember 2026, kontrollrunden). splitSnap() tar vare på veggene og romskillene før en kommando eller et drag,
// og hver åpne ende som ligger i en vegg (eller på et annet romskille). splitFollow(S) flytter etterpå hver slik ende der veggen er endret
// (flyttet, dreid, ny lengde, nytt endepunkt, ny tykkelse), langs romskillets egen retning til samme avstand fra veggflaten.
// Går ikke det (linjen er nesten parallell med veggen, eller treffet ligger utenfor veggen), står enden like langt ut på veggen som før.
// Romskiller som kommandoen selv endret, står (S.out: det splitFollow skrev sist, så det kan kalles på nytt under et drag fra samme utgangspunkt).
// Kalles fra cmdRun (run, runBatch, DNTTegn.batch), endTx og under drag og flytting (txSplit). Hele romskillet følger når hele huset flyttes (prepGroup).
function splitSnap(){if(!(M.roomSplits||[]).length)return null;
 const walls=new Map(M.walls.map(w=>[w.id,{a:{...w.a},b:{...w.b},h:T(w).t/2}])),splits=new Map(M.roomSplits.map(s=>[s.id,{pts:s.pts.map(p=>({x:p.x,y:p.y})),j:JSON.stringify(s.pts)}])),anc=[];
 for(const s of M.roomSplits){if(splitClosed(s))continue;const lv=lvlOf(s),n=s.pts.length;
  for(const i of[0,n-1]){const q=s.pts[i];let best=null,bd=1e9;
   for(const w of M.walls){if(lvlOf(w)!==lv||wlen(w)<=1)continue;const r=segDist(q,w.a,w.b);if(r.d<=T(w).t/2+SPLIT_EXT+0.5&&r.t>0&&r.t<1&&r.d<bd){bd=r.d;best={w:w.id}}}
   if(!best)for(const o of M.roomSplits){if(o===s||lvlOf(o)!==lv)continue;for(let j=1;j<o.pts.length;j++){const r=segDist(q,o.pts[j-1],o.pts[j]);if(r.d<=SPLIT_EXT+0.5&&r.d<bd){bd=r.d;best={s:o.id,j}}}}
   if(best)anc.push({id:s.id,i,...best})}}
 return anc.length?{walls,splits,anc,out:new Map()}:null}
function splitFollow(S){if(!S)return;
 for(let pass=0;pass<2;pass++)for(const A of S.anc){const s=M.roomSplits.find(x=>x.id===A.id),o=S.splits.get(A.id);if(!s||s.pts.length!==o.pts.length)continue;
  const cur=JSON.stringify(s.pts);if(cur!==o.j&&cur!==S.out.get(A.id))continue;
  let A0,B0,h0,A1,B1,h1;
  if(A.w){const w0=S.walls.get(A.w),w1=W(A.w);if(!w0||!w1)continue;A0=w0.a;B0=w0.b;h0=w0.h;A1=w1.a;B1=w1.b;h1=T(w1).t/2}
  else{const t0=S.splits.get(A.s),t1=M.roomSplits.find(x=>x.id===A.s);if(!t0||!t1||t1.pts.length!==t0.pts.length)continue;A0=t0.pts[A.j-1];B0=t0.pts[A.j];A1=t1.pts[A.j-1];B1=t1.pts[A.j];h0=h1=0}
  const L0=V.dist(A0,B0),L1=V.dist(A1,B1);if(L0<1||L1<1)continue;
  const n=s.pts.length,ni=A.i?n-2:1,q0=o.pts[A.i],N0=o.pts[ni],N=s.pts[ni],d0=V.mul(V.sub(B0,A0),1/L0),d1=V.mul(V.sub(B1,A1),1/L1),n0=V.perp(d0),n1=V.perp(d1);
  const s0=V.dot(V.sub(q0,A0),n0),s1=h0>0&&Math.abs(s0)>=h0-1?Math.sign(s0)*(h1+Math.abs(s0)-h0):s0;
  const d=V.sub(q0,N0),dn=V.dot(d,n1);let X=null;
  if(V.len(d)>=1&&Math.abs(dn)/V.len(d)>0.2){const lam=(s1-V.dot(V.sub(N,A1),n1))/dn,P=V.add(N,V.mul(d,lam)),u=V.dot(V.sub(P,A1),d1);if(u>-h1-SPLIT_EXT-1&&u<L1+h1+SPLIT_EXT+1)X=P}
  if(!X){const u0=Math.max(0,Math.min(1,V.dot(V.sub(q0,A0),d0)/L0));X=V.add(V.add(A1,V.mul(d1,u0*L1)),V.mul(n1,s1))}
  const q=s.pts[A.i],x=r1(X.x),y=r1(X.y);if(q.x===x&&q.y===y)continue;q.x=x;q.y=y;S.out.set(A.id,JSON.stringify(s.pts))}}
// Rom som er slått sammen i en etasje med romskiller (syncRooms), så kommandoen kan si fra
let roomsGone=[];
const goneNote=()=>roomsGone.length?`Rom ${roomsGone.join(' og ')} er slått sammen med rommet ved siden av, fordi ingen vegg eller romskille skiller dem lenger.`:'';
// Delene av romskillet som ligger utenfor veggene i etasjen (det som tegnes i planen og på arket). Gir [[a, b], …].
function segX(a,b,c,d){const r=V.sub(b,a),s=V.sub(d,c),den=r.x*s.y-r.y*s.x;if(Math.abs(den)<1e-12)return null;const q=V.sub(c,a),t=(q.x*s.y-q.y*s.x)/den,u=(q.x*r.y-q.y*r.x)/den;return t>=0&&t<=1&&u>=0&&u<=1?t:null}
function splitSegs(s){const lv=lvlOf(s),polys=M.walls.filter(w=>lvlOf(w)===lv&&wlen(w)>1).map(wallPoly),out=[];
 for(let i=0;i<s.pts.length-1;i++){const a=s.pts[i],b=s.pts[i+1],ab=V.sub(b,a);if(V.len(ab)<0.5)continue;const ts=[0,1];
  for(const P of polys)for(let j=0,k=P.length-1;j<P.length;k=j++){const t=segX(a,b,P[k],P[j]);if(t!=null)ts.push(t)}
  ts.sort((x,y)=>x-y);let cur=null;
  for(let j=0;j<ts.length-1;j++){const t0=ts[j],t1=ts[j+1];if(t1-t0<1e-9)continue;const m=V.add(a,V.mul(ab,(t0+t1)/2));
   if(polys.some(P=>inPoly(m,P))){if(cur){out.push(cur);cur=null}continue}
   const p0=V.add(a,V.mul(ab,t0)),p1=V.add(a,V.mul(ab,t1));if(cur)cur[1]=p1;else cur=[p0,p1]}
  if(cur)out.push(cur)}
 return out}
// Opplysninger om et romskille (DNTTegn.roomSplit, panelet)
function splitInfo(id){const s=(M.roomSplits||[]).find(x=>x.id===id);if(!s)return null;let L=0;for(let i=1;i<s.pts.length;i++)L+=V.dist(s.pts[i-1],s.pts[i]);
 return{id:s.id,lvl:lvlOf(s),pts:s.pts.map(rp),closed:splitClosed(s),length:r1(L),deler:splitDivides(s),rom:splitRooms(s).map(r=>{const g=roomRegion(r);return{id:r.id,nr:r.nr,name:r.name||r.func,m2:g?Math.round(g.area/1e4)/100:null}})}}
const regionAt=(p,lv=curLvl)=>roomRegions(lv).find(g=>inPoly(p,g.ring)&&!g.isl.some(o=>inPoly(p,o)));
const roomRegion=r=>regionAt(r,lvlOf(r));
// Romnummer per etasje: 101, 102 … i 1. etasje, 201 … i 2. etasje, 001, 002 … i kjelleren og -101, -102 … i etasjen under den
// (etasjenummeret floorNo regnes fra 1. etasje, den nederste etasjen med gulvet i eller over nullpunktet)
function nextRoomNr(lv=curLvl){const f=floorNo(lv),n=M.rooms.filter(r=>lvlOf(r)===lv).map(r=>Math.abs(parseInt(r.nr,10))).filter(x=>isFinite(x));
 const k=n.length?Math.max(...n)+1:Math.abs(f)*100+1;return f<0?'-'+k:f===0?String(k).padStart(3,'0'):String(k)}
// Holder romobjektene i takt med veggene, etasje for etasje. Kalles i samme transaksjon som endringen, så angre virker.
function syncRooms(){roomsGone=[];
 for(const L of M.levels){const lv=L.id,regs=roomRegions(lv),used=new Set(),hasSp=(M.roomSplits||[]).some(s=>lvlOf(s)===lv);
  for(const r of M.rooms.filter(r=>lvlOf(r)===lv)){let i=regs.findIndex(g=>inPoly(r,g.ring)&&!g.isl.some(o=>inPoly(r,o)));
   // punktet ligger på et nytt romskille (midt i rommet, bare i etasjer med romskiller): rommet beholdes i det nærmeste området innen 5 mm, så nummer og navn ikke går tapt
   if(i<0&&hasSp){let bd=5;regs.forEach((g,j)=>{if(used.has(j))return;const d=edgeDist(r,g.ring);if(d<bd){bd=d;i=j}})}
   // to rom i samme område (i en etasje med romskiller, eller rommet som forsvinner har navn): det ene slås sammen med det andre (meldingen goneNote)
   if(i>=0&&used.has(i)&&(hasSp||r.name||r.func))roomsGone.push(roomTitle(r)||'uten nummer');
   if(i<0||used.has(i)){M.rooms=M.rooms.filter(x=>x!==r);continue}used.add(i);r.x=regs[i].label.x;r.y=regs[i].label.y}
  if(M.site.autoRooms!==false)regs.map((g,i)=>[g,i]).filter(([g,i])=>!used.has(i)).sort((a,b)=>(b[0].label.y-a[0].label.y)||(a[0].label.x-b[0].label.x))
   .forEach(([g])=>M.rooms.push({id:uid('q'),x:g.label.x,y:g.label.y,nr:nextRoomNr(lv),name:'',func:'',lvl:lv}))}}
// Romteksten (nummer, navn og areal): midt i rommet (labelPoint), eller flyttet med lab (mm fra den plassen)
const roomLabelAt=(r,g)=>r.lab?{x:g.label.x+(+r.lab.x),y:g.label.y+(+r.lab.y)}:g.label;
const roomTitle=r=>[r.nr,r.name||r.func].filter(Boolean).join(' ');
