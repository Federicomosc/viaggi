/* La mappa, 2 · La cartina (MapLibre): una sola, che passa da una pagina all'altra. Colori, camera, segnaposti e linee.
   MapLibre vuole [lng, lat]; i nostri punti sono [lat, lng] */
const lngLat=p=>[p[1],p[0]];
// Le misure della finestra si tengono qui: chiederle al browser dopo aver scritto nella pagina lo obbliga a impaginare tutto da capo, e queste si chiedono decine di volte per tocco
let mpFinestra=[window.innerWidth,window.innerHeight];
window.addEventListener('resize',()=>{mpFinestra=[window.innerWidth,window.innerHeight]},true);   // prima di chi ridisegna
const mpLargo=()=>mpFinestra[0]>860,mpFianco=()=>!mpLargo()&&mpFinestra[0]>=640;   // tablet in piedi e telefono di traverso: il pannello sta a sinistra e lascia libera la cartina
let mpMappa=null,mpCarta=null,mpGiro=0,mpNodi=new Map(),mpFigli=[],mpTocchi=[],mpFermo=0;

// ---- I colori. Lo stile è quello a colori di OpenFreeMap (gratis e senza chiave): qui si smorza, e se ne fa una versione disegnata per il buio
const MP_TINTE={
 colori:{terra:'#f5f1e8',acqua:'#a8cbe4',verde:'#cfe2bd',bosco:'#c0daac',casa:'#e4ddd1',via:'#ffffff',viale:'#fbeab8',auto:'#f6d196',orlo:'#dccdb4',rotaia:'#b9b5ae',nome:'#2d3239',tenue:'#666b70',alone:'#ffffffe0',confine:'#8d8a92',mare:'#47678c',ombra:.45},
 chiara:{terra:'#f7f6f3',acqua:'#cbdce8',verde:'#e3ecdb',bosco:'#dbe7d2',casa:'#ebe9e4',via:'#ffffff',viale:'#fdf8ea',auto:'#f8ecd4',orlo:'#dcd9d2',rotaia:'#cfccc6',nome:'#50555c',tenue:'#83878c',alone:'#ffffffe0',confine:'#b3b1b6',mare:'#6d86a0',ombra:.2},
 scura:{terra:'#1f2123',acqua:'#14252b',verde:'#20332d',bosco:'#1d2f2a',casa:'#2b2d30',via:'#383b3e',viale:'#4b4e52',auto:'#5e6164',orlo:'#17181a',rotaia:'#55585c',nome:'#dfe4ea',tenue:'#a2abb7',alone:'#11161ddd',confine:'#66707e',mare:'#7ea2c4',ombra:0},
};
const mpBuio=()=>{const c=mpPreferenze().carta;return c==='scura'||c==='satellite'||c==='standard'&&temaVero()==='dark'};
const mpTintaDi=()=>{const c=mpPreferenze().carta;return MP_TINTE[c==='chiara'||c==='semplice'?(temaVero()==='dark'&&c==='semplice'?'scura':'chiara'):mpBuio()?'scura':'colori']};
const MP_RUOLI=[[/^background$/,'terra'],[/^water$|^waterway_(tunnel|river|other)/,'acqua'],[/wood/,'bosco'],[/^park$|grass|pitch|track$|cemetery|wetland/,'verde'],[/residential|hospital|school|sand|aeroway_fill|landcover_ice/,'terra'],[/^building/,'casa'],[/casing/,'orlo'],[/rail/,'rotaia'],[/motorway/,'auto'],[/trunk|secondary|_link$/,'viale'],[/^(road|bridge|tunnel)|aeroway/,'via'],[/^boundary/,'confine']];
const MP_ATLANTE=t=>({version:8,sources:{terra:{type:'geojson',data:EARTH},giappone:{type:'geojson',data:JP}},layers:[
 {id:'mare',type:'background',paint:{'background-color':t.acqua}},
 ...['terra','giappone'].flatMap(source=>[{id:source,type:'fill',source,paint:{'fill-color':t.terra}},{id:source+'-bordo',type:'line',source,paint:{'line-color':t.confine,'line-width':.7,'line-opacity':.6}}])
]});
// I nomi delle vie piccole e dei rioni arrivano solo da vicino: prima vengono i luoghi del viaggio
const MP_NOMI_DA=[[/^label_other/,15.5],[/highway-name-major/,14],[/highway-name-(minor|path)/,16.5]];
let mpStileBase;
function mpStileOnline(){
 if(navigator.onLine===false)return null;
 if(mpStileBase)return mpStileBase;
 const richiesta=fetch('https://tiles.openfreemap.org/styles/liberty',{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)})
  .then(r=>{if(!r.ok)throw Error();return r.json()})
  .catch(()=>{
   // Un vecchio errore non deve scartare lo stile già ottenuto al ritorno della rete.
   setTimeout(()=>{if(mpStileBase===richiesta)mpStileBase=null},15000);
   return null
  });
 return mpStileBase=richiesta
}
window.addEventListener('online',()=>{mpStileBase=null;if(mpCarta?.atlante&&mpMappa)void mpCambiaStile()});
const mpStileAtlante=async()=>{await K.atlante();return MP_ATLANTE(mpTintaDi())};
async function mpStile(){
 const base=await mpStileOnline()||await mpStileCopia(),t=mpTintaDi(),{carta,livelli,tre}=mpPreferenze(),sat=carta==='satellite',semplice=carta==='semplice';
 if(!base)return mpStileAtlante();   // senza rete e senza cartina scaricata: l'atlante che abbiamo in casa
 const poi=livelli.poi||livelli.servizi,layers=[];
 for(const s of base.layers){
  // Via cartelli, sensi unici e negozi: i posti li mettiamo noi, a meno che tu non li voglia
  if(/shield|one_way/.test(s.id)||/^poi_r/.test(s.id)&&!poi||s.id==='poi_transit'&&!livelli.metro&&!livelli.servizi)continue;
  if(s.id==='natural_earth'||s.id==='building-3d'&&(!tre||semplice)||semplice&&(/^building|path|minor|service|street|highway-name-(path|minor)/.test(s.id)))continue;
  if(sat&&s.type!=='symbol'&&!/^boundary/.test(s.id))continue;
  const l={...s,paint:{...s.paint}},ruolo=MP_RUOLI.find(([re])=>re.test(s.id))?.[1];
  if(l.type==='fill'&&ruolo){l.paint['fill-color']=t[ruolo];if(ruolo==='casa')l.paint['fill-outline-color']=t.orlo;delete l.paint['fill-pattern']}
  if(l.type==='line'&&ruolo)l.paint['line-color']=ruolo==='rotaia'&&livelli.metro?'#7a6bb0':t[ruolo];
  if(l.type==='background')l.paint['background-color']=t.terra;
  if(l.type==='fill-extrusion'){l.paint['fill-extrusion-color']=t.casa;l.paint['fill-extrusion-opacity']=.82}
  if(l.type==='symbol'){
   l.paint['text-color']=/water/.test(s.id)?t.mare:/label_(city|country|town)|major/.test(s.id)?t.nome:t.tenue;l.paint['text-halo-color']=t.alone;l.paint['text-halo-width']=1.3;delete l.paint['text-halo-blur'];
   // In italiano se c'è, se no in lettere latine: "Osaka" invece di "Osaka 大阪"
   const z=MP_NOMI_DA.find(([re])=>re.test(s.id))?.[1];if(z)l.minzoom=Math.max(s.minzoom||0,z);if(/highway-name|label_other/.test(s.id))l.paint['text-opacity']=.7;
   if(JSON.stringify(s.layout?.['text-field']??'').includes('name'))l.layout={...s.layout,'text-field':['coalesce',['get','name:it'],['get','name:latin'],''],...(s.id==='label_other'?{'text-transform':'none'}:{})}
  }
  layers.push(l)
 }
 const sources={openmaptiles:base.sources.openmaptiles};
 if(sat){
  // Sentinel-2 del 2016: l'unica annata con licenza libera (CC BY 4.0). 10 metri per punto: buona per una città, non per un portone
  sources.satellite={type:'raster',tileSize:256,maxzoom:14,tiles:['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg']};
  layers.unshift({id:'satellite',type:'raster',source:'satellite'})
 }
 const pronto={...base,sources,layers};
 return (await mpLeggiPacchi()).length?mpStileOffline(pronto):pronto
}
const mpNomeStile=()=>{const p=mpPreferenze(),l=p.livelli;return [p.carta,mpBuio(),p.tre,l.poi,l.metro,l.servizi,p.linee,p.tempi,p.testo].join()};
const MP_CREDITI={strade:'<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>',satellite:'<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> di EOX IT Services GmbH (contiene dati Copernicus Sentinel 2016 modificati, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>) · '};
const MP_OSM='<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">segnala un errore</a>';

// ---- Le linee e le zone, sopra allo stile e sotto ai nomi
const mpVuoto={type:'FeatureCollection',features:[]};
const MP_FONTI=['mp-posti','mp-zone','mp-preciso','mp-traccia','mp-tratte','mp-steli'];
function mpStrati(atlante){
 const buio=mpBuio(),orlo=buio?'#0e141b':'#ffffff',di=(...t)=>['in',['get','tipo'],['literal',t]],pieno=['!',['get','stima']];
 const forza={leggere:.7,normali:1,forti:1.35}[mpPreferenze().linee],velata={leggere:.55,normali:1,forti:1}[mpPreferenze().linee],scelta=['get','scelta'];
 const largo=['case',scelta,6*forza,4*forza],giro={'line-cap':'round','line-join':'round'},velo=['case',scelta,1,['get','fatta'],.38*velata,['get','spenta'],.3*velata,velata];
 const linea=(id,filter,paint,layout=giro)=>({id,type:'line',source:'mp-tratte',filter,layout,paint:{'line-color':['get','colore'],'line-width':largo,'line-opacity':velo,...paint}});
 // Tre modi di disegnare, uno per ogni cosa che sappiamo: piena = la strada vera, sottile a trattini e curva = una stima, a puntini = ancora da organizzare
 return [
  {id:'mp-zone',type:'fill',source:'mp-zone',paint:{'fill-color':buio?'#5f9ee6':'#1160a4','fill-opacity':.1}},
  {id:'mp-zone-bordo',type:'line',source:'mp-zone',paint:{'line-color':buio?'#8fbdf0':'#1160a4','line-width':1.4,'line-opacity':.75}},
  ...(atlante?[]:[{id:'mp-zone-nome',type:'symbol',source:'mp-zone',layout:{'symbol-placement':'line','symbol-spacing':260,'text-field':['concat',['to-string',['get','min']],' min'],'text-font':['Noto Sans Bold'],'text-size':12},paint:{'text-color':buio?'#cfe3fa':'#0d4a80','text-halo-color':orlo,'text-halo-width':1.8}}]),
  {id:'mp-preciso',type:'fill',source:'mp-preciso',paint:{'fill-color':'#1f7ae0','fill-opacity':.14}},
  {id:'mp-traccia',type:'line',source:'mp-traccia',layout:giro,paint:{'line-color':'#8a5bd0','line-width':3,'line-opacity':.8}},
  linea('mp-orlo',['all',pieno,di('treno','auto','mezzi','volo')],{'line-color':orlo,'line-width':['+',largo,2.6],'line-opacity':['*',velo,.85]}),
  linea('mp-piena',['all',pieno,di('treno','auto','mezzi','volo','traghetto')],{}),
  linea('mp-piedi',['all',pieno,di('piedi')],{'line-dasharray':[.1,1.8],'line-width':['case',scelta,6.4*forza,4.6*forza]}),
  linea('mp-stima',['all',['get','stima'],['!',di('boh')]],{'line-dasharray':[2.6,2.4],'line-width':['case',scelta,3.4*forza,2*forza],'line-opacity':['*',velo,['case',scelta,1,.7]]},{'line-cap':'butt','line-join':'round'}),
  linea('mp-boh',di('boh'),{'line-dasharray':[.1,2.6],'line-width':['case',scelta,4*forza,3*forza]}),
  ...(atlante||!mpPreferenze().tempi?[]:[{id:'mp-tempi',type:'symbol',source:'mp-tratte',minzoom:11,filter:['!=',['get','dice'],''],layout:{'symbol-placement':'line-center','text-field':['get','dice'],'text-font':['Noto Sans Bold'],'text-size':12,'text-rotation-alignment':'viewport','text-offset':[0,-.9]},paint:{'text-color':['get','colore'],'text-halo-color':orlo,'text-halo-width':2,'text-opacity':velo}}]),
  {id:'mp-steli',type:'line',source:'mp-steli',paint:{'line-color':buio?'#dfe4ea':'#202427','line-width':1.5,'line-opacity':.7}},
 ]
}
// I posti di Esplora stanno sopra a tutto: un puntino per ognuno, e il bollo col nome dove c'è spazio
const mpStratiPosti=()=>[
 {id:'mp-posti-punti',type:'circle',source:'mp-posti',minzoom:13,paint:{'circle-radius':3.6,'circle-color':['get','colore'],'circle-stroke-color':'#fff','circle-stroke-width':1.2,'circle-opacity':['case',['==',['get','vela'],1],.35,1],'circle-stroke-opacity':['case',['==',['get','vela'],1],.35,1]}},
 {id:'mp-posti',type:'symbol',source:'mp-posti',minzoom:13.5,layout:{'icon-image':['get','icona'],'icon-padding':8,'symbol-sort-key':['get','ordine'],'text-field':['get','nome'],'text-font':['Noto Sans Bold'],'text-size':12*{piccolo:.88,normale:1,grande:1.2}[mpPreferenze().testo],'text-max-width':8,'text-variable-anchor':['left','right','top','bottom'],'text-radial-offset':1.35,'text-justify':'auto','text-optional':true},paint:{'text-color':mpBuio()?'#f1efe9':'#23282d','text-halo-color':mpBuio()?'#0e141b':'#ffffff','text-halo-width':1.6,'icon-opacity':['case',['==',['get','vela'],1],.35,1],'text-opacity':['case',['==',['get','vela'],1],.25,1]}}
];
const mpDati={};
function mpFonte(id,features){
 if(!features.length&&!mpDati[id]?.features.length)return;   // da vuoto a vuoto: ogni invio farebbe rifare le piastrelle
 mpDati[id]={type:'FeatureCollection',features};mpMappa?.getSource(id)?.setData(mpDati[id])
}
// Lo stile cambia (tema, satellite, 3D) e le nostre linee restano al loro posto
function mpVestiStile(stile){
 const nostri=Object.fromEntries(MP_FONTI.map(f=>[f,{type:'geojson',data:mpDati[f]||mpVuoto}])),primo=stile.layers.findIndex(l=>l.type==='symbol'),strati=[...stile.layers];
 strati.splice(primo<0?strati.length:primo,0,...mpStrati(!!stile.sources.terra));if(!stile.sources.terra)strati.push(...mpStratiPosti());
 return {...stile,projection:{type:'globe'},sources:{...stile.sources,...nostri},layers:strati}
}
async function mpCambiaStile(){
 if(!mpCarta||mpCarta.stile===mpNomeStile()&&!mpCarta.atlante)return;
 const nome=mpNomeStile(),stile=await mpStile();
 if(!mpCarta||nome!==mpNomeStile()||mpCarta.stile===nome&&mpCarta.atlante&&stile.sources.terra)return;
 mpCarta.stile=nome;mpCarta.atlante=!!stile.sources.terra;
 mpCarta.map.setStyle(mpVestiStile(stile),{diff:true});
 mpInclina();mpCrediti();mpDisegna(true)
}

// ---- Accendere la cartina
let mpCaricamento;
function mpLibreria(){
 if(mpCaricamento)return mpCaricamento;
 // Senza WebGL 2 la libreria non dà errore: la mappa resterebbe vuota per sempre
 const prova=document.createElement('canvas').getContext('webgl2');
 if(!prova)return Promise.reject(Error('WebGL'));
 prova.getExtension('WEBGL_lose_context')?.loseContext();
 return mpCaricamento=K.mappa().then(m=>{window.maplibregl=m;mpProtocollo()}).catch(e=>{mpCaricamento=null;throw e})
}
async function mpPrendi(div){
 if(mpCarta)return mpCarta.pronta;   // c'è già: rifare la prova di WebGL a ogni ritorno creava un contesto grafico in più ogni volta
 // Con la rete lenta si parte dall'atlante, e la cartina vera entra quando arriva
 let lento;const presto=mpStile();presto.finally(()=>clearTimeout(lento)).catch(()=>{});
 const [stile]=await Promise.all([Promise.race([presto,new Promise(ok=>{lento=setTimeout(ok,1500)}).then(mpStileAtlante)]),mpLibreria()]);
 if(mpCarta)return mpCarta.pronta;
 const nodo=document.createElement('div');nodo.className='cartina';div.prepend(nodo);
 const map=new maplibregl.Map({container:nodo,style:mpVestiStile(stile),center:[14,35],zoom:1,minZoom:.6,maxZoom:18.5,maxPitch:65,attributionControl:false,locale:{'Map.Title':'Cartina del viaggio'},trackResize:false,fadeDuration:180,dragRotate:true});
 map.setMissingStyleImageResolver(id=>mpIconaPosto(map,id));
 const c=mpCarta={map,nodo,w:0,h:0,stile:mpNomeStile(),atlante:!!stile.sources.terra};
 return c.pronta=new Promise(ok=>map.once('style.load',ok)).then(()=>c)
}
// Prima che la si apra, mentre l'app non fa altro: libreria, cartina e piastrelle del viaggio, in un angolo che non si vede. Se arriva prima un tocco su «Mappa», vince quello.
// Chi risparmia dati, o ha un telefono con poca memoria, non la prepara: si accende al tocco, come sempre
async function mpPrepara(){
 if(mpCarta||mpMappa||!T.id||navigator.connection?.saveData||navigator.deviceMemory<4)return;
 const richiesta=mpStileOnline();
 if(!await richiesta){if(mpStileBase===richiesta)mpStileBase=null;return}   // al tocco ci si riprova
 if(mpCarta||mpMappa)return;
 // Grande come sarà nella pagina: con altre misure l'inquadratura cambia, e si scaricherebbero piastrelle che poi non servono
 const w=mpLargo()?($('main')?.clientWidth||mpFinestra[0])-2-mpPanLargo():mpFinestra[0],h=mpFinestra[1]-($('.topbar')?.offsetHeight||0)-(mpLargo()?27:$('.tabs')?.offsetHeight||0);
 const div=document.createElement('div');div.className='mp-riposo';div.inert=true;div.style.cssText=`position:fixed;left:0;top:0;width:${w}px;height:${h}px;visibility:hidden;pointer-events:none;z-index:-1`;document.body.append(div);
 try{
  const c=await mpPrendi(div);if(mpMappa||c.nodo.parentNode!==div)return;
  mp.giorno||=boundDay(day);if(!mp.viaggio){mp.vista=mpVistaIniziale();if(mp.vista==='giorno')mp.giorno=during()}
  if(!mpMisure.h)mpMisure.livelli=[96,Math.round(h*.46),h-70];
  mpMappa=c.map;c.w=w;c.h=h;mpInquadraVista(false);mpMappa=null;
  await Promise.race([c.map.once('idle'),new Promise(ok=>setTimeout(ok,20000))]);
  if(c.nodo.parentNode===div)c.nodo.remove()
 }catch{}finally{div.remove()}
}
// Mette la cartina in una pagina. `piccola`: quella del Programma, che si guarda e basta
async function mpMonta(div,piccola=false){
 const turno=++mpGiro;let c;
 // Nel Programma, un giorno senza luoghi (o in volo) mostra la Terra dallo spazio invece di una cartina vuota
 const vuoto=piccola&&!mpGiornata(day).voci.some(v=>v.xy&&!v.vago&&!v.mezzo);if(vuoto)await K.atlante().catch(()=>{});
 if(turno!==mpGiro||!div.isConnected)return;
 const togliGlobo=vuoto&&typeof EARTH!=='undefined'?globo(div):null;
 try{c=await mpPrendi(div);div.querySelector('.nomap')?.remove()}catch(e){if(div.isConnected&&!togliGlobo&&!div.querySelector('.nomap'))div.insertAdjacentHTML('beforeend','<p class="nomap">'+(e.message==='WebGL'?'La mappa non si apre su questo browser.':'La mappa non si è caricata: riprova quando c’è rete.')+' I luoghi sono nell’elenco.</p>');return}
 if(turno!==mpGiro||!div.isConnected)return;
 const map=mpMappa=c.map;if(c.nodo.parentNode!==div)div.prepend(c.nodo);
 let largo=div.clientWidth,alto=div.clientHeight,attesa;
 c.piccola=piccola;if(c.w!==largo||c.h!==alto){c.w=largo;c.h=alto;map.resize()}   // ridimensionare svuota la tela anche a misure uguali
 for(const [k,su] of [['scrollZoom',!piccola],['dragRotate',!piccola],['touchPitch',!piccola]])su?map[k].enable():map[k].disable();
 mpInquadraVista(false);mpAscolta(map,piccola);if(!c.aperta){c.aperta=true;K.atlanteDaParte()}
 const occhio=new ResizeObserver(()=>{clearTimeout(attesa);attesa=setTimeout(()=>{
  if(turno!==mpGiro||!div.clientWidth||largo===div.clientWidth&&alto===div.clientHeight)return;
  c.w=largo=div.clientWidth;c.h=alto=div.clientHeight;map.resize();if(!piccola)mpTieniInVista(0);mpDisegnaSegni()
 },90)});
 occhio.observe(div);mpTocchi.push(()=>{clearTimeout(attesa);occhio.disconnect()});
 mpGruppi={};mpCrediti();void mpCambiaStile();
 if(piccola)mpDisegna();   // nella pagina Mappa disegna mpMostra, quando il pannello ha la sua altezza
 if(togliGlobo){const via=()=>{togliGlobo();map.off('movestart',via)};map.on('movestart',via);mpTocchi.push(()=>map.off('movestart',via))}
 return map
}
// Fuori dalla pagina la cartina si ferma: niente ascolti, niente segnaposti, niente animazioni
function mpSmonta(){
 mpGiro++;for(const via of mpTocchi.splice(0))via();for(const n of mpIcone.values())n.m.remove();mpIcone.clear();
 if(!mpMappa)return;
 mpMappa.stop();for(const n of mpNodi.values())n.m.remove();mpNodi=new Map();mpFigli.forEach(m=>m.remove());mpFigli=[];
 mpCarta.nodo.remove();mpMappa=null
}
function mpCrediti(){
 const div=mpCarta&&(!mpCarta.piccola&&$('.mp-crediti')||mpCarta.nodo.parentNode);if(!div)return;
 let c=div.querySelector('.credits');if(!c){c=document.createElement('div');c.className='credits';div.append(c)}
 c.innerHTML=mpCarta.atlante?'Natural Earth':(mpPreferenze().carta==='satellite'?MP_CREDITI.satellite:'')+MP_CREDITI.strade
}
let mpPasso=0;
const mpGradino=()=>Math.round(mpMappa.getZoom()*2)/2;   // i gruppi si rifanno a mezzi passi di zoom, così non tremano mentre pizzichi
function mpAscolta(map,piccola){
 const su=(ev,fn)=>{map.on(ev,fn);mpTocchi.push(()=>map.off(ev,fn))};
 let attesa=0,lungo=0,giu=null,preso=false;
 su('zoom',()=>{if(mpGradino()!==mpPasso&&!attesa)attesa=requestAnimationFrame(()=>{attesa=0;if(mpMappa)mpDisegnaSegni(true)})});
 // panBy durante la tirata emette moveend a ogni fotogramma. I segni seguono già la cartina.
 su('moveend',()=>{
  if(!mpMappa)return;
  cancelAnimationFrame(attesa);attesa=0;
  if(mpGesto&&mpTirata){mpTirata.spostata=true;return}
  mpDisegnaSegni();if(!piccola)mpGuardaZona()
 });
 su('rotate',()=>mpBussola());su('pitch',()=>mpBussola());
 mpTocchi.push(()=>{cancelAnimationFrame(attesa);clearTimeout(lungo)});
 if(piccola){su('click',()=>mpApri('giorno',day));return}
 // Chi muove la mappa con le dita la comanda: «Seguimi» si mette in pausa
 su('dragstart',()=>{mp.mossa=true;mpSospendi()});su('zoomstart',e=>{if(e.originalEvent){mp.mossa=true;mpSospendi()}});
 su('click',e=>{if(preso){preso=false;return}const posto=mpPostoSotto(e.point);if(posto)return mpApriPosto(posto);const apri=mpLineaSotto(e.point);if(apri)return void mpFai(...apri.split(':'));mpToccoVuoto(e)});
 // I posti nuovi entrano appena arriva il loro pezzo di cartina
 su('sourcedata',e=>{if(e.sourceId==='openmaptiles'&&e.tile&&mp.vista==='esplora')mpRinfrescaFra(140)});
 su('mousemove',e=>{if(mp.vista==='esplora'&&!map.isMoving())map.getCanvas().style.cursor=mpPostoSotto(e.point)?'pointer':''});
 const premi=e=>{
  clearTimeout(lungo);preso=false;
  if(e.originalEvent?.touches?.length!==1){giu=null;return}
  giu=e.point;lungo=setTimeout(()=>{if(!giu)return;preso=true;giu=null;mpVibra(12);mpPuntoLibero([e.lngLat.lat,e.lngLat.wrap().lng])},520)
 };
 su('touchstart',premi);
 su('touchmove',e=>{if(giu&&Math.hypot(e.point.x-giu.x,e.point.y-giu.y)>9){giu=null;clearTimeout(lungo)}});
 for(const ev of ['touchend','touchcancel','movestart'])su(ev,()=>{giu=null;clearTimeout(lungo)});
 su('contextmenu',e=>{if(!preso)mpPuntoLibero([e.lngLat.lat,e.lngLat.wrap().lng])})
}
// Si può toccare una linea: dice da dove a dove, con che cosa, quanto dura e se è vera
function mpLineaSotto({x,y}){
 const strati=['mp-piena','mp-piedi','mp-stima','mp-boh'].filter(k=>mpMappa.getLayer(k));if(!strati.length)return '';
 return mpMappa.queryRenderedFeatures([[x-9,y-9],[x+9,y+9]],{layers:strati}).find(f=>f.properties.apri)?.properties.apri||''
}
const mpVibra=ms=>{if(!reduced())navigator.vibrate?.(ms)};

// La Terra dallo spazio: si vede nei giorni senza luoghi (o in volo, con la rotta) al posto di una cartina vuota.
// Sta sopra la mappa vera: un tocco, una ricerca o uno zoom la tolgono
function globo(div){
 const volo=T.books.find(b=>b.type==='flight'&&(b.date===day||b.end===day));
 const capi=volo?[geo(volo.from)||geo(volo.a),geo(volo.to)||geo(volo.b)]:[],rotta=capi.every(validXY)&&capi.length===2;
 const rad=Math.PI/180,vet=([la,lo])=>[Math.cos(la*rad)*Math.cos(lo*rad),Math.cos(la*rad)*Math.sin(lo*rad),Math.sin(la*rad)];
 const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
 const [va,vb]=rotta?capi.map(vet):[],mezzo=rotta?unit(va.map((x,i)=>x+vb[i])):vet(stopXY(cityAt(day))||geo(T.name)||stopXY(T.stops[0])||[35,14]);
 const la0=Math.asin(mezzo[2]),lo0=Math.atan2(mezzo[1],mezzo[0]),C=500,R=425;
 // [x, y, davanti?] sul foglio da 1000 × 1000, guardando la Terra dal punto di mezzo
 const punto=([x,y,z])=>{
  const e=-x*Math.sin(lo0)+y*Math.cos(lo0),q=x*Math.cos(lo0)+y*Math.sin(lo0);
  return [C+R*e,C-R*(z*Math.cos(la0)-q*Math.sin(la0)),z*Math.sin(la0)+q*Math.cos(la0)>0]
 };
 const tela=document.createElement('canvas');tela.width=tela.height=1000;tela.className='globo';
 tela.setAttribute('role','img');tela.setAttribute('aria-label',rotta?'La Terra dallo spazio, con il volo '+(volo.a||volo.from)+' – '+(volo.b||volo.to):'La Terra vista dallo spazio');
 const g=tela.getContext('2d'),tondo=(r,fill)=>{g.beginPath();g.arc(C,C,r,0,7);g.fillStyle=fill;g.fill()};
 const alone=g.createRadialGradient(C,C,R*.96,C,C,R*1.16);alone.addColorStop(0,'#8fd0ff99');alone.addColorStop(1,'#8fd0ff00');tondo(R*1.16,alone);
 const mare=g.createRadialGradient(380,340,40,C,C,R);mare.addColorStop(0,'#5fb0d6');mare.addColorStop(1,'#1c5f93');tondo(R,mare);
 g.save();g.beginPath();g.arc(C,C,R,0,7);g.clip();
 g.fillStyle='#f3e6c4';g.strokeStyle='#cdbd92';g.lineWidth=1.5;
 for(const {geometry:q} of EARTH.features)for(const poli of q.type==='Polygon'?[q.coordinates]:q.coordinates){
  g.beginPath();let davanti=false;
  for(const anello of poli){
   anello.forEach(([lo,la],i)=>{
    let [x,y,ok]=punto(vet([la,lo]));davanti||=ok;
    // dietro l'orizzonte: il punto si appoggia al bordo
    if(!ok){const k=R*1.03/(Math.hypot(x-C,y-C)||1);x=C+(x-C)*k;y=C+(y-C)*k}
    i?g.lineTo(x,y):g.moveTo(x,y)
   });g.closePath()
  }
  if(davanti){g.fill('evenodd');g.stroke()}
 }
 const ombra=g.createRadialGradient(360,320,R*.45,C,C,R*1.08);ombra.addColorStop(0,'#06122500');ombra.addColorStop(1,'#061225b8');tondo(R,ombra);
 g.restore();
 if(rotta){
  const w=Math.acos(Math.max(-1,Math.min(1,va.reduce((t,x,i)=>t+x*vb[i],0))))||.001;
  g.beginPath();
  for(let i=0;i<=60;i++){
   const t=i/60,p=Math.sin((1-t)*w)/Math.sin(w),q=Math.sin(t*w)/Math.sin(w),su=1+.2*w*Math.sin(Math.PI*t);
   const [x,y]=punto(va.map((v,k)=>(v*p+vb[k]*q)*su));i?g.lineTo(x,y):g.moveTo(x,y)
  }
  g.lineCap='round';g.lineWidth=8;g.setLineDash([4,17]);g.strokeStyle='#fff';g.stroke();g.setLineDash([]);
  g.font='700 38px DM, sans-serif';g.textAlign='center';
  [[va,volo.from||volo.a],[vb,volo.to||volo.b]].forEach(([v,nome])=>{
   const [x,y]=punto(v),l=g.measureText(nome).width+34;
   g.beginPath();g.arc(x,y,15,0,7);g.fillStyle='#eb4424';g.fill();g.lineWidth=5;g.strokeStyle='#fff';g.stroke();
   g.beginPath();g.roundRect(x-l/2,y+30,l,56,15);g.fillStyle='#181c22';g.fill();g.fillStyle='#fff';g.fillText(nome,x,y+71)
  })
 }
 const via=()=>tela.remove();
 tela.onclick=e=>{e.stopPropagation();via()};div.append(tela);return via
}

// ---- La camera. Il posto libero è quello che il pannello non copre
function mpSpazio(){
 const {h}=mpCarta,foto=mpRisparmio()==='mai'||mp.vista==='giorno'?0:36;   // un segnaposto con la foto sta sopra al suo punto
 if(mpCarta.piccola)return {top:44,right:36,bottom:34,left:36};
 if(mpLargo())return {top:96+foto,right:78,bottom:66,left:56+(mpPannelloSopra()?mpPanLargo()+12:0)};
 if(mpFianco())return {top:h<500?56:96+foto,right:70,bottom:mp.altezza||h>=500?h<500?44:56:112,left:(mp.altezza?mpEl()?.offsetWidth||Math.min(440,mpCarta.w*.56):0)+44};
 const pannello=Math.min(mpAltoPannello(),h*.62),libero=h-pannello;
 // Poco posto: la ricerca è un bottone nell'angolo e i margini si stringono, se no una giornata in città si vede da mezza regione
 if(libero<MP_STRETTO)return {top:44,right:70,bottom:pannello+30,left:30};
 const top=Math.min(96+foto,Math.max(58,libero-72)),bottom=Math.min(64,Math.max(24,libero-top-12));
 return {top,right:72,bottom:pannello+bottom,left:36}
}
const mpAnima=ms=>reduced()?0:ms;
let mpVolo=null;   // dove si sta andando: chi tocca il pannello intanto non deve fermare la cartina a metà strada
const mpVola=()=>!!mpVolo&&performance.now()<mpVolo.fino;
// Da una strada al mappamondo intero: prima ci si alza sul posto giusto, poi si va. In un passo solo MapLibre si fermava col centro troppo a sud
function mpMuovi(c){if(c.zoom<3&&mpMappa.getZoom()>5)mpMappa.jumpTo({center:c.center,zoom:2,padding:c.padding});mpMappa.easeTo({...c,essential:true})}
const MP_SENZA={top:0,right:0,bottom:0,left:0};
// `margini`: il mappamondo non scorre, gira. Per metterlo nella parte libera si sposta il centro dello schermo, non la cartina
function mpVai(xy,zoom,ms=450,margini){
 if(!mpMappa||!validXY(xy))return;
 mpVolo={xy,zoom,fino:performance.now()+ms};
 const s=mpSpazio(),tre=mpPreferenze().tre&&!mpCarta.piccola;
 mpMuovi({center:lngLat(xy),zoom:Math.max(zoom??mpMappa.getZoom(),0),padding:margini||MP_SENZA,offset:margini?[0,0]:[(s.left-s.right)/2,(s.top-s.bottom)/2],pitch:tre?55:mpMappa.getPitch(),duration:mpAnima(ms),easing:t=>1-(1-t)**3})
}
function mpInquadra(punti,{ms=450,max=15}={}){
 mpVolo={fino:performance.now()+ms};
 const p=punti.map(q=>q&&[q[0],q[1]-360*Math.round(q[1]/360)]).filter(validXY);if(!mpMappa||!p.length)return false;
 if(p.length===1){mpVai(p[0],Math.min(max,14),ms);return true}
 const b=new maplibregl.LngLatBounds();let prima=p[0][1];
 // Tokyo–San Francisco passa dal Pacifico, non dal giro lungo
 for(const [la,lo] of p){let x=lo;while(x-prima>180)x-=360;while(x-prima<-180)x+=360;prima=x;b.extend([x,la])}
 const o=b.getEast()-b.getWest();
 // Milano–Osaka su un telefono: lì il mappamondo si vede tutto, e fitBounds finiva sull’Antartide. Si mette al centro il mezzo della rotta, un po’ a nord perché l’arco passa di lì
 if(o>50){
  const s=mpSpazio(),{w,h}=mpCarta,lato=Math.max(80,Math.min(w-s.left-s.right,h-s.top-s.bottom)),la=(b.getNorth()+b.getSouth())/2;
  mpVai([Math.max(-60,Math.min(60,la+Math.min(12,o/12))),(b.getEast()+b.getWest())/2],Math.min(max,Math.log2(lato*Math.PI/512*Math.cos(la*Math.PI/180)/Math.sin(Math.min(90,o/2+12)*Math.PI/180))),ms,s);return true
 }
 if(Object.values(mpMappa.getPadding()).some(Boolean))mpMappa.setPadding(MP_SENZA);   // solo dopo il mappamondo: ridisegna tutto, e a ogni cambio di giorno si sentiva
 mpMappa.fitBounds(b,{padding:mpSpazio(),maxZoom:max,duration:mpAnima(ms),linear:true,essential:true,pitch:mpMappa.getPitch(),bearing:mpMappa.getBearing()});return true
}
// Il punto scelto non resta mai sotto il pannello. Se si vede già, la mappa non si muove
function mpTieniInVista(ms=260){
 const id=mp.scelto||mp.acceso,l=id&&mpLuogo(id);if(!mpMappa||!l?.xy)return;
 if(mpVola()&&mpVolo.xy+''===l.xy+'')return mpVai(l.xy,mpVolo.zoom,Math.max(ms,mpVolo.fino-performance.now()));
 const p=mpMappa.project(lngLat(l.xy)),s=mpSpazio(),{w,h}=mpCarta;
 const dx=p.x<s.left?p.x-s.left:p.x>w-s.right?p.x-w+s.right:0,dy=p.y<s.top?p.y-s.top:p.y>h-s.bottom?p.y-h+s.bottom:0;
 if(dx||dy)mpMappa.panBy([dx,dy],{duration:mpAnima(ms),essential:true})
}
// Mentre il dito tira su il pannello, la mappa sale con lui solo quanto serve
function mpAccompagna(alto){
 const l=mp.scelto&&mpLuogo(mp.scelto);if(!mpMappa||!l?.xy||mpLargo()||mpFianco())return;
 const {h}=mpCarta,y=mpMappa.project(lngLat(l.xy)).y,limite=h-Math.min(alto,h*.62)-30;
 if(y>limite&&y<h+60)mpMappa.panBy([0,y-limite],{duration:0})
}
function mpInclina(anima=true){
 if(!mpMappa)return;
 const su=mpPreferenze().tre&&!mpCarta.piccola&&!mpCarta.atlante,z=mpMappa.getZoom();
 if(su===mpMappa.getPitch()>5)return;
 mpMappa.easeTo({pitch:su?55:0,...(su&&z<15?{zoom:15.2,...(mp.scelto&&mpLuogo(mp.scelto)?.xy?{center:lngLat(mpLuogo(mp.scelto).xy)}:{})}:{}),duration:mpAnima(anima?700:0),essential:true})
}
function mpBussola(){
 const b=$('.mp-bussola');if(!b||!mpMappa)return;
 const g=mpMappa.getBearing(),storta=Math.abs(g)>1||mpMappa.getPitch()>5;
 b.hidden=!storta;b.firstElementChild.style.transform='rotate('+-g+'deg)'
}

// ---- I segnaposti. Ognuno ha un nome suo (la chiave): quello che non cambia non si tocca, così niente lampeggia
let mpGruppi={},mpPuntato=null;
function mpDisegna(tutto=false){
 if(!mpMappa)return;
 if(tutto)mpGruppi={};
 mpDisegnaLinee();mpDisegnaSegni()
}
// `sparso`: nel giorno ogni tappa ha il suo numero, lo stesso dell'elenco. Niente gruppi «4, 5»: chi si tocca si scosta
const mpSoloGiorno=()=>!mpCarta.piccola&&mp.vista==='giorno';
function mpRaggruppa(segni,passo,raggio){
 // Con pochi punti in una giornata si vedono tutti: raggruppare serve quando si toccherebbero
 const chiave=passo+'|'+raggio+'|'+mp.vista+'|'+(mp.scelto||'');
 if(mpGruppi.di!==segni)mpGruppi={di:segni,m:new Map()};
 if(!mpGruppi.m.has(chiave))mpGruppi.m.set(chiave,K.giro.raggruppa(segni.map(s=>({id:s.id,xy:s.xy,peso:s.peso||0,solo:!!s.solo||s.id===mp.scelto||s.sparso})),passo,raggio));
 return mpGruppi.m.get(chiave)
}
let mpUltimiSegni={},mpFasciaOra='',mpDaVicino=false;
const mpFasciaDi=z=>z<9.5?'lontano':z<13?'citta':'vicino';
// Al confine fra due livelli si resta in quello di prima finché non lo si passa di un po': così non sfarfalla
function mpFascia(z){if(![z-.3,z+.3].some(q=>mpFasciaDi(q)===mpFasciaOra))mpFasciaOra=mpFasciaDi(z);if(Math.abs(z-14)>.3)mpDaVicino=z>14;return mpFasciaOra}
function mpSegniAdesso(){
 const fascia=mpFascia(mpMappa.getZoom()),k=[T.id,mp.versione,mpCarta.piccola?'giorno':mp.vista,mpCarta.piccola?day:mp.giorno,mp.citta,fascia,mp.scelto,mp.foglio?.tipo,mp.foglio?.scelta,mp.punto?.nome,mp.punto?.xy,mp.cerca?.n,mp.sezione,mp.sugg?.k,JSON.stringify(mp.cerca?.filtri),JSON.stringify(mp.idee),mpGiroRicerca,mpPref&&JSON.stringify(mpPref.livelli),mpOraVersione].join('|');
 if(mpUltimiSegni.k!==k)mpUltimiSegni={k,l:mpSegni(fascia)};
 return mpUltimiSegni.l
}
// ---- Quali posti si vedono con la foto. Pochi, scelti per importanza e solo dove c'è spazio: la cartina non deve diventare un mosaico
let mpConFoto=new Map(),mpLibera=[0,0];
const MP_SENZA_FOTO=new Set(['nota','aeroporto','stazione']);
function mpContaFoto(s){return (s.id===mp.scelto?1e6:0)+(s.stato==='prossima'||s.stato==='adesso'?1e5:0)+(s.biglietto?3e3:0)+(s.imperdibile?2e3:0)+(s.stato==='fatta'?0:200)+(s.peso||0)+(mpConFoto.has(s.id)?60:0)}
function mpScegliFoto(segni){
 const z=mpMappa.getZoom(),lontano=mpFasciaOra==='lontano',lato=mpDaVicino?44:40,p=mpPreferenze(),out=new Map();
 if(mpCarta.piccola||mpRisparmio()==='mai'||mpSoloGiorno())return mpConFoto=out;   // nel giorno le foto stanno nell'elenco, sulla cartina i numeri
 const {w,h}=mpCarta,s=mpSpazio(),area=Math.max(0,w-s.left-s.right+80)*Math.max(0,h-s.top-s.bottom+80);
 let quante=Math.max(3,Math.min(12,Math.round(area/22000)));if(!mpDaVicino)quante=Math.ceil(quante/2);if(mpRisparmio()==='risparmio')quante=Math.ceil(quante/2);
 const panoramica=lontano&&mp.vista==='viaggio'&&p.densita!=='poche'&&mpRisparmio()==='normale';
 quante=lontano?(panoramica?Math.min(quante,4):1):Math.round(quante*{poche:.5,normale:1,tante:1.6}[p.densita]);
 const messe=[],cand=segni.filter(x=>!x.n&&!x.spento&&!x.vago&&!MP_SENZA_FOTO.has(x.tipo)&&(x.id===mp.scelto||panoramica&&x.tipo==='citta'||!lontano&&x.tipo!=='citta'&&x.tipo!=='hotel')).map(x=>({x,p:mpMappa.project(lngLat(x.xy))})).filter(({p})=>p.x>-20&&p.y>-20&&p.x<w+20&&p.y<h+20).sort((a,b)=>mpContaFoto(b.x)-mpContaFoto(a.x));
 let chieste=0;
 for(const {x,p} of cand){
  if(messe.length>=quante)break;
  const l=mpLuogo(x.id),f=l&&mpFotoDi(l),mio=x.id===mp.scelto?56:x.stato==='prossima'||x.stato==='adesso'?lato+4:lato;
  {
   // La punta resta sulle coordinate. Se la foto coprirebbe un altro punto si conserva il numero.
   const r=mio/2+8,y=p.y-mio/2-8;
   if(p.x<r||p.x+r>w||y<r||y+r>h||mpCoperto(p.x,y,r))continue;
   if(x.id!==mp.scelto&&x.tipo==='citta'&&segni.some(t=>{
    if(t.id===x.id||t.tipo==='citta'&&!t.n)return false;
    const q=mpMappa.project(lngLat(t.xy));return Math.abs(q.x-p.x)<r+22&&Math.abs(q.y-y)<r+14
   }))continue
  }
  if(!f){if(f===undefined&&chieste++<quante*2)mpChiediFoto(l,()=>!!mpNodi.get(x.id));continue}
  if(mio<56&&messe.some(q=>Math.abs(q.x-p.x)<(q.l+mio)/2+8&&Math.abs(q.y-p.y)<(q.l+mio)/2+8))continue;
  messe.push({x:p.x,y:p.y,l:mio});out.set(x.id,mio)
 }
 return mpConFoto=out
}
// Le città vicine e gli hotel non finiscono nei gruppi: si scostano quel tanto che basta, e un filo li lega al loro punto
function mpScosta(segni){
 const out=new Map(),l=segni.map((s,indice)=>{
  const q=mpMappa.project(lngLat(s.xy)),foto=mpConFoto.get(s.id);
  return {s,indice,q,x:q.x,y:q.y-(foto?foto/2+8:0),libero:!foto&&!s.n&&(s.tipo==='citta'||s.tipo==='hotel'||s.sparso),r:foto?foto/2+5:s.n?20:16}
 }),liberi=l.filter(o=>o.libero),fondo=mpLibera[1]-(mpCarta.piccola?0:mpAltoPannello());if(!liberi.length)return out;
 for(let giro=0;giro<24;giro++){
  let mosso=false;
  for(const a of liberi)for(const b of l){
   if(a===b||b.libero&&b.indice<a.indice)continue;
   // Due bolli da 32 px hanno bersagli da 44 px. Sul telefono distanziali anche quando i posti sono vicini.
   const vuole=Math.max(a.r+b.r+6,(a.s.sparso||b.s.sparso)&&!mpLargo()?46:0);
   let dx=b.x-a.x,dy=b.y-a.y;
   if(dx*dx+dy*dy>=vuole*vuole)continue;
   let d=Math.hypot(dx,dy);
   if(d<.5){const i=b.indice;dx=Math.cos(i*2.4);dy=Math.sin(i*2.4);d=1}
   const m=(vuole+.5-Math.min(d,vuole))/(b.libero?2:1);a.x-=dx/d*m;a.y-=dy/d*m;if(b.libero){b.x+=dx/d*m;b.y+=dy/d*m}mosso=true
  }
  // Per un punto vicino a un comando cerca il bordo libero più vicino.
  for(const a of liberi){
   if(a.x<0||a.y<0||a.x>mpLibera[0]||a.y>mpLibera[1]||!mpCoperto(a.x,a.y,20))continue;
   const posti=[];
   for(const [x,y,w,h] of mpOccupati){
    if(a.x+20<=x||a.x-20>=x+w||a.y+20<=y||a.y-20>=y+h)continue;
    posti.push([x-21,a.y],[x+w+21,a.y],[a.x,y-21],[a.x,y+h+21])
   }
   const distanza=([x,y])=>Math.hypot(x-a.q.x,y-a.q.y);
   const p=posti.filter(([x,y])=>x>=21&&y>=21&&x<=mpLibera[0]-21&&y<=mpLibera[1]-21&&!mpCoperto(x,y,20))
    .sort((u,v)=>distanza(u)-distanza(v))[0];
   if(p&&distanza(p)<68){[a.x,a.y]=p;mosso=true}
  }
  // Scostandosi non si esce dal pezzo di cartina che si vede
  for(const a of liberi){
   if(a.q.x<0||a.q.y<0||a.q.x>mpLibera[0]||a.q.y>fondo)continue;
   const x=Math.max(21,Math.min(mpLibera[0]-21,a.x)),y=Math.max(21,Math.min(fondo-21,a.y));
   if(x!==a.x||y!==a.y){a.x=x;a.y=y;mosso=true}
  }
  if(!mosso)break
 }
 for(const {s,q,x,y} of liberi)if(Math.hypot(x-q.x,y-q.y)>5)out.set(s.id,[Math.round(x-q.x),Math.round(y-q.y)]);
 return out
}
let mpSteliCitta=[];
function mpDisegnaSegni(muove=false){
 if(!mpMappa)return;
 const segni=mpSegniAdesso(),perId=new Map(segni.map(s=>[s.id,s])),passo=mpPasso=mpGradino(),z=mpMappa.getZoom();
 const b=mpMappa.getBounds(),mx=(b.getEast()-b.getWest())*.25,my=(b.getNorth()-b.getSouth())*.25;
 const visto=([la,lo])=>z<4||la>b.getSouth()-my&&la<b.getNorth()+my&&[lo,lo+360,lo-360].some(x=>x>b.getWest()-mx&&x<b.getEast()+mx);
 // shortcut: al massimo 140 segnaposti insieme sullo schermo; gli altri compaiono avvicinandosi
 const vivi=new Set(),l=[];
 // Sul telefono oltre 70 non si leggono, e ognuno pesa a ogni fotogramma: con centinaia di posti nella stessa zona i gruppi si allargano
 let gruppi;for(const raggio of mpCarta.piccola?[64]:[42,60,84]){gruppi=mpRaggruppa(segni,passo,raggio).filter(g=>visto(g.xy));if(gruppi.length<=(mpLargo()?140:70))break}
 for(const g of gruppi.slice(0,140)){
  const s=perId.get(g.ids[0]);if(!s)continue;vivi.add(s.id);
  l.push(g.ids.length>1?{...s,coloreTappa:'',n:g.ids.length,ids:g.ids,numeri:mpNumeriDi(g.ids.map(i=>perId.get(i)?.testo)),nome:mpNomeGruppo(s,g.ids.length)}:s)
 }
 if(!muove){mpDisegnaPosti();mpGuardaOccupati();mpScegliFoto(l)}const scosta=mpScosta(l);   // mentre la cartina si muove le foto restano quelle di prima
 const {w,h}=mpCarta;   // le misure della cartina si ricordano: chiederle dopo aver scritto farebbe impaginare un’altra volta
 const carattere=parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
 for(const s of l)mpNodo(s.id,s,s.n?0:mpConFoto.get(s.id)||0,scosta.get(s.id));
 for(const [k,n] of mpNodi)if(!vivi.has(k)){mpNodi.delete(k);n.el.classList.add('via');setTimeout(()=>n.m.remove(),reduced()?0:180)}
 mpSteliCitta=l.filter(s=>scosta.has(s.id)).map(s=>{const p=mpMappa.project(lngLat(s.xy)),[dx,dy]=scosta.get(s.id);return {type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[lngLat(s.xy),mpMappa.unproject([p.x+dx,p.y+dy]).toArray()]}}});
 mpVentaglioDisegna();if(!muove&&mp.vista==='viaggio')mpDisegnaLinee();mpIconeTratte();mpEtichette(w,h,carattere)
}
// Un gruppo di tappe dice quali sono: «2, 3», «4–7» se sono di fila, se no quante sono
const mpNumeriDi=l=>{const n=[...new Set(l.filter(x=>x!=null).map(Number))].sort((a,b)=>a-b);return n.length<2?'':n.length===2?n.join(', '):n.at(-1)-n[0]===n.length-1?n[0]+'–'+n.at(-1):n.length+' tappe'};
const MP_TANTI={idea:'idee',trovato:'posti'};
const mpNomeGruppo=(s,n)=>MP_TANTI[s.tipo]&&mpFasciaOra!=='vicino'&&mpLuogo(s.id)&&mpTappaDi(mpLuogo(s.id))?.city||s.nome&&s.nome+' +'+(n-1)||n+' '+(MP_TANTI[s.tipo]||'luoghi');
const mpMuto=s=>s.n&&(s.tipo==='trovato'||s.testo!=null&&s.tipo!=='citta');   // dodici posti trovati: il numero dice già tutto
const mpBollo=s=>s.n?`<b>${s.numeri||s.n}</b>`:s.testo!=null&&mpPreferenze().numeri?`<b>${esc(s.testo)}</b>`:ico(s.icona||'MapPin',16);
const MP_SIGLE={ristorante:'Utensils',biglietto:'Ticket',prenotazione:'CalendarCheck2'};
// Un segno solo, in basso a destra: prima quello che non va, poi se è fatta, poi il biglietto, poi che cos'è
const mpSegnetto=(s,foto)=>s.n?'':s.stato==='conflitto'?'<i class="guaio">!</i>':s.stato==='fatta'?'<i>'+ico('Check',10)+'</i>':s.biglietto&&(foto||s.testo!=null)?'<i class="che">'+ico('Ticket',10)+'</i>':(foto||s.testo!=null&&mpPreferenze().numeri)&&(MP_SIGLE[s.tipo]||foto&&s.icona)?'<i class="che">'+ico(MP_SIGLE[s.tipo]||s.icona,10)+'</i>':'';
function mpNodo(k,s,lato=0,scosta=null){
 const l=lato&&mpLuogo(s.id),n1=l&&s.testo!=null&&mpPreferenze().numeri?`<u class="mp-n">${esc(s.testo)}</u>`:'';
 const html=`<span class="mp-bollo">${l?mpPosto(l,'segno',s.icona):mpBollo(s)}${n1}${mpSegnetto(s,!!l)}</span>${s.nome?'<span class="mp-nome">'+esc(s.nome)+'</span>':''}`;
 const classe=['mp-segno',s.coloreTappa?'tappa-'+s.coloreTappa:'','t-'+s.tipo,s.stato?'s-'+s.stato:'',l?'foto':'',s.n?'gruppo':'',s.id===mp.scelto||s.id===mp.acceso?'scelto':'',s.vago?'vago':'',s.spento?'spento':''].filter(Boolean).join(' ');
 let n=mpNodi.get(k);
 if(!n){
  const el=document.createElement('div');el.tabIndex=0;el.setAttribute('role','button');
  n={el,m:new maplibregl.Marker({element:el,anchor:'center',opacityWhenCovered:'0'})};
  el.onclick=e=>{e.stopPropagation();mpTocco(n.s)};el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();mp.acceso=n.s.id;mpTocco(n.s)}};   // con la tastiera si apre subito la scheda
  n.m.setLngLat(lngLat(s.xy)).addTo(mpMappa);mpNodi.set(k,n);el.classList.add('entra')
 }else if(n.s.xy+''!==s.xy+'')n.m.setLngLat(lngLat(s.xy));
 n.s=s;n.lato=l?lato:0;
 const el=n.el,posto=l?[0,-(lato/2+8)]:scosta||[0,0];
 if(n.posto!==posto+''){n.posto=posto+'';n.m.setOffset(posto);n.dx=posto}
 if(n.lati!==n.lato){n.lati=n.lato;n.lato?el.style.setProperty('--lato',n.lato+'px'):el.style.removeProperty('--lato')}
 if(n.html!==html){el.innerHTML=n.html=html;if(l)mpRiempi(el.querySelector('.mp-f'))}
 const verso=el.dataset.lato;
 if(n.classe!==classe){const nuovo=n.classe===undefined;for(const c of (n.classe||'').split(' '))c&&el.classList.remove(c);el.classList.add(...classe.split(' '));n.classe=classe;if(nuovo)setTimeout(()=>el.classList.remove('entra'),200)}
 if(verso)el.dataset.lato=verso;
 const colore=s.colore||'';if(n.colore!==colore){el.style.setProperty('--tinta',colore||'initial');if(!colore)el.style.removeProperty('--tinta');n.colore=colore}
 const z=s.id===mp.scelto||s.id===mp.acceso?'6':s.stato==='prossima'||s.stato==='adesso'?'4':l?'3':s.n?'2':s.peso>5?'3':'1';if(el.style.zIndex!==z)el.style.zIndex=z;
 const nome=s.n?s.n+' luoghi vicini: '+s.nome:[s.detto||s.nome,s.testo!=null?'tappa '+s.testo:'',MP_STATI[s.stato]||'',s.vago?'posizione indicativa':''].filter(Boolean).join(' · ');
 if(n.nome!==nome){el.setAttribute('aria-label',n.nome=nome)}
}
function mpTocco(s){
 mpVibra(8);
 if(s.solo==='fai')return s.fai();
 if(!s.n)return mpListaDelGiorno()&&mp.acceso!==s.id&&mpRigheDi(s.id).length?mpMostraRiga(s.id):mpScegli(s.id);
 const tutti=new Map(mpSegniAdesso().map(x=>[x.id,x])),punti=s.ids.map(i=>tutti.get(i)).filter(Boolean),stretto=punti.every(p=>distance(p.xy,s.xy)<.035);
 // Stesso palazzo: avvicinarsi non li separa. Si aprono a ventaglio, e il pannello li elenca
 if(stretto||mpMappa.getZoom()>=17){mp.ventaglio={xy:s.xy,ids:s.ids};mp.scelto=null;mpDisegnaSegni();return mpElencoVicini(punti)}
 mpInquadra(punti.map(p=>p.xy),{ms:450,max:17.5})
}
function mpVentaglioDisegna(){
 mpFigli.forEach(m=>m.remove());mpFigli=[];const v=mp.ventaglio;
 if(!v||mpMappa.getZoom()<14){mp.ventaglio=null;return mpFonte('mp-steli',mpSteliCitta)}
 const c=mpMappa.project(lngLat(v.xy)),steli=[...mpSteliCitta],n=v.ids.length,raggio=n>8?92:62;
 v.ids.slice(0,14).forEach((id,i)=>{
  const s=mpSegniAdesso().find(x=>x.id===id);if(!s)return;
  const a=-Math.PI/2+i/Math.min(n,14)*2*Math.PI,ll=mpMappa.unproject([c.x+Math.cos(a)*raggio,c.y+Math.sin(a)*raggio]),el=document.createElement('div');
  el.className='mp-segno petalo t-'+s.tipo+(id===mp.scelto?' scelto':'')+(s.stato?' s-'+s.stato:'');el.innerHTML='<span class="mp-bollo">'+mpBollo(s)+'</span>';el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label',s.nome);
  const tocca=e=>{e.stopPropagation();mpTocco(s)};el.onclick=tocca;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tocca(e)}};
  mpFigli.push(new maplibregl.Marker({element:el}).setLngLat(ll).addTo(mpMappa));
  steli.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[lngLat(v.xy),ll.toArray()]}})
 });
 mpFonte('mp-steli',steli)
}
// I nomi: prima quelli che contano, e solo dove c'è posto. Il lato resta quello di prima finché ci sta
const mpPenna=document.createElement('canvas').getContext('2d'),mpLarghezze=new Map();
function mpLargoNome(t,px){const k=px+t;let w=mpLarghezze.get(k);if(w===undefined){if(mpLarghezze.size>800)mpLarghezze.clear();mpPenna.font=`600 ${px}px DM, sans-serif`;mpLarghezze.set(k,w=mpPenna.measureText(t).width)}return w}
let mpOccupati=[];
// Quello che sta sopra alla cartina: i nomi non ci vanno sotto
function mpGuardaOccupati(){
 const c=mpMappa.getContainer().getBoundingClientRect();
 mpLibera=[c.width,c.height];
 mpOccupati=mpCarta.piccola?[]:['.mp-cerca','.mp-avviso>*','.mp-espandi','.mp-lato .icon','.mp-crediti',mpLargo()&&!mpPannelloSopra()?'':'.mp-pannello'].filter(Boolean).flatMap(q=>[...mpPagina.querySelectorAll(q)]).map(e=>e.getBoundingClientRect()).filter(b=>b.width&&b.height).map(b=>[b.left-c.left-4,b.top-c.top-4,b.width+8,b.height+8])
}
const mpCoperto=(x,y,r)=>mpOccupati.some(([a,b,w,h])=>x+r>a&&x-r<a+w&&y+r>b&&y-r<b+h);
function mpEtichette(w,h,carattere){
 if(!mpMappa)return;
 const z=mpMappa.getZoom(),presi=[...mpOccupati],bolli=[],p0=mpPreferenze();
 const scala=carattere/16*{piccolo:.88,normale:1,grande:1.2}[p0.testo],px=12.5*scala,alto=Math.round(px*1.3+10),max=Math.round(148*scala),quanti=mpCarta.piccola?6:mpLargo()?16:mpSoloGiorno()?5:8;
 const l=[...mpNodi.values()].map(n=>{const q=mpMappa.project(n.m.getLngLat()),[dx,dy]=n.dx||[0,0];return {n,p:{x:q.x+dx,y:q.y+dy},r:(n.lato||32)/2+(n.s.id===mp.scelto&&!n.lato?4:0)}}).filter(({p})=>p.x>-40&&p.x<w+40&&p.y>-20&&p.y<h+20);
 for(const {p,r,n} of l)if(!n.s.spento)bolli.push([p,r]);
 for(const {m} of mpIcone.values())bolli.push([mpMappa.project(m.getLngLat()),14]);   // i nomi non coprono i simboli di treni e voli
 const conta=({n:{s,lato}})=>(s.id===mp.scelto?1e6:0)+(s.stato==='prossima'||s.stato==='adesso'?1e4:0)+(lato?2e3:0)+(s.peso||0)*10;
 l.sort((a,b)=>conta(b)-conta(a));let messi=0;
 for(const {n,p,r} of l){
  const s=n.s,t=mpMuto(s)?'':s.nome;if(!t)continue;
  const deve=s.id===mp.scelto,puo=deve||p0.nomi&&messi<quanti&&p.x>0&&p.x<w&&p.y>0&&p.y<h&&(!s.spento||s.mostra)&&(n.lato||s.tipo==='citta'||s.sempre||s.sparso||s.capoGiorno||s.stato==='prossima'||s.stato==='adesso'||(mpCarta.piccola?false:s.tipo==='hotel'?z>=12.5:s.n?s.nome&&z>=6:s.capo||z>=13.2));
  let lato='';
  if(puo){
   const largo=Math.min(max,mpLargoNome(t,px)+18),sotto=n.lato?r+9:r+3,lati={destra:[p.x+r+4,p.y-alto/2],sinistra:[p.x-r-4-largo,p.y-alto/2],sotto:[p.x-largo/2,p.y+sotto],sopra:[p.x-largo/2,p.y-r-3-alto]};
   const entra=([x,y])=>x>2&&x+largo<w-2&&y>2&&y+alto<h-2&&!presi.some(q=>x<q[0]+q[2]+3&&x+largo+3>q[0]&&y<q[1]+q[3]+2&&y+alto+2>q[1])&&!bolli.some(([q,rr])=>q!==p&&q.x+rr>x&&q.x-rr<x+largo&&q.y+rr>y&&q.y-rr<y+alto);
   const prima=n.el.dataset.lato,ordine=[prima,...(n.lato?['sotto','destra','sinistra','sopra']:['destra','sinistra','sotto','sopra'])].filter((v,i,a)=>v&&a.indexOf(v)===i);
   lato=ordine.find(k=>entra(lati[k]))||'';
   if(lato){presi.push([...lati[lato],largo,alto]);messi++}
  }
  if(lato){if(n.el.dataset.lato!==lato)n.el.dataset.lato=lato}else if(n.el.dataset.lato)delete n.el.dataset.lato
 }
}

// ---- Le linee tra i posti
const MP_COLORI={volo:['#c3452c','#ff9c85'],treno:['#1160a4','#7db8f2'],auto:['#126c57','#74cdb2'],mezzi:['#5a56b8','#a9a6f5'],piedi:['#39414c','#d5dae2'],traghetto:['#0f7a94','#74c9de'],boh:['#7d7a74','#9aa3ae']};
// Una stima non è una strada: è un arco leggero, che nessuno scambia per il percorso vero
function mpCurva(a,b,n=22){
 const k=Math.cos((a[0]+b[0])/2*Math.PI/180)||1,dx=(b[1]-a[1])*k,dy=b[0]-a[0],giro=dx>=0?.13:-.13,cx=[(a[0]+b[0])/2+dx*giro,(a[1]+b[1])/2-dy*giro/k];
 return Array.from({length:n+1},(_,i)=>{const t=i/n,u=1-t;return [0,1].map(j=>u*u*a[j]+2*u*t*cx[j]+t*t*b[j])})
}
const mpTracciato=t=>t.linea||(t.tipo==='volo'?K.giro.arco(t.da,t.a):t.stima||t.tipo==='boh'?mpCurva(t.da,t.a):[t.da,t.a]);
const mpColore=t=>(MP_COLORI[t]||MP_COLORI.boh)[+mpBuio()];
function mpDisegnaLinee(){
 if(!mpMappa)return;
 const tratte=mpLinee(),buio=mpBuio();
 if(tratte===mpDisegnaLinee.l&&buio===mpDisegnaLinee.b&&mp.zona===mpDisegnaLinee.z&&mpMappa===mpDisegnaLinee.m)return;
 Object.assign(mpDisegnaLinee,{l:tratte,b:buio,z:mp.zona,m:mpMappa});
 mpFonte('mp-tratte',tratte.map(t=>({type:'Feature',properties:{tipo:t.tipo,colore:mpColore(t.giro?'piedi':t.tipo),stima:!!t.stima,fatta:!!t.fatta,scelta:!!t.scelta,spenta:!!t.spenta,dice:t.dice||'',apri:t.apri||(t.nomi?'mptratta:'+t.k:'')},geometry:{type:'LineString',coordinates:mpTracciato(t).map(lngLat)}})));
 mpFonte('mp-zone',(mp.zona?.zone||[]).map(z=>({type:'Feature',properties:{min:z.min},geometry:z.geometria})))
}
// L'icona del mezzo a metà strada, solo se la linea sullo schermo è abbastanza lunga
let mpIcone=new Map();
function mpIconeTratte(){
 const vive=new Set();
 if(mpMappa&&mp.vista==='viaggio'&&!mpCarta.piccola&&mpMappa.getZoom()<11)for(const t of mpLinee()){
  if(t.tipo==='piedi'||!t.k)continue;
  const a=mpMappa.project(lngLat(t.da)),b=mpMappa.project(lngLat(t.a));if(Math.hypot(a.x-b.x,a.y-b.y)<86)continue;
  const linea=mpTracciato(t),m=linea.length<3?t.da.map((x,i)=>(x+t.a[i])/2):linea[Math.floor(linea.length/2)];
  vive.add(t.k);let n=mpIcone.get(t.k);
  if(!n){const el=document.createElement('button');el.type='button';el.className='mp-mezzo';el.dataset.do='mptratta:'+t.k;n={el,m:new maplibregl.Marker({element:el,opacityWhenCovered:'0'}).setLngLat(lngLat(m)).addTo(mpMappa)};mpIcone.set(t.k,n)}
  const [i,nome]=MP_MEZZI[t.tipo]||MP_MEZZI.boh;const segno=t.manca?'<b>?</b>':ico(i,14);if(n.i!==segno){n.i=segno;n.el.innerHTML=segno}if(n.f!==m+''){n.f=m+'';n.m.setLngLat(lngLat(m))}n.el.style.color=mpColore(t.tipo);n.el.setAttribute('aria-label',nome+' · '+t.nomi)
 }
 for(const [k,n] of mpIcone)if(!vive.has(k)){n.m.remove();mpIcone.delete(k)}
}
// Le miniature degli stili: la stessa zona di Kyoto disegnata davvero in ogni modo (strumenti/anteprime.ts le rifà)
const MP_ANTEPRIME=Object.fromEntries(['standard','standard-scura','chiara','scura','satellite','semplice','semplice-scura','tre','tre-scura'].map(k=>[k,'/mappa/'+k+'.webp']));
