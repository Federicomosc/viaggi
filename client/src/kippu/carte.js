'use strict';
// La guida delle città, gli inviti, il documento singolo, il PDF, la mail e il video
// Schede città. Vengono usati solo i testi pubblici, senza inserire markup remoto.
const guideCache=new Map(),guideRequests=new Map();
const guideSources=[['it.wikivoyage.org','Wikivoyage'],['it.wikipedia.org','Wikipedia'],['en.wikivoyage.org','Wikivoyage · inglese']];
const translateGuide={'Understand':'Da sapere','Get in':'Come arrivare','Get around':'Come spostarsi','See':'Cosa vedere','Do':'Cosa fare','Buy':'Acquisti','Eat':'Dove mangiare','Drink':'Locali','Sleep':'Dove dormire','Go next':'Nei dintorni','History':'Storia','Geography':'Geografia'};
const guideTopics=['Da sapere','Come orientarsi','Come arrivare','Come spostarsi','Cosa vedere','Cosa fare','Dove mangiare','Cenni storici','Monumenti e luoghi d’interesse','Storia','Geografia fisica','Cultura','Nei dintorni','Acquisti','Dove dormire'];
function parseGuide(value){
 const blocks=value.replace(/\r/g,'').replace(/\u00a0/g,' ').split(/^={2,5}\s*([^=\n]+?)\s*={2,5}\s*$/gm);
 const excerpt=(s,limit)=>{
 const p=s.trim().replace(/\s+/g,' ');if(p.length<=limit)return p;
 const i=p.lastIndexOf('. ',limit);return i>limit*.44?p.slice(0,i+1):p.slice(0,limit).trim()+'…'
 };
 const lead=excerpt(blocks.shift(),520);
 const chapters=[];
 for(let i=0;i<blocks.length-1;i+=2){
 let title=translateGuide[blocks[i].trim()]||blocks[i].trim();
 const content=blocks[i+1].trim();
 if(content.length<64||title.length>49||/note|voci correlate|progetti|bibliograf|collegamenti|riferimenti|fonti|pericoli|sanitar|sicurezza|emergen|prezzi|rispettare|contatti|cope|stay safe|stay healthy|reference|external links/i.test(title)||chapters.some(q=>q.title===title))continue;
 chapters.push({title,body:excerpt(content,730)})
 }
 chapters.sort((a,b)=>{let ix=k=>guideTopics.includes(k)?guideTopics.indexOf(k):100;return ix(a.title)-ix(b.title)});
 return {lead,chapters:chapters.slice(0,6)}
}
async function chapterSource(city,index,signal){
 const [host,label]=guideSources[index];
 const pageName=clean(city)==='kawaguchiko'?(index===2?'Lake Kawaguchi':'Lago Kawaguchi'):city;
 const params=new URLSearchParams({action:'query',prop:'extracts|pageprops|info',titles:pageName,redirects:1,explaintext:1,exsectionformat:'wiki',inprop:'url',format:'json',origin:'*'});
 const resp=await fetch('https://'+host+'/w/api.php?'+params,{signal,referrerPolicy:'no-referrer'});
 if(!resp.ok)throw Error();
 const page=Object.values((await resp.json()).query?.pages||{})[0];
 if(!page?.extract||page.pageprops?.disambiguation!==undefined||page.ns!==0)throw Error();
 const guide=parseGuide(page.extract);
 if(guide.lead.length<56&&guide.chapters.length<1)throw Error();
 return {...guide,title:page.title,label,index,url:'https://'+host+'/wiki/'+encodeURIComponent(page.title.replaceAll(' ','_'))}
}
async function citySource(s){
 const key=clean(s.city);
 if(guideCache.has(key))return guideCache.get(key);
 if(guideRequests.has(key))return guideRequests.get(key);
 const work=(async()=>{
   let brief;
   for(let i=0;i<guideSources.length;i++){
    try{
     const doc=await chapterSource(s.city.trim(),i,AbortSignal.timeout(i===2?3600:4200));
     if(doc.chapters.length>1){guideCache.set(key,doc);return doc}
     brief??=doc
    }catch{}
   }
   if(brief)guideCache.set(key,brief);
   return brief
 })();
 guideRequests.set(key,work);
 try{return await work}finally{guideRequests.delete(key)}
}
function guideReader(s,doc){
 const search='https://it.wikipedia.org/wiki/Speciale:Ricerca?search='+encodeURIComponent(s.city);
 if(!doc)return '<p>Guida non disponibile per questa tappa.</p><a target="_blank" rel="noopener noreferrer" href="'+search+'">Cerca su Wikipedia '+ico('ExternalLink',16)+'</a>';
 const source=`<a href="${esc(doc.url)}" target="_blank" rel="noopener noreferrer">${esc(doc.label)} ${ico('ExternalLink',15)}</a>`;
 return `<div class="guideRef">${source}<span>${esc(doc.title)}</span></div>
 ${doc.index===2?'<small>Testo in inglese. I titoli principali sono tradotti in italiano.</small>':''}
 ${doc.lead?'<p>'+esc(doc.lead)+'</p>':''}
 <div class="chapters">${doc.chapters.map(({title,body})=>`<details name="guide"><summary>${esc(title)}${ico('ChevronDown',19)}</summary><p>${esc(body)}</p></details>`).join('')}</div>
 <small class="creditline">Estratti abbreviati da ${source} · <a href="${esc(doc.url)}?action=history" target="_blank" rel="noopener noreferrer">Autori</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></small>`
}
function cityModal(i){
 const s=T.stops[i];if(!s)return;
 const name=s.city,p=cities.indexOf(name),hotel=T.books.find(b=>b.type==='hotel'&&clean(b.b)===clean(s.city)&&b.date<s.end&&b.end>s.start);
 const h=hotel?click('ticket:'+hotel.id,ico('BedDouble',22)+'<span><small>Soggiorno'+(isBooked(hotel)?'':' · Da prenotare')+'</small><b>'+esc(hotel.name)+'</b><small>Check-in '+short(hotel.date)+' · '+esc(hotel.dep)+'</small></span>'+ico('ChevronRight',18),'guidestay'):'';
 const extra=p<0?'':`<section class="guideSpot"><div><small>Da scoprire</small><b>${esc(sights[p])}</b></div>${btn('salvatappa:'+i,T.fav.includes(s.id)?'Salvato':'Salva',T.fav.includes(s.id)?'Check':'Bookmark','btn subtle')}</section>`;
 const cached=guideCache.get(clean(s.city));
 show('Guida della città',`<article class="citystory"><header>${stopPic(s)}<div><span class="over">${range(s.start,s.end)} · ${nights(s)}</span><h2>${esc(name)}</h2></div></header>
 <div class="cityActions">${btn('citymap:'+i,'Mappa','Map','textbtn')}${indicazioni({dove:name})}${ib('editstop:'+s.id,'Pencil','Modifica tappa','icon outline',17)}</div>
 ${p!==-1?'<p class="leadnote">'+esc(notes[p])+'</p>':''}
 <div class="guideContent" aria-live="polite">${cached?guideReader(s,cached):'<small class="loadingguide">Guida in caricamento…</small>'}</div>
 ${extra}${h}</article>`,true);
 modal.classList.add('reader');
 const panel=modal.querySelector('.guideContent');
 if(!cached)citySource(s).then(doc=>{if(panel?.isConnected)panel.innerHTML=guideReader(s,doc)})
}

const vedranno=()=>{const l=presenti().filter(Boolean).map(i=>T.members[i]);return l.length?(l.length===1?'vedrà anche ':'vedranno anche ')+l.join(', ')+', e chi entrerà dopo.':'vedrà chi entrerà nel viaggio.'};
const compagni=(altro='')=>`<div class="card">${presenti().map(i=>`<div class="row">${avatar(i)}<b>${who(i)}</b><small>${T.people[i]?.creatore?'Organizzatore':'Partecipante'}</small>${T.creatore&&i?ib('togli:'+T.people[i].id,'X','Togli '+T.members[i]+' dal viaggio','icon',16):''}</div>`).join('')}${altro}</div>`;
function invite(){
 const link=location.origin+'/invito/'+T.invito;
 show('In viaggio insieme',`${compagni()}
 ${`<label>Link d’invito<input id="linkinvito" readonly value="${esc(link)}"></label>
 <div class="actions">${btn('nuovolink','Cambia link','RefreshCw','btn subtle')}${btn('condividi','Manda l’invito','Share2','btn redbtn')}</div>
 <small>${T.invitoScade&&Date.parse(T.invitoScade)<Date.now()?'Questo link è scaduto: tocca «Cambia link» per averne uno nuovo.':T.invitoScade?'Il link vale fino al '+new Date(T.invitoScade).toLocaleDateString('it-IT',{day:'numeric',month:'long'})+'.':''}</small>
 ${info('Chi apre il link entra nel viaggio: vede e modifica programma, biglietti e spese. I documenti «Solo io» restano tuoi. Se il link finisce in mani sbagliate, cambialo.')}`}
 ${btn('planpdf','Programma in PDF','Download','btn subtle full')}`)
}
function documentDetail(x){
 if(!x)return;
 const d=records().find(y=>!y.ref&&y.id===x.id),foto=/^image\//.test(x.tipo||''),pdf=x.tipo==='application/pdf'&&navigator.pdfViewerEnabled;
 show('Documento',`<div class="dochero">${docMark(d.cat)}<div><small>${families[d.cat][0]}</small><h3>${esc(x.name)}</h3><span>${esc(ownerName(d))} · ${esc(docExt(d))}</span></div></div>${foto||pdf?`<div class="docvista"><div id="docpreview" role="status">Apro l’anteprima…</div>${click('aprifile:'+x.id,'<span>'+ico('Maximize2',18)+'A tutto schermo</span>','','aria-label="Apri '+esc(x.name)+' a tutto schermo"')}</div>`:btn('aprifile:'+x.id,'Apri','Maximize2','btn ink full')}
 <div class="copie">${rigaCopia({f:x,senzaNome:true})}</div>
 ${info(x.priv?'Lo vedi solo tu.':'Lo vede tutto il gruppo.',x.priv?'LockKeyhole':'Users')}
 <div class="actions">${del('docs',x.id)}${x.mio?btn('privacy:'+x.id,x.priv?'Condividi':'Rendi privato',x.priv?'Users':'Lock','btn subtle'):''}${btn('editdoc:'+x.id,'Modifica','Pencil','btn subtle')}</div>`);
 segnaOffline();
 if(foto||pdf)anteprima(x,$('#docpreview'),pdf)
}
// Il file vero, non un disegno: la foto, o la prima pagina del PDF col lettore del browser. Passa dagli stessi permessi del file, e chiudendo non resta niente.
// shortcut: dove il browser non sa mostrare un PDF dentro la pagina (Android) resta il bottone «Apri»; se serve anche lì, ci vuole pdf.js
function anteprima(x,p,pdf){
 const manca=()=>{p.textContent='Anteprima non disponibile.'};
 leggiFile(x).then(blob=>{
  if(!modal.open||!p.isConnected)return;   // ogni richiesta appartiene al suo pannello, anche quando si aprono due file di fila
  const e=document.createElement(pdf?'iframe':'img'),url=URL.createObjectURL(pdf?new Blob([blob],{type:'application/pdf'}):blob);
  e.className='docphoto';e.onerror=()=>{URL.revokeObjectURL(url);manca()};
  if(pdf){e.title='Prima pagina di '+x.name;e.tabIndex=-1;e.src=url+'#page=1&toolbar=0&navpanes=0&scrollbar=0&view=FitH';p.replaceChildren(e);modal.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true})}
  else{e.alt='Anteprima di '+x.name;e.onload=()=>{URL.revokeObjectURL(url);if(modal.open&&p.isConnected)p.replaceChildren(e)};e.src=url}
 }).catch(manca)
}
// Nell'elenco: la miniatura delle foto e «Senza rete», solo per i file già tenuti su questo dispositivo. Niente si scarica apposta
async function vestiDocumenti(){
 const io=T.id;
 for(const e of document.querySelectorAll('.docfoto:not([data-visto])')){
  const f=fileDi(e.dataset.doc);if(!f)continue;e.dataset.visto='1';
  if((await K.copia(f)).stato!=='pronto'||T.id!==io||!e.isConnected)continue;
  e.parentElement.querySelector('.docrete').hidden=false;
  if(!/^image\//.test(f.tipo||''))continue;
  const foto=await leggiFile(f).then(b=>createImageBitmap(b,{resizeWidth:128,resizeQuality:'medium'})).catch(()=>null);if(!foto||!e.isConnected)continue;
  const tela=Object.assign(document.createElement('canvas'),{width:foto.width,height:foto.height});tela.getContext('2d').drawImage(foto,0,0);foto.close();e.replaceChildren(tela)
 }
}
function showDocForm(d){
 const cur=d&&records().find(y=>y.id===d.id);
 const cat=cur?.cat||'misc',chi=cur?.holder||'0';
 const {form,timbra}=modulo(d?'Modifica documento':'Nuovo documento',`<article class="coupon pagina"><div class="testata"><span id="docico"></span>${campo('Nome','name',d?.name,'text','class="nome" placeholder="Come si chiama?"',true)}</div>
  ${d?'':allega('Scegli un PDF o una foto','accept="application/pdf,image/*" required')}
  ${gruppo('Che cos’è?',Object.entries(families).map(([k,f])=>pastiglia('cat',k,ico(f[1],17)+f[0],k===cat,'--cl:'+f[2])).join(''))}
  ${gruppo('Di chi è?',[...new Set([...presenti(),...(chi==='group'?[]:[+chi])])].map(i=>chiChip('holder',i,chi)).join('')+pastiglia('holder','group',ico('Users',17)+'Tutto il gruppo',chi==='group'))}</article>`+info(d?'Chi lo vede non cambia.':'All’inizio lo vedi solo tu. Fino a 4 MB.','LockKeyhole'),async v=>{
 if(!v.name.trim())return err('Inserisci un nome.');
 const item={...d,name:v.name.trim(),cat:v.cat,holder:v.holder};
 if(!d){
 if(!v.file.size)return err('Scegli un PDF o una foto.');
 const viaggio=T,prima=new Set(T.docs.map(f=>f.id)),b=form.querySelector('.redbtn');
 form.dataset.invioDocumento='1';b.textContent='Invio in corso…';
 try{await K.documento(viaggio,item,v.file)}
 catch(e){
  if(viaggio!==T)return;
  if(!modal.open||!form.isConnected)return toast('Non salvato. Riprova.');
  if(modal.querySelector('.scarto'))continua();
  throw e
 }finally{delete form.dataset.invioDocumento;b.textContent='Aggiungi'}
 // Una risposta tardiva non deve chiudere un altro modulo o proporre la condivisione di un altro file.
 if(viaggio!==T)return;
 if(!modal.open||!form.isConnected){
  if(!modal.open&&nav==='docs')render();
  return toast('Salvato, lo vedi solo tu')
 }
 const nuovi=T.docs.filter(f=>!prima.has(f.id)),nato=nuovi.length===1?nuovi[0]:null;
 docKind='all';docFind='';docScope='all';
 timbra('Al sicuro');close();render();toast('Salvato, lo vedi solo tu');
 // Nasce sempre privato: se è di tutti, si chiede subito se mostrarlo
 if(v.holder==='group'&&nato?.priv&&presenti().length>1)confirmD('Condividere con il gruppo?','«'+nato.name+'» adesso lo vedi solo tu. Se lo condividi lo '+vedranno(),'share:'+nato.id,'Condividi');
 return
 }
 docKind='all';docFind='';docScope='all';upsert('docs',item,'Salvato')
 },d?'Salva':'Aggiungi');
 const fields=form.elements,icona=()=>{const f=families[fields.cat.value];$('#docico').innerHTML=ico(f[1],24);$('#docico').style='--c:'+f[2]+';--l:'+f[3]};
 form.addEventListener('input',icona);icona();
 if(d)return;
 let touched=false;
 form.addEventListener('change',e=>{if(e.target.name==='cat')touched=true});
 const suggest=()=>{if(!touched)fields.cat.value=guessDoc(fields.name.value+' '+(fields.file.files[0]?.name||''))};
 fields.name.oninput=suggest;
 fields.file.onchange=()=>{if(!fields.name.value&&fields.file.files.length)fields.name.value=fields.file.files[0].name.replace(/\.[^.]+$/,'').slice(0,100);suggest();icona()}
}

// Il file vero di un documento: nella copia offline è già dentro, altrimenti lo dà il server
const leggiFile=async f=>f.data?(await fetch(f.data)).blob():K.file(f);
function fileData(blob){return new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(blob)})}
// Una scheda va aperta subito, al tocco: dopo l'attesa il browser la bloccherebbe
const BLOCCATA='Il browser ha bloccato la nuova scheda. Consenti i popup e riprova.';
function attesa(testo){
 const scheda=window.open('','_blank');
 scheda?.document.write('<!doctype html><meta name="viewport" content="width=device-width"><title>Kippu</title><p style="font:18px system-ui;text-align:center;margin-top:35vh">'+testo+'</p>');
 return scheda
}
// ---- Esportare in PDF: una pagina sola con dentro stile, foto e caratteri, che il browser stampa o salva.
// Il biglietto è quello dell'app, ma sulla carta i pulsanti non servono
const daLeggere=h=>h.replace(/<button\b[^>]*>/g,t=>'<div '+(t.match(/\b(class|style)="[^"]*"/g)||[]).join(' ')+'>').replaceAll('</button>','</div>');
const fotoGiorno=d=>[...new Map(giornata(d).map(a=>aspetto(a).posto).filter(Boolean).map(p=>[p.k,p])).values()];
// La cartina del giro: i contorni dell'atlante dell'app, ritagliati attorno alle tappe
function cartaGiro(alto){
 const tappe=T.stops.map((s,i)=>({s,i,xy:stopXY(s)})).filter(t=>validXY(t.xy));if(tappe.length<2)return '';
 const Y=v=>Math.log(Math.tan(Math.PI/4+v*Math.PI/360))*180/Math.PI,xs=tappe.map(t=>t.xy[1]),ys=tappe.map(t=>Y(t.xy[0]));
 const largo=Math.max(Math.max(...xs)-Math.min(...xs),(Math.max(...ys)-Math.min(...ys))*800/alto,1)*1.35,k=800/largo,x0=(Math.max(...xs)+Math.min(...xs)-largo)/2,y0=(Math.max(...ys)+Math.min(...ys))/2+alto/2/k;
 const punto=([x,y])=>[Math.round((x-x0)*k),Math.round((y0-Y(Math.max(-85,Math.min(85,y))))*k)];
 const giappone=soloGiappone();let terra='';
 for(const {geometry:q} of (giappone?JP:EARTH).features)for(const poli of q.type==='Polygon'?[q.coordinates]:q.coordinates){
  const p=poli[0].map(punto).filter((v,i,l)=>!i||v+''!==l[i-1]+'');
  if(p.length>2&&p.some(v=>v[0]>-300&&v[0]<1100)&&p.some(v=>v[1]>-300&&v[1]<alto+300))terra+='M'+p.join('L')+'Z'
 }
 const posti=tappe.map(t=>({...t,p:punto([t.xy[1],t.xy[0]])}));
 return `<svg class="lb-mappa" viewBox="0 0 800 ${alto}" role="img" aria-label="Le tappe sulla cartina"><rect width="800" height="${alto}" fill="#cfe2ea"/><path d="${terra}" fill="#fbf6ea" stroke="#dccfb4" stroke-width="1"/><path d="M${posti.map(t=>t.p).join('L')}" fill="none" stroke="#c73624" stroke-width="3.5" stroke-dasharray="1 8" stroke-linecap="round"/>${posti.map(t=>`<g transform="translate(${t.p})"><circle r="14" fill="${stopInk(t.s)}" stroke="#fff" stroke-width="3"/><text y="5" text-anchor="middle" fill="#fff" font-size="14" font-weight="700">${t.i+1}</text></g>`).join('')}</svg>`
}
// ---- Dove controllare una prenotazione: il sito dove è stata fatta, poi il suo link
// shortcut: solo i siti e le compagnie più usati; gli altri si leggono dal link della prenotazione
const SITI=[[/\bbooking(\.com)?\b/i,'Booking.com','https://secure.booking.com/mytrips.html'],[/\btrip\.com\b/i,'Trip.com','https://www.trip.com/'],[/\bairbnb\b/i,'Airbnb','https://www.airbnb.it/trips'],[/\bexpedia\b/i,'Expedia','https://www.expedia.it/trips'],[/\bagoda\b/i,'Agoda','https://www.agoda.com/'],[/\bgetyourguide\b/i,'GetYourGuide','https://www.getyourguide.com/'],[/\bklook\b/i,'Klook','https://www.klook.com/']];
const COMPAGNIE={BR:['EVA Air','evaair.com'],CX:['Cathay Pacific','cathaypacific.com'],AZ:['ITA Airways','ita-airways.com'],JL:['Japan Airlines','jal.co.jp'],NH:['ANA','ana.co.jp'],LH:['Lufthansa','lufthansa.com'],EK:['Emirates','emirates.com'],QR:['Qatar Airways','qatarairways.com'],TK:['Turkish Airlines','turkishairlines.com'],AF:['Air France','airfrance.com'],KL:['KLM','klm.com'],BA:['British Airways','britishairways.com'],FR:['Ryanair','ryanair.com'],U2:['easyJet','easyjet.com']};
function sitiDi(b){
 const link=safeLink(b.url)?new URL(b.url):null,fatta=isBooked(b)&&SITI.find(([re])=>re.test(b.name+' '+(b.note||'').split('\n')[0])||re.test(link?.hostname||'')),siti=[];
 if(fatta)siti.push({nome:fatta[1],url:fatta[2],qui:true});
 if(b.type==='flight')for(const c of new Set((b.name+' '+b.number).match(/\b[A-Z][A-Z\d](?=\d{2,4}\b)/g)||[]))if(COMPAGNIE[c])siti.push({nome:COMPAGNIE[c][0],url:'https://www.'+COMPAGNIE[c][1]+'/'});
 if(link&&!(fatta&&fatta[0].test(link.hostname))){
  // Il link di una prenotazione fatta può contenere codici personali: sul foglio resta solo l'indirizzo
  const via=/\d{4,}|[\w-]{25,}/.test(link.pathname)?'/':link.pathname;
  siti.push({nome:/google\./.test(link.hostname)?'Google Maps':/booking\.com$/.test(link.hostname)?'Booking.com':'',url:isBooked(b)?link.origin+via:link.href})
 }
 return siti
}
const sitoCorto=u=>{const x=new URL(u),via=(x.hostname+x.pathname).replace(/^www\./,'').replace(/\/$/,'');return via.length<36?via:x.hostname.replace(/^www\./,'')};
const inJP=(citta,xy)=>{const z=fusoDi(citta);return z?z==='Asia/Tokyo':validXY(xy)&&xy[0]>24&&xy[0]<46&&xy[1]>129.7&&xy[1]<146};
const inGiappone=()=>T.stops.some(s=>inJP(s.city,stopXY(s)));   // anche se è solo una parte del viaggio
const soloGiappone=()=>T.stops.length>0&&T.stops.every(s=>inJP(s.city,stopXY(s)));
// ---- Il PDF: un documento da stampare, non lo schermo su carta. Riepilogo, prenotazioni, poi una scheda per giorno
function documento(foto=new Map(),codici=false){
 const giorno=d=>cap(fmt(d,{weekday:'short',day:'numeric',month:'short'})),dove=s=>stopInk(s)||'#202321';
 const casella='<i class="pd-casella"></i>',stato=b=>isBooked(b)?'<span class="pd-ok">Prenotato</span>':casella+'Da prenotare';
 const link=(u,t)=>`<a href="${esc(u)}">${esc(t)}</a>`,siti=b=>sitiDi(b).map(x=>x.nome?link(x.url,x.nome)+(x.nome.toLowerCase()===sitoCorto(x.url)||/Google|Booking|Trip/.test(x.nome)?'':' · '+esc(sitoCorto(x.url))):link(x.url,sitoCorto(x.url))).join('<br>');
 const doveFatta=b=>stato(b)+(codici&&b.code?'<small>Codice <b>'+esc(b.code)+'</b></small>':'')+(siti(b)?(sitiDi(b)[0]?.qui?' su <span class="pd-link">'+siti(b)+'</span>':'<small class="pd-link">'+siti(b)+'</small>'):'');
 const utili=[['Avvisi della Farnesina','https://www.viaggiaresicuri.it/'],['Registrare il viaggio','https://www.dovesiamonelmondo.it/'],...(inGiappone()?[['QR per la dogana (Visit Japan Web)','https://services.digital.go.jp/en/visit-japan-web/'],['Meteo e allerte in Giappone','https://www.jma.go.jp/bosai/map.html']]:[])];
 const tabella=(titolo,colonne,righe,cls)=>righe.length?`<h3>${titolo}</h3><table class="${cls}"><thead><tr>${colonne.map(c=>'<th>'+c+'</th>').join('')}</tr></thead><tbody>${righe.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table>`:'';
 const titoloDi=e=>e.tipo==='volo'?`Volo ${e.da} → ${e.a}`:e.tipo==='treno'&&e.mezzo?`${e.mezzo}${e.da?' · '+e.da:''} → ${e.titolo}`:e.strada?'In auto → '+e.titolo:e.quale?e.quale+' · '+e.titolo:e.titolo;
 const libri=sortedBooks(),viaggi=libri.filter(isTransport),hotel=libri.filter(b=>b.type==='hotel'),altri=libri.filter(b=>b.type==='other'),viste=new Set(),crediti=new Map();
 const primo=viaggi.find(b=>b.type==='flight')||viaggi[0],ultimo=viaggi.filter(b=>b.type==='flight').at(-1);
 const fatti=[['Giorni',days().length],['Tappe',T.stops.length],primo&&['Partenza',giorno(primo.date)+(primo.dep?', '+primo.dep:'')],ultimo&&ultimo!==primo&&['Rientro',giorno(ultimo.date)+(ultimo.dep?', '+ultimo.dep:'')]].filter(Boolean);
 // In breve: di ogni giorno solo i posti, senza orari
 const breve=days().map(d=>{
  const e=giornata(d).filter(a=>!a.insieme).map(aspetto),posti=e.filter(x=>x.tipo==='posto'),scelti=posti.length?posti:e.filter(x=>['volo','treno','auto'].includes(x.tipo));
  return ['<b>'+giorno(d)+'</b>',esc(dayPlace(d)),[...new Set(scelti.map(x=>posti.length?x.posto?.nome||x.titolo.split(/[,(]/)[0].trim():titoloDi(x)))].slice(0,3).map(esc).join(' · ')||'<span class="pd-muto">Da decidere</span>',hotelAt(d)?esc(hotelAt(d).name):d===T.end?'—':cityAt(d)?casella+'Da trovare':'In viaggio']
 });
 let prima=null;
 const schede=days().map((d,n)=>{
  const s=cityAt(d),h=hotelAt(d),tutte=giornata(d),righe=tutte.filter(a=>!a.insieme),fuori=tutte.filter(a=>a.insieme).flatMap(a=>a.insieme),nuova=s&&s!==prima;prima=s||prima;
  const scatti=fotoGiorno(d).filter(p=>foto.has(p.k)&&!viste.has(p.k)).slice(0,righe.length>4?2:1);
  for(const p of scatti){viste.add(p.k);const {url}=foto.get(p.k);if(url)crediti.set(url,p.nome)}
  const testo=righe.map(a=>{
   const e=aspetto(a),come=a.via&&!a.booking?arrivo(a).replace(/<svg.*?<\/svg>/g,''):'',limite=a.booking&&e.quale&&a.time?(e.quale==='Check-in'?'dalle ':'entro '):'';
   return `<tr><td class="pd-ora">${limite}<b>${esc(a.time||'')}</b>${a.until?'–'+esc(a.until):''}</td><td class="pd-icona">${ico(e.icona,14)}</td><td><b>${esc(titoloDi(e))}</b>${(a.booking||a.libro)&&!isBooked(a.libro||a)?' <span class="pd-manca">da prenotare</span>':''}${e.dettaglio?'<small>'+esc(e.dettaglio)+'</small>':''}${e.cose?.length?'<small>'+e.cose.map(c=>casella+esc(c)).join('&emsp;')+'</small>':''}${come?'<small class="pd-come">Come arrivare: '+come+'</small>':''}</td></tr>`
  }).join('');
  return `<section class="pd-giorno" style="--tinta:${s?dove(s):'#202321'}">${nuova?`<header class="pd-citta"><span class="pd-num">${T.stops.indexOf(s)+1}</span><div><h2>${esc(s.city)}</h2><p>${nights(s)} · ${range(s.start,s.end)}</p></div><span class="pd-foto">${stopPic(s)}</span></header>`:''}
  <div class="pd-testa"><h3>${long(d)}</h3><span>Giorno ${n+1}${dayPlace(d)!==s?.city?' · '+esc(dayPlace(d)):''}</span>${h?'<em>'+ico('Moon',12)+esc(h.name)+'</em>':''}</div>
  <div class="pd-corpo">${testo?'<table class="pd-righe">'+testo+'</table>':`<div class="pd-scrivi"><small>${T.daysOff.includes(d)?'Giornata libera':'Ancora niente in programma'}</small><i></i><i></i><i></i></div>`}
  ${scatti.length?'<aside>'+scatti.map(p=>`<figure><img src="${foto.get(p.k).dati}" alt=""><figcaption>${esc(p.nome)}</figcaption></figure>`).join('')+'</aside>':''}</div>
  ${fuori.length?'<p class="pd-fuori"><b>Da prenotare:</b> '+fuori.map(b=>esc(b.name)+(b.time?' ('+esc(b.time)+')':'')).join(', ')+'</p>':''}</section>`
 }).join('');
 return `<section class="pd-copertina"><div class="pd-quadro">${artwork(T)}<div class="lb-marchio" role="img" aria-label="Kippu">${K.marchio}</div></div>
 <h1>${esc(T.name)}</h1><p>${cap(fmt(T.start,{day:'numeric',month:'long'}))} – ${fmt(T.end,{day:'numeric',month:'long',year:'numeric'})}</p><p class="pd-tappe">${T.stops.map(s=>esc(s.city)).join(' · ')}${piuPiani()?' ('+esc(T.piani[T.piano])+')':''}</p><p class="pd-fatto">Stampato il ${fmt(oggiQui(),{day:'numeric',month:'long',year:'numeric'})}: le modifiche fatte dopo non ci sono.</p>
 <dl>${fatti.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>
 <section class="pd-pagina"><h2>Il viaggio in breve</h2>${cartaGiro(276)}${tabella('Giorno per giorno',['Data','Dove','Cosa si fa','Si dorme'],breve,'pd-breve')}</section>
 ${libri.length?`<section class="pd-pagina"><h2>Prenotazioni</h2>
 ${tabella('Voli e trasporti',['Mezzo','Da','A','Dove controllare'],viaggi.map(b=>[`<b>${esc(b.name)}</b><small>${types[b.type][1]}</small>`,`<b>${esc([b.from,b.a].filter(Boolean).join(' · '))}</b><small>${giorno(b.date)} ${esc(b.dep)}</small>`,`<b>${esc([b.to,b.b].filter(Boolean).join(' · '))}</b><small>${giorno(b.end)} ${esc(b.arr)}</small>`,doveFatta(b)]),'pd-quattro')}
 ${tabella('Hotel',['Hotel','Check-in','Check-out','Dove controllare'],hotel.map(b=>[`<b>${esc(b.name)}</b><small>${esc(b.b)} · ${stayLength(b)}</small>`,`<b>${giorno(b.date)}</b><small>${b.dep?'dalle '+esc(b.dep):''}</small>`,`<b>${giorno(b.end)}</b><small>${b.arr?'entro le '+esc(b.arr):''}</small>`,doveFatta(b)]),'pd-quattro')}
 ${tabella('Altre prenotazioni',['Cosa','Quando','Sito','Stato'],altri.map(b=>[`<b>${esc(b.name)}</b>`,giorno(b.date)+(b.dep?', '+esc(b.dep):''),siti(b)?'<span class="pd-link">'+siti(b)+'</span>':'—',stato(b)+(codici&&b.code?'<small>Codice <b>'+esc(b.code)+'</b></small>':'')]),'pd-tre')}</section>`:''}
 <div class="pd-giorni"><section class="pd-prima"><h3>Siti utili prima di partire</h3><ul class="pd-utili">${utili.map(([t,u])=>'<li><b>'+t+'</b>'+link(u,sitoCorto(u))+'</li>').join('')}</ul></section>${schede}</div>
 <footer class="pd-fine"><h3>Appunti</h3>${'<i></i>'.repeat(4)}<p>Gli orari sono locali. Fatto con Kippu il ${fmt(new Date().toISOString().slice(0,10),{day:'numeric',month:'long',year:'numeric'})}.${crediti.size?' Foto da Wikimedia Commons, con autore e licenza alla pagina di ognuna: '+[...crediti].map(([u,nome])=>'<a href="'+esc(u)+'">'+esc(nome)+'</a>').join(', ')+'.':''}</p></footer>`
}
// Le foto entrano nel file: chi lo apre non deve scaricare niente
async function fotoViaggio(){
 const foto=new Map(),fine=Date.now()+25000;
 for(const d of days())if(Date.now()<fine)await cercaFoto(fotoGiorno(d));
 await Promise.all([...new Map(days().flatMap(fotoGiorno).map(p=>[p.k,p])).keys()].map(async k=>{
  const u=guRicordo(k);if(!u)return;
  try{
   const x=await fetch(u,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!x.ok)return;
   const [,wiki,file]=new URL(u).pathname.match(/\/wikipedia\/(\w+)\/(?:thumb\/)?\w\/\w\w\/([^/]+)/)||[];
   foto.set(k,{dati:await fileData(await x.blob()),url:file?'https://'+(wiki==='commons'?'commons.wikimedia':wiki+'.wikipedia')+'.org/wiki/File:'+file:''})
  }catch{/* senza rete la giornata esce senza quella foto */}
 }));
 return foto
}
// Caratteri e immagini entrano nel foglio di stile: il file deve funzionare da solo
async function stileDentro(style,serve){
 const qui=new URL(K.risorse.css,location.href),trova=/url\(["']?(?!data:|#)([^"')]+)["']?\)/g,usati=[...new Set([...style.matchAll(trova)].map(m=>m[1]))];
 const dentro=new Map(await Promise.all(usati.map(async u=>[u,serve(u)?await fileData(await (await carica(new URL(u,qui))).blob()):'data:,'])));
 return style.replace(trova,(_,u)=>'url("'+dentro.get(u)+'")')
}
const carica=async path=>{const r=await fetch(path,{headers:{Accept:'text/css,*/*'}});if(!r.ok)throw Error('Connessione assente');return r};   // senza text/css, in locale Vite manda lo stile dentro un modulo
async function inJpeg(u){
 const i=new Image();i.src=u;await i.decode();
 const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/jpeg',.86)
}
const fusoDelGiorno=(d,ora='23:59')=>K.tempo.fusoAlle(T,d,ora,aiutiTempo(T));
function impegni(b){
 const viaggio=b?[b]:T.books,ore=(d,o,z)=>instant(d,o,z);
 return [...viaggio.map(b=>{
  const x={tabella:'bookings',id:b.id,titolo:(isBooked(b)?'':'Da prenotare · ')+(isTransport(b)?types[b.type][1]+' · ':'')+bookLabel(b),luogo:[b.type==='hotel'?b.area:b.from||b.a,b.type==='hotel'?b.b:b.from?b.a:''].filter(Boolean).join(', '),
   note:[isTransport(b)&&b.name,b.number,b.code&&'Codice: '+b.code,b.seat,b.note].filter(Boolean).join('\n'),link:safeLink(b.url)?b.url:''};
  if(b.type==='hotel')return {...x,dal:b.date,al:b.end};
  const inizio=ore(b.date,b.dep,b.senzaFuso?fusoDi(b.from,b.a)||fusoDelGiorno(b.date,b.dep):b.zone),fine=ore(b.end,b.arr,b.senzaFuso?fusoDi(b.to,b.b)||fusoDelGiorno(b.end,b.arr):b.toZone);
  return b.dep&&b.arr&&fine>inizio?{...x,inizio,fine}:{...x,dal:b.date,al:plus(b.end||b.date,1)}
 }),...(b?[]:T.activities.map(a=>{
  const x={tabella:'activities',id:a.id,titolo:a.name,luogo:a.place,note:[a.via&&'Come arrivare: '+a.via,a.reserve&&'Prenotato: '+a.reserve].filter(Boolean).join('\n')};
  if(!a.time)return {...x,dal:a.date,al:plus(a.date,1)};
  const z=fusoDelGiorno(a.date,a.time),inizio=ore(a.date,a.time,z),fine=a.until?ore(a.date,a.until,z):0;
  return {...x,inizio,fine:fine>inizio?fine:inizio+3600000}
 }))]
}
async function nelCalendario(b){
 const lista=impegni(b);if(!lista.length)return toast('Non c’è ancora niente da mettere nel calendario.');
 const a=document.createElement('a');a.href=URL.createObjectURL(await K.calendario(T,T.name,lista));
 a.download=(b?bookLabel(b):T.name).replace(/[^\p{L}\p{N}]+/gu,'-')+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 toast('Apri il file per aggiungerlo al calendario')
}
async function exportPlan(b,codici){
 const scheda=attesa('Preparo le pagine e le foto…'),titolo=b?'Kippu · '+miniTitle(b):T.name;
 if(!scheda)return toast(BLOCCATA);
 toast('Preparo le pagine e le foto…');
 try{
  const s=b&&T.stops.find(s=>clean(s.city)===clean(b.b));
  const corpo=b?`<section class="lb-biglietto"><header>${s?stopPic(s):artwork(T)}<div class="lb-marchio" role="img" aria-label="Kippu">${K.marchio}</div><p>${esc(T.name)}</p></header>${daLeggere(ticket(b,true))}
  ${b.type==='other'&&!b.dep?'':`<div class="lb-orari">${[[b.type==='other'?'Quando':b.type==='hotel'?'Check-in':'Partenza',b.a||(b.type==='hotel'?b.b:''),b.date,b.dep,b.zone],[b.type==='hotel'?'Check-out':'Arrivo',b.b,b.end,b.arr,b.toZone]].slice(0,b.type==='other'?1:2).map(([l,dove,d,t,z])=>`<div><small>${l}</small><strong>${esc(t||'—')}</strong><b>${long(d)}</b>${dove?'<span>'+esc(dove)+'</span>':''}${b.senzaFuso||!z?'':'<small>Ora di '+esc(nomeZona(z))+'</small>'}</div>`).join('')}</div>`}
  <p class="lb-nota">Promemoria di Kippu: non vale come biglietto né per l’imbarco.</p></section>`:(await K.atlante(),documento(await fotoViaggio(),codici));
  // Delle illustrazioni (pesanti) entrano solo quelle usate
  const grezzo=await (await carica(K.risorse.css)).text();
  const serve=u=>/places/.test(u)?false:/cities/.test(u)?corpo.includes('class="photo'):/fuji/.test(u)?corpo.includes('design-fuji'):!/theme\d/.test(u)||corpo.includes('design-'+grezzo.slice(0,grezzo.indexOf(u)).match(/design-(\w+)[^}]*$/)?.[1]);
  let stile=await stileDentro(grezzo,serve);
  // Nel PDF le webp entrano non compresse e pesano il triplo: diventano jpeg
  for(const u of new Set(stile.match(/data:image\/webp;base64,[\w+/=]+/g)))stile=stile.replaceAll(u,await inJpeg(u));
  const file=new Blob([`<!doctype html><html lang="it" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titolo)}</title><style>${stile}
@page{size:A4;margin:13mm 12mm}@page copertina{margin:0}${!b?`@page{margin:14mm 15mm 17mm;@bottom-left{content:${JSON.stringify(T.name).replaceAll('<','')};font:8pt DM,sans-serif;color:#656a74}@bottom-right{content:counter(page) " di " counter(pages);font:8pt DM,sans-serif;color:#656a74}}@page copertina{margin:15mm;@bottom-left{content:none}@bottom-right{content:none}}`:''}</style></head><body class="${b?'lb':'pd'}"><button class="lb-stampa" onclick="print()">${ico('Download',17)}Salva in PDF o stampa</button>${corpo}<script>onload=()=>document.fonts.ready.then(()=>setTimeout(print,300))<\/script></body></html>`],{type:'text/html;charset=utf-8'});
  scheda.location=URL.createObjectURL(file);
  toast('PDF pronto da salvare')
 }catch{scheda.close();toast('PDF non riuscito. Controlla la rete e riprova.')}
}
// Le prenotazioni trovate nella mail: si controllano e si salvano una alla volta
let lette=[],fileLetto=null;
function importBox(testo='',file){
 submitBox('La tua prenotazione',`<label>Incolla la mail di conferma<textarea name="mail" rows="6" placeholder="Il tuo volo per Tokyo è confermato…">${esc(testo)}</textarea></label>
 ${allega('Oppure scegli un PDF o una foto','accept="application/pdf,image/*"')}${info('Con «Leggi» la mail o il file va a Gemini (Google). Prima di salvare controlli tu. Il file allegato lo vede tutto il gruppo.','ScanText')}`,async v=>{
 if(!v.mail.trim()&&!v.file.size)return err('Incolla il testo della mail o scegli un file.');
 const form=$('#edit'),b=form.querySelector('.redbtn');b.textContent='Sto leggendo…';
 let risultati;
 try{risultati=await K.leggi(T,v.file.size?v.file:v.mail)}finally{b.textContent='Leggi'}
 if(!modal.open||!form.isConnected)return;
 if(!risultati.length)return err('Non ho trovato la prenotazione. Prova con la mail completa o una foto più chiara.');
 lette=risultati;
 fileLetto=v.file.size?v.file:null;
 if(lette.length===1)return bookingForm({...lette[0],letta:0});
 sceltaLette()
 },'Leggi');
 if(file){const d=new DataTransfer(),f=$('#edit').elements.file;d.items.add(file);f.files=d.files;f.dispatchEvent(new Event('change',{bubbles:true}))}
 $('#edit').classList.add('prenota')
}
// ---- Posti da un video: Gemini trova i nomi nelle immagini, nella voce o dal link di YouTube, qui si cercano sulla mappa e la persona sceglie quali tenere
let postiVideo=[];
function videoBox(){
 submitBox('Posti da un video','<label>Link di YouTube<input name="link" type="text" inputmode="url" autocomplete="off" maxlength="2000" placeholder="Incolla qui il link"></label><p>Da TikTok o Instagram il link non basta: fai uno screenshot della descrizione aperta, o salva il video, e sceglilo qui.</p>'+allega('Scegli screenshot o video','accept="video/*,image/*" multiple','Video')+
 '<label>Descrizione del post (facoltativa)<textarea name="testo" rows="4" maxlength="5000" placeholder="Incollala qui: spesso i nomi dei posti sono scritti lì"></textarea></label>'+
 info('Toccando «Trova i posti» vanno a Gemini (Google) il link, la descrizione, fino a 30 immagini e la voce dei primi 90 secondi: il video resta sul dispositivo. Di YouTube guarda i primi 5 minuti.','Video'),async(v,fd)=>{
 const files=fd.getAll('file').filter(f=>f.size);
 if(!files.length&&!v.testo.trim()&&!v.link.trim())return err('Incolla un link, scegli un video o scrivi la descrizione.');
 const form=$('#edit'),b=form.querySelector('.redbtn'),viaggio=T.id;err('');
 try{
 b.textContent='Sto guardando…';
 const {posti:letti,muto}=await K.video(T,files,v.testo.trim(),v.link.trim());
 if(form.isConnected)b.textContent='Li cerco sulla mappa…';
 const trovati=await suMappa(letti);
 if(!form.isConnected||T.id!==viaggio)return;
 postiVideo=trovati;sceltaPosti(muto)
 }finally{b.textContent='Trova i posti'}
 },'Trova i posti');
 $('#edit').classList.add('prenota')
}
// La posizione di ogni posto: vale solo se è vicina alla sua città, perché lo stesso nome può stare dall'altra parte del mondo.
// Se si trova solo la zona, si usa quella e lo si dice (vago)
async function suMappa(letti,cerca=findOnline){
 const centri=new Map(),prova=async q=>{try{return await cerca(q)}catch{return []}};
 const centro=async q=>{if(!q)return null;if(!centri.has(q))centri.set(q,T.stops.find(s=>clean(s.city)===clean(q))?.xy||geo(q)||(await prova(q))[0]?.xy||null);return centri.get(q)};
 const out=[];
 for(const p of letti){
 const citta=await centro(p.citta),vicino=l=>citta?l.find(r=>distance(r.xy,citta)<60):l[0];
 const preciso=vicino(await prova([p.nome,p.citta].filter(Boolean).join(', ')));
 const zona=preciso?null:p.zona&&citta?vicino(await prova(p.zona+', '+p.citta)):null;
 out.push({name:p.nome,place:[p.zona,p.citta].filter(Boolean).join(', ')||preciso?.desc||'',xy:preciso?.xy||zona?.xy||citta,vago:!preciso})
 }
 return out
}
function sceltaPosti(muto){
 const gia=p=>T.ideas.some(i=>clean(i.name)===clean(p.name)),n=postiVideo.length;
 submitBox(n===1?'Ho trovato 1 posto':'Ho trovato '+n+' posti','<p>Togli la spunta a quelli sbagliati: gli altri vanno nelle Idee.'+(muto?' Ho guardato solo le immagini: in questo video non ho trovato una voce da ascoltare.':'')+'</p><div class="card">'+postiVideo.map((p,i)=>`<label class="row trovato"><input name="posto" type="checkbox" value="${i}" ${p.xy&&!gia(p)?'checked':''} ${p.xy?'':'disabled'}><span class="rowtext"><b>${esc(p.name)}</b><small>${esc([p.place,gia(p)?'già nelle idee':!p.xy?'non lo trovo sulla mappa':p.vago?'posizione indicativa':''].filter(Boolean).join(' · '))}</small></span></label>`).join('')+'</div>',(v,fd)=>{
 const scelti=fd.getAll('posto').map(i=>postiVideo[+i]);
 if(!scelti.length)return err('Scegli almeno un posto.');
 T.ideas.unshift(...scelti.map(p=>({id:uid(),name:p.name,xy:p.xy,place:[p.place,p.vago?'posizione indicativa':''].filter(Boolean).join(' · ')})));
 apriMappa('idee');
 save(scelti.length===1?'1 posto salvato nelle idee':scelti.length+' posti salvati nelle idee',false,false)
 },'Salva nelle idee')
}
function sceltaLette(){
 const gia=b=>[...T.books,...(T.nascoste?.books||[])].some(x=>x.type===b.type&&x.date===b.date&&(b.code&&clean(x.code)===clean(b.code)||clean(bookLabel(x))===clean(bookLabel(b))));
 show('Biglietti trovati',lette.map((b,i)=>`<div class="letta">${row('letta:'+i,dot(types[b.type][0],types[b.type][2]),bookLabel(b),types[b.type][1]+' · '+short(b.date)+(gia(b)?' · possibile duplicato':''))}${ib('scartaletta:'+i,'X','Scarta '+bookLabel(b),'icon',18)}</div>`).join('')+info('Apri un biglietto alla volta per controllarlo e salvarlo.'+(fileLetto?' Il file verrà allegato al primo biglietto che salvi.':'')))
}
async function letta(i,b){
 lette.splice(i,1);
 if(fileLetto){const f=fileLetto;fileLetto=null;try{await K.allega(T,b,f);if(nav==='book'&&!modal.open)render()}catch(x){toast('Biglietto non allegato: '+x.message)}}
 if(lette.length&&!modal.open)sceltaLette()
}
