/* ================= Snappinnstillinger ================= */
// Hva det festes til (snappmenyen). UI-innstilling, lagres i nettleseren, ikke i modellen.
const SNAP_DEF={pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600};
const SNAP_NAMES={pkt:'Endepunkter (senterlinje)',hjorne:'Hjørner, utvendig og innvendig',midt:'Midtpunkter',vegg:'På vegg (senterlinje og flater)',linje:'Rette vinkler og på linje med punkter',grid:'Rutenett'};
let SNAP={...SNAP_DEF};try{Object.assign(SNAP,JSON.parse(localStorage.getItem('dnttegn.snap')||'{}'))}catch(e){}
function setSnap(o){Object.assign(SNAP,o);SNAP.step=Math.max(10,Math.round(+SNAP.step||600));try{localStorage.setItem('dnttegn.snap',JSON.stringify(SNAP))}catch(e){}if(typeof renderSnapMenu==='function')renderSnapMenu();draw()}
let mainView='plan';
// Retning på mål: samme ord og rekkefølge i planen, på arket og i panelene (Tab går i denne rekkefølgen)
const DIM_WORDS={auto:'Automatisk',h:'Vannrett',v:'Loddrett',a:'Langs punktene'};
const nextOf=(vals,cur,dir=1)=>{const i=vals.indexOf(cur);return vals[((i<0?(dir>0?-1:0):i)+dir+vals.length)%vals.length]};
