'use strict';
// =============================================================
//  KIPPU: l'interfaccia e la sua logica (versione 2.4.4).
//  T è il viaggio aperto. Le azioni cambiano T e chiamano save(): ridisegna subito, e K
//  (main.ts → lib/sincro.ts) manda al server solo le righe cambiate.
//  Sono script classici, non moduli: si vedono tra loro. Qui le basi; poi, in ordine, biglietti, programma, spese, moduli, carte e kippu.
// =============================================================
const $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal'), statusBox=$('#status');
const K=window.KIPPU;
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
Object.assign(ICONS,QSICONE);
const ico=(k,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${Math.min(2.2,38/size).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]||ICONS.Circle}</svg>`;
const click=(a,txt,cls='',attrs='')=>`<button type="button" class="${cls}" data-do="${esc(a)}" ${attrs}>${txt}</button>`;
const ib=(a,i,label,cls='icon',size=20)=>click(a,ico(i,size),cls,`title="${esc(label)}" aria-label="${esc(label)}"`);
const btn=(a,t,i='',cls='btn',attrs='')=>click(a,(i?ico(i,17):'')+esc(t),cls,attrs);
const dot=(i,tone='red',s=20)=>`<span class="dotbox ${tone}">${ico(i,s)}</span>`;
const uid=()=>Math.random().toString(36).slice(2,11);
const dt=s=>new Date(s+'T12:00:00Z'), plus=(s,n)=>new Date(+dt(s)+n*86400000).toISOString().slice(0,10), diff=(a,b)=>Math.round((dt(b)-dt(a))/86400000);
const labelFormats=new Map();
const fmt=(s,opts)=>{
 const k=JSON.stringify(opts);
 if(!labelFormats.has(k))labelFormats.set(k,new Intl.DateTimeFormat('it-IT',{timeZone:'UTC',...opts}));
 return labelFormats.get(k).format(dt(s))
};
const cap=s=>s[0].toUpperCase()+s.slice(1);
// Calendario e ricerca dei biglietti ripetono spesso le stesse date.
// Conserva solo le etichette del calendario, mai il contenuto delle prenotazioni.
function etichettaData(opzioni,maiuscola=false){
 const memoria=new Map();
 return s=>{
  if(memoria.has(s))return memoria.get(s);
  const testo=fmt(s,opzioni),valore=maiuscola?cap(testo):testo;
  if(memoria.size>=512)memoria.delete(memoria.keys().next().value);
  memoria.set(s,valore);return valore
 }
}
const short=etichettaData({day:'numeric',month:'short'}),long=etichettaData({weekday:'long',day:'numeric',month:'long'},true);
const range=(a,b,year=false)=>short(a)+(year&&a.slice(0,4)<b.slice(0,4)?' '+a.slice(0,4):'')+(a===b?'':' – '+short(b))+(year?' '+b.slice(0,4):'');
const formatiSoldi={};
const money=(n,c='EUR')=>{const z=n%1===0?0:2;return (formatiSoldi[c+z]??=new Intl.NumberFormat('it-IT',{style:'currency',currency:c,currencyDisplay:c==='JPY'?'narrowSymbol':'symbol',useGrouping:'always',maximumFractionDigits:z,minimumFractionDigits:z})).format(n)};
const cities=['Osaka','Kyoto','Nagoya','Kawaguchiko','Hakone','Yokohama','Tokyo'];
const sights=['Castello di Osaka','Kiyomizu-dera','Oasis 21','Lago Kawaguchi','Santuario di Hakone','Minato Mirai','Tokyo Tower'];
const notes=['Tra il castello e i canali di Dōtonbori, fermati per i takoyaki e le insegne luminose.','Passeggia tra i templi di Higashiyama e le case di legno di Gion.','Dalla torre panoramica di Sakae al castello, con una sosta per il miso katsu.','Guarda il Fuji dalla riva nord del lago, dove si affacciano i giardini di Oishi Park.','Un tratto a piedi lungo il lago Ashi, tra cedri, sorgenti termali e il torii sull’acqua.','Segui il lungomare fino ai magazzini di mattoni rossi e alla ruota panoramica.','Dalle strade di Asakusa alle luci di Shinjuku. Dedica un pomeriggio ai vicoli di Yanaka.'];
const tzNames=['Europe/Rome','Asia/Tokyo','Asia/Taipei','Europe/London','Europe/Paris','Europe/Zurich','America/Los_Angeles','America/New_York','Asia/Shanghai','Asia/Dubai','Asia/Bangkok','Australia/Sydney','UTC'];
const zones=[...new Set([...tzNames,...(Intl.supportedValuesOf?.('timeZone')||[])])];
const instant=K.tempo.istante;
function duration(b){if(b.senzaFuso)return b.durata||'';let m=Math.round((instant(b.end,b.arr,b.toZone)-instant(b.date,b.dep,b.zone))/60000);return (Math.floor(m/60)?Math.floor(m/60)+' h ':'')+(m%60?m%60+' min':'')}
const types={flight:['Plane','Volo','red'],train:['TrainFront','Treno','blue'],hotel:['BedDouble','Hotel','sand'],bus:['Bus','Bus','blue'],car:['Car','Auto','green'],other:['Ticket','Altro','lilac']};
const acts={visit:['Landmark','Visita','red'],food:['Utensils','Cibo','sand'],tour:['Camera','Escursione','blue'],other:['MapPin','Altro','green']};
const colors=['red','blue','green','sand','lilac'];
const NAV={home:['Home','Home'],plan:['CalendarDays','Programma'],map:['Map','Mappa'],book:['Ticket','Biglietti'],money:['Wallet','Spese'],bag:['Backpack','Valigia'],docs:['Files','Documenti'],quest:['Flag','SideQuest']};
const initTrip=(name,start,end)=>({id:'',name,start,end,members:['Tu'],people:[],stops:[],books:[],activities:[],pack:[],docs:[],money:[],saldi:[],ideas:[],resolved:{},assign:{},daysOff:[],fav:[],target:0,cambi:{}});
const oggiQui=()=>new Date().toLocaleDateString('sv-SE');
let state=K.stato;
let T=state.trips.find(t=>t.id===state.selected)||state.trips[0]||initTrip('Kippu',oggiQui(),oggiQui()),nav='home',day=T.start,bookFilter='all',expenseFilter='all',zoom=1,formAction;
let notice;
// Una finestra aperta copre il resto della pagina, e chi legge lo schermo sente solo lei: il messaggio va dentro, e sopra
const posaMessaggio=()=>{(modal.open?modal:document.body).append(statusBox);statusBox.showPopover?.()};
function toast(text){posaMessaggio();statusBox.textContent=text;statusBox.classList.add('visible');clearTimeout(notice);notice=setTimeout(()=>statusBox.classList.remove('visible'),3250)}
// Dove sei adesso e che fuso vale: lo dicono i biglietti e le tappe (lib/tempo.ts). Quello che scegli tu a mano vince, solo su questo dispositivo
const fusoTelefono=Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Rome';
// Mentre si disegna una pagina i dati non cambiano: quello che costa si calcola una volta sola. Fuori dal disegno, sempre da capo
let inDisegno=null;
// Dentro `disegnando` i conti che valgono per tutta la pagina (dove sei, i fusi) si fanno una volta
const disegnando=fn=>{if(inDisegno)return fn();inDisegno=new Map();try{return fn()}finally{inDisegno=null}};
const unaVolta=(k,fn)=>{if(!inDisegno)return fn();if(!inDisegno.has(k))inDisegno.set(k,fn());return inDisegno.get(k)};
const aiutiTempo=t=>unaVolta('aiuti'+t.id,()=>({fusoDi,telefono:fusoTelefono,scelta:JSON.parse(localStorage.getItem('kippu-fuso-'+t.id)||'null'),gia:{}}));
const doveSei=(t=T)=>unaVolta('dove'+t.id,()=>K.tempo.doveSei(t,Date.now(),aiutiTempo(t)));
const oggiLi=(t=T)=>unaVolta('oggi'+t.id,()=>K.tempo.giornoIn(Date.now(),doveSei(t).zona));
const finito=()=>oggiLi()>T.end;
// Ancora da prenotare: di una cosa già passata non si chiede più
const mancante=b=>!isBooked(b)&&(b.end||b.date)>=oggiLi();
const during=()=>{const today=oggiLi();return today>=T.start&&today<=T.end?today:''}
const get=(coll,id)=>inDisegno?.get('indiceAgenda')&&coll==='books'?inDisegno.get('indiceAgenda').libri.get(id):T[coll].find(x=>x.id===id);
// Le persone sono numeri: la posizione in T.members (0 sei sempre tu). Chi è uscito dal viaggio resta in fondo,
// perché compare ancora nei conti: presenti() lo lascia fuori
const presenti=()=>T.members.map((_,i)=>i).filter(i=>!T.people[i]?.ex);
const who=i=>i===0?'Tu':esc(T.members[i]||'Ospite');
const faccia=(nome,foto,size)=>`<span class="avatar" style="--av:${size}px" title="${esc(nome)}">${foto&&/^https:\/\//.test(foto)?`<img src="${esc(foto)}" alt="" referrerpolicy="no-referrer">`:esc([...(nome||'?')][0].toUpperCase())}</span>`;
const avatar=(i,size=33)=>i==null?`<span class="avatar nobody" style="--av:${size}px" title="Nessuno">–</span>`:faccia(T.members[i],T.people[i]?.foto,size);
const facepile=()=>{const p=presenti();return `<span class="facepile">${p.slice(0,4).map(i=>avatar(i,35)).join('')}${p.length>4?'<span class="avatar">+'+(p.length-4)+'</span>':''}</span>`};
const photo=(i,cls='')=>`<span class="photo ${cls}" style="--x:${(i%3)*50}%;--y:${Math.floor(i/3)*50}%"></span>`;
const sortedBooks=()=>T.books.map(b=>({b,time:instant(b.date,b.dep,b.zone)})).sort((a,b)=>a.time-b.time).map(a=>a.b);
const tasks=()=>unaVolta('tasks',daSistemare);
function daSistemare(){
 let ls=[];
 const oggi=oggiLi();if(finito())return ls;   // a viaggio finito non c'è più niente da prenotare
 // Arrivi e giorni pieni si segnano prima: cercarli per ogni tappa e per ogni giorno, in un viaggio lungo, rallentava ogni pagina
 const arrivi=new Set(T.books.filter(isTransport).map(b=>clean(b.b)+'|'+b.end)),pieni=new Set([...T.daysOff,...T.activities.map(a=>a.date),...T.books.flatMap(b=>[b.date,b.end])]);
 T.stops.forEach((s,i)=>{
 const arriva=arrivi.has(clean(s.city)+'|'+s.start);
 if(i&&!arriva&&s.start>=oggi)ls.push({k:'ride'+s.id,id:s.id,name:'Trasporto per '+s.city,desc:T.stops[i-1].city+' – '+s.city+' · '+short(s.start),i:'TrainFront',tone:'blue',kind:'ride'});
 const vuote=nottiScoperte(s);
 if(vuote.length)ls.push({k:'stay'+s.id,id:s.id,name:'Hotel a '+s.city,desc:diceNotti(vuote),da:vuote[0][0],a:vuote[0][1],i:'BedDouble',tone:'sand',kind:'stay'});
 });
 for(const b of T.books.filter(b=>b.booked===false&&b.end>=oggi))ls.push({k:'verify'+b.id,kind:'pending',id:b.id,name:bookLabel(b),desc:'Da prenotare · '+short(b.date),i:types[b.type][0],tone:types[b.type][2]});
 for(const {b,tappa} of K.controlli.fuoriPosto(T.stops,T.books))if(b.end>=oggi)ls.push({k:'posto'+b.id,kind:'guaio',cose:[['ticket',b]],name:b.name+' è a '+b.b,desc:'Il '+short(b.date)+' sei a '+tappa.city,i:'TriangleAlert',tone:'red'});
 for(const [x,y] of K.controlli.accavallate(T.activities,T.books,(d,o)=>K.tempo.fusoAlle(T,d,o,aiutiTempo(T))))if((x.end||x.date)>=oggi)ls.push({k:'sopra'+x.id+'-'+y.id,kind:'guaio',cose:[['ticket',x],[y.type?'ticket':'activity',y]],name:'Due cose alla stessa ora',desc:(y.type?bookLabel(y):y.name)+' cade durante '+bookLabel(x)+' · '+short(x.date),i:'TriangleAlert',tone:'red'});
 if(senzaRete.k===vistaMia()&&senzaRete.testo&&oggi<T.start)ls.push({k:'rete',kind:'rete',name:'Prepara il viaggio senza rete',desc:'Da scaricare: '+senzaRete.testo,i:'CloudDownload',tone:'blue'});
 if(T.pack.length?packCount()<T.pack.length:T.stops.length+T.books.length)ls.push({k:'pack',kind:'pack',name:T.pack.length?'Completa la valigia':'Prepara la valigia',desc:!T.pack.length?'Kippu fa la prima lista':urgente()?.name||packCount()+' di '+T.pack.length+' a posto',i:'Backpack',tone:'green'});
 const empty=days().filter(d=>d>=oggi&&!pieni.has(d));
 if(empty.length)ls.push({k:'empty',kind:'empty',id:empty[0],name:empty.length===1?'Un giorno da organizzare':empty.length+' giorni da organizzare',desc:empty.length===1?long(empty[0]):empty.slice(0,4).map(short).join(', ')+(empty.length>4?' e altri '+(empty.length-4):''),i:'CalendarDays',tone:'lilac'});
 // Prima quello che scade, poi le prenotazioni in sospeso, le notti e i collegamenti che mancano
 const peso=q=>q.kind==='pack'?(urgente()?0:4):{guaio:0,pending:1,stay:2,ride:2,empty:3,rete:3}[q.kind];
 return ls.filter(q=>!T.resolved[q.k]).map(q=>[peso(q),q]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]);
}
// L'ultima settimana prima di partire: che cosa non si aprirebbe senza rete, su questo dispositivo. Si guarda quando si apre la Home
let senzaRete={};
async function guardaCopie(){
 const k=vistaMia(),manca=diff(oggiLi(),T.start);
 if(manca<1||manca>7||localStorage.getItem('kippu-rete-'+T.id))return;
 try{
  const copie=await Promise.all(titoliViaggio().map(({f})=>K.copia(f))),pacchi=await K.dispensa.leggi('pacchi')||[];
  if(k!==vistaMia())return;
  const biglietti=copie.filter(c=>c.stato!=='pronto').length,citta=[...new Set(T.stops.filter(s=>s.xy&&s.start!==s.end).map(s=>s.city))].filter(c=>!pacchi.some(p=>p.tid===T.id&&clean(p.nome)===clean(c)));
  const testo=[biglietti&&mpPlurale(biglietti,'biglietto','biglietti'),citta.length&&'mappa di '+citta.slice(0,3).join(', ')+(citta.length>3?' e altre '+(citta.length-3):'')].filter(Boolean).join(' · ');
  if(senzaRete.k===k&&senzaRete.testo===testo)return;
  senzaRete={k,testo};if(nav==='home'&&!modal.open)render()
 }catch{}   // memoria del browser negata: niente promemoria, e «Prepara senza rete» lo dice
}
// Le notti di una tappa ancora senza un letto, a tratti: [["2027-04-08","2027-04-09"]]. Un hotel da confermare conta: c'è già tra le prenotazioni in sospeso
const nottiScoperte=s=>K.tempo.diFila(K.tempo.notti(s.start,s.end,T.books).filter(n=>n.stato==='scoperta'&&n.giorno>=oggiLi()).map(n=>n.giorno));
const diceNotti=l=>{const n=l.reduce((t,[a,b])=>t+diff(a,b),0);return n===1?'Manca la notte del '+short(l[0][0]):'Mancano '+n+' notti: '+l.map(([a,b])=>diff(a,b)===1?short(a):range(a,plus(b,-1))).join(', ')};
function days(){return unaVolta('giorni',()=>Array.from({length:diff(T.start,T.end)+1},(_,i)=>plus(T.start,i)))}
function nights(s){let n=diff(s.start,s.end);return n===0?'In giornata':n+' '+(n>1?'notti':'notte')}
function cityAt(d){return T.stops.filter(s=>d>=s.start&&d<=s.end).at(-1)}
// Il contenuto resta finché la finestra scende (kippu.css): se intanto se ne apre un'altra, è già suo
let svuota=0,tornaA=null;
const BOZZA='kippu-bozza';
// Un browser che nega la memoria non deve impedire di chiudere una finestra
const buttaBozza=()=>{try{sessionStorage.removeItem(BOZZA)}catch{}};
function close(){
 modal.close();buttaBozza();delete modal.dataset.via;if(modal.contains(statusBox))posaMessaggio();posaAnnulli();formAction=null;tornaA=null;clearTimeout(svuota);
 const via=()=>{if(!modal.open)modal.innerHTML=''};
 if(reduced()||!modal.innerHTML)via();else svuota=setTimeout(via,210)
}
// Chi ha scritto qualcosa e chiude (X, sfondo, Esc, indietro) decide prima che farne. Dopo un salvataggio close() chiude e basta
const toccato=()=>modal.open&&!!modal.querySelector('#edit[data-toccato]');
const segnaToccato=()=>{const f=modal.querySelector('#edit:not([data-libero])');if(f)f.dataset.toccato='1'};
let dopoScarto=null,fuocoScarto=null;
function chiudi(allora){
 if(modal.querySelector('.scarto'))return continua();
 const poi=allora||tornaA;
 // La X di una finestra aperta da un'altra riporta a quella: tornaA la ridisegna al suo posto
 if(!toccato()){if(!allora&&tornaA){tornaA=null;return poi()}close();return poi?.()}
 dopoScarto=poi;
 if(modal.querySelector('#edit[data-invio-documento]'))return chiediSopra('Invio in corso','Se chiudi questa finestra, il caricamento continua. Il file rimane privato.',btn('scartamodifiche','Chiudi','','btn subtle')+btn('continua','Attendi','','btn ink'));
 chiediSopra('Hai modifiche non salvate','',btn('scartamodifiche','Scarta modifiche','','btn subtle')+btn('continua','Continua a modificare','','btn ink'))
}
// Una domanda in fondo alla finestra aperta: quello che hai scritto resta sotto, com'era
function chiediSopra(titolo,testo,bottoni){
 fuocoScarto=document.activeElement;
 for(const x of modal.children)if(x.id!=='annulla')x.inert=true;
 modal.insertAdjacentHTML('beforeend',`<div class="scarto" role="alertdialog" aria-labelledby="scartoTesto"${testo?' aria-describedby="scartoPerche"':''}><b id="scartoTesto">${esc(titolo)}</b>${testo?'<p id="scartoPerche">'+esc(testo)+'</p>':''}<div>${bottoni}</div></div>`);
 const s=modal.querySelector('.scarto');s.style.marginTop=-s.offsetHeight+'px';   // sta sopra il fondo: la finestra non si allunga
 s.querySelector('[data-do=continua]').focus()
}
function continua(){modal.querySelector('.scarto')?.remove();for(const x of modal.children)x.inert=false;fuocoScarto?.focus()}
// Sul telefono la tastiera che si apre da sola copre mezzo modulo: il cursore va da solo nel campo solo dove c'è il mouse
const subito=()=>window.matchMedia?.('(pointer:fine)')?.matches?' autofocus':'';
let transizioneDialogo;
function show(title,html,wide=false){
 // La finestra precedente può essere ancora in movimento quando si torna con Esc.
 transizioneDialogo?.cancel();
 transizioneDialogo=null;
 const era=modal.open?modal.offsetHeight:0;
 modal.className=wide?'wide':'';const box=$('#annulla');if(modal.contains(box))document.body.append(box);
 modal.innerHTML=`<div class="dhead"><h2 id="modalName">${esc(title)}</h2>${ib('close','X','Chiudi')}</div><div class="dbody">${html}</div>`;
 if(!modal.open){modal.showModal();if(primaPagina){history.pushState(null,'',indirizzo());primaPagina=false}}if(statusBox.classList.contains('visible'))posaMessaggio();posaAnnulli();modal.scrollTop=0;
 const primo=modal.querySelector('[autofocus]');
 if(primo)primo.focus();
 else{const t=$('#modalName');t.tabIndex=-1;t.focus()}   // chi legge lo schermo parte dal titolo, e la X non resta cerchiata dopo un tocco
 const adesso=modal.offsetHeight;
 if(era&&Math.abs(adesso-era)>8&&!reduced()&&!modal.querySelector('#query'))transizioneDialogo=modal.animate?.([{height:era+'px',overflow:'hidden'},{height:adesso+'px',overflow:'hidden'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'})
}
function submitBox(title,body,fn,label='Salva',extra=''){
 show(title,`<form id="edit">${body}<div class="formerr" role="alert"></div><div class="actions">${extra}${btn('close','Annulla','','btn subtle')}<button class="btn redbtn">${label}</button></div></form>`);formAction=fn;
 for(const riga of modal.querySelectorAll?.('.allega')||[])riga.addEventListener('change',e=>{
  const n=e.target.files.length,t=riga.querySelector('span');riga.classList.toggle('scelto',n>0);t.textContent=n>1?n+' file scelti':e.target.files[0]?.name||t.dataset.testo
 })
}
function save(msg,stay=false,repaint=true){
 // Anche la miniatura del Programma e i collegamenti dai Biglietti leggono questi dati.
 if(mappaPronta)mp.versione++;
 K.salva(T);
 if(!stay)close();if(repaint)render();if(msg)toast(K.offline?.()?msg+' · salvato su questo dispositivo, da inviare':msg);return true
}
// I ricordi di navigazione restano separati per viaggio e solo nella sessione corrente.
const rememberedDates=new Map();
const monthMemory=new Map();
const vistaMia=()=>T.id+(T.piano||'');   // ogni piano ha il suo giorno e il suo punto della pagina
const monthKey=d=>vistaMia()+'|'+d.slice(0,7);
const scorsi=new Map();
const vistaScelta=()=>localStorage.getItem('kippu-calendario-'+T.id)||(window.innerWidth<1101?'week':'month');   // in colonna il mese spinge la giornata fuori dallo schermo; accanto, sul computer, ci sta
let shownScreen=null,gesture=null;
// Fa scendere o risalire un pezzo di pagina
const tendina=(el,apre)=>{
 const chiuso={height:'0px',paddingTop:'0px',paddingBottom:'0px',opacity:0,overflow:'hidden'},c=getComputedStyle(el),aperto={height:el.offsetHeight+'px',paddingTop:c.paddingTop,paddingBottom:c.paddingBottom,opacity:1,overflow:'hidden'};
 return el.animate(apre?[chiuso,aperto]:[aperto,chiuso],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)',fill:apre?'none':'forwards'})
};
// Un pezzo di pagina si rifà: chi usa la tastiera resta sul pulsante che ha premuto
const tieniFuoco=fn=>{const k=document.activeElement?.dataset?.do;fn();if(k&&!document.activeElement?.dataset?.do)document.querySelector('[data-do="'+CSS.escape(k)+'"]')?.focus({preventScroll:true})};
// Sul computer il menu a sinistra si può stringere: restano le icone, e la pagina ha più posto. Vale su questo dispositivo
const menuStretto=()=>document.documentElement.hasAttribute('data-stretto'),menuStringi=su=>document.documentElement.toggleAttribute('data-stretto',su);
try{menuStringi(localStorage.getItem('kippu-menu-stretto')==='1')}catch{}
const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||document.documentElement.hasAttribute('data-calmo');
const screenIndex=key=>['home','plan','map','book','money','bag','docs','trips'].indexOf(key);
function slide(selector,x=0,y=0,duration=200){
 $(selector)?.animate?.([{opacity:.42,transform:'translate('+x+'px,'+y+'px)'},{opacity:1,transform:'none'}],{duration,easing:'cubic-bezier(.15,.72,.24,1)'})
}
// Il segno della scelta è uno solo: parte da dove si vede in questo momento e arriva sulla voce nuova, anche se la si cambia a metà corsa
const postoBiglietto=(e,p='::after')=>{if(!e)return null;const r=e.getBoundingClientRect(),t=getComputedStyle(e,p).transform,m=t==='none'?{m41:0,m42:0}:new DOMMatrixReadOnly(t);return{x:r.x+r.width/2+m.m41,y:r.y+r.height/2+m.m42}};
const scivola=(da,e,p='::after')=>{if(!da||!e?.animate||reduced())return;const r=e.getBoundingClientRect(),x=da.x-r.x-r.width/2,y=da.y-r.y-r.height/2;if(x||y)e.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)',pseudoElement:p})};
function afterNavigation(origin,stessoCalendario=false){
 const prev=shownScreen;
 const period=nav!=='plan'?'':calendarMode==='week'?weekMonday(day):month;
 shownScreen={nav,day,period,mode:calendarMode,trip:T.id};
 if(nav==='plan'){
   rememberedDates.set(vistaMia(),day);monthMemory.set(monthKey(day),day);if(!stessoCalendario)fitNames();
   if(document.fonts?.status==='loading')document.fonts.ready.then(()=>{if(nav==='plan')fitNames()})
 }
 if(!prev||reduced())return;
 if(nav!==prev.nav||prev.trip!==T.id){
   scivola(origin,$('.tabs .navitem.active'),'::before');
   const dir=Math.sign(screenIndex(nav)-screenIndex(prev.nav));
   if(nav!=='map')$('main')?.animate?.([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'});
   if(dir)slide('.sidebar .navitem.active',0,dir*7,180);
   return
 }
 if(nav!=='plan')return;
 const dir=prev.day<day?1:-1;
 if(prev.mode!==calendarMode)slide('.sheetDates',0,calendarMode==='month'?-8:8);
 else if(prev.period!==period)slide('.sheetDates',dir*22);
 if(prev.day!==day){
   slide('.dayAgenda',dir*12);
 }
}
function selectDay(d,source='date'){
 if(!withinTrip(d))return;
 if(modal.open)close();
 const anchor=source==='agenda'?$('.datehead')?.getBoundingClientRect().top:null;
 const lastFocus=document.activeElement?.dataset?.do;
 if(nav==='plan'&&day===d)return;
 day=d;month=d.slice(0,7);opened='';
 if(nav!=='plan')return go('plan',true);
 aggiornaGiorno();
 const y=$('.datehead').getBoundingClientRect().top;
 if(anchor!=null&&anchor<0)window.scrollBy({top:y-16,behavior:reduced()?'instant':'smooth'});
 else if(anchor!=null&&Math.abs(y-anchor)>1)window.scrollBy(0,y-anchor);
 else if(source==='date'&&y>window.innerHeight-180)window.scrollBy({top:y-window.innerHeight+232,behavior:reduced()?'instant':'smooth'});
 const focus=lastFocus?.startsWith('day:')?'.daytile.picked':['yesterday','tomorrow','period:1','period:-1'].includes(lastFocus)?'[data-do="'+lastFocus+'"]:enabled':null;
 if(focus)($(focus)||$('.daytile.picked'))?.focus({preventScroll:true})
}
// Trascina le strisce anche con il mouse. Un clic breve resta un clic.
document.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse'||e.button||!e.isPrimary)return;
 const r=e.target.closest?.('.typeStrip,.mp-giorni,.mp-fila,.cityrail,.vl-striscia');
 if(!r||r.scrollWidth<=r.clientWidth||e.target.closest('input,textarea,select'))return;
 const x=e.clientX,y=e.clientY,s=r.scrollLeft,id=e.pointerId;
 let preso=false;
 function muovi(ev){
  if(ev.pointerId!==id)return;
  const dx=ev.clientX-x;
  if(!preso){
   if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(ev.clientY-y))return;
   if(!r.isConnected||!ev.buttons)return fine(ev);
   preso=true;r.setPointerCapture(id);r.classList.add('trascinando')
  }
  r.scrollLeft=s-dx
 }
 function fine(ev){
  if(ev.pointerId!=null&&ev.pointerId!==id)return;
  r.classList.remove('trascinando');
  window.removeEventListener('pointermove',muovi);
  for(const tipo of ['pointerup','pointercancel','blur'])window.removeEventListener(tipo,fine)
 }
 window.addEventListener('pointermove',muovi);
 for(const tipo of ['pointerup','pointercancel','blur'])window.addEventListener(tipo,fine)
});
document.addEventListener('touchstart',e=>{
 gesture=null;
 if(nav!=='plan'||modal.open||e.touches.length!==1)return;
 const target=e.target.closest('.sheetDates,.dayAgenda');
 if(!target)return;
 const {clientX:x,clientY:y}=e.touches[0];
 if(x<21||x>window.innerWidth-21)return;
 gesture={target,x,y,scrollY:window.scrollY,interno:target.scrollTop}
},{passive:true});
document.addEventListener('touchcancel',()=>{gesture=null},{passive:true});
document.addEventListener('touchend',e=>{
 const g=gesture;gesture=null;
 if(!g?.target.isConnected||g.target.scrollTop!==g.interno||Math.abs(window.scrollY-g.scrollY)>4||modal.open||!e.changedTouches.length)return;
 const dx=g.x-e.changedTouches[0].clientX,dy=g.y-e.changedTouches[0].clientY;
 if(Math.abs(dx)<48||Math.abs(dx)<Math.abs(dy)*2||Math.abs(dy)>44)return;
 const dir=Math.sign(dx);
 if(g.target.matches('.sheetDates'))selectDay(periodShift(dir),'period');
 else selectDay(plus(day,dir),'agenda')
},{passive:true});
document.addEventListener('keydown',e=>{
 if(nav!=='plan'||modal.open||!e.target.closest?.('.daytile')||e.metaKey||e.altKey||e.ctrlKey)return;
 const by={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
 if(!by)return;
 e.preventDefault();selectDay(plus(e.target.dataset.do.slice(4),by))
});


// Ogni pagina ha il suo indirizzo (/trips/7/programma): funzionano il tasto indietro, il ricarica e i link delle notifiche
const PAGINE={home:'panoramica',plan:'programma',map:'mappa',book:'prenotazioni',money:'spese',bag:'valigia',docs:'documenti',quest:'sidequest'};
const indirizzo=()=>nav==='trips'?'/':'/trips/'+T.id+'/'+PAGINE[nav];
// Sulla prima pagina aperta «Indietro» uscirebbe da Kippu: aprendo una finestra si aggiunge un passo, così chiude quella
let primaPagina=true;
function segnaIndirizzo(){if(location.pathname!==indirizzo()){history.pushState(null,'',indirizzo());primaPagina=false}}
function daIndirizzo(){
 const [,id,pagina]=location.pathname.match(/^\/trips\/(\d+)(?:\/.*?(\w+))?\/?$/)||[];   // anche /trips/7/altro/documenti: le notifiche già mandate
 return {id,pagina:id?Object.keys(PAGINE).find(k=>PAGINE[k]===pagina)||'home':'trips'}
}
history.scrollRestoration='manual';   // il punto della pagina lo rimette go()
window.addEventListener('popstate',()=>{
 if(modal.open){
  const stessa=location.pathname===indirizzo();
  if(!stessa)history.pushState(null,'',indirizzo());
  chiudi();
  if(stessa){if(modal.open)history.pushState(null,'',indirizzo());else primaPagina=true}
  return
 }
 const {id,pagina}=daIndirizzo();
 if(id&&id!==T.id)goTrip(id,pagina);else go(pagina)
});
// Di ogni pagina si ricorda il punto in cui eri, e della mappa anche che cosa guardavi
const ricordaPunto=()=>scorsi.set(vistaMia()+nav,{day,y:window.scrollY,a:$('.dayAgenda')?.scrollTop||0});
function go(next,keep=false){
 if(!state.trips.length)next='trips';
 const stesso=shownScreen?.trip===T.id;if(stesso)ricordaPunto();
 close();const previous=nav,era=scorsi.get(vistaMia()+next);
 if(!keep&&next==='plan'&&previous!=='map'&&withinTrip(rememberedDates.get(vistaMia()))){
   day=rememberedDates.get(vistaMia());keep=true
 }
 if(!keep&&next==='map'&&previous==='plan'){
   vuoleMappa='giorno';keep=true
 }
 if(!keep&&next==='map'&&era){day=era.day;month=day.slice(0,7);keep=true}
 if(next==='plan'&&previous!=='plan')calendarMode=vistaScelta();
 if(!keep&&next==='plan'&&previous==='map'&&mappaPronta){day=mpGiornoGuardato();month=day.slice(0,7)}
 if(!keep&&next==='plan'&&previous==='map')keep=true;
 if(keep)day=boundDay(day);
 nav=next;
 // Ricerche e filtri restano come li hai lasciati finché resti nello stesso viaggio
 if(!stesso){bookFilter='all';query=freshQuery();cercaBiglietti=false;docKind='all';docFind='';docScope='all';expenseFilter='all';spCat='';spDay=''}
 // Il giorno locale e la schermata usano lo stesso calcolo di tappe e fusi.
 disegnando(()=>{
  if(!keep){day=during()||T.start;month=day.slice(0,7)}
  opened='';render()
 });
 const qui=era&&(next!=='plan'||era.day===day);
 window.scrollTo(0,qui?era.y:0);if(qui&&$('.dayAgenda'))$('.dayAgenda').scrollTop=era.a;
 // La prima volta che si guarda oggi, quello che sta succedendo si deve vedere
 if(!qui)vediAdesso()
}
function vediAdesso(){const e=nav==='plan'&&$('.ev-adesso');if(e&&e.getBoundingClientRect().bottom>window.innerHeight-90)e.scrollIntoView({block:'center'})}
const pageHead=(title,desc,action='')=>`<header class="pagehead"><div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>${action}</header>`;
const row=(act,icon,title,sub,extra='',cls='')=>click(act,`${icon}<span class="rowtext"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${extra}${ico('ChevronRight',18)}`,'row '+cls);
const empty=(icon,title,desc,cta='')=>`<div class="empty">${ico(icon,30)}<h3>${esc(title)}</h3><p>${esc(desc)}</p>${cta}</div>`;
// Il «+» sul telefono sta al centro della barra, sotto il pollice, e aggiunge quello che serve alla pagina dove sei
const AGGIUNGI={plan:['newact','Aggiungi attività'],map:['newact','Aggiungi attività'],book:['newbook','Aggiungi biglietto'],money:['newmoney','Aggiungi spesa'],docs:['newdoc','Aggiungi documento'],bag:['newpack','Aggiungi in valigia']};
const piu=()=>{const [fai,nome]=AGGIUNGI[nav]||['add','Aggiungi'];return click(fai,ico('Plus',24),'piu','aria-label="'+nome+'"')};
const navbutton=(k,mobile=false)=>{const n=mobile&&k==='home'?'Home':NAV[k][1];return click('go:'+k,ico(NAV[k][0],21)+`<span>${n}</span>`,'navitem '+(nav===k?'active':''),'aria-label="'+n+'" title="'+n+'" '+(nav===k?'aria-current="page"':''))};
const temaVero=()=>state.theme==='auto'?(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches?'dark':'light'):state.theme;
const mettiTema=()=>{
 const v=temaVero(),fisso=state.theme!=='auto';document.documentElement.dataset.theme=v;K.ricordaTema?.(state.theme);
 // la barra del telefono segue il tema scelto qui, non quello del sistema
 document.querySelectorAll?.('meta[name=theme-color]').forEach((m,i)=>m.content=(fisso?v==='dark':i)?'#141516':'#f8f7f4')
};
// Giorno e notte: il tema nuovo entra da un lato col bordo strappato, sopra quello di prima
function cambiaTema(fai){
 const d=document.documentElement,prima=d.dataset.theme;
 if(prima===temaVero()||!document.startViewTransition||reduced()||document.hidden)return fai();
 d.dataset.verso=temaVero();
 const t=document.startViewTransition(fai),fine=()=>{delete d.dataset.verso};
 t.ready.catch(()=>{});t.finished.then(fine,fine)
}
// All'apertura il logo si strappa una volta sola; se intanto la pagina si ridisegna, riprende da dov'era
let strappato=0;
function strappaLogo(){
 if(reduced())return;
 const d=document.documentElement;strappato=Date.now();d.classList.add('strappa');
 setTimeout(()=>{strappato=0;d.classList.remove('strappa');d.style.removeProperty('--gia')},1100)
}
const io=()=>K.io;
// Nella pagina con tutti i viaggi il menu elenca i viaggi, non le parti di uno solo
const menuViaggi=()=>{
 const oggi=oggiQui(),gruppo=(titolo,l)=>l.length?`<div class="eyebrow">${titolo}</div>${l.map(t=>click('selecttrip:'+t.id,`<i class="nt-foto">${artwork(t)}</i><span class="nt-nome"><b>${esc(t.name)}</b><small>${range(t.start,t.end,true)}</small></span>`,'navitem','aria-label="'+esc(t.name)+'"')).join('')}`:'',per=[...state.trips].sort((a,b)=>a.start.localeCompare(b.start));
 return `<nav class="nt" aria-label="I tuoi viaggi">${gruppo('In programma',per.filter(t=>t.end>=oggi))}${gruppo('Già fatti',per.filter(t=>t.end<oggi).reverse())}</nav>`
};
function render(){
 disegnando(disegna);void guardaMancanti()
}
function disegna(){
 const oldtab=shownScreen&&shownScreen.nav!==nav?postoBiglietto($('.tabs .navitem.active'),'::before'):null;
 const aFuoco=app.contains(document.activeElement)&&document.activeElement.dataset.do;   // la pagina si rifà, chi usa la tastiera resta dov'era
 if(nav==='plan')day=boundDay(day);
 cleanMap();
 const apre=!document.documentElement.dataset.page;mettiTema();document.documentElement.dataset.page=nav;
 if(apre)strappaLogo();else if(strappato)document.documentElement.style.setProperty('--gia',strappato-Date.now()+'ms');
 let main=({home:homePage,plan:planPage,book:bookPage,map:mapPage,money:moneyPage,bag:bagPage,docs:docsPage,quest:questPage,trips:tripsPage}[nav]||homePage)();
 const fuori=nav==='trips'||!state.trips.length;   // fuori da un viaggio: niente menu del viaggio
 app.innerHTML=`<aside class="sidebar">
 ${click(fuori?'go:trips':'go:home',K.marchio,'logo','aria-label="Kippu, '+(fuori?'tutti i viaggi':'Home')+'"')}
 ${fuori?menuViaggi():`<nav aria-label="Viaggio"><div class="eyebrow">Il viaggio</div>${['home','plan','map','book'].map(k=>navbutton(k)).join('')}
 <div class="eyebrow tools">Strumenti</div>${['money','bag','docs','quest'].map(k=>navbutton(k)).join('')}</nav>`}
 <div class="sidefoot">${fuori?'':btn('planpdf','Scarica PDF','Download','navitem offline','title="Scarica PDF"')+btn('settings','Impostazioni','Settings','navitem','title="Impostazioni"')}
 ${click('stringi',ico('PanelLeft',20)+'<span>Stringi il menu</span>','navitem stringi','aria-label="'+(menuStretto()?'Allarga il menu':'Stringi il menu')+'" aria-pressed="'+menuStretto()+'"')}
 ${click('settings:tu',faccia(io().nome,io().foto,38)+'<span><b>'+esc(io().nome)+'</b><small>'+esc(io().email)+'</small></span>'+ico('ChevronsUpDown',17),'profile')}</div>
 </aside>
 <div class="stage">
 <div class="topbar"><div class="crumb">${btn('go:trips','I miei viaggi','Luggage','bare')}${nav==='trips'?'':ico('ChevronRight',15)+click('trips',esc(T.name)+(T.name.includes(T.start.slice(0,4))?'':' '+T.start.slice(0,4))+(piuPiani()?' · '+esc(T.piani[T.piano]):'')+ico('ChevronDown',15),'bare titletrip')}</div>
 <div class="mobileBrand">${click(fuori?'go:trips':'go:home',K.marchio,'logo moblogo','aria-label="Kippu, '+(fuori?'tutti i viaggi':'Home')+'"')}${fuori?'':click('trips','<span>'+(piuPiani()?esc(T.piani[T.piano]):'Viaggi')+'</span>'+ico('ChevronDown',15),'tripswitch','aria-label="'+(piuPiani()?'Piano aperto: '+esc(T.piani[T.piano])+'. ':'')+'I miei viaggi"')}</div>
 <div class="utility">${fuori?click('newtrip',ico('Plus',21)+'<span>Nuovo viaggio</span>','btn ink addtop','aria-label="Nuovo viaggio"')+click('settings:tu',faccia(io().nome,io().foto,34),'mobprof','aria-label="Il tuo profilo"'):`${inGiappone()?ib('emergenze','Phone','Emergenze','icon soloLargo'):''}${ib('search','Search','Cerca nel viaggio')}${oggiLi()>T.end?'':ib('tasks','Bell','Da sistemare','icon bell '+(tasks().length?'unread':''))}${['map','book','money','docs'].includes(nav)?'':'<span class="vsep"></span>'+click('add',ico('Plus',21)+'<span>Aggiungi</span>','btn ink addtop nellaBarra','aria-label="Aggiungi"')}${click('more',faccia(io().nome,io().foto,32),'mobprof','aria-label="Profilo e strumenti"')}`}</div></div>
 <main>${main}</main>
 ${fuori?'':`<nav class="tabs" aria-label="Navigazione mobile">${['home','plan'].map(k=>navbutton(k,true)).join('')}${piu()}${['map','book'].map(k=>navbutton(k,true)).join('')}${click('more',ico('LayoutGrid',21)+'<span>Altro</span>','navitem '+(['bag','docs','money','quest'].includes(nav)?'active':''),'aria-haspopup="dialog" aria-label="Altro'+(['bag','docs','money','quest'].includes(nav)?', sei in '+NAV[nav][1]:'')+'"')}</nav>`}</div>`;
 if(nav==='bag'||nav==='plan'&&T.end>=oggiLi()&&diff(oggiLi(),T.start)<15)void arricchisci();
 if(nav!=='quest')qsAperta='';else if(qsAperta!==T.id){qsAperta=T.id;void qsLeggi()}
 if(nav==='home'){void cercaIdee();void guardaCopie()}
 if(nav==='plan'||nav==='home')void mettiFoto();   // dalla Home si preparano, così nel Programma ci sono già
 if(nav==='home')gestiMazzo();
 if(nav==='docs')void vestiDocumenti();
 if(nav==='book'&&T.books.length)drawTickets(bookFilter!=='all');
 afterNavigation(oldtab);
 if(nav==='map')initMap();else if(nav==='plan')requestAnimationFrame(initMap);
 segnaIndirizzo();mostraAnnulli();segnaOra();
 if(aFuoco&&!modal.open)[...app.querySelectorAll('[data-do="'+CSS.escape(aFuoco)+'"]')].find(x=>x.offsetParent)?.focus({preventScroll:true});
 document.title='Kippu · '+(nav==='trips'?'I miei viaggi':NAV[nav][1]+' · '+T.name);
}


const clean=v=>(v||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const seed=v=>[...clean(v)].reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,73);
const designs={auto:'Automatica',sketch:'Orizzonte',med:'Costa',alps:'Alpi',urban:'Metropoli',dunes:'Deserto',tropic:'Tropici',polar:'Aurora',fuji:'Fuji'};
function themeFor(name){
 const n=clean(name);
 for(const [k,re] of Object.entries({fuji:/giappone|japan|tokyo|osaka|kyoto|fuji|hakone|nagoya|yokohama|kawaguchi/,polar:/nord|finland|svezia|norveg|lapp|island[ae]|oslo|reykjav|iceland|norge|troms/,med:/costa|grecia|croaz|italia|amalfi|puglia|sicilia|sardegna|liguria|mare|riviera|capri|positano|cinque terre|sorrento|mediterraneo|monteross|venezia|napoli|lecco|como|spagna|malta|portogallo|barcellona/,alps:/alp|austria|lago|sviz|swiss|montagn|dolomit|lugano|trentino|sci |canada|zermatt|trekking|tirolo|lucerna/,dunes:/marocc|giordania|egitto|sahara|desert|dubai|emirati|oman\b|tunisia|marrak/,urban:/new york|nyc|brooklyn|manhattan|stati uniti|america|chicago/,tropic:/bali|indones|tropic|maldive|caraibi|thailand|taiwan|filippine|vietnam|mauritius|hawai|cuba|seychell|tropic|brasile|palm|fiji/}))if(re.test(n))return k;
 return 'sketch'
}
let cieli=0;   // lo stesso disegno può comparire due volte nella pagina: l'id della sfumatura no
function skyline(label){
 let id='cielo'+(++cieli),r=seed(label),rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
 let [sky,light,sun,mid,hill,land]=[['#5698bb','#fad79c','#ff522f','#c17f69','#346686','#143e58'],['#95caca','#ffdaab','#ff603b','#dfa36d','#247881','#153e48'],['#6577a3','#ffd598','#fff1be','#da8163','#954456','#412d4b'],['#e99969','#fee1a7','#ee5130','#ca7653','#964754','#492f4b']][r%4];
 let cx=630+rand()*120;
 let ridges=[mid,hill,land].map((c,j)=>{
 let path='M-10 420 V250 ';
 for(let i=0;i<20;i++)path+='L'+(i*52)+' '+Math.round(235+j*47-rand()*42-92*Math.cos(i/4+j*.7))+' ';
 return '<path fill="'+c+'" d="'+path+'V410Z"/>'
 }).join('');
 return `<svg aria-hidden="true" preserveAspectRatio="xMidYMid slice" viewBox="0 0 960 400"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".62" stop-color="${light}"/></linearGradient></defs><rect width="960" height="400" fill="url(#${id})"/><circle cx="${cx}" cy="147" r="79" fill="${sun}"/>${ridges}<g fill="none" stroke="#fff3d4" stroke-width="2.5" stroke-dasharray="6 6"><path d="M-20 142Q235 -18 473 95T1020 87"/></g><path fill="#fff9e9" d="M0 13 3 10 16 13 29 1Q33 -1 35 0L28 16 46 21Q56 25 46 27L27 25 30 43 26 42 17 24 6 22 1 25 3 18Z" transform="translate(472 77) rotate(13)"/></svg>`;
}
const isPhoto=data=>typeof data==='string'&&/^data:image\/(jpeg|webp|png);base64,[\w+/=]+$/.test(data);
function artwork(t){
 let k=t.design||'auto';
 if(k==='auto')k=themeFor(t.name);
 if(k==='own'&&!isPhoto(t.picture))k=themeFor(t.name);
 if(k==='own'&&isPhoto(t.picture))return '<span class="painting personal"><img src="'+t.picture+'" alt=""></span>';
 return `<span class="painting design-${esc(k)}" style="--hue:${k==='fuji'?0:seed(t.name)%19-9}deg">${k==='sketch'?skyline(t.name):''}</span>`
}
function stopPic(s){
 const i=cities.indexOf(s.city);
 if(i>=0&&(!s.design||s.design==='original'))return photo(i);
 if(s.design==='trip'||!s.design||s.design==='original')return artwork(T);
 return artwork({name:s.city,design:s.design})
}
function hero(t=T,mini=false,apri=false){
 const count=diff(oggiLi(t),t.start),n=diff(t.start,t.end)+1;
 const when=count>0?(count===1?'Domani si parte':'Tra '+count+' giorni'):count===0?'Si parte oggi':count+n>0?'Giorno '+(1-count)+' di '+n:'Concluso';
 return `<section class="poster ${mini?'mini':''}">${artwork(t)}
 <div class="pTop"><span class="bagtag">${ico('PlaneTakeoff',16)} ${when}</span>${mini?'':ib('custom','ImagePlus','Modifica viaggio o copertina','icon editArt',20)}</div>
 <div class="pBottom"><div><${mini?'b':'h1'} class="nomeViaggio${t.name.length>12?' shrink':''}">${esc(t.name)}</${mini?'b':'h1'}>
 <div class="dates">${range(t.start,t.end,true)} <span>·</span> ${n} ${n===1?'giorno':'giorni'}</div></div>
 ${mini?'':click('invite',facepile()+'<span class="join">'+ico('Plus',17)+'</span>','companions','aria-label="Compagni di viaggio e inviti"')}</div>${apri?click('selecttrip:'+t.id,'','apriCopertina','aria-label="Apri '+esc(t.name)+'"'):''}</section>`
}
