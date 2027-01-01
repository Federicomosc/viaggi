'use strict';
// La Home e il Programma: adesso e dopo, le città, il calendario, la giornata
// ---- Adesso e dopo. Una cronologia sola: le righe di Programma, ognuna col suo istante nel fuso del posto dove sei a quell'ora.
const ORA=3600000,minuti=t=>+t.slice(0,2)*60+ +t.slice(3,5);
// Una cosa senza ora di fine dura fino alla successiva, al massimo due ore: lo stesso «adesso» in Home, Programma e Mappa
const durataStimata=(ora,righe)=>Math.min(Math.min(...righe.filter(r=>r.time>ora).map(r=>minuti(r.time)),1440)-minuti(ora),120);
// Gli stati che si segnano dalla mappa valgono anche qui: una cosa saltata non è più il prossimo impegno
const segnata=a=>a.booking?'':T.resolved['val-mp-x-a'+a.id]?'Saltata':T.resolved['val-mp-f-a'+a.id]==='1'?'Fatta':T.resolved['val-mp-o-a'+a.id]?'Facoltativa':'';
function eventiDi(d){
 const fuso=(g,o)=>K.tempo.fusoAlle(T,g,o,aiutiTempo(T));
 const righe=giornata(d).filter(r=>r.time),l=righe.filter(r=>!r.insieme&&segnata(r)!=='Saltata').flatMap(r=>{
  const b=r.booking?get('books',r.id):r.libro,e={id:r.ref+(siEsce(r)?':esce':''),r,b,d,nome:r.name,luogo:r.place};
  if(r.booking&&isTransport(b)&&!(b.type==='car'&&b.end!==b.date)){
   if(d!==b.date)return [];   // l'arrivo del giorno dopo è la fine dello stesso viaggio
   const inizio=instant(b.date,b.dep,b.senzaFuso?fuso(b.date,b.dep):b.zone),fine=instant(b.end,b.arr,b.senzaFuso?fuso(b.end,b.arr):b.toZone);
   return [{...e,inizio,fine:fine>inizio?fine:inizio+ORA,mezzo:true}]
  }
  const zona=b&&r.booking&&!b.senzaFuso?r.time===b.arr&&d===b.end?b.toZone:b.zone:fuso(d,r.time),inizio=instant(d,r.time,zona);
  if(b?.type==='hotel'&&r.booking)return [siEsce(r)?{...e,inizio,fine:inizio,limite:true}:{...e,inizio,fine:instant(plus(d,1),'00:00',zona),finestra:true}];
  const fine=r.until?instant(d,r.until,zona):0;
  return [{...e,inizio,fine:fine>inizio?fine:inizio+durataStimata(r.time,righe)*60000,stimata:!(fine>inizio)}]
 });
 // Se si parte prima, il check-out si fa prima di partire: la sua ora è solo il limite
 const parte=l.filter(e=>e.mezzo).sort((a,b)=>a.inizio-b.inizio)[0];
 return parte?l.map(e=>e.limite&&e.inizio>parte.inizio?{...e,inizio:parte.inizio-1,fine:parte.inizio-1,primaDelle:parte.r.time}:e):l
}
const adessoDopo=()=>unaVolta('adessoDopo',calcolaAdessoDopo);
function calcolaAdessoDopo(){
 const ora=Date.now(),oggi=during()||T.start,l=[];
 for(let d=plus(oggi,-2);d<=T.end;d=plus(d,1)){if(d>=plus(T.start,-1))l.push(...eventiDi(d));if(d>oggi&&l.some(e=>e.inizio>ora))break}
 const {inCorso,dopo}=K.tempo.adesso(l,ora);
 // Un viaggio ancora da comprare non è "in corso"
 return {inCorso:inCorso.filter(e=>!e.b||isBooked(e.b)||!e.r.booking),dopo}
}
const nomeZona=z=>{const n=z.split('/').pop().replaceAll('_',' ');return IN_ITALIANO[n]||n};
function fraQuanto(e,oggi){
 const m=Math.ceil((e.inizio-Date.now())/60000);
 return e.d===oggi?m<=90?'Tra '+(m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' e '+m%60+' min':'')):'Alle '+e.r.time:(e.d===plus(oggi,1)?'Domani':cap(fmt(e.d,{weekday:'long',day:'numeric',month:'short'})))+' alle '+e.r.time
}
const saltaA=e=>e.r.booking?e.r.ref:'mostra:'+e.r.id+':'+e.d;
// In viaggio: che cosa fai adesso, che cosa viene dopo, e come ci arrivi
// Un viaggio che parte entro un'ora e mezza passa davanti a tutto; una visita senza ora di fine lascia il posto a quella dopo quando manca mezz'ora
function primaCosa({inCorso,dopo}=adessoDopo()){
 const ora=Date.now(),qui=inCorso.find(x=>!x.finestra),parte=dopo.find(x=>x.mezzo&&x.inizio-ora<90*60000),poi=dopo.find(x=>!x.primaDelle)||dopo[0];
 return qui?.mezzo?qui:parte||(qui?.stimata&&poi?.inizio-ora<=30*60000?poi:qui||poi||inCorso[0])
}
// Quanto prima si parte: dieci minuti con un biglietto a orario, se no cinque. Vale per la Home e per la mappa
const anticipo=fissa=>fissa?10:5;
// Quando muoversi: dal posto di prima, col mezzo scelto o quello più probabile. È una stima e lo dice
function quandoParti(e){
 const da=!e.b&&postoPrima(e.r),qui=da&&postoDi(e.r);if(!qui||distance(da.xy,qui)<.1||lontano(da.xy,qui))return '';
 const mezzo=leggiVia(e.r.via).mezzo||(distance(da.xy,qui)<1.3?'A piedi':'Mezzi'),m=minutiDi(mezzo,da.xy,qui),alle=e.inizio-(m+anticipo(e.r.booking||e.r.libro||e.r.reserve))*60000,tardi=Math.ceil((Date.now()-e.inizio)/60000+m);
 return 'Circa '+inOre(m)+' '+({'A piedi':'a piedi','Mezzi':'coi mezzi'}[mezzo]||'in auto')+(alle>Date.now()?' · parti alle '+K.tempo.oraIn(alle,doveSei().zona):' · parti adesso'+(tardi>3?': arrivi con '+inOre(tardi)+' di ritardo':''))
}
function oggiUI(){
 const oggi=during();if(!oggi)return '';
 const dove=doveSei(),{inCorso,dopo}=adessoDopo(),e=primaCosa({inCorso,dopo}),adesso=inCorso.includes(e),tutti=[...inCorso,...dopo].filter(x=>x!==e&&x.d<=oggi),altri=tutti.slice(0,3),oltre=tutti.length-altri.length;
 const vaghe=giornata(oggi).filter(r=>!r.time&&!r.insieme),b=e?.b,mezzo=e?.mezzo;
 const orario=x=>x.mezzo?x.b.dep+' – '+x.b.arr+(x.b.end!==x.b.date?' di '+fmt(x.b.end,{weekday:'long'}):''):x.finestra?'dalle '+x.r.time:x.primaDelle?'prima delle '+x.primaDelle:x.limite?'entro le '+x.r.time:x.r.time+(x.r.until?' – '+x.r.until:'');
 const fusi=mezzo&&!b.senzaFuso&&b.zone!==b.toZone?'<small>Parte con l’ora di '+esc(nomeZona(b.zone))+', arriva con l’ora di '+esc(nomeZona(b.toZone))+'</small>':'';
 const biglietto=b?apriPrenotazione(b):'',parti=!adesso&&e?.d===oggi?quandoParti(e):'';
 const scheda=!e?`<p>${T.daysOff.includes(oggi)?'Giornata libera: niente in programma.':'Non c’è altro in programma.'}</p>`:
  `${click(saltaA(e),`<small>${mezzo&&adesso?'In viaggio':adesso?'Adesso':fraQuanto(e,oggi)}${b&&!isBooked(b)?' · da prenotare':''}</small><b>${esc(mezzo?types[b.type][1]+' '+miniTitle(b):e.nome)}</b><span>${esc([orario(e),mezzo?[b.name,b.number,b.seat].filter(Boolean).join(' · '):e.luogo].filter(Boolean).join(' · '))}</span>`,'og-cosa','aria-label="'+esc((adesso?'Adesso: ':'Prossimo impegno: ')+e.nome+', '+orario(e))+'"')}${parti?'<small>'+parti+'</small>':''}${fusi}<div class="og-fai">${biglietto}${mezzo?vaiViaggio(b):portami(b||e.r)}${b?.code?click('copy:'+b.id,esc(b.code)+ico('Copy',15),'og-codice','aria-label="Copia codice '+esc(b.code)+'"'):''}</div>`;
 const fermata=(fai,ora,nome,cl)=>click(fai,`<b>${ora}</b><i></i><span>${nome}</span>`,cl);
 const casa=hotelAt(oggi),notte=casa&&casa!==b?`<div class="og-notte">${click('ticket:'+casa.id,`${ico('Moon',18)}<span class="rowtext"><small>${isBooked(casa)?'Stanotte':'Stanotte · da prenotare'}</small><b>${esc(casa.name)}</b></span>`)}${casa.locale?ib('taxi:'+casa.id,'Languages','Mostra l’indirizzo al tassista','icon',19):''}${indicazioni(destinazione(casa))}</div>`:'';
 const s=cityAt(oggi);
 return `<section class="today" aria-label="Oggi" style="--linea:${s?stopInk(s):'var(--nero)'}"><header>${click('day:'+oggi,`<b>${long(oggi)}</b><span>${esc(dove.inViaggio?dove.inViaggio.a+' → '+dove.inViaggio.b:dayPlace(oggi))}</span>`,'og-giorno','aria-label="Apri il programma di '+esc(long(oggi))+'"')}${click('fuso',`<b>${K.tempo.oraIn(Date.now(),dove.zona)}</b><span>ora di ${esc(nomeZona(dove.zona))}</span>`,'og-ora','aria-label="Ora di '+esc(nomeZona(dove.zona))+', cambia fuso"')}</header>
 ${scheda}${altri.length||vaghe.length?`<div class="og-poi">${altri.map(x=>fermata(saltaA(x),(x.primaDelle?'<small>prima</small> '+esc(x.primaDelle):(x.limite?'<small>entro</small> ':'')+esc(x.r.time)),(x.b&&!isBooked(x.b)&&!x.limite?'Da prenotare · ':'')+esc(x.mezzo?miniTitle(x.b):x.nome))).join('')}${oltre?fermata('day:'+oggi,'',oltre===1?'Un’altra cosa oggi':'Altre '+oltre+' cose oggi','salto'):''}${vaghe.length?fermata('day:'+oggi,'—',esc(vaghe.map(v=>v.name).slice(0,3).join(', ')),'salto'):''}</div>`:''}${notte}
 <div class="og-vai">${e?.d>oggi?btn('day:'+e.d,'Il programma di '+(e.d===plus(oggi,1)?'domani':long(e.d).toLowerCase()),'CalendarDays','textbtn'):btn('day:'+oggi,'Tutta la giornata','CalendarDays','textbtn')}${btn('mpmappa:giorno','Sulla mappa','Map','textbtn')}</div></section>`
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
 disegnando(aggiornaOggi)
}
function aggiornaOggi(){
 if($('.startTrip'))return;   // il viaggio vuoto non ha «Oggi»: ridisegnarlo cancellerebbe la mail incollata
 const box=$('.today'),html=oggiUI();
 if(!!box!==!!html)return render();
 if(!box)return;
 const t=document.createElement('template');t.innerHTML=html;
 if(t.content.firstElementChild.outerHTML===box.outerHTML)return;
 const m=$('.nextdeck'),fuoco=(box.contains(document.activeElement)||m?.contains(document.activeElement))&&document.activeElement.dataset.do;
 box.replaceWith(t.content.firstElementChild);
 // Il cambio di minuto non interrompe uno swipe né toglie il focus al biglietto.
 t.innerHTML=homeStack();
 const nuovo=t.content.firstElementChild;
 if(m?.outerHTML!==nuovo?.outerHTML){
  if(!nuovo)m?.remove();
  else{if(m)m.replaceWith(nuovo);else $('.dispatch.solo')?.prepend(nuovo);gestiMazzo()}
 }
 if(fuoco)app.querySelector('.today [data-do="'+CSS.escape(fuoco)+'"],.nextdeck [data-do="'+CSS.escape(fuoco)+'"]')?.focus({preventScroll:true})
}
document.addEventListener('visibilitychange',rinfrescaOggi);
// Tornati a casa: riguardare il viaggio, e quello che resta da chiudere
const dopoViaggio=()=>{
 const g=pagamenti(),b=daRiportare();
 return `<section class="deck finito"><header><b>Bentornati</b></header><div>${row('mpstrumento:riproduci',dot('Play'),'Rivedi il viaggio','Il giro sulla mappa, tappa per tappa')}${row('mpstrumento:ricordi',dot('Camera'),'Ricordi','Con le tue foto e le note')}${row('go:money',dot('HandCoins'),g.length?'Spese da chiudere':'Spese',g.length?g.length===1?'Manca un rimborso':'Mancano '+g.length+' rimborsi':'Siete in pari')}${b?row('go:bag',dot('Luggage'),'Valigia di ritorno',b+(b===1?' cosa':' cose')+' da riportare'):''}${row('planpdf',dot('Download'),'Scarica PDF','Il programma da conservare')}</div></section>`
};
// Le città stanno su una linea, ognuna col suo colore, come le fermate nel Programma
function cittaInLinea(idee,scelta){
 const fermate=T.stops.map((s,i)=>click(idee?'ideatappa:'+s.id:'city:'+i,`<span class="viewpic">${stopPic(s)}</span><i class="fermo" aria-hidden="true"></i><span class="postName"><b>${esc(s.city)}</b><small>${mpPeriodoCitta(s)}</small><small>${nights(s)}</small></span>${s.visited?travelStamp(s):''}`,'postcity '+(s===scelta?'mostrata':''),'style="--city:'+stopInk(s)+'" '+(idee?'data-citta="'+s.id+'" aria-pressed="'+(s===scelta)+'" aria-label="Idee per ':'aria-label="Guida di ')+esc(s.city)+' · '+range(s.start,s.end)+'"')).join('');
 return `<section class="cityShelf">${sectionHead(idee?'Le tue città':'Guide delle città',btn('go:map','Mappa','Map','textbtn'))}
 <div class="cityrail">${fermate}${oggiLi()>T.end?'':click('newstop','<span class="viewpic">'+ico('Plus',24)+'</span><i class="fermo" aria-hidden="true"></i><span class="postName"><b>Aggiungi tappa</b></span>','postcity addstop')}</div>${scelta?`<div id="cittaIdee" class="cittaIdee">${guCittaUI()}</div>`:''}</section>`
}
const mpPeriodoCitta=s=>s.start===s.end?short(s.start):s.start.slice(0,7)===s.end.slice(0,7)?Number(s.start.slice(-2))+'–'+short(s.end):short(s.start)+' – '+short(s.end);
// La Home cambia col viaggio: prima si prepara, durante serve la prossima cosa da fare, dopo si riguarda
function homePage(){
 if(!T.stops.length&&!T.books.length&&!T.activities.length)return starter();
 const oggi=oggiUI(),finito=oggiLi()>T.end,ts=tasks(),idee=ideeServono(),scelta=idee&&(!oggi||guTappa)&&guTappaOra();   // in viaggio le idee si aprono toccando la città; a viaggio finito la foto apre la guida
 const citta=T.stops.length?cittaInLinea(idee,scelta):'<div class="firststop">'+row('newstop',dot('MapPinPlus'),'Da dove cominci?','Aggiungi la prima tappa del viaggio.')+'</div>';
 if(finito)return `<div class="dispatch">${hero()}${dopoViaggio()}</div>${passportButton()}${citta}`;
 const sistema=ts.length?`<section class="homeTasks">${sectionHead('Da sistemare',ts.length>3?btn('tasks','Vedi tutto','','textbtn'):'',ts.length)}<div class="taskcard">${ts.slice(0,3).map(taskRow).join('')}</div></section>`:'';
 const importa=`<section class="homeImporta">${row('import',dot('ScanText'),'Hai già prenotato?','Dalla mail, da un PDF o da una foto')}${row('video',dot('Video'),'Posti da un video','Da YouTube o da uno screenshot')}</section>`;
 if(oggi)return `<div class="dispatch ora">${hero()}${oggi}</div><div class="dispatch solo">${homeStack()}</div>
 <div class="accesspad">${[['go:docs','Files','Documenti'],['go:money','Wallet','Spese'],['go:bag','Backpack','Valigia'],['emergenze','Phone','Emergenze']].map(([k,ic,t])=>click(k,ico(ic,22)+t)).join('')}</div>
 ${citta}${scelta?altreSezione():''}${sistema}`;   // mail, PDF e video in viaggio stanno nel «+»
 return `<div class="dispatch">${hero()}${homeStack()}</div>${citta}${ideeSezione()}${altreSezione()}${importa}${sistema}`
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
// La barra dei giorni della mappa richiede l'intero programma. Indicizzalo una volta
// per disegno, in ordine originale, contando anche gli arrivi del giorno successivo.
function indiceAgenda(){
 const attivita=new Map(),biglietti=new Map(),libri=new Map();
 const aggiungi=(m,d,x)=>{if(!m.has(d))m.set(d,[]);m.get(d).push(x)};
 for(const a of T.activities)aggiungi(attivita,a.date,a);
 for(const b of T.books){
  libri.set(b.id,b);aggiungi(biglietti,b.date,b);
  if(b.end!==b.date)aggiungi(biglietti,b.end,b)
 }
 return {attivita,biglietti,libri}
}
function scheduleFor(d){
 const indice=inDisegno?.get('indiceAgenda');
 const attivita=indice?indice.attivita.get(d)||[]:T.activities.filter(a=>a.date===d);
 let rows=attivita.map(a=>({...a,ref:'activity:'+a.id,icon:acts[a.kind][0],tone:acts[a.kind][2],tag:a.kind==='food'&&a.time?(a.time<'11'?'Colazione':a.time<'17'?'Pranzo':'Cena'):acts[a.kind][1]}));
 for(const b of indice?indice.biglietti.get(d)||[]:T.books){
 if(d!==b.date&&d!==b.end)continue;
 const obj={...b,ref:'ticket:'+b.id,icon:types[b.type][0],tone:types[b.type][2],tag:types[b.type][1],booking:true},hotel=b.type==='hotel';
 if(d===b.date)rows.push({...obj,time:b.dep,name:hotel?'Check-in · '+b.name:miniTitle(b),place:hotel?b.b:b.name+' '+(b.number||''),point:hotel?b.b:b.from||b.a,until:d===b.end?b.arr:null});
 if(d===b.end&&b.end!==b.date)rows.push({...obj,time:b.arr,name:hotel?'Check-out · '+b.name:isTransport(b)?'Arrivo · '+b.b:'Fine · '+b.name,place:hotel?b.b:b.name,point:b.to||b.b})
 }return rows.sort((a,b)=>(a.time||'').localeCompare(b.time||''))
}

const inks=['#e0522e','#1160a4','#078368','#79459b','#bd6621','#a33267','#234541','#5460c3'];
const stopInk=s=>inks[T.stops.indexOf(s)%inks.length]||'#655c52';
const monthLabel=d=>cap(fmt(d,{month:'long',year:'numeric'}));
const mpPlurale=(n,uno,tanti)=>n+' '+(n===1?uno:tanti);
const isBooked=b=>b?.booked!==false;
// Calendario di viaggio. Il cambio di tappa appartiene alla città di arrivo.
const withinTrip=d=>!!d&&d>=T.start&&d<=T.end;
const boundDay=d=>!d||d<T.start?T.start:d>T.end?T.end:d;
const monthKeys=()=>unaVolta('mesi',()=>[...new Set(days().map(d=>d.slice(0,7)))]);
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
const tornaOggi=oggi=>oggi&&oggi!==day?btn('day:'+oggi,'Oggi','','nowBtn'):'';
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
 const conteggi=new Map(),voli=new Set(),hotel=new Map();
 const conta=d=>conteggi.set(d,(conteggi.get(d)||0)+1);
 for(const a of T.activities)conta(a.date);
 for(const b of T.books){
  conta(b.date);if(b.end!==b.date)conta(b.end);
  if(b.type==='flight')voli.add(b.date);
  if(b.type==='hotel')for(const d of new Set([b.date,b.end])){
   if(!hotel.has(d))hotel.set(d,[]);
   hotel.get(d).push(d===b.date?'IN':'OUT')
  }
 }
 const weeks=[];
 for(let mon=weekMonday(first);mon<=last;mon=plus(mon,7)){
   let live=false;
   const cells=Array.from({length:7},(_,i)=>{
    const d=plus(mon,i),num=Number(d.slice(-2));
    if(d<first||d>last)return '<i></i>';
    if(!withinTrip(d))return '<span class="mutedday">'+num+'</span>';
    live=true;
    const stops=tripNames(d),flags=(hotel.get(d)||[]).sort().reverse().join('·');
    const air=voli.has(d),count=conteggi.get(d)||0;
    const text=[long(d),dayPlace(d),flags,air?'Volo':'',count?count+(count===1?' evento':' eventi'):T.daysOff.includes(d)?'Giornata libera':''].filter(Boolean).join(' · ');
    const classes='daytile '+(day===d?'picked ':'')+(d===today?'todayDate ':'')+(air?'isFlight ':'')+(stops.length>1?'hasChange':'');
    return click('day:'+d,'<span class="dateno">'+num+'</span>',classes,'aria-label="'+esc(text)+'" aria-pressed="'+(d===day)+'" '+(d===today?'aria-current="date"':'')+' title="'+esc(text)+'"')
   }).join('');
   const bands=live?weekTracks(mon,first,last,legs):'';
   weeks.push('<div class="railweek '+(live?'livedates':'outdates')+(bands?' stopsrow':'')+'">'+cells+bands+'</div>')
 }
 return `<section class="calendarCard fieldCalendar" aria-label="Calendario del viaggio">
 <div class="calhead">${click('jumpdates',esc(title)+ico('ChevronDown',17),'monthPick','aria-label="Vai a una data o tappa · '+esc(title)+'" aria-haspopup="dialog"')}
 <div class="calbuttons">${tornaOggi(today)}${step(-1)}${step(1)}</div></div>
 <div class="sheetDates"><div class="railweek letterdays">${['Lun','Mar','Mer','Gio','Ven','Sab','Dom'].map(n=>'<span>'+n+'</span>').join('')}</div>
 ${weeks.join('')}</div>
 ${weekly&&T.stops.length?'':`<div class="calbase">${T.stops.length?click('jumpdates',ico('Route',16)+T.stops.length+(T.stops.length===1?' tappa':' tappe')+ico('ChevronDown',15),'stopPick'):btn('newstop','Aggiungi tappa','Plus','stopPick')}
 ${click('pickday',ico('CalendarDays',16)+'Scegli data','stopPick')}</div>`}</section>`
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
   if(item.textContent!==item.dataset.label)item.textContent=item.dataset.label;
   item.parentElement.classList.remove('abbreviated')
 }
 const short=labels.filter(item=>item.scrollWidth>item.parentElement.clientWidth-4);
 for(const item of short){
   item.textContent=item.dataset.code;
   item.parentElement.classList.add('abbreviated')
 }
}
function planHeading(){
 const tabs='<div class="modebar calmode">'+[['week','Settimana'],['month','Mese']].map(([k,v])=>click('calendar:'+k,v,calendarMode===k?'current':'','aria-pressed="'+(calendarMode===k)+'"')).join('')+'</div>';
 return '<div class="plantitle"><h1>Programma</h1>'+barraPiani()+tabs+'</div>'
}
function dayHeading(d){
 const n=diff(T.start,d)+1,len=diff(T.start,T.end)+1;
 const flight=T.books.some(b=>b.type==='flight'&&b.date===d);
 const goBtn=(dir,disabled)=>click(dir<0?'yesterday':'tomorrow',ico(dir<0?'ChevronLeft':'ChevronRight',19),'turnDay','aria-label="'+(dir<0?'Giorno precedente':'Giorno successivo')+'" '+(disabled?'disabled':''));
 return `<header class="datehead">
 <div class="dateinfo" aria-live="polite" aria-atomic="true"><h2>${long(d)}</h2><span>${ico(flight?'Plane':stopsAt(d).length>1?'ArrowRightLeft':'MapPin',17)}<span>${esc(dayPlace(d))} · giorno ${n} di ${len}</span></span></div>
 <div class="dayTools">${goBtn(-1,n===1)}${goBtn(1,n===len)}${T.activities.some(a=>a.date===d)?ib('giornata','CalendarClock','Cambia la giornata','icon cambiaGiorno',20):''}${click('daymap',ico('Map',19)+'<span>Mappa</span>','mapDay','aria-label="Mappa del giorno"')}</div>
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
 ${T.stops.length?`${oggiLi()>T.end&&done<T.stops.length?btn('timbratutte','Timbra tutte','Stamp','btn ink full'):'<small>Tocca una città per timbrarla.</small>'}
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
// Agenda, foto e orari leggono le stesse righe solo durante il disegno corrente.
const giornata=d=>unaVolta('agenda:'+d,()=>preparaGiornata(d));
function preparaGiornata(d){
 const righe=scheduleFor(d),unite=new Set();
 for(const r of righe.filter(r=>r.booking&&isBooked(r))){
  const libro=get('books',r.id),inizio=r.time===libro.dep&&d===libro.date;
  const uguale={hotel:/^Check-in/.test(r.name)?siEntra:siEsce,car:a=>(inizio?/ritir/i:/riconsegn/i).test(a.name)&&/\bauto\b/i.test(a.name),flight:a=>inizio&&!!leggiVolo(a.name)&&(libro.name+' '+libro.number).includes(leggiVolo(a.name).codice)}[r.type];
  const mie=uguale?righe.filter(a=>!a.booking&&!a.libro&&uguale(a)):[];
  if(mie.length){unite.add(r);for(const a of mie)a.libro=libro}
 }
 // «Pokémon Café» in programma e il suo biglietto alla stessa ora: resta il programma, con lo stato del biglietto
 for(const r of righe.filter(r=>r.booking&&r.type==='other'&&r.time&&d===r.date)){
  const parole=(clean(r.name).match(/[\p{L}\d]{4,}/gu)||[]).slice(0,2),a=parole.length&&righe.find(a=>!a.booking&&!a.libro&&a.time===r.time&&parole.every(p=>clean(a.name).includes(p)));
  if(a){a.libro=get('books',r.id);unite.add(r)}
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
  const parte=lista.find(a=>a!==r&&a.time&&a.time<r.time&&(a.booking?isTransport(a)&&a.date===d&&a.time===a.dep:['treno','auto'].includes(aspetto(a).tipo)));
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
 const n=a.name;
 if(a.booking)return a.type!=='car'?null:{titolo:/^(Arrivo|Fine)/.test(n)?'Riconsegna auto':'Ritiro auto',altro:[n.replace(/^(Arrivo|Fine) · /,''),a.place]};
 const m=n.match(/^(ritir|riconsegn)\S* (?:dell['’])?auto\s*(?:all['’]|(?:allo|alla|al|a|in)\s)?(.*)$/i);
 if(m)return {titolo:/^ritir/i.test(m[1])?'Ritiro auto':'Riconsegna auto',altro:pezzi(m[2])};
 const v=n.match(/^(?:in auto|partenza)\s*(?:da (.+?) )?(?:verso|per|fino a) (.+)$/i)||n.match(/^in auto\s+(?:da (.+?) )?(?:(?:a|al|alla|ai|in)\s+|all['’])(.+)$/i);
 if(!v||!/\bin auto\b/i.test(n)&&!T.books.some(b=>b.type==='car'&&b.date<=a.date&&(b.end||b.date)>=a.date))return null;
 const [meta,...altro]=pezzi(v[2]);return {titolo:meta,strada:true,altro:[v[1]?'Da '+v[1]:'',...altro]}
}
const chiaveCosa=(d,c)=>'porta-'+d+'-'+slugV(c);
const aspetto=a=>unaVolta(a,()=>descriviRiga(a));
function descriviRiga(a){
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
 if(daPrenotare(a))return {tipo:'foglio',tono:'sand',icona:'ListChecks',titolo:n,dettaglio:''};
 const auto=leggiAuto(a);
 if(auto)return {tipo:'auto',tono:'green',icona:'Car',titolo:auto.titolo,strada:auto.strada,dettaglio:auto.altro.filter(Boolean).join(' · ')};
 if(isTransport(a)||a.kind==='ride'||!a.booking&&(!a.xy&&/^(treno|metro|bus|traghetto|partenza)|\bfino a/i.test(n)||/^(treno|metro|bus|traghetto)\b.* (per|fino a|verso) /i.test(n))){
  const t=leggiTragitto(a);
  return {tipo:'treno',tono:'blue',icona:a.booking?a.icon:/\bbus\b/i.test(n)?'Bus':/^in auto\b/i.test(n)?'Car':/traghetto/i.test(n)?'Ship':'TrainFront',titolo:t?.a||titolo,mezzo:t?.mezzo,da:t?.da,dettaglio:(t?t.altro:[resto]).filter(Boolean).join(' · ')}
 }
 const elenco=['food','shop'].includes(a.kind)?resto.split(/,\s*| e (?=[^,]*$)/).join(' · '):resto;
 return {tipo:'posto',tono:a.kind==='food'?'red':a.kind==='visit'?'green':a.kind==='shop'?'lilac':a.tone,icona:a.icon,titolo,dettaglio:a.booking?a.place:elenco||dove||a.tag,posto:a.booking?null:postoFoto(a)}
}
// I loghi delle compagnie sono quelli di Google Voli; il postino (sw.js) ne tiene una copia per quando manca la rete
const LOGHI='https://www.gstatic.com/flights/airline_logos/70px/';
// Logo che non c'è o non arriva: al suo posto il nome della compagnia
document.addEventListener('error',e=>{const t=e.target;if(t.matches?.('.ev-tagliando img'))t.replaceWith(Object.assign(document.createElement('b'),{textContent:t.alt}))},true);
const conFoto=url=>`<img class="ev-foto" src="${esc(url)}" alt="" referrerpolicy="no-referrer">`;
// Oggi: che cosa è finito e che cosa viene adesso. Senza ora di fine, una cosa dura fino alla prossima (o due ore)
function segniOggi(){
 if(day!==during())return {};
 const ora=K.tempo.oraIn(Date.now(),doveSei().zona),l=giornata(day).filter(r=>r.time).sort((a,b)=>a.time.localeCompare(b.time)),r={};
 const fine=a=>a.until?(a.until>a.time?minuti(a.until):1440):minuti(a.time)+durataStimata(a.time,l);
 l.forEach(a=>{r[a.id]=fine(a)<=minuti(ora)?'ev-fatto':Object.values(r).includes('ev-adesso')?'':'ev-adesso'});
 return r
}
function comandiAttivita(a,e,stato){
 const oggi=day===during();   // il giorno stesso conta arrivarci, prima conta sistemare
 return '<div class="eventtools">'+(['volo','carte'].includes(e.tipo)?'':indicazioni(destinazione(a),'Indicazioni',oggi?'btn ink':''))+(T.start!==T.end?btn('spostavisita:'+a.id,'Sposta giorno','CalendarDays','btn subtle'):'')+(stato==='Saltata'?btn('mpripristina:'+a.id,'Rimetti','RotateCcw','btn subtle'):validXY(postoDi(a))?btn('sullamappa:activities:'+a.id,'Mappa','Map','btn subtle'):'')+(a.libro?btn('ticket:'+a.libro.id,isBooked(a.libro)?'Biglietto':'Prenota','Ticket','btn subtle'):'')+(a.scalo?btn('activity:'+a.scalo.id,'Scalo','Pencil','btn subtle'):'')+'<span class="ev-modifiche">'+btn('activity:'+a.id,'Modifica','Pencil',oggi?'btn subtle':'btn ink')+del('activities',a.id)+'</span></div>'
}
// Non spostare foto, focus e righe vicine per mostrare i comandi di una visita.
function apriAttivita(id){
 const agenda=$('.dayAgenda'),riga=agenda?.querySelector('[data-do="expand:'+CSS.escape(id)+'"]');
 if(!riga)return;
 const apri=opened!==id;
 const html=apri&&disegnando(()=>{
  const a=giornata(day).find(v=>!v.booking&&v.id===id);
  return a&&comandiAttivita(a,aspetto(a),segnata(a))
 });
 if(apri&&!html){opened='';return render()}
 const prima=agenda.querySelector('.event.opened'),vecchi=prima?.querySelector('.eventtools');
 // Una chiusura in corso è inerte. Se si riapre subito, rimuoverla prima di aggiungere i nuovi comandi.
 agenda.querySelector('.eventtools[inert]')?.remove();
 prima?.classList.remove('opened');
 prima?.querySelector('.eventrow')?.setAttribute('aria-expanded','false');
 opened=apri?id:'';
 if(vecchi){
  if(apri||reduced())vecchi.remove();
  else{
   vecchi.inert=true;
   for(const a of vecchi.getAnimations())a.cancel();
   const chiudi=tendina(vecchi,false);
   chiudi.onfinish=chiudi.oncancel=()=>vecchi.remove()
  }
 }
 riga.focus({preventScroll:true});
 if(!apri)return;
 riga.closest('.event').classList.add('opened');
 riga.setAttribute('aria-expanded','true');
 riga.insertAdjacentHTML('afterend',html);
 const carta=riga.parentElement;
 if(carta.getBoundingClientRect().bottom>window.innerHeight-80)carta.scrollIntoView({block:'center',behavior:reduced()?'instant':'smooth'});
 if(!reduced())tendina(riga.nextElementSibling,true)
}
function rigaGiorno(a){
 const e=aspetto(a),aperta=!a.booking&&opened===a.id,foto=e.posto&&guRicordo(e.posto.k),libro=a.booking?a:a.libro,manca=libro&&mancante(libro),stato=segnata(a);
 const testo=e.tipo==='volo'?`<span class="ev-rotta"><strong class="${/^[A-Z]{3}$/.test(e.da)?'':'lungo'}">${esc(e.da)}</strong><i>${ico('Plane',17)}</i><strong class="${/^[A-Z]{3}$/.test(e.a)?'':'lungo'}">${esc(e.a)}</strong></span>`:e.tipo==='treno'&&e.mezzo?`<span class="ev-mezzo">${esc(e.mezzo)}</span><span class="ev-binario">${e.da?'<b>'+esc(e.da)+'</b>':''}<i></i><b>${esc(e.titolo)}</b></span>`:`<b>${e.strada?'<span class="ev-freccia" aria-hidden="true">↑</span>':''}${esc(e.titolo)}</b>`;
 const limite=a.booking&&e.quale?(e.quale==='Check-in'?'dalle':'entro'):'';
 if(a.insieme)return `<div class="event ev-foglio"><span class="clock">${esc(a.time||'—')}${a.until?'<small>'+esc(a.until)+'</small>':''}</span><span class="dotbox ev-nodo ${e.tono}">${ico(e.icona,15)}</span><div class="ev-carta"><h4>Da prenotare</h4>${a.insieme.map(x=>click(x.ref,'<span class="eventbody"><b>'+esc(x.name)+'</b></span>'+ico('ChevronRight',16),'eventrow')).join('')}</div></div>`;
 const segno=stato==='Fatta'||stato==='Saltata'?'ev-fatto':unaVolta('segniOggi',segniOggi)[a.id]||'',detto=stato?'':segno==='ev-fatto'?'Fatto':'';
 const corpo=`<span class="eventbody">${manca?'<span class="kicker needs">Da prenotare</span>':''}${testo}${e.dettaglio?'<small>'+esc(e.dettaglio)+'</small>':''}${a.reserve||a.libro?.type==='other'&&isBooked(a.libro)?'<em>Prenotato'+(a.reserve?' · '+esc(a.reserve):'')+'</em>':''}${stato?'<em class="ev-stato">'+stato+'</em>':''}${detto?'<span class="mp-invisibile">'+detto+'</span>':''}</span>${foto?conFoto(foto):''}${e.quale?`<span class="ev-chiave">${ico(e.quale==='Check-in'?'KeyRound':'DoorOpen',17)}${e.quale}</span>`:''}${e.sigle?.length?`<span class="ev-tagliando">${e.sigle.map(c=>`<img src="${LOGHI+c}.png" alt="${esc(COMPAGNIE[c]?.[0]||c)}" width="40" height="40" referrerpolicy="no-referrer">`).join('')}</span>`:''}`;
 return `${a.via&&!a.booking?'<div class="arrival">'+arrivo(a)+'</div>':''}<div class="event ev-${e.tipo} ${e.icona==='Bus'?'ev-bus':''} ${segno}${stato==='Saltata'?' ev-saltato':''} ${e.quale==='Check-out'?'ev-esce':''} ${aperta?'opened':''}"><span class="clock">${limite&&a.time?'<small>'+limite+'</small>':''}${esc(a.time||'—')}${a.until?'<small>'+esc(a.until)+'</small>':''}</span><span class="dotbox ev-nodo ${e.tono}">${ico(e.icona,15)}</span><div class="ev-carta">
 ${click(a.booking?a.ref:'expand:'+a.id,corpo,'eventrow',(e.tipo==='volo'||e.quale?'aria-label="'+esc([a.time,manca?'Da prenotare':'',e.quale?e.quale+' · '+e.titolo:a.name,e.dettaglio,detto].filter(Boolean).join(', '))+'"':'')+(a.booking?'':' aria-expanded="'+aperta+'"')+(segno==='ev-adesso'?' aria-current="true"':'')+(e.posto?' data-foto="'+esc(e.posto.k)+'"':''))}
 ${aperta?comandiAttivita(a,e,stato):''}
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

// Dove si dorme: è il capolinea della giornata, con una luna per ogni notte
function cartaNotte(b,d){
 const n=diff(b.date,d)+1,tot=diff(b.date,b.end),s=T.stops.find(s=>clean(s.city)===clean(b.b))||cityAt(d);
 return `<div class="notte">${s?'<div class="notte-citta" aria-hidden="true">'+stopPic(s)+'</div>':''}
 ${click('ticket:'+b.id,`<span class="notte-sopra">${ico('Moon',15)}${mancante(b)?'Stanotte · da prenotare':'Stanotte'}</span><b>${esc(b.name)}</b><small>${'Check-out '+fmt(b.end,{weekday:'short',day:'numeric',month:'short'})+(b.arr?' entro le '+esc(b.arr):'')}</small>`,'notte-hotel')}
 <div class="notte-sotto"><span class="notte-lune">${tot>1&&tot<8?'<i aria-hidden="true">'+Array.from({length:tot},(_,i)=>'<u class="'+(i<n?'passata':'')+'"></u>').join('')+'</i>':''}${tot>1?'Notte '+n+' di '+tot:'Una notte'}</span>${b.xy||isBooked(b)?indicazioni(destinazione(b)):''}</div></div>`
}
// Due cose con un'ora di fine scritta che si pestano i piedi. Una visita senza ora di fine non conta: la sua ora è solo stimata
const accavallatiDi=eventi=>K.tempo.accavallati(eventi.filter(e=>!e.limite).map(e=>e.stimata?{...e,fine:e.inizio+1}:e));
const avvisoAccavallati=d=>{const l=accavallatiDi(eventiDi(d));return l.length?row('mpstrumento:segnali',ico('TriangleAlert',20),l.length===1?'Due orari si accavallano':l.length+' orari si accavallano',l[0].map(x=>x.nome).join(' e '),'','avviso'):''};
// Pioggia vera (previsioni, non medie): si propone di spostare quello che è all'aperto
const avvisoPioggia=d=>{const m=meteo.find(m=>m.giorno===d&&m.vero&&m.pioggia>=5);return m&&d>=oggiLi()&&T.activities.some(a=>a.date===d)?row('mpstrumento:pioggia',ico('CloudRain',20),'Prevista pioggia','Guarda che cosa puoi spostare','','avviso'):''};
// Gli strumenti del giorno stanno in testata: con venti attività il fondo della pagina è lontano
const giornataUI=()=>show('Cambia la giornata',`<div class="card">${row('mpstrumento:ottimizza',dot('Route','blue'),'Riordina','L’ordine con meno strada')}${row('mpstrumento:pianob',dot('CloudRain','sand'),'Imprevisti','Piove, siete in ritardo, un posto è chiuso')}${T.start!==T.end?row('spostagiorno',dot('ArrowRightLeft','green'),'Sposta la giornata','In un altro giorno, o scambiandola'):''}</div>`);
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
 submitBox('Sposta la giornata',`<p>${long(da)}: ${n===1?'un’attività':n+' attività'}.</p>${select('Con quale giorno?','a',Object.fromEntries(days().filter(d=>d!==da).map(d=>{const k=T.activities.filter(a=>a.date===d).length;return [d,long(d)+' · '+dayPlace(d)+(k?' · '+k+' attività':' · vuoto')]})),plus(da,1)<=T.end?plus(da,1):plus(da,-1))}
 ${gruppo('Che cosa faccio?',pastiglia('come','scambia','Scambio le due giornate',true)+pastiglia('come','sposta','Sposto queste attività',false))}
 <div id="quali" hidden><label class="row trovato"><input id="tutte" type="checkbox"><span class="rowtext"><b>Tutte</b></span></label>${T.activities.filter(a=>a.date===da).sort((a,b)=>(a.time||'').localeCompare(b.time||'')).map(a=>`<label class="row trovato"><input name="visita" type="checkbox" value="${esc(a.id)}"><span class="rowtext"><b>${esc(a.name)}</b><small>${esc(a.time||'Senza orario')}</small></span></label>`).join('')}</div>
 <div id="anteprima" role="status"></div>
 ${ferme?info('Le prenotazioni di questo giorno restano dove sono. '+(treno?'Questo modifica il programma di Kippu: cambia il biglietto con la compagnia.':'Per cambiarle serve l’hotel o la compagnia.')):''}${treno?btn('ticket:'+treno.id,'Apri «'+bookLabel(treno)+'»','Ticket','btn subtle full'):''}`,(v,fd)=>{
  const scambia=v.come==='scambia',scelte=scambia?null:new Set(fd.getAll('visita'));
  if(scelte&&!scelte.size)return err('Scegli almeno un’attività.');
  const annulla=ricordaDate('giorno:'+da,scambia?'Giornate scambiate':scelte.size===1?'Attività spostata':scelte.size+' attività spostate');
  giraGiorno(da,v.a,scambia,scelte);day=v.a;month=day.slice(0,7);save();annulla()
 },'Conferma');
 const form=$('#edit');$('#tutte').onchange=e=>form.querySelectorAll('[name=visita]').forEach(x=>{x.checked=e.target.checked});
 const guarda=()=>{
  const fd=new FormData(form),a=fd.get('a'),scambia=fd.get('come')==='scambia',scelte=new Set(fd.getAll('visita'));
  $('#quali').hidden=scambia;$('#tutte').checked=!form.querySelector('[name=visita]:not(:checked)');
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
 return '<div class="planwrap"><div class="plancol">'+planHeading()+monthGrid()+'</div>'+contenutoGiorno()+'</div>'
}
// La selezione non cambia i dati del viaggio. Conserva il calendario e i comandi già a schermo.
function aggiornaGiorno(){
 const cella=$('.daytile[data-do="day:'+day+'"]'),prima=$('.daytile.picked');
 const agenda=$('.dayAgenda'),geo=$('.plangeo');
 if(!cella?.isConnected||!prima||!agenda||!geo)return render();
 disegnando(()=>{
  cleanMap();
  const oggi=during(),calendario=cella.closest('.fieldCalendar'),attuale=calendario.querySelector('.todayDate');
  const adesso=oggi&&calendario.querySelector('.daytile[data-do="day:'+oggi+'"]');
  if(attuale!==adesso){
   attuale?.classList.remove('todayDate');attuale?.removeAttribute('aria-current');
   if(adesso){adesso.classList.add('todayDate');adesso.setAttribute('aria-current','date')}
  }
  const torna=calendario.querySelector('.nowBtn');
  if(!oggi||oggi===day)torna?.remove();
  else if(torna?.dataset.do!=='day:'+oggi){
   torna?.remove();calendario.querySelector('.calbuttons').insertAdjacentHTML('afterbegin',tornaOggi(oggi))
  }
  const era=postoBiglietto(prima.querySelector('.dateno'));
  prima.classList.remove('picked');prima.setAttribute('aria-pressed','false');
  cella.classList.add('picked');cella.setAttribute('aria-pressed','true');scivola(era,cella.querySelector('.dateno'));
  geo.remove();agenda.outerHTML=contenutoGiorno();
  void mettiFoto();afterNavigation(null,true);segnaIndirizzo();mostraAnnulli();
  requestAnimationFrame(initMap)
 })
}
function contenutoGiorno(){
 const schedule=giornata(day),stop=cityAt(day),hotel=hotelAt(day),free=T.daysOff.includes(day);
 const label=dayPlace(day);
 const parts=['Senza orario','Mattina','Pomeriggio','Sera'];
 const agenda=parts.map((name,i)=>{
 const events=schedule.filter(a=>{const t=a.fascia||a.time;return (!t?0:t<'12'?1:t<'18'?2:3)===i});
 return events.length?`<section class="daypart"><h3 class="parttitle">${name}</h3>${events.map(rigaGiorno).join('')}</section>`:''
 }).join('');
 return `<section class="dayAgenda" style="--linea:${stop?stopInk(stop):'var(--nero)'}">${dayHeading(day)}${avvisoAccavallati(day)}${avvisoPioggia(day)}
 ${free&&!schedule.length?'':agenda+btn('newact','Aggiungi attività','Plus','agendaAdd')}
 ${!schedule.length?btn('free',free?'Giornata libera · Annulla':'Lascia la giornata libera','Coffee','btn subtle full'):''}${hotel?cartaNotte(hotel,day):''}
 </section>
 <aside class="plangeo"><div class="apart inline"><h2>${esc(label)}</h2></div><div id="geo" class="planmap"></div>
 ${stop?click('city:'+T.stops.indexOf(stop),stopPic(stop)+'<span class="citylabel"><b>'+esc(stop.city)+'</b><small>'+nights(stop)+' · '+range(stop.start,stop.end)+'</small></span>','citycard planphoto'):''}</aside>`
}


const filters=(name,items,on)=>`<div class="filters">${Object.entries(items).map(([v,n])=>click(name+':'+v,esc(n),'filter '+(v===on?'on':''),'aria-pressed="'+(v===on)+'"')).join('')}</div>`;
const validXY=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
const stopXY=s=>s?.xy||geo(s?.city);
// Passaporto, assicurazione, eSIM, riposo, spostamenti: hanno la città (la scrive da solo il modulo), ma non sono luoghi.
// Restano nel programma; sulla mappa vanno solo se hanno una posizione vera
const eUnLuogo=a=>validXY(a.xy)&&!a.approx||(a.booking?a.type!=='other':!a.approx&&!!a.place&&a.kind!=='other');


// ---- La mappa: i suoi file (mappa-*.js) si caricano la prima volta che serve, e la pagina resta viva da una volta all'altra
let mappaPronta=false,cercati=[],vuoleMappa=null;
function conMappa(fai,contenitore){
 if(mappaPronta)return fai();
 return K.mappaPezzi().then(()=>{mappaPronta=true;return fai()},()=>{
  const messaggio='La mappa non si è caricata. Controlla la connessione e riprova.';
  if(!contenitore)return toast(messaggio);
  if(!contenitore.isConnected)return;
  delete contenitore.dataset.pronta;
  contenitore.innerHTML=empty('Map','Mappa non disponibile','Controlla la connessione.',btn('go:map','Riprova','RotateCcw','btn ink'))
 })
}
K.anticipaMappa=()=>K.mappaPezzi().then(()=>{mappaPronta=true;return mpPrepara()}).catch(()=>{});   // la chiama main.ts, a riposo
const mapPage=()=>'<div id="mp-posto" class="mp-posto" role="status"><span>Apro la mappa…</span></div>';
function initMap(){
 const grande=nav==='map',div=$(grande?'#mp-posto':'#geo');
 if(!div||div.dataset.pronta||(!grande&&div.clientWidth<1))return;
 div.dataset.pronta='1';
 return conMappa(()=>div.isConnected&&(grande?mpMostra():mpMonta(div,true)),div)
}
// Restando sulla mappa la pagina si rifà intorno a lei; uscendo, la cartina si ferma
const cleanMap=()=>{
 if(!mappaPronta)return;
 if(shownScreen?.nav==='plan')mpSmonta();
 else if(shownScreen?.nav==='map')nav==='map'?mpFerma():mpLascia()
};
const apriMappa=(vista,d,scegli)=>conMappa(()=>{close();mpApri(vista,d,scegli)});

function allIdeas(){
 return [...T.ideas,...T.stops.filter(s=>T.fav.includes(s.id)).map(s=>({name:sights[cities.indexOf(s.city)]||s.city,place:s.city,date:s.start,favorite:s.id}))]
}
function nearStop(idea,s){
 const p=idea.xy||geo(idea.name)||geo(idea.place);
 if(idea.favorite===s.id||clean(idea.place)===clean(s.city))return true;
 if(!p||!stopXY(s)||distance(p,stopXY(s))>32)return false;
 return T.stops.every(x=>!stopXY(x)||distance(p,stopXY(x))>=distance(p,stopXY(s)))
}
function saved(p){return allIdeas().some(a=>a.name===p.name&&(a.favorite||String(a.xy)===String(p.xy)))}
function saveIdea(p){
 if(!validXY(p.xy))return toast('Aggiungi prima una posizione.');
 if(saved(p))return toast('Questo luogo è già nelle idee.');
 T.ideas.unshift({id:uid(),name:p.name,xy:p.xy,place:p.desc||p.place||p.subtitle,pic:p.pic,thumb:p.thumb,wiki:p.wiki});
 if(save('Salvato nelle idee',false,false))render()
}
const distance=(a,b)=>{let r=Math.PI/180,u=Math.sin((b[0]-a[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((b[1]-a[1])*r/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(u)))};
// Cercare per nome: prima tra le cose del viaggio, poi online. Quello che scegli si apre sulla mappa
function placeSearch(){
 show('Cerca sulla mappa',`<input type="search" autofocus id="placeQuery" aria-label="Luogo" placeholder="Luogo, città o coordinate…"><div id="foundPlaces"></div>${btn('globalSearch','Cerca online','Globe','btn ink full')+'<small>Online parte solo quello che scrivi (Photon). Dati © OpenStreetMap.</small>'}`);
 const q=$('#placeQuery'),out=$('#foundPlaces');
 function draw(){
 const name=q.value.trim(),xy=parseCoordinates(name);
 const idx=[...T.stops.map(s=>({name:s.city,xy:stopXY(s),desc:range(s.start,s.end),pic:picIndex({name:s.city})})),...allIdeas().map(x=>({...x,xy:x.xy||geo(x.name)||geo(x.place),desc:x.place||'Idea salvata'})),...T.books.filter(b=>b.type==='hotel').map(b=>({name:b.name,xy:b.xy,desc:b.b})),...T.activities.map(a=>({...a,xy:postoDi(a),desc:a.place}))];
 const known=idx.filter(p=>p.xy&&clean(p.name).includes(clean(name)));
 const rows=xy?[{name:'Posizione scelta',xy}]:[...known,...(name?locationOptions(name):[])];
 cercati=[...new Map(rows.map(p=>[p.name,p])).values()].filter(p=>validXY(p.xy)).slice(0,8);
 out.innerHTML=cercati.map((a,i)=>row('found:'+i,miniPic(picIndex(a),'MapPin','sand'),a.name,a.desc||'Sulla mappa')).join('')||'<small>'+(name?'Niente nel viaggio con questo nome. ':'')+'Cerca un luogo per nome o inserisci le coordinate.</small>'
 }
 q.oninput=draw;q.onkeydown=e=>{if(e.key==='Enter'){if(cercati.length)trovato(0);else searchWorld()}};draw()
}
const trovato=i=>{const p=cercati[i];close();return p&&conMappa(()=>mpMostraTrovato(p))};
async function searchWorld(){
 const query=$('#placeQuery'),v=query.value.trim(),out=$('#foundPlaces');if(!v)return query.focus();
 out.innerHTML='<small>Ricerca in corso…</small>';
 try{const list=await findOnline(v);if(!query.isConnected||query.value.trim()!==v)return;cercati=list;out.innerHTML=list.map((a,i)=>row('found:'+i,dot('MapPin','blue'),a.name,a.desc)).join('')||'<small>Nessun risultato. Prova con un indirizzo più preciso.</small>'}
 catch{out.innerHTML='<small>Non riesco a cercare online. Prova con un posto del viaggio.</small>'}
}

// Un percorso se il posto è preciso, se no una ricerca, e il bottone lo dice
const indicazioni=({dove,preciso,breve},testo=breve||'Indicazioni',cls='')=>`<a class="${cls}" href="https://www.google.com/maps/${preciso?'dir/?api=1&destination=':'search/?api=1&query='}${encodeURIComponent(dove)}" rel="noopener noreferrer" target="_blank">${ico(preciso?'Navigation':'Search',16)}${preciso||breve?testo:'Cerca '+esc(dove)}</a>`;
