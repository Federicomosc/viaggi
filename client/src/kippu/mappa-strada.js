/* La mappa, 4 · Le strade vere (chieste al nostro server, che le tiene da parte) e la posizione dal vivo.
   Finché una strada non c'è si usa la stima dalla distanza, e si dice che è una stima */
const MP_VIE={'A piedi':'piedi','Bici':'bici','Auto o taxi':'auto','Mezzi':'mezzi'},MP_VIE_ICONE={'A piedi':'Footprints','Mezzi':'TramFront','Auto o taxi':'Car','Bici':'Bike'};
let mpStradeVersione=0,mpOraVersione=0;
const mpStrade=new Map(),mpInCorso=new Map(),mpFallite=new Map();
const mpChiaveStrada=(p,q,m)=>MP_VIE[m]+'|'+[...p,...q].map(n=>n.toFixed(4)).join();
const mpStradaPronta=(p,q,m)=>validXY(p)&&validXY(q)?mpStrade.get(mpChiaveStrada(p,q,m)):undefined;
// Le strade già chieste restano su questo telefono: servono anche senza rete
let mpDispensa;
const mpApriDispensa=()=>mpDispensa??=K.dispensa.leggi('strade').then(l=>{for(const [k,v] of l||[])if(!mpStrade.has(k))mpStrade.set(k,v);if(l?.length){mpStradeVersione++;mp.versione++;mpFraPoco()}}).catch(()=>{});   // valgono per tutti i giorni: si rifanno i conti, e si ridisegna senza aspettare l'orologio
let mpDaSalvare=0;
const mpTieniStrade=()=>{clearTimeout(mpDaSalvare);mpDaSalvare=setTimeout(()=>K.dispensa.scrivi('strade',[...mpStrade].filter(([,s])=>!s.vivo&&!s.soluzioni).slice(-600).map(([k,{altre,...s}])=>[k,s])).catch(()=>{}),1500)};
const mpStima=(m,p,q)=>m==='Bici'?Math.max(1,Math.round(distance(p,q)*1.3/14*60)):minutiDi(m,p,q);
// Un punto che è, o è stato, dove si trova la persona: al server si dice, così non lo tiene da parte
const mpPuntiVivi=new WeakSet(),mpVivo=xy=>mpPuntiVivi.has(xy);
async function mpChiedi(via,vivo=false){
 if(navigator.onLine===false)throw Error('Senza rete');
 return K.mappaApi(via,vivo)
}
const mpStradaDi=r=>({min:Math.max(1,Math.round(r.min)),km:r.km,salita:r.salita,passi:r.passi,fonte:r.fonte,linea:K.giro.decodifica(r.linea),altre:(r.altre||[]).map(mpStradaDi)});
let mpMezziSpenti=false;   // il server ha detto che gli orari dei mezzi non li dà: non si richiede a ogni tratto
function mpChiediStrada(p,q,m,{vivo=mpVivo(p)||mpVivo(q),quando=0,arrivo=false,rifai=false}={}){
 const turno=mpTurnoGPS,k=mpChiaveStrada(p,q,m),gia=mpStrade.get(k);if(gia&&!quando&&!rifai||m==='Mezzi'&&mpMezziSpenti)return Promise.resolve(gia||null);
 if(mpInCorso.has(k))return mpInCorso.get(k);
 if(Date.now()-(mpFallite.get(k)||0)<60000)return Promise.reject(Error('Riprova'));
 const capi='da='+p.map(n=>n.toFixed(vivo?4:5))+'&a='+q.map(n=>n.toFixed(5));
 const io=(m==='Mezzi'?mpChiedi('mezzi?'+capi+'&quando='+new Date(quando||Date.now()).toISOString()+(arrivo?'&arrivo=1':''),vivo).then(r=>{
   if(!r.attivo){mpMezziSpenti=true;return null}const s=r.soluzioni[0];if(!s)return null;
   return {min:s.min,km:s.km||distance(p,q)*1.3,piedi:s.piediKm||0,cambi:s.cambi,soluzioni:r.soluzioni,quando:quando||Date.now(),linea:s.tratte.flatMap(t=>t.linea6?K.giro.decodifica(t.linea6):[])}
  }):mpChiedi('strada?'+capi+'&mezzo='+MP_VIE[m],vivo).then(mpStradaDi))
  .then(s=>{if(vivo&&turno!==mpTurnoGPS)return null;if(s){if(s.linea.length<2)delete s.linea;if(vivo)s.vivo=true;mpStrade.set(k,s);if(!vivo)mpTieniStrade();mpStradeVersione++;mpFraPoco()}return s},e=>{mpFallite.set(k,Date.now());throw e}).finally(()=>mpInCorso.delete(k));
 mpInCorso.set(k,io);return io
}
// Le strade di una giornata, una dopo l'altra: se cambi giorno, quelle non ancora partite non partono
let mpFilaStrade=0;
async function mpStradeDel(d){
 const io=++mpFilaStrade;
 await mpApriDispensa();
 for(const t of mpTratti(d).filter(t=>!t.libro)){
  if(io!==mpFilaStrade||!mpMappa)return;
  if(!mpStradaPronta(t.da.xy,t.a.xy,t.mezzo))await mpChiediStrada(t.da.xy,t.a.xy,t.mezzo,{quando:t.v?.inizio,arrivo:true}).catch(()=>{})
 }
}
async function mpStradeViaggio(){
 const io=++mpFilaStrade;
 await mpApriDispensa();
 for(const c of mpCollegamenti().filter(c=>c.tipo==='auto'&&c.km<400)){
  if(io!==mpFilaStrade||!mpMappa)return;
  if(!mpStradaPronta(c.da.xy,c.a.xy,'Auto o taxi'))await mpChiediStrada(c.da.xy,c.a.xy,'Auto o taxi').catch(()=>{})
 }
}

// ---- La posizione dal vivo. Si accende solo se lo chiedi, e si spegne quando esci dalla mappa o metti via il telefono
// spenta · cerco · attiva (si aggiorna) · segui (la mappa ti sta dietro) · bussola (e gira con te) · persa · negata
const mpIo={stato:'spenta',xy:null,preciso:0,verso:null,quando:0,segno:null,ascolto:null};
const MP_DOVE={spenta:'Mostra la mia posizione',cerco:'Sto cercando la tua posizione',attiva:'Segui la mia posizione',segui:'Gira la mappa con me',bussola:'Smetti di girare la mappa',persa:'Segnale perso: riprova',negata:'Posizione non permessa'};
const mpFresca=()=>!mp.prova&&!!mpIo.xy&&['attiva','segui','bussola'].includes(mpIo.stato)&&Date.now()-mpIo.quando<300000;
function mpDove(){
 if(mpIo.stato==='spenta'||mpIo.stato==='negata')return mpAccendiPosizione(true);
 if(mpIo.stato==='cerco')return;
 if(mpIo.stato==='segui')return void mpBussolaTelefono();
 if(!mpFresca())return mpAccendiPosizione(true);
 mpStatoIo('segui');
 if(mpIo.xy)mpVai(mpIo.xy,Math.max(mpMappa?.getZoom()||0,15),500);
 if(mpMappa?.getBearing())mpMappa.easeTo({bearing:0,duration:mpAnima(350)})
}
function mpAccendiPosizione(segui=false){
 if(!navigator.geolocation)return toast('Posizione non disponibile su questo dispositivo.');
 mpIo.vuole=segui;mpPreferisci({posizione:1});mpStatoIo('cerco');mpAscoltaPosizione()
}
const mpServeFine=()=>['segui','bussola','cerco'].includes(mpIo.stato)||mp.vista==='adesso';
let mpTurnoGPS=0;
function mpAscoltaPosizione(){
 if(mpIo.ascolto!=null)navigator.geolocation.clearWatch(mpIo.ascolto);
 // Precisione alta solo mentre ti seguo o sei in «Adesso»: consuma molta più batteria
 const fine=mpIo.fine=mpServeFine(),turno=++mpTurnoGPS;
 mpIo.ascolto=navigator.geolocation.watchPosition(p=>{if(turno===mpTurnoGPS)mpArrivata(p)},e=>{
  if(turno!==mpTurnoGPS)return;
  if(e.code===1){mpSpegniPosizione(false);mpStatoIo('negata');mpPreferisci({posizione:0});toast('La posizione non è permessa. Si può accendere dalle impostazioni del browser; la mappa funziona lo stesso.')}
  else if(mpIo.stato!=='persa'){if(mpIo.stato==='segui'||mpIo.stato==='bussola')mpIo.vuole=true;mpStatoIo('persa');if(!mpIo.xy)toast('Non riesco a trovare la tua posizione. Prova all’aperto.')}
 },{enableHighAccuracy:fine,maximumAge:fine?4000:20000,timeout:20000})
}
function mpSpegniPosizione(dimentica=true){
 if(mpIo.ascolto!=null)navigator.geolocation.clearWatch(mpIo.ascolto);
 mpIo.ascolto=null;mpIo.segno?.remove();mpIo.segno=null;mpFonte('mp-preciso',[]);mpBussolaVia();
 mpTurnoGPS++;Object.assign(mpIo,{xy:null,rotta:null,verso:null,quando:0,campione:0,preciso:0,vuole:false});
 for(const [k,s] of mpStrade)if(s.vivo)mpStrade.delete(k);
 mp.qui=null;
 if(dimentica){mpPreferisci({posizione:0});mpStatoIo('spenta')}
}
// Se l'avevi già accesa e il browser l'ha già permessa, si riaccende da sola: non compare nessuna domanda
async function mpRiprendiPosizione(){
 if(!mpPreferenze().posizione||!navigator.permissions||mpIo.ascolto!=null)return;
 const p=await navigator.permissions.query({name:'geolocation'}).catch(()=>null);
 if(p?.state==='granted'&&mpMappa&&nav==='map'){mpIo.vuole=false;if(mpIo.stato==='spenta')mpStatoIo('cerco');mpAscoltaPosizione()}
}
function mpStatoIo(s){
 if(mpIo.stato===s)return;mpIo.stato=s;
 const b=$('.mp-dove');if(b){b.dataset.stato=s;b.setAttribute('aria-label',MP_DOVE[s]);b.title=MP_DOVE[s];b.innerHTML=ico(s==='bussola'?'Compass':s==='segui'||s==='attiva'?'Navigation':'LocateFixed',20)}
 mpIo.segno?.getElement().classList.toggle('persa',s==='persa');if(s!=='bussola')mpBussolaVia();
 if(mpIo.ascolto!=null&&s!=='persa'&&mpIo.fine!==mpServeFine())mpAscoltaPosizione();
 mpFraPoco()
}
const mpSospendi=()=>{if(mpIo.stato==='segui'||mpIo.stato==='bussola')mpStatoIo('attiva')};
const mpCerchio=(xy,m)=>{const r=m/111320,c=Math.cos(xy[0]*Math.PI/180)||.01;return [Array.from({length:41},(_,i)=>{const a=i/20*Math.PI;return [xy[1]+Math.cos(a)*r/c,xy[0]+Math.sin(a)*r]})]};
function mpArrivata({coords:c,timestamp=Date.now()}){
 // Il browser limita già l’età con maximumAge. Confronta tra loro solo gli orari GPS.
 if(!validXY([c.latitude,c.longitude])||timestamp<(mpIo.campione||0))return;
 const prima=mpIo.xy,xy=[c.latitude,c.longitude];
 mpIo.xy=xy;mpPuntiVivi.add(xy);mpIo.preciso=c.accuracy||0;mpIo.campione=timestamp;mpIo.quando=Date.now();if(Number.isFinite(c.heading)&&c.speed>.7)mpIo.verso=c.heading;
 if(mpIo.stato==='cerco'||mpIo.stato==='persa')mpStatoIo(mpIo.vuole?'segui':'attiva');
 mpRegistra(xy);
 if(!mpMappa||nav!=='map')return;
 if(!mpIo.segno){const el=document.createElement('div');el.className='mp-io';el.innerHTML='<i></i><b></b>';el.setAttribute('aria-label','La tua posizione');mpIo.segno=new maplibregl.Marker({element:el,rotationAlignment:'map',pitchAlignment:'map'}).setLngLat(lngLat(xy)).addTo(mpMappa)}
 mpIo.segno.setLngLat(lngLat(xy));mpGiraIo();
 mpFonte('mp-preciso',mpIo.preciso>12?[{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:mpCerchio(xy,mpIo.preciso)}}]:[]);
 if((mpIo.stato==='segui'||mpIo.stato==='bussola')&&!mpGesto){mpIo.vuole=false;mpVai(xy,prima?mpMappa.getZoom():Math.max(mpMappa.getZoom(),15),600)}
 mpVicino();
 if(!prima||distance(prima,xy)>.03)mpFraPoco()
}
const mpGiraIo=()=>{const m=mpIo.segno;if(!m)return;m.getElement().classList.toggle('verso',mpIo.verso!=null);if(mpIo.verso!=null)m.setRotation(mpIo.verso)};
// Orientamento: la mappa gira come il telefono. Su iPhone serve un permesso a parte, che si chiede col tocco
let mpAgo=null,mpUltimoAgo=0;
async function mpBussolaTelefono(){
 const D=window.DeviceOrientationEvent;
 if(!D)return toast('Questo dispositivo non ha la bussola.');
 if(D.requestPermission&&await D.requestPermission().catch(()=>'no')!=='granted')return toast('La bussola non è permessa.');
 let sentita=false;
 mpAgo=e=>{
  const g=e.webkitCompassHeading??(e.absolute&&e.alpha!=null?360-e.alpha:null);if(g==null)return;sentita=true;
  const ora=performance.now();if(ora-mpUltimoAgo<120)return;mpUltimoAgo=ora;mpIo.verso=g;mpGiraIo();
  if(mpIo.stato==='bussola'&&mpMappa)mpMappa.easeTo({bearing:g,duration:mpAnima(160),easing:t=>t})
 };
 for(const ev of ['deviceorientationabsolute','deviceorientation'])addEventListener(ev,mpAgo);
 mpStatoIo('bussola');setTimeout(()=>{if(!sentita&&mpIo.stato==='bussola'){mpStatoIo('segui');toast('Questo dispositivo non ha la bussola.')}},1500)
}
function mpBussolaVia(){if(!mpAgo)return;for(const ev of ['deviceorientationabsolute','deviceorientation'])removeEventListener(ev,mpAgo);mpAgo=null}

// Un percorso dal vivo vale solo per la stessa destinazione e una partenza ancora vicina.
const mpRottaValida=(r,da,v,mezzo)=>!!r&&r.id===v.id&&r.mezzo===mezzo&&r.vivo===!!da.vivo&&
 r.meta===v.xy.join()&&distance(r.da,da.xy)<.08&&Date.now()-r.quando<120000;
// ---- Adesso: dove vai, quanto ci vuole, quando partire
function mpAdesso(){
 const oggi=mpOggi();if(!oggi)return null;
 const ora=mpAdessoMs(),{voci,partenza,rientro}=mpGiornata(oggi),{stati}=mpStati(oggi,ora);
 const buone=voci.filter(v=>!v.annullata&&v.xy&&!(v.vago&&!v.mezzo)&&!(v.limite&&v.b?.type==='hotel'&&v.r.time===v.b.arr));
 const inCorso=buone.filter(v=>stati.get(v.id)==='adesso'&&!v.limite),corso=inCorso.find(v=>v.mezzo)||inCorso[0],dopo=buone.filter(v=>!['fatta','adesso','annullata'].includes(stati.get(v.id)));
 const v=(mp.verso&&dopo.find(x=>x.id===mp.verso))||dopo.find(x=>x.inizio&&!x.limite)||dopo[0]||null;
 const meta=v||(rientro?.xy&&!rientro.vago?{id:'casa',nome:rientro.nome,xy:rientro.xy,luogo:rientro.luogo,b:rientro.b,casa:true}:null);if(!meta)return {oggi,corso};
 const ultima=buone.filter(x=>stati.get(x.id)==='fatta').at(-1),viaggia=corso?.mezzo&&corso!==v&&corso.arrivo,da=viaggia?{nome:corso.a.nome,xy:corso.arrivo}:mpFresca()?{nome:'dove sei',xy:mpIo.xy,vivo:true}:corso&&corso!==v?{nome:corso.nome,xy:corso.xy}:ultima?{nome:ultima.nome,xy:ultima.arrivo||ultima.xy}:partenza?.xy?{nome:partenza.nome,xy:partenza.xy}:null;
 const r={oggi,corso,v:meta,da,dopo:dopo.filter(x=>x!==v)};
 if(da&&!lontano(da.xy,meta.xy)){
  const via=mpMezzo(da.xy,meta.xy,meta.r?.via),s=da.vivo?(mpRottaValida(mpIo.rotta,da,meta,via)?mpIo.rotta.s:null):mpStradaPronta(da.xy,meta.xy,via);
  Object.assign(r,{mezzo:via,strada:s,min:s?s.min:mpStima(via,da.xy,meta.xy),km:s?s.km:distance(da.xy,meta.xy)*1.3,stima:!s,qui:da.vivo&&mpIo.preciso<=100&&distance(da.xy,meta.xy)*1000<90});
  if(meta.inizio){
   // Con un biglietto a orario si parte con dieci minuti di anticipo, se no cinque
   r.margine=meta.fissa?10:5;r.parti=meta.inizio-(r.min+(r.qui?0:r.margine))*60000;r.libero=Math.floor((r.parti-ora)/60000);r.ritardo=r.qui?0:Math.ceil((Math.max(ora,viaggia&&corso.fine||0)+r.min*60000-meta.inizio)/60000)   // su un treno si conta da quando arriva
  }
 }
 return r
}
// La strada da dove sei si rifà se ti sei mosso di 80 metri, o dopo due minuti. La posizione non resta sul server
function mpRottaViva(){
 const a=mpAdesso();if(!a?.da||!a.mezzo||a.strada&&!a.da.vivo)return;
 const v=mpIo.rotta,id=a.v.id;if(mpRottaValida(v,a.da,a.v,a.mezzo))return;
 const mia={id,mezzo:a.mezzo,da:a.da.xy,quando:Date.now(),vivo:!!a.da.vivo,meta:a.v.xy.join(),s:null};mpIo.rotta=mia;
 mpChiediStrada(a.da.xy,a.v.xy,a.mezzo,{vivo:mia.vivo,rifai:mia.vivo}).then(s=>{
  if(mpIo.rotta===mia&&s){mia.s=s;mpFraPoco()}
 }).catch(()=>{mia.quando-=60000})
}
// Arrivato, e poi andato via: si propone di segnarla come fatta, non lo si fa da soli
function mpVicino(){
 const oggi=during();if(!oggi||mp.prova||mpIo.preciso>100)return;
 const {voci}=mpGiornata(oggi),qui=voci.find(v=>v.xy&&!v.vago&&!v.annullata&&!v.mezzo&&!v.limite&&distance(v.xy,mpIo.xy)*1000<Math.max(80,Math.min(160,mpIo.preciso)));
 if(qui){if(mp.qui!==qui.id){mp.qui=qui.id;mpVibra(14);mpFraPoco()}}
 else if(mp.qui){const v=voci.find(v=>v.id===mp.qui);if(!v?.xy||distance(v.xy,mpIo.xy)>.25){mp.lasciata=v&&!v.fatta?v.id:null;mp.qui=null;mpFraPoco()}}
}
