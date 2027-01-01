/// <reference types="node" />
// Prova l'interfaccia (kippu.js) senza browser, col viaggio di esempio.json: conti, orari, calendario, ricerca,
// gesti ed export in PDF. Nasce dai test di Kippu 2.4.4. Si lancia con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import * as giro from "../lib/giro.ts";
import * as tempo from "../lib/tempo.ts";
import * as controlli from "../lib/controlli.ts";
import { aperti, cose } from "../lib/piani.ts";

const qui = new URL("./", import.meta.url);
const read = (f: string) => fs.readFileSync(new URL(f, qui), "utf8");

test("l'interfaccia col viaggio di esempio", async () => {
/* eslint-disable @typescript-eslint/no-explicit-any */
const handlers: any={};
const salvati: any[]=[],schede: any[]=[];
const risorse={css:'kippu.css',icons:'icons.js',atlas:'atlas.js',valigia:'valigia.js',quest:'quest.js',guida:'guida.js',salvataggi:'salvataggi.js',piani:'piani.js',base:'base.js',biglietti:'biglietti.js',programma:'programma.js',spese:'spese.js',moduli:'moduli.js',carte:'carte.js',kippu:'kippu.js'};
const esempio=JSON.parse(read('esempio.json')),MAPPA=['base','cartina','pannello','strada','foto','viste','pezzi','schede','cerca','consigli','ricordi','offline','comandi'].map(n=>read(`mappa-${n}.js`)).join('\n');
const sandbox: any={
 console,assert,getComputedStyle:()=>({transform:'none'}),setTimeout:()=>0,clearTimeout(){},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},salvati:()=>salvati.length,handlers,requestAnimationFrame(){},
 window:{KIPPU:{tempo,controlli,aperti,cose,marchio:'<svg></svg>',giro,mappaPezzi:()=>new Promise(()=>{}),ammesso:()=>true,annullabili: () => [], creazione: () => undefined,conflitti:()=>[],bozze:()=>[],statoDi:()=>({testo:'',quante:0}),mostraPiano(){},notificheAttive:()=>false,stato:{trips:[esempio],selected:'1',theme:'light'},io:{nome:'Federico',email:'prova@example.org',foto:null},risorse,salva(t: any){salvati.push(t)},scelto(){},async atlante(){},trattieni(){},occupato:()=>false},
  addEventListener(k: string,f: any){const altro=handlers["win"+k];handlers["win"+k]=altro?(e: any)=>{altro(e);f(e)}:f},scrollTo(){},open(){const x={document:{write(){}},close(){},set location(f: any){this.testo=f},testo:null as any};schede.push(x);return x},innerWidth:390,innerHeight:844},
 document:{
  body:{append(){}},
  createElement:()=>({getContext:()=>({measureText:(t: string)=>({width:t.length*7})})}),
  querySelectorAll(){return []},addEventListener(event: string,fn: any){handlers[event]=fn},
  querySelector(){return {dataset:{},style:{setProperty(){}},classList:{add(){},remove(){}},contains:()=>false,addEventListener(){},close(){},getBoundingClientRect(){return {top:410}}}},
  documentElement:{dataset:{},style:{setProperty(){},removeProperty(){}},classList:{add(){},remove(){}},hasAttribute:()=>false,toggleAttribute(){}}
 },
 Blob,structuredClone,URL:Object.assign(class extends URL{},{createObjectURL:(b: Blob)=>b.text()}),Intl,AbortSignal,location:{pathname:'/trips/1/panoramica',href:'https://kippu.test/trips/1/panoramica',origin:'https://kippu.test'},history:{pushState(_: any,__: any,u: string){sandbox.location.pathname=u},replaceState(){}},
 fetch:async (p: any)=>({ok:true,text:()=>read(p),blob:()=>fs.readFileSync(typeof p==='string'?new URL(p,qui):new URL('.'+p.pathname.replace('/trips/1',''),qui))})
};
await vm.runInNewContext('(async()=>{'+read('quest.js')+'\n'+read('citta.js')+'\n'+read('atlas.js')+'\n'+read('icons.js')+'\n'+read('valigia.js')+'\n'+read('guida.js')+'\n'+read('salvataggi.js')+'\n'+['piani','base','biglietti','programma','spese','moduli','carte','kippu'].map(f=>read(f+'.js')).join('\n')+'\n'+MAPPA+`
// La mappa tiene a mente quello che ha calcolato finché qualcosa cambia: qui si cambia a mano
const luoghiDi=d=>{mp.versione++;return [...new Set(mpGiornata(d).voci.map(v=>v.luogo).filter(l=>l?.xy))]},citta=()=>{mp.versione++;return mpCitta()};
cercaIdee=cercaFoto=async()=>{};   // qui non c'è rete
assert.equal(tasks().length,3)
assert.equal(duration(T.books[0]),'17 h 55 min');
assert.equal(duration({date:'2027-07-16',dep:'17:00',zone:'Asia/Tokyo',end:'2027-07-16',arr:'11:00',toZone:'America/Los_Angeles'}),'10 h ');
assert.ok(!K.tempo.esiste('2027-03-28','02:15','Europe/Rome'));   // l'ora che salta con l'ora legale: il modulo la rifiuta, i conti vanno avanti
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
// La guida: capisce i nomi storpiati e legge le schede di Wikivoyage, anche con altre parentesi dentro
assert.equal(lettereDiverse('lisbonna','lisbona'),1);assert.equal(nomiSimili('Lisbonna')[0].name,'Lisbona');assert.equal(nomiSimili('Barcelona')[0].name,'Barcellona')
assert.ok(somiglia('Reikiavik','Reykjavík')&&somiglia('Porto','Porto (Portogallo)')&&!somiglia('Parigi','Madrid'))
assert.equal(parolaMeta('Estate in Portogallo 2027'),'Portogallo');assert.equal(parolaMeta('Viaggio di Natale'),'')
{
 const l=guSchede("x {{Città| nome=[[Faro (Portogallo)|Faro]] | lat=37.01 | long=-7.93 | wikidata=Q159457 | descrizione={{simbolo|unesco}} capoluogo dell'[[Algarve]]}} {{see | nome=Torre [[Belém|di Belém]] | lat= | long= | prezzo=8€ | descrizione=,<b>bella</b>. }} {{seealso|nome=no}}")
 assert.equal(l.length,2);assert.equal(JSON.stringify([l[0].nome,l[0].titolo,l[0].desc,l[0].xy,l[0].q]),JSON.stringify(['Faro','Faro (Portogallo)',"Capoluogo dell'Algarve",[37.01,-7.93],'Q159457']))
 assert.equal([l[1].tipo,l[1].nome,l[1].desc,l[1].prezzo,l[1].xy].join('|'),'vedere|Torre di Belém|Bella.|8€|')
}
assert.ok(tripsPage().includes('Prossima partenza')||tripsPage().includes('In viaggio')||tripsPage().includes('Già fatti'))
assert.ok(menuViaggi().includes('selecttrip:1')&&!menuViaggi().includes('go:plan'))
// Le attività si consigliano anche prima di aggiungere una tappa, alternate alle cose da vedere e con le foto davanti
{const veri=T.stops;T.stops=[];guMeta={stato:'ok',meta:'Portogallo',voci:[{tipo:'citta',nome:'Lisbona'},{tipo:'citta',nome:'Porto'}]};
 guPosti={stato:'ok',voci:[{tipo:'vedere',nome:'Torre',dove:'',foto:'x'},{tipo:'fare',nome:'Giro in tram',dove:''},{tipo:'mangiare',nome:'Pasteis',dove:''}]};
 assert.equal(guTappaOra().city,'Lisbona');assert.equal(guVociPosti().map(v=>v.nome).join(),'Torre,Giro in tram');assert.ok(ideeUI().includes('Quando sarà una tappa')&&ideeUI().includes('Dove andare: Portogallo')&&!ideeUI().includes('Apri la guida'));T.stops=veri;guMeta={chiave:''};guPosti={chiave:''}}
// Le idee dicono il giorno: quello in cui sei già lì vicino, se no il più libero, che non è un giorno col treno
{const veri=[T.stops,T.activities,T.books],s={id:'k',city:'Kyoto',xy:[35.0116,135.7681],start:T.start,end:days()[3]},[g0,g1,g2]=days();
 T.stops=[s];T.books=[{id:'t',type:'train',name:'Treno',a:'Osaka',b:'Kyoto',date:g0,end:g0,dep:'09:00',arr:'09:30'}];
 T.activities=[{id:'f',name:'Fushimi Inari',kind:'visit',date:g1,time:'08:00',place:'Kyoto',xy:[34.9671,135.7727]}];
 const g=xy=>{const {giorno,nota}=guGiorno({xy},s);return giorno+' '+nota};
 assert.equal(g([34.9763,135.7738]),g1+' 1,0 km da Fushimi Inari');assert.equal(g([34.9672,135.7728]),g1+' Accanto a Fushimi Inari');
 assert.equal(g([35.0394,135.7292]),g2+' Giorno ancora libero');assert.equal(g(null),g2+' Giorno ancora libero');
 assert.ok(guGiaDentro({tipo:'vedere',nome:'Santuario di Fushimi Inari-taisha'})&&!guGiaDentro({tipo:'vedere',nome:'Kinkaku-ji'})&&!guGiaDentro({tipo:'mangiare',nome:'Fushimi Inari Sushi'}));
 T.books.push({id:'h',type:'hotel',name:'Ryokan Prova',b:'Kyoto',date:g0,end:s.end,booked:false});guScheda='dormire';assert.equal(guFrase(s),'Ryokan Prova è ancora da prenotare.');guScheda='fare';assert.ok(guFrase(s).startsWith('Una cosa già in programma'));
 [T.stops,T.activities,T.books]=veri}
// Le altre città: senza quelle già nel viaggio, dalla più vicina al percorso
guMeta={stato:'ok',meta:'Giappone',voci:[{tipo:'citta',nome:'Sapporo',xy:[43.06,141.35]},{tipo:'citta',nome:T.stops[0].city,xy:[34.69,135.5]},{tipo:'citta',nome:'Nara',xy:[34.68,135.8]},{tipo:'citta',nome:'Senza posto'}]};
assert.equal(guAltre().map(v=>v.nome).join(),'Nara,Sapporo,Senza posto');assert.ok(altreUI().includes('idea:c2')&&altreUI().includes(' km da '));guMeta={chiave:''}
assert.equal(guSchede('{{Destinationlist|1={{Destinazione|nome=[[Kamakura]]}}|2={{Destinazione|nome=Giardino}}}}').map(v=>v.tipo+v.nome).join(),'cittaKamakura')
// Una guida occupata non è una guida vuota: deve dare errore, così non si ricorda "niente da vedere"
{const vera=fetch,dice=d=>{fetch=async()=>({ok:true,status:200,headers:{get(){}},json:async()=>d})};
 dice({error:{code:'cirrussearch-too-busy-error'}});let errore=false;try{await guChiedi('x',false)}catch{errore=true}assert.ok(errore);
 dice({error:{code:'missingtitle'}});assert.ok((await guChiedi('x',false)).error);fetch=vera}
// Da Wikipedia tengo i posti famosi, non le stazioni o la città stessa
{const c=[{lat:1,lon:1}];assert.equal(guNoti([{title:'Tōji-in',length:5,coordinates:c},{title:'Stazione di Kyoto',length:9,coordinates:c},{title:'Kyoto',description:'città del Giappone',length:99,coordinates:c},{title:'Kinkaku-ji',description:'tempio buddista di Kyoto',length:7,coordinates:c}]).map(x=>x.title).join(),'Kinkaku-ji,Tōji-in')}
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
 T.pack=[{...v('Libro'),done:true}];{const n=salvati(),vera=ridisegnaValigia;ridisegnaValigia=()=>{};azioneValigia('toggle','Libro',{querySelector:()=>null});assert.equal(T.pack[0].done,false);assert.equal(salvati(),n+1);ridisegnaValigia=vera}
 // Le chiavi devono stare nella regola del server (routes/trips.ts)
 assert.ok(/^[\\w-]{1,60}$/.test('val-t-'+'a'.repeat(28)+'-'+slugV('Un nome lunghissimo, con accenti è virgole e molto altro ancora')))
 assert.ok(consigli().every(k=>doveVa({name:k.nome})===k.d),consigli().filter(k=>doveVa({name:k.nome})!==k.d).map(k=>k.nome).join())
 ;[T.pack,T.resolved,T.docs,T.activities,meteo]=prima
}
assert.ok(mapPage().includes('id="mp-posto"'))
// Aeroporti: dalla sigla si sanno città (in italiano), fuso e posizione, anche per quelli fuori dagli elenchi scritti a mano
assert.equal(fusoDi('YVR',''),undefined);AEROPORTI={YVR:['Vancouver','America/Vancouver',49.19,-123.18],LIN:['Milan','Europe/Rome',45.45,9.28]}
assert.equal(fusoDi('yvr',''),'America/Vancouver');assert.equal(cittaDi('lin'),'Milano');assert.equal(cittaDi('constructor')+cittaDi('XXX'),'');assert.equal(geo('YVR').join(),'49.19,-123.18');assert.equal(siglaDi('YVR').join(),'YVR,America/Vancouver')
// Calendario: ogni cosa ha un inizio prima della fine; le ore sono quelle del posto
{
 const l=impegni();assert.equal(l.length,T.books.length+T.activities.length);
 assert.ok(l.every(e=>e.dal?e.dal<e.al:e.inizio<e.fine));
 const v=l.find(e=>e.id===T.books[0].id);assert.equal(v.fine-v.inizio,(17*60+55)*60000);
 const a=T.activities.find(a=>a.time&&a.date>T.books[0].end);assert.equal(l.find(e=>e.tabella==='activities'&&e.id===a.id).inizio,instant(a.date,a.time,'Asia/Tokyo'));
 assert.equal(impegni(T.books[0]).length,1)
}
assert.ok(docsPage().includes('Solo io'))
// "Cosa vede il gruppo" mostra solo quelli condivisi; toccato di nuovo li rimostra tutti
{
 const prima=T.docs,d=n=>({...prima[0],id:n,name:n});T.docs=[{...d('Mio segreto'),priv:true},{...d('Del gruppo'),priv:false}]
 const vede=n=>docsPage().includes(n)
 assert.ok(vede('Mio segreto')&&vede('Del gruppo'));docScope='shared';assert.ok(!vede('Mio segreto')&&vede('Del gruppo'))
 docScope='all';T.docs=prima
}
assert.ok(tripsPage().includes('Giappone'))
// Mobile agenda, route and non-Japan trips.
assert.equal(themeFor('Islanda'),'polar')
assert.equal(themeFor('Giappone'),'fuji')
assert.equal(themeFor('Lugano'),'alps')
assert.notEqual(skyline('Firenze'),skyline('Berlino'))
assert.equal(citta().filter(p=>validXY(p.xy)).length,7)
assert.equal(geo('Reykjavík').length,2)
assert.ok(!parseCoordinates('99, 14'))
assert.deepEqual(parseCoordinates('45.464, 9.18'),[45.464,9.18])
day='2027-07-20'
assert.equal(scheduleFor(day).length,4)
assert.equal(luoghiDi(day).length,4)
assert.equal(luoghiDi(day)[0].nome,'Fushimi Inari')
assert.ok(planPage().includes('Cerimonia del tè'))
const stay=hotelAt(day)
luoghiDi(day);assert.ok(mpGiornata(day).rientro.vago)
stay.xy=[35.015,135.764]
luoghiDi(day);assert.ok(!mpGiornata(day).rientro.vago)
delete stay.xy
assert.ok(monthGrid().includes('transfer'))
assert.ok(monthGrid().includes('OUT·IN'))
assert.ok(monthGrid().includes('Kyoto'))
T.fav=['s1']
mp.versione++;assert.ok([...mpLuoghi().values()].find(l=>l.idee.some(i=>i.favorite==='s1')).xy)
T.fav=[]
const original=T
T=initTrip('Islanda','2027-05-01','2027-05-04')
day=T.start
assert.ok(homePage().includes('Hai già prenotato?')&&homePage().includes('id="idee"'))
assert.ok(hero().includes('design-polar'))
T.stops=[{city:'Reykjavík',start:T.start,end:T.end,id:'ice',design:'trip'}]
assert.equal(citta()[0].xy[0],geo('Reykjavik')[0])
assert.ok(stopPic(T.stops[0]).includes('design-polar'))
assert.ok(!homePage().includes('design-fuji'))
assert.ok(!homePage().includes('Osaka'))
assert.equal(luoghiDi(day).length,0)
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
assert.ok(/role="switch" aria-checked="false"/.test(ticket(T.books[0],true))); assert.ok(!/role="switch"/.test(ticket(T.books[0])),"nell'elenco lo stato si legge e basta")   // il nome resta lo stesso, cambia solo lo stato
T.books[0].booked=true
assert.ok(/role="switch" aria-checked="true"/.test(ticket(T.books[0],true)))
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
assert.equal((bookingResults().match(/class="coupon /g)||[]).length,100)
{
 const originalSelector=document.querySelector
 const nodes=T.books.map(b=>({dataset:{coupon:b.id},hidden:false}))
 const slot={querySelectorAll:s=>s==='.coupon'?nodes:[],querySelector:()=>({dataset:{}})}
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
assert.equal((bookingResults().match(/class="coupon /g)||[]).length,1)
query=freshQuery();query.state='pending'
assert.equal((bookingResults().match(/class="coupon /g)||[]).length,25)
query=freshQuery();query.on='2027-07-20';query.city='Kyoto';bookFilter='hotel'
assert.ok(bookingResults().includes('Higashiyama Inn'))
assert.ok(!bookingResults().includes('Namba House'))
query=freshQuery();bookFilter='all';T.books=prior
assert.ok(!ticketGraphic({type:'other',name:'eSIM',date:T.start,end:T.start,dep:'',b:''}).includes('·'))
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
// Un museo in programma, col biglietto e tra le idee, è un luogo solo; una cosa saltata esce dalla giornata, dalla mappa e dal prossimo impegno
{
 const [a,b,i]=[T.activities,T.books,T.ideas],d='2027-07-21',xy=[35.03,135.76];
 T.activities=[{id:'m1',name:'Museo Prova',kind:'visit',date:d,time:'10:00',until:'12:00',place:'Museo Prova',xy,via:''},{id:'m2',name:'Giardino Prova',kind:'visit',date:d,time:'12:10',until:'13:00',place:'Giardino Prova',xy:[34.95,135.8],via:'A piedi'}];
 T.ideas=[...i,{id:'q1',name:'Museo Prova',place:'Kyoto',xy:[35.0301,135.7601]}];T.books=[...b,{id:'bm',type:'other',name:'Museo Prova',date:d,end:d,dep:'10:00',arr:'',b:'Kyoto',code:'X1',status:'paid'}];
 mp.versione++;const l=[...mpLuoghi().values()].filter(l=>l.nome==='Museo Prova');
 assert.equal(l.length,1);assert.equal([l[0].attivita.length,l[0].libri.length,l[0].idee.length].join(),'1,1,1');
 assert.ok(mpProblemi(d).some(p=>p.tipo==='poco-tempo'));           // dieci chilometri a piedi in dieci minuti
 assert.equal(eventiDi(d).filter(e=>e.nome.includes('Giardino')).length,1);
 T.resolved['val-mp-x-am2']='1';mp.versione++;
 assert.equal(eventiDi(d).filter(e=>e.nome.includes('Giardino')).length,0);assert.ok(!mpProblemi(d).some(p=>p.tipo==='poco-tempo'));
 day=d;assert.ok(planPage().includes('Saltata'));
 delete T.resolved['val-mp-x-am2'];[T.activities,T.books,T.ideas]=[a,b,i];mp.versione++
}
// La giornata: ogni cosa ha la sua forma, e le prenotazioni non si ripetono accanto alle attività
{
 const prima=T.activities,libri=T.books,oggi=day,citta=T.stops[1].city;day='2027-07-21'
 const att=(id,time,until,name,kind='other',place=citta,xy=null)=>({id,date:day,time,until,name,kind,place,xy})
 T.books=[{id:'h',type:'hotel',name:'Hotel Prova',b:citta,date:day,dep:'16:00',end:'2027-07-22',arr:'11:00'},{id:'n',type:'hotel',name:'Da fare',b:citta,date:day,dep:'17:00',end:'2027-07-22',arr:'10:00',booked:false}]
 T.activities=[att('s','06:05','08:20','Scalo a Taipei Taoyuan (T2)'),att('v','08:20','12:10','BR132 Taipei → Osaka Kansai'),att('d','12:10','13:15','Immigrazione e dogana con il QR di Visit Japan Web, ICOCA e contanti'),
  att('b','14:20','','Hotel: lasciare le valigie (check-in dalle 15)'),att('m','15:00','16:30','Mercato Kuromon: spiedini di wagyu e capesante','food','Mercato Kuromon, '+citta,[34.665,135.507]),att('r','16:30','','Check-in e riposo'),att('c','18:00','','Cena da Marco','food',citta,[34.6,135.5])]
 const g=giornata(day),e=Object.fromEntries(g.map(a=>[a.id,aspetto(a)]))
 assert.equal(g.map(a=>a.id).join(),'v,d,b,m,r,n,c')   // lo scalo sta nel volo, il check-in prenotato nelle attività; quello da prenotare resta
 assert.equal([e.v.da,e.v.a,e.v.sigle,e.v.dettaglio].join('|'),'TPE|KIX|BR|BR132 · 2 h 50 · Scalo dalle 06:05')
 assert.equal([e.d.titolo,...e.d.cose].join('|'),'Immigrazione e dogana|QR di Visit Japan Web|ICOCA|Contanti')
 assert.equal([e.b.titolo,e.b.dettaglio].join('|'),'Hotel Prova|Valigie ora · camera dalle 16:00')
 assert.equal([e.m.titolo,e.m.dettaglio,e.m.posto.nome].join('|'),'Mercato Kuromon|Spiedini di wagyu · capesante|Mercato Kuromon')
 assert.equal([e.r.tipo,e.c.posto].join('|'),'riposo|')   // a Wikipedia vanno solo nomi di posti, non i titoli scritti dalle persone
 assert.equal(nomiPosto('Mercato Nishiki').join('|'),'Mercato Nishiki|Nishiki Market')
 assert.ok(planPage().includes('Da prenotare'))
 const vedi=(name,altro={})=>{const x=aspetto({...att('x','07:50','',name),...altro});return [x.tipo,x.mezzo,x.titolo,x.dettaglio].join('|')}
 assert.equal(vedi('Treno Haruka fino all’aeroporto del Kansai (circa 1 ora e 20: controllare l’orario)'),'treno|Treno Haruka|Aeroporto del Kansai|Circa 1 ora e 20 · Controllare l’orario')
 assert.equal(vedi('Ritiro valigie e Narita Express fino a Narita T2'),'treno|Narita Express|Narita T2|Ritiro valigie')
 assert.equal(vedi('Ritiro dell’auto all’aeroporto del Kansai (TBC Rent A Car): chiedere la carta ETC'),'auto||Ritiro auto|Aeroporto del Kansai · TBC Rent A Car · Chiedere la carta ETC')
 assert.equal(vedi('In auto verso Shimoda (circa 2 ore e mezza)'),'auto||Shimoda|Circa 2 ore e mezza')
 assert.equal(vedi('Check-in al tempio Komyoin (solo 15:00–17:00), cena inclusa',{libro:T.books[0],time:'17:00'}),'hotel||Hotel Prova|Solo 15:00–17:00 · Cena inclusa')
 // Il check-out si legge prima della partenza, e le cose da prenotare alla stessa ora stanno insieme
 T.books=[{id:'h',type:'hotel',name:'Hotel Prova',b:citta,date:'2027-07-20',dep:'15:00',end:day,arr:'11:00'},...['p','q'].map(id=>({id,type:'other',name:id,b:'',date:day,dep:'08:00',end:day,arr:'',booked:false}))]
 T.activities=[att('t','07:15','','Metro Karasuma fino alla stazione di Kyoto, con le valigie')]
 assert.equal(giornata(day).map(a=>a.id).join(),'h,t,p')
 assert.equal(giornata(day)[2].insieme.map(a=>a.id).join(),'p,q')
 // Dove si dorme è il capolinea della giornata, con la notte giusta; il giorno del check-out non c'è più
 day='2027-07-20';assert.ok(planPage().indexOf('Una notte')>planPage().indexOf('agendaAdd')&&planPage().includes('Stanotte'))
 day='2027-07-21';assert.ok(!planPage().includes('Stanotte'))
 T.activities=prima;T.books=libri;day=oggi
}
// Un documento si collega al biglietto e torna indietro: il file resta uno solo
{
 const docs=T.docs,b=T.books[0],files=b.files,d=docs[0],vero=details,avviso=toast;details=toast=()=>{};
 b.files=[];collega(b,d);
 assert.ok(!T.docs.some(x=>x.id===d.id)&&b.files[0].id===d.id&&!b.files[0].priv)
 assert.equal(records().filter(x=>x.id===d.id).length,1)
 scollega(b.files);b.files=[];
 assert.equal(T.docs.length,docs.length)
 T.docs=docs;b.files=files;details=vero;toast=avviso
}
// Il PDF: tutti i giorni, le tappe e le prenotazioni, senza pulsanti, codici o note private
{
 const era=T.books[0].note;T.books[0].note='NOTA_PRIVATA'
 const pdf=documento();T.books[0].note=era
 assert.ok(T.stops.every(s=>pdf.includes('<h2>'+esc(s.city)+'</h2>'))&&pdf.includes('lb-mappa'))
 assert.ok(!/<button|data-do|data-foto|NOTA_PRIVATA/.test(pdf))
 assert.equal(pdf.split('class="pd-giorno"').length-1,days().length)
 assert.ok(T.books.every(b=>pdf.includes(esc(b.name))&&(!b.code||!pdf.includes(b.code))))
 assert.ok(T.activities.every(a=>!a.reserve||!pdf.includes(a.reserve)))
}
// Dove controllare: il sito della prenotazione, e mai i codici che possono stare nel link
{
 const vedi=b=>sitiDi({type:'hotel',name:'X',number:'',note:'',url:'',...b}).map(x=>(x.nome||'-')+' '+x.url).join('|')
 assert.equal(vedi({note:'Booking · arrivo 16:00',url:'https://secure.booking.com/mytrips.html?pin=99'}),'Booking.com https://secure.booking.com/mytrips.html')
 assert.equal(vedi({url:'https://hotel.it/r/12345678?pin=99'}),'- https://hotel.it/')
 assert.equal(vedi({type:'flight',name:'BR96 + BR132'}),'EVA Air https://www.evaair.com/')
 assert.equal(vedi({booked:false,url:'https://museo.it/en/?a=1'}),'- https://museo.it/en/?a=1')
 assert.equal(vedi({url:'javascript:alert(1)'}),'')
}
// Un promemoria ha la città ma non è un luogo: sta nel programma, non sulla mappa
{
 const prima=T.activities,libri=T.books,oggi=day,citta=T.stops[1].city;day='2027-07-21'
 T.books=[...libri,{id:'esim',type:'other',name:'eSIM',date:day,end:day,dep:'',arr:'',b:citta}]
 T.activities=[{id:'pp',name:'Ricordarsi il passaporto',kind:'other',date:day,time:'10:00',place:citta},{id:'pv',name:'Rinnovare il passaporto',kind:'visit',date:day,time:'10:30',place:citta},{id:'vv',name:'Posto vero',kind:'other',date:day,time:'11:00',place:citta,xy:[35,135.7]}]
 const nomi=luoghiDi(day).map(l=>l.nome)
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
 assert.ok(tripsPage().includes('Crea il tuo primo viaggio'))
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
calendarMode='month';assert.equal((monthGrid().match(/data-do="day:/g)||[]).length,16)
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
T=original;day='2027-07-25';go('plan',true);calendarMode='month'
go('map')
assert.equal(day,'2027-07-25')
go('book');go('plan')
assert.equal(day,'2027-07-25')
assert.equal(calendarMode,'week')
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
 mp.vista='idee';mp.versione++;assert.ok(MP_PEZZI.idee().corpo.includes('data-do="video"'));mp.vista='viaggio'
}

// Il PDF si apre da solo in una scheda, con lo stile e le immagini già dentro
fileData=async b=>'data:application/octet-stream;base64,'+b.toString('base64');
inJpeg=async u=>u;toast=()=>{};
await exportPlan()
await exportPlan(T.books[0])
})()`,sandbox);
 assert.equal(schede.length,2);
 for(const x of schede){
  const text=await x.testo;
  assert.ok(!/url\((?!["']?(data:|#))/.test(text.match(/<style>[\s\S]*?<\/style>/)![0]),'nel PDF non restano file esterni');
  assert.ok(!text.includes('ALLEGATO_PRIVATO.pdf'));
 }
});
