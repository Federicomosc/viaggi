'use strict';
// Le spese e i documenti
const guide=s=>cities.includes(s.city)?notes[cities.indexOf(s.city)]:nights(s)+' · '+range(s.start,s.end);
const euro=x=>x.rate?Math.round(x.value/x.rate*100)/100:0,totalPaid=()=>T.money.filter(x=>x.paid).reduce((a,x)=>a+euro(x),0);
// Divide v centesimi secondo i pesi; i centesimi che avanzano vanno ai primi
function spartisci(v,pesi){
 const tot=pesi.reduce((a,p)=>a+p,0),parti=pesi.map(p=>Math.floor(v*p/tot));
 for(let i=0,resto=v-parti.reduce((a,p)=>a+p,0);resto>0;i++,resto--)parti[i%parti.length]++;
 return parti
}
// Chi ha pagato e a chi spetta, in centesimi di euro: [[persona, centesimi]].
// x.paga e x.quote ci sono solo nelle spese con più pagatori o divise in parti diverse
const inCentesimi=(x,chi)=>{const parti=spartisci(Math.round(euro(x)*100),chi.map(c=>c[1]));return chi.map((c,i)=>[c[0],parti[i]])};
const pagato=x=>inCentesimi(x,x.paga||[[x.who,1]]),spetta=x=>inCentesimi(x,x.quote||x.parts.map(i=>[i,1]));
function balance(){
 const saldi=T.members.map(()=>0);
 for(const x of T.money.filter(x=>x.paid)){for(const [i,c] of pagato(x))saldi[i]+=c;for(const [i,c] of spetta(x))saldi[i]-=c}
 for(const s of T.saldi){const c=Math.round(euro(s)*100);saldi[s.da]+=c;saldi[s.a]-=c}
 return saldi.map(c=>c/100)
}
const CATSPESE={Cibo:'Utensils',Alloggi:'BedDouble',Trasporti:'TrainFront','Attività':'Camera',Acquisti:'ShoppingBag',Altro:'Ellipsis'};
const segnoSpesa=c=>`<span class="sp-segno">${ico(CATSPESE[c]||CATSPESE.Altro,19)}</span>`;
let costMember='all',spVal='EUR',spCat='',spDay='';
const spReset=()=>{costMember='all';spVal='EUR';spCat='';spDay=''};
// La valuta del posto si capisce dai fusi dei biglietti; quelli vecchi non li hanno, ma il Giappone lo riconosciamo dalle città
const VALUTAFUSO={'Asia/Tokyo':'JPY','Asia/Taipei':'TWD','Europe/London':'GBP','Europe/Zurich':'CHF','America/Los_Angeles':'USD','America/New_York':'USD','Asia/Shanghai':'CNY','Asia/Dubai':'AED','Asia/Bangkok':'THB','Australia/Sydney':'AUD'};
const valutaPosto=()=>T.books.map(b=>VALUTAFUSO[b.toZone]).find(Boolean)||([T.name,...T.stops.map(s=>s.city)].some(n=>themeFor(n)==='fuji')?'JPY':undefined);
const valuteViste=()=>['EUR',...new Set([valutaPosto(),...T.money.map(x=>x.cur)].filter(c=>c&&c!=='EUR'&&T.cambi.oggi?.[c]))];
const cifre={},decimali=c=>cifre[c]??=new Intl.NumberFormat('it',{style:'currency',currency:c}).resolvedOptions().maximumFractionDigits;
const arrotonda=(n,c)=>{const u=10**decimali(c);return Math.round(n*u)/u};
// Un importo in euro, scritto nella valuta scelta in cima alla pagina; i totali grandi senza centesimi
const inVista=e=>spVal==='EUR'?e:e*T.cambi.oggi[spVal];
const scrivi=(n,tondo)=>money(tondo&&Math.abs(n)>=1000?Math.round(n):arrotonda(n,spVal),spVal);
// Chi deve a chi, col minor giro di soldi: chi deve di più paga chi deve ricevere di più. [[da, a, centesimi]]
function pagamenti(saldi=balance()){
 const c=saldi.map(v=>Math.round(v*100)),giri=[];
 for(;;){
 const da=c.indexOf(Math.min(...c)),a=c.indexOf(Math.max(...c)),v=Math.min(-c[da],c[a]);
 if(!(v>0))return giri.sort((x,y)=>(y[0]===0||y[1]===0)-(x[0]===0||x[1]===0));
 giri.push([da,a,v]);c[da]+=v;c[a]-=v
 }
}
const quando=x=>!x.data||x.data<T.start?'prima':x.data>T.end?'dopo':x.data;
const nomeQuando=k=>k==='prima'?'Prima di partire':k==='dopo'?'Dopo il viaggio':short(k);
function aggiornaSpese(){
 const x=$('.sp-colonne')?.scrollLeft;
 render();
 const barra=$('.sp-colonne');
 if(barra&&x)barra.scrollLeft=x
}
function vistaSpese(){
 const io=costMember!=='all',soli=presenti().length<2&&T.members.length<2;
 // Quanto pesa una spesa: tutta, o solo la mia parte. Se è già nella valuta scelta non passa dal cambio
 const mia=x=>{const e=Math.round(euro(x)*100),p=io?(spetta(x).find(q=>q[0]===0)?.[1]||0):e;return x.cur===spVal&&e?x.value*p/e:inVista(p/100)};
 const somma=l=>l.reduce((t,x)=>t+mia(x),0);
 const items=T.money.filter(x=>!io||mia(x)>0);
 return {io,soli,mia,items,somma}
}
function righeMovimenti({io,soli,mia,items}){
 const chi=x=>{const p=pagato(x);return p.length>1?'Hanno pagato in '+p.length:p[0][0]===0?'Hai pagato tu':'Ha pagato '+who(p[0][0])};
 const come=x=>{const s=spetta(x).filter(q=>q[1]);return s.length===1?s[0][0]===0?'solo tu':'solo '+who(s[0][0]):'in '+s.length+(x.originale&&x.originale.divisione!=='uguale'?', parti diverse':'')};
 const lista=items.filter(x=>(expenseFilter==='all'||x.paid===(expenseFilter==='paid'))&&(!spCat||x.cat===spCat)&&(!spDay||quando(x)===spDay)).sort((a,b)=>b.paid-a.paid||(a.paid?-1:1)*(a.data||'').localeCompare(b.data||''));
 const riga=x=>{const d=x.data?short(x.data).split(' '):['–',''];return click('expense:'+x.id,`<span class="stampDate"><b>${d[0]}</b>${d[1]}</span>${segnoSpesa(x.cat)}<span class="sp-testo"><b>${esc(x.name)}</b><small>${x.paid?chi(x):'<em>Da pagare</em>'}${soli?'':' · '+come(x)}</small></span><span class="sp-soldi"><b>${scrivi(mia(x))}</b>${x.cur!==spVal||io&&!soli?`<small>${io&&!soli?'su ':''}${money(x.value,x.cur)}</small>`:''}</span>`,'sp-mov')};
 return lista.map(riga).join('')||(T.money.length?empty('Wallet','Nessun movimento','Prova a cambiare i filtri.'):empty('Wallet','Nessuna spesa','Aggiungi un importo e indica chi ha pagato.',btn('newmoney','Aggiungi una spesa','Plus','btn ink')))
}
// «Pagate» e «Da pagare» filtrano solo i movimenti. Il conto e il grafico restano al loro posto.
function filtraMovimenti(id){
 if(expenseFilter===id)return;
 expenseFilter=id;
 const box=$('#movimenti');
 if(!box)return;
 for(const t of app.querySelectorAll('[data-do^="expfilter:"]')){
  const scelta=t.dataset.do==='expfilter:'+id;
  t.classList.toggle('on',scelta);t.setAttribute('aria-pressed',String(scelta))
 }
 box.innerHTML=righeMovimenti(vistaSpese())
}
function moneyPage(){
 const valute=valuteViste();if(!valute.includes(spVal))spVal='EUR';
 const vista=vistaSpese(),{io,soli,mia,items,somma}=vista;
 const pagate=items.filter(x=>x.paid),fatto=somma(pagate),resta=somma(items)-fatto,limite=inVista(T.target*(io?1:presenti().length)),giri=pagamenti();
 const giorni=[],senzaCambio=[...T.money,...T.saldi].filter(x=>!x.rate);for(let d=T.start;d<=T.end;d=plus(d,1))giorni.push(d);
 // Indicizza una volta, anche per un anno di viaggio con centinaia di movimenti.
 const perGiorno=new Map(),inViaggio=[];
 for(const x of pagate){
  const k=quando(x);
  if(k!=='prima'&&k!=='dopo')inViaggio.push(x);
  if(spCat&&x.cat!==spCat)continue;
  if(!perGiorno.has(k))perGiorno.set(k,[]);
  perGiorno.get(k).push(x)
 }
 // La media conta i giorni già passati, non quelli che devono ancora venire
 const ultimo=[inViaggio.map(x=>x.data).sort().at(-1)||'',during(),oggiLi()>T.end?T.end:''].sort().at(-1),passati=ultimo?diff(T.start,ultimo)+1:0;
 const fatti=[inViaggio.length?['Al giorno',somma(inViaggio)/passati]:null,['Da pagare',resta],soli?null:io?['Hai anticipato',inVista(pagate.reduce((t,x)=>t+(pagato(x).find(p=>p[0]===0)?.[1]||0),0)/100)]:['A testa',fatto/presenti().length]].filter(Boolean);
 const pc=n=>limite?Math.max(0,Math.min(100,n/limite*100)):0;
 // In tanti, prima i conti che ti riguardano; quelli fra gli altri si aprono se servono
 const miei=giri.filter(g=>g[0]===0||g[1]===0),altrui=giri.filter(g=>!miei.includes(g)),giriHTML=f=>altrui.length<3?giri.map(f).join(''):miei.map(f).join('')+`<details class="sp-altrui"><summary>Gli altri conti (${altrui.length})${ico('ChevronDown',18)}</summary>${altrui.map(f).join('')}</details>`;
 const conto=`<article class="coupon sp-conto"><div class="flytop"><span>${ico('Wallet',18)} ${io?'I tuoi conti':'I conti del viaggio'}</span><i>${range(T.start,T.end)}</i></div>
 <div class="sp-body"><div class="sp-speso"><small>Speso finora</small><strong>${scrivi(fatto,true)}</strong>${limite?`<div class="sp-budget" role="img" aria-label="Pagato ${Math.round(fatto/limite*100)}% del budget, da pagare ${Math.round(resta/limite*100)}%"><i style="width:${pc(fatto)}%"></i><i class="sp-impegno" style="width:${Math.min(pc(resta),100-pc(fatto))}%"></i></div>`:''}
 <div class="sp-riga"><span>${!limite?'Budget non impostato':fatto+resta>limite?'Oltre il budget di <b>'+scrivi(fatto+resta-limite,true)+'</b>':'Restano <b>'+scrivi(limite-fatto-resta,true)+'</b> su '+scrivi(limite,true)}</span>${btn('budget',limite?'Budget':'Imposta budget','Pencil','textbtn')}</div></div>
 <div class="sp-fatti">${fatti.map(([n,v])=>`<span>${n} <b>${scrivi(v,true)}</b></span>`).join('')}</div></div>
 ${soli?'':giriHTML(([da,a,c])=>`<div class="tearstrip"><span class="sp-debito">${avatar(da||a,34)}<span>${a===0?who(da)+' ti deve':da===0?'Devi a '+who(a):who(da)+' deve a '+who(a)} <b>${scrivi(inVista(c/100))}</b></span></span>${btn('salda:'+da+':'+a,'Salda','HandCoins',a===0||da===0?'btn ink':'btn subtle')}</div>`)||(pagate.length?`<div class="tearstrip"><span class="sp-debito">${dot('Check','green',18)}<span>Siete in pari</span></span></div>`:'')}</article>${senzaCambio.length?info('Non conosco il cambio di '+[...new Set(senzaCambio.map(x=>x.cur))].join(' e ')+': '+senzaCambio.map(x=>(x.name||'Rimborso')+' ('+x.value.toLocaleString('it-IT')+' '+x.cur+')').join(', ')+' non '+(senzaCambio.length===1?'entra':'entrano')+' nei totali finché non torna.','CircleAlert'):''}`;
 // Grafico dei giorni: quello che è fuori dal viaggio sta in una colonna sola, all'inizio o alla fine
 const colonne=[...(perGiorno.has('prima')?['prima']:[]),...giorni,...(perGiorno.has('dopo')?['dopo']:[])].map(k=>{const l=perGiorno.get(k)||[];return {k,l,v:somma(l)}});
 const alte=colonne.map(c=>c.v).sort((a,b)=>b-a),max=alte[1]&&alte[0]>alte[1]*2?alte[1]*1.25:alte[0]||1,passo=Math.ceil(colonne.length/9);
 const grafico=!inViaggio.length?'':`<section>${sectionHead('Giorno per giorno')}<div class="card sp-grafico"><div class="sp-colonne ${spDay?'scelto ':''}${colonne.length>26?'tante':''}">${colonne.map(({k,l,v},i)=>click('spday:'+k,`${v>max?`<em>${scrivi(v,true)}</em>`:''}<i style="height:${Math.min(100,v/max*100)}%"></i><span>${i%passo?'':k==='prima'?'prima':k==='dopo'?'dopo':+k.slice(8)}</span>`,(spDay===k?'on ':'')+(v>max?'alta ':'')+(i<colonne.length/4?'inizio':i>colonne.length*.75?'fine':''),`aria-pressed="${spDay===k}" aria-label="${nomeQuando(k)}: ${scrivi(v)}" data-fumetto="${esc(l.length?nomeQuando(k)+' · '+l.slice(0,2).map(x=>x.name).join(', ')+(l.length>2?' +'+(l.length-2):''):'')}" data-quanto="${scrivi(v)}"`)).join('')}</div></div></section>`;
 const perCat=Object.keys(CATSPESE).map(c=>[c,somma(pagate.filter(x=>x.cat===c&&(!spDay||quando(x)===spDay)))]).filter(c=>c[1]>0).sort((a,b)=>b[1]-a[1]);
 const categorie=!perCat.length?'':`<section>${sectionHead('Dove vanno i soldi')}<div class="card">${perCat.map(([c,v])=>click('spcat:'+c,segnoSpesa(c)+`<b>${c}</b><strong>${scrivi(v,true)}</strong><i style="width:${v/perCat[0][1]*100}%"></i>`,'sp-cat '+(spCat===c?'on':''),`aria-pressed="${spCat===c}"`)).join('')}</div></section>`;
 return `<header class="pagehead"><div><h1>Spese</h1></div>${btn('newmoney','Spesa','Plus','btn redbtn nellaBarra')}</header>
 ${soli&&valute.length<2?'':`<div class="sp-comandi">${soli?'':`<div class="modebar" role="group" aria-label="Quali spese">${[['all','Gruppo'],['p0','La mia parte']].map(([k,n])=>click('person:'+k,n,(io?'p0':'all')===k?'current':'',`aria-pressed="${(io?'p0':'all')===k}"`)).join('')}</div>`}${valute.length<2?'':`<div class="modebar" role="group" aria-label="Valuta">${valute.map(c=>click('spval:'+c,{EUR:'€',JPY:'¥',USD:'$',GBP:'£'}[c]||c,spVal===c?'current':'',`aria-pressed="${spVal===c}" aria-label="${c}"`)).join('')}</div>`}</div>`}
 ${conto}<div class="sp-conti ${grafico||categorie?'':'sp-sola'}"><section>${sectionHead('Movimenti',spCat||spDay?btn('spazzera',[spCat,spDay&&nomeQuando(spDay)].filter(Boolean).join(' · '),'X','textbtn'):'')}${T.money.length?filters('expfilter',{all:'Tutte',paid:'Pagate',planned:'Da pagare'},expenseFilter):''}
 <div class="card" id="movimenti">${righeMovimenti(vista)}</div>
 ${T.saldi.length?sectionHead('Rimborsi')+'<div class="card">'+T.saldi.map(s=>`<div class="row">${avatar(s.da)}<div class="rowtext"><b>${who(s.da)} → ${who(s.a)}</b><small>${short(s.data)}</small></div><b>${money(s.value,s.cur)}</b>${del('saldi',s.id)}</div>`).join('')+'</div>':''}</section>
 ${grafico||categorie?`<div class="sp-lato">${grafico}${categorie}</div>`:''}</div>`
}
// Passando col mouse su un giorno: quanto e per cosa
document.addEventListener('pointerout',e=>{
 const colonna=e.target.closest?.('[data-fumetto]');
 if(colonna&&!colonna.contains(e.relatedTarget))colonna.closest('.sp-grafico')?.querySelector('.sp-fumetto')?.remove()
});
document.addEventListener('pointerover',e=>{
 const c=e.target.closest?.('[data-fumetto]');if(!c?.dataset.fumetto||e.pointerType==='touch'||c.contains(e.relatedTarget))return;
 const box=c.closest('.sp-grafico'),r=c.getBoundingClientRect(),q=box.getBoundingClientRect(),f=document.createElement('div');
 f.className='sp-fumetto';f.innerHTML='<b>'+esc(c.dataset.quanto)+'</b>'+esc(c.dataset.fumetto);box.append(f);
 const m=f.offsetWidth/2;f.style.left=Math.max(m+4,Math.min(q.width-m-4,r.x-q.x+r.width/2))+'px';f.style.top=Math.max(8,c.querySelector('i').getBoundingClientRect().y-q.y-f.offsetHeight-6)+'px'
});
const progress=(n,max)=>`<div class="progress"><div style="width:${Math.max(0,Math.min(100,n*100/(max||1)))}%"></div></div>`;
const families={
 id:['Identità','UserRound','#202321','#f2f1ec','Passaporto, carta d’identità o patente'],
 visa:['Visti e permessi','Stamp','#97411d','#ffe5d4','Visto, autorizzazione o permesso'],
 medical:['Salute e assicurazioni','ShieldCheck','#186054','#d5ede4','Polizza, tessera o certificato'],
 stay:['Alloggi','BedDouble','#2f524c','#eef3ef','Conferma di una struttura'],
 ride:['Trasporti','Plane','#c24410','#ffe9db','Biglietto o abbonamento'],
 guide:['Guide e mappe','Map','#92601d','#faebbd','Guida o itinerario'],
 misc:['Altri file','Files','#514b55','#e9e7ea','Altro documento']
};
function guessDoc(name){
 const n=clean(name);
 for(const [k,re] of [['id',/passapor|passport|identit|patente|driving licen|id card/],['visa',/visto|permesso|visa|\besta\b|\beta\b|immigraz/],['medical',/salute|assicur|polizz|medic|tessera sanit|vaccin|insuran|sanitar/],['stay',/hotel|allogg|ostello|ryokan|hostel|airbnb|soggiorn/],['ride',/aere|volo|train|treno|bigliett|boarding|imbarco|bus|auto|ferr[oy]|trasport/],['guide',/guid|itinerar|mapp|cartina|percors/]])if(re.test(n))return k;
 return 'misc'
}
function records(){
 const own=T.docs.map(d=>({...d,cat:families[d.cat]?d.cat:guessDoc(d.name+' '+(d.filename||'')),holder:d.holder??'group',action:'doc:'+d.id}));
 const files=T.books.flatMap(b=>(b.files||[]).map(f=>({...f,filename:f.name,cat:families[f.cat]?f.cat:b.type==='hotel'?'stay':isTransport(b)?'ride':'misc',action:'ticket:'+b.id,ref:bookLabel(b)+' · '+short(b.date),priv:false,holder:'ticket'})));
 return own.concat(files)
}
function docMark(k){
 const [,icon,ink,tint]=families[k];
 return `<span class="docMark dm-${k}" style="--dink:${ink};--dtint:${tint}" aria-hidden="true"><i>${ico(icon,22)}</i><em></em><em></em></span>`
}
const ownerName=d=>d.holder==='group'?d.priv?'Per il gruppo':'Gruppo':d.holder==='ticket'?'Biglietto':T.members[+d.holder]||T.members[0];
function docExt(d){
 const kb=Math.max(1,Math.round((d.dimensione||0)/1024));
 return (d.tipo||'file').split('/').pop().toUpperCase().replace('JPEG','JPG')+' · '+(kb<1024?kb+' KB':(kb/1024).toLocaleString('it-IT',{maximumFractionDigits:1})+' MB')
}
function docItem(d){
 const owner=ownerName(d),priv=d.ref?'Biglietto · Gruppo':d.priv?'Solo io':'Gruppo';
 const meta=[d.ref||(d.holder!=='group'&&owner),docExt(d)].filter(Boolean).join(' · ');
 const title=d.name.replace(/\.(pdf|jpg|jpeg|png)$/i,'').replace(' · '+owner,'');
 return click(d.action,`<span class="docfoto" data-doc="${esc(d.id)}">${docMark(d.cat)}</span>`+`<span class="doccopy"><b>${esc(title||d.name)}</b><span>${esc(meta)}</span><small>${ico(d.ref?'Ticket':d.priv?'LockKeyhole':'Users',16)}${priv}<em class="docrete" hidden>${ico('CloudCheck',16)}Senza rete</em></small></span>${ico('ChevronRight',18)}`,'docitem','aria-label="'+esc([d.name,families[d.cat][0],meta,priv].join(' · '))+'"')
}
let docKind='all',docFind='',docScope='all';
const textMatch=(text,term)=>{const src=clean(text);return clean(term).split(/\s+/).every(word=>src.includes(word))};
function docList(soloRisultati=false,all=records()){
 let list=all.filter(d=>(docScope==='all'||(docScope==='ticket'?!!d.ref:docScope==='private'?d.priv&&!d.ref:!d.priv))&&textMatch([d.name,d.filename,d.ref,ownerName(d),families[d.cat][0],docExt(d),d.priv?'privato solo io':d.ref?'biglietto allegato gruppo':'gruppo'].join(' '),docFind));
 if(!all.length)return empty('Files','Nessun documento','Aggiungi il primo PDF o una foto.',btn('newdoc','Aggiungi documento','Plus','btn ink'));
 const cats=Object.keys(families).filter(k=>all.some(d=>d.cat===k));
 const rows=cats.filter(k=>docKind==='all'||k===docKind).map(k=>{
 const match=list.filter(d=>d.cat===k);if(!match.length)return '';
 return `<section class="docshelf"><h2>${esc(families[k][0])} <small>${match.length}</small></h2><div class="card">${match.map(docItem).join('')}</div></section>`
 }).join('');
 const risultati=rows||empty('Search','Nessun documento trovato','Prova un’altra ricerca o modifica i filtri.',btn('docreset','Azzera filtri','RotateCcw','btn subtle'));
 if(soloRisultati)return risultati;
 const chips=[['all','Tutti'],...cats.map(k=>[k,families[k][0]])].map(([k,label])=>click('doccat:'+k,esc(label),'typeTab '+(docKind===k?'current':''),'aria-pressed="'+(k===docKind)+'"')).join('');
 return '<div class="typeStrip docTabs">'+chips+'</div><div class="docgrid">'+risultati+'</div>'
}
function docsPage(){
 const all=records(),n=all.length,privati=T.docs.filter(x=>x.priv).length;
 if(docKind!=='all'&&!all.some(d=>d.cat===docKind))docKind='all';
 return `<header class="walletTitle"><div><h1>Documenti</h1><p>${n} file${privati?' · '+privati+(privati===1?' privato':' privati'):''}</p></div>${n?btn('newdoc','Nuovo','Plus','btn ink nellaBarra'):''}</header>
 ${n?`<div class="findrail"><div class="findfield">${ico('Search',19)}<input type="search" autocomplete="off" id="docfind" aria-label="Cerca tra i documenti per nome, tipo o persona" value="${esc(docFind)}" placeholder="Cerca file"></div>
 <label class="scope">${ico('ListFilter',18)}<select id="docscope" aria-label="Visibilità dei documenti">${Object.entries({all:'Tutti i file',private:'Solo io',shared:'Gruppo',ticket:'Nei biglietti'}).map(([k,v])=>'<option value="'+k+'" '+(docScope===k?'selected':'')+'>'+v+'</option>').join('')}</select></label></div>`:''}
 <div id="docresults">${docList(false,all)}</div>
 ${info('Tutto il gruppo può vedere i file dei biglietti.','LockKeyhole')}`
}
// La ricerca cambia solo i risultati. La barra mantiene posizione e focus.
function azzeraDocumenti(){
 docKind='all';docFind='';docScope='all';
 const campo=$('#docfind');
 if(!campo)return;
 campo.value='';$('#docscope').value='all';
 drawDocs(true);campo.focus()
}
function drawDocs(categoria=false){
 const griglia=$('#docresults .docgrid');if(!griglia)return;
 griglia.innerHTML=docList(true);
 if(!categoria)return;
 const barra=$('.docTabs');
 for(const tab of barra.querySelectorAll('.typeTab')){
  const scelta=tab.dataset.do==='doccat:'+docKind;
  tab.classList.toggle('current',scelta);
  tab.setAttribute('aria-pressed',String(scelta))
 }
 const tab=barra.querySelector('.current');
 if(!tab)return;
 const r=tab.getBoundingClientRect(),b=barra.getBoundingClientRect();
 if(r.left<b.left||r.right>b.right)barra.scrollLeft+=r.left-b.left-(b.width-r.width)/2
}
