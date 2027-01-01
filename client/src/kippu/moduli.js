'use strict';
// I moduli: tappa, attività, biglietto, spesa, oggetto della valigia
const input=(label,name,val='',type='text',attrs='',required=true)=>`<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(val)}" ${type==='text'&&!attrs.includes('maxlength')?'maxlength="100"':''} ${attrs} ${required?'required':''}></label>`;
const dates=(label,name,value,attrs='')=>input(label,name,value,'date',`min="${T.start}" max="${T.end}" ${attrs}`);
const select=(label,name,opts,val,attrs='')=>`<label>${esc(label)}<select name="${name}" ${attrs}>${Object.entries(opts).map(([v,n])=>`<option value="${esc(v)}" ${String(val)===v?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
const cols=(a,b)=>'<div class="cols">'+a+b+'</div>';
const info=(t,i='Info')=>`<div class="hint">${ico(i,19)}<span>${esc(t)}</span></div>`;
const persone=(sempre=[])=>Object.fromEntries(T.members.map((n,i)=>[i,i?n:n+' (tu)']).filter(([i])=>presenti().includes(i)||sempre.includes(i)));
const members=(v,label='Chi ci pensa?',nessuno=false)=>select(label,'who',{...persone([v]),...(nessuno?{no:'Nessuno'}:{})},v??'no');
// Con `campo` l'errore si vede anche accanto al campo, che prende il cursore
const err=(t,campo)=>{
 const e=$('.formerr'),c=t&&campo&&$('#edit')?.elements[campo];if(!e)return t&&toast(t);
 e.textContent=t;if(c?.name){if(c.closest('.altro:not(.su)'))c.closest('.altro').firstElementChild.click();segnaErrore(c,t);c.focus()}
 if(t)e.scrollIntoView({block:'nearest'})
};
function upsert(coll,x,msg){let i=T[coll].findIndex(y=>y.id===x.id);if(i<0)T[coll].push(x);else T[coll][i]=x;save(msg)}
const del=(coll,id)=>id?ib('delete:'+coll+':'+id,'Trash2','Elimina','icon danger'):'';
const options=(a)=>Object.fromEntries(a.map(z=>[z,z.replaceAll('_',' ')]));

// I moduli "di carta": ognuno ha la forma della cosa che crea (biglietto, foglio di calendario, scontrino…)
const campo=(l,n,v='',t='text',attrs='',r=false)=>`<input name="${n}" type="${t}" value="${esc(v||'')}" aria-label="${esc(l)}" ${t==='text'&&!attrs.includes('maxlength')?'maxlength="100"':''} ${attrs} ${r?'required':''} autocomplete="off">`;
const sotto=(l,html)=>`<label><span>${l}</span>${html}</label>`;
const pastiglia=(name,v,html,on,style='')=>`<label class="sp-chip" style="${style}"><input type="radio" name="${name}" value="${esc(v)}" ${on?'checked':''}><span>${html}</span></label>`;
const gruppo=(titolo,html)=>`<div role="group" aria-label="${titolo}"><b class="sp-tit">${titolo}</b><div class="sp-chips">${html}</div></div>`;
const barraTipi=(titolo,voci,attivo)=>`<div class="tipi" role="group" aria-label="${titolo}" style="--n:${voci.length}">${voci.map(([k,i,n])=>`<button type="button" data-k="${k}" aria-pressed="${k===attivo}">${ico(i,23)}${n}</button>`).join('')}</div>`;
// Al posto del bottone "Scegli file" del browser; il nome del file scelto lo scrive submitBox
const allega=(testo,attrs,icona='Upload')=>`<label class="allega">${ico(icona,21)}<span data-testo="${esc(testo)}" aria-live="polite">${esc(testo)}</span><input name="file" type="file" aria-label="${esc(testo)}" ${attrs}></label>`;
const altriDettagli=(html,aperto)=>`<section class="altro ${aperto?'su':''}"><button type="button" aria-expanded="${!!aperto}">Altri dettagli${ico('ChevronDown',20)}</button><div><div>${html}</div></div></section>`;
function modulo(titolo,html,fn,label,extra=''){
 submitBox(titolo,html,(v,fd)=>{
  const manca=[...form.elements].filter(e=>e.willValidate&&!e.checkValidity());
  if(!manca.length)return fn(v,fd);
  for(const e of manca)segnaErrore(e,cheManca(e));
  if(manca.some(e=>e.closest('.altro')))apri(true);
  carta.classList.remove('cambia','scossa');void carta.offsetWidth;if(!reduced())carta.classList.add('scossa');
  // Il riepilogo si legge una volta sola, e ogni voce porta al suo campo
  const e=$('.formerr');e.innerHTML=(manca.length===1?'':'<span>'+manca.length+' campi da sistemare:</span>')+manca.map((_,i)=>`<button type="button">${esc(cheManca(manca[i]))}</button>`).join('');
  [...e.querySelectorAll('button')].forEach((b,i)=>{b.onclick=()=>manca[i].focus()});
  manca[0].focus();manca[0].scrollIntoView({block:'center'})
 },label,extra);
 const form=$('#edit'),carta=form.querySelector('.coupon'),dettagli=form.querySelector('.altro');
 const apri=si=>{dettagli.classList.toggle('su',si);dettagli.firstElementChild.setAttribute('aria-expanded',si)};
 if(dettagli)dettagli.firstElementChild.onclick=()=>apri(!dettagli.classList.contains('su'));
 form.classList.add('prenota');form.noValidate=true;
 form.addEventListener('input',e=>togliErrore(e.target));
 return {form,carta,apri,values:()=>Object.fromEntries(new FormData(form)),
  // Il timbro cade sulla pagina mentre il modulo si chiude: intanto è già salvato, nessuno aspetta l'animazione
  timbra(testo){
   if(reduced())return;
   $('.timbro.volante')?.remove();document.body.insertAdjacentHTML('beforeend',`<div class="timbro volante" aria-hidden="true">${testo}</div>`);
   const t=$('.timbro.volante');setTimeout(()=>t.remove(),750)
  },
  // La barra dei tipi quando cambia solo il colore della carta e non i campi
  tipo(nome){form.querySelector('.tipi').onclick=e=>{
   const b=e.target.closest('[data-k]'),campo=form.elements[nome];
   if(!b||campo.value===b.dataset.k)return;
   campo.value=carta.dataset.tipo=b.dataset.k;
   for(const x of form.querySelectorAll('.tipi button'))x.setAttribute('aria-pressed',x===b);
   campo.dispatchEvent(new Event('input',{bubbles:true}))
  }}}
}
// Che cosa non va in un campo, detto col suo nome
function cheManca(e){
 const nome=(e.getAttribute('aria-label')||e.labels?.[0]?.firstChild?.textContent||'').replace(/ \(.*\)$/,'').trim();
 const v=e.validity;
 return v.valueMissing||v.badInput?(e.type==='file'?'Scegli un file':e.type==='number'?'Scrivi: '+nome.toLowerCase():'Inserisci: '+nome.toLowerCase()):e.title||(v.rangeUnderflow||v.rangeOverflow)&&e.type==='date'?e.title||nome+': scegli un giorno tra '+short(e.min)+' e '+short(e.max):nome+': '+e.validationMessage
}
function segnaErrore(e,testo){
 togliErrore(e);
 const id='err-'+e.name;e.classList.add('manca');e.setAttribute('aria-invalid','true');e.setAttribute('aria-describedby',id);
 e.insertAdjacentHTML('afterend',`<small class="campoerr" id="${id}">${esc(testo)}</small>`)
}
function togliErrore(e){
 if(!e.classList?.contains('manca'))return;
 e.classList.remove('manca');e.removeAttribute('aria-invalid');e.removeAttribute('aria-describedby');$('#err-'+CSS.escape(e.name))?.remove()
}
// Il numero del giorno, come un foglio di calendario che si gira
function sfoglia(d){
 const n=$('#gg');if(!n||!d||n.dataset.d===d)return;
 const gira=!!n.dataset.d;n.dataset.d=d;n.textContent=+d.slice(-2);$('#mm').textContent=fmt(d,{month:'short'});
 if($('#gset'))$('#gset').textContent=cap(fmt(d,{weekday:'long'}));
 if(gira){n.classList.remove('gira');void n.offsetWidth;n.classList.add('gira')}
}

let chosenPos=null;
function locationOptions(v){
 const names=[...new Set([...T.stops.map(x=>x.city),...Object.keys(coords),...stopsData.map(x=>x[0]),...Object.keys(CENTERS)])];
 return names.filter(n=>clean(n).includes(clean(v))).slice(0,7).map(n=>({name:n,xy:T.stops.find(x=>x.city===n)?.xy||geo(n)}))
}
async function findOnline(q,lingua=''){
 const res=await fetch('https://photon.komoot.io/api/?limit=6'+(lingua&&'&lang='+lingua)+'&q='+encodeURIComponent(q),{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8500)});
 if(!res.ok)throw Error();
 return (await res.json()).features.map(p=>({name:p.properties.name,desc:[p.properties.city,p.properties.country].filter(Boolean).join(' · '),xy:p.geometry.coordinates.slice(0,2).reverse()})).filter(p=>p.name&&p.xy.every(x=>Number.isFinite(x)))
}
function locator(x){
 chosenPos=x?.xy||null;
 return `<div class="geoNote"><small id="poshint"></small>${btn('locate','Cerca online','Search','textbtn')}</div><div id="locresults"></div>`
}
// `cosa` dice cosa cercare quando non è il campo stesso (l'hotel si cerca per nome e città), `scrivi` dove tornare se è vuoto
function bindLocation(field,cosa,scrivi){
 const el=$('#edit').elements[field],f=$('#locresults'),hint=$('#poshint');
 const update=()=>{hint.innerHTML=(chosenPos||geo(el.value))?ico('MapPin',14)+' Posizione sulla mappa':cosa?'Non ancora sulla mappa.':el.value?'Cercalo, o scrivi le coordinate.':'Non ancora sulla mappa.'};
 let pending=0;
 function draw(list){
 f.innerHTML=list.map((p,i)=>`<button type="button" class="locpick" data-place="${i}">${ico('MapPin',15)}<span>${esc(p.name)} ${p.desc?'<small>'+esc(p.desc)+'</small>':''}</span></button>`).join('');
 f.onclick=e=>{const p=list[e.target.closest('[data-place]')?.dataset.place];if(p){if(!cosa)el.value=p.name;chosenPos=p.xy;let name=$('#edit').elements.name;if(field==='place'&&!name.value)name.value=p.name;pending++;update();draw([])}}
 }
 el.oninput=()=>{pending++;chosenPos=parseCoordinates(el.value);update();
  const v=el.value.trim();if(chosenPos||v.length<2||geo(v))return draw([]);
  const vicini=[...locationOptions(v),...field==='city'?nomiSimili(v):[]].filter((p,i,l)=>l.findIndex(x=>x.name===p.name)===i).slice(0,3);draw(vicini);
  // Per le città cerca anche i nomi scritti male; se è scritto giusto prende la posizione da solo
  if(field!=='city'||v.length<3)return;
  const mio=pending;clearTimeout(guAttesa);guAttesa=setTimeout(()=>correggi(v).then(l=>{
   if(mio!==pending||!el.isConnected)return;
   const giusto=l.find(p=>clean(p.name)===clean(v)&&p.xy);if(giusto){chosenPos=giusto.xy;update();return draw([])}
   draw([...l.filter(p=>p.xy&&(somiglia(v,p.name)||clean(p.name).startsWith(clean(v)))),...vicini].filter((p,i,l)=>l.findIndex(x=>clean(x.name)===clean(p.name))===i).slice(0,4))
  }).catch(()=>{}),450)};
 update();
 const search=modal.querySelector('[data-do="locate"]');
 if(search)search.onclick=async()=>{
 const q=(cosa?cosa():el.value).trim();if(!q)return (scrivi||el).focus();
 const seq=++pending;f.innerHTML='<small>Ricerca in corso…</small>';
 try{let list=await findOnline(q,cosa?'en':'');if(seq!==pending)return;draw(list);if(!list.length)f.innerHTML='<small>Nessun risultato. Aggiungi la città alla ricerca.</small>'}
 catch{if(seq===pending)f.innerHTML='<small>Non riesco a cercare online. Scrivi la città o le coordinate.</small>'}
 }
}
function parseCoordinates(v){
 let re=v.trim().match(/^(-?[\d.]+)\s*[,; ]\s*(-?[\d.]+)$/);
 return re&&Math.abs(+re[1])<=85&&Math.abs(+re[2])<=180?[+re[1],+re[2]]:null
}
function stopForm(s){
 const vecchia=!!s?.id;
 const start=s?.start||T.stops.at(-1)?.end||T.start,giorno=(l,n,v)=>campo(l,n,v,'date',`min="${T.start}" max="${T.end}"`,true);
 const {form,values,timbra}=modulo(vecchia?'Modifica tappa':'Aggiungi tappa',`<article class="coupon cartolina"><div class="veduta"><span id="veduta"></span><span id="notti"></span></div>
  <div class="retro"><div>${campo('Città','city',s?.city,'text','class="nome" placeholder="Quale città?"',true)}${locator(s)}</div><div id="bollo"></div></div>
  <div class="mezzi">${sotto('Arrivo',giorno('Arrivo','start',start))}${sotto('Partenza',giorno('Partenza','end',s?.end||T.end))}</div>
  <label class="ingiornata"><input type="checkbox" name="giornata" ${s?.end&&s.start===s.end?'checked':''}> In giornata, senza dormirci</label></article>${vecchia?'<div id="conseguenze"></div>':''}${ambito(s)}`+
  altriDettagli(select('Immagine della tappa','design',{original:'Foto della città, se c’è',trip:'Dalla copertina del viaggio',...designs},s?.design||'original')+select('Motivo del timbro','motif',stampStyles,s?.motif||'auto')),async (v,fd)=>{
 if(!v.city.trim())return err('Scrivi la città.','city');
 if(v.start>v.end)return err('La partenza viene prima dell’arrivo.','end');
 const {giornata:_,porta:__,...dati}=v,porta=new Set(fd.getAll('porta')),passi=vecchia?diff(s.start,v.start):0,date=vecchia&&(s.start!==v.start||s.end!==v.end),annulla=date&&ricordaDate('tappa:'+s.id,v.city.trim()+' spostata al '+range(v.start,v.end));
 for(const a of T.activities)if(porta.has(a.id)){a.date=plus(a.date,passi);T.daysOff=T.daysOff.filter(d=>d!==a.date)}
 let x={...dati,city:v.city.trim(),id:s?.id||uid(),xy:chosenPos||geo(v.city)};
 if(!vecchia)timbra('Si va a '+esc(x.city.slice(0,16)));
 if(vecchia)Object.assign(s,x);else T.stops.push(x);T.stops.sort((a,b)=>a.start.localeCompare(b.start));if(date){day=v.start;month=day.slice(0,7)}save('Salvato');if(annulla)annulla();
 if(!vecchia&&nav==='home')$('.cityShelf .cityrail')?.children[T.stops.indexOf(x)]?.scrollIntoView({block:'nearest',inline:'center',behavior:reduced()?'instant':'smooth'})
 },vecchia?'Salva':'Aggiungi tappa',del('stops',s?.id));
 bindLocation('city');
 // Cambiando l'arrivo si sposta tutto il soggiorno; «In giornata» tiene i due giorni uguali
 const {start:dal,end:al,giornata:unGiorno}=form.elements;let prima=dal.value;
 const segui=()=>{al.closest('label').hidden=unGiorno.checked;if(unGiorno.checked)al.value=dal.value};
 dal.addEventListener('input',()=>{if(!dal.value)return;if(vecchia||al.value<dal.value)al.value=boundDay(plus(dal.value,Math.max(0,diff(prima,al.value))));prima=dal.value;segui()});
 unGiorno.addEventListener('input',()=>{if(!unGiorno.checked&&al.value===dal.value)al.value=boundDay(plus(dal.value,1));segui()});segui();
 if(vecchia)form.addEventListener('input',e=>{if(['start','end','giornata'].includes(e.target.name))$('#conseguenze').innerHTML=conseguenze(s,dal.value,al.value)});
 let vista='';
 const disegna=()=>{
  const x={...values(),xy:chosenPos||undefined},ok=x.start&&x.end&&x.start<=x.end,foto=stopPic({...x,city:x.city.trim()});
  if(foto!==vista)$('#veduta').innerHTML=vista=foto;
  $('#bollo').innerHTML=travelStamp({...x,start:x.start||T.start});$('#notti').textContent=ok?nights(x):'Controlla le date'
 };
 form.addEventListener('input',disegna);form.addEventListener('click',()=>setTimeout(()=>form.isConnected&&disegna()));disegna()
}
// Che cosa succede spostando una tappa. Le attività si portano dietro solo se lo dici tu: quelle che nominano la città sono già spuntate.
// Gli acquisti restano fermi
function conseguenze(s,dal,al){
 if(!dal||!al||al<dal||dal===s.start&&al===s.end)return '';
 const passi=diff(s.start,dal),mie=T.activities.filter(a=>a.date>=s.start&&a.date<=s.end),dentro=d=>d>=dal&&d<=al;
 const daPortare=passi?mie.filter(a=>withinTrip(plus(a.date,passi))):[],fuori=mie.filter(a=>!dentro(a.date)&&!daPortare.includes(a));
 const sue=a=>clean(a.place+' '+a.name).includes(clean(s.city));
 const libri=T.books.filter(b=>b.date<=s.end&&b.end>=s.start&&[b.a,b.b].some(c=>clean(c)===clean(s.city))),notti=nottiScoperte({...s,start:dal,end:al});
 return `<div class="hint conseguenze"><div><p><s>${range(s.start,s.end)}</s> → <b>${range(dal,al)}</b>, ${nights({start:dal,end:al}).toLowerCase()}</p>
 ${daPortare.length?`<fieldset><legend>Sposto anche queste attività di ${passi>0?'+':'−'}${Math.abs(passi)===1?'1 giorno':Math.abs(passi)+' giorni'}?</legend>${daPortare.map(a=>`<label><input type="checkbox" name="porta" value="${esc(a.id)}" ${sue(a)?'checked':''}> ${esc(a.name)} · ${short(a.date)} → ${short(plus(a.date,passi))}</label>`).join('')}</fieldset>`:''}
 ${fuori.length?`<p>Restano nel loro giorno: ${esc(fuori.map(a=>a.name).join(', '))}.</p>`:''}
 ${libri.length?`<p>Non si spostano, per cambiarle serve chi te le ha vendute: ${esc(libri.map(b=>bookLabel(b)+' ('+range(b.date,b.end)+')').join(', '))}.</p>`:''}
 ${notti.length?`<p>${diceNotti(notti)}.</p>`:''}</div></div>`
}
// Come ci arrivi: tu scegli il mezzo, il tempo lo stima Kippu dal posto prima. In `via` resta "Mezzi" o "Mezzi · appunto"
const MEZZI={'A piedi':['Footprints','walking'],'Mezzi':['TrainFront','transit'],'Auto o taxi':['Car','driving']};
function leggiVia(via=''){
 const [m,...nota]=(via||'').split(' · ');
 return m in MEZZI?{mezzo:m,nota:nota.join(' · ')}:{mezzo:'',nota:via||''}
}
// shortcut: stima dalla linea d'aria, senza strade né orari veri; per averli serve un servizio di percorsi
function minutiDi(mezzo,p,q){
 const km=distance(p,q)*1.3,citta=Math.min(km,10),fuori=km-citta;
 const m=mezzo==='A piedi'?km/4.5*60:mezzo==='Mezzi'?10+citta/22*60+fuori/60*60:5+citta/22*60+fuori/70*60;
 return m<10?Math.max(1,Math.round(m)):Math.round(m/5)*5
}
const inOre=m=>((m>=60?Math.floor(m/60)+' h ':'')+(m%60||m<60?m%60+' min':'')).trim();
const lontano=(p,q)=>minutiDi('Auto o taxi',p,q)>360;
// Dove sei prima di un'attività: l'ultimo posto del giorno con una posizione, se no l'hotel dove hai dormito
function postoPrima(a){
 if(!a.date||!a.time)return null;
 const prima=scheduleFor(a.date).filter(e=>e.time&&e.time<a.time&&(e.booking||e.id!==a.id)).reverse();
 for(const e of prima){
  if(isTransport(e)){const xy=geo(e.b)||geo(e.to)||stopXY(T.stops.find(s=>s.city===e.b));return validXY(xy)?{nome:e.b||e.to,xy}:null}
  const xy=e.xy||(e.type==='hotel'?geo(e.b):!e.booking&&geo(e.name));
  if(validXY(xy))return {nome:e.type==='hotel'?T.books.find(b=>b.id===e.id).name:e.name,xy}
 }
 const h=hotelAt(plus(a.date,-1)),xy=h&&(h.xy||geo(h.b));
 return validXY(xy)?{nome:h.name,xy}:null
}
const postoDi=a=>[a.xy,geo(a.name),!T.stops.some(s=>s.city===a.place)&&geo(a.place)].find(validXY)||null;
// La riga nel programma
function arrivo(a){
 const {mezzo}=leggiVia(a.via),da=mezzo&&postoPrima(a),qui=postoDi(a);
 return ico(MEZZI[mezzo]?.[0]||(/pied/i.test(a.via)?'Footprints':/\bauto\b/i.test(a.via)?'Car':'TrainFront'),14)+'<span>'+esc(a.via)+(da&&qui&&!lontano(da.xy,qui)?' · circa '+inOre(minutiDi(mezzo,da.xy,qui)):'')+'</span>'
}

// Una attività nuova comincia quando finisce l'ultima di quel giorno
function oraLibera(d){
 const u=T.activities.filter(a=>a.date===d&&a.time).sort((a,b)=>a.time.localeCompare(b.time)).at(-1);if(!u)return '10:00';
 const h=+u.time.slice(0,2)+1;return u.until||(h>23?'':String(h).padStart(2,'0')+u.time.slice(2))
}
function activityForm(x,city){
 const tipo=x?.kind||'visit',giorno=x?.date||day,via=leggiVia(x?.via);
 const {form,timbra,...m}=modulo(x?.id?'Modifica attività':'Nuova attività',`<input type="hidden" name="kind" value="${tipo}">`+barraTipi('Categoria',Object.entries(acts).map(([k,a])=>[k,a[0],a[1]]),tipo)+
  `<article class="coupon giornata" data-tipo="${tipo}"><div class="fascia"><b id="gset"></b><i></i><i></i></div>
  <div class="entryticket"><div class="entrydate"><b id="gg"></b><i id="mm"></i></div><div>${campo('Cosa fai?','name',x?.name,'text','class="nome" placeholder="Cosa fai?"',true)}${campo('Luogo','place',x?.place||city||cityAt(giorno)?.city,'text','placeholder="Indirizzo o posto"')}${locator(x)}</div></div>
  <div class="trio">${sotto('Giorno',campo('Giorno','date',giorno,'date',`min="${T.start}" max="${T.end}"`,true))}${sotto('Dalle',campo('Dalle','time',x?.time??oraLibera(giorno),'time'))}${sotto('Alle',campo('Alle','until',x?.until,'time'))}</div></article>${ambito(x)}`+
  altriDettagli(`<div class="comeci">${gruppo('Come ci arrivi?',Object.entries(MEZZI).map(([k,[i]])=>pastiglia('mezzo',k,ico(i,18)+`<span>${k}<small data-min="${k}"></small></span>`,k===via.mezzo)).join('')+pastiglia('mezzo','','Non so ancora',!via.mezzo))}<small id="tragitto" aria-live="polite"></small></div>`+input('Appunti sul tragitto','nota',via.nota,'text','placeholder="Es. linea 5, scendi a Gion" maxlength="150"',false)+input('Dettagli della prenotazione','reserve',x?.reserve,'text','placeholder="Es. 4 posti"',false),x?.via||x?.reserve),async v=>{
 if(!v.name.trim())return err('Scrivi che cosa fai.','name');
 if(v.until&&!v.time)return err('Metti anche l’ora di inizio.','time');
 if(v.until&&v.time>=v.until)return err('La fine deve venire dopo l’inizio. Se finisce dopo mezzanotte, lascia vuoto «Alle».','until');
 const {mezzo,nota,...dati}=v;dati.via=[mezzo,nota.trim()].filter(Boolean).join(' · ');
 if(!x?.id)timbra('In programma');
 day=v.date;month=day.slice(0,7);T.daysOff=T.daysOff.filter(x=>x!==day);opened='';
 if(nav!=='plan'&&nav!=='map'){ricordaPunto();nav='plan';window.scrollTo(0,0)}
 const id=x?.id||uid();
 if(x?.idea){if(T.resolved['val-mp-c-i'+x.idea])T.resolved['val-mp-c-a'+id]='1';T.ideas=T.ideas.filter(p=>p.id!==x.idea)}
 if(x?.favorite)T.fav=T.fav.filter(p=>p!==x.favorite);
 upsert('activities',{...(x?.id?x:{}),id,...dati,xy:chosenPos},'Salvato');portaARiga(id)
 },x?.id?'Salva':'Aggiungi al programma',del('activities',x?.id));
 bindLocation('place');m.tipo('kind');
 const {date,place}=form.elements;
 const segui=()=>{
  sfoglia(date.value);
  const v={...m.values(),id:x?.id,xy:chosenPos},da=postoPrima(v),qui=postoDi(v),ok=da&&qui&&!lontano(da.xy,qui);
  for(const e of form.querySelectorAll('[data-min]'))e.textContent=ok?'circa '+inOre(minutiDi(e.dataset.min,da.xy,qui)):'';
  $('#tragitto').innerHTML=!v.time?'Metti l’ora di inizio e ti dico quanto ci vuole.':!qui?'Scegli il luogo con “Cerca online” e ti dico quanto ci vuole.':!da?'Prima di questa attività non c’è un posto da cui partire.':!ok?'È troppo lontano da '+esc(da.nome)+' per una stima.':
   'Partendo da <b>'+esc(da.nome)+'</b>. È una stima.'+(!v.mezzo?'':` <a href="https://www.google.com/maps/dir/?api=1&origin=${da.xy}&destination=${qui}&travelmode=${MEZZI[v.mezzo][1]}" rel="noopener noreferrer" target="_blank">Percorso preciso</a>`)
 };
 // Anche dopo un tocco: scegliere un risultato della ricerca cambia la posizione senza scrivere nei campi
 form.addEventListener('input',segui);form.addEventListener('click',()=>setTimeout(()=>form.isConnected&&segui()));segui();
 let from=cityAt(date.value)?.city||'';
 date.onchange=()=>{
   if(!withinTrip(date.value))return;
   const to=cityAt(date.value)?.city||'';
   if(!chosenPos&&place.value===from){place.value=to;place.oninput();segui()}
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
// Il fuso di una città o di un aeroporto: prima i voli già salvati nel viaggio, poi questo elenco dei più comuni.
// Le sigle degli altri aeroporti le conosce AEROPORTI.
// shortcut: le città senza sigla sono un elenco corto scritto a mano, se non c'è si sceglie in "Altri dettagli"
const FUSI={
 'Europe/Rome':'mxp,lin,bgy,fco,cia,vce,tsf,nap,cta,pmo,bri,bds,blq,trn,psa,flr,vrn,cag,olb,goa,milano,malpensa,bergamo,roma,venezia,napoli,catania,palermo,bari,bologna,torino,pisa,firenze,verona,cagliari,genova',
 'Asia/Tokyo':'nrt,hnd,kix,itm,ngo,cts,fuk,oka,hij,sapporo,fukuoka,hiroshima,okinawa,nara,kobe,nikko,kanazawa,takayama',
 'Asia/Taipei':'tpe,tsa,khh,taipei,taiwan','Europe/London':'lhr,lgw,stn,ltn,man,edi,londra,london,edimburgo,manchester',
 'Europe/Paris':'cdg,ory,bva,nce,lys,mrs,parigi,paris,nizza,lione,marsiglia','Europe/Zurich':'zrh,gva,zurigo,ginevra,lugano,berna',
 'Europe/Madrid':'mad,bcn,agp,vlc,svq,pmi,madrid,barcellona,malaga,valencia,siviglia','Europe/Lisbon':'lis,opo,lisbona,porto',
 'Europe/Berlin':'ber,muc,fra,ham,cgn,berlino,monaco di baviera,francoforte,amburgo','Europe/Amsterdam':'ams,amsterdam','Europe/Brussels':'bru,crl,bruxelles',
 'Europe/Vienna':'vie,vienna','Europe/Prague':'prg,praga','Europe/Athens':'ath,skg,jtr,atene,salonicco,santorini','Europe/Istanbul':'ist,saw,istanbul',
 'America/New_York':'jfk,ewr,lga,mia,bos,iad,new york,miami,boston,washington','America/Los_Angeles':'lax,sfo,las,sea,los angeles,san francisco,las vegas,seattle','America/Chicago':'ord,chicago',
 'Asia/Dubai':'dxb,auh,dubai,abu dhabi','Asia/Qatar':'doh,doha','Asia/Hong_Kong':'hkg,hong kong','Asia/Singapore':'sin,singapore','Asia/Seoul':'icn,gmp,seul,seoul',
 'Asia/Shanghai':'pvg,pek,pkx,sha,shanghai,pechino','Asia/Bangkok':'bkk,dmk,hkt,bangkok,phuket','Australia/Sydney':'syd,sydney','Africa/Cairo':'cai,cairo,il cairo','Africa/Casablanca':'cmn,rak,marrakech,casablanca'};
function fusoDi(...luoghi){return unaVolta('fuso'+luoghi.join('\n'),()=>trovaFuso(luoghi))}
function trovaFuso(luoghi){
 for(const l of luoghi.map(clean).filter(Boolean)){
   const v=T.books.filter(b=>b.type==='flight'&&!b.senzaFuso),da=v.find(b=>[b.from,b.a].some(x=>clean(x)===l)),a=v.find(b=>[b.to,b.b].some(x=>clean(x)===l));
   const z=da?.zone||a?.toZone||Object.keys(FUSI).find(k=>FUSI[k].split(',').includes(l))||(l.length===3&&aeroporto(l)?.[1])||(themeFor(l)==='fuji'?'Asia/Tokyo':'');
   if(z)return z
 }
}
// Il primo giorno in cui l'arrivo viene dopo la partenza: un volo di notte arriva da solo il giorno dopo
const giornoArrivo=x=>[0,1].map(n=>plus(x.date,n)).find(d=>instant(d,x.arr,x.toZone)>instant(x.date,x.dep,x.zone))||x.date;
const nomeFuso=z=>new Intl.DateTimeFormat('it-IT',{timeZone:z,timeZoneName:'longGeneric'}).formatToParts(dt(T.start)).find(p=>p.type==='timeZoneName').value.replace(/^ora (standard )?(dell[’']|della |del |di )?/i,'');
const aereo='<svg viewBox="33 5 46 44" aria-hidden="true"><path fill="currentColor" d="M77 27c0-2-4-3-7-3l-12-1L47 7h-5l6 17-11 1-4-5h-3l2 8-2 7h3l4-5 11 1-6 16h5l11-16 12-1c3 0 7-1 7-3"/></svg>';
// Il modulo ha la forma del biglietto che salverà
function bookingForm(b={},kind='flight',cambia=false){
 const typ=b.type||kind,transport=['flight','train','car','bus'].includes(typ),hotel=typ==='hotel',fl=typ==='flight',strada=typ==='car'||typ==='bus';
 const date=b.date||(hotel&&day===T.end&&T.start<T.end?plus(day,-1):boundDay(day));
 const z=T.books.filter(x=>x.type==='flight'&&!x.senzaFuso&&x.id!==b.id&&x.date<=date).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.toZone||(themeFor(T.name)==='fuji'&&!fl?'Asia/Tokyo':'Europe/Rome');
 // Quello che Kippu propone da solo finché non lo tocchi tu
 const auto=new Set(b.zone&&!b.senzaFuso?[]:['zone','toZone']);
 if((!b.id||b.senzaFuso)&&(!b.end||!hotel&&b.end===date))auto.add('end');
 if(typ==='other'&&!b.arr)auto.add('arr');
 const giorno=(l,n,v)=>campo(l,n,v,'date',`min="${fl?plus(T.start,-1):T.start}" max="${n==='end'&&!hotel?plus(T.end,1):T.end}"`,true);
 const ora=(l,n)=>campo(l,n,b[n]||(hotel?{dep:'15:00',arr:'10:00'}[n]:''),'time','',true);
 const g1=giorno(hotel?'Check-in':'Giorno','date',date),g2=giorno(hotel?'Check-out':'Giorno di arrivo','end',b.end||(hotel&&date<T.end?plus(date,1):date));
 const fuso=(l,n)=>select(l,n,options(zones),b[n]&&!b.senzaFuso?b[n]:z);
 const corpo=fl?`<div class="flytop scuro">${ico('Plane',19)}${campo('Compagnia aerea','name',b.name,'text','placeholder="Compagnia"')}${campo('Numero del volo','number',b.number,'text','placeholder="N. volo" autocapitalize="characters" autocorrect="off" spellcheck="false"')}</div>
  <datalist id="sigle-from"></datalist><datalist id="sigle-to"></datalist><div class="flyroute"><div>${campo('Sigla dell’aeroporto di partenza','from',b.from,'text','list="sigle-from" class="sigla" pattern="[A-Za-z]{3}" title="La sigla dell’aeroporto ha 3 lettere, per esempio MXP" maxlength="3" autocapitalize="characters" placeholder="Sigla"')}${campo('Città di partenza','a',b.a,'text','data-citta placeholder="Milano"',true)}</div>
  <div><div class="volo"><i></i>${aereo}<i></i></div><div id="dur" class="durata"></div></div>
  <div>${campo('Sigla dell’aeroporto di arrivo','to',b.to,'text','list="sigle-to" class="sigla" pattern="[A-Za-z]{3}" title="La sigla dell’aeroporto ha 3 lettere, per esempio KIX" maxlength="3" autocapitalize="characters" placeholder="Sigla"')}${campo('Città di arrivo','b',b.b,'text','data-citta placeholder="Osaka"',true)}</div></div>
  <div class="volodate"><div>${sotto('Parte il',g1)}${sotto('Ora locale',ora('Ora di partenza','dep'))}</div><div>${sotto('Arriva il',g2)}${sotto('Ora locale',ora('Ora di arrivo','arr'))}</div></div><button type="button" class="fusi" id="fusi"></button>`
 :typ==='train'?`<div class="binario">${campo('Nome del treno (facoltativo)','name',b.name,'text','placeholder="Nome treno"')}${railArt}</div>
  <div class="fermate"><div><i></i>${campo('Stazione o città di partenza','a',b.a,'text','placeholder="Da dove parti"',true)}${ora('Ora di partenza','dep')}</div><div><i></i>${campo('Stazione o città di arrivo','b',b.b,'text','placeholder="Dove arrivi"',true)}${ora('Ora di arrivo','arr')}</div><div><span></span>${g1}<small id="dur"></small></div></div>`
 :hotel?`<div class="innhead"><div class="innwords">${campo('Nome dell’hotel','name',b.name,'text','class="nome" placeholder="Nome dell’hotel"',true)}${campo('Città','b',b.b,'text','data-citta placeholder="Città"',true)}<span id="notti"></span></div>${innArt({name:b.name||'Hotel'})}</div>
  <div class="trovahotel">${locator(b)}</div><div class="stayperiod"><span>${sotto('Check-in',g1)}</span><span>${sotto('Check-out',g2)}</span></div>`
 :strada?`<div class="roadtop scuro">${ico(types[typ][0],21)}${campo(typ==='car'?'Noleggio (facoltativo)':'Compagnia (facoltativa)','name',b.name,'text',`placeholder="${typ==='car'?'Noleggio (facoltativo)':'Compagnia (facoltativa)'}"`)}</div>
  <div class="tratto">${sotto('Da',campo('Da','a',b.a,'text','data-citta placeholder="Partenza"',true))}<div class="corsia">${ico(types[typ][0],25)}</div>${sotto('A',campo('A','b',b.b,'text','data-citta placeholder="Arrivo"',true))}</div>
  <div class="trio">${sotto('Giorno',g1)}${sotto('Parte',ora('Ora di partenza','dep'))}${sotto('Arriva',ora('Ora di arrivo','arr'))}<small id="dur"></small></div>`
 :`<div class="entryticket"><div class="entrydate"><b id="gg"></b><i id="mm"></i></div><div>${campo('Che cosa','name',b.name,'text','placeholder="Museo, spettacolo, tour…"',true)}${campo('Città','b',b.b,'text','data-citta placeholder="Città"',true)}<div class="mezzi">${g1}${ora('Ora','dep')}</div></div></div>`;
 const altro=(typ==='train'?input('Binario, carrozza e posto','seat',b.seat,'text','placeholder="Es. Binario 14, carrozza 7, posto 12A"',false):'')+
  (fl?input('Scalo','via',b.via,'text','',false):hotel?sotto('Check-in dalle',ora('Check-in dalle','dep'))+sotto('Check-out entro',ora('Check-out entro','arr'))+input('Zona o indirizzo','area',b.area,'text','placeholder="Se il nome non basta a trovarlo"',false):sotto(transport?'Giorno di arrivo':'Finisce il',g2)+(typ==='other'?sotto('Finisce alle',campo('Finisce alle','arr',b.arr,'time','',true)):''))+
  (transport?fuso('Fuso di partenza','zone')+fuso('Fuso di arrivo','toZone'):fuso('Fuso orario','zone'))+
  (hotel||typ==='other'?input('Nome e indirizzo nella lingua del posto (per il taxi)','locale',b.locale,'text','maxlength="300" placeholder="Es. 大阪府大阪市中央区…"',false):'')+input('Link alla prenotazione','url',b.url,'url','placeholder="https://…" maxlength="500"',false)+'<label>Note<textarea name="note" rows="4" maxlength="1000">\n'+esc(b.note)+'</textarea></label>';
 const aperto=!!(b.seat||b.via||b.url||b.note||b.locale||!hotel&&!fl&&!auto.has('end')&&b.end>date);
 const html=`<input type="hidden" name="type" value="${typ}">`+barraTipi('Tipo di biglietto',['flight','hotel','train','car','bus','other'].map(k=>[k,...types[k]]),typ)+
  (b.id||b.letta!=null?'':click('import',ico('ScanText',23)+'<span><b>Hai già la conferma?</b><small>Usa la mail, un PDF o una foto</small></span>','leggi'))+
  `<article class="coupon coupon-${typ} ${cambia?'cambia':''}">${corpo}<div class="tearstrip">${campo('Codice prenotazione','code',b.code,'text','class="cod" placeholder="Codice (facoltativo)" autocapitalize="characters" autocorrect="off" spellcheck="false"')}<label class="pren"><input name="booked" type="checkbox" ${b.booked===false?'':'checked'}><span class="minicheck"><svg viewBox="0 0 18 18" aria-hidden="true"><path pathLength="1" d="M3 9.5 7 13 15 5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Prenotato</label></div></article>`+
  (!piuPiani()?'':b.id&&!b.piano?`<small class="ambito">${ico('Route',14)} È in tutti i piani${isBooked(b)?': cambia in tutti':''}</small>`:gruppo('In quali piani?',pastiglia('ambito','tutti','Tutti i piani',b.booked!==false)+pastiglia('ambito','solo','Solo «'+esc(T.piani[T.piano])+'»',b.booked===false)))+altriDettagli(altro,aperto);
 const {form,carta:coupon,apri,values,timbra}=modulo(b.id?'Modifica biglietto':'Nuovo biglietto',html,async v=>{
  const {ambito,...campi}=v,x={...b,...campi,senzaFuso:false,booked:v.booked==='on',id:b.id||uid(),stop:b.stop||'',from:v.from?.toUpperCase()||'',to:v.to?.toUpperCase()||''};
  if(!transport)x.toZone=x.zone;
  if(hotel&&x.end<=x.date)return err('Il check-out deve venire almeno un giorno dopo il check-in.','end');
  for(const [g,o,z,campo] of [[x.date,x.dep,x.zone,'dep'],[x.end,x.arr,x.toZone,'arr']])if(o&&!K.tempo.esiste(g,o,z))return apri(true),err('Alle '+o+' di '+short(g)+' l’orologio salta avanti di un’ora: quell’orario non esiste. Controlla il biglietto.',campo);
  if(!(instant(x.date,x.dep,x.zone)<instant(x.end,x.arr,x.toZone)))return apri(true),err('L’arrivo deve venire dopo la partenza: controlla date, orari e fusi.','arr');
  if(!fl){delete x.number;delete x.via}
  if(typ!=='train')delete x.seat;
  if(!transport)delete x.a;
  if(hotel)x.xy=chosenPos||geo(x.area);else{delete x.xy;delete x.area}
  if(x.url&&!safeLink(x.url))return err('Il link deve cominciare con https://','url');
  if(!x.name.trim()){if(!transport)return err('Scrivi che cosa hai prenotato.','name');x.name=fl?'Volo':(types[typ][1]+' '+x.a.trim()+' → '+x.b.trim()).slice(0,100)}
  timbra(x.booked?'Prenotato':'Da prenotare');
  bookFilter='all';query=freshQuery();delete x.letta;if(ambito==='tutti'||x.booked&&T.piani&&!piuPiani())perTutti(x);upsert('books',x,'Biglietto salvato');
  if(b.letta!=null)letta(b.letta,x)
 },'Salva biglietto',del('books',b.id));
 const el=form.elements,dirty=new Set();
 // Con l'indirizzo scritto a mano cerca quello, se no il nome dell'hotel e la città
 if(hotel)bindLocation('area',()=>dirty.has('area')&&el.area.value.trim()||[el.name.value,el.b.value].map(s=>s.trim()).filter(Boolean).join(' '),el.name);
 form.querySelector('.tipi').onclick=e=>{
  const k=e.target.closest('[data-k]')?.dataset.k;if(!k||k===typ)return;
  const next=bookingDraft(b,{...values(),type:k},typ,chosenPos),aTerra=t=>['train','car','bus'].includes(t);
  // Le proposte si rifanno per il tipo nuovo, quello che hai scritto tu resta
  for(const n of auto)delete next[n];
  if(auto.has('zone'))delete next.senzaFuso;else next.senzaFuso=false;
  if(!b.id&&(hotel||k==='hotel')){delete next.dep;delete next.arr}
  if(hotel&&!b.id&&!dirty.has('end'))delete next.end;
  if(!b.id&&!(aTerra(typ)&&aTerra(k)))next.name='';
  const y=modal.scrollTop;
  bookingForm(bookingDraft(next,{booked:next.booked?'on':''},k,next.xy),k,true);
  // Il modulo è nuovo. Anche senza altre battute il tipo scelto deve entrare nella bozza.
  $('#edit').elements.type.dispatchEvent(new Event('input',{bubbles:true}));
  modal.scrollTop=y;modal.querySelector(`.tipi [data-k="${k}"]`)?.focus({preventScroll:true})
 };
 let previousDate=date;
 function segui(nome){
  const start=el.date.value;
  if(nome==='date'&&withinTrip(start)&&!auto.has('end')){
   if(!el.end.value||el.end.value<start||(hotel&&el.end.value===start)||(!hotel&&el.end.value===previousDate))el.end.value=boundDay(plus(start,el.end.value?Math.max(hotel?1:0,diff(previousDate,el.end.value)):hotel?1:0))
  }
  if(nome==='date')previousDate=start;
  // Dalla sigla dell'aeroporto si sa anche la città, finché non la scrivi tu
  if(fl&&(nome==='from'||nome==='to')){const c=el[nome==='from'?'a':'b'];if(cittaDi(el[nome].value)&&!dirty.has(c.name)){c.value=cittaDi(el[nome].value);togliErrore(c)}}
  // E dalla città la sigla: se gli aeroporti sono più d'uno, si scelgono da un elenco
 if(fl&&(nome==='a'||nome==='b')){
  const s=el[nome==='a'?'from':'to'],l=sigleDi(el[nome].value);
  if(!dirty.has(s.name))s.value=l.length===1?l[0]:'';
  $('#sigle-'+s.name).innerHTML=l.map(k=>`<option value="${k}">`).join('')
 }
 if(auto.has('zone')&&(fl||transport||nome==='b'||!nome)){
   const v=values(),da=fusoDi(v.from,v.a),a=fusoDi(v.to,v.b);
   if(!transport)el.zone.value=a||z;else{el.zone.value=da||(fl?z:a||z);if(auto.has('toZone'))el.toZone.value=a||(fl?z:da||z)}
  }
  if(auto.has('arr')&&el.dep.value){const h=+el.dep.value.slice(0,2)+2;el.arr.value=h>23?'23:59':String(h).padStart(2,'0')+el.dep.value.slice(2)}
  if(!hotel&&auto.has('end')&&start)el.end.value=el.dep.value&&el.arr.value?giornoArrivo({toZone:el.zone.value,...values()}):start;
  disegna()
 }
 function disegna(){
  const x={toZone:el.zone.value,...values()},testi=[...coupon.querySelectorAll('input[required]')].filter(e=>e.type!=='date');
  coupon.style.setProperty('--p',testi.filter(e=>e.value.trim()).length/testi.length);
  coupon.querySelectorAll('.fermate>div').forEach(d=>d.classList.toggle('ok',[...d.querySelectorAll('input')].every(e=>e.value)));
  const dur=$('#dur');
  if(dur){const ok=x.date&&x.end&&x.dep&&x.arr,m=ok&&instant(x.end,x.arr,x.toZone)>instant(x.date,x.dep,x.zone);dur.textContent=!ok?'':m?duration(x)+(!fl&&x.end!==x.date?' · arrivi il '+short(x.end):''):'Controlla le ore'}
  if(hotel)$('#notti').textContent=x.date&&x.end>x.date?stayLength(x):'';
  if(fl)$('#fusi').textContent='Ora locale: '+(x.zone===x.toZone?nomeFuso(x.zone):nomeFuso(x.zone)+' → '+nomeFuso(x.toZone))+' · Cambia';
  sfoglia(x.date)
 }
 if(fl)$('#fusi').onclick=()=>{apri(true);el.zone.focus()};
 // Un acquisto vero di solito vale per tutti i piani: la proposta segue «Prenotato» finché non scegli tu
 if(el.ambito)form.addEventListener('input',e=>{if(e.target.name==='booked'&&!dirty.has('ambito'))el.ambito.value=el.booked.checked?'tutti':'solo'});
 form.addEventListener('input',e=>{const n=e.target.name;dirty.add(n);auto.delete(n);if(n==='zone')auto.delete('toZone');segui(n)});
 segui()
}
const numero=v=>+String(v??'').replace(',','.')||0;
// Quanto tocca a ognuno, nella valuta della spesa. pesi: [[persona, numero]] → {quote:[[persona, importo]]} oppure {no: cosa non torna}.
// Le stesse regole di server/src/conti.ts, che ricontrolla tutto quando salva
function dividi(v,cur,modo,pesi){
 const u=10**decimali(cur),vivi=pesi.filter(p=>p[1]>0),tot=vivi.reduce((a,p)=>a+p[1],0),manca=v-tot;
 if(pesi.some(p=>p[1]<0))return {no:'I numeri non possono essere negativi.'};
 if(modo==='importi'&&Math.abs(manca)>=.5/u)return {no:(manca>0?'Mancano ':'Sono di troppo ')+money(arrotonda(Math.abs(manca),cur),cur)};
 if(modo==='percentuali'&&Math.abs(tot-100)>.001)return {no:(tot<100?'Manca il ':'È di troppo il ')+Math.abs(100-tot).toLocaleString('it-IT',{maximumFractionDigits:2})+'%'};
 if(!vivi.length)return {no:'Scegli almeno una persona.'};
 if(modo==='importi')return {quote:vivi};
 const parti=spartisci(Math.round(v*u),vivi.map(p=>p[1]));
 return {quote:vivi.map((p,i)=>[p[0],parti[i]/u])}
}
function moneyForm(x){
 const id=x?.id,tutti=[...new Set([...presenti(),...(x?[...x.parts,...pagato(x).map(p=>p[0])]:[])])].filter(i=>i>=0),soli=tutti.length<2;
 const cur0=x?.cur||[...T.money].reverse().find(m=>T.cambi.oggi?.[m.cur])?.cur||(during()&&T.cambi.oggi?.[valutaPosto()]?valutaPosto():'EUR');
 const modo0=x?.originale?.divisione||'uguale',valore=i=>{const u=T.people[i]?.uid,q=x?.originale?.quote.find(q=>q.uid===u);return q?q.valore:x?.quote?.find(q=>q[0]===i)?.[1]??0};
 const chi0=!x?'0':!x.paid?'no':x.paga?.length>1?'piu':String(x.paga?.[0][0]??x.who);
 const numeri=(nome,i,v,label)=>`<input name="${nome+i}" type="number" inputmode="decimal" min="0" step="any" value="${v}" aria-label="${label} ${esc(T.members[i])}">`;
 const {timbra}=modulo(x?'Modifica spesa':'Nuova spesa',`<article class="coupon scontrino"><label class="sp-tit" for="quanto">Quanto?</label><div class="sp-cifra"><input id="quanto" name="value" type="number" inputmode="decimal" min="0.01" max="100000000" step="any" required placeholder="0" aria-label="Importo" value="${x?.value??''}"${x?'':' autofocus'}><select name="cur" aria-label="Valuta">${Object.entries(valute()).map(([c,n])=>`<option value="${c}" ${c===cur0?'selected':''}>${esc(n)}</option>`).join('')}</select></div><small id="rate"></small>`+
 '<div class="mezzi">'+sotto('Per cosa?',campo('Per cosa?','name',x?.name,'text','placeholder="Es. Cena al porto"'))+sotto('Giorno',campo('Giorno','data',x?.data||oggiQui(),'date','',true))+'</div>'+
 '<div role="group" aria-label="Categoria"><b class="sp-tit">Categoria</b><div class="sp-chips">'+Object.keys(CATSPESE).map(c=>pastiglia('cat',c,ico(CATSPESE[c],17)+c,c===(x?.cat||'Cibo'))).join('')+'</div></div>'+
 '<div role="group" aria-label="Chi ha pagato"><b class="sp-tit">Chi ha pagato?</b><div class="sp-chips">'+tutti.map(i=>pastiglia('chi',i,who(i),chi0===String(i))).join('')+(soli?'':pastiglia('chi','piu','Più persone',chi0==='piu'))+pastiglia('chi','no','Ancora da pagare',chi0==='no')+'</div>'+
 (soli?'':'<div class="sp-paganti">'+tutti.map(i=>`<div class="sp-quota">${avatar(i,32)}<span>${who(i)}</span>${numeri('p',i,x?.paga?.find(p=>p[0]===i)?.[1]??'','Quanto ha pagato')}</div>`).join('')+'</div>')+'</div>'+
 (soli?'':'<div role="group" aria-label="Come si divide"><b class="sp-tit">Come si divide?</b><div class="sp-chips">'+[['uguale','Uguale'],['importi','Importi'],['percentuali','%'],['quote','Quote']].map(([k,n])=>pastiglia('modo',k,n,k===modo0)).join('')+'</div>'+(tutti.length>4?'<button type="button" class="textbtn" id="spTutti"></button>':'')+
 tutti.map(i=>`<div class="sp-quota">${avatar(i,32)}<span>${who(i)}</span><small data-tocca="${i}"></small><input name="parts" type="checkbox" value="${i}" ${!x||x.parts.includes(i)?'checked':''} aria-label="${esc(T.members[i])} partecipa">${numeri('q',i,modo0==='uguale'?'':valore(i),'Parte di')}</div>`).join('')+'</div>')+
 '<div class="hint" id="splitcost" aria-live="polite"></div></article>',async(v,fd)=>{
 const f=leggi(fd),rate=cambio(v.cur);
 if(f.no)return err(f.no);
 if(!rate)return err('Non conosco ancora il cambio di oggi per questa valuta. Riprova tra poco.');
 const uidDi=i=>T.people[i]?.uid,semplice=f.modo==='uguale'&&f.paga.length===1;
 if(!x)timbra(v.chi==='no'?'Da pagare':'Pagato');
 expenseFilter='all';spCat='';spDay='';costMember='all';
 upsert('money',{id:id||uid(),name:v.name.trim()||v.cat,cat:v.cat,data:v.data,paid:v.chi!=='no',value:f.v,cur:v.cur,rate,who:f.paga[0][0],parts:f.quote.map(q=>q[0]),
 ...(semplice?{}:{paga:f.paga,quote:f.quote,originale:{divisione:f.modo,pagatori:f.paga.map(([i,n])=>({uid:uidDi(i),importo:n})),quote:f.pesi.filter(p=>p[1]>0).map(([i,n])=>({uid:uidDi(i),valore:n}))}})},'Salvato')
 },'Salva spesa',del('money',id));
 // Il cambio definitivo è quello del giorno della spesa: lo mette il server quando salva
 const form=$('#edit'),cambio=c=>c==='EUR'?1:c===x?.cur&&form.elements.data.value===x.data?x.rate:T.cambi.oggi?.[c];
 function leggi(fd){
 const v=arrotonda(numero(fd.get('value')),fd.get('cur')),cur=fd.get('cur'),modo=soli?'uguale':fd.get('modo'),chi=fd.get('chi');
 const pesi=soli?[[tutti[0],1]]:tutti.map(i=>[i,modo==='uguale'?+fd.getAll('parts').includes(String(i)):modo==='importi'?arrotonda(numero(fd.get('q'+i)),cur):numero(fd.get('q'+i))]);
 const paga=chi==='piu'?tutti.map(i=>[i,arrotonda(numero(fd.get('p'+i)),cur)]).filter(p=>p[1]>0):[[chi==='no'?(x?.who??0):+chi,v]];
 if(!(v>0))return {no:'Scrivi quanto è costato.'};
 const giusti=dividi(v,cur,'importi',paga);
 if(chi==='piu'&&giusti.no)return {no:'Chi ha pagato: '+giusti.no.toLowerCase()};
 return {v,modo,pesi,paga,...dividi(v,cur,modo,pesi)}
 }
 let modo=modo0;
 function aggiorna(e){
 const fd=new FormData(form),c=fd.get('cur'),r=cambio(c),v=arrotonda(numero(fd.get('value')),c);
 // Cambiando modo si riparte da parti uguali, già scritte
 if(e?.target.name==='modo'&&(modo=fd.get('modo'))!=='uguale'){
 const n=tutti.length,u=10**decimali(c),pari=modo==='quote'?tutti.map(()=>1):modo==='percentuali'?spartisci(10000,tutti.map(()=>1)).map(p=>p/100):spartisci(Math.round(v*u),tutti.map(()=>1)).map(p=>p/u);
 for(let i=0;i<n;i++)form.elements['q'+tutti[i]].value=pari[i]
 }
 form.dataset.modo=modo;form.dataset.chi=fd.get('chi');if($('#spTutti'))$('#spTutti').textContent=fd.getAll('parts').length<tutti.length?'Tutti':'Nessuno';
 const f=leggi(new FormData(form));
 $('#rate').textContent=c==='EUR'?'':r?(v?'Circa '+money(arrotonda(v/r,'EUR'))+' · ':'')+'1 € = '+r.toLocaleString('it-IT',{maximumFractionDigits:3})+' '+c+(c===x?.cur&&fd.get('data')===x.data?'':' oggi. Quando salvi vale il cambio del giorno scelto.'):'Cambio non disponibile in questo momento.';
 for(const s of form.querySelectorAll('[data-tocca]')){const q=f.quote?.find(q=>q[0]===+s.dataset.tocca);s.textContent=q?money(q[1],c):''}
 const o=$('#splitcost');o.hidden=!f.no&&modo!=='uguale'||soli;o.classList.toggle('sp-no',!!f.no&&v>0);
 o.textContent=!v?'Scrivi l’importo: ti dico subito quanto tocca a ognuno.':f.no||'Diviso in '+f.quote.length+(f.quote.length===1?' parte':' parti uguali')+'.'
 }
 form.oninput=aggiorna;
 const tuttiBtn=$('#spTutti'),spunte=[...form.querySelectorAll('[name=parts]')];
 if(tuttiBtn)tuttiBtn.onclick=()=>{const si=spunte.some(s=>!s.checked);for(const s of spunte)s.checked=si;segnaToccato();aggiorna()};
 aggiorna()
}
const valute=()=>{
 const nomi=new Intl.DisplayNames('it',{type:'currency'}),prime=['EUR','JPY','USD','CHF','GBP'],altre=Object.keys(T.cambi.oggi||{}).filter(c=>!prime.includes(c)).sort();
 return Object.fromEntries([...prime,...altre].map(c=>[c,c+' · '+nomi.of(c)]))
};
function salda(da,a){
 const tutti=Object.fromEntries(T.members.map((n,i)=>[i,i?n:n+' (tu)']));
 const {timbra}=modulo('Segna un rimborso',`<article class="coupon scontrino"><div class="sp-cifra">${campo('Quanto, in euro','value',(pagamenti().find(g=>g[0]===da&&g[1]===a)?.[2]||0)/100||'','number','inputmode="decimal" min="0.01" step="0.01" placeholder="0"',true)}<b>EUR</b></div>
  <div class="passamano">${select('Chi ha dato i soldi','da',tutti,da)}${ico('ArrowRightLeft',20)}${select('A chi','a',tutti,a)}</div></article>`+info('Segnalo quando i soldi sono passati: i conti si aggiornano per tutti.'),async v=>{
 if(v.da===v.a)return err('Scegli due persone diverse.');
 timbra('Saldato');
 upsert('saldi',{id:uid(),da:+v.da,a:+v.a,value:+v.value,cur:'EUR',rate:1,data:oggiQui()},'Rimborso segnato')
 },'Segna rimborso')
}
const chiChip=(nome,i,scelto)=>pastiglia(nome,i,avatar(+i,26)+who(+i),String(scelto)===String(i));
function packForm(x,posto){
 const dove=x?doveVa(x):POSTI[posto]?posto:'stiva',chi=x?x.who??'no':0;
 const m=modulo(x?'Modifica voce':dove==='prima'?'Una cosa da fare':'Aggiungi alla valigia',`<input type="hidden" name="dove" value="${dove}">`+barraTipi('Dove va',Object.entries(POSTI).map(([k,[i,n]])=>[k,i,n]),dove)+
  `<article class="coupon targhetta" data-tipo="${dove}"><i class="foro"></i><div>${campo('Che cosa','name',x?.name,'text','class="nome" maxlength="200" placeholder="Che cosa?"'+(x?'':subito()),true)}${gruppo('Chi ci pensa?',[...new Set([...presenti(),...(x?.who!=null?[x.who]:[])])].map(i=>chiChip('who',i,chi)).join('')+pastiglia('who','no',x&&aTesta({...x,who:null})?'Ognuno la sua':'Non assegnato',chi==='no'))}</div></article>`,({dove,...v})=>{
  if(!v.name.trim())return err('Scrivi che cosa.');
  const nuova={...x,id:x?.id||uid(),name:v.name.trim(),who:v.who==='no'?null:+v.who,cat:x?.cat||'Vestiario e altro',done:x?.done||false};
  // Le spunte seguono la voce, anche se cambia nome o persona
  const segni=x?[...'ftr'].map(t=>[t,segnoV(x,t)]):[];if(x)scordaV(x);
  for(const [t,v] of segni)if(v)segnaV(nuova,t,v);
  if(doveVa(nuova)!==dove)segnaV(nuova,'o',dove);
  listaV=dove==='prima'?'prima':'dentro';upsert('pack',nuova,'Salvato')
 },x?'Salva':'Aggiungi',del('pack',x?.id));
 m.tipo('dove')
}
function taskDetail(k){
 let q=tasks().find(q=>q.k===k);if(!q)return close();if(q.kind==='pending')return details(get('books',q.id));
 let choices=q.kind==='ride'?['train','bus','car','flight'].map(i=>btn('fix:'+k+':'+i,types[i][1],types[i][0],'btn subtle')).join(''):q.kind==='stay'?btn('fix:'+k+':hotel','Aggiungi hotel','BedDouble','btn ink'):q.kind==='pack'?btn('go:bag','Apri valigia','Backpack','btn ink'):q.kind==='guaio'?q.cose.map(([fai,x])=>btn(fai+':'+x.id,fai==='ticket'?bookLabel(x):x.name,fai==='ticket'?types[x.type][0]:'MapPin','btn subtle')).join(''):q.kind==='rete'?btn('pronto','Biglietti e documenti','Ticket','btn ink')+btn('mpstrumento:scarica','Mappe','Map','btn subtle'):btn('day:'+q.id,'Apri il giorno','Calendar','btn ink');
 show(q.name,`<p>${esc(q.desc)}</p><div class="choices">${choices}</div>${presenti().length>1&&q.kind!=='rete'?members(T.assign[k]??0):''}<div class="actions">${q.kind==='rete'?btn('retebasta','Non mi serve','','btn subtle'):['stay','ride','guaio'].includes(q.kind)?btn('resolve:'+k,q.kind==='guaio'?'Va bene così':'Già organizzato','Check','btn subtle'):''}${presenti().length>1&&q.kind!=='rete'?btn('assign:'+k,'Assegna','UserPlus','btn subtle'):''}</div>`)
}
