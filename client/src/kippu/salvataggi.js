/* Quello che sta (anche solo) su questo dispositivo: due versioni della stessa modifica, le correzioni, «Annulla», le copie per quando non c'è rete.
   Le regole stanno in lib/sincro.ts e lib/copie.ts; qui c'è come si vedono. Usa le funzioni di kippu.js, che le chiama solo dopo essersi caricato. */

// ---- Tu e un compagno avete cambiato la stessa cosa: si sceglie, e finché non si sceglie la domanda resta nella striscia in alto
const CAMPI={title:'Nome',name:'Nome',titolo:'Nome',text:'Nome',city:'Città',date:'Giorno',data:'Giorno',start:'Inizio',end:'Fine',end_date:'Fino al',time:'Orario',end_time:'Fino alle',depart_time:'Ora di inizio',arrive_time:'Ora di fine',place:'Luogo',
 code:'Codice',link:'Link',note:'Note',posto:'Posto',numero:'Numero',scalo:'Scalo',origin:'Da',destination:'A',origin_city:'Da',destination_city:'A',transfer:'Come arrivare',booked:'Prenotazione',prenotato:'Prenotato',importo:'Importo',valuta:'Valuta',budget:'Budget',pagatori:'Chi ha pagato',quote:'Divisione',divisione:'Come si divide',member_id:'Chi ci pensa',category:'Tipo',categoria:'Tipo',lat:'Posizione',lng:'Posizione',done:'Fatto',zona_partenza:'Fuso di partenza',zona_arrivo:'Fuso di arrivo',locale:'Indirizzo locale',privato:'Visibilità',titolare:'Di chi è'};
// Un campo tolto si dice: «Orario rimosso» accanto a «11:00», non una casella vuota
const TOLTI={end_time:'Ora di fine rimossa',depart_time:'Ora di inizio rimossa',arrive_time:'Ora di fine rimossa',note:'Note rimosse',transfer:'Indicazioni rimosse',booked:'Prenotazione rimossa',origin_city:'Partenza rimossa',destination_city:'Arrivo rimosso',member_id:'Nessuno'};
const diceCampo=(c,v)=>v==null||v===''?TOLTI[c]||(CAMPI[c]||'Valore')+' rimosso':v===true?'sì':v===false?'no':Array.isArray(v)?v.map(x=>(T.members[T.people.findIndex(p=>p.uid===x.uid)]||'?')+' '+(x.importo??x.valore)).join(', '):c==='member_id'?T.people.find(p=>p.id===String(v))?.nome||'?':/^\d{4}-\d\d-\d\d$/.test(v)?short(v):String(v);
const nomeRiga=r=>r.corpo.title||r.corpo.name||r.corpo.titolo||r.corpo.text||r.corpo.city||r.corpo.nome||'Una voce';
const rimandate=new Set();   // «Decidi dopo»: non si riapre da sola
// Il viaggio che ha qualcosa da decidere: quello aperto, se no il primo che ne ha
async function viaggioCon(quali){
 const t=[T,...state.trips].find(t=>K[quali](t).length);
 if(t&&t.id!==T.id)await goTrip(t.id);
 return t&&K[quali](T)
}
async function scegliVersione(){
 const l=await viaggioCon('conflitti');if(!l?.length)return;
 const {chiave,tipo,riga,adesso}=l[0],nome=esc(nomeRiga(tipo==='elimina'?{corpo:{...riga.corpo,...adesso}}:riga)),campi=Object.keys(adesso).filter(c=>c!=='lng'&&c!=='prima');
 const ore=campi.length>0&&campi.every(c=>/time|^date$|^end_date$|^start$|^end$/.test(c));
 const [titolo,testo,tua,sua]={
  campi:['Ci sono due versioni di questa modifica',`<p>Tu e un compagno avete cambiato <b>${nome}</b> in due modi diversi. Il resto è già salvato.</p><table class="scelta"><thead><tr><th scope="col"><span class="soloVoce">Campo</span></th><th scope="col">${ore?'Il tuo orario':'La tua versione'}</th><th scope="col">${ore?'Orario del gruppo':'Quella del gruppo'}</th></tr></thead><tbody>${campi.map(c=>`<tr><th scope="row">${CAMPI[c]||'Altro'}</th><td>${esc(c==='lat'?'la tua':diceCampo(c,riga.corpo[c]))}</td><td>${esc(c==='lat'?'la sua':diceCampo(c,adesso[c]))}</td></tr>`).join('')}</tbody></table>`,'Mantieni il mio','Usa quello del gruppo'],
  eliminata:['Un compagno l’ha eliminato',`<p>Hai cambiato <b>${nome}</b>, ma intanto qualcuno l’ha tolto dal viaggio.</p>`,'Rimettilo con le mie modifiche','Lascialo eliminato'],
  elimina:['Un compagno l’ha cambiato',`<p>Hai eliminato <b>${nome}</b>, ma intanto qualcuno l’ha modificato: ${esc(campi.map(c=>(CAMPI[c]||'altro').toLowerCase()+' '+diceCampo(c,adesso[c])).join(', '))||'ha una versione nuova'}.</p>`,'Eliminalo lo stesso','Tienilo, con le sue modifiche']
 }[tipo];
 show(titolo,testo+`<div class="actions scelte">${btn('dopo:'+chiave,'Decidi dopo','','btn subtle')}${btn('scelgo:gruppo:'+chiave.replace(':','~'),sua,'','btn subtle')}${btn('scelgo:mia:'+chiave.replace(':','~'),tua,'','btn redbtn')}</div>`)
}
async function scelgo(chi,chiave){
 close();rimandate.delete(chiave);
 await K.risolvi(T,chiave,chi==='mia');
 if(K.conflitti(T).length)return scegliVersione();
 toast(chi==='mia'?'Tengo la tua versione':'Tengo quella del gruppo')
}

// ---- Il server non ha accettato una modifica: quello che avevi scritto è da parte, e si riapre nel suo modulo
const MODULI={stops:x=>stopForm(x),activities:x=>activityForm(x),bookings:x=>bookingForm(x),spese:x=>moneyForm(x),checklist:x=>packForm(x),trips:x=>tripForm(false,'viaggio','',x)};
async function correggiBozza(chiave){
 const l=await viaggioCon('bozze');if(!l?.length)return;
 const b=l.find(b=>b.chiave===chiave)||l[0],modulo=b.cosa&&MODULI[b.riga.tabella];
 if(!chiave||!modulo)return show('Correggi la modifica',`<p><b>${esc(nomeRiga(b.riga))}</b> non è stato salvato.</p>${info(b.messaggio,'CircleAlert')}<p>Quello che avevi scritto è ancora qui.</p><div class="actions">${btn('scarta:'+b.chiave,'Scarta','Trash2','btn subtle')}${modulo?btn('bozza:'+b.chiave,'Correggi','Pencil','btn redbtn'):''}</div>`);
 const c={stops:'stops',activities:'activities',bookings:'books',spese:'money',checklist:'pack'}[b.riga.tabella];
 modulo({...(c&&get(c,b.cosa.id)),...b.cosa});err(b.messaggio)
}
// Chiamata da main.ts quando c'è qualcosa in più o in meno da decidere
const avvisate=new Set();
function daDecidere(id){
 if(id!==T.id)return;
 for(const b of K.bozze(T))if(!avvisate.has(b.chiave+b.messaggio)){avvisate.add(b.chiave+b.messaggio);toast('Non salvato: '+b.messaggio)}
 if(!K.occupato()&&K.conflitti(T).some(c=>!rimandate.has(c.chiave)))void scegliVersione()
}

// ---- Un viaggio di cui si è persa la risposta: forse c'è già, forse no. Riprendere non ne crea due; volerne un altro uguale si può
function creazioneUI(nome=''){
 const c=K.creazione(),n=esc(c.vuole.name);
 show('Un viaggio rimasto a metà',`<p>Non so se <b>${n}</b> è stato creato: la risposta non è arrivata. Se riprendi, non ne nascono due.</p><div class="formerr" role="alert"></div><div class="actions scelte">${btn('close','Decidi dopo','','btn subtle')}${btn('creaaltro:'+c.codice+':'+nome.replaceAll(':',' '),'Lascia stare e creane un altro','','btn subtle')}${btn('riprendicrea:'+c.codice,'Riprendi','','btn redbtn')}</div>`)
}
async function riprendiCreazione(codice){
 const b=modal.querySelector('.redbtn');if(b)b.disabled=true;
 try{apriNuovo(await K.riprendiCreazione(codice))}
 catch(x){
  if(x.creato){close();return toast(x.message)}   // c'è: basta toccarlo
  err(x.message);if(b)b.disabled=false
 }
}

// Con una finestra aperta tutto il resto è fermo: la riga ci entra dentro, sopra il contenuto, e quando si chiude torna nella pagina
const posaAnnulli=(box=$('#annulla'))=>{if(!box)return;(modal.open?modal:document.body).append(box);if(box.dataset.chiavi)box.showPopover?.()};
// ---- «Annulla»: una riga per ogni cosa tolta, sopra la barra. Un altro avviso non la copre, e per i biglietti resta anche se riapri l'app
const PER_ANNULLARE=8000;
let annulli=[],annullaTimer;
function conAnnulla(k,testo,fai,fino=Date.now()+PER_ANNULLARE){annulli=[...annulli.filter(a=>a.k!==k),{k,testo,fai,fino,tid:T.id}];mostraAnnulli()}
function mostraAnnulli(){
 annulli=annulli.filter(a=>a.fino>Date.now());clearTimeout(annullaTimer);
 const box=$('#annulla'),qui=annulli.filter(a=>a.tid===T.id),chiavi=qui.map(a=>a.k).join();
 if(box&&box.dataset.chiavi!==chiavi){box.dataset.chiavi=chiavi;box.innerHTML=qui.map(a=>`<div><span>${esc(a.testo)}</span>${click('annulla:'+a.k,'Annulla','recover','aria-label="Annulla: '+esc(a.testo)+'"')}</div>`).join('');if(chiavi)posaAnnulli(box);else if(box.matches(':popover-open'))box.hidePopover()}
 if(annulli.length)annullaTimer=setTimeout(mostraAnnulli,Math.min(...annulli.map(a=>a.fino))-Date.now()+20)
}
function annulla(k){
 const a=annulli.find(a=>a.k===k&&a.tid===T.id);annulli=annulli.filter(x=>x!==a);mostraAnnulli();
 if(a)a.fai()
}
const TABELLE={stops:'stops',books:'bookings',activities:'activities',pack:'checklist',money:'spese',saldi:'rimborsi',docs:'allegati'};
const nomeVoce=(c,x)=>c==='saldi'?'il rimborso di '+money(x.value,x.cur):'«'+(c==='books'?bookLabel(x):x.city||x.name)+'»';
// La voce torna dov'era, nel piano da cui l'avevi tolta anche se adesso ne guardi un altro
function rimetti(c,x,com,piano){
 const qui=T.piano;if(T.piani&&piano&&piano!==qui)K.mostraPiano(T,piano);
 if(!get(c,x.id)){
  if(c==='books')T.docs=T.docs.filter(d=>!x.files?.some(f=>f.id===d.id));
  T[c].splice(com?.i??T[c].length,0,x);
  if(com?.tappa){if(com.tappa.fav)T.fav.push(x.id);for(const b of T.books)if(!b.stop&&com.tappa.libri.includes(b.id))b.stop=x.id}
  for(const [k,v] of com?.segni||[])T.resolved[k]??=v;
  K.salva(T)
 }
 if(T.piano!==qui)K.mostraPiano(T,qui);
 render();toast(c==='books'?'Biglietto ripristinato':'Ripristinato')
}
const annullaVoce=(c,x,com,piano,fino)=>conAnnulla(TABELLE[c]+':'+x.id,cap(nomeVoce(c,x))+(['stops','activities','money'].includes(c)?' eliminata':' eliminato'),()=>rimetti(c,x,com,piano),fino);
// Dopo aver riaperto l'app: quelle che si possono ancora annullare
const riprendiAnnulli=()=>{for(const a of K.annullabili(T)){
 const c=Object.keys(TABELLE).find(k=>a.chiave.startsWith(TABELLE[k]+':'));
 if(c&&a.cosa){const {inPiano,com,...x}=a.cosa;annullaVoce(c,x,com,inPiano,a.fino)}
}};

// ---- Uscire, da qui o da tutti i dispositivi. Prima si dice che cosa si perde; per il telefono perso non si aspetta niente
const nMod=n=>n===1?'1 modifica':n+' modifiche';
async function uscita(ovunque,provato){
 if(!ovunque&&!provato){toast('Controllo che sia tutto inviato…');await K.sincronizza()}
 const {quante:n,scelte}=await K.soloQui();
 if(!n&&!ovunque)return K.esci();
 const altri=ovunque?'<p>Gli altri dispositivi si chiudono entro un’ora, se sono collegati. Uno spento o senza rete se ne accorge solo quando si ricollega: fino ad allora le copie restano lì, e Kippu non può dirti se sono state cancellate. Se qualcuno può conoscere la tua password, cambiala.</p>':'';
 show(ovunque?'Uscire da tutti i dispositivi?':'Uscire da questo dispositivo?',(n?`<p><b>${nMod(n)} ${n===1?'sta':'stanno'} solo su questo dispositivo.</b> Se esci adesso ${n===1?'si perde':'si perdono'} e il gruppo non ${n===1?'la':'le'} vedrà.${scelte?' '+(scelte===1?'Una aspetta':scelte+' aspettano')+' una tua scelta: la trovi nel viaggio, in alto.':''}</p>`:'<p>Vale anche per questo: poi rientri. Qui è già tutto inviato.</p>')+altri+`<div class="formerr" role="alert"></div>
 <div class="actions scelte">${btn('close','Annulla','','btn subtle')}${n>scelte?btn('sincronizzaprima:'+(ovunque?1:''),'Invia prima','RefreshCw','btn subtle'):''}${btn('uscitasi:'+(ovunque?1:'')+':'+n,n?'Esci subito e scarta '+nMod(n):'Esci ovunque','','btn redbtn')}</div>`)
}
const fermaUscita=si=>modal.querySelectorAll('.actions button').forEach(b=>b.disabled=si);
async function sincronizzaPrima(ovunque){fermaUscita(true);toast('Mando le modifiche…');await K.sincronizza();return uscita(ovunque,true)}
async function uscitaSi(ovunque,n){
 fermaUscita(true);err('');
 if((await K.soloQui()).quante>n)return uscita(ovunque,true);   // intanto se n'è aggiunta una
 try{await(ovunque?K.esciOvunque():K.esci())}
 catch(x){err((x.stato?'Non sono riuscito a chiudere gli altri dispositivi. ':'Non so se gli altri dispositivi sono stati chiusi: la risposta non è arrivata. ')+'Qui non ho toccato niente: riprova.');fermaUscita(false)}
}
const notificheUI=()=>show('Notifiche su questo dispositivo',K.notificheIncerte()?`<p>Non sono riuscito a disattivarle: potrebbero ancora arrivare. Riprova quando c’è rete, oppure togli il permesso a Kippu nelle impostazioni del browser o del telefono.</p><div class="actions">${btn('close','Chiudi','','btn subtle')}${btn('notificheno','Riprova a disattivarle','','btn redbtn')}</div>`:K.notificheAttive()?`<p>Sono attive: ti avviso quando un compagno cambia qualcosa.</p><div class="actions">${btn('notificheno','Disattiva qui','','btn subtle')}${btn('close','Va bene','','btn ink')}</div>`:
 `<p>Ti avviso quando un compagno cambia qualcosa. Che cosa vuoi leggere anche a schermo bloccato?</p><div class="card">${row('notifichesi:poco',dot('Lock','sand'),'Solo che c’è una novità','«Il viaggio è cambiato», senza dettagli')}${row('notifichesi:tutto',dot('Bell','lilac'),'Anche che cosa è cambiato','Chi può vedere lo schermo legge nomi e luoghi')}</div>`);

// ---- Dove vanno i dati. Ogni frase dice quello che fa il codice: se cambia un servizio, cambia anche qui
const datiUI=()=>show('Dove vanno i tuoi dati',`<div class="datiUI">${[
 ['Chi li vede',['Programma, biglietti con i loro file, spese e valigia: tutti i compagni di quel viaggio.','I file in Documenti: solo tu, finché non li condividi.']],
 ['Che cosa esce da Kippu',['Mail, biglietti, immagini, voce e link dei video vanno a Gemini (Google) solo quando tocchi «Leggi» o «Trova i posti». Kippu chiede di non conservarli; Google può tenerne comunque una copia per 55 giorni, solo per i controlli contro gli abusi.','In SideQuest, se tocchi «Scrivi», a Gemini vanno solo il nome della città e dove si trova. Le missioni che scrive servono a tutti i viaggi in quella città.','I nomi dei luoghi, le zone e le date che servono a mappe, guide e meteo vanno a OpenStreetMap, Photon, OpenFreeMap, EOX (le foto dal satellite), Wikipedia, Wikivoyage e Open-Meteo. Kippu non aggiunge il tuo nome né la tua email.','I percorsi e i posti di Esplora li chiede il server di Kippu, non il tuo telefono, a Valhalla e OSRM (le strade), a Overpass e Photon (i luoghi), a Hot Pepper (i ristoranti in Giappone) e, se è acceso, a Transitous (i mezzi). Ricevono solo i punti di partenza e di arrivo, o la zona. Le risposte restano sul server di Kippu, senza scritto chi le ha chieste; se si parte da dove ti trovi, non resta niente e il punto è arrotondato a una decina di metri.','Per trovare le foto dei luoghi, il server di Kippu manda a Wikipedia, Wikidata e Wikimedia Commons il nome, la città e la zona del posto; le risposte restano sul server come quelle dei percorsi. Le immagini poi il telefono le scarica da Wikimedia. In La mia mappa, con Fotografie su «Mai», le foto non si scaricano e il nome parte solo quando apri la scheda di un posto, per la descrizione.','Google Maps si apre solo se tocchi un suo link. L’accesso e le notifiche passano da Firebase (Google).']],
 ['La tua posizione',['Si chiede solo quando la accendi dalla mappa, e si spegne quando esci dalla mappa. Non la vedono i compagni e non resta salvata.','Per calcolare la strada da dove sei, la posizione passa dal server di Kippu e arriva al servizio dei percorsi: il risultato non viene conservato. La zona che guardi serve anche a caricare la mappa e a cercare lì vicino.','Se tocchi «Registra la passeggiata», il percorso resta solo su questo dispositivo finché non lo cancelli o esci.']],
 ['Su questo dispositivo',['Restano una copia dei viaggi e dei titoli, per usarli senza rete, e le modifiche non ancora inviate. Quando esci si cancellano.','Se perdi il telefono, «Esci da tutti i dispositivi» lo scollega. Le copie che ha già si cancellano quando torna in rete.']],
 ['Se elimini l’account',['Spariscono nome, email, foto e documenti privati. Quello che hai condiviso resta ai compagni, e nelle spese diventi «Utente eliminato».']]
].map(([t,l])=>`<h3>${t}</h3>${l.map(x=>`<p>${x}</p>`).join('')}`).join('')}</div><div class="actions">${btn('close','Ho capito','','btn ink')}</div>`);

// ---- Pronto senza rete: i dati del viaggio e i file, uno per uno. Un segno verde solo dopo aver riletto la copia
const STATIFILE={controllo:['Clock3','Controllo…','sand'],pronto:['CircleCheck','Disponibile senza rete','green'],manca:['Download','Solo con la rete','sand'],carico:['RefreshCw','Download in corso…','blue'],spazio:['CircleAlert','Spazio finito: file non salvato','red'],tolto:['CircleAlert','Il file non c’è più','red'],rete:['CircleAlert','Non scaricato: serve la rete','red']};
const quandoCopia=ms=>ms?new Date(ms).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
const statoFile=(stato,quando)=>{const [i,t]=STATIFILE[stato];return ico(i,15)+'<span>'+t+(stato==='pronto'&&quando?' · scaricato il '+quandoCopia(quando):'')+'</span>'};
const titoliViaggio=()=>sortedBooks().flatMap(b=>(b.files||[]).map(f=>({f,b})));
const fileDi=id=>[...T.docs,...T.books.flatMap(b=>b.files||[])].find(f=>f.id===id);
// v: {f: il file, b: il suo biglietto, apri: l'azione del nome, senzaNome, extra: altri bottoni}
const righeCopia=new Map();
function rigaCopia(v,stato='controllo',quando){
 const {f,b,apri='apricopia:'+f.id,senzaNome,extra=''}=v;righeCopia.set(f.id,v);
 return `<div class="copia" data-copia="${esc(f.id)}"><div>${senzaNome?'':btn(apri,f.name,'FileText','textbtn')}${b?'<small>'+esc(bookLabel(b))+' · '+short(b.date)+'</small>':''}<small class="copiaStato" data-stato="${stato}">${statoFile(stato,quando)}</small></div>
 <div class="copiaFai">${stato==='pronto'?ib('rifaicopia:'+f.id,'RefreshCw','Aggiorna la copia di '+f.name,'icon',18)+ib('toglicopia:'+f.id,'Trash2','Rimuovi la copia locale di '+f.name,'icon',18):['carico','tolto','controllo'].includes(stato)?'':btn('salvacopia:'+f.id,'Tieni senza rete','Download','btn subtle')}${extra}</div></div>`
}
// Rilegge davvero ogni copia mostrata nella finestra, e lo scrive accanto al file
async function segnaOffline(){
 await Promise.all([...modal.querySelectorAll('[data-copia]')].map(async r=>{
  const v=righeCopia.get(r.dataset.copia),{stato,quando}=await K.copia(v.f);
  if(r.isConnected)r.outerHTML=rigaCopia(v,stato,quando)
 }));
 contaTitoli()
}
async function prontoUI(){
 const titoli=titoliViaggio(),docs=T.docs.map(f=>({f}));
 show('Pronto senza rete',`<p id="prontoDati" role="status">Controllo le copie…</p><div id="prontoVoci" class="copie"></div>${titoli.length?`<h3 id="prontoTitoli">I tuoi biglietti</h3>`:'<p>Non hai ancora allegato file ai biglietti.</p>'}<div id="copieTitoli" class="copie">${titoli.map(v=>rigaCopia(v)).join('')}</div>${docs.length?'<h3>Documenti</h3><small>Questi non si scaricano da soli: scegli tu quali tenere su questo dispositivo.</small><div class="copie">'+docs.map(v=>rigaCopia(v)).join('')+'</div>':''}
 ${info('Le copie servono quando non c’è rete. La mappa di riserva ha i contorni e le tue tappe: per avere anche le strade, scarica le città qui sotto. Il browser può comunque cancellarle se manca spazio: ricontrolla prima di partire. Un biglietto che la compagnia vuole nella sua app resta solo lì.')}
 ${T.stops.length?row('mpstrumento:scarica',dot('Map','blue'),'Mappa delle città','Anche le strade, città per città'):''}<div class="actions">${btn('preparatutto','Prepara senza rete','Download','btn redbtn')}</div>`);
 await segnaOffline();disegnaDati(await K.prontezza(T))
}
// Che cosa serve per riaprire l'app su questo viaggio, voce per voce. La mappa è un di più: se manca lo si dice, ma il resto è pronto lo stesso
const VOCI={app:'L’app',profilo:'Il tuo profilo',elenco:'L’elenco dei viaggi',dettaglio:'Questo viaggio',mappa:'Mappa di riserva'};
const STATIVOCE={disponibile:['CircleCheck','pronto',q=>'Disponibile'+(q?' · scaricato il '+q:'')],vecchia:['CircleAlert','rete',q=>'Aggiornamento non riuscito: resta la copia del '+q],manca:['CircleAlert','rete',()=>'Manca'],ignoto:['CircleAlert','rete',()=>'Non riesco a controllare']};
// L'app ha parole sue: la versione nuova può non essere arrivata intera, e allora si apre quella di prima
const VOCEAPP={vecchia:'Aggiornamento a metà: senza rete si apre la versione di prima',manca:'Non è finito: riprova con la rete prima di partire'};
function disegnaDati(p){
 if(!$('#prontoDati'))return;
 const st=Object.keys(VOCI).filter(k=>k!=='mappa').map(k=>p[k].stato),{quante:n,scoperte}=K.statoDi(T);
 const l=[...document.querySelectorAll('#copieTitoli .copiaStato')],si=l.filter(x=>x.dataset.stato==='pronto').length;
 const titoli=!l.length?' disponibile':si===l.length?(si===1?' e 1 biglietto':' e '+si+' biglietti')+' disponibili':' e '+si+' biglietti su '+l.length+' disponibili';
 const testo=st.includes('ignoto')?'Non riesco a controllare le copie su questo dispositivo':st.includes('manca')?'Non è pronto: senza rete questo viaggio non si apre':st.includes('vecchia')?'Aggiornamento non riuscito: senza rete vedi la copia di prima':'Viaggio'+titoli;
 const bene=st.every(x=>x==='disponibile')&&si===l.length&&!(n&&scoperte);
 $('#prontoDati').innerHTML=ico(bene?'CircleCheck':'CircleAlert',17)+' <b>'+testo+'.</b> '+(p.mappa.stato==='disponibile'?'Mappa di riserva scaricata.':'Mappa non scaricata.')+(n?' '+n+(n===1?' modifica solo ':' modifiche solo ')+(scoperte?'in questa pagina: non chiuderla.':'su questo dispositivo, da inviare.'):'')+' <small>Controllato alle '+new Date().toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})+'</small>';
 $('#prontoVoci').innerHTML=Object.entries(VOCI).map(([k,nome])=>{const [i,colore,t]=STATIVOCE[p[k].stato];return `<div class="copia" data-voce="${k}" data-stato="${p[k].stato}"><div>${nome}<small class="copiaStato" data-stato="${k==='mappa'&&colore==='rete'?'':colore}">${ico(i,15)}<span>${k==='app'&&VOCEAPP[p[k].stato]&&(p[k].stato!=='manca'||p[k].perche)?VOCEAPP[p[k].stato]+(p[k].perche==='spazio'?'. Spazio insufficiente':''):t(quandoCopia(p[k].quando))}</span></small></div></div>`}).join('');
 return bene
}
function contaTitoli(){
 const h=$('#prontoTitoli'),l=[...document.querySelectorAll('#copieTitoli .copiaStato')];
 if(h)h.textContent='Biglietti disponibili '+l.filter(x=>x.dataset.stato==='pronto').length+' su '+l.length
}
async function rifaiCopia(id,togli){
 const v=righeCopia.get(id);if(!v)return;
 const disegna=(s,q)=>{const r=$('[data-copia="'+CSS.escape(id)+'"]');if(r){const f=r.contains(document.activeElement);r.outerHTML=rigaCopia(v,s,q);if(f)$('[data-copia="'+CSS.escape(id)+'"] button')?.focus()}contaTitoli()};
 if(togli){await K.togliCopia(v.f);return disegna('manca')}
 const prima=await K.copia(v.f);disegna('carico');
 const s=await K.salvaCopia(v.f,T),ora=await K.copia(v.f);
 // Se l'aggiornamento non riesce resta buona la copia di prima
 disegna(ora.stato==='pronto'?'pronto':s,ora.quando);
 if(s!=='pronto'&&prima.stato==='pronto')toast('Non aggiornato: resta la copia di prima')
}
async function preparaTutto(el){
 el.disabled=true;$('#prontoDati').textContent='Scarico e ricontrollo…';
 try{
  const p=await K.preparaDati(T);
  for(const {f} of titoliViaggio())if((await K.copia(f)).stato!=='pronto')await rifaiCopia(f.id);
  $('#prontoDati')?.scrollIntoView({block:'nearest'});
  toast(disegnaDati(p)?'Pronto per l’uso senza rete':'Non è ancora tutto pronto: guarda cosa manca')
 }finally{el.disabled=false}
}
