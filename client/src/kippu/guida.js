/* La guida: corregge i nomi delle città e consiglia dove andare, cosa vedere, dove mangiare e dormire.
   I testi vengono da Wikivoyage in italiano, foto e posizioni da Wikidata: gratis e senza chiavi. Partono solo nomi di posti, mai i tuoi dati.
   Usa le funzioni di kippu.js, che le chiama solo dopo essersi caricato. */

const VOYAGE='https://it.wikivoyage.org/w/api.php?origin=*&format=json&formatversion=2&';
async function guChiedi(url,riprova=true){
 const r=await fetch(url,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
 const d=r.ok?await r.json():null;
 // "Troppe domande" o "sono occupata" (che arriva come risposta riuscita, con dentro un errore): aspetto e riprovo una volta sola
 if((r.status===429||d?.error&&d.error.code!=='missingtitle')&&riprova){await new Promise(ok=>setTimeout(ok,Math.min(+r.headers.get('retry-after')||6,30)*1000));return guChiedi(url,false)}
 if(!d||d.error&&d.error.code!=='missingtitle')throw Error();
 return d
}
// shortcut: le risposte restano un mese nella memoria del browser; se si riempie, si richiedono alla rete
const guRicordi=new Map();
function guRicordo(k){
 if(guRicordi.has(k))return guRicordi.get(k);
 try{const s=JSON.parse(localStorage.getItem('kippu-guida7:'+k));if(s&&Date.now()-s.quando<2.6e9){guRicordi.set(k,s.voci);return s.voci}}catch{}
}
function guRicorda(k,voci,aLungo=true){
 guRicordi.set(k,voci);if(aLungo)try{localStorage.setItem('kippu-guida7:'+k,JSON.stringify({quando:Date.now(),voci}))}catch{}
 return voci
}

// ---- Nomi scritti male
// Quante lettere cambiano tra due parole ("Lisbonna" e "Lisbona": 1)
function lettereDiverse(a,b){
 let riga=[...Array(b.length+1).keys()];
 for(let i=1;i<=a.length;i++){const nuova=[i];for(let j=1;j<=b.length;j++)nuova[j]=Math.min(riga[j]+1,nuova[j-1]+1,riga[j-1]+(a[i-1]!==b[j-1]));riga=nuova}
 return riga[b.length]
}
const senzaPaese=t=>t.replace(/ \([^)]*\)$/,'');
const somiglia=(a,b)=>{a=clean(a);b=clean(senzaPaese(b));return lettereDiverse(a,b)<=Math.max(1,Math.floor(Math.max(a.length,b.length)*.34))};
// Tra i nomi che l'app conosce già: subito, e anche senza rete
const nomiSimili=v=>v.length<4?[]:[...new Set([...Object.keys(coords),...T.stops.map(s=>s.city)])].map(n=>[lettereDiverse(clean(v),clean(n)),n]).filter(([d,n])=>d>0&&d<=Math.max(1,Math.floor(n.length/4))).sort((a,b)=>a[0]-b[0]).slice(0,2).map(([,n])=>({name:n,xy:geo(n)}));
// I posti veri che somigliano a quello scritto, con il paese e la posizione
async function correggi(v){
 const k='nome:'+clean(v),gia=guRicordo(k);if(gia)return gia;
 const [,nomi]=await guChiedi(VOYAGE+new URLSearchParams({action:'opensearch',search:v,limit:5,profile:'fuzzy',redirects:'resolve',namespace:0}));
 let posti=[];
 if(nomi.length){
  const {query}=await guChiedi(VOYAGE+new URLSearchParams({action:'query',titles:nomi.join('|'),prop:'coordinates|description'}));
  posti=nomi.map(n=>{const p=query.pages.find(p=>p.title===n),c=p?.coordinates?.[0];return {titolo:n,name:senzaPaese(n),desc:p?.description||'',xy:c?[c.lat,c.lon]:null}})
   .filter(p=>!/ (settentrionale|meridionale|orientale|occidentale|centrale)$/.test(p.name))
 }
 return guRicorda(k,posti)
}
// Sotto un campo città: "Intendevi Reykjavík?"
let guAttesa;
document.addEventListener('input',e=>{
 const el=e.target;if(!el.matches?.('[data-citta]'))return;
 clearTimeout(guAttesa);el.parentElement.querySelector('.intendevi')?.remove();
 const v=el.value.trim();if(v.length<4||/\d/.test(v)||v.split(/\s+/).length>3||geo(v))return;
 const proponi=l=>{
  if(!el.isConnected||el.value.trim()!==v||l.some(p=>clean(p.name)===clean(v)))return el.parentElement.querySelector('.intendevi')?.remove();
  const p=l.find(p=>somiglia(v,p.name));if(!p)return;
  el.parentElement.querySelector('.intendevi')?.remove();
  el.insertAdjacentHTML('afterend',`<button type="button" class="intendevi">Intendevi <b>${esc(p.name)}</b>?</button>`);
  el.nextElementSibling.onclick=()=>{el.value=p.name;el.dispatchEvent(new Event('input',{bubbles:true}));el.parentElement.querySelector('.intendevi')?.remove();el.focus()}
 };
 proponi(nomiSimili(v));
 guAttesa=setTimeout(()=>correggi(v).then(proponi).catch(()=>{}),500)
});

// ---- Leggere una pagina della guida
const GUTIPI={see:'vedere',do:'fare',eat:'mangiare',drink:'mangiare',sleep:'dormire','città':'citta',destinazione:'citta'};
const guPulisci=t=>(t||'').replace(/<ref[\s\S]*?(<\/ref>|\/>)|<!--[\s\S]*?-->|<[^>]+>/g,'').replace(/\{\{[^{}]*\}\}/g,'').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g,'$1').replace(/\[https?:\S+ ?([^\]]*)\]/g,'$1').replace(/'{2,}/g,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').replace(/^[\s,;:.–-]+/,'').trim();
// Le schede {{see|nome=…|descrizione=…}}: conta le parentesi, perché dentro ce ne possono essere altre
function guSchede(testo){
 const out=[],inizio=/\{\{\s*(see|do|eat|drink|sleep|città|destinazione)\s*(?=\|)/gi;let m;
 while((m=inizio.exec(testo))){
  let i=m.index+2,livello=1,quadre=0,da=inizio.lastIndex+1;const pezzi=[];
  for(;i<testo.length&&livello;i++){
   const due=testo.substr(i,2);
   if(due==='{{'){livello++;i++}else if(due==='}}'){livello--;if(!livello)break;i++}
   else if(due==='[['){quadre++;i++}else if(due===']]'){quadre--;i++}
   else if(testo[i]==='|'&&livello===1&&quadre<=0&&i>=da){pezzi.push(testo.slice(da,i));da=i+1}
  }
  pezzi.push(testo.slice(da,i));
  const v=Object.fromEntries(pezzi.map(p=>{const u=p.indexOf('=');return u<0?['','']:[p.slice(0,u).trim(),p.slice(u+1).trim()]}));
  const nome=guPulisci(v.nome),xy=[+v.lat,+v.long];
  // Le destinazioni senza una pagina loro sono parchi e giardini, non posti dove fermarsi
  if(nome&&(m[1].toLowerCase()!=='destinazione'||v.nome.includes('[[')))out.push({tipo:GUTIPI[m[1].toLowerCase()],nome:cap(nome),titolo:v.nome.match(/\[\[([^|\]]+)/)?.[1],q:/^Q\d+$/.test(v.wikidata||'')?v.wikidata:'',xy:v.lat&&v.long&&validXY(xy)?xy:null,
   dove:guPulisci(v.indirizzo),prezzo:guPulisci(v.prezzo),desc:cap(guPulisci(v.descrizione)||' ').trim()})
 }
 return out
}
// Foto e posizione: fino a 50 posti per domanda
async function guFoto(voci){
 const q=[...new Set(voci.filter(v=>v.q).map(v=>v.q))].slice(0,100);
 for(let i=0;i<q.length;i+=50){
  const {query}=await guChiedi('https://www.wikidata.org/w/api.php?origin=*&format=json&formatversion=2&'+new URLSearchParams({action:'query',titles:q.slice(i,i+50).join('|'),prop:'pageimages|coordinates',piprop:'thumbnail',pithumbsize:500,pilimit:50,colimit:50}));
  for(const p of query.pages)for(const v of voci)if(v.q===p.title){
   const c=p.coordinates?.[0];if(p.thumbnail)v.foto=p.thumbnail.source;if(c&&!v.xy)v.xy=[c.lat,c.lon]
  }
 }
}
async function leggiGuida(titolo){
 const gia=guRicordo(titolo);if(gia)return gia;
 const d=await guChiedi(VOYAGE+new URLSearchParams({action:'parse',page:titolo,prop:'wikitext',redirects:1}));
 const testo=d.parse?.wikitext||'',stato=testo.match(/\|\s*Stato\s*=\s*\[\[([^|\]]+)/)?.[1],conta={},voci=guSchede(testo).filter((v,i,l)=>l.findIndex(x=>x.nome===v.nome)===i&&(conta[v.tipo]=(conta[v.tipo]||0)+1)<=24);
 const completa=await guFoto(voci).then(()=>true,()=>false);
 if(stato)voci.push({tipo:'stato',nome:stato});   // il paese di una città: serve a consigliare le altre
 return guRicorda(titolo,voci,completa)
}
// "Estate in Portogalo 2027" → Portogallo
const GUVUOTE=/^(viaggio|vacanz[ae]|estate|inverno|primavera|autunno|weekend|week|end|giro|tour|luna|miele|natale|capodanno|pasqua|ponte|gita|road|trip|on|the|con|per|tra|gli|le|la|il|lo|in|a|al|alla|alle|ai|di|del|della|delle|dei|nel|nella|nelle|e|i|noi|amici|famiglia|amore|mio|nostro|\d+)$/;
const parolaMeta=nome=>nome.replace(/[^\p{L}\d' -]/gu,' ').split(/\s+/).filter(p=>p&&!GUVUOTE.test(clean(p))).join(' ');
async function trovaMeta(nome){
 const p=parolaMeta(nome);if(p.length<3)return '';
 for(const v of new Set([p,...p.split(' ').filter(x=>x.length>3)])){const l=await correggi(v),m=l.find(x=>somiglia(v,x.name));if(m)return m.titolo}
 return ''
}

// ---- Le foto dei posti nel programma: prima la voce di Wikipedia col nome del posto, poi Wikidata.
// La posizione deve combaciare: un posto con lo stesso nome da un'altra parte non va bene.
const GUGENERI={mercato:'Market',parco:'Park',castello:'Castle',santuario:'Shrine',tempio:'Temple',museo:'Museum',torre:'Tower',ponte:'Bridge'};
function nomiPosto(n){
 const senza=n.replace(/\s*\(.*?\)/g,'').trim(),primo=senza.split(/\s+(?:e|&)\s+(?:(?:il|la|i|le|gli|lo) )?/i)[0],m=primo.match(/^(\p{L}+)\s+(?:di |del |della )?(.+)$/u),g=m&&GUGENERI[m[1].toLowerCase()];
 return [...new Set([n,senza,primo,...(g?[m[2]+' '+g]:[])])]
}
// Solo nomi di posti: niente titoli scritti dalle persone, città o indirizzi col numero
function postoFoto(a){
 const nome=(a.place||'').split(',')[0].trim();
 return !validXY(a.xy)||!nome||/\d/.test(nome)||T.stops.some(s=>clean(s.city)===clean(nome))?null:{k:'foto:'+clean(nome)+'|'+a.xy.map(n=>n.toFixed(2)),nome,xy:a.xy}
}
const guCerco=new Set();
async function cercaFoto(posti){
 const manca=posti.filter((p,i)=>guRicordo(p.k)===undefined&&!guCerco.has(p.k)&&posti.findIndex(x=>x.k===p.k)===i),trovate=new Map();let tutto=true;
 if(!manca.length)return;
 for(const p of manca)guCerco.add(p.k);
 const qui=(p,c,km)=>!!c&&distance(p.xy,[c.lat,c.lon])<km,resta=()=>manca.filter(p=>!trovate.has(p.k));
 for(const lingua of ['it','en'])try{
  const titoli=[...new Set(resta().flatMap(p=>nomiPosto(p.nome)))].slice(0,50);if(!titoli.length)break;
  const {query:q}=await guChiedi(`https://${lingua}.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&`+new URLSearchParams({action:'query',redirects:1,titles:titoli.join('|'),prop:'pageimages|coordinates',piprop:'thumbnail',pithumbsize:330,pilimit:50,colimit:50}));
  const porta=new Map([...(q.normalized||[]),...(q.redirects||[])].map(r=>[r.from,r.to]));
  for(const p of resta())for(let n of nomiPosto(p.nome)){
   for(let i=0;i<3;i++)n=porta.get(n)||n;
   const v=q.pages.find(x=>x.title===n);if(v?.thumbnail&&qui(p,v.coordinates?.[0],2)){trovate.set(p.k,v.thumbnail.source);break}
  }
 }catch{tutto=false}
 for(const p of resta().slice(0,6))try{
  const {search}=await guChiedi('https://www.wikidata.org/w/api.php?origin=*&format=json&formatversion=2&'+new URLSearchParams({action:'wbsearchentities',language:'en',type:'item',limit:6,search:nomiPosto(p.nome).at(-1)}));
  const voci=search.map(x=>({q:x.id}));await guFoto(voci);
  const v=voci.find(v=>v.foto&&v.xy&&distance(p.xy,v.xy)<1);if(v)trovate.set(p.k,v.foto)
 }catch{tutto=false}
 for(const p of manca){guRicorda(p.k,trovate.get(p.k)||'',tutto||trovate.has(p.k));guCerco.delete(p.k)}
}

// ---- Le idee sulla Panoramica, finché il viaggio non è finito: le città della meta, e cosa fare in ognuna
let guMeta={chiave:''},guPosti={chiave:''},guScheda='fare',guTappa='';
const GUSCHEDE={fare:['Cosa fare','Landmark','altri consigli','Aggiungi un’attività'],mangiare:['Mangiare','Utensils','ristoranti','Aggiungi un posto'],dormire:['Dormire','BedDouble','hotel','Aggiungi un hotel']};
const ideeServono=()=>T.end>=oggiQui();
const guCitta=()=>(guMeta.voci||[]).filter(v=>v.tipo==='citta');
// Dove cercare le attività: nelle tappe o, se non ce ne sono ancora, nelle città consigliate
const guTappe=()=>T.stops.length?T.stops:guCitta().length?guCitta().slice(0,8).map((v,i)=>({id:'g'+i,city:v.nome,titolo:v.titolo||v.nome,xy:v.xy})):guMeta.meta?[{id:'g0',city:senzaPaese(guMeta.meta),titolo:guMeta.meta}]:[];
const guTappaOra=()=>{const l=guTappe();return l.find(s=>s.id===guTappa)||l.find(s=>s===cityAt(during()))||l[0]};
// Cambia solo quello che c'è dentro: gli scorrimenti e il bottone scelto con la tastiera restano dov'erano
function guRifai(box,html){
 const strisce=()=>[...box.querySelectorAll('.vl-striscia,.id-schede')],prima=strisce().map(x=>x.scrollLeft),scelto=box.contains(document.activeElement)&&document.activeElement.dataset.do;
 box.innerHTML=html;strisce().forEach((x,i)=>{x.scrollLeft=prima[i]||0});
 if(scelto)[...box.querySelectorAll('[data-do]')].find(x=>x.dataset.do===scelto)?.focus({preventScroll:true})
}
const ridisegnaIdee=()=>{
 if(nav!=='home')return;
 const altre=$('#altre'),idee=$('#idee');
 if(altre)guRifai(altre,altreUI());
 if(idee)guRifai(idee,ideeUI());else guMostra()
};
async function cercaIdee(){
 if(!ideeServono())return;
 const tappe=T.stops.length>0,k=[T.id,T.resolved['val-meta']||T.name,tappe].join('|');
 if(guMeta.chiave!==k){
  const mia=guMeta={chiave:k,stato:'cerco',meta:'',voci:[]};guPosti={chiave:''};
  try{mia.meta=T.resolved['val-meta']||await trovaMeta(T.name);if(mia.meta)mia.voci=await leggiGuida(mia.meta);
   // Viaggio in una città sola, o con un nome qualunque: le altre città sono quelle del suo paese
   if(tappe&&!mia.voci.some(v=>v.tipo==='citta')){
    const c=T.stops[0].city,p=mia.voci.length?null:(await correggi(c)).find(p=>somiglia(c,p.name)),paese=(p?await leggiGuida(p.titolo):mia.voci).find(v=>v.tipo==='stato')?.nome;
    if(paese){mia.meta=paese;mia.voci=await leggiGuida(paese)}
   }
   mia.stato='ok'}catch{mia.stato='errore'}
  if(guMeta!==mia)return;
  ridisegnaIdee()
 }
 if(guMeta.stato!=='cerco')await cercaPosti()
}
// La lunghezza della voce dice, più o meno, quanto un posto è famoso
const GUNOIOSI=/commissione|ministero|agenzia|partito|^città di |-ku\b|city center|stazione|metropolitana|linea |ferrovi|aeroporto|universit|scuola|azienda|società|squadra|calcio|quartier|distretto|circoscrizione|comune|prefettura|ospedale|incidente|attentato|battaglia|terremoto|trattato|strage|assedio|ambasciata|consolato|emittente|diocesi|arcidiocesi|campionat|olimpi|edizione|torneo|gran premio/i;
const guNoti=pagine=>pagine.filter(x=>x.coordinates?.length&&!GUNOIOSI.test(x.title+' '+(x.description||''))&&!/^(ex )?(città|capitale|capoluogo)/i.test(x.description||'')).sort((a,b)=>b.length-a.length).slice(0,24);
async function postiNoti([lat,lon]){
 const k='wiki:'+lat.toFixed(2)+','+lon.toFixed(2),gia=guRicordo(k);if(gia)return gia;
 const wiki=dati=>guChiedi('https://it.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&'+new URLSearchParams({action:'query',...dati}));
 const noti=guNoti((await wiki({generator:'geosearch',ggscoord:lat+'|'+lon,ggsradius:10000,ggslimit:100,prop:'coordinates|description|info',colimit:100})).query?.pages||[]);
 const foto=noti.length?(await wiki({titles:noti.map(x=>x.title).join('|'),prop:'pageimages',piprop:'thumbnail',pithumbsize:500,pilimit:50})).query.pages:[];
 return guRicorda(k,noti.map(x=>({tipo:'vedere',nome:x.title.replace(/ \([^)]*\)$/,''),xy:[x.coordinates[0].lat,x.coordinates[0].lon],foto:foto.find(f=>f.title===x.title)?.thumbnail?.source,desc:x.description?cap(x.description):'',dove:'',prezzo:''})).filter(v=>v.foto))
}
async function cercaPosti(){
 const s=guTappaOra(),k=T.id+'|'+(s?.city||'');if(!s||guPosti.chiave===k)return;
 const mia=guPosti={chiave:k,stato:'cerco',voci:[]};
 try{
  // Prima la pagina col nome giusto; se non c'è, o è una lista di omonimi, la cerco
  let voci=await leggiGuida(s.titolo||s.city),p;
  if(!voci.some(v=>v.tipo!=='stato')){p=(await correggi(s.city)).find(p=>somiglia(s.city,p.name));voci=p?await leggiGuida(p.titolo):[]}
  // Le città grandi hanno le attrazioni divise per quartiere: lì chiedo a Wikipedia i posti più noti intorno
  const xy=stopXY(s)||s.xy||p?.xy;
  mia.voci=voci;
  if(validXY(xy)&&voci.filter(v=>v.tipo==='vedere'&&v.foto).length<4){
   // Intanto mostro quello che c'è già
   if(voci.some(v=>v.tipo!=='stato')){mia.stato='ok';mia.altre=true;if(guPosti===mia)ridisegnaIdee()}
   mia.voci=[...voci,...(await postiNoti(xy).catch(x=>{if(mia.stato!=='ok')throw x;return []})).filter(x=>clean(x.nome)!==clean(s.city)&&!voci.some(v=>clean(v.nome)===clean(x.nome)))]
  }
  mia.stato='ok'
 }catch{mia.stato='errore'}
 mia.altre=false;
 if(guPosti===mia)ridisegnaIdee()
}
// «Fushimi Inari» in programma è anche il «Santuario di Fushimi Inari-taisha» della guida
const guStesso=(a,b)=>a===b||Math.min(a.length,b.length)>4&&(a.includes(b)||b.includes(a));
const guGiaDentro=v=>{const n=clean(v.nome);return v.tipo==='citta'?T.stops.some(s=>clean(s.city)===n):v.tipo==='dormire'?T.books.some(b=>clean(b.name)===n):T.activities.some(a=>v.tipo==='mangiare'?clean(a.name)===n:guStesso(clean(a.name),n))};
const guNumera=l=>l.map((v,i)=>({...v,i})).filter(v=>!guGiaDentro(v));
function guVociMeta(){
 // Il viaggio porta il nome di una città sola: la propongo come tappa
 const l=guMeta.voci||[],c=guCitta();
 return guNumera(c.length||!guMeta.meta||guMeta.stato!=='ok'?c:[{tipo:'citta',nome:senzaPaese(guMeta.meta),desc:'La meta del tuo viaggio',foto:l.find(v=>v.foto)?.foto,xy:l.find(v=>v.xy)?.xy}])
}
// Un'attività, un posto da vedere, un'attività…; in fondo quelle senza foto
const guVociPosti=()=>{
 const l=guNumera(guPosti.voci||[]),di=t=>l.filter(v=>v.tipo===t).sort((a,b)=>!!b.foto-!!a.foto);
 if(guScheda!=='fare')return di(guScheda);
 const f=di('fare'),v=di('vedere');return Array.from({length:Math.max(f.length,v.length)},(_,i)=>[f[i],v[i]]).flat().filter(Boolean).sort((a,b)=>!!b.foto-!!a.foto)
};
const guAttesaUI=`<div class="vl-striscia">${'<div class="vl-cartellino idea attesa"><span class="vl-dis"></span><div><b>&nbsp;</b><small>&nbsp;</small></div></div>'.repeat(5)}</div>`;
const guCarta=(v,dove,icona,azione)=>`<div class="vl-cartellino idea"><span class="vl-dis">${v.foto?`<img src="${esc(v.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:ico(icona,27)}</span><div><b>${esc(v.nome)}</b>${v.desc?`<small class="id-desc">${esc(v.desc)}</small>`:''}${v.prezzo||v.dove?`<small class="id-dove">${esc([v.prezzo,v.dove].filter(Boolean).join(' · '))}</small>`:''}</div>${click('idea:'+dove+v.i,ico('Plus',17)+azione,'vl-stacca','aria-label="'+azione+': '+esc(v.nome)+'"')}</div>`;
const guRiga=(v,dove,icona,azione,nota)=>click('idea:'+dove+v.i,`<span class="al-foto">${v.foto?`<img src="${esc(v.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:ico(icona,24)}</span><span class="al-testo"><b>${esc(v.nome)}</b>${nota?`<small class="al-km">${esc(nota)}</small>`:''}${v.desc?`<small>${esc(v.desc)}</small>`:''}</span>${ico('Plus',19)}`,'altra','aria-label="'+azione+': '+esc(v.nome)+'"');
const guAttesaBassa=`<div class="vl-striscia">${'<div class="altra attesa"></div>'.repeat(4)}</div>`;
const guFrecce=l=>l.length>3?ib('prev','ChevronLeft','Idee precedenti','icon outline',17)+ib('next','ChevronRight','Altre idee','icon outline',17):'';
const guVuoto=(testo,bottone='')=>`<div class="card id-vuoto"><p>${testo}</p>${bottone}</div>`;
const GUFONTE='<small class="id-fonte">Consigli scritti dai viaggiatori su <a href="https://it.wikivoyage.org/" target="_blank" rel="noopener noreferrer">Wikivoyage</a> e <a href="https://it.wikipedia.org/" target="_blank" rel="noopener noreferrer">Wikipedia</a> (CC BY-SA), foto da Wikimedia Commons. Controlla orari e prezzi prima di andare.</small>';
function ideeUI(){
 const meta=guMeta.meta?senzaPaese(guMeta.meta):'',citta=guVociMeta(),tappe=guTappe(),s=guTappaOra(),riprova=btn('idearipeti','Riprova','RefreshCw','btn subtle'),errore='La guida non risponde. Riprova tra poco.';
 const A=`<section class="routeblock"><div class="shead"><h2>${meta?'Dove andare: '+esc(meta):'Idee per il viaggio'}</h2><div class="inline">${btn('ideameta',meta?'Cambia meta':'Scegli la meta','Pencil','textbtn')}${guFrecce(citta)}</div></div>${
  !guMeta.stato||guMeta.stato==='cerco'?guAttesaUI:citta.length?`<div class="vl-striscia">${citta.map(v=>guCarta(v,'c','MapPinned','Aggiungi tappa')).join('')}</div>`:
  guMeta.stato==='errore'?guVuoto(errore,riprova):meta?guVuoto('Hai già aggiunto tutte le città della guida.'):guVuoto('Dimmi dove vai e ti consiglio città e attività.',btn('ideameta','Scegli la meta','MapPinned','btn ink'))}</section>`;
 const B=!s?'':`<section class="routeblock">${sectionHead('Idee città per città')}${tappe.length>1?`<div class="id-schede" role="group" aria-label="In quale città?">${tappe.map(x=>click('ideatappa:'+x.id,esc(x.city),x.id===s.id?'on':'','aria-pressed="'+(x.id===s.id)+'"')).join('')}</div>`:''}<div class="cittaIdee card">${guCittaUI()}</div></section>`;
 return A+B+(citta.length||guVociPosti().length?GUFONTE:'')
}
// Le altre città, sotto quelle del viaggio: prima le più vicine al percorso
const altreServono=()=>ideeServono()&&T.stops.length>0;
function guAltre(){
 const tappe=T.stops.map(s=>({s,xy:stopXY(s)})).filter(t=>validXY(t.xy));
 return guVociMeta().map(v=>{const [piu]=validXY(v.xy)?tappe.map(t=>({s:t.s,km:distance(t.xy,v.xy)})).sort((a,b)=>a.km-b.km):[];return {...v,vicina:piu?.s,km:piu?.km}})
  .filter(v=>!(v.km<3)).sort((a,b)=>(a.km??1e5)-(b.km??1e5))
}
function altreUI(){
 const l=guAltre(),cerco=!guMeta.stato||guMeta.stato==='cerco';
 const corpo=cerco?guAttesaBassa:l.length?`<div class="vl-striscia">${l.map(v=>guRiga(v,'c','MapPinned','Aggiungi tappa',v.vicina?Math.round(v.km)+' km da '+v.vicina.city:'')).join('')}</div>`:
  guMeta.stato==='errore'?guVuoto('La guida non risponde. Riprova tra poco.',btn('idearipeti','Riprova','RefreshCw','btn subtle')):guMeta.meta?guVuoto('Hai già aggiunto tutte le città della guida.'):guVuoto('Dimmi dove vai e ti consiglio altre città.',btn('ideameta','Scegli la meta','MapPinned','btn ink'));
 return `<div class="shead"><h2>Altre città da vedere</h2><div class="inline">${btn('ideameta',guMeta.meta?'Cambia meta':'Scegli la meta','Pencil','textbtn')}${l.length>3?ib('prev','ChevronLeft','Città precedenti','icon outline',17)+ib('next','ChevronRight','Altre città','icon outline',17):''}</div></div>${corpo}${GUFONTE}`
}
const altreSezione=()=>altreServono()?`<section id="altre" class="routeblock">${altreUI()}</section>`:'';
const ideeSezione=()=>ideeServono()&&!T.stops.length?`<div id="idee">${ideeUI()}</div>`:'';

// ---- Le idee della città scelta, legate al programma: di ognuna si dice il giorno più comodo
const guHotel=s=>T.books.find(b=>b.type==='hotel'&&b.date>=s.start&&b.date<s.end);
const guCose=s=>T.activities.filter(a=>a.date>=s.start&&a.date<=s.end&&validXY(a.xy)&&(!validXY(stopXY(s))||distance(a.xy,stopXY(s))<40));
const guQuanto=km=>km<1?Math.max(1,Math.round(km*20))*50+' m':km.toFixed(1).replace('.',',')+' km';
// Il giorno in cui sei già lì vicino (in linea d'aria) o, se non c'è, quello con meno impegni; a pari merito non quello in cui arrivi
function guGiorno(v,s){
 const h=guHotel(s),punti=[...guCose(s),...(h&&validXY(h.xy)?[{name:h.name,xy:h.xy}]:[])];
 const [p]=validXY(v.xy)?punti.map(p=>({...p,km:distance(p.xy,v.xy)})).sort((a,b)=>a.km-b.km):[];
 const quanti=d=>T.activities.filter(a=>a.date===d).length+T.books.filter(b=>b.type!=='hotel'&&[b.date,b.end].includes(d)).length;
 const libero=days().filter(d=>d>=s.start&&(d<s.end||s.start===s.end)).sort((a,b)=>quanti(a)-quanti(b)||(a===s.start)-(b===s.start))[0]||s.start;
 if(p?.km<2.5)return {giorno:p.date||libero,vicino:true,nota:p.km<.1?'Accanto a '+p.name:guQuanto(p.km)+' da '+p.name};
 return {giorno:libero,vicino:false,nota:quanti(libero)?'Nel giorno con meno impegni':'Giorno ancora libero'}
}
function guFrase(s){
 if(!T.stops.includes(s))return 'Quando sarà una tappa, ogni idea avrà il suo giorno.';
 if(guScheda==='dormire'){const h=guHotel(s);return !h?'Ti manca ancora dove dormire.':isBooked(h)?'Dormi già a '+h.name+'.':h.name+' è ancora da prenotare.'}
 const n=guCose(s).length;
 return n?(n===1?'Una cosa già in programma':n+' cose già in programma')+'. Ogni idea ha il suo giorno più comodo.':'Ancora niente in programma: comincia da una di queste.'
}
function guIdea(v,s){
 const g=T.stops.includes(s)&&v.tipo!=='dormire'?guGiorno(v,s):null,azione=g?'Aggiungi a '+fmt(g.giorno,{weekday:'short',day:'numeric',month:'short'}):v.tipo==='dormire'?'Aggiungi hotel':'Aggiungi';
 return `<article class="ci-idea"><span class="ci-foto">${v.foto?`<img src="${esc(v.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:ico(GUSCHEDE[guScheda][1],30)}</span><b>${esc(v.nome)}</b>${g?`<small class="ci-nota">${ico(g.vicino?'MapPin':'CalendarDays',14)}<span>${esc(g.nota)}</span></small>`:''}${v.prezzo?`<small class="ci-costo">${esc(v.prezzo)}</small>`:''}${v.desc?`<small class="ci-desc">${esc(v.desc)}</small>`:''}${click('idea:p'+v.i,ico('Plus',17)+esc(azione),'ci-metti','aria-label="'+esc(azione+': '+v.nome)+'"')}</article>`
}
const guVuote='<article class="ci-idea vuota" aria-hidden="true"><span class="ci-foto"></span><b>&nbsp;</b><small>&nbsp;</small></article>'.repeat(3);
function guCittaUI(){
 const s=guTappaOra(),posti=guVociPosti(),i=T.stops.indexOf(s),[,,cosa,aggiungi]=GUSCHEDE[guScheda],{stato,altre}=guPosti;
 return `<header><h3 style="--city:${stopInk(s)}">${esc(s.city)}</h3>${i<0?'':`<div class="ci-vai">${click('city:'+i,ico('BookOpen',16)+'Guida','ci-guida','aria-label="Apri la guida di '+esc(s.city)+'"')}${ib('editstop:'+s.id,'Pencil','Modifica tappa: '+s.city,'icon',17)}</div>`}</header><p class="ci-frase">${esc(guFrase(s))}</p>
 <div class="ci-tipi" role="group" aria-label="Che idee cerchi?">${Object.entries(GUSCHEDE).map(([k,[n,ic]])=>click('ideascheda:'+k,ico(ic,16)+n,k===guScheda?'on':'','aria-pressed="'+(k===guScheda)+'"')).join('')}</div>
 <section class="ci-corpo"><div class="ci-frecce">${guFrecce(posti)}</div>${
  !stato||stato==='cerco'?`<div class="vl-striscia">${guVuote}</div>`:posti.length?`<div class="vl-striscia">${posti.map(v=>guIdea(v,s)).join('')}${altre&&guScheda==='fare'?guVuote:''}</div>`:
  altre&&guScheda==='fare'?`<div class="vl-striscia">${guVuote}</div>`:stato==='errore'?guVuoto('La guida non risponde. Riprova tra poco.',btn('idearipeti','Riprova','RefreshCw','btn subtle')):guVuoto('La guida non ha '+cosa+' per '+esc(s.city)+'. Hai già un’idea?',btn('ideamia',aggiungi,'Plus','btn subtle'))}</section>`
}
// La punta del riquadro sta sotto la foto della città scelta, anche mentre le foto scorrono
function guPunta(){
 const box=$('#cittaIdee'),foto=$('.cityShelf .mostrata');if(!box||!foto)return;
 const a=box.getBoundingClientRect(),b=foto.getBoundingClientRect();
 box.style.setProperty('--punta',Math.max(26,Math.min(a.width-26,b.left+b.width/2-a.left))+'px')
}
function guMostra(){
 const box=$('#cittaIdee'),s=guTappaOra();if(!box||!s)return;
 const k=s.id+guScheda;if(box.dataset.k!==k)box.querySelector('.vl-striscia')?.scrollTo(0,0);
 box.dataset.k=k;guRifai(box,guCittaUI());box.classList.add('mossa');
 for(const f of document.querySelectorAll('.cityShelf [data-citta]')){f.classList.toggle('mostrata',f.dataset.citta===s.id);f.setAttribute('aria-pressed',f.dataset.citta===s.id)}
 const foto=$('.cityShelf .mostrata'),fila=foto?.closest('.cityrail');
 if(fila&&(foto.offsetLeft<fila.scrollLeft||foto.offsetLeft+foto.offsetWidth>fila.scrollLeft+fila.clientWidth))fila.scrollTo({left:foto.offsetLeft-(fila.clientWidth-foto.offsetWidth)/2,behavior:reduced()?'instant':'smooth'});
 guPunta()
}
document.addEventListener('scroll',e=>{if(e.target.matches?.('.cityShelf .cityrail'))guPunta()},{capture:true,passive:true});

function azioneIdee(act,id){
 if(act==='ideameta')return submitBox('Dove andate?',`<label>Paese, regione o città<input name="meta" data-citta required maxlength="80" value="${esc(guMeta.meta?senzaPaese(guMeta.meta):'')}" placeholder="Per esempio Portogallo" autocomplete="off" autofocus></label>`,async v=>{
  const m=await trovaMeta(v.meta);if(!m)return err('Non trovo questo posto nella guida. Prova con il paese.');
  T.resolved['val-meta']=m;guTappa='';guMeta={chiave:''};save('Meta aggiornata')
 },'Cerca idee');
 if(act==='idea'){
  const v=(id[0]==='c'?guVociMeta():guVociPosti()).find(v=>v.i===+id.slice(1)),s=guTappaOra(),t=T.stops.includes(s)?s:null;if(!v)return;
  // Se le tappe riempiono già il viaggio propongo una gita, nel giorno in cui lasci la tappa più vicina
  if(v.tipo==='citta'){const pieno=T.stops.some(s=>s.end>=T.end),g=pieno&&(guAltre().find(x=>x.i===v.i)?.vicina?.end||T.end);return stopForm({city:v.nome,xy:v.xy,...(g?{start:g,end:g}:{})})}
  if(v.tipo==='dormire')return bookingForm({type:'hotel',name:v.nome.slice(0,100),b:s?.city,xy:v.xy,date:t?.start,end:t?.end>t?.start?t.end:undefined,booked:false});
  return activityForm({name:v.nome.slice(0,100),place:v.dove.slice(0,80)||s?.city,xy:v.xy,kind:v.tipo==='mangiare'?'food':'visit',date:t?guGiorno(v,t).giorno:T.start,...(v.tipo==='mangiare'?{time:'12:30'}:{})},s?.city)
 }
 if(act==='ideamia'){
  const s=guTappaOra(),t=T.stops.includes(s);
  if(guScheda==='dormire')return bookingForm({type:'hotel',b:s.city,date:t?s.start:undefined,end:t&&s.end>s.start?s.end:undefined,booked:false});
  return activityForm({place:s.city,kind:guScheda==='mangiare'?'food':'visit',date:t?guGiorno({},s).giorno:T.start,...(guScheda==='mangiare'?{time:'12:30'}:{})},s.city)
 }
 if(act==='ideascheda')guScheda=id;
 if(act==='ideatappa')guTappa=id;
 if(act==='idearipeti'){if(guMeta.stato==='errore')guMeta={chiave:''};guPosti={chiave:''}}
 void cercaIdee();ridisegnaIdee()
}

// ---- "Lo legge Kippu": la mail si incolla direttamente sulla Panoramica
const leggeUI=grande=>`<section class="legge ${grande?'grande':''}" aria-labelledby="titolo-importa">
 <div class="lg-testo"><h2 id="titolo-importa">${grande?'Hai già prenotato qualcosa?':'Importa nel viaggio'}</h2><p>${grande?'Incolla la conferma di un volo, un treno o un hotel per recuperare date, orari e codice di prenotazione.':'Crea un biglietto dalla mail di conferma.'}</p></div>
 <div class="lg-campo"><textarea id="incolla" rows="1" aria-label="Testo della mail di conferma" aria-describedby="nota-importa" placeholder="Incolla la mail…"></textarea>${btn('leggimail','Leggi','','btn redbtn')}</div>
 <div class="lg-altri">${btn('import','PDF o foto','FileText','textbtn')}${btn('video','Posti da un video','Video','textbtn')}<small id="nota-importa">Verifica i dati estratti da Gemini (Google).</small></div></section>`;
// Incollare fuori da un campo, ovunque nell'app: se sembra una mail o è un file, apre la lettura
document.addEventListener('paste',e=>{
 if(modal.open||nav==='trips'||e.target.closest?.('input,textarea,[contenteditable]'))return;
 const f=[...(e.clipboardData?.files||[])].find(f=>/^image\/|pdf$/.test(f.type)),t=e.clipboardData?.getData('text')||'';
 if(f||t.trim().length>80){e.preventDefault();importBox(t,f)}
});

// ---- La pagina con tutti i viaggi
const METE=[['Islanda','Aurore, cascate e ghiaccio'],['Grecia','Isole bianche e mare'],['Marocco','Deserto e mercati'],['New York','Grattacieli e musei'],['Thailandia','Templi e spiagge'],['Dolomiti','Cime, laghi e rifugi'],['Giappone','Templi, neon e ciliegi']];
function viaggiUI(){
 const vivi=state.trips.filter(t=>t.end>=oggiLi(t)).sort((a,b)=>a.start.localeCompare(b.start)),fatti=state.trips.filter(t=>t.end<oggiLi(t)).sort((a,b)=>b.end.localeCompare(a.end)),[primo,...altri]=vivi;
 const nome=io().nome?.trim().split(' ')[0],manca=primo?diff(oggiLi(primo),primo.start):0;
 const copertina=t=>click('selecttrip:'+t.id,hero(t,true),'tripcover');
 let prossimo='';
 if(primo){
  const c=T.id===primo.id&&T.caricato!==false?[[T.stops.length,'tappa','tappe'],[T.books.length,'biglietto','biglietti'],[tasks().length,'da sistemare','da sistemare']].filter(([n])=>n):[];
  prossimo=`<div class="dispatch prossimo">${hero(primo,true).replace('<section class="poster mini"',`<section class="poster mini" data-do="selecttrip:${esc(primo.id)}"`)}<section class="deck"><header><b>${manca>0?'Prossima partenza':'In viaggio'}</b></header><div class="pr-conto"><b>${manca>0?manca:1-manca}</b><span>${manca>0?(manca===1?'giorno':'giorni')+'<br>alla partenza':'° giorno<br>su '+(diff(primo.start,primo.end)+1)}</span></div>${c.length?`<p class="pr-cose">${c.map(([n,u,p])=>`<span><b>${n}</b> ${n===1?u:p}</span>`).join('')}</p>`:''}<div class="stubtools">${btn('selecttrip:'+primo.id,'Apri il viaggio','PlaneTakeoff')}</div></section></div>`
 }
 return pageHead(nome?'Ciao '+nome:'I miei viaggi',primo?manca>0?primo.name+(manca===1?': si parte domani!':': si parte tra '+manca+' giorni.'):'Buon viaggio! Sei in '+primo.name+'.':fatti.length?'Nessuna partenza in vista: è ora di pensarci.':K.ammesso()?'Crea il tuo primo viaggio, oppure apri il link d’invito di un amico.':SUINVITO)+prossimo+
 (altri.length?`<section class="routeblock">${sectionHead('Altri viaggi in programma')}<div class="trips">${altri.map(copertina).join('')}</div></section>`:'')+
 `<section class="routeblock sogni">${sectionHead(primo||fatti.length?'E dopo, dove si va?':'Dove si va?',`<div class="inline">${ib('prev','ChevronLeft','Mete precedenti','icon outline',17)}${ib('next','ChevronRight','Altre mete','icon outline',17)}</div>`)}
 <form id="sogno" class="so-cerca">${ico('Search',20)}<span><input name="meta" data-citta aria-label="Dove vuoi andare?" placeholder="Scrivi una città o un paese" maxlength="40" autocomplete="off"></span><button class="btn ink">Crea</button></form>
 <div class="cityrail">${METE.filter(([n])=>!state.trips.some(t=>clean(t.name).includes(clean(n)))).map(([n,d])=>click('newtrip:'+n,`<span class="viewpic">${artwork({name:n})}</span><span class="postName"><b>${n}</b><small>${d}</small></span>`,'postcity','style="--city:'+inks[seed(n)%inks.length]+'" aria-label="Crea un viaggio: '+n+'"')).join('')}</div></section>`+
 (fatti.length?`<section class="routeblock">${sectionHead('Già fatti','',fatti.length)}<div class="trips fatti">${fatti.map(copertina).join('')}</div></section>`:'')
}
document.addEventListener('submit',e=>{if(e.target.id!=='sogno')return;e.preventDefault();tripForm(true,'viaggio',e.target.elements.meta.value.trim())});
