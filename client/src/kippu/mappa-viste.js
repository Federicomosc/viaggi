/* La mappa, 6 · La pagina e le quattro viste. Ogni vista dice tre cose: i segnaposti, le linee, e che cosa c'è scritto nel pannello.
   Sopra una vista si può aprire un luogo (mp.scelto) o un foglio (mp.foglio: un percorso, un confronto…); chiudendolo si torna dov'eri */
let mpPagina=null,mpAtteso=0,mpOrologio=0;
const mpFraPoco=()=>{if(!mpAtteso)mpAtteso=setTimeout(()=>{mpAtteso=0;if(mpMappa&&nav==='map')mpAggiorna()},70)};
const mpCifre0=new Intl.NumberFormat('it-IT',{maximumFractionDigits:0}),mpCifre1=new Intl.NumberFormat('it-IT',{maximumFractionDigits:1});
const mpKm=n=>n<1?Math.max(10,Math.round(n*100)*10)+' m':(n<20?mpCifre1:mpCifre0).format(n)+' km';
const mpTitolo=(titolo,sotto,azioni='',prima='')=>`<div class="mp-titolo">${prima}<div class="mp-parole"><h2>${esc(titolo)}</h2><small>${sotto}</small></div>${azioni?'<div class="mp-azioni">'+azioni+'</div>':''}</div>`;
const mpTasto=(a,i,t,cls='')=>click(a,ico(i,18)+'<span>'+esc(t)+'</span>','mp-tasto '+cls);
const mpFila=(...b)=>'<div class="mp-fila">'+b.filter(Boolean).join('')+'</div>';
const mpSezione=(t,html,extra='')=>html?`<section class="mp-sezione">${t?`<div class="mp-capo"><h3>${esc(t)}</h3>${extra}</div>`:''}${html}</section>`:'';
const mpRiga=(a,prima,nome,sotto,dopo='',cls='')=>click(a,`${prima}<span class="rowtext"><b>${esc(nome)}</b>${sotto?'<small>'+sotto+'</small>':''}</span>${dopo}`,'mp-riga '+cls);
const mpNumero=(n,cls='')=>`<span class="mp-num ${cls}">${n}</span>`;
const mpIndietro=(testo='Indietro')=>ib('mpindietro','X',testo,'icon mp-chiudi');

// ---- La pagina: si costruisce una volta e resta viva. Kippu ridisegna tutto a ogni modifica, ma la mappa no
function mpCostruisci(){
 const p=document.createElement('div');p.className='mp';
 p.innerHTML=`<h1 class="mp-invisibile">Mappa</h1><div class="mp-mappa" id="geo" aria-label="Mappa interattiva"></div>
 <div class="mp-bordo" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Larghezza del pannello" aria-controls="mp-pannello" aria-valuemin="${MP_PAN[0]}" aria-valuemax="${MP_PAN[1]}"></div>${ib('mppannello','ChevronLeft','Nascondi il pannello','icon mp-linguetta',18)}
 <div class="mp-alto">${click('places',ico('Search',19)+'<span>Cerca un posto</span>','mp-cerca')}${ib('mpespandi','Maximize2','Espandi la mappa','icon mp-espandi',19)}<div class="mp-avviso" role="status"></div><p class="mp-invisibile mp-trovati" role="status"></p></div>
 <div class="mp-sopra"><div class="mp-crediti"></div>
 <div class="mp-lato"><button type="button" class="icon mp-bussola" data-do="mpnord" aria-label="Rimetti il nord in alto" title="Rimetti il nord in alto" hidden>${'<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l4 9H8z" fill="#e4452a"/><path d="M12 21l4-9H8z" fill="currentColor" opacity=".45"/></svg>'}</button>
 ${ib('mpfoglio:aspetto','Layers','Aspetto della mappa','icon mp-aspetto')}${ib('mpcasa','BedDouble','Torna in hotel','icon mp-casa')}${ib('mpdove','LocateFixed',MP_DOVE.spenta,'icon mp-dove')}</div></div>
 <section class="mp-pannello" id="mp-pannello" aria-label="Dettagli della mappa"><button type="button" class="mp-maniglia" data-do="mpaltezza" aria-label="Apri il pannello" aria-controls="mp-lista"><i></i><span aria-hidden="true"></span></button><nav class="mp-viste" aria-label="Sezioni della mappa"></nav><div class="mp-giorni"></div><div class="mp-testa"></div><div class="mp-corpo" id="mp-lista"></div></section>`;
 return p
}
// In viaggio, se oggi c'è qualcosa da raggiungere, si parte dalla giornata; prima e dopo, dal giro intero
function mpVistaIniziale(){const o=during();return o&&mpGiornata(o).voci.some(v=>!v.annullata&&v.b?.type!=='hotel')?'giorno':'viaggio'}
// La chiama kippu.js quando la pagina Mappa è sullo schermo
async function mpMostra(){
 const posto=$('#mp-posto');if(!posto)return;
 const nuova=!mpPagina;if(nuova)mpPagina=mpCostruisci();
 mp.versione++;document.documentElement.toggleAttribute('data-calmo',!!mpPreferenze().calmo);const vuole=vuoleMappa;vuoleMappa=null;
 if(mp.viaggio!==T.id){mpPulisci();Object.assign(mp,{viaggio:T.id,scelto:null,cerca:null,centro:null,capo:null,trovato:null,idee:null,camera:null,accetto:null,ventaglio:null,citta:'',qui:null,lasciata:null,altezza:1});if(!mp.chiesta){mp.vista=mpVistaIniziale();if(mp.vista==='giorno'&&!vuole)day=during()}}
 mp.chiesta=false;if(vuole){mpPulisci();Object.assign(mp,{vista:vuole,scelto:null,camera:null})}mp.giorno=day=boundDay(day);
 if(mp.trovaPoi){const l=mpSimile(mp.trovaPoi.nome,mp.trovaPoi.xy);if(l)mp.scelto=l.id;mp.trovaPoi=null}
 posto.replaceWith(mpPagina);
 if(nuova){mpGesti();mpBordo();mpAltezza(1,{anima:false,insegui:false})}mpDisponi();if(!mpSchede)void mpLeggiSchede().then(()=>mpVesti());
 for(const [sel,x,y] of mp.scorsi||[]){const e=mpPagina.querySelector(sel);e.scrollTop=y;e.scrollLeft=x}mp.scorsi=null;
 mpVive();mpAggiorna(false);
 const attende=si=>$('.mp-pannello').classList.toggle('attende',si);attende(!!mp.dopo);   // si sta aprendo uno strumento: non si fa vedere, né toccare, quello che c'è sotto
 const div=$('#geo');
 if(!mpMappa||mpCarta.nodo.parentNode!==div){await mpMonta(div);if(nav!=='map')return;if(!mpMappa){attende(false);const f=mp.dopo;mp.dopo=null;f?.();mp.dopo=null;return}}   // senza cartina il viaggio non si può rivedere: non resta in attesa
 mpAltezza(mp.altezza,{anima:false,insegui:false});
 mpAggiorna();void mpRiprendiPosizione();void mpLeggiPacchi();
 attende(false);const dopo=mp.dopo;mp.dopo=null;dopo?.()
}
// La pagina sta per rifarsi: gli elenchi restano al punto in cui erano
const mpFerma=()=>{if(mpPagina?.isConnected)mp.scorsi=['.mp-corpo','.mp-giorni'].map(s=>{const e=mpPagina.querySelector(s);return [s,e.scrollLeft,e.scrollTop]})};
// Passando al Programma si resta sul giorno che guardavi, o sul primo della città scelta
const mpGiornoGuardato=()=>mp.vista==='giorno'?mp.giorno:mpLuogo(mp.scelto)?.s?.start||day;
// Un orologio solo, e solo con la mappa davanti agli occhi
function mpVive(){
 clearInterval(mpOrologio);
 mpOrologio=setInterval(()=>{if(nav!=='map'){clearInterval(mpOrologio);return}if(document.hidden)return;mpOraVersione++;mpAggiorna()},30000)
}
document.addEventListener('visibilitychange',()=>{
 if(nav!=='map'||!mpMappa)return;
 if(document.hidden){if(mpIo.ascolto!=null&&!mp.registra){mpTurnoGPS++;navigator.geolocation.clearWatch(mpIo.ascolto);mpIo.ascolto=null}mpMappa.stop();mpFermaGiro()}
 else{mpOraVersione++;mpAggiorna();if(mpPreferenze().posizione&&mpIo.ascolto==null&&mpIo.stato!=='spenta'&&mpIo.stato!=='negata')mpAscoltaPosizione()}
});
function mpLascia(){
 // Il pannello, la posizione e lo schermo intero funzionano anche senza WebGL.
 mpFerma();mpRicordaCamera();
 if(!mp.registra){mpSpegniPosizione(false);mpIo.stato='spenta'}
 clearInterval(mpOrologio);clearTimeout(mpAtteso);mpAtteso=0;
 mpFermaGiro();mpLasciaFoto();mpLasciaImmagini();mpPiena(false);
 document.documentElement.removeAttribute('data-calmo');mpSmonta()
}
const mpVoceDi=()=>MP_PEZZI[mp.vista];
// Un foglio che si chiude, comunque succeda, si porta via le sue cose: il viaggio che si rivede, le zone, il punto scelto
// Un tocco sulla cartina accende la riga di quel posto, senza coprire la giornata
const mpRigheDi=id=>[...document.querySelectorAll('.mp-elenco.giorno [data-do="mpscegli:'+CSS.escape(id)+'"]')];
const mpAccendi=()=>{for(const e of document.querySelectorAll('.mp-elenco.giorno>.accesa'))e.classList.remove('accesa');if(mp.acceso)mpRigheDi(mp.acceso).forEach(e=>e.classList.add('accesa'))};
function mpMostraRiga(id){
 mp.acceso=id;mpAccendi();mpDisegnaSegni();
 if(!mpLargo())mpAltezza(1);
 const c=$('.mp-corpo'),r=mpRigheDi(id)[0],alto=mpLargo()||mpFianco()?c.clientHeight:c.clientHeight-(mpMisure.livelli[2]-mpMisure.livelli[1]);
 c.scrollTo({top:r.offsetTop-c.offsetTop-Math.max(0,(alto-r.offsetHeight)/2),behavior:reduced()?'instant':'smooth'})
}
function mpPulisci(){mp.acceso=null;mp.foglio?.chiudi?.();Object.assign(mp,{foglio:null,zona:null,punto:null})}
// Dentro `disegnando` i conti che valgono per tutta la pagina (dove sei, i fusi) si fanno una volta, non una per riga
const mpAggiorna=(segni=true)=>disegnando(()=>mpRiscrivi(segni));
function mpRiscrivi(segni){
 const p=$('.mp');if(!p)return;
 if(mpGesto||performance.now()-mpDito<1500)return mpFraPoco();   // col dito sul pannello non si riscrive niente: il tocco andrebbe perso
 if(mp.scelto&&!mpLuogo(mp.scelto))mp.scelto=null;
 p.dataset.vista=mp.vista;p.dataset.foglio=mp.foglio?.tipo||'';p.toggleAttribute('data-scelto',!!mp.scelto);p.dataset.testo=mpPreferenze().testo;
 p.toggleAttribute('data-nomi',!!mpPreferenze().nomi);p.toggleAttribute('data-numeri',!!mpPreferenze().numeri);
 mpDisponi();const era=postoBiglietto($('.mp-vista.on'));if(mpScrivi('.mp-viste',mpVisteHTML()))scivola(era,$('.mp-vista.on'));
 const centra=mpAggiornaGiorni();
 const foglio=mp.foglio&&MP_FOGLI[mp.foglio.tipo],chi=foglio?foglio(mp.foglio):mp.scelto?mpScheda(mpLuogo(mp.scelto)):mpVoceDi()();
 mpScrivi('.mp-testa',chi.testa);mpScrivi('.mp-corpo',chi.corpo);mpAccendi();
 $('.mp-casa').hidden=!during()||!mpCasa();
 if(centra)mpCentraGiorno();
 const prima=mpMisure.livelli[mp.altezza];
 if(!mpLargo()){
  const alto=mpMisura().livelli[mp.altezza];
  if(alto!==prima&&!mpTirata)mpPosa(alto,reduced()?0:180);
  mpDisponiTasti(mpAltoPannello())
 }
 if(segni&&mpMappa){mpDisegna();void mpCambiaStile()}
 if(mp.vista==='giorno'&&mpMappa&&mp.stradeDi!==mp.giorno+mp.versione){mp.stradeDi=mp.giorno+mp.versione;void mpStradeDel(mp.giorno)}
 if(mp.vista==='viaggio'&&mpMappa&&mp.stradeDi!=='v'+mp.versione){mp.stradeDi='v'+mp.versione;void mpStradeViaggio()}
 if(mpOggiDavanti()&&mpMappa)mpRottaViva();
 mpVesti();void mpCaricaFoto()
}
const mpVisteHTML=()=>Object.entries(MP_VISTE).map(([k,[n,,d]])=>click('mpvista:'+k,n,'mp-vista'+(k===mp.vista?' on':''),'aria-label="'+n+': '+d+'"'+(k===mp.vista?' aria-current="true"':''))).join('');
// Il GPS è preciso solo quando serve: seguendoti, o guardando la giornata di oggi
const mpPosizioneFine=()=>{if(mpIo.ascolto!=null&&mpIo.fine!==mpServeFine())mpAscoltaPosizione()};
// Cambiare vista: la camera va dove serve, il resto resta com'è
function mpVista(v,{inquadra=true}={}){
 if(v==='esplora'&&mp.vista!==v){const c=mpCentro();if(mp.sugg&&validXY(c)&&distance(c,mp.sugg.xy)>2)mp.sugg=null}   // si entra guardando un'altra zona
 mpPulisci();Object.assign(mp,{vista:v,scelto:null,ventaglio:null,verso:null});if(v!=='esplora')mp.cerca=null;if(v!=='idee')mp.citta='';
 $('.mp-corpo').scrollTop=0;mpAltezza(v==='esplora'||v==='idee'?Math.max(mp.altezza,1):mp.altezza,{insegui:false});
 mpAggiorna();if(inquadra)mpInquadraVista();
 mpPosizioneFine()
}
function mpInquadraVista(anima=true,ms){
 if(!mpMappa)return;if(anima)mp.mossa=false;const t=anima?ms||(mp.vista==='giorno'?400:600):0;
 if(!anima&&mp.camera&&!mpCarta.piccola&&mp.camera.k===mpDoveGuardo())return mpMappa.jumpTo(mp.camera.c);   // tornando dalle altre pagine, dov'eri
 let punti=[],max=15;
 if(mpCarta.piccola||mp.vista==='giorno'){
  const d=mpCarta.piccola?day:mp.giorno,g=mpGiornata(d);
  punti=[g.partenza?.vago?null:g.partenza?.xy,...g.voci.filter(v=>!v.annullata&&!(v.vago&&!v.mezzo)).flatMap(v=>[v.xy,v.arrivo]),g.rientro?.vago?null:g.rientro?.xy];
  if(!punti.some(validXY)){const c=stopXY(cityAt(d));return validXY(c)?mpVai(c,10.5,t):mpInquadra(mpCitta().map(c=>c.xy),{ms:t,max:9})}
 }else if(mp.vista==='idee'){punti=mpIdeeViste().map(l=>l.xy);max=14}
 else if(mp.vista==='esplora'&&mpSegue()){const c=mpCentro();if(validXY(c))mpVai(c,Math.max(14.8,mpMappa.getZoom()),t);return}
 else if(mp.vista==='esplora'&&(mp.cerca?mpTrovatiVisti():mpSuggeritiVisti()).length)punti=(mp.cerca?mpTrovatiVisti():mpSuggeritiVisti()).slice(0,25).map(l=>l.xy);
 else if(mp.vista==='esplora'){const c=mpCentro();if(validXY(c))return mpVai(c,Math.max(13.5,mpMappa.getZoom()),t);return}
 if(!punti.some(validXY)){punti=T.stops.length?mpCitta().map(c=>c.xy):mpCollegamenti().flatMap(c=>[c.da.xy,c.a.xy]);max=9.1}   // sotto 9.5 si vedono le città numerate, non i singoli posti
 if(!mpInquadra(punti,{ms:t,max})&&geo(T.name))mpVai(geo(T.name),5,t)
}
const mpDoveGuardo=()=>[T.id,T.piano,mp.vista,mp.vista==='giorno'?mp.giorno:'',mp.scelto].join();
const mpCameraOra=()=>{if(!mpMappa||mpVola())return {};mp.mossa=false;return {dove:mpDoveGuardo(),camera:{center:mpMappa.getCenter(),zoom:mpMappa.getZoom(),bearing:mpMappa.getBearing(),pitch:mpMappa.getPitch(),padding:mpMappa.getPadding()}}};
const mpRicordaCamera=()=>{if(mpMappa&&mpCarta&&!mpCarta.piccola)mp.camera={k:mpDoveGuardo(),c:{center:mpMappa.getCenter(),zoom:mpMappa.getZoom(),bearing:mpMappa.getBearing(),pitch:mpMappa.getPitch()}}};

// ---- Scegliere un luogo, e tornare indietro
function mpScegli(id,{vola=true,altezza=1,centra=false}={}){
 const l=mpLuogo(id);if(!l)return;
 if(l.nota)return mpNotaForm(l);
 if(!mp.scelto&&!mp.foglio)mp.prima={altezza:mp.altezza,su:$('.mp-corpo')?.scrollTop||0,fuoco:mpFuocoOra(),...mpCameraOra()};
 mpPulisci();mp.scelto=id;mp.copertina=mpRisparmio()!=='mai'&&mpFotoDi(l)!==null;if(l.tipo!=='citta')mpChiediFoto(l,()=>mp.scelto===id,true);if(mp.ventaglio&&!mp.ventaglio.ids.includes(id))mp.ventaglio=null;
 $('.mp-corpo').scrollTop=0;
 mpAggiorna();mpAltezza(Math.max(1,Math.min(altezza,mp.altezza===2?1:mp.altezza)),{insegui:false});
 if(vola&&l.xy&&mpMappa){
  // Una città si avvicina; un posto già in vista resta dov'è
  if(l.tipo==='citta')mpVai(l.xy,Math.max(mpMappa.getZoom(),8.6),700);
  else{const z=mpMappa.getZoom();z<12||centra||mpVola()?mpVai(l.xy,Math.max(z,14),600):mpTieniInVista(380)}   // se la cartina sta andando altrove, il posto che si vede ora fra un attimo non c'è più
 }
 mpFuocoTitolo()
}
// Chi usa la tastiera o ascolta lo schermo: aprendo una scheda si va al suo titolo, chiudendola si torna da dove si era partiti
const mpFuocoOra=()=>{const e=document.activeElement;return e?.dataset?.do||(e?.classList?.contains('mp-segno')?[...mpNodi].find(([,n])=>n.el===e)?.[0]:'')||''};
function mpFuocoTitolo(){const h=$('.mp-testa h2');if(!h||document.querySelector('dialog[open]'))return;h.tabIndex=-1;h.focus({preventScroll:true})}
const mpFuocoTorna=k=>{if(!k)return;const e=document.querySelector('.mp [data-do="'+CSS.escape(k)+'"]')||mpNodi.get(k)?.el;e?.focus({preventScroll:true})};
function mpDeseleziona(){
 const era=mp.scelto||mp.foglio;mpPulisci();Object.assign(mp,{scelto:null,ventaglio:null});
 if(!era)return false;
 const p=mp.prima;mp.prima=null;mpAggiorna();if(p){mpAltezza(p.altezza,{insegui:false});$('.mp-corpo').scrollTop=p.su;mpFuocoTorna(p.fuoco)}
 return true
}
function mpToccoVuoto(){
 if(mp.acceso){mp.acceso=null;mpAccendi();mpDisegnaSegni();return}
 mpDeseleziona();if(!mpLargo())mpAltezza(0,{insegui:false})
}
// I vicini di scheda, nell'ordine della vista: si passa dall'uno all'altro di lato
const mpInFila=()=>{
 if(mp.vista==='giorno')return [...new Set(mpGiornata(mp.giorno).voci.filter(v=>v.luogo&&!v.annullata).map(v=>v.luogo.id))];
 if(mp.vista==='idee')return mpIdeeViste().map(l=>l.id);
 if(mp.vista==='esplora')return (mp.cerca?mpTrovatiVisti():mpSuggeritiVisti()).map(l=>l.id);
 return mpLuogo(mp.scelto)?.tipo==='citta'?T.stops.map(s=>'s'+s.id):[]
};
const mpPuoCambiare=()=>!mp.foglio&&(mp.scelto?mpInFila().length>1:mp.vista==='giorno'&&T.start!==T.end);
function mpCambiaScheda(verso){
 const testa=$('.mp-testa');
 if(mp.scelto){const f=mpInFila(),i=f.indexOf(mp.scelto),dopo=f[(i+verso+f.length)%f.length];if(!dopo)return;mpScegli(dopo)}
 else if(mp.vista==='giorno'){const d=plus(mp.giorno,verso);if(!withinTrip(d))return;mpGiornoVai(d)}
 if(!reduced())testa.animate([{transform:`translate3d(${verso*42}px,0,0)`,opacity:.2},{transform:'none',opacity:1}],{duration:230,easing:'cubic-bezier(.22,.9,.32,1)'})
}
function mpGiornoVai(d,{ms=400}={}){
 if(!withinTrip(d))return;
 const cambia=d!==mp.giorno||mp.vista!=='giorno';
 mp.giorno=day=d;month=d.slice(0,7);rememberedDates.set(vistaMia(),d);
 if(mp.vista!=='giorno')return mpVista('giorno');
 mpPulisci();Object.assign(mp,{scelto:null,ventaglio:null});if(cambia)mp.centro=null;
 if(cambia)$('.mp-corpo').scrollTop=0;
 mpAggiorna();if(cambia){mpInquadraVista(true,ms);mpPosizioneFine()}
}
// Se cambia solo il giorno scelto, i pulsanti restano al loro posto anche sotto il dito.
function mpAggiornaGiorni(){
 const barra=$('.mp-giorni');
 if(mp.vista==='esplora'&&!mp.foglio){if(mpScrivi(barra,mpCategorieHTML()))mpMostraCategoria();return false}
 if(mp.vista!=='giorno'||mp.foglio){mpScrivi(barra,'');return false}
 // Le strade che arrivano sono del giorno che guardi: si ricontano i suoi guai, non quelli di tutto il viaggio
 const oggi=during(),cache=mpUnaVolta('barraGiorni',()=>({guai:new Map()})),guaio=mpSegnali(mp.giorno).errori.length>0;
 if(cache.oggi!==oggi||cache.guai.get(mp.giorno)!==guaio){
  cache.guai.set(mp.giorno,guaio);cache.oggi=oggi;cache.html=mpGiorniHTML(oggi,cache.guai)
 }
 mpPuntini(cache);
 const nuova=mpScrivi(barra,cache.html),prima=barra.querySelector('.on'),ora=barra.querySelector('[data-do="mpgiorno:'+mp.giorno+'"]');
 if(!nuova&&prima===ora)return;
 const era=nuova?null:postoBiglietto(prima);
 prima?.classList.remove('on');prima?.removeAttribute('aria-current');
 ora?.classList.add('on');ora?.setAttribute('aria-current','date');scivola(era,ora);
 return true
}
// I puntini «da controllare» degli altri giorni costano: si contano pochi per volta quando l'app è ferma, e la striscia si riscrive una volta sola
function mpPuntini(cache){
 if(cache.conto||days().every(d=>cache.guai.has(d)))return;
 cache.conto=(window.requestIdleCallback??setTimeout)(()=>{
  cache.conto=0;if(mpUnaVolta('barraGiorni',()=>cache)!==cache||nav!=='map')return;
  disegnando(()=>{unaVolta('indiceAgenda',indiceAgenda);const fine=performance.now()+8;for(const d of days()){if(!cache.guai.has(d))cache.guai.set(d,mpSegnali(d).errori.length>0);if(performance.now()>fine)break}});
  if(!days().every(d=>cache.guai.has(d)))return mpPuntini(cache);
  cache.html=mpGiorniHTML(cache.oggi,cache.guai);mpAggiornaGiorni()
 })
}
function mpGiorniHTML(oggi,conto){
 return days().map(d=>{
  const g=mpGiornata(d),guai=conto.get(d);
  return click('mpgiorno:'+d,`<small>${fmt(d,{weekday:'short'})}</small><b>${Number(d.slice(-2))}</b><i>${guai?'<u class="guaio"></u>':''}</i>`,'mp-giorno'+(d===oggi?' oggi':''),'aria-label="'+esc(long(d)+(d===oggi?', oggi':'')+', '+mpPlurale(g.voci.length,'cosa in programma','cose in programma')+(guai?', da controllare':''))+'"')
 }).join('')
}
function mpCentraGiorno(){
 const s=$('.mp-giorni'),e=s?.querySelector('.on');if(!e)return;
 const a=e.offsetLeft-s.offsetLeft-(s.clientWidth-e.offsetWidth)/2;
 if(mp.centrato&&!reduced())s.scrollTo({left:a,behavior:'smooth'});else s.scrollLeft=a;mp.centrato=true
}

// ---- I segnaposti di ogni vista
const mpSegnoDi=(l,altro={})=>{
 const primo=l.attivita[0],prossimo=l.libri[0];
 return {id:l.id,xy:l.xy,nome:l.nome,tipo:l.tipo,icona:l.attivita.length&&l.tipo==='attivita'?acts[primo.kind]?.[0]||'MapPin':MP_ICONE[l.tipo],vago:l.vago&&!l.capo,capo:!!l.capo,peso:l.tipo==='hotel'?6:l.libri.length?5:l.attivita.length?4:2,solo:l.tipo==='hotel'&&!l.vago,stato:l.visitato&&l.attivita.length?'fatta':'',biglietto:l.libri.some(b=>isBooked(b)&&b.type!=='hotel')&&!l.capo,da:prossimo,...altro}
};
const mpPrecedenza=['adesso','prossima','conflitto','futura','facoltativa','fatta'];
// La lista e la cartina leggono gli stessi numeri, anche quando due visite hanno lo stesso luogo.
const mpSegniGiorno=d=>unaVolta('segniGiorno:'+d,()=>mpCalcolaSegniGiorno(d));
function mpCalcolaSegniGiorno(d){
 const g=mpGiornata(d),{stati,conflitto}=mpStati(d),out=new Map(),numeri=mpNumeriProposti(),strade=[];let n=0;
 for(const v of g.voci){
  if(!v.luogo?.xy||v.annullata||v.vago&&!v.mezzo&&v.b?.type!=='hotel')continue;
  let s=stati.get(v.id);if(conflitto.has(v.id)&&s!=='fatta')s='conflitto';
  const casa=v.b?.type==='hotel'&&v.r.booking,id=v.luogo.id;
  if(mpVia(v)){strade.push([v,s]);continue}
  if(!casa&&mpInCasa(g,v))continue;
  if(!casa&&!v.mezzo)n++;
  const gia=out.get(id);
  if(gia){if(mpPrecedenza.indexOf(s)<mpPrecedenza.indexOf(gia.stato))gia.stato=s;continue}
  out.set(id,mpSegnoDi(v.luogo,{coloreTappa:v.r.kind==='shop'?'acquisti':mpGenere(v)==='pasto'?'pasto':'',stato:s,testo:casa||v.mezzo?null:numeri?.get(v.id)||n,icona:casa?'BedDouble':v.mezzo?types[v.b.type][0]:undefined,peso:casa?6:50-n,solo:casa&&!v.vago}));
  if(v.mezzo&&v.arrivo&&!v.soloArrivo){const l=mpLuoghi().get('g-'+slugV(v.a.sigla||v.b.type+'-'+v.a.nome));if(l?.xy&&!out.has(l.id))out.set(l.id,mpSegnoDi(l,{stato:s,icona:types[v.b.type][0],peso:3}))}
 }
 // Dove porta una strada c'è già il posto dove si va: il suo segno, senza numero, serve solo se lì non c'è altro
 for(const [v,s] of strade)if(![...out.values(),g.partenza,g.rientro].some(o=>o?.xy&&distance(o.xy,v.xy)<.1))out.set(v.luogo.id,mpSegnoDi(v.luogo,{stato:s,icona:v.x.icona,peso:3}));
 for(const c of [g.partenza,g.rientro])if(c?.xy&&c.luogo&&!out.has(c.luogo.id))out.set(c.luogo.id,mpSegnoDi(c.luogo,{peso:6,solo:!c.vago&&!numeri,stato:''}));
 // Si cambia albergo: i due hanno la stessa icona, allora si dice quale è quale
 if(g.partenza?.luogo&&g.rientro?.luogo&&g.partenza.luogo!==g.rientro.luogo)for(const [c,nome] of [[g.partenza,'Partenza'],[g.rientro,'Arrivo']]){const s=out.get(c.luogo.id);if(s?.tipo==='hotel')Object.assign(s,{detto:nome+' · '+s.nome,nome,capoGiorno:true})}
 // Davanti quello che conta adesso: una cosa finita non deve coprire la prossima
 for(const s of out.values())if(s.stato==='prossima'||s.stato==='adesso')s.peso=95;else if(s.stato==='fatta'&&s.tipo!=='hotel')s.peso=1;
 return [...out.values()]
}
const mpSegniNote=()=>mpNote().filter(n=>n.xy).map(n=>({id:n.id,xy:n.xy,nome:n.testo.slice(0,40),tipo:'nota',icona:'PenLine',peso:1}));
function mpSegni(fascia){
 if(mpCarta.piccola)return mpSegniGiorno(day);
 const v=mp.vista,luoghi=[...mpLuoghi().values()].filter(l=>l.xy&&!(l.vago&&['biglietto','prenotazione'].includes(l.tipo))),scelto=mp.scelto&&mpLuogo(mp.scelto),out=[];
 if(v==='giorno'){
  // Oltre le dodici tappe non c'è posto per scostarle tutte: restano col loro numero le prossime otto, le altre si raggruppano
  const l=mpSegniGiorno(mp.giorno),tappe=l.filter(s=>s.testo!=null),n=tappe.length,ora=tappe.findIndex(s=>s.stato==='adesso'||s.stato==='prossima'),da=Math.max(0,Math.min(ora,n-8)),vicine=new Set(n>12?tappe.slice(da,da+8):tappe);
  out.push(...l.map(s=>({...s,sparso:vicine.has(s)})),...mpSegniNote().filter(n=>fascia==='vicino'))
 }else if(v==='esplora'){
  out.push(...((mp.cerca||mp.sugg)?.segue?mpInEvidenza():mp.cerca?mpTrovatiVisti():mpSuggeritiVisti()).map((l,i)=>({id:l.id,xy:l.xy,nome:l.muto?'':l.nome,detto:l.nome,tipo:'trovato',icona:l.icona,peso:40-i-(l.muto?30:0),stato:l.visitato?'fatta':''})));
  const g=mpGiornata(mp.giorno);out.push(...luoghi.filter(l=>l.tipo==='hotel'&&!l.vago||g.voci.some(v=>v.luogo===l&&!v.vago)).map(l=>mpSegnoDi(l,{spento:true,mostra:true,peso:l.tipo==='hotel'?6:1})))
 }else if(v==='idee'){
  out.push(...mpIdeeViste().map(l=>{const cuore=mpPreferito(l),forte=cuore||mpIdea(l.idee[0]).p==='imperdibile';return mpSegnoDi(l,{tipo:'idea',icona:cuore?'Heart':'Bookmark',stato:'',vago:l.vago,imperdibile:forte,peso:forte?9:{interessante:6}[mpIdea(l.idee[0]).p]||3,colore:forte?'var(--mp-forte)':''})}));
  if(fascia!=='lontano')out.push(...luoghi.filter(l=>l.tipo==='hotel'&&!l.vago).map(l=>mpSegnoDi(l,{spento:true})))
 }else{
  // Viaggio: da lontano le città, da vicino i posti
  const citta=mpCitta().filter(c=>c.xy);
  const buoni=luoghi.filter(l=>l.attivita.length||l.libri.length);
  if(fascia==='lontano'){
   out.push(...citta.map(c=>({id:'s'+c.s.id,xy:c.xy,nome:c.s.city,tipo:'citta',testo:c.n+1,peso:100+diff(c.s.start,c.s.end),solo:citta.length<11,colore:stopInk(c.s),stato:c.s.end<oggiLi()||c.s.visited?'fatta':'' })));
   // Aeroporti e stazioni da soli: quelli già in una tappa non servono, dice tutto la tappa
   out.push(...buoni.filter(l=>l.capo&&!citta.some(c=>distance(c.xy,l.xy)<70)).map(l=>mpSegnoDi(l,{peso:3,stato:''})));
   // Di un volo che esce dallo schermo resta l'aeroporto, con scritto da dove arriva o dove va
   for(const c of mpCollegamenti().filter(c=>c.tipo==='volo'&&c.b))for(const [qui,altro,parola] of [[c.da,c.a,'Volo per '],[c.a,c.da,'Volo da ']]){const l=mpLuoghi().get('g-'+slugV(qui.sigla||c.b.type+'-'+qui.nome));if(l?.xy&&!out.some(s=>s.id===l.id)&&citta.some(c=>distance(c.xy,l.xy)<=70))out.push(mpSegnoDi(l,{nome:parola+altro.nome,peso:3,stato:'',cede:true}))}
  }else{
   out.push(...buoni.filter(l=>!l.vago||l.capo||l.tipo==='hotel').map(l=>mpSegnoDi(l)));
   out.push(...citta.filter(c=>!buoni.some(l=>distance(l.xy,c.xy)<25)).map(c=>({id:'s'+c.s.id,xy:c.xy,nome:c.s.city,tipo:'citta',testo:c.n+1,peso:100,colore:stopInk(c.s)})))
  }
  if(fascia!=='lontano')out.push(...mpSegniNote())
 }
 if(scelto?.xy&&!out.some(s=>s.id===scelto.id))out.push(scelto.tipo==='citta'?{id:scelto.id,xy:scelto.xy,nome:scelto.nome,tipo:'citta',testo:scelto.n+1,peso:200,colore:stopInk(scelto.s)}:mpSegnoDi(scelto,{solo:true,icona:scelto.icona||MP_ICONE[scelto.tipo]}));
 if(mp.punto)out.push({id:'punto',xy:mp.punto.xy,nome:mp.punto.nome||'Punto scelto',tipo:'trovato',icona:'MapPin',solo:true,peso:99});
 return out
}
function mpLinee(){
 if(!mpMappa)return [];
 const k=[T.id,mp.versione,mpStradeVersione,mpOraVersione,mpCarta.piccola,mp.vista,mp.vista==='viaggio'?mpVoliInVista():'',mpCarta.piccola?day:mp.giorno,mp.scelto,mp.foglio?.tipo,mp.foglio?.k,mp.foglio?.mezzo,mp.foglio?.via,mp.foglio?.scelta].join('|');
 if(mpLinee.k===k)return mpLinee.l;mpLinee.k=k;return mpLinee.l=mpFaiLinee()
}
// Un volo si disegna solo se si vedono tutti e due i capi, o se l'hai scelto: una riga rossa che esce dallo schermo non dice niente
const mpVoliInVista=()=>{if(!mpMappa)return '';const b=mpMappa.getBounds(),z=mpMappa.getZoom();return mpCollegamenti().filter(c=>c.tipo==='volo'&&(z<2.2||[c.da.xy,c.a.xy].every(p=>b.contains(lngLat(p))))).map(c=>c.k).join()};
function mpFaiLinee(){
 const f=mp.foglio;
 if(!mpCarta.piccola){
  if(f?.tipo==='percorso'){
   const s=mpStradaPronta(f.da.xy,f.a.xy,f.mezzo),tutte=[s,...(s?.altre||[])],via=tutte[f.via||0]?f.via||0:0,capi={tipo:MP_DISEGNO[f.mezzo],da:f.da.xy,a:f.a.xy};
   return [...tutte.map((x,i)=>({...capi,k:f.k+i,linea:x?.linea,spenta:true})).filter((_,i)=>i!==via),{...capi,k:f.k,linea:tutte[via]?.linea,stima:!tutte[via]?.linea,scelta:true}]
  }
  if(f?.linee)return f.linee();
  if(mp.vista==='esplora'||mp.vista==='idee')return [];
  if(mp.vista==='viaggio'){
   const oggi=oggiLi(),voli=mpVoliInVista().split(',');
   return mpCollegamenti().filter(c=>c.tipo!=='volo'||voli.includes(c.k)||f?.tipo==='tratta'&&f.k===c.k).map(c=>({k:c.k,tipo:c.tipo,da:c.da.xy,a:c.a.xy,linea:c.tipo==='auto'?mpStradaPronta(c.da.xy,c.a.xy,'Auto o taxi')?.linea:null,stima:c.tipo==='treno'||c.tipo==='traghetto'||c.tipo==='auto'&&!mpStradaPronta(c.da.xy,c.a.xy,'Auto o taxi'),spenta:f?.tipo==='tratta'&&f.k!==c.k,nomi:c.da.nome+' – '+c.a.nome,manca:c.manca,fatta:!!c.b&&c.b.end<oggi,scelta:f?.tipo==='tratta'&&f.k===c.k}))
  }
 }
 const d=mpCarta.piccola?day:mp.giorno,{stati}=mpStati(d);
 return mpTratti(d).map(t=>{
  if(t.libro)return {k:t.k,tipo:MP_DISEGNO[t.libro.type],da:t.da.xy,a:t.a.xy,fatta:stati.get(t.v.id)==='fatta',stima:t.libro.type!=='flight',apri:'mpscegli:'+(t.v.luogo?.id||'')};
  const s=mpStradaPronta(t.da.xy,t.a.xy,t.mezzo);
  // Scelto un posto, si accende la strada che ci arriva
  const sua=mp.scelto&&t.v?.luogo?.id===mp.scelto;
  return {k:t.k,tipo:MP_DISEGNO[t.mezzo]||'auto',da:t.da.xy,a:t.a.xy,linea:s?.linea,stima:!s?.linea,dice:mpCarta.piccola||sua?inOre(s?s.min:mpStima(t.mezzo,t.da.xy,t.a.xy)):'',fatta:t.v&&stati.get(t.v.id)==='fatta',apri:'mptratto:'+t.k,scelta:sua,spenta:!mpCarta.piccola&&!sua&&(!!mpLuogo(mp.scelto)?.xy||t.rientro||t.da.id==='casa'),giro:!mpCarta.piccola&&!sua}
 })
}

