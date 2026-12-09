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
// Alle lukkede områder i en etasje: hullene i unionen av veggene i etasjen
function roomRegions(lv=curLvl){const ws=M.walls.filter(w=>lvlOf(w)===lv&&!T(w).skjerm);if(!window.polygonClipping||!ws.length)return[];
 const key=lv+JSON.stringify(ws.map(w=>[w.a,w.b,w.type]))+JSON.stringify(M.types);if(roomCache[lv]&&roomCache[lv].key===key)return roomCache[lv].list;
 const polys=ws.filter(w=>wlen(w)>1).map(w=>{const d=V.mul(wdir(w),1),P=wallPoly(w),Q=[V.sub(P[0],d),V.add(P[1],d),V.add(P[2],d),V.sub(P[3],d)];return[[...Q.map(p=>[p.x,p.y]),[Q[0].x,Q[0].y]]]});
 let Un=[];try{Un=polygonClipping.union(...polys)}catch(e){return[]}
 const toPts=r=>r.slice(0,-1).map(([x,y])=>({x,y})),outers=Un.map(p=>toPts(p[0])),list=[];
 Un.forEach(p=>p.slice(1).forEach(h=>{const ring=toPts(h),isl=outers.filter(o=>inPoly(o[0],ring)),area=ringArea(ring)-isl.reduce((s,o)=>s+ringArea(o),0);
  if(area>1e5)list.push({ring,isl,area,perim:ringPerim(ring),label:labelPoint(ring,isl)})}));
 roomCache[lv]={key,list};return list}
const regionAt=(p,lv=curLvl)=>roomRegions(lv).find(g=>inPoly(p,g.ring)&&!g.isl.some(o=>inPoly(p,o)));
const roomRegion=r=>regionAt(r,lvlOf(r));
// Romnummer per etasje: 101, 102 … i 1. etasje, 201 … i 2. etasje, 001, 002 … i kjelleren og -101, -102 … i etasjen under den
// (etasjenummeret floorNo regnes fra 1. etasje, den nederste etasjen med gulvet i eller over nullpunktet)
function nextRoomNr(lv=curLvl){const f=floorNo(lv),n=M.rooms.filter(r=>lvlOf(r)===lv).map(r=>Math.abs(parseInt(r.nr,10))).filter(x=>isFinite(x));
 const k=n.length?Math.max(...n)+1:Math.abs(f)*100+1;return f<0?'-'+k:f===0?String(k).padStart(3,'0'):String(k)}
// Holder romobjektene i takt med veggene, etasje for etasje. Kalles i samme transaksjon som endringen, så angre virker.
function syncRooms(){if(!window.polygonClipping)return;
 for(const L of M.levels){const lv=L.id,regs=roomRegions(lv),used=new Set();
  for(const r of M.rooms.filter(r=>lvlOf(r)===lv)){const i=regs.findIndex(g=>inPoly(r,g.ring)&&!g.isl.some(o=>inPoly(r,o)));
   if(i<0||used.has(i)){M.rooms=M.rooms.filter(x=>x!==r);continue}used.add(i);r.x=regs[i].label.x;r.y=regs[i].label.y}
  if(M.site.autoRooms!==false)regs.map((g,i)=>[g,i]).filter(([g,i])=>!used.has(i)).sort((a,b)=>(b[0].label.y-a[0].label.y)||(a[0].label.x-b[0].label.x))
   .forEach(([g])=>M.rooms.push({id:uid('q'),x:g.label.x,y:g.label.y,nr:nextRoomNr(lv),name:'',func:'',lvl:lv}))}}
const roomTitle=r=>[r.nr,r.name||r.func].filter(Boolean).join(' ');
