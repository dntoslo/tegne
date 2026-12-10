/* ================= Møbelbibliotek: hytteinventar og sanitær =================
 Hvert møbel har lokale koordinater med origo i midten: x langs bredden (w), y langs dybden (d), +y er baksiden (mot veggen).
 sym(w,d) gir plansymbolet som streker [{p:[[x,y]...],c:lukket,dash}], box(w,d,h) gir enkle 3D-bokser [x0,y0,z0,x1,y1,z1].
 Bare deklarasjoner her: filen lastes før 02_core.js. */
const FR_=(x0,y0,x1,y1,dash)=>({p:[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],c:true,dash});
const FC_=(cx,cy,rx,ry=rx,n=24)=>({p:Array.from({length:n},(_,i)=>[cx+Math.cos(i/n*2*Math.PI)*rx,cy+Math.sin(i/n*2*Math.PI)*ry]),c:true});
const FL_=(x0,y0,x1,y1,dash)=>({p:[[x0,y0],[x1,y1]],c:false,dash});
// seng: omriss, pute ved hodeenden (+y), bretten på dyna. levels>1 gir stiplet innfelt omriss for hver køye over.
function bedSym(w,d,levels=1,pillows=1){const a=w/2,b=d/2,o=[FR_(-a,-b,a,b)],pw=(w-80*(pillows+1))/pillows;
 for(let i=0;i<pillows;i++){const x0=-a+80+i*(pw+80);o.push(FR_(x0,b-80-320,x0+pw,b-80))}
 o.push(FL_(-a,b-560,a,b-560),FL_(a-Math.min(300,w*0.35),b-560,a,b-860));
 for(let i=1;i<levels;i++)o.push(FR_(-a+40*i,-b+40*i,a-40*i,b-40*i,'dash'));return o}
function bedBox(w,d,h,levels){const out=[],a=w/2,b=d/2,p=60,zs=levels===1?[250]:levels===2?[300,1300]:[250,1000,1750];
 for(const z of zs)out.push([-a,-b,z,a,b,z+200]);if(levels>1)for(const[x,y]of[[-a,-b],[a-p,-b],[-a,b-p],[a-p,b-p]])out.push([x,y,0,x+p,y+p,h]);
 else out.push([-a,-b,0,a,b,250]);return out}
function tableBox(w,d,h){const a=w/2,b=d/2,l=60,i=80;return[[-a,-b,h-40,a,b,h],...[[-a+i,-b+i],[a-i-l,-b+i],[-a+i,b-i-l],[a-i-l,b-i-l]].map(([x,y])=>[x,y,0,x+l,y+l,h-40])]}
const FURN={
 koye2:{name:'Køye, 2 høyder',cat:'Hytteinventar',w:800,d:2000,h:1700,ifc:['IfcFurniture','BED'],sym:(w,d)=>bedSym(w,d,2),box:(w,d,h)=>bedBox(w,d,h,2)},
 koye3:{name:'Køye, 3 høyder',cat:'Hytteinventar',w:800,d:2000,h:2300,ifc:['IfcFurniture','BED'],sym:(w,d)=>bedSym(w,d,3),box:(w,d,h)=>bedBox(w,d,h,3)},
 familiekoye:{name:'Familiekøye (dobbel nede, enkel oppe)',cat:'Hytteinventar',w:1400,d:2000,h:1700,ifc:['IfcFurniture','BED'],sym:(w,d)=>[...bedSym(w,d,1,2),FR_(-w/2+40,-d/2+40,-w/2+840,d/2-40,'dash')],box:(w,d,h)=>[...bedBox(w,d,h,2).filter(b=>b[2]<1000||b[0]<-w/2+900)]},
 seng1:{name:'Enkeltseng',cat:'Hytteinventar',w:900,d:2000,h:450,ifc:['IfcFurniture','BED'],sym:(w,d)=>bedSym(w,d,1),box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]},
 seng2:{name:'Dobbeltseng',cat:'Hytteinventar',w:1500,d:2000,h:450,ifc:['IfcFurniture','BED'],sym:(w,d)=>bedSym(w,d,1,2),box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]},
 bord4:{name:'Spisebord, 4 personer',cat:'Hytteinventar',w:1200,d:800,h:720,ifc:['IfcFurniture','TABLE'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2)],box:tableBox},
 bord6:{name:'Spisebord, 6 personer',cat:'Hytteinventar',w:1800,d:900,h:720,ifc:['IfcFurniture','TABLE'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2)],box:tableBox},
 bord8:{name:'Spisebord, 8 personer',cat:'Hytteinventar',w:2400,d:900,h:720,ifc:['IfcFurniture','TABLE'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2)],box:tableBox},
 benk:{name:'Benk',cat:'Hytteinventar',w:1800,d:400,h:450,ifc:['IfcFurniture','USERDEFINED'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2)],box:(w,d,h)=>[[-w/2,-d/2,h-50,w/2,d/2,h],[-w/2+60,-d/2+20,0,-w/2+100,d/2-20,h-50],[w/2-100,-d/2+20,0,w/2-60,d/2-20,h-50]]},
 stol:{name:'Stol',cat:'Hytteinventar',w:450,d:450,h:900,ifc:['IfcFurniture','CHAIR'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FL_(-w/2,d/2-60,w/2,d/2-60)],box:(w,d,h)=>[[-w/2,-d/2,420,w/2,d/2,460],[-w/2,d/2-40,460,w/2,d/2,h],...[[-w/2,-d/2],[w/2-40,-d/2],[-w/2,d/2-40],[w/2-40,d/2-40]].map(([x,y])=>[x,y,0,x+40,y+40,420])]},
 // Mål fra Jøtuls produktside for F 602 ECO (høyde 637, bredde 320, dybde 540). Røykrør og sikkerhetsavstander er ikke tegnet: kontroller mot monteringsanvisningen.
 jotul602:{name:'Vedovn Jøtul F 602',cat:'Hytteinventar',w:320,d:540,h:637,ifc:['IfcFurniture','USERDEFINED'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FL_(-w/2+30,-d/2+40,w/2-30,-d/2+40),FC_(0,d/8,w/4)],
  box:(w,d,h)=>[[-w/2,-d/2,120,w/2,d/2,h],...[[-w/2+20,-d/2+30],[w/2-60,-d/2+30],[-w/2+20,d/2-70],[w/2-60,d/2-70]].map(([x,y])=>[x,y,0,x+40,y+40,120])]},
 vedovn:{name:'Vedovn (generell)',cat:'Hytteinventar',w:500,d:450,h:800,ifc:['IfcFurniture','USERDEFINED'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FC_(0,d/2-110,75),FL_(-w/2+60,-d/2+40,w/2-60,-d/2+40)],box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]},
 vedkasse:{name:'Vedkasse',cat:'Hytteinventar',w:800,d:500,h:600,ifc:['IfcFurniture','USERDEFINED'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FL_(-w/2,-d/2,w/2,d/2)],box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]},
 kjokken:{name:'Kjøkkenbenk',cat:'Hytteinventar',w:1800,d:600,h:900,ifc:['IfcFurniture','USERDEFINED'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FL_(-w/2,-d/2+50,w/2,-d/2+50)],box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]},
 kjokkenkum:{name:'Kjøkkenbenk med oppvaskkum',cat:'Hytteinventar',w:1800,d:600,h:900,ifc:['IfcFurniture','USERDEFINED'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FL_(-w/2,-d/2+50,w/2,-d/2+50),FR_(w/2-700,-d/2+100,w/2-200,d/2-100),FC_(w/2-450,0,25)],box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]},
 gassbluss:{name:'Gassbluss/komfyr',cat:'Hytteinventar',w:600,d:600,h:850,ifc:['IfcFurniture','USERDEFINED'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([i,j])=>FC_(i*w/4.5,j*d/4.5,Math.min(w,d)/7))],box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]},
 skap:{name:'Klesskap',cat:'Hytteinventar',w:1000,d:600,h:2000,ifc:['IfcFurniture','USERDEFINED'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FL_(-w/2,-d/2,w/2,d/2),FL_(-w/2,d/2,w/2,-d/2)],box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]},
 hylle:{name:'Hylle/reol',cat:'Hytteinventar',w:1000,d:300,h:1800,ifc:['IfcFurniture','SHELF'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FL_(-w/2,0,w/2,0)],box:(w,d,h)=>[[-w/2,-d/2,0,-w/2+20,d/2,h],[w/2-20,-d/2,0,w/2,d/2,h],...[0,1,2,3,4].map(i=>[-w/2,-d/2,i*(h-20)/4,w/2,d/2,i*(h-20)/4+20])]},
 wc:{name:'Toalett (WC)',cat:'Sanitær',w:400,d:700,h:800,ifc:['IfcSanitaryTerminal','TOILETPAN'],sym:(w,d)=>[FR_(-w/2,d/2-180,w/2,d/2),FC_(0,-90,w*0.42,(d-180)/2-20)],box:(w,d,h)=>[[-w/2,d/2-180,0,w/2,d/2,h],[-w*0.42,-d/2,0,w*0.42,d/2-180,400]]},
 torrklosett:{name:'Tørrklosett',cat:'Sanitær',w:600,d:800,h:450,ifc:['IfcSanitaryTerminal','TOILETPAN'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FC_(0,-d/10,w*0.25,d*0.22)],box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]},
 servant:{name:'Servant',cat:'Sanitær',w:550,d:450,h:850,ifc:['IfcSanitaryTerminal','WASHHANDBASIN'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FC_(0,-d/12,w*0.36,d*0.3)],box:(w,d,h)=>[[-w/2,-d/2,h-150,w/2,d/2,h],[-w/6,d/2-150,0,w/6,d/2,h-150]]},
 dusj:{name:'Dusj',cat:'Sanitær',w:900,d:900,h:50,ifc:['IfcSanitaryTerminal','SHOWER'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FL_(-w/2,-d/2,w/2,d/2),FL_(-w/2,d/2,w/2,-d/2),FC_(0,0,40)],box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]},
 // Eget møbel (9. desember 2026): formen ligger på møbelet (shape), se furnLocal. sym og box brukes ikke (plan og 3D tegner omrisset).
 egen:{name:'Eget møbel',cat:'Eget møbel',w:1000,d:600,h:750,ifc:['IfcFurniture','USERDEFINED'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2)],box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]}};
// galleriet og lista: bibliotekets kategorier (egne møbler har egen rad med formene)
const FURN_CATS=['Hytteinventar','Sanitær'];
/* Eget møbel: shape rect (w × d), oval (rund når w = d) eller poly (fri form: loc = hjørnene i lokale koordinater, mot klokka, midt i boksen w × d).
 Valgfritt på alle møbler: name (eget navn), label (navnet i planen og på arket, 1/0, uten: på for egne møbler), z (høyde over gulvet), color (3D).
 Høyden h er fra z og opp. Standardmål for formene i FURN_SHAPE_DEF. */
const FURN_SHAPES={rect:'Rektangel',oval:'Rund eller oval',poly:'Fri form'};
const FURN_SHAPE_DEF={rect:{w:1000,d:600,h:750},oval:{w:800,d:800,h:750},poly:{w:1000,d:600,h:750}};
const FURN_COLOR='#b48c5c',FURN_COLOR_SAN='#ecebe6';
const furnShapeOf=f=>f.type!=='egen'?'':FURN_SHAPES[f.shape]?f.shape:'rect';
// Omrisset i lokale koordinater [[x,y]...] mot klokka (bibliotekets møbler: boksen w × d)
function furnLocal(f){const a=f.w/2,b=f.d/2,k=furnShapeOf(f);if(k==='oval')return FC_(0,0,a,b,32).p;
 if(k==='poly'&&Array.isArray(f.loc)&&f.loc.length>=3)return f.loc.map(p=>[p.x,p.y]);return[[-a,-b],[a,-b],[a,b],[-a,b]]}
// Navnet: eget navn, ellers navnet på typen. Vises i planen når label er på (standard for egne møbler).
const furnName=f=>{const n=f.name==null?'':String(f.name).trim();return n||(FURN[f.type]?FURN[f.type].name:'Møbel')};
const furnLabelOn=f=>f.label!=null&&f.label!==''?!!+f.label:f.type==='egen';
// Vinkelen på navnet: følger møbelet, men står aldri på hodet
const furnLabelAng=f=>{let a=(((+f.ang||0)%360)+360)%360;if(a>90.001&&a<=270.001)a-=180;return a};
const furnColor=f=>f.color||(FURN[f.type]&&FURN[f.type].cat==='Sanitær'?FURN_COLOR_SAN:FURN_COLOR);
const r2_=v=>Math.round(v*100)/100;
// Fri form fra hjørner i planen (globale punkter): dreiningen beholdes, midtpunktet blir midt i boksen, w og d boksens mål
function furnFromPts(f,P){const A=-(+f.ang||0)*Math.PI/180,c=Math.cos(A),s=Math.sin(A),o=P[0];
 const L=P.map(p=>{const dx=p.x-o.x,dy=p.y-o.y;return{x:dx*c-dy*s,y:dx*s+dy*c}}),xs=L.map(p=>p.x),ys=L.map(p=>p.y);
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),cx=(x0+x1)/2,cy=(y0+y1)/2,g=furnTf({x:o.x,y:o.y,ang:f.ang})([cx,cy]);
 f.x=r2_(g.x);f.y=r2_(g.y);f.w=r2_(x1-x0);f.d=r2_(y1-y0);f.loc=ccw(L.map(p=>({x:r2_(p.x-cx),y:r2_(p.y-cy)})));f.shape='poly'}
// Kontroll av hjørnene til en fri form (globale punkter): minst 3, areal, krysser ikke seg selv
function furnPtsOk(P){need(Array.isArray(P)&&P.every(isPt),'pts må være en liste med punkter {x, y} i mm');const Q=shapeClean(P.map(p=>({x:+p.x,y:+p.y})),true);
 need(Q.length>=3,'En fri form trenger minst 3 hjørner');need(!shapeSelfX(Q,true),'Omrisset kan ikke krysse seg selv');need(ringArea(Q)>=1e4,'Møbelet har ikke noe areal');return Q}
// Grepene (0296_grip.js) skriver hjørnene: et rektangel som fortsatt er et rektangel i møbelets retning, forblir rektangel
// (toleransen tåler at hjørnene på et dreid møbel er avrundet til 0,1 mm)
function furnWrite(f,P){const wasRect=furnShapeOf(f)==='rect';if(wasRect&&P.length===4){const g={...f};furnFromPts(g,P);const L=g.loc;
  if(L.every((p,i)=>{const q=L[(i+1)%4];return Math.abs(p.x-q.x)<0.25||Math.abs(p.y-q.y)<0.25})){f.x=g.x;f.y=g.y;f.w=g.w;f.d=g.d;f.shape='rect';delete f.loc;return}}
 furnFromPts(f,P)}
// Kanten i → i+1 på et rektangel flyttet d mm utover, regnet i møbelets egne koordinater (hjørnene i planen, uten avrunding)
function furnEdge(f,P,i,d){const A=(+f.ang||0)*Math.PI/180,c=Math.cos(A),s=Math.sin(A),L=P.map(p=>{const dx=p.x-f.x,dy=p.y-f.y;return{x:dx*c+dy*s,y:-dx*s+dy*c}});
 const xs=L.map(p=>p.x),ys=L.map(p=>p.y);let x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);const X0=x0,X1=x1,Y0=y0,Y1=y1;
 const p=L[i],q=L[(i+1)%4],e={x:q.x-p.x,y:q.y-p.y},n={x:e.y,y:-e.x};
 if(Math.abs(n.x)>=Math.abs(n.y)){if(n.x>0)x1+=d;else x0-=d}else{if(n.y>0)y1+=d;else y0-=d}
 return L.map(p=>{const x=Math.abs(p.x-X0)<=Math.abs(p.x-X1)?x0:x1,y=Math.abs(p.y-Y0)<=Math.abs(p.y-Y1)?y0:y1;return{x:f.x+x*c-y*s,y:f.y+x*s+y*c}})}
// Lokale -> globale koordinater for et møbel
// Navnet i planen: midt i møbelet, eller flyttet (lab, mm i møbelets egne koordinater, så det følger med når møbelet dreies)
function furnLabelAt(f){return f.lab?furnTf(f)([+f.lab.x,+f.lab.y]):{x:f.x,y:f.y}}
// Et punkt i planen som lab for møbelet (motsatt av furnTf)
function furnLabFor(f,p){const a=(f.ang||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),dx=p.x-f.x,dy=p.y-f.y;return{x:r1(dx*c+dy*s),y:r1(-dx*s+dy*c)}}
function furnTf(f){const a=(f.ang||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return([x,y])=>({x:f.x+x*c-y*s,y:f.y+x*s+y*c})}
function furnPolys(f){const L=FURN[f.type];if(!L)return[];const tf=furnTf(f);if(f.type==='egen')return[{pts:furnLocal(f).map(tf),closed:true}];return L.sym(f.w,f.d).map(q=>({pts:q.p.map(tf),closed:q.c,dash:q.dash}))}
function furnRect(f){const tf=furnTf(f),a=f.w/2,b=f.d/2;return[[-a,-b],[a,-b],[a,b],[-a,b]].map(tf)}
// Omrisset i planen (treff, markering): boksen, eller formen til et eget møbel
const furnShape=f=>furnLocal(f).map(furnTf(f));
// Plassering inntil en vegg: baksiden (+y) mot veggflaten, møbelet inn i rommet
function furnAtWall(p,w0,d0,maxGap=500){let best=null,bd=maxGap;
 for(const w of M.walls){if(!onLvl(w))continue;const L=wlen(w);if(L<1)continue;const dd=wdir(w),n=V.perp(dd),v=V.sub(p,w.a),s=V.dot(v,dd),h=V.dot(v,n),t=T(w).t/2,gap=Math.abs(h)-t;
  if(s<0||s>L||gap<-1||gap>bd)continue;bd=gap;const side=h>=0?1:-1,Y=V.mul(n,-side),X={x:Y.y,y:-Y.x},face=V.add(V.add(w.a,V.mul(dd,s)),V.mul(n,side*t));
  best={x:r1(face.x+n.x*side*d0/2),y:r1(face.y+n.y*side*d0/2),ang:r1(Math.atan2(X.y,X.x)*180/Math.PI)}}
 return best}

// Veggen baksiden står inntil: midt på baksiden innen tol mm fra veggflaten, på samme side av veggen som møbelet.
// par: baksiden må også ligge parallelt med veggen. Gir {w, offset (fra veggens a), side (1 = venstre side av a → b)} eller null.
function furnBackWall(f,tol=5,par=false){const tf=furnTf(f),bk=tf([0,f.d/2]),cn=tf([0,0]),Y=V.sub(bk,cn),yl=V.len(Y);
 for(const w of M.walls){if(lvlOf(w)!==lvlOf(f)||wlen(w)<1)continue;const dd=wdir(w),n=V.perp(dd),t=T(w).t/2,h=V.dot(V.sub(bk,w.a),n),sg=V.dot(V.sub(cn,w.a),n)>0?1:-1,s=V.dot(V.sub(bk,w.a),dd);
  if(par&&!(yl>0&&-V.dot(Y,n)*sg/yl>0.9998))continue;
  if(Math.abs(Math.abs(h)-t)<tol&&Math.sign(h)===sg&&s>=-1&&s<=wlen(w)+1)return{w,offset:r1(s),side:sg}}
 return null}
// offset og side gjelder bare sammen med wall eller inntil (ellers ville de blitt oversett uten melding). Gir om møbelet skal inntil en vegg.
function furnWallArgs(A){const on=A.wall!=null&&A.wall!==''||flag(A.inntil,0);
 if(!on)need((A.offset==null||A.offset==='')&&(A.side==null||A.side===''),'offset og side gjelder bare sammen med wall (veggen møbelet skal stå inntil) eller inntil: 1 (nærmeste vegg)');return on}
/* Inntil vegg i API-et (addFurn og updateFurn med wall eller inntil, 9. desember 2026): baksiden (+y) mot veggflaten.
 wall = veggen (id), inntil = nærmeste vegg i møbelets etasje fra x, y (eller midtpunktet). offset = mm fra veggens a til midten av møbelet
 langs veggen (som åpninger), standard: der x, y ligger, ellers midt på veggen. side 1 = venstre side av a → b (innsiden av en yttervegg
 tegnet mot klokka), -1 = høyre, standard: siden x, y ligger på, ellers siden der det er et rom. Møbelet følger ikke veggen etterpå. */
function furnPlace(f,{wall,inntil,offset,side,x,y}){const lv=lvlOf(f),hasP=x!=null&&x!==''&&y!=null&&y!=='',p=hasP?{x:+x,y:+y}:{x:f.x,y:f.y};let w;
 if(wall!=null&&wall!==''){w=need(W(wall),'Fant ikke veggen '+wall);need(lvlOf(w)===lv,`Veggen ${wall} ligger i ${LVL(lvlOf(w)).name}, møbelet i ${LVL(lv).name}`)}
 else{need(isPt(p),'inntil trenger x og y (et punkt nær veggen)');let bd=1e18;for(const q of M.walls){if(lvlOf(q)!==lv||wlen(q)<1)continue;const d=segDist(p,q.a,q.b).d-T(q).t/2;if(d<bd){bd=d;w=q}}
  need(w,'Fant ingen vegg i '+LVL(lv).name)}
 const L=wlen(w),dd=wdir(w),n=V.perp(dd),t=T(w).t/2;
 let s;if(offset!=null&&offset!==''){s=numArg(offset,'offset');need(s>=-0.5&&s<=L+0.5,`offset må være mellom 0 og veggens lengde ${fmt(L)} mm (midten av møbelet), fikk ${fmt(s)}`)}
 else s=isPt(p)?V.dot(V.sub(p,w.a),dd):L/2;s=Math.max(0,Math.min(L,s));
 let sg;if(side!=null&&side!==''){sg=+side;need(sg===1||sg===-1,`side må være 1 (venstre side av veggen sett fra a mot b) eller -1 (høyre), fikk ${JSON.stringify(side)}`)}
 else if(isPt(p)&&Math.abs(V.dot(V.sub(p,w.a),n))>0.5)sg=V.dot(V.sub(p,w.a),n)>0?1:-1;
 else{const m=V.add(w.a,V.mul(dd,s)),inR=k=>{try{return!!regionAt(V.add(m,V.mul(n,k*(t+50))),lv)}catch(e){return false}};sg=inR(1)||!inR(-1)?1:-1}
 const face=V.add(V.add(w.a,V.mul(dd,s)),V.mul(n,sg*t)),c=V.add(face,V.mul(n,sg*f.d/2)),Y=V.mul(n,-sg);
 f.x=r1(c.x);f.y=r1(c.y);f.ang=r1(((Math.atan2(-Y.x,Y.y)*180/Math.PI)%360+360)%360);return w}
