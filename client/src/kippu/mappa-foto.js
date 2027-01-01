/* La mappa, 5 · Le fotografie. Le trova il server (/api/foto): solo immagini libere di Wikimedia, riconosciute dal nome e dalla posizione; se non è sicuro, niente foto.
   Prima viene quella scelta da voi (segno "val-mp-p-…"), poi quella trovata, poi l'icona della categoria.
   Nelle pagine c'è solo il posto vuoto, <span class="mp-f" data-f="id">: l'immagine la mette mpVesti, dopo. Così una foto che arriva non fa riscrivere niente, e non lampeggia */
const MP_QUANTE_FOTO={normale:'Sempre',risparmio:'Risparmia dati',mai:'Mai'};
const mpRisparmio=()=>{const f=mpPreferenze().foto;return f==='normale'&&navigator.connection?.saveData?'risparmio':f};
const MP_FOTO_VALE=60*864e5,MP_FOTO_NIENTE=7*864e5,MP_FOTO_MAX=1200;
let mpSchede=null,mpFotoVersione=0;   // chiave → {s: quello che sa il server (o null), q: quando}
const mpLeggiSchede=async()=>mpSchede??=new Map(Object.entries((await K.dispensa.leggi('foto').catch(()=>null))||{}));
const mpScriviSchede=()=>{clearTimeout(mpScriviSchede.t);mpScriviSchede.t=setTimeout(()=>{
 if(mpSchede.size>MP_FOTO_MAX)mpSchede=new Map([...mpSchede].sort((a,b)=>b[1].q-a[1].q).slice(0,MP_FOTO_MAX*.8));
 K.dispensa.scrivi('foto',Object.fromEntries(mpSchede)).catch(()=>{})
},1200)};

// ---- Che cosa si chiede. Il titolo scritto da una persona ("Pranzo leggero") non è un posto: serve un luogo suo, o una posizione precisa
const mpChiaveFoto=id=>mpSegno('p-'+id);
const mpScelta=l=>{for(const k of l.tipo==='citta'?[l.id]:mpSigle(l)){const v=mpChiaveFoto(k);if(v)return v}return ''};   // "Nome del file.jpg", "doc:12", "0" = nessuna
const mpDomande=new Map();
function mpDomanda(l){
 const scelta=mpScelta(l),pulita=!scelta||scelta==='0'||scelta.startsWith('doc:')?'':scelta;
 const k=[T.id,l.id,l.nome,l.xy,l.vago,l.q,l.file,l.dove,pulita,l.attivita?.[0]?.place,l.attivita?.[0]?.date].join('|');if(mpDomande.has(k))return mpDomande.get(k);
 const metti=d=>{mpDomande.set(k,d);return d},file=pulita||l.file,citta=l.tipo==='citta'?'':T.stops.find(s=>l.xy&&stopXY(s)&&distance(l.xy,stopXY(s))<40)?.city||'';
 const preciso=l.xy&&!(l.vago&&!l.capo),a=l.attivita?.[0],suo=a?.place?.split(',')[0].trim()||'';
 let nome=l.nome,dove=citta;
 if(!preciso&&l.tipo!=='citta'){
  if(l.tipo==='hotel'||l.libri?.length&&!l.capo&&!a)return metti(null);
  if(a){if(!suo||/\d/.test(suo)||T.stops.some(s=>clean(s.city)===clean(suo)))return metti(null);nome=suo}
  dove=a?.place?.split(',').slice(1).join(',').trim()||l.dove||cityAt(a?.date)?.city||'';
 }
 const cat=l.tipo==='trovato'?l.cat:l.tipo==='idea'?mpCatIdea(l.idee[0]):l.tipo==='ristorante'?'pasto':l.tipo;   // un pasto nel programma è spesso in una zona (Dōtonbori), non in un locale
 return metti({nome:nome.slice(0,120),...(preciso?{xy:l.xy.map(n=>+n.toFixed(4))}:{}),...(dove?{citta:dove.slice(0,80)}:{}),...(cat?{cat}:{}),...(l.q?{q:l.q}:{}),...(file?{file}:{})})
}
const mpChiave=d=>d.q&&!d.file?'q:'+d.q:[...(d.file?['f:'+d.file]:[]),clean(d.nome),d.xy?d.xy.map(n=>n.toFixed(3)):d.citta].join('|');
// undefined = non si sa ancora, null = non c'è
function mpSaputo(l){
 const d=l&&mpDomanda(l);if(!d)return null;const s=mpSchede?.get(mpChiave(d));
 return s&&Date.now()-s.q<(s.s?.foto?MP_FOTO_VALE:MP_FOTO_NIENTE)?s.s:s&&navigator.onLine===false?s.s:undefined
}
// La foto di un luogo: {url,w,h,autore,licenza,pagina} · {doc} una vostra · null nessuna · undefined non si sa ancora
function mpFotoDi(l){
 if(!l)return null;const v=mpScelta(l);
 if(v==='0')return null;
 if(v.startsWith('doc:')){const d=get('docs',v.slice(4));if(d)return {doc:d.id}}
 if(l.fotoLocale)return {url:l.fotoLocale,autore:'Hot Pepper',pagina:l.sito};   // la foto del locale, dalla guida dei ristoranti giapponese
 const s=mpSaputo(l);if(s?.foto)return s.foto;
 const nome=l.thumb?.match(/^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?\w\/\w\w\/([^/]+)/)?.[1];   // quella che ha già l'idea o la voce di Wikipedia; solo da Commons, dove sono tutte libere
 if(nome)return {url:l.thumb,pagina:'https://commons.wikimedia.org/wiki/File:'+nome};
 return s===undefined?undefined:null
}
const mpHaFoto=l=>mpRisparmio()!=='mai'&&!!mpFotoDi(l);

// ---- Le domande al server: a gruppi, due insieme, e solo per quello che si sta guardando
const mpCodaFoto=new Map();let mpFotoInCorso=0,mpFotoFermo=null,mpFotoAttesa=0,mpFotoPausa=0,mpFotoGuasto=0;   // pausa: solo per chi si richiede. guasto: il server non risponde, si fermano tutti
function mpChiediFoto(l,serve,parole=false){   // `parole`: la scheda è aperta, serve anche il testo
 if(!l||!mpSchede||!parole&&/^(0$|doc:)/.test(mpScelta(l))||mpRisparmio()==='mai'&&!parole||navigator.onLine===false||mpFotoDi(l)!==undefined&&mpSaputo(l)!==undefined)return;
 const d=mpDomanda(l),k=d&&mpChiave(d);if(!k||mpCodaFoto.get(k)?.via)return;
 mpCodaFoto.set(k,{d,serve,prove:mpCodaFoto.get(k)?.prove||0});
 mpFotoAttesa||=setTimeout(mpMandaFoto,90)
}
async function mpMandaFoto(){
 mpFotoAttesa=0;const ora=Date.now(),puo=x=>!x.via&&ora>=(x.prove?Math.max(mpFotoPausa,mpFotoGuasto):mpFotoGuasto);
 for(const [k,x] of mpCodaFoto)if(!x.via&&!x.serve())mpCodaFoto.delete(k);   // scorso via prima di partire: non serve più
 const l=[...mpCodaFoto].filter(([,x])=>puo(x)).slice(0,12);if(mpFotoInCorso>1)return;
 if(!l.length){if([...mpCodaFoto.values()].some(x=>!x.via)){clearTimeout(mpMandaFoto.t);mpMandaFoto.t=setTimeout(mpMandaFoto,Math.max(mpFotoPausa,mpFotoGuasto)-ora+50)}return}   // un orologio a parte: chi arriva intanto non aspetta questo
 for(const [,x] of l)x.via=true;mpFotoInCorso++;mpFotoFermo??=new AbortController();const fermo=mpFotoFermo;
 if(mpCodaFoto.size>l.length)setTimeout(mpMandaFoto,0);
 try{
  const r=await K.foto({luoghi:l.map(([,x])=>x.d)},fermo.signal);
  const ignoti=new Set(r.dopo||[]),avanti=ignoti.size<l.length;   // `dopo`: i posti di cui il server non sa ancora niente
  l.forEach(([k,x],i)=>{
   mpCodaFoto.delete(k);
   if(!ignoti.has(i))mpSchede.set(k,{s:r.luoghi[i]||null,q:Date.now()});
   else if(x.prove<8)mpCodaFoto.set(k,{...x,via:false,prove:x.prove+!avanti});
   else mpSchede.set(k,{s:null,q:Date.now()-MP_FOTO_NIENTE+6e5})   // per dieci minuti resta l'icona, poi si riprova
  });
  if(!avanti)mpFotoPausa=Date.now()+9000;   // Wikimedia ha chiesto di rallentare: il resto arriva tra poco
  mpScriviSchede();mpFotoVersione++;mpVesti();if(mpMappa&&nav==='map')mpDisegnaSegni();if(mp.vista==='esplora'&&mp.cerca?.segue&&!mp.scelto&&r.luoghi.some(x=>x?.foto)||mp.scelto&&l.some(([k])=>{const x=mpLuogo(mp.scelto),d=x&&mpDomanda(x);return d&&mpChiave(d)===k})||mp.vista==='adesso'&&!mp.scelto&&T.end<oggiLi()&&mpLargo())mpFraPoco()
 }catch{for(const [k] of l)mpCodaFoto.delete(k);if(!fermo.signal.aborted)mpFotoGuasto=Date.now()+20000}   // non risponde: restano le icone, si riprova tra poco
 finally{mpFotoInCorso--;if([...mpCodaFoto.values()].some(x=>!x.via))mpFotoAttesa||=setTimeout(mpMandaFoto,60)}
}

// ---- Le immagini. Wikimedia ha misure fisse: si chiede la prima che basta
const MP_LATI=[120,250,330,500,960,1280,1920];
function mpTaglia(f,lato){
 const base=f.url.split('?')[0],m=base.match(/^(https:\/\/\w+\.wikimedia\.org\/wikipedia\/\w+)\/thumb\/(\w\/\w\w\/[^/]+)\/(?:[^/]*-)?\d+px-/);if(!m)return f.url;
 let n=MP_LATI.find(x=>x>=lato)||1920;if(!f.w)n=Math.min(n,500);
 while(f.w&&n>=f.w&&n>120)n=MP_LATI[MP_LATI.indexOf(n)-1];   // più grande dell'originale non esiste
 return base.replace(/\/((?:[^/]*-)?)\d+(px-[^/]+)$/,(_,a,b)=>'/'+a+n+b)
}
const mpDpr=()=>Math.min(mpRisparmio()==='risparmio'?1:devicePixelRatio||1,2.5);
// Le immagini già scaricate si riusano: riscrivendo un elenco non si ricaricano e non lampeggiano
const mpPiscina=new Map(),MP_PISCINA=90;
function mpImmagine(url,alt=''){
 const gia=mpPiscina.get(url)?.find(i=>!i.isConnected);
 if(gia){gia.alt=alt;return gia}
 const i=new Image();i.decoding='async';i.referrerPolicy='no-referrer';i.alt=alt;i.draggable=false;
 i.onload=()=>{if(!reduced()&&i.isConnected)i.animate([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});i.dataset.ok=1};
 i.onerror=()=>{mpPiscina.delete(url);mpGuaste.set(url,Date.now());mpMancata(i);i.closest('.mp-f')?.classList.remove('ha');i.remove()};
 i.src=url;mpPiscina.set(url,[...(mpPiscina.get(url)||[]),i]);
 if(mpPiscina.size>MP_PISCINA)for(const [u,l] of mpPiscina){if(!l.some(x=>x.isConnected))mpPiscina.delete(u);if(mpPiscina.size<=MP_PISCINA)break}
 return i
}
const mpMancata=e=>{const c=e.closest('.mp-cima')?.nextElementSibling;if(c?.matches('.mp-credito'))c.textContent='La foto non è arrivata: riprovo tra poco.'};   // non si dice di chi è una foto che non si vede
const mpGuaste=new Map(),mpGuasta=url=>Date.now()-mpGuaste.get(url)<60e3;   // non arrivata: si riprova dopo un minuto, o appena torna la rete
window.addEventListener('online',()=>{mpGuaste.clear();mpVesti();if(typeof mpFai!=='undefined'&&nav==='map'&&mp.vista==='esplora'){if(mp.cerca?.errore)void mpFai('mpricerca');else if(mp.sugg?.errore){mp.sugg=null;mpAggiorna()}}});
// Il posto della foto: la misura c'è già da prima, e sotto c'è sempre l'icona
const mpPosto=(l,forma='',ic='')=>`<span class="mp-f ${forma}" data-f="${esc(l.id)}">${mpCittaPronta(l)||ico(ic||mpIconaDi(l),forma==='copertina'?30:20)}</span>`;
// Delle città più note la foto è già nell'app: si vede subito, e quella di Wikipedia la copre quando arriva
const mpCittaPronta=l=>{const i=l.tipo==='citta'&&mpRisparmio()!=='mai'?cities.indexOf(l.nome):-1;return i<0?'':photo(i)};
const mpIconaDi=l=>l.tipo==='citta'?'Building2':l.icona||(l.tipo==='idea'?MP_CATEGORIE[mpCatIdea(l.idee[0])][1]:l.attivita?.length&&l.tipo==='attivita'?acts[l.attivita[0].kind]?.[0]:'')||MP_ICONE[l.tipo]||'MapPin';
let mpOcchio=null;
function mpVesti(dove=mpPagina){
 if(!dove||!mpSchede)return;
 if(!mpOcchio||mpOcchio.root!==$('.mp-corpo')){mpOcchio?.disconnect();mpOcchio=new IntersectionObserver(l=>{for(const e of l)if(e.isIntersecting)mpRiempi(e.target)},{root:$('.mp-corpo'),rootMargin:'240px 160px'})}
 for(const el of dove.querySelectorAll('.mp-f[data-f]:not(.ha)')){
  // Quelle già pronte subito, senza aspettare un giro: così riscrivendo l'elenco non si vede l'icona per un attimo
  if(el.closest('.mp-corpo')){if(!mpRiempi(el,true)){mpOcchio.unobserve(el);mpOcchio.observe(el)}}   // ricominciare a guardare fa rispondere anche per una riga che era già sullo schermo
  else mpRiempi(el)
 }
}
function mpRiempi(el,soloPronte=false){
 if(!el.isConnected||el.classList.contains('ha')){mpOcchio?.unobserve(el);return true}
 const l=mpLuogo(el.dataset.f),f=l&&mpFotoDi(l),grande=el.classList.contains('copertina');
 if(mpRisparmio()==='mai'&&!f?.doc||f===null){mpOcchio?.unobserve(el);return true}
 if(!soloPronte&&(f===undefined||grande&&!f.doc&&mpSaputo(l)===undefined))mpChiediFoto(l,()=>el.isConnected);
 if(!f)return false;
 if(f.doc){el.classList.add('ha');const i=new Image();i.dataset.foto=f.doc;i.alt='';el.append(i);void mpCaricaFoto();return true}
 const url=mpTaglia(f,(el.clientWidth||48)*mpDpr());
 if(mpGuasta(url)){mpMancata(el);return false}
 if(soloPronte&&!mpPiscina.has(url))return false;
 el.classList.add('ha');el.append(mpImmagine(url,grande?l.nome:''));mpOcchio?.unobserve(el);return true
}
// «Foto: mai» le toglie subito, «sempre» le rimette
function mpVersioneFoto(){if(mpPagina)for(const e of mpPagina.querySelectorAll('.mp-f.ha')){e.classList.remove('ha');e.querySelector('img')?.remove()}mpFotoVersione++}
// Uscendo dalla mappa si lasciano le immagini e le domande in viaggio
function mpLasciaImmagini(){mpFotoFermo?.abort();mpFotoFermo=null;mpCodaFoto.clear();mpOcchio?.disconnect();mpOcchio=null;for(const [u,l] of mpPiscina)if(!l.some(i=>i.isConnected))mpPiscina.delete(u)}

// ---- Di chi è la foto: si dice sempre dove si vede grande
const mpCredito=f=>!f||f.doc?'':f.autore==='Hot Pepper'?`Foto: ${safeLink(f.pagina)?`<a href="${esc(f.pagina)}" target="_blank" rel="noopener noreferrer">Hot Pepper</a>`:'Hot Pepper'}`:f.autore||f.licenza?`Foto: ${esc(f.autore||'Wikimedia Commons')}${f.licenza?' · '+(safeLink(f.licenzaUrl)?`<a href="${esc(f.licenzaUrl)}" target="_blank" rel="noopener noreferrer">${esc(f.licenza)}</a>`:esc(f.licenza)):''}${safeLink(f.pagina)?` · <a href="${esc(f.pagina)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>`:''}`:`Foto: ${safeLink(f.pagina)?`<a href="${esc(f.pagina)}" target="_blank" rel="noopener noreferrer">autore e licenza su Wikimedia Commons</a>`:'Wikimedia Commons'}`;

// ---- La galleria a tutto schermo: si scorre col dito o con le frecce, si chiude con la X, Esc o tirando giù
let mpGal=null;
async function mpGalleria(l){
 const prima=mpFotoDi(l),mie=(l.tipo==='citta'?[]:mpFotoMie(l)).map(d=>({doc:d.id,nome:d.name})),d=document.createElement('dialog');
 d.className='mp-galleria';d.setAttribute('aria-label','Foto di '+l.nome);const torna=document.activeElement;
 const g=mpGal={d,l,foto:[...(prima?[prima]:[]),...mie.filter(m=>m.doc!==prima?.doc)],n:0};
 const disegna=()=>{
  const fuoco=d.contains(document.activeElement)&&document.activeElement.closest('[data-do],.mp-gal-fila');   // arrivano le altre foto: chi usa la tastiera resta dov'era
  d.innerHTML=`<div class="mp-gal-alto"><b>${esc(l.nome)}</b>${ib('mpgalchiudi','X','Chiudi le foto','icon')}</div><div class="mp-gal-fila" tabindex="0" role="group" aria-label="Foto, si scorre con le frecce">${g.foto.map((f,i)=>`<figure data-n="${i}"></figure>`).join('')||`<p>${mpRisparmio()==='mai'?'Le foto sono spente in «La mia mappa».':'Non c’è una foto sicura di questo posto.'}</p>`}</div><div class="mp-gal-sotto"><p aria-live="polite"></p><div>${click('mpgalusa','Usa questa','btn')}${click('mpfotocambia:'+l.id,'Cambia foto','btn')}</div></div>`;
  const fila=d.querySelector('.mp-gal-fila');fila.onscroll=()=>{const n=Math.round(fila.scrollLeft/(fila.clientWidth||1));if(n!==g.n){g.n=n;segna()}};segna();fila.scrollLeft=g.n*fila.clientWidth;
  if(fuoco)(fuoco===fila||!fuoco.dataset.do?fila:d.querySelector(`[data-do="${CSS.escape(fuoco.dataset.do)}"]`))?.focus()
 };
 const segna=()=>{
  for(const e of d.querySelectorAll('figure')){const i=+e.dataset.n,vicina=Math.abs(i-g.n)<2,f=g.foto[i];if(vicina&&!e.firstChild){const im=new Image();im.alt=f.nome||l.nome+', foto '+(i+1);im.referrerPolicy='no-referrer';im.onerror=()=>im.replaceWith(Object.assign(document.createElement('p'),{textContent:'Questa foto non è arrivata.'}));if(f.doc){im.dataset.intera=f.doc;leggiFile(get('docs',f.doc)).then(b=>{if(im.isConnected){im.src=URL.createObjectURL(b);im.onload=()=>URL.revokeObjectURL(im.src)}}).catch(()=>{})}else im.src=mpTaglia(f,Math.max(innerWidth,innerHeight*.8)*Math.min(mpDpr(),1.6));e.append(im)}else if(!vicina)e.replaceChildren()}   // in memoria solo quella che guardi e le due accanto
  const f=g.foto[g.n];d.querySelector('.mp-gal-sotto p').innerHTML=(g.foto.length>1?`<b>${g.n+1} di ${g.foto.length}</b> `:'')+mpCredito(f);
  d.querySelector('[data-do=mpgalusa]').hidden=!g.n||!f
 };
 let y0=null;d.addEventListener('touchstart',e=>{y0=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null},{passive:true});
 d.addEventListener('touchend',e=>{if(!y0)return;const t=e.changedTouches[0],dy=t.clientY-y0[1];if(dy>90&&dy>Math.abs(t.clientX-y0[0])*1.6)d.close()},{passive:true});
 d.addEventListener('keydown',e=>{const f=d.querySelector('.mp-gal-fila');const n={ArrowRight:g.n+1,ArrowLeft:g.n-1,Home:0,End:g.foto.length-1}[e.key];if(n!==undefined){e.preventDefault();f.scrollTo({left:n*f.clientWidth,behavior:reduced()||e.key.length<5?'auto':'smooth'})}});
 d.addEventListener('close',()=>{d.remove();if(mpGal===g)mpGal=null;torna?.isConnected&&torna.focus({preventScroll:true})});
 (mpPagina||document.body).append(d);disegna();d.showModal();d.querySelector('[data-do=mpgalchiudi]').focus();
 const s=mpSaputo(l);if(!s||navigator.onLine===false||mpRisparmio()==='mai'||!(s.q||s.commons||s.wiki||s.foto))return;
 const r=await K.foto({q:s.q,commons:s.commons,wiki:s.wiki,file:s.foto?.file},undefined,'galleria').catch(()=>null);
 if(mpGal!==g||!r?.foto?.length)return;const gia=new Set(g.foto.map(f=>f.file));g.foto.push(...r.foto.filter(f=>!gia.has(f.file)));disegna()
}
// ---- Cambiare una foto sbagliata: un'altra trovata, una vostra, o nessuna
const mpFotoMetti=(l,v,detto)=>{
 const chiavi=l.tipo==='citta'?[l.id]:mpSigle(l),prima=chiavi.map(k=>[k,mpChiaveFoto(k)]);
 for(const k of chiavi)delete T.resolved['val-mp-p-'+k];
 if(v)T.resolved['val-mp-p-'+chiavi[0]]=v;mpVersioneFoto();save('',true);mpVesti();
 conAnnulla('foto:'+l.id,detto,()=>{for(const [k,x] of prima)if(x)T.resolved['val-mp-p-'+k]=x;else delete T.resolved['val-mp-p-'+k];mpVersioneFoto();save('',true);mpVesti()})
};
let mpScelte=[];
function mpFotoCambia(l){
 const d=mpDomanda(l),mie=l.tipo==='citta'?T.docs.filter(x=>/^image\//.test(x.mime||x.type||'')):mpFotoMie(l),ora=mpScelta(l);
 mpGal?.d.close();mpScelte=[];
 show('La foto di «'+l.nome+'»',`<form class="mp-cercafoto" id="mp-cercafoto"><label>Cerca su Wikimedia Commons<input name="t" value="${esc(d?.nome||l.nome)}" maxlength="100" autocomplete="off" enterkeyhint="search"></label>${click('mpfotocerca:'+l.id,'Cerca','btn ink')}</form><div class="mp-provini" aria-live="polite"></div>
  ${mie.length?`<h3>Le vostre</h3><div class="mp-provini">${mie.map(x=>click('mpfotousa:'+l.id+':doc:'+x.id,`<img data-foto="${esc(x.id)}" alt="${esc(x.name)}">`,ora==='doc:'+x.id?'on':'')).join('')}</div>`:''}
  <div class="card">${row('mpfotousa:'+l.id+':0',dot('X','sand'),'Nessuna foto','Resta l’icona')}${ora?row('mpfotousa:'+l.id+':',dot('RotateCcw','sand'),'Scelta di Kippu','Torna alla foto trovata da sola'):''}</div>
  ${info('Vale per tutto il gruppo. Cercando parte solo quello che scrivi qui.')}`);
 $('#mp-cercafoto').onsubmit=e=>{e.preventDefault();void mpFotoCerca(l)};void mpCaricaFoto();void mpFotoCerca(l)
}
async function mpFotoCerca(l){
 const f=$('#mp-cercafoto'),p=f?.nextElementSibling;if(!p)return;const testo=f.t.value.trim();if(testo.length<2)return;
 p.innerHTML='<p>Cerco…</p>';const io=mpFotoCerca.n=(mpFotoCerca.n||0)+1;
 const r=await K.foto({testo,...(l.xy?{xy:l.xy.map(n=>+n.toFixed(3))}:{})},undefined,'cerca').catch(()=>null);if(!p.isConnected||io!==mpFotoCerca.n)return;   // intanto si è cercato altro
 mpScelte=r?.foto||[];
 p.innerHTML=mpScelte.length?mpScelte.map((x,i)=>click('mpfotousa:'+l.id+':n:'+i,`<img src="${esc(mpTaglia(x,250))}" alt="${esc(x.file.replace(/\.\w+$/,'').replaceAll('_',' '))}" loading="lazy" referrerpolicy="no-referrer">`)).join(''):`<p>${r?'Nessuna foto con questo nome.':'Adesso non si può cercare. Riprova con la rete.'}</p>`
}
