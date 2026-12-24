'use strict';
// =============================================================
//  KIPPU: l'interfaccia e la sua logica (versione 2.4.4).
//  T è il viaggio aperto. Le azioni cambiano T e chiamano save(): ridisegna subito, e K
//  (main.ts → lib/sincro.ts) manda al server solo le righe cambiate.
//  È uno script classico, non un modulo.
// =============================================================
const $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal'), statusBox=$('#status');
const K=window.KIPPU;
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
Object.assign(ICONS,QSICONE);
const ico=(k,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]||ICONS.Circle}</svg>`;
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
const cap=s=>s[0].toUpperCase()+s.slice(1), short=s=>fmt(s,{day:'numeric',month:'short'}), long=s=>cap(fmt(s,{weekday:'long',day:'numeric',month:'long'}));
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
const NAV={home:['Home','Panoramica'],plan:['CalendarDays','Programma'],map:['Map','Mappa'],book:['Ticket','Biglietti'],money:['Wallet','Spese'],bag:['Backpack','Valigia'],docs:['Files','Documenti'],quest:['Flag','SideQuest']};
const initTrip=(name,start,end)=>({id:'',name,start,end,members:['Tu'],people:[],stops:[],books:[],activities:[],pack:[],docs:[],money:[],saldi:[],ideas:[],resolved:{},assign:{},daysOff:[],fav:[],target:0,cambi:{}});
const oggiQui=()=>new Date().toLocaleDateString('sv-SE');
let state=K.stato;
let T=state.trips.find(t=>t.id===state.selected)||state.trips[0]||initTrip('Kippu',oggiQui(),oggiQui()),nav='home',day=T.start,stopIndex=0,bookFilter='all',expenseFilter='all',zoom=1,formAction;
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
const oggiLi=(t=T)=>K.tempo.giornoIn(Date.now(),doveSei(t).zona);
const during=()=>{const today=oggiLi();return today>=T.start&&today<=T.end?today:''}
const get=(coll,id)=>T[coll].find(x=>x.id===id);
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
 // Arrivi e giorni pieni si segnano prima: cercarli per ogni tappa e per ogni giorno, in un viaggio lungo, rallentava ogni pagina
 const arrivi=new Set(T.books.filter(isTransport).map(b=>clean(b.b)+'|'+b.end)),pieni=new Set([...T.daysOff,...T.activities.map(a=>a.date),...T.books.flatMap(b=>[b.date,b.end])]);
 T.stops.forEach((s,i)=>{
 const arriva=arrivi.has(clean(s.city)+'|'+s.start);
 if(i&&!arriva)ls.push({k:'ride'+s.id,id:s.id,name:'Trasporto per '+s.city,desc:T.stops[i-1].city+' – '+s.city+' · '+short(s.start),i:'TrainFront',tone:'blue',kind:'ride'});
 const vuote=nottiScoperte(s);
 if(vuote.length)ls.push({k:'stay'+s.id,id:s.id,name:'Hotel a '+s.city,desc:diceNotti(vuote),da:vuote[0][0],a:vuote[0][1],i:'BedDouble',tone:'sand',kind:'stay'});
 });
 for(const b of T.books.filter(b=>b.booked===false))ls.push({k:'verify'+b.id,kind:'pending',id:b.id,name:'Da prenotare · '+bookLabel(b),desc:short(b.date)+' · '+types[b.type][1],i:types[b.type][0],tone:'red'});
 if(packCount()<T.pack.length||!T.pack.length)ls.push({k:'pack',kind:'pack',name:'Completa la valigia',desc:urgente()?.name||packCount()+' di '+T.pack.length+' a posto',i:'Backpack',tone:'green'});
 const empty=days().filter(d=>!pieni.has(d));
 if(empty.length)ls.push({k:'empty',kind:'empty',id:empty[0],name:empty.length===1?'Un giorno da organizzare':empty.length+' giorni da organizzare',desc:empty.length===1?long(empty[0]):empty.slice(0,4).map(short).join(', ')+(empty.length>4?' e altri '+(empty.length-4):''),i:'CalendarDays',tone:'lilac'});
 // Prima quello che scade, poi le prenotazioni in sospeso, le notti e i collegamenti che mancano
 const peso=q=>q.kind==='pack'?(urgente()?0:4):{pending:1,stay:2,ride:2,empty:3}[q.kind];
 return ls.filter(q=>!T.resolved[q.k]).map(q=>[peso(q),q]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]);
}
// Le notti di una tappa ancora senza un letto, a tratti: [["2027-04-08","2027-04-09"]]. Un hotel da confermare conta: c'è già tra le prenotazioni in sospeso
const nottiScoperte=s=>K.tempo.diFila(K.tempo.notti(s.start,s.end,T.books).filter(n=>n.stato==='scoperta').map(n=>n.giorno));
const diceNotti=l=>{const n=l.reduce((t,[a,b])=>t+diff(a,b),0);return n===1?'Manca la notte del '+short(l[0][0]):'Mancano '+n+' notti: '+l.map(([a,b])=>diff(a,b)===1?short(a):range(a,plus(b,-1))).join(', ')};
function days(){return Array.from({length:diff(T.start,T.end)+1},(_,i)=>plus(T.start,i))}
function nights(s){let n=diff(s.start,s.end);return n===0?'In giornata':n+' '+(n>1?'notti':'notte')}
function cityAt(d){return T.stops.filter(s=>d>=s.start&&d<=s.end).at(-1)}
// Il contenuto resta finché la finestra scende (kippu.css): se intanto se ne apre un'altra, è già suo
let svuota=0,tornaA=null;
const BOZZA='kippu-bozza';
// Un browser che nega la memoria non deve impedire di chiudere una finestra
const buttaBozza=()=>{try{sessionStorage.removeItem(BOZZA)}catch{}};
function close(){
 modal.close();buttaBozza();delete modal.dataset.via;if(modal.contains(statusBox))posaMessaggio();formAction=null;tornaA=null;clearTimeout(svuota);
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
 chiediSopra('Hai modifiche non salvate','',btn('scartamodifiche','Scarta modifiche','','btn subtle')+btn('continua','Continua a modificare','','btn ink'))
}
// Una domanda in fondo alla finestra aperta: quello che hai scritto resta sotto, com'era
function chiediSopra(titolo,testo,bottoni){
 fuocoScarto=document.activeElement;
 for(const x of modal.children)x.inert=true;
 modal.insertAdjacentHTML('beforeend',`<div class="scarto" role="alertdialog" aria-labelledby="scartoTesto"${testo?' aria-describedby="scartoPerche"':''}><b id="scartoTesto">${esc(titolo)}</b>${testo?'<p id="scartoPerche">'+esc(testo)+'</p>':''}<div>${bottoni}</div></div>`);
 const s=modal.querySelector('.scarto');s.style.marginTop=-s.offsetHeight+'px';   // sta sopra il fondo: la finestra non si allunga
 s.querySelector('[data-do=continua]').focus()
}
function continua(){modal.querySelector('.scarto')?.remove();for(const x of modal.children)x.inert=false;fuocoScarto?.focus()}
// Sul telefono la tastiera che si apre da sola copre mezzo modulo: il cursore va da solo nel campo solo dove c'è il mouse
const subito=()=>window.matchMedia?.('(pointer:fine)')?.matches?' autofocus':'';
function show(title,html,wide=false){
 const era=modal.open?modal.offsetHeight:0;
 modal.className=wide?'wide':'';
 modal.innerHTML=`<div class="dhead"><h2 id="modalName">${esc(title)}</h2>${ib('close','X','Chiudi')}</div><div class="dbody">${html}</div>`;
 if(!modal.open)modal.showModal();if(statusBox.classList.contains('visible'))posaMessaggio();modal.scrollTop=0;
 const primo=modal.querySelector('[autofocus]');
 if(primo)primo.focus();
 else{const t=$('#modalName');t.tabIndex=-1;t.focus()}   // chi legge lo schermo parte dal titolo, e la X non resta cerchiata dopo un tocco
 const adesso=modal.offsetHeight;
 if(era&&Math.abs(adesso-era)>8&&!reduced())modal.animate?.([{height:era+'px',overflow:'hidden'},{height:adesso+'px',overflow:'hidden'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'})
}
function submitBox(title,body,fn,label='Salva',extra=''){
 show(title,`<form id="edit">${body}<div class="formerr" role="alert"></div><div class="actions">${extra}${btn('close','Annulla','','btn subtle')}<button class="btn redbtn">${label}</button></div></form>`);formAction=fn;
 for(const riga of modal.querySelectorAll?.('.allega')||[])riga.addEventListener('change',e=>{
  const n=e.target.files.length,t=riga.querySelector('span');riga.classList.toggle('scelto',n>0);t.textContent=n>1?n+' file scelti':e.target.files[0]?.name||t.dataset.testo
 })
}
function save(msg,stay=false,repaint=true){
 K.salva(T);
 if(!stay)close();if(repaint)render();if(msg)toast(K.offline?.()?msg+' · salvato su questo dispositivo, da inviare':msg);return true
}
// I ricordi di navigazione restano separati per viaggio e solo nella sessione corrente.
const rememberedDates=new Map();
const monthMemory=new Map();
const vistaMia=()=>T.id+(T.piano||'');   // ogni piano ha il suo giorno e il suo punto della pagina
const monthKey=d=>vistaMia()+'|'+d.slice(0,7);
const scorsi=new Map();
const vistaScelta=()=>localStorage.getItem('kippu-vista-'+T.id)||(during()&&window.innerWidth<760?'week':'month');   // in viaggio, sul telefono, contano le cose di oggi: il mese le spinge fuori dallo schermo
let shownScreen=null,gesture=null;
// Fa scendere o risalire un pezzo di pagina
const tendina=(el,apre)=>{
 const chiuso={height:'0px',paddingTop:'0px',paddingBottom:'0px',opacity:0,overflow:'hidden'},c=getComputedStyle(el),aperto={height:el.offsetHeight+'px',paddingTop:c.paddingTop,paddingBottom:c.paddingBottom,opacity:1,overflow:'hidden'};
 return el.animate(apre?[chiuso,aperto]:[aperto,chiuso],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)',fill:apre?'none':'forwards'})
};
// Un pezzo di pagina si rifà: chi usa la tastiera resta sul pulsante che ha premuto
const tieniFuoco=fn=>{const k=document.activeElement?.dataset?.do;fn();if(k&&!document.activeElement?.dataset?.do)document.querySelector('[data-do="'+CSS.escape(k)+'"]')?.focus({preventScroll:true})};
const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const screenIndex=key=>['home','plan','map','book','money','bag','docs','trips'].indexOf(key);
function slide(selector,x=0,y=0,duration=210){
 $(selector)?.animate?.([{opacity:.42,transform:'translate('+x+'px,'+y+'px)'},{opacity:1,transform:'none'}],{duration,easing:'cubic-bezier(.15,.72,.24,1)'})
}
function afterNavigation(origin){
 const prev=shownScreen;
 const period=nav!=='plan'?'':calendarMode==='week'?weekMonday(day):month;
 shownScreen={nav,day,period,mode:calendarMode,trip:T.id};
 if(nav==='plan'){
   rememberedDates.set(vistaMia(),day);monthMemory.set(monthKey(day),day);fitNames();
   if(document.fonts?.status==='loading')document.fonts.ready.then(()=>{if(nav==='plan')fitNames()})
 }
 if(!prev||reduced())return;
 if(nav!==prev.nav||prev.trip!==T.id){
   const tab=$('.tabs .navitem.active'),r=tab?.getBoundingClientRect?.();
   if(origin?.width&&r?.width){
     tab.style.setProperty('--offset',origin.left+origin.width/2-r.left-r.width/2+'px');
     tab.classList.add('sliding')
   }
   const dir=Math.sign(screenIndex(nav)-screenIndex(prev.nav));
   slide('main > .pagehead, .plantitle, .walletTitle',0,4,150);
   if(dir)slide('.sidebar .navitem.active',0,dir*7,180);
   return
 }
 if(nav!=='plan')return;
 const dir=prev.day<day?1:-1;
 if(prev.mode!==calendarMode)slide('.sheetDates',0,calendarMode==='month'?-8:8);
 else if(prev.period!==period)slide('.sheetDates',dir*22);
 if(prev.day!==day){
   slide('.dayAgenda',dir*12);
   $('.picked .dateno')?.animate?.([{transform:'scale(.83)'},{transform:'scale(1.05)'},{transform:'scale(1)'}],{duration:225,easing:'ease-out'})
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
 render();
 const y=$('.datehead').getBoundingClientRect().top;
 if(anchor!=null&&anchor<0)window.scrollBy({top:y-16,behavior:reduced()?'instant':'smooth'});
 else if(anchor!=null&&Math.abs(y-anchor)>1)window.scrollBy(0,y-anchor);
 else if(source==='date'&&y>window.innerHeight-180)window.scrollBy({top:y-window.innerHeight+232,behavior:reduced()?'instant':'smooth'});
 const focus=lastFocus?.startsWith('day:')?'.daytile.picked':['yesterday','tomorrow','period:1','period:-1'].includes(lastFocus)?'[data-do="'+lastFocus+'"]:enabled':null;
 if(focus)($(focus)||$('.daytile.picked'))?.focus({preventScroll:true})
}
document.addEventListener('touchstart',e=>{
 gesture=null;
 if(nav!=='plan'||modal.open||e.touches.length!==1)return;
 const target=e.target.closest('.sheetDates,.dayAgenda');
 if(!target)return;
 const {clientX:x,clientY:y}=e.touches[0];
 if(x<21||x>window.innerWidth-21)return;
 gesture={target,x,y,scrollY:window.scrollY}
},{passive:true});
document.addEventListener('touchcancel',()=>{gesture=null},{passive:true});
document.addEventListener('touchend',e=>{
 const g=gesture;gesture=null;
 if(!g?.target.isConnected||Math.abs(window.scrollY-g.scrollY)>4||modal.open||!e.changedTouches.length)return;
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
function segnaIndirizzo(){if(location.pathname!==indirizzo())history.pushState(null,'',indirizzo())}
function daIndirizzo(){
 const [,id,pagina]=location.pathname.match(/^\/trips\/(\d+)(?:\/.*?(\w+))?\/?$/)||[];   // anche /trips/7/altro/documenti: le notifiche già mandate
 return {id,pagina:id?Object.keys(PAGINE).find(k=>PAGINE[k]===pagina)||'home':'trips'}
}
history.scrollRestoration='manual';   // il punto della pagina lo rimette go()
window.addEventListener('popstate',()=>{
 if(modal.open){history.pushState(null,'',indirizzo());return chiudi()}
 const {id,pagina}=daIndirizzo();
 if(id&&id!==T.id)goTrip(id,pagina);else go(pagina)
});
// Di ogni pagina si ricorda il punto in cui eri, e della mappa anche che cosa guardavi
const ricordaPunto=()=>scorsi.set(vistaMia()+nav,{day,y:window.scrollY,a:$('.dayAgenda')?.scrollTop||0,mapMode,stopIndex});
function go(next,keep=false){
 if(!state.trips.length)next='trips';
 const stesso=shownScreen?.trip===T.id;if(stesso)ricordaPunto();
 close();const previous=nav,era=scorsi.get(vistaMia()+next);
 if(!keep&&next==='plan'&&previous!=='map'&&withinTrip(rememberedDates.get(vistaMia()))){
   day=rememberedDates.get(vistaMia());keep=true
 }
 if(!keep&&next==='map'&&previous==='plan'){
   mapMode='day';cityIdeas='';drawer=1;stopIndex=primoLuogo();found=null;chosenMapDate=true;keep=true
 }
 if(!keep&&next==='map'&&era&&['route','day','ideas'].includes(era.mapMode)){({mapMode,stopIndex}=era);day=era.day;month=day.slice(0,7);keep=true}
 if(next==='plan'&&previous!=='plan')calendarMode=vistaScelta();if(!keep&&next==='map'){mapMode=during()?'day':'route';cityIdeas='';drawer=1}
 if(!keep&&next==='plan'&&previous==='map'&&mapMode==='route'){day=T.stops[stopIndex]?.start||day;month=day.slice(0,7)}
 if(!keep&&next==='plan'&&previous==='map')keep=true;
 if(keep)day=boundDay(day);
 nav=next;
 // Ricerche e filtri restano come li hai lasciati finché resti nello stesso viaggio
 if(!stesso){bookFilter='all';query=freshQuery();cercaBiglietti=false;docKind='all';docFind='';docScope='all';expenseFilter='all';spCat='';spDay=''}
 if(!keep){day=during()||T.start;month=day.slice(0,7);stopIndex=next==='map'?primoLuogo():0}opened='';render();
 const qui=era&&(next!=='plan'||era.day===day);
 window.scrollTo(0,qui?era.y:0);if(qui&&$('.dayAgenda'))$('.dayAgenda').scrollTop=era.a
}
const pageHead=(title,desc,action='')=>`<header class="pagehead"><div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>${action}</header>`;
// Due o tre piani per lo stesso viaggio (lib/piani.ts): si passa dall'uno all'altro con un tocco
const barraPiani=()=>T.piani?`<div class="piani"><div role="group" aria-label="Quale piano vuoi vedere?">${Object.keys(T.piani).map(k=>click('piano:'+k,'<span>'+esc(T.piani[k])+'</span>',T.piano===k?'current':'','aria-pressed="'+(T.piano===k)+'"')).join('')}</div>${ib('piani','Pencil','Nomi dei piani e scelta finale','icon',17)}</div>`:'';
function pianiForm(nuovo=!T.piani){
 const p=T.piani,terzo=nuovo&&p,k=terzo?['c']:p?Object.keys(p):['a','b'];
 submitBox(terzo?'Un terzo piano':p?'I tuoi piani':'Aggiungi un piano B',`${terzo?`<p>Parte uguale a «${esc(p[T.piano])}»: poi togli, sposti e aggiungi quello che vuoi.</p>`:p?'':'<p>Il viaggio di adesso resta com’è. Il piano B parte uguale: poi togli, sposti e aggiungi quello che vuoi.</p>'}
 ${k.map(x=>input(p?{a:'Primo piano',b:'Secondo piano',c:'Terzo piano'}[x]:x==='a'?'Il viaggio di adesso':'Il piano B',x,p?.[x]||'Piano '+x.toUpperCase(),'text','maxlength="30"')).join('')}
 ${info('Tappe, attività e cose da prenotare cambiano solo nel piano che guardi. Prenotazioni già fatte, spese, valigia e documenti sono in comune.')}
 ${nuovo?'':`<div class="card">${p.c?'':row('nuovopiano',dot('Plus','lilac'),'Aggiungi un terzo piano','Parte uguale a «'+p[T.piano]+'»')}${row('tienipiano',dot('Check','green'),'Scelgo «'+p[T.piano]+'»',p.c?'Gli altri piani si eliminano':'L’altro piano si elimina')}</div>`}`,v=>{
  const nomi={...p,...Object.fromEntries(k.map(x=>[x,v[x].trim()]))};
  if(k.some(x=>!nomi[x]))return err('Dai un nome a ogni piano.');
  if(nuovo){K.creaPiani(T,nomi);annulli=[]}else T.piani=nomi;
  stopIndex=0;save(nuovo?'Ora sei in «'+T.piani[T.piano]+'»':'Nomi aggiornati')
 },nuovo?'Crea':'Salva')
}
function confermaPiano(){
 const n=T.nascoste,persi=[...n.stops.map(s=>s.city),...n.books.map(b=>b.name),...n.activities.map(a=>a.name)],fatte=n.books.filter(isBooked);
 confirmD('Scegli «'+T.piani[T.piano]+'»?',(persi.length?'Per tutto il gruppo si eliminano '+(persi.length===1?'una cosa che sta':persi.length+' cose che stanno')+' fuori da questo piano: '+persi.slice(0,6).join(', ')+(persi.length>6?' e altro':'')+'. Non si può annullare.':'I piani sono uguali: resta un viaggio solo.')+(fatte.length?' Attenzione: '+fatte.map(b=>b.name).join(', ')+' risulta già prenotato. Toglierlo da Kippu non disdice la prenotazione.':''),'pianoscelto','Scelgo questo')
}
const row=(act,icon,title,sub,extra='',cls='')=>click(act,`${icon}<span class="rowtext"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${extra}${ico('ChevronRight',18)}`,'row '+cls);
const empty=(icon,title,desc,cta='')=>`<div class="empty">${ico(icon,30)}<h3>${esc(title)}</h3><p>${esc(desc)}</p>${cta}</div>`;
const navbutton=(k,mobile=false)=>{const n=mobile&&k==='home'?'Home':NAV[k][1];return click('go:'+k,ico(NAV[k][0],21)+`<span>${n}</span>`,'navitem '+(nav===k?'active':''),'aria-label="'+n+'" title="'+n+'" '+(nav===k?'aria-current="page"':''))};
const temaVero=()=>state.theme==='auto'?(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches?'dark':'light'):state.theme;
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
 const oldtab=shownScreen&&shownScreen.nav!==nav?$('.tabs .navitem.active')?.getBoundingClientRect?.():null;
 const aFuoco=app.contains(document.activeElement)&&document.activeElement.dataset.do;   // la pagina si rifà, chi usa la tastiera resta dov'era
 if(nav==='plan')day=boundDay(day);
 cleanMap();document.documentElement.dataset.page=nav;
 document.documentElement.dataset.theme=temaVero();
 let main=({home:homePage,plan:planPage,book:bookPage,map:mapPage,money:moneyPage,bag:bagPage,docs:docsPage,quest:questPage,trips:tripsPage}[nav]||homePage)();
 const fuori=nav==='trips'||!state.trips.length;   // fuori da un viaggio: niente menu del viaggio
 app.innerHTML=`<aside class="sidebar">
 ${click('go:trips','<span class="logoart"></span>kippu','logo','aria-label="Kippu, tutti i viaggi"')}
 ${fuori?menuViaggi():`<nav aria-label="Viaggio"><div class="eyebrow">Il viaggio</div>${['home','plan','map','book'].map(k=>navbutton(k)).join('')}
 <div class="eyebrow tools">Strumenti</div>${['money','bag','docs','quest'].map(k=>navbutton(k)).join('')}</nav>`}
 <div class="sidefoot">${fuori?'':btn('planpdf','Scarica PDF','Download','navitem offline','title="Scarica PDF"')+btn('settings','Impostazioni','Settings','navitem','title="Impostazioni"')}
 ${click('settings:tu',faccia(io().nome,io().foto,38)+'<span><b>'+esc(io().nome)+'</b><small>'+esc(io().email)+'</small></span>'+ico('ChevronsUpDown',17),'profile')}</div>
 </aside>
 <div class="stage">
 <div class="topbar"><div class="crumb">${btn('go:trips','I miei viaggi','Luggage','bare')}${nav==='trips'?'':ico('ChevronRight',15)+click('trips',esc(T.name)+(T.name.includes(T.start.slice(0,4))?'':' '+T.start.slice(0,4))+(T.piani?' · '+esc(T.piani[T.piano]):'')+ico('ChevronDown',15),'bare titletrip')}</div>
 ${nav==='map'?mapActions():''}
 <div class="mobileBrand">${click('go:trips','<span class="logoart"></span>kippu','logo moblogo','aria-label="Kippu, tutti i viaggi"')}${fuori?'':click('trips','<span>'+(T.piani?esc(T.piani[T.piano]):'Viaggi')+'</span>'+ico('ChevronDown',15),'tripswitch','aria-label="'+(T.piani?'Piano aperto: '+esc(T.piani[T.piano])+'. ':'')+'I miei viaggi"')}</div>
 <div class="utility">${fuori?click('newtrip',ico('Plus',21)+'<span>Nuovo viaggio</span>','btn ink addtop','aria-label="Nuovo viaggio"')+click('settings:tu',faccia(io().nome,io().foto,34),'mobprof','aria-label="Il tuo profilo"'):`${inGiappone()?ib('emergenze','CircleAlert','Emergenze','icon soloLargo'):''}${ib('search','Search','Cerca nel viaggio')}${ib('tasks','Bell','Da sistemare','icon bell '+(tasks().length?'unread':''))}<span class="vsep"></span>${click('add',ico('Plus',21)+'<span>Aggiungi</span>','btn ink addtop','aria-label="Aggiungi"')}${click('more',faccia(io().nome,io().foto,32),'mobprof','aria-label="Profilo e strumenti"')}`}</div></div>
 <main>${main}</main>
 ${fuori?'':`<nav class="tabs" aria-label="Navigazione mobile">${['home','plan','map','book'].map(k=>navbutton(k,true)).join('')}${click('more',ico('LayoutGrid',21)+'<span>Altro</span>','navitem '+(['bag','docs','money','quest'].includes(nav)?'active':''),'aria-haspopup="dialog" aria-label="Altro'+(['bag','docs','money','quest'].includes(nav)?', sei in '+NAV[nav][1]:'')+'"')}</nav>`}</div>`;
 if(nav==='bag')void arricchisci();
 if(nav!=='quest')qsAperta='';else if(qsAperta!==T.id){qsAperta=T.id;void qsLeggi()}
 if(nav==='home'){guPunta();void cercaIdee()}
 if(nav==='plan'||nav==='home')void mettiFoto();   // dalla Home si preparano, così nel Programma ci sono già
 if(nav==='home'){
 const el=$('.deck');let t;
 if(el?.addEventListener){el.addEventListener('touchstart',e=>{t=e.touches[0]},{passive:true});el.addEventListener('touchend',e=>{if(!t)return;let dx=e.changedTouches[0].clientX-t.clientX;if(Math.abs(dx)>55&&Math.abs(e.changedTouches[0].clientY-t.clientY)<35&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-t.clientY)*2)$('[data-do="deck:'+-Math.sign(dx)+'"]')?.click();t=null},{passive:true})}}
 if(nav==='book'&&T.books.length){drawTickets(bookFilter!=='all');requestAnimationFrame(()=>requestAnimationFrame(()=>riempiGusci()))}
 afterNavigation(oldtab);
 if(nav==='plan'||nav==='map')requestAnimationFrame(initMap);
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
function skyline(label){
 let r=seed(label),rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
 let [sky,light,sun,mid,hill,land]=[['#5698bb','#fad79c','#ff522f','#c17f69','#346686','#143e58'],['#95caca','#ffdaab','#ff603b','#dfa36d','#247881','#153e48'],['#6577a3','#ffd598','#fff1be','#da8163','#954456','#412d4b'],['#e99969','#fee1a7','#ee5130','#ca7653','#964754','#492f4b']][r%4];
 let cx=630+rand()*120;
 let ridges=[mid,hill,land].map((c,j)=>{
 let path='M-10 420 V250 ';
 for(let i=0;i<20;i++)path+='L'+(i*52)+' '+Math.round(235+j*47-rand()*42-92*Math.cos(i/4+j*.7))+' ';
 return '<path fill="'+c+'" d="'+path+'V410Z"/>'
 }).join('');
 return `<svg aria-hidden="true" preserveAspectRatio="xMidYMid slice" viewBox="0 0 960 400"><defs><linearGradient id="sunset${seed(label)}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".62" stop-color="${light}"/></linearGradient></defs><rect width="960" height="400" fill="url(#sunset${seed(label)})"/><circle cx="${cx}" cy="147" r="79" fill="${sun}"/>${ridges}<g fill="none" stroke="#fff3d4" stroke-width="2.5" stroke-dasharray="6 6"><path d="M-20 142Q235 -18 473 95T1020 87"/></g><path fill="#fff9e9" d="M0 13 3 10 16 13 29 1Q33 -1 35 0L28 16 46 21Q56 25 46 27L27 25 30 43 26 42 17 24 6 22 1 25 3 18Z" transform="translate(472 77) rotate(13)"/></svg>`;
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
function hero(t=T,mini=false){
 const count=diff(oggiLi(t),t.start),n=diff(t.start,t.end)+1;
 const when=count>0?(count===1?'Domani si parte':'Tra '+count+' giorni'):count===0?'Si parte oggi':count+n>0?'Giorno '+(1-count)+' di '+n:'Concluso';
 let stamp=t.name==='Giappone'?'日本':clean(t.name).replace(/[^a-z0-9]/g,'').slice(0,3).toUpperCase()||'KP';
 return `<section class="poster ${mini?'mini':''}">${artwork(t)}
 <div class="pTop"><span class="bagtag">${ico('PlaneTakeoff',16)} ${when}</span>${mini?'':ib('custom','ImagePlus','Modifica viaggio o copertina','icon editArt',20)}</div>
 <div class="pBottom"><div><h1 class="${t.name.length>12?'shrink':''}">${esc(t.name)} <span class="seal" aria-hidden="true">${esc(stamp)}</span></h1>
 <div class="dates">${range(t.start,t.end,true)} <span>·</span> ${n} ${n===1?'giorno':'giorni'}</div></div>
 ${mini?'':click('invite',facepile()+'<span class="join">'+ico('Plus',17)+'</span>','companions','aria-label="Compagni di viaggio e inviti"')}</div></section>`
}
function posterize(image,print){
 const c=document.createElement('canvas'),r=Math.min(1,1440/image.naturalWidth,1080/image.naturalHeight);
 c.width=Math.max(1,Math.round(image.naturalWidth*r));c.height=Math.max(1,Math.round(image.naturalHeight*r));
 const ctx=c.getContext('2d');ctx.drawImage(image,0,0,c.width,c.height);
 if(print){
 const p=ctx.getImageData(0,0,c.width,c.height),v=p.data;
 for(let i=0;i<v.length;i+=4){
 const l=v[i]*.29+v[i+1]*.6+v[i+2]*.11,noise=(Math.random()-.5)*16;
 for(let k=0;k<3;k++){
 const a=(v[i+k]-l)*1.3+(l-128)*1.08+128;
 v[i+k]=Math.round(a/25)*21+noise+[27,21,17][k]+(k===2?(120-l)*.18:0)
 }}ctx.putImageData(p,0,0)}
 let u=c.toDataURL('image/webp',.78);if(!u.startsWith('data:image/webp'))u=c.toDataURL('image/jpeg',.77);return u
}
// Chi è entrato senza un invito lo sa prima di compilare
const SUINVITO='Per creare un viaggio devi prima entrare in quello di qualcuno: chiedi il suo link d’invito e aprilo qui, con questo account. Poi potrai crearne quanti ne vuoi.';
const suInvito=()=>show('Kippu è su invito',`<p>${SUINVITO}</p><div class="actions">${btn('close','Ho capito','','btn ink')}</div>`);
function apriNuovo(t){close();T=t;state.selected=T.id;spReset();mapMode='route';stopIndex=0;go('home');toast('Viaggio creato')}
function tripForm(create=false,scheda='viaggio',nome='',bozza){
 const era={...T,...bozza};
 let design=create?'auto':era.design||'auto',picture=create?'':T.picture,image,loading=false;
 if(create&&!K.ammesso())return suInvito();
 if(create&&K.creazione())return creazioneUI(nome);
 const {form:f,timbra,values}=modulo(create?'Nuovo viaggio':'Impostazioni',`${create?'':schedeImpostazioni(scheda)}<div class="scheda" data-scheda="viaggio"><article class="coupon locandina"><div id="previewArt"><span id="quadro"></span>${campo('Nome del viaggio','name',create?nome:era.name,'text','data-citta maxlength="40" placeholder="Dove si va?"',true)}</div>
 <div class="mezzi">${sotto('Partenza',campo('Partenza','start',create?oggiQui():era.start,'date','',true))}${sotto('Ritorno',campo('Ritorno','end',create?plus(oggiQui(),3):era.end,'date','',true))}</div><small id="durata"></small></article><b class="sp-tit">Copertina</b><div class="coverchoices"></div>
 <input id="artfile" type="file" accept="image/*" hidden><label id="printlab" hidden><input type="checkbox" id="print" checked> Effetto poster</label><small id="artnote"></small>${create?'</div>':`${T.piani?'<b class="sp-tit">Quale piano vuoi vedere?</b>'+barraPiani():''}<b class="sp-tit">Chi viene con te</b>
 ${compagni(row('condividi',dot('UserPlus','green'),'Aggiungi persone','Manda il link: chi lo apre entra nel viaggio'))}
 <div class="card">${T.piani?'':row('piani',dot('Route','lilac'),'Aggiungi un piano B','Un secondo piano, per confrontare e poi scegliere')}${row('planpdf',dot('Download','blue'),'Scarica PDF','Il programma da stampare o mandare')}${row('pronto',dot('CircleCheck','sand'),'Prepara per l’uso offline','Quello che si apre anche senza rete')}${row('calendario',dot('CalendarPlus','green'),'Aggiungi al calendario','Voli, hotel e attività nel calendario del telefono')}${(T.creatore?row('eliminaviaggio',dot('Trash2','red'),'Elimina viaggio','Sparisce per tutti'):row('lasciaviaggio',dot('DoorOpen','red'),'Esci dal viaggio','Gli altri continuano senza di te'))}</div></div>
 <div class="scheda" data-scheda="tu">${profiloImpostazioni()}</div>`}`,async v=>{
 if(loading)return err('Attendi il caricamento della foto.');
 if(!v.name.trim())return err('Scegli un nome.','name');
 if(v.end<v.start)return err('Il ritorno viene prima della partenza.','end');
 if(diff(v.start,v.end)>365)return err('Un viaggio può durare al massimo 366 giorni.','end');
 if(create){
  let nuovo;
  try{nuovo=await K.crea({name:v.name.trim(),start:v.start,end:v.end,design,picture:design==='own'?picture:''},era)}
  catch(x){if(x.creato)f.querySelector('.redbtn').textContent='Riprova ad aprire';throw x}
  timbra('Si parte!');
  return apriNuovo(nuovo)
 }
 const fuori=[...T.stops,...T.activities,...(T.nascoste?[...T.nascoste.stops,...T.nascoste.activities]:[]),...T.books.concat(T.nascoste?.books||[]).map(b=>b.type==='hotel'?b:{nome:bookLabel(b),date:b.type==='flight'?plus(b.date,1):b.date,end:b.end>b.date?plus(b.end,-1):b.end})].filter(x=>(x.start||x.date)<v.start||(x.end||x.date)>v.end);
 if(fuori.length)return err('Restano fuori dalle nuove date: '+fuori.slice(0,4).map(x=>x.city||x.nome||x.name).join(', ')+(fuori.length>4?' e altri '+(fuori.length-4):'')+'. Prima spostali o toglili.','end');
 Object.assign(T,{...v,name:v.name.trim(),design,picture:picture||''});nav='home';day=T.start;save('Viaggio aggiornato');scrollTo(0,0)
 },create?'Crea viaggio':'Salva');
 const gallery=$('.coverchoices'),cambiato=()=>{f.classList.add('cambiato');segnaToccato()};
 if(!create){
  f.classList.add('impostazioni');f.dataset.scheda=scheda;f.addEventListener('input',cambiato);
  f.querySelector('.schede').onclick=e=>{const b=e.target.closest('[data-k]');if(!b||f.dataset.scheda===b.dataset.k)return;const alta=modal.offsetHeight;f.dataset.scheda=b.dataset.k;for(const x of b.parentElement.children){x.classList.toggle('current',x===b);x.setAttribute('aria-pressed',x===b)}modal.scrollTop=0;
   // Le due schede sono alte diverse: la finestra si allunga invece di saltare
   if(!reduced())modal.animate([{height:alta+'px'},{height:modal.offsetHeight+'px'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'})}
 }
 function draw(){
 const name=f.elements.name.value||'Il tuo viaggio',test={id:T.id,name,design,picture};
 $('#quadro').innerHTML=artwork(test);
 gallery.innerHTML=Object.entries({...designs,...(picture?{own:'Foto'}:{})}).map(([k,v])=>`<button type="button" class="designpick" data-design="${k}" aria-pressed="${k===design}">${k==='auto'?'<span class="painting autoicon">'+ico('Sparkles',21)+'</span>':artwork({...test,design:k})}<span>${v}</span></button>`).join('')+'<button type="button" class="designpick tuafoto" data-foto>'+ico('ImagePlus',21)+'<span>La tua foto</span></button>';
 $('#printlab').hidden=!(image&&design==='own')
 }
 const giorni=()=>{const {start,end}=values(),n=start&&end?diff(start,end)+1:0;$('#durata').textContent=n<1?'Il ritorno viene prima della partenza':n+(n===1?' giorno':' giorni')};
 f.addEventListener('input',giorni);giorni();f.elements.name.oninput=draw;gallery.onclick=e=>{if(e.target.closest('[data-foto]'))return $('#artfile').click();let b=e.target.closest('[data-design]');if(!b)return;design=b.dataset.design;cambiato();draw()};
 $('#print').onchange=()=>{picture=posterize(image,$('#print').checked);draw()};
 $('#artfile').onchange=async e=>{
 let file=e.target.files[0];if(!file)return;
 const u=URL.createObjectURL(file);loading=true;
 try{const img=new Image();img.src=u;await img.decode();if(!f.isConnected)return;picture=posterize(img,$('#print').checked);image=img;design='own';cambiato();draw();$('#artnote').textContent='Foto elaborata sul dispositivo. Puoi passare dalla foto originale all’effetto poster prima di salvare.'}
 catch{err('Foto non leggibile. Prova con un JPG o PNG.')}finally{loading=false;URL.revokeObjectURL(u)}
 };draw()
}


const sectionHead=(name,action='',count='')=>`<div class="shead"><h2>${esc(name)}${count!==''?' <span class="count">'+count+'</span>':''}</h2>${action}</div>`;
const miniTitle=(b)=>b.type==='hotel'?b.name:b.a&&b.b?b.a+' – '+b.b:b.name;

let deckIndex=0,deckKey='';
const booklet={flight:'Voli',train:'Treni',hotel:'Hotel',bus:'Bus',car:'Auto',other:'Altro'};
const isTransport=b=>['flight','train','bus','car'].includes(b.type);
const bookLabel=b=>b.type==='hotel'?b.name:miniTitle(b);
const dateTicket=d=>cap(fmt(d,{weekday:'short',day:'numeric',month:'short'}));
const stayLength=b=>diff(b.date,b.end)+(diff(b.date,b.end)===1?' notte':' notti');
const airlineArt=`<svg class="flightglyph" viewBox="0 0 98 50" fill="none" aria-hidden="true"><path d="M4 28H94" stroke="currentColor" stroke-dasharray="3 4"/><circle cx="4" cy="28" r="3" fill="currentColor"/><circle cx="94" cy="28" r="3" fill="currentColor"/><path d="M70 27c0-2-4-3-7-3l-12-1L40 7h-5l6 17-11 1-4-5h-3l2 8-2 7h3l4-5 11 1-6 16h5l11-16 12-1c3 0 7-1 7-3" fill="currentColor"/></svg>`;
const railArt=`<svg class="bullet" viewBox="0 0 168 39" fill="none" aria-hidden="true"><path d="M0 5H96c22 0 34 8 45 14l21 8c5 3 3 6-3 6H0Z" fill="currentColor"/><path d="M0 26H156M0 30H163M0 38H168" stroke="var(--rk)" stroke-width="2"/><path d="M112 10q8 1 25 10h-23l-11-10Z" fill="var(--rk)"/><path d="M0 15H95" stroke="var(--rk)" stroke-width="6" stroke-dasharray="9 5"/><path d="M59 6v20M65 6v20" stroke="var(--rk)" stroke-width="2"/></svg>`;
function innArt(b){
 const n=seed(b.name),m=n%3;
 const boxes=(x,y,n,r)=>{
   const paths=['',''];
   for(let i=0;i<n*r;i++)paths[Number((i+b.name.length)%5<2)]+='M'+(x+(i%n)*12)+' '+(y+Math.floor(i/n)*16)+'h6v9h-6Z';
   return paths.map((d,i)=>d?'<path d="'+d+'" fill="'+(i?'#ffcd79':'#665697')+'"/>':'').join('')
 };
 return `<svg class="innArt" viewBox="0 0 170 112" aria-hidden="true"><circle cx="113" cy="38" r="29" fill="#ffb28e"/><path d="M12 108V74h14V50h20V21h26v87Z" fill="#c6bee4"/><path d="M133 108V48h16V35h21v73Z" fill="#b9afd9"/><rect x="37" y="58" width="115" height="53" fill="#7b67a7"/><path d="M57 110V31h16V15h43v16h16v79Z" fill="#fdf5e9"/><path d="M111 15h5v16h16v79h-21z" fill="#d0bada"/>
 ${m===1?'<path d="M69 15L94 1l26 14" fill="#69558b"/>':'<path d="M72 15h45M56 31h77" stroke="#483469" stroke-width="4"/>'}
 ${boxes(64,39,5,3)}${boxes(41,63,1,2)}${boxes(138,63,1,2)}
 <path d="M80 111V93a12 12 0 1 1 24 0v18" fill="#352750"/><path d="M74 90h36l-6-10H80Z" fill="#e45937"/><path d="M85 81l-3 9m11-9v9m8-9 3 9" stroke="#ffead5" stroke-width="4"/>
 <path d="M0 112q2-24 18-21 7-20 21-4 23-5 24 25M123 112q2-29 20-21 13-27 27-9v30" fill="#3c635f"/>
 <path d="M94 41V22m-8 0v10m16-10v10M86 27h16" stroke="#462f6d" stroke-width="0" /><text x="94" y="28" fill="#3a2f5c" font-family="monospace" font-size="10" text-anchor="middle" font-weight="bold">HOTEL</text></svg>`
}

function ticketGraphic(b,departure=false){
 const route=(v,city,t)=>`<span class="airfield"><b class="${v?.length>5?'widecode':''}">${esc(v)}</b><span>${esc(city)}</span><strong>${esc(t)}</strong></span>`;
 const delta=diff(b.date,b.end);
 const details=`<span class="kmicro">${dateTicket(b.date)}${delta?' · '+short(b.end):''}</span>`;
 const name=esc(b.name),city=esc(b.b);
 if(b.type==='flight')return `<span class="flytop"><span>${ico('Plane',18)} ${name} <em>${esc(b.number)}</em></span><i>${dateTicket(b.date)}</i></span>
 <span class="flyroute">${route(b.from||b.a,b.from?b.a:'Partenza',b.dep)}
 <span class="flycenter">${esc(duration(b))}${airlineArt}<small>${b.via?'Via '+esc(b.via):'Diretto'}</small></span>
 ${route(b.to||b.b,b.to?b.b:'Arrivo',b.arr+(delta?' +'+delta:''))}</span>`;
 if(b.type==='train')return `<span class="traintop"><span><span class="kmicro">${dateTicket(b.date)}</span><b>${name}</b></span>${railArt}</span>
 <span class="stations"><span><strong>${esc(b.dep)}</strong><i></i><b>${esc(b.a)}</b></span><span><strong>${esc(b.arr)}</strong><i></i><b>${city}${delta?' · '+short(b.end):''}</b></span></span>
 <span class="railnote">${duration(b)||b.seat?ico('TrainFront',15)+' '+esc([duration(b).trim(),b.seat].filter(Boolean).join(' · ')):''}</span>`;
 if(b.type==='hotel')return `<span class="innhead"><span class="innwords"><span class="kmicro">${ico('BedDouble',17)} ${city}</span><b>${name}</b><small>${stayLength(b)}${b.area?' · '+esc(b.area):''}</small></span>${innArt(b)}</span>
 <span class="stayperiod">${[['Check-in',b.date,b.dep],['Check-out',b.end,b.arr]].map(([k,d,t],i)=>'<span class="'+(departure&&i?'roomOut':'')+'"><small>'+ico(i?'DoorOpen':'KeyRound',15)+k+'</small><b>'+short(d)+'</b> <em>'+esc(t)+'</em></span>').join('')}</span>`;


 if(b.type==='bus'||b.type==='car')return `<span class="roadtop"><b>${ico(types[b.type][0],20)}${name}</b>${details}</span>
 <span class="roadbody"><span>${esc(b.a)}<strong>${esc(b.dep)}</strong></span><span class="roadline">${ico(types[b.type][0],21)}</span><span>${city}<strong>${esc(b.arr)}</strong></span></span>`;
 return `<span class="entryticket"><span class="entrydate">${b.date.slice(-2)}<i>${fmt(b.date,{month:'short'})}</i></span><span>${ico('Ticket',20)}<b>${name}</b>${[city,esc(b.dep)].filter(Boolean).join(' · ')}</span></span>`
}
function bookingToggle(b){
 return click('bookstate:'+b.id,`<span class="minicheck"><svg viewBox="0 0 18 18" aria-hidden="true"><path pathLength="1" d="M3 9.5 7 13 15 5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="confirmword">${isBooked(b)?'Prenotato':'Da prenotare'}</span>`,'bookstate '+(isBooked(b)?'ready':'pending'),`role="switch" aria-checked="${isBooked(b)}" aria-label="Prenotato · ${esc(bookLabel(b))}"`)
}
function ticket(b,detail=false,home=false,departure=false){
 if(!b)return `<div class="card">${empty('Ticket','Nessun biglietto in arrivo','Aggiungi un biglietto o conferma quelli in sospeso.',btn(T.books.length?'go:book':'newbook',T.books.length?'Vedi biglietti':'Aggiungi biglietto','Ticket','btn ink'))}</div>`;
 const body=ticketGraphic(b,departure);
 const data=`<span class="codearea">${b.code?click('copy:'+b.id,'<span>'+esc(b.code)+'</span>'+ico('Copy',15),'copyref','aria-label="Copia codice '+esc(b.code)+'"'):'<small>Codice assente</small>'}</span>`;
 return `<article class="coupon coupon-${b.type} ${!isBooked(b)?'unbooked':''} ${home?'homecoupon':''}" data-coupon="${b.id}">
 ${detail?'<div class="ticketmain">'+body+'</div>':click('ticket:'+b.id,body,'ticketmain','aria-label="Apri '+esc((clean(bookLabel(b)).startsWith(clean(types[b.type][1]))?'':types[b.type][1]+' ')+bookLabel(b)+', '+short(b.date)+(b.dep&&b.type!=='hotel'?' alle '+b.dep:''))+'"')}
 <div class="tearstrip">${home?data+btn('ticket:'+b.id,'Apri biglietto','Ticket','btn redbtn'):`${data}<span class="pendinglabel">Da prenotare</span>${bookingToggle(b)}`}</div>
 </article>`
}
function passStub(p){
 if(!p)return `<div class="blankstub">${ico('Tickets',34)}<b>Nessun biglietto in arrivo</b>${btn(T.books.length?'go:book':'newbook',T.books.length?'Tutti i biglietti':'Nuovo biglietto','Plus','btn subtle')}</div>`;
 const b=p.b,leg=isTransport(b),title=leg?esc(b.a)+' – '+esc(b.b):esc(b.name),label=b.type==='hotel'?p.out?'Check-out':'Check-in':types[b.type][1];
 const pair=(place,city)=>'<span><strong>'+esc(place)+'</strong><small>'+esc(city)+'</small></span>';
 const summary=b.type==='flight'?'<span class="flystub">'+pair(b.from||b.a,b.a)+airlineArt+pair(b.to||b.b,b.b)+'</span>':'<span class="otherstub">'+ico(types[b.type][0],29)+'<b>'+title+'</b></span>';
 const meta=leg?[b.name,b.number].filter(Boolean).join(' '):[b.b,b.type==='hotel'?stayLength(b):''].filter(Boolean).join(' · ');
 return `${click('ticket:'+b.id,`<span class="stubmeta"><b>${p.inCorso?'Arrivo':label}</b> ${[dateTicket(p.out||p.inCorso?b.end:b.date),esc(p.out||p.inCorso?b.arr:b.dep)].filter(Boolean).join(' · ')}</span>${summary}<span class="stubcompany">${esc(meta)}</span>`,'stubmain','aria-label="Apri '+label+' '+title+'"')}
 <div class="stubtools">${b.code?click('copy:'+b.id,ico('Copy',15)+esc(b.code),'stubcopy','aria-label="Copia codice '+esc(b.code)+'"'):'<span></span>'}${b.files?.length?btn(b.files.length>1?'titoli:'+b.id:'getfile:'+b.id+':'+b.files[0].id,'Apri biglietto','Ticket','btn ink'):btn('ticket:'+b.id,'Apri biglietto','Ticket','btn ink')}</div>`
}
// Più file nello stesso biglietto: si sceglie quale mostrare
const titoli=b=>{
 show('Quale titolo?',`<p>${esc(bookLabel(b))} · ${short(b.date)}</p><div class="card">${b.files.map(f=>row('getfile:'+b.id+':'+f.id,dot('FileText','blue'),f.name,docExt(f))).join('')}</div>`);
 // Quale si apre anche senza rete si vede prima di toccarlo
 modal.querySelectorAll('.rowtext').forEach(async(t,i)=>{
  const scrivi=s=>`<small class="copiaStato" data-stato="${s}">${statoFile(s)}</small>`;
  t.insertAdjacentHTML('beforeend',scrivi('controllo'));
  const {stato}=await K.copia(b.files[i]);t.lastChild.outerHTML=scrivi(stato==='manca'&&K.offline?.()?'rete':stato)
 })
};
// I biglietti già presi che servono da adesso in poi, in ordine
function mazzo(){
 const now=Date.now();
 return sortedBooks().filter(isBooked).flatMap(b=>{
  const m=instant(b.date,b.dep,b.zone),fine=instant(b.end,b.arr,b.toZone);
  // Un treno partito resta qui fino all'arrivo: codice e posto servono a bordo
  return [{b,m,inCorso:isTransport(b)&&m<=now&&fine>now},...(b.type==='hotel'?[{b,m:fine,out:true}]:[])]
 }).filter(x=>x.m>now||x.inCorso).sort((a,b)=>a.m-b.m)
}
function homeStack(){
 const tutti=mazzo(),su=during()&&primaCosa()?.b?.id,gia=tutti.findIndex(x=>x.b.id===su),q=tutti.filter((x,i)=>i!==gia);   // quello è già in «Oggi», qui sopra
 if(gia>=0&&!q.length)return '';
 if(deckKey!==T.id||deckIndex>=q.length){deckKey=T.id;deckIndex=0}
 const p=q[deckIndex];
 return `<section class="nextdeck deck" data-size="${q.length}"><header><b>${!p?'Biglietti':p.inCorso?'In corso':deckIndex===0?'In arrivo':'Il tuo viaggio'}</b>${q.length>1?`<div class="decknav">${ib('deck:-1','ChevronLeft','Biglietto precedente','icon',16)}<span>${deckIndex+1} / ${q.length}</span>${ib('deck:1','ChevronRight','Biglietto successivo','icon',16)}</div>`:''}</header>${passStub(p)}</section>`
}

const freshQuery=()=>({q:'',on:'',city:'',state:'all'});
let query=freshQuery();
const matchesFields=b=>(!query.on||(b.date<=query.on&&b.end>=query.on))&&
 (!query.city||[b.a,b.b].some(c=>clean(c)===clean(query.city)))&&
 (query.state==='all'||isBooked(b)===(query.state==='ready'));
const bookText=b=>clean([b.name,b.number,b.a,b.b,b.from,b.to,b.code,b.area,b.seat,b.via,b.note,b.date,b.end,short(b.date),long(b.date),long(b.end),b.dep,b.arr,types[b.type][1],booklet[b.type],...(b.files||[]).map(f=>f.name)].join(' '));
const ticketHits=b=>matchesFields(b)&&(!query.q||textMatch(bookText(b),query.q));
let cercaBiglietti=false;   // la casella e i filtri stanno chiusi finché non servono
const refinements=()=>!!(query.on||query.city||query.state!=='all');
function bookFilters(){
 const cityList=[...new Set(T.books.flatMap(b=>[b.a,b.b]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'it'));
 const cityOpts={'':'Tutte le città',...Object.fromEntries(cityList.map(t=>[t,t]))};
 submitBox('Filtra biglietti',select('Città di partenza, arrivo o soggiorno','city',cityOpts,query.city)+select('Giorno del viaggio','on',{'':'Tutti i giorni',...Object.fromEntries(days().map(d=>[d,long(d)]))},query.on)+select('Stato','state',{all:'Tutti',ready:'Prenotati',pending:'Da prenotare'},query.state),data=>{
 Object.assign(query,data);close();drawTickets()
 },'Applica',btn('bookreset','Azzera','','textbtn'));$('#edit').dataset.libero='1'
}
function conditionChips(){
 const conditions=[query.city,query.on?short(query.on):'',query.state==='all'?'':query.state==='ready'?'Prenotati':'Da prenotare'].filter(Boolean).map(esc);
 const extra=conditions.length?'<div class="filterchips">'+click('refine',conditions.join(' · ')+ico('Pencil',15),'textbtn')+btn('bookreset','Azzera','X','textbtn')+'</div>':'';
 return extra
}
const noTickets=()=>empty('Search','Nessun biglietto trovato','Controlla i filtri o cerca un’altra città.',btn('bookreset','Mostra tutti','RotateCcw','btn ink'));
// Entrando nei Biglietti si scrivono subito quelli che si vedono; gli altri arrivano nei fotogrammi dopo, ognuno nel suo posto già alto giusto
const SUBITO=8;
const guscio=b=>`<article class="coupon coupon-${b.type}" data-coupon="${b.id}"></article>`;
function riempiGusci(tutti=false){
 const gusci=[...document.querySelectorAll('#bookresults .coupon:empty')];
 for(const n of tutti?gusci:gusci.slice(0,20)){
  const b=get('books',n.dataset.coupon);if(!b)continue;
  const t=document.createElement('template');t.innerHTML=ticket(b);
  const vero=t.content.firstElementChild;n.className=vero.className;n.replaceChildren(...vero.childNodes)
 }
 if(!tutti&&gusci.length>20)requestAnimationFrame(()=>riempiGusci())
}
function bookingResults(mount=false){
 const entrando=mount&&shownScreen?.nav!=='book';let scritti=0;
 const usato=during()?b=>instant(b.end,b.arr,b.toZone)<Date.now():()=>false,tutti=sortedBooks(),all=[...tutti.filter(b=>!usato(b)),...tutti.filter(usato)],filtered=mount?all:all.filter(ticketHits);   // in viaggio, prima quelli che servono ancora
 const groups=Object.keys(booklet).map(k=>[k,filtered.filter(b=>b.type===k)]).filter(([k])=>T.books.some(b=>b.type===k));
 if(!groups.some(([k])=>k===bookFilter))bookFilter='all';
 const match=mount?all:filtered.filter(b=>bookFilter==='all'||b.type===bookFilter);
 const chips=[['all','Tutti',filtered.length],...groups.map(([k,a])=>[k,booklet[k],a.length])];
 const rail=chips.map(([k,n,c])=>click('bookfilter:'+k,n+' <span>'+c+'</span>','typeTab '+(k===bookFilter?'current':''),'aria-pressed="'+(k===bookFilter)+'"')).join('');
 const extra=conditionChips();
 const header=`<div class="typeStrip">${rail}</div><div class="walletConditions">${extra}</div><p role="status" class="trovati">${trovati(match.length)}</p>`;
 const gaps=tasks().filter(q=>q.kind==='stay');
 const showGaps=mount||(!query.q&&!refinements()&&['all','hotel'].includes(bookFilter));
 if(!match.length)return header+noTickets();
 return header+`<div class="walletBody">${groups.filter(([k,a])=>a.length&&(mount||k===bookFilter||bookFilter==='all')).map(([k,a])=>`<section class="passGroup" data-kind="${k}"><header class="passGroupHead">${ico(types[k][0],21)}<h2>${booklet[k]}</h2><i></i>${ib('addkind:'+k,'Plus','Aggiungi '+types[k][1].toLowerCase(),'icon outline',18)}</header><div class="couponGrid">${a.map(b=>entrando&&scritti++>=SUBITO?guscio(b):ticket(b)).join('')}</div>
 ${k==='hotel'&&showGaps?hotelGaps(gaps):''}</section>`).join('')}${showGaps&&!T.books.some(b=>b.type==='hotel')?hotelGaps(gaps):''}</div>`
}
// Il conto serve solo mentre si cerca: negli altri casi sta già nei tipi
const trovati=n=>query.q||refinements()?n+(n===1?' risultato':' risultati'):'';
const cercaAperta=()=>cercaBiglietti||!!query.q||refinements();
function bookPage(){
 const n=T.books.length;
 return `<header class="walletTitle"><div><h1>Biglietti</h1><p id="reservedCount">${T.books.filter(isBooked).length} su ${n} prenotati</p></div><div>${n?click('cercabiglietti',ico('SlidersHorizontal',19),'icon outline cercaBtn','aria-label="Cerca e filtra i biglietti" title="Cerca e filtra" aria-controls="cercaBiglietti" aria-expanded="'+cercaAperta()+'"'):''}${btn('newbook','Nuovo','Plus','btn ink')}</div></header>
 ${n?`<div class="findrail" id="cercaBiglietti" ${cercaAperta()?'':'hidden'}><div class="findfield">${ico('Search',19)}<input type="search" autocomplete="off" aria-label="Cerca biglietti" id="bookfind" placeholder="Città, codice, data…" value="${esc(query.q)}"></div>${btn('refine','Filtri','SlidersHorizontal','btn '+(refinements()?'ink':'tune'))}</div><div id="bookresults">${bookingResults(true)}${noTickets()}</div>`:empty('Tickets','Qui troverai i tuoi biglietti','Inserisci i dettagli del primo viaggio.',btn('newbook','Crea biglietto','Plus','btn ink'))}
 ${altrove()}<div class="walletEnd">${btn('import','Compila da una mail o un biglietto','Mail','textbtn')}</div>`
}
// Già comprato, ma in un piano che adesso non guardi: per non prenderlo due volte
const altrove=()=>{
 const l=(T.nascoste?.books||[]).filter(isBooked);
 return l.length?info('Già prenotato in un altro piano: '+l.map(b=>bookLabel(b)+' ('+short(b.date)+', '+[...b.piano].map(p=>'«'+T.piani[p]+'»').join(' e ')+')').join(', ')+'.','Ticket'):''
};
// Un acquisto vero vale di solito per tutti i piani: la scelta si vede prima di salvare
const nomiPiani=x=>x.piano?[...x.piano].map(p=>'«'+T.piani[p]+'»').join(' e '):'tutti i piani';
function perTutti(b){
 b.comune=true;
 // Negli altri piani può esserci la stessa cosa ancora da prenotare: resta quella vera
 T.nascoste.books=T.nascoste.books.filter(x=>isBooked(x)||x.type!==b.type||x.date!==b.date||clean(bookLabel(x))!==clean(bookLabel(b)))
}
function pianiConferma(b){
 show('Vale per tutti i piani?',`<p><b>${esc(bookLabel(b))}</b> per ora sta solo in ${esc(nomiPiani(b))}. Se l’hai comprato, conviene vederlo in tutti: così nessuno lo compra di nuovo.</p><div class="actions">${btn('confermato:solo:'+b.id,'Solo in '+nomiPiani(b),'','btn subtle')}${btn('confermato:tutti:'+b.id,'In tutti i piani','','btn redbtn')}</div>`)
}
// Each open wallet owns a stable set of nodes. Searching changes visibility only.
const wallets=new WeakMap();
function indexWallet(slot){
 const byId=new Map(T.books.map(b=>[String(b.id),b]));
 const rows=[...slot.querySelectorAll('.coupon')].map(node=>({node,b:byId.get(node.dataset.coupon),key:null}));
 const view={rows,tabs:[...slot.querySelectorAll('.typeTab')],
   sections:[...slot.querySelectorAll('.passGroup')],gaps:[...slot.querySelectorAll('.gaproom')],
   status:slot.querySelector('[role=status]'),conditions:slot.querySelector('.walletConditions'),
   empty:slot.querySelector('.empty'),body:slot.querySelector('.walletBody')};
 wallets.set(slot,view);return view
}
function drawTickets(reveal=false){
 const slot=$('#bookresults');if(!slot?.querySelectorAll)return;
 let v=wallets.get(slot);
 if(!v)v=indexWallet(slot);
 else riempiGusci(true);
 const terms=clean(query.q).split(/\s+/).filter(Boolean);
 const counts={all:0};
 for(const item of v.rows){
   const b=item.b;
   if(!b)continue;
   const hit=matchesFields(b)&&(!terms.length||terms.every(t=>(item.key??=bookText(b)).includes(t)));
   if(hit){counts.all++;counts[b.type]=(counts[b.type]||0)+1}
   const hide=!hit||(bookFilter!=='all'&&bookFilter!==b.type);
   if(item.node.hidden!==hide)item.node.hidden=hide
 }
 const n=counts[bookFilter]||0;
 for(const tab of v.tabs){
   const key=tab.dataset.do.split(':')[1],active=key===bookFilter;
   const count=tab.querySelector('span'),txt=String(counts[key]||0);
   if(count.textContent!==txt)count.textContent=txt;
   if(tab.classList.contains('current')!==active){
     tab.classList.toggle('current',active);tab.setAttribute('aria-pressed',String(active))
   }
 }
 for(const section of v.sections){
   const k=section.dataset.kind;
   const hide=!counts[k]||(bookFilter!=='all'&&bookFilter!==k);
   if(section.hidden!==hide)section.hidden=hide
 }
 const showGaps=n>0&&!query.q&&!refinements()&&['all','hotel'].includes(bookFilter);
 for(const gap of v.gaps)if(gap.hidden===showGaps)gap.hidden=!showGaps;
 const summary=trovati(n);
 if(v.status.textContent!==summary)v.status.textContent=summary;
 if(v.body.hidden!==(n===0))v.body.hidden=n===0;
 if(v.empty.hidden!==(n!==0))v.empty.hidden=n!==0;
 const chips=conditionChips();
 if(v.chips!==chips){v.conditions.innerHTML=chips;v.chips=chips}
 const f=$('[data-do="refine"]');if(f){f.classList.toggle('ink',refinements());f.classList.toggle('tune',!refinements())}
 if(reveal)requestAnimationFrame(()=>{
   const tab=slot.querySelector('.typeTab.current');
   if(!tab?.isConnected)return;
   const rail=tab.parentElement;
   if(tab.offsetLeft<rail.scrollLeft+8||tab.offsetLeft+tab.offsetWidth>rail.scrollLeft+rail.clientWidth-8)
     rail.scrollLeft=Math.max(0,tab.offsetLeft-30)
 })
}
function syncBooking(b){
 const view=wallets.get($('#bookresults'));
 const entry=view?.rows.find(x=>x.b===b);
 if(!entry)return;
 const node=entry.node;
 node.classList.toggle('unbooked',!isBooked(b));
 node.querySelector('.bookstate').outerHTML=bookingToggle(b);
 if(query.state!=='all')drawTickets()
}
document.addEventListener('input',e=>{
 if(e.target.id==='bookfind'){query.q=e.target.value;drawTickets()}
 if(e.target.id==='docfind'){docFind=e.target.value;drawDocs()}
 if(e.target.id==='docscope'){docScope=e.target.value;$('#docgruppo').innerHTML=bottoneGruppo();drawDocs()}
})


function hotelGaps(gaps){
 return gaps.map(q=>click('fix:'+q.k+':hotel',ico('BedDouble')+'<span><b>'+esc(q.name)+' da aggiungere</b><small>'+esc(q.desc)+'</small></span>'+ico('Plus'),'gaproom')).join('')
}
function flipBook(id,el){
 const b=get('books',id),newValue=!isBooked(b),box=el.closest('.coupon');
 if(!b)return;
 // Un acquisto nuovo sta in un piano solo: vale per tutti?
 if(newValue&&T.piani&&b.piano)return pianiConferma(b);
 b.booked=newValue;save('',true,false);
 el.setAttribute('aria-checked',String(newValue));
 el.classList.remove('spring','pending','ready');void el.offsetWidth;
 el.classList.add(newValue?'ready':'pending','spring');
 box.classList.toggle('unbooked',!newValue);
 const count=$('#reservedCount');if(count)count.textContent=T.books.filter(isBooked).length+' su '+T.books.length+' prenotati';
 if(nav==='book'&&!modal.contains(el)&&query.state!=='all'){drawTickets();toast('Ora «'+bookLabel(b)+'» è tra '+(newValue?'i prenotati':'quelli da prenotare')+': con questo filtro non si vede')}
 if(modal.open&&modal.contains(el)){if(nav==='book')syncBooking(b);else render()}
}
const safeLink=url=>/^https?:\/\/[^\s]+$/i.test(url||'');
function details(b){
 const isHotel=b.type==='hotel';
 const times=[[(isHotel?'Check-in':'Partenza'),b.date,b.dep,b.zone],[(isHotel?'Check-out':'Arrivo'),b.end,b.arr,b.toZone]];
 const files=(b.files||[]).map(f=>rigaCopia({f,apri:'getfile:'+b.id+':'+f.id,extra:ib('detach:'+b.id+':'+f.id,'X','Togli '+f.name+' dal biglietto','icon',16)})).join('');
 show(types[b.type][1]+' · '+bookLabel(b),ticket(b,true)+
 `<div class="tripinfo">${times.map(([l,d,t,z])=>`<div><small>${l}${b.senzaFuso?'':' · ora di '+esc(nomeZona(z))}</small><b>${short(d)} · ${esc(t)}</b></div>`).join('')}</div>
 ${b.note?'<p class="righe">'+esc(b.note)+'</p>':''}${safeLink(b.url)?'<a href="'+esc(b.url)+'" target="_blank" rel="noopener noreferrer">'+ico('ExternalLink',16)+'Apri la prenotazione</a>':''}
 ${!isTransport(b)?b.locale?btn('taxi:'+b.id,'Mostra al tassista','Car','btn ink full'):isHotel&&inJP(b.b,b.xy)?btn('editbook:'+b.id+':locale','Aggiungi l’indirizzo in giapponese','Languages','btn subtle full'):'':''}
 ${files?'<div class="copie">'+files+'</div>':''}<div class="vie">${portami(b)}</div><div class="filetools">${btn('allega:'+b.id,'Allega biglietto','Plus','btn subtle')}${btn('downloadticket:'+b.id,'Esporta','Download','btn subtle')}${btn('calendario:'+b.id,'Calendario','CalendarPlus','btn subtle')}</div>
 <small>Gli allegati li vedono tutti quelli del viaggio. Questa scheda non sostituisce il biglietto vero.</small>
 <div class="actions fisse">${del('books',b.id)}${btn('editbook:'+b.id,'Modifica','Pencil','btn ink')}</div>`);
 segnaOffline()
}
// Da mettere davanti agli occhi di chi guida: grande, nella lingua del posto
function taxi(b){
 const jp=inJP(b.b,b.xy),lingua=jp?'lang="ja"':'translate="no"';
 show('Per il taxi',`<div class="taxi">${jp?'<p lang="ja">ここまでお願いします</p>':''}<b ${lingua}>${esc(b.locale)}</b><small>${esc(b.name)}${jp?' · sopra c’è scritto «Mi porti qui, per favore»':''}</small></div>
 <div class="actions">${portami(b)}${btn('copialocale:'+b.id,'Copia','Copy','btn subtle')}${btn('ticket:'+b.id,'Torna al biglietto','ArrowLeft','btn subtle')}</div>`)
}
// I numeri che servono quando qualcosa va storto. Sono scritti qui, non scaricati: si leggono anche senza rete.
// Fonti: japan.travel/en/plan/hotline e viaggiaresicuri.it, scheda Giappone (controllati il 23/12/2026).
// Il link usa +81: funziona sia con la SIM italiana sia con una giapponese
function emergenze(){
 const oggi=during(),casa=oggi&&hotelAt(oggi),n=(numero,titolo,testo)=>`<a class="row numero" href="tel:${numero.replace(/\D/g,'').replace(/^0/,'+81')}"><strong>${numero}</strong><span class="rowtext"><b>${titolo}</b><small>${testo}</small></span></a>`;
 show('Emergenze in Giappone',`<div class="card">${n('119','Ambulanza e incendi','Gratis, sempre attivo')}${n('110','Polizia','Gratis, sempre attivo')}${n('050-3816-2787','Assistenza turisti','24 ore su 24, in inglese')}${n('03-3453-5291','Ambasciata d’Italia','A Tokyo, in orario d’ufficio')}${n('090-3908-1006','Ambasciata, emergenze','Quando gli uffici sono chiusi')}</div>
 ${casa?`<h3>Dove dormi stanotte</h3><p><b>${esc(casa.name)}</b>${casa.locale?'<br><span lang="ja">'+esc(casa.locale)+'</span>':''}</p>`:''}
 <h3>Da dire o mostrare</h3><p><b lang="ja">助けてください</b><br>Tasukete kudasai · Aiutatemi</p><p><b lang="ja">救急車を呼んでください</b><br>Kyūkyūsha o yonde kudasai · Chiamate un’ambulanza</p>
 <div class="actions"><a class="btn subtle" target="_blank" rel="noopener noreferrer" href="https://www.jma.go.jp/bosai/map.html#lang=en">Meteo e allerte</a><a class="btn subtle" target="_blank" rel="noopener noreferrer" href="https://ambtokyo.esteri.it/">Ambasciata d’Italia</a></div>`)
}
// Dove si va. «preciso» vuol dire che il posto si riconosce: coordinate, una stazione, un aeroporto, un hotel, un indirizzo.
// Una città da sola non basta per un percorso: quella si cerca
const soloCitta=v=>!v||T.stops.some(s=>clean(s.city)===clean(v))||Object.keys(CENTERS).some(c=>clean(c)===clean(v))||!!coords[v];
function capolinea(b,parte){
 const posto=(parte?b.a:b.b)||'',sigla=parte?b.from:b.to;
 if(b.type==='flight')return {dove:'Aeroporto '+(sigla||posto),preciso:!!sigla||!soloCitta(posto)};
 const nome=b.type==='train'&&!/staz|station|駅/i.test(posto)?'Stazione '+posto:posto;
 return {dove:nome,preciso:!soloCitta(posto)}
}
function destinazione(x){
 if(validXY(x.xy))return {dove:x.xy.join(','),nome:x.name,preciso:true};
 if(x.type==='hotel')return {dove:[x.name,x.area,x.b].filter(Boolean).join(' '),preciso:!!x.name};
 if(x.type==='other')return {dove:x.locale||[x.name,x.b].filter(Boolean).join(' '),preciso:!!x.locale};
 const posto=x.place||'';
 return {dove:/\d/.test(posto)&&!soloCitta(posto)?posto:[x.name,posto].filter(Boolean).join(' '),nome:x.name,preciso:/\d/.test(posto)&&!soloCitta(posto)}
}
// Per un viaggio: prima si va alla partenza, e l'arrivo si può guardare; dopo la partenza conta solo l'arrivo
function portami(x,ora=Date.now()){
 if(!isTransport(x))return indicazioni(destinazione(x));
 const parte=instant(x.date,x.dep,x.zone||K.tempo.fusoAlle(T,x.date,x.dep,aiutiTempo(T)))>ora;
 return parte?indicazioni(capolinea(x,true),'Vai alla partenza')+indicazioni(capolinea(x,false),'Vedi arrivo','secondo'):indicazioni(capolinea(x,false),'Vai all’arrivo')
}
// Allegare parte dai Documenti: un file già caricato si collega, senza caricarlo due volte
function scegliAllegato(b){
 const adatto=b.type==='hotel'?'stay':isTransport(b)?'ride':'misc',tutti=records();
 const docs=tutti.filter(d=>!d.ref).sort((x,y)=>(y.cat===adatto)-(x.cat===adatto));
 show('Allega al biglietto',`<p>${docs.length?'Scegli tra i tuoi Documenti: il file resta uno solo.':'Nei Documenti non c’è niente da collegare.'}</p>
 ${docs.length?'<div class="card">'+docs.map(d=>docItem({...d,action:'collega:'+b.id+':'+d.id})).join('')+'</div>':''}
 ${tutti.length>docs.length?'<small>I file già dentro un biglietto non compaiono qui.</small>':''}
 <div class="filetools"><label class="btn ${docs.length?'subtle':'ink'}">${ico('Upload',17)} Carica un file nuovo<input id="ticketfile" type="file" accept="application/pdf,image/*" hidden></label></div>
 <small id="filehint">PDF o foto fino a 4 MB. Quello che alleghi lo vedono tutti quelli del viaggio.</small>
 <div class="actions">${btn('ticket:'+b.id,'Torna al biglietto','ArrowLeft','btn subtle')}</div>`);
 const upload=$('#ticketfile');
 upload.onchange=async()=>{
 const f=upload.files[0],hint=$('#filehint');if(!f)return;
 upload.disabled=true;hint.textContent='Carico il file…';
 try{await K.allega(T,b,f);if(upload.isConnected)details(get('books',b.id)||b)}
 catch(x){hint.textContent=x.message}finally{upload.disabled=false}
 }
}
function collega(b,d){
 T.docs=T.docs.filter(x=>x.id!==d.id);(b.files??=[]).push({...d,priv:false});
 save('Allegato al biglietto',true);details(b)
}
// Fuori dal biglietto il file torna nei Documenti: non si perde mai
const scollega=files=>T.docs.push(...files.map(f=>({...f,priv:false})));


const taskRow=q=>row('task:'+q.k,dot(q.i,q.tone,22),q.name,q.desc,T.assign[q.k]!==undefined?avatar(T.assign[q.k],28):'','task');
function starter(){
 return hero()+leggeUI(true)+ideeSezione()+`<section class="startTrip">${sectionHead('Oppure aggiungi a mano',ib('custom','Pencil','Modifica viaggio','icon outline',17))}
 <div class="card starterlist">
 ${row('newstop',dot('MapPinned','red',23),'Aggiungi la prima tappa','Scegli una città e le date del soggiorno.')}
 ${row('newbook',dot('Ticket','blue',23),'Aggiungi un biglietto','Volo, treno, hotel o altro.')}
 ${row('newact',dot('CalendarPlus','sand',23),'Pianifica un’attività','Inserisci un luogo o un orario.')}
 ${row('invite',dot('Users','green',23),'Chi viene con te?',presenti().length===1?'Invita i tuoi compagni.':presenti().length+' partecipanti')}
 </div></section><section class="routeblock">${sectionHead('Strumenti')}<div class="quick">${[row('go:money',dot('Wallet','green'),'Spese del gruppo',money(totalPaid())+' già pagati'),row('go:bag',dot('Backpack','sand'),'Prepara la valigia',packCount()+' di '+T.pack.length+' oggetti pronti'),row('go:docs',dot('LockKeyhole','blue'),'Documenti',T.docs.filter(x=>x.priv).length+' privati')].join('')}</div></section>`
}
// ---- Adesso e dopo. Una cronologia sola: le righe di Programma, ognuna col suo istante nel fuso del posto dove sei a quell'ora.
// Una visita senza ora di fine conta per un'ora, come nel calendario che esporti
const ORA=3600000;
function eventiDi(d){
 const fuso=(g,o)=>K.tempo.fusoAlle(T,g,o,aiutiTempo(T));
 return giornata(d).filter(r=>r.time&&!r.insieme).flatMap(r=>{
  const b=r.booking?get('books',r.id):r.libro,e={id:r.ref+(siEsce(r)?':esce':''),r,b,d,nome:r.name,luogo:r.place};
  if(r.booking&&isTransport(b)&&!(b.type==='car'&&b.end!==b.date)){
   if(d!==b.date)return [];   // l'arrivo del giorno dopo è la fine dello stesso viaggio
   const inizio=instant(b.date,b.dep,b.senzaFuso?fuso(b.date,b.dep):b.zone),fine=instant(b.end,b.arr,b.senzaFuso?fuso(b.end,b.arr):b.toZone);
   return [{...e,inizio,fine:fine>inizio?fine:inizio+ORA,mezzo:true}]
  }
  const zona=b&&r.booking&&!b.senzaFuso?r.time===b.arr&&d===b.end?b.toZone:b.zone:fuso(d,r.time),inizio=instant(d,r.time,zona);
  if(b?.type==='hotel'&&r.booking)return [siEsce(r)?{...e,inizio,fine:inizio,limite:true}:{...e,inizio,fine:instant(plus(d,1),'00:00',zona),finestra:true}];
  const fine=r.until?instant(d,r.until,zona):0;
  return [{...e,inizio,fine:fine>inizio?fine:inizio+ORA,stimata:!(fine>inizio)}]
 })
}
function adessoDopo(){
 const ora=Date.now(),oggi=during()||T.start,l=[];
 for(let d=plus(oggi,-2);d<=T.end;d=plus(d,1)){if(d>=plus(T.start,-1))l.push(...eventiDi(d));if(d>oggi&&l.some(e=>e.inizio>ora))break}
 const {inCorso,dopo}=K.tempo.adesso(l,ora);
 // Un viaggio ancora da comprare non è "in corso"
 return {inCorso:inCorso.filter(e=>!e.b||isBooked(e.b)),dopo}
}
const nomeZona=z=>{const n=z.split('/').pop().replaceAll('_',' ');return IN_ITALIANO[n]||n};
function fraQuanto(e,oggi){
 const m=Math.ceil((e.inizio-Date.now())/60000);
 return e.d===oggi?m<=90?'Tra '+(m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' e '+m%60+' min':'')):'Alle '+e.r.time:(e.d===plus(oggi,1)?'Domani':cap(fmt(e.d,{weekday:'long',day:'numeric',month:'short'})))+' alle '+e.r.time
}
const saltaA=e=>e.r.booking?e.r.ref:'mostra:'+e.r.id+':'+e.d;
// In viaggio: che cosa fai adesso, che cosa viene dopo, e come ci arrivi
const primaCosa=({inCorso,dopo}=adessoDopo())=>inCorso.find(x=>!x.finestra)||dopo[0]||inCorso[0];
function oggiUI(){
 const oggi=during();if(!oggi)return '';
 const dove=doveSei(),{inCorso,dopo}=adessoDopo(),e=primaCosa({inCorso,dopo}),adesso=inCorso.includes(e),altri=[...inCorso,...dopo].filter(x=>x!==e&&x.d<=oggi).slice(0,3);
 const vaghe=giornata(oggi).filter(r=>!r.time&&!r.insieme),b=e?.b,mezzo=e?.mezzo;
 const orario=x=>x.mezzo?x.b.dep+' – '+x.b.arr+(x.b.end!==x.b.date?' di '+fmt(x.b.end,{weekday:'long'}):''):x.finestra?'dalle '+x.r.time:x.limite?'entro le '+x.r.time:x.r.time+(x.r.until?' – '+x.r.until:'');
 const fusi=mezzo&&!b.senzaFuso&&b.zone!==b.toZone?'<small>Parte con l’ora di '+esc(nomeZona(b.zone))+', arriva con l’ora di '+esc(nomeZona(b.toZone))+'</small>':'';
 const titolo=b?.files?.[0]?btn(b.files.length>1?'titoli:'+b.id:'getfile:'+b.id+':'+b.files[0].id,'Apri biglietto','Ticket','btn ink'):'';
 const scheda=!e?`<p>${T.daysOff.includes(oggi)?'Giornata libera: niente in programma.':'Non c’è altro in programma.'}</p>`:
  `${click(saltaA(e),`<small>${mezzo&&adesso?'In viaggio':adesso?'Adesso':fraQuanto(e,oggi)}${b&&!isBooked(b)?' · da prenotare':''}</small><b>${esc(mezzo?types[b.type][1]+' '+miniTitle(b):e.nome)}</b><span>${esc([orario(e),mezzo?[b.name,b.number,b.seat,b.code].filter(Boolean).join(' · '):e.luogo].filter(Boolean).join(' · '))}</span>`,'og-cosa','aria-label="'+esc((adesso?'Adesso: ':'Prossimo impegno: ')+e.nome+', '+orario(e))+'"')}${fusi}<div class="og-fai">${titolo}${portami(b||e.r)}</div>`;
 return `<section class="today card" aria-label="Oggi"><header>${click('day:'+oggi,`<b>${long(oggi)}</b><span>${esc(dove.inViaggio?dove.inViaggio.a+' → '+dove.inViaggio.b:dayPlace(oggi))}</span>`,'og-giorno','aria-label="Apri il programma di '+esc(long(oggi))+'"')}${click('fuso',`<b>${K.tempo.oraIn(Date.now(),dove.zona)}</b><span>ora di ${esc(nomeZona(dove.zona))}</span>`,'og-ora','aria-label="Ora di '+esc(nomeZona(dove.zona))+', cambia fuso"')}</header>
 ${scheda}${altri.length||vaghe.length?`<div class="og-poi">${altri.map(x=>click(saltaA(x),`<b>${esc(x.limite?'entro '+x.r.time:x.r.time)}</b><span>${esc(x.mezzo?miniTitle(x.b):x.nome)}</span>`)).join('')}${vaghe.length?click('day:'+oggi,`<b>—</b><span>${esc(vaghe.map(v=>v.name).slice(0,3).join(', '))}</span>`):''}</div>`:''}
 ${e?.d>oggi?btn('day:'+e.d,'Il programma di '+(e.d===plus(oggi,1)?'domani':long(e.d).toLowerCase()),'CalendarDays','textbtn'):btn('day:'+oggi,'Tutta la giornata','CalendarDays','textbtn')}</section>`
}
// L'ora che Kippu usa, da dove viene, e come correggerla
const PERCHEFUSO={scelta:'L’hai scelto tu, solo su questo dispositivo. Vale finché non arrivi in un altro posto.',biglietto:'Lo dicono i tuoi biglietti prenotati.',tappa:'Lo dicono le date delle tappe.',partenza:'Non sei ancora partito: vale il posto da cui parti.',telefono:'Non so dove sei: uso l’ora di questo dispositivo.'};
function fusoUI(){
 const d=doveSei(),zone=[...new Set([d.zona,...T.stops.map(s=>fusoDi(s.city)),...T.books.flatMap(b=>[b.zone,b.toZone]),fusoTelefono].filter(Boolean))];
 submitBox('Che ora è dove sei?',`<p>${K.tempo.oraIn(Date.now(),d.zona)}, ora di <b>${esc(nomeZona(d.zona))}</b>. ${PERCHEFUSO[d.certezza]}</p>${select('Fuso da usare','zona',{'':'Automatico, dal viaggio',...options([...zone,...zones.filter(z=>!zone.includes(z))])},d.certezza==='scelta'?d.zona:'')}${info('Cambia solo che cosa consideri «adesso» e «oggi»: gli orari del programma restano quelli scritti.')}`,v=>{
  if(v.zona)K.ricorda('kippu-fuso-'+T.id,JSON.stringify({zona:v.zona,quando:Date.now()}));else localStorage.removeItem('kippu-fuso-'+T.id);
  close();day=during()||day;render()
 },'Usa questo')
}
// Allo scoccare del minuto si riscrive solo la cima della Home, e solo se è cambiata
let orologio;
function segnaOra(){clearTimeout(orologio);orologio=setTimeout(()=>{rinfrescaOggi();segnaOra()},60000-Date.now()%60000+40)}
function rinfrescaOggi(){
 if(document.hidden||nav!=='home'||modal.open||!T.id)return;
 const box=$('.today'),html=oggiUI();
 if(!!box!==!!html)return render();
 if(!box)return;
 const t=document.createElement('template');t.innerHTML=html;
 if(t.content.firstElementChild.outerHTML===box.outerHTML)return;
 const fuoco=box.contains(document.activeElement)&&document.activeElement.dataset.do;
 box.replaceWith(t.content.firstElementChild);
 const m=$('.nextdeck');if(m)m.outerHTML=homeStack();
 if(fuoco)$('.today [data-do="'+CSS.escape(fuoco)+'"]')?.focus({preventScroll:true})
}
document.addEventListener('visibilitychange',rinfrescaOggi);
// Tornati a casa: quello che resta da chiudere
const dopoViaggio=()=>{
 const g=pagamenti(),b=daRiportare();
 return `<section class="deck finito"><header><b>Viaggio concluso</b></header><p>${range(T.start,T.end,true)} · ${T.stops.length===1?'una tappa':T.stops.length+' tappe'}</p><div class="card">${row('go:money',dot('HandCoins','green'),g.length?'Spese da chiudere':'Spese',g.length?g.length===1?'Manca un rimborso':'Mancano '+g.length+' rimborsi':'Siete in pari')}${b?row('go:bag',dot('Luggage','sand'),'Valigia di ritorno',b+(b===1?' cosa':' cose')+' da riportare'):''}${row('planpdf',dot('Download','blue'),'Scarica PDF','Il programma da conservare')}${row('pronto',dot('CircleCheck','sand'),'Copie su questo dispositivo','Tieni o togli quelle scaricate')}</div></section>`
};
function homePage(){
 if(!T.stops.length&&!T.books.length&&!T.activities.length)return starter();
 const ts=tasks(),now=during();
 const idee=ideeServono(),scelta=idee&&guTappaOra();   // a viaggio finito le idee non servono: la foto apre la guida
 const cityDeck=`<section class="cityShelf">${sectionHead(idee?'Le tue città':'Guide delle città',`<div class="inline">${btn('go:map','Mappa','Map','textbtn')}${T.stops.length>2?ib('prev','ChevronLeft','Tappe precedenti','icon outline',17)+ib('next','ChevronRight','Tappe successive','icon outline',17):''}</div>`)}
 <div class="cityrail">${T.stops.map((s,i)=>click(idee?'ideatappa:'+s.id:'city:'+i,`<span class="viewpic">${stopPic(s)}<span class="cityStay">${nights(s)}</span></span><span class="postName"><b>${esc(s.city)}</b><small>${range(s.start,s.end)}</small></span>${s.visited?travelStamp(s):''}`,'postcity '+(s===scelta?'mostrata':''),'style="--city:'+stopInk(s)+'" '+(idee?'data-citta="'+s.id+'" aria-pressed="'+(s===scelta)+'" aria-label="Idee per ':'aria-label="Guida di ')+esc(s.city)+' · '+range(s.start,s.end)+'"')).join('')}${click('newstop',ico('Plus',24)+'Aggiungi tappa','postcity addstop')}</div>${scelta?`<div id="cittaIdee" class="cittaIdee card">${guCittaUI()}</div>`:''}</section>`;
 const actions=[['docs','Files','Documenti'],['money','Wallet','Spese'],['bag','Backpack','Valigia'],['planpdf','Download','PDF']];
 return `${oggiUI()}<div class="dispatch ${now?'ora':''}">${now?homeStack()+hero():hero()+(oggiLi()>T.end?dopoViaggio():homeStack())}</div>
 ${leggeUI()}${T.stops.length?cityDeck:'<div class="firststop">'+row('newstop',dot('MapPinPlus','red'),'Da dove cominci?','Aggiungi la prima tappa del viaggio.')+'</div>'}${ideeSezione()}${altreSezione()}
 <div class="footgrid"><div class="travelstuff">${passportButton()}<div class="accesspad">${actions.map(([k,ic,t])=>click(k==='planpdf'?k:'go:'+k,ico(ic,22)+t)).join('')}</div></div>
 <section class="homeTasks">${sectionHead('Da sistemare',btn('tasks','Vedi tutto','','textbtn'),ts.length)}<div class="card taskcard">${ts.length?ts.slice(0,3).map(taskRow).join(''):empty('CircleCheckBig','Tutto pronto','Hai completato gli impegni del viaggio.',btn('tasks','Rivedi attività','','btn subtle'))}</div></section></div>`
}

const tripsPage=()=>viaggiUI();

function loadMode(){return 'month'}
let calendarMode=loadMode(),opened='',month='';
Object.assign(acts,{shop:['ShoppingBag','Shopping','lilac'],ride:['TrainFront','Trasporto','blue']});
const coords={
 'Milano':[45.465,9.19],'Milano Malpensa':[45.63,8.723],'MXP':[45.63,8.723],'KIX':[34.436,135.244],'HND':[35.55,139.78],
 'Osaka':[34.6937,135.5023],'Kyoto':[35.0116,135.7681],'Nagoya':[35.1815,136.9066],'Kawaguchiko':[35.501,138.768],'Hakone':[35.232,139.106],'Yokohama':[35.444,139.638],'Tokyo':[35.6812,139.7671],
 'Kobe':[34.69,135.2],'Nara':[34.68,135.8],'Hiroshima':[34.39,132.45],'Kamakura':[35.315,139.55],'Shizuoka':[34.976,138.38],'Nikko':[36.75,139.6],'Nagano':[36.65,138.18],'Sapporo':[43.06,141.35],'Kanazawa':[36.56,136.65],'Niigata':[37.92,139.04],'Takayama':[36.14,137.25],'Gifu':[35.42,136.76],'Wakayama':[34.23,135.17],'Hamamatsu':[34.71,137.73],'Tsu':[34.72,136.5],'Matsumoto':[36.24,137.97],'Monte Fuji':[35.36,138.73],'Odawara':[35.25,139.16],
 'Lugano':[46.004,8.951],'Tradate':[45.712,8.905],'Zurigo':[47.376,8.54],'Lucerna':[47.05,8.31],'Ginevra':[46.2,6.14],'Berna':[46.95,7.44],'Zermatt':[46.02,7.75],'Interlaken':[46.69,7.86],'Varese':[45.82,8.83],'Como':[45.81,9.085],
 'Torino':[45.07,7.69],'Firenze':[43.77,11.25],'Bologna':[44.49,11.34],'Pisa':[43.72,10.4],'Verona':[45.44,10.99],'Venezia':[45.44,12.33],'Genova':[44.41,8.94],'Roma':[41.9,12.49],'Napoli':[40.85,14.27],'Amalfi':[40.63,14.60],'Sorrento':[40.63,14.38],'Positano':[40.63,14.49],'Salerno':[40.68,14.76],'Palermo':[38.115,13.36],'Catania':[37.50,15.09],'Taormina':[37.85,15.29],'Siracusa':[37.08,15.29],'Bari':[41.12,16.87],'Cagliari':[39.22,9.12],
 'Londra':[51.508,-.128],'Parigi':[48.857,2.351],'Barcellona':[41.38,2.17],'Valencia':[39.47,-.38],'Siviglia':[37.39,-5.99],'Berlino':[52.52,13.405],'Monaco di Baviera':[48.14,11.58],'Praga':[50.08,14.42],'Lisbona':[38.72,-9.14],'Porto':[41.15,-8.61],'Dublino':[53.35,-6.26],'Copenaghen':[55.68,12.57],'Stoccolma':[59.33,18.07],'Atene':[37.98,23.73],'Santorini':[36.4,25.44],'Bruxelles':[50.85,4.35],'Nizza':[43.7,7.27],'Marsiglia':[43.3,5.37],'Marrakech':[31.63,-8.0],
 'New York':[40.713,-74.006],'Brooklyn':[40.68,-73.94],'San Francisco':[37.77,-122.42],'Los Angeles':[34.05,-118.24],'Miami':[25.762,-80.19],'Boston':[42.36,-71.06],'Las Vegas':[36.17,-115.14],'Orlando':[28.54,-81.38],'Lima':[-12.05,-77.04],'Città del Messico':[19.43,-99.13],'Rio de Janeiro':[-22.91,-43.17],'Pechino':[39.9,116.41],'Chengdu':[30.66,104.07],'Xi’an':[34.34,108.94],'Chongqing':[29.56,106.55],'Guilin':[25.27,110.29],'Hangzhou':[30.27,120.15],'Hong Kong':[22.3,114.17],'Bali':[-8.41,115.18],'Ubud':[-8.505,115.26],'Phuket':[7.88,98.39],'Chiang Mai':[18.79,98.99],
 'Torre Eiffel':[48.8584,2.2945],'Louvre':[48.86,2.3376],'Colosseo':[41.8902,12.4922],'Duomo di Milano':[45.4641,9.1919],'Sagrada Familia':[41.4036,2.1744],'Central Park':[40.782,-73.965],'Times Square':[40.758,-73.985],
};
const stopsData=[
 ['Arrivo a Malpensa',45.63,8.723,0],['Dōtonbori al tramonto',34.6686,135.5013,14],['Castello di Osaka',34.6873,135.5262],['Mercato di Nishiki',35.005,135.7648,15],['Fushimi Inari',34.9671,135.7727,3],['Bambù di Arashiyama',35.017,135.672,1],['Kiyomizu-dera',34.9949,135.785,3],['Oasis 21',35.171,136.908],['Castello di Nagoya',35.185,136.899],['Passeggiata sul lago',35.51,138.77],['Lago Kawaguchi',35.51,138.77],['Oishi Park',35.524,138.746,9],['Santuario di Hakone',35.204,139.025,9],['Minato Mirai',35.4574,139.631],['Shibuya Crossing',35.6595,139.7005,12],['Tempio Sensō-ji',35.7148,139.7967,13],['Tokyo Tower',35.6586,139.7454],['Cena a Shinjuku',35.693,139.70,14],['Partenza per Haneda',35.55,139.78,0],
 ['Takoyaki a Namba',34.666,135.501,4],['Umeda Sky Building',34.7053,135.49],['Kinkaku-ji',35.0394,135.7292,7],['Pranzo al mercato',35.005,135.7648,2],['Cerimonia del tè',35.0036,135.778,8],['Gion al tramonto',35.003,135.775],['Tenryū-ji',35.016,135.674,9],['Sushi a Pontocho',35.007,135.771,15],['Mercato di Tsukiji',35.665,139.77,15],['Parco di Ueno',35.715,139.774,9],['Akihabara',35.698,139.774,14],['Onsen a Hakone',35.232,139.106,10],['Sentiero del Monte Tenjō',35.503,138.779,9],['Quartiere di Sakae',35.17,136.908,14],['Chinatown di Yokohama',35.443,139.645,2]
];
const spots={...CENTERS,...coords,...Object.fromEntries(stopsData.map(([n,x,y])=>[n,[x,y]]))};
const localPlaces=new Map(Object.keys(spots).map(n=>[clean(n),spots[n]]));
const geo=v=>localPlaces.get(clean(v))||(/^[A-Z]{3}$/.test(v)&&aeroporto(v)?.slice(2))||null;
const miniPic=(i,icon='MapPin',tone='red')=>i==null?dot(icon,tone,23):`<span class="placepic" style="--x:${i%4*100/3}%;--y:${Math.floor(i/4)*100/3}%"></span>`;
const picIndex=a=>types[a.type]?null:stopsData.find(p=>p[0]===a.name)?.[3];
const stopsAt=d=>T.stops.filter(s=>s.start<=d&&d<=s.end);
const hotelAt=d=>{const l=T.books.filter(b=>b.type==='hotel'&&b.date<=d&&d<b.end);return l.find(isBooked)||l[0]};
const hasEvent=d=>T.activities.some(a=>a.date===d)||T.books.some(b=>[b.date,b.end].includes(d));
function scheduleFor(d){
 let rows=T.activities.filter(a=>a.date===d).map(a=>({...a,ref:'activity:'+a.id,icon:acts[a.kind][0],tone:acts[a.kind][2],tag:a.kind==='food'&&a.time?(a.time<'11'?'Colazione':a.time<'17'?'Pranzo':'Cena'):acts[a.kind][1]}));
 for(const b of T.books){
 if(d!==b.date&&d!==b.end)continue;
 const obj={...b,ref:'ticket:'+b.id,icon:types[b.type][0],tone:types[b.type][2],tag:types[b.type][1],booking:true},hotel=b.type==='hotel';
 if(d===b.date)rows.push({...obj,time:b.dep,name:hotel?'Check-in · '+b.name:miniTitle(b),place:hotel?b.b:b.name+' '+(b.number||''),point:hotel?b.b:b.from||b.a,until:d===b.end?b.arr:null});
 if(d===b.end&&b.end!==b.date)rows.push({...obj,time:b.arr,name:hotel?'Check-out · '+b.name:isTransport(b)?'Arrivo · '+b.b:'Fine · '+b.name,place:hotel?b.b:b.name,point:b.to||b.b})
 }return rows.sort((a,b)=>(a.time||'').localeCompare(b.time||''))
}

const inks=['#e0522e','#1160a4','#078368','#79459b','#bd6621','#a33267','#234541','#5460c3'];
const stopInk=s=>inks[T.stops.indexOf(s)%inks.length]||'#655c52';
const monthLabel=d=>cap(fmt(d,{month:'long',year:'numeric'}));
const isBooked=b=>b?.booked!==false;
// Calendario di viaggio. Il cambio di tappa appartiene alla città di arrivo.
const withinTrip=d=>!!d&&d>=T.start&&d<=T.end;
const boundDay=d=>!d||d<T.start?T.start:d>T.end?T.end:d;
const monthKeys=()=>[...new Set(days().map(d=>d.slice(0,7)))];
const weekMonday=d=>plus(d,-((dt(d).getUTCDay()+6)%7));
const tripNames=d=>stopsAt(d).map(s=>s.city);
function dayPlace(d){
 const st=tripNames(d);
 const flight=T.books.find(b=>b.type==='flight'&&b.date===d);
 if(flight?.a&&flight.b)return flight.a+' → '+flight.b;
 return st.join(' → ')||hotelAt(d)?.b||T.books.find(b=>b.end===d&&b.b)?.b||T.name
}
function bandCode(name){
 const words=name.toUpperCase().match(/[\p{Letter}\p{Number}]+/gu)||[];
 if(words.length>1)return words.slice(0,3).map(w=>[...w][0]).join('');
 return [...(words[0]||name)].slice(0,3).join('')
}
function railRun(daysOfRow,legs){
 const groups=[];
 for(let i=0;i<7;i++){
  const d=daysOfRow[i];if(!d)continue;
  const s=legs.filter(t=>d>=t.start&&d<=t.end).at(-1);
  const flight=T.books.find(b=>b.date===d&&b.type==='flight');
  const stay=!s&&!flight?hotelAt(d):null;
  const label=s?.city||stay?.b||'';
  const event=!s&&!flight&&!stay?T.books.find(b=>b.date===d||b.end===d):null;
  const icon=flight?'Plane':stay?'BedDouble':event?types[event.type][0]:hasEvent(d)?'CalendarCheck':T.daysOff.includes(d)?'Coffee':'';
  if(!s&&!icon)continue;
  const prev=groups.at(-1);
  if((s||stay)&&prev&&prev.s===s&&prev.stay===stay&&prev.b===i-1){prev.b=i;continue}
  groups.push({a:i,b:i,label,s,stay,icon})
 }
 return groups
}
function weekTracks(first,monthStart,monthEnd,legs){
 const row=Array.from({length:7},(_,i)=>plus(first,i)).map(d=>withinTrip(d)&&d>=monthStart&&d<=monthEnd?d:null);
 const spans=railRun(row,legs).map(({a,b,s,label,icon})=>{
   const tint=s?stopInk(s):'#55677e';
   const content=label?esc(label):ico(icon,15);
   const attrs=label?' data-label="'+esc(label)+'" data-code="'+esc(bandCode(label))+'"':'';
   const change=s&&stopsAt(row[a]).length>1;
   return `<span class="legstrip${change?' transfer':''}" style="grid-column:${a+1}/${b+2};--tone:${tint}"><span class="legname"${attrs}>${content}</span></span>`
 }).join('');
 return spans?'<div class="routeBands" aria-hidden="true">'+spans+'</div>':''
}
function periodShift(dir,d=day,view=calendarMode){
 if(view==='week'){
   const start=weekMonday(d),next=plus(start,dir*7);
   if(next>T.end||plus(next,6)<T.start)return null;
   return boundDay(plus(d,dir*7))
 }
 const list=monthKeys(),target=list[list.indexOf(d.slice(0,7))+dir];
 if(!target)return null;
 const lastSeen=monthMemory.get(monthKey(target));
 return withinTrip(lastSeen)?lastSeen:boundDay(target+'-01')
}
function monthGrid(){
 const weekly=calendarMode==='week',today=during();
 month=day.slice(0,7);
 const first=weekly?weekMonday(day):month+'-01';
 const m=dt(first);m.setUTCMonth(m.getUTCMonth()+1,0);
 const last=weekly?plus(first,6):m.toISOString().slice(0,10);
 const legs=T.stops.filter(s=>s.end>=first&&s.start<=last);
 const title=weekly?range(first,last):monthLabel(first);
 const step=dir=>{
 const back=dir<0,label=weekly?(back?'Settimana precedente':'Settimana successiva'):(back?'Mese precedente':'Mese successivo');
 return click('period:'+dir,ico(back?'ChevronLeft':'ChevronRight',20),'periodButton','aria-label="'+label+'" '+(periodShift(dir)?'':'disabled'))
 };
 const weeks=[];
 for(let mon=weekMonday(first);mon<=last;mon=plus(mon,7)){
   let live=false;
   const cells=Array.from({length:7},(_,i)=>{
    const d=plus(mon,i),num=Number(d.slice(-2));
    if(d<first||d>last)return '<i></i>';
    if(!withinTrip(d))return '<span class="mutedday">'+num+'</span>';
    live=true;
    const stops=tripNames(d),flags=T.books.filter(b=>b.type==='hotel'&&[b.date,b.end].includes(d)).map(b=>b.date===d?'IN':'OUT').sort().reverse().join('·');
    const air=T.books.some(b=>b.type==='flight'&&b.date===d);
    const count=T.activities.filter(a=>a.date===d).length+T.books.filter(b=>b.date===d||b.end===d).length;
    const text=[long(d),dayPlace(d),flags,air?'Volo':'',count?count+(count===1?' evento':' eventi'):T.daysOff.includes(d)?'Giornata libera':''].filter(Boolean).join(' · ');
    const classes='daytile '+(day===d?'picked ':'')+(d===today?'todayDate ':'')+(air?'isFlight ':'')+(stops.length>1?'hasChange':'');
    return click('day:'+d,'<span class="dateno">'+num+'</span>',classes,'aria-label="'+esc(text)+'" aria-pressed="'+(d===day)+'" '+(d===today?'aria-current="date"':'')+' title="'+esc(text)+'"')
   }).join('');
   const bands=live?weekTracks(mon,first,last,legs):'';
   weeks.push('<div class="railweek '+(live?'livedates':'outdates')+(bands?' stopsrow':'')+'">'+cells+bands+'</div>')
 }
 return `<section class="calendarCard fieldCalendar" aria-label="Calendario del viaggio">
 <div class="calhead">${click('jumpdates',esc(title)+ico('ChevronDown',17),'monthPick','aria-label="Vai a una data o tappa · '+esc(title)+'" aria-haspopup="dialog"')}
 <div class="calbuttons">${today&&today!==day?btn('day:'+today,'Oggi','','nowBtn'):''}${step(-1)}${step(1)}</div></div>
 <div class="sheetDates"><div class="railweek letterdays">${['Lun','Mar','Mer','Gio','Ven','Sab','Dom'].map(n=>'<span>'+n+'</span>').join('')}</div>
 ${weeks.join('')}</div>
 <div class="calbase">${T.stops.length?click('jumpdates',ico('Route',16)+T.stops.length+(T.stops.length===1?' tappa':' tappe')+ico('ChevronDown',15),'stopPick'):btn('newstop','Aggiungi tappa','Plus','stopPick')}
 ${click('pickday',ico('CalendarDays',16)+'Scegli data','stopPick')}</div></section>`
}
function jumpDates(){
 const ms=monthKeys();
 const steps=T.stops.map(s=>click('day:'+s.start,`<span class="codebadge" style="--tone:${stopInk(s)}">${esc(bandCode(s.city))}</span><span><b>${esc(s.city)}</b><small>${range(s.start,s.end)} · ${nights(s)}</small></span>${stopsAt(day).includes(s)?ico('Check',18):''}`,'jumpStop')).join('');
 show(steps?'Vai a una tappa':'Vai a una data',`${ms.length>1?'<div class="jumpMonths">'+ms.map(m=>btn('day:'+boundDay(m+'-01'),monthLabel(m+'-01'),'','btn '+(m===month?'redbtn':'subtle'))).join('')+'</div>':''}
 ${steps?'<div class="jumpList">'+steps+'</div>':''}
 ${btn('pickday','Scegli una data','CalendarDays','btn subtle full')}${btn('newstop','Aggiungi tappa','Plus','btn ink full')}`);
 modal.querySelector('.jumpStop:has(>svg)')?.scrollIntoView({block:'center'})
}
function fitNames(){
 // Una sola etichetta per tappa, anche durante il caricamento dei caratteri.
 const labels=[...document.querySelectorAll('.routeBands .legname[data-label]')];
 for(const item of labels){
   item.textContent=item.dataset.label;
   item.parentElement.classList.remove('abbreviated')
 }
 const short=labels.filter(item=>item.scrollWidth>item.parentElement.clientWidth-4);
 for(const item of short){
   item.textContent=item.dataset.code;
   item.parentElement.classList.add('abbreviated')
 }
}
function planHeading(){
 const tabs='<div class="modebar calmode">'+[['month','Mese'],['week','Settimana']].map(([k,v])=>click('calendar:'+k,v,calendarMode===k?'current':'','aria-pressed="'+(calendarMode===k)+'"')).join('')+'</div>';
 return '<div class="plantitle"><h1>Programma</h1>'+tabs+'</div>'
}
function dayHeading(d){
 const n=diff(T.start,d)+1,len=diff(T.start,T.end)+1;
 const flight=T.books.some(b=>b.type==='flight'&&b.date===d);
 const goBtn=(dir,disabled)=>click(dir<0?'yesterday':'tomorrow',ico(dir<0?'ChevronLeft':'ChevronRight',19),'turnDay','aria-label="'+(dir<0?'Giorno precedente':'Giorno successivo')+'" '+(disabled?'disabled':''));
 return `<header class="datehead">
 <div class="dayTools"><span>Giorno ${n} di ${len}${d===during()?' · Oggi':''}</span>${during()&&d!==during()?btn('day:'+during(),'Oggi','','textbtn'):''}${goBtn(-1,n===1)}${goBtn(1,n===len)}</div>
 <div class="dayDetail"><div class="dateinfo" aria-live="polite" aria-atomic="true"><h2>${long(d)}</h2><span>${ico(flight?'Plane':stopsAt(d).length>1?'ArrowRightLeft':'MapPin',17)}${esc(dayPlace(d))}</span></div>
 ${click('daymap',ico('Map',19)+'<span>Mappa</span>','mapDay','aria-label="Mappa del giorno"')}</div>
 </header>`
}

// I motivi sono illustrazioni di viaggio, non monumenti attribuiti alla città.
const stampStyles={auto:'Automatico',hills:'Montagne',sail:'Onda e vela',urban:'Grattacieli',arch:'Portici',sun:'Sole e colline',tower:'Torre'};
function stampFor(s){
 const pt=stopXY(s);
 const name=String(s.city||'').trim().normalize('NFC');
 const seedKey=name.toLocaleLowerCase('it-IT')+(validXY(pt)?'|'+pt.map(n=>n.toFixed(2)).join(','):'');
 const v=seed(seedKey);
 const kinds=Object.keys(stampStyles).slice(1);
 const kind=kinds.includes(s.motif)?s.motif:kinds[v%kinds.length];
 return {v,kind,color:['#a93c27','#14608e','#126c57','#734484','#ac5926','#284b7b','#196463','#974668'][(v>>>3)%8],frame:(v>>>6)%4,
 text:[...name.toLocaleUpperCase('it-IT')].filter(c=>/[\p{Letter}\p{Number}]/u.test(c)).slice(0,3).join('')||'KP'}
}
function travelStamp(s){
 const {v,kind,color,frame,text}=stampFor(s);
 const motifs={
 hills:'<path d="M22 56 41 28 52 46 63 33 79 56Z M33 40l6 2 4-5 5 5M58 40l5 4 4-4"/>',
 sail:'<path d="M22 56q7-4 14 0t14 0t14 0 14 0M34 47h34l-7 6H40ZM49 26v17H36ZM54 30l10 13H54z"/>',
 urban:Array.from({length:6},(_,i)=>'<path d="M'+(26+i*8)+' 55v-'+(10+(v>>(i*3)&15))+'h8V55" />').join('')+'<path d="M23 56h55M50 28v8"/>',
 arch:'<path d="M24 55h52M27 54V35h46v19M24 35h52l-26-8ZM32 55V44a4 4 0 0 1 8 0v11M45 55V44a5 5 0 0 1 10 0v11M60 55V44a4 4 0 0 1 8 0v11"/>',
 sun:'<path d="M24 54q12-25 34 0M48 46Q61 30 77 54M24 56h52M50 32v-6m-15 9-5-5m33 4 4-6"/><path d="M38 43a12 12 0 0 1 23-3"/>',
 tower:'<path d="M29 56h42M39 54l3-14h16l3 14M36 40h28l-14-8zM44 35V26h12v9M50 24v-4M47 54v-7h6v7"/>'
 };
 const shell=['<circle cx="50" cy="50" r="46"/>','<rect x="7" y="6" width="86" height="88" rx="18"/>','<path d="M8 32Q8 5 50 5t42 27v45Q92 95 50 95T8 77Z"/>','<path d="M28 5h44l21 21v48L72 95H28L7 74V26Z"/>'][frame];
 const sun=(v>>>12)%2?33:66;
 return `<span class="rubber inkmark" style="--si:${color};--slant:${v%19-9}deg" aria-hidden="true"><svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
 ${shell}<g transform="translate(4 4) scale(.92)" stroke-width="1" stroke-dasharray="2 2">${shell}</g>
 <circle cx="${sun}" cy="32" r="${3+v%5}" fill="currentColor" opacity=".27" stroke="none"/>
 <g stroke-width="2">${motifs[kind]}</g>
 <g fill="currentColor" stroke="none" text-anchor="middle" font-family="Code,monospace" font-weight="bold"><text x="50" y="22" font-size="9" letter-spacing="1.1">KIPPU</text>
 <text x="50" y="73" font-family="Kippu,sans-serif" font-size="16">${esc(text)}</text>
 <text x="50" y="84" font-size="9.5">${short(s.start).toUpperCase()}</text></g></svg></span>`
}

function passport(){
 const done=T.stops.filter(s=>s.visited).length;
 show('Passaporto di viaggio',`<div class="passhead"><span class="over">KIPPU / ${T.start.slice(0,4)}</span><h2>${esc(T.name)}</h2><b>${done} di ${T.stops.length} timbri</b></div>
 ${T.stops.length?`<small>Ogni timbro nasce dal nome e dalla posizione della città. Toccalo per raccoglierlo o annullarlo. Puoi cambiare il motivo in Modifica tappa.</small>
 <div class="stampList">${T.stops.map(s=>click('stamp:'+s.id,travelStamp(s)+'<b>'+esc(s.city)+'</b><small>'+(s.visited?'Visitata':'Da visitare')+'</small>','stampSlot '+(s.visited?'pressed':''),'aria-pressed="'+!!s.visited+'"')).join('')}</div>`:btn('newstop','Aggiungi la prima tappa','Plus','btn ink')}`);
}
function passportButton(){
 if(!T.stops.length)return '';
 const done=T.stops.filter(s=>s.visited),preview=[...done,...T.stops.filter(s=>!s.visited)].slice(0,2);
 return click('passport',`<span class="passinside"><span class="passeye">${ico('Stamp',17)} KIPPU</span><b>Passaporto di viaggio</b><span>${done.length} di ${T.stops.length} timbri raccolti</span></span><span class="miniink">${preview.map(travelStamp).join('')}</span>`,'collector','aria-label="Passaporto di viaggio · '+done.length+' di '+T.stops.length+' timbri"')
}

// ---- La giornata: ogni cosa ha una forma sua (volo, posto con la foto, hotel, spostamento, riposo)
// Tutti gli aeroporti con una sigla: { MXP: ['Milan','Europe/Rome',lat,lng] }. Arrivano dopo l'avvio (aeroporti.json, da mwgg/Airports)
let AEROPORTI={};
const aeroporto=v=>{const k=String(v||'').trim().toUpperCase();return Object.hasOwn(AEROPORTI,k)?AEROPORTI[k]:null};
// Le città che in italiano si chiamano in un altro modo
const IN_ITALIANO={Milan:'Milano',Rome:'Roma',Venice:'Venezia',Naples:'Napoli',Turin:'Torino',Florence:'Firenze',Genoa:'Genova',London:'Londra',Paris:'Parigi',Nice:'Nizza',Marseille:'Marsiglia',Lyon:'Lione',Zurich:'Zurigo',Geneva:'Ginevra',Barcelona:'Barcellona',Seville:'Siviglia',Lisbon:'Lisbona',Berlin:'Berlino',Munich:'Monaco di Baviera',Frankfurt:'Francoforte',Hamburg:'Amburgo',Brussels:'Bruxelles',Prague:'Praga',Athens:'Atene',Dublin:'Dublino',Copenhagen:'Copenaghen',Stockholm:'Stoccolma',Warsaw:'Varsavia',Krakow:'Cracovia',Cairo:'Il Cairo',Beijing:'Pechino','Mexico City':'Città del Messico',Seoul:'Seul',Havana:'L’Avana'};
const cittaDi=v=>{const c=aeroporto(v)?.[0];return c?IN_ITALIANO[c]||c:''};
const sigleDi=c=>clean(c)?Object.keys(AEROPORTI).filter(k=>[AEROPORTI[k][0],cittaDi(k)].some(n=>clean(n)===clean(c))):[];
// I nomi scritti nelle attività («Milano Malpensa»); le sigle le conosce AEROPORTI
const SIGLE={malpensa:['MXP','Europe/Rome'],linate:['LIN','Europe/Rome'],bergamo:['BGY','Europe/Rome'],fiumicino:['FCO','Europe/Rome'],taipei:['TPE','Asia/Taipei'],kansai:['KIX','Asia/Tokyo'],narita:['NRT','Asia/Tokyo'],haneda:['HND','Asia/Tokyo'],'hong kong':['HKG','Asia/Hong_Kong']};
const siglaDi=n=>Object.entries(SIGLE).find(([k])=>clean(n).includes(k))?.[1]||(/^[A-Z]{3}$/.test(n)&&aeroporto(n)?[n,aeroporto(n)[1]]:[]);
function leggiVolo(nome){
 const m=String(nome).match(/\b([A-Z]{2}\d{2,4})\s+(.+?)\s*→\s*(.+)$/);if(!m)return null;
 const [a,...altro]=m[3].split(', ');return {codice:m[1],da:m[2],a,altro:altro.join(', ')}
}
const inAereoporto=n=>/aeroport|malpensa|terminal|controlli|\bvolo\b/i.test(n);
const siEntra=a=>/check-in|lasciare le valigie/i.test(a.name)&&!inAereoporto(a.name),siEsce=a=>/check-out/i.test(a.name);
// Le righe del giorno senza doppioni: la prenotazione si unisce all'attività che dice la stessa cosa, lo scalo al volo dopo
function giornata(d){
 const righe=scheduleFor(d),unite=new Set();
 for(const r of righe.filter(r=>r.booking&&isBooked(r))){
  const libro=T.books.find(b=>b.id===r.id),inizio=r.time===libro.dep&&d===libro.date;
  const uguale={hotel:/^Check-in/.test(r.name)?siEntra:siEsce,car:a=>(inizio?/ritir/i:/riconsegn/i).test(a.name)&&/\bauto\b/i.test(a.name),flight:a=>inizio&&!!leggiVolo(a.name)&&(libro.name+' '+libro.number).includes(leggiVolo(a.name).codice)}[r.type];
  const mie=uguale?righe.filter(a=>!a.booking&&!a.libro&&uguale(a)):[];
  if(mie.length){unite.add(r);for(const a of mie)a.libro=libro}
 }
 for(const v of righe.filter(a=>!a.booking&&leggiVolo(a.name))){
  const s=righe.find(a=>!a.booking&&/^scalo\b/i.test(a.name)&&a.until&&a.until===v.time);if(s){v.scalo=s;unite.add(s)}
 }
 // Le cose da prenotare alla stessa ora stanno in un foglietto solo
 const ordine=righe.filter(r=>!unite.has(r)),lista=[];
 for(const r of ordine){
  const foglio=daPrenotare(r)&&lista.find(x=>daPrenotare(x)&&x.time===r.time);
  if(foglio)foglio.insieme.push(r);else{if(daPrenotare(r))r.insieme=[r];lista.push(r)}
 }
 // Se si parte prima, il check-out va letto prima della partenza: la sua ora è solo il limite
 for(const r of ordine.filter(r=>r.booking&&r.type==='hotel'&&siEsce(r))){
  const parte=lista.find(a=>!a.booking&&a.time&&a.time<r.time&&['treno','auto'].includes(aspetto(a).tipo));
  if(parte){lista.splice(lista.indexOf(r),1);lista.splice(lista.indexOf(parte),0,r);r.fascia=parte.time}
 }
 return lista
}
const daPrenotare=a=>a.booking&&a.type==='other'&&!isBooked(a);
// «Haruka fino a X (1 ora: controllare), con le valigie» → le parti, senza parentesi a metà
const pezzi=t=>String(t||'').split(/\s*[()]\s*,?\s*|,\s+|:\s+/).map(x=>x.trim()).filter(Boolean).map(cap);
function leggiTragitto(a){
 if(a.booking)return {mezzo:/^Arrivo/.test(a.name)?'Arrivo':a.number||types[a.type][1],da:a.a,a:a.b,altro:[a.place]};
 const [,mezzi,meta]=a.name.match(/^(.+?) fino (?:all['’]|(?:allo|alla|al|ai|a)\s)(.+)$/i)||[];if(!meta)return null;
 const [arrivo,...altro]=pezzi(meta),prima=mezzi.split(' e '),mezzo=prima.pop();
 return {mezzo:cap(mezzo),da:'',a:arrivo,altro:[...prima.map(cap),...altro]}
}
function leggiAuto(a){
 const n=a.name,noleggio=T.books.some(b=>b.type==='car'&&b.date<=a.date&&(b.end||b.date)>=a.date);
 if(a.booking)return a.type!=='car'?null:{titolo:/^(Arrivo|Fine)/.test(n)?'Riconsegna auto':'Ritiro auto',altro:[n.replace(/^(Arrivo|Fine) · /,''),a.place]};
 const m=n.match(/^(ritir|riconsegn)\S* (?:dell['’])?auto\s*(?:all['’]|(?:allo|alla|al|a|in)\s)?(.*)$/i);
 if(m)return {titolo:/^ritir/i.test(m[1])?'Ritiro auto':'Riconsegna auto',altro:pezzi(m[2])};
 const v=n.match(/^(?:in auto|partenza)\s*(?:da (.+?) )?(?:verso|per|fino a) (.+)$/i);
 if(!v||!/\bin auto\b/i.test(n)&&!noleggio)return null;
 const [meta,...altro]=pezzi(v[2]);return {titolo:meta,strada:true,altro:[v[1]?'Da '+v[1]:'',...altro]}
}
const chiaveCosa=(d,c)=>'porta-'+d+'-'+slugV(c);
function aspetto(a){
 const n=a.name,taglio=n.indexOf(': '),due=a.booking||/\([^)]*$/.test(n.slice(0,Math.max(taglio,0)))?-1:taglio,titolo=due>0?n.slice(0,due):n,resto=due>0?cap(n.slice(due+2)):'';
 const [luogo,...dopo]=(a.booking?'':a.place||'').split(',').map(x=>x.trim()),zona=dopo.at(-1)||'',citta=x=>stopsAt(a.date).some(s=>clean(s.city)===clean(x));
 const dove=luogo&&!clean(titolo).includes(clean(luogo))&&!citta(luogo)?luogo:zona&&!citta(zona)&&!clean(titolo).includes(clean(zona))?zona:'';
 const v=leggiVolo(n)||(a.type==='flight'&&a.date&&!/^Arrivo/.test(n)?{codice:a.number||T.books.find(b=>b.id===a.id).name,da:a.a,a:a.b,from:a.from,to:a.to}:null);
 if(v){
  // le compagnie del volo: dalla sigla del numero (BR96), o dal nome se il numero manca
  const sigle=[...new Set(v.codice.match(/\b(?=\w?[A-Z])[A-Z\d]{2}(?= ?\d{1,4}\b)/g)||Object.keys(COMPAGNIE).filter(c=>(' '+v.codice+' ').toLowerCase().includes(' '+COMPAGNIE[c][0].toLowerCase()+' ')))].slice(0,2);
  const [s1,z1]=siglaDi(v.da),[s2,z2]=siglaDi(v.a),ore=a.booking?duration(T.books.find(b=>b.id===a.id)):z1&&z2&&a.time&&a.until?duration({date:a.date,dep:a.time,zone:z1,end:a.date,arr:a.until,toZone:z2}):'';
  return {tipo:'volo',tono:'blue',icona:'Plane',titolo:n,da:v.from||s1||v.da,a:v.to||s2||v.a,sigle,dettaglio:[v.codice,/^\d/.test(ore)?ore.replace(/ min$/,'').trim():'',a.scalo?'Scalo dalle '+a.scalo.time:'',v.altro].filter(Boolean).join(' · ')}
 }
 const hotel=a.libro?.type==='hotel'?a.libro:null;
 if(a.type==='hotel'||hotel||!a.booking&&(siEntra(a)||siEsce(a))){
  const borse=/lasciare le valigie/i.test(n)&&siEntra(a),prima=hotel&&siEntra(a)&&a.time&&hotel.dep&&a.time<hotel.dep;
  if(!borse&&!/riposo/i.test(n)){
   // «Check-in al tempio X (solo 15:00–17:00), cena inclusa»: il nome lo dice la prenotazione, resta il resto
   const coda=n.replace(/^Check-(in|out)( · )?/i,''),extra=hotel&&coda.match(/^\s*(?:dall['’]|all['’]|\S+\s)?.*?(?=\s*\(|,|:\s|\se\s|\scon\s|$)(.*)$/)?.[1].replace(/^\s*e\s/,'');
   return {tipo:'hotel',tono:'sand',icona:'BedDouble',quale:siEsce(a)?'Check-out':'Check-in',titolo:hotel?hotel.name:a.booking?coda:n,dettaglio:[...pezzi(extra),prima?'Camera dalle '+hotel.dep:'',a.booking?a.place:''].filter(Boolean).join(' · ')}
  }
  return {tipo:/riposo/i.test(n)?'riposo':'hotel',tono:'sand',icona:borse?'Luggage':'BedDouble',titolo:borse&&hotel?hotel.name:titolo,
   dettaglio:/riposo/i.test(n)?resto:borse&&prima?'Valigie ora · camera dalle '+hotel.dep:[hotel&&!clean(n).includes(clean(hotel.name))?hotel.name:'',borse?'':resto,prima?'camera dalle '+hotel.dep:'',a.booking?a.place:''].filter(Boolean).join(' · ')}
 }
 if(!a.booking&&/immigrazione|dogana|passaport/i.test(n)){
  const [,prima,cose]=n.match(/^(.+?) con (.+)$/)||[];
  return {tipo:'carte',tono:'lilac',icona:'ShieldCheck',titolo:prima||n,dettaglio:'',cose:cose?cose.split(/,\s*| e /).map(c=>cap(c.replace(/^(il|lo|la|i|gli|le|un|una) |^l['’]/i,'').trim())).filter(Boolean):[]}
 }
 if(!a.booking&&/\briposo\b/i.test(n)&&a.kind!=='food')return {tipo:'riposo',tono:'sand',icona:'Coffee',titolo,dettaglio:resto};
 if(daPrenotare(a))return {tipo:'foglio',tono:'red',icona:'ListChecks',titolo:n,dettaglio:''};
 const auto=leggiAuto(a);
 if(auto)return {tipo:'auto',tono:'green',icona:'Car',titolo:auto.titolo,strada:auto.strada,dettaglio:auto.altro.filter(Boolean).join(' · ')};
 if(isTransport(a)||a.kind==='ride'||!a.booking&&!a.xy&&/^(treno|metro|bus|traghetto|partenza)|\bfino a/i.test(n)){
  const t=leggiTragitto(a);
  return {tipo:'treno',tono:'blue',icona:a.booking?a.icon:/\bbus\b/i.test(n)?'Bus':/traghetto/i.test(n)?'Ship':'TrainFront',titolo:t?.a||titolo,mezzo:t?.mezzo,da:t?.da,dettaglio:(t?t.altro:[resto]).filter(Boolean).join(' · ')}
 }
 const elenco=['food','shop'].includes(a.kind)?resto.split(/,\s*| e (?=[^,]*$)/).join(' · '):resto;
 return {tipo:'posto',tono:a.kind==='food'?'red':a.kind==='visit'?'green':a.kind==='shop'?'lilac':a.tone,icona:a.icon,titolo,dettaglio:a.booking?a.place:elenco||dove,posto:a.booking?null:postoFoto(a)}
}
// I loghi delle compagnie sono quelli di Google Voli; il postino (sw.js) ne tiene una copia per quando manca la rete
const LOGHI='https://www.gstatic.com/flights/airline_logos/70px/';
// Logo che non c'è o non arriva: al suo posto il nome della compagnia
document.addEventListener('error',e=>{const t=e.target;if(t.matches?.('.ev-tagliando img'))t.replaceWith(Object.assign(document.createElement('b'),{textContent:t.alt}))},true);
const conFoto=url=>`<img class="ev-foto" src="${esc(url)}" alt="" referrerpolicy="no-referrer">`;
// Oggi: che cosa è finito e che cosa viene adesso. Senza ora di fine, una cosa dura fino alla prossima (o due ore)
function segniOggi(){
 if(day!==during())return {};
 const ora=K.tempo.oraIn(Date.now(),doveSei().zona),min=t=>+t.slice(0,2)*60+ +t.slice(3,5),l=giornata(day).filter(r=>r.time).sort((a,b)=>a.time.localeCompare(b.time)),r={};
 const fine=(a,i)=>a.until?(a.until>a.time?min(a.until):1440):Math.min(min(l.find((b,k)=>k>i&&b.time>a.time)?.time||'24:00'),min(a.time)+120);
 l.forEach((a,i)=>{r[a.id]=fine(a,i)<=min(ora)?'ev-fatto':Object.values(r).includes('ev-adesso')?'':'ev-adesso'});
 return r
}
function rigaGiorno(a){
 const e=aspetto(a),aperta=!a.booking&&opened===a.id,foto=e.posto&&guRicordo(e.posto.k),manca=a.booking&&!isBooked(a);
 const testo=e.tipo==='volo'?`<span class="ev-rotta"><strong class="${/^[A-Z]{3}$/.test(e.da)?'':'lungo'}">${esc(e.da)}</strong><i>${ico('Plane',17)}</i><strong class="${/^[A-Z]{3}$/.test(e.a)?'':'lungo'}">${esc(e.a)}</strong></span>`:e.tipo==='treno'&&e.mezzo?`<span class="ev-mezzo">${esc(e.mezzo)}</span><span class="ev-binario">${e.da?'<b>'+esc(e.da)+'</b>':''}<i></i><b>${esc(e.titolo)}</b></span>`:`<b>${e.strada?'<span class="ev-freccia" aria-hidden="true">↑</span>':''}${esc(e.titolo)}</b>`;
 const limite=a.booking&&e.quale?(e.quale==='Check-in'?'dalle':'entro'):'';
 if(a.insieme)return `<div class="event ev-foglio"><span class="clock">${esc(a.time||'—')}${a.until?'<small>'+esc(a.until)+'</small>':''}</span><span class="dotbox ev-nodo ${e.tono}">${ico(e.icona,15)}</span><div class="ev-carta"><h4>Da prenotare</h4>${a.insieme.map(x=>click(x.ref,'<span class="eventbody"><b>'+esc(x.name)+'</b></span>'+ico('ChevronRight',16),'eventrow')).join('')}</div></div>`;
 const corpo=`<span class="eventbody">${manca?'<span class="kicker needs">Da prenotare</span>':''}${testo}${e.dettaglio?'<small>'+esc(e.dettaglio)+'</small>':''}${a.reserve?'<em>Prenotato · '+esc(a.reserve)+'</em>':''}</span>${foto?conFoto(foto):''}${e.quale?`<span class="ev-chiave">${ico(e.quale==='Check-in'?'KeyRound':'DoorOpen',17)}${e.quale}</span>`:''}${e.sigle?.length?`<span class="ev-tagliando">${e.sigle.map(c=>`<img src="${LOGHI+c}.png" alt="${esc(COMPAGNIE[c]?.[0]||c)}" width="40" height="40" referrerpolicy="no-referrer">`).join('')}</span>`:''}`;
 return `${a.via&&!a.booking?'<div class="arrival">'+arrivo(a)+'</div>':''}<div class="event ev-${e.tipo} ${unaVolta('segniOggi',segniOggi)[a.id]||''} ${e.quale==='Check-out'?'ev-esce':''} ${aperta?'opened':''}"><span class="clock">${limite&&a.time?'<small>'+limite+'</small>':''}${esc(a.time||'—')}${a.until?'<small>'+esc(a.until)+'</small>':''}</span><span class="dotbox ev-nodo ${e.tono}">${ico(e.icona,15)}</span><div class="ev-carta">
 ${click(a.booking?a.ref:'expand:'+a.id,corpo,'eventrow',(e.tipo==='volo'||e.quale?'aria-label="'+esc([a.time,manca?'Da prenotare':'',e.quale?e.quale+' · '+e.titolo:a.name,e.dettaglio].filter(Boolean).join(', '))+'"':'')+(a.booking?'':' aria-expanded="'+aperta+'"')+(e.posto?' data-foto="'+esc(e.posto.k)+'"':''))}
 ${aperta?'<div class="eventtools">'+(['volo','carte'].includes(e.tipo)?'':indicazioni(destinazione(a)))+(days().length>1?btn('spostavisita:'+a.id,'Sposta giorno','CalendarDays','btn subtle'):'')+(a.libro?btn('ticket:'+a.libro.id,'Biglietto','Ticket','btn subtle'):'')+(a.scalo?btn('activity:'+a.scalo.id,'Scalo','Pencil','btn subtle'):'')+btn('activity:'+a.id,'Modifica','Pencil','btn ink')+del('activities',a.id)+'</div>':''}
 ${e.cose?.length?'<div class="ev-cose">'+e.cose.map(c=>{const k=chiaveCosa(a.date,c);return click('porta:'+k,'<i>'+ico('Check',12)+'</i>'+esc(c),'','aria-pressed="'+!!T.resolved[k]+'"')}).join('')+'</div>':''}
 </div></div>`
}
// Le foto arrivano dopo: entrano nelle righe già sullo schermo
async function mettiFoto(){
 const d=day,posti=giornata(d).map(a=>aspetto(a).posto).filter(Boolean);
 await cercaFoto(posti);
 if(nav!=='plan'||day!==d)return;
 for(const r of document.querySelectorAll('.eventrow[data-foto]')){const f=guRicordo(r.dataset.foto);if(f&&!r.querySelector('.ev-foto')){r.insertAdjacentHTML('beforeend',conFoto(f));r.lastElementChild.classList.add('entra')}}
 // I giorni accanto, così scorrendo la foto c'è già
 await cercaFoto([plus(d,1),plus(d,-1)].filter(withinTrip).flatMap(g=>giornata(g).map(a=>aspetto(a).posto)).filter(Boolean))
}

// Dove si dorme: sta sopra al resto della giornata, con una luna per ogni notte
function cartaNotte(b,d){
 const n=diff(b.date,d)+1,tot=diff(b.date,b.end),s=T.stops.find(s=>clean(s.city)===clean(b.b))||cityAt(d);
 return `<div class="notte">${s?'<div class="notte-citta" aria-hidden="true">'+stopPic(s)+'</div>':''}
 ${click('ticket:'+b.id,`<span class="notte-sopra">${ico('Moon',15)}${isBooked(b)?'Stanotte si dorme qui':'Stanotte · da prenotare'}</span><b>${esc(b.name)}</b><small>${esc([b.b,'check-out '+fmt(b.end,{weekday:'short',day:'numeric',month:'short'})+(b.arr?' entro le '+b.arr:'')].filter(Boolean).join(' · '))}</small>`,'notte-hotel')}
 <div class="notte-sotto"><span class="notte-lune">${tot>1&&tot<8?'<i aria-hidden="true">'+Array.from({length:tot},(_,i)=>'<u class="'+(i<n?'passata':'')+'"></u>').join('')+'</i>':''}${tot>1?'Notte '+n+' di '+tot:'Una notte'}</span>${b.xy||isBooked(b)?indicazioni(destinazione(b)):''}</div></div>`
}
// Due cose con un'ora di fine scritta che si pestano i piedi. Una visita senza ora di fine non conta: la sua ora è solo stimata
const accavallatiDi=eventi=>K.tempo.accavallati(eventi.filter(e=>!e.limite).map(e=>e.stimata?{...e,fine:e.inizio+1}:e));
const avvisoAccavallati=d=>{const l=accavallatiDi(eventiDi(d));return l.length?info('Si accavallano: '+l.slice(0,3).map(([a,b])=>'«'+a.nome+'» e «'+b.nome+'»').join(', ')+(l.length>3?' e altri':'')+'.','CircleAlert'):''};
// Piove, o il treno è saltato: le attività di un giorno passano a un altro, o i due giorni si scambiano. Le prenotazioni hanno la loro data e restano.
// Prima di cambiare si fotografano le date: «Annulla» le rimette tutte insieme
function ricordaDate(k,testo){
 const date=new Map(T.activities.map(x=>[x.id,x.date])),tappe=new Map(T.stops.map(s=>[s.id,[s.start,s.end]])),liberi=[...T.daysOff];
 return ()=>conAnnulla(k,testo,()=>{
  for(const x of T.activities)if(date.has(x.id))x.date=date.get(x.id);
  for(const s of T.stops)if(tappe.has(s.id))[s.start,s.end]=tappe.get(s.id);
  T.daysOff=liberi;save('Come prima')
 })
}
function giraGiorno(da,a,scambia,scelte=null){
 for(const x of T.activities)if(x.date===da&&(!scelte||scelte.has(x.id)))x.date=a;else if(scambia&&x.date===a)x.date=da;
 T.daysOff=scambia?T.daysOff.map(d=>d===da?a:d===a?da:d):T.daysOff.filter(d=>d!==a)
}
// Una visita sola: si tocca il giorno, e il resto (ora, luogo, appunti) resta com'è
function spostaVisita(x){
 show('Sposta «'+x.name+'»',`<p>Ora è ${long(x.date).toLowerCase()}${x.time?' alle '+esc(x.time):''}. In che giorno la metto?</p><div class="card">${days().filter(d=>d!==x.date).map(d=>{const k=T.activities.filter(a=>a.date===d).length;return row('spostain:'+x.id+':'+d,dot(T.daysOff.includes(d)?'Coffee':'CalendarDays',T.daysOff.includes(d)?'green':'sand'),long(d),dayPlace(d)+(T.daysOff.includes(d)?' · giornata libera':k?' · '+k+' attività':' · vuoto'))}).join('')}</div>`);
 modal.querySelector('[data-do$=":'+plus(x.date,1)+'"]')?.scrollIntoView({block:'center'})
}
function spostaIn(x,d){
 const annulla=ricordaDate('visita:'+x.id,'«'+x.name+'» spostata a '+short(d)),libera=T.daysOff.includes(d);
 x.date=d;T.daysOff=T.daysOff.filter(g=>g!==d);opened='';save(libera?'Quel giorno non è più libero':'');annulla()
}
function spostaGiorno(){
 const da=day,n=T.activities.filter(a=>a.date===da).length,ferme=T.books.filter(b=>[b.date,b.end].includes(da)).length;
 const treno=T.books.find(b=>b.date===da&&isTransport(b)&&isBooked(b));
 submitBox('Sposta o scambia la giornata',`<p>${long(da)}: ${n===1?'un’attività':n+' attività'}.</p>${select('Con quale giorno?','a',Object.fromEntries(days().filter(d=>d!==da).map(d=>{const k=T.activities.filter(a=>a.date===d).length;return [d,long(d)+' · '+dayPlace(d)+(k?' · '+k+' attività':' · vuoto')]})),plus(da,1)<=T.end?plus(da,1):plus(da,-1))}
 ${gruppo('Che cosa faccio?',pastiglia('come','scambia','Scambio le due giornate',true)+pastiglia('come','sposta','Sposto queste attività',false))}
 <div id="quali" hidden>${T.activities.filter(a=>a.date===da).sort((a,b)=>(a.time||'').localeCompare(b.time||'')).map(a=>`<label class="row trovato"><input name="visita" type="checkbox" value="${esc(a.id)}" checked><span class="rowtext"><b>${esc(a.name)}</b><small>${esc(a.time||'Senza orario')}</small></span></label>`).join('')}</div>
 <div id="anteprima" role="status"></div>
 ${ferme?info('Le prenotazioni di questo giorno restano dove sono. '+(treno?'Questo modifica il programma di Kippu: verifica il cambio del biglietto con il vettore.':'Per cambiarle serve l’hotel o la compagnia.')):''}${treno?btn('ticket:'+treno.id,'Apri «'+bookLabel(treno)+'»','Ticket','btn subtle full'):''}`,(v,fd)=>{
  const scambia=v.come==='scambia',scelte=scambia?null:new Set(fd.getAll('visita'));
  if(scelte&&!scelte.size)return err('Scegli almeno un’attività.');
  const annulla=ricordaDate('giorno:'+da,scambia?'Giornate scambiate':scelte.size===1?'Attività spostata':scelte.size+' attività spostate');
  giraGiorno(da,v.a,scambia,scelte);day=v.a;month=day.slice(0,7);save();annulla()
 },'Conferma');
 const form=$('#edit'),guarda=()=>{
  const fd=new FormData(form),a=fd.get('a'),scambia=fd.get('come')==='scambia',scelte=new Set(fd.getAll('visita'));
  $('#quali').hidden=scambia;
  // Com'è il giorno di arrivo dopo lo spostamento: si prova sui dati, poi si rimettono
  const prima=new Map(T.activities.map(x=>[x.id,x.date])),liberi=T.daysOff;
  giraGiorno(da,a,scambia,scambia?null:scelte);
  const urti=accavallatiDi(eventiDi(a)),quante=T.activities.filter(x=>x.date===a).length;
  for(const x of T.activities)x.date=prima.get(x.id);T.daysOff=liberi;
  $('#anteprima').innerHTML=`<p>${long(a)} avrà ${quante===1?'un’attività':quante+' attività'}${liberi.includes(a)&&!scambia?' e non sarà più libero':''}.</p>`+(urti.length?info('Si accavallano: '+urti.slice(0,3).map(([x,y])=>'«'+x.nome+'» e «'+y.nome+'»').join(', ')+'.','CircleAlert'):'')
 };
 form.addEventListener('change',guarda);guarda()
}
function planPage(){
 const schedule=giornata(day),stop=cityAt(day),hotel=hotelAt(day),free=T.daysOff.includes(day);
 const label=dayPlace(day);
 const parts=[['Senza orario','Clock3'],['Mattina','Sunrise'],['Pomeriggio','Sun'],['Sera','Moon']];
 const agenda=parts.map(([name,icon],i)=>{
 const events=schedule.filter(a=>{const t=a.fascia||a.time;return (!t?0:t<'12'?1:t<'18'?2:3)===i});
 return events.length?`<section class="daypart"><div class="parttitle">${ico(icon,18)}<h3>${name}</h3></div>${events.map(rigaGiorno).join('')}</section>`:''
 }).join('');
 return `<div class="planwrap"><div class="plancol">${planHeading()}${monthGrid()}</div>
 <section class="dayAgenda">${dayHeading(day)}${avvisoAccavallati(day)}${hotel&&day!==during()?cartaNotte(hotel,day):''}
 ${free&&!schedule.length?'':agenda+btn('newact','Aggiungi attività','Plus','agendaAdd')}
 ${!schedule.length?btn('free',free?'Giornata libera · Annulla':'Lascia la giornata libera','Coffee','btn subtle full'):''}${hotel&&day===during()?cartaNotte(hotel,day):''}
 ${T.activities.some(a=>a.date===day)&&days().length>1?btn('spostagiorno','Sposta o scambia la giornata','ArrowRightLeft','btn subtle full'):''}
 </section>
 <aside class="plangeo"><div class="apart inline"><h2>${esc(label)}</h2>${btn('daymap','Apri mappa','Maximize2','textbtn')}</div><div id="geo" class="planmap"></div>
 ${stop?click('city:'+T.stops.indexOf(stop),stopPic(stop)+'<span class="citylabel"><b>'+esc(stop.city)+'</b><small>'+nights(stop)+' · '+range(stop.start,stop.end)+'</small></span>','citycard planphoto'):''}
 <small>Gli orari sono locali. Le prenotazioni compaiono automaticamente nel programma.</small></aside></div>`
}


const filters=(name,items,on)=>`<div class="filters">${Object.entries(items).map(([v,n])=>click(name+':'+v,esc(n),'filter '+(v===on?'on':''),'aria-pressed="'+(v===on)+'"')).join('')}</div>`;
let mapMode='route',mapEngine,drawer=1,markers=[],mapObserver,lastResults=[],found=null,chosenMapDate=false;
const validXY=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
const stopXY=s=>s?.xy||geo(s?.city);
function mapped(mode=mapMode){
 if(mode==='route')return T.stops.map((s,i)=>({name:s.city,subtitle:range(s.start,s.end)+' · '+nights(s),xy:stopXY(s),action:'city:'+i,photo:stopPic(s),s,icon:'MapPin'}));
 if(mode==='ideas')return allIdeas().filter(p=>!cityIdeas||!get('stops',cityIdeas)||nearStop(p,get('stops',cityIdeas))).map((x,i)=>({...x,subtitle:x.place||'Idea salvata',action:'planidea:'+i,xy:x.xy||geo(x.name)||geo(x.place),icon:'Star'}));
 if(mode==='near')return nearby||[];
 const list=scheduleFor(day),h=hotelAt(day);if(h&&!list.some(a=>a.id===h.id))list.push({...h,booking:true,tag:'Notte',place:h.b,point:h.b,ref:'ticket:'+h.id,icon:'BedDouble',time:''});
 return list.map(a=>{
 let location=a.point||a.place;
 let xy=a.xy||(!a.booking&&geo(a.name))||geo(location)||stopXY(T.stops.find(s=>s.city===location));
 let approx=!validXY(a.xy)&&(a.type==='hotel'||a.booking&&!geo(a.point)||(!a.booking&&!geo(a.name)&&T.stops.some(s=>s.city===location)));
 return {...a,xy,approx,action:a.ref,subtitle:[a.time,a.tag,location].filter(Boolean).join(' · ')}
 }).filter(eUnLuogo)
}
// Passaporto, assicurazione, eSIM, riposo, spostamenti: hanno la città (la scrive da solo il modulo), ma non sono luoghi.
// Restano nel programma; sulla mappa vanno solo se hanno una posizione vera
const eUnLuogo=a=>validXY(a.xy)&&!a.approx||(a.booking?a.type!=='other':!a.approx&&!!a.place&&a.kind!=='other');

function markerLabel(p,i,mode){
 return mode==='near'?ico(p.icon||'MapPin',17):mode==='ideas'?ico('Star',17):p.type==='hotel'?ico('BedDouble',17):i+1
}
// Oggi la mappa si apre su quello che deve ancora succedere, non sulla colazione
function primoLuogo(){
 if(mapMode!=='day'||day!==during())return 0;
 const ora=K.tempo.oraIn(Date.now(),doveSei().zona),l=mapped(),i=l.findIndex(a=>a.time&&(a.until||a.time)>=ora);
 return i>=0?i:l.some(a=>a.time)?l.length-1:0
}
function chooseMap(mode,d=day,n){
 mapMode=mode;day=d;month=d.slice(0,7);stopIndex=n??primoLuogo();drawer=1;found=null;chosenMapDate=mode==='day';go('map',true)
}

let nearby=null,around=null,nearSeq=0,cityIdeas='',lastCategory='sight';
const views={route:'Viaggio',day:'Giorno',ideas:'Idee'};
const kinds={sight:['Da vedere','Landmark','tourism:attraction'],food:['Mangiare','Utensils','amenity:restaurant'],coffee:['Caffè','Coffee','amenity:cafe'],museum:['Musei','Building2','tourism:museum'],park:['Parchi','Trees','leisure:park'],shop:['Konbini','Store','shop:convenience']};
// Sul telefono sta sopra la mappa, sul computer nella barra in alto (la scelta la fa il CSS)
function mapActions(){
 const selected=mapMode==='day'?short(day):views[mapMode]||'Cerca';
 return `<div class="mapactions">${click('places',ico('Search',19)+'<span>Cerca sulla mappa</span>','mapsearch')+click('whichmap',ico('CalendarDays',17)+selected+ico('ChevronDown',14),'mapchoice','aria-label="Cambia vista · '+selected+'"')}</div>`
}
function mapPage(){
 const n=mapped().length;stopIndex=Math.max(0,Math.min(stopIndex,n-1));
 return `<div class="maplayout" data-height="${drawer}"><div class="viewport">
 <div id="geo" aria-label="Mappa interattiva"></div>
 <div class="maptop">${mapActions()}
 ${mapMode==='near'?`<div class="searchRow">${btn('morehere','Cerca in questa zona','RefreshCw','btn ink')+ib('mapview:route','X','Chiudi risultati','icon')}</div>`:''}</div>
 <div class="mapcontrol">${ib('reframe','Scan','Mostra il percorso','icon')+ib('where','LocateFixed','La mia posizione','icon')+btn('tilt','3D','','icon tiltbutton')+ib('larger','Plus','Ingrandisci','icon mag')+ib('smaller','Minus','Riduci','icon mag')}</div>
 <div class="credits">Natural Earth</div></div><section class="drawer" aria-label="Luoghi"><button class="grab" data-do="drawer" aria-label="Cambia altezza del pannello"><span></span></button><div class="drawerInner">${sheetHTML()}</div></section></div>`
}
function mapChoice(){
 const opts=`<div class="choosemap">${[['route','Route','Viaggio'],['day','CalendarDays','Giorno'],['ideas','Star','Idee · '+allIdeas().length]].map(([k,i,l])=>btn('mapview:'+k,l,i,'btn '+(mapMode===k?'ink':'subtle'))).join('')}</div>`;
 show('Cosa vuoi vedere?',opts+'<h3>Scegli il giorno</h3><div class="pickdates">'+days().map(d=>click('mapday:'+d,'<b>'+short(d)+'</b><small>'+esc(cityAt(d)?.city||fmt(d,{weekday:'short'}))+'</small><i class="'+(hasEvent(d)?'hasdot':'')+'"></i>','chooseDay '+(day===d?'chosen':''),'aria-label="'+long(d)+'"')).join('')+'</div>')
}
function allIdeas(){
 return [...T.ideas,...T.stops.filter(s=>T.fav.includes(s.id)).map(s=>({name:sights[cities.indexOf(s.city)]||s.city,place:s.city,date:s.start,favorite:s.id}))]
}
function nearStop(idea,s){
 const p=idea.xy||geo(idea.name)||geo(idea.place);
 if(idea.favorite===s.id||clean(idea.place)===clean(s.city))return true;
 if(!p||!stopXY(s)||distance(p,stopXY(s))>32)return false;
 return T.stops.every(x=>!stopXY(x)||distance(p,stopXY(x))>=distance(p,stopXY(s)))
}
const photoFor=p=>p.thumb&&/^https:\/\/upload\.wikimedia\.org\//.test(p.thumb)?'<img class="sheetphoto" loading="lazy" src="'+esc(p.thumb)+'" alt="">':p.photo?'<span class="sheetphoto">'+p.photo+'</span>':miniPic(p.pic??picIndex(p),p.icon||'MapPin',p.tone||'sand');
function sheetHTML(){
 const items=mapped(),p=items[stopIndex],route=mapMode==='route',daily=mapMode==='day',near=mapMode==='near';
 let s=route?p?.s:cityAt(day);
 const title=route?'Il percorso':daily?long(day):near?(kinds[lastCategory]?.[0]||'Risultati'):cityIdeas?'Idee · '+(get('stops',cityIdeas)?.city||T.name):'Idee salvate';
 const count=items.length+(items.length===1?' luogo':' luoghi');
 const sub=route?items.length+(items.length===1?' tappa · ':' tappe · ')+days().length+(T.start===T.end?' giorno':' giorni'):daily?(s?.city||T.name)+' · '+count:count;
 const listing=items.map((a,i)=>click('focus:'+i,`<span class="cardindex">${markerLabel(a,i,mapMode)}</span><span class="rowtext"><b>${esc(a.name)}</b><small>${esc(a.subtitle)}${!a.xy||a.approx?' · posizione indicativa':''}</small></span>${photoFor(a)}`,'pointitem '+(i===stopIndex?'picked':''))).join('');
 const daylist=daily?days():route&&s?days().filter(d=>d>=s.start&&d<=s.end):[];
 const hotel=route&&s&&T.books.find(b=>b.type==='hotel'&&b.b&&clean(b.b)===clean(s.city)&&b.date<=s.start&&b.end>=s.end);
 const hotelText=hotel?hotel.name+(isBooked(hotel)?'':' · Da prenotare'):s&&s.start!==s.end?'Nessun hotel':'In giornata';
 const favs=route&&s?allIdeas().filter(i=>nearStop(i,s)).length:0;
 const chips=p&&route&&s?`<div class="placeButtons">${btn(p.action,'Tappa','MapPin','textbtn')+btn('around','Vicino','Compass','textbtn')+btn('cityideas:'+s.id,'Idee · '+favs,'Star','textbtn')}</div>`:'';
 let actions='';
 // In giornata serve la strada: i dettagli si aprono toccando la scheda qui sopra
 const strada=daily&&p?isTransport(p)?portami(p).split('</a>')[0]+'</a>':indicazioni(p.approx?{dove:[p.name,p.place].filter(Boolean).join(' ')}:destinazione(p)):'';
 if(p&&!route)actions=`<div class="placeButtons">${(/dir\//.test(strada)?strada:btn('placeinfo','Dettagli','BookOpen','textbtn'))+btn('around','Vicino','Compass','textbtn')+(near?btn('savemap',saved(p)?'Salvato':'Salva','Star','textbtn'):daily?btn('day:'+day,'Agenda','CalendarDays','textbtn'):btn(p.action,'Programma','Plus','textbtn'))}</div>`;
 const titlebar=`<div class="drawerTitle"><div>${!near&&T.stops.length>1?btn(route?'reframe':'mapview:route','Tutte le città','ChevronLeft','textbtn allcities'+(route?' solovicino':'')):''}<h2>${esc(title)}</h2><small>${esc(sub)}</small></div><div class="inline">${items.length>1?ib('mprev','ChevronLeft','Luogo precedente','icon')+ib('mnext','ChevronRight','Luogo successivo','icon'):''}${near?ib('photolist','LayoutGrid','Elenco e foto','icon ink'):ib(route?'newstop':daily?'newact':'places','Plus',route?'Aggiungi tappa':daily?'Aggiungi attività':'Nuova idea','icon ink')}</div></div>`;
 return titlebar+
 (p?`<div class="focusCard">
 ${click('placeinfo',`${photoFor(p)}<span class="rowtext"><b>${esc(p.name)}</b><small>${esc(p.subtitle)}${!p.xy||p.approx?' · posizione indicativa':''}</small>
 ${route?'<small class="whereSleep '+(!hotel&&s?.start!==s?.end?'missing':'')+'">'+ico('BedDouble',14)+esc(hotelText)+'</small>':''}</span>${ico('ChevronRight',16)}`,'currPoint','aria-label="Dettagli di '+esc(p.name)+'"')}
 ${chips+actions}</div>`:`<div class="noPoints">${daily?'Nessun luogo da segnare in questo giorno.':route?'Aggiungi la prima tappa per disegnare il percorso.':near?'Nessun risultato. Sposta la mappa e ripeti la ricerca.':'Cerca un luogo sulla mappa e salvalo qui.'}${cityIdeas&&mapMode==='ideas'?btn('mapview:ideas','Tutte le idee','Star','textbtn'):''}</div>`)+
 (mapMode==='ideas'?btn('video','Posti da un video','Video','btn subtle full davideo'):'')+
 (daylist.length?'<div class="dateChips">'+daylist.map(d=>click('mapday:'+d,fmt(d,{weekday:'short'})+' '+Number(d.slice(-2)),'daychip '+(daily&&d===day?'chosen':''),'aria-label="'+long(d)+'"')).join('')+'</div>':'')+`<div class="pointlist">${listing}</div>`
}
function saved(p){return allIdeas().some(a=>a.name===p.name&&(a.favorite||String(a.xy)===String(p.xy)))}
function saveIdea(p){
 if(!validXY(p.xy))return toast('Aggiungi prima una posizione.');
 if(saved(p))return toast('Questo luogo è già nelle idee.');
 T.ideas.unshift({id:uid(),name:p.name,xy:p.xy,place:p.desc||p.place||p.subtitle,pic:p.pic,thumb:p.thumb,wiki:p.wiki});
 if(save('Salvato nelle idee',false,false))render()
}
function placeInfo(p){
 if(!p)return;
 selectedPlace=p;
 const direct=indicazioni(p.approx?{dove:[p.name,p.place].filter(Boolean).join(' ')}:destinazione(p));
 const primary=p.s?btn(p.action,'Apri tappa','MapPin','btn ink'):mapMode==='day'&&p.action?btn(p.action,p.booking?'Biglietto':'Modifica',p.booking?'Ticket':'Pencil','btn ink'):mapMode==='ideas'&&p.action?btn(p.action,'Programma','Plus','btn ink'):btn('planplace','Programma','Plus','btn ink');
 const image=photoFor(p),isImage=/sheetphoto|placepic/.test(image);
 const meta=[p.subtitle||p.desc||p.place,p.via&&!p.booking?'Come arrivare · '+p.via:'',p.reserve?'Prenotato · '+p.reserve:'',p.approx?'Posizione indicativa':''].filter(Boolean);
 const placeLink=p.wiki&&/^https:\/\/[a-z]+\.wikipedia\.org\//.test(p.wiki)?'<a href="'+esc(p.wiki)+'" target="_blank" rel="noopener noreferrer">Wikipedia '+ico('ExternalLink',16)+'</a>':'';
 show(p.name,`${isImage?'<div class="dphoto">'+image+'</div>':''}<div class="placeMeta">${meta.map(m=>'<p>'+esc(m)+'</p>').join('')}</div>
 <div class="actions">${direct}${primary}</div>
 <div class="placeOptions">${p.xy?btn('aroundpicked','Cosa c’è vicino','Compass','btn subtle full'):''}
 ${mapMode==='ideas'&&p.action?btn('dropidea:'+stopIndex,'Togli dalle idee','Trash2','btn subtle full'):p.xy&&!p.s?btn('savepicked',saved(p)?'Nelle idee':'Salva nelle idee','Star','btn subtle full'):''}${placeLink}</div>`)
}
function hookupDrawer(){
 const grip=$('.grab');if(!grip)return;moveChip();
 let start=null,height,then,limit,frame=0,delta=0;
 const box=$('.maplayout');
 const presa=$('.drawer');   // si tira dalla maniglia o dal titolo
 presa.onpointerdown=e=>{
   if(!e.target.closest('.grab,.drawerTitle')||e.target.closest('.drawerTitle button'))return;
   start=e.clientY;then=Date.now();height=$('.drawer').offsetHeight;
   limit=box.clientHeight;e.target.closest('.grab,.drawerTitle').setPointerCapture(e.pointerId)
 };
 presa.onpointermove=e=>{
   if(start==null)return;
   delta=start-e.clientY;
   if(frame||Math.abs(delta)<5)return;
   frame=requestAnimationFrame(()=>{
     frame=0;box.style.transition='none';
     box.style.gridTemplateRows='minmax(0,1fr) '+Math.max(76,Math.min(limit*.8,height+delta))+'px'
   })
 };
 const finish=e=>{
   if(start==null)return;
   cancelAnimationFrame(frame);frame=0;
   delta=start-e.clientY;start=null;box.style.transition='';box.style.gridTemplateRows='';
   if(Math.abs(delta)>5&&e.type!=='pointercancel'){
     grip.dataset.drag='1';const h=height+delta;
     const next=Math.abs(delta)/(Date.now()-then+1)>.38?drawer+Math.sign(delta):h<155?0:h>limit*.55?2:1;
     setDrawer(next);setTimeout(()=>{grip.dataset.drag=''},300)
   }
 };
 presa.onpointerup=finish;presa.onpointercancel=finish;
 const c=$('.drawerInner');let down;
 c.addEventListener('touchstart',e=>{down=e.target.closest('.dateChips')||e.touches.length!==1?null:{clientX:e.touches[0].clientX,clientY:e.touches[0].clientY,top:c.scrollTop}},{passive:true});
 c.addEventListener('touchend',e=>{if(!down||Math.abs(c.scrollTop-down.top)>4)return;const dx=e.changedTouches[0].clientX-down.clientX,dy=e.changedTouches[0].clientY-down.clientY;down=null;
 if(Math.abs(dx)<55||Math.abs(dx)<Math.abs(dy)*1.6)return;
 if(drawer===2&&mapMode==='day'){let d=plus(day,-Math.sign(dx));if(d>=T.start&&d<=T.end)chooseMap('day',d);return}
 shiftMap(stopIndex-Math.sign(dx))
 },{passive:true})
}



const distance=(a,b)=>{let r=Math.PI/180,u=Math.sin((b[0]-a[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((b[1]-a[1])*r/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(u)))};
const kmtext=n=>n<1?Math.round(n*1000)+' m':n.toLocaleString('it-IT',{maximumFractionDigits:1})+' km';
const catUI=()=>'<div class="catbuttons">'+Object.entries(kinds).map(([k,a])=>btn('explore:'+k,a[0],a[1],'btn subtle')).join('')+'</div>';
function aroundUI(p){
 if(!mapEngine&&!p?.xy)return;const c=mapEngine?.getCenter()||{};
 around=p&&p.xy?{name:p.name,xy:p.xy}:{name:'questa zona',xy:[c.lat,c.lng]};
 show('Cosa c’è vicino?',`<h3>${esc(around.name)}</h3>${catUI()}<small>Cerco nel viaggio e, se disponibile, online con OpenStreetMap o Wikipedia. La ricerca usa il centro della zona.</small>`)
}
function localPoints(kind,center,radius){
 let list=T.activities.map(a=>{
 const xy=a.xy||geo(a.name);
 return {name:a.name,xy,place:a.place,pic:picIndex(a),kind:a.kind==='food'?(/tè|caff|matcha/i.test(a.name)?'coffee':'food'):a.kind==='shop'?'store':/parco|park|giardino|bambù/i.test(a.name)?'park':a.kind==='visit'||a.kind==='tour'?'sight':'other'}
 });
 const library=[
 ['Osaka','Museo di storia di Osaka',34.6827,135.52,'museum'],['Osaka','Parco del castello',34.6874,135.529,'park'],['Osaka','Mercato Kuromon',34.665,135.506,'food'],
 ['Kyoto','Museo nazionale di Kyoto',34.99,135.773,'museum'],['Kyoto','Parco Maruyama',35.0036,135.7822,'park'],['Kyoto','Museo internazionale del manga',35.0117,135.759,'museum'],
 ['Kyoto','Giardino botanico',35.0499,135.763,'park'],['Kyoto','Torre di Kyoto',34.9875,135.7593,'sight'],
 ['Tokyo','Museo nazionale di Tokyo',35.7188,139.7765,'museum'],['Tokyo','Giardino nazionale di Shinjuku',35.6852,139.71,'park'],['Tokyo','Santuario Meiji',35.6764,139.6993,'sight'],
 ['Milano','Duomo di Milano',45.4641,9.1919,'sight'],['Milano','Parco Sempione',45.472,9.176,'park'],['Parigi','Torre Eiffel',48.8584,2.2945,'sight'],['Parigi','Louvre',48.86,2.3376,'museum']
 ];
 for(const [place,name,x,y,k] of library)list.push({place,name,xy:[x,y],kind:k});
 return list.filter(p=>p.kind===kind&&validXY(p.xy)&&distance(center,p.xy)<=radius)
}
async function publicPlaces(kind,center,rad){
 const [lat,lon]=center;
 const opt={referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7200)};
 if(kind==='sight'){
 const qs=new URLSearchParams({action:'query',generator:'geosearch',ggscoord:lat+'|'+lon,ggsradius:Math.min(10000,Math.round(rad*1000)),ggslimit:24,prop:'coordinates|pageimages|info',inprop:'url',pithumbsize:400,format:'json',origin:'*'});
 const res=await fetch('https://it.wikipedia.org/w/api.php?'+qs,opt);if(!res.ok)throw Error();
 const data=await res.json();
 return Object.values(data.query?.pages||{}).filter(x=>x.coordinates?.length).map(x=>({name:x.title,xy:[x.coordinates[0].lat,x.coordinates[0].lon],thumb:x.thumbnail?.source,wiki:x.fullurl,place:'Wikipedia'}))
 }
 const dx=rad/(111*Math.max(.2,Math.cos(lat*Math.PI/180))),dy=rad/111;
 const bounds=[lon-dx,lat-dy,lon+dx,lat+dy].join(',');
 const tag=kinds[kind][2],chiedi=async u=>{const res=await fetch('https://photon.komoot.io/'+u,opt);if(!res.ok)throw Error();return (await res.json()).features};
 // Prima «cosa c'è qui di questo tipo»; la ricerca per parola trova solo i posti che si chiamano così (nessun konbini si chiama «convenience»).
 // In inglese: dove c'è, il nome è in lettere che sai leggere
 let trovati=await chiedi('reverse?'+new URLSearchParams({lat,lon,radius:Math.min(rad,5),limit:24,osm_tag:tag,lang:'en'})).catch(()=>[]);
 if(!trovati.length)trovati=await chiedi('api/?'+new URLSearchParams({q:tag.split(':')[1],limit:24,lat,lon,bbox:bounds,osm_tag:tag,lang:'en'}));
 return trovati.filter(p=>p.properties.name).map(p=>({name:p.properties.name,place:[p.properties.street,p.properties.city].filter(Boolean).join(' · '),xy:p.geometry.coordinates.slice(0,2).reverse()}))
}
async function explore(kind,again=false){
 // Se la cartina si sta ancora aprendo (o non può), si cerca intorno al primo luogo: il tocco non va perso
 const point=(again?null:around)||(!mapEngine&&mapped().find(p=>validXY(p.xy)));
 if(!point&&!mapEngine)return toast('La mappa si sta ancora aprendo: riprova tra un attimo.');
 const current=mapEngine?.getCenter(),center=point?.xy||[current.lat,current.lng];
 const rad=point?5:Math.min(55,Math.max(1.5,distance(center,[mapEngine.getBounds().getNorth(),current.lng])*1.15));
 const seq=++nearSeq,rows=localPoints(kind,center,rad);
 show(kinds[kind][0],`<div class="searchwait">${ico('Compass',24)}<b>Cerco vicino a ${esc(point?.name||'questa zona')}…</b></div>`);
 const waiting=$('.searchwait');let ok=false;
 try{rows.push(...await publicPlaces(kind,center,rad));ok=true}catch{}
 if(seq!==nearSeq||!waiting?.isConnected||!modal.open)return;
 lastCategory=kind;
 nearby=rows.filter(x=>validXY(x.xy)&&distance(center,x.xy)<=rad)
 .map(x=>({...x,dist:distance(center,x.xy),icon:kinds[kind][1],subtitle:kmtext(distance(center,x.xy))+(x.place?' · '+x.place:'')}))
 .sort((a,b)=>a.dist-b.dist).filter((x,i,l)=>l.findIndex(p=>clean(p.name)===clean(x.name)&&distance(p.xy,x.xy)<.2)===i).slice(0,30);
 if(!nearby.length){
 const ext=`<a class="btn ink" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/${encodeURIComponent(kinds[kind][0])}/@${center[0]},${center[1]},15z">Cerca su Google Maps</a>`;
 return show(kinds[kind][0],'<p>'+(ok?'Nessun risultato in questa zona.':'Fonte online non disponibile e nessun risultato locale.')+' Puoi scegliere un’altra categoria o spostare la mappa.</p>'+catUI()+ext)
 }
 chooseMap('near');if(!ok)toast('Mostro i luoghi disponibili nel viaggio.')
}
function photoList(sort='dist'){
 const list=nearby.map((p,i)=>({...p,i}));if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));if(sort==='photo')list.sort((a,b)=>Number(!!(b.thumb||b.pic!=null))-Number(!!(a.thumb||a.pic!=null)));
 const wiki=list.some(p=>p.wiki);
 show('Luoghi in zona',filters('sortnear',{dist:'Più vicini',photo:'Con foto',name:'A–Z'},sort)+'<div class="exploregrid">'+list.map(p=>click('looknear:'+p.i,photoFor(p)+'<b>'+esc(p.name)+'</b><small>'+esc(p.subtitle)+'</small>','foundtile')).join('')+'</div>'+(wiki?'<small>Foto da Wikimedia Commons. Apri la voce Wikipedia per autore e licenza.</small>':'')+btn('close','Torna alla mappa','Map','btn ink'))
}
// ---- La cartina: una sola (MapLibre), in piano o inclinata in 3D, la stessa per Programma e Mappa.
// Si crea la prima volta e poi si sposta da una pagina all'altra. MapLibre vuole [lng, lat]; i nostri punti sono [lat, lng]
const lngLat=p=>[p[1],p[0]];
let cartina=null,mapTurn=0,treD=false,stileOnline,mapLibrary,mapEvents=[],gruppi=[],alloggi=[];
function libreriaMappa(){
 // Senza WebGL 2 la libreria non dà errore: la mappa resterebbe vuota per sempre
 if(!document.createElement('canvas').getContext('webgl2'))return Promise.reject(Error('WebGL'));
 return mapLibrary??=K.mappa().then(m=>{window.maplibregl=m},e=>{mapLibrary=null;throw e})
}
// Senza rete (o nella copia offline) si disegna l'atlante che abbiamo in casa
const atlante=()=>({version:8,sources:{terra:{type:'geojson',data:EARTH},giappone:{type:'geojson',data:JP}},layers:[
 {id:'mare',type:'background',paint:{'background-color':'#b8d7e6'}},
 ...['terra','giappone'].flatMap(source=>[{id:source,type:'fill',source,paint:{'fill-color':'#f8f2e6'}},{id:source+'-bordo',type:'line',source,paint:{'line-color':'#d2cebd','line-width':.8}}])
]});
// OpenFreeMap "liberty", quella a colori: gratis e senza chiave. Ha già dentro gli edifici in rilievo
function stileCartina(){
 if(navigator.onLine===false)return Promise.resolve(null);
 return stileOnline??=fetch('https://tiles.openfreemap.org/styles/liberty',{signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(stile=>{
 for(const s of stile.layers){
  // Nomi solo in lettere latine: "Osaka" invece di "Osaka 大阪"
  if(JSON.stringify(s.layout?.['text-field']??'').includes('name:latin'))s.layout['text-field']=['coalesce',['get','name:latin'],''];
  // Via cartelli, sensi unici e negozi: i posti li mettiamo noi
  if(/^poi_r|shield|one_way/.test(s.id))s.layout={...s.layout,visibility:'none'}
 }
 return stile
 }).catch(()=>{stileOnline=null;return null})
}
async function prendiCartina(){
 const [stile]=await Promise.all([stileCartina(),libreriaMappa()]);
 // Era partita senza rete e la rete è tornata: si rifà con le strade
 if(cartina?.atlante&&stile){cartina.map.remove();cartina=null}
 if(cartina)return cartina.pronta;   // può essere ancora in costruzione: si aspetta la stessa
 const nodo=document.createElement('div');nodo.className='cartina';$('#geo').prepend(nodo);
 const map=new maplibregl.Map({container:nodo,style:stile||atlante(),center:[14,35],zoom:1,minZoom:1,maxZoom:18.5,maxPitch:70,attributionControl:false,trackResize:false,dragRotate:false,pitchWithRotate:false,touchPitch:false});
 map.touchZoomRotate.disableRotation();map.keyboard.disableRotation();
 const nuova=cartina={map,nodo,atlante:!stile};
 return nuova.pronta=new Promise(ok=>map.once('style.load',ok)).then(()=>{
 map.addSource('giro',{type:'geojson',data:linee([])});map.addSource('steli',{type:'geojson',data:linee([])});
 const linea=(id,source,paint)=>map.addLayer({id,type:'line',source,layout:{'line-cap':'round','line-join':'round'},paint});
 linea('giro-bordo','giro',{'line-color':'#fff','line-width':6,'line-opacity':.88});
 linea('giro','giro',{'line-color':['get','colore'],'line-width':3.3,'line-dasharray':[1.2,2.4]});
 linea('steli','steli',{'line-color':'#202427','line-width':1.75});
 map.addLayer({id:'piedi',type:'circle',source:'steli',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':3,'circle-color':'#242422','circle-stroke-color':'#fff','circle-stroke-width':1.2}});
 return nuova
 })
}
const linee=righe=>({type:'FeatureCollection',features:righe.flatMap(({punti,colore,piede})=>[
 {type:'Feature',properties:{colore:colore||''},geometry:{type:'LineString',coordinates:punti}},
 ...(piede?[{type:'Feature',properties:{},geometry:{type:'Point',coordinates:punti[0]}}]:[])
])});
function segnaposto(xy,classe,html,nome,fai){
 const el=document.createElement('div');el.className=classe;el.innerHTML=html;
 if(fai){
  el.title=nome;el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label',nome);
  el.onclick=e=>{e.stopPropagation();fai()};el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();fai()}}
 }
 return new maplibregl.Marker({element:el}).setLngLat(xy).addTo(mapEngine)
}
function vaiA(xy,zoom,anima=true){
 const dove={center:lngLat(xy),zoom:Math.max(zoom,treD?15.5:0)};
 if(!anima||reduced())return mapEngine.jumpTo(dove);
 return treD?mapEngine.flyTo({...dove,duration:1400}):mapEngine.easeTo({...dove,duration:450})
}
// 3D: la stessa cartina si inclina e si avvicina finché si vedono gli edifici; lì si può anche girare con due dita
function inclina(su){
 const m=mapEngine;if(!m)return toast('La mappa si sta ancora aprendo: riprova tra un attimo.');
 if(su&&cartina.atlante)return toast('Per il 3D serve la connessione.');
 treD=su;const b=$('.tiltbutton');if(b)b.textContent=su?'2D':'3D';
 for(const x of [m.dragRotate,m.touchPitch])su?x.enable():x.disable();
 su?m.touchZoomRotate.enableRotation():m.touchZoomRotate.disableRotation();
 const p=mapped()[stopIndex],anima=!reduced();
 if(su)m.flyTo({center:validXY(p?.xy)?lngLat(p.xy):m.getCenter(),zoom:Math.max(m.getZoom(),15.5),pitch:60,duration:1800,animate:anima});
 else m.easeTo({pitch:0,bearing:0,duration:900,animate:anima})
}

function shiftMap(i,fly=true){
 const items=mapped(); if(!items.length)return;
 stopIndex=(i+items.length)%items.length;
 const p=items[stopIndex],panel=$('.drawerInner');
 tieniFuoco(()=>{panel.innerHTML=sheetHTML()});panel.scrollTop=0;
 if(drawer!==1){drawer=1;$('.maplayout').dataset.height='1'}
 moveChip();markers.forEach((m,j)=>{const el=m?.getElement();if(!el)return;el.style.zIndex=j===stopIndex?3:'';el.classList.toggle('sel',j===stopIndex)});
 if(mapEngine&&validXY(p.xy)&&fly)vaiA(p.xy,Math.max(mapEngine.getZoom(),mapMode==='route'?8:13));
 else if(!p.xy)toast('Aggiungi la posizione nei dettagli del luogo.')
}
function moveChip(){
 const el=$('.daychip.chosen');if(el)el.parentNode.scrollLeft=el.offsetLeft-el.parentNode.offsetLeft-el.parentNode.offsetWidth/2+el.offsetWidth/2
}
function setDrawer(val){
 drawer=Math.max(0,Math.min(val,2));$('.maplayout').dataset.height=String(drawer);$('.drawerInner').scrollTop=0
}
function cleanMap(){
 mapTurn++;mapObserver?.disconnect();mapObserver=null;
 if(mapEngine){
 mapEngine.stop();if(treD)inclina(false);mapEngine.stop();mapEngine.jumpTo({pitch:0,bearing:0});
 for(const [ev,fn] of mapEvents)mapEngine.off(ev,fn);
 [...markers,...gruppi,...alloggi,locationPin].forEach(m=>m?.remove());cartina.nodo.remove()
 }
 mapEngine=null;mapEvents=[];markers=[];gruppi=[];alloggi=[];locationPin=null
}
function boundsFor(map,items,mode,anima=true){
 const path=items.filter(a=>!a.approx).map(a=>a.xy).filter(validXY),box=map.getContainer().parentElement;
 const crop=nav==='map'?Math.max(0,(box.clientHeight-box.parentElement.clientHeight)/2):0,tiny=box.clientHeight-2*crop<270;
 if(!path.length){
 const pt=stopXY(cityAt(day))||geo(T.name)||stopXY(T.stops[0]);
 return map.jumpTo({center:lngLat(pt||[35,14]),zoom:pt?9:1})
 }
 const b=new maplibregl.LngLatBounds();path.forEach(p=>b.extend(lngLat(p)));
 // Sul computer la ricerca è nella barra in alto: sopra i segnaposti basta poco margine
 const alto=nav==='plan'||tiny||innerWidth>860?46:mode==='near'?136:103;
 map.fitBounds(b,{padding:{left:34,right:nav==='plan'?35:60,top:crop+alto,bottom:crop+60},maxZoom:mode==='route'?9:mode==='ideas'?12:14,animate:anima&&!reduced(),duration:600})
}
// La Terra dallo spazio: si vede nei giorni senza luoghi (o in volo, con la rotta) al posto di una cartina vuota.
// Sta sopra la mappa vera: un tocco, una ricerca o uno zoom la tolgono
function globo(div){
 const volo=T.books.find(b=>b.type==='flight'&&(b.date===day||b.end===day));
 const capi=volo?[geo(volo.from)||geo(volo.a),geo(volo.to)||geo(volo.b)]:[],rotta=capi.every(validXY)&&capi.length===2;
 const rad=Math.PI/180,vet=([la,lo])=>[Math.cos(la*rad)*Math.cos(lo*rad),Math.cos(la*rad)*Math.sin(lo*rad),Math.sin(la*rad)];
 const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
 const [va,vb]=rotta?capi.map(vet):[],mezzo=rotta?unit(va.map((x,i)=>x+vb[i])):vet(stopXY(cityAt(day))||geo(T.name)||stopXY(T.stops[0])||[35,14]);
 const la0=Math.asin(mezzo[2]),lo0=Math.atan2(mezzo[1],mezzo[0]),C=500,R=425;
 // [x, y, davanti?] sul foglio da 1000 × 1000, guardando la Terra dal punto di mezzo
 const punto=([x,y,z])=>{
  const e=-x*Math.sin(lo0)+y*Math.cos(lo0),q=x*Math.cos(lo0)+y*Math.sin(lo0);
  return [C+R*e,C-R*(z*Math.cos(la0)-q*Math.sin(la0)),z*Math.sin(la0)+q*Math.cos(la0)>0]
 };
 const tela=document.createElement('canvas');tela.width=tela.height=1000;tela.className='globo';
 tela.setAttribute('role','img');tela.setAttribute('aria-label',rotta?'La Terra dallo spazio, con il volo '+(volo.a||volo.from)+' – '+(volo.b||volo.to):'La Terra vista dallo spazio');
 const g=tela.getContext('2d'),tondo=(r,fill)=>{g.beginPath();g.arc(C,C,r,0,7);g.fillStyle=fill;g.fill()};
 const alone=g.createRadialGradient(C,C,R*.96,C,C,R*1.16);alone.addColorStop(0,'#8fd0ff99');alone.addColorStop(1,'#8fd0ff00');tondo(R*1.16,alone);
 const mare=g.createRadialGradient(380,340,40,C,C,R);mare.addColorStop(0,'#5fb0d6');mare.addColorStop(1,'#1c5f93');tondo(R,mare);
 g.save();g.beginPath();g.arc(C,C,R,0,7);g.clip();
 g.fillStyle='#f3e6c4';g.strokeStyle='#cdbd92';g.lineWidth=1.5;
 for(const {geometry:q} of EARTH.features)for(const poli of q.type==='Polygon'?[q.coordinates]:q.coordinates){
  g.beginPath();let davanti=false;
  for(const anello of poli){
   anello.forEach(([lo,la],i)=>{
    let [x,y,ok]=punto(vet([la,lo]));davanti||=ok;
    // dietro l'orizzonte: il punto si appoggia al bordo
    if(!ok){const k=R*1.03/(Math.hypot(x-C,y-C)||1);x=C+(x-C)*k;y=C+(y-C)*k}
    i?g.lineTo(x,y):g.moveTo(x,y)
   });g.closePath()
  }
  if(davanti){g.fill('evenodd');g.stroke()}
 }
 const ombra=g.createRadialGradient(360,320,R*.45,C,C,R*1.08);ombra.addColorStop(0,'#06122500');ombra.addColorStop(1,'#061225b8');tondo(R,ombra);
 g.restore();
 if(rotta){
  const w=Math.acos(Math.max(-1,Math.min(1,va.reduce((t,x,i)=>t+x*vb[i],0))))||.001;
  g.beginPath();
  for(let i=0;i<=60;i++){
   const t=i/60,p=Math.sin((1-t)*w)/Math.sin(w),q=Math.sin(t*w)/Math.sin(w),su=1+.2*w*Math.sin(Math.PI*t);
   const [x,y]=punto(va.map((v,k)=>(v*p+vb[k]*q)*su));i?g.lineTo(x,y):g.moveTo(x,y)
  }
  g.lineCap='round';g.lineWidth=8;g.setLineDash([4,17]);g.strokeStyle='#fff';g.stroke();g.setLineDash([]);
  g.font='700 38px DM, sans-serif';g.textAlign='center';
  [[va,volo.from||volo.a],[vb,volo.to||volo.b]].forEach(([v,nome])=>{
   const [x,y]=punto(v),l=g.measureText(nome).width+34;
   g.beginPath();g.arc(x,y,15,0,7);g.fillStyle='#eb4424';g.fill();g.lineWidth=5;g.strokeStyle='#fff';g.stroke();
   g.beginPath();g.roundRect(x-l/2,y+30,l,56,15);g.fillStyle='#181c22';g.fill();g.fillStyle='#fff';g.fillText(nome,x,y+71)
  })
 }
 const via=()=>tela.remove();
 tela.onclick=e=>{e.stopPropagation();via()};div.append(tela);return via
}
async function initMap(){
 const div=$('#geo');if(!div||div.clientWidth<1||mapEngine||div.dataset.mode)return;
 const mode=nav==='plan'?'day':mapMode,items=mapped(mode),turno=++mapTurn;div.dataset.mode=mode;
 if(nav==='map')hookupDrawer();
 const togliGlobo=typeof EARTH!=='undefined'&&mode==='day'&&!items.some(p=>validXY(p.xy)&&p.type!=='flight')?globo(div):null;
 let presa;
 try{presa=await prendiCartina()}catch{if(div.isConnected&&!togliGlobo)div.innerHTML='<p class="nomap">La mappa non si apre su questo browser. I luoghi sono nell’elenco.</p>';return}
 if(turno!==mapTurn||!div.isConnected)return;
 const map=mapEngine=presa.map;div.prepend(presa.nodo);map.resize();
 const quando=(ev,fn)=>{map.on(ev,fn);mapEvents.push([ev,fn])};
 nav==='map'?map.scrollZoom.enable():map.scrollZoom.disable();
 let crediti=div.parentElement.querySelector('.credits');if(!crediti){crediti=document.createElement('div');crediti.className='credits';div.append(crediti)}
 crediti.innerHTML=presa.atlante?'Natural Earth':'<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
 boundsFor(map,items,mode,false);
 const path=items.filter(a=>!a.approx&&validXY(a.xy)).map(p=>lngLat(p.xy));
 map.getSource('giro').setData(linee(path.length>1&&!['ideas','near'].includes(mode)?[{punti:path,colore:mode==='route'?'#272625':'#e64726'}]:[]));
 items.forEach((p,i)=>{
 // Un hotel senza indirizzo si segna lo stesso, tratteggiato, in centro città: la posizione è indicativa
 const vago=p.approx&&p.type==='hotel';
 if(!validXY(p.xy)||p.approx&&!vago)return;
 const scelto=i===(nav==='plan'?0:stopIndex),m=markers[i]=segnaposto(lngLat(p.xy),'poi '+(scelto?'sel ':'')+(p.type==='hotel'?'casa ':'')+(vago?'vago':''),'<span class="numlabel">'+markerLabel(p,i,mode)+'</span><span class="pinname">'+esc(p.name)+'</span>',p.name+(vago?' · posizione indicativa':''),()=>nav==='plan'?chooseMap('day',day,i):shiftMap(i));
 if(scelto)m.getElement().style.zIndex=3;
 if(p.s)m.getElement().style.setProperty('--city',stopInk(p.s))
 });
 // Nel viaggio e tra le idee gli hotel compaiono quando ti avvicini alla città
 const case_=mode==='day'?[]:T.books.filter(b=>b.type==='hotel'&&validXY(b.xy)).map(b=>segnaposto(lngLat(b.xy),'poi casa','<span class="numlabel">'+ico('BedDouble',17)+'</span><span class="pinname">'+esc(b.name)+'</span>',b.name,()=>details(b)));
 const mostraCase=()=>case_.forEach(m=>{m.getElement().hidden=map.getZoom()<10});
 if(case_.length){alloggi=case_;quando('zoom',mostraCase);mostraCase()}
 const misura=()=>({x:div.clientWidth,y:div.clientHeight}),lontani=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function separate(){
 gruppi.forEach(g=>g.remove());gruppi=[];
 const occupied=[],groups=[],steli=[],z=map.getZoom()+1,margin=misura();
 markers.forEach((m,i)=>{
 if(!m)return;
 m.getElement().hidden=false;m.setLngLat(lngLat(items[i].xy));
 if(treD)return;
 const real=map.project(lngLat(items[i].xy));let pt=real;
 const hotel=items[i].type==='hotel'; // l'hotel si vede sempre: non entra nei cerchi col numero
 const group=!hotel&&groups.find(g=>!g.hotel&&lontani(g.pt,pt)<(mode==='route'?42:48));
 if(group&&(mode==='route'?z<5.4||items.length>12&&z<10:mode==='day'?z<10||items.length>10&&z<15:z<16)){group.ids.push(i);return}
 groups.push({pt,ids:[i],hotel});
 const collides=pt=>occupied.some(q=>lontani(q,pt)<41);
 if(collides(pt)){
 for(let j=0;j<36;j++){
 const angle=[-1,1,-.75,.75,-.5,.5,-.25,.25,0,-1.25,1.25,2][j%12]*Math.PI/2,rad=47+Math.floor(j/12)*46;
 const pos={x:real.x+Math.cos(angle)*rad,y:real.y+Math.sin(angle)*rad};
 if(!collides(pos)&&pos.x>=22&&pos.x<=margin.x-22&&pos.y>(nav==='plan'?22:82)&&pos.y<margin.y-32&&(pos.y<margin.y-170||pos.x<margin.x-78)){pt=pos;break}
 }
 if(collides(pt))pt={x:real.x,y:real.y+47}
 }
 occupied.push(pt);
 if(lontani(real,pt)>3){const via=map.unproject([pt.x,pt.y]);m.setLngLat(via);steli.push({punti:[lngLat(items[i].xy),via.toArray()],piede:true})}
 });
 map.getSource('steli').setData(linee(steli));
 for(const {ids} of groups){
 if(ids.length<2)continue;
 const b=new maplibregl.LngLatBounds();ids.forEach(i=>{markers[i].getElement().hidden=true;b.extend(lngLat(items[i].xy))});
 const c=b.getCenter();
 gruppi.push(segnaposto(c,'groupPin '+(ids.includes(stopIndex)?'focusPin':''),'<b>'+ids.length+'</b>'+ico('Plus',12),'Ingrandisci · '+ids.map(i=>items[i].name).join(', '),()=>vaiA([c.lat,c.lng],Math.min(16,map.getZoom()+2))))
 }
 positionNames()
 }
 function positionNames(){
 const points=markers.map(m=>m&&!m.getElement().hidden?map.project(m.getLngLat()):null);
 const size=misura(),rects=[];
 const crop=nav==='map'?Math.max(0,(size.y-div.parentElement.clientHeight)/2):0;
 const index=nav==='plan'?0:stopIndex;
 const order=items.map((_,i)=>i).filter(i=>points[i]).sort((a,b)=>a===index?-1:b===index?1:mode==='route'?diff(items[b].s.start,items[b].s.end)-diff(items[a].s.start,items[a].s.end):a-b);
 for(const i of order){
 const t=markers[i].getElement()?.querySelector('.pinname');if(!t)continue;
 const {x,y}=points[i],w=Math.min(158,items[i].name.length*7+18),h=27;
 if(x<0||x>size.x||y<crop||y>size.y-crop){t.hidden=true;continue}
 const approaches=[...(mode==='route'&&y>size.y*.6?[[x,y+41]]:[]),[x,y-41],[x,y+41],[x+26+w/2,y],[x-26-w/2,y],[x-20-w/2,y+22],[x-20-w/2,y-22],[x+20+w/2,y-22],[x+20+w/2,y+22]];
 let fit=false;
 for(const [sx,sy] of approaches){
 let cx=Math.min(size.x-w/2-4,Math.max(w/2+4,sx));
 if(sy<crop+(nav==='plan'?15:78)||sy>size.y-crop-36||(cx+w/2>size.x-60&&sy>size.y-crop-168&&nav==='map')||points.some(q=>q&&Math.abs(q.x-cx)<w/2+22&&Math.abs(q.y-sy)<h/2+20)||rects.some(([rx,ry,rw])=>Math.abs(rx-cx)<(rw+w)/2+5&&Math.abs(ry-sy)<h+4))continue;
 t.style.left=(18+cx-x)+'px';t.style.top=(18+sy-y)+'px';fit=true;rects.push([cx,sy,w]);break
 }
 t.hidden=!fit||mode!=='route'&&i!==index
 }
 }
 // Sull'atlante di casa i nomi delle città li scriviamo noi
 let nomi=[];
 function renderLabels(){
 nomi.forEach(n=>n.remove());nomi=[];gruppi=gruppi.filter(g=>g.getElement().isConnected);
 const taken=markers.filter(Boolean).map(m=>map.project(m.getLngLat())),bounds=map.getBounds();
 for(const [name,xy] of Object.entries({...coords,...CENTERS})){
 if(!bounds.contains(lngLat(xy))||name.length<=3||items.some(a=>a.name===name))continue;
 const pt=map.project(lngLat(xy));if(taken.some(p=>Math.abs(p.x-pt.x)<95&&Math.abs(p.y-pt.y)<42))continue;
 taken.push(pt);const n=segnaposto(lngLat(xy),'geolabel',esc(name));nomi.push(n);gruppi.push(n)
 }}
 let lastZoom=map.getZoom(),lastTilt=treD;
 quando('moveend',()=>{
 if(lastZoom!==map.getZoom()||lastTilt!==treD){lastZoom=map.getZoom();lastTilt=treD;separate()}else positionNames();
 if(presa.atlante)renderLabels()
 });
 separate();if(presa.atlante)renderLabels();
 if(togliGlobo)quando('movestart',togliGlobo);
 if(nav==='map'){
 // Nel viaggio "Tutte le città" serve solo quando qualche tappa è uscita dallo schermo
 if(mode==='route'){const guarda=()=>$('.maplayout')?.classList.toggle('vicino',treD||items.some(p=>validXY(p.xy)&&!map.getBounds().contains(lngLat(p.xy))));quando('moveend',guarda);guarda()}
 quando('click',e=>{if(drawer===2)setDrawer(1);else if(!mapped().length||mapMode==='ideas')placeDetail({name:'Punto sulla mappa',xy:[+e.lngLat.lat.toFixed(5),+e.lngLat.lng.toFixed(5)]})})
 }
 let resizeTimer,prevW=div.clientWidth,prevH=div.clientHeight;
 const observer=new ResizeObserver(()=>{
   clearTimeout(resizeTimer);
   resizeTimer=setTimeout(()=>{
     if(turno!==mapTurn||!div.clientWidth||!div.clientHeight)return;
     if(prevW===div.clientWidth&&prevH===div.clientHeight)return;
     prevW=div.clientWidth;prevH=div.clientHeight;map.resize()
   },85)
 });
 observer.observe(div);
 mapObserver={disconnect(){clearTimeout(resizeTimer);observer.disconnect()}};
 if(found){let p=found;found=null;placeDetail(p)}
}

let selectedPlace=null,locationPin=null;
function placeDetail(p){
 selectedPlace=p;close();if(!p.xy)return;
 if(!mapEngine){if(nav==='map')found=p;return} // la cartina si sta ancora caricando: lo apre lei
 locationPin?.remove();
 vaiA(p.xy,Math.max(mapEngine.getZoom(),12),false);
 mapEngine.panBy([0,-70],{animate:false}); // il fumetto si apre verso l'alto: gli si fa posto sotto la ricerca
 locationPin=segnaposto(lngLat(p.xy),'searchpin',ico('MapPin',25));
 locationPin.setPopup(new maplibregl.Popup({offset:22,maxWidth:'270px'}).setHTML(`<div class="placepopup"><b>${esc(p.name)}</b><small>${esc(p.desc||p.xy.map(n=>n.toFixed(4)).join(', '))}</small><div class="inline">${btn('starplace','Salva','Star','textbtn')+btn('planplace','Programma','Plus','textbtn')}</div>${btn('aroundpicked','Cosa c’è vicino','Compass','textbtn')} ${indicazioni(destinazione(p))}</div>`)).togglePopup()
}
function placeSearch(){around=null;
 show('Cerca sulla mappa',`<input type="search" autofocus id="placeQuery" aria-label="Luogo" placeholder="Luogo, città o coordinate…">${catUI()}<small>Categorie nella zona visibile · Ricerca locale e online</small><div id="foundPlaces"></div>${btn('globalSearch','Cerca online con Photon','Globe','btn ink full')+'<small>La ricerca online invia solo il testo inserito a Photon. Dati © OpenStreetMap.</small>'}`);
 const q=$('#placeQuery'),out=$('#foundPlaces');
 function draw(){
 const name=q.value.trim(),xy=parseCoordinates(name);
 const idx=[...mapped('route'),...mapped('ideas'),...T.activities.map(a=>({...a,xy:a.xy||geo(a.name),subtitle:a.place}))];
 let known=idx.filter(p=>p.xy&&clean(p.name).includes(clean(name))).map(p=>({...p,desc:p.subtitle}));
 let rows=xy?[{name:'Posizione scelta',xy}]:[...known,...(name?locationOptions(name):[])];
 lastResults=[...new Map(rows.map(p=>[p.name,p])).values()].filter(p=>validXY(p.xy)).slice(0,8);
 out.innerHTML=lastResults.map((a,i)=>row('found:'+i,miniPic(picIndex(a),'MapPin','sand'),a.name,a.desc||'Sulla mappa')).join('')||'<small>'+(name?'Nessun risultato locale. ':'')+'Cerca un luogo per nome o inserisci le coordinate.</small>'
 }
 q.oninput=draw;q.onkeydown=e=>{if(e.key==='Enter'){if(lastResults.length)placeDetail(lastResults[0]);else searchWorld()}};draw()
}
async function searchWorld(){
 const query=$('#placeQuery'),v=query.value.trim(),out=$('#foundPlaces');if(!v)return query.focus();
 out.innerHTML='<small>Ricerca in corso…</small>';
 try{let list=await findOnline(v);if(!query.isConnected||query.value.trim()!==v)return;lastResults=list;out.innerHTML=list.map((a,i)=>row('found:'+i,dot('MapPin','blue'),a.name,a.desc)).join('')||'<small>Nessun risultato. Prova con un indirizzo più preciso.</small>'}
 catch{out.innerHTML='<small>Ricerca online non disponibile. Modifica il testo per cercare tra i luoghi disponibili sul dispositivo.</small>'}
}
function locateMe(){
 if(!navigator.geolocation)return toast('Posizione non disponibile su questo dispositivo.');
 navigator.geolocation.getCurrentPosition(p=>{if(nav==='map')placeDetail({name:'La mia posizione',xy:[p.coords.latitude,p.coords.longitude]})},()=>toast('Posizione non disponibile. Verifica i permessi del browser.'),{timeout:10000})
}


// Un percorso se il posto è preciso, se no una ricerca, e il bottone lo dice
const indicazioni=({dove,preciso},testo='Indicazioni',cls='')=>`<a class="${cls}" href="https://www.google.com/maps/${preciso?'dir/?api=1&destination=':'search/?api=1&query='}${encodeURIComponent(dove)}" rel="noopener noreferrer" target="_blank">${ico(preciso?'Navigation':'Search',16)}${preciso?testo:'Cerca '+esc(dove)}</a>`;
const guide=s=>cities.includes(s.city)?notes[cities.indexOf(s.city)]:nights(s)+' · '+range(s.start,s.end);
const euro=x=>x.rate?Math.round(x.value/x.rate*100)/100:0,totalPaid=()=>T.money.filter(x=>x.paid).reduce((a,x)=>a+euro(x),0);
// Divide v centesimi secondo i pesi; i centesimi che avanzano vanno ai primi
function spartisci(v,pesi){
 const tot=pesi.reduce((a,p)=>a+p,0),parti=pesi.map(p=>Math.floor(v*p/tot));
 for(let i=0,resto=v-parti.reduce((a,p)=>a+p,0);resto>0;i++,resto--)parti[i%parti.length]++;
 return parti
}
// Chi ha pagato e a chi spetta, in centesimi di euro: [[persona, centesimi]].
// x.paga e x.quote ci sono solo nelle spese con più pagatori o divise in parti diverse
const inCentesimi=(x,chi)=>{const parti=spartisci(Math.round(euro(x)*100),chi.map(c=>c[1]));return chi.map((c,i)=>[c[0],parti[i]])};
const pagato=x=>inCentesimi(x,x.paga||[[x.who,1]]),spetta=x=>inCentesimi(x,x.quote||x.parts.map(i=>[i,1]));
function balance(){
 const saldi=T.members.map(()=>0);
 for(const x of T.money.filter(x=>x.paid)){for(const [i,c] of pagato(x))saldi[i]+=c;for(const [i,c] of spetta(x))saldi[i]-=c}
 for(const s of T.saldi){const c=Math.round(euro(s)*100);saldi[s.da]+=c;saldi[s.a]-=c}
 return saldi.map(c=>c/100)
}
const CATSPESE={Cibo:['Utensils','#d9481f','#e5714e'],Alloggi:['BedDouble','#2f6fd0','#5b8ee0'],Trasporti:['TrainFront','#1a8f73','#2fa386'],'Attività':['Camera','#9a5bd0','#ab74dc'],Acquisti:['ShoppingBag','#b87a0a','#c08a24'],Altro:['Ellipsis','#cf4a86','#dc6a9c']};
const colori=c=>{const [,l,d]=CATSPESE[c]||CATSPESE.Altro;return `--cl:${l};--cd:${d}`};
const segnoSpesa=c=>`<span class="sp-segno" style="${colori(c)}">${ico((CATSPESE[c]||CATSPESE.Altro)[0],19)}</span>`;
let costMember='all',spVal='EUR',spCat='',spDay='';
const spReset=()=>{costMember='all';spVal='EUR';spCat='';spDay=''};
// La valuta del posto si capisce dai fusi dei biglietti; quelli vecchi non li hanno, ma il Giappone lo riconosciamo dalle città
const VALUTAFUSO={'Asia/Tokyo':'JPY','Asia/Taipei':'TWD','Europe/London':'GBP','Europe/Zurich':'CHF','America/Los_Angeles':'USD','America/New_York':'USD','Asia/Shanghai':'CNY','Asia/Dubai':'AED','Asia/Bangkok':'THB','Australia/Sydney':'AUD'};
const valutaPosto=()=>T.books.map(b=>VALUTAFUSO[b.toZone]).find(Boolean)||([T.name,...T.stops.map(s=>s.city)].some(n=>themeFor(n)==='fuji')?'JPY':undefined);
const valuteViste=()=>['EUR',...new Set([valutaPosto(),...T.money.map(x=>x.cur)].filter(c=>c&&c!=='EUR'&&T.cambi.oggi?.[c]))];
const cifre={},decimali=c=>cifre[c]??=new Intl.NumberFormat('it',{style:'currency',currency:c}).resolvedOptions().maximumFractionDigits;
const arrotonda=(n,c)=>{const u=10**decimali(c);return Math.round(n*u)/u};
// Un importo in euro, scritto nella valuta scelta in cima alla pagina; i totali grandi senza centesimi
const inVista=e=>spVal==='EUR'?e:e*T.cambi.oggi[spVal];
const scrivi=(n,tondo)=>money(tondo&&Math.abs(n)>=1000?Math.round(n):arrotonda(n,spVal),spVal);
// Chi deve a chi, col minor giro di soldi: chi deve di più paga chi deve ricevere di più. [[da, a, centesimi]]
function pagamenti(saldi=balance()){
 const c=saldi.map(v=>Math.round(v*100)),giri=[];
 for(;;){
 const da=c.indexOf(Math.min(...c)),a=c.indexOf(Math.max(...c)),v=Math.min(-c[da],c[a]);
 if(!(v>0))return giri.sort((x,y)=>(y[0]===0||y[1]===0)-(x[0]===0||x[1]===0));
 giri.push([da,a,v]);c[da]+=v;c[a]-=v
 }
}
const quando=x=>!x.data||x.data<T.start?'prima':x.data>T.end?'dopo':x.data;
const nomeQuando=k=>k==='prima'?'Prima di partire':k==='dopo'?'Dopo il viaggio':short(k);
function moneyPage(){
 if(!valuteViste().includes(spVal))spVal='EUR';
 const io=costMember!=='all',soli=presenti().length<2&&T.members.length<2;
 // Quanto pesa una spesa: tutta, o solo la mia parte. Se è già nella valuta scelta non passa dal cambio
 const mia=x=>{const e=Math.round(euro(x)*100),p=io?(spetta(x).find(q=>q[0]===0)?.[1]||0):e;return x.cur===spVal&&e?x.value*p/e:inVista(p/100)};
 const somma=l=>l.reduce((t,x)=>t+mia(x),0);
 const items=T.money.filter(x=>!io||mia(x)>0),pagate=items.filter(x=>x.paid),fatto=somma(pagate),resta=somma(items)-fatto,limite=inVista(T.target*(io?1:presenti().length)),giri=pagamenti();
 const giorni=[],senzaCambio=[...T.money,...T.saldi].filter(x=>!x.rate);for(let d=T.start;d<=T.end;d=plus(d,1))giorni.push(d);
 const filtrate=pagate.filter(x=>!spCat||x.cat===spCat),inViaggio=pagate.filter(x=>giorni.includes(quando(x)));
 // La media conta i giorni già passati, non quelli che devono ancora venire
 const ultimo=[inViaggio.map(x=>x.data).sort().at(-1)||'',during(),oggiLi()>T.end?T.end:''].sort().at(-1),passati=ultimo?diff(T.start,ultimo)+1:0;
 const fatti=[inViaggio.length?['Al giorno',somma(inViaggio)/passati]:null,['Da pagare',resta],soli?null:io?['Hai anticipato',inVista(pagate.reduce((t,x)=>t+(pagato(x).find(p=>p[0]===0)?.[1]||0),0)/100)]:['A testa',fatto/presenti().length]].filter(Boolean);
 const pc=n=>limite?Math.max(0,Math.min(100,n/limite*100)):0;
 // In tanti, prima i conti che ti riguardano; quelli fra gli altri si aprono se servono
 const miei=giri.filter(g=>g[0]===0||g[1]===0),altrui=giri.filter(g=>!miei.includes(g)),giriHTML=f=>altrui.length<3?giri.map(f).join(''):miei.map(f).join('')+`<details class="sp-altrui"><summary>Gli altri conti (${altrui.length})${ico('ChevronDown',18)}</summary>${altrui.map(f).join('')}</details>`;
 const conto=`<article class="coupon sp-conto"><div class="flytop"><span>${ico('Wallet',18)} ${io?'I tuoi conti':'I conti del viaggio'}</span><i>${range(T.start,T.end)}</i></div>
 <div class="sp-body"><div class="sp-speso"><small>Speso finora</small><strong>${scrivi(fatto,true)}</strong>${limite?`<div class="sp-budget" role="img" aria-label="Pagato ${Math.round(fatto/limite*100)}% del budget, da pagare ${Math.round(resta/limite*100)}%"><i style="width:${pc(fatto)}%"></i><i class="sp-impegno" style="width:${Math.min(pc(resta),100-pc(fatto))}%"></i></div>`:''}
 <div class="sp-riga"><span>${!limite?'Quanto pensate di spendere?':fatto+resta>limite?'Oltre il budget di <b>'+scrivi(fatto+resta-limite,true)+'</b>':'Restano <b>'+scrivi(limite-fatto-resta,true)+'</b> su '+scrivi(limite,true)}</span>${btn('budget',limite?'Budget':'Imposta budget','Pencil','textbtn')}</div></div>
 <div class="sp-fatti">${fatti.map(([n,v])=>`<span>${n} <b>${scrivi(v,true)}</b></span>`).join('')}</div></div>
 ${soli?'':giriHTML(([da,a,c])=>`<div class="tearstrip"><span class="sp-debito">${avatar(da||a,34)}<span>${a===0?who(da)+' ti deve':da===0?'Devi a '+who(a):who(da)+' deve a '+who(a)} <b>${scrivi(inVista(c/100))}</b></span></span>${btn('salda:'+da+':'+a,'Salda','HandCoins',a===0||da===0?'btn redbtn':'btn subtle')}</div>`)||(pagate.length?`<div class="tearstrip"><span class="sp-debito">${dot('Check','green',18)}<span>Siete in pari</span></span></div>`:'')}</article>${senzaCambio.length?info('Non conosco il cambio di '+[...new Set(senzaCambio.map(x=>x.cur))].join(' e ')+': '+senzaCambio.map(x=>(x.name||'Rimborso')+' ('+x.value.toLocaleString('it-IT')+' '+x.cur+')').join(', ')+' non '+(senzaCambio.length===1?'entra':'entrano')+' nei totali finché non torna.','CircleAlert'):''}`;
 // Grafico dei giorni: quello che è fuori dal viaggio sta in una colonna sola, all'inizio o alla fine
 const colonne=[...(filtrate.some(x=>quando(x)==='prima')?['prima']:[]),...giorni,...(filtrate.some(x=>quando(x)==='dopo')?['dopo']:[])].map(k=>{const l=filtrate.filter(x=>quando(x)===k);return {k,l,v:somma(l)}});
 const alte=colonne.map(c=>c.v).sort((a,b)=>b-a),max=alte[1]&&alte[0]>alte[1]*2?alte[1]*1.25:alte[0]||1,passo=Math.ceil(colonne.length/9);
 const grafico=!inViaggio.length?'':`<section>${sectionHead('Giorno per giorno')}<div class="card sp-grafico"><div class="sp-colonne ${spDay?'scelto ':''}${colonne.length>26?'tante':''}">${colonne.map(({k,l,v},i)=>click('spday:'+k,`${v>max?`<em>${scrivi(v,true)}</em>`:''}<i style="height:${Math.min(100,v/max*100)}%"></i><span>${i%passo?'':k==='prima'?'prima':k==='dopo'?'dopo':+k.slice(8)}</span>`,(spDay===k?'on ':'')+(v>max?'alta ':'')+(i<colonne.length/4?'inizio':i>colonne.length*.75?'fine':''),`aria-pressed="${spDay===k}" aria-label="${nomeQuando(k)}: ${scrivi(v)}" data-fumetto="${esc(l.length?nomeQuando(k)+' · '+l.slice(0,2).map(x=>x.name).join(', ')+(l.length>2?' +'+(l.length-2):''):'')}" data-quanto="${scrivi(v)}"`)).join('')}</div></div></section>`;
 const perCat=Object.keys(CATSPESE).map(c=>[c,somma(pagate.filter(x=>x.cat===c&&(!spDay||quando(x)===spDay)))]).filter(c=>c[1]>0).sort((a,b)=>b[1]-a[1]);
 const categorie=!perCat.length?'':`<section>${sectionHead('Dove vanno i soldi')}<div class="card">${perCat.map(([c,v])=>click('spcat:'+c,segnoSpesa(c)+`<b>${c}</b><strong>${scrivi(v,true)}</strong><i style="${colori(c)};width:${v/perCat[0][1]*100}%"></i>`,'sp-cat '+(spCat===c?'on':''),`aria-pressed="${spCat===c}"`)).join('')}</div></section>`;
 const chi=x=>{const p=pagato(x);return p.length>1?'Hanno pagato in '+p.length:p[0][0]===0?'Hai pagato tu':'Ha pagato '+who(p[0][0])};
 const come=x=>{const s=spetta(x).filter(q=>q[1]);return s.length===1?s[0][0]===0?'solo tu':'solo '+who(s[0][0]):'in '+s.length+(x.originale&&x.originale.divisione!=='uguale'?', parti diverse':'')};
 const lista=items.filter(x=>(expenseFilter==='all'||x.paid===(expenseFilter==='paid'))&&(!spCat||x.cat===spCat)&&(!spDay||quando(x)===spDay)).sort((a,b)=>b.paid-a.paid||(a.paid?-1:1)*(a.data||'').localeCompare(b.data||''));
 const riga=x=>{const d=x.data?short(x.data).split(' '):['–',''];return click('expense:'+x.id,`<span class="stampDate"><b>${d[0]}</b>${d[1]}</span>${segnoSpesa(x.cat)}<span class="sp-testo"><b>${esc(x.name)}</b><small>${x.paid?chi(x):'<em>Da pagare</em>'}${soli?'':' · '+come(x)}</small></span><span class="sp-soldi"><b>${scrivi(mia(x))}</b>${x.cur!==spVal||io&&!soli?`<small>${io&&!soli?'su ':''}${money(x.value,x.cur)}</small>`:''}</span>`,'sp-mov')};
 return `<header class="pagehead"><div><h1>Spese</h1></div>${btn('newmoney','Spesa','Plus','btn ink')}</header>
 ${soli&&valuteViste().length<2?'':`<div class="sp-comandi">${soli?'':`<div class="modebar" role="group" aria-label="Quali spese">${[['all','Gruppo'],['p0','La mia parte']].map(([k,n])=>click('person:'+k,n,(io?'p0':'all')===k?'current':'',`aria-pressed="${(io?'p0':'all')===k}"`)).join('')}</div>`}${valuteViste().length<2?'':`<div class="modebar" role="group" aria-label="Valuta">${valuteViste().slice(0,4).map(c=>click('spval:'+c,{EUR:'€',JPY:'¥',USD:'$',GBP:'£'}[c]||c,spVal===c?'current':'',`aria-pressed="${spVal===c}" aria-label="${c}"`)).join('')}</div>`}</div>`}
 ${conto}<div class="sp-conti ${grafico||categorie?'':'sp-sola'}"><section>${sectionHead('Movimenti',spCat||spDay?btn('spazzera',[spCat,spDay&&nomeQuando(spDay)].filter(Boolean).join(' · '),'X','textbtn'):'')}${T.money.length?filters('expfilter',{all:'Tutte',paid:'Pagate',planned:'Da pagare'},expenseFilter):''}
 <div class="card">${lista.map(riga).join('')||(T.money.length?empty('Wallet','Niente qui','Nessuna spesa con questi filtri.'):empty('Wallet','Nessuna spesa','Segna la prima: Kippu tiene i conti e ti dice chi deve a chi.',btn('newmoney','Aggiungi una spesa','Plus','btn ink')))}</div>
 ${T.saldi.length?sectionHead('Rimborsi')+'<div class="card">'+T.saldi.map(s=>`<div class="row">${avatar(s.da)}<div class="rowtext"><b>${who(s.da)} → ${who(s.a)}</b><small>${short(s.data)}</small></div><b>${money(s.value,s.cur)}</b>${del('saldi',s.id)}</div>`).join('')+'</div>':''}</section>
 ${grafico||categorie?`<div class="sp-lato">${grafico}${categorie}</div>`:''}</div>`
}
// Passando col mouse su un giorno: quanto e per cosa
document.addEventListener('pointerover',e=>{
 $('.sp-fumetto')?.remove();
 const c=e.target.closest?.('[data-fumetto]');if(!c?.dataset.fumetto||e.pointerType==='touch')return;
 const box=c.closest('.sp-grafico'),r=c.getBoundingClientRect(),q=box.getBoundingClientRect(),f=document.createElement('div');
 f.className='sp-fumetto';f.innerHTML='<b>'+esc(c.dataset.quanto)+'</b>'+esc(c.dataset.fumetto);box.append(f);
 const m=f.offsetWidth/2;f.style.left=Math.max(m+4,Math.min(q.width-m-4,r.x-q.x+r.width/2))+'px';f.style.top=Math.max(8,c.querySelector('i').getBoundingClientRect().y-q.y-f.offsetHeight-6)+'px'
});
const progress=(n,max)=>`<div class="progress"><div style="width:${Math.max(0,Math.min(100,n*100/(max||1)))}%"></div></div>`;
const families={
 id:['Identità','UserRound','#24496d','#dae9f7','Passaporto, carta d’identità o patente'],
 visa:['Visti e permessi','Stamp','#97411d','#ffe5d4','Visto, autorizzazione o permesso'],
 medical:['Salute e assicurazioni','ShieldCheck','#186054','#d5ede4','Polizza, tessera o certificato'],
 stay:['Alloggi','BedDouble','#693992','#eee5ff','Conferma di una struttura'],
 ride:['Trasporti','Plane','#1f579d','#e1eafe','Biglietto o abbonamento'],
 guide:['Guide e mappe','Map','#92601d','#faebbd','Guida o itinerario'],
 misc:['Altri file','Files','#514b55','#e9e7ea','Altro documento']
};
function guessDoc(name){
 const n=clean(name);
 for(const [k,re] of [['id',/passapor|passport|identit|patente|driving licen|id card/],['visa',/visto|permesso|visa|\besta\b|\beta\b|immigraz/],['medical',/salute|assicur|polizz|medic|tessera sanit|vaccin|insuran|sanitar/],['stay',/hotel|allogg|ostello|ryokan|hostel|airbnb|soggiorn/],['ride',/aere|volo|train|treno|bigliett|boarding|imbarco|bus|auto|ferr[oy]|trasport/],['guide',/guid|itinerar|mapp|cartina|percors/]])if(re.test(n))return k;
 return 'misc'
}
function records(){
 const own=T.docs.map(d=>({...d,cat:families[d.cat]?d.cat:guessDoc(d.name+' '+(d.filename||'')),holder:d.holder??'group',action:'doc:'+d.id}));
 const files=T.books.flatMap(b=>(b.files||[]).map(f=>({...f,filename:f.name,cat:families[f.cat]?f.cat:b.type==='hotel'?'stay':isTransport(b)?'ride':'misc',action:'ticket:'+b.id,ref:bookLabel(b)+' · '+short(b.date),priv:false,holder:'ticket'})));
 return own.concat(files)
}
function docMark(k){
 const [,icon,ink,tint]=families[k];
 return `<span class="docMark dm-${k}" style="--dink:${ink};--dtint:${tint}" aria-hidden="true"><i>${ico(icon,22)}</i><em></em><em></em></span>`
}
const ownerName=d=>d.holder==='group'?d.priv?'Per il gruppo':'Gruppo':d.holder==='ticket'?'Biglietto':T.members[+d.holder]||T.members[0];
function docExt(d){
 const kb=Math.max(1,Math.round((d.dimensione||0)/1024));
 return (d.tipo||'file').split('/').pop().toUpperCase().replace('JPEG','JPG')+' · '+(kb<1024?kb+' KB':(kb/1024).toLocaleString('it-IT',{maximumFractionDigits:1})+' MB')
}
function docItem(d){
 const owner=ownerName(d),priv=d.ref?'Allegato · Gruppo':d.priv?'Solo io':'Gruppo';
 const title=d.name.replace(/\.(pdf|jpg|jpeg|png)$/i,'').replace(' · '+owner,'');
 return click(d.action,docMark(d.cat)+`<span class="doccopy"><b>${esc(title||d.name)}</b><span>${esc(d.ref||owner)} · ${esc(docExt(d))}</span><small>${ico(d.ref?'Ticket':d.priv?'LockKeyhole':'Users',14)}${priv}</small></span>${ico('ChevronRight',18)}`,'docitem','aria-label="'+esc(d.name+' · '+families[d.cat][0]+' · '+owner+' · '+priv)+'"')
}
let docKind='all',docFind='',docScope='all';
const textMatch=(text,term)=>{const src=clean(text);return clean(term).split(/\s+/).every(word=>src.includes(word))};
function docList(){
 const all=records();
 let list=all.filter(d=>(docScope==='all'||(docScope==='ticket'?!!d.ref:docScope==='private'?d.priv&&!d.ref:!d.priv))&&textMatch([d.name,d.filename,d.ref,ownerName(d),families[d.cat][0],docExt(d),d.priv?'privato solo io':d.ref?'allegato gruppo':'gruppo'].join(' '),docFind));
 if(!all.length)return empty('Files','Nessun documento','Aggiungi il primo PDF o una foto.',btn('newdoc','Aggiungi documento','Plus','btn ink'));
 const cats=Object.keys(families).filter(k=>all.some(d=>d.cat===k));
 const chips=[['all','Tutti'],...cats.map(k=>[k,families[k][0]])].map(([k,label])=>click('doccat:'+k,esc(label),'typeTab '+(docKind===k?'current':''),'aria-pressed="'+(k===docKind)+'"')).join('');
 const rows=cats.filter(k=>docKind==='all'||k===docKind).map(k=>{
 const match=list.filter(d=>d.cat===k);if(!match.length)return '';
 return `<section class="docshelf"><h2>${esc(families[k][0])} <small>${match.length}</small></h2><div class="card">${match.map(docItem).join('')}</div></section>`
 }).join('');
 return '<div class="typeStrip docTabs">'+chips+'</div><div class="docgrid">'+(rows||empty('Search','Nessun documento trovato','Prova un’altra ricerca o modifica i filtri.',btn('docreset','Azzera filtri','RotateCcw','btn subtle')))+'</div>'
}
// Lo stesso bottone va e torna: solo quelli del gruppo, poi di nuovo tutti
const bottoneGruppo=()=>docScope==='shared'?btn('soloGruppo','Mostra tutti','Files','btn ink'):btn('soloGruppo','Cosa vede il gruppo','Eye','btn subtle');
function docsPage(){
 const n=records().length;
 if(docKind!=='all'&&!records().some(d=>d.cat===docKind))docKind='all';
 return `<header class="walletTitle"><div><h1>Documenti</h1><p>${n} file · ${T.docs.filter(x=>x.priv).length} privati</p></div>${btn('newdoc','Nuovo','Plus','btn ink')}</header>
 ${n?`<div class="findrail"><div class="findfield">${ico('Search',19)}<input type="search" autocomplete="off" id="docfind" aria-label="Cerca tra i documenti" value="${esc(docFind)}" placeholder="Nome, tipo o persona"></div>
 <label class="scope">${ico('ListFilter',18)}<select id="docscope" aria-label="Visibilità dei documenti">${Object.entries({all:'Tutti',private:'Solo io',shared:'Gruppo',ticket:'Allegati'}).map(([k,v])=>'<option value="'+k+'" '+(docScope===k?'selected':'')+'>'+v+'</option>').join('')}</select></label></div>`:''}
 <div id="docresults">${docList()}</div>
 ${n?`<div class="docfooter"><span id="docgruppo">${bottoneGruppo()}</span></div>`:''}
 ${info('I documenti «Solo io» li vedi soltanto tu. Gli altri li vede tutto il gruppo.','LockKeyhole')}`
}
function drawDocs(){
 const slot=$('#docresults');if(!slot)return;
 tieniFuoco(()=>{slot.innerHTML=docList()});
 const chip=slot.querySelector('.current');if(chip)chip.parentElement.scrollLeft=chip.offsetLeft-chip.parentElement.offsetLeft-16
}

const input=(label,name,val='',type='text',attrs='',required=true)=>`<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(val)}" ${type==='text'&&!attrs.includes('maxlength')?'maxlength="100"':''} ${attrs} ${required?'required':''}></label>`;
const dates=(label,name,value,attrs='')=>input(label,name,value,'date',`min="${T.start}" max="${T.end}" ${attrs}`);
const select=(label,name,opts,val,attrs='')=>`<label>${esc(label)}<select name="${name}" ${attrs}>${Object.entries(opts).map(([v,n])=>`<option value="${esc(v)}" ${String(val)===v?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
const cols=(a,b)=>'<div class="cols">'+a+b+'</div>';
const info=(t,i='Info')=>`<div class="hint">${ico(i,19)}<span>${esc(t)}</span></div>`;
const persone=(sempre=[])=>Object.fromEntries(T.members.map((n,i)=>[i,i?n:n+' (tu)']).filter(([i])=>presenti().includes(i)||sempre.includes(i)));
const members=(v,label='Chi ci pensa?',nessuno=false)=>select(label,'who',{...persone([v]),...(nessuno?{no:'Nessuno'}:{})},v??'no');
// Con `campo` l'errore si vede anche accanto al campo, che prende il cursore
const err=(t,campo)=>{
 const e=$('.formerr'),c=t&&campo&&$('#edit')?.elements[campo];if(!e)return t&&toast(t);
 e.textContent=t;if(c?.name){if(c.closest('.altro:not(.su)'))c.closest('.altro').firstElementChild.click();segnaErrore(c,t);c.focus()}
 if(t)e.scrollIntoView({block:'nearest'})
};
function upsert(coll,x,msg){let i=T[coll].findIndex(y=>y.id===x.id);if(i<0)T[coll].push(x);else T[coll][i]=x;save(msg)}
const del=(coll,id)=>id?ib('delete:'+coll+':'+id,'Trash2','Elimina','icon danger'):'';
const options=(a)=>Object.fromEntries(a.map(z=>[z,z.replaceAll('_',' ')]));

// I moduli "di carta": ognuno ha la forma della cosa che crea (biglietto, foglio di calendario, scontrino…)
const campo=(l,n,v='',t='text',attrs='',r=false)=>`<input name="${n}" type="${t}" value="${esc(v||'')}" aria-label="${esc(l)}" ${t==='text'&&!attrs.includes('maxlength')?'maxlength="100"':''} ${attrs} ${r?'required':''} autocomplete="off">`;
const sotto=(l,html)=>`<label><span>${l}</span>${html}</label>`;
const pastiglia=(name,v,html,on,style='')=>`<label class="sp-chip" style="${style}"><input type="radio" name="${name}" value="${esc(v)}" ${on?'checked':''}><span>${html}</span></label>`;
const gruppo=(titolo,html)=>`<div role="group" aria-label="${titolo}"><b class="sp-tit">${titolo}</b><div class="sp-chips">${html}</div></div>`;
const barraTipi=(titolo,voci,attivo)=>`<div class="tipi" role="group" aria-label="${titolo}" style="--n:${voci.length}">${voci.map(([k,i,n])=>`<button type="button" data-k="${k}" aria-pressed="${k===attivo}">${ico(i,23)}${n}</button>`).join('')}</div>`;
// Al posto del bottone "Scegli file" del browser; il nome del file scelto lo scrive submitBox
const allega=(testo,attrs,icona='Upload')=>`<label class="allega">${ico(icona,21)}<span data-testo="${esc(testo)}" aria-live="polite">${esc(testo)}</span><input name="file" type="file" aria-label="${esc(testo)}" ${attrs}></label>`;
const altriDettagli=(html,aperto)=>`<section class="altro ${aperto?'su':''}"><button type="button" aria-expanded="${!!aperto}">Altri dettagli${ico('ChevronDown',20)}</button><div><div>${html}</div></div></section>`;
function modulo(titolo,html,fn,label,extra=''){
 submitBox(titolo,html,(v,fd)=>{
  const manca=[...form.elements].filter(e=>e.willValidate&&!e.checkValidity());
  if(!manca.length)return fn(v,fd);
  for(const e of manca)segnaErrore(e,cheManca(e));
  if(manca.some(e=>e.closest('.altro')))apri(true);
  carta.classList.remove('cambia','scossa');void carta.offsetWidth;if(!reduced())carta.classList.add('scossa');
  // Il riepilogo si legge una volta sola, e ogni voce porta al suo campo
  const e=$('.formerr');e.innerHTML=(manca.length===1?'':'<span>'+manca.length+' campi da sistemare:</span>')+manca.map((_,i)=>`<button type="button">${esc(cheManca(manca[i]))}</button>`).join('');
  [...e.querySelectorAll('button')].forEach((b,i)=>{b.onclick=()=>manca[i].focus()});
  manca[0].focus();manca[0].scrollIntoView({block:'center'})
 },label,extra);
 const form=$('#edit'),carta=form.querySelector('.coupon'),dettagli=form.querySelector('.altro');
 const apri=si=>{dettagli.classList.toggle('su',si);dettagli.firstElementChild.setAttribute('aria-expanded',si)};
 if(dettagli)dettagli.firstElementChild.onclick=()=>apri(!dettagli.classList.contains('su'));
 form.classList.add('prenota');form.noValidate=true;
 form.addEventListener('input',e=>togliErrore(e.target));
 return {form,carta,apri,values:()=>Object.fromEntries(new FormData(form)),
  // Il timbro cade sulla pagina mentre il modulo si chiude: intanto è già salvato, nessuno aspetta l'animazione
  timbra(testo){
   if(reduced())return;
   $('.timbro.volante')?.remove();document.body.insertAdjacentHTML('beforeend',`<div class="timbro volante" aria-hidden="true">${testo}</div>`);
   const t=$('.timbro.volante');setTimeout(()=>t.remove(),750)
  },
  // La barra dei tipi quando cambia solo il colore della carta e non i campi
  tipo(nome){form.querySelector('.tipi').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;form.elements[nome].value=carta.dataset.tipo=b.dataset.k;for(const x of form.querySelectorAll('.tipi button'))x.setAttribute('aria-pressed',x===b)}}}
}
// Che cosa non va in un campo, detto col suo nome
function cheManca(e){
 const nome=(e.getAttribute('aria-label')||e.labels?.[0]?.firstChild?.textContent||'').replace(/ \(.*\)$/,'').trim();
 const v=e.validity;
 return v.valueMissing||v.badInput?(e.type==='file'?'Scegli un file':e.type==='number'?'Scrivi: '+nome.toLowerCase():'Inserisci: '+nome.toLowerCase()):e.title||(v.rangeUnderflow||v.rangeOverflow)&&e.type==='date'?e.title||nome+': scegli un giorno tra '+short(e.min)+' e '+short(e.max):nome+': '+e.validationMessage
}
function segnaErrore(e,testo){
 togliErrore(e);
 const id='err-'+e.name;e.classList.add('manca');e.setAttribute('aria-invalid','true');e.setAttribute('aria-describedby',id);
 e.insertAdjacentHTML('afterend',`<small class="campoerr" id="${id}">${esc(testo)}</small>`)
}
function togliErrore(e){
 if(!e.classList?.contains('manca'))return;
 e.classList.remove('manca');e.removeAttribute('aria-invalid');e.removeAttribute('aria-describedby');$('#err-'+CSS.escape(e.name))?.remove()
}
// Il numero del giorno, come un foglio di calendario che si gira
function sfoglia(d){
 const n=$('#gg');if(!n||!d||n.dataset.d===d)return;
 const gira=!!n.dataset.d;n.dataset.d=d;n.textContent=+d.slice(-2);$('#mm').textContent=fmt(d,{month:'short'});
 if($('#gset'))$('#gset').textContent=cap(fmt(d,{weekday:'long'}));
 if(gira){n.classList.remove('gira');void n.offsetWidth;n.classList.add('gira')}
}

let chosenPos=null;
function locationOptions(v){
 const names=[...new Set([...T.stops.map(x=>x.city),...Object.keys(coords),...stopsData.map(x=>x[0]),...Object.keys(CENTERS)])];
 return names.filter(n=>clean(n).includes(clean(v))).slice(0,7).map(n=>({name:n,xy:T.stops.find(x=>x.city===n)?.xy||geo(n)}))
}
async function findOnline(q,lingua=''){
 const res=await fetch('https://photon.komoot.io/api/?limit=6'+(lingua&&'&lang='+lingua)+'&q='+encodeURIComponent(q),{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8500)});
 if(!res.ok)throw Error();
 return (await res.json()).features.map(p=>({name:p.properties.name,desc:[p.properties.city,p.properties.country].filter(Boolean).join(' · '),xy:p.geometry.coordinates.slice(0,2).reverse()})).filter(p=>p.name&&p.xy.every(x=>Number.isFinite(x)))
}
function locator(x){
 chosenPos=x?.xy||null;
 return `<div class="geoNote"><small id="poshint"></small>${btn('locate','Cerca online','Search','textbtn')}</div><div id="locresults"></div>`
}
// `cosa` dice cosa cercare quando non è il campo stesso (l'hotel si cerca per nome e città), `scrivi` dove tornare se è vuoto
function bindLocation(field,cosa,scrivi){
 const el=$('#edit').elements[field],f=$('#locresults'),hint=$('#poshint');
 const update=()=>{hint.innerHTML=(chosenPos||geo(el.value))?ico('MapPin',14)+' Posizione sulla mappa':cosa?'Non ancora sulla mappa.':el.value?'Cercalo, o scrivi le coordinate.':'Non ancora sulla mappa.'};
 let pending=0;
 function draw(list){
 f.innerHTML=list.map((p,i)=>`<button type="button" class="locpick" data-place="${i}">${ico('MapPin',15)}<span>${esc(p.name)} ${p.desc?'<small>'+esc(p.desc)+'</small>':''}</span></button>`).join('');
 f.onclick=e=>{const p=list[e.target.closest('[data-place]')?.dataset.place];if(p){if(!cosa)el.value=p.name;chosenPos=p.xy;let name=$('#edit').elements.name;if(field==='place'&&!name.value)name.value=p.name;pending++;update();draw([])}}
 }
 el.oninput=()=>{pending++;chosenPos=parseCoordinates(el.value);update();
  const v=el.value.trim();if(chosenPos||v.length<2||geo(v))return draw([]);
  const vicini=[...locationOptions(v),...field==='city'?nomiSimili(v):[]].filter((p,i,l)=>l.findIndex(x=>x.name===p.name)===i).slice(0,3);draw(vicini);
  // Per le città cerca anche i nomi scritti male; se è scritto giusto prende la posizione da solo
  if(field!=='city'||v.length<3)return;
  const mio=pending;clearTimeout(guAttesa);guAttesa=setTimeout(()=>correggi(v).then(l=>{
   if(mio!==pending||!el.isConnected)return;
   const giusto=l.find(p=>clean(p.name)===clean(v)&&p.xy);if(giusto){chosenPos=giusto.xy;update();return draw([])}
   draw([...l.filter(p=>p.xy&&(somiglia(v,p.name)||clean(p.name).startsWith(clean(v)))),...vicini].filter((p,i,l)=>l.findIndex(x=>clean(x.name)===clean(p.name))===i).slice(0,4))
  }).catch(()=>{}),450)};
 update();
 const search=modal.querySelector('[data-do="locate"]');
 if(search)search.onclick=async()=>{
 const q=(cosa?cosa():el.value).trim();if(!q)return (scrivi||el).focus();
 const seq=++pending;f.innerHTML='<small>Ricerca in corso…</small>';
 try{let list=await findOnline(q,cosa?'en':'');if(seq!==pending)return;draw(list);if(!list.length)f.innerHTML='<small>Nessun risultato. Aggiungi la città alla ricerca.</small>'}
 catch{if(seq===pending)f.innerHTML='<small>Ricerca online non disponibile. Prova con la città o con le coordinate.</small>'}
 }
}
function parseCoordinates(v){
 let re=v.trim().match(/^(-?[\d.]+)\s*[,; ]\s*(-?[\d.]+)$/);
 return re&&Math.abs(+re[1])<=85&&Math.abs(+re[2])<=180?[+re[1],+re[2]]:null
}
function stopForm(s){
 const vecchia=!!s?.id;
 const start=s?.start||T.stops.at(-1)?.end||T.start,giorno=(l,n,v)=>campo(l,n,v,'date',`min="${T.start}" max="${T.end}"`,true);
 const {form,values,timbra}=modulo(vecchia?'Modifica tappa':'Aggiungi tappa',`<article class="coupon cartolina"><div class="veduta"><span id="veduta"></span><span id="notti"></span></div>
  <div class="retro"><div>${campo('Città','city',s?.city,'text','class="nome" placeholder="Quale città?"',true)}${locator(s)}</div><div id="bollo"></div></div>
  <div class="mezzi">${sotto('Arrivo',giorno('Arrivo','start',start))}${sotto('Partenza',giorno('Partenza','end',s?.end||T.end))}</div>
  <label class="ingiornata"><input type="checkbox" name="giornata" ${s?.end&&s.start===s.end?'checked':''}> In giornata, senza dormirci</label></article>${vecchia?'<div id="conseguenze"></div>':''}${ambito(s)}`+
  altriDettagli(select('Immagine della tappa','design',{original:'Foto della città, se c’è',trip:'Dalla copertina del viaggio',...designs},s?.design||'original')+select('Motivo del timbro','motif',stampStyles,s?.motif||'auto')),async (v,fd)=>{
 if(!v.city.trim())return err('Scrivi la città.','city');
 if(v.start>v.end)return err('La partenza viene prima dell’arrivo.','end');
 const {giornata:_,porta:__,...dati}=v,porta=new Set(fd.getAll('porta')),passi=vecchia?diff(s.start,v.start):0,date=vecchia&&(s.start!==v.start||s.end!==v.end),annulla=date&&ricordaDate('tappa:'+s.id,v.city.trim()+' spostata al '+range(v.start,v.end));
 for(const a of T.activities)if(porta.has(a.id)){a.date=plus(a.date,passi);T.daysOff=T.daysOff.filter(d=>d!==a.date)}
 let x={...dati,city:v.city.trim(),id:s?.id||uid(),xy:chosenPos||geo(v.city)};
 if(!vecchia)timbra('Si va a '+esc(x.city.slice(0,16)));
 if(vecchia)Object.assign(s,x);else T.stops.push(x);T.stops.sort((a,b)=>a.start.localeCompare(b.start));stopIndex=T.stops.indexOf(vecchia?s:x);mapMode='route';if(date){day=v.start;month=day.slice(0,7)}save('Itinerario aggiornato');if(annulla)annulla();
 if(!vecchia&&nav==='home')$('.cityShelf .cityrail')?.children[stopIndex]?.scrollIntoView({block:'nearest',inline:'center',behavior:reduced()?'instant':'smooth'})
 },vecchia?'Salva':'Aggiungi tappa',del('stops',s?.id));
 bindLocation('city');
 // Cambiando l'arrivo si sposta tutto il soggiorno; «In giornata» tiene i due giorni uguali
 const {start:dal,end:al,giornata:unGiorno}=form.elements;let prima=dal.value;
 const segui=()=>{al.closest('label').hidden=unGiorno.checked;if(unGiorno.checked)al.value=dal.value};
 dal.addEventListener('input',()=>{if(!dal.value)return;if(vecchia||al.value<dal.value)al.value=boundDay(plus(dal.value,Math.max(0,diff(prima,al.value))));prima=dal.value;segui()});
 unGiorno.addEventListener('input',()=>{if(!unGiorno.checked&&al.value===dal.value)al.value=boundDay(plus(dal.value,1));segui()});segui();
 if(vecchia)form.addEventListener('input',e=>{if(['start','end','giornata'].includes(e.target.name))$('#conseguenze').innerHTML=conseguenze(s,dal.value,al.value)});
 let vista='';
 const disegna=()=>{
  const x={...values(),xy:chosenPos||undefined},ok=x.start&&x.end&&x.start<=x.end,foto=stopPic({...x,city:x.city.trim()});
  if(foto!==vista)$('#veduta').innerHTML=vista=foto;
  $('#bollo').innerHTML=travelStamp({...x,start:x.start||T.start});$('#notti').textContent=ok?nights(x):'Controlla le date'
 };
 form.addEventListener('input',disegna);form.addEventListener('click',()=>setTimeout(()=>form.isConnected&&disegna()));disegna()
}
// Che cosa succede spostando una tappa. Le attività si portano dietro solo se lo dici tu: quelle che nominano la città sono già spuntate.
// Gli acquisti restano fermi
function conseguenze(s,dal,al){
 if(!dal||!al||al<dal||dal===s.start&&al===s.end)return '';
 const passi=diff(s.start,dal),mie=T.activities.filter(a=>a.date>=s.start&&a.date<=s.end),dentro=d=>d>=dal&&d<=al;
 const daPortare=passi?mie.filter(a=>withinTrip(plus(a.date,passi))):[],fuori=mie.filter(a=>!dentro(a.date)&&!daPortare.includes(a));
 const sue=a=>clean(a.place+' '+a.name).includes(clean(s.city));
 const libri=T.books.filter(b=>b.date<=s.end&&b.end>=s.start&&[b.a,b.b].some(c=>clean(c)===clean(s.city))),notti=nottiScoperte({...s,start:dal,end:al});
 return `<div class="hint conseguenze"><div><p><s>${range(s.start,s.end)}</s> → <b>${range(dal,al)}</b>, ${nights({start:dal,end:al}).toLowerCase()}</p>
 ${daPortare.length?`<fieldset><legend>Sposto anche queste attività di ${passi>0?'+':'−'}${Math.abs(passi)===1?'1 giorno':Math.abs(passi)+' giorni'}?</legend>${daPortare.map(a=>`<label><input type="checkbox" name="porta" value="${esc(a.id)}" ${sue(a)?'checked':''}> ${esc(a.name)} · ${short(a.date)} → ${short(plus(a.date,passi))}</label>`).join('')}</fieldset>`:''}
 ${fuori.length?`<p>Restano nel loro giorno: ${esc(fuori.map(a=>a.name).join(', '))}.</p>`:''}
 ${libri.length?`<p>Non si spostano, per cambiarle serve chi te le ha vendute: ${esc(libri.map(b=>bookLabel(b)+' ('+range(b.date,b.end)+')').join(', '))}.</p>`:''}
 ${notti.length?`<p>${diceNotti(notti)}.</p>`:''}</div></div>`
}
// In quale piano finisce quello che stai scrivendo
const ambito=x=>T.piani?`<small class="ambito">${ico('Route',14)} ${x?.id&&!x.piano?'È in tutti i piani: la modifica vale solo per «'+esc(T.piani[T.piano])+'»':'Solo in «'+esc(T.piani[T.piano])+'»'}</small>`:'';
// Come ci arrivi: tu scegli il mezzo, il tempo lo stima Kippu dal posto prima. In `via` resta "Mezzi" o "Mezzi · appunto"
const MEZZI={'A piedi':['Footprints','walking'],'Mezzi':['TrainFront','transit'],'Auto o taxi':['Car','driving']};
function leggiVia(via=''){
 const [m,...nota]=(via||'').split(' · ');
 return m in MEZZI?{mezzo:m,nota:nota.join(' · ')}:{mezzo:'',nota:via||''}
}
// shortcut: stima dalla linea d'aria, senza strade né orari veri; per averli serve un servizio di percorsi
function minutiDi(mezzo,p,q){
 const km=distance(p,q)*1.3,citta=Math.min(km,10),fuori=km-citta;
 const m=mezzo==='A piedi'?km/4.5*60:mezzo==='Mezzi'?10+citta/22*60+fuori/60*60:5+citta/22*60+fuori/70*60;
 return m<10?Math.max(1,Math.round(m)):Math.round(m/5)*5
}
const inOre=m=>((m>=60?Math.floor(m/60)+' h ':'')+(m%60||m<60?m%60+' min':'')).trim();
const lontano=(p,q)=>minutiDi('Auto o taxi',p,q)>360;
// Dove sei prima di un'attività: l'ultimo posto del giorno con una posizione, se no l'hotel dove hai dormito
function postoPrima(a){
 if(!a.date||!a.time)return null;
 const prima=scheduleFor(a.date).filter(e=>e.time&&e.time<a.time&&(e.booking||e.id!==a.id)).reverse();
 for(const e of prima){
  if(isTransport(e)){const xy=geo(e.b)||geo(e.to)||stopXY(T.stops.find(s=>s.city===e.b));return validXY(xy)?{nome:e.b||e.to,xy}:null}
  const xy=e.xy||(e.type==='hotel'?geo(e.b):!e.booking&&geo(e.name));
  if(validXY(xy))return {nome:e.type==='hotel'?T.books.find(b=>b.id===e.id).name:e.name,xy}
 }
 const h=hotelAt(plus(a.date,-1)),xy=h&&(h.xy||geo(h.b));
 return validXY(xy)?{nome:h.name,xy}:null
}
const postoDi=a=>[a.xy,geo(a.name),!T.stops.some(s=>s.city===a.place)&&geo(a.place)].find(validXY)||null;
// La riga nel programma
function arrivo(a){
 const {mezzo}=leggiVia(a.via),da=mezzo&&postoPrima(a),qui=postoDi(a);
 return ico(MEZZI[mezzo]?.[0]||(/pied/i.test(a.via)?'Footprints':/\bauto\b/i.test(a.via)?'Car':'TrainFront'),14)+'<span>'+esc(a.via)+(da&&qui&&!lontano(da.xy,qui)?' · circa '+inOre(minutiDi(mezzo,da.xy,qui)):'')+'</span>'
}

// Una attività nuova comincia quando finisce l'ultima di quel giorno
function oraLibera(d){
 const u=T.activities.filter(a=>a.date===d&&a.time).sort((a,b)=>a.time.localeCompare(b.time)).at(-1);if(!u)return '10:00';
 const h=+u.time.slice(0,2)+1;return u.until||(h>23?'':String(h).padStart(2,'0')+u.time.slice(2))
}
function activityForm(x,city){
 const tipo=x?.kind||'visit',giorno=x?.date||day,via=leggiVia(x?.via);
 const {form,timbra,...m}=modulo(x?.id?'Modifica attività':'Nuova attività',`<input type="hidden" name="kind" value="${tipo}">`+barraTipi('Categoria',Object.entries(acts).map(([k,a])=>[k,a[0],a[1]]),tipo)+
  `<article class="coupon giornata" data-tipo="${tipo}"><div class="fascia"><b id="gset"></b><i></i><i></i></div>
  <div class="entryticket"><div class="entrydate"><b id="gg"></b><i id="mm"></i></div><div>${campo('Cosa fai?','name',x?.name,'text','class="nome" placeholder="Cosa fai?"',true)}${campo('Luogo','place',x?.place||city||cityAt(giorno)?.city,'text','placeholder="Indirizzo o posto"')}${locator(x)}</div></div>
  <div class="trio">${sotto('Giorno',campo('Giorno','date',giorno,'date',`min="${T.start}" max="${T.end}"`,true))}${sotto('Dalle',campo('Dalle','time',x?.time??oraLibera(giorno),'time'))}${sotto('Alle',campo('Alle','until',x?.until,'time'))}</div></article>${ambito(x)}`+
  altriDettagli(`<div class="comeci">${gruppo('Come ci arrivi?',Object.entries(MEZZI).map(([k,[i]])=>pastiglia('mezzo',k,ico(i,18)+`<span>${k}<small data-min="${k}"></small></span>`,k===via.mezzo)).join('')+pastiglia('mezzo','','Non so ancora',!via.mezzo))}<small id="tragitto" aria-live="polite"></small></div>`+input('Appunti sul tragitto','nota',via.nota,'text','placeholder="Es. linea 5, scendi a Gion" maxlength="150"',false)+input('Prenotato','reserve',x?.reserve,'text','placeholder="Es. 4 posti"',false),x?.via||x?.reserve),async v=>{
 if(!v.name.trim())return err('Scrivi che cosa fai.','name');
 if(v.until&&!v.time)return err('Metti anche l’ora di inizio.','time');
 if(v.until&&v.time>=v.until)return err('La fine deve venire dopo l’inizio. Se finisce dopo mezzanotte, lascia vuoto «Alle».','until');
 const {mezzo,nota,...dati}=v;dati.via=[mezzo,nota.trim()].filter(Boolean).join(' · ');
 if(!x?.id)timbra('In programma');
 day=v.date;month=day.slice(0,7);T.daysOff=T.daysOff.filter(x=>x!==day);opened='';
 if(nav!=='plan'){ricordaPunto();nav='plan';window.scrollTo(0,0)}
 const id=x?.id||uid();
 if(x?.idea)T.ideas=T.ideas.filter(p=>p.id!==x.idea);
 if(x?.favorite)T.fav=T.fav.filter(p=>p!==x.favorite);
 upsert('activities',{...(x?.id?x:{}),id,...dati,xy:chosenPos},'Programma aggiornato');portaARiga(id)
 },x?.id?'Salva':'Aggiungi al programma',del('activities',x?.id));
 bindLocation('place');m.tipo('kind');
 const {date,place}=form.elements;
 const segui=()=>{
  sfoglia(date.value);
  const v={...m.values(),id:x?.id,xy:chosenPos},da=postoPrima(v),qui=postoDi(v),ok=da&&qui&&!lontano(da.xy,qui);
  for(const e of form.querySelectorAll('[data-min]'))e.textContent=ok?'circa '+inOre(minutiDi(e.dataset.min,da.xy,qui)):'';
  $('#tragitto').innerHTML=!v.time?'Metti l’ora di inizio e ti dico quanto ci vuole.':!qui?'Scegli il luogo con “Cerca online” e ti dico quanto ci vuole.':!da?'Prima di questa attività non c’è un posto da cui partire.':!ok?'È troppo lontano da '+esc(da.nome)+' per una stima.':
   'Partendo da <b>'+esc(da.nome)+'</b>. È una stima.'+(!v.mezzo?'':` <a href="https://www.google.com/maps/dir/?api=1&origin=${da.xy}&destination=${qui}&travelmode=${MEZZI[v.mezzo][1]}" rel="noopener noreferrer" target="_blank">Percorso preciso</a>`)
 };
 // Anche dopo un tocco: scegliere un risultato della ricerca cambia la posizione senza scrivere nei campi
 form.addEventListener('input',segui);form.addEventListener('click',()=>setTimeout(()=>form.isConnected&&segui()));segui();
 let from=cityAt(date.value)?.city||'';
 date.onchange=()=>{
   if(!withinTrip(date.value))return;
   const to=cityAt(date.value)?.city||'';
   if(!chosenPos&&place.value===from){place.value=to;place.oninput();segui()}
   from=to
 }
}


function bookingDraft(b,values,oldType,xy){
 const x={...b,...values,booked:values.booked==='on'};
 if(oldType==='hotel')x.xy=xy;
 if(x.type==='hotel'&&withinTrip(x.date)&&(!x.end||x.end<=x.date)&&T.start!==T.end){
   if(x.date===T.end)x.date=plus(x.date,-1);
   x.end=plus(x.date,1)
 }
 return x
}
// Il fuso di una città o di un aeroporto: prima i voli già salvati nel viaggio, poi questo elenco dei più comuni.
// Le sigle degli altri aeroporti le conosce AEROPORTI.
// shortcut: le città senza sigla sono un elenco corto scritto a mano, se non c'è si sceglie in "Altri dettagli"
const FUSI={
 'Europe/Rome':'mxp,lin,bgy,fco,cia,vce,tsf,nap,cta,pmo,bri,bds,blq,trn,psa,flr,vrn,cag,olb,goa,milano,malpensa,bergamo,roma,venezia,napoli,catania,palermo,bari,bologna,torino,pisa,firenze,verona,cagliari,genova',
 'Asia/Tokyo':'nrt,hnd,kix,itm,ngo,cts,fuk,oka,hij,sapporo,fukuoka,hiroshima,okinawa,nara,kobe,nikko,kanazawa,takayama',
 'Asia/Taipei':'tpe,tsa,khh,taipei,taiwan','Europe/London':'lhr,lgw,stn,ltn,man,edi,londra,london,edimburgo,manchester',
 'Europe/Paris':'cdg,ory,bva,nce,lys,mrs,parigi,paris,nizza,lione,marsiglia','Europe/Zurich':'zrh,gva,zurigo,ginevra,lugano,berna',
 'Europe/Madrid':'mad,bcn,agp,vlc,svq,pmi,madrid,barcellona,malaga,valencia,siviglia','Europe/Lisbon':'lis,opo,lisbona,porto',
 'Europe/Berlin':'ber,muc,fra,ham,cgn,berlino,monaco di baviera,francoforte,amburgo','Europe/Amsterdam':'ams,amsterdam','Europe/Brussels':'bru,crl,bruxelles',
 'Europe/Vienna':'vie,vienna','Europe/Prague':'prg,praga','Europe/Athens':'ath,skg,jtr,atene,salonicco,santorini','Europe/Istanbul':'ist,saw,istanbul',
 'America/New_York':'jfk,ewr,lga,mia,bos,iad,new york,miami,boston,washington','America/Los_Angeles':'lax,sfo,las,sea,los angeles,san francisco,las vegas,seattle','America/Chicago':'ord,chicago',
 'Asia/Dubai':'dxb,auh,dubai,abu dhabi','Asia/Qatar':'doh,doha','Asia/Hong_Kong':'hkg,hong kong','Asia/Singapore':'sin,singapore','Asia/Seoul':'icn,gmp,seul,seoul',
 'Asia/Shanghai':'pvg,pek,pkx,sha,shanghai,pechino','Asia/Bangkok':'bkk,dmk,hkt,bangkok,phuket','Australia/Sydney':'syd,sydney','Africa/Cairo':'cai,cairo,il cairo','Africa/Casablanca':'cmn,rak,marrakech,casablanca'};
function fusoDi(...luoghi){return unaVolta('fuso'+luoghi.join('\n'),()=>trovaFuso(luoghi))}
function trovaFuso(luoghi){
 for(const l of luoghi.map(clean).filter(Boolean)){
   const v=T.books.filter(b=>b.type==='flight'&&!b.senzaFuso),da=v.find(b=>[b.from,b.a].some(x=>clean(x)===l)),a=v.find(b=>[b.to,b.b].some(x=>clean(x)===l));
   const z=da?.zone||a?.toZone||Object.keys(FUSI).find(k=>FUSI[k].split(',').includes(l))||(l.length===3&&aeroporto(l)?.[1])||(themeFor(l)==='fuji'?'Asia/Tokyo':'');
   if(z)return z
 }
}
// Il primo giorno in cui l'arrivo viene dopo la partenza: un volo di notte arriva da solo il giorno dopo
const giornoArrivo=x=>[0,1].map(n=>plus(x.date,n)).find(d=>instant(d,x.arr,x.toZone)>instant(x.date,x.dep,x.zone))||x.date;
const nomeFuso=z=>new Intl.DateTimeFormat('it-IT',{timeZone:z,timeZoneName:'longGeneric'}).formatToParts(dt(T.start)).find(p=>p.type==='timeZoneName').value.replace(/^ora (standard )?(dell[’']|della |del |di )?/i,'');
const aereo='<svg viewBox="33 5 46 44" aria-hidden="true"><path fill="currentColor" d="M77 27c0-2-4-3-7-3l-12-1L47 7h-5l6 17-11 1-4-5h-3l2 8-2 7h3l4-5 11 1-6 16h5l11-16 12-1c3 0 7-1 7-3"/></svg>';
// Il modulo ha la forma del biglietto che salverà
function bookingForm(b={},kind='flight',cambia=false){
 const typ=b.type||kind,transport=['flight','train','car','bus'].includes(typ),hotel=typ==='hotel',fl=typ==='flight',strada=typ==='car'||typ==='bus';
 const date=b.date||(hotel&&day===T.end&&T.start<T.end?plus(day,-1):boundDay(day));
 const z=T.books.filter(x=>x.type==='flight'&&!x.senzaFuso&&x.id!==b.id&&x.date<=date).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.toZone||(themeFor(T.name)==='fuji'&&!fl?'Asia/Tokyo':'Europe/Rome');
 // Quello che Kippu propone da solo finché non lo tocchi tu
 const auto=new Set(b.zone&&!b.senzaFuso?[]:['zone','toZone']);
 if((!b.id||b.senzaFuso)&&(!b.end||!hotel&&b.end===date))auto.add('end');
 if(typ==='other'&&!b.arr)auto.add('arr');
 const giorno=(l,n,v)=>campo(l,n,v,'date',`min="${fl?plus(T.start,-1):T.start}" max="${n==='end'&&!hotel?plus(T.end,1):T.end}"`,true);
 const ora=(l,n)=>campo(l,n,b[n]||(hotel?{dep:'15:00',arr:'10:00'}[n]:''),'time','',true);
 const g1=giorno(hotel?'Check-in':'Giorno','date',date),g2=giorno(hotel?'Check-out':'Giorno di arrivo','end',b.end||(hotel&&date<T.end?plus(date,1):date));
 const fuso=(l,n)=>select(l,n,options(zones),b[n]&&!b.senzaFuso?b[n]:z);
 const corpo=fl?`<div class="flytop scuro">${ico('Plane',19)}${campo('Compagnia aerea','name',b.name,'text','placeholder="Compagnia"')}${campo('Numero del volo','number',b.number,'text','placeholder="N. volo"')}</div>
  <datalist id="sigle-from"></datalist><datalist id="sigle-to"></datalist><div class="flyroute"><div>${campo('Sigla dell’aeroporto di partenza','from',b.from,'text','list="sigle-from" class="sigla" pattern="[A-Za-z]{3}" title="La sigla dell’aeroporto ha 3 lettere, per esempio MXP" maxlength="3" autocapitalize="characters" placeholder="Sigla"')}${campo('Città di partenza','a',b.a,'text','data-citta placeholder="Milano"',true)}</div>
  <div><div class="volo"><i></i>${aereo}<i></i></div><div id="dur" class="durata"></div></div>
  <div>${campo('Sigla dell’aeroporto di arrivo','to',b.to,'text','list="sigle-to" class="sigla" pattern="[A-Za-z]{3}" title="La sigla dell’aeroporto ha 3 lettere, per esempio KIX" maxlength="3" autocapitalize="characters" placeholder="Sigla"')}${campo('Città di arrivo','b',b.b,'text','data-citta placeholder="Osaka"',true)}</div></div>
  <div class="volodate"><div>${sotto('Parte il',g1)}${sotto('Ora locale',ora('Ora di partenza','dep'))}</div><div>${sotto('Arriva il',g2)}${sotto('Ora locale',ora('Ora di arrivo','arr'))}</div></div><button type="button" class="fusi" id="fusi"></button>`
 :typ==='train'?`<div class="binario">${campo('Nome del treno (facoltativo)','name',b.name,'text','placeholder="Nome treno"')}${railArt}</div>
  <div class="fermate"><div><i></i>${campo('Stazione o città di partenza','a',b.a,'text','placeholder="Da dove parti"',true)}${ora('Ora di partenza','dep')}</div><div><i></i>${campo('Stazione o città di arrivo','b',b.b,'text','placeholder="Dove arrivi"',true)}${ora('Ora di arrivo','arr')}</div><div><span></span>${g1}<small id="dur"></small></div></div>`
 :hotel?`<div class="innhead"><div class="innwords">${campo('Nome dell’hotel','name',b.name,'text','class="nome" placeholder="Nome dell’hotel"',true)}${campo('Città','b',b.b,'text','data-citta placeholder="Città"',true)}<span id="notti"></span></div>${innArt({name:b.name||'Hotel'})}</div>
  <div class="trovahotel">${locator(b)}</div><div class="stayperiod"><span>${sotto('Check-in',g1)}</span><span>${sotto('Check-out',g2)}</span></div>`
 :strada?`<div class="roadtop scuro">${ico(types[typ][0],21)}${campo(typ==='car'?'Noleggio (facoltativo)':'Compagnia (facoltativa)','name',b.name,'text',`placeholder="${typ==='car'?'Noleggio (facoltativo)':'Compagnia (facoltativa)'}"`)}</div>
  <div class="tratto">${sotto('Da',campo('Da','a',b.a,'text','data-citta placeholder="Partenza"',true))}<div class="corsia">${ico(types[typ][0],25)}</div>${sotto('A',campo('A','b',b.b,'text','data-citta placeholder="Arrivo"',true))}</div>
  <div class="trio">${sotto('Giorno',g1)}${sotto('Parte',ora('Ora di partenza','dep'))}${sotto('Arriva',ora('Ora di arrivo','arr'))}<small id="dur"></small></div>`
 :`<div class="entryticket"><div class="entrydate"><b id="gg"></b><i id="mm"></i></div><div>${campo('Che cosa','name',b.name,'text','placeholder="Museo, spettacolo, tour…"',true)}${campo('Città','b',b.b,'text','data-citta placeholder="Città"',true)}<div class="mezzi">${g1}${ora('Ora','dep')}</div></div></div>`;
 const altro=(typ==='train'?input('Carrozza e posto','seat',b.seat,'text','placeholder="Es. Carrozza 7, posto 12A"',false):'')+
  (fl?input('Scalo','via',b.via,'text','',false):hotel?sotto('Check-in dalle',ora('Check-in dalle','dep'))+sotto('Check-out entro',ora('Check-out entro','arr'))+input('Zona o indirizzo','area',b.area,'text','placeholder="Se il nome non basta a trovarlo"',false):sotto(transport?'Giorno di arrivo':'Finisce il',g2)+(typ==='other'?sotto('Finisce alle',campo('Finisce alle','arr',b.arr,'time','',true)):''))+
  (transport?fuso('Fuso di partenza','zone')+fuso('Fuso di arrivo','toZone'):fuso('Fuso orario','zone'))+
  (hotel||typ==='other'?input('Nome e indirizzo nella lingua del posto (per il taxi)','locale',b.locale,'text','maxlength="300" placeholder="Es. 大阪府大阪市中央区…"',false):'')+input('Link alla prenotazione','url',b.url,'url','placeholder="https://…" maxlength="500"',false)+'<label>Note<textarea name="note" rows="4" maxlength="1000">\n'+esc(b.note)+'</textarea></label>';
 const aperto=!!(b.seat||b.via||b.url||b.note||b.locale||!hotel&&!fl&&!auto.has('end')&&b.end>date);
 const html=`<input type="hidden" name="type" value="${typ}">`+barraTipi('Tipo di biglietto',['flight','hotel','train','car','bus','other'].map(k=>[k,...types[k]]),typ)+
  (b.id||b.letta!=null?'':click('import',ico('ScanText',23)+'<span><b>Hai la mail o il biglietto?</b><small>Lo legge Kippu e compila tutto</small></span>','leggi'))+
  `<article class="coupon coupon-${typ} ${cambia?'cambia':''}">${corpo}<div class="tearstrip">${campo('Codice prenotazione','code',b.code,'text','class="cod" placeholder="Codice (facoltativo)"')}<label class="pren"><input name="booked" type="checkbox" ${b.booked===false?'':'checked'}><span class="minicheck"><svg viewBox="0 0 18 18" aria-hidden="true"><path pathLength="1" d="M3 9.5 7 13 15 5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Prenotato</label></div></article>`+
  (!T.piani?'':b.id&&!b.piano?`<small class="ambito">${ico('Route',14)} È in tutti i piani${isBooked(b)?': cambia in tutti':''}</small>`:gruppo('In quali piani?',pastiglia('ambito','tutti','Tutti i piani',b.booked!==false)+pastiglia('ambito','solo','Solo «'+esc(T.piani[T.piano])+'»',b.booked===false)))+altriDettagli(altro,aperto);
 const {form,carta:coupon,apri,values,timbra}=modulo(b.id?'Modifica biglietto':'Nuovo biglietto',html,async v=>{
  const {ambito,...campi}=v,x={...b,...campi,senzaFuso:false,booked:v.booked==='on',id:b.id||uid(),stop:b.stop||'',from:v.from?.toUpperCase()||'',to:v.to?.toUpperCase()||''};
  if(!transport)x.toZone=x.zone;
  if(hotel&&x.end<=x.date)return err('Il check-out deve venire almeno un giorno dopo il check-in.','end');
  for(const [g,o,z,campo] of [[x.date,x.dep,x.zone,'dep'],[x.end,x.arr,x.toZone,'arr']])if(o&&!K.tempo.esiste(g,o,z))return apri(true),err('Alle '+o+' di '+short(g)+' l’orologio salta avanti di un’ora: quell’orario non esiste. Controlla il biglietto.',campo);
  if(!(instant(x.date,x.dep,x.zone)<instant(x.end,x.arr,x.toZone)))return apri(true),err('L’arrivo deve venire dopo la partenza: controlla date, orari e fusi.','arr');
  if(!fl){delete x.number;delete x.via}
  if(typ!=='train')delete x.seat;
  if(!transport)delete x.a;
  if(hotel)x.xy=chosenPos||geo(x.area);else{delete x.xy;delete x.area}
  if(x.url&&!safeLink(x.url))return err('Il link deve cominciare con https://','url');
  if(!x.name.trim()){if(!transport)return err('Scrivi che cosa hai prenotato.','name');x.name=fl?'Volo':(types[typ][1]+' '+x.a.trim()+' → '+x.b.trim()).slice(0,100)}
  timbra(x.booked?'Prenotato':'Da prenotare');
  bookFilter='all';query=freshQuery();delete x.letta;if(ambito==='tutti')perTutti(x);upsert('books',x,'Biglietto salvato');
  if(b.letta!=null)letta(b.letta,x)
 },'Salva biglietto',del('books',b.id));
 const el=form.elements,dirty=new Set();
 // Con l'indirizzo scritto a mano cerca quello, se no il nome dell'hotel e la città
 if(hotel)bindLocation('area',()=>dirty.has('area')&&el.area.value.trim()||[el.name.value,el.b.value].map(s=>s.trim()).filter(Boolean).join(' '),el.name);
 form.querySelector('.tipi').onclick=e=>{
  const k=e.target.closest('[data-k]')?.dataset.k;if(!k||k===typ)return;
  const next=bookingDraft(b,{...values(),type:k},typ,chosenPos),aTerra=t=>['train','car','bus'].includes(t);
  // Le proposte si rifanno per il tipo nuovo, quello che hai scritto tu resta
  for(const n of auto)delete next[n];
  if(auto.has('zone'))delete next.senzaFuso;else next.senzaFuso=false;
  if(!b.id&&(hotel||k==='hotel')){delete next.dep;delete next.arr}
  if(hotel&&!b.id&&!dirty.has('end'))delete next.end;
  if(!b.id&&!(aTerra(typ)&&aTerra(k)))next.name='';
  const y=modal.scrollTop;bookingForm(bookingDraft(next,{booked:next.booked?'on':''},k,next.xy),k,true);modal.scrollTop=y;modal.querySelector(`.tipi [data-k="${k}"]`)?.focus({preventScroll:true})
 };
 let previousDate=date;
 function segui(nome){
  const start=el.date.value;
  if(nome==='date'&&withinTrip(start)&&!auto.has('end')){
   if(!el.end.value||el.end.value<start||(hotel&&el.end.value===start)||(!hotel&&el.end.value===previousDate))el.end.value=boundDay(plus(start,el.end.value?Math.max(hotel?1:0,diff(previousDate,el.end.value)):hotel?1:0))
  }
  if(nome==='date')previousDate=start;
  // Dalla sigla dell'aeroporto si sa anche la città, finché non la scrivi tu
  if(fl&&(nome==='from'||nome==='to')){const c=el[nome==='from'?'a':'b'];if(cittaDi(el[nome].value)&&!dirty.has(c.name))c.value=cittaDi(el[nome].value)}
  // E dalla città la sigla: se gli aeroporti sono più d'uno, si scelgono da un elenco
 if(fl&&(nome==='a'||nome==='b')){
  const s=el[nome==='a'?'from':'to'],l=sigleDi(el[nome].value);
  if(!dirty.has(s.name))s.value=l.length===1?l[0]:'';
  $('#sigle-'+s.name).innerHTML=l.map(k=>`<option value="${k}">`).join('')
 }
 if(auto.has('zone')&&(fl||transport||nome==='b'||!nome)){
   const v=values(),da=fusoDi(v.from,v.a),a=fusoDi(v.to,v.b);
   if(!transport)el.zone.value=a||z;else{el.zone.value=da||(fl?z:a||z);if(auto.has('toZone'))el.toZone.value=a||(fl?z:da||z)}
  }
  if(auto.has('arr')&&el.dep.value){const h=+el.dep.value.slice(0,2)+2;el.arr.value=h>23?'23:59':String(h).padStart(2,'0')+el.dep.value.slice(2)}
  if(!hotel&&auto.has('end')&&start)el.end.value=el.dep.value&&el.arr.value?giornoArrivo({toZone:el.zone.value,...values()}):start;
  disegna()
 }
 function disegna(){
  const x={toZone:el.zone.value,...values()},testi=[...coupon.querySelectorAll('input[required]')].filter(e=>e.type!=='date');
  coupon.style.setProperty('--p',testi.filter(e=>e.value.trim()).length/testi.length);
  coupon.querySelectorAll('.fermate>div').forEach(d=>d.classList.toggle('ok',[...d.querySelectorAll('input')].every(e=>e.value)));
  const dur=$('#dur');
  if(dur){const ok=x.date&&x.end&&x.dep&&x.arr,m=ok&&instant(x.end,x.arr,x.toZone)>instant(x.date,x.dep,x.zone);dur.textContent=!ok?'':m?duration(x)+(!fl&&x.end!==x.date?' · arrivi il '+short(x.end):''):'Controlla le ore'}
  if(hotel)$('#notti').textContent=x.date&&x.end>x.date?stayLength(x):'';
  if(fl)$('#fusi').textContent='Ora locale: '+(x.zone===x.toZone?nomeFuso(x.zone):nomeFuso(x.zone)+' → '+nomeFuso(x.toZone))+' · Cambia';
  sfoglia(x.date)
 }
 if(fl)$('#fusi').onclick=()=>{apri(true);el.zone.focus()};
 // Un acquisto vero di solito vale per tutti i piani: la proposta segue «Prenotato» finché non scegli tu
 if(el.ambito)form.addEventListener('input',e=>{if(e.target.name==='booked'&&!dirty.has('ambito'))el.ambito.value=el.booked.checked?'tutti':'solo'});
 form.addEventListener('input',e=>{const n=e.target.name;dirty.add(n);auto.delete(n);if(n==='zone')auto.delete('toZone');segui(n)});
 segui()
}
const numero=v=>+String(v??'').replace(',','.')||0;
// Quanto tocca a ognuno, nella valuta della spesa. pesi: [[persona, numero]] → {quote:[[persona, importo]]} oppure {no: cosa non torna}.
// Le stesse regole di server/src/conti.ts, che ricontrolla tutto quando salva
function dividi(v,cur,modo,pesi){
 const u=10**decimali(cur),vivi=pesi.filter(p=>p[1]>0),tot=vivi.reduce((a,p)=>a+p[1],0),manca=v-tot;
 if(pesi.some(p=>p[1]<0))return {no:'I numeri non possono essere negativi.'};
 if(modo==='importi'&&Math.abs(manca)>=.5/u)return {no:(manca>0?'Mancano ':'Sono di troppo ')+money(arrotonda(Math.abs(manca),cur),cur)};
 if(modo==='percentuali'&&Math.abs(tot-100)>.001)return {no:(tot<100?'Manca il ':'È di troppo il ')+Math.abs(100-tot).toLocaleString('it-IT',{maximumFractionDigits:2})+'%'};
 if(!vivi.length)return {no:'Scegli almeno una persona.'};
 if(modo==='importi')return {quote:vivi};
 const parti=spartisci(Math.round(v*u),vivi.map(p=>p[1]));
 return {quote:vivi.map((p,i)=>[p[0],parti[i]/u])}
}
function moneyForm(x){
 const id=x?.id,tutti=[...new Set([...presenti(),...(x?[...x.parts,...pagato(x).map(p=>p[0])]:[])])].filter(i=>i>=0),soli=tutti.length<2;
 const cur0=x?.cur||[...T.money].reverse().find(m=>T.cambi.oggi?.[m.cur])?.cur||(during()&&T.cambi.oggi?.[valutaPosto()]?valutaPosto():'EUR');
 const modo0=x?.originale?.divisione||'uguale',valore=i=>{const u=T.people[i]?.uid,q=x?.originale?.quote.find(q=>q.uid===u);return q?q.valore:x?.quote?.find(q=>q[0]===i)?.[1]??0};
 const chi0=!x?'0':!x.paid?'no':x.paga?.length>1?'piu':String(x.paga?.[0][0]??x.who);
 const numeri=(nome,i,v,label)=>`<input name="${nome+i}" type="number" inputmode="decimal" min="0" step="any" value="${v}" aria-label="${label} ${esc(T.members[i])}">`;
 const {timbra}=modulo(x?'Modifica spesa':'Nuova spesa',`<article class="coupon scontrino"><label class="sp-tit" for="quanto">Quanto?</label><div class="sp-cifra"><input id="quanto" name="value" type="number" inputmode="decimal" min="0.01" max="100000000" step="any" required placeholder="0" aria-label="Importo" value="${x?.value??''}"${x?'':subito()}><select name="cur" aria-label="Valuta">${Object.entries(valute()).map(([c,n])=>`<option value="${c}" ${c===cur0?'selected':''}>${esc(n)}</option>`).join('')}</select></div><small id="rate"></small>`+
 '<div class="mezzi">'+sotto('Per cosa?',campo('Per cosa?','name',x?.name,'text','placeholder="Es. Cena al porto"'))+sotto('Giorno',campo('Giorno','data',x?.data||oggiQui(),'date','',true))+'</div>'+
 '<div role="group" aria-label="Categoria"><b class="sp-tit">Categoria</b><div class="sp-chips">'+Object.keys(CATSPESE).map(c=>pastiglia('cat',c,ico(CATSPESE[c][0],17)+c,c===(x?.cat||'Cibo'),colori(c))).join('')+'</div></div>'+
 '<div role="group" aria-label="Chi ha pagato"><b class="sp-tit">Chi ha pagato?</b><div class="sp-chips">'+tutti.map(i=>pastiglia('chi',i,who(i),chi0===String(i))).join('')+(soli?'':pastiglia('chi','piu','Più persone',chi0==='piu'))+pastiglia('chi','no','Ancora da pagare',chi0==='no')+'</div>'+
 (soli?'':'<div class="sp-paganti">'+tutti.map(i=>`<div class="sp-quota">${avatar(i,32)}<span>${who(i)}</span>${numeri('p',i,x?.paga?.find(p=>p[0]===i)?.[1]??'','Quanto ha pagato')}</div>`).join('')+'</div>')+'</div>'+
 (soli?'':'<div role="group" aria-label="Come si divide"><b class="sp-tit">Come si divide?</b><div class="sp-chips">'+[['uguale','Uguale'],['importi','Importi'],['percentuali','%'],['quote','Quote']].map(([k,n])=>pastiglia('modo',k,n,k===modo0)).join('')+'</div>'+(tutti.length>4?'<button type="button" class="textbtn" id="spTutti"></button>':'')+
 tutti.map(i=>`<div class="sp-quota">${avatar(i,32)}<span>${who(i)}</span><small data-tocca="${i}"></small><input name="parts" type="checkbox" value="${i}" ${!x||x.parts.includes(i)?'checked':''} aria-label="${esc(T.members[i])} partecipa">${numeri('q',i,modo0==='uguale'?'':valore(i),'Parte di')}</div>`).join('')+'</div>')+
 '<div class="hint" id="splitcost" aria-live="polite"></div></article>',async(v,fd)=>{
 const f=leggi(fd),rate=cambio(v.cur);
 if(f.no)return err(f.no);
 if(!rate)return err('Non conosco ancora il cambio di oggi per questa valuta. Riprova tra poco.');
 const uidDi=i=>T.people[i]?.uid,semplice=f.modo==='uguale'&&f.paga.length===1;
 if(!x)timbra(v.chi==='no'?'Da pagare':'Pagato');
 expenseFilter='all';spCat='';spDay='';costMember='all';
 upsert('money',{id:id||uid(),name:v.name.trim()||v.cat,cat:v.cat,data:v.data,paid:v.chi!=='no',value:f.v,cur:v.cur,rate,who:f.paga[0][0],parts:f.quote.map(q=>q[0]),
 ...(semplice?{}:{paga:f.paga,quote:f.quote,originale:{divisione:f.modo,pagatori:f.paga.map(([i,n])=>({uid:uidDi(i),importo:n})),quote:f.pesi.filter(p=>p[1]>0).map(([i,n])=>({uid:uidDi(i),valore:n}))}})},'Conti aggiornati')
 },'Salva spesa',del('money',id));
 // Il cambio definitivo è quello del giorno della spesa: lo mette il server quando salva
 const form=$('#edit'),cambio=c=>c==='EUR'?1:c===x?.cur&&form.elements.data.value===x.data?x.rate:T.cambi.oggi?.[c];
 function leggi(fd){
 const v=arrotonda(numero(fd.get('value')),fd.get('cur')),cur=fd.get('cur'),modo=soli?'uguale':fd.get('modo'),chi=fd.get('chi');
 const pesi=soli?[[tutti[0],1]]:tutti.map(i=>[i,modo==='uguale'?+fd.getAll('parts').includes(String(i)):modo==='importi'?arrotonda(numero(fd.get('q'+i)),cur):numero(fd.get('q'+i))]);
 const paga=chi==='piu'?tutti.map(i=>[i,arrotonda(numero(fd.get('p'+i)),cur)]).filter(p=>p[1]>0):[[chi==='no'?(x?.who??0):+chi,v]];
 if(!(v>0))return {no:'Scrivi quanto è costato.'};
 const giusti=dividi(v,cur,'importi',paga);
 if(chi==='piu'&&giusti.no)return {no:'Chi ha pagato: '+giusti.no.toLowerCase()};
 return {v,modo,pesi,paga,...dividi(v,cur,modo,pesi)}
 }
 let modo=modo0;
 function aggiorna(e){
 const fd=new FormData(form),c=fd.get('cur'),r=cambio(c),v=arrotonda(numero(fd.get('value')),c);
 // Cambiando modo si riparte da parti uguali, già scritte
 if(e?.target.name==='modo'&&(modo=fd.get('modo'))!=='uguale'){
 const n=tutti.length,u=10**decimali(c),pari=modo==='quote'?tutti.map(()=>1):modo==='percentuali'?spartisci(10000,tutti.map(()=>1)).map(p=>p/100):spartisci(Math.round(v*u),tutti.map(()=>1)).map(p=>p/u);
 for(let i=0;i<n;i++)form.elements['q'+tutti[i]].value=pari[i]
 }
 form.dataset.modo=modo;form.dataset.chi=fd.get('chi');if($('#spTutti'))$('#spTutti').textContent=fd.getAll('parts').length<tutti.length?'Tutti':'Nessuno';
 const f=leggi(new FormData(form));
 $('#rate').textContent=c==='EUR'?'':r?(v?'Circa '+money(arrotonda(v/r,'EUR'))+' · ':'')+'1 € = '+r.toLocaleString('it-IT',{maximumFractionDigits:3})+' '+c+(c===x?.cur&&fd.get('data')===x.data?'':' oggi. Quando salvi vale il cambio del giorno scelto.'):'Cambio non disponibile in questo momento.';
 for(const s of form.querySelectorAll('[data-tocca]')){const q=f.quote?.find(q=>q[0]===+s.dataset.tocca);s.textContent=q?money(q[1],c):''}
 const o=$('#splitcost');o.hidden=!f.no&&modo!=='uguale'||soli;o.classList.toggle('sp-no',!!f.no&&v>0);
 o.textContent=!v?'Scrivi l’importo: ti dico subito quanto tocca a ognuno.':f.no||'Diviso in '+f.quote.length+(f.quote.length===1?' parte':' parti uguali')+'.'
 }
 form.oninput=aggiorna;
 const tuttiBtn=$('#spTutti'),spunte=[...form.querySelectorAll('[name=parts]')];
 if(tuttiBtn)tuttiBtn.onclick=()=>{const si=spunte.some(s=>!s.checked);for(const s of spunte)s.checked=si;segnaToccato();aggiorna()};
 aggiorna()
}
const valute=()=>{
 const nomi=new Intl.DisplayNames('it',{type:'currency'}),prime=['EUR','JPY','USD','CHF','GBP'],altre=Object.keys(T.cambi.oggi||{}).filter(c=>!prime.includes(c)).sort();
 return Object.fromEntries([...prime,...altre].map(c=>[c,c+' · '+nomi.of(c)]))
};
function salda(da,a){
 const tutti=Object.fromEntries(T.members.map((n,i)=>[i,i?n:n+' (tu)']));
 const {timbra}=modulo('Segna un rimborso',`<article class="coupon scontrino"><div class="sp-cifra">${campo('Quanto, in euro','value',(pagamenti().find(g=>g[0]===da&&g[1]===a)?.[2]||0)/100||'','number','inputmode="decimal" min="0.01" step="0.01" placeholder="0"',true)}<b>EUR</b></div>
  <div class="passamano">${select('Chi ha dato i soldi','da',tutti,da)}${ico('ArrowRightLeft',20)}${select('A chi','a',tutti,a)}</div></article>`+info('Segnalo quando i soldi sono passati di mano: i saldi si aggiornano per tutti.'),async v=>{
 if(v.da===v.a)return err('Scegli due persone diverse.');
 timbra('Saldato');
 upsert('saldi',{id:uid(),da:+v.da,a:+v.a,value:+v.value,cur:'EUR',rate:1,data:oggiQui()},'Rimborso segnato')
 },'Segna rimborso')
}
const chiChip=(nome,i,scelto)=>pastiglia(nome,i,avatar(+i,26)+who(+i),String(scelto)===String(i));
function packForm(x,posto){
 const dove=x?doveVa(x):POSTI[posto]?posto:'stiva',chi=x?x.who??'no':0;
 const m=modulo(x?'Modifica voce':dove==='prima'?'Una cosa da fare':'Aggiungi alla valigia',`<input type="hidden" name="dove" value="${dove}">`+barraTipi('Dove va',Object.entries(POSTI).map(([k,[i,n]])=>[k,i,n]),dove)+
  `<article class="coupon targhetta" data-tipo="${dove}"><i class="foro"></i><div>${campo('Che cosa','name',x?.name,'text','class="nome" maxlength="200" placeholder="Che cosa?"'+(x?'':subito()),true)}${gruppo('Chi ci pensa?',[...new Set([...presenti(),...(x?.who!=null?[x.who]:[])])].map(i=>chiChip('who',i,chi)).join('')+pastiglia('who','no',x&&aTesta({...x,who:null})?'Ognuno la sua':'Non assegnato',chi==='no'))}</div></article>`,({dove,...v})=>{
  if(!v.name.trim())return err('Scrivi che cosa.');
  const nuova={...x,id:x?.id||uid(),name:v.name.trim(),who:v.who==='no'?null:+v.who,cat:x?.cat||'Vestiario e altro',done:x?.done||false};
  // Le spunte seguono la voce, anche se cambia nome o persona
  const segni=x?[...'ftr'].map(t=>[t,segnoV(x,t)]):[];if(x)scordaV(x);
  for(const [t,v] of segni)if(v)segnaV(nuova,t,v);
  if(doveVa(nuova)!==dove)segnaV(nuova,'o',dove);
  listaV=dove==='prima'?'prima':'dentro';upsert('pack',nuova,'Valigia aggiornata')
 },x?'Salva':'Aggiungi',del('pack',x?.id));
 m.tipo('dove')
}
function taskDetail(k){
 let q=tasks().find(q=>q.k===k);if(!q)return close();if(q.kind==='pending')return details(get('books',q.id));
 let s=get('stops',q.id);
 let choices=q.kind==='ride'?['train','bus','car','flight'].map(i=>btn('fix:'+k+':'+i,types[i][1],types[i][0],'btn subtle')).join(''):q.kind==='stay'?btn('fix:'+k+':hotel','Aggiungi hotel','BedDouble','btn ink'):q.kind==='pack'?btn('go:bag','Apri valigia','Backpack','btn ink'):btn('day:'+q.id,'Scegli attività o giornata libera','Calendar','btn ink');
 show(q.name,`<p>${esc(q.desc)}</p><div class="choices">${choices}</div>${presenti().length>1?members(T.assign[k]??0):''}<div class="actions">${q.kind==='stay'||q.kind==='ride'?btn('resolve:'+k,'Già organizzato','Check','btn subtle'):''}${presenti().length>1?btn('assign:'+k,'Assegna','UserPlus','btn subtle'):''}</div>`)
}
// Schede città. Vengono usati solo i testi pubblici, senza inserire markup remoto.
const guideCache=new Map(),guideRequests=new Map();
const guideSources=[['it.wikivoyage.org','Wikivoyage'],['it.wikipedia.org','Wikipedia'],['en.wikivoyage.org','Wikivoyage · inglese']];
const translateGuide={'Understand':'Da sapere','Get in':'Come arrivare','Get around':'Come spostarsi','See':'Cosa vedere','Do':'Cosa fare','Buy':'Acquisti','Eat':'Dove mangiare','Drink':'Locali','Sleep':'Dove dormire','Go next':'Nei dintorni','History':'Storia','Geography':'Geografia'};
const guideTopics=['Da sapere','Come orientarsi','Come arrivare','Come spostarsi','Cosa vedere','Cosa fare','Dove mangiare','Cenni storici','Monumenti e luoghi d’interesse','Storia','Geografia fisica','Cultura','Nei dintorni','Acquisti','Dove dormire'];
function parseGuide(value){
 const blocks=value.replace(/\r/g,'').replace(/\u00a0/g,' ').split(/^={2,5}\s*([^=\n]+?)\s*={2,5}\s*$/gm);
 const excerpt=(s,limit)=>{
 const p=s.trim().replace(/\s+/g,' ');if(p.length<=limit)return p;
 const i=p.lastIndexOf('. ',limit);return i>limit*.44?p.slice(0,i+1):p.slice(0,limit).trim()+'…'
 };
 const lead=excerpt(blocks.shift(),520);
 const chapters=[];
 for(let i=0;i<blocks.length-1;i+=2){
 let title=translateGuide[blocks[i].trim()]||blocks[i].trim();
 const content=blocks[i+1].trim();
 if(content.length<64||title.length>49||/note|voci correlate|progetti|bibliograf|collegamenti|riferimenti|fonti|pericoli|sanitar|sicurezza|emergen|prezzi|rispettare|contatti|cope|stay safe|stay healthy|reference|external links/i.test(title)||chapters.some(q=>q.title===title))continue;
 chapters.push({title,body:excerpt(content,730)})
 }
 chapters.sort((a,b)=>{let ix=k=>guideTopics.includes(k)?guideTopics.indexOf(k):100;return ix(a.title)-ix(b.title)});
 return {lead,chapters:chapters.slice(0,6)}
}
async function chapterSource(city,index,signal){
 const [host,label]=guideSources[index];
 const pageName=clean(city)==='kawaguchiko'?(index===2?'Lake Kawaguchi':'Lago Kawaguchi'):city;
 const params=new URLSearchParams({action:'query',prop:'extracts|pageprops|info',titles:pageName,redirects:1,explaintext:1,exsectionformat:'wiki',inprop:'url',format:'json',origin:'*'});
 const resp=await fetch('https://'+host+'/w/api.php?'+params,{signal,referrerPolicy:'no-referrer'});
 if(!resp.ok)throw Error();
 const page=Object.values((await resp.json()).query?.pages||{})[0];
 if(!page?.extract||page.pageprops?.disambiguation!==undefined||page.ns!==0)throw Error();
 const guide=parseGuide(page.extract);
 if(guide.lead.length<56&&guide.chapters.length<1)throw Error();
 return {...guide,title:page.title,label,index,url:'https://'+host+'/wiki/'+encodeURIComponent(page.title.replaceAll(' ','_'))}
}
async function citySource(s){
 const key=clean(s.city);
 if(guideCache.has(key))return guideCache.get(key);
 if(guideRequests.has(key))return guideRequests.get(key);
 const work=(async()=>{
   let brief;
   for(let i=0;i<guideSources.length;i++){
    try{
     const doc=await chapterSource(s.city.trim(),i,AbortSignal.timeout(i===2?3600:4200));
     if(doc.chapters.length>1){guideCache.set(key,doc);return doc}
     brief??=doc
    }catch{}
   }
   if(brief)guideCache.set(key,brief);
   return brief
 })();
 guideRequests.set(key,work);
 try{return await work}finally{guideRequests.delete(key)}
}
function guideReader(s,doc){
 const search='https://it.wikipedia.org/wiki/Speciale:Ricerca?search='+encodeURIComponent(s.city);
 if(!doc)return '<p>Guida non disponibile per questa tappa.</p><a target="_blank" rel="noopener noreferrer" href="'+search+'">Cerca su Wikipedia '+ico('ExternalLink',16)+'</a>';
 const source=`<a href="${esc(doc.url)}" target="_blank" rel="noopener noreferrer">${esc(doc.label)} ${ico('ExternalLink',15)}</a>`;
 return `<div class="guideRef">${source}<span>${esc(doc.title)}</span></div>
 ${doc.index===2?'<small>Testo in inglese. I titoli principali sono tradotti in italiano.</small>':''}
 ${doc.lead?'<p>'+esc(doc.lead)+'</p>':''}
 <div class="chapters">${doc.chapters.map(({title,body})=>`<details name="guide"><summary>${esc(title)}${ico('ChevronDown',19)}</summary><p>${esc(body)}</p></details>`).join('')}</div>
 <small class="creditline">Estratti abbreviati da ${source} · <a href="${esc(doc.url)}?action=history" target="_blank" rel="noopener noreferrer">Autori</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></small>`
}
function cityModal(i){
 const s=T.stops[i];if(!s)return;
 const name=s.city,p=cities.indexOf(name),hotel=T.books.find(b=>b.type==='hotel'&&clean(b.b)===clean(s.city)&&b.date<s.end&&b.end>s.start);
 const h=hotel?click('ticket:'+hotel.id,ico('BedDouble',22)+'<span><small>Soggiorno'+(isBooked(hotel)?'':' · Da prenotare')+'</small><b>'+esc(hotel.name)+'</b><small>Check-in '+short(hotel.date)+' · '+esc(hotel.dep)+'</small></span>'+ico('ChevronRight',18),'guidestay'):'';
 const extra=p<0?'':`<section class="guideSpot"><div><small>Da scoprire</small><b>${esc(sights[p])}</b></div>${btn('salvatappa:'+i,T.fav.includes(s.id)?'Salvato':'Salva',T.fav.includes(s.id)?'Check':'Bookmark','btn subtle')}</section>`;
 const cached=guideCache.get(clean(s.city));
 show('Guida della città',`<article class="citystory"><header>${stopPic(s)}<div><span class="over">${range(s.start,s.end)} · ${nights(s)}</span><h2>${esc(name)}</h2></div></header>
 <div class="cityActions">${btn('citymap:'+i,'Mappa','Map','textbtn')}${indicazioni({dove:name})}${ib('editstop:'+s.id,'Pencil','Modifica tappa','icon outline',17)}</div>
 ${p!==-1?'<p class="leadnote">'+esc(notes[p])+'</p>':''}
 <div class="guideContent" aria-live="polite">${cached?guideReader(s,cached):'<small class="loadingguide">Guida in caricamento…</small>'}</div>
 ${extra}${h}</article>`,true);
 modal.classList.add('reader');
 const panel=modal.querySelector('.guideContent');
 if(!cached)citySource(s).then(doc=>{if(panel?.isConnected)panel.innerHTML=guideReader(s,doc)})
}

const vedranno=()=>{const l=presenti().filter(Boolean).map(i=>T.members[i]);return l.length?(l.length===1?'vedrà anche ':'vedranno anche ')+l.join(', ')+', e chi entrerà dopo.':'vedrà chi entrerà nel viaggio.'};
const compagni=(altro='')=>`<div class="card">${presenti().map(i=>`<div class="row">${avatar(i)}<b>${who(i)}</b><small>${T.people[i]?.creatore?'Organizzatore':'Partecipante'}</small>${T.creatore&&i?ib('togli:'+T.people[i].id,'X','Togli '+T.members[i]+' dal viaggio','icon',16):''}</div>`).join('')}${altro}</div>`;
function invite(){
 const link=location.origin+'/invito/'+T.invito;
 show('In viaggio insieme',`${compagni()}
 ${`<label>Link d’invito<input id="linkinvito" readonly value="${esc(link)}"></label>
 <div class="actions">${btn('nuovolink','Cambia link','RefreshCw','btn subtle')}${btn('condividi','Manda l’invito','Share2','btn redbtn')}</div>
 <small>${T.invitoScade&&Date.parse(T.invitoScade)<Date.now()?'Questo link è scaduto: tocca «Cambia link» per averne uno nuovo.':T.invitoScade?'Il link vale fino al '+new Date(T.invitoScade).toLocaleDateString('it-IT',{day:'numeric',month:'long'})+'.':''}</small>
 ${info('Chi apre il link entra nel viaggio: vede e modifica programma, biglietti e spese. I documenti «Solo io» restano tuoi. Se il link finisce in mani sbagliate, cambialo.')}`}
 ${btn('planpdf','Programma in PDF','Download','btn subtle full')}`)
}
function documentDetail(x){
 if(!x)return;
 const d=records().find(y=>!y.ref&&y.id===x.id);
 const foto=/^image\//.test(x.tipo||'');
 show('Documento',`<div class="dochero">${docMark(d.cat)}<div><small>${families[d.cat][0]}</small><h3>${esc(x.name)}</h3><span>${esc(ownerName(d))} · ${esc(docExt(d))}</span></div></div>${foto?'<div id="docpreview"></div>':''}
 <div class="copie">${rigaCopia({f:x,senzaNome:true})}</div>
 ${btn('aprifile:'+x.id,'Apri a schermo intero','Maximize2','btn ink full')}
 ${info(x.priv?'Lo vedi solo tu.':'Lo vede tutto il gruppo.',x.priv?'LockKeyhole':'Users')}
 ${btn('editdoc:'+x.id,'Modifica nome, categoria o titolare','Pencil','btn subtle full')}<div class="actions">${del('docs',x.id)}${x.mio?btn('privacy:'+x.id,x.priv?'Condividi con il gruppo':'Rendi privato',x.priv?'Users':'Lock','btn subtle'):''}</div>`);
 segnaOffline();
 if(foto)leggiFile(x).then(blob=>{const p=$('#docpreview');if(!p)return;const u=URL.createObjectURL(blob);p.innerHTML='<img class="docphoto" alt="Anteprima" src="'+u+'">';p.firstChild.onload=()=>URL.revokeObjectURL(u)}).catch(()=>{})
}
function showDocForm(d){
 const cur=d&&records().find(y=>y.id===d.id);
 const cat=cur?.cat||'misc',chi=cur?.holder||'0';
 const {form,timbra}=modulo(d?'Modifica documento':'Nuovo documento',`<article class="coupon pagina"><div class="testata"><span id="docico"></span>${campo('Nome','name',d?.name,'text','class="nome" placeholder="Come si chiama?"',true)}</div>
  ${d?'':allega('Scegli un PDF o una foto','accept="application/pdf,image/*" required')}
  ${gruppo('Che cos’è?',Object.entries(families).map(([k,f])=>pastiglia('cat',k,ico(f[1],17)+f[0],k===cat,'--cl:'+f[2])).join(''))}
  ${gruppo('Di chi è?',[...new Set([...presenti(),...(chi==='group'?[]:[+chi])])].map(i=>chiChip('holder',i,chi)).join('')+pastiglia('holder','group',ico('Users',17)+'Tutto il gruppo',chi==='group'))}</article>`+info(d?'Il cambio di titolare lascia invariata la visibilità.':'Il file nasce privato, anche se scegli il gruppo come titolare. Fino a 4 MB.','LockKeyhole'),async v=>{
 if(!v.name.trim())return err('Inserisci un nome.');
 const item={...d,name:v.name.trim(),cat:v.cat,holder:v.holder};
 if(!d){
 if(!v.file.size)return err('Scegli un PDF o una foto.');
 docKind='all';docFind='';docScope='all';
 await K.documento(T,item,v.file);
 timbra('Al sicuro');close();render();toast('File privato salvato');
 // Nasce sempre privato: se è di tutti, si chiede subito se mostrarlo
 const nato=T.docs.at(-1);if(v.holder==='group'&&nato?.priv&&presenti().length>1)confirmD('Condividere con il gruppo?','«'+nato.name+'» adesso lo vedi solo tu. Se lo condividi lo '+vedranno(),'share:'+nato.id,'Condividi');
 return
 }
 docKind='all';docFind='';docScope='all';upsert('docs',item,'Documento aggiornato')
 },d?'Salva':'Aggiungi');
 const fields=form.elements,icona=()=>{const f=families[fields.cat.value];$('#docico').innerHTML=ico(f[1],24);$('#docico').style='--c:'+f[2]+';--l:'+f[3]};
 form.addEventListener('input',icona);icona();
 if(d)return;
 let touched=false;
 form.addEventListener('change',e=>{if(e.target.name==='cat')touched=true});
 const suggest=()=>{if(!touched)fields.cat.value=guessDoc(fields.name.value+' '+(fields.file.files[0]?.name||''))};
 fields.name.oninput=suggest;
 fields.file.onchange=()=>{if(!fields.name.value&&fields.file.files.length)fields.name.value=fields.file.files[0].name.replace(/\.[^.]+$/,'').slice(0,100);suggest();icona()}
}

// Il file vero di un documento: nella copia offline è già dentro, altrimenti lo dà il server
const leggiFile=async f=>f.data?(await fetch(f.data)).blob():K.file(f);
function fileData(blob){return new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(blob)})}
// Una scheda va aperta subito, al tocco: dopo l'attesa il browser la bloccherebbe
const BLOCCATA='Il browser ha bloccato la nuova scheda. Consenti i popup e riprova.';
function attesa(testo){
 const scheda=window.open('','_blank');
 scheda?.document.write('<!doctype html><meta name="viewport" content="width=device-width"><title>Kippu</title><p style="font:18px system-ui;text-align:center;margin-top:35vh">'+testo+'</p>');
 return scheda
}
// ---- Esportare in PDF: una pagina sola con dentro stile, foto e caratteri, che il browser stampa o salva.
// Il biglietto è quello dell'app, ma sulla carta i pulsanti non servono
const daLeggere=h=>h.replace(/<button\b[^>]*>/g,t=>'<div '+(t.match(/\b(class|style)="[^"]*"/g)||[]).join(' ')+'>').replaceAll('</button>','</div>');
const fotoGiorno=d=>[...new Map(giornata(d).map(a=>aspetto(a).posto).filter(Boolean).map(p=>[p.k,p])).values()];
// La cartina del giro: i contorni dell'atlante dell'app, ritagliati attorno alle tappe
function cartaGiro(alto){
 const tappe=T.stops.map((s,i)=>({s,i,xy:stopXY(s)})).filter(t=>validXY(t.xy));if(tappe.length<2)return '';
 const Y=v=>Math.log(Math.tan(Math.PI/4+v*Math.PI/360))*180/Math.PI,xs=tappe.map(t=>t.xy[1]),ys=tappe.map(t=>Y(t.xy[0]));
 const largo=Math.max(Math.max(...xs)-Math.min(...xs),(Math.max(...ys)-Math.min(...ys))*800/alto,1)*1.35,k=800/largo,x0=(Math.max(...xs)+Math.min(...xs)-largo)/2,y0=(Math.max(...ys)+Math.min(...ys))/2+alto/2/k;
 const punto=([x,y])=>[Math.round((x-x0)*k),Math.round((y0-Y(Math.max(-85,Math.min(85,y))))*k)];
 const giappone=soloGiappone();let terra='';
 for(const {geometry:q} of (giappone?JP:EARTH).features)for(const poli of q.type==='Polygon'?[q.coordinates]:q.coordinates){
  const p=poli[0].map(punto).filter((v,i,l)=>!i||v+''!==l[i-1]+'');
  if(p.length>2&&p.some(v=>v[0]>-300&&v[0]<1100)&&p.some(v=>v[1]>-300&&v[1]<alto+300))terra+='M'+p.join('L')+'Z'
 }
 const posti=tappe.map(t=>({...t,p:punto([t.xy[1],t.xy[0]])}));
 return `<svg class="lb-mappa" viewBox="0 0 800 ${alto}" role="img" aria-label="Le tappe sulla cartina"><rect width="800" height="${alto}" fill="#cfe2ea"/><path d="${terra}" fill="#fbf6ea" stroke="#dccfb4" stroke-width="1"/><path d="M${posti.map(t=>t.p).join('L')}" fill="none" stroke="#c73624" stroke-width="3.5" stroke-dasharray="1 8" stroke-linecap="round"/>${posti.map(t=>`<g transform="translate(${t.p})"><circle r="14" fill="${stopInk(t.s)}" stroke="#fff" stroke-width="3"/><text y="5" text-anchor="middle" fill="#fff" font-size="14" font-weight="700">${t.i+1}</text></g>`).join('')}</svg>`
}
// ---- Dove controllare una prenotazione: il sito dove è stata fatta, poi il suo link
// shortcut: solo i siti e le compagnie più usati; gli altri si leggono dal link della prenotazione
const SITI=[[/\bbooking(\.com)?\b/i,'Booking.com','https://secure.booking.com/mytrips.html'],[/\btrip\.com\b/i,'Trip.com','https://www.trip.com/'],[/\bairbnb\b/i,'Airbnb','https://www.airbnb.it/trips'],[/\bexpedia\b/i,'Expedia','https://www.expedia.it/trips'],[/\bagoda\b/i,'Agoda','https://www.agoda.com/'],[/\bgetyourguide\b/i,'GetYourGuide','https://www.getyourguide.com/'],[/\bklook\b/i,'Klook','https://www.klook.com/']];
const COMPAGNIE={BR:['EVA Air','evaair.com'],CX:['Cathay Pacific','cathaypacific.com'],AZ:['ITA Airways','ita-airways.com'],JL:['Japan Airlines','jal.co.jp'],NH:['ANA','ana.co.jp'],LH:['Lufthansa','lufthansa.com'],EK:['Emirates','emirates.com'],QR:['Qatar Airways','qatarairways.com'],TK:['Turkish Airlines','turkishairlines.com'],AF:['Air France','airfrance.com'],KL:['KLM','klm.com'],BA:['British Airways','britishairways.com'],FR:['Ryanair','ryanair.com'],U2:['easyJet','easyjet.com']};
function sitiDi(b){
 const link=safeLink(b.url)?new URL(b.url):null,fatta=isBooked(b)&&SITI.find(([re])=>re.test(b.name+' '+(b.note||'').split('\n')[0])||re.test(link?.hostname||'')),siti=[];
 if(fatta)siti.push({nome:fatta[1],url:fatta[2],qui:true});
 if(b.type==='flight')for(const c of new Set((b.name+' '+b.number).match(/\b[A-Z][A-Z\d](?=\d{2,4}\b)/g)||[]))if(COMPAGNIE[c])siti.push({nome:COMPAGNIE[c][0],url:'https://www.'+COMPAGNIE[c][1]+'/'});
 if(link&&!(fatta&&fatta[0].test(link.hostname))){
  // Il link di una prenotazione fatta può contenere codici personali: sul foglio resta solo l'indirizzo
  const via=/\d{4,}|[\w-]{25,}/.test(link.pathname)?'/':link.pathname;
  siti.push({nome:/google\./.test(link.hostname)?'Google Maps':/booking\.com$/.test(link.hostname)?'Booking.com':'',url:isBooked(b)?link.origin+via:link.href})
 }
 return siti
}
const sitoCorto=u=>{const x=new URL(u),via=(x.hostname+x.pathname).replace(/^www\./,'').replace(/\/$/,'');return via.length<36?via:x.hostname.replace(/^www\./,'')};
const inJP=(citta,xy)=>{const z=fusoDi(citta);return z?z==='Asia/Tokyo':validXY(xy)&&xy[0]>24&&xy[0]<46&&xy[1]>129.7&&xy[1]<146};
const inGiappone=()=>T.stops.some(s=>inJP(s.city,stopXY(s)));   // anche se è solo una parte del viaggio
const soloGiappone=()=>T.stops.length>0&&T.stops.every(s=>inJP(s.city,stopXY(s)));
// ---- Il PDF: un documento da stampare, non lo schermo su carta. Riepilogo, prenotazioni, poi una scheda per giorno
function documento(foto=new Map(),codici=false){
 const giorno=d=>cap(fmt(d,{weekday:'short',day:'numeric',month:'short'})),dove=s=>stopInk(s)||'#1d212b';
 const casella='<i class="pd-casella"></i>',stato=b=>isBooked(b)?'<span class="pd-ok">Prenotato</span>':casella+'Da prenotare';
 const link=(u,t)=>`<a href="${esc(u)}">${esc(t)}</a>`,siti=b=>sitiDi(b).map(x=>x.nome?link(x.url,x.nome)+(x.nome.toLowerCase()===sitoCorto(x.url)||/Google|Booking|Trip/.test(x.nome)?'':' · '+esc(sitoCorto(x.url))):link(x.url,sitoCorto(x.url))).join('<br>');
 const doveFatta=b=>stato(b)+(codici&&b.code?'<small>Codice <b>'+esc(b.code)+'</b></small>':'')+(siti(b)?(sitiDi(b)[0]?.qui?' su <span class="pd-link">'+siti(b)+'</span>':'<small class="pd-link">'+siti(b)+'</small>'):'');
 const utili=[['Avvisi della Farnesina','https://www.viaggiaresicuri.it/'],['Registrare il viaggio','https://www.dovesiamonelmondo.it/'],...(inGiappone()?[['QR per la dogana (Visit Japan Web)','https://services.digital.go.jp/en/visit-japan-web/'],['Meteo e allerte in Giappone','https://www.jma.go.jp/bosai/map.html']]:[])];
 const tabella=(titolo,colonne,righe,cls)=>righe.length?`<h3>${titolo}</h3><table class="${cls}"><thead><tr>${colonne.map(c=>'<th>'+c+'</th>').join('')}</tr></thead><tbody>${righe.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table>`:'';
 const titoloDi=e=>e.tipo==='volo'?`Volo ${e.da} → ${e.a}`:e.tipo==='treno'&&e.mezzo?`${e.mezzo}${e.da?' · '+e.da:''} → ${e.titolo}`:e.strada?'In auto → '+e.titolo:e.quale?e.quale+' · '+e.titolo:e.titolo;
 const libri=sortedBooks(),viaggi=libri.filter(isTransport),hotel=libri.filter(b=>b.type==='hotel'),altri=libri.filter(b=>b.type==='other'),viste=new Set(),crediti=new Map();
 const primo=viaggi.find(b=>b.type==='flight')||viaggi[0],ultimo=viaggi.filter(b=>b.type==='flight').at(-1);
 const fatti=[['Giorni',days().length],['Tappe',T.stops.length],primo&&['Partenza',giorno(primo.date)+(primo.dep?', '+primo.dep:'')],ultimo&&ultimo!==primo&&['Rientro',giorno(ultimo.date)+(ultimo.dep?', '+ultimo.dep:'')]].filter(Boolean);
 // In breve: di ogni giorno solo i posti, senza orari
 const breve=days().map(d=>{
  const e=giornata(d).filter(a=>!a.insieme).map(aspetto),posti=e.filter(x=>x.tipo==='posto'),scelti=posti.length?posti:e.filter(x=>['volo','treno','auto'].includes(x.tipo));
  return ['<b>'+giorno(d)+'</b>',esc(dayPlace(d)),[...new Set(scelti.map(x=>posti.length?x.posto?.nome||x.titolo.split(/[,(]/)[0].trim():titoloDi(x)))].slice(0,3).map(esc).join(' · ')||'<span class="pd-muto">Da decidere</span>',hotelAt(d)?esc(hotelAt(d).name):d===T.end?'—':cityAt(d)?casella+'Da trovare':'In viaggio']
 });
 let prima=null;
 const schede=days().map((d,n)=>{
  const s=cityAt(d),h=hotelAt(d),tutte=giornata(d),righe=tutte.filter(a=>!a.insieme),fuori=tutte.filter(a=>a.insieme).flatMap(a=>a.insieme),nuova=s&&s!==prima;prima=s||prima;
  const scatti=fotoGiorno(d).filter(p=>foto.has(p.k)&&!viste.has(p.k)).slice(0,righe.length>4?2:1);
  for(const p of scatti){viste.add(p.k);const {url}=foto.get(p.k);if(url)crediti.set(url,p.nome)}
  const testo=righe.map(a=>{
   const e=aspetto(a),come=a.via&&!a.booking?arrivo(a).replace(/<svg.*?<\/svg>/g,''):'',limite=a.booking&&e.quale&&a.time?(e.quale==='Check-in'?'dalle ':'entro '):'';
   return `<tr><td class="pd-ora">${limite}<b>${esc(a.time||'')}</b>${a.until?'–'+esc(a.until):''}</td><td class="pd-icona">${ico(e.icona,14)}</td><td><b>${esc(titoloDi(e))}</b>${a.booking&&!isBooked(a)?' <span class="pd-manca">da prenotare</span>':''}${e.dettaglio?'<small>'+esc(e.dettaglio)+'</small>':''}${e.cose?.length?'<small>'+e.cose.map(c=>casella+esc(c)).join('&emsp;')+'</small>':''}${come?'<small class="pd-come">Come arrivare: '+come+'</small>':''}</td></tr>`
  }).join('');
  return `<section class="pd-giorno" style="--tinta:${s?dove(s):'#1d212b'}">${nuova?`<header class="pd-citta"><span class="pd-num">${T.stops.indexOf(s)+1}</span><div><h2>${esc(s.city)}</h2><p>${nights(s)} · ${range(s.start,s.end)}</p></div><span class="pd-foto">${stopPic(s)}</span></header>`:''}
  <div class="pd-testa"><h3>${long(d)}</h3><span>Giorno ${n+1}${dayPlace(d)!==s?.city?' · '+esc(dayPlace(d)):''}</span>${h?'<em>'+ico('Moon',12)+esc(h.name)+'</em>':''}</div>
  <div class="pd-corpo">${testo?'<table class="pd-righe">'+testo+'</table>':`<div class="pd-scrivi"><small>${T.daysOff.includes(d)?'Giornata libera':'Ancora niente in programma'}</small><i></i><i></i><i></i></div>`}
  ${scatti.length?'<aside>'+scatti.map(p=>`<figure><img src="${foto.get(p.k).dati}" alt=""><figcaption>${esc(p.nome)}</figcaption></figure>`).join('')+'</aside>':''}</div>
  ${fuori.length?'<p class="pd-fuori"><b>Da prenotare:</b> '+fuori.map(b=>esc(b.name)+(b.time?' ('+esc(b.time)+')':'')).join(', ')+'</p>':''}</section>`
 }).join('');
 return `<section class="pd-copertina"><div class="pd-quadro">${artwork(T)}<div class="lb-marchio"><span class="logoart"></span>kippu</div></div>
 <h1>${esc(T.name)}</h1><p>${cap(fmt(T.start,{day:'numeric',month:'long'}))} – ${fmt(T.end,{day:'numeric',month:'long',year:'numeric'})}</p><p class="pd-tappe">${T.stops.map(s=>esc(s.city)).join(' · ')}${T.piani?' ('+esc(T.piani[T.piano])+')':''}</p><p class="pd-fatto">Stampato il ${fmt(oggiQui(),{day:'numeric',month:'long',year:'numeric'})}: le modifiche fatte dopo non ci sono.</p>
 <dl>${fatti.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>
 <section class="pd-pagina"><h2>Il viaggio in breve</h2>${cartaGiro(276)}${tabella('Giorno per giorno',['Data','Dove','Cosa si fa','Si dorme'],breve,'pd-breve')}</section>
 ${libri.length?`<section class="pd-pagina"><h2>Prenotazioni</h2>
 ${tabella('Voli e trasporti',['Mezzo','Da','A','Dove controllare'],viaggi.map(b=>[`<b>${esc(b.name)}</b><small>${types[b.type][1]}</small>`,`<b>${esc([b.from,b.a].filter(Boolean).join(' · '))}</b><small>${giorno(b.date)} ${esc(b.dep)}</small>`,`<b>${esc([b.to,b.b].filter(Boolean).join(' · '))}</b><small>${giorno(b.end)} ${esc(b.arr)}</small>`,doveFatta(b)]),'pd-quattro')}
 ${tabella('Hotel',['Hotel','Check-in','Check-out','Dove controllare'],hotel.map(b=>[`<b>${esc(b.name)}</b><small>${esc(b.b)} · ${stayLength(b)}</small>`,`<b>${giorno(b.date)}</b><small>${b.dep?'dalle '+esc(b.dep):''}</small>`,`<b>${giorno(b.end)}</b><small>${b.arr?'entro le '+esc(b.arr):''}</small>`,doveFatta(b)]),'pd-quattro')}
 ${tabella('Altre prenotazioni',['Cosa','Quando','Sito','Stato'],altri.map(b=>[`<b>${esc(b.name)}</b>`,giorno(b.date)+(b.dep?', '+esc(b.dep):''),siti(b)?'<span class="pd-link">'+siti(b)+'</span>':'—',stato(b)+(codici&&b.code?'<small>Codice <b>'+esc(b.code)+'</b></small>':'')]),'pd-tre')}</section>`:''}
 <div class="pd-giorni"><section class="pd-prima"><h3>Siti utili prima di partire</h3><ul class="pd-utili">${utili.map(([t,u])=>'<li><b>'+t+'</b>'+link(u,sitoCorto(u))+'</li>').join('')}</ul></section>${schede}</div>
 <footer class="pd-fine"><h3>Appunti</h3>${'<i></i>'.repeat(4)}<p>Gli orari sono locali. Fatto con Kippu il ${fmt(new Date().toISOString().slice(0,10),{day:'numeric',month:'long',year:'numeric'})}.${crediti.size?' Foto da Wikimedia Commons, con autore e licenza alla pagina di ognuna: '+[...crediti].map(([u,nome])=>'<a href="'+esc(u)+'">'+esc(nome)+'</a>').join(', ')+'.':''}</p></footer>`
}
// Le foto entrano nel file: chi lo apre non deve scaricare niente
async function fotoViaggio(){
 const foto=new Map(),fine=Date.now()+25000;
 for(const d of days())if(Date.now()<fine)await cercaFoto(fotoGiorno(d));
 await Promise.all([...new Map(days().flatMap(fotoGiorno).map(p=>[p.k,p])).keys()].map(async k=>{
  const u=guRicordo(k);if(!u)return;
  try{
   const x=await fetch(u,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!x.ok)return;
   const [,wiki,file]=new URL(u).pathname.match(/\/wikipedia\/(\w+)\/(?:thumb\/)?\w\/\w\w\/([^/]+)/)||[];
   foto.set(k,{dati:await fileData(await x.blob()),url:file?'https://'+(wiki==='commons'?'commons.wikimedia':wiki+'.wikipedia')+'.org/wiki/File:'+file:''})
  }catch{/* senza rete la giornata esce senza quella foto */}
 }));
 return foto
}
// Caratteri e immagini entrano nel foglio di stile: il file deve funzionare da solo
async function stileDentro(style,serve){
 const qui=new URL(K.risorse.css,location.href),trova=/url\(["']?(?!data:|#)([^"')]+)["']?\)/g,usati=[...new Set([...style.matchAll(trova)].map(m=>m[1]))];
 const dentro=new Map(await Promise.all(usati.map(async u=>[u,serve(u)?await fileData(await (await carica(new URL(u,qui))).blob()):'data:,'])));
 return style.replace(trova,(_,u)=>'url("'+dentro.get(u)+'")')
}
const carica=async path=>{const r=await fetch(path,{headers:{Accept:'text/css,*/*'}});if(!r.ok)throw Error('Connessione assente');return r};   // senza text/css, in locale Vite manda lo stile dentro un modulo
async function inJpeg(u){
 const i=new Image();i.src=u;await i.decode();
 const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/jpeg',.86)
}
const fusoDelGiorno=(d,ora='23:59')=>K.tempo.fusoAlle(T,d,ora,aiutiTempo(T));
function impegni(b){
 const viaggio=b?[b]:T.books,ore=(d,o,z)=>instant(d,o,z);
 return [...viaggio.map(b=>{
  const x={tabella:'bookings',id:b.id,titolo:(isBooked(b)?'':'Da prenotare · ')+(isTransport(b)?types[b.type][1]+' · ':'')+bookLabel(b),luogo:[b.type==='hotel'?b.area:b.from||b.a,b.type==='hotel'?b.b:b.from?b.a:''].filter(Boolean).join(', '),
   note:[isTransport(b)&&b.name,b.number,b.code&&'Codice: '+b.code,b.seat,b.note].filter(Boolean).join('\n'),link:safeLink(b.url)?b.url:''};
  if(b.type==='hotel')return {...x,dal:b.date,al:b.end};
  const inizio=ore(b.date,b.dep,b.senzaFuso?fusoDi(b.from,b.a)||fusoDelGiorno(b.date,b.dep):b.zone),fine=ore(b.end,b.arr,b.senzaFuso?fusoDi(b.to,b.b)||fusoDelGiorno(b.end,b.arr):b.toZone);
  return b.dep&&b.arr&&fine>inizio?{...x,inizio,fine}:{...x,dal:b.date,al:plus(b.end||b.date,1)}
 }),...(b?[]:T.activities.map(a=>{
  const x={tabella:'activities',id:a.id,titolo:a.name,luogo:a.place,note:[a.via&&'Come arrivare: '+a.via,a.reserve&&'Prenotato: '+a.reserve].filter(Boolean).join('\n')};
  if(!a.time)return {...x,dal:a.date,al:plus(a.date,1)};
  const z=fusoDelGiorno(a.date,a.time),inizio=ore(a.date,a.time,z),fine=a.until?ore(a.date,a.until,z):0;
  return {...x,inizio,fine:fine>inizio?fine:inizio+3600000}
 }))]
}
async function nelCalendario(b){
 const lista=impegni(b);if(!lista.length)return toast('Non c’è ancora niente da mettere nel calendario.');
 const a=document.createElement('a');a.href=URL.createObjectURL(await K.calendario(T,T.name,lista));
 a.download=(b?bookLabel(b):T.name).replace(/[^\p{L}\p{N}]+/gu,'-')+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 toast('Apri il file per aggiungerlo al calendario')
}
async function exportPlan(b,codici){
 const scheda=attesa('Preparo le pagine e le foto…'),titolo=b?'Kippu · '+miniTitle(b):T.name;
 if(!scheda)return toast(BLOCCATA);
 toast('Preparo le pagine e le foto…');
 try{
  const s=b&&T.stops.find(s=>clean(s.city)===clean(b.b));
  const corpo=b?`<section class="lb-biglietto"><header>${s?stopPic(s):artwork(T)}<div class="lb-marchio"><span class="logoart"></span>kippu</div><p>${esc(T.name)}</p></header>${daLeggere(ticket(b,true))}
  ${b.type==='other'&&!b.dep?'':`<div class="lb-orari">${[[b.type==='other'?'Quando':b.type==='hotel'?'Check-in':'Partenza',b.a||(b.type==='hotel'?b.b:''),b.date,b.dep,b.zone],[b.type==='hotel'?'Check-out':'Arrivo',b.b,b.end,b.arr,b.toZone]].slice(0,b.type==='other'?1:2).map(([l,dove,d,t,z])=>`<div><small>${l}</small><strong>${esc(t||'—')}</strong><b>${long(d)}</b>${dove?'<span>'+esc(dove)+'</span>':''}${b.senzaFuso||!z?'':'<small>Ora di '+esc(nomeZona(z))+'</small>'}</div>`).join('')}</div>`}
  <p class="lb-nota">Promemoria di Kippu: non vale come biglietto né per l’imbarco.</p></section>`:(await K.atlante(),documento(await fotoViaggio(),codici));
  // Delle illustrazioni (pesanti) entrano solo quelle usate
  const grezzo=await (await carica(K.risorse.css)).text();
  const serve=u=>/places/.test(u)?false:/cities/.test(u)?corpo.includes('class="photo'):/fuji/.test(u)?corpo.includes('design-fuji'):!/theme\d/.test(u)||corpo.includes('design-'+grezzo.slice(0,grezzo.indexOf(u)).match(/design-(\w+)[^}]*$/)?.[1]);
  let stile=await stileDentro(grezzo,serve);
  // Nel PDF le webp entrano non compresse e pesano il triplo: diventano jpeg
  for(const u of new Set(stile.match(/data:image\/webp;base64,[\w+/=]+/g)))stile=stile.replaceAll(u,await inJpeg(u));
  const file=new Blob([`<!doctype html><html lang="it" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titolo)}</title><style>${stile}
@page{size:A4;margin:13mm 12mm}@page copertina{margin:0}${!b?`@page{margin:14mm 15mm 17mm;@bottom-left{content:${JSON.stringify(T.name).replaceAll('<','')};font:8pt DM,sans-serif;color:#656a74}@bottom-right{content:counter(page) " di " counter(pages);font:8pt DM,sans-serif;color:#656a74}}@page copertina{margin:15mm;@bottom-left{content:none}@bottom-right{content:none}}`:''}</style></head><body class="${b?'lb':'pd'}"><button class="lb-stampa" onclick="print()">${ico('Download',17)}Salva in PDF o stampa</button>${corpo}<script>onload=()=>document.fonts.ready.then(()=>setTimeout(print,300))<\/script></body></html>`],{type:'text/html;charset=utf-8'});
  scheda.location=URL.createObjectURL(file);
  toast('PDF pronto da salvare')
 }catch{scheda.close();toast('Esportazione non riuscita. Controlla la rete e riprova.')}
}
// Le prenotazioni trovate nella mail: si controllano e si salvano una alla volta
let lette=[],fileLetto=null;
function importBox(testo='',file){
 submitBox('Compila da una mail o un biglietto',`<label>Incolla il testo della mail di conferma<textarea name="mail" rows="6" placeholder="Gentile cliente, la sua prenotazione…">${esc(testo)}</textarea></label>
 ${allega('Oppure scegli un PDF o una foto','accept="application/pdf,image/*"')}${info('Toccando «Leggi» questo testo o questo file va a Gemini (Google), che ne ricava i campi. Prima non parte niente. Controlli tu prima di salvare, oppure compila tutto a mano da «Aggiungi».','ScanText')}`,async v=>{
 if(!v.mail.trim()&&!v.file.size)return err('Incolla il testo della mail o scegli un file.');
 const form=$('#edit'),b=form.querySelector('.redbtn');b.textContent='Sto leggendo…';
 try{lette=await K.leggi(T,v.file.size?v.file:v.mail)}finally{b.textContent='Leggi'}
 fileLetto=v.file.size?v.file:null;
 if(!form.isConnected)return;
 if(lette.length===1)return bookingForm({...lette[0],letta:0});
 sceltaLette()
 },'Leggi');
 if(file){const d=new DataTransfer(),f=$('#edit').elements.file;d.items.add(file);f.files=d.files;f.dispatchEvent(new Event('change',{bubbles:true}))}
 $('#edit').classList.add('prenota')
}
// ---- Posti da un video: Gemini legge i nomi nei fotogrammi, qui si cercano sulla mappa e la persona sceglie quali tenere
let postiVideo=[];
function videoBox(){
 submitBox('Posti da un video','<p>Scegli un video salvato, per esempio da TikTok o Instagram, o la registrazione dello schermo. Vanno bene anche gli screenshot.</p>'+allega('Scegli un video o degli screenshot','accept="video/*,image/*" multiple','Video')+
 '<label>Descrizione del post (facoltativa)<textarea name="testo" rows="4" maxlength="5000" placeholder="Incollala qui: spesso i nomi dei posti sono scritti lì"></textarea></label>'+
 info('Toccando «Trova i posti» vanno a Gemini (Google) la descrizione e fino a 30 immagini, senza audio: il video resta sul dispositivo. Se un posto è solo detto a voce, non lo trova.','Video'),async(v,fd)=>{
 const files=fd.getAll('file').filter(f=>f.size);
 if(!files.length&&!v.testo.trim())return err('Scegli un video o incolla la descrizione.');
 const form=$('#edit'),b=form.querySelector('.redbtn'),viaggio=T.id;err('');
 try{
 b.textContent='Sto guardando…';
 const letti=await K.video(T,files,v.testo.trim());
 if(form.isConnected)b.textContent='Li cerco sulla mappa…';
 const trovati=await suMappa(letti);
 if(!form.isConnected||T.id!==viaggio)return;
 postiVideo=trovati;sceltaPosti()
 }finally{b.textContent='Trova i posti'}
 },'Trova i posti');
 $('#edit').classList.add('prenota')
}
// La posizione di ogni posto: vale solo se è vicina alla sua città, perché lo stesso nome può stare dall'altra parte del mondo.
// Se si trova solo la zona, si usa quella e lo si dice (vago)
async function suMappa(letti,cerca=findOnline){
 const centri=new Map(),prova=async q=>{try{return await cerca(q)}catch{return []}};
 const centro=async q=>{if(!q)return null;if(!centri.has(q))centri.set(q,T.stops.find(s=>clean(s.city)===clean(q))?.xy||geo(q)||(await prova(q))[0]?.xy||null);return centri.get(q)};
 const out=[];
 for(const p of letti){
 const citta=await centro(p.citta),vicino=l=>citta?l.find(r=>distance(r.xy,citta)<60):l[0];
 const preciso=vicino(await prova([p.nome,p.citta].filter(Boolean).join(', ')));
 const zona=preciso?null:p.zona&&citta?vicino(await prova(p.zona+', '+p.citta)):null;
 out.push({name:p.nome,place:[p.zona,p.citta].filter(Boolean).join(', ')||preciso?.desc||'',xy:preciso?.xy||zona?.xy||citta,vago:!preciso})
 }
 return out
}
function sceltaPosti(){
 const gia=p=>T.ideas.some(i=>clean(i.name)===clean(p.name)),n=postiVideo.length;
 submitBox(n===1?'Ho trovato 1 posto':'Ho trovato '+n+' posti','<p>Togli la spunta a quelli sbagliati: gli altri vanno nelle Idee.</p><div class="card">'+postiVideo.map((p,i)=>`<label class="row trovato"><input name="posto" type="checkbox" value="${i}" ${p.xy&&!gia(p)?'checked':''} ${p.xy?'':'disabled'}><span class="rowtext"><b>${esc(p.name)}</b><small>${esc([p.place,gia(p)?'già nelle idee':!p.xy?'non lo trovo sulla mappa':p.vago?'posizione indicativa':''].filter(Boolean).join(' · '))}</small></span></label>`).join('')+'</div>',(v,fd)=>{
 const scelti=fd.getAll('posto').map(i=>postiVideo[+i]);
 if(!scelti.length)return err('Scegli almeno un posto.');
 T.ideas.unshift(...scelti.map(p=>({id:uid(),name:p.name,xy:p.xy,place:[p.place,p.vago?'posizione indicativa':''].filter(Boolean).join(' · ')})));
 cityIdeas='';stopIndex=0;mapMode='ideas';drawer=1;go('map',true);
 save(scelti.length===1?'1 posto salvato nelle idee':scelti.length+' posti salvati nelle idee',false,false)
 },'Salva nelle idee')
}
function sceltaLette(){
 const gia=b=>[...T.books,...(T.nascoste?.books||[])].some(x=>x.type===b.type&&x.date===b.date&&(b.code&&clean(x.code)===clean(b.code)||clean(bookLabel(x))===clean(bookLabel(b))));
 show('Biglietti trovati',lette.map((b,i)=>`<div class="letta">${row('letta:'+i,dot(types[b.type][0],types[b.type][2]),bookLabel(b),types[b.type][1]+' · '+short(b.date)+(gia(b)?' · forse è già in Kippu':''))}${ib('scartaletta:'+i,'X','Non serve: '+bookLabel(b),'icon',18)}</div>`).join('')+info('Aprile una alla volta: controlli i campi e salvi.'+(fileLetto?' Il file si allega alla prima che salvi.':'')))
}
async function letta(i,b){
 lette.splice(i,1);
 if(fileLetto){const f=fileLetto;fileLetto=null;try{await K.allega(T,b,f);if(nav==='book'&&!modal.open)render()}catch(x){toast('Biglietto non allegato: '+x.message)}}
 if(lette.length&&!modal.open)sceltaLette()
}
function searchItems(){
 return [
 ...T.stops.map((s,i)=>[s.city,'Tappa · '+range(s.start,s.end),'city:'+i,'MapPin']),
 ...sortedBooks().map(b=>[miniTitle(b),types[b.type][1]+' · '+b.name+' · '+short(b.date),'ticket:'+b.id,types[b.type][0],[b.code,b.number,b.a,b.b,b.from,b.to,b.area,b.seat,b.via,b.note,b.dep,b.arr,b.date,short(b.end),isBooked(b)?'prenotato':'da prenotare'].join(' ')]),
 ...T.activities.map(a=>[a.name,'Programma · '+short(a.date)+(a.time?' · '+a.time:''),'mostra:'+a.id+':'+a.date,'Calendar',[a.place,a.via,a.date,a.reserve].join(' ')]),
 ...T.money.map(a=>[a.name,['Spesa',a.data&&short(a.data),money(a.value,a.cur)].filter(Boolean).join(' · '),'expense:'+a.id,'Wallet',a.cat+' '+(a.data||'')]),
 ...T.pack.map(a=>[a.name,'Valigia','pack:'+a.id,'Backpack',a.cat]),
 ...records().map(a=>[a.name,'Documento · '+families[a.cat][0],a.ref&&a.id?'getfile:'+a.action.slice(7)+':'+a.id:a.action,families[a.cat][1],[a.ref,ownerName(a),a.filename].join(' ')])]
}
function searchModal(cercato=''){
 show('Cerca nel viaggio',`<input type="search" aria-label="Ricerca" placeholder="Città, voli, attività, documenti…" id="query" value="${esc(cercato)}" autofocus><div id="results"></div>`);
 // Il testo si prepara una volta sola, e si disegnano le prime righe: mille non le legge nessuno
 const QUANTI=60,pool=searchItems().map(x=>[x,clean([x[0],x[1],x[4]].join(' '))]);
 function draw(){
  const parti=clean($('#query').value.trim()).split(/\s+/),matches=pool.filter(([,t])=>parti.every(p=>t.includes(p)));
  $('#results').innerHTML=(matches.slice(0,QUANTI).map(([[n,s,a,i]])=>row(a,dot(i,'blue'),n,s)).join('')||'<p>Nessun risultato.</p>')+(matches.length>QUANTI?'<p>Altri '+(matches.length-QUANTI)+': scrivi ancora qualcosa.</p>':'')
 }
 $('#query').oninput=draw;draw()
}
const menu=(items)=>`<div class="menugrid">${items.map(([a,i,n],k)=>click(a,dot(i,colors[k%5])+esc(n),'menuitem')).join('')}</div>`;
// Il menu Aggiungi: le tre cose di ogni giorno in grande, quelle che legge Kippu, e il resto in piccolo
const aggiungiUI=()=>{
 const voce=(a,i,n,sotto='')=>click(a,ico(i,22)+`<span><b>${n}</b>${sotto?`<small>${sotto}</small>`:''}</span>`);
 const carta=(a,d,n)=>click(a,`<svg viewBox="0 0 80 66" aria-hidden="true">${d}</svg><b>${n}</b>`);
 return `<div class="ag-carte">${carta('newbook','<g transform="rotate(-7 40 33)"><path class="foglio" d="M12 13h56a5 5 0 0 1 5 5v10a5 5 0 0 0 0 10v10a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V38a5 5 0 0 0 0-10V18a5 5 0 0 1 5-5z"/><path fill="#15263b" d="M12 13h56a5 5 0 0 1 5 5v6H7v-6a5 5 0 0 1 5-5z"/><path stroke="#b8b1a2" stroke-dasharray="3 3" d="M54 27v23"/><path stroke="#15263b" stroke-width="3" d="M16 34h28M16 42h17"/><path stroke="#ec4527" stroke-width="2.5" d="M59 33h7M59 38.5h7M59 44h7"/></g>','Biglietto')}${carta('newact','<g transform="rotate(4 40 33)"><rect class="foglio" x="18" y="10" width="44" height="47" rx="6"/><path fill="#ec4527" d="M18 24v-8a6 6 0 0 1 6-6h32a6 6 0 0 1 6 6v8z"/><path stroke="#1a1918" stroke-width="3" stroke-linecap="round" d="M29 6v8M51 6v8"/><path stroke="#b8b1a2" stroke-width="4" d="M27 33h6M37 33h6M47 33h6M27 41h6M47 41h6M27 49h6M37 49h6"/><path stroke="#ec4527" stroke-width="6" d="M36 41h8"/></g>','Attività')}${carta('newmoney','<g transform="rotate(-3 40 33)"><path class="foglio" d="M22 6h36v54l-6-4-6 4-6-4-6 4-6-4-6 4z"/><path stroke="#b8b1a2" stroke-width="3" d="M29 16h12M29 24h15M29 32h9M48 16h4M48 24h4M48 32h4"/><path stroke="#1a1918" stroke-width="4.5" d="M29 44h13"/><path stroke="#ec4527" stroke-width="4.5" d="M46 44h6"/></g>','Spesa')}</div>
 <div class="ag-legge"><b class="ag-tit">${ico('Sparkles',16)}Lo legge Kippu per te</b><div>${voce('import','ScanText','Mail o biglietto','Diventa un biglietto')}${voce('video','Video','Video','Trova i posti da salvare')}</div></div>
 <div class="ag-altro">${[['newstop','MapPin','Tappa'],['newpack','Backpack','In valigia'],['newdoc','Files','Documento'],['invite','Users','Invita']].map(([a,i,n])=>voce(a,i,n)).join('')}</div>`
};
// Due schede: il viaggio aperto, che si modifica lì, e quello che riguarda solo te
const schedeImpostazioni=k=>`<div class="modebar schede" role="group" aria-label="Impostazioni">${[['viaggio','Il viaggio'],['tu','Il mio profilo']].map(([v,n])=>`<button type="button" data-k="${v}" class="${v===k?'current':''}" aria-pressed="${v===k}">${n}</button>`).join('')}</div>`;
const profiloImpostazioni=()=>{
 const p=io();
 return `<div class="inline">${faccia(p.nome,p.foto,48)}<div><h3>${esc([p.nome,p.cognome].filter(Boolean).join(' '))}</h3><small>${esc(p.email)}</small></div>${ib('profilo','Pencil','Modifica il tuo nome','icon outline',17)}</div>
 <b class="sp-tit">Tema</b>${filters('theme',{light:'Chiaro',dark:'Scuro',auto:'Automatico'},state.theme)}
 ${`<div class="card">${row('notifiche',dot('Bell','lilac'),'Attiva le notifiche','Quando un compagno cambia qualcosa')}${row('dati',dot('Info','green'),'Dove vanno i tuoi dati','Chi li vede e che cosa esce da Kippu')}${row('esci',dot('DoorOpen','sand'),'Esci','Da questo dispositivo')}${row('esciovunque',dot('LockKeyhole','blue'),'Esci da tutti i dispositivi','Se hai perso il telefono')}${row('eliminaaccount',dot('Trash2','red'),'Elimina il mio account','Non si può tornare indietro')}</div>`}`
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
 mapMode='route';T=t;cityIdeas='';state.selected=T.id;spReset();day=T.start;
 K.scelto(T.id);
 go(pagina);riprendiAnnulli();daDecidere(T.id)
}
document.addEventListener('submit',async e=>{if(e.target.id!=='edit')return;e.preventDefault();let fd=new FormData(e.target);let b=e.target.querySelector('button:not([type=button])');if(b)b.disabled=true;try{await formAction?.(Object.fromEntries(fd),fd)}catch(x){err(x?.stato!=null?x.message:'Controlla i dati inseriti.')}finally{if(b)b.disabled=false}});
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
 try{scheda.location=URL.createObjectURL(await leggiFile(f))}catch(x){scheda.close();toast(x.message||'Non sono riuscito ad aprirlo. Riprova.')}
}
// Un'azione che aspetta il server: se dice di no, mostra il motivo
const chiediServer=async fn=>{try{return await fn()}catch(x){toast(x.message)}};
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-do]');if(!el)return;
 // Un bottone che porta altrove, premuto dentro un modulo già toccato: prima si decide che farne di quello che hai scritto
 if(toccato()&&modal.contains(el)&&!RESTA.has(el.dataset.do.split(':')[0]))return chiudi(()=>fai(el));
 const [act,id]=el.dataset.do.split(':');
 if(RESTA.has(act))return fai(el);
 const torna=tornaDa(act,id),titolo=modal.open&&$('#modalName')?.textContent,prima=tornaA,modulo0=modal.querySelector('form.prenota'),r=fai(el);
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
 const v=Object.fromEntries(b.campi),tipo=modal.querySelector('.tipi [data-k="'+CSS.escape(v.type||'')+'"]');
 if(tipo&&modal.querySelector('[name=type]')?.value!==v.type)tipo.click();
 const f=modal.querySelector('form.prenota');if(!f)return close();
 modal.dataset.via=b.via;
 // Prima i valori, poi gli avvisi: un campo che ne propone un altro non deve coprire quello scritto da te
 const campi=[...f.elements].filter(c=>c.name&&c.type!=='file'),ha=c=>b.campi.some(([n,x])=>n===c.name&&x===c.value);
 const metti=()=>{for(const c of campi)if(/^(checkbox|radio)$/.test(c.type))c.checked=ha(c);else if(c.name in v&&c.type!=='hidden')c.value=v[c.name]};
 const cambiati=campi.filter(c=>/^(checkbox|radio)$/.test(c.type)?c.checked!==ha(c):c.name in v&&c.value!==v[c.name]);
 metti();for(const c of cambiati){c.dispatchEvent(new Event('input',{bubbles:true}));metti()}
 toast('Ho ripreso quello che stavi scrivendo')
}
// iPhone non rimpicciolisce la pagina quando sale la tastiera: la finestra si alza da sola, così «Salva» si vede
if(window.visualViewport){
 const vv=window.visualViewport,alza=()=>modal.style.setProperty('--tastiera',(vv.scale<1.05?Math.max(0,Math.round(window.innerHeight-vv.height-vv.offsetTop)):0)+'px');
 vv.addEventListener('resize',alza);vv.addEventListener('scroll',alza)
}
// Toccando un bottone il campo non perde il cursore: se no la tastiera scende, la finestra si sposta e il tocco va a vuoto
modal.addEventListener('mousedown',e=>{if(e.target.closest('button')&&document.activeElement?.matches('input,textarea'))e.preventDefault()});
const RESTA=new Set(['close','scartamodifiche','continua','theme','condividi','calendario','locate','delete','remove']);
// Dove riporta la X di quello che si apre da qui. Solo questi quattro passi: il resto si chiude e basta
function tornaDa(act,id){
 if(!modal.open)return null;
 const q=$('#query')?.value;
 if(q!=null)return ()=>searchModal(q);
 if(act==='editbook')return ()=>details(get('books',id));
 if(act==='editdoc')return ()=>documentDetail(get('docs',id));
 if(act==='profilo')return ()=>settings('tu');
 return null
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
 switch(act){
 case 'scartamodifiche':{const f=dopoScarto;dopoScarto=null;close();return f?.()}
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

 case 'deck':{const max=Number($('.deck').dataset.size);if(!max)return;const rail=$('.cityrail')?.scrollLeft||0;deckIndex=(deckIndex+Number(id)+max)%max;render();if(!reduced())slide('.deck .stubmain',Number(id)*22);if($('.cityrail'))$('.cityrail').scrollLeft=rail;return}
 case 'bookstate':return flipBook(id,el);
 case 'getfile':return apriFile(get('books',id).files.find(f=>f.id===x));
 case 'allega':return scegliAllegato(get('books',id));
 case 'collega':if(get('docs',x).priv)return confirmD('Mostrarlo al gruppo?','«'+get('docs',x).name+'» ora lo vedi solo tu. Nel biglietto lo '+vedranno(),'collegasi:'+id+':'+x,'Allega');
 case 'collegasi':return collega(get('books',id),get('docs',x));
 case 'detach':return chiediSopra('Togliere «'+(get('books',id).files.find(f=>f.id===x)?.name||'il file')+'» dal biglietto?','Il file resta nei Documenti.',btn('continua','Annulla','','btn subtle')+btn('detachsi:'+id+':'+x,'Togli','','btn redbtn'));
 case 'detachsi':{let b=get('books',id);scollega(b.files.filter(f=>f.id===x));b.files=b.files.filter(f=>f.id!==x);save('Tolto dal biglietto: è nei Documenti',true);details(b);return}
 case 'addkind':return bookingForm({},id);
 case 'passport':return passport();
 case 'stamp':{const s=get('stops',id);s.visited=!s.visited;el.classList.toggle('pressed',s.visited);el.setAttribute('aria-pressed',String(s.visited));el.querySelector('small').textContent=s.visited?'Visitata':'Da visitare';$('.passhead b').textContent=T.stops.filter(x=>x.visited).length+' di '+T.stops.length+' timbri';return save('',true)}
 case 'whichmap':return mapChoice();
 case 'cityideas':cityIdeas=id;return chooseMap('ideas');
 case 'around':return aroundUI(mapped()[stopIndex]);
 case 'aroundpicked':return aroundUI(selectedPlace);
 case 'savepicked':return saveIdea(selectedPlace);
 case 'savemap':return saveIdea(mapped()[stopIndex]);
 case 'placeinfo':return placeInfo(mapped()[stopIndex]);
 case 'explore':return explore(id);
 case 'morehere':return explore(lastCategory,true);
 case 'tilt':return inclina(!treD);
 case 'photolist':return photoList();
 case 'sortnear':return photoList(id);
 case 'looknear':close();return shiftMap(+id);

 case 'go':
 if(id===nav&&!modal.open)return window.scrollTo({top:0,behavior:reduced()?'instant':'smooth'});
 return go(id);
 case 'close':return chiudi();
 case 'theme':state.theme=id;render();for(const b of modal.querySelectorAll('[data-do^="theme:"]')){const si=b.dataset.do==='theme:'+id;b.classList.toggle('on',si);b.setAttribute('aria-pressed',si)}chiediServer(()=>K.profilo({tema:{light:'chiaro',dark:'scuro'}[id]||id}));return;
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
 case 'soloGruppo':docScope=docScope==='shared'?'all':'shared';docKind='all';docFind='';return render();
 case 'piano':if(T.piano!==id){K.mostraPiano(T,id);stopIndex=0;day=boundDay(rememberedDates.get(vistaMia())||day);const y=window.scrollY;render();window.scrollTo(0,y);toast('Ora vedi «'+T.piani[id]+'»')}return close();
 case 'piani':return pianiForm();
 case 'nuovopiano':return pianiForm(true);
 case 'tienipiano':return confermaPiano();
 case 'pianoscelto':K.tieniPiano(T);annulli=[];return save('Hai scelto il piano');
 case 'trips':return show('I miei viaggi',state.trips.map(t=>row('selecttrip:'+t.id,dot(t.id===T.id?'Check':'Luggage','red'),t.name,range(t.start,t.end,true))+(t.id===T.id?barraPiani():'')).join('')+`<div class="actions">${T.id&&!T.piani?btn('piani','Aggiungi un piano B','Route','btn subtle'):''}${btn('newtrip','Nuovo viaggio','Plus','btn ink')}</div>`);
 case 'selecttrip':return goTrip(id);
 case 'riprendicrea':return riprendiCreazione(id);
 case 'creaaltro':K.lasciaCreazione(id);return tripForm(true,'viaggio',x||'');
 case 'newtrip':return tripForm(true,'viaggio',id||'');
 case 'custom':return tripForm();
 case 'quest':return chiediServer(()=>azioneQuest(id,x));
 case 'more':return show('Altri strumenti',questBanner()+menu([['go:money','Wallet','Spese'],['go:bag','Backpack','Valigia'],['go:docs','Files','Documenti'],['planpdf','Download','Scarica PDF'],['calendario','CalendarPlus','Calendario'],['passport','Stamp','Passaporto'],...(inGiappone()?[['emergenze','CircleAlert','Emergenze']]:[]),['settings','Settings','Impostazioni']]));
 case 'settings':return settings(id);
 case 'add':return show('Aggiungi',aggiungiUI());
 case 'search':return searchModal();
 case 'invite':return invite();
 case 'planpdf':if(id||!T.books.some(b=>b.code))return exportPlan(null,id==='codici');
  return show('Scarica PDF',`<p>Vuoi stampare anche i codici di prenotazione? Servono se il telefono si scarica, ma chi trova il foglio può leggerli.</p><div class="actions">${btn('planpdf:senza','Senza codici','','btn subtle')}${btn('planpdf:codici','Con i codici','','btn redbtn')}</div>`);
 case 'calendario':return chiediServer(()=>nelCalendario(id&&get('books',id)));
 case 'downloadticket':return exportPlan(get('books',id));
 case 'prev':case 'next':{const r=el.closest('section').querySelector('.cityrail,.vl-striscia');r.scrollBy({left:(act==='next'?1:-1)*r.clientWidth*.85,behavior:reduced()?'instant':'smooth'});return}
 case 'tasks':return show('Da sistemare',(tasks().map(taskRow).join('')||'<p>Tutto pronto per partire.</p>')+(Object.keys(T.resolved).some(k=>!k.startsWith('val-'))?'<h3>Già organizzato</h3>'+Object.entries(T.resolved).filter(([k])=>!k.startsWith('val-')).map(([q,n])=>row('undo:'+q,dot('Check','green'),n,'Tocca per riaprire')).join(''):''));
 case 'task':if(!tasks().some(q=>q.k===id))return go('book');return taskDetail(id);
 case 'undo':delete T.resolved[id];return save('Promemoria riaperto');
 case 'assign':T.assign[id]=+modal.querySelector('[name=who]').value;return save('Assegnato a '+T.members[T.assign[id]]);
 case 'porta':{const si=!T.resolved[id];if(si)T.resolved[id]='1';else delete T.resolved[id];el.setAttribute('aria-pressed',si);return save('',true,false)}
 case 'resolve':T.resolved[id]=tasks().find(q=>q.k===id).name;return save('Segnato come organizzato');
 case 'fix':{let q=tasks().find(q=>q.k===id),s=get('stops',q.id);return bookingForm({stop:s.id,type:x,a:T.stops[T.stops.indexOf(s)-1]?.city,b:s.city,date:x==='hotel'?q.da:s.start,end:x==='hotel'?q.a:s.start,name:x==='hotel'?'':types[x][1]+' per '+s.city})}
 case 'ticket':return details(get('books',id));
 case 'taxi':return taxi(get('books',id));
 case 'emergenze':return emergenze();
 case 'spostagiorno':return spostaGiorno();
 case 'editbook':bookingForm(get('books',id));
  if(x==='locale'){const campo=modal.querySelector('[name=locale]'),altro=campo.closest('.altro');if(!altro.classList.contains('su'))altro.querySelector('button').click();const metti=(n=60)=>{campo.focus();if(document.activeElement!==campo&&n)requestAnimationFrame(()=>metti(n-1))};metti()}   // appena aperto è ancora invisibile, e non prende il cursore: si riprova a ogni fotogramma
  return;
 case 'newbook':return bookingForm();
 case 'scartaletta':lette.splice(+id,1);return lette.length?sceltaLette():close();
 case 'import':return importBox();
 case 'leggimail':{const t=$('#incolla').value.trim();if(!t)return $('#incolla').focus();return importBox(t)}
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
  if(apri)$('#bookfind').focus();return
 }
 case 'refine':return bookFilters();
 case 'bookreset':bookFilter='all';query=freshQuery();close();$('#bookfind').value='';return drawTickets();
 case 'doccat':docKind=id;return drawDocs();
 case 'docreset':docKind='all';docFind='';docScope='all';return render();
 case 'editdoc':return showDocForm(get('docs',id));
 case 'newstop':return stopForm();
 case 'editstop':return stopForm(get('stops',id));
 case 'city':return cityModal(+id);
 case 'citymap':return chooseMap('route',T.stops[+id].start,+id);
 case 'salvatappa':{let sid=T.stops[id].id;T.fav=T.fav.includes(sid)?T.fav.filter(a=>a!==sid):[...T.fav,sid];save('',true);return cityModal(+id)}

 case 'calendar':{
   if(calendarMode===id)return;
   const focus=el===document.activeElement;
   calendarMode=id;K.ricorda('kippu-vista-'+T.id,id);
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
 case 'expand':{
   const vecchi=$('.event.opened .eventtools'),rigaVecchia=vecchi?.parentElement.querySelector('.eventrow').dataset.do;
   opened=opened===id?'':id;
   const target=$('.dayAgenda'),tpl=document.createElement('template');
   tpl.innerHTML=disegnando(planPage);
   const nuova=tpl.content.querySelector('.dayAgenda'),su=target.scrollTop;
   target.replaceWith(nuova);nuova.scrollTop=su;
   // Le foto già sullo schermo passano nella pagina nuova: rifarle le farebbe ricaricare tutte.
   // Solo dopo averla messa a posto: passando dal template il browser le ricaricherebbe lo stesso
   for(const f of nuova.querySelectorAll('.ev-foto')){const gia=[...target.querySelectorAll('.ev-foto')].find(x=>x.getAttribute('src')===f.getAttribute('src'));if(gia){gia.classList.remove('entra');f.replaceWith(gia)}}
   const replacement=[...document.querySelectorAll('.eventrow')].find(row=>row.dataset.do===el.dataset.do);
   replacement?.focus({preventScroll:true});
   if(opened&&replacement?.parentElement.getBoundingClientRect().bottom>window.innerHeight-80)replacement.parentElement.scrollIntoView({block:'center',behavior:reduced()?'instant':'smooth'});
   // Quella che si chiude non c'è più nella pagina nuova: la rimetto il tempo di farla risalire
   if(!reduced())for(const riga of document.querySelectorAll('.eventrow')){
    const apre=opened&&riga===replacement,chiude=vecchi&&riga.dataset.do===rigaVecchia;
    if(!apre&&!chiude)continue;
    if(chiude){vecchi.inert=true;riga.after(vecchi)}
    tendina(riga.nextElementSibling,apre).onfinish=()=>{if(chiude)vecchi.remove()}
   }
   return
 }
 case 'daymap':return chooseMap('day');
 case 'mapview':cityIdeas='';return chooseMap(id,id==='day'&&mapMode==='route'?T.stops[stopIndex]?.start||day:day);
 case 'mapday':return chooseMap('day',id);
 case 'mprev':case 'mnext':return shiftMap(stopIndex+(act==='mprev'?-1:1));
 case 'focus':return shiftMap(+id);
 case 'reframe':if(mapEngine){if(treD){inclina(false);mapEngine.stop();mapEngine.jumpTo({pitch:0,bearing:0})}locationPin?.remove();boundsFor(mapEngine,mapped(),mapMode)}return;
 case 'larger':return mapEngine?.zoomIn();
 case 'smaller':return mapEngine?.zoomOut();
 case 'where':return locateMe();
 case 'drawer':if(!el.dataset.drag)setDrawer((drawer+1)%3);return;
 case 'places':return placeSearch();
 case 'globalSearch':return searchWorld();
 case 'found':return placeDetail(lastResults[id]);
 case 'planplace':return activityForm({...selectedPlace,place:selectedPlace.desc||selectedPlace.name,id:undefined});
 case 'starplace':{cityIdeas='';
 if(!T.ideas.some(p=>p.name===selectedPlace.name&&String(p.xy)===String(selectedPlace.xy)))T.ideas.unshift({id:uid(),name:selectedPlace.name,xy:selectedPlace.xy,place:selectedPlace.desc});
 stopIndex=0;mapMode='ideas';drawer=1;return save('Luogo salvato nelle idee')}
 case 'dropidea':{
 const item=mapped('ideas')[+id];if(item.favorite)T.fav=T.fav.filter(v=>v!==item.favorite);else T.ideas=T.ideas.filter(p=>p.id!==item.id);
 stopIndex=0;return save('Idea rimossa')}
 case 'planidea':{const p=mapped('ideas')[id];return activityForm({name:p.name,xy:p.xy,place:p.place,date:p.date||day,idea:p.id,favorite:p.favorite})}


 case 'day':return selectDay(id);
 case 'yesterday':case 'tomorrow':return selectDay(plus(day,act==='tomorrow'?1:-1),'agenda');
 case 'pickday':return submitBox('Scegli giorno',dates('Giorno','d',day),v=>{close();selectDay(v.d)},'Apri'),$('#edit').dataset.libero='1';
 case 'free':T.daysOff=T.daysOff.includes(day)?T.daysOff.filter(x=>x!==day):[...T.daysOff,day];return save('Programma aggiornato');
 case 'activity':return activityForm(get('activities',id));
 case 'newact':return activityForm();
 case 'person':costMember=id==='all'?'all':id.slice(1);return render();
 case 'spval':spVal=id;return render();
 case 'spcat':spCat=spCat===id?'':id;return render();
 case 'spday':spDay=spDay===id?'':id;return render();
 case 'spazzera':spCat='';spDay='';return render();
 case 'newmoney':return moneyForm();
 case 'expense':return moneyForm(get('money',id));
 case 'expfilter':expenseFilter=id;return render();
 case 'budget':{
  const n=presenti().length,totale=v=>+v>0?n>1?'In tutto '+money(v*n)+', per '+n+' persone.':'':'Lascia vuoto per non avere un budget.';
  submitBox('Budget del viaggio',input(n>1?'Budget a testa (€)':'Budget (€)','target',T.target||'','number','min="1" step=".01" inputmode="decimal"',false)+'<p id="intutto" aria-live="polite">'+totale(T.target)+'</p>',v=>{T.target=+v.target||0;save(T.target?'Budget aggiornato':'Budget tolto')});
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
 T[id]=T[id].filter(y=>y.id!==x);stopIndex=0;
 if(id==='books'&&(!T.piani||v.piano===T.piano))scollega(v.files||[]);
 if(id==='stops'){
   T.fav=T.fav.filter(f=>f!==x);
   for(const b of T.books)if(b.stop===x)b.stop='';
   if(cityIdeas===x)cityIdeas=''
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
 if(nav==='home')guPunta();
 if(nav!=='plan'||planResize)return;
 planResize=requestAnimationFrame(()=>{
   planResize=0;if(nav!=='plan')return;
   fitNames();
   if(!mapEngine)initMap()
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
 K.occupato=()=>modal.open||!!gesture||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
 K.altriHannoCambiato=()=>{if(nav==='quest')void qsLeggi()};   // le mosse di SideQuest non cambiano il viaggio: si rilegge solo la partita
 K.aggiorna=t=>{if(t&&t.id===T.id){T=t;riprendiAnnulli()}if(nav!=='trips')day=boundDay(day);render()};
 K.toast=toast;
 K.daDecidere=daDecidere;K.guardaMancanti=guardaMancanti;K.moduloModificato=toccato;
 modal.addEventListener('close',()=>{if(modal.open)return;if(modal.contains(statusBox))posaMessaggio();K.libero()});
 window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change',()=>{document.documentElement.dataset.theme=temaVero()});
 const {id,pagina}=daIndirizzo();
 nav=id===T.id?pagina:'home';
 day=during()||T.start;
 calendarMode=vistaScelta();
 if(!state.trips.length)nav='trips';
 history.replaceState(null,'',indirizzo());
 K.aeroporti?.().then(a=>{AEROPORTI=a;rinfrescaOggi()}).catch(()=>{})
}
render();riprendiAnnulli();
if(K.creazione()&&!modal.open)creazioneUI();
riprendiBozza();
