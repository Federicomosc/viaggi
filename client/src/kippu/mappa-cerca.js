/* La mappa, 6 · Cercare: Esplora (dodici categorie, il tempo che hai, lungo la strada), la ricerca per nome e le idee.
   I posti vengono da OpenStreetMap, passando dal nostro server; quelli da vedere anche da Wikipedia, i ristoranti in Giappone da Hot Pepper.
   Un filtro compare solo se per quei posti il dato c'è davvero */
// nome, icona, quanto ci si sta (minuti), raggio di partenza (metri)
const MP_CATEGORIE={vedere:['Da vedere','Landmark',45,1500],mangiare:['Mangiare','Utensils',60,800],caffe:['Caffè','Coffee',25,800],cultura:['Cultura','Building2',90,2500],natura:['Natura','Trees',50,2500],shopping:['Shopping','ShoppingBag',45,1500],trasporti:['Trasporti','TrainFront',5,900],servizi:['Servizi','Info',10,1000],alimentari:['Alimentari','ShoppingBasket',15,800],esperienze:['Esperienze','Ticket',90,4000],foto:['Fotografia','Camera',20,4000],notte:['Vita notturna','Moon',90,1200]};
const MP_TEMPI={15:'15 min',30:'30 min',60:'1 ora',120:'2 ore',240:'Tutto il pomeriggio'};
const MP_LUNGO={cena:['Un ristorante andando in hotel','Utensils','mangiare'],caffe:['Un caffè tra due attività','Coffee','caffe'],spesa:['La spesa prima di rientrare','ShoppingBasket','alimentari'],vista:['Un bel panorama con poca deviazione','Camera','foto']};
let mpGiroRicerca=0;
const mpDispPosti=new Map();   // le ricerche già fatte in questa sessione

// Il centro: dove sei tu se è oggi, se no quello che stai guardando, se no l'hotel o la città del giorno
function mpCentro(){
 if(mp.centro&&validXY(mp.centro.xy))return mp.centro.xy;
 if(mpFresca()&&mp.giorno===during())return mpIo.xy;
 if(mp.vista==='esplora'&&mpMappa&&!mpCarta.piccola&&mpMappa.getZoom()>11.5)return mpQui();
 return mpCasa()?.l.xy||stopXY(cityAt(mp.giorno))||stopXY(T.stops[0])||(mpMappa?mpQui():null)
}
// Il centro della parte di mappa che si vede, non di quella coperta dal pannello
const mpQui=()=>{const c=mpMappa.getContainer(),s=mpSpazio(),p=mpMappa.unproject([(s.left+c.clientWidth-s.right)/2,(s.top+c.clientHeight-s.bottom)/2]).wrap();return [p.lat,p.lng]};
const mpNomeCentro=()=>mp.centro?.nome||(mpFresca()&&mp.giorno===during()?'dove sei':mpMappa&&mpMappa.getZoom()>11.5&&mp.cerca?'questa zona':mpCasa()?.b.name||cityAt(mp.giorno)?.city||'questa zona');

// Un nome scritto solo in giapponese (o cinese, arabo…) non si legge: davanti va che cos'è, e il nome vero resta sotto, da mostrare a chi è lì
// Si legge se almeno metà delle lettere sono latine: "押小路CINON" sì, "アートスペース NEO" no
const mpSiLegge=t=>(t.match(/\p{Script=Latin}/gu)||[]).length*2>=(t.match(/\p{L}/gu)||[]).length;
const mpPrezzoYen=t=>/円/.test(t||'')?t.replace(/円/g,'').replace(/^\s*[〜～]/,'fino a ').replace(/[〜～]/g,'–').replace(/\d/,'¥ $&').trim():t||'';
const mpLeggibile=p=>mpSiLegge(p.nome)?p:{...p,nomeLocale:p.nome,nome:p.tipo||MP_CATEGORIE[p.cat][0],sotto:[p.nome,p.prezzo].filter(Boolean).join(' · ')};
async function mpPrendiPosti(cat,xy,raggio){
 const k=[cat,...xy.map(n=>n.toFixed(3)),raggio].join('|');if(mpDispPosti.has(k))return mpDispPosti.get(k);
 const [,icona]=MP_CATEGORIE[cat],vivo=mpVivo(xy),p='lat='+xy[0].toFixed(vivo?4:5)+'&lng='+xy[1].toFixed(vivo?4:5);
 const fonti=[mpChiedi('posti?categoria='+cat+'&'+p+'&raggio='+Math.min(5000,Math.round(raggio)),vivo).then(r=>({l:r.posti.map(x=>mpLeggibile({...x,id:'t'+x.id,cat,icona,dove:x.indirizzo||'',sotto:x.tipo})),campi:r.campi,ok:true}))];
 if(cat==='vedere'||cat==='cultura')fonti.push(mpWiki(xy,raggio,cat,icona));
 if((cat==='mangiare'||cat==='caffe')&&inGiappone())fonti.push(K.ristoranti(xy,raggio>1500?4:raggio>700?3:2,cat==='caffe').then(r=>({l:r.shop.filter(s=>s.lat&&s.name).map(s=>mpLeggibile({id:'th'+slugV(s.name+s.lat),nome:s.name,xy:[+s.lat,+s.lng],cat,icona,tipo:'Ristorante',sotto:mpPrezzoYen(s.budget),prezzo:mpPrezzoYen(s.budget),sito:s.url,dove:s.address||''})),campi:{prezzo:true},ok:true})));
 const esiti=await Promise.all(fonti.map(f=>f.catch(()=>({l:[],campi:{},ok:false}))));
 if(!esiti.some(e=>e.ok)){await mpLeggiPacchi();const copia=mpPostiCopia(cat,xy);if(copia)return copia;throw Error('Nessuna fonte')}
 const r={l:esiti.flatMap(e=>e.l),campi:Object.assign({},...esiti.map(e=>e.campi)),meta:!esiti[0].ok};
 // Senza la fonte principale non si tiene: tra poco potrebbe rispondere
 if(esiti.every(e=>e.ok))mpDispPosti.set(k,r);
 return r
}
// Le voci di Wikipedia intorno: hanno la foto e due righe, ma ci sono anche cose che non si visitano
async function mpWiki(xy,raggio,cat,icona){
 const q=await guChiedi('https://it.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&'+new URLSearchParams({action:'query',generator:'geosearch',ggscoord:xy.map(n=>n.toFixed(3)).join('|'),ggsradius:Math.min(10000,Math.round(raggio)),ggslimit:30,prop:'coordinates|pageimages|info|description',inprop:'url',piprop:'thumbnail',pithumbsize:330,colimit:30,pilimit:30}));
 const no=/stazione|quartiere|circoscrizione|comune|citt[àa]|azienda|società|università|scuola|linea|attentato|battaglia|terremoto|prefettura|provincia|strada|autostrada/i,cultura=/museo|galleria|teatro|tempio|chiesa|santuario|basilica|cattedrale|biblioteca|palazzo/i;
 return {ok:true,campi:{},l:(q.query?.pages||[]).filter(p=>p.coordinates?.[0]&&!no.test(p.title+' '+(p.description||''))&&(cat==='vedere'||cultura.test(p.title+' '+(p.description||'')))).map(p=>({id:'tw'+p.pageid,nome:p.title.replace(/ \([^)]*\)$/,''),xy:[p.coordinates[0].lat,p.coordinates[0].lon],cat,icona,tipo:p.description?cap(p.description):'',sotto:p.description?cap(p.description):'',thumb:p.thumbnail?.source,wiki:p.fullurl,dove:''}))}
}
// Lo stesso posto da due fonti, o già nel viaggio: resta uno, con dentro tutto
const mpSimile=(nome,xy)=>{const n=clean(nome);return [...mpLuoghi().values()].find(l=>l.xy&&!l.capo&&distance(l.xy,xy)<.15&&(clean(l.nome)===n||n.length>3&&clean(l.nome).length>3&&(clean(l.nome).includes(n)||n.includes(clean(l.nome)))))};
function mpUnisci(l){
 const out=[],gia=new Map();
 for(const p of l){
  const n=clean(p.nomeLocale||p.nome),x=(gia.get(n)||[]).find(q=>distance(q.xy,p.xy)<.25);
  if(x){for(const [k,v] of Object.entries(p))x[k]??=v;if(p.thumb&&!x.thumb)x.thumb=p.thumb;continue}
  const c={...p};out.push(c);gia.set(n,[...(gia.get(n)||[]),c])
 }
 return out
}
const mpTrovati=()=>mpUnaVolta('trovati'+mpGiroRicerca+(mp.trovato?.id||''),()=>[...(mp.cerca?.grezzi||[]),...(mp.trovato?[mp.trovato]:[])].map(p=>{
 const gia=mpSimile(p.nomeLocale||p.nome,p.xy);
 return {tipo:'trovato',attivita:[],libri:[],idee:[],vago:false,visitato:false,...p,...(gia?{...gia,icona:p.icona,cat:p.cat,orari:p.orari,sedia:p.sedia,sito:p.sito,telefono:p.telefono,cucina:p.cucina,prezzo:p.prezzo,thumb:gia.thumb||p.thumb,wiki:gia.wiki||p.wiki,giaMio:true}:{}),trovato:true}
}));

// Quanto ci vuole ad arrivarci e se si fa in tempo a raggiungere la cosa dopo
function mpTempoPer(l){
 const c=mp.cerca,da=c.lungo?.da.xy||c.xy,poi=c.lungo?.a.xy||c.poi?.xy,resta=MP_CATEGORIE[l.cat]?.[2]||30;
 const va=mpMinuti(da,l.xy),torna=poi&&!lontano(l.xy,poi)?mpMinuti(l.xy,poi):0,diretto=poi&&!lontano(da,poi)?mpMinuti(da,poi):0;
 return {va,resta,torna,tutto:va+resta+torna,deviazione:Math.max(0,va+torna-diretto)}
}
// Gli orari di OpenStreetMap, letti nell'ora del posto e nel giorno che stai guardando
function mpAdessoAperto(l){
 if(!l.orari)return null;
 const oggi=during(),g=mp.giorno,ora=g===oggi||!oggi?K.tempo.oraIn(Date.now(),doveSei().zona):'12:00';
 return K.giro.aperto(l.orari,g,ora)
}
const mpOrari=l=>{const a=mpAdessoAperto(l);return `<p class="mp-orari">${ico('Clock3',16)}<span>${a?.ora===true?'<b class="si">Aperto</b>'+(a.chiude?' fino alle '+esc(a.chiude):''):a?.ora===false?'<b class="no">Chiuso</b>'+(a.apre?' · apre alle '+esc(a.apre):''):''}<small>${esc(l.orari.replaceAll(';',' ·').replace(/\bMo\b/g,'lun').replace(/\bTu\b/g,'mar').replace(/\bWe\b/g,'mer').replace(/\bTh\b/g,'gio').replace(/\bFr\b/g,'ven').replace(/\bSa\b/g,'sab').replace(/\bSu\b/g,'dom').replace(/\bPH\b/g,'festivi').replace(/\boff\b/g,'chiuso'))}</small></span></p>`};
const mpTrovatiVisti=()=>{
 const c=mp.cerca;if(!c?.grezzi)return [];
 return mpUnaVolta(['visti',mpGiroRicerca,JSON.stringify(c.filtri),c.tempo,mpStradeVersione,mp.giorno,mpTrovati().length].join(),()=>{
  const f=c.filtri;let l=mpTrovati().filter(x=>x.cat).map(x=>Object.assign(x,{t:mpTempoPer(x),km:distance(c.lungo?.da.xy||c.xy,x.xy)}));
  if(c.tempo&&c.tempo<240)l=l.filter(x=>x.t.tutto<=c.tempo);
  if(c.lungo)l=l.filter(x=>x.t.deviazione<=(c.lungo.max||15));
  if(f.entro)l=l.filter(x=>x.t.va<=f.entro);
  if(f.km)l=l.filter(x=>x.km<=f.km);
  if(f.piedi)l=l.filter(x=>mpMezzo(c.lungo?.da.xy||c.xy,x.xy)==='A piedi');
  if(f.durata)l=l.filter(x=>x.t.resta<=f.durata);
  if(f.aperto)l=l.filter(x=>mpAdessoAperto(x)?.ora===true);
  if(f.sedia)l=l.filter(x=>x.sedia==='yes'||x.sedia==='limited');
  if(f.gratis)l=l.filter(x=>x.gratis);
  if(f.prezzo)l=l.filter(x=>x.prezzo&&mpYen(x.prezzo)<=f.prezzo);
  if(f.nuovi)l=l.filter(x=>!x.visitato&&!x.idee.length);
  if(f.salvati)l=l.filter(x=>x.idee.length||x.attivita.length);
  if(f.ci)l=l.filter(mpCiSta);
  // Prima quelli conosciuti (hanno una voce, una foto, o li avevi già segnati), poi i vicini
  const vale=x=>(c.lungo?x.t.deviazione:x.t.va)-(x.giaMio?8:0)-(x.wiki||x.thumb?5:0)-(x.orari||x.sito?1.5:0)+(x.nomeLocale?6:0);
  return l.sort((a,b)=>vale(a)-vale(b)).slice(0,60)
 })
};
const mpYen=t=>{const n=(t.match(/\d[\d,]*/g)||[]).map(x=>+x.replaceAll(',',''));return n.length?Math.min(...n):Infinity};
// Di oggi si propone solo quello che resta: niente alle 13 se sono le 15
const mpGiornoDati=d=>{const g=mpGiornata(d);return {d,voci:g.voci,da:Math.max(mpGiornoDalle(d,'09:00'),d===during()?Date.now():0),a:mpGiornoDalle(d,'21:00'),casa:g.rientro?.vago?null:g.rientro?.xy||null}};
const mpCiSta=l=>!!K.giro.quandoVisitare({xy:l.xy,durata:MP_CATEGORIE[l.cat]?.[2]||45},[mpGiornoDati(mp.giorno)],mpMinuti)[0]?.sta;

async function mpEsplora(cat,altro={}){
 const xy=altro.xy||(altro.qui&&mpMappa?mpQui():null)||mpCentro();if(!validXY(xy))return toast('Avvicinati a una città, o aggiungi una tappa.');
 if(altro.qui)mp.centro=null;else if(altro.nome)mp.centro={xy,nome:altro.nome};
 const io=++mpGiroRicerca,cats=altro.cats||[cat],prima=mp.cerca,poi=mpProssimaCosa(),visibile=altro.qui&&mpMappa?mpRaggioVisibile(xy):0;
 const raggio=altro.raggio||visibile||Math.max(...cats.map(c=>MP_CATEGORIE[c][3]))*(altro.tempo?Math.min(1,altro.tempo/60):1);
 const c=mp.cerca={n:io,cat,cats,xy,raggio,attesa:true,grezzi:null,campi:{},filtri:prima?.cat===cat?{...prima.filtri}:{},tempo:altro.tempo||0,poi:altro.tempo?poi:null,lungo:altro.lungo||null};
 const via=()=>mp.cerca!==c||io!==mpGiroRicerca;   // hai cambiato vista o ricerca: la risposta non serve più
 mpPulisci();Object.assign(mp,{scelto:null,trovato:null});if(mp.vista!=='esplora')mpVista('esplora',{inquadra:false});
 $('.mp-corpo').scrollTop=0;mpZonaCambiata(false);mpAggiorna();mpMostraCategoria();if(!mpLargo()&&mp.altezza===0)mpAltezza(1,{insegui:false});
 try{
  // Chi scorre le categorie in fretta non fa una domanda per ognuna
  await new Promise(r=>setTimeout(r,prima?.attesa?300:0));if(via())return;
  const centri=altro.lungo?.centri||[xy],esiti=[];
  for(const p of centri)for(const r of await Promise.all(cats.map(k=>mpPrendiPosti(k,p,altro.lungo?.raggio||raggio).catch(()=>null)))){if(via())return;if(r)esiti.push(r)}
  if(!esiti.length)throw Error();
  Object.assign(c,{grezzi:mpUnisci(esiti.flatMap(e=>e.l)),campi:Object.assign({},...esiti.map(e=>e.campi)),meta:esiti.some(e=>e.meta),copia:esiti.some(e=>e.copia)})
 }catch{if(via())return;c.errore=navigator.onLine===false?'Senza rete non posso cercare posti nuovi. Quelli del viaggio e le idee ci sono sempre.':'Il servizio dei luoghi non risponde. Riprova tra poco.'}
 c.attesa=false;mpGiroRicerca++;c.n=mpGiroRicerca;mpAggiorna();mpMostraCategoria();
 const l=mpTrovatiVisti();if(l.length&&!altro.qui&&nav==='map')mpInquadra([xy,...l.slice(0,14).map(x=>x.xy)],{ms:500,max:16.5})
}
// La categoria scelta non resta fuori dalla riga
const mpMostraCategoria=()=>{const e=$('.mp-corpo .mp-fila [data-do^="mpesplora:"].ink'),f=e?.parentElement;if(f&&(e.offsetLeft+e.offsetWidth>f.offsetLeft+f.scrollLeft+f.clientWidth||e.offsetLeft<f.offsetLeft+f.scrollLeft))f.scrollLeft=e.offsetLeft-f.offsetLeft-16};
const mpRaggioVisibile=xy=>{const b=mpMappa.getBounds(),s=mpSpazio(),h=mpMappa.getContainer().clientHeight;return Math.max(400,Math.min(5000,distance(xy,[b.getNorth(),xy[1]])*1000*(1-(s.bottom/h)*.4)))};
// La cosa a cui devi arrivare dopo: serve a dire se ce la fai
function mpProssimaCosa(){
 const d=mp.giorno,{voci,rientro}=mpGiornata(d),{stati}=mpStati(d),v=voci.find(v=>v.xy&&!v.vago&&v.inizio&&['prossima','futura','conflitto'].includes(stati.get(v.id))&&v.inizio>(d===during()?Date.now():0));
 return v&&d===during()?{nome:v.nome,xy:v.xy,ora:v.r.time}:rientro?.xy&&!rientro.vago?{nome:rientro.nome,xy:rientro.xy}:null
}
// Lungo la strada: si cerca in due o tre punti del tragitto e si tiene chi allunga di poco
function mpLungoStrada(k){
 const [nome,,cat]=MP_LUNGO[k],d=mp.giorno,g=mpGiornata(d),{stati}=mpStati(d),posti=g.voci.filter(v=>v.xy&&!v.vago&&!v.annullata&&!v.mezzo),oggi=d===during();
 const qui=oggi&&mpFresca()?{nome:'dove sei',xy:mpIo.xy}:null,casa=g.rientro?.xy&&!g.rientro.vago?{nome:g.rientro.nome,xy:g.rientro.xy}:null,resta=posti.filter(v=>!oggi||stati.get(v.id)!=='fatta'),p=v=>({nome:v.nome,xy:v.xy});
 let da,a;
 if(k==='cena'||k==='spesa'){da=qui||posti.length&&p(posti.at(-1));a=casa}
 else if(k==='caffe'){const l=resta.length>1?resta:posti;const b=mpLiberi(d).filter(b=>b.prima&&b.dopo).sort((x,y)=>y.netto-x.netto)[0];if(b){const x=posti.find(v=>v.id===b.dopo),y=posti.find(v=>v.id===b.prima);if(x&&y){da=p(x);a=p(y)}}if(!a&&l.length>1){da=p(l[0]);a=p(l[1])}}
 else{da=qui||posti[0]&&p(resta[0]||posti[0]);a=resta.map(p).find(x=>da&&distance(x.xy,da.xy)>.2)||casa}
 if(!da||!a||distance(da.xy,a.xy)<.05)return toast(k==='caffe'?'Servono due attività con una posizione in questo giorno.':casa||k==='vista'?'Serve almeno un’attività con una posizione in questo giorno.':'Per questo giorno non c’è un hotel sulla mappa.');
 const strada=mpStradaPronta(da.xy,a.xy,mpMezzo(da.xy,a.xy))?.linea||[da.xy,a.xy],km=distance(da.xy,a.xy),n=km<1.2?1:km<4?2:3,centri=Array.from({length:n},(_,i)=>K.giro.riproduci(strada.map(xy=>({xy})),(i+.5)/n).xy);
 return mpEsplora(cat,{xy:da.xy,lungo:{da,a,nome,centri,raggio:Math.round(Math.min(4000,Math.max(500,km/n*650))),max:k==='vista'?10:15}})
}

const mpGiornoBreve=()=>mp.giorno===during()?'oggi':short(mp.giorno);
MP_PEZZI.esplora=()=>{
 const c=mp.cerca,cats=attive=>mpFila(...Object.entries(MP_CATEGORIE).map(([k,[n,i]])=>click('mpesplora:'+k,ico(i,17)+'<span>'+n+'</span>','mp-tasto '+(attive===k?'ink':''),'aria-pressed="'+(attive===k)+'"')));
 if(!c)return {testa:mpTitolo('Esplora',esc('Intorno a '+mpNomeCentro())),corpo:`<div class="mp-griglia">${Object.entries(MP_CATEGORIE).map(([k,[n,i]])=>click('mpesplora:'+k,ico(i,21)+'<span>'+n+'</span>','mp-cat')).join('')}</div>`+
  mpSezione('Quanto tempo hai?',mpFila(...Object.entries(MP_TEMPI).map(([k,n])=>mpTasto('mptempo:'+k,'Clock3',n))))+
  mpSezione('Lungo la strada · '+mpGiornoBreve(),Object.entries(MP_LUNGO).map(([k,[n,i]])=>mpRiga('mplungo:'+k,mpNumero(ico(i,15),'icona'),n,'',ico('ChevronRight',16))).join(''))+
  '<small class="mp-piccolo">Luoghi da Wikipedia e '+MP_OSM+'. Parte solo la zona che guardi, non chi sei.</small>'};
 const l=mpTrovatiVisti(),f=c.filtri,camp=c.campi,tutti=mpTrovati().filter(x=>x.cat);
 const nome=c.lungo?c.lungo.nome:c.tempo?'Hai '+(MP_TEMPI[c.tempo]||'').toLowerCase().replace('tutto il pomeriggio','il pomeriggio'):MP_CATEGORIE[c.cat][0];
 const sotto=c.attesa?'Cerco…':c.errore?'Nessun risultato':mpPlurale(l.length,'posto','posti')+(c.lungo?' · da '+esc(c.lungo.da.nome)+' a '+esc(c.lungo.a.nome):c.tempo&&c.poi?' · in tempo per '+esc(c.poi.nome):' · intorno a '+esc(mpNomeCentro()));
 const fl=(k,v,n)=>click('mpfiltro:'+k+':'+v,esc(n),'filter '+(String(f[k])===String(v)?'on':''),'aria-pressed="'+(String(f[k])===String(v))+'"');
 const filtri=c.grezzi?.length?`<div class="mp-fila mp-filtri">${[5,10,15,30].map(m=>fl('entro',m,'Entro '+m+' min')).join('')}${fl('piedi',1,'A piedi')}${fl('km',1,'Entro 1 km')}${camp.orari&&tutti.some(x=>x.orari)?fl('aperto',1,mp.giorno===during()||!during()?'Aperto ora':'Aperto a mezzogiorno'):''}${tutti.some(x=>x.gratis)?fl('gratis',1,'Gratis'):''}${tutti.some(x=>x.prezzo)?fl('prezzo',2000,'Fino a 2000 ¥')+fl('prezzo',4000,'Fino a 4000 ¥'):''}${camp.sedia&&tutti.some(x=>x.sedia)?fl('sedia',1,'Accessibile'):''}${c.cats.length>1?fl('durata',30,'Visita breve'):''}${fl('ci',1,'Ci sta '+(mp.giorno===during()?'oggi':'il '+short(mp.giorno)))}${fl('nuovi',1,'Mai visti')}${tutti.some(x=>x.giaMio)?fl('salvati',1,'Già salvati'):''}</div>`:'';
 const corpo=c.attesa?'<div class="mp-attesa" aria-hidden="true">'+'<i></i>'.repeat(5)+'</div>':c.errore?`<p class="mp-vuoto">${esc(c.errore)}</p>${mpFila(mpTasto('mpricerca','RefreshCw','Riprova','ink'),mpTasto('mpvista:idee','Bookmark','Le tue idee'))}`:
  l.length?'<div class="mp-elenco">'+l.map(x=>{const a=x.orari?mpAdessoAperto(x):null;return mpRiga('mpscegli:'+x.id,`<span class="mp-foto">${x.thumb?mpFotoDi(x):mpNumero(ico(x.icona,17),'grande')}</span>`,x.nome,[c.lungo?(x.t.deviazione<2?'Di strada':'+'+inOre(x.t.deviazione)+' di deviazione'):inOre(x.t.va)+(x.km<1.3?' a piedi':''),c.tempo?'visita di circa '+inOre(x.t.resta):esc(x.sotto||x.tipo||''),a?.ora===true?'<em class="si">Aperto</em>':a?.ora===false?'<em class="no">Chiuso</em>':'',x.giaMio?'<em>'+(x.visitato?'Già visto':x.attivita.length?'Nel programma':'Nelle idee')+'</em>':''].filter(Boolean).join(' · '))}).join('')+'</div>':
  `<p class="mp-vuoto">${tutti.length?'Con questi filtri non resta niente.':'Qui non ho trovato niente.'} Prova ad allargare la zona.</p>${mpFila(mpTasto('mppiulargo','Maximize2','Cerca più lontano','ink'),tutti.length?mpTasto('mpsenzafiltri','X','Togli i filtri'):'')}`;
 return {testa:mpTitolo(nome,sotto,mpIndietro('Chiudi la ricerca')),corpo:(c.lungo||c.tempo?'':cats(c.cat))+filtri+(c.copia?'<p class="mp-piccolo">Senza rete: questi vengono dalla copia che hai scaricato.</p>':'')+corpo+(c.grezzi?.length?`<small class="mp-piccolo">© OpenStreetMap${camp.prezzo?' · Powered by <a href="http://webservice.recruit.co.jp/" target="_blank" rel="noopener">ホットペッパー Webサービス</a>':''}${tutti.some(x=>x.wiki)?' · Wikipedia':''}. ${camp.orari?'Orari non sempre aggiornati: controlla prima di andare.':'Adesso orari e accessibilità non sono disponibili.'}</small>`:'')}
};
function mpFiltro(k,v){const f=mp.cerca?.filtri;if(!f)return;if(String(f[k])===v)delete f[k];else f[k]=+v||v;mpAggiorna()}
const mpPerTempo=k=>mpEsplora('vedere',{tempo:+k,cats:+k<=30?['caffe','foto','vedere']:+k<=60?['vedere','caffe','natura']:['vedere','cultura','natura']});
// Muovendo la mappa durante una ricerca compare «Cerca in questa zona»: la ricerca non riparte da sola
function mpZonaCambiata(si){const a=$('.mp-avviso');if(a)mpScrivi(a,si?click('mpzonaqui',ico('RefreshCw',15)+'<span>Cerca in questa zona</span>','mp-quizona'):'')}
const mpGuardaZona=()=>{const c=mp.cerca;if(mp.vista==='esplora'&&c&&!c.attesa&&!c.lungo&&!mp.scelto&&!mp.foglio&&mpMappa.getZoom()>11)mpZonaCambiata(distance(mpQui(),c.xy)*1000>c.raggio*.55);else mpZonaCambiata(false)};

// ---- Un posto trovato per nome, o un punto toccato a lungo
function mpMostraTrovato(p){
 const xy=p.xy,gia=mpSimile(p.name,xy),citta=T.stops.find(s=>s.city===p.name);
 const apri=()=>{
  if(citta)return mpScegli('s'+citta.id);
  if(gia)return mpScegli(gia.id);
  mp.trovato={id:'tp'+slugV(p.name)+Math.round(xy[0]*1e4),nome:p.name,xy,icona:'MapPin',dove:p.desc||'',sotto:p.desc||''};mpScegli(mp.trovato.id)
 };
 if(nav==='map')return apri();
 mp.dopo=apri;mp.chiesta=true;go('map',true)
}
const mpCoordinate=xy=>xy.map(n=>n.toFixed(5)).join(', ');
function mpPuntoLibero(xy){
 if(!mpMappa||mpCarta.piccola)return;
 mpPulisci();mp.scelto=null;mp.punto={xy,nome:''};
 mpApriFoglio('punto',{xy,chiudi:()=>{mp.punto=null}});mpTieniPunto(xy);
 // Che via è: lo dice Photon, se c'è rete. Parte solo la posizione che hai toccato
 fetch('https://photon.komoot.io/reverse?limit=1&lang=en&lat='+xy[0].toFixed(5)+'&lon='+xy[1].toFixed(5),{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)}).then(r=>r.json()).then(r=>{const p=r.features?.[0]?.properties;if(!p||mp.foglio?.xy!==xy)return;const si=t=>t&&mpSiLegge(t)?t:'';mp.punto.nome=mp.foglio.nome=si(p.name)||[si(p.street),si(p.street)&&p.housenumber].filter(Boolean).join(' ')||si(p.district);mp.foglio.dove=[p.street!==p.name&&p.street,p.district,p.city].filter(si).join(' · ');mpAggiorna()}).catch(()=>{})
}
const mpTieniPunto=xy=>{const p=mpMappa.project(lngLat(xy)),s=mpSpazio(),h=mpMappa.getContainer().clientHeight;if(p.y>h-s.bottom)mpMappa.panBy([0,p.y-h+s.bottom+20],{duration:mpAnima(280),essential:true})};
MP_FOGLI.punto=f=>({testa:mpTitolo(f.nome||'Punto sulla mappa',esc(f.dove||mpCoordinate(f.xy)),mpIndietro('Chiudi')),corpo:
 mpFila(mpTasto('mppunto:idea','Bookmark','Salva tra le idee','ink'),mpTasto('mppunto:attivita','CalendarPlus','Crea attività'),mpTasto('mppunto:nota','PenLine','Nota'))+'<div class="mp-elenco">'+
 [['vicino','Compass','Cerca qui vicino'],['da','Navigation','Parti da qui'],['a','Flag','Arriva qui'],['copia','Copy','Copia le coordinate',mpCoordinate(f.xy)],['manda','Share2','Condividi']].map(([k,i,n,s])=>mpRiga('mppunto:'+k,mpNumero(ico(i,15),'icona'),n,esc(s||''))).join('')+'</div>'});
async function mpPunto(k){
 const f=mp.foglio;if(f?.tipo!=='punto')return;const {xy}=f,nome=f.nome||'Punto sulla mappa',link='https://www.openstreetmap.org/?mlat='+xy[0].toFixed(5)+'&mlon='+xy[1].toFixed(5)+'#map=17/'+xy[0].toFixed(5)+'/'+xy[1].toFixed(5);
 if(k==='idea')return submitBox('Salva tra le idee',input('Come si chiama?','nome',f.nome||''),v=>{if(!v.nome.trim())return err('Scrivi un nome.','nome');T.ideas.unshift({id:uid(),name:v.nome.trim(),xy,place:f.dove||cityAt(mp.giorno)?.city||''});mp.foglio=null;mp.punto=null;mp.trovaPoi={nome:v.nome.trim(),xy};save('Salvato tra le idee')});
 if(k==='attivita')return activityForm({name:f.nome||'',xy,place:f.dove||f.nome||'',date:mp.giorno});
 if(k==='nota')return mpNotaForm({xy});
 if(k==='vicino'){mp.punto=null;return mpEsplora('vedere',{xy,nome})}
 if(k==='da'||k==='a')return mpCapoPercorso(k,{nome:nome==='Punto sulla mappa'?'il punto scelto':nome,xy});
 if(k==='copia'){try{await navigator.clipboard.writeText(mpCoordinate(xy));toast('Coordinate copiate')}catch{toast('Non riesco a copiarle.')}return}
 if(k==='manda'){try{if(navigator.share)await navigator.share({title:nome,url:link});else{await navigator.clipboard.writeText(link);toast('Link copiato')}}catch{}}
}
// Partenza e arrivo si scelgono in due tocchi: il primo aspetta il secondo
function mpCapoPercorso(k,p){
 const altro=mp.capo;mp.capo={...(altro||{}),[k]:p};
 if(mp.capo.da&&mp.capo.a){const {da,a}=mp.capo;mp.capo=null;mp.punto=null;return mpPercorso(da,a)}
 if(k==='a'&&mpFresca()){mp.capo=null;return mpPercorso({nome:'dove sei',xy:mpIo.xy,vivo:true},p)}
 mp.punto=null;mp.foglio=null;mpAggiorna();toast(k==='da'?'Partenza scelta. Ora tieni premuto dove vuoi arrivare.':'Arrivo scelto. Ora tieni premuto da dove parti.')
}

// ---- Le note sulla mappa: del gruppo, come il resto del viaggio
function mpNotaForm(n){
 const id=n?.id;
 submitBox(id?'Nota':'Nuova nota',`<label>Nota<textarea name="t" maxlength="300" rows="4" required placeholder="Es. L’ingresso è dal cortile dietro">${esc(n?.testo||'')}</textarea></label>${info('La vede tutto il gruppo.')}`,v=>{
  const t=v.t.trim();if(!t)return err('Scrivi la nota.','t');
  mp.foglio=null;mp.punto=null;close();mpSegna(id||'n-'+uid().replace(/[^\w-]/g,'').slice(0,30),{t,...(n?.xy?{xy:n.xy.map(x=>+x.toFixed(5))}:{}),...(n?.luogo||n?.l?{l:n.luogo||n.l}:{}),d:n?.d||mp.giorno},id?'Nota aggiornata':'Nota salvata')
 },'Salva',id?btn('mpnotavia:'+id,'Elimina','Trash2','btn subtle'):'')
}
const mpNoteDi=l=>{const mie=mpNote().filter(n=>n.luogo===l.id||n.xy&&l.xy&&distance(n.xy,l.xy)<.06);return mpSezione('Note',mie.map(n=>mpRiga('mpnota:'+n.id,mpNumero(ico('PenLine',14),'icona'),n.testo,'')).join('')+click('mpnuovanota:'+l.id,ico('Plus',15)+'<span>Aggiungi una nota</span>','mp-aggiungi'))};

// ---- Le idee: città, zona, priorità, durata, costo e quando andarci
const MP_PRIORITA={imperdibile:'Imperdibile',interessante:'Interessante',facoltativa:'Facoltativa',alternativa:'Alternativa'};
const mpFiltriIdee=()=>mp.idee??={ordine:'priorita',cat:'',p:'',ci:false};
const mpCatIdea=x=>mpIdea(x).k||(/ristor|ramen|sushi|izakaya|trattoria|mercato/i.test(x.name)?'mangiare':/caff|tè\b|matcha|coffee|bar\b/i.test(x.name)?'caffe':/muse|galler|tempio|santuario|chiesa|teatro|cattedrale|castello/i.test(x.name)?'cultura':/parco|giardin|bosco|cascat|spiaggia|mont/i.test(x.name)?'natura':/negoz|shop|store/i.test(x.name)?'shopping':'vedere');
const mpDurataIdea=x=>+mpIdea(x).d||MP_CATEGORIE[mpCatIdea(x)]?.[2]||45;
const mpIdeeTutte=()=>mpUnaVolta('idee',()=>[...mpLuoghi().values()].filter(l=>l.idee.length));
const mpTappaDi=l=>T.stops.find(s=>nearStop({...l.idee[0],xy:l.xy},s));
const mpIdeeViste=()=>{
 const f=mpFiltriIdee(),peso={imperdibile:0,interessante:1,'':2,facoltativa:3,alternativa:4};
 return mpUnaVolta('ideeViste'+mp.citta+JSON.stringify(f)+(f.ordine==='vicine'?mpCentro():'')+mp.giorno,()=>{
  let l=mpIdeeTutte().filter(x=>(!mp.citta||mpTappaDi(x)?.id===mp.citta)&&(!f.cat||mpCatIdea(x.idee[0])===f.cat)&&(!f.p||(mpIdea(x.idee[0]).p||'')===f.p)&&(!f.ci||x.xy&&K.giro.quandoVisitare({xy:x.xy,durata:mpDurataIdea(x.idee[0])},[mpGiornoDati(mp.giorno)],mpMinuti)[0]?.sta));
  const c=mpCentro(),km=x=>x.xy&&c?distance(c,x.xy):1e6,ord={priorita:(a,b)=>peso[mpIdea(a.idee[0]).p||'']-peso[mpIdea(b.idee[0]).p||'']||(+mpIdea(b.idee[0]).v||0)-(+mpIdea(a.idee[0]).v||0),vicine:(a,b)=>km(a)-km(b),durata:(a,b)=>mpDurataIdea(a.idee[0])-mpDurataIdea(b.idee[0]),costo:(a,b)=>(+(mpIdea(a.idee[0]).c||1e9))-(+(mpIdea(b.idee[0]).c||1e9)),voto:(a,b)=>(+mpIdea(b.idee[0]).v||0)-(+mpIdea(a.idee[0]).v||0),nome:(a,b)=>a.nome.localeCompare(b.nome)}[f.ordine];
  return [...l].sort(ord)
 })
};
// Le zone: le idee a meno di 900 metri l'una dall'altra stanno insieme, col nome della prima
function mpZoneIdee(l){
 const zone=[];
 for(const x of l){const z=x.xy&&zone.find(z=>z.xy&&distance(z.xy,x.xy)<.9);if(z)z.l.push(x);else zone.push({xy:x.xy,nome:x.nome,l:[x]})}
 return zone
}
MP_PEZZI.idee=()=>{
 const tutte=mpIdeeTutte(),l=mpIdeeViste(),f=mpFiltriIdee(),citta=T.stops.filter(s=>tutte.some(x=>mpTappaDi(x)?.id===s.id)),cats=[...new Set(tutte.map(x=>mpCatIdea(x.idee[0])))],pr=[...new Set(tutte.map(x=>mpIdea(x.idee[0]).p).filter(Boolean))];
 const testa=mpTitolo('Idee',esc(tutte.length?mpPlurale(l.length,'posto','posti')+(mp.citta?' · '+(get('stops',mp.citta)?.city||''):''):'Ancora vuota'),ib('places','Plus','Cerca un posto da salvare','icon ink'));
 if(!tutte.length)return {testa,corpo:`<p class="mp-vuoto">Qui finiscono i posti che ti piacciono e non hai ancora messo in programma. Tieni premuto un punto della mappa, o salvane uno da Esplora.</p>${mpFila(mpTasto('mpvista:esplora','Compass','Esplora','ink'),mpTasto('video','Video','Posti da un video'))}`};
 const chip=(a,on,n)=>click(a,esc(n),'filter '+(on?'on':''),'aria-pressed="'+!!on+'"');
 const riga=x=>{const i=x.idee[0],d=mpIdea(i);return mpRiga('mpscegli:'+x.id,`<span class="mp-foto">${mpFotoDi(x)||mpNumero(ico(MP_CATEGORIE[mpCatIdea(i)][1],17),'grande')}</span>`,x.nome,[d.p?`<em class="p-${d.p}">${MP_PRIORITA[d.p]}</em>`:'',d.v?'★'.repeat(d.v):'','circa '+inOre(mpDurataIdea(i)),d.c?d.c+' €':'',x.attivita[0]?'<em class="si">Nel programma</em>':'',x.xy?'':'Senza posizione'].filter(Boolean).join(' · '))};
 const zone=mpZoneIdee(l),perZona=zone.some(z=>z.l.length>1)&&l.length>4&&f.ordine==='priorita';
 return {testa,corpo:(citta.length>1?mpFila(chip('mpideecitta:',!mp.citta,'Tutte'),...citta.map(s=>chip('mpideecitta:'+s.id,mp.citta===s.id,s.city))):'')+
  `<div class="mp-fila mp-filtri">${click('mpordina',ico('SlidersHorizontal',15)+'<span>'+{priorita:'Ordina: priorità',vicine:'Ordina: distanza',durata:'Ordina: durata',costo:'Ordina: costo',voto:'Ordina: voto',nome:'Ordina: A–Z'}[f.ordine]+'</span>','filter')}${chip('mpideafiltro:ci',f.ci,'Ci sta '+(mp.giorno===during()?'oggi':'il '+short(mp.giorno)))}${pr.map(p=>chip('mpideafiltro:p:'+p,f.p===p,MP_PRIORITA[p])).join('')}${cats.length>1?cats.map(k=>chip('mpideafiltro:cat:'+k,f.cat===k,MP_CATEGORIE[k][0])).join(''):''}</div>`+
  (l.length?perZona?zone.map(z=>z.l.length>1?mpSezione('Vicino a '+z.nome,'<div class="mp-elenco">'+z.l.map(riga).join('')+'</div>',click('mpintorno:'+z.l[0].id,'Esplora qui','textbtn')):'<div class="mp-elenco">'+riga(z.l[0])+'</div>').join(''):'<div class="mp-elenco">'+l.map(riga).join('')+'</div>':'<p class="mp-vuoto">Nessuna idea con questi filtri.</p>')+mpFila(mpTasto('video','Video','Posti da un video'))}
};
function mpIdeaFiltro(k,v){const f=mpFiltriIdee();if(k==='ci')f.ci=!f.ci;else f[k]=f[k]===v?'':v;mpAggiorna()}
const mpGiornoIdee=x=>{const s=mpTappaDi(x),l=s?days().filter(d=>d>=s.start&&d<=s.end):days();return l.length?l:days()};
// «Quando visitarlo?»: Kippu propone i giorni, scegli tu
const mpProposte=l=>l.xy?K.giro.quandoVisitare({xy:l.xy,durata:l.idee[0]?mpDurataIdea(l.idee[0]):MP_CATEGORIE[l.cat]?.[2]||45},mpGiornoIdee(l).filter(d=>d>=oggiLi()&&!T.daysOff.includes(d)).map(mpGiornoDati),mpMinuti):[];
const MP_VOTI={consigliato:'Consigliato',possibile:'Si può fare',difficile:'Difficile'};
function mpIdeaScheda(l,x){
 const d=mpIdea(x),p=mpProposte(l).slice(0,3),riga=(k,n)=>click('mpidea:'+x.id+':p:'+k,n,'filter '+(d.p===k?'on':''),'aria-pressed="'+(d.p===k)+'"');
 const messa=l.attivita.some(a=>!mpAnnullata(a));   // già nel programma: chiedere quando andarci non serve
 return (messa?'':mpSezione('Quando visitarlo?',p.map(q=>mpRiga('mpmetti:'+l.id+':'+q.d,mpNumero(Number(q.d.slice(-2)),'giorno'),cap(fmt(q.d,{weekday:'long',day:'numeric',month:'long'})),[`<em class="v-${q.voto}">${MP_VOTI[q.voto]}</em>`,q.vicino&&q.vicino.km!=null?'a '+mpKm(q.vicino.km)+' da '+esc(mpNomeVoce(q.d,q.vicino.id)):'',q.deviazione>=1?'circa '+inOre(Math.round(q.deviazione))+' in più':'',!q.sta?'giornata già piena':''].filter(Boolean).join(' · '),ico('Plus',16))).join('')+click('mpaggiungi:'+l.id,ico('CalendarPlus',15)+'<span>Scelgo io giorno e ora</span>','mp-aggiungi')))+
  mpSezione('Quanto ci tenete?',mpFila(...Object.entries(MP_PRIORITA).map(([k,n])=>riga(k,n)))+`<div class="mp-stelle" role="group" aria-label="Voto">${[1,2,3,4,5].map(n=>click('mpidea:'+x.id+':v:'+n,ico('Star',21),(d.v||0)>=n?'on':'','aria-label="'+n+' su 5" aria-pressed="'+((d.v||0)===n)+'"')).join('')}</div>`+click('mpideadettagli:'+x.id,ico('Clock3',15)+`<span>Circa ${inOre(mpDurataIdea(x))}${d.c?' · '+esc(d.c)+' €':''} · ${MP_CATEGORIE[mpCatIdea(x)][0]}</span>`,'mp-aggiungi'))
}
const mpNomeVoce=(d,id)=>{const v=mpGiornata(d).voci.find(v=>v.id===id);return v?.b?.type==='hotel'?v.b.name:v?.nome||'un’attività'};
function mpIdeaCambia(id,k,v){const d=mpLeggi('i-i'+id);if(String(d[k])===v)delete d[k];else d[k]=k==='v'?+v:v;mpSegna('i-i'+id,Object.keys(d).length?d:null)}
function mpIdeaDettagli(id){
 const x=T.ideas.find(i=>i.id===id);if(!x)return;const d=mpIdea(x);
 submitBox(x.name,select('Categoria','k',Object.fromEntries(Object.entries(MP_CATEGORIE).map(([k,[n]])=>[k,n])),mpCatIdea(x))+input('Quanto ci si sta (minuti)','d',mpDurataIdea(x),'number','min="5" max="720" step="5" inputmode="numeric"')+input('Costo a testa (€)','c',d.c||'','number','min="0" max="9999" step="0.5" inputmode="decimal"',false),v=>{close();mpSegna('i-i'+id,{...d,k:v.k,d:+v.d,c:+v.c||undefined},'Idea aggiornata')})
}
// Mettere un posto in un giorno: all'ora proposta, se ci sta
function mpMetti(id,d){
 const l=mpLuogo(id);if(!l)return;const p=mpProposte(l).find(q=>q.d===d),x=l.idee[0],ora=p?.sta&&p.inizio?mpOra(p.inizio,d):'',min=x?mpDurataIdea(x):45;
 const fine=ora?mpOra(p.inizio+min*60000,d):'',a={id:uid(),name:l.nome,place:l.dove||cityAt(d)?.city||'',xy:l.xy,date:d,time:ora,until:fine>ora?fine:'',kind:{mangiare:'food',caffe:'food'}[x?mpCatIdea(x):l.cat]||'visit',via:'',reserve:''};
 const era=x&&!x.favorite?T.ideas.find(i=>i.id===x.id):null,i=era?T.ideas.indexOf(era):-1,libero=T.daysOff.includes(d);
 T.activities.push(a);if(era)T.ideas=T.ideas.filter(y=>y!==era);T.daysOff=T.daysOff.filter(g=>g!==d);
 mp.trovaPoi={nome:l.nome,xy:l.xy};mp.vista='giorno';mp.giorno=day=d;mp.foglio=null;save();mpInquadraVista();
 conAnnulla('metti:'+a.id,'«'+l.nome+'» è '+short(d)+(ora?' alle '+ora:''),()=>{T.activities=T.activities.filter(y=>y.id!==a.id);if(era)T.ideas.splice(i,0,era);if(libero)T.daysOff.push(d);save('Rimesso com’era',true)})
}
