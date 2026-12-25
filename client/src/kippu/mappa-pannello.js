/* La mappa, 3 · Il pannello che si tira su e giù, e i gesti. Tre altezze: basso, a metà, tutto.
   Segue il dito mentre lo tiri; quando lo lasci va all'altezza più vicina a dove stava andando.
   Sul computer è una colonna ferma a sinistra e qui non si muove niente */
let mpTirata=null,mpMisure={h:0,livelli:[96,300,600]},mpGesto=false,mpDito=-1e4;   // mpDito: quando un dito ha toccato il pannello l'ultima volta
const mpEl=()=>$('.mp-pannello');
function mpMisura(){
 const p=mpEl(),h=$('.mp')?.clientHeight||0;if(!p||!h)return mpMisure;
 const testa=$('.mp-testa'),basso=Math.round(Math.min(h*.34,Math.max(h*.12,testa.offsetTop+testa.offsetHeight))),alto=Math.round(Math.min(h*.9,h-66));
 // Schermi bassi o caratteri grandi: a metà ci deve stare almeno qualcosa in più del titolo
 return mpMisure={h,livelli:[basso,Math.round(Math.min(alto-40,Math.max(h*.46,basso+(h<500?96:150)))),alto]}
}
const mpAltoPannello=()=>mpLargo()?0:mpMisure.livelli[mp.altezza];
const mpAltoVero=()=>{const m=getComputedStyle(mpEl()).transform;return mpMisure.livelli[2]-(m==='none'?0:new DOMMatrixReadOnly(m).m42)};
function mpPosa(alto,ms=0){
 const p=mpEl(),s=$('.mp-sopra'),y=mpMisure.livelli[2]-alto,curva=ms?`transform ${ms}ms cubic-bezier(.22,.9,.32,1)`:'none';
 p.style.transition=curva;p.style.transform=`translate3d(0,${y}px,0)`;
 // I pulsanti stanno appoggiati sopra al pannello; quando sale oltre la metà escono di scena
 const fuori=alto>mpMisure.livelli[1]+50;
 s.style.transition=ms?curva+',opacity 160ms':'opacity 160ms';s.style.transform=`translate3d(0,${-Math.min(alto,mpMisure.livelli[1]+50)}px,0)`;
 s.classList.toggle('via',fuori)
}
function mpAltezza(n,{v=0,anima=true,insegui=true}={}){
 const p=mpEl();if(!p)return;
 mp.altezza=Math.max(0,Math.min(2,n));
 const page=$('.mp');page.dataset.altezza=mp.altezza;
 const g=$('.mp-maniglia');g?.setAttribute('aria-label',['Apri il pannello','Allarga il pannello','Abbassa il pannello'][mp.altezza]);
 if(mpLargo()){p.style.transform=p.style.transition='';return}
 const da=mpMisura().h&&mpAltoVero(),a=mpMisure.livelli[mp.altezza];
 // Il tempo dipende dalla strada che resta e da quanto forte l'hai lanciato: sempre fra 220 e 350 ms
 const ms=anima&&!reduced()?Math.round(Math.max(220,Math.min(350,Math.abs(a-da)/Math.max(.9,Math.abs(v))))):0;
 mpPosa(a,ms);
 if(mp.altezza<2)$('.mp-corpo').scrollTop=0;
 if(insegui&&mp.altezza<2)mpTieniInVista(ms||0)
}
// ---- Il dito sul pannello. Prima si capisce dove va: di lato cambia luogo, su e giù muove il pannello, dentro l'elenco aperto scorre
function mpGesti(){
 const p=mpEl();let passi=[],fermaClick=0;
 const inizio=(x,y,bersaglio,t)=>{
  if(bersaglio.closest('input,textarea,select'))return;
  const corpo=bersaglio.closest('.mp-corpo');
  mpTirata={x,y,da:mpAltoVero(),via:'',corpo,su:corpo?corpo.scrollTop:0,fila:bersaglio.closest('.mp-fila,.mp-giorni')};passi=[[y,t,x]];
  if(!mpLargo()&&p.getAnimations().length&&!corpo)mpPosa(mpTirata.da)   // si riprende al volo, anche a metà corsa
 };
 // true = il gesto è nostro, e il browser non deve scorrere
 const muovi=(x,y,t)=>{
  const g=mpTirata;if(!g)return false;const dx=x-g.x,dy=y-g.y;
  if(!g.via){
   if(Math.hypot(dx,dy)<7)return false;
   if(Math.abs(dx)>Math.abs(dy)*1.25)g.via=g.fila?'libero':'lato';
   else if(mpLargo()||mp.altezza===2&&g.corpo&&(g.su>0||dy<0))g.via='libero';
   else{g.via='alto';g.y=y;g.da=mpAltoVero();mpGesto=true;p.classList.add('tirato')}
   if(g.via==='libero'){mpTirata=null;return false}
   if(g.via==='lato'&&!mpPuoCambiare()){g.via='niente'}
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
 const fine=annullato=>{
  const g=mpTirata;mpTirata=null;p.classList.remove('tirato');mpGesto=false;if(!g||!g.via)return;
  cancelAnimationFrame(g.attesa);fermaClick=performance.now()+60;
  const [y1,t1,x1]=passi[0],[y2,t2,x2]=passi.at(-1),dt=Math.max(1,t2-t1);
  if(g.via==='lato'){
   const v=(x2-x1)/dt,dx=x2-g.x,s=$('.mp-testa'),va=!annullato&&(Math.abs(dx)>70||Math.abs(v)>.45&&Math.abs(dx)>24);
   if(va){s.style.transition=s.style.transform=s.style.opacity='';mpCambiaScheda(-Math.sign(dx))}
   else{s.style.transition='transform 200ms cubic-bezier(.22,.9,.32,1),opacity 200ms';s.style.transform='';s.style.opacity=''}
   return
  }
  if(g.via!=='alto')return;
  const v=annullato?0:(y1-y2)/dt,a=mpAltoVero(),poi=a+v*190,l=mpMisure.livelli;
  let n=[0,1,2].sort((i,j)=>Math.abs(l[i]-poi)-Math.abs(l[j]-poi))[0];
  if(Math.abs(v)>.55&&n===mp.altezza)n=v>0?mp.altezza+1:mp.altezza-1;   // un colpo secco basta, anche corto
  if(n!==mp.altezza)mpVibra(6);
  mpAltezza(n,{v:v*1.6})
 };
 p.addEventListener('touchstart',e=>{mpDito=performance.now();if(e.touches.length>1){if(mpTirata?.via)fine(true);mpTirata=null;return}inizio(e.touches[0].clientX,e.touches[0].clientY,e.target,e.timeStamp)},{passive:true});
 p.addEventListener('touchmove',e=>{mpDito=performance.now();if(muovi(e.touches[0].clientX,e.touches[0].clientY,e.timeStamp)&&e.cancelable)e.preventDefault()},{passive:false});
 p.addEventListener('touchend',()=>{mpDito=-1e4;fine(false)},{passive:true});p.addEventListener('touchcancel',()=>{mpDito=-1e4;fine(true)},{passive:true});
 // Col mouse, in una finestra stretta
 p.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button||mpLargo())return;
  inizio(e.clientX,e.clientY,e.target,e.timeStamp);
  const m=x=>{if(muovi(x.clientX,x.clientY,x.timeStamp))x.preventDefault()},f=()=>{removeEventListener('pointermove',m);removeEventListener('pointerup',f);removeEventListener('pointercancel',f);fine(false)};
  addEventListener('pointermove',m);addEventListener('pointerup',f);addEventListener('pointercancel',f)
 });
 // Il tocco che chiude una tirata non deve premere quello che c'è sotto
 p.addEventListener('click',e=>{if(performance.now()<fermaClick&&e.isTrusted&&e.detail){e.stopPropagation();e.preventDefault()}},true);
 // Con la tastiera, o chi legge lo schermo: quello che ha il fuoco si deve vedere
 p.addEventListener('focusin',e=>{if(!mpLargo()&&mp.altezza<2&&e.target.matches(':focus-visible')&&e.target.closest('.mp-corpo')&&e.target.getBoundingClientRect().bottom>$('.mp').getBoundingClientRect().bottom)mpAltezza(2)});
 $('.mp-maniglia').addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();mpAltezza(mp.altezza+(e.key==='ArrowUp'?1:-1))}})
}
// La stessa cosa di prima, scritta di nuovo: si cambia solo il pezzo che è diverso, e chi sta leggendo resta dov'è
const mpScritto=new WeakMap();
function mpScrivi(sel,html){
 const el=typeof sel==='string'?$(sel):sel;if(!el||mpScritto.get(el)===html)return false;
 mpScritto.set(el,html);tieniFuoco(()=>{el.innerHTML=html});return true
}
