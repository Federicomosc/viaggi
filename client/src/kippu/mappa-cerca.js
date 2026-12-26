/* La mappa, 9 · Cercare: Esplora (dodici categorie, il tempo che hai, lungo la strada), la ricerca per nome e le idee.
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
 if(mpFresca()&&mp.giorno===mpOggi())return mpIo.xy;
 if(mp.vista==='esplora'&&mpMappa&&!mpCarta.piccola&&mpMappa.getZoom()>11.5)return mpQui();
 return mpCasa()?.l.xy||stopXY(cityAt(mp.giorno))||stopXY(T.stops[0])||(mpMappa?mpQui():null)
}
// Il centro della parte di mappa che si vede, non di quella coperta dal pannello
const mpQui=()=>{const c=mpMappa.getContainer(),s=mpSpazio(),p=mpMappa.unproject([(s.left+c.clientWidth-s.right)/2,(s.top+c.clientHeight-s.bottom)/2]).wrap();return [p.lat,p.lng]};
const mpNomeCentro=()=>mp.centro?.nome||(mpFresca()&&mp.giorno===mpOggi()?'dove sei':mpMappa&&mpMappa.getZoom()>11.5&&mp.cerca?'questa zona':mpCasa()?.b.name||cityAt(mp.giorno)?.city||'questa zona');

// Un nome scritto solo in giapponese (o cinese, arabo…) non si legge: davanti va che cos'è, e il nome vero resta sotto, da mostrare a chi è lì
// Si legge se almeno metà delle lettere sono latine: "押小路CINON" sì, "アートスペース NEO" no
const mpSiLegge=t=>(t.match(/\p{Script=Latin}/gu)||[]).length*2>=(t.match(/\p{L}/gu)||[]).length;
const mpPrezzoYen=t=>/円/.test(t||'')?t.replace(/円/g,'').replace(/^\s*[〜～]/,'fino a ').replace(/[〜～]/g,'–').replace(/\d/,'¥ $&').trim():t||'';
const mpLeggibile=p=>mpSiLegge(p.nome)?p:{...p,muto:true,nomeLocale:p.nome,nome:p.tipo||MP_CATEGORIE[p.cat][0],sotto:[p.nome,p.prezzo].filter(Boolean).join(' · ')};
async function mpPrendiPosti(cat,xy,raggio,primi){   // `primi`: quello che c'è già, mentre l'altra fonte risponde
 const k=[cat,...xy.map(n=>n.toFixed(3)),raggio].join('|');if(mpDispPosti.has(k))return mpDispPosti.get(k);
 const [,icona]=MP_CATEGORIE[cat],vivo=mpVivo(xy),p='lat='+xy[0].toFixed(vivo?4:5)+'&lng='+xy[1].toFixed(vivo?4:5);
 const fonti=[mpChiedi('posti?categoria='+cat+'&'+p+'&raggio='+Math.min(5000,Math.round(raggio)),vivo).then(r=>({l:r.posti.map(x=>mpLeggibile({...x,id:'t'+x.id,cat,icona,dove:x.indirizzo||'',sotto:x.tipo})),campi:r.campi,ok:true}))];
 if(cat==='vedere'||cat==='cultura')fonti.push(mpWiki(xy,raggio,cat,icona));
 if((cat==='mangiare'||cat==='caffe')&&inGiappone())fonti.push(K.ristoranti(xy,raggio>1500?4:raggio>700?3:2,cat==='caffe').then(r=>({l:r.shop.filter(s=>s.lat&&s.name).map(s=>mpLeggibile({id:'th'+slugV(s.name+s.lat),nome:s.name,xy:[+s.lat,+s.lng],cat,icona,tipo:'Ristorante',sotto:mpPrezzoYen(s.budget),prezzo:mpPrezzoYen(s.budget),sito:s.url,dove:s.address||''})),campi:{prezzo:true},ok:true})));
 if(primi)for(const f of fonti)f.then(r=>r.l.length&&primi(r.l)).catch(()=>{});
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
 const no=/-ku( |$)|stazione|quartiere|circoscrizione|comune|citt[àa]|azienda|società|università|scuola|linea|attentato|battaglia|terremoto|prefettura|provincia|strada|autostrada/i,cultura=/museo|galleria|teatro|tempio|chiesa|santuario|basilica|cattedrale|biblioteca|palazzo/i;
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
const mpTrovati=()=>mpUnaVolta('trovati'+mpGiroRicerca+(mp.trovato?.id||''),()=>[...(mp.cerca?mp.cerca.grezzi||[]:mp.sugg?.grezzi||[]),...(mp.trovato?[mp.trovato]:[])].map(p=>{
 const gia=mpSimile(p.nomeLocale||p.nome,p.xy);
 return {attivita:[],libri:[],idee:[],vago:false,visitato:false,...p,tipo:'trovato',tipoDetto:p.tipo,...(gia?{...gia,q:p.q,file:p.file,icona:p.icona,cat:p.cat,orari:p.orari,sedia:p.sedia,sito:p.sito,telefono:p.telefono,cucina:p.cucina,prezzo:p.prezzo,thumb:gia.thumb||p.thumb,wiki:gia.wiki||p.wiki,giaMio:true}:{}),trovato:true}
}));

// Quanto ci vuole ad arrivarci e se si fa in tempo a raggiungere la cosa dopo
function mpTempoPer(l,c=mp.cerca){
 const da=c.lungo?.da.xy||c.xy,poi=c.lungo?.a.xy||c.poi?.xy,resta=MP_CATEGORIE[l.cat]?.[2]||30;
 const va=mpMinuti(da,l.xy),torna=poi&&!lontano(l.xy,poi)?mpMinuti(l.xy,poi):0,diretto=poi&&!lontano(da,poi)?mpMinuti(da,poi):0;
 return {va,resta,torna,tutto:va+resta+torna,deviazione:Math.max(0,va+torna-diretto)}
}
// Gli orari di OpenStreetMap, letti nell'ora del posto e nel giorno che stai guardando
const mpZonaOrari=()=>fusoDi(cityAt(mp.giorno)?.city||'')||doveSei().zona;
function mpAdessoAperto(l){
 if(!l.orari)return null;
 const g=mp.giorno,zona=mpZonaOrari(),ms=mpAdessoMs();
 const adesso=g===K.tempo.giornoIn(ms,zona),ora=adesso?K.tempo.oraIn(ms,zona):'12:00';
 return {...K.giro.aperto(l.orari,g,ora),riferimento:adesso?'':' il '+short(g)+' alle 12'}
}
const mpOrari=l=>{const a=mpAdessoAperto(l);return `<p class="mp-orari">${ico('Clock3',16)}<span>${a?.ora===true?'<b class="si">Aperto'+esc(a.riferimento)+'</b>'+(a.chiude?' fino alle '+esc(a.chiude):''):a?.ora===false?'<b class="no">Chiuso'+esc(a.riferimento)+'</b>'+(a.apre?' · apre alle '+esc(a.apre):''):''}<small>${esc(l.orari.replaceAll(';',' ·').replace(/\bMo\b/g,'lun').replace(/\bTu\b/g,'mar').replace(/\bWe\b/g,'mer').replace(/\bTh\b/g,'gio').replace(/\bFr\b/g,'ven').replace(/\bSa\b/g,'sab').replace(/\bSu\b/g,'dom').replace(/\bPH\b/g,'festivi').replace(/\boff\b/g,'chiuso'))}</small></span></p>`};
const mpTrovatiVisti=()=>{
 const c=mp.cerca;if(!c?.grezzi)return [];
 return mpUnaVolta(['visti',mpGiroRicerca,JSON.stringify(c.filtri),c.tempo,mpStradeVersione,c.filtri?.aperto?Math.floor(mpAdessoMs()/60000):0,mp.giorno,mpTrovati().length].join(),()=>{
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
  const vale=x=>(c.lungo?x.t.deviazione:x.t.va)-(x.giaMio?8:0)-(x.wiki||x.thumb?5:0)-(x.orari||x.sito?1.5:0)+(x.muto?1000:0);
  return l.sort((a,b)=>vale(a)-vale(b)).slice(0,60)
 })
};
const mpYen=t=>{const n=(t.match(/\d[\d,]*/g)||[]).map(x=>+x.replaceAll(',',''));return n.length?Math.min(...n):Infinity};
// Di oggi si propone solo quello che resta: niente alle 13 se sono le 15
const mpGiornoDati=d=>{const g=mpGiornata(d);return {d,voci:g.voci,da:Math.max(mpGiornoDalle(d,'09:00'),d===mpOggi()?mpAdessoMs():0),a:mpGiornoDalle(d,'21:00'),casa:g.rientro?.vago?null:g.rientro?.xy||null}};
const mpCiSta=l=>!!K.giro.quandoVisitare({xy:l.xy,durata:MP_CATEGORIE[l.cat]?.[2]||45},[mpGiornoDati(mp.giorno)],mpMinuti)[0]?.sta;

async function mpEsplora(cat,altro={}){
 const xy=altro.xy||(altro.qui&&mpMappa?mpQui():null)||mpCentro();if(!validXY(xy))return toast('Avvicinati a una città, o aggiungi una tappa.');
 if(altro.qui)mp.centro=null;else if(altro.nome)mp.centro={xy,nome:altro.nome};
 const io=++mpGiroRicerca,cats=altro.cats||[cat],prima=mp.cerca,poi=mpProssimaCosa(),visibile=altro.qui&&mpMappa?mpRaggioVisibile(xy):0;
 const raggio=altro.raggio||visibile||Math.max(...cats.map(c=>MP_CATEGORIE[c][3]))*(altro.tempo?Math.min(1,altro.tempo/60):1);
 const c=mp.cerca={n:io,cat,cats,xy,raggio,attesa:true,grezzi:null,campi:{},filtri:prima?.cat===cat?{...prima.filtri}:{},tempo:altro.tempo||0,poi:altro.tempo?poi:null,lungo:altro.lungo||null};
 const via=()=>mp.cerca!==c;   // hai cambiato vista o ricerca: la risposta non serve più
 mpPulisci();Object.assign(mp,{scelto:null,trovato:null});if(mp.vista!=='esplora')mpVista('esplora',{inquadra:false});
 $('.mp-corpo').scrollTop=0;mpZonaCambiata(false);mpAggiorna();mpMostraCategoria();mpFuocoTitolo();if(!mpLargo()&&mp.altezza===0)mpAltezza(1,{insegui:false});
 // La fonte più lenta non fa aspettare quella pronta
 const primi=l=>{if(via()||c.finita)return;Object.assign(c,{grezzi:mpUnisci([...(c.grezzi||[]),...l]),attesa:false,ancora:true});c.n=++mpGiroRicerca;mpAggiorna()};
 try{
  // Chi scorre le categorie in fretta non fa una domanda per ognuna
  await new Promise(r=>setTimeout(r,prima?.attesa?300:0));if(via())return;
  const centri=altro.lungo?.centri||[xy],esiti=[];
  for(const p of centri)for(const r of await Promise.all(cats.map(k=>mpPrendiPosti(k,p,altro.lungo?.raggio||raggio,altro.lungo?null:primi).catch(()=>null)))){if(via())return;if(r)esiti.push(r)}
  if(!esiti.length)throw Error();
  Object.assign(c,{grezzi:mpUnisci(esiti.flatMap(e=>e.l)),campi:Object.assign({},...esiti.map(e=>e.campi)),meta:esiti.some(e=>e.meta),copia:esiti.some(e=>e.copia)})
 }catch{if(via())return;c.errore=navigator.onLine===false?'Senza rete non posso cercare posti nuovi. Quelli del viaggio e le idee ci sono sempre.':'Il servizio dei luoghi non risponde. Riprova tra poco.'}
 c.attesa=c.ancora=false;c.finita=true;c.n=++mpGiroRicerca;mpAggiorna();mpMostraCategoria();if($('.mp-trovati'))$('.mp-trovati').textContent=c.errore||mpPlurale(mpTrovatiVisti().length,'posto trovato','posti trovati');
 const l=mpTrovatiVisti();if(l.length&&!altro.qui&&nav==='map')mpInquadra([xy,...l.slice(0,14).map(x=>x.xy)],{ms:500,max:16.5})
}
// La categoria scelta non resta fuori dalla riga
const mpMostraCategoria=()=>{const e=$('.mp-corpo .mp-fila [data-do^="mpesplora:"].ink'),f=e?.parentElement;if(f&&(e.offsetLeft+e.offsetWidth>f.offsetLeft+f.scrollLeft+f.clientWidth||e.offsetLeft<f.offsetLeft+f.scrollLeft))f.scrollLeft=e.offsetLeft-f.offsetLeft-16};
const mpRaggioVisibile=xy=>{const b=mpMappa.getBounds(),s=mpSpazio(),h=mpMappa.getContainer().clientHeight;return Math.max(400,Math.min(5000,distance(xy,[b.getNorth(),xy[1]])*1000*(1-(s.bottom/h)*.4)))};
// La cosa a cui devi arrivare dopo: serve a dire se ce la fai
function mpProssimaCosa(){
 const d=mp.giorno,{voci,rientro}=mpGiornata(d),{stati}=mpStati(d),v=voci.find(v=>v.xy&&!v.vago&&v.inizio&&['prossima','futura','conflitto'].includes(stati.get(v.id))&&v.inizio>(d===mpOggi()?mpAdessoMs():0));
 return v&&d===mpOggi()?{nome:v.nome,xy:v.xy,ora:v.r.time}:rientro?.xy&&!rientro.vago?{nome:rientro.nome,xy:rientro.xy}:null
}
// Lungo la strada: si cerca in due o tre punti del tragitto e si tiene chi allunga di poco
function mpLungoStrada(k){
 const [nome,,cat]=MP_LUNGO[k],d=mp.giorno,g=mpGiornata(d),{stati}=mpStati(d),posti=g.voci.filter(v=>v.xy&&!v.vago&&!v.annullata&&!v.mezzo),oggi=d===mpOggi();
 const qui=oggi&&mpFresca()?{nome:'dove sei',xy:mpIo.xy}:null,casa=g.rientro?.xy&&!g.rientro.vago?{nome:g.rientro.nome,xy:g.rientro.xy}:null,resta=posti.filter(v=>!oggi||stati.get(v.id)!=='fatta'),p=v=>({nome:v.nome,xy:v.xy});
 let da,a;
 if(k==='cena'||k==='spesa'){da=qui||posti.length&&p(posti.at(-1));a=casa}
 else if(k==='caffe'){const l=resta.length>1?resta:posti;const b=mpLiberi(d).filter(b=>b.prima&&b.dopo).sort((x,y)=>y.netto-x.netto)[0];if(b){const x=posti.find(v=>v.id===b.dopo),y=posti.find(v=>v.id===b.prima);if(x&&y){da=p(x);a=p(y)}}if(!a&&l.length>1){da=p(l[0]);a=p(l[1])}}
 else{da=qui||posti[0]&&p(resta[0]||posti[0]);a=resta.map(p).find(x=>da&&distance(x.xy,da.xy)>.2)||casa}
 if(!da||!a||distance(da.xy,a.xy)<.05)return toast(k==='caffe'?'Servono due attività con una posizione in questo giorno.':casa||k==='vista'?'Serve almeno un’attività con una posizione in questo giorno.':'Per questo giorno non c’è un hotel sulla mappa.');
 const strada=mpStradaPronta(da.xy,a.xy,mpMezzo(da.xy,a.xy))?.linea||[da.xy,a.xy],km=distance(da.xy,a.xy),n=km<1.2?1:km<4?2:3,centri=Array.from({length:n},(_,i)=>K.giro.riproduci(strada.map(xy=>({xy})),(i+.5)/n).xy);
 return mpEsplora(cat,{xy:da.xy,lungo:{da,a,nome,centri,raggio:Math.round(Math.min(4000,Math.max(500,km/n*650))),max:k==='vista'?10:15}})
}

const mpGiornoBreve=()=>mp.giorno===mpOggi()?'oggi':short(mp.giorno);
// ---- Prima ancora di scegliere una categoria: posti veri, con scritto perché li vedi
async function mpSuggerisci(){
 // Il centro resta quello di quando si è entrati: spostando la cartina i suggerimenti non cambiano da soli, si tocca «Cerca in questa zona»
 const viva=mpFresca()&&mp.giorno===mpOggi(),k=mp.centro?mp.centro.xy.join():viva?mpIo.xy.map(n=>n.toFixed(2)).join():mp.giorno,xy=mpCentro();if(!validXY(xy))return;const piove=mpPiove(mp.giorno);if(mp.sugg?.k===k&&(mp.sugg.piove||!piove)&&!(mp.sugg.errore&&Date.now()-mp.sugg.q>30000))return;   // dopo un errore si riprova con calma, o col pulsante
 const c=mp.sugg={k,xy,piove,attesa:true,grezzi:[]};let vista=false;
 const mostra=()=>{mpGiroRicerca++;if(mp.vista!=='esplora'||mp.cerca||nav!=='map')return;mpAggiorna();if(!vista&&!mp.scelto&&!mp.foglio&&mpSuggeritiVisti().length){vista=true;mpInquadraVista()}};
 const l=await Promise.all(['vedere',...(piove?['cultura']:[])].map(x=>mpPrendiPosti(x,xy,2500,l=>{if(mp.sugg===c&&c.attesa){c.grezzi=mpUnisci([...c.grezzi,...l]);mostra()}}).catch(()=>null)));if(mp.sugg!==c)return;
 c.attesa=false;c.errore=!l[0];c.q=Date.now();c.grezzi=mpUnisci(l.filter(Boolean).flatMap(r=>r.l));mostra()
}
const mpDiStrada=()=>mpUnaVolta('distrada'+mp.giorno+mpStradeVersione,()=>mpTratti(mp.giorno).filter(t=>!t.libro).map(t=>mpStradaPronta(t.da.xy,t.a.xy,t.mezzo)?.linea||[t.da.xy,t.a.xy]));
// Le sezioni, in ordine di quanto servono adesso. Un posto sta in una sola, la prima che lo spiega meglio
const mpSezioni=()=>{
 const c=mp.sugg;if(!c)return [];
 return mpUnaVolta(['sezioni',c.k,mpGiroRicerca,mp.giorno,mpStradeVersione,mpOraVersione].join(),()=>{
  const casa=mpCasa(),viva=mpFresca()&&mp.giorno===mpOggi(),idee=mpIdeeTutte().filter(x=>x.xy&&!x.attivita.length&&!x.visitato&&distance(x.xy,c.xy)<6);
  const altri=mpTrovati().filter(x=>x.cat&&!x.giaMio&&!x.muto),buoni=altri.filter(x=>x.thumb||x.wiki||x.q||mpSaputo(x)?.foto),tutti=[...idee,...(buoni.length>5||c.attesa?buoni:altri)].map(x=>({x,km:distance(c.xy,x.xy),va:mpMinuti(c.xy,x.xy)}));
  const passi=o=>inOre(o.va)+(o.km<1.3?' a piedi':''),dove=viva?' da te':mp.centro?' dal centro':casa?' dall’hotel':'',usati=new Set(),out=[],mia=x=>x.idee?.length>0;
  const metti=(k,nome,l,perche)=>{l=l.filter(o=>!usati.has(o.x.id));if(l.length<3)return;l=l.slice(0,10);l.slice(0,6).forEach(o=>usati.add(o.x.id));out.push({k,nome,l:l.map(o=>({l:o.x,perche:perche(o)}))})};
  const vicini=[...tutti].sort((a,b)=>a.va-b.va),noti=[...tutti].sort((a,b)=>mia(b.x)-mia(a.x)||!!b.x.thumb-!!a.x.thumb||a.va-b.va),liberi=mpLiberi(mp.giorno).some(b=>b.netto>=40),poi=mpProssimaCosa();
  if(c.piove)metti('pioggia','Al coperto, se piove',noti.filter(o=>/muse|galler|teatro|acquario|mercato|temple|tempio|galleria/i.test(o.x.nome+' '+(o.x.tipoDetto||''))||o.x.cat==='cultura'||o.x.idee?.[0]&&mpCatIdea(o.x.idee[0])==='cultura'),o=>'Al chiuso · '+passi(o));
  if(viva){metti('vicino','Vicino a te',vicini,o=>passi(o)+' da te');if(liberi)metti('tempo','Per il tuo tempo libero',vicini.filter(o=>mpCiSta({xy:o.x.xy,cat:o.x.cat||mpCatIdea(o.x.idee[0])})),o=>poi?.ora?'Ci sta prima delle '+poi.ora:'Ci sta '+mpGiornoBreve())}
  metti('nonperdere','Da non perdere',noti,o=>mia(o.x)?'Tra le vostre idee':(o.x.tipoDetto&&o.x.tipoDetto.length<30?cap(o.x.tipoDetto):passi(o)+dove));
  if(!viva&&casa)metti('hotel','Vicino all’hotel',vicini,o=>passi(o)+dove);
  if(!viva&&liberi)metti('tempo','Per il tempo libero '+(mp.giorno===mpOggi()?'di oggi':'del '+short(mp.giorno)),vicini.filter(o=>mpCiSta({xy:o.x.xy,cat:o.x.cat||mpCatIdea(o.x.idee[0])})),o=>'Ci sta '+mpGiornoBreve()+' · '+passi(o));
  const strade=mpDiStrada();if(strade.length)metti('strada','Lungo il percorso',tutti.map(o=>({...o,via:Math.min(...strade.map(s=>K.giro.lontanoDallaLinea(o.x.xy,s).km))})).filter(o=>o.via<.5).sort((a,b)=>a.via-b.via),o=>'A '+mpKm(Math.max(.05,o.via))+' dalla strada');
  metti('dieci','A meno di 10 minuti',vicini.filter(o=>o.va<=10),passi);
  if(idee.length>2){usati.clear();metti('idee','Già tra le vostre idee',tutti.filter(o=>mia(o.x)),passi)}
  if(!out.length&&tutti.length&&!c.attesa)out.push({k:'intorno',nome:'Qui intorno',l:vicini.slice(0,10).map(o=>({l:o.x,perche:passi(o)}))});   // pochi, ma ci sono
  const conta={};mpIdeeTutte().forEach(x=>{const k=mpCatIdea(x.idee[0]);if(k!=='vedere')conta[k]=(conta[k]||0)+1});const [pref]=Object.entries(conta).sort((a,b)=>b[1]-a[1])[0]||[];
  if(pref)out.push({k:'simili',nome:'Come quelli che salvate',cat:pref,l:[]});
  return out
 })
};
// Quelli che si vedono sulla cartina prima di scegliere una categoria
const mpSuggeritiVisti=()=>{const l=[];for(const s of mpSezioni().filter(s=>s.l.length&&(!mp.sezione||s.k===mp.sezione)).slice(0,2))for(const {l:x} of s.l)if(!l.includes(x))l.push(x);return l};
const MP_PRIME=['vedere','mangiare','caffe','natura','shopping'];
MP_PEZZI.esplora=()=>{
 const c=mp.cerca,nFiltri=c?Object.keys(c.filtri).length:0;
 const filtri=mpPill('mpfoglio:filtri','ListFilter','Filtri'+(nFiltri?' · '+nFiltri:''),nFiltri?'aria-label="Filtri, '+nFiltri+' attivi"':'');
 if(!c){
  void mpSuggerisci();const sez=mpSezioni(),piene=sez.filter(s=>s.l.length),s=mp.sugg,scelta=piene.find(x=>x.k===mp.sezione);
  const nastro=x=>mpSezione(x.nome,mpNastro(x.l.map(o=>mpCarta1(o.l,esc(o.perche))).join('')),x.l.length>2?click('mpsezione:'+x.k,'Tutti','textbtn','aria-label="'+esc(x.nome)+': vedi tutti"'):'');
  const righe=x=>'<div class="mp-elenco">'+x.l.map(o=>mpRiga('mpscegli:'+o.l.id,mpPosto(o.l,'attivita'),o.l.nome,esc(o.perche))).join('')+'</div>';
  return {testa:`<div class="mp-titolo"><div class="mp-parole"><h2 class="mp-invisibile">Esplora</h2>${click('mpfoglio:dove',`<small>Intorno a</small><b>${esc(mpNomeCentro())}</b>`+ico('ChevronDown',16),'mp-dovequi')}</div>${filtri}</div>`,corpo:
   mpFila(...MP_PRIME.map(k=>click('mpesplora:'+k,ico(MP_CATEGORIE[k][1],17)+'<span>'+MP_CATEGORIE[k][0]+'</span>','mp-tasto')),click('mpfoglio:categorie',ico('LayoutGrid',17)+'<span>Tutte</span>','mp-tasto'))+
   (scelta?`<div class="mp-capo scelta"><h3>${esc(scelta.nome)}</h3>${click('mpsezione:','Tutti i suggerimenti','textbtn')}</div>`+righe(scelta):piene.length?piene.slice(0,2).map(nastro).join('')+(sez.length>2?mpSezione('Altre proposte',mpFila(...sez.slice(piene.length>2?2:piene.length).map(x=>x.cat?mpTasto('mpesplora:'+x.cat,'Sparkle',x.nome):mpTasto('mpsezione:'+x.k,'Sparkle',x.nome)))):''):
    !s||s.attesa?`<section class="mp-sezione"><div class="mp-capo"><h3>Che cosa c’è intorno</h3></div><div class="mp-fila mp-nastro" aria-hidden="true">${'<span class="mp-schedina vuota"><span class="mp-f larga"></span></span>'.repeat(3)}</div></section>`:
    `<p class="mp-vuoto">${s.errore?navigator.onLine===false?'Senza rete vedi i posti già salvati.':'Il servizio dei luoghi non risponde. Riprova tra poco.':'Qui non trovo altro. Spostati, o allarga la zona.'}</p>${mpFila(mpTasto('mpvista:idee','Bookmark','Le tue idee','ink'),s.errore?mpTasto('mpsuggerisci','RefreshCw','Riprova'):'')}`)+
   '<small class="mp-piccolo">Luoghi da Wikipedia e '+MP_OSM+'. Parte solo la zona che guardi, non chi sei.</small>'}
 }
 const l=mpTrovatiVisti(),camp=c.campi,tutti=mpTrovati().filter(x=>x.cat);
 const nome=c.lungo?c.lungo.nome:c.tempo?'Hai '+(MP_TEMPI[c.tempo]||inOre(c.tempo)).toLowerCase().replace('tutto il pomeriggio','il pomeriggio'):MP_CATEGORIE[c.cat][0];
 const sotto=c.attesa?'Cerco…':c.ancora?mpPlurale(l.length,'posto','posti')+' · cerco ancora…':c.errore?'Nessun risultato':mpPlurale(l.length,'posto','posti')+(c.lungo?' · da '+esc(c.lungo.da.nome)+' a '+esc(c.lungo.a.nome):c.tempo&&c.poi?' · in tempo per '+esc(c.poi.nome):' · intorno a '+esc(mpNomeCentro()));
 const corpo=c.attesa?'<div class="mp-attesa" aria-hidden="true">'+'<i></i>'.repeat(5)+'</div>':c.errore?`<p class="mp-vuoto">${esc(c.errore)}</p>${mpFila(mpTasto('mpricerca','RefreshCw','Riprova','ink'),mpTasto('mpvista:idee','Bookmark','Le tue idee'))}`:
  l.length?'<div class="mp-elenco">'+l.map(x=>{const a=x.orari?mpAdessoAperto(x):null;return mpRiga('mpscegli:'+x.id,mpPosto(x,'attivita'),x.nome,[c.lungo?(x.t.deviazione<2?'Di strada':'+'+inOre(x.t.deviazione)+' di deviazione'):inOre(x.t.va)+(x.km<1.3?' a piedi':''),c.tempo?'visita di circa '+inOre(x.t.resta):esc(x.sotto||x.tipoDetto||''),a?.ora===true?'<em class="si">Aperto'+esc(a.riferimento)+'</em>':a?.ora===false?'<em class="no">Chiuso'+esc(a.riferimento)+'</em>':'',x.giaMio?'<em class="si">'+(x.visitato?'Già visto':x.attivita.length?'Nel programma':'Nelle idee')+'</em>':''].filter(Boolean).join(' · '))}).join('')+'</div>':
  `<p class="mp-vuoto">${tutti.length?'Con questi filtri non resta niente.':'Qui non trovo altro.'} Allarga la zona.</p>${mpFila(mpTasto('mppiulargo','Maximize2','Cerca più lontano','ink'),tutti.length?mpTasto('mpsenzafiltri','X','Togli i filtri'):'')}`;
 return {testa:mpTitolo(nome,sotto,(c.grezzi?.length||nFiltri?filtri:'')+mpIndietro('Chiudi la ricerca')),corpo:(c.copia?'<p class="mp-piccolo">Senza rete: questi vengono dalla copia che hai scaricato.</p>':'')+corpo+(c.grezzi?.length?`<small class="mp-piccolo">© OpenStreetMap${camp.prezzo?' · Powered by <a href="http://webservice.recruit.co.jp/" target="_blank" rel="noopener">ホットペッパー Webサービス</a>':''}${tutti.some(x=>x.wiki)?' · Wikipedia':''}. ${camp.orari?'Orari non sempre aggiornati: controlla prima di andare.':'Adesso orari e accessibilità non sono disponibili.'}</small>`:'')}
};
// ---- I filtri, tutti in un foglio: compaiono solo quelli per cui il dato c'è
MP_FOGLI.filtri=()=>{
 const c=mp.cerca,f=c?.filtri||{},camp=c?.campi||{},tutti=c?mpTrovati().filter(x=>x.cat):[],fl=(k,v,n)=>click('mpfiltro:'+k+':'+v,esc(n),'filter '+(String(f[k])===String(v)?'on':''),'aria-pressed="'+(String(f[k])===String(v))+'"'),riga=(t,...l)=>{l=l.filter(Boolean);return l.length?mpSezione(t,'<div class="mp-gruppo">'+l.join('')+'</div>'):''};
 return {testa:mpTitolo('Filtri',c?esc(c.lungo?c.lungo.nome:MP_CATEGORIE[c.cat][0]):'Che cosa ti serve adesso',(Object.keys(f).length?click('mpsenzafiltri','Togli tutti','textbtn'):'')+mpIndietro('Chiudi i filtri')),corpo:
  (c?riga('Quanto è lontano',...[5,10,15,30].map(m=>fl('entro',m,'Entro '+m+' min')),fl('piedi',1,'A piedi'),fl('km',1,'Entro 1 km'))+
   riga('Quando',camp.orari&&tutti.some(x=>x.orari)?fl('aperto',1,mp.giorno===K.tempo.giornoIn(mpAdessoMs(),mpZonaOrari())?'Aperto ora':'Aperto a mezzogiorno'):'',fl('ci',1,'Ci sta '+(mp.giorno===mpOggi()?'oggi':'il '+short(mp.giorno))),c.cats.length>1?fl('durata',30,'Visita breve'):'')+
   riga('Che posto è',tutti.some(x=>x.gratis)?fl('gratis',1,'Gratis'):'',...(tutti.some(x=>x.prezzo)?[fl('prezzo',2000,'Fino a 2000 ¥'),fl('prezzo',4000,'Fino a 4000 ¥')]:[]),camp.sedia&&tutti.some(x=>x.sedia)?fl('sedia',1,'Accessibile'):'',fl('nuovi',1,'Mai visti'),tutti.some(x=>x.giaMio)?fl('salvati',1,'Già salvati'):''):'')+
  mpSezione('Quanto tempo hai?','<div class="mp-gruppo">'+Object.entries(MP_TEMPI).map(([k,n])=>click('mptempo:'+k,n,'filter '+(c?.tempo===+k?'on':''),'aria-pressed="'+(c?.tempo===+k)+'"')).join('')+'</div>')+
  mpSezione('Lungo la strada · '+mpGiornoBreve(),Object.entries(MP_LUNGO).map(([k,[n,i]])=>mpRiga('mplungo:'+k,mpNumero(ico(i,15),'icona'),n,'',ico('ChevronRight',16))).join(''))+
  (c?.grezzi?`<div class="mp-fine">${click('mpindietro','Mostra '+mpPlurale(mpTrovatiVisti().length,'posto','posti'),'btn ink full')}</div>`:'')}
};
MP_FOGLI.categorie=()=>({testa:mpTitolo('Tutte le categorie',esc('Intorno a '+mpNomeCentro()),mpIndietro('Chiudi')),corpo:`<div class="mp-griglia">${Object.entries(MP_CATEGORIE).map(([k,[n,i]])=>click('mpesplora:'+k,ico(i,21)+'<span>'+n+'</span>','mp-cat')).join('')}</div>`});
// Un elenco da cui scegliere una cosa sola: la zona di Esplora, la città delle idee
const mpScegliUno=(titolo,voci)=>({testa:mpTitolo(titolo,'',mpIndietro('Chiudi')),corpo:'<div class="mp-elenco">'+voci.filter(Boolean).map(([a,i,n,s,on])=>mpRiga(a,mpNumero(ico(i,15),'icona'),n,esc(s||''),on?ico('Check',18):'')).join('')+'</div>'});
MP_FOGLI.dove=()=>{const h=mpCasa();return mpScegliUno('Dove cerco?',[mpMappa&&mpMappa.getZoom()>10&&['mpzonada:qui','Crosshair','Quello che vedi sulla cartina'],['mpzonada:io','LocateFixed','Dove sei tu','Chiede la posizione'],h&&['mpzonada:casa','BedDouble',h.b.name,'L’hotel'],...mpCitta().filter(c=>c.xy).map(c=>['mpcitta:'+c.s.id,'MapPin',c.s.city,mpPeriodo(c.s.start,c.s.end),mp.centro?.nome===c.s.city])])};
function mpZonaDa(k){
 mp.cerca=null;mp.sezione='';
 if(k==='qui')mp.centro={xy:mpQui(),nome:'questa zona'};
 else if(k==='casa'){const h=mpCasa();if(h)mp.centro={xy:h.l.xy,nome:h.b.name}}
 else if(mpFresca())mp.centro={xy:mpIo.xy,nome:'dove sei'};
 else{mp.foglio=null;mpAggiorna();return mpDove()}
 mpPulisci();mpAggiorna();if(k!=='qui')mpVai(mp.centro.xy,14,500)
}
function mpFiltro(k,v){const f=mp.cerca?.filtri;if(!f)return;if(String(f[k])===v)delete f[k];else f[k]=+v||v;mpAggiorna()}
const mpPerTempo=k=>mpEsplora('vedere',{tempo:+k,cats:+k<=30?['caffe','foto','vedere']:+k<=60?['vedere','caffe','natura']:['vedere','cultura','natura']});
// Muovendo la mappa durante una ricerca compare «Cerca in questa zona»: la ricerca non riparte da sola
function mpZonaCambiata(si){const a=$('.mp-avviso');if(a)mpScrivi(a,si?click('mpzonaqui',ico('RefreshCw',15)+'<span>Cerca in questa zona</span>','mp-quizona'):'')}
const mpGuardaZona=()=>{const c=mp.cerca||mp.sugg&&{...mp.sugg,raggio:2500};if(mp.vista==='esplora'&&c&&!c.attesa&&!c.lungo&&!mp.scelto&&!mp.foglio&&mpMappa.getZoom()>11)mpZonaCambiata(distance(mpQui(),c.xy)*1000>c.raggio*.55);else mpZonaCambiata(false)};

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
const mpFiltriIdee=()=>mp.idee??={ordine:'priorita',cat:'',p:'',ci:false,quali:'fare'};
const mpCatIdea=x=>mpIdea(x).k||(/ristor|ramen|sushi|izakaya|trattoria|mercato/i.test(x.name)?'mangiare':/caff|tè\b|matcha|coffee|bar\b/i.test(x.name)?'caffe':/muse|galler|tempio|santuario|chiesa|teatro|cattedrale|castello/i.test(x.name)?'cultura':/parco|giardin|bosco|cascat|spiaggia|mont/i.test(x.name)?'natura':/negoz|shop|store/i.test(x.name)?'shopping':'vedere');
const mpDurataIdea=x=>+mpIdea(x).d||MP_CATEGORIE[mpCatIdea(x)]?.[2]||45;
const mpIdeeTutte=()=>mpUnaVolta('idee',()=>[...mpLuoghi().values()].filter(l=>l.idee.length));
const mpTappaDi=l=>T.stops.find(s=>nearStop({...l.idee[0],xy:l.xy},s));
const mpIdeeViste=()=>{
 const f=mpFiltriIdee(),peso={imperdibile:0,interessante:1,'':2,facoltativa:3,alternativa:4};
 return mpUnaVolta('ideeViste'+mp.citta+JSON.stringify(f)+(f.ordine==='vicine'?mpCentro():'')+mp.giorno,()=>{
  let l=mpIdeeTutte().filter(x=>(f.quali==='dentro')===x.attivita.length>0&&(!mp.citta||mpTappaDi(x)?.id===mp.citta)&&(!f.cat||mpCatIdea(x.idee[0])===f.cat)&&(!f.p||(mpIdea(x.idee[0]).p||'')===f.p)&&(!f.ci||x.xy&&K.giro.quandoVisitare({xy:x.xy,durata:mpDurataIdea(x.idee[0])},[mpGiornoDati(mp.giorno)],mpMinuti)[0]?.sta));
  const c=mpCentro(),km=x=>x.xy&&c?distance(c,x.xy):1e6,ord={priorita:(a,b)=>peso[mpIdea(a.idee[0]).p||'']-peso[mpIdea(b.idee[0]).p||'']||(+mpIdea(b.idee[0]).v||0)-(+mpIdea(a.idee[0]).v||0),vicine:(a,b)=>km(a)-km(b),durata:(a,b)=>mpDurataIdea(a.idee[0])-mpDurataIdea(b.idee[0]),costo:(a,b)=>(+(mpIdea(a.idee[0]).c||1e9))-(+(mpIdea(b.idee[0]).c||1e9)),voto:(a,b)=>(+mpIdea(b.idee[0]).v||0)-(+mpIdea(a.idee[0]).v||0),nome:(a,b)=>a.nome.localeCompare(b.nome),citta:(a,b)=>(mpNTappa(a)-mpNTappa(b)),programma:(a,b)=>mpCostaMettere(a)-mpCostaMettere(b)}[f.ordine];
  return [...l].sort(ord)
 })
};
const mpNTappa=l=>{const s=mpTappaDi(l);return s?T.stops.indexOf(s):99};
const mpCostaMettere=l=>mpUnaVolta('costa'+l.id+mpStradeVersione,()=>{const p=mpProposte(l)[0];return !p?1e6:(p.sta?0:1e4)+(p.deviazione||0)});
const MP_ORDINI={priorita:'Priorità',vicine:'Distanza',durata:'Durata',citta:'Città',programma:'Ci sta nel programma',costo:'Costo',voto:'Voto',nome:'A–Z'},MP_IDEE_VISTE={griglia:['Image','Griglia di foto'],elenco:['List','Elenco'],mappa:['Map','Sulla cartina']};
const mpIdeaSotto=(x,conCitta=true)=>{const i=x.idee[0],d=mpIdea(i);return [conCitta?esc(mpTappaDi(x)?.city||i.place||''):'',MP_CATEGORIE[mpCatIdea(i)][0],inOre(mpDurataIdea(i)),d.p&&d.p!=='imperdibile'?MP_PRIORITA[d.p]:'',d.v?'★'.repeat(d.v):'',x.attivita[0]?'<em class="si">'+esc(short(x.attivita[0].date))+'</em>':'',x.xy?'':'<em class="no">Senza posizione</em>'].filter(Boolean).join(' · ')};
const mpIdeaCarta=(x,conCitta=!mp.citta)=>click('mpscegli:'+x.id,`<span class="mp-con">${mpPosto(x,'griglia')}${mpIdea(x.idee[0]).p==='imperdibile'?'<u class="mp-forte">Imperdibile</u>':''}</span><b>${esc(x.nome)}</b><small>${mpIdeaSotto(x,conCitta)}</small>`,'mp-schedina griglia');
MP_PEZZI.idee=()=>{
 const tutte=mpIdeeTutte(),f=mpFiltriIdee(),l=mpIdeeViste(),come=mpPreferenze().idee||'griglia',nCi=x=>(!mp.citta||mpTappaDi(x)?.id===mp.citta),dentro=tutte.filter(x=>nCi(x)&&x.attivita.length).length,fuori=tutte.filter(nCi).length-dentro;
 if(!tutte.length)return {testa:mpTitolo('Idee','Ancora vuota',ib('places','Plus','Cerca un posto da salvare','icon ink')),corpo:`<p class="mp-vuoto">Salva qui i posti che ti piacciono. Tieni premuto un punto della cartina, o cercane uno in Esplora.</p>${mpFila(mpTasto('mpvista:esplora','Compass','Esplora','ink'),mpTasto('video','Video','Posti da un video'))}`};
 const attivi=[f.cat,f.p,f.ci].filter(Boolean).length,viste=`<div class="mp-modi" role="group" aria-label="Come le vedi">${Object.entries(MP_IDEE_VISTE).map(([k,[i,n]])=>click('mpideevista:'+k,ico(i,18),come===k?'on':'','aria-label="'+n+'" title="'+n+'" aria-pressed="'+(come===k)+'"')).join('')}</div>`;
 const suCarta=come==='mappa'&&!mpLargo(),testa=`<div class="mp-titolo"><div class="mp-parole"><h2 class="mp-invisibile">Idee</h2>${click('mpfoglio:cittaidee','<small>Idee</small><b>'+esc(mp.citta&&get('stops',mp.citta)?.city||'Tutte')+'</b>'+ico('ChevronDown',16),'mp-dovequi','aria-label="Idee: '+esc(mp.citta&&get('stops',mp.citta)?.city||'tutte le città')+'. Cambia città"')}</div><div class="mp-azioni">${viste+ib('places','Plus','Cerca un posto da salvare','icon ink')}</div></div>`+(suCarta?mpNastro(l.slice(0,24).map(x=>mpIdeaCarta(x)).join('')||'<p class="mp-vuoto">Nessuna idea con questi filtri.</p>'):'');
 const barra=`<div class="mp-schede" role="group" aria-label="Quali idee">${click('mpideequali:fare','Da organizzare <b>'+fuori+'</b>',f.quali!=='dentro'?'on':'','aria-pressed="'+(f.quali!=='dentro')+'"')}${click('mpideequali:dentro','Nel programma <b>'+dentro+'</b>',f.quali==='dentro'?'on':'','aria-pressed="'+(f.quali==='dentro')+'"')}${click('mpfoglio:filtriidee',ico('ListFilter',19)+(attivi?'<b>'+attivi+'</b>':''),'mp-filtrino','aria-label="Filtri'+(attivi?', '+attivi+' attivi':'')+'" title="Filtri"')}</div>`;
 const vicine=(g,s)=>!s||!stopXY(s)||g.every(x=>!x.xy||distance(x.xy,stopXY(s))<12);
 const pezzo=(l,conCitta=!mp.citta)=>come==='griglia'?'<div class="mp-grigliafoto">'+l.map(x=>mpIdeaCarta(x,conCitta)).join('')+'</div>':'<div class="mp-elenco">'+l.map(x=>mpRiga('mpscegli:'+x.id,mpPosto(x,'attivita'),x.nome,(mpIdea(x.idee[0]).p==='imperdibile'?'<em>Imperdibile</em> · ':'')+mpIdeaSotto(x,conCitta))).join('')+'</div>';
 const perCitta=!mp.citta&&['priorita','citta'].includes(f.ordine)&&T.stops.length>1,gruppi=perCitta?Object.values(Object.groupBy?Object.groupBy(l,x=>mpNTappa(x)):l.reduce((o,x)=>((o[mpNTappa(x)]??=[]).push(x),o),{})):[l];
 return {testa,corpo:barra+(l.length?perCitta?gruppi.map(g=>{const s=mpTappaDi(g[0]);return mpSezione(s?s.city+(vicine(g,s)?'':' e dintorni'):'Altri posti',pezzo(g,false))}).join(''):pezzo(l):`<p class="mp-vuoto">${attivi?'Nessuna idea con questi filtri.':f.quali==='dentro'?'Nessuna idea è ancora nel programma.':'Le avete messe tutte nel programma.'}</p>`)+mpFila(mpTasto('video','Video','Posti da un video'))}
};
MP_FOGLI.cittaidee=()=>{const tutte=mpIdeeTutte(),n=id=>tutte.filter(x=>mpTappaDi(x)?.id===id).length;return mpScegliUno('Quale città?',[['mpideecitta:','Globe','Tutte le città',mpPlurale(tutte.length,'idea','idee'),!mp.citta],...T.stops.filter(s=>n(s.id)).map(s=>['mpideecitta:'+s.id,'MapPin',s.city,mpPlurale(n(s.id),'idea','idee'),mp.citta===s.id])])};
MP_FOGLI.filtriidee=()=>{
 const tutte=mpIdeeTutte(),f=mpFiltriIdee(),cats=[...new Set(tutte.map(x=>mpCatIdea(x.idee[0])))],pr=[...new Set(tutte.map(x=>mpIdea(x.idee[0]).p).filter(Boolean))],chip=(a,on,n)=>click(a,esc(n),'filter '+(on?'on':''),'aria-pressed="'+!!on+'"'),g=(t,l)=>l.length?mpSezione(t,'<div class="mp-gruppo">'+l.join('')+'</div>'):'';
 return {testa:mpTitolo('Filtri','Le tue idee',mpIndietro('Chiudi i filtri')),corpo:g('Ordina per',Object.entries(MP_ORDINI).map(([k,n])=>chip('mpordina:'+k,f.ordine===k,n)))+g('Priorità',pr.map(p=>chip('mpideafiltro:p:'+p,f.p===p,MP_PRIORITA[p])))+(cats.length>1?g('Categoria',cats.map(k=>chip('mpideafiltro:cat:'+k,f.cat===k,MP_CATEGORIE[k][0]))):'')+g('Programma',[chip('mpideafiltro:ci',f.ci,'Ci sta '+(mp.giorno===mpOggi()?'oggi':'il '+short(mp.giorno)))])+
  `<div class="mp-fine">${click('mpindietro','Mostra '+mpPlurale(mpIdeeViste().length,'idea','idee'),'btn ink full')}</div>`}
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
