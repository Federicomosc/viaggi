'use strict';
// Ricerca, Altro, impostazioni, i comandi (fai) e l’avvio. Si carica per ultimo: usa tutti gli altri
function searchItems(){
 return [
 ...T.stops.map((s,i)=>[s.city,'Tappa · '+range(s.start,s.end),'city:'+i,'MapPin']),
 ...sortedBooks().map(b=>{
  const titolo=miniTitle(b),[icona,tipo]=types[b.type],nome=b.name!==titolo&&b.name;
  const ripete=nome&&clean(nome).split(' ',1)[0]===clean(tipo);
  const descrizione=[!ripete&&tipo,nome,short(b.date),b.dep].filter(Boolean).join(' · ');
  return [titolo,descrizione,'ticket:'+b.id,icona,[b.code,b.number,b.a,b.b,b.from,b.to,b.area,b.seat,b.via,b.note,b.arr,b.date,short(b.end),isBooked(b)?'prenotato':'da prenotare'].join(' ')]
 }),
 ...T.activities.map(a=>[a.name,'Programma · '+short(a.date)+(a.time?' · '+a.time:''),'mostra:'+a.id+':'+a.date,'Calendar',[a.place,a.via,a.date,a.reserve].join(' ')]),
 ...T.money.map(a=>[a.name,['Spesa',a.data&&short(a.data),money(a.value,a.cur)].filter(Boolean).join(' · '),'expense:'+a.id,'Wallet',a.cat+' '+(a.data||'')]),
 ...T.pack.map(a=>[a.name,'Valigia','pack:'+a.id,'Backpack',a.cat]),
 ...records().map(a=>[a.name,'Documento · '+families[a.cat][0],a.ref&&a.id?'getfile:'+a.action.slice(7)+':'+a.id:a.action,families[a.cat][1],[a.ref,ownerName(a),a.filename].join(' ')])]
}
function searchModal(cercato='',ritorno=false){
 show('Cerca nel viaggio',`<input type="search" aria-label="Ricerca" aria-controls="results" placeholder="Città, voli, attività, documenti…" id="query" value="${esc(cercato)}"${ritorno?'':' autofocus'}><small role="status" id="esitoRicerca"></small><div id="results"></div>`);
 // Il testo si prepara una volta sola, e si disegnano le prime righe: mille non le legge nessuno
 const QUANTI=60,pool=searchItems().map(x=>[x,clean([x[0],x[1],x[4]].join(' '))]);
 const campo=$('#query'),lista=$('#results'),esito=$('#esitoRicerca');
 function draw(){
  const q=clean(campo.value),parti=q.split(/\s+/),matches=pool.filter(([,t])=>parti.every(p=>t.includes(p)));
  const n=matches.length;
  esito.textContent=!n?'Nessun risultato.':n>QUANTI?'Primi '+QUANTI+' di '+n+' risultati. Restringi la ricerca.':n===1?'1 risultato':n+' risultati';
  lista.innerHTML=matches.slice(0,QUANTI).map(([[n,s,a,i]])=>row(a,dot(i,'blue'),n,s)).join('')
 }
 campo.oninput=draw;
 // Con Tab o le frecce la riga deve restare interamente sotto la testata fissa.
 lista.parentElement.addEventListener('focusin',e=>{
  const r=e.target.getBoundingClientRect();
  const sopra=modal.querySelector('.dhead').getBoundingClientRect().bottom+8,sotto=modal.getBoundingClientRect().bottom-8;
  if(r.top<sopra||r.bottom>sotto)modal.scrollTop+=r.top-sopra-Math.max(0,(sotto-sopra-r.height)/2)
 });
 campo.onkeydown=lista.onkeydown=e=>{
  if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  if(e.target===campo&&e.key==='Enter'&&campo.value.trim()){
   e.preventDefault();if(!e.repeat)lista.firstElementChild?.click();return
  }
  if(e.key==='ArrowDown'||e.key==='ArrowUp'&&e.target!==campo){
   e.preventDefault();
   const prossimo=e.target===campo?lista.firstElementChild:e.key==='ArrowUp'?e.target.previousElementSibling||campo:e.target.nextElementSibling;
   prossimo?.focus({preventScroll:true})
  }
 };
 draw()
}
// Le cose che servono in viaggio stanno sopra; a viaggio finito salgono i ricordi
function altroUI(){
 const viaggio=['Per il viaggio',[['go:docs','Files','Documenti'],['go:money','Wallet','Spese'],['go:bag','Backpack','Valigia'],...(T.stops.length?[['emergenze','Phone','Emergenze']]:[]),['pronto','CloudDownload','Senza rete'],['calendario','CalendarPlus','Calendario'],['planpdf','Download','Scarica PDF']]],
  ricordi=['Gioco e ricordi',[['passport','Stamp','Passaporto'],['mpstrumento:ricordi','Camera','Ricordi'],['mpstrumento:riproduci','Play','Rivedi il viaggio']]];
 return (oggiLi()>T.end?[ricordi,viaggio]:[viaggio,ricordi]).map(([t,v])=>`<section class="menugruppo"><h3>${t}</h3>${v[0][0]==='passport'?questBanner():''}${menu(v)}</section>`).join('')+row('settings',dot('Settings'),'Impostazioni','Viaggio, profilo e notifiche')
}
const menu=(items)=>`<div class="menugrid">${items.map(([a,i,n],k)=>click(a,dot(i,colors[k%5])+esc(n),'menuitem')).join('')}</div>`;
// Il menu Aggiungi: le tre cose di ogni giorno in grande, quelle che legge Kippu, e il resto in piccolo
const aggiungiUI=()=>{
 const voce=(a,i,n,sotto='')=>click(a,ico(i,22)+`<span><b>${n}</b>${sotto?`<small>${sotto}</small>`:''}</span>`);
 const carta=(a,d,n)=>click(a,`<svg viewBox="0 0 80 66" aria-hidden="true">${d}</svg><b>${n}</b>`);
 return `<div class="ag-carte">${carta('newbook','<g transform="rotate(-7 40 33)"><path class="foglio" d="M12 13h56a5 5 0 0 1 5 5v10a5 5 0 0 0 0 10v10a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V38a5 5 0 0 0 0-10V18a5 5 0 0 1 5-5z"/><path fill="#202321" d="M12 13h56a5 5 0 0 1 5 5v6H7v-6a5 5 0 0 1 5-5z"/><path stroke="#b8b1a2" stroke-dasharray="3 3" d="M54 27v23"/><path stroke="#202321" stroke-width="3" d="M16 34h28M16 42h17"/><path stroke="#ee5426" stroke-width="2.5" d="M59 33h7M59 38.5h7M59 44h7"/></g>','Biglietto')}${carta('newact','<g transform="rotate(4 40 33)"><rect class="foglio" x="18" y="10" width="44" height="47" rx="6"/><path fill="#ee5426" d="M18 24v-8a6 6 0 0 1 6-6h32a6 6 0 0 1 6 6v8z"/><path stroke="#1a1918" stroke-width="3" stroke-linecap="round" d="M29 6v8M51 6v8"/><path stroke="#b8b1a2" stroke-width="4" d="M27 33h6M37 33h6M47 33h6M27 41h6M47 41h6M27 49h6M37 49h6"/><path stroke="#ee5426" stroke-width="6" d="M36 41h8"/></g>','Attività')}${carta('newmoney','<g transform="rotate(-3 40 33)"><path class="foglio" d="M22 6h36v54l-6-4-6 4-6-4-6 4-6-4-6 4z"/><path stroke="#b8b1a2" stroke-width="3" d="M29 16h12M29 24h15M29 32h9M48 16h4M48 24h4M48 32h4"/><path stroke="#1a1918" stroke-width="4.5" d="M29 44h13"/><path stroke="#ee5426" stroke-width="4.5" d="M46 44h6"/></g>','Spesa')}</div>
 <div class="ag-legge"><b class="ag-tit">Kippu legge per te</b><div>${voce('import','ScanText','Prenotazioni','Da mail, PDF o foto')}${voce('video','Video','Posti','Da link o video')}</div></div>
 <div class="ag-altro">${[['newstop','MapPin','Tappa'],['newpack','Backpack','In valigia'],['newdoc','Files','Documento'],['invite','Users','Invita']].map(([a,i,n])=>voce(a,i,n)).join('')}</div>`
};
// Due schede: il viaggio aperto, che si modifica lì, e quello che riguarda solo te
const schedeImpostazioni=k=>`<div class="modebar schede" role="group" aria-label="Impostazioni">${[['viaggio','Il viaggio'],['tu','Il mio profilo']].map(([v,n])=>`<button type="button" data-k="${v}" class="${v===k?'current':''}" aria-pressed="${v===k}">${n}</button>`).join('')}</div>`;
const profiloImpostazioni=()=>{
 const p=io();
 return `<div class="inline">${faccia(p.nome,p.foto,48)}<div><h3>${esc([p.nome,p.cognome].filter(Boolean).join(' '))}</h3><small>${esc(p.email)}</small></div>${ib('profilo','Pencil','Modifica il tuo nome','icon outline',17)}</div>
 <b class="sp-tit">Tema</b>${filters('theme',{light:'Chiaro',dark:'Scuro',auto:'Automatico'},state.theme)}
 ${`<div class="card">${row('notifiche',dot('Bell','lilac'),'Attiva le notifiche','Quando un compagno cambia qualcosa')}${state.trips.length&&nav!=='trips'?row('mpstrumento:aspetto',dot('Map','blue'),'Mappa e posizione','Stile, foto, nomi e percorsi'):''}${row('dati',dot('Info','green'),'Dove vanno i tuoi dati','Chi li vede e che cosa esce da Kippu')}${row('esci',dot('DoorOpen','sand'),'Esci','Da questo dispositivo')}${row('esciovunque',dot('LockKeyhole','blue'),'Esci da tutti i dispositivi','Se hai perso il telefono')}${row('eliminaaccount',dot('Trash2','red'),'Elimina il mio account','Non si può tornare indietro')}</div>`}`
};
const settings=scheda=>state.trips.length&&nav!=='trips'?tripForm(false,scheda):show('Impostazioni',profiloImpostazioni());
function profilo(){
 submitBox('Il tuo profilo',input('Nome','name',K.io.nome,'text','maxlength="40" autocomplete="given-name"')+input('Cognome','cognome',K.io.cognome,'text','maxlength="40" autocomplete="family-name"',false),async v=>{
 if(!v.name.trim())return err('Scrivi il tuo nome.');
 await K.profilo({nome:v.name.trim(),cognome:v.cognome.trim()});if(T.people[0])T.members[0]=v.name.trim();render();settings('tu')
 })
}
function confirmD(title,text,action,label='Conferma'){show(title,`<p>${esc(text)}</p><div class="actions">${btn('close','Annulla','','btn subtle')}${btn(action,label,'','btn redbtn')}</div>`)}
async function goTrip(id,pagina='home'){
 let t=state.trips.find(t=>t.id===id);
 if(!t)return go('trips');
 if(!t.caricato){toast('Apro il viaggio…');try{t=await K.apri(id)}catch(x){return toast(x.message)}}
 statusBox.classList.remove('visible');   // «Apro il viaggio…» ha finito
 if(shownScreen)ricordaPunto();
 T=t;state.selected=T.id;spReset();day=T.start;
 K.scelto(T.id);
 go(pagina);riprendiAnnulli();daDecidere(T.id)
}
document.addEventListener('submit',async e=>{
 const f=e.target;if(f.id!=='edit')return;
 e.preventDefault();
 if(f.getAttribute('aria-busy')==='true'||!modal.open||!modal.contains(f))return;
 const fd=new FormData(f),b=f.querySelector('button:not([type=button])');
 f.setAttribute('aria-busy','true');if(b)b.disabled=true;
 try{await formAction?.(Object.fromEntries(fd),fd)}
 catch(x){if(modal.open&&f.isConnected)err(x?.stato!=null?x.message:'Qualcosa non va: controlla e riprova.')}
 finally{f.removeAttribute('aria-busy');if(b)b.disabled=false}
});
// Il viaggio aperto non c'è più: si torna all'elenco
function dopoAddio(){
 T=state.trips[0]||initTrip('Kippu',oggiQui(),oggiQui());state.selected=T.id;day=T.start;go('trips')
}
// Senza rete si sa già quali file non si apriranno: una scheda vuota che si apre e si chiude non serve a nessuno.
// Si guarda una volta per volta che la rete manca, non a ogni disegno: rileggere le copie costa
const mancanti=new Set();let guardati='';
async function guardaMancanti(){
 if(!K.offline?.()){guardati='';return mancanti.clear()}
 const file=[...sortedBooks().flatMap(b=>b.files||[]),...T.docs],ora=T.id+':'+file.map(f=>f.id);if(ora===guardati)return;
 guardati=ora;mancanti.clear();
 for(const f of file){const {stato}=await K.copia(f);if(guardati!==ora)return;if(stato==='manca'&&!f.data)mancanti.add(f.id)}
}
// Il file si apre in una scheda tutta sua, col lettore del telefono o del computer: da lì si salva o si stampa
async function apriFile(f){
 if(mancanti.has(f.id)){
  const s=await K.salvaCopia(f,T);if(s!=='rete')mancanti.delete(f.id);
  return toast(s==='rete'?'Questo file non è su questo dispositivo: per aprirlo serve la rete.':s==='tolto'?'Questo file non c’è più, o è stato sostituito.':'La rete è tornata: toccalo di nuovo per aprirlo.')
 }
 const scheda=attesa('Apro il file…');
 if(!scheda)return toast(BLOCCATA);
 try{
  let file=await leggiFile(f);
  if(scheda.closed)return;
  // Se manca il lettore PDF, la navigazione diretta può lasciare una scheda vuota.
  // Una copia autonoma consente di salvare il file anche dopo aver chiuso Kippu.
  if(navigator.pdfViewerEnabled===false&&file.type.split(';')[0]==='application/pdf'){
   const nome=esc((f.name||'Documento').replace(/\.pdf$/i,'')+'.pdf');
   const dati=await fileData(file);
   file=new Blob([`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${nome} · Kippu</title><style>
    :root{color-scheme:light dark}body{margin:12vh auto;padding:24px;max-width:28rem;font:1rem/1.5 system-ui;background:light-dark(#f8f7f4,#15181c);color:light-dark(#202321,#fbf6ed)}
    b{color:light-dark(#c24410,#ff937c)}h1{font-size:1.55rem;overflow-wrap:anywhere}a{display:inline-block;padding:12px 20px;border-radius:10px;background:#c24410;color:white;font-weight:700;text-decoration:none}
    </style><main><b>Kippu</b><h1>${nome}</h1><p>Il browser non può mostrare l’anteprima. Scarica il PDF per aprirlo sul dispositivo.</p><a download="${nome}" href="${esc(dati)}">Scarica PDF</a></main></html>`],{type:'text/html;charset=utf-8'})
  }
  if(scheda.closed)return;
  const url=URL.createObjectURL(file);
  scheda.location=url;
  const pulisci=setInterval(()=>{
   if(scheda.closed){clearInterval(pulisci);URL.revokeObjectURL(url)}
  },10000)
 }catch(x){scheda.close();toast(x.message||'Non sono riuscito ad aprirlo. Riprova.')}
}
$('.salta')?.addEventListener('click',()=>{const m=$('main');if(m){m.tabIndex=-1;m.focus()}});
// Un'azione che aspetta il server: se dice di no, mostra il motivo
const chiediServer=async fn=>{try{return await fn()}catch(x){toast(x.message)}};
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-do]');if(!el)return;
 // Un bottone che porta altrove, premuto dentro un modulo già toccato: prima si decide che farne di quello che hai scritto
 if(toccato()&&modal.contains(el)&&!RESTA.has(el.dataset.do.split(':')[0]))return chiudi(()=>fai(el));
 const [act,id]=el.dataset.do.split(':');
 if(RESTA.has(act))return fai(el);
 const torna=tornaDa(act,id,el.dataset.do),titolo=modal.open&&$('#modalName')?.textContent,prima=tornaA,modulo0=modal.querySelector('form.prenota'),r=fai(el);
 tornaA=!modal.open?null:$('#modalName')?.textContent===titolo?prima:torna;
 const f=modal.querySelector('form.prenota');if(f&&f!==modulo0)modal.dataset.via=el.dataset.do;
 return r
});
// Quello che stai scrivendo sopravvive a una ricarica (il telefono chiude le pagine mentre guardi la mail).
// Sta solo in questa scheda del browser, e sparisce quando salvi, chiudi o esci
document.addEventListener('input',e=>{
 const f=e.target.closest?.('form.prenota');if(!modal.dataset.via||!f||!modal.open)return;
 try{sessionStorage.setItem(BOZZA,JSON.stringify({chi:T.people[0]?.uid,viaggio:T.id,nav,day,via:modal.dataset.via,campi:[...new FormData(f)].filter(c=>typeof c[1]==='string')}))}catch{}
});
function riprendiBozza(){
 let b;try{b=JSON.parse(sessionStorage.getItem(BOZZA))}catch{}
 buttaBozza();
 if(!b||b.viaggio!==T.id||b.chi!==T.people[0]?.uid||modal.open)return;
 if(withinTrip(b.day))day=b.day;
 fai({dataset:{do:b.via}});
 const v=Object.fromEntries(b.campi),tipo=v.type||v.kind||v.dove;
 if(tipo)modal.querySelector('.tipi [aria-pressed=false][data-k="'+CSS.escape(tipo)+'"]')?.click();
 const f=modal.querySelector('form.prenota');if(!f)return close();
 // Prima i valori, poi gli avvisi: un campo che ne propone un altro non deve coprire quello scritto da te
 const campi=[...f.elements].filter(c=>c.name&&c.type!=='file'),ha=c=>b.campi.some(([n,x])=>n===c.name&&x===c.value);
 const metti=()=>{for(const c of campi)if(/^(checkbox|radio)$/.test(c.type))c.checked=ha(c);else if(c.name in v&&c.type!=='hidden')c.value=v[c.name]};
 const cambiati=campi.filter(c=>/^(checkbox|radio)$/.test(c.type)?c.checked!==ha(c):c.name in v&&c.value!==v[c.name]);
 metti();for(const c of cambiati){c.dispatchEvent(new Event('input',{bubbles:true}));metti()}
 // Anche una seconda ricarica consecutiva deve ritrovare la bozza, inclusa la sola categoria.
 modal.dataset.via=b.via;segnaToccato();
 try{sessionStorage.setItem(BOZZA,JSON.stringify(b))}catch{}
 toast('Bozza ripristinata')
}
// iPhone non rimpicciolisce la pagina quando sale la tastiera: la finestra si alza da sola, così «Salva» si vede
if(window.visualViewport){
 const vv=window.visualViewport,alza=()=>modal.style.setProperty('--tastiera',(vv.scale<1.05?Math.max(0,Math.round(window.innerHeight-vv.height-vv.offsetTop)):0)+'px');
 vv.addEventListener('resize',alza);vv.addEventListener('scroll',alza)
}
// Toccando un bottone il campo non perde il cursore: se no la tastiera scende, la finestra si sposta e il tocco va a vuoto
modal.addEventListener('mousedown',e=>{if(e.target.closest('button')&&document.activeElement?.matches('input,textarea'))e.preventDefault()});
const RESTA=new Set(['close','scartamodifiche','continua','theme','condividi','calendario','locate','delete','remove']);
// Ogni passaggio conserva anche il precedente. Esempio: ricerca → biglietto → modifica.
function tornaDa(act,id,comando){
 if(!modal.open)return null;
 const q=$('#query')?.value;
 const apri=q!=null?()=>searchModal(q,true):
   act==='editbook'?()=>details(get('books',id)):
   act==='editdoc'?()=>documentDetail(get('docs',id)):
   act==='profilo'?()=>settings('tu'):null;
 if(!apri)return null;
 const prima=tornaA,y=modal.scrollTop;
 return ()=>{
  apri();tornaA=prima;
  modal.querySelector('[data-do="'+CSS.escape(comando)+'"]')?.focus({preventScroll:true});
  modal.scrollTop=y
 }
}
// Due tocchi di fila nello stesso punto: se il primo ha cambiato quello che c'è lì sotto, il secondo non era per lui
let tocco={t:-1e9};
const RIPETE=/^(toggle|vsi|vno):/;
document.addEventListener('click',e=>{
 if(!e.isTrusted||!e.clientX&&!e.clientY)return;   // da tastiera, o dal codice
 const su=e.target.closest('[data-do]')?.dataset.do||'',qui=[nav,modal.open,modal.open&&$('#modalName')?.textContent,!!modal.querySelector('.scarto')].join('|');
 const vicino=e.timeStamp-tocco.t<400&&Math.hypot(e.clientX-tocco.x,e.clientY-tocco.y)<25;
 if(vicino&&(qui!==tocco.qui||RIPETE.test(su)&&RIPETE.test(tocco.su)&&su!==tocco.su)){e.preventDefault();return e.stopImmediatePropagation()}
 tocco={t:e.timeStamp,x:e.clientX,y:e.clientY,qui,su}
},true);
async function fai(el){
 const [act,id,x]=el.dataset.do.split(':'),resto=el.dataset.do.slice(act.length+1);
 if(act.startsWith('mp'))return conMappa(()=>mpFai(act,id,x,el));
 switch(act){
 case 'scartamodifiche':{const f=dopoScarto;dopoScarto=null;close();return f?.()}
 case 'stringi':{const su=!menuStretto();menuStringi(su);K.ricorda('kippu-menu-stretto',su?'1':'');el.setAttribute('aria-pressed',su);return el.setAttribute('aria-label',su?'Allarga il menu':'Stringi il menu')}
 case 'continua':return continua();
 case 'conflitti':return scegliVersione();
 case 'scelgo':return scelgo(id,x.replace('~',':'));
 case 'dopo':rimandate.add(resto);return close();
 case 'bozze':return correggiBozza();
 case 'bozza':return correggiBozza(resto);
 case 'scarta':close();await K.scarta(T,resto);K.aggiorna();return toast('Modifica scartata');
 case 'riprova':toast('Riprovo…');return K.riprova();
 case 'annulla':return annulla(resto);
 case 'pronto':return prontoUI();
 case 'preparatutto':return preparaTutto(el);
 case 'salvacopia':case 'rifaicopia':return rifaiCopia(id);
 case 'toglicopia':return rifaiCopia(id,true);
 case 'apricopia':return apriFile(fileDi(id));
 case 'titoli':return titoli(get('books',id));
 case 'fuso':return fusoUI();
 case 'mostra':selectDay(x);return mostraRiga(id);
 case 'spostavisita':return spostaVisita(get('activities',id));
 case 'spostain':return spostaIn(get('activities',id),x);
 case 'confermato':{const b=get('books',x);b.booked=true;if(id==='tutti')perTutti(b);return save(id==='tutti'?'Prenotato in tutti i piani':'Prenotato in '+nomiPiani(b))}
 case 'copialocale':try{await navigator.clipboard.writeText(get('books',id).locale);toast('Indirizzo copiato')}catch{toast('Non riesco a copiarlo: tieni premuto sul testo')}return;

 case 'deck':return giraMazzo(Number(id));
 case 'bookstate':return flipBook(id,el);
 case 'getfile':return apriFile(get('books',id).files.find(f=>f.id===x));
 case 'allega':return scegliAllegato(get('books',id));
 case 'collega':if(get('docs',x).priv)return confirmD('Mostrarlo al gruppo?','«'+get('docs',x).name+'» ora lo vedi solo tu. Nel biglietto lo '+vedranno(),'collegasi:'+id+':'+x,'Allega');
 case 'collegasi':return collega(get('books',id),get('docs',x));
 case 'detach':return chiediSopra('Togliere «'+(get('books',id).files.find(f=>f.id===x)?.name||'il file')+'» dal biglietto?','Resta nei Documenti, visibile a tutto il gruppo.',btn('continua','Annulla','','btn subtle')+btn('detachsi:'+id+':'+x,'Togli','','btn redbtn'));
 case 'detachsi':{let b=get('books',id);scollega(b.files.filter(f=>f.id===x));b.files=b.files.filter(f=>f.id!==x);save('Tolto dal biglietto: è nei Documenti',true);details(b);return}
 case 'passport':return passport();
 case 'stamp':{const s=get('stops',id);s.visited=!s.visited;el.classList.toggle('pressed',s.visited);el.setAttribute('aria-pressed',String(s.visited));el.querySelector('small').textContent=s.visited?'Visitata':'Da visitare';$('.passhead b').textContent=T.stops.filter(x=>x.visited).length+' di '+T.stops.length+' timbri';return save('',true)}

 case 'timbratutte':for(const s of T.stops)s.visited=true;save('Passaporto completo');return passport();
 case 'go':
 if(id==='map'&&el.closest('#mp-posto,#geo')){
  el.closest('#mp-posto,#geo').textContent='Apro la mappa…';return initMap()
 }
 if(id===nav&&!modal.open)return window.scrollTo({top:0,behavior:reduced()?'instant':'smooth'});
 return go(id);
 case 'close':return chiudi();
 case 'theme':state.theme=id;cambiaTema(render);for(const b of modal.querySelectorAll('[data-do^="theme:"]')){const si=b.dataset.do==='theme:'+id;b.classList.toggle('on',si);b.setAttribute('aria-pressed',si)}chiediServer(()=>K.profilo({tema:{light:'chiaro',dark:'scuro'}[id]||id}));return;
 case 'profilo':return profilo();
 case 'dati':return datiUI();
 case 'notifiche':return notificheUI();
 case 'notifichesi':close();return chiediServer(async()=>toast(await K.notifiche(id==='tutto')));
 case 'notificheno':close();return chiediServer(async()=>{const r=await K.togliNotifiche();if(r.server||r.telefono)toast('Notifiche disattivate su questo dispositivo');else notificheUI()});
 case 'esci':return chiediServer(()=>uscita(false));
 case 'esciovunque':return chiediServer(()=>uscita(true));
 case 'sincronizzaprima':return chiediServer(()=>sincronizzaPrima(!!id));
 case 'uscitasi':return chiediServer(()=>uscitaSi(!!id,+x));
 case 'eliminaaccount':return confirmD('Eliminare il tuo account?','Non si può tornare indietro. Esci da tutti i viaggi: quelli che hai creato passano a chi c’è con te, oppure si eliminano se ci sei solo tu. Spariscono nome, email, foto e documenti privati. Nelle spese già divise resti come «Utente eliminato».','eliminaaccountsi','Elimina per sempre');
 case 'eliminaaccountsi':return chiediServer(K.eliminaAccount);
 case 'condividi':{
  const url=location.origin+'/invito/'+T.invito,testo='Vieni con me in viaggio: '+T.name;
  if(navigator.share)return navigator.share({title:'Kippu',text:testo,url}).catch(()=>{});
  try{await navigator.clipboard.writeText(url);toast('Link copiato')}catch{invite();$('#linkinvito').select()}
  return
 }
 case 'nuovolink':return confirmD('Cambiare il link?','Il link vecchio smette di funzionare. Chi è già nel viaggio ci resta.','nuovolinksi','Cambia link');
 case 'nuovolinksi':return chiediServer(async()=>{await K.nuovoLink(T);invite();toast('Link cambiato')});
 case 'togli':return confirmD('Togliere questa persona?','Non vedrà più il viaggio, e il link d’invito cambia. Resta nei conti già divisi.','toglisi:'+id,'Togli');
 case 'lasciaviaggio':return confirmD('Uscire dal viaggio?','Non lo vedrai più. Per rientrare ti servirà un nuovo invito.','toglisi:'+T.people[0].id,'Esci');
 case 'toglisi':return chiediServer(async()=>{const via=id===T.people[0].id;await K.togli(T,id);if(via)dopoAddio();else{render();invite()}});
 case 'eliminaviaggio':return confirmD('Eliminare il viaggio?','Programma, biglietti, spese e documenti spariscono per tutti. Non si può tornare indietro.','eliminaviaggiosi','Elimina');
 case 'eliminaviaggiosi':return chiediServer(async()=>{await K.eliminaViaggio(T);dopoAddio()});
 case 'salda':return salda(+id,+x);
 case 'letta':return bookingForm({...lette[+id],letta:+id});
 case 'piano':if(T.piano!==id){K.mostraPiano(T,id);if(mappaPronta)mp.versione++;day=boundDay(rememberedDates.get(vistaMia())||day);const y=window.scrollY;render();window.scrollTo(0,y);toast('Ora vedi «'+T.piani[id]+'»')}return close();
 case 'piani':return pianiForm();
 case 'nuovopiano':return pianiForm(true);
 case 'confronta':return confrontaUI(id);
 case 'tienipiano':return scegliPiano();
 case 'pianoscelto':return scegliPiano(true);
 case 'riprendipiano':return riprendiPiano(id);
 case 'scambiapiano':K.archiviaPiani(T,id);return riprendiPiano(x);
 case 'eliminapiano':return chiediEliminaPiano(id);
 case 'eliminapianosi':{const n=nomePiano(id);K.eliminaPiano(T,id);annulli=[];return save(n+' eliminato')}
 case 'trips':return show('I miei viaggi',state.trips.map(t=>row('selecttrip:'+t.id,dot(t.id===T.id?'Check':'Luggage','red'),t.name,range(t.start,t.end,true))+(t.id===T.id?barraPiani():'')).join('')+`<div class="actions">${T.id&&!T.piani?btn('piani','Aggiungi un altro piano','Route','btn subtle'):''}${btn('newtrip','Nuovo viaggio','Plus','btn ink')}</div>`);
 case 'selecttrip':return goTrip(id);
 case 'riprendicrea':return riprendiCreazione(id);
 case 'creaaltro':K.lasciaCreazione(id);return tripForm(true,'viaggio',x||'');
 case 'newtrip':return tripForm(true,'viaggio',id||'');
 case 'custom':return tripForm();
 case 'quest':return chiediServer(()=>azioneQuest(id,x));
 case 'more':return show('Altro',altroUI());
 case 'settings':return settings(id);
 case 'add':return show('Aggiungi',aggiungiUI());
 case 'search':return searchModal();
 case 'invite':return invite();
 case 'planpdf':if(id||!T.books.some(b=>b.code))return exportPlan(null,id==='codici');
  return show('Scarica PDF',`<p>Vuoi stampare anche i codici di prenotazione? Servono se il telefono si scarica, ma chi trova il foglio può leggerli.</p><div class="actions">${btn('planpdf:senza','Senza codici','','btn subtle')}${btn('planpdf:codici','Con i codici','','btn redbtn')}</div>`);
 case 'calendario':return chiediServer(()=>nelCalendario(id&&get('books',id)));
 case 'downloadticket':return exportPlan(get('books',id));
 case 'prev':case 'next':{const r=el.closest('section').querySelector('.cityrail,.vl-striscia');r.scrollBy({left:(act==='next'?1:-1)*r.clientWidth*.85,behavior:reduced()?'instant':'smooth'});return}
 case 'tasks':return show('Da sistemare',(tasks().map(taskRow).join('')||'<p>Niente da sistemare.</p>')+(Object.keys(T.resolved).some(k=>!k.startsWith('val-'))?'<h3>Già organizzato</h3>'+Object.entries(T.resolved).filter(([k])=>!k.startsWith('val-')).map(([q,n])=>row('undo:'+q,dot('Check','green'),n,'Tocca per rimetterlo in lista')).join(''):''));
 case 'task':if(!tasks().some(q=>q.k===id))return go('book');return taskDetail(id);
 case 'retebasta':localStorage.setItem('kippu-rete-'+T.id,'1');senzaRete={};close();return render();
 case 'undo':delete T.resolved[id];return save('Rimesso in lista');
 case 'assign':T.assign[id]=+modal.querySelector('[name=who]').value;return save('Assegnato a '+T.members[T.assign[id]]);
 case 'porta':{const si=!T.resolved[id];if(si)T.resolved[id]='1';else delete T.resolved[id];el.setAttribute('aria-pressed',si);return save('',true,false)}
 case 'resolve':T.resolved[id]=tasks().find(q=>q.k===id).name;return save('Fatto');
 case 'fix':{let q=tasks().find(q=>q.k===id),s=get('stops',q.id);return bookingForm({stop:s.id,type:x,a:T.stops[T.stops.indexOf(s)-1]?.city,b:s.city,date:x==='hotel'?q.da:s.start,end:x==='hotel'?q.a:s.start,name:x==='hotel'?'':types[x][1]+' per '+s.city})}
 case 'ticket':return details(get('books',id));
 case 'taxi':return taxi(get('books',id));
 case 'emergenze':return emergenze();
 case 'giornata':return giornataUI();
 case 'spostagiorno':return spostaGiorno();
 case 'editbook':bookingForm(get('books',id));
  if(x==='locale'){const campo=modal.querySelector('[name=locale]'),altro=campo.closest('.altro');if(!altro.classList.contains('su'))altro.querySelector('button').click();const metti=(n=60)=>{campo.focus();if(document.activeElement!==campo&&n)requestAnimationFrame(()=>metti(n-1))};metti()}   // appena aperto è ancora invisibile, e non prende il cursore: si riprova a ogni fotogramma
  return;
 case 'newbook':return bookingForm();
 case 'scartaletta':lette.splice(+id,1);return lette.length?sceltaLette():close();
 case 'import':return importBox();
 case 'leggimail':return importBox($('#incolla').value.trim());
 case 'ideamia':case 'ideameta':case 'ideascheda':case 'ideatappa':case 'idearipeti':case 'idea':return azioneIdee(act,id);
 case 'video':return videoBox();
 case 'copy':{const code=get('books',id).code;try{await navigator.clipboard.writeText(code);if(!el.dataset.busy){const old=el.innerHTML;el.dataset.busy='1';el.innerHTML=ico('Check',16)+' Copiato!';setTimeout(()=>{el.innerHTML=old;delete el.dataset.busy},1800)}}catch{show('Codice prenotazione',input('Seleziona e copia','code',code,'text','readonly'));modal.querySelector('input').select()}return}
 case 'bookfilter':if(bookFilter!==id){bookFilter=id;drawTickets(true)}return;
 case 'cercabiglietti':{
  const riga=$('#cercaBiglietti'),apri=!cercaAperta()||riga.hidden;
  if(!apri&&(query.q||refinements())){query=freshQuery();$('#bookfind').value='';drawTickets()}   // chiusa non deve nascondere un filtro acceso
  cercaBiglietti=apri;riga.getAnimations().forEach(a=>a.cancel());
  if(apri||reduced())riga.hidden=!apri;
  if(!reduced()){const a=tendina(riga,apri);if(!apri)a.onfinish=()=>{riga.hidden=true;a.cancel()}}
  $('.cercaBtn').setAttribute('aria-expanded',String(apri));
  $('.cercaBtn').innerHTML=ico(apri?'X':'Search',19);
  $('.cercaBtn').title=apri?'Chiudi e azzera la ricerca':'Cerca e filtra';
  $('.cercaBtn').setAttribute('aria-label',apri?'Chiudi e azzera la ricerca':'Cerca e filtra i biglietti');
  if(apri)$('#bookfind').focus();return
 }
 case 'refine':return bookFilters();
 case 'bookreset':bookFilter='all';query=freshQuery();close();$('#bookfind').value='';return drawTickets();
 case 'doccat':docKind=id;return drawDocs(true);
 case 'docreset':return azzeraDocumenti();
 case 'editdoc':return showDocForm(get('docs',id));
 case 'newstop':return stopForm();
 case 'editstop':return stopForm(get('stops',id));
 case 'city':return cityModal(+id);
 case 'citymap':return apriMappa('viaggio',T.stops[+id].start,'s'+T.stops[+id].id);
 case 'salvatappa':{let sid=T.stops[id].id;T.fav=T.fav.includes(sid)?T.fav.filter(a=>a!==sid):[...T.fav,sid];save('',true);return cityModal(+id)}

 case 'calendar':{
   if(calendarMode===id)return;
   const focus=el===document.activeElement;
   calendarMode=id;K.ricorda('kippu-calendario-'+T.id,id);
   $('.plantitle').outerHTML=planHeading();
   const alto=$('.fieldCalendar').offsetHeight;
   $('.fieldCalendar').outerHTML=disegnando(monthGrid);
   const nuovo=$('.fieldCalendar');if(!reduced())nuovo.animate?.([{height:alto+'px',overflow:'hidden'},{height:nuovo.offsetHeight+'px',overflow:'hidden'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'});
   afterNavigation(null);
   if(focus)$('.calmode .current').focus({preventScroll:true});
   return
 }
 case 'period':return selectDay(periodShift(Number(id)),'period');
 case 'jumpdates':return jumpDates();
 case 'expand':return apriAttivita(id);
 case 'daymap':return apriMappa('giorno',day);
 case 'sullamappa':{const d=id==='books'?get('books',x)?.date:get('activities',x)?.date;return conMappa(()=>{const l=mpLuogoDi(id==='books'?'libri':'attivita',x);close();mpApri('giorno',boundDay(d),l?.id)})}
 case 'places':return placeSearch();
 case 'globalSearch':return searchWorld();
 case 'found':return trovato(+id);
 case 'day':return selectDay(id);
 case 'yesterday':case 'tomorrow':return selectDay(plus(day,act==='tomorrow'?1:-1),'agenda');
 case 'pickday':return submitBox('Scegli giorno',dates('Giorno','d',day),v=>{close();selectDay(v.d)},'Apri'),$('#edit').dataset.libero='1';
 case 'free':T.daysOff=T.daysOff.includes(day)?T.daysOff.filter(x=>x!==day):[...T.daysOff,day];return save('Salvato');
 case 'activity':return activityForm(get('activities',id));
 case 'newact':return activityForm();
 case 'person':costMember=id==='all'?'all':id.slice(1);return aggiornaSpese();
 case 'spval':spVal=id;return aggiornaSpese();
 case 'spcat':spCat=spCat===id?'':id;return aggiornaSpese();
 case 'spday':spDay=spDay===id?'':id;return aggiornaSpese();
 case 'spazzera':spCat='';spDay='';return aggiornaSpese();
 case 'newmoney':return moneyForm();
 case 'expense':return moneyForm(get('money',id));
 case 'expfilter':return filtraMovimenti(id);
 case 'budget':{
  const n=presenti().length,totale=v=>+v>0?n>1?'In tutto '+money(v*n)+', per '+n+' persone.':'':'Lascia vuoto per non avere un budget.';
  submitBox('Budget del viaggio',input(n>1?'Budget a testa (€)':'Budget (€)','target',T.target||'','number','min="1" step=".01" inputmode="decimal"',false)+'<p id="intutto" aria-live="polite">'+totale(T.target)+'</p>',v=>{T.target=+v.target||0;save(T.target?'Salvato':'Budget tolto')});
  $('#edit').elements.target.oninput=e=>{$('#intutto').textContent=totale(e.target.value)};return
 }
 case 'toggle':case 'vritorno':case 'vlista':case 'vchi':case 'vsi':case 'vno':case 'vtutti':case 'vprepara':case 'vkit':return azioneValigia(act,id,el,x);
 case 'newpack':return packForm(null,id);
 case 'pack':return packForm(get('pack',id));
 case 'newdoc':return showDocForm();
 case 'doc':return documentDetail(get('docs',id));
 case 'aprifile':return apriFile(get('docs',id));
 case 'privacy':if(get('docs',id).priv)return confirmD('Condividere con il gruppo?','«'+get('docs',id).name+'» lo '+vedranno(),'share:'+id,'Condividi');get('docs',id).priv=true;return save('Documento privato');
 case 'share':get('docs',id).priv=false;return save('Ora lo vede il gruppo');
 case 'delete':{
  const v=get(id,x);if(!v)return close();
  const titolo='Eliminare '+nomeVoce(id,v)+'?',testo=T.piani&&['stops','books','activities'].includes(id)&&v.piano!==T.piano?'Sparisce solo da «'+T.piani[T.piano]+'». Negli altri piani resta.':id==='stops'?'Le prenotazioni e le attività resteranno nel viaggio.':[presenti().length>1&&!v.priv?'Sparisce per tutti quelli del viaggio.':'',id==='books'&&v.files?.length?'I file allegati restano nei Documenti.':''].filter(Boolean).join(' ');
  if(!modal.open)return confirmD(titolo,testo,'remove:'+id+':'+x,'Elimina');
  return chiediSopra(titolo,testo,btn('continua','Annulla','','btn subtle')+btn('remove:'+id+':'+x,'Elimina','','btn redbtn'))
 }
 case 'remove':{
 const v=get(id,x),piano=T.piano;if(!v)return close();
 const com={i:T[id].indexOf(v),tappa:id==='stops'?{fav:T.fav.includes(x),libri:T.books.filter(b=>b.stop===x).map(b=>b.id)}:null,segni:id==='pack'?Object.entries(T.resolved).filter(([k])=>k.startsWith('val-')):null};
 T[id]=T[id].filter(y=>y.id!==x);
 if(id==='books'&&(!T.piani||v.piano===T.piano))scollega(v.files||[]);
 if(id==='stops'){
   T.fav=T.fav.filter(f=>f!==x);
   for(const b of T.books)if(b.stop===x)b.stop='';
 }
 if(id==='pack'){scordaV(v);com.segni=com.segni.filter(([k])=>!(k in T.resolved))}
 // Il server lo elimina solo passato il tempo di «Annulla», anche se nel frattempo chiudi l'app. I file di un biglietto tornano nei Documenti
 K.trattieni(T,TABELLE[id]+':'+x,PER_ANNULLARE,{...v,com,...(piano?{piano:v.piano,inPiano:piano}:{})});
 save();return annullaVoce(id,v,com,piano)
 }
 }
}
// Il dettaglio aperto dalla Home: la riga si apre già pronta con i suoi comandi
function mostraRiga(id){opened=id;render();portaARiga(id)}
// Se si vede già, la pagina resta ferma
function portaARiga(id){
 const r=[...document.querySelectorAll('.eventrow')].find(r=>r.dataset.do==='expand:'+id),b=r?.getBoundingClientRect();
 if(b&&(b.top<90||b.bottom>window.innerHeight-110))r.scrollIntoView({block:'center'})
}
// The mobile address bar changes viewport height repeatedly while scrolling.
let viewportWidth=window.innerWidth,planResize=0;
window.addEventListener('resize',()=>{
 if(viewportWidth===window.innerWidth)return;
 viewportWidth=window.innerWidth;
 if(nav!=='plan'||planResize)return;
 planResize=requestAnimationFrame(()=>{
   planResize=0;if(nav!=='plan')return;
   fitNames();
   initMap()
 })
},{passive:true});
window.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!modal.open&&state.trips.length&&nav!=='trips')searchModal()}});
modal.addEventListener('click',e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)chiudi()}});
// La finestra si chiude anche tirandola giù dalla testata, come le altre app del telefono
let tira=null;
modal.addEventListener('touchstart',e=>{
 const t=e.touches[0];tira=null;
 if(e.touches.length===1&&window.innerWidth<=860&&e.target.closest?.('.dhead')&&!e.target.closest('button')&&!modal.querySelector('.scarto'))tira={y:t.clientY,t:e.timeStamp,dy:0}
},{passive:true});
modal.addEventListener('touchmove',e=>{
 if(!tira)return;
 tira.dy=Math.max(0,e.touches[0].clientY-tira.y);modal.style.transition='none';modal.style.translate='0 '+tira.dy+'px'
},{passive:true});
for(const fine of ['touchend','touchcancel'])modal.addEventListener(fine,e=>{
 if(!tira)return;
 const {dy,t}=tira,svelto=dy>30&&dy/(e.timeStamp-t)>.6;tira=null;modal.style.transition='';
 if(fine==='touchend'&&(dy>110||svelto))chiudi();
 modal.style.translate=''
},{passive:true});
modal.addEventListener('cancel',e=>{if(e.target===modal){e.preventDefault();chiudi()}});
modal.addEventListener('input',segnaToccato);modal.addEventListener('change',segnaToccato);
{
 // main.ts ha dati nuovi (li ha cambiati un compagno, o il server ne ha rifiutato uno)
 K.occupato=()=>modal.open||!!gesture||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)||!!$('#incolla')?.value;
 K.altriHannoCambiato=()=>{if(nav==='quest')void qsLeggi()};   // le mosse di SideQuest non cambiano il viaggio: si rilegge solo la partita
 K.aggiorna=t=>{if(t&&t.id===T.id){T=t;if(mappaPronta)mp.versione++;riprendiAnnulli()}if(nav!=='trips')day=boundDay(day);render()};
 K.toast=toast;
 K.daDecidere=daDecidere;K.guardaMancanti=guardaMancanti;K.moduloModificato=toccato;
 modal.addEventListener('close',()=>{if(modal.open)return;if(modal.contains(statusBox))posaMessaggio();posaAnnulli();K.libero()});
 window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change',()=>cambiaTema(mettiTema));
 const {id,pagina}=daIndirizzo();
 nav=id===T.id?pagina:'home';
 day=during()||T.start;
 calendarMode=vistaScelta();
 if(!state.trips.length)nav='trips';
 history.replaceState(null,'',indirizzo());
 K.aeroporti?.().then(a=>{AEROPORTI=a;rinfrescaOggi();for(const e of modal.querySelectorAll('.sigla'))if(e.value)e.dispatchEvent(new Event('input',{bubbles:true}))}).catch(()=>{})
}
render();riprendiAnnulli();vediAdesso();
if(K.creazione()&&!modal.open)creazioneUI();
riprendiBozza();
