/* La mappa, 5 · La pagina e le sei viste. Ogni vista dice tre cose: i segnaposti, le linee, e che cosa c'è scritto nel pannello.
   Sopra una vista si può aprire un luogo (mp.scelto) o un foglio (mp.foglio: un percorso, un confronto…); chiudendolo si torna dov'eri */
let mpPagina=null,mpAtteso=0,mpOrologio=0;
const mpFraPoco=()=>{if(!mpAtteso)mpAtteso=setTimeout(()=>{mpAtteso=0;if(mpMappa&&nav==='map')mpAggiorna()},70)};
const mpPlurale=(n,uno,tanti)=>n+' '+(n===1?uno:tanti);
const mpKm=n=>n<1?Math.max(10,Math.round(n*100)*10)+' m':n.toLocaleString('it-IT',{maximumFractionDigits:n<20?1:0})+' km';
const mpTitolo=(titolo,sotto,azioni='',prima='')=>`<div class="mp-titolo">${prima}<div class="mp-parole"><h2>${esc(titolo)}</h2><small>${sotto}</small></div>${azioni?'<div class="mp-azioni">'+azioni+'</div>':''}</div>`;
const mpTasto=(a,i,t,cls='')=>click(a,ico(i,18)+'<span>'+esc(t)+'</span>','mp-tasto '+cls);
const mpFila=(...b)=>'<div class="mp-fila">'+b.filter(Boolean).join('')+'</div>';
const mpSezione=(t,html,extra='')=>html?`<section class="mp-sezione"><div class="mp-capo"><h3>${esc(t)}</h3>${extra}</div>${html}</section>`:'';
const mpRiga=(a,prima,nome,sotto,dopo='',cls='')=>click(a,`${prima}<span class="rowtext"><b>${esc(nome)}</b>${sotto?'<small>'+sotto+'</small>':''}</span>${dopo}`,'mp-riga '+cls);
const mpNumero=(n,cls='')=>`<span class="mp-num ${cls}">${n}</span>`;
const mpIndietro=(testo='Indietro')=>ib('mpindietro','X',testo,'icon mp-chiudi');

// ---- La pagina: si costruisce una volta e resta viva. Kippu ridisegna tutto a ogni modifica, ma la mappa no
function mpCostruisci(){
 const p=document.createElement('div');p.className='mp';
 p.innerHTML=`<div class="mp-mappa" id="geo" aria-label="Mappa interattiva"></div>
 <div class="mp-alto">${click('places',ico('Search',19)+'<span>Cerca un posto</span>','mp-cerca')}<div class="mp-avviso" role="status"></div></div>
 <div class="mp-sopra"><div class="mp-sinistra"><nav class="mp-viste" aria-label="Che cosa mostra la mappa"></nav></div>
 <div class="mp-lato"><button type="button" class="icon mp-bussola" data-do="mpnord" aria-label="Rimetti il nord in alto" title="Rimetti il nord in alto" hidden>${'<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l4 9H8z" fill="#e4452a"/><path d="M12 21l4-9H8z" fill="currentColor" opacity=".45"/></svg>'}</button>
 ${btn('mptre','3D','','icon mp-tre')}${ib('mpcasa','BedDouble','Torna in hotel','icon mp-casa')}${ib('mpdove','LocateFixed',MP_DOVE.spenta,'icon mp-dove')}</div></div>
 <section class="mp-pannello" aria-label="Dettagli della mappa"><button type="button" class="mp-maniglia" data-do="mpaltezza" aria-label="Apri il pannello"><i></i></button><div class="mp-giorni"></div><div class="mp-testa"></div><div class="mp-corpo"></div></section>`;
 return p
}
// La chiama kippu.js quando la pagina Mappa è sullo schermo
async function mpMostra(){
 const posto=$('#mp-posto');if(!posto)return;
 const nuova=!mpPagina;if(nuova)mpPagina=mpCostruisci();
 mp.versione++;const vuole=vuoleMappa;vuoleMappa=null;
 if(mp.viaggio!==T.id){mpPulisci();Object.assign(mp,{viaggio:T.id,scelto:null,cerca:null,centro:null,capo:null,trovato:null,idee:null,camera:null,accetto:null,ventaglio:null,citta:'',qui:null,lasciata:null,altezza:1});if(!mp.chiesta)mp.vista=during()?'adesso':'viaggio'}
 mp.chiesta=false;if(vuole){mpPulisci();Object.assign(mp,{vista:vuole,scelto:null,camera:null})}mp.giorno=day=boundDay(day);
 if(mp.trovaPoi){const l=mpSimile(mp.trovaPoi.nome,mp.trovaPoi.xy);if(l)mp.scelto=l.id;mp.trovaPoi=null}
 posto.replaceWith(mpPagina);
 if(nuova){mpGesti();mpAltezza(1,{anima:false,insegui:false})}
 for(const [sel,x,y] of mp.scorsi||[]){const e=mpPagina.querySelector(sel);e.scrollTop=y;e.scrollLeft=x}mp.scorsi=null;
 mpVive();mpAggiorna(false);
 const div=$('#geo');
 if(!mpMappa||mpCarta.nodo.parentNode!==div){await mpMonta(div);if(nav!=='map')return;if(!mpMappa){const f=mp.dopo;mp.dopo=null;if(f!==mpRiproduci)f?.();return}}
 mpAltezza(mp.altezza,{anima:false,insegui:false});
 mpAggiorna();void mpRiprendiPosizione();void mpLeggiPacchi();
 const dopo=mp.dopo;mp.dopo=null;dopo?.()
}
// La pagina sta per rifarsi: gli elenchi restano al punto in cui erano
const mpFerma=()=>{if(mpPagina?.isConnected)mp.scorsi=['.mp-corpo','.mp-giorni'].map(s=>{const e=mpPagina.querySelector(s);return [s,e.scrollLeft,e.scrollTop]})};
// Passando al Programma si resta sul giorno che guardavi, o sul primo della città scelta
const mpGiornoGuardato=()=>mp.vista==='giorno'?mp.giorno:mp.vista==='adesso'?during()||mp.giorno:mpLuogo(mp.scelto)?.s?.start||day;
// Un orologio solo, e solo con la mappa davanti agli occhi
function mpVive(){
 clearInterval(mpOrologio);
 mpOrologio=setInterval(()=>{if(nav!=='map'){clearInterval(mpOrologio);return}if(document.hidden)return;mpOraVersione++;mpAggiorna()},30000)
}
document.addEventListener('visibilitychange',()=>{
 if(nav!=='map'||!mpMappa)return;
 if(document.hidden){if(mpIo.ascolto!=null&&!mp.registra){navigator.geolocation.clearWatch(mpIo.ascolto);mpIo.ascolto=null}mpMappa.stop();mpFermaGiro()}
 else{mpOraVersione++;mpAggiorna();if(mpPreferenze().posizione&&mpIo.ascolto==null&&mpIo.stato!=='spenta'&&mpIo.stato!=='negata')mpAscoltaPosizione()}
});
function mpLascia(){
 mpFerma();if(!mpMappa)return;mpRicordaCamera();if(!mp.registra)mpSpegniPosizione(false);if(mpIo.stato!=='spenta'&&!mp.registra)mpIo.stato='spenta';clearInterval(mpOrologio);mpFermaGiro();mpLasciaFoto();mpSmonta()
}
const mpVoceDi=()=>MP_PEZZI[mp.vista];
// Un foglio che si chiude, comunque succeda, si porta via le sue cose: il viaggio che si rivede, le zone, il punto scelto
function mpPulisci(){mp.foglio?.chiudi?.();Object.assign(mp,{foglio:null,zona:null,punto:null})}
function mpAggiorna(segni=true){
 const p=$('.mp');if(!p)return;
 if(mpGesto||performance.now()-mpDito<1500)return mpFraPoco();   // col dito sul pannello non si riscrive niente: il tocco andrebbe perso
 if(mp.scelto&&!mpLuogo(mp.scelto))mp.scelto=null;
 p.dataset.vista=mp.vista;p.dataset.foglio=mp.foglio?.tipo||'';
 mpScrivi('.mp-viste',mpVisteHTML());
 const giorni=mp.vista==='giorno'&&!mp.foglio?mpGiorniHTML():'';if(mpScrivi('.mp-giorni',giorni)&&giorni)mpCentraGiorno();
 const foglio=mp.foglio&&MP_FOGLI[mp.foglio.tipo],chi=foglio?foglio(mp.foglio):mp.scelto?mpScheda(mpLuogo(mp.scelto)):mpVoceDi()();
 mpScrivi('.mp-testa',chi.testa);mpScrivi('.mp-corpo',chi.corpo);
 $('.mp-tre').setAttribute('aria-pressed',!!mpPreferenze().tre);
 $('.mp-casa').hidden=!mpCasa();
 const prima=mpMisure.livelli[0];if(!mpLargo()&&mpMisura().livelli[0]!==prima&&mp.altezza===0)mpPosa(mpMisure.livelli[0],reduced()?0:180);
 if(segni&&mpMappa){mpDisegna();void mpCambiaStile()}
 if(mp.vista==='giorno'&&mpMappa&&mp.stradeDi!==mp.giorno+mp.versione){mp.stradeDi=mp.giorno+mp.versione;void mpStradeDel(mp.giorno)}
 if(mp.vista==='viaggio'&&mpMappa&&mp.stradeDi!=='v'+mp.versione){mp.stradeDi='v'+mp.versione;void mpStradeViaggio()}
 if(mp.vista==='adesso'&&mpMappa)mpRottaViva();
 void mpCaricaFoto()
}
function mpVisteHTML(){
 const [nome,i]=MP_VISTE[mp.vista];
 return click('mpviste',ico(i,18)+'<span>'+nome+'</span>'+ico('ChevronDown',15),'mp-vista ora','aria-expanded="'+!!mp.scelta+'" aria-label="Vista: '+nome+'. Cambia"')+
 `<div class="mp-menu" ${mp.scelta||mpLargo()?'':'hidden'}>${Object.entries(MP_VISTE).map(([k,[n,ic,d]])=>click('mpvista:'+k,ico(ic,19)+`<span><b>${n}</b><small>${d}</small></span>`,'mp-vista '+(k===mp.vista?'on':''),'title="'+n+'"'+(k===mp.vista?' aria-current="true"':''))).join('')}</div>`
}
// Cambiare vista: la camera va dove serve, il resto resta com'è
function mpVista(v,{inquadra=true}={}){
 mpPulisci();Object.assign(mp,{vista:v,scelto:null,ventaglio:null,scelta:false,verso:null});if(v!=='esplora')mp.cerca=null;if(v!=='idee')mp.citta='';
 if(v==='adesso'&&during()){mp.giorno=day=during()}
 $('.mp-corpo').scrollTop=0;mpAltezza(v==='esplora'||v==='mia'||v==='idee'?1:Math.min(mp.altezza,1),{insegui:false});
 mpAggiorna();if(inquadra)mpInquadraVista();
 if(v==='adesso'&&mpIo.ascolto!=null)mpAscoltaPosizione()
}
function mpInquadraVista(anima=true,ms){
 if(!mpMappa)return;const t=anima?ms||(mp.vista==='giorno'?400:600):0;
 if(!anima&&mp.camera&&!mpCarta.piccola&&mp.camera.k===mpDoveGuardo())return mpMappa.jumpTo(mp.camera.c);   // tornando dalle altre pagine, dov'eri
 let punti=[],max=15;
 if(mpCarta.piccola||mp.vista==='giorno'||mp.vista==='adesso'){
  const d=mpCarta.piccola?day:mp.giorno,g=mpGiornata(d);
  if(mp.vista==='adesso'&&!mpCarta.piccola){const a=mpAdesso();punti=[a?.da?.xy,a?.v?.xy]}
  if(!punti.some(validXY))punti=[g.partenza?.vago?null:g.partenza?.xy,...g.voci.filter(v=>!v.annullata&&!(v.vago&&!v.mezzo)).flatMap(v=>[v.xy,v.arrivo]),g.rientro?.vago?null:g.rientro?.xy];
  if(!punti.some(validXY)){const c=stopXY(cityAt(d));return validXY(c)?mpVai(c,10.5,t):mpInquadra(mpCitta().map(c=>c.xy),{ms:t,max:9})}
 }else if(mp.vista==='idee'){punti=mpIdeeViste().map(l=>l.xy);max=14}
 else if(mp.vista==='esplora'&&mpTrovatiVisti().length)punti=mpTrovatiVisti().slice(0,25).map(l=>l.xy);
 else if(mp.vista==='esplora'){const c=mpCentro();if(validXY(c))return mpVai(c,Math.max(13.5,mpMappa.getZoom()),t);return}
 if(!punti.some(validXY)){punti=T.stops.length?mpCitta().map(c=>c.xy):mpCollegamenti().flatMap(c=>[c.da.xy,c.a.xy]);max=9.4}   // sotto 9.5 si vedono le città numerate, non i singoli posti
 if(!mpInquadra(punti,{ms:t,max})&&geo(T.name))mpVai(geo(T.name),5,t)
}
const mpDoveGuardo=()=>[T.id,T.piano,mp.vista,mp.vista==='giorno'?mp.giorno:'',mp.scelto].join();
const mpRicordaCamera=()=>{if(mpMappa&&mpCarta&&!mpCarta.piccola)mp.camera={k:mpDoveGuardo(),c:{center:mpMappa.getCenter(),zoom:mpMappa.getZoom(),bearing:mpMappa.getBearing(),pitch:mpMappa.getPitch()}}};

// ---- Scegliere un luogo, e tornare indietro
function mpScegli(id,{vola=true,altezza=1}={}){
 const l=mpLuogo(id);if(!l)return;
 if(l.nota)return mpNotaForm(l);
 if(!mp.scelto&&!mp.foglio)mp.prima={altezza:mp.altezza,su:$('.mp-corpo')?.scrollTop||0};
 mpPulisci();mp.scelto=id;mp.scelta=false;if(mp.ventaglio&&!mp.ventaglio.ids.includes(id))mp.ventaglio=null;
 $('.mp-corpo').scrollTop=0;
 mpAggiorna();mpAltezza(Math.max(1,Math.min(altezza,mp.altezza===2?1:mp.altezza)),{insegui:false});
 if(vola&&l.xy&&mpMappa){
  // Una città si avvicina; un posto già in vista resta dov'è
  if(l.tipo==='citta')mpVai(l.xy,Math.max(mpMappa.getZoom(),8.6),700);
  else{const z=mpMappa.getZoom();z<12?mpVai(l.xy,14,600):mpTieniInVista(380)}
 }
 if(l.xy&&l.tipo!=='citta')void mpRacconta(l)
}
function mpDeseleziona(){
 const era=mp.scelto||mp.foglio;mpPulisci();Object.assign(mp,{scelto:null,ventaglio:null});
 if(!era)return false;
 const p=mp.prima;mp.prima=null;mpAggiorna();if(p){mpAltezza(p.altezza,{insegui:false});$('.mp-corpo').scrollTop=p.su}
 return true
}
function mpToccoVuoto(){
 if(mp.scelta){mp.scelta=false;return mpAggiorna(false)}
 mpDeseleziona();if(!mpLargo())mpAltezza(0,{insegui:false})
}
// I vicini di scheda, nell'ordine della vista: si passa dall'uno all'altro di lato
const mpInFila=()=>{
 if(mp.vista==='giorno'||mp.vista==='adesso')return [...new Set(mpGiornata(mp.giorno).voci.filter(v=>v.luogo&&!v.annullata).map(v=>v.luogo.id))];
 if(mp.vista==='idee')return mpIdeeViste().map(l=>l.id);
 if(mp.vista==='esplora')return mpTrovatiVisti().map(l=>l.id);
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
 mpAggiorna();if(cambia)mpInquadraVista(true,ms)
}
function mpGiorniHTML(){
 const oggi=during();
 return days().map(d=>{
  const g=mpGiornata(d),n=Math.min(4,g.voci.filter(v=>!v.annullata).length),guai=mpProblemi(d).some(p=>['accavallate','poco-tempo'].includes(p.tipo));
  return click('mpgiorno:'+d,`<small>${fmt(d,{weekday:'short'})}</small><b>${Number(d.slice(-2))}</b><i>${guai?'<u class="guaio"></u>':''}${'<u></u>'.repeat(guai?Math.max(0,n-1):n)}</i>`,'mp-giorno '+(d===mp.giorno?'on':'')+(d===oggi?' oggi':''),'aria-label="'+esc(long(d)+(d===oggi?', oggi':'')+', '+mpPlurale(g.voci.length,'cosa in programma','cose in programma')+(guai?', da controllare':''))+'"'+(d===mp.giorno?' aria-current="date"':''))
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
 return {id:l.id,xy:l.xy,nome:l.nome,tipo:l.tipo,icona:l.attivita.length&&l.tipo==='attivita'?acts[primo.kind]?.[0]||'MapPin':MP_ICONE[l.tipo],vago:l.vago&&!l.capo,peso:l.tipo==='hotel'?6:l.libri.length?5:l.attivita.length?4:2,solo:l.tipo==='hotel'&&!l.vago,stato:l.visitato&&l.attivita.length?'fatta':'',da:prossimo,...altro}
};
const mpPrecedenza=['adesso','prossima','conflitto','futura','facoltativa','fatta'];
function mpSegniGiorno(d,spenti=false){
 const g=mpGiornata(d),{stati,conflitto}=mpStati(d),out=new Map(),numeri=mpNumeriProposti();let n=0;
 for(const v of g.voci){
  if(!v.luogo?.xy||v.annullata||v.vago&&!v.mezzo&&v.b?.type!=='hotel')continue;
  let s=stati.get(v.id);if(conflitto.has(v.id)&&s!=='fatta')s='conflitto';
  const casa=v.b?.type==='hotel'&&v.r.booking,id=v.luogo.id;
  if(!casa)n++;
  const gia=out.get(id);
  if(gia){if(mpPrecedenza.indexOf(s)<mpPrecedenza.indexOf(gia.stato))gia.stato=s;continue}
  out.set(id,mpSegnoDi(v.luogo,{stato:s,testo:casa||v.mezzo?null:numeri?.get(v.id)||n,icona:casa?'BedDouble':v.mezzo?types[v.b.type][0]:undefined,peso:casa?6:50-n,solo:casa&&!v.vago,spento:spenti&&s==='fatta'}));
  if(v.mezzo&&v.arrivo&&!v.soloArrivo){const l=mpLuoghi().get('g-'+slugV(v.a.sigla||v.b.type+'-'+v.a.nome));if(l?.xy&&!out.has(l.id))out.set(l.id,mpSegnoDi(l,{stato:s,icona:types[v.b.type][0],peso:3}))}
 }
 for(const c of [g.partenza,g.rientro])if(c?.xy&&c.luogo&&!out.has(c.luogo.id))out.set(c.luogo.id,mpSegnoDi(c.luogo,{peso:6,solo:!c.vago&&!numeri,stato:''}));
 // Davanti quello che conta adesso: una cosa finita non deve coprire la prossima
 for(const s of out.values())if(s.stato==='prossima'||s.stato==='adesso')s.peso=95;else if(s.stato==='fatta'&&s.tipo!=='hotel')s.peso=1;
 return [...out.values()]
}
const mpSegniNote=()=>mpLivello('note')?mpNote().filter(n=>n.xy).map(n=>({id:n.id,xy:n.xy,nome:n.testo.slice(0,40),tipo:'nota',icona:'PenLine',peso:1})):[];
function mpSegni(fascia){
 if(mpCarta.piccola)return mpSegniGiorno(day);
 const v=mp.vista,luoghi=[...mpLuoghi().values()].filter(l=>l.xy&&!(l.vago&&['biglietto','prenotazione'].includes(l.tipo))),scelto=mp.scelto&&mpLuogo(mp.scelto),out=[];
 if(v==='giorno')out.push(...mpSegniGiorno(mp.giorno),...mpSegniNote().filter(n=>fascia==='vicino'));
 else if(v==='adesso'){
  const a=mpAdesso();out.push(...(during()?mpSegniGiorno(during(),true):[]).map(s=>s.id===a?.v?.luogo?.id?{...s,stato:'prossima',peso:90,solo:true}:s))
 }else if(v==='esplora'){
  out.push(...mpTrovatiVisti().map((l,i)=>({id:l.id,xy:l.xy,nome:l.nome,tipo:'trovato',icona:l.icona,peso:40-i,stato:l.visitato?'fatta':''})));
  const g=mpGiornata(mp.giorno);out.push(...luoghi.filter(l=>l.tipo==='hotel'&&!l.vago||g.voci.some(v=>v.luogo===l&&!v.vago)).map(l=>mpSegnoDi(l,{spento:true,peso:l.tipo==='hotel'?6:1})))
 }else if(v==='idee'){
  out.push(...mpIdeeViste().map(l=>mpSegnoDi(l,{tipo:'idea',icona:'Bookmark',stato:'',vago:l.vago,peso:{imperdibile:9,interessante:6}[mpIdea(l.idee[0]).p]||3,colore:mpIdea(l.idee[0]).p==='imperdibile'?'var(--mp-forte)':''})));
  if(fascia!=='lontano')out.push(...luoghi.filter(l=>l.tipo==='hotel'&&!l.vago).map(l=>mpSegnoDi(l,{spento:true})))
 }else{
  // Viaggio e la mia mappa: da lontano le città, da vicino i posti
  const liv=mpPreferenze().livelli,tutto=v==='viaggio',citta=mpCitta().filter(c=>c.xy);
  const vale=l=>tutto?l.attivita.length||l.libri.length:l.attivita.length&&liv.attivita||l.visitato&&liv.visitati||l.tipo==='hotel'&&liv.hotel||l.idee.length&&liv.idee||l.tipo==='aeroporto'&&liv.aeroporti||l.tipo==='stazione'&&liv.stazioni||l.libri.some(b=>!isTransport(b)&&b.type!=='hotel'&&(isBooked(b)?liv.biglietti:liv.prenotazioni));
  const buoni=luoghi.filter(vale);
  if(fascia==='lontano'){
   out.push(...citta.map(c=>({id:'s'+c.s.id,xy:c.xy,nome:c.s.city,tipo:'citta',testo:c.n+1,peso:100+diff(c.s.start,c.s.end),colore:stopInk(c.s),stato:c.s.end<oggiLi()||c.s.visited?'fatta':'' })));
   // Aeroporti e stazioni da soli: quelli già in una tappa non servono, dice tutto la tappa
   out.push(...buoni.filter(l=>l.capo&&!citta.some(c=>distance(c.xy,l.xy)<70)).map(l=>mpSegnoDi(l,{peso:3,stato:''})));
   if(!tutto)out.push(...buoni.filter(l=>l.tipo!=='aeroporto'&&l.tipo!=='stazione'&&!citta.some(c=>distance(c.xy,l.xy)<40)).map(l=>mpSegnoDi(l)))
  }else{
   out.push(...buoni.filter(l=>!l.vago||l.capo||l.tipo==='hotel').map(l=>mpSegnoDi(l)));
   out.push(...citta.filter(c=>!buoni.some(l=>distance(l.xy,c.xy)<25)).map(c=>({id:'s'+c.s.id,xy:c.xy,nome:c.s.city,tipo:'citta',testo:c.n+1,peso:100,colore:stopInk(c.s)})))
  }
  if(fascia!=='lontano')out.push(...mpSegniNote())
 }
 if(scelto?.xy&&!out.some(s=>s.id===scelto.id))out.push(scelto.tipo==='citta'?{id:scelto.id,xy:scelto.xy,nome:scelto.nome,tipo:'citta',testo:scelto.n+1,peso:200,colore:stopInk(scelto.s)}:mpSegnoDi(scelto,{icona:scelto.icona||MP_ICONE[scelto.tipo]}));
 if(mp.punto)out.push({id:'punto',xy:mp.punto.xy,nome:mp.punto.nome||'Punto scelto',tipo:'trovato',icona:'MapPin',solo:true,peso:99});
 return out
}
function mpLinee(){
 if(!mpMappa)return [];
 const k=[mp.versione,mpStradeVersione,mpOraVersione,mpCarta.piccola,mp.vista,mpCarta.piccola?day:mp.giorno,mp.scelto,mp.foglio?.tipo,mp.foglio?.k,mp.foglio?.mezzo,mp.foglio?.via,mp.foglio?.scelta,JSON.stringify(mpPreferenze().livelli)].join('|');
 if(mpLinee.k===k)return mpLinee.l;mpLinee.k=k;return mpLinee.l=mpFaiLinee()
}
function mpFaiLinee(){
 const f=mp.foglio;
 if(!mpCarta.piccola){
  if(f?.tipo==='percorso'){
   const s=mpStradaPronta(f.da.xy,f.a.xy,f.mezzo),tutte=[s,...(s?.altre||[])],via=tutte[f.via||0]?f.via||0:0,capi={tipo:MP_DISEGNO[f.mezzo],da:f.da.xy,a:f.a.xy};
   return [...tutte.map((x,i)=>({...capi,k:f.k+i,linea:x?.linea,spenta:true})).filter((_,i)=>i!==via),{...capi,k:f.k,linea:tutte[via]?.linea,stima:!tutte[via]?.linea,scelta:true}]
  }
  if(f?.linee)return f.linee();
  if(mp.vista==='adesso'){const a=mpAdesso();if(!a?.da||!a.v?.xy||!a.mezzo)return [];return [{k:'ora',tipo:MP_DISEGNO[a.mezzo],da:a.da.xy,a:a.v.xy,linea:a.strada?.linea,stima:!a.strada?.linea,scelta:true}]}
  if(mp.vista==='esplora'||mp.vista==='idee')return [];
  if(mp.vista==='viaggio'||mp.vista==='mia'){
   if(mp.vista==='mia'&&!mpPreferenze().livelli.spostamenti)return [];
   const oggi=oggiLi();
   return mpCollegamenti().map(c=>({k:c.k,tipo:c.tipo,da:c.da.xy,a:c.a.xy,linea:c.tipo==='auto'?mpStradaPronta(c.da.xy,c.a.xy,'Auto o taxi')?.linea:null,stima:c.tipo==='auto'&&!mpStradaPronta(c.da.xy,c.a.xy,'Auto o taxi'),nomi:c.da.nome+' – '+c.a.nome,fatta:!!c.b&&c.b.end<oggi,scelta:f?.tipo==='tratta'&&f.k===c.k}))
  }
 }
 const d=mpCarta.piccola?day:mp.giorno,{stati}=mpStati(d);
 return mpTratti(d).filter(t=>t.libro||t.mezzo!=='A piedi'||mpLivello('piedi')).map(t=>{
  if(t.libro)return {k:t.k,tipo:MP_DISEGNO[t.libro.type],da:t.da.xy,a:t.a.xy,fatta:stati.get(t.v.id)==='fatta',stima:t.libro.type==='car'};
  const s=mpStradaPronta(t.da.xy,t.a.xy,t.mezzo);
  // Scelto un posto, si accende la strada che ci arriva
  const sua=mp.scelto&&t.v?.luogo?.id===mp.scelto;
  return {k:t.k,tipo:MP_DISEGNO[t.mezzo]||'auto',da:t.da.xy,a:t.a.xy,linea:s?.linea,stima:!s?.linea,fatta:t.v&&stati.get(t.v.id)==='fatta',scelta:sua,spenta:!!mp.scelto&&!mpCarta.piccola&&!sua}
 })
}

// ---- Che cosa c'è scritto nel pannello, vista per vista
const MP_PEZZI={
 viaggio(){
  const citta=mpCitta(),col=mpCollegamenti(),guai=mpGuaiViaggio(),km=col.reduce((t,c)=>t+c.km,0);
  const testa=mpTitolo(T.name,T.stops.length?mpPlurale(T.stops.length,'città','città')+' · '+mpPlurale(days().length,'giorno','giorni')+(km>50?' · '+mpKm(Math.round(km/10)*10):''):'Nessuna città ancora',ib('newstop','Plus','Aggiungi una città','icon ink'));
  if(!T.stops.length&&!col.length)return {testa,corpo:`<p class="mp-vuoto">Aggiungi la prima città: qui vedrai il giro, le notti e come ci si sposta.</p>${btn('newstop','Aggiungi una città','Plus','btn ink full')}`};
  const tra=c=>{const [i,n]=MP_MEZZI[c.tipo];return click('mptratta:'+c.k,ico(i,15)+`<span>${c.b?esc(bookLabel(c.b)):n}${c.min?' · '+inOre(c.min):''} · ${c.b||c.tipo!=='auto'?'':'circa '}${mpKm(c.km)}${c.manca?' · <em>da organizzare</em>':c.b&&!isBooked(c.b)?' · <em>da prenotare</em>':''}</span>`,'mp-tra','style="--mezzo:'+mpColore(c.tipo)+'"')};
  const usati=new Set(),verso=(c)=>{const l=col.filter(x=>!usati.has(x.k)&&(x.s===c.s||x.b&&x.b.end>=c.s.start&&x.b.end<=(T.stops[c.n+1]?.start||T.end)&&clean(x.b.b)===clean(c.s.city)||x.b&&c.xy&&x.b.end===c.s.start&&distance(x.a.xy,c.xy)<60));l.forEach(x=>usati.add(x.k));return l.map(tra).join('')};
  const righe=citta.map(c=>verso(c)+mpRiga('mpscegli:s'+c.s.id,`<span class="mp-num citta" style="--tinta:${stopInk(c.s)}">${c.n+1}</span>`,c.s.city,esc(range(c.s.start,c.s.end)+' · '+nights(c.s))+(c.hotel[0]?'<br>'+esc(c.hotel[0].name)+(isBooked(c.hotel[0])?'':' · da prenotare'):c.scoperte.length?'<br><em>Manca l’hotel</em>':''),ico('ChevronRight',16))).join('');
  const resto=col.filter(c=>!usati.has(c.k)).map(tra).join('');
  return {testa,corpo:(guai.length?click('mpguai',ico('CircleAlert',18)+`<span><b>${mpPlurale(guai.length,'cosa da sistemare','cose da sistemare')}</b><small>${esc(guai.slice(0,2).map(g=>g.testo.replace(/^Da prenotare · /,'')).join(', ')+(guai.length>2?'…':''))}</small></span>`+ico('ChevronRight',16),'mp-nota guaio'):'')+
   mpSezione('Le tappe','<div class="mp-elenco">'+righe+resto+'</div>')+
   mpFila(mpTasto('mpriproduci','Play','Rivedi il viaggio'),mpTasto('mpricordi','Heart','Ricordi'),mpTasto('mpscarica','CloudDownload','Usa senza rete'))+
   (col.some(c=>c.tipo==='treno'||c.tipo==='traghetto'||c.tipo==='boh')?'<small class="mp-piccolo">Treni, traghetti e tratti da decidere sono linee indicative.</small>':'')}
 },
 giorno(){
  const d=mp.giorno,g=mpGiornata(d),c=mpConti(d),{stati,conflitto,guai}=mpStati(d),tratti=mpTratti(d),nascoste=g.voci.filter(v=>v.annullata);
  const sotto=g.voci.length?[mpPlurale(c.n,'attività','attività'),c.km>.2?(c.stima?'circa ':'')+mpKm(c.km):'',c.libero>=30?inOre(Math.round(c.libero/5)*5)+' liberi':''].filter(Boolean).join(' · '):T.daysOff.includes(d)?'Giornata libera':'Niente in programma';
  const testa=mpTitolo(long(d),esc(sotto),ib('newact','Plus','Aggiungi un’attività','icon ink'));
  if(!g.voci.length)return {testa,corpo:`<p class="mp-vuoto">${T.daysOff.includes(d)?'Hai lasciato questo giorno libero.':'Questo giorno è vuoto.'} ${cityAt(d)?'Sei a '+esc(cityAt(d).city)+'.':''}</p>${mpFila(mpTasto('newact','Plus','Aggiungi','ink'),mpTasto('mpvista:esplora','Compass','Esplora'),mpTasto('mpvista:idee','Bookmark','Le tue idee'))}${g.rientro?mpSezione('Stanotte',mpRigaHotel(g.rientro)):''}`};
  let n=0;const righe=[];
  if(g.partenza)righe.push(mpRigaHotel(g.partenza,'Si parte da qui'));
  const liberi=new Map(c.liberi.filter(b=>b.netto>=45).map(b=>[b.prima||'',b]));
  const libero=k=>{const b=liberi.get(k);if(b)righe.push(click('mplibero:'+Math.round(b.da/60000)+':'+Math.round(b.netto),ico('Coffee',15)+`<span>${inOre(Math.floor(b.netto/5)*5)} liberi</span><b>Che cosa c’è vicino?</b>`,'mp-tra libero'))};
  for(const v of g.voci){
   if(v.annullata)continue;
   const t=tratti.find(t=>!t.libro&&t.v===v);if(t)righe.push(mpRigaTratto(t));
   libero(v.id);
   const casa=v.b?.type==='hotel'&&v.r.booking;if(!casa&&v.luogo?.xy&&!(v.vago&&!v.mezzo))n++;
   const s=conflitto.has(v.id)&&stati.get(v.id)!=='fatta'?'conflitto':stati.get(v.id);
   righe.push(mpRiga(v.luogo?'mpscegli:'+v.luogo.id:v.ref,casa||v.mezzo||!v.luogo?.xy||v.vago&&!v.mezzo?mpNumero(ico(v.icona||'MapPin',15),'icona s-'+s):mpNumero(n,'s-'+s),v.nome,[v.r.time?esc(v.r.time)+(v.r.until?'–'+esc(v.r.until):''):'Senza orario',MP_STATI[s]?`<em class="s-${s}">${MP_STATI[s]}</em>`:'',v.b&&!isBooked(v.b)?'<em>Da prenotare</em>':v.fissa?'Prenotato':'',!v.luogo?.xy?'Non è sulla mappa':''].filter(Boolean).join(' · '),v.b?.files?.length?`<span class="mp-bigl" title="Ha un biglietto">${ico('Ticket',15)}</span>`:'','s-'+s))
  }
  libero('');
  const ultimo=tratti.find(t=>t.rientro);if(ultimo)righe.push(mpRigaTratto(ultimo));
  if(g.rientro)righe.push(mpRigaHotel(g.rientro,'Si dorme qui'));
  const i=mpIntensita(d),fisse=g.voci.filter(v=>v.fissa&&!v.annullata).length;
  return {testa,corpo:mpGuaiGiorno(guai,g)+'<div class="mp-elenco giorno">'+righe.join('')+'</div>'+
   (nascoste.length?mpSezione('Saltate',nascoste.map(v=>mpRiga('mpripristina:'+v.r.id,mpNumero(ico('X',14),'icona'),v.nome,'Rimettila nella giornata',ico('RotateCcw',16),'spenta')).join('')):'')+
   mpFila(mpTasto('mpottimizza','Route','Ottimizza'),mpTasto('mppianob','ArrowRightLeft','Piano B'),mpTasto('mpzona','CircleDotDashed','Fin dove arrivo?'),mpTasto('go:plan','CalendarDays','Programma'))+
   mpSezione('La giornata in numeri',`<dl class="mp-conti"><div><dt>Confermato</dt><dd>${[c.prima?'Dalle '+esc(c.prima.r.time)+(c.ultima!==c.prima?' alle '+esc(c.ultima.r.until||c.ultima.r.time):''):'',fisse?mpPlurale(fisse,'prenotazione','prenotazioni'):''].filter(Boolean).join(' · ')||'Nessun orario'}</dd></div><div><dt>${c.stima?'Stimato':'Dalle strade vere'}</dt><dd>${[mpKm(c.km)+' in tutto',c.piedi>.1?mpKm(c.piedi)+' a piedi':'',inOre(c.min)+' di spostamenti'].join(' · ')}</dd></div><div><dt>Tempo libero</dt><dd>${c.libero>=15?'circa '+inOre(Math.round(c.libero/5)*5):g.voci.some(v=>!v.inizio&&!v.annullata)?'Dipende: qualcosa non ha un orario':'Quasi niente'}</dd></div></dl>
   <div class="mp-ritmo" data-livello="${esc(i.livello)}"><span>Ritmo <b>${esc(i.livello)}</b></span><i><u style="width:${i.punti}%"></u></i></div>`)}
 },
 adesso(){
  const a=mpAdesso();
  if(!a){const prima=T.start>oggiLi(),n=diff(oggiLi(),T.start);return {testa:mpTitolo(prima?'Il viaggio comincia '+(n===1?'domani':'tra '+n+' giorni'):'Il viaggio è finito',prima?'Quando sarai in viaggio, qui trovi la prossima tappa':'Resta la mappa dei ricordi'),corpo:prima?(()=>{const g=mpGiornata(T.start).voci[0];return (g?mpSezione('La prima cosa',mpRiga(g.luogo?'mpscegli:'+g.luogo.id:g.ref,mpNumero(ico(g.icona||'MapPin',15),'icona'),g.nome,esc(long(T.start)+(g.r.time?' alle '+g.r.time:'')))):'')+mpFila(mpTasto('mpgiorno:'+T.start,'CalendarDays','Primo giorno'),mpTasto('mpscarica','CloudDownload','Usa senza rete'))})():mpFila(mpTasto('mpricordi','Heart','Ricordi','ink'),mpTasto('mpriproduci','Play','Rivedi il viaggio'))}}
  const mia=mpFresca()?'':mpIo.stato==='cerco'?'<p class="mp-piccolo">Cerco dove sei…</p>':click('mpdove',ico('LocateFixed',18)+'<span><b>Usa la mia posizione</b><small>Per sapere quanto manca davvero da dove sei</small></span>','mp-nota');
  if(!a.v)return {testa:mpTitolo('Per oggi è tutto',esc(long(a.oggi))),corpo:mia+mpFila(mpTasto('mpvista:esplora','Compass','Esplora vicino'),mpTasto('mpgiorno:'+plus(a.oggi,1),'CalendarDays','Domani'))};
  const v=a.v,fila=mpTasto('mpvai',{ 'A piedi':'Footprints',Mezzi:'TramFront','Auto o taxi':'Car'}[a.mezzo]||'Navigation','Indicazioni','ink'),bigl=v.b&&!v.casa&&(v.b.files?.length||isBooked(v.b))?mpTasto('ticket:'+v.b.id,'Ticket','Biglietto'):'';
  const via=a.min!=null&&!a.qui?`<span class="mp-viaggio">${ico(MP_VIE_ICONE[a.mezzo],17)}<b>${a.stima?'circa ':''}${inOre(a.min)}</b> · ${mpKm(a.km)}</span>`:a.qui?'<b>Sei arrivato</b>':'';
  const testa=`<div class="mp-titolo"><div class="mp-parole"><small class="mp-sopratitolo">${v.casa?'Torna in hotel':a.corso&&a.corso!==v?'Dopo «'+esc(a.corso.nome)+'»':'Prossima destinazione'}</small><h2>${esc(v.nome)}</h2><small>${[v.r?.time?(v.fissa?'Ingresso alle ':'Alle ')+esc(v.r.time):'',via].filter(Boolean).join(' · ')}</small></div></div>`;
  let tempo='';const lesto=a.ritardo>3&&mpPiuVeloce(a);
  if(a.ritardo>3)tempo=`<div class="mp-nota guaio alto">${ico('AlarmClock',19)}<span><b>Potresti arrivare con ${inOre(a.ritardo)} di ritardo.</b><small>${v.fissa?'È una prenotazione con orario: conviene muoversi subito o avvisare.':'Puoi spostare l’orario o saltare qualcosa.'}${lesto?` ${lesto.mezzo==='A piedi'?'A piedi':lesto.mezzo==='Bici'?'In bici':lesto.mezzo==='Mezzi'?'Coi mezzi':'In auto o taxi'} potresti risparmiare circa ${inOre(lesto.meno)}.`:''}</small></span></div>${mpFila(mpTasto('mpalternative','Route','Alternative'),!v.casa&&!v.r.booking?mpTasto('activity:'+v.r.id,'Clock3','Modifica l’orario'):'',mpTasto('mpottimizza','ArrowRightLeft','Riorganizza'),!v.casa&&!v.r.booking?mpTasto('mpsalta:'+v.r.id,'X','Salta'):'',mpTasto('mptieni','Check','Va bene così'))}`;
  else if(a.parti&&!a.qui)tempo=`<div class="mp-parti"><div><small>Partenza consigliata</small><b>${a.libero<=0?'Adesso':'alle '+mpOra(a.parti)}</b></div><div><small>Hai ancora</small><b>${a.libero<=0?'Pochi minuti':inOre(a.libero)}</b></div></div><small class="mp-piccolo">Con ${a.margine} minuti di margine${v.fissa?' per l’ingresso':''}${a.da.vivo?'':' · contando da '+esc(a.da.nome)}${a.stima?' · tempo stimato dalla distanza':''}.</small>`;
  const lasciata=mp.lasciata&&mpGiornata(a.oggi).voci.find(x=>x.id===mp.lasciata);
  return {testa,corpo:(mp.accetto===v.id&&a.ritardo>3?'':tempo)+
   (a.qui&&!v.casa&&!v.r.booking?mpFila(mpTasto('mpfatta:'+v.r.id,'Check','Segna come fatta','ink'),bigl):mpFila(fila,bigl,mpTasto('mpvicino','Compass','Esplora vicino')))+
   (lasciata&&!lasciata.r.booking?click('mpfatta:'+lasciata.r.id,ico('CircleCheck',18)+`<span><b>Hai finito a «${esc(lasciata.nome)}»?</b><small>Tocca per segnarla come fatta</small></span>`,'mp-nota'):'')+mia+
   (mpIo.stato==='persa'&&mpIo.xy?`<p class="mp-piccolo">Segnale debole: la tua posizione è delle ${mpOraQui(mpIo.quando)}.</p>`:'')+
   (a.v.b&&!isBooked(a.v.b)&&!v.casa?info('Questa prenotazione è ancora da fare.','CircleAlert'):'')+
   mpMeteoRiga(a.oggi,a.v.xy)+
   mpSezione('Poi',a.dopo.slice(0,4).map(x=>mpRiga(x.luogo?'mpscegli:'+x.luogo.id:x.ref,mpNumero(ico(x.icona||'MapPin',15),'icona'),x.nome,esc(x.r.time||'Senza orario')+(x.facoltativa?' · Facoltativa':''),!x.r.booking?'':ico('Ticket',15))).join(''),click('mpgiorno:'+a.oggi,'Tutta la giornata','textbtn'))+
   mpFila(mpTasto('mppianob','ArrowRightLeft','Piano B'),mpTasto('mpzona','CircleDotDashed','Fin dove arrivo?'),mpCasa()&&!v.casa?mpTasto('mpcasa','BedDouble','Torna in hotel'):'')}
 },
 mia(){
  const p=mpPreferenze();
  return {testa:mpTitolo('La mia mappa','Scegli che cosa si vede',btn('mpdiserie','Ripristina','RotateCcw','btn subtle')),corpo:mpSezione('Cartina','<div class="mp-fila">'+Object.entries(MP_CARTE).map(([k,n])=>click('mpcarta:'+k,`<i class="mp-tinta c-${k}"></i><span>${n}</span>`,'mp-carta '+(p.carta===k?'on':''),'aria-pressed="'+(p.carta===k)+'"')).join('')+'</div>'+mpInterruttore('mptre','Edifici in 3D',p.tre)+(p.carta==='satellite'?'<small class="mp-piccolo">Le foto dal satellite sono del 2016: vanno bene per vedere una città, non un portone.</small>':''))+
   Object.entries(MP_LIVELLI).map(([t,l])=>mpSezione(t,Object.entries(l).map(([k,n])=>mpInterruttore('mplivello:'+k,n,!!p.livelli[k])).join('')+(t==='Informazioni'?mpInterruttore('mpposizione','La mia posizione',!!p.posizione):''))).join('')+
   mpSezione('Per i percorsi in città',`<div class="mp-fila">${['Mezzi','Auto o taxi','A piedi'].map(m=>click('mpmezzo:'+m,ico(MP_VIE_ICONE[m],17)+'<span>'+m+'</span>','mp-tasto '+(p.mezzo===m?'ink':''),'aria-pressed="'+(p.mezzo===m)+'"')).join('')}</div>`)+
   mpFila(mpTasto('mpscarica','CloudDownload','Usa senza rete'))}
 }
};
const mpInterruttore=(a,nome,su)=>click(a,`<span class="rowtext"><b>${esc(nome)}</b></span><i class="mp-leva" aria-hidden="true"></i>`,'mp-inter','role="switch" aria-checked="'+su+'"');
const mpRigaHotel=(h,sotto='')=>mpRiga(h.luogo?'mpscegli:'+h.luogo.id:'ticket:'+h.b.id,mpNumero(ico('BedDouble',15),'icona casa'),h.nome,esc([sotto,h.vago?'posizione indicativa':''].filter(Boolean).join(' · ')));
const mpRigaTratto=t=>{const s=mpStradaPronta(t.da.xy,t.a.xy,t.mezzo),m=s?s.min:mpStima(t.mezzo,t.da.xy,t.a.xy);return click('mptratto:'+t.k,ico(MP_VIE_ICONE[t.mezzo],15)+`<span>${s?'':'circa '}${inOre(m)} · ${mpKm(s?s.km:distance(t.da.xy,t.a.xy)*1.3)}</span>`,'mp-tra')};
// L'hotel di stasera; prima del check-in di un giorno di passaggio, quello dove vai
function mpCasa(){const d=mp.vista==='giorno'?mp.giorno:during()||(mp.scelto?.startsWith?.('s')?T.stops.find(s=>'s'+s.id===mp.scelto)?.start:'');const h=d&&hotelAt(d),l=h&&mpLuogoDi('libri',h.id);return l?.xy?{b:h,l,d}:null}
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

// ---- La scheda di un luogo, con dentro tutto quello che Kippu ne sa
function mpScheda(l){
 if(l.tipo==='citta')return mpSchedaCitta(l);
 const d=mp.giorno,voci=mpGiornata(d).voci.filter(v=>v.luogo===l),v=voci[0],{stati,conflitto}=mpStati(d),da=mpFresca()?{nome:'Dove sei',xy:mpIo.xy,vivo:true}:null,km=da&&l.xy?distance(da.xy,l.xy):0;
 const s=v&&(conflitto.has(v.id)&&stati.get(v.id)!=='fatta'?'conflitto':stati.get(v.id)),idea=l.idee[0],foto=mpFotoDi(l);
 const quando=v?.r.time?v.r.time+(v.r.until?'–'+v.r.until:''):l.attivita[0]?short(l.attivita[0].date)+(l.attivita[0].time?' alle '+l.attivita[0].time:''):l.libri[0]&&l.tipo==='hotel'?range(l.libri[0].date,l.libri[0].end):'';
 const tratto=v&&mpTratti(d).find(t=>!t.libro&&t.v===v);
 const sotto=[quando,km&&km<200?mpKm(km):tratto&&distance(tratto.da.xy,l.xy)<100?'a '+mpKm(distance(tratto.da.xy,l.xy)*1.3)+' da '+tratto.da.nome:'',MP_STATI[s]&&s!=='futura'?MP_STATI[s]:'',l.tipo==='trovato'?l.sotto:'',!l.xy?'Senza posizione':l.vago&&!l.capo?'Posizione indicativa':''].filter(Boolean).map(esc).join(' · ')||esc(l.dove||MP_TIPI[l.tipo]);
 const testa=mpTitolo(l.nome,sotto,(l.xy?ib('mpverso:'+l.id,'Navigation','Indicazioni','icon ink mp-sebasso'):'')+mpIndietro('Chiudi'),`<span class="mp-foto">${foto||mpNumero(ico(l.icona||MP_ICONE[l.tipo],19),'grande')}</span>`);
 const libro=l.libri.find(b=>b.files?.length)||l.libri[0],a=v&&!v.r.booking?v.r:l.attivita.find(a=>a.date===d)||l.attivita[0];
 const azioni=mpFila(l.xy?mpTasto('mpverso:'+l.id,'Navigation','Indicazioni','ink'):'',libro?mpTasto('ticket:'+libro.id,'Ticket',libro.type==='hotel'?'Prenotazione':'Biglietto'):'',
  !a&&!libro?mpTasto('mpaggiungi:'+l.id,'CalendarPlus','Metti in programma'):'',l.xy?mpTasto('mpintorno:'+l.id,'Compass','Qui vicino'):'',!idea&&!libro&&!a?mpTasto('mpsalva:'+l.id,'Bookmark','Salva'):'',a&&withinTrip(a.date)?mpTasto((mpSegno('f-a'+a.id)==='1'?'mpnonfatta:':'mpfatta:')+a.id,'Check',mpSegno('f-a'+a.id)==='1'?'Fatta':'Segna fatta',mpSegno('f-a'+a.id)==='1'?'on':''):'');
 const orari=l.orari?mpOrari(l):'';
 const visite=[...l.attivita].sort((x,y)=>(x.date+(x.time||'')).localeCompare(y.date+(y.time||''))).map(x=>{const f=mpSegno('f-a'+x.id)==='1',no=mpAnnullata(x);return mpRiga('mpgiornodi:'+x.id,mpNumero(ico(f?'Check':no?'X':'CalendarDays',15),'icona'),x.name===l.nome?long(x.date):x.name,esc((x.name===l.nome?'':long(x.date)+' · ')+(x.time||'senza orario')+(x.until?'–'+x.until:'')+(no?' · saltata':f?' · fatta':mpFacoltativa(x)?' · facoltativa':'')))}).join('');
 const libri=l.libri.map(b=>mpRiga('ticket:'+b.id,mpNumero(ico(types[b.type][0],15),'icona'),bookLabel(b),esc(b.type==='hotel'?'Check-in '+short(b.date)+' dalle '+b.dep+' · check-out '+short(b.end)+' entro le '+b.arr:short(b.date)+' alle '+b.dep)+' · '+(isBooked(b)?'Prenotato':'<em>Da prenotare</em>')+(b.code?' · '+esc(b.code):''),b.files?.length?`<span class="mp-bigl">${ico('FileText',15)}${b.files.length}</span>`:'')).join('');
 const dopo=v&&mpGiornata(d).voci.slice(mpGiornata(d).voci.indexOf(v)+1).find(x=>!x.annullata&&x.luogo!==l);
 const resta=!v?.r.until&&!['hotel','aeroporto','stazione','trovato'].includes(l.tipo)&&(a||idea)&&!l.libri.some(isTransport)?mpDurataIdea(idea||{id:'',name:l.nome}):0;
 return {testa,corpo:azioni+
  (a?mpFila(mpTasto('activity:'+a.id,'Pencil','Modifica'),...(withinTrip(a.date)?[mpTasto('mpfacoltativa:'+a.id,'CircleDotDashed','Facoltativa',mpFacoltativa(a)?'on':''),mpAnnullata(a)?mpTasto('mpripristina:'+a.id,'RotateCcw','Rimetti'):mpTasto('mpsalta:'+a.id,'X','Salta'),days().length>1?mpTasto('spostavisita:'+a.id,'CalendarDays','Sposta'):'']:[])):'')+
  (tratto?mpSezione('Come ci arrivi','<div class="mp-elenco">'+mpRigaTratto(tratto).replace('<span>','<span>Da '+esc(tratto.da.nome)+' · ')+'</div>'):'')+
  (foto&&mpGrande(l)?`<figure class="mp-figura">${mpGrande(l)}</figure>`:'')+
  mpSezione('Informazioni',mpFatti(l,resta)+orari+(l.testo?`<p class="mp-testo">${esc(l.testo)}</p>`:'')+(l.wiki&&/^https:\/\/[a-z]+\.wikipedia\.org\//.test(l.wiki)?`<a class="mp-link" href="${esc(l.wiki)}" target="_blank" rel="noopener noreferrer">Wikipedia ${ico('ExternalLink',14)}</a>`:''))+
  (idea&&!idea.favorite?mpIdeaScheda(l,idea):'')+
  mpSezione('Nel programma',visite)+mpSezione(l.tipo==='hotel'?'La prenotazione':'Biglietti e prenotazioni',libri)+
  (dopo?mpSezione('Dopo',mpRiga(dopo.luogo?'mpscegli:'+dopo.luogo.id:dopo.ref,mpNumero(ico(dopo.icona||'MapPin',15),'icona'),dopo.nome,esc(dopo.r.time||'Senza orario'))):'')+
  mpNoteDi(l)+mpSpeseDi(l)+mpRicordoDi(l)+
  (idea?mpFila(mpTasto('mptogli:'+l.id,'Trash2','Togli dalle idee')):'')}
}
const MP_TIPI={attivita:'Attività',ristorante:'Dove si mangia',hotel:'Hotel',biglietto:'Biglietto',prenotazione:'Da prenotare',idea:'Idea salvata',aeroporto:'Aeroporto',stazione:'Stazione',trovato:'Luogo trovato'};
const mpFatti=(l,resta)=>{const f=[l.dove&&['MapPin',l.dove],resta&&['Clock3','Visita di circa '+inOre(resta)],l.nomeLocale&&['Languages',l.nomeLocale],l.cucina&&['Utensils',cap(l.cucina.replaceAll('_',' ').replaceAll(';',', '))],l.prezzo&&['Wallet',l.prezzo],l.sedia&&['UserRound',{yes:'Accessibile in sedia a rotelle',limited:'Accessibile in parte',no:'Non accessibile in sedia a rotelle'}[l.sedia]],l.telefono&&['Smartphone',l.telefono]].filter(Boolean);
 return (f.length?'<ul class="mp-fatti">'+f.map(([i,t])=>'<li>'+ico(i,16)+'<span>'+esc(t)+'</span></li>').join('')+'</ul>':'')+(safeLink(l.sito)?`<a class="mp-link" href="${esc(l.sito)}" target="_blank" rel="noopener noreferrer">Sito ${ico('ExternalLink',14)}</a>`:'')};
const mpFotoDi=l=>{const f=l.thumb||mpFotoTrovata(l);return f?`<img src="${esc(f)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''};
const mpGrande=l=>{const f=(l.grande||l.thumb||mpFotoTrovata(l)||'').replace(/\/(\d+)px-/,(t,n)=>+n<500?'/500px-':t);return f?`<img src="${esc(f)}" alt="${esc(l.nome)}" loading="lazy" referrerpolicy="no-referrer"><figcaption>Foto da Wikimedia Commons</figcaption>`:''};
const mpFotoTrovata=l=>{for(const a of l.attivita){const p=postoFoto(a),f=p&&guRicordo(p.k);if(f)return f}return l.xy?guRicordo('mp:'+clean(l.nome)+'|'+l.xy.map(n=>n.toFixed(2)))?.foto||'':''};
// Foto e due righe da Wikipedia, se c'è una voce con quel nome proprio lì. Parte solo il nome del posto
const mpRaccontati=new Set();
async function mpRacconta(l){
 const k='mp:'+clean(l.nome)+'|'+l.xy.map(n=>n.toFixed(2));
 const metti=r=>{if(!r)return;l.testo=r.testo;l.wiki||=r.wiki;l.grande||=r.foto;if(mp.scelto===l.id)mpFraPoco()};
 if(guRicordo(k)!==undefined)return metti(guRicordo(k));
 if(mpRaccontati.has(k)||navigator.onLine===false||l.tipo==='hotel'||l.capo)return;mpRaccontati.add(k);
 for(const lingua of ['it','en'])try{
  const {query:q}=await guChiedi(`https://${lingua}.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&`+new URLSearchParams({action:'query',redirects:1,titles:nomiPosto(l.nome).slice(0,8).join('|'),prop:'extracts|pageimages|coordinates|info',inprop:'url',exintro:1,explaintext:1,exsentences:3,exlimit:8,piprop:'thumbnail',pithumbsize:500}));
  const v=q?.pages?.find(p=>p.coordinates?.[0]&&distance(l.xy,[p.coordinates[0].lat,p.coordinates[0].lon])<2);
  if(v)return metti(guRicorda(k,{testo:lingua==='it'?(v.extract||'').slice(0,420):'',wiki:v.fullurl,foto:v.thumbnail?.source||''}))
 }catch{mpRaccontati.delete(k);return}
 guRicorda(k,null)
}
function mpSchedaCitta(l){
 const {s,c}=l,n=(q,uno,tanti)=>q?mpPlurale(q,uno,tanti):'';
 const foto=`<span class="mp-foto citta">${stopPic(s)}</span>`;
 return {testa:mpTitolo(s.city,esc(range(s.start,s.end)+' · '+nights(s)),mpIndietro('Chiudi'),foto),corpo:
  `<p class="mp-riassunto">${esc([n(c.attivita,'attività','attività'),n(c.prenotazioni,'prenotazione','prenotazioni'),n(c.idee,'idea','idee'),n(c.hotel.length,'hotel','hotel'),n(c.spostamenti,'spostamento','spostamenti')].filter(Boolean).join(' · ')||'Ancora niente in programma')}</p>`+
  mpFila(mpTasto('mpgiorno:'+s.start,'CalendarDays','Programma','ink'),mpTasto('mpcitta:'+s.id,'Compass','Esplora la città'),c.hotel[0]?mpTasto('mpscegli:'+(mpLuogoDi('libri',c.hotel[0].id)?.id||''),'BedDouble','Hotel'):'',c.prenotazioni?mpTasto('mpprenotazioni:'+s.id,'Ticket','Prenotazioni'):'',mpTasto('mpnuova:'+s.id,'Plus','Aggiungi attività'))+
  (c.scoperte.length?mpRiga('task:stay'+s.id,mpNumero(ico('BedDouble',15),'icona s-conflitto'),'Manca l’hotel',esc(diceNotti(c.scoperte)),ico('ChevronRight',16)):'')+
  mpSezione('I giorni',days().filter(d=>d>=s.start&&d<=s.end).map(d=>{const g=mpGiornata(d).voci.filter(v=>!v.annullata);return mpRiga('mpgiorno:'+d,mpNumero(Number(d.slice(-2)),'giorno'),cap(fmt(d,{weekday:'long'})),esc(g.length?g.slice(0,3).map(v=>v.nome).join(', ')+(g.length>3?' e altro':''):'Niente in programma'),ico('ChevronRight',16))}).join(''))+
  mpFila(mpTasto('mpideedi:'+s.id,'Bookmark','Idee qui'),mpTasto('city:'+l.n,'MapPin','Apri la tappa'))}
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
   `<ul class="mp-fatti"><li>${ico('MapPin',16)}<span>Da ${esc(f.da.nome)}</span></li>${parte?`<li>${ico('Clock3',16)}<span>Per arrivare alle ${mpOra(f.entro)} parti alle ${mpOra(parte)}${f.margine?' · con '+f.margine+' minuti di margine':''}</span></li>`:mp.giorno!==during()?'':`<li>${ico('Clock3',16)}<span>Se parti adesso arrivi alle ${mpOraQui(arrivo)}${margine!=null&&margine<600?margine>=0?' · '+inOre(margine)+' di margine':' · '+inOre(-margine)+' di ritardo':''}</span></li>`}${s?.salita>8?`<li>${ico('Mountain',16)}<span>${Math.round(s.salita)} m di salita</span></li>`:''}${s?.cambi!=null?`<li>${ico('ArrowRightLeft',16)}<span>${s.cambi?mpPlurale(s.cambi,'cambio','cambi'):'Diretto'}${s.piedi?' · '+mpKm(s.piedi)+' a piedi':''}</span></li>`:''}</ul>`+
   (s?'':`<small class="mp-piccolo">${f.attesa?'Cerco la strada…':f.mezzo==='Mezzi'?'Tempo stimato dalla distanza: per orari e linee apri Google Maps.':'Tempo e linea stimati: la strada vera arriva appena c’è rete.'}</small>`)+
   (prima?.altre?.length?mpSezione('Quale strada','<div class="mp-due">'+[prima,...prima.altre].map((x,i)=>click('mpstrada:'+i,`<b>${inOre(x.min)}</b><small>${mpKm(x.km)}${x.salita>8?' · '+Math.round(x.salita)+' m di salita':''}</small>`,x===s?'on':'','aria-pressed="'+(x===s)+'"')).join('')+'</div>'):'')+
   (s?.soluzioni?mpSezione('Orari',s.soluzioni.map(x=>`<div class="mp-soluzione"><b>${mpOra(Date.parse(x.parte))} – ${mpOra(Date.parse(x.arriva))}</b><small>${inOre(x.min)} · ${x.cambi?mpPlurale(x.cambi,'cambio','cambi'):'diretto'}</small><div class="mp-tratte">${x.tratte.map(t=>t.tipo==='piedi'?ico('Footprints',14):`<span style="--linea:#${esc((t.colore||'5a56b8').replace(/[^0-9a-f]/gi,''))}">${esc(t.linea||t.tipo)}</span>`).join('')}</div></div>`).join('')+'<small class="mp-piccolo">Orari da <a href="https://transitous.org/sources/" target="_blank" rel="noopener">Transitous</a>.</small>'):'')+
   (s?.passi?.length?mpSezione('Passo per passo','<ol class="mp-passi">'+s.passi.map(p=>`<li><span>${esc(p.testo)}</span>${p.km>.02?'<small>'+mpKm(p.km)+'</small>':''}</li>`).join('')+'</ol>'):'')+
   (s&&f.mezzo!=='Mezzi'?'<small class="mp-piccolo">Strade da '+(s.fonte==='osrm'?'OSRM':'Valhalla')+' (FOSSGIS) · '+MP_OSM+'</small>':'')}
 },
 tratta(f){
  const c=mpCollegamenti().find(c=>c.k===f.k);if(!c)return {testa:mpTitolo('Spostamento','',mpIndietro()),corpo:''};
  const [i,n]=MP_MEZZI[c.tipo];
  return {testa:mpTitolo(c.da.nome+' → '+c.a.nome,esc(n+(c.min?' · '+inOre(c.min):'')+' · '+mpKm(c.km)+(c.tipo==='volo'||c.tipo==='treno'?' in linea d’aria':'')),mpIndietro('Chiudi'),mpNumero(ico(i,19),'grande')),corpo:(c.b?mpFila(mpTasto('ticket:'+c.b.id,'Ticket','Apri il biglietto','ink'),mpTasto('mpgiorno:'+boundDay(c.b.date),'CalendarDays','Quel giorno')):mpFila(mpTasto('task:ride'+c.s.id,'Plus','Aggiungi il trasporto','ink'),mpTasto('mpgiorno:'+c.s.start,'CalendarDays','Quel giorno')))+
   `<ul class="mp-fatti">${c.b?`<li>${ico('Clock3',16)}<span>${esc(short(c.b.date)+' alle '+c.b.dep+' → '+(c.b.end!==c.b.date?short(c.b.end)+' ':'')+'alle '+c.b.arr)}</span></li><li>${ico(isBooked(c.b)?'CalendarCheck2':'CircleAlert',16)}<span>${isBooked(c.b)?'Prenotato':'Da prenotare'}</span></li>`:`<li>${ico('CircleAlert',16)}<span>${c.manca?'Non hai ancora scelto come spostarti':'Lo spostamento è scritto nel programma'}</span></li>`}</ul>`+(c.tipo!=='volo'?'<small class="mp-piccolo">'+(c.tipo==='auto'&&mpStradaPronta(c.da.xy,c.a.xy,'Auto o taxi')?'La linea segue la strada vera.':'La linea è indicativa, non segue il percorso vero.')+'</small>':'')}
 },
 vicini(f){return {testa:mpTitolo(mpPlurale(f.ids.length,'cosa','cose')+' nello stesso posto','Scegline una',mpIndietro('Chiudi')),corpo:'<div class="mp-elenco">'+f.ids.map(id=>{const l=mpLuogo(id);return l?mpRiga('mpscegli:'+id,mpNumero(ico(l.icona||MP_ICONE[l.tipo],15),'icona'),l.nome,esc(l.attivita?.[0]?short(l.attivita[0].date)+(l.attivita[0].time?' alle '+l.attivita[0].time:''):l.dove||MP_TIPI[l.tipo]||''),ico('ChevronRight',16)):''}).join('')+'</div>'}},
 guai(){return {testa:mpTitolo('Da sistemare','Quello che non torna nel giro',mpIndietro('Chiudi')),corpo:'<div class="mp-elenco">'+mpGuaiViaggio().map(g=>mpRiga(g.fai,mpNumero(ico(g.ico,15),'icona s-conflitto'),g.testo,esc(g.sotto),ico('ChevronRight',16))).join('')+'</div>'}},
};
function mpApriFoglio(tipo,dati={},{altezza=1}={}){
 if(!mp.scelto&&!mp.foglio)mp.prima={altezza:mp.altezza,su:$('.mp-corpo')?.scrollTop||0};
 if(mp.foglio&&mp.foglio.tipo!==tipo){const f=mp.foglio,p=mp.punto;f.chiudi?.();mp.zona=null;if(tipo==='punto')mp.punto=p;mp.foglio=f}
 mp.dietro=mp.foglio?mp.dietro:mp.scelto;mp.foglio={tipo,...dati};mp.scelta=false;mp.ventaglio=tipo==='vicini'?mp.ventaglio:null;
 $('.mp-corpo').scrollTop=0;mpAggiorna();mpAltezza(altezza,{insegui:false})
}
const mpElencoVicini=l=>mpApriFoglio('vicini',{ids:l.map(x=>x.id)});
// Chiudendo un foglio si torna alla scheda da cui l'avevi aperto, se c'era
function mpTorna(){
 const era=mp.foglio;if(era&&mp.dietro&&mpLuogo(mp.dietro)){mpPulisci();mp.scelto=mp.dietro;mp.dietro=null;return mpAggiorna()}
 mp.dietro=null;mpDeseleziona()
}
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
 mpPercorso(da,{nome:l.nome,xy:l.xy},{mezzo:t&&t.da===da?t.mezzo:undefined,entro:!da.vivo&&v?.inizio||0,margine:v?.fissa?10:5,dopo:da.vivo&&v?.inizio||0})
}
