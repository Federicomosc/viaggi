// SideQuest: il gioco del viaggio. Il mazzo, i turni e i punti li tiene il server (server/src/quest.ts): qui c'è solo la pagina.
// Delle missioni coperte il telefono sa solo quante sono. Niente copie: senza rete non si gioca
// I pezzi dell'interfaccia arrivano in ordine sparso: qui niente può usare gli altri mentre si carica. Le icone le aggiunge kippu.js, che è l'ultimo
const QSICONE={
 Shuffle:'<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>',
 SkipForward:'<path d="M5 4l10 8-10 8z"/><path d="M19 5v14"/>',
 Volume2:'<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6a1.4 1.4 0 0 1-1 .4H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/>',
 Parla:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
 Trophy:'<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.7V17c0 .6-.5 1-1 1.200C7.800 18.700 7 20.200 7 22"/><path d="M14 14.700V17c0 .6.5 1 1 1.200 1.200.5 2 2 2 3.800"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
 Passa:'<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
 Lampo:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'};
const QSDIFF=[null,['Facile','green'],['Media','blue'],['Difficile','sand'],['Folle','lilac'],['Impossibile','red']];
const QSTIPI={lingua:['Parla','Lingua'],cibo:['Utensils','Cibo'],gente:['Users','Incontri'],occhi:['Eye','Occhio'],coraggio:['Lampo','Coraggio'],vostre:['Sparkles','Inventata']};
const QSABILITA={
 salta:['SkipForward','Salta il turno','Passi senza perdere punti'],
 cambia:['Shuffle','Cambia carta','Peschi un’altra missione'],
 passa:['Passa','Passa la palla','Questa missione tocca a chi viene dopo'],
 coppia:['Users','In due','La fate insieme, punti pieni a entrambi'],
 doppio:['Lampo','Doppio','Questa missione vale il doppio']};
const QSIMPREVISTI={
 oro:['Ora d’oro','Questa missione vale il doppio.'],
 squadra:['Tutti insieme','La fa tutto il gruppo, e i punti vanno a ognuno.'],
 vento:['Vento in poppa','Hai ricevuto un’abilità a sorpresa.']};
let qsD=null,qsTid='',qsErr='',qsCitta='',qsParte='compiute',qsGira=false,qsInvio=false,qsScrive='',qsAperta='';   // qsAperta: il viaggio di cui si sta guardando la pagina (disegna, in kippu.js)
const qsPronto=()=>qsTid===T.id?qsD:null;
const qsIo=()=>T.people[0]?.uid;
const qsChi=u=>T.people.find(p=>p.uid===u);
const qsNome=u=>qsChi(u)?.nome||'Chi non c’è più';
const qsFaccia=(u,n)=>faccia(qsNome(u),qsChi(u)?.foto,n);
const qsMio=u=>qsD.giocatori.find(g=>g.uid===u);
const qsAltri=()=>qsD.giocatori.map(g=>g.uid).filter(u=>u!==qsIo());
// Con due piani il server conosce le tappe di tutti e due: si scelgono quelle del piano aperto
const qsMazzi=()=>{const mie=qsD.citta.filter(c=>T.stops.some(s=>clean(s.city)===clean(c.nome)));return mie.length?mie:qsD.citta};
function qsMazzo(){
 const m=qsMazzi(),oggi=oggiLi(),qui=T.stops.find(s=>oggi>=s.start&&oggi<s.end);
 return m.find(c=>c.chiave===qsCitta)||m.find(c=>qui&&clean(c.nome)===clean(qui.city))||m[0]
}
const qsDove=q=>qsD.citta.find(c=>c.chiave===q.citta)?.nome||'Ovunque';
const qsDaChi=q=>q.di?'Inventata da '+qsNome(q.di)+(q.per?' per '+qsNome(q.per):''):q.dal?'Nata dal vostro programma':q.ia?'Scritta dall’intelligenza artificiale: se il posto non c’è, cambiate carta':'';

// ---- Il server
function qsMetti(d){qsD=d;qsErr='';if(nav==='quest')render()}
async function qsLeggi(){
 const id=T.id;if(qsTid!==id){qsTid=id;qsD=null;qsCitta=''}
 try{const d=await K.quest(T);if(T.id===id&&!qsInvio&&JSON.stringify(d)!==JSON.stringify(qsD))qsMetti(d)}
 catch(x){if(T.id===id&&!qsD){qsErr=x.message;if(nav==='quest')render()}}
}
// Una mossa alla volta. Se nel frattempo ha giocato qualcun altro si rilegge la partita, e l'errore lo dice chi chiama
async function qsMuovi(mossa){
 if(qsInvio)return null;
 const id=T.id;qsInvio=true;
 try{const d=await K.questFai(T,mossa);if(T.id!==id)return null;qsMetti(d);return d}
 catch(x){if(x.stato===409){qsInvio=false;void qsLeggi()}throw x}
 finally{qsInvio=false}
}
async function qsPesca(){qsGira=true;try{await qsMuovi({azione:'pesca',citta:qsMazzo().chiave})}finally{qsGira=false}}
async function qsUsa(k,con){
 const q=qsD.mano;if(!q)return;
 if(k==='coppia'&&!con)return show('Con chi la fai?',`<div class="qs-chi">${qsAltri().map(u=>click('quest:usa:coppia,'+u,qsFaccia(u,44)+'<b>'+esc(qsNome(u))+'</b>','qs-chi1')).join('')}</div>`);
 close();qsGira=k==='cambia';
 try{if(await qsMuovi({azione:'abilita',carta:k,id:q.m.id,con,citta:qsMazzo().chiave}))toast(QSABILITA[k][1])}finally{qsGira=false}
}
async function qsScrivi(){
 const c=qsMazzo(),id=T.id;if(qsScrive)return;
 qsScrive=c.chiave;render();
 try{const d=await K.questScrivi(T,c.chiave);if(T.id===id){qsScrive='';qsMetti(d);toast('Le missioni di '+c.nome+' sono nel mazzo')}}
 finally{if(qsScrive){qsScrive='';if(nav==='quest')render()}}
}

// ---- Missione compiuta: conta se qualcuno del gruppo l'ha vista
const qsTrova=id=>qsD.mano?.m.id===id&&qsD.turno===qsIo()?qsD.mano:qsD.sospese.find(s=>s.m.id===id&&s.di===qsIo());
function qsTimbra(id){
 const q=qsTrova(id);if(!q)return;
 if(!qsAltri().length){close();return qsCompiuta(q,'')}
 show('Missione compiuta?',`<p class="qs-dom">${esc(q.m.testo)}</p><form id="edit">${select('Chi l’ha vista?','teste',{...Object.fromEntries(qsAltri().map(u=>[u,qsNome(u)])),'':'Nessuno (metà dei punti)'},qsAltri()[0])}
 <div class="formerr" role="alert"></div><div class="actions">${btn('close','Non ancora','','btn subtle')}<button class="btn redbtn">Timbra</button></div></form>`);
 formAction=v=>qsCompiuta(q,v.teste)
}
async function qsCompiuta(q,teste){
 const avuti=new Set(qsTimbri().filter(t=>t.si).map(t=>t.nome)),d=await qsMuovi({azione:'fatta',id:q.m.id,teste});if(!d)return;
 close();
 const {punti,a,saliti,regali}=d.esito,nuovo=qsTimbri().find(t=>t.si&&!avuti.has(t.nome));
 if(!saliti.length&&!nuovo&&q.m.diff<5)return toast('+'+punti+' punti a '+a.map(qsNome).join(' e '));
 show(saliti.length?'Livello superato':nuovo?'Nuovo timbro':'Impossibile, eppure…',`<div class="qs-festa">${nuovo?qsTimbro(nuovo,1):`<div class="qs-timbro preso" style="--g:-6deg"><span>${ico('Trophy',30)}</span></div>`}
 <strong>+${punti} punti</strong>${saliti.map(u=>`<p><b>${esc(qsNome(u))}</b> ora è <b>${esc(qsMio(u).titolo)}</b> e riceve un’abilità.</p>`).join('')}${regali?'<p>Un’abilità in più per il coraggio.</p>':''}${btn('close','Avanti','','btn redbtn full')}</div>`)
}
const qsTimbri=()=>{
 const f=qsD.fatte.map(x=>x.m),n=t=>f.filter(q=>q.tipo===t).length;
 return [['Si parte','Flag','La prima missione',f.length,1],['Poliglotta','Parla','3 missioni di lingua',n('lingua'),3],['Bocca buona','Utensils','3 missioni di cibo',n('cibo'),3],['Rompighiaccio','Users','3 missioni di incontri',n('gente'),3],['Occhio fino','Eye','3 missioni di occhio',n('occhi'),3],['Senza vergogna','Lampo','3 missioni di coraggio',n('coraggio'),3],['Era impossibile','Trophy','Una missione impossibile',f.filter(q=>q.diff===5).length,1],
 ...qsMazzi().filter(c=>c.chiave).map(c=>[c.nome,'MapPin','4 missioni a '+c.nome,f.filter(q=>q.citta===c.chiave).length,4])].map(([nome,icona,come,fatti,su])=>({nome,icona,come,fatti:Math.min(fatti,su),su,si:fatti>=su}))};
const qsTimbro=(t,k)=>`<div class="qs-timbro ${t.si?'preso':''}" style="--g:${[-7,5,-3,8,-5,4][k%6]}deg"><span>${ico(t.icona,30)}</span><b>${esc(t.nome)}</b><small>${esc(t.come)}</small><em>${t.si?'Preso':t.fatti+' di '+t.su}</em></div>`;

// ---- La carta
const qsPassi=d=>`<span class="qs-passi" aria-hidden="true">${[1,2,3,4,5].map(n=>`<i class="${n<=d?'si':''}"></i>`).join('')}</span>`;
const qsTesta=(q,punti)=>`<div class="qs-riga"><span class="qs-diff ${QSDIFF[q.diff][1]}">${QSDIFF[q.diff][0]}${qsPassi(q.diff)}</span><b class="qs-pt">+${punti}</b></div>`;
const qsFrase=q=>q.frase?`<div class="qs-frase"><div><b${q.lingua?` lang="${esc(q.lingua)}"`:''}>${esc(q.frase[0])}</b><span>${esc(q.frase[1])}</span><small>${esc(q.frase[2])}</small></div>${window.speechSynthesis&&q.lingua?ib('quest:ascolta:'+q.lingua+','+encodeURIComponent(q.frase[0]),'Volume2','Ascolta la pronuncia','icon outline',19):''}</div>`:'';
const qsNote=q=>qsDaChi(q)?`<small class="qs-orig">${esc(qsDaChi(q))}</small>`:'';
function qsApri(q,punti,sotto){
 show('Missione',`<div class="qs-det">${qsTesta(q,punti)}<h3>${esc(q.testo)}</h3><p>${esc(q.nota||'')}</p>${qsFrase(q)}<small class="qs-orig">${esc([qsDove(q),qsDaChi(q)].filter(Boolean).join(' · '))}</small>${sotto}</div>`)
}
function qsFatta(n){
 const f=qsD.fatte[n];if(!f)return;
 qsApri(f.m,f.punti,`<div class="hint">${ico('CircleCheckBig',19)}<span>Fatta da ${esc(qsNome(f.di))}${f.teste?', vista da '+esc(qsNome(f.teste)):''}: +${f.punti} punti${f.a.length>1?' a testa':''}</span></div>`)
}
function qsSospesa(id){
 const q=qsTrova(id);if(q)qsApri(q.m,q.vale,`<div class="actions">${btn('quest:molla:'+id,'Rinuncia, −5','','btn subtle')}${btn('quest:mia:'+id,'Fatta!','Stamp','btn redbtn')}</div>`)
}
function qsCrea(){
 const altri=qsAltri(),qui=qsMazzo();
 submitBox('Inventa una missione',`<label>Che cosa bisogna fare?<input name="testo" required maxlength="90" placeholder="Es. Ballare in un parco" autofocus></label>
 <label>Regole o indizi, se servono<input name="nota" maxlength="140" placeholder="Es. Almeno trenta secondi"></label>
 <div class="two qs-due">${select('Dove','citta',{...Object.fromEntries(qsMazzi().filter(c=>c.chiave).map(c=>[c.chiave,c.nome])),'':'Ovunque'},qui.chiave)}${altri.length?select('Per chi','per',{'':'Chi la pesca',...Object.fromEntries(altri.map(u=>[u,qsNome(u)]))},''):''}</div>
 <fieldset class="qs-scala"><legend>Quanto è difficile?</legend>${QSDIFF.slice(1).map(([n,tono],i)=>`<label class="${tono}"><input type="radio" name="diff" value="${i+1}" ${i===1?'checked':''}><span>${n}</span><b>+${qsD.punti[i]}</b></label>`).join('')}</fieldset>
 ${altri.length?info('A te non esce: la conosci già. Se qualcuno la completa, 5 punti vanno anche a te.','Sparkles'):''}`,async v=>{
  if(!v.testo.trim())return err('Scrivi che cosa bisogna fare.');
  if(await qsMuovi({azione:'inventa',...v})){close();toast(v.per?'Sfida nel mazzo di '+qsNome(v.per):'Coperta nel mazzo')}
 },'Metti nel mazzo')
}

// ---- La pagina
function qsTurno(){
 const u=qsD.turno,mio=u===qsIo(),h=qsD.mano,g=qsMio(u),chi=esc(qsNome(u)),n=qsMazzo().coperte;
 const testa=`<div class="qs-chie">${qsFaccia(u,40)}<div><b>${mio?'Tocca a te':'Tocca a '+chi}</b><small>${esc(g.titolo)} · ${g.punti} punti</small></div></div>`;
 const avanti=!mio&&qsD.fermo?btn('quest:avanti:'+u,'Passa il turno','SkipForward','btn qs-pesca'):'',mazzo='<i></i><i></i><i><span class="logoart"></span><em>SideQuest</em></i>';
 if(!h)return `<section class="qs-tavolo"><div class="qs-testo">${testa}<p><b>${n===1?'1 missione coperta.':n+' missioni coperte.'}</b> ${mio?'Che cosa ti tocca lo scopri solo pescando.':'Quando pesca, la missione si scopre anche qui.'}</p>${mio?btn('quest:pesca','Pesca una missione','','btn qs-pesca'):avanti}</div>
 ${mio?click('quest:pesca',mazzo,'qs-mazzo','aria-label="Pesca dal mazzo" tabindex="-1"'):`<div class="qs-mazzo" aria-hidden="true">${mazzo}</div>`}</section>`;
 const q=h.m,carte=Object.entries(g.carte.reduce((o,k)=>(o[k]=(o[k]||0)+1,o),{})),posto=qsD.sospese.filter(s=>s.di===u).length<qsD.daParte;
 return `<section class="qs-tavolo aperto ${mio?'':'altrui'}"><div class="qs-testo">${testa}</div>
 <article class="qs-carta ${qsGira?'gira':''}">${h.evento?`<div class="qs-evento">${ico('Sparkles',17)}<span><b>${QSIMPREVISTI[h.evento][0]}.</b> ${QSIMPREVISTI[h.evento][1]}</span></div>`:''}
 ${qsTesta(q,h.vale)}<h2>${esc(q.testo)}</h2><p>${esc(q.nota||'')}</p>${qsFrase(q)}${qsNote(q)}
 ${h.con?`<p class="qs-con">${qsFaccia(h.con,26)} Insieme a ${h.con===qsIo()?'te':esc(qsNome(h.con))}</p>`:''}
 ${mio?`<div class="qs-fai">${btn('quest:mia:'+q.id,'Fatta!','Stamp','btn redbtn')}${posto?btn('quest:dopo:'+q.id,'La faccio dopo','','btn subtle'):''}${btn('quest:molla:'+q.id,'Rinuncia, −5','','btn subtle')}</div>`:`<p class="qs-guarda">${ico('Eye',18)}<span>Se vedi ${chi} compierla, fai da testimone: i punti valgono il doppio.</span></p>`}</article>
 ${mio?`<div class="qs-abil"><h3>Le tue abilità</h3>${carte.length?`<div class="qs-abil1">${carte.map(([k,n])=>click('quest:usa:'+k,`${ico(QSABILITA[k][0],20)}<b>${QSABILITA[k][1]}${n>1?' ×'+n:''}</b><small>${QSABILITA[k][2]}</small>`,'qs-ab')).join('')}</div>`:'<p>Finite. Se ne riceve una a ogni livello.</p>'}</div>`:avanti}</section>`
}
const qsRiga=(q,sotto,punti,az)=>click(az,`<span class="qs-ico ${QSDIFF[q.diff][1]}">${ico(QSTIPI[q.tipo][0],20)}</span><span class="rowtext"><b>${esc(q.testo)}</b><small>${esc(sotto)}</small></span><b class="qs-pt">+${punti}</b>`,'row qs-riga1');
function questPage(){
 const testa=pageHead('SideQuest','Piccole imprese da fare in viaggio, insieme.');
 if(!qsPronto())return `<div class="quest">${testa}<div class="card qs-vuoto" role="status">${ico(qsErr?'WifiOff':'Flag',22)}<p>${qsErr?esc(qsErr):'Preparo il mazzo…'}</p>${qsErr?btn('quest:riprova','Riprova','','btn subtle'):''}</div></div>`;
 const d=qsD,mazzi=qsMazzi(),m=qsMazzo(),mie=d.sospese.filter(s=>s.di===qsIo()),timbri=qsTimbri();
 const parti={compiute:'Compiute',gruppo:'Classifica',timbri:'Timbri'};
 const corpo={
  compiute:()=>d.fatte.length?`<div class="card qs-lista">${d.fatte.map((f,i)=>qsRiga(f.m,qsNome(f.di)+' · '+QSDIFF[f.m.diff][0]+' · '+qsDove(f.m),f.punti,'quest:apri:'+i)).reverse().join('')}</div>`:`<div class="qs-vuoto">${ico('Lock',22)}<p>Le missioni restano coperte finché qualcuno non le pesca. Qui trovi quelle compiute.</p></div>`,
  gruppo:()=>`<div class="card qs-lista">${[...d.giocatori].sort((a,b)=>b.punti-a.punti).map((g,k)=>`<div class="qs-pos"><em>${k+1}</em>${qsFaccia(g.uid,46)}<div><div class="qs-riga"><b>${esc(qsNome(g.uid))}</b><b class="qs-pt">${g.punti}</b></div><i class="qs-barra"><i style="width:${Math.round(g.quota*100)}%"></i></i><small>Livello ${g.livello}, ${esc(g.titolo)}${g.prossimo?` · ${g.mancano} punti a ${esc(g.prossimo)}`:''}</small></div></div>`).join('')}</div>`,
  timbri:()=>`<div class="qs-timbri">${timbri.map(qsTimbro).join('')}</div>`}[qsParte]();
 return `<div class="quest">${testa}
 ${mazzi.length>1&&!d.mano?`<div class="qs-citta" role="group" aria-label="Mazzo della città">${mazzi.map(c=>click('quest:citta:'+c.chiave,ico('MapPin',16)+esc(c.nome),c===m?'on':'','aria-pressed="'+(c===m)+'"')).join('')}</div>`:''}
 ${qsTurno()}
 ${m.pronta||d.mano?'':`<div class="card qs-scrivi"><div><b>Un mazzo fatto apposta per ${esc(m.nome)}</b><small>${qsScrive?'Lo sto scrivendo: ci vuole anche un minuto.':'Per ora ci sono missioni buone ovunque. Toccando «Scrivi», a Gemini (Google) vanno solo il nome della città e dove si trova.'}</small></div>${qsScrive?'<span class="qs-attesa" role="status" aria-label="Sto scrivendo le missioni"></span>':btn('quest:scrivi','Scrivi','Sparkles','btn ink')}</div>`}
 ${mie.length?`<h2 class="qs-tit">Da parte</h2><div class="card qs-lista">${mie.map(s=>qsRiga(s.m,'Tocca quando la fai',s.vale,'quest:sospesa:'+s.m.id)).join('')}</div>`:''}
 ${click('quest:crea',ico('Plus',21)+'<span><b>Inventa una missione</b><small>Finisce coperta nel mazzo: nessuno la vede</small></span>','qs-inventa')}
 <div class="ci-tipi qs-parti" role="group" aria-label="Parti di SideQuest">${Object.entries(parti).map(([k,n])=>click('quest:parte:'+k,n+(k==='timbri'?` ${timbri.filter(t=>t.si).length}/${timbri.length}`:''),k===qsParte?'on':'','aria-pressed="'+(k===qsParte)+'"')).join('')}</div>
 ${corpo}
 <p class="qs-buon">Chiedi sempre prima di fotografare qualcuno. Se una missione può dare fastidio a chi vive lì, si cambia carta.</p></div>`
}
const questBanner=()=>{const d=qsPronto(),n=d?.fatte.length;return click('go:quest',`<span class="qs-bcarte" aria-hidden="true"><i></i><i>${ico('Flag',22)}</i></span><span><b>SideQuest</b><small>${n?n+(n===1?' missione compiuta':' missioni compiute')+' · tocca a '+(d.turno===qsIo()?'te':esc(qsNome(d.turno))):'Le missioni del vostro viaggio'}</small></span>${ico('ChevronRight',20)}`,'qs-banner')};
async function azioneQuest(a,x){
 if(a==='riprova'){qsErr='';render();return qsLeggi()}
 if(!qsPronto())return;
 if(a==='pesca')return qsPesca();
 if(a==='scrivi')return qsScrivi();
 if(a==='mia')return qsTimbra(x);
 if(a==='apri')return qsFatta(+x);
 if(a==='sospesa')return qsSospesa(x);
 if(a==='crea')return qsCrea();
 if(a==='usa')return qsUsa(...x.split(','));
 if(a==='dopo'){if(await qsMuovi({azione:'dopo',id:x}))toast('La trovi in «Da parte»');return}
 if(a==='molla'){close();return qsMuovi({azione:'rinuncia',id:x})}
 if(a==='avanti')return qsMuovi({azione:'avanti',turno:x});
 if(a==='ascolta'){const [l,f]=x.split(','),u=new SpeechSynthesisUtterance(decodeURIComponent(f));u.lang=l;u.rate=.8;speechSynthesis.cancel();return speechSynthesis.speak(u)}
 if(a==='citta')qsCitta=x;
 if(a==='parte')qsParte=x;
 render()
}
