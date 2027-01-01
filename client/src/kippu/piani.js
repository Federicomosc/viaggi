// I PIANI DI UN VIAGGIO: passare dall'uno all'altro, confrontarli, mettere da parte quelli scartati e riprenderli.
// Le regole di chi sta dove sono in lib/piani.ts
const lettereAperte=()=>K.aperti(T),piuPiani=()=>lettereAperte().length>1,inArchivio=()=>[...(T.archivio||'')];
const nomePiano=p=>'«'+T.piani[p]+'»';
const barraPiani=()=>piuPiani()?`<div class="piani"><div role="group" aria-label="Quale piano vuoi vedere?">${lettereAperte().map(k=>click('piano:'+k,'<span>'+esc(T.piani[k])+'</span>',T.piano===k?'current':'','aria-pressed="'+(T.piano===k)+'"')).join('')}</div>${ib('confronta','Columns','Confronta i piani','icon',18)}${ib('piani','Pencil','Nomi, archivio e scelta finale','icon',17)}</div>`:'';
function pianiForm(nuovo=!T.piani){
 const p=T.piani,ora=lettereAperte(),libera=[...'abcdef'].find(k=>!p?.[k]&&(p||k!=='a')),k=!nuovo?ora:p?[libera]:['a','b'];
 if(!libera&&nuovo)return show('Troppi piani','<p>Puoi tenerne sei, archivio compreso. Eliminane uno dall’archivio per farne un altro.</p><div class="actions">'+btn('piani','Apri l’archivio','','btn ink')+'</div>');
 submitBox(!nuovo?'I tuoi piani':ora.length>1?'Un terzo piano':'Aggiungi un altro piano',`${nuovo?`<p>Parte uguale a ${p?esc(nomePiano(T.piano)):'quello di adesso'}: poi togli, sposti e aggiungi quello che vuoi.</p>`:''}
 ${k.map((x,i)=>input(!nuovo?['Primo piano','Secondo piano','Terzo piano'][i]:!p&&x==='a'?'Il viaggio di adesso':'Il nuovo piano',x,p?.[x]||'Piano '+x.toUpperCase(),'text','maxlength="30"')).join('')}
 ${nuovo?'':`<div class="card">${ora.length>1?row('confronta',dot('Columns','blue'),'Confronta i piani','Giorno per giorno, solo quello che cambia'):''}${ora.length<3?row('nuovopiano',dot('Plus','lilac'),'Aggiungi un altro piano','Parte uguale a '+nomePiano(T.piano)):''}${ora.length>1?row('tienipiano',dot('Check','green'),'Scelgo '+nomePiano(T.piano),ora.length>2?'Gli altri vanno in archivio':'L’altro va in archivio'):''}</div>${archivioHTML()}`}
 ${info('Tappe, attività e cose da prenotare cambiano solo nel piano che guardi. Prenotazioni fatte, spese, valigia e documenti sono in comune.')}`,v=>{
  const nomi={...p,...Object.fromEntries(k.map(x=>[x,v[x].trim()]))};
  if(k.some(x=>!nomi[x]))return err('Dai un nome a ogni piano.');
  if(nuovo){K.creaPiani(T,nomi);annulli=[]}else T.piani=nomi;
  save(nuovo?'Ora sei in '+nomePiano(T.piano):'Nomi aggiornati')
 },nuovo?'Crea':'Salva')
}
const archivioHTML=()=>T.archivio?`<b class="sp-tit">In archivio</b><ul class="archivio">${inArchivio().map(p=>`<li><b>${esc(T.piani[p])}</b><span>${btn('confronta:'+p,'Guarda','','textbtn','aria-label="Guarda '+esc(nomePiano(p))+'"')}${btn('riprendipiano:'+p,'Riprendi','','textbtn','aria-label="Riprendi '+esc(nomePiano(p))+'"')}${ib('eliminapiano:'+p,'Trash2','Elimina '+nomePiano(p),'icon',17)}</span></li>`).join('')}</ul>`:'';
// Prenotazioni vere che stanno solo in questi piani: metterli da parte le nasconde, non le disdice
const soloLi=ps=>[...T.books,...(T.nascoste?.books||[])].filter(b=>isBooked(b)&&b.piano&&[...b.piano].every(p=>ps.includes(p)));
function scegliPiano(sicuro){
 const via=lettereAperte().filter(p=>p!==T.piano),fatte=soloLi([...via,...inArchivio()]);
 if(fatte.length&&!sicuro)return confirmD('Scegli '+nomePiano(T.piano)+'?','Già prenotato fuori da questo piano: '+fatte.map(bookLabel).join(', ')+'. In archivio non lo vedi, ma la prenotazione resta valida: se non serve più, disdicila.','pianoscelto','Scelgo questo');
 K.archiviaPiani(T,via.join(''));annulli=[];save('');
 conAnnulla('piani','Hai scelto '+nomePiano(T.piano)+'. '+(via.length>1?'Gli altri sono':'L’altro è')+' in archivio',()=>{for(const p of via)T.archivio=T.archivio.replace(p,'');save('Piani ripresi')})
}
function riprendiPiano(p){
 if(lettereAperte().length>2)return show('Tre piani sono già aperti',`<p>Per riprendere ${esc(nomePiano(p))} mettine da parte uno.</p><div class="card">${lettereAperte().map(q=>row('scambiapiano:'+q+':'+p,dot('Archive','sand'),'Metti da parte '+nomePiano(q),'Lo ritrovi in archivio')).join('')}</div>`);
 K.riprendiPiano(T,p);save('Ora sei in '+nomePiano(p))
}
function chiediEliminaPiano(p){
 const c=K.cose(T,p),sue=[...c.stops.map(s=>s.city),...c.books.map(bookLabel),...c.activities.map(a=>a.name)].filter((_,i)=>[...c.stops,...c.books,...c.activities][i].piano===p),vere=soloLi([p]);
 confirmD('Eliminare '+nomePiano(p)+'?',(sue.length?'Per tutto il gruppo '+(sue.length===1?'sparisce':'spariscono')+': '+sue.slice(0,6).join(', ')+(sue.length>6?' e altre '+(sue.length-6)+' cose':'')+'.':'Non contiene niente di suo.')+' Non si può annullare.'+(vere.length?' Attenzione: '+vere.map(bookLabel).join(', ')+' risulta prenotato, e togliendolo da Kippu non si disdice.':''),'eliminapianosi:'+p,'Elimina')
}

// ---- Il confronto: una riga per giorno, una colonna per piano. In grande quello che cambia, in piccolo quello che è uguale
let cfTutto=false;
function confronto(ps){
 const nel=Object.fromEntries(ps.map(p=>[p,K.cose(T,p)])),tappe=Object.values(nel).flatMap(v=>v.stops),comune=x=>ps.every(p=>(x.piano??p).includes(p));
 const giorni=days().map(d=>{
  const celle=ps.map(p=>{
   const v=nel[p],s=v.stops.filter(s=>d>=s.start&&d<=s.end),citta=[...new Set(s.map(s=>s.city))];
   const cose=[
    ...v.books.filter(b=>isTransport(b)&&b.date===d).sort((a,b)=>a.dep.localeCompare(b.dep)).map(b=>({x:b,i:types[b.type][0],t:(b.dep?b.dep+' ':'')+miniTitle(b)})),
    ...v.activities.filter(a=>a.date===d).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99')).map(a=>({x:a,i:'',t:(a.time?a.time+' ':'')+a.name})),
    ...v.books.filter(b=>b.type==='other'&&b.date===d).map(b=>({x:b,i:types.other[0],t:(b.dep?b.dep+' ':'')+b.name})),
    ...v.books.filter(b=>b.type==='hotel'&&b.date<=d&&d<b.end).map(b=>({x:b,i:'BedDouble',t:b.name}))];
   return {p,citta:citta.join(' → ')||'Nessuna tappa',sue:cose.filter(c=>!comune(c.x)),uguali:cose.filter(c=>comune(c.x))}
  });
  return {d,celle,diverso:new Set(celle.map(c=>c.citta)).size>1||celle.some(c=>c.sue.length),altraCitta:new Set(celle.map(c=>c.citta)).size>1}
 });
 const conto=ps.map(p=>{
  const v=nel[p],notti=v.stops.map(s=>[s.city,diff(s.start,s.end)]),scoperte=v.stops.reduce((n,s)=>n+K.tempo.notti(s.start,s.end,v.books).filter(x=>x.stato==='scoperta').length,0),daFare=v.books.filter(b=>!isBooked(b)).length;
  return {p,giro:notti.map(([c,n])=>c+(n?' '+n:'')).join(' · '),attivita:v.activities.length,scoperte,daFare,stonate:K.controlli.fuoriPosto(v.stops,v.books,tappe)}
 });
 return {giorni,conto}
}
function confrontaUI(altro){
 const ps=altro?[T.piano,altro].filter((p,i,l)=>T.piani[p]&&l.indexOf(p)===i):lettereAperte();
 if(ps.length<2)return pianiForm();
 const {giorni,conto}=confronto(ps),diversi=giorni.filter(g=>g.diverso),voce=c=>`<li>${c.i?ico(c.i,15):''}<span>${esc(c.t)}${c.x.type&&!isBooked(c.x)?' <small>da prenotare</small>':''}</span></li>`;
 show('Confronta i piani',`<div class="cf" style="--n:${ps.length}" ${cfTutto?'data-tutto':''}>
 <p>${diversi.length?(diversi.length===1?'Cambia un giorno':'Cambiano '+diversi.length+' giorni')+' su '+giorni.length:'I piani sono uguali'}</p>
 <div class="cf-riga cf-testa">${conto.map(c=>`<section><h3>${esc(T.piani[c.p])}${c.p===T.piano?' <small>quello che guardi</small>':''}${inArchivio().includes(c.p)?' <small>in archivio</small>':''}</h3>
  <p class="cf-giro">${esc(c.giro)}</p><p>${mpPlurale(c.attivita,'attività','attività')}${c.daFare?' · '+c.daFare+' da prenotare':''}${c.scoperte?' · '+mpPlurale(c.scoperte,'notte','notti')+' senza hotel':''}</p>
  ${c.stonate.map(({b,tappa})=>`<p class="cf-guaio">${ico('TriangleAlert',15)}<span>${esc(b.name)} è a ${esc(b.b)}${isBooked(b)?', già prenotato':''}: qui il ${short(b.date)} sei a ${esc(tappa.city)}</span></p>`).join('')}
  ${c.p===T.piano?'':btn((inArchivio().includes(c.p)?'riprendipiano:':'piano:')+c.p,inArchivio().includes(c.p)?'Riprendi':'Apri','','btn subtle','aria-label="'+(inArchivio().includes(c.p)?'Riprendi ':'Apri ')+esc(nomePiano(c.p))+'"')}</section>`).join('')}</div>
 ${diversi.length<giorni.length&&diversi.length?`<label class="cf-tutti"><input type="checkbox" id="cftutto" ${cfTutto?'checked':''}> Mostra anche i giorni uguali</label>`:''}
 <div class="cf-riga cf-nomi" aria-hidden="true">${ps.map(p=>`<b>${esc(T.piani[p])}</b>`).join('')}</div>
 ${giorni.map(g=>`<div class="cf-riga" ${g.diverso?'':'data-uguale'}><h3>${cap(fmt(g.d,{weekday:'short',day:'numeric',month:'short'}))}</h3>${g.celle.map(c=>`<section aria-label="${esc(T.piani[c.p])}"><small class="cf-nome" aria-hidden="true">${esc(T.piani[c.p])}</small><b class="${g.altraCitta?'cf-cambia':''}">${esc(c.citta)}</b>${c.sue.length?`<ul>${c.sue.map(voce).join('')}</ul>`:''}${c.uguali.length?`<small class="cf-comune">${c.sue.length||g.altraCitta?'In comune: ':''}${esc(c.uguali.map(u=>u.t).join(', '))}</small>`:''}${!c.sue.length&&!c.uguali.length?'<small class="cf-comune">Giornata libera</small>':''}</section>`).join('')}</div>`).join('')}</div>`,true)
}
// ---- Prenotazioni e piani
// Già comprato, ma in un piano che adesso non guardi: per non prenderlo due volte
const altrove=()=>{
 const l=(T.nascoste?.books||[]).filter(isBooked);
 return l.length?info('Già prenotato in un altro piano: '+l.map(b=>bookLabel(b)+' ('+short(b.date)+', '+[...b.piano].map(p=>nomePiano(p)+(inArchivio().includes(p)?' in archivio':'')).join(' e ')+')').join(', ')+'.','Ticket'):''
};
// Un acquisto vero vale di solito per tutti i piani: la scelta si vede prima di salvare
const nomiPiani=x=>x.piano?[...x.piano].map(nomePiano).join(' e '):'tutti i piani';
function perTutti(b){
 b.comune=true;
 // Negli altri piani può esserci la stessa cosa ancora da prenotare: resta quella vera
 T.nascoste.books=T.nascoste.books.filter(x=>isBooked(x)||x.type!==b.type||x.date!==b.date||clean(bookLabel(x))!==clean(bookLabel(b)))
}
function pianiConferma(b){
 show('Vale per tutti i piani?',`<p><b>${esc(bookLabel(b))}</b> per ora sta solo in ${esc(nomiPiani(b))}. Se l’hai comprato, conviene vederlo in tutti: così nessuno lo compra di nuovo.</p><div class="actions">${btn('confermato:solo:'+b.id,'Solo in '+nomiPiani(b),'','btn subtle')}${btn('confermato:tutti:'+b.id,'In tutti i piani','','btn redbtn')}</div>`)
}
// In quale piano finisce quello che stai scrivendo
const ambito=x=>piuPiani()?`<small class="ambito">${ico('Route',14)} ${x?.id&&!x.piano?'È in tutti i piani: la modifica vale solo per '+esc(nomePiano(T.piano)):'Solo in '+esc(nomePiano(T.piano))}</small>`:'';
