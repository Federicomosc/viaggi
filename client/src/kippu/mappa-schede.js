/* La mappa, 8 · Le schede: un luogo, una città, un percorso, quello che non torna. Si aprono sopra a una vista e hanno una X */
// ---- La scheda di un luogo. Davanti c'è quello che serve subito; il resto sta sotto, o dietro i tre puntini. Quello che non si sa non si scrive
const mpTondo=(a,i,n,su='')=>click(a,ico(i,18),'mp-tondo '+su,'aria-label="'+esc(n)+'" title="'+esc(n)+'"');
// La foto in cima, coi suoi pulsanti. Se la foto non arriva il posto resta, con dentro come aggiungerla: la scheda non salta
function mpCima(l,tondi){
 const f=mpFotoDi(l),c=f&&mpCredito(f);
 return `<div class="mp-cima">${mpCopertina(l)}${f===null?click('mpfotocambia:'+l.id,ico('Camera',16)+'<span>Aggiungi una foto</span>','mp-metti'):''}<div class="mp-tondi">${tondi}${mpTondo('mpindietro','X','Chiudi')}</div></div>${c?`<small class="mp-credito">${c}</small>`:''}`
}
function mpScheda(l){
 if(l.tipo==='citta')return mpSchedaCitta(l);
 const d=mp.giorno,voci=mpGiornata(d).voci.filter(v=>v.luogo===l),v=voci[0],{stati,conflitto}=mpStati(d),da=mpFresca()?{nome:'dove sei',xy:mpIo.xy,vivo:true}:null,sa=mpSaputo(l)||{};
 const s=v&&(conflitto.has(v.id)&&stati.get(v.id)!=='fatta'?'conflitto':stati.get(v.id)),idea=l.idee[0],libro=l.libri.find(b=>b.files?.length)||l.libri[0],a=v&&!v.r.booking?v.r:l.attivita.find(a=>a.date===d)||l.attivita[0];
 const quando=v?.r.time?v.r.time+(v.r.until?'–'+v.r.until:''):a?short(a.date)+(a.time?' alle '+a.time:''):libro&&l.tipo==='hotel'?mpPeriodo(libro.date,libro.end):'';
 const citta=l.capo?'':T.stops.find(s=>l.xy&&stopXY(s)&&distance(l.xy,stopXY(s))<25)?.city||'',tipo=mpTipoDi(l)||MP_TIPI[l.tipo];
 const dice=[tipo,citta&&clean(citta)!==clean(l.nome)?citta:'',quando,!l.xy?'Senza posizione':l.vago&&!l.capo?'Posizione indicativa':''].filter(Boolean).map(esc).join(' · ')+(MP_STATI[s]&&s!=='futura'?` · <em class="s-${s}">${MP_STATI[s]}</em>`:'');
 const locale=l.nomeLocale||(sa.locale&&clean(sa.locale)!==clean(l.nome)?sa.locale:''),sotto=(locale?`<span class="mp-locale">${esc(locale)}</span>`:'')+dice;
 const mio=mpMio(l),salva=mio?mpTondo('mpcuore:'+l.id,'Heart',mpPreferito(l)?'Tra i preferiti':'Metti tra i preferiti',mpPreferito(l)?'on':''):l.xy?mpTondo('mpsalva:'+l.id,'Bookmark','Salva tra le idee'):'',altro=mpTondo('mpaltro:'+l.id,'Ellipsis','Altro');
 const basso=(l.xy?ib('mpverso:'+l.id,'Navigation','Indicazioni','icon ink mp-sebasso'):'');
 const testa=mp.copertina?mpCima(l,salva+altro)+mpTitolo(l.nome,sotto,basso+ib('mpindietro','X','Chiudi','icon mp-chiudi mp-sebasso')):mpTitolo(l.nome,sotto,`<span class="mp-solasalva">${salva}</span>`+basso+ib('mpaltro:'+l.id,'Ellipsis','Altro')+mpIndietro('Chiudi'),`<span class="mp-con">${mpPosto(l,'citta')}</span>`);
 const oggi=a&&a.date===during()&&withinTrip(a.date),fatta=a&&mpSegno('f-a'+a.id)==='1';
 const azioni=mpAzioni(l.xy?mpTasto('mpverso:'+l.id,'Navigation','Indicazioni','ink'):'',libro?mpTasto('ticket:'+libro.id,'Ticket',l.tipo==='hotel'?'Prenotazione':'Biglietto'):!a?mpTasto('mpaggiungi:'+l.id,'CalendarPlus','In programma'):'',oggi?mpTasto((fatta?'mpnonfatta:':'mpfatta:')+a.id,'Check',fatta?'Fatta':'Segna fatta',fatta?'on':''):'',l.xy?mpTasto('mpintorno:'+l.id,'Compass','Qui vicino'):'');
 const tratto=v&&mpTratti(d).find(t=>!t.libro&&t.v===v),casa=!tratto&&!l.capo&&l.xy&&mpCasa(a?.date||mp.vista!=='giorno'&&!during()&&idea&&mpTappaDi(l)?.start),parte=da&&l.xy&&distance(da.xy,l.xy)<200?da:casa&&casa.l!==l&&distance(casa.l.xy,l.xy)<80?{nome:casa.b.name,xy:casa.l.xy}:null;
 const visite=[...l.attivita].sort((x,y)=>(x.date+(x.time||'')).localeCompare(y.date+(y.time||''))).map(x=>{const f=mpSegno('f-a'+x.id)==='1',no=mpAnnullata(x);return mpRiga('mpgiornodi:'+x.id,mpNumero(Number(x.date.slice(-2)),'giorno'),x.name===l.nome?cap(long(x.date)):x.name,esc((x.name===l.nome?'':cap(long(x.date))+' · ')+(x.time||'senza orario')+(x.until?'–'+x.until:'')+(no?' · saltata':f?' · fatta':mpFacoltativa(x)?' · facoltativa':'')))}).join('');
 const libri=l.libri.map(b=>mpRiga('ticket:'+b.id,mpNumero(ico(types[b.type][0],15),'icona'),bookLabel(b),esc(b.type==='hotel'?'Check-in '+short(b.date)+' dalle '+b.dep+' · check-out '+short(b.end)+' entro le '+b.arr:short(b.date)+' alle '+b.dep)+(mancante(b)?' · <em>Da prenotare</em>':isBooked(b)?' · Prenotato':'')+(b.code?' · '+esc(b.code):''),b.files?.length?`<span class="mp-bigl">${ico('FileText',15)}${b.files.length}</span>`:'')).join('');
 const prevista=a?.until&&mpDurataDi(mpGiornata(a.date).voci.find(x=>x.id==='a'+a.id)||{}),resta=!prevista&&!v?.r.until&&!['hotel','aeroporto','stazione','trovato'].includes(l.tipo)&&(a||idea)&&!l.libri.some(isTransport)?mpDurataIdea(idea||{id:'',name:l.nome}):l.tipo==='trovato'?MP_CATEGORIE[l.cat]?.[2]||0:0;
 const ciSta=!mio&&!l.giaMio&&l.xy?mpProposte(l).filter(q=>q.sta).slice(0,1).map(q=>mpRiga('mpmetti:'+l.id+':'+q.d,mpNumero(Number(q.d.slice(-2)),'giorno'),'Ci sta '+fmt(q.d,{weekday:'long',day:'numeric',month:'long'}),[q.inizio?'verso le '+mpOra(q.inizio,q.d):'',q.deviazione>=1?'circa '+inOre(Math.round(q.deviazione))+' in più':'di strada'].filter(Boolean).join(' · '),ico('Plus',16))).join(''):'';
 const arrivo=tratto?mpRigaTratto(tratto).replace('<span>','<span>Da '+esc(tratto.da.nome)+' · '):parte?click('mpverso:'+l.id,ico(MP_VIE_ICONE[mpMezzo(parte.xy,l.xy)],16)+`<span>Da ${esc(parte.nome)} · circa ${inOre(mpMinuti(parte.xy,l.xy))} · ${mpKm(distance(parte.xy,l.xy)*1.3).replace(' ','\u00a0')}</span>`,'mp-tra'):'';
 const vicini=l.xy&&!l.capo?mpVicini(l):[],testo=sa.testo||l.testo||'',wiki=sa.wiki||l.wiki;
 return {testa,corpo:azioni+
  (testo?`<p class="mp-testo">${esc(testo)}</p>`:'')+
  (s==='conflitto'?mpPill('mpsegnali','CircleAlert','Orario da sistemare'+ico('ChevronRight',15)):'')+
  mpSezione('',mpFatti({...l,dove:[l.nome,citta].some(n=>clean(n||'')===clean(l.dove||''))?'':l.dove,sito:l.sito||sa.sito},prevista?'Visita prevista: '+prevista:resta&&'Visita di circa '+inOre(resta),arrivo)+(l.orari?mpOrari(l):''))+
  (ciSta?mpSezione('Quando andarci',ciSta):'')+(idea&&!idea.favorite&&!l.attivita.some(a=>!mpAnnullata(a))?mpIdeaQuando(l):'')+
  (l.attivita.length>1||a&&(mp.vista!=='giorno'||a.date!==d)?mpSezione('Nel programma',visite):'')+mpSezione(l.tipo==='hotel'?'La prenotazione':'Biglietti e documenti',libri)+
  (vicini.length?mpSezione('Vicino, nel vostro viaggio',mpNastro(vicini.map(x=>mpCarta1(x.l,esc((x.km<1.3?inOre(minutiDi('A piedi',l.xy,x.l.xy))+' a piedi':mpKm(x.km))))).join(''))):'')+
  mpVostre(l)+
  mpFonti(l,wiki,sa)}
}
const mpVicini=l=>[...mpLuoghi().values()].filter(x=>x!==l&&x.id!==l.id&&x.xy&&!x.vago&&!x.capo&&x.tipo!=='hotel').map(x=>({l:x,km:distance(l.xy,x.xy)})).filter(x=>x.km<2.5&&x.km>.03).sort((a,b)=>a.km-b.km).slice(0,6);
// Da dove vengono le notizie: si dice sempre
function mpFonti(l,wiki,sa){
 const w=wiki&&/^https:\/\/[a-z-]+\.wikipedia\.org\//.test(wiki)?`<a href="${esc(wiki)}" target="_blank" rel="noopener noreferrer">Wikipedia</a>`:'',o=l.tipo==='trovato'||l.trovato?MP_OSM:'',da=[w,sa.q?`<a href="https://www.wikidata.org/wiki/${esc(sa.q)}" target="_blank" rel="noopener noreferrer">Wikidata</a>`:'',o].filter(Boolean);
 return da.length?`<small class="mp-piccolo">Notizie da ${da.join(' · ')}. ${l.orari?'Gli orari possono essere cambiati: controlla prima di andare.':''}</small>`:navigator.onLine===false&&l.tipo!=='hotel'?'<small class="mp-piccolo">Senza rete: foto e notizie possono mancare.</small>':''
}
// I tre puntini: le cose che servono ogni tanto
function mpAltro(l){
 const c=l.tipo==='citta',a=c?null:mpGiornata(mp.giorno).voci.find(v=>v.luogo===l&&!v.r.booking)?.r||l.attivita[0],idea=!c&&l.idee[0],dentro=a&&withinTrip(a.date),r=(k,i,t,s='')=>row(k,dot(i,'sand'),t,s),mio=c||mpMio(l),f=mpFotoDi(l);
 show(l.nome,'<div class="card">'+[
  a&&r('activity:'+a.id,'Pencil','Modifica l’attività',cap(long(a.date))+(a.time?' alle '+a.time:'')),
  dentro&&r((mpSegno('f-a'+a.id)==='1'?'mpnonfatta:':'mpfatta:')+a.id,'Check',mpSegno('f-a'+a.id)==='1'?'Non è ancora fatta':'Segna come fatta'),
  dentro&&days().length>1&&r('spostavisita:'+a.id,'CalendarDays','Sposta a un altro giorno'),
  dentro&&r('mpfacoltativa:'+a.id,'CircleDotDashed',mpFacoltativa(a)?'Non è più facoltativa':'Segna come facoltativa'),
  dentro&&(mpAnnullata(a)?r('mpripristina:'+a.id,'RotateCcw','Rimettila nella giornata'):r('mpsalta:'+a.id,'X','Salta','Resta nel programma, tra le saltate')),
  c&&r('city:'+l.n,'BookOpen','Guida di '+l.s.city),c&&r('editstop:'+l.s.id,'MapPin','Modifica la tappa'),c&&r('mpnuova:'+l.s.id,'Plus','Aggiungi un’attività'),
  !c&&l.tipo==='trovato'&&!l.giaMio&&r('mpsalva:'+l.id,'Bookmark','Salva tra le idee'),
  mio&&!c&&r('mpcuore:'+l.id,'Heart',mpPreferito(l)?'Togli dai preferiti':'Metti tra i preferiti'),
  idea&&!idea.favorite&&r('mpideadettagli:'+idea.id,'ListFilter','Priorità, durata e costo'),
  mio&&!c&&!l.capo&&r('mpvisto:'+l.id,'Check',l.visitato?'Non è ancora visitato':'Segna visitato'),
  l.xy&&r('mpmanda:'+l.id,'Share2','Condividi'),
  mio&&r('mpfotocambia:'+l.id,'Camera',f?'Cambia foto':'Aggiungi una foto',f?'Non è questo posto? Scegline un’altra':''),
  mio&&f&&r('mpfotousa:'+l.id+':0','Image','Togli la foto','Resta l’icona'),
  idea&&r('mptogli:'+l.id,'Trash2','Togli dalle idee')
 ].filter(Boolean).join('')+'</div>')
}
async function mpManda(l){
 const xy=l.xy.map(n=>n.toFixed(5)),url='https://www.openstreetmap.org/?mlat='+xy[0]+'&mlon='+xy[1]+'#map=16/'+xy[0]+'/'+xy[1];
 try{if(navigator.share)await navigator.share({title:l.nome,text:l.nome+(l.dove?', '+l.dove:''),url});else{await navigator.clipboard.writeText(l.nome+' · '+url);toast('Link copiato')}}catch{}
}
const MP_TIPI={attivita:'Attività',ristorante:'Dove si mangia',hotel:'Hotel',biglietto:'Biglietto',prenotazione:'Da prenotare',idea:'Idea salvata',aeroporto:'Aeroporto',stazione:'Stazione',trovato:'Luogo trovato'};
const mpFatti=(l,resta,arrivo='')=>{const f=[l.dove&&['MapPin',l.dove],resta&&['Clock3',resta],l.cucina&&['Utensils',cap(l.cucina.replaceAll('_',' ').replaceAll(';',', '))],l.prezzo&&['Wallet',l.prezzo],l.sedia&&['UserRound',{yes:'Accessibile in sedia a rotelle',limited:'Accessibile in parte',no:'Non accessibile in sedia a rotelle'}[l.sedia]],l.telefono&&['Smartphone',l.telefono]].filter(Boolean);
 return (f.length?'<ul class="mp-fatti">'+f.map(([i,t])=>'<li>'+ico(i,16)+'<span>'+esc(t)+'</span></li>').join('')+'</ul>':'')+arrivo+(safeLink(l.sito)?`<a class="mp-link" href="${esc(l.sito)}" target="_blank" rel="noopener noreferrer">Sito ${ico('ExternalLink',14)}</a>`:'')};
// ---- La scheda di una città: piccola, coi suoi giorni da toccare. Tirando su c'è l'elenco delle città; la guida sta in «Tappa»
function mpSchedaCitta(l){
 const {s,c}=l,n=T.stops.length,b=c.hotel[0],altra=v=>'mpscegli:s'+T.stops[(c.n+v+n)%n].id,giorni=days().filter(d=>d>=s.start&&d<=s.end);
 const dorme=c.scoperte.length&&!finito()?'Manca l’hotel':b?b.name+(mancante(b)?' · Da prenotare':''):s.start===s.end?'In giornata':'Nessun hotel';
 return {testa:`${click('mpindietro',ico('ChevronLeft',16)+'Tutte le città','textbtn mp-tutte')}<div class="mp-titolo"><div class="mp-parole"><h2 aria-label="Il percorso: ${esc(s.city)}">Il percorso</h2><small>${mpPlurale(n,'tappa','tappe')} · ${mpPlurale(days().length,'giorno','giorni')}</small></div><div class="mp-azioni">${n>1?ib(altra(-1),'ChevronLeft','Città precedente','icon')+ib(altra(1),'ChevronRight','Città successiva','icon'):''}${ib('newstop','Plus','Aggiungi una città','icon ink')}</div></div>`,corpo:
  `<div class="mp-fermata">${click('mpaltro:'+l.id,mpPosto(l,'citta')+`<span class="rowtext"><b>${esc(s.city)}</b><small>${esc(range(s.start,s.end)+' · '+nights(s))}</small><small class="${c.scoperte.length||b&&!isBooked(b)?'manca':'dorme'}">${ico('BedDouble',14)}<span>${esc(dorme)}</span></small></span>${ico('ChevronRight',16)}`,'mp-quale','aria-label="Altro su '+esc(s.city)+'"')}<div class="mp-vie">${btn('mpaltro:'+l.id,'Tappa','MapPin','textbtn')+btn('mpcitta:'+s.id,'Vicino','Compass','textbtn')+btn('mpideedi:'+s.id,'Idee · '+c.idee,'Bookmark','textbtn')}</div></div>`+
  mpFila(...giorni.map(d=>click('mpgiorno:'+d,esc(fmt(d,{weekday:'short'}))+' '+Number(d.slice(-2)),'mp-gg','aria-label="'+esc(long(d))+'"')))+
  '<div class="mp-elenco linea">'+mpCitta().map(x=>mpRigaCitta(x,x===c)).join('')+'</div>'}
}
// ---- I fogli: si aprono sopra a una vista e hanno un titolo e una X
const MP_FOGLI={
 percorso(f){
  const mezzi=['A piedi','Mezzi','Auto o taxi','Bici'].filter(m=>distance(f.da.xy,f.a.xy)<({'A piedi':12,Bici:40}[m]||500)),prima=mpStradaPronta(f.da.xy,f.a.xy,f.mezzo)||null,s=prima?.altre?.[f.via-1]||prima,min=s?s.min:mpStima(f.mezzo,f.da.xy,f.a.xy),km=s?s.km:distance(f.da.xy,f.a.xy)*1.3;
  const parte=f.entro?f.entro-(min+(f.margine||0))*60000:0,g=`https://www.google.com/maps/dir/?api=1${f.da.vivo?'':'&origin='+f.da.xy}&destination=${f.a.xy}&travelmode=${f.mezzo==='Bici'?'bicycling':MEZZI[f.mezzo][1]}`;
  const arrivo=f.entro?0:Date.now()+min*60000,margine=f.dopo?Math.round((f.dopo-arrivo)/60000):null;
  return {testa:mpTitolo(f.a.nome,`${ico(MP_VIE_ICONE[f.mezzo],15)} <b>${s?'':'circa '}${inOre(min)}</b> · ${mpKm(km)}`,mpIndietro('Chiudi il percorso')),corpo:
   `<div class="mp-mezzi" role="group" aria-label="Come ci vai">${mezzi.map(m=>{const x=mpStradaPronta(f.da.xy,f.a.xy,m);return click('mpcome:'+m,ico(MP_VIE_ICONE[m],19)+`<b>${x?'':'~'}${inOre(x?x.min:mpStima(m,f.da.xy,f.a.xy))}</b><small>${m}</small>`,m===f.mezzo?'on':'','aria-pressed="'+(m===f.mezzo)+'"')}).join('')}</div>`+
   `<a class="btn ink full" href="${esc(g)}" target="_blank" rel="noopener noreferrer">${ico('Navigation',17)}Avvia in Google Maps</a>`+
   `<ul class="mp-fatti"><li>${ico('MapPin',16)}<span>Da ${esc(f.da.nome)} a ${esc(f.a.nome)}</span></li><li>${ico(s?.linea?'Route':'CircleDotDashed',16)}<span>${s?.linea?'Strada vera':'Stima: la linea unisce i due posti, non è la strada'}</span></li>${parte?`<li>${ico('Clock3',16)}<span>Per arrivare alle ${mpOra(f.entro)} parti alle ${mpOra(parte)}${f.margine?' · con '+f.margine+' minuti di margine':''}</span></li>`:mp.giorno!==during()?'':`<li>${ico('Clock3',16)}<span>Se parti adesso arrivi alle ${(mp.prova?mpOra:mpOraQui)(arrivo)}${margine!=null&&margine<600?margine>=0?' · '+inOre(margine)+' di margine':' · '+inOre(-margine)+' di ritardo':''}</span></li>`}${s?.salita>8?`<li>${ico('Mountain',16)}<span>${Math.round(s.salita)} m di salita</span></li>`:''}${s?.cambi!=null?`<li>${ico('ArrowRightLeft',16)}<span>${s.cambi?mpPlurale(s.cambi,'cambio','cambi'):'Diretto'}${s.piedi?' · '+mpKm(s.piedi)+' a piedi':''}</span></li>`:''}</ul>`+
   (s?'':`<small class="mp-piccolo">${f.attesa?'Cerco la strada…':f.mezzo==='Mezzi'?'Tempo stimato dalla distanza: per orari e linee apri Google Maps.':'Tempo e linea stimati: la strada vera arriva appena c’è rete.'}</small>`)+
   (prima?.altre?.length?mpSezione('Quale strada','<div class="mp-due">'+[prima,...prima.altre].map((x,i)=>click('mpstrada:'+i,`<b>${inOre(x.min)}</b><small>${mpKm(x.km)}${x.salita>8?' · '+Math.round(x.salita)+' m di salita':''}</small>`,x===s?'on':'','aria-pressed="'+(x===s)+'"')).join('')+'</div>'):'')+
   (s?.soluzioni?mpSezione('Orari',s.soluzioni.map(x=>`<div class="mp-soluzione"><b>${mpOra(Date.parse(x.parte))} – ${mpOra(Date.parse(x.arriva))}</b><small>${inOre(x.min)} · ${x.cambi?mpPlurale(x.cambi,'cambio','cambi'):'diretto'}</small><div class="mp-tratte">${x.tratte.map(t=>t.tipo==='piedi'?ico('Footprints',14):`<span style="--linea:#${esc((t.colore||'5a56b8').replace(/[^0-9a-f]/gi,''))}">${esc(t.linea||t.tipo)}</span>`).join('')}</div></div>`).join('')+'<small class="mp-piccolo">Orari da <a href="https://transitous.org/sources/" target="_blank" rel="noopener">Transitous</a>.</small>'):'')+
   (s?.passi?.length?mpSezione('Passo per passo','<ol class="mp-passi">'+s.passi.map(p=>`<li><span>${esc(p.testo)}</span>${p.km>.02?'<small>'+mpKm(p.km)+'</small>':''}</li>`).join('')+'</ol>'):'')+
   (s&&f.mezzo!=='Mezzi'?'<small class="mp-piccolo">Strade da '+(s.fonte==='osrm'?'OSRM':'Valhalla')+' (FOSSGIS) · '+MP_OSM+'</small>':'')}
 },
 tratta(f){
  const c=mpCollegamenti().find(c=>c.k===f.k);if(!c)return {testa:mpTitolo('Spostamento','',mpIndietro()),corpo:''};
  const [i,n]=MP_MEZZI[c.tipo];
  return {testa:mpTitolo(c.da.nome+' → '+c.a.nome,esc(n+(c.min?' · '+inOre(c.min):'')+' · '+mpKm(c.km)+(c.tipo==='volo'||c.tipo==='treno'?' in linea d’aria':'')),mpIndietro('Chiudi'),mpNumero(ico(i,19),'icona')),corpo:(c.b?mpFila(mpTasto('ticket:'+c.b.id,'Ticket','Apri il biglietto','ink'),mpTasto('mpgiorno:'+boundDay(c.b.date),'CalendarDays','Quel giorno')):mpFila(mpTasto('task:ride'+c.s.id,'Plus','Aggiungi il trasporto','ink'),mpTasto('mpgiorno:'+c.s.start,'CalendarDays','Quel giorno')))+
   `<ul class="mp-fatti">${c.b?`<li>${ico('Clock3',16)}<span>${esc(short(c.b.date)+' alle '+c.b.dep+' → '+(c.b.end!==c.b.date?short(c.b.end)+' ':'')+'alle '+c.b.arr)}</span></li>${isBooked(c.b)||mancante(c.b)?`<li>${ico(isBooked(c.b)?'CalendarCheck2':'CircleAlert',16)}<span>${isBooked(c.b)?'Prenotato':'Da prenotare'}</span></li>`:''}`:`<li>${ico('CircleAlert',16)}<span>${c.manca?(finito()?'Non avevi segnato come vi siete spostati':'Non hai ancora scelto come spostarti'):'Lo spostamento è scritto nel programma'}</span></li>`}</ul>`+'<small class="mp-piccolo">'+(c.tipo==='auto'&&mpStradaPronta(c.da.xy,c.a.xy,'Auto o taxi')?'La linea segue la strada vera.':c.manca?'La linea punteggiata dice solo che le due città sono una dopo l’altra.':'La linea è indicativa, non segue il percorso vero.')+'</small>'}
 },
 vicini(f){return {testa:mpTitolo(mpPlurale(f.ids.length,'cosa','cose')+' nello stesso posto','Scegline una',mpIndietro('Chiudi')),corpo:'<div class="mp-elenco">'+f.ids.map(id=>{const l=mpLuogo(id);return l?mpRiga('mpscegli:'+id,mpNumero(ico(l.icona||MP_ICONE[l.tipo],15),'icona'),l.nome,esc(l.attivita?.[0]?short(l.attivita[0].date)+(l.attivita[0].time?' alle '+l.attivita[0].time:''):l.dove||MP_TIPI[l.tipo]||''),ico('ChevronRight',16)):''}).join('')+'</div>'}},
 segnali(){
  const d=mp.giorno,{errori,consigli}=mpSegnali(d),ora=v=>v.r.time||'',fine=v=>v.b&&v.mezzo?v.b.arr:v.r.until||'';
  const cambia=v=>v.r.booking?mpTasto('ticket:'+v.b.id,'Ticket','Apri la prenotazione'):mpTasto('activity:'+v.r.id,'Clock3','Cambia l’orario'),dice=p=>p.altre?`«${p.a.nome}» (dalle ${ora(p.a)}${p.a.mezzo?' alle '+(p.a.b.end!==p.a.b.date?fine(p.a)+' del '+short(p.a.b.end):fine(p.a)):''}) si accavalla con altre ${p.altre} cose. Controlla data e ora.`:p.tipo==='accavallate'?`«${p.a.nome}» finisce alle ${fine(p.a)}, ma «${p.b.nome}» comincia alle ${ora(p.b)}.`:p.tipo==='poco-tempo'?`Da «${p.a.nome}» a «${p.b.nome}» mancano circa ${inOre(Math.max(1,Math.round(p.minuti||0)))}.`:p.tipo==='troppo-piena'?'Forse è meglio togliere o spostare qualcosa.':p.tipo==='lungo'?`Per «${p.b.nome}» fate un giro lungo e poi tornate.`:'Tornate più volte nella stessa zona.';
  const voce=p=>`<div class="mp-segnale"><b>${esc(MP_GUAI[p.tipo][1])}</b><p>${esc(dice(p))}</p>${p.sposta||p.tipo==='accavallate'||p.tipo==='poco-tempo'?mpFila(cambia(p.sposta||p.b),!(p.sposta||p.b).r.booking?mpTasto('mpsalta:'+(p.sposta||p.b).r.id,'X','Salta'):''):''}</div>`;
  return {testa:mpTitolo(errori.length?mpPlurale(errori.length,'orario da sistemare','orari da sistemare'):'Consigli sulla giornata',esc(cap(long(d))),mpIndietro('Chiudi')),corpo:errori.map(voce).join('')+(consigli.length?mpSezione(errori.length?'Consigli':'',consigli.map(voce).join('')):'')+(errori.length+consigli.length?'':'<p class="mp-vuoto">Qui è tutto a posto.</p>')+mpFila(mpTasto('mpottimizza','Route','Riordina'))}
 },
 guai(){return {testa:mpTitolo('Da sistemare','Quello che non torna nel giro',mpIndietro('Chiudi')),corpo:'<div class="mp-elenco">'+mpGuaiViaggio().map(g=>mpRiga(g.fai,mpNumero(ico(g.ico,15),'icona s-conflitto'),g.testo,esc(g.sotto),ico('ChevronRight',16))).join('')+'</div>'}},
};
// ---- L'aspetto della cartina: il foglio che si apre dal pulsante coi livelli
MP_FOGLI.aspetto=()=>{
 const p=mpPreferenze(),l=p.livelli,scelta=(k,nome)=>`<div class="mp-scegli" role="group" aria-label="${nome}"><span>${nome}</span><div>${Object.entries(MP_SCELTE[k]).map(([v,n])=>click('mppref:'+k+':'+v,n,p[k]===v?'on':'','aria-pressed="'+(p[k]===v)+'"')).join('')}</div></div>`,si=(k,n)=>mpInterruttore('mpprefsi:'+k,n,!!p[k]),liv=(k,n)=>mpInterruttore('mplivello:'+k,n,!!l[k]);
 const buio=temaVero()==='dark',stile=(k,n)=>click('mpcarta:'+k,`<img src="${esc(MP_ANTEPRIME[k==='standard'&&buio?'standard-scura':k==='semplice'&&buio?'semplice-scura':k])}" alt="" width="104" height="72"><span>${n}</span>`,'mp-carta '+(p.carta===k?'on':''),'aria-pressed="'+(p.carta===k)+'"');
 return {testa:mpTitolo('Aspetto della mappa','Come si vede la cartina',mpIndietro('Chiudi')),corpo:
  '<div class="mp-carte">'+Object.entries(MP_CARTE).map(([k,n])=>stile(k,n)).join('')+click('mptre',`<img src="${esc(MP_ANTEPRIME[buio||p.carta==='scura'?'tre-scura':'tre'])}" alt="" width="104" height="72"><span>3D</span>`,'mp-carta '+(p.tre?'on':''),'aria-pressed="'+!!p.tre+'"')+'</div>'+
  `<small class="mp-piccolo">Standard segue il tema chiaro o scuro. Il 3D si aggiunge allo stile scelto.${p.carta==='satellite'?' Le foto dal satellite sono del 2016: vanno bene per una città, non per un portone.':''} ${(p.carta==='satellite'?MP_CREDITI.satellite:'')+MP_CREDITI.strade}</small>`+
  mpSezione('Che cosa vedi',`<div class="mp-scegli" role="group" aria-label="Fotografie"><span>Fotografie</span><div>${Object.entries(MP_QUANTE_FOTO).map(([v,n])=>click('mppref:foto:'+v,n,p.foto===v?'on':'','aria-pressed="'+(p.foto===v)+'"')).join('')}</div></div>`+(p.foto==='risparmio'?'<small class="mp-piccolo">Foto più piccole, e gallerie solo quando le apri.</small>':'')+si('nomi','Nomi sulla cartina')+mpInterruttore('mpposizione','La mia posizione',!!p.posizione))+
  mpSezione('Legenda',mpLegenda())+
  `<details class="mp-altre"${mp.altreAperte?' open':''}><summary data-altre>${ico('SlidersHorizontal',16)}<span>Altre regolazioni</span>${ico('ChevronDown',16)}</summary>`+
   scelta('densita','Quanti segnaposti')+scelta('testo','Nomi sulla cartina')+scelta('linee','Linee dei percorsi')+si('numeri','Numeri delle tappe')+si('tempi','Tempi sui percorsi')+si('calmo','Animazioni ridotte')+
   mpSezione('Sulla cartina',Object.entries(MP_LIVELLI).map(([k,n])=>liv(k,n)).join(''))+
   mpSezione('Per i percorsi in città',`<div class="mp-fila">${['Mezzi','Auto o taxi','A piedi'].map(m=>click('mpmezzo:'+m,ico(MP_VIE_ICONE[m],17)+'<span>'+m+'</span>','mp-tasto '+(p.mezzo===m?'ink':''),'aria-pressed="'+(p.mezzo===m)+'"')).join('')}</div>`)+'</details>'+
  mpFila(mpTasto('mpdiserie','RotateCcw','Ripristina'))}
};
function mpApriFoglio(tipo,dati={},{altezza=1}={}){
 if(!mp.scelto&&!mp.foglio)mp.prima={altezza:mp.altezza,su:$('.mp-corpo')?.scrollTop||0,fuoco:mpFuocoOra(),...mpCameraOra()};
 if(mp.foglio&&mp.foglio.tipo!==tipo){const f=mp.foglio,p=mp.punto;f.chiudi?.();mp.zona=null;if(tipo==='punto')mp.punto=p;mp.foglio=f}
 mp.dietro=mp.foglio?mp.dietro:mp.scelto;mp.foglio={tipo,ritorno:mp.foglio?.ritorno||mp.ritorno,...dati};mp.ritorno='';mp.ventaglio=tipo==='vicini'?mp.ventaglio:null;
 $('.mp-corpo').scrollTop=0;mpAggiorna();mpAltezza(altezza,{insegui:false});mpFuocoTitolo()
}
const mpElencoVicini=l=>mpApriFoglio('vicini',{ids:l.map(x=>x.id)});
// Chiudendo un foglio si torna alla scheda da cui l'avevi aperto, se c'era
function mpTorna(){
 const era=mp.foglio,r=era?.ritorno;if(r){mpPulisci();return go(r)}
 if(era&&mp.dietro&&mpLuogo(mp.dietro)){mpPulisci();mp.scelto=mp.dietro;mp.dietro=null;return mpAggiorna()}
 // La scheda aveva spostato la cartina: chiudendola si torna a guardare quello che si vedeva, se intanto non l'hai mossa tu
 const p=mp.prima;mp.dietro=null;mpDeseleziona();
 if(p?.camera&&!mp.mossa&&p.dove===mpDoveGuardo())mpMuovi({...p.camera,duration:mpAnima(450)})
}
// Uno strumento aperto da un'altra pagina: quando ha finito, si torna lì
function mpFinito(){const r=mp.foglio?.ritorno;if(r){mpPulisci();go(r)}else mp.foglio=null}
function mpPercorso(da,a,altro={}){
 const mezzo=altro.mezzo||mpMezzo(da.xy,a.xy);
 mpApriFoglio('percorso',{k:da.xy+'>'+a.xy,da,a,mezzo,...altro});mpInquadra([da.xy,a.xy],{ms:500,max:16});mpCercaStrada()
}
function mpCercaStrada(){
 const f=mp.foglio;if(f?.tipo!=='percorso')return;const s=mpStradaPronta(f.da.xy,f.a.xy,f.mezzo),quando=f.entro||Date.now();
 // Gli orari dei mezzi valgono per la loro ora; una strada tenuta sul telefono non ha le alternative: si richiede, e intanto si vede quella
 const vecchia=s&&(s.soluzioni?Math.abs(s.quando-quando)>600000:!s.altre&&navigator.onLine!==false);if(s&&!vecchia)return;
 f.attesa=true;mpChiediStrada(f.da.xy,f.a.xy,f.mezzo,{vivo:!!f.da.vivo,quando:s?.soluzioni?quando:f.entro||0,rifai:!!s,arrivo:!!f.entro}).catch(()=>{}).finally(()=>{f.attesa=false;if(mp.foglio===f)mpAggiorna()})
}
// Verso un luogo: da dove sei; se non lo so, dal posto prima nel programma, o dall'hotel
function mpVerso(l){
 const v=mpGiornata(mp.giorno).voci.find(v=>v.luogo===l),t=v&&mpTratti(mp.giorno).find(t=>!t.libro&&t.v===v),oggi=mp.giorno===during(),casa=mpCasa();
 const da=mpFresca()&&(oggi||!t)&&distance(mpIo.xy,l.xy)<400?{nome:'dove sei',xy:mpIo.xy,vivo:true}:t?t.da:casa&&casa.l!==l?{nome:casa.b.name,xy:casa.l.xy}:null;
 if(!da||lontano(da.xy,l.xy))return window.open(`https://www.google.com/maps/dir/?api=1&destination=${l.xy}`,'_blank','noopener');
 mpPercorso(da,{nome:l.nome,xy:l.xy},{mezzo:t&&t.da===da?t.mezzo:undefined,entro:!da.vivo&&v?.inizio||0,margine:anticipo(v?.fissa),dopo:da.vivo&&v?.inizio||0})
}
