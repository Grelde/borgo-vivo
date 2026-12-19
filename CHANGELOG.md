# Changelog

## v208 – 2026-12-19
Misure di prestazioni e due correzioni dei punti più lenti della simulazione (nessuna regola di gioco cambia).
- **Pannello prestazioni nel gioco:** Maiusc+P, oppure `?perf` in fondo all'indirizzo (toccandolo copia i numeri). Ogni 1,5 s mostra durata del fotogramma (media, p95, peggiore, fotogrammi sopra 33 ms), CPU divisa in **simulazione / aggiornamento scena / invio al disegno** (con picchi), chiamate di disegno, triangoli, geometrie, texture, abitanti, edifici e modelli, e un verdetto: se il limite è CPU (e quale parte) o la scheda grafica. Spento non costa nulla.
- **`scripts/bench-sim.js`:** misura la sola simulazione in Node su un paese grande (ms per passo: media, picco, p99). Con `PROFANNO=2 PROFFRAZ=0.2` scrive un profilo di CPU in `/tmp/prof2.cpuprofile`.
- **Correzione 1, banchi del mercato (`spawnStall`):** quando la zona mercato era piena, ogni casa con merce in più rifaceva ogni secondo una somma cumulata su tutta la mappa e ordinava decine di migliaia di posizioni: **58% del tempo di simulazione** in un paese grande. Ora cerca solo attorno al mercato (finestra 22, poi 60 celle) e, senza posto, la casa riprova dopo mezza giornata. Le 14 posizioni più vicine al mercato sono le stesse di prima.
- **Correzione 2, ampliamento dei giardini (`expandGarden`, `claimLane`):** ogni prova era un flood-fill dell'intera mappa, ripetuto anche se già fallita e fatto due volte (raggiungibilità e porte). Ora i fallimenti sono ricordati finché gli edifici non cambiano, il controllo di forma viene prima e il flood si fa una volta sola.
- **Risultati (paese di ~200 abitanti, solo simulazione, Node):** primo anno, passo medio 0,34 → 0,11 ms e p99 12 → 2,6 ms; stesso tratto del secondo anno 11,0 s → 6,9 s di CPU. Restano picchi (fino a ~25 ms, una volta al secondo di gioco, dentro `tick1`).
- **Prossimo candidato:** `marketTick` → `route` → `astar` (nel test `mercato.js` è il 74% del tempo: cammini verso i banchi che falliscono o sono lunghi). Non toccato.
- Test nuovo: `tests/prestazioni-render.js` (il pannello si accende, scrive il rapporto e si spegne). Passano: ceti, smoke-prebegin, smoke-render, prestazioni-render, castello, castello-livelli, mercato, vendita-banco, giardini-lavori. Falliscono anche sulla base: densita, lotti. Non eseguiti: population, legna.
- **Non verificato in un browser:** il pannello a schermo (posizione e leggibilità su telefono) e i numeri reali di fotogramma/GPU: proprio per questo c'è il pannello.

## v207 – 2026-12-18
Funzione nuova: **il castello cresce col villaggio** (mura a gomito, livelli del Mastio, cortile, feste, gioia di chi vive dentro e vicino alle mura).
- **Mura modellabili:** la cortina si trascina anche **in diagonale**: la cinta gira a gomito (asse dominante per primo) e all'angolo compare da sola una **torre d'angolo**; in linea retta resta la fila di cortine. L'anteprima mostra tratti e torre. Interpretazione mia di «modellare le mura»: se intendevi altro (mura curve, diagonali vere), dimmelo.
- **Il Mastio ha tre livelli:** Maniero (titolo 5, cinta fino a 1200 celle, difesa +15%), Castello (titolo 6, 2400 celle, +25%) e Cittadella reale (titolo 7, 3500 celle, +35%). Il pulsante **Amplia il Mastio** paga legno, pietra, assi e denari; il titolo lo sblocca, e un avviso ricorda quando il villaggio può ampliare. Una cinta più vasta del livello non conta come chiusa («troppo vasta»). Il modello cresce: secondo piano, tetto più alto, stendardi.
- **Cortile aperto agli abitanti:** con la cinta chiusa, metà delle visite sociali va nel cortile del castello (`courtSpot`) invece che in piazza.
- **Feste del castello:** dal Mastio (cinta chiusa) si indice una festa nel cortile, con raggio e gioia maggiori di quelli della piazza (60/75/90 celle per livello).
- **Gioia:** le case **dentro** le mura (+4/+5/+6 per livello) e **vicino** alle mura (entro 8 celle, +2/+3/+4) sono più contente; i due bonus si sommano.
- Test: `tests/castello-livelli.js` (gomito, livelli, titolo, costi, gioia dentro/vicino/lontano, limite di cinta, festa, cortile); `castello.js` aggiornato (difesa per livello), `castello-render.js` ora seleziona anche Mastio lv 2 e 3. Passano: castello, castello-livelli, castello-cantiere, castello-render, ceti, smoke-prebegin, smoke-render, specialization. Non eseguiti: population, legna (lenti). Falliscono anche sulla base (già prima di v207): difesa, save-render, save; manutenzione supera il tempo.
- **Non verificato in un browser WebGL:** aspetto di Mastio lv 2/3, anteprima del gomito, decorazioni della festa nel cortile, visite nel cortile, pulsante Amplia.

## v206 – 2026-12-14
Funzione nuova: **il castello a moduli** (prima fetta: Mastio, cinta a segmenti e porta).
- **Quattro progetti nel ramo Difesa, titolo 5 (Terra murata):** Mastio (dopo l'armeria), Cortina muraria (6×2), Torre d'angolo (4×4) e Porta del castello (6×2), dopo il Mastio e la cortina. Costano molta pietra, calce e assi; nessuno ha addetti. Il Mastio conta come bisogno di sicurezza del livello 4.
- **Cinta libera:** si traccia a pezzi. La cortina si posa **trascinando in linea retta** (una fila di tratti, con l'asse dominante; con un clic solo un pezzo, ruotabile con R); le torri d'angolo e la porta si appoggiano alle sue estremità. La porta ha una **corsia libera di 2 celle** in mezzo: è l'unico passaggio, gli abitanti ci passano.
- **Cinta chiusa:** ogni giorno (e a ogni pezzo finito) il gioco guarda se i pezzi **finiti** chiudono la cinta attorno al Mastio (acqua conta come muro; porta in cantiere no). Con la cinta chiusa: difesa contro le razzie +20%, il Mastio è un rifugio (i cittadini entro 48 celle non sono chiamati alle armi e metà del bottino è in salvo) e +2 di gioia alle case di livello 2 o più entro 60 celle. La scheda del Mastio dice se la cinta è chiusa o aperta e quanti pezzi sono finiti.
- **Regole di posa:** nessun pezzo può chiudere fuori il Mastio o un edificio vicino (entro 70 celle): se si prova, il messaggio dice di lasciare la porta.
- **Cose da sapere:** i pezzi della cinta non chiedono manutenzione (decine di tratti prosciugherebbero gli attrezzi); la torre d'angolo non spara ancora; le vecchie «Cinta muraria e porte» (v192) restano com'erano.
- Test nuovi: `tests/castello.js` (cinta aperta senza porta, chiusa con la porta, corsia libera, effetti, salvataggio, demolizione), `tests/castello-cantiere.js` (operai veri che costruiscono mastio, cortine, torri e porta) e `tests/castello-render.js` (modelli e schede in tutte le rotazioni). Passano come prima `ceti.js`, `albero.js`, `albero-derivati.js`, `costi-menu.js`, `menu-costruzione.js`, `mura.js`, `regno.js`, `guida.js`, `insegne.js`, `smoke-prebegin.js`, `specialization.js`. Già falliti prima di questa versione e non toccati: `difesa.js` (il fabbro non forgia le armi attese), `save-render.js` (1 controllo) e `save.js` (lo stato riesportato non è identico byte per byte: succede anche sulla v205.2 con gli stessi semi); `manutenzione.js` va oltre i 280 s anche sulla v205.2. Non rilanciati: `population.js` e `legna.js` (lenti) e il resto della suite.
- **Non verificato in un browser WebGL:** aspetto di mastio, cortine, torri e porta, ghost della posa a trascinamento, ritmo della costruzione con operai veri (provato solo con pezzi messi già finiti).

## v205.2 – 2026-12-08
Ritocco dell'ovile: con più ovili nello stesso pascolo i recinti non si sovrappongono più, e il modello finito non ripete la staccionata.
- **Recinti separati:** prima ogni ovile si calcolava il suo recinto da solo (fino a 90 celle di pascolo): con due o più ovili vicini i recinti si sovrapponevano e la staccionata di uno correva dentro il paddock dell'altro, con pecore e steccati ammassati. Ora il pascolo si **divide tra gli ovili finiti**: ognuno parte dalla sua impronta e conquista una cella alla volta (a giri) senza prendere quelle di un altro; ogni recinto resta un'unica zona connessa con l'impronta dentro, al massimo 90 celle libere. Vale anche per i **salvataggi vecchi** (all'apertura i recinti sovrapposti si rimettono in ordine).
- **Quando cambia il riparto:** si completa un nuovo ovile (i vicini cedono le celle che confinano con lui) oppure ne viene demolito uno (i vicini si riprendono il pascolo liberato); recinti e pecore si rifanno da soli.
- **Modello dell'ovile finito:** una volta costruito la staccionata la fa il recinto del pascolo, quindi il modello non disegna più il suo steccato interno né le cinque pecore ferme (si sommavano a quelle che passeggiano): restano la capanna col tetto di paglia, una mangiatoia e una balla di fieno. Il cantiere mantiene lo steccato e le pecore.
- Nessun cambio alle regole di lana e latte: i pastori portano le pecore su celle a caso del proprio recinto; cambia solo il numero di celle quando due ovili condividono lo stesso pascolo.
- Test: `tests/ovile-recinti.js` (4 ovili nello stesso pascolo: nessuna cella in comune, recinti connessi, pecore nel proprio recinto, demolizione, salvataggio vecchio); su codice vecchio fallisce con 6 coppie sovrapposte. Non verificato in un browser WebGL (aspetto dei recinti, della mangiatoia e del fieno).

## v205.1 – 2026-12-08
Ritocco di bilanciamento: la natalità era troppo alta (in una partita 102 bambini su 192 abitanti).
- **Causa:** ogni coppia poteva fare un figlio ogni ~5 giorni dai 17 ai 50 anni, senza limite di figli, con +2 oltre i posti della casa.
- **Ora** (`birthTick`, costanti `BIRTH_AGE`, `BIRTH_KIDS`, `BIRTH_OVER`): si nasce solo se i genitori hanno meno di 42 anni, se in casa c'è posto (al massimo 1 oltre i posti, prima 2), con al massimo 4 figli contemporaneamente in casa e una probabilità che cala a ogni figlio già presente. L'editto «Incentivo alle nascite» resta un bonus.
- Misura (annata 1, stessa partita di prova): bambini 46% → 34% della popolazione, mai più di 3 figli per casa.
- Test: `tests/natalita.js`. Non verificato in un browser. Da vedere giocando: l'equilibrio a lungo termine.

## v205 – 2026-12-08
Cambio di regole: le botteghe che fanno più cose hanno una **priorità di produzione**, e le armi del fabbro sono più scadenti di quelle dell'armaiolo.
- **Priorità di produzione:** nella scheda della **Fucina del fabbro** («Armi grezze» / «Attrezzi») e dell'**Armeria** («Armi» / «Armature») un selettore sceglie cosa fare per primo (`b.prio`, `Sim.setPrio`, `Sim.PRIO`). Il predefinito è il comportamento di prima (il fabbro forgia prima le armi quando la caserma ne ha bisogno; l'armaiolo le armature solo con le armi al completo). Con «Attrezzi» il fabbro forgia armi solo quando il deposito degli attrezzi è pieno; con «Armature» l'armaiolo forgia armature (2 barre + 1 cuoio) anche se le armi non bastano ancora. Il valore si salva con l'edificio.
- **Armi grezze:** ogni arma del fabbro è *grezza* (`S.wcrude`, conteggio entro `S.stock.weapons`). Chi la impugna vale `FRATIO.crude` (4/3) invece di 5/3 (bonus da armato dimezzato) e al ritorno dalla battaglia l'arma si spezza con probabilità 35% (`CRUDE_BREAK`); l'arma dell'armaiolo si spezza il 5% delle volte (`FINE_BREAK`, prima non si spezzava mai). Vale per la difesa della città e per i rinforzi (`aidDepart`).
- Test: `tests/priorita-bottega.js`. Non verificato in un browser: aspetto e funzionamento dei pulsanti del selettore.

## v204 – 2026-12-08
Cambio di regole: le famiglie con una bottega in casa vendono per denaro ciò che producono; la legna e il resto del giardino restano al baratto, su un banco diverso.
- **Banco di bottega:** una famiglia con fabbro, panettiere, tessitore o sarto in casa ha un **secondo banco** (telo dorato, sul bancone attrezzi, tessuto e farina) che vende **solo i prodotti della bottega** (attrezzi, pane, tessuto, abiti) e **solo per denaro**. È uno `stall` con `shop:true` (`h.shopStall`); il banco di prima (`h.stall`) resta quello del **baratto**, con legna, cibo e prodotti del giardino.
- **Chi paga:** la famiglia che compra, dalla propria cassa (`h.cash`); il bottegaio incassa all'arrivo del compratore (anche in `h.wk`). Prezzi in monete d'argento al pezzo (`MKT_PRICE`): attrezzi 3, pane 1, tessuto 2, abiti 5. Senza denari non si compra: i prodotti di bottega non si ottengono più in baratto. La cassa cittadina non entra; la Merceria compra dai non-dipendenti del Re come prima.
- **Chi ha una bottega:** non usa i propri prodotti come moneta di baratto; la legna e le merci del giardino le baratta normalmente al banco del baratto; se non ha nulla da barattare e ha denari, compra a denaro al banco del baratto.
- **Annullamenti:** se il banco viene demolito mentre il compratore è in viaggio, i soldi gli tornano (`dropMarket`). Anche demolire la casa toglie entrambi i banchi.
- **Scheda e messaggi:** il banco di bottega mostra merce e prezzi; nuovo messaggio alla prima vendita; nel pannello Barter compare «Vendite al banco» (`stats.marketSales`, `marketCash`; i salvataggi vecchi partono da zero).
- **Test:** nuovi `tests/vendita-banco.js` (acquisto a denaro, cassa del fabbro, nessun baratto degli attrezzi, nessun acquisto senza denari, due banchi distinti) e `tests/baratto-legna-bottega.js` (la legna del fabbro si baratta). Già falliti prima di questa versione e non toccati: `animazioni-edifici.js`, `commercio.js` (attrezzi in Magazzino), `merceria.js` (molto lento) e il crollo della popolazione al 2° anno in `population.js`.
- Non verificato in un browser WebGL (aspetto del banco dorato e scheda del banco mai visti a schermo; solo la logica di simulazione).

## v203 – 2026-12-08
Cambio di regole: i briganti rubano solo ciò che c'è nell'edificio che attaccano.
- **Granaio:** solo cibo (le scorte più grandi per prime, fino a 12 + 3 × livello pezzi).
- **Centro Cittadino:** solo oro (fino a 10 × livello monete; prima erano 4 × livello insieme a legno e pietre).
- **Magazzino** (e merceria): solo materiali, legno e pietre come prima (8 + 2 × livello e 5 + livello).
- Prima ogni assalto portava via un po' di tutto, qualunque fosse l'edificio colpito. `lootKind` sceglie in base al bersaglio del predone; senza bersaglio valido vale il magazzino.
- **Recupero (v120):** il bottino a terra può contenere qualunque merce; il popolo lo riporta dove deve stare: oro al Centro, cibo al granaio più vicino, materiali al magazzino. Sacco, legna, sassi, monete e ora anche un cesto di cibo a terra. I salvataggi con bottini della v120 si caricano come prima.
- Torre-rifugio e ferrate agiscono su tutti e tre i tipi di bottino come prima.
- **Test:** `tests/bottino.js` (26 controlli: aggiunti i tre tipi di bersaglio e il recupero del cibo e dell'oro); `tests/rifugio.js` e `tests/ferrate.js` ora misurano il furto in un magazzino.
- Non verificato in un browser WebGL (cesto di cibo a terra mai visto a schermo; solo la logica di simulazione).

## v202.5 – 2026-12-08
Ritocco dei Progetti del Re: ogni mestiere dice **che vantaggio dà**, scritto per intero e con l'etichetta di dove si vede.
- **Scheda del progetto:** sotto il nome compare sempre la riga **«Vantaggio:»** con una etichetta colorata: **Borgo** (effetto diretto su abitanti, lavoro e scorte), **Commercio** (denari e mercanti), **Fede** (Fede e Favori della Curia), **Difesa** (briganti, lupi, feriti) e **Filiera** (anello di una catena). Prima il vantaggio stava in una descrizione tagliata a 130 caratteri e chi guardava il Cestaio (o il Reteiaio, il Chiodaio…) non vedeva mai il bonus.
- **Mestieri «Filiera»** (Cava d'argilla, Miniera, Carbonaia, Fornace, Calcinaio, Altoforno, Granaio, Salina, Ovile, Mulino, Maceratoio, Tessitore, Filatoio, Tintoria, Follone, Conceria): la scheda dice a cosa servono e aggiunge **«Sblocca:»** con i mestieri che si aprono dopo di loro.
- **Attività della chiesa** (Elemosina, Birra, Fiera, Scuola nel portico, Torre-rifugio, Foresteria, Scriptorium): prima la scheda non aveva alcuna descrizione, ora c'è il vantaggio.
- **Dati:** `PROJ_GAIN` e `GAIN_CATS` in `src/sim.js` (esportati, con `projUnlocks`). **Regola per chi aggiunge un edificio all'albero:** scrivere anche la sua riga in `PROJ_GAIN`; `tests/vantaggi.js` fallisce se manca, se la categoria non esiste o se il testo è vuoto o troppo lungo.
- **Correzione:** nell'albero `PROJ` Ufficio delle tasse, Stazione di posta e Cinta muraria comparivano due volte (le schede erano doppie nel ramo Commercio e Difesa). Ora una volta sola; `tests/vantaggi.js` controlla che non ci siano voci doppie.
- Test: nuovo `tests/vantaggi.js`; `tests/progetti-re.js` verifica la riga Vantaggio, l'etichetta e «Sblocca»; `tests/cestaio.js` ora prova il +1 pezzo su un abitante che non lavora al Magazzino (prima prendeva il primo abitante, che lì ha già il carretto, e falliva).
- Non cambiano i numeri di gioco: i vantaggi scritti sono quelli già in vigore (descrizioni riprese dai suggerimenti degli edifici).

## v202.4 – 2026-12-03
Correzione: la Carbonaia restava ferma con poco legno anche quando servivano pece e potassa, e il carbone non si vedeva nella scheda Risorse.
- **Quando lavora la Carbonaia:** serve legno nel magazzino (almeno 3) e, in più, o il legno è abbondante (30 o più), o c'è un cliente che aspetta: carbone alla fonderia (sotto 6), **pece** al cantiere navale (sotto 4), **potassa** al saponificio o alla vetreria (sotto 4). Prima contavano solo il legno abbondante e la fonderia: senza fonderia e con meno di 30 legni la carbonaia non partiva mai e l'addetto andava ad aiutare un'altra famiglia, e pece e potassa (che escono dalla carbonaia, una ogni 2 e una ogni 3 cicli) non arrivavano. Fornaci, vasaio, tegolaio e simili usano il legno se manca il carbone, quindi non la fanno partire.
- **Scheda Risorse:** con una Carbonaia costruita il Carbone compare sempre, anche a zero (prima la riga spariva finché non ce n'era almeno uno).
- Il pannello Osserva della Carbonaia ora spiega cosa serve per partire.
- Test: nuovo `tests/carbonaia.js` (la carbonaia resta ferma senza clienti e con poco legno; parte per fonderia, cantiere navale, saponificio o vetreria).

## v202.1 – 2026-12-03
Correzione della v202: la griglia che si vedeva davvero era quella dei **livelli informativi**, che nella v202 non avevo toccato.
- **Perché non si vedeva la differenza:** scegliendo la zona residenziale, agricola o forestale (e pozzo, cava, miniera) il gioco accende da solo la mappa della **fertilità del suolo** (o delle falde), disegnata con un quadratino per cella: bordi a gradini e fughe tra le celle su tutto il terreno. La v202 aveva ammorbidito zone, sponde, strade ed edifici, non questi livelli.
- **Livelli morbidi** (`smoothLayer`): fertilità, falde acquifere e attrattiva diventano un campo continuo (un pixel per cella, sfumato con un filtro 3×3 sul colore premoltiplicato e ingrandito con interpolazione): niente più quadratini né fughe.
- **Campi coltivati:** la terra ha il contorno morbido (come le zone) e i solchi si accorciano ai bordi esterni.
- **Anteprima di piazzamento** (edifici, zone, strade): scivola verso la cella invece di saltare da una all'altra. Resta un rettangolo per le zone, perché è il gesto di disegno. La posizione vera dell'edificio resta sulla cella (regola di gioco invariata).
- Test: `tests/gridless-render.js` ora copre anche i livelli morbidi. Non verificato di nuovo in un browser dopo questa modifica.
- Cantieri leggibili (v202.2): la scheda di un edificio in costruzione (e di una casa con lavori in corso) mostra **cosa manca**: barre «Materiali %» e «Lavori %», per ogni materiale (legno, pietra, assi, mattoni, calce, con il suo disegno) i pezzi consegnati sul totale, quanti sono già in viaggio e quanti mancano, la riga «Mancano: …», l'avviso quando i lavori sono fermi in attesa di materiali e il numero di operai al lavoro. Test: `tests/cantiere.js`. Non verificato in un browser con WebGL.
- Casa unita e scheda di salita di livello (v202.3): (1) l'area di clic di una casa unita a un'altra ora copre la casa **e le ali nuove**, e a fine fusione il modello viene ricostruito subito (prima restava quello del cantiere); non sono riuscito a riprodurre il problema senza un browser, quindi se dopo la fusione la casa non si seleziona ancora, segnalarlo. (2) Il titolo «Per salire di livello» mostrava il contatore interno (0/25) e sembrava contraddire «Requisiti 1/4»: ora il titolo dice i **requisiti soddisfatti** (es. 1/4) e dentro c'è la riga «Avanzamento: n/25 controlli», che sale solo quando tutti i requisiti sono soddisfatti. Non verificato in un browser con WebGL.

## v202 – 2026-12-03
Aspetto organico («gridless»): il gioco non mostra più la griglia. Solo grafica: la simulazione resta a celle (occupazione, percorsi, zone, ingressi), nessuna regola cambia.
- **Zone disegnate** (residenziale, agricola, mercato, pascolo…): niente più blocchetti e bordo a scaletta. Il contorno è una curva morbida e irregolare (`softLoops` in `src/render.js`: bordo delle celle concatenato in anelli, rumore deterministico sui vertici dal seme, angoli arrotondati) con lo stesso riempimento e il bordo tratteggiato di prima. Vale anche per le zone di caccia e pesca, il bosco protetto, l'impronta scura sotto gli edifici e le **sponde** di laghi, fiumi e mare (l'acqua si disegna in un solo contorno, con guado e mare sopra: nessuna fessura).
- **Strade del giocatore:** seguono curve morbide come i sentieri (`curveOn`), con un orlo più scuro, invece di segmenti spezzati sui centri delle celle.
- **Edifici:** ognuno ha una piccola rotazione propria (laboratori e botteghe fino a ±4°, case fino a ±1,7°), stabile nel tempo perché dipende dal seme e dal numero dell'edificio (`freeYaw`). Restano dritti i pezzi che devono combaciare (mura, acquedotto, chiusa, ruota, piazze, giardini decorativi, pozzo, bancarelle, tende, torri, chiese e simili) e tutte le costruzioni più grandi di 7 celle. Occupazione, ingresso e cantiere non si muovono.
- **Abitanti:** chi cammina ha una corsia propria (scarto laterale fino a ~0,17 unità, con un lieve ondeggiare), quindi non marciano più tutti sul centro delle celle. Da fermi o al lavoro lo scarto torna a zero, così ingressi e postazioni restano al loro posto.
- **Grafica leggera:** i contorni hanno metà dei punti. Il terreno si ridisegna al più ogni 350 ms come prima; nel caso peggiore provato (cinque zone a scacchiera su 80×50 celle) il lavoro in JavaScript passa da circa 6 a 9 ms per ridisegno.
- Test: nuovo `tests/gridless-render.js` (anelli chiusi, con buchi, in diagonale, stabili; rotazione piccola e deterministica; drawGround senza coordinate non valide). Passano `smoke-prebegin`, `smoke-render`, `specialization`, `ceti`, `population`, `legna`, `mobile-ui`, `ambiente-render`, `censimento-render`, `cloud-render`, `magazzino-grafica`, `insegne`, `pannelli`, `strade`, `ponti`, `mura`. Restano rossi, identici alla v201.1, `animazioni-edifici`, `commercio-render`, `save-render`, `workshops-render` e `lotti`; `densita` supera i 280 s (non carica `render.js`).
- Non verificato in un browser con WebGL: come appaiono davvero contorni, sponde e orli delle strade (e se il rumore dei vertici va ritoccato: `amp` e `iters` nelle chiamate a `softLoops`), né su telefono o iPad. Non toccati i livelli informativi (fertilità, attrattiva, censimento, campi), che restano a celle perché mostrano dati per cella. Prossimi passi possibili: edifici piazzabili a precisione sub-cella e percorsi senza celle (cambio di motore, non fatti qui).

## v201 – 2026-12-03
Telefono e tablet: pannelli ridimensionabili, opzioni, protezione dalle ricariche del browser.
- **Colonna dei pulsanti a destra** (bussola, ruota, zoom, progetti, libro…): non esce più dallo schermo. Se non c'è abbastanza altezza va a capo in più colonne (prima su iPad restava tagliata e non scorreva; sul telefono in orizzontale era un blocco enorme).
- **⚙ Opzioni** (nella barra in alto, accanto alla musica): **dimensione dei pannelli** Automatica / Normale / Compatta / Minima. Cambia colonna dei pulsanti, scheda dell'edificio, obiettivi, livelli, menu di costruzione e categorie; la barra in alto resta com'è. In Automatica: telefono 78%, tablet 85%, computer 100%. La scelta si ricorda. Le schede spostate a mano restano al loro posto anche con la nuova scala.
- **Grafica leggera** (opzione): risoluzione 1×, niente antialias, ombre più piccole e più rade e, dopo aver ricaricato, terreno a 1024 px invece di 2048. Per i dispositivi con poca memoria.
- **Ricariche inattese del browser** (iPad: «si riavvia ogni 30 secondi»): non è il gioco a ricaricarsi (nel codice non c'è nessun reload); di solito è Safari che chiude la pagina quando finisce la memoria. Ora il gioco se ne accorge: riprende da solo dall'ultimo salvataggio automatico, su touch salva ogni 20 secondi invece di 60, dopo due ricariche accende da sé la grafica leggera, e in ⚙ Opzioni scrive quante volte è successo e dopo quanti secondi di gioco.
- Sistemati i test che altre versioni avevano lasciato rossi: disegni mancanti per Lizza e Scuola, merci Intonaco e Grate senza gruppo.
- Test: `tests/mobile-ui.js` (telefono in piedi e in orizzontale, iPad, schermo grande, tre dimensioni). Non verificato su un vero iPad/Pixel né con WebGL.
- Dimensione dei pannelli estesa a tutto (v201.1): oltre a colonna dei pulsanti, scheda dell'edificio, avanzamento del livello e menu di costruzione, ora seguono la scelta di ⚙ Opzioni anche i **messaggi** (toast), le **finestre** (Progetti del Re, schede, messo, Libro, opzioni) e la legenda; la barra in alto resta com'è. Test ampliato in `tests/mobile-ui.js`. I suggerimenti nativi del browser (il testo che compare fermando il mouse su un pulsante) li decide il sistema e non si possono ridimensionare. Non verificato su un vero telefono/iPad.

## v200 – 2026-12-02
Prestazioni: meno lag nel disegno (solo grafica, nessun cambio di regole).
- **Ombre ogni 3 frame:** la camera d'ombra è fissa sulla mappa e ogni mesh con ombra costava due passaggi di disegno per frame; ora la mappa delle ombre si ridisegna a un frame su tre (`SH_EVERY`). Le ombre dei cittadini in movimento scattano un po' di più, quelle degli edifici non si notano.
- **Risoluzione adattiva:** se la media del frame supera 30 ms per 90 frame di fila il pixel ratio scende di 0,25 alla volta fino a 1 (sugli schermi ad alta densità è il costo maggiore); a 1 le ombre passano a un frame su sei. Non risale mai, per evitare oscillazioni.
- **Antialiasing solo dove serve:** disattivato con pixel ratio ≥ 2 (a quella densità i bordi seghettati non si vedono e costa molto).
- Non misurato in un browser WebGL: i guadagni sono stimati, non verificati.

## v199 – 2026-12-02
Cambio di regole: una casa sotto il 10% di condizione è inagibile.
- **Inagibile:** a meno del 10% la casa non ha più posti (`capOf` = 0), nessuno ci va ad abitare e non si ripara più con gli attrezzi.
- **La famiglia decide:** si trasferisce insieme in una casa con posto; se non c'è, i membri trovano posto da soli dove possono, e chi resta senza casa **lascia il villaggio dopo un giorno**.
- **Riparazione:** nella scheda compare «Ripara la casa in rovina»: è un cantiere (impalcatura, il costruttore porta i materiali) che costa più di una casa nuova (legno 8+2×livello, pietra dal livello 2, assi dal livello 4; la casa nuova costa 4 legno). A fine lavori la condizione torna al 70%.
- Test: nuovo `tests/rovina.js`. Non verificato in un browser WebGL (bottone e impalcatura).

## v198 – 2026-12-02
Cambio di regole: i difensori aspettano il nemico vicino al borgo, dopo le frecce delle torri, invece di andargli incontro in campo aperto.
- **Difetto:** appena c'era un nemico in campo i guerrieri uscivano e lo inseguivano ovunque, e i cittadini vicini al nemico erano chiamati subito: combattevano da soli, lontano dalle torri, e morivano.
- **I guerrieri aspettano:** escono dalla caserma ma vanno ad aspettare vicino all'edificio che il nemico vuole raggiungere (magazzino, centro, ovile, casa con animali), stato `mMuster` → `mWait`. Passano all'attacco (`mHunt`) solo quando un nemico arriva a `CHARGE_R` = 9 celle dalle case (`TOWNB`: case, magazzino, caserma, torri, piazza, granaio, locanda, pozzo): le torri (raggio `TOWER_R` = 24) hanno già cominciato a sparare. Attaccano solo chi è entro `ZONE_R` = 14 celle dal borgo (`FLEE_ZONE_R` = 30 per chi scappa col bottino); se non c'è più nessuno restano ad aspettare, e a fine minaccia tornano in caserma.
- **I cittadini sono l'ultima risorsa:** si chiamano solo quando un nemico è già dentro il borgo (`INNER_R` = 4 celle), dopo `CIT_DELAY` = 3 s di carica e solo se non ci sono guerrieri o se i guerrieri hanno già perso un terzo delle forze. Nel confronto delle forze contano i punti ferita rimasti (le frecce e i primi scontri riducono il nemico).
- **Il presidio** (v147) non cambia: il guerriero di guardia resta al bordo del suo lato e insegue come prima.
- **Effetto misurato** (8 assalti su un borgo di prova, solo logica): senza torri cadono 0 combattenti (prima 5) e i briganti uccisi sono 29 (prima 28); con due torri cadono 7 (prima 9) e i briganti uccisi sono 40 (prima 40). Il prezzo dell'attesa è un po' più di bottino rubato (450 contro 350 senza torri, 250 contro 200 con le torri). Si compensa con più torri e con il recupero del bottino (v120).
- **Test:** nuovo `tests/attesa.js` (17 controlli: attesa con nemico lontano e frecce già partite, carica vicino alle case, cittadini ultima risorsa, ritorno in caserma, niente inseguimento fuori zona). Aggiornato `tests/rifugio.js` (la chiamata alle armi richiede ora 3 secondi di carica). Restano le stesse mancanze di prima in `difesa` (1), `lupi` (5) ed `esercito` (3), già presenti nella v193.
- Non verificato in un browser WebGL (solo la logica di simulazione).

## v197 – 2026-12-02
Vista «Censimento degli edifici»: quanti edifici ci sono nel borgo, di che tipo e dove.
- **Pulsante 🏘️** tra i comandi in alto a destra: apre il pannello «Censimento del borgo». In cima il totale (finiti e in cantiere) e quante case ci sono; sotto, gli edifici per categoria del menu di costruzione (Abitazioni, Produzione, Botteghe, Servizi, Chiesa, Decorazioni, Svago, Difesa, Altri edifici) e per tipo, con l'icona, il numero dei finiti e, se ce ne sono, quanti sono ancora **in cantiere** (+n). Le **case** stanno a parte e mostrano il dettaglio per livello (capanne, case, case a due piani…).
- **Sulla mappa**, a pannello aperto, il terreno si scurisce e ogni edificio prende un'impronta del colore della sua categoria (tratteggiata se è un cantiere). Un clic su una riga **evidenzia quel tipo**: contorno oro, gli altri sbiadiscono, una freccia gialla sospesa sopra ogni edificio del tipo (si vede anche dietro gli altri), e la telecamera si porta sul primo. Altri clic sulla stessa riga passano all'edificio successivo; «✕ Togli l'evidenziazione» la cancella. Se l'ultimo edificio del tipo viene demolito, l'evidenziazione cade da sola.
- Il pannello si aggiorna da solo mentre il borgo cresce. Aprire i **Layer 🗺️** chiude il censimento e viceversa (occupano lo stesso posto); chiudendolo la mappa torna normale. Nessuna scorciatoia da tastiera (le lettere sono quasi tutte occupate).
- Solo lettura: non cambia regole, abitanti né salvataggi. `Sim.census()` (conteggi per tipo, case per livello, id degli edifici); la grafica sta in `src/render.js` (`refreshCensus`, `drawCensusGround`, `cenPick`). Test: `tests/censimento.js`, `tests/censimento-render.js`.
- Non verificato in un browser WebGL (aspetto del pannello, delle impronte a terra e delle frecce; su telefono la larghezza del pannello).

## v196 – 2026-12-02
Grafica: ogni mestiere si riconosce dalla sua insegna.
- Gli edifici di lavoro erano spesso scatole con il tetto, difficili da distinguere. Ora **ogni mestiere ha sul davanti un'insegna con il suo simbolo**: pagnotta (forno), botte (bottaio, vinaio), boccale (birraio, taverna), incudine (fabbro, chiodaio), pesce (pescatore, affumicatore), formaggio (casaro), bobina (tessitore, filatore, cordaio), moneta (zecca, ufficio delle tasse), stivale (calzolaio), campana, orologio, libro, pergamena, candela, mattoni, tegole, ruota (carradore), ferro di cavallo (maniscalco, sellaio), scudo (armeria), arco (arcaio), croce (cerusico, ospizio), vasca (bagni), corno (posta), squadra e compasso (gilda), lancia (lizza) e altri: 57 simboli per 84 tipi di edificio.
- In cima al palo c'è una **bandierina del colore del ramo dell'albero**: Legno e pietra arancio, Campi verde, Tessile viola, Chiesa oro chiaro, Difesa rosso, Commercio giallo, Vita azzurro. Da lontano si capisce di che famiglia è l'edificio.
- Restano come prima i monumenti e le strutture già inconfondibili (chiese, cattedrale, mulini, noria, chiusa, caserma, mura, ponti, pozzo…).
- Nessun cambiamento alle regole. Strumento nuovo: `node scripts/sagome.js [tipo]` disegna in ASCII la sagoma di un modello senza WebGL. Test: `tests/insegne.js` (ogni nuovo edificio con addetti deve avere un'insegna o stare nelle eccezioni).
- Non verificato in un browser WebGL: posizione, dimensione e aspetto reali delle insegne (verificati solo ingombri e sagome).

## v195 – 2026-12-02
Filiera dei mestieri e dei cantieri: Gilda dei mastri costruttori.
- **Gilda dei mastri costruttori** (Commercio, titolo 6, dopo merceria e ufficio delle tasse): con un capomastro al lavoro rinnova ogni **6 giorni** il suo statuto usando **1 scultura e 1 trave** del magazzino (scalpellino e bottega delle travi, titolo 4 e 6).
- Finché lo statuto vale **i cantieri avanzano il 30% più in fretta** e **i nuovi edifici costano il 10% in meno di legno e pietra (arrotondato)**.
- Ceti: luogo di lavoro del livello 4.
- Modello 3D con sede in pietra, insegna con squadra e compasso, pietre e travi, scheda e icona. Test: `tests/gilda.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v194 – 2026-12-02
Filiera della difesa e della festa: Lizza per i tornei.
- **Lizza per i tornei** (Difesa, titolo 6, dopo scuderia e armeria): con un maestro d'armi al lavoro e **in magazzino un cavallo, un'armatura e un arazzo** (non si consumano) è pronta. Viene da scuderia, armeria e arazziere (titolo 5, 4 e 6).
- **Ogni 10 giorni si tiene un torneo**: per 2 giorni **tutti gli abitanti hanno 4 di gioia in più** e la Curia concede **mezzo Favore**.
- Ceti: luogo di lavoro del livello 4 e bisogno «Statue, feste, tornei e opere d'arte» del livello 5.
- Modello 3D con campo recintato, tribuna con stendardi e barriera, scheda e icona. Test: `tests/lizza.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v193 – 2026-12-02
Filiera del commercio e dei cavalli: Stazione di posta.
- **Stazione di posta** (Commercio, titolo 6, dopo la locanda): con un corriere al lavoro e **almeno un cavallo e una sella nel magazzino** (non si consumano) è attiva. Cavalli e selle vengono da scuderia e sellaio (titolo 5 e 6).
- **Le carovane dei mercanti arrivano il doppio più in fretta** e **l'afflusso di visitatori sale di 3**.
- Ceti: luogo di lavoro del livello 3 (mercanti).
- Modello 3D con locanda di posta, insegna col corno, stalla e carretto, scheda e icona. Test: `tests/posta.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v192 – 2026-12-02
Filiera della pietra e della difesa: Cinta muraria e porte.
- **Cinta muraria e porte** (Difesa, titolo 6, dopo il fabbro di ferrate): un tratto di mura senza addetti. Costa **pietra, calce e assi** (con la malta si risparmia pietra come per le altre opere in pietra).
- **La difesa contro le razzie sale del 15% per tratto** (al massimo 2 tratti). **Le case entro 60 celle hanno 2 di gioia in più** dal livello 2.
- Ceti: bisogno «Sicurezza» del livello 4 (insieme a torre e caserma).
- Modello 3D con mura merlate e due torri di porta, scheda e icona. Test: `tests/mura.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v191 – 2026-12-02
Funzione nuova: **scegli tu cosa commerciare.**
- Nel registro delle rotte (clic sui Denari) c'è un nuovo pannello **«Cosa commerciare»**. Per ogni merce che i paesi comprano o vendono indichi da quanti pezzi il paese **vende** («Vendi sopra N»: tiene almeno N pezzi) e fino a quanti **compra** («Compra fino a N»). **auto** lascia decidere al paese come prima, **mai** esclude la merce, **⟲** torna all'automatico. − e + cambiano il valore (a passi di 1, 5, 10).
- La scelta del giocatore ha la precedenza sulle regole automatiche: vale anche per le assi senza falegnameria e per gli abiti o gli attrezzi senza bisogno delle case; per cibo, attrezzi e abiti il fabbisogno delle case resta comunque da parte. Si compra solo se c'è posto in un Magazzino o negli scaffali della Merceria. Restano il limite di pezzi a visita e la metà della cassa a visita.
- Le scelte (`S.tradeSet`) si salvano; i vecchi salvataggi partono tutti in automatico e i valori non validi vengono ripuliti.
- Test: `tests/commercio-scelte.js` (SCELTE_OK). Non verificato nel gioco vero in un browser (solo screenshot del pannello con DOM finto).

Filiera dell'acqua e del sapone: Bagni pubblici.
- **Bagni pubblici** (Vita, titolo 6, dopo lavatoio e acquedotto; vicino all'acqua): un bagnino al lavoro scalda l'acqua. **Ogni giorno bruciano 3 legni e usano 1 sapone** del magazzino (il sapone viene dal saponificio, titolo 4).
- Nei giorni caldi **le case entro 45 celle si ammalano il 30% in meno** e **chi abita in una casa di livello 2 o più ha 3 di gioia in più**. Senza legno o sapone restano freddi.
- Ceti: luogo di lavoro del livello 3 e bisogno «Cure» del livello 4 (insieme a erborista, cerusico, ospizio).
- Modello 3D con vasca, camino e legna, scheda e icona. Test: `tests/bagni.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v189 – 2026-12-01
Agricoltura: stima della grandezza della zona dei campi mentre si disegna, e ceti dei tre ultimi edifici.
- **Stima della zona agricola:** con lo strumento «Agricolo» trascinando compare il suggerimento con le misure della selezione, le celle coltivabili (acqua, alberi, rocce, strade ed edifici non contano; la terra è pesata con la fertilità), il totale della zona agricola, **quanti abitanti nutre** (anche con il maggese) e quante celle servono per gli abitanti di oggi e **previsti** (capienza delle case): troppo piccola, un po' scarsa, adatta, ampia o molto più grande del necessario. Al rilascio la stessa stima compare in un avviso (anche sul telefono).
- **Come si calcola:** un abitante mangia 1,25 pasti al giorno; i campi coprono il 60% dei pasti (il resto viene da giardini, pesca, caccia, conserve e commercio); una cella rende **0,15 pasti al giorno** in media sull'annata (misurato su due partite: 0,164 e 0,135). Con la rotazione triennale un terzo dei campi riposa: servono 1,5 volte le celle. Contadini d'autunno = celle / 16. Costanti `MEALS_DAY`, `FIELD_SHARE`, `FIELD_YIELD`, `FALLOW_EXTRA`.
- **Ceti:** `plasterer`, `gatesmith` e `bridgewright` (v185–187) non erano registrati: ora sono in `WORKLV` al **livello 2**, come i mestieri affini (mortarworks, armory, paver, beammaker). `tests/ceti.js` torna verde.
- Contatore `S.harv` dei raccolti. Test: `tests/zona-campi.js`.
- Non verificato in un browser WebGL (testo del suggerimento durante il trascinamento).

## v188 – 2026-12-01
Agricoltura stagionale: inverno senza raccolto, rotazione delle colture con maggese e squadre di contadini che cambiano con le stagioni.
- **Stagioni dei campi:** il raccolto rende l'80% in primavera (semina), il 120% in estate e il 150% in autunno (raccolto); **d'inverno i campi non producono** e i contadini restano liberi per altri lavori (`FARM_SF`). Prima d'inverno si lavorava ancora il 40% delle volte.
- **Squadre più grandi:** una fattoria ha bisogno di **1 contadino ogni 16 campi lavorati** (prima 1–2 per famiglia, qualunque fosse l'estensione): una fattoria da 81 campi ne usa 6 in autunno, 5 in primavera, 4 in estate, 0 in inverno (`FARM_HANDS`). Prima va la famiglia, poi **lavorano a giornata i disoccupati** entro 70 celle; chi eccede lascia il campo (prima i braccianti). Il grano raccolto dal bracciante va alla sua casa.
- **Rotazione triennale e maggese:** ogni fattoria ha tre strisce di campi (bande di tre righe). Nel pannello della fattoria si sceglie «Coltura fissa» (come prima) o «Rotazione triennale»: un piano di tre voci (grano, lino, canapa, tintorie o **maggese**) che ogni striscia percorre in tre annate, una voce per annata. Con la voce «maggese» i campi riposano: nessuno li lavora, sono verdi sulla mappa, la squadra si riduce.
- **Fertilità delle strisce (60–110%):** la stessa coltura due annate di fila la riduce del 12%, il maggese la rigenera del 35%, un'altra coltura la alza del 3%; la vigna è perenne. La resa di ogni raccolto è moltiplicata per la fertilità (accumulata a frazioni). **Cambio di regole per le partite in corso:** una fattoria a coltura fissa perde fertilità ogni anno (fino al 60%) finché non si passa alla rotazione.
- **Personale per stagione:** tabella `SEASON_STAFF` (quota dei posti per stagione); per ora **il frutteto ha 0 posti d'inverno** (la frutta non matura) e i posti scelti dal giocatore restano memorizzati (`wantMax`). Altri edifici si aggiungono con una riga.
- I salvataggi precedenti si aggiornano da soli (coltura fissa, fertilità 100%). Test: `tests/agricoltura.js`.
- Non verificato in un browser WebGL (pannello della fattoria, colori dei campi a maggese).

## v187 – 2026-12-01
Filiera dell'acqua e del legno: Costruttore di ponti.
- **Costruttore di ponti** (Legno, titolo 6, dopo lastricatore e bottega delle travi; sulla riva): con un ponteggiatore al lavoro **il fiume non gelato si attraversa entro 16 celle** da lui (prima fermava tutti, salvo i guadi). Il mare no.
- Sul ponte si cammina a **velocità di strada** (più con le lastre) e i percorsi lo preferiscono. Senza addetto il fiume blocca come prima.
- Non produce merci: serve l'addetto. Modello 3D con ponte in legno su piedritti e cataste di travi, scheda e icona. Test: `tests/ponti.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v186 – 2026-12-01
Filiera dei metalli e della difesa: Fabbro di ferrate.
- **Fabbro di ferrate** (Difesa, titolo 6, dopo l'armeria): forgia **1 ferrata da 2 barre di ferro + 2 chiodi** (massimo 8, nel Magazzino, durano). Consuma barre e chiodi (fusione e chiodaio, titolo 4), per questo sta più in alto.
- Con le ferrate montate **i predoni portano via fino al 50% di bottino in meno** (in proporzione alla scorta); si somma al rifugio della torre.
- Modello 3D con cancello a sbarre, inferriata e incudine, scheda e icona. Test: `tests/ferrate.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v185 – 2026-12-01
Filiera della malta e del caldo: Intonacatore.
- **Intonacatore** (Legno, titolo 6, dopo la malteria): impasta **4 sacchi d'intonaco da 1 malta + 1 calce** (massimo 24, nel Magazzino, durano). Consuma i prodotti della malteria (titolo 5), per questo sta più in alto.
- Con l'intonaco le case tengono il caldo: **d'inverno ogni casa brucia fino al 40% di legna da ardere in meno** (in proporzione alla scorta).
- Modello 3D con muro intonacato, sacchi, truogolo e scala, scheda e icona. Test: `tests/intonacatore.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v184 – 2026-12-01
Albero della conoscenza: il livello di un edificio condiziona ciò che ne deriva.
- **Regola (controllata da `tests/albero-derivati.js`):** chi consuma un prodotto non può stare a un titolo più basso di chi lo produce. Il test legge la tabella dei laboratori e controlla 58 legami produttore→consumatore.
- Il controllo ha trovato due incoerenze vecchie e le corregge: **la Carbonaia passa dal titolo 4 al 3** (il vasaio, la fornace e il calcinaio, titolo 3, bruciano carbone) e **la Scuderia dal titolo 4 al 5** (usa cuoio, che si fa nella conceria, titolo 5).
- Chi ha già comprato questi progetti li tiene. Nessun cambiamento ai costi o alle ricette.
- Non verificato in un browser WebGL (testo della scheda della Scuderia).

## v183 – 2026-11-30
Cambio di regole: dal livello 3 in poi il miglioramento delle case richiede anche le assi.
- **Costi:** salire a livello 4 richiede legno 6, pietra 8 e **assi 3**; a livello 5 legno 8, pietra 14 e **assi 5** (`UPC`). Il costruttore porta anche le assi in cantiere; senza assi in magazzino il lavoro non parte e compare un avviso.
- La scheda della casa elenca le assi tra i materiali richiesti. `tests/tier.js` rifornisce anche le assi.
- Non verificato in un browser WebGL.

## v182 – 2026-11-30
Funzione nuova: la bravura di ogni abitante è un valore da 0 a 100 per ogni mestiere, che cresce lavorando e cala se non lo si usa, con soglie minime.
- **Valore per mestiere (`v.sk[tipo]`):** da 0 a 100 punti per ogni tipo di edificio in cui l'abitante ha lavorato. Cresce a ogni secondo di lavoro: da incompetente a maestro in `SK_DAYS` = 48 giorni di lavoro (stesso ritmo di prima). Fasce di 20 punti: Incompetente (0-19), Apprendista (20-39), Esperto (40-59), Provetto (60-79), Maestro (80-100). Cambiando lavoro cresce la bravura del nuovo mestiere e quella del vecchio resta, finché non cala.
- **Calo:** se un mestiere non viene esercitato per `SK_GRACE` = 6 giorni, perde 20 punti ogni 12 giorni (`SK_DECAY`). **Soglie (`v.skf[tipo]`):** una volta raggiunti 20, 40, 60 o 80 punti non si scende più sotto quella soglia: chi è arrivato a 40 può salire fino a 59 e, se non usa più il mestiere, tornare a 40, mai sotto. Un maestro non scende sotto 80.
- **Assunti da fuori:** chi arriva da fuori (assunzione di un istruito, religiosi mandati dalla Diocesi) ha già 100 punti nel mestiere (soglia 80).
- **Resa:** cresce con i punti in modo continuo: fino a +48% a 100 punti (`SK_BONUS`; prima +12% per livello, a gradini). Anche il maestro della scuola insegna meglio con la sua bravura.
- **Priorità nelle assunzioni (`jobCost`):** quando un edificio cerca addetti sceglie tra gli abitanti liberi (senza lavoro) quello con più punti in quel mestiere: ogni punto pesa `SK_PRIO` = 120 (100 punti valgono più di una distanza molto grande); chi ha già un altro mestiere bravo è meno disposto a cambiare.
- **Scheda dell'abitante:** per ogni mestiere mostra fascia, punti su 100 con barra, la soglia sotto cui non scende e, per il lavoro attuale, la resa in più.
- **Salvataggi:** i salvataggi vecchi contano secondi di lavoro: vengono convertiti in punti (12 giorni di lavoro = 25 punti, soglia 20). Eredità del mestiere di famiglia: 25 punti.
- Test: `node tests/bravura.js` (BRAVURA_OK). **Non verificato in un browser:** la nuova scheda della bravura.

## v181.1 – 2026-11-30
Ritocco del commercio: **le merci dei paesi si leggono meglio e i paesi crescono di livello in modo costante.**
- **Scheda delle rotte:** ogni merce è un gettone con **icona, nome e prezzo**, in ordine di valore (le più pregiate in grassetto e con bordo dorato). «**Ti vende**» (verde) e «**Ti compra**» (oro) sono separati e ogni paese ha il suo **livello ★☆☆☆ … ★★★★**.
- **Livelli:** Valmora ★ (vende legno e pietra, compra assi e abiti: 2 merci), Rocca Alta ★★ (compra cibo, abiti, scarpe, birra, conserve, tegole: 8 merci; vende ferro, attrezzi, armi), Porto Fiorito ★★★ (compra ferro, attrezzi, barre, vino, carri, allume, burro...: 17 merci), Campomaggio ★★★★ (compra tutto, anche **acquavite** e **formaggio stagionato**, che nessun altro compra; vende anche il ferro).
- **Prezzi:** la tariffa sale col livello: +10% a Porto Fiorito, +25% a Campomaggio (`TIER_PAY`). Rocca Alta non compra più acquavite, allume, conserve di frutta, burro, formaggio stagionato, carri e vino: ora li comprano solo i paesi di livello più alto.
- Test: `tests/commercio.js` verifica livelli 1-4 in ordine di rotta, più merci e prezzi più alti a ogni livello, acquavite e stagionato solo a Campomaggio; `allume`, `burro`, `conserve`, `distilleria`, `stagionato` guardano i nuovi compratori.
- `VERSION` era vuoto nel commit v180: ora è valorizzato. Non verificato nel gioco vero in un browser (solo la scheda con DOM finto e uno screenshot dell'HTML della scheda).

## v181 – 2026-11-30
Le botteghe hanno un **deposito proprio**: producono fino al loro livello e gli addetti del Magazzino/Granaio ritirano i prodotti.
- **Deposito interno (`b.out`):** ogni bottega che produce merci di magazzino (assi, barre, mattoni, calce, vetro, ecc.: `OUTK`, ricavato dal `run` di ogni bottega, anche per quelle future) le mette nel proprio deposito (max `OUTCAP`=30), non più direttamente nel Magazzino della città. Prima il riquadro mostrava le scorte della città (es. assi 24/24): ora mostra i valori della bottega.
- **Produce fino al livello:** il ciclo parte se il totale (Magazzino + deposito) è sotto il livello indicato (es. `PLANK_CAP`) e il deposito ha posto.
- **Ritiro:** gli addetti di Magazzino e Granaio (`collectOut`, stato `toHut`) vanno alle botteghe con prodotti pronti che il loro edificio accetta (politica/massimale) e li portano in deposito. Il Centro non ritira se esiste un Magazzino.
- **Riquadro bottega:** mostra dispensa propria e prodotti da ritirare (`Sim.workshopInfo`).
- **Magazzinieri:** costruiscono e trasportano ai cantieri solo se riposati (riposo ≥70) e non di sera/notte.
- **Scheda casa:** conto dei requisiti per salire di livello ("Requisiti soddisfatti X/N · mancano: ...") e nuova spia "Abitante di rango" (la condizione v175 che teneva il contatore a 0).
- Non verificato in un browser. Nuovi controlli in `tests/dispensa.js`.

## v180 – 2026-11-30
Funzione nuova: sovraffollamento spiegato, editto di ospitalità, famiglie e ospiti.
- **Posti:** oltre i posti della casa restano solo i bambini nati in famiglia; niente più adulti in sovrannumero per l'arrivo di nuovi abitanti. La scheda mostra «Oltre i posti (N): bambini, malati, ospiti (editto)» e segna ogni adulto «ospite» o «lontano dalla famiglia».
- **Editto «Ospitalità obbligatoria»** (ramo Editti, titolo 3): ogni casa accoglie 1 adulto in più (`capMax`); lo usano gli arrivi e chi dorme in tenda. Revocato, chi sta oltre i posti cerca un'altra casa.
- **Famiglia:** chi vive senza un familiare in casa mentre i suoi parenti stanno altrove cerca di riunirsi (se la casa dei parenti ha posto); se per più di 2 giorni non ci riesce, perde felicità (fino a −12). Chi ospita a lungo (oltre 4 giorni) un adulto di un'altra famiglia perde felicità (fino a −8). I giovani che escono di casa per scelta e chi si trasferisce per comodità non contano come famiglia divisa.
- Test: nuovo `tests/ospitalita.js`. Non verificato in un browser WebGL (scheda e lista editti).

## v179.1 – 2026-11-30
Ritocco: **nessuna città vende e compra gli stessi beni.**
- **Valmora** (la prima rotta) ora **vende** legno e pietra da costruzione e **compra** assi e vestiti, i primi beni che si producono. Prima vendeva e comprava legno, pietra e assi.
- **Porto Fiorito** vende le assi ma non le compra più.
- Test: `tests/commercio.js` controlla che per nessuna città `sells` e `buys` abbiano beni in comune; `cuoio.js` e `vasaio.js` guardano ora Porto Fiorito e Rocca Alta come compratrici.
- Non verificato in un browser. `tests/commercio-render.js` fallisce già senza questo ritocco (chiede il titolo di Casale per aprire le rotte): da sistemare a parte.

## v179 – 2026-11-30
Regola cambiata: i giorni di buon governo partono da quando il borgo ha già tutti gli altri requisiti del titolo. Prima correvano dall'inizio della partita: arrivati gli altri requisiti il titolo veniva concesso subito e i giorni non erano una vera prova.
- **Come funziona ora:** `S.gov` è il **periodo di prova del titolo in corso**. Sale di un giorno per ogni giorno di buon governo **solo mentre tutti gli altri requisiti del titolo successivo sono soddisfatti** (`othersMet`); se un giorno è storto scende di un giorno (mai sotto zero); se mancano gli altri requisiti ma il giorno è buono resta fermo. Quando arriva il titolo si azzera e riparte per il successivo (alla Città vale lo stesso per la guerra del Re). Il titolo ottenuto non si perde mai, quindi il «pavimento» della v174 (`govFloor`) non serve più ed è stato tolto.
- **Giorni richiesti (ora per titolo, non più cumulati):** Villaggio 2, Borgo 2, Borgo fortificato 2, Terra murata 3, Città 4; guerra del Re 4 giorni dopo gli altri requisiti (`GOV_NEED` e `GOV_WAR` in `sim.js`; prima 3, 5, 9, 14, 20 cumulati e 25).
- **Misura (stesso bot della v174, modalità storia, risorse illimitate, mappe 7 e 3, base v177.1: contatore cumulato della v174 contro il nuovo):** Villaggio al giorno 4,5 → 4,0, Borgo 6,5 → 6,2, Borgo fortificato 11,1 → 15,1, Terra murata 15,5 → 19,1 (mappa 3: 4,1, 6,4, 15,1, 19,0). Prima i giorni erano il freno di tutto (la scala era identica sulle due mappe); ora il freno è il borgo: dopo l'ultimo requisito c'è sempre una prova. È circa 4 giorni più lento nei titoli di mezzo; per accorciare o allungare basta cambiare `GOV_NEED`. La Città e la guerra non si sono potute misurare in modo pulito (vedi sotto).
- **Interfaccia:** nel pannello del titolo la voce «Giorni di buon governo» è attenuata finché mancano gli altri requisiti (la prova non è ancora cominciata) e la spiegazione al passaggio del mouse lo dice. Il consiglio degli abitanti sui giorni dice «abbiamo tutto ciò che il Re chiede»: è l'ultimo passo di ogni gradino, quindi compare solo quando la prova sta già correndo.
- **Salvataggi (`S.govV` = 2):** uno senza (v174-v177, giorni cumulati dall'inizio) viene convertito: si tolgono i giorni già richiesti dal suo titolo e l'avanzo resta come anticipo sul prossimo passo (esempio: titolo Borgo fortificato con 13,5 giorni → 4,5 di prova). Uno precedente alla v174, o precedente alla v48, riparte da zero. Nessuno perde il titolo. Esportare, importare e riesportare dà lo stesso testo.
- Test: `tests/avanzamento.js` riscritto (102 controlli): il tick del Regno è chiamato direttamente su uno stato controllato (`_t.regnoTick`), così si provano davvero il contatore fermo senza gli altri requisiti, la salita di un giorno al giorno, la promozione dopo i giorni richiesti, l'azzeramento, il calo nei giorni storti anche senza gli altri requisiti, e tutte le conversioni dei salvataggi. `tests/guida.js` indipendente dalla taratura. Eseguiti e verdi: `smoke-prebegin`, `smoke-render`, `specialization`, `ceti`, `save` e altri 26 che toccano titolo, guerra, consigli, chiesa, esercito e salvataggi. **Già rossi sul codice della v177.1 (stessi controlli falliti con e senza questa modifica, non toccati):** `esercito` (1), `lupi` (5), `spedizioni` (6), `densita` (1); `stipendi` (2) fallisce negli stessi due controlli già alla v173.1.
- **Da sapere, non causato da questa modifica:** dalla v175 una casa sale di livello solo se vi abita un abitante di livello più alto. Con il bot, che non cura questa catena, i requisiti «6 case di livello 2» (Borgo fortificato) e «8 case di livello 3» (Città) frenano più dei giorni: sulla mappa 11 il bot resta al Borgo per 40 giorni con zero case di livello 2 (anche senza alcun giorno di prova); sulla mappa 7 si ferma a 7 case di livello 3 su 8. Un giocatore ha il pannello «Per salire di livello» per capire cosa manca, ma conviene verificare in partita se quelle due soglie sono ancora giuste.
- Non verificato in un browser: aspetto della voce attenuata nel pannello e del suggerimento al passaggio del mouse (nessuna prova su telefono). Non misurati: Città e guerra del Re con il bot (frenato dalle case di livello 3), solo con i test.

## v178 – 2026-11-30
Funzione nuova: suoni per i messaggi del paese (una famiglia che bussa, pericoli, buone e cattive notizie, il messo del Re).
- **Sei suoni**, tutti generati con WebAudio come la musica (nessun file): **bussare** (due colpi sul legno e due note, per la famiglia che «bussa alle porte del paese»), **allarme** (corno basso, per briganti e lupi che azzannano), **buona notizia** (tre note che salgono: nascita, nuova famiglia dalla locanda, salita di livello, imprenditore, inizio e fine della festa), **cattiva notizia** (due note che scendono: morti, edifici in rovina o crollati, bestiame sbranato, famiglia che se ne va senza risposta), **squillo del messo** (tromba, quando si apre la pergamena del Re) e un **tocco leggero** per tutti gli altri messaggi.
- Come si decide il suono: `hooks.toast(msg,tipo)` e `tell(chiave,msg,tipo)` in `sim.js` prendono un terzo/secondo argomento facoltativo (`knock`, `alarm`, `good`, `bad`, `none`); senza tipo suona il tocco leggero. Per un messaggio nuovo basta passare il tipo. I suoni stanno in `SFX` dentro `Music` (`render.js`); i messaggi di errore dell'interfaccia (es. «Questo progetto non è ancora tuo») restano muti.
- Non danno fastidio: lo stesso suono non si ripete prima di 2,5 s (0,6 s per bussare, allarme e messo) e un messaggio qualunque non copre quello appena suonato; bussare, allarme e messo passano sempre. Seguono il pulsante ♪ e il volume della musica: a musica spenta tacciono. Il suono parte solo dopo il primo clic del giocatore (regola dei browser per l'audio).
- La spiegazione della prima richiesta di famiglia (`petition1`) non suona: subito dopo arriva il «bussa» col suo suono.
- Test: nuovo `tests/suoni.js` (35 controlli con un AudioContext finto: sei suoni con note valide e numero di voci atteso, silenzio per `none` e a musica spenta, tipo sconosciuto → tocco leggero, anti-ripetizione, collegamento messaggio→suono, e la simulazione vera che manda `knock` quando una famiglia bussa).
- **Non verificato:** come suonano all'orecchio (volume rispetto alla musica e gradevolezza delle note: nel test non c'è audio) né nel gioco completo in un browser. Il test `smoke-render` stampa, già prima di questa versione, un errore del DOM finto (`getAttribute` in `renderGroupDetails`) ma termina con SMOKE_OK.

## v177.3 – 2026-11-30
Ritocco grafico: le merci stanno **dentro** Magazzino e Granaio, non più per terra fuori.
- Il Magazzino è ora un capannone aperto sul davanti (pavimento, parete di fondo, pareti basse, tettoia sul retro) e il Granaio una piattaforma su palafitte con pareti basse e tetto di paglia: le merci compaiono nella zona interna (Magazzino 8 posti a terra, Granaio 6 sul tavolato), più grandi se più piene.
- Il Centro Cittadino non cambia. Non verificato in un browser con grafica (niente WebGL qui): posizioni e proporzioni vanno guardate a occhio.
- Ritocco scheda casa: se gli abitanti superano i posti (nascite e arrivi ammettono fino a +2) compare «sovraffollata (+N, max +2: più malattie)» accanto a «Abitanti».


## v177 – 2026-11-30
Regola nuova: il clero dorme nell'edificio sacro in cui serve.
- **Chi:** i preti e i monaci (`v.cleric`) con un posto in una cappella, chiesa, pieve, abbazia o cattedrale (`sacredLodging`, vale per tutti gli edifici di `CLERIC_BLD`, anche per quelli futuri). Di notte vanno lì a dormire e non hanno una casa né una tenda: la tenda che occupavano viene smontata.
- **Senza edificio sacro:** il monaco che ha condotto la carovana dorme in tenda finché non c'è una chiesa che lo accoglie, come prima.
- **Felicità:** chi dorme nel suo edificio sacro ha un tetto: base 55 invece di 20 dei senza casa.
- Test: `tests/preti-chiesa.js` (PRETI_OK): in tenda senza chiesa, poi in chiesa; di notte dorme dentro.
- Scheda della casa riordinata (v177.1): in testa famiglia, **livello N/5**, dimensioni, **rendita** (tassa a settimana) e condizione; una riga **Giardino** con tipo, celle, forma e suolo; gli abitanti in un riquadro espandibile; **legna da ardere** sempre visibile; «Per salire di livello» (bisogni e semafori) e «Scorte, tassa e dintorni» (solo le scorte non a zero) in riquadri espandibili, che restano aperti o chiusi. Tolta la felicità (è del singolo abitante). Corretto: le righe Lavoratori, Zona di lavoro e Favori comparivano anche sulla casa (il CSS ignorava `hidden`). Non verificato in un browser con WebGL.
- Progetti del Re ridisegnati (v177.2): via la griglia con le linee tratteggiate. In alto il titolo del Re e ciò che hai (legno, pietra, denari, Favori). A sinistra i **rami** con quanti progetti sono tuoi e quanti puoi comprare adesso (✦); la prima voce, **Da comprare ora**, raccoglie tutto ciò che puoi pagare e, sotto, ciò che è sbloccato ma costa troppo. A destra una **scheda per progetto**: disegno, nome, a cosa serve, costo con i materiali disegnati (in rosso ciò che manca) e bottone Acquista; i progetti sono divisi per titolo del Re e «Prima serve: …» è un link che porta al progetto richiesto. Sul telefono i rami diventano una riga scorrevole. Test: `tests/progetti-re.js`. Non verificato in un browser con WebGL.

## v176.1 – 2026-11-30
Correzione: uno degli abitanti iniziali restava in tenda e dopo un po' se ne andava. Non era voluto.
- **Causa:** quando una casa nuova veniva finita, prendeva solo i senza casa che non avevano un lavoro (`!v.job`). Il costruttore iniziale ha subito un lavoro (costruisce e porta materiali), quindi veniva escluso da ogni casa. Nessun'altra regola dava una casa a chi era già senza: restava nella tenda con felicità 20 (senza casa) e dopo 1,5 giorni di infelicità lasciava il paese. Le case libere nel frattempo si riempivano di nuovi arrivati.
- **Correzione:** nuova `housePlace()` (chiamata da `tentTick`, ogni pochi secondi): ogni abitante senza casa (non del clero, non ancora arrivato a piedi) prende il posto libero nella casa migliore per lui (vicina al lavoro, con i familiari, `fitScore`), lascia la tenda, e la tenda vuota viene smontata. Anche `finish()` per le case nuove non esclude più chi ha un lavoro.
- **Resta come prima:** il monaco della carovana non ha una casa e dorme in tenda finché non c'è una chiesa (il clero non si assegna alle case né se ne va).
- Test: `tests/senza-casa.js` (SENZACASA_OK) su tre mappe; sulla versione precedente fallisce.
- Nota: nelle simulazioni senza pozzi, orti e botteghe gli abitanti se ne vanno comunque per scontentezza (cibo, acqua): è la regola della v22, non il difetto corretto qui.

## v176 – 2026-11-30
Cambio di regole: il livello dell'abitante non sale più solo lavorando in un posto migliore. La catena è: lavoro migliore → stipendio più alto → casa migliore → nuovi bisogni → se li soddisfa, sale.
- **Lavoro migliore (aspirante):** chi lavora in un luogo di livello superiore al proprio (`WORKLV`) non cambia livello, ma diventa un aspirante (`isAspirant`) e guadagna di più: lo stipendio è almeno pari al livello del luogo di lavoro (1, 2, 3, 4 denari al giorno; `wageOf`). Nell'assegnazione dei lavori salire di un livello costa meno (700 per livello) che scendere (2200).
- **Casa migliore:** la famiglia dell'aspirante può migliorare la casa (`flags.lv` accetta anche un aspirante, oltre a chi è già del livello successivo) oppure l'aspirante si trasferisce in una casa del livello a cui punta, preferendo quelle dove vive già gente del suo livello (`lvHousing`).
- **Nuovi bisogni:** prima i bisogni nuovi erano dal livello 3. Ora anche il livello 2 ne ha due, con raggio: chiesa vicina con un prete (54 celle) e un luogo di ritrovo (piazza, lavatoio, altalena o campo dei giochi, 60 celle). Restano beni lavorati (3), locanda, cure e sicurezza (4), cattedrale e fasto (5).
- **Salita di livello (`lvNext`, `lvTick`):** servono insieme un lavoro del livello nuovo, una casa del livello nuovo, i bisogni del livello nuovo soddisfatti (`h.am`) e felicità almeno 60, per 2, 3, 4 e 5 giorni di fila (`LV_XP`). Se un requisito viene meno il progresso cala piano. Il livello 5 non chiede un lavoro: serve un Palazzo, i bisogni del 5 e al massimo un imprenditore ogni 14 adulti. Il clero non sale di livello.
- **Scheda dell'abitante:** mostra «Per diventare…» con le tre spunte (lavoro migliore, casa migliore, nuovi bisogni soddisfatti) e quali bisogni mancano.
- Test: `tests/ceti.js` ora verifica che né il solo lavoro migliore, né la sola casa migliore, né i bisogni non soddisfatti bastino per salire. **Non verificato in un browser:** le righe nuove della scheda.

## v175 – 2026-11-30
Funzione nuova: livelli dell'abitante (ceti), con bisogni in più per livello, livello dei luoghi di lavoro, regole per la casa e l'imprenditore.
- **5 livelli (`v.lv`):** 1 Contadino, 2 Artigiano, 3 Mercante, 4 Notabile, 5 Imprenditore. Chi arriva da fuori è di livello 1 (80%), 2 (15%) o 3 (5%); i figli diventano adulti di un livello sotto il genitore più alto (al massimo 3; chi ha studiato può avere un livello in più). I salvataggi vecchi prendono il livello dalla casa (livello casa − 1, al massimo 4).
- **Bisogni per livello:** base (acqua, cibo, riposo, tetto). Dal 2: chiesa e compagnia (prima valevano per tutti). Dal 3: beni lavorati (merceria, forno, sartoria, calzolaio, telaio, banco del mercato entro 50 celle). Dal 4: locanda/taverna/birrificio/cantina/distilleria entro 55, cure (erborista, cerusico, ospizio) entro 60, sicurezza (torre o caserma) entro 70. Dal 5: cattedrale/abbazia/pieve entro 90 e fasto (statua, sala delle feste, giostra, arazzi, vetrate, orologiaio) entro 70. Un edificio con addetti conta solo se ne ha almeno uno al lavoro. Ogni bisogno di ceto non soddisfatto toglie 5 di felicità (`AMEN_PEN`).
- **Luoghi di lavoro per livello (`WORKLV`):** 1 materie prime (taglialegna, cava, miniera, pesca, caccia, ovile, magazzino…), 2 mestieri e trasformazione (falegnameria, fucina, forno, telaio, conceria, fornace…), 3 commercio e servizi (locanda, taverna, merceria, cerusico, arazziere, orologiaio…), 4 governo, sapere e culto (ufficio delle tasse, sala delle feste, scuola, chiesa, cattedrale, zecca, caserma). Si rende al 100% nel luogo del proprio livello, 85% con un livello di scarto, 70%, 55%, 45% (`LV_FIT`). Nell'assegnazione dei lavori conta la distanza di livello (come la bravura).
- **Promozione (`lvTick`):** lavorando (con felicità ≥ 50) in un luogo di livello superiore si accumula esperienza a pieno ritmo, in uno dello stesso livello a metà, in uno più basso per niente. Servono 4, 7, 10, 14 giorni di lavoro (`LV_XP`). Per salire serve una casa di livello almeno pari a quello attuale e i bisogni del livello attuale soddisfatti. Chi resta sotto 30 di felicità per 3 giorni perde un livello.
- **Casa e rango:** il rango chiede una casa all'altezza: un abitante di livello 4 in una Capanna perde 7 di felicità per ogni livello mancante (al massimo 14). **Una casa sale di livello solo se dentro vive un abitante del livello verso cui vuole progredire** (`flags.lv`). Chi sta in una casa più bassa del suo rango (`lvHousing`) o convince la famiglia a migliorare la casa (accelera i lavori se i requisiti ci sono), oppure si trasferisce in una casa all'altezza, preferendo quelle dove vivono già abitanti del suo livello. Traslochi, nuove famiglie e arrivi preferiscono la casa del proprio livello.
- **Imprenditore (livello 5):** da Notabile, in una casa a Palazzo, con i bisogni soddisfatti, e al massimo uno ogni 14 adulti. Smette di lavorare. Ogni giorno incassa dalle filiere (1 denaro ogni 4 botteghe con addetti, al massimo 8) e spende 5 denari nelle botteghe, cioè nella cassa del paese (`lordDayTick`; contatori `S.fin.lordInc` e `S.fin.lux`).
- **Interfaccia:** la scheda dell'abitante mostra ceto, avanzamento, resa sul lavoro, casa troppo modesta e bisogni che mancano; la scheda della casa dice se serve un abitante del livello successivo; il pannello popolazione conta gli abitanti per ceto.
- **Regola di lavoro nuova (CLAUDE.md):** ogni nuovo edificio, filiera o bisogno va registrato nei ceti (`WORKLV`, `AMEN` o `LV_OTHER`), così influisce sempre sugli abitanti. `tests/ceti.js` fallisce se un edificio non è registrato.
- Test: `node tests/ceti.js` (CETI_OK). **Non verificato in un browser:** le nuove righe delle schede e del pannello popolazione.

## v174 – 2026-11-30
Progressione: i titoli del Re non dipendono più solo da quanti abitanti ci sono e da qualche edificio. Il gioco correva troppo.
- **Misura (bot in modalità storia, seme 7, risorse illimitate, stessi comandi nelle due prove):** prima l'intera scala arrivava in 11,6 giorni di gioco (circa un'ora a velocità normale): Villaggio al giorno 2,3, Borgo 3,3, Borgo fortificato 7,1, Terra murata 8,4, Città 9,4, guerra del Re 11,6. La popolazione cresceva da 3 a 90 abitanti in 9 giorni, quindi i titoli seguivano solo i numeri e arrivavano prima di aver usato quanto il titolo precedente aveva concesso. **Ora:** Villaggio 4,8, Borgo 6,8, Borgo fortificato 13,1, Terra murata 15,8, Città 21,9, guerra 26,9 (circa 2,3 volte più lento, nessun blocco). Il Casale resta com'era (è il primo passo).
- **Giorni di buon governo (nuovo requisito, `S.gov`):** il Re vuole vedere che il borgo *regge nel tempo*. Un giorno è buono se meno di una casa su dieci ha fame, i malati sono meno del 15% e la felicità media è almeno 45. Si accumula in tempo reale di gioco; un giorno storto ne cancella uno buono, ma il contatore non scende mai sotto i giorni che il titolo già ottenuto richiedeva (il Re non toglie ciò che ha concesso). Giorni richiesti: Villaggio 3, Borgo 5, Borgo fortificato 9, Terra murata 14, Città 20; la guerra del Re non scoppia subito dopo la Città ma 5 giorni di buon governo più tardi (25).
- **Altri requisiti, oltre ai giorni:**
  - Borgo: 30 abitanti (prima 28) e felicità media 50.
  - Borgo fortificato: 44 abitanti (prima 40), 2 assalti respinti (prima 1), 6 case di livello 2 o più.
  - Terra murata: 64 abitanti (prima 60), una scuola e 4 alfabetizzati, felicità media 55.
  - Città: 90 abitanti (prima 85), 8 case di livello 3 o più, felicità media 60.
  - Villaggio: solo i giorni in più (16 abitanti, pozzo, 4 lotti di mercato, come prima).
- **Interfaccia:** il pannello del titolo mostra le nuove voci; al passaggio del mouse su «Giorni di buon governo» spiega cosa conta. I consigli degli abitanti hanno un passo per ogni nuovo requisito (e le soglie di popolazione sono allineate: prima dicevano «il borgo è pronto» troppo presto).
- **Perché questi numeri:** una prima versione (nessuna casa con fame, -2 per giorno storto, felicità 55-65, 6 alfabetizzati) bloccò il bot al Borgo fortificato per 50 giorni: in un borgo di 130 abitanti basta una casa affamata o un solo malato di peste per azzerare tutto. Da qui la tolleranza (una casa su dieci), il -1 simmetrico, il pavimento e l'assenza di una condizione sull'epidemia in sé (conta quanti sono i malati). Le case di livello 3 richiedono una chiesa **con un prete** e legna in casa: un bot che non accettava il religioso proposto dalla Diocesi restava a livello 2; con prete ed editto «obbligo di legna» ha 14 case di livello 3 al giorno 10. È il tipo di cura che il nuovo requisito vuole.
- **Salvataggi:** uno senza `S.gov` (tutti quelli esistenti) riparte dai giorni che il suo titolo già richiede: nessuno perde il titolo né resta bloccato; i salvataggi precedenti alla v48 prendono i giorni del titolo che meritano. Il valore è sempre riportato almeno al pavimento del titolo. Esportare, importare e riesportare dà lo stesso testo.
- **Effetti collaterali da sapere:** i titoli arrivano più tardi, quindi più tardi arrivano anche ciò che dipende da loro: i predoni (dal Borgo) crescono col titolo e restano più piccoli più a lungo, gli stipendi restano a carico del Re finché non si è Città, i progetti del Re si sbloccano più tardi. Il ritmo si regola da `GOV_NEED` (giorni per titolo) in `sim.js`.
- Test: nuovo `tests/avanzamento.js` (65 controlli: quando un giorno è buono, ogni requisito blocca davvero il titolo, il contatore non supera mai il tempo trascorso, pavimento, salvataggi vecchi e rovinati); `tests/guida.js` aggiornato (fixture con felicità e giorni di buon governo, 4 controlli nuovi sui consigli).
- Non verificato in un browser: aspetto del pannello del titolo con fino a 8 voci (Terra murata) e del suggerimento al passaggio del mouse; non c'è prova su telefono. `tests/stipendi.js` ha 2 controlli già rossi sul codice della v173.1 (non toccato qui).

## v173.1 – 2026-11-30
Controllo di tutti i 113 edifici: dalla prima costruzione il costo contiene solo materiali che si possono avere in quel momento.
- **Come è stato controllato:** per ogni edificio, assi, mattoni e calce nel costo contro il titolo a cui si sblocca chi li produce (falegnameria al Villaggio, fornace e calcinaio al Borgo), il Magazzino che li conserva e il massimo che i produttori accumulano (24 assi, 40 mattoni, 30 calce). 83 edifici hanno almeno un derivato nel costo; per tutti vale la regola di sempre: finché non esistono Magazzino e produttore si paga in legno e pietra (2 legni per asse, 1,5 pietre per mattone o calce), e il menu mostra già il costo vero (v172.6).
- **Cattedrale (difetto vero):** chiedeva 50 assi e 60 calce, ma la falegnameria si ferma a 24 assi e il calcinaio a 30 calce. Con Magazzino e produttori costruiti non si poteva più pagare (e senza produttori sì: un paradosso). Ora chiede **112 legni, 145 pietre, 24 assi, 30 calce**: vale quanto prima (160 legni e 190 pietre equivalenti) ed è sempre alla portata.
- **Cappella (difetto vero):** chiedeva 3 calci già al Villaggio, quando il calcinaio non si può ancora sbloccare (arriva al Borgo). Ora **6 legni, 13 pietre, 3 assi** (le 3 calci diventano 5 pietre).
- **Messaggio al piazzamento:** quando mancano risorse dice quali: «mancano legno 21, pietra 8» e, per assi, mattoni e calce, anche il perché («serve un Magazzino che accetti le assi», «serve una falegnameria»).
- **Non cambia:** il cambio automatico in legno e pietra senza Magazzino o produttore, il costo del Magazzino (20 + 4), gli altri 111 costi, i cantieri già aperti.
- Test: nuovo `tests/costi-catena.js` (21 controlli su tutti gli edifici: massimi di produzione, titolo del produttore, nessun giro vizioso, cambio alla pari, messaggio, Cattedrale e Abbazia alla portata con Magazzino e produttori). Prima della correzione ne falliva 5.
- Non verificato in un browser (messaggio di piazzamento nell'interfaccia).

## v173 – 2026-11-29
Il Magazzino costa sempre uguale: 20 legni e 4 pietre, mai assi.
- **Prima:** il Magazzino chiedeva 4 assi, ma le assi si conservano solo nei Magazzini. Il primo si pagava allora in legno (20 legni), i successivi, con falegnameria e Magazzino già pronti, in assi (12 legni + 4 assi): richieste diverse per lo stesso edificio, e un cerchio impossibile se il Magazzino esistente non poteva tenere assi.
- **Ora:** ogni Magazzino costa **20 legni + 4 pietre**, nel menu, nel Libro e al piazzamento. I successivi costano qualche legno in più di prima (20 contro i 12 + 4 assi, cioè circa 14), in cambio di una regola sola.
- Gli altri edifici con assi (scuola, ospizio, chiesa, mulino, locanda, botteghe…) restano come prima: legno finché non ci sono un Magazzino e la falegnameria, poi assi. Il menu mostra già il costo reale di quel momento (v171.2).
- Testi aggiornati: aiuto del Magazzino (6 addetti, 1000 pezzi in tutto, 100 per merce; prima diceva «3 addetti, scorte fino a 80»), elenchi di falegnameria («magazzino» non è più tra chi chiede assi) e documentazione.
- I cantieri già aperti tengono il costo con cui sono stati piazzati.
- Test: `tests/costi-menu.js` (Magazzino sempre 20 + 4 con e senza falegnameria; la scuola passa da legno ad assi).
- Non verificato in un browser (testi e costi nel menu).

## v172.6 – 2026-11-29
Correzione: il menu di costruzione e il Libro mostravano il costo base, non quello vero (un falso «ciclo» assi ↔ Magazzino).
- **Il difetto:** il menu scriveva per il Magazzino «assi 4», ma finché non esiste un Magazzino le assi si pagano in legno (2 legni per asse): **il primo Magazzino costa 20 legni e 4 pietre, nessuna asse**, anche con la falegnameria già costruita. Il costo vero compariva solo nella barra al piazzamento, quindi sembrava che servissero assi impossibili da produrre (le assi vogliono un Magazzino).
- **Ora** il menu e il «Costo di costruzione» del Libro del Borgo mostrano il costo reale di quel momento (`Sim.costOf`), per ogni edificio: senza Magazzino (o senza la bottega che le fa) assi, mattoni e calce compaiono come legno e pietra; col Magazzino e la falegnameria tornano le assi. Il menu si aggiorna da solo ogni 0,3 s (`updCosts`).
- Non cambia: i costi veri pagati, le regole di cantiere, la barra al piazzamento (usava già il costo reale).
- Test: nuovo `tests/costi-menu.js` (Magazzino senza e con falegnameria, menu e Libro, nessun valore anomalo per nessun edificio).
- Non verificato in un browser (aspetto dei costi nei bottoni del menu).

## v172.5 – 2026-11-29
Correzione: la falegnameria ferma non diceva il motivo vero (il pannello parlava sempre di legno, anche a chi aveva legno e addetti).
- **Causa riprodotta:** le assi si conservano solo in un **Magazzino completato che le accetti** (il centro cittadino tiene solo legno, pietra, ferro e argilla). Senza, falegnameria e segheria non producono: con 2 addetti e 30 legni in scorta restavano a 0 assi e 0 cicli, ma il pannello diceva «Serve legno nel magazzino».
- **Ora il pannello dice la causa:** nessun Magazzino completato; nessun Magazzino accetta le assi (regola «Assi» spenta o massimale 0); assi al massimo (24); Magazzini senza posto per le assi; legno finito; poco legno (meno di 10) e nessun cantiere che chiede assi.
- Gli aiuti di falegnameria e segheria dicono già in costruzione che servono a un Magazzino che accetti le assi.
- Non cambia: le regole di produzione (cicli, costi, scorte); cambia solo il messaggio (`plankWhy`, `WS.*.whyNow`).
- Test: nuovo `tests/falegname.js` (senza Magazzino la bottega resta ferma e il pannello lo dice; con un Magazzino produce; ogni causa ha il suo motivo; il motivo è vuoto se e solo se la bottega può lavorare, per falegnameria e segheria).
- Non verificato in un browser (aspetto del messaggio nella scheda della bottega).

## v172 – 2026-11-29
Magazzino e Granaio ripensati: non più 45 righe di casella e numero.
- Le merci sono **riquadri con disegno**, tre per riga, raggruppati in **8 categorie** (materiali da costruzione, metalli e armi, tessuti e corde, cibo, bevande, vasellame e prodotti, carta e arte sacra, trasporti e animali); ciò che non è in elenco finisce in «Altro».
- I gruppi sono **chiusi di base**, con un riepilogo («3/5 accettate · 17 in scorta»); si aprono con un clic.
- In cima: barra del **posto occupato** e filtro **Tutte / Con scorte / Accettate**.
- Per ogni gruppo: **accetta tutte / nessuna**.
- Un solo pannello di modifica per la merce toccata: accetta, massimale con −/+ 50 o numero.
- I comandi di Lavoratori, Zona di lavoro, Favori e Demolisci stanno **sopra** l'elenco, non più in fondo; la scheda scorre se è lunga.
- Test: `tests/magazzino-gruppi.js`; adattati `barra-risorse` e `pannelli`.
- Non verificato in un browser con WebGL (solo Chromium headless sul pannello).
- Ritocco scheda casa: il giardino di una casa specializzata in pesca/caccia/bacche è descritto come tale (non più «legna da ardere») e non diventa bottega.
- Correzione: una casa con giardino della legna non ha più anche pesca/caccia/bacche (le due specializzazioni sono esclusive); per i vecchi salvataggi vince la legna anche nella grafica.
- Correzione cloud (v172.3): la tabella `saves` non aveva i permessi per gli utenti autenticati (`permission denied`, 42501), quindi dopo l'accesso il pannello diceva «Cloud non raggiungibile». Concesso `grant select, insert, update, delete on public.saves to authenticated` in Supabase (RLS invariata, nessun permesso ad `anon`) e aggiunto allo script in `docs/cloud-supabase.md`. Il gioco ora distingue «permessi negati» da «rete assente». Test: `tests/cloud-render.js`; `tests/cloud-render.js` e `tests/save-render.js` erano già rossi su main (il DOM finto non aveva `getAttribute`, usato da `renderGroupDetails`; l'avviso del seme copriva quelli del cloud): sistemati.
- Materiali di cantiere riconoscibili (v172.4): nel menu di costruzione e nei costi dei Progetti del Re i quadratini colorati diventano **disegni diversi** (tronco = legno, massi = pietra, tavole = assi, muro = mattoni, sacco = calce, lingotto = ferro), con il nome al passaggio del mouse. Non verificato in un browser con WebGL.
- Bilanciamento: dal Borgo fortificato le nuove case hanno il giardino grande solo se c'è spazio; altrimenti nascono piccole, con un orto di 4 celle (che potrà crescere coi lavori).

## v171 – 2026-11-29
Libro del Borgo: guida in gioco con ricerca («come si fanno le conserve?»).
- Nuovo bottone **📖** nella barra: apre il **Libro del Borgo**, con un campo di ricerca che accetta anche frasi intere, singolare e plurale, maiuscole e accenti indifferenti.
- Voci scritte a mano: **Conserve: come si fanno** (macellaio, affumicatoio, conservificio, sale, botti, quanto durano), **Formaggio, burro e stagionati**, **Sale**, **Cibo: cosa mangiano le famiglie**.
- Una voce **per ogni edificio e zona**, ricavata dai testi del gioco, con costo di costruzione e progetto del Re (ramo, titolo, requisiti, prezzo, «già tuo»): le strutture nuove compaiono da sole.
- Nella scheda **Cibo** il bottone «📖 Come si fanno le conserve?» apre il Libro già filtrato.
- Corretto: le scorciatoie da tastiera (lettere, spazio = pausa) non scattano più mentre si scrive in un campo di testo (ricerca del Libro, email dei salvataggi).
- Test: `tests/libro.js` (confronta i numeri della guida con le regole di `sim.js`).
- Non verificato in un browser (aspetto della finestra e uso su telefono).

## v170 – 2026-11-29
Filiera della Chiesa e della pietra: Lapicida (altari e lapidi).
- **Lapicida** (Chiesa, titolo 6, dopo la cappella): scolpisce **1 altare da 3 pietre + 1 attrezzo** (massimo 6, nel Magazzino, durano).
- Ogni altare dà **+5% ai Favori** della Curia; con tutti e 6 **il bisogno di chiesa cala il 50% più piano** (la gente va meno spesso a messa).
- Modello 3D con altare, lapidi e blocco in lavorazione, scheda e icona. Test: `tests/lapicida.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v169 – 2026-11-29
Filiera del legno e della difesa: Palificatore (pali).
- **Palificatore** (Legno, titolo 5, dopo il guardaboschi): appuntisce **2 pali da 3 legni** (massimo 30, nel Magazzino, durano).
- Ogni **6 pali** fanno un tratto di palizzata: **+5% di difesa** contro i predoni (fino a +25%).
- Modello 3D con fascio di pali e palizzata, scheda e icona. Test: `tests/palificatore.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v168 – 2026-11-29
Filiera del legno: Bottega delle travi (travi maestre).
- **Bottega delle travi** (Legno, titolo 6, dopo il carradore): il travatore squadra **1 trave maestra da 6 assi + 2 chiodi** (massimo 10, nel Magazzino, durano finché non si usano).
- Ogni **miglioramento di una casa** usa **1 trave** (se c'è): i costruttori finiscono in **60% del tempo**.
- Modello 3D con travi squadrate e sega a telaio, scheda e icona. Test: `tests/travi.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v167 – 2026-11-29
Filiera della pietra: Malteria (malta).
- **Malteria** (Legno, titolo 5, dopo il calcinaio): l'impastatore prepara **3 malte da 2 calce + 2 pietre** (massimo 20, nel Magazzino).
- Ogni **nuovo cantiere** di un edificio che chiede almeno 8 pietre usa **2 malte** (se ci sono) e **costa il 15% di pietra in meno**.
- Modello 3D con vasca di malta, sacchi di calce e badile, scheda e icona. Test: `tests/malteria.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v166 – 2026-11-29
Filiera della pietra: Lastricatore (lastre).
- **Lastricatore** (Legno, titolo 4, dopo il muratore): taglia **3 lastre da 4 pietre** (massimo 30, nel Magazzino, durano).
- Con **20 lastre** le strade selciate sono **12% più veloci** e si consumano **la metà**.
- Modello 3D con pile di lastre e mazzuolo, scheda e icona. Test: `tests/lastricatore.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v165 – 2026-11-29
Ritocco di difesa: torri rinforzate dal presidio.
- Una **torre di guardia** sul lato che una Caserma presidia (scheda della Caserma, «Presidio») tira il **30% più forte** (`TOWER_POST` ×1,3): i guerrieri di guardia rinforzano gli arcieri. Sugli altri lati, o con la Caserma sul centro, la torre resta com'era.
- Il lato di una torre è quello del bordo più vicino al suo centro. Le mura non hanno ancora effetto.
- Test: nuovo `tests/torre-presidiata.js` (6 controlli). Non verificato in un browser WebGL (testo dell'aiuto della torre). Da fare: mura; guardie visibili al posto di guardia; richiesta legata alla guerra del Re.

## v164 – 2026-11-29
Filiera dell'acqua: Acquedotto (condotte).
- **Acquedotto** (Vita, titolo 5, dopo il pozzo): il fontaniere posa **1 tratto di condotta da 4 pietre + 2 assi + 1 barra** (massimo 12, nel Magazzino, durano).
- Con **8 condotte** i pozzi portano l'acqua **il 50% più lontano** (da 30 a 45 celle): più case hanno l'acqua senza un pozzo ogni dieci case.
- Modello 3D con tubi di terracotta, archi e vasca, scheda e icona. Test: `tests/acquedotto.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v163 – 2026-11-29
Filiera dell'acqua: Chiusa e gora.
- **Chiusa e gora** (Legno, titolo 6, dopo la segheria; sull'acqua): una diga con paratoie e un canale, con un guardachiuse. **Mulino, segheria, follone e cartiera entro 40 celle lavorano il 25% più in fretta**. Col gelo si ferma.
- Non produce merci e non consuma nulla: serve l'addetto.
- Modello 3D con diga, paratoie e canale, scheda e icona. Test: `tests/chiusa.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v162 – 2026-11-29
Filiera dell'acqua: Noria (irrigazione).
- **Noria** (Campi, titolo 5, dopo il mulino; sull'acqua): una ruota idraulica con una persona che la tiene in ordine **irriga i campi entro 24 celle**: ogni raccolto rende **un terzo di grano in più**. Col gelo si ferma.
- Non produce merci e non si consuma nulla: serve l'addetto.
- Modello 3D con grande ruota di legno e secchielli, scheda e icona. Test: `tests/noria.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v161 – 2026-11-29
Filiera dell'acqua: Ghiacciaia (ghiaccio).
- **Ghiacciaia** (Campi, titolo 5, dopo l'affumicatoio): il ghiacciaiolo taglia **3 blocchi di ghiaccio a ciclo** (massimo 20) **solo quando il lago gela**. D'estate il ghiaccio si scioglie (1 ogni 10 abitanti al giorno).
- Con ghiaccio per il 15% degli abitanti la **frutta marcisce la metà** e d'estate le bevande fresche danno **+2 di Contentezza**. (Nel gioco marcisce solo la frutta: carne e pesce non marciscono, quindi per ora non cambiano.)
- Modello 3D con cantina sotto la paglia e blocchi azzurri, scheda e icona. Test: `tests/ghiacciaia.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).
- Nota: nel commit v160 dell'altra chat il file `VERSION` era vuoto; con questa versione torna a 161.

## v160 – 2026-11-29
Funzione nuova: giardini di specializzazione (pesca, caccia, bacche) con grafica solo specialistica.
- **Grafica:** le case con `side` pesca/caccia/bacche non disegnano più il giardino generico (aiuole, galline, fiori): il blocco principale mostra solo reti e graticci, pelli e selvaggina, o cespugli carichi; ogni cella aggiuntiva ha un piccolo elemento dell'attività. Rimossi i props d'angolo di v112.1.
- **Bacche:** circa il 30% delle case non di legna con cespugli vicini nasce specializzato nelle bacche; escono a raccogliere con probabilità 0,8.
- Documentazione: nuovo `docs/giardini.md` con tutti i tipi di giardino.
- Non verificato in un browser WebGL (solo smoke test).

## v159 – 2026-11-29
Filiera dell'acqua: Reteiaio (reti da pesca).
- **Reteiaio** (Campi, titolo 4, dopo il pescatore): annoda **2 reti da pesca da 2 corde** (massimo 30, nel Magazzino). Le reti si consumano (0,4 al giorno per capanna di pescatori, non col gelo).
- Con **2 reti per capanna** ogni uscita dei pescatori rende **+25% di pesce**. Canapa → corda → reti → pesce.
- Modello 3D con rete stesa sui pali e galleggianti, scheda e icona. Test: `tests/reteiaio.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v158 – 2026-11-29
Funzione nuova: udienza dal Re (la fama si spende in benefici).
- **Dove:** nel pannello degli editti (📜), sezione «Udienza dal Re», dal titolo 4. Il Re concede **un beneficio ogni 3 giorni** al massimo, in cambio di fama (che si guadagna con i soccorsi ai paesi vicini; spenderla riduce anche il bonus di famiglie in arrivo).
- **Sovvenzione della corona** (4 di fama): 25 monete per livello di titolo in cassa. **Carovana reale** (6): 40 legno, 30 pietra, 10 ferro, fin dove c'è posto nei magazzini. **Armeria regia** (8): 4 armi e 2 armature (serve una Caserma). **Stipendi a carico del Re** (10): per 5 giorni li paga di nuovo il Re invece della cassa (solo dalla Città, prima li paga già lui).
- Salvataggi: `S.grace` (attesa, contatore, scadenza degli stipendi); i vecchi salvataggi partono senza attese.
- Test: nuovo `tests/grazie.js` (16 controlli). Non verificato in un browser WebGL (sezione del pannello e pulsanti). Da fare: altri benefici (famiglie, titoli, prezzi) e tarare costi e frequenza su partite lunghe.

## v157 – 2026-11-29
Funzione nuova: lavoro in barra, gruppi espandibili con i dettagli, pannelli spostabili.
- **Lavoro:** la barra ha ora «Posti di lavoro» (occupati/posti richiesti dagli edifici) e «All'opera» (chi sta lavorando davvero in questo momento / chi ha un posto: non conta chi dorme, mangia, è malato o sta andando al lavoro). `stats()` espone `working` e `jobList` (per mestiere: edifici, posti, addetti, all'opera; esclusi i posti dei cittadini-proprietari `sur`). Stati di riposo in `REST_ST` (`sim.js`).
- **Gruppi espandibili:** aprendo un gruppo della barra (▾) sotto le voci compare una scheda con più informazioni, che si aggiorna a ogni tick finché è aperta: **Risorse** (scorte per categoria), **Dispensa** (i cibi del borgo), **Popolo** (posti, occupati, all'opera, liberi, elenco per mestiere con barra di riempimento, abitanti/bambini/malati/affamati), **Paese** (cassa, baratti, aiuti, stagione e giorno).
- **Pannelli spostabili:** i pannelli «Terra Murata» (obiettivi), Layer, scheda dell'edificio e la finestra del Borgo si trascinano dal titolo; doppio clic sul titolo = posizione originale; la posizione si ricorda (`localStorage` `bv_panelpos`), resta dentro lo schermo se si ridimensiona, e un bottone dentro il titolo non avvia il trascinamento. I suggerimenti (tooltip) delle risorse restano quelli del browser, quindi non spostabili: se intendevi quelli, dimmelo.
- Test: nuovi `tests/lavoro.js` (borgo vero: all'opera ≤ assegnati ≤ abitanti, coerenza per mestiere, di notte meno gente al lavoro) e `tests/pannelli.js` (DOM vero in Chromium: trascinamento, ripristino, memoria, dettagli dei gruppi). Non verificato nel gioco completo in un browser WebGL né con il tocco.

## v156 – 2026-11-29
Funzione nuova: si vede cosa tengono Magazzini e Granai.
- **Nel cortile** di ogni Magazzino e Granaio (non del Centro) compaiono fino a 8 cumuli: tronchi, blocchi di pietra, barre, assi, sacchi, casse di pane/pesce/carne, rotoli di stoffa. Più merce rispetto al massimale = cumulo più grande (da 1 a 6 pezzi); si aggiornano ogni 0,8 s e solo vicino alla telecamera.
- **Nel pannello** ogni riga di merce ha una barra dorata che si riempie col contenuto (merce / massimale).
- Test: nuovo `tests/magazzino-grafica.js` (senza WebGL). Non verificato l'aspetto in un browser con grafica.

## v155 – 2026-11-29
Funzione nuova: battute contro i lupi (secondo tipo di richiesta d'aiuto dei paesi vicini).
- **Chiamata dei lupi:** circa una richiesta su tre è di un paese assediato dai lupi. L'impresa è **più dura (×1,25)** delle altre; se riesce si torna con **pelli** (in magazzino, utili a pellicciaio e pergamenaio) e **1 di fama nel Regno**, ma niente monete.
- Se fallisce, nessuna pelle e perdite come per le altre missioni. Regole di invio, ritorno, gradi, armi e armature invariate.
- Salvataggi: i vecchi salvataggi hanno solo richieste di tipo normale.
- Test: nuovo `tests/soccorso-lupi.js` (12 controlli). Bilanciamento: due prove di 40 giorni (v148) mostrano circa una chiamata ogni 7-10 giorni; le pelli (2+2×guerrieri)×(giorni−1) non sono ancora tarate su più prove.
- Non verificato in un browser WebGL (testo della richiesta nel riquadro). Da fare: richiesta legata alla guerra del Re; altri effetti della fama.

## v154 – 2026-11-29
Filiera del cibo: Pasticceria (dolci).
- **Pasticceria** (Campi, titolo 5, dopo il forno): il pasticcere cuoce **3 dolci da 2 farine + 1 miele** (massimo 30, nei Granai).
- I dolci si mangiano **prima di ogni altra scorta** e **saziano 20 invece di 15**; con dolci per un decimo degli abitanti le case hanno **+2 di Contentezza**.
- Modello 3D con banco di vassoi e forno a cupola, scheda e icona. Test: `tests/pasticceria.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v153 – 2026-11-29
Filiera della pietra: Scalpellino (sculture).
- **Scalpellino** (Legno, titolo 4, dopo il muratore): scolpisce **1 scultura da 3 pietre + 1 attrezzo** (massimo 10, durano).
- Ogni **3 sculture** i mercanti in visita trattano **un pezzo in più per merce** (fino a +3).
- Modello 3D con blocchi, statuetta e capitello, scheda e icona. Test: `tests/scalpellino.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v152 – 2026-11-29
Filiera della Chiesa e del vetro: Vetrario (vetrate istoriate).
- **Vetrario** (Chiesa, titolo 6, dopo l'abbazia): assembla **1 vetrata istoriata da 3 vetri + 1 carbone** (massimo 6, durano; lavora piano).
- Ogni vetrata dà **+6% ai Favori** della Curia; con tutte e 6 chi va in chiesa ha **+3 di Contentezza**.
- Modello 3D con vetrata a colori, scheda e icona. Test: `tests/vetrario.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v151 – 2026-11-29
Filiera dei tessuti: Arazziere (arazzi).
- **Arazziere** (Tessuti, titolo 6, dopo la tintoria): tesse **1 arazzo da 4 tessuti + 1 corda** (massimo 8, durano; lavora piano).
- Nelle case di **livello 3 o più** gli arazzi danno fino a **+4 di Contentezza** (con un arazzo ogni 15 abitanti).
- Modello 3D con telaio e arazzo a righe, scheda e icona. Test: `tests/arazziere.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v150 – 2026-11-29
Filiera dei metalli: Chiodaio (chiodi).
- **Chiodaio** (Legno, titolo 4, dopo il fabbro): forgia **6 chiodi da 1 barra + 1 carbone** (massimo 60, nel Magazzino). I chiodi si consumano (1 ogni 20 abitanti al giorno).
- Con chiodi per metà degli abitanti **gli edifici si logorano fino al 20% in meno** (si somma al tetto di tegole).
- Modello 3D con incudine e chiodi appesi, scheda e icona. Test: `tests/chiodaio.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).
- Correzione (v150.1): un apice di troppo nell'elenco della palette Botteghe impediva l'avvio del gioco; sistemato (smoke-render ora eseguito prima del push).

## v149 – 2026-11-29
Grafica delle filiere approvate.
- **Tetti di tegole:** le case che ricevono le tegole dal tegolaio cambiano subito il tetto (da paglia a coppi rossi).
- **Campane:** con almeno una campana fusa compaiono, e dondolano piano, nell'apertura del campanile di cappella, chiesa, pieve e abbazia e nella lanterna della torre di guardia.
- **Orologio:** con l'orologio costruito appare il quadrante sul campanile e sulla torre di guardia.
- **Selle:** i cavalli della scuderia portano la sella appena c'è una sella in magazzino.
- Non verificato in un browser WebGL (qui Three.js non si carica): posizioni e proporzioni di campane, quadranti e selle da controllare a occhio.

## v148 – 2026-11-29
Ritocco dell'interfaccia: barra delle risorse personalizzabile e solo con disegni.
- **Niente nomi scritti:** ogni risorsa mostra solo il disegno e il numero; il nome (con la spiegazione) compare passando il mouse sopra, ed è anche il nome accessibile per i lettori di schermo.
- **Sceglie l'utente:** il pulsante ⚙ in fondo alla barra apre la modalità di scelta: tutte le risorse dei gruppi sono visibili e un clic su una risorsa la fissa alla barra (contorno dorato) o la sposta nel menu a tendina del gruppo (▾). Un secondo clic su ⚙ chiude. La scelta si ricorda (`localStorage` `bv_pins`) e si può cambiare quando si vuole; di base restano in barra Legno, Pietra, Cibo, Abitanti, Malati, Felicità, Cassa, Giorno.
- Le botteghe nuove dei menu (maniscalco) sono messe nella sottocategoria Metalli e hanno il loro disegno.
- Test: `tests/barra-risorse.js` verifica nomi solo nel suggerimento, scelta con ⚙, salvataggio e ripristino dopo il ricaricamento (DOM vero in Chromium). Non verificato nel gioco completo in un browser WebGL né su schermo stretto/tocco.

## v147 – 2026-11-29
Funzione nuova: presidio di un lato (controllo diretto dei guerrieri della Caserma).
- **Scelta del lato:** nella scheda di ogni Caserma, «Presidio»: Centro (come prima), Nord, Est, Sud o Ovest (`b.post`). Si può cambiare in ogni momento; più Caserme possono presidiare lati diversi.
- **Sul posto:** contro nemici che arrivano dal lato presidiato (briganti, lupi, esercito del Re: conta da dove arriva il nemico più vicino) i guerrieri di quella Caserma partono già sul bordo di quel lato e valgono **×1,15** (punti ferita, danno e forza per la leva dei cittadini). Contro nemici da altri lati partono dalla Caserma come prima.
- **Deterrenza:** i briganti che scelgono un lato presidiato lo **rilanciano una volta** (ne scelgono un altro; non sempre lo evitano). Presidiare un lato ne lascia quindi più scoperto un altro: bisogna decidere dove tenere la guardia. Non vale per i lupi (escono dal bosco) né per l'esercito del Re.
- Salvataggi: `b.post` si salva con l'edificio; i vecchi salvataggi e le Caserme esistenti restano sul centro.
- Test: nuovo `tests/presidio.js` (21 controlli: lati delle celle, validazione, rilancio dei briganti, partenza dal bordo con bonus, nessun effetto per altri lati, salvataggio).
- Non verificato in un browser WebGL (pulsanti del presidio nella scheda della Caserma, figure che compaiono sul bordo). Da fare: guerrieri che stazionano visibilmente al posto di guardia; paga dei soldati solo se il bilancio regge; presidio anche per torri e mura.

## v146 – 2026-11-29
Filiera del legno e dei metalli: Orologiaio (orologio della torre).
- **Orologiaio** (Legno, titolo 6, dopo la fonderia di campane): costruisce **l'orologio della torre da 8 barre + 2 carboni**; serve una campana già fusa (non si consuma). Ne basta uno.
- Finché l'orologio c'è, **tutti lavorano il 5% più in fretta**.
- Modello 3D con torrino e quadrante, scheda e icona. Test: `tests/orologiaio.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v145 – 2026-11-29
Filiera della Chiesa: Miniatore (codici miniati).
- **Miniatore** (Chiesa, titolo 6, dopo lo scriptorium): orna **1 codice da 2 pergamene + 1 cera + 1 allume** (massimo 6, durano; lavora piano).
- Ogni codice dà **+8% ai Favori** della Curia e **+2% alla velocità della scuola**.
- Modello 3D con leggio e codice aperto, scheda e icona. Test: `tests/miniatore.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v144 – 2026-11-29
Funzione nuova: accesso con Google per i salvataggi nel cloud.
- Nel pannello 💾 Salvataggi, sezione «Account e cloud», c'è **«Entra con Google»** accanto al link via email. Non spedisce email, quindi non conta nel limite di 2 email all'ora del servizio incluso in Supabase.
- La pagina va da Google e torna al gioco: se si sta giocando, prima chiede conferma e salva la partita nel posto automatico del dispositivo; al ritorno, ad accesso riuscito, **la partita riprende da sola** (segno in `sessionStorage`, solo se il salvataggio è ancora quello e non si sta già giocando). Se il salvataggio non riesce, l'accesso non parte.
- Messaggi chiari se Google rifiuta o l'accesso viene annullato (`?error=…` al ritorno); il link email scaduto ha il suo messaggio come prima.
- Configurazione: client OAuth «Borgo Vivo web» nel progetto Google Cloud `borgo-vivo` (stato «Test», solo permessi base openid, email, profilo), provider Google attivo in Supabase. Dettagli in `docs/cloud-supabase.md`.
- Test: `tests/cloud-render.js` (sezione 13b; ora tiene lo storico degli avvisi, perché l'avviso del seme della valle copriva quello del cloud). Non verificato con il vero Google in un browser: va provato su https://grelde.github.io/borgo-vivo/ dopo la pubblicazione.

## v143 – 2026-11-29
Filiera dei tessuti: Pellicciaio (pellicce).
- **Pellicciaio** (Tessuti, titolo 6, dopo la conceria): concia **1 pelliccia da 2 pelli + 1 sale** (massimo 30, nel Magazzino).
- D'inverno le pellicce si consumano (1 ogni 12 abitanti al giorno); con pellicce per un quarto degli abitanti **le malattie da freddo calano fino al 30%**.
- Modello 3D con telai di pelli e mantelli appesi, scheda e icona. Test: `tests/pellicciaio.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v142 – 2026-11-29
Filiera della difesa: Sellaio (selle).
- **Sellaio** (Difesa, titolo 6, dopo la scuderia): cuce **1 sella da 2 cuoio + 1 asse** (massimo 6, durano).
- Ogni cavallo sellato (al più quante selle) aggiunge **+3% alla difesa** contro i predoni.
- Modello 3D con cavalletto e rotoli di cuoio, scheda e icona. Test: `tests/sellaio.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v141 – 2026-11-29
Filiera del legno: Cestaio (ceste).
- **Cestaio** (Legno, titolo 3, dopo il guardaboschi): intreccia **3 ceste da 2 legni** (massimo 30, nel Magazzino). Le ceste si consumano (1 ogni 10 abitanti al giorno).
- Con ceste per un quinto degli abitanti **si porta un pezzo in più a viaggio anche senza carro**, e la **frutta marcisce il 30% in meno**.
- Modello 3D con ceste impilate e fasci di vimini, scheda e icona. Test: `tests/cestaio.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v140 – 2026-11-29
Filiera del cibo: Grotta di stagionatura (formaggio stagionato).
- **Grotta di stagionatura** (Campi, titolo 6, dopo il caseificio): lo stagionatore fa maturare **3 formaggi + 1 sale in 3 formaggi stagionati** (massimo 30; lavora piano e lascia sempre 4 formaggi freschi).
- Il formaggio stagionato **sazia di più** (25 invece di 15) e vale molto ai mercanti (Rocca Alta 13, Porto Fiorito 12, Campomaggio 12 contro i 7 del fresco); se ne tengono sempre 6. Si mangia dopo il resto del cibo di scorta.
- Modello 3D con ingresso in collina e assi di formaggi, scheda e icona. Test: `tests/stagionato.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v139 – 2026-11-29
Funzione nuova: soccorso ai paesi vicini (i battaglioni escono dal borgo).
- **Richieste di aiuto:** dal titolo 4, con una Caserma che ha guerrieri in forze e almeno una rotta aperta, un paese vicino chiede aiuto contro i briganti (riquadro delle petizioni, in alto a sinistra: **Invia** / **Rifiuta**). La richiesta indica quanti guerrieri, per quanti giorni (2-3), la difficoltà (facile, media, dura) e la ricompensa: denari **oppure** fama nel Regno. Una alla volta, ogni 5-9 giorni; scade dopo 2 giorni.
- **La missione:** partono i guerrieri più forti (grado, arma, armatura: portano con sé arma e armatura). Le figure camminano fino al bordo, dal lato di quel paese, e escono dal borgo; gli abitanti restano «in missione» (`away`, invisibili, bisogni fermi, posto in Caserma conservato) e **non scendono in campo** se arrivano briganti: finché sono via il borgo è meno difeso. Non si parte se il borgo è sotto attacco o la Caserma non ha abbastanza guerrieri in forze.
- **Il rientro:** a fine missione si tira l'esito (più forza di grado, armi e armature rispetto alla difficoltà = più probabilità, da 10% a 97%). **Successo:** ricompensa (monete in cassa o fama), qualche ferito, rari caduti. **Fallimento:** niente ricompensa, fama −1, più feriti e più caduti. I superstiti tornano a piedi dal bordo alla Caserma con arma e armatura; la missione vale come battaglia superata (esperienza).
- **Fama nel Regno** (`S.fame`, 0-100): ogni punto richiama più famiglie (+1% di petizioni in arrivo, al più +30%). Si vede nella scheda della Caserma insieme alle missioni in corso.
- **Salvataggi:** `S.aid` e `S.fame` si salvano; i vecchi salvataggi ripartono senza missioni né fama; un abitante «in missione» senza missione registrata viene liberato.
- Test: nuovo `tests/spedizioni.js` (47 controlli: richieste e condizioni, rifiuto e accettazione, assenti che non combattono, successo e fallimento con esito forzato, caduti, fama e bonus, salvataggio a metà missione, abitante orfano).
- Non verificato in un browser WebGL (scheda della richiesta, figure che escono e rientrano dal bordo). Da fare: ordini ai gruppi e presidio di un lato o di una zona; paga dei soldati solo se il bilancio regge; bilanciare ricompense, difficoltà e frequenza giocando; altri effetti della fama (prezzi, titoli); richieste con altri tipi di aiuto (lupi, guerra del Re).

## v138 – 2026-11-29
Filiera del cibo: Burrificio (burro).
- **Burrificio** (Campi, titolo 6, dopo il caseificio): il burraio zangola **2 burro** da 2 latte (degli ovili vicini, in comune con il casaro) + 1 sale. Il burro si tiene (massimo 30).
- Si mangia dopo frutta e conserve di frutta e **prima di salumi e formaggi**; si vende ai mercanti (Rocca Alta 8, Porto Fiorito 7, Campomaggio 7), se ne tengono sempre 10.
- Modello 3D con zangola e panetti, scheda e icona. Test: `tests/burro.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v137 – 2026-11-29
Filiera del cibo: Conservificio (conserve di frutta e miele).
- **Conservificio** (Campi, titolo 6, dopo frutteto e apiario): il confettiere cuoce **3 conserve** da 2 frutta + 1 miele (marmellate e frutta candita, massimo 40). Le conserve **non marciscono**: nutrono tutto l'anno, anche d'inverno.
- Si mangiano subito dopo la frutta fresca e prima di salumi e formaggi; i mercanti le pagano bene (Rocca Alta 8, Porto Fiorito 7, Campomaggio 7), se ne tengono sempre 10.
- Modello 3D con paiolo e scaffale di vasi, scheda e icona. Test: `tests/conserve.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v136 – 2026-11-29
Filiera del cibo: Frutteto.
- **Frutteto** (Campi, titolo 4, dopo il granaio): il frutticoltore raccoglie **frutta fresca**: 1 per ciclo in primavera, **3 in estate e autunno**, niente d'inverno. La frutta va nei Granai (massimo 40) e le famiglie senza cibo in casa la mangiano **prima delle conserve**.
- La frutta marcisce piano: 4% al giorno (6% d'estate). Con le conserve (frutta + miele, prossimo passo) durerà tutto l'anno.
- Modello 3D con filari e capanno, scheda e icona. Test: `tests/frutteto.js`. L'orto delle famiglie c'era già (giardino della casa), quindi non c'è un edificio «orto».
- Non verificato in un browser WebGL (modello 3D e scheda).

## v135 – 2026-11-29
Funzione nuova: l'esercito prende forma (primo passo): gradi dei guerrieri, armature e difesa dal titolo 4.
- **Gradi:** ogni giorno in caserma è un giorno di addestramento (`v.svc`); ogni battaglia superata vale 3 giorni (`v.bt`, contano le prime 6). Recluta → **fante** (8 giorni, forza ×1,2) → **veterano** (24 giorni, ×1,45). Il grado si vede nel mestiere («Guerriero (veterano)») e nel testo della Caserma; chi cade perde l'esperienza con la vita.
- **Armature:** nuova merce `armor` nel Magazzino. L'armaiolo ne forgia una per posto di guerriero (2 barre + 1 cuoio) ma solo quando ogni guerriero ha già un'arma. Chi la indossa ha ×1,35 punti ferita; se sopravvive la riporta in magazzino, se muore è perduta. Nella leva dei cittadini la forza dei difensori tiene conto di grado e armatura (`g.str`).
- **Titolo 4:** Armeria, Bottega dell'arcaio e Scuderia ora si comprano dal titolo 4 (prima 5, 5 e 6), come Torre e Caserma.
- **Salvataggi:** i vecchi salvataggi ripartono con zero armature e senza giorni di servizio (tutti reclute).
- Test: nuovo `tests/esercito.js` (30 controlli: costanti e titolo, giorni di servizio, forza in battaglia per grado, armatura che esce e rientra, produzione solo con le armi pronte, salvataggio); `tests/storage.js` aggiornato con la nuova merce.
- Non verificato in un browser WebGL (testi del pannello Caserma/Armeria e voce «Armature» nel Magazzino). Da fare, a pezzi: battaglioni che escono ad aiutare i paesi vicini (ricompense in denari e fama nel Regno), ordini ai gruppi e presidio, paga sostenibile (solo se il bilancio regge).

## v134 – 2026-11-29
Filiera nuova: Maniscalco (ferri da cavallo).
- **Maniscalco** (Difesa, titolo 6, dopo la scuderia): forgia **4 ferri da cavallo** da 1 barra di ferro + 1 carbone (massimo 40). Ogni cavallo porta 4 ferri, che si consumano in 8 giorni.
- **Effetti con tutti i cavalli ferrati:** il carro con cavallo tira **un viaggio in più** (4 invece di 3) e il contributo dei cavalli alla difesa vale il **50% di più**. Con ferri per metà dei cavalli l'effetto sulla difesa è proporzionale; il viaggio in più serve la copertura piena.
- Modello 3D con fucina aperta e ferri appesi, scheda e icona. Test: `tests/maniscalco.js`. Le «armature leggere» proposte non ci sono.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v133 – 2026-11-29
Funzione nuova: account e salvataggi nel cloud (la stessa partita da qualunque dispositivo o browser).
- **Account con link via email** (senza password) su Supabase, server in Irlanda (UE), piano gratuito. Nel pannello 💾 Salvataggi, sezione «Account e cloud»: scrivi l'email, ricevi il link, entri. Il gioco resta giocabile senza account e senza rete: il salvataggio sul dispositivo è sempre la copia di sicurezza.
- **Cloud:** i posti automatico, 1, 2 e 3 si copiano nella tabella `saves` (una riga per utente e posto, compressa con gzip: circa 15 KB per una città giovane). Salvando nei posti 1-3 con l'account attivo la partita va anche nel cloud; l'automatico ci va al massimo ogni 5 minuti se la partita è avanzata, e subito quando la scheda va in secondo piano o si chiude.
- **Conflitti:** ogni dispositivo ricorda l'ultima versione del cloud che ha scritto o scaricato. Se nel cloud c'è altro, il gioco mostra le due partite e chiede prima di sovrascrivere; l'automatico si ferma (avviso e pannello) finché non scegli. Un salvataggio di un formato più recente del gioco non viene mai toccato. Elenco del cloud con Carica ed Elimina, e «Elimina i miei salvataggi dal cloud».
- Libreria `supabase-js` 2.119.2 da jsdelivr (senza controllo di integrità SRI); se non si carica il cloud si spegne e il resto funziona. Nel codice c'è solo la chiave pubblica, protetta dalle regole di accesso della tabella (SQL e impostazioni in `docs/cloud-supabase.md`). I tasti nella casella dell'email non comandano il gioco.
- Limiti noti: il servizio email incluso invia 2 email all'ora per tutto il progetto (per più giocatori serve un SMTP proprio o l'accesso con Google); non c'è ancora l'eliminazione dell'account, solo dei salvataggi; il progetto gratuito va in pausa dopo una settimana senza attività.
- Test: `tests/cloud-render.js` (client Supabase finto in memoria). Non verificato con il vero Supabase né in un browser: invio dell'email, ritorno dal link e salvataggio reale vanno provati su https://grelde.github.io/borgo-vivo/ dopo la pubblicazione.

## v132 – 2026-11-29
Filiera nuova: Fonderia di campane.
- **Fonderia di campane** (Legno e pietra, titolo 6, dopo l'altoforno): il campanaro fonde **1 campana** da 4 barre di ferro + 2 carbone (lavora piano). Al massimo **3 campane** in tutto il paese, per sempre.
- **Effetti:** ogni campana dà **+5% di difesa** contro i briganti (a suon di campana il popolo si raduna) e **+10% di Favori** dalla Curia (3 campane: +30%).
- Modello 3D con fossa di fusione e campana su cavalletto, scheda e icona. Test: `tests/campane.js`. Le campane non si vedono ancora sui campanili.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v131 – 2026-11-29
Filiera nuova: Zecca (monete d'argento).
- **Zecca** (Commercio, titolo 5, dopo l'ufficio delle tasse): il monetiere batte **3 monete** da 1 barra di ferro + 1 carbone, ma **al giorno non più di 12 monete**: affianca tasse e commercio senza far gonfiare la moneta. Le monete vanno nelle casse del Centro Cittadino (`S.minted` ne tiene il conto).
- Modello 3D con incudine e cassa ferrata, scheda e icona. Test: `tests/zecca.js` (210 monete in 20 giorni, sempre sotto il tetto).
- Non verificato in un browser WebGL (modello 3D e scheda). Il bilancio economico non è stato ritarato: se la zecca rende troppo, si abbassa `MINT_DAY`.

## v130 – 2026-11-29
Filiera nuova: Tegolaio (tetti di tegole).
- **Tegolaio** (Legno e pietra, titolo 5, dopo la fornace dei mattoni): 2 argille + 1 carbone (o 3 legni) → 4 **tegole**.
- **Tetti:** ogni giorno fino a 3 case abitate ricevono un tetto di tegole (4 tegole a casa). La casa col tetto **si logora la metà** (meno riparazioni con gli attrezzi) e d'inverno **soffre meno il freddo** (-15% di rischio di malattia da freddo).
- Le tegole si vendono ai mercanti (5 monete); se ne tengono sempre 8. Modello 3D, scheda e icona. Non c'è ancora un tetto diverso disegnato sulle case. Test: `tests/tegolaio.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v129 – 2026-11-29
Filiera nuova: Allumiera e mordente.
- **Allumiera** (Tessile e cuoio, titolo 6, dopo la tintoria): 3 pietre + 1 carbone (o 3 legni) → 2 **allume**.
- **Mordente:** la tintoria che trova allume nelle scorte ne usa 1 per ciclo e tinge **2 pezze invece di 1**; senza allume lavora come prima (non si blocca).
- L'allume si vende ai mercanti (Rocca Alta 12, Porto Fiorito 11, Campomaggio 10); se ne tengono sempre 4. Modello 3D, scheda e icona. Test: `tests/allume.js`.
- Non verificato in un browser WebGL (modello 3D e scheda).

## v128 – 2026-11-29
Nuovo edificio: Bottega dell'erborista, il medico dei primi livelli (solo malattie).
- **Bottega dell'erborista** (Vita, titolo 2, dopo il pozzo): non serve la scuola. Entro 32 celle dalla bottega, con il suo erborista al lavoro: rischio di ammalarsi -20%, guarigione +40% più rapida, rischio di morte -30%; senza ospizio frena anche un po' il contagio (-15%).
- L'**Ospizio** (Chiesa e Curia, titolo 3) resta più forte e prevale dove copre; il **cerusico** continua a curare le ferite (l'erborista no).
- Modello 3D con erbe appese e orto, scheda, icona e messaggio di avviso. Test: `tests/erborista.js`.
- Non verificato in un browser WebGL (modello 3D e scheda). L'effetto sul tasso di malattia è verificato nei suoi parametri e nel raggio, non con una simulazione statistica di epidemie.

## v127 – 2026-11-29
Cambio di regole: rotte commerciali con i materiali, dal Casale; il Centro cittadino riscuote le tasse.
- **Rotte con i materiali:** Valmora costa 30 legno e 15 pietra, Rocca Alta 60 legno, 40 pietra e 20 assi, Porto Fiorito 80 pietra, 40 assi e 20 ferro (`TOWNS[id].mat`). Solo l'ultima, **Campomaggio**, si apre con le monete (500, `cost`). I materiali escono dalle scorte non impegnate.
- **Dal titolo di Casale, insieme al Magazzino:** in storia le rotte si aprono dal titolo di Casale (`S.rank>=1`); non serve più la Merceria. Le carovane arrivano alla Merceria aperta o, se non c'è, a un **Magazzino** con il magazziniere (`tradeHubs`). Senza Merceria la città non compra beni da scaffale (`demandOf`), solo materiali, cibo e simili.
- **Valmora, la prima rotta,** commercia solo i materiali più semplici: vende e compra legno, pietra e assi.
- **Il Centro cittadino riscuote:** senza ufficio delle tasse il Centro raccoglie dalle famiglie ogni `CENTER_WEEK` = 14 giorni il `CENTER_SHARE` = 60% del dovuto (`centerCollect`, non oltre la cassa della famiglia). Con l'ufficio l'esattore passa ogni 7 giorni e riscuote tutto il dovuto: meglio e più in fretta. L'aliquota dell'editto e il suo effetto sulla felicità valgono anche quando riscuote il Centro; la previsione del bilancio ne tiene conto.
- Test: nuovo `tests/centro-tasse.js`; aggiornati `commercio.js`, `stipendi.js`, `tasse.js`. Non verificato in un browser WebGL.

## v126 – 2026-11-29
Filiera nuova: Distilleria (acquavite).
- **Distilleria** (Campi, titolo 6, dopo la cantina): 3 vino in eccedenza (restano sempre 6 vini di riserva) + 1 carbone (o 3 legni) → 2 **acquaviti**.
- **Cura:** con acquavite nelle scorte il cerusico cura le ferite il 50% più in fretta (1 acquavite ogni 60 punti di salute curati).
- **Commercio:** l'acquavite si vende ai mercanti (Rocca Alta 22, Porto Fiorito 24, Valmora e Campomaggio 20), più del vino; se ne tengono sempre 4.
- Acquavite nel Magazzino; modello 3D, scheda e icona. Test: `tests/distilleria.js` (`healTick` esportato in `_t`).
- Non verificato in un browser WebGL (modello 3D e scheda).

## v125 – 2026-11-29
Filiera nuova: Colombaia, concimazione dei campi e Peschiera.
- **Colombaia** (Campi, titolo 4, dopo l'ovile): 2 **concime** a ciclo. Ogni 2 raccolti dei campi un contadino sparge 1 concime e porta **1 grano in più**.
- **Peschiera** (sull'acqua; Campi, titolo 4, dopo la capanna del pescatore): 1 pesce a ciclo in ogni stagione, anche col ghiaccio (più lenta della pesca).
- Concime nel Magazzino; modelli 3D, schede e icone. Test: `tests/colombaia.js`.
- Non verificato in un browser WebGL (modelli 3D e schede).

## v124 – 2026-11-29
Filiera nuova: Mulino a vento e Frantoio.
- **Mulino a vento** (Campi, titolo 4, dopo il mulino): macina senza acqua, ma rende meno: 3 grano → 2 farina. Aumenta anche la capienza della farina.
- **Frantoio** (Campi, titolo 5, dopo il mulino a vento): 3 grano in eccedenza (semi di lino e colza) → 2 **olio**. L'olio fa luce come le candele (conta nella copertura; si consumano prima le candele, poi l'olio).
- Olio nel Magazzino; modelli 3D (il mulino a vento ha le pale che girano), schede e icone. Test: `tests/mulinovento.js`.
- Non verificato in un browser WebGL (modelli 3D e schede).

## v123 – 2026-11-29
Filiera nuova: carta e pergamena (Cartiera e Pergamenaio).
- **Cartiera** (sull'acqua; Tessile e cuoio, titolo 6, dopo il tessitore): 1 tessuto (stracci) → 3 fogli di **carta**. **Pergamenaio** (Tessile e cuoio, titolo 6, dopo la conceria): 2 pelli + 1 calce → 3 fogli di **pergamena**.
- I fogli si consumano (1 ogni 15 abitanti al giorno, prima la carta). Con fogli per il 20% degli abitanti la **scuola insegna fino al 40% più in fretta** e lo **scriptorium dà fino al 50% di Favori in più**.
- Carta e pergamena stanno nel Magazzino; disegni, schede e icona nel menu Botteghe (Tessuti e cuoio). Test: `tests/cartiera.js`.
- Non verificato in un browser WebGL (modelli 3D e schede).

## v122 – 2026-11-29
Ritocco dell'interfaccia: barra delle risorse più raccolta.
- La barra in alto andava su due righe e copriva il pannello sotto: ora i quattro gruppi mostrano solo le voci principali (Risorse: Legno, Pietra · Dispensa: Cibo · Popolo: Abitanti, Malati, Felicità · Paese: Cassa, Giorno) e stanno su una sola riga.
- Il resto di ogni gruppo (Ferro, Assi · Grano·Farina, Legna case · Fede, Al lavoro · Baratti) si apre con un clic sull'etichetta del gruppo (▾) in una finestrella sotto la barra; si chiude cliccando fuori, con Esc o aprendo un altro gruppo. Nel gruppo Risorse la finestrella ha anche «Tutte le scorte ›» che apre la scheda Risorse (prima era l'etichetta).
- Gli id dei contatori non cambiano. Test: `tests/barra-risorse.js` verifica apertura/chiusura e che la barra stia su una riga a 1500 px. Non verificato nel gioco completo in un browser WebGL né su schermo stretto/tocco (lì la finestrella occupa tutta la larghezza sotto la barra).

## v121 – 2026-11-29
Cambio di regole: la fusione di due case è un cantiere.
- La famiglia della casa che sparisce si trasferisce subito e la casa viene demolita; poi i costruttori portano i materiali (8 legno, 6 pietra; senza scorte la fusione non parte) e **costruiscono sul suo terreno una nuova ala** della casa vicina: si vedono i muri salire, le pietre e le assi accatastate, il tetto in cima.
- A fine lavori l'ala resta come parte della casa (`b.wing`), il giardino dell'altra casa si aggiunge al suo e i posti aumentano (+2, `merged`). Prima la fusione era immediata.
- Pannello: «Lavori in corso: nuova ala per unire due case». Test: `tests/fusione.js` (cantiere con materiali portati e fine lavori), `tests/densita.js` adattato.
- Non verificato in un browser WebGL (grafica dell'ala e del cantiere).

## v120 – 2026-11-29
Funzione nuova: il popolo recupera il bottino dei briganti caduti sulla via del ritorno.
- **Il bottino cade a terra:** un predone che muore con la refurtiva addosso (cioè dopo aver raggiunto il magazzino o il centro, in fuga) la lascia dove cade (`dropLoot`; `S.raid.spoils`: legno, pietre, monete; più cadaveri nello stesso punto si sommano). Chi muore prima di arrivare non lascia nulla. Avviso: «la refurtiva è a terra e il popolo andrà a recuperarla».
- **Il popolo lo va a prendere:** quando è giorno e non c'è più nessun brigante o lupo in campo, gli adulti liberi entro `LOOT_R` = 70 celle escono (`goLoot`, in `decide` prima del lavoro: chi ha un mestiere lo riprende dopo) e prendono un carico di al massimo `LOOT_CHUNK` = 8 pezzi (stati `toLoot` e `toLootBack`). Non vanno più persone del necessario. Legno e pietre tornano al magazzino più vicino; le monete nella cassa del Centro Cittadino. Chi si interrompe (bisogno critico) consegna comunque il carico.
- **Perduto:** se nessuno lo recupera entro `LOOT_LIFE` = 3 giorni il bottino è perduto (`S.raid.lostLoot`). `S.raid.recovered` conta i pezzi recuperati.
- **Grafica:** sacco, legna, sassi e monete a terra dove il bottino è caduto (`syncSpoils` in `render.js`); chi lo riporta lo porta in spalla.
- **Salvataggi:** `S.raid.spoils` si salva con la partita; i vecchi salvataggi ripartono senza bottini.
- **Test:** nuovo `tests/bottino.js` (18 controlli: bottino a terra, recupero completo, niente uscite con briganti in campo o di notte, niente da recuperare senza refurtiva, perdita dopo 3 giorni, salvataggio a metà).
- Non verificato in un browser WebGL (grafica del bottino mai vista a schermo; solo la logica di simulazione).

## v119 – 2026-11-29
Cambio di regole: le monete si conservano solo nel Centro Cittadino.
- Vale solo la cassa del Centro (`S.coins`): la scheda della casa non mostra più la «Cassa della famiglia» e la scheda degli esattori non mostra più la «borsa». Gli stipendi continuano a passare dalle famiglie (pagano cibo e tasse), ma quelle somme non sono monete del borgo.
- Non cambiano formule né salvataggi.

## v118 – 2026-11-29
Funzione nuova: barra delle risorse a gruppi con disegni e scheda Risorse.
- **Barra in alto:** le 15 voci di testo sono ora in quattro gruppi con un'etichetta: **Risorse** (Legno, Pietra, Ferro, Assi), **Dispensa** (Grano·Farina, Cibo, Legna case), **Popolo** (Abitanti, Malati, Fede, Felicità, Al lavoro), **Paese** (Cassa, Baratti, Giorno). Ogni voce ha un disegno (`CHIPIC` in `render.js`, stessa serie di disegni del menu di costruzione). Gli id dei contatori non cambiano.
- **Scheda Risorse:** cliccando «Risorse ▾» si apre il pannello (nuova scheda «Risorse», accanto ad Abitanti, Felicità e Cibo) con tutte le scorte di Magazzini e Granai divise nelle stesse categorie dell'elenco di Magazzino e Granaio (Materiali, Metalli, Tessuti, Cibo, Altro). Le merci nuove aggiunte a `STKNAME`/`STK_GROUPS` compaiono da sole, senza allungare la barra.
- Test: nuovo `tests/barra-risorse.js` (DOM vero in Chromium: gruppi, disegni, id, scheda Risorse; `--shot file.png` salva l'immagine). Non verificato nel gioco completo in un browser WebGL né su schermo stretto/tocco.
- v118.1: disegni per Filatoio, Maglio idraulico e Altoforno (aggiunti da un'altra chat dopo i disegni del menu); il test del menu li aveva segnalati.

## v117 – 2026-11-29
Funzione nuova: Maglio idraulico e Altoforno (ferro ad acqua).
- **Maglio idraulico** (ramo Legno, titolo 6, dopo la fucina): sulla riva di lago o fiume, 1 posto. Con un addetto muove i magli ad acqua della fucina vicina (`hammerNear`): il fabbro ricava il **doppio di attrezzi** da ogni barra (10 invece di 5) o ferro (6 invece di 3).
- **Altoforno** (Legno, titolo 6, dopo fonderia e fornace): sulla riva, 2 posti, mantici ad acqua. 3 ferri + 2 carboni → **5 barre** (la fonderia: 2 ferri + 1 carbone → 2 barre).
- Grafica, hint, pannello, mestieri (magliatore, fonditore) e salari; puzzano e rumoreggiano (`ATTR` negativo). Test: `tests/maglio.js`. Non commerciabile. Non verificato in un browser WebGL.

## v116 – 2026-11-29
Funzione nuova: Filatoio (filatura della lana).
- **Filatoio** (ramo Tessile e cuoio, titolo 5, dopo il tessitore): 2 posti; il filatore trasforma 1 lana degli ovili vicini in 1 **filo** (`b.out.yarn`) ogni 7 s.
- **Telaio:** preferisce la fibra di lino (3 pezze), poi il filo del filatoio (**3 pezze**), poi la lana grezza (2 pezze): la lana filata rende come il lino.
- Grafica, hint, pannello, mestiere (filatore) e salari. Test: `tests/filatoio.js`. Non commerciabile. Non verificato in un browser WebGL.

## v115 – 2026-11-29
Cambio di regole: la capienza delle case cresce solo fino al livello 3.
- Capienza per livello: 3, 4, 5 (livelli 1-3), poi resta 5 ai livelli 4 e 5 (prima 6 e 7). Dal livello 3 in poi i posti aumentano **solo con la fusione**: ogni casa unita aggiunge 2 posti (`MERGE_CAP`).
- I livelli alti danno più qualità della vita: bonus di felicità per livello 0, 1, 2, 4, 6 (`LV_JOY`). I costi salgono già con il livello: tasse per livello 1/3/5/10/20 (e costi dei lavori di miglioramento).
- Le case già a livello 4-5 con più di 5 abitanti risultano affollate finché qualcuno non si trasferisce.
- Pannello e liste usano `Sim.capOf(b)`. Test: `tests/capienza.js`.

## v114.3 – 2026-11-29
Ritocco alle animazioni (v114): i lavori che raccolgono materiale fuori dall'edificio si animano dove si lavora, non all'edificio.
- **Sull'abitante:** taglio (ascia e schegge), cava e miniera (piccone e scintille), semina e aratura (vanga e zolle), pesca (canna e galleggiante, rivolto verso l'acqua), caccia (arco e freccia, nel bosco). L'abitante si volta verso l'albero, la roccia o la pianta e la scena sparisce circa 3 s dopo la fine del lavoro. Solo vicino alla camera.
- **Nell'edificio:** tolte le figurine di capanna del taglialegna, cava, miniera, guardaboschi, campo e ovile. Restano solo gli elementi fissi: lanterna della miniera, arbusti, pecore, galline, barca, pesci, gabbiani e pelli appese.
- Test: `tests/animazioni-edifici.js` verifica che questi edifici non abbiano figurine e che le scene di lavoro sull'abitante si muovano, si orientino e spariscano.
- **Non verificato** in un browser WebGL (aspetto delle scene). `tests/workshops-render.js` fallisce già senza queste modifiche.

## v114.2 – 2026-11-29
Correzione: i posti di lavoro non si riempivano dopo la demolizione di un edificio.
- **Posti oltre il terzo:** l'assegnazione dei lavori faceva al massimo 3 passaggi, quindi nessun edificio superava i 3 addetti. Un Magazzino da 6 posti restava a 3/6 anche con abitanti liberi e i posti «vuoti» (15 occupati su 18) non si riempivano mai. Ora i passaggi arrivano fino al numero di posti voluti più alto.
- **Chi perde il lavoro per una demolizione:** veniva subito riassegnato ai compiti di casa (`duty`, banco, giardino), quindi spariva dai lavoratori liberi. Ora i lavoratori dell'edificio demolito restano liberi per mezza giornata (`noDutyT`) e possono riempire i posti vuoti.
- Test: nuovo `tests/posti-liberi.js` (Magazzini al completo; dopo aver demolito un taglialegna nessuno dei suoi addetti va di turno nei primi 12 secondi e gli occupati scendono solo dei suoi posti).
- Non cambia: la regola del posto perso (v87.1), il prestito per eccedenza (v62), le case con 1-2 adulti di turno.

## v114.1 – 2026-11-29
Ritocco alle animazioni degli edifici (v114): si animano solo quando gli abitanti ci stanno lavorando davvero.
- **Prima:** bastava avere un addetto assegnato e l'orario di lavoro; così il fabbro batteva anche mentre l'addetto era altrove. **Ora** si guarda cosa fa davvero l'abitante (`actTick`, una volta per fotogramma): botteghe e campi si animano mentre l'addetto è in uno stato di lavoro (`shop`, `mill`, `tax`, `chop`, `mine`, `plant`, `till`, `graze`); magazzino, granaio, locanda, ufficio tasse, scuola, ospizio e chiese quando l'addetto è fermo o in attesa vicino al suo posto (entro metà impronta + 2 celle dal centro); il banco del mercato solo col mercante al banco (`keep`); la scuola anche con alunni in classe (`learn`); il pozzo solo mentre qualcuno attinge (`draw`).
- A riposo le figurine spariscono, ruote, sega, magli, secchio e carrelli stanno fermi e le fiamme restano basse; il fumo già emesso finisce di salire. Insegne, stendardi, uccelli, api e gocce della fontana restano sempre in vita.
- Giochi, aiuole, statue, fontana e simili (nessun addetto nella simulazione): le figurine dei bambini compaiono solo con abitanti vicini e di giorno.
- Misurato sulla simulazione vera (900 s dopo la fase di costruzione): taglialegna attivo ~20% del tempo, guardaboschi ~28%, locanda ~16%, banco del mercato ~37%; il granaio resta fermo perché i suoi addetti aspettano lontano dal granaio.
- Test: `tests/animazioni-edifici.js` ora controlla anche che un addetto assegnato ma non al lavoro non animi nulla, che a riposo non si muova niente, il pozzo, il banco e i bambini (370 controlli).
- **Non verificato** in un browser WebGL. Gli edifici dove l'addetto lavora fuori (taglialegna, cava, miniera, guardaboschi, pescatore, cacciatore) si animano mentre lui lavora, ma la scena resta nel suo edificio, non nel bosco o sulla riva.

## v114 – 2026-11-29
Funzione nuova: animazioni per ogni edificio costruito dal giocatore (le case organiche restano com'erano).
- **Artigiani al lavoro** (figurine come gli abitanti, con braccia e attrezzo): il falegname pialla il legno e i trucioli saltano via, il fabbro batte sull'incudine tra le scintille, il panettiere inforna con la pala, il taglialegna spacca un ceppo, lo scalpellino batte la pietra, il vasaio gira il tornio, il vetraio soffia la bolla, il macellaio, il bottaio, il calzolaio, l'armaiolo, il carradore e i carpentieri del cantiere navale battono col martello; saponaio, ceraiolo, birraio, tintore, conciatore, cerusico e macerazione mescolano; il casaro sbatte il burro; il guardaboschi pianta; l'arcaio e il cacciatore tirano al bersaglio (la freccia vola e il bersaglio trema); il pescatore siede nella barca che dondola, con i gabbiani sopra la capanna.
- **Movimento e vita:** ruote ad acqua con le pale (follone, segheria), sega e tronco in segheria, magli del follone, gru di cava e di muratore che alzano e abbassano il blocco, carrello della miniera spinto da un minatore, secchio del pozzo che scende e sale, palo del cerusico a strisce che scorre, insegne e stendardi al vento (locanda, taverna, merceria, scuola, ospizio, torri, caserma), moneta dell'Ufficio Tasse che gira, api attorno alle arnie, cavallo che passeggia nel recinto della scuderia, mugnaio, magazziniere, garzoni e monaci che portano sacchi, mattoni, ferro o camminano, galline che becchettano, banderuola della fattoria, fiamme che vivono, fumo da camini e carbonaie, vapore dai calderoni, colombe sopra chiese e statua, farfalla sull'aiuola, gocce della fontana, ballerini attorno al falò della sala delle feste.
- **Giochi dei bambini** (di giorno e di sera, non di notte; senza addetti): bambini sull'altalena e sul dondolo, nella sabbia, tiro alla fune sul campo dei giochi e due bambini a cavallo sulla giostra che gira.
- **Regole:** le figurine di lavoro compaiono solo con addetti e in orario di lavoro (non a pranzo né di notte); gli uccelli e le api si ritirano di notte; in cantiere non si vede nulla; fuori dall'inquadratura (oltre `60+1,5×distanza` dalla camera) le animazioni si fermano. Tutto il codice sta in un blocco di `render.js` (`ANIM[tipo]`, `mkAnim`, `animTick`): i modelli `BUILD` sono intatti e i pezzi che si muovono si trovano per coordinate (`A.pk`). Per un edificio nuovo basta aggiungere `ANIM.nuovo=function(g,A,b){...}`.
- Test: nuovo `tests/animazioni-edifici.js` (364 controlli con un THREE minimo a trasformazioni vere: ogni edificio ha modello e animazione, qualcosa si muove, nessun valore non valido, extra nascosti in cantiere, nessuna figurina dentro un muro, niente artigiani di notte o senza addetti, bambini solo di giorno).
- **Non verificato:** l'aspetto a schermo in un browser WebGL (movimenti, proporzioni delle figurine, posizione di fumo e scintille: si è controllato solo che non finiscano dentro i muri). Le tende non hanno animazioni; torre e caserma hanno solo bandiera, guardia e soldati che si esercitano. `tests/workshops-render.js` fallisce già sul codice della v113 («la scuola chiede assi con la falegnameria»): non è causato da questa versione.

## v113 – 2026-11-29
Funzione nuova: colonna sonora a sei brani, con avanti e indietro.
- **Sei brani generati al volo** (WebAudio, nessun file): «Sera al borgo» (quello di prima, invariato), «Giorno di mercato» (mixolidio, vivace, con tamburello), «Vespro all'abbazia» (eolio, lento, accordi lunghi e campana), «Danza di primavera» (ionio, allegro, tamburello e campanella), «Notte sulla valle» (frigio, rado e scuro), «Cantico dei campi» (lidio, disteso). Ognuno ha scala, nota base, tempo, giri melodici, bordone e strumenti suoi (`TR` in `render.js`; per un brano nuovo basta aggiungere una riga).
- **Controlli:** ⏮ e ⏭ accanto al pulsante ♪ passano al brano precedente/successivo in tondo; il titolo del brano è accanto ai pulsanti (nel suggerimento: «Brano 3 di 6»). Sul telefono il titolo è nascosto (come già il volume), restano i due pulsanti. Dopo 150 secondi (`AUTO_NEXT`) si passa da soli al brano seguente; con la musica spenta non cambia nulla.
- Come prima, la musica rallenta e si dirada di sera e di notte (tempo in proporzione a quello del brano). Nuove voci: tamburello (`thump`) e accordo lungo (`pad`). Cambiando brano il bordone vecchio si spegne dolcemente.
- Il brano scelto non è salvato: a ogni avvio si riparte da «Sera al borgo».
- Test: nuovo `tests/musica.js` (29 controlli con un AudioContext finto: sei nomi diversi, giro avanti/indietro, note valide e udibili per ogni brano, brani non tutti uguali, notte più rada, bordone fermato al cambio, passaggio automatico a 150 s, nessun suono a musica spenta).
- **Non verificato:** l'effetto all'ascolto (se i brani suonino piacevoli non è stato sentito: nel test non c'è audio) e l'aspetto dei due pulsanti e del titolo nella barra in un browser WebGL.

## v112.1 – 2026-11-29
Ritocco grafico: nei giardini si vedono finalmente pescatori, cacciatori e raccoglitori di bacche.
- Prima gli attrezzi comparivano solo per la specializzazione assegnata alla nascita della casa (`side`): le bacche non erano mai assegnate e la pesca/caccia solo a poche case. Ora vale l'attività **svolta**: ogni casa che ha pescato, cacciato o raccolto bacche (pesce, selvaggina o bacche nella dispensa) la mostra da quel momento (`b.act`, la casa si ridisegna al cambio). Pesca: rete appesa, pesce ad essiccare e cesto. Caccia: pelli tese, selvaggina appesa, arco. Bacche: cespugli carichi e cesto colmo.
- Ogni attività ha il suo angolo, in una cella del giardino lontana dalla porta e dagli altri attrezzi, a scala maggiore (0,8).
- Non verificato in un browser WebGL (qui non c'è Three.js); smoke con attività forzate su tutte le case senza errori.

## v112 – 2026-11-29
Funzione nuova: menu di costruzione con disegni e sottocategorie.
- **Disegni:** ogni voce del menu (edifici, zone, strada, strumenti: 82 in tutto) ha accanto al nome un piccolo disegno SVG (casa, spiga, incudine, pane, torre…) col colore della categoria; le zone usano il loro colore. I disegni stanno in `ICG`/`ICMAP` in `render.js`: per una voce nuova basta aggiungere `id → disegno` in `ICMAP` (se manca, compare la casetta).
- **Sottocategorie:** le Botteghe (35 voci) si dividono in Cibo, Legno e pietra, Metalli, Tessuti e cuoio, Vetro e vasi (più «Tutte»). Le sottocategorie sono una riga accanto ai bottoni delle categorie (`CATS[].subs`); altre categorie possono averne.
- Pulsanti più compatti in altezza (disegno a sinistra, nome e costo a destra) per non spostare gli altri pannelli.
- Test: nuovo `tests/menu-costruzione.js` (ogni voce ha disegno e categoria, sottocategorie complete, SVG validi in un DOM vero; con `--shot file.png` salva l'immagine della barra). Non verificato nel gioco completo in un browser WebGL (la barra è stata vista solo a parte).

## v111 – 2026-11-29
Funzione nuova: fiera del patrono e mercato sul sagrato.
- **Progetto «Fiera del patrono e mercato sul sagrato»** (ramo Chiesa e Curia, titolo 4, richiede la birra della chiesa; 12 legno, 2 Favori). Con una chiesa servita, ogni festa di paese diventa anche una fiera (`festFair`, chiamata all'inizio della festa insieme alla birra della chiesa): i banchi sul sagrato rendono alla cassa 6 argenti + 2 per titolo, le offerte del giorno del patrono valgono 1 Favore e fino a 3 forestieri arrivano alla locanda (se ha scorte). Niente fiera in quarantena né con la chiesa senza religioso.
- Contatore `S.dio.fairs` (default 0 per i vecchi salvataggi), riga nel pannello sacro.
- Test: `tests/fiera.js` (18 controlli); `albero` conta già il nuovo progetto tra quelli con prerequisiti nello stesso ramo.
- Non verificato in un browser WebGL (la riga nuova nel pannello sacro non è stata vista a schermo; i forestieri sono i viandanti già esistenti, senza bancarelle disegnate).

## v110 – 2026-11-29
Funzione nuova: governo del villaggio, due editti nel ramo «Editti del Re».
- **Banalità del forno e del mulino** (titolo 4; 12 legno, 8 pietra): ogni giorno ogni mulino (4 argenti) e ogni forno (3) con addetti rende un canone alla cassa (`banalityFee`, registro `S.fin.fees`). Tutti gli abitanti ne sono scontenti (−4 di contentezza).
- **Corte del villaggio e gogna** (titolo 3; 10 legno, 6 pietra): i litigiosi e i brontoloni adulti pagano 1 argento al giorno (`courtFines`, `S.fin.fines`); il brontolone pesa meno su se stesso (−10 invece di −18), il litigioso (−3 invece di −6) e il suo vicinato (−2 invece di −5 per coabitante). La vista della gogna mette a disagio tutti (−1).
- Nuovi editti nel pannello Editti; salvataggio: `S.edicts.banalities/court`, `S.fin.fees/fines` (default per i vecchi salvataggi).
- Test: `tests/governo.js` (24 controlli).
- Non verificato in un browser WebGL (le due nuove voci del pannello Editti non sono state viste a schermo).

## v109 – 2026-11-28
Funzione nuova: torre-rifugio (la chiesa fortificata).
- **Progetto «Torre-rifugio»** (ramo Chiesa e Curia, titolo 4, richiede la chiesa; 20 legno, 30 pietra, 2 Favori). Con una chiesa, pieve, abbazia o cattedrale servita da un religioso (la cappella non basta), i cittadini entro `REFUGE_R`=48 celle ci si rifugiano: non sono chiamati alle armi dai briganti (`deployTick`) e quindi non cadono in combattimento. I guerrieri della caserma e le torri di guardia continuano a difendere.
- **Bottino dimezzato:** i briganti portano via metà (`REFUGE_LOOT`) di legno, pietra e argento; il resto è messo in salvo tra le mura (`S.raid.saved`, mostrato nel pannello sacro). Senza religioso la torre è chiusa.
- Salvataggio: `S.raid.saved` (default 0 per i vecchi salvataggi).
- Test: `tests/rifugio.js` (17 controlli: progetto, cappella non basta, bottino pieno/dimezzato, chiamata alle armi con e senza torre, torre chiusa senza religioso, salvataggio).
- Non verificato in un browser WebGL (riga nuova nel pannello sacro non vista a schermo; non c'è un disegno apposito della torre).
- Numerata v109 (e la visita del vescovo/scuola nel portico v108) perché un'altra chat aveva già pubblicato le v101-v107.

## v108 – 2026-11-28
Funzioni nuove sul clero: visita del vescovo e scuola nel portico.
- **Visita del vescovo (`bishopTick`, `bishopVisit`):** con un edificio sacro servito (solo storia) il vescovo viene dopo 8 giorni e poi ogni 12 (due volte l'anno). Giudica tre cose: ogni edificio sacro ha il suo religioso, i morti sono sepolti (`S.unburied===0`), la Fede è almeno 30. Ogni voto positivo vale 1 Favore (+1 con tutti e tre dal titolo 5). Con uno o zero voti la Diocesi si raffredda (messi più rari); con tre si scalda. Il pannello sacro mostra i giorni alla prossima visita.
- **Scuola nel portico:** nuovo progetto «Scuola nel portico» (ramo Chiesa e Curia, titolo 3, richiede la chiesa, 1 Favore). Una chiesa/pieve/abbazia/cattedrale servita da un religioso istruito iscrive bambini dai 6 anni come una piccola scuola: 4, 6, 8 e 10 posti (`PORTICO_CAP`). Senza religioso è chiusa. In modalità libera il progetto è già disponibile.
- Salvataggio: `S.dio.bNext/bVisits/bFav/bLast`, default per i vecchi salvataggi.
- Test: `tests/vescovo.js` (23 controlli). `tests/istruzione.js` ora disattiva il portico (misura solo la scuola).
- Non verificato in un browser WebGL (righe nuove nel pannello sacro non viste a schermo).
## v107 – 2026-11-28
Funzione nuova: Scuderia e maniscalco (cavalli).
- **Scuderia** (ramo Difesa, titolo 6, dopo la caserma): il maniscalco alleva 1 **cavallo** da 3 grano (oltre la riserva dei Granai) + 1 barra di ferro + 1 cuoio, fino a `HORSE_CAP` = 6.
- **Mantenimento:** ogni cavallo mangia `HORSE_FEED` = 0,5 grano al giorno (solo oltre la riserva dei Granai); dopo 4 giorni senza cibo ne muore uno.
- **Trasporti:** con almeno un cavallo e un carro anche chi non lavora al Magazzino porta 3 pezzi per viaggio (invece di 2 col solo carro).
- **Difesa:** ogni cavallo aggiunge `HORSE_DEF` = 0,03 alla difesa (`raidPower`).
- Lo Scriptorium richiesto non si duplica: l'altra chat l'ha già inserito come progetto dell'abbazia (v99).
- Grafica, hint, pannello, mestiere (maniscalco) e salari. Test: `tests/scuderia.js`; `tests/storage.js` aggiornato. Non commerciabile. Non verificato in un browser WebGL.

## v106 – 2026-11-28
Funzione nuova: Vetreria (vetrate).
- **Vetreria** (ramo Legno, titolo 5, dopo vasaio e carbonaia): 2 pietra + 1 potassa + 1 carbone (o 3 legni con legno ≥30) → 2 **vetri** (`GLASS_CAP` 30), con la dispensa di bottega.
- **Vetrate:** ogni giorno fino a `GLASS_PER_DAY` = 2 vetri diventano vetrate (`h.glazed`) di case abitate di livello 2 o più. Una casa a vetri dà `GLASS_JOY` = +2 di benessere e rischia meno la febbre d'inverno (×0,6). Il flag si salva con la casa.
- Grafica, hint, pannello (case a vetri), mestiere (vetraio) e salari. Test: `tests/vetreria.js`; `tests/storage.js` aggiornato. Non commerciabile. Non verificato in un browser WebGL.

## v105 – 2026-11-28
Funzione nuova: Vasaio (ceramica).
- **Bottega del vasaio** (ramo Legno, titolo 3, dopo la cava d'argilla): 2 argilla + 1 carbone (o 3 legni con legno ≥30) → 3 **stoviglie** (`POT_CAP` 30), con la dispensa di bottega della v99.
- **Stoviglie:** si rompono (1 ogni `POT_PER` = 10 abitanti al giorno); con stoviglie per il `POT_COVER` = 50% degli abitanti il paese guadagna fino a `POT_JOY` = +2 di benessere.
- **Commercio:** le stoviglie si vendono alle città (Valmora, Porto Fiorito, Campomaggio); `TGN` ora ha anche i nomi di botti e carri.
- Grafica, hint, pannello, mestiere (vasaio) e salari. Test: `tests/vasaio.js`; `tests/storage.js` aggiornato. Non verificato in un browser WebGL.

## v104 – 2026-11-28
Funzione nuova: Follone (finitura del tessuto).
- **Follone** (ramo Tessile e cuoio, titolo 6, dopo il tessitore): sulla riva di lago o fiume (magli ad acqua), 2 posti, puzza (`ATTR` negativo). Il follatore trasforma 1 tessuto del telaio + 1 argilla (terra da follone, dalla dispensa/Magazzino) in 1 **panno follato** (`b.out.fulled`).
- **Sarto:** dai panni follati ricava 3 abiti invece di 2 (come con le pezze tinte; ordine: tinte, follate, tessuto semplice).
- Grafica, hint, pannello, mestiere (follatore) e salari. Test: `tests/follone.js`. Non commerciabile. Non verificato in un browser WebGL.

## v103 – 2026-11-28
«Vita e comunità» ha ora svaghi: Altalena e giochi, Lavatoio, Campo dei giochi, Giostra.
- **Quattro edifici nuovi** (senza addetti, ognuno col suo modello 3D): Altalena e giochi 5×5 (+2 felicità entro 30 celle, titolo Villaggio), Lavatoio 5×4 (+2 entro 30, Villaggio, richiede il pozzo), Campo dei giochi 8×8 (+3 entro 42, Borgo, richiede l'altalena), Giostra 7×7 (+5 entro 54, Terra murata, richiede il campo dei giochi).
- **Felicità:** `FUN` ha ora la voce `free` (nessun addetto); per ogni casa conta una sola volta ogni tipo (il più vicino), ma i tipi si sommano con Taverna e Sala delle feste.
- **Interfaccia:** nuova categoria «Svago» negli strumenti, testo nel pannello dell'edificio.
- **Test:** nuovo `tests/svaghi.js` (10 controlli). Passano anche `albero`, `regno`, `guida`, `chiesa`, `smoke-prebegin`, `smoke-render`, `specialization`, `save-render`.
- Non verificato in un browser WebGL (i quattro modelli 3D non sono stati visti a schermo).

## v102 – 2026-11-28
Cambio di regole: le strade si sbloccano nell'albero e costano pietra.
- **Progetto «Strade selciate»** (`road`, ramo «Legno, pietra e ferro», titolo Villaggio, richiede il Muratore; costa 8 legno e 12 pietra). In modalità storia lo strumento Strada non è più iniziale: finché il progetto non è tuo la strada non si traccia e un messaggio spiega dove comprarlo. Fuori dalla modalità storia resta disponibile come prima.
- **Costo in pietra:** ogni cella di strada consuma `ROAD_STONE` = 1 pietra, presa dalla pietra libera (quella già destinata ai cantieri non si tocca). Senza pietra il tracciato si ferma e compare «Non basta la pietra…» (al massimo un avviso ogni 2 secondi durante il trascinamento). Demolire una strada non restituisce la pietra. I sentieri che nascono dai passi restano gratuiti.
- `Sim.paintRoad` ora ritorna `'ok'`, `'skip'` (cella occupata o già strada, nessun costo) o il motivo del rifiuto. Il pulsante Strada mostra il costo per cella.
- Salvataggi: nessun cambio di formato (il progetto sta già in `S.proj`); le partite vecchie in modalità storia non hanno il progetto e dovranno comprarlo (le strade già posate restano).
- **Test:** nuovo `tests/strade.js` (24 controlli); aggiornati `albero`, `regno`, `guida` (la strada non è più uno strumento iniziale). `lotti` fallisce già alla v99.1 senza queste modifiche.
- Non verificato in un browser WebGL (pulsante, costo mostrato e avviso a schermo non visti).

## v101 – 2026-11-28
Funzione nuova: filiera cenere e sapone (igiene).
- **Potassa:** la carbonaia produce anche 1 potassa (cenere) ogni 3 cicli (`POTASH_CAP` 30). **Sego:** il macellaio produce 1 sego per ciclo (`TALLOW_CAP` 30). Merci del Magazzino.
- **Bottega del saponaio** (ramo Chiesa e Curia, titolo 4, dopo l'ospizio): 1 potassa + 1 sego → 3 **saponi** (`SOAP_CAP` 30), con la dispensa di bottega della v99.
- **Sapone:** si consuma (1 ogni `SOAP_PER` = 12 abitanti al giorno); con sapone per il `SOAP_COVER` = 25% degli abitanti il rischio di ammalarsi (febbre, dissenteria, peste) scende fino a `SOAP_RED` = 40%.
- Grafica, hint, pannello, mestiere (saponaio) e salari. Test: `tests/sapone.js`; `tests/storage.js` aggiornato. Non si commercia. Non verificato in un browser WebGL.

## v100.1 – 2026-11-28
Ritocco di bilanciamento e test sul clero/Diocesi (nessuna funzione nuova).
- **Messi più frequenti:** ogni 5-8 giorni (prima 6-10), come le famiglie in cerca di casa. Con ~1,8 Favori a messo sono circa 0,25 Favori al giorno, che si sommano alla Curia (fino a 0,25-0,5 al giorno con Fede alta) e ai monaci dell'abbazia. L'intero ramo «Chiesa e Curia» costa 37 Favori.
- **Scambio Favori → materiali:** legno 10, pietra 8, assi 2 per Favore (prima 14/10/6). Così un messo non rende mai meno di quanto lo scambio restituisce: niente guadagno ciclando richieste e scambi (controllato da `tests/clero.js` per ogni merce e rango).
- **Test resi robusti:** `lupi` (il guerriero uccide almeno un terzo del branco, gli altri fuggono) e `posti-vuoti` (i doveri non calano di oltre il 15%) dipendevano dalla sequenza casuale.
- Non verificato in un browser WebGL.

## v100 – 2026-11-28
Funzione nuova: clero, Diocesi e messi sopra la catena sacra della v94 (una sola valuta: i Favori).
- **Clero:** all'inizio c'è un monaco istruito (guida della carovana) che serve la prima chiesa con posto fisso; se la chiesa è demolita passa a un'altra, se muore la Diocesi propone un sostituto. Gli edifici sacri (`SAC`) sono lavorabili solo dal clero (`v.cleric`, `canWorkAt`); chi non è staffato non conta per case, preghiera ed epidemie.
- **Diocesi (`S.dio`, `dioTick`):** propone a pagamento (25 argento, 3 giorni di validità) un prete istruito per ogni edificio sacro scoperto, monaci per abbazia e cattedrale; il giocatore può rifiutare (2 giorni di pausa).
- **Messi (`REQ_POOL`):** richieste coerenti col titolo del paese (legno e pietra dal rango 0, assi e pane dal 3, cuoio/barre/armi dal 4), quantità crescenti col rango. Aiutare dà Favori (`S.favors`), rifiutare allunga l'attesa.
- **Favori:** `favorExchange` (legno, pietra, assi) e progetti dell'albero «Chiesa e Curia» (elemosina, birra della chiesa, foresteria dei pellegrini, scriptorium). I monaci dell'abbazia producono Favori (`S.favM`).
- Interfaccia: proposte e messi in `#petBox`, scambio Favori nel pannello di selezione, stato del prete nel pannello sacro.
- Salvataggio: `S.dio`, `S.favors` e il clero vengono salvati e ripristinati; vecchi salvataggi ricevono i valori di default.
- Test: `tests/clero.js` (54 controlli); `smoke-render` mette un'abbazia e una chiesa. Non ancora: torre-rifugio, scuola nel portico, visita del vescovo, forno/mulino a canone, gogna.
- Test di regressione: `lupi` (sezione 5, seed 45) e `posti-vuoti` (seed 3, n=1) falliscono di misura con i semi fissi perché il monaco iniziale sposta la sequenza casuale; `lupi` fallisce uguale sulla base con il seed 46, `posti-vuoti` passa con altri semi. `save` e `population` non sono finiti entro 15 minuti.
- Numerata v100 perché un'altra chat aveva già pubblicato la v99. Non verificato in un browser WebGL (pannelli messi/proposte e scambio Favori non visti a schermo).

## v99.2 – 2026-11-28
Ritocco all'albero: «Vita e comunità» torna un ramo unico e il panificio richiede il pozzo.
- **Un solo ramo:** tolti i tre gruppi di righe (il supporto `groups`/`g` resta nel disegno dell'albero ma nessun ramo lo usa).
- **Panificio:** richiede mulino **e pozzo** (serve acqua per l'impasto). È l'unico prerequisito che attraversa due rami; la linea va dal pozzo al panificio.
- **Test:** `albero` aggiornato (eccezione al controllo «prerequisiti nello stesso ramo»; il forno senza pozzo non si compra).
- Non verificato in un browser WebGL.

## v99.1 – 2026-11-28
Ritocco all'albero (ramo Chiesa della v94): la Scuola e gli abbellimenti tornano in «Vita e comunità», a gruppi.
- **Scuola e Cerusico** stanno in «Vita e comunità» (la scuola non richiede più la chiesa; il cerusico richiede la scuola). Ospizio e Cimitero restano nel ramo «Chiesa e Curia».
- **Il ramo «Decoro e feste» sparisce:** Piazza, Sala delle feste, Fiori e Statua passano in «Vita e comunità».
- **Gruppi:** un ramo può avere più righe (`BRANCHES[].groups`, `PROJ[].g`). «Vita e comunità» ne ha tre: Acqua (pozzo, rabdomante), Scuola e cura (scuola, cerusico), Piazza e abbellimenti.
- **Test:** `albero` aggiornato (scuola in Vita senza chiesa).
- Non verificato in un browser WebGL (la nuova disposizione a righe dell'albero non è stata vista a schermo).

## v99 – 2026-11-28
Cambio di regole: le botteghe producono solo con la materia prima che hanno davvero.
- **Dispensa (`b.sup`):** falegname, fabbro, carbonaio, fonditore, fornace, calcinaio, macellaio, affumicatoio, caseificio, birrificio, conceria, calzolaio e forno consumano la materia prima della propria dispensa, non più direttamente la scorta del paese. Se la dispensa non basta per un ciclo, l'addetto va al Magazzino più vicino (al Centro se non ce n'è), ritira per circa 4 cicli (al massimo 12 per merce) e la porta alla bottega: **al ritiro la scorta scende**. Senza materia prima in Magazzino la bottega non produce e lo dice (`why`).
- Le soglie di abbondanza (es. carbonaia con legno oltre 30) si valutano su scorta + dispensa, come prima.
- Salvataggi: nessun cambio di formato; `b.sup` è facoltativo (vecchi salvataggi: dispensa vuota).
- Estesa alle botteghe nuove (segheria, bottaio, carradore, cantiere navale, armeria, arcaio, ceraiolo): le altre si derivano dal loro `run`. Test nuovo: `tests/dispensa.js`. Non verificata la grafica degli addetti che portano la materia prima (usano i carichi già esistenti).

## v98 – 2026-11-28
Correzione: i cespugli del sottobosco erano neri.
- Causa: `setColorAt` crea il buffer dei colori lungo `count`, e i cespugli (e le bacche) avevano `count=0` al momento della creazione, quindi il buffer era vuoto e i colori scritti dopo andavano persi (nella v96 bianchi, poi neri). Ora il buffer si crea a piena capienza.
- Non verificato in un browser: serve un controllo a vista dei cespugli verdi e delle bacche rosse.

## v97 – 2026-11-28
Le bacche sono un cibo a parte.
- Le bacche non finiscono più negli ortaggi: ogni casa ha la dispensa «bacche» (`TYPES`, `GN.berries`), la famiglia le porta a casa (carico `berries`) e le mangia come pasto a sé, contando nella varietà (ora 6 cibi freschi).
- Pannello casa («Scorte», «Merce») e elenco cibi del Centro mostrano «bacche»; salvataggi vecchi: `goods.berries=0`, `ate.berries=-999`.
- Test: `tests/sottobosco.js` controlla che le bacche vadano nella dispensa «bacche».
- Non verificato in un browser: pannelli e colore del carico.

## v96 – 2026-11-28
Correzione: le bacche si vedono bene e si raccolgono (v85 le aveva solo disegnate).
- **Macchie bianche:** i cespugli e le bacche (InstancedMesh) non avevano il colore iniziale per istanza e restavano bianchi; ora si inizializzano come le chiome degli alberi.
- **Raccolta:** in estate e in autunno le famiglie con giardino (non l'alta densità) hanno una nuova uscita, «raccolgono le bacche» (`startErrand`, `berrySpot`, errand `berry`): vanno al cespuglio maturo più vicino (fino a 36 celle), colgono per 5 s e portano a casa 3 porzioni, che finiscono negli **ortaggi** della casa (`ERRKEY.berry='veg'`, massimo 8 in casa) e quindi sono cibo vero. Un cespuglio colto resta senza frutti (e senza bacche disegnate) per 2 giorni (`bT`, non si salva); d'inverno non si raccoglie. Il contatore `S.berries` conta le porzioni raccolte; la scheda dell'abitante dice «Va nel bosco a raccogliere le bacche / Raccoglie le bacche / Porta le bacche a casa» e un messaggio spiega l'uscita la prima volta.
- Test: `tests/sottobosco.js` controlla anche la raccolta in estate, i cespugli svuotati, l'inverno e il ritorno dei frutti l'estate dopo.
- Non verificato in un browser: colori dei cespugli e delle bacche. `tests/lavoro-stabile.js` fallisce a volte anche senza queste modifiche (semi diversi a ogni esecuzione).

## v95 – 2026-11-28
I lupi escono dal bosco vicino al borgo invece di attraversare la mappa: arrivano durante la notte, non dopo l'alba.
- **Difetto:** il branco partiva da un bordo della mappa (`edgeCell`); il viaggio durava più della notte (~27 s), quindi spesso i lupi arrivavano di giorno, quando non cacciano più (`preyFor` vale solo di sera e di notte).
- **Covo nel bosco:** `spawnWolves` sceglie il bosco più vicino al bersaglio (`wolfDens`: celle d'albero libere ad almeno `WOLF_MIN_D` = 7 celle dal bersaglio, le 24 più vicine) e fa uscire i lupi da celle d'albero entro `WOLF_DEN_R` = 5 celle dal covo (`denCells`). Se un covo non dà 4 lupi con un percorso valido si prova un altro (fino a 3); senza bosco vicino ripiega sul bordo della mappa, come prima. Il branco resta di almeno 4 lupi.
- Messaggio: «un branco di N lupi esce dal bosco»; `S.wolf.forest` dice da dove è uscito l'ultimo branco.
- **Test:** `tests/lupi.js` (42 controlli): il branco parte da alberi vicini al borgo, mai dal bordo; arriva agli animali in meno di un quinto di giornata. Lo scenario degli animali sbranati ora gira su un borgo senza nessuno fuori, perché con il covo vicino i difensori fermano il branco prima.
- Non verificato in un browser WebGL (solo la logica di simulazione).

## v94 – 2026-11-28
Nuovo ramo «Chiesa e Curia»: dalla Cappella alla Cattedrale, con Fede e Favori.
- **Catena di edifici sacri** (edifici separati, `SAC` in `sim.js`): Cappella (5×5, raggio 36) → Chiesa (9×9, 54) → Pieve (12×10, 66) → Abbazia (18×14, 78) → Cattedrale (24×30, 96). Ognuno ha il suo modello 3D (campanile a vela, abside, transetto, chiostro, due torri con guglia e rosone). Le chiese già in partita restano.
- **Albero:** nuovo ramo `chiesa` con cappella (titolo 2, solo risorse), chiesa (3), pieve (4), abbazia (5), cattedrale (6), ciascuno col precedente come prerequisito. Scuola, Ospizio, Cimitero e Cerusico passano nel ramo (dopo la chiesa). La chiesa ora è del titolo 3 (era 2): per il titolo Borgo basta una chiesa **o cappella** (`built.sacred`).
- **Fede (0-100):** devozione media di chi vive in case di livello 2+ (conta 0 chi non ha un edificio sacro a portata). **Curia:** `curiaRate()` = 0,25 Favori/giorno × ((Fede−20)/80)^1,5 × (1+0,2×(gradini sacri−1)); zero con Fede ≤ 20. Costi in Favori: chiesa 2, pieve 4, abbazia 8, cattedrale 16, più legno/pietra/denari. I Favori fanno da cancello.
- **Interfaccia:** chip «Fede N · M Favori» nella barra (si apre l'albero), categoria «Chiesa» negli strumenti, Favori nei costi dei progetti e nel sottotitolo dell'albero, pannello dell'edificio sacro con Fede e Favori, cimitero accanto a qualsiasi edificio sacro.
- **Salvataggi:** `S.chv` migra le partite vecchie (ogni edificio sacro presente e la cappella diventano tuoi nell'albero); `faith`, `favors`, `favM` salvati e limitati.
- **Test:** nuovo `tests/chiesa.js` (42 controlli); aggiornati `albero`, `regno`, `guida`. Passano anche `smoke-prebegin`, `smoke-render`, `specialization`, `save-render`, `population`, `legna`. `commercio-render` fallisce già alla v93 (voce «undefined» nel registro e stub `querySelectorAll` in `renderPets`): non toccato.
- **Da fare:** attività della chiesa (processioni, feste sacre, pellegrini), che usano Fede e Favori.
- Non verificato in un browser WebGL (modelli 3D e interfaccia mai visti a schermo).

## v92.2 – 2026-11-28
Correzione: se muoiono i taglialegna (o altri addetti di un mestiere produttivo) qualcun altro prende il loro posto.
- **Difetto:** `dutyPass` liberava un adulto dai lavori di casa solo se il mestiere restava con **zero** addetti. Morto uno dei due taglialegna, senza erede e senza adulti liberi il posto restava vuoto per sempre (prova: seme 7, 1/2 per 6 giorni con 0 liberi e 37 adulti in dovere), e la legna calava a metà produzione.
- **Posto perso:** un edificio produttivo che era al completo (`b.full`) e scende sotto i posti voluti (morte, malattia, incursione) registra `b.vacT` (`trackVacancies`, a fine `assignJobs`). Per `VAC_DAYS` = 3 giorni `vacancyOpen` lo fa contare come scoperto in `dutyPass`: ogni casa lascia libero un adulto, anche con un solo posto vuoto.
- **Nessun effetto sul resto:** chi non ha mai avuto il personale al completo (paese a corto di braccia, inizio partita) non è toccato, quindi niente rilasci permanenti dai lavori di casa. Dopo la sostituzione gli adulti in dovere tornano al livello di prima. I campi nuovi stanno sull'edificio e viaggiano nel salvataggio; `SAVE_FMT` resta 1.
- **Test:** nuovo `tests/posti-vuoti.js` (semi 3, 7, 11 con uno e due morti senza erede; mai al completo; finestra di `VAC_DAYS`). Con la logica vecchia fallisce sul caso del seme 7. Passano `smoke-prebegin`, `smoke-render` e `specialization`. Dopo l'unione con la v92 sono stati rieseguiti anche `granaiolo`, `lavoro-stabile` e `legname`, confrontati con il remoto v92 **senza** questa correzione: `granaiolo` (6 controlli falliti) e `lavoro-stabile` (2) falliscono già così, con le stesse righe, e non dipendono da questa modifica; `legname` passa in entrambi i casi. La suite completa (compresi `population.js` e `legna.js`) non è stata rieseguita su questa versione.
- Non verificato in un browser WebGL (solo la logica di simulazione).

## v92.1 – 2026-11-28
Ritocco ai giardini e alla grafica delle specializzazioni.
- **Giardini sottili:** anche ampliamenti e corsie annesse non possono più trasformare il giardino in una striscia (controllo dei blocchi 2x2). I giardini già sottili (salvataggi precedenti) si allargano da soli: ogni giorno la casa può affiancare due celle libere alla striscia, come lavoro con materiale, finché è larga almeno due celle (`thickenGarden`).
- **Grafica di pesca, caccia e bacche:** gli attrezzi (rete e pesce ad essiccare; pelli, selvaggina e arco; cespugli con bacche e cesto) non stanno più nel blocco centrale del giardino, dove erano piccoli e coperti dalle aiuole, ma in una cella del giardino lontana dalla porta, a scala piena. Case che pescano: quelle vicino ad acqua, assegnate alla nascita; cacciatori: vicino al bosco. **Le bacche (`side='berry'`) non vengono ancora assegnate a nessuna casa** (la raccolta non esiste, v85): la grafica è pronta ma non si vede finché non arriva la funzione.
- Non verificato in un browser WebGL: qui non c'è Three.js né rete; il test forzato smoke con tutte le case in pesca/caccia/bacche non dà errori.

## v93 – 2026-11-28
Funzione nuova: filiera 10, cera, miele e candele.
- **Apiario** (ramo Campi, titolo 4, dopo l'ovile): 1 posto; 2 miele e 1 cera per ciclo (non con il gelo), `HONEY_CAP`/`WAX_CAP` 30.
- **Bottega del ceraiolo** (Campi, titolo 5, dopo l'apiario): 1 cera → 3 **candele** (`CANDLE_CAP` 30). Le candele si consumano (1 ogni `CANDLE_PER` = 8 abitanti al giorno); con candele per il 30% degli abitanti il paese guadagna fino a +2 di benessere.
- **Idromele:** il birrificio, con almeno 2 miele, fa anche 2 idromele (`MEAD_CAP` 30); la taverna lo serve come vino. Il miele è anche cibo di riserva quando le famiglie non hanno altro.
- Miele e idromele sono merci del Granaio, cera e candele del Magazzino. Grafica, hint, pannelli, mestieri (apicoltore, ceraiolo) e salari. Test: `tests/cera.js`; `tests/storage.js` aggiornato. Non si commerciano.

## v92 – 2026-11-28
Funzione nuova: filiera 9, cantiere navale (barche da pesca e chiatte da fiume).
- **Pece:** la carbonaia produce anche 1 pece ogni 2 cicli (`PITCH_CAP` 20), merce del Magazzino.
- **Cantiere navale** (ramo Legno, titolo 6, dopo segheria e carbonaia): sulla riva di lago o fiume, 2 posti. Il calafato costruisce **barche da pesca** (3 assi non impegnate + 1 corda + 1 pece, una per pescatore, `BOAT_CAP` 8) e poi **chiatte da fiume** (6 assi + 2 corde + 2 pece + 1 barra, `BARGE_CAP` 4).
- **Barche:** con una barca disponibile il pescatore prende +1 pesce per ciclo; ogni 40 cicli di pesca con barca una barca si consuma.
- **Chiatte:** ogni chiatta (fino a 3 contano) aggiunge +2 pezzi per merce a ogni visita di carovana (comprano e vendono di più); una chiatta si consuma ogni 8 visite.
- Grafica, hint, pannelli, mestiere (calafato) e salari. Test: `tests/cantiere.js`; `tests/storage.js` aggiornato. Barche, chiatte e pece non si commerciano.

## v91 – 2026-11-28
Funzione nuova: filiera 8, armi (armeria e arcaio).
- **Armeria** (ramo Difesa, titolo 5, dopo la caserma): l'armaiolo fa 2 **lance** da 1 asse (non impegnata nei cantieri) + 1 barra (o 2 ferri), oppure 1 **spada** da 1 barra + 1 carbone + 1 cuoio (una spada ogni 2 lance). Il doppio del fabbro per ciclo.
- **Bottega dell'arcaio** (Difesa, titolo 5, dopo la torre di guardia): 2 **archi** con frecce da 1 asse + 1 corda.
- Producono solo quando la caserma ha bisogno di armi (`WEAPON_PER_POST`), direttamente nel totale `weapons` che usano caserma e difesa; `S.wtype` tiene il conto per tipo (lance, spade, archi) mostrato nel pannello. Il fabbro continua a poter forgiare armi.
- Grafica, hint, pannelli, mestieri (armaiolo, arcaio) e salari. Test: `tests/armi.js`. Le piume di gallina non esistono ancora nel gioco: le frecce usano solo assi e corda.

## v90 – 2026-11-28
Funzione nuova: filiera 7, segheria, bottaio e carradore.
- **Segheria** (ramo Legno, titolo 5, dopo il falegname): sulla riva di lago o fiume (ruota ad acqua), 2 posti; 1 legno → **3 assi** (il falegname ne fa 2).
- **Bottega del bottaio** (Legno, titolo 6, dopo la segheria): 2 assi non impegnate nei cantieri + 1 barra (o 1 ferro) → 2 **botti** (`BARREL_CAP` 30). Ogni botte in magazzino dà +1 a ciclo a birrificio e cantina e +2 a macelleria e affumicatoio (1 botte per ciclo; senza botti nulla cambia).
- **Bottega del carradore** (Legno, titolo 6, dopo la segheria): 3 assi non impegnate + 1 barra (o 1 ferro) → 1 **carro** (`CART_CAP` 12). Con almeno un carro chi non lavora al Magazzino porta `CART_AUX` = 2 pezzi a viaggio invece di 1; un carro si consuma ogni `CART_TRIPS` = 12 viaggi.
- Botti e carri sono nuove merci del Magazzino (non del centro, che tiene solo materie prime), commerciabili (Valmora, Porto Fiorito, Campomaggio, Rocca Alta); grafica, hint, pannelli, mestieri (segantino, bottaio, carradore) e salari.
- Test: `tests/legname.js`; `tests/storage.js` aggiornato con le nuove merci.
## v89 – 2026-11-28
Cambio di regole: scaffali e depositi di bottega fuori dal conto, massimale 100 per oggetto, Centro Cittadino piccolo.
- **Fuori dal conto:** gli scaffali delle merceria e i depositi di uscita delle botteghe non contano come scorta: le carovane vendono (e il cambio lavoro si calcola) solo sulle scorte stoccate in Magazzino/Granaio, e ciò che le carovane comprano va in Magazzino. Le consegne dirette dalla bottega alle case continuano a prendere dal deposito della bottega; l'eccedenza (da 6 pezzi) va al Magazzino come prima.
- **Massimale 100 per oggetto:** ogni merce in Magazzino/Granaio ha al massimo 100 (configurabile fino a 100); il totale per edificio resta 1000.
- **Centro Cittadino:** tiene al massimo 30 unità e solo di materie prime (legno, pietra, ferro, argilla); assi, carbone, barre e il resto stanno solo nel Magazzino. Se esiste un Magazzino i materiali vanno consegnati lì e il centro tiene solo il resto; i trasferimenti centro-magazzino non servono più. Il cibo di fattorie e filiera resta solo nel Granaio. Legno iniziale 30.
- Correzione: `uncommitted()` dava NaN con cantieri senza contatori di corde (denari NaN nel commercio): `commercio.js` ora passa.
- **Addetti raddoppiati:** Magazzino da 3 a 6 (posti 6), Granaio da 1 a 2 (posti 4).
- **Senza Magazzino** assi, mattoni e calce nei cantieri si pagano in legno e pietra (il centro non li stocca).
- Test adattati (storage, commercio, workshops, ferro, merceria, lavoro-stabile, conserve, laterizi, stipendi, tasse): servono un Magazzino e un Granaio veri. `lavoro-stabile.js` può fallire su un seme (1 addetto malato contato come in prestito); `commercio-render.js`, `densita.js` e `lotti.js` falliscono già sul remoto.

## v88 – 2026-11-28
Funzione nuova: il Granaio ha il granaiolo con la cariola; pescato e caccia restano nella capanna finché non li ritira lui.
- **Granaio con 2 posti (granaiolo):** prima non aveva addetti. Il granaiolo va a piedi alle capanne del pescatore e del cacciatore, carica con la **cariola** fino a `BARROW_LOAD` = 6 pezzi per viaggio (a mano si porta 1, col carretto del magazziniere 3) e li porta al Granaio (`toHut` → `toStockG`).
- **Capanne:** se c'è un Granaio con almeno un addetto, pescatore e cacciatore **non consegnano più** a case e magazzino: il prodotto resta nella capanna (massimo `HUTCAP` = 12) e, quando è piena, lavorano fermi e aiutano gli altri ("La capanna è piena: aspetta il granaiolo"). Senza un granaio con addetti vale la consegna diretta di prima.
- **Vendita in Merceria:** il granaiolo, a turno con il ritiro, porta alla Merceria il cibo in **eccedenza** (pesce, carne, selvaggina: scorta oltre `max(8, fabbisogno delle case)`). La Merceria lo paga `MERC_PAY` = **0,75** del prezzo con cui lo rivende alla gente (`FOOD_P`: pesce 4, carne e selvaggina 8); il denaro va nella cassa della casa del granaiolo (pesce 3, carne e selvaggina 6 al pezzo).
- **Acquisto della gente:** le famiglie con denari comprano pesce, carne o selvaggina dalla Merceria a prezzo pieno o, **solo l'eccedenza**, dal Granaio a `GRAN_PRICE` = **0,5** del prezzo di Merceria (pesce 2, carne e selvaggina 4); i denari vanno alla cassa del borgo. Anche la spesa "senza orto" al magazzino paga il cibo del Granaio; chi non ha denari e ha quasi finito il cibo (meno di 2) lo riceve comunque, per non lasciare nessuno senza.
- La Merceria ha scaffali anche per `fish`, `meat`, `game` (le vecchie Merceria li creano al primo uso). Il resto delle merci (attrezzi, pane, stoffe) non cambia.
- Test: nuovo `tests/granaiolo.js` (prezzi 0,75 e 0,5, ritiro con la cariola, capanna al massimo 12, vendita in Merceria, acquisti delle famiglie a pagamento).
- Non verificato in un browser WebGL: non c'è un'animazione della cariola, il granaiolo cammina con il carico in mano come gli altri. Da fare: il prezzo di rivendita della Merceria vale solo per il cibo (gli altri prodotti restano gratuiti per le famiglie); altre capanne (macellaio, affumicatoio) non sono ancora ritirate dal granaiolo.

## v87.1 – 2026-11-28
Ritocco alla regola degli editti (v87): anche il **blocco dell'immigrazione** è sempre disponibile fin dall'inizio, come il divieto di avanzamento delle case.
- `e_noImmig` esce dall'albero: ora il ramo «Editti del Re» ha 4 progetti (obbligo di legna, incentivo nascite, istruzione obbligatoria, quarantena). Restano sempre disponibili (si emanano e si ritirano dal pannello 📜 senza comprare nulla) `noUpgrade` e `noImmig`.
- La quarantena (Borgo fortificato) non richiede più il blocco dell'immigrazione: non ha prerequisiti.
- Salvataggi: nessuna migrazione necessaria. Chi aveva già comprato `e_noImmig` nella v87 ha una chiave in più in `S.proj` che non fa nulla; il blocco dell'immigrazione si emana comunque.
- Test: `tests/albero.js` a 89 controlli (editti sempre disponibili, esempio di acquisto con l'obbligo di legna, quarantena senza prerequisiti).
- Non verificato in un browser WebGL: aspetto del pannello 📜.

## v87 – 2026-11-28
Funzione nuova: gli editti si sbloccano nell'albero dei progetti. Revisione dell'albero rispetto alle novità di v68-v86.
- **Editti nell'albero:** nuovo ramo «Editti del Re» con 5 progetti. Blocco immigrazione (Villaggio, 6 legno + 4 pietra), Obbligo di legna (Villaggio, 8 legno), Incentivo alle nascite (Borgo, 10 legno + 6 pietra), Istruzione obbligatoria (Borgo, 12 legno + 8 pietra), Quarantena (Borgo fortificato, 14 legno + 10 pietra, richiede il blocco dell'immigrazione). Comprato il progetto, l'editto si emana e si ritira quando si vuole dal pannello 📜, come prima.
- **Sempre disponibile:** solo il divieto di avanzamento delle case (`noUpgrade`): non è nell'albero e si emana fin dall'inizio.
- **Pannello 📜:** gli editti non ancora tuoi compaiono bloccati con il motivo (titolo del Re, prerequisito o «acquistalo nell'albero») e il pulsante «Nell'albero» apre 🏛️ già su quel progetto. Ritirare un editto è sempre permesso. `Sim.setEdict` rifiuta (e restituisce `false`) un editto non posseduto in modalità storia; fuori dalla storia (test) tutto resta emanabile.
- **Il pulsante 🏛️ non si accende per gli editti** (solo per edifici acquistabili), per non suggerire acquisti a ogni titolo.
- **Salvataggi precedenti (flag `S.edp`):** chi carica una partita fatta prima della v87 tiene gli editti dei titoli già raggiunti e quelli in vigore, e il Rabdomante e il bosco protetto; gli altri si comprano. Le partite nuove partono con tutto da comprare. `SAVE_FMT` resta 1.
- **Revisione dell'albero (controllo di copertura):** tutti gli edifici e strumenti delle novità (muratore, fonderia, conserve, tasse, scuola, cerusico, zona ad alta densità…) erano già nell'albero. Fuori c'erano il **Rabdomante (v76)** e il **Bosco protetto (v85)**, sempre disponibili. Il Rabdomante ora è un progetto del titolo Casale (ramo Vita e comunità, 6 legno, nessun prerequisito) e i messaggi che lo nominano dicono dove trovarlo. Il Bosco protetto è un progetto del titolo Villaggio (ramo Legno, pietra e ferro, 6 legno, richiede la zona forestale); «Togli protezione» si possiede insieme ad esso (`OWN_VIA`). Le altre novità non sono blueprint: pesca di famiglia, ingresso a piedi, bussola e layer, caccia nel bosco; l'assunzione di un istruito da fuori (v75) è un'azione a pagamento in denari e resta com'è.
- **Test:** `tests/albero.js` passa a 81 controlli: editti (acquisto, titolo, prerequisito, ritiro, salvataggi vecchi e nuovi, fuori dalla storia), Rabdomante e una **verifica permanente di copertura** che legge la palette in `src/render.js`: se una novità viene aggiunta come strumento senza essere nell'albero, il test fallisce.
- Non verificato in un browser WebGL: aspetto della riga «Editti del Re» e delle carte bloccate nel pannello 📜 (controllati solo l'HTML generato e la logica).

## v86.1 – 2026-11-28
Ritocco ai giardini: niente più giardini a striscia larga una cella.
- Il giardino cresce preferendo le celle che si appoggiano a quelle già fatte e che chiudono blocchi 2x2; alla fine almeno il 75% delle celle deve far parte di un blocco 2x2, altrimenti si riprova (fino a 5 volte con semi diversi). Prima circa 3 giardini su 4 nelle prove avevano zone a striscia.
- Se non c'è spazio per un giardino abbastanza largo la casa resta con l'orto piccolo: in zone molto fitte succede più spesso (in prova circa metà delle case al livello 2).
- Fusione delle case: bastano anche lotti separati da una sola cella libera (annessa al giardino unico).
- `tests/giardini-lavori.js`: controllo anti-strisce. Note: `tests/save-render.js` fallisce già senza queste modifiche (`renderPets`, DOM finto).

## v86 – 2026-11-28
Ritocco dell'interfaccia: nel pannello di Magazzino e Granaio l'elenco «Cosa accettare» è diviso in gruppi che si comprimono ed espandono con un clic (Materiali da costruzione, Metalli e armi, Tessuti, pelli e corde, Cibo; le merci nuove non classificate finiscono in «Altro»). Accanto al titolo di ogni gruppo si vede quanto ne contiene l'edificio; lo stato aperto/chiuso resta tra una selezione e l'altra. Nuove merci: basta aggiungerle a `STK_GROUPS` in `render.js`. Test: `tests/magazzino-gruppi.js` (DOM vero in Chromium). Non verificato nel gioco completo in un browser WebGL.

## v85 – 2026-11-28
Funzione nuova: sottobosco con le bacche sotto gli alberi e bosco protetto (zona da non tagliare).
- **Sottobosco:** ogni albero può avere ai piedi un cespuglio (macchie decise dal seme, circa un terzo degli alberi: `undP`, `genUnder`). Non è un dato a parte: `under(i)` = albero **e** macchia, quindi **tagliando l'albero sparisce anche il sottobosco**, e ogni albero nuovo (foresta rinfoltita o piantata dal guardaboschi) lo riporta se cade in una macchia. Nulla da salvare: dopo il caricamento ricompare identico.
- **Bacche:** i cespugli hanno frutti rossi e more in estate e in autunno (`berriesRipe`), restano spogli e bruni in inverno. Per ora sono solo visibili: **la raccolta delle bacche (casa con `side='berry'`) non c'è ancora** e va legata a `Sim.under`.
- **Bosco protetto:** nuovi strumenti in «Zone e strade»: «Bosco protetto» (tasto J) e «Togli protezione» si disegnano a rettangoli come i quartieri; la zona ha un velo verde sul terreno. Nelle celle protette (`prot`) **il taglialegna non taglia** (`findResource`; se la zona viene protetta mentre sta per tagliare, rinuncia). La legna da ardere raccolta dalle case non abbatte alberi e quindi non è limitata. Il guardaboschi pianta come prima; l'acqua non si protegge.
- **Salvataggi:** `prot` viaggia come griglia opzionale (come `aq`); i salvataggi precedenti non hanno zone protette. `SAVE_FMT` resta 1.
- Grafica: cespugli e bacche sono due InstancedMesh ricostruiti con gli alberi (cambio di stagione compreso); non verificato in un browser WebGL (densità, colori, prestazioni con la mappa grande).
- Test: nuovo `tests/sottobosco.js` (percentuale di sottobosco, sparizione al taglio, ritorno con il germoglio, stagioni delle bacche, taglialegna con e senza protezione, protezione parziale, salvataggio).


## v84 – 2026-11-28
Funzione nuova: Selvaggina e scheda del Cibo.
- **La selvaggina è un cibo a sé (`game`):** i cacciatori e le case che cacciano non producono più «carne» (che resta quella degli allevamenti) ma selvaggina. Ha la sua scorta nei Granai (`GRAN_KEYS`), il suo prezzo di commercio (`TRADE_FOOD`, `T_KEEP/T_TARGET`), si porta nelle case, si mangia e conta come tipo di cibo diverso per la varietà della dieta (`TYPES`). Il macellaio fa le conserve con carne o selvaggina. Piccolo spostamento di bilanciamento: un cibo fresco in più per la varietà.
- **Salvataggi vecchi:** `importState` dà la voce `game` a case, edifici e scorte; la carne dei cacciatori (e delle case che cacciano senza allevamento) diventa selvaggina.
- **Scheda del Cibo:** il riquadro «Cibo» in alto è cliccabile e apre il pannello con la scheda «Cibo»: Carne, Pesce, Ortaggi, Selvaggina, Uova (più pane, grano, farina, conserve, formaggio, birra, vino) con le quantità nei Granai/Magazzini e nelle case, e quanti dei 5 cibi freschi sono presenti. Testi dei pannelli di cacciatore, macellaio e Granaio aggiornati.
- Test: nuovo `tests/cibo.js`; aggiornati `storage`, `conserve`, `workshops`. Grafica non verificata in un browser WebGL.
## v82 – 2026-11-28
Funzione nuova: famiglie che chiedono di fermarsi, anche senza case libere. Il giocatore sceglie se accettarle.
- **Richieste (`S.pet`, `petitionTick`):** quando il paese ha almeno 8 abitanti, ogni tanto una famiglia (1-2 adulti e 0-3 bambini, con cognome) si presenta ai confini e chiede di fermarsi. Al massimo 2 richieste in attesa. L'intervallo è di 4-8 giorni diviso per `petitionRate()` = 0,4 + 1,6 × attrattiva `S.att.a` (limitato tra 0,25 e 2): più il paese è felice e ha lavoro, più famiglie bussano. Con l'editto «Blocca l'immigrazione» o la quarantena non arriva nessuno.
- **Accetta / Rifiuta:** riquadro in alto a sinistra (`#petBox`) con un riquadro per famiglia, i giorni che restano e i pulsanti. **Rifiuta**: la famiglia riparte. **Accetta (`acceptPetition`, `arriveFamily`)**: la famiglia entra a piedi dal bordo della mappa (lato più vicino alla casa scelta) come i nuovi abitanti della v70. Senza risposta entro `PET_LIFE` (3 giorni) riparte da sola.
- **Anche senza case:** la famiglia va in una casa con posto per tutti, altrimenti si divide tra le case con un posto libero. Chi non trova casa resta senza (`v.home` nullo): va al magazzino e dorme in una tenda (v55). Ora le tende ospitano anche i bambini: 2 adulti per tenda, i bambini seguono la famiglia. La sfida è costruire le case: la città le avvia da sola quando gli abitanti superano i posti, e una nuova casa prende i senza casa. Se la casa non arriva la felicità scende e chi è infelice se ne va (regola v22).
- I singoli immigrati dalla v70 restano come prima (solo dove c'è una casa libera). Le persone arrivate con una famiglia hanno il cognome comune e sono registrate come genitori e figli (`reg.par`, `reg.kids`).
- Salvataggi: `S.pet`, `petNext`, `petSeq`, `petOk`, `petNo`, `petLate`, `arrivedFam` si salvano; i salvataggi precedenti partono con valori di riserva.
- Test: `node tests/famiglie.js` (FAMIGLIE_OK): richiesta, rifiuto, accettazione con case tutte piene (tenda, bordo mappa), casa libera, scadenza, editto, salvataggio.
- **Non verificato in un browser:** posizione e aspetto del riquadro delle richieste (anche su telefono), pulsanti e testi.

Funzione nuova: concia e cuoio (conceria, calzolaio, pelli, cuoio, scarpe). Punto 6 delle filiere.
- **Pelli:** il cacciatore (1 per ciclo) e il macellaio (1 per ciclo) ora danno anche pelli, che vanno nelle scorte (massimo 30).
- **Conceria** (sulla riva, 2 posti; vasche di mattoni e calce nel costo): 2 pelli + 1 calce + 1 legno → 2 cuoio ogni 11 s. Usa la calce del calcinaio senza toccare quella dei cantieri e lavora solo con almeno 20 legni. La concia **puzza**: abbassa l'attrattiva delle case entro 24 celle (come cava e miniera).
- **Bottega del calzolaio:** 1 cuoio → 2 scarpe ogni 9 s (scorta massima 30).
- **Scarpe:** si consumano (1 ogni 10 abitanti al giorno). Con scarpe per almeno il 40% degli abitanti il paese guadagna **fino a +3 di benessere** (proporzionale alla copertura).
- **Cuoio e scarpe nel commercio:** Valmora e Campomaggio comprano cuoio e scarpe, Porto Fiorito cuoio e pelli, Rocca Alta scarpe. Pelli, cuoio e scarpe stanno nel Magazzino e nel centro.
- **Livelli nell'albero:** il ramo Tessile si chiama ora **«Tessile e cuoio»**: conceria (titolo 5) → calzolaio (titolo 6, dopo la conceria). Le pelli vengono dal cacciatore (Campi) e la calce dal calcinaio (Legno): sono dipendenze di produzione e di costo di cantiere, perché i prerequisiti restano nello stesso ramo. Il cuoio è la materia prima per la filiera delle armi (impugnature, foderi, faretre).
- Paghe: conceria e calzolaio 2.
- Test: nuovo `tests/cuoio.js`; `tests/storage.js` aggiornato.
- Da fare: calzolaio/sellaio per selle e finimenti (con la filiera del carradore), imbottiture e foderi per le armi.
- Non verificato in un browser WebGL: i due modelli 3D, i pannelli, l'effetto del benessere.

## v81 – 2026-11-28
Regola nuova: il giardino della legna da ardere nasce solo vicino a un bosco.
- Una casa può diventare raccoglitrice di legna (`crop==='wood'`) solo se ha almeno 8 alberi entro 15 celle (`woodOK`); prima la scelta non guardava il bosco e certe famiglie dovevano andare lontano. Il resto non cambia: serve la zona mercato, circa una casa su otto, non è obbligatorio.
- Pesca e caccia rispettavano già la regola (`fishOK`: acqua vicina; `huntOK`: bosco folto e tranquillo). Le bacche non esistono ancora nella simulazione (c'è solo la grafica del giardino, v73.2): vanno legate ai cespugli quando arriveranno.
- Le case già esistenti o salvate non cambiano.
- Test: nuovo `tests/legna-bosco.js` (nessun giardino della legna lontano dal bosco su tre mappe, circa 5 minuti; fallisce se si toglie la regola).

## v80 – 2026-11-28
Cambio di regole: editto delle tasse, bilancio della cassa, conseguenze degli stipendi arretrati.
- **Editto delle tasse** (registro dei commerci, cliccando sulla cassa): aliquota **Bassa** (0, 1, 2, 5, 10 d'argento a settimana per livello della casa, abitanti +2 di felicità), **Normale** (1, 3, 5, 10, 20, copre circa 3/4 degli stipendi) o **Alta** (2, 6, 10, 20, 40, abitanti −6 di felicità e più famiglie rinunciano a migliorare la casa). L'effetto sulla felicità c'è solo se un ufficio delle tasse è aperto. Salvato nella partita (`S.taxRate`).
- **Bilancio settimanale:** nel registro dei commerci una tabella delle ultime 8 settimane (tasse, commercio, stipendi, altre spese, saldo) e una previsione (tasse attese ≈78% del dovuto contro gli stipendi di una settimana, con la percentuale di copertura). Dati in `S.ledger`.
- **Arretrati:** quando paga la cassa del paese (Città) e non basta, la famiglia in credito è scontenta: −4 di felicità, −10 da 11 d'argento di arretrato, −15 al tetto (21). Lo dice il pannello della casa.
- Test nuovo: `tests/bilancio.js`. Non verificato in un browser WebGL (solo smoke test in Node).

## v79 – 2026-11-28
Ritocco di regole: la grandezza della mappa si sceglie, e con il mare il fiume sfocia in mare.
- **Mappa grande o normale:** nel menu di nuova partita due pulsanti, «Mappa grande» (128×128 tile, la v78) e «Mappa normale» (64×64, più raccolta e leggera per i telefoni). Le griglie hanno una misura fissa, quindi la scelta si salva (`bv_mt` in localStorage) e la pagina si **ricarica** tornando subito al menu (`setMapSize`, `sessionStorage` `bv_menu`). Il predefinito resta la mappa grande.
- **Salvataggi di dimensione diversa:** caricando un salvataggio di una mappa di dimensione diversa da quella attuale il gioco propone di ricaricarsi con quella dimensione (poi si ricarica il file). **Così i vecchi salvataggi 64×64 tornano caricabili** scegliendo la mappa normale.
- **Fiume in mare:** nelle mappe con mare e fiume il lato del mare si decide prima del fiume (`seaSide`): il fiume punta verso il mare (angolo casuale ±0,5 rad) e vi sfocia; la corrente (`computeEnv`) scorre verso il mare. Le mappe senza mare restano identiche.
- Test: `tests/mare.js` controlla foce (celle di fiume a contatto con il mare) e verso della corrente.
- Non verificato in un browser: ricarica della pagina dal menu, pulsanti e testi.

## v78 – 2026-11-28
Cambio di regole: la mappa è doppia (128×128 tile) e si può giocare con il mare.
- **Mappa doppia per lato:** da 64×64 a **128×128 tile** (384×384 celle, 4 volte la superficie). `W` cresce con la mappa (una cella misura sempre 2/3 di unità, quindi case, strade e abitanti non cambiano scala). Il Centro Cittadino sta sempre al centro (`CT`, `CEN`); boschi, rocce, ferro e falde si estendono su tutta la mappa (più macchie, più lontane, `K2` volte quelle di prima), la falda sotto il centro resta garantita. Gli arrivi dal bordo (v70) partono dalla fascia centrale del lato (`edgeCell`), quindi camminano più a lungo.
- **Mare:** nuove partite «Mare e lago» e «Mare e fiume» (oltre a «Il lago» e «Il fiume»). Il mare occupa un lato della mappa (il seme decide il lato e la forma della costa, con baie e promontori) a 30-45 tile dal centro; resta sempre anche un lago o un fiume. L'acqua del mare vale **3** in `water`: più scura nella mappa, non gela d'inverno, non si attraversa (`wb`), non si costruisce, e non ha corrente di fiume (`computeEnv`). Il pescatore e le case che pescano usano la riva come per le altre acque. `terrainOK` controlla separatamente il mare e l'acqua dolce (`wc` conta solo l'acqua dolce).
- **Rendering:** texture del terreno 3072 px (8 px a cella; 2048 su telefono), overlay 2048 px, zoom massimo 230 (era 150). Nessun altro cambiamento grafico.
- **Salvataggi:** i salvataggi precedenti (mappa 64×64) **non si possono più caricare** (messaggio «mappa di altre dimensioni»): le griglie hanno un'altra misura e le coordinate non coincidono. Il file ora contiene `n` (celle per lato); `SAVE_FMT` resta 1. Lo stato `S.sea` e `S.seaSide` viaggiano nel salvataggio.
- **Test su Node:** la simulazione usa una mappa di **64×64** tile quando gira sotto Node (così le coordinate fisse dei vecchi test valgono ancora) e di **128×128** nel browser. `BV_MT=128 node tests/xxx.js` forza la mappa grande. Nuovi `tests/mare.js` (mare su tutti i lati, costa, acque dolci, salvataggio, rifiuto dei vecchi file) e `tests/grande.js` (una partita sulla mappa grande e `mappe`/`falde` a 128 tile); `tests/mappe.js` e `tests/falde.js` valgono per entrambe le dimensioni.
- Costo: a 128 tile ogni passo della simulazione costa circa 3 volte di più su Node (0,27 ms contro 0,09 ms per passo di 0,1 s all'inizio, da rimisurare con un borgo grande). **Non verificato in un browser:** aspetto del mare, texture 3072, prestazioni su telefono, menu con quattro pulsanti.

## v77 – 2026-11-28
Cambio di regole: taratura delle tasse sugli stipendi.
- **Tassa settimanale per livello** (`TAX_TABLE`): **1, 3, 5, 10, 20** monete d'argento (livelli 1-5), invece di 1, 2, 4, 8, 16: il raddoppio più 25% arrotondato. Il livello 1 resta a 1.
- **Perché:** in una Città misurata (circa 175 abitanti, 30 case, 22-24 posti di lavoro in città) gli stipendi costavano circa 170 d'argento a settimana e le tasse riscosse circa 107 (0,63); con la nuova tabella le dovute salgono da 136 a circa 166 e le riscosse a circa 129, cioè **circa 3/4 degli stipendi (0,76)** con l'aliquota normale. Il resto lo coprono i mercanti.
- **Limiti:** il rapporto dipende dalla composizione del paese (ogni posto di lavoro in più costa circa 7 a settimana, le tasse crescono soprattutto con le case di livello alto); misura fatta su una sola mappa col codice della v65, prima delle versioni 66-76. Un 22% delle tasse dovute resta non riscosso perché le case di livello 1 senza stipendio hanno la cassa vuota.
- Il rifiuto di migliorare la casa (`TAX_MARGIN` = 1,5 volte la tassa del livello dopo) usa la tabella nuova: per il livello 5 servono 30 d'argento di reddito settimanale.
- Test: `tests/tasse.js` aggiornato ai nuovi valori. Salvataggi: nessun cambio di formato.
- Da fare: editto sull'aliquota (bassa / normale / alta), bilancio settimanale nel registro dei commerci, conseguenze degli arretrati sugli stipendi.

## v76 – 2026-11-28
Cambio di regole: la fertilità conta davvero, sotto terra scorrono le falde e i pozzi si scavano dove c'è acqua. (Costruita sopra la fertilità 0-100 della v69, che era solo informativa.)
- **La fertilità rende:** la fertilità del suolo del layer 🗺️ (`Sim.env.fert`, 0-100) ora cambia la resa con `soilF`: ×0,6 sulla terra più magra, ×1,0 a metà, ×1,4 sulla più ottima (media ≈1, l'equilibrio dell'economia non cambia). Vale per i giardini delle case (`soilOf`, media delle celle del giardino), il lavoro dei campi (si lavora più in fretta su terra buona) e la scelta delle zone delle fattorie (preferiscono la terra ottima), e la crescita dei germogli del guardaboschi. I pannelli di casa e fattoria dicono la qualità del suolo («ottimo», «buono», «povero», «arido» e il +/− % di resa).
- **Giacimenti più o meno ricchi:** pietra e ferro hanno una ricchezza variabile (3-24 per cella, media sempre 10) con zone ricche e povere; i sassi e i filoni più ricchi si vedono più grandi.
- **Falde acquifere:** 3-5 corpi d'acqua sotterranei a forma di lente (`genAquifers`). **Una falda passa sempre esattamente sotto il Centro Cittadino**: `terrainOK` scarta e rigenera la mappa se non è così, così il primo pozzo si scava vicino al centro. Nelle partite nuove i pozzi si costruiscono solo sulle falde *scoperte* (`S.aqRule`).
- **Rabdomante (tasto B, Servizi):** per 2 legni scopre le falde nel raggio di 27 celle dal punto scelto (`dowse`); se la zona è già nota o non c'è acqua lo dice. Un messaggio a inizio partita spiega la falda del centro.
- **Mappa del suolo (tasto L, pulsante 🌱):** si accende da sola con gli strumenti giusti: quartieri, fattorie e guardaboschi mostrano la fertilità (la stessa del layer 🗺️), cava e miniera la ricchezza dei giacimenti, pozzo e Rabdomante le falde (azzurre).
- **Salvataggi:** nessun cambio di `SAVE_FMT` (resta 1). La fertilità si ricava come prima dal seme; le falde e le falde note viaggiano come griglie opzionali (`aq`, `aqK`). Un salvataggio precedente ricrea le falde dal seme, con tutte le falde note e senza vincoli sui pozzi (`S.aqRule` vale solo per le partite nuove dall'interfaccia; test e vecchie partite scavano pozzi ovunque). `naturalTerrain` ora rimette a posto anche le falde.
- Test: nuovo `tests/falde.js` (60 mappe: falda sotto il centro, resa e giacimenti, pozzi/Rabdomante, salvataggi). `tests/lavoro-stabile.js` reso robusto contro un abitante che si ammala durante la prova.
- Da sapere: `tests/lotti.js`, `tests/commercio.js` e `tests/storage.js` falliscono anche senza queste modifiche; `tests/manutenzione.js` usa `Math.random` non fissato e può oscillare; `population` e `legna` non completati in questa sessione.
- **Non verificato in un browser:** mappa del suolo, legenda, pulsante 🌱 e sovrapposizione con il layer 🗺️ (solo controlli sintattici, build e test su Node).

## v75 – 2026-11-28
Funzione nuova: assunzione di una persona istruita da fuori. Gli immigrati istruiti diventano pochi.
- **Meno istruiti in arrivo:** `IMM_LIT` scende dal 25% al **10%** (viandanti e immigrati). I primi tre della carovana restano istruiti.
- **Assumere da fuori (`hireEducated`, `HIRE_COST` = 25 monete d'argento):** nel pannello di ogni edificio di lavoro senza un addetto istruito compare «Assumi un istruito da fuori»: arriva a piedi dal bordo della mappa (`arriveNewcomer(pk, true)`) una persona che sa leggere e scrivere, che ha già il posto in quell'edificio. Serve una casa con un posto libero; se l'edificio è al completo prende il posto di un addetto non istruito, che torna libero. Non si assume nel magazzino, nelle fattorie e negli ovili di famiglia, né dove lavora già un istruito. Serve per aprire subito Ufficio delle Tasse, Scuola, Merceria e Cerusico e per il +30% delle botteghe. Pagato dalla cassa del paese (`S.fin.hired`).
- Test: `node tests/istruzione.js` (sezione 7).
- Ritocco al test `tests/istruzione.js` (nessun cambio al gioco): i controlli su esattore e assunzione non dipendono più dal caso (turni di giardino, case piene, altre botteghe che si prendono gli istruiti liberi).

## v74 – 2026-11-28
Funzione nuova: il cacciatore va a caccia nel bosco, come il pescatore va sulla riva (v66.1).
- Chi lavora nella capanna del cacciatore cammina fino a un albero del folto entro 40 celle (la cella è ricordata in `b.shore` e rifatta se l'albero viene tagliato) e caccia là fuori (`toShore`, poi `shop` all'aperto); prima restava chiuso dentro la capanna. Il ruolo mostra "Va a caccia nel bosco".
- Stessa resa di prima (2 pezzi di carne ogni 8 s, meno d'inverno): cambia solo dove si lavora. Se non c'è un bosco raggiungibile lavora in capanna come prima e riprova dopo 40 s.
- Test: nuovo `tests/cacciatore.js` (va nel bosco, cammina fin là, non caccia mai dentro la capanna, ripiego in capanna senza bosco, carne prodotta; due mappe).
- Non verificato in un browser WebGL: non c'è un'animazione di caccia, il cacciatore resta fermo fra gli alberi.

## v73.2 – 2026-11-28
Ritocco grafico: pronta la grafica del giardino per la casa specializzata nella raccolta di bacche (`b.side==='berry'`): cespugli carichi di frutti, cesto colmo e ripiano con bacche ad essiccare. La logica di gioco non c'è ancora: il valore `side='berry'` non è ancora assegnato da nessuna parte (la funzione è prevista in un'altra chat).

## v73.1 – 2026-11-28
Ritocco grafico: il giardino delle case che si specializzano nella pesca mostra una rete appesa, pesce ad essiccare e un cesto; quello delle case che cacciano mostra pelli tese, selvaggina appesa e un arco. Solo grafica (non verificata in un browser WebGL).

## v73 – 2026-11-28
Funzione nuova: Istruzione. Alcuni edifici funzionano solo con chi ha studiato, la scuola ha un numero chiuso di posti e le botteghe con un addetto istruito rendono di più.
- **Scuola a 10 posti (`SCHOOL_CAP`, prima 12):** dai 6 anni un bambino si **iscrive** (`v.seat`) alla scuola più vicina con maestro, se ha un posto libero, e lo tiene fino ai 14 anni; chi non trova posto **non studia** (`edu` resta 0) e a 14 anni non sarà istruito. Per gli altri serve un'altra scuola. Va a lezione solo nella scuola dove è iscritto. `enrolPass()` ricalcola le iscrizioni a ogni passo (`b.enr` = iscritti). Il pannello della scuola mostra «iscritti x/10» e «a lezione ora».
- **Edifici solo per istruiti (`EDUREQ`):** Ufficio delle Tasse (esattore), Scuola (maestro), Merceria (merciaio) e Bottega del cerusico (la v67 la limitava già agli istruiti: ora usa la stessa regola `EDUREQ`). Chi non è istruito non viene assegnato, un non istruito rimasto lì (salvataggi vecchi, eredità) viene mandato via, l'eredità del posto passa a un familiare istruito e il mestiere di famiglia non si eredita se l'erede non potrebbe esercitarlo (`canWorkAt`). Per aggiungere un mestiere che richiede studio basta una riga in `EDUREQ`.
- **Bonus di bottega +30% (`EDU_BLD`):** in ogni edificio di lavoro con almeno un addetto istruito **tutti** gli addetti rendono il 30% in più (`eduBld`, `eduMul` dentro `workRate`). Sostituisce il +25% personale per chi lavora in una bottega; fuori dalle botteghe (giardino, fattoria e ovile di famiglia) resta il +25% personale (`EDU_WORK`). Il pannello dell'edificio dice se la bottega ha già un istruito.
- **Chi arriva da fuori:** i primi tre della carovana sanno leggere e scrivere (altrimenti il borgo non potrebbe avviare ufficio e merceria); viandanti e immigrati sono istruiti con probabilità `IMM_LIT` = 25% (`arrivalLit`). I nati in paese lo diventano a 14 anni se hanno studiato abbastanza (`edu` ≥ 300).
- **Non ancora fatto:** prete, funzionario del Municipio e mercante delle carovane non hanno ancora un edificio con addetti (la chiesa non ha lavoratori, il Municipio non esiste): quando li aggiungiamo vanno messi in `EDUREQ`. Gli stipendi per mestiere della v65 (`EDU_JOBS`, 3 argento per i lavori da istruiti) restano come sono. Test: `node tests/istruzione.js`.

## v72 – 2026-11-28
Funzione nuova: conserve e bevande (sale, macellaio, affumicatoio, caseificio, birrificio, cantina). Punto 5 delle filiere.
- **Salina** (sulla riva, 2 posti, vasche rivestite di mattoni): +3 sale ogni 8 s, scorta massima 40. Il sale serve a macellaio, affumicatoio e caseificio; senza salina lo vendono Rocca Alta e Porto Fiorito (si compra sotto 6).
- **Bottega del macellaio:** 2 carni + 1 sale → 4 conserve. **Affumicatoio** (comignolo di mattoni): 2 pesci + 1 sale + 1 legno → 4 conserve. Lavorano solo con l'**eccedenza** nei Granai (carne e pesce oltre 6 pezzi di riserva fresca) e l'affumicatoio solo con almeno 20 legni, così case e cantieri non restano a secco.
- **Caseificio:** serve un ovile con i pastori entro 135 celle. Ora gli ovili danno anche **latte** (1 per ogni uscita al pascolo, massimo 12): 2 latte + 1 sale → 2 formaggi.
- **Birrificio:** 2 grani + 1 legno → 3 birre, solo con grano oltre 10 nei Granai (la riserva del mulino resta) e almeno 20 legni. **Cantina:** nuova coltura **vigna** nel pannello della fattoria; l'uva va alla cantina (come le piante tintorie alla tintoria): 3 uve → 2 vini. La cantina costa anche mattoni e calce (volta).
- **Cosa fanno le merci nuove:** conserve e formaggio sfamano le case senza cibo fresco (consumo astratto dalle scorte dei Granai, uno per volta); contano nel Cibo del contatore e nella festa di paese. La taverna con un addetto serve un boccale al giorno, prima vino poi birra: chi vive vicino è più contento (+2 oltre ai +4 della taverna). Tutto si vende in città (conserve a Rocca Alta, Porto Fiorito e Campomaggio; formaggio a Valmora e Porto Fiorito; vino a Rocca Alta, Porto Fiorito e Campomaggio; birra a Valmora, Rocca Alta e Campomaggio).
- **Magazzini:** sale nel Magazzino e nel centro; conserve, formaggio, birra e vino nel Granaio e nel centro; massimali configurabili.
- **Livelli nell'albero dei blueprint** (ramo «Campi e cibo»; regola: ogni novità ha un titolo e dipende solo dal proprio ramo, a titolo uguale o inferiore): pescatore (2) → salina (3) → macellaio (4, anche dopo cacciatore) e affumicatoio (4, anche dopo pescatore); ovile (4) → caseificio (5); mulino (3) → birrificio (5) → cantina (6). Le dipendenze da altri rami sono costi di cantiere: mattoni (salina, affumicatoio, cantina) e calce (cantina) dalla filiera del muratore, assi dal falegname (macellaio, caseificio, birrificio, cantina). Senza fornace, calcinaio o falegnameria si pagano in pietra e legno.
- Paghe: salina 1; macellaio, affumicatoio, caseificio, birrificio, cantina 2 (aggiunti anche cava d'argilla 1, calcinaio 1, fornace 2, prima sulla paga di base).
- Test: nuovo `tests/conserve.js`; `tests/storage.js` aggiornato.
- Da fare: distribuzione fisica delle conserve (oggi consumo astratto dalle scorte), botti dal falegname, uva e vino legati alla fertilità del suolo (v69), conservazione che dura anche d'inverno.
- Non verificato in un browser WebGL: i sei modelli 3D, i pannelli, il pulsante Vigna nella fattoria.

## v71 – 2026-11-28
Funzione nuova: pesca di famiglia — ogni casa vicina a un lago o a un fiume pesca in autonomia, con metà della resa del pescatore.
- **Chi pesca:** tutte le case con abbastanza acqua attorno (`fishOK`: almeno 27 celle d'acqua entro 18 celle) mandano un abitante a pescare da solo, quando in casa ci sono meno di 8 pesci e non c'è ghiaccio. Prima pescava solo circa metà di queste case; ora tutte (le nuove case vicine all'acqua nascono con `side:'fish'`, e anche le case già esistenti o salvate pescano, qualunque fosse il loro `side`). Chi ha vicino anche un bosco tranquillo alterna pesca e caccia.
- **Resa:** il pescatore fa `FISH_CYCLE` = 2 pesci ogni 7 s di pesca (0,286 pesci/s). La famiglia rende `FAM_FISH_RATE` = **0,5** volte tanto: una gita porta 2 pesci (`FAM_FISH_Q`) e dura 14 s sulla riva (`famFishTime()` = tempo del pescatore × 2 pesci / 2 / 0,5). Prima rendeva 2 pesci in 6 s, più del pescatore. Il tempo di una gita non dipende da bravura o umore (il pescatore sì), quindi con un pescatore bravo il rapporto scende sotto 0,5.
- Si pesca sempre in una cella di riva (`shoreTarget`, entro 66 celle dalla casa), come il pescatore dalla v66.1.
- Test: nuovo `tests/pesca-famiglie.js` (rapporto di resa 0,5 sulle costanti, tutte le case vicine all'acqua pescano, le case lontane no, si pesca sempre sulla riva, resa misurata 0,49 volte il pescatore su due mappe).
- Non verificato in un browser WebGL: il pescatore di famiglia resta fermo sulla riva senza animazione di pesca. Da giocare: con 27 case a lago le gite sono molte (circa 20 al giorno) e il pesce abbonda: se serve si abbassa la probabilità della gita (oggi 30% a ogni uscita).

## v70 – 2026-11-28
Funzione nuova: i nuovi abitanti arrivano in città a piedi.
- Chi si trasferisce non compare più alla porta di casa: nasce su una cella libera del **bordo della mappa** (il lato più vicino alla casa scelta, con ripiego sugli altri lati) e cammina fino alla casa. Se nessun lato ha un cammino, compare alla porta come prima.
- Durante il viaggio è già membro della casa (il posto è prenotato e conta nel CAP); il ruolo mostra "Sta arrivando in paese, in cerca di casa e lavoro"; all'arrivo comincia la sua giornata (bisogni, lavoro). Registro: "Arriva in paese dalla strada…" / "Arriva alla sua nuova casa". Avviso la prima volta.
- Misura (`tests/arrivi.js`, 5 giorni di gioco): 34 nuovi abitanti, tutti partiti dal bordo e giunti alla loro casa, circa 25 s di cammino medio.
- Limiti: gli arrivati non portano né cavalli né bagagli e non c'è una porta o un posto di frontiera dedicato (sarebbe il passo successivo, anche per controlli di quarantena all'ingresso). I test lenti `save` e `lotti` falliscono o scadono anche nella versione precedente. Grafica non provata in un browser WebGL.

## v69.1 – 2026-11-28
Correzione: `uncommitted()` (scorte libere per il commercio e i cantieri) dava NaN per corde, barre di ferro e armi quando c'era un cantiere aperto, perché `b.got` e `b.fly` non hanno quelle chiavi; il commercio ne ricavava denari NaN. Ora i valori mancanti valgono 0. Il bug c'era già nella v63 (il test `tests/commercio.js` passava o falliva a caso a seconda di un cantiere aperto durante la visita).

## v69 – 2026-11-28
Nuova funzione: bussola e layer ambientali (fertilità del suolo, vento, corrente del fiume). Per ora sono informazione e grafica: non cambiano ancora la resa dei campi né i lavori.
- **Bussola:** in cima ai comandi in alto a destra. La N rossa indica il nord (l'alto della mappa, riga 0 della griglia) e ruota con la telecamera; con la vista iniziale il nord sta in alto a destra. Un clic (o Invio) porta il nord in alto.
- **Pannello Layer (🗺️):** tre layer che si accendono separatamente, ciascuno con la sua legenda. La legenda di vento e corrente è viva (si aggiorna da sola anche con il layer spento).
- **Fertilità del suolo** (`Sim.env.fert`, 0-100, `FERT_HIGH` = 70): macchie di suolo da rumore a tre scale, più ricca vicino ai fiumi (e un po' meno vicino ai laghi), magra vicino a rocce e minerali, 0 sull'acqua. Il valore è riportato ai percentili della mappa: ogni valle ha sempre circa un quinto di terra ottima. Si calcola sul terreno **com'è nato**: cava e miniera non cambiano il suolo, e dopo un caricamento si rigenera il terreno naturale dal seme (`naturalTerrain`). Layer: sfumatura bruno (magra) → paglia → verde intenso (ottima).
- **Corrente del fiume** (`flowS`, `flowX`, `flowY`): solo sulle mappe con il fiume (sul lago il layer avvisa che non c'è). Il verso segue la direzione locale del letto, quello generale lo decide il seme; la forza cresce dove il fiume è stretto e verso il centro del canale, cala sui guadi. La stagione la modula (`flowSeason`): piena di disgelo in primavera (×1,4), magra a fine estate, ferma d'inverno col ghiaccio. Layer: tinta azzurro (debole) → arancio (forte) e segni a "V" che scivolano a valle, più veloci dove la corrente è forte. La scheda dà forza e metri al secondo (`riverInfo`, forza 1 = 2,5 m/s).
- **Vento** (`windNow`, `windAt`): direzione e forza dipendono solo dal seme e dal tempo di gioco (vira piano in qualche giorno, rinforza d'autunno e d'inverno); la legenda dice «Da Nord-Ovest (Maestrale) · brezza tesa · 18 km/h» con i nomi tradizionali degli otto venti. In un punto i boschi lo frenano, l'acqua aperta lo lascia correre e il terreno lo devia di poco. Layer: frecce su un reticolo di 10 celle (lunghe in proporzione alla forza) con onde di luce che corrono nel verso del vento.
- Grafica: due piani trasparenti sopra il terreno (fertilità ridisegnata solo quando cambia la valle, vento e corrente circa 6 volte al secondo); nessun costo con i layer spenti. Niente scorciatoie da tastiera (le lettere sono quasi tutte prese).
- Salvataggi: nessun cambio di formato (`SAVE_FMT` resta 1). Fertilità e corrente si ricavano dall'acqua e dal seme, il vento dal seme e dal tempo: non c'è nulla di nuovo nel file. I layer accesi sono solo interfaccia e non si salvano.
- Test: nuovi `tests/ambiente.js` (distribuzioni, coerenza del verso, stagioni, determinismo del vento, boschi, salvataggio anche dopo cava e miniera) e `tests/ambiente-render.js` (layer accesi su fiume e lago per 30 giorni di gioco, bussola che segue la telecamera).
- Da fare e da tarare: far contare davvero fertilità, vento e corrente (resa dei campi per cella, mulino ad acqua o a vento, pesca, barche, fumo e fuoco, vele); tarare soglie e colori giocando. **Non verificato in un browser WebGL**: aspetto della bussola e dei layer su telefono e desktop.

## v68 – 2026-11-28
Funzione nuova: filiera del muratore (argilla → mattoni, pietra → calce) e due nuovi materiali di cantiere che collegano la filiera alle costruzioni successive.
- **Cava d'argilla** (vicino all'acqua, 2 posti): +3 argilla ogni ciclo, scorta massima 40. **Fornace** (2 posti, 2 assi): 2 argille + carbone (o 3 legni se il legno è ≥30) → 3 mattoni, massimo 40. **Calcinaio** (2 posti): 3 pietre + combustibile → 2 calce quando la pietra è ≥25 o un cantiere chiede calce, massimo 30.
- **Mattoni e calce sono materiali di cantiere** (come le assi): fucina 6 mattoni, forno 6 mattoni, fonderia 8 mattoni + 2 calce, mulino 3 calce, chiesa 8 calce, caserma 6 mattoni + 4 calce. Senza fornace/calcinaio completati si pagano in pietra (1,5 pietre per pezzo, arrotondate per eccesso): nessun cantiere si blocca e le vecchie partite funzionano. Demolendo un cantiere i pezzi consegnati tornano in magazzino.
- **Livelli nell'albero dei blueprint (regola da ora per ogni novità: ogni cosa ha un titolo e dipende solo da cose di titolo uguale o inferiore):** muratore (2) → cava d'argilla (2) → fornace (3); muratore → calcinaio (3); **fucina (3) richiede miniera + fornace; fonderia (4) richiede miniera + carbonaia + fornace**. Le dipendenze tra rami diversi (forno, chiesa, mulino, caserma → mattoni/calce) restano espresse dal costo di cantiere, perché `tests/albero.js` vieta i prerequisiti fra rami.
- Merci nuove: argilla, mattoni, calce nel centro e nei Magazzini (accettazione e massimali configurabili) e nel salvataggio (vecchi salvataggi: chiavi a zero).
- Interfaccia: costi e avanzamento dei cantieri mostrano mattoni e calce, modelli 3D di cava, fornace e calcinaio, voci nel menù Botteghe.
- Test: nuovo `tests/laterizi.js`; `tests/storage.js` aggiornato.
- Non verificato in un browser WebGL: aspetto dei tre modelli, dei pannelli e dei nuovi colori del cantiere.

## v67 – 2026-11-28
Funzione nuova: i lupi, le ferite che restano e la Bottega del cerusico. In più, correzione di un difetto della v63.
- **Lupi:** dal titolo di Villaggio, di notte, arriva un **branco di almeno 4 lupi** (4-8, uno in più dal titolo 4) ogni 2-5 giorni circa (`S.wolf`, `wolfTick`, `spawnWolves`). Ogni lupo ha **1/6 della forza di un brigante** (la metà di un cittadino) in punti ferita e danno, con lo stesso moltiplicatore `pow` delle bande del momento. Non vengono mentre ci sono briganti o la guerra del Re.
- **Cosa cercano:** il giardino di una casa con **allevamento (o galline)** e l'**ovile** (pascolo); se non ce ne sono, una casa qualsiasi. Al bersaglio sbranano fino a 2 unità di carne/uova (3 di lana all'ovile) per lupo e si fermano 5 s a mangiare, poi scappano. Per strada **azzannano chi è rimasto fuori di sera e di notte** (entro 14 celle): l'abitante perde salute e, se è adulto, si difende con la forza di un cittadino (1/3); a zero **muore** (causa «sbranato dai lupi», contata a parte). Di giorno i lupi non attaccano le persone.
- **Difesa:** torri e guerrieri li combattono come i briganti. I lupi **circondano**: tutti quelli a portata mordono chi combatte (per gli altri nemici resta quello affrontato). Un guerriero da solo batte il branco ma ne esce ferito (nelle prove perde il 12-16% con 4 lupi, di più con branchi grandi).
- **Ferite che restano:** ogni abitante ha una salute `v.hp` (100 se sano). La salute con cui una figura rientra dalla battaglia diventa quella dell'abitante; i morsi la riducono. Chi è ferito lavora più lentamente (fino al -40% vicino a zero), scende in campo con la salute che ha, e **non viene chiamato** sotto il 35% (guerrieri) o il 60% (cittadini). Guarigione: **0,05 punti al secondo a casa** (circa una settimana), **0,35 entro 45 celle da un cerusico** (circa un giorno).
- **Bottega del cerusico** (`surgeon`, il barbiere-chirurgo medievale; progetto del Re al titolo 3, dopo la scuola; mestiere «cerusico», 1 posto): **l'addetto deve essere una persona istruita** (ha frequentato la scuola, `v.schooled`): senza persone istruite la bottega resta vuota e non cura; anche chi eredita il posto deve essere istruito. Cura i feriti delle case entro `HEAL_R` celle; la bottega conta i punti di salute curati. Modello 3D con il palo rosso e bianco, pannello, voce nei Servizi, suggerimento quando ci sono feriti.
- **Correzione (difetto della v63):** `sendFighter` chiamava `release()`, che cancella il posto di lavoro, così a ogni secondo la caserma restava senza guerrieri e ne pescava di nuovi da tutto il paese (decine di abitanti in campo invece dei 2 della caserma, e cittadini chiamati alle armi che perdevano il lavoro). Ora chi va in battaglia mantiene il posto: in campo escono solo i guerrieri della caserma.
- Interfaccia: figura del lupo (bassa, grigia, con muso e coda), allarme «Lupi!», scheda dell'abitante con «ferito (NN%)», morti per lupi nel pannello Popolazione e nella scheda del defunto.
- Salvataggi: nessun cambio di formato (`SAVE_FMT` resta 1); `S.wolf` e `v.hp` hanno valori di riserva (un salvataggio v64 si carica senza lupi né feriti).
- Test: nuovo `tests/lupi.js` (38 controlli: forza 1/6, notte, branco ≥4, bersagli, morsi di sera e non di giorno, guerriero ferito, guarigione a casa e dal cerusico, addetto istruito, feriti gravi a casa, salvataggio); `tests/difesa.js` ha due controlli in più contro il difetto della v63.
- Da tarare giocando: frequenza e dimensione dei branchi, morsi, perdita di salute dei guerrieri, velocità di guarigione, raggio del cerusico (ora 45 celle, i feriti guariscono dove sono: non camminano fino alla bottega). Non provati in un browser WebGL: modello del cerusico, figura del lupo, pannelli.

## v66.1 – 2026-11-28
Correzione: il pescatore va a pescare sulla riva invece di restare chiuso nella capanna.
- **Pesca sulla riva:** il pescatore cammina fino alla cella libera a contatto con l'acqua più vicina alla capanna (entro 40 celle, `shoreTarget`; la cella è ricordata in `b.shore`), pesca lì (stato `toShore` poi `shop` all'aperto, un ciclo ogni 7 s) e porta il pesce alle case come prima. Il ruolo nella scheda dice «Va a pescare sulla riva» / «Pesca sulla riva».
- **Senza riva raggiungibile** (nessuna cella d'acqua libera entro 40 celle o percorso bloccato) lavora in bottega come prima, e ci riprova dopo 20-40 s. Con il ghiaccio non si pesca (invariato).
- Il cacciatore non è cambiato: lavora ancora dentro la capanna.
- Test: nuovo `tests/pescatore.js` (cammina verso la riva, pesca all'aperto accanto all'acqua e mai chiuso in bottega, produce pesce, ripiega sulla bottega senza riva).
- Non verificato in un browser WebGL: come appare il pescatore fermo sulla riva (nessuna animazione di pesca dedicata).

## v65 – 2026-11-28
Cambio di regole: stipendi diversi secondo l'istruzione richiesta, e dalla Città in poi gli stipendi li paga la cassa del paese.
- **Stipendi per mestiere** (`WAGE_JOB`, d'argento al giorno di lavoro vero): **1** per i lavori manuali (taglialegna, cavatore, minatore, guardaboschi, contadino, pastore, pescatore, cacciatore, magazziniere, mugnaio, carbonaio, maceratore); **2** per artigiani e servizi (falegname, muratore, fabbro, panettiere, tessitore, sarto, cordaio, tintore, fonditore, oste, taverniere, musicante, guerriero); **3** per i lavori da istruiti (`EDU_JOBS`: maestro, erborista, merciaio, esattore). Chi non sa leggere e scrivere (non ha fatto la scuola) in un lavoro da istruiti prende lo stipendio da artigiano (2). Lavoro in fattoria o ovile di famiglia: nessuno stipendio (come prima).
- **Gli istruiti ai lavori da istruiti:** nell'assegnazione dei posti chi sa leggere e scrivere ha la precedenza su scuola, ospizio, merceria e ufficio delle tasse (−2000 in distanza al quadrato, come per il mestiere ereditato), chi non sa è meno portato ad accettarli (+2000). Non è un divieto: se non ci sono istruiti liberi il posto va a un altro con la paga da artigiano.
- **Chi paga:** finché il paese non ha il titolo di **Città** (`CITY_RANK` = 6, solo con la storia attiva) paga il **Re**, come nella v64. Dal titolo di Città pagano gli stipendi le **casse del paese** (`wagePayer()`): ogni giorno prima si saldano gli **arretrati**, poi gli stipendi di oggi, famiglia per famiglia in ordine fisso; se la cassa non basta, il resto diventa un arretrato della famiglia (`b.owed`, al massimo `WAGE_OWE_CAP` = 21 d'argento), pagato appena torna denaro. Messaggi una tantum al passaggio a Città e alla prima cassa insufficiente.
- **Per l'auto-sostentamento** il paese ha tasse (1, 2, 4, 8, 16 a settimana per casa) e commercio con le carovane; i numeri delle tasse da soli non bastano a coprire gli stipendi di una città grande, quindi serve vendere le eccedenze ai mercanti (da tarare giocando, vedi sotto).
- **Contabilità** (`S.fin`): `wages` (totale versato), `king`, `town`, `unpaid`, `bill` (stipendi dell'ultimo giorno); `Sim.taxStats()` aggiunge `payer` e `owed`. Registro per abitante: `v.wd` giorni lavorati, `v.pay` d'argento guadagnati.
- **Interfaccia:** riga sugli stipendi nel registro dei commerci (chi paga, stipendi di ieri, arretrati, tasse di una settimana); scheda abitante con stipendio al giorno e totale guadagnato (avviso se un lavoro da istruiti è fatto da chi non sa leggere); stipendio nel pannello di ogni edificio con addetti.
- Salvataggi: nessun cambio di formato; `S.payer` e `b.owed` hanno valori di riserva, un salvataggio della v64 si carica (`S.fin` ottiene i campi nuovi).
- Test: nuovo `tests/stipendi.js`; `tests/tasse.js` aggiornato (le paghe ora dipendono dal mestiere).
- Da tarare giocando: livelli di stipendio (1/2/3), precedenza degli istruiti, tetto degli arretrati, se la Città debba avere più entrate (acquisti delle famiglie alla Merceria, tasse sulle botteghe). Da decidere: cosa succede alle famiglie con troppi arretrati (felicità, partenze).

## v64 – 2026-11-28
Funzione nuova: Tasse e paghe. Gli abitanti guadagnano lavorando per il Re, le case pagano una tassa legata al loro livello, un esattore la riscuote di persona.
- **Monete:** `S.coins` ora è in monete d'argento (1 denaro = 1 moneta d'argento) e si mostra in **oro e argento** (1 oro = 10 argento, `Sim.money`): chip «Cassa» in alto e pannello dei commerci. Prezzi, rotte e cassa iniziale restano gli stessi numeri di prima.
- **Paghe:** chi ha un posto in un edificio della città (non nella fattoria o nell'ovile di una famiglia) prende **1 moneta d'argento per ogni giorno di lavoro** (`WAGE`), cioè con almeno `WAGE_SEC` (20% del giorno, 60 s) di lavoro vero quel giorno (malati, bambini, in guerra, a casa, a pregare, in attesa non contano). Il Re paga, non la cassa del giocatore: il denaro va alla **cassa della famiglia** (`b.cash`). Il registro dei giorni lavorati è `v.wd`, quello complessivo `S.fin.wages`.
- **Tasse per livello della casa:** `taxOf(livello)` = 1, 2, 4, 8, 16 monete d'argento **a settimana** (raddoppia a ogni livello partendo da 1). Ogni casa ha un **contatore di 7 giorni** (`b.taxT`, `TAX_WEEK`); a zero la casa è da riscuotere.
- **Ufficio delle Tasse** (nuovo edificio, mestiere «esattore», 1 posto, blueprint del Re al rango 5 dopo la Merceria, leggermente sgradito: attrattiva −0,5): l'esattore sceglie la casa scaduta più vicina entro 135 celle, ci va a piedi, incassa la tassa (se la famiglia ha meno in cassa, prende solo quello), riparte da 7 e, con la borsa piena (16) o senza altre case da visitare, torna all'ufficio a **versare nella cassa del paese**. **Le case che l'esattore non riesce a visitare non pagano** (nessun recupero dei periodi persi). Stati nuovi `toTax`, `tax`, `toTaxDep`; casa irraggiungibile ritentata dopo 60 s; una casa è riservata a un solo esattore (`b.taxRes`).
- **Non far salire la casa di livello:** con un ufficio aperto una famiglia **rifiuta di migliorare la casa** se il reddito dell'ultima settimana (`b.lastInc`: paghe e vendite) è sotto 1,5 volte la tassa del livello dopo (`TAX_MARGIN`), oppure, per carattere, nel 20% dei casi (`TAX_THRIFT`, stabile per casa e livello). Il pannello della casa dice che non vuole migliorare (`b.noUp`). Senza ufficio aperto non cambia nulla.
- **Vendere alla Merceria:** una famiglia **senza nessun adulto che lavori per il Re** manda qualcuno a vendere il surplus di attrezzi, pane, tessuto e abiti (oltre la scorta che tiene: 2, 3, 2, 1). La Merceria paga dalla cassa del paese 3, 1, 2 e 5 d'argento a pezzo (lotti da 4) e **rifiuta se ne ha già in abbondanza**: la soglia è **30 pezzi** per merce, ma scende a **12 se un edificio della città che la produce** (fabbro, forno, telaio, sartoria) **è al lavoro**, così si favorisce ciò che fanno le botteghe cittadine. Rifiuta anche con la cassa vuota. La famiglia riceve il denaro nella propria cassa; dopo un rifiuto non riprova per mezzo giorno. Ortaggi, uova, pesce, carne e legna restano al mercato col baratto.
- **Interfaccia:** modello 3D dell'ufficio (sportello con sbarre, cassa, insegna con moneta), pannello (esattori, case da visitare, incassato, tasse dovute alla settimana, mancate), riga nel pannello casa (cassa, tassa, prossima visita, ultima riscossione, rifiuto di migliorare), ruolo «Va a riscuotere le tasse», «Vende pane alla merceria».
- Salvataggi: nessun cambio di formato (`SAVE_FMT` resta 1); `S.fin`, `S.taxDay`, `b.taxT`, `b.cash`, `b.wk` hanno valori di riserva (un salvataggio vecchio parte con tutti i contatori a 7).
- Test: nuovo `tests/tasse.js` (regole e monete, paghe, esattore a piedi, versamento, contatore, casa non visitata, cassa vuota, rifiuto di migliorare, Merceria che compra e rifiuta, salvataggio e vecchi salvataggi).
- Da tarare giocando: `TAX_MARGIN` (1,5), `TAX_THRIFT` (20%), `WAGE_SEC`, prezzi e soglie della Merceria, rango del blueprint. Da decidere: se i morosi debbano accumulare debito, se l'esattore possa essere derubato dai briganti, se il Re debba pagare solo quando il paese ha un ufficio. Grafica non provata in un browser WebGL.

## v63 – 2026-11-28
Cambio di regole: la Difesa. I briganti attaccano di notte, cittadini e guerrieri combattono (e possono morire), le armi fanno la differenza.
- **Attacco di notte:** le bande di briganti (i vecchi "predoni") partono solo di notte; il timer della prima banda si arma una volta sola (`S.raid.arm`), perché ora scade spesso di giorno.
- **Forza della banda:** `raidPower()` dà un moltiplicatore `pow` da 0,7 a 1,7 che cresce con il **benessere** (felicità media degli abitanti) e con le **difese** (torri di guardia, posti di guerriero, armi in magazzino); le difese aggiungono anche qualche brigante (fino a +2, massimo 8). Il moltiplicatore scala punti ferita e danno dei briganti.
- **Il bottino dipende da quanti sono:** ogni brigante che arriva al magazzino/granaio/merceria porta via quello che può (come prima, per brigante).
- **Rapporti di forza (punti ferita e danno al secondo):** cittadino **1/3** di un brigante, guerriero **1** (a mani nude), guerriero **armato 5/3**. I difensori scendono in campo con lo stesso moltiplicatore `pow` della banda, quindi i rapporti restano sempre questi.
- **Guerrieri = abitanti veri:** la Caserma ora dà lavoro a 2 abitanti (mestiere "guerriero", 3 posti). Quando arrivano nemici (briganti o esercito del Re) escono tutti. Mentre combattono l'abitante è "in guerra" (fermo e invisibile); se la sua figura cade, l'abitante **muore** (causa "in battaglia", contata a parte in popolazione e nella scheda del defunto); se sopravvive torna e riprende il lavoro. Sparisce la vecchia caserma che faceva uscire fino a 3 soldati dal nulla.
- **Cittadini alle armi:** solo se i difensori in campo non bastano (un brigante = 1 di forza) e solo quelli a meno di 28 celle dal nemico: fino al 20% degli adulti, **massimo 8 per banda** (il tetto vale per l'intera banda, non solo in campo insieme, così un assalto non svuota il paese). Combattono con 1/3 della forza e rischiano di morire.
- **Armi:** nuova merce **Armi**, nel Magazzino (non nel Centro cittadino). Un guerriero che esce ne prende una dal magazzino e diventa armato (5/3); se sopravvive l'arma torna in magazzino, se cade è persa. Il **fabbro** forgia armi direttamente nel magazzino (1 barra o 2 ferri per un'arma) finché ce ne sono 2 per posto di guerriero (`WEAPON_PER_POST`), prima di fare attrezzi. Si possono **importare** (Rocca Alta 16 denari, Campomaggio 18; solo se c'è una caserma, fino a 6 in scorta).
- **Interfaccia:** pannello della Caserma (guerrieri, armi, regole), pannello del fabbro (armi nel magazzino), nome "Armi" nelle scorte, colori diversi per cittadino, guerriero, armato e brigante, ruolo "Combatte contro i nemici", causa di morte "in battaglia". Testi della guida aggiornati ("briganti", caserma).
- Salvataggi: nessun cambio di formato. I vecchi soldati (`kind:'soldier'`) in marcia si comportano come prima; `S.raid` ha valori di riserva per `pow`, `fallen`, `drafted`, `arm`.
- Test: nuovo `tests/difesa.js` (30 controlli: rapporti 1/3 · 1 · 5/3, attacco di notte, forza della banda, cittadini e guerrieri in campo, arma persa o recuperata, morti in battaglia, fabbro e import, salvataggio in battaglia). `tests/regno.js` aggiornato al posto dei vecchi soldati fissi.
- Da tarare giocando: moltiplicatore `pow` (0,7-1,7), tetto dei cittadini (20%, max 8), numero di posti di guerriero (2 per caserma), prezzi delle armi, quanto contano le torri. Grafica non provata in un browser WebGL.

## v62 – 2026-11-28
Cambio di regole: il lavoro resta fisso e si cambia solo per eccedenza di merce.
- **Lavoro stabile:** chi lavora in un edificio produttivo (taglialegna, guardaboschi, cava, miniera, falegnameria, fucina, forno, telaio, sartoria, pescatore, cacciatore, cordaio, carbonaia, fonderia) tiene il suo posto e il suo mestiere; nessuno cambia lavoro per capriccio.
- **Eccedenza:** quando la scorta della merce che l'edificio produce supera **il fabbisogno + 50%**, gli addetti di quell'edificio vanno a lavorare altrove (se non c'è un posto libero restano senza posto e aiutano gli altri) e **tornano al loro edificio appena la scorta scende sotto la soglia**. Fabbisogno = riserva del paese (`T_KEEP`, la stessa che il commercio non vende) + ciò che manca ai cantieri aperti + ciò che chiedono le case (attrezzi, pane, pesce, carne, tessuto, abiti). Funzioni: `jobNeed`, `jobSurplus`, `rebalanceJobs` in `sim.js`; mestieri e merci in `JOBRES`.
- **In prestito:** chi lascia l'edificio in eccedenza ha `v.loan` (il mestiere di base) e **non cambia mestiere** né bravura: nella scheda compare «(in prestito)» e, se non ha un posto, «Senza posto: troppa merce (Taglialegna)». Non conta fra i disoccupati dell'attrattiva. Al ritorno ritrovano il loro mestiere; i più vicini all'edificio hanno la precedenza.
- **Casi limite:** i malati non vengono richiamati finché non guariscono; chi è in prestito ma nel suo mestiere non ha più posti (edificio al completo, posti tolti dal giocatore) smette di essere «in prestito» e il lavoro che ha adesso diventa il suo mestiere. Carbonaia e fonderia (v54) seguono la stessa regola: riserva di carbone 6, di barre `T_KEEP`.
- **Pausa minima:** un edificio può passare da lavoro a eccedenza (e viceversa) al massimo ogni 2 giorni (`JOB_DWELL`), per evitare che le persone cambino posto a ogni istante attorno alla soglia.
- Un edificio in eccedenza non conta come posto libero (immigrazione, `dutyPass`, posti del pannello Abitanti) e il suo pannello spiega perché non ha addetti.
- Salvataggi: nessun cambio di formato (`SAVE_FMT` resta 1); `b.sur`, `b.surT` e `v.loan` viaggiano nello stato e, se mancano, valgono «nessuna eccedenza» e «nessun prestito».
- Test: nuovo `tests/lavoro-stabile.js` (soglia esatta, stabilità sotto soglia, uscita e ritorno degli stessi abitanti con mestiere invariato, pausa minima, cava, salvataggio a metà prestito).
- Non verificato in un browser WebGL: testi dei pannelli in eccedenza. Da giocare: se la riserva `T_KEEP` come base del fabbisogno è quella giusta (con solo il centro, 80 unità per materiale, il legno non supera mai 90: lì conta ancora lo stop a scorte piene).

## v61 – 2026-11-28
Cambio di regole: nel conto delle risorse disponibili entra solo ciò che è stoccato in Granai, Magazzini e Centro cittadino.
- **Scorte = solo stoccato:** `S.stock` (i contatori di legno, pietra, ferro, assi, attrezzi, tessuto, abiti, corde, carbone, barre, grano, farina, pane, pesce, carne) è sempre ciò che sta davvero in un deposito che lo accetta. Ciò che non trova posto (merce spenta nel pannello, massimale abbassato, deposito demolito, rimborsi o doni oltre la capacità) passa in `S.extra`: **non conta e non si può usare**, ma non va perso e rientra nelle scorte appena torna posto (`reconcileStock`, a ogni passo).
- **Cibo del contatore in alto:** mostra pane, pesce e carne **nei Granai** (prima sommava ortaggi, uova e tutto ciò che stava nelle case). Il grano e la farina hanno il loro contatore; il cibo nelle case non entra più nel conto.
- **Festa di paese:** il cibo per i preparativi esce dalle scorte dei Granai (pane, pesce, carne), non più dalle case.
- **Riparazioni:** gli attrezzi si trovano solo nel Magazzino (il suggerimento non conta più gli attrezzi nelle case).
- **Pannello Magazzino/Granaio:** se c'è merce senza posto, la nota in fondo la elenca ("Senza posto (non conta)").
- Resta com'era: la merce già pronta nelle botteghe, sugli scaffali della merceria, nei buffer dei produttori e in viaggio non è "stoccata" e non entra nelle scorte; le carovane continuano a vendere dagli scaffali della merceria oltre che dalle scorte (da decidere se anche gli scaffali debbano uscire dal conto).
- Salvataggi: nessun cambio di formato (`S.extra` ha un valore di riserva). Una partita vecchia con scorte oltre la capacità sposta l'eccedenza in `S.extra` al primo passo.
- Test: `tests/storage.js` ha la sezione 6 (cibo dai Granai, merce spenta fuori dal conto senza perdite, massimale, rientro, festa). Gli altri test che davano per scontate scorte senza depositi (workshops, manutenzione, festa, filiera-lino) ora costruiscono un Magazzino/Granaio e rifornivano solo fino alla capacità.
- Grafica non provata in un browser WebGL (contatore Cibo, pannello).

## v60.1 – 2026-11-28
Correzione: abitanti bloccati a metà percorso (cantieri fermi) e salvataggi vecchi che bloccavano il gioco.
- **Movimento:** con il passo del browser (0,05 s) un abitante si fermava per sempre su certe curve diagonali del percorso: il punto di mira della curva morbida coincideva con la sua posizione (0,264 dal centro della cella) e `SMOOTH_REACH` era 0,25, quindi non risultava mai arrivato. Restava "in cammino" senza muoversi. Succedeva anche al costruttore del campo: con 2 adulti su 3 di turno all'orto nessun cantiere avanzava (i lavoratori «restavano in casa»). `SMOOTH_REACH` ora è 0,3 (sopra il punto fisso massimo, 0,264).
- **Salvataggi precedenti alla v59:** gli abitanti non avevano i bisogni (`n`, `nv`, `nc`) e il gioco andava in errore a ogni passo dopo il caricamento. `importState` ora li ricrea con valori di riserva.
- Test nuovo: `tests/bloccati.js` (nessun abitante fermo a metà percorso con passo 0,05 s, più il salvataggio reale in `tests/fixtures/stallo-curva-diagonale.json`: tutti i cantieri devono finire). Il test fallisce sul codice precedente.
- Nota: il salvataggio v57 usato dal test ha il tempo in giorni da 150 s; dalla v58 il giorno dura 300 s, quindi le date delle partite vecchie risultano ridotte (non toccato qui).

## v60 – 2026-11-28
Ritocco ai giardini della v57: lo spazio del giardino futuro non è più riservato.
- Le case nuove si piazzano con **3 celle libere intorno** (non occupate): il giardino vero, dal livello 2, si costruisce su quello spazio se è ancora libero; se la zona è fitta (spazio di 1 cella) l'orto resta piccolo.
- Il giardino cresce ora anche vicino alla propria casa (prima i controlli di vicinato la escludevano).
- Test: `giardini-lavori.js` tollera fino al 30% di case senza spazio.

## v59 – 2026-11-28
Cambio di regole: la giornata dell'abitante è guidata dai bisogni, non dalle ore.
- **Indicatori per abitante (0-100)**, ognuno con il proprio decadimento (giorni di `DAY` per scendere da 100 a 20): Acqua 0,8, Cibo 1, Riposo 0,75 (quotidiani); Chiesa 4 (dal livello 2) e Compagnia 6 (se esiste una piazza). Lavorare li consuma più in fretta (×1,3); nel sonno cibo e acqua calano della metà; il riposo cala di più di sera e di notte.
- **Sotto il 20% l'abitante cerca di soddisfare il bisogno** (il più basso passa prima): mangia a casa, beve al pozzo (senza pozzo: acqua di botte, 45%), dorme a casa/tenda/magazzino, prega in chiesa, chiacchiera in piazza; completato, l'indicatore torna a 100. Sotto il 6% lascia anche il lavoro in corso.
- **Sonno:** di sera e di notte si va a letto già a riposo 65% e si dorme fino al mattino; di giorno si dorme solo sotto il 20% e ci si sveglia a 100 (recupero 0,4 giorni per l'intera barra). Sparisce la fascia fissa dei pasti, della sera e del ritorno a casa al tramonto: pasto, acqua e chiesa avvengono quando servono. Giorno e notte restano per luce, mercato, festa, scuola e stalli.
- **Felicità:** un bisogno sotto il 25% toglie fino a 10 punti; con chiesa vicina e indicatore sopra il 40% +6 (prima: preghiera negli ultimi 2 giorni). Senza cibo disponibile il pasto si ritenta più tardi (fame della casa +10 per tentativo invece di +30 al giorno).
- **Scheda:** sezione "Bisogni" con barre e "lo cerca"; ruolo "Si ferma a chiacchierare in piazza". Tutti i livelli di casa ora vanno al pozzo quando serve (prima solo dal livello 3, la sera).
- Misura (`tests/bisogni.js`, 4 giorni con giorno di 300 s): di notte dorme l'85%, di sera il 60%, di giorno il 17% (stanchi o ancora a letto al mattino). `tests/population.js` (4 annate, confronto con la v57): popolazione 130 contro 141, morti 48 contro 50, stessa carestia in annata 3, felicità 89 contro 89.
- Limiti: la giornata dei bambini e la scuola restano a orario; il traffico al pozzo è più alto (l'acqua ora serve a tutti). Le soglie 20%, 65% (sera) e 6% e i decadimenti sono da tarare giocando. Test `storage` e `workshops` troppo lenti per la prova automatica (lenti anche prima). Grafica non provata in un browser WebGL.

## v58 – 2026-11-28
Cambio di ritmo: il giorno dura il doppio, la notte resta uguale.
- **Giorno da 300 s** (era 150): `DAY=300`. La notte dura ancora **27 s** (9 s dopo la mezzanotte e 18 s prima), quindi in percentuale passa dal 18% al 9% del giorno. Il giorno "con la luce" passa da 123 s a 273 s.
- **Ore del giorno ridistribuite** su una sola tabella `TL` in `sim.js` (usata anche dal render per la luce): alba 20 s (la luce sale), lavoro mattina 100 s, pranzo 40 s, lavoro pomeriggio 73 s (dal tramonto, a 215 s, i lavori si fermano e si va a casa), sera 40 s (la luce scende fino alla notte). Le fasi diurne sono le vecchie rimappate in proporzione, quindi l'ordine e le abitudini degli abitanti non cambiano: notte, lavoro, pranzo, lavoro, sera. Scuola (fino a pranzo, o fino al tramonto con l'obbligo) e festa (dopo pranzo) usano la stessa tabella.
- **Ritmi "per giorno" invariati:** `TK`/`DK` seguono `DAY` come dalla v26, quindi malattie, rischi, immigrazione, durata delle stagioni (6 giorni) ed eventi misurati in giorni (preparativi della festa, guerra, incursioni) restano gli stessi *in giorni*, che ora durano il doppio in secondi. Quello che è misurato in secondi (camminare, costruire, un ciclo di bottega) resta uguale: in un giorno si fa quindi più lavoro di prima.
- **Effetto sul bilanciamento:** il tempo di lavoro per giorno sale dal 58% al 64% (la notte pesa meno), cioè circa +11% di produzione per giorno a parità di ritmi.
- **Salvataggi:** le partite salvate prima della v58 contano il tempo in secondi: al caricamento i giorni risultano dimezzati (la stagione può cambiare) e l'ora del giorno non corrisponde più. I salvataggi nuovi sono a posto.
- Test: nuovo `tests/giorno.js` (misura sulla simulazione i secondi di ogni fase: notte 27 s = 9%, pranzo e sera 40 s, ordine delle fasi, tramonto a 215 s). Gli altri test usano `Sim.DAY`: girano il doppio più lenti perché simulano il doppio dei secondi. Non guardato in un browser: la curva della luce (alba più lunga, giorno pieno più lungo) usa la stessa tabella ma conviene vederla a occhio.

## v57 – 2026-11-28
Funzione nuova: lavori edili sulle case (livelli e giardini fatti dai costruttori) e fumo dai camini.
- **Miglioramento di livello = lavoro:** la casa non si migliora più da sola consumando subito il materiale: la casa diventa un cantiere (`b.work`), un costruttore porta legno/pietra dal magazzino e costruisce; il livello sale solo a lavori finiti (impalcatura con più traverse con l'avanzare dei lavori, materiale accatastato). Stessi costruttori, carretti e muratori dei cantieri normali.
- **Giardini dal livello 2:** al livello 1 la casa ha solo un piccolo orto di 4 celle (produzione 75%); l'area del giardino completo è riservata fin dall'inizio ma non costruita. Dal livello 2 un costruttore porta il legno e costruisce il giardino recintato (picchetti e legname in cantiere); la staccionata compare solo a giardino finito. Anche ampliamenti e corsie annesse sono lavori con materiale.
- **Tende (v55) ritoccate:** invariate.
- **Fumo dal comignolo:** quando almeno un abitante è in casa esce del fumo dal camino.
- Pannello della casa: riga "Lavori in corso" con materiali e avanzamento.
- Test nuovi: `tests/lavori.js`, `tests/giardini-lavori.js`; adattati `tier.js`, `lotti.js`.
- Non verificato in un browser WebGL (solo smoke con DOM finto): aspetto di picchetti, impalcatura e fumo.

## v56 – 2026-11-28
Funzione nuova: filiera completa del ferro (miniera → carbonaia → fonderia → fucina) e nuove botteghe nell'albero dei blueprint.
- **Carbonaia** (vicino a un bosco fitto, 2 posti): 3 legni del magazzino → 2 carboni ogni 10 s. Lavora solo se il legno è abbondante (30 o più) o se una fonderia ha bisogno di carbone: i cantieri non restano senza legno.
- **Fonderia** (2 posti, 2 assi): 2 ferro grezzo + 1 carbone → 2 barre di ferro ogni 11 s.
- **Fucina:** con una barra cuce **5 attrezzi** (prima 3 per ferro); senza barre torna al ferro grezzo come prima, quindi le partite senza fonderia non cambiano.
- **Merci nuove:** carbone e barre stanno nel centro e nei Magazzini (accettazione e massimali configurabili) e si salvano; le barre si vendono a Porto Fiorito (15 denari) e Campomaggio (14).
- **Albero dei blueprint (v52):** nuovi blueprint carbonaia (titolo 4, dopo il guardaboschi) e fonderia (titolo 4, dopo miniera e carbonaia) nel ramo «Legno, pietra e ferro»; maceratoio, cordaio (dopo il maceratoio) e tintoria (titolo 6, dopo maceratoio e telaio) nel ramo «Tessile». Prima di questa versione maceratoio, cordaio e tintoria erano sempre disponibili anche nella modalità storia.
- Test: `tests/ferro.js`; `tests/albero.js` resta verde.

## v55 – 2026-11-28
Funzione nuova: tende dei senza casa.
- **Regola:** i cittadini che non hanno una casa si costruiscono da soli una **tenda** (2 persone per tenda) vicino al centro del villaggio. La tenda è un cantiere come gli altri: il legno (4) lo portano i costruttori dal magazzino. Di notte chi ha una tenda finita dorme lì, non più nel magazzino.
- **Smontaggio:** appena tutti gli occupanti hanno una casa la tenda viene smontata e **metà del legno (2) torna in magazzino**; un cantiere di tenda rimasto vuoto restituisce i materiali già consegnati.
- Non c'è nel menù di costruzione (`auto:true`); grafica nuova `BUILD.tent` (telo a capanna, pali, porta, ceppo).
- Test: nuovo `tests/tende.js` (tende nate, vicine al centro, finite, 1-2 occupanti, smontate quando tutti hanno casa). Non verificato in un browser WebGL: aspetto della tenda.

## v54 – 2026-11-28
Funzione nuova: capacità di trasporto per viaggio ai cantieri. A mano si porta **1 pezzo**, col carretto **3 pezzi**.
- **Regola:** il carretto è dei magazzinieri (lavorano in un magazzino o nel centro del paese): ogni viaggio al cantiere porta fino a 3 pezzi (legno, pietra o assi), ma mai più di quelli che servono al cantiere o che ci sono in magazzino. Tutti gli altri (aiutanti, costruttori, adulti senza lavoro) portano 1 pezzo per viaggio. I materiali in volo e le scorte si aggiornano della quantità reale (`task.n`), anche se il viaggio viene annullato.
- **Grafica:** il magazziniere spinge il carretto con i pezzi realmente caricati (1-3 tronchi, pietre o assi nel pianale, nuovo `cartPlanks`); gli altri hanno un solo tronco sulla spalla, un'asse sola a mano o un sasso in braccio. Il testo del ruolo dice "(col carretto, N pezzi)" o "(a mano, 1 pezzo)".
- **Effetto sul gioco:** i cantieri ricevono i materiali più in fretta quando c'è un magazziniere; senza, ogni viaggio porta un pezzo solo.
- Test: `tests/cantieri.js` (viaggi entro la capacità, conti in volo/scorte mai negativi, priorità contando i pezzi) e `tests/carichi.js` (modelli e quantità del carretto, 1 pezzo a mano) aggiornati. Non verificato in un browser con WebGL (solo smoke test di render).

## v53 – 2026-11-28
Funzione nuova: pergamena dei cittadini dopo il messo, e consigli solo su ciò che serve davvero.
- **Pergamena dei cittadini:** a ogni titolo (da Casale a Città) il messo del Re parla per primo; chiusa la sua pergamena ne arriva una seconda della tua gente, con ciò che *loro* ritengono necessario. Al titolo di Casale dicono di non voler più andare con i secchi fino al fiume (o al lago, secondo la mappa) e di volere un pozzo per l'acqua fresca, e un mercato dove le famiglie barattino gli orti e le uova. Poi il pulsante «Apri i progetti» porta all'albero, prima di qualsiasi acquisto. Con i consigli spenti arriva solo la pergamena del Re, con il pulsante «Vedi i progetti».
- **Consigli sfoltiti:** i cittadini non chiedono più tutto ciò che il titolo sblocca. Niente guardaboschi, magazzino, granaio, mulino, scuola, miniera nei consigli e nei suggerimenti a rotazione. Gli avvisi su fucina, ospizio e rotte compaiono solo se quel blueprint è già tuo.
- Test: `tests/guida.js` ora 101 controlli (pergamene dei cittadini a ogni titolo, niente consigli su guardaboschi o magazzino).
- Non verificato in un browser WebGL: aspetto della seconda pergamena e passaggio da una all'altra.

## v52 – 2026-11-28
Funzione nuova: albero della conoscenza. Il pannello 🏛️ diventa l'albero dove si scelgono i blueprint degli edifici che il Re permette di sbloccare.
- **Albero:** 7 rami (Vita e comunità; Legno, pietra e ferro; Campi e cibo; Tessile; Commercio e ospitalità; Difesa; Decoro e feste) per riga, 6 titoli del Re per colonna. Ogni blueprint è un blocco; le linee collegano un blueprint ai prerequisiti. Blocco verde = tuo, bordo dorato = acquistabile adesso, tratteggiato = bloccato dal titolo (🔒) o da un prerequisito (⛓ «Prima: …»). Linea verde piena = prerequisito già tuo.
- **Scelta e acquisto:** si tocca un blocco e sotto compaiono ramo, titolo, descrizione, prerequisiti (✓/✗), costo e il pulsante Acquista. Il pannello scorre in orizzontale (intestazioni dei titoli e nomi dei rami restano fissi) e si apre già sul primo blueprint acquistabile. Il pannello non si ricostruisce a ogni fotogramma: mantiene selezione e scorrimento.
- **Prerequisiti (nuova regola):** per comprare un blueprint servono il titolo del Re, i blueprint che lo precedono e le risorse, in quest'ordine di controllo. Catene: zona forestale → guardaboschi e falegnameria; bottega del muratore → miniera → fucina; zona agricola → granaio → mulino → forno; zona di pascolo → ovile; magazzino → locanda → taverna; magazzino + zona di mercato → merceria; chiesa → scuola, ospizio e cimitero; torre di guardia → caserma; telaio → sartoria; piazza → sala delle feste, aiuola e statua. Gli altri blueprint non hanno prerequisiti. Un acquisto rifiutato non costa nulla; il messaggio dice cosa manca.
- **Strada dei titoli sempre percorribile:** tutto ciò che il Re chiede per un titolo (e i prerequisiti di quegli edifici) è concesso entro il titolo precedente (controllato da `tests/albero.js`).
- **Salvataggi:** nessun cambio di formato (`SAVE_FMT` resta 1). Un blueprint già posseduto resta tuo anche se il suo prerequisito non lo è (salvataggi della v50); fuori dalla modalità storia (test) nessun prerequisito blocca.
- Il badge sul pulsante 🏛️ si accende solo per blueprint davvero acquistabili ora (titolo, prerequisiti e risorse).
- Dati: `Sim.BRANCHES`, `Sim.PROJ_NAMES`; ogni progetto ha `br` e, se serve, `req`; `projectState` aggiunge `need`, `br` e `req`.
- Test: nuovo `tests/albero.js` (39 controlli: struttura senza cicli, ordine degli acquisti, messaggi, titolo prima dei prerequisiti, salvataggi vecchi). Tutti gli altri test continuano a passare.
- Non verificato in un browser WebGL: aspetto dell'albero, linee di collegamento (calcolate dalle posizioni dei blocchi, provate solo con un DOM finto), scorrimento e tocco su telefono.

## v51 – 2026-11-28
Funzione nuova: tintoria (completa il punto 2 delle filiere: lino, canapa, corde, tessuti).
- **Coltura «tintorie»** (robbia e guado) fra le scelte della fattoria, accanto a grano, lino e canapa; i campi diventano rosati. I contadini portano le piante alla tintoria (senza tintoria raccolgono grano).
- **Tintoria** (sulla riva, 2 posti, 2 assi): 1 pianta + 1 pezza di tessuto del telaio (o della merceria) → 1 pezza tinta ogni 10 s. Scorta massima di piante 24.
- **Sarto:** con una pezza tinta cuce **3 abiti** invece di 2 (le pezze tinte hanno la precedenza).
- Salvataggi vecchi compatibili. Test: `tests/tintoria.js`.

## v50 – 2026-11-28
Funzione nuova: filiera del lino e della canapa (coltura nella fattoria, maceratoio, cordaio, corde).
- **Coltura per fattoria:** nel pannello della fattoria si sceglie Grano, Lino o Canapa (`b.crop`, salvata). Una fattoria a lino o canapa non dà grano alla famiglia; senza un maceratoio i contadini raccolgono comunque grano. I campi cambiano colore (blu lino, verde canapa).
- **Maceratoio** (sulla riva, 2 posti): i contadini portano gli steli, 1 stelo → 1 fibra ogni 8 s; scorta massima di steli 24.
- **Cordaio** (2 posti, 2 assi): 1 fibra di canapa → 3 corde ogni 9 s. Le corde vanno al magazzino (nuova merce, accettazione configurabile).
- **Telaio:** può lavorare anche la fibra di lino (1 fibra → 3 pezze di tessuto), senza ovile. La lana resta come prima.
- **Uso delle corde:** si vendono ai mercanti (Valmora 4, Porto Fiorito 7 denari) e rinforzano le riparazioni degli edifici (+50%, 1 corda per riparazione, non per le case).
- Salvataggi vecchi compatibili (fattorie senza coltura = grano, magazzini accettano le corde).
- Test: `tests/filiera-lino.js`.

## v49 – 2026-11-28
Funzione nuova: i cittadini guidano il giocatore per tutta la partita, e si può scegliere se farlo.
- **Scelta prima della partita:** nella schermata di lago/fiume, accanto alla difficoltà, «Consigli dei cittadini: sì» oppure «No, decido io». In partita il tasto 💬 nel pannello del titolo li accende e spegne; la scelta si salva con la partita.
- **Guida sempre presente:** per ogni titolo (8) c'è una frase. Ordine: allarmi (guerra, predoni) → consigli urgenti (fame, legna scarsa, epidemia, troppi malati senza ospizio, scontenti, legno o pietra finiti con cantieri in attesa, case piene, disoccupati, posti di lavoro vuoti, edifici logori senza attrezzi o senza fabbro, magazzino pieno, denari da spendere in rotte) → passi del titolo → nuovi progetti acquistabili → consigli a rotazione per titolo (cambiano ogni due giorni, con una frase di stagione).
- **Consigli spenti:** il pannello non dà suggerimenti; restano gli allarmi di guerra e predoni e i requisiti del Re (sono la regola del gioco, non un suggerimento). Le pergamene del messo restano sempre.
- Test: nuovo `tests/guida.js` (77 controlli: frase a ogni titolo e giorno, rotazione, consigli urgenti, consigli spenti con allarme di guerra).
- Non verificato in un browser WebGL: aspetto del tasto 💬 e della scelta nella schermata iniziale.

## v48 – 2026-11-28
Funzione nuova: la storia guida il giocatore (niente più livelli con obiettivi). Titoli del Re, progetti da comprare, predoni e guerra.
- **Niente più livelli.** Il pannello degli obiettivi è sostituito da una **guida narrata**: gli abitanti dicono cosa serve ("Servono legno e pietra… indicaci dove costruire il taglialegna"; poi la cava, il quartiere residenziale, ecc.). Sotto, in piccolo, "Il Re concederà il titolo di X quando:" con i requisiti e i conteggi. Su telefono il pannello si ripiega ma la frase della guida resta visibile.
- **Apertura:** dopo la scelta di lago o fiume compare una pergamena a voce degli abitanti: sono arrivati, hanno scelto te come guida, servono legno e pietra, poi indica dove costruire le case.
- **Titoli del Re** (8): Accampamento, Casale, Villaggio, Borgo, Borgo fortificato, Terra murata, Città, Capitale del Regno. Si ottengono con condizioni di stato (abitanti, edifici, assalti respinti, rotte aperte), non col tempo. A ogni titolo arriva **il messo del Re** con una pergamena (il gioco va in pausa) che annuncia il nuovo titolo e i progetti concessi.
- **Progetti del Re** (pulsante 🏛️, pergamena con i progetti per titolo): all'inizio sono disponibili solo quartiere residenziale, taglialegna, cava e strade; tutto il resto (pozzo, mercato, magazzino, chiesa, zone agricola/forestale/pascolo, botteghe, miniera, scuola, ospizio, locanda, merceria, telai, sala delle feste, piazza, decorazioni, torre e caserma) è un progetto da **comprare**. Si paga con risorse (legno, pietra) e, dal titolo di Terra murata, anche con **denari** (telai, sala delle feste, piazza, decorazioni). I progetti non scelti restano sempre acquistabili. La palette degli strumenti mostra solo ciò che si possiede (le categorie vuote spariscono); il cimitero (bottone della chiesa) è un progetto del Borgo.
- **Predoni** (dal titolo di Borgo): ogni 1,6-3 giorni una banda (2-6 uomini, secondo il titolo) arriva da un lato della mappa verso un magazzino, un granaio o una merceria, ruba legno, pietra e denari e fugge. Si ferma se almeno metà muore. Non uccidono abitanti né distruggono edifici.
- **Difesa:** nuova **Torre di guardia** (entro 24 celle tira 6 colpi al secondo al nemico più vicino; freccia visibile) e nuova **Caserma** (quando ci sono nemici manda fino a 3 soldati incontro a loro, uno ogni 5 s; finita la minaccia rientrano). Nessun addetto: non occupano abitanti.
- **Guerra del Re:** con il titolo di Città e abbastanza forza (110 abitanti, 3 case signorili, 3 rotte aperte) il Re dichiara guerra; tra 3 giorni arriva il suo esercito (10 uomini) e punta al centro del borgo. Se lo tiene abbastanza a lungo (assedio) il borgo perde il 40% di legno, pietra, ferro, assi e attrezzi e metà dei denari e il Re torna dopo 2 giorni (ondata più grande, +2). Se l'esercito è annientato, il giocatore diventa Re e il titolo è **Capitale del Regno** (pergamena finale). Durante la guerra i predoni non arrivano.
- **Salvataggi:** titolo, progetti, pergamene in attesa, predoni e guerra entrano nel salvataggio (stessi campi di `S`; `SAVE_FMT` resta 1). Un salvataggio della v47 si carica con il titolo che il borgo merita già e tutti i progetti dei titoli raggiunti e degli edifici già costruiti, senza pergamene e con i predoni rinviati di 3 giorni.
- **Modalità storia:** `Sim.init(seme,mode,difficoltà,{story:true})` (lo fa `begin()`); senza l'opzione (test) tutto è disponibile e non arrivano né messi né nemici, quindi i test esistenti non cambiano.
- Test: nuovo `tests/regno.js` (40 controlli: progetti e acquisti, titoli, predoni con e senza torri, caserma, guerra vinta e persa, salvataggi e salvataggi vecchi). `tests/save-render.js` adattato al titolo al posto del livello. Tutti i test passano.
- **Numeri di gioco da provare** (stima da simulazione con difese vicine al centro, nessuna partita vera): una torre non basta contro una banda del Borgo, due sì; contro l'esercito del Re bastano 3 torri e 1 caserma, 2 torri da sole perdono. Soglie dei titoli e prezzi dei progetti sono una prima ipotesi, da bilanciare giocando.
- Non verificato in un browser WebGL: pergamene, pannello Progetti, guida, modelli 3D di torre e caserma, truppe con barra della vita e frecce delle torri.

## v47 – 2026-11-28
Funzione nuova: manutenzione degli edifici con gli attrezzi del fabbro, secondo il livello di difficoltà scelto all'inizio.
- **Difficoltà (Facile, Normale, Difficile)** si sceglie nella schermata iniziale, prima di lago/fiume, e si salva con la partita (`S.diff`). I vecchi salvataggi ripartono in Facile.
- **Condizione 0-100** per ogni edificio finito (esclusi piazza, pozzo, fiori, statua, cimitero, banco, centro). Cala col tempo: 1,5 / 3 / 5 punti al giorno (Facile / Normale / Difficile).
- **Effetti:** sotto 60 si lavora all'85%, sotto 30 al 60%; a zero Facile lavora a metà ritmo, Normale al 15%, Difficile si ferma e l'edificio **crolla** (senza rimborso). Solo a Difficile crolla qualcosa.
- **Riparazione:** muratori e abitanti senza lavoro portano 1 attrezzo dal magazzino all'edificio più logoro (sotto 70) e lo riparano in 8 s (+30, i muratori +45). Le case usano gli attrezzi che hanno in dispensa. Senza attrezzi non si ripara: il fabbro diventa indispensabile.
- **Interfaccia:** riga «condizione» nel pannello dell'edificio, avviso quando un edificio è in rovina (sotto 25), nel pannello del villaggio edifici logori / riparazioni / difficoltà.
- Test: `tests/manutenzione.js`.

## v46 – 2026-11-27
Funzione nuova: regole dei cantieri (un costruttore alla volta finché mancano i materiali, costruzione che avanza con i materiali, il costruttore va a prenderli).
- **Un solo costruttore per cantiere finché mancano materiali.** Con tutti i materiali presenti si possono aggiungere fino a 3 costruttori, come prima. Il primo che arriva a un cantiere con materiali da usare ne diventa il costruttore.
- **La costruzione avanza man mano che arrivano i materiali:** l'avanzamento non supera mai la quota di materiali consegnati sul totale (legno, pietra e assi), e il cantiere si completa solo quando c'è tutto. Prima non si cominciava finché non era arrivato tutto.
- **Il costruttore va lui al magazzino:** quando ha usato i materiali presenti, prende un carico per il suo cantiere (a mani vuote al magazzino, poi col carico fino al cantiere) e torna a costruire. Se in magazzino non c'è nulla e nulla è in arrivo, dopo 8 s lascia il posto e riprende quando c'è materiale. Il viaggio conta come presenza sul cantiere, quindi nessun altro prende il suo posto.
- **Gli altri portano il materiale ai cantieri senza costruttore:** chi non costruisce (magazzinieri, aiutanti, adulti senza lavoro) serve prima i cantieri che non hanno ancora un costruttore, poi quelli che ne hanno già uno. Con più cantieri aperti: uno costruisce, gli altri portano il materiale agli altri cantieri, e chi porta il primo carico a un cantiere ne diventa il costruttore.
- Scheda dell'abitante: "Va al cantiere", "Costruisce", "Aspetta i materiali al cantiere", "Va al magazzino a prendere le assi/il legno/la pietra per il suo cantiere".
- Correzione ai carichi della v34: dopo la v35 le assi sono un materiale a parte, quindi il legno portato al cantiere è un **tronco** sulla spalla e il **fascio di assi** si vede solo per le assi vere.
- Test: nuovo `tests/cantieri.js` (massimo 1 costruttore su cantiere incompleto e 3 su completo, avanzamento mai oltre i materiali, viaggi del costruttore al magazzino, priorità ai cantieri senza costruttore, più cantieri completati); fallisce sul sim della v36. `tests/carichi.js` aggiornato. Tutti i test restano verdi, compresi `population` e `legna`.
- Effetto misurato su una partita di prova (seme fisso, quindi solo un'indicazione): dopo 12 giorni 85 abitanti e 19 case contro 71 e 17 della v36.1, e nel test di 10 giorni con 4 cantieri insieme 17-18 edifici completati contro 16. Il villaggio cresce più in fretta, quindi `tests/workshops.js` impiega circa il 30% in più (più abitanti da far camminare: nelle stesse condizioni 377 s contro 288 s); a parità di giorni simulati il costo per passo è circa il 10% più alto. Grafica non provata in un browser WebGL.
- Nota su `tests/workshops.js`: con queste regole il villaggio cresce circa il 7% di più (a parità di seme, 270 e 284 abitanti contro 252 e 266 al giorno 106) e le famiglie consumano più tessuto: la sartoria cuce meno (14 e 8 cicli contro 19 e 10 con seme fisso). In due esecuzioni non fissate sulla base v42.1 il controllo "la sartoria ha cucito" è fallito (0 cicli) mentre il telaio lavorava; con semi fissi non è successo, quindi è un caso limite sensibile al caso, non un blocco, ma è da tenere d'occhio. Tutti gli altri test restano verdi (`cantieri` ora è deterministico su 3 semi).

## v45.1 – 2026-11-27
Correzione: chi lavora al giardino della legna va davvero nel bosco a raccoglierla.
- **Problema (dalla v23):** il giardino della legna produceva da solo, quindi i familiari addetti restavano tutto il tempo in casa a "curare" un giardino che non serviva a nulla.
- **Ora:** la casa con il giardino della legna non produce legna in giardino. Chi se ne occupa (`duty`) esce di casa e va a raccogliere la legna nel bosco (prima nel folto, entro 64 celle, poi anche un albero isolato) e torna con un fascio da 3. Gli aiutanti che passano in un giardino della legna non la producono più "per magia". Le altre case continuano a comprarla al mercato.
- **Scorta:** la legna è il prodotto di queste case, quindi ne tengono fino a 24 (32 con l'editto "obbligo di legna"); le altre case restano a 12 (20 con l'editto). Quando la scorta è a meno di 2 pezzi dal limite gli addetti non vanno al bosco e restano a casa.
- **Prestazioni:** l'albero scelto è sempre lo stesso per una casa, quindi lo si ricorda; se non c'è un bosco raggiungibile (o il percorso fallisce) si riprova solo dopo 20-40 s. Senza questo il test `workshops` passava da 300 s a oltre 500 s.
- Testi: il ruolo dice "Va nel bosco a raccogliere la legna", "Raccoglie legna da ardere", "Porta la legna a casa"; il pannello casa e l'editto sono aggiornati.
- **Misura** (3 mappe, semi 7, 21, 33, 3 annate): i familiari delle case della legna passano il 19-28% del tempo di lavoro nel bosco (prima 0%), con 61-97 viaggi all'annata; il resto è banco e baratto, giardino e pause quando la scorta è piena. Nessuna casa al freddo, nessuna affamata (`tests/legna.js`: felicità 92-95; legna totale in casa 89-173 secondo la partita, più di prima perché le case della legna ne tengono 24).
- Test: tutti passano. `tests/festa.js` ha dato un fallimento su 6 esecuzioni (nessuno in piazza durante la festa) prima della correzione di prestazioni, poi 7 su 7 verdi come sul remoto puro; potrebbe dipendere dal seme casuale della v42.
- Limiti: la raccolta non consuma alberi; con poca domanda di legna il tempo nel bosco scende. Grafica non verificata in un browser WebGL.

## v45 – 2026-11-27
Funzione nuova: passaggi tra lotti che diventano giardino; bordi diagonali al posto della scaletta.
- **Passaggi inutilizzati:** ogni cella di passaggio tra due lotti (a contatto con un altro lotto) che per un anno intero nessuno ha calpestato viene aggiunta al giardino accanto (fino a 3 celle per volta, tetto 36 celle, dentro la zona residenziale, solo se le porte restano raggiungibili). Il giorno-ultimo-passaggio di ogni cella non è salvato: dopo un caricamento l'anno riparte da quel momento.
- **Taglio diagonale:** quando il bordo del giardino è a scaletta (almeno due gradini da una cella) viene sostituito da un taglio a 45° che passa per gli angoli rientranti. La **staccionata** corre in linea retta lungo la diagonale (tratti dritti uniti in una sola asse) e il **terreno** del giardino è disegnato come poligono, quindi non a quadretti; le celle d'angolo tagliate spostano un po' i loro oggetti verso l'interno e non ospitano il blocco 3×3.
- `Sim.lotOutline(b)` calcola il contorno (usato da staccionata e terreno); la vecchia diagonale dei triangoli e `fenceCells` restano solo per le altre strutture (recinto dell'ovile).
- Test: `tests/lanes.js` (oltre un anno di partita: gli ampliamenti arrivano), `tests/lotti.js` (contorni chiusi, area = celle − mezza cella per angolo tagliato, 50 lati diagonali nella prova). Grafica non verificata in un browser WebGL.

## v44 – 2026-11-27
Funzione nuova: mercanti, denari e rotte commerciali con le 4 città vicine, tramite la Merceria.
- **Denari:** nuova valuta del paese (chip "Denari" in alto; cassa iniziale 80). Il paese vende e compra a denari dalle carovane; un clic sul chip, o sul tasto 💰, apre il **registro delle rotte** (pergamena). Anche il pannello della Merceria mostra i denari e rimanda al registro.
- **La Merceria è il punto di scambio:** nessun edificio nuovo. Serve una Merceria completata con un merciaio (come per i ritiri delle famiglie); senza Merceria, senza merciaio o in quarantena il commercio è fermo e il registro dice perché.
- **4 città, una per lato della mappa, rotte da sbloccare con i denari** (con una Merceria costruita): **Valmora** a ovest (60 denari: vende tessuto, abiti, pesce; compra legno, pietra, pane), **Rocca Alta** a nord (150: vende ferro, attrezzi, pietra; compra pane, carne, abiti, legno), **Porto Fiorito** a est (300: vende assi, pesce, tessuto; compra ferro, attrezzi, pietra, assi), **Campomaggio** a sud (500: vende pane, carne, attrezzi; compra tessuto, abiti, ferro, assi, pesce). Prezzi per pezzo, ±10% a ogni visita.
- **Carovane:** per ogni rotta aperta arriva una carovana (cavallo e carro) dal bordo della mappa circa ogni giorno e mezzo, di giorno e di sera, al massimo 3 insieme. Percorre i sentieri fino alla Merceria, vi resta 8 s e riparte. Se non trova la strada il registro lo segnala. Non contano tra i 5 viandanti della locanda (i mercanti della locanda, che pagano il pasto in merci, restano come prima).
- **Compravendita automatica** (due interruttori nel registro, accesi di default). Il merciaio **vende** solo le eccedenze: legno sopra 60, pietra 45, ferro 24, assi 18 dal magazzino; attrezzi, pane, tessuto e abiti (scaffali della Merceria più scorte dei magazzini) oltre 14/20/14/12 pezzi **più** il fabbisogno delle case; pesce e carne dal granaio oltre 25 più il fabbisogno. **Compra** solo ciò che manca: legno sotto 30, pietra 20, ferro 10, assi 10 (solo con una falegnameria) per il magazzino; attrezzi, pane, tessuto e abiti sugli scaffali della Merceria (sotto 8/10/6/6 e solo se le case ne hanno bisogno, poi li ritirano le famiglie come prima); pesce e carne consegnati alle case che ne hanno bisogno. Le soglie non si sovrappongono, quindi non si compra e vende lo stesso bene. Al massimo 6 pezzi per merce a visita; a ogni visita si spende al massimo metà della cassa, per poter risparmiare per le rotte.
- **Salvataggio (v40):** denari, rotte, interruttori e registro entrano nel salvataggio; i salvataggi precedenti si caricano con cassa iniziale e rotte chiuse. Le carovane in cammino si salvano come i viandanti.
- Grafica: il cavallo delle carovane ha dietro un carro; pannello della Merceria con denari e link al registro; nessun modello nuovo.
- Test: nuovo `tests/commercio.js` (simulazione: sblocco rotte, carovane verso la Merceria, vendita dagli scaffali e dal magazzino, acquisti sugli scaffali, soglie, interruttori, quarantena, merciaio assente, salvataggio e vecchi salvataggi, Merceria demolita) e `tests/commercio-render.js` (pannello, registro, carovane con DOM finto). Grafica e registro non verificati in un browser WebGL.
- Limiti: le rotte si aprono ma non si chiudono; i prezzi non dipendono da stagione o domanda; le merci vendute si prelevano in modo astratto, senza carico fisico visibile; i denari non servono ancora ad altro (le famiglie ritirano alla Merceria gratis, e tasse, stipendi e costi di costruzione sono lavori futuri).

## v43.1 – 2026-11-27
Ritocco: passaggio tra un lotto e l'altro.
- Tra due lotti (casa o giardino, anche ampliato) resta sempre **almeno una cella libera**, anche in diagonale: gli abitanti possono passare tra un lotto e l'altro. Prima l'ampliamento riempiva lo spazio fino al giardino del vicino e le staccionate si toccavano.
- Il giardino non cresce più "fino al vicino": si ferma una cella prima. Resta invariato l'ampliamento verso strade e sentieri.
- I carretti sono solo grafica (non hanno percorso proprio): il passaggio è percorribile da tutti gli abitanti; non c'è un divieto separato per i carretti.
- `tests/lotti.js`: nessuna cella di lotto a contatto con un altro lotto (nella prova 0). Grafica non verificata in un browser WebGL.

## v43 – 2026-11-27
Cambio di regole: placement organico delle case, ispirato ai villaggi medievali (analisi in `docs/insediamenti-medievali.md`).
- **Toft e croft:** la casa si appoggia a un sentiero/strada con la porta verso di esso; il giardino non ha più una forma preimpostata ma **cresce** dietro e ai lati della casa con fronte stretto (la casa sta sul fronte, il cortile davanti è piccolo), segue lo spazio libero tra sentieri, alberi, acqua e altri lotti, resta in un pezzo solo e tocca la casa.
- **Dentro la zona residenziale:** nessuna cella di giardino, neppure negli ampliamenti verso la strada, esce dalla zona residenziale.
- **Vicino ai sentieri:** il giardino preferisce le celle accanto ai sentieri e poi si allarga fino a raggiungerli (come in v40.1, ma ora sempre nella zona).
- **Aspetto:** lieve rotazione casuale delle case (±6°).
- Le forme predefinite (L, U, anello, triangolo) non vengono più usate; il codice resta per ora ma è inattivo.
- `tests/lotti.js`: giardini connessi e non rettangolari, almeno il 70% delle celle dietro/ai lati della casa (nella prova 94%), nessuna cella fuori zona, ingresso verso la strada. Grafica non verificata in un browser WebGL.

## v42.1 – 2026-11-27
Correzione: il giardino ampliato resta recintato.
- **Bug:** gli ampliamenti giornalieri (v39.1/v40.1) allargavano il giardino ma il modello 3D non veniva ricostruito: le celle nuove restavano senza staccionata e senza piante. Ora ogni ampliamento ricostruisce la casa (nuovo hook `regarden`): la staccionata ricalca il nuovo contorno e le celle nuove hanno orto/prato come le altre.
- `tests/lotti.js`: ogni ampliamento notifica la grafica. Grafica non verificata in un browser WebGL.

## v42 – 2026-11-27
Funzione nuova: mappe organiche, diverse a ogni partita.
- **Seme casuale:** ogni nuova partita genera una valle nuova (prima il seme era sempre 7 e lago, fiume, boschi, cave e ferro stavano negli stessi punti). Il numero della valle compare in un avviso all'inizio; aggiungendo `?seme=1234` all'indirizzo si rivede una mappa già giocata. Lo stesso seme dà sempre la stessa mappa.
- **Lago:** posizione, grandezza, orientamento e frastagliatura della riva cambiano; con il 40% di probabilità c'è anche uno stagno.
- **Fiume:** direzione qualsiasi (non solo da nord a sud), meandri a due onde con rumore, larghezza variabile lungo il corso, sempre due guadi in punti diversi.
- **Boschi, rocce e ferro:** soglia e scala del rumore variano (valli più fitte o più aperte); 4-6 macchie di bosco, 2-3 di roccia e 2-3 di ferro in posti diversi a ogni mappa, con almeno una macchia di bosco e una di roccia a portata di mano e il ferro a media distanza.
- **Sempre giocabile:** una mappa viene scartata e rigenerata (di norma servono 2-3 tentativi, in media circa 20 ms) se l'acqua è troppo vicina alla partenza (lago 11 celle, fiume 9), se ce n'è troppo o troppo poca, o se mancano legno, pietra o ferro raggiungibili. Entro 8 celle dal centro non ci sono mai alberi, sassi, ferro né acqua. Il centro cittadino e i tre primi abitanti restano al centro della mappa.
- Test: nuovo `tests/mappe.js` (40 semi per lago e per fiume: mappe tutte distinte, acqua che cambia posto, risorse e area di partenza, guadi, riproducibilità, simulazione che parte); gli altri test restano verdi, `tests/workshops.js` supera comunque i 4 minuti (lo faceva già prima). La grafica del terreno non è stata guardata in un browser WebGL: il terreno usa gli stessi dati di prima, ma conviene aprire qualche valle e controllare a occhio rive, guadi e macchie.
- Limiti: la scelta lago/fiume resta quella della storia (non ci sono ancora colline, ponti o mari); le mappe sono tutte 64×64 vecchi tile, la partenza è sempre al centro; non c'è ancora un modo per scegliere il seme dal menu, solo dall'indirizzo.

## v41 – 2026-11-27
Funzione nuova: la festa di paese, che si indice dalla piazza.
- **Indizione:** clic sulla piazza con fontana (completata) e pulsante "Indici la festa di paese" (servono almeno 6 abitanti). Si può annullare durante i preparativi (il legno raccolto torna al magazzino, il cibo no).
- **Preparativi:** durano 6 giorni di gioco, una stagione, cioè "un paio di settimane" con la settimana di gioco di 3 giorni (costante `FEST.prep`). In questo tempo il paese raccoglie gradualmente **8 legni** dal magazzino e **16 pezzi di cibo** dalle case che ne hanno più di 2 (la scorta di famiglia non si tocca). Se alla scadenza i preparativi sono sotto il 50% la festa slitta di un giorno, fino a 3 volte; poi si fa comunque, più modesta.
- **Festa:** comincia il giorno della scadenza dopopranzo (da f=0,54) e dura fino alla notte. Gli abitanti (anche chi lavora, bambini compresi) vanno in piazza e restano 20-50 s attorno alla piazza; ognuno partecipa una volta a festa. Chi abita entro 45 celle ha **+12 di felicità** durante la festa e **+8 per 2 giorni** dopo, in proporzione ai preparativi (q = 0..1): sale la felicità media, e quindi l'attrattiva e l'arrivo di nuovi abitanti.
- **Pausa:** dopo una festa non se ne può indire un'altra per 12 giorni (due stagioni).
- **Grafica:** durante i preparativi compaiono la catasta di legna, poi i pali con le ghirlande e i tavoli col cibo; durante la festa un falò. Pannello della piazza con giorni mancanti, legno/cibo raccolti e partecipanti.
- Test: nuovo `tests/festa.js` (indizione, annullamento, raccolta, festa, partecipanti, felicità, pausa); gli altri test restano verdi. Grafica verificata solo con DOM finto, non in un browser WebGL (posizione di tavoli, falò e ghirlande da tarare a occhio).
- **Salvataggio (v40):** la festa (preparativi, raccolta, partecipanti) si salva con la partita; al caricamento il numero progressivo delle feste viene ricalcolato (`festSeq`), così una festa nuova non viene saltata dagli abitanti. Provato in `tests/festa.js`.
- Limiti: legno e cibo si prelevano in modo astratto (senza trasporto fisico); la festa non ha ancora effetti su nascite o criminalità; più piazze hanno ciascuna la propria festa.

## v40.1 – 2026-11-27
Ritocco: il giardino nasce attaccato alla strada e la riempie fino in fondo.
- **Alla nascita:** appena posata la casa il giardino si allarga subito verso le strade vicine, riempiendo tutto lo spazio libero fino alla strada (varchi fino a 5 celle, in qualsiasi direzione, anche a gradini che seguono una strada diagonale).
- **Crescita:** il giardino riempie lo spazio fino alla strada anche oltre le 24 celle (fino a 36); la produzione conta al massimo 24 celle.
- **Più forme, meno rettangoli:** se la forma estratta non trova posto se ne provano altre due prima di ripiegare; il rettangolo semplice è più raro (10% invece di 20%).
- `tests/lotti.js`: al massimo il 30% dei lotti può avere un varco libero in linea retta fino a una strada (nella prova 4 su 24). Grafica non verificata in un browser WebGL.

## v40 – 2026-11-27
Funzione nuova: salvataggio e caricamento della partita.
- **Posti di salvataggio** nella memoria del browser: un salvataggio **automatico** (ogni minuto, quando la scheda va in secondo piano e quando la pagina si chiude) e tre **posti manuali**. Pulsante 💾 accanto ai comandi della mappa (o **Ctrl+S**, che salva nel posto 1); per ogni posto si vede data di gioco, abitanti, livello e quando è stato salvato, con Salva / Carica / Elimina e conferma prima di sovrascrivere o sostituire la partita in corso.
- **Schermata iniziale:** se esiste un salvataggio compare "Continua la partita" (carica il più recente) e "Salvataggi". Iniziare una nuova partita con un automatico già presente chiede conferma, perché lo sostituirebbe entro un minuto (i posti 1-3 non cambiano).
- **Esporta / Importa in un file `.json`:** per portare la partita su un altro dispositivo (telefono compreso) o tenerne una copia fuori dal browser.
- **Che cosa si salva:** tutta la simulazione (mappa con alberi, rocce, strade e sentieri, zone, edifici con le loro regole, abitanti con mestiere, bravura e famiglia, registro anagrafico, viandanti, scorte, editti, stagione e calendario) più livello e obiettivi, telecamera e velocità. Non si salvano i modelli 3D: si ricostruiscono dal caricamento.
- **Sicurezza:** un salvataggio rovinato, incompleto o creato da una versione più recente viene rifiutato con un messaggio e la partita in corso resta intatta (la validazione avviene prima di toccare lo stato). Se la memoria del browser è piena compare un avviso che suggerisce di eliminare un posto o esportare in un file.
- **Compatibilità futura:** il file porta `fmt` (formato, oggi 1) e la versione del gioco. Ogni versione nuova che aggiunge campi allo stato deve dare loro un valore di riserva in `Sim.importState`, così i salvataggi vecchi restano caricabili; `fmt` si incrementa solo se il formato diventa illeggibile alle versioni precedenti.
- Codice: `Sim.exportState()` / `Sim.importState(d)` in `src/sim.js` (griglie compresse a run + base64, resto JSON); interfaccia in `src/render.js` (blocco "salvataggi") e `src/head.html`.
- Test: `tests/save.js` (ciclo esporta → importa → riesporta identico byte per byte, nessun numero non finito, 15 giorni di simulazione dopo il caricamento, 12 salvataggi rovinati rifiutati con la partita intatta, hook della grafica) e `tests/save-render.js` (posti, Ctrl+S, automatico alla chiusura, memoria piena, esportazione, nessun errore nei fotogrammi dopo il caricamento). Gli altri test restano verdi.
- Limiti: interfaccia (dialogo, pulsanti, download e scelta del file) verificata solo con DOM finto, non in un browser vero: va provata aprendo il gioco, anche da telefono. Un salvataggio pesa circa 2 KB per abitante (≈170 KB a 100 abitanti): il browser concede ~5 MB per sito, quindi quattro posti bastano fino a borghi di qualche centinaio di abitanti, oltre conviene esportare in un file. Nel salvataggio non c'è un seme casuale: dopo il caricamento gli eventi casuali (nascite, malattie, arrivi) seguono strade diverse da quelle della partita originale.

## v39.1 – 2026-11-27
Ritocco: giardini generici (fissi) più belli, senza uova; ampliamento più lungo.
- **Niente uova nel giardino generico:** un giardino fisso è orto e fiori, mai galline (né animali); le celle aggiunte sono prato fiorito con cespugli e alberelli, non righe di orto.
- **Più bellezza:** ogni giardino fisso aggiunge attrattiva alla zona (0,3 + 0,05 per cella oltre le 9, raggio 6 + celle/4): più è grande, più abbellisce.
- **Ampliamento fino alla strada:** il giardino raggiunge la strada anche con un varco fino a 3 celle (prima 2), crescendo da tutto il bordo; inoltre cresce piano piano ogni giorno (circa una volta su quattro), non solo al salto di livello.
- `tests/lotti.js`: i giardini fissi non hanno uova. Grafica non verificata in un browser WebGL.

## v39 – 2026-11-27
Ritocco (solo grafica): i carretti sono solo dei magazzinieri.
- Il carretto (pietre, tronchi, minerale) lo usano soltanto gli abitanti che lavorano in un Magazzino o nel centro cittadino (`isWhWorker` in `src/render.js`). Chi non lavora al magazzino (costruttori, aiutanti, cavatori, taglialegna) porta la pietra come sasso in braccio e il legno come tronco sulla spalla; il ferro resta un blocchetto. Le assi restano sulla spalla per tutti.
- Nessuna regola di gioco cambia. `tests/carichi.js` aggiornato: carretti solo con `wh=true`, nessun carretto agli altri, controllo anche in partita.
- Grafica non provata in un browser WebGL.

## v38 – 2026-11-27
Funzione nuova: la **Merceria**, il negozio dei prodotti lavorati.
- **Che cosa vende:** attrezzi (fucina), pane (forno), tessuto (telaio) e abiti (sartoria), cioè i prodotti degli edifici che non sono materie prime né prodotti dei giardini. Pesce e carne di pescatori e cacciatori restano consegne dirette alle case; il baratto dei banchi del mercato (prodotti dei giardini) non cambia.
- **Come funziona:** con un **merciaio** al lavoro, gli addetti delle botteghe portano la merce agli scaffali della merceria (fino a 40 pezzi per merce, a carichi da 6) invece di consegnarla alle case. Le famiglie entro 135 celle mandano un adulto a ritirare ciò che manca (commissione a piedi, 3 pezzi alla volta: attrezzi se ne hanno meno di 1, pane meno di 2, tessuto per le case con sartoria meno di 2, abiti dal livello 3 meno di 1). Il testo del ruolo dice "Compra pane alla merceria" e "Porta la merce alla merceria".
- **Sarto:** la sartoria prende il tessuto dai telai oppure dagli scaffali della merceria (se aperta).
- **Rete di sicurezza:** se la merceria non c'è, non ha addetti, è in quarantena o lo scaffale di quella merce è pieno, le botteghe consegnano alle case come nella v37: nessuna filiera si blocca. Chi vive a più di 135 celle dalla merceria non può ritirare; per loro valgono baratto al mercato e consegne dirette quando lo scaffale è pieno.
- **Costi e prezzo:** 10 legno, 6 pietra, 4 assi (senza falegnameria si pagano in legno); 2 posti (1 voluto); un po' piacevole (attrattiva +0,8 entro 18 celle). La merce si ritira gratis: il gioco non ha ancora una moneta, quindi "vendere" vuol dire per ora distribuire.
- Interfaccia: voce **Merceria** nel menu Botteghe, modello 3D (tettoia rossa, pezze di stoffa, insegna con rocchetto), pannello con addetti e scaffali.
- **Scorte:** la merce delle botteghe può arrivare agli scaffali anche dalle scorte di Magazzino e Granaio (v37), non solo da quella pronta in bottega.
- Test: `tests/merceria.js` (senza merceria, con merceria aperta, scaffale pieno, sarto che usa il tessuto degli scaffali, merceria chiusa); `tests/workshops-render.js` include la merceria; gli altri test restano verdi. Grafica non provata in un browser WebGL.
- Limiti: rese, scorte (40) e soglie di ritiro sono stime da tarare; la merce non ha prezzo né moneta; chi ritira fa una sola merce per viaggio; il merciaio non esce a consegnare, sta in bottega.

## v37.1 – 2026-11-27
Ritocco: movimento più sinuoso agli angoli.
- Agli angoli del percorso l'abitante taglia dolcemente la curva (raggio 0,6 celle, al massimo 0,3 celle fuori dal centro) invece di girare di scatto sul centro della cella; il corpo ruota gradualmente verso la direzione di marcia. L'ultima cella del percorso si raggiunge sempre esattamente.
- Misura (`tests/movimento.js`, 3 giorni): scatti di direzione oltre 1 rad da 217 a 84, rotazione massima per passo da 2,4 a 1,4 rad.
- `tests/smoke-render.js`: il DOM finto ora ha `querySelector`/`querySelectorAll` (rotto dalla v37). Grafica non provata in un browser WebGL: l'effetto visivo va guardato a occhio.

## v37 – 2026-11-27
Funzione nuova: Magazzino e Granaio con regole di accettazione e massimali configurabili.
- **Un totale di 1000 unità per edificio**, condiviso fra le merci accettate (prima: 80 per merce nel Magazzino, 60 di grano nel Granaio). Per ogni merce si decide se accettarla (casella) e con quale massimale (0-1000); i massimali sommati possono superare 1000, ma l'edificio non tiene mai più di 1000 in tutto.
- **Magazzino:** materiali da costruzione (legno, pietra, ferro, assi) e prodotti degli artigiani (attrezzi del fabbro, tessuto del tessitore, abiti del sarto). **Granaio:** cibo che non viene dai giardini (grano delle fattorie, farina, pane del forno, pesce e carne di pescatori e cacciatori). I prodotti dei giardini e delle botteghe dei giardini non vi entrano mai: depositano solo gli edifici veri.
- **Pannello:** selezionando un Magazzino o un Granaio completato compare "Cosa accettare" con una riga per merce (casella, quantità contenuta, massimale) e il totale occupato su 1000.
- **Flusso dei prodotti:** gli addetti di fucina, forno, telaio, sartoria, pescatore e cacciatore portano l'eccedenza (6 pezzi o più) al Magazzino/Granaio più vicino che accetta quella merce e ha posto; se nessuno la accetta resta nell'edificio e, a scorta piena, la produzione si ferma come prima. Gli stessi addetti consegnano alle case anche la merce in scorta (prima quella pronta in bottega).
- Il **centro cittadino** resta com'era (80 per materiale, non configurabile). Con un Magazzino spento per una merce, i produttori rispettano la capacità reale: scorte piene = gli addetti aiutano gli altri. La falegnameria produce assi solo se qualche edificio le accetta.
- HUD: legno e pietra mostrano la capacità effettiva (con 1000 per Magazzino il limite non è più 80). Il mucchio di tronchi e pietre del centro si scala su un massimo di 160 per restare leggibile.
- Test: `tests/storage.js` (regole base, accettazione per merce, massimali, totale condiviso, flusso degli artigiani acceso/spento); gli altri test restano verdi. Interfaccia non provata in un browser WebGL: il pannello usa il DOM e va guardato aprendo il gioco.
- Limiti: la suddivisione fra edifici è calcolata (le scorte restano un contatore per merce: il centro tiene ciò che non è stato trasferito, il resto si riempie per merce e per edificio in ordine di costruzione) e il prelievo dalle scorte per le consegne è astratto, non un trasporto dal magazzino; con i nuovi limiti da 1000 va ritarato il bilanciamento (taglialegna e cave si bloccano molto più tardi). La farina nel Granaio si aggiunge alla capacità dei mulini.

## v36.1 – 2026-11-27
Ritocco: nelle zone di Caccia e Pesca le bandiere sono sostituite da icone esplicative.
- Le bandiere arancioni e azzurre non ci sono più: al loro posto un'icona tonda sempre rivolta alla camera, **arco e freccia su fondo arancione = caccia**, **pesce su fondo azzurro = pesca**. Le celle colorate restano come prima (arancione boschi per la caccia, azzurro rive per la pesca).
- Testi aggiornati (messaggio del tasto zone 🏹 e suggerimento del pulsante). Nessun cambio di regole di gioco.
- Grafica verificata solo con test a DOM finto, non in un browser WebGL (dimensione e posizione delle icone da tarare a occhio).

## v36 – 2026-11-27
Funzione nuova: l'ovile nasce dentro la zona Pascolo, la zona crea un recinto e le pecore restano dentro.
- **Posa solo nel pascolo:** l'ovile (del giocatore o fondato da una famiglia) si può costruire solo con tutta l'impronta dentro una zona Pascolo; altrove la posa è rifiutata con il motivo ("L'ovile va costruito dentro una zona Pascolo: disegnala prima (tasto P)").
- **Recinto:** quando l'ovile è completato, la zona Pascolo contigua (impronta compresa, fino a 90 celle libere) diventa il suo recinto, con una staccionata che ne segue tutto il contorno e un varco davanti all'ingresso dell'ovile. Prima il pascolo era un insieme di celle sparse entro 9 celle dall'ovile, senza confini.
- **Pecore dentro:** nel recinto compaiono da 2 a 9 pecore (secondo il pascolo libero) che passeggiano di cella in cella solo tra le celle del recinto, mai fuori né sull'ovile. Il pastore porta le pecore a brucare in quelle celle e produce la lana come prima.
- Testi aggiornati (zona Pascolo, scheda e costo dell'ovile, messaggio quando il pascolo è finito: "allarga la zona Pascolo intorno all'ovile").
- Test: nuovo `tests/ovile.js` (posa rifiutata fuori dal pascolo, impronta e recinto contigui, 6000 passi di pecore senza uscite, pastore e lana). Gli altri test restano verdi. Recinto e pecore verificati solo con DOM finto, non in un browser WebGL.
- Limiti: il recinto è un confine visivo e fissato al completamento (se dopo si disegna altro pascolo accanto, non si allarga); i passanti non lo trattano come ostacolo. Se una strada o un ostacolo taglia il pascolo, il recinto comprende solo la parte contigua all'ovile.

## v35.1 – 2026-11-27
Ritocco: giardino triangolare con taglio diagonale.
- Il bordo del triangolo non è più a scaletta: la staccionata corre in linea retta a 45° da un angolo all'altro e taglia in diagonale le celle di bordo (le cellette di bordo spostano un po' i loro oggetti verso l'interno).
- Il blocco 3×3 di orto/animali/bottega non usa le celle tagliate; l'ampliamento non cresce oltre il taglio diagonale.
- `tests/lotti.js`: nei triangoli tutte le celle stanno dentro il taglio, che passa per almeno 4 celle ed è a 45°. Grafica non verificata in un browser WebGL.

## v35 – 2026-11-27
Funzione nuova: edifici lavorativi, assi di legno e ovile con pastori.
- **Assi di legno:** terzo materiale di cantiere (chip "Assi" in alto, costo con swatch giallo). La **Falegnameria** trasforma 1 legno in 2 assi ogni 6 s per falegname (scorta max 24; non consuma l'ultimo legno se il magazzino è sotto 10, salvo cantieri che aspettano assi). Servono a scuola, ospizio, chiesa, mulino, locanda, magazzino (e alle nuove botteghe, taverna e sala). **Senza falegnameria le assi si pagano in legno** (2 legni per asse), quindi nessun cantiere si blocca; il costo si fissa quando si piazza l'edificio.
- **Bottega del muratore:** i muratori portano i materiali ai cantieri e costruiscono il 60% più in fretta.
- **Botteghe vere, più produttive di quelle dei giardini** (ogni addetto lavora a cicli dentro l'edificio, la merce resta in magazzino e un addetto la porta alle case che ne hanno più bisogno entro 135 celle): **Fucina del fabbro** (1 ferro → 3 attrezzi ogni 10 s), **Forno del panettiere** (1 farina → 3 pane ogni 8 s), **Telaio del tessitore** (1 lana → 2 tessuto ogni 9 s), **Sartoria** (1 tessuto → 2 abiti ogni 10 s), **Capanna del pescatore** (2 pesci ogni 7 s; serve acqua vicina; non d'inverno col ghiaccio), **Capanna del cacciatore** (2 carne ogni 8 s; serve un bosco fitto; dimezzata d'inverno). La bottega di un giardino produce 1 pezzo ogni ~30 s: l'edificio rende da 3 a 7 volte tanto.
- **Ovile costruibile dal giocatore**, con pastori (prima nasceva solo dalle famiglie, senza addetti propri): il pastore porta le pecore al pascolo e produce la lana per il telaio. Servono celle di zona Pascolo libere intorno. Gli ovili fondati dalle famiglie restano serviti dai loro membri.
- **Taverna** (taverniere: +4 felicità entro 36 celle) e **Sala delle feste** (musicante: +6 entro 45 celle), solo se hanno addetti.
- **Effetti in casa:** con attrezzi in casa il giardino rende il 10% in più; dal livello 3 gli abiti danno +3 di felicità.
- Interfaccia: nuova categoria **Botteghe** nel menu; modelli 3D per ogni edificio; pannelli con addetti, merce pronta e motivo se non producono; il cantiere mostra le assi portate.
- Test: `tests/workshops.js` (simulazione: assi, muratori, fucina, forno, ovile+telaio+sartoria, pesca, caccia, taverna e sala) e `tests/workshops-render.js` (modelli e pannelli con DOM finto); gli altri test restano verdi. Grafica non provata in un browser WebGL.
- Limiti: le materie prime delle botteghe si prelevano in modo astratto (ferro e farina dalle scorte, lana dagli ovili entro 135 celle, tessuto dai telai) senza trasporto fisico; rese e scorte sono stime da tarare.

## v34.1 – 2026-11-27
Ritocco (solo grafica): sentieri curvi.
- I sentieri nati dal passaggio degli abitanti non si disegnano più come segmenti dritti a gradini tra celle: le celle in fila si ammorbidiscono (media coi vicini, due passate) e ogni tratto è una curva con tangente continua; capi e incroci restano fermi. Le diagonali ridondanti vengono ignorate.
- Valido per tutti e quattro i livelli. Le strade tracciate dal giocatore restano come prima. Nessuna regola di gioco cambia (`curveOn` in `src/render.js`).
- Provato su un percorso a gradini in un canvas reale (gradini → linea morbida, angolo arrotondato); nel gioco intero non provato in un browser WebGL.

## v34 – 2026-11-27
Funzione nuova (solo grafica e testi): carichi visibili per chi costruisce e per chi lavora al magazzino.
- **Chi costruisce va al magazzino a prendere i materiali:** la regola c'era già (magazzinieri, aiutanti e adulti senza lavoro vanno a mani vuote al magazzino, prelevano e portano il carico al cantiere); ora si vede. Nella scheda il ruolo dice "Va al magazzino a prendere il legno/la pietra per il cantiere" e poi "Porta il legno/la pietra al cantiere".
- **Carichi diversi:** il legno per un cantiere si porta come **assi** (fascio di tre tavole sulla spalla); il legno appena tagliato come **tronco** sulla spalla; la pietra per un cantiere e quella raccolta alla cava come **carretto di pietre**, spinto davanti con le ruote che girano; la pietra che il cavatore porta alla cava è un **sasso** in braccio; molto legno (3-4 pezzi) o il trasferimento tra magazzini va in un **carretto di tronchi**, il ferro in un **carretto di minerale**. Gli altri carichi (verdura, acqua, grano, legna da ardere ecc.) restano il blocchetto colorato di prima.
- **Stessa grafica per tutti:** il modello lo sceglie `loadKind()` dal carico e da ciò che l'abitante sta facendo, quindi magazzinieri e costruttori hanno gli stessi carichi. I pezzi nel carretto sono quelli raccolti (1-4); per cantiere e trasferimento il carretto è pieno.
- Nessuna regola di gioco cambia (`sim.js` cambia solo i testi di `roleText`). I modelli si creano alla prima volta che servono, per non appesantire chi non porta nulla.
- Nuovo test `tests/carichi.js`: tabella dei carichi e, su una partita di 6 giorni, controllo che sia i magazzinieri sia gli altri costruttori vadano al magazzino a mani vuote e portino al cantiere assi o carretto di pietre. Grafica non provata in un browser WebGL (i test di render usano un THREE finto): da guardare aprendo il gioco; misure e posizioni del carretto e delle assi sono stime da ritoccare a vista.

## v33 – 2026-11-27
Funzione nuova: lotti organici (casa + giardino non più rettangoli).
- **Forme del giardino:** a lato, a L, a ferro di cavallo, intorno alla casa (anello) o triangolare; la casa resta un rettangolo da 3×3 a 6×4. Il giardino iniziale ha 9-24 celle, forma specchiata/ruotata a caso.
- **Ingresso:** una cella libera accanto al lotto, di preferenza accanto alla casa e sulla/verso la strada già tracciata.
- **Ampliamento del giardino:** cresce da qualunque cella di bordo verso strada o vicini (fino a 3 celle), sempre entro 24 celle totali.
- **Produzione proporzionale alla grandezza:** il raccolto sale del 25% per ogni cella oltre le 9 (giardino da 24 celle = 4,75× uno da 9).
- **Grafica:** il blocco 3×3 (o 2×2 in scala, o 1 cella) più centrale regge orto/animali/bottega, le altre celle sono come gli ampliamenti; la staccionata ricalca la forma, si interrompe lungo la casa e davanti al cancello. Pannello: forma e celle del giardino.
- Test: `tests/lotti.js` riscritto (connessione, porta adiacente, 9-24 celle, varietà di forme, ingresso verso la strada). Grafica non verificata in un browser WebGL.

## v32 – 2026-11-27
Funzione nuova: bravura nei mestieri.
- Chi lavora in un edificio prende quel mestiere (come prima) e ne accumula **esperienza**: un livello ogni 1800 s di lavoro (circa 1,2 per annata), da Apprendista (0) a Maestro (4). Chi eredita il mestiere di famiglia parte da Praticante (1).
- Ogni livello dà **+12% di resa** nel proprio mestiere (taglio, cava, aratura, pascolo, piantagione, mulino); il maestro della scuola istruisce più in fretta.
- **Preferenza nei posti:** nell'assegnazione dei lavori chi è bravo in un mestiere è più portato a riprenderlo (bonus per livello) e meno propenso ad accettarne un altro; gli altri abitanti, di conseguenza, vengono scelti meno per quell'edificio finché c'è uno specialista libero. La bravura si conserva se si cambia mestiere.
- Scheda: sezione "Bravura" con livello e avanzamento; registro: "Diventa esperto/provetto/maestro...". Pannello Abitanti: bravura media e numero di maestri.
- Misura (`tests/population.js`, 4 annate): bravura media 0,9 dopo 2 annate e 1,3-1,4 dopo 3-4 (il ricambio generazionale la tiene bassa), nessun maestro in quella prova. Limiti: la preferenza agisce solo quando un posto si libera (nessuno viene spostato di mestiere in corso d'opera); l'infermeria e la locanda non hanno ancora un bonus di resa. Grafica non provata in un browser WebGL.

## v31.1 – 2026-11-27
Ritocco: mercato più affollato, banchi più piccoli.
- **Banchi 2×2 celle** (prima 3×3): il modello 3D è rimpicciolito (86%) e ora è chiaramente più piccolo di una casa.
- **Mercato più fitto:** i banchi si posano cella per cella (prima su una griglia a passo 2) e vicino al centro del mercato, con poca casualità: nella prova (`tests/mercato.js`, 40 giorni, 26 banchi) sono affiancati, senza spazio vuoto tra l'uno e l'altro. Restano posati solo dove c'è un accesso raggiungibile e senza bloccare l'ingresso di una casa.
- Nuovo test `tests/mercato.js` (tutti 2×2, nessuna cella occupata due volte, distanza media dal banco più vicino). `tests/legna.js` e gli altri test veloci invariati. Grafica non provata in un browser WebGL.

## v31 – 2026-11-27
Cambio di regole: vicinanza tra casa, lavoro e servizi.
- **Scontento da pendolarismo:** chi lavora a più di 30 celle da casa perde felicità (0,4 per cella oltre la soglia, al massimo 25).
- **Traslochi più comodi:** chi cerca casa (giovani adulti che escono dalla famiglia, nuovi arrivati) preferisce le case vicine al lavoro (o ai posti di lavoro liberi), al pozzo e alla chiesa (dal livello 2). Un adulto non capofamiglia che lavora lontano, o vive senza pozzo o chiesa vicini, può trasferirsi in una casa con posto libero più comoda (vantaggio minimo 2,5 punti, pausa di 4 giorni).
- Pannello Abitanti: "Casa e lavoro" (distanza media, quanti lavorano lontano). Scheda: distanza casa-lavoro con avviso.
- Misura (`tests/population.js`, 4 annate, stessa mappa con e senza traslochi): distanza media a fine prova 27 contro 30 celle; l'effetto dei traslochi è modesto perché poche case hanno posto libero. L'effetto principale è lo scontento. Grafica non provata in un browser WebGL.

## v30 – 2026-11-27
Cambio di regole: il CAP degli abitanti dipende dall'attrattiva.
- **CAP = posti delle case + bonus di attrattiva.** Attrattiva A = (felicità media/100) ÷ (1 + adulti senza lavoro/10): direttamente proporzionale alla felicità, inversamente al numero di adulti non impiegati (sani, né in un mestiere né in servizio). Bonus = A × 0,3 × posti delle case.
- Se i posti delle case sono finiti, i nuovi arrivati per attrattiva si sistemano in case già occupate, fino a +2 oltre il limite (sovraffollamento: meno spazio nella felicità, più malattie).
- Pannello Abitanti: "Posti nelle case", "Bonus di attrattiva", "Adulti senza lavoro", "Attrattiva"; `Abitanti x/y` usa il CAP totale.
- Misura (`tests/population.js`, 4 annate): bonus di soli 2-6 posti perché in quella mappa restano molti adulti senza lavoro (36-98): dare lavoro alza l'attrattiva. Le costanti `ATT_U` e `ATT_K` sono da tarare. Grafica non provata in un browser WebGL.

## v29 – 2026-11-27
Funzione nuova: case e giardini di dimensioni diverse; l'ingresso guarda la strada.
- **Case** da 3×3 fino a 6×4 celle (anche ruotate, quindi 4×6): le più piccole sono le più frequenti. Il modello 3D si allunga su un lato; se la lunghezza è 5 o 6 si affiancano due moduli (casa a schiera).
- **Giardini** che nascono da 3×3 a 4×4 e, salendo di livello, si allargano verso la strada fino a un massimo di **4×6 (24 celle)**. Il giardino con le piante, la bottega o la legna sta nell'angolo; le altre celle hanno lo stesso aspetto degli ampliamenti, e la staccionata le racchiude tutte.
- Casa e giardino sono due rettangoli affiancati e occupano solo le loro celle (prima un unico blocco 3×3 + 3×3).
- **Ingresso verso la strada:** se accanto alla casa (a due celle dal lato) c'è una strada o un sentiero, la porta si apre su quel lato, e il punto di costruzione viene preferito se la porta può guardare una strada. Con più lati vince quello con più strada.
- Pannello casa: mostra la dimensione della casa e il numero di celle del giardino (massimo 24).
- Test: `tests/lotti.js` (dimensioni nei limiti, nessuna cella occupata due volte, porta accanto alla casa, ingresso verso la strada nell'80% dei casi con una strada accanto: nella prova 16 su 17; l'unico caso contrario aveva la cella di porta sul lato della strada già occupata). Grafica verificata solo con DOM finto, non in un browser WebGL.

## v28 – 2026-11-27
Funzione nuova (solo interfaccia): **pannello dettagli Abitanti e Felicità**.
- Cliccando il chip **Abitanti** o il chip **Felicità** del cruscotto (anche da tastiera, Invio o Spazio) si apre una pergamena con due schede, che si aggiorna mentre il gioco gira. Si chiude con Chiudi, Esc o un clic fuori; se è aperta anche la scheda di un abitante, Esc chiude prima quella.
- **Abitanti:** totali su posti, bambini, adulti, istruiti, malati (☣ in epidemia), occupati; ripartizione per età, per mestiere e per livello di casa; nascite, viandanti diventati abitanti, partenze per infelicità, morti in tutto e per causa, trasferimenti tra case; elenco di tutti gli abitanti per famiglia con età, mestiere e felicità (clic sul nome = scheda abitante).
- **Felicità:** media, scontenti, malati, brontoloni e litigiosi; distribuzione in cinque fasce; media dei quattro bisogni delle case (cibo, casa, acqua, chiesa) con barre; quante case hanno ciascun problema (cibo, acqua, freddo, legna, rumore, sovraffollamento, chiesa lontana); un suggerimento sul bisogno più debole; i dieci più scontenti con il motivo.
- Nessuna regola di gioco cambia (`sim.js` invariato). Nuovo test `tests/pop-panel.js` (due schede su una partita vera: contenuto, lista completa, nomi resi innocui, aggiornamento e chiusura). Grafica verificata solo con DOM finto, non in un browser WebGL.

## v27 – 2026-11-27
Funzione nuova: botteghe del giardino ben visibili e aperte anche in un secondo momento.
- **Grafica:** il giardino che diventa bottega ha ora un piccolo laboratorio riconoscibile, con insegna colorata: **fabbro** (tettoia, fucina con fuoco, incudine su ceppo, martello, insegna ruggine), **panettiere** (forno a cupola con fuoco e camino, tavolo con pagnotte, insegna dorata), **tessitore** (telaio con tessuti colorati, balle di lana, insegna blu), **sarto** (tenda a strisce rosse e crema, manichino, rotoli di stoffa, insegna rossa). L'orto perde una fila per fare posto; pecore e galline si spostano.
- **Regole:** un giardino normale (non fisso, non della legna) può diventare bottega **anche dopo**, ogni giorno con probabilità 25%, appena la casa ha il livello e compare la filiera: fabbro dal livello 3 con una miniera, tessitore dal livello 3 con un ovile, sarto dal livello 4 se c'è un tessitore, panettiere dal livello 4 con un mulino. Prima la scelta avveniva solo nel momento del miglioramento.
- Pannello casa: indica il mestiere (fabbro, panettiere, tessitore, sarto) e, per chi non è ancora bottega, da quale livello e con quale filiera potrà diventarlo.
- Test: `tests/shops.js` (nessuna bottega prima del livello giusto né nei giardini fissi o della legna; dopo miniera, ovile e mulino compaiono fabbri, tessitori, sarti e panettieri). Grafica verificata solo con DOM finto, non in un browser WebGL.

## v26 – 2026-11-27
Funzione nuova: istruzione utile, chiesa nella giornata, giorno più lungo.
- **Istruzione:** chi sa leggere e scrivere lavora il 25% meglio (raccolta, giardino) e consuma meno cibo (25% dei pasti non toglie nulla dalla scorta). La scheda lo dice.
- **Chiesa nella giornata:** dal livello 2 (non più dal 4) ogni abitante va in chiesa una volta al giorno la sera, dopo il pozzo (dal livello 3). Chi ha pregato negli ultimi 2 giorni ha +6 di felicità.
- **Giorno più lungo:** `DAY` passa da 100 a 150 s, per dare tempo a scuola, pozzo, chiesa e cammino. Invecchiamento (`AGEY` 360 s per anno di vita, annata = 3600 s = 10 anni) e durata delle malattie seguono il giorno; produzione dei giardini, rischi di morte, malattie, contagio e immigrazione sono riportati ai ritmi per giorno di prima (`TK`). Le stagioni durano quindi 900 s a velocità 1.
- Test: `population.js` e `legna.js` usano `Sim.YEARL`. Confronto 4 annate, stessa mappa: popolazione finale 209 → 207, morti 84 → 80 (di fame 42 → 27), felicità media 68 → 78, partenze 13 → 4. Grafica non provata in un browser WebGL.

## v25 – 2026-11-27
Funzione nuova: **livello 5 (Palazzo)**. La qualità della zona decide il salto dal livello 4 al 5.
- Una Casa signorile (livello 4) diventa **Palazzo** (livello 5) solo se la zona ha qualità **ottima**: attrattiva 3 o più (la scritta "Ottima" del pannello). Restano richiesti, come sempre, i requisiti dei livelli precedenti (cibo, acqua, legna, chiesa, scuola vicina). Chiese, pozzi, piazze, statue e aiuole alzano la qualità; cave, miniere e taglialegna la abbassano.
- Palazzo: 7 abitanti, costo di miglioramento legno 8 e pietra 14, due modelli 3D (torri d'angolo con cono di ardesia e mastio; oppure ali con salone centrale e torrette).
- Cibo: per i livelli 3 e 4 servono 3 tipi di cibo (non 4): il numero cresce fino a 3.
- Pannello casa: nuovo indicatore "Zona" dal livello 4 e requisito nell'elenco "Per migliorare". Obiettivi dei livelli: le case di livello 5 contano anche per quelle di livello 2 e per le "due case signorili".
- Test: `tests/tier.js` verifica anche che nessuna casa passi al livello 5 senza qualità di zona (mappa lago, seme 7, 30 giorni con pozzo, chiesa, scuola, piazza: le case a livello 4 restano sotto 3 di attrattiva, quelle a livello 5 sono tutte sopra 3,6). Grafica verificata solo con DOM finto, non in un browser WebGL.

## v24 – 2026-11-27
Cambio di regole: requisiti per far salire di livello le case (cumulativi: ogni livello richiede anche quelli precedenti).
- **Capanna → Casa (livello 1):** almeno 1 tipo di cibo, acqua (pozzo entro 30 celle) e scorta di legna da ardere.
- **Casa → due piani (livello 2):** in più la chiesa vicina (54 celle) e 2 tipi di cibo.
- **Due piani → signorile (livello 3):** in più una scuola vicina (45 celle, nuova costante `SCHOOL_R`) e 3 tipi di cibo.
- Non bloccano più la salita: quiete della zona, attrezzo di ferro e caldo d'inverno (la legna resta richiesta). Il costo in materiali resta.
- Pannello casa: elenco "Per migliorare" e indicatori (Cibo con il numero di tipi, Scuola dal livello 3) aggiornati; suggerimenti di chiesa e scuola aggiornati.
- Grafica: quando il giardino si amplia, la staccionata segue il contorno di tutto il giardino (base + ampliamenti) e non resta più chiusa sul quadrato originale; le celle aggiunte hanno lo stesso aspetto del giardino base (orto a file, fiori nei giardini fissi), senza piastra di terra.
- Test: `tests/tier.js` (nessun salto senza i requisiti; senza scuola nessuna casa supera il livello 3). Grafica verificata solo con DOM finto e con un controllo geometrico della staccionata, non in un browser WebGL.

## v23 – 2026-11-27
Funzione nuova: la legna da ardere è una specializzazione del giardino. Sostituisce la "legnaia in giardino" della v22.1.
- Ogni giardino ha **una sola coltura**: orto, galline, allevamento oppure **legna da ardere**. Il giardino della legna non produce ortaggi né uova, e non diventa mai allevamento né bottega.
- Circa il 12% delle case (una ogni 8) ha il giardino della legna. Compare solo se esiste una zona mercato, dopo le prime due case, che coltivano cibo: la famiglia vive di baratto e parte con una piccola scorta di ortaggi. Prima era circa il 30%, ma con una sola merce che serve poco i giardini della legna restavano senza cibo.
- La legna la produce il giardino (come le altre colture): non c'è più la commissione verso gli alberi. Chi non ha il giardino della legna la compra al mercato. Pesca e caccia restano attività secondarie, indipendenti dal giardino, e la casa senza specializzazione ha attività secondaria "nessuna".
- **Cucina tutto l'anno**: fuori dall'inverno ogni casa brucia 1 legna ogni 2 giorni (d'inverno 1 al giorno come prima, per il caldo). Le case comprano legna al mercato in tutte le stagioni. Serve a dare ai giardini della legna una domanda che li sfami.
- Editto "obbligo di legna": ora raddoppia la scorta di legna voluta da ogni famiglia (che la compra al mercato); i giardini della legna ne accumulano fino a 20. Non fa più raccogliere nessuno.
- Grafica: il giardino della legna ha catasta con tettoia, ceppo con ascia, tronchi sparsi e alberelli al posto di orto o galline (anche nelle celle di ampliamento); il pannello casa riporta "legna da ardere" come giardino. Tolta la legnaia aggiunta in v22.1.
- Misura (`tests/legna.js`, mappa lago, seme 7, 3 annate): 4 case su 27 con il giardino della legna, di cui al massimo 1 affamata; felicità media 88-89 (prima della modifica 94-95); legna totale 50-117 (prima circa 270-312); nessuna casa al freddo. Parte grafica/UI verificata solo con DOM finto, non in un browser WebGL.
- Note: nella prima annata molte case sono sotto la scorta di legna voluta (la flag "Legna" è spesso spenta); la felicità media resta qualche punto sotto la v22.1.

## v22.1 – 2026-11-27
Ritocco grafico (nessuna regola di gioco cambia).
- **Giardino fisso** (il ~35% di giardini che non diventano allevamento né bottega): staccionata chiara, bordo di fiori e un alberello da frutta, così si riconosce dall'alto. Il pannello casa dice "giardino fisso".
- **Casa col giardino della legna**: legnaia con tettoia e ceppo con ascia dentro il giardino (l'orto perde una fila per fare posto). Il pannello casa riporta "legnaia in giardino".
- Nessun guadagno dalla vendita della legna: resta baratto.

## v22 – 2026-11-27
Funzione nuova: felicità degli abitanti e tratti negativi.
- La **felicità** (ex "benessere") di ogni casa dipende ora da quattro bisogni: cibo (30), casa (25: caldo, legna, quiete, spazio), acqua (25) e chiesa (20, **solo dal livello 2**; ai livelli bassi il punteggio si calcola sugli altri tre). Il pannello casa e la scheda mostrano il dettaglio dei bisogni.
- Felicità per abitante: quella della casa, meno 15 se malato, meno il carattere. HUD: "Felicità" con media e numero di tristi.
- Conseguenze: sotto 35 si lavora all'80%; sotto 25 per un giorno e mezzo l'abitante **lascia il paese** (mai sotto gli 8 abitanti; ruolo e lavoro passano come alla morte).
- **Tratti negativi** (circa 35% degli abitanti, ereditabili dai genitori al 35%): Pigro (lavoro 60%), Cagionevole (malattie ×2), Brontolone (−18 felicità), Litigioso (−6 e abbassa la felicità dei familiari). Compaiono nella scheda e nel registro.
- Test: `tests/population.js` stampa felicità media, tristi, partenze e tratti.

## v21.3 – 2026-11-27
- Costruzione in parallelo: un cantiere con tutti i materiali ottiene subito almeno un costruttore, mentre gli altri abitanti continuano a portare materiali agli altri cantieri (prima si portava tutto e solo dopo si costruiva). Prova con 6 edifici: primo cantiere avviato dopo 28 s invece di 509 s, 6 edifici finiti entro 600 s invece di 3.

## v21.2 – 2026-11-27
- Correzione: taglialegna e cava restavano senza addetti perché ogni casa assegnava tutti i suoi adulti ai lavori di giardino/banco ("servizio"), e con molti bambini non restava nessun adulto libero. Ora, se un mestiere produttivo è scoperto, ogni casa lascia almeno un adulto libero per il lavoro.

## v21.1 – 2026-11-27
- Etichetta della versione accanto al titolo in alto a sinistra (letta da `VERSION` durante la build). `build.sh` genera anche `dist/artifact.html` per la pagina claude.ai.

## v21 – 2026-11-27
Unione di due linee sviluppate in chat parallele a partire dalla v19 (la v18 e la v19 non erano mai state caricate qui).
- Da v18: controlli touch/mobile (gesti a due dita, barra di conferma ✓/✕, layout adattivo).
- Da v19: sentieri a 4 livelli di usura.
- Popolazione: malattie (febbre, flusso, peste) con contagio, immunità e cura all'**Ospizio** (erborista entro 45 celle); epidemie; quarantena.
- Famiglie: mestiere ereditato dal capofamiglia (a 14 anni), eredità della casa, uscita dalla casa dei genitori, registro per ogni abitante.
- **Scheda** dell'abitante (nome, famiglia, nascita, genitori, figli, registro eventi).
- Editti (ora 6): vieta avanzamento, blocca immigrazione, bonus nascite, scuola obbligatoria, quarantena, obbligo di legna.
- Benessere (0–100) per casa; la **legna da ardere per casa** (fabbisogno 4 in autunno/inverno, 2 altrove) conta nel benessere.
- Tempo: 1 anno di vita = 240 s; "annata" = 10 anni di vita.
- Da altra chat: ~35% di case con giardino "puro" (non diventano allevamento né bottega); la legna la raccolgono le case col giardino della legna (almeno ~30%), le altre la comprano al mercato; l'editto di obbligo di legna fa raccogliere tutti; fix del pulsante musica (perdeva lo stato "on").
- Correzioni: pannelli di locanda e scuola oscurati dal ramo generico; `<meta viewport>` duplicato; test rimessi in funzione (finto DOM aggiornato).
- Note: bilanciamento da rivedere (legna in forte eccesso, molti bambini). Parte grafica/UI verificata solo con DOM finto, non in un browser WebGL.


## v17.1 – 2026-11-27
- Correzione per `index.html` standalone: mancava il reset `[hidden]` (aggiunto dalla piattaforma solo alla pagina pubblicata), quindi il pannello "Continua" restava sempre visibile, bloccava i clic e faceva avanzare i livelli a ogni clic. Aggiunti anche doctype, charset e viewport.

## v17 – 2026-11-27
- Il giardino ampliato di una casa segue la coltura del giardino (galline ora visibili nelle espansioni).
- Specializzazioni: a ogni salita di livello la casa può cambiare ruolo (allevamento, telaio, artigiano, sarto, panificio) con controllo di domanda e saturazione; ruoli in eccesso tornano al giardino.

## v16 – 2026-11-26
- Editti (📜): "Vieta l'avanzamento delle Case", "Blocca l'immigrazione", emissione e ritiro.
- Età per ogni abitante, nascite, crescita e morte; scuola con maestro; cimitero costruibile solo dal pannello della chiesa.
- Soglia di espansione del giardino a 3 celle piccole.

## Fino a v15 (sintesi)

## v66 – 2026-11-28
Funzione nuova: zona ad alta densità, giardino pieno dal Borgo fortificato, fusione delle case in centro.
- **Giardino di partenza:** dal rango *Borgo fortificato* le case nuove nascono già col giardino completo e recintato (niente orto da 4 celle né lavori). Le case già esistenti restano come sono.
- **Fusione:** dal Borgo fortificato, nella zona iniziale (entro 28 celle dal centro), due case vicine i cui lotti si toccano possono fondersi: la famiglia della più piccola si trasferisce in un'altra casa con posto e con comfort almeno pari; il suo terreno (casa + giardino) passa al giardino dell'altra, che diventa unico e più grande. Senza una casa libera adatta la fusione non avviene. Controllo ogni mezzo giorno.
- **Zona Alta densità (progetto d6, rango 4, tasto H):** case di mattoni (1-3 piani secondo il livello) addossate l'una all'altra con muri in comune, senza giardino. Nascono vicine alle altre case dense e alle strade; lo spazio libero dopo di loro serve alle strade. Le famiglie non coltivano: la spesa (cibo vario e legna) si prende dal magazzino; se tutti lavorano, ogni giorno una razione viene consegnata. Servono quindi scorte di pane, pesce, carne o grano nel magazzino.
- Pannello casa e grafica (mattoni, tetto a falde, comignolo e fumo) dedicati.
- Test: `tests/densita.js` (seme fisso). Limiti: il rango 4 vale solo in modalità storia; in modalità libera restano le regole precedenti. `tests/lotti.js` fallisce già sul codice della v64 (non causato da questa versione).

## v65 – 2026-11-28
Cambio di regole: stipendi diversi secondo l'istruzione richiesta, e dalla Città in poi gli stipendi li paga la cassa del paese.
- **Stipendi per mestiere** (`WAGE_JOB`, d'argento al giorno di lavoro vero): **1** per i lavori manuali (taglialegna, cavatore, minatore, guardaboschi, contadino, pastore, pescatore, cacciatore, magazziniere, mugnaio, carbonaio, maceratore); **2** per artigiani e servizi (falegname, muratore, fabbro, panettiere, tessitore, sarto, cordaio, tintore, fonditore, oste, taverniere, musicante, guerriero); **3** per i lavori da istruiti (`EDU_JOBS`: maestro, erborista, merciaio, esattore). Chi non sa leggere e scrivere (non ha fatto la scuola) in un lavoro da istruiti prende lo stipendio da artigiano (2). Lavoro in fattoria o ovile di famiglia: nessuno stipendio (come prima).
- **Gli istruiti ai lavori da istruiti:** nell'assegnazione dei posti chi sa leggere e scrivere ha la precedenza su scuola, ospizio, merceria e ufficio delle tasse (−2000 in distanza al quadrato, come per il mestiere ereditato), chi non sa è meno portato ad accettarli (+2000). Non è un divieto: se non ci sono istruiti liberi il posto va a un altro con la paga da artigiano.
- **Chi paga:** finché il paese non ha il titolo di **Città** (`CITY_RANK` = 6, solo con la storia attiva) paga il **Re**, come nella v64. Dal titolo di Città pagano gli stipendi le **casse del paese** (`wagePayer()`): ogni giorno prima si saldano gli **arretrati**, poi gli stipendi di oggi, famiglia per famiglia in ordine fisso; se la cassa non basta, il resto diventa un arretrato della famiglia (`b.owed`, al massimo `WAGE_OWE_CAP` = 21 d'argento), pagato appena torna denaro. Messaggi una tantum al passaggio a Città e alla prima cassa insufficiente.
- **Per l'auto-sostentamento** il paese ha tasse (1, 2, 4, 8, 16 a settimana per casa) e commercio con le carovane; i numeri delle tasse da soli non bastano a coprire gli stipendi di una città grande, quindi serve vendere le eccedenze ai mercanti (da tarare giocando, vedi sotto).
- **Contabilità** (`S.fin`): `wages` (totale versato), `king`, `town`, `unpaid`, `bill` (stipendi dell'ultimo giorno); `Sim.taxStats()` aggiunge `payer` e `owed`. Registro per abitante: `v.wd` giorni lavorati, `v.pay` d'argento guadagnati.
- **Interfaccia:** riga sugli stipendi nel registro dei commerci (chi paga, stipendi di ieri, arretrati, tasse di una settimana); scheda abitante con stipendio al giorno e totale guadagnato (avviso se un lavoro da istruiti è fatto da chi non sa leggere); stipendio nel pannello di ogni edificio con addetti.
- Salvataggi: nessun cambio di formato; `S.payer` e `b.owed` hanno valori di riserva, un salvataggio della v64 si carica (`S.fin` ottiene i campi nuovi).
- Test: nuovo `tests/stipendi.js`; `tests/tasse.js` aggiornato (le paghe ora dipendono dal mestiere).
- Da tarare giocando: livelli di stipendio (1/2/3), precedenza degli istruiti, tetto degli arretrati, se la Città debba avere più entrate (acquisti delle famiglie alla Merceria, tasse sulle botteghe). Da decidere: cosa succede alle famiglie con troppi arretrati (felicità, partenze).

## v64 – 2026-11-28
Funzione nuova: Tasse e paghe. Gli abitanti guadagnano lavorando per il Re, le case pagano una tassa legata al loro livello, un esattore la riscuote di persona.
- **Monete:** `S.coins` ora è in monete d'argento (1 denaro = 1 moneta d'argento) e si mostra in **oro e argento** (1 oro = 10 argento, `Sim.money`): chip «Cassa» in alto e pannello dei commerci. Prezzi, rotte e cassa iniziale restano gli stessi numeri di prima.
- **Paghe:** chi ha un posto in un edificio della città (non nella fattoria o nell'ovile di una famiglia) prende **1 moneta d'argento per ogni giorno di lavoro** (`WAGE`), cioè con almeno `WAGE_SEC` (20% del giorno, 60 s) di lavoro vero quel giorno (malati, bambini, in guerra, a casa, a pregare, in attesa non contano). Il Re paga, non la cassa del giocatore: il denaro va alla **cassa della famiglia** (`b.cash`). Il registro dei giorni lavorati è `v.wd`, quello complessivo `S.fin.wages`.
- **Tasse per livello della casa:** `taxOf(livello)` = 1, 2, 4, 8, 16 monete d'argento **a settimana** (raddoppia a ogni livello partendo da 1). Ogni casa ha un **contatore di 7 giorni** (`b.taxT`, `TAX_WEEK`); a zero la casa è da riscuotere.
- **Ufficio delle Tasse** (nuovo edificio, mestiere «esattore», 1 posto, blueprint del Re al rango 5 dopo la Merceria, leggermente sgradito: attrattiva −0,5): l'esattore sceglie la casa scaduta più vicina entro 135 celle, ci va a piedi, incassa la tassa (se la famiglia ha meno in cassa, prende solo quello), riparte da 7 e, con la borsa piena (16) o senza altre case da visitare, torna all'ufficio a **versare nella cassa del paese**. **Le case che l'esattore non riesce a visitare non pagano** (nessun recupero dei periodi persi). Stati nuovi `toTax`, `tax`, `toTaxDep`; casa irraggiungibile ritentata dopo 60 s; una casa è riservata a un solo esattore (`b.taxRes`).
- **Non far salire la casa di livello:** con un ufficio aperto una famiglia **rifiuta di migliorare la casa** se il reddito dell'ultima settimana (`b.lastInc`: paghe e vendite) è sotto 1,5 volte la tassa del livello dopo (`TAX_MARGIN`), oppure, per carattere, nel 20% dei casi (`TAX_THRIFT`, stabile per casa e livello). Il pannello della casa dice che non vuole migliorare (`b.noUp`). Senza ufficio aperto non cambia nulla.
- **Vendere alla Merceria:** una famiglia **senza nessun adulto che lavori per il Re** manda qualcuno a vendere il surplus di attrezzi, pane, tessuto e abiti (oltre la scorta che tiene: 2, 3, 2, 1). La Merceria paga dalla cassa del paese 3, 1, 2 e 5 d'argento a pezzo (lotti da 4) e **rifiuta se ne ha già in abbondanza**: la soglia è **30 pezzi** per merce, ma scende a **12 se un edificio della città che la produce** (fabbro, forno, telaio, sartoria) **è al lavoro**, così si favorisce ciò che fanno le botteghe cittadine. Rifiuta anche con la cassa vuota. La famiglia riceve il denaro nella propria cassa; dopo un rifiuto non riprova per mezzo giorno. Ortaggi, uova, pesce, carne e legna restano al mercato col baratto.
- **Interfaccia:** modello 3D dell'ufficio (sportello con sbarre, cassa, insegna con moneta), pannello (esattori, case da visitare, incassato, tasse dovute alla settimana, mancate), riga nel pannello casa (cassa, tassa, prossima visita, ultima riscossione, rifiuto di migliorare), ruolo «Va a riscuotere le tasse», «Vende pane alla merceria».
- Salvataggi: nessun cambio di formato (`SAVE_FMT` resta 1); `S.fin`, `S.taxDay`, `b.taxT`, `b.cash`, `b.wk` hanno valori di riserva (un salvataggio vecchio parte con tutti i contatori a 7).
- Test: nuovo `tests/tasse.js` (regole e monete, paghe, esattore a piedi, versamento, contatore, casa non visitata, cassa vuota, rifiuto di migliorare, Merceria che compra e rifiuta, salvataggio e vecchi salvataggi).
- Da tarare giocando: `TAX_MARGIN` (1,5), `TAX_THRIFT` (20%), `WAGE_SEC`, prezzi e soglie della Merceria, rango del blueprint. Da decidere: se i morosi debbano accumulare debito, se l'esattore possa essere derubato dai briganti, se il Re debba pagare solo quando il paese ha un ufficio. Grafica non provata in un browser WebGL.

## v63 – 2026-11-28
Cambio di regole: la Difesa. I briganti attaccano di notte, cittadini e guerrieri combattono (e possono morire), le armi fanno la differenza.
- **Attacco di notte:** le bande di briganti (i vecchi "predoni") partono solo di notte; il timer della prima banda si arma una volta sola (`S.raid.arm`), perché ora scade spesso di giorno.
- **Forza della banda:** `raidPower()` dà un moltiplicatore `pow` da 0,7 a 1,7 che cresce con il **benessere** (felicità media degli abitanti) e con le **difese** (torri di guardia, posti di guerriero, armi in magazzino); le difese aggiungono anche qualche brigante (fino a +2, massimo 8). Il moltiplicatore scala punti ferita e danno dei briganti.
- **Il bottino dipende da quanti sono:** ogni brigante che arriva al magazzino/granaio/merceria porta via quello che può (come prima, per brigante).
- **Rapporti di forza (punti ferita e danno al secondo):** cittadino **1/3** di un brigante, guerriero **1** (a mani nude), guerriero **armato 5/3**. I difensori scendono in campo con lo stesso moltiplicatore `pow` della banda, quindi i rapporti restano sempre questi.
- **Guerrieri = abitanti veri:** la Caserma ora dà lavoro a 2 abitanti (mestiere "guerriero", 3 posti). Quando arrivano nemici (briganti o esercito del Re) escono tutti. Mentre combattono l'abitante è "in guerra" (fermo e invisibile); se la sua figura cade, l'abitante **muore** (causa "in battaglia", contata a parte in popolazione e nella scheda del defunto); se sopravvive torna e riprende il lavoro. Sparisce la vecchia caserma che faceva uscire fino a 3 soldati dal nulla.
- **Cittadini alle armi:** solo se i difensori in campo non bastano (un brigante = 1 di forza) e solo quelli a meno di 28 celle dal nemico: fino al 20% degli adulti, **massimo 8 per banda** (il tetto vale per l'intera banda, non solo in campo insieme, così un assalto non svuota il paese). Combattono con 1/3 della forza e rischiano di morire.
- **Armi:** nuova merce **Armi**, nel Magazzino (non nel Centro cittadino). Un guerriero che esce ne prende una dal magazzino e diventa armato (5/3); se sopravvive l'arma torna in magazzino, se cade è persa. Il **fabbro** forgia armi direttamente nel magazzino (1 barra o 2 ferri per un'arma) finché ce ne sono 2 per posto di guerriero (`WEAPON_PER_POST`), prima di fare attrezzi. Si possono **importare** (Rocca Alta 16 denari, Campomaggio 18; solo se c'è una caserma, fino a 6 in scorta).
- **Interfaccia:** pannello della Caserma (guerrieri, armi, regole), pannello del fabbro (armi nel magazzino), nome "Armi" nelle scorte, colori diversi per cittadino, guerriero, armato e brigante, ruolo "Combatte contro i nemici", causa di morte "in battaglia". Testi della guida aggiornati ("briganti", caserma).
- Salvataggi: nessun cambio di formato. I vecchi soldati (`kind:'soldier'`) in marcia si comportano come prima; `S.raid` ha valori di riserva per `pow`, `fallen`, `drafted`, `arm`.
- Test: nuovo `tests/difesa.js` (30 controlli: rapporti 1/3 · 1 · 5/3, attacco di notte, forza della banda, cittadini e guerrieri in campo, arma persa o recuperata, morti in battaglia, fabbro e import, salvataggio in battaglia). `tests/regno.js` aggiornato al posto dei vecchi soldati fissi.
- Da tarare giocando: moltiplicatore `pow` (0,7-1,7), tetto dei cittadini (20%, max 8), numero di posti di guerriero (2 per caserma), prezzi delle armi, quanto contano le torri. Grafica non provata in un browser WebGL.

## v62 – 2026-11-28
Cambio di regole: il lavoro resta fisso e si cambia solo per eccedenza di merce.
- **Lavoro stabile:** chi lavora in un edificio produttivo (taglialegna, guardaboschi, cava, miniera, falegnameria, fucina, forno, telaio, sartoria, pescatore, cacciatore, cordaio, carbonaia, fonderia) tiene il suo posto e il suo mestiere; nessuno cambia lavoro per capriccio.
- **Eccedenza:** quando la scorta della merce che l'edificio produce supera **il fabbisogno + 50%**, gli addetti di quell'edificio vanno a lavorare altrove (se non c'è un posto libero restano senza posto e aiutano gli altri) e **tornano al loro edificio appena la scorta scende sotto la soglia**. Fabbisogno = riserva del paese (`T_KEEP`, la stessa che il commercio non vende) + ciò che manca ai cantieri aperti + ciò che chiedono le case (attrezzi, pane, pesce, carne, tessuto, abiti). Funzioni: `jobNeed`, `jobSurplus`, `rebalanceJobs` in `sim.js`; mestieri e merci in `JOBRES`.
- **In prestito:** chi lascia l'edificio in eccedenza ha `v.loan` (il mestiere di base) e **non cambia mestiere** né bravura: nella scheda compare «(in prestito)» e, se non ha un posto, «Senza posto: troppa merce (Taglialegna)». Non conta fra i disoccupati dell'attrattiva. Al ritorno ritrovano il loro mestiere; i più vicini all'edificio hanno la precedenza.
- **Casi limite:** i malati non vengono richiamati finché non guariscono; chi è in prestito ma nel suo mestiere non ha più posti (edificio al completo, posti tolti dal giocatore) smette di essere «in prestito» e il lavoro che ha adesso diventa il suo mestiere. Carbonaia e fonderia (v54) seguono la stessa regola: riserva di carbone 6, di barre `T_KEEP`.
- **Pausa minima:** un edificio può passare da lavoro a eccedenza (e viceversa) al massimo ogni 2 giorni (`JOB_DWELL`), per evitare che le persone cambino posto a ogni istante attorno alla soglia.
- Un edificio in eccedenza non conta come posto libero (immigrazione, `dutyPass`, posti del pannello Abitanti) e il suo pannello spiega perché non ha addetti.
- Salvataggi: nessun cambio di formato (`SAVE_FMT` resta 1); `b.sur`, `b.surT` e `v.loan` viaggiano nello stato e, se mancano, valgono «nessuna eccedenza» e «nessun prestito».
- Test: nuovo `tests/lavoro-stabile.js` (soglia esatta, stabilità sotto soglia, uscita e ritorno degli stessi abitanti con mestiere invariato, pausa minima, cava, salvataggio a metà prestito).
- Non verificato in un browser WebGL: testi dei pannelli in eccedenza. Da giocare: se la riserva `T_KEEP` come base del fabbisogno è quella giusta (con solo il centro, 80 unità per materiale, il legno non supera mai 90: lì conta ancora lo stop a scorte piene).

## v61 – 2026-11-28
Cambio di regole: nel conto delle risorse disponibili entra solo ciò che è stoccato in Granai, Magazzini e Centro cittadino.
- **Scorte = solo stoccato:** `S.stock` (i contatori di legno, pietra, ferro, assi, attrezzi, tessuto, abiti, corde, carbone, barre, grano, farina, pane, pesce, carne) è sempre ciò che sta davvero in un deposito che lo accetta. Ciò che non trova posto (merce spenta nel pannello, massimale abbassato, deposito demolito, rimborsi o doni oltre la capacità) passa in `S.extra`: **non conta e non si può usare**, ma non va perso e rientra nelle scorte appena torna posto (`reconcileStock`, a ogni passo).
- **Cibo del contatore in alto:** mostra pane, pesce e carne **nei Granai** (prima sommava ortaggi, uova e tutto ciò che stava nelle case). Il grano e la farina hanno il loro contatore; il cibo nelle case non entra più nel conto.
- **Festa di paese:** il cibo per i preparativi esce dalle scorte dei Granai (pane, pesce, carne), non più dalle case.
- **Riparazioni:** gli attrezzi si trovano solo nel Magazzino (il suggerimento non conta più gli attrezzi nelle case).
- **Pannello Magazzino/Granaio:** se c'è merce senza posto, la nota in fondo la elenca ("Senza posto (non conta)").
- Resta com'era: la merce già pronta nelle botteghe, sugli scaffali della merceria, nei buffer dei produttori e in viaggio non è "stoccata" e non entra nelle scorte; le carovane continuano a vendere dagli scaffali della merceria oltre che dalle scorte (da decidere se anche gli scaffali debbano uscire dal conto).
- Salvataggi: nessun cambio di formato (`S.extra` ha un valore di riserva). Una partita vecchia con scorte oltre la capacità sposta l'eccedenza in `S.extra` al primo passo.
- Test: `tests/storage.js` ha la sezione 6 (cibo dai Granai, merce spenta fuori dal conto senza perdite, massimale, rientro, festa). Gli altri test che davano per scontate scorte senza depositi (workshops, manutenzione, festa, filiera-lino) ora costruiscono un Magazzino/Granaio e rifornivano solo fino alla capacità.
- Grafica non provata in un browser WebGL (contatore Cibo, pannello).

## v60.1 – 2026-11-28
Correzione: abitanti bloccati a metà percorso (cantieri fermi) e salvataggi vecchi che bloccavano il gioco.
- **Movimento:** con il passo del browser (0,05 s) un abitante si fermava per sempre su certe curve diagonali del percorso: il punto di mira della curva morbida coincideva con la sua posizione (0,264 dal centro della cella) e `SMOOTH_REACH` era 0,25, quindi non risultava mai arrivato. Restava "in cammino" senza muoversi. Succedeva anche al costruttore del campo: con 2 adulti su 3 di turno all'orto nessun cantiere avanzava (i lavoratori «restavano in casa»). `SMOOTH_REACH` ora è 0,3 (sopra il punto fisso massimo, 0,264).
- **Salvataggi precedenti alla v59:** gli abitanti non avevano i bisogni (`n`, `nv`, `nc`) e il gioco andava in errore a ogni passo dopo il caricamento. `importState` ora li ricrea con valori di riserva.
- Test nuovo: `tests/bloccati.js` (nessun abitante fermo a metà percorso con passo 0,05 s, più il salvataggio reale in `tests/fixtures/stallo-curva-diagonale.json`: tutti i cantieri devono finire). Il test fallisce sul codice precedente.
- Nota: il salvataggio v57 usato dal test ha il tempo in giorni da 150 s; dalla v58 il giorno dura 300 s, quindi le date delle partite vecchie risultano ridotte (non toccato qui).

## v60 – 2026-11-28
Ritocco ai giardini della v57: lo spazio del giardino futuro non è più riservato.
- Le case nuove si piazzano con **3 celle libere intorno** (non occupate): il giardino vero, dal livello 2, si costruisce su quello spazio se è ancora libero; se la zona è fitta (spazio di 1 cella) l'orto resta piccolo.
- Il giardino cresce ora anche vicino alla propria casa (prima i controlli di vicinato la escludevano).
- Test: `giardini-lavori.js` tollera fino al 30% di case senza spazio.

## v59 – 2026-11-28
Cambio di regole: la giornata dell'abitante è guidata dai bisogni, non dalle ore.
- **Indicatori per abitante (0-100)**, ognuno con il proprio decadimento (giorni di `DAY` per scendere da 100 a 20): Acqua 0,8, Cibo 1, Riposo 0,75 (quotidiani); Chiesa 4 (dal livello 2) e Compagnia 6 (se esiste una piazza). Lavorare li consuma più in fretta (×1,3); nel sonno cibo e acqua calano della metà; il riposo cala di più di sera e di notte.
- **Sotto il 20% l'abitante cerca di soddisfare il bisogno** (il più basso passa prima): mangia a casa, beve al pozzo (senza pozzo: acqua di botte, 45%), dorme a casa/tenda/magazzino, prega in chiesa, chiacchiera in piazza; completato, l'indicatore torna a 100. Sotto il 6% lascia anche il lavoro in corso.
- **Sonno:** di sera e di notte si va a letto già a riposo 65% e si dorme fino al mattino; di giorno si dorme solo sotto il 20% e ci si sveglia a 100 (recupero 0,4 giorni per l'intera barra). Sparisce la fascia fissa dei pasti, della sera e del ritorno a casa al tramonto: pasto, acqua e chiesa avvengono quando servono. Giorno e notte restano per luce, mercato, festa, scuola e stalli.
- **Felicità:** un bisogno sotto il 25% toglie fino a 10 punti; con chiesa vicina e indicatore sopra il 40% +6 (prima: preghiera negli ultimi 2 giorni). Senza cibo disponibile il pasto si ritenta più tardi (fame della casa +10 per tentativo invece di +30 al giorno).
- **Scheda:** sezione "Bisogni" con barre e "lo cerca"; ruolo "Si ferma a chiacchierare in piazza". Tutti i livelli di casa ora vanno al pozzo quando serve (prima solo dal livello 3, la sera).
- Misura (`tests/bisogni.js`, 4 giorni con giorno di 300 s): di notte dorme l'85%, di sera il 60%, di giorno il 17% (stanchi o ancora a letto al mattino). `tests/population.js` (4 annate, confronto con la v57): popolazione 130 contro 141, morti 48 contro 50, stessa carestia in annata 3, felicità 89 contro 89.
- Limiti: la giornata dei bambini e la scuola restano a orario; il traffico al pozzo è più alto (l'acqua ora serve a tutti). Le soglie 20%, 65% (sera) e 6% e i decadimenti sono da tarare giocando. Test `storage` e `workshops` troppo lenti per la prova automatica (lenti anche prima). Grafica non provata in un browser WebGL.

## v58 – 2026-11-28
Cambio di ritmo: il giorno dura il doppio, la notte resta uguale.
- **Giorno da 300 s** (era 150): `DAY=300`. La notte dura ancora **27 s** (9 s dopo la mezzanotte e 18 s prima), quindi in percentuale passa dal 18% al 9% del giorno. Il giorno "con la luce" passa da 123 s a 273 s.
- **Ore del giorno ridistribuite** su una sola tabella `TL` in `sim.js` (usata anche dal render per la luce): alba 20 s (la luce sale), lavoro mattina 100 s, pranzo 40 s, lavoro pomeriggio 73 s (dal tramonto, a 215 s, i lavori si fermano e si va a casa), sera 40 s (la luce scende fino alla notte). Le fasi diurne sono le vecchie rimappate in proporzione, quindi l'ordine e le abitudini degli abitanti non cambiano: notte, lavoro, pranzo, lavoro, sera. Scuola (fino a pranzo, o fino al tramonto con l'obbligo) e festa (dopo pranzo) usano la stessa tabella.
- **Ritmi "per giorno" invariati:** `TK`/`DK` seguono `DAY` come dalla v26, quindi malattie, rischi, immigrazione, durata delle stagioni (6 giorni) ed eventi misurati in giorni (preparativi della festa, guerra, incursioni) restano gli stessi *in giorni*, che ora durano il doppio in secondi. Quello che è misurato in secondi (camminare, costruire, un ciclo di bottega) resta uguale: in un giorno si fa quindi più lavoro di prima.
- **Effetto sul bilanciamento:** il tempo di lavoro per giorno sale dal 58% al 64% (la notte pesa meno), cioè circa +11% di produzione per giorno a parità di ritmi.
- **Salvataggi:** le partite salvate prima della v58 contano il tempo in secondi: al caricamento i giorni risultano dimezzati (la stagione può cambiare) e l'ora del giorno non corrisponde più. I salvataggi nuovi sono a posto.
- Test: nuovo `tests/giorno.js` (misura sulla simulazione i secondi di ogni fase: notte 27 s = 9%, pranzo e sera 40 s, ordine delle fasi, tramonto a 215 s). Gli altri test usano `Sim.DAY`: girano il doppio più lenti perché simulano il doppio dei secondi. Non guardato in un browser: la curva della luce (alba più lunga, giorno pieno più lungo) usa la stessa tabella ma conviene vederla a occhio.

## v57 – 2026-11-28
Funzione nuova: lavori edili sulle case (livelli e giardini fatti dai costruttori) e fumo dai camini.
- **Miglioramento di livello = lavoro:** la casa non si migliora più da sola consumando subito il materiale: la casa diventa un cantiere (`b.work`), un costruttore porta legno/pietra dal magazzino e costruisce; il livello sale solo a lavori finiti (impalcatura con più traverse con l'avanzare dei lavori, materiale accatastato). Stessi costruttori, carretti e muratori dei cantieri normali.
- **Giardini dal livello 2:** al livello 1 la casa ha solo un piccolo orto di 4 celle (produzione 75%); l'area del giardino completo è riservata fin dall'inizio ma non costruita. Dal livello 2 un costruttore porta il legno e costruisce il giardino recintato (picchetti e legname in cantiere); la staccionata compare solo a giardino finito. Anche ampliamenti e corsie annesse sono lavori con materiale.
- **Tende (v55) ritoccate:** invariate.
- **Fumo dal comignolo:** quando almeno un abitante è in casa esce del fumo dal camino.
- Pannello della casa: riga "Lavori in corso" con materiali e avanzamento.
- Test nuovi: `tests/lavori.js`, `tests/giardini-lavori.js`; adattati `tier.js`, `lotti.js`.
- Non verificato in un browser WebGL (solo smoke con DOM finto): aspetto di picchetti, impalcatura e fumo.

## v56 – 2026-11-28
Funzione nuova: filiera completa del ferro (miniera → carbonaia → fonderia → fucina) e nuove botteghe nell'albero dei blueprint.
- **Carbonaia** (vicino a un bosco fitto, 2 posti): 3 legni del magazzino → 2 carboni ogni 10 s. Lavora solo se il legno è abbondante (30 o più) o se una fonderia ha bisogno di carbone: i cantieri non restano senza legno.
- **Fonderia** (2 posti, 2 assi): 2 ferro grezzo + 1 carbone → 2 barre di ferro ogni 11 s.
- **Fucina:** con una barra cuce **5 attrezzi** (prima 3 per ferro); senza barre torna al ferro grezzo come prima, quindi le partite senza fonderia non cambiano.
- **Merci nuove:** carbone e barre stanno nel centro e nei Magazzini (accettazione e massimali configurabili) e si salvano; le barre si vendono a Porto Fiorito (15 denari) e Campomaggio (14).
- **Albero dei blueprint (v52):** nuovi blueprint carbonaia (titolo 4, dopo il guardaboschi) e fonderia (titolo 4, dopo miniera e carbonaia) nel ramo «Legno, pietra e ferro»; maceratoio, cordaio (dopo il maceratoio) e tintoria (titolo 6, dopo maceratoio e telaio) nel ramo «Tessile». Prima di questa versione maceratoio, cordaio e tintoria erano sempre disponibili anche nella modalità storia.
- Test: `tests/ferro.js`; `tests/albero.js` resta verde.

## v55 – 2026-11-28
Funzione nuova: tende dei senza casa.
- **Regola:** i cittadini che non hanno una casa si costruiscono da soli una **tenda** (2 persone per tenda) vicino al centro del villaggio. La tenda è un cantiere come gli altri: il legno (4) lo portano i costruttori dal magazzino. Di notte chi ha una tenda finita dorme lì, non più nel magazzino.
- **Smontaggio:** appena tutti gli occupanti hanno una casa la tenda viene smontata e **metà del legno (2) torna in magazzino**; un cantiere di tenda rimasto vuoto restituisce i materiali già consegnati.
- Non c'è nel menù di costruzione (`auto:true`); grafica nuova `BUILD.tent` (telo a capanna, pali, porta, ceppo).
- Test: nuovo `tests/tende.js` (tende nate, vicine al centro, finite, 1-2 occupanti, smontate quando tutti hanno casa). Non verificato in un browser WebGL: aspetto della tenda.

## v54 – 2026-11-28
Funzione nuova: capacità di trasporto per viaggio ai cantieri. A mano si porta **1 pezzo**, col carretto **3 pezzi**.
- **Regola:** il carretto è dei magazzinieri (lavorano in un magazzino o nel centro del paese): ogni viaggio al cantiere porta fino a 3 pezzi (legno, pietra o assi), ma mai più di quelli che servono al cantiere o che ci sono in magazzino. Tutti gli altri (aiutanti, costruttori, adulti senza lavoro) portano 1 pezzo per viaggio. I materiali in volo e le scorte si aggiornano della quantità reale (`task.n`), anche se il viaggio viene annullato.
- **Grafica:** il magazziniere spinge il carretto con i pezzi realmente caricati (1-3 tronchi, pietre o assi nel pianale, nuovo `cartPlanks`); gli altri hanno un solo tronco sulla spalla, un'asse sola a mano o un sasso in braccio. Il testo del ruolo dice "(col carretto, N pezzi)" o "(a mano, 1 pezzo)".
- **Effetto sul gioco:** i cantieri ricevono i materiali più in fretta quando c'è un magazziniere; senza, ogni viaggio porta un pezzo solo.
- Test: `tests/cantieri.js` (viaggi entro la capacità, conti in volo/scorte mai negativi, priorità contando i pezzi) e `tests/carichi.js` (modelli e quantità del carretto, 1 pezzo a mano) aggiornati. Non verificato in un browser con WebGL (solo smoke test di render).

## v53 – 2026-11-28
Funzione nuova: pergamena dei cittadini dopo il messo, e consigli solo su ciò che serve davvero.
- **Pergamena dei cittadini:** a ogni titolo (da Casale a Città) il messo del Re parla per primo; chiusa la sua pergamena ne arriva una seconda della tua gente, con ciò che *loro* ritengono necessario. Al titolo di Casale dicono di non voler più andare con i secchi fino al fiume (o al lago, secondo la mappa) e di volere un pozzo per l'acqua fresca, e un mercato dove le famiglie barattino gli orti e le uova. Poi il pulsante «Apri i progetti» porta all'albero, prima di qualsiasi acquisto. Con i consigli spenti arriva solo la pergamena del Re, con il pulsante «Vedi i progetti».
- **Consigli sfoltiti:** i cittadini non chiedono più tutto ciò che il titolo sblocca. Niente guardaboschi, magazzino, granaio, mulino, scuola, miniera nei consigli e nei suggerimenti a rotazione. Gli avvisi su fucina, ospizio e rotte compaiono solo se quel blueprint è già tuo.
- Test: `tests/guida.js` ora 101 controlli (pergamene dei cittadini a ogni titolo, niente consigli su guardaboschi o magazzino).
- Non verificato in un browser WebGL: aspetto della seconda pergamena e passaggio da una all'altra.

## v52 – 2026-11-28
Funzione nuova: albero della conoscenza. Il pannello 🏛️ diventa l'albero dove si scelgono i blueprint degli edifici che il Re permette di sbloccare.
- **Albero:** 7 rami (Vita e comunità; Legno, pietra e ferro; Campi e cibo; Tessile; Commercio e ospitalità; Difesa; Decoro e feste) per riga, 6 titoli del Re per colonna. Ogni blueprint è un blocco; le linee collegano un blueprint ai prerequisiti. Blocco verde = tuo, bordo dorato = acquistabile adesso, tratteggiato = bloccato dal titolo (🔒) o da un prerequisito (⛓ «Prima: …»). Linea verde piena = prerequisito già tuo.
- **Scelta e acquisto:** si tocca un blocco e sotto compaiono ramo, titolo, descrizione, prerequisiti (✓/✗), costo e il pulsante Acquista. Il pannello scorre in orizzontale (intestazioni dei titoli e nomi dei rami restano fissi) e si apre già sul primo blueprint acquistabile. Il pannello non si ricostruisce a ogni fotogramma: mantiene selezione e scorrimento.
- **Prerequisiti (nuova regola):** per comprare un blueprint servono il titolo del Re, i blueprint che lo precedono e le risorse, in quest'ordine di controllo. Catene: zona forestale → guardaboschi e falegnameria; bottega del muratore → miniera → fucina; zona agricola → granaio → mulino → forno; zona di pascolo → ovile; magazzino → locanda → taverna; magazzino + zona di mercato → merceria; chiesa → scuola, ospizio e cimitero; torre di guardia → caserma; telaio → sartoria; piazza → sala delle feste, aiuola e statua. Gli altri blueprint non hanno prerequisiti. Un acquisto rifiutato non costa nulla; il messaggio dice cosa manca.
- **Strada dei titoli sempre percorribile:** tutto ciò che il Re chiede per un titolo (e i prerequisiti di quegli edifici) è concesso entro il titolo precedente (controllato da `tests/albero.js`).
- **Salvataggi:** nessun cambio di formato (`SAVE_FMT` resta 1). Un blueprint già posseduto resta tuo anche se il suo prerequisito non lo è (salvataggi della v50); fuori dalla modalità storia (test) nessun prerequisito blocca.
- Il badge sul pulsante 🏛️ si accende solo per blueprint davvero acquistabili ora (titolo, prerequisiti e risorse).
- Dati: `Sim.BRANCHES`, `Sim.PROJ_NAMES`; ogni progetto ha `br` e, se serve, `req`; `projectState` aggiunge `need`, `br` e `req`.
- Test: nuovo `tests/albero.js` (39 controlli: struttura senza cicli, ordine degli acquisti, messaggi, titolo prima dei prerequisiti, salvataggi vecchi). Tutti gli altri test continuano a passare.
- Non verificato in un browser WebGL: aspetto dell'albero, linee di collegamento (calcolate dalle posizioni dei blocchi, provate solo con un DOM finto), scorrimento e tocco su telefono.

## v51 – 2026-11-28
Funzione nuova: tintoria (completa il punto 2 delle filiere: lino, canapa, corde, tessuti).
- **Coltura «tintorie»** (robbia e guado) fra le scelte della fattoria, accanto a grano, lino e canapa; i campi diventano rosati. I contadini portano le piante alla tintoria (senza tintoria raccolgono grano).
- **Tintoria** (sulla riva, 2 posti, 2 assi): 1 pianta + 1 pezza di tessuto del telaio (o della merceria) → 1 pezza tinta ogni 10 s. Scorta massima di piante 24.
- **Sarto:** con una pezza tinta cuce **3 abiti** invece di 2 (le pezze tinte hanno la precedenza).
- Salvataggi vecchi compatibili. Test: `tests/tintoria.js`.

## v50 – 2026-11-28
Funzione nuova: filiera del lino e della canapa (coltura nella fattoria, maceratoio, cordaio, corde).
- **Coltura per fattoria:** nel pannello della fattoria si sceglie Grano, Lino o Canapa (`b.crop`, salvata). Una fattoria a lino o canapa non dà grano alla famiglia; senza un maceratoio i contadini raccolgono comunque grano. I campi cambiano colore (blu lino, verde canapa).
- **Maceratoio** (sulla riva, 2 posti): i contadini portano gli steli, 1 stelo → 1 fibra ogni 8 s; scorta massima di steli 24.
- **Cordaio** (2 posti, 2 assi): 1 fibra di canapa → 3 corde ogni 9 s. Le corde vanno al magazzino (nuova merce, accettazione configurabile).
- **Telaio:** può lavorare anche la fibra di lino (1 fibra → 3 pezze di tessuto), senza ovile. La lana resta come prima.
- **Uso delle corde:** si vendono ai mercanti (Valmora 4, Porto Fiorito 7 denari) e rinforzano le riparazioni degli edifici (+50%, 1 corda per riparazione, non per le case).
- Salvataggi vecchi compatibili (fattorie senza coltura = grano, magazzini accettano le corde).
- Test: `tests/filiera-lino.js`.

## v49 – 2026-11-28
Funzione nuova: i cittadini guidano il giocatore per tutta la partita, e si può scegliere se farlo.
- **Scelta prima della partita:** nella schermata di lago/fiume, accanto alla difficoltà, «Consigli dei cittadini: sì» oppure «No, decido io». In partita il tasto 💬 nel pannello del titolo li accende e spegne; la scelta si salva con la partita.
- **Guida sempre presente:** per ogni titolo (8) c'è una frase. Ordine: allarmi (guerra, predoni) → consigli urgenti (fame, legna scarsa, epidemia, troppi malati senza ospizio, scontenti, legno o pietra finiti con cantieri in attesa, case piene, disoccupati, posti di lavoro vuoti, edifici logori senza attrezzi o senza fabbro, magazzino pieno, denari da spendere in rotte) → passi del titolo → nuovi progetti acquistabili → consigli a rotazione per titolo (cambiano ogni due giorni, con una frase di stagione).
- **Consigli spenti:** il pannello non dà suggerimenti; restano gli allarmi di guerra e predoni e i requisiti del Re (sono la regola del gioco, non un suggerimento). Le pergamene del messo restano sempre.
- Test: nuovo `tests/guida.js` (77 controlli: frase a ogni titolo e giorno, rotazione, consigli urgenti, consigli spenti con allarme di guerra).
- Non verificato in un browser WebGL: aspetto del tasto 💬 e della scelta nella schermata iniziale.

## v48 – 2026-11-28
Funzione nuova: la storia guida il giocatore (niente più livelli con obiettivi). Titoli del Re, progetti da comprare, predoni e guerra.
- **Niente più livelli.** Il pannello degli obiettivi è sostituito da una **guida narrata**: gli abitanti dicono cosa serve ("Servono legno e pietra… indicaci dove costruire il taglialegna"; poi la cava, il quartiere residenziale, ecc.). Sotto, in piccolo, "Il Re concederà il titolo di X quando:" con i requisiti e i conteggi. Su telefono il pannello si ripiega ma la frase della guida resta visibile.
- **Apertura:** dopo la scelta di lago o fiume compare una pergamena a voce degli abitanti: sono arrivati, hanno scelto te come guida, servono legno e pietra, poi indica dove costruire le case.
- **Titoli del Re** (8): Accampamento, Casale, Villaggio, Borgo, Borgo fortificato, Terra murata, Città, Capitale del Regno. Si ottengono con condizioni di stato (abitanti, edifici, assalti respinti, rotte aperte), non col tempo. A ogni titolo arriva **il messo del Re** con una pergamena (il gioco va in pausa) che annuncia il nuovo titolo e i progetti concessi.
- **Progetti del Re** (pulsante 🏛️, pergamena con i progetti per titolo): all'inizio sono disponibili solo quartiere residenziale, taglialegna, cava e strade; tutto il resto (pozzo, mercato, magazzino, chiesa, zone agricola/forestale/pascolo, botteghe, miniera, scuola, ospizio, locanda, merceria, telai, sala delle feste, piazza, decorazioni, torre e caserma) è un progetto da **comprare**. Si paga con risorse (legno, pietra) e, dal titolo di Terra murata, anche con **denari** (telai, sala delle feste, piazza, decorazioni). I progetti non scelti restano sempre acquistabili. La palette degli strumenti mostra solo ciò che si possiede (le categorie vuote spariscono); il cimitero (bottone della chiesa) è un progetto del Borgo.
- **Predoni** (dal titolo di Borgo): ogni 1,6-3 giorni una banda (2-6 uomini, secondo il titolo) arriva da un lato della mappa verso un magazzino, un granaio o una merceria, ruba legno, pietra e denari e fugge. Si ferma se almeno metà muore. Non uccidono abitanti né distruggono edifici.
- **Difesa:** nuova **Torre di guardia** (entro 24 celle tira 6 colpi al secondo al nemico più vicino; freccia visibile) e nuova **Caserma** (quando ci sono nemici manda fino a 3 soldati incontro a loro, uno ogni 5 s; finita la minaccia rientrano). Nessun addetto: non occupano abitanti.
- **Guerra del Re:** con il titolo di Città e abbastanza forza (110 abitanti, 3 case signorili, 3 rotte aperte) il Re dichiara guerra; tra 3 giorni arriva il suo esercito (10 uomini) e punta al centro del borgo. Se lo tiene abbastanza a lungo (assedio) il borgo perde il 40% di legno, pietra, ferro, assi e attrezzi e metà dei denari e il Re torna dopo 2 giorni (ondata più grande, +2). Se l'esercito è annientato, il giocatore diventa Re e il titolo è **Capitale del Regno** (pergamena finale). Durante la guerra i predoni non arrivano.
- **Salvataggi:** titolo, progetti, pergamene in attesa, predoni e guerra entrano nel salvataggio (stessi campi di `S`; `SAVE_FMT` resta 1). Un salvataggio della v47 si carica con il titolo che il borgo merita già e tutti i progetti dei titoli raggiunti e degli edifici già costruiti, senza pergamene e con i predoni rinviati di 3 giorni.
- **Modalità storia:** `Sim.init(seme,mode,difficoltà,{story:true})` (lo fa `begin()`); senza l'opzione (test) tutto è disponibile e non arrivano né messi né nemici, quindi i test esistenti non cambiano.
- Test: nuovo `tests/regno.js` (40 controlli: progetti e acquisti, titoli, predoni con e senza torri, caserma, guerra vinta e persa, salvataggi e salvataggi vecchi). `tests/save-render.js` adattato al titolo al posto del livello. Tutti i test passano.
- **Numeri di gioco da provare** (stima da simulazione con difese vicine al centro, nessuna partita vera): una torre non basta contro una banda del Borgo, due sì; contro l'esercito del Re bastano 3 torri e 1 caserma, 2 torri da sole perdono. Soglie dei titoli e prezzi dei progetti sono una prima ipotesi, da bilanciare giocando.
- Non verificato in un browser WebGL: pergamene, pannello Progetti, guida, modelli 3D di torre e caserma, truppe con barra della vita e frecce delle torri.

## v47 – 2026-11-28
Funzione nuova: manutenzione degli edifici con gli attrezzi del fabbro, secondo il livello di difficoltà scelto all'inizio.
- **Difficoltà (Facile, Normale, Difficile)** si sceglie nella schermata iniziale, prima di lago/fiume, e si salva con la partita (`S.diff`). I vecchi salvataggi ripartono in Facile.
- **Condizione 0-100** per ogni edificio finito (esclusi piazza, pozzo, fiori, statua, cimitero, banco, centro). Cala col tempo: 1,5 / 3 / 5 punti al giorno (Facile / Normale / Difficile).
- **Effetti:** sotto 60 si lavora all'85%, sotto 30 al 60%; a zero Facile lavora a metà ritmo, Normale al 15%, Difficile si ferma e l'edificio **crolla** (senza rimborso). Solo a Difficile crolla qualcosa.
- **Riparazione:** muratori e abitanti senza lavoro portano 1 attrezzo dal magazzino all'edificio più logoro (sotto 70) e lo riparano in 8 s (+30, i muratori +45). Le case usano gli attrezzi che hanno in dispensa. Senza attrezzi non si ripara: il fabbro diventa indispensabile.
- **Interfaccia:** riga «condizione» nel pannello dell'edificio, avviso quando un edificio è in rovina (sotto 25), nel pannello del villaggio edifici logori / riparazioni / difficoltà.
- Test: `tests/manutenzione.js`.

## v46 – 2026-11-27
Funzione nuova: regole dei cantieri (un costruttore alla volta finché mancano i materiali, costruzione che avanza con i materiali, il costruttore va a prenderli).
- **Un solo costruttore per cantiere finché mancano materiali.** Con tutti i materiali presenti si possono aggiungere fino a 3 costruttori, come prima. Il primo che arriva a un cantiere con materiali da usare ne diventa il costruttore.
- **La costruzione avanza man mano che arrivano i materiali:** l'avanzamento non supera mai la quota di materiali consegnati sul totale (legno, pietra e assi), e il cantiere si completa solo quando c'è tutto. Prima non si cominciava finché non era arrivato tutto.
- **Il costruttore va lui al magazzino:** quando ha usato i materiali presenti, prende un carico per il suo cantiere (a mani vuote al magazzino, poi col carico fino al cantiere) e torna a costruire. Se in magazzino non c'è nulla e nulla è in arrivo, dopo 8 s lascia il posto e riprende quando c'è materiale. Il viaggio conta come presenza sul cantiere, quindi nessun altro prende il suo posto.
- **Gli altri portano il materiale ai cantieri senza costruttore:** chi non costruisce (magazzinieri, aiutanti, adulti senza lavoro) serve prima i cantieri che non hanno ancora un costruttore, poi quelli che ne hanno già uno. Con più cantieri aperti: uno costruisce, gli altri portano il materiale agli altri cantieri, e chi porta il primo carico a un cantiere ne diventa il costruttore.
- Scheda dell'abitante: "Va al cantiere", "Costruisce", "Aspetta i materiali al cantiere", "Va al magazzino a prendere le assi/il legno/la pietra per il suo cantiere".
- Correzione ai carichi della v34: dopo la v35 le assi sono un materiale a parte, quindi il legno portato al cantiere è un **tronco** sulla spalla e il **fascio di assi** si vede solo per le assi vere.
- Test: nuovo `tests/cantieri.js` (massimo 1 costruttore su cantiere incompleto e 3 su completo, avanzamento mai oltre i materiali, viaggi del costruttore al magazzino, priorità ai cantieri senza costruttore, più cantieri completati); fallisce sul sim della v36. `tests/carichi.js` aggiornato. Tutti i test restano verdi, compresi `population` e `legna`.
- Effetto misurato su una partita di prova (seme fisso, quindi solo un'indicazione): dopo 12 giorni 85 abitanti e 19 case contro 71 e 17 della v36.1, e nel test di 10 giorni con 4 cantieri insieme 17-18 edifici completati contro 16. Il villaggio cresce più in fretta, quindi `tests/workshops.js` impiega circa il 30% in più (più abitanti da far camminare: nelle stesse condizioni 377 s contro 288 s); a parità di giorni simulati il costo per passo è circa il 10% più alto. Grafica non provata in un browser WebGL.
- Nota su `tests/workshops.js`: con queste regole il villaggio cresce circa il 7% di più (a parità di seme, 270 e 284 abitanti contro 252 e 266 al giorno 106) e le famiglie consumano più tessuto: la sartoria cuce meno (14 e 8 cicli contro 19 e 10 con seme fisso). In due esecuzioni non fissate sulla base v42.1 il controllo "la sartoria ha cucito" è fallito (0 cicli) mentre il telaio lavorava; con semi fissi non è successo, quindi è un caso limite sensibile al caso, non un blocco, ma è da tenere d'occhio. Tutti gli altri test restano verdi (`cantieri` ora è deterministico su 3 semi).

## v45.1 – 2026-11-27
Correzione: chi lavora al giardino della legna va davvero nel bosco a raccoglierla.
- **Problema (dalla v23):** il giardino della legna produceva da solo, quindi i familiari addetti restavano tutto il tempo in casa a "curare" un giardino che non serviva a nulla.
- **Ora:** la casa con il giardino della legna non produce legna in giardino. Chi se ne occupa (`duty`) esce di casa e va a raccogliere la legna nel bosco (prima nel folto, entro 64 celle, poi anche un albero isolato) e torna con un fascio da 3. Gli aiutanti che passano in un giardino della legna non la producono più "per magia". Le altre case continuano a comprarla al mercato.
- **Scorta:** la legna è il prodotto di queste case, quindi ne tengono fino a 24 (32 con l'editto "obbligo di legna"); le altre case restano a 12 (20 con l'editto). Quando la scorta è a meno di 2 pezzi dal limite gli addetti non vanno al bosco e restano a casa.
- **Prestazioni:** l'albero scelto è sempre lo stesso per una casa, quindi lo si ricorda; se non c'è un bosco raggiungibile (o il percorso fallisce) si riprova solo dopo 20-40 s. Senza questo il test `workshops` passava da 300 s a oltre 500 s.
- Testi: il ruolo dice "Va nel bosco a raccogliere la legna", "Raccoglie legna da ardere", "Porta la legna a casa"; il pannello casa e l'editto sono aggiornati.
- **Misura** (3 mappe, semi 7, 21, 33, 3 annate): i familiari delle case della legna passano il 19-28% del tempo di lavoro nel bosco (prima 0%), con 61-97 viaggi all'annata; il resto è banco e baratto, giardino e pause quando la scorta è piena. Nessuna casa al freddo, nessuna affamata (`tests/legna.js`: felicità 92-95; legna totale in casa 89-173 secondo la partita, più di prima perché le case della legna ne tengono 24).
- Test: tutti passano. `tests/festa.js` ha dato un fallimento su 6 esecuzioni (nessuno in piazza durante la festa) prima della correzione di prestazioni, poi 7 su 7 verdi come sul remoto puro; potrebbe dipendere dal seme casuale della v42.
- Limiti: la raccolta non consuma alberi; con poca domanda di legna il tempo nel bosco scende. Grafica non verificata in un browser WebGL.

## v45 – 2026-11-27
Funzione nuova: passaggi tra lotti che diventano giardino; bordi diagonali al posto della scaletta.
- **Passaggi inutilizzati:** ogni cella di passaggio tra due lotti (a contatto con un altro lotto) che per un anno intero nessuno ha calpestato viene aggiunta al giardino accanto (fino a 3 celle per volta, tetto 36 celle, dentro la zona residenziale, solo se le porte restano raggiungibili). Il giorno-ultimo-passaggio di ogni cella non è salvato: dopo un caricamento l'anno riparte da quel momento.
- **Taglio diagonale:** quando il bordo del giardino è a scaletta (almeno due gradini da una cella) viene sostituito da un taglio a 45° che passa per gli angoli rientranti. La **staccionata** corre in linea retta lungo la diagonale (tratti dritti uniti in una sola asse) e il **terreno** del giardino è disegnato come poligono, quindi non a quadretti; le celle d'angolo tagliate spostano un po' i loro oggetti verso l'interno e non ospitano il blocco 3×3.
- `Sim.lotOutline(b)` calcola il contorno (usato da staccionata e terreno); la vecchia diagonale dei triangoli e `fenceCells` restano solo per le altre strutture (recinto dell'ovile).
- Test: `tests/lanes.js` (oltre un anno di partita: gli ampliamenti arrivano), `tests/lotti.js` (contorni chiusi, area = celle − mezza cella per angolo tagliato, 50 lati diagonali nella prova). Grafica non verificata in un browser WebGL.

## v44 – 2026-11-27
Funzione nuova: mercanti, denari e rotte commerciali con le 4 città vicine, tramite la Merceria.
- **Denari:** nuova valuta del paese (chip "Denari" in alto; cassa iniziale 80). Il paese vende e compra a denari dalle carovane; un clic sul chip, o sul tasto 💰, apre il **registro delle rotte** (pergamena). Anche il pannello della Merceria mostra i denari e rimanda al registro.
- **La Merceria è il punto di scambio:** nessun edificio nuovo. Serve una Merceria completata con un merciaio (come per i ritiri delle famiglie); senza Merceria, senza merciaio o in quarantena il commercio è fermo e il registro dice perché.
- **4 città, una per lato della mappa, rotte da sbloccare con i denari** (con una Merceria costruita): **Valmora** a ovest (60 denari: vende tessuto, abiti, pesce; compra legno, pietra, pane), **Rocca Alta** a nord (150: vende ferro, attrezzi, pietra; compra pane, carne, abiti, legno), **Porto Fiorito** a est (300: vende assi, pesce, tessuto; compra ferro, attrezzi, pietra, assi), **Campomaggio** a sud (500: vende pane, carne, attrezzi; compra tessuto, abiti, ferro, assi, pesce). Prezzi per pezzo, ±10% a ogni visita.
- **Carovane:** per ogni rotta aperta arriva una carovana (cavallo e carro) dal bordo della mappa circa ogni giorno e mezzo, di giorno e di sera, al massimo 3 insieme. Percorre i sentieri fino alla Merceria, vi resta 8 s e riparte. Se non trova la strada il registro lo segnala. Non contano tra i 5 viandanti della locanda (i mercanti della locanda, che pagano il pasto in merci, restano come prima).
- **Compravendita automatica** (due interruttori nel registro, accesi di default). Il merciaio **vende** solo le eccedenze: legno sopra 60, pietra 45, ferro 24, assi 18 dal magazzino; attrezzi, pane, tessuto e abiti (scaffali della Merceria più scorte dei magazzini) oltre 14/20/14/12 pezzi **più** il fabbisogno delle case; pesce e carne dal granaio oltre 25 più il fabbisogno. **Compra** solo ciò che manca: legno sotto 30, pietra 20, ferro 10, assi 10 (solo con una falegnameria) per il magazzino; attrezzi, pane, tessuto e abiti sugli scaffali della Merceria (sotto 8/10/6/6 e solo se le case ne hanno bisogno, poi li ritirano le famiglie come prima); pesce e carne consegnati alle case che ne hanno bisogno. Le soglie non si sovrappongono, quindi non si compra e vende lo stesso bene. Al massimo 6 pezzi per merce a visita; a ogni visita si spende al massimo metà della cassa, per poter risparmiare per le rotte.
- **Salvataggio (v40):** denari, rotte, interruttori e registro entrano nel salvataggio; i salvataggi precedenti si caricano con cassa iniziale e rotte chiuse. Le carovane in cammino si salvano come i viandanti.
- Grafica: il cavallo delle carovane ha dietro un carro; pannello della Merceria con denari e link al registro; nessun modello nuovo.
- Test: nuovo `tests/commercio.js` (simulazione: sblocco rotte, carovane verso la Merceria, vendita dagli scaffali e dal magazzino, acquisti sugli scaffali, soglie, interruttori, quarantena, merciaio assente, salvataggio e vecchi salvataggi, Merceria demolita) e `tests/commercio-render.js` (pannello, registro, carovane con DOM finto). Grafica e registro non verificati in un browser WebGL.
- Limiti: le rotte si aprono ma non si chiudono; i prezzi non dipendono da stagione o domanda; le merci vendute si prelevano in modo astratto, senza carico fisico visibile; i denari non servono ancora ad altro (le famiglie ritirano alla Merceria gratis, e tasse, stipendi e costi di costruzione sono lavori futuri).

## v43.1 – 2026-11-27
Ritocco: passaggio tra un lotto e l'altro.
- Tra due lotti (casa o giardino, anche ampliato) resta sempre **almeno una cella libera**, anche in diagonale: gli abitanti possono passare tra un lotto e l'altro. Prima l'ampliamento riempiva lo spazio fino al giardino del vicino e le staccionate si toccavano.
- Il giardino non cresce più "fino al vicino": si ferma una cella prima. Resta invariato l'ampliamento verso strade e sentieri.
- I carretti sono solo grafica (non hanno percorso proprio): il passaggio è percorribile da tutti gli abitanti; non c'è un divieto separato per i carretti.
- `tests/lotti.js`: nessuna cella di lotto a contatto con un altro lotto (nella prova 0). Grafica non verificata in un browser WebGL.

## v43 – 2026-11-27
Cambio di regole: placement organico delle case, ispirato ai villaggi medievali (analisi in `docs/insediamenti-medievali.md`).
- **Toft e croft:** la casa si appoggia a un sentiero/strada con la porta verso di esso; il giardino non ha più una forma preimpostata ma **cresce** dietro e ai lati della casa con fronte stretto (la casa sta sul fronte, il cortile davanti è piccolo), segue lo spazio libero tra sentieri, alberi, acqua e altri lotti, resta in un pezzo solo e tocca la casa.
- **Dentro la zona residenziale:** nessuna cella di giardino, neppure negli ampliamenti verso la strada, esce dalla zona residenziale.
- **Vicino ai sentieri:** il giardino preferisce le celle accanto ai sentieri e poi si allarga fino a raggiungerli (come in v40.1, ma ora sempre nella zona).
- **Aspetto:** lieve rotazione casuale delle case (±6°).
- Le forme predefinite (L, U, anello, triangolo) non vengono più usate; il codice resta per ora ma è inattivo.
- `tests/lotti.js`: giardini connessi e non rettangolari, almeno il 70% delle celle dietro/ai lati della casa (nella prova 94%), nessuna cella fuori zona, ingresso verso la strada. Grafica non verificata in un browser WebGL.

## v42.1 – 2026-11-27
Correzione: il giardino ampliato resta recintato.
- **Bug:** gli ampliamenti giornalieri (v39.1/v40.1) allargavano il giardino ma il modello 3D non veniva ricostruito: le celle nuove restavano senza staccionata e senza piante. Ora ogni ampliamento ricostruisce la casa (nuovo hook `regarden`): la staccionata ricalca il nuovo contorno e le celle nuove hanno orto/prato come le altre.
- `tests/lotti.js`: ogni ampliamento notifica la grafica. Grafica non verificata in un browser WebGL.

## v42 – 2026-11-27
Funzione nuova: mappe organiche, diverse a ogni partita.
- **Seme casuale:** ogni nuova partita genera una valle nuova (prima il seme era sempre 7 e lago, fiume, boschi, cave e ferro stavano negli stessi punti). Il numero della valle compare in un avviso all'inizio; aggiungendo `?seme=1234` all'indirizzo si rivede una mappa già giocata. Lo stesso seme dà sempre la stessa mappa.
- **Lago:** posizione, grandezza, orientamento e frastagliatura della riva cambiano; con il 40% di probabilità c'è anche uno stagno.
- **Fiume:** direzione qualsiasi (non solo da nord a sud), meandri a due onde con rumore, larghezza variabile lungo il corso, sempre due guadi in punti diversi.
- **Boschi, rocce e ferro:** soglia e scala del rumore variano (valli più fitte o più aperte); 4-6 macchie di bosco, 2-3 di roccia e 2-3 di ferro in posti diversi a ogni mappa, con almeno una macchia di bosco e una di roccia a portata di mano e il ferro a media distanza.
- **Sempre giocabile:** una mappa viene scartata e rigenerata (di norma servono 2-3 tentativi, in media circa 20 ms) se l'acqua è troppo vicina alla partenza (lago 11 celle, fiume 9), se ce n'è troppo o troppo poca, o se mancano legno, pietra o ferro raggiungibili. Entro 8 celle dal centro non ci sono mai alberi, sassi, ferro né acqua. Il centro cittadino e i tre primi abitanti restano al centro della mappa.
- Test: nuovo `tests/mappe.js` (40 semi per lago e per fiume: mappe tutte distinte, acqua che cambia posto, risorse e area di partenza, guadi, riproducibilità, simulazione che parte); gli altri test restano verdi, `tests/workshops.js` supera comunque i 4 minuti (lo faceva già prima). La grafica del terreno non è stata guardata in un browser WebGL: il terreno usa gli stessi dati di prima, ma conviene aprire qualche valle e controllare a occhio rive, guadi e macchie.
- Limiti: la scelta lago/fiume resta quella della storia (non ci sono ancora colline, ponti o mari); le mappe sono tutte 64×64 vecchi tile, la partenza è sempre al centro; non c'è ancora un modo per scegliere il seme dal menu, solo dall'indirizzo.

## v41 – 2026-11-27
Funzione nuova: la festa di paese, che si indice dalla piazza.
- **Indizione:** clic sulla piazza con fontana (completata) e pulsante "Indici la festa di paese" (servono almeno 6 abitanti). Si può annullare durante i preparativi (il legno raccolto torna al magazzino, il cibo no).
- **Preparativi:** durano 6 giorni di gioco, una stagione, cioè "un paio di settimane" con la settimana di gioco di 3 giorni (costante `FEST.prep`). In questo tempo il paese raccoglie gradualmente **8 legni** dal magazzino e **16 pezzi di cibo** dalle case che ne hanno più di 2 (la scorta di famiglia non si tocca). Se alla scadenza i preparativi sono sotto il 50% la festa slitta di un giorno, fino a 3 volte; poi si fa comunque, più modesta.
- **Festa:** comincia il giorno della scadenza dopopranzo (da f=0,54) e dura fino alla notte. Gli abitanti (anche chi lavora, bambini compresi) vanno in piazza e restano 20-50 s attorno alla piazza; ognuno partecipa una volta a festa. Chi abita entro 45 celle ha **+12 di felicità** durante la festa e **+8 per 2 giorni** dopo, in proporzione ai preparativi (q = 0..1): sale la felicità media, e quindi l'attrattiva e l'arrivo di nuovi abitanti.
- **Pausa:** dopo una festa non se ne può indire un'altra per 12 giorni (due stagioni).
- **Grafica:** durante i preparativi compaiono la catasta di legna, poi i pali con le ghirlande e i tavoli col cibo; durante la festa un falò. Pannello della piazza con giorni mancanti, legno/cibo raccolti e partecipanti.
- Test: nuovo `tests/festa.js` (indizione, annullamento, raccolta, festa, partecipanti, felicità, pausa); gli altri test restano verdi. Grafica verificata solo con DOM finto, non in un browser WebGL (posizione di tavoli, falò e ghirlande da tarare a occhio).
- **Salvataggio (v40):** la festa (preparativi, raccolta, partecipanti) si salva con la partita; al caricamento il numero progressivo delle feste viene ricalcolato (`festSeq`), così una festa nuova non viene saltata dagli abitanti. Provato in `tests/festa.js`.
- Limiti: legno e cibo si prelevano in modo astratto (senza trasporto fisico); la festa non ha ancora effetti su nascite o criminalità; più piazze hanno ciascuna la propria festa.

## v40.1 – 2026-11-27
Ritocco: il giardino nasce attaccato alla strada e la riempie fino in fondo.
- **Alla nascita:** appena posata la casa il giardino si allarga subito verso le strade vicine, riempiendo tutto lo spazio libero fino alla strada (varchi fino a 5 celle, in qualsiasi direzione, anche a gradini che seguono una strada diagonale).
- **Crescita:** il giardino riempie lo spazio fino alla strada anche oltre le 24 celle (fino a 36); la produzione conta al massimo 24 celle.
- **Più forme, meno rettangoli:** se la forma estratta non trova posto se ne provano altre due prima di ripiegare; il rettangolo semplice è più raro (10% invece di 20%).
- `tests/lotti.js`: al massimo il 30% dei lotti può avere un varco libero in linea retta fino a una strada (nella prova 4 su 24). Grafica non verificata in un browser WebGL.

## v40 – 2026-11-27
Funzione nuova: salvataggio e caricamento della partita.
- **Posti di salvataggio** nella memoria del browser: un salvataggio **automatico** (ogni minuto, quando la scheda va in secondo piano e quando la pagina si chiude) e tre **posti manuali**. Pulsante 💾 accanto ai comandi della mappa (o **Ctrl+S**, che salva nel posto 1); per ogni posto si vede data di gioco, abitanti, livello e quando è stato salvato, con Salva / Carica / Elimina e conferma prima di sovrascrivere o sostituire la partita in corso.
- **Schermata iniziale:** se esiste un salvataggio compare "Continua la partita" (carica il più recente) e "Salvataggi". Iniziare una nuova partita con un automatico già presente chiede conferma, perché lo sostituirebbe entro un minuto (i posti 1-3 non cambiano).
- **Esporta / Importa in un file `.json`:** per portare la partita su un altro dispositivo (telefono compreso) o tenerne una copia fuori dal browser.
- **Che cosa si salva:** tutta la simulazione (mappa con alberi, rocce, strade e sentieri, zone, edifici con le loro regole, abitanti con mestiere, bravura e famiglia, registro anagrafico, viandanti, scorte, editti, stagione e calendario) più livello e obiettivi, telecamera e velocità. Non si salvano i modelli 3D: si ricostruiscono dal caricamento.
- **Sicurezza:** un salvataggio rovinato, incompleto o creato da una versione più recente viene rifiutato con un messaggio e la partita in corso resta intatta (la validazione avviene prima di toccare lo stato). Se la memoria del browser è piena compare un avviso che suggerisce di eliminare un posto o esportare in un file.
- **Compatibilità futura:** il file porta `fmt` (formato, oggi 1) e la versione del gioco. Ogni versione nuova che aggiunge campi allo stato deve dare loro un valore di riserva in `Sim.importState`, così i salvataggi vecchi restano caricabili; `fmt` si incrementa solo se il formato diventa illeggibile alle versioni precedenti.
- Codice: `Sim.exportState()` / `Sim.importState(d)` in `src/sim.js` (griglie compresse a run + base64, resto JSON); interfaccia in `src/render.js` (blocco "salvataggi") e `src/head.html`.
- Test: `tests/save.js` (ciclo esporta → importa → riesporta identico byte per byte, nessun numero non finito, 15 giorni di simulazione dopo il caricamento, 12 salvataggi rovinati rifiutati con la partita intatta, hook della grafica) e `tests/save-render.js` (posti, Ctrl+S, automatico alla chiusura, memoria piena, esportazione, nessun errore nei fotogrammi dopo il caricamento). Gli altri test restano verdi.
- Limiti: interfaccia (dialogo, pulsanti, download e scelta del file) verificata solo con DOM finto, non in un browser vero: va provata aprendo il gioco, anche da telefono. Un salvataggio pesa circa 2 KB per abitante (≈170 KB a 100 abitanti): il browser concede ~5 MB per sito, quindi quattro posti bastano fino a borghi di qualche centinaio di abitanti, oltre conviene esportare in un file. Nel salvataggio non c'è un seme casuale: dopo il caricamento gli eventi casuali (nascite, malattie, arrivi) seguono strade diverse da quelle della partita originale.

## v39.1 – 2026-11-27
Ritocco: giardini generici (fissi) più belli, senza uova; ampliamento più lungo.
- **Niente uova nel giardino generico:** un giardino fisso è orto e fiori, mai galline (né animali); le celle aggiunte sono prato fiorito con cespugli e alberelli, non righe di orto.
- **Più bellezza:** ogni giardino fisso aggiunge attrattiva alla zona (0,3 + 0,05 per cella oltre le 9, raggio 6 + celle/4): più è grande, più abbellisce.
- **Ampliamento fino alla strada:** il giardino raggiunge la strada anche con un varco fino a 3 celle (prima 2), crescendo da tutto il bordo; inoltre cresce piano piano ogni giorno (circa una volta su quattro), non solo al salto di livello.
- `tests/lotti.js`: i giardini fissi non hanno uova. Grafica non verificata in un browser WebGL.

## v39 – 2026-11-27
Ritocco (solo grafica): i carretti sono solo dei magazzinieri.
- Il carretto (pietre, tronchi, minerale) lo usano soltanto gli abitanti che lavorano in un Magazzino o nel centro cittadino (`isWhWorker` in `src/render.js`). Chi non lavora al magazzino (costruttori, aiutanti, cavatori, taglialegna) porta la pietra come sasso in braccio e il legno come tronco sulla spalla; il ferro resta un blocchetto. Le assi restano sulla spalla per tutti.
- Nessuna regola di gioco cambia. `tests/carichi.js` aggiornato: carretti solo con `wh=true`, nessun carretto agli altri, controllo anche in partita.
- Grafica non provata in un browser WebGL.

## v38 – 2026-11-27
Funzione nuova: la **Merceria**, il negozio dei prodotti lavorati.
- **Che cosa vende:** attrezzi (fucina), pane (forno), tessuto (telaio) e abiti (sartoria), cioè i prodotti degli edifici che non sono materie prime né prodotti dei giardini. Pesce e carne di pescatori e cacciatori restano consegne dirette alle case; il baratto dei banchi del mercato (prodotti dei giardini) non cambia.
- **Come funziona:** con un **merciaio** al lavoro, gli addetti delle botteghe portano la merce agli scaffali della merceria (fino a 40 pezzi per merce, a carichi da 6) invece di consegnarla alle case. Le famiglie entro 135 celle mandano un adulto a ritirare ciò che manca (commissione a piedi, 3 pezzi alla volta: attrezzi se ne hanno meno di 1, pane meno di 2, tessuto per le case con sartoria meno di 2, abiti dal livello 3 meno di 1). Il testo del ruolo dice "Compra pane alla merceria" e "Porta la merce alla merceria".
- **Sarto:** la sartoria prende il tessuto dai telai oppure dagli scaffali della merceria (se aperta).
- **Rete di sicurezza:** se la merceria non c'è, non ha addetti, è in quarantena o lo scaffale di quella merce è pieno, le botteghe consegnano alle case come nella v37: nessuna filiera si blocca. Chi vive a più di 135 celle dalla merceria non può ritirare; per loro valgono baratto al mercato e consegne dirette quando lo scaffale è pieno.
- **Costi e prezzo:** 10 legno, 6 pietra, 4 assi (senza falegnameria si pagano in legno); 2 posti (1 voluto); un po' piacevole (attrattiva +0,8 entro 18 celle). La merce si ritira gratis: il gioco non ha ancora una moneta, quindi "vendere" vuol dire per ora distribuire.
- Interfaccia: voce **Merceria** nel menu Botteghe, modello 3D (tettoia rossa, pezze di stoffa, insegna con rocchetto), pannello con addetti e scaffali.
- **Scorte:** la merce delle botteghe può arrivare agli scaffali anche dalle scorte di Magazzino e Granaio (v37), non solo da quella pronta in bottega.
- Test: `tests/merceria.js` (senza merceria, con merceria aperta, scaffale pieno, sarto che usa il tessuto degli scaffali, merceria chiusa); `tests/workshops-render.js` include la merceria; gli altri test restano verdi. Grafica non provata in un browser WebGL.
- Limiti: rese, scorte (40) e soglie di ritiro sono stime da tarare; la merce non ha prezzo né moneta; chi ritira fa una sola merce per viaggio; il merciaio non esce a consegnare, sta in bottega.

## v37.1 – 2026-11-27
Ritocco: movimento più sinuoso agli angoli.
- Agli angoli del percorso l'abitante taglia dolcemente la curva (raggio 0,6 celle, al massimo 0,3 celle fuori dal centro) invece di girare di scatto sul centro della cella; il corpo ruota gradualmente verso la direzione di marcia. L'ultima cella del percorso si raggiunge sempre esattamente.
- Misura (`tests/movimento.js`, 3 giorni): scatti di direzione oltre 1 rad da 217 a 84, rotazione massima per passo da 2,4 a 1,4 rad.
- `tests/smoke-render.js`: il DOM finto ora ha `querySelector`/`querySelectorAll` (rotto dalla v37). Grafica non provata in un browser WebGL: l'effetto visivo va guardato a occhio.

## v37 – 2026-11-27
Funzione nuova: Magazzino e Granaio con regole di accettazione e massimali configurabili.
- **Un totale di 1000 unità per edificio**, condiviso fra le merci accettate (prima: 80 per merce nel Magazzino, 60 di grano nel Granaio). Per ogni merce si decide se accettarla (casella) e con quale massimale (0-1000); i massimali sommati possono superare 1000, ma l'edificio non tiene mai più di 1000 in tutto.
- **Magazzino:** materiali da costruzione (legno, pietra, ferro, assi) e prodotti degli artigiani (attrezzi del fabbro, tessuto del tessitore, abiti del sarto). **Granaio:** cibo che non viene dai giardini (grano delle fattorie, farina, pane del forno, pesce e carne di pescatori e cacciatori). I prodotti dei giardini e delle botteghe dei giardini non vi entrano mai: depositano solo gli edifici veri.
- **Pannello:** selezionando un Magazzino o un Granaio completato compare "Cosa accettare" con una riga per merce (casella, quantità contenuta, massimale) e il totale occupato su 1000.
- **Flusso dei prodotti:** gli addetti di fucina, forno, telaio, sartoria, pescatore e cacciatore portano l'eccedenza (6 pezzi o più) al Magazzino/Granaio più vicino che accetta quella merce e ha posto; se nessuno la accetta resta nell'edificio e, a scorta piena, la produzione si ferma come prima. Gli stessi addetti consegnano alle case anche la merce in scorta (prima quella pronta in bottega).
- Il **centro cittadino** resta com'era (80 per materiale, non configurabile). Con un Magazzino spento per una merce, i produttori rispettano la capacità reale: scorte piene = gli addetti aiutano gli altri. La falegnameria produce assi solo se qualche edificio le accetta.
- HUD: legno e pietra mostrano la capacità effettiva (con 1000 per Magazzino il limite non è più 80). Il mucchio di tronchi e pietre del centro si scala su un massimo di 160 per restare leggibile.
- Test: `tests/storage.js` (regole base, accettazione per merce, massimali, totale condiviso, flusso degli artigiani acceso/spento); gli altri test restano verdi. Interfaccia non provata in un browser WebGL: il pannello usa il DOM e va guardato aprendo il gioco.
- Limiti: la suddivisione fra edifici è calcolata (le scorte restano un contatore per merce: il centro tiene ciò che non è stato trasferito, il resto si riempie per merce e per edificio in ordine di costruzione) e il prelievo dalle scorte per le consegne è astratto, non un trasporto dal magazzino; con i nuovi limiti da 1000 va ritarato il bilanciamento (taglialegna e cave si bloccano molto più tardi). La farina nel Granaio si aggiunge alla capacità dei mulini.

## v36.1 – 2026-11-27
Ritocco: nelle zone di Caccia e Pesca le bandiere sono sostituite da icone esplicative.
- Le bandiere arancioni e azzurre non ci sono più: al loro posto un'icona tonda sempre rivolta alla camera, **arco e freccia su fondo arancione = caccia**, **pesce su fondo azzurro = pesca**. Le celle colorate restano come prima (arancione boschi per la caccia, azzurro rive per la pesca).
- Testi aggiornati (messaggio del tasto zone 🏹 e suggerimento del pulsante). Nessun cambio di regole di gioco.
- Grafica verificata solo con test a DOM finto, non in un browser WebGL (dimensione e posizione delle icone da tarare a occhio).

## v36 – 2026-11-27
Funzione nuova: l'ovile nasce dentro la zona Pascolo, la zona crea un recinto e le pecore restano dentro.
- **Posa solo nel pascolo:** l'ovile (del giocatore o fondato da una famiglia) si può costruire solo con tutta l'impronta dentro una zona Pascolo; altrove la posa è rifiutata con il motivo ("L'ovile va costruito dentro una zona Pascolo: disegnala prima (tasto P)").
- **Recinto:** quando l'ovile è completato, la zona Pascolo contigua (impronta compresa, fino a 90 celle libere) diventa il suo recinto, con una staccionata che ne segue tutto il contorno e un varco davanti all'ingresso dell'ovile. Prima il pascolo era un insieme di celle sparse entro 9 celle dall'ovile, senza confini.
- **Pecore dentro:** nel recinto compaiono da 2 a 9 pecore (secondo il pascolo libero) che passeggiano di cella in cella solo tra le celle del recinto, mai fuori né sull'ovile. Il pastore porta le pecore a brucare in quelle celle e produce la lana come prima.
- Testi aggiornati (zona Pascolo, scheda e costo dell'ovile, messaggio quando il pascolo è finito: "allarga la zona Pascolo intorno all'ovile").
- Test: nuovo `tests/ovile.js` (posa rifiutata fuori dal pascolo, impronta e recinto contigui, 6000 passi di pecore senza uscite, pastore e lana). Gli altri test restano verdi. Recinto e pecore verificati solo con DOM finto, non in un browser WebGL.
- Limiti: il recinto è un confine visivo e fissato al completamento (se dopo si disegna altro pascolo accanto, non si allarga); i passanti non lo trattano come ostacolo. Se una strada o un ostacolo taglia il pascolo, il recinto comprende solo la parte contigua all'ovile.

## v35.1 – 2026-11-27
Ritocco: giardino triangolare con taglio diagonale.
- Il bordo del triangolo non è più a scaletta: la staccionata corre in linea retta a 45° da un angolo all'altro e taglia in diagonale le celle di bordo (le cellette di bordo spostano un po' i loro oggetti verso l'interno).
- Il blocco 3×3 di orto/animali/bottega non usa le celle tagliate; l'ampliamento non cresce oltre il taglio diagonale.
- `tests/lotti.js`: nei triangoli tutte le celle stanno dentro il taglio, che passa per almeno 4 celle ed è a 45°. Grafica non verificata in un browser WebGL.

## v35 – 2026-11-27
Funzione nuova: edifici lavorativi, assi di legno e ovile con pastori.
- **Assi di legno:** terzo materiale di cantiere (chip "Assi" in alto, costo con swatch giallo). La **Falegnameria** trasforma 1 legno in 2 assi ogni 6 s per falegname (scorta max 24; non consuma l'ultimo legno se il magazzino è sotto 10, salvo cantieri che aspettano assi). Servono a scuola, ospizio, chiesa, mulino, locanda, magazzino (e alle nuove botteghe, taverna e sala). **Senza falegnameria le assi si pagano in legno** (2 legni per asse), quindi nessun cantiere si blocca; il costo si fissa quando si piazza l'edificio.
- **Bottega del muratore:** i muratori portano i materiali ai cantieri e costruiscono il 60% più in fretta.
- **Botteghe vere, più produttive di quelle dei giardini** (ogni addetto lavora a cicli dentro l'edificio, la merce resta in magazzino e un addetto la porta alle case che ne hanno più bisogno entro 135 celle): **Fucina del fabbro** (1 ferro → 3 attrezzi ogni 10 s), **Forno del panettiere** (1 farina → 3 pane ogni 8 s), **Telaio del tessitore** (1 lana → 2 tessuto ogni 9 s), **Sartoria** (1 tessuto → 2 abiti ogni 10 s), **Capanna del pescatore** (2 pesci ogni 7 s; serve acqua vicina; non d'inverno col ghiaccio), **Capanna del cacciatore** (2 carne ogni 8 s; serve un bosco fitto; dimezzata d'inverno). La bottega di un giardino produce 1 pezzo ogni ~30 s: l'edificio rende da 3 a 7 volte tanto.
- **Ovile costruibile dal giocatore**, con pastori (prima nasceva solo dalle famiglie, senza addetti propri): il pastore porta le pecore al pascolo e produce la lana per il telaio. Servono celle di zona Pascolo libere intorno. Gli ovili fondati dalle famiglie restano serviti dai loro membri.
- **Taverna** (taverniere: +4 felicità entro 36 celle) e **Sala delle feste** (musicante: +6 entro 45 celle), solo se hanno addetti.
- **Effetti in casa:** con attrezzi in casa il giardino rende il 10% in più; dal livello 3 gli abiti danno +3 di felicità.
- Interfaccia: nuova categoria **Botteghe** nel menu; modelli 3D per ogni edificio; pannelli con addetti, merce pronta e motivo se non producono; il cantiere mostra le assi portate.
- Test: `tests/workshops.js` (simulazione: assi, muratori, fucina, forno, ovile+telaio+sartoria, pesca, caccia, taverna e sala) e `tests/workshops-render.js` (modelli e pannelli con DOM finto); gli altri test restano verdi. Grafica non provata in un browser WebGL.
- Limiti: le materie prime delle botteghe si prelevano in modo astratto (ferro e farina dalle scorte, lana dagli ovili entro 135 celle, tessuto dai telai) senza trasporto fisico; rese e scorte sono stime da tarare.

## v34.1 – 2026-11-27
Ritocco (solo grafica): sentieri curvi.
- I sentieri nati dal passaggio degli abitanti non si disegnano più come segmenti dritti a gradini tra celle: le celle in fila si ammorbidiscono (media coi vicini, due passate) e ogni tratto è una curva con tangente continua; capi e incroci restano fermi. Le diagonali ridondanti vengono ignorate.
- Valido per tutti e quattro i livelli. Le strade tracciate dal giocatore restano come prima. Nessuna regola di gioco cambia (`curveOn` in `src/render.js`).
- Provato su un percorso a gradini in un canvas reale (gradini → linea morbida, angolo arrotondato); nel gioco intero non provato in un browser WebGL.

## v34 – 2026-11-27
Funzione nuova (solo grafica e testi): carichi visibili per chi costruisce e per chi lavora al magazzino.
- **Chi costruisce va al magazzino a prendere i materiali:** la regola c'era già (magazzinieri, aiutanti e adulti senza lavoro vanno a mani vuote al magazzino, prelevano e portano il carico al cantiere); ora si vede. Nella scheda il ruolo dice "Va al magazzino a prendere il legno/la pietra per il cantiere" e poi "Porta il legno/la pietra al cantiere".
- **Carichi diversi:** il legno per un cantiere si porta come **assi** (fascio di tre tavole sulla spalla); il legno appena tagliato come **tronco** sulla spalla; la pietra per un cantiere e quella raccolta alla cava come **carretto di pietre**, spinto davanti con le ruote che girano; la pietra che il cavatore porta alla cava è un **sasso** in braccio; molto legno (3-4 pezzi) o il trasferimento tra magazzini va in un **carretto di tronchi**, il ferro in un **carretto di minerale**. Gli altri carichi (verdura, acqua, grano, legna da ardere ecc.) restano il blocchetto colorato di prima.
- **Stessa grafica per tutti:** il modello lo sceglie `loadKind()` dal carico e da ciò che l'abitante sta facendo, quindi magazzinieri e costruttori hanno gli stessi carichi. I pezzi nel carretto sono quelli raccolti (1-4); per cantiere e trasferimento il carretto è pieno.
- Nessuna regola di gioco cambia (`sim.js` cambia solo i testi di `roleText`). I modelli si creano alla prima volta che servono, per non appesantire chi non porta nulla.
- Nuovo test `tests/carichi.js`: tabella dei carichi e, su una partita di 6 giorni, controllo che sia i magazzinieri sia gli altri costruttori vadano al magazzino a mani vuote e portino al cantiere assi o carretto di pietre. Grafica non provata in un browser WebGL (i test di render usano un THREE finto): da guardare aprendo il gioco; misure e posizioni del carretto e delle assi sono stime da ritoccare a vista.

## v33 – 2026-11-27
Funzione nuova: lotti organici (casa + giardino non più rettangoli).
- **Forme del giardino:** a lato, a L, a ferro di cavallo, intorno alla casa (anello) o triangolare; la casa resta un rettangolo da 3×3 a 6×4. Il giardino iniziale ha 9-24 celle, forma specchiata/ruotata a caso.
- **Ingresso:** una cella libera accanto al lotto, di preferenza accanto alla casa e sulla/verso la strada già tracciata.
- **Ampliamento del giardino:** cresce da qualunque cella di bordo verso strada o vicini (fino a 3 celle), sempre entro 24 celle totali.
- **Produzione proporzionale alla grandezza:** il raccolto sale del 25% per ogni cella oltre le 9 (giardino da 24 celle = 4,75× uno da 9).
- **Grafica:** il blocco 3×3 (o 2×2 in scala, o 1 cella) più centrale regge orto/animali/bottega, le altre celle sono come gli ampliamenti; la staccionata ricalca la forma, si interrompe lungo la casa e davanti al cancello. Pannello: forma e celle del giardino.
- Test: `tests/lotti.js` riscritto (connessione, porta adiacente, 9-24 celle, varietà di forme, ingresso verso la strada). Grafica non verificata in un browser WebGL.

## v32 – 2026-11-27
Funzione nuova: bravura nei mestieri.
- Chi lavora in un edificio prende quel mestiere (come prima) e ne accumula **esperienza**: un livello ogni 1800 s di lavoro (circa 1,2 per annata), da Apprendista (0) a Maestro (4). Chi eredita il mestiere di famiglia parte da Praticante (1).
- Ogni livello dà **+12% di resa** nel proprio mestiere (taglio, cava, aratura, pascolo, piantagione, mulino); il maestro della scuola istruisce più in fretta.
- **Preferenza nei posti:** nell'assegnazione dei lavori chi è bravo in un mestiere è più portato a riprenderlo (bonus per livello) e meno propenso ad accettarne un altro; gli altri abitanti, di conseguenza, vengono scelti meno per quell'edificio finché c'è uno specialista libero. La bravura si conserva se si cambia mestiere.
- Scheda: sezione "Bravura" con livello e avanzamento; registro: "Diventa esperto/provetto/maestro...". Pannello Abitanti: bravura media e numero di maestri.
- Misura (`tests/population.js`, 4 annate): bravura media 0,9 dopo 2 annate e 1,3-1,4 dopo 3-4 (il ricambio generazionale la tiene bassa), nessun maestro in quella prova. Limiti: la preferenza agisce solo quando un posto si libera (nessuno viene spostato di mestiere in corso d'opera); l'infermeria e la locanda non hanno ancora un bonus di resa. Grafica non provata in un browser WebGL.

## v31.1 – 2026-11-27
Ritocco: mercato più affollato, banchi più piccoli.
- **Banchi 2×2 celle** (prima 3×3): il modello 3D è rimpicciolito (86%) e ora è chiaramente più piccolo di una casa.
- **Mercato più fitto:** i banchi si posano cella per cella (prima su una griglia a passo 2) e vicino al centro del mercato, con poca casualità: nella prova (`tests/mercato.js`, 40 giorni, 26 banchi) sono affiancati, senza spazio vuoto tra l'uno e l'altro. Restano posati solo dove c'è un accesso raggiungibile e senza bloccare l'ingresso di una casa.
- Nuovo test `tests/mercato.js` (tutti 2×2, nessuna cella occupata due volte, distanza media dal banco più vicino). `tests/legna.js` e gli altri test veloci invariati. Grafica non provata in un browser WebGL.

## v31 – 2026-11-27
Cambio di regole: vicinanza tra casa, lavoro e servizi.
- **Scontento da pendolarismo:** chi lavora a più di 30 celle da casa perde felicità (0,4 per cella oltre la soglia, al massimo 25).
- **Traslochi più comodi:** chi cerca casa (giovani adulti che escono dalla famiglia, nuovi arrivati) preferisce le case vicine al lavoro (o ai posti di lavoro liberi), al pozzo e alla chiesa (dal livello 2). Un adulto non capofamiglia che lavora lontano, o vive senza pozzo o chiesa vicini, può trasferirsi in una casa con posto libero più comoda (vantaggio minimo 2,5 punti, pausa di 4 giorni).
- Pannello Abitanti: "Casa e lavoro" (distanza media, quanti lavorano lontano). Scheda: distanza casa-lavoro con avviso.
- Misura (`tests/population.js`, 4 annate, stessa mappa con e senza traslochi): distanza media a fine prova 27 contro 30 celle; l'effetto dei traslochi è modesto perché poche case hanno posto libero. L'effetto principale è lo scontento. Grafica non provata in un browser WebGL.

## v30 – 2026-11-27
Cambio di regole: il CAP degli abitanti dipende dall'attrattiva.
- **CAP = posti delle case + bonus di attrattiva.** Attrattiva A = (felicità media/100) ÷ (1 + adulti senza lavoro/10): direttamente proporzionale alla felicità, inversamente al numero di adulti non impiegati (sani, né in un mestiere né in servizio). Bonus = A × 0,3 × posti delle case.
- Se i posti delle case sono finiti, i nuovi arrivati per attrattiva si sistemano in case già occupate, fino a +2 oltre il limite (sovraffollamento: meno spazio nella felicità, più malattie).
- Pannello Abitanti: "Posti nelle case", "Bonus di attrattiva", "Adulti senza lavoro", "Attrattiva"; `Abitanti x/y` usa il CAP totale.
- Misura (`tests/population.js`, 4 annate): bonus di soli 2-6 posti perché in quella mappa restano molti adulti senza lavoro (36-98): dare lavoro alza l'attrattiva. Le costanti `ATT_U` e `ATT_K` sono da tarare. Grafica non provata in un browser WebGL.

## v29 – 2026-11-27
Funzione nuova: case e giardini di dimensioni diverse; l'ingresso guarda la strada.
- **Case** da 3×3 fino a 6×4 celle (anche ruotate, quindi 4×6): le più piccole sono le più frequenti. Il modello 3D si allunga su un lato; se la lunghezza è 5 o 6 si affiancano due moduli (casa a schiera).
- **Giardini** che nascono da 3×3 a 4×4 e, salendo di livello, si allargano verso la strada fino a un massimo di **4×6 (24 celle)**. Il giardino con le piante, la bottega o la legna sta nell'angolo; le altre celle hanno lo stesso aspetto degli ampliamenti, e la staccionata le racchiude tutte.
- Casa e giardino sono due rettangoli affiancati e occupano solo le loro celle (prima un unico blocco 3×3 + 3×3).
- **Ingresso verso la strada:** se accanto alla casa (a due celle dal lato) c'è una strada o un sentiero, la porta si apre su quel lato, e il punto di costruzione viene preferito se la porta può guardare una strada. Con più lati vince quello con più strada.
- Pannello casa: mostra la dimensione della casa e il numero di celle del giardino (massimo 24).
- Test: `tests/lotti.js` (dimensioni nei limiti, nessuna cella occupata due volte, porta accanto alla casa, ingresso verso la strada nell'80% dei casi con una strada accanto: nella prova 16 su 17; l'unico caso contrario aveva la cella di porta sul lato della strada già occupata). Grafica verificata solo con DOM finto, non in un browser WebGL.

## v28 – 2026-11-27
Funzione nuova (solo interfaccia): **pannello dettagli Abitanti e Felicità**.
- Cliccando il chip **Abitanti** o il chip **Felicità** del cruscotto (anche da tastiera, Invio o Spazio) si apre una pergamena con due schede, che si aggiorna mentre il gioco gira. Si chiude con Chiudi, Esc o un clic fuori; se è aperta anche la scheda di un abitante, Esc chiude prima quella.
- **Abitanti:** totali su posti, bambini, adulti, istruiti, malati (☣ in epidemia), occupati; ripartizione per età, per mestiere e per livello di casa; nascite, viandanti diventati abitanti, partenze per infelicità, morti in tutto e per causa, trasferimenti tra case; elenco di tutti gli abitanti per famiglia con età, mestiere e felicità (clic sul nome = scheda abitante).
- **Felicità:** media, scontenti, malati, brontoloni e litigiosi; distribuzione in cinque fasce; media dei quattro bisogni delle case (cibo, casa, acqua, chiesa) con barre; quante case hanno ciascun problema (cibo, acqua, freddo, legna, rumore, sovraffollamento, chiesa lontana); un suggerimento sul bisogno più debole; i dieci più scontenti con il motivo.
- Nessuna regola di gioco cambia (`sim.js` invariato). Nuovo test `tests/pop-panel.js` (due schede su una partita vera: contenuto, lista completa, nomi resi innocui, aggiornamento e chiusura). Grafica verificata solo con DOM finto, non in un browser WebGL.

## v27 – 2026-11-27
Funzione nuova: botteghe del giardino ben visibili e aperte anche in un secondo momento.
- **Grafica:** il giardino che diventa bottega ha ora un piccolo laboratorio riconoscibile, con insegna colorata: **fabbro** (tettoia, fucina con fuoco, incudine su ceppo, martello, insegna ruggine), **panettiere** (forno a cupola con fuoco e camino, tavolo con pagnotte, insegna dorata), **tessitore** (telaio con tessuti colorati, balle di lana, insegna blu), **sarto** (tenda a strisce rosse e crema, manichino, rotoli di stoffa, insegna rossa). L'orto perde una fila per fare posto; pecore e galline si spostano.
- **Regole:** un giardino normale (non fisso, non della legna) può diventare bottega **anche dopo**, ogni giorno con probabilità 25%, appena la casa ha il livello e compare la filiera: fabbro dal livello 3 con una miniera, tessitore dal livello 3 con un ovile, sarto dal livello 4 se c'è un tessitore, panettiere dal livello 4 con un mulino. Prima la scelta avveniva solo nel momento del miglioramento.
- Pannello casa: indica il mestiere (fabbro, panettiere, tessitore, sarto) e, per chi non è ancora bottega, da quale livello e con quale filiera potrà diventarlo.
- Test: `tests/shops.js` (nessuna bottega prima del livello giusto né nei giardini fissi o della legna; dopo miniera, ovile e mulino compaiono fabbri, tessitori, sarti e panettieri). Grafica verificata solo con DOM finto, non in un browser WebGL.

## v26 – 2026-11-27
Funzione nuova: istruzione utile, chiesa nella giornata, giorno più lungo.
- **Istruzione:** chi sa leggere e scrivere lavora il 25% meglio (raccolta, giardino) e consuma meno cibo (25% dei pasti non toglie nulla dalla scorta). La scheda lo dice.
- **Chiesa nella giornata:** dal livello 2 (non più dal 4) ogni abitante va in chiesa una volta al giorno la sera, dopo il pozzo (dal livello 3). Chi ha pregato negli ultimi 2 giorni ha +6 di felicità.
- **Giorno più lungo:** `DAY` passa da 100 a 150 s, per dare tempo a scuola, pozzo, chiesa e cammino. Invecchiamento (`AGEY` 360 s per anno di vita, annata = 3600 s = 10 anni) e durata delle malattie seguono il giorno; produzione dei giardini, rischi di morte, malattie, contagio e immigrazione sono riportati ai ritmi per giorno di prima (`TK`). Le stagioni durano quindi 900 s a velocità 1.
- Test: `population.js` e `legna.js` usano `Sim.YEARL`. Confronto 4 annate, stessa mappa: popolazione finale 209 → 207, morti 84 → 80 (di fame 42 → 27), felicità media 68 → 78, partenze 13 → 4. Grafica non provata in un browser WebGL.

## v25 – 2026-11-27
Funzione nuova: **livello 5 (Palazzo)**. La qualità della zona decide il salto dal livello 4 al 5.
- Una Casa signorile (livello 4) diventa **Palazzo** (livello 5) solo se la zona ha qualità **ottima**: attrattiva 3 o più (la scritta "Ottima" del pannello). Restano richiesti, come sempre, i requisiti dei livelli precedenti (cibo, acqua, legna, chiesa, scuola vicina). Chiese, pozzi, piazze, statue e aiuole alzano la qualità; cave, miniere e taglialegna la abbassano.
- Palazzo: 7 abitanti, costo di miglioramento legno 8 e pietra 14, due modelli 3D (torri d'angolo con cono di ardesia e mastio; oppure ali con salone centrale e torrette).
- Cibo: per i livelli 3 e 4 servono 3 tipi di cibo (non 4): il numero cresce fino a 3.
- Pannello casa: nuovo indicatore "Zona" dal livello 4 e requisito nell'elenco "Per migliorare". Obiettivi dei livelli: le case di livello 5 contano anche per quelle di livello 2 e per le "due case signorili".
- Test: `tests/tier.js` verifica anche che nessuna casa passi al livello 5 senza qualità di zona (mappa lago, seme 7, 30 giorni con pozzo, chiesa, scuola, piazza: le case a livello 4 restano sotto 3 di attrattiva, quelle a livello 5 sono tutte sopra 3,6). Grafica verificata solo con DOM finto, non in un browser WebGL.

## v24 – 2026-11-27
Cambio di regole: requisiti per far salire di livello le case (cumulativi: ogni livello richiede anche quelli precedenti).
- **Capanna → Casa (livello 1):** almeno 1 tipo di cibo, acqua (pozzo entro 30 celle) e scorta di legna da ardere.
- **Casa → due piani (livello 2):** in più la chiesa vicina (54 celle) e 2 tipi di cibo.
- **Due piani → signorile (livello 3):** in più una scuola vicina (45 celle, nuova costante `SCHOOL_R`) e 3 tipi di cibo.
- Non bloccano più la salita: quiete della zona, attrezzo di ferro e caldo d'inverno (la legna resta richiesta). Il costo in materiali resta.
- Pannello casa: elenco "Per migliorare" e indicatori (Cibo con il numero di tipi, Scuola dal livello 3) aggiornati; suggerimenti di chiesa e scuola aggiornati.
- Grafica: quando il giardino si amplia, la staccionata segue il contorno di tutto il giardino (base + ampliamenti) e non resta più chiusa sul quadrato originale; le celle aggiunte hanno lo stesso aspetto del giardino base (orto a file, fiori nei giardini fissi), senza piastra di terra.
- Test: `tests/tier.js` (nessun salto senza i requisiti; senza scuola nessuna casa supera il livello 3). Grafica verificata solo con DOM finto e con un controllo geometrico della staccionata, non in un browser WebGL.

## v23 – 2026-11-27
Funzione nuova: la legna da ardere è una specializzazione del giardino. Sostituisce la "legnaia in giardino" della v22.1.
- Ogni giardino ha **una sola coltura**: orto, galline, allevamento oppure **legna da ardere**. Il giardino della legna non produce ortaggi né uova, e non diventa mai allevamento né bottega.
- Circa il 12% delle case (una ogni 8) ha il giardino della legna. Compare solo se esiste una zona mercato, dopo le prime due case, che coltivano cibo: la famiglia vive di baratto e parte con una piccola scorta di ortaggi. Prima era circa il 30%, ma con una sola merce che serve poco i giardini della legna restavano senza cibo.
- La legna la produce il giardino (come le altre colture): non c'è più la commissione verso gli alberi. Chi non ha il giardino della legna la compra al mercato. Pesca e caccia restano attività secondarie, indipendenti dal giardino, e la casa senza specializzazione ha attività secondaria "nessuna".
- **Cucina tutto l'anno**: fuori dall'inverno ogni casa brucia 1 legna ogni 2 giorni (d'inverno 1 al giorno come prima, per il caldo). Le case comprano legna al mercato in tutte le stagioni. Serve a dare ai giardini della legna una domanda che li sfami.
- Editto "obbligo di legna": ora raddoppia la scorta di legna voluta da ogni famiglia (che la compra al mercato); i giardini della legna ne accumulano fino a 20. Non fa più raccogliere nessuno.
- Grafica: il giardino della legna ha catasta con tettoia, ceppo con ascia, tronchi sparsi e alberelli al posto di orto o galline (anche nelle celle di ampliamento); il pannello casa riporta "legna da ardere" come giardino. Tolta la legnaia aggiunta in v22.1.
- Misura (`tests/legna.js`, mappa lago, seme 7, 3 annate): 4 case su 27 con il giardino della legna, di cui al massimo 1 affamata; felicità media 88-89 (prima della modifica 94-95); legna totale 50-117 (prima circa 270-312); nessuna casa al freddo. Parte grafica/UI verificata solo con DOM finto, non in un browser WebGL.
- Note: nella prima annata molte case sono sotto la scorta di legna voluta (la flag "Legna" è spesso spenta); la felicità media resta qualche punto sotto la v22.1.

## v22.1 – 2026-11-27
Ritocco grafico (nessuna regola di gioco cambia).
- **Giardino fisso** (il ~35% di giardini che non diventano allevamento né bottega): staccionata chiara, bordo di fiori e un alberello da frutta, così si riconosce dall'alto. Il pannello casa dice "giardino fisso".
- **Casa col giardino della legna**: legnaia con tettoia e ceppo con ascia dentro il giardino (l'orto perde una fila per fare posto). Il pannello casa riporta "legnaia in giardino".
- Nessun guadagno dalla vendita della legna: resta baratto.

## v22 – 2026-11-27
Funzione nuova: felicità degli abitanti e tratti negativi.
- La **felicità** (ex "benessere") di ogni casa dipende ora da quattro bisogni: cibo (30), casa (25: caldo, legna, quiete, spazio), acqua (25) e chiesa (20, **solo dal livello 2**; ai livelli bassi il punteggio si calcola sugli altri tre). Il pannello casa e la scheda mostrano il dettaglio dei bisogni.
- Felicità per abitante: quella della casa, meno 15 se malato, meno il carattere. HUD: "Felicità" con media e numero di tristi.
- Conseguenze: sotto 35 si lavora all'80%; sotto 25 per un giorno e mezzo l'abitante **lascia il paese** (mai sotto gli 8 abitanti; ruolo e lavoro passano come alla morte).
- **Tratti negativi** (circa 35% degli abitanti, ereditabili dai genitori al 35%): Pigro (lavoro 60%), Cagionevole (malattie ×2), Brontolone (−18 felicità), Litigioso (−6 e abbassa la felicità dei familiari). Compaiono nella scheda e nel registro.
- Test: `tests/population.js` stampa felicità media, tristi, partenze e tratti.

## v21.3 – 2026-11-27
- Costruzione in parallelo: un cantiere con tutti i materiali ottiene subito almeno un costruttore, mentre gli altri abitanti continuano a portare materiali agli altri cantieri (prima si portava tutto e solo dopo si costruiva). Prova con 6 edifici: primo cantiere avviato dopo 28 s invece di 509 s, 6 edifici finiti entro 600 s invece di 3.

## v21.2 – 2026-11-27
- Correzione: taglialegna e cava restavano senza addetti perché ogni casa assegnava tutti i suoi adulti ai lavori di giardino/banco ("servizio"), e con molti bambini non restava nessun adulto libero. Ora, se un mestiere produttivo è scoperto, ogni casa lascia almeno un adulto libero per il lavoro.

## v21.1 – 2026-11-27
- Etichetta della versione accanto al titolo in alto a sinistra (letta da `VERSION` durante la build). `build.sh` genera anche `dist/artifact.html` per la pagina claude.ai.

## v21 – 2026-11-27
Unione di due linee sviluppate in chat parallele a partire dalla v19 (la v18 e la v19 non erano mai state caricate qui).
- Da v18: controlli touch/mobile (gesti a due dita, barra di conferma ✓/✕, layout adattivo).
- Da v19: sentieri a 4 livelli di usura.
- Popolazione: malattie (febbre, flusso, peste) con contagio, immunità e cura all'**Ospizio** (erborista entro 45 celle); epidemie; quarantena.
- Famiglie: mestiere ereditato dal capofamiglia (a 14 anni), eredità della casa, uscita dalla casa dei genitori, registro per ogni abitante.
- **Scheda** dell'abitante (nome, famiglia, nascita, genitori, figli, registro eventi).
- Editti (ora 6): vieta avanzamento, blocca immigrazione, bonus nascite, scuola obbligatoria, quarantena, obbligo di legna.
- Benessere (0–100) per casa; la **legna da ardere per casa** (fabbisogno 4 in autunno/inverno, 2 altrove) conta nel benessere.
- Tempo: 1 anno di vita = 240 s; "annata" = 10 anni di vita.
- Da altra chat: ~35% di case con giardino "puro" (non diventano allevamento né bottega); la legna la raccolgono le case col giardino della legna (almeno ~30%), le altre la comprano al mercato; l'editto di obbligo di legna fa raccogliere tutti; fix del pulsante musica (perdeva lo stato "on").
- Correzioni: pannelli di locanda e scuola oscurati dal ramo generico; `<meta viewport>` duplicato; test rimessi in funzione (finto DOM aggiornato).
- Note: bilanciamento da rivedere (legna in forte eccesso, molti bambini). Parte grafica/UI verificata solo con DOM finto, non in un browser WebGL.


## v17.1 – 2026-11-27
- Correzione per `index.html` standalone: mancava il reset `[hidden]` (aggiunto dalla piattaforma solo alla pagina pubblicata), quindi il pannello "Continua" restava sempre visibile, bloccava i clic e faceva avanzare i livelli a ogni clic. Aggiunti anche doctype, charset e viewport.

## v17 – 2026-11-27
- Il giardino ampliato di una casa segue la coltura del giardino (galline ora visibili nelle espansioni).
- Specializzazioni: a ogni salita di livello la casa può cambiare ruolo (allevamento, telaio, artigiano, sarto, panificio) con controllo di domanda e saturazione; ruoli in eccesso tornano al giardino.

## v16 – 2026-11-26
- Editti (📜): "Vieta l'avanzamento delle Case", "Blocca l'immigrazione", emissione e ritiro.
- Età per ogni abitante, nascite, crescita e morte; scuola con maestro; cimitero costruibile solo dal pannello della chiesa.
- Soglia di espansione del giardino a 3 celle piccole.

## Fino a v15 (sintesi)
- Griglia 192×192, zone, strade che nascono dai passaggi, trasporto fisico dei materiali, lavori e zone di lavoro, magazzini, fattorie, mercato con baratto, stagioni, locanda, filiera tessile, decorazioni, pozzo 2×2, rotazione edifici con ingresso, case con giardino a 4 livelli e 16 aspetti.
