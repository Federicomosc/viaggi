/* La mappa, 7 · Che cosa c'è scritto nel pannello: Viaggio, Giorno, Adesso e La mia mappa. Esplora e Idee stanno in mappa-cerca.js.
   Ogni vista dà testa e corpo. Le foto qui sono solo posti vuoti (mpPosto): le riempie mpVesti */
const mpPill=(a,i,t,altro='')=>click(a,ico(i,16)+'<span>'+t+'</span>','mp-pillola',altro);
const mpCopertina=(l,cls='')=>`<figure class="mp-copertina ${cls}">${click('mpgalleria:'+l.id,mpPosto(l,'copertina'),'mp-apri-foto','aria-label="Guarda le foto di '+esc(l.nome)+'"')}</figure>`;
// Una scheda con la foto sopra e due righe sotto: per i suggerimenti e le cose da vedere
const mpCarta1=(l,sotto,a='mpscegli:'+l.id)=>click(a,mpPosto(l,'larga')+`<b>${esc(l.nome)}</b><small>${sotto}</small>`,'mp-schedina');
const mpNastro=html=>`<div class="mp-fila mp-nastro">${html}</div>`;
const mpPeriodo=(a,b)=>a.slice(0,7)===b.slice(0,7)&&a!==b?Number(a.slice(-2))+'–'+fmt(b,{day:'numeric',month:'short'}):short(a)+(a===b?'':' – '+short(b));
const mpDataLunga=d=>cap(fmt(d,{weekday:'long',day:'numeric',month:'long'}));
// Il filo tra due città: come ci si va, quanto dura, quanto è lungo
const mpFilo=c=>{
 const [i,n]=MP_MEZZI[c.tipo],s=c.tipo==='auto'&&mpStradaPronta(c.da.xy,c.a.xy,'Auto o taxi'),min=c.min||s?.min;
 return click('mptratta:'+c.k,ico(c.manca?'HelpCircle':i,16)+`<span>${c.manca?'<em>Scegli come andarci</em> · '+mpKm(c.km):[c.b&&!isBooked(c.b)?'<em>'+n+' da prenotare</em>':c.come&&!c.b?c.come:c.b||c.tipo!=='boh'?n:'Nel programma',min?inOre(min):'',(s?'':c.b?'':'circa ')+mpKm(s?s.km:c.km)].filter(Boolean).join(' · ')}</span>`,'mp-tra citta','style="--mezzo:'+mpColore(c.tipo)+'"')
};
const mpRigaCitta=(c,scelta)=>click('mpscegli:s'+c.s.id,`<span class="mp-con">${mpPosto(mpLuogo('s'+c.s.id),'citta')}<u class="mp-n" style="--tinta:${stopInk(c.s)}">${c.n+1}</u></span><span class="rowtext"><b>${esc(c.s.city)}</b><small>${esc([mpPeriodo(c.s.start,c.s.end),nights(c.s),c.attivita?mpPlurale(c.attivita,'attività','attività'):''].filter(Boolean).join(' · '))}</small><small>${c.scoperte.length?'<em>Manca l’hotel</em>':c.hotel[0]?ico('BedDouble',14)+' '+esc(c.hotel[0].name)+(isBooked(c.hotel[0])?'':' · <em>da prenotare</em>'):''}</small></span>${ico('ChevronRight',16)}`,'mp-riga mp-tappa'+(scelta?' on':''),scelta?'aria-current="true"':'');
const MP_PEZZI={
 viaggio(){
  const citta=mpCitta(),col=mpCollegamenti(),guai=mpGuaiViaggio();
  const testa=mpTitolo(T.name,T.stops.length?mpPlurale(T.stops.length,'città','città')+' · '+mpPlurale(days().length,'giorno','giorni'):'Nessuna città ancora',ib('newstop','Plus','Aggiungi una città','icon ink'));
  if(!T.stops.length&&!col.length)return {testa,corpo:`<p class="mp-vuoto">Aggiungi la prima città: qui vedrai il giro prendere forma.</p>${btn('newstop','Aggiungi una città','Plus','btn ink full')}`};
  const usati=new Set(),verso=c=>{const l=col.filter(x=>!usati.has(x.k)&&(x.s===c.s||x.b&&x.b.end>=c.s.start&&x.b.end<=(T.stops[c.n+1]?.start||T.end)&&clean(x.b.b)===clean(c.s.city)||x.b&&c.xy&&x.b.end===c.s.start&&distance(x.a.xy,c.xy)<60));l.forEach(x=>usati.add(x.k));return l.map(mpFilo).join('')};
  const righe=citta.map(c=>verso(c)+mpRigaCitta(c)).join('');
  const resto=col.filter(c=>!usati.has(c.k)).map(mpFilo).join('');
  return {testa,corpo:(guai.length?mpPill('mpguai','CircleAlert',mpPlurale(guai.length,'cosa da sistemare','cose da sistemare')+ico('ChevronRight',15)):'')+
   '<div class="mp-elenco linea">'+righe+resto+'</div>'+
   mpFila(mpTasto('mpriproduci','Play','Rivedi il viaggio'),mpTasto('mpricordi','Heart','Ricordi'),mpTasto('mpscarica','CloudDownload','Usa senza rete'))+
   (col.some(c=>['treno','traghetto','boh','volo'].includes(c.tipo))?'<small class="mp-piccolo">Le linee curve e sottili uniscono due posti: non sono il percorso vero.</small>':'')}
 },
 giorno(){
  const d=mp.giorno,g=mpGiornata(d),c=mpConti(d),{stati,conflitto}=mpStati(d),{errori,consigli}=mpSegnali(d),tratti=mpTratti(d),nascoste=g.voci.filter(v=>v.annullata);
  const inAuto=tratti.filter(t=>!t.libro&&t.mezzo==='Auto o taxi').map(mpTrattoVero),kmAuto=inAuto.reduce((n,t)=>n+t.km,0);
  const strada=kmAuto>=1?mpKm(kmAuto)+' in auto, '+(inAuto.some(t=>t.stima)?'circa ':'')+mpCorto(inAuto.reduce((n,t)=>n+t.min,0)):c.piedi>=.5?mpKm(c.piedi)+' a piedi':'';
  const sotto=g.voci.length?[dayPlace(d),strada].filter(Boolean).join(' · '):T.daysOff.includes(d)?'Giornata libera':'Niente in programma';
  const testa=mpTitolo(cap(long(d)),esc(sotto),ib('newact','Plus','Aggiungi un’attività','icon ink'));
  if(!g.voci.length)return {testa,corpo:`<p class="mp-vuoto">${T.daysOff.includes(d)?'Hai lasciato questo giorno libero.':'Giornata ancora libera.'} ${cityAt(d)?'Sei a '+esc(cityAt(d).city)+'.':''}</p>${mpFila(mpTasto('mpvista:esplora','Compass','Esplora','ink'),mpTasto('mpvista:idee','Bookmark','Le tue idee'),mpTasto('newact','Plus','Aggiungi'))}${g.rientro?mpSezione('Stanotte',mpRigaHotel(g.rientro)):''}`};
  // Ogni cosa una volta sola: il check-out sta scritto dove ci si sveglia, il check-in è il riquadro della notte, la strada è una riga tra due posti
  const vere=g.voci.filter(v=>!v.annullata),stato=v=>conflitto.has(v.id)&&stati.get(v.id)!=='fatta'?'conflitto':stati.get(v.id),righe=[];
  const esce=g.partenza?.b.end===d&&g.partenza.b.arr?'check-out entro le '+g.partenza.b.arr:'',primo=vere.find(v=>v.r.time),sveglia=primo&&!mpVia(primo)&&g.partenza?.xy&&primo.xy&&distance(g.partenza.xy,primo.xy)<.1?primo:null;
  const arrivi=g.rientro?.b.date===d?vere.filter(v=>v.b===g.rientro.b&&v.r.booking||!v.r.booking&&v.x?.tipo==='hotel'&&v.x.quale==='Check-in'):[],arrivo=arrivi.find(v=>!v.r.booking)||arrivi[0];
  // Un noleggio ancora da prenotare e il suo «Ritiro auto»: resta la riga del programma, che dice anche che manca la prenotazione
  const ritiri=new Map(vere.filter(v=>v.r.booking&&v.b.type==='car'&&!isBooked(v.b)).flatMap(v=>{const a=vere.find(a=>!a.r.booking&&a.x?.tipo==='auto'&&!a.x.strada&&a.r.time===v.r.time);return a?[[a,v]]:[]})),presi=new Set(ritiri.values());
  const ripetuta=v=>!conflitto.has(v.id)&&(presi.has(v)||arrivi.includes(v)&&v!==arrivo||v.r.booking&&v.b===g.partenza?.b&&d===v.b.end);
  if(g.partenza&&!sveglia)righe.push(mpRigaCasa(g.partenza,['Si parte da qui',esce].filter(Boolean).join(' · ')));
  // Il tempo libero sta prima della cosa che lo chiude; se quella riga non si vede, prima della successiva
  const chiude=b=>{const v=vere.find(v=>v.id===b.prima);return !v||ripetuta(v)?vere.slice(vere.findIndex(v=>v.id===b.dopo)+1).find(v=>!ripetuta(v))?.id||'':v.id};
  const liberi=new Map(c.liberi.filter(b=>b.netto>=45).map(b=>[chiude(b),b]));
  const libero=k=>{const b=liberi.get(k);if(b)righe.push(click('mplibero:'+Math.round(b.da/60000)+':'+Math.round(b.netto),ico('Coffee',16)+`<span><b>${inOre(Math.floor(b.netto/5)*5)} liberi</b> · Cosa c’è vicino?</span>`,'mp-libero'))};
  const perVia=new Map(),perArrivo=new Map(),numeri=new Map(mpSegniGiorno(d).filter(p=>p.testo!=null).map(p=>[p.id,p.testo]));
  for(const t of tratti){
   if(t.via&&!perVia.has(t.via))perVia.set(t.via,t);
   if(!t.via&&!t.libro&&!perArrivo.has(t.v))perArrivo.set(t.v,t)
  }
  for(const v of vere){
   if(ripetuta(v))continue;libero(v.id);
   if(mpVia(v)){righe.push(mpRigaStrada(v,perVia.get(v),stato(v)));continue}
   const t=perArrivo.get(v);if(t)righe.push(mpTrattoNelGiorno(t));
   righe.push(v===arrivo?mpRigaNotte(g.rientro,v,stato(v)):mpRigaFilo(v,stato(v),v===sveglia?[g.partenza.nome,esce].filter(Boolean).join(' · '):'',ritiri.get(v)?.b,mpSenzaNumero(g,v)?null:numeri.get(v.luogo?.id)))
  }
  libero('');
  const ultimo=tratti.find(t=>t.rientro);if(ultimo)righe.push(mpTrattoNelGiorno(ultimo,!!arrivo));
  if(g.rientro&&!arrivo)righe.push(mpRigaNotte(g.rientro));
  return {testa,corpo:(errori.length?mpPill('mpsegnali','CircleAlert',mpPlurale(errori.length,'orario da sistemare','orari da sistemare')+ico('ChevronRight',15)):'')+'<div class="mp-elenco giorno">'+righe.join('')+'</div>'+
   (nascoste.length?mpSezione('Saltate',nascoste.map(v=>mpRiga('mpripristina:'+v.r.id,mpNumero(ico('X',14),'icona'),v.nome,'Rimettila nella giornata',ico('RotateCcw',16),'spenta')).join('')):'')+
   mpSezione('Strumenti',(consigli.length?mpRiga('mpsegnali',mpNumero(ico('Info',15),'icona'),mpPlurale(consigli.length,'consiglio','consigli')+' sulla giornata',esc(MP_GUAI[consigli[0].tipo][1]),ico('ChevronRight',16)):'')+
    mpRiga('mpottimizza',mpNumero(ico('Route',15),'icona'),'Trova l’ordine migliore','Meno strada, stesse cose',ico('ChevronRight',16))+mpRiga('mppianob',mpNumero(ico('CloudRain',15),'icona'),'Piano B','Piove, siete in ritardo, un posto è chiuso',ico('ChevronRight',16))+mpRiga('mpzona',mpNumero(ico('CircleDotDashed',15),'icona'),'Fin dove arrivo?','Dove si va in 10, 20 o 30 minuti',ico('ChevronRight',16)))+
   mpNumeriGiorno(d,g,c)}
 },
 adesso(){
  const a=mpAdesso();
  if(!a)return T.start>oggiLi()?mpAdessoPrima():mpAdessoDopo();
  const mia=mp.prova||mpFresca()?'':mpIo.stato==='cerco'?'<p class="mp-piccolo">Cerco dove sei…</p>':click('mpdove',ico('LocateFixed',18)+'<span><b>Usa la mia posizione</b><small>Per sapere quanto manca davvero da dove sei</small></span>','mp-nota');
  if(!a.v)return {testa:mpTitolo('Per oggi è tutto',esc(cap(long(a.oggi)))),corpo:mia+mpFila(mpTasto('mpvista:esplora','Compass','Esplora vicino'),mpTasto('mpgiorno:'+plus(a.oggi,1),'CalendarDays','Domani'))};
  const v=a.v,bigl=v.b&&!v.casa&&(v.b.files?.length||isBooked(v.b))?mpTasto('ticket:'+v.b.id,'Ticket','Biglietto'):'';
  const via=a.min!=null&&!a.qui?`<span class="mp-viaggio">${ico(MP_VIE_ICONE[a.mezzo],17)}<b>${a.stima?'circa ':''}${inOre(a.min)}</b> · ${mpKm(a.km)}</span>`:a.qui?'<b>Sei arrivato</b>':'';
  const testa=`<div class="mp-titolo">${v.luogo?`<span class="mp-con">${mpPosto(v.luogo,'citta')}</span>`:''}<div class="mp-parole"><small class="mp-sopratitolo">${v.casa?'Torna in hotel':a.corso&&a.corso!==v?'Dopo «'+esc(a.corso.nome)+'»':'Prossima destinazione'}</small><h2>${esc(v.nome)}</h2><small>${[v.r?.time?(v.fissa?'Ingresso alle ':'Alle ')+esc(v.r.time):'',via].filter(Boolean).join(' · ')}</small></div></div>`;
  let tempo='';const lesto=a.ritardo>3&&mpPiuVeloce(a);
  if(a.ritardo>3)tempo=`<div class="mp-nota guaio alto">${ico('AlarmClock',19)}<span><b>Potresti arrivare con ${inOre(a.ritardo)} di ritardo.</b><small>${v.fissa?'È una prenotazione con orario: conviene muoversi subito o avvisare.':'Puoi spostare l’orario o saltare qualcosa.'}${lesto?` ${lesto.mezzo==='A piedi'?'A piedi':lesto.mezzo==='Bici'?'In bici':lesto.mezzo==='Mezzi'?'Coi mezzi':'In auto o taxi'} potresti risparmiare circa ${inOre(lesto.meno)}.`:''}</small></span></div>${mpFila(mpTasto('mpalternative','Route','Alternative'),!v.casa&&!v.r.booking?mpTasto('activity:'+v.r.id,'Clock3','Modifica l’orario'):'',mpTasto('mpottimizza','ArrowRightLeft','Riorganizza'),!v.casa&&!v.r.booking?mpTasto('mpsalta:'+v.r.id,'X','Salta'):'',mpTasto('mptieni','Check','Va bene così'))}`;
  else if(a.parti&&!a.qui)tempo=`<div class="mp-parti"><div><small>Partenza consigliata</small><b>${a.libero<=0?'Adesso':'alle '+mpOra(a.parti)}</b></div><div><small>Hai ancora</small><b>${a.libero<=0?'Pochi minuti':inOre(a.libero)}</b></div></div>`;
  const conto=a.parti&&!a.qui&&a.ritardo<=3?`<small class="mp-piccolo">Con ${a.margine} minuti di margine${v.fissa?' per l’ingresso':''}${a.da.vivo?'':' · contando da '+esc(a.da.nome)}${a.stima?' · tempo stimato dalla distanza':''}.</small>`:'';
  const lasciata=mp.lasciata&&mpGiornata(a.oggi).voci.find(x=>x.id===mp.lasciata),veri=mp.prova?'':1;
  return {testa,corpo:(mp.accetto===v.id&&a.ritardo>3?'':tempo)+
   (veri&&a.qui&&!v.casa&&!v.r.booking?mpAzioni(mpTasto('mpfatta:'+v.r.id,'Check','Segna come fatta','ink'),bigl):mpAzioni(mpTasto('mpvai',{'A piedi':'Footprints',Mezzi:'TramFront','Auto o taxi':'Car'}[a.mezzo]||'Navigation','Indicazioni','ink'),bigl,mpTasto('mpvicino','Compass',bigl?'Vicino':'Esplora vicino')))+conto+
   (lasciata&&!lasciata.r.booking?click('mpfatta:'+lasciata.r.id,ico('CircleCheck',18)+`<span><b>Hai finito a «${esc(lasciata.nome)}»?</b><small>Tocca per segnarla come fatta</small></span>`,'mp-nota'):'')+mia+
   (mpIo.stato==='persa'&&mpIo.xy?`<p class="mp-piccolo">Segnale debole: la tua posizione è delle ${mpOraQui(mpIo.quando)}.</p>`:'')+
   (a.v.b&&!isBooked(a.v.b)&&!v.casa?info('Questa prenotazione è ancora da fare.','CircleAlert'):'')+
   mpMeteoRiga(a.oggi,a.v.xy)+
   mpSezione('Poi',a.dopo.slice(0,4).map(x=>mpRigaVoce(x,'futura')).join(''),click('mpgiorno:'+a.oggi,'Tutta la giornata','textbtn'))+
   mpFila(mpTasto('mppianob','CloudRain','Piano B'),mpTasto('mpzona','CircleDotDashed','Fin dove arrivo?'),mpCasa()&&!v.casa?mpTasto('mpcasa','BedDouble','Torna in hotel'):'')}
 },
 mia(){
  const p=mpPreferenze(),l=p.livelli,scelta=(k,nome)=>`<div class="mp-scegli" role="group" aria-label="${nome}"><span>${nome}</span><div>${Object.entries(MP_SCELTE[k]).map(([v,n])=>click('mppref:'+k+':'+v,n,p[k]===v?'on':'','aria-pressed="'+(p[k]===v)+'"')).join('')}</div></div>`,si=(k,n)=>mpInterruttore('mpprefsi:'+k,n,!!p[k]),liv=(k,n)=>mpInterruttore('mplivello:'+k,n,!!l[k]);
  const buio=temaVero()==='dark',stile=(k,n)=>click('mpcarta:'+k,`<img src="${esc(MP_ANTEPRIME[k==='standard'&&buio?'standard-scura':k==='semplice'&&buio?'semplice-scura':k])}" alt="" width="104" height="72"><span>${n}</span>`,'mp-carta '+(p.carta===k?'on':''),'aria-pressed="'+(p.carta===k)+'"');
  return {testa:mpTitolo('La mia mappa','Scegli che cosa si vede'),corpo:
   '<div class="mp-carte">'+Object.entries(MP_CARTE).map(([k,n])=>stile(k,n)).join('')+click('mptre',`<img src="${esc(MP_ANTEPRIME[buio||p.carta==='scura'?'tre-scura':'tre'])}" alt="" width="104" height="72"><span>3D</span>`,'mp-carta '+(p.tre?'on':''),'aria-pressed="'+!!p.tre+'"')+'</div>'+
   `<small class="mp-piccolo">Standard segue il tema chiaro o scuro. Il 3D si aggiunge allo stile scelto.${p.carta==='satellite'?' Le foto dal satellite sono del 2016: vanno bene per una città, non per un portone.':''} ${(p.carta==='satellite'?MP_CREDITI.satellite:'')+MP_CREDITI.strade}</small>`+
   mpSezione('Che cosa vedi',`<div class="mp-scegli" role="group" aria-label="Fotografie"><span>Fotografie</span><div>${Object.entries(MP_QUANTE_FOTO).map(([v,n])=>click('mppref:foto:'+v,n,p.foto===v?'on':'','aria-pressed="'+(p.foto===v)+'"')).join('')}</div></div>`+(p.foto==='risparmio'?'<small class="mp-piccolo">Foto più piccole, e gallerie solo quando le apri.</small>':'')+si('nomi','Nomi sulla cartina')+liv('spostamenti','Percorsi')+liv('idee','Idee')+liv('visitati','Luoghi completati'))+
   mpSezione('Legenda',mpLegenda())+
   `<details class="mp-altre"${mp.altreAperte?' open':''}><summary data-altre>${ico('SlidersHorizontal',16)}<span>Altre regolazioni</span>${ico('ChevronDown',16)}</summary>`+
    scelta('densita','Quanti segnaposti')+scelta('testo','Nomi sulla cartina')+scelta('linee','Linee dei percorsi')+si('numeri','Numeri delle tappe')+si('tempi','Tempi sui percorsi')+si('calmo','Animazioni ridotte')+
    ['Organizzazione','Trasporti','Informazioni'].map(t=>mpSezione(t,Object.entries(MP_LIVELLI[t]).filter(([k])=>!['spostamenti','idee','visitati'].includes(k)).map(([k,n])=>liv(k,n)).join('')+(t==='Informazioni'?mpInterruttore('mpposizione','La mia posizione',!!p.posizione):''))).join('')+
    mpSezione('Per i percorsi in città',`<div class="mp-fila">${['Mezzi','Auto o taxi','A piedi'].map(m=>click('mpmezzo:'+m,ico(MP_VIE_ICONE[m],17)+'<span>'+m+'</span>','mp-tasto '+(p.mezzo===m?'ink':''),'aria-pressed="'+(p.mezzo===m)+'"')).join('')}</div>`)+'</details>'+
   mpFila(mpTasto('mpscarica','CloudDownload','Usa senza rete'),mpTasto('mpdiserie','RotateCcw','Ripristina'))}
 }
};
document.addEventListener('toggle',e=>{if(e.target.matches?.('.mp-altre'))mp.altreAperte=e.target.open},true);
const mpAzioni=(...b)=>{const l=b.filter(Boolean).slice(0,3);return l.length?`<div class="mp-azioni3" style="--n:${l.length}">${l.join('')}</div>`:''};
const mpInterruttore=(a,nome,su)=>click(a,`<span class="rowtext"><b>${esc(nome)}</b></span><i class="mp-leva" aria-hidden="true"></i>`,'mp-inter','role="switch" aria-checked="'+su+'"');
// ---- Una riga di programma nelle altre viste: a sinistra l'ora, poi la foto (o l'icona, per quello che non è un posto da guardare), poi che cos'è
const MP_NOMI_GENERE={pasto:'Mangiare',visita:'Visita',pratica:'Da fare',pausa:'Pausa'};
const mpDurataDi=v=>v.inizio&&v.fine>v.inizio&&!v.stimata&&!v.limite?inOre(Math.round((v.fine-v.inizio)/60000)):'';
const mpDetto=s=>({conflitto:'<em>Orario da sistemare</em>',adesso:'<em>In corso</em>',prossima:'<em>Prossima</em>',fatta:'<em class="si">Fatta</em>',facoltativa:'Facoltativa'})[s]||'';
const mpPrenota=(v,s)=>s==='conflitto'?'':v.b&&!isBooked(v.b)?'<em>Da prenotare</em>':v.fissa?'Prenotato':'';
const mpNomeMezzo=v=>{const x=v.x||{};return v.mezzo&&!v.soloArrivo&&v.da.nome&&v.a.nome?cap(v.da.nome)+' → '+cap(v.a.nome):x.tipo==='volo'&&x.da?/→/.test(v.nome)?v.nome.replace(/^[A-Z\d]{2} ?\d{1,4} +/,''):x.da+' → '+x.a:v.nome};
const mpSenzaDove=v=>!v.luogo?.xy&&!v.r.booking&&v.r.place&&!T.stops.some(c=>clean(c.city)===clean(v.r.place))?'<em class="no">Indica dov’è</em>':'';
const mpBigl=v=>v.b?.files?.length?`<span class="mp-bigl" title="Ha un biglietto">${ico('Ticket',15)}</span>`:'';
const mpApre=v=>{const gen=mpGenere(v);return v.luogo&&(v.luogo.xy||['visita','pasto','hotel'].includes(gen)||v.mezzo)?'mpscegli:'+v.luogo.id:v.ref};
function mpRigaVoce(v,s){
 const gen=mpGenere(v),r=v.r,x=v.x||{},ora=`<span class="mp-quando"><b>${esc(r.time||'–')}</b>${r.until&&!v.mezzo?'<small>'+esc(r.until)+'</small>':v.mezzo&&!v.soloArrivo&&v.b.arr?'<small>'+esc(v.b.arr)+'</small>':''}</span>`;
 let prima,nome=v.nome,sotto;
 if(gen==='mezzo'){
  prima=mpNumero(ico(v.icona||x.icona||'TrainFront',17),'icona mezzo');nome=mpNomeMezzo(v);
  sotto=[v.mezzo?types[v.b.type][1]:'Spostamento',v.mezzo&&v.b.number?esc(v.b.number):x.tipo==='volo'?esc(x.dettaglio||''):'',v.soloArrivo?'Arrivo':x.tipo==='volo'&&!v.mezzo&&/\d h/.test(x.dettaglio)?'':mpDurataDi(v)]
 }else if(gen==='hotel'){prima=mpNumero(ico(x.icona||'BedDouble',17),'icona casa');nome=x.quale&&x.titolo?x.titolo:v.nome;sotto=[x.quale||(/valigie/i.test(r.name)?'Lasciare le valigie':'Hotel')]}
 else if(gen==='pratica'||gen==='pausa')  {prima=mpNumero(ico(x.icona||(gen==='pausa'?'Coffee':'ListChecks'),15),'icona piccolo');sotto=[MP_NOMI_GENERE[gen],mpDurataDi(v)]}
 else{
  prima=v.luogo?mpPosto(v.luogo,'attivita',gen==='pasto'?'Utensils':v.icona):mpNumero(ico(v.icona||'MapPin',17),'icona');
  sotto=[esc(mpTipoDi(v.luogo))||MP_NOMI_GENERE[gen],mpDurataDi(v),mpSenzaDove(v)]
 }
 return click(mpApre(v),ora+`<span class="mp-con">${prima}</span><span class="rowtext"><b>${esc(nome)}</b><small>${[...sotto,mpDetto(s),mpPrenota(v,s)].filter(Boolean).join(' · ')}</small></span>${mpBigl(v)}`,'mp-riga mp-voce g-'+gen+' s-'+(s||'futura'))
}
// ---- La giornata come una strada: l'ora, il filo che unisce i posti, che cos'è, e la foto in fondo
function mpSulFilo(ora,testo,dopo='',nodo='',fine=''){
 const fino=fine?'<small aria-label="Fino alle '+esc(fine)+'">'+esc(fine)+'</small>':'';
 return `<span class="mp-quando">${ora?'<b>'+esc(ora)+'</b>'+fino:''}</span><i class="mp-nodo">${nodo||ico('MapPin',16)}</i><span class="rowtext">${testo}</span>${dopo}`
}
// Il tipo è leggibile anche senza foto o senza distinguere i colori.
function mpTipoRiga(v,gen){
 const r=v.r;
 if(gen==='pasto')return ['Utensils',r.time>='04:00'?(r.time<'11:00'?'Colazione':r.time<'16:00'?'Pranzo':r.time<'18:00'?'Merenda':'Cena'):'Pasto'];
 if(gen==='hotel')return ['BedDouble','Hotel'];
 if(gen==='mezzo')return [v.icona||'TrainFront',v.mezzo?types[v.b.type][1]:'Spostamento'];
 if(gen==='pausa')return ['Coffee','Pausa'];
 if(gen==='pratica')return ['ListChecks','Da fare'];
 if(r.kind==='shop')return ['ShoppingBag','Shopping'];
 if(r.kind==='ride')return ['TramFront','Spostamento'];
 if(r.kind==='tour')return ['Camera','Escursione'];
 return ['Landmark',mpTipoDi(v.luogo)||'Visita']
}
const mpSottoriga=(...p)=>{const t=p.filter(Boolean).join(' · ');return t?'<small>'+t+'</small>':''};
function mpRigaFilo(v,s,casa='',libro=v.b,numero){
 const gen=mpGenere(v),r=v.r,x=v.x||{},vola=gen==='mezzo'&&x.tipo!=='auto',posto=gen==='visita'||gen==='pasto';
 const nome=gen==='mezzo'?mpNomeMezzo(v):gen==='hotel'?r.booking?x.quale+' · '+x.titolo:r.name:v.nome;
 const [ic,tipo]=mpTipoRiga(v,gen);
 const che=gen==='hotel'?'':v.mezzo?[v.b.number,v.soloArrivo&&'Arrivo'].filter(Boolean).join(' · '):x.dettaglio||x.cose?.join(' · ')||'';
 const foto=posto&&v.luogo?.xy&&!v.vago&&mpFotoDi(v.luogo)!==null?mpPosto(v.luogo,'attivita',ic):'';
 const nodo=numero!=null?'<span aria-label="Tappa '+numero+'">'+numero+'</span>':ico(ic,16);
 const fine=v.mezzo&&!v.soloArrivo&&v.b.arr?(vola?'Arrivo ':'Riconsegna ')+(v.b.end>v.b.date?short(v.b.end)+' ':'')+'alle '+v.b.arr:'';
 const meta='<span class="mp-specie">'+(numero!=null?ico(ic,14):'')+esc(tipo)+'</span>';
 const dettaglio=casa||che;
 const corpo=`<b>${esc(nome)}</b>${mpSottoriga(meta,mpDetto(s),mpPrenota({b:libro,fissa:v.fissa},s))}${mpSottoriga(dettaglio&&dettaglio!==tipo&&dettaglio!==nome&&esc(dettaglio),fine&&esc(fine),posto&&mpSenzaDove(v),!r.time&&r.until&&'Fino alle '+esc(r.until))}`;
 return click(mpApre(v),mpSulFilo(r.time,corpo,mpBigl(v)+foto,nodo,!v.mezzo&&r.until),'mp-riga mp-voce g-'+gen+' s-'+(s||'futura')+(r.kind==='shop'?' acquisti':''))
}
const mpTrattoVero=t=>{const s=mpStradaPronta(t.da.xy,t.a.xy,t.mezzo);return {min:s?s.min:mpStima(t.mezzo,t.da.xy,t.a.xy),km:s?s.km:distance(t.da.xy,t.a.xy)*1.3,stima:!s}};
const mpCorto=m=>inOre(Math.round(m)).replace(/ h (\d+) min$/,' h $1').replaceAll(' ','\u00a0');
const mpQuantoTratto=t=>{const q=mpTrattoVero(t);return (q.stima?'circa\u00a0':'')+mpCorto(q.min)+' · '+mpKm(q.km).replace(' ','\u00a0')};
// La durata di un treno la sa chi l'ha scritta meglio della stima: quella calcolata serve solo se non c'è altro
function mpRigaStrada(v,t,s){
 const x=v.x,conta=t&&(x.strada||!x.dettaglio);
 return click(t?'mptratto:'+t.k:v.ref,mpSulFilo(v.r.time,`<span><span>${esc(v.r.name.split(/: | \(/)[0])}${conta?' · '+mpQuantoTratto(t):''}</span></span>${mpSottoriga(!conta&&esc(x.dettaglio||''),mpDetto(s))}`,'',ico(x.icona||'Car',17)),'mp-riga mp-voce mp-strada s-'+(s||'futura'))
}
const mpRigaCasa=(h,sotto)=>click(h.luogo?'mpscegli:'+h.luogo.id:'ticket:'+h.b.id,mpSulFilo('',`<b>${esc(h.nome)}</b>${mpSottoriga(esc(sotto))}`,'',ico('BedDouble',17)),'mp-riga mp-voce g-hotel');
// Dove si dorme: il punto fermo della giornata. All'arrivo sta alla sua ora, le altre sere in fondo
const mpRigaNotte=(h,v,s)=>click(h.luogo?'mpscegli:'+h.luogo.id:'ticket:'+h.b.id,mpSulFilo(v?.r.time,`<span class="mp-notte"><small>${ico('Moon',15)}Stanotte si dorme qui</small><b>${esc(h.nome)}</b>${mpSottoriga(v&&!v.r.booking&&!clean(h.nome).includes(clean(v.r.name.replace(/^check-in( (al|allo|alla|all['’]|in|a))?/i,'')))?esc(v.r.name):'')}${mpSottoriga(h.vago&&'posizione indicativa',mpDetto(s),!isBooked(h.b)&&'<em>Da prenotare</em>'+(h.b.note?' · vedi le note':''))}</span>`,'',ico('Moon',16)),'mp-riga mp-voce g-hotel s-'+(s||'futura'));
const mpRigaHotel=(h,sotto='')=>click(h.luogo?'mpscegli:'+h.luogo.id:'ticket:'+h.b.id,`<span class="mp-quando"></span><span class="mp-con">${mpNumero(ico('BedDouble',17),'icona casa')}</span><span class="rowtext"><b>${esc(h.nome)}</b><small>${esc([sotto,h.vago?'posizione indicativa':''].filter(Boolean).join(' · '))}</small></span>`,'mp-riga mp-voce g-hotel');
function mpTrattoNelGiorno(t,ritorno=false){
 const mezzo=t.mezzo==='Mezzi'?'Mezzi pubblici':t.mezzo;
 return click('mptratto:'+t.k,ico(MP_VIE_ICONE[t.mezzo],16)+`<span>${ritorno?'Ritorno in hotel · ':''}${esc(mezzo)} · ${mpQuantoTratto(t)}</span>`,'mp-tra')
}
const mpRigaTratto=t=>click('mptratto:'+t.k,ico(MP_VIE_ICONE[t.mezzo],16)+`<span>${mpQuantoTratto(t)}</span>`,'mp-tra');
// Che tipo di posto è, in una parola: quello che ne sa Wikidata, se è breve; se no la categoria
function mpTipoDi(l){
 if(!l)return '';const t=mpSaputo(l)?.tipo||'',corto=t.split(/,| (?:a|ad|al|alla|ai|di|in|nel|nella|del|della|dell'|dei|delle|per|tra|sull\S+|situat\S|dedicat\S|che) /)[0].trim();
 if(corto&&corto.length<27&&l.tipo!=='hotel')return cap(corto);
 if(l.tipo==='idea'||l.tipo==='trovato')return l.tipo==='trovato'&&l.tipoDetto||MP_CATEGORIE[l.cat||mpCatIdea(l.idee[0])]?.[0]||'';
 return {hotel:'Hotel',ristorante:'Dove si mangia',aeroporto:'Aeroporto',stazione:'Stazione'}[l.tipo]||''
}
function mpNumeriGiorno(d,g,c){
 const i=mpIntensita(d),fisse=g.voci.filter(v=>v.fissa&&!v.annullata).length;
 return mpSezione('La giornata in numeri',`<dl class="mp-conti"><div><dt>Confermato</dt><dd>${[c.prima?'Dalle '+esc(c.prima.r.time)+(c.ultima!==c.prima?' alle '+esc(c.ultima.r.until||c.ultima.r.time):''):'',fisse?mpPlurale(fisse,'prenotazione','prenotazioni'):''].filter(Boolean).join(' · ')||'Nessun orario'}</dd></div><div><dt>${c.stima?'Stimato':'Dalle strade vere'}</dt><dd>${[mpKm(c.km)+' in tutto',c.piedi>.1?mpKm(c.piedi)+' a piedi':'',inOre(c.min)+' di spostamenti'].join(' · ')}</dd></div><div><dt>Tempo libero</dt><dd>${c.libero>=15?'circa '+inOre(Math.round(c.libero/5)*5):g.voci.some(v=>!v.inizio&&!v.annullata)?'Dipende: qualcosa non ha un orario':'Quasi niente'}</dd></div></dl>
   <div class="mp-ritmo" data-livello="${esc(i.livello)}"><span>Ritmo <b>${esc(i.livello)}</b></span><i><u style="width:${i.punti}%"></u></i></div>`)
}
// ---- Adesso, prima di partire: che cosa manca, da dove si comincia, e una giornata di prova
const mpPrimaCitta=()=>{const c=mpCitta().find(c=>c.xy);return c&&mpLuogo('s'+c.s.id)};
function mpAdessoPrima(){
 const n=diff(oggiLi(),T.start),l=mpPrimaCitta(),fare=tasks().filter(q=>q.kind!=='pack'),pacco=l&&(mpPacchi||[]).some(p=>p.id===l.s.id),g=mpGiornata(T.start),giorno1=l&&l.s.start!==T.start?l.s.start:T.start;
 const primo=T.books.filter(isTransport).sort((a,b)=>(a.date+a.dep).localeCompare(b.date+b.dep))[0],voci=mpGiornata(giorno1).voci.filter(v=>!v.annullata).slice(0,4);
 return {testa:(l?mpCopertina(l,'bassa'):'')+mpTitolo(n===1?'Si parte domani':'Mancano '+n+' giorni',l?'Si comincia da '+esc(l.nome)+', '+esc(fmt(l.s.start,{day:'numeric',month:'long'})):esc(range(T.start,T.end))),corpo:
  (primo?mpRiga('ticket:'+primo.id,mpNumero(ico(types[primo.type][0],16),'icona'),cap(primo.a||primo.from||'')+' → '+cap(primo.b||primo.to||''),esc(short(primo.date)+' alle '+primo.dep+(isBooked(primo)?'':' · da prenotare')),ico('ChevronRight',16)):'')+
  mpAzioni(mpTasto('mpprova','Play','Prova una giornata','ink'),mpTasto('mpscarica',pacco?'CloudCheck':'CloudDownload',pacco?'Pronto senza rete':'Usa senza rete'))+
  mpSezione('Da preparare'+(fare.length?' · '+fare.length:''),fare.slice(0,3).map(q=>mpRiga('task:'+q.k,mpNumero(ico(q.i,15),'icona'),q.name,esc(q.desc||''),ico('ChevronRight',16))).join('')||'<p class="mp-piccolo">Tutto pronto.</p>',fare.length>3?click('tasks','Tutte','textbtn'):'')+
  mpSezione('Il primo giorno · '+short(giorno1),voci.map(v=>mpRigaVoce(v,'futura')).join('')||'<p class="mp-piccolo">Ancora niente in programma.</p>',click('mpgiorno:'+giorno1,'Aprilo','textbtn'))}
}
// ---- Adesso, a viaggio finito
function mpAdessoDopo(){
 const visti=mpVisti(),conFoto=[...visti].sort((a,b)=>mpFotoMie(b).length-mpFotoMie(a).length||!!mpFotoDi(b)-!!mpFotoDi(a)),mie=visti.some(l=>mpFotoMie(l).length);
 if(mpLargo())conFoto.slice(0,16).forEach(l=>mpChiediFoto(l,()=>mp.vista==='adesso'));   // qui se ne vedono sei: davanti quelle che hanno una foto
 return {testa:mpTitolo(T.name,esc([mpPlurale(T.stops.length,'città','città'),mpPlurale(days().length,'giorno','giorni'),visti.length?mpPlurale(visti.length,'luogo','luoghi'):''].filter(Boolean).join(' · '))),corpo:
  mpNastro(conFoto.slice(0,mpLargo()?6:16).map(l=>mpCarta1(l,esc(l.attivita[0]?short(l.attivita[0].date):l.dove||''))).join(''))+
  mpAzioni(mpTasto('mpriproduci','Play','Rivedi il viaggio','ink'),mpTasto('mpricordi','Heart','Ricordi'))+
  mpSezione('Le città',T.stops.map(s=>{const l=mpLuogo('s'+s.id),n=visti.filter(v=>v.xy&&l.xy&&distance(v.xy,l.xy)<40).length;return click('mpscegli:'+l.id,`<span class="mp-con">${mpPosto(l,'attivita')}</span><span class="rowtext"><b>${esc(s.city)}</b><small>${esc(mpPeriodo(s.start,s.end)+(n?' · '+mpPlurale(n,'posto visto','posti visti'):''))}</small></span>`,'mp-riga')}).join(''))+
  (mie?'':'<small class="mp-piccolo">Aggiungi le tue foto dalla scheda di un posto: diventano la copertina dei ricordi.</small>')}
}
// ---- «Prova una giornata»: l'orologio finto. Mentre è accesa i comandi che scrivono sono fermi (mpFai)
function mpProva(d,ora='09:00'){
 const giorno=d||mpCitta().find(c=>mpGiornata(c.s.start).voci.some(v=>v.xy))?.s.start||T.start,buono=days().find(x=>x>=giorno&&mpGiornata(x).voci.filter(v=>v.xy&&v.inizio).length>2)||giorno;
 mpPulisci();Object.assign(mp,{prova:{d:buono,ms:mpGiornoDalle(buono,ora)},vista:'adesso',scelto:null,verso:null,giorno:buono});day=buono;mp.versione++;mpAggiorna();mpInquadraVista();if(!mpLargo())mpAltezza(1,{insegui:false})
}
function mpProvaFine(inquadra=true){if(!mp.prova)return;mp.prova=null;mp.versione++;mp.giorno=day=boundDay(oggiLi());if(inquadra){mpAggiorna();mpInquadraVista()}}
document.addEventListener('input',e=>{if(!e.target.matches('.mp-provaora')||!mp.prova)return;mp.prova.ms=mpGiornoDalle(mp.prova.d,'00:00')+e.target.value*60000;const o=$('.mp-prova .mp-ora');if(o)o.textContent=mpOra(mp.prova.ms);clearTimeout(mpProva.t);mpProva.t=setTimeout(()=>{mp.versione++;mpAggiorna();mpInquadraVista()},260)});
// ---- La legenda dice solo quello che adesso è sulla cartina
function mpLegenda(){
 const segni=mpMappa?mpSegniAdesso():[],linee=mpMappa?mpLinee():[],c=(cls,ic,n)=>`<li><i class="mp-segno ferma ${cls}"><span class="mp-bollo">${ic}</span></i><span>${n}</span></li>`,out=[];
 const tipi=new Set(segni.map(s=>s.tipo));
 for(const [t,i,n] of [['citta','<b>1</b>','Città, in ordine'],['hotel',ico('BedDouble',16),'Hotel'],['attivita',ico('Landmark',16),'Attività'],['ristorante',ico('Utensils',16),'Dove si mangia'],['biglietto',ico('Ticket',16),'Biglietto'],['prenotazione',ico('CalendarCheck2',16),'Da prenotare'],['idea',ico('Bookmark',16),'Idea'],['aeroporto',ico('Plane',15),'Aeroporto'],['stazione',ico('TrainFront',15),'Stazione'],['nota',ico('PenLine',14),'Nota']])if(tipi.has(t))out.push(c('t-'+t,i,n));
 if(segni.some(s=>s.vago))out.push(c('t-attivita vago',ico('MapPin',16),'Posizione indicativa'));
 if(segni.some(s=>s.stato==='fatta'))out.push(c('t-attivita s-fatta',ico('Landmark',16)+'<i>'+ico('Check',10)+'</i>','Già visto'));
 const viste=new Set();for(const l of linee){const q=l.stima||['treno','traghetto','volo'].includes(l.tipo)&&!l.linea?'stima':'vera',k=l.tipo+q;if(viste.has(k))continue;viste.add(k);out.push(`<li><i class="mp-tratto ${l.tipo==='boh'?'boh':q}" style="--c:${mpColore(l.tipo)}"></i><span>${l.tipo==='boh'?'Da organizzare':(l.tipo==='auto'?'Auto':(MP_MEZZI[l.tipo]||MP_MEZZI.boh)[1])+(q==='stima'?', solo indicativo':l.tipo==='volo'?'':', strada vera')}</span></li>`)}
 return out.length?'<ul class="mp-legenda">'+out.join('')+'</ul>':'<p class="mp-piccolo">Sulla cartina adesso non c’è niente da spiegare.</p>'
}
// L'hotel di stasera; prima del check-in di un giorno di passaggio, quello dove vai
function mpCasa(di){const d=di||(mp.vista==='giorno'?mp.giorno:mpOggi()||(mp.scelto?.startsWith?.('s')?T.stops.find(s=>'s'+s.id===mp.scelto)?.start:''));const h=d&&hotelAt(d),l=h&&mpLuogoDi('libri',h.id);return l?.xy?{b:h,l,d}:null}
function mpTornaInHotel(){
 const c=mpCasa();if(!c)return toast('Per questo giorno non c’è un hotel.');
 const da=mpFresca()?{nome:'Dove sei',xy:mpIo.xy,vivo:true}:(()=>{const v=mpGiornata(c.d).voci.filter(v=>v.xy&&!v.annullata&&!v.vago).at(-1);return v?{nome:v.nome,xy:v.arrivo||v.xy}:null})();
 if(!da||distance(da.xy,c.l.xy)<.05){mpScegli(c.l.id);return}
 mpPercorso(da,{nome:c.b.name,xy:c.l.xy,luogo:c.l.id})
}
// In ritardo: il mezzo che fa guadagnare di più, se fa guadagnare almeno tre minuti
const mpPiuVeloce=a=>{const l=['A piedi','Mezzi','Auto o taxi'].filter(m=>m!==a.mezzo).map(m=>({mezzo:m,meno:Math.round(a.min-(mpStradaPronta(a.da.xy,a.v.xy,m)?.min??mpStima(m,a.da.xy,a.v.xy)))})).sort((x,y)=>y.meno-x.meno)[0];return l?.meno>=3?l:null};
const MP_GUAI={accavallate:['CalendarClock','Si accavallano'],'poco-tempo':['AlarmClock','Tempo stretto'],'troppo-piena':['CircleAlert','Giornata molto piena'],lungo:['Route','Un giro lungo'],'avanti-indietro':['ArrowRightLeft','Avanti e indietro']};
// Nella giornata una riga sola con la cosa più urgente; in «Ottimizza» ci sono tutte
function mpGuaiGiorno(guai,g,tutti=false){
 const nome=id=>g.voci.find(v=>v.id===id)?.nome||'';
 const dice=p=>({accavallate:()=>p.ids.slice(0,2).map(nome).join(' e '),'poco-tempo':()=>'Tra '+nome(p.ids[0])+' e '+nome(p.ids[1])+' mancano '+inOre(Math.max(1,Math.round(p.minuti||0))),'troppo-piena':()=>'Forse è meglio togliere o spostare qualcosa',lungo:()=>'Per «'+nome(p.ids[1]||p.ids[0])+'» fai un giro lungo e poi torni','avanti-indietro':()=>'Torni più volte nella stessa zona'})[p.tipo]();
 if(tutti)return guai.map(p=>{const [i,t]=MP_GUAI[p.tipo];return `<div class="mp-nota guaio alto">${ico(i,18)}<span><b>${t}</b><small>${esc(dice(p))}</small></span></div>`}).join('');
 const p=guai[0],altri=guai.length-1;if(!p)return '';const [i,t]=MP_GUAI[p.tipo];
 return click('mpottimizza',ico(i,18)+`<span><b>${t}</b><small>${esc(dice(p)+(altri?' · e '+(altri===1?'un’altra cosa':altri+' altre cose')+' da vedere':''))}</small></span>`+ico('ChevronRight',16),'mp-nota guaio')
}
// Si vede sempre, anche sopra a una scheda aperta: durante la prova non si deve credere che sia l'ora vera
const mpBandaProva=()=>mp.prova?`<div class="mp-prova"><span><b>Prova</b> · ${esc(cap(fmt(mp.prova.d,{weekday:'long',day:'numeric',month:'long'})))}</span><b class="mp-ora">${mpOra(mp.prova.ms)}</b>${click('mpprovafine','Esci','btn')}<input class="mp-cursore mp-provaora" type="range" min="360" max="1435" step="5" value="${Math.round((mp.prova.ms-mpGiornoDalle(mp.prova.d,'00:00'))/60000)}" aria-label="Che ora è, nella prova"></div>`:'';
