/* La mappa, 1 · Che cosa c'è da mostrare: i luoghi del viaggio, ognuno una volta sola, le giornate con i loro stati, le preferenze.
   Non disegna niente: lo fanno mappa-cartina.js (la cartina), mappa-pannello.js (il pannello) e mappa-viste.js (le sei viste).
   Le fotografie le mette mappa-foto.js. Questi file si caricano la prima volta che serve una mappa (K.mappa in main.ts) e usano le funzioni di kippu.js.
   Nel database non c'è niente di nuovo: stati, priorità e note stanno in T.resolved, con chiavi "val-mp-…" */

// ---- Dove sei nella mappa. Resta com'è quando passi alle altre pagine
const mp={vista:'viaggio',giorno:'',scelto:null,citta:'',altezza:1,cerca:null,versione:0,viaggio:''};
const MP_VISTE={viaggio:['Viaggio','Route','Tutte le città e gli spostamenti'],giorno:['Giorno','CalendarDays','La giornata, in ordine'],adesso:['Adesso','Navigation','Dove andare e quando partire'],esplora:['Esplora','Compass','Che cosa c’è intorno'],idee:['Idee','Bookmark','I posti da non perdere'],mia:['La mia mappa','SlidersHorizontal','Scegli tu che cosa si vede']};

// ---- Che giorno e che ora sono. «Prova una giornata» (Adesso, prima di partire) fa finta che sia un giorno del viaggio: non scrive niente
const mpOggi=()=>mp.prova?.d||during(),mpAdessoMs=()=>mp.prova?mp.prova.ms:Date.now();

// ---- Preferenze: su questo dispositivo, uguali per tutti i viaggi
const MP_LIVELLI={
 Organizzazione:{attivita:'Attività',hotel:'Hotel',biglietti:'Biglietti',prenotazioni:'Prenotazioni',idee:'Idee',note:'Note'},
 Trasporti:{aeroporti:'Aeroporti',stazioni:'Stazioni',spostamenti:'Spostamenti programmati',piedi:'Percorsi a piedi',metro:'Metropolitana e treni'},
 Informazioni:{visitati:'Luoghi visitati',poi:'Punti di interesse',servizi:'Servizi utili',meteo:'Meteo'},
};
const MP_CARTE={standard:'Standard',chiara:'Chiara',scura:'Scura',satellite:'Satellite',semplice:'Semplificata'};
const MP_SCELTE={densita:{poche:'Pochi',normale:'Automatico',tante:'Tanti'},testo:{piccolo:'Piccoli',normale:'Normali',grande:'Grandi'},linee:{leggere:'Leggere',normali:'Normali',forti:'Forti'}};
const MP_DI_SERIE={carta:'standard',tre:false,mezzo:'Mezzi',foto:'normale',nomi:1,numeri:1,tempi:1,calmo:0,densita:'normale',testo:'normale',linee:'normali',livelli:{attivita:1,hotel:1,biglietti:1,prenotazioni:1,idee:0,note:1,aeroporti:1,stazioni:1,spostamenti:1,piedi:1,metro:0,visitati:1,poi:0,servizi:0,meteo:1}};
let mpPref;
function mpPreferenze(){
 if(mpPref)return mpPref;
 let s={};try{s=JSON.parse(localStorage.getItem('kippu-mappa'))||{}}catch{}
 return mpPref={...MP_DI_SERIE,...s,livelli:{...MP_DI_SERIE.livelli,...s.livelli}}
}
function mpPreferisci(cambi){
 mpPref={...mpPreferenze(),...cambi};K.ricorda('kippu-mappa',JSON.stringify(mpPref))
}
const mpLivello=k=>mp.vista!=='mia'||!!mpPreferenze().livelli[k];

// ---- I segni del gruppo: stati, priorità, note. Chiavi: val-mp-<cosa>-<lettera della tabella><id>
const mpSegno=k=>T.resolved['val-mp-'+k];
function mpSegna(k,v,detto='',ridisegna=true){
 if(v==null||v==='')delete T.resolved['val-mp-'+k];else T.resolved['val-mp-'+k]=typeof v==='string'?v:JSON.stringify(v);
 save(detto,true,ridisegna)
}
const mpLeggi=k=>{try{return JSON.parse(mpSegno(k)||'{}')||{}}catch{return {}}};
const mpTutti=c=>Object.keys(T.resolved).filter(k=>k.startsWith('val-mp-'+c+'-')).map(k=>[k.slice(7),T.resolved[k]]);
const mpNote=()=>mpTutti('n').flatMap(([k,v])=>{try{const n=JSON.parse(v);return n.t?[{id:k,testo:String(n.t),xy:validXY(n.xy)?n.xy:null,luogo:n.l,d:n.d}]:[]}catch{return []}});

// ---- I luoghi: ognuno una volta sola. Un museo nel programma, col biglietto e tra le idee, è un segnaposto solo con dentro tutto
const mpTrasporto=b=>b.type==='flight'?'aeroporto':'stazione';
const MP_ICONE={citta:'MapPin',attivita:'MapPin',ristorante:'Utensils',hotel:'BedDouble',biglietto:'Ticket',prenotazione:'CalendarCheck2',idea:'Bookmark',aeroporto:'Plane',stazione:'TrainFront',nota:'PenLine',trovato:'MapPin'};
let mpMemoria={};
const mpUnaVolta=(k,fn)=>{
 if(mpMemoria.v!==mp.versione||mpMemoria.t!==T)mpMemoria={v:mp.versione,t:T,m:new Map()};
 if(!mpMemoria.m.has(k))mpMemoria.m.set(k,fn());
 return mpMemoria.m.get(k)
};
// Il capo di uno spostamento: aeroporto o stazione, con la posizione se la conosco
function mpCapo(b,parte){
 const nome=(parte?b.a:b.b)||'',sigla=parte?b.from:b.to,tappa=T.stops.find(s=>clean(s.city)===clean(nome));
 const preciso=geo(sigla)||(b.type!=='flight'||!sigla?geo(nome):null),xy=preciso||stopXY(tappa);
 return {nome:b.type==='flight'?(cittaDi(sigla)||nome||sigla):nome,sigla:b.type==='flight'?sigla||'':'',xy:validXY(xy)?xy:null,vago:!geo(sigla)}
}
const mpLuoghi=()=>mpUnaVolta('luoghi',()=>{
 const tutti=new Map(),perNome=new Map(),griglia=new Map();
 const casella=xy=>[Math.floor(xy[0]*500),Math.floor(xy[1]*500)];
 // Stesso nome a meno di 400 m, o un nome dentro l'altro a meno di 80: è lo stesso posto. Se di uno si sa solo la città, basta il nome
 const gia=(nome,xy,vago)=>{
  const n=clean(nome);
  if(!validXY(xy))return (perNome.get(n)||[]).find(l=>!l.xy)||null;
  const pari=(perNome.get(n)||[]).find(l=>l.xy&&distance(l.xy,xy)<(vago||l.vago?60:.4));if(pari)return pari;
  if(n.length<4)return null;
  const [x,y]=casella(xy);
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const l of griglia.get((x+i)+','+(y+j))||[])if(distance(l.xy,xy)<.08&&(clean(l.nome).includes(n)||n.includes(clean(l.nome)))&&clean(l.nome).length>3)return l;
  return null
 };
 const metti=(id,tipo,nome,xy,altro={})=>{
  let l=gia(nome,xy,altro.vago);const metti1=(m,k)=>{const q=m.get(k);q?q.push(l):m.set(k,[l])},inGriglia=()=>metti1(griglia,casella(l.xy).join());
  if(!l){
   l={id,tipo,nome,xy:validXY(xy)?xy:null,attivita:[],libri:[],idee:[],vago:false,dove:'',...altro};tutti.set(id,l);
   metti1(perNome,clean(nome));
   if(l.xy)inGriglia()
  }else if(!altro.vago&&validXY(xy)&&(l.vago||!l.xy)){l.xy=xy;l.vago=false;inGriglia()}
  return l
 };
 for(const b of T.books){
  if(isTransport(b))for(const parte of [true,false]){
   const c=mpCapo(b,parte);if(!c.nome&&!c.sigla)continue;
   const l=metti('g-'+slugV(c.sigla||b.type+'-'+c.nome),mpTrasporto(b),c.sigla?'Aeroporto '+c.sigla:b.type==='train'&&!/staz|station/i.test(c.nome)?'Stazione di '+c.nome:c.nome,c.xy,{dove:c.nome,vago:c.vago,capo:true});
   l.libri.push(b)
  }else if(b.type==='hotel'){
   const xy=b.xy||geo(b.name)||geo(b.b)||stopXY(T.stops.find(s=>clean(s.city)===clean(b.b)));
   metti('b'+b.id,'hotel',b.name,xy,{dove:[b.area,b.b].filter(Boolean).join(' · '),vago:!validXY(b.xy)&&!geo(b.name)}).libri.push(b)
  }else{
   const xy=geo(b.name)||geo(b.b)||stopXY(T.stops.find(s=>clean(s.city)===clean(b.b)));
   metti('b'+b.id,isBooked(b)?'biglietto':'prenotazione',b.name,xy,{dove:b.b||'',vago:!geo(b.name)}).libri.push(b)
  }
 }
 for(const a of T.activities){
  const xy=postoDi(a),l=metti('a'+a.id,a.kind==='food'?'ristorante':'attivita',a.xy&&a.place&&!T.stops.some(s=>s.city===a.place)&&postoFoto(a)?postoFoto(a).nome:a.name,xy,{dove:a.place||''});
  l.attivita.push(a)
 }
 allIdeas().forEach((x,i)=>{
  const xy=x.xy||geo(x.name)||geo(x.place),l=metti(x.favorite?'f'+x.favorite:'i'+x.id,'idea',x.name,xy,{dove:x.place||'',vago:!x.xy&&!geo(x.name)});
  l.idee.push({...x,i})
 });
 const oggi=oggiLi();
 for(const l of tutti.values()){
  l.visitato=mpVisitato(l,oggi);
  const n=l.idee[0]||l.attivita.find(a=>a.thumb);if(n?.thumb)l.thumb=n.thumb;if(n?.wiki)l.wiki=n.wiki
 }
 return tutti
});
// Anche una città è un luogo: la stessa scheda, con un'altra faccia
const mpLuogo=id=>{
 if(id?.[0]==='s'){const c=mpCitta().find(c=>'s'+c.s.id===id);return c?{id,tipo:'citta',nome:c.s.city,xy:c.xy,s:c.s,n:c.n,c}:null}
 if(id?.startsWith('n-')){const n=mpNote().find(n=>n.id===id);return n?{...n,nota:true,nome:n.testo}:null}
 return mpTrovati().find(l=>l.id===id)||mpLuoghi().get(id)||null   // prima i trovati: hanno anche orari e contatti
};
const mpLuogoDi=(c,id)=>mpUnaVolta('di-'+c,()=>new Map([...mpLuoghi().values()].flatMap(l=>l[c].map(x=>[x.id,l])))).get(id);
// Visitato: l'ha detto qualcuno, oppure l'attività è segnata come fatta o il suo giorno è passato
function mpVisitato(l,oggi=oggiLi()){
 const s=mpSegno('v-'+l.id);if(s)return s!=='0';
 return l.attivita.some(a=>mpSegno('f-a'+a.id)==='1'||a.date<oggi&&!mpSegno('x-a'+a.id)&&!!l.xy)
}
// Priorità, categoria, durata, costo e voto scelti dal gruppo. Arrivano anche dai telefoni degli altri: passa solo quello che ha senso
const mpIdea=x=>{
 if(x.favorite)return {};const {p,k,d,c,v}=mpLeggi('i-i'+x.id),n=(q,a,b)=>typeof q!=='object'&&q!==''&&+q>=a&&+q<=b?+q:undefined,out={p:Object.hasOwn(MP_PRIORITA,p)?p:undefined,k:Object.hasOwn(MP_CATEGORIE,k)?k:undefined,d:n(d,5,720),c:n(c,0,99999),v:n(v,1,5)&&Math.round(v)};
 for(const q in out)out[q]===undefined&&delete out[q];return out
};

// ---- Una giornata: le righe del Programma con posizione, istanti e stato
const mpFacoltativa=a=>!a.booking&&!!mpSegno('o-a'+a.id),mpAnnullata=a=>!a.booking&&!!mpSegno('x-a'+a.id);
const mpGiornata=d=>mpUnaVolta('giorno'+d,()=>{
 const diChi=r=>r.ref+(siEsce(r)?':esce':''),eventi=new Map(eventiDi(d).map(e=>[e.id,e])),voci=[];
 for(const r of giornata(d).flatMap(r=>r.insieme||[r])){
  const b=r.booking?get('books',r.id):r.libro,mezzo=!!r.booking&&isTransport(b),e=eventi.get(diChi(r))||{},x=aspetto(r);
  // Il giorno dell'arrivo di un viaggio notturno: conta solo dove si arriva
  const soloArrivo=mezzo&&b.end!==b.date&&d===b.end,da=mezzo?mpCapo(b,true):null,a=mezzo?mpCapo(b,false):null;
  const l=mezzo?mpLuoghi().get('g-'+slugV(((soloArrivo?a:da).sigla)||b.type+'-'+(soloArrivo?a:da).nome)):r.booking?mpLuogoDi('libri',b.id):mpLuogoDi('attivita',r.id);
  // Il passaporto, la eSIM, il riposo hanno la città ma non sono luoghi: restano nell'elenco e non sulla cartina
  const posto=mezzo||(r.booking?b.type==='hotel'||!l?.vago:eUnLuogo({...r,xy:postoDi(r)}));
  const v={id:r.booking?r.ref+(d===b.end&&b.end!==b.date?':fine':''):'a'+r.id,r,b,ref:r.ref,nome:mezzo||r.booking&&b.type==='hotel'?r.name:x.titolo||r.name,x,luogo:posto?l||null:null,xy:posto&&l?.xy||null,vago:!!l?.vago,
   inizio:e.inizio,fine:e.fine,stimata:!!e.stimata,mezzo,arrivo:mezzo?a.xy:null,da,a,soloArrivo,
   fissa:!!(r.booking||r.libro||r.reserve),limite:!!(e.limite||e.finestra),facoltativa:mpFacoltativa(r),annullata:mpAnnullata(r),fatta:!r.booking&&mpSegno('f-a'+r.id)==='1',icona:r.booking&&b.type==='hotel'?'BedDouble':x.icona};
  if(soloArrivo){v.inizio=v.fine=instant(b.end,b.arr,b.senzaFuso?undefined:b.toZone);v.xy=a.xy}
  voci.push(v)
 }
 const casa=h=>{const l=h&&mpLuogoDi('libri',h.id);return l?{nome:h.name,xy:l.xy,vago:l.vago,luogo:l,b:h}:null};
 return {d,voci,partenza:d>T.start?casa(hotelAt(plus(d,-1))):null,rientro:casa(hotelAt(d))}
});
// Che genere di cosa è: decide la forma della riga e del segnaposto. Una pratica (dogana, valigie, documenti) non è un luogo che manca
const mpGenere=v=>{const t=v.x?.tipo;return v.mezzo||t==='volo'||t==='treno'||t==='auto'?'mezzo':t==='hotel'?'hotel':t==='carte'||t==='foglio'?'pratica':t==='riposo'?'pausa':v.r.kind==='food'?'pasto':v.r.kind==='other'&&!v.luogo?.xy?'pratica':'visita'};
// La strada da un posto all'altro scritta come attività («In auto a Nara», «Treno per Himeji»): non è un posto, è il tratto che ci arriva
const mpVia=v=>!v.r.booking&&!!(v.x?.strada||v.x?.tipo==='treno');
const mpInCasa=(g,v)=>mpGenere(v)==='hotel'&&!!v.xy&&[g.partenza,g.rientro].some(c=>c?.xy&&distance(c.xy,v.xy)<.1);
// Che cosa non prende un numero sulla cartina: i mezzi, la strada e quello che si fa nel proprio hotel, che ha già il suo segno
const mpSenzaNumero=(g,v)=>!!v.mezzo||mpVia(v)||mpInCasa(g,v)||v.b?.type==='hotel'&&!!v.r.booking;
// Errore: qualcosa si accavalla a una prenotazione o a un volo, o a una prenotazione non si arriva in tempo. Tutto il resto è un consiglio.
// Il segno va solo sulla cosa da spostare, non su tutte quelle che le stanno intorno
const mpSegnali=d=>mpUnaVolta('segnali'+d+mpStradeVersione,()=>{
 const voci=new Map(mpGiornata(d).voci.map(v=>[v.id,v])),errori=[],consigli=[],dura=v=>v.fissa||v.x?.tipo==='volo';let gravi=[];
 for(const p of mpProblemi(d)){
  const [a,b]=p.ids.map(i=>voci.get(i)),x={...p,a,b};
  if(p.tipo==='accavallate'?dura(a)||dura(b):p.tipo==='poco-tempo'&&b.fissa&&(p.minuti>=10||a.fissa))gravi.push({...x,sposta:!a.fissa?a:b});else consigli.push({...x,sposta:null})
 }
 // Una prenotazione che ne copre tre o più (un treno con la data sbagliata) è un problema solo, ed è il suo
 for(const v of voci.values()){const sue=gravi.filter(p=>p.tipo==='accavallate'&&(p.a===v||p.b===v));if(!v.fissa||sue.length<3)continue;errori.push({...sue[0],a:v,b:v,sposta:v,altre:sue.length});gravi=gravi.filter(p=>p.a!==v&&p.b!==v)}
 errori.push(...gravi);return {errori,consigli}
});
// Lo stato di ogni voce, adesso. Un conflitto resta scritto anche se la voce è la prossima
function mpStati(d,ora=mpAdessoMs()){
 const {voci}=mpGiornata(d),guai=mpProblemi(d),conflitto=new Set(mpSegnali(d).errori.map(p=>p.sposta.id));
 return {stati:K.giro.stati(voci,ora,conflitto),conflitto,guai}
}
const MP_STATI={fatta:'Completata',adesso:'In corso',prossima:'Prossima',futura:'',facoltativa:'Facoltativa',conflitto:'Da controllare',annullata:'Annullata'};
// I minuti tra due posti: quelli veri se la strada è già stata chiesta, se no una stima dalla distanza
function mpMinuti(p,q,mezzo){
 const m=mezzo||mpMezzo(p,q),s=mpStradaPronta(p,q,m);
 return s?s.min:minutiDi(m,p,q)
}
const mpMezzo=(p,q,via='')=>leggiVia(via).mezzo||(distance(p,q)<1.3?'A piedi':mpPreferenze().mezzo);
const mpProblemi=d=>mpUnaVolta('guai'+d+mpStradeVersione,()=>K.giro.problemi(mpGiornata(d).voci.filter(v=>!v.annullata),mpMinuti));
// I tratti di una giornata: dall'hotel, luogo per luogo, fino all'hotel. Quelli dei biglietti hanno il loro disegno
const MP_DISEGNO={flight:'volo',train:'treno',bus:'auto',car:'auto','A piedi':'piedi','Mezzi':'mezzi','Auto o taxi':'auto','Bici':'auto'};
const mpTratti=d=>mpUnaVolta('tratti'+d,()=>{
 const g=mpGiornata(d),out=[],come=v=>v&&(leggiVia(v.r.via).mezzo||(mpVia(v)?v.x.icona==='Car'?'Auto o taxi':'Mezzi':''));let via=null,qui=g.partenza?.xy?{nome:g.partenza.nome,xy:g.partenza.xy,id:'casa'}:null;
 for(const v of g.voci){
  if(!v.annullata&&mpVia(v))via=v;
  if(v.annullata||!v.xy||v.vago&&!v.mezzo||v.limite&&v.r.booking&&v.b.type==='hotel'&&v.r.time===v.b.arr&&!v.soloArrivo&&d===v.b.end)continue;
  if(qui&&!v.soloArrivo&&distance(qui.xy,v.xy)>.04&&!lontano(qui.xy,v.xy))out.push({k:qui.id+'>'+v.id,da:qui,a:{nome:v.nome,xy:v.xy,id:v.id},v,via,mezzo:come(v)||come(via)||mpMezzo(qui.xy,v.xy),scelto:!!(come(v)||come(via))});
  via=null;
  if(v.mezzo&&v.arrivo&&v.xy&&!v.soloArrivo){out.push({k:v.id+'>>',da:{nome:v.da.nome,xy:v.xy,id:v.id},a:{nome:v.a.nome,xy:v.arrivo},v,libro:v.b});qui={nome:v.a.nome,xy:v.arrivo,id:v.id}}
  else qui={nome:v.nome,xy:v.xy,id:v.id}
 }
 const h=g.rientro;
 if(h?.xy&&!h.vago&&qui&&distance(qui.xy,h.xy)>.04&&!lontano(qui.xy,h.xy))out.push({k:qui.id+'>casa',da:qui,a:{nome:h.nome,xy:h.xy,id:'casa'},rientro:true,mezzo:mpMezzo(qui.xy,h.xy)});
 return out
});
// I conti della giornata. `stima` è vero finché anche un solo tratto non ha la strada vera
function mpConti(d){
 const g=mpGiornata(d),tratti=mpTratti(d).filter(t=>!t.libro);let km=0,piedi=0,min=0,stima=false;
 for(const t of tratti){
  const s=mpStradaPronta(t.da.xy,t.a.xy,t.mezzo),q=s?s.km:distance(t.da.xy,t.a.xy)*1.3;
  km+=q;min+=s?s.min:minutiDi(t.mezzo,t.da.xy,t.a.xy);piedi+=t.mezzo==='A piedi'?q:s?.piedi||0;stima||=!s
 }
 const vere=g.voci.filter(v=>!v.annullata),conOra=vere.filter(v=>v.inizio&&!v.limite),liberi=mpLiberi(d);
 return {n:vere.filter(v=>!v.r.booking||v.b.type==='other').length,km,piedi,min,stima,cambi:tratti.filter(t=>t.mezzo!=='A piedi').length,liberi,libero:liberi.reduce((t,b)=>t+b.netto,0),prima:conOra[0],ultima:conOra.at(-1),
  pause:liberi.filter(b=>b.netto>=20&&b.prima&&b.dopo).length,ore:conOra.length?(conOra.at(-1).fine-conOra[0].inizio)/3600000:0}
}
// Il tempo libero si conta di giorno, dalle 9 alle 21 del posto
const mpGiornoDalle=(d,ora)=>instant(d,ora,K.tempo.fusoAlle(T,d,ora,aiutiTempo(T)));
const mpPartenzaDi=d=>{const p=mpGiornata(d).partenza;return p?.vago?null:p?.xy};
const mpLiberi=d=>{
 const voci=mpGiornata(d).voci.filter(v=>!v.annullata),vaghe=new Set(voci.filter(v=>!v.inizio&&!v.limite&&!v.facoltativa));
 if(T.daysOff.includes(d)||voci.length&&vaghe.size===voci.length)return [];
 // Una cosa senza orario può stare in qualunque buco accanto a lei: quel buco non si promette
 const incerto=b=>{const i=b.dopo?voci.findIndex(v=>v.id===b.dopo)+1:0,j=b.prima?voci.findIndex(v=>v.id===b.prima):voci.length;return voci.slice(i,j).some(v=>vaghe.has(v))};
 return K.giro.buchi(voci,mpMinuti,Math.max(mpGiornoDalle(d,'09:00'),d===mpOggi()?mpAdessoMs():0),mpGiornoDalle(d,'21:00'),mpPartenzaDi(d)).filter(b=>!incerto(b))
};
// L'ora si scrive nel fuso del giorno guardato: preparando Tokyo dall'Italia, le 10 restano le 10. mpOraQui è l'orologio di adesso
const mpOraQui=ms=>K.tempo.oraIn(ms,doveSei().zona);
const mpOra=(ms,d=mp.vista==='adesso'&&mpOggi()||mp.giorno||day)=>{const z=o=>K.tempo.fusoAlle(T,d,o,aiutiTempo(T));return K.tempo.oraIn(ms,z(K.tempo.oraIn(ms,z('12:00'))))};

// ---- Il viaggio: le città, che cosa c'è in ognuna, e come si passa dall'una all'altra
const mpCitta=()=>mpUnaVolta('citta',()=>T.stops.map((s,n)=>{
 const xy=stopXY(s),dentro=d=>d>=s.start&&(d<s.end||d===s.end&&!T.stops[n+1]),att=T.activities.filter(a=>dentro(a.date)&&!mpAnnullata(a));
 const libri=T.books.filter(b=>b.date<=s.end&&(b.end||b.date)>=s.start),hotel=libri.filter(b=>b.type==='hotel'&&clean(b.b)===clean(s.city)||b.type==='hotel'&&b.xy&&xy&&distance(b.xy,xy)<30);
 return {s,n,xy:validXY(xy)?xy:null,attivita:att.length,prenotazioni:libri.filter(b=>isBooked(b)&&b.type!=='hotel'&&b.date>=s.start).length,hotel,get idee(){return allIdeas().filter(i=>nearStop(i,s)).length},spostamenti:libri.filter(b=>isTransport(b)&&(b.date>=s.start&&b.date<=s.end||b.end===s.start)).length,scoperte:nottiScoperte(s)}
}));
const mpCollegamenti=()=>mpUnaVolta('collegamenti',()=>{
 const usati=new Set(),out=[];
 for(const b of sortedBooks().filter(isTransport)){
  const da=mpCapo(b,true),a=mpCapo(b,false);if(!da.xy||!a.xy||distance(da.xy,a.xy)<1)continue;
  usati.add(clean(a.nome)+'|'+b.end);out.push({k:'b'+b.id,tipo:MP_DISEGNO[b.type],da,a,b,min:Math.round((instant(b.end,b.arr,b.toZone)-instant(b.date,b.dep,b.zone))/60000),km:distance(da.xy,a.xy)})
 }
 const citta=mpCitta().filter(c=>c.xy);
 citta.slice(1).forEach((c,i)=>{
  const p=citta[i];if(distance(p.xy,c.xy)<1)return;
  // C'è già un biglietto che arriva qui, o un'attività che dice come ci si va?
  if(out.some(o=>o.b&&(o.b.end===c.s.start||o.b.date===c.s.start)&&(clean(o.b.b)===clean(c.s.city)||distance(o.a.xy,c.xy)<60)))return;
  const come=T.activities.filter(a=>a.date===c.s.start&&/^(treno|bus|traghetto|auto|partenza)|\bfino a|\bin auto\b/i.test(a.name)).map(a=>a.name),tipi=[...new Set(come.map(n=>/traghetto/i.test(n)?'traghetto':/treno|shinkansen|haruka/i.test(n)?'treno':/\bauto\b|\bbus\b/i.test(n)?'auto':'').filter(Boolean))];
  out.push({k:'c'+c.s.id,tipo:tipi.length>1?'treno':tipi[0]||'boh',come:tipi.map(t=>t==='auto'?'Auto':MP_MEZZI[t][1]).join(' e '),da:{nome:p.s.city,xy:p.xy},a:{nome:c.s.city,xy:c.xy},manca:!come.length&&!T.resolved['ride'+c.s.id],s:c.s,km:distance(p.xy,c.xy)})
 });
 return out
});
const MP_MEZZI={volo:['Plane','Volo'],treno:['TrainFront','Treno'],auto:['Car','Strada'],traghetto:['Ship','Traghetto'],piedi:['Footprints','A piedi'],mezzi:['TramFront','Mezzi'],boh:['Route','Da decidere']};
// Quello che non torna nel viaggio: lo sa già «Da sistemare», qui si aggiungono le date che si pestano i piedi
const mpGuaiViaggio=()=>mpUnaVolta('guaiViaggio',()=>[
 ...tasks().filter(q=>['ride','stay'].includes(q.kind)||q.kind==='pending'&&get('books',q.id)?.type!=='other').map(q=>({ico:q.i,testo:q.name,sotto:q.desc,fai:'task:'+q.k})),
 ...T.stops.slice(1).flatMap((s,i)=>s.start>plus(T.stops[i].end,1)?[{ico:'CalendarClock',testo:'Giorni senza città',sotto:range(plus(T.stops[i].end,1),plus(s.start,-1)),fai:'newstop'}]:s.start<T.stops[i].end?[{ico:'CalendarClock',testo:T.stops[i].city+' e '+s.city+' si accavallano',sotto:range(s.start,T.stops[i].end),fai:'city:'+(i+1)}]:[]),
 ...mpCitta().filter(c=>!c.xy).map(c=>({ico:'MapPin',testo:c.s.city+' non è sulla mappa',sotto:'Manca la posizione',fai:'city:'+c.n}))
]);
