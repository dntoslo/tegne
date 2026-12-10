/* ================= Innspill: forbedringsforslag og feil sendes til Supabase =================
   Tabellen tar bare imot nye rader (RLS: anon kan bare sette inn, ikke lese). Nøkkelen under er den
   offentlige (publishable) nøkkelen, som kan ligge i et offentlig repo. Uten url og nøkkel kan teksten kopieres. */
// Supabase-prosjektet Dntoo-verktoy. Publishable-nøkkelen er laget for å ligge i nettleseren (tabellen tar bare imot nye rader).
const FEEDBACK={url:'https://cftlrdzsoderuyoplpsv.supabase.co',key:'sb_publishable_kd1ruOYxyqT44-5oHPwRCw__k8Ik54p',table:'dnt_tegn_innspill'};
const FB_KINDS={forslag:'Forbedringsforslag',feil:'Feil',sporsmal:'Spørsmål',annet:'Annet'};
// De siste feilmeldingene i siden, sendes med for å finne feil (ikke personopplysninger)
const fbErrors=[];
addEventListener('error',e=>{fbErrors.push(String(e.message||e).slice(0,300));if(fbErrors.length>5)fbErrors.shift()});
addEventListener('unhandledrejection',e=>{fbErrors.push(String(e.reason&&e.reason.message||e.reason).slice(0,300));if(fbErrors.length>5)fbErrors.shift()});
const fbOpen=()=>$('#fbDlg').style.display==='flex';
// Det som sendes med automatisk: ingen e-post, IP eller innhold fra tegningen (bare om den legges ved)
function fbContext(){return{versjon:document.lastModified,adresse:/^https?:$/.test(location.protocol)?location.origin+location.pathname:'lokal fil',visning:mainView,verktoy:tool,etasje:curLvl,
 etasjer:M.levels.length,vegger:M.walls.length,kommandoer:LOG.slice(-10).map(l=>l.cmd),feil:fbErrors.slice(),
 nettleser:(navigator.userAgent.match(/(Edg|Chrome|Firefox|Safari)\/[\d.]+/g)||[]).pop()||'',skjerm:innerWidth+'×'+innerHeight}}
function openFeedback(){$('#fbMsg').textContent='';$('#fbSend').disabled=false;$('#fbCtx').textContent=JSON.stringify(fbContext(),null,1);
 const nm=localStorage.getItem('dnttegn.navn');if(nm&&!$('#fbName').value)$('#fbName').value=nm;
 $('#fbDlg').style.display='flex';setTimeout(()=>$('#fbText').focus(),0)}
function closeFeedback(){$('#fbDlg').style.display='none';document.activeElement&&document.activeElement.blur()}
// modellen som legges ved et innspill: uten 2D-tegningene (gamle tegninger er interne)
function fbModelCopy(){const m=clone(M);delete m.drawings;delete m.draw2d;delete m.d2seq;return m}
function fbPlain(row){return`${FB_KINDS[row.type]}${row.navn?' fra '+row.navn:''}\n\n${row.tekst}\n\n${JSON.stringify(row.kontekst)}`}
async function sendFeedback(){const tekst=$('#fbText').value.trim(),navn=$('#fbName').value.trim().slice(0,100),msg=$('#fbMsg');
 if(tekst.length<3){msg.textContent='Skriv litt om hva det gjelder.';$('#fbText').focus();return}
 const row={type:$('#fbKind').value,tekst:tekst.slice(0,4000),navn:navn||null,kontekst:fbContext(),tegning:$('#fbModel').checked?fbModelCopy():null}; // modellen uten DXF-underlaget og 2D-tegningene (det kan være interne tegninger)
 if(row.tegning&&JSON.stringify(row.tegning).length>2e5){row.tegning=null;msg.textContent='Tegningen er for stor til å legges ved, sender uten.'}
 if(navn)localStorage.setItem('dnttegn.navn',navn);else localStorage.removeItem('dnttegn.navn');
 if(!FEEDBACK.url||!FEEDBACK.key){showText('Innspill (ikke satt opp ennå, kopier teksten og send den til JLo)',fbPlain(row));closeFeedback();return}
 $('#fbSend').disabled=true;msg.textContent='Sender …';
 try{const r=await fetch(`${FEEDBACK.url}/rest/v1/${FEEDBACK.table}`,{method:'POST',headers:{apikey:FEEDBACK.key,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(row)});
  if(!r.ok)throw new Error('HTTP '+r.status+' '+(await r.text()).slice(0,200));
  $('#fbText').value='';$('#fbModel').checked=false;closeFeedback();toast('Takk! Innspillet er sendt.',4000)}
 catch(e){$('#fbSend').disabled=false;msg.textContent='Kunne ikke sende ('+e.message+'). Teksten står igjen, prøv igjen senere eller kopier den.'}}
$('#bFeedback').onclick=e=>{e.currentTarget.blur();openFeedback()};
$('#fbSend').onclick=sendFeedback;$('#fbCancel').onclick=closeFeedback;
$('#fbCopy').onclick=()=>{const row={type:$('#fbKind').value,tekst:$('#fbText').value.trim(),navn:$('#fbName').value.trim(),kontekst:fbContext()};
 navigator.clipboard.writeText(fbPlain(row)).then(()=>toast('Kopiert'),()=>toast('Kunne ikke kopiere'))};
$('#fbDlg').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeFeedback()}
 else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();e.stopPropagation();sendFeedback()}
 else e.stopPropagation()},true);
$('#fbDlg').addEventListener('pointerdown',e=>{if(e.target.id==='fbDlg')closeFeedback()});

/* ================= Koble Claude til DNT Tegn (MCP-serveren i mcp/) =================
   En nettside kan ikke installere programmer, så knappen viser en kommando å lime inn i PowerShell. */
const MCP_CMD='irm https://raw.githubusercontent.com/dntoslo/tegne/main/mcp/installer.ps1 | iex';
$('#bClaude').onclick=()=>{closeMenu();showText('Koble Claude til DNT Tegn',
`Med denne koblingen kan Claude Desktop og Claude Code tegne i DNT Tegn: vegger, dører, vinduer, tak og fundament, ta skjermbilder og lagre PDF, IFC og DXF. Claude åpner DNT Tegn i et eget Edge-vindu, så du ser det som tegnes og kan angre med Ctrl+Z.

Slik gjør du (én gang per PC, ingen administrator trengs):
1. Trykk Kopier kommandoen under.
2. Åpne PowerShell: trykk Windows-tasten, skriv PowerShell og trykk Enter.
3. Lim inn med høyreklikk eller Ctrl+V, og trykk Enter.
4. Start Claude Desktop på nytt (avslutt helt fra ikonet ved klokka).

Kommandoen installerer MCP-serveren og legger den inn i Claude-oppsettet. Andre koblinger, som SketchUp, blir stående, og det lages en sikkerhetskopi av oppsettet. Kjør den igjen for å oppdatere.

${MCP_CMD}

Mer informasjon: https://github.com/dntoslo/tegne/tree/main/mcp`,MCP_CMD)};
