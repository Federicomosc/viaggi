// =============================================================
//  LE MISSIONI DI SIDEQUEST
//  Stanno qui, sul server: i telefoni non le hanno, così nessuno può leggerle prima di pescarle.
//  Il Giappone è scritto a mano (52 per Osaka, Kyoto e Tokyo, più 30 che valgono ovunque nel Paese).
//  Per le altre città le scrive Gemini una volta sola (leggi.ts) e restano nella tabella missioni:
//  finché non ci sono, si gioca con quelle che valgono in tutto il mondo.
//  I codici (o12, k3...) restano nelle partite già cominciate: non si riusano per un'altra missione.
// =============================================================

export const TIPI = ["lingua", "cibo", "gente", "occhi", "coraggio"] as const;
export type Missione = {
  id: string; citta: string; diff: number; tipo: string; testo: string; nota: string;
  frase?: string[]; lingua?: string;    // [come si scrive, come si legge, che cosa vuol dire]; lingua per la voce, es. "ja-JP"
  di?: string; per?: string;            // inventata da (uid), e per chi: se c'è, esce solo a quella persona
  dal?: boolean; ia?: boolean;          // nata dal programma; scritta da Gemini
};

// [codice, difficoltà, tipo, missione, spiegazione, [frase, come si legge, che cosa vuol dire]]
type Riga = [string, number, string, string, string, string[]?];
const LIBRO: Record<string, Riga[]> = {
  osaka: [
    ["o1", 1, "coraggio", "Fai la posa del corridore Glico", "A Dotonbori, davanti all’insegna: braccia in alto e una gamba sollevata."],
    ["o2", 1, "lingua", "Ringrazia alla maniera di Osaka", "È dialetto: aspettati un sorriso.", ["おおきに", "Ōkini", "Grazie"]],
    ["o3", 2, "coraggio", "Strofina i piedi di Billiken", "È il portafortuna di Shinsekai. Esprimi un desiderio e non dirlo a nessuno."],
    ["o4", 2, "cibo", "Mangia kushikatsu senza sbagliare salsa", "Nella salsa in comune si intinge una volta sola."],
    ["o5", 3, "cibo", "Takoyaki da tre banchi diversi", "Portaci anche gli altri, e scopri il loro preferito senza dire perché."],
    ["o6", 3, "gente", "Fai ridere qualcuno di Osaka", "È la battuta classica dei comici di qui. Conta il tono.", ["なんでやねん", "Nandeyanen", "Ma che dici?!"]],
    ["o7", 5, "gente", "Prendi 10 per la tua posa Glico", "Il voto lo dà una persona del posto. Un 9 non vale.", ["何点ですか", "Nan-ten desu ka", "Quanti punti mi dai?"]],
    ["o8", 1, "occhi", "Fai la stessa faccia di Kuidaore Tarō", "Il pupazzo col tamburo, a Dotonbori. In foto e senza ridere."],
    ["o9", 1, "occhi", "Conta gli animali giganti di Dotonbori", "Insegne con granchi, polpi, draghi. Ne servono almeno sei."],
    ["o10", 1, "cibo", "Mangia il primo takoyaki senza scottarti", "Quasi nessuno ci riesce. Soffiare è permesso."],
    ["o11", 2, "gente", "Fatti dire «Maido» da chi sta al banco", "È il saluto dei commercianti di Osaka.", ["まいど", "Maido", "Grazie, come sempre"]],
    ["o12", 1, "coraggio", "Stai sul lato giusto della scala mobile", "A Osaka di solito si sta fermi a destra, a Tokyo a sinistra. Chi sbaglia paga pegno."],
    ["o13", 2, "lingua", "Di’ che è buonissimo nel dialetto di Osaka", "A bocca vuota, e con convinzione.", ["めっちゃうまい", "Meccha umai", "È buonissimo!"]],
    ["o14", 2, "lingua", "Chiedi il prezzo come una persona di Osaka", "Una parola sola basta.", ["なんぼ?", "Nanbo?", "Quanto?"]],
    ["o15", 2, "cibo", "Bevi un mix juice in un vecchio bar", "Frutta e latte frullati, un classico di Osaka."],
    ["o16", 2, "coraggio", "Gira un okonomiyaki in un colpo solo", "Con due spatole, se la piastra è al tavolo. Se si rompe, si mangia lo stesso."],
    ["o17", 3, "cibo", "Mangia in un locale con meno di otto posti", "Se è pieno, si aspetta. Fa parte della missione."],
    ["o18", 1, "cibo", "Mangia un butaman bollente", "Il panino al vapore con la carne. A Osaka si riconosce dal profumo."],
    ["o19", 2, "occhi", "Fotografa il castello con qualcosa che non c’entra niente", "Un piccione, un gelato, una persona in volo."],
    ["o20", 3, "coraggio", "Fai di corsa un giro nel parco del castello", "Anche piano, ma senza fermarsi."],
    ["o21", 2, "occhi", "Trova un tombino con il castello di Osaka", "Guarda in basso: qui anche i tombini sono decorati."],
    ["o22", 2, "coraggio", "Attraversa Shinsaibashi senza comprare niente", "Centinaia di metri di vetrine. Nemmeno una caramella."],
    ["o23", 3, "coraggio", "Percorri tutta la galleria di Tenjinbashi", "Più di due chilometri di negozi coperti. Assaggia almeno tre cose."],
    ["o24", 3, "gente", "Chiedi a tre persone dov’è il takoyaki migliore", "Avrai tre risposte diverse.", ["たこ焼きはどこが一番ですか", "Takoyaki wa doko ga ichiban desu ka", "Dov’è il takoyaki migliore?"]],
    ["o25", 4, "gente", "Fatti raccontare una battuta", "Devi ridere davvero, anche se non l’hai capita."],
    ["o26", 2, "coraggio", "Attraversa il ponte Ebisubashi come chi ci abita", "Senza fermarti, senza foto, senza guardare il corridore Glico."],
    ["o27", 4, "occhi", "Resta a Dotonbori finché si spegne un’insegna grande", "Nessuno sa a che ora succede. Porta pazienza."],
    ["o28", 1, "occhi", "Fatti una foto con un’insegna a forma di cibo", "Devi sembrare più piccolo del cibo."],
    ["o29", 2, "cibo", "Assaggia il doteyaki", "Carne cotta a lungo nel miso, da vecchia osteria."],
    ["o30", 2, "cibo", "Ordina un kitsune udon", "Con la frittella dolce di tofu: a Osaka ne vanno fieri.", ["きつねうどんをください", "Kitsune udon o kudasai", "Un kitsune udon, per favore"]],
    ["o31", 3, "cibo", "Trova il sushi quadrato", "Si chiama hakozushi: è pressato in una scatola di legno."],
    ["o32", 2, "cibo", "Trova qualcosa che sa di takoyaki ma non è takoyaki", "Patatine, caramelle, biscotti: vale tutto."],
    ["o33", 4, "coraggio", "Esci dalla Umeda sotterranea senza mappa", "Un labirinto di gallerie. Scegliete un’uscita, poi via i telefoni."],
    ["o34", 1, "coraggio", "Versa l’acqua sulla statua coperta di muschio", "È il Fudō di Hōzen-ji, in un vicolo dietro Dotonbori."],
    ["o35", 3, "occhi", "Decifra il meteo in cima alla Tsūtenkaku", "Le luci in alto dicono che tempo farà. Scopri il codice."],
    ["o36", 3, "gente", "Batti il cinque a chi tifa Hanshin Tigers", "Giallo e nero: si riconoscono da lontano."],
    ["o37", 2, "lingua", "Grida «Forza Tigers!»", "In mezzo alla gente. Se qualcuno risponde, 10 e lode.", ["がんばれタイガース", "Ganbare Taigāsu", "Forza Tigers!"]],
    ["o38", 5, "gente", "Fatti invitare a un brindisi da un altro tavolo", "Non si chiede: deve succedere.", ["乾杯", "Kanpai", "Cin cin"]],
    ["o39", 3, "coraggio", "Coinvolgi un compagno in un numero da comici", "Tu dici una sciocchezza, l’altra persona ti corregge. Trenta secondi, per strada."],
    ["o40", 2, "occhi", "Riconosci tre personaggi a Den Den Town", "È il quartiere di manga e videogiochi, a Nipponbashi."],
    ["o41", 4, "coraggio", "Vinci un peluche alla gru", "Hai tre tentativi."],
    ["o42", 1, "cibo", "A Kuromon compra la cosa che non riconosci", "È il mercato coperto. Prima guarda il prezzo."],
    ["o43", 3, "coraggio", "Attraversa il fiume su un traghetto gratuito", "Osaka ne ha ancora qualcuno: li usa chi va al lavoro."],
    ["o44", 1, "occhi", "Trova una ruota panoramica in cima a un palazzo", "È rossa, ed è a Umeda."],
    ["o45", 2, "occhi", "Trova il leone a bocca aperta grande come una casa", "Al santuario Namba Yasaka. Dicono che mangi la sfortuna."],
    ["o46", 2, "coraggio", "Attraversa il ponte tondo di Sumiyoshi Taisha", "È così ripido che sembra una salita in montagna."],
    ["o47", 4, "occhi", "Trova tre sassolini con i segni 五, 大 e 力", "A Sumiyoshi Taisha. Insieme diventano un amuleto."],
    ["o48", 2, "coraggio", "Sali sul vecchio tram di Osaka", "La linea Hankai passa ancora in mezzo alle case."],
    ["o49", 4, "cibo", "Mangia per un giorno intero con 2.000 yen", "Osaka è la città giusta per riuscirci bene."],
    ["o50", 3, "gente", "Chiedi a chi cucina che cosa ha mangiato a pranzo", "Di solito è la cosa migliore del locale.", ["お昼は何を食べましたか", "Ohiru wa nani o tabemashita ka", "Che cosa hai mangiato a pranzo?"]],
    ["o51", 1, "lingua", "Annuncia che hai la pancia piena", "Con una mano sulla pancia.", ["お腹いっぱい", "Onaka ippai", "Ho la pancia piena"]],
    ["o52", 4, "cibo", "Cinque assaggi in cinque posti, in una sera", "Qui si dice kuidaore: rovinarsi a forza di mangiare."],
  ],
  kyoto: [
    ["k1", 1, "occhi", "Trova una volpe con una chiave in bocca", "A Fushimi Inari ce n’è più d’una."],
    ["k2", 2, "gente", "Fatti dire «Oideyasu»", "È il benvenuto di Kyoto. Si sente entrando nelle botteghe di una volta.", ["おいでやす", "Oideyasu", "Benvenuto, a Kyoto"]],
    ["k3", 2, "coraggio", "Attraversa il fiume Kamo sulle pietre", "A Demachiyanagi alcune sono a forma di tartaruga. Con l’acqua alta si rimanda."],
    ["k4", 3, "cibo", "Assaggia tre cose che non sai nominare", "Al mercato di Nishiki, restando davanti al banco: lì non si mangia camminando."],
    ["k5", 3, "occhi", "Dieci minuti di silenzio tra i bambù", "Se ti parlano, rispondi solo a gesti. E non spiegare perché."],
    ["k6", 4, "coraggio", "Arriva in cima a Fushimi Inari", "Due o tre ore tra andata e ritorno, sotto migliaia di torii."],
    ["k7", 5, "occhi", "Vedi tutte le 15 pietre di Ryōan-ji", "Il giardino è fatto apposta: da ogni punto ne resta nascosta almeno una."],
    ["k8", 1, "cibo", "Bevi un matcha senza fare smorfie", "Neanche una, nemmeno se ti guardano."],
    ["k9", 2, "lingua", "Di’ «hannari» a qualcosa che lo merita", "È una parola di Kyoto per l’eleganza leggera.", ["はんなり", "Hannari", "Elegante, con grazia"]],
    ["k10", 1, "occhi", "Passa sotto cento torii contandoli", "A Fushimi Inari. Arrivi a cento senza farti distrarre."],
    ["k11", 3, "occhi", "Trova un torii donato quest’anno", "Sul retro ci sono il nome di chi l’ha donato e la data."],
    ["k12", 3, "coraggio", "Arriva al Kinkaku-ji prima dell’apertura", "L’oro con poca gente intorno è un’altra cosa."],
    ["k13", 2, "occhi", "Fotografa solo il riflesso del Kinkaku-ji", "Il tempio vero non deve comparire."],
    ["k14", 2, "gente", "Attraversa il Sentiero della filosofia con una domanda", "La fai all’inizio a chi cammina con te. Risponde solo alla fine."],
    ["k15", 1, "cibo", "Assaggia una yatsuhashi morbida", "Il dolce di Kyoto, spesso con la cannella."],
    ["k16", 2, "cibo", "Mangia il tofu in tre modi diversi", "In un giorno. Freddo, caldo, dolce: decidi tu."],
    ["k17", 2, "cibo", "Assaggia la yuba", "È la pellicina del latte di soia. È più buona di come suona."],
    ["k18", 2, "cibo", "Ordina gli obanzai", "I piattini di casa di Kyoto: scegline almeno tre."],
    ["k19", 3, "cibo", "Mangia la soba con l’aringa", "Si chiama nishin soba. Chi storce il naso perde."],
    ["k20", 2, "cibo", "Prendi il gelato al matcha più forte che trovi", "Se ci sono più intensità, si parte dalla più alta."],
    ["k21", 1, "cibo", "Assaggia il sottaceto dal colore più strano", "A Kyoto ne vanno fieri: viola, giallo, rosa."],
    ["k22", 1, "occhi", "Trova la Kyoto Tower riflessa in un vetro", "Indizio: guarda la stazione."],
    ["k23", 2, "coraggio", "Sali a piedi la grande scalinata della stazione", "Più di 170 gradini. La scala mobile accanto ride di te."],
    ["k24", 2, "occhi", "Attraversa Gion in silenzio", "Nessuna foto alle geiko: si guarda e si lascia passare."],
    ["k25", 2, "occhi", "Trova la casa più stretta", "Le vecchie case di Kyoto sono strette e lunghissime."],
    ["k26", 3, "gente", "Fatti leggere un noren", "È la tenda di stoffa all’ingresso delle botteghe.", ["これは何と書いてありますか", "Kore wa nan to kaite arimasu ka", "Che cosa c’è scritto?"]],
    ["k27", 1, "coraggio", "Siediti sulla riva del Kamo come chi ci abita", "Alla stessa distanza dagli altri: è quasi esatta."],
    ["k28", 2, "occhi", "Saluta dieci Jizō col bavaglino", "Le statuine di pietra che proteggono bambini e viaggiatori."],
    ["k29", 5, "coraggio", "Attraversa il pavimento che canta senza farlo cantare", "Al castello di Nijō. È fatto apposta per tradirti a ogni passo."],
    ["k30", 1, "coraggio", "Scegli una sola delle tre acque di Kiyomizu-dera", "Studio, amore o lunga vita. Berle tutte è da ingordi."],
    ["k31", 3, "coraggio", "Cammina nel buio totale sotto un tempio", "Al Zuigu-dō di Kiyomizu-dera. Controlla che sia aperto."],
    ["k32", 3, "occhi", "Trova il Budda che si volta indietro", "È all’Eikan-dō. Guarda che cosa sta aspettando."],
    ["k33", 3, "occhi", "Trova una statua che somiglia a qualcuno che conosci", "Al Sanjūsangen-dō ce ne sono mille. Lì non si fotografa: va raccontata."],
    ["k34", 3, "coraggio", "Fai visita alle scimmie di Arashiyama", "Non fissarle negli occhi e segui le regole del parco."],
    ["k35", 2, "coraggio", "Attraversa il ponte Togetsukyō senza voltarti", "Dice la tradizione che chi si volta perde la saggezza."],
    ["k36", 4, "coraggio", "Medita in un tempio zen", "Quindici minuti senza muoverti. Alcuni templi accolgono chi prova."],
    ["k37", 2, "cibo", "Assaggia l’amazake", "Una bevanda di riso, dolce e densa."],
    ["k38", 4, "occhi", "Guarda l’alba da un ponte sul Kamo", "Se convinci qualcuno a venire con te, ancora meglio."],
    ["k39", 1, "occhi", "Conta le biciclette per dieci minuti", "Prima di’ un numero a mente. Vale se sbagli di meno di venti."],
    ["k40", 4, "coraggio", "Ordina da un menu senza figure né inglese", "Prima di’ le tue allergie, poi indica una riga.", ["アレルギーがあります", "Arerugī ga arimasu", "Ho un’allergia"]],
    ["k41", 1, "occhi", "Trova il gigantesco 大 sulla montagna", "È segnato nel bosco a est della città. In agosto lo accendono."],
    ["k42", 4, "coraggio", "Sali fino al 大", "Il sentiero parte vicino al Ginkaku-ji. Da lassù si vede tutta Kyoto."],
    ["k43", 2, "coraggio", "Apri un ventaglio con un gesto solo", "Trenta secondi di pratica, poi davanti a qualcuno."],
    ["k44", 1, "lingua", "Chiedi permesso per passare", "Nella folla, invece di spingere.", ["すみません、通ります", "Sumimasen, tōrimasu", "Permesso, passo"]],
    ["k45", 5, "gente", "Fatti offrire un bubuzuke", "Riso e tè. Secondo la leggenda, a Kyoto vuol dire «è ora di andare»."],
    ["k46", 2, "occhi", "Trova un marchio famoso che qui ha cambiato colore", "A Kyoto le insegne devono restare sobrie."],
    ["k47", 1, "coraggio", "Accarezza la testa di un bue di Kitano Tenmangū", "Dicono che renda più bravi a scuola."],
    ["k48", 3, "coraggio", "Passa nel buco della pietra dei legami", "Allo Yasui Konpira-gū: un verso chiude una storia, l’altro ne apre una."],
    ["k49", 2, "occhi", "Disegna il viso su un ema a forma di specchio", "Al santuario Kawai, dentro il bosco di Shimogamo."],
    ["k50", 3, "occhi", "Trova la scacchiera di muschio", "È in un giardino del Tōfuku-ji."],
    ["k51", 2, "coraggio", "Mangia un warabimochi senza far volare la polvere", "Chi ride per primo ha già perso."],
    ["k52", 3, "gente", "Fatti dire il posto di Kyoto preferito da chi ci vive", "E poi vacci davvero.", ["一番好きな場所はどこですか", "Ichiban suki na basho wa doko desu ka", "Qual è il tuo posto preferito?"]],
  ],
  tokyo: [
    ["t1", 1, "occhi", "Saluta Hachikō", "La statua del cane fedele, fuori dalla stazione di Shibuya."],
    ["t2", 1, "coraggio", "Attraversa Shibuya in diagonale", "Da un angolo all’altro, senza fermarti e senza urtare nessuno."],
    ["t3", 2, "cibo", "Cena completa al konbini con 1.000 yen", "Antipasto, piatto e dolce. Va impiattata come al ristorante."],
    ["t4", 2, "coraggio", "Trova il gashapon che ti somiglia", "Un solo tentativo. Poi chiedi a chi è con te se ti somiglia."],
    ["t5", 3, "occhi", "Riconosci tre melodie della Yamanote", "Molte stazioni suonano la loro prima che le porte si chiudano."],
    ["t6", 4, "occhi", "Vedi il Fuji da Tokyo", "Prova dal palazzo del governo a Shinjuku, in una mattina limpida."],
    ["t7", 5, "gente", "Trova chi compie gli anni il tuo stesso giorno", "In una città di 14 milioni di persone, da qualche parte c’è.", ["誕生日はいつですか", "Tanjōbi wa itsu desu ka", "Quando compi gli anni?"]],
    ["t8", 1, "coraggio", "Ruggisci a Godzilla", "La sua testa spunta da un palazzo di Kabukichō."],
    ["t9", 1, "occhi", "Trova uno schermo da cui esce qualcosa", "A Shinjuku, uscita est. È famoso per un gatto gigante in 3D."],
    ["t10", 4, "coraggio", "Prendi l’uscita giusta di Shinjuku al primo colpo", "Le uscite sono circa duecento. Niente telefono."],
    ["t11", 1, "occhi", "Conta i maneki-neko di Gōtoku-ji", "Quando perdi il conto, la missione è riuscita."],
    ["t12", 2, "coraggio", "Pesca la sfortuna al Sensō-ji e lasciala lì", "Il biglietto cattivo si annoda e si abbandona. Se è buono, niente punti."],
    ["t13", 1, "occhi", "Guarda sotto la grande lanterna del Kaminarimon", "Lì sotto si nasconde un drago."],
    ["t14", 1, "coraggio", "Fatti avvolgere dal fumo dell’incenso", "Al Sensō-ji. Dicono che faccia bene alla parte che tocca."],
    ["t15", 1, "cibo", "Mangia un melonpan ancora caldo", "Ad Asakusa. Il melone non c’entra: è solo la forma."],
    ["t16", 3, "cibo", "Cucina un monjayaki che non sembri un disastro", "A Tsukishima. Sembrerà comunque un disastro."],
    ["t17", 2, "cibo", "Fai colazione a Tsukiji", "Mercato esterno: tre banchi, tre bocconi."],
    ["t18", 2, "cibo", "Esplora un depachika", "È il piano del cibo sotto i grandi magazzini. Scegli il boccone più bello."],
    ["t19", 2, "cibo", "Mangia una soba in piedi in meno di dieci minuti", "Come chi deve prendere il treno."],
    ["t20", 2, "cibo", "Ordina il ramen premendo un bottone a caso", "Alla macchinetta dei biglietti. Prima controlla le allergie."],
    ["t21", 3, "gente", "Bevi qualcosa in un bar minuscolo di Golden Gai", "Prima guarda se si paga il coperto. Va bene anche analcolico."],
    ["t22", 4, "occhi", "Conta chi passa in un solo verde a Shibuya", "Da un vetro in alto. Prima di’ un numero a mente, poi conta davvero."],
    ["t23", 3, "coraggio", "Mezz’ora con l’accessorio più assurdo di Harajuku", "Comprato in Takeshita-dōri, con meno di 500 yen."],
    ["t24", 1, "cibo", "Mangia una crêpe di Harajuku senza sporcarti", "Mani, naso e maglietta: devono restare puliti."],
    ["t25", 3, "occhi", "Trova il primo videogioco a cui hai giocato", "Ad Akihabara. Usato vale di più."],
    ["t26", 3, "coraggio", "Batti un compagno a un gioco di ritmo", "In sala giochi, con i tamburi o ballando."],
    ["t27", 1, "coraggio", "Trascina qualcuno in una cabina purikura", "La cabina che ingrandisce gli occhi. Non dire che è una missione."],
    ["t28", 3, "occhi", "Vedi Tokyo Tower e Skytree nello stesso sguardo", "Serve un posto alto, o molta fortuna."],
    ["t29", 3, "occhi", "Fotografa la Tokyo Tower in una pozzanghera", "Se non piove, vale un vetro."],
    ["t30", 3, "coraggio", "Attraversa il Rainbow Bridge a piedi", "C’è un passaggio pedonale. Controlla gli orari."],
    ["t31", 2, "coraggio", "Guida la Yurikamome", "Non c’è nessuno alla guida: siediti davanti e fai la faccia giusta."],
    ["t32", 1, "occhi", "Trova la Statua della Libertà", "Sì, a Tokyo. Cerca a Odaiba."],
    ["t33", 2, "lingua", "Annuncia la chiusura delle porte", "Con la voce dell’altoparlante, ma piano.", ["ドアが閉まります", "Doa ga shimarimasu", "Le porte si chiudono"]],
    ["t34", 1, "coraggio", "Un viaggio in metro senza dire una parola", "Se gli altri ti chiedono che cos’hai, sorridi e basta."],
    ["t35", 2, "occhi", "Trova sette gatti a Yanaka", "Veri, dipinti o di legno: valgono tutti."],
    ["t36", 1, "cibo", "Assaggia un ningyō-yaki", "Un dolcetto ripieno, cotto in uno stampo. Indovina che forma ha."],
    ["t37", 1, "occhi", "Attraversa il bosco di Meiji ascoltando solo la ghiaia", "Dal primo torii al santuario, in silenzio."],
    ["t38", 4, "occhi", "Incrocia un corteo nuziale a Meiji", "Nei fine settimana capita. Si guarda da lontano."],
    ["t39", 3, "cibo", "Finisci un chankonabe", "Lo stufato di chi fa sumo, a Ryōgoku. Si può dividere."],
    ["t40", 5, "occhi", "Vedi un lottatore di sumo in bicicletta", "A Ryōgoku succede davvero. Niente foto senza permesso."],
    ["t41", 2, "coraggio", "Vai a piedi da una stazione Yamanote alla successiva", "Senza mappa: segui i binari."],
    ["t42", 4, "cibo", "Tre quartieri, tre colazioni, una mattina", "Entro mezzogiorno. Il caffè da solo non vale."],
    ["t43", 5, "coraggio", "Tutte e 30 le stazioni della Yamanote", "Una foto a ogni cartello, in un giorno solo."],
    ["t44", 4, "coraggio", "Arriva al mercato di Toyosu prima dell’alba", "I tonni si vendono verso le cinque e mezza. Informati prima su come si entra."],
    ["t45", 2, "occhi", "Trova un giardino sul tetto", "Molti grandi magazzini ne nascondono uno."],
    ["t46", 2, "occhi", "Trova il giocattolo più vecchio di Nakano Broadway", "Un labirinto di negozietti per chi colleziona."],
    ["t47", 2, "occhi", "Trova Hachikō in tre forme diverse", "Statua, disegno, biscotto. Ce n’è ovunque."],
    ["t48", 3, "coraggio", "Vesti un compagno con 1.000 yen", "Nei negozi dell’usato di Shimokitazawa. Deve indossarlo subito."],
    ["t49", 2, "occhi", "Vedi Tokyo dall’alto senza pagare", "Esiste più di un posto. Trovane uno."],
    ["t50", 2, "occhi", "Trova il cibo finto più convincente", "A Kappabashi, la via dei negozi per ristoranti."],
    ["t51", 2, "occhi", "Trova l’orologio gigante di Miyazaki", "È a Shiodome e si anima a ore fisse. Arriva in tempo."],
    ["t52", 2, "cibo", "Mangia uno spiedino sotto i binari", "A Yūrakuchō, mentre il treno ti passa sulla testa."],
  ],
  giappone: [
    ["g1", 1, "lingua", "Saluta qualcuno in giapponese", "Un inchino leggero e un sorriso fanno metà del lavoro.", ["こんにちは", "Konnichiwa", "Buongiorno"]],
    ["g2", 1, "cibo", "Compra una bibita sconosciuta da un distributore", "Si sceglie solo dal colore. Niente traduttore."],
    ["g3", 1, "lingua", "Ringrazia uscendo da un ristorante", "Si dice a chi ha cucinato, quando hai finito.", ["ごちそうさまでした", "Gochisōsama deshita", "Grazie per il pasto"]],
    ["g4", 2, "occhi", "Trova cinque mascotte diverse", "Stazioni, banche, uffici postali: qui ne ha una quasi ogni cosa."],
    ["g5", 2, "lingua", "Ordina un pasto senza una parola di inglese", "Indicare il menu vale.", ["これをください", "Kore o kudasai", "Questo, per favore"]],
    ["g6", 2, "gente", "Fatti consigliare un piatto e ordinalo a scatola chiusa", "Lo sceglie chi lavora nel locale. Avvisa prima se hai allergie.", ["おすすめは何ですか", "Osusume wa nan desu ka", "Che cosa consigli?"]],
    ["g7", 3, "coraggio", "Canta una canzone giapponese al karaoke", "Tutta, ritornello compreso."],
    ["g8", 3, "lingua", "Decifra un’insegna in katakana", "Spesso è una parola inglese travestita: leggila ad alta voce e indovina quale."],
    ["g9", 4, "gente", "Fatti insegnare un proverbio", "Domani a colazione dovrai ripeterlo senza leggere.", ["ことわざを教えてください", "Kotowaza o oshiete kudasai", "Mi insegni un proverbio?"]],
    ["g10", 4, "coraggio", "Un giorno intero senza traduttore", "Gesti, disegni e facce valgono tutti."],
    ["g11", 5, "occhi", "Un giorno di viaggio senza una sola foto", "Se te ne scappa una, ricominci da capo domani."],
    ["g12", 2, "coraggio", "Scrivi un desiderio su un ema", "Le tavolette di legno dei santuari. Il desiderio resta segreto."],
    ["g13", 1, "coraggio", "Passa il torii di lato", "Il centro, si dice, è la strada degli dei. Un piccolo inchino prima."],
    ["g14", 3, "coraggio", "Fai il bagno in un sentō", "Ci si lava prima di entrare in acqua. Se hai tatuaggi, chiedi se si può."],
    ["g15", 1, "cibo", "Apri un onigiri seguendo i numeri 1, 2, 3", "Se l’alga si strappa, si ricomincia. Con un altro onigiri."],
    ["g16", 3, "gente", "Fatti insegnare a piegare una gru di carta", "Oppure piegala tu e regalala a qualcuno."],
    ["g17", 2, "lingua", "Chiedi la strada in un kōban", "È il piccolo posto di polizia di quartiere. Solo se la strada ti serve davvero.", ["駅はどこですか", "Eki wa doko desu ka", "Dov’è la stazione?"]],
    ["g18", 2, "occhi", "Raccogli tre timbri di stazione", "Cerca il tavolino con il tampone, vicino ai tornelli."],
    ["g19", 2, "coraggio", "Fatti scrivere un goshuin", "Il sigillo a mano di un tempio. Serve il quadernetto apposta."],
    ["g20", 1, "cibo", "Trova un KitKat dal gusto mai visto", "Fallo assaggiare a tutti e fatti dare un voto."],
    ["g21", 1, "coraggio", "Premi il tasto misterioso del bagno", "Uno di quei bottoni suona. Trovalo."],
    ["g22", 1, "lingua", "Di’ «itadakimasu» prima di mangiare", "Mani giunte, a ogni pasto, per tutto il giorno.", ["いただきます", "Itadakimasu", "Ricevo con gratitudine"]],
    ["g23", 3, "gente", "Vinci a sasso, carta, forbici con una persona del posto", "Al meglio di tre, se ha voglia di giocare.", ["じゃんけんぽん", "Jan-ken-pon", "Sasso, carta, forbici"]],
    ["g24", 2, "lingua", "Scrivi il tuo nome in katakana", "A mano, e fatti dire se si legge."],
    ["g25", 1, "lingua", "Conta fino a dieci in giapponese", "A memoria, davanti a qualcuno.", ["いち、に、さん", "Ichi, ni, san", "Uno, due, tre"]],
    ["g26", 2, "coraggio", "Spedisci una cartolina a casa", "Scritta, affrancata e imbucata oggi."],
    ["g27", 3, "occhi", "Trova un distributore che non vende bibite", "Esistono. Ed esistono cose molto strane."],
    ["g28", 4, "occhi", "Trova un palazzo senza il quarto piano", "Il quattro porta male: guarda i bottoni degli ascensori."],
    ["g29", 2, "lingua", "Di’ grazie venti volte in un giorno", "Ogni volta a una persona diversa. Il conto lo tieni tu.", ["ありがとうございます", "Arigatō gozaimasu", "Grazie mille"]],
    ["g30", 5, "coraggio", "Torna a casa con lo stesso ombrello", "Comprato qui, mai perso, mai scambiato."],
  ],
  mondo: [
    ["w1", 1, "gente", "Impara a dire buongiorno nella lingua del posto", "E usalo con tre persone diverse, prima di pranzo."],
    ["w2", 1, "gente", "Fatti insegnare a dire grazie da chi abita qui", "Non da un traduttore. Poi ripetilo finché ti dicono che va bene."],
    ["w3", 2, "cibo", "Ordina la cosa sul menu che non sai che cos’è", "Prima controlla le allergie. Poi niente domande."],
    ["w4", 1, "cibo", "Assaggia un dolce che a casa non esiste", "Poi convinci un’altra persona ad assaggiarlo."],
    ["w5", 2, "cibo", "Compra la merenda in un supermercato", "Solo cose con un’etichetta che non sai leggere, o mai viste prima."],
    ["w6", 2, "gente", "Fatti consigliare un posto che non è nelle guide", "Lo sceglie chi ci vive. E poi ci andate davvero."],
    ["w7", 3, "gente", "Fatti raccontare una storia di questa città", "Da qualcuno che ha almeno il doppio della tua età."],
    ["w8", 1, "occhi", "Trova qualcosa del colore dei tuoi vestiti", "Deve essere più grande di te."],
    ["w9", 1, "occhi", "Trova la porta più bella della città", "Fatti una foto davanti, come se fosse casa tua."],
    ["w10", 2, "occhi", "Rifai una foto famosa di questa città, ma sbagliata", "Stessa inquadratura, posa ridicola."],
    ["w11", 2, "occhi", "Trova cinque gatti", "Veri, dipinti o di pietra: valgono tutti."],
    ["w12", 3, "occhi", "Guarda la città dall’alto senza pagare", "Un belvedere, un tetto, una collina: trovane uno."],
    ["w13", 2, "coraggio", "Attraversa un quartiere intero senza mappa", "Si parte da un punto e si arriva a un altro. Vietato guardare il telefono."],
    ["w14", 3, "coraggio", "Balla dove c’è musica dal vivo", "Almeno trenta secondi, anche malissimo."],
    ["w15", 2, "coraggio", "Regala qualcosa di italiano a chi ti aiuta", "Una caramella, una moneta, un disegno. Con un sorriso."],
    ["w16", 1, "coraggio", "Per un’ora di’ di sì a ogni proposta", "Se è sicura e legale. Nessuno deve accorgersene."],
    ["w17", 2, "lingua", "Conta fino a dieci nella lingua del posto", "A memoria, davanti a qualcuno."],
    ["w18", 3, "lingua", "Ordina tutto nella lingua del posto", "Dal saluto al conto. Indicare il menu vale."],
    ["w19", 3, "lingua", "Impara uno scioglilingua locale", "Fattelo insegnare e dillo tre volte di fila."],
    ["w20", 2, "lingua", "Trova una parola che in italiano non esiste", "Fattela spiegare e usala per tutto il giorno."],
    ["w21", 4, "gente", "Fatti insegnare un gesto che qui capiscono tutti", "E spiega in cambio il più italiano che conosci."],
    ["w22", 4, "coraggio", "Mezza giornata seguendo solo i consigli di chi incontri", "Ogni tappa la sceglie una persona diversa."],
    ["w23", 4, "occhi", "Guarda l’alba dal posto più bello della città", "Se convinci qualcuno a venire con te, ancora meglio."],
    ["w24", 4, "cibo", "Pranzo completo in quattro posti diversi", "Antipasto, piatto, dolce, caffè. Tutti a piedi."],
    ["w25", 3, "cibo", "Trova il piatto che qui mangiano solo a casa", "Chiedi, cerca, insisti con gentilezza."],
    ["w26", 3, "coraggio", "Canta una canzone del posto", "Almeno il ritornello, davanti a qualcuno che la conosce."],
    ["w27", 5, "occhi", "Ritrova il punto esatto di una foto d’epoca", "Una foto di almeno cinquant’anni fa. Rifalla uguale."],
    ["w28", 5, "gente", "Incontra per caso la stessa persona due volte", "In due giorni diversi. Al secondo incontro si saluta."],
    ["w29", 5, "coraggio", "Fatti applaudire da persone che non conosci", "Non importa come. Importa che sia per una cosa bella."],
    ["w30", 4, "gente", "Fai un complimento sincero a cinque persone", "Che non conosci, nella loro lingua."],
  ],
};

// "Kyōto " e "kyoto" sono la stessa città; in italiano si scrive anche Kioto e Tokio
const ALTRI_NOMI: Record<string, string> = { kioto: "kyoto", tokio: "tokyo" };
export const chiaveCitta = (nome: string) => {
  const c = nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");
  return ALTRI_NOMI[c] ?? c;
};

export type Tappa = { city: string; lat: number | null; lng: number | null };
const inGiappone = (t: Tappa) => t.lat != null && t.lng != null && t.lat > 24 && t.lat < 46 && t.lng > 129.7 && t.lng < 146;   // come inJP in kippu.js
const scritta = (citta: string) => Object.hasOwn(LIBRO, citta) && citta !== "giappone" && citta !== "mondo";
const daLibro = (gruppo: string, citta = ""): Missione[] =>
  LIBRO[gruppo].map(([id, diff, tipo, testo, nota, frase]) => ({ id, citta, diff, tipo, testo, nota, ...(frase ? { frase, lingua: "ja-JP" } : {}) }));

// Le missioni scritte a mano che valgono in quella tappa; senza tappe, quelle per tutto il mondo
export function missioniDi(t?: Tappa): Missione[] {
  if (!t) return daLibro("mondo");
  const citta = chiaveCitta(t.city);
  if (scritta(citta)) return [...daLibro(citta, citta), ...daLibro("giappone")];
  return daLibro(inGiappone(t) ? "giappone" : "mondo");
}

// Sotto che nome Gemini le scrive e si conservano: di Valencia e Santiago ce n'è più d'una, quindi conta anche dove sta (al grado).
// null = le abbiamo già a mano, o non sembra il nome di una città: a Gemini non va
export function chiaveGemini(t: Tappa): string | null {
  const citta = chiaveCitta(t.city);
  if (scritta(citta) || !/^[\p{L}][\p{L}\p{M}' .’-]{1,59}$/u.test(t.city.trim())) return null;
  return `${citta}|${t.lat == null || t.lng == null ? "" : `${Math.round(t.lat)},${Math.round(t.lng)}`}`;
}
