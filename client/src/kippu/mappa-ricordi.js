/* La mappa, 8 · Dopo il viaggio: i ricordi (posti visti, foto, spese, passeggiate) e il viaggio che si rivede.
   Le foto sono file dei Documenti; le passeggiate registrate restano solo su questo dispositivo */
// Un luogo può cambiare chiave (un'idea che va in programma, un'attività tolta): si cerca con tutte le sue
const mpSigle=l=>[l.id,...l.libri.map(b=>'b'+b.id),...l.attivita.map(a=>'a'+a.id),...l.idee.map(i=>i.favorite?'f'+i.favorite:'i'+i.id)];
const mpDelLuogo=(c,l)=>{const s=new Set(mpSigle(l));return mpTutti(c).filter(([,v])=>s.has(v)).map(([k])=>k.slice(3))};
const mpPreferito=l=>mpSigle(l).some(k=>mpSegno('c-'+k)==='1');
function mpCuore(l){const su=mpPreferito(l);if(su){for(const k of mpSigle(l))delete T.resolved['val-mp-c-'+k];save('',true)}else mpSegna('c-'+l.id,'1')}
const mpMio=l=>!l.trovato||l.giaMio;
const mpFotoMie=l=>mpDelLuogo('r',l).map(id=>get('docs',id)).filter(Boolean);
const mpUrlFoto=new Map();
// Le foto si caricano dopo, una alla volta, quando la scheda è già aperta
async function mpCaricaFoto(){
 for(const i of document.querySelectorAll('.mp img[data-foto]:not([src])')){
  const id=i.dataset.foto;if(!mpUrlFoto.has(id)){const f=get('docs',id);if(!f)continue;try{mpUrlFoto.set(id,URL.createObjectURL(await mpMini(await leggiFile(f))))}catch{i.closest('button')?.classList.add('manca');continue}}
  if(i.isConnected)i.src=mpUrlFoto.get(id)
 }
}
// Per un quadratino da 92 non serve la foto intera; se il browser non la sa rimpicciolire si usa com'è
async function mpMini(f){
 try{const b=await createImageBitmap(f,{resizeWidth:300}),c=document.createElement('canvas');c.width=b.width;c.height=b.height;c.getContext('2d').drawImage(b,0,0);b.close();return await new Promise(ok=>c.toBlob(x=>ok(x||f),'image/jpeg',.8))}catch{return f}
}
function mpLasciaFoto(){for(const i of mpPagina?.querySelectorAll('img[data-foto][src]')||[])i.removeAttribute('src');for(const u of mpUrlFoto.values())URL.revokeObjectURL(u);mpUrlFoto.clear()}
const mpFotine=l=>{const f=mpFotoMie(l);return f.length?`<div class="mp-fotine">${f.map(d=>click('mpapri:'+d.id,`<img data-foto="${esc(d.id)}" alt="${esc(d.name)}">`,'mp-fotina','aria-label="Apri la foto '+esc(d.name)+'"')).join('')}</div>`:''};
const mpRicordoDi=l=>!mpMio(l)||l.capo?'':mpSezione('Ricordi',mpFotine(l)+mpFila(mpTasto('mpvisto:'+l.id,'Check',l.visitato?'Visitato':'Segna visitato',l.visitato?'on':''),mpTasto('mpcuore:'+l.id,'Heart',mpPreferito(l)?'Tra i preferiti':'Preferito',mpPreferito(l)?'on':''),mpTasto('mpfoto:'+l.id,'Camera','Aggiungi foto')));
function mpAggiungiFoto(l){
 const i=document.createElement('input');i.type='file';i.accept='image/*';i.multiple=true;
 i.onchange=async()=>{
  const l0=[...i.files].slice(0,8);if(!l0.length)return;toast(l0.length>1?'Carico le foto…':'Carico la foto…');let fatte=0;
  for(const f of l0)try{const prima=new Set(T.docs.map(d=>d.id));await K.documento(T,{cat:'misc',holder:'group',name:l.nome},f);const d=T.docs.find(d=>!prima.has(d.id));if(d){T.resolved['val-mp-r-d'+d.id]=l.id;fatte++}}catch(x){toast(x.message||'La foto non è partita. Riprova con la rete.');break}
  if(fatte)save(fatte===1?'Foto aggiunta: la vedi solo tu, finché non la condividi dai Documenti':fatte+' foto aggiunte: le vedi solo tu, finché non le condividi dai Documenti',true)
 };i.click()
}
// ---- Le spese di un luogo
const mpSpeseDi=l=>{if(!mpMio(l)||l.capo)return '';const s=mpDelLuogo('s',l).map(id=>get('money',id)).filter(Boolean);return mpSezione('Spese',s.map(x=>mpRiga('expense:'+x.id,mpNumero(ico('Wallet',15),'icona'),x.name,esc(money(x.value,x.cur)))).join('')+(T.money.length?click('mpspesa:'+l.id,ico('Plus',15)+'<span>Collega una spesa</span>','mp-aggiungi'):''),s.length>1?'<b>'+esc(money(s.reduce((t,x)=>t+euro(x),0),'EUR'))+'</b>':'')};
function mpSpesaScegli(l){
 const gia=new Set(mpDelLuogo('s',l));
 show('Quale spesa è di «'+l.nome+'»?','<div class="card">'+[...T.money].sort((a,b)=>(b.data||'').localeCompare(a.data||'')).map(x=>row('mpspesasi:'+x.id+':'+l.id,dot(gia.has(x.id)?'Check':'Wallet',gia.has(x.id)?'green':'sand'),x.name,money(x.value,x.cur)+(x.data?' · '+short(x.data):''))).join('')+'</div>')
}

// ---- La mappa dei ricordi
const mpVisti=()=>mpUnaVolta('visti',()=>[...mpLuoghi().values()].filter(l=>l.visitato&&l.xy&&!l.capo&&(l.tipo!=='hotel')));
const mpGiorniFatti=()=>days().filter(d=>d<=oggiLi());
MP_FOGLI.ricordi=f=>{
 const visti=mpVisti(),pref=visti.filter(mpPreferito),oggi=oggiLi(),citta=T.stops.filter(s=>s.start<=oggi),km=mpCollegamenti().filter(c=>(c.b?.date||c.s.start)<=oggi).reduce((t,c)=>t+c.km,0),piedi=mpGiorniFatti().reduce((t,d)=>t+mpConti(d).piedi,0),foto=mpTutti('r').filter(([k])=>get('docs',k.slice(3))).length;
 const stat=[[citta.length,citta.length===1?'città':'città'],[visti.length,visti.length===1?'posto visto':'posti visti'],[km>50?Math.round(km/10)*10:0,'km di viaggio'],[Math.round(piedi),'km a piedi, circa'],[foto,'foto']].filter(([n])=>n);
 return {testa:mpTitolo('Ricordi',esc(T.name+' · '+range(T.start,T.end,true)),mpIndietro('Chiudi')),corpo:(stat.length?`<dl class="mp-stat">${stat.map(([n,t])=>`<div><dt>${t}</dt><dd>${n.toLocaleString('it-IT')}</dd></div>`).join('')}</dl>`:'')+
  mpFila(mpTasto('mpriproduci','Play','Rivedi il viaggio','ink'),mpTasto('mpcondividi','Share2','Condividi'),during()?mpTasto('mpregistra','Footprints',mp.registra?'Ferma la registrazione':'Registra la passeggiata',mp.registra?'on':''):'')+
  (mp.registra?'<small class="mp-piccolo">Registro finché la mappa resta aperta con lo schermo acceso. La traccia resta solo su questo dispositivo.</small>':f.tracce?`<small class="mp-piccolo">${mpKm(f.tracce)} di passeggiate registrate, solo su questo dispositivo. ${click('mpviatracce','Cancellale','textbtn')}</small>`:'')+
  mpSezione('I preferiti',pref.map(l=>mpRiga('mpscegli:'+l.id,`<span class="mp-foto">${mpFotoDi(l)||mpNumero(ico('Heart',16),'grande')}</span>`,l.nome,esc(l.attivita[0]?short(l.attivita[0].date):l.dove))).join(''))+
  (visti.length?mpGiorniFatti().map(d=>{const l=[...new Set(mpGiornata(d).voci.filter(v=>v.luogo&&!v.annullata&&(v.fatta||visti.includes(v.luogo))).map(v=>v.luogo))],note=mpNote().filter(n=>n.d===d);return l.length||note.length?mpSezione(long(d),l.map(x=>mpRiga('mpscegli:'+x.id,`<span class="mp-foto">${mpFotoDi(x)||mpNumero(ico(MP_ICONE[x.tipo]||'MapPin',16),'grande')}</span>`,x.nome,esc(x.dove),mpPreferito(x)?ico('Heart',15):'')+mpFotine(x)).join('')+note.map(n=>mpRiga('mpnota:'+n.id,mpNumero(ico('PenLine',14),'icona'),n.testo,'')).join('')):''}).join(''):'<p class="mp-vuoto">Qui si raccolgono da soli i posti visti, giorno per giorno. Puoi aggiungere foto e note dalla scheda di ogni posto.</p>')}
};
const mpTracce=async(t=T.id)=>(await K.dispensa.leggi('passi-'+t).catch(()=>null))||[];
async function mpRicordi(){
 mpApriFoglio('ricordi',{k:'r',linee:()=>mpFaiViaggio(),chiudi:()=>mpFonte('mp-traccia',[])});
 mpInquadra(mpVisti().length?mpVisti().map(l=>l.xy):mpCitta().map(c=>c.xy),{ms:600,max:13});
 const f=mp.foglio,t=await mpTracce();if(mp.foglio!==f)return;
 f.tracce=t.reduce((s,l)=>s+l.p.slice(1).reduce((n,p,i)=>n+distance(l.p[i],p),0),0);
 mpFonte('mp-traccia',t.map(l=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:l.p.map(lngLat)}})));mpAggiorna()
}
const mpFaiViaggio=()=>mpCollegamenti().map(c=>({k:c.k,tipo:c.tipo,da:c.da.xy,a:c.a.xy,linea:c.tipo==='auto'?mpStradaPronta(c.da.xy,c.a.xy,'Auto o taxi')?.linea:null,stima:c.tipo==='auto',nomi:c.da.nome+' – '+c.a.nome}));
// La passeggiata si registra solo se lo chiedi
async function mpRegistraCambia(){
 if(mp.registra){await mpRegistraFine();return mpRicordi()}
 mp.registra={tid:T.id,d:during(),p:[],prima:await mpTracce()};if(mpIo.ascolto==null)mpAccendiPosizione();mpAggiorna()
}
// Si salva ogni mezzo minuto: se l'app si chiude, la passeggiata resta
const mpSalvaPasso=r=>r.p.length>1?K.dispensa.scrivi('passi-'+r.tid,[...r.prima,{d:r.d,p:r.p}]):Promise.resolve();
async function mpRegistraFine(){
 const r=mp.registra;mp.registra=null;if(!r)return;if(nav!=='map')mpSpegniPosizione(false);
 try{await mpSalvaPasso(r);toast(r.p.length>1?'Passeggiata salvata su questo dispositivo':'Troppo corta: non l’ho salvata')}catch{toast('Non sono riuscito a salvarla.')}
}
let mpUltimaTraccia=0;
function mpRegistra(xy){
 const r=mp.registra;if(!r)return;if(r.tid!==T.id)return void mpRegistraFine();if(mpIo.preciso>60)return;const u=r.p.at(-1);if(u&&distance(u,xy)<.012)return;
 r.p.push(xy.map(n=>+n.toFixed(5)));if(Date.now()-(r.salvata||0)>30000){r.salvata=Date.now();mpSalvaPasso(r).catch(()=>{})}if(Date.now()-mpUltimaTraccia>3000&&mpMappa){mpUltimaTraccia=Date.now();mpFonte('mp-traccia',[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r.p.map(lngLat)}}])}
}
async function mpCondividi(){
 const v=mpVisti(),pref=v.filter(mpPreferito),testo=[T.name+' · '+range(T.start,T.end,true),T.stops.map(s=>s.city).join(' → '),v.length?mpPlurale(v.length,'posto visto','posti visti'):'',pref.length?'I preferiti: '+pref.map(l=>l.nome).join(', '):''].filter(Boolean).join('\n');
 // Anche l'immagine della cartina, se il telefono la sa mandare
 let file=null;try{const b=await new Promise(ok=>{mpMappa.once('render',()=>mpMappa.getCanvas().toBlob(ok,'image/png'));mpMappa.triggerRepaint()});if(b)file=new File([b],'viaggio.png',{type:'image/png'})}catch{}
 try{if(navigator.share)await navigator.share(file&&navigator.canShare?.({files:[file]})?{title:T.name,text:testo,files:[file]}:{title:T.name,text:testo});else{await navigator.clipboard.writeText(testo);toast('Riassunto copiato')}}catch{}
}

// ---- Il viaggio che si rivede: spostamento per spostamento, si può fermare e trascinare
let mpGiroDi=null;
function mpFaiPassi(){
 const out=[],visti=new Set();
 for(const d of days())for(const t of mpTratti(d)){
  const tipo=t.libro?MP_DISEGNO[t.libro.type]:MP_DISEGNO[t.mezzo]||'auto',km=distance(t.da.xy,t.a.xy);if(km<.05)continue;
  visti.add(clean(t.a.nome));
  out.push({d,tipo,da:t.da.xy,a:t.a.xy,nome:t.a.nome,km,l:t.v?.luogo,linea:tipo==='volo'?K.giro.arco(t.da.xy,t.a.xy):mpStradaPronta(t.da.xy,t.a.xy,t.mezzo)?.linea||[t.da.xy,t.a.xy]})
 }
 // Le città a cui si arriva senza biglietto
 for(const c of mpCollegamenti().filter(c=>!c.b)){const p={d:c.s.start,tipo:c.tipo,da:c.da.xy,a:c.a.xy,nome:c.a.nome,km:c.km,linea:mpStradaPronta(c.da.xy,c.a.xy,'Auto o taxi')?.linea||[c.da.xy,c.a.xy]},i=out.findIndex(x=>x.d>=p.d);out.splice(i<0?out.length:i,0,p)}
 // Un viaggio lungo dura al massimo un minuto e mezzo: dai giorni in città restano le cose più importanti
 const lunghi=out.filter(p=>p.km>30),corti=out.filter(p=>p.km<=30),posto=Math.max(12,60-lunghi.length),ogni=Math.max(1,Math.ceil(corti.length/posto)),tieni=new Set([...lunghi,...corti.filter((_,i)=>i%ogni===0)]);
 return out.filter(p=>tieni.has(p)).map(p=>({...p,ms:p.km>30?2600:1100}))
}
MP_FOGLI.riproduci=f=>{const p=mpGiroDi?.passi[mpGiroDi.i],n=mpGiroDi?.passi.length||0;return {testa:mpTitolo(p?p.nome:T.name,esc(p?long(p.d):''),mpIndietro('Chiudi'))+(n?`<div class="mp-lettore">${ib('mpgiro:-1','ChevronLeft','Tappa prima','icon outline')}${click('mpgiro:0',ico(mpGiroDi.va?'Pause':'Play',22),'mp-play','aria-label="'+(mpGiroDi.va?'Ferma':'Avvia')+'"')}${ib('mpgiro:1','ChevronRight','Tappa dopo','icon outline')}${click('mpgiroveloce',(f.veloce||1)+'×','filter')}</div><input class="mp-cursore" type="range" min="0" max="${n-1}" step="1" value="${mpGiroDi.i}" aria-label="Punto del viaggio">`:''),corpo:n?`<small class="mp-piccolo"><span class="mp-conta">${mpGiroDi.i+1}</span> di ${n}${reduced()?' · animazioni ridotte: si passa da una tappa all’altra':''}</small>`:'<p class="mp-vuoto">Servono almeno due posti sulla mappa.</p>'}};
function mpRiproduci(){
 if(!mpMappa){mp.dopo=mpRiproduci;return}   // la cartina si sta ancora aprendo: parte appena c'è
 mpFermaGiro();const passi=mpFaiPassi();mpGiroDi={passi,i:0,q:0,va:passi.length>0,camera:-1,ultimo:0,segno:null};
 mpApriFoglio('riproduci',{k:'g',veloce:1,linee:()=>mpFaiViaggio().map(l=>({...l,spenta:true})),chiudi:mpFermaGiro},{altezza:mpLargo()?1:0});
 if(!passi.length)return;
 const el=document.createElement('div');el.className='mp-viandante';mpGiroDi.segno=new maplibregl.Marker({element:el}).setLngLat(lngLat(passi[0].da)).addTo(mpMappa);
 mpGiroPasso();mpGiroDi.raf=requestAnimationFrame(mpGiroAvanti)
}
// All'inizio di ogni passo la cartina si mette comoda: tutto il tratto in vista
function mpGiroPasso(){
 const g=mpGiroDi,p=g.passi[g.i];g.segno.getElement().innerHTML=ico((MP_MEZZI[p.tipo]||MP_MEZZI.boh)[0],16);
 if(g.camera!==g.i){g.camera=g.i;const b=mpMappa.getBounds(),dentro=[p.da,p.a].every(x=>b.contains(lngLat(x)));if(!dentro||p.km>30||mpMappa.project(lngLat(p.da)).dist(mpMappa.project(lngLat(p.a)))<60)mpInquadra([p.da,p.a],{ms:p.km>30?900:500,max:15.5})}
 mpGiroScrivi()
}
// Solo le parole e il cursore: riscrivendo tutto, il cursore scapperebbe da sotto il dito
function mpGiroScrivi(){
 const g=mpGiroDi,c=$('.mp-cursore');if(!c||mp.foglio?.tipo!=='riproduci')return mpAggiorna(false);
 const p=g.passi[g.i],t=$('.mp-testa');c.value=g.i;t.querySelector('h2').textContent=p.nome;t.querySelector('.mp-parole small').textContent=long(p.d);$('.mp-conta').textContent=g.i+1
}
function mpGiroAvanti(ora){
 const g=mpGiroDi;if(!g||!mpMappa)return;const p=g.passi[g.i],dt=Math.min(60,ora-(g.ultimo||ora));g.ultimo=ora;
 if(g.va){
  g.q+=dt*(mp.foglio?.veloce||1)/p.ms;
  const q=Math.min(1,g.q),e=reduced()?1:q<.5?2*q*q:1-(-2*q+2)**2/2,{xy}=K.giro.riproduci(p.linea.map(xy=>({xy})),e);g.segno.setLngLat(lngLat(xy));
  if(!g.traccia||ora-g.traccia>90){g.traccia=ora;const n=Math.max(1,Math.round(e*(p.linea.length-1)));mpFonte('mp-traccia',[...g.passi.slice(0,g.i).map(x=>x.linea),[...p.linea.slice(0,n),xy]].filter(l=>l.length>1).map(l=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:l.map(lngLat)}})))}
  // Una breve sosta all'arrivo, per leggere dove sei
  if(g.q>=1.25){if(g.i<g.passi.length-1){g.i++;g.q=0;mpGiroPasso()}else{g.va=false;mpInquadra(g.passi.flatMap(x=>[x.da,x.a]),{ms:900,max:12});mpAggiorna(false)}}
 }
 g.raf=requestAnimationFrame(mpGiroAvanti)
}
function mpGiroVai(i){const g=mpGiroDi;if(!g?.passi.length)return;g.i=Math.max(0,Math.min(g.passi.length-1,i));g.q=0;g.traccia=0;g.segno.setLngLat(lngLat(g.passi[g.i].da));mpGiroPasso()}
function mpGiroTasto(k){const g=mpGiroDi;if(!g)return;if(k==='0'){if(!g.va&&g.i===g.passi.length-1&&g.q>=1)mpGiroVai(0);g.va=!g.va;g.ultimo=0;return mpAggiorna(false)}mpGiroVai(g.i+ +k)}
function mpFermaGiro(){const g=mpGiroDi;if(!g)return;cancelAnimationFrame(g.raf);g.segno?.remove();mpGiroDi=null;mpFonte('mp-traccia',[]);if(mp.foglio?.tipo==='riproduci')mp.foglio=null}
document.addEventListener('input',e=>{if(e.target.matches('.mp-cursore')){mpDito=performance.now();mpGiroVai(+e.target.value)}});
