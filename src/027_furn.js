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
 dusj:{name:'Dusj',cat:'Sanitær',w:900,d:900,h:50,ifc:['IfcSanitaryTerminal','SHOWER'],sym:(w,d)=>[FR_(-w/2,-d/2,w/2,d/2),FL_(-w/2,-d/2,w/2,d/2),FL_(-w/2,d/2,w/2,-d/2),FC_(0,0,40)],box:(w,d,h)=>[[-w/2,-d/2,0,w/2,d/2,h]]}};
const FURN_CATS=['Hytteinventar','Sanitær'];
// Lokale -> globale koordinater for et møbel
function furnTf(f){const a=(f.ang||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return([x,y])=>({x:f.x+x*c-y*s,y:f.y+x*s+y*c})}
function furnPolys(f){const L=FURN[f.type];if(!L)return[];const tf=furnTf(f);return L.sym(f.w,f.d).map(q=>({pts:q.p.map(tf),closed:q.c,dash:q.dash}))}
function furnRect(f){const tf=furnTf(f),a=f.w/2,b=f.d/2;return[[-a,-b],[a,-b],[a,b],[-a,b]].map(tf)}
// Plassering inntil en vegg: baksiden (+y) mot veggflaten, møbelet inn i rommet
function furnAtWall(p,w0,d0,maxGap=500){let best=null,bd=maxGap;
 for(const w of M.walls){const L=wlen(w);if(L<1)continue;const dd=wdir(w),n=V.perp(dd),v=V.sub(p,w.a),s=V.dot(v,dd),h=V.dot(v,n),t=T(w).t/2,gap=Math.abs(h)-t;
  if(s<0||s>L||gap<-1||gap>bd)continue;bd=gap;const side=h>=0?1:-1,Y=V.mul(n,-side),X={x:Y.y,y:-Y.x},face=V.add(V.add(w.a,V.mul(dd,s)),V.mul(n,side*t));
  best={x:r1(face.x+n.x*side*d0/2),y:r1(face.y+n.y*side*d0/2),ang:r1(Math.atan2(X.y,X.x)*180/Math.PI)}}
 return best}
