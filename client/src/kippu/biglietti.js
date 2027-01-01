'use strict';
// I biglietti: disegno, elenco, scheda, emergenze, e il viaggio appena creato
function posterize(image,print){
 const c=document.createElement('canvas'),r=Math.min(1,1440/image.naturalWidth,1080/image.naturalHeight);
 c.width=Math.max(1,Math.round(image.naturalWidth*r));c.height=Math.max(1,Math.round(image.naturalHeight*r));
 const ctx=c.getContext('2d');ctx.drawImage(image,0,0,c.width,c.height);
 if(print){
 const p=ctx.getImageData(0,0,c.width,c.height),v=p.data;
 for(let i=0;i<v.length;i+=4){
 const l=v[i]*.29+v[i+1]*.6+v[i+2]*.11,noise=(Math.random()-.5)*16;
 for(let k=0;k<3;k++){
 const a=(v[i+k]-l)*1.3+(l-128)*1.08+128;
 v[i+k]=Math.round(a/25)*21+noise+[27,21,17][k]+(k===2?(120-l)*.18:0)
 }}ctx.putImageData(p,0,0)}
 let u=c.toDataURL('image/webp',.78);if(!u.startsWith('data:image/webp'))u=c.toDataURL('image/jpeg',.77);return u
}
// Chi è entrato senza un invito lo sa prima di compilare
const SUINVITO='Per creare un viaggio serve un link d’invito: chiedilo a chi usa già Kippu e aprilo qui, con questo account. Poi potrai crearne quanti ne vuoi.';
const suInvito=()=>show('Kippu è su invito',`<p>${SUINVITO}</p><div class="actions">${btn('close','Ho capito','','btn ink')}</div>`);
function apriNuovo(t){close();T=t;state.selected=T.id;spReset();go('home');toast('Viaggio creato')}
function tripForm(create=false,scheda='viaggio',nome='',bozza){
 const era={...T,...bozza};
 let design=create?'auto':era.design||'auto',picture=create?'':T.picture,image,loading=false;
 if(create&&!K.ammesso())return suInvito();
 if(create&&K.creazione())return creazioneUI(nome);
 const {form:f,timbra,values}=modulo(create?'Nuovo viaggio':'Impostazioni',`${create?'':schedeImpostazioni(scheda)}<div class="scheda" data-scheda="viaggio"><article class="coupon locandina"><div id="previewArt"><span id="quadro"></span>${campo('Nome del viaggio','name',create?nome:era.name,'text','data-citta maxlength="40" placeholder="Dove si va?"',true)}</div>
 <div class="mezzi">${sotto('Partenza',campo('Partenza','start',create?'':era.start,'date','',true))}${sotto('Ritorno',campo('Ritorno','end',create?'':era.end,'date','',true))}</div><small id="durata"></small></article><b class="sp-tit">Copertina</b><div class="coverchoices"></div>
 <input id="artfile" type="file" accept="image/*" hidden><label id="printlab" hidden><input type="checkbox" id="print" checked> Effetto poster</label><small id="artnote"></small>${create?'</div>':`${piuPiani()?'<b class="sp-tit">Quale piano vuoi vedere?</b>'+barraPiani():''}<b class="sp-tit">Chi viene con te</b>
 ${compagni(row('condividi',dot('UserPlus','green'),'Aggiungi persone','Manda il link: chi lo apre entra nel viaggio'))}
 <div class="card"><div class="soloLargo">${row('pronto',dot('CloudDownload'),'Senza rete','Che cosa si apre anche offline')}${row('calendario',dot('CalendarPlus'),'Calendario','Voli, hotel e attività nel tuo calendario')}${row('mpstrumento:ricordi',dot('Camera'),'Ricordi','I posti visti e le foto')}</div>${piuPiani()?'':T.piani?row('piani',dot('Archive','lilac'),'Piani in archivio','Guarda, riprendi o elimina quelli messi da parte'):row('piani',dot('Route','lilac'),'Aggiungi un altro piano','Un secondo piano, per confrontare e poi scegliere')}${(T.creatore?row('eliminaviaggio',dot('Trash2','red'),'Elimina viaggio','Sparisce per tutti'):row('lasciaviaggio',dot('DoorOpen','red'),'Esci dal viaggio','Gli altri continuano senza di te'))}</div></div>
 <div class="scheda" data-scheda="tu">${profiloImpostazioni()}</div>`}`,async v=>{
 if(loading)return err('Attendi il caricamento della foto.');
 if(!v.name.trim())return err('Scegli un nome.','name');
 if(v.end<v.start)return err('Il ritorno viene prima della partenza.','end');
 if(diff(v.start,v.end)>365)return err('Un viaggio può durare al massimo 366 giorni.','end');
 if(create){
  let nuovo;
  try{nuovo=await K.crea({name:v.name.trim(),start:v.start,end:v.end,design,picture:design==='own'?picture:''},era)}
  catch(x){if(x.creato)f.querySelector('.redbtn').textContent='Riprova ad aprire';throw x}
  timbra('Si parte!');
  return apriNuovo(nuovo)
 }
 const fuori=[...T.stops,...T.activities,...(T.nascoste?[...T.nascoste.stops,...T.nascoste.activities]:[]),...T.books.concat(T.nascoste?.books||[]).map(b=>b.type==='hotel'?b:{nome:bookLabel(b),date:b.type==='flight'?plus(b.date,1):b.date,end:b.end>b.date?plus(b.end,-1):b.end})].filter(x=>(x.start||x.date)<v.start||(x.end||x.date)>v.end);
 if(fuori.length)return err('Restano fuori dalle nuove date: '+fuori.slice(0,4).map(x=>x.city||x.nome||x.name).join(', ')+(fuori.length>4?' e altri '+(fuori.length-4):'')+'. Prima spostali o toglili.','end');
 Object.assign(T,{...v,name:v.name.trim(),design,picture:picture||''});nav='home';day=T.start;save('Salvato');scrollTo(0,0)
 },create?'Crea viaggio':'Salva');
 const gallery=$('.coverchoices'),cambiato=()=>{f.classList.add('cambiato');segnaToccato()};
 if(!create){
  f.classList.add('impostazioni');f.dataset.scheda=scheda;f.addEventListener('input',cambiato);
  f.querySelector('.schede').onclick=e=>{const b=e.target.closest('[data-k]');if(!b||f.dataset.scheda===b.dataset.k)return;const alta=modal.offsetHeight;f.dataset.scheda=b.dataset.k;for(const x of b.parentElement.children){x.classList.toggle('current',x===b);x.setAttribute('aria-pressed',x===b)}modal.scrollTop=0;
   // Le due schede sono alte diverse: la finestra si allunga invece di saltare
   if(!reduced())modal.animate([{height:alta+'px'},{height:modal.offsetHeight+'px'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'})}
 }
 function draw(){
 const name=f.elements.name.value||'Il tuo viaggio',test={id:T.id,name,design,picture};
 $('#quadro').innerHTML=artwork(test);
 gallery.innerHTML=Object.entries({...designs,...(picture?{own:'Foto'}:{})}).map(([k,v])=>`<button type="button" class="designpick" data-design="${k}" aria-pressed="${k===design}">${k==='auto'?'<span class="painting autoicon">'+ico('Sparkles',21)+'</span>':artwork({...test,design:k})}<span>${v}</span></button>`).join('')+'<button type="button" class="designpick tuafoto" data-foto>'+ico('ImagePlus',21)+'<span>La tua foto</span></button>';
 $('#printlab').hidden=!(image&&design==='own')
 }
 const giorni=()=>{const {start,end}=values(),n=start&&end?diff(start,end)+1:0;$('#durata').textContent=!start||!end?'':n<1?'Il ritorno viene prima della partenza':n+(n===1?' giorno':' giorni')};
 f.addEventListener('input',giorni);giorni();f.elements.name.oninput=draw;gallery.onclick=e=>{if(e.target.closest('[data-foto]'))return $('#artfile').click();let b=e.target.closest('[data-design]');if(!b)return;design=b.dataset.design;cambiato();draw()};
 $('#print').onchange=()=>{picture=posterize(image,$('#print').checked);draw()};
 $('#artfile').onchange=async e=>{
 let file=e.target.files[0];if(!file)return;
 const u=URL.createObjectURL(file);loading=true;
 try{const img=new Image();img.src=u;await img.decode();if(!f.isConnected)return;picture=posterize(img,$('#print').checked);image=img;design='own';cambiato();draw();$('#artnote').textContent='Puoi togliere l’effetto poster prima di salvare.'}
 catch{err('Foto non leggibile. Prova con un JPG o PNG.')}finally{loading=false;URL.revokeObjectURL(u)}
 };draw()
}


const sectionHead=(name,action='',count='')=>`<div class="shead"><h2>${esc(name)}${count!==''?' <span class="count">'+count+'</span>':''}</h2>${action}</div>`;
const miniTitle=(b)=>b.type==='hotel'?b.name:b.a&&b.b?b.a+' – '+b.b:b.name;

let deckIndex=0,deckKey='';
const booklet={flight:'Voli',train:'Treni',hotel:'Hotel',bus:'Bus',car:'Auto',other:'Altro'};
const isTransport=b=>['flight','train','bus','car'].includes(b.type);
const bookLabel=b=>b.type==='hotel'?b.name:miniTitle(b);
const dateTicket=d=>cap(fmt(d,{weekday:'short',day:'numeric',month:'short'}));
const stayLength=b=>diff(b.date,b.end)+(diff(b.date,b.end)===1?' notte':' notti');
const airlineArt=`<svg class="flightglyph" viewBox="0 0 98 50" fill="none" aria-hidden="true"><path d="M4 28H94" stroke="currentColor" stroke-dasharray="3 4"/><circle cx="4" cy="28" r="3" fill="currentColor"/><circle cx="94" cy="28" r="3" fill="currentColor"/><path d="M70 27c0-2-4-3-7-3l-12-1L40 7h-5l6 17-11 1-4-5h-3l2 8-2 7h3l4-5 11 1-6 16h5l11-16 12-1c3 0 7-1 7-3" fill="currentColor"/></svg>`;
const railArt=`<svg class="bullet" viewBox="0 0 168 39" fill="none" aria-hidden="true"><path d="M0 5H96c22 0 34 8 45 14l21 8c5 3 3 6-3 6H0Z" fill="currentColor"/><path d="M0 26H156M0 30H163M0 38H168" stroke="var(--rk)" stroke-width="2"/><path d="M112 10q8 1 25 10h-23l-11-10Z" fill="var(--rk)"/><path d="M0 15H95" stroke="var(--rk)" stroke-width="6" stroke-dasharray="9 5"/><path d="M59 6v20M65 6v20" stroke="var(--rk)" stroke-width="2"/></svg>`;
function innArt(b){
 const n=seed(b.name),m=n%3;
 const boxes=(x,y,n,r)=>{
   const paths=['',''];
   for(let i=0;i<n*r;i++)paths[Number((i+b.name.length)%5<2)]+='M'+(x+(i%n)*12)+' '+(y+Math.floor(i/n)*16)+'h6v9h-6Z';
   return paths.map((d,i)=>d?'<path d="'+d+'" fill="'+(i?'#ffcd79':'#6f9089')+'"/>':'').join('')
 };
 return `<svg class="innArt" viewBox="0 0 170 112" aria-hidden="true"><circle cx="113" cy="38" r="29" fill="#ffb28e"/><path d="M12 108V74h14V50h20V21h26v87Z" fill="#c9dbd3"/><path d="M133 108V48h16V35h21v73Z" fill="#b4cbc2"/><rect x="37" y="58" width="115" height="53" fill="#ee5426"/><path d="M57 110V31h16V15h43v16h16v79Z" fill="#fdf5e9"/><path d="M111 15h5v16h16v79h-21z" fill="#e4d9c6"/>
 ${m===1?'<path d="M69 15L94 1l26 14" fill="#2f524c"/>':'<path d="M72 15h45M56 31h77" stroke="#2f524c" stroke-width="4"/>'}
 ${boxes(64,39,5,3)}${boxes(41,63,1,2)}${boxes(138,63,1,2)}
 <path d="M80 111V93a12 12 0 1 1 24 0v18" fill="#202321"/><path d="M74 90h36l-6-10H80Z" fill="#e45937"/><path d="M85 81l-3 9m11-9v9m8-9 3 9" stroke="#ffead5" stroke-width="4"/>
 <path d="M0 112q2-24 18-21 7-20 21-4 23-5 24 25M123 112q2-29 20-21 13-27 27-9v30" fill="#3c635f"/></svg>`
}

// «BR96 + BR132» sono due aerei: lo dice il numero anche se lo scalo non è scritto
const soste=b=>{const n=new Set((b.name+' '+(b.number||'')).match(/\b(?=\w?[A-Z])[A-Z\d]{2} ?\d{1,4}\b/g)?.map(x=>x.replace(' ',''))).size-1;return b.via?'Via '+esc(b.via):n>0?n+(n===1?' scalo':' scali'):'Diretto'};
function ticketGraphic(b,departure=false){
 const route=(v,city,t)=>`<span class="airfield"><b class="${v?.length>5?'widecode':''}">${esc(v)}</b><span>${esc(city)}</span><strong>${esc(t)}</strong></span>`;
 const delta=diff(b.date,b.end);
 const details=`<span class="kmicro">${dateTicket(b.date)}${delta?' · '+short(b.end):''}</span>`;
 const name=esc(b.name),city=esc(b.b);
 if(b.type==='flight')return `<span class="flytop"><span>${ico('Plane',18)} ${name} <em>${esc(b.number)}</em></span><i>${dateTicket(b.date)}</i></span>
 <span class="flyroute">${route(b.from||b.a,b.from?b.a:'Partenza',b.dep)}
 <span class="flycenter">${esc(duration(b))}${airlineArt}<small>${soste(b)}</small></span>
 ${route(b.to||b.b,b.to?b.b:'Arrivo',b.arr+(delta?' +'+delta:''))}</span>`;
 if(b.type==='train')return `<span class="traintop"><span><span class="kmicro">${dateTicket(b.date)}</span><b>${name}</b></span>${railArt}</span>
 <span class="stations"><span><strong>${esc(b.dep)}</strong><i></i><b>${esc(b.a)}</b></span><span><strong>${esc(b.arr)}</strong><i></i><b>${city}${delta?' · '+short(b.end):''}</b></span></span>
 <span class="railnote">${duration(b)||b.seat?ico('TrainFront',15)+' '+esc([duration(b).trim(),b.seat].filter(Boolean).join(' · ')):''}</span>`;
 if(b.type==='hotel')return `<span class="innhead"><span class="innwords"><span class="kmicro">${ico('BedDouble',17)} ${city}</span><b>${name}</b><small>${stayLength(b)}${b.area?' · '+esc(b.area):''}</small></span>${innArt(b)}</span>
 <span class="stayperiod">${[['Check-in',b.date,b.dep],['Check-out',b.end,b.arr]].map(([k,d,t],i)=>'<span class="'+(departure&&i?'roomOut':'')+'"><small>'+ico(i?'DoorOpen':'KeyRound',15)+k+'</small><b>'+short(d)+'</b> <em>'+esc(t)+'</em></span>').join('')}</span>`;


 if(b.type==='bus'||b.type==='car')return `<span class="roadtop"><b>${ico(types[b.type][0],20)}${name}</b>${details}</span>
 <span class="roadbody"><span>${esc(b.a)}<strong>${esc(b.dep)}</strong></span><span class="roadline">${ico(types[b.type][0],21)}</span><span>${city}<strong>${esc(b.arr)}</strong></span></span>`;
 const pasto=/ristorant|trattori|osteri|pizzeri|\b(cena|pranzo|brunch|tavolo|izakaya|sushi|ramen|omakase|kaiseki|dinner|lunch)\b/i.test(b.name);
 return `<span class="entryticket${pasto?' tavolo':''}"><span class="entrydate">${b.date.slice(-2)}<i>${fmt(b.date,{month:'short'})}</i></span><span><small>${ico(pasto?'Utensils':'Ticket',16)}${pasto?'Tavolo':'Ingresso'}</small><b>${name}</b><span>${city}</span></span>${b.dep?'<strong>'+esc(b.dep)+'</strong>':''}</span>`
}
function bookingToggle(b){
 return click('bookstate:'+b.id,`<span class="minicheck"><svg viewBox="0 0 18 18" aria-hidden="true"><path pathLength="1" d="M3 9.5 7 13 15 5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="confirmword">${isBooked(b)?'Prenotato':'Da prenotare'}</span>`,'bookstate '+(isBooked(b)?'ready':'pending'),`role="switch" aria-checked="${isBooked(b)}" aria-label="${isBooked(b)?'Prenotato':'Da prenotare'} · ${esc(bookLabel(b))}"`)
}
// Nell'elenco si legge e basta: un tocco storto mentre scorri non deve cambiare una prenotazione. Si cambia nella scheda
const statoPrenotato=b=>`<span class="bookstate fermo ${isBooked(b)?'ready':'pending'}">${isBooked(b)?ico('Check',15)+'Prenotato':'Da prenotare'}</span>`;
const usato=b=>instant(b.end,b.arr||b.dep||'23:59',b.toZone)<Date.now();
function ticket(b,detail=false,home=false,departure=false){
 if(!b)return `<div class="card">${empty('Ticket','Nessun biglietto in arrivo','Aggiungine uno o controlla quelli da prenotare.',btn(T.books.length?'go:book':'newbook',T.books.length?'Vedi biglietti':'Aggiungi biglietto','Ticket','btn ink'))}</div>`;
 const body=ticketGraphic(b,departure);
 const data=`<span class="codearea">${b.code?click('copy:'+b.id,'<span>'+esc(b.code)+'</span>'+ico('Copy',15),'copyref','aria-label="Copia codice '+esc(b.code)+'"'):''}</span>`;
 return `<article class="coupon coupon-${b.type} ${!isBooked(b)?'unbooked':''} ${home?'homecoupon':''} ${!detail&&!home&&usato(b)?'usato':''}" data-coupon="${b.id}">
 ${detail?'<div class="ticketmain">'+body+'</div>':click('ticket:'+b.id,body,'ticketmain','aria-label="Apri '+esc((clean(bookLabel(b)).startsWith(clean(types[b.type][1]))?'':types[b.type][1]+' ')+bookLabel(b)+', '+short(b.date)+(b.type==='hotel'?' – '+short(b.end):b.dep?' alle '+b.dep+(b.arr?', arrivo '+b.arr:''):'')+(b.seat?', '+b.seat:''))+'"')}
 <div class="tearstrip">${home?data+btn('ticket:'+b.id,'Apri biglietto','Ticket','btn redbtn'):data+(detail?bookingToggle(b):statoPrenotato(b))}</div>
 </article>`
}
// Lo stesso comando in Panoramica e in Oggi. Senza un file si apre solo la scheda.
function apriPrenotazione(b){
 const conferma=b.type==='hotel'||b.type==='car';
 if(!b.files?.length)return btn('ticket:'+b.id,'Apri prenotazione','Ticket','btn ink');
 if(b.files.length>1)return btn('titoli:'+b.id,'Scegli file','Files','btn ink');
 return btn('getfile:'+b.id+':'+b.files[0].id,conferma?'Apri conferma':'Apri biglietto',conferma?'FileText':'Ticket','btn ink')
}
function passStub(p){
 if(!p)return `<div class="blankstub">${ico('Tickets',34)}<b>Nessun biglietto in arrivo</b>${btn(T.books.length?'go:book':'newbook',T.books.length?'Tutti i biglietti':'Nuovo biglietto','Plus','btn subtle')}</div>`;
 const b=p.b,leg=isTransport(b),title=leg?esc(b.a)+' – '+esc(b.b):esc(b.name),label=b.type==='hotel'?p.out?'Check-out':'Check-in':types[b.type][1];
 const pair=(place,city)=>'<span><strong>'+esc(place)+'</strong><small>'+esc(city)+'</small></span>';
 const summary=b.type==='flight'?'<span class="flystub">'+pair(b.from||b.a,b.a)+airlineArt+pair(b.to||b.b,b.b)+'</span>':'<span class="otherstub">'+ico(types[b.type][0],29)+'<b>'+title+'</b></span>';
 const meta=leg?[b.name,b.number].filter(Boolean).join(' '):[b.b,b.type==='hotel'?stayLength(b):''].filter(Boolean).join(' · ');
 return `${click('ticket:'+b.id,`<span class="stubmeta"><b>${p.inCorso?'Arrivo':label}</b> ${[dateTicket(p.out||p.inCorso?b.end:b.date),esc(p.out||p.inCorso?b.arr:b.dep)].filter(Boolean).join(' · ')}</span>${summary}<span class="stubcompany">${esc(meta)}</span>`,'stubmain','aria-label="Apri '+label+' '+title+'"')}
 <div class="stubtools">${b.code?click('copy:'+b.id,ico('Copy',15)+esc(b.code),'stubcopy','aria-label="Copia codice '+esc(b.code)+'"'):'<span></span>'}${apriPrenotazione(b)}</div>`
}
// Più file nello stesso biglietto: si sceglie quale mostrare
const titoli=b=>{
 show('Quale file vuoi aprire?',`<p>${esc(bookLabel(b))} · ${short(b.date)}</p><div class="card">${b.files.map(f=>row('getfile:'+b.id+':'+f.id,dot('FileText','blue'),f.name,docExt(f))).join('')}</div>`);
 // Quale si apre anche senza rete si vede prima di toccarlo
 modal.querySelectorAll('.rowtext').forEach(async(t,i)=>{
  const scrivi=s=>`<small class="copiaStato" data-stato="${s}">${statoFile(s)}</small>`;
  t.insertAdjacentHTML('beforeend',scrivi('controllo'));
  const {stato}=await K.copia(b.files[i]);t.lastChild.outerHTML=scrivi(stato==='manca'&&K.offline?.()?'rete':stato)
 })
};
// I biglietti già presi che servono da adesso in poi, in ordine
function mazzo(){
 const now=Date.now();
 return sortedBooks().filter(isBooked).flatMap(b=>{
  const m=instant(b.date,b.dep,b.zone),fine=instant(b.end,b.arr,b.toZone);
  // Un treno partito resta qui fino all'arrivo: codice e posto servono a bordo
  return [{b,m,inCorso:isTransport(b)&&m<=now&&fine>now},...(b.type==='hotel'?[{b,m:fine,out:true}]:[])]
 }).filter(x=>x.m>now||x.inCorso).sort((a,b)=>a.m-b.m)
}
function gestiMazzo(){
 const el=$('.deck');if(!el?.addEventListener)return;
 let t;
 el.addEventListener('touchstart',e=>{t=e.touches.length===1?e.touches[0]:null},{passive:true});
 el.addEventListener('touchcancel',()=>{t=null},{passive:true});
 el.addEventListener('touchend',e=>{
  const da=t;t=null;if(!da||e.touches.length||!e.changedTouches.length)return;
  const dx=e.changedTouches[0].clientX-da.clientX,dy=e.changedTouches[0].clientY-da.clientY;
  if(Math.abs(dx)>55&&Math.abs(dy)<35&&Math.abs(dx)>Math.abs(dy)*2)el.querySelector('[data-do="deck:'+-Math.sign(dx)+'"]')?.click()
 },{passive:true})
}
function giraMazzo(dir){
 const el=$('.deck'),max=Number(el?.dataset.size);if(!max)return;
 const fuoco=el.contains(document.activeElement)&&document.activeElement.dataset.do;
 deckIndex=(deckIndex+dir+max)%max;
 el.outerHTML=disegnando(homeStack);gestiMazzo();
 if(fuoco)$('.deck [data-do="'+CSS.escape(fuoco)+'"]')?.focus({preventScroll:true});
 if(!reduced())slide('.deck .stubmain',dir*22)
}
function homeStack(){
 const tutti=mazzo(),su=during()&&primaCosa()?.b?.id,gia=tutti.findIndex(x=>x.b.id===su),q=tutti.filter((x,i)=>i!==gia);   // quello è già in «Oggi», qui sopra
 if(gia>=0&&!q.length)return '';
 if(deckKey!==T.id||deckIndex>=q.length){deckKey=T.id;deckIndex=0}
 const p=q[deckIndex];
 return `<section class="nextdeck deck" data-size="${q.length}"><header><b>${!p?'Biglietti':p.inCorso?'In corso':deckIndex===0?'In arrivo':'Il tuo viaggio'}</b>${q.length>1?`<div class="decknav">${ib('deck:-1','ChevronLeft','Biglietto precedente','icon',16)}<span>${deckIndex+1} / ${q.length}</span>${ib('deck:1','ChevronRight','Biglietto successivo','icon',16)}</div>`:''}</header>${passStub(p)}</section>`
}

const freshQuery=()=>({q:'',on:'',city:'',state:'all'});
let query=freshQuery();
const matchesFields=b=>(!query.on||(b.date<=query.on&&b.end>=query.on))&&
 (!query.city||[b.a,b.b].some(c=>clean(c)===clean(query.city)))&&
 (query.state==='all'||isBooked(b)===(query.state==='ready'));
const bookText=b=>clean([b.name,b.number,b.a,b.b,b.from,b.to,b.code,b.area,b.seat,b.via,b.note,b.date,b.end,short(b.date),long(b.date),long(b.end),b.dep,b.arr,types[b.type][1],booklet[b.type],...(b.files||[]).map(f=>f.name)].join(' '));
const ticketHits=b=>matchesFields(b)&&(!query.q||textMatch(bookText(b),query.q));
let cercaBiglietti=false;   // la casella e i filtri stanno chiusi finché non servono
const refinements=()=>!!(query.on||query.city||query.state!=='all');
function bookFilters(){
 const cityList=[...new Set(T.books.flatMap(b=>[b.a,b.b]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'it'));
 const cityOpts={'':'Tutte le città',...Object.fromEntries(cityList.map(t=>[t,t]))};
 submitBox('Filtra biglietti',select('Città di partenza, arrivo o soggiorno','city',cityOpts,query.city)+select('Giorno del viaggio','on',{'':'Tutti i giorni',...Object.fromEntries(days().map(d=>[d,long(d)]))},query.on)+select('Stato','state',{all:'Tutti',ready:'Prenotati',pending:'Da prenotare'},query.state),data=>{
 Object.assign(query,data);close();drawTickets()
 },'Applica',btn('bookreset','Azzera','','textbtn'));$('#edit').dataset.libero='1'
}
function conditionChips(){
 const conditions=[query.city,query.on?short(query.on):'',query.state==='all'?'':query.state==='ready'?'Prenotati':'Da prenotare'].filter(Boolean).map(esc);
 const extra=conditions.length?'<div class="filterchips">'+click('refine',conditions.join(' · ')+ico('Pencil',15),'textbtn')+btn('bookreset','Azzera','X','textbtn')+'</div>':'';
 return extra
}
const noTickets=()=>empty('Search','Nessun biglietto trovato','Controlla i filtri o cerca un’altra città.',btn('bookreset','Mostra tutti','RotateCcw','btn ink'));
// Entrando nei Biglietti si scrivono subito quelli che si vedono; gli altri arrivano nei fotogrammi dopo, ognuno nel suo posto già alto giusto
const SUBITO=8;
const guscio=b=>`<article class="coupon coupon-${b.type}" data-coupon="${b.id}"></article>`;
// Il filtro dà precedenza alle schede che restano visibili. Una sola coda per pagina.
function completaBiglietti(slot,v){
 if(v.completi)return;
 if(v.frame){cancelAnimationFrame(v.frame);v.frame=0}
 v.occhio?.disconnect();v.occhio=null;
 const prima=[],dopo=[];let visibili=0,subito=0;
 for(const r of v.rows){
  if(!r.b)continue;
  if(!r.node.hidden)visibili++;
  if(r.node.firstChild!==null)continue;
  if(r.node.hidden)dopo.push(r);
  else{prima.push(r);if(visibili<=SUBITO)subito++}
 }
 if(!prima.length&&!dopo.length){v.completi=true;return}
 const modello=document.createElement('template');
 const scrivi=({node,b})=>{
  modello.innerHTML=ticket(b);
  const vero=modello.content.firstElementChild;
  node.className=vero.className;node.replaceChildren(...vero.childNodes)
 };
 const coda=prima.concat(dopo);let i=0;
 while(i<subito)scrivi(coda[i++]);
 // Un salto in fondo o il ritorno alla posizione salvata scavalca le schede lontane.
 const vicine=new Set();
 if(prima.length>40&&typeof IntersectionObserver!=='undefined'){
  const righe=new Map(prima.slice(i).map(r=>[r.node,r]));
  const occhio=v.occhio=new IntersectionObserver(voci=>{
   if(v.occhio!==occhio)return;
   for(const e of voci){
    const r=righe.get(e.target);
    if(e.isIntersecting&&!r.node.firstChild)vicine.add(r);else vicine.delete(r)
   }
  },{rootMargin:'320px 0px'});
  for(const n of righe.keys())occhio.observe(n)
 }
 function lotto(){
  v.frame=0;
  if(slot.isConnected){
   const fine=performance.now()+4;
   let rimasti=20;
   do{
    const r=vicine.size?vicine.values().next().value:coda[i++];
    vicine.delete(r);
    if(!r.node.firstChild){v.occhio?.unobserve(r.node);scrivi(r);rimasti--}
   }while(i<coda.length&&rimasti&&performance.now()<fine);
   if(i<coda.length){v.frame=requestAnimationFrame(lotto);return}
   v.completi=true
  }
  v.occhio?.disconnect();v.occhio=null
 }
 if(i<coda.length)v.frame=requestAnimationFrame(lotto);else v.completi=true
}
function bookingResults(mount=false){
 let scritti=0;
 const all=[],passati=[],ora=during()?Date.now():null;
 for(const b of sortedBooks()){
  if(ora!==null&&instant(b.end,b.arr,b.toZone)<ora)passati.push(b);else all.push(b)
 }
 for(const b of passati)all.push(b);
 const filtered=mount?all:all.filter(ticketHits);   // in viaggio, prima quelli che servono ancora
 const selezione=!!query.q||refinements();
 const groups=Object.keys(booklet).map(k=>[k,filtered.filter(b=>b.type===k)]).filter(([k])=>T.books.some(b=>b.type===k));
 if(!groups.some(([k])=>k===bookFilter))bookFilter='all';
 const prima=([,a])=>Math.min(...a.map(b=>instant(b.date,b.dep,b.zone)).filter(t=>t>=ora));
 const inOrdine=ora===null?groups:[...groups].sort((p,q)=>prima(p)-prima(q));   // in viaggio la prossima partenza sta in cima
 const match=mount?all:filtered.filter(b=>bookFilter==='all'||b.type===bookFilter);
 const chips=[['all','Tutti',filtered.length],...groups.map(([k,a])=>[k,booklet[k],a.length])];
 const rail=chips.map(([k,n,c])=>click('bookfilter:'+k,n+' <span>'+c+'</span>','typeTab '+(k===bookFilter?'current':''),'aria-pressed="'+(k===bookFilter)+'"')).join('');
 const extra=conditionChips();
 const header=`<div class="typeStrip">${rail}</div><div class="walletConditions">${extra}</div><p role="status" class="trovati">${trovati(match.length)}</p>`;
 const gaps=tasks().filter(q=>q.kind==='stay');
 const showGaps=mount||(!query.q&&!refinements()&&['all','hotel'].includes(bookFilter));
 if(!match.length)return header+noTickets();
 return header+`<div class="walletBody" data-filtro="${bookFilter}">${inOrdine.filter(([k,a])=>a.length&&(mount||k===bookFilter||bookFilter==='all')).map(([k,a])=>`<section class="passGroup${a.length===1?' singolo':a.length===2?' doppio':''}" data-kind="${k}"><header class="passGroupHead">${ico(types[k][0],21)}<h2>${booklet[k]}</h2></header><div class="couponGrid">${a.map(b=>mount&&(bookFilter!=='all'||selezione||scritti++>=SUBITO)?guscio(b):ticket(b)).join('')}</div>
 ${k==='hotel'&&showGaps?hotelGaps(gaps):''}</section>`).join('')}${showGaps&&!T.books.some(b=>b.type==='hotel')?hotelGaps(gaps):''}</div>`
}
// Il conto serve solo mentre si cerca: negli altri casi sta già nei tipi
const trovati=n=>query.q||refinements()?n+(n===1?' risultato':' risultati'):'';
const cercaAperta=()=>cercaBiglietti||!!query.q||refinements();
function bookPage(){
 const n=T.books.length;
 return `<header class="walletTitle"><div><h1>Biglietti</h1>${n?`<p id="reservedCount">${T.books.filter(isBooked).length} su ${n} prenotati</p>`:''}</div><div>${n?click('cercabiglietti',ico(cercaAperta()?'X':'SlidersHorizontal',19),'icon outline cercaBtn','aria-label="'+(cercaAperta()?'Chiudi e azzera la ricerca':'Cerca e filtra i biglietti')+'" title="'+(cercaAperta()?'Chiudi e azzera la ricerca':'Cerca e filtra')+'" aria-controls="cercaBiglietti" aria-expanded="'+cercaAperta()+'"'):''}${n?btn('newbook','Nuovo','Plus','btn ink nellaBarra'):''}</div></header>
 ${n?`<div class="findrail" id="cercaBiglietti" ${cercaAperta()?'':'hidden'}><div class="findfield">${ico('Search',19)}<input type="search" autocomplete="off" aria-label="Cerca biglietti" id="bookfind" placeholder="Città, codice, data…" value="${esc(query.q)}"></div>${btn('refine','Filtri','SlidersHorizontal','btn '+(refinements()?'ink':'tune'))}</div><div id="bookresults">${bookingResults(true)}${noTickets()}</div>`:empty('Tickets','Qui troverai i tuoi biglietti','Aggiungi un volo, un soggiorno o un altro biglietto.',btn('newbook','Crea biglietto','Plus','btn ink'))}
 ${altrove()}<div class="walletEnd">${btn('import','Usa una mail, un PDF o una foto','Mail','textbtn')}</div>`
}
// Each open wallet owns a stable set of nodes. Searching changes visibility only.
const wallets=new WeakMap();
function indexWallet(slot){
 const byId=new Map(T.books.map(b=>[String(b.id),b]));
 const rows=[...slot.querySelectorAll('.coupon')].map(node=>({node,b:byId.get(node.dataset.coupon),key:null}));
 const view={rows,tabs:[...slot.querySelectorAll('.typeTab')],
   sections:[...slot.querySelectorAll('.passGroup')],gaps:[...slot.querySelectorAll('.gaproom')],
   status:slot.querySelector('[role=status]'),conditions:slot.querySelector('.walletConditions'),
   empty:slot.querySelector('.empty'),body:slot.querySelector('.walletBody')};
 wallets.set(slot,view);return view
}
function drawTickets(reveal=false){
 const slot=$('#bookresults');if(!slot?.querySelectorAll)return;
 let v=wallets.get(slot);
 if(!v)v=indexWallet(slot);

 const terms=clean(query.q).split(/\s+/).filter(Boolean);
 const counts={all:0};
 for(const item of v.rows){
   const b=item.b;
   if(!b)continue;
   const hit=matchesFields(b)&&(!terms.length||terms.every(t=>(item.key??=bookText(b)).includes(t)));
   if(hit){counts.all++;counts[b.type]=(counts[b.type]||0)+1}
   const hide=!hit||(bookFilter!=='all'&&bookFilter!==b.type);
   if(item.node.hidden!==hide)item.node.hidden=hide
 }
 completaBiglietti(slot,v);
 const n=counts[bookFilter]||0;
 const era=postoBiglietto(v.tabs.find(t=>t.classList.contains('current')));
 for(const tab of v.tabs){
   const key=tab.dataset.do.split(':')[1],active=key===bookFilter;
   const count=tab.querySelector('span'),txt=String(counts[key]||0);
   if(count.textContent!==txt)count.textContent=txt;
   if(tab.classList.contains('current')!==active){
     tab.classList.toggle('current',active);tab.setAttribute('aria-pressed',String(active));if(active)scivola(era,tab)
   }
 }
 for(const section of v.sections){
   const k=section.dataset.kind;
   const hide=!counts[k]||(bookFilter!=='all'&&bookFilter!==k);
   if(section.hidden!==hide)section.hidden=hide
 }
 if(v.body.dataset.filtro!==bookFilter)v.body.dataset.filtro=bookFilter;
 const showGaps=n>0&&!query.q&&!refinements()&&['all','hotel'].includes(bookFilter);
 for(const gap of v.gaps)if(gap.hidden===showGaps)gap.hidden=!showGaps;
 const summary=trovati(n);
 if(v.status.textContent!==summary)v.status.textContent=summary;
 if(v.body.hidden!==(n===0))v.body.hidden=n===0;
 if(v.empty.hidden!==(n!==0))v.empty.hidden=n!==0;
 const chips=conditionChips();
 if(v.chips!==chips){v.conditions.innerHTML=chips;v.chips=chips}
 const f=$('[data-do="refine"]');if(f){f.classList.toggle('ink',refinements());f.classList.toggle('tune',!refinements())}
 if(reveal)requestAnimationFrame(()=>{
   const tab=slot.querySelector('.typeTab.current');
   if(!tab?.isConnected)return;
   const rail=tab.parentElement;
   if(tab.offsetLeft<rail.scrollLeft+8||tab.offsetLeft+tab.offsetWidth>rail.scrollLeft+rail.clientWidth-8)
     rail.scrollLeft=Math.max(0,tab.offsetLeft-30)
 })
}
function syncBooking(b){
 const view=wallets.get($('#bookresults'));
 const entry=view?.rows.find(x=>x.b===b);
 if(!entry)return;
 const node=entry.node;
 node.classList.toggle('unbooked',!isBooked(b));
 const stato=node.querySelector('.bookstate');if(stato)stato.outerHTML=statoPrenotato(b);
 if(query.state!=='all')drawTickets()
}
document.addEventListener('input',e=>{
 if(e.target.id==='cftutto'){cfTutto=e.target.checked;modal.querySelector('.cf').toggleAttribute('data-tutto',cfTutto)}
 if(e.target.id==='bookfind'){query.q=e.target.value;drawTickets()}
 if(e.target.id==='docfind'){docFind=e.target.value;drawDocs()}
 if(e.target.id==='docscope'){docScope=e.target.value;drawDocs()}
})


function hotelGaps(gaps){
 return gaps.map(q=>click('fix:'+q.k+':hotel',ico('BedDouble')+'<span><b>'+esc(q.name)+' da aggiungere</b><small>'+esc(q.desc)+'</small></span>'+ico('Plus'),'gaproom')).join('')
}
function flipBook(id,el){
 const b=get('books',id),newValue=!isBooked(b),box=el.closest('.coupon');
 if(!b)return;
 // Un acquisto nuovo sta in un piano solo: vale per tutti?
 if(newValue&&b.piano){if(piuPiani())return pianiConferma(b);perTutti(b)}
 b.booked=newValue;save('',true,false);
 el.setAttribute('aria-checked',String(newValue));el.setAttribute('aria-label',(newValue?'Prenotato':'Da prenotare')+' · '+bookLabel(b));
 el.querySelector('.confirmword').textContent=newValue?'Prenotato':'Da prenotare';
 el.classList.remove('spring','pending','ready');
 el.classList.add(newValue?'ready':'pending','spring');
 box.classList.toggle('unbooked',!newValue);
 const count=$('#reservedCount');if(count)count.textContent=T.books.filter(isBooked).length+' su '+T.books.length+' prenotati';
 if(nav==='book'&&!modal.contains(el)&&query.state!=='all'){
  const attivo=document.activeElement===el;
  drawTickets();
  if(attivo)$('#bookresults .typeTab.current')?.focus({preventScroll:true});
  }
 if(modal.open&&modal.contains(el)){if(nav==='book')syncBooking(b);else render()}
 // Un tocco per sbaglio non deve cambiare una prenotazione senza che te ne accorgi
 conAnnulla('stato:'+id,'«'+bookLabel(b)+'»: '+(newValue?'prenotato':'da prenotare'),()=>{const x=get('books',id);if(!x)return;x.booked=!newValue;save('Rimesso com’era',true);if(modal.open&&modal.querySelector('[data-coupon="'+CSS.escape(id)+'"]'))details(x)})
}
const safeLink=url=>/^https?:\/\/[^\s]+$/i.test(url||'');
function details(b){
 const isHotel=b.type==='hotel';
 const files=(b.files||[]).map(f=>rigaCopia({f,apri:'getfile:'+b.id+':'+f.id,extra:ib('detach:'+b.id+':'+f.id,'X','Togli '+f.name+' dal biglietto','icon',16)})).join('');
 const tipo=types[b.type][1],fusi=isTransport(b)&&!b.senzaFuso&&b.zone!==b.toZone;   // date e ore stanno già nel biglietto: si aggiunge solo di che posto sono, se cambia
 show((clean(bookLabel(b)).startsWith(clean(tipo))?'':tipo+' · ')+bookLabel(b),ticket(b,true)+
 `${fusi?`<p class="fusiBiglietto">Partenza con l’ora di ${esc(nomeZona(b.zone))}, arrivo con quella di ${esc(nomeZona(b.toZone))}</p>`:''}${b.files?.length?apriPrenotazione(b).replace('btn ink','btn ink full'):''}
 ${b.note?'<p class="righe">'+esc(b.note)+'</p>':''}${safeLink(b.url)?'<a href="'+esc(b.url)+'" target="_blank" rel="noopener noreferrer">'+ico('ExternalLink',16)+'Apri la prenotazione</a>':''}
 ${!isTransport(b)?b.locale?btn('taxi:'+b.id,'Mostra al tassista','Car','btn ink full'):isHotel&&inJP(b.b,b.xy)?btn('editbook:'+b.id+':locale','Aggiungi l’indirizzo in giapponese','Languages','btn subtle full'):'':''}
 ${files?'<div class="copie">'+files+'</div>':''}<div class="vie">${portami(b)}</div><div class="filetools">${btn('allega:'+b.id,'Aggiungi file','Plus','btn subtle')}${btn('downloadticket:'+b.id,'Esporta','Download','btn subtle')}${btn('calendario:'+b.id,'Calendario','CalendarPlus','btn subtle')}${btn('sullamappa:books:'+b.id,'Mappa','Map','btn subtle')}</div>
 <small>${files?'Tutto il gruppo può vedere questi file. ':''}Porta con te anche l’originale.</small>
 <div class="actions fisse">${del('books',b.id)}${btn('editbook:'+b.id,'Modifica','Pencil','btn ink')}</div>`);
 segnaOffline()
}
// Da mettere davanti agli occhi di chi guida: grande, nella lingua del posto
function taxi(b){
 const jp=inJP(b.b,b.xy),lingua=jp?'lang="ja"':'translate="no"';
 show('Per il taxi',`<div class="taxi">${jp?'<p lang="ja">ここまでお願いします</p>':''}<b ${lingua}>${esc(b.locale)}</b><small>${esc(b.name)}${jp?' · sopra c’è scritto «Mi porti qui, per favore»':''}</small></div>
 <div class="actions">${portami(b)}${btn('copialocale:'+b.id,'Copia','Copy','btn subtle')}${btn('ticket:'+b.id,'Torna al biglietto','ArrowLeft','btn subtle')}</div>`)
}
// I numeri che servono quando qualcosa va storto. Sono scritti qui, non scaricati: si leggono anche senza rete.
// Fonti: japan.travel/en/plan/hotline e viaggiaresicuri.it, scheda Giappone (controllati il 23/12/2026).
// Il link usa +81: funziona sia con la SIM italiana sia con una giapponese
// Fuori dal Giappone: il 112 vale in tutta Europa, e l'Unità di Crisi della Farnesina risponde agli italiani da ogni Paese. Gli altri numeri cambiano: si rimanda alla scheda ufficiale
function emergenze(){
 const giorno=during()||T.start,zona=during()?doveSei().zona:fusoDi(cityAt(giorno)?.city||T.stops[0]?.city||'')||'';
 return inJP(cityAt(giorno)?.city||'',stopXY(cityAt(giorno)))||!cityAt(giorno)&&inGiappone()?emergenzeGiappone():emergenzeAltrove(zona)
}
function emergenzeAltrove(zona){
 const casa=during()&&hotelAt(during()),n=(tel,numero,titolo,testo)=>`<a class="row numero" href="tel:${tel}"><span class="rowtext"><b>${titolo}</b><small>${testo}</small></span><strong>${numero}</strong></a>`;
 show('Emergenze',`<div class="card">${zona.startsWith('Europe/')?n('112','112','Emergenza','Polizia, ambulanza e pompieri, gratis'):''}${zona==='Europe/Rome'?'':n('+390636225','+39 06 36225','Unità di Crisi','Farnesina, per gli italiani all’estero, 24 ore su 24')}</div>
 ${zona.startsWith('Europe/')?'':'<p>Polizia e ambulanza hanno un numero diverso in ogni Paese: lo trovi nella scheda della Farnesina. Guardala prima di partire, finché c’è rete.</p>'}
 ${casa?`<h3>Dove dormi stanotte</h3><p><b>${esc(casa.name)}</b>${casa.locale?'<br><span translate="no">'+esc(casa.locale)+'</span>':''}</p>`:''}
 <div class="actions"><a class="btn subtle" target="_blank" rel="noopener noreferrer" href="https://www.viaggiaresicuri.it/">Scheda del Paese</a></div>`)
}
function emergenzeGiappone(){
 const oggi=during(),casa=oggi&&hotelAt(oggi),n=(numero,titolo,testo)=>`<a class="row numero" href="tel:${numero.replace(/\D/g,'').replace(/^0/,'+81')}"><span class="rowtext"><b>${titolo}</b><small>${testo}</small></span><strong>${numero}</strong></a>`;
 show('Emergenze in Giappone',`<div class="card">${n('119','Ambulanza e incendi','Gratis, sempre attivo')}${n('110','Polizia','Gratis, sempre attivo')}${n('050-3816-2787','Assistenza turisti','24 ore su 24, in inglese')}${n('03-3453-5291','Ambasciata d’Italia','A Tokyo, in orario d’ufficio')}${n('090-3908-1006','Ambasciata, emergenze','Quando gli uffici sono chiusi')}</div>
 ${casa?`<h3>Dove dormi stanotte</h3><p><b>${esc(casa.name)}</b>${casa.locale?'<br><span lang="ja">'+esc(casa.locale)+'</span>':''}</p>`:''}
 <h3>Da dire o mostrare</h3><p><b lang="ja">助けてください</b><br>Tasukete kudasai · Aiutatemi</p><p><b lang="ja">救急車を呼んでください</b><br>Kyūkyūsha o yonde kudasai · Chiamate un’ambulanza</p>
 <div class="actions"><a class="btn subtle" target="_blank" rel="noopener noreferrer" href="https://www.jma.go.jp/bosai/map.html#lang=en">Meteo e allerte</a><a class="btn subtle" target="_blank" rel="noopener noreferrer" href="https://ambtokyo.esteri.it/">Ambasciata d’Italia</a></div>`)
}
// Dove si va. «preciso» vuol dire che il posto si riconosce: coordinate, una stazione, un aeroporto, un hotel, un indirizzo.
// Una città da sola non basta per un percorso: quella si cerca
const soloCitta=v=>!v||T.stops.some(s=>clean(s.city)===clean(v))||Object.keys(CENTERS).some(c=>clean(c)===clean(v))||!!coords[v];
function capolinea(b,parte){
 const posto=(parte?b.a:b.b)||'',sigla=parte?b.from:b.to;
 if(b.type==='flight')return {dove:'Aeroporto '+(sigla||posto),preciso:!!sigla||!soloCitta(posto)};
 const nome=b.type==='train'&&!/staz|station|駅/i.test(posto)?'Stazione '+posto:posto;
 return {dove:nome,preciso:!soloCitta(posto)}
}
function destinazione(x){
 if(validXY(x.xy))return {dove:x.xy.join(','),nome:x.name,preciso:true};
 if(x.type==='hotel')return {dove:[x.name,x.area,x.b].filter(Boolean).join(' '),preciso:!!x.name};
 if(x.type==='other')return {dove:x.locale||[x.name,x.b].filter(Boolean).join(' '),preciso:!!x.locale};
 const posto=x.place||'';
 return {dove:/\d/.test(posto)&&!soloCitta(posto)?posto:[x.name,posto].filter(Boolean).join(' '),nome:x.name,preciso:/\d/.test(posto)&&!soloCitta(posto)}
}
const parteDopo=(x,ora)=>instant(x.date,x.dep,x.zone||K.tempo.fusoAlle(T,x.date,x.dep,aiutiTempo(T)))>ora;
// In «Oggi» un posto solo: la partenza finché non sei partito, poi l'arrivo
const vaiViaggio=(x,parte=parteDopo(x,Date.now()))=>indicazioni({...capolinea(x,parte),breve:parte?'Vai alla partenza':'Vai all’arrivo'});
// Per un viaggio: prima si va alla partenza, e l'arrivo si può guardare; dopo la partenza conta solo l'arrivo
function portami(x,ora=Date.now()){
 if(!isTransport(x))return indicazioni(destinazione(x));
 return parteDopo(x,ora)?indicazioni(capolinea(x,true),'Vai alla partenza')+indicazioni(capolinea(x,false),'Vedi arrivo','secondo'):indicazioni(capolinea(x,false),'Vai all’arrivo')
}
// Allegare parte dai Documenti: un file già caricato si collega, senza caricarlo due volte
function scegliAllegato(b){
 const adatto=b.type==='hotel'?'stay':isTransport(b)?'ride':'misc',tutti=records();
 const docs=tutti.filter(d=>!d.ref).sort((x,y)=>(y.cat===adatto)-(x.cat===adatto));
 show('Aggiungi un file',`<p>${docs.length?'Scegli un file dai tuoi Documenti o caricane uno nuovo.':'Puoi caricare un file dal telefono o dal computer.'}</p>
 ${docs.length?'<div class="card">'+docs.map(d=>docItem({...d,action:'collega:'+b.id+':'+d.id})).join('')+'</div>':''}
 ${tutti.length>docs.length?'<small>Qui trovi solo i file che non hai già aggiunto a un biglietto.</small>':''}
 <div class="filetools"><label class="btn ${docs.length?'subtle':'ink'}">${ico('Upload',17)} Carica un file<input id="ticketfile" type="file" accept="application/pdf,image/*" hidden></label></div>
 <small id="filehint">PDF o foto fino a 4 MB. Tutto il gruppo vedrà il file.</small>
 <div class="actions">${btn('ticket:'+b.id,'Torna al biglietto','ArrowLeft','btn subtle')}</div>`);
 const upload=$('#ticketfile');
 upload.onchange=async()=>{
 const f=upload.files[0],hint=$('#filehint');if(!f)return;
 upload.disabled=true;hint.textContent='Carico il file…';
 try{await K.allega(T,b,f);if(upload.isConnected)details(get('books',b.id)||b)}
 catch(x){hint.textContent=x.message}finally{upload.disabled=false}
 }
}
function collega(b,d){
 T.docs=T.docs.filter(x=>x.id!==d.id);(b.files??=[]).push({...d,priv:false});
 save('File aggiunto',true);details(b)
}
// Fuori dal biglietto il file torna nei Documenti: non si perde mai
const scollega=files=>T.docs.push(...files.map(f=>({...f,priv:false})));


const taskRow=q=>row('task:'+q.k,dot(q.i,q.tone,22),q.name,q.desc,T.assign[q.k]!==undefined?avatar(T.assign[q.k],28):'','task');
function starter(){
 return hero()+leggeUI()+ideeSezione()+`<section class="startTrip">${sectionHead('Oppure aggiungi a mano',ib('custom','Pencil','Modifica viaggio','icon outline',17))}
 <div class="card starterlist">
 ${row('newstop',dot('MapPinned','red',23),'Aggiungi la prima tappa','Scegli una città e le date del soggiorno.')}
 ${row('newbook',dot('Ticket','blue',23),'Aggiungi un biglietto','Volo, treno, hotel o altro.')}
 ${row('newact',dot('CalendarPlus','sand',23),'Aggiungi attività','Un posto, con o senza orario.')}
 ${row('invite',dot('Users','green',23),'Chi viene con te?',presenti().length===1?'Invita i tuoi compagni.':presenti().length+' partecipanti')}
 </div></section>`
}
