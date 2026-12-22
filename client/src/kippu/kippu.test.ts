/// <reference types="node" />
// Prova l'interfaccia (kippu.js) senza browser, col viaggio di esempio.json: conti, orari, calendario, ricerca,
// gesti e copia offline. Nasce dai test di Kippu 2.4.4. Si lancia con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const qui = new URL("./", import.meta.url);
const read = (f: string) => fs.readFileSync(new URL(f, qui), "utf8");

test("l'interfaccia col viaggio di esempio", async () => {
/* eslint-disable @typescript-eslint/no-explicit-any */
const handlers: any={};
const salvati: any[]=[];
const risorse={css:'kippu.css',icons:'icons.js',atlas:'atlas.js',valigia:'valigia.js',kippu:'kippu.js',maplibre:'assets/maplibre-gl.js',maplibreCss:'assets/maplibre-gl.css'};
const esempio=JSON.parse(read('esempio.json'));
const sandbox: any={
 console,assert,handlers,requestAnimationFrame(){},
 window:{KIPPU:{stato:{trips:[esempio],selected:'1',theme:'light'},io:{nome:'Federico',email:'prova@example.org',foto:null},risorse,salva(t: any){salvati.push(t)},scelto(){},trattieni(){}},
  addEventListener(k: string,f: any){handlers["win"+k]=f},scrollTo(){},innerWidth:390,innerHeight:844},
 document:{
  querySelectorAll(){return []},addEventListener(event: string,fn: any){handlers[event]=fn},
  querySelector(){return {addEventListener(){},close(){},getBoundingClientRect(){return {top:410}}}},
  documentElement:{dataset:{}}
 },
 Blob,structuredClone,URL,Intl,location:{pathname:'/trips/1/panoramica',href:'https://kippu.test/trips/1/panoramica',origin:'https://kippu.test'},history:{pushState(_: any,__: any,u: string){sandbox.location.pathname=u},replaceState(){}},
 fetch:async (p: any)=>({ok:true,text:()=>read(p),blob:()=>fs.readFileSync(typeof p==='string'?new URL(p,qui):new URL('.'+p.pathname.replace('/trips/1',''),qui))})
};
await vm.runInNewContext('(async()=>{'+read('atlas.js')+'\n'+read('icons.js')+'\n'+read('valigia.js')+'\n'+read('kippu.js')+`
assert.equal(tasks().length,3)
assert.equal(duration(T.books[0]),'17 h 55 min');
assert.equal(duration({date:'2027-07-16',dep:'17:00',zone:'Asia/Tokyo',end:'2027-07-16',arr:'11:00',toZone:'America/Los_Angeles'}),'10 h ');
assert.ok(Number.isNaN(instant('2027-03-28','02:15','Europe/Rome')));
assert.equal(diff(T.start,T.end)+1,18)
assert.equal(totalPaid(),4000)
assert.equal(balance().reduce((s,n)=>s+n,0),0)
assert.equal(T.stops.length,7)
assert.equal(T.docs.filter(x=>x.priv).length,2)
assert.ok(!T.books.some(x=>instant(x.end,x.arr,x.toZone)<=instant(x.date,x.dep,x.zone)))
assert.ok(tasks().some(x=>x.k==='rides1'))
T.books.push({type:'bus',date:'2027-07-19',end:'2027-07-19',a:'Osaka',b:'Kyoto'})
assert.equal(tasks().length,2)
T.books.pop()
assert.ok(planPage().includes('11:15'))
assert.ok(moneyPage().includes('4.000')&&moneyPage().includes('2.540'))
assert.equal(packCount(),10);assert.ok(bagPage().includes('Kippu consiglia'))
// La valigia: smista, mette le scadenze, spunta da sola e consiglia solo quello che manca
{
 const prima=[T.pack,T.resolved,T.docs,T.activities,meteo],v=name=>({id:name,name,cat:'Vestiario e altro',done:false,who:null});T.resolved={};T.docs=[]
 assert.deepEqual(['Power bank (nel bagaglio a mano)','Ombrello pieghevole','Museo Ghibli: biglietti il 10 giugno alle 3:00 italiane','Prenotare i voli','Passaporto valido per tutto il soggiorno'].map(n=>doveVa(v(n))).join(),'mano,stiva,prima,prima,prima')
 assert.equal(scadenza(v('Museo Ghibli: biglietti il 10 giugno alle 3:00')),'2027-06-10');assert.equal(scadenza(v('Sumo: biglietti (maggio)')),'2027-05-31');assert.equal(scadenza(v('Tour per venerdì 30 luglio')),'')
 assert.equal(scadenza(v('Assicurazione sanitaria')),'2027-06-16')
 T.pack=[v('Assicurazione sanitaria')];assert.equal(packCount(),0);T.docs=[{id:'d',name:'Polizza',filename:'x.pdf',cat:'medical'}];assert.equal(packCount(),1)
 T.resolved['val-m-'+slugV('Assicurazione sanitaria')]='1';assert.equal(packCount(),0)
 const c=()=>consigli().map(k=>k.k);meteo=[];assert.ok(c().includes('presa')&&!c().includes('crema')&&!c().includes('assicurazione'))
 meteo=[{tappa:'x',max:35,min:24,pioggia:0}];assert.ok(c().includes('crema'));T.resolved['val-n-crema']='1';assert.ok(!c().includes('crema'))
 metti('Coltellino','mano');assert.equal(doveVa(T.pack.at(-1)),'mano')
 T.pack=[v('Crema solare e cappello')];assert.equal(mancanoDi('Mare').length,4)
 // Segue il viaggio: con l'auto consiglia la patente, se l'auto sparisce propone di toglierla
 {const b=T.books,auto={id:'au',type:'car',name:'Auto',date:T.start,end:T.end};T.pack=[];T.books=[...b.filter(x=>x.type!=='car'),auto];assert.ok(c().includes('patente'));metti('Patente internazionale','prima');T.books=b.filter(x=>x.type!=='car');assert.equal(consigli()[0].togli,T.pack[0].id);T.books=b}
 // Le chiavi devono stare nella regola del server (routes/trips.ts)
 assert.ok(/^[\\w-]{1,60}$/.test('val-t-'+'a'.repeat(28)+'-'+slugV('Un nome lunghissimo, con accenti è virgole e molto altro ancora')))
 assert.ok(consigli().every(k=>doveVa({name:k.nome})===k.d),consigli().filter(k=>doveVa({name:k.nome})!==k.d).map(k=>k.nome).join())
 ;[T.pack,T.resolved,T.docs,T.activities,meteo]=prima
}
assert.ok(mapPage().includes('Osaka'))
assert.ok(docsPage().includes('Solo io'))
// "Cosa vede il gruppo" mostra solo quelli condivisi; toccato di nuovo li rimostra tutti
{
 const prima=T.docs,d=n=>({...prima[0],id:n,name:n});T.docs=[{...d('Mio segreto'),priv:true},{...d('Del gruppo'),priv:false}]
 const vede=n=>docsPage().includes(n)
 assert.ok(vede('Mio segreto')&&vede('Del gruppo'));docScope='shared';assert.ok(!vede('Mio segreto')&&vede('Del gruppo')&&vede('Mostra tutti'))
 docScope='all';T.docs=prima
}
assert.ok(tripsPage().includes('Giappone'))
// Mobile agenda, route and non-Japan trips.
assert.equal(themeFor('Islanda'),'polar')
assert.equal(themeFor('Giappone'),'fuji')
assert.equal(themeFor('Lugano'),'alps')
assert.notEqual(skyline('Firenze'),skyline('Berlino'))
assert.equal(mapped('route').filter(p=>validXY(p.xy)).length,7)
assert.equal(geo('Reykjavík').length,2)
assert.ok(!parseCoordinates('99, 14'))
assert.deepEqual(parseCoordinates('45.464, 9.18'),[45.464,9.18])
day='2027-07-20'
assert.equal(scheduleFor(day).length,4)
assert.equal(mapped('day').length,5)
assert.equal(mapped('day')[0].name,'Fushimi Inari')
assert.ok(planPage().includes('Cerimonia del tè'))
const stay=hotelAt(day)
assert.ok(mapped('day').find(p=>p.id===stay.id).approx)
stay.xy=[35.015,135.764]
assert.ok(!mapped('day').find(p=>p.id===stay.id).approx)
delete stay.xy
assert.ok(monthGrid().includes('transfer'))
assert.ok(monthGrid().includes('OUT·IN'))
assert.ok(monthGrid().includes('Kyoto'))
T.fav=['s1']
assert.ok(mapped('ideas')[0].xy)
T.fav=[]
const original=T
T=initTrip('Islanda','2027-05-01','2027-05-04')
day=T.start
assert.ok(homePage().includes('Organizza il viaggio'))
assert.ok(hero().includes('design-polar'))
T.stops=[{city:'Reykjavík',start:T.start,end:T.end,id:'ice',design:'trip'}]
assert.equal(mapped('route')[0].xy[0],geo('Reykjavik')[0])
assert.ok(stopPic(T.stops[0]).includes('design-polar'))
assert.ok(!homePage().includes('design-fuji'))
assert.ok(!homePage().includes('Osaka'))
assert.equal(mapped('day').length,0)
T=original;day=T.start;
// Controlli della beta 2.2
assert.equal(loadMode(),'month')
for(const k of ['flight','hotel','train','bus'])assert.ok(bookPage().includes('coupon-'+k))
bookFilter='train'
assert.ok(!bookingResults().includes('coupon-flight'))
assert.ok(bookingResults().includes('Nozomi'))
bookFilter='all'
T.books[0].booked=false
assert.ok(tasks().some(q=>q.kind==='pending'))
assert.ok(!homeStack().includes("KPP2JP"))
assert.ok(ticket(T.books[0]).includes('Segna come prenotato'))
T.books[0].booked=true
assert.ok(ticket(T.books[0]).includes('Segna da prenotare'))
// 2.3 · Finestre di ricerca, documenti, guida, timbri e calendario
assert.ok(!homePage().includes('Il viaggio in breve'))
assert.ok(homePage().indexOf('Guide delle città')<homePage().indexOf('Da sistemare'))
assert.equal(guessDoc('Visto 2026'),'visa')
assert.equal(guessDoc('Passaporto — test'),'id')
assert.equal(guessDoc('ASSICURAZIONE.rtf'),'medical')
assert.equal(guessDoc('Percorso di visita'),'guide')
assert.equal(guessDoc('file01.pdf'),'misc')
const p=T.docs[0];p.cat='visa';assert.equal(records()[0].cat,'visa');delete p.cat
docScope='shared';assert.ok(docList().includes('Guida del gruppo'));assert.ok(!docList().includes('Polizza viaggio'))
docScope='all';docFind='polizza';assert.ok(docList().includes('Polizza viaggio'));assert.ok(!docList().includes('Passaporto · Federico'));docFind=''
const ky=T.stops[1],placeOnly={city:'東京',start:ky.start}
assert.equal(stampFor(placeOnly).text,'東京')
assert.equal(travelStamp(ky),travelStamp({...ky}))
assert.notEqual(travelStamp(ky),travelStamp(T.stops[0]))
assert.equal(stampFor({...ky,motif:'arch'}).kind,'arch')
assert.equal(stampFor({...ky,start:T.start}).v,stampFor(ky).v)
const wikiTest=parseGuide(['Un esempio.','== Storia ==','Viaggio '.repeat(22),'== Note ==','Nota '.repeat(33)].join(String.fromCharCode(10)))
assert.equal(wikiTest.chapters.length,1)
assert.equal(wikiTest.chapters[0].title,'Storia')
const shape=()=>weekTracks('2027-07-12','2027-07-01','2027-07-31',T.stops)
const originalLine=shape();day='2027-07-17'
assert.ok(monthGrid().includes('daytile picked'))
assert.ok(monthGrid().includes(originalLine))
assert.ok(!originalLine.includes('legabbr'))
assert.equal(originalLine.replace(/<[^>]+>/g,''),'Osaka')
assert.equal((originalLine.match(/<svg/g)||[]).length,1)
assert.equal((originalLine.match(/>Osaka</g)||[]).length,1)
assert.ok(originalLine.includes("grid-column:6/8"))
assert.ok(originalLine.includes("grid-column:5/6"))
assert.equal((planPage().match(/Check-in · Namba House/g)||[]).length,1)
day=T.start
const prior=T.books
T.books=Array.from({length:100},(_,i)=>({...prior[i%prior.length],id:'test'+i,code:'CODE'+String(i).padStart(3,'0'),booked:i%4!==0}))
assert.equal((bookingResults().match(/class="coupon /g)||[]).length,100) // si parte sempre dalle schede
layoutMode='rows'
assert.equal((bookingResults().match(/class="compactRow"/g)||[]).length,100)
{
 const originalSelector=document.querySelector
 const nodes=T.books.map(b=>({dataset:{coupon:b.id},hidden:false}))
 const slot={querySelectorAll:s=>s==='.compactRow,.coupon'?nodes:[],querySelector:()=>({})}
 document.querySelector=s=>s==='#bookresults'?slot:null
 drawTickets()
 const view=wallets.get(slot)
 query.q='code087';drawTickets()
 assert.deepEqual(nodes.filter(n=>!n.hidden),[nodes[87]])
 query.q='not-a-code';drawTickets()
 assert.equal(view.empty.hidden,false)
 query.q='';query.state='pending';drawTickets()
 assert.equal(nodes.filter(n=>!n.hidden).length,25)
 assert.equal(view.empty.hidden,true)
 assert.equal(wallets.get(slot),view)
 document.querySelector=originalSelector
 query=freshQuery()
}
query.q='code087'
assert.ok(bookingResults().includes('CODE087'))
assert.equal((bookingResults().match(/class="compactRow"/g)||[]).length,1)
query=freshQuery();query.state='pending'
assert.equal((bookingResults().match(/class="compactRow"/g)||[]).length,25)
query=freshQuery();query.on='2027-07-20';query.city='Kyoto';bookFilter='hotel'
assert.ok(bookingResults().includes('Higashiyama Inn'))
assert.ok(!bookingResults().includes('Namba House'))
query=freshQuery();bookFilter='all';T.books=prior
layoutMode='cards'
assert.ok(!ticketGraphic({type:'other',name:'eSIM',date:T.start,end:T.start,dep:'',b:''}).includes('·'))
assert.equal(compact(),false)
T.books[0].files=[{name:"ALLEGATO_PRIVATO.pdf"}]
// Spese divise in parti diverse (dalla versione di prima) e rimborsi: i centesimi tornano sempre
{
 const prima=T.money
 T.money=[{id:'x',name:'Cena',value:100,cur:'EUR',rate:1,paid:true,who:0,parts:[0,1,2],paga:[[0,60],[1,40]],quote:[[0,1],[1,1],[2,1]]}]
 assert.equal(JSON.stringify(balance().slice(0,3)),'[26.66,6.67,-33.33]')
 T.saldi=[{id:'r',da:2,a:0,value:26.66,cur:'EUR',rate:1,data:T.start}]
 assert.equal(JSON.stringify(balance().slice(0,3)),'[0,6.67,-6.67]')
 assert.ok(moneyPage().includes('Rimborsi'))
 T.money=prima;T.saldi=[]
}
// Come si divide una spesa: ogni modo fa il totale, e se non torna dice cosa manca
{
 const j=x=>JSON.stringify(x),tre=[[0,1],[1,1],[2,1]]
 assert.equal(j(dividi(100,'EUR','uguale',tre).quote),'[[0,33.34],[1,33.33],[2,33.33]]')
 assert.equal(j(dividi(1000,'JPY','quote',[[0,2],[1,1],[2,0]]).quote),'[[0,667],[1,333]]')
 assert.equal(j(dividi(80,'EUR','percentuali',[[0,25],[1,75]]).quote),'[[0,20],[1,60]]')
 assert.equal(j(dividi(0.3,'EUR','importi',[[0,0.1],[1,0.2]]).quote),'[[0,0.1],[1,0.2]]')
 assert.ok(dividi(50,'EUR','importi',[[0,20],[1,20]]).no.startsWith('Mancano 10'))
 assert.equal(dividi(50,'EUR','percentuali',[[0,60],[1,60]]).no,'È di troppo il 20%')
 assert.ok(dividi(50,'EUR','uguale',[[0,0]]).no&&dividi(50,'EUR','importi',[[0,60],[1,-10]]).no)
}
// Chi deve a chi: pochi giri, i miei per primi, e alla fine sono tutti in pari
{
 assert.equal(JSON.stringify(pagamenti([10,-30,40,-20])),'[[3,0,1000],[1,2,3000],[3,2,1000]]')
 assert.equal(pagamenti([0,0]).length,0)
 const s=balance();for(const [da,a,c] of pagamenti()){s[da]+=c/100;s[a]-=c/100}
 assert.ok(s.every(v=>Math.abs(v)<.001))
}
// La pagina: la mia parte, un'altra valuta, un giorno e una categoria
{
 const prima=T.money
 T.money=[...prima,{id:'c',name:'Cena in yen',cat:'Cibo',data:T.start,value:16500,cur:'JPY',rate:165,paid:true,who:1,parts:[0,1]}]
 assert.ok(moneyPage().includes('Prima di partire')&&moneyPage().includes('16.500'))
 costMember='p0';spVal='JPY';assert.ok(moneyPage().includes('8.250')&&moneyPage().includes('I tuoi conti'))
 costMember='all';spCat='Cibo';spDay=T.start
 assert.equal((moneyPage().match(/class="sp-mov"/g)||[]).length,1)
 spReset();T.money=[];assert.ok(moneyPage().includes('Nessuna spesa')&&!/NaN|undefined|Infinity/.test(moneyPage()))
 T.money=prima
}
// Nomi con dentro del codice: si vedono come testo, non si eseguono
{
 const nome=T.members[1];T.members[1]='<img src=x onerror=1>'
 assert.ok(![homePage(),moneyPage(),bagPage(),docsPage()].join('').includes('<img src=x'))
 T.members[1]=nome
}
// Dalla mappa di un giorno si torna sempre a tutte le città
{
 const m=mapMode;mapMode='day';assert.ok(mapPage().includes('data-do="mapview:route"')&&mapPage().includes('Tutte le città'));mapMode=m
}
// Un promemoria ha la città ma non è un luogo: sta nel programma, non sulla mappa
{
 const prima=T.activities,libri=T.books,oggi=day,citta=T.stops[1].city;day='2027-07-21'
 T.books=[...libri,{id:'esim',type:'other',name:'eSIM',date:day,end:day,dep:'',arr:'',b:citta}]
 T.activities=[{id:'pp',name:'Ricordarsi il passaporto',kind:'other',date:day,time:'10:00',place:citta},{id:'pv',name:'Rinnovare il passaporto',kind:'visit',date:day,time:'10:30',place:citta},{id:'vv',name:'Posto vero',kind:'other',date:day,time:'11:00',place:citta,xy:[35,135.7]}]
 const nomi=mapped('day').map(p=>p.name)
 assert.ok(planPage().includes('Ricordarsi il passaporto')&&planPage().includes('eSIM'))
 assert.ok(nomi.includes('Posto vero')&&!nomi.some(n=>/passaporto|eSIM/.test(n)))
 T.activities=prima;T.books=libri;day=oggi
}
// Come ci arrivi: il tempo parte dal posto prima, o dall'hotel della notte; gli appunti vecchi restano interi
{
 const prima=T.activities,libri=T.books,g='2027-07-21'
 T.books=[{id:'h',type:'hotel',name:'Hotel K',b:'Kyoto',xy:[35.01,135.754],date:'2027-07-19',end:'2027-07-23',dep:'15:00',arr:'10:00'}]
 const a={id:'a',name:'Primo',kind:'visit',date:g,time:'09:00',place:'x',xy:[34.9671,135.7727],via:'Mezzi · linea Keihan'},b={id:'b',name:'Secondo',kind:'visit',date:g,time:'11:00',place:'x',xy:[34.9949,135.785],via:'A piedi'}
 T.activities=[b,a]
 assert.equal(postoPrima(a).nome,'Hotel K');assert.equal(postoPrima(b).nome,'Primo');assert.equal(postoPrima({...a,time:''}),null)
 const min=m=>minutiDi(m,a.xy,b.xy)
 assert.ok(min('A piedi')>=50&&min('A piedi')<=65&&min('Auto o taxi')<min('Mezzi')&&min('Mezzi')<min('A piedi'),[min('A piedi'),min('Mezzi')].join())
 assert.equal(inOre(60)+'|'+inOre(75)+'|'+inOre(5),'1 h|1 h 15 min|5 min')
 assert.ok(arrivo(b).includes('A piedi · circa '))
 assert.equal(leggiVia('Metro Tozai, poi Keihan').nota,'Metro Tozai, poi Keihan');assert.equal(leggiVia(a.via).nota,'linea Keihan')
 T.books.push({id:'t',type:'train',name:'',a:'Kyoto',b:'Osaka',date:g,end:g,dep:'09:30',arr:'10:15'})
 assert.equal(postoPrima(b).nome,'Osaka')
 T.activities=prima;T.books=libri
}
// Senza viaggi si vede solo l'invito a crearne uno
{
 const tutti=state.trips;state.trips=[]
 assert.ok(tripsPage().includes('Nessun viaggio'))
 state.trips=tutti
}
// 2.4 · Il calendario non esce dai limiti e conserva il giorno per viaggio.
assert.equal(weekMonday('2027-08-01'),'2027-07-26')
assert.equal(periodShift(-1,T.start,'month'),null)
assert.equal(periodShift(1,T.start,'month'),'2027-08-01')
assert.equal(periodShift(-1,T.end,'month'),'2027-07-16')
assert.equal(periodShift(1,T.end,'week'),null)
assert.equal(periodShift(-1,T.start,'week'),null)
assert.equal(periodShift(1,'2027-07-30','week'),'2027-08-02')
assert.equal(dayPlace('2027-07-19'),'Osaka → Kyoto')
assert.equal(bandCode('Kawaguchiko'),'KAW')
assert.equal(bandCode('New York'),'NY')
assert.equal(bandCode('東京'),'東京')
assert.equal((monthGrid().match(/data-do="day:/g)||[]).length,16)
day='2027-08-01';calendarMode='week'
assert.equal((monthGrid().match(/data-do="day:/g)||[]).length,7)
assert.ok(monthGrid().includes('day:2027-07-26'))
assert.ok(!monthGrid().includes('day:2027-08-02'))
assert.ok(monthGrid().includes('daytile picked'))
calendarMode='month'
assert.equal((monthGrid().match(/data-do="day:/g)||[]).length,2)
assert.ok(searchItems().some(x=>textMatch(x[0],'cerimonia te')))
assert.ok(searchItems().every(x=>!x.join(' ').includes('undefined')))
const draft=bookingDraft({files:[{id:'p1'}]},{date:T.start,end:T.start,name:'Nome',dep:'16:34',type:'hotel',url:'https://example.org',booked:'on'},'train')
assert.equal(draft.name,'Nome')
assert.equal(draft.end,plus(T.start,1))
assert.equal(draft.dep,'16:34')
assert.equal(draft.files[0].id,'p1')
assert.equal(draft.booked,true)
assert.equal(draft.url,'https://example.org')
// I fusi si ricavano dal luogo; un arrivo "prima" della partenza è il giorno dopo
assert.equal(fusoDi('mxp'),'Europe/Rome')
assert.equal(fusoDi('','Kyoto'),'Asia/Tokyo')
assert.equal(fusoDi('Paesino'),undefined)
const volo={date:'2027-07-16',dep:'11:15',zone:'Europe/Rome',toZone:'Asia/Tokyo'}
assert.equal(giornoArrivo({...volo,arr:'12:10'}),'2027-07-17')
assert.equal(giornoArrivo({...volo,arr:'23:50'}),'2027-07-16')
assert.equal(giornoArrivo({...volo,dep:'17:00',arr:'11:00',zone:'Asia/Tokyo',toZone:'America/Los_Angeles'}),'2027-07-16')
T=initTrip('Venezia','2028-02-29','2028-02-29')
day=T.start
assert.equal((monthGrid().match(/data-do="day:/g)||[]).length,1)
assert.ok(monthGrid().includes('day:2028-02-29'))
assert.equal(periodShift(1),null)
assert.equal(periodShift(-1),null)
assert.equal(periodShift(1,day,'week'),null)
T=original;day='2027-07-25';go('plan',true);calendarMode='week'
go('map')
assert.equal(mapMode,'day')
assert.equal(day,'2027-07-25')
go('book');go('plan')
assert.equal(day,'2027-07-25')
assert.equal(calendarMode,'month')
go('home')
T=initTrip('Venezia','2027-07-19','2027-07-28');go('plan')
assert.equal(day,'2027-07-19')
T=original;go('home');day=T.start
go('plan');assert.equal(day,'2027-07-25')
const swipe=(calendar,dx,dy=0)=>{
 const target={closest(){return this},isConnected:true,matches(){return calendar}};
 handlers.touchstart({target,touches:[{clientX:160,clientY:300}]});
 handlers.touchend({changedTouches:[{clientX:160+dx,clientY:300+dy}]})
}
// The address bar changes viewport height during a swipe. Refit only on width changes.
const oldFrame=requestAnimationFrame
let frames=0,frameFn
requestAnimationFrame=fn=>{frameFn=fn;return ++frames}
for(let n=0;n<100;n++){window.innerHeight=744+n;handlers.winresize()}
assert.equal(frames,0)
for(let n=0;n<12;n++){window.innerWidth=400+n;handlers.winresize()}
assert.equal(frames,1)
requestAnimationFrame=oldFrame
planResize=0
window.scrollY=0
const surface={isConnected:true,closest(){return this},matches(){return true}}
handlers.touchstart({target:surface,touches:[{clientX:140,clientY:120}]})
window.scrollY=20
handlers.touchend({changedTouches:[{clientX:50,clientY:124}]})
assert.equal(day,'2027-07-25')
swipe(true,-110,53);assert.equal(day,'2027-07-25')
swipe(true,-58,150);assert.equal(day,'2027-07-25')
swipe(true,-70);assert.equal(day,'2027-08-01')
swipe(true,80);assert.equal(day,'2027-07-25')
swipe(false,-80);assert.equal(day,'2027-07-26')
swipe(false,60);assert.equal(day,'2027-07-25')
calendarMode='week';swipe(true,-70);assert.equal(day,'2027-08-01')
swipe(true,-70);assert.equal(day,T.end)
swipe(true,-70);assert.equal(day,T.end)
go('home');day=T.start;calendarMode='month'

// Posti da un video: uno omonimo lontano non vale; se si trova solo la zona, o solo la città, lo si dice
{
 const tokyo=T.stops.find(s=>s.city==='Tokyo').xy||geo('Tokyo')
 const finta=async q=>q.startsWith('Fuunji')?[{name:'Fuunji',xy:[45,9]},{name:'Fuunji',xy:[35.6869,139.6966]}]:q.startsWith('Shibuya')?[{name:'Shibuya',xy:[35.66,139.7]}]:q==='Rotto'?Promise.reject(Error()):[]
 const r=await suMappa([{nome:'Fuunji',zona:'Shinjuku',citta:'Tokyo'},{nome:'Bar X',zona:'Shibuya',citta:'Tokyo'},{nome:'Bar Y',zona:'',citta:'Tokyo'},{nome:'Rotto',zona:'',citta:''}],finta)
 assert.deepEqual([r[0].xy,r[0].vago],[[35.6869,139.6966],false])
 assert.deepEqual([r[1].xy,r[1].vago],[[35.66,139.7],true])
 assert.deepEqual([r[2].xy,r[2].vago],[tokyo,true])
 assert.equal(r[3].xy,null)
 const m=mapMode;mapMode='ideas';assert.ok(sheetHTML().includes('data-do="video"'));mapMode=m
}

fileData=async b=>'data:application/octet-stream;base64,'+b.toString('base64');
download=(blob)=>{window.saved=blob};
modal.querySelector=()=>({disabled:false});
return portable()
})()`,sandbox);
 const text=await sandbox.window.saved.text();
 assert.ok(text.includes('data:application/octet-stream;base64,'));
 assert.ok(!/url\((?!["']?(data:|#))/.test(text.match(/<style>[\s\S]*?<\/style>/)![0]),'nella copia offline non restano file esterni');
 assert.ok(!text.includes('ALLEGATO_PRIVATO.pdf'));
 const blocks=[...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)] as RegExpMatchArray[];
 assert.equal(blocks.length,6);assert.ok(blocks[0][1].includes('"docs":[]'));
 const second={...sandbox,window:{addEventListener(){}}};
 // senza la cartina (il blocco di MapLibre), che ha bisogno di un browser vero
 vm.runInNewContext(blocks.filter(x=>!x[1].includes('MapLibre GL JS')).map(x=>x[1]).join('\n')+'\nassert.equal(T.books.length,13);assert.equal(T.docs.length,0);assert.ok(homePage().includes("KPP2JP"))',second);
});
