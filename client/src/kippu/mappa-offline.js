/* La mappa, 9 · Senza rete: la cartina di una città si scarica (OpenFreeMap lo permette, se lo chiedi tu), con le strade dei suoi giorni
   e i servizi intorno all'hotel. Con una città scaricata le piastrelle passano dal protocollo «kippu»: prima la copia, poi la rete */
const MP_CASSETTO='kippu-cartine',MP_OFM='https://tiles.openfreemap.org/',MP_MASSIMO=2500,MP_PESO=50e6;
let mpPacchi=null,mpScarico=null,mpModello=null;
const mpLeggiPacchi=async()=>mpPacchi??=(await K.dispensa.leggi('pacchi').catch(()=>null))||[];
const mpCassetto=()=>caches.open(MP_CASSETTO);
const mpPezzo=async k=>(await caches.match('/'+k,{cacheName:MP_CASSETTO}))?.arrayBuffer();   // così non lo ricrea vuoto dopo averlo tolto
// L'indirizzo delle piastrelle ha dentro la data: si chiede ogni volta, non si scrive a mano
const mpIndirizzo=()=>mpModello??=fetch(MP_OFM+'planet',{referrerPolicy:'origin',signal:AbortSignal.timeout(8000)}).then(r=>r.json()).then(j=>j.tiles[0]).catch(e=>{mpModello=null;throw e});
function mpProtocollo(){
 if(mpProtocollo.fatto)return;mpProtocollo.fatto=true;
 maplibregl.addProtocol('kippu',async({url},ferma)=>{
  const k=url.slice(8),copia=await mpPezzo(k).catch(()=>null);if(copia)return {data:k.endsWith('.json')?JSON.parse(new TextDecoder().decode(copia)):copia};
  let vero=MP_OFM+k;if(k.startsWith('t/')){const [,z,x,y]=k.split('/');vero=(await mpIndirizzo()).replace('{z}',z).replace('{x}',x).replace('{y}',y)}
  const r=await fetch(vero,{referrerPolicy:'origin',signal:ferma.signal});if(!r.ok)throw Error('Piastrella '+r.status);
  return {data:k.endsWith('.json')?await r.json():await r.arrayBuffer()}
 })
}
const mpStileOffline=s=>({...s,glyphs:'kippu://fonts/{fontstack}/{range}.pbf',sprite:'kippu://sprites/ofm_f384/ofm',sources:{...s.sources,openmaptiles:{type:'vector',tiles:['kippu://t/{z}/{x}/{y}'],minzoom:0,maxzoom:14}}});
const mpStileCopia=async()=>{const b=await mpPezzo('stile').catch(()=>null);return b?JSON.parse(new TextDecoder().decode(b)):null};

// Quali piastrelle: intorno ai posti della città, almeno 5 km dal centro
function mpPiastrelle(c){
 const vicini=[c.xy,...[...mpLuoghi().values()].filter(l=>l.xy&&!l.vago&&!l.capo&&distance(l.xy,c.xy)<18).map(l=>l.xy)],y=n=>(1-Math.asinh(Math.tan(n*Math.PI/180))/Math.PI)/2;
 for(let bordo=5;;bordo*=.7){
  const dy=bordo/111,dx=dy/Math.max(.2,Math.cos(c.xy[0]*Math.PI/180)),mar=bordo<5?1:.3,out=new Set();
  const la=vicini.map(p=>p[0]),lo=vicini.map(p=>p[1]),b=[Math.min(c.xy[0]-dy,Math.min(...la)-dy*mar),Math.min(c.xy[1]-dx,Math.min(...lo)-dx*mar),Math.max(c.xy[0]+dy,Math.max(...la)+dy*mar),Math.max(c.xy[1]+dx,Math.max(...lo)+dx*mar)];
  for(let z=0;z<15;z++){const n=2**z;for(let x=Math.floor((b[1]+180)/360*n);x<=Math.floor((b[3]+180)/360*n);x++)for(let r=Math.floor(y(b[2])*n);r<=Math.floor(y(b[0])*n);r++)out.add(z+'/'+(x+n)%n+'/'+r)}
  if(out.size<220||bordo<1.5)return [...out].slice(0,MP_MASSIMO)
 }
}
// Solo i numeri e la barra: riscrivendo la riga, il dito su «Ferma» andrebbe a vuoto
const mpPercento=io=>Math.round(io.fatte/io.tutte*100)+'%';
function mpAvanza(io){const b=$('.mp-barra');if(b){b.firstElementChild.style.width=mpPercento(io);b.previousElementSibling.textContent=mpPercento(io)+' · '+mpMB(io.byte)}}
const mpMB=b=>(b/1e6).toLocaleString('it-IT',{maximumFractionDigits:b<1e7?1:0})+' MB';
const MP_CARATTERI=['0-255','256-511','512-767','7680-7935','8192-8447'];
async function mpScaricaCitta(id){
 const c=mpCitta().find(c=>c.s.id===id);if(!c?.xy)return toast('Questa città non ha una posizione.');if(mpScarico)return toast('Sto già scaricando una città.');
 if(navigator.onLine===false)return toast('Serve la rete per scaricare.');if(!globalThis.caches)return toast('Questo browser non può tenere la cartina.');
 const io=mpScarico={id,fatte:0,tutte:1,byte:0,ferma:new AbortController()};mpAggiorna(false);
 try{
  const {quota=0,usage=0}=await navigator.storage?.estimate?.()||{};if(quota&&quota-usage<60e6)throw Error('Poco spazio su questo dispositivo: libera almeno 60 MB.');
  void navigator.storage?.persist?.();
  const cassetto=await mpCassetto(),modello=await mpIndirizzo(),stile=await mpStileOnline();if(!stile)throw Error('La cartina non risponde: riprova tra poco.');
  const [prima]=(await mpLeggiPacchi()).filter(p=>p.id===id),l=mpPiastrelle(c);
  const fonts=[...new Set(stile.layers.flatMap(x=>x.layout?.['text-font']?[x.layout['text-font'].join()]:[]))];
  const lavori=[...l.map(t=>{const [z,x,y]=t.split('/');return ['t/'+t,modello.replace('{z}',z).replace('{x}',x).replace('{y}',y)]}),...fonts.flatMap(f=>MP_CARATTERI.map(r=>['fonts/'+f+'/'+r+'.pbf',MP_OFM+'fonts/'+encodeURIComponent(f)+'/'+r+'.pbf'])),...['','@2x'].flatMap(s=>['.json','.png'].map(e=>['sprites/ofm_f384/ofm'+s+e,MP_OFM+'sprites/ofm_f384/ofm'+s+e]))];
  io.tutte=lavori.length;
  const versione=modello.match(/planet\/([^/]+)/)?.[1]||'',metti=async([k,u])=>{
   const gia=await cassetto.match('/'+k);
   // Già scaricata per un'altra città, stessa edizione: non si richiede
   if(gia&&gia.headers.get('x-edizione')===versione){io.fatte++;return}
   const r=await fetch(u,{referrerPolicy:'origin',signal:io.ferma.signal});if(!r.ok&&r.status!==204&&r.status!==404)throw Error();
   const b=r.ok?await r.arrayBuffer():new ArrayBuffer(0);io.byte+=b.byteLength;if(io.byte>MP_PESO)throw Error('Questa zona è troppo grande.');
   await cassetto.put('/'+k,new Response(b,{headers:{'x-edizione':versione}}));io.fatte++;
   if(io.fatte%8===0)mpAvanza(io)
  };
  // Quattro alla volta, come chiede OpenFreeMap
  let i=0;await Promise.all([0,1,2,3].map(async()=>{while(i<lavori.length){const x=lavori[i++];try{await metti(x)}catch(e){if(io.ferma.signal.aborted||e.message||e.name==='QuotaExceededError')throw e;await metti(x)}}}));
  await cassetto.put('/stile',new Response(JSON.stringify(stile)));
  // Le strade dei suoi giorni e i servizi intorno all'hotel: un di più, se non arrivano la cartina c'è lo stesso
  io.dopo=true;mpAggiorna(false);
  for(const d of days().filter(d=>d>=c.s.start&&d<=c.s.end))for(const t of mpTratti(d).filter(t=>!t.libro&&!mpStradaPronta(t.da.xy,t.a.xy,t.mezzo)))if(t.mezzo!=='Mezzi')await mpChiediStrada(t.da.xy,t.a.xy,t.mezzo).catch(()=>{});
  const qui=c.hotel.find(h=>h.xy)?.xy||c.xy,posti={};for(const k of ['alimentari','servizi','trasporti','mangiare','caffe','vedere'])posti[k]=await mpPrendiPosti(k,qui,MP_CATEGORIE[k][3]).then(r=>r.l.slice(0,60)).catch(()=>[]);
  const p={id,tid:T.id,nome:c.s.city,xy:qui,quando:Date.now(),byte:io.byte||prima?.byte||0,pezzi:l,posti};
  mpPacchi=[...mpPacchi.filter(x=>x.id!==id),p];await K.dispensa.scrivi('pacchi',mpPacchi);toast(c.s.city+' è pronta senza rete');mpUsaCopie()
 }catch(e){toast(io.ferma.signal.aborted?'Download interrotto':e.name==='QuotaExceededError'?'Spazio finito su questo dispositivo.':e.message||'Il download si è fermato: riprova, riparte da dov’era.')}
 finally{mpScarico=null;mpAggiorna(false)}
}
// La cartina passa alle copie (o le lascia) senza ricaricare la pagina
const mpUsaCopie=()=>{if(mpCarta){mpCarta.stile='';void mpCambiaStile()}};
async function mpTogliPacco(id){
 const via=mpPacchi.find(p=>p.id===id);if(!via)return;mpPacchi=mpPacchi.filter(p=>p!==via);
 const restano=new Set(mpPacchi.flatMap(p=>p.pezzi)),c=await mpCassetto();
 if(mpPacchi.length)for(const t of via.pezzi)if(!restano.has(t))await c.delete('/t/'+t);if(!mpPacchi.length)await caches.delete(MP_CASSETTO);
 await K.dispensa.scrivi('pacchi',mpPacchi).catch(()=>{});toast('Cartina di '+via.nome+' tolta');mpUsaCopie();mpAggiorna(false)
}
// I servizi scaricati intorno all'hotel, quando la rete non c'è
const mpPostiCopia=(cat,xy)=>{const l=(mpPacchi||[]).filter(p=>distance(p.xy,xy)<12).flatMap(p=>p.posti?.[cat]||[]);return l.length?{l,campi:{orari:l.some(x=>x.orari)},copia:true}:null};
MP_FOGLI.scarica=f=>{
 const l=mpPacchi||[],tot=l.reduce((s,p)=>s+p.byte,0),altre=l.filter(p=>!mpCitta().some(c=>c.s.id===p.id));   // di altri viaggi, dell'altro piano o di una città tolta
 return {testa:mpTitolo('Senza rete',esc(l.length?mpPlurale(l.length,'città scaricata','città scaricate')+' · '+mpMB(tot):'Scarica la cartina prima di partire'),mpIndietro('Chiudi')),corpo:
  mpSezione('Le cartine','<div class="mp-elenco">'+mpCitta().map(c=>{const p=l.find(p=>p.id===c.s.id),io=mpScarico?.id===c.s.id?mpScarico:null,n=p||io?0:c.xy?mpPiastrelle(c).length:0,vecchia=p&&Date.now()-p.quando>60*864e5;
   return `<div class="mp-pacco"><span class="rowtext"><b>${esc(c.s.city)}</b><small>${io?io.dopo?'Quasi fatto: strade e servizi…':mpPercento(io)+' · '+mpMB(io.byte):p?ico('CircleCheck',14)+' '+mpMB(p.byte)+' · '+new Date(p.quando).toLocaleDateString('it-IT',{day:'numeric',month:'short'})+(vecchia?' · <em>da aggiornare</em>':''):c.xy?'Circa '+mpMB(n*2e5):'Senza posizione'}</small>${io?`<i class="mp-barra"><u style="width:${mpPercento(io)}"></u></i>`:''}</span>${io?ib('mpfermascarico','X','Interrompi','icon outline'):p?ib('mpscaricacitta:'+c.s.id,'RefreshCw','Aggiorna '+c.s.city,'icon outline')+ib('mptoglicitta:'+c.s.id,'Trash2','Togli la cartina di '+c.s.city,'icon outline'):c.xy?ib('mpscaricacitta:'+c.s.id,'Download','Scarica '+c.s.city,'icon ink'):''}</div>`}).join('')+'</div>')+
  (altre.length?mpSezione('Altre cartine scaricate',altre.map(p=>`<div class="mp-pacco"><span class="rowtext"><b>${esc(p.nome)}</b><small>${mpMB(p.byte)}</small></span>${ib('mptoglicitta:'+p.id,'Trash2','Togli la cartina di '+p.nome,'icon outline')}</div>`).join('')):'')+
  mpSezione('Il resto del viaggio',mpRiga('pronto',mpNumero(ico('Ticket',15),'icona'),'Programma, biglietti e documenti','Controlla che cosa si apre senza rete',ico('ChevronRight',16)))+
  `<p class="mp-piccolo">${f.spazio?'Su questo dispositivo restano circa '+mpMB(f.spazio)+'. ':''}Con la cartina scarichi anche le strade di quei giorni e i servizi intorno all’hotel. Senza download restano i contorni e i tuoi posti. Satellite e percorsi nuovi hanno bisogno della rete.</p>`}
};
async function mpApriScarica(){
 await mpLeggiPacchi();mpApriFoglio('scarica',{k:'s'});const f=mp.foglio,{quota=0,usage=0}=await navigator.storage?.estimate?.().catch(()=>({}))||{};f.spazio=quota-usage;if(mp.foglio===f)mpAggiorna(false)
}
