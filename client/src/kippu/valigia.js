/* La valigia: disegni, regole e pagina. Usa le funzioni di kippu.js (T, clean, plus, ico…), che le chiama solo dopo essersi caricato.
   Nel database non c'è niente di nuovo: dove va un oggetto, i consigli scartati e le spunte "a testa" stanno in T.resolved, con chiavi "val-…" */

// ---- I disegni, tutti in un quadrato 48×48, con i colori di quelli del menu Aggiungi
const DISEGNI={
 maglia:'<path fill="#ee5426" d="M16 8 6 14l4 9 5-2v19h18V21l5 2 4-9-10-6c-1 4-4 5-8 5s-7-1-8-5z"/>',
 calze:'<path fill="#f3dfb8" d="M18 6h13v19l-9 14c-3 4-12 2-11-4 0-3 7-6 7-10z"/><path fill="none" d="M18 12h13M13 30l9 8"/>',
 pantaloni:'<path fill="#b7c8bf" d="M13 6h22l4 36H28l-4-22-4 22H9z"/><path fill="none" d="M13 12h22"/>',
 scarpe:'<path fill="#b7c8bf" d="M6 16h10l4 6 14 5c6 2 8 4 8 8H6z"/><path fill="#fffefa" d="M6 34h36v5H6z"/><path fill="none" d="m21 22-3 4M26 24l-3 4"/>',
 ombrello:'<path fill="#ee5426" d="M5 25a19 17 0 0 1 38 0c-4-4-8-4-12 0-4-4-10-4-14 0-4-4-8-4-12 0z"/><path fill="none" d="M24 25v14c0 5-7 5-7 0M24 8V5"/>',
 crema:'<path fill="#f3dfb8" d="M14 6h20l-2 28H16z"/><path fill="#fffefa" d="M17 34h14v8H17z"/><circle cx="24" cy="19" r="5" fill="#ee5426"/>',
 cappello:'<ellipse cx="24" cy="32" rx="20" ry="7" fill="#f3dfb8"/><path fill="#f3dfb8" d="M13 31c0-14 4-20 11-20s11 6 11 20c-6 3-16 3-22 0z"/><path fill="none" stroke="#ee5426" stroke-width="3" d="M13 28c7 3 15 3 22 0"/>',
 occhiali:'<path fill="none" d="M4 20h40M20 24c2-3 6-3 8 0"/><path fill="#202321" d="M5 20h15c1 9-2 13-7 13s-8-4-8-13zM28 20h15c0 9-3 13-8 13s-8-4-7-13z"/>',
 passaporto:'<rect x="11" y="5" width="26" height="38" rx="3" fill="#202321"/><g fill="none" stroke="#f3dfb8"><circle cx="24" cy="20" r="7"/><path d="M17 20h14M24 13c-4 4-4 10 0 14 4-4 4-10 0-14M18 34h12"/></g>',
 foglio:'<path fill="#fffefa" d="M11 5h18l8 8v30H11z"/><path fill="#f3e6d3" d="M29 5v8h8z"/><path fill="none" d="M17 21h14M17 27h14M17 33h8"/>',
 scudo:'<path fill="#e3ebe4" d="m24 5 16 6v12c0 10-7 17-16 20-9-3-16-10-16-20V11z"/><path fill="none" stroke-width="3" d="m17 24 5 5 10-11"/>',
 carta:'<rect x="5" y="11" width="38" height="26" rx="4" fill="#b7c8bf"/><path stroke-width="5" d="M6 19h36"/><path stroke="#fffefa" d="M11 30h9"/>',
 soldi:'<rect x="5" y="13" width="38" height="22" rx="2" fill="#e3ebe4"/><circle cx="24" cy="24" r="6" fill="#fffefa"/><path d="M10 24h2M36 24h2"/>',
 presa:'<path stroke-width="3" d="M18 17V6M30 17V6M24 37v6"/><path fill="#fffefa" d="M12 17h24v8a12 12 0 0 1-24 0z"/><path stroke="#ee5426" stroke-width="3" d="M19 24h10"/>',
 batteria:'<path fill="none" d="M19 9V5h10v4"/><rect x="13" y="9" width="22" height="34" rx="4" fill="#202321"/><path fill="#f3dfb8" stroke="none" d="m26 14-9 14h6l-2 10 10-14h-6z"/>',
 cavo:'<path fill="none" stroke-width="3" d="M15 16v12a8 8 0 0 0 16 0v-6a5 5 0 0 1 10 0v20"/><rect x="9" y="8" width="12" height="11" rx="2" fill="#fffefa"/><path d="M12 8V4M18 8V4"/>',
 cuffie:'<path fill="none" stroke-width="3" d="M9 28v-4a15 15 0 0 1 30 0v4"/><rect x="5" y="26" width="9" height="15" rx="4" fill="#ee5426"/><rect x="34" y="26" width="9" height="15" rx="4" fill="#ee5426"/>',
 telefono:'<rect x="13" y="4" width="22" height="40" rx="4" fill="#202321"/><path fill="#e3ebe4" d="M16 9h16v27H16z"/><path stroke="#fffefa" d="M22 40h4"/>',
 cura:'<path fill="none" d="M17 14V8h14v6"/><rect x="6" y="14" width="36" height="27" rx="4" fill="#fffefa"/><path stroke="#ee5426" stroke-width="5" d="M24 20v15M16.500 27.500h15"/>',
 beauty:'<path fill="none" d="M7 20c2-10 32-10 34 0"/><path fill="#f7c9bb" d="M7 20h34l-3 21H10z"/><path d="M7 20h34M21 26h6"/>',
 giacca:'<path fill="#b7c8bf" d="m17 6-9 6-3 24h7l1-12v18h22V24l1 12h7l-3-24-9-6-7 5z"/><path fill="none" d="M24 11v31M17 31h3M28 31h3"/>',
 felpa:'<path fill="#b7c8bf" d="m17 7-9 6-3 23h7l1-11v17h22V25l1 11h7l-3-23-9-6c-2 6-12 6-14 0z"/><path fill="none" d="M18 30h12l3 8H15z"/>',
 costume:'<path fill="#b7c8bf" d="M9 9h30l4 29H28l-4-15-4 15H5z"/><path fill="none" stroke="#fffefa" d="M9 15h30"/>',
 telo:'<rect x="10" y="6" width="28" height="36" rx="3" fill="#fffefa"/><path stroke="#b7c8bf" stroke-width="4" d="M12 14h24M12 34h24"/>',
 spray:'<rect x="15" y="18" width="18" height="25" rx="4" fill="#e3ebe4"/><path fill="#fffefa" d="M19 18v-7h10v7z"/><path d="M34 8h4M34 12h5M33 4h4"/>',
 zaino:'<path fill="none" d="M19 8V4h10v4"/><path fill="#ee5426" d="M10 20a14 14 0 0 1 28 0v19a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z"/><rect x="15" y="27" width="18" height="11" rx="2" fill="#fffefa"/>',
 guanti:'<path fill="#ee5426" d="M15 42V27l-6-7c-2-4 3-6 6-3l3 4V11c0-9 17-9 17 2v29z"/><path d="M15 35h20"/>',
 computer:'<rect x="9" y="10" width="30" height="21" rx="3" fill="#e3ebe4"/><path fill="#fffefa" d="M4 31h40l-3 7H7z"/>',
 foto:'<path fill="#202321" d="M5 14h10l3-5h12l3 5h10v25H5z"/><circle cx="24" cy="26" r="8" fill="#e3ebe4"/>',
 orsetto:'<circle cx="13" cy="13" r="6" fill="#ead4b0"/><circle cx="35" cy="13" r="6" fill="#ead4b0"/><circle cx="24" cy="26" r="16" fill="#ead4b0"/><path stroke-width="4" d="M18 24v.1M30 24v.1"/><path fill="none" d="M20 32c2 2 6 2 8 0"/>',
 tenda:'<path fill="#b7c8bf" d="M24 8 4 40h40z"/><path fill="#fffefa" d="m24 20-9 20h18z"/>',
 biglietto:'<path fill="#f3dfb8" d="M5 14h38v7a4 4 0 0 0 0 7v7H5v-7a4 4 0 0 0 0-7z"/><path stroke-dasharray="3 3" d="M31 15v19"/><path d="M12 21h12M12 27h8"/>',
 auto:'<path fill="#ee5426" d="m6 25 5-11c1-2 2-3 4-3h18c2 0 3 1 4 3l5 11v11H6z"/><path fill="#e3ebe4" d="m12 23 3-7h18l3 7z"/><circle cx="14" cy="36" r="5" fill="#202321"/><circle cx="34" cy="36" r="5" fill="#202321"/>',
 casa:'<path fill="#f3e6d3" d="M6 22 24 7l18 15v20H6z"/><path fill="#ee5426" d="M20 28h9v14h-9z"/>',
 borsa:'<path fill="none" d="M18 13V7h12v6"/><rect x="6" y="13" width="36" height="28" rx="4" fill="#f3e6d3"/><path fill="none" d="M6 24h36M20 24v5h8v-5"/>'
};
const disegno=k=>`<svg class="dis" viewBox="0 0 48 48" aria-hidden="true">${DISEGNI[k]||DISEGNI.borsa}</svg>`;

// ---- Quello che Kippu sa del viaggio
const PRESE={'Asia/Tokyo':'A','Asia/Taipei':'A','America/New_York':'A','America/Los_Angeles':'A','America/Chicago':'A','Europe/London':'G','Asia/Hong_Kong':'G','Asia/Singapore':'G','Asia/Dubai':'G','Asia/Qatar':'G','Europe/Zurich':'J','Australia/Sydney':'I','Asia/Shanghai':'A'};
let meteo=[],meteoChiave='',meteoQuando=0,ricordi=[],ricordiDi='',senzaMeteo=false;
// Pioggia prevista e pioggia dell'anno scorso si contano a parte: insieme non vogliono dire niente
const piovosi=vero=>meteo.filter(g=>g.vero===vero&&g.pioggia>=3).length;
const conosco=()=>unaVolta('conosco',guardaViaggio);
function guardaViaggio(){
 const zone=[...new Set([...T.stops.map(s=>s.city),T.name].map(l=>fusoDi(l)).filter(Boolean))],voli=T.books.filter(b=>b.type==='flight').sort((a,b)=>a.date.localeCompare(b.date));
 const giorni=diff(T.start,T.end)+1,caldi=meteo.map(g=>g.max),freddi=meteo.map(g=>g.min),testo=clean(T.activities.map(a=>a.name+' '+(a.place||'')).join(' '));
 const presa=zone.find(z=>PRESE[z]);
 return {giorni,lavatrici:Math.ceil(giorni/7)-1,cambi:Math.min(giorni+1,7),voli,testo,
  giappone:zone.includes('Asia/Tokyo'),usa:zone.some(z=>/^America\/(New|Los|Chi)/.test(z)),londra:zone.includes('Europe/London'),
  fuori:zone.some(z=>!z.startsWith('Europe/')||/London|Istanbul/.test(z)),estero:zone.some(z=>z!=='Europe/Rome'),
  presa:presa&&PRESE[presa],valuta:zone.map(z=>VALUTAFUSO[z]).find(Boolean),auto:T.books.find(b=>b.type==='car'),
  max:caldi.length?Math.max(...caldi):null,min:freddi.length?Math.min(...freddi):null,piove:piovosi(true),pioveva:piovosi(false),previsti:meteo.filter(g=>g.vero).length,
  mare:/spiaggi|\bmare\b|piscin|snorkel|nuot/.test(testo)}
}

/* ---- Le regole. re: come riconosco la voce · d: dove va · g: disegno · n: come si chiama · base: serve in ogni viaggio · se: serve per questo motivo
   p: ognuno ha la sua · uno: ne basta una per tutti · gg: giorni prima della partenza · fatto: perché risulta già a posto
   Vince la prima che riconosce il testo: le più precise stanno in alto. */
const REGOLE=[
 {k:'scadenza',re:/passaport.*(scad|valid)|(scad|rinnov).*passaport/,d:'prima',g:'passaporto',n:'Controlla la scadenza del passaporto',gg:90,se:c=>c.fuori&&'Rinnovarlo può richiedere settimane'},
 {k:'copie',re:/copie|fotocopi/,d:'prima',g:'foglio',n:'Copie digitali dei documenti',gg:7,se:c=>c.fuori&&'Se perdi gli originali le hai sul telefono'},
 {k:'visto',re:/\bvisto\b|requisiti di ingresso|visit japan|\besta\b|\beta\b/,d:'prima',g:'foglio',n:c=>c.giappone?'Registrazione su Visit Japan Web':c.usa?'Autorizzazione ESTA':'Autorizzazione ETA',gg:21,se:c=>c.giappone?'Dogana e immigrazione più veloci':(c.usa||c.londra)&&'Serve per entrare nel Paese'},
 {k:'documento',re:/passaport|carta d.identita/,d:'mano',g:'passaporto',n:c=>c.fuori?'Passaporto':'Carta d’identità',base:1,p:1,nota:()=>'Senza non si parte'},
 {k:'assicurazione',re:/assicura|polizza/,d:'prima',g:'scudo',n:'Assicurazione sanitaria di viaggio',gg:30,se:c=>c.fuori&&'Fuori dall’Europa le cure si pagano',fatto:()=>T.docs.some(x=>/assicura|polizz/.test(clean(x.name+' '+x.filename)))&&'La polizza è nei Documenti'},
 {k:'farnesina',re:/farnesina|dove siamo nel mondo/,d:'prima',g:'foglio',n:'Registrazione su «Dove siamo nel mondo»',gg:10,se:c=>c.fuori&&'In emergenza la Farnesina sa dove sei'},
 {k:'esim',re:/\be-?sim\b|wi-?fi/,d:'prima',g:'telefono',n:'eSIM per internet',gg:5,se:c=>c.fuori&&'Internet appena atterri'},
 {k:'banca',re:/\bbanca\b|limiti di spesa/,d:'prima',g:'carta',n:'Controlla i limiti della carta',gg:14,se:c=>c.fuori&&'Così non si blocca all’estero'},
 {k:'voli',re:/prenot\w* (i )?vol[oi]|biglietti aerei/,d:'prima',g:'biglietto',n:'Prenota i voli',gg:120,fatto:c=>{const v=c.voli.filter(isBooked);return v.length>0&&v.length===c.voli.length&&'I biglietti sono in Kippu'}},
 {k:'alloggi',re:/prenot\w* (gli |l.)?(allogg|hotel$)/,d:'prima',g:'biglietto',n:'Prenota gli alloggi',gg:90,fatto:()=>{const s=T.stops.filter(s=>s.start<s.end);return s.length>0&&s.every(s=>K.tempo.notti(s.start,s.end,T.books).every(n=>['confermata','doppia'].includes(n.stato)))&&'Ogni notte ha il suo hotel'}},
 {k:'noleggio',re:/prenot\w* (l.)?auto\b/,d:'prima',g:'auto',n:'Prenota l’auto',gg:60,fatto:()=>T.books.some(b=>b.type==='car'&&isBooked(b))&&'L’auto è in Kippu'},
 {k:'patente',re:/patente/,d:'prima',g:'auto',n:c=>c.fuori?'Patente internazionale':'Patente',gg:45,lega:'Non hai più un’auto in programma',se:c=>c.auto&&'Hai un’auto in programma'},
 {k:'checkin',re:/check-?in online/,d:'prima',g:'biglietto',n:'Check-in online',gg:2,lega:'Non hai più voli in programma',se:c=>c.voli.length&&'Per il volo '+(c.voli[0].number||'di andata')},
 {k:'mappe',re:/mappe offline|traduttore/,d:'prima',g:'telefono',n:'Scarica mappe e traduttore offline',gg:3,se:c=>c.fuori&&'Funzionano anche senza rete'},
 {k:'trasporti',re:/suica|icoca/,d:'prima',g:'telefono',n:'Carta Suica o ICOCA sul telefono',gg:3,se:c=>c.giappone&&'Per metro e treni senza biglietto'},
 {k:'casa',re:/\bcasa\b|piante|animali|frigo/,d:'prima',g:'casa',n:'Casa: gas, frigo, piante',gg:1,base:1},
 {k:'batteria',re:/power ?bank/,d:'mano',g:'batteria',n:'Power bank',base:1,uno:1,nota:c=>c.voli.length?'In stiva è vietato':''},
 {k:'cavo',re:/caricat|\bcav[oi]\b/,d:'mano',g:'cavo',n:'Caricatore e cavi',base:1,p:1},
 {k:'farmaci',re:/farmac|medicin/,d:'mano',g:'cura',n:'Farmaci personali',base:1,p:1,nota:c=>c.giappone?'Controlla quelli ammessi in Giappone':''},
 {k:'contanti',re:/contanti|\bsoldi\b/,d:'mano',g:'soldi',n:'Un po’ di contanti',uno:1,se:c=>c.valuta&&'Lì si paga in '+new Intl.DisplayNames('it',{type:'currency'}).of(c.valuta).toLowerCase()},
 {k:'carta',re:/\bcarta (senza|di credito|di debito)|bancomat/,d:'mano',g:'carta',n:'Carta di credito',base:1,p:1},
 {k:'cuffie',re:/cuffi|auricolar/,d:'mano',g:'cuffie',n:'Cuffie',p:1,se:c=>c.voli.length&&'Per il volo'},
 {k:'felpa',re:/felpa|maglion/,d:'mano',g:'felpa',n:'Felpa',p:1,se:c=>c.voli.length?'In aereo fa freddo':c.min!=null&&c.min<17&&'Di sera si scende a '+c.min+'°'},
 {k:'presa',re:/adattator|\bpres[ae]\b/,d:'stiva',g:'presa',n:c=>'Adattatore prese tipo '+(c.presa||'universale'),uno:1,se:c=>c.presa&&'Lì le prese sono diverse'},
 {k:'maglie',re:/magliett|t-?shirt|abbigliamento|camici/,d:'stiva',g:'maglia',n:c=>c.cambi+' magliette',base:1,p:1,nota:c=>c.lavatrici>0?'Per '+c.giorni+' giorni, con '+c.lavatrici+(c.lavatrici===1?' lavatrice':' lavatrici'):'Una al giorno più una di scorta'},
 {k:'intimo',re:/\bintimo\b|mutand/,d:'stiva',g:'calze',n:c=>'Intimo per '+c.cambi+' giorni',base:1,p:1},
 {k:'calze',re:/calz(in|e)/,d:'stiva',g:'calze',n:c=>c.cambi+' paia di calzini',base:1,p:1,nota:c=>c.giappone?'Senza buchi: nei templi si tolgono le scarpe':''},
 {k:'pantaloni',re:/pantalon|jeans|gonn/,d:'stiva',g:'pantaloni',n:c=>Math.max(1,Math.ceil(c.cambi/2.5))+' pantaloni o gonne',base:1,p:1},
 {k:'scarpe',re:/\bscarp[ae]\b/,d:'stiva',g:'scarpe',n:'Scarpe comode',base:1,p:1},
 {k:'beauty',re:/beauty|spazzolin|igiene/,d:'stiva',g:'beauty',n:'Beauty case',base:1,p:1,nota:c=>c.voli.length?'In cabina: flaconi fino a 100 ml':''},
 {k:'crema',re:/crema solare/,d:'stiva',g:'crema',n:'Crema solare',uno:1,se:c=>c.max>=27&&'Si arriva a '+c.max+'°'},
 {k:'cappello',re:/cappell/,d:'stiva',g:'cappello',n:'Cappello per il sole',p:1,se:c=>c.max>=30&&'Si arriva a '+c.max+'°'},
 {k:'occhiali',re:/occhiali/,d:'mano',g:'occhiali',n:'Occhiali da sole',p:1,se:c=>c.max>=25&&'Si arriva a '+c.max+'°'},
 {k:'ombrello',re:/ombrell|k-?way/,d:'stiva',g:'ombrello',n:'Ombrello pieghevole',uno:1,se:c=>c.piove?'Pioggia prevista in '+c.piove+(c.piove===1?' giorno':' giorni')+' su '+c.previsti:c.pioveva>1&&'L’anno scorso '+c.pioveva+' giorni di pioggia su '+(meteo.length-c.previsti)},
 {k:'giacca',re:/giacc|piumin|cappott/,d:'stiva',g:'giacca',n:c=>c.min<5?'Giacca pesante':'Giacca leggera',p:1,se:c=>c.min!=null&&c.min<14&&'Si scende a '+c.min+'°'},
 {k:'guanti',re:/guant|sciarp/,d:'stiva',g:'guanti',n:'Guanti e sciarpa',p:1,se:c=>c.min!=null&&c.min<3&&'Si scende a '+c.min+'°'},
 {k:'insetti',re:/repellent|zanzar/,d:'stiva',g:'spray',n:'Repellente per insetti',uno:1,se:c=>c.max>=30&&c.min>=18&&'Caldo anche di notte: zanzare'},
 {k:'sali',re:/sali minerali/,d:'stiva',g:'cura',n:'Sali minerali',uno:1,se:c=>c.max>=34&&'Si arriva a '+c.max+'°'},
 {k:'soccorso',re:/soccorso|cerott|kit da viaggio/,d:'stiva',g:'cura',n:'Kit di primo soccorso',uno:1,se:c=>c.giorni>5&&'Per un viaggio di '+c.giorni+' giorni'},
 {k:'costume',re:/costume|bikini/,d:'stiva',g:'costume',n:'Costume da bagno',p:1,se:c=>c.mare&&'Hai il mare o la piscina in programma'},
 {k:'telo',re:/asciugaman|\btelo\b/,d:'stiva',g:'telo',n:c=>c.giappone?'Asciugamano piccolo':'Telo mare',p:1,se:c=>c.giappone?'Nei bagni pubblici spesso manca':c.mare&&'Hai il mare o la piscina in programma'},
 {k:'rifiuti',re:/rifiut/,d:'mano',g:'borsa',n:'Sacchetto per i rifiuti',uno:1,se:c=>c.giappone&&'In giro ci sono pochi cestini'},
 {k:'zaino',re:/zain/,d:'mano',g:'zaino',n:'Zaino per il giorno',base:1,p:1},
 {k:'foto',re:/fotocamera|macchina fotografica/,d:'mano',g:'foto',n:'Macchina fotografica'},
 {k:'computer',re:/\bcomputer\b|portatile/,d:'mano',g:'computer',n:'Computer'},
 {k:'bimbi',re:/pannolin|gioc|pupazz|orsett/,d:'mano',g:'orsetto',n:'Gioco preferito'},
 {k:'tenda',re:/\btenda\b|sacco a pelo/,d:'stiva',g:'tenda',n:'Tenda'}
];
// Gruppi già pronti
const PRONTI={
 Mare:['costume',['Costume da bagno','Telo mare','Ciabatte','Crema solare','Borsa impermeabile']],
 Montagna:['zaino',['Scarponi','Borraccia','Giacca antivento','Calze da trekking','Torcia frontale']],
 Neve:['guanti',['Giacca da neve','Guanti e sciarpa','Maglia termica','Occhiali da neve','Burro cacao']],
 Bambini:['orsetto',['Pannolini e salviette','Gioco preferito','Merende per il viaggio','Cambio in più','Medicine dei bambini']],
 Lavoro:['computer',['Computer','Caricatore del computer','Camicia','Biglietti da visita']],
 Campeggio:['tenda',['Tenda','Sacco a pelo','Torcia','Coltellino (solo in stiva)']]
};
const POSTI={mano:['Backpack','Bagaglio a mano'],stiva:['Luggage','In valigia'],prima:['Clock3','Da fare prima']};

// Il server accetta chiavi fino a 60 caratteri, e 28 li prende l'account: i nomi lunghi diventano inizio + numero
// «傘» e «財布» non hanno lettere latine: senza il numero sarebbero la stessa chiave
const slugVecchio=n=>{const s=clean(n).replace(/[^a-z0-9]+/g,'-');return s.length>24?s.slice(0,16)+'-'+seed(s).toString(36):s};
const slugV=n=>/\p{L}/u.test(clean(n).replace(/[a-z]/g,''))?clean(n).replace(/[^a-z0-9]+/g,'-').slice(0,16)+'-'+seed(clean(n)).toString(36):slugVecchio(n);
/* Le spunte di una cosa stanno sotto il suo id, non sotto il nome: due «Torcia» sono due cose, e cambiando nome la spunta resta.
   val-o: dove va · val-f: "no, non è fatta" · val-t: la mia, di quelle a testa · val-r: rimessa in valigia al ritorno (val-r-0 = una per tutti).
   Quelle di prima erano sotto il nome: valgono ancora finché una sola voce ha quel nome */
const vecchiaV=(x,tipo)=>{const s=slugVecchio(x.name);return {o:'val-d-'+s,f:'val-m-'+s,t:'val-t-'+(T.people[0]?.uid||'io')+'-'+s,r:'val-r-'+s}[tipo]};
const chiaveV=(x,tipo)=>'val-'+tipo+'-'+(tipo==='t'||tipo==='r'?(tipo==='t'||aTesta(x)?T.people[0]?.id||0:0)+'-':'')+x.id;
// Chi porta un certo nome: durante il disegno si conta una volta sola, non una per ogni coppia di cose
const perNome=()=>unaVolta('perNome',()=>{const m=new Map();for(const y of T.pack){const k=slugVecchio(y.name);m.set(k,[...m.get(k)||[],y.id])}return m});
const unica=x=>(perNome().get(slugVecchio(x.name))||[]).every(id=>id===x.id);
const segnoV=(x,tipo)=>T.resolved[chiaveV(x,tipo)]||(unica(x)?T.resolved[vecchiaV(x,tipo)]:undefined);
function segnaV(x,tipo,v){
 if(unica(x))delete T.resolved[vecchiaV(x,tipo)];
 if(v)T.resolved[chiaveV(x,tipo)]=v;else delete T.resolved[chiaveV(x,tipo)]
}
const spunteDubbie=()=>T.pack.some(x=>!unica(x)&&T.resolved[vecchiaV(x,'r')]);
const scordaV=x=>{for(const t of 'oftr')segnaV(x,t)};
const regola=n=>{const t=clean(n);return REGOLE.find(r=>r.re.test(t))};
const parole=t=>new Set(clean(t).split(/[^a-z0-9]+/).filter(p=>p.length>2&&!/^(del|dei|per|con|che|una|uno|prenot|bigliett|italian|giorn|tramonto|pranzo|cena|hotel)/.test(p)));
const inComune=(a,b)=>{const p=parole(a);let n=0;for(const x of parole(b))if(p.has(x))n++;return n};
const COMPITO=/^(prenot|verific|registr|avvis|controll|decid|organizz|inser|iscriv|ripass|scaric|compr|rinnov|chied|pag|stamp|ritir|ritorno)|bigliett|prenotazion|\btour\b|\bonline\b|sorteggio|\bapp\b/;
// Dove va: quello che hai scelto tu, poi la regola, poi "è una cosa da fare?"
const paroleAttivita=()=>unaVolta('paroleAttivita',()=>T.activities.map(a=>parole(a.name)));
const doveVa=x=>unaVolta('va'+x.id,()=>decidiDove(x));
function decidiDove(x){
 const mie=parole(x.name);
 return segnoV(x,'o')||regola(x.name)?.d||(COMPITO.test(clean(x.name))||paroleAttivita().some(a=>[...mie].filter(p=>a.has(p)).length>1)?'prima':'stiva')
}
const MESI=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
// La data scritta in una voce. Senza anno vale l'ultima prima della fine del viaggio. iso null = quel giorno non esiste ("31 febbraio")
function dataScritta(x){
 const m=clean(x.name).match(new RegExp('\\b(?:(\\d{1,2}) )?('+MESI.join('|')+')\\b(?: (\\d{4})\\b)?'));if(!m)return null;
 const mese=MESI.indexOf(m[2])+1,di=a=>K.tempo.giornoVero(a,mese,m[1]?+m[1]:new Date(Date.UTC(a,mese,0)).getUTCDate()),fine=+T.end.slice(0,4);
 if(m[3])return {iso:di(+m[3]),testo:m[0]};
 const dopo=String(mese).padStart(2,'0')+'-'+(m[1]||'01').padStart(2,'0')>T.end.slice(5);
 return {iso:di(dopo?fine-1:fine),testo:m[0]}
}
// Entro quando: la data scritta nel testo ("il 10 maggio"), se viene prima della partenza, o quella della regola
function scadenza(x){
 const d=dataScritta(x);if(d?.iso&&d.iso<T.start)return d.iso;
 const gg=regola(x.name)?.gg;return gg?plus(T.start,-gg):''
}
const aTesta=x=>x.who==null&&presenti().length>1&&!!regola(x.name)?.p;
// Perché risulta fatta senza che nessuno l'abbia spuntata; '' se non lo è
function daSola(x,c){
 if(x.done||segnoV(x,'f'))return '';
 const r=regola(x.name);if(r?.fatto)return r.fatto(c||conosco())||'';
 return doveVa(x)==='prima'&&T.books.some(b=>b.type==='other'&&isBooked(b)&&inComune(b.name,x.name)>1)?'Il biglietto è in Kippu':''
}
const pronta=(x,c)=>x.done||(aTesta(x)&&!!segnoV(x,'t'))||!!daSola(x,c);
const packCount=()=>{const c=conosco();return T.pack.filter(x=>pronta(x,c)).length};
// La cosa da fare più urgente, per la Panoramica
function urgente(){
 const c=conosco(),entro=plus(oggiQui(),14);
 return T.pack.filter(x=>doveVa(x)==='prima'&&!pronta(x,c)).map(x=>[scadenza(x),x]).filter(([d])=>d&&d<=entro).sort((a,b)=>a[0].localeCompare(b[0]))[0]?.[1]
}
const nomeRegola=(r,c)=>typeof r.n==='function'?r.n(c):r.n;
function consigli(c=conosco()){
 const ho=T.pack.map(x=>clean(x.name)),dentro=T.pack.filter(x=>doveVa(x)!=='prima').map(x=>clean(x.name)),scartato=n=>T.resolved['val-n-'+slugV(n)];
 const mie=REGOLE.filter(r=>(r.base||r.se?.(c))&&!T.resolved['val-n-'+r.k]&&!(r.d==='prima'?ho:dentro).some(n=>r.re.test(n))).map(r=>({k:r.k,nome:nomeRegola(r,c),perche:(p=>/°|^Caldo/.test(p)?p+(c.previsti===meteo.length?' (previsioni)':' (stima dagli anni scorsi)'):p)(r.se?.(c)||r.nota?.(c)||'Serve in ogni viaggio'),g:r.g,d:r.d,uno:r.uno,certo:!!r.se}));
 // Aggiunte per una prenotazione che poi è sparita: propongo di toglierle, non le tolgo da solo
 const via=REGOLE.filter(r=>r.lega&&T.resolved['val-c-'+r.k]&&!r.se(c)).flatMap(r=>T.pack.filter(x=>!x.done&&regola(x.name)===r).map(x=>({k:r.k,togli:x.id,nome:x.name,perche:r.lega,g:r.g,d:doveVa(x)})));
 const viste=new Set(ho);
 const vecchie=ricordi.filter(([n])=>{const t=clean(n);if(viste.has(t)||regola(n)||COMPITO.test(t)||scartato(n))return false;viste.add(t);return true}).slice(0,4).map(([n,v])=>({k:slugV(n),nome:n,perche:'L’avevi portato in '+v,g:'borsa',d:'stiva'}));
 return [...via,...mie.sort((a,b)=>b.certo-a.certo),...vecchie]
}
// Le cose che bastano in una le divido tra chi viaggia, a chi ne ha di meno
function aChi(uno){
 if(!uno)return presenti().length>1?null:0;
 return presenti().map(i=>[T.pack.filter(x=>x.who===i).length,i]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])[0][1]
}
const metti=(nome,d,uno)=>{
 const x={id:uid(),name:nome,cat:'Vestiario e altro',done:false,who:aChi(uno)},r=regola(nome);
 if(r?.lega&&r.se(conosco()))T.resolved['val-c-'+r.k]='1';
 T.pack.push(x);
 if(doveVa(x)!==d)segnaV(x,'o',d)
};

// ---- Il meteo delle tappe: le previsioni vere se mancano due settimane, se no gli stessi giorni dell'ultimo anno disponibile
async function arricchisci(){
 const tappe=T.stops.map(s=>[s,stopXY(s)]).filter(([,p])=>validXY(p)).slice(0,20),chiave=JSON.stringify([T.id,T.start,T.end,tappe.map(([s,p])=>[s.start,s.end,p])]),io=T.id;
 const viaggi=state.trips.filter(t=>t.id!==T.id&&t.end<oggiQui()).sort((a,b)=>b.end.localeCompare(a.end)).slice(0,3);
 const aggiorna=()=>{if(T.id!==io)return;if(nav==='bag')ridisegnaValigia();else if(nav==='plan'&&!modal.open&&avvisoPioggia(day)&&!$('.dayAgenda .avviso[data-do$=pioggia]'))aggiornaGiorno()};
 if(ricordiDi!==T.id){
  ricordiDi=T.id;ricordi=[];
  Promise.all(viaggi.map(async t=>(await K.valigia(t.id)).map(v=>[v.text,t.name]))).then(l=>{if(T.id!==io)return;ricordi=l.flat();if(ricordi.length)aggiorna()}).catch(()=>{})
 }
 if(chiave===meteoChiave||!tappe.length)return;
 meteoChiave=chiave;meteo=[];senzaMeteo=false;
 const oggi=oggiQui();let indietro=0;
 const sposta=(d,n)=>{const s=(+d.slice(0,4)-n)+d.slice(4);return s.endsWith('-02-29')?s.slice(0,8)+'28':s};
 while(plus(sposta(T.end,indietro),7)>oggi)indietro++;
 const chiedi=async(base,da,a)=>{
  const u=base+'?'+new URLSearchParams({latitude:tappe.map(([,p])=>p[0].toFixed(1)).join(),longitude:tappe.map(([,p])=>p[1].toFixed(1)).join(),start_date:da,end_date:a,daily:'temperature_2m_max,temperature_2m_min,precipitation_sum',timezone:'auto'});
  const r=await fetch(u,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(9000)});if(!r.ok)throw Error();
  return [await r.json()].flat().map(x=>Object.fromEntries(x.daily.time.map((g,i)=>[g,[x.daily.temperature_2m_max[i],x.daily.temperature_2m_min[i],x.daily.precipitation_sum[i]]])))
 };
 const da=T.start>oggi?T.start:oggi,a=T.end<plus(oggi,15)?T.end:plus(oggi,15);
 const [passato,futuro]=await Promise.all([chiedi('https://archive-api.open-meteo.com/v1/archive',sposta(T.start,indietro),sposta(T.end,indietro)).catch(()=>[]),da<=a?chiedi('https://api.open-meteo.com/v1/forecast',da,a).catch(()=>[]):[]]);
 if(chiave!==meteoChiave)return;
 // Se la rete non c'era, ci riprova la prossima volta che apri la pagina
 if(!passato.length&&!futuro.length){meteoChiave='';senzaMeteo=true;return aggiorna()}
 meteo=tappe.flatMap(([s],i)=>days().filter(d=>d>=s.start&&(d<s.end||d===s.start||s===T.stops.at(-1)&&d===s.end)).map(d=>{
  const v=futuro[i]?.[d],m=v||passato[i]?.[sposta(d,indietro)];
  return m&&m[0]!=null?{tappa:s.id,giorno:d,vero:!!v,max:Math.round(m[0]),min:Math.round(m[1]),pioggia:m[2]||0}:null
 })).filter(Boolean);
 meteoQuando=Date.now();aggiorna()
}

// Del gruppo pronto, quello che in valigia non c'è già ("Crema solare e cappello" vale come crema solare)
const mancanoDi=n=>{const ho=T.pack.map(x=>clean(x.name));return (PRONTI[n]?.[1]||[]).filter(o=>!ho.some(h=>h.includes(clean(o))))};

// ---- La pagina
let listaV='',chiV='tutti';
// Le cose ancora da rimettere in valigia, a viaggio finito
const daRiportare=()=>T.pack.filter(x=>doveVa(x)!=='prima'&&!segnoV(x,'r')).length;
const inRitorno=()=>oggiLi()>=T.start;
// Chi è già pronto sta in fondo, ma si sposta solo riaprendo la pagina: mentre spunti, le righe restano sotto al dito
let fermeV=null;
const inFondo=(x,c)=>{fermeV??=new Set(T.pack.filter(x=>pronta(x,c)).map(x=>x.id));return fermeV.has(x.id)};
const CONTROLLI=['Caricatori rimasti nelle prese','Cassaforte e comodini','Bagno e doccia','Peso della valigia'];
const DISCONTROLLI=['cavo','passaporto','beauty','borsa'];
const segnoR=n=>'val-r-'+slugV(n);   // i controlli prima di lasciare l'hotel, che hanno nomi fissi
function valigiaDisegnata(quota,spuntano){
 // Un adesivo per tappa: si attaccano man mano che la valigia si riempie
 const tappe=T.stops.slice(0,6),presi=Math.floor(quota*tappe.length+.001);
 return `<div class="vl-bagaglio" aria-hidden="true"><div class="vl-spuntano">${spuntano.map((g,i)=>`<span style="--g:${(i*31)%27-13}deg">${disegno(g)}</span>`).join('')}</div><svg viewBox="0 0 190 170"><g stroke="#202321" stroke-width="2.500" stroke-linejoin="round"><path fill="none" stroke-width="7" d="M70 32V14h50v18"/><path fill="#202321" d="M34 155h18v10H34zM138 155h18v10h-18z"/><rect x="8" y="30" width="174" height="128" rx="18" fill="#fffaf0"/><path fill="#ee5426" d="M38 30h15v128H38zM137 30h15v128h-15z"/><path fill="#f3dfb8" d="M35 74h21v13H35zM134 74h21v13h-21z"/></g></svg>
 <div class="vl-adesivi">${tappe.map((s,i)=>`<span class="${i<presi?'preso':''}" style="--g:${(i*47)%23-11}deg">${travelStamp(s)}</span>`).join('')}</div>${quota===1?'<div class="timbro">Pronta!</div>':''}</div>`
}
function cieloV(){
 // Il posto del meteo è già suo mentre arriva: se no le schede sotto scendono proprio mentre le tocchi
 if(!meteo.length)return senzaMeteo||K.offline?.()||!T.stops.some(s=>validXY(stopXY(s)))?'':`<section class="vl-meteo attesa" aria-hidden="true"><div class="vl-striscia">${T.stops.map(s=>`<div><svg viewBox="0 0 40 34"></svg><b>${esc(s.city)}</b><span>&nbsp;</span><small>&nbsp;</small><small class="vl-fonte">&nbsp;</small></div>`).join('')}</div><small>Guardo che tempo fa…</small></section>`;
 // Previsione e anno scorso non si mescolano: una tappa a metà fra i due ha due cartellini
 const oggi=meteoQuando?' delle '+new Date(meteoQuando).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}):'';
 const carte=T.stops.flatMap(s=>[true,false].map(vero=>{
  const g=meteo.filter(m=>m.tappa===s.id&&m.vero===vero);if(!g.length)return '';
  const max=Math.max(...g.map(x=>x.max)),min=Math.min(...g.map(x=>x.min)),acqua=g.filter(x=>x.pioggia>=3).length;
  return `<div><svg viewBox="0 0 40 34" aria-hidden="true"><circle cx="${acqua?14:12}" cy="${acqua?12:17}" r="${acqua?8:10}" fill="${max>=30?'#ec6a4c':max<8?'#d8e5dc':'#f4c65a'}"/>${acqua?'<path fill="#fffefa" stroke="#1a1918" stroke-width="1.600" d="M13 25a6 6 0 0 1 1-12 8 8 0 0 1 15 1 5.500 5.500 0 0 1 1 11z"/><path stroke="#5b8ee0" stroke-width="2.200" stroke-linecap="round" d="m17 28-1 4M23 28l-1 4M29 28l-1 4"/>':''}</svg><b>${esc(s.city)}</b><span>${max}° <i>${min}°</i></span><small>${acqua?acqua+(acqua===1?' giorno di pioggia':' giorni di pioggia'):'Asciutto'}</small><small class="vl-fonte">${vero?'Previsto':'Anno scorso'} · ${range(g[0].giorno,g.at(-1).giorno)}</small></div>`
 })).join('')+T.stops.filter(s=>!meteo.some(m=>m.tappa===s.id)).map(s=>`<div><b>${esc(s.city)}</b><small>Meteo non disponibile</small></div>`).join('');
 return `<section class="vl-meteo"><div class="vl-striscia">${carte}</div><small>${meteo.some(g=>g.vero)?'Previsioni'+oggi:'Com’era negli stessi giorni dell’ultimo anno: non è una previsione'} · dati <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></small></section>`
}
const spiega=(x,c)=>{
 // "Farmaci personali (verificare…)" e "Ghibli Park: biglietti il…": il nome resta corto, il resto diventa la nota
 const m=x.name.match(/^([^(:]{3,45}): (.+?)(?:\s*\([^)]*\))?$/)||x.name.match(/^([^(]{3,}?)\s*\(([^)]+)\)$/),r=regola(x.name);
 const d=dataScritta(x);
 return {nome:m?m[1]:x.name,nota:daSola(x,c)||(d&&!d.iso?'Il '+d.testo+' non esiste: correggi la data':'')||(m?cap(m[2]):r?.nota?.(c)||r?.se?.(c)||'')}
};
function cosaV(x,c){
 const ok=pronta(x,c),{nome,nota}=spiega(x,c),r=regola(x.name);
 return `<div class="vl-cosa ${ok?'fatto':''}">${click('toggle:'+x.id,`<span class="vl-dis">${disegno(r?.g)}${ico('Check',18)}</span><span class="vl-nome"><b>${esc(nome)}</b>${nota?'<small>'+esc(nota)+'</small>':''}</span>`,'vl-spunta','aria-pressed="'+ok+'"')}${click('pack:'+x.id,aTesta(x)?'<span class="vl-testa">A testa</span>':x.who==null?ico('Pencil',15):avatar(x.who,25),'vl-chi','aria-label="Modifica '+esc(x.name)+'"')}</div>`
}
function compitiV(lista,c){
 if(!lista.length)return '';
 const oggi=oggiQui(),gruppi=new Map(),fatti=lista.filter(x=>pronta(x,c));
 const nome=d=>!d?'Quando vuoi':d<=plus(oggi,14)?'Adesso':d>=plus(T.start,-7)?'Ultima settimana':'Entro '+fmt(d,{month:'long'});
 for(const [d,x] of lista.filter(x=>!pronta(x,c)).map(x=>[scadenza(x),x]).sort((a,b)=>(a[0]||'9').localeCompare(b[0]||'9'))){const n=nome(d);if(!gruppi.has(n))gruppi.set(n,[]);gruppi.get(n).push([d,x])}
 // Il quadratino spunta, il testo apre la voce
 const riga=(x,d)=>{const ok=pronta(x,c),{nome,nota}=spiega(x,c),tardi=d&&d<oggi;return `<div class="vl-compito ${ok?'fatto':''}">${click('toggle:'+x.id,`<i class="vl-pallino">${ico('Check',14)}</i>`,'vl-segna','aria-pressed="'+ok+'" aria-label="Fatto: '+esc(nome)+'"')}${click('pack:'+x.id,`<span class="vl-nome"><b>${esc(nome)}</b>${nota?'<small>'+esc(nota)+'</small>':''}</span>${x.who==null?'':avatar(x.who,25)}${d&&!ok?`<em class="${tardi?'tardi':''}">${tardi?'In ritardo':short(d)}</em>`:''}`,'vl-apri','aria-label="Modifica '+esc(x.name)+'"')}</div>`};
 return `<div class="vl-mesi">${[...gruppi].map(([n,l])=>`<section class="card ${n==='Adesso'?'ora':''}"><h2>${esc(n)}<span>${n==='Ultima settimana'?'Si parte il '+short(T.start):l.length+(l.length===1?' cosa':' cose')}</span></h2>${l.map(([d,x])=>riga(x,d)).join('')}</section>`).join('')}
 ${fatti.length?`<details class="card vl-fatte"><summary>Già fatte <span>${fatti.length}</span>${ico('ChevronDown',18)}</summary>${fatti.map(x=>riga(x,'')).join('')}</details>`:''}</div>`
}
const fattoR=v=>!!(typeof v==='string'?T.resolved[segnoR(v)]:segnoV(v,'r'));
function valigiaUI(){
 const c=conosco(),ritorno=inRitorno();
 if(!listaV||listaV==='ritorno'&&!ritorno)listaV=ritorno&&oggiLi()>=plus(T.end,-1)?'ritorno':'dentro';
 const mia=x=>chiV==='tutti'||x.who===+chiV||aTesta(x)&&chiV==='0';
 const tutte=T.pack.map(x=>({x,d:doveVa(x)})),oggetti=tutte.filter(o=>o.d!=='prima'),compiti=tutte.filter(o=>o.d==='prima').map(o=>o.x);
 const base=listaV==='ritorno'?[...oggetti.map(o=>o.x),...CONTROLLI]:(listaV==='prima'?compiti:oggetti.map(o=>o.x));
 const pronti=listaV==='ritorno'?base.filter(fattoR).length:base.filter(x=>pronta(x,c)).length,quota=base.length?pronti/base.length:0;
 const manca=diff(oggiLi(),T.start);
 // Dalla valigia spuntano gli ultimi oggetti messi dentro
 const dentro=oggetti.filter(o=>listaV==='ritorno'?fattoR(o.x):pronta(o.x,c)).map(o=>regola(o.x.name)?.g||'borsa');
 const scena=`<section class="vl-scena">${artwork(T)}<div class="vl-testo"><h1>Valigia</h1><p>${manca>0?'Si parte tra '+manca+(manca===1?' giorno':' giorni'):during()?'In viaggio':'Viaggio concluso'}</p>${base.length?`<div class="vl-conto"><b>${pronti}</b><span>di ${base.length}<br>${listaV==='prima'?'fatte':listaV==='ritorno'?'a posto':'dentro'}</span></div>`:''}</div>${valigiaDisegnata(quota,[...new Set(dentro)].slice(-6))}</section>`;
 if(!T.pack.length)return scena+`${cieloV()}<section class="vl-vuota"><h2>La preparo io?</h2><p>Conosco date, tappe${meteo.length?', meteo':''} e prenotazioni: metto insieme una prima lista e poi la sistemi tu.</p>${btn('vprepara','Prepara la valigia','Luggage','btn redbtn')}${btn('newpack','Comincio da zero','Plus','btn subtle')}</section>`;
 const schede=[['dentro','Da mettere dentro'],['prima','Prima di partire'],...(ritorno?[['ritorno','Ritorno']]:[])];
 const barra=`<div class="modebar vl-schede" role="group" aria-label="Lista">${schede.map(([k,n])=>click('vlista:'+k,n,k===listaV?'current':'','aria-pressed="'+(k===listaV)+'"')).join('')}</div>`;
 let corpo;
 if(listaV==='ritorno'){
  const riga=(v,g)=>{const ok=fattoR(v),n=v.name||v,di=v.name&&v.who!=null&&presenti().length>1?'<small>'+esc(who(v.who))+'</small>':'';return `<div class="vl-cosa ${ok?'fatto':''}">${click('vritorno:'+(v.name?v.id:'c:'+slugV(n)),`<span class="vl-dis">${disegno(g)}${ico('Check',18)}</span><span class="vl-nome"><b>${esc(n.replace(/\s*\(.*\)$/,''))}</b>${di}</span>`,'vl-spunta','aria-pressed="'+ok+'"')}</div>`};
  corpo=`<section class="vl-scomparto"><h2>Prima di lasciare l’hotel</h2><div>${CONTROLLI.map((n,i)=>riga(n,DISCONTROLLI[i])).join('')}</div></section><section class="vl-scomparto"><h2>Da riportare a casa</h2>${spunteDubbie()?info('Alcune spunte di prima valevano per più cose con lo stesso nome: ricontrolla quelle doppie.'):''}<div>${oggetti.map(o=>riga(o.x,regola(o.x.name)?.g)).join('')}</div></section>`
 }else{
  const cons=oggiLi()>T.end?[]:consigli(c).filter(k=>(k.d==='prima')===(listaV==='prima'));
  const cartellini=cons.length?`<section class="vl-consigli"><div class="vl-tit"><h2>Kippu consiglia</h2>${cons.filter(k=>!k.togli).length>1?btn('vtutti','Aggiungi tutti','','textbtn'):''}${cons.length>4?ib('prev','ChevronLeft','Consigli precedenti','icon round',18)+ib('next','ChevronRight','Altri consigli','icon round',18):''}</div><div class="vl-striscia">${cons.map(k=>`<div class="vl-cartellino" data-k="${esc(k.k)}"><span class="vl-dis">${disegno(k.g)}</span>${ib('vno:'+k.k,'X',(k.togli?'La tengo: ':'Non mi serve: ')+k.nome,'icon',15)}<div><b>${esc(k.nome)}</b><small>${esc(k.perche)}</small></div>${click('vsi:'+k.k,k.togli?'Togli':ico('Plus',17)+'Aggiungi','vl-stacca','aria-label="'+(k.togli?'Togli ':'Aggiungi ')+esc(k.nome)+'"')}</div>`).join('')}</div></section>`:'';
  const persone=presenti().length>1?`<div class="vl-persone" role="group" aria-label="Di chi">${[['tutti','Tutti'],...presenti().map(i=>[String(i),who(i)])].map(([k,n])=>click('vchi:'+k,(k==='tutti'?'':avatar(+k,24))+n,k===chiV?'on':'','aria-pressed="'+(k===chiV)+'"')).join('')}</div>`:'';
  corpo=cartellini+persone+(listaV==='prima'?compitiV(compiti.filter(mia),c)+btn('newpack:prima','Aggiungi una cosa da fare','Plus','btn subtle full'):
   ['mano','stiva'].map(d=>{const l=oggetti.filter(o=>o.d===d&&mia(o.x)).map(o=>o.x).sort((a,b)=>inFondo(a,c)-inFondo(b,c));return `<section class="vl-scomparto ${d}"><h2>${ico(POSTI[d][0],20)}${POSTI[d][1]}${l.length&&l.every(x=>pronta(x,c))?`<span class="tutto">${ico('Check',16)}${l.length} di ${l.length}</span>`:`<span>${l.filter(x=>pronta(x,c)).length} di ${l.length}</span>`}</h2><div>${l.map(x=>cosaV(x,c)).join('')}${click('newpack:'+d,ico('Plus',20)+'Aggiungi','vl-nuova','aria-label="Aggiungi: '+POSTI[d][1].toLowerCase()+'"')}</div></section>`}).join('')+
   `<section class="vl-pronti"><h2>Aggiungi un gruppo già pronto</h2><div>${Object.entries(PRONTI).map(([n,[g]])=>{const m=mancanoDi(n).length;return click('vkit:'+n,`<span class="vl-dis">${disegno(g)}</span><b>${n}</b><small>${m?m+(m===1?' cosa':' cose'):'Hai già tutto'}</small>`,m?'':'preso',m?'':'disabled')}).join('')}</div></section>`)
 }
 return scena+(listaV==='dentro'?cieloV():'')+barra+corpo
}
const bagPage=()=>{fermeV=null;return `<div id="valigia">${valigiaUI()}</div>`};
function ridisegnaValigia(){
 const v=$('#valigia');if(!v)return;
 const strisce=[...v.querySelectorAll('.vl-striscia')].map(s=>s.scrollLeft),aperte=v.querySelector('.vl-fatte')?.open;
 const dove=reduced()?[]:[...v.querySelectorAll('.vl-cosa>.vl-spunta')].map(e=>[e.dataset.do,e.getBoundingClientRect()]),erano=new Map(dove);
 tieniFuoco(()=>{v.innerHTML=disegnando(valigiaUI)});
 [...v.querySelectorAll('.vl-striscia')].forEach((s,i)=>{s.scrollLeft=strisce[i]||0});
 if(aperte&&v.querySelector('.vl-fatte'))v.querySelector('.vl-fatte').open=true;
 // Una cosa spuntata va in fondo: scivola fin lì, non sparisce per ricomparire altrove
 if(erano.size)for(const e of v.querySelectorAll('.vl-cosa>.vl-spunta')){
  const a=erano.get(e.dataset.do),b=a&&e.getBoundingClientRect();if(!a||a.left===b.left&&a.top===b.top||Math.min(a.top,b.top)>window.innerHeight||Math.max(a.bottom,b.bottom)<0)continue;
  e.parentElement.animate?.([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px)`},{transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'})
 }
}
// Salva e ridisegna; se `da` è un disegno sullo schermo, vola dentro la valigia
function salvaValigia(msg,da){
 da=da||null;   // togliendo una spunta arriva false, e false non ha un posto sullo schermo
 const bag=$('.vl-bagaglio'),r=da?.getBoundingClientRect(),copia=da?.querySelector('svg')?.cloneNode(true),prima=document.querySelectorAll('.vl-adesivi .preso').length;
 save(msg,true,false);ridisegnaValigia();
 if(reduced()||!bag)return;
 const nuova=$('.vl-bagaglio'),b=nuova.getBoundingClientRect();
 const arriva=()=>{
  nuova.animate([{transform:'none'},{transform:'scale(1.040,.95)'},{transform:'none'}],{duration:160,easing:'ease-out'});
  [...document.querySelectorAll('.vl-adesivi .preso')].slice(prima).forEach(a=>a.animate([{transform:'scale(2.200) rotate(20deg)',opacity:0},{transform:'rotate(var(--g))',opacity:1}],{duration:380,easing:'cubic-bezier(.2,1.500,.4,1)'}))
 };
 if(!copia||b.bottom<70)return;
 copia.classList.add('vl-vola');copia.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;document.body.append(copia);
 const x=b.left+b.width/2-r.left-r.width/2,y=b.top+b.height*.45-r.top-r.height/2;
 copia.animate([{transform:'none'},{transform:`translate(${x*.5}px,${y*.65-50}px) scale(1.150) rotate(-12deg)`,offset:.5},{transform:`translate(${x}px,${y}px) scale(.35) rotate(14deg)`,opacity:.4}],{duration:280,easing:'cubic-bezier(.4,.1,.5,1)'}).onfinish=()=>{copia.remove();arriva()}
}
function azioneValigia(act,id,el,x_){
 const c=conosco();
 if(act==='toggle'){
  const x=get('pack',id);if(!x)return;
  const era=pronta(x,c),auto=daSola(x,c),da=!era&&el.querySelector('.vl-dis');
  if(auto)segnaV(x,'f','1');              // "no, non è fatta": da qui in poi decide la persona
  else if(aTesta(x)&&!x.done)segnaV(x,'t',era?'':'1')
  else x.done=!x.done;
  return salvaValigia('',da)
 }
 if(act==='vritorno'){
  const x=id!=='c'&&get('pack',id),k='val-r-'+x_,era=x?segnoV(x,'r'):T.resolved[k];
  if(x)segnaV(x,'r',era?'':'1');else if(era)delete T.resolved[k];else T.resolved[k]='1';
  return salvaValigia('',!era&&el.querySelector('.vl-dis'))
 }
 if(act==='vlista'){listaV=id;return ridisegnaValigia()}
 if(act==='vchi'){chiV=id;return ridisegnaValigia()}
 if(act==='vno'){if(T.resolved['val-c-'+id]&&T.pack.some(x=>regola(x.name)?.k===id))delete T.resolved['val-c-'+id];else T.resolved['val-n-'+id]='1';return salvaValigia('')}
 if(act==='vsi'){const k=consigli(c).find(k=>k.k===id);if(!k)return;if(k.togli){scordaV(get('pack',k.togli));T.pack=T.pack.filter(x=>x.id!==k.togli);delete T.resolved['val-c-'+k.k];return salvaValigia(k.nome+' tolta')}metti(k.nome,k.d,k.uno);return salvaValigia(k.nome+' aggiunto',el.closest('.vl-cartellino')?.querySelector('.vl-dis'))}
 if(act==='vtutti'||act==='vprepara'){
  const l=consigli(c).filter(k=>!k.togli&&(act==='vprepara'||(k.d==='prima')===(listaV==='prima')));
  for(const k of l)metti(k.nome,k.d,k.uno);
  return salvaValigia(l.length+(l.length===1?' cosa aggiunta':' cose aggiunte'))
 }
 if(act==='vkit'){
  const l=mancanoDi(id);
  for(const n of l)metti(n,regola(n)?.d==='mano'?'mano':'stiva');
  return salvaValigia(id+': '+l.length+(l.length===1?' cosa aggiunta':' cose aggiunte'),el.querySelector('.vl-dis'))
 }
}
