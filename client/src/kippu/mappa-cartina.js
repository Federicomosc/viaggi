/* La mappa, 2 · La cartina (MapLibre): una sola, che passa da una pagina all'altra. Colori, camera, segnaposti e linee.
   MapLibre vuole [lng, lat]; i nostri punti sono [lat, lng] */
const lngLat=p=>[p[1],p[0]];
const mpLargo=()=>innerWidth>860;
let mpMappa=null,mpCarta=null,mpGiro=0,mpNodi=new Map(),mpFigli=[],mpTocchi=[],mpFermo=0;

// ---- I colori. Lo stile è quello a colori di OpenFreeMap (gratis e senza chiave): qui si smorza, e se ne fa una versione disegnata per il buio
const MP_TINTE={
 colori:{terra:'#f5f1e8',acqua:'#a8cbe4',verde:'#cfe2bd',bosco:'#c0daac',casa:'#e4ddd1',via:'#ffffff',viale:'#fbeab8',auto:'#f6d196',orlo:'#dccdb4',rotaia:'#b9b5ae',nome:'#2d3239',tenue:'#666b70',alone:'#ffffffe0',confine:'#8d8a92',mare:'#47678c',ombra:.45},
 chiara:{terra:'#f7f6f3',acqua:'#cbdce8',verde:'#e3ecdb',bosco:'#dbe7d2',casa:'#ebe9e4',via:'#ffffff',viale:'#fdf8ea',auto:'#f8ecd4',orlo:'#dcd9d2',rotaia:'#cfccc6',nome:'#50555c',tenue:'#83878c',alone:'#ffffffe0',confine:'#b3b1b6',mare:'#6d86a0',ombra:.2},
 scura:{terra:'#1c232c',acqua:'#122436',verde:'#20332d',bosco:'#1d2f2a',casa:'#28313c',via:'#323c49',viale:'#445061',auto:'#57606c',orlo:'#151a21',rotaia:'#4a5563',nome:'#dfe4ea',tenue:'#a2abb7',alone:'#11161ddd',confine:'#66707e',mare:'#7ea2c4',ombra:0},
};
const mpBuio=()=>{const c=mpPreferenze().carta;return c==='scura'||c==='satellite'||c==='standard'&&temaVero()==='dark'};
const mpTintaDi=()=>{const c=mpPreferenze().carta;return MP_TINTE[c==='chiara'||c==='semplice'?(temaVero()==='dark'&&c==='semplice'?'scura':'chiara'):mpBuio()?'scura':'colori']};
const MP_RUOLI=[[/^background$/,'terra'],[/^water$|^waterway_(tunnel|river|other)/,'acqua'],[/wood/,'bosco'],[/^park$|grass|pitch|track$|cemetery|wetland/,'verde'],[/residential|hospital|school|sand|aeroway_fill|landcover_ice/,'terra'],[/^building/,'casa'],[/casing/,'orlo'],[/rail/,'rotaia'],[/motorway/,'auto'],[/trunk|secondary|_link$/,'viale'],[/^(road|bridge|tunnel)|aeroway/,'via'],[/^boundary/,'confine']];
const MP_ATLANTE=t=>({version:8,sources:{terra:{type:'geojson',data:EARTH},giappone:{type:'geojson',data:JP}},layers:[
 {id:'mare',type:'background',paint:{'background-color':t.acqua}},
 ...['terra','giappone'].flatMap(source=>[{id:source,type:'fill',source,paint:{'fill-color':t.terra}},{id:source+'-bordo',type:'line',source,paint:{'line-color':t.confine,'line-width':.7,'line-opacity':.6}}])
]});
let mpStileBase;
const mpStileOnline=()=>navigator.onLine===false?null:mpStileBase??=fetch('https://tiles.openfreemap.org/styles/liberty',{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error();return r.json()}).catch(()=>{setTimeout(()=>{mpStileBase=null},15000);return null});   // senza rete non si richiede a ogni ridisegno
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
   if(JSON.stringify(s.layout?.['text-field']??'').includes('name'))l.layout={...s.layout,'text-field':['coalesce',['get','name:it'],['get','name:latin'],'']}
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
const mpNomeStile=()=>{const p=mpPreferenze(),l=p.livelli;return [p.carta,mpBuio(),p.tre,l.poi,l.metro,l.servizi].join()};
const MP_CREDITI={strade:'<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>',satellite:'<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> di EOX IT Services GmbH (contiene dati Copernicus Sentinel 2016 modificati, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>) · '};
const MP_OSM='<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">segnala un errore</a>';

// ---- Le linee e le zone, sopra allo stile e sotto ai nomi
const mpVuoto={type:'FeatureCollection',features:[]};
const MP_FONTI=['mp-zone','mp-preciso','mp-traccia','mp-tratte','mp-steli'];
function mpStrati(){
 const buio=mpBuio(),orlo=buio?'#0e141b':'#ffffff',di=(...t)=>['in',['get','tipo'],['literal',t]],pieno=['!',['get','stima']];
 const largo=['case',['get','scelta'],5.6,3.4],velo=['case',['get','fatta'],.38,['get','spenta'],.45,1],giro={'line-cap':'round','line-join':'round'};
 const linea=(id,filter,paint,layout=giro)=>({id,type:'line',source:'mp-tratte',filter,layout,paint:{'line-color':['get','colore'],'line-width':largo,'line-opacity':velo,...paint}});
 return [
  {id:'mp-zone',type:'fill',source:'mp-zone',paint:{'fill-color':buio?'#5f9ee6':'#1160a4','fill-opacity':.1}},
  {id:'mp-zone-bordo',type:'line',source:'mp-zone',paint:{'line-color':buio?'#8fbdf0':'#1160a4','line-width':1.4,'line-opacity':.75}},
  ...(mpCarta?.atlante?[]:[{id:'mp-zone-nome',type:'symbol',source:'mp-zone',layout:{'symbol-placement':'line','symbol-spacing':260,'text-field':['concat',['to-string',['get','min']],' min'],'text-font':['Noto Sans Bold'],'text-size':12},paint:{'text-color':buio?'#cfe3fa':'#0d4a80','text-halo-color':orlo,'text-halo-width':1.8}}]),
  {id:'mp-preciso',type:'fill',source:'mp-preciso',paint:{'fill-color':'#1f7ae0','fill-opacity':.14}},
  {id:'mp-traccia',type:'line',source:'mp-traccia',layout:giro,paint:{'line-color':'#8a5bd0','line-width':3,'line-opacity':.8}},
  linea('mp-orlo',di('treno','auto','mezzi','volo'),{'line-color':orlo,'line-width':['+',largo,2.6],'line-opacity':['*',velo,.85]}),
  linea('mp-piena',['any',di('volo'),['all',di('treno','auto','mezzi'),pieno]],{}),
  linea('mp-stima',['all',di('treno','auto','mezzi'),['get','stima']],{'line-dasharray':[2.4,1.8]}),
  linea('mp-mare',di('traghetto'),{'line-dasharray':[3,2.4]}),
  linea('mp-piedi',di('piedi'),{'line-dasharray':[.1,1.9],'line-width':['case',['get','scelta'],6,4.4]}),
  linea('mp-boh',di('boh'),{'line-dasharray':[1.4,2.6],'line-width':2.6}),
  {id:'mp-steli',type:'line',source:'mp-steli',paint:{'line-color':buio?'#dfe4ea':'#202427','line-width':1.5}},
 ]
}
const mpDati={};
function mpFonte(id,features){
 mpDati[id]={type:'FeatureCollection',features};mpMappa?.getSource(id)?.setData(mpDati[id])
}
// Lo stile cambia (tema, satellite, 3D) e le nostre linee restano al loro posto
function mpVestiStile(stile){
 const nostri=Object.fromEntries(MP_FONTI.map(f=>[f,{type:'geojson',data:mpDati[f]||mpVuoto}])),primo=stile.layers.findIndex(l=>l.type==='symbol'),strati=[...stile.layers];
 strati.splice(primo<0?strati.length:primo,0,...mpStrati());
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
function mpLibreria(){
 // Senza WebGL 2 la libreria non dà errore: la mappa resterebbe vuota per sempre
 if(!document.createElement('canvas').getContext('webgl2'))return Promise.reject(Error('WebGL'));
 return K.mappa().then(m=>{window.maplibregl=m;mpProtocollo()})
}
async function mpPrendi(div){
 // Con la rete lenta si parte dall'atlante, e la cartina vera entra quando arriva
 const [stile]=await Promise.all([mpCarta?null:Promise.race([mpStile(),new Promise(ok=>setTimeout(ok,1500)).then(mpStileAtlante)]),mpLibreria()]);
 if(mpCarta)return mpCarta.pronta;
 const nodo=document.createElement('div');nodo.className='cartina';div.prepend(nodo);
 const map=new maplibregl.Map({container:nodo,style:mpVestiStile(stile),center:[14,35],zoom:1,minZoom:.6,maxZoom:18.5,maxPitch:65,attributionControl:false,trackResize:false,fadeDuration:180,dragRotate:true});
 const c=mpCarta={map,nodo,stile:mpNomeStile(),atlante:!!stile.sources.terra};
 return c.pronta=new Promise(ok=>map.once('style.load',ok)).then(()=>c)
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
 mpCarta.piccola=piccola;map.resize();
 for(const [k,su] of [['scrollZoom',!piccola],['dragRotate',!piccola],['touchPitch',!piccola]])su?map[k].enable():map[k].disable();
 mpAscolta(map,piccola);
 let largo=div.clientWidth,alto=div.clientHeight,attesa;
 const occhio=new ResizeObserver(()=>{clearTimeout(attesa);attesa=setTimeout(()=>{
  if(turno!==mpGiro||!div.clientWidth||largo===div.clientWidth&&alto===div.clientHeight)return;
  largo=div.clientWidth;alto=div.clientHeight;map.resize();mpEtichette()
 },90)});
 occhio.observe(div);mpTocchi.push(()=>{clearTimeout(attesa);occhio.disconnect()});
 mpCrediti();void mpCambiaStile();mpDisegna(true);mpInquadraVista(false);
 if(togliGlobo){const via=()=>{togliGlobo();map.off('movestart',via)};map.on('movestart',via);mpTocchi.push(()=>map.off('movestart',via))}
 return map
}
// Fuori dalla pagina la cartina si ferma: niente ascolti, niente segnaposti, niente animazioni
function mpSmonta(){
 mpGiro++;for(const via of mpTocchi.splice(0))via();
 if(!mpMappa)return;
 mpMappa.stop();for(const n of mpNodi.values())n.m.remove();mpNodi=new Map();mpFigli.forEach(m=>m.remove());mpFigli=[];
 mpCarta.nodo.remove();mpMappa=null
}
function mpCrediti(){
 const div=mpCarta?.nodo.parentNode;if(!div)return;
 let c=div.querySelector('.credits');if(!c){c=document.createElement('div');c.className='credits';div.append(c)}
 c.innerHTML=mpCarta.atlante?'Natural Earth':(mpPreferenze().carta==='satellite'?MP_CREDITI.satellite:'')+MP_CREDITI.strade
}
let mpPasso=0;
const mpGradino=()=>Math.round(mpMappa.getZoom()*2)/2;   // i gruppi si rifanno a mezzi passi di zoom, così non tremano mentre pizzichi
function mpAscolta(map,piccola){
 const su=(ev,fn)=>{map.on(ev,fn);mpTocchi.push(()=>map.off(ev,fn))};
 let attesa=0,lungo=0,giu=null,preso=false;
 su('zoom',()=>{if(mpGradino()!==mpPasso&&!attesa)attesa=requestAnimationFrame(()=>{attesa=0;if(mpMappa)mpDisegnaSegni()})});
 su('moveend',()=>{if(!mpMappa)return;mpDisegnaSegni();if(!piccola)mpGuardaZona()});
 su('rotate',()=>mpBussola());su('pitch',()=>mpBussola());
 mpTocchi.push(()=>{cancelAnimationFrame(attesa);clearTimeout(lungo)});
 if(piccola){su('click',()=>mpApri('giorno',day));return}
 // Chi muove la mappa con le dita la comanda: «Seguimi» si mette in pausa
 su('dragstart',()=>mpSospendi());su('zoomstart',e=>{if(e.originalEvent)mpSospendi()});
 su('click',e=>{if(preso){preso=false;return}mpToccoVuoto(e)});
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
 const h=mpMappa.getContainer().clientHeight;
 if(mpCarta.piccola)return {top:44,right:36,bottom:34,left:36};
 if(mpLargo())return {top:64,right:78,bottom:44,left:56};
 return {top:92,right:62,bottom:Math.min(mpAltoPannello(),h*.62)+(h>560?72:58),left:44}   // sopra al pannello c'è anche il bottone della vista
}
const mpAnima=ms=>reduced()?0:ms;
function mpVai(xy,zoom,ms=450){
 if(!mpMappa||!validXY(xy))return;
 const s=mpSpazio(),tre=mpPreferenze().tre&&!mpCarta.piccola;
 mpMappa.easeTo({center:lngLat(xy),zoom:Math.max(zoom??mpMappa.getZoom(),0),offset:[(s.left-s.right)/2,(s.top-s.bottom)/2],pitch:tre?55:mpMappa.getPitch(),duration:mpAnima(ms),essential:true,easing:t=>1-(1-t)**3})
}
function mpInquadra(punti,{ms=450,max=15}={}){
 const p=punti.map(q=>q&&[q[0],q[1]-360*Math.round(q[1]/360)]).filter(validXY);if(!mpMappa||!p.length)return false;
 if(p.length===1){mpVai(p[0],Math.min(max,14),ms);return true}
 const b=new maplibregl.LngLatBounds();let prima=p[0][1];
 // Tokyo–San Francisco passa dal Pacifico, non dal giro lungo
 for(const [la,lo] of p){let x=lo;while(x-prima>180)x-=360;while(x-prima<-180)x+=360;prima=x;b.extend([x,la])}
 mpMappa.fitBounds(b,{padding:mpSpazio(),maxZoom:max,duration:mpAnima(ms),linear:true,essential:true,pitch:mpMappa.getPitch(),bearing:mpMappa.getBearing()});return true
}
// Il punto scelto non resta mai sotto il pannello. Se si vede già, la mappa non si muove
function mpTieniInVista(ms=260){
 const l=mp.scelto&&mpLuogo(mp.scelto);if(!mpMappa||!l?.xy)return;
 const p=mpMappa.project(lngLat(l.xy)),s=mpSpazio(),c=mpMappa.getContainer(),w=c.clientWidth,h=c.clientHeight;
 const dx=p.x<s.left?p.x-s.left:p.x>w-s.right?p.x-w+s.right:0,dy=p.y<s.top?p.y-s.top:p.y>h-s.bottom?p.y-h+s.bottom:0;
 if(dx||dy)mpMappa.panBy([dx,dy],{duration:mpAnima(ms),essential:true})
}
// Mentre il dito tira su il pannello, la mappa sale con lui solo quanto serve
function mpAccompagna(alto){
 const l=mp.scelto&&mpLuogo(mp.scelto);if(!mpMappa||!l?.xy||mpLargo())return;
 const h=mpMappa.getContainer().clientHeight,y=mpMappa.project(lngLat(l.xy)).y,limite=h-Math.min(alto,h*.62)-30;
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
function mpRaggruppa(segni,passo){
 // Con pochi punti in una giornata si vedono tutti: raggruppare serve quando si toccherebbero
 const chiave=passo+'|'+mp.vista+'|'+(mp.scelto||'');
 if(mpGruppi.di!==segni)mpGruppi={di:segni,m:new Map()};
 if(!mpGruppi.m.has(chiave))mpGruppi.m.set(chiave,K.giro.raggruppa(segni.map(s=>({id:s.id,xy:s.xy,peso:s.peso||0,solo:!!s.solo||s.id===mp.scelto})),passo,mpCarta.piccola?34:42));
 return mpGruppi.m.get(chiave)
}
let mpUltimiSegni={};
function mpSegniAdesso(){
 const z=mpMappa.getZoom(),fascia=z<9.5?'lontano':z<13?'citta':'vicino',k=[mp.versione,mpCarta.piccola?'giorno':mp.vista,mpCarta.piccola?day:mp.giorno,mp.citta,fascia,mp.scelto,mp.foglio?.tipo,mp.foglio?.scelta,mp.punto?.nome,mp.punto?.xy,mp.cerca?.n,JSON.stringify(mp.cerca?.filtri),JSON.stringify(mp.idee),mpGiroRicerca,mpPref&&JSON.stringify(mpPref.livelli),mpOraVersione].join('|');
 if(mpUltimiSegni.k!==k)mpUltimiSegni={k,l:mpSegni(fascia)};
 return mpUltimiSegni.l
}
function mpDisegnaSegni(){
 if(!mpMappa)return;
 const segni=mpSegniAdesso(),perId=new Map(segni.map(s=>[s.id,s])),passo=mpPasso=mpGradino(),z=mpMappa.getZoom();
 const b=mpMappa.getBounds(),mx=(b.getEast()-b.getWest())*.25,my=(b.getNorth()-b.getSouth())*.25;
 const visto=([la,lo])=>z<4||la>b.getSouth()-my&&la<b.getNorth()+my&&[lo,lo+360,lo-360].some(x=>x>b.getWest()-mx&&x<b.getEast()+mx);
 // shortcut: al massimo 140 segnaposti insieme sullo schermo; gli altri compaiono avvicinandosi
 const gruppi=mpRaggruppa(segni,passo).filter(g=>visto(g.xy)).slice(0,140),vivi=new Set();
 for(const g of gruppi){
  const s=perId.get(g.ids[0]);if(!s)continue;
  const molti=g.ids.length>1,k=s.id;vivi.add(k);
  mpNodo(k,molti?{...s,n:g.ids.length,ids:g.ids,numeri:mpNumeriDi(g.ids.map(i=>perId.get(i)?.testo))}:s)
 }
 for(const [k,n] of mpNodi)if(!vivi.has(k)){mpNodi.delete(k);n.el.classList.add('via');setTimeout(()=>n.m.remove(),reduced()?0:140)}
 mpVentaglioDisegna();mpIconeTratte(segni);mpEtichette()
}
// Un gruppo di posti numerati dice i suoi numeri (2·3, 4–7), se no «2» sembrerebbe la seconda tappa
const mpNumeriDi=l=>{const n=l.filter(x=>x!=null).map(Number).sort((a,b)=>a-b);return n.length<2?'':n.length===2?n[0]+'·'+n[1]:n[0]+'–'+n.at(-1)};
const mpBollo=s=>s.n?`<b>${s.numeri||'+'+s.n}</b>`:s.testo!=null?`<b>${esc(s.testo)}</b>`:ico(s.icona||'MapPin',16);
const MP_SIGLE={ristorante:'Utensils',biglietto:'Ticket',prenotazione:'CalendarCheck2'};
function mpNodo(k,s){
 const html=`<span class="mp-bollo">${mpBollo(s)}${s.stato==='fatta'&&!s.n?'<i>'+ico('Check',10)+'</i>':s.stato==='conflitto'&&!s.n?'<i class="guaio">!</i>':s.testo!=null&&!s.n&&MP_SIGLE[s.tipo]?'<i class="che">'+ico(MP_SIGLE[s.tipo],10)+'</i>':''}</span>${s.nome?'<span class="mp-nome">'+esc(s.nome)+(s.n?' <small>+'+(s.n-1)+'</small>':'')+'</span>':''}`;
 const classe=['mp-segno','t-'+s.tipo,s.stato?'s-'+s.stato:'',s.n?'gruppo':'',s.id===mp.scelto?'scelto':'',s.vago?'vago':'',s.spento?'spento':''].filter(Boolean).join(' ');
 let n=mpNodi.get(k);
 if(!n){
  const el=document.createElement('div');el.tabIndex=0;el.setAttribute('role','button');
  n={el,m:new maplibregl.Marker({element:el,anchor:'center',opacityWhenCovered:'0'})};
  const tocca=e=>{e.stopPropagation();mpTocco(n.s)};
  el.onclick=tocca;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tocca(e)}};
  n.m.setLngLat(lngLat(s.xy)).addTo(mpMappa);mpNodi.set(k,n);el.classList.add('entra')
 }else if(n.s.xy+''!==s.xy+'')n.m.setLngLat(lngLat(s.xy));
 n.s=s;
 const el=n.el;
 if(n.html!==html){el.innerHTML=n.html=html}
 const lato=el.dataset.lato;
 if(n.classe!==classe){const nuovo=n.classe===undefined;for(const c of (n.classe||'').split(' '))c&&el.classList.remove(c);el.classList.add(...classe.split(' '));n.classe=classe;if(nuovo)setTimeout(()=>el.classList.remove('entra'),200)}
 if(lato)el.dataset.lato=lato;
 const colore=s.colore||'';if(n.colore!==colore){el.style.setProperty('--tinta',colore||'initial');if(!colore)el.style.removeProperty('--tinta');n.colore=colore}
 const z=s.id===mp.scelto?'6':s.stato==='prossima'||s.stato==='adesso'?'4':s.n?'2':s.peso>5?'3':'1';if(el.style.zIndex!==z)el.style.zIndex=z;
 const nome=s.n?s.n+' luoghi vicini a '+s.nome:[s.nome,MP_STATI[s.stato]||'',s.vago?'posizione indicativa':''].filter(Boolean).join(' · ');
 if(n.nome!==nome){el.setAttribute('aria-label',n.nome=nome)}
}
function mpTocco(s){
 mpVibra(8);
 if(s.solo==='fai')return s.fai();
 if(!s.n)return mpScegli(s.id);
 const punti=s.ids.map(i=>mpSegniAdesso().find(x=>x.id===i)).filter(Boolean),stretto=punti.every(p=>distance(p.xy,s.xy)<.035);
 // Stesso palazzo: avvicinarsi non li separa. Si aprono a ventaglio, e il pannello li elenca
 if(stretto||mpMappa.getZoom()>=17){mp.ventaglio={xy:s.xy,ids:s.ids};mp.scelto=null;mpDisegnaSegni();return mpElencoVicini(punti)}
 mpInquadra(punti.map(p=>p.xy),{ms:450,max:17.5})
}
function mpVentaglioDisegna(){
 mpFigli.forEach(m=>m.remove());mpFigli=[];const v=mp.ventaglio;
 if(!v||mpMappa.getZoom()<14){mp.ventaglio=null;return mpFonte('mp-steli',[])}
 const c=mpMappa.project(lngLat(v.xy)),steli=[],n=v.ids.length,raggio=n>8?92:62;
 v.ids.slice(0,14).forEach((id,i)=>{
  const s=mpSegniAdesso().find(x=>x.id===id);if(!s)return;
  const a=-Math.PI/2+i/Math.min(n,14)*2*Math.PI,ll=mpMappa.unproject([c.x+Math.cos(a)*raggio,c.y+Math.sin(a)*raggio]),el=document.createElement('div');
  el.className='mp-segno petalo t-'+s.tipo+(id===mp.scelto?' scelto':'')+(s.stato?' s-'+s.stato:'');el.innerHTML='<span class="mp-bollo">'+mpBollo(s)+'</span>';el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label',s.nome);
  el.onclick=e=>{e.stopPropagation();mpTocco(s)};
  mpFigli.push(new maplibregl.Marker({element:el}).setLngLat(ll).addTo(mpMappa));
  steli.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[lngLat(v.xy),ll.toArray()]}})
 });
 mpFonte('mp-steli',steli)
}
// I nomi: prima quelli che contano, e solo dove c'è posto. Il lato resta quello di prima finché ci sta
function mpEtichette(){
 if(!mpMappa)return;
 const z=mpMappa.getZoom(),w=mpMappa.getContainer().clientWidth,h=mpMappa.getContainer().clientHeight,presi=[],bolli=[];
 const l=[...mpNodi.values()].map(n=>({n,p:mpMappa.project(n.m.getLngLat())})).filter(({p})=>p.x>-40&&p.x<w+40&&p.y>-20&&p.y<h+20);
 for(const {p} of l)bolli.push(p);
 const conta=({n:{s}})=>(s.id===mp.scelto?1e6:0)+(s.stato==='prossima'||s.stato==='adesso'?1e4:0)+(s.peso||0)*10;
 l.sort((a,b)=>conta(b)-conta(a));
 for(const {n,p} of l){
  const s=n.s,t=n.el.querySelector('.mp-nome');if(!t)continue;
  const deve=s.id===mp.scelto,puo=deve||s.tipo==='citta'||s.stato==='prossima'||s.stato==='adesso'||(mpCarta.piccola?false:s.tipo==='hotel'?z>=12.5:z>=(s.n?12:13.2));
  let lato='';
  if(puo){
   const largo=Math.min(148,(s.nome.length+(s.n?4:0))*7.1+18),lati={destra:[p.x+20,p.y-12],sinistra:[p.x-20-largo,p.y-12],sotto:[p.x-largo/2,p.y+19],sopra:[p.x-largo/2,p.y-45]};
   const entra=([x,y])=>x>2&&x+largo<w-2&&!presi.some(q=>x<q[0]+q[2]+4&&x+largo+4>q[0]&&y<q[1]+27&&y+27>q[1])&&!bolli.some(q=>q!==p&&q.x+15>x&&q.x-15<x+largo&&q.y+15>y&&q.y-15<y+25);
   const prima=n.el.dataset.lato,ordine=[prima,'destra','sinistra','sotto','sopra'].filter((v,i,a)=>v&&a.indexOf(v)===i);
   lato=ordine.find(k=>entra(lati[k]))||(deve?'sopra':'');
   if(lato)presi.push([...lati[lato],largo])
  }
  if(lato){if(n.el.dataset.lato!==lato)n.el.dataset.lato=lato}else delete n.el.dataset.lato
 }
}

// ---- Le linee tra i posti
const MP_COLORI={volo:['#c3452c','#ff9c85'],treno:['#1160a4','#7db8f2'],auto:['#126c57','#74cdb2'],mezzi:['#5a56b8','#a9a6f5'],piedi:['#39414c','#d5dae2'],traghetto:['#0f7a94','#74c9de'],boh:['#7d7a74','#9aa3ae']};
const mpColore=t=>(MP_COLORI[t]||MP_COLORI.boh)[+mpBuio()];
function mpDisegnaLinee(){
 if(!mpMappa)return;
 const tratte=mpLinee(),buio=mpBuio();
 if(tratte===mpDisegnaLinee.l&&buio===mpDisegnaLinee.b&&mp.zona===mpDisegnaLinee.z&&mpMappa===mpDisegnaLinee.m)return;
 Object.assign(mpDisegnaLinee,{l:tratte,b:buio,z:mp.zona,m:mpMappa});
 mpFonte('mp-tratte',tratte.map(t=>({type:'Feature',properties:{tipo:t.tipo,colore:mpColore(t.tipo),stima:!!t.stima,fatta:!!t.fatta,scelta:!!t.scelta,spenta:!!t.spenta},geometry:{type:'LineString',coordinates:(t.linea||(t.tipo==='volo'?K.giro.arco(t.da,t.a):[t.da,t.a])).map(lngLat)}})));
 mpFonte('mp-zone',(mp.zona?.zone||[]).map(z=>({type:'Feature',properties:{min:z.min},geometry:z.geometria})))
}
// L'icona del mezzo a metà strada, solo se la linea sullo schermo è abbastanza lunga
let mpIcone=new Map();
function mpIconeTratte(){
 const vive=new Set();
 if(mpMappa&&(mp.vista==='viaggio'||mp.vista==='mia')&&!mpCarta.piccola&&mpMappa.getZoom()<11)for(const t of mpLinee()){
  if(t.tipo==='piedi'||!t.k)continue;
  const a=mpMappa.project(lngLat(t.da)),b=mpMappa.project(lngLat(t.a));if(Math.hypot(a.x-b.x,a.y-b.y)<86)continue;
  const linea=t.linea||(t.tipo==='volo'?K.giro.arco(t.da,t.a):[t.da,[(t.da[0]+t.a[0])/2,(t.da[1]+t.a[1])/2],t.a]),m=linea[Math.floor(linea.length/2)];
  vive.add(t.k);let n=mpIcone.get(t.k);
  if(!n){const el=document.createElement('button');el.type='button';el.className='mp-mezzo';el.dataset.do='mptratta:'+t.k;n={el,m:new maplibregl.Marker({element:el,opacityWhenCovered:'0'}).setLngLat(lngLat(m)).addTo(mpMappa)};mpIcone.set(t.k,n);mpTocchi.push(()=>{n.m.remove();mpIcone.delete(t.k)})}
  const [i,nome]=MP_MEZZI[t.tipo]||MP_MEZZI.boh;if(n.i!==i){n.i=i;n.el.innerHTML=ico(i,14)}n.el.style.color=mpColore(t.tipo);n.el.setAttribute('aria-label',nome+' · '+t.nomi)
 }
 for(const [k,n] of mpIcone)if(!vive.has(k)){n.m.remove();mpIcone.delete(k)}
}
