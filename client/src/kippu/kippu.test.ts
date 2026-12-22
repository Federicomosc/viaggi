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
const risorse={css:'kippu.css',icons:'icons.js',atlas:'atlas.js',kippu:'kippu.js'};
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
await vm.runInNewContext(read('atlas.js')+'\n'+read('icons.js')+'\n'+read('kippu.js')+`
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
assert.ok(moneyPage().includes('6540'))
assert.ok(bagPage().includes('10 di 16'))
assert.ok(mapPage().includes('Osaka'))
assert.ok(docsPage().includes('Solo io'))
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
assert.equal(compact(),true)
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
// Nomi con dentro del codice: si vedono come testo, non si eseguono
{
 const nome=T.members[1];T.members[1]='<img src=x onerror=1>'
 assert.ok(![homePage(),moneyPage(),bagPage(),docsPage()].join('').includes('<img src=x'))
 T.members[1]=nome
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

fileData=async b=>'data:application/octet-stream;base64,'+b.toString('base64');
download=(blob)=>{window.saved=blob};
modal.querySelector=()=>({disabled:false});
portable();
`,sandbox);
 const text=await sandbox.window.saved.text();
 assert.ok(text.includes('data:application/octet-stream;base64,'));
 assert.ok(!/url\((?!["']?(data:|#))/.test(text.match(/<style>[\s\S]*?<\/style>/)![0]),'nella copia offline non restano file esterni');
 assert.ok(!text.includes('ALLEGATO_PRIVATO.pdf'));
 const blocks=[...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)] as RegExpMatchArray[];
 assert.equal(blocks.length,4);assert.ok(blocks[0][1].includes('"docs":[]'));
 const second={...sandbox,window:{addEventListener(){}}};
 vm.runInNewContext(blocks.map(x=>x[1]).join('\n')+'\nassert.equal(T.books.length,13);assert.equal(T.docs.length,0);assert.ok(homePage().includes("KPP2JP"))',second);
});
