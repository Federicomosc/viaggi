/* La mappa, 10 · I consigli: l'ordine migliore, il Piano B, il ritmo della giornata, fin dove arrivo. Propone, non cambia niente da solo */
const mpIntensita=d=>{
 const c=mpConti(d),salita=mpTratti(d).filter(t=>!t.libro&&t.mezzo==='A piedi').reduce((n,t)=>n+(mpStradaPronta(t.da.xy,t.a.xy,t.mezzo)?.salita||0),0);
 return {...K.giro.intensita({kmPiedi:c.piedi,attivita:c.n,oreFuori:c.ore,cambi:c.cambi,pause:c.pause,salita}),salita}
};
// Cambia gli orari di alcune attività, con «Annulla». Le prenotazioni non passano mai di qui
function mpCambiaAttivita(cambi,testo){
 const prima=cambi.map(([a])=>[a.id,{date:a.date,time:a.time,until:a.until}]);
 for(const [a,x] of cambi)Object.assign(a,x);
 save('',true);
 conAnnulla('orari:'+T.id,testo,()=>{for(const [id,x] of prima){const a=get('activities',id);if(a)Object.assign(a,x)}save('Rimesso com’era',true)})
}

// ---- L'ordine migliore della giornata
const mpOrdine=d=>mpUnaVolta('ordine'+d+mpStradeVersione+(d===during()?Math.floor(Date.now()/300000):''),()=>{const g=mpGiornata(d),ora=d===during()?Date.now():-Infinity;
 // I pasti, l'alba e la sera hanno la loro ora apposta: si riordina solo il resto, dalle 9 alle 18
 const mattina=mpGiornoDalle(d,'09:00'),sera=mpGiornoDalle(d,'18:00'),voci=g.voci.map(v=>v.inizio<=ora?{...v,fatta:true}:v.r.kind==='food'||v.inizio&&(v.inizio<mattina||v.inizio>=sera)?{...v,fissa:true}:v);
 return K.giro.ottimizza(voci,mpMinuti,g.partenza?.vago?null:g.partenza?.xy,g.rientro?.vago?null:g.rientro?.xy,ora)});
const mpLineaDi=(d,ids)=>{const g=mpGiornata(d),l=[g.partenza?.vago?null:g.partenza?.xy,...ids.map(i=>g.voci.find(v=>v.id===i)).filter(v=>v?.xy&&!v.annullata&&(!v.vago||v.mezzo)).flatMap(v=>[v.xy,v.arrivo]),g.rientro?.vago?null:g.rientro?.xy].filter(validXY);return l.slice(1).map((a,i)=>({k:'o'+i,da:l[i],a}))};
MP_FOGLI.ottimizza=f=>{
 const d=f.d,g=mpGiornata(d),o=mpOrdine(d),nome=id=>g.voci.find(v=>v.id===id),dopo=f.scelta!=='prima';
 const vicine=mpUnaVolta('vicine',()=>K.giro.vicineInGiorniDiversi(days().map(x=>({d:x,voci:mpGiornata(x).voci})))).filter(v=>v.giorni.includes(d)).slice(0,2);
 const idee=mpIdeeTutte().filter(x=>x.xy).map(x=>({x,p:K.giro.quandoVisitare({xy:x.xy,durata:mpDurataIdea(x.idee[0])},[mpGiornoDati(d)],mpMinuti)[0]})).filter(({p})=>p?.sta&&p.voto==='consigliato').sort((a,b)=>a.p.deviazione-b.p.deviazione).slice(0,3);
 const altri=mpSezione('Cose vicine in giorni diversi',vicine.map(v=>{const i=v.giorni[0]===d?0:1,altro=v.giorni[1-i],a=nome(v.ids[i]),b=mpGiornata(altro).voci.find(x=>x.id===v.ids[1-i]);return b&&a&&!b.r.booking?mpRiga('mpporta:'+b.r.id+':'+d,mpNumero(ico('CalendarDays',15),'icona'),b.nome,esc('È '+short(altro)+', a '+mpKm(v.km)+' da «'+a.nome+'»: tocca per portarla qui'),ico('Plus',16)):''}).join(''))+
  mpSezione('Idee che ci stanno',idee.map(({x,p})=>mpRiga('mpmetti:'+x.id+':'+d,mpNumero(ico('Bookmark',15),'icona'),x.nome,esc((p.deviazione>=1?'+'+inOre(p.deviazione)+' di strada':'È di strada')+(p.inizio?' · verso le '+mpOra(p.inizio):'')),ico('Plus',16))).join(''));
 if(!o)return {testa:mpTitolo('La giornata è già in ordine',esc(long(d)),mpIndietro('Chiudi')),corpo:mpGuaiGiorno(mpProblemi(d),g,true)+(altri||'<p class="mp-vuoto">Cambiando l’ordine non risparmieresti almeno dieci minuti di strada.</p>')+mpFila(mpTasto('mppianob','ArrowRightLeft','Piano B'))};
 const ids=dopo?o.ordine:g.voci.map(v=>v.id),fisse=g.voci.filter(v=>v.fissa&&!v.annullata).length,km=l=>mpLineaDi(d,l).reduce((s,x)=>s+distance(x.da,x.a)*1.3,0),meno=km(g.voci.map(v=>v.id))-km(o.ordine);let n=0;
 return {testa:mpTitolo('Puoi risparmiare '+inOre(o.risparmio),esc((meno>=.3?'E circa '+mpKm(meno)+' di strada · ':'')+long(d)),mpIndietro('Chiudi')),corpo:
  `<div class="mp-due" role="group" aria-label="Confronta">${[['prima','Com’è adesso',o.prima],['dopo','Proposta',o.dopo]].map(([k,t,m])=>click('mpconfronta:'+k,`<b>${t}</b><small>${inOre(m)} di strada</small>`,(f.scelta||'dopo')===k?'on':'','aria-pressed="'+((f.scelta||'dopo')===k)+'"')).join('')}</div>`+
  (fisse?info((fisse===1?'La prenotazione resta':'Le '+fisse+' prenotazioni restano')+' al loro orario.','CalendarCheck2'):'')+
  mpFila(mpTasto('mpapplica','Check','Usa la proposta','ink'),mpTasto('mpindietro','X','Mantieni il programma'))+
  '<div class="mp-elenco">'+ids.map(id=>{const v=nome(id);if(!v||v.annullata)return '';const t=o.orari.get(id),nuovo=dopo&&t?mpOra(t.inizio):v.r.time,cambia=dopo&&t&&nuovo!==v.r.time;n++;return `<div class="mp-riga ferma">${mpNumero(v.fissa?ico('CalendarCheck2',15):n,v.fissa?'icona':cambia?'s-prossima':'')}<span class="rowtext"><b>${esc(v.nome)}</b><small>${cambia?`<s>${esc(v.r.time)}</s> <em>${nuovo}</em>`:esc(nuovo||'Senza orario')}${v.fissa?' · fisso':''}</small></span></div>`}).join('')+'</div>'+
  altri+'<small class="mp-piccolo">I tempi sono stime. Kippu non conosce gli orari di apertura: controllali prima di confermare.</small>'}
};
function mpOttimizza(d=mp.giorno){
 if(mp.vista!=='giorno'){mp.giorno=day=d;mpVista('giorno',{inquadra:false})}
 mpApriFoglio('ottimizza',{d,k:d,scelta:'dopo',linee(){
  const o=mpOrdine(d),g=mpGiornata(d);if(!o)return mpTratti(d).map(t=>({k:t.k,tipo:MP_DISEGNO[t.mezzo]||'auto',da:t.da.xy,a:t.a.xy,stima:true}));
  const dopo=mp.foglio?.scelta!=='prima',a=mpLineaDi(d,g.voci.map(v=>v.id)),b=mpLineaDi(d,o.ordine);
  return [...(dopo?a:b).map(x=>({...x,k:'v'+x.k,tipo:'boh',spenta:true})),...(dopo?b:a).map(x=>({...x,tipo:dopo?'auto':'mezzi',scelta:true}))]
 }});
 mpInquadraVista()
}
// I numeri sui segnaposti seguono la proposta che stai guardando
const mpNumeriProposti=()=>{const f=mp.foglio;if(f?.tipo!=='ottimizza'||f.scelta==='prima')return null;const o=mpOrdine(f.d);if(!o)return null;let n=0;const g=mpGiornata(f.d);return new Map(o.ordine.filter(i=>{const v=g.voci.find(v=>v.id===i);return v&&!v.annullata&&v.luogo?.xy&&!(v.vago&&!v.mezzo)&&!(v.b?.type==='hotel'&&v.r.booking)}).map(i=>[i,++n]))};
function mpApplica(){
 const f=mp.foglio,o=f&&mpOrdine(f.d);if(!o)return;
 const g=mpGiornata(f.d),cambi=[...o.orari].flatMap(([id,t])=>{const v=g.voci.find(v=>v.id===id);return v&&!v.r.booking&&v.inizio?[[get('activities',v.r.id),{time:mpOra(t.inizio),until:v.r.until?mpOra(t.fine):v.r.until}]]:[]}).filter(([a])=>a);
 mp.foglio=null;mpCambiaAttivita(cambi,'Giornata riordinata')
}
function mpPorta(id,d){
 const a=get('activities',id);if(!a)return;const era={date:a.date,time:a.time,until:a.until},l=mpLuogoDi('attivita',id);
 const p=l?.xy&&K.giro.quandoVisitare({xy:l.xy,durata:45},[mpGiornoDati(d)],mpMinuti)[0],durata=a.time&&a.until?minuti(a.until)-minuti(a.time):0;
 const ora=p?.sta&&p.inizio?mpOra(p.inizio,d):a.time;mp.foglio=null;
 mpCambiaAttivita([[a,{date:d,time:ora,until:a.until&&ora!==era.time?mpOra(p.inizio+durata*60000,d):a.until}]],'«'+a.name+'» spostata a '+short(d))
}
const minuti=t=>+t.slice(0,2)*60+ +t.slice(3,5);

// ---- Piano B: che cosa è successo, e che cosa si può fare
const MP_IMPREVISTI={pioggia:['Piove','CloudRain','Che cosa si sposta e dove andare al coperto'],ritardo:['Siamo in ritardo','AlarmClock','Sposto in avanti quello che resta'],chiuso:['Un posto è chiuso','X','Un’alternativa o un altro giorno'],stanchi:['Siamo stanchi','Coffee','Una giornata più leggera'],saltata:['Prenotazione saltata','CalendarClock','Riempio il buco'],tempo:['Abbiamo tempo libero','Clock3','Che cosa ci sta qui vicino']};
const mpAllAperto=v=>/parco|park|giardin|garden|spiaggia|beach|mont|vulcan|trek|escurs|cascat|lago|belvedere|panoram|osservator|bambù|bosco|mercato|passeggi|crocier|snork|surf|kayak|ghiacci|geyser|zoo|santuario/i.test(v.nome);
const mpRestano=d=>{const {stati}=mpStati(d);return mpGiornata(d).voci.filter(v=>!v.annullata&&!v.r.booking&&!['fatta'].includes(stati.get(v.id)))};
// Un altro giorno nella stessa città, asciutto se il meteo si conosce, e con posto
function mpAltroGiorno(v,asciutto=false){
 const s=cityAt(v.r.date),l=days().filter(d=>d!==v.r.date&&d>=oggiLi()&&cityAt(d)===s&&!T.daysOff.includes(d)&&!(asciutto&&mpPiove(d)));
 const xy=v.xy;return (xy?K.giro.quandoVisitare({xy,durata:v.fine&&v.inizio?(v.fine-v.inizio)/60000:60},l.map(mpGiornoDati),mpMinuti).filter(p=>p.sta).map(p=>p.d):l.filter(d=>mpGiornata(d).voci.length<4))[0]
}
const mpSeparabile=v=>mpRiga(v.luogo?'mpscegli:'+v.luogo.id:v.ref,mpNumero(ico(v.icona||'MapPin',15),'icona'),v.nome,esc(v.r.time||'Senza orario'));
const mpProposta=(v,asciutto)=>{const d=mpAltroGiorno(v,asciutto);return `<div class="mp-proposta">${mpSeparabile(v)}<div class="mp-fila">${d?mpTasto('mpporta:'+v.r.id+':'+d,'CalendarDays','Sposta a '+short(d),'ink'):days().length>1?mpTasto('spostavisita:'+v.r.id,'CalendarDays','Altro giorno'):''}${mpTasto('mpsalta:'+v.r.id,'X','Salta')}</div></div>`};
MP_FOGLI.pianob=f=>{
 const d=f.d,resta=mpRestano(d),m=f.motivo;
 if(!m)return {testa:mpTitolo('Piano B',esc(long(d)+' · che cosa è successo?'),mpIndietro('Chiudi')),corpo:mpMeteoRiga(d,mpCasa()?.l.xy||stopXY(cityAt(d)),true)+'<div class="mp-elenco">'+Object.entries(MP_IMPREVISTI).map(([k,[n,i,s]])=>mpRiga('mpimprevisto:'+k,mpNumero(ico(i,16),'icona'),n,s,ico('ChevronRight',16))).join('')+'</div>'};
 const testa=mpTitolo(MP_IMPREVISTI[m][0],esc(MP_IMPREVISTI[m][2]),mpIndietro('Chiudi')),vuoto=t=>`<p class="mp-vuoto">${t}</p>`,cerca=(cat,t)=>mpTasto('mpesploraqui:'+cat,MP_CATEGORIE[cat][1],t);
 const idee=(quali,n=3)=>mpIdeeTutte().filter(x=>x.xy&&quali(x)).map(x=>({x,p:K.giro.quandoVisitare({xy:x.xy,durata:mpDurataIdea(x.idee[0])},[mpGiornoDati(d)],mpMinuti)[0]})).filter(({p})=>p&&p.voto!=='difficile').slice(0,n).map(({x,p})=>mpRiga('mpmetti:'+x.id+':'+d,mpNumero(ico('Bookmark',15),'icona'),x.nome,esc(p.inizio?'Ci sta verso le '+mpOra(p.inizio):'Vicino a dove siete'),ico('Plus',16))).join('');
 if(m==='pioggia'){const fuori=resta.filter(mpAllAperto);return {testa,corpo:mpMeteoRiga(d,mpCasa()?.l.xy||stopXY(cityAt(d)),true)+(fuori.length?mpSezione('All’aperto oggi',fuori.map(v=>mpProposta(v,true)).join('')):vuoto('In questa giornata non vedo cose all’aperto.'))+mpSezione('Al coperto, tra le tue idee',idee(x=>['cultura','shopping','caffe','mangiare','esperienze'].includes(mpCatIdea(x.idee[0]))))+mpSezione('Al coperto qui vicino',mpFila(cerca('cultura','Musei e cultura'),cerca('shopping','Negozi'),cerca('caffe','Un caffè')))}}
 if(m==='ritardo'){
  const min=f.min||30,{voci}=mpGiornata(d),mosse=resta.filter(v=>v.r.time&&!v.fissa),dopo=voci.filter(v=>!v.annullata).map(v=>mosse.includes(v)?{...v,inizio:v.inizio+min*60000,fine:v.fine+min*60000}:v),urti=K.giro.problemi(dopo,mpMinuti).filter(p=>p.tipo==='accavallate'||p.tipo==='poco-tempo');
  return {testa,corpo:`<div class="mp-fila">${[15,30,45,60,90].map(x=>click('mpritardo:'+x,inOre(x),'filter '+(x===min?'on':''),'aria-pressed="'+(x===min)+'"')).join('')}</div>`+(mosse.length?'<div class="mp-elenco">'+mosse.map(v=>`<div class="mp-riga ferma">${mpNumero(ico(v.icona||'MapPin',15),'icona')}<span class="rowtext"><b>${esc(v.nome)}</b><small><s>${esc(v.r.time)}</s> <em>${mpOra(v.inizio+min*60000)}</em></small></span></div>`).join('')+'</div>'+(urti.length?`<div class="mp-nota guaio alto">${ico('CircleAlert',18)}<span><b>Così qualcosa non torna</b><small>${esc(urti.slice(0,2).map(p=>p.ids.slice(0,2).map(i=>mpNomeVoce(d,i)).join(' e ')).join(' · '))}: forse conviene saltare una cosa.</small></span></div>`:'')+mpFila(mpTasto('mpsposta:'+min,'Check','Sposta di '+inOre(min),'ink'))+(urti.length?mpSezione('Oppure salta',mosse.map(v=>mpRiga('mpsalta:'+v.r.id,mpNumero(ico('X',14),'icona'),v.nome,v.facoltativa?'Facoltativa':esc(v.r.time))).join('')):''):vuoto('Oggi non restano attività con orario da spostare. Le prenotazioni restano dove sono.'))}
 }
 if(m==='chiuso'){const v=resta.find(v=>v.r.id===f.quale);return {testa,corpo:v?mpProposta(v)+mpSezione('Qualcosa di simile qui vicino',mpFila(cerca(mpCatIdea({name:v.nome}),MP_CATEGORIE[v.r.kind==='food'?'mangiare':mpCatIdea({name:v.nome})][0]),cerca('vedere','Da vedere')))+mpSezione('Tra le tue idee',idee(()=>true)):resta.length?mpSezione('Quale?',resta.map(v=>mpRiga('mpchiuso:'+v.r.id,mpNumero(ico(v.icona||'MapPin',15),'icona'),v.nome,esc(v.r.time||'Senza orario'),ico('ChevronRight',16))).join('')):vuoto('Non restano attività in questa giornata.')}}
 if(m==='stanchi'){const casa=mpCasa(),peso=v=>(v.facoltativa?-1000:0)-(casa&&v.xy?distance(v.xy,casa.l.xy):0),l=[...resta].filter(v=>!v.fissa).sort((a,b)=>peso(a)-peso(b)).slice(0,3),i=mpIntensita(d);return {testa,corpo:`<p class="mp-riassunto">La giornata è <b>${esc(i.livello)}</b>. Queste sono le cose più facili da togliere.</p>`+(l.length?l.map(v=>mpProposta(v)).join(''):vuoto('Non resta niente da togliere: le prenotazioni sono fisse.'))+mpFila(casa?mpTasto('mpcasa','BedDouble','Torna in hotel'):'',cerca('caffe','Una pausa'),cerca('natura','Un parco'))}}
 // Prenotazione saltata o tempo libero: quello che ci sta nel buco
 const buco=mpLiberi(d).sort((a,b)=>b.netto-a.netto)[0],libri=mpGiornata(d).voci.filter(v=>v.r.booking&&!v.mezzo&&v.b.type!=='hotel');
 return {testa,corpo:(m==='saltata'&&libri.length?mpSezione('Quale?',libri.map(v=>mpRiga('ticket:'+v.b.id,mpNumero(ico('Ticket',15),'icona'),v.nome,'Aprila per toglierla o cambiarne l’orario',ico('ChevronRight',16))).join('')):'')+(buco?`<p class="mp-riassunto">Il buco più lungo è di <b>${inOre(Math.floor(buco.netto/5)*5)}</b>, dalle ${mpOra(buco.da)} alle ${mpOra(buco.a)}.</p>`:'')+mpSezione('Tra le tue idee',idee(()=>true,4))+mpSezione('Qui vicino, per il tempo che avete',mpFila(...Object.entries(MP_TEMPI).map(([k,n])=>mpTasto('mptempo:'+k,'Clock3',n))))}
};
const mpPianoB=(motivo='')=>mpApriFoglio('pianob',{d:mp.vista==='adesso'?during()||mp.giorno:mp.giorno,k:'b',motivo});
function mpSpostaTutto(min){
 const f=mp.foglio,l=mpRestano(f.d).filter(v=>v.r.time&&!v.fissa&&v.inizio);
 // Dopo mezzanotte non ci va nessuno: quelle restano dove sono
 const cambi=l.flatMap(v=>{const t=mpOra(v.inizio+min*60000);return t>v.r.time?[[get('activities',v.r.id),{time:t,until:v.r.until&&mpOra(v.fine+min*60000)>t?mpOra(v.fine+min*60000):''}]]:[]});
 mp.foglio=null;mpCambiaAttivita(cambi,'Spostate in avanti di '+inOre(min))
}
function mpSalta(id,rimetti=false){
 const a=get('activities',id);if(!a)return;if(mp.foglio?.motivo!=='pioggia')mp.foglio=null;
 mpSegna('x-a'+id,rimetti?null:'1');
 if(!rimetti)conAnnulla('salta:'+id,'«'+a.name+'» saltata',()=>mpSegna('x-a'+id,null,'Rimessa nella giornata'))
}

// ---- Il meteo, ora per ora: solo se mancano meno di due settimane. Se non c'è, non se ne parla
const mpTempi=new Map();
async function mpChiediMeteo(xy,k){
 if(navigator.onLine===false)return;mpTempi.set(k,{quando:Date.now(),d:mpTempi.get(k)?.d});
 try{const r=await fetch('https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:xy[0].toFixed(1),longitude:xy[1].toFixed(1),hourly:'precipitation_probability,precipitation,temperature_2m,weather_code',forecast_days:14,timezone:'auto'}),{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();const {hourly:h}=await r.json();mpTempi.set(k,{quando:Date.now(),d:h.time.map((t,i)=>({t,p:h.precipitation_probability?.[i]||0,mm:h.precipitation[i],g:Math.round(h.temperature_2m[i]),c:h.weather_code[i]}))});mpMemoria.v=-1;mpFraPoco()}catch{}
}
function mpMeteo(d,xy){
 if(!validXY(xy)||d<oggiLi()||d>plus(oggiLi(),13))return null;
 const k=xy.map(n=>n.toFixed(1)).join(),m=mpTempi.get(k);if(!m||Date.now()-m.quando>3600000)void mpChiediMeteo(xy,k);
 return m?.d?.filter(o=>o.t.startsWith(d)&&+o.t.slice(11,13)>=8&&+o.t.slice(11,13)<=21)||null
}
const mpPiove=d=>{const m=mpMeteo(d,mpCasa()?.l.xy||stopXY(cityAt(d)));return !!m?.length&&m.filter(o=>o.p>=55&&o.mm>.2).length>=3};
function mpMeteoRiga(d,xy,sempre=false){
 if(!mpPreferenze().livelli.meteo&&!sempre)return '';
 let m=mpMeteo(d,xy);if(d===during()&&m)m=m.filter(o=>o.t.slice(11,16)>=mpOraQui(Date.now()).slice(0,2)+':00');if(!m?.length)return '';
 const gr=m.map(o=>o.g),bagnate=m.filter(o=>o.p>=50&&o.mm>.1),ora=o=>o.t.slice(11,13),da=bagnate[0],a=bagnate.at(-1);
 const testo=bagnate.length?bagnate.length>m.length*.7?'Pioggia quasi tutto il giorno':'Pioggia probabile'+(da===a?' verso le '+ora(da):' tra le '+ora(da)+' e le '+(+ora(a)+1)):'Niente pioggia prevista';
 const riga=`${ico(bagnate.length?'CloudRain':'Sun',17)}<span>${testo} · ${Math.min(...gr)}°–${Math.max(...gr)}°</span>`;
 return (bagnate.length&&!mp.foglio?click('mpimprevisto:pioggia',riga+ico('ChevronRight',15),'mp-meteo'):`<p class="mp-meteo">${riga}</p>`)+'<small class="mp-piccolo">Previsioni di <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></small>'
}

// ---- Fin dove arrivo? Le zone le calcola Valhalla sulle strade vere
const mpDentro=(xy,g)=>(g.type==='Polygon'?[g.coordinates]:g.coordinates).some(p=>p.reduce((s,anello)=>{let d=false;for(let i=0,j=anello.length-1;i<anello.length;j=i++){const [xi,yi]=anello[i],[xj,yj]=anello[j];if(yi>xy[0]!==yj>xy[0]&&xy[1]<(xj-xi)*(xy[0]-yi)/(yj-yi)+xi)d=!d}return s!==d},false));
MP_FOGLI.zona=f=>{
 const z=mp.zona?.zone,min=l=>z?[...z].reverse().find(x=>mpDentro(l.xy,x.geometria))?.min:null;
 const l=z?[...mpLuoghi().values()].filter(x=>x.xy&&!x.vago&&!x.capo&&distance(x.xy,f.da.xy)<60&&distance(x.xy,f.da.xy)>.04).map(x=>({x,m:min(x)})).filter(x=>x.m).sort((a,b)=>a.m-b.m):[];
 return {testa:mpTitolo('Fin dove arrivo?',esc('Da '+f.da.nome),mpIndietro('Chiudi')),corpo:`<div class="mp-fila">${[['A piedi','Footprints'],['Bici','Bike'],['Auto o taxi','Car']].map(([k,i])=>click('mpzonacome:'+k,ico(i,17)+'<span>'+k+'</span>','mp-tasto '+(f.mezzo===k?'ink':''),'aria-pressed="'+(f.mezzo===k)+'"')).join('')}</div>`+
  (f.errore?`<p class="mp-vuoto">${esc(f.errore)}</p>${mpFila(mpTasto('mpzonacome:'+f.mezzo,'RefreshCw','Riprova'))}`:!z?'<div class="mp-attesa" aria-hidden="true"><i></i><i></i></div>':`<p class="mp-riassunto">I bordi sulla mappa sono a <b>${z.map(x=>x.min).sort((a,b)=>a-b).join(', ').replace(/, (\d+)$/,' e $1')} minuti</b>.</p>`+
   [5,10,15,30].map(m=>mpSezione('Entro '+m+' minuti',l.filter(x=>x.m===m).map(({x})=>mpRiga('mpscegli:'+x.id,mpNumero(ico(MP_ICONE[x.tipo],15),'icona'),x.nome,x.idee.length?'Tra le idee':x.attivita[0]?esc(short(x.attivita[0].date)):MP_TIPI[x.tipo]||'')).join(''))).join('')+(l.length?'':'<p class="mp-vuoto">In questa zona non c’è ancora niente di tuo.</p>')+mpFila(mpTasto('mpesploraqui:vedere','Compass','Che cosa c’è qui','ink')))+'<small class="mp-piccolo">Strade da Valhalla (FOSSGIS) · '+MP_OSM+'. Con i mezzi non si può ancora calcolare.</small>'}
};
function mpZona(da){
 const oggi=mpFresca()&&mp.giorno===during(),l=mp.scelto&&mpLuogo(mp.scelto),casa=mpCasa(),v=mpGiornata(mp.giorno).voci.find(v=>v.xy&&!v.vago);
 da??=l?.xy?{nome:l.nome,xy:l.xy}:oggi?{nome:'dove sei',xy:mpIo.xy,vivo:true}:casa&&!casa.l.vago?{nome:casa.b.name,xy:casa.l.xy}:v?{nome:v.nome,xy:v.xy}:mpMappa&&mpMappa.getZoom()>10?{nome:'il centro della mappa',xy:mpQui()}:null;
 if(!da)return toast('Avvicinati a una città, o accendi la posizione.');
 mpApriFoglio('zona',{k:'z',da,chiudi:()=>{mp.zona=null},mezzo:'A piedi'});void mpZonaCome('A piedi')
}
async function mpZonaCome(m){
 const f=mp.foglio;if(f?.tipo!=='zona')return;f.mezzo=m;f.errore='';mp.zona=null;mpAggiorna();
 try{const z=await mpChiedi('zona?da='+f.da.xy.map(n=>n.toFixed(f.da.vivo?4:5))+'&mezzo='+MP_VIE[m],!!f.da.vivo||mpVivo(f.da.xy));if(mp.foglio!==f||f.mezzo!==m)return;mp.zona=z;const c=z.zone[0]?.geometria,anelli=c?(c.type==='Polygon'?[c.coordinates[0]]:c.coordinates.map(p=>p[0])).flat():[];mpInquadra(anelli.filter((_,i)=>i%5===0).map(([x,y])=>[y,x]),{ms:600,max:16})}
 catch{if(mp.foglio===f)f.errore=navigator.onLine===false?'Serve la rete per calcolarlo.':'Il servizio non risponde: riprova tra poco.'}
 mpAggiorna()
}
