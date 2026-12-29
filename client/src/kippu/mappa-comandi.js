/* La mappa, 13 · I comandi: quello che si tocca (data-do="mp…"). Li chiama fai() in kippu.js */
// Durante «Prova una giornata» questi restano: gli altri comandi cambierebbero il viaggio vero
const MP_SCRIVONO=new Set('mpfatta mpnonfatta mpfacoltativa mpsalta mpripristina mpsalva mptogli mpaggiungi mpnuova mpmetti mpidea mpideadettagli mpapplica mpporta mpsposta mpvisto mpcuore mpfoto mpfotousa mpnota mpnuovanota mpnotavia mpspesa mpspesasi mpregistra mpviatracce mppunto'.split(' '));
async function mpFai(act,id,x,el){
 if(el?.closest?.('dialog')&&['mpfatta','mpnonfatta','mpfacoltativa','mpsalta','mpripristina','mpsalva','mptogli','mpnuova'].includes(act))close();
 if(mp.prova&&MP_SCRIVONO.has(act))return toast('È una prova: il viaggio vero non cambia.');
 switch(act){
 case 'mpmappa':close();return id==='luogo'?mpApri('viaggio',null,x):mpApri(id,id==='adesso'?during():null);
 case 'mpfoglio':return mpApriFoglio(id);
 case 'mpaltro':{const l=mpLuogo(id);return l&&mpAltro(l)}
 case 'mpmanda':{const l=mpLuogo(id);close();return l?.xy&&mpManda(l)}
 case 'mpgalleria':{const l=mpLuogo(id);if(!l)return;return mpFotoDi(l)||mpFotoMie(l).length?mpGalleria(l):mpMio(l)?mpFotoCambia(l):undefined}
 case 'mpgalchiudi':return mpGal?.d.close();
 case 'mpgalusa':{const g=mpGal,f=g?.foto[g.n];if(!f)return;g.d.close();return mp.prova?toast('È una prova: il viaggio vero non cambia.'):mpFotoMetti(g.l,f.doc?'doc:'+f.doc:f.file,'Foto cambiata')}
 case 'mpfotocambia':{const l=mpLuogo(id);return l&&mpFotoCambia(l)}
 case 'mpfotocerca':{const l=mpLuogo(id);return l&&mpFotoCerca(l)}
 case 'mpfotousa':{const l=mpLuogo(id);if(!l)return;let v=el.dataset.do.split(':').slice(2).join(':');if(v.startsWith('n:'))v=mpScelte[v.slice(2)]?.file||'';close();return mpFotoMetti(l,v,v==='0'?'Foto tolta':v?'Foto cambiata':'Foto scelta da Kippu')}
 case 'mppannello':return mpPannelloCambia();
 case 'mpespandi':return mpPiena(!mpTuttoSchermo);
 case 'mppref':mpPreferisci({[id]:x});mp.versione++;if(id==='foto')mpVersioneFoto();return mpAggiorna();
 case 'mpprefsi':mpPreferisci({[id]:+!mpPreferenze()[id]});document.documentElement.toggleAttribute('data-calmo',!!mpPreferenze().calmo);mp.versione++;return mpAggiorna();
 case 'mpprova':return mpProva(id||'');
 case 'mpprovafine':return mpProvaFine();
 case 'mpsegnali':return mpApriFoglio('segnali');
 case 'mpsezione':mp.sezione=id||'';$('.mp-corpo').scrollTop=0;mpAggiorna();return mpInquadra(mpSuggeritiVisti().map(l=>l.xy),{ms:500,max:16});
 case 'mpsuggerisci':mp.sugg=null;return mpAggiorna();
 case 'mpzonada':return mpZonaDa(id);
 case 'mpideequali':mpFiltriIdee().quali=id;mpAggiorna();return mpInquadraVista();
 case 'mpideevista':mpPreferisci({idee:id});mpAggiorna();if(id==='mappa'){if(!mpLargo())mpAltezza(1,{insegui:false});mpInquadraVista()}return;
 case 'mpviste':mp.scelta=!mp.scelta;if(mp.scelta&&!mpLargo()&&mpMisura().h-mpAltoPannello()<312)mpAltezza(0,{insegui:false,anima:false});mpAggiorna(false);if(mp.scelta)$('.mp-menu .on')?.focus({preventScroll:true});return;
 case 'mpvista':{const menu=mp.scelta;mpVista(id);if(menu)$('.mp-vista.ora')?.focus({preventScroll:true});return}
 case 'mpaltezza':return mpAltezza(mp.altezza===0?1:mp.altezza===1?2:1);
 case 'mpindietro':if(mp.scelto||mp.foglio)return mpTorna();if(mp.cerca){mp.cerca=null;mp.centro=null;mpGiroRicerca++;mpZonaCambiata(false);$('.mp-corpo').scrollTop=0;return mpAggiorna()}return;
 case 'mpnord':return mpMappa?.easeTo({bearing:0,pitch:mpPreferenze().tre?mpMappa.getPitch():0,duration:mpAnima(350)});
 case 'mptre':{const su=!mpPreferenze().tre;if(su&&mpCarta?.atlante)return toast('Per il 3D serve la connessione.');mpPreferisci({tre:su});return mpAggiorna()}
 case 'mpdove':return mpDove();
 case 'mpposizione':return mpPreferenze().posizione?(mpSpegniPosizione(),mpAggiorna()):mpAccendiPosizione();
 case 'mpcasa':return mpTornaInHotel();
 case 'mpscegli':return id?mpScegli(id):undefined;
 case 'mpgiorno':
  mpGiornoVai(id);
  if(!mpLargo()&&!mp.altezza)mpAltezza(1);
  return;
 case 'mpgiornodi':{const a=get('activities',id);return a&&mpGiornoVai(a.date)}
 case 'mpguai':return mpApriFoglio('guai');
 case 'mptratta':{const c=mpCollegamenti().find(c=>c.k===id);if(!c)return;mpApriFoglio('tratta',{k:id});return mpInquadra(c.tipo==='volo'?K.giro.arco(c.da.xy,c.a.xy,12):[c.da.xy,c.a.xy],{ms:700,max:11})}
 case 'mptratto':{const t=mpTratti(mp.giorno).find(t=>t.k===id);return t&&mpPercorso(t.da,t.a,{mezzo:t.mezzo,entro:t.v?.inizio||0,margine:t.v?.fissa?10:5})}
 case 'mpstrada':mp.foglio.via=+id;return mpAggiorna();
 case 'mpcome':mp.foglio.mezzo=id;mp.foglio.via=0;mpAggiorna();return mpCercaStrada();
 case 'mpverso':{const l=mpLuogo(id);return l&&mpVerso(l)}
 case 'mpvai':{const a=mpAdesso();if(!a?.v)return;return a.da&&a.mezzo?mpPercorso(a.da,{nome:a.v.nome,xy:a.v.xy},{mezzo:a.mezzo,dopo:a.v.inizio||0}):window.open('https://www.google.com/maps/dir/?api=1&destination='+a.v.xy,'_blank','noopener')}
 case 'mpalternative':{const a=mpAdesso();return a?.da&&a.v&&mpPercorso(a.da,{nome:a.v.nome,xy:a.v.xy},{mezzo:mpPiuVeloce(a)?.mezzo||(a.mezzo==='Auto o taxi'?'Mezzi':'Auto o taxi'),dopo:a.v.inizio||0})}
 case 'mptieni':{const a=mpAdesso();mp.accetto=a?.v?.id;return mpAggiorna()}
 case 'mpvicino':{const a=mpAdesso(),da=a?.da||a?.v;mp.centro=da?{xy:da.xy,nome:da.nome}:null;return mpVista('esplora')}
 case 'mplibero':mp.centro=null;return mpEsplora('vedere',{tempo:+x,cats:+x<=45?['caffe','foto','vedere']:['vedere','cultura','natura']});
 case 'mpcitta':{const s=get('stops',id);if(!s)return;mp.giorno=day=boundDay(mpOggi()&&cityAt(mpOggi())===s?mpOggi():s.start);mp.sezione='';mp.centro={xy:stopXY(s),nome:s.city};return mpVista('esplora')}
 case 'mpideedi':mpVista('idee',{inquadra:false});mp.citta=id;mpAggiorna();return mpInquadraVista();
 case 'mpideecitta':mp.foglio=null;mp.citta=id||'';mpAggiorna();return mpInquadraVista();
 case 'mpideafiltro':return mpIdeaFiltro(id,x);
 case 'mpordina':mpFiltriIdee().ordine=id;return mpAggiorna();
 case 'mpidea':{const [,,k,v]=el.dataset.do.split(':');return mpIdeaCambia(id,k,v)}
 case 'mpideadettagli':return mpIdeaDettagli(id);
 case 'mpmetti':return mpMetti(id,x);
 case 'mpnuova':{const s=get('stops',id);return s&&activityForm({date:s.start,place:s.city})}
 case 'mpaggiungi':{const l=mpLuogo(id);if(!l)return;const i=l.idee[0];return activityForm({name:l.nome,xy:l.xy,place:l.dove||l.nome,date:mp.giorno,idea:i?.id,favorite:i?.favorite,kind:['mangiare','caffe'].includes(l.cat)?'food':'visit'})}
 case 'mpsalva':{const l=mpLuogo(id);if(!l?.xy)return;mp.trovaPoi={nome:l.nome,xy:l.xy};return saveIdea({name:l.nome,xy:l.xy,place:l.dove||cityAt(mp.giorno)?.city||'',thumb:l.thumb,wiki:l.wiki})}
 case 'mptogli':{const l=mpLuogo(id),i=l?.idee[0];if(!i)return;const era=T.ideas.find(y=>y.id===i.id),n=T.ideas.indexOf(era),fav=i.favorite;if(fav)T.fav=T.fav.filter(v=>v!==fav);else T.ideas=T.ideas.filter(y=>y!==era);if(!l.attivita.length&&!l.libri.length)mp.scelto=null;save('',true);return conAnnulla('idea:'+(i.id||fav),'«'+l.nome+'» tolta dalle idee',()=>{if(fav)T.fav.push(fav);else T.ideas.splice(n,0,era);save('Rimessa tra le idee',true)})}
 case 'mpintorno':{const l=mpLuogo(id);if(!l?.xy)return;mp.centro={xy:l.xy,nome:l.nome};mp.cerca=null;mp.sezione='';return mpVista('esplora')}
 case 'mpfatta':mp.lasciata=null;mpSegna('f-a'+id,'1');return conAnnulla('fatta:'+id,'«'+(get('activities',id)?.name||'')+'» fatta',()=>mpSegna('f-a'+id,null));
 case 'mpnonfatta':return mpSegna('f-a'+id,null);
 case 'mpfacoltativa':return mpSegna('o-a'+id,mpSegno('o-a'+id)?null:'1');
 case 'mpsalta':return mpSalta(id);
 case 'mpripristina':return mpSalta(id,true);
 case 'mpesplora':return mpEsplora(id);
 case 'mpesploraqui':return mpEsplora(id,{xy:mp.foglio?.da?.xy,nome:mp.foglio?.da?.nome});
 case 'mpzonaqui':if(!mp.cerca){mp.centro={xy:mpQui(),nome:'questa zona'};mp.sugg=null;mpZonaCambiata(false);return mpAggiorna()}return mpEsplora(mp.cerca.cat,{qui:true,cats:mp.cerca.cats,tempo:mp.cerca.tempo});
 case 'mppiulargo':{const c=mp.cerca;return mpEsplora(c.cat,{xy:c.xy,nome:mp.centro?.nome,cats:c.cats,raggio:Math.min(5000,c.raggio*2.2)})}
 case 'mpricerca':{const c=mp.cerca;return mpEsplora(c.cat,{xy:c.xy,cats:c.cats,tempo:c.tempo,lungo:c.lungo})}
 case 'mpfiltro':return mpFiltro(id,x);
 case 'mpsenzafiltri':mp.cerca.filtri={};return mpAggiorna();
 case 'mptempo':return mpPerTempo(id);
 case 'mplungo':return mpLungoStrada(id);
 case 'mppunto':return mpPunto(id);
 case 'mpnota':return mpNotaForm(mpNote().find(n=>n.id===id));
 case 'mpnuovanota':{const l=mpLuogo(id);return l&&mpNotaForm({luogo:l.id,xy:l.vago?null:l.xy})}
 case 'mpnotavia':{const era=mpSegno(id);close();mpSegna(id,null);return conAnnulla('nota:'+id,'Nota eliminata',()=>mpSegna(id,era))}
 case 'mpottimizza':return mpOttimizza(mp.vista==='adesso'?mpOggi():mp.giorno);
 case 'mpconfronta':mp.foglio.scelta=id;return mpAggiorna();
 case 'mpapplica':return mpApplica();
 case 'mpporta':return mpPorta(id,x);
 case 'mppianob':return mpPianoB();
 case 'mpimprevisto':if(mp.foglio?.tipo!=='pianob')mpPianoB(id);else mp.foglio.motivo=id;$('.mp-corpo').scrollTop=0;return mpAggiorna();
 case 'mpritardo':mp.foglio.min=+id;return mpAggiorna();
 case 'mpchiuso':mp.foglio.quale=id;return mpAggiorna();
 case 'mpsposta':return mpSpostaTutto(+id);
 case 'mpzona':return mpZona();
 case 'mpzonacome':return mpZonaCome(id);
 case 'mpcarta':mpPreferisci({carta:id});return mpAggiorna();
 case 'mplivello':mpPreferisci({livelli:{...mpPreferenze().livelli,[id]:+!mpPreferenze().livelli[id]}});return mpAggiorna();
 case 'mpmezzo':mpPreferisci({mezzo:id});mp.versione++;return mpAggiorna();
 case 'mpdiserie':{const era=mpPreferenze();mpPref=null;localStorage.removeItem('kippu-mappa');mpPreferisci({posizione:era.posizione});mp.versione++;mpAggiorna();return conAnnulla('mappadiserie','Mappa come all’inizio',()=>{mpPreferisci(era);mpAggiorna()})}
 case 'mpricordi':return mpRicordi();
 case 'mpvisto':{const l=mpLuogo(id);if(!l)return;for(const k of mpSigle(l))delete T.resolved['val-mp-v-'+k];return mpSegna('v-'+l.id,l.visitato?'0':'1')}
 case 'mpcuore':{const l=mpLuogo(id);return l&&mpCuore(l)}
 case 'mpfoto':{const l=mpLuogo(id);return l&&mpAggiungiFoto(l)}
 case 'mpapri':return apriFile(get('docs',id));
 case 'mpspesa':{const l=mpLuogo(id);return l&&mpSpesaScegli(l)}
 case 'mpspesasi':{const k='s-s'+id;close();return mpSegna(k,mpSegno(k)===x?null:x,mpSegno(k)===x?'Spesa scollegata':'Spesa collegata')}
 case 'mpregistra':return mpRegistraCambia();
 case 'mpviatracce':await K.dispensa.scrivi('passi-'+T.id,[]).catch(()=>{});toast('Passeggiate cancellate');return mpRicordi();
 case 'mpcondividi':return mpCondividi();
 case 'mpriproduci':return mpRiproduci();
 case 'mpgiro':return mpGiroTasto(id);
 case 'mpgiroveloce':mp.foglio.veloce={1:2,2:4,4:1}[mp.foglio.veloce||1];return mpAggiorna(false);
 case 'mpscarica':return mpApriScarica();
 case 'mpscaricacitta':return mpScaricaCitta(id);
 case 'mpfermascarico':return mpScarico?.ferma.abort();
 case 'mptoglicitta':return mpTogliPacco(id);
 }
}
// Da un'altra pagina: apre la mappa su una vista, o su un luogo
function mpApri(vista,d,scegli){
 mpPulisci();Object.assign(mp,{vista,scelto:null,chiesta:true,verso:null,camera:null});if(vista!=='esplora')mp.cerca=null;mp.prova=null;
 if(d){day=d;month=d.slice(0,7)}
 mp.dopo=scegli?()=>mpScegli(scegli):null;
 if(nav==='map'){mp.giorno=day;mp.chiesta=false;mpAggiorna();mpInquadraVista();const f=mp.dopo;mp.dopo=null;return f?.()}
 go('map',true)
}
