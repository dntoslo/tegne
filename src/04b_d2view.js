/* ================= 2D-tegninger: visningen (trinn 2a, 10. desember 2026) ================= */
// Hovedvisningen d2 (Y): strekene i tegningen curDwg. Velg (en strek i en gruppe velger hele gruppen), vindusvalg, Flytt (M), Kopier (Ctrl+M),
// Roter (Q), Delete, Ctrl+A (synlige lag), G grupperer, Shift+G løser opp. PgUp/PgDn bytter tegning.
// Zoom og panorering huskes per tegning i D2VIEW (ikke i modellen). Tilstanden (curDwg, D2VIEW, D2VER, d2copy) står i 0299_d2.js.
const D2_WN={cut:'Snitt (tykk)',vis:'Synlig',thin:'Tynn'},D2_LTN={'':'Hel',dash:'Stiplet',dashdot:'Strekpunkt'},D2_KN={line:'Linje',pline:'Polylinje',circle:'Sirkel',arc:'Bue',text:'Tekst',note:'Merknad'};
const D2_FILLN={'':'Ingen',solid:'Dekkende',hatch:'Skravur'};
// skravuren: hs mm mellom strekene når den er valgt, ellers D2_HPX skjermpunkter uansett zoom. Høyst omtrent 2 500 streker (glissere når det trengs).
const D2_HPX=12;
// Den minste avstanden gjelder også på arket (hatchSegs gir ingenting over 3 000 streker, så skravuren ville ellers forsvunnet stille i PDF og DXF).
function d2HatchMin(e){const b=d2BBox(e);return(b.x1-b.x0+b.y1-b.y0)/2500}
function d2HatchSp(e){return Math.max(e.hs||D2_HPX/view.s,d2HatchMin(e))}
function d2HatchPath(e,sp){const h=new Path2D();for(const[a,b]of hatchSegs(d2Poly(e).pts.map(q=>[q.x,q.y]),sp)){h.moveTo(a[0],a[1]);h.lineTo(b[0],b[1])}return h}
// teksten i en merknad: ved enden av pilen, på siden pilen peker bort fra, midt på linjen
// flere linjer: teksten står midt på b i høyden
function d2NoteTxt(e){const r=e.b.x>=e.a.x,g=e.h*0.4,n=String(e.s).split('\n').length;return{kind:'text',x:e.b.x+(r?g:-g),y:e.b.y-e.h*0.4+(n-1)*e.h*0.7,s:e.s,h:e.h,ang:0,al:r?'l':'r'}}
// pilspissen i en merknad (trekant i mm)
function d2Arrow(e){const L=V.dist(e.a,e.b),u=V.norm(V.sub(e.a,e.b)),n=V.perp(u),len=Math.min(e.h*0.8,L/2),w=len*0.35,c=V.sub(e.a,V.mul(u,len));return[e.a,V.add(c,V.mul(n,w)),V.sub(c,V.mul(n,w))]}
// fyllbar: sirkel og lukket polylinje
const d2Fillable=e=>e.kind==='circle'||(e.kind==='pline'&&!!e.closed);
// strekbredde på skjermen (px) for cut, vis og thin
const D2_PX={cut:2.2,vis:1.2,thin:0.7};
function dwgCur(){return curDwg?DWG(curDwg)||null:null}
function d2LayerOf(e,dw){return dw.layers[e.ly]||dw.layers['0']||d2Layer()}
// strekene på synlige lag i tegningen
function d2Shown(dw){return dw?M.draw2d.filter(e=>e.dwg===dw.id&&d2LayerOf(e,dw).on):[]}
// bue fra p til q med bulge bu (DXF: tan av en firedel av buevinkelen, positiv mot klokka): senter, radius, startvinkel og vinkel (radianer)
function d2Bulge(p,q,bu){const d=V.sub(q,p),L=V.len(d),s=L/2,n={x:-d.y/L,y:d.x/L},h=s*(1-bu*bu)/(2*bu),c=V.add(V.mul(V.add(p,q),.5),V.mul(n,h));
 const a0=Math.atan2(p.y-c.y,p.x-c.x);return{c,r:V.dist(c,p),a0,sw:4*Math.atan(bu)}}
function d2ArcPts(c,r,a0,sw){const n=Math.max(2,Math.ceil(Math.abs(sw)/(Math.PI/24))),o=[];for(let i=0;i<=n;i++){const a=a0+sw*i/n;o.push({x:c.x+r*Math.cos(a),y:c.y+r*Math.sin(a)})}return o}
// rammen rundt en tekst (omtrentlig bredde: 0,6 × høyden per tegn)
// linjeskift: linjene står 1,4 × høyden under hverandre
const D2_LS=1.4;
function d2TextBox(e){const ls=String(e.s).split('\n'),w=Math.max(1,...ls.map(l=>l.length))*e.h*0.6,y0=-(ls.length-1)*D2_LS*e.h,x0=e.al==='c'?-w/2:e.al==='r'?-w:0,a=(e.ang||0)*D2R,co=Math.cos(a),si=Math.sin(a);
 return[[x0,y0],[x0+w,y0],[x0+w,e.h],[x0,e.h]].map(([x,y])=>({x:e.x+x*co-y*si,y:e.y+x*si+y*co}))}
// streken som punkter (buer delt opp): for treff, vindusvalg, zoom og snapping
function d2Poly(e){if(e.kind==='line'||e.kind==='note')return{pts:[e.a,e.b]};
 if(e.kind==='pline'){const P=e.pts,n=P.length,o=[P[0]];for(let i=0;i<(e.closed?n:n-1);i++){const p=P[i],q=P[(i+1)%n];if(p.bu&&V.dist(p,q)>0.01){const B=d2Bulge(p,q,p.bu);o.push(...d2ArcPts(B.c,B.r,B.a0,B.sw).slice(1))}else o.push(q)}
  if(e.closed)o.pop();return{pts:o,closed:!!e.closed}}
 if(e.kind==='circle'){const o=d2ArcPts(e,e.r,0,2*Math.PI);o.pop();return{pts:o,closed:true}}
 if(e.kind==='arc')return{pts:d2ArcPts(e,e.r,(e.ang||0)*D2R,e.sw*D2R)};
 return{pts:d2TextBox(e),closed:true,area:true}}
// avstand fra et punkt til streken (mm)
function d2Dist(p,e){if(e.kind==='line')return segDist(p,e.a,e.b).d;
 if(e.kind==='note')return Math.min(segDist(p,e.a,e.b).d,d2Dist(p,d2NoteTxt(e)));
 if(e.kind==='circle')return Math.abs(V.dist(p,e)-e.r);
 if(e.kind==='arc'){const a0=(e.ang||0)*D2R,sw=e.sw*D2R;let t=Math.atan2(p.y-e.y,p.x-e.x)-a0;if(sw<0)t=-t;t=((t%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
  if(t<=Math.abs(sw))return Math.abs(V.dist(p,e)-e.r);const q=d2ArcPts(e,e.r,a0,sw);return Math.min(V.dist(p,q[0]),V.dist(p,q[q.length-1]))}
 const P=d2Poly(e),n=P.pts.length;if(P.area&&inPoly(p,P.pts))return 0;let d=1e18;for(let i=0;i<(P.closed?n:n-1);i++)d=Math.min(d,segDist(p,P.pts[i],P.pts[(i+1)%n]).d);return d}
// streken under musa (s i skjermpunkter): den nærmeste innen 6 px, den øverste ved likhet
function hit2d(s){const dw=dwgCur();if(!dw)return null;const pm=toM(s),tol=6/view.s;let best=null,bd=tol,bi=-1;
 // den øverste (sist i lista) ved likhet, som før indeksen. Det som ligger under en dekkende figur (tidligere i lista), velges ikke der figuren dekker.
 const nr=[...d2Near(dw,pm,tol)];let cov=-1;for(const e of nr)if(e.fill==='solid'&&inPoly(pm,d2Poly(e).pts))cov=Math.max(cov,M.draw2d.indexOf(e));
 for(const e of nr){if(cov>=0&&M.draw2d.indexOf(e)<cov)continue;let d=d2Dist(pm,e);if(e.fill&&d>tol*0.5&&inPoly(pm,d2Poly(e).pts))d=tol*0.5;if(d<bd||(d===bd&&best&&M.draw2d.indexOf(e)>bi)){bd=d;best=e;bi=M.draw2d.indexOf(e)}}return best?best.id:null}
// hele gruppene til strekene (rekkefølgen beholdes, ingen dubletter)
// bare i tegningen strekene er i, og bare på synlige lag
function d2Expand(ids){const E=ids.map(d2Find).filter(Boolean);if(!E.some(e=>e.grp))return[...new Set(ids)];const G=new Set(E.map(e=>e.grp).filter(Boolean)),D=new Set(E.map(e=>e.dwg)),out=new Set(ids);
 for(const e of M.draw2d)if(e.grp&&G.has(e.grp)&&D.has(e.dwg)&&d2LayerOf(e,DWG(e.dwg)).on)out.add(e.id);return[...out]}
// vindusvalg: venstre til høyre helt innenfor, høyre til venstre alt som berøres. Gruppene tas med.
function band2d(R,crossing){const dw=dwgCur(),out=[];for(const e of d2Shown(dw)){
  // merknad: streken og teksten
  if(e.kind==='note'){const t=d2TextBox(d2NoteTxt(e)),all=[e.a,e.b,...t];if(!crossing){if(all.every(p=>inRect(p,R)))out.push(e.id);continue}
   let hit=all.some(p=>inRect(p,R))||segRect(e.a,e.b,R);for(let i=0;!hit&&i<4;i++)if(segRect(t[i],t[(i+1)%4],R))hit=true;if(!hit&&inPoly({x:(R.x0+R.x1)/2,y:(R.y0+R.y1)/2},t))hit=true;if(hit)out.push(e.id);continue}
  const P=d2Poly(e),pts=P.pts,n=pts.length;
  if(!crossing){if(pts.every(p=>inRect(p,R)))out.push(e.id);continue}
  let hit=pts.some(p=>inRect(p,R));for(let i=0;!hit&&i<(P.closed?n:n-1);i++)if(segRect(pts[i],pts[(i+1)%n],R))hit=true;
  if(!hit&&P.area&&inPoly({x:(R.x0+R.x1)/2,y:(R.y0+R.y1)/2},pts))hit=true;if(hit)out.push(e.id)}
 return d2Expand(out)}
// Snapping i 2D: endepunkt, midtpunkt, sentrum, kvadrant og skjæring (rette stykker), så på streken, rutenett, rett vinkel og 45° fra forrige punkt.
// Strekene hentes fra den romlige indeksen (d2Near).
// exclude: Set med id-ene som flyttes (de fester seg ikke til seg selv)
function snap2d(sp,{from=null,exclude=null}={}){
 if(from&&lockDir){const r=snap2d(sp,{exclude});let k=V.dot(V.sub(r.p,from),lockDir);if(r.kind==='fri'||r.kind==='grid')k=d2rl(k);return{p:rp(V.add(from,V.mul(lockDir,k))),kind:'laas',guide:r.kind!=='fri'?r.p:null}}
 const pm=toM(sp),tol=10/view.s,dw=dwgCur();let best=null,bd=tol;
 const cand=(p,kind,x)=>{const d=V.dist(p,pm);if(d<bd){bd=d;best={p:rp(p),kind,...x}}};
 const near=dw?[...d2Near(dw,pm,tol)].filter(e=>!(exclude&&exclude.has(e.id))):[];
 // 1. punkter: endepunkter, midtpunkter, sentrum, kvadranter, punktene i det som tegnes nå, og skjæringer
 for(const e of near){
  if(e.kind==='line'){if(SNAP.pkt){cand(e.a,'pkt');cand(e.b,'pkt')}if(SNAP.midt)cand(V.mul(V.add(e.a,e.b),.5),'midt')}
  else if(e.kind==='pline'){const P=e.pts,n=P.length;if(SNAP.pkt)P.forEach(q=>cand(q,'pkt'));if(SNAP.midt)for(let i=0;i<(e.closed?n:n-1);i++){const p=P[i],q=P[(i+1)%n];if(!p.bu)cand(V.mul(V.add(p,q),.5),'midt')}}
  else if(e.kind==='circle'){if(SNAP.pkt){cand(e,'senter');for(let i=0;i<4;i++)cand({x:e.x+e.r*Math.cos(i*Math.PI/2),y:e.y+e.r*Math.sin(i*Math.PI/2)},'kvadrant')}}
  else if(e.kind==='arc'){const q=d2ArcPts(e,e.r,(e.ang||0)*D2R,e.sw*D2R);if(SNAP.pkt){cand(e,'senter');cand(q[0],'pkt');cand(q[q.length-1],'pkt')}if(SNAP.midt){const a=((e.ang||0)+e.sw/2)*D2R;cand({x:e.x+e.r*Math.cos(a),y:e.y+e.r*Math.sin(a)},'midt')}}
  else if(e.kind==='note'){if(SNAP.pkt){cand(e.a,'pkt');cand(e.b,'pkt')}}
  else if(SNAP.pkt)cand(e,'pkt')}
 if(SNAP.pkt&&D2D&&isD2Tool(tool))for(const q of D2D.pts)cand(q,'pkt');
 if(SNAP.pkt&&dw)for(const q of d2BgNear(dw,pm,tol))cand(q,'pkt');
 const sg=[];for(const e of near)for(const s of d2Segs(e))if(segDist(pm,s[0],s[1]).d<tol)sg.push(s);
 if(SNAP.pkt&&sg.length<=60)for(let i=0;i<sg.length;i++)for(let j=i+1;j<sg.length;j++){const x=d2SegX(sg[i][0],sg[i][1],sg[j][0],sg[j][1]);if(x)cand(x,'skjaer')}
 if(best)return best;
 if(SNAP.grid){const g=SNAP.step;if(g*view.s>=6)cand({x:Math.round(pm.x/g)*g,y:Math.round(pm.y/g)*g},'grid');if(best)return best}
 // punktene i hele tegningen (for hjelpelinjene), uten det som flyttes
 const eps=SNAP.linje&&dw?d2Eps(dw,exclude):[];
 // 2. rett vinkel eller 45° fra forrige punkt: der linjen treffer en strek, eller på linje med et punkt (hjelpelinje)
 let ray=null;if(from&&SNAP.linje){const v=V.sub(pm,from);if(V.len(v)>1){const a=Math.atan2(v.y,v.x),sa=Math.round(a/(Math.PI/4))*Math.PI/4;if(Math.abs(a-sa)<0.05)ray={x:Math.cos(sa),y:Math.sin(sa)}}}
 if(ray){const far=V.add(from,V.mul(ray,1e9));for(const s of sg){const x=d2SegX(from,far,s[0],s[1]);if(x&&V.dot(V.sub(x,from),ray)>1)cand(x,'treff')}
  // sirkler, buer og buene i polylinjer (bulge)
  const rc=(c,r,ok)=>{const w=V.sub(from,c),b=V.dot(w,ray),cc=V.dot(w,w)-r*r,D=b*b-cc;if(D<0)return;for(const t of[-b-Math.sqrt(D),-b+Math.sqrt(D)]){if(t<=1)continue;const x=V.add(from,V.mul(ray,t));if(ok(x))cand(x,'treff')}};
  for(const e of near){if(e.kind==='circle'||e.kind==='arc')rc(e,e.r,x=>d2Dist(x,e)<0.5);
   else if(e.kind==='pline'){const Q=e.pts,n=Q.length;for(let i=0;i<(e.closed?n:n-1);i++){const a=Q[i],q=Q[(i+1)%n];if(!a.bu||V.dist(a,q)<0.01)continue;const g=d2Bulge(a,q,a.bu);
    rc(g.c,g.r,x=>{let t=(Math.atan2(x.y-g.c.y,x.x-g.c.x)-g.a0)*Math.sign(g.sw);t=((t%(2*Math.PI))+2*Math.PI)%(2*Math.PI);return t<=Math.abs(g.sw)+1e-9})}}}
  if(best)return best;
  for(const E of eps){const s=V.dot(V.sub(E,from),ray);if(s<=1)continue;const P=V.add(from,V.mul(ray,s));if(V.dist(P,E)<1)continue;cand(P,'linje',{guide:{x:E.x,y:E.y}})}
  if(best)return best}
 // 3. vinkelrett fra forrige punkt ned på en rett strek, så på streken
 if(from&&SNAP.linje)for(const s of sg){const d=V.sub(s[1],s[0]),L2=V.dot(d,d);if(L2<1)continue;const t=V.dot(V.sub(from,s[0]),d)/L2;if(t<0||t>1)continue;const f=V.add(s[0],V.mul(d,t));if(V.dist(f,from)>1)cand(f,'vinkelrett')}
 if(best)return best;
 if(!ray&&SNAP.vegg){for(const e of near){const q=d2On(pm,e);if(q)cand(q,'paa')}if(best)return{...best,p:{x:Math.round(best.p.x*10)/10,y:Math.round(best.p.y*10)/10}}}
 if(ray)return{p:rp(V.add(from,V.mul(ray,d2rl(V.dot(V.sub(pm,from),ray))))),kind:'orto'};
 // 4. på linje med punkter i x og/eller y (hjelpelinjer)
 let gx=null,gy=null,bx=tol,by=tol;for(const E of eps){const dx=Math.abs(E.x-pm.x),dy=Math.abs(E.y-pm.y);if(dx<bx){bx=dx;gx=E}if(dy<by){by=dy;gy=E}}
 if(gx||gy){const r=d2rp(pm);return{p:{x:gx?gx.x:r.x,y:gy?gy.y:r.y},kind:'linje',guide:gx&&{x:gx.x,y:gx.y},guide2:gy&&{x:gy.x,y:gy.y}}}
 if(from&&!SNAP.grid){const v=V.sub(pm,from),L=d2rl(V.len(v));return{p:rp(V.add(from,V.mul(V.norm(v),L))),kind:'fri'}}
 return{p:d2rp(pm),kind:'fri'}}
// Avrunding av frie punkter og lengder: hele mm når du zoomer inn, ellers 5 eller 10 mm (rutenettet når det er på)
function d2Step(){if(SNAP.grid)return SNAP.step;return[1,5,10].find(g=>g*view.s>=1)||10}
function d2rl(L){const g=d2Step();return Math.round(L/g)*g}
function d2rp(p){const g=d2Step();return{x:Math.round(p.x/g)*g,y:Math.round(p.y/g)*g}}
// punktene i tegningen som hjelpelinjene kan gå fra: endepunkter, sentrum, festepunkter og punktene i det som tegnes (lagret med indeksen).
// Firkanten tar ikke med sitt eget første hjørne (på linje med det gir en flat firkant).
// Bare punktene som synes på skjermen, og ingen når over D2_EPMAX synes (tett tegning zoomet ut: hjelpelinjer til tilfeldige punkter ville overstyrt runde lengder).
const D2_EPMAX=2000;
function d2Eps(dw,exclude){const I=d2Index(dw);if(!I.eps){const o=[];for(const e of d2Shown(dw)){const P=e.kind==='line'||e.kind==='note'?[e.a,e.b]:e.kind==='pline'?e.pts:e.kind==='arc'?[e,...(q=>[q[0],q[q.length-1]])(d2ArcPts(e,e.r,(e.ang||0)*D2R,e.sw*D2R))]:[e];for(const q of P)o.push({x:q.x,y:q.y,id:e.id})}I.eps=o}
 const a=toM({x:0,y:CH}),b=toM({x:CW,y:0}),x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),y0=Math.min(a.y,b.y),y1=Math.max(a.y,b.y),out=[];
 for(const q of I.eps){if(q.x<x0||q.x>x1||q.y<y0||q.y>y1||(exclude&&exclude.has(q.id)))continue;out.push(q);if(out.length>D2_EPMAX)return[]}if(D2D&&isD2Tool(tool)&&tool!=='d2rect')out.push(...D2D.pts);return out}
// exclude fra snap() kommer som en liste: gjøres om til et Set én gang per liste (ikke ved hver musebevegelse)
let D2EXC={a:null,s:null};
function d2ExSet(a){if(!a||!a.length)return null;if(D2EXC.a!==a)D2EXC={a,s:new Set(a)};return D2EXC.s}

/* ---------- Tegning på skjermen ---------- */
function d2Dash(lt){const k=1/view.s;return lt==='dash'?[8*k,5*k]:lt==='dashdot'?[14*k,4*k,2*k,4*k]:[]}
// streken inn i en Path2D i mm (buer som ekte buer)
function d2AddPath(p,e){if(e.kind==='line'){p.moveTo(e.a.x,e.a.y);p.lineTo(e.b.x,e.b.y);return}
 if(e.kind==='note'){const A=d2Arrow(e);p.moveTo(e.b.x,e.b.y);p.lineTo(e.a.x,e.a.y);p.moveTo(A[0].x,A[0].y);p.lineTo(A[1].x,A[1].y);p.lineTo(A[2].x,A[2].y);p.closePath();return}
 if(e.kind==='pline'){const P=e.pts,n=P.length;p.moveTo(P[0].x,P[0].y);for(let i=0;i<(e.closed?n:n-1);i++){const a=P[i],b=P[(i+1)%n];if(a.bu&&V.dist(a,b)>0.01){const B=d2Bulge(a,b,a.bu);p.arc(B.c.x,B.c.y,B.r,B.a0,B.a0+B.sw,B.sw<0)}else p.lineTo(b.x,b.y)}if(e.closed)p.closePath();return}
 if(e.kind==='circle'){p.moveTo(e.x+e.r,e.y);p.arc(e.x,e.y,e.r,0,2*Math.PI);return}
 if(e.kind==='arc'){const a0=(e.ang||0)*D2R,a1=a0+e.sw*D2R;p.moveTo(e.x+e.r*Math.cos(a0),e.y+e.r*Math.sin(a0));p.arc(e.x,e.y,e.r,a0,a1,e.sw<0)}}
// strekene samlet per bredde og strektype (lagres til modellen eller tegningen endres: D2VER økes i changed())
let D2P={key:null,g:null},D2H={key:null,p:null};
// Rekkefølgen teller for fyll (en dekkende figur skjuler det som ligger under): strekene samles i løp, og hver figur med fyll står for seg mellom løpene.
// Gir {runs: [{g: Map (bredde|strektype → Path2D), arrows: Path2D med pilspissene, texts: tekster og merknader} eller {e, fill, hatch, edge}]}.
// Tekst og pilspisser står i løpet sitt, så en dekkende figur som ligger over, skjuler også dem.
function d2Paths(dw){const key=dw.id+'|'+D2VER;if(D2P.key===key&&D2P.arr===M.draw2d)return D2P.g;const runs=[],nw=()=>({g:new Map(),arrows:null,texts:[]});let cur=nw();
 const close=()=>{if(cur.g.size||cur.texts.length)runs.push(cur);cur=nw()};
 for(const e of M.draw2d){if(e.dwg!==dw.id)continue;const L=d2LayerOf(e,dw);if(!L.on)continue;if(e.kind==='text'){cur.texts.push(e);continue}const k=(e.w||L.w)+'|'+(e.lt||L.lt);
  if(e.kind==='note'){const A=d2Arrow(e),ar=cur.arrows||(cur.arrows=new Path2D());ar.moveTo(A[0].x,A[0].y);ar.lineTo(A[1].x,A[1].y);ar.lineTo(A[2].x,A[2].y);ar.closePath();cur.texts.push(e)}
  if(e.fill&&d2Fillable(e)){close();const f=new Path2D();d2AddPath(f,e);let h=null;
   runs.push({e,fill:f,hatch:h,k,edge:e.edge!==0});continue}
  let p=cur.g.get(k);if(!p)cur.g.set(k,p=new Path2D());d2AddPath(p,e)}
 close();D2P={key,g:{runs},arr:M.draw2d};return D2P.g}
function d2Stroke(k,p){const[w,lt]=k.split('|');ctx.lineWidth=(D2_PX[w]||1)/view.s;ctx.setLineDash(d2Dash(lt));ctx.stroke(p)}
// tekst i skjermpunkter (mindre enn 3 px vises ikke), også teksten i en merknad
function d2DrawText(t,col,alpha,dl){const px=t.h*view.s;if(px<3)return;const q=toS(dl?{x:t.x+dl.x,y:t.y+dl.y}:t);if(q.x<-2000||q.x>CW+2000||q.y<-2000||q.y>CH+2000)return;
 ctx.save();if(alpha)ctx.globalAlpha=alpha;ctx.translate(q.x,q.y);ctx.rotate(-(t.ang||0)*D2R);ctx.font=px+'px system-ui';ctx.textAlign={l:'left',c:'center',r:'right'}[t.al]||'left';ctx.textBaseline='alphabetic';ctx.fillStyle=col;String(t.s).split('\n').forEach((l,i)=>ctx.fillText(l,0,i*D2_LS*px));ctx.restore()}
function drawD2(){const dw=dwgCur();drawGrid();
 if(!dw){ctx.fillStyle=C.mute;ctx.font='14px system-ui';ctx.textAlign='center';ctx.fillText('Ingen 2D-tegning ennå. Lag en med «Ny 2D-tegning» i panelet til høyre.',CW/2,CH/2);ctx.textAlign='left';drawOverlays();hud();return}
 const sel=new Set(SEL),hv=hover&&hover.d2Id?new Set(d2Expand([hover.d2Id])):null;
 ctx.save();ctx.setTransform(dpr*view.s,0,0,-dpr*view.s,dpr*view.ox,dpr*view.oy);ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=C.ink;
 d2BgDraw(dw);
 const PS=d2Paths(dw);
 // tekst i skjermpunkter midt i løpene (transformasjonen til visningen tas av og på)
 const txt=r=>{if(!r.texts.length)return;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);for(const e of r.texts)d2DrawText(e.kind==='note'?d2NoteTxt(e):e,sel.has(e.id)||(hv&&hv.has(e.id))?C.red:C.ink);ctx.restore()};
 for(const r of PS.runs){if(r.g){ctx.strokeStyle=C.ink;for(const[k,p]of r.g)d2Stroke(k,p);if(r.arrows){ctx.fillStyle=C.ink;ctx.fill(r.arrows)}txt(r);continue}const e=r.e;
  if(e.fill==='solid'){ctx.fillStyle=e.fc||'#ffffff';ctx.fill(r.fill,'evenodd')}
  else{if(e.fc){ctx.save();ctx.globalAlpha=.12;ctx.fillStyle=e.fc;ctx.fill(r.fill,'evenodd');ctx.restore()}const sp=d2HatchSp(e);if(r.hsp!==sp){r.hatch=d2HatchPath(e,sp);r.hsp=sp}
   ctx.strokeStyle=e.fc||C.ink;ctx.setLineDash([]);ctx.lineWidth=(D2_PX.thin||1)/view.s;ctx.stroke(r.hatch)}
  if(r.edge){ctx.strokeStyle=C.ink;d2Stroke(r.k,r.fill)}}
 ctx.strokeStyle=C.ink;
 // valgt og under musa: rødt oppå (det valgte lagres til valget eller modellen endres)
 const hk=dw.id+'|'+D2VER+'|'+SEL.length+'|'+SEL[0]+'|'+SEL[SEL.length-1];
 if(D2H.key!==hk||D2H.sel!==SEL){const p=new Path2D();for(const e of M.draw2d)if(e.kind!=='text'&&sel.has(e.id)&&e.dwg===dw.id&&d2LayerOf(e,dw).on)d2AddPath(p,e);D2H={key:hk,sel:SEL,p}}
 ctx.setLineDash([]);ctx.strokeStyle=C.red;ctx.lineWidth=2.4/view.s;ctx.stroke(D2H.p);
 if(act&&act.copy&&act.dl){ctx.save();ctx.translate(act.dl.x,act.dl.y);ctx.setLineDash([6/view.s,4/view.s]);ctx.lineWidth=1.4/view.s;ctx.stroke(D2H.p);ctx.restore()}
 const pv=d2Preview();if(pv){const p=new Path2D();d2AddPath(p,pv);ctx.setLineDash([6/view.s,4/view.s]);ctx.strokeStyle=C.red;ctx.lineWidth=1.4/view.s;ctx.stroke(p);ctx.setLineDash([])}
 if(hv){const p=new Path2D();for(const id of hv){const e=d2Find(id);if(e&&e.kind!=='text'&&!sel.has(id))d2AddPath(p,e)}ctx.globalAlpha=.6;ctx.lineWidth=2/view.s;ctx.stroke(p);ctx.globalAlpha=1}
 ctx.restore();
 // kopien under Ctrl+M: teksten svakt der den havner
 if(act&&act.copy&&act.dl)for(const id of SEL){const e=d2Find(id);if(e&&e.dwg===dw.id&&(e.kind==='text'||e.kind==='note')&&d2LayerOf(e,dw).on)d2DrawText(e.kind==='note'?d2NoteTxt(e):e,C.red,.5,act.dl)}
 d2GripDraw();d2DrawMeasure()
 drawOverlays();hud()}
// zoom til alt i tegningen (F), uten å bygge 3D på nytt
function d2Fit(){let a={x:1e18,y:1e18},b={x:-1e18,y:-1e18};for(const e of d2Shown(dwgCur())){const q=d2BBox(e);a.x=Math.min(a.x,q.x0);a.y=Math.min(a.y,q.y0);b.x=Math.max(b.x,q.x1);b.y=Math.max(b.y,q.y1)}
 // bakgrunnen er med, så F viser planen også i en tom tegning
 const B=d2Bg(dwgCur());if(B)for(const c of B.grid.values())for(const q of c){a.x=Math.min(a.x,q.x);a.y=Math.min(a.y,q.y);b.x=Math.max(b.x,q.x);b.y=Math.max(b.y,q.y)}
 if(a.x>b.x){a={x:-5000,y:-5000};b={x:5000,y:5000}}const w=Math.max(1000,b.x-a.x),h=Math.max(1000,b.y-a.y);
 const L=CW>500?90:0,Rr=CW-L-PANEL_R>300?PANEL_R:0;view.s=Math.min((CW-L-Rr)/w,CH/h)*0.85;view.ox=(CW+L-Rr)/2-(a.x+w/2)*view.s;view.oy=CH/2+(a.y+h/2)*view.s;draw()}
// visningen huskes per tegning. Inn i 2D: planens visning lagres. Ut av 2D: tegningens lagres og planens hentes.
function d2ViewSwap(a,b){if((a==='d2')===(b==='d2'))return;
 if(a==='d2'){if(curDwg)D2VIEW[curDwg]={...view};if(D2VIEW._plan)Object.assign(view,D2VIEW._plan);else fit();if(!r3)r3=requestAnimationFrame(()=>{r3=0;build3D()})}
 else{D2VIEW._plan={...view};d2ViewLoad()}
 renderLevels();layoutUI(false)}
function d2ViewLoad(){const v=curDwg&&D2VIEW[curDwg];if(v)Object.assign(view,v);else d2Fit();draw()}
// bytt 2D-tegning (PgUp/PgDn, lista øverst, panelet)
function setDrawing(id){if(!DWG(id))return;if(act)cancelAct();d2Flush();lastOp=null;typed='';hover=null;if(mainView==='d2'&&curDwg&&curDwg!==id)D2VIEW[curDwg]={...view};const was=curDwg;curDwg=id;SEL=[];
 if(mainView==='d2'&&was!==id)d2ViewLoad();changed(false)}
function d2NewDrawing(){if(act)cancelAct();let id;try{id=run('addDrawing',{})}catch(e){return}if(mainView!=='d2')setMainView('d2');setDrawing(id);toast('Ny 2D-tegning: '+(DWG(id)?.name||''))}

/* ---------- Mus ---------- */
function d2Down(e,s,pm,mod){
 if(isD2Tool(tool)){d2DrawDown(s);return}
 if(tool==='move'){if(act){finishAct();return}if(!SEL.length){const id=hit2d(s);if(!id){drag={type:'pan',last:s};return}SEL=d2Expand([id])}
  // kopi: originalene står i ro og kan snappes til. Kopien vises rødt stiplet (drawD2) og lages med copy2d (d2FinishCopy).
  if(d2copy||mod){act={type:'move',ids:[...SEL],base:snap(s).p,copy:true,ex:[],skip:[]};changed(true);return}
  startMove(SEL,snap(s).p);changed(true);return}
 if(tool==='rotate'){if(act&&act.type==='rot'){finishAct();return}
  if(act&&act.type==='rotPick'){const ref=snap(s).p;if(V.dist(ref,act.pivot)<1)return;const A=act;act=null;startRot(A.ids,A.pivot,Math.atan2(ref.y-A.pivot.y,ref.x-A.pivot.x));changed(true);return}
  if(!SEL.length){const id=hit2d(s);if(!id){drag={type:'pan',last:s};return}SEL=d2Expand([id])}
  act={type:'rotPick',ids:[...SEL],pivot:snap(s).p};changed(true);return}
 // Velg: grepene på det valgte kan dras. Ellers: Shift veksler, Ctrl legger til, Shift+Ctrl tar bort. Hele gruppen følger med. Strekene flyttes med M.
 if(!mod&&!e.shiftKey){const g=d2GripAt(s);if(g){drag={type:'d2grip',s0:s,moved:false,...g};return}}
 const id=hit2d(s);
 if(id){const ids=d2Expand([id]),S=new Set(SEL),has=ids.every(x=>S.has(x)),I=new Set(ids);
  if(e.shiftKey&&mod)SEL=SEL.filter(x=>!I.has(x));else if(e.shiftKey)SEL=has?SEL.filter(x=>!I.has(x)):[...SEL,...ids.filter(x=>!S.has(x))];
  else if(mod)SEL=[...SEL,...ids.filter(x=>!S.has(x))];else if(!has)SEL=ids;
  changed(false);return}
 drag={type:'band',s0:s,s1:s,mode:e.shiftKey?(mod?'sub':'toggle'):(mod?'add':'replace'),base:[...SEL],moved:false}}
function d2Hover(s){if(tool==='select'){const g=d2GripAt(s);if(g){cv.style.cursor='move';hover={d2Id:g.id};return}cv.style.cursor='default';const id=hit2d(s);hover=id?{d2Id:id}:null}else hover=snap(s,isD2Tool(tool)?{from:d2SnapFrom()}:undefined)}
// kopien legges med forskyvningen (copy2d i ett angresteg). Originalen står.
function d2FinishCopy(A){const dl=A.dl||{x:0,y:0};if(V.len(dl)<0.5){toast('Kopieringen er avbrutt: kopien ville havnet oppå originalen. Flytt musa eller skriv en avstand neste gang.');changed(false);return}
 try{SEL=run('copy2d',{ids:A.ids,dx:r1(dl.x),dy:r1(dl.y)})}catch(e){}changed(false)}

/* ---------- Taster (før de vanlige hurtigtastene, etter vakten for drag) ---------- */
// Gir true når tasten er tatt her. V, A, F, Mellomrom, Esc, Delete, Enter, tall og piltaster går videre til de vanlige.
function d2Key(e,K,mod){
 if(drag&&drag.type==='d2grip'&&e.key==='Escape'){e.preventDefault();drag=null;hover=null;draw();return true}
 if(e.key==='PageUp'||e.key==='PageDown'){e.preventDefault();if(act)return true;const L=M.drawings,i=L.findIndex(d=>d.id===curDwg)+(e.key==='PageUp'?1:-1);if(L[i])setDrawing(L[i].id);return true}
 if(mod&&!e.altKey&&!e.shiftKey&&K==='m'){e.preventDefault();if(act)return true;d2CopyTool();return true}
 if(mod||e.altKey)return false;
 // mens du tegner: Enter (uten tall) avslutter, Esc avslutter eller avbryter, Backspace tar bort siste punkt
 if(D2D&&isD2Tool(tool)){if(e.key==='Enter'&&!typed){e.preventDefault();d2Enter();return true}if(e.key==='Escape'){e.preventDefault();typed='';d2Esc();return true}if(e.key==='Backspace'&&!typed){e.preventDefault();d2Back();return true}}
 if(e.key==='Tab'){if($('#props').contains(document.activeElement))return false;e.preventDefault();if(!act)d2Tab();return true}
 if(!/^[a-zæøå]$/.test(K)||['v','a','f'].includes(K))return false;
 e.preventDefault();if(K==='y')return true;
 if(act){toast('Fullfør flyttingen først (klikk eller Enter), eller avbryt med Esc');return true}
 if(K==='m'){if(tool!=='move'||d2copy)setTool('move');return true}
 if(K==='q'){if(tool!=='rotate')setTool('rotate');return true}
 if(K==='g'){if(e.shiftKey)d2Ungroup();else d2Group();return true}
 // tegneverktøyene: samme tast igjen beholder verktøyet og det som tegnes
 if(D2_TKEY[K]){if(!dwgCur()){toast('Lag en 2D-tegning først, med «Ny 2D-tegning» i panelet til høyre');return true}if(tool!==D2_TKEY[K])setTool(D2_TKEY[K]);return true}
 toast('Tasten brukes ikke i 2D-tegningen. L linje, K firkant, C sirkel, B bue, X tekst, M flytter, Ctrl+M kopierer, Q roterer, G grupperer. V går til planen, A til arket.',5000);return true}
function d2CopyTool(){setTool('move');d2copy=true;syncPal();renderProps();draw()}
function d2Group(){const ids=SEL.filter(id=>d2Find(id));if(ids.length<2){toast('Velg minst to streker for å gruppere');return}try{run('group2d',{ids});toast(`${fmt(ids.length)} streker er gruppert. Et klikk velger nå hele gruppen.`)}catch(e){}}
function d2Ungroup(){const ids=SEL.filter(id=>d2Find(id)?.grp);if(!ids.length){toast('Det valgte er ikke i en gruppe');return}try{run('ungroup2d',{ids});toast('Gruppen er løst opp')}catch(e){}}
function hud2d(ty,re){const dw=dwgCur();if(!dw)return'2D-tegning: ingen tegning ennå. Lag en med «Ny 2D-tegning» i panelet til høyre.';const n=SEL.length;
 if(isD2Tool(tool))return hud2dTool(ty);
 if(tool==='move'){const cp=act?act.copy:d2copy;return act?`${cp?'Kopierer':'Flytter'} <b>${fmt(act.dl?V.len(act.dl):0)}</b> mm${ty||' · skriv avstand og trykk Enter'} · Shift eller piltast låser retningen · klikk eller Enter plasserer, Esc eller høyreklikk avbryter`
  :n?`${cp?'Kopier':'Flytt'}: klikk et basispunkt for ${fmt(n)} ${n>1?'streker':'strek'}.${cp?'':' Ctrl+M kopierer i stedet.'}`:`${cp?'Kopier':'Flytt'}: klikk på en strek, og så basispunktet. Eller velg først.`}
 if(tool==='rotate')return act?(act.type==='rotPick'?'Klikk et referansepunkt som gir startretningen.':`Vinkel <b>${dec((act.ang||0)/D2R)}°</b> (15°-trinn, Shift gir 1°)${ty||' · skriv grader og trykk Enter'} · klikk for å plassere`):`Roter: klikk et dreiepunkt for ${n?fmt(n)+' valgte':'streken du klikker på'}.`;
 return(n?`<b>${fmt(n)}</b> ${n>1?'streker':'strek'} valgt. M flytter, Ctrl+M kopierer, Q roterer, G grupperer, Shift+G løser opp, Delete sletter.`
  :`2D-tegning <b>${esc(dw.name)}</b>. L linje, K firkant, C sirkel, B bue, X tekst. Klikk på en strek for å velge (en gruppe velges hel), dra for vindusvalg. Ctrl+A velger alt på synlige lag. PgUp/PgDn bytter tegning, F zoomer til alt.`)+re}

/* ---------- Panelet ---------- */
function panel2d(P){const dw=dwgCur();
 // mens noe flyttes, kopieres eller roteres: ingen knapper eller felt (de ville endret modellen midt i flyttingen)
 if(act){P.innerHTML=`<h2>2D-tegning</h2><p class="muted">Fullfør ${act.copy?'kopieringen':act.type==='move'?'flyttingen':'roteringen'} (klikk eller Enter), eller avbryt med Esc.</p>`;return}
 if(!dw){P.innerHTML=`<h2>2D-tegning</h2><p class="muted">Egne 2D-tegninger med linjer, polylinjer, sirkler, buer og tekst, uten kobling til etasjene. Gamle tegninger kan leses inn fra DXF og brukes som utgangspunkt.</p><div class="btns"><button data-a="d2new">Ny 2D-tegning</button><button data-a="d2imp" title="DXF-filen blir en ny 2D-tegning med strekene, lagene og blokkene (som grupper). DWG må lagres som DXF først.">Les inn DXF …</button></div>`;
  P.querySelector('[data-a=d2new]').onclick=e=>{e.currentTarget.blur();d2NewDrawing()};P.querySelector('[data-a=d2imp]').onclick=e=>{e.currentTarget.blur();d2ImportFile()};return}
 if(isD2Tool(tool))return panel2dTool(P,dw);
 const els=SEL.map(d2Find).filter(e=>e&&e.dwg===dw.id);
 if(els.length===1)return panel2dOne(P,els[0],dw);if(els.length)return panel2dMulti(P,els,dw);
 const cnt={},per={};for(const e of M.draw2d){per[e.dwg]=(per[e.dwg]||0)+1;if(e.dwg===dw.id)cnt[e.ly]=(cnt[e.ly]||0)+1}
 const sm='min-height:26px;padding:1px 4px;font-size:12px';
 P.innerHTML=`<h2>2D-tegning</h2><div class="row"><label>Navn</label><input data-f="name"></div>
 <div class="lay"><input type="checkbox" id="d2Sheet"${dw.sheet?' checked':''}><label for="d2Sheet">Med på tegningsarket</label></div>
 <div class="row"><label>Bakgrunn</label><select id="d2Bg" title="Planen for en etasje vises grått under strekene. Punktene fester seg til hjørnene i den, men den kan ikke endres her og kommer ikke på arket.">${opts({'':'Ingen',...Object.fromEntries(M.levels.map(l=>[l.id,'Planen, '+l.name]))},dw.bg?dw.bg.lvl:'')}</select></div>
 <h3>Tegninger</h3><table><tbody>${M.drawings.map(d=>`<tr${d.id===dw.id?' style="font-weight:650"':''}><td>${esc(d.name)}</td><td class="num">${fmt(per[d.id]||0)}</td><td class="num">${d.id===dw.id?'vises':`<button style="min-height:28px;padding:2px 8px" data-dgo="${esc(d.id)}">Vis</button>`}</td></tr>`).join('')}</tbody></table>
 <div class="btns"><button data-a="d2new">Ny 2D-tegning</button><button data-a="d2imp" title="DXF-filen blir en ny 2D-tegning med strekene, lagene og blokkene (som grupper). DWG må lagres som DXF først.">Les inn DXF …</button><button data-a="d2dxf" title="Tegningen som DXF i mm, 1:1, med koordinatene slik de er i tegningen">DXF 1:1</button><button class="danger" data-a="d2del">Slett ${esc(dw.name)}</button></div>
 <h3>Lag</h3><table><thead><tr><th title="Gjeldende lag: nye streker havner her">Gj.</th><th title="Vis laget">Vis</th><th>Navn</th><th>Bredde</th><th>Strek</th><th></th><th></th></tr></thead><tbody>
 ${Object.keys(dw.layers).map(n=>{const L=dw.layers[n],a=esc(n);return`<tr><td><input type="radio" name="d2cur" data-lcur="${a}"${dw.cur===n?' checked':''} aria-label="Gjeldende lag"></td><td><input type="checkbox" data-lon="${a}"${L.on?' checked':''} aria-label="Vis laget"></td>
  <td><input style="width:100%;${sm}" data-lname="${a}" value="${a}"${n==='0'?' disabled title="Laget 0 kan ikke få nytt navn"':''} aria-label="Navn på laget"></td><td><select style="${sm}" data-lw="${a}">${opts(D2_WN,L.w)}</select></td><td><select style="${sm}" data-llt="${a}">${opts(D2_LTN,L.lt)}</select></td>
  <td class="num">${fmt(cnt[n]||0)}</td><td>${n==='0'?'':`<button style="${sm}" data-ldel="${a}" title="Slett laget (strekene går til laget 0)">✕</button>`}</td></tr>`}).join('')}</tbody></table>
 <div class="row"><label>Nytt lag</label><input data-a="d2lnew" placeholder="Navn, så Enter"></div>
 <p class="muted">Gjeldende lag får nye streker. Streker på skjulte lag vises ikke og kan ikke velges. Sletter du et lag, går strekene til laget 0. Bytt tegning i lista øverst, eller med PgUp og PgDn.</p>`;
 bindForm(P,{name:dw.name},(path,v)=>run('updateDrawing',{id:dw.id,name:v}));
 const L=(c,f)=>P.querySelectorAll(`[${c}]`).forEach(i=>{const n=i.getAttribute(c);f(i,n)});
 const go=(a)=>{try{run('layer2d',{dwg:dw.id,...a})}catch(e){renderProps()}};
 L('data-lcur',(i,n)=>i.onchange=()=>{i.blur();try{run('updateDrawing',{id:dw.id,cur:n})}catch(e){renderProps()}});
 L('data-lon',(i,n)=>i.onchange=()=>{i.blur();go({name:n,on:i.checked?1:0})});
 L('data-lw',(i,n)=>i.onchange=()=>{i.blur();go({name:n,w:i.value})});
 L('data-llt',(i,n)=>i.onchange=()=>{i.blur();go({name:n,lt:i.value})});
 L('data-lname',(i,n)=>i.onchange=()=>{const v=i.value.trim();if(!v||v===n){i.value=n;return}go({name:n,rename:v})});
 L('data-ldel',(i,n)=>i.onclick=()=>{i.blur();go({name:n,del:1})});
 L('data-dgo',(i,n)=>i.onclick=()=>{i.blur();setDrawing(n)});
 const nl=P.querySelector('[data-a=d2lnew]');nl.onchange=()=>{const v=nl.value.trim();if(!v)return;if(d2HasLy(dw,v)){toast('Laget '+v+' finnes allerede');return}runBatch([['layer2d',{dwg:dw.id,name:v}],['updateDrawing',{id:dw.id,cur:v}]])};
 P.querySelector('[data-a=d2new]').onclick=e=>{e.currentTarget.blur();d2NewDrawing()};P.querySelector('[data-a=d2imp]').onclick=e=>{e.currentTarget.blur();d2ImportFile()};
 P.querySelector('#d2Bg').onchange=e=>{e.target.blur();try{run('updateDrawing',{id:dw.id,bg:e.target.value})}catch(er){renderProps()}};
 P.querySelector('#d2Sheet').onchange=e=>{e.target.blur();try{run('updateDrawing',{id:dw.id,sheet:e.target.checked?1:0})}catch(er){renderProps()}};
 P.querySelector('[data-a=d2dxf]').onclick=async e=>{e.currentTarget.blur();let t;try{t=draw2dDXF(dw.id)}catch(er){toast(er.message);return}if(await writeFile(dw.name+'.dxf',t,'application/dxf','.dxf',false))toast(dw.name+' eksportert som DXF (mm, 1:1)')};
 P.querySelector('[data-a=d2del]').onclick=e=>{e.currentTarget.blur();const n=per[dw.id]||0;if(confirm(`Slette 2D-tegningen ${dw.name}${n?` med ${fmt(n)} streker`:''}? Angre (Ctrl+Z) henter den tilbake.`))try{run('deleteDrawing',{id:dw.id})}catch(er){}}}
const d2LyOpts=(dw,cur,keep)=>(keep?'<option value="" selected>Uendret</option>':'')+opts(Object.fromEntries(Object.keys(dw.layers).map(k=>[k,k])),cur);
function d2Btns(n,grp){return`<div class="btns"><button data-a="mv">Flytt (M)</button><button data-a="cp">Kopier (Ctrl+M)</button><button data-a="rot">Roter (Q)</button>${n>1?'<button data-a="grp">Grupper (G)</button>':''}${grp?'<button data-a="ungrp">Løs opp gruppe (Shift+G)</button>':''}<button class="danger" data-a="del">Slett</button></div>`}
function d2BindBtns(P){const b=(a,f)=>{const x=P.querySelector(`[data-a=${a}]`);if(x)x.onclick=e=>{e.currentTarget.blur();f()}};
 b('mv',()=>setTool('move'));b('cp',d2CopyTool);b('rot',()=>setTool('rotate'));b('grp',d2Group);b('ungrp',d2Ungroup);b('del',()=>{try{run('delete',{ids:[...SEL]})}catch(e){}})}
function panel2dOne(P,e,dw){const k=e.kind,L=d2LayerOf(e,dw);
 const fromL=(names,cur)=>`<option value="">Fra laget (${esc(names[cur]).toLowerCase()})</option>`;
 const geo=k==='note'?`<div class="row"><label>Tekst</label><textarea data-f="s" rows="2"></textarea></div>`+rowN('Høyde (mm)','h')+rowN('Pilspiss x','a.x')+rowN('Pilspiss y','a.y')+rowN('Tekst x','b.x')+rowN('Tekst y','b.y')
  :k==='line'?rowN('Start x','a.x')+rowN('Start y','a.y')+rowN('Slutt x','b.x')+rowN('Slutt y','b.y')+rowN('Lengde (mm)','len')
  :k==='pline'?`<div class="row"><label>Punkter</label><span>${e.pts.length}</span></div><div class="row"><label>Lukket</label><input type="checkbox" data-f="closed"></div>`
  :k==='circle'?rowN('Senter x','x')+rowN('Senter y','y')+rowN('Radius (mm)','r')
  :k==='arc'?rowN('Senter x','x')+rowN('Senter y','y')+rowN('Radius (mm)','r')+rowN('Startvinkel (°)','ang',1)+rowN('Buevinkel (°)','sw',1)
  :`<div class="row"><label>Tekst</label><textarea data-f="s" rows="2"></textarea></div>`+rowN('x','x')+rowN('y','y')+rowN('Høyde (mm)','h')+rowN('Vinkel (°)','ang',1)+rowS('Justering','al',opts({l:'Venstre',c:'Midt',r:'Høyre'},e.al));
 P.innerHTML=`<h2>${D2_KN[k]}</h2>${rowS('Lag','ly',d2LyOpts(dw,e.ly))}
 ${k==='text'?'':rowS('Strektype','lt',fromL(D2_LTN,L.lt)+opts({dash:'Stiplet',dashdot:'Strekpunkt'},e.lt||''))+rowS('Bredde','w',fromL(D2_WN,L.w)+opts(D2_WN,e.w||''))}
 ${geo}${d2Fillable(e)?d2FillRows(e.fill,e.fc,e.edge,'d2e',e.hs):''}${e.grp?`<p class="muted">I gruppe ${esc(e.grp)}.</p>`:''}${d2Btns(1,!!e.grp)}
 <p class="muted">Mål i mm i tegningens egne koordinater. Vinkler i grader mot klokka, 0 = mot høyre.</p>`;
 const o={...e,lt:e.lt||'',w:e.w||''};if(k==='line')o.len=Math.round(V.dist(e.a,e.b)*10)/10;
 bindForm(P,o,(path,v)=>{if(path==='len'){need(v>0,'Lengden må være over 0');const d=V.norm(V.sub(e.b,e.a));return run('update2d',{id:e.id,b:rp(V.add(e.a,V.mul(d,v)))})}
  const[a,b]=path.split('.');run('update2d',{id:e.id,[a]:b?{...e[a],[b]:v}:v})});
 d2FillBind(P,'d2e',v=>{try{run('update2d',{id:e.id,...v})}catch(er){renderProps()}});
 d2BindBtns(P)}
function panel2dMulti(P,els,dw){const cnt={};els.forEach(e=>cnt[e.kind]=(cnt[e.kind]||0)+1);const G=new Set(els.map(e=>e.grp).filter(Boolean));
 P.innerHTML=`<h2>${fmt(els.length)} streker valgt</h2><table><tbody>${Object.entries(cnt).map(([k,n])=>`<tr><td>${D2_KN[k]}</td><td class="num">${fmt(n)}</td></tr>`).join('')}${G.size?`<tr><td>Grupper</td><td class="num">${G.size}</td></tr>`:''}</tbody></table>
 <h3>Endre alle</h3>${rowS('Lag','ly',d2LyOpts(dw,'',true))}${Object.keys(cnt).every(k=>k==='text')?'':rowS('Strektype','lt','<option value="__">Uendret</option><option value="">Fra laget</option>'+opts({dash:'Stiplet',dashdot:'Strekpunkt'},'__'))+rowS('Bredde','w','<option value="__">Uendret</option><option value="">Fra laget</option>'+opts(D2_WN,'__'))}
 ${d2Btns(els.length,G.size>0)}`;
 bindForm(P,{},(path,v)=>{if(v==='__'||(path==='ly'&&v===''))return;const L=els.filter(e=>e.kind!=='text'||path==='ly');runBatch(L.map(e=>['update2d',{id:e.id,[path]:v}]))});
 d2BindBtns(P)}

/* ---------- Romlig indeks (trinn 2b) ---------- */
// Rutenett over strekene i tegningen som vises (synlige lag), laget på nytt når modellen endres (D2VER). Brukes av treff og snapping.
let D2IX={key:null};
function d2BBox(e){const P=e.kind==='note'?[e.a,e.b,...d2TextBox(d2NoteTxt(e))]:e.kind==='line'?[e.a,e.b]:e.kind==='circle'?[{x:e.x-e.r,y:e.y-e.r},{x:e.x+e.r,y:e.y+e.r}]:d2Poly(e).pts;let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
 for(const p of P){if(p.x<x0)x0=p.x;if(p.y<y0)y0=p.y;if(p.x>x1)x1=p.x;if(p.y>y1)y1=p.y}return{x0,y0,x1,y1}}
function d2Index(dw){const key=dw.id+'|'+D2VER;if(D2IX.key===key&&D2IX.arr===M.draw2d)return D2IX;
 const els=d2Shown(dw),bbs=els.map(d2BBox);let X0=1e18,Y0=1e18,X1=-1e18,Y1=-1e18;for(const b of bbs){X0=Math.min(X0,b.x0);Y0=Math.min(Y0,b.y0);X1=Math.max(X1,b.x1);Y1=Math.max(Y1,b.y1)}
 const n=els.length,cell=n?Math.max(200,Math.sqrt(Math.max(1,(X1-X0)*(Y1-Y0))/n)*2):1000,g=new Map(),big=[];
 els.forEach((e,i)=>{const b=bbs[i],i0=Math.floor(b.x0/cell),i1=Math.floor(b.x1/cell),j0=Math.floor(b.y0/cell),j1=Math.floor(b.y1/cell);
  if((i1-i0+1)*(j1-j0+1)>64){big.push(e);return}for(let ii=i0;ii<=i1;ii++)for(let jj=j0;jj<=j1;jj++){const k=ii+','+jj;let a=g.get(k);if(!a)g.set(k,a=[]);a.push(e)}});
 D2IX={key,arr:M.draw2d,cell,g,big};return D2IX}
// strekene som kan ligge innen tol fra p (synlige lag i tegningen som vises), uten dubletter
function d2Near(dw,p,tol){const I=d2Index(dw),c=I.cell,out=new Set(I.big);
 for(let i=Math.floor((p.x-tol)/c);i<=Math.floor((p.x+tol)/c);i++)for(let j=Math.floor((p.y-tol)/c);j<=Math.floor((p.y+tol)/c);j++){const a=I.g.get(i+','+j);if(a)for(const e of a)out.add(e)}return out}
// de rette stykkene i en strek (linje, og polylinje uten bulge), til skjæring
function d2Segs(e){if(e.kind==='line'||e.kind==='note')return[[e.a,e.b]];if(e.kind!=='pline')return[];const P=e.pts,n=P.length,o=[];for(let i=0;i<(e.closed?n:n-1);i++)if(!P[i].bu)o.push([P[i],P[(i+1)%n]]);return o}
function d2SegX(a,b,c,d){const r=V.sub(b,a),s=V.sub(d,c),den=r.x*s.y-r.y*s.x;if(Math.abs(den)<1e-9)return null;const q=V.sub(c,a),t=(q.x*s.y-q.y*s.x)/den,u=(q.x*r.y-q.y*r.x)/den;
 return t>=-1e-9&&t<=1+1e-9&&u>=-1e-9&&u<=1+1e-9?V.add(a,V.mul(r,t)):null}
// nærmeste punkt på streken (på strek): linje, polylinje (også buene som punkter), sirkel og bue
function d2On(p,e){if(e.kind==='text')return null;if(e.kind==='circle'||e.kind==='arc'){const d=V.sub(p,e),L=V.len(d);if(L<1e-6)return null;const q=V.add(e,V.mul(d,e.r/L));return d2Dist(q,e)<0.5?q:null}
 if(e.kind==='line'||e.kind==='note'){const r=segDist(p,e.a,e.b);return V.add(e.a,V.mul(V.sub(e.b,e.a),r.t))}
 // polylinje: rette stykker på linjen, stykker med bulge på den ekte buen (innenfor buen, ellers nærmeste ende)
 const Q=e.pts,n=Q.length;let best=null,bd=1e18;const try_=q=>{const d=V.dist(p,q);if(d<bd){bd=d;best=q}};
 for(let i=0;i<(e.closed?n:n-1);i++){const a=Q[i],b=Q[(i+1)%n];
  if(!a.bu){const r=segDist(p,a,b);try_(V.add(a,V.mul(V.sub(b,a),r.t)));continue}
  const g=d2Bulge(a,b,a.bu),v=V.sub(p,g.c),L=V.len(v);let t=(Math.atan2(v.y,v.x)-g.a0)*Math.sign(g.sw);t=((t%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
  if(L>1e-6&&t<=Math.abs(g.sw))try_(V.add(g.c,V.mul(v,g.r/L)));else{try_(a);try_(b)}}
 return best}

/* ---------- Tegneverktøyene (trinn 2b) ---------- */
// L linje i kjede (Tab: polylinje), K firkant, C sirkel, B bue (tre punkter, Tab: senter, start og vinkel), X tekst.
// Skrevet tall og Enter: lengde i retningen musa peker (Shift eller piltast låser), firkant bredde;høyde, sirkel radius, bue med senter: buevinkelen.
const D2_TOOLS={d2line:'Linje',d2rect:'Firkant',d2circle:'Sirkel',d2arc:'Bue',d2text:'Tekst',d2note:'Merknad'},D2_TKEY={l:'d2line',k:'d2rect',c:'d2circle',b:'d2arc',x:'d2text',s:'d2note'};
// fill, fc og edge gjelder nye firkanter, sirkler og lukkede polylinjer (som Fyll på arket)
const D2T={pline:0,arcC:0,h:250,al:'l',fill:'',fc:'',edge:1,hs:''};
const d2FillArgs=()=>D2T.fill?{fill:D2T.fill,...(D2T.fc?{fc:D2T.fc}:{}),...(D2T.edge?{}:{edge:0}),...(D2T.fill==='hatch'&&D2T.hs?{hs:D2T.hs}:{})}:{};
// det som tegnes: pts er punktene som er klikket, back er linjene i kjeden (id og lengden på angre-lista rett etter)
let D2D=null;
const isD2Tool=t=>!!D2_TOOLS[t];
function d2From(){return D2D&&D2D.pts.length?D2D.pts[D2D.pts.length-1]:null}
// punktet snappingen regner rett vinkel og 45° fra: ingen for firkanten (sidene følger aksene) og punktet på buen, senteret for slutten av buen med senter
function d2SnapFrom(){if(!D2D||!D2D.pts.length)return null;if(tool==='d2rect')return null;if(tool==='d2arc'&&D2D.pts.length===2)return D2T.arcC?D2D.pts[0]:null;return d2From()}
// avslutter det som tegnes når verktøy, tegning eller visning byttes: polylinjen lagres (som med Enter), resten forkastes
function d2Flush(){if(D2D&&tool==='d2line'&&D2T.pline&&D2D.pts.length>=2&&dwgCur()){const d=D2D;D2D=null;typed='';d2Run('add2d',{kind:'pline',closed:false,pts:d.pts.map(p=>({x:p.x,y:p.y}))})}D2D=null}
function d2Run(cmd,a){try{return run(cmd,{dwg:curDwg,...a})}catch(e){return null}}
function d2Done(a){D2D=null;typed='';unlockArrow();d2Run('add2d',a);changed(false)}
function d2DrawDown(s){if(!dwgCur()){toast('Lag en 2D-tegning først, med «Ny 2D-tegning» i panelet til høyre');return}const r=snap(s,{from:d2SnapFrom()});d2Add(r.p,s)}
// neste punkt i verktøyet (fra klikk eller skrevet lengde)
function d2Add(p,s){const t=tool;
 if(t==='d2text'){d2TextAt(p);return}
 if(!D2D){D2D={pts:[p],back:[]};typed='';unlockArrow();draw();return}
 const P=D2D.pts,last=P[P.length-1];if(V.dist(p,last)<0.5)return;
 if(t==='d2line'){
  if(D2T.pline){if(P.length>=3&&V.dist(p,P[0])<0.5){d2FinishPline(true);return}P.push(p);unlockArrow();typed='';draw();return}
  const id=d2Run('add2d',{kind:'line',a:last,b:p});if(!id)return;D2D.back.push({id,h:hist.length});P.push(p);unlockArrow();typed='';changed(false);return}
 if(t==='d2rect'){const a=P[0];if(Math.abs(p.x-a.x)<1||Math.abs(p.y-a.y)<1){toast('Firkanten trenger både bredde og høyde');return}d2Done({kind:'pline',closed:true,pts:[a,{x:p.x,y:a.y},p,{x:a.x,y:p.y}],...d2FillArgs()});return}
 if(t==='d2circle'){const r=r1(V.dist(P[0],p));if(r<1)return;d2Done({kind:'circle',x:P[0].x,y:P[0].y,r,...d2FillArgs()});return}
 if(t==='d2note'){const a=P[0];D2D=null;typed='';unlockArrow();draw();d2NoteAt(a,p);return}
 if(t==='d2arc'){if(P.length===1){P.push(p);unlockArrow();typed='';draw();return}
  const g=d2ArcGeo(P[0],P[1],p);if(!g){toast(D2T.arcC?'Pek et annet sted enn startpunktet':'Punktene ligger på en linje. Klikk et punkt på buen, utenfor linjen.');return}d2Done({kind:'arc',...g})}}
// buen: tre punkter (start, slutt og et punkt på buen), eller med senter (senter, start = radius og startvinkel, og en retning for slutten, mot klokka)
function d2ArcGeo(a,b,c){const R=x=>Math.round(x*1000)/1000;
 if(D2T.arcC){const r=V.dist(a,b);if(r<1||V.dist(a,c)<1)return null;const a0=Math.atan2(b.y-a.y,b.x-a.x);let sw=(Math.atan2(c.y-a.y,c.x-a.x)-a0)/D2R;sw=((sw%360)+360)%360;if(sw<0.1||sw>359.9)return null;
  return{x:a.x,y:a.y,r:r1(r),ang:a0/D2R,sw}}
 const B=V.sub(b,a),Cc=V.sub(c,a),d=2*(B.x*Cc.y-B.y*Cc.x),lb=V.len(B),lc=V.len(Cc);if(lb<1||lc<1||V.dist(b,c)<1||Math.abs(d)/2/lb<1)return null;
 const b2=B.x*B.x+B.y*B.y,c2=Cc.x*Cc.x+Cc.y*Cc.y,o0=V.add(a,{x:(Cc.y*b2-B.y*c2)/d,y:(B.x*c2-Cc.x*b2)/d});
 // senteret rundes som i modellen (0,1 mm), og vinklene regnes fra det, så endepunktene treffer punktene det ble klikket på
 const o={x:r1(o0.x),y:r1(o0.y)},r=V.dist(o,a);
 const ang=q=>Math.atan2(q.y-o.y,q.x-o.x),N=x=>((x%(2*Math.PI))+2*Math.PI)%(2*Math.PI),A0=ang(a),sb=N(ang(b)-A0),sc=N(ang(c)-A0);
 let sw=(sc<sb?sb:sb-2*Math.PI)/D2R;if(Math.abs(sw)<0.1||Math.abs(sw)>359.9)return null;return{x:o.x,y:o.y,r:r1(r),ang:A0/D2R,sw}}
function d2FinishPline(closed){const P=D2D?D2D.pts:[];if(P.length<(closed?3:2)){D2D=null;draw();return}d2Done({kind:'pline',closed:!!closed,pts:P.map(p=>({x:p.x,y:p.y})),...(closed?d2FillArgs():{})})}
// Enter uten tall: polylinjen lagres åpen, linjekjeden avsluttes. Esc og høyreklikk: det samme, eller avbryt.
function d2Enter(){if(!D2D)return;if(tool==='d2line'&&D2T.pline){d2FinishPline(false);return}D2D=null;typed='';unlockArrow();draw()}
function d2Esc(){d2Enter()}
// Backspace og Ctrl+Z mens du tegner: siste punkt (i linjekjeden: siste linje, som angres)
function d2Back(){if(!D2D)return;const P=D2D.pts;typed='';unlockArrow();
 if(tool==='d2line'&&!D2T.pline&&D2D.back.length){const b=D2D.back.pop(),keep=D2D;if(hist.length===b.h){d2Back.busy=1;try{undo()}finally{d2Back.busy=0}}else d2Run('delete',{id:b.id});D2D=keep;P.pop();if(!P.length)D2D=null;changed(false);return}
 P.pop();if(!P.length)D2D=null;draw()}
function d2Dbl(){if(D2D&&isD2Tool(tool)){d2Enter();return}if(tool!=='select')return;const id=hit2d(mouseS),e=id&&d2Find(id);if(!e||(e.kind!=='text'&&e.kind!=='note'))return;SEL=[id];changed(false);
 const c=lastClient;textEd(c.x,c.y,e.kind==='note'?'Merknad':'Tekst',[{k:'s',label:'Tekst',v:e.s,multi:1},{k:'h',label:'Høyde (mm i tegningen)',v:e.h,num:1}],o=>run('update2d',{id,s:o.s,h:numIn(o.h)}))}
// skrevet tall og Enter
function d2ApplyTyped(){const raw=typed;typed='';if(!D2D||!D2D.pts.length){draw();return}const v=raw.split(';').map(x=>parseFloat(x.replace(',','.'))),L=v[0];if(!isFinite(L)){draw();return}
 const P=D2D.pts,last=P[P.length-1],m=hover&&hover.p?hover.p:mouseM;
 if(tool==='d2rect'){const a=P[0],w=v[0],h=v.length>1?v[1]:v[0];if(!(w>0&&h>0)){toast('Skriv bredde;høyde i mm, for eksempel 1200;900');draw();return}d2Add({x:r1(a.x+(m.x<a.x?-w:w)),y:r1(a.y+(m.y<a.y?-h:h))});return}
 if(tool==='d2circle'){if(!(L>0)){toast('Radius må være over 0');draw();return}d2Done({kind:'circle',x:P[0].x,y:P[0].y,r:r1(L),...d2FillArgs()});return}
 if(tool==='d2arc'&&P.length===2){if(!D2T.arcC){toast('Klikk et punkt på buen');draw();return}
  if(!(Math.abs(L)>=0.1&&Math.abs(L)<=359.9)){toast('Buevinkelen må være mellom 0,1 og 359,9 grader (negativ: med klokka)');draw();return}
  const c=P[0];d2Done({kind:'arc',x:c.x,y:c.y,r:r1(V.dist(c,P[1])),ang:Math.round(Math.atan2(P[1].y-c.y,P[1].x-c.x)/D2R*1000)/1000,sw:L});return}
 const w=V.sub(m,last),d=lockDir?V.mul(lockDir,V.dot(w,lockDir)<0?-1:1):V.len(w)<0.5?null:V.norm(w);
 if(!d){toast('Pek i retningen og skriv lengden');draw();return}if(!(L>0)){toast('Lengden må være over 0');draw();return}d2Add(rp(V.add(last,V.mul(d,L))))}
// tekst: vinduet for teksten der du klikker
function d2TextAt(p){const c=lastClient;textEd(c.x,c.y,'Ny tekst',[{k:'s',label:'Tekst',v:'',multi:1},{k:'h',label:'Høyde (mm i tegningen)',v:D2T.h,num:1}],o=>{const s=String(o.s||'').trim();if(!s)return;
 const h=numIn(o.h);if(!(h>0))throw new Error('Høyden må være over 0');D2T.h=h;d2Run('add2d',{kind:'text',x:p.x,y:p.y,s,h,al:D2T.al});changed(false)})}
// merknad: vinduet for teksten når pilen er tegnet (fra pilspissen a til teksten b)
function d2NoteAt(a,b){const c=lastClient;textEd(c.x,c.y,'Merknad',[{k:'s',label:'Tekst',v:'',multi:1},{k:'h',label:'Høyde (mm i tegningen)',v:D2T.h,num:1}],o=>{const s=String(o.s||'').trim();if(!s)return;
 const h=numIn(o.h);if(!(h>0))throw new Error('Høyden må være over 0');D2T.h=h;d2Run('add2d',{kind:'note',a,b,s,h});changed(false)})}
// Tab: linje eller polylinje, bue med tre punkter eller med senter
function d2Tab(){if(tool==='d2line'){const last=d2From();if(D2T.pline&&D2D&&D2D.pts.length>=2)d2FinishPline(false);D2T.pline=D2T.pline?0:1;D2D=last?{pts:[last],back:[]}:null;
  toast(D2T.pline?'Polylinje: én strek gjennom punktene. Enter avslutter, klikk på første punkt lukker. Tab: linjer':'Linjer: hver strek for seg. Tab: polylinje');renderProps();draw();return true}
 if(tool==='d2arc'){D2T.arcC=D2T.arcC?0:1;D2D=null;toast(D2T.arcC?'Bue med senter: klikk senter, så start (radius), så slutten (mot klokka) eller skriv buevinkelen. Tab: tre punkter':'Bue gjennom tre punkter: start, slutt og et punkt på buen. Tab: med senter');renderProps();draw();return true}
 return false}
// det som tegnes, som en midlertidig strek (vises rødt stiplet)
function d2Preview(){if(!D2D||!D2D.pts.length||!isD2Tool(tool))return null;const P=D2D.pts,m=hover&&hover.p?hover.p:null;if(!m)return null;const last=P[P.length-1];
 if(tool==='d2line')return D2T.pline?{kind:'pline',pts:[...P,m]}:{kind:'line',a:last,b:m};
 if(tool==='d2rect')return{kind:'pline',closed:true,pts:[P[0],{x:m.x,y:P[0].y},m,{x:P[0].x,y:m.y}]};
 if(tool==='d2circle')return V.dist(P[0],m)>=1?{kind:'circle',x:P[0].x,y:P[0].y,r:V.dist(P[0],m)}:null;
 if(tool==='d2note')return V.dist(P[0],m)>=1?{kind:'note',a:P[0],b:m,h:D2T.h}:null;
 if(tool==='d2arc'){if(P.length===1)return D2T.arcC?(V.dist(P[0],m)>=1?{kind:'circle',x:P[0].x,y:P[0].y,r:V.dist(P[0],m)}:null):{kind:'line',a:P[0],b:m};const g=d2ArcGeo(P[0],P[1],m);return g?{kind:'arc',...g}:{kind:'line',a:P[0],b:P[1]}}
 return null}
function hud2dTool(ty){const n=D2D?D2D.pts.length:0,t=tool;
 const msg=t==='d2line'?(D2T.pline?(n?`Polylinje, ${n} ${n>1?'punkter':'punkt'}: klikk neste punkt eller skriv lengden. Enter avslutter, klikk på første punkt lukker, Backspace tar bort siste punkt.`:'Polylinje: klikk første punkt. Tab: linjer hver for seg.')
   :(n?'Linje: klikk neste punkt eller skriv lengden og trykk Enter. Enter, Esc eller høyreklikk avslutter kjeden, Backspace angrer siste linje.':'Linje: klikk startpunktet. Tab: polylinje (én strek).'))
  :t==='d2rect'?(n?'Firkant: klikk det motsatte hjørnet, eller skriv bredde;høyde (ett tall gir kvadrat).':'Firkant: klikk første hjørne.')
  :t==='d2circle'?(n?'Sirkel: klikk et punkt på sirkelen, eller skriv radius.':'Sirkel: klikk midtpunktet.')
  :t==='d2arc'?(D2T.arcC?['Bue med senter: klikk senter.','Klikk startpunktet (gir radius og startvinkel), eller skriv radius.','Klikk der buen skal slutte (mot klokka), eller skriv buevinkelen i grader.'][n]:['Bue: klikk startpunktet. Tab: med senter.','Klikk sluttpunktet, eller skriv avstanden.','Klikk et punkt på buen.'][n])
  :t==='d2note'?(n?'Merknad: klikk der teksten skal stå, eller skriv lengden på pilen.':'Merknad: klikk der pilen skal peke.')
  :'Tekst: klikk der teksten skal stå (venstre ende av grunnlinjen).';
 const ms=d2Measure();return(ms?`<b>${ms}</b> · `:'')+msg+(n?' Shift eller piltast låser retningen.':'')+ty}
// målet på det som tegnes, i mm i tegningen (1:1): lengde og vinkel, bredde × høyde, radius
function d2Measure(){if(!D2D||!D2D.pts.length||!isD2Tool(tool)||!hover||!hover.p)return'';const P=D2D.pts,m=hover.p,l=P[P.length-1],f=x=>fmt(Math.round(x*10)/10).replace(/\s/g,' ');
 if(tool==='d2rect')return`${f(Math.abs(m.x-P[0].x))} × ${f(Math.abs(m.y-P[0].y))} mm`;if(tool==='d2circle')return`r ${f(V.dist(P[0],m))} mm`;
 if(tool==='d2arc'){if(D2T.arcC)return P.length===1?`r ${f(V.dist(P[0],m))} mm`:'';return P.length===1?`${f(V.dist(P[0],m))} mm`:''}
 const L=V.dist(l,m);if(L<0.5)return'';let a=Math.atan2(m.y-l.y,m.x-l.x)/D2R;if(a<0)a+=360;return`${f(L)} mm, ${Math.round(a*10)/10}°`}
// målet ved musa
function d2DrawMeasure(){const ms=d2Measure();if(!ms||!hover||!hover.p)return;const s=toS(hover.p);ctx.save();ctx.font='12px system-ui';const w=ctx.measureText(ms).width;
 ctx.fillStyle='rgba(255,255,255,.85)';ctx.fillRect(s.x+14,s.y+10,w+8,18);ctx.fillStyle=C.red;ctx.textBaseline='middle';ctx.fillText(ms,s.x+18,s.y+19);ctx.restore()}
// panelet mens et tegneverktøy er valgt: gjeldende lag og innstillingene for verktøyet
function panel2dTool(P,dw){const t=tool;
 P.innerHTML=`<h2>${D2_TOOLS[t]}</h2>${rowS('Lag for nye streker','cur',d2LyOpts(dw,dw.cur))}
 ${t==='d2line'?`<div class="row"><label>Type (Tab)</label><select id="d2tp">${opts({0:'Linjer, hver for seg',1:'Polylinje, én strek'},D2T.pline)}</select></div>`:''}
 ${t==='d2arc'?`<div class="row"><label>Måte (Tab)</label><select id="d2tp">${opts({0:'Tre punkter',1:'Senter, start og vinkel'},D2T.arcC)}</select></div>`:''}
 ${t==='d2text'||t==='d2note'?`<div class="row"><label>Høyde (mm)</label><input id="d2th" class="num" value="${D2T.h}"></div>`:''}${t==='d2text'?`<div class="row"><label>Justering</label><select id="d2ta">${opts({l:'Venstre',c:'Midt',r:'Høyre'},D2T.al)}</select></div>`:''}
 ${t==='d2rect'||t==='d2circle'||(t==='d2line'&&D2T.pline)?d2FillRows(D2T.fill,D2T.fc,D2T.edge,'d2n',D2T.hs)+(t==='d2line'?'<p class="muted">Fyllet gjelder polylinjer som lukkes.</p>':''):''}
 <p class="muted">${esc(hud2dTool('').replace(/<[^>]+>/g,''))}</p><p class="muted">Punktene fester seg til endepunkter, midtpunkter, sentrum, kvadranter, skjæringer og på streken (Snapp-menyen). Mål i mm i tegningen.</p>`;
 bindForm(P,{cur:dw.cur},(path,v)=>{try{run('updateDrawing',{id:dw.id,cur:v})}catch(e){renderProps()}});
 const tp=$('#d2tp');if(tp)tp.onchange=()=>{tp.blur();if(t==='d2line'?String(D2T.pline)!==tp.value:String(D2T.arcC)!==tp.value)d2Tab()};
 const th=$('#d2th');if(th)th.onchange=()=>{try{const h=numIn(th.value);if(h>0)D2T.h=h;else throw 0}catch(e){th.value=D2T.h}};
 const ta=$('#d2ta');if(ta)ta.onchange=()=>{ta.blur();D2T.al=ta.value};
 d2FillBind(P,'d2n',v=>{Object.assign(D2T,v);renderProps()})}
// Fyll, fyllfarge og kantlinje i panelet (som Fyll og Kantlinje på arket). pre skiller feltene for verktøyet og for streken som er valgt.
function d2FillRows(fill,fc,edge,pre,hs){fill=fill||'';const col=fc||(fill==='hatch'?'#000000':'#ffffff');
 return`<div class="row"><label>Fyll</label><select id="${pre}F">${opts(D2_FILLN,fill)}</select></div>`+(fill==='hatch'?`<div class="row"><label>Avstand (mm)</label><input id="${pre}H" class="num" inputmode="decimal" placeholder="lik på skjermen" value="${hs||''}" title="Avstand mellom strekene i skravuren, i mm i tegningen. Tom: lik avstand på skjermen uansett zoom."></div>`:'')+(fill?`<div class="row"><label>Farge</label><input type="color" id="${pre}C" value="${col}" aria-label="Fyllfarge"></div><div class="lay"><input type="checkbox" id="${pre}E"${edge===0||edge===false?'':' checked'}><label for="${pre}E">Kantlinje</label></div>`:'')}
function d2FillBind(P,pre,set){const f=P.querySelector('#'+pre+'F'),c=P.querySelector('#'+pre+'C'),e=P.querySelector('#'+pre+'E'),hi=P.querySelector('#'+pre+'H');
 if(hi){hi.onkeydown=ev=>{if(ev.key==='Enter')hi.blur()};hi.onchange=()=>{const t=hi.value.trim();if(t===''){set({hs:''});return}try{const v=numIn(t);if(!(v>=1))throw new Error('Avstanden må være minst 1 mm');set({hs:v})}catch(er){toast(er.message);renderProps()}}}
 if(f)f.onchange=()=>{f.blur();set({fill:f.value})};if(c)c.onchange=()=>set({fc:c.value});if(e)e.onchange=()=>{e.blur();set({edge:e.checked?1:0})}}

/* ---------- Grep på strekene (Velg) ---------- */
// Endene og nodene på det som er valgt (høyst D2_GMAX streker) kan dras med musa, med snapping som når du tegner.
// Linje og merknad: a og b. Polylinje: hvert punkt. Sirkel: sentrum (flytter) og kvadrantene (radius). Bue: sentrum, start og slutt (radius beholdes). Tekst: festepunktet.
const D2_GMAX=50;
function d2Grips(e){if(e.kind==='line'||e.kind==='note')return[{k:'a',p:e.a},{k:'b',p:e.b}];if(e.kind==='pline')return e.pts.map((q,i)=>({k:i,p:q}));
 if(e.kind==='circle')return[{k:'c',p:{x:e.x,y:e.y}},...[0,1,2,3].map(i=>({k:'r',p:{x:e.x+e.r*Math.cos(i*Math.PI/2),y:e.y+e.r*Math.sin(i*Math.PI/2)}}))];
 if(e.kind==='arc'){const q=d2ArcPts(e,e.r,(e.ang||0)*D2R,e.sw*D2R);return[{k:'c',p:{x:e.x,y:e.y}},{k:'s',p:q[0]},{k:'e',p:q[q.length-1]}]}
 return[{k:'c',p:{x:e.x,y:e.y}}]}
// punktet snappingen regner rett vinkel og hjelpelinjer fra mens grepet dras
function d2GripFrom(e,k){if(e.kind==='line'||e.kind==='note')return k==='a'?e.b:e.a;
 if(e.kind==='pline'){const P=e.pts,n=P.length;return k>0?P[k-1]:e.closed?P[n-1]:P[1]}
 if((e.kind==='circle'&&k==='r')||(e.kind==='arc'&&k!=='c'))return{x:e.x,y:e.y};return null}
// argumentene til update2d når grepet k slippes i p
function d2GripArgs(e,k,p){const P={x:p.x,y:p.y};if(e.kind==='line'||e.kind==='note')return{[k]:P};
 if(e.kind==='pline')return{pts:e.pts.map((q,i)=>i===k?{...q,...P}:{...q})};
 if(k==='c')return P;if(e.kind==='circle')return{r:r1(V.dist(e,p))};
 const N=x=>((x%360)+360)%360,A=Math.atan2(p.y-e.y,p.x-e.x)/D2R,a0=e.ang||0,a1=a0+e.sw;
 if(k==='s'){const sw=e.sw>0?N(a1-A):-N(A-a1);return{ang:N(A),sw}}const sw=e.sw>0?N(A-a0):-N(a0-A);return{sw}}
function d2GripAt(s){if(tool!=='select'||!SEL.length||SEL.length>D2_GMAX||act)return null;const dw=dwgCur();if(!dw)return null;let best=null,bd=7;
 for(const id of SEL){const e=d2Find(id);if(!e||e.dwg!==dw.id||!d2LayerOf(e,dw).on)continue;for(const g of d2Grips(e)){const d=V.dist(toS(g.p),s);if(d<bd){bd=d;best={id,k:g.k,p:g.p}}}}return best}
function d2GripMove(s){const D=drag;if(!D.moved){if(V.dist(s,D.s0)<3)return;D.moved=true}const e=d2Find(D.id);if(!e){drag=null;draw();return}
 const r=snap(s,{from:d2GripFrom(e,D.k),exclude:[e.id]});hover=r;D.to=r.p;draw()}
function d2GripEnd(D){const e=d2Find(D.id);hover=null;if(!D.moved||!D.to||!e){draw();return}try{run('update2d',{id:e.id,...d2GripArgs(e,D.k,D.to)})}catch(er){}changed(false)}
// det som dras: streken slik den blir (rødt stiplet), og grepene på det valgte (firkanter)
function d2GripDraw(){const dw=dwgCur();if(!dw)return;d2ClipDraw(dw);
 if(drag&&drag.type==='d2grip'&&drag.moved&&drag.to){const e=d2Find(drag.id);if(e){let n=null;try{n={...e,...d2GripArgs(e,drag.k,drag.to)}}catch(er){}
  if(n&&n.kind!=='text'&&(n.kind!=='circle'||n.r>0)){ctx.save();ctx.setTransform(dpr*view.s,0,0,-dpr*view.s,dpr*view.ox,dpr*view.oy);const p=new Path2D();d2AddPath(p,n);ctx.setLineDash([6/view.s,4/view.s]);ctx.strokeStyle=C.red;ctx.lineWidth=1.4/view.s;ctx.stroke(p);ctx.restore()}}}
 if(tool!=='select'||!SEL.length||SEL.length>D2_GMAX||act)return;ctx.save();ctx.lineWidth=1.2;ctx.strokeStyle=C.red;ctx.fillStyle='#fff';
 for(const id of SEL){const e=d2Find(id);if(!e||e.dwg!==dw.id||!d2LayerOf(e,dw).on)continue;for(const g of d2Grips(e)){const s=toS(g.p);ctx.fillRect(s.x-4,s.y-4,8,8);ctx.strokeRect(s.x-4,s.y-4,8,8)}}ctx.restore()}

/* ---------- Utsnitt av visningene på arket ---------- */
// Rammene til utsnittene som ligger på arket (stiplet, med tittelen), så man ser hva som vises hvor. Utsnittet velges på arket (Beskjær).
function d2ClipDraw(dw){if(!dw.sheet)return;ctx.save();ctx.lineWidth=1;ctx.font='12px system-ui';ctx.textAlign='left';ctx.textBaseline='bottom';ctx.strokeStyle=ctx.fillStyle=C.mute;
 for(const v of d2Views(dw)){const c=vpOf(v.vk).clip;if(!c)continue;const a=toS({x:c.x0,y:c.y1}),b=toS({x:c.x1,y:c.y0});
  ctx.setLineDash([8,5]);ctx.strokeRect(a.x+.5,a.y+.5,b.x-a.x,b.y-a.y);ctx.setLineDash([]);ctx.fillText(v.title,a.x+2,a.y-2)}
 ctx.restore()}

/* ---------- Planen som bakgrunn (trinn 4, 10. desember 2026) ---------- */
// dw.bg {lvl}: planen for etasjen (viewPlan med simple, som plan-DXF: bygningsdelene og romtekstene, uten mål) grått under strekene.
// Bufres til noe annet enn 2D-tegningene, påtegningen og arket endres (signaturen regnes bare når D2VER er ny). Punktene fester seg til hjørnene.
let D2BG={ver:-1,key:null};
const D2BG_SKIP=new Set(['draw2d','drawings','annots','sheet','d2seq']);
function d2Bg(dw){const lv=dw&&dw.bg&&dw.bg.lvl;if(!lv||!M.levels.some(l=>l.id===lv))return null;
 if(D2BG.ver!==D2VER||D2BG.lv!==lv){const sig=lv+'|'+JSON.stringify(M,(k,v)=>D2BG_SKIP.has(k)?undefined:v);D2BG.ver=D2VER;D2BG.lv=lv;
  if(sig!==D2BG.key){D2BG.key=sig;let L=[];try{L=viewPlan(100,true,lv)}catch(e){}D2BG.g=d2BgBuild(L)}}
 return D2BG.g}
function d2BgBuild(L){const line=new Path2D(),fill=new Path2D(),texts=[],cell=500,grid=new Map(),add=p=>{const k=Math.floor(p[0]/cell)+','+Math.floor(p[1]/cell);let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push({x:p[0],y:p[1]})};
 for(const it of L){if(it.t==='l'){line.moveTo(...it.a);line.lineTo(...it.b);add(it.a);add(it.b);continue}
  if(it.t==='t'){texts.push({x:it.p[0],y:it.p[1],s:it.s,h:it.h,ang:it.ang||0,al:it.al});continue}
  if(it.t!=='p')continue;for(const r of it.rings){if(r.length<2)continue;const f=it.fill&&!it.cover&&!it.open,P=it.w||!f?line:null;
   if(f){fill.moveTo(...r[0]);for(const q of r.slice(1))fill.lineTo(...q);fill.closePath()}
   if(P){P.moveTo(...r[0]);for(const q of r.slice(1))P.lineTo(...q);if(!it.open)P.closePath()}if(!it.hatch)r.forEach(add)}}
 return{line,fill,texts,grid,cell}}
// hjørnene i bakgrunnen innen tol fra p
function d2BgNear(dw,p,tol){const B=d2Bg(dw);if(!B)return[];const c=B.cell,out=[],nc=(2*tol/c+2)**2;
 // zoomet langt ut: flere ruter enn det finnes, så gå gjennom punktene i stedet
 if(nc>B.grid.size){for(const a of B.grid.values())for(const q of a)if(Math.abs(q.x-p.x)<=tol&&Math.abs(q.y-p.y)<=tol)out.push(q);return out}
 for(let i=Math.floor((p.x-tol)/c);i<=Math.floor((p.x+tol)/c);i++)for(let j=Math.floor((p.y-tol)/c);j<=Math.floor((p.y+tol)/c);j++){const a=B.grid.get(i+','+j);if(a)out.push(...a)}return out}
// tegnes i mm (transformasjonen til visningen er satt), teksten i skjermpunkter
function d2BgDraw(dw){const B=d2Bg(dw);if(!B)return;ctx.save();ctx.fillStyle=C.mute;ctx.globalAlpha=0.18;ctx.fill(B.fill,'evenodd');
 ctx.globalAlpha=0.55;ctx.strokeStyle=C.mute;ctx.lineWidth=1/view.s;ctx.setLineDash([]);ctx.stroke(B.line);ctx.restore();
 if(B.texts.length){ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);for(const t of B.texts)d2DrawText(t,C.mute,0.7);ctx.restore()}}

/* ---------- Les inn DXF (trinn 5) ---------- */
// Velg fil, les bytene (tegnsettet med dxfDecode), lag tegningen (d2ImportDXF, ett angresteg) og vis den. Det som ikke ble lest, telles i meldingen.
const D2_SKIPN={HATCH:'skravurer',SOLID:'fylte trekanter',ELLIPSE:'ellipser',SPLINE:'splines',ATTRIB:'attributter',POINT:'punkter','3DFACE':'3D-flater',INSERT:'blokker',DIMENSION:'mål'};
function d2ImportFile(){const inp=document.createElement('input');inp.type='file';inp.accept='.dxf';
 inp.onchange=async()=>{const f=inp.files[0];if(!f)return;try{const r=d2ImportDXF(dxfDecode(new Uint8Array(await f.arrayBuffer())),f.name.replace(/\.dxf$/i,''));d2ImportShow(r)}catch(er){toast('Kunne ikke lese DXF: '+er.message,6000)}};inp.click()}
function d2ImportShow(r){if(act)cancelAct();setMainView('d2');setDrawing(r.id);SEL=[];d2Fit();renderProps();
 const sk=Object.entries(r.skip).map(([t,n])=>`${fmt(n)} ${D2_SKIPN[t]||t}`).join(', ');
 toast(`Lest inn ${fmt(r.n)} streker i ${Object.keys(DWG(r.id).layers).length} lag. Tegningen er ikke på tegningsarket før du krysser av for det.${sk?' Ikke lest: '+sk+'.':''}`,8000)}

