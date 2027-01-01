/* La mappa, 3 · Il pannello che si tira su e giù, e i gesti. Tre altezze: basso, a metà, tutto.
   Segue il dito mentre lo tiri; quando lo lasci va all'altezza più vicina a dove stava andando.
   Sul computer è una colonna ferma a sinistra e qui non si muove niente */
let mpTirata=null,mpMisure={h:0,livelli:[96,300,600]},mpGesto=false,mpDito=-1e4;   // mpDito: quando un dito ha toccato il pannello l'ultima volta
const MP_STRETTO=286;   // sotto questi pixel liberi la cartina tiene solo i comandi indispensabili
const mpEl=()=>$('.mp-pannello');
const mpElencoAperto=()=>!mp.scelto&&!mp.foglio,mpListaDelGiorno=()=>mp.vista==='giorno'&&mpElencoAperto();
function mpMisura(){
 const p=mpEl(),h=$('.mp')?.clientHeight||0;if(!p||!h)return mpMisure;
 // Telefono di traverso: il pannello è una colonna intera, a metà non resterebbe niente da leggere
 if(mpFianco()&&h<500)return mpMisure={h,livelli:[84,h-8,h-8]};
 const testa=$('.mp-testa'),intera=testa.offsetTop+testa.offsetHeight,cima=[...testa.querySelectorAll('.mp-cima,.mp-credito')].reduce((n,e)=>n+(e.closest('.mp-cima')&&!e.matches('.mp-cima')?0:e.offsetHeight),0),basso=Math.round(Math.min(h*(h<520?.48:.34),Math.max(h*.12,intera-cima))),alto=Math.round(Math.min(h*.9,h-66));   // tutto giù la copertina non c'è
 // Scelta una città, a metà si devono vedere i suoi giorni
 const gg=p.querySelector('.mp-fermata+.mp-fila'),giorni=gg?Math.min(h*.66,gg.getBoundingClientRect().bottom-p.getBoundingClientRect().top+$('.mp-corpo').scrollTop+10):0;
 // Schermi bassi o caratteri grandi: a metà ci deve stare almeno qualcosa in più del titolo
 return mpMisure={h,livelli:[basso,Math.round(Math.min(alto-40,Math.max(h*.46,basso+(h<500?124:150),cima?Math.min(h*.62,intera+122):0,mpListaDelGiorno()?Math.min(h*(h<520?.62:.55),intera+217):0,giorni))),alto]}
}
const mpAltoPannello=()=>mpLargo()||mpFianco()?0:mpMisure.livelli[mp.altezza];
const mpAltoVero=()=>{const m=getComputedStyle(mpEl()).transform;return mpMisure.livelli[2]-(m==='none'?0:new DOMMatrixReadOnly(m).m42)};
// Lascia libera la ricerca anche con la bussola, l'hotel e il pannello aperto.
function mpDisponiTasti(alto){
 const stretto=mpMisure.h-alto<MP_STRETTO;
 $('.mp-sopra').toggleAttribute('data-stretto',stretto);$('.mp-alto').toggleAttribute('data-stretto',stretto&&!mpFianco())
}
function mpPosa(alto,ms=0){
 const p=mpEl(),s=$('.mp-sopra'),y=mpMisure.livelli[2]-alto,curva=ms?`transform ${ms}ms cubic-bezier(.22,.9,.32,1)`:'none';
 p.style.transition=curva;p.style.transform=`translate3d(0,${y}px,0)`;
 if(!mpTirata){
  // La parte nascosta del foglio non deve tagliare le ultime tappe quando si scorre a metà.
  p.style.setProperty('--mp-taglio',Math.max(0,y)+'px');mpDisponiTasti(mpFianco()?0:alto)
 }
 if(mpFianco()){s.style.transform=s.style.transition='';s.classList.remove('via');return}
 // I pulsanti stanno appoggiati sopra al pannello; quando sale oltre la metà escono di scena
 const fuori=alto>mpMisure.livelli[1]+50;
 s.style.transition=ms?curva+',opacity 160ms':'opacity 160ms';s.style.transform=`translate3d(0,${-Math.min(alto,mpMisure.livelli[1]+50)}px,0)`;
 s.classList.toggle('via',fuori)
}
function mpAltezza(n,{v=0,anima=true,insegui=true}={}){
 const p=mpEl(),prima=mp.altezza;if(!p)return;
 mp.altezza=Math.max(0,Math.min(2,n));
 const page=$('.mp');page.dataset.altezza=mp.altezza;
 const g=$('.mp-maniglia');g?.setAttribute('aria-label',['Apri il pannello','Allarga il pannello','Abbassa il pannello'][mp.altezza]);g?.setAttribute('aria-expanded',mp.altezza>0);
 const invito=g?.querySelector('span');
 if(invito&&invito.dataset.livello!==String(mp.altezza)){
  invito.dataset.livello=mp.altezza;
  invito.innerHTML=['Apri','Espandi','Riduci'][mp.altezza]+ico(mp.altezza===2?'ChevronDown':'ChevronUp',15)
 }
 if(mpLargo()){p.style.transform=p.style.transition=$('.mp-sopra').style.transform='';$('.mp-sopra').classList.remove('via');return}
 const da=mpMisura().h&&mpAltoVero(),a=mpMisure.livelli[mp.altezza];
 // Il tempo dipende dalla strada che resta e da quanto forte l'hai lanciato: sempre fra 240 e 320 ms
 const ms=anima&&!reduced()?Math.round(Math.max(220,Math.min(300,Math.abs(a-da)/Math.max(.9,Math.abs(v))))):0;
 mpPosa(a,ms);
 if(mp.altezza<2&&!mpElencoAperto())$('.mp-corpo').scrollTop=0;
 if(insegui&&mp.altezza<2){
  // Con più o meno cartina libera si rifà l'inquadratura, ma solo se non l'hai spostata tu
  if(prima!==mp.altezza&&mpElencoAperto()&&!mp.acceso&&!mp.mossa&&mp.vista!=='esplora'&&!mpVola())mpInquadraVista(true,ms||1);else mpTieniInVista(ms||0)
 }
}
// ---- Il dito sul pannello. Prima si capisce dove va: di lato cambia luogo, su e giù muove il pannello, dentro l'elenco aperto scorre
function mpGesti(){
 const p=mpEl();
 p.addEventListener('transitionend',e=>{if(e.target===p&&e.propertyName==='transform'&&nav==='map'&&mpMappa&&!mpTirata)mpDisegnaSegni()});
 let passi=[],fermaClick=0;
 // A pochi pixel dalla cima (un resto di scorrimento) si è già in cima
 const inizio=(x,y,bersaglio,t)=>{
  fermaClick=0;
  if(bersaglio.closest('input,textarea,select'))return;
  const corpo=bersaglio.closest('.mp-corpo');
  const lista=mpElencoAperto()&&corpo,maniglia=bersaglio.closest('.mp-maniglia');
  mpTirata={x,y,da:mpAltoVero(),via:'',corpo,lista,maniglia,
   cambia:!!bersaglio.closest('.mp-testa'),su:corpo?.scrollTop>8?corpo.scrollTop:0,fila:bersaglio.closest('.mp-fila,.mp-giorni')};passi=[[y,t,x]];
  if(maniglia&&!mpLargo()&&p.getAnimations().length)mpPosa(mpTirata.da)   // si riprende al volo, anche a metà corsa
 };
 // true = il gesto è nostro, e il browser non deve scorrere
 const muovi=(x,y,t)=>{
  const g=mpTirata;if(!g)return false;const dx=x-g.x,dy=y-g.y;
  if(!g.via){
   const ax=Math.abs(dx),ay=Math.abs(dy);
   if(Math.hypot(dx,dy)<(g.maniglia?8:10))return false;
   // Una diagonale fra le tappe non deve mai cambiare la data.
   if(g.fila&&ax>ay)g.via='libero';
   else if(ax>ay*1.35)g.via=g.cambia&&mpPuoCambiare()?'lato':'niente';
   else if(mpLargo()||g.lista&&mp.altezza===1||mp.altezza===2&&g.corpo&&(g.su>0||dy<0))g.via='libero';
   else if(!g.maniglia&&ay<ax*1.12)g.via='niente';
   else{g.via='alto';g.da=mpAltoVero();mpGesto=true;p.classList.add('tirato')}
   if(g.via==='libero'){mpTirata=null;return false}
  }
  passi.push([y,t,x]);while(passi.length>2&&t-passi[0][1]>90)passi.shift();
  if(!g.attesa)g.attesa=requestAnimationFrame(()=>{
   g.attesa=0;if(mpTirata!==g)return;
   const [yy,,xx]=passi.at(-1);
   if(g.via==='alto'){
    const [min,,max]=mpMisure.livelli;let a=g.da+g.y-yy;
    if(a>max)a=max+(a-max)*.18;if(a<min)a=min-(min-a)*.35;
    mpPosa(a);mpAccompagna(a)
   }else if(g.via==='lato'){const s=$('.mp-testa');s.style.transition='none';s.style.transform=`translate3d(${(xx-g.x)*.55}px,0,0)`;s.style.opacity=Math.max(.35,1-Math.abs(xx-g.x)/260)}
  });
  return true
 };
 const fine=(annullato,tempo)=>{
  const g=mpTirata;mpTirata=null;p.classList.remove('tirato');mpGesto=false;if(!g||!p.isConnected)return;
  if(!g.via){if(g.maniglia&&annullato)mpAltezza(mp.altezza,{insegui:false});return}
  cancelAnimationFrame(g.attesa);fermaClick=performance.now()+350;
  const [y1,t1,x1]=passi[0],[y2,t2,x2]=passi.at(-1),dt=Math.max(1,t2-t1),fermo=tempo-t2>100;
  if(g.via==='lato'){
   const v=fermo?0:(x2-x1)/dt,dx=x2-g.x,s=$('.mp-testa'),va=!annullato&&(Math.abs(dx)>74||Math.abs(v)>.5&&Math.abs(dx)>42);
   if(va){s.style.transition=s.style.transform=s.style.opacity='';mpCambiaScheda(-Math.sign(dx))}
   else{s.style.transition=reduced()?'none':'transform 200ms cubic-bezier(.22,.9,.32,1),opacity 200ms';s.style.transform='';s.style.opacity=''}
   return
  }
  if(g.via!=='alto')return;
  if(g.spostata&&mpMappa){mpDisegnaSegni();mpGuardaZona()}
  // Se si è in cima all’elenco, solo una tirata netta verso il basso lo riduce.
  if(annullato||Math.abs(y2-g.y)<(g.lista?66:14))return mpAltezza(mp.altezza,{insegui:false});
  const v=fermo?0:(y1-y2)/dt,a=mpAltoVero(),poi=a+v*190,l=mpMisure.livelli;
  let n=[0,1,2].sort((i,j)=>Math.abs(l[i]-poi)-Math.abs(l[j]-poi))[0];
  if(Math.abs(v)>.55&&n===mp.altezza)n=v>0?mp.altezza+1:mp.altezza-1;   // un colpo secco basta, anche corto
 // Tirata giù da tutto basso: la scheda si chiude
  if(!annullato&&!mp.altezza&&!n&&poi<l[0]-34&&(mp.scelto||mp.foglio)){mpVibra(6);mp.prima&&=({...mp.prima,altezza:0});mpAltezza(0,{insegui:false});return void mpTorna()}
  if(g.lista&&mp.altezza===2)n=Math.max(1,n);
  if(n!==mp.altezza)mpVibra(6);
  mpAltezza(n,{v:v*1.6})
 };
 p.addEventListener('touchstart',e=>{fermaClick=0;mpDito=performance.now();if(e.touches.length>1){if(mpTirata?.via)fine(true);mpTirata=null;return}inizio(e.touches[0].clientX,e.touches[0].clientY,e.target,e.timeStamp)},{passive:true});
 p.addEventListener('touchmove',e=>{mpDito=performance.now();if(muovi(e.touches[0].clientX,e.touches[0].clientY,e.timeStamp)&&e.cancelable)e.preventDefault()},{passive:false});
 p.addEventListener('touchend',e=>{mpDito=-1e4;fine(false,e.timeStamp)},{passive:true});p.addEventListener('touchcancel',()=>{mpDito=-1e4;fine(true)},{passive:true});
 // Col mouse, in una finestra stretta
 p.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button||mpLargo()||e.target.closest('.mp-giorni,.mp-fila'))return;
  inizio(e.clientX,e.clientY,e.target,e.timeStamp);
  const m=x=>{if(muovi(x.clientX,x.clientY,x.timeStamp))x.preventDefault()},f=ev=>{removeEventListener('blur',f);removeEventListener('pointermove',m);removeEventListener('pointerup',f);removeEventListener('pointercancel',f);fine(ev.type!=='pointerup',ev.timeStamp)};
  addEventListener('blur',f);addEventListener('pointermove',m);addEventListener('pointerup',f);addEventListener('pointercancel',f)
 });
 // Il tocco che chiude una tirata non deve premere quello che c'è sotto
 p.addEventListener('click',e=>{if(performance.now()<fermaClick&&e.isTrusted&&e.detail){e.stopPropagation();e.preventDefault()}},true);
 // Con la tastiera, o chi legge lo schermo: quello che ha il fuoco si deve vedere
 p.addEventListener('focusin',e=>{if(!mpLargo()&&mp.altezza<2&&e.target.matches(':focus-visible')&&e.target.closest('.mp-corpo')&&e.target.getBoundingClientRect().bottom>$('.mp').getBoundingClientRect().bottom)mpAltezza(2)});
 // Tornando sulla cartina con la tastiera il pannello tutto aperto la coprirebbe
 $('.mp').addEventListener('focusin',e=>{if(!mpLargo()&&mp.altezza===2&&e.target.matches(':focus-visible')&&e.target.closest('.maplibregl-map'))mpAltezza(1,{anima:false,insegui:false})
  // Un segnalino raggiunto col tasto Tab non resta sotto il pannello o fuori dalla cartina
  if(mpMappa&&e.target.matches(':is(.mp-segno,.mp-mezzo):focus-visible')){const c=mpMappa.getContainer().getBoundingClientRect(),r=e.target.getBoundingClientRect(),s=mpSpazio(),x=r.left+r.width/2-c.left,y=r.top+r.height/2-c.top;if(x<s.left||x>c.width-s.right||y<s.top||y>c.height-s.bottom)mpMappa.jumpTo({center:mpMappa.unproject([x-(s.left-s.right)/2,y-(s.top-s.bottom)/2])})}});
 $('.mp-maniglia').addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();mpAltezza(mp.altezza+(e.key==='ArrowUp'?1:-1))}})
}
// La stessa cosa di prima, scritta di nuovo: si cambia solo il pezzo che è diverso, e chi sta leggendo resta dov'è
const mpScritto=new WeakMap();
function mpScrivi(sel,html){
 const el=typeof sel==='string'?$(sel):sel;if(!el||mpScritto.get(el)===html)return false;
 mpScritto.set(el,html);tieniFuoco(()=>{el.innerHTML=html});return true
}

// ---- Sul computer: il pannello si allarga, si nasconde, e la cartina può prendersi tutto lo schermo
const MP_PAN=[340,560,400];   // il più stretto, il più largo, quello di partenza
let mpTuttoSchermo=false;
const mpPanLargo=()=>Math.round(Math.max(MP_PAN[0],Math.min(mpPreferenze().pan||MP_PAN[2],MP_PAN[1],mpFinestra[0]*.5)));
const mpSenzaPannello=()=>mpLargo()&&(!!mpPreferenze().nascosto||mpTuttoSchermo);
// Nascosto, il pannello torna da solo sopra alla cartina quando scegli un luogo
const mpPannelloSopra=()=>mpSenzaPannello()&&!!(mp.scelto||mp.foglio);
function mpDisponi(){
 const p=mpPagina;if(!p)return;const via=mpSenzaPannello(),l=mpPanLargo(),b=p.querySelector('.mp-linguetta'),e=p.querySelector('.mp-espandi');
 p.style.setProperty('--pan',l+'px');p.toggleAttribute('data-nascosto',via);p.toggleAttribute('data-sopra',mpPannelloSopra());p.toggleAttribute('data-piena',mpTuttoSchermo);
 p.querySelector('.mp-pannello').inert=via&&!mpPannelloSopra();
 const n=via?'Mostra il pannello':'Nascondi il pannello';if(b.title!==n){b.title=n;b.setAttribute('aria-label',n)}
 const m=mpTuttoSchermo?'Torna come prima':'Espandi la mappa';if(e.title!==m){e.title=m;e.setAttribute('aria-label',m);e.innerHTML=ico(mpTuttoSchermo?'X':'Maximize2',19)}
 p.querySelector('.mp-bordo').setAttribute('aria-valuenow',l)
}
const mpPannelloCambia=()=>{if(mpTuttoSchermo)return mpPiena(false);mpPreferisci({nascosto:+!mpPreferenze().nascosto});mpDisponi()};
function mpPiena(su){if(mpTuttoSchermo===su)return;mpTuttoSchermo=su;document.documentElement.toggleAttribute('data-mappa-piena',su);mpDisponi()}
// La maniglia tra il pannello e la cartina: si trascina, oppure frecce, Home, Fine e Invio. Due clic e torna com'era
function mpBordo(){
 const b=mpPagina.querySelector('.mp-bordo'),metti=n=>{mpPreferisci({pan:Math.round(Math.max(MP_PAN[0],Math.min(MP_PAN[1],n)))});mpDisponi()};
 b.addEventListener('pointerdown',e=>{
  if(e.button)return;e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('preso');
  const x0=e.clientX,l0=mpPanLargo();let n=l0,attesa=0;
  const m=x=>{n=Math.max(MP_PAN[0],Math.min(MP_PAN[1],mpFinestra[0]*.5,l0+x.clientX-x0));attesa||=requestAnimationFrame(()=>{attesa=0;mpPagina.style.setProperty('--pan',n+'px')})};
  const f=()=>{cancelAnimationFrame(attesa);b.classList.remove('preso');b.removeEventListener('pointermove',m);b.removeEventListener('pointerup',f);b.removeEventListener('pointercancel',f);if(n!==l0)metti(n)};
  b.addEventListener('pointermove',m);b.addEventListener('pointerup',f);b.addEventListener('pointercancel',f)
 });
 b.addEventListener('dblclick',()=>metti(MP_PAN[2]));
 b.addEventListener('keydown',e=>{
  const l=mpPanLargo(),q=e.shiftKey?64:16,n={ArrowLeft:l-q,ArrowRight:l+q,Home:MP_PAN[0],End:MP_PAN[1]}[e.key];
  if(n){e.preventDefault();metti(n)}else if(e.key==='Enter'){e.preventDefault();mpPannelloCambia()}
 })
}
// Esc chiude una cosa alla volta: la scheda, lo schermo intero
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||nav!=='map'||document.querySelector('dialog[open]')||e.target.closest?.('input,textarea,select'))return;
 if(mp.scelto||mp.foglio)mpTorna();else if(mp.cerca)void mpFai('mpindietro');else if(mpTuttoSchermo)mpPiena(false);else return;
 e.preventDefault()
})
