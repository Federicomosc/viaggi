'use strict';
// =============================================================
//  KIPPU: l'interfaccia e la sua logica (versione 2.4.4).
//  T è il viaggio aperto. Le azioni cambiano T e chiamano save(): ridisegna subito, e K
//  (main.ts → lib/sincro.ts) manda al server solo le righe cambiate.
//  Nella copia offline (portable) K non c'è: OFF è il viaggio salvato nel file.
//  È uno script classico, non un modulo: così la copia offline lo può includere com'è.
// =============================================================
const $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal'), statusBox=$('#status');
const OFF=window.KIPPU_OFFLINE, K=window.KIPPU;
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const ico=(k,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]||ICONS.Circle}</svg>`;
const click=(a,txt,cls='',attrs='')=>`<button type="button" class="${cls}" data-do="${esc(a)}" ${attrs}>${txt}</button>`;
const ib=(a,i,label,cls='icon',size=20)=>click(a,ico(i,size),cls,`title="${esc(label)}" aria-label="${esc(label)}"`);
const btn=(a,t,i='',cls='btn')=>click(a,(i?ico(i,17):'')+esc(t),cls);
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
const range=(a,b,year=false)=>short(a)+(a===b?'':' – '+short(b))+(year?' '+b.slice(0,4):'');
const money=(n,c='EUR')=>Number(n).toLocaleString('it-IT',{style:'currency',currency:c,maximumFractionDigits:n%1===0?0:2,minimumFractionDigits:n%1===0?0:2});
const cities=['Osaka','Kyoto','Nagoya','Kawaguchiko','Hakone','Yokohama','Tokyo'];
const sights=['Castello di Osaka','Kiyomizu-dera','Oasis 21','Lago Kawaguchi','Santuario di Hakone','Minato Mirai','Tokyo Tower'];
const notes=['Tra il castello e i canali di Dōtonbori, fermati per i takoyaki e le insegne luminose.','Passeggia tra i templi di Higashiyama e le case di legno di Gion.','Dalla torre panoramica di Sakae al castello, con una sosta per il miso katsu.','Guarda il Fuji dalla riva nord del lago, dove si affacciano i giardini di Oishi Park.','Un tratto a piedi lungo il lago Ashi, tra cedri, sorgenti termali e il torii sull’acqua.','Segui il lungomare fino ai magazzini di mattoni rossi e alla ruota panoramica.','Dalle strade di Asakusa alle luci di Shinjuku. Dedica un pomeriggio ai vicoli di Yanaka.'];
const tzNames=['Europe/Rome','Asia/Tokyo','Asia/Taipei','Europe/London','Europe/Paris','Europe/Zurich','America/Los_Angeles','America/New_York','Asia/Shanghai','Asia/Dubai','Asia/Bangkok','Australia/Sydney','UTC'];
const parserCache=new Map();
const zones=[...new Set([...tzNames,...(Intl.supportedValuesOf?.('timeZone')||[])])];
function instant(date,time,zone){
 const t=Date.parse(date+'T'+(time||'00:00')+'Z');
 const parser=parserCache.get(zone)||new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 parserCache.set(zone,parser);let ms=t;
 for(let i=0;i<3;i++){let p=Object.fromEntries(parser.formatToParts(ms).map(v=>[v.type,v.value]));const v=Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}Z`);if(v===t)return ms;ms+=t-v}
 return NaN
}
function duration(b){if(b.senzaFuso)return b.durata||'';let m=Math.round((instant(b.end,b.arr,b.toZone)-instant(b.date,b.dep,b.zone))/60000);return (Math.floor(m/60)?Math.floor(m/60)+' h ':'')+(m%60?m%60+' min':'')}
const types={flight:['Plane','Volo','red'],train:['TrainFront','Treno','blue'],hotel:['BedDouble','Hotel','sand'],bus:['Bus','Bus','blue'],car:['Car','Auto','green'],other:['Ticket','Altro','lilac']};
const acts={visit:['Landmark','Visita','red'],food:['Utensils','Cibo','sand'],tour:['Camera','Escursione','blue'],other:['MapPin','Altro','green']};
const colors=['red','blue','green','sand','lilac'];
const NAV={home:['Home','Panoramica'],plan:['CalendarDays','Programma'],map:['Map','Mappa'],book:['Ticket','Biglietti'],money:['Wallet','Spese'],bag:['Backpack','Valigia'],docs:['Files','Documenti']};
const initTrip=(name,start,end)=>({id:'',name,start,end,members:['Tu'],people:[],stops:[],books:[],activities:[],pack:[],docs:[],money:[],saldi:[],ideas:[],resolved:{},assign:{},daysOff:[],fav:[],target:0,cambi:{}});
const oggiQui=()=>new Date().toLocaleDateString('sv-SE');
let state=OFF?{trips:[OFF],selected:OFF.id,theme:'auto'}:K.stato;
let T=state.trips.find(t=>t.id===state.selected)||state.trips[0]||initTrip('Kippu',oggiQui(),oggiQui()),nav='home',day=T.start,stopIndex=0,bookFilter='all',expenseFilter='all',bagFilter='all',zoom=1,offlineDate=OFF?'Copia offline':'',formAction;
let notice;
function toast(text){statusBox.classList.remove('interactive');statusBox.textContent=text;statusBox.classList.add('visible');clearTimeout(notice);notice=setTimeout(()=>statusBox.classList.remove('visible'),3250)}
function localDate(zone='Europe/Rome'){return new Date().toLocaleDateString('sv-SE',{timeZone:zone})}
function travelZone(t){
 const route=[...t.books].filter(b=>b.type==='flight').sort((a,b)=>a.date.localeCompare(b.date));
 if(!route.length)return 'Europe/Rome';
 const latest=route.filter(b=>instant(b.end,b.arr,b.toZone)<=Date.now()).at(-1);
 return latest?.toZone||route[0].zone;
}
const during=()=>{let today=localDate(travelZone(T));return today>=T.start&&today<=T.end?today:''}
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
const packCount=()=>T.pack.filter(x=>x.done).length;
function tasks(){
 let ls=[];
 T.stops.forEach((s,i)=>{
 const booked=typ=>T.books.some(b=>(b.b?.trim().toLowerCase()===s.city.trim().toLowerCase())&&b.type===typ&&(typ==='hotel'?b.date<=s.start&&b.end>=s.end:b.end===s.start));
 if(i&&!['flight','bus','car','train'].some(booked))ls.push({k:'ride'+s.id,id:s.id,name:'Trasporto per '+s.city,desc:T.stops[i-1].city+' – '+s.city+' · '+short(s.start),i:'TrainFront',tone:'blue',kind:'ride'});
 if(diff(s.start,s.end)>0&&!booked('hotel'))ls.push({k:'stay'+s.id,id:s.id,name:'Hotel a '+s.city,desc:range(s.start,s.end)+' · '+nights(s),i:'BedDouble',tone:'sand',kind:'stay'});
 });
 for(const b of T.books.filter(b=>b.booked===false))ls.push({k:'verify'+b.id,kind:'pending',id:b.id,name:'Da prenotare · '+bookLabel(b),desc:short(b.date)+' · '+types[b.type][1],i:types[b.type][0],tone:'red'});
 if(packCount()<T.pack.length||!T.pack.length)ls.push({k:'pack',kind:'pack',name:'Completa la valigia',desc:packCount()+' di '+T.pack.length+' oggetti pronti',i:'Backpack',tone:'green'});
 const empty=days().filter(d=>!T.daysOff.includes(d)&&!T.activities.some(a=>a.date===d)&&!T.books.some(b=>[b.date,b.end].includes(d)));
 if(empty.length)ls.push({k:'empty',kind:'empty',id:empty[0],name:empty.length===1?'Un giorno da organizzare':empty.length+' giorni da organizzare',desc:long(empty[0]),i:'CalendarDays',tone:'lilac'});
 return ls.filter(q=>!T.resolved[q.k]);
}
function days(){return Array.from({length:diff(T.start,T.end)+1},(_,i)=>plus(T.start,i))}
function nights(s){let n=diff(s.start,s.end);return n===0?'In giornata':n+' '+(n>1?'notti':'notte')}
function cityAt(d){return T.stops.filter(s=>d>=s.start&&d<=s.end).at(-1)}
function close(){modal.close();modal.innerHTML='';formAction=null}
function show(title,html,wide=false){
 modal.className=wide?'wide':'';
 modal.innerHTML=`<div class="dhead"><h2 id="modalName">${esc(title)}</h2>${ib('close','X','Chiudi')}</div><div class="dbody">${html}</div>`;
 if(!modal.open)modal.showModal();modal.scrollTop=0;modal.querySelector('[autofocus]')?.focus()
}
function submitBox(title,body,fn,label='Salva',extra=''){
 show(title,`<form id="edit">${body}<div class="formerr" role="alert"></div><div class="actions">${extra}${btn('close','Annulla','','btn subtle')}<button class="btn redbtn">${label}</button></div></form>`);formAction=fn;
}
function save(msg,stay=false,repaint=true){
 if(!OFF)K.salva(T);
 if(!stay)close();if(repaint)render();if(msg)toast(msg);return true
}
// I ricordi di navigazione restano separati per viaggio e solo nella sessione corrente.
const rememberedDates=new Map();
const monthMemory=new Map();
const monthKey=d=>T.id+'|'+d.slice(0,7);
let shownScreen=null,gesture=null;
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
   rememberedDates.set(T.id,day);monthMemory.set(monthKey(day),day);fitNames();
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
const PAGINE={home:'panoramica',plan:'programma',map:'mappa',book:'prenotazioni',money:'spese',bag:'valigia',docs:'documenti'};
const indirizzo=()=>nav==='trips'?'/':'/trips/'+T.id+'/'+PAGINE[nav];
function segnaIndirizzo(){if(!OFF&&location.pathname!==indirizzo())history.pushState(null,'',indirizzo())}
function daIndirizzo(){
 const [,id,pagina]=location.pathname.match(/^\/trips\/(\d+)(?:\/.*?(\w+))?\/?$/)||[];   // anche /trips/7/altro/documenti: le notifiche già mandate
 return {id,pagina:id?Object.keys(PAGINE).find(k=>PAGINE[k]===pagina)||'home':'trips'}
}
if(!OFF)window.addEventListener('popstate',()=>{
 if(modal.open){close();history.pushState(null,'',indirizzo());return}
 const {id,pagina}=daIndirizzo();
 if(id&&id!==T.id)goTrip(id,pagina);else go(pagina)
});
function go(next,keep=false){
 if(!state.trips.length)next='trips';
 close();const previous=nav;
 if(!keep&&next==='plan'&&previous!=='map'&&withinTrip(rememberedDates.get(T.id))){
   day=rememberedDates.get(T.id);keep=true
 }
 if(!keep&&next==='map'&&previous==='plan'){
   mapMode='day';cityIdeas='';drawer=1;stopIndex=0;found=null;chosenMapDate=true;keep=true
 }
 if(next==='plan'&&previous!=='plan')calendarMode='month';if(!keep&&next==='map'){mapMode=during()?'day':'route';cityIdeas='';drawer=1;stopIndex=0}
 if(!keep&&next==='plan'&&previous==='map'&&mapMode==='route'){day=T.stops[stopIndex]?.start||day;month=day.slice(0,7)}
 if(!keep&&next==='plan'&&previous==='map')keep=true;
 if(keep)day=boundDay(day);
 nav=next;bookFilter='all';query=freshQuery();layoutMode='auto';docKind='all';docFind='';docScope='all';expenseFilter='all';bagFilter='all';if(!keep){day=during()||T.start;stopIndex=0;month=day.slice(0,7)}opened='';render();window.scrollTo(0,0)
}
const pageHead=(title,desc,action='')=>`<header class="pagehead"><div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>${action}</header>`;
const row=(act,icon,title,sub,extra='',cls='')=>click(act,`${icon}<span class="rowtext"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${extra}${ico('ChevronRight',18)}`,'row '+cls);
const empty=(icon,title,desc,cta='')=>`<div class="empty">${ico(icon,30)}<h3>${esc(title)}</h3><p>${esc(desc)}</p>${cta}</div>`;
const navbutton=(k,mobile=false)=>click('go:'+k,ico(NAV[k][0],21)+`<span>${mobile&&k==='home'?'Home':mobile&&k==='book'?'Biglietti':NAV[k][1]}</span>`,'navitem '+(nav===k?'active':''),'aria-label="'+(mobile&&k==='home'?'Home':mobile&&k==='book'?'Biglietti':NAV[k][1])+'" '+(nav===k?'aria-current="page"':''));
const temaVero=()=>state.theme==='auto'?(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches?'dark':'light'):state.theme;
const io=()=>OFF?{nome:T.members[0],foto:null,email:'Copia offline'}:K.io;
function render(){
 const oldtab=shownScreen&&shownScreen.nav!==nav?$('.tabs .navitem.active')?.getBoundingClientRect?.():null;
 if(nav==='plan')day=boundDay(day);
 cleanMap();document.documentElement.dataset.page=nav;
 document.documentElement.dataset.theme=temaVero();document.documentElement.dataset.vuoto=state.trips.length?'':'1';
 let main=({home:homePage,plan:planPage,book:bookPage,map:mapPage,money:moneyPage,bag:bagPage,docs:docsPage,trips:tripsPage}[nav]||homePage)();
 app.innerHTML=`<aside class="sidebar">
 ${click('go:home','<span class="logoart"></span>kippu','logo','aria-label="Kippu, panoramica"')}
 <nav aria-label="Viaggio"><div class="eyebrow">Il viaggio</div>${['home','plan','map','book'].map(k=>navbutton(k)).join('')}
 <div class="eyebrow tools">Strumenti</div>${['money','bag','docs'].map(k=>navbutton(k)).join('')}</nav>
 <div class="sidefoot">${btn('offline',OFF?'Copia offline':'Scarica viaggio',OFF?'CloudCheck':'CloudDownload','navitem offline')}${btn('settings','Impostazioni','Settings','navitem')}
 ${click('settings',faccia(io().nome,io().foto,38)+'<span><b>'+esc(io().nome)+'</b><small>'+esc(io().email)+'</small></span>'+ico('ChevronsUpDown',17),'profile')}</div>
 </aside>
 <div class="stage">
 <div class="topbar"><div class="crumb">${btn('go:trips','I miei viaggi','Luggage','bare')}${nav==='trips'?'':ico('ChevronRight',15)+click('trips',esc(T.name)+(T.name.includes(T.start.slice(0,4))?'':' '+T.start.slice(0,4))+ico('ChevronDown',15),'bare titletrip')}</div>
 <div class="mobileBrand">${click('go:home','<span class="logoart"></span>kippu','logo moblogo','aria-label="Kippu"')}${click('go:trips', 'Viaggi'+ico('ChevronDown',15),'tripswitch')}</div>
 <div class="utility">${ib('search','Search','Cerca nel viaggio')}${ib('bell','Bell','Promemoria','icon bell '+(tasks().length?'unread':''))}<span class="vsep"></span>${click('add',ico('Plus',21)+'<span>Aggiungi</span>','btn ink addtop','aria-label="Aggiungi"')}${click('more',faccia(io().nome,io().foto,32),'mobprof','aria-label="Profilo e strumenti"')}</div></div>
 <main>${OFF?'<div class="hint">Copia offline · modifiche temporanee. Scarica di nuovo per conservarle.</div>':''}${main}</main>
 <nav class="tabs" aria-label="Navigazione mobile">${['home','plan','map','book'].map(k=>navbutton(k,true)).join('')}${click('more',ico('LayoutGrid',21)+'<span>Altro</span>','navitem '+(['bag','docs','money'].includes(nav)?'active':''))}</nav></div>`;
 if(nav==='home'){
 const el=$('.deck');let t;
 if(el?.addEventListener){el.addEventListener('touchstart',e=>{t=e.touches[0]},{passive:true});el.addEventListener('touchend',e=>{if(!t)return;let dx=e.changedTouches[0].clientX-t.clientX;if(Math.abs(dx)>55&&Math.abs(e.changedTouches[0].clientY-t.clientY)<35&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-t.clientY)*2)$('[data-do="deck:'+-Math.sign(dx)+'"]')?.click();t=null},{passive:true})}}
 if(nav==='book'&&T.books.length)drawTickets(bookFilter!=='all');
 afterNavigation(oldtab);
 if(nav==='plan'||nav==='map')requestAnimationFrame(initMap);
 segnaIndirizzo();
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
 const count=diff(localDate(travelZone(t)),t.start),n=diff(t.start,t.end)+1;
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
function tripForm(create=false){
 let design=create?'auto':T.design||'auto',picture=create?'':T.picture,image,loading=false;
 submitBox(create?'Nuovo viaggio':'Viaggio e copertina',input('Nome del viaggio','name',create?'':T.name,'text','maxlength="40" placeholder="Es. Sicilia, Islanda, Parigi…"')+cols(input('Partenza','start',create?localDate():T.start,'date'),input('Ritorno','end',create?plus(localDate(),3):T.end,'date'))+`<div id="previewArt"></div><div class="coverchoices"></div>
 <div class="uploadLine"><label class="btn subtle">${ico('ImagePlus',18)} La tua foto<input id="artfile" type="file" accept="image/*" hidden></label><label id="printlab" hidden><input type="checkbox" id="print" checked> Effetto poster</label></div><small id="artnote">La copertina automatica usa il nome del viaggio. Puoi scegliere un paesaggio o caricare una foto dal telefono.</small>`,async v=>{
 if(loading)return err('Attendi il caricamento della foto.');
 if(diff(v.start,v.end)<0||diff(v.start,v.end)>365||!v.name.trim())return err('Scegli un nome e un intervallo valido entro 366 giorni.');
 if(create){
  const nuovo=OFF?Object.assign(initTrip(v.name.trim(),v.start,v.end),{id:uid()}):await K.crea({name:v.name.trim(),start:v.start,end:v.end,design,picture:design==='own'?picture:''});
  if(OFF)state.trips.push(nuovo);
  T=nuovo;state.selected=T.id;costMember='all';offlineDate='';mapMode='route';stopIndex=0;go('home');toast('Viaggio creato');return
 }
 if([...T.stops,...T.activities,...T.books.map(b=>b.type==='hotel'?b:{date:b.type==='flight'?plus(b.date,1):b.date,end:b.end>b.date?plus(b.end,-1):b.end})].some(x=>(x.start||x.date)<v.start||(x.end||x.date)>v.end))return err('Alcuni impegni sono fuori dalle date selezionate.');
 Object.assign(T,{...v,name:v.name.trim(),design,picture:picture||''});nav='home';day=T.start;save('Viaggio aggiornato');scrollTo(0,0)
 },create?'Crea viaggio':'Salva');
 const f=$('#edit'),preview=$('#previewArt'),gallery=$('.coverchoices');
 function draw(){
 const name=f.elements.name.value||'Il tuo viaggio',test={id:T.id,name,design,picture};
 preview.innerHTML=artwork(test)+'<b>'+esc(name)+'</b>';
 gallery.innerHTML=Object.entries({...designs,...(picture?{own:'Foto'}:{})}).map(([k,v])=>`<button type="button" class="designpick" data-design="${k}" aria-pressed="${k===design}">${k==='auto'?'<span class="painting autoicon">'+ico('Sparkles',21)+'</span>':artwork({...test,design:k})}<span>${v}</span></button>`).join('');
 $('#printlab').hidden=!(image&&design==='own')
 }
 f.elements.name.oninput=draw;gallery.onclick=e=>{let b=e.target.closest('[data-design]');if(!b)return;design=b.dataset.design;draw()};
 $('#print').onchange=()=>{picture=posterize(image,$('#print').checked);draw()};
 $('#artfile').onchange=async e=>{
 let file=e.target.files[0];if(!file)return;
 const u=URL.createObjectURL(file);loading=true;
 try{const img=new Image();img.src=u;await img.decode();if(!f.isConnected)return;picture=posterize(img,$('#print').checked);image=img;design='own';draw();$('#artnote').textContent='Foto elaborata sul dispositivo. Puoi passare dalla foto originale all’effetto poster prima di salvare.'}
 catch{err('Foto non leggibile. Prova con un JPG o PNG.')}finally{loading=false;URL.revokeObjectURL(u)}
 };draw()
}


const sectionHead=(name,action='',count='')=>`<div class="shead"><h2>${esc(name)}${count!==''?' <span class="count">'+count+'</span>':''}</h2>${action}</div>`;
const miniTitle=(b)=>b.type==='hotel'?b.name:b.a&&b.b?b.a+' – '+b.b:b.name;

let deckIndex=0,deckKey='',lastRemoved=null;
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
 <span class="railnote">${ico('TrainFront',15)} ${esc(duration(b))} ${b.seat?' · '+esc(b.seat):''}</span>`;
 if(b.type==='hotel')return `<span class="innhead"><span class="innwords"><span class="kmicro">${ico('BedDouble',17)} ${city}</span><b>${name}</b><small>${stayLength(b)}${b.area?' · '+esc(b.area):''}</small></span>${innArt(b)}</span>
 <span class="stayperiod">${[['Check-in',b.date,b.dep],['Check-out',b.end,b.arr]].map(([k,d,t],i)=>'<span class="'+(departure&&i?'roomOut':'')+'"><small>'+ico(i?'DoorOpen':'KeyRound',15)+k+'</small><b>'+short(d)+'</b> <em>'+esc(t)+'</em></span>').join('')}</span>`;


 if(b.type==='bus'||b.type==='car')return `<span class="roadtop"><b>${ico(types[b.type][0],20)}${name}</b>${details}</span>
 <span class="roadbody"><span>${esc(b.a)}<strong>${esc(b.dep)}</strong></span><span class="roadline">${ico(types[b.type][0],21)}</span><span>${city}<strong>${esc(b.arr)}</strong></span></span>`;
 return `<span class="entryticket"><span class="entrydate">${b.date.slice(-2)}<i>${fmt(b.date,{month:'short'})}</i></span><span>${ico('Ticket',20)}<b>${name}</b>${city} · ${esc(b.dep)}</span></span>`
}
function bookingToggle(b){
 return click('bookstate:'+b.id,`<span class="minicheck"><svg viewBox="0 0 18 18" aria-hidden="true"><path pathLength="1" d="M3 9.5 7 13 15 5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="confirmword">${isBooked(b)?'Prenotato':'Prenotato?'}</span>`,'bookstate '+(isBooked(b)?'ready':'pending'),`aria-pressed="${isBooked(b)}" aria-label="${isBooked(b)?'Segna da prenotare':'Segna come prenotato'} · ${esc(bookLabel(b))}"`)
}
function ticket(b,detail=false,home=false,departure=false){
 if(!b)return `<div class="card">${empty('Ticket','Nessuna prenotazione in arrivo','Aggiungi un biglietto o conferma quelli in sospeso.',btn(T.books.length?'go:book':'newbook',T.books.length?'Vedi biglietti':'Aggiungi prenotazione','Ticket','btn ink'))}</div>`;
 const body=ticketGraphic(b,departure);
 const data=`<span class="codearea">${b.code?click('copy:'+b.id,'<span>'+esc(b.code)+'</span>'+ico('Copy',15),'copyref','aria-label="Copia codice '+esc(b.code)+'"'):'<small>Codice assente</small>'}</span>`;
 return `<article class="coupon coupon-${b.type} ${!isBooked(b)?'unbooked':''} ${home?'homecoupon':''}" data-coupon="${b.id}">
 ${detail?'<div class="ticketmain">'+body+'</div>':click('ticket:'+b.id,body,'ticketmain','aria-label="Apri '+esc(types[b.type][1]+' '+bookLabel(b))+'"')}
 <div class="tearstrip">${home?data+btn('ticket:'+b.id,'Apri biglietto','Ticket','btn redbtn'):`${data}<span class="pendinglabel">Da prenotare</span>${bookingToggle(b)}`}</div>
 </article>`
}
function passStub(p){
 if(!p)return `<div class="blankstub">${ico('Tickets',34)}<b>Nessuna prenotazione in arrivo</b>${btn(T.books.length?'go:book':'newbook',T.books.length?'Tutti i biglietti':'Nuova prenotazione','Plus','btn subtle')}</div>`;
 const b=p.b,leg=isTransport(b),title=leg?esc(b.a)+' – '+esc(b.b):esc(b.name),label=b.type==='hotel'?p.out?'Check-out':'Check-in':types[b.type][1];
 const pair=(place,city)=>'<span><strong>'+esc(place)+'</strong><small>'+esc(city)+'</small></span>';
 const summary=b.type==='flight'?'<span class="flystub">'+pair(b.from||b.a,b.a)+airlineArt+pair(b.to||b.b,b.b)+'</span>':'<span class="otherstub">'+ico(types[b.type][0],29)+'<b>'+title+'</b></span>';
 const meta=leg?[b.name,b.number].filter(Boolean).join(' '):[b.b,b.type==='hotel'?stayLength(b):''].filter(Boolean).join(' · ');
 return `${click('ticket:'+b.id,`<span class="stubmeta"><b>${label}</b> ${dateTicket(p.out?b.end:b.date)} · ${esc(p.out?b.arr:b.dep)}</span>${summary}<span class="stubcompany">${esc(meta)}</span>`,'stubmain','aria-label="Apri '+label+' '+title+'"')}
 <div class="stubtools">${b.code?click('copy:'+b.id,ico('Copy',15)+esc(b.code),'stubcopy','aria-label="Copia codice '+esc(b.code)+'"'):'<span></span>'}${btn('ticket:'+b.id,'Apri biglietto','Ticket','btn ink')}</div>`
}
function homeStack(){
 const now=Date.now();
 const q=sortedBooks().filter(isBooked).flatMap(b=>[{b,m:instant(b.date,b.dep,b.zone)},...(b.type==='hotel'?[{b,m:instant(b.end,b.arr,b.toZone),out:true}]:[])]).filter(x=>x.m>now).sort((a,b)=>a.m-b.m);
 if(deckKey!==T.id||deckIndex>=q.length){deckKey=T.id;deckIndex=0}
 const p=q[deckIndex];
 return `<section class="nextdeck deck" data-size="${q.length}"><header><b>${!p?'Biglietti':deckIndex===0?'In arrivo':'Il tuo viaggio'}</b>${q.length>1?`<div class="decknav">${ib('deck:-1','ChevronLeft','Biglietto precedente','icon',16)}<span>${deckIndex+1} / ${q.length}</span>${ib('deck:1','ChevronRight','Biglietto successivo','icon',16)}</div>`:''}</header>${passStub(p)}</section>`
}

const freshQuery=()=>({q:'',on:'',city:'',state:'all'});
let query=freshQuery(),layoutMode='auto';
const compact=()=>layoutMode==='rows'||layoutMode==='auto'&&T.books.length>15;
const matchesFields=b=>(!query.on||(b.date<=query.on&&b.end>=query.on))&&
 (!query.city||[b.a,b.b].some(c=>clean(c)===clean(query.city)))&&
 (query.state==='all'||isBooked(b)===(query.state==='ready'));
const bookText=b=>clean([b.name,b.number,b.a,b.b,b.from,b.to,b.code,b.area,b.seat,b.via,b.note,b.date,b.end,short(b.date),long(b.date),long(b.end),b.dep,b.arr,types[b.type][1],booklet[b.type],...(b.files||[]).map(f=>f.name)].join(' '));
const ticketHits=b=>matchesFields(b)&&(!query.q||textMatch(bookText(b),query.q));
const refinements=()=>!!(query.on||query.city||query.state!=='all');
function bookFilters(){
 const cityList=[...new Set(T.books.flatMap(b=>[b.a,b.b]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'it'));
 const cityOpts={'':'Tutte le città',...Object.fromEntries(cityList.map(t=>[t,t]))};
 submitBox('Filtra biglietti',select('Città di partenza, arrivo o soggiorno','city',cityOpts,query.city)+select('Giorno del viaggio','on',{'':'Tutti i giorni',...Object.fromEntries(days().map(d=>[d,long(d)]))},query.on)+select('Stato','state',{all:'Tutti',ready:'Prenotati',pending:'Da prenotare'},query.state),data=>{
 Object.assign(query,data);close();drawTickets()
 },'Applica',btn('bookreset','Azzera','','textbtn'))
}
function compactTicket(b){
 const t=types[b.type],name=esc(bookLabel(b)),sub=isTransport(b)?b.name+' '+(b.number||''):(b.b||'');
 return `<article class="compactRow">${click('ticket:'+b.id,`<span class="stampDate"><b>${+b.date.slice(-2)}</b>${fmt(b.date,{month:'short'})}</span>
 <span class="tinyInfo"><small>${ico(t[0],14)}${t[1]} · ${esc(b.dep)}${b.end!==b.date?' · fino al '+short(b.end):''}</small><b>${name}</b>
 <span>${esc(sub)}${b.code?' · '+esc(b.code):''}</span></span>
 <span class="tinyState ${isBooked(b)?'ok':''}" aria-label="${isBooked(b)?'Prenotato':'Da prenotare'}">${ico(isBooked(b)?'CircleCheck':'CircleAlert',20)}</span>`,'compactOpen','aria-label="Apri '+esc(t[1])+' '+name+' · '+short(b.date)+' · '+(isBooked(b)?'Prenotato':'Da prenotare')+'"')} </article>`
}
function conditionChips(){
 const conditions=[query.city,query.on?short(query.on):'',query.state==='all'?'':query.state==='ready'?'Prenotati':'Da prenotare'].filter(Boolean).map(esc);
 const extra=conditions.length?'<div class="filterchips">'+click('refine',conditions.join(' · ')+ico('Pencil',15),'textbtn')+btn('bookreset','Azzera','X','textbtn')+'</div>':'';
 return extra
}
const noTickets=()=>empty('Search','Nessun biglietto trovato','Controlla i filtri o cerca un’altra città.',btn('bookreset','Mostra tutti','RotateCcw','btn ink'));
function bookingResults(mount=false){
 const all=sortedBooks(),filtered=mount?all:all.filter(ticketHits);
 const groups=Object.keys(booklet).map(k=>[k,filtered.filter(b=>b.type===k)]).filter(([k])=>T.books.some(b=>b.type===k));
 if(!groups.some(([k])=>k===bookFilter))bookFilter='all';
 const match=mount?all:filtered.filter(b=>bookFilter==='all'||b.type===bookFilter);
 const chips=[['all','Tutti',filtered.length],...groups.map(([k,a])=>[k,booklet[k],a.length])];
 const rail=chips.map(([k,n,c])=>click('bookfilter:'+k,n+' <span>'+c+'</span>','typeTab '+(k===bookFilter?'current':''),'aria-pressed="'+(k===bookFilter)+'"')).join('');
 const extra=conditionChips();
 const header=`<div class="typeStrip">${rail}</div><div class="walletConditions">${extra}</div><div class="displayTools"><span role="status">${match.length} ${match.length===1?'risultato':'risultati'}</span><div class="modebar">${btn('style:cards','Schede','Tickets',!compact()?'current':'')}${btn('style:rows','Elenco','List',compact()?'current':'')}</div></div>`;
 const gaps=tasks().filter(q=>q.kind==='stay');
 const showGaps=mount||(!query.q&&!refinements()&&['all','hotel'].includes(bookFilter));
 if(!match.length)return header+noTickets();
 if(compact())return header+'<div class="compactTickets card">'+match.map(compactTicket).join('')+'</div>'+(showGaps?hotelGaps(gaps):'');
 return header+`<div class="walletBody">${groups.filter(([k,a])=>a.length&&(mount||k===bookFilter||bookFilter==='all')).map(([k,a])=>`<section class="passGroup" data-kind="${k}"><header class="passGroupHead">${ico(types[k][0],21)}<h2>${booklet[k]}</h2><i></i>${ib('addkind:'+k,'Plus','Aggiungi '+types[k][1].toLowerCase(),'icon outline',18)}</header><div class="couponGrid">${a.map(b=>ticket(b)).join('')}</div>
 ${k==='hotel'&&showGaps?hotelGaps(gaps):''}</section>`).join('')}${showGaps&&!T.books.some(b=>b.type==='hotel')?hotelGaps(gaps):''}</div>`
}
function bookPage(){
 const n=T.books.length;
 return `<header class="walletTitle"><div><h1>Biglietti</h1><p id="reservedCount">${T.books.filter(isBooked).length} su ${n} prenotati</p></div><div>${ib('import','ScanText','Importa conferma','icon outline',20)}${btn('newbook','Nuovo','Plus','btn ink')}</div></header>
 ${n?`<div class="findrail"><div class="findfield">${ico('Search',19)}<input type="search" autocomplete="off" aria-label="Cerca biglietti" id="bookfind" placeholder="Città, codice, data…" value="${esc(query.q)}"></div>${btn('refine','Filtri','SlidersHorizontal','btn '+(refinements()?'ink':'tune'))}</div><div id="bookresults">${bookingResults(true)}${noTickets()}</div>`:empty('Tickets','Qui troverai i tuoi biglietti','Inserisci i dettagli del primo viaggio.',btn('newbook','Crea biglietto','Plus','btn ink'))}
 <div class="walletEnd">${btn('import','Compila da una mail o un biglietto','Mail','textbtn')}</div>`
}
// Each open wallet owns a stable set of nodes. Searching changes visibility only.
const wallets=new WeakMap();
function indexWallet(slot){
 const byId=new Map(T.books.map(b=>[String(b.id),b]));
 const rows=[...slot.querySelectorAll('.compactRow,.coupon')].map(node=>{
   const id=node.dataset.coupon??node.querySelector('.compactOpen').dataset.do.slice(7);
   return {node,b:byId.get(id),key:null}
 });
 const view={rows,mode:compact(),tabs:[...slot.querySelectorAll('.typeTab')],
   sections:[...slot.querySelectorAll('.passGroup')],gaps:[...slot.querySelectorAll('.gaproom')],
   status:slot.querySelector('[role=status]'),conditions:slot.querySelector('.walletConditions'),
   empty:slot.querySelector('.empty'),body:slot.querySelector('.walletBody,.compactTickets')};
 wallets.set(slot,view);return view
}
function drawTickets(reveal=false){
 const slot=$('#bookresults');if(!slot?.querySelectorAll)return;
 let v=wallets.get(slot);
 if(v&&v.mode!==compact()){
   const x=slot.querySelector('.typeStrip').scrollLeft;
   slot.innerHTML=bookingResults(true)+noTickets();
   slot.querySelector('.typeStrip').scrollLeft=x;
   v=null
 }
 if(!v)v=indexWallet(slot);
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
 const summary=n+(n===1?' risultato':' risultati');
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
 if(view.mode){
   const tmp=document.createElement('template');tmp.innerHTML=compactTicket(b);
   node.replaceChildren(...tmp.content.firstElementChild.childNodes)
 }else{
   node.classList.toggle('unbooked',!isBooked(b));
   node.querySelector('.bookstate').outerHTML=bookingToggle(b)
 }
 if(query.state!=='all')drawTickets()
}
document.addEventListener('input',e=>{
 if(e.target.id==='bookfind'){query.q=e.target.value;drawTickets()}
 if(e.target.id==='docfind'){docFind=e.target.value;drawDocs()}
 if(e.target.id==='docscope'){docScope=e.target.value;drawDocs()}
})


function hotelGaps(gaps){
 return gaps.map(q=>click('fix:'+q.k+':hotel',ico('BedDouble')+'<span><b>'+esc(q.name)+' da aggiungere</b><small>'+esc(q.desc)+'</small></span>'+ico('Plus'),'gaproom')).join('')
}
function flipBook(id,el){
 const b=get('books',id),newValue=!isBooked(b),box=el.closest('.coupon');
 if(!b||el.disabled)return;
 b.booked=newValue;
 if(!save('',true,false)){b.booked=!newValue;return}
 el.disabled=true;el.setAttribute('aria-pressed',String(newValue));
 el.setAttribute('aria-label',(newValue?'Segna da prenotare':'Segna come prenotato')+' · '+bookLabel(b));
 el.querySelector('.confirmword').textContent=newValue?'Prenotato!':'Prenotato?';
 el.classList.remove('spring','returning','pending','ready');
 el.classList.add(newValue?'spring':'returning');
 box.classList.toggle('unbooked',!newValue);
 const count=$('#reservedCount');if(count)count.textContent=T.books.filter(isBooked).length+' su '+T.books.length+' prenotati';
 const ms=matchMedia('(prefers-reduced-motion: reduce)').matches?0:newValue?845:335;
 setTimeout(()=>{
 el.disabled=false;el.classList.remove('spring','returning');el.classList.add(newValue?'ready':'pending');
 el.querySelector('.confirmword').textContent=newValue?'Prenotato':'Prenotato?';
 if(el.isConnected&&nav==='book'&&!modal.contains(el)&&query.state!=='all')drawTickets();
 },ms);
 if(modal.open&&modal.contains(el)){if(nav==='book')syncBooking(b);else render()}
}
const safeLink=url=>/^https?:\/\/[^\s]+$/i.test(url||'');
function details(b){
 const isHotel=b.type==='hotel';
 const times=[[(isHotel?'Check-in':'Partenza'),b.date,b.dep,b.zone],[(isHotel?'Check-out':'Arrivo'),b.end,b.arr,b.toZone]];
 const files=(b.files||[]).map(f=>`<div class="bookfile">${btn('getfile:'+b.id+':'+f.id,f.name,'FileText','textbtn')}${ib('detach:'+b.id+':'+f.id,'X','Rimuovi allegato','icon',16)}</div>`).join('');
 show(types[b.type][1]+' · '+bookLabel(b),ticket(b,true)+
 `<div class="tripinfo">${times.map(([l,d,t,z])=>`<div><small>${l}${b.senzaFuso?'':' · '+esc(z.split('/').pop().replaceAll('_',' '))}</small><b>${short(d)} · ${esc(t)}</b></div>`).join('')}</div>
 ${b.note?'<p>'+esc(b.note)+'</p>':''}${safeLink(b.url)?'<a href="'+esc(b.url)+'" target="_blank" rel="noopener noreferrer">'+ico('ExternalLink',16)+'Apri la prenotazione</a>':''}
 ${files}<div class="filetools"><label class="btn subtle">${ico('Plus',17)} Allega biglietto<input id="ticketfile" type="file" accept="application/pdf,image/*" hidden></label>${btn('downloadticket:'+b.id,'Esporta','Download','btn subtle')}</div>
 <small id="filehint">PDF o foto fino a 4 MB: li vedono tutti quelli del viaggio. Questa scheda non vale come titolo di viaggio.</small>
 <div class="actions">${directions(isHotel?validXY(b.xy)?b.xy.join(','):[b.name,b.area,b.b].filter(Boolean).join(' '):b.b||b.name)}${del('books',b.id)}${btn('editbook:'+b.id,'Modifica','Pencil','btn ink')}</div>`);
 const upload=$('#ticketfile');
 upload.onchange=async()=>{
 const f=upload.files[0],hint=$('#filehint');if(!f)return;
 upload.disabled=true;hint.textContent='Carico il file…';
 try{
  if(OFF)(b.files??=[]).push({id:uid(),name:f.name,tipo:f.type,dimensione:f.size,data:await fileData(f)});else await K.allega(T,b,f);
  if(upload.isConnected)details(b)
 }catch(x){hint.textContent=x.message}finally{upload.disabled=false}
 }
}


const taskRow=q=>row('task:'+q.k,dot(q.i,q.tone,22),q.name,q.desc,T.assign[q.k]!==undefined?avatar(T.assign[q.k],28):'','task');
function starter(){
 return hero()+`<section class="startTrip">${sectionHead('Organizza il viaggio',ib('custom','Pencil','Modifica viaggio','icon outline',17))}
 <div class="card starterlist">
 ${row('newstop',dot('MapPinned','red',23),'Aggiungi la prima tappa','Scegli una città e le date del soggiorno.')}
 ${row('newbook',dot('Ticket','blue',23),'Inserisci una prenotazione','Volo, treno, hotel o altro.')}
 ${row('newact',dot('CalendarPlus','sand',23),'Pianifica un’attività','Inserisci un luogo o un orario.')}
 ${row('invite',dot('Users','green',23),'Chi viene con te?',presenti().length===1?'Invita i tuoi compagni.':presenti().length+' partecipanti')}
 </div></section><section class="routeblock">${sectionHead('Strumenti')}<div class="quick">${[row('go:money',dot('Wallet','green'),'Spese del gruppo',money(totalPaid())+' già pagati'),row('go:bag',dot('Backpack','sand'),'Prepara la valigia',packCount()+' di '+T.pack.length+' oggetti pronti'),row('go:docs',dot('LockKeyhole','blue'),'Documenti',T.docs.filter(x=>x.priv).length+' privati')].join('')}</div></section>`
}
function homePage(){
 if(!T.stops.length&&!T.books.length&&!T.activities.length)return starter();
 const ts=tasks(),now=during(),clock=new Date().toLocaleTimeString('it-IT',{timeZone:travelZone(T)}).slice(0,5);
 const upcomingAct=now&&T.activities.filter(a=>a.date===now&&a.time>=clock).sort((a,b)=>a.time.localeCompare(b.time))[0];
 const start=now?cityAt(now):T.stops[0];
 const cityDeck=`<section class="cityShelf">${sectionHead('Guide delle città',`<div class="inline">${btn('go:map','Mappa','Map','textbtn')}${T.stops.length>2?ib('prev','ChevronLeft','Tappe precedenti','icon outline',17)+ib('next','ChevronRight','Tappe successive','icon outline',17):''}</div>`)}
 <div class="cityrail">${T.stops.map((s,i)=>click('city:'+i,`<span class="viewpic">${stopPic(s)}<span class="cityStay">${nights(s)}</span></span><span class="postName"><b>${esc(s.city)}</b><small>${range(s.start,s.end)}</small></span>${s.visited?travelStamp(s):''}`,'postcity '+(s===start?'firststay':''),'style="--city:'+stopInk(s)+'" aria-label="Guida di '+esc(s.city)+' · '+range(s.start,s.end)+'"')).join('')}${click('newstop',ico('Plus',24)+'Aggiungi tappa','postcity addstop')}</div></section>`;
 const actions=[['docs','Files','Documenti'],['money','Wallet','Spese'],['bag','Backpack','Valigia'],['offline','CloudDownload','Offline']];
 return `<div class="dispatch">${hero()}${homeStack()}</div>
 ${now?`<div class="today card">${row('day:'+now,dot('Sun','sand'),'Oggi · '+long(now),upcomingAct?upcomingAct.time+' · '+upcomingAct.name:'Guarda il programma di oggi')}</div>`:''}
 ${T.stops.length?cityDeck:'<div class="firststop">'+row('newstop',dot('MapPinPlus','red'),'Da dove cominci?','Aggiungi la prima tappa del viaggio.')+'</div>'}
 <div class="footgrid"><div class="travelstuff">${passportButton()}<div class="accesspad">${actions.map(([k,ic,t])=>click(k==='offline'?k:'go:'+k,ico(ic,22)+t)).join('')}</div></div>
 <section class="homeTasks">${sectionHead('Da sistemare',btn('tasks','Vedi tutto','','textbtn'),ts.length)}<div class="card taskcard">${ts.length?ts.slice(0,3).map(taskRow).join(''):empty('CircleCheckBig','Tutto pronto','Hai completato gli impegni del viaggio.',btn('tasks','Rivedi attività','','btn subtle'))}</div></section></div>`
}

function tripsPage(){
 const nuovo=btn('newtrip','Nuovo viaggio','Plus','btn ink');
 return pageHead('I miei viaggi','Scegli un viaggio o inizia a organizzare la prossima partenza.',state.trips.length?nuovo:'')+
 (state.trips.length?`<div class="trips">${state.trips.map(t=>click('selecttrip:'+t.id,hero(t,true),'tripcover')).join('')}</div>`:
 empty('Luggage','Nessun viaggio, per ora','Crea il primo, oppure apri il link d’invito che ti ha mandato un amico.',nuovo+btn('settings','Impostazioni','Settings','btn subtle')))
}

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
const geo=v=>localPlaces.get(clean(v))||null;
const miniPic=(i,icon='MapPin',tone='red')=>i==null?dot(icon,tone,23):`<span class="placepic" style="--x:${i%4*100/3}%;--y:${Math.floor(i/4)*100/3}%"></span>`;
const picIndex=a=>types[a.type]?null:stopsData.find(p=>p[0]===a.name)?.[3];
const stopsAt=d=>T.stops.filter(s=>s.start<=d&&d<=s.end);
const hotelAt=d=>T.books.find(b=>b.type==='hotel'&&b.date<=d&&d<b.end);
const hasEvent=d=>T.activities.some(a=>a.date===d)||T.books.some(b=>[b.date,b.end].includes(d));
function scheduleFor(d){
 let rows=T.activities.filter(a=>a.date===d).map(a=>({...a,ref:'activity:'+a.id,icon:acts[a.kind][0],tone:acts[a.kind][2],tag:a.kind==='food'&&a.time?(a.time<'11'?'Colazione':a.time<'17'?'Pranzo':'Cena'):acts[a.kind][1]}));
 for(const b of T.books){
 const obj={...b,ref:'ticket:'+b.id,icon:types[b.type][0],tone:types[b.type][2],tag:types[b.type][1],booking:true},hotel=b.type==='hotel';
 if(d===b.date)rows.push({...obj,time:b.dep,name:hotel?'Check-in · '+b.name:miniTitle(b),place:hotel?b.b:b.name+' '+(b.number||''),point:hotel?b.b:b.from||b.a,until:d===b.end?b.arr:null});
 if(d===b.end&&b.end!==b.date)rows.push({...obj,time:b.arr,name:hotel?'Check-out · '+b.name:'Arrivo · '+b.b,place:hotel?b.b:b.name,point:b.to||b.b})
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
 ${btn('pickday','Scegli una data','CalendarDays','btn subtle full')}${btn('newstop','Aggiungi tappa','Plus','btn ink full')}`)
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
 <div class="dayTools"><span>Giorno ${n} di ${len}${d===during()?' · Oggi':''}</span>${goBtn(-1,n===1)}${goBtn(1,n===len)}</div>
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

function planPage(){
 const schedule=scheduleFor(day),stop=cityAt(day),hotel=hotelAt(day),free=T.daysOff.includes(day);
 const label=dayPlace(day);
 const parts=[['Senza orario','Clock3',''],['Mattina','Sunrise','09:00'],['Pomeriggio','Sun','15:00'],['Sera','Moon','20:00']];
 const agenda=parts.map(([name,icon,time],i)=>{
 const events=schedule.filter(a=>(!a.time?0:a.time<'12'?1:a.time<'18'?2:3)===i);
 if(!events.length)return '';
 return `<section class="daypart"><div class="parttitle">${ico(icon,19)}<h3>${name}</h3></div>
 ${events.map(a=>`<div class="event ${opened===a.id?'opened':''}">
 ${a.via&&!a.booking?'<div class="arrival">'+ico(/pied/i.test(a.via)?'Footprints':'TrainFront',14)+esc(a.via)+'</div>':''}
 ${click(a.booking?a.ref:'expand:'+a.id,`<span class="clock">${esc(a.time||'—')}${a.until?'<small>alle '+esc(a.until)+'</small>':''}</span>${miniPic(picIndex(a),a.icon,a.tone)}<span class="eventbody">${a.booking&&!isBooked(a)?'<span class="kicker needs">Da prenotare</span>':''}<b>${esc(a.name)}</b>${a.place?'<small>'+esc(a.place)+'</small>':''}${a.reserve?'<em>Prenotato · '+esc(a.reserve)+'</em>':''}</span>${ico(a.booking?'ChevronRight':opened===a.id?'ChevronUp':'ChevronDown',16)}`,'eventrow',a.booking?'':'aria-expanded="'+(opened===a.id)+'"')}
 ${opened===a.id?'<div class="eventtools">'+directions(a.xy?.join(',')||a.name+' '+(a.place||''))+btn('activity:'+a.id,'Modifica','Pencil','btn ink')+del('activities',a.id)+'</div>':''}
 </div>`).join('')||btn('addat:'+i,'Aggiungi attività','Plus','addempty')}
 </section>`
 }).join('');
 return `<div class="planwrap"><div class="plancol">${planHeading()}${monthGrid()}
 <section class="dayAgenda">${dayHeading(day)}
 ${!schedule.length?btn('free',free?'Giornata libera · Annulla':'Lascia la giornata libera','Coffee','btn subtle full'):''}
 ${free&&!schedule.length?'':agenda+btn('newact','Aggiungi attività','Plus','agendaAdd')}
 ${hotel&&!schedule.some(a=>a.booking&&a.id===hotel.id)?row('ticket:'+hotel.id,dot('BedDouble','blue'),'Notte · '+hotel.name,hotel.b+' · check-out '+short(hotel.end),'','hotelrow'):''}
 </section></div>
 <aside class="plangeo"><div class="apart inline"><h2>${esc(label)}</h2>${btn('daymap','Apri mappa','Maximize2','textbtn')}</div><div id="geo" class="planmap"></div>
 ${stop?click('city:'+T.stops.indexOf(stop),stopPic(stop)+'<span class="citylabel"><b>'+esc(stop.city)+'</b><small>'+nights(stop)+' · '+range(stop.start,stop.end)+'</small></span>','citycard planphoto'):''}
 <small>Gli orari sono locali. Le prenotazioni compaiono automaticamente nel programma.</small></aside></div>`
}


const filters=(name,items,on)=>`<div class="filters">${Object.entries(items).map(([v,n])=>btn(name+':'+v,n,'','filter '+(v===on?'on':''))).join('')}</div>`;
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
 })
}
function markerLabel(p,i,mode){
 return mode==='near'?ico(p.icon||'MapPin',17):mode==='ideas'?ico('Star',17):p.type==='hotel'?ico('BedDouble',17):i+1
}
function chooseMap(mode,d=day,n=0){
 mapMode=mode;day=d;month=d.slice(0,7);stopIndex=n;drawer=1;found=null;chosenMapDate=mode==='day';go('map',true)
}
const mButton=(mode,label,i)=>click('mapview:'+mode,ico(i,17)+esc(label),mapMode===mode?'selected':'');

let nearby=null,around=null,nearSeq=0,scene3D=null,cityIdeas='',lastCategory='sight',tiltInit=0;
const views={route:'Viaggio',day:'Giorno',ideas:'Idee'};
const kinds={sight:['Da vedere','Landmark','tourism:attraction'],food:['Mangiare','Utensils','amenity:restaurant'],coffee:['Caffè','Coffee','amenity:cafe'],museum:['Musei','Building2','tourism:museum'],park:['Parchi','Trees','leisure:park'],shop:['Konbini','Store','shop:convenience']};
function mapPage(){
 const n=mapped().length;stopIndex=Math.max(0,Math.min(stopIndex,n-1));
 const selected=mapMode==='day'?short(day):views[mapMode]||'Cerca';
 return `<div class="maplayout" data-height="${drawer}"><div class="viewport">
 <div id="geo" aria-label="Mappa interattiva"></div>
 <div class="maptop"><div class="mapactions">${click('places',ico('Search',19)+'<span>Cerca sulla mappa</span>','mapsearch')+click('whichmap',ico('CalendarDays',17)+selected+ico('ChevronDown',14),'mapchoice','aria-label="Cambia vista · '+selected+'"')}</div>
 ${mapMode==='near'?`<div class="searchRow">${btn('morehere','Cerca in questa zona','RefreshCw','btn ink')+ib('mapview:route','X','Chiudi risultati','icon')}</div>`:''}</div>
 <div class="mapcontrol">${ib('reframe','Scan','Mostra il percorso','icon')+ib('where','LocateFixed','La mia posizione','icon')+(OFF?'':btn('tilt','3D','','icon tiltbutton'))+ib('larger','Plus','Ingrandisci','icon mag')+ib('smaller','Minus','Riduci','icon mag')}</div>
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
 if(p&&!route)actions=`<div class="placeButtons">${btn('placeinfo','Dettagli','BookOpen','textbtn')+btn('around','Vicino','Compass','textbtn')+(near?btn('savemap',saved(p)?'Salvato':'Salva','Star','textbtn'):daily?btn('day:'+day,'Agenda','CalendarDays','textbtn'):btn(p.action,'Programma','Plus','textbtn'))}</div>`;
 const titlebar=`<div class="drawerTitle"><div><h2>${esc(title)}</h2><small>${esc(sub)}</small></div><div class="inline">${items.length>1?ib('mprev','ChevronLeft','Luogo precedente','icon')+ib('mnext','ChevronRight','Luogo successivo','icon'):''}${near?ib('photolist','LayoutGrid','Elenco e foto','icon ink'):ib(route?'newstop':daily?'newact':'places','Plus',route?'Aggiungi tappa':daily?'Aggiungi attività':'Nuova idea','icon ink')}</div></div>`;
 return titlebar+
 (p?`<div class="focusCard">
 ${click('placeinfo',`${photoFor(p)}<span class="rowtext"><b>${esc(p.name)}</b><small>${esc(p.subtitle)}${!p.xy||p.approx?' · posizione indicativa':''}</small>
 ${route?'<small class="whereSleep '+(!hotel&&s?.start!==s?.end?'missing':'')+'">'+ico('BedDouble',14)+esc(hotelText)+'</small>':''}</span>${ico('ChevronRight',16)}`,'currPoint','aria-label="Dettagli di '+esc(p.name)+'"')}
 ${chips+actions}</div>`:`<div class="noPoints">${daily?'Giornata libera. Aggiungi un’attività o scegli un altro giorno.':route?'Aggiungi la prima tappa per disegnare il percorso.':near?'Nessun risultato. Sposta la mappa e ripeti la ricerca.':'Cerca un luogo sulla mappa e salvalo qui.'}${cityIdeas&&mapMode==='ideas'?btn('mapview:ideas','Tutte le idee','Star','textbtn'):''}</div>`)+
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
 const direct=directions(p.xy&&!p.approx?p.xy.join(','):p.name+' '+(p.place||''));
 const primary=p.s?btn(p.action,'Apri tappa','MapPin','btn ink'):mapMode==='day'&&p.action?btn(p.action,p.booking?'Biglietto':'Modifica',p.booking?'Ticket':'Pencil','btn ink'):mapMode==='ideas'&&p.action?btn(p.action,'Programma','Plus','btn ink'):btn('planplace','Programma','Plus','btn ink');
 const image=photoFor(p),isImage=/sheetphoto|placepic/.test(image);
 const meta=[p.subtitle||p.desc||p.place,p.via&&!p.booking?'Come arrivare · '+p.via:'',p.reserve?'Prenotato · '+p.reserve:'',p.approx?'Posizione indicativa':''].filter(Boolean);
 const placeLink=!OFF&&p.wiki&&/^https:\/\/[a-z]+\.wikipedia\.org\//.test(p.wiki)?'<a href="'+esc(p.wiki)+'" target="_blank" rel="noopener noreferrer">Wikipedia '+ico('ExternalLink',16)+'</a>':'';
 show(p.name,`${isImage?'<div class="dphoto">'+image+'</div>':''}<div class="placeMeta">${meta.map(m=>'<p>'+esc(m)+'</p>').join('')}</div>
 <div class="actions">${direct}${primary}</div>
 <div class="placeOptions">${p.xy?btn('aroundpicked','Cosa c’è vicino','Compass','btn subtle full'):''}
 ${mapMode==='ideas'&&p.action?btn('dropidea:'+stopIndex,'Togli dalle idee','Trash2','btn subtle full'):p.xy&&!p.s?btn('savepicked',saved(p)?'Nelle idee':'Salva nelle idee','Star','btn subtle full'):''}${placeLink}</div>`)
}
function hookupDrawer(){
 const grip=$('.grab');if(!grip)return;moveChip();
 let start=null,height,then,limit,frame=0,delta=0;
 const box=$('.maplayout');
 grip.onpointerdown=e=>{
   start=e.clientY;then=Date.now();height=$('.drawer').offsetHeight;
   limit=box.clientHeight;grip.setPointerCapture(e.pointerId)
 };
 grip.onpointermove=e=>{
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
 grip.onpointerup=finish;grip.onpointercancel=finish;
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
 const c=mapEngine.getCenter();
 around=p&&p.xy?{name:p.name,xy:p.xy}:{name:'questa zona',xy:[c.lat,c.lng]};
 show('Cosa c’è vicino?',`<h3>${esc(around.name)}</h3>${catUI()}<small>${OFF?'Risultati presenti nel viaggio.':'Cerco nel viaggio e, se disponibile, online con OpenStreetMap o Wikipedia. La ricerca usa il centro della zona.'}</small>`)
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
 const tag=kinds[kind][2];
 const args=new URLSearchParams({q:tag.split(':')[1],limit:24,lat,lon,bbox:bounds,osm_tag:tag});
 const res=await fetch('https://photon.komoot.io/api/?'+args,opt);if(!res.ok)throw Error();
 return (await res.json()).features.filter(p=>p.properties.name).map(p=>({name:p.properties.name,place:[p.properties.street,p.properties.city].filter(Boolean).join(' · '),xy:p.geometry.coordinates.slice(0,2).reverse()}))
}
async function explore(kind,again=false){
 let point=again?null:around;
 const current=mapEngine.getCenter(),center=point?.xy||[current.lat,current.lng];
 const rad=point?5:Math.min(55,Math.max(1.5,distance(center,[mapEngine.getBounds().getNorth(),current.lng])*1.15));
 const seq=++nearSeq,rows=localPoints(kind,center,rad);
 show(kinds[kind][0],`<div class="searchwait">${ico('Compass',24)}<b>Cerco vicino a ${esc(point?.name||'questa zona')}…</b></div>`);
 const waiting=$('.searchwait');let ok=!!OFF;
 if(!OFF){try{rows.push(...await publicPlaces(kind,center,rad));ok=true}catch{}}
 if(seq!==nearSeq||!waiting?.isConnected||!modal.open)return;
 lastCategory=kind;
 nearby=rows.filter(x=>validXY(x.xy)&&distance(center,x.xy)<=rad)
 .map(x=>({...x,dist:distance(center,x.xy),icon:kinds[kind][1],subtitle:kmtext(distance(center,x.xy))+(x.place?' · '+x.place:'')}))
 .sort((a,b)=>a.dist-b.dist).filter((x,i,l)=>l.findIndex(p=>clean(p.name)===clean(x.name)&&distance(p.xy,x.xy)<.2)===i).slice(0,30);
 if(!nearby.length){
 const ext=OFF?'':`<a class="btn ink" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/${encodeURIComponent(kinds[kind][0])}/@${center[0]},${center[1]},15z">Cerca su Google Maps</a>`;
 return show(kinds[kind][0],'<p>'+(ok?'Nessun risultato in questa zona.':'Fonte online non disponibile e nessun risultato locale.')+' Puoi scegliere un’altra categoria o spostare la mappa.</p>'+catUI()+ext)
 }
 chooseMap('near');if(!ok)toast('Mostro i luoghi disponibili nel viaggio.')
}
function photoList(sort='dist'){
 const list=nearby.map((p,i)=>({...p,i}));if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));if(sort==='photo')list.sort((a,b)=>Number(!!(b.thumb||b.pic!=null))-Number(!!(a.thumb||a.pic!=null)));
 const wiki=list.some(p=>p.wiki);
 show('Luoghi in zona',filters('sortnear',{dist:'Più vicini',photo:'Con foto',name:'A–Z'},sort)+'<div class="exploregrid">'+list.map(p=>click('looknear:'+p.i,photoFor(p)+'<b>'+esc(p.name)+'</b><small>'+esc(p.subtitle)+'</small>','foundtile')).join('')+'</div>'+(wiki?'<small>Foto da Wikimedia Commons. Apri la voce Wikipedia per autore e licenza.</small>':'')+btn('close','Torna alla mappa','Map','btn ink'))
}
let streetSource;
function loadStreets(){
 if(window.kippuLayer)return Promise.resolve();
 if(!streetSource)streetSource=new Promise((ok,no)=>{
 const tag=document.createElement('script');tag.src=K.risorse.strade;tag.async=true;tag.onload=ok;tag.onerror=()=>{streetSource=null;no()};document.head.append(tag)
 });
 return streetSource
}
function streets(map,mode,div){
 const min=mode==='route'?10:3;
 const credits=div.parentElement.querySelector('.credits');
 let base,relief,attrib,streetText='';
 function credit(text){
 streetText=text;
 if(credits)credits.innerHTML=map.getZoom()>=min?text:'Natural Earth';
 else if(text){if(attrib)map.removeControl(attrib);attrib=L.control.attribution({prefix:false}).addTo(map).addAttribution(text)}
 }
 const osm='<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
 let tried=false,errors=0;
 function standard(){
 if(tried||map!==mapEngine)return;
 tried=true;map.streetFallback=true;map.fire('streetfallback');if(base)map.removeLayer(base);
 if(relief){map.removeLayer(relief);relief=null;map.raised=false}
 base=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{minZoom:min,maxZoom:18,keepBuffer:1,noWrap:true,updateWhenIdle:true,className:'streets'});
 base.once('tileload',()=>credit(osm));base.addTo(map);
 map.toggleRelief=null;
 if($('.tiltbutton')&&!hasGL())$('.tiltbutton').hidden=true
 }
 map.on('zoomend',()=>{
 if(credits)credit(streetText||'Natural Earth');
 if(map.raised&&map.getZoom()<14.6&&map.toggleRelief){map.savedCenter=null;map.toggleRelief(false)}
 });
 loadStreets().then(()=>{
 if(map!==mapEngine)return;
 base=window.kippuLayer(min);
 credit('<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · '+osm);
 base.on('tileerror',()=>{if(++errors>=2)standard()});base.addTo(map);
 map.toggleRelief=(on,pt)=>{
 if(tried||map!==mapEngine)return;
 const b=$('.tiltbutton');if(b)b.textContent=on?'2D':'3D';
 if(relief){map.removeLayer(relief);relief=null}
 map.raised=on;
 if(!on){if(map.savedCenter)map.setView(map.savedCenter,map.savedZoom,{animate:false});if(!map.hasLayer(base))map.addLayer(base);return}
 map.savedCenter=map.getCenter();map.savedZoom=map.getZoom();map.removeLayer(base);
 map.setView(pt,16.75,{animate:false});
 relief=window.kippuLayer(15,true);relief.setZIndex(2);relief.on('tileerror',()=>{if(!relief||mapEngine!==map)return;map.toggleRelief(false);toast('Rilievo degli edifici non disponibile in questa zona.')});relief.addTo(map);
 toast('Edifici in rilievo · Tocca 2D per tornare alla vista iniziale')
 }
 }).catch(standard)
}

let threeLoader;
function leave3D(){
 tiltInit++;
 if(scene3D){try{scene3D.remove()}catch{}scene3D=null}
 document.querySelector('#tiltMap')?.remove?.();document.querySelector('.viewport')?.classList?.remove('tilted');
 const b=document.querySelector('.tiltbutton');if(b&&b.tagName)b.textContent='3D'
}
function projectionLib(){
 if(window.maplibregl)return Promise.resolve();
 if(!threeLoader)threeLoader=new Promise((ok,no)=>{
 const l=document.createElement('link');l.rel='stylesheet';l.href=K.risorse.maplibreCss;document.head.append(l);
 const t=document.createElement('script');t.src=K.risorse.maplibre;t.async=true;t.onload=ok;t.onerror=()=>{threeLoader=null;no()};document.head.append(t)
 });
 return threeLoader
}
let glSupported;
function hasGL(){
 if(glSupported!==undefined)return glSupported;
 try{const ctx=document.createElement('canvas').getContext('webgl2');glSupported=!!ctx;ctx?.getExtension('WEBGL_lose_context')?.loseContext()}catch{glSupported=false}
 return glSupported
}
async function tilt(){
 if(scene3D||$('#tiltMap'))return leave3D();
 const p=mapped()[stopIndex],latlng=p?.xy||[mapEngine.getCenter().lat,mapEngine.getCenter().lng],seq=++tiltInit;
 if(mapEngine.toggleRelief&&(!hasGL()||mapEngine.raised))return mapEngine.toggleRelief(!mapEngine.raised,latlng);
 const vp=$('.viewport'),slot=document.createElement('div');slot.id='tiltMap';slot.innerHTML='<span class="tiltload">Carico la vista 3D…</span>';vp.append(slot);vp.classList.add('tilted');$('.tiltbutton').textContent='2D';
 const fail=(msg='Cartografia 3D non disponibile. Resta attiva la mappa 2D.')=>{if(seq===tiltInit){leave3D();if(mapEngine?.toggleRelief)return mapEngine.toggleRelief(true,latlng);toast(msg)}};
 const limit=setTimeout(()=>{if(slot.querySelector('.tiltload'))fail()},14000);
 try{
 if(!hasGL())return fail('Per il 3D serve WebGL 2. Puoi usare la mappa 2D.');
 await projectionLib();if(seq!==tiltInit)return;
 const resp=await fetch('https://tiles.openfreemap.org/styles/positron',{signal:AbortSignal.timeout(8000)});
 if(!resp.ok)throw Error();const style=await resp.json();if(seq!==tiltInit)return;
 style.layers=style.layers.filter(l=>!/poi|road_label|road_shield|housenumber|oneway|transit|airport_label/i.test(l.id));
 const source=style.layers.find(l=>l['source-layer']==='building')?.source||Object.keys(style.sources)[0];
 const q=style.layers.findIndex(l=>l.type==='symbol');
 style.layers.splice(q<0?style.layers.length:q,0,{id:'kippu-buildings',source,'source-layer':'building',type:'fill-extrusion',minzoom:13,paint:{'fill-extrusion-color':'#bdc9ce','fill-extrusion-opacity':.88,'fill-extrusion-height':['coalesce',['get','render_height'],9],'fill-extrusion-base':['coalesce',['get','render_min_height'],0]}});
 const canvas=document.createElement('div');canvas.className='tiltcanvas';slot.append(canvas);
 const scene=scene3D=new maplibregl.Map({container:canvas,style,center:[latlng[1],latlng[0]],pitch:58,bearing:-18,zoom:16.1,attributionControl:false});
 scene.addControl(new maplibregl.AttributionControl({compact:true}),'bottom-left');
 scene.addControl(new maplibregl.NavigationControl({showZoom:false,visualizePitch:true}),'bottom-right');
 scene.on('error',e=>{if(e.sourceId===source&&!e.tile)fail()});
 scene.on('load',()=>{if(seq!==tiltInit)return;clearTimeout(limit);slot.querySelector('.tiltload')?.remove()});
 const arr=mapped();arr.forEach((v,i)=>{if(!validXY(v.xy)||v.approx)return;const b=document.createElement('button');b.className='pin3d'+(i===stopIndex?' active':'');b.innerHTML=markerLabel(v,i,mapMode);b.setAttribute('aria-label',v.name);b.dataset.n=i;b.onclick=()=>shiftMap(i); new maplibregl.Marker({element:b}).setLngLat([v.xy[1],v.xy[0]]).addTo(scene)});
 }catch{fail()}
}


function shiftMap(i,fly=true){
 const items=mapped(); if(!items.length)return;
 stopIndex=(i+items.length)%items.length;
 const p=items[stopIndex],panel=$('.drawerInner');
 panel.innerHTML=sheetHTML();panel.scrollTop=0;
 if(drawer!==1){drawer=1;$('.maplayout').dataset.height='1'}
 moveChip();markers.forEach((m,j)=>{if(!m)return;m.setZIndexOffset(j===stopIndex?1200:0);m.getElement()?.classList.toggle('sel',j===stopIndex)});
 if(mapEngine?.raised&&validXY(p.xy)&&fly){mapEngine.panTo(p.xy);return}
 if(scene3D&&validXY(p.xy)&&fly){scene3D.flyTo({center:[p.xy[1],p.xy[0]],duration:680});document.querySelectorAll('.pin3d').forEach(b=>b.classList.toggle('active',+b.dataset.n===stopIndex));return}
 if(mapEngine&&validXY(p.xy)&&fly)mapEngine.setView(p.xy,Math.max(mapEngine.getZoom(),mapMode==='route'?9:14),{animate:true,duration:.4});
 else if(!p.xy)toast('Aggiungi la posizione nei dettagli del luogo.')
}
function moveChip(){
 const el=$('.daychip.chosen');if(el)el.parentNode.scrollLeft=el.offsetLeft-el.parentNode.offsetLeft-el.parentNode.offsetWidth/2+el.offsetWidth/2
}
function setDrawer(val){
 drawer=Math.max(0,Math.min(val,2));$('.maplayout').dataset.height=String(drawer);$('.drawerInner').scrollTop=0
}
function cleanMap(){if(scene3D||mapEngine)leave3D();mapObserver?.disconnect();mapObserver=null;if(mapEngine)mapEngine.remove();mapEngine=null;markers=[]}
function boundsFor(map,items,mode){
 const path=items.filter(a=>!a.approx).map(a=>a.xy).filter(validXY);
 const visible=nav==='map'?map.getContainer().parentElement.clientHeight:map.getSize().y;
 const crop=Math.max(0,(map.getSize().y-visible)/2),tiny=visible<270;
 if(!path.length){
 let pt=stopXY(cityAt(day))||geo(T.name)||stopXY(T.stops[0]);
 return map.setView(pt||[35,14],pt?10:2)
 }
 const b=L.latLngBounds(path);
 map.fitBounds(b,{paddingTopLeft:[34,crop+(nav==='plan'||tiny?34:mode==='near'?136:103)],paddingBottomRight:[nav==='plan'?35:60,crop+60],maxZoom:mode==='route'?10:mode==='ideas'?13:15,animate:false})
}
// Use the bundled Leaflet pinch path for high-frequency trackpad input.
// Native page scrolling is never intercepted on the itinerary or the list.
function bindMapWheel(map,div){
 if(reduced()||!map._move||!map._moveStart||!map._moveEnd){
   map.scrollWheelZoom.enable();return
 }
 let raf=0,timer=0,active=false,target,anchor,offset,lastTime=0;
 function draw(now){
   raf=0;
   if(!active)return;
   const dt=lastTime?Math.min(50,Math.max(1,now-lastTime)):16;
   lastTime=now;
   const remaining=target-map.getZoom();
   const zoom=now&&Math.abs(remaining)>.00035?target-remaining*Math.exp(-dt/24):target;
   const center=map.unproject(map.project(anchor,zoom).subtract(offset),zoom);
   map._move(center,zoom,{pinch:true,round:false});
   if(zoom!==target)raf=requestAnimationFrame(draw)
 }
 function end(){
   clearTimeout(timer);
   if(!active)return;
   if(raf){cancelAnimationFrame(raf);draw(0)}
   active=false;lastTime=0;
   map.fire('zoom');
   map._moveEnd(true)
 }
 function wheel(e){
   if(!e.deltaY||e.shiftKey||e.altKey||e.metaKey||!e.cancelable||div.closest('.tilted'))return;
   e.preventDefault();
   if(map._animatingZoom)return;
   const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?240:1);
   const from=active?target:map.getZoom();
   const step=Math.max(-1,Math.min(1,-delta/(e.ctrlKey?50:165)));
   const next=Math.max(map.getMinZoom(),Math.min(map.getMaxZoom(),from+step));
   if(next===from)return;
   if(!active){
     map._stop();
     const pt=map.mouseEventToContainerPoint(e);
     anchor=map.containerPointToLatLng(pt);
     offset=pt.subtract(map.getSize().divideBy(2));
     active=true;map._moveStart(true,false)
   }
   target=next;
   if(!raf)raf=requestAnimationFrame(draw);
   clearTimeout(timer);timer=setTimeout(end,110)
 }
 div.addEventListener('wheel',wheel,{passive:false});
 document.addEventListener('pointerdown',end,true);
 map.on('unload',()=>{
   active=false;clearTimeout(timer);cancelAnimationFrame(raf);
   div.removeEventListener('wheel',wheel);document.removeEventListener('pointerdown',end,true)
 })
}

function initMap(){
 const div=$('#geo');if(!div||div.clientWidth<1||mapEngine||typeof L==='undefined')return;
 const mode=nav==='plan'?'day':mapMode,items=mapped(mode);div.dataset.mode=mode;
 const map=mapEngine=L.map(div,{trackResize:false,zoomControl:false,attributionControl:false,minZoom:2,maxZoom:18,zoomSnap:0,worldCopyJump:true,scrollWheelZoom:false,zoomAnimation:true,preferCanvas:true});
 if(nav==='map')bindMapWheel(map,div);
 const surface=map.createPane('land');surface.style.zIndex=130;surface.style.pointerEvents='none';
 const renderLayer=L.canvas({pane:'land',padding:.15});
 const land=L.layerGroup();
 function syncLand(){
   // The street tiles cover the whole map at city zoom. Keep the offline atlas available.
   const show=OFF||map.getZoom()<(mode==='route'?10:3)||map.streetFallback;
   if(!show){if(map.hasLayer(land))map.removeLayer(land);return}
   if(!land.getLayers().length){
 for(const geoData of [EARTH,JP])L.geoJSON(geoData,{interactive:false,renderer:renderLayer,pane:'land',style:f=>({color:'#d2cebd',weight:.8,fillColor:geoData===JP?['#eee8d8','#faf5e8','#f4f1e4','#faf6ef','#f3eee1'][seed(f.properties.name)%5]:'#f8f2e6',fillOpacity:1})}).addTo(land);
   }
   if(!map.hasLayer(land))land.addTo(map)
 }
 map.on('zoomend streetfallback',syncLand);
 const bgn=map.createPane('names');bgn.style.zIndex=170;bgn.style.pointerEvents='none';
 const labels=L.layerGroup().addTo(map);
 function renderLabels(){
 labels.clearLayers();
 if((!OFF&&map.getZoom()>=(mode==='route'?10:3))||(mode==='route'&&map.getZoom()<10))return;
 const taken=items.filter(a=>validXY(a.xy)).map(a=>map.latLngToContainerPoint(a.xy)),bounds=map.getBounds();
 for(const [name,xy] of Object.entries({...coords,...CENTERS})){
 if((!OFF&&map.getZoom()>=(mode==='route'?10:3))||mode==='route'&&map.getZoom()<10||!bounds.contains(xy)||name.length<=3||items.some(a=>a.name===name))continue;
 const pt=map.latLngToContainerPoint(xy);if(taken.some(p=>Math.abs(p.x-pt.x)<95&&Math.abs(p.y-pt.y)<42))continue;
 taken.push(pt);L.marker(xy,{pane:'names',keyboard:false,interactive:false,icon:L.divIcon({className:'geolabel',html:esc(name),iconSize:[100,18]})}).addTo(labels)
 }}
 boundsFor(map,items,mode);syncLand();
 map.on('moveend',renderLabels);renderLabels();
 if(!OFF)streets(map,mode,div);
 const path=items.filter(a=>!a.approx).map(p=>p.xy).filter(validXY);
 if(path.length>1&&!['ideas','near'].includes(mode)){
 L.polyline(path,{weight:6,color:'#fff',opacity:.88,interactive:false}).addTo(map);
 L.polyline(path,{weight:3.3,color:mode==='route'?'#272625':'#e64726',dashArray:'6 7',lineCap:'round',interactive:false}).addTo(map)
 }
 items.forEach((p,i)=>{
 if(!validXY(p.xy)||p.approx)return;
 let icon=L.divIcon({html:'<span class="numlabel">'+markerLabel(p,i,mode)+'</span><span class="pinname">'+esc(p.name)+'</span>',className:'poi '+(i===(nav==='plan'?0:stopIndex)?'sel':''),iconSize:[36,36],iconAnchor:[18,18]});
 let m=markers[i]=L.marker(p.xy,{icon,title:p.name,zIndexOffset:i===stopIndex?1200:0,keyboard:true,autoPanOnFocus:false}).addTo(map);
 m.getElement().setAttribute('aria-label',p.name);if(p.s)m.getElement().style.setProperty('--city',stopInk(p.s));
 m.on('click',()=>nav==='plan'?chooseMap('day',day,i):shiftMap(i))
 });

 const links=L.layerGroup().addTo(map);
 function separate(){
 links.clearLayers();
 const occupied=[],groups=[],z=map.getZoom();
 markers.forEach((m,i)=>{
 if(!m)return;
 m.getElement().hidden=false;
 const real=map.latLngToLayerPoint(items[i].xy);let pt=real;
 const threshold=mode==='route'?42:48;
 const group=groups.find(g=>g.pt.distanceTo(pt)<threshold);
 if(group&&(mode==='route'?z<5.4||items.length>12&&z<10:mode==='day'?z<10||items.length>10&&z<15:z<16)){
 group.ids.push(i);m.getElement().hidden=true;return
 }
 groups.push({pt,ids:[i]});
 const margin=map.getSize();
 const collides=pt=>occupied.some(q=>q.distanceTo(pt)<41);
 if(collides(pt)){
 for(let j=0;j<36;j++){
 const angle=[-1,1,-.75,.75,-.5,.5,-.25,.25,0,-1.25,1.25,2][j%12]*Math.PI/2;
 const rad=47+Math.floor(j/12)*46,candidate=real.add(L.point(Math.cos(angle)*rad,Math.sin(angle)*rad));
 const pos=map.layerPointToContainerPoint(candidate);
 if(!collides(candidate)&&pos.x>=22&&pos.x<=margin.x-22&&pos.y>(nav==='plan'?22:82)&&pos.y<margin.y-32&&(pos.y<margin.y-170||pos.x<margin.x-78)){pt=candidate;break}
 }
 if(collides(pt))pt=real.add(L.point(0,47));

 }
 occupied.push(pt);const target=map.layerPointToLatLng(pt);m.setLatLng(target);
 if(real.distanceTo(pt)>3){
 L.polyline([items[i].xy,target],{color:'#202427',weight:1.75,interactive:false}).addTo(links);
 L.circleMarker(items[i].xy,{radius:3,color:'white',fillColor:'#242422',fillOpacity:1,weight:1.2,interactive:false}).addTo(links)
 }
 });
 for(const group of groups){
 const ids=group.ids;if(ids.length<2)continue;
 ids.forEach(i=>{markers[i].getElement().hidden=true});
 const b=L.latLngBounds(ids.map(i=>items[i].xy));
 const multi=L.marker(b.getCenter(),{icon:L.divIcon({html:'<b>'+ids.length+'</b>'+ico('Plus',12),className:'groupPin '+(ids.includes(stopIndex)?'focusPin':''),iconSize:[44,44]}),title:'Ingrandisci · '+ids.map(i=>items[i].name).join(', ')}).addTo(links);
 multi.on('click',()=>map.setView(b.getCenter(),Math.min(17,z+2),{animate:true}))
 }
 positionNames()
 }
 function positionNames(){
 const points=markers.map(m=>m&&!m.getElement().hidden?map.latLngToContainerPoint(m.getLatLng()):null);
 const size=map.getSize(),rects=[];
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
 let lastZoom=map.getZoom();
 map.on('moveend',()=>{
   if(lastZoom!==map.getZoom()){lastZoom=map.getZoom();separate()}
   else positionNames()
 });separate();


 if(nav==='map'){
 hookupDrawer();
 map.on('click',e=>{if(drawer===2)setDrawer(1);else if(!mapped().length||mapMode==='ideas')placeDetail({name:'Punto sulla mappa',xy:[+e.latlng.lat.toFixed(5),+e.latlng.lng.toFixed(5)]})})
 }
 let resizeTimer,prevW=div.clientWidth,prevH=div.clientHeight;
 const observer=new ResizeObserver(()=>{
   clearTimeout(resizeTimer);
   resizeTimer=setTimeout(()=>{
     if(map!==mapEngine||!div.clientWidth||!div.clientHeight)return;
     if(prevW===div.clientWidth&&prevH===div.clientHeight)return;
     prevW=div.clientWidth;prevH=div.clientHeight;
     map.invalidateSize({animate:false,debounceMoveend:true})
   },85)
 });
 observer.observe(div);
 mapObserver={disconnect(){clearTimeout(resizeTimer);observer.disconnect()}};
 if(found){let p=found;found=null;placeDetail(p)}
}



let selectedPlace=null,locationPin=null;
function placeDetail(p){
 selectedPlace=p;close();if(!mapEngine||!p.xy)return;
 if(locationPin?.getElement())locationPin.remove();
 mapEngine.setView(p.xy,Math.max(mapEngine.getZoom(),13),{animate:false});
 locationPin=L.marker(p.xy,{icon:L.divIcon({className:'searchpin',html:ico('MapPin',25),iconSize:[40,40]})}).addTo(mapEngine);
 locationPin.bindPopup(`<div class="placepopup"><b>${esc(p.name)}</b><small>${esc(p.desc||p.xy.map(n=>n.toFixed(4)).join(', '))}</small><div class="inline">${btn('starplace','Salva','Star','textbtn')+btn('planplace','Programma','Plus','textbtn')}</div>${btn('aroundpicked','Cosa c’è vicino','Compass','textbtn')} ${directions(p.xy.join(','))}</div>`,{autoPanPaddingTopLeft:[16,105],autoPanPaddingBottomRight:[16,25],maxWidth:215}).openPopup()
}
function placeSearch(){around=null;
 show('Cerca sulla mappa',`<input type="search" autofocus id="placeQuery" aria-label="Luogo" placeholder="Luogo, città o coordinate…">${catUI()}<small>Categorie nella zona visibile · Ricerca locale e online</small><div id="foundPlaces"></div>${OFF?'':btn('globalSearch','Cerca online con Photon','Globe','btn ink full')+'<small>La ricerca online invia solo il testo inserito a Photon. Dati © OpenStreetMap.</small>'}`);
 const q=$('#placeQuery'),out=$('#foundPlaces');
 function draw(){
 const name=q.value.trim(),xy=parseCoordinates(name);
 const idx=[...mapped('route'),...mapped('ideas'),...T.activities.map(a=>({...a,xy:a.xy||geo(a.name),subtitle:a.place}))];
 let known=idx.filter(p=>p.xy&&clean(p.name).includes(clean(name))).map(p=>({...p,desc:p.subtitle}));
 let rows=xy?[{name:'Posizione scelta',xy}]:[...known,...(name?locationOptions(name):[])];
 lastResults=[...new Map(rows.map(p=>[p.name,p])).values()].filter(p=>validXY(p.xy)).slice(0,8);
 out.innerHTML=lastResults.map((a,i)=>row('found:'+i,miniPic(picIndex(a),'MapPin','sand'),a.name,a.desc||'Sulla mappa')).join('')||'<small>'+(name?'Nessun risultato locale. ':'')+'Cerca un luogo per nome o inserisci le coordinate.</small>'
 }
 q.oninput=draw;q.onkeydown=e=>{if(e.key==='Enter'){if(lastResults.length)placeDetail(lastResults[0]);else if(!OFF)searchWorld()}};draw()
}
async function searchWorld(){
 const query=$('#placeQuery'),v=query.value.trim(),out=$('#foundPlaces');if(!v)return query.focus();
 out.innerHTML='<small>Ricerca in corso…</small>';
 try{let list=await findOnline(v);if(!query.isConnected||query.value.trim()!==v)return;lastResults=list;out.innerHTML=list.map((a,i)=>row('found:'+i,dot('MapPin','blue'),a.name,a.desc)).join('')||'<small>Nessun risultato. Prova con un indirizzo più preciso.</small>'}
 catch{out.innerHTML='<small>Ricerca online non disponibile. Modifica il testo per cercare tra i luoghi disponibili sul dispositivo.</small>'}
}
function locateMe(){
 if(!navigator.geolocation)return toast('Posizione non disponibile su questo dispositivo.');
 const orig=mapEngine;
 navigator.geolocation.getCurrentPosition(p=>{if(orig===mapEngine)placeDetail({name:'La mia posizione',xy:[p.coords.latitude,p.coords.longitude]})},()=>toast('Posizione non disponibile. Verifica i permessi del browser.'),{timeout:10000})
}


const directions=(value)=>OFF?'':`<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}" rel="noopener noreferrer" target="_blank">${ico('Navigation',16)}Indicazioni</a>`;
const guide=s=>cities.includes(s.city)?notes[cities.indexOf(s.city)]:nights(s)+' · '+range(s.start,s.end);
const euro=x=>Math.round(x.value/x.rate*100)/100,totalPaid=()=>T.money.filter(x=>x.paid).reduce((a,x)=>a+euro(x),0);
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
let costMember='all';
function moneyPage(){
 const items=T.money.filter(x=>costMember==='all'||x.parts.includes(+costMember)), amount=x=>costMember==='all'?euro(x):(spetta(x).find(q=>q[0]===+costMember)?.[1]||0)/100;
 let total=items.reduce((a,x)=>a+amount(x),0),paid=items.filter(x=>x.paid).reduce((a,x)=>a+amount(x),0),limit=T.target*(costMember==='all'?presenti().length:1),bs=balance();
 const chi=x=>x.paga?x.paga.map(p=>T.members[p[0]]).join(', '):T.members[x.who];
 return pageHead('Spese','Budget e conti del viaggio in euro.',btn('newmoney','Spesa','Plus','btn ink'))+filters('person',Object.fromEntries([['all','Tutto il gruppo'],...presenti().map(i=>['p'+i,T.members[i]])]),costMember==='all'?'all':'p'+costMember)+`<div class="card summary pad"><div class="summarygrid">${[['Totale previsto',total],['Già pagato',paid],['Da pagare',total-paid]].map(([label,v])=>`<div><small>${label}</small><strong>${money(Math.round(v*100)/100)}</strong></div>`).join('')}</div>${limit?progress(total,limit):''}<div class="inline apart"><small>${!limit?'Quanto pensate di spendere?':total>limit?'Oltre il budget di '+money(Math.round((total-limit)*100)/100):'Budget · '+money(limit)}</small>${btn('budget',limit?'Modifica budget':'Imposta budget','Pencil','textbtn')}</div></div><div class="split">
 <section>${sectionHead('Movimenti')}${filters('expfilter',{all:'Tutti',paid:'Pagati',planned:'Da pagare'},expenseFilter)}
 <div class="card">${items.filter(x=>expenseFilter==='all'||x.paid===(expenseFilter==='paid')).map(x=>row('expense:'+x.id,dot(x.paid?'Check':'Clock3',x.paid?'green':'sand'),x.name,(x.paid?'Pagato da '+chi(x):'Previsto')+' · '+x.cat,'<b>'+money(amount(x))+'</b>')).join('')||empty('Wallet','Nessuna spesa','Aggiungi un costo per tenere aggiornato il budget.')}</div></section>
 <section>${sectionHead('Saldi del gruppo',T.members.length>1?btn('salda','Segna un rimborso','HandCoins','textbtn'):'')}<div class="card">${bs.map((v,i)=>T.people[i]?.ex&&!v?'':`<div class="row">${avatar(i)}<div class="rowtext"><b>${who(i)}</b><small>${v===0?'In pari':v>0?'Da ricevere':'Da restituire'}</small></div><b style="color:${v<0?'var(--accentText)':'var(--ink)'}">${v>0?'+':''}${money(v)}</b></div>`).join('')}</div>${T.saldi.length?sectionHead('Rimborsi')+'<div class="card">'+T.saldi.map(s=>`<div class="row"><div class="rowtext"><b>${who(s.da)} → ${who(s.a)}</b><small>${short(s.data)}</small></div><b>${money(s.value,s.cur)}</b>${del('saldi',s.id)}</div>`).join('')+'</div>':''}<div class="hint">${ico('Info')}I saldi includono solo le spese pagate. I costi previsti non generano debiti.</div></section></div>`
}
const progress=(n,max)=>`<div class="progress"><div style="width:${Math.max(0,Math.min(100,n*100/(max||1)))}%"></div></div>`;
function bagPage(){
 return pageHead('Valigia','Assegna gli oggetti e spuntali quando sono pronti.',btn('newpack','Oggetto','Plus','btn ink'))+
 `<div class="card pad"><div class="inline apart"><h3>${packCount()} di ${T.pack.length} pronti</h3><b>${Math.round(100*packCount()/(T.pack.length||1))}%</b></div>${progress(packCount(),T.pack.length)}</div>`+
 filters('bagfilter',{all:'Tutti',missing:'Da preparare',mine:'Assegnati a me'},bagFilter)+`<div class="baggrid">${['Documenti','Elettronica','Vestiario e altro'].map(cat=>`<section>${sectionHead(cat)}<div class="card">${T.pack.filter(x=>x.cat===cat&&(bagFilter==='all'||(bagFilter==='missing'?!x.done:x.who===0))).map(x=>`<div class="entry">${click('toggle:'+x.id,ico(x.done?'SquareCheck':'Square')+esc(x.name),'checkline '+(x.done?'done':''),`aria-pressed="${x.done}"`)}${click('pack:'+x.id,avatar(x.who,26)+ico('Pencil',15),'editpack',`aria-label="Modifica ${esc(x.name)}"`)}</div>`).join('')||'<p class="pad">Niente da preparare.</p>'}${btn('newpack:'+cat,'Aggiungi','Plus','textbtn pad')}</div></section>`).join('')}</div>`
}
const families={
 id:['Identità','UserRound','#24496d','#dae9f7','Passaporto, carta d’identità o patente'],
 visa:['Visti e permessi','Stamp','#97411d','#ffe5d4','Visto, autorizzazione o permesso'],
 medical:['Salute e assicurazioni','ShieldCheck','#186054','#d5ede4','Polizza, tessera o certificato'],
 stay:['Alloggi','BedDouble','#693992','#eee5ff','Conferma di una struttura'],
 ride:['Trasporti','Plane','#1f579d','#e1eafe','Biglietto o abbonamento'],
 guide:['Guide e mappe','Map','#92601d','#faebbd','Guida o itinerario'],
 misc:['Altri file','Files','#514b55','#e9e7ea','Altro documento']
};
const labelsOf=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v[0]]));
function guessDoc(name){
 const n=clean(name);
 for(const [k,re] of [['id',/passapor|passport|identit|patente|driving licen|id card/],['visa',/visto|permesso|visa|\besta\b|\beta\b|immigraz/],['medical',/salute|assicur|polizz|medic|tessera sanit|vaccin|insuran|sanitar/],['stay',/hotel|allogg|ostello|ryokan|hostel|airbnb|soggiorn/],['ride',/aere|volo|train|treno|bigliett|boarding|imbarco|bus|auto|ferr[oy]|trasport/],['guide',/guid|itinerar|mapp|cartina|percors/]])if(re.test(n))return k;
 return 'misc'
}
function records(){
 const own=T.docs.map(d=>({...d,cat:families[d.cat]?d.cat:guessDoc(d.name+' '+(d.filename||'')),holder:d.holder??'group',action:'doc:'+d.id}));
 const files=T.books.flatMap(b=>(b.files||[]).map(f=>({...f,filename:f.name,cat:b.type==='hotel'?'stay':isTransport(b)?'ride':'misc',action:'ticket:'+b.id,ref:bookLabel(b)+' · '+short(b.date),priv:true,holder:'ticket'})));
 return own.concat(files)
}
function docMark(k){
 const [,icon,ink,tint]=families[k];
 return `<span class="docMark dm-${k}" style="--dink:${ink};--dtint:${tint}" aria-hidden="true"><i>${ico(icon,22)}</i><em></em><em></em></span>`
}
const ownerName=d=>d.holder==='group'?'Gruppo':d.holder==='ticket'?'Biglietto':T.members[+d.holder]||T.members[0];
function docExt(d){
 const kb=Math.max(1,Math.round((d.dimensione||0)/1024));
 return (d.tipo||'file').split('/').pop().toUpperCase().replace('JPEG','JPG')+' · '+(kb<1024?kb+' KB':(kb/1024).toLocaleString('it-IT',{maximumFractionDigits:1})+' MB')
}
function docItem(d){
 const owner=ownerName(d),priv=d.ref?'Allegato':d.priv?'Solo io':'Gruppo';
 const title=d.name.replace(/\.(pdf|jpg|jpeg|png)$/i,'').replace(' · '+owner,'');
 return click(d.action,docMark(d.cat)+`<span class="doccopy"><b>${esc(title||d.name)}</b><span>${esc(d.ref||owner)} · ${esc(docExt(d))}</span><small>${ico(d.ref?'Ticket':d.priv?'LockKeyhole':'Users',14)}${priv}</small></span>${ico('ChevronRight',18)}`,'docitem','aria-label="'+esc(d.name+' · '+families[d.cat][0]+' · '+owner+' · '+priv)+'"')
}
let docKind='all',docFind='',docScope='all';
const textMatch=(text,term)=>{const src=clean(text);return clean(term).split(/\s+/).every(word=>src.includes(word))};
function docList(){
 const all=records();
 let list=all.filter(d=>(docScope==='all'||(docScope==='ticket'?!!d.ref:docScope==='private'?d.priv&&!d.ref:!d.priv))&&textMatch([d.name,d.filename,d.ref,ownerName(d),families[d.cat][0],docExt(d),d.priv?'privato':'gruppo'].join(' '),docFind));
 if(!all.length)return empty('Files','Nessun documento','Aggiungi il primo PDF o una foto.',btn('newdoc','Aggiungi documento','Plus','btn ink'));
 const cats=Object.keys(families).filter(k=>all.some(d=>d.cat===k));
 const chips=[['all','Tutti'],...cats.map(k=>[k,families[k][0]])].map(([k,label])=>click('doccat:'+k,esc(label),'typeTab '+(docKind===k?'current':''),'aria-pressed="'+(k===docKind)+'"')).join('');
 const rows=cats.filter(k=>docKind==='all'||k===docKind).map(k=>{
 const match=list.filter(d=>d.cat===k);if(!match.length)return '';
 return `<section class="docshelf"><h2>${esc(families[k][0])} <small>${match.length}</small></h2><div class="card">${match.map(docItem).join('')}</div></section>`
 }).join('');
 return '<div class="typeStrip docTabs">'+chips+'</div><div class="docgrid">'+(rows||empty('Search','Nessun documento trovato','Prova un’altra ricerca o modifica i filtri.',btn('docreset','Azzera filtri','RotateCcw','btn subtle')))+'</div>'
}
function docsPage(){
 const n=records().length;
 if(docKind!=='all'&&!records().some(d=>d.cat===docKind))docKind='all';
 return `<header class="walletTitle"><div><h1>Documenti</h1><p>${n} file · ${T.docs.filter(x=>x.priv).length} privati</p></div>${btn('newdoc','Nuovo','Plus','btn ink')}</header>
 <div class="findrail"><div class="findfield">${ico('Search',19)}<input type="search" autocomplete="off" id="docfind" aria-label="Cerca tra i documenti" value="${esc(docFind)}" placeholder="Nome, tipo o persona"></div>
 <label class="scope">${ico('ListFilter',18)}<select id="docscope" aria-label="Visibilità dei documenti">${Object.entries({all:'Tutti',private:'Solo io',shared:'Gruppo',ticket:'Allegati'}).map(([k,v])=>'<option value="'+k+'" '+(docScope===k?'selected':'')+'>'+v+'</option>').join('')}</select></label></div>
 <div id="docresults">${docList()}</div>
 <div class="docfooter">${btn('soloGruppo','Cosa vede il gruppo','Eye','btn subtle')}${btn('go:book','Biglietti','Ticket','btn subtle')}</div>
 ${info('I documenti «Solo io» li vedi soltanto tu. Gli altri li vede tutto il gruppo.','LockKeyhole')}`
}
function drawDocs(){
 const slot=$('#docresults');if(!slot)return;
 slot.innerHTML=docList();
 const chip=slot.querySelector('.current');if(chip)chip.parentElement.scrollLeft=chip.offsetLeft-chip.parentElement.offsetLeft-16
}

const input=(label,name,val='',type='text',attrs='',required=true)=>`<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(val)}" ${type==='text'&&!attrs.includes('maxlength')?'maxlength="100"':''} ${attrs} ${required?'required':''}></label>`;
const dates=(label,name,value,attrs='')=>input(label,name,value,'date',`min="${T.start}" max="${T.end}" ${attrs}`);
const select=(label,name,opts,val,attrs='')=>`<label>${esc(label)}<select name="${name}" ${attrs}>${Object.entries(opts).map(([v,n])=>`<option value="${esc(v)}" ${String(val)===v?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
const cols=(a,b)=>'<div class="cols">'+a+b+'</div>';
const info=(t,i='Info')=>`<div class="hint">${ico(i,19)}<span>${esc(t)}</span></div>`;
const persone=(sempre=[])=>Object.fromEntries(T.members.map((n,i)=>[i,i?n:n+' (tu)']).filter(([i])=>presenti().includes(i)||sempre.includes(i)));
const members=(v,label='Chi ci pensa?',nessuno=false)=>select(label,'who',{...persone([v]),...(nessuno?{no:'Nessuno'}:{})},v??'no');
const err=t=>{let e=$('.formerr');if(e){e.textContent=t;e.scrollIntoView({block:'nearest'})}else toast(t)};
function upsert(coll,x,msg){let i=T[coll].findIndex(y=>y.id===x.id);if(i<0)T[coll].push(x);else T[coll][i]=x;save(msg)}
const del=(coll,id)=>id?ib('delete:'+coll+':'+id,'Trash2','Elimina','icon danger'):'';
const options=(a)=>Object.fromEntries(a.map(z=>[z,z.replaceAll('_',' ')]));

let chosenPos=null;
function locationOptions(v){
 const names=[...new Set([...T.stops.map(x=>x.city),...Object.keys(coords),...stopsData.map(x=>x[0]),...Object.keys(CENTERS)])];
 return names.filter(n=>clean(n).includes(clean(v))).slice(0,7).map(n=>({name:n,xy:T.stops.find(x=>x.city===n)?.xy||geo(n)}))
}
async function findOnline(q){
 const res=await fetch('https://photon.komoot.io/api/?limit=6&q='+encodeURIComponent(q),{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8500)});
 if(!res.ok)throw Error();
 return (await res.json()).features.map(p=>({name:p.properties.name,desc:[p.properties.city,p.properties.country].filter(Boolean).join(' · '),xy:p.geometry.coordinates.slice(0,2).reverse()})).filter(p=>p.name&&p.xy.every(x=>Number.isFinite(x)))
}
function locator(x){
 chosenPos=x?.xy||null;
 return `<div class="geoNote"><small id="poshint"></small>${OFF?'':btn('locate','Cerca online','Search','textbtn')}</div><div id="locresults"></div>`
}
function bindLocation(field){
 const el=$('#edit').elements[field],f=$('#locresults'),hint=$('#poshint');
 const update=()=>{hint.innerHTML=(chosenPos||geo(el.value))?ico('MapPin',14)+' Posizione sulla mappa':el.value?'Puoi anche inserire latitudine e longitudine.':'Scegli un luogo per vederlo sulla mappa.'};
 let pending=0;
 function draw(list){
 f.innerHTML=list.map((p,i)=>`<button type="button" class="locpick" data-place="${i}">${ico('MapPin',15)}<span>${esc(p.name)} ${p.desc?'<small>'+esc(p.desc)+'</small>':''}</span></button>`).join('');
 f.onclick=e=>{const p=list[e.target.closest('[data-place]')?.dataset.place];if(p){el.value=p.name;chosenPos=p.xy;let name=$('#edit').elements.name;if(field==='place'&&!name.value)name.value=p.name;pending++;update();draw([])}}
 }
 el.oninput=()=>{pending++;chosenPos=parseCoordinates(el.value);update();draw(!chosenPos&&el.value.length>1&&!geo(el.value)?locationOptions(el.value).slice(0,3):[])};
 update();
 const search=modal.querySelector('[data-do="locate"]');
 if(search)search.onclick=async()=>{
 if(!el.value.trim())return el.focus();
 const seq=++pending;f.innerHTML='<small>Ricerca in corso…</small>';
 try{let list=await findOnline(el.value);if(seq!==pending)return;draw(list);if(!list.length)f.innerHTML='<small>Nessun risultato. Aggiungi la città alla ricerca.</small>'}
 catch{if(seq===pending)f.innerHTML='<small>Ricerca online non disponibile. Prova con la città o con le coordinate.</small>'}
 }
}
function parseCoordinates(v){
 let re=v.trim().match(/^(-?[\d.]+)\s*[,; ]\s*(-?[\d.]+)$/);
 return re&&Math.abs(+re[1])<=85&&Math.abs(+re[2])<=180?[+re[1],+re[2]]:null
}
function stopForm(s){
 let start=s?.start||T.stops.at(-1)?.end||T.start;
 submitBox(s?'Modifica tappa':'Aggiungi tappa',input('Città','city',s?.city||'')+locator(s)+cols(dates('Arrivo','start',start),dates('Partenza','end',s?.end||T.end))+select('Immagine della tappa','design',{original:'Foto della città, se c’è',trip:'Dalla copertina del viaggio',...designs},s?.design||'original')+select('Motivo del timbro','motif',stampStyles,s?.motif||'auto'),v=>{
 if(v.start>v.end||!v.city.trim())return err('Controlla la città e le date della tappa.');
 let x={...v,city:v.city.trim(),id:s?.id||uid(),xy:chosenPos||geo(v.city)};if(s)Object.assign(s,x);else T.stops.push(x);T.stops.sort((a,b)=>a.start.localeCompare(b.start));stopIndex=T.stops.indexOf(s||x);mapMode='route';save('Itinerario aggiornato')
 },'Salva',del('stops',s?.id));bindLocation('city')
}
function activityForm(x,city){
 submitBox(x?.id?'Modifica attività':'Nuova attività',input('Cosa fai?','name',x?.name||'','text','placeholder="Es. Visita al museo"')+cols(dates('Giorno','date',x?.date||day),select('Categoria','kind',Object.fromEntries(Object.entries(acts).map(([k,a])=>[k,a[1]])),x?.kind||'visit'))+
 cols(input('Dalle','time',x?.time??'10:00','time','',false),input('Alle','until',x?.until,'time','',false))+
 input('Luogo','place',x?.place||city||cityAt(x?.date||day)?.city||'','text','placeholder="Indirizzo o posto"',false)+locator(x)+input('Come ci arrivi?','via',x?.via,'text','placeholder="A piedi, 15 minuti"',false)+input('Prenotato','reserve',x?.reserve,'text','placeholder="Es. 4 posti"',false),v=>{
 if(!v.name.trim()||v.until&&(!v.time||v.time>=v.until))return err('Verifica il nome e gli orari. La fine deve essere dopo l’inizio.');
 day=v.date;month=day.slice(0,7);T.daysOff=T.daysOff.filter(x=>x!==day);nav='plan';opened='';
 if(x?.idea)T.ideas=T.ideas.filter(p=>p.id!==x.idea);
 if(x?.favorite)T.fav=T.fav.filter(p=>p!==x.favorite);
 upsert('activities',{...(x?.id?x:{}),id:x?.id||uid(),...v,xy:chosenPos},'Programma aggiornato');window.scrollTo(0,0)
 },'Salva',del('activities',x?.id));bindLocation('place');
 const {date,place}=$('#edit').elements;
 let from=cityAt(date.value)?.city||'';
 date.onchange=()=>{
   if(!withinTrip(date.value))return;
   const to=cityAt(date.value)?.city||'';
   if(!chosenPos&&place.value===from){place.value=to;place.oninput()}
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
function bookingForm(b={},kind='flight'){
 const typ=b.type||kind,transport=['flight','train','car','bus'].includes(typ),hotel=typ==='hotel',fl=typ==='flight';
 const dates=(l,n,v)=>input(l,n,v,'date',`min="${fl?plus(T.start,-1):T.start}" max="${n==='end'&&!hotel?plus(T.end,1):T.end}"`);
 const f=Object.fromEntries(Object.entries(types).map(([k,v])=>[k,v[1]]));
 const date=b.date||(hotel&&day===T.end&&T.start<T.end?plus(day,-1):boundDay(day)),z=T.books.filter(x=>x.type==='flight'&&!x.senzaFuso&&x.id!==b.id&&x.date<=date).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.toZone||'Europe/Rome',defaultEnd=hotel&&date<T.end?plus(date,1):date;
 let html=select('Tipo di prenotazione','type',f,typ)+input(hotel?'Nome della struttura':fl?'Compagnia aerea':'Nome o servizio','name',b.name)+
 (transport?cols(input('Partenza da','a',b.a),input('Arrivo a','b',b.b)):input('Città','b',b.b))+
 (fl?cols(input('Aeroporto di partenza','from',b.from,'text','pattern="[A-Za-z]{3}" placeholder="MXP"'),input('Aeroporto di arrivo','to',b.to,'text','pattern="[A-Za-z]{3}" placeholder="KIX"'))+cols(input('Numero del volo','number',b.number,'text','',false),input('Scalo (opzionale)','via',b.via,'text','',false)):'')+
 cols(dates(hotel?'Check-in':'Data di partenza','date',date),input('Ora locale','dep',b.dep||(hotel?'15:00':'10:00'),'time'))+
 select('Fuso di partenza','zone',options(zones),b.zone||z)+
 cols(dates(hotel?'Check-out':'Data di arrivo','end',b.end||defaultEnd),input('Ora locale','arr',b.arr||(hotel?'10:00':'12:00'),'time'))+
 select('Fuso di arrivo','toZone',options(zones),b.toZone||z)+
 (typ==='train'?input('Carrozza e posto','seat',b.seat,'text','placeholder="Es. Carrozza 7, posto 12A"',false):hotel?input('Zona o indirizzo','area',b.area,'text','placeholder="Cerca l’hotel o inserisci le coordinate"',false)+locator(b):'')+
 '<div id="dur" class="hint"></div>'+input('Codice (facoltativo)','code',b.code,'text','',false)+input('Link alla prenotazione','url',b.url,'url','placeholder="https://…" maxlength="500"',false)+input('Note (facoltative)','note',b.note,'text','maxlength="1000"',false)+`<label class="inline"><input name="booked" type="checkbox" ${b.booked===false?'':'checked'}> Già prenotato</label>`;
 submitBox(b.id?'Modifica prenotazione':'Nuova prenotazione',html,v=>{
 const x={...b,...v,senzaFuso:false,booked:v.booked==='on',id:b.id||uid(),stop:b.stop||'',from:v.from?.toUpperCase()||'',to:v.to?.toUpperCase()||''};
 if(hotel&&x.end<=x.date)return err('Indica un soggiorno di almeno una notte.');
 if(!(instant(x.date,x.dep,x.zone)<instant(x.end,x.arr,x.toZone)))return err('Verifica date, orari e fusi. L’arrivo deve seguire la partenza.');
 if(!fl){delete x.number;delete x.via}
 if(typ!=='train')delete x.seat;
 if(!transport)delete x.a;
 if(hotel)x.xy=chosenPos||geo(x.area);else{delete x.xy;delete x.area}

 if(x.url&&!safeLink(x.url))return err('Controlla il link alla prenotazione.');if(!x.name.trim())return err('Inserisci il nome della prenotazione.');
 bookFilter='all';query=freshQuery();delete x.letta;upsert('books',x,'Prenotazione salvata');
 if(b.letta!=null)letta(b.letta,x)
 },'Salva',del('books',b.id));
 if(hotel)bindLocation('area');
 const form=$('#edit'),values=()=>Object.fromEntries(new FormData(form));
 // Cambia solo i valori suggeriti. Gli orari e i fusi toccati dall'utente restano nella bozza.
 const dirty=new Set();
 const track=['dep','arr','zone','toZone'];
 form.addEventListener('input',e=>dirty.add(e.target.name));
 form.elements.type.onchange=()=>{
   const next=bookingDraft(b,values(),typ,chosenPos);
   for(const k of track)if(!b[k]&&!dirty.has(k))delete next[k];
   if(typ==='hotel'&&next.date&&!b.id&&!dirty.has('end')&&next.end===plus(next.date,1))next.end=next.date;
   return bookingForm(next)
 };
 let previousDate=date;
 form.elements.date.onchange=()=>{
   const start=form.elements.date.value,end=form.elements.end;
   if(!withinTrip(start))return;
   if(!end.value||end.value<start||(hotel&&end.value===start)||(!hotel&&end.value===previousDate)){
     const offset=end.value?Math.max(hotel?1:0,diff(previousDate,end.value)):(hotel?1:0);
     end.value=boundDay(plus(start,offset))
   }
   previousDate=start;measure()
 };
 function measure(){let x=values();try{let valid=instant(x.end,x.arr,x.toZone)>instant(x.date,x.dep,x.zone);$('#dur').textContent=valid?'Durata effettiva · '+duration(x)+(x.date!==x.end?' · Arrivo '+short(x.end):''):'Controlla le date e i fusi orari.'}catch{$('#dur').textContent='Completa gli orari.'}}
 form.oninput=measure;form.onchange=measure;measure()
}
function moneyForm(x){
 let id=x?.id;
 // Più pagatori o parti diverse (fatte con la versione di prima): qui non si riscrivono, altrimenti si perderebbero
 const speciale=!!(x?.paga||x?.quote);
 const tutti=[...new Set([...presenti(),...(x?.parts||[])])];
 submitBox(x?'Modifica spesa':'Nuova spesa',input('Descrizione','name',x?.name)+
 (speciale?`<div class="card">${row('close',dot('Users','blue'),money(x.value,x.cur),'Pagato da '+pagato(x).map(([i])=>T.members[i]).join(', '))}${spetta(x).map(([i,c])=>`<div class="row"><b>${who(i)}</b><small>${money(c/100)}</small></div>`).join('')}</div>`+info('Questa spesa è divisa in parti diverse. Per cambiare importo o quote, eliminala e inseriscila di nuovo.'):
 cols(input('Importo','value',x?.value,'number','min="0.01" step="0.01" max="100000000"'),select('Valuta','cur',valute(),x?.cur||'EUR')))+
 '<small id="rate"></small>'+cols(input('Giorno','data',x?.data||oggiQui(),'date'),select('Categoria','cat',['Cibo','Trasporti','Alloggi','Attività','Acquisti','Altro'].reduce((o,c)=>({...o,[c]:c}),{}),x?.cat))+
 (speciale?select('Stato','paid',{yes:'Già pagato',no:'Da pagare'},x.paid?'yes':'no'):cols(select('Stato','paid',{yes:'Già pagato',no:'Da pagare'},x&&!x.paid?'no':'yes'),members(x?.who||0,'Chi paga'))+
 '<fieldset><legend>Dividi in parti uguali tra</legend>'+tutti.map(i=>`<label class="inline"><input name="parts" type="checkbox" value="${i}" ${!x||x.parts.includes(i)?'checked':''}> ${esc(T.members[i])}</label>`).join('')+'</fieldset><div class="hint" id="splitcost"></div>'),(v,fd)=>{
 const base={id:id||uid(),name:v.name,cat:v.cat,data:v.data,paid:v.paid==='yes'};
 expenseFilter='all';
 if(speciale)return upsert('money',{...x,...base},'Conti aggiornati');
 let parts=fd.getAll('parts').map(Number),rate=cambio(v.cur);if(!parts.length)return err('Scegli almeno un partecipante.');
 if(!rate)return err('Non conosco ancora il cambio di oggi per questa valuta. Riprova tra poco.');
 costMember='all';upsert('money',{...base,cur:v.cur,parts,value:+v.value,rate,who:+v.who},'Conti aggiornati')
 },'Salva spesa',del('money',id));
 if(speciale)return;
 // Il cambio definitivo è quello del giorno della spesa: lo mette il server quando salva
 const form=$('#edit'),cambio=c=>c==='EUR'?1:c===x?.cur&&form.elements.data.value===x.data?x.rate:T.cambi.oggi?.[c];
 function split(){
 const fd=new FormData(form),n=fd.getAll('parts').length,c=fd.get('cur'),r=cambio(c);
 $('#rate').textContent=c==='EUR'?'':r?'1 € = '+r.toLocaleString('it-IT',{maximumFractionDigits:3})+' '+c+' · quando salvi uso il cambio del giorno scelto':'Cambio non disponibile in questo momento.';
 $('#splitcost').textContent=n?'Circa '+money(Math.round(100*(+fd.get('value')||0)/(r||1)/n)/100)+' a testa · '+n+(n===1?' partecipante':' partecipanti'):'Scegli chi partecipa alla spesa.'
 }
 form.oninput=split;split()
}
const valute=()=>{
 const nomi=new Intl.DisplayNames('it',{type:'currency'}),prime=['EUR','JPY','USD','CHF','GBP'],altre=Object.keys(T.cambi.oggi||{}).filter(c=>!prime.includes(c)).sort();
 return Object.fromEntries([...prime,...altre].map(c=>[c,c+' · '+nomi.of(c)]))
};
function salda(){
 const s=balance(),da=s.indexOf(Math.min(...s)),a=s.indexOf(Math.max(...s)),tutti=Object.fromEntries(T.members.map((n,i)=>[i,i?n:n+' (tu)']));
 submitBox('Segna un rimborso',cols(select('Chi ha dato i soldi','da',tutti,da),select('A chi','a',tutti,a===da?(da?0:1):a))+input('Quanto (€)','value',Math.min(-s[da],s[a])||'','number','min="0.01" step="0.01"')+info('Segnalo quando i soldi sono passati di mano: i saldi si aggiornano per tutti.'),v=>{
 if(v.da===v.a)return err('Scegli due persone diverse.');
 upsert('saldi',{id:uid(),da:+v.da,a:+v.a,value:+v.value,cur:'EUR',rate:1,data:oggiQui()},'Rimborso segnato')
 })
}
function packForm(x,category){submitBox(x?'Modifica oggetto':'Aggiungi alla valigia',input('Oggetto','name',x?.name)+select('Gruppo','cat',options(['Documenti','Elettronica','Vestiario e altro']),x?.cat||category||'Vestiario e altro')+members(x?x.who:0,'Chi ci pensa?',true),v=>{bagFilter='all';upsert('pack',{...x,id:x?.id||uid(),...v,who:v.who==='no'?null:+v.who,done:x?.done||false},'Valigia aggiornata')},'Salva',del('pack',x?.id))}
function taskDetail(k){
 let q=tasks().find(q=>q.k===k);if(!q)return close();if(q.kind==='pending')return details(get('books',q.id));
 let s=get('stops',q.id);
 let choices=q.kind==='ride'?['train','bus','car','flight'].map(i=>btn('fix:'+k+':'+i,types[i][1],types[i][0],'btn subtle')).join(''):q.kind==='stay'?btn('fix:'+k+':hotel','Aggiungi hotel','BedDouble','btn ink'):q.kind==='pack'?btn('go:bag','Apri valigia','Backpack','btn ink'):btn('day:'+q.id,'Scegli attività o giornata libera','Calendar','btn ink');
 show(q.name,`<p>${esc(q.desc)}</p><div class="choices">${choices}</div>${members(T.assign[k]??0)}<div class="actions">${q.kind==='stay'||q.kind==='ride'?btn('resolve:'+k,'Già organizzato','Check','btn subtle'):''}${btn('assign:'+k,'Assegna','UserPlus','btn redbtn')}</div>`)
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
 if(!doc)return '<p>'+(OFF?'La guida online è disponibile con la connessione.':'Guida non disponibile per questa tappa.')+'</p>'+(OFF?'':'<a target="_blank" rel="noopener noreferrer" href="'+search+'">Cerca su Wikipedia '+ico('ExternalLink',16)+'</a>');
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
 const extra=p<0?'':`<section class="guideSpot"><div><small>Da scoprire</small><b>${esc(sights[p])}</b></div>${btn('idea:'+i,T.fav.includes(s.id)?'Salvato':'Salva',T.fav.includes(s.id)?'Check':'Bookmark','btn subtle')}</section>`;
 const cached=guideCache.get(clean(s.city));
 show('Guida della città',`<article class="citystory"><header>${stopPic(s)}<div><span class="over">${range(s.start,s.end)} · ${nights(s)}</span><h2>${esc(name)}</h2></div></header>
 <div class="cityActions">${btn('citymap:'+i,'Mappa','Map','textbtn')}${directions(stopXY(s)?.join(',')||name)}${ib('editstop:'+s.id,'Pencil','Modifica tappa','icon outline',17)}</div>
 ${p!==-1?'<p class="leadnote">'+esc(notes[p])+'</p>':''}
 <div class="guideContent" aria-live="polite">${cached||OFF?guideReader(s,cached):'<small class="loadingguide">Guida in caricamento…</small>'}</div>
 ${extra}${h}</article>`,true);
 modal.classList.add('reader');
 const panel=modal.querySelector('.guideContent');
 if(!OFF&&!cached)citySource(s).then(doc=>{if(panel?.isConnected)panel.innerHTML=guideReader(s,doc)})
}

function invite(){
 const link=OFF?'':location.origin+'/invito/'+T.invito;
 show('In viaggio insieme',`<div class="card">${presenti().map(i=>`<div class="row">${avatar(i)}<b>${who(i)}</b><small>${T.people[i]?.creatore?'Organizzatore':'Partecipante'}</small>${T.creatore&&i&&!OFF?ib('togli:'+T.people[i].id,'X','Togli '+T.members[i]+' dal viaggio','icon',16):''}</div>`).join('')}</div>
 ${OFF?'':`<label>Link d’invito<input id="linkinvito" readonly value="${esc(link)}"></label>
 <div class="actions">${btn('nuovolink','Cambia link','RefreshCw','btn subtle')}${btn('condividi','Manda l’invito','Share2','btn redbtn')}</div>
 ${info('Chi apre il link entra nel viaggio: vede e modifica programma, biglietti e spese. I documenti «Solo io» restano tuoi. Se il link finisce in mani sbagliate, cambialo.')}`}
 ${btn('downloadplan','Esporta solo il programma','Download','btn subtle full')}`)
}
function documentDetail(x){
 if(!x)return;
 const d=records().find(y=>!y.ref&&y.id===x.id);
 const foto=/^image\//.test(x.tipo||'');
 show('Documento',`<div class="dochero">${docMark(d.cat)}<div><small>${families[d.cat][0]}</small><h3>${esc(x.name)}</h3><span>${esc(ownerName(d))} · ${esc(docExt(d))}</span></div></div>${foto?'<div id="docpreview"></div>':''}
 ${OFF&&!x.data?'<small>File non incluso in questa copia offline.</small>':btn('downloadfile:'+x.id,'Scarica documento','Download','btn ink full')}
 ${info(x.priv?'Lo vedi solo tu.':'Lo vede tutto il gruppo.',x.priv?'LockKeyhole':'Users')}
 ${btn('editdoc:'+x.id,'Modifica nome, categoria o titolare','Pencil','btn subtle full')}<div class="actions">${del('docs',x.id)}${x.mio?btn('privacy:'+x.id,x.priv?'Condividi con il gruppo':'Rendi privato',x.priv?'Users':'Lock','btn subtle'):''}</div>`);
 if(foto)leggiFile(x).then(blob=>{const p=$('#docpreview');if(!p)return;const u=URL.createObjectURL(blob);p.innerHTML='<img class="docphoto" alt="Anteprima" src="'+u+'">';p.firstChild.onload=()=>URL.revokeObjectURL(u)}).catch(()=>{})
}
function showDocForm(d){
 const cur=d&&records().find(y=>y.id===d.id);
 submitBox(d?'Modifica documento':'Nuovo documento',input('Nome','name',d?.name||'','text','placeholder="Es. Polizza viaggio"')+select('Categoria','cat',labelsOf(families),cur?.cat||'misc')+select('Titolare','holder',{...persone([+cur?.holder]),group:'Intero gruppo'},cur?.holder||'0')+(d?'':input('PDF o foto','file','','file','accept="application/pdf,image/*"'))+info(d?'Il cambio di titolare lascia invariata la visibilità.':'Il file nasce privato, anche se scegli il gruppo come titolare. Fino a 4 MB.','LockKeyhole'),async v=>{
 if(!v.name.trim())return err('Inserisci un nome.');
 const item={...d,name:v.name.trim(),cat:v.cat,holder:v.holder};
 if(!d){
 if(!v.file.size)return err('Scegli un PDF o una foto.');
 docKind='all';docFind='';docScope='all';
 if(OFF)T.docs.push({...item,id:uid(),priv:true,mio:true,tipo:v.file.type,dimensione:v.file.size,data:await fileData(v.file)});
 else await K.documento(T,item,v.file);
 close();render();toast('File privato salvato');return
 }
 docKind='all';docFind='';docScope='all';upsert('docs',item,'Documento aggiornato')
 },d?'Salva':'Aggiungi');
 if(d)return;
 const fields=$('#edit').elements;let touched=false;
 fields.cat.onchange=()=>{touched=true};
 const suggest=()=>{if(!touched)fields.cat.value=guessDoc(fields.name.value+' '+(fields.file.files[0]?.name||''))};
 fields.name.oninput=suggest;
 fields.file.onchange=()=>{if(!fields.name.value&&fields.file.files.length)fields.name.value=fields.file.files[0].name.replace(/\.[^.]+$/,'').slice(0,100);suggest()}
}

// Il file vero di un documento: nella copia offline è già dentro, altrimenti lo dà il server
const leggiFile=async f=>f.data?(await fetch(f.data)).blob():K.file(f);
function fileData(blob){return new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(blob)})}
function download(file,name){
 const link=document.createElement('a'),raw=typeof file==='string';link.href=raw?file:URL.createObjectURL(file);link.download=name;document.body.append(link);link.click();link.remove();if(!raw)setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function exportPlan(b){
 const title=b?'Biglietto · '+miniTitle(b):T.name+' · Programma';
 const text=b?`<h2>${esc(b.name)} ${esc(b.number)}</h2><p>${esc(b.a)} ${b.date} ${b.dep} ${b.senzaFuso?'':'· '+esc(b.zone)}</p><p>${esc(b.b)} ${b.end} ${b.arr} ${b.senzaFuso?'':'· '+esc(b.toZone)}</p><p>Codice: ${esc(b.code)}</p><p>Non valido per l’imbarco.</p>`:days().map(d=>`<h2>${long(d)} · ${esc(cityAt(d)?.city)}</h2>${[...T.activities.filter(a=>a.date===d).map(a=>[a.time,a.name]),...T.books.filter(x=>x.date===d).map(x=>[x.dep,miniTitle(x)]),...T.books.filter(x=>x.end===d&&x.end!==x.date).map(x=>[x.arr,(x.type==='hotel'?'Check-out · ':'Arrivo · ')+(x.b||x.name)])].sort().map(([time,name])=>'<p><b>'+esc(time)+'</b> '+esc(name)+'</p>').join('')||'<p>Giornata libera</p>'}`).join('');
 download(new Blob([`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{font:17px/1.5 system-ui;max-width:760px;margin:40px auto;padding:18px;color:#19212b}b,header{color:#c63826}h2{border-top:1px solid #ddd;padding-top:20px;font-size:20px}p{margin:8px 0}b{margin-right:12px}</style><header>KIPPU</header><h1>${esc(title)}</h1>${text}</html>`],{type:'text/html'}),b?'Kippu_Biglietto.html':'Kippu_Programma.html');toast('Esportazione preparata')
}
function offline(){
 show('Scarica viaggio',`<p>Porta con te una copia navigabile del viaggio. Apri il file HTML scaricato nel browser anche senza rete.</p><div class="card">${[['Ticket',T.books.length+' prenotazioni'],['CalendarDays',T.activities.length+' attività'],['Map',T.stops.length+' tappe e cartina senza strade'],['Wallet','Spese, codici e valigia']].map(([i,n])=>`<div class="row">${ico(i)}<b>${n}</b>${ico('Check',17)}</div>`).join('')}</div>
 ${T.docs.length||T.books.some(b=>b.files?.length)?'<label class="inline"><input id="include" type="checkbox">Includi documenti e allegati</label>':''}${info('Copia personale non cifrata. Conservala sul tuo dispositivo. Per gli amici esporta solo il programma.','LockKeyhole')}
 <div id="ready" role="status">${esc(offlineDate)}</div>${btn('download','Scarica copia offline','CloudDownload','btn redbtn full')}${btn('downloadplan','Esporta solo il programma','Share2','btn subtle full')}`)
}
async function portable(){
 let ready=$('#ready'),include=$('#include')?.checked,button=modal.querySelector('[data-do="download"]');button.disabled=true;ready.textContent='Preparazione della copia…';
 try{
 let base;
 if(OFF){let clone=document.documentElement.cloneNode(true);clone.querySelector('#app').innerHTML='';clone.querySelector('#modal').innerHTML='';clone.querySelector('#modal').removeAttribute('open');clone.querySelector('#status').innerHTML='';clone.querySelector('#status').className='';clone.querySelector('#payload').textContent='/*OFFLINE_DATA*/';base='<!DOCTYPE html>'+clone.outerHTML}
 else{
 const load=async path=>{const r=await fetch(path);if(!r.ok)throw Error('Connessione assente');return r};
 let [style,icons,atlas,code]=await Promise.all(['css','icons','atlas','kippu'].map(async k=>(await load(K.risorse[k])).text()));
 // Caratteri e immagini entrano nel foglio di stile: la copia deve funzionare da sola
 const qui=new URL(K.risorse.css,location.href),usati=[...new Set([...style.matchAll(/url\(["']?(?!data:|#)([^"')]+)["']?\)/g)].map(m=>m[1]))];
 const dentro=new Map(await Promise.all(usati.map(async u=>[u,await fileData(await (await load(new URL(u,qui))).blob())])));
 style=style.replace(/url\(["']?(?!data:|#)([^"')]+)["']?\)/g,(_,u)=>'url("'+dentro.get(u)+'")');
 const script=t=>'<script>'+t.replaceAll('</script','<\\/script')+'<\/script>';
 base='<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Kippu</title><style>'+style+'</style></head><body><div id="app"></div><dialog id="modal" aria-labelledby="modalName"></dialog><div id="status" role="status" aria-live="polite"></div><script id="payload">/*OFFLINE_DATA*/<\/script>'+script(icons)+script(atlas)+script(code)+'</body></html>'
 }
 const t=structuredClone(T);for(const p of t.people)p.foto=null;delete t.invito;
 if(!include){t.docs=[];t.books.forEach(b=>delete b.files)}
 else for(const f of [...t.docs,...t.books.flatMap(b=>b.files||[])])f.data??=await fileData(await leggiFile(f));
 const payload=JSON.stringify(t).replaceAll('<','\\u003c');
 base=base.replace('/*OFFLINE_DATA*/',()=> 'window.KIPPU_OFFLINE='+payload+';');
 download(new Blob([base],{type:'text/html;charset=utf-8'}),'Kippu_Offline.html');
 offlineDate=T.books.length+' di '+T.books.length+' prenotazioni incluse · '+new Date().toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});ready.textContent=offlineDate
 }catch{ready.textContent='Download non riuscito. Controlla la rete e riprova.'}finally{button.disabled=false}
}
// Le prenotazioni trovate nella mail: si controllano e si salvano una alla volta
let lette=[],fileLetto=null;
function importBox(){
 if(OFF)return toast('Per leggere una mail serve la connessione.');
 submitBox('Compila da una mail o un biglietto',`<label>Incolla il testo della mail di conferma<textarea name="mail" rows="6" placeholder="Gentile cliente, la sua prenotazione…"></textarea></label>
 ${input('Oppure un PDF o una foto','file','','file','accept="application/pdf,image/*"',false)}${info('Lo legge Gemini (Google). Controlli tu i campi prima di salvare.','ScanText')}`,async v=>{
 if(!v.mail.trim()&&!v.file.size)return err('Incolla il testo della mail o scegli un file.');
 const form=$('#edit'),b=form.querySelector('.redbtn');b.textContent='Sto leggendo…';
 try{lette=await K.leggi(T,v.file.size?v.file:v.mail)}finally{b.textContent='Leggi'}
 fileLetto=v.file.size?v.file:null;
 if(!form.isConnected)return;
 if(lette.length===1)return bookingForm({...lette[0],letta:0});
 sceltaLette()
 },'Leggi')
}
function sceltaLette(){
 show('Prenotazioni trovate',lette.map((b,i)=>row('letta:'+i,dot(types[b.type][0],types[b.type][2]),bookLabel(b),types[b.type][1]+' · '+short(b.date))).join('')+info('Aprile una alla volta: controlli i campi e salvi.'))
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
 ...T.activities.map(a=>[a.name,'Programma · '+short(a.date)+(a.time?' · '+a.time:''),'activity:'+a.id,'Calendar',[a.place,a.via,a.date,a.reserve].join(' ')]),
 ...T.money.map(a=>[a.name,'Spesa','expense:'+a.id,'Wallet']),
 ...T.pack.map(a=>[a.name,'Valigia','pack:'+a.id,'Backpack',a.cat]),
 ...records().map(a=>[a.name,'Documento · '+families[a.cat][0],a.action,families[a.cat][1],[a.ref,ownerName(a),a.filename].join(' ')])]
}
function searchModal(){
 show('Cerca nel viaggio',`<input type="search" aria-label="Ricerca" placeholder="Città, voli, attività, documenti…" id="query" autofocus><div id="results"></div>`);
 const pool=searchItems();
 function draw(){
  const q=$('#query').value.trim(),matches=pool.filter(x=>textMatch([x[0],x[1],x[4]].join(' '),q));
  $('#results').innerHTML=matches.map(([n,s,a,i])=>row(a,dot(i,'blue'),n,s)).join('')||'<p>Nessun risultato.</p>'
 }
 $('#query').oninput=draw;draw()
}
const menu=(items)=>`<div class="menugrid">${items.map(([a,i,n],k)=>click(a,dot(i,colors[k%5])+esc(n),'menuitem')).join('')}</div>`;
function settings(){
 const p=io();
 show('Impostazioni',`<div class="inline">${faccia(p.nome,p.foto,48)}<div><h3>${esc([p.nome,p.cognome].filter(Boolean).join(' '))}</h3><small>${esc(p.email)}</small></div>${OFF?'':ib('profilo','Pencil','Modifica il tuo nome','icon outline',17)}</div>
 <h3>Tema</h3>${filters('theme',{light:'Chiaro',dark:'Scuro',auto:'Automatico'},state.theme)}
 ${state.trips.length?`<h3>Questo viaggio</h3><div class="card">${row('custom',dot('Pencil','sand'),'Modifica viaggio','Nome, date e copertina')}${row('invite',dot('Users','green'),'Compagni','Chi c’è e link d’invito')}${row('offline',dot('Download','blue'),'Scarica viaggio','Copia per il tuo dispositivo')}${OFF?'':T.creatore?row('eliminaviaggio',dot('Trash2','red'),'Elimina viaggio','Sparisce per tutti'):row('lasciaviaggio',dot('DoorOpen','red'),'Esci dal viaggio','Gli altri continuano senza di te')}</div>`:''}
 ${OFF?'':`<h3>Account</h3><div class="card">${row('notifiche',dot('Bell','lilac'),'Attiva le notifiche','Quando un compagno cambia qualcosa')}${row('esci',dot('DoorOpen','sand'),'Esci','Da questo dispositivo')}${row('eliminaaccount',dot('Trash2','red'),'Elimina il mio account','Non si può tornare indietro')}</div>`}`)
}
function profilo(){
 submitBox('Il tuo profilo',input('Nome','name',K.io.nome,'text','maxlength="40" autocomplete="given-name"')+input('Cognome','cognome',K.io.cognome,'text','maxlength="40" autocomplete="family-name"',false),async v=>{
 if(!v.name.trim())return err('Scrivi il tuo nome.');
 await K.profilo({nome:v.name.trim(),cognome:v.cognome.trim()});if(T.people[0])T.members[0]=v.name.trim();render();settings()
 })
}
function confirmD(title,text,action,label='Conferma'){show(title,`<p>${esc(text)}</p><div class="actions">${btn('close','Annulla','','btn subtle')}${btn(action,label,'','btn redbtn')}</div>`)}
async function goTrip(id,pagina='home'){
 let t=state.trips.find(t=>t.id===id);
 if(!t)return go('trips');
 if(!OFF&&!t.caricato){toast('Apro il viaggio…');try{t=await K.apri(id)}catch(x){return toast(x.message)}}
 mapMode='route';T=t;cityIdeas='';state.selected=T.id;costMember='all';offlineDate='';day=T.start;
 if(!OFF)K.scelto(T.id);
 go(pagina)
}
document.addEventListener('submit',async e=>{if(e.target.id!=='edit')return;e.preventDefault();let fd=new FormData(e.target);let b=e.target.querySelector('button:not([type=button])');if(b)b.disabled=true;try{await formAction?.(Object.fromEntries(fd),fd)}catch(x){err(x?.stato!=null?x.message:'Controlla i dati inseriti.')}finally{if(b)b.disabled=false}});
// Il viaggio aperto non c'è più: si torna all'elenco
function dopoAddio(){
 T=state.trips[0]||initTrip('Kippu',oggiQui(),oggiQui());state.selected=T.id;day=T.start;go('trips')
}
async function scarica(f){
 try{download(await leggiFile(f),f.filename||f.name)}catch(x){toast(x.message||'Non sono riuscito ad aprirlo. Riprova.')}
}
// Un'azione che aspetta il server: se dice di no, mostra il motivo
const chiediServer=async fn=>{try{return await fn()}catch(x){toast(x.message)}};
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-do]');if(!el)return;
 const [act,id,x]=el.dataset.do.split(':');
 switch(act){

 case 'deck':{const max=Number($('.deck').dataset.size);if(!max)return;const rail=$('.cityrail')?.scrollLeft||0;deckIndex=(deckIndex+Number(id)+max)%max;render();if($('.cityrail'))$('.cityrail').scrollLeft=rail;return}
 case 'bookstate':return flipBook(id,el);
 case 'getfile':return scarica(get('books',id).files.find(f=>f.id===x));
 case 'detach':{let b=get('books',id);b.files=b.files.filter(f=>f.id!==x);if(save('',true))details(b);return}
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
 case 'tilt':return tilt();
 case 'photolist':return photoList();
 case 'sortnear':return photoList(id);
 case 'looknear':close();return shiftMap(+id);
 case 'restorebook':if(lastRemoved&&lastRemoved.tid===T.id&&!get('books',lastRemoved.b.id)){
 T.books.push(lastRemoved.b);lastRemoved=null;return save('Biglietto ripristinato')
 }return;


 case 'go':
 if(id===nav&&!modal.open)return window.scrollTo({top:0,behavior:reduced()?'instant':'smooth'});
 return go(id);
 case 'close':return close();
 case 'theme':state.theme=id;render();settings();if(!OFF)chiediServer(()=>K.profilo({tema:id}));return;
 case 'profilo':return profilo();
 case 'notifiche':return chiediServer(async()=>toast(await K.notifiche()));
 case 'esci':return K.esci();
 case 'eliminaaccount':return confirmD('Eliminare il tuo account?','Non si può tornare indietro. Esci da tutti i viaggi: quelli che hai creato passano a chi c’è con te, oppure si eliminano se ci sei solo tu. Spariscono nome, email, foto e documenti privati. Nelle spese già divise resti come «Utente eliminato».','eliminaaccountsi','Elimina per sempre');
 case 'eliminaaccountsi':return chiediServer(K.eliminaAccount);
 case 'condividi':{
  const url=$('#linkinvito').value,testo='Vieni con me in viaggio: '+T.name;
  if(navigator.share)return navigator.share({title:'Kippu',text:testo,url}).catch(()=>{});
  try{await navigator.clipboard.writeText(url);toast('Link copiato')}catch{$('#linkinvito').select()}
  return
 }
 case 'nuovolink':return confirmD('Cambiare il link?','Il link vecchio smette di funzionare. Chi è già nel viaggio ci resta.','nuovolinksi','Cambia link');
 case 'nuovolinksi':return chiediServer(async()=>{await K.nuovoLink(T);invite();toast('Link cambiato')});
 case 'togli':return confirmD('Togliere questa persona?','Non vedrà più il viaggio. Resta nei conti già divisi.','toglisi:'+id,'Togli');
 case 'lasciaviaggio':return confirmD('Uscire dal viaggio?','Non lo vedrai più. Per rientrare ti servirà un nuovo invito.','toglisi:'+T.people[0].id,'Esci');
 case 'toglisi':return chiediServer(async()=>{const via=id===T.people[0].id;await K.togli(T,id);if(via)dopoAddio();else{render();invite()}});
 case 'eliminaviaggio':return confirmD('Eliminare il viaggio?','Programma, biglietti, spese e documenti spariscono per tutti. Non si può tornare indietro.','eliminaviaggiosi','Elimina');
 case 'eliminaviaggiosi':return chiediServer(async()=>{await K.eliminaViaggio(T);dopoAddio()});
 case 'salda':return salda();
 case 'letta':return bookingForm({...lette[+id],letta:+id});
 case 'soloGruppo':docScope='shared';docKind='all';return render();
 case 'trips':return show('I miei viaggi',state.trips.map(t=>row('selecttrip:'+t.id,dot(t.id===T.id?'Check':'Luggage','red'),t.name,range(t.start,t.end,true))).join('')+btn('newtrip','Nuovo viaggio','Plus','btn ink full'));
 case 'selecttrip':return goTrip(id);
 case 'newtrip':return tripForm(true);
 case 'custom':return tripForm();
 case 'more':return show('Altri strumenti',menu([['go:money','Wallet','Spese'],['go:bag','Backpack','Valigia'],['go:docs','Files','Documenti'],['offline','CloudDownload','Scarica viaggio'],['passport','Stamp','Passaporto'],['settings','Settings','Impostazioni']]));
 case 'settings':return settings();
 case 'add':return show('Aggiungi',menu([['newtrip','Luggage','Nuovo viaggio'],['newact','CalendarPlus','Attività'],['newbook','Ticket','Prenotazione'],['newmoney','Wallet','Spesa'],['newstop','MapPin','Tappa'],['newpack','Backpack','Oggetto'],['newdoc','Files','Documento'],['invite','Users','Compagno'],['import','ScanText','Da una mail']]));
 case 'bell':return show('Promemoria',(T.books.length?row('go:book',dot('Ticket','blue'),'Riepilogo delle prenotazioni',T.books.length+' prenotazioni disponibili'):'')+tasks().map(taskRow).join('')||'<p>Tutto pronto per partire.</p>');
 case 'search':return searchModal();
 case 'invite':return invite();
 case 'offline':return offline();
 case 'download':return portable();
 case 'downloadplan':return exportPlan();
 case 'downloadticket':return exportPlan(get('books',id));
 case 'prev':case 'next':$('.cityrail').scrollBy({left:(act==='next'?1:-1)*$('.cityrail').clientWidth*.85,behavior:'smooth'});return;
 case 'tasks':return show('Da sistemare',(tasks().map(taskRow).join('')||'<p>Tutto pronto per partire.</p>')+(Object.keys(T.resolved).length?'<h3>Già organizzato</h3>'+Object.entries(T.resolved).map(([q,n])=>row('undo:'+q,dot('Check','green'),n,'Tocca per riaprire')).join(''):''));
 case 'task':if(!tasks().some(q=>q.k===id))return go('book');return taskDetail(id);
 case 'undo':delete T.resolved[id];return save('Promemoria riaperto');
 case 'assign':T.assign[id]=+modal.querySelector('[name=who]').value;return save('Assegnato a '+T.members[T.assign[id]]);
 case 'resolve':T.resolved[id]=tasks().find(q=>q.k===id).name;return save('Segnato come organizzato');
 case 'fix':{let q=tasks().find(q=>q.k===id),s=get('stops',q.id);return bookingForm({stop:s.id,type:x,a:T.stops[T.stops.indexOf(s)-1]?.city,b:s.city,date:s.start,end:x==='hotel'?s.end:s.start,name:x==='hotel'?'':types[x][1]+' per '+s.city})}
 case 'ticket':return details(get('books',id));
 case 'editbook':return bookingForm(get('books',id));
 case 'newbook':return bookingForm();
 case 'import':return importBox();
 case 'copy':{const code=get('books',id).code;try{await navigator.clipboard.writeText(code);if(!el.dataset.busy){const old=el.innerHTML;el.dataset.busy='1';el.innerHTML=ico('Check',16)+' Copiato!';setTimeout(()=>{el.innerHTML=old;delete el.dataset.busy},1800)}}catch{show('Codice prenotazione',input('Seleziona e copia','code',code,'text','readonly'));modal.querySelector('input').select()}return}
 case 'bookfilter':if(bookFilter!==id){bookFilter=id;drawTickets(true)}return;
 case 'style':if(compact()===(id==='rows'))return;layoutMode=id;return drawTickets(true);
 case 'refine':return bookFilters();
 case 'bookreset':bookFilter='all';query=freshQuery();close();$('#bookfind').value='';return drawTickets();
 case 'doccat':docKind=id;return drawDocs();
 case 'docreset':docKind='all';docFind='';docScope='all';return render();
 case 'editdoc':return showDocForm(get('docs',id));
 case 'newstop':return stopForm();
 case 'editstop':return stopForm(get('stops',id));
 case 'city':return cityModal(+id);
 case 'citymap':return chooseMap('route',T.stops[+id].start,+id);
 case 'idea':{let sid=T.stops[id].id;T.fav=T.fav.includes(sid)?T.fav.filter(a=>a!==sid):[...T.fav,sid];save('',true);return cityModal(+id)}
 case 'suggest':{let s=T.stops[id];return activityForm({name:sights[cities.indexOf(s.city)],date:s.start,place:s.city})}

 case 'calendar':{
   if(calendarMode===id)return;
   const focus=el===document.activeElement;
   calendarMode=id;
   $('.plantitle').outerHTML=planHeading();
   $('.fieldCalendar').outerHTML=monthGrid();
   afterNavigation(null);
   if(focus)$('.calmode .current').focus({preventScroll:true});
   return
 }
 case 'period':return selectDay(periodShift(Number(id)),'period');
 case 'jumpdates':return jumpDates();
 case 'expand':{
   opened=opened===id?'':id;
   const target=$('.dayAgenda'),tpl=document.createElement('template');
   tpl.innerHTML=planPage();
   target.replaceWith(tpl.content.querySelector('.dayAgenda'));
   const replacement=[...document.querySelectorAll('.eventrow')].find(row=>row.dataset.do===el.dataset.do);
   replacement?.focus({preventScroll:true});
   if(opened&&replacement?.parentElement.getBoundingClientRect().bottom>window.innerHeight-80)replacement.parentElement.scrollIntoView({block:'center',behavior:reduced()?'instant':'smooth'});
   return
 }
 case 'addat':return activityForm({time:['','09:00','15:00','20:00'][id]});
 case 'daymap':return chooseMap('day');
 case 'mapview':cityIdeas='';return chooseMap(id,id==='day'&&mapMode==='route'?T.stops[stopIndex]?.start||day:day);
 case 'mapday':return chooseMap('day',id);
 case 'mprev':case 'mnext':return shiftMap(stopIndex+(act==='mprev'?-1:1));
 case 'focus':return shiftMap(+id);
 case 'reframe':if(mapEngine){if(scene3D)leave3D();if(mapEngine.raised)mapEngine.toggleRelief(false);if(locationPin?.getElement())locationPin.remove();boundsFor(mapEngine,mapped(),mapMode)}return;
 case 'larger':return mapEngine?.zoomIn(1);
 case 'smaller':return mapEngine?.zoomOut(1);
 case 'where':if(scene3D)leave3D();if(mapEngine?.raised)mapEngine.toggleRelief(false);return locateMe();
 case 'drawer':if(!el.dataset.drag)setDrawer((drawer+1)%3);return;
 case 'places':if(scene3D)leave3D();return placeSearch();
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
 case 'pickday':return submitBox('Scegli giorno',dates('Giorno','d',day),v=>selectDay(v.d),'Apri');
 case 'free':T.daysOff=T.daysOff.includes(day)?T.daysOff.filter(x=>x!==day):[...T.daysOff,day];return save('Programma aggiornato');
 case 'activity':return activityForm(get('activities',id));
 case 'newact':return activityForm();
 case 'person':costMember=id==='all'?'all':id.slice(1);return render();
 case 'newmoney':return moneyForm();
 case 'expense':return moneyForm(get('money',id));
 case 'expfilter':expenseFilter=id;return render();
 case 'budget':return submitBox('Budget del viaggio',input('Budget a persona (€)','target',T.target||'','number','min="1" step=".01"')+info('Il budget complessivo è calcolato su '+presenti().length+(presenti().length===1?' partecipante.':' partecipanti.')),v=>{T.target=+v.target;save('Budget aggiornato')});
 case 'toggle':{let it=get('pack',id);it.done=!it.done;return save()}
 case 'bagfilter':bagFilter=id;return render();
 case 'newpack':return packForm(null,id);
 case 'pack':return packForm(get('pack',id));
 case 'newdoc':return showDocForm();
 case 'doc':return documentDetail(get('docs',id));
 case 'downloadfile':return scarica(get('docs',id));
 case 'privacy':if(get('docs',id).priv)return confirmD('Condividere con il gruppo?','Il documento sarà visibile a tutti quelli del viaggio.','share:'+id,'Condividi');get('docs',id).priv=true;return save('Documento privato');
 case 'share':get('docs',id).priv=false;return save('Ora lo vede il gruppo');
 case 'delete':return confirmD('Eliminare questa voce?',id==='stops'?'Le prenotazioni e le attività resteranno nel viaggio.':'Sparisce per tutti quelli del viaggio.','remove:'+id+':'+x,'Elimina');
 case 'remove':if(id==='books'){
 const b=get('books',x);lastRemoved={b,tid:T.id};T.books=T.books.filter(y=>y.id!==x);stopIndex=0;
 // Il server lo elimina solo passato il tempo di «Annulla»: così, se ci ripensi, restano anche i file allegati
 if(!OFF)K.trattieni(T,'bookings:'+x,5500);
 if(save()){clearTimeout(notice);statusBox.innerHTML='Biglietto eliminato '+btn('restorebook','Annulla','','recover');statusBox.classList.add('visible','interactive');notice=setTimeout(()=>{lastRemoved=null;statusBox.classList.remove('visible','interactive')},5000)}return
 }
 if(id==='stops'){
   T.fav=T.fav.filter(v=>v!==x);
   for(const b of T.books)if(b.stop===x)b.stop='';
   if(cityIdeas===x)cityIdeas=''
 }
 T[id]=T[id].filter(y=>y.id!==x);stopIndex=0;return save('Voce eliminata');
 }
});
// The mobile address bar changes viewport height repeatedly while scrolling.
let viewportWidth=window.innerWidth,planResize=0;
window.addEventListener('resize',()=>{
 if(viewportWidth===window.innerWidth)return;
 viewportWidth=window.innerWidth;
 if(nav!=='plan'||planResize)return;
 planResize=requestAnimationFrame(()=>{
   planResize=0;if(nav!=='plan')return;
   fitNames();
   if(!mapEngine)initMap()
 })
},{passive:true});
window.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!modal.open&&state.trips.length)searchModal()}});
modal.addEventListener('click',e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
if(!OFF){
 // main.ts ha dati nuovi (li ha cambiati un compagno, o il server ne ha rifiutato uno)
 K.occupato=()=>modal.open||!!gesture||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
 K.aggiorna=t=>{if(t&&t.id===T.id)T=t;if(nav!=='trips')day=boundDay(day);render()};
 K.toast=toast;
 modal.addEventListener('close',()=>{if(!modal.open)K.libero()});
 window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change',()=>{document.documentElement.dataset.theme=temaVero()});
 const {id,pagina}=daIndirizzo();
 nav=id===T.id?pagina:'home';
 day=during()||T.start;
 if(!state.trips.length)nav='trips';
 history.replaceState(null,'',indirizzo())
}
render();
