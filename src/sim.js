const Sim=(function(){
'use strict';
// v77: la mappa è di 128×128 tile (era 64×64); dalla v79 il giocatore può scegliere la mappa normale (64×64) dal menu (`bv_mt` in localStorage, il gioco si ricarica). Nei test su Node (senza browser) resta di 64×64, così le coordinate fisse dei vecchi test valgono ancora:
// con BV_MT=128 anche i test usano la mappa grande (tests/mappe.js, falde.js, mare.js e grande.js lo fanno). W cresce con la mappa: una cella misura sempre 2/3 di unità.
const SC=3,MT=(typeof process!=='undefined'&&process.versions&&process.versions.node)?(+process.env.BV_MT||64):(()=>{try{return localStorage.getItem('bv_mt')==='64'?64:128;}catch(e){return 128;}})(),CT=MT/2,CEN=CT*SC,N=MT*SC,W=MT*2,CS=W/N;
// Sentieri a livelli (v19): 0 erba, 1-3 terreno che si scolorisce, 4 sentiero vero. NEEDP[L] = passaggi necessari nella finestra del livello L per salire a L+1; DUR[L] = secondi di durata del livello L prima di scendere a L-1.
const PATH=3,ROADT=20,WMAX=28,MAXP=4,NEEDP=[1,2,4,8],DUR=[0,20,40,80,240],PCOST=[1,0.92,0.8,0.62,0.5],PSPD=[1,1.04,1.1,1.2,1.25];
// v26: il giorno dura DAY secondi (era 100). TK riporta ai ritmi 'per giorno' di prima i fenomeni calcolati a ogni secondo (produzione, malattie, rischi, immigrazione).
// v58: il giorno dura 300 s (era 150) ma la notte resta di 27 s (9 dopo la mezzanotte + 18 prima): in percentuale è il 9% del giorno invece del 18%. Le ore del giorno si ridistribuiscono sui 273 s restanti (tabella TL più sotto).
const DAY=300,DK=DAY/100,TK=100/DAY,STORE_CAP=1000,CENTER_CAP=30,BUFCAP=8,GRAIN_CAP=1000,FLOUR_CAP=40,SAPLING_T=140;
const TYPES=['veg','eggs','grain','fish','meat','game','berries','bread'];   // v97: le bacche sono un cibo a sé (solo nelle case, raccolte dalle famiglie)
const GN={veg:'ortaggi',eggs:'uova',grain:'grano',fish:'pesce',meat:'carne',game:'selvaggina',berries:'bacche',bread:'pane',firewood:'legna da ardere',tools:'attrezzi',iron:'ferro',flour:'farina',wool:'lana',cloth:'tessuto',clothes:'abiti'};
const GOODS=TYPES.concat(['firewood','tools','iron','flour','wool','cloth','clothes']);
const TRADE=TYPES.concat(['firewood','tools','cloth','clothes']);
const CAPS=[3,4,5,5,5],MERGE_CAP=2,LV_JOY=[0,1,2,4,6],MAXLV=5,QUAL5=3,WELL_R=30,CHURCH_R=54,SCHOOL_R=45,KEEP=2,LVNAME=['Capanna','Casa','Casa a due piani','Casa signorile','Palazzo'];
// v88: catena sacra Cappella → Chiesa → Pieve → Abbazia → Cattedrale. r = raggio di servizio (celle), w = peso presso la Curia, tier = gradino.
// «church» nelle ricerche (countDone, nearDone, nearestOf) è una categoria: vale per tutti gli edifici sacri, ciascuno col suo raggio.
const SAC={chapel:{r:36,w:.5,tier:1},church:{r:CHURCH_R,w:1,tier:2},parish:{r:66,w:1.5,tier:3},abbey:{r:78,w:2.5,tier:4},cathedral:{r:96,w:4,tier:5}};
const isT=(b,t)=>t==='church'?!!SAC[b.type]:b.type===t;
const BT={
  wood:{name:'Taglialegna',w:6,h:6,cost:{wood:6,stone:0},time:8,slots:3,want:2,need:'tree'},
  quarry:{name:'Cava di pietra',w:6,h:6,cost:{wood:8,stone:0},time:10,slots:3,want:2,need:'rock'},
  mine:{name:'Miniera di ferro',w:6,h:6,cost:{wood:10,stone:6},time:12,slots:3,want:2,need:'ore'},
  forester:{name:'Guardaboschi',w:6,h:6,cost:{wood:6,stone:0},time:7,slots:2,want:1},
  store:{name:'Magazzino',w:6,h:6,cost:{wood:20,stone:4},time:12,slots:6,want:6}, // v173: sempre 20 legni e 4 pietre, mai assi: le assi si conservano solo nei Magazzini, quindi il primo non può chiederle (e tutti costano uguale)
  granary:{name:'Granaio',w:6,h:6,cost:{wood:10,stone:2},time:9,slots:4,want:2},
  mill:{name:'Mulino',w:6,h:6,cost:{wood:10,stone:5,planks:4,lime:3},time:12,slots:2,want:1},
  inn:{name:'Locanda',w:9,h:6,cost:{wood:14,stone:8,planks:6},time:14,slots:2,want:1},
  // v32: ovile costruibile dal giocatore, con pastori (gli ovili fondati dalle famiglie restano senza addetti propri: li servono i membri della casa)
  sheepfold:{name:'Ovile',w:6,h:6,cost:{wood:8,stone:0},time:9,slots:2,want:1},
  // v32: edifici di lavoro. Ogni addetto compie cicli di WS[tipo].t secondi: una bottega vera rende più della bottega di un giardino.
  carpenter:{name:'Falegnameria',w:6,h:6,cost:{wood:10,stone:2},time:10,slots:3,want:2},
  mason:{name:'Bottega del muratore',w:6,h:6,cost:{wood:8,stone:8},time:12,slots:3,want:2},
  smithy:{name:'Fucina del fabbro',w:6,h:6,cost:{wood:10,stone:2,planks:2,bricks:6},time:12,slots:2,want:1},
  bakery:{name:'Forno del panettiere',w:6,h:6,cost:{wood:10,stone:2,planks:2,bricks:6},time:12,slots:2,want:1},
  weaver:{name:'Telaio del tessitore',w:6,h:6,cost:{wood:10,stone:4,planks:2},time:11,slots:2,want:1},
  tailor:{name:'Sartoria',w:6,h:6,cost:{wood:10,stone:4,planks:2},time:11,slots:2,want:1},
  retting:{name:'Maceratoio',w:6,h:6,cost:{wood:10,stone:4,planks:0},time:9,slots:2,want:1,need:'water'},
  ropewalk:{name:'Cordaio',w:6,h:6,cost:{wood:10,stone:2,planks:2},time:10,slots:2,want:1},
  dyehouse:{name:'Tintoria',w:6,h:6,cost:{wood:10,stone:4,planks:2},time:10,slots:2,want:1,need:'water'},
  shipyard:{name:'Cantiere navale',w:7,h:7,cost:{wood:20,stone:6,planks:6},time:14,slots:2,want:1,need:'water'},
  charcoal:{name:'Carbonaia',w:6,h:6,cost:{wood:10,stone:2,planks:0},time:8,slots:2,want:1,need:'forest'},
  smelter:{name:'Fonderia',w:6,h:6,cost:{wood:8,stone:4,planks:2,bricks:8,lime:2},time:11,slots:2,want:1},
  claypit:{name:"Cava d'argilla",w:6,h:6,cost:{wood:10,stone:2},time:8,slots:2,want:1,need:'water'},
  brickworks:{name:'Fornace',w:6,h:6,cost:{wood:12,stone:10,planks:2},time:11,slots:2,want:1},
  limekiln:{name:'Calcinaio',w:6,h:6,cost:{wood:10,stone:10},time:10,slots:2,want:1},
  saltworks:{name:'Salina',w:6,h:6,cost:{wood:10,stone:4,bricks:4},time:9,slots:2,want:1,need:'water'},
  butcher:{name:'Bottega del macellaio',w:6,h:6,cost:{wood:12,stone:4,planks:2},time:10,slots:2,want:1},
  smokehouse:{name:'Affumicatoio',w:6,h:6,cost:{wood:14,stone:6,bricks:4},time:11,slots:2,want:1},
  dairy:{name:'Caseificio',w:6,h:6,cost:{wood:12,stone:4,planks:2},time:11,slots:2,want:1},
  apiary:{name:'Apiario',w:5,h:5,cost:{wood:10,stone:0,planks:2},time:9,slots:1,want:1},
  chandler:{name:'Bottega del ceraiolo',w:5,h:5,cost:{wood:10,stone:2,planks:2},time:10,slots:2,want:1},
  soapery:{name:'Bottega del saponaio',w:5,h:5,cost:{wood:10,stone:4,planks:2},time:10,slots:1,want:1},
  distillery:{name:'Distilleria',w:5,h:5,cost:{wood:12,stone:8,planks:2,bricks:4},time:12,slots:1,want:1},
  dovecote:{name:'Colombaia',w:4,h:4,cost:{wood:10,stone:6,planks:2},time:9,slots:1,want:1},
  fishpond:{name:'Peschiera',w:7,h:6,cost:{wood:10,stone:12},time:10,slots:1,want:1,need:'water'},
  windmill:{name:'Mulino a vento',w:6,h:6,cost:{wood:18,stone:6,planks:6},time:13,slots:1,want:1},
  oilpress:{name:'Frantoio',w:5,h:5,cost:{wood:12,stone:6,planks:3},time:10,slots:1,want:1},
  papermill:{name:'Cartiera',w:6,h:6,cost:{wood:14,stone:6,planks:3},time:11,slots:2,want:1,need:'water'},
  parchmenter:{name:'Pergamenaio',w:5,h:5,cost:{wood:10,stone:4,planks:2},time:9,slots:1,want:1},
  fullery:{name:'Follone',w:6,h:6,cost:{wood:14,stone:8,planks:2},time:11,slots:2,want:1,need:'water'},
  potter:{name:'Bottega del vasaio',w:6,h:6,cost:{wood:12,stone:4,bricks:2},time:10,slots:2,want:1},
  glassworks:{name:'Vetreria',w:6,h:6,cost:{wood:14,stone:10,bricks:4},time:13,slots:2,want:1},
  stable:{name:'Scuderia',w:7,h:6,cost:{wood:24,stone:8,planks:4},time:14,slots:2,want:1},
  spinnery:{name:'Filatoio',w:5,h:5,cost:{wood:12,stone:2,planks:2},time:9,slots:2,want:1},
  hammer:{name:'Maglio idraulico',w:6,h:6,cost:{wood:16,stone:10,planks:4,bricks:6},time:13,slots:1,want:1,need:'water'},
  blastfurnace:{name:'Altoforno',w:7,h:7,cost:{wood:14,stone:20,bricks:12,lime:6},time:16,slots:2,want:1,need:'water'},
  brewery:{name:'Birrificio',w:6,h:6,cost:{wood:14,stone:6,planks:4},time:12,slots:2,want:1},
  tannery:{name:'Conceria',w:6,h:6,cost:{wood:12,stone:4,bricks:4,lime:2},time:11,slots:2,want:1,need:'water'},
  cobbler:{name:'Bottega del calzolaio',w:6,h:6,cost:{wood:10,stone:2,planks:2},time:10,slots:2,want:1},
  sawmill:{name:'Segheria',w:6,h:6,cost:{wood:16,stone:6,planks:4},time:12,slots:2,want:1,need:'water'},
  cooper:{name:'Bottega del bottaio',w:6,h:6,cost:{wood:12,stone:2,planks:2},time:10,slots:2,want:1},
  wheelwright:{name:'Bottega del carradore',w:6,h:6,cost:{wood:12,stone:4,planks:2},time:10,slots:2,want:1},
  winery:{name:'Cantina',w:6,h:6,cost:{wood:16,stone:6,planks:4,bricks:4,lime:2},time:13,slots:2,want:1},
  fisher:{name:'Capanna del pescatore',w:6,h:6,cost:{wood:8,stone:0},time:8,slots:2,want:1,need:'water'},
  hunter:{name:'Capanna del cacciatore',w:6,h:6,cost:{wood:8,stone:0},time:8,slots:2,want:1,need:'forest'},
  // v38: la Merceria vende i prodotti lavorati delle botteghe (attrezzi, pane, tessuto, abiti): le botteghe li portano qui, le famiglie vengono a prenderli
  mercery:{name:'Merceria',w:6,h:6,cost:{wood:10,stone:6,planks:4},time:12,slots:2,want:1},
  tavern:{name:'Taverna',w:9,h:6,cost:{wood:12,stone:8,planks:4},time:14,slots:2,want:1},
  taxoffice:{name:'Ufficio delle Tasse',w:6,h:6,cost:{wood:12,stone:8,planks:4},time:12,slots:1,want:1},
  hall:{name:'Sala delle feste',w:9,h:9,cost:{wood:14,stone:14,planks:6},time:18,slots:2,want:1},
  plaza:{name:'Piazza con fontana',w:9,h:9,cost:{wood:0,stone:14},time:10,slots:0,want:0},
  flowers:{name:'Aiuola',w:3,h:3,cost:{wood:2,stone:0},time:2,slots:0,want:0},
  statue:{name:'Statua',w:3,h:3,cost:{wood:0,stone:8},time:5,slots:0,want:0},
  swing:{name:'Altalena e giochi',w:5,h:5,cost:{wood:6,stone:0,planks:2},time:6,slots:0,want:0},
  washhouse:{name:'Lavatoio',w:5,h:4,cost:{wood:6,stone:8},time:8,slots:0,want:0},
  games:{name:'Campo dei giochi',w:8,h:8,cost:{wood:12,stone:4,planks:4},time:12,slots:0,want:0},
  carousel:{name:'Giostra',w:7,h:7,cost:{wood:18,stone:8,planks:10},time:20,slots:0,want:0},
  school:{name:'Scuola',w:6,h:6,cost:{wood:14,stone:8,planks:4},time:14,slots:1,want:1},
  cheesecave:{name:'Grotta di stagionatura',w:6,h:5,cost:{wood:10,stone:16,planks:2},time:12,slots:1,want:1},
  creamery:{name:'Burrificio',w:5,h:5,cost:{wood:12,stone:6,planks:2},time:10,slots:1,want:1},
  jamhouse:{name:'Conservificio',w:5,h:5,cost:{wood:12,stone:6,planks:2},time:10,slots:1,want:1},
  orchard:{name:'Frutteto',w:7,h:6,cost:{wood:10,stone:2},time:10,slots:1,want:1},
  basketmaker:{name:'Cestaio',w:4,h:4,cost:{wood:10,stone:2},time:8,slots:1,want:1},
  saddlery:{name:'Sellaio',w:4,h:4,cost:{wood:12,stone:4,planks:2},time:9,slots:1,want:1},
  furrier:{name:'Pellicciaio',w:4,h:4,cost:{wood:12,stone:4,planks:2},time:9,slots:1,want:1},
  illuminator:{name:'Miniatore',w:4,h:4,cost:{wood:12,stone:8,planks:2},time:12,slots:1,want:1},
  clockmaker:{name:'Orologiaio',w:4,h:4,cost:{wood:14,stone:10,planks:2},time:14,slots:1,want:1},
  nailery:{name:'Chiodaio',w:4,h:4,cost:{wood:14,stone:6,planks:2},time:9,slots:1,want:1},
  tapestry:{name:'Arazziere',w:4,h:4,cost:{wood:14,stone:6,planks:3},time:12,slots:1,want:1},
  stainedglass:{name:'Vetrario',w:4,h:4,cost:{wood:14,stone:8,planks:2},time:11,slots:1,want:1},
  stonecarver:{name:'Scalpellino',w:4,h:4,cost:{wood:12,stone:12,planks:2},time:10,slots:1,want:1},
  pastry:{name:'Pasticcere',w:4,h:4,cost:{wood:14,stone:6,planks:2},time:9,slots:1,want:1},
  netmaker:{name:'Reteiaio',w:4,h:4,cost:{wood:12,stone:2,planks:2},time:8,slots:1,want:1},
  icehouse:{name:'Ghiacciaia',w:4,h:4,cost:{wood:12,stone:14,planks:2},time:10,slots:1,want:1},
  noria:{name:'Noria',w:5,h:5,cost:{wood:16,stone:8,planks:4},time:11,slots:1,want:1,need:'water'},
  weir:{name:'Chiusa e gora',w:6,h:4,cost:{wood:20,stone:20,planks:4},time:13,slots:1,want:1,need:'water'},
  aqueduct:{name:'Acquedotto',w:4,h:4,cost:{wood:14,stone:12,planks:2},time:11,slots:1,want:1},
  paver:{name:'Lastricatore',w:4,h:4,cost:{wood:10,stone:10,planks:2},time:9,slots:1,want:1},
  mortarworks:{name:'Malteria',w:4,h:4,cost:{wood:12,stone:10,planks:2},time:9,slots:1,want:1},
  beammaker:{name:'Bottega delle travi',w:6,h:6,cost:{wood:16,stone:6,planks:4},time:12,slots:1,want:1},
  palisader:{name:'Palificatore',w:4,h:4,cost:{wood:14,stone:2,planks:2},time:8,slots:1,want:1},
  gravecarver:{name:'Lapicida',w:4,h:4,cost:{wood:12,stone:12,planks:2},time:10,slots:1,want:1},
  plasterer:{name:'Intonacatore',w:5,h:4,cost:{wood:14,stone:14,planks:2},time:10,slots:1,want:1},
  gatesmith:{name:'Fabbro di ferrate',w:4,h:4,cost:{wood:12,stone:10,planks:2},time:10,slots:1,want:1},
  bridgewright:{name:'Costruttore di ponti',w:6,h:4,cost:{wood:24,stone:16,planks:6},time:13,slots:1,want:1,need:'water'},
  bathhouse:{name:'Bagni pubblici',w:8,h:6,cost:{wood:16,stone:18,planks:4,bricks:4},time:16,slots:1,want:1,need:'water'},
  walls:{name:'Cinta muraria e porte',w:14,h:4,cost:{wood:24,stone:60,planks:6,lime:12},time:30,slots:0,want:0},
  // v206: il castello a moduli. Mastio (nucleo), cortina (tratto di mura 6×2), torre d'angolo (4×4) e porta (6×2 con corsia libera al centro): la cinta si traccia pezzo per pezzo.
  keep:{name:'Mastio',w:10,h:10,cost:{wood:30,stone:90,planks:8,lime:16},time:40,slots:0,want:0},
  curtain:{name:'Cortina muraria',w:6,h:2,cost:{wood:3,stone:12,lime:2},time:8,slots:0,want:0},
  cornertower:{name:"Torre d'angolo",w:4,h:4,cost:{wood:8,stone:26,planks:2,lime:4},time:14,slots:0,want:0},
  castlegate:{name:'Porta del castello',w:6,h:2,cost:{wood:10,stone:22,planks:4,lime:4},time:14,slots:0,want:0},
  poststation:{name:'Stazione di posta',w:8,h:6,cost:{wood:22,stone:14,planks:4},time:14,slots:1,want:1},
  tilt:{name:'Lizza per i tornei',w:14,h:8,cost:{wood:30,stone:12,planks:6},time:18,slots:1,want:1},
  guildhall:{name:'Gilda dei mastri costruttori',w:8,h:7,cost:{wood:26,stone:22,planks:6},time:16,slots:1,want:1},
  farrier:{name:'Maniscalco',w:5,h:5,cost:{wood:12,stone:6,planks:2,bricks:2},time:10,slots:1,want:1},
  bellfoundry:{name:'Fonderia di campane',w:6,h:6,cost:{wood:16,stone:20,bricks:6,lime:4},time:16,slots:1,want:1},
  mint:{name:'Zecca',w:5,h:5,cost:{wood:14,stone:14,planks:3,bricks:4},time:14,slots:1,want:1},
  tilemaker:{name:'Tegolaio',w:5,h:5,cost:{wood:12,stone:6,planks:2},time:10,slots:1,want:1},
  alumworks:{name:'Allumiera',w:5,h:5,cost:{wood:14,stone:12,planks:2},time:11,slots:1,want:1},
  herbalist:{name:"Bottega dell'erborista",w:4,h:4,cost:{wood:8,stone:2},time:8,slots:1,want:1},
  infirmary:{name:'Ospizio',w:6,h:6,cost:{wood:12,stone:8,planks:4},time:12,slots:1,want:1},
  // v65: il cerusico (barbiere-chirurgo medievale) cura i feriti; l'addetto deve aver frequentato la scuola (sa leggere e scrivere)
  surgeon:{name:'Bottega del cerusico',w:6,h:6,cost:{wood:14,stone:8,planks:4},time:12,slots:1,want:1},
  cemetery:{name:'Cimitero',w:9,h:4,cost:{wood:6,stone:10},time:12,slots:0,want:0},
  // v99: ogni edificio sacro ha posti per il clero (prete o monaco): senza di lui non conta per case, preghiera ed epidemie.
  chapel:{name:'Cappella',w:5,h:5,cost:{wood:6,stone:13,planks:3},time:12,slots:1,want:1}, // v173.1: niente calce (il calcinaio si sblocca al Borgo, la Cappella al Villaggio): 3 calci = 5 pietre
  church:{name:'Chiesa',w:9,h:9,cost:{wood:10,stone:16,planks:8,lime:8},time:20,slots:1,want:1},
  parish:{name:'Pieve',w:12,h:10,cost:{wood:16,stone:36,planks:12,lime:14},time:30,slots:2,want:1},
  abbey:{name:'Abbazia',w:18,h:14,cost:{wood:30,stone:80,planks:24,lime:30},time:50,slots:3,want:2},
  cathedral:{name:'Cattedrale',w:24,h:30,cost:{wood:112,stone:145,planks:24,lime:30},time:90,slots:4,want:3}, // v173.1: assi e calce al massimo che i produttori accumulano (PLANK_CAP, LIME_CAP): prima ne chiedeva 50 e 60, che non esistono mai insieme; il resto in legno (2 per asse) e pietra (1,5 per calce)
  // v55: tenda dei senza casa (la costruiscono da soli vicino al centro; si smonta, con metà dei materiali recuperati, quando la famiglia si trasferisce in una casa)
  tent:{name:'Tenda',w:2,h:2,cost:{wood:4,stone:0},time:6,slots:0,want:0,auto:true},
  well:{name:'Pozzo',w:2,h:2,cost:{wood:2,stone:6},time:6,slots:0,want:0},
  house:{name:'Casa',w:3,h:3,cost:{wood:4,stone:0},time:6,slots:0,want:0},
  farm:{name:'Fattoria',w:6,h:6,cost:{wood:8,stone:0},time:9,slots:0,want:0},
  stall:{name:'Banco del mercato',w:2,h:2,cost:{wood:0,stone:0},time:0,slots:0,want:0},
  // v48: difesa. La torre tira sui nemici entro TOWER_R celle (TOWER_DPS al secondo). v62: la caserma ha dei guerrieri (abitanti col mestiere di guerriero) che escono incontro ai nemici; armati con le armi del magazzino valgono 5/3 di un predone.
  watchtower:{name:'Torre di guardia',w:4,h:4,cost:{wood:22,stone:18},time:14,slots:0,want:0},
  armory:{name:'Armeria',w:6,h:6,cost:{wood:14,stone:8,planks:2,bricks:2},time:12,slots:2,want:1},
  bowyer:{name:'Bottega dell\'arcaio',w:5,h:5,cost:{wood:12,stone:4,planks:2},time:10,slots:2,want:1},
  barracks:{name:'Caserma',w:6,h:6,cost:{wood:26,stone:12,planks:4,bricks:6,lime:4},time:16,slots:3,want:2}
};
// attrattiva: [forza, raggio in celle]. Positivo = piacevole, negativo = rumore e disagio.
const ATTR={herbalist:[1,14],blastfurnace:[-3,22],hammer:[-1.5,16],swing:[1.5,18],washhouse:[1.2,18],games:[2.5,30],carousel:[4,42],apiary:[1,15],church:[4,36],sawmill:[-2.5,21],tannery:[-3.5,24],well:[2.5,24],stall:[1.2,18],wood:[-3,24],quarry:[-4.5,33],mine:[-5,36],farm:[-1.5,18],forester:[0.6,18],granary:[-0.8,15],mill:[-1.5,21],inn:[1,21],sheepfold:[-0.8,15],school:[1,18],infirmary:[0.5,15],cemetery:[-0.5,15],plaza:[3.2,30],flowers:[0.9,12],statue:[2,21],carpenter:[-1.2,18],mason:[-1.2,18],smithy:[-1.8,21],bakery:[0.4,15],weaver:[-0.3,12],tailor:[0.2,12],mercery:[0.8,18],fisher:[-0.3,12],hunter:[-0.4,12],tavern:[1.6,24],hall:[2.6,30],taxoffice:[-0.5,15]};
ATTR.watchtower=[0.4,15];ATTR.keep=[1.2,30];ATTR.barracks=[-0.6,15];ATTR.surgeon=[0.3,15];ATTR.chapel=[2,24];ATTR.parish=[4.6,42];ATTR.abbey=[5.4,52];ATTR.cathedral=[7,66];
const DECO={flowers:1,statue:1};
const NOGATE={house:1,stall:1,flowers:1,statue:1,swing:1,washhouse:1,games:1,carousel:1,plaza:1,well:1,cemetery:1,tent:1,curtain:1,cornertower:1,castlegate:1};
// Tempo (v20): 1 anno di vita = AGEY secondi; un'annata del calendario (4 stagioni) = YEARL secondi = 10 anni di vita.
const AGEY=240*DK;
const UPC={2:{wood:4,stone:0},3:{wood:4,stone:4},4:{wood:6,stone:8,planks:3},5:{wood:8,stone:14,planks:5}};
const SEASON_DAYS=6,SEASONS=['Primavera','Estate','Autunno','Inverno'];
// v188: agricoltura stagionale. Indici = stagione (0 primavera … 3 inverno). FARM_SF = resa del raccolto (semina, cura, raccolto, nulla); FARM_HANDS = quota della squadra piena
// che serve (la squadra piena è 1 contadino ogni FARM_PER_HAND campi lavorati). Rotazione triennale: ogni "striscia" (terzo della fattoria) segue il piano; la fertilità
// della striscia (`b.vig`) cala se si semina due anni la stessa coltura e risale col maggese. SEASON_STAFF = quota dei posti di un edificio per stagione (0 = nessun posto).
const FARM_SF=[0.8,1.2,1.5,0],FARM_HANDS=[0.8,0.6,1,0],FARM_PER_HAND=16;
const FARM_VIG_MIN=0.6,FARM_VIG_MAX=1.1,FARM_VIG_FALLOW=0.35,FARM_VIG_SAME=0.12,FARM_VIG_ROT=0.03;
const PLAN_OPT=['grain','flax','hemp','dye','fallow'];
const SEASON_STAFF={orchard:[1,1,1,0]};
// Tabella delle ore del giorno (frazioni di DAY). Le frazioni "vecchie" (giorno da 150 s: notte 0-0.06 e 0.88-1, pranzo 0.42-0.54, tramonto 0.68, sera 0.76) vengono rimappate linearmente sulla parte diurna, così la notte dura sempre 27 s.
const NIGHT_AM=9/DAY,NIGHT_PM=1-18/DAY,dayF=o=>NIGHT_AM+(o-0.06)*(NIGHT_PM-NIGHT_AM)/0.82;
const TL={nAm:NIGHT_AM,dawn:dayF(0.12),lunch0:dayF(0.42),lunch1:dayF(0.54),dusk:dayF(0.68),eve:dayF(0.76),nPm:NIGHT_PM},DUSK=TL.dusk;
const YEARL=SEASON_DAYS*4*DAY;
// v65: la scuola ha 10 posti (iscritti dai 6 ai 14 anni); chi non trova posto non studia. EDUREQ = edifici in cui lavora solo chi ha studiato.
// Una bottega con almeno un addetto istruito rende il 30% in più (EDU_BLD). IMM_LIT = probabilità (10%) che chi arriva da fuori sappia già leggere e scrivere; HIRE_COST = argento per assumere da fuori una persona istruita (`hireEducated`).
const SCHOOL_CAP=10,HEAL_R=45;
const EDUREQ={taxoffice:1,school:1,mercery:1,surgeon:1,chapel:1,church:1,parish:1,abbey:1,cathedral:1},EDU_BLD=1.3,IMM_LIT=0.10,HIRE_COST=25;
// v93: chiesa e monastero sono serviti solo dal clero (`v.cleric` = 'monk' o 'priest'), che non lavora altrove: il monaco che ha guidato la carovana, poi i sacerdoti mandati dalla Diocesi.
const CLERIC_BLD=SAC; // v99: tutti gli edifici sacri (Cappella … Cattedrale) hanno posti per il clero
const canWorkAt=(v,type)=>CLERIC_BLD[type]?!!v.cleric:(!v.cleric&&(!EDUREQ[type]||!!v.schooled));
// v99: clero. Il monaco (carovana) e i sacerdoti mandati dalla Diocesi sono uomini istruiti, senza famiglia, che servono solo chiesa e monastero.
const CLERIC_TITLE={monk:'Fra',priest:'Don'};
function makeCleric(v,kind,logTxt){
  v.cleric=kind;v.sex='M';v.schooled=true;v.edu=Math.max(v.edu||0,300);
  const first=pick(MNAMES);v.name=CLERIC_TITLE[kind]+' '+first;
  const r=reg.get(v.id);if(r){r.name=v.name;r.sex='M';r.schooled=true;r.cleric=kind;}
  if(logTxt)logV(v,logTxt);
}
function arrivalLit(v,sure){if(!v.child){const r=Math.random();v.lv=r<0.8?1:r<0.95?2:3;}if(sure||Math.random()<IMM_LIT){v.schooled=true;v.edu=300;const r=reg.get(v.id);if(r)r.schooled=true;}}
// malattie: durata [min,max] in secondi, mortalità al secondo
const DIS={
  fever:{n:'Febbre invernale',dur:[40,80],mort:0.0005},
  flux:{n:'Dissenteria',dur:[30,60],mort:0.0007},
  plague:{n:'Peste',dur:[70,120],mort:0.0035}
};
const TRADENAME={granary:'granaiolo',wood:'taglialegna',quarry:'cavatore',mine:'minatore',forester:'guardaboschi',farm:'contadino',store:'magazziniere',mill:'mugnaio',school:'maestro',inn:'oste',sheepfold:'pastore',infirmary:'erborista',carpenter:'falegname',mason:'muratore',smithy:'fabbro',bakery:'panettiere',weaver:'tessitore',tailor:'sarto',fisher:'pescatore',hunter:'cacciatore',tavern:'taverniere',hall:'musicante',mercery:'merciaio',claypit:'argillaio',brickworks:'fornaciaio',limekiln:'calcinaio',saltworks:'salinaro',tannery:'conciatore',hammer:'magliatore',blastfurnace:'fonditore',spinnery:'filatore',stable:'maniscalco',glassworks:'vetraio',potter:'vasaio',fullery:'follatore',soapery:'saponaio',distillery:'distillatore',cheesecave:'stagionatore',creamery:'burraio',jamhouse:'confettiere',orchard:'frutticoltore',farrier:'maniscalco',guildhall:'capomastro',tilt:'maestro d’armi',poststation:'corriere',walls:'muratore di mura',bathhouse:'bagnino',bridgewright:'ponteggiatore',gatesmith:'ferraio di cancelli',plasterer:'intonacatore',gravecarver:'lapicida',palisader:'palificatore',beammaker:'travatore',mortarworks:'impastatore',paver:'lastricatore',aqueduct:'fontaniere',weir:'guardachiuse',noria:'norista',icehouse:'ghiacciaiolo',netmaker:'reteiaio',pastry:'pasticcere',stonecarver:'scalpellino',stainedglass:'vetrario',tapestry:'arazziere',nailery:'chiodaio',clockmaker:'orologiaio',illuminator:'miniatore',furrier:'pellicciaio',saddlery:'sellaio',basketmaker:'cestaio',bellfoundry:'campanaro',mint:'monetiere',tilemaker:'tegolaio',alumworks:'allumaio',herbalist:'erborista',dovecote:'colombaio',fishpond:'piscicoltore',windmill:'mugnaio del vento',oilpress:'frantoiano',papermill:'cartaio',parchmenter:'pergamenaio',apiary:'apicoltore',chandler:'ceraiolo',shipyard:'calafato',armory:'armaiolo',bowyer:'arcaio',sawmill:'segantino',cooper:'bottaio',wheelwright:'carradore',cobbler:'calzolaio',butcher:'macellaio',smokehouse:'affumicatore',dairy:'casaro',brewery:'birraio',winery:'vinaio',retting:'maceratore',ropewalk:'cordaio',dyehouse:'tintore',charcoal:'carbonaio',smelter:'fonditore',barracks:'guerriero',surgeon:'cerusico',taxoffice:'esattore',chapel:'cappellano',church:'prete',parish:'parroco',abbey:'monaco',cathedral:'canonico'};
// tratti di carattere (negativi): ogni abitante ne ha al massimo uno; i figli lo ereditano da un genitore con probabilità 35%
const TRAITS={pigro:{n:'Pigro',d:'Lavora più lentamente e controvoglia.'},cagionevole:{n:'Cagionevole',d:'Si ammala più facilmente.'},brontolone:{n:'Brontolone',d:'Si lamenta di tutto: è sempre meno felice degli altri.'},litigioso:{n:'Litigioso',d:'Litiga con chi vive in casa e ne abbassa la felicità.'}};
const TRAITK=Object.keys(TRAITS);
const rollTrait=()=>Math.random()<0.35?TRAITK[(Math.random()*TRAITK.length)|0]:null;
const CAUSETXT={wolf:'Muore sbranato dai lupi.',raid:'Muore difendendo il borgo dai predoni.',age:'Muore di vecchiaia.',cold:'Muore di freddo, in una casa senza legna.',hunger:'Muore di fame.',ill:'Muore di malattia.'};
const MNAMES=['Bartolo','Benedetto','Bruno','Corrado','Domenico','Dino','Enrico','Federico','Fulvio','Giovanni','Guido','Jacopo','Lorenzo','Matteo','Nicola','Odoardo','Pietro','Rinaldo','Tommaso','Ugo','Vitale','Aldo','Carlo','Elia','Gino','Ivo','Leone','Martino'];
const FNAMES=['Agnese','Beatrice','Chiara','Diana','Elisabetta','Francesca','Giulia','Ginevra','Ilaria','Lucia','Margherita','Matilde','Orsola','Piera','Rosa','Sibilla','Tecla','Vittoria','Alba','Bianca','Dora','Elena','Flora','Gemma','Nora','Costanza','Livia','Berta'];
const FAMS=['Rocca','Valdoro','Fontana','Marini','Boschetti','Guarnieri','Cavalli','Fabbri','Ferrari','Campana','Serra','Bellandi','Orsini','Contini','Pellegrini','Sartori','Molinari','Tessari','Del Colle','Della Valle'];
const pick=a=>a[(Math.random()*a.length)|0];
const reg=new Map(); // registro anagrafico: vivi e defunti
let ignoreFrozen=false,occStamp=0;
const wb=i=>water[i]===3||(water[i]===1&&(ignoreFrozen||!S.frozen)&&!bridgeOn(i)); // v77: il mare (3) non gela e non si attraversa
const DX=[1,-1,0,0,1,1,-1,-1],DY=[0,0,1,-1,1,-1,1,-1];
const rs=new Uint32Array(N*N),rq=new Int32Array(N*N);let rstamp=0;
const ROTD=[[0,1],[-1,0],[0,-1],[1,0]];
const hooks={building(){},done(){},removed(){},villager(){},trees(){},rocks(){},saps(){},gone(){},season(){},ground(){},toast(){},upgraded(){},regarden(){},shot(){},pens(){}};
let seed=7;
const tree=new Uint8Array(N*N),rock=new Uint8Array(N*N),ore=new Uint8Array(N*N),water=new Uint8Array(N*N),sap=new Uint8Array(N*N),road=new Uint8Array(N*N),dist=new Uint8Array(N*N),occ=new Int32Array(N*N),field=new Int32Array(N*N),door=new Uint8Array(N*N),cen=new Uint8Array(N*N),gate=new Int32Array(N*N);const gatedSet=new Set();
// wear: solo per le strade tracciate dal giocatore (usura lenta). plev/phit/pexp: livello del sentiero, passaggi nella finestra corrente, istante di scadenza del livello.
const lastStep=new Float32Array(N*N); // v44: ultimo passaggio di un abitante su ogni cella libera (non salvato: dopo un caricamento riparte da adesso)
// v63: fertilità del suolo (0 arido, 1 povero, 2 buono, 3 fertile), falde acquifere (aq: c'è acqua sotto; aqK: il giocatore l'ha scoperta; aqV: numero della falda, solo per la generazione)
// v85: sottobosco e bosco protetto. Il sottobosco (cespugli con le bacche) non è memorizzato: dove c'è un albero e `undP` (macchie decise dal seme) lo permette, c'è anche il sottobosco.
// Tagliare l'albero lo fa sparire; un albero nuovo (foresta rinfoltita o piantata dal guardaboschi) lo riporta. `prot` = celle dove il taglialegna non taglia.
const prot=new Uint8Array(N*N),undP=new Uint8Array(N*N);
const under=i=>tree[i]===1&&undP[i]===1,berriesRipe=()=>S.season===1||S.season===2;
// v96: le bacche si raccolgono. Un cespuglio colto resta senza frutti per 2 giorni (bT = istante dell'ultima raccolta, non si salva: dopo il caricamento tutti i cespugli sono di nuovo pieni)
const bT=new Float32Array(N*N).fill(-1e9);
const berryRipeAt=i=>under(i)&&berriesRipe()&&S.t-bT[i]>DAY*2;
function berrySpot(cell,maxd){
  const cx=cell%N,cy=(cell/N)|0;let best=-1,bd=maxd*maxd;
  for(let y=Math.max(0,cy-maxd);y<=Math.min(N-1,cy+maxd);y++)for(let x=Math.max(0,cx-maxd);x<=Math.min(N-1,cx+maxd);x++){
    const i=y*N+x;if(!berryRipeAt(i))continue;
    const d=(x-cx)**2+(y-cy)**2+hash(x,y)*45;if(d<bd){bd=d;best=i;}
  }
  return best;
}
function genUnder(){for(let i=0;i<N*N;i++){const x=i%N,y=(i/N)|0;undP[i]=(vnoise(x/SC*0.28+511,y/SC*0.28+73)>0.5&&hash(x,y+913)<0.8)?1:0;}}
const aq=new Uint8Array(N*N),aqK=new Uint8Array(N*N),aqV=new Uint8Array(N*N);
// v76: la fertilità (griglia `fert` 0-100 dell'ambiente, v69) conta davvero: resa 0,6 (terra magra) … 1,4 (ottima), 1,0 a metà
const soilF=v=>0.6+0.8*v/100,soilName=v=>v<25?'Arida':v<45?'Povera':v<70?'Buona':'Ottima',AQ_COST=2,AQ_FIND_R=27,AQ_REVEAL_R=54;
const wear=new Float32Array(N*N),jit=new Float32Array(N*N),attr=new Float32Array(N*N),sapT=new Float32Array(N*N),plev=new Uint8Array(N*N),phit=new Uint8Array(N*N),pexp=new Float32Array(N*N);
const EDICT0=()=>({noUpgrade:false,noImmig:false,birthBonus:false,schoolMandatory:false,quarantine:false,woodDuty:false,banalities:false,court:false,hosting:false});
// ---- v44: commercio. Le 4 città vicine (una per lato della mappa) mandano carovane alla Merceria, ma solo sulle rotte che il giocatore ha sbloccato.
// Prezzi in denari per pezzo: `sells` = ciò che la città vende al paese, `buys` = ciò che la città compra dal paese.
const TAX_WEEK=7,TAX_POUCH=16,WAGE=1,SILVER_GOLD=10; // v64: 1 denaro = 1 moneta d'argento; 10 d'argento = 1 d'oro
const COINS0=80,VISIT_CAP=6,CARAVAN_GAP=220,TRADE_STAY=8,MAXCARAV=3,BUY_SHARE=0.5; // a ogni visita il merciaio spende al massimo la metà dei denari in cassa (così si può risparmiare per le rotte)
const TOWNS={
  w:{id:'w',tier:1,name:'Valmora',side:'ovest',desc:'Borgo di fondovalle: vende legno e pietra da costruzione, compra assi e vestiti.',mat:{wood:30,stone:15},sells:{wood:4,stone:5},buys:{planks:6,clothes:12}},
  n:{id:'n',tier:2,name:'Rocca Alta',side:'nord',desc:'Città di montagna con miniere di ferro e fucine: compra cibo, abiti e beni di bottega.',mat:{wood:60,stone:40,planks:20},sells:{iron:6,tools:9,stone:3,weapons:16,salt:3},buys:{bread:4,meat:4,clothes:14,wood:3,cured:7,beer:5,shoes:8,tiles:5}},
  e:{id:'e',tier:3,name:'Porto Fiorito',side:'est',desc:'Porto sul fiume: assi di legno, pesce e tessuti da lontano. Compra ferro, attrezzi, vino e merci di pregio.',mat:{stone:80,planks:40,iron:20},sells:{planks:4,fish:2,cloth:5,salt:2},buys:{iron:9,tools:12,stone:4,rope:7,bars:15,cured:8,cheese:7,wine:11,leather:8,hides:3,barrels:7,carts:14,pots:6,alum:11,tiles:5,preserves:7,butter:7}},
  s:{id:'s',tier:4,name:'Campomaggio',side:'sud',desc:'Piana fertile con una grande fiera: pane, carne, ferro e armi. Compra di tutto e paga meglio di chiunque.',cost:500,sells:{bread:2,meat:3,iron:7,tools:9,weapons:18},buys:{cloth:7,clothes:14,planks:6,fish:3,bars:14,beer:5,wine:12,cured:8,shoes:10,leather:7,carts:15,barrels:7,pots:5,spirits:20,alum:10,tiles:5,preserves:7,butter:7,aged:12}}
};
// v179.2: progressione dei paesi: più il livello è alto, più le merci comprate sono pregiate e più il paese paga (+10% a Porto Fiorito, +25% a Campomaggio)
const TIER_PAY={1:1,2:1,3:1.1,4:1.25};
for(const T of Object.values(TOWNS))for(const k of Object.keys(T.buys))T.buys[k]=Math.round(T.buys[k]*TIER_PAY[T.tier]);
const ROUTE_IDS=['w','n','e','s'];
const TGN={wood:'legno',stone:'pietra',planks:'assi',iron:'ferro',tools:'attrezzi',bread:'pane',fish:'pesce',meat:'carne',cloth:'tessuto',clothes:'abiti',rope:'corde',bars:'barre di ferro',weapons:'armi',hides:'pelli',leather:'cuoio',shoes:'scarpe',salt:'sale',cured:'conserve',cheese:'formaggio',beer:'birra',wine:'vino',preserves:'conserve di frutta',butter:'burro',aged:'formaggio stagionato',spirits:'acquavite',alum:'allume',bells:'campane',hshoes:'ferri da cavallo',grilles:'ferrate',plaster:'intonaco',altars:'altari e lapidi',stakes:'pali',beams:'travi maestre',mortar:'malta',slabs:'lastre',pipes:'condotte',ice:'ghiaccio',nets:'reti da pesca',sweets:'dolci',carvings:'sculture in pietra',stained:'vetrate istoriate',tapestries:'arazzi',nails:'chiodi',baskets:'ceste',saddles:'selle',furs:'pellicce',codices:'codici miniati',clock:'orologio',tiles:'tegole',barrels:'botti',carts:'carri',pots:'stoviglie'};
// si vende solo sopra T_KEEP (più il fabbisogno delle case per cibo, attrezzi e abiti) e si compra solo sotto T_TARGET: così non si compra e vende lo stesso bene
const T_KEEP={aged:6,butter:10,preserves:10,tiles:8,alum:4,spirits:4,pots:10,barrels:12,carts:6,hides:16,leather:10,shoes:12,salt:12,cured:16,cheese:10,beer:10,wine:10,weapons:99,bars:10,rope:8,wood:60,stone:45,iron:24,planks:18,tools:14,bread:20,cloth:14,clothes:12,fish:25,meat:25,game:25},T_TARGET={aged:0,butter:0,preserves:0,tiles:0,alum:0,spirits:0,pots:0,barrels:0,carts:0,hides:0,leather:0,shoes:0,salt:6,cured:0,cheese:0,beer:0,wine:0,weapons:6,bars:0,rope:0,wood:30,stone:20,iron:10,planks:10,tools:8,bread:10,cloth:6,clothes:6,fish:10,meat:10,game:10};
const mkRoutes=()=>ROUTE_IDS.map(id=>({id,open:false,next:0,visits:0,earned:0,spent:0,last:-1,blocked:false}));
const S={t:0,mode:'lake',extra:{},stock:{wood:30,stone:10,iron:0,grain:0,flour:0,planks:0,tools:0,cloth:0,clothes:0,bread:0,fish:0,meat:0,game:0},inflight:{wood:0,stone:0,iron:0},grow:0,barters:0,helps:0,visits:0,settled:0,season:0,year:1,frozen:false,day:0,f:0.06,ph:'work',wh:{wood:0,stone:0,iron:0},xf:{wood:0,stone:0,iron:0},edicts:EDICT0(),births:0,deaths:0,buried:0,unburied:0,
  deathsBy:{age:0,cold:0,hunger:0,ill:0},plague:{on:false,since:0,dead:0},inherits:0,cured:0,sickTot:0,moves:0,left:0,att:{joy:0,unemp:0,a:0,bonus:0},made:{},delivered:0,
  coins:COINS0,fin:mkFin(),taxDay:-1,taxRate:'normal',ledger:{snap:null,rows:[]},routes:mkRoutes(),tradeOpt:{sell:true,buy:true},tradeSet:{},tlog:[],trade:{sold:0,bought:0,visits:0},
  story:false,rank:0,proj:{},msgs:[],raid:{next:0,repelled:0,killed:0,lost:0,stolen:0,bands:{},seq:0},wolf:{next:0,seq:0,arm:0,killed:0,lost:0,eaten:0,bitten:0,dead:0,bands:{}},war:{phase:'none',at:0,wave:0,hold:0,defeats:0,killed:0},rk:0,gov:0,govT:0,govV:2};
const guests=[];const buildings=new Map();let villagers=[];const vmap=new Map();const resv=new Map();const plantResv=new Set();let nextId=1;
const acc={a1:0,a05:0,farm:0,attr:99};
const told={};
function tell(k,msg,kind){if(told[k])return;told[k]=1;hooks.toast(msg,kind);}
const REST_ST=new Set(['idle','sleep','eat','wait','toWork','toHomeLife','toStoreSleep','away','chat','fest','toFest','toSchool','learn','draw','done','war','toLoot','toLootBack','gEat','mEat']);
const JOBSTATES=new Set(['toCenterT','toWhT','toTree','toRock','chop','mine','toWork','wait','toField','till','toHomeF','toGranary','toPlant','plant','toMill','mill','toShop','toShore','shop','toGraze','graze','toSupply','toInnSup','toTax','tax','toTaxDep']);
const ERRKEY={berry:'berries',wool:'wool',cloth:'cloth',iron:'iron',flour:'flour',wood:'firewood',hunt:'game',fish:'fish'};
// fabbisogno di legna da ardere per casa: scorta minima per stare tranquilli (più alta d'autunno e d'inverno)
const fuelNeed=()=>S.season>=2?4:2;
const fuelCap=()=>S.edicts.woodDuty?20:12;
// scorta che la famiglia vuole avere: il fabbisogno, doppio con l'editto del dovere di legna
const fuelTarget=()=>S.edicts.woodDuty?fuelNeed()*2:fuelNeed();
// v23: la coltura del giardino è una sola: 'veg' (orto), 'eggs' (galline), 'herd' (allevamento) o 'wood' (legna da ardere). Il bene prodotto dal giardino:
const gardenGood=c=>c==='herd'?'meat':c==='wood'?'firewood':c;
// la scorta di legna è il prodotto della casa della legna: ne tiene molta più delle altre case (che ne tengono fuelCap())
const gardenCap=c=>c==='wood'?fuelCap()+12:12;
const fwCap=h=>h&&h.crop==='wood'?gardenCap('wood'):fuelCap();

function hash(x,y){let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+seed)|0;h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return (h>>>0)/4294967296;}
function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi;const u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  const a=hash(xi,yi),b=hash(xi+1,yi),c=hash(xi,yi+1),d=hash(xi+1,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
const cx2w=cx=>(cx+0.5)*CS-W/2,cy2w=cy=>(cy+0.5)*CS-W/2;
function w2cell(x,z){const cx=Math.min(N-1,Math.max(0,Math.floor((x+W/2)/CS))),cy=Math.min(N-1,Math.max(0,Math.floor((z+W/2)/CS)));return cy*N+cx;}
function setFine(arr,cx,cy,val,k){const x=cx*SC+((hash(cx,cy+k)*SC)|0),y=cy*SC+((hash(cx+k,cy)*SC)|0);arr[y*N+x]=val;}
function blob(arr,cx,cy,r,val){const M=N/SC;for(let y=0;y<M;y++)for(let x=0;x<M;x++){if(Math.hypot(x-cx,y-cy)<=r*(0.75+hash(x,y)*0.45)&&hash(x+9,y+4)>0.2)setFine(arr,x,y,val,3);}}
function buildSAT(f){const T=new Int32Array((N+1)*(N+1));for(let y=0;y<N;y++){let row=0;for(let x=0;x<N;x++){row+=f(y*N+x);T[(y+1)*(N+1)+x+1]=T[y*(N+1)+x+1]+row;}}return T;}
function rect(T,x,y,w,h){const x0=Math.max(0,x),y0=Math.max(0,y),x1=Math.min(N,x+w),y1=Math.min(N,y+h);if(x1<=x0||y1<=y0)return 0;return T[y1*(N+1)+x1]-T[y0*(N+1)+x1]-T[y1*(N+1)+x0]+T[y0*(N+1)+x0];}
const RUIN_AT=10; // v199: sotto il 10% di condizione la casa è inagibile (0 posti)
const capOf=b=>b.cond<RUIN_AT?0:CAPS[b.level-1]+MERGE_CAP*(b.merged|0);
// v180: oltre i posti restano solo i bambini nati in casa; con l'editto «ospitalità obbligatoria» ogni casa accoglie un adulto in più (ospite)
const capMax=b=>capOf(b)+(S.edicts&&S.edicts.hosting?1:0);
const SEP_GRACE=2,SEP_PEN=12,HOST_GRACE=4,HOST_PEN=8; // giorni di tolleranza e punti di felicità persi
const countDone=type=>{let n=0;for(const b of buildings.values())if(isT(b,type)&&b.state==='done')n++;return n;};
const heldCenter=r=>Math.max(0,S.stock[r]-S.wh[r]-S.xf[r]);
// ---- v36: Magazzino e Granaio con regole di accettazione e massimali configurabili ----
// Ogni Magazzino (non il centro) tiene al massimo STORE_CAP unità in tutto, il Granaio GRAN_TOTAL: il totale è condiviso fra le merci accettate.
// Per ogni merce il giocatore sceglie se accettarla (on) e il massimale (max). Accettano solo merci di edifici veri: i giardini delle case non depositano mai.
// Magazzino: materiali da costruzione + prodotti degli artigiani (fabbro, tessitore, sarto). Granaio: cibo che non viene dai giardini (fattorie, mulino, forno, pesca, caccia).
// Il centro cittadino resta com'era: 80 per ogni materiale, non configurabile. Le scorte restano un contatore per merce (S.stock); la loro suddivisione fra edifici è calcolata da layout().
const GRAN_TOTAL=1000,ITEM_CAP=100;
const STORE_KEYS=['wood','stone','iron','planks','tools','cloth','clothes','rope','charcoal','bars','weapons','clay','bricks','lime','salt','hides','leather','shoes','barrels','carts','pitch','boats','barges','wax','candles','potash','tallow','soap','pots','glass','horses','paper','parchment','oil','manure','spirits','alum','tiles','bells','hshoes','armor','baskets','saddles','furs','codices','clock','nails','tapestries','stained','carvings','nets','ice','pipes','slabs','mortar','beams','stakes','altars','plaster','grilles'];
const GRAN_KEYS=['grain','flour','bread','fish','meat','game','cured','cheese','beer','wine','honey','mead','fruit','preserves','butter','aged','sweets'];
const CENTER_KEYS=['wood','stone','iron','clay']; // v89: solo materie prime
const ALLKEYS=STORE_KEYS.concat(GRAN_KEYS);
const keysOf=b=>b.type==='granary'?GRAN_KEYS:(b.center?CENTER_KEYS:STORE_KEYS);
const totalOf=b=>b.type==='granary'?GRAN_TOTAL:(b.center?Infinity:STORE_CAP);
const polOf=b=>{if(!b.pol)b.pol={};for(const k of keysOf(b))if(!b.pol[k])b.pol[k]={on:true,max:ITEM_CAP};return b.pol;};
const polMax=(b,k)=>{if(!keysOf(b).includes(k))return 0;if(b.center)return CENTER_CAP;const p=polOf(b)[k];return p&&p.on?Math.min(p.max,ITEM_CAP):0;};
let stCache=null;
const storages=()=>stCache||(stCache=[...buildings.values()].filter(b=>b.state==='done'&&(b.type==='store'||b.type==='granary')));
// suddivisione "virtuale" delle scorte fra gli edifici: il centro tiene ciò che non è stato trasferito, il resto si riempie per merce e per edificio (ordine di costruzione)
function layout(){
  const L=new Map(),left={};for(const k of ALLKEYS)left[k]=Math.max(0,Math.floor(S.stock[k]||0));
  const bs=storages();
  for(const b of bs)L.set(b.id,{inv:{},tot:0});
  // v62: se esiste un Magazzino (o un Granaio) la merce va lì; il centro cittadino tiene solo ciò che avanza, al massimo CENTER_CAP per materia prima
  for(const k of ALLKEYS)for(const b of bs.slice().sort((x,y)=>(x.center?1:0)-(y.center?1:0))){
    const m=polMax(b,k);if(!m)continue;const e=L.get(b.id);
    const q=Math.min(left[k],Math.max(0,Math.min(m,totalOf(b)-e.tot)));
    if(q>0){e.inv[k]=(e.inv[k]||0)+q;e.tot+=q;left[k]-=q;}
  }
  return {L,left,bs};
}
// spazio per una merce: quanta ne tengono gli edifici che la accettano (held) e quanta ne possono ancora accogliere (room)
function spaceOf(k,pred){
  const {L,bs}=layout();let held=0,room=0;
  for(const b of bs){if(pred&&!pred(b))continue;const m=polMax(b,k);if(!m)continue;const e=L.get(b.id),h=e.inv[k]||0;held+=h;room+=Math.max(0,Math.min(m-h,totalOf(b)-e.tot));}
  return {held,room};
}
// v178: mentre una bottega decide/produce, per le sue merci in uscita 'spazio' e 'massimo' sono quelli del suo deposito interno (VIEWB), non del Magazzino
let VIEWB=null;
const viewOwn=k=>VIEWB&&OUTK[VIEWB.type]&&OUTK[VIEWB.type].includes(k);
const stockRoom=k=>viewOwn(k)?Math.max(0,OUTCAP-((VIEWB.out&&VIEWB.out[k])||0)):spaceOf(k).room;
const capRes=k=>{if(viewOwn(k))return OUTCAP;const s=spaceOf(k);return s.held+s.room;};
const capSec=k=>{const s=spaceOf(k,b=>!b.center);return s.held+s.room;};
// v53: nel conto delle risorse disponibili entra solo ciò che è stoccato in Granai, Magazzini e Centro cittadino.
// S.stock è sempre questo conteggio. Ciò che non trova posto (merce spenta, massimale abbassato, edificio demolito, rimborsi) passa in S.extra:
// non conta e non si può usare, ma non va perso: se torna posto rientra nelle scorte.
function reconcileStock(){
  const {left}=layout();
  for(const k of ALLKEYS){
    const ex=Math.max(0,Math.floor(left[k]||0));
    if(ex>0){S.stock[k]-=ex;S.extra[k]=(S.extra[k]||0)+ex;}
    else if((S.extra[k]||0)>0){const q=Math.min(S.extra[k],spaceOf(k).room);if(q>0){S.stock[k]+=q;S.extra[k]-=q;}}
    if(!(S.extra[k]>0))delete S.extra[k];
  }
}
const extraTotal=()=>{let n=0;for(const k in S.extra)n+=S.extra[k]||0;return n;};
const capTotal=()=>capRes('wood');
const capGrain=()=>capRes('grain');
const capFlour=()=>(countDone('mill')+countDone('windmill'))*FLOUR_CAP+capRes('flour');
// il giocatore cambia accettazione e massimale di una merce; il centro non si configura
function setPolicy(id,k,patch){
  const b=buildings.get(id);if(!b||(b.type!=='store'&&b.type!=='granary')||b.center||!keysOf(b).includes(k))return false;
  const p=polOf(b)[k];
  if(patch&&patch.on!==undefined)p.on=!!patch.on;
  if(patch&&patch.max!==undefined){const m=Math.round(+patch.max);if(Number.isFinite(m))p.max=Math.max(0,Math.min(ITEM_CAP,totalOf(b),m));}
  return true;
}
function storeInfo(b){const {L}=layout(),e=L.get(b.id)||{inv:{},tot:0};return {keys:keysOf(b),inv:e.inv,tot:e.tot,total:totalOf(b),pol:keysOf(b).map(k=>({k,on:b.center?true:polOf(b)[k].on,max:polMax(b,k)||(b.center?0:polOf(b)[k].max),held:e.inv[k]||0}))};}
function phaseOf(f){if(f<TL.nAm||f>=TL.nPm)return 'night';if(f<TL.lunch0)return 'work';if(f<TL.lunch1)return 'meal';if(f<TL.eve)return 'work';return 'evening';}
const SEASON_MSG=['Primavera: il ghiaccio si scioglie e i giardini tornano a produrre.','Estate: giornate lunghe e raccolti abbondanti.','Autunno: ultimo raccolto. Fate scorta di cibo e di legna da ardere prima del gelo!','Inverno: lago e fiume ghiacciano, i giardini rendono poco e le case hanno bisogno di legna da ardere.'];
function updClock(){const tt=S.t+6;S.day=Math.floor(tt/DAY);S.f=(tt%DAY)/DAY;S.ph=phaseOf(S.f);
  const si=Math.floor(S.day/SEASON_DAYS)%4;S.year=Math.floor(S.day/(SEASON_DAYS*4))+1;
  if(si!==S.season){S.season=si;S.frozen=si===3;hooks.season(si);hooks.ground();hooks.trees();hooks.toast(SEASON_MSG[si]);}}
function dateStr(t){const tt=Math.max(0,t)+6,day=Math.floor(tt/DAY),si=Math.floor(day/SEASON_DAYS)%4,yr=Math.floor(day/(SEASON_DAYS*4))+1;return SEASONS[si]+', annata '+yr;}
function logV(v,txt){const r=reg.get(v.id);if(!r)return;r.log.push({t:S.t,txt});if(r.log.length>40)r.log.shift();}

// v42: mappe organiche. Il seme decide tutto: forma e posizione di lago o fiume, boschi, cave e ferro. Ogni partita ha un seme nuovo.
function mulberry(a){return function(){a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
// un tentativo di terreno: riempie tree/rock/ore/water. Il tentativo n usa un seme derivato, così il risultato dipende solo dal seme di partenza.
function genTerrain(mode,sd,att){
  seed=(sd+Math.imul(att,7919))|0;
  const R=mulberry((Math.imul(sd|0,2654435761)^Math.imul(att+1,40503))>>>0);
  const rr=(a,b)=>a+(b-a)*R(),ri=(a,b)=>Math.floor(rr(a,b+1)),cl=(v,a,b)=>Math.max(a,Math.min(b,v));
  const M=N/SC,CX=CT,CY=CT,K=M/64,K2=Math.round(K*K);
  const seaSide=S.sea?Math.floor(R()*4):-1;   // v80: il lato del mare si sceglie prima, perché il fiume sfocia in mare
  for(const a of [tree,rock,ore,water])a.fill(0);
  // boschi e rocce di fondo: soglia e scala del rumore cambiano da mappa a mappa (valli più fitte o più aperte)
  const tth=rr(0.585,0.655),rth=rr(0.70,0.76),fq=rr(0.10,0.15);
  for(let y=0;y<M;y++)for(let x=0;x<M;x++){
    const d=Math.hypot(x-CX,y-CY);
    const n=vnoise(x*fq,y*fq)*0.65+vnoise(x*fq*2.75+40,y*fq*2.75)*0.35;
    if(d>8&&n>tth&&hash(x,y+7)>0.25)setFine(tree,x,y,1,1);
    const m=vnoise(x*0.1+200,y*0.1+90);
    if(d>11&&m>rth&&hash(x+3,y)>0.3)setFine(rock,x,y,10,2);
  }
  // macchie: posti diversi a ogni mappa, ma sempre almeno una a portata di mano
  const spot=(dmin,dmax,mg)=>{for(let k=0;k<40;k++){const a=R()*6.2832,d=rr(dmin,dmax),x=CX+Math.cos(a)*d,y=CY+Math.sin(a)*d;if(x>mg&&y>mg&&x<M-mg&&y<M-mg)return [x|0,y|0];}return [(CX+(R()<0.5?-1:1)*dmin)|0,CY];};
  const nT=ri(4,6)*K2;for(let k=0;k<nT;k++){const [x,y]=k<2?spot(12,20,3):spot(14,30*K,3);blob(tree,x,y,rr(3.4,6),1);}
  const nR=ri(2,3)*K2;for(let k=0;k<nR;k++){const [x,y]=k<1?spot(10,18,3):spot(14,28*K,3);blob(rock,x,y,rr(2.6,3.8),10);}
  const nO=ri(2,3)*K2;for(let k=0;k<nO;k++){const [x,y]=k<1?spot(20,28,4):spot(22,32*K,4);blob(ore,x,y,rr(2.8,3.4),10);}
  if(mode==='lake'){
    const a=R()*6.2832,d=rr(19,28),lx=cl(CX+Math.cos(a)*d,10,M-10),ly=cl(CY+Math.sin(a)*d,10,M-10);
    const rx=rr(6.5,11),ry=rr(5.2,8),th=R()*Math.PI,ct=Math.cos(th),st=Math.sin(th),amp=rr(0.45,0.8),nf=rr(0.22,0.34);
    const pond=R()<0.4?spot(18,30,6):null,pr=rr(2.5,4);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const xc=x/SC,yc=y/SC,u=(xc-lx)*ct+(yc-ly)*st,v=-(xc-lx)*st+(yc-ly)*ct;
      let e=(u/rx)**2+(v/ry)**2+(vnoise(xc*nf,yc*nf)-0.5)*amp;
      if(e>=1&&pond)e=((xc-pond[0])**2+(yc-pond[1])**2)/(pr*pr)+(vnoise(xc*0.4+90,yc*0.4)-0.5)*0.5;
      if(e<1)water[y*N+x]=1;
    }
  }else{
    // fiume: una retta di direzione casuale che serpeggia (due onde + rumore), larghezza variabile, due guadi
    const phi=seaSide>=0?seaSide*Math.PI/2+(R()-0.5)*1.0:R()*6.2832,dx=Math.cos(phi),dy=Math.sin(phi),nx=-dy,ny=dx,off=rr(12,21)*(R()<0.5?-1:1),bx=CX+nx*off,by=CY+ny*off;
    const A1=rr(2.5,6),A2=rr(0.8,2.2),f1=rr(0.7,1.4),f2=rr(2,3.4),p1=R()*6.2832,p2=R()*6.2832;
    const pts=[];
    for(let s=-80*K;s<=80*K;s+=0.25){
      const px=bx+dx*s,py=by+dy*s;if(px<-3||py<-3||px>M+3||py>M+3)continue;
      const lat=A1*Math.sin(s*0.09*f1+p1)+A2*Math.sin(s*0.21*f2+p2)+(vnoise(s*0.08+300,off)-0.5)*3;
      pts.push([px+nx*lat,py+ny*lat,1.6+1.4*vnoise(s*0.12+500,3)]);
    }
    const disc=(qx,qy,hw,val,onlyWater)=>{const r=hw*SC,cx=qx*SC,cy=qy*SC;for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(N-1,Math.ceil(cy+r));y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(N-1,Math.ceil(cx+r));x++){if((x-cx)**2+(y-cy)**2>r*r)continue;const i=y*N+x;if(onlyWater){if(water[i])water[i]=val;}else water[i]=val;}};
    for(const p of pts)disc(p[0],p[1],p[2],1,false);
    if(pts.length>20)for(const fr of [rr(0.15,0.4),rr(0.6,0.85)]){const p=pts[Math.floor(pts.length*fr)];disc(p[0],p[1],p[2]+0.7,2,true);}
  }
  // v77: il mare occupa un lato della mappa (lato, distanza e costa dal seme: baie e promontori) e vale 3 in `water`; fiume o lago restano
  S.sea=S.sea?1:0;S.seaSide=-1;
  if(S.sea){
    const side=seaSide,c0=CT*rr(0.52,0.66),o1=R()*200,ph=R()*6.2832,ph2=R()*6.2832;S.seaSide=side;
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const xc=(x+0.5)/SC,yc=(y+0.5)/SC,u=side===0?xc-CX:side===1?yc-CY:side===2?CX-xc:CY-yc,p=side%2===0?yc:xc;
      const b=c0+5*(vnoise(p*0.045+o1,3)-0.5)*2+2.2*Math.sin(p*0.12+ph)+3.2*(vnoise(p*0.13+o1+40,8)-0.5)*2+1.4*Math.sin(p*0.31+ph2);
      if(u>b)water[y*N+x]=3;
    }
  }
  for(let i=0;i<N*N;i++){const x=i%N,y=(i/N)|0;if(Math.hypot(x/SC-CX,y/SC-CY)<8){tree[i]=0;rock[i]=0;ore[i]=0;}if(water[i]){tree[i]=0;rock[i]=0;ore[i]=0;}}
  // v63: flusso casuale a parte, così la forma di acqua, boschi e rocce per un dato seme resta quella di prima
  const R2=mulberry((Math.imul(sd|0,2246822519)^Math.imul(att+1,3266489917))>>>0);
  enrichDeposits();genAquifers(R2);
}
// ---- v63: giacimenti più o meno ricchi, falde acquifere e fertilità del suolo (tutto dipende solo dal seme)
// Ricchezza: la quantità di roccia e di ferro in ogni cella (prima sempre 10) varia a zone, da circa 5 a 15: i filoni ricchi durano di più e i massi si vedono più grossi. La media resta 10.
function enrichDeposits(){
  for(let i=0;i<N*N;i++){
    if(!rock[i]&&!ore[i])continue;const x=(i%N+0.5)/SC,y=((i/N|0)+0.5)/SC;
    if(rock[i]){const n=vnoise(x*0.09+211,y*0.09+37)*0.5+vnoise(x*0.3+5,y*0.3+81)*0.35+vnoise(x*0.8+60,y*0.8+3)*0.15;rock[i]=Math.max(3,Math.min(24,Math.round(10*(1+2.9*(n-0.5)))));}
    if(ore[i]){const n=vnoise(x*0.09+351,y*0.09+97)*0.5+vnoise(x*0.3+45,y*0.3+11)*0.35+vnoise(x*0.8+20,y*0.8+73)*0.15;ore[i]=Math.max(3,Math.min(24,Math.round(10*(1+2.9*(n-0.5)))));}
  }
}
// Falde: 3-5 corpi d'acqua sotterranei a forma di lente (larghi 3-5 tile, lunghi 40-80, che si assottigliano alle estremità). La prima passa sempre esattamente sotto il Centro Cittadino (al centro della mappa).
function genAquifers(R2){
  aq.fill(0);aqV.fill(0);
  const rr=(a,b)=>a+(b-a)*R2(),ri=(a,b)=>Math.floor(rr(a,b+1)),CX=CT,CY=CT,K=MT/64,nv=ri(3,5)*Math.round(K*K);
  for(let v=0;v<nv;v++){
    let bx=CX,by=CY;if(v>0){const a=R2()*6.2832,d=v<5?rr(9,26):rr(24,52*K);bx=CX+Math.cos(a)*d;by=CY+Math.sin(a)*d;}
    const phi=R2()*Math.PI,dx=Math.cos(phi),dy=Math.sin(phi),nx=-dy,ny=dx;
    const A1=rr(1.8,4.5),A2=rr(0.6,1.6),f1=rr(0.6,1.2),f2=rr(1.8,3),p1=R2()*6.2832,p2=R2()*6.2832,off=R2()*100;
    const wb=rr(1.5,2.3),wv=rr(0.3,0.7),Lh=v===0?rr(30,42):rr(20,38);
    const lat0=A1*Math.sin(p1)+A2*Math.sin(p2)+(vnoise(off,7)-0.5)*3; // la curva passa esattamente dal punto base
    for(let s=-Lh;s<=Lh;s+=0.3){
      const lat=A1*Math.sin(s*0.09*f1+p1)+A2*Math.sin(s*0.21*f2+p2)+(vnoise(s*0.08+off,7)-0.5)*3-lat0;
      const px=bx+dx*s+nx*lat,py=by+dy*s+ny*lat;if(px<-4||py<-4||px>N/SC+4||py>N/SC+4)continue;
      let hw=(wb+wv*(vnoise(s*0.1+off+50,9)-0.5)*2)*Math.min(1,(Lh-Math.abs(s))/7);
      if(v===0&&Math.abs(s)<6)hw=Math.max(hw,2.3); // sotto il centro la falda è sempre larga abbastanza
      if(hw<0.3)continue;
      const r=hw*SC,cx=px*SC,cy=py*SC;
      for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(N-1,Math.ceil(cy+r));y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(N-1,Math.ceil(cx+r));x++){
        if((x+0.5-cx)**2+(y+0.5-cy)**2>r*r)continue;const i=y*N+x;aq[i]=1;if(!aqV[i])aqV[i]=v+1;}
    }
  }
}
// la mappa è giocabile? acqua lontana dal punto di partenza, quantità d'acqua sensata, legno, pietra e ferro raggiungibili; falda sotto il centro
function terrainOK(mode){
  let aqn=0,cenOK=true;
  for(let i=0;i<N*N;i++)if(aq[i])aqn++;
  for(let y=CEN-3;y<CEN+4;y++)for(let x=CEN-3;x<CEN+3;x++)if(!aq[y*N+x])cenOK=false;
  if(!cenOK||aqn<3000*Math.round((MT/64)**2)||aqn>11500*Math.round((MT/64)**2))return false;
  let wc=0,mw=1e9,t26=0,t18=0,r26=0,r18=0,oT=0,o32=0;
  for(let i=0;i<N*N;i++){const x=(i%N)/SC,y=((i/N)|0)/SC,d=Math.hypot(x-CT,y-CT);
    if(water[i]){if(water[i]<3)wc++;if(d<mw)mw=d;}
    if(tree[i]){if(d<26)t26++;if(d<18)t18++;}
    if(rock[i]){if(d<26)r26++;if(d<18)r18++;}
    if(ore[i]){oT++;if(d<32)o32++;}}
  return mw>=(mode==='lake'?11:9)&&wc>=1500&&wc<=(mode==='river'?3600*MT/64:3600)&&t26>=330&&t18>=100&&r26>=200&&r18>=60&&oT>=30&&o32>=12;
}

// ---------- v64: ambiente — fertilità del suolo, corrente del fiume, vento ----------
// Tutto si ricava dal seme e dall'acqua della mappa (fertilità, corrente) o dal tempo di gioco (vento, stagione del fiume):
// nessun campo nuovo nei salvataggi. Per ora sono informazione e layer sulla mappa; non cambiano ancora la resa dei campi né i lavori.
const fert=new Uint8Array(N*N);                      // fertilità del suolo 0-100 (0 = acqua o roccia viva)
const flowS=new Float32Array(N*N);                   // forza base della corrente 0-1 (solo fiume, solo celle d'acqua)
const flowX=new Float32Array(N*N),flowY=new Float32Array(N*N);  // verso della corrente (vettore unitario; x = est, y = sud)
let flowAvg=0,windP=null;
const FERT_HIGH=70;                                  // da qui la terra è "ottima" per le colture
// distanza (in celle, approssimata) dalla cella sorgente più vicina: chamfer in due passate
function distField(isSrc){
  const d=new Float32Array(N*N),BIG=1e4,D2=1.4142;
  for(let i=0;i<N*N;i++)d[i]=isSrc(i)?0:BIG;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x;let v=d[i];
    if(x>0)v=Math.min(v,d[i-1]+1);
    if(y>0){v=Math.min(v,d[i-N]+1);if(x>0)v=Math.min(v,d[i-N-1]+D2);if(x<N-1)v=Math.min(v,d[i-N+1]+D2);}
    d[i]=v;}
  for(let y=N-1;y>=0;y--)for(let x=N-1;x>=0;x--){const i=y*N+x;let v=d[i];
    if(x<N-1)v=Math.min(v,d[i+1]+1);
    if(y<N-1){v=Math.min(v,d[i+N]+1);if(x<N-1)v=Math.min(v,d[i+N+1]+D2);if(x>0)v=Math.min(v,d[i+N-1]+D2);}
    d[i]=v;}
  return d;
}
// La fertilità dipende dal terreno com'è nato, non da com'è adesso: cava e miniera tolgono rocce e minerali durante la partita, ma il suolo non deve cambiare.
// Dopo un caricamento si rigenera il terreno naturale dal seme (e si rimettono a posto le griglie vive); se non coincide con l'acqua della partita si usa quello attuale.
function naturalTerrain(){
  if(!(S.mapTries>0))return null;
  const live=[tree,rock,ore,water,aq,aqV].map(a=>a.slice()),sd0=seed; // v76: genTerrain rifà anche le falde: si rimettono a posto
  genTerrain(S.mode,S.seed|0,(S.mapTries|0)-1);
  const nat={rock:rock.slice(),ore:ore.slice()};let same=true;for(let i=0;i<N*N;i++)if(water[i]!==live[3][i]){same=false;break;}
  [tree,rock,ore,water,aq,aqV].forEach((a,k)=>a.set(live[k]));seed=sd0;
  return same?nat:null;
}
function computeEnv(nat){
  const nr=nat?nat.rock:rock,no=nat?nat.ore:ore;
  const river=S.mode==='river',dW=distField(i=>water[i]>0),dR=distField(i=>nr[i]>0||no[i]>0);
  // fertilità: macchie di suolo (rumore a tre scale) + terra di riva (più ricca lungo un fiume) − suolo magro vicino a rocce e minerali.
  // Il valore grezzo è poi riportato ai percentili della mappa: ogni valle ha sempre circa un quinto di terra ottima (>= FERT_HIGH) e qualche zona magra
  const raw=new Float32Array(N*N),land=[];
  for(let i=0;i<N*N;i++){
    if(water[i]){fert[i]=0;continue;}
    if(nr[i]||no[i]){fert[i]=Math.round(hash(i,77)*12);continue;}
    const x=(i%N)/SC,y=((i/N)|0)/SC;
    const n=vnoise(x*0.07+700,y*0.07+310)*0.55+vnoise(x*0.19+120,y*0.19+940)*0.30+vnoise(x*0.5+40,y*0.5+10)*0.15;
    const near=Math.exp(-dW[i]/(SC*(river?6:5)))*(river?0.30:0.18),stony=Math.exp(-dR[i]/(SC*2.5))*0.38;
    raw[i]=n+near-stony;land.push(raw[i]);
  }
  if(land.length){
    const sv=Float32Array.from(land).sort(),at=p=>sv[Math.min(sv.length-1,Math.floor(p*(sv.length-1)))];
    const A=[[at(0),6],[at(0.25),32],[at(0.5),50],[at(0.8),FERT_HIGH],[at(1),97]];
    for(let i=0;i<N*N;i++){
      if(water[i]||nr[i]||no[i])continue;
      const v=raw[i];let k=1;while(k<A.length-1&&v>A[k][0])k++;
      const a=A[k-1],b=A[k],t=b[0]>a[0]?Math.max(0,Math.min(1,(v-a[0])/(b[0]-a[0]))):0;
      fert[i]=Math.round(a[1]+(b[1]-a[1])*t);
    }
  }
  // corrente: solo nel fiume. Il verso segue la direzione locale del letto (asse principale dell'acqua intorno alla cella),
  // la forza cresce dove il letto è stretto e verso il centro del canale, cala sui guadi (acqua bassa)
  flowS.fill(0);flowX.fill(0);flowY.fill(0);flowAvg=0;
  if(!river)return;
  const ws=[];for(let i=0;i<N*N;i++)if(water[i]&&water[i]<3)ws.push(i);   // v77: il mare (3) non ha corrente di fiume
  if(ws.length<30)return;
  let mx=0,my=0;for(const i of ws){mx+=i%N;my+=(i/N)|0;}mx/=ws.length;my/=ws.length;
  let sxx=0,syy=0,sxy=0;for(const i of ws){const dx=(i%N)-mx,dy=((i/N)|0)-my;sxx+=dx*dx;syy+=dy*dy;sxy+=dx*dy;}
  const ang=0.5*Math.atan2(2*sxy,sxx-syy);let gx=Math.cos(ang),gy=Math.sin(ang);
  if(S.sea&&S.seaSide>=0){const sx=[1,0,-1,0][S.seaSide],sy=[0,1,0,-1][S.seaSide];if(gx*sx+gy*sy<0){gx=-gx;gy=-gy;}}   // v80: con il mare il fiume scorre verso il mare
  else if(hash(11,17)<0.5){gx=-gx;gy=-gy;}                // il seme decide da che parte scorre il fiume
  const dB=distField(i=>!water[i]),RW=14;
  let sum=0;
  for(const i of ws){
    const c0=i%N,r0=(i/N)|0;let n=0,ax=0,ay=0,axx=0,ayy=0,axy=0,hw=0;
    for(let yy=Math.max(0,r0-RW);yy<=Math.min(N-1,r0+RW);yy++)for(let xx=Math.max(0,c0-RW);xx<=Math.min(N-1,c0+RW);xx++){
      const j=yy*N+xx;if(!water[j])continue;n++;ax+=xx;ay+=yy;axx+=xx*xx;ayy+=yy*yy;axy+=xx*yy;if(dB[j]>hw)hw=dB[j];}
    let tx=gx,ty=gy;
    if(n>=20){
      const m1=ax/n,m2=ay/n,vxx=axx/n-m1*m1,vyy=ayy/n-m2*m2,vxy=axy/n-m1*m2,tr=vxx+vyy,df=Math.sqrt(Math.max(0,(vxx-vyy)*(vxx-vyy)/4+vxy*vxy));
      if(tr>0&&(tr/2+df)/Math.max(1e-6,tr/2-df)>1.3){const a=0.5*Math.atan2(2*vxy,vxx-vyy);tx=Math.cos(a);ty=Math.sin(a);if(tx*gx+ty*gy<0){tx=-tx;ty=-ty;}}  // letto abbastanza allungato: la direzione locale è affidabile
    }
    const narrow=Math.max(0,Math.min(1,(10.5-hw)/6.3)),prof=0.45+0.55*Math.min(1,dB[i]/Math.max(1.5,hw));
    let v=(0.30+0.50*narrow)*prof;if(water[i]===2)v*=0.8;
    flowS[i]=v;flowX[i]=tx;flowY[i]=ty;sum+=v;
  }
  flowAvg=sum/ws.length;
}
// il fiume è magro a fine estate, gonfio in primavera (disgelo), fermo d'inverno col ghiaccio
function flowSeason(){
  if(S.frozen)return 0;
  const yl=SEASON_DAYS*4,yd=(((S.day|0)%yl)+(S.f||0))/yl;
  return Math.max(0.35,1+0.4*Math.cos(2*Math.PI*(yd-0.08)));
}
const FLOW_MS=2.5;                                   // metri al secondo a forza 1 (solo per la scheda)
function flowLabel(v){return v<0.15?'debole':v<0.4?'moderata':v<0.7?'forte':'impetuosa';}
function riverInfo(){
  const on=S.mode==='river'&&flowAvg>0,f=flowSeason(),avg=on?Math.min(1,flowAvg*f):0;
  return {on,frozen:!!S.frozen&&on,factor:f,avg,ms:+(avg*FLOW_MS).toFixed(1),label:!on?'nessuna: il lago è calmo':S.frozen?'ferma: il fiume è ghiacciato':flowLabel(avg)};
}
// vento: direzione e forza dipendono solo dal seme e dal tempo (vira piano nei giorni, rinforza d'autunno e d'inverno)
const COMPASS8=['Nord','Nord-Est','Est','Sud-Est','Sud','Sud-Ovest','Ovest','Nord-Ovest'];
const WIND_NAME=['Tramontana','Grecale','Levante','Scirocco','Ostro','Libeccio','Ponente','Maestrale'];
function windLabel(s){return s<0.1?'calmo':s<0.25?'brezza leggera':s<0.45?'brezza tesa':s<0.65?'vento forte':s<0.85?'burrasca':'tempesta';}
function windNow(){
  if(!windP){const R=mulberry(((S.seed|0)^0x57494e44)>>>0);windP={th0:R()*Math.PI*2,p:[R()*6.2832,R()*6.2832,R()*6.2832,R()*6.2832]};}
  const TAU=Math.PI*2,d=(S.t+6)/DAY,P=windP.p;
  const th=windP.th0+0.8*Math.sin(TAU*d/5.3+P[0])+0.35*Math.sin(TAU*d/2.6+P[1]);   // verso cui soffia (rad: 0 = est, 90° = sud)
  let sp=0.36+0.22*Math.sin(TAU*d/2.1+P[2])+0.12*Math.sin(TAU*d/0.55+P[3])+(S.season===3?0.1:S.season===2?0.05:0);
  sp=Math.max(0.03,Math.min(1,sp));
  const vx=Math.cos(th),vy=Math.sin(th),brg=(Math.atan2(vx,-vy)+TAU)%TAU,from=Math.round(((brg+Math.PI)%TAU)/(Math.PI/4))%8;
  return {vx,vy,sp,kmh:Math.round(sp*60),from,fromName:COMPASS8[from],trad:WIND_NAME[from],label:windLabel(sp)};
}
// vento in una cella: i boschi lo frenano, l'acqua aperta lo lascia correre, il terreno lo devia di poco
function windAt(cx,cy,w){
  w=w||windNow();let tr=0,n=0;
  for(let yy=Math.max(0,cy-4);yy<=Math.min(N-1,cy+4);yy++)for(let xx=Math.max(0,cx-4);xx<=Math.min(N-1,cx+4);xx++){n++;if(tree[yy*N+xx])tr++;}
  const sh=Math.min(1,tr/n/0.22),a=Math.atan2(w.vy,w.vx)+(vnoise(cx/SC*0.12+400,cy/SC*0.12+250)-0.5)*0.7*(1-sh*0.5);
  return {vx:Math.cos(a),vy:Math.sin(a),sp:Math.max(0.02,Math.min(1,w.sp*(water[cy*N+cx]?1.12:1)*(1-0.6*sh)))};
}

function init(sd,mode,diff,opt){
  seed=sd||7;S.mode=mode==='river'?'river':'lake';S.sea=(opt&&opt.sea)?1:0;S.diff=DIFFS[diff]?diff:'normale';S.repairs=0;S.ruined=0;
  for(const a of [tree,rock,ore,water,sap,road,dist,door,cen])a.fill(0);
  gate.fill(0);gatedSet.clear();
  occ.fill(0);field.fill(0);lastStep.fill(0);wear.fill(0);plev.fill(0);phit.fill(0);pexp.fill(0);attr.fill(0);sapT.fill(0);
  buildings.clear();stCache=null;villagers=[];vmap.clear();reg.clear();resv.clear();plantResv.clear();nextId=1;guests.length=0;
  S.t=0;S.horseT=0;S.basketT=0;S.noriaAcc=0;S.iceT=0;S.iceAcc=0;S.netT=0;S.netAcc=0;S.netFrac=0;S.nailT=0;S.nailAcc=0;S.furT=0;S.furAcc=0;S.basketAcc=0;S.horseHungry=0;S.glassT=0;S.potT=0;S.potAcc=0;S.soapT=0;S.soapAcc=0;S.writeT=0;S.writeAcc=0;S.candleT=0;S.candleAcc=0;S.cartTrips=0;S.fishN=0;S.boatWear=0;S.bargeTrips=0;S.wtype={spear:0,sword:0,bow:0};S.festA=[];S.fests=0;festSeq=0;S.edicts=EDICT0();S.births=0;S.deaths=0;S.buried=0;S.unburied=0;S.extra={};S.wh={wood:0,stone:0,iron:0};S.xf={wood:0,stone:0,iron:0};S.stock={wood:30,stone:10,iron:0,grain:0,flour:0,planks:0,tools:0,cloth:0,clothes:0,bread:0,fish:0,meat:0,game:0,rope:0,charcoal:0,bars:0,weapons:0,clay:0,bricks:0,lime:0,salt:0,cured:0,cheese:0,beer:0,wine:0,hides:0,leather:0,shoes:0,barrels:0,carts:0,pitch:0,boats:0,barges:0,wax:0,candles:0,honey:0,mead:0,potash:0,tallow:0,soap:0,pots:0,glass:0,horses:0,paper:0,parchment:0,oil:0,manure:0,spirits:0,alum:0,tiles:0,bells:0,hshoes:0,armor:0,grilles:0,plaster:0,altars:0,stakes:0,beams:0,mortar:0,slabs:0,pipes:0,ice:0,nets:0,sweets:0,carvings:0,stained:0,tapestries:0,nails:0,fruit:0,preserves:0,butter:0,aged:0,baskets:0,saddles:0,furs:0,codices:0,clock:0};S.inflight={wood:0,stone:0,iron:0};S.grow=0;S.left=0;S.att={joy:0,unemp:0,a:0,bonus:0};S.skv=2;S.pet=[];S.petNext=0;S.petSeq=0;S.petOk=0;S.petNo=0;S.petLate=0;S.arrivedFam=0;S.barters=0;S.mktSales=0;S.mktCash=0;S.helps=0;S.visits=0;S.settled=0;S.season=0;S.year=1;S.frozen=false;acc.a1=0;acc.a05=0;acc.farm=0;acc.attr=99;for(const k in told)delete told[k];
  S.deathsBy={age:0,cold:0,hunger:0,ill:0};S.plague={on:false,since:0,dead:0};S.inherits=0;S.cured=0;S.sickTot=0;S.moves=0;S.made={};S.delivered=0;S.coins=COINS0;S.fin=mkFin();S.taxDay=-1;S.taxRate='normal';S.ledger={snap:null,rows:[]};S.routes=mkRoutes();S.tradeOpt={sell:true,buy:true};S.tradeSet={};S.tlog=[];S.trade={sold:0,bought:0,visits:0};
  S.castle=null;S.castleT=0;S.castleSaid=0;castleDirty=true;inCastle.fill(0);S.story=!!(opt&&opt.story);S.rank=0;S.proj={};S.edp=1;S.chv=1;S.faith=0;S.favors=0;S.favM=0;S.msgs=[];S.raid=raid0();S.wolf=wolf0();S.war=war0();S.rk=0;S.gov=0;S.govT=0;S.govV=2;S.aid=aid0();S.grace=grace0();S.fame=0;S.dio=dio0();
  let okT=false,att=0;const base=(sd||7)|0;
  for(;att<48&&!okT;att++){genTerrain(S.mode,base,att);okT=terrainOK(S.mode);}
  S.seed=base;S.mapTries=att;S.mapOK=okT;
  // v63: nelle partite nuove il pozzo si scava solo su una falda scoperta; all'inizio è nota la parte della falda che passa sotto il Centro Cittadino
  S.aqRule=!!(opt&&opt.aquifers);S.dowsed=0;aqK.fill(0);
  for(let i=0;i<N*N;i++)if(aq[i]&&aqV[i]===1&&Math.hypot(i%N-CEN,((i/N)|0)-CEN)<=AQ_REVEAL_R)aqK[i]=1;
  for(let i=0;i<N*N;i++){const x=i%N,y=(i/N)|0;jit[i]=hash(x,y+500)*0.15;}
  prot.fill(0);genUnder();bT.fill(-1e9);S.berries=0;
  windP=null;computeEnv();
  updClock();
  addBuilding('store',(CT-1)*SC,(CT-1)*SC,true,{center:true});
  for(let k=0;k<3;k++){const v=addVillager(cx2w((CT-1)*SC+1+k*2),cy2w((CT-1)*SC+9),22+k*4);arrivalLit(v,true);logV(v,'Partito da Rocca Nera con la carovana: uno dei primi abitanti del borgo.');
    // v93: uno dei tre è il monaco che ha condotto la carovana fin qui: servirà nella prima chiesa
    if(k===2)makeCleric(v,'monk','Il monaco che ha condotto la carovana fin qui: servirà nella prima chiesa del borgo.');}
  computeAttr();
  hooks.trees();hooks.rocks();hooks.saps();hooks.ground();
}

const dimsOf=(t,rot)=>(rot&1)?[t.h,t.w]:[t.w,t.h];
// v206: corsia di passaggio della porta del castello (2 celle larghe, al centro del lato lungo: la porta è 6×2 o 2×6)
function gateLane(x,y,rot){const L=[];if(rot&1){for(let yy=y+2;yy<=y+3;yy++)for(let xx=x;xx<x+2;xx++)L.push(yy*N+xx);}else{for(let yy=y;yy<y+2;yy++)for(let xx=x+2;xx<=x+3;xx++)L.push(yy*N+xx);}return L;}
function entranceOf(x,y,w,h,rot){
  switch(rot|0){case 0:return [x+(w>>1),y+h];case 1:return [x-1,y+(h>>1)];case 2:return [x+(w>>1),y-1];default:return [x+w,y+(h>>1)];}
}
const BLOCKED=i=>occ[i]||water[i]||tree[i]||rock[i]||ore[i]||door[i]||field[i]||sap[i]||cen[i]===2;
function entOK(ex,ey){if(ex<0||ey<0||ex>=N||ey>=N)return false;return !BLOCKED(ey*N+ex);}
// v32: la casa è un rettangolo (hw×hh, da 3×3 a 6×4), il giardino è un insieme libero di celle (b.gcells: a lato, a L, a U, intorno alla casa, triangolare)
// taglio diagonale: n = normale verso l'esterno, k = offset; diagVal(b,X,Y) > 0 fuori dal taglio
function diagOf(p,gcs){const dx=p[2]-p[0],dy=p[3]-p[1],L=Math.hypot(dx,dy);let nx=dy/L,ny=-dx/L,k=nx*p[0]+ny*p[1];let mx=0,my=0;for(const i of gcs){mx+=i%N+.5;my+=((i/N)|0)+.5;}mx/=gcs.length;my/=gcs.length;if(nx*mx+ny*my-k>0){nx=-nx;ny=-ny;k=-k;}return {p,n:[nx,ny],k};}
const diagVal=(b,X,Y)=>b.diag.n[0]*X+b.diag.n[1]*Y-b.diag.k;
function lotCells(b){const c=[];for(let yy=b.hy;yy<b.hy+b.hh;yy++)for(let xx=b.hx;xx<b.hx+b.hw;xx++)c.push(yy*N+xx);for(const i of b.gcells)c.push(i);if(b.wing)for(const r of b.wing)for(let yy=r.y;yy<r.y+r.h;yy++)for(let xx=r.x;xx<r.x+r.w;xx++)c.push(yy*N+xx);return c;}
function addBuilding(type,x,y,done,o){
  const t=BT[type];o=o||{};stCache=null;
  const rot=o.rot|0;let w,h;
  if(o.w){w=o.w;h=o.h;}else{[w,h]=dimsOf(t,rot);}
  const b={id:nextId++,type,x,y,w,h,rot,state:done?'done':'site',got:mkMat(),fly:mkMat(),cost:done?null:costOf(type,true),prog:done?1:0,workers:[],want:(type==='sheepfold'&&o&&o.owner)?0:t.want,
    cell:(y+(h>>1))*N+(x+(w>>1)),entrance:-1,zone:null};
  if(type==='house'){
    const goods={};for(const g of GOODS)goods[g]=0;const ate={};for(const g of TYPES)ate[g]=-999;
    const gcs=o.gcells.slice(),gxs=gcs.map(i=>i%N),gys=gcs.map(i=>(i/N)|0),gx0=Math.min(...gxs),gy0=Math.min(...gys);
    let mx=0,my=0;for(const i of gcs){mx+=i%N;my+=(i/N)|0;}mx/=gcs.length;my/=gcs.length;
    let gcc=gcs[0],gbd=1e9;for(const i of gcs){const d=Math.hypot(i%N-mx,((i/N)|0)-my);if(d<gbd){gbd=d;gcc=i;}}
    Object.assign(b,{hx:o.hx,hy:o.hy,hw:o.hw||3,hh:o.hh||3,gfull:o.gfull!==false,gcells:gcs,shape:o.shape||'rect',diag:o.diag?diagOf(o.diag,gcs):null,gx:gx0,gy:gy0,gw:Math.max(...gxs)-gx0+1,gh:Math.max(...gys)-gy0+1,door:o.door,cell:(o.hy+((o.hh||3)>>1))*N+o.hx+((o.hw||3)>>1),gc:gcc,variant:o.variant|0,level:1,up:0,crop:o.crop,side:o.side||'none',pure:!!o.pure,dens:!!o.dens,craft:false,bake:false,weave:false,tailor:false,ovile:null,warm:true,heatDay:-1,ext:[],members:[],pa:{g:0,c:0,b:0,w:0,t:0},hungry:0,tradeCool:0,stall:null,farm:null,attr:0,
      birthT:S.t+DAY*2,taxT:TAX_WEEK,cash:0,wk:0,goods,ate,head:null,legacy:null,well:50,flags:{food:false,water:false,church:false,attr:true,tools:true,heat:true,mat:true,fuel:true}});
    if(b.dens){b.goods.veg=3;b.goods.firewood=2;}else b.goods[gardenGood(b.crop)]=3; // v66: la casa ad alta densità non ha orto: parte con una piccola scorta
    // la famiglia del giardino della legna non ha orto né galline: arriva con una piccola scorta di ortaggi, poi mangia solo ciò che baratta al mercato (o che pesca/caccia)
    if(b.crop==='wood')b.goods.veg=3;
    door[o.door]=1;gate[o.door]=b.id;gatedSet.add(b.id);b.entrance=o.door;
    b.cells=lotCells(b);
    if(o.plan&&o.plan.length){b.plan=o.plan.slice();for(const i of b.plan)occ[i]=b.id;} // v57: area del giardino futuro, riservata (non costruita) fino al livello 2
  }
  if(type==='stall')Object.assign(b,{owner:o.owner,open:false,keeper:null,shop:!!o.shop});  // v204: shop = banco di bottega (vende a denaro), altrimenti banco del baratto
  if(type==='farm')Object.assign(b,{owner:o.owner||null,fields:[]});
  if(type==='sheepfold')Object.assign(b,{owner:o.owner||null,fields:[],pen:[],buf:0});
  if(type==='inn')Object.assign(b,{pantry:0,guestsIn:0,horses:0});
  if(type==='school'||type==='infirmary')b.pupils=0;
  if(WS[type])b.out={tools:0,bread:0,cloth:0,clothes:0,fish:0,meat:0,game:0,rope:0,flaxf:0,hempf:0,dyed:0,fulled:0,yarn:0};
  if(type==='retting'||type==='dyehouse'||type==='winery')b.inp={flax:0,hemp:0,dye:0,vine:0};
  if(type==='farm')b.crop='grain';
  if(type==='mercery')b.shelf={tools:0,bread:0,cloth:0,clothes:0,fish:0,meat:0,game:0};
  if(type==='taxoffice')Object.assign(b,{visits:0,collected:0});
  if(type==='surgeon')b.healed=0;
  if(SAC[type])b.cem=null;
  if(type==='cemetery')b.owner=o.owner;
  if(type==='wood'||type==='quarry'||type==='mine')b.buf=0;
  if(type==='sheepfold')b.milk=0;
  if(type==='store'){b.center=!!o.center;b.stage=0;
    if(b.center){
      for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)cen[yy*N+xx]=1;
      const g0=x+((w-4)>>1);
      if(y+h<N)for(let xx=g0;xx<g0+4;xx++)cen[(y+h)*N+xx]=2;
    }}
  if(!NOGATE[type]&&!b.center){const [ex,ey]=entranceOf(x,y,w,h,rot);if(entOK(ex,ey)){const e=ey*N+ex;b.entrance=e;door[e]=1;gate[e]=b.id;gatedSet.add(b.id);}}
  if(type==='castlegate'){const L=new Set(gateLane(x,y,rot)),cs=[];for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){const i=yy*N+xx;if(!L.has(i))cs.push(i);}b.cells=cs;b.lane=[...L];} // v206: la corsia centrale della porta resta libera: si passa di lì
  if(b.cells){for(const i of b.cells){occ[i]=b.id;wear[i]=0;road[i]=0;plev[i]=0;phit[i]=0;pexp[i]=0;}}
  else for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){const i=yy*N+xx;occ[i]=b.id;wear[i]=0;road[i]=0;plev[i]=0;phit[i]=0;pexp[i]=0;}
  buildings.set(b.id,b);occStamp++;hooks.building(b);hooks.ground();acc.attr=99;
  return b;
}
function addVillager(x,z,age,fam,parTrait){
  if(age===undefined)age=20+Math.random()*20;
  const sex=Math.random()<0.5?'M':'F',name=pick(sex==='M'?MNAMES:FNAMES),fm=fam||pick(FAMS);
  const v={age,child:age<14,edu:0,schooled:false,sd:false,life:62+Math.random()*20,xr:null,id:nextId++,x,z,cell:w2cell(x,z),path:[],state:'idle',carry:null,cq:0,cargo:null,task:null,job:null,home:null,stall:null,timer:0,cool:0,fa:0,moving:false,inside:false,
    target:-1,day:-1,next:'sleep',n:{water:55+Math.random()*45,food:55+Math.random()*45,rest:60+Math.random()*40,church:50+Math.random()*50,social:50+Math.random()*50},nv:0.85+Math.random()*0.3,nc:null,helpH:0,err:null,duty:false,
    name,fam:fm,sex,ill:null,immT:0,trade:null,sk:{},inh:false,sch:null,trait:parTrait!==undefined?parTrait:rollTrait(),joy:50,sad:0,lv:1,lx:0,lowT:0};
  reg.set(v.id,{id:v.id,name,fam:fm,sex,born:S.t-age*AGEY,died:null,cause:null,ageD:null,par:[],kids:[],log:[],trade:null,sk:null,inh:false,schooled:false,trait:v.trait});
  villagers.push(v);vmap.set(v.id,v);hooks.villager(v);return v;
}

function nearAny(arr,x,y,r){for(let yy=Math.max(0,y-r);yy<=Math.min(N-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(N-1,x+r);xx++)if(arr[yy*N+xx]>0)return true;return false;}
function countNear(arr,x,y,r,val){let c=0;for(let yy=Math.max(0,y-r);yy<=Math.min(N-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(N-1,x+r);xx++)if(val?arr[yy*N+xx]===val:arr[yy*N+xx]>0)c++;return c;}
function centerCell(){let c=-1;for(const b of buildings.values())if(b.type==='store'&&b.state==='done'){if(b.center)return b.cell;c=b.cell;}return c;}
// regole di passaggio condivise da A* e dalla propagazione di raggiungibilità
function canStep(cur,cx,cy,k,ni,nx,ny,sOcc,tocc){
  if(wb(ni))return false;
  const co=occ[ni];if(co&&co!==tocc&&co!==sOcc)return false;
  {const cc=cen[cur]===1,cn=cen[ni]===1;if(cc!==cn){if(k>=4)return false;if(cen[cc?ni:cur]!==2)return false;}}
  {const a=occ[cur];if(co!==a){if(a>0&&gatedSet.has(a)&&(k>=4||gate[ni]!==a))return false;if(co>0&&gatedSet.has(co)&&(k>=4||gate[cur]!==co))return false;}}
  if(k>=4){const oa=occ[cy*N+nx],ob=occ[ny*N+cx];if((oa&&oa!==tocc&&oa!==sOcc)||(ob&&ob!==tocc&&ob!==sOcc))return false;if(wb(cy*N+nx)||wb(ny*N+cx))return false;}
  return true;
}
function flood(marks){
  const c=centerCell();if(c<0)return false;
  const saved=marks.map(i=>occ[i]);for(const i of marks)occ[i]=-9;
  ignoreFrozen=true;rstamp++;const sOcc=occ[c];
  let qh=0,qt=0;rq[qt++]=c;rs[c]=rstamp;
  while(qh<qt){const cur=rq[qh++],cx=cur%N,cy=(cur/N)|0;
    for(let k=0;k<8;k++){const nx=cx+DX[k],ny=cy+DY[k];if(nx<0||ny<0||nx>=N||ny>=N)continue;const ni=ny*N+nx;if(rs[ni]===rstamp)continue;
      if(!canStep(cur,cx,cy,k,ni,nx,ny,sOcc,0))continue;rs[ni]=rstamp;rq[qt++]=ni;}}
  ignoreFrozen=false;marks.forEach((i,k)=>{occ[i]=saved[k];});return true;
}
function reachable(goal,marks){if(!flood(marks))return true;return rs[goal]===rstamp;}
function doorsAfterFlood(x0,y0,x1,y1,marks){
  for(let y=Math.max(0,y0-4);y<=Math.min(N-1,y1+4);y++)for(let x=Math.max(0,x0-4);x<=Math.min(N-1,x1+4);x++){
    const i=y*N+x;if(door[i]&&!marks.includes(i)&&rs[i]!==rstamp)return false;
  }
  return true;
}
function doorsOK(x0,y0,x1,y1,marks){if(!flood(marks))return true;return doorsAfterFlood(x0,y0,x1,y1,marks);}
const connCache=new Map();let connStamp=-1;
function connectMsg(w,h,x,y,ent){
  if(centerCell()<0)return '';
  if(connStamp!==occStamp){connCache.clear();connStamp=occStamp;}
  const key=w+','+h+','+x+','+y+','+ent;if(connCache.has(key))return connCache.get(key);
  const marks=[];for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)marks.push(yy*N+xx);
  flood(marks);
  let ok=false;
  if(ent>=0)ok=rs[ent]===rstamp;
  else{
    const chk=(xx,yy)=>{if(xx<0||yy<0||xx>=N||yy>=N)return false;const i=yy*N+xx;return !BLOCKED(i)&&rs[i]===rstamp;};
    for(let xx=x;xx<x+w&&!ok;xx++)if(chk(xx,y-1)||chk(xx,y+h))ok=true;
    for(let yy=y;yy<y+h&&!ok;yy++)if(chk(x-1,yy)||chk(x+w,yy))ok=true;
  }
  let msg=ok?'':"Nessun accesso: l'ingresso deve poter essere raggiunto dalle altre vie";
  if(!msg&&!doorsAfterFlood(x,y,x+w-1,y+h-1,marks))msg="Bloccherebbe l'ingresso di una casa vicina";
  connCache.set(key,msg);return msg;
}
function canPlace(type,x,y,rot){
  const t=BT[type];rot=rot|0;const [w,h]=dimsOf(t,rot);
  if(x<0||y<0||x+w>N||y+h>N)return 'Fuori dal territorio';
  for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){
    const i=yy*N+xx;
    if(water[i])return "Non si può costruire sull'acqua";
    if(occ[i])return 'Spazio già occupato';
    if(tree[i]||sap[i])return 'Ci sono alberi: serve spazio libero';
    if(rock[i]||ore[i])return 'Ci sono rocce o minerale: serve spazio libero';
    if(field[i])return 'Campo coltivato di una fattoria';
    if(door[i])return "Ingresso di un edificio: lascialo libero";
    if(cen[i]===2)return "Cancello del centro cittadino: lascialo libero";
    if(type==='sheepfold'&&dist[i]!==5)return "L'ovile va costruito dentro una zona Pascolo: disegnala prima (tasto P)";
    if(type==='well'&&S.aqRule&&!aqK[i])return "Qui non conosci nessuna falda: il pozzo si scava sull'acqua scoperta (zone azzurre). Cercala con il Rabdomante"+dwHint();
  }
  if(t.need==='tree'&&!nearAny(tree,x,y,36))return 'Servono alberi nelle vicinanze';
  if(t.need==='rock'&&!nearAny(rock,x,y,36))return 'Servono rocce nelle vicinanze';
  if(t.need==='ore'&&!nearAny(ore,x,y,36))return 'Serve una zona mineraria (ferro) nelle vicinanze';
  if(t.need==='water'&&countNear(water,x,y,14,1)<20)return 'Serve un lago o un fiume vicino';
  if(t.need==='forest'&&countNear(tree,x,y,15)<16)return 'Serve un bosco fitto nelle vicinanze';
  let ent=-1;
  if(!NOGATE[type]){const [ex,ey]=entranceOf(x,y,w,h,rot);if(!entOK(ex,ey))return "L'ingresso è bloccato: ruota l'edificio (R) o scegli un altro punto";ent=ey*N+ex;}
  if(type==='castlegate')return castleAccessMsg(type,x,y,w,h,rot); // v206: la corsia della porta resta libera, quindi non conta come ostacolo
  const cm=connectMsg(w,h,x,y,ent);if(cm)return cm;
  if(CASTLE_T.has(type))return castleAccessMsg(type,x,y,w,h,rot);
  return '';
}
// rotazione automatica per gli edifici fondati dagli abitanti: ingresso verso il centro, raggiungibile
function autoRot(type,x,y){
  const t=BT[type],c=centerCell(),cx=c>=0?c%N:N/2,cy=c>=0?(c/N)|0:N/2;
  const order=[0,1,2,3].map(r=>{const [w,h]=dimsOf(t,r);return [-((cx-(x+w/2))*ROTD[r][0]+(cy-(y+h/2))*ROTD[r][1]),r];}).sort((a,b)=>a[0]-b[0]);
  for(const [,r] of order){
    const [w,h]=dimsOf(t,r);if(x+w>N||y+h>N)continue;
    const [ex,ey]=entranceOf(x,y,w,h,r);if(!entOK(ex,ey))continue;
    const marks=[];for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)marks.push(yy*N+xx);
    if(!flood(marks))return r;
    if(rs[ey*N+ex]===rstamp&&doorsAfterFlood(x,y,x+w-1,y+h-1,marks))return r;
  }
  return -1;
}
function addCemetery(cid){
  const ch=buildings.get(cid);if(!ch||!SAC[ch.type]||ch.state!=='done')return {ok:false,msg:'Serve un edificio sacro completato'};
  if(ch.cem&&buildings.get(ch.cem))return {ok:false,msg:'La chiesa ha già un cimitero'};
  const c=BT.cemetery.cost;if(uncommitted('wood')<c.wood||uncommitted('stone')<c.stone)return {ok:false,msg:'Risorse insufficienti'};
  const f=ROTD[ch.rot|0],bx0=ch.x,by0=ch.y,W0=ch.w,H0=ch.h;
  const strip=(dx,dy)=>{if(dx===0){const w=9,h=4;return {x:bx0+((W0-w)>>1),y:dy>0?by0+H0:by0-h,w,h};}const w=4,h=9;return {x:dx>0?bx0+W0:bx0-w,y:by0+((H0-h)>>1),w,h};};
  const rects=[strip(-f[0],-f[1]),strip(-f[1],f[0]),strip(f[1],-f[0])];
  for(const r of rects){
    if(r.x<0||r.y<0||r.x+r.w>N||r.y+r.h>N)continue;
    let bad=false;
    for(let yy=r.y;yy<r.y+r.h&&!bad;yy++)for(let xx=r.x;xx<r.x+r.w;xx++){const i=yy*N+xx;if(occ[i]||water[i]||tree[i]||sap[i]||rock[i]||ore[i]||field[i]||door[i]||cen[i]===2){bad=true;break;}}
    if(bad||connectMsg(r.w,r.h,r.x,r.y,-1))continue;
    const cb=addBuilding('cemetery',r.x,r.y,false,{w:r.w,h:r.h,owner:cid});ch.cem=cb.id;return {ok:true,b:cb};
  }
  return {ok:false,msg:"Non c'è spazio libero accanto alla chiesa per un cimitero"};
}
// v32: gli edifici con assi nel costo le chiedono alla falegnameria; senza una falegnameria completata le assi si pagano in legno (2 legni per asse), così nessun cantiere si blocca.
const PLANK_CAP=24,PLANK_WOOD=2;
// v57: materiali di cantiere. Legno e pietra sempre; assi dalla falegnameria, mattoni dalla fornace, calce dal calcinaio. Senza la bottega che li produce si pagano in legno o pietra (più cari).
const MATS=['wood','stone','planks','bricks','lime'];
const MATNAME={wood:'legno',stone:'pietra',planks:'assi',bricks:'mattoni',lime:'calce'};
const mkMat=()=>({wood:0,stone:0,planks:0,bricks:0,lime:0});
const BRICK_STONE=1.5;
const hasMagazzino=()=>{for(const b of buildings.values())if(b.type==='store'&&!b.center&&b.state==='done')return true;return false;};
function costOf(type,use){
  const c=BT[type].cost;let wood=c.wood,stone=c.stone,planks=c.planks||0,bricks=c.bricks||0,lime=c.lime||0;
  const noMag=!hasMagazzino(); // v76: assi, mattoni e calce si stoccano solo in un Magazzino: senza, i cantieri si pagano in legno e pietra
  if(planks&&(noMag||!countDone('carpenter'))){wood+=PLANK_WOOD*planks;planks=0;}
  if(bricks&&(noMag||!countDone('brickworks'))){stone+=Math.ceil(bricks*BRICK_STONE);bricks=0;}
  if(lime&&(noMag||!countDone('limekiln'))){stone+=Math.ceil(lime*BRICK_STONE);lime=0;}
  if(mortarApplies(type)){stone=Math.ceil(stone*(1-MORTAR_SAVE));if(use)S.stock.mortar-=MORTAR_PER;}
  if(guildOn()&&type!=='guildhall'){wood=Math.max(1,Math.round(wood*(1-GUILD_SAVE)));stone=Math.max(1,Math.round(stone*(1-GUILD_SAVE)));}
  return {wood,stone,planks,bricks,lime};
}
const costRes=b=>b.cost||costOf(b.type);
// v56: un cantiere è un edificio in costruzione (state 'site') oppure una casa con un lavoro in corso (b.work: miglioramento o giardino): stessi costruttori, stessi trasporti
const isSite=b=>b.state==='site'||!!b.work;
const siteCell=s=>s.type==='house'?s.gc:s.cell;
function uncommitted(res){
  if(typeof SUPRUN!=='undefined'&&SUPRUN)return S.stock[res]||0;
  let v=S.stock[res]||0;
  for(const b of buildings.values())if(isSite(b)){const c=costRes(b);v-=(c[res]||0)-(b.got[res]||0)-(b.fly[res]||0);}   // v65.1: got/fly non hanno corde, barre, armi: prima davano NaN (e denari NaN al commercio) con un cantiere aperto
  return v;
}
// v173.1: cosa manca per un edificio: «mancano legno 5, assi 2», e per assi, mattoni e calce anche perché (nessun Magazzino che li accetti, nessuna bottega che li faccia)
function lackText(type){
  const c=costOf(type),miss=MATS.filter(k=>uncommitted(k)<(c[k]||0));if(!miss.length)return '';
  const maker={planks:'una falegnameria',bricks:'una fornace',lime:'un calcinaio'},mk={planks:['carpenter','sawmill'],bricks:['brickworks'],lime:['limekiln']};
  const why=k=>{
    if(!maker[k])return '';
    if(!hasMagazzino()||!storages().some(b=>!b.center&&polMax(b,k)>0))return ' (serve un Magazzino che accetti '+MATNAME[k]+')';
    if(!mk[k].some(t=>countDone(t)))return ' (serve '+maker[k]+')';
    return '';
  };
  return ': mancano '+miss.map(k=>MATNAME[k]+' '+Math.ceil((c[k]||0)-uncommitted(k))+why(k)).join(', ');
}
function afford(type){const c=costOf(type);return MATS.every(k=>uncommitted(k)>=(c[k]||0));}
function place(type,x,y,rot){
  const m=canPlace(type,x,y,rot);if(m)return {ok:false,msg:m};
  if(!afford(type))return {ok:false,msg:'Risorse insufficienti (parte del materiale è già destinata ad altri cantieri)'+lackText(type)};
  return {ok:true,b:addBuilding(type,x,y,false,{rot:rot|0})};
}

// v63: il rabdomante cerca acqua in un raggio di AQ_FIND_R celle e rivela le falde che trova (costa AQ_COST legni). Non rivela nulla a chi prova a piazzare un pozzo a caso: il messaggio è lo stesso con falda non scoperta e senza falda.
function dowse(cx,cy){
  cx=cx|0;cy=cy|0;if(cx<0||cy<0||cx>=N||cy>=N)return {ok:false,msg:'Fuori dal territorio'};
  const R=AQ_FIND_R,cells=[];let any=0;
  for(let y=Math.max(0,cy-R);y<=Math.min(N-1,cy+R);y++)for(let x=Math.max(0,cx-R);x<=Math.min(N-1,cx+R);x++){
    if(Math.hypot(x-cx,y-cy)>R)continue;const i=y*N+x;if(!aq[i])continue;any++;if(!aqK[i])cells.push(i);}
  if(any&&!cells.length)return {ok:false,msg:'Le falde di questa zona le conosci già: guarda le zone azzurre.'};
  if(uncommitted('wood')<AQ_COST)return {ok:false,msg:'Il rabdomante vuole '+AQ_COST+' legni (parte del legno è già destinata ai cantieri).'};
  S.stock.wood-=AQ_COST;S.dowsed=(S.dowsed|0)+1;
  if(!cells.length)return {ok:true,found:0,msg:'Il rabdomante non sente acqua qui sotto: prova più in là.'};
  for(const i of cells)aqK[i]=1;hooks.ground();stCache=null;
  return {ok:true,found:cells.length,msg:'Il rabdomante ha trovato una falda: ora puoi scavare il pozzo sulle zone azzurre.'};
}
function dropMarket(v){
  if(v.cargo&&v.state==='toMarket'){const h=buildings.get(v.home),o=buildings.get(v.cargo.owner);if(v.cargo.pay){if(h)h.cash=(h.cash|0)+v.cargo.pay;}else if(h)h.goods[v.cargo.s]+=v.cargo.q;if(o)o.goods[v.cargo.t]+=v.cargo.q;}  // v204: acquisto a denaro annullato = soldi restituiti
  v.cargo=null;v.carry=null;v.stall=null;v.path=[];v.state='idle';v.moving=false;
}
function release(vid){
  const v=vmap.get(vid);if(!v)return;
  v.job=null;
  if(v.state==='toDeliver'||v.state==='toSupS'||v.state==='toSupW'||v.state==='toStockG'||v.state==='toHut'||v.state==='toMSell'||v.state==='shop'||v.state==='toShop'){abortTask(v);return;}
  if((v.state==='toCenterT'||v.state==='toWhT')&&v.xr){S.xf[v.xr]=Math.max(0,S.xf[v.xr]-1);v.xr=null;}
  if(JOBSTATES.has(v.state)){resv.delete(v.target);plantResv.delete(v.target);v.path=[];v.carry=null;v.state='idle';v.moving=false;v.inside=false;}
}
function removeBuilding(id,noRefund){
  const b=buildings.get(id);if(!b)return;
  const t=BT[b.type];
  if(b.state==='site'||b.work){for(const k of MATS)S.stock[k]+=b.got[k]|0;if(b.work&&b.work.cells)for(const i of b.work.cells)if(occ[i]===b.id)occ[i]=0;if(b.work&&b.work.wing){const r=b.work.wing;for(let yy=r.y;yy<r.y+r.h;yy++)for(let xx=r.x;xx<r.x+r.w;xx++)if(occ[yy*N+xx]===b.id)occ[yy*N+xx]=0;}}
  if(b.state==='site'){}
  else if(!b.center&&!noRefund){S.stock.wood+=Math.floor(t.cost.wood/2);S.stock.stone+=Math.floor(t.cost.stone/2);for(const k of ['planks','bricks','lime'])S.stock[k]+=Math.floor((t.cost[k]||0)/2);}
  for(const vid of b.workers.slice()){release(vid);const w=vmap.get(vid);if(w){w.duty=false;w.noDutyT=S.t+DAY*0.5;}} // v113: chi perde il posto per una demolizione resta libero (non va subito di turno in casa) e può riempire i posti vuoti
  for(const v of villagers){
    if(v.home===id)v.home=null;
    if(v.job===id)release(v.id);
    if(b.type==='stall'&&(v.stall===id||(v.cargo&&v.cargo.stall===id&&v.state==='toMarket')))dropMarket(v);
  }
  buildings.delete(id);
  if(SAC[b.type]&&b.cem)removeBuilding(b.cem);
  if(b.type==='cemetery'){const ch=buildings.get(b.owner);if(ch)ch.cem=null;}
  if(b.center){for(let yy=b.y;yy<=b.y+b.h&&yy<N;yy++)for(let xx=b.x;xx<b.x+b.w;xx++)cen[yy*N+xx]=0;}
  if(b.cells){for(const i of b.cells)occ[i]=0;}
  else for(let yy=b.y;yy<b.y+b.h;yy++)for(let xx=b.x;xx<b.x+b.w;xx++)occ[yy*N+xx]=0;
  if(b.ext)for(const i of b.ext)occ[i]=0;
  if(b.plan)for(const i of b.plan)if(occ[i]===b.id)occ[i]=0;
  if(b.entrance>=0){door[b.entrance]=0;gate[b.entrance]=0;gatedSet.delete(b.id);}
  if(b.type==='house'){door[b.door]=0;if(b.stall)removeBuilding(b.stall);if(b.shopStall)removeBuilding(b.shopStall);if(b.farm)removeBuilding(b.farm);if(b.ovile)removeBuilding(b.ovile);}
  if(b.type==='farm'){for(const i of b.fields)if(field[i]===id)field[i]=0;const h=b.owner&&buildings.get(b.owner);if(h)h.farm=null;}
  if(b.type==='stall'){const h=buildings.get(b.owner);if(h){if(b.shop)h.shopStall=null;else h.stall=null;}}
  if(b.type==='sheepfold'){const h=b.owner&&buildings.get(b.owner);if(h)h.ovile=null;}
  occStamp++;stCache=null;hooks.removed(b);hooks.ground();acc.attr=99;
  if(b.type==='sheepfold')buildPens();
}
function canDemolish(b){
  if(b.center&&b.state==='done'&&['wood','stone','iron'].some(r=>S.stock[r]-S.wh[r]>0))return 'Il centro cittadino si può demolire solo quando non contiene più materiali: un magazzino secondario li porta via a poco a poco';
  return '';
}
function demolishAt(cx,cy){
  if(cx<0||cy<0||cx>=N||cy>=N)return '';
  const i=cy*N+cx;
  if(occ[i]){const b=buildings.get(occ[i]);if(b){const m=canDemolish(b);if(m)return m;removeBuilding(b.id);return 'ok';}}
  if(road[i]){road[i]=0;wear[i]=0;hooks.ground();return 'ok';}
  if(sap[i]){sap[i]=0;hooks.saps();return 'ok';}
  if(plev[i]>0){plev[i]=0;phit[i]=0;pexp[i]=0;hooks.ground();return 'ok';}
  return '';
}
function paintDistrict(x0,y0,x1,y1,type){
  let n=0;
  for(let y=Math.max(0,Math.min(y0,y1));y<=Math.min(N-1,Math.max(y0,y1));y++)for(let x=Math.max(0,Math.min(x0,x1));x<=Math.min(N-1,Math.max(x0,x1));x++){
    const i=y*N+x;if(water[i]===1||water[i]===3)continue;if(dist[i]!==type){dist[i]=type;n++;}
  }
  if(n)hooks.ground();return n;
}
// v85: bosco protetto — su=1 segna le celle come «da non tagliare», su=0 le libera; non vale sull'acqua
function paintNoCut(x0,y0,x1,y1,on){
  let n=0;on=on?1:0;
  for(let y=Math.max(0,Math.min(y0,y1));y<=Math.min(N-1,Math.max(y0,y1));y++)for(let x=Math.max(0,Math.min(x0,x1));x<=Math.min(N-1,Math.max(x0,x1));x++){
    const i=y*N+x;if(water[i])continue;if(prot[i]!==on){prot[i]=on;n++;}
  }
  if(n)hooks.ground();return n;
}
// v102: le strade tracciate sono un progetto dell'albero (id 'road') e ogni cella costa ROAD_STONE di pietra.
// Ritorna 'ok' se la cella è stata selciata, 'skip' se non c'è nulla da fare (fuori mappa, cella occupata o già strada),
// altrimenti il motivo del rifiuto (progetto non posseduto, pietra insufficiente) da mostrare al giocatore.
const ROAD_STONE=1;
function paintRoad(cx,cy){
  if(cx<0||cy<0||cx>=N||cy>=N)return 'skip';
  const i=cy*N+cx;if(occ[i]||tree[i]||rock[i]||ore[i]||road[i]||field[i]||water[i]||sap[i])return 'skip';
  if(!owns('road'))return 'Le strade selciate sono un progetto del Re: compralo nell\'albero (🏛️), ramo «Legno, pietra e ferro».';
  if(uncommitted('stone')<ROAD_STONE)return 'Non basta la pietra: ogni cella di strada ne costa '+ROAD_STONE+' (parte della pietra è già destinata ai cantieri).';
  S.stock.stone-=ROAD_STONE;
  road[i]=1;wear[i]=WMAX;plev[i]=0;phit[i]=0;pexp[i]=0;hooks.ground();
  return 'ok';
}
const ZONED={wood:1,quarry:1,mine:1,forester:1};
function setZone(id,cell,r){const b=buildings.get(id);if(!b||!ZONED[b.type])return;b.zone=cell<0?null:{c:cell,r:Math.max(6,Math.min(60,r|0))};}
// in modalità storia un editto si emana solo se il progetto è nell'albero (tranne noUpgrade); ritirarlo si può sempre
function setEdict(k,v){if(!(k in S.edicts))return false;if(v&&!owns('e_'+k))return false;S.edicts[k]=!!v;return true;}
function setWant(id,n){const b=buildings.get(id);if(!b)return;const w=Math.max(0,Math.min(BT[b.type].slots,n));if(SEASON_STAFF[b.type]){b.wantMax=w;seasonStaffOf(b);}else b.want=w;} // v188: dove c'è personale stagionale il giocatore sceglie i posti pieni (wantMax)

// ---- attrattiva ----
function computeAttr(){
  attr.fill(0);
  const add=(cx,cy,s,r)=>{
    for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(N-1,Math.ceil(cy+r));y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(N-1,Math.ceil(cx+r));x++){
      const d=Math.hypot(x-cx,y-cy);if(d<r)attr[y*N+x]+=s*(1-d/r);}
  };
  for(const b of buildings.values()){
    const cx=b.x+(b.w-1)/2,cy=b.y+(b.h-1)/2;let a=null;
    if(b.state==='site')a=b.type==='house'?[-0.3,3]:[-0.8,4];
    else if(b.work&&b.type==='house'&&b.level>1)a=[0.4*(b.level-1),3];
    else if(b.type==='house')a=b.level>1?[0.4*(b.level-1),3]:null;
    else if(b.type==='store')a=b.center?[0.5,6]:[-1.5,6];
    else a=ATTR[b.type]||null;
    if(a)add(cx,cy,a[0],a[1]);
    // v36.1: il giardino fisso (generico) abbellisce lo spazio intorno, tanto più quanto è grande
    if(b.type==='house'&&b.state==='done'&&b.pure){const gn=b.gcells.length+b.ext.length;add(b.gx+(b.gw-1)/2,b.gy+(b.gh-1)/2,0.3+0.05*(gn-9),6+(gn>>2));}
  }
  const unb=Math.min(1.5,S.unburied*0.15);if(unb>0)for(let i=0;i<N*N;i++)attr[i]-=unb;
  const ts=buildSAT(i=>tree[i]?1:0),ws=buildSAT(i=>water[i]===1||water[i]===3?1:0),R=10;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const c=rect(ts,x-R,y-R,2*R+1,2*R+1),w=rect(ws,x-R,y-R,2*R+1,2*R+1);
    attr[y*N+x]+=Math.min(1.5,c*0.06)+Math.min(1.5,w*0.0056);
  }
}
const attrLabel=a=>a>=3?'Ottima':a>=1?'Buona':a>=-1?'Discreta':a>=-3?'Rumorosa':'Pessima';

// ---- pathfinding ----
const gS=new Float32Array(N*N),came=new Int32Array(N*N),seen=new Uint32Array(N*N),closed=new Uint32Array(N*N);let stamp=0;
let hf=[],hi=[];
function hpush(f,i){let k=hf.length;hf.push(f);hi.push(i);while(k>0){const p=(k-1)>>1;if(hf[p]<=f)break;hf[k]=hf[p];hi[k]=hi[p];k=p;}hf[k]=f;hi[k]=i;}
function hpop(){const top=hi[0],lf=hf.pop(),li=hi.pop();const n=hf.length;if(n>0){let k=0;while(true){let c=2*k+1;if(c>=n)break;if(c+1<n&&hf[c+1]<hf[c])c++;if(hf[c]>=lf)break;hf[k]=hf[c];hi[k]=hi[c];k=c;}hf[k]=lf;hi[k]=li;}return top;}
function astar(s,g,tocc){
  if(s===g)return [];
  stamp++;const sOcc=occ[s];const gx=g%N,gy=(g/N)|0;
  hf=[];hi=[];hpush(0,s);gS[s]=0;seen[s]=stamp;came[s]=-1;
  while(hf.length){
    const cur=hpop();if(closed[cur]===stamp)continue;closed[cur]=stamp;if(cur===g)break;
    const cx=cur%N,cy=(cur/N)|0;
    for(let k=0;k<8;k++){
      const nx=cx+DX[k],ny=cy+DY[k];if(nx<0||ny<0||nx>=N||ny>=N)continue;
      const ni=ny*N+nx;if(closed[ni]===stamp)continue;
      if(!canStep(cur,cx,cy,k,ni,nx,ny,sOcc,tocc))continue;
      let c=1;if(road[ni])c=0.3;else c=PCOST[plev[ni]];
      if(tree[ni])c+=3;if(rock[ni]||ore[ni])c+=3;if(water[ni]===1&&bridgeOn(ni))c=0.35;else if(water[ni]===2)c+=1.2;else if(water[ni]===1||water[ni]===3)c+=0.8;c+=jit[ni];if(k>=4)c*=1.4142;
      const ng=gS[cur]+c;
      if(seen[ni]!==stamp||ng<gS[ni]){seen[ni]=stamp;gS[ni]=ng;came[ni]=cur;const ddx=Math.abs(nx-gx),ddy=Math.abs(ny-gy);hpush(ng+(ddx>ddy?ddx+0.4142*ddy:ddy+0.4142*ddx)*0.5,ni);}
    }
  }
  if(closed[g]!==stamp)return null;
  const p=[];let c=g;while(c!==s){p.push(c);c=came[c];}p.reverse();return p;
}
// Chi esce da casa passa dall'ingresso; chi rientra a casa arriva dall'ingresso.
function route(v,goal,tocc){
  // gli edifici con ingresso si raggiungono dalla porta: lavoratori e carichi restano visibili all'esterno
  if(tocc>0){const tb=buildings.get(tocc);if(tb&&tb.entrance>=0&&tb.type!=='house'&&goal===tb.cell){goal=tb.entrance;tocc=0;}}
  const p=astar(v.cell,goal,tocc);if(!p)return false;v.path=p;return true;
}

// ---- abitanti ----
// Ogni passaggio su una cella libera conta per il livello del sentiero: 0 -> 1 con 1 passaggio (dura 20 s), 1 -> 2 con 2 passaggi in quei 20 s (dura 40 s), 2 -> 3 con 4 passaggi (dura 80 s), 3 -> 4 con 8 passaggi (dura 240 s). Alla scadenza il livello scende di uno e riparte la durata di quello inferiore. Al livello 4 ogni passaggio rinnova la scadenza.
function stepOn(i){
  if(road[i])return;
  if(occ[i]||tree[i]||rock[i]||ore[i]||field[i]||water[i])return;
  lastStep[i]=S.t;
  const L=plev[i];
  if(L<MAXP){
    phit[i]++;
    if(phit[i]>=NEEDP[L]){
      plev[i]=L+1;phit[i]=0;pexp[i]=S.t+DUR[L+1];
      if(L+1===PATH)tell('path','Il passaggio degli abitanti ha formato un sentiero.');
      else if(L+1===MAXP)tell('path4','Un sentiero molto battuto: il terreno è ormai nudo e l\'erba impiegherà molto tempo a ricrescere.');
    }
  }else pexp[i]=S.t+DUR[MAXP];
  hooks.ground();
}
// movimento lungo il percorso (v38): agli angoli l'abitante taglia dolcemente la curva (SMOOTH_R) invece di girare di scatto sul centro della cella,
// e il corpo ruota gradualmente verso la direzione di marcia. L'ultima cella del percorso si raggiunge sempre esattamente.
// v57.1: SMOOTH_REACH deve superare il punto fisso della curva morbida (distanza d dal centro cella con d=0,5·L·(1-d/SMOOTH_R), L = distanza al centro della cella successiva:
// 0,667 ortogonale → 0,21; 0,943 diagonale → 0,264). Con 0,25 e passi piccoli (browser: 0,05 s) l'abitante restava fermo per sempre su certe curve diagonali.
const SMOOTH_R=0.6,SMOOTH_REACH=0.3;
function moveV(v,dt){
  if(!v.path.length){v.moving=false;return true;}
  v.inside=false;
  const ti=v.path[0],tx=cx2w(ti%N),tz=cy2w((ti/N)|0),ni=v.path[1];
  let sp=3.0;if(road[ti]||(water[ti]===1&&bridgeOn(ti)))sp*=1.45*(1+SLAB_SPEED*slabCover());else if(tree[ti]||water[ti]===2)sp*=0.6;else if(water[ti]===1||water[ti]===3)sp*=0.85;else sp*=PSPD[plev[ti]];
  if(v.ill)sp*=0.7;
  if(v.spd)sp*=v.spd;
  const dx=tx-v.x,dz=tz-v.z,d=Math.hypot(dx,dz),step=sp*dt;v.moving=true;
  const last=ni===undefined,reach=last?step:Math.max(step,SMOOTH_REACH);
  if(d<=reach){
    if(last){v.x=tx;v.z=tz;}
    v.cell=ti;v.path.shift();stepOn(ti);
    if(last){v.moving=false;return true;}
    if(d>step)return false; // curva: continua verso la cella successiva senza scattare sul centro
    v.x=tx;v.z=tz;
  }
  // punto di mira: vicino a un angolo si sposta verso la cella successiva (curva morbida)
  let ax=tx,az=tz;
  if(!last&&d<SMOOTH_R){const t=0.5*(1-d/SMOOTH_R);ax=tx+(cx2w(ni%N)-tx)*t;az=tz+(cy2w((ni/N)|0)-tz)*t;}
  const mx=ax-v.x,mz=az-v.z,md=Math.hypot(mx,mz);
  if(md>1e-6){
    const mv=Math.min(step,md);v.x+=mx/md*mv;v.z+=mz/md*mv;
    const want=Math.atan2(mx,mz);
    if(v.fa===undefined)v.fa=want;
    else{const df=Math.atan2(Math.sin(want-v.fa),Math.cos(want-v.fa));v.fa+=df*Math.min(1,dt*12);}
  }
  return false;
}
function nearestOf(type,cell,maxd){
  let best=null,bd=maxd*maxd;const cx=cell%N,cy=(cell/N)|0;
  for(const b of buildings.values()){if(!isT(b,type)||b.state!=='done'||(type==='church'&&!b.workers.length))continue;const d=(b.cell%N-cx)**2+((b.cell/N|0)-cy)**2;if(d<bd){bd=d;best=b;}}
  return best;
}
// v62: i materiali si consegnano al Magazzino più vicino; il centro cittadino solo se non c'è nessun Magazzino
const nearestStore=cell=>{let best=null,bd=600*600;const cx=cell%N,cy=(cell/N)|0;for(const b of buildings.values()){if(b.type!=='store'||b.state!=='done'||b.center)continue;const d=(b.cell%N-cx)**2+((b.cell/N|0)-cy)**2;if(d<bd){bd=d;best=b;}}return best||nearestOf('store',cell,600);};
// magazziniere: porta dal magazzino ai cantieri
// v46: chi porta un carico lo prende al magazzino e lo porta a UN cantiere preciso. own=true: lo porta il costruttore di quel cantiere
// v47: a mano si porta 1 pezzo per viaggio, col carretto 3. Il carretto ce l'hanno solo gli abitanti che lavorano in un Magazzino o nel centro
// (stessa regola della grafica: isWhWorker in render.js). Mai più di quanto serve al cantiere o di quanto c'è in magazzino.
const CART_LOAD=3,HAND_LOAD=1;
const atStore=v=>{const jb=v.job&&buildings.get(v.job);return !!jb&&jb.type==='store';};
function haulCap(v){return atStore(v)?CART_LOAD:S.stock.carts>=1?(S.stock.horses>=1?CART_LOAD+(shodCover()>=1?1:0):CART_AUX):HAND_LOAD+(basketCover()>=0.5?1:0);}
function useCart(v){if(atStore(v)||!(S.stock.carts>=1))return;S.cartTrips=(S.cartTrips|0)+1;if(S.cartTrips>=CART_TRIPS){S.cartTrips=0;S.stock.carts--;}}
function haulTo(v,s,own){
  const t=costRes(s);let r=null,need=0;
  for(const k of MATS){const nd=(t[k]||0)-(s.got[k]|0)-(s.fly[k]|0);if(nd>0&&S.stock[k]>0){r=k;need=nd;break;}}
  if(!r)return false;
  const st=nearestStore(v.cell);if(!st||!route(v,st.cell,st.id))return false;
  const n=Math.max(1,Math.min(haulCap(v),need,Math.floor(S.stock[r])));if(n>1)useCart(v);
  S.stock[r]-=n;s.fly[r]+=n;v.task={res:r,site:s.id,own:!!own,n};v.state='toStore';return true;
}
// gli altri (non costruttori) portano il materiale prima ai cantieri che non hanno ancora un costruttore, poi agli altri
function findHaul(v){
  for(const pass of [0,1])for(const s of buildings.values()){
    if(!isSite(s))continue;
    if(pass===0&&buildersAt(s.id)>0)continue;
    if(haulTo(v,s,false))return true;
  }
  return false;
}
const RESOF={wood:'wood',quarry:'stone',mine:'iron'};
const spaceForRes=res=>stockRoom(res)-S.inflight[res];
function tryCollect(v){
  if(!nearestStore(v.cell))return false;
  let best=null,bs=1;
  for(const p of buildings.values()){
    const res=RESOF[p.type];if(!res||p.state!=='done'||p.buf<2)continue;
    if(spaceForRes(res)<1)continue;
    if(p.buf>bs){bs=p.buf;best=p;}
  }
  if(!best)return false;
  const res=RESOF[best.type];
  const q=Math.min(best.buf,4,spaceForRes(res));
  if(!route(v,best.cell,best.id))return false;
  best.buf-=q;S.inflight[res]+=q;v.cargo={res,q,from:best.id};v.state='toCollect';return true;
}
function helpFamily(v){
  let best=null,bs=1e9;
  for(const h of buildings.values()){
    if(h.type!=='house'||h.state!=='done')continue;
    let tot=0;for(const tp of TYPES)tot+=h.goods[tp];if(tot>=8)continue;
    const d=Math.hypot(h.cell%N-v.cell%N,(h.cell/N|0)-(v.cell/N|0));if(d>120)continue;
    const sc=tot*2+d*0.07;if(sc<bs){bs=sc;best=h;}
  }
  if(!best)return false;
  if(!route(v,best.gc,best.id))return false;
  v.helpH=best.id;v.state='toHelp';return true;
}
function siteReady(st){const c=costRes(st);return MATS.every(k=>(st.got[k]|0)>=(c[k]||0));}
// v46: la costruzione avanza solo fin dove sono arrivati i materiali (quota di materiali consegnati sul totale)
const siteNeed=st=>{const c=costRes(st);return MATS.reduce((a,k)=>a+(c[k]||0),0);};
const siteGot=st=>MATS.reduce((a,k)=>a+(st.got[k]|0),0);
const siteCap=st=>Math.min(1,siteGot(st)/Math.max(1,siteNeed(st)));
const siteFly=st=>MATS.reduce((a,k)=>a+(st.fly[k]|0),0);
const siteIdle=st=>!siteReady(st)&&st.prog>=siteCap(st)-1e-6;// niente da costruire coi materiali che ci sono
// costruttori di un cantiere: chi costruisce, chi ci sta andando e chi è andato al magazzino a prendere i materiali per il suo cantiere
// contati una volta a ogni passo (BA); chi diventa costruttore nello stesso passo si aggiunge subito (findBuild)
let BA=new Map();
function countBuilders(){BA=new Map();for(const v of villagers){
  let id=0;
  if((v.state==='build'||v.state==='toBuild')&&v.target)id=v.target;
  else if((v.state==='toStore'||v.state==='toSite')&&v.task&&v.task.own)id=v.task.site;
  if(id)BA.set(id,(BA.get(id)||0)+1);
}}
const buildersAt=id=>BA.get(id)||0;
function findBuild(v,first){
  // first=true: cantieri senza costruttore che hanno materiali da usare (o completi). Finché mancano materiali il costruttore è uno solo; coi materiali completi si aggiungono fino a 3
  for(const st of buildings.values()){
    if(!isSite(st))continue;
    if(first?siteIdle(st):!siteReady(st))continue;
    const nb=buildersAt(st.id);
    if(first?nb>=1:nb>=3)continue;
    if(!route(v,siteCell(st),st.id))continue;
    v.target=st.id;v.state='toBuild';BA.set(st.id,nb+1);return true;
  }
  return false;
}
function helpMode(v){
  if(findBuild(v,true))return;if(findHaul(v))return;if(findBuild(v))return;if(tryRepair(v))return;if(tryCollect(v))return;if(helpFamily(v))return;
  v.state='wait';v.timer=4;
}
function plantTarget(b){
  const pr=b.zone?b.zone.r:72,zc=b.zone?b.zone.c:b.cell;let best=-1,bd=pr*pr;const bx=zc%N,by=(zc/N)|0;
  for(let y=Math.max(0,by-pr);y<=Math.min(N-1,by+pr);y++)for(let x=Math.max(0,bx-pr);x<=Math.min(N-1,bx+pr);x++){
    const i=y*N+x;
    if(dist[i]!==4||tree[i]||sap[i]||rock[i]||ore[i]||occ[i]||road[i]||water[i]||field[i]||door[i]||plantResv.has(i)||plev[i]>=2)continue;
    const d=(x-bx)**2+(y-by)**2+hash(x,y)*36;if(d<bd){bd=d;best=i;}
  }
  return best;
}
function blocked(b){
  if(b.type==='farm'){if(sinkOf(b)&&!b.rot){const ri=retInfo(sinkOf(b));if(ri.any)return !ri.room;}const h=buildings.get(b.owner);return !h||(h.goods.grain>=10&&!(countDone('granary')&&S.stock.grain<capGrain()));}
  if(b.type==='forester')return S.stock.wood>=capRes('wood')*0.9;
  if(b.type==='sheepfold')return b.buf>=BUFCAP;
  const res=RESOF[b.type];
  return b.buf>=BUFCAP||(S.stock[res]>=capRes(res)*0.9&&b.buf>=2);
}
function findResource(arr,b,r,v){
  if(b.zone)r=b.zone.r;const zc=b.zone?b.zone.c:b.cell;
  const bx=zc%N,by=(zc/N)|0;let best=-1,bd=1e9;
  for(let y=Math.max(0,by-r);y<=Math.min(N-1,by+r);y++)for(let x=Math.max(0,bx-r);x<=Math.min(N-1,bx+r);x++){
    const i=y*N+x;if(arr[i]<=0)continue;
    if(arr===tree){if(prot[i])continue;const o=resv.get(i);if(o!==undefined&&o!==v.id)continue;}   // v85: il bosco protetto non si taglia
    const d=(x-bx)**2+(y-by)**2;if(d<bd){bd=d;best=i;}
  }
  return best;
}
function startTransfer(v,b){
  return false; // v62: i materiali vanno direttamente al Magazzino, niente più trasferimenti dal centro
  const ctr=[...buildings.values()].find(q=>q.type==='store'&&q.center&&q.state==='done');if(!ctr)return false;
  for(const r of ['wood','stone','iron']){
    if(heldCenter(r)<1||S.wh[r]+S.xf[r]>=capSec(r))continue;
    if(!route(v,ctr.cell,ctr.id))return false;
    S.xf[r]++;v.xr=r;v.state='toCenterT';return true;
  }
  return false;
}

// ---- v32: botteghe e laboratori ----
// Ogni addetto compie cicli di WS[tipo].t secondi dentro l'edificio; il prodotto resta in b.out e lo porta a casa chi ne ha più bisogno.
// A parità di tempo una bottega vera rende molto più di quella di un giardino (fabbro: 3 attrezzi per ferro ogni 10 s contro 1 ogni ~30 s).
// v71: pesca. Il pescatore fa FISH_CYCLE pesci ogni WS.fisher.t secondi. Chi pesca per la famiglia (qualsiasi casa vicina a lago o fiume) rende la metà:
// FAM_FISH_RATE = 0,5 della resa del pescatore (pesci al secondo di pesca). Una gita porta FAM_FISH_Q pesci e dura quanto serve per quella resa.
const FISH_CYCLE=2,FAM_FISH_RATE=0.5,FAM_FISH_Q=2;
const famFishTime=()=>WS.fisher.t*(FAM_FISH_Q/FISH_CYCLE)/FAM_FISH_RATE;
const OUTCAP=30,BAND=135,PROD={smithy:'tools',bakery:'bread',weaver:'cloth',tailor:'clothes',fisher:'fish',hunter:'game',ropewalk:'rope'};
// v38: Merceria. Con un merciaio al lavoro, le botteghe portano qui attrezzi, pane, tessuto e abiti (scaffali fino a SHELFCAP per merce) invece di consegnarli alle case; le famiglie
// mandano un adulto a ritirare ciò che manca (commissione 'merc'). Pesce e carne restano consegne dirette. Se la merceria è chiusa o lo scaffale è pieno si consegna alle case come prima.
const MERC=['tools','bread','cloth','clothes'],SHELFCAP=40,MERC_LOT=6,MERC_LOW={tools:1,bread:2,cloth:2,clothes:1};
// v47: manutenzione. Ogni edificio finito ha una condizione 0-100 che cala col tempo (più in fretta ai livelli difficili).
// Gli attrezzi del fabbro (magazzino) servono a ripararli: muratori e abitanti senza lavoro li portano agli edifici più logori; le case usano i propri attrezzi.
const DIFFS={facile:{n:'Facile',decay:1.5,min:0.5,ruin:false,d:'Gli edifici si logorano piano e, anche rovinati, lavorano a metà ritmo. Nulla crolla.'},
  normale:{n:'Normale',decay:3,min:0.15,ruin:false,d:'Gli edifici si logorano e, se non riparati, quasi smettono di lavorare. Nulla crolla.'},
  difficile:{n:'Difficile',decay:5,min:0,ruin:true,d:'Gli edifici si logorano in fretta: senza riparazioni smettono di lavorare e poi crollano.'}};
const MAINT_SKIP=new Set(['flowers','statue','swing','washhouse','games','carousel','plaza','well','cemetery','stall','curtain','cornertower','castlegate']); // v206: i pezzi della cinta non chiedono manutenzione (decine di tratti prosciugherebbero gli attrezzi del fabbro)
const REPAIR_AMT=30,REPAIR_MASON=45,REPAIR_T=8,REPAIR_BELOW=70,WORN_AT=60,WARN_AT=25;
const diffOf=()=>DIFFS[S.diff]||DIFFS.normale;
const maintainable=b=>!!b&&b.state==='done'&&!b.center&&!MAINT_SKIP.has(b.type);
const condOf=b=>b.cond===undefined?100:b.cond;
function condF(b){
  if(!maintainable(b))return 1;const c=condOf(b);
  if(c>=WORN_AT)return 1;if(c>=30)return 0.85;if(c>0)return 0.6;return diffOf().min;
}
function condLabel(b){const c=condOf(b);if(b.type==='house'&&c<RUIN_AT)return 'inagibile';return c>=80?'ottimo':c>=WORN_AT?'buono':c>=30?'logoro':c>0?'in rovina':'a pezzi';}
// v70: la taverna con addetti serve un boccale (vino, altrimenti birra) al giorno: finché ne ha, chi abita vicino è più contento
function drinkTick(){
  for(const b of buildings.values()){
    if(b.type!=='tavern'||b.state!=='done'||!b.workers.length)continue;
    if((b.drink||0)>S.t||S.t<(b.drinkT||0))continue;
    b.drinkT=S.t+DAY;
    if(S.stock.wine>=1){S.stock.wine--;b.drink=S.t+DAY;S.drunk=(S.drunk|0)+1;}
    else if(S.stock.mead>=1){S.stock.mead--;b.drink=S.t+DAY;S.drunk=(S.drunk|0)+1;}
    else if(S.stock.beer>=1){S.stock.beer--;b.drink=S.t+DAY;S.drunk=(S.drunk|0)+1;}
  }
}
// v199: casa in rovina (<10%): la famiglia si trasferisce in un'altra casa con posto; se non c'è, dopo un giorno lascia il villaggio.
const ruinCost=b=>({wood:8+2*(b.level|0),stone:b.level>=2?b.level|0:0,planks:b.level>=4?2:0}); // più cara di una casa nuova (4 legno)
function evacuate(b){
  b.evacT=S.t+DAY*0.2;
  const m=b.members.map(id=>vmap.get(id)).filter(Boolean);if(!m.length)return;
  const ok=h2=>h2!==b&&h2.type==='house'&&h2.state==='done'&&!h2.work&&capOf(h2)>0&&h2.attr>-4.5;
  let best=null,bs=-1e9;
  for(const h2 of buildings.values()){if(!ok(h2)||capOf(h2)-h2.members.length<m.length)continue;const d=cellDist(h2.cell,b.cell),sc=-d*0.02+fitScore(h2,m[0]);if(sc>bs){bs=sc;best=h2;}}
  if(best){for(const v of m)transfer(v,b,best,'La casa è in rovina e inagibile: la famiglia si trasferisce in un\'altra casa.');S.moves++;b.evacWait=0;tell('ruinMove','Una casa in rovina è stata lasciata: la famiglia si è trasferita in un\'altra casa. Si può ripararla (costa più di una casa nuova).','bad');return;}
  // nessuna casa per tutti: chi trova posto da solo va, gli altri aspettano un giorno e poi se ne vanno
  const left=[];
  for(const v of m){let b2=null,s2=-1e9;for(const h2 of buildings.values()){if(!ok(h2)||capOf(h2)-h2.members.length<1)continue;const sc=fitScore(h2,v)+(h2.members.some(id=>{const o=vmap.get(id);return o&&o.fam===v.fam;})?3:0)-cellDist(h2.cell,b.cell)*0.02;if(sc>s2){s2=sc;b2=h2;}}
    if(b2)transfer(v,b,b2,'La casa è in rovina e inagibile: si trasferisce in un\'altra casa.');else left.push(v);}
  if(!left.length){b.evacWait=0;return;}
  if(!b.evacWait)b.evacWait=S.t;
  if(S.t-b.evacWait>=DAY){for(const v of left){logV(v,'La casa è in rovina e non c\'è un\'altra casa: la famiglia lascia il villaggio.');killV(v,'left');}b.evacWait=0;tell('ruinLeft','Una famiglia ha lasciato il villaggio: la casa era in rovina e non c\'era posto altrove. Ripara le case prima che cadano sotto il 10%.','bad');}
}
function repairRuin(id){
  const b=buildings.get(id);if(!b||b.type!=='house'||b.state!=='done')return {ok:false,msg:'Non è una casa.'};
  if(!(b.cond<RUIN_AT))return {ok:false,msg:'La casa non è in rovina.'};
  if(b.work)return {ok:false,msg:'Ci sono già lavori in corso.'};
  const c=ruinCost(b);
  if(uncommitted('wood')<c.wood||uncommitted('stone')<c.stone||uncommitted('planks')<c.planks)return {ok:false,msg:'Mancano i materiali nel magazzino (legno '+c.wood+(c.stone?', pietra '+c.stone:'')+(c.planks?', assi '+c.planks:'')+').'};
  startHouseWork(b,'fix',c,18+4*(b.level|0));return {ok:true,msg:'Cantiere di riparazione avviato: un costruttore porterà i materiali.'};
}
function maintTick(){
  const D=diffOf(),r=D.decay*0.5/DAY;
  for(const b of [...buildings.values()]){
    if(!maintainable(b))continue;
    if(b.cond===undefined)b.cond=100;
    if(!(b.work&&b.work.kind==='fix'))b.cond=Math.max(0,b.cond-r*(b.tiled?TILE_DECAY:1)*(1-NAIL_REP*nailCover()));
    if(b.type==='house'&&b.cond<RUIN_AT&&b.members.length&&S.t>=(b.evacT||0))evacuate(b);
    // le famiglie riparano la propria casa con gli attrezzi che hanno
    if(b.type==='house'&&b.goods.tools>=1&&b.cond>=RUIN_AT&&b.cond<REPAIR_BELOW&&(b.fixAt||0)<=S.t){b.goods.tools--;b.cond=Math.min(100,b.cond+REPAIR_AMT);b.fixAt=S.t+10;S.repairs=(S.repairs|0)+1;}
    if(b.cond>=WORN_AT)b.warn=false;
    if(b.cond<WARN_AT&&!b.warn){b.warn=true;hooks.toast((BT[b.type].name)+(b.type==='house'?' di una famiglia':'')+' è in rovina: servono attrezzi del fabbro per ripararla'+(D.ruin?', o crollerà.':'.'),'bad');}
    if(b.cond<=0&&D.ruin){hooks.toast((BT[b.type].name)+' è crollata per mancanza di manutenzione.','bad');S.ruined=(S.ruined|0)+1;removeBuilding(b.id,true);}
  }
}
function setFarmCrop(id,crop){
  const b=buildings.get(id);if(!b||b.type!=='farm'||!['grain','flax','hemp','dye','vine'].includes(crop))return 'Scelta non valida.';
  b.crop=crop;return 'ok';
}
// ---- v188: rotazione delle colture, maggese e fertilità dei campi ----
// Una fattoria ha tre "strisce" di campi (bande di 3 righe, `soleOf`). Con `b.rot` spento tutte le strisce hanno la coltura fissa `b.crop` (come prima).
// Con `b.rot` acceso la striscia s, all'annata Y, segue `b.plan[(Y-1+s)%3]`: ogni striscia percorre tutto il piano in tre annate, e la voce 'fallow' è il maggese.
const yearNow=()=>S.year||1;
const soleOf=(b,i)=>{const k=Math.floor((((i/N)|0)-b.y)/3);return ((k%3)+3)%3;};
const planCrop=(b,s)=>b.rot?b.plan[(((yearNow()-1+s)%3)+3)%3]:b.crop;
function ensureFarm(b){
  if(!b.vig){b.vig=[1,1,1];b.rot=false;b.plan=['grain','grain','fallow'];b.yacc=0;b.yr=yearNow();b.last=[0,1,2].map(s=>planCrop(b,s));}
  return b;
}
const fieldCrop=(b,i)=>planCrop(ensureFarm(b),soleOf(b,i));
// cambio d'annata: il maggese rigenera, la stessa coltura due anni di fila impoverisce, un'altra coltura giova un po'. La vigna è perenne.
function farmYear(b){
  ensureFarm(b);
  if(b.yr===yearNow()){for(let s=0;s<3;s++)b.last[s]=planCrop(b,s);return;} // `last` = colture di quest'annata, aggiornate fino alla fine (anche se il piano cambia a metà)
  for(let s=0;s<3;s++){
    const c=planCrop(b,s),l=b.last[s];
    if(c==='fallow')b.vig[s]+=FARM_VIG_FALLOW;
    else if(c!=='vine'){if(l===c)b.vig[s]-=FARM_VIG_SAME;else b.vig[s]+=FARM_VIG_ROT;}
    b.vig[s]=Math.max(FARM_VIG_MIN,Math.min(FARM_VIG_MAX,b.vig[s]));b.last[s]=c;
  }
  b.yr=yearNow();
}
function fieldsWorked(b){let n=0;for(const i of b.fields)if(field[i]===b.id&&fieldCrop(b,i)!=='fallow')n++;return n;}
// squadra che serve ora: 1 contadino ogni FARM_PER_HAND campi lavorati, in proporzione alla stagione (d'inverno nessuno)
function farmCrew(b){const m=FARM_HANDS[S.season|0];if(!m)return 0;const n=fieldsWorked(b);return n?Math.max(1,Math.ceil(n*m/FARM_PER_HAND)):0;}
function farmInfo(b){
  ensureFarm(b);
  return {rot:!!b.rot,plan:b.plan.slice(),crops:[0,1,2].map(s=>planCrop(b,s)),vig:b.vig.map(x=>Math.round(x*100)),crew:farmCrew(b),worked:fieldsWorked(b),fallow:b.fields.filter(i=>field[i]===b.id).length-fieldsWorked(b),sf:FARM_SF[S.season|0]};
}
function setFarmRot(id,on){
  const b=buildings.get(id);if(!b||b.type!=='farm')return 'Scelta non valida.';
  ensureFarm(b);on=!!on;if(on===!!b.rot)return 'ok';
  if(on){const c=b.crop==='vine'?'grain':b.crop;b.plan=[c,c,'fallow'];}
  b.rot=on;return 'ok';
}
function setFarmPlan(id,idx,crop){
  const b=buildings.get(id);idx=idx|0;if(!b||b.type!=='farm'||idx<0||idx>2||!PLAN_OPT.includes(crop))return 'Scelta non valida.';
  ensureFarm(b);b.plan[idx]=crop;return 'ok';
}
// personale per stagione (SEASON_STAFF): `b.wantMax` = posti scelti dal giocatore, `b.want` = posti di questa stagione
function seasonStaffOf(b){
  const m=SEASON_STAFF[b.type];if(!m)return;
  if(b.wantMax===undefined)b.wantMax=b.want;
  const f=m[S.season|0],w=f<=0?0:Math.max(1,Math.round(b.wantMax*f));
  if(b.wantMax<1)return;if(w!==b.want)b.want=w;
}
function seasonStaff(){for(const b of buildings.values())if(SEASON_STAFF[b.type])seasonStaffOf(b);}
// squadra della fattoria: prima la famiglia, poi braccianti disoccupati del paese; fuori stagione chi eccede torna libero (prima i braccianti)
function farmStaff(b,h){
  farmYear(b);
  const need=farmCrew(b),ws=villagers.filter(v=>v.job===b.id);
  if(ws.length>need){
    const fam=v=>h.members.includes(v.id)?1:0;
    ws.sort((a,c)=>fam(a)-fam(c));
    for(const v of ws){if(ws.length<=need)break;if(v.carry)continue;release(v.id);ws.splice(ws.indexOf(v),1);}
  }
  if(ws.length<need){
    let m=freeMember(h)||dutyIdle(h);
    if(!m){let bd=1e9;for(const v of villagers){
      if(v.job||v.duty||v.child||v.ill||v.cleric||v.carry||lvOf(v)>=LVMAX||!['idle','wait'].includes(v.state))continue;
      const d=cellDist(v.cell,b.cell);if(d<=FARM_HAND_R&&d<bd){bd=d;m=v;}
    }}
    if(m){setJob(m,b);m.duty=false;}
  }
}
const FARM_HAND_R=70;
// ---- v189: stima della zona agricola mentre si disegna ----
// Il cibo scende da 100 a 20 in un giorno (NEEDS.food) e il pasto lo riporta a 100: un pasto ogni 0,8 giorni, cioè MEALS_DAY = 1,25 a testa; i campi coprono FIELD_SHARE dei pasti (il resto viene da giardini, pesca, caccia, conserve e commercio).
// FIELD_YIELD = pasti (unità di grano) per cella di campo al giorno, in media sull'annata (inverno compreso), misurati su due partite vere (seed 7 e 12: 0,164 e 0,135, con le squadre non sempre al completo).
// Con la rotazione triennale un terzo dei campi riposa: servono FALLOW_EXTRA volte le celle. La stima conta le celle libere, pesate con la fertilità (`soilF`).
const MEALS_DAY=1.25,FIELD_SHARE=0.6,FIELD_YIELD=0.15,FALLOW_EXTRA=1.5;
const farmable=i=>!!field[i]||(!occ[i]&&!tree[i]&&!rock[i]&&!ore[i]&&!road[i]&&!water[i]&&!door[i]&&!sap[i]&&cen[i]!==2);
function peoplePlanned(){let c=0;for(const b of buildings.values())if(b.type==='house')c+=b.state==='done'?capOf(b):3;return Math.max(villagers.length,c);}
function fieldAdvice(x0,y0,x1,y1){
  const ax=Math.max(0,Math.min(x0,x1)),bx=Math.min(N-1,Math.max(x0,x1)),ay=Math.max(0,Math.min(y0,y1)),by=Math.min(N-1,Math.max(y0,y1));
  let fresh=0,rectUse=0,rectEff=0,tot=0,eff=0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x,inR=x>=ax&&x<=bx&&y>=ay&&y<=by;
    if(!(dist[i]===2||(inR&&water[i]!==1&&water[i]!==3)))continue;
    if(inR&&dist[i]!==2)fresh++;
    if(!farmable(i))continue;
    const f=soilF(fert[i]);tot++;eff+=f;if(inR){rectUse++;rectEff+=f;}
  }
  const popNow=villagers.length,pop=peoplePlanned(),perHead=MEALS_DAY*FIELD_SHARE/FIELD_YIELD;
  const need=Math.ceil(pop*perHead),needFallow=Math.ceil(need*FALLOW_EXTRA);
  const ratio=need?eff/need:9,ratioF=needFallow?eff/needFallow:9;
  const verdict=r=>r<0.6?'troppo piccola':r<0.9?'un po\' scarsa':r<=1.3?'adatta':r<=2?'ampia (si riempirà con la crescita)':'molto più grande del necessario';
  return {w:bx-ax+1,h:by-ay+1,cells:(bx-ax+1)*(by-ay+1),fresh,rectUse,rectSoil:rectUse?rectEff/rectUse:0,tot,eff:Math.round(eff),popNow,pop,need,needFallow,ratio,ratioF,
    fed:Math.floor(eff/perHead),fedFallow:Math.floor(eff/(perHead*FALLOW_EXTRA)),workers:Math.ceil(tot/FARM_PER_HAND),verdict:verdict(ratio),verdictFallow:verdict(ratioF)};
}
function maintStats(){
  let worn=0,total=0,sum=0;
  for(const b of buildings.values()){if(!maintainable(b))continue;total++;const c=condOf(b);sum+=c;if(c<WORN_AT)worn++;}
  return {worn,total,avg:total?Math.round(sum/total):100,repairs:S.repairs|0,ruined:S.ruined|0,diff:S.diff,tools:S.stock.tools|0};
}
function tryRepair(v){
  if(S.stock.tools<1)return false;
  let best=null,bs=1e9;
  for(const b of buildings.values()){
    if(!maintainable(b)||b.type==='house'&&b.goods.tools>=1)continue;
    const c=condOf(b);if(c>=REPAIR_BELOW||(b.type==='house'&&c<RUIN_AT)||(b.fixUntil||0)>S.t)continue;
    const sc=c+cellDist(v.cell,b.cell)*0.15;if(sc<bs){bs=sc;best=b;}
  }
  if(!best||!route(v,best.cell,best.id))return false;
  S.stock.tools--;const rp=S.stock.rope>=1&&best.type!=='house';if(rp)S.stock.rope--;best.fixUntil=S.t+90;v.rep={id:best.id,rope:rp};v.state='toRepair';return true;
}
function endRepair(v){
  const r=v.rep,b=r&&buildings.get(r.id);
  if(b&&maintainable(b)){
    const jb=v.job&&buildings.get(v.job);
    b.cond=Math.min(100,condOf(b)+(jb&&jb.type==='mason'?REPAIR_MASON:REPAIR_AMT)*(r.rope?1.5:1));b.fixUntil=0;S.repairs=(S.repairs|0)+1;if(b.cond>=WORN_AT)b.warn=false;
  }else S.stock.tools++;
  v.rep=null;v.state='idle';
}
const merceryOpen=o=>o.type==='mercery'&&o.state==='done'&&o.workers.length>0;
function merceryFor(cell,g){let best=null,bd=1e9;for(const o of buildings.values()){if(!merceryOpen(o))continue;const d=cellDist(o.cell,cell);if(d>BAND||o.shelf[g]>=SHELFCAP)continue;if(d<bd){bd=d;best=o;}}return best;}
// v86: la famiglia compra pesce, carne o selvaggina al Granaio (eccedenza, metà del prezzo di Merceria) o alla Merceria (prezzo pieno) se ha i denari
function foodBuy(h){
  if(S.edicts.quarantine||S.t<(h.fbTry||0)||!granaryOpen())return null;
  const cash=h.cash|0;let pick=null,bs=-1e9;
  const gr=nearestOf('granary',h.cell,BAND);
  for(const g of FOOD_G){
    if(h.goods[g]>=2)continue;const n=needOfGood(h,g);if(n<=0)continue;
    if(gr&&foodSurplus(g)>=1&&cash>=gPrice(g)){const sc=n*3+1-cellDist(gr.cell,h.cell)*0.02;if(sc>bs){bs=sc;pick={b:gr,g};}}
    for(const o of buildings.values()){
      if(!merceryOpen(o)||(o.shelf[g]|0)<1||cash<FOOD_P[g]||cellDist(o.cell,h.cell)>BAND)continue;
      const sc=n*3-cellDist(o.cell,h.cell)*0.02;if(sc>bs){bs=sc;pick={b:o,g};}
    }
  }
  return pick;
}
function merceryErrand(h){
  if(S.edicts.quarantine)return null;
  let pick=null,bs=0;
  for(const o of buildings.values()){
    if(!merceryOpen(o))continue;
    const d=cellDist(o.cell,h.cell);if(d>BAND)continue;
    for(const g of MERC){
      if(o.shelf[g]<1||h.goods[g]>=MERC_LOW[g])continue;
      const n=needOfGood(h,g);if(n<=0)continue;
      const sc=n*3-d*0.02;if(!pick||sc>bs){bs=sc;pick={b:o,g};}
    }
  }
  return pick;
}
function woolSrc(b){let best=null;for(const o of buildings.values())if(o.type==='sheepfold'&&o.state==='done'&&o.buf>=1&&cellDist(o.cell,b.cell)<BAND&&(!best||o.buf>best.buf))best=o;return best;}
// il sarto prende il tessuto dai telai oppure dagli scaffali della merceria (se è aperta)
function clothSrc(b){let best=null,bn=0;for(const o of buildings.values()){let n=0;if(o.type==='weaver'&&o.state==='done')n=o.out.cloth;else if(merceryOpen(o))n=o.shelf.cloth;if(n>=1&&cellDist(o.cell,b.cell)<BAND&&n>bn){best=o;bn=n;}}return best;}
// v48: fibra del maceratoio (flaxf = lino, hempf = canapa), presa dalla bottega vicina senza trasporto, come la lana
function fibreSrc(b,k){let best=null,bn=0;for(const o of buildings.values())if(o.type==='retting'&&o.state==='done'&&o.out[k]>=1&&cellDist(o.cell,b.cell)<BAND&&o.out[k]>bn){best=o;bn=o.out[k];}return best;}
function yarnSrc(b){let best=null,bn=0;for(const o of buildings.values()){const n=o.type==='spinnery'&&o.state==='done'?(o.out.yarn|0):0;if(n>=1&&cellDist(o.cell,b.cell)<BAND&&n>bn){best=o;bn=n;}}return best;} // v116: filo dal filatoio (lana filata: il telaio ne ricava 3 di tessuto, come dal lino, invece di 2 dalla lana grezza)
const RET_CAP=24,CHAR_CAP=30,BAR_CAP=30,CLAY_CAP=40,BRICK_CAP=40,LIME_CAP=30;
// v70: conserve e bevande. KEEP = riserva fresca che il paese non trasforma (le conserve nascono solo dall'eccedenza)
// v79: concia e cuoio. Pelli da cacciatore e macellaio -> conceria (con calce e legna) -> cuoio -> calzolaio -> scarpe. Le scarpe si consumano e danno benessere a tutto il paese.
// v88: segheria, bottaio, carradore. La segheria ad acqua dà 3 assi per legno (il falegname 2). Le botti (bottaio) danno +1 a birra, vino e conserve (1 botte per ciclo);
// i carri (carradore) portano a 2 pezzi per viaggio chi altrimenti porta 1 a mano (chi lavora al Magazzino ha già il carretto) e si consumano ogni CART_TRIPS viaggi.
// v92: cantiere navale. La carbonaia dà anche pece (1 ogni 2 cicli). Il calafato costruisce barche da pesca (3 assi + 1 corda + 1 pece: +1 pesce per ciclo al pescatore, una barca ogni 40 cicli si consuma)
// e chiatte da fiume (6 assi + 2 corde + 2 pece + 1 barra: +2 pezzi per merce a ogni visita di carovana, una chiatta ogni 8 visite si consuma).
// v93: cera, miele e candele. L'apiario (dopo l'ovile) dà 2 miele e 1 cera per ciclo (non con il gelo). Il ceraiolo fa 3 candele da 1 cera; le candele si consumano (1 ogni CANDLE_PER abitanti al giorno)
// e con candele per il CANDLE_COVER degli abitanti il paese guadagna fino a CANDLE_JOY di benessere. Il birrificio, con il miele, fa anche idromele (2 miele → 2 idromele), che la taverna serve come vino. Il miele è anche cibo di riserva.
// v101: cenere e sapone. La carbonaia dà 1 potassa (cenere) ogni 3 cicli, il macellaio 1 sego per ciclo. Il saponaio fa 3 saponi da 1 potassa + 1 sego. Il sapone si consuma (1 ogni SOAP_PER abitanti al giorno)
// e con sapone per il SOAP_COVER degli abitanti il rischio di ammalarsi (febbre, dissenteria, peste) scende fino a SOAP_RED.
// v105: vasaio. Argilla + carbone (o legno) → stoviglie di terracotta (3 per cottura, `POT_CAP` 30), merce commerciabile. Si rompono (1 ogni POT_PER abitanti al giorno);
// con stoviglie per il POT_COVER degli abitanti il paese guadagna fino a POT_JOY di benessere.
// v106: vetreria. Pietra (quarzo) + potassa + carbone (o legno) → 2 vetri (`GLASS_CAP` 30). Ogni giorno fino a GLASS_PER_DAY vetri diventano vetrate di case di livello 2+ abitate (`h.glazed`):
// una casa a vetri dà GLASS_JOY di benessere e soffre meno la febbre d'inverno (×0,6).
// v107: scuderia e maniscalco. 3 grano (avena) + 1 barra (ferri) + 1 cuoio (sella) → 1 cavallo (`HORSE_CAP` 6). Ogni cavallo mangia HORSE_FEED grano al giorno (solo oltre la riserva dei Granai; senza cibo ogni giorno
// ne muore uno ogni 4 al più). Con un cavallo e un carro i trasporti portano CART_LOAD pezzi anche fuori dal Magazzino; ogni cavallo aggiunge HORSE_DEF alla difesa (caserma e predoni).
// v117: maglio idraulico e altoforno. Il maglio (sulla riva, con un addetto) muove i magli ad acqua della fucina vicina: il fabbro ricava il doppio di attrezzi da ogni barra o ferro.
// L'altoforno (ad acqua, mantici) fonde 3 ferri + 2 carboni in 5 barre (la fonderia: 2 ferri + 1 carbone in 2 barre).
const hammerNear=b=>{for(const o of buildings.values())if(o.type==='hammer'&&o.state==='done'&&o.workers.length&&cellDist(o.cell,b.cell)<BAND)return true;return false;};
const HORSE_CAP=6,HORSE_FEED=0.5,HORSE_DEF=0.03;
// v133: maniscalco. Il maniscalco forgia 4 ferri da cavallo da 1 barra di ferro + 1 carbone (HSHOE_CAP 40). Ogni cavallo porta HSHOE_SET ferri che si consumano in HSHOE_DAYS giorni: coi cavalli
// ferrati tutti il carro tira un viaggio in più (haulCap +1) e la cavalleria vale di più in difesa (+HSHOE_DEF sul contributo dei cavalli).
// v136: frutteto. Il frutticoltore raccoglie frutta fresca: primavera 1 (fioritura), estate e autunno 3 per ciclo, inverno niente. La frutta va ai Granai (FRUIT_CAP 40), si mangia prima delle conserve
// e marcisce piano (FRUIT_ROT al giorno, di più d'estate).
// v137: conserve di frutta e miele. Il confettiere cuoce 2 frutta + 1 miele in 3 conserve (marmellate e frutta candita, PRES_CAP 40) che non marciscono: nutrono tutto l'anno, anche d'inverno,
// e si vendono bene ai mercanti. Si mangiano subito dopo la frutta fresca.
// v138: burro. Il burraio zangola 2 latte dagli ovili vicini (come il casaro, che fa il formaggio) in 2 burro salato: il burro si tiene (BUTTER_CAP 30), nutre come il formaggio e si vende.
const BUTTER_CAP=30;
// v139: formaggio stagionato. Nella grotta fresca il formaggio matura: 3 formaggi + 1 sale → 3 formaggi stagionati (AGED_CAP 30), lenti da fare. Saziano più del resto (AGED_FOOD invece di 15) e valgono molto ai mercanti.
const AGED_CAP=30,AGED_FOOD=25,CHEESE_KEEP=4;
const PRES_CAP=40;
// v141: cestaio. Il cestaio intreccia 3 ceste da 2 legni (BASKET_CAP 30). Le ceste si consumano (1 ogni BASKET_PER abitanti al giorno): con ceste per il BASKET_COVER degli abitanti (basketCover)
// anche senza carro si porta un pezzo in più a viaggio (haulCap +1) e la frutta nelle ceste marcisce meno (FRUIT_ROT × BASKET_ROT).
const BASKET_CAP=30,BASKET_PER=10,BASKET_COVER=0.2,BASKET_ROT=0.7;
const basketCover=()=>{const pop=villagers.length;return pop?Math.min(1,(S.stock.baskets||0)/Math.max(1,pop*BASKET_COVER)):0;};
function basketTick(){
  if(S.t<(S.basketT||0))return;S.basketT=S.t+DAY;
  S.basketAcc=Math.min(50,(S.basketAcc||0)+villagers.length/BASKET_PER);
  while(S.basketAcc>=1){S.basketAcc--;if(S.stock.baskets>=1)S.stock.baskets--;}
}
const FRUIT_CAP=40,FRUIT_ROT=0.04;
function fruitTick(){
  if(S.t<(S.fruitT||0))return;S.fruitT=S.t+DAY;
  const n=S.stock.fruit|0;if(n<1)return;
  S.fruitAcc=(S.fruitAcc||0)+n*FRUIT_ROT*(S.season===1?1.5:1)*((S.stock.baskets|0)>=1?BASKET_ROT:1)*(1-ICE_ROT*iceCover());
  while(S.fruitAcc>=1){S.fruitAcc--;if(S.stock.fruit>=1)S.stock.fruit--;S.fruitRot=(S.fruitRot|0)+1;}
}
// v142: sellaio. Il sellaio cuce 1 sella da 2 cuoio + 1 asse (SADDLE_CAP 6, durano). Ogni cavallo sellato (al più quante selle) aggiunge SADDLE_DEF alla difesa: cavalleria vera, non cavalli da soma.
const SADDLE_CAP=6,SADDLE_DEF=0.03;
// v143: pellicciaio. Il pellicciaio concia 1 pelliccia da 2 pelli + 1 sale (FUR_CAP 30). Solo d'inverno le pellicce si consumano (1 ogni FUR_PER abitanti al giorno): con pellicce per il FUR_COVER
// degli abitanti la malattia da freddo cala fino a FUR_COLD (furCover).
const FUR_CAP=30,FUR_PER=12,FUR_COVER=0.25,FUR_COLD=0.3;
const furCover=()=>{const pop=villagers.length;return pop?Math.min(1,(S.stock.furs||0)/Math.max(1,pop*FUR_COVER)):0;};
function furTick(){
  if(S.t<(S.furT||0))return;S.furT=S.t+DAY;
  if(S.season!==3)return;
  S.furAcc=Math.min(50,(S.furAcc||0)+villagers.length/FUR_PER);
  while(S.furAcc>=1){S.furAcc--;if(S.stock.furs>=1)S.stock.furs--;}
}
// v144: miniatore. Il miniatore orna 1 codice da 2 pergamene + 1 cera + 1 allume (CODEX_CAP 6, durano). Ogni codice dà CODEX_FAVOR in più ai Favori della Curia e CODEX_EDU alla velocità della scuola.
const CODEX_CAP=6,CODEX_FAVOR=0.08,CODEX_EDU=0.02;
// v146: orologiaio. L'orologiaio costruisce l'orologio della torre da 8 barre + 2 carboni, ma solo con una campana già fusa (ne usa il meccanismo di battuta, non la consuma). Ne basta uno (clock 1):
// scandisce le ore, e finché c'è tutti lavorano CLOCK_WORK più in fretta (workRate).
const CLOCK_WORK=0.05;
// v150: chiodaio. Il chiodaio forgia 6 chiodi da 1 barra + 1 carbone (NAIL_CAP 60). I chiodi si consumano (1 ogni NAIL_PER abitanti al giorno): con chiodi per il NAIL_COVER degli abitanti
// (nailCover) travi e assi reggono meglio e gli edifici si logorano fino a NAIL_REP in meno (maintTick).
const NAIL_CAP=60,NAIL_PER=20,NAIL_COVER=0.5,NAIL_REP=0.2;
const nailCover=()=>{const pop=villagers.length;return pop?Math.min(1,(S.stock.nails||0)/Math.max(1,pop*NAIL_COVER)):0;};
function nailTick(){
  if(S.t<(S.nailT||0))return;S.nailT=S.t+DAY;
  S.nailAcc=Math.min(50,(S.nailAcc||0)+villagers.length/NAIL_PER);
  while(S.nailAcc>=1){S.nailAcc--;if(S.stock.nails>=1)S.stock.nails--;}
}
// v151: arazziere. L'arazziere tesse 1 arazzo da 4 tessuti + 1 corda (TAP_CAP 8, durano). Nelle case di livello 3 o più gli arazzi alle pareti scaldano e rallegrano: +TAP_JOY di Contentezza
// con arazzi per ogni TAP_POP abitanti (tapCover).
const TAP_CAP=8,TAP_POP=15,TAP_JOY=4;
const tapCover=()=>{const pop=villagers.length;return pop?Math.min(1,(S.stock.tapestries||0)/Math.max(1,pop/TAP_POP)):0;};
// v152: vetrate istoriate. Il vetrario assembla 1 vetrata da 3 vetri + 1 carbone (STAIN_CAP 6, durano). Ogni vetrata dà STAIN_FAVOR in più ai Favori della Curia e, con tutte (STAIN_CAP),
// +STAIN_JOY di Contentezza a chi va in chiesa.
const STAIN_CAP=6,STAIN_FAVOR=0.06,STAIN_JOY=3;
// v153: scalpellino. Lo scalpellino scolpisce 1 scultura da 3 pietre + 1 attrezzo (CARVE_CAP 10, durano). Capitelli, stemmi e statue fanno del borgo una meta: ogni CARVE_PER sculture
// i mercanti in visita trattano un pezzo in più per merce (visitCap).
const CARVE_CAP=10,CARVE_PER=3;
// v154: pasticceria. Il pasticcere cuoce 3 dolci (focacce al miele e biscotti) da 2 farine + 1 miele (SWEET_CAP 30, nei Granai). Si mangiano prima di ogni altra scorta e saziano più del solito
// (SWEET_FOOD); con dolci per il SWEET_COVER degli abitanti le case sono più allegre (+SWEET_JOY).
const SWEET_CAP=30,SWEET_FOOD=20,SWEET_COVER=0.1,SWEET_JOY=2;
const sweetCover=()=>{const pop=villagers.length;return pop?Math.min(1,(S.stock.sweets||0)/Math.max(1,pop*SWEET_COVER)):0;};
// v159: reteiaio. Il reteiaio annoda 2 reti da pesca da 2 corde (NET_CAP 30). Le reti si consumano (NET_USE al giorno per ogni capanna di pescatori): con NET_COVER reti per pescatore (netCover)
// ogni cavo di pesca rende NET_FISH di pesce in più (netBonus, a frazioni accumulate).
const NET_CAP=30,NET_USE=0.4,NET_COVER=2,NET_FISH=0.25;
const netCover=()=>{const f=countDone('fisher');return f?Math.min(1,(S.stock.nets||0)/(f*NET_COVER)):0;};
function netBonus(){S.netFrac=(S.netFrac||0)+NET_FISH*FISH_CYCLE*netCover();const n=Math.floor(S.netFrac);S.netFrac-=n;return n;}
function netTick(){
  if(S.t<(S.netT||0))return;S.netT=S.t+DAY;
  const f=countDone('fisher');if(!f||S.frozen)return;
  S.netAcc=Math.min(50,(S.netAcc||0)+f*NET_USE);
  while(S.netAcc>=1){S.netAcc--;if(S.stock.nets>=1)S.stock.nets--;}
}
// v161: ghiacciaia. D'inverno, quando il lago gela, il ghiacciaiolo taglia blocchi di ghiaccio (3 a ciclo, ICE_CAP 20) e li sotterra sotto la paglia. D'estate il ghiaccio si scioglie (1 ogni ICE_PER abitanti al giorno):
// con ghiaccio per il ICE_COVER degli abitanti (iceCover) la frutta marcisce di meno (FRUIT_ROT × (1 − ICE_ROT)) e le bevande fresche danno +ICE_JOY di Contentezza.
const ICE_CAP=20,ICE_PER=10,ICE_COVER=0.15,ICE_ROT=0.5,ICE_JOY=2;
const iceCover=()=>{const pop=villagers.length;return pop?Math.min(1,(S.stock.ice||0)/Math.max(1,pop*ICE_COVER)):0;};
function iceTick(){
  if(S.t<(S.iceT||0))return;S.iceT=S.t+DAY;
  if(S.season!==1)return;
  S.iceAcc=Math.min(50,(S.iceAcc||0)+villagers.length/ICE_PER);
  while(S.iceAcc>=1){S.iceAcc--;if(S.stock.ice>=1)S.stock.ice--;}
}
// v162: noria. La noria è una ruota idraulica con una persona che la tiene in ordine (sull'acqua): irriga i campi entro NORIA_R celle e ogni raccolto di un loro contadino rende
// NORIA_YIELD grano in più (a frazioni accumulate, noriaBonus). Con il gelo la ruota si ferma.
const NORIA_R=24,NORIA_YIELD=0.34;
const noriaNear=cell=>{if(S.frozen)return false;const cx=cell%N,cy=(cell/N)|0;for(const b of buildings.values()){if(b.type!=='noria'||b.state!=='done'||!b.workers.length)continue;if(Math.hypot(b.cell%N-cx,(b.cell/N|0)-cy)<=NORIA_R)return true;}return false;};
function noriaBonus(b){if(!noriaNear(b.cell))return 0;S.noriaAcc=(S.noriaAcc||0)+NORIA_YIELD;if(S.noriaAcc>=1){S.noriaAcc--;return 1;}return 0;}
// v163: chiusa e gora. La chiusa (sull'acqua, con un guardachiuse) tiene alta l'acqua e la porta in un canale: mulino, segheria, follone e cartiera entro WEIR_R celle fanno ogni ciclo in
// 1/(1+WEIR_SPEED) del tempo (weirMul). Col gelo la chiusa si ferma.
const WEIR_R=40,WEIR_SPEED=0.25,WEIR_TYPES=['mill','sawmill','fullery','papermill'];
function weirMul(b){if(S.frozen||!WEIR_TYPES.includes(b.type))return 1;const cx=b.cell%N,cy=(b.cell/N)|0;
  for(const o of buildings.values()){if(o.type!=='weir'||o.state!=='done'||!o.workers.length)continue;if(Math.hypot(o.cell%N-cx,(o.cell/N|0)-cy)<=WEIR_R)return 1/(1+WEIR_SPEED);}return 1;}
// v164: acquedotto. Il fontaniere posa 1 tratto di condotta da 4 pietre + 2 assi + 1 barra (PIPE_CAP 12, durano). Con PIPE_FULL condotte i pozzi portano l'acqua più lontano: il raggio WELL_R
// cresce fino a +AQ_REACH (pipeCover, wellReach) e le case senza pozzo vicino ne ricevono comunque.
const PIPE_CAP=12,PIPE_FULL=8,AQ_REACH=0.5;
const pipeCover=()=>Math.min(1,(S.stock.pipes||0)/PIPE_FULL);
const wellReach=()=>WELL_R*(1+AQ_REACH*pipeCover());
// v166: lastricatore. Il lastricatore taglia 3 lastre da 4 pietre (SLAB_CAP 30, durano). Con SLAB_FULL lastre in magazzino (slabCover) le strade selciate sono più scorrevoli (+SLAB_SPEED di velocità sulle
// celle di strada) e si consumano più piano (SLAB_WEAR in meno).
const SLAB_CAP=30,SLAB_FULL=20,SLAB_SPEED=0.12,SLAB_WEAR=0.5;
const slabCover=()=>Math.min(1,(S.stock.slabs||0)/SLAB_FULL);
// v167: malteria. L'impastatore prepara 3 malte da 2 calce + 2 pietre (MORTAR_CAP 20). Ogni cantiere di un edificio con almeno MORTAR_MIN pietre di costo usa MORTAR_PER malte, se ci sono, e costa
// MORTAR_SAVE di pietra in meno (mortarApplies, costOf).
const MORTAR_CAP=20,MORTAR_PER=2,MORTAR_MIN=8,MORTAR_SAVE=0.15;
const mortarApplies=type=>(S.stock.mortar|0)>=MORTAR_PER&&(BT[type].cost.stone|0)>=MORTAR_MIN;
// v168: trave maestra. Il travatore squadra 1 trave maestra da 6 assi + 2 chiodi (BEAM_CAP 10). Ogni miglioramento di una casa ne usa 1, se c'è: i costruttori finiscono in BEAM_TIME del tempo.
const BEAM_CAP=10,BEAM_TIME=0.6;
// v169: palificatore. Il palificatore appuntisce 2 pali da 3 legni (STAKE_CAP 30, durano). Ogni STAKE_PER pali fanno un tratto di palizzata: +STAKE_DEF alla difesa contro i predoni (raidPower).
const STAKE_CAP=30,STAKE_PER=6,STAKE_DEF=0.05;
// v170: lapicida. Il lapicida scolpisce 1 altare (o lapide) da 3 pietre + 1 attrezzo (ALTAR_CAP 6, durano). Ogni altare dà ALTAR_FAVOR in più ai Favori della Curia, e con tutti (altarCover) la fede
// dura di più: il bisogno di chiesa cala ALTAR_HOLD più piano.
const ALTAR_CAP=6,ALTAR_FAVOR=0.05,ALTAR_HOLD=0.5;
const altarCover=()=>Math.min(1,(S.stock.altars||0)/ALTAR_CAP);
// v185: intonacatore. Impasta 4 sacchi di intonaco da 1 malta + 1 calce (PLASTER_CAP 24, si consumano solo nell'uso: durano). Con l'intonaco le case tengono il caldo: in inverno ogni casa
// brucia la sua legna da ardere con probabilità 1-PLASTER_FUEL×plasterCover() (a copertura piena, PLASTER_FUEL = 40% di legna in meno).
const PLASTER_CAP=24,PLASTER_FUEL=0.4;
const plasterCover=()=>Math.min(1,(S.stock.plaster||0)/PLASTER_CAP);
// v186: fabbro di ferrate. Forgia 1 ferrata (cancello o inferriata) da 2 barre + 2 chiodi (GRILLE_CAP 8, durano). Con le porte e le finestre ferrate (grilleCover) il bottino dei predoni cala:
// quello che portano via è moltiplicato per 1-GRILLE_SAVE×grilleCover() (a 8 ferrate, GRILLE_SAVE = 50% in meno). Si somma al rifugio della torre.
const GRILLE_CAP=8,GRILLE_SAVE=0.5;
const grilleCover=()=>Math.min(1,(S.stock.grilles||0)/GRILLE_CAP);
// v187: costruttore di ponti. Con un ponteggiatore al lavoro sulla riva, il fiume (non il mare) si può attraversare entro BRIDGE_R celle da lui (bridgeOn): prima i fiumi non gelati fermavano
// tutti, salvo i guadi. Sul ponte si cammina a velocità di strada (con le lastre) e i percorsi lo preferiscono. Senza addetto o fuori portata il fiume blocca come prima.
const BRIDGE_R=16;
let brT=-9,brL=[];
function bridgeList(){if(S.t-brT>=1||S.t<brT){brT=S.t;brL=[];for(const b of buildings.values())if(b.type==='bridgewright'&&b.state==='done'&&b.workers.length)brL.push([b.cell%N,(b.cell/N)|0]);}return brL;}
const bridgeOn=i=>{const L=bridgeList();if(!L.length)return false;const x=i%N,y=(i/N)|0;for(const q of L)if(Math.hypot(q[0]-x,q[1]-y)<=BRIDGE_R)return true;return false;};
// v190: bagni pubblici. Un bagnino al lavoro scalda l'acqua: ogni giorno i bagni bruciano BATH_WOOD legni e usano 1 sapone del magazzino (bathTick); se manca uno dei due restano freddi.
// Nel giorno in cui sono caldi, le case entro BATH_R celle (h.bath) si ammalano il BATH_RED in meno e chi abita al livello 2 o più ha BATH_JOY di gioia in più.
// Fanno parte dei bisogni di ceto «Cure» (livello 4) e dei luoghi di lavoro del livello 3.
const BATH_R=45,BATH_WOOD=3,BATH_RED=0.3,BATH_JOY=3;
function bathTick(){
  if(S.t<(S.bathT||0))return;S.bathT=S.t+DAY;
  const on=[];
  for(const b of buildings.values()){if(b.type!=='bathhouse'||b.state!=='done'||!b.workers.length)continue;
    if(S.stock.wood>=BATH_WOOD&&S.stock.soap>=1){S.stock.wood-=BATH_WOOD;S.stock.soap--;on.push(b);}}
  for(const h of buildings.values()){if(h.type!=='house')continue;
    h.bath=on.some(b=>Math.hypot(b.cell%N-h.cell%N,(b.cell/N|0)-(h.cell/N|0))<=BATH_R);}
  S.bathOn=on.length;
}
// v192: cinta muraria e porte. Un tratto di mura finito (nessun addetto) alza la difesa contro le razzie di WALL_DEF (al massimo 2 tratti, WALL_MAX) e fa sentire al sicuro chi abita entro WALL_R celle:
// +WALL_JOY di gioia per le case di livello 2 o più (h.walled, aggiornato ogni giorno da wallTick). Costa pietra, calce e assi (con la malta si risparmia pietra come per le altre opere in pietra).
// Conta come bisogno di ceto «Sicurezza» (livello 4) insieme a torre e caserma.
const WALL_DEF=0.15,WALL_MAX=2,WALL_R=60,WALL_JOY=2;
function wallTick(){
  if(S.t<(S.wallT||0))return;S.wallT=S.t+DAY;
  const ws=[];for(const b of buildings.values())if((b.type==='walls'&&b.state==='done')||(b.type==='keep'&&b.id===(S.castle&&S.castle.closed?S.castle.keep:-1)))ws.push(b); // v206: anche il mastio di un castello a cinta chiusa
  for(const h of buildings.values()){if(h.type!=='house')continue;
    h.walled=ws.some(b=>Math.hypot(b.cell%N-h.cell%N,(b.cell/N|0)-(h.cell/N|0))<=WALL_R);}
}
// v206: il castello a moduli. Il Mastio è il nucleo; cortine, torri d'angolo e porta (pezzi FINITI) formano la cinta. Ogni giorno e a ogni pezzo finito `castleScan` guarda se la cinta è chiusa:
// si parte dalle celle accanto al mastio e si cerca di uscire (4 direzioni) senza attraversare pezzi di cinta, la corsia della porta (chiusa per questo calcolo) né l'acqua. Se si raggiunge il bordo
// della mappa o si superano CASTLE_CAP celle la cinta è aperta; altrimenti il castello è «chiuso» e vale per tutto ciò che sta dentro (inCastle[]).
// Effetti del castello chiuso: difesa contro le razzie +CASTLE_DEF, rifugio dei cittadini come la torre-rifugio (vedi refugeBuildings), gioia +WALL_JOY alle case di livello 2+ entro WALL_R celle dal mastio.
const CASTLE_T=new Set(['curtain','cornertower','castlegate']),CASTLE_CAP=3600,CASTLE_DEF=0.2,CASTLE_NEAR=8;
// v207: il castello cresce con il borgo. Il Mastio ha un livello (b.lv, 1-3): il titolo lo permette, il giocatore lo amplia pagando. Il livello dice quanto può essere vasta la cinta (celle racchiuse),
// quanta difesa dà, quanta gioia danno le case dentro le mura (inJ) o a CASTLE_NEAR celle da un pezzo della cinta (nearJ) e quanto è grande la festa del castello (festR).
const CASTLE_LV=[null,
  {name:'Maniero',rank:5,cap:1200,def:0.15,inJ:4,nearJ:2,festR:60,cost:null},
  {name:'Castello',rank:6,cap:2400,def:0.25,inJ:5,nearJ:3,festR:75,cost:{wood:20,stone:70,planks:10,coins:150}},
  {name:'Cittadella reale',rank:7,cap:3500,def:0.35,inJ:6,nearJ:4,festR:90,cost:{wood:40,stone:140,planks:20,coins:400}}];
const keepLv=b=>Math.min(3,Math.max(1,b&&b.lv|0||1));
const castleDef=()=>{const k=S.castle&&S.castle.closed?buildings.get(S.castle.keep):null;return k?CASTLE_LV[keepLv(k)].def:0;};
function upgradeKeep(id){
  const b=buildings.get(id);
  if(!b||b.type!=='keep'||b.state!=='done')return {ok:false,msg:'Si amplia solo un Mastio finito.'};
  const lv=keepLv(b);if(lv>=3)return {ok:false,msg:'Il castello è già una '+CASTLE_LV[3].name+'.'};
  const n=CASTLE_LV[lv+1];
  if(S.story&&S.rank<n.rank)return {ok:false,msg:'Il Re permette di ampliare il castello a '+n.name+' solo al titolo di '+RANK_NAMES[n.rank]+'.'};
  const miss=['wood','stone','planks'].filter(r=>uncommitted(r)<n.cost[r]);
  if(miss.length||S.coins<n.cost.coins){const nm={wood:'legno',stone:'pietra',planks:'assi'};return {ok:false,msg:'Non basta: servono '+['wood','stone','planks'].map(r=>n.cost[r]+' di '+nm[r]).join(', ')+' e '+money(n.cost.coins)+' (parte del materiale è già destinata ai cantieri).'};}
  for(const r of ['wood','stone','planks'])S.stock[r]-=n.cost[r];S.coins-=n.cost.coins;
  b.lv=lv+1;castleDirty=true;hooks.upgraded(b);
  hooks.toast('🏰 Il Mastio è stato ampliato: ora è un '+n.name+'. La cinta può racchiudere più terreno e il castello dà più difesa e più gioia.','good');
  return {ok:true,b};
}
const inCastle=new Uint8Array(N*N);
const castleSolid=i=>{const o=occ[i];if(!o)return false;const b=buildings.get(o);return !!b&&b.state==='done'&&CASTLE_T.has(b.type);};
function castleScan(){
  inCastle.fill(0);
  let walls=0,towers=0,gates=0,keep=null;
  for(const b of buildings.values()){if(b.state!=='done')continue;if(b.type==='curtain')walls++;else if(b.type==='cornertower')towers++;else if(b.type==='castlegate')gates++;else if(b.type==='keep'&&!keep)keep=b;}
  const lvK=keep?keepLv(keep):1,LK=CASTLE_LV[lvK];
  const R={closed:false,keep:keep?keep.id:null,area:0,walls,towers,gates,leak:false,big:false,lv:lvK};
  S.castle=R;
  if(!keep)return R;
  const closedLane=new Set();
  for(const b of buildings.values())if(b.type==='castlegate'&&b.state==='done'&&b.lane)for(const i of b.lane)closedLane.add(i);
  const stop=i=>water[i]||closedLane.has(i)||castleSolid(i);
  const q=new Int32Array(CASTLE_CAP+8),seen=new Uint8Array(N*N);let qh=0,qt=0,leak=false;
  const push=i=>{if(seen[i]||stop(i))return;seen[i]=1;q[qt++]=i;};
  for(let x=keep.x-1;x<=keep.x+keep.w;x++)for(const y of [keep.y-1,keep.y+keep.h]){if(x>=0&&y>=0&&x<N&&y<N&&qt<CASTLE_CAP)push(y*N+x);}
  for(let y=keep.y;y<keep.y+keep.h;y++)for(const x of [keep.x-1,keep.x+keep.w]){if(x>=0&&y>=0&&x<N&&y<N&&qt<CASTLE_CAP)push(y*N+x);}
  while(qh<qt&&!leak){
    const c=q[qh++],cx=c%N,cy=(c/N)|0;
    if(cx===0||cy===0||cx===N-1||cy===N-1){leak=true;break;}
    if(qt>=CASTLE_CAP){leak=true;break;}
    push(c+1);push(c-1);push(c+N);push(c-N);
  }
  if(!leak&&qt>=CASTLE_CAP)leak=true;
  R.leak=leak;
  if(!leak&&qt>0){R.area=qt;if(qt>LK.cap)R.big=true;else{R.closed=true;for(let k=0;k<qt;k++)inCastle[q[k]]=1;}} // v207: una cinta più vasta del livello non conta come chiusa
  // gioia delle case: dentro le mura e vicino alle mura (solo con la cinta chiusa)
  const pcs=[];for(const b of buildings.values())if(b.state==='done'&&CASTLE_T.has(b.type))pcs.push(b);
  for(const h of buildings.values()){if(h.type!=='house')continue;let j=0;
    if(R.closed){if(inCastle[h.cell])j+=LK.inJ;const hx=h.cell%N,hy=(h.cell/N)|0;if(pcs.some(pc=>Math.hypot(pc.cell%N-hx,((pc.cell/N)|0)-hy)<=CASTLE_NEAR+pc.w/2))j+=LK.nearJ;}
    h.cj=j;}
  if(R.closed&&!S.castleSaid){S.castleSaid=1;hooks.toast('🏰 La cinta del castello è chiusa: il Mastio protegge chi vive entro le mura.','good');}
  return R;
}
const castleOn=()=>!!(S.castle&&S.castle.closed);
// v207: percorso della cinta tracciato col dito/mouse da A a B (celle). Vicino (meno di 6 celle in ogni direzione): un solo pezzo con la rotazione scelta. Su un asse solo: fila di cortine.
// In diagonale: a GOMITO, con una torre d'angolo nel punto di svolta; si parte dall'asse più lungo. Le cortine arrivano a filo della torre (si appoggiano a metà del suo lato).
// Restituisce [{t,x,y,r}] in ordine di posa (da A verso B).
function wallPath(ax,ay,bx,by,rot){
  const dx=Math.abs(bx-ax),dy=Math.abs(by-ay),out=[],pc=(t,x,y,r)=>out.push({t,x,y,r});
  const cap=n=>Math.max(1,Math.min(15,n));
  if(dx<6&&dy<6){const r=(rot|0)&1,w=r?2:6,h=r?6:2;pc('curtain',ax-Math.floor((w-1)/2),ay-Math.floor((h-1)/2),r);return out;}
  if(dx<6||dy<6){
    const horiz=dx>=dy,len=Math.min(30,Math.floor((horiz?dx:dy)/6)+1),dir=(horiz?bx>=ax:by>=ay)?1:-1;
    for(let k=0;k<len;k++)horiz?pc('curtain',ax-2+dir*6*k,ay,0):pc('curtain',ax,ay-2+dir*6*k,1);
    return out;
  }
  if(dx>=dy){ // prima in orizzontale, poi in verticale
    const tx=bx-1,ty=ay-1,leg1=[],leg2=[];
    if(bx>ax){const n=cap(Math.round((tx-ax)/6));for(let j=n;j>=1;j--)leg1.push(['curtain',tx-6*j,ay,0]);}
    else{const n=cap(Math.round((ax-(tx+4))/6));for(let j=n-1;j>=0;j--)leg1.push(['curtain',tx+4+6*j,ay,0]);}
    if(by>ay){const n=cap(Math.round((by-(ty+4))/6));for(let j=0;j<n;j++)leg2.push(['curtain',bx,ty+4+6*j,1]);}
    else{const n=cap(Math.round((ty-by)/6));for(let j=0;j<n;j++)leg2.push(['curtain',bx,ty-6*(j+1),1]);}
    for(const l of leg1)pc(l[0],l[1],l[2],l[3]);
    pc('cornertower',tx,ty,0);for(const l of leg2)pc(l[0],l[1],l[2],l[3]);
    return out;
  }
  const tx=ax-1,ty=by-1,leg1=[],leg2=[]; // prima in verticale, poi in orizzontale
  if(by>ay){const n=cap(Math.round((ty-ay)/6));for(let j=n;j>=1;j--)leg1.push(['curtain',ax,ty-6*j,1]);}
  else{const n=cap(Math.round((ay-(ty+4))/6));for(let j=n-1;j>=0;j--)leg1.push(['curtain',ax,ty+4+6*j,1]);}
  if(bx>ax){const n=cap(Math.round((bx-(tx+4))/6));for(let j=0;j<n;j++)leg2.push(['curtain',tx+4+6*j,by,0]);}
  else{const n=cap(Math.round((tx-bx)/6));for(let j=0;j<n;j++)leg2.push(['curtain',tx-6*(j+1),by,0]);}
  for(const l of leg1)pc(l[0],l[1],l[2],l[3]);
  pc('cornertower',tx,ty,0);for(const l of leg2)pc(l[0],l[1],l[2],l[3]);
  return out;
}

const castleAt=cell=>castleOn()&&inCastle[cell]===1;
let castleDirty=true;
function castleTick(){
  if(!castleDirty&&S.t<(S.castleT||0))return;castleDirty=false;S.castleT=S.t+DAY*0.25;castleScan();
  const k=S.castle&&S.castle.keep!=null?buildings.get(S.castle.keep):null;
  if(k&&keepLv(k)<3){const n=CASTLE_LV[keepLv(k)+1];if(S.rank>=n.rank&&(S.castleNote|0)<keepLv(k)+1){S.castleNote=keepLv(k)+1;hooks.toast('🏰 Il borgo è cresciuto: il Mastio si può ampliare a '+n.name+' (scheda del Mastio).','good');}}
}
// un pezzo di cinta non deve chiudere fuori il centro: il mastio e gli edifici entro 70 celle devono restare raggiungibili dalle altre vie (la porta è la corsia libera)
const castleAcc=new Map();let castleAccStamp=-1;
function castleAccessMsg(type,x,y,w,h,rot){
  if(centerCell()<0)return '';
  if(castleAccStamp!==occStamp){castleAcc.clear();castleAccStamp=occStamp;}
  const key=type+','+x+','+y+','+w+','+h+','+(rot|0);if(castleAcc.has(key))return castleAcc.get(key);
  const lane=type==='castlegate'?new Set(gateLane(x,y,rot|0)):null,marks=[];
  for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){const i=yy*N+xx;if(!lane||!lane.has(i))marks.push(i);}
  let msg='';
  if(flood(marks)){
    if(lane&&![...lane].every(i=>rs[i]===rstamp))msg='La porta deve dare su un passaggio libero da entrambi i lati';
    const mx=x+w/2,my=y+h/2;
    if(!msg)for(const b of buildings.values()){
      const e=b.type==='house'?b.door:b.entrance;if(!(e>=0))continue;
      if(Math.hypot(e%N-mx,((e/N)|0)-my)>70)continue;
      if(marks.includes(e))continue;
      if(rs[e]!==rstamp){msg=(b.type==='keep'?'Chiuderebbe fuori il Mastio':'Chiuderebbe fuori un edificio ('+BT[b.type].name+')')+': lascia aperta una porta del castello';break;}
    }
  }
  castleAcc.set(key,msg);return msg;
}
// v193: stazione di posta. Con un corriere al lavoro e almeno un cavallo e una sella in magazzino (non si consumano: restano della posta) la stazione è attiva (postOn):
// le carovane dei mercanti arrivano due volte più in fretta (POST_FAST, tradeTick) e l'afflusso di visitatori sale di POST_VISIT. Dà lavoro al livello 3 (mercanti).
const POST_FAST=2,POST_VISIT=3;
const postOn=()=>{if((S.stock.horses|0)<1||(S.stock.saddles|0)<1)return false;for(const b of buildings.values())if(b.type==='poststation'&&b.state==='done'&&b.workers.length)return true;return false;};
// v194: lizza per i tornei. Con un maestro d'armi al lavoro e in magazzino almeno un cavallo, un'armatura e un arazzo (stendardi; non si consumano) la lizza è pronta (tiltReady).
// Ogni TOURN_GAP giorni si tiene un torneo: per TOURN_DAYS giorni tutti gli abitanti hanno TOURN_JOY di gioia in più e la Curia concede TOURN_FAVOR di Favore (S.favM).
// Dà lavoro al livello 4 e conta come «Statue, feste e opere d'arte» (livello 5).
const TOURN_GAP=10,TOURN_DAYS=2,TOURN_JOY=4,TOURN_FAVOR=0.5;
const tiltReady=()=>{if((S.stock.horses|0)<1||(S.stock.armor|0)<1||(S.stock.tapestries|0)<1)return false;for(const b of buildings.values())if(b.type==='tilt'&&b.state==='done'&&b.workers.length)return true;return false;};
function tourneyTick(){
  if(S.t<(S.tourneyT||0))return;S.tourneyT=S.t+DAY;
  if((S.tourneyD|0)>0)S.tourneyD--;
  S.tourneyC=(S.tourneyC|0)+1;
  if(S.tourneyC%TOURN_GAP===0&&tiltReady()){S.tourneyD=TOURN_DAYS;S.favM=(S.favM||0)+TOURN_FAVOR;hooks.toast('🏇 Torneo alla lizza! Per due giorni la città è in festa.');}
}
// v195: gilda dei mastri costruttori. Con un capomastro al lavoro la gilda rinnova il suo statuto ogni GUILD_DAYS giorni usando 1 scultura (scalpellino) e 1 trave (bottega delle travi):
// finché lo statuto vale (guildOn) i cantieri avanzano GUILD_FAST più in fretta e i nuovi edifici costano GUILD_SAVE in meno di legno e pietra. Dà lavoro al livello 4.
const GUILD_DAYS=6,GUILD_FAST=0.3,GUILD_SAVE=0.1;
const guildOn=()=>{if((S.guildD|0)<=0)return false;for(const b of buildings.values())if(b.type==='guildhall'&&b.state==='done'&&b.workers.length)return true;return false;};
function guildTick(){
  if(S.t<(S.guildT||0))return;S.guildT=S.t+DAY;
  if((S.guildD|0)>0)S.guildD--;
  if((S.guildD|0)<=0&&S.stock.carvings>=1&&S.stock.beams>=1){let on=false;for(const b of buildings.values())if(b.type==='guildhall'&&b.state==='done'&&b.workers.length){on=true;break;}
    if(on){S.stock.carvings--;S.stock.beams--;S.guildD=GUILD_DAYS;}}
}
const HSHOE_CAP=40,HSHOE_SET=4,HSHOE_DAYS=8,HSHOE_DEF=0.5;
const shodCover=()=>{const n=S.stock.horses|0;return n>0?Math.min(1,(S.stock.hshoes||0)/(n*HSHOE_SET)):0;};
function horseTick(){
  if(S.t<(S.horseT||0))return;S.horseT=S.t+DAY;
  const n=S.stock.horses|0;if(n<1)return;
  S.shoeAcc=(S.shoeAcc||0)+n*HSHOE_SET/HSHOE_DAYS;while(S.shoeAcc>=1){S.shoeAcc--;if(S.stock.hshoes>=1)S.stock.hshoes--;}
  const need=n*HORSE_FEED;
  if(S.stock.grain>=GRAIN_KEEP+need){S.stock.grain-=need;S.horseHungry=0;}
  else{S.horseHungry=(S.horseHungry|0)+1;if(S.horseHungry>=4){S.horseHungry=0;S.stock.horses--;}}
}
const GLASS_CAP=30,GLASS_PER_DAY=2,GLASS_JOY=2;
// v130: tegole. Il tegolaio cuoce 4 tegole da 2 argille + 1 carbone (o 3 legni). Ogni giorno fino a TILE_PER_DAY case abitate (senza tetto di tegole) ne ricevono TILE_ROOF: la casa col tetto di coppi
// si logora la metà (TILE_DECAY) e soffre meno il freddo d'inverno (TILE_COLD).
// v131: zecca. Il monetiere batte monete d'argento: 1 barra di ferro + 1 carbone → MINT_COINS monete nelle casse del paese, ma non più di MINT_DAY monete al giorno (S.minted ne tiene il conto):
// così la zecca affianca tasse e commercio senza far gonfiare la moneta.
// v132: campane. Il campanaro fonde 1 campana da 4 barre di ferro + 2 carbone (bronzo e stampo; al massimo BELL_CAP campane nel paese, restano per sempre). Ogni campana alza il rispetto dei briganti
// (+BELL_DEF alla difesa: a suon di campana il popolo si raduna prima) e fa fruttare di più la Curia (+BELL_FAVOR dei Favori al giorno per campana).
const BELL_CAP=3,BELL_DEF=0.05,BELL_FAVOR=0.1;
const MINT_COINS=3,MINT_DAY=12;
const mintToday=()=>{const d=Math.floor(S.t/DAY);if(S.mintD!==d){S.mintD=d;S.mintN=0;}return S.mintN|0;};
const TILE_CAP=40,TILE_ROOF=4,TILE_PER_DAY=3,TILE_DECAY=0.5,TILE_COLD=0.85;
function tileTick(){
  if(S.t<(S.tileT||0))return;S.tileT=S.t+DAY;
  let n=0;
  for(const h of buildings.values()){
    if(n>=TILE_PER_DAY||S.stock.tiles<TILE_ROOF)break;
    if(h.type==='house'&&h.state==='done'&&!h.tiled&&h.members.length){S.stock.tiles-=TILE_ROOF;h.tiled=true;n++;hooks.regarden(h);S.tiledTot=(S.tiledTot|0)+1;}
  }
}
function glassTick(){
  if(S.t<(S.glassT||0))return;S.glassT=S.t+DAY;
  let n=0;
  for(const h of buildings.values()){
    if(n>=GLASS_PER_DAY||S.stock.glass<1)break;
    if(h.type==='house'&&h.state==='done'&&h.level>=2&&!h.glazed&&h.members.length){S.stock.glass--;h.glazed=true;n++;S.glazedTot=(S.glazedTot|0)+1;}
  }
}
const POT_CAP=30,POT_PER=10,POT_COVER=0.5,POT_JOY=2;
const potCover=()=>{const pop=villagers.length;return pop?Math.min(1,(S.stock.pots||0)/Math.max(1,pop*POT_COVER)):0;};
function potTick(){
  if(S.t<(S.potT||0))return;S.potT=S.t+DAY;
  S.potAcc=Math.min(50,(S.potAcc||0)+villagers.length/POT_PER);
  while(S.potAcc>=1){S.potAcc--;if(S.stock.pots>=1)S.stock.pots--;}
}
const POTASH_CAP=30,TALLOW_CAP=30,SOAP_CAP=30,SOAP_PER=12,SOAP_COVER=0.25,SOAP_RED=0.4;
const soapCover=()=>{const pop=villagers.length;return pop?Math.min(1,(S.stock.soap||0)/Math.max(1,pop*SOAP_COVER)):0;};
function soapTick(){
  if(S.t<(S.soapT||0))return;S.soapT=S.t+DAY;
  S.soapAcc=Math.min(50,(S.soapAcc||0)+villagers.length/SOAP_PER);
  while(S.soapAcc>=1){S.soapAcc--;if(S.stock.soap>=1)S.stock.soap--;}
}
// v122: carta e pergamena. La cartiera (sull'acqua) fa 3 fogli di carta da 1 tessuto (stracci), il pergamenaio 3 di pergamena da 2 pelli + 1 calce. I fogli si consumano
// (1 ogni WRITE_PER abitanti al giorno, prima la carta): con fogli per il WRITE_COVER degli abitanti la scuola insegna fino a +WRITE_EDU più in fretta e lo scriptorium dà più Favori.
const PAPER_CAP=30,PARCH_CAP=30,WRITE_PER=15,WRITE_COVER=0.2,WRITE_EDU=0.4,WRITE_MONK=0.5;
const writeCover=()=>{const pop=villagers.length;return pop?Math.min(1,((S.stock.paper||0)+(S.stock.parchment||0))/Math.max(1,pop*WRITE_COVER)):0;};
function writeTick(){
  if(S.t<(S.writeT||0))return;S.writeT=S.t+DAY;
  S.writeAcc=Math.min(50,(S.writeAcc||0)+villagers.length/WRITE_PER);
  while(S.writeAcc>=1){S.writeAcc--;if(S.stock.paper>=1)S.stock.paper--;else if(S.stock.parchment>=1)S.stock.parchment--;}
}
const tallowRoom=()=>S.stock.tallow<TALLOW_CAP&&stockRoom('tallow')>=1;
const HONEY_CAP=30,WAX_CAP=30,CANDLE_CAP=30,MEAD_CAP=30,CANDLE_PER=8,CANDLE_JOY=2,CANDLE_COVER=0.3;
// v124: anche l'olio delle lampade dà luce (conta come le candele)
const OIL_CAP=30;
// v125: concime e peschiera. La colombaia dà 2 concime a ciclo; ogni MANURE_PER raccolti dei campi un contadino sparge 1 concime e porta 1 grano in più (+1). La peschiera dà 1 pesce a ciclo in ogni stagione.
// v126: acquavite. La distilleria fa 2 acquaviti da 3 vino (oltre alla riserva di SPIRIT_KEEP) + carbone (o 3 legni). L'acquavite vale molto ai mercanti e disinfetta: col cerusico le ferite guariscono più in fretta (SPIRIT_HEAL, 1 acquavite ogni SPIRIT_HP salute curata).
const SPIRIT_CAP=20,SPIRIT_KEEP=6,SPIRIT_HEAL=1.5,SPIRIT_HP=60;
// v129: allume e mordente. L'allumiera arrostisce 3 pietre con 1 carbone (o 3 legni) e ne cava 2 allume; la tintoria che trova allume nelle scorte lo usa come mordente: 1 allume fissa il colore
// e fa rendere il ciclo il doppio (2 pezze tinte invece di 1). L'allume si vende bene ai mercanti.
const ALUM_CAP=20;
const MANURE_CAP=30,MANURE_PER=2,POND_FISH=1;
const candleCover=()=>{const pop=villagers.length;return pop?Math.min(1,((S.stock.candles||0)+(S.stock.oil||0))/Math.max(1,pop*CANDLE_COVER)):0;};
function candleTick(){
  if(S.t<(S.candleT||0))return;S.candleT=S.t+DAY;
  S.candleAcc=Math.min(50,(S.candleAcc||0)+villagers.length/CANDLE_PER);
  while(S.candleAcc>=1){S.candleAcc--;if(S.stock.candles>=1)S.stock.candles--;else if(S.stock.oil>=1)S.stock.oil--;}
}
const PITCH_CAP=20,BOAT_CAP=8,BARGE_CAP=4,BOAT_FISH=1,BOAT_TRIPS=40,BARGE_VISIT=2,BARGE_TRIPS=8;
function boatBonus(){const nb=S.stock.boats|0;if(nb<1)return 0;const nf=Math.max(1,countDone('fisher'));S.fishN=(S.fishN|0)+1;if((S.fishN%nf)>=nb)return 0;S.boatWear=(S.boatWear|0)+1;if(S.boatWear>=BOAT_TRIPS){S.boatWear=0;S.stock.boats--;}return BOAT_FISH;}
const visitCap=()=>(postOn()?POST_VISIT:0)+VISIT_CAP+BARGE_VISIT*Math.min(S.stock.barges|0,3)+Math.floor(Math.min(S.stock.carvings|0,CARVE_CAP)/CARVE_PER);
const BARREL_CAP=30,CART_CAP=12,CART_AUX=2,CART_TRIPS=12;
const barrel=()=>{if(S.stock.barrels>=1){S.stock.barrels--;return 1;}return 0;};
const HIDE_CAP=30,LEATHER_CAP=30,SHOE_CAP=30,SHOE_PER=10,SHOE_JOY=3,SHOE_COVER=0.4;
const shoeCover=()=>{const pop=villagers.length;return pop?Math.min(1,(S.stock.shoes||0)/Math.max(1,pop*SHOE_COVER)):0;};
function shoeTick(){
  if(S.t<(S.shoeT||0))return;S.shoeT=S.t+DAY;
  S.shoeAcc=Math.min(50,(S.shoeAcc||0)+villagers.length/SHOE_PER);
  while(S.shoeAcc>=1){S.shoeAcc--;if(S.stock.shoes>=1)S.stock.shoes--;}
}
const hideRoom=()=>S.stock.hides<HIDE_CAP&&stockRoom('hides')>=1;
const SALT_CAP=40,CURED_CAP=40,CHEESE_CAP=30,BEER_CAP=30,WINE_CAP=30,MILK_CAP=12,MEAT_KEEP=6,FISH_KEEP=6,GRAIN_KEEP=10;
function milkSrc(b){let best=null;for(const o of buildings.values())if(o.type==='sheepfold'&&o.state==='done'&&(o.milk|0)>=2&&cellDist(o.cell,b.cell)<BAND&&(!best||o.milk>best.milk))best=o;return best;}
// v202.4: la carbonaia lavora anche se il legno è poco quando serve carbone alla fonderia, pece al cantiere navale o potassa a saponificio e vetreria (prima solo con 30 legni o la fonderia: pece e potassa non arrivavano mai)
const charcoalWanted=()=>(S.stock.charcoal<6&&countDone('smelter')>0)||((S.stock.pitch|0)<4&&countDone('shipyard')>0)||((S.stock.potash|0)<4&&(countDone('soapery')+countDone('glassworks'))>0);
const inpTot=o=>(o.inp.flax|0)+(o.inp.hemp|0)+(o.inp.dye|0)+(o.inp.vine|0);
// dove un contadino porta il raccolto: lino e canapa al maceratoio, piante tintorie alla tintoria
const sinkOfCrop=c=>c==='vine'?'winery':c==='dye'?'dyehouse':(c==='flax'||c==='hemp')?'retting':null;
const sinkOf=b=>sinkOfCrop(b.crop);
function retInfo(type){type=type||'retting';let any=false,room=false;for(const o of buildings.values())if(o.type===type&&o.state==='done'){any=true;if(inpTot(o)<RET_CAP)room=true;}return {any,room};}
function dyedSrc(b){let best=null,bn=0;for(const o of buildings.values())if(o.type==='dyehouse'&&o.state==='done'&&o.out.dyed>=1&&cellDist(o.cell,b.cell)<BAND&&o.out.dyed>bn){best=o;bn=o.out.dyed;}return best;}
function fulledSrc(b){let best=null,bn=0;for(const o of buildings.values())if(o.type==='fullery'&&o.state==='done'&&(o.out.fulled|0)>=1&&cellDist(o.cell,b.cell)<BAND&&(o.out.fulled|0)>bn){best=o;bn=(o.out.fulled|0);}return best;}
function matWanted(k){for(const b of buildings.values())if(isSite(b)){const c=costRes(b);if((c[k]||0)-(b.got[k]|0)-(b.fly[k]|0)>0)return true;}return false;}
const planksWanted=()=>matWanted('planks');
// v62: armi. Ogni guerriero schierato ne usa una; il fabbro ne forgia finché le scorte non arrivano a WEAPON_TARGET per posto di guerriero (o le si importa da Rocca Alta e Campomaggio).
const WEAPON_PER_POST=2;
const warriorPosts=()=>{let n=0;for(const b of buildings.values())if(b.type==='barracks'&&b.state==='done')n+=b.want;return n;};
// v91: armi. L'armaiolo (dopo la caserma) fa 2 lance da 1 asse + 1 barra (o 2 ferri), oppure 1 spada da 1 barra + 1 carbone + 1 cuoio; l'arcaio (dopo la torre) fa 2 archi con frecce da 1 asse + 1 corda.
// Tutto finisce in S.stock.weapons (il totale che usano caserma e difesa); S.wtype tiene il conto per tipo. Producono solo quando la caserma ha bisogno di armi, ma il doppio del fabbro per ciclo.
const wt=()=>S.wtype||(S.wtype={spear:0,sword:0,bow:0});
// v205: armi grezze. Il fabbro le forgia di qualità e durata inferiori all'armaiolo: S.wcrude conta quante delle S.stock.weapons sono grezze.
// Grezza: bonus da armato dimezzato (FRATIO.crude) e 35% di probabilità di spezzarsi al ritorno; l'arma dell'armaiolo si spezza solo il 5% delle volte.
const CRUDE_BREAK=0.35,FINE_BREAK=0.05;
const crudeN=()=>Math.max(0,Math.min(S.wcrude|0,S.stock.weapons|0));
function takeWeapon(){const w=S.stock.weapons|0;if(w<1)return null;const cn=crudeN(),c=cn>0&&Math.random()<cn/w;S.stock.weapons=w-1;S.wcrude=Math.min(cn-(c?1:0),S.stock.weapons);return c?'crude':'fine';}
function giveBackWeapon(crude){if(Math.random()<(crude?CRUDE_BREAK:FINE_BREAK))return false;S.stock.weapons=(S.stock.weapons||0)+1;if(crude)S.wcrude=crudeN()+1;return true;}
// v205: priorità di produzione scelta dal giocatore per le botteghe che fanno più cose (b.prio). Il predefinito è il comportamento storico.
const PRIO={smithy:{def:'weapons',opts:{weapons:'Armi grezze',tools:'Attrezzi'}},armory:{def:'weapons',opts:{weapons:'Armi',armor:'Armature'}}};
const prioOf=b=>{const d=PRIO[b.type];return d?(d.opts[b.prio]?b.prio:d.def):null;};
function setPrio(id,k){const b=buildings.get(id),d=b&&PRIO[b.type];if(!d||!d.opts[k])return false;b.prio=k;return true;}
const armorCanFor=b=>prioOf(b)==='armor'?(armorWanted()&&S.stock.bars>=ARMOR_BARS&&S.stock.leather>=ARMOR_LEATHER):armorCan();
function weaponsWanted(){const posts=warriorPosts();return posts>0&&S.stock.weapons<posts*WEAPON_PER_POST&&stockRoom('weapons')>=1;}
// v135: armatura e addestramento. L'armaiolo, quando ogni posto di guerriero ha già un'arma, forgia anche armature (2 barre + 1 cuoio): chi la indossa ha ARMOR_HP volte i punti ferita e la riporta a casa se sopravvive.
// I guerrieri crescono di grado coi giorni di servizio in caserma (`v.svc`) e con le battaglie superate (`v.bt`, le prime MIL_BT_MAX contano MIL_BT giorni l'una): recluta → fante → veterano, forza ×MIL_LV.
const ARMOR_PER_POST=1,ARMOR_HP=1.35,ARMOR_BARS=2,ARMOR_LEATHER=1;
const MIL_LV=[1,1.2,1.45],MIL_NAMES=['recluta','fante','veterano'],MIL_AT=[0,8,24],MIL_BT=3,MIL_BT_MAX=6;
function milRank(v){const x=(v.svc|0)+MIL_BT*Math.min(MIL_BT_MAX,v.bt|0);return x>=MIL_AT[2]?2:x>=MIL_AT[1]?1:0;}
function armorWanted(){const posts=warriorPosts();return posts>0&&(S.stock.armor|0)<posts*ARMOR_PER_POST&&stockRoom('armor')>=1;}
const armorCan=()=>armorWanted()&&(S.stock.weapons||0)>=warriorPosts()&&S.stock.bars>=ARMOR_BARS&&S.stock.leather>=ARMOR_LEATHER;
const meadOk=()=>S.stock.honey>=2&&S.stock.mead<MEAD_CAP&&stockRoom('mead')>=2;
// v172.5: perché falegnameria e segheria stanno ferme. Le assi si tengono solo in un Magazzino completato che le accetti (il centro cittadino tiene solo materie prime):
// prima il pannello diceva sempre «Serve legno», anche a chi aveva legno e addetti ma nessun Magazzino. Stesse condizioni, stesso ordine di `can`; si valuta nella stessa vista della scorta (withView).
function plankWhy(per){
  if(!hasMagazzino())return 'Serve un Magazzino completato: le assi si conservano solo lì (il centro cittadino tiene solo legno, pietra, ferro e argilla)';
  if(!storages().some(b=>polMax(b,'planks')>0))return 'Nessun Magazzino accetta le assi: nella scheda di un Magazzino tocca il riquadro «Assi» e accettale (con un massimale sopra 0)';
  if(S.stock.planks>=PLANK_CAP)return 'Le assi sono al massimo ('+PLANK_CAP+'): si riprende quando servono';
  if(stockRoom('planks')<per)return 'I Magazzini non hanno posto per le assi: sono pieni';
  if(S.stock.wood<1)return 'Serve legno nel magazzino';
  if(S.stock.wood<10&&!planksWanted())return 'Nessun cantiere chiede assi e il legno è poco (meno di 10): lo si tiene per i cantieri';
  return '';
}
const WS={
  carpenter:{t:6,why:'Serve legno nel magazzino (o il magazzino delle assi è pieno)',whyNow:b=>plankWhy(2),can:b=>S.stock.wood>=1&&S.stock.planks<PLANK_CAP&&stockRoom('planks')>=2&&(S.stock.wood>=10||planksWanted()),run:b=>{S.stock.wood--;S.stock.planks=Math.min(PLANK_CAP,S.stock.planks+2);}},
  smithy:{t:10,why:'Serve ferro nel magazzino (miniera), meglio se già fuso in barre dalla fonderia, o le scorte di attrezzi sono piene',can:b=>(S.stock.bars>=1||S.stock.iron>=1)&&(b.out.tools<OUTCAP||weaponsWanted()),run:b=>{
    // v205: con priorità «Attrezzi» le armi si forgiano solo quando il deposito degli attrezzi è pieno; ogni arma del fabbro è grezza (S.wcrude)
    const forge=()=>{if(S.stock.bars>=1){S.stock.bars--;}else if(S.stock.iron>=2){S.stock.iron-=2;}else return false;S.stock.weapons++;S.wcrude=crudeN()+1;return true;};
    if(prioOf(b)==='tools'&&b.out.tools<OUTCAP){const m=hammerNear(b)?2:1;if(S.stock.bars>=1){S.stock.bars--;b.out.tools+=5*m;return;}if(S.stock.iron>=1){S.stock.iron--;b.out.tools+=3*m;return;}}
    // v62: se c'è una caserma che ha bisogno di armi il fabbro forgia prima quelle (1 barra o 2 ferri per un'arma), direttamente nel magazzino
    if(weaponsWanted()&&forge())return;
    if(b.out.tools>=OUTCAP)return;
    {const m=hammerNear(b)?2:1;if(S.stock.bars>=1){S.stock.bars--;b.out.tools+=5*m;}else if(S.stock.iron>=1){S.stock.iron--;b.out.tools+=3*m;}}}},
  barracks:{t:12,can:b=>true,run:b=>{}},
  hammer:{t:12,can:b=>true,run:b=>{}},
  blastfurnace:{t:13,why:'Servono ferro (minerale) e carbone nel magazzino, o il magazzino delle barre è pieno',can:b=>S.stock.iron>=3&&S.stock.charcoal>=2&&S.stock.bars<BAR_CAP&&stockRoom('bars')>=5,run:b=>{S.stock.iron-=3;S.stock.charcoal-=2;S.stock.bars=Math.min(BAR_CAP,S.stock.bars+5);}},
  stable:{t:14,why:'Servono grano in eccedenza nei Granai (oltre la riserva), una barra di ferro e cuoio, o la scuderia è piena',can:b=>S.stock.grain>=GRAIN_KEEP+3&&S.stock.bars>=1&&S.stock.leather>=1&&S.stock.horses<HORSE_CAP&&stockRoom('horses')>=1,run:b=>{S.stock.grain-=3;S.stock.bars--;S.stock.leather--;S.stock.horses=Math.min(HORSE_CAP,S.stock.horses+1);}},
  glassworks:{t:12,why:'Servono pietra, potassa (carbonaia) e combustibile (carbone, o legno in abbondanza) nel magazzino, o il magazzino del vetro è pieno',can:b=>S.stock.stone>=2&&S.stock.potash>=1&&(S.stock.charcoal>=1||S.stock.wood>=30)&&S.stock.glass<GLASS_CAP&&stockRoom('glass')>=2,run:b=>{S.stock.stone-=2;S.stock.potash--;if(S.stock.charcoal>=1)S.stock.charcoal--;else S.stock.wood-=3;S.stock.glass=Math.min(GLASS_CAP,S.stock.glass+2);}},
  potter:{t:10,why:'Servono argilla (cava) e combustibile (carbone, o legno in abbondanza) nel magazzino, o il magazzino delle stoviglie è pieno',can:b=>S.stock.clay>=2&&(S.stock.charcoal>=1||S.stock.wood>=30)&&S.stock.pots<POT_CAP&&stockRoom('pots')>=3,run:b=>{S.stock.clay-=2;if(S.stock.charcoal>=1)S.stock.charcoal--;else S.stock.wood-=3;S.stock.pots=Math.min(POT_CAP,S.stock.pots+3);}},
  cheesecave:{t:16,why:'Servono formaggi (caseificio) e sale nei Granai oltre alla riserva fresca, o i formaggi stagionati sono al completo',can:b=>S.stock.cheese>=3+CHEESE_KEEP&&S.stock.salt>=1&&S.stock.aged<AGED_CAP&&stockRoom('aged')>=3,run:b=>{S.stock.cheese-=3;S.stock.salt--;S.stock.aged=Math.min(AGED_CAP,S.stock.aged+3);}},
  creamery:{t:9,why:'Serve latte (ovile con i pastori vicino) e sale per il burro, o il magazzino del burro è pieno',can:b=>!!milkSrc(b)&&S.stock.salt>=1&&S.stock.butter<BUTTER_CAP&&stockRoom('butter')>=2,run:b=>{const o=milkSrc(b);if(o){o.milk-=2;S.stock.salt--;S.stock.butter=Math.min(BUTTER_CAP,S.stock.butter+2);}}},
  jamhouse:{t:10,why:'Servono frutta (frutteto) e miele (apiario) nei Granai, o il magazzino delle conserve è pieno',can:b=>S.stock.fruit>=2&&S.stock.honey>=1&&S.stock.preserves<PRES_CAP&&stockRoom('preserves')>=3,run:b=>{S.stock.fruit-=2;S.stock.honey--;S.stock.preserves=Math.min(PRES_CAP,S.stock.preserves+3);}},
  orchard:{t:10,why:"D'inverno la frutta non matura (o i Granai sono pieni di frutta)",can:b=>S.season!==3&&S.stock.fruit<FRUIT_CAP&&stockRoom('fruit')>=1,run:b=>{S.stock.fruit=Math.min(FRUIT_CAP,S.stock.fruit+((S.season===1||S.season===2)?3:1));}},
  basketmaker:{t:7,why:'Serve legno nel magazzino, o le ceste sono al completo',can:b=>S.stock.wood>=2&&S.stock.baskets<=BASKET_CAP-3&&stockRoom('baskets')>=3,run:b=>{S.stock.wood-=2;S.stock.baskets=Math.min(BASKET_CAP,S.stock.baskets+3);}},
  saddlery:{t:10,why:'Servono 2 cuoio e 1 asse nel magazzino, o le selle sono al completo',can:b=>S.stock.leather>=2&&S.stock.planks>=1&&S.stock.saddles<SADDLE_CAP&&stockRoom('saddles')>=1,run:b=>{S.stock.leather-=2;S.stock.planks--;S.stock.saddles=Math.min(SADDLE_CAP,S.stock.saddles+1);}},
  furrier:{t:10,why:'Servono 2 pelli e 1 sale nel magazzino, o le pellicce sono al completo',can:b=>S.stock.hides>=2&&S.stock.salt>=1&&S.stock.furs<FUR_CAP&&stockRoom('furs')>=1,run:b=>{S.stock.hides-=2;S.stock.salt--;S.stock.furs=Math.min(FUR_CAP,S.stock.furs+1);}},
  illuminator:{t:20,why:'Servono 2 pergamene, 1 cera e 1 allume nel magazzino, o i codici sono al completo',can:b=>S.stock.parchment>=2&&S.stock.wax>=1&&S.stock.alum>=1&&S.stock.codices<CODEX_CAP&&stockRoom('codices')>=1,run:b=>{S.stock.parchment-=2;S.stock.wax--;S.stock.alum--;S.stock.codices=Math.min(CODEX_CAP,S.stock.codices+1);}},
  clockmaker:{t:30,why:'Servono 8 barre di ferro e 2 carboni nel magazzino e una campana del campanaro (l\'orologio ne usa il meccanismo), o il borgo ha già il suo orologio',can:b=>S.stock.bars>=8&&S.stock.charcoal>=2&&S.stock.bells>=1&&!S.stock.clock&&stockRoom('clock')>=1,run:b=>{S.stock.bars-=8;S.stock.charcoal-=2;S.stock.clock=1;}},
  nailery:{t:8,why:'Servono barre di ferro e carbone nel magazzino, o i chiodi sono al completo',can:b=>S.stock.bars>=1&&S.stock.charcoal>=1&&S.stock.nails<=NAIL_CAP-6&&stockRoom('nails')>=6,run:b=>{S.stock.bars--;S.stock.charcoal--;S.stock.nails=Math.min(NAIL_CAP,S.stock.nails+6);}},
  tapestry:{t:24,why:'Servono 4 tessuti e 1 corda nel magazzino, o gli arazzi sono al completo',can:b=>S.stock.cloth>=4&&S.stock.rope>=1&&S.stock.tapestries<TAP_CAP&&stockRoom('tapestries')>=1,run:b=>{S.stock.cloth-=4;S.stock.rope--;S.stock.tapestries=Math.min(TAP_CAP,S.stock.tapestries+1);}},
  stainedglass:{t:18,why:'Servono 3 vetri e 1 carbone nel magazzino, o le vetrate istoriate sono al completo',can:b=>S.stock.glass>=3&&S.stock.charcoal>=1&&S.stock.stained<STAIN_CAP&&stockRoom('stained')>=1,run:b=>{S.stock.glass-=3;S.stock.charcoal--;S.stock.stained=Math.min(STAIN_CAP,S.stock.stained+1);}},
  stonecarver:{t:20,why:'Servono 3 pietre e 1 attrezzo nel magazzino, o le sculture sono al completo',can:b=>S.stock.stone>=3&&S.stock.tools>=1&&S.stock.carvings<CARVE_CAP&&stockRoom('carvings')>=1,run:b=>{S.stock.stone-=3;S.stock.tools--;S.stock.carvings=Math.min(CARVE_CAP,S.stock.carvings+1);}},
  pastry:{t:12,why:'Servono 2 farine e 1 miele nei Granai, o i dolci sono al completo',can:b=>S.stock.flour>=2&&S.stock.honey>=1&&S.stock.sweets<=SWEET_CAP-3&&stockRoom('sweets')>=3,run:b=>{S.stock.flour-=2;S.stock.honey--;S.stock.sweets=Math.min(SWEET_CAP,S.stock.sweets+3);}},
  netmaker:{t:9,why:'Servono 2 corde nel magazzino, o le reti sono al completo',can:b=>S.stock.rope>=2&&S.stock.nets<=NET_CAP-2&&stockRoom('nets')>=2,run:b=>{S.stock.rope-=2;S.stock.nets=Math.min(NET_CAP,S.stock.nets+2);}},
  icehouse:{t:14,why:'Il ghiaccio si taglia solo quando il lago gela (o la ghiacciaia è piena)',can:b=>S.frozen&&S.stock.ice<=ICE_CAP-3&&stockRoom('ice')>=3,run:b=>{S.stock.ice=Math.min(ICE_CAP,S.stock.ice+3);}},
  noria:{t:12,can:b=>true,run:b=>{}},
  weir:{t:12,can:b=>true,run:b=>{}},
  aqueduct:{t:16,why:'Servono 4 pietre, 2 assi e 1 barra nel magazzino, o le condotte sono al completo',can:b=>S.stock.stone>=4&&S.stock.planks>=2&&S.stock.bars>=1&&S.stock.pipes<PIPE_CAP&&stockRoom('pipes')>=1,run:b=>{S.stock.stone-=4;S.stock.planks-=2;S.stock.bars--;S.stock.pipes=Math.min(PIPE_CAP,S.stock.pipes+1);}},
  paver:{t:10,why:'Servono 4 pietre nel magazzino, o le lastre sono al completo',can:b=>S.stock.stone>=4&&S.stock.slabs<=SLAB_CAP-3&&stockRoom('slabs')>=3,run:b=>{S.stock.stone-=4;S.stock.slabs=Math.min(SLAB_CAP,S.stock.slabs+3);}},
  mortarworks:{t:10,why:'Servono 2 calce e 2 pietre nel magazzino, o la malta è al completo',can:b=>S.stock.lime>=2&&S.stock.stone>=2&&S.stock.mortar<=MORTAR_CAP-3&&stockRoom('mortar')>=3,run:b=>{S.stock.lime-=2;S.stock.stone-=2;S.stock.mortar=Math.min(MORTAR_CAP,S.stock.mortar+3);}},
  beammaker:{t:18,why:'Servono 6 assi e 2 chiodi nel magazzino, o le travi maestre sono al completo',can:b=>S.stock.planks>=6&&S.stock.nails>=2&&S.stock.beams<BEAM_CAP&&stockRoom('beams')>=1,run:b=>{S.stock.planks-=6;S.stock.nails-=2;S.stock.beams=Math.min(BEAM_CAP,S.stock.beams+1);}},
  palisader:{t:8,why:'Servono 3 legni nel magazzino, o i pali sono al completo',can:b=>S.stock.wood>=3&&S.stock.stakes<=STAKE_CAP-2&&stockRoom('stakes')>=2,run:b=>{S.stock.wood-=3;S.stock.stakes=Math.min(STAKE_CAP,S.stock.stakes+2);}},
  gravecarver:{t:22,why:'Servono 3 pietre e 1 attrezzo nel magazzino, o gli altari sono al completo',can:b=>S.stock.stone>=3&&S.stock.tools>=1&&S.stock.altars<ALTAR_CAP&&stockRoom('altars')>=1,run:b=>{S.stock.stone-=3;S.stock.tools--;S.stock.altars=Math.min(ALTAR_CAP,S.stock.altars+1);}},
  plasterer:{t:18,why:'Servono 1 malta e 1 calce nel magazzino, o l\'intonaco è al completo',can:b=>S.stock.mortar>=1&&S.stock.lime>=1&&S.stock.plaster<=PLASTER_CAP-4&&stockRoom('plaster')>=4,run:b=>{S.stock.mortar--;S.stock.lime--;S.stock.plaster=Math.min(PLASTER_CAP,S.stock.plaster+4);}},
  gatesmith:{t:26,why:'Servono 2 barre di ferro e 2 chiodi nel magazzino, o le ferrate sono al completo',can:b=>S.stock.bars>=2&&S.stock.nails>=2&&S.stock.grilles<GRILLE_CAP&&stockRoom('grilles')>=1,run:b=>{S.stock.bars-=2;S.stock.nails-=2;S.stock.grilles=Math.min(GRILLE_CAP,S.stock.grilles+1);}},
  bridgewright:{t:12,can:b=>true,run:b=>{}},
  bathhouse:{t:12,can:b=>true,run:b=>{}},
  walls:{t:12,can:b=>true,run:b=>{}},
  poststation:{t:12,can:b=>true,run:b=>{}},
  tilt:{t:12,can:b=>true,run:b=>{}},
  guildhall:{t:12,can:b=>true,run:b=>{}},
  farrier:{t:9,why:'Servono barre di ferro e carbone nel magazzino, o i ferri da cavallo sono al completo',can:b=>S.stock.bars>=1&&S.stock.charcoal>=1&&S.stock.hshoes<HSHOE_CAP&&stockRoom('hshoes')>=4,run:b=>{S.stock.bars--;S.stock.charcoal--;S.stock.hshoes=Math.min(HSHOE_CAP,S.stock.hshoes+4);}},
  bellfoundry:{t:20,why:'Servono 4 barre di ferro e 2 carboni nel magazzino (la fonderia è lenta), o il paese ha già '+BELL_CAP+' campane',can:b=>S.stock.bars>=4&&S.stock.charcoal>=2&&S.stock.bells<BELL_CAP&&stockRoom('bells')>=1,run:b=>{S.stock.bars-=4;S.stock.charcoal-=2;S.stock.bells=Math.min(BELL_CAP,S.stock.bells+1);}},
  mint:{t:12,why:'Servono barre di ferro e carbone nel magazzino (e al giorno si battono al massimo '+MINT_DAY+' monete)',can:b=>S.stock.bars>=1&&S.stock.charcoal>=1&&mintToday()+MINT_COINS<=MINT_DAY,run:b=>{S.stock.bars--;S.stock.charcoal--;S.coins+=MINT_COINS;S.mintN=(S.mintN|0)+MINT_COINS;S.minted=(S.minted|0)+MINT_COINS;}},
  tilemaker:{t:10,why:'Servono argilla e combustibile (carbone, o legno in abbondanza) nel magazzino, o il magazzino delle tegole è pieno',can:b=>S.stock.clay>=2&&(S.stock.charcoal>=1||S.stock.wood>=30)&&S.stock.tiles<TILE_CAP&&stockRoom('tiles')>=4,run:b=>{S.stock.clay-=2;if(S.stock.charcoal>=1)S.stock.charcoal--;else S.stock.wood-=3;S.stock.tiles=Math.min(TILE_CAP,S.stock.tiles+4);}},
  alumworks:{t:11,why:'Servono pietra e combustibile (carbone, o legno in abbondanza) nel magazzino, o il magazzino dell\'allume è pieno',can:b=>S.stock.stone>=3&&(S.stock.charcoal>=1||S.stock.wood>=30)&&S.stock.alum<ALUM_CAP&&stockRoom('alum')>=2,run:b=>{S.stock.stone-=3;if(S.stock.charcoal>=1)S.stock.charcoal--;else S.stock.wood-=3;S.stock.alum=Math.min(ALUM_CAP,S.stock.alum+2);}},
  distillery:{t:12,why:'Servono vino in eccedenza nei Granai (oltre la riserva di 6) e combustibile (carbone, o legno in abbondanza), o il magazzino dell\'acquavite è pieno',can:b=>S.stock.wine>=SPIRIT_KEEP+3&&(S.stock.charcoal>=1||S.stock.wood>=30)&&S.stock.spirits<SPIRIT_CAP&&stockRoom('spirits')>=2,run:b=>{S.stock.wine-=3;if(S.stock.charcoal>=1)S.stock.charcoal--;else S.stock.wood-=3;S.stock.spirits=Math.min(SPIRIT_CAP,S.stock.spirits+2);}},
  dovecote:{t:9,why:'Il magazzino del concime è pieno',can:b=>S.stock.manure<MANURE_CAP&&stockRoom('manure')>=2,run:b=>{S.stock.manure=Math.min(MANURE_CAP,S.stock.manure+2);}},
  fishpond:{t:8,why:'Le scorte di pesce sono piene (la peschiera lavora anche col ghiaccio)',can:b=>stockRoom('fish')>=POND_FISH,run:b=>{S.stock.fish+=POND_FISH;}},
  windmill:{t:9,why:'Serve grano nei Granai e posto nei magazzini della farina (il vento non chiede acqua, ma rende meno del mulino)',can:b=>S.stock.grain>=3&&S.stock.flour<=capFlour()-2,run:b=>{S.stock.grain-=3;S.stock.flour=Math.min(capFlour(),S.stock.flour+2);}},
  oilpress:{t:11,why:'Servono grano in eccedenza nei Granai (semi di lino e colza dai campi), o il magazzino dell\'olio è pieno',can:b=>S.stock.grain>=GRAIN_KEEP+3&&S.stock.oil<OIL_CAP&&stockRoom('oil')>=2,run:b=>{S.stock.grain-=3;S.stock.oil=Math.min(OIL_CAP,S.stock.oil+2);}},
  papermill:{t:10,why:'Servono tessuto (stracci dal telaio) nelle vicinanze, o il magazzino della carta è pieno',can:b=>S.stock.paper<PAPER_CAP&&stockRoom('paper')>=3&&!!clothSrc(b),run:b=>{const o=clothSrc(b);if(o){if(o.type==='mercery')o.shelf.cloth--;else o.out.cloth--;S.stock.paper=Math.min(PAPER_CAP,S.stock.paper+3);}}},
  parchmenter:{t:9,why:'Servono pelli (cacciatore e macellaio) e calce del calcinaio, o il magazzino della pergamena è pieno',can:b=>S.stock.hides>=2&&uncommitted('lime')>=1&&S.stock.parchment<PARCH_CAP&&stockRoom('parchment')>=3,run:b=>{S.stock.hides-=2;S.stock.lime--;S.stock.parchment=Math.min(PARCH_CAP,S.stock.parchment+3);}},
  soapery:{t:10,why:'Servono potassa (carbonaia) e sego (macellaio), o il magazzino del sapone è pieno',can:b=>S.stock.potash>=1&&S.stock.tallow>=1&&S.stock.soap<SOAP_CAP&&stockRoom('soap')>=3,run:b=>{S.stock.potash--;S.stock.tallow--;S.stock.soap=Math.min(SOAP_CAP,S.stock.soap+3);}},
  apiary:{t:12,why:'Con il gelo le api riposano (o i magazzini del miele e della cera sono pieni)',can:b=>!S.frozen&&((S.stock.honey<HONEY_CAP&&stockRoom('honey')>=2)||(S.stock.wax<WAX_CAP&&stockRoom('wax')>=1)),run:b=>{if(S.stock.honey<HONEY_CAP&&stockRoom('honey')>=2)S.stock.honey=Math.min(HONEY_CAP,S.stock.honey+2);if(S.stock.wax<WAX_CAP&&stockRoom('wax')>=1)S.stock.wax++;}},
  chandler:{t:9,why:'Serve cera (apiario) o il magazzino delle candele è pieno',can:b=>S.stock.wax>=1&&S.stock.candles<CANDLE_CAP&&stockRoom('candles')>=3,run:b=>{S.stock.wax--;S.stock.candles=Math.min(CANDLE_CAP,S.stock.candles+3);}},
  shipyard:{t:12,why:'Servono assi (non quelle dei cantieri), corde e pece (carbonaia); le chiatte anche una barra',can:b=>{const boat=S.stock.boats<Math.min(BOAT_CAP,Math.max(2,countDone('fisher')))&&uncommitted('planks')>=3&&S.stock.rope>=1&&S.stock.pitch>=1&&stockRoom('boats')>=1;const barge=S.stock.barges<BARGE_CAP&&uncommitted('planks')>=6&&S.stock.rope>=2&&S.stock.pitch>=2&&S.stock.bars>=1&&stockRoom('barges')>=1;return boat||barge;},run:b=>{
    const boat=S.stock.boats<Math.min(BOAT_CAP,Math.max(2,countDone('fisher')))&&uncommitted('planks')>=3&&S.stock.rope>=1&&S.stock.pitch>=1&&stockRoom('boats')>=1;
    if(boat){S.stock.planks-=3;S.stock.rope--;S.stock.pitch--;S.stock.boats++;return;}
    S.stock.planks-=6;S.stock.rope-=2;S.stock.pitch-=2;S.stock.bars--;S.stock.barges++;}},
  armory:{t:9,why:'Serve una caserma che ha bisogno di armi, e barre di ferro (o ferro) con assi (non quelle dei cantieri) per le lance; per le armature 2 barre e cuoio, quando ogni guerriero ha già un\'arma',can:b=>(weaponsWanted()&&stockRoom('weapons')>=2&&((S.stock.bars>=1||S.stock.iron>=2)&&uncommitted('planks')>=1||(S.stock.bars>=1&&S.stock.charcoal>=1&&S.stock.leather>=1)))||armorCanFor(b),run:b=>{
    if(armorCanFor(b)){S.stock.bars-=ARMOR_BARS;S.stock.leather-=ARMOR_LEATHER;S.stock.armor=(S.stock.armor|0)+1;return;}
    const spear=(S.stock.bars>=1||S.stock.iron>=2)&&uncommitted('planks')>=1,sword=S.stock.bars>=1&&S.stock.charcoal>=1&&S.stock.leather>=1;
    if(sword&&(!spear||wt().sword*2<=wt().spear)){S.stock.bars--;S.stock.charcoal--;S.stock.leather--;S.stock.weapons++;wt().sword++;return;}
    if(spear){S.stock.planks--;if(S.stock.bars>=1)S.stock.bars--;else S.stock.iron-=2;S.stock.weapons+=2;wt().spear+=2;}}},
  bowyer:{t:9,why:'Serve una caserma che ha bisogno di armi, e assi (non quelle dei cantieri) con corde',can:b=>weaponsWanted()&&stockRoom('weapons')>=2&&uncommitted('planks')>=1&&S.stock.rope>=1,run:b=>{S.stock.planks--;S.stock.rope--;S.stock.weapons+=2;wt().bow+=2;}},
  surgeon:{t:10,can:b=>true,run:b=>{}},
  charcoal:{t:10,why:'Serve legno nel magazzino (almeno 3) e la carbonaia lavora solo quando il legno è abbondante (30 o più) o serve carbone alla fonderia, pece al cantiere navale o potassa al saponificio e alla vetreria; oppure il magazzino del carbone è pieno',can:b=>S.stock.wood>=3&&S.stock.charcoal<CHAR_CAP&&stockRoom('charcoal')>=2&&(S.stock.wood>=30||charcoalWanted()),run:b=>{S.stock.wood-=3;S.stock.charcoal=Math.min(CHAR_CAP,S.stock.charcoal+2);S.pitchN=(S.pitchN|0)+1;S.ashN=(S.ashN|0)+1;if(S.ashN%3===0&&S.stock.potash<POTASH_CAP&&stockRoom('potash')>=1)S.stock.potash++;if(S.pitchN%2===0&&S.stock.pitch<PITCH_CAP&&stockRoom('pitch')>=1)S.stock.pitch++;}},
  smelter:{t:11,why:'Servono ferro (minerale della miniera) e carbone (carbonaia) nel magazzino, o il magazzino delle barre è pieno',can:b=>S.stock.iron>=2&&S.stock.charcoal>=1&&S.stock.bars<BAR_CAP&&stockRoom('bars')>=2,run:b=>{S.stock.iron-=2;S.stock.charcoal--;S.stock.bars=Math.min(BAR_CAP,S.stock.bars+2);}},
  claypit:{t:8,why:"Il magazzino dell'argilla è pieno",can:b=>S.stock.clay<CLAY_CAP&&stockRoom('clay')>=3,run:b=>{S.stock.clay=Math.min(CLAY_CAP,S.stock.clay+3);}},
  brickworks:{t:10,why:'Servono argilla (cava) e combustibile (carbone, o legno in abbondanza) nel magazzino, o il magazzino dei mattoni è pieno',can:b=>S.stock.clay>=2&&(S.stock.charcoal>=1||S.stock.wood>=30)&&S.stock.bricks<BRICK_CAP&&stockRoom('bricks')>=3,run:b=>{S.stock.clay-=2;if(S.stock.charcoal>=1)S.stock.charcoal--;else S.stock.wood-=3;S.stock.bricks=Math.min(BRICK_CAP,S.stock.bricks+3);}},
  limekiln:{t:10,why:'Servono pietra in abbondanza (o un cantiere che chiede calce) e combustibile (carbone, o legno in abbondanza), o il magazzino della calce è pieno',can:b=>S.stock.stone>=3&&(S.stock.stone>=25||matWanted('lime'))&&(S.stock.charcoal>=1||S.stock.wood>=30)&&S.stock.lime<LIME_CAP&&stockRoom('lime')>=2,run:b=>{S.stock.stone-=3;if(S.stock.charcoal>=1)S.stock.charcoal--;else S.stock.wood-=3;S.stock.lime=Math.min(LIME_CAP,S.stock.lime+2);}},
  saltworks:{t:8,why:'Il magazzino del sale è pieno',can:b=>S.stock.salt<SALT_CAP&&stockRoom('salt')>=3,run:b=>{S.stock.salt=Math.min(SALT_CAP,S.stock.salt+3);}},
  butcher:{t:9,why:'Servono carne in eccedenza nei Granai (oltre alla riserva fresca) e sale, o il magazzino delle conserve è pieno',can:b=>S.stock.meat+S.stock.game>=MEAT_KEEP+2&&S.stock.salt>=1&&S.stock.cured<CURED_CAP&&stockRoom('cured')>=4,run:b=>{if(S.stock.game>=2)S.stock.game-=2;else if(S.stock.meat>=2)S.stock.meat-=2;else{S.stock.game=0;S.stock.meat=Math.max(0,S.stock.meat-1);}S.stock.salt--;S.stock.cured=Math.min(CURED_CAP,S.stock.cured+4+barrel()*2);if(hideRoom())S.stock.hides++;if(tallowRoom())S.stock.tallow++;}},
  smokehouse:{t:10,why:'Servono pesce in eccedenza nei Granai (oltre alla riserva fresca), sale e legna in abbondanza, o il magazzino delle conserve è pieno',can:b=>S.stock.fish>=FISH_KEEP+2&&S.stock.salt>=1&&S.stock.wood>=20&&S.stock.cured<CURED_CAP&&stockRoom('cured')>=4,run:b=>{S.stock.fish-=2;S.stock.salt--;S.stock.wood--;S.stock.cured=Math.min(CURED_CAP,S.stock.cured+4+barrel()*2);}},
  dairy:{t:10,why:'Servono latte (ovile con i pastori vicino) e sale, o il magazzino dei formaggi è pieno',can:b=>!!milkSrc(b)&&S.stock.salt>=1&&S.stock.cheese<CHEESE_CAP&&stockRoom('cheese')>=2,run:b=>{const o=milkSrc(b);if(o){o.milk-=2;S.stock.salt--;S.stock.cheese=Math.min(CHEESE_CAP,S.stock.cheese+2);}}},
  brewery:{t:10,why:'Servono grano in eccedenza nei Granai (oltre alla riserva del mulino) e legna in abbondanza, o il magazzino della birra è pieno',can:b=>(S.stock.grain>=GRAIN_KEEP+2&&S.stock.wood>=20&&S.stock.beer<BEER_CAP&&stockRoom('beer')>=3)||meadOk(),run:b=>{if(meadOk()&&(S.stock.mead<=S.stock.beer||!(S.stock.grain>=GRAIN_KEEP+2&&S.stock.wood>=20))){S.stock.honey-=2;S.stock.mead=Math.min(MEAD_CAP,S.stock.mead+2);return;}S.stock.grain-=2;S.stock.wood--;S.stock.beer=Math.min(BEER_CAP,S.stock.beer+3+barrel());}},
  winery:{t:10,why:'Serve uva: scegli la coltura vigna nel pannello di una fattoria (o il magazzino del vino è pieno)',can:b=>(b.inp.vine|0)>=3&&S.stock.wine<WINE_CAP&&stockRoom('wine')>=2,run:b=>{b.inp.vine-=3;S.stock.wine=Math.min(WINE_CAP,S.stock.wine+2+barrel());}},
  sawmill:{t:7,why:'Serve legno nel magazzino (o il magazzino delle assi è pieno)',whyNow:b=>plankWhy(3),can:b=>S.stock.wood>=1&&S.stock.planks<PLANK_CAP&&stockRoom('planks')>=3&&(S.stock.wood>=10||planksWanted()),run:b=>{S.stock.wood--;S.stock.planks=Math.min(PLANK_CAP,S.stock.planks+3);}},
  cooper:{t:9,why:'Servono assi (non quelle dei cantieri) e ferro (o barre), o il magazzino delle botti è pieno',can:b=>uncommitted('planks')>=2&&(S.stock.iron>=4||S.stock.bars>=1)&&S.stock.barrels<BARREL_CAP&&stockRoom('barrels')>=2,run:b=>{S.stock.planks-=2;if(S.stock.bars>=1)S.stock.bars--;else S.stock.iron--;S.stock.barrels=Math.min(BARREL_CAP,S.stock.barrels+2);}},
  wheelwright:{t:10,why:'Servono assi (non quelle dei cantieri) e ferro (o barre), o il magazzino dei carri è pieno',can:b=>uncommitted('planks')>=3&&(S.stock.iron>=4||S.stock.bars>=1)&&S.stock.carts<CART_CAP&&stockRoom('carts')>=1,run:b=>{S.stock.planks-=3;if(S.stock.bars>=1)S.stock.bars--;else S.stock.iron--;S.stock.carts=Math.min(CART_CAP,S.stock.carts+1);}},
  tannery:{t:11,why:'Servono pelli (cacciatore e macellaio), calce del calcinaio (non quella dei cantieri) e legna in abbondanza, o il magazzino del cuoio è pieno',can:b=>S.stock.hides>=2&&uncommitted('lime')>=1&&S.stock.wood>=20&&S.stock.leather<LEATHER_CAP&&stockRoom('leather')>=2,run:b=>{S.stock.hides-=2;S.stock.lime--;S.stock.wood--;S.stock.leather=Math.min(LEATHER_CAP,S.stock.leather+2);}},
  cobbler:{t:9,why:'Serve cuoio dalla conceria, o il magazzino delle scarpe è pieno',can:b=>S.stock.leather>=1&&S.stock.shoes<SHOE_CAP&&stockRoom('shoes')>=2,run:b=>{S.stock.leather--;S.stock.shoes=Math.min(SHOE_CAP,S.stock.shoes+2);}},
  bakery:{t:8,why:'Serve farina dal mulino o le scorte di pane sono piene',can:b=>S.stock.flour>=1&&b.out.bread<OUTCAP,run:b=>{S.stock.flour--;b.out.bread+=3;}},
  weaver:{t:9,why:'Serve lana (ovile con i pastori) o fibra di lino (fattoria con lino e maceratoio)',can:b=>b.out.cloth<OUTCAP&&(!!fibreSrc(b,'flaxf')||!!yarnSrc(b)||!!woolSrc(b)),run:b=>{const f=fibreSrc(b,'flaxf');if(f){f.out.flaxf--;b.out.cloth+=3;return;}const y=yarnSrc(b);if(y){y.out.yarn--;b.out.cloth+=3;return;}const o=woolSrc(b);if(o){o.buf--;b.out.cloth+=2;}}},
  retting:{t:8,why:'Servono steli di lino o canapa dalle fattorie (scegli la coltura nel pannello della fattoria) o la fibra pronta è troppa',can:b=>b.inp.flax+b.inp.hemp>=1&&b.out.flaxf+b.out.hempf<OUTCAP,run:b=>{const k=b.inp.flax>=b.inp.hemp?'flax':'hemp';b.inp[k]--;b.out[k+'f']++;}},
  spinnery:{t:7,why:'Serve lana: un ovile con i pastori nelle vicinanze, o il filo pronto è troppo',can:b=>(b.out.yarn|0)<OUTCAP&&!!woolSrc(b),run:b=>{const o=woolSrc(b);if(o){o.buf--;b.out.yarn=(b.out.yarn|0)+1;}}},
  ropewalk:{t:9,why:'Serve fibra di canapa: coltiva canapa in una fattoria e costruisci un maceratoio',can:b=>b.out.rope<OUTCAP&&!!fibreSrc(b,'hempf'),run:b=>{const o=fibreSrc(b,'hempf');if(o){o.out.hempf--;b.out.rope+=3;}}},
  tailor:{t:10,why:'Serve tessuto: costruisci un telaio del tessitore',can:b=>b.out.clothes<OUTCAP&&(!!dyedSrc(b)||!!fulledSrc(b)||!!clothSrc(b)),run:b=>{const d=dyedSrc(b);if(d){d.out.dyed--;b.out.clothes+=3;return;}const fu=fulledSrc(b);if(fu){fu.out.fulled--;b.out.clothes+=3;return;}const o=clothSrc(b);if(o){if(o.type==='mercery')o.shelf.cloth--;else o.out.cloth--;b.out.clothes+=2;}}},
  dyehouse:{t:10,why:'Servono piante tintorie (fattoria con la coltura tintorie) e tessuto dal telaio',can:b=>b.inp.dye>=1&&b.out.dyed<OUTCAP&&!!clothSrc(b),run:b=>{const o=clothSrc(b);if(o){if(o.type==='mercery')o.shelf.cloth--;else o.out.cloth--;b.inp.dye--;let n=1;if(S['stock']['alum']>=1){S['stock']['alum']--;n=2;}b.out.dyed=Math.min(OUTCAP,b.out.dyed+n);}}},
  fullery:{t:10,why:'Servono tessuto dal telaio e argilla (terra da follone) nel magazzino, o il follone è pieno',can:b=>S.stock.clay>=1&&(b.out.fulled|0)<OUTCAP&&!!clothSrc(b),run:b=>{const o=clothSrc(b);if(o){if(o.type==='mercery')o.shelf.cloth--;else o.out.cloth--;S.stock.clay--;b.out.fulled=(b.out.fulled|0)+1;}}},
  fisher:{t:7,why:'Con il ghiaccio non si pesca (o le scorte di pesce sono piene)',can:b=>!S.frozen&&b.out.fish<OUTCAP,run:b=>{b.out.fish+=FISH_CYCLE+boatBonus()+netBonus();}},
  hunter:{t:8,why:"D'inverno la selvaggina è scarsa (o le scorte di carne sono piene)",can:b=>b.out.game<OUTCAP&&(S.season!==3||Math.random()<0.5),run:b=>{b.out.game+=2;if(hideRoom())S.stock.hides++;}},
  tavern:{t:12,can:b=>true,run:b=>{}},
  hall:{t:14,can:b=>true,run:b=>{}},
  mercery:{t:10,can:b=>true,run:b=>{}}
};
// quanto serve un bene a una casa (0 = niente)
function needOfGood(h,g){
  const gd=h.goods[g];
  switch(g){
    case 'tools':return Math.max(0,2-gd);
    case 'bread':return Math.max(0,5-gd);
    case 'fish':case 'meat':case 'game':return Math.max(0,5-gd);
    case 'cloth':return h.tailor?Math.max(0,4-gd):0;
    case 'clothes':return h.level>=3&&!h.tailor?Math.max(0,2-gd):0;
  }
  return 0;
}
// v88: il Granaio ha i suoi granaiolo con la cariola. Pescato e caccia restano nella capanna (HUTCAP) finché il granaiolo non li ritira (BARROW_LOAD per viaggio)
// e li porta al granaio. Il granaiolo vende in Merceria il cibo in eccedenza: la Merceria lo paga MERC_PAY (0,75) del prezzo con cui lo rivende alla gente (FOOD_P);
// dal Granaio la gente compra solo l'eccedenza a GRAN_PRICE (0,5) del prezzo di Merceria. Senza un granaio con addetti vale la vecchia consegna diretta.
const STORE_BUILD_REST=70,BARROW_LOAD=6,HUTCAP=12,FOOD_G=['fish','meat','game'],FOOD_P={fish:4,meat:8,game:8},MERC_PAY=0.75,GRAN_PRICE=0.5,FOOD_RES=8;
function granaryOpen(){for(const b of buildings.values())if(b.type==='granary'&&b.state==='done'&&b.workers.length>0)return true;return false;}
const foodSurplus=g=>Math.floor(S.stock[g]||0)-Math.max(FOOD_RES,needAll(g));
const gPrice=g=>FOOD_P[g]*GRAN_PRICE;
function startGranary(v,b){
  let best=null,bn=1;
  for(const o of buildings.values()){
    if((o.type!=='fisher'&&o.type!=='hunter')||o.state!=='done')continue;
    const g=PROD[o.type];if(!(o.out[g]>bn)||stockRoom(g)<1||cellDist(o.cell,b.cell)>240)continue;
    best=o;bn=o.out[g];
  }
  // un viaggio di ritiro e uno di vendita in Merceria, a turno, se ci sono tutti e due
  const sell=()=>{
    if(S.coins<=0)return false;
    for(const g of FOOD_G){
      const sur=foodSurplus(g);if(sur<1)continue;
      const m=merceryFor(b.cell,g);if(!m)continue;
      const unit=FOOD_P[g]*MERC_PAY,q=Math.min(sur,BARROW_LOAD,SHELFCAP-(m.shelf[g]|0),Math.floor(S.coins/unit));
      if(q<1||!route(v,m.cell,m.id))continue;
      S.stock[g]-=q;v.cargo={g,q,m:m.id,from:b.id};v.carry=g;v.cq=q;v.state='toMSell';b.lastSell=true;return true;
    }
    return false;
  };
  const collect=()=>{if(best&&route(v,best.cell,best.id)){v.cargo={g:PROD[best.type],hut:best.id,s:b.id};v.state='toHut';b.lastSell=false;return true;}return false;};
  if(b.lastSell?(collect()||sell()):(sell()||collect()))return;
  if(collectOut(v,b))return;
  v.cargo=null;v.state='wait';v.timer=2.5;
}
function startDeliver(v,b,g){
  if(MERC.includes(g)){
    const m=merceryFor(b.cell,g);
    if(m){
      // la merce si prende prima da quella pronta nella bottega, poi dalla scorta di Magazzino/Granaio (stk = quanta viene dalla scorta)
      const avail=b.out[g]+Math.max(0,Math.floor(S.stock[g]||0));
      const q=Math.min(avail,MERC_LOT,SHELFCAP-m.shelf[g]);
      if(q>=1&&route(v,m.cell,m.id)){const fo=Math.min(q,b.out[g]);b.out[g]-=fo;S.stock[g]-=q-fo;v.cargo={g,q,h:m.id,from:b.id,stk:q-fo};v.carry=g;v.cq=q;v.state='toDeliver';return true;}
      return false;
    }
  }
  let best=null,bs=-1e9;
  for(const h of buildings.values()){
    if(h.type!=='house'||h.state!=='done'||!h.members.length)continue;
    const d=cellDist(h.cell,b.cell);if(d>BAND)continue;
    const n=needOfGood(h,g);if(n<=0)continue;
    const sc=n*3-d*0.02;if(sc>bs){bs=sc;best=h;}
  }
  if(!best)return false;
  // v36: la merce si prende prima da quella pronta nella bottega, poi dalla scorta di Magazzino/Granaio (stk = quanta viene dalla scorta)
  const avail=b.out[g]+Math.max(0,Math.floor(S.stock[g]||0));
  const q=Math.min(avail,3,Math.max(1,Math.ceil(needOfGood(best,g))));
  if(q<1||!route(v,best.cell,best.id))return false;
  const fo=Math.min(q,b.out[g]);b.out[g]-=fo;S.stock[g]-=q-fo;
  v.cargo={g,q,h:best.id,from:b.id,stk:q-fo};v.carry=g;v.cq=q;v.state='toDeliver';return true;
}
// v36: l'eccedenza di una bottega va al Magazzino o al Granaio più vicino che accetta quella merce e ha posto
const STOCKAT=6;
function startStock(v,b,g){
  const room=stockRoom(g);if(room<1)return false;
  let best=null,bd=1e9;
  for(const s of storages()){if(polMax(s,g)<=0)continue;const d=cellDist(s.cell,b.cell);if(d<bd){bd=d;best=s;}}
  if(!best)return false;
  const q=Math.min(b.out[g],4,room);
  if(q<1||!route(v,best.cell,best.id))return false;
  b.out[g]-=q;v.cargo={g,q,s:best.id,from:b.id};v.carry=g;v.cq=q;v.state='toStockG';return true;
}

// v178: l'addetto di un Magazzino/Granaio va a ritirare nelle botteghe le merci pronte (b.out) che il suo edificio accetta, e le porta in deposito
function collectOut(v,s){
  let best=null,bk=null,bn=0.999;
  for(const o of buildings.values()){
    const ks=OUTK[o.type];if(!ks||o.state!=='done'||!o.out)continue;
    for(const k of ks){const n=Math.floor(o.out[k]||0);if(n<1||polMax(s,k)<=0||stockRoom(k)<1)continue;
      const d=cellDist(o.cell,s.cell);if(d>260)continue;
      const sc=n-d*0.02;if(sc>bn){bn=sc;best=o;bk=k;}}
  }
  if(!best||!route(v,best.cell,best.id))return false;
  v.cargo={g:bk,hut:best.id,s:s.id};v.state='toHut';return true;
}
// v90: le botteghe producono solo con la materia prima che hanno davvero in dispensa (b.sup): la porta l'addetto stesso dal Magazzino (o dal centro)
// e la scorta del Magazzino scende al ritiro. ALT = alternative di consumo di un ciclo (la prima soddisfatta vince).
const SUPALT={
  carpenter:[{wood:1}],smithy:[{bars:1},{iron:2},{iron:1}],charcoal:[{wood:3}],smelter:[{iron:2,charcoal:1}],
  brickworks:[{clay:2,charcoal:1},{clay:2,wood:3}],potter:[{clay:2,charcoal:1},{clay:2,wood:3}],distillery:[{wine:3,charcoal:1},{wine:3,wood:3}],farrier:[{bars:1,charcoal:1}],bellfoundry:[{bars:4,charcoal:2}],mint:[{bars:1,charcoal:1}],tilemaker:[{clay:2,charcoal:1},{clay:2,wood:3}],alumworks:[{stone:3,charcoal:1},{stone:3,wood:3}],dyehouse:[{}],glassworks:[{stone:2,potash:1,charcoal:1},{stone:2,potash:1,wood:3}],limekiln:[{stone:3,charcoal:1},{stone:3,wood:3}],
  butcher:[{meat:2,salt:1}],smokehouse:[{fish:2,salt:1,wood:1}],dairy:[{salt:1}],brewery:[{grain:2,wood:1}],
  bakery:[{flour:1}],tannery:[{hides:2,lime:1,wood:1}],cobbler:[{leather:1}],
  sawmill:[{wood:1}],chandler:[{wax:1}],bowyer:[{planks:1,rope:1}],cooper:[{planks:2,bars:1},{planks:2,iron:1}],wheelwright:[{planks:3,bars:1},{planks:3,iron:1}],
  shipyard:[{planks:3,rope:1,pitch:1},{planks:6,rope:2,pitch:2,bars:1}],armory:[{bars:1,charcoal:1,leather:1},{planks:1,bars:1},{planks:1,iron:2},{bars:ARMOR_BARS,leather:ARMOR_LEATHER}]
};
// ogni altra bottega nuova che consuma scorte (S.stock.x-- / -=n nel suo run) riceve la dispensa in automatico: un'unica alternativa con tutto ciò che consuma
for(const t in WS){if(SUPALT[t])continue;const o={};String(WS[t].run).replace(/S\.stock\.(\w+)(?:--|\s*-=\s*(\d+))/g,(m,k,n)=>{o[k]=Math.max(o[k]||0,n?+n:1);return m;});if(Object.keys(o).length)SUPALT[t]=[o];}
let SUPRUN=false; // durante il ciclo la scorta vista è la dispensa: niente sottrazione dei cantieri
const SUPBATCH=4,SUPMAX=12;
const supKeys=type=>{const a=SUPALT[type];if(!a)return null;const r=new Set();for(const o of a)for(const k in o)r.add(k);return [...r];};
const supOK=b=>{const a=SUPALT[b.type];if(!a)return true;const p=b.sup||{};return a.some(o=>{for(const k in o)if((p[k]||0)<o[k])return false;return true;});};
// v178: OUTK = merci che la bottega produce e tiene nel PROPRIO deposito (b.out) finché un addetto del Magazzino/Granaio le ritira
const OUTK={};
for(const t in WS){const o=new Set(),ins=new Set(supKeys(t)||[]),pk=PROD[t];
  String(WS[t].run).replace(/S\.stock\.(\w+)\s*(?:=(?!=)|\+=|\+\+)/g,(m,k)=>{if(ALLKEYS.includes(k)&&!ins.has(k)&&k!==pk)o.add(k);return m;});
  if(o.size)OUTK[t]=[...o];}
// v178: i valori PROPRI della bottega (dispensa di materie prime e deposito dei prodotti), non quelli del Magazzino della città
function workshopInfo(b){
  const sup={},out={};
  for(const k of supKeys(b.type)||[])sup[k]=Math.floor((b.sup&&b.sup[k])||0);
  for(const k of OUTK[b.type]||[])out[k]=Math.floor((b.out&&b.out[k])||0);
  const g=PROD[b.type];if(g&&b.out)out[g]=Math.floor(b.out[g]||0);
  return {sup,out,cap:OUTCAP};
}
const ownOut=b=>b.out||(b.out={});
const withView=(b,f,mode)=>{ // mode 'all': scorta vista = magazzino + dispensa (+ merci già pronte in bottega); 'sup': solo dispensa e deposito della bottega
  const ks=supKeys(b.type)||[],oks=OUTK[b.type]||[];if(!ks.length&&!oks.length)return f();
  const real={},p=b.sup||(b.sup={}),ro={},ob=oks.length?ownOut(b):null;
  for(const k of ks){real[k]=S.stock[k]||0;S.stock[k]=mode==='sup'?(p[k]||0):real[k]+(p[k]||0);}
  for(const k of oks){ro[k]=S.stock[k]||0;const own=ob[k]||0;S.stock[k]=mode==='sup'?own:ro[k]+own;}
  const prevRun=SUPRUN,prevV=VIEWB;SUPRUN=(mode==='sup');VIEWB=oks.length?b:null;
  let r;try{r=f();}finally{SUPRUN=prevRun;VIEWB=prevV;
    for(const k of ks){
      if(mode==='sup'){const left=S.stock[k];if(left>=0)p[k]=left;else{p[k]=0;real[k]=Math.max(0,real[k]+left);} S.stock[k]=real[k];}
      else{const used=(real[k]+(p[k]||0))-S.stock[k];/* consumo in 'all' non previsto: lo si toglie dalla scorta vera */S.stock[k]=real[k];if(used>0)S.stock[k]=Math.max(0,real[k]-used);}
    }
    for(const k of oks){if(mode==='sup')ob[k]=Math.max(0,Math.min(OUTCAP,S.stock[k]));S.stock[k]=ro[k];}
  }
  return r;
};
const canWS=b=>{const sp=WS[b.type];return withView(b,()=>sp.can(b),'all');};
// quale alternativa si può portare dal magazzino: la prima per cui la scorta vera basta almeno a un ciclo
function supPlan(b){
  let a=SUPALT[b.type];if(!a)return null;
  if(b.type==='armory'&&armorCan())a=[a[a.length-1]].concat(a.slice(0,-1)); // v135: se serve un'armatura si porta prima il necessario per quella
  for(const o of a){let ok=true;for(const k in o)if(Math.floor(S.stock[k]||0)<o[k]){ok=false;break;}
    if(!ok)continue;
    const want={};for(const k in o){const have=(b.sup&&b.sup[k])||0;want[k]=Math.min(SUPMAX,Math.min(Math.floor(S.stock[k]||0),o[k]*SUPBATCH)-Math.min(have,o[k]*SUPBATCH));if(want[k]<=0)delete want[k];}
    if(!Object.keys(want).length){for(const k in o)want[k]=Math.min(Math.floor(S.stock[k]||0),o[k]);}
    return want;}
  return null;
}
function startSupply(v,b){
  const want=supPlan(b);if(!want){b.why='Il magazzino non ha la materia prima da portare alla bottega';return false;}
  const st=nearestStore(v.cell);if(!st)return false;
  if(!route(v,st.cell,st.id))return false;
  v.cargo={sup:want,w:b.id};v.state='toSupS';return true;
}
function startShop(v,b){
  const sp=WS[b.type],g=PROD[b.type];
  v.carry=null;
  const hut=(b.type==='fisher'||b.type==='hunter')&&granaryOpen(); // v86: la capanna tiene il prodotto, lo ritira il granaiolo
  if(!hut&&g&&b.out[g]+S.stock[g]>=2&&startDeliver(v,b,g))return;
  if(!hut&&g&&b.out[g]>=STOCKAT&&startStock(v,b,g))return;
  if(!canWS(b)||(hut&&b.out[g]>=HUTCAP)){
    b.why=hut&&b.out[g]>=HUTCAP?'La capanna è piena: aspetta il granaiolo':((sp.whyNow&&withView(b,()=>sp.whyNow(b),'all'))||sp.why||''); // v172.5: motivo preciso se la bottega lo sa dire
    if(!hut&&g&&b.out[g]+S.stock[g]>=1&&startDeliver(v,b,g))return;
    helpMode(v);return;
  }
  b.why='';
  if(SUPALT[b.type]&&!supOK(b)){if(startSupply(v,b))return;helpMode(v);return;}
  // v66.1: il pescatore pesca sulla riva vicino alla capanna (cella ricordata in b.shore); se non c'è una riva raggiungibile resta in bottega come prima
  // v74: il cacciatore fa lo stesso nel bosco: va in un albero del folto vicino alla capanna (b.shore, rifatto se l'albero viene tagliato) e caccia là fuori
  if(b.type==='fisher'||b.type==='hunter'){
    const hunt=b.type==='hunter',spotOK=i=>i>=0&&(!hunt||tree[i]);
    if(!spotOK(b.shore)&&S.t>=(b.shoreTry||0)){b.shore=hunt?treeTarget(b.cell,40,true):shoreTarget(b.cell,40);if(b.shore<0)b.shoreTry=S.t+40;}
    if(spotOK(b.shore)){
      if(v.cell===b.shore){v.inside=false;v.moving=false;v.state='shop';v.timer=sp.t*weirMul(b);return;}
      if(route(v,b.shore,0)){v.state='toShore';return;}
      b.shore=-1;b.shoreTry=S.t+20;
    }
  }
  if(route(v,b.cell,b.id))v.state='toShop';else{v.state='wait';v.timer=3;}
}
function endShop(v){
  const b=v.job&&buildings.get(v.job),sp=b&&WS[b.type];
  v.inside=false;v.state='idle';
  if(!sp||b.state!=='done')return;
  if(canWS(b)&&supOK(b)){withView(b,()=>sp.run(b),'sup');S.made[b.type]=(S.made[b.type]||0)+1;if(b.out)for(const k in b.out)b.out[k]=Math.min(OUTCAP,b.out[k]);}
}
// taverna e sala delle feste: chi vive vicino a un edificio con addetti è più contento
// v100: svaghi senza addetti (free): ogni tipo conta una volta sola per casa, il più vicino basta
const FUN={tavern:{r:36,joy:4},hall:{r:45,joy:6},swing:{r:30,joy:2,free:1},washhouse:{r:30,joy:2,free:1},games:{r:42,joy:3,free:1},carousel:{r:54,joy:5,free:1}},DRINK_JOY=2;
function funOf(h){
  let f=0,seen=null;
  for(const b of buildings.values()){const q=FUN[b.type];if(!q||b.state!=='done')continue;
    if(q.free){if(seen&&seen[b.type])continue;if(cellDist(h.cell,b.cell)<=q.r){(seen||(seen={}))[b.type]=1;f+=q.joy;}continue;}
    if(!b.workers.length)continue;if(cellDist(h.cell,b.cell)<=q.r)f+=q.joy+(b.type==='tavern'&&(b.drink||0)>S.t?DRINK_JOY:0);}
  return f;
}
// ---- v37: festa di paese ----
// Si indice cliccando sulla piazza. Per FEST.prep secondi (6 giorni di gioco = una stagione: "un paio di settimane" con la settimana di gioco di 3 giorni) il paese
// raccoglie legno (dal magazzino) e cibo (dalle case che ne hanno in più di KEEP). Poi la festa dura dal dopopranzo alla notte: gli abitanti si radunano attorno
// alla piazza e chi abita entro FEST.r celle è più contento (FEST.joy durante la festa, FEST.glow per FEST.glowT dopo), in proporzione ai preparativi (q = 0..1).
const FEST={prep:6*DAY,need:{wood:8,food:16},joy:12,glow:8,glowT:2*DAY,cool:SEASON_DAYS*2*DAY,r:45,minPop:6,maxExt:3,from:TL.lunch1};
let festSeq=0;
const festQ=f=>(Math.min(1,f.have.wood/FEST.need.wood)+Math.min(1,f.have.food/FEST.need.food))/2;
const festHost=b=>b.type==='plaza'||b.type==='keep'; // v207: la festa si può fare in piazza o nel cortile del castello (Mastio con cinta chiusa)
function festSync(){
  const a=[];
  for(const b of buildings.values()){const f=b.fest;if(!festHost(b)||b.state!=='done'||!f||!f.st)continue;
    const on=f.st==='on';if(on||(f.st==='cool'&&S.t<f.glowT))a.push({cell:b.cell,q:f.q,on,r:b.type==='keep'?CASTLE_LV[keepLv(b)].festR:FEST.r,m:b.type==='keep'?1.25:1});}
  S.festA=a;
}
function festJoy(h){
  const a=S.festA;if(!a||!a.length)return 0;let s=0;
  for(const q of a){if(cellDist(h.cell,q.cell)>(q.r||FEST.r))continue;const j=(q.on?FEST.joy:FEST.glow)*q.q*(q.m||1);if(j>s)s=j;}
  return s;
}
function callFest(id){
  const b=buildings.get(id);
  if(!b||!festHost(b)||b.state!=='done')return {ok:false,msg:'La festa si indice dalla piazza o dal Mastio.'};
  if(b.type==='keep'&&!(castleOn()&&S.castle.keep===b.id))return {ok:false,msg:'La festa del castello si fa nel cortile: prima chiudi la cinta.'};
  const f=b.fest;
  if(f&&(f.st==='prep'||f.st==='ready'||f.st==='on'))return {ok:false,msg:'La festa è già in programma.'};
  if(f&&f.st==='cool'&&S.t<f.coolT)return {ok:false,msg:"Il paese ha appena festeggiato: potrai indire un'altra festa tra "+Math.ceil((f.coolT-S.t)/DAY)+' giorni.'};
  if(villagers.length<FEST.minPop)return {ok:false,msg:'Servono almeno '+FEST.minPop+' abitanti per fare festa.'};
  b.fest={st:'prep',seq:++festSeq,t0:S.t,due:S.t+FEST.prep,have:{wood:0,food:0},ext:0,q:0,att:0,warned:false};
  hooks.toast(b.type==='keep'?'La festa del castello è indetta: tra '+Math.round(FEST.prep/DAY)+' giorni si farà nel cortile, aperto a tutti. Intanto il paese raccoglie legno e cibo.':'La festa di paese è indetta: tra '+Math.round(FEST.prep/DAY)+' giorni si farà in piazza. Intanto il paese raccoglie legno e cibo.');
  return {ok:true,b};
}
function cancelFest(id){
  const b=buildings.get(id),f=b&&b.fest;
  if(!f||(f.st!=='prep'&&f.st!=='ready'))return false;
  S.stock.wood+=f.have.wood;b.fest={st:''};festSync();return true;
}
// prende 1 pezzo di cibo da una casa che ne ha più di KEEP (la scorta di famiglia resta)
function festTakeFood(){
  // v53: il cibo della festa viene dalle scorte dei Granai (pane, pesce, carne), non dalle case
  let best=null,bq=0;
  for(const k of ['bread','fish','meat','game','cured','cheese'])if(Math.floor(S.stock[k]||0)>bq){bq=Math.floor(S.stock[k]);best=k;}
  if(!best)return false;S.stock[best]--;return true;
}
function festTick(){
  for(const b of buildings.values()){
    const f=b.fest;if(!festHost(b)||!f||!f.st||b.state!=='done')continue;
    if(f.st==='prep'){
      const k=f.ext>0?1:Math.min(1,((S.t-f.t0)/(f.due-f.t0))/0.9);
      const tw=Math.ceil(FEST.need.wood*k),tf=Math.ceil(FEST.need.food*k);
      let g=0;while(f.have.wood<tw&&g++<4&&uncommitted('wood')>=1&&S.stock.wood>=1){S.stock.wood--;f.have.wood++;}
      g=0;while(f.have.food<tf&&g++<4&&festTakeFood())f.have.food++;
      if(S.t>=f.due){
        if(festQ(f)<0.5&&f.ext<FEST.maxExt){
          f.ext++;f.due=S.t+DAY;
          if(!f.warned){f.warned=true;hooks.toast('I preparativi della festa sono in ritardo: mancano legno o cibo. La festa slitta di qualche giorno.');}
        }else f.st='ready';
      }
    }
    if(f.st==='ready'&&((S.ph==='work'&&S.f>=FEST.from)||S.ph==='evening')){
      f.st='on';f.q=festQ(f);f.att=0;festAle();festFair();
      hooks.toast(f.q>=0.9?'Comincia la festa di paese! La piazza è addobbata e tutti si radunano.':'Comincia la festa di paese, ma i preparativi sono stati scarsi: sarà una festa modesta.','good');
    }else if(f.st==='on'&&S.ph==='night'){
      f.st='cool';f.glowT=S.t+FEST.glowT;f.coolT=S.t+FEST.cool;S.fests=(S.fests|0)+1;
      hooks.toast('La festa è finita: '+f.att+' abitanti hanno partecipato. Il paese resterà di buon umore per qualche giorno.','good');
    }else if(f.st==='cool'&&S.t>=f.coolT)f.st='';
  }
  festSync();
}
// celle libere attorno alla piazza dove si radunano gli abitanti
// v207: un posto libero nel cortile (dentro la cinta chiusa) vicino al Mastio
function courtSpot(b){
  for(let t=0;t<30;t++){const x=b.x-10+((Math.random()*(b.w+20))|0),y=b.y-10+((Math.random()*(b.h+20))|0);
    if(x<0||y<0||x>=N||y>=N)continue;const i=y*N+x;
    if(inCastle[i]&&!occ[i]&&!water[i]&&!tree[i]&&!rock[i]&&!ore[i]&&!field[i]&&!sap[i])return i;}
  return -1;
}
function festSpot(b){
  if(b.type==='keep')return courtSpot(b);
  for(let k=0;k<10;k++){
    const x=b.x-2+((Math.random()*(b.w+4))|0),y=b.y-2+((Math.random()*(b.h+4))|0);
    if(x<0||y<0||x>=N||y>=N||(x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h))continue;
    const i=y*N+x;if(!occ[i]&&!water[i]&&!tree[i]&&!rock[i]&&!ore[i]&&!field[i]&&!sap[i])return i;
  }
  return -1;
}
function goFest(v){
  let best=null,bd=130;
  for(const b of buildings.values()){const f=b.fest;if(!festHost(b)||!f||f.st!=='on'||v.festSeq===f.seq)continue;const d=cellDist(v.cell,b.cell);if(d<bd){bd=d;best=b;}}
  if(!best)return false;
  const c=festSpot(best);
  if(c<0||!route(v,c,0)){v.festCool=S.t+8;return false;}
  v.festB=best.id;v.state='toFest';return true;
}
function startWork(v){
  const b=buildings.get(v.job);
  if(!b||b.state!=='done'){v.job=null;return;}
  if(b.type==='mason'){b.why='';helpMode(v);return;}
  if(b.type==='taxoffice'){startCollect(v,b);return;}
  if(WS[b.type]){startShop(v,b);return;}
  if(b.type==='granary'){startGranary(v,b);return;}
  if(b.type==='store'){const rested=S.ph!=='night'&&S.ph!=='evening'&&v.n.rest>=STORE_BUILD_REST; // v178: i magazzinieri costruiscono e trasportano ai cantieri solo se riposati e non di notte
    if(rested){if(findBuild(v,true))return;if(findHaul(v))return;if(findBuild(v))return;}if(tryCollect(v))return;if(!(b.center&&hasMagazzino())&&collectOut(v,b))return;if(!b.center&&startTransfer(v,b))return;v.state='wait';v.timer=2.5;return;}
  if(b.type==='school'||b.type==='infirmary'||b.type==='herbalist'||CLERIC_BLD[b.type]){
    if(v.cell===b.entrance){v.state='wait';v.timer=3;}else if(route(v,b.cell,b.id))v.state='toWork';else{v.state='wait';v.timer=3;}
    return;
  }
  if(b.type==='mill'){
    if(S.stock.grain>=2&&S.stock.flour<=capFlour()-2){
      if(v.cell===b.cell){v.inside=true;v.state='mill';v.timer=6;}
      else if(route(v,b.cell,b.id))v.state='toMill';else{v.state='wait';v.timer=3;}
    }else{v.state='wait';v.timer=3;}
    return;
  }
  if(v.carry){
    if(b.type==='farm'){
      const h=buildings.get(v.home),gr=nearestOf('granary',v.cell,180);
      if(h&&h.goods.grain>=5&&gr&&S.stock.grain<capGrain()&&route(v,gr.cell,gr.id)){v.state='toGranary';return;}
      if(h&&route(v,h.cell,h.id)){v.state='toHomeF';return;}
    }else if(route(v,b.cell,b.id)){v.state='toWork';return;}
    v.carry=null;v.state='wait';v.timer=3;return;
  }
  if(b.type==='inn'){
    if(b.pantry<14){const sp=supplyHouse(v);if(sp){v.sup=sp;v.state='toSupply';return;}}
    helpMode(v);return;
  }
  if(blocked(b)){b.why='Scorte piene: gli addetti aiutano gli altri';helpMode(v);return;}
  b.why='';
  if(b.type==='farm'&&FARM_SF[S.season|0]<=0){b.why="Inverno: i campi riposano, d'inverno non si produce";v.state='wait';v.timer=4;return;}
  if(b.type==='sheepfold'){
    if(!b.fields.length){b.why='Nessun pascolo libero dentro il recinto: allarga la zona Pascolo intorno all\'ovile';v.state='wait';v.timer=3;return;}
    if(Math.random()<0.2){v.state='wait';v.timer=3;return;}
    const c=b.fields[(Math.random()*b.fields.length)|0];
    if(!route(v,c,0)){v.state='wait';v.timer=3;return;}
    v.target=c;v.state='toGraze';return;
  }
  if(b.type==='farm'){
    let best=-1,bd=1e9;const bx=b.cell%N,by=(b.cell/N)|0;
    for(const i of b.fields){if(field[i]!==b.id||fieldCrop(b,i)==='fallow')continue;const d=(i%N-bx)**2+((i/N|0)-by)**2+Math.random()*3;if(d<bd){bd=d;best=i;}}
    if(best<0){b.why='Tutti i campi sono a maggese: nessun lavoro da fare';v.state='wait';v.timer=4;return;}
    if(!route(v,best,0)){v.state='wait';v.timer=3;return;}
    v.target=best;v.state='toField';return;
  }
  if(b.type==='forester'){
    const tg=plantTarget(b);
    if(tg<0){helpMode(v);return;}
    if(!route(v,tg,0)){v.state='wait';v.timer=3;return;}
    v.target=tg;plantResv.add(tg);v.state='toPlant';return;
  }
  const isW=b.type==='wood';
  const target=findResource(isW?tree:b.type==='mine'?ore:rock,b,39,v);
  if(target<0){b.why=isW?'Nessun albero nella zona di lavoro':b.type==='mine'?'Nessun filone di ferro nella zona di lavoro':'Nessuna roccia nella zona di lavoro';v.state='wait';v.timer=3;return;}
  v.target=target;if(isW)resv.set(target,v.id);
  if(!route(v,target,0)){b.why='La risorsa più vicina non è raggiungibile (acqua o ostacoli)';if(isW)resv.delete(target);v.state='wait';v.timer=3;return;}
  v.state=isW?'toTree':'toRock';
}
function supplyHouse(v){
  let best=null,bs=0,btp=null;
  for(const h of buildings.values()){
    if(h.type!=='house'||h.state!=='done')continue;
    if(Math.hypot(h.cell%N-v.cell%N,(h.cell/N|0)-(v.cell/N|0))>135)continue;
    for(const tp of TYPES){const sur=h.goods[tp]-KEEP-1;if(sur>bs){bs=sur;best=h;btp=tp;}}
  }
  if(!best||!route(v,best.cell,best.id))return null;
  return {h:best.id,tp:btp,q:Math.min(3,bs)};
}
function inHouse(h,cell){const x=cell%N,y=(cell/N)|0;return x>=h.hx&&x<h.hx+h.hw&&y>=h.hy&&y<h.hy+h.hh;}
function startGarden(v){
  const h=buildings.get(v.home);if(!h||h.state!=='done')return;
  const tgt=inHouse(h,v.cell)?h.gc:h.cell;
  if(route(v,tgt,h.id))v.state='toGarden';
}
// ---- commissioni delle famiglie: legna, caccia, pesca, ferro, farina ----
function shoreTarget(cell,maxd){
  const cx=cell%N,cy=(cell/N)|0;let best=-1,bd=maxd*maxd;
  for(let y=Math.max(1,cy-maxd);y<=Math.min(N-2,cy+maxd);y++)for(let x=Math.max(1,cx-maxd);x<=Math.min(N-2,cx+maxd);x++){
    const i=y*N+x;if(water[i]||occ[i]||tree[i]||rock[i]||ore[i])continue;
    let adj=false;for(let k=0;k<4;k++)if(water[(y+DY[k])*N+x+DX[k]]===1){adj=true;break;}
    if(!adj)continue;const d=(x-cx)**2+(y-cy)**2;if(d<bd){bd=d;best=i;}
  }
  return best;
}
function treeTarget(cell,maxd,deep){
  const cx=cell%N,cy=(cell/N)|0;let best=-1,bd=maxd*maxd;
  for(let y=Math.max(0,cy-maxd);y<=Math.min(N-1,cy+maxd);y++)for(let x=Math.max(0,cx-maxd);x<=Math.min(N-1,cx+maxd);x++){
    const i=y*N+x;if(!tree[i])continue;
    if(deep&&countNear(tree,x,y,4)<5)continue;
    const d=(x-cx)**2+(y-cy)**2+hash(x,y)*45;if(d<bd){bd=d;best=i;}
  }
  return best;
}
const NOISY={wood:1,quarry:1,mine:1};
function quietSpot(x,y,r){for(const b of buildings.values())if(NOISY[b.type]&&Math.hypot(b.x-x,b.y-y)<=r)return false;return true;}
function huntOK(x,y){return countNear(tree,x,y,15)>=16&&quietSpot(x,y,36);}
function woodOK(x,y){return countNear(tree,x,y,15)>=8;}
function fishOK(x,y){return countNear(water,x,y,18,1)>=27;}
function startErrand(v,h){
  let kind=null,tgt=-1,tocc=0,src=0,mg=null;
  if(h.craft&&h.goods.iron<1&&S.stock.iron>0){const st=nearestStore(v.cell);if(st){kind='iron';tgt=st.cell;tocc=st.id;}}
  if(!kind&&h.dens){ // v61: senza orto la famiglia fa la spesa al magazzino (cibo vario e legna)
    const fc=TYPES.reduce((a,t2)=>a+h.goods[t2],0);
    if(fc<5&&TYPES.some(t2=>S.stock[t2]>=1)){const st=nearestStore(v.cell);if(st){kind='food';tgt=st.cell;tocc=st.id;}}
    else if(h.goods.firewood<fuelNeed()&&S.stock.wood>=30){const st=nearestStore(v.cell);if(st){kind='fuel';tgt=st.cell;tocc=st.id;}}
  }
  if(!kind&&h.bake&&h.goods.flour<1&&S.stock.flour>0){const m=nearestOf('mill',v.cell,240);if(m){kind='flour';tgt=m.cell;tocc=m.id;}}
  if(!kind&&h.weave&&h.goods.wool<1){let ov=null;for(const o of buildings.values())if(o.type==='sheepfold'&&o.state==='done'&&o.buf>=1&&(!ov||o.buf>ov.buf))ov=o;if(ov){kind='wool';tgt=ov.cell;tocc=ov.id;src=ov.id;}}
  if(!kind&&h.tailor&&h.goods.cloth<1){for(const o of buildings.values())if(o.type==='house'&&o!==h&&o.state==='done'&&o.weave&&o.goods.cloth>=2&&Math.hypot(o.cell%N-h.cell%N,(o.cell/N|0)-(h.cell/N|0))<135){kind='cloth';tgt=o.cell;tocc=o.id;src=o.id;break;}}
  if(!kind){const mc=merceryErrand(h);if(mc){kind='merc';tgt=mc.b.cell;tocc=mc.b.id;src=mc.b.id;mg=mc.g;}}
  if(!kind){const fb=foodBuy(h);if(fb){kind='fbuy';tgt=fb.b.cell;tocc=fb.b.id;src=fb.b.id;mg=fb.g;}}
  if(!kind){const ms=merceryBuyer(h);if(ms){kind='msell';tgt=ms.b.cell;tocc=ms.b.id;src=ms.b.id;mg=ms.g;}}
  // v42.1: il giardino della legna non produce da solo: chi se ne occupa (v.duty) va a raccogliere la legna nel bosco, prima nel folto, poi anche un albero isolato; porta a casa un fascio da 3
  // l'albero scelto è sempre lo stesso per la casa: lo si ricorda (finché esiste) e, se non c'è un bosco raggiungibile, si riprova solo dopo 40 s (la ricerca è costosa)
  if(!kind&&h.crop==='wood'&&v.duty&&h.goods.firewood<gardenCap('wood')-2&&S.t>=(h.woodTry||0)){
    if(!(h.woodSpot>=0&&tree[h.woodSpot])){h.woodSpot=treeTarget(h.cell,64,true);if(h.woodSpot<0)h.woodSpot=treeTarget(h.cell,64,false);if(h.woodSpot<0)h.woodTry=S.t+40;}
    if(h.woodSpot>=0){tgt=h.woodSpot;kind='wood';}
  }
  if(!kind&&Math.random()<0.3){
    // v71: tutte le case vicine a un lago o a un fiume pescano (anche le vecchie con side diverso); chi ha anche un bosco tranquillo alterna con la caccia
    const wantFish=h.goods.fish<8&&!S.frozen&&fishOK(h.hx,h.hy),wantHunt=h.side==='hunt'&&h.goods.game<8&&huntOK(h.hx,h.hy);
    if(wantFish&&(!wantHunt||Math.random()<0.5)){tgt=shoreTarget(h.cell,66);if(tgt>=0)kind='fish';}
    if(!kind&&wantHunt){tgt=treeTarget(h.cell,48,true);if(tgt>=0)kind='hunt';}
  }
  // v96: in estate e in autunno le famiglie con un giardino vanno a raccogliere le bacche nel sottobosco: finiscono negli ortaggi di casa
  if(!kind&&!h.dens&&berriesRipe()&&!S.frozen&&h.goods.berries<8&&S.t>=(h.berryTry||0)&&Math.random()<(h.side==='berry'?0.8:0.45)){
    tgt=berrySpot(h.cell,36);if(tgt>=0)kind='berry';else h.berryTry=S.t+30;
  }
  if(!kind)return false;
  if(!route(v,tgt,tocc)){if(kind==='wood'){h.woodSpot=-1;h.woodTry=S.t+20;}if(kind==='berry')h.berryTry=S.t+20;return false;}
  v.err={kind,q:0,src,g:mg,cell:kind==='berry'?tgt:-1};v.state='toErr';
  if(kind==='berry')tell('berry','Estate e autunno: le famiglie raccolgono le bacche del sottobosco (cespugli con frutti rossi e more sotto gli alberi). Sono un cibo a parte (bacche) nella dispensa di casa e il cespuglio ricresce dopo due giorni.');
  return true;
}
// ---- vita quotidiana ----
function eatOne(b,v){
  let pick=null,old=1e9;
  for(const tp of TYPES)if(b.goods[tp]>0&&b.ate[tp]<old){old=b.ate[tp];pick=tp;}
  if(pick){if(!(v&&v.schooled&&Math.random()<EDU_SAVE))b.goods[pick]--;b.ate[pick]=S.t;b.hungry=Math.max(0,b.hungry-15);return true;}
  // v70: senza cibo fresco la famiglia attinge alle conserve dei Granai (salumi, pesce affumicato, formaggio): consumo astratto, uno per volta
  for(const k of ['sweets','fruit','preserves','butter','cured','cheese','honey','aged'])if(S.stock[k]>=1){S.stock[k]--;b.ate[k==='cured'?'meat':'eggs']=S.t;b.hungry=Math.max(0,b.hungry-(k==='aged'?AGED_FOOD:k==='sweets'?SWEET_FOOD:15));S.eatenCured=(S.eatenCured|0)+1;return true;}
  b.hungry=Math.min(300,b.hungry+10); // senza cibo ci riprova più tardi
  return false;
}
function goHome(v,kind){
  const h=buildings.get(v.home);if(!h||h.state!=='done')return false;
  v.next=kind;
  if(inHouse(h,v.cell)){arriveHome(v,h);return true;}
  if(!route(v,h.cell,h.id))return false;
  v.state='toHomeLife';return true;
}
function arriveHome(v,h){
  v.inside=true;v.carry=null;v.path=[];v.moving=false;
  if(v.next==='eat'){const ok=eatOne(h,v);v.n.food=ok?100:Math.max(v.n.food,45);v.state='eat';v.timer=5;}
  else v.state='sleep';
}
function goTo(v,type,h,state){
  const t=nearestOf(type,h.cell,105);if(!t)return false;
  if(!route(v,t.cell,t.id))return false;v.state=state;return true;
}
function goHomeAfter(v){
  const h=buildings.get(v.home);v.next='sleep';
  if(h&&route(v,h.cell,h.id))v.state='toHomeLife';else{v.carry=null;v.state='idle';}
}
// lezioni: al mattino; con la scuola obbligatoria anche al pomeriggio
const inClass=()=>S.ph==='work'&&(S.f<TL.lunch0||(S.edicts.schoolMandatory&&S.f<DUSK));
// v65: iscrizione. Dai 6 anni un bambino prende un posto (SCHOOL_CAP per scuola) nella scuola più vicina con maestro e lo tiene fino ai 14 anni;
// chi non trova posto non studia (serve un'altra scuola). Va a lezione solo nella scuola dove è iscritto.
// v108: scuola nel portico. Col progetto «Scuola nel portico» (ramo Chiesa e Curia) un edificio sacro servito da un religioso istruito accoglie un po' di bambini, come una piccola scuola.
const PORTICO_CAP={church:4,parish:6,abbey:8,cathedral:10};
const isSchoolB=b=>!!b&&b.state==='done'&&(b.type==='school'||(!!PORTICO_CAP[b.type]&&owns('c_portico')));
const schoolCapOf=b=>b.type==='school'?SCHOOL_CAP:(PORTICO_CAP[b.type]||0);
function schoolFor(v){const b=v.seat&&buildings.get(v.seat);return isSchoolB(b)&&b.workers.length?b:null;}
function enrolPass(){
  const open=[];for(const b of buildings.values())if(isSchoolB(b)){b.enr=0;open.push(b);}
  for(const v of villagers){
    if(v.seat){const b=buildings.get(v.seat);if(!v.child||!isSchoolB(b))v.seat=null;else b.enr++;}
  }
  if(!open.length)return;
  for(const v of villagers){
    if(!v.child||v.age<6||v.seat)continue;
    let best=null,bd=1e9;
    for(const b of open){if(!b.workers.length||b.enr>=schoolCapOf(b))continue;const d=Math.hypot(b.cell%N-v.cell%N,(b.cell/N|0)-(v.cell/N|0));if(d<bd){bd=d;best=b;}}
    if(best){v.seat=best.id;best.enr++;logV(v,'Si iscrive alla scuola.');}
  }
}
function decide(v){
  const h=v.home&&buildings.get(v.home);
  // i malati restano a letto: mangiano e dormono a casa
  if(v.ill){
    if(h&&h.state==='done'&&goHome(v,v.n.food<NEED_LOW?'eat':'sleep'))return;
    v.state='wait';v.timer=3;return;
  }
  // v37: durante la festa di paese tutti vanno in piazza (una volta a festa)
  if(S.ph!=='night'&&(v.festCool||0)<=S.t&&S.festA&&S.festA.some(q=>q.on)&&goFest(v))return;
  // v58: i bisogni (acqua, cibo, riposo, chiesa, compagnia) guidano la giornata; il più basso sotto il 20% passa avanti a tutto
  const nk=pickNeed(v);
  if(nk&&doNeed(v,nk,h))return;
  if(v.child){
    if(v.cool<=0){v.cool=1.5+Math.random()*2;
      const sc=schoolFor(v);
      if(sc&&v.age>=6&&inClass()&&!v.sd&&route(v,sc.cell,sc.id)){v.sch=sc.id;sc.pupils=(sc.pupils|0)+1;v.state='toSchool';return;}
      if(v.home&&Math.random()<0.5&&!(S.edicts.schoolMandatory&&v.age>=6&&sc))startGarden(v);
    }
    return;
  }
  if(goLoot(v))return;
  if(v.job){startWork(v);return;}
  if(v.cool<=0){
    v.cool=1+Math.random()*1.2;
    if(!v.duty&&(findBuild(v,true)||findHaul(v)||findBuild(v)))return;
    if(h&&h.state==='done'&&startErrand(v,h))return;
    if(v.home&&Math.random()<(v.duty?0.85:0.35))startGarden(v);
  }
}
function onArrive(v){
  switch(v.state){
    case 'toCenterT':{const b=v.job&&buildings.get(v.job);v.carry=v.xr;if(b&&route(v,b.cell,b.id))v.state='toWhT';else{S.xf[v.xr]=Math.max(0,S.xf[v.xr]-1);v.xr=null;v.carry=null;v.state='idle';}break;}
    case 'toWhT':{if(v.xr){S.xf[v.xr]=Math.max(0,S.xf[v.xr]-1);S.wh[v.xr]=Math.min(S.stock[v.xr],S.wh[v.xr]+1);}v.xr=null;v.carry=null;v.state='idle';break;}
    case 'toSchool':v.inside=true;v.state='learn';break;
    case 'toTree':v.state='chop';v.timer=2.4;break;
    case 'toRock':v.state='mine';v.timer=3.0;break;
    case 'toField':v.state='till';v.timer=5/soilF(fert[v.target]);break; // v63: su terra fertile si lavora più in fretta
    case 'toBuild':v.state='build';break;
    case 'toGraze':v.state='graze';v.timer=6;break;
    case 'toStoreSleep':v.inside=true;v.state='sleep';break;
    case 'toPlaza':v.state='chat';v.timer=6+Math.random()*4;break;
    case 'toSupply':{
      const sp=v.sup,hh=sp&&buildings.get(sp.h),inn=v.job&&buildings.get(v.job);
      const take=hh?Math.min(sp.q,hh.goods[sp.tp]-KEEP):0;
      if(take<=0||!inn||inn.type!=='inn'){v.sup=null;v.state='idle';break;}
      hh.goods[sp.tp]-=take;v.carry=sp.tp;v.cq=take;
      if(route(v,inn.cell,inn.id))v.state='toInnSup';else{hh.goods[sp.tp]+=take;v.carry=null;v.state='idle';}
      break;}
    case 'toInnSup':{const inn=v.job&&buildings.get(v.job);if(inn&&inn.type==='inn')inn.pantry=Math.min(20,inn.pantry+(v.cq||1));v.carry=null;v.sup=null;v.state='idle';break;}
    case 'toPlant':v.state='plant';v.timer=3;break;
    case 'toTax':{if(buildings.get(v.taxH)){v.state='tax';v.timer=2.5;v.moving=false;}else{v.taxH=null;v.state='idle';}break;}
    case 'toTaxDep':taxDeposit(v);v.state='idle';break;
    case 'toMill':v.inside=true;v.state='mill';v.timer=6;break;
    case 'toShop':{const sb=v.job&&buildings.get(v.job),sp=sb&&WS[sb.type];if(!sp){v.state='idle';break;}v.inside=true;v.state='shop';v.timer=sp.t*weirMul(sb);break;}
    case 'toShore':{const sb=v.job&&buildings.get(v.job),sp=sb&&WS[sb.type];if(!sp){v.state='idle';break;}v.inside=false;v.moving=false;v.state='shop';v.timer=sp.t*weirMul(sb);break;}
    case 'toDeliver':{
      const c=v.cargo,h=c&&buildings.get(c.h);
      if(c&&h&&h.type==='mercery'){h.shelf[c.g]=Math.min(SHELFCAP,h.shelf[c.g]+c.q);S.stocked=(S.stocked|0)+c.q;}
      else if(c&&h)h.goods[c.g]=Math.min(12,h.goods[c.g]+c.q);
      else if(c){const fb=buildings.get(c.from);if(fb&&fb.out)fb.out[c.g]+=c.q-(c.stk|0);S.stock[c.g]+=c.stk|0;}
      if(c)S.delivered=(S.delivered|0)+c.q;
      v.cargo=null;v.carry=null;v.state='idle';break;}
    case 'toGarden':v.state='tend';v.timer=3+Math.random()*3;break;
    case 'toWell':v.state='draw';v.timer=4;break;
    case 'toChurch':v.state='pray';v.timer=6;break;
    case 'toFest':{const fb=buildings.get(v.festB),f=fb&&fb.fest;if(f&&f.st==='on'){v.festSeq=f.seq;f.att++;v.state='fest';v.timer=20+Math.random()*30;v.moving=false;}else v.state='idle';break;}
    case 'toHelp':v.state='helpTend';v.timer=5;break;
    case 'toRetting':{const c=v.cargo,r=c&&buildings.get(c.ret);if(r&&r.inp)r.inp[c.k]=Math.min(RET_CAP+2,(r.inp[c.k]|0)+(v.cq||1));v.carry=null;v.cargo=null;v.state='idle';break;}
    case 'toRepair':v.state='repair';v.timer=REPAIR_T;v.moving=false;break;
    case 'toGranary':S.stock.grain+=Math.min(v.cq||1,stockRoom('grain'));v.carry=null;v.state='idle';break;
    case 'toHut':{const c=v.cargo,o=c&&buildings.get(c.hut),gb=c&&buildings.get(c.s);
      if(!o||!gb||o.state!=='done'||!o.out){v.cargo=null;v.state='idle';break;}
      const q=Math.min(Math.floor(o.out[c.g]),BARROW_LOAD,stockRoom(c.g));
      if(q<1||!route(v,gb.cell,gb.id)){v.cargo=null;v.state='idle';break;}
      o.out[c.g]-=q;v.cargo={g:c.g,q,s:gb.id,from:o.id};v.carry=c.g;v.cq=q;v.state='toStockG';break;}
    case 'toMSell':{const c=v.cargo,m=c&&buildings.get(c.m),h=buildings.get(v.home);
      if(c){
        let q=0;
        if(m&&merceryOpen(m)){const unit=FOOD_P[c.g]*MERC_PAY;q=Math.max(0,Math.min(c.q,Math.floor(S.coins/unit),SHELFCAP-(m.shelf[c.g]|0)));
          if(q>0){m.shelf[c.g]=(m.shelf[c.g]|0)+q;const pay=q*unit;S.coins-=pay;if(h){h.cash=(h.cash|0)+pay;h.wk=(h.wk|0)+pay;}if(!S.fin)S.fin=mkFin();S.fin.bought+=pay;S.fin.sold+=q;S.stocked=(S.stocked|0)+q;S.foodSold=(S.foodSold|0)+q;}}
        if(c.q>q)S.stock[c.g]+=c.q-q;
      }
      v.cargo=null;v.carry=null;v.state='idle';break;}
    case 'toSupS':{const c=v.cargo,b=c&&buildings.get(c.w);
      if(!b||b.state!=='done'){v.cargo=null;v.carry=null;v.state='idle';break;}
      const got={};let any=false;
      for(const k in c.sup){const q=Math.min(c.sup[k],Math.floor(S.stock[k]||0));if(q>0){S.stock[k]-=q;got[k]=q;any=true;}}
      if(!any){v.cargo=null;v.carry=null;v.state='idle';break;}
      v.cargo={sup:got,w:b.id};v.carry=Object.keys(got)[0];v.cq=Math.min(3,got[v.carry]);
      if(route(v,b.cell,b.id))v.state='toSupW';else{for(const k in got)S.stock[k]+=got[k];v.cargo=null;v.carry=null;v.state='idle';}
      break;}
    case 'toSupW':{const c=v.cargo,b=c&&buildings.get(c.w);
      if(c)for(const k in c.sup){if(b&&b.state==='done'){b.sup=b.sup||{};b.sup[k]=(b.sup[k]||0)+c.sup[k];}else S.stock[k]+=c.sup[k];}
      v.cargo=null;v.carry=null;v.state='idle';break;}
    case 'toStockG':{const c=v.cargo;
      if(c){const room=Math.min(c.q,stockRoom(c.g));S.stock[c.g]+=room;const fb=buildings.get(c.from);if(c.q>room&&fb&&fb.out)fb.out[c.g]+=c.q-room;}
      v.cargo=null;v.carry=null;v.state='idle';break;}
    case 'toWork':{const b=buildings.get(v.job)||null;if(b&&b.buf!==undefined)b.buf=Math.min(BUFCAP+2,b.buf+1);v.carry=null;v.state='idle';break;}
    case 'toHomeF':{const h=buildings.get(v.home);if(h)h.goods.grain=Math.min(12,h.goods.grain+(v.cq||1));v.carry=null;v.state='idle';break;}
    case 'toHomeLife':{
      if(v.newc){ // nuovo arrivato: è giunto a piedi in paese, ora comincia la sua vita (casa, bisogni, lavoro)
        v.newc=false;v.path=[];v.moving=false;v.state='idle';logV(v,v.home?'Arriva alla sua nuova casa.':'Arriva in paese senza una casa.');S.arrived=(S.arrived||0)+1;break;
      }
      const h=buildings.get(v.home);if(h)arriveHome(v,h);else{v.carry=null;v.state='idle';}break;}
    case 'toErr':{
      const h=buildings.get(v.home);if(!h){v.state='idle';break;}
      const k=v.err.kind;
      if(k==='msell'){
        const so=buildings.get(v.err.src),g=v.err.g;
        if(so&&g&&merceryOpen(so))merceryBuy(so,h,g);
        v.err=null;v.state='idle';
      }else if(k==='merc'){
        const so=buildings.get(v.err.src),g=v.err.g;
        if(!so||!so.shelf||!g){v.err=null;v.state='idle';break;}
        const n=needOfGood(h,g),q=Math.min(3,so.shelf[g]|0,Math.ceil(n));
        if(n<=0||q<=0){v.err=null;v.state='idle';break;}
        so.shelf[g]-=q;v.carry=g;v.cq=q;
        if(route(v,h.cell,h.id))v.state='toHomeErr';else{so.shelf[g]+=q;v.carry=null;v.err=null;v.state='idle';}
      }else if(k==='fbuy'){
        const so=buildings.get(v.err.src),g=v.err.g;
        if(!so||!g){v.err=null;v.state='idle';break;}
        const isG=so.type==='granary',price=isG?gPrice(g):FOOD_P[g];
        const avail=isG?(granaryOpen()?foodSurplus(g):0):(merceryOpen(so)?(so.shelf[g]|0):0);
        const q=Math.min(3,avail,Math.ceil(needOfGood(h,g)),Math.floor((h.cash|0)/price));
        if(q<=0){h.fbTry=S.t+DAY*0.3;v.err=null;v.state='idle';break;}
        if(isG)S.stock[g]-=q;else so.shelf[g]-=q;
        v.carry=g;v.cq=q;v.err.g=g;
        if(route(v,h.cell,h.id)){const pay=q*price;h.cash-=pay;S.coins+=pay;S.foodSales=(S.foodSales|0)+pay;h.fbTry=S.t+20;v.state='toHomeErr';}
        else{if(isG)S.stock[g]+=q;else so.shelf[g]+=q;v.carry=null;v.err=null;v.state='idle';}
      }else if(k==='wool'||k==='cloth'){
        const so=buildings.get(v.err.src);if(!so){v.state='idle';break;}
        let q=0;
        if(k==='wool'){q=Math.min(3,so.buf|0);so.buf-=q;}else{q=Math.min(2,so.goods.cloth-1);if(q>0)so.goods.cloth-=q;}
        if(q<=0){v.state='idle';break;}
        v.carry=k==='wool'?'wool':'cloth';v.cq=q;
        if(route(v,h.cell,h.id))v.state='toHomeErr';else{if(k==='wool')so.buf+=q;else so.goods.cloth+=q;v.carry=null;v.state='idle';}
      }else if(k==='food'||k==='fuel'){
        let key=null,q=0;
        if(k==='food'){
          const gOpen=granaryOpen(),fc=TYPES.reduce((a,t2)=>a+h.goods[t2],0);
          let old=1e9;for(const t2 of TYPES)if(Math.floor(S.stock[t2]||0)>=1&&h.ate[t2]<old){if(gOpen&&FOOD_G.includes(t2)&&foodSurplus(t2)<1)continue;old=h.ate[t2];key=t2;}
          if(key)q=Math.min(3,Math.floor(S.stock[key]));
          // v86: il pesce e la carne del Granaio si comprano (metà del prezzo di Merceria) e solo se in eccedenza; chi è senza denari e quasi senza cibo li riceve comunque
          let pay=0;
          if(q>0&&gOpen&&FOOD_G.includes(key)){
            const price=gPrice(key),can=Math.floor((h.cash|0)/price);q=Math.min(q,foodSurplus(key));
            if(can>=1){q=Math.min(q,can);pay=q*price;}else if(fc<2)q=Math.min(q,2);else q=0;
          }
          if(q>0){S.stock[key]-=q;v.carry=key;if(pay>0){h.cash-=pay;S.coins+=pay;S.foodSales=(S.foodSales|0)+pay;}}
        }
        else{key='firewood';q=Math.min(3,Math.floor(S.stock.wood-25));if(q>0){S.stock.wood-=q;v.carry='wood';}}
        if(q<=0){v.err=null;v.state='idle';break;}
        v.err.g=key;v.cq=q;
        if(route(v,h.cell,h.id))v.state='toHomeErr';else{if(k==='food')S.stock[key]+=q;else S.stock.wood+=q;v.carry=null;v.err=null;v.state='idle';}
      }else if(k==='iron'||k==='flour'){
        const q=Math.min(3,Math.floor(S.stock[k]));
        if(q<=0){v.state='idle';break;}
        S.stock[k]-=q;v.carry=k;v.cq=q;
        if(route(v,h.cell,h.id))v.state='toHomeErr';else{S.stock[k]+=q;v.carry=null;v.state='idle';}
      }else{v.state='doErr';v.timer=k==='wood'?4:k==='berry'?5:k==='fish'?famFishTime():6;}
      break;}
    case 'toHomeErr':{
      const h=buildings.get(v.home);
      if(h&&v.err){const key=(v.err.kind==='merc'||v.err.kind==='fbuy'||v.err.kind==='food'||v.err.kind==='fuel')?v.err.g:ERRKEY[v.err.kind],cp=key==='firewood'?fwCap(h):12;h.goods[key]=Math.min(cp,h.goods[key]+(v.cq||1));if(v.err.kind==='merc')S.fetched=(S.fetched|0)+(v.cq||1);}
      v.carry=null;v.err=null;v.state='idle';break;}
    case 'toCollect':{
      const c=v.cargo,st=nearestStore(v.cell);v.carry=c.res;v.cq=c.q;
      if(st&&route(v,st.cell,st.id))v.state='toStoreC';
      else{const p=buildings.get(c.from);if(p)p.buf+=c.q;S.inflight[c.res]-=c.q;v.carry=null;v.cargo=null;v.state='idle';}
      break;}
    case 'toStoreC':{const c=v.cargo;if(c){S.stock[c.res]+=Math.min(c.q,stockRoom(c.res));S.inflight[c.res]-=c.q;}v.carry=null;v.cargo=null;v.state='idle';break;}
    case 'toLoot':{
      const q=S.raid.spoils.find(x=>x.id===v.loot);v.loot=0;
      let k=null,m=0;if(q)for(const r in q.res)if(q.res[r]>m){m=q.res[r];k=r;}
      if(!q||!k){v.state='idle';break;}
      const n=Math.min(m,LOOT_CHUNK),st=lootDest(v,k); // monete al Centro (v119), cibo al granaio, materiali al magazzino (v203)
      q.res[k]-=n;v.carry=k;v.cq=n;v.cargo={res:k,q:n};
      if(st&&route(v,st.cell,st.id))v.state='toLootBack';
      else{q.res[k]+=n;v.carry=null;v.cq=0;v.cargo=null;v.state='idle';v.cool=3;}
      break;}
    case 'toLootBack':{lootDeliver(v,v.cargo);v.carry=null;v.cq=0;v.cargo=null;v.state='idle';break;}
    case 'toStall':{const st=buildings.get(v.stall);if(!st){v.state='idle';v.stall=null;break;}st.open=true;v.state='keep';v.timer=150;if(st.shop)tell('shopstall','Una famiglia con bottega ha aperto un banco tutto suo: ciò che produce lo vende per denaro, la legna e i prodotti del giardino li baratta all\'altro banco.');else tell('stall','Una famiglia ha aperto un banco al mercato.');break;}
    case 'toMarket':{
      const c=v.cargo,o=buildings.get(c.owner),h=buildings.get(v.home);
      if(c.pay){ // v204: vendita per denaro: il bottegaio incassa, la merce va al compratore
        if(!o){if(h)h.cash=(h.cash|0)+c.pay;v.cargo=null;v.carry=null;v.state='idle';break;}
        o.cash=(o.cash|0)+c.pay;o.wk=(o.wk|0)+c.pay;S.mktSales=(S.mktSales|0)+c.q;S.mktCash=(S.mktCash|0)+c.pay;
      }else if(o)o.goods[c.s]=Math.min(12,o.goods[c.s]+c.q);else if(h)h.goods[c.s]+=c.q;
      v.carry=c.t==='firewood'?'wood':c.t==='tools'?'iron':c.t;
      if(h&&route(v,h.cell,h.id))v.state='toHomeT';
      else{if(h)h.goods[c.t]+=c.q;if(!c.pay)S.barters++;v.cargo=null;v.carry=null;v.state='idle';}
      break;}
    case 'toHomeT':{
      const c=v.cargo,h=buildings.get(v.home);
      if(c){if(h)h.goods[c.t]=Math.min(12,h.goods[c.t]+c.q);
        if(c.pay)tell('sale','Prima vendita al banco: le famiglie con una bottega in casa non barattano ciò che producono, lo vendono per denaro.');
        else{S.barters++;tell('barter','Primo baratto: due famiglie si sono scambiate i prodotti dei loro giardini.');}}
      v.cargo=null;v.carry=null;v.state='idle';break;}
    case 'toStore':{
      const task=v.task,s=task&&buildings.get(task.site);
      if(!s||!isSite(s)){if(task)S.stock[task.res]+=task.n||1;v.task=null;v.state='idle';break;}
      v.carry=task.res;v.cq=task.n||1;
      if(route(v,siteCell(s),s.id))v.state='toSite';
      else{S.stock[task.res]+=task.n||1;s.fly[task.res]=Math.max(0,s.fly[task.res]-(task.n||1));v.carry=null;v.cq=0;v.task=null;v.state='idle';v.cool=2;}
      break;}
    case 'toSite':{
      const task=v.task,s=task&&buildings.get(task.site);
      const n=(task&&task.n)||1;
      if(s&&isSite(s)){s.got[task.res]+=n;s.fly[task.res]=Math.max(0,s.fly[task.res]-n);}else if(task)S.stock[task.res]+=n;
      v.carry=null;v.cq=0;v.task=null;
      // il costruttore che ha portato il carico al suo cantiere si rimette a costruire
      if(task&&task.own&&s&&isSite(s)){v.target=s.id;v.bw=0;v.state='build';}else v.state='idle';
      break;}
  }
}
function endGather(v){
  const b=buildings.get(v.job);
  if(v.state==='till'){
    if(!b){v.job=null;v.state='idle';return;}
    // v188: la coltura è quella della striscia in cui si è lavorato; la resa dipende dalla stagione e dalla fertilità della striscia (accumulata a frazioni)
    const crop=b.type==='farm'?fieldCrop(b,v.target):b.crop;
    let yq=1;
    if(b.type==='farm'){
      b.yacc=(b.yacc||0)+FARM_SF[S.season|0]*b.vig[soleOf(b,v.target)];yq=Math.floor(b.yacc);b.yacc-=yq;
      if(crop==='fallow'||yq<1){v.carry=null;v.state='idle';return;}
      S.harv=(S.harv|0)+yq; // v189: unità raccolte in totale (serve a calibrare la stima della zona agricola)
    }
    if(sinkOfCrop(crop)&&retInfo(sinkOfCrop(crop)).any){let rt=null,bd2=1e9;for(const o of buildings.values()){if(o.type!==sinkOfCrop(crop)||o.state!=='done'||inpTot(o)>=RET_CAP)continue;const d=cellDist(v.cell,o.cell);if(d<bd2){bd2=d;rt=o;}}
      if(rt&&route(v,rt.cell,rt.id)){v.carry=crop;v.cq=yq;v.cargo={ret:rt.id,k:crop};v.state='toRetting';return;}}
    v.carry='grain';v.cq=yq;if(b.type==='farm'&&S.stock.manure>=1){S.manureAcc=(S.manureAcc||0)+1;if(S.manureAcc>=MANURE_PER){S.manureAcc=0;S.stock.manure--;v.cq=2;}}if(b.type==='farm')v.cq+=noriaBonus(b);const h=buildings.get(v.home),gr=nearestOf('granary',v.cell,180);
    if(h&&h.goods.grain>=5&&gr&&S.stock.grain<capGrain()&&route(v,gr.cell,gr.id)){v.state='toGranary';return;}
    if(h&&route(v,h.cell,h.id))v.state='toHomeF';else{v.carry=null;v.state='wait';v.timer=3;}
    return;
  }
  if(v.state==='chop'){if(prot[v.target]){resv.delete(v.target);v.carry=null;v.state='wait';v.timer=2;return;}   // zona protetta nel frattempo: non si taglia
    if(tree[v.target]){tree[v.target]=0;hooks.trees();}resv.delete(v.target);v.carry='wood';}
  else if(b&&b.type==='mine'){if(ore[v.target]>0){ore[v.target]--;hooks.rocks();}v.carry='iron';}
  else{if(rock[v.target]>0){rock[v.target]--;hooks.rocks();}v.carry='stone';}
  if(!b){v.job=null;v.carry=null;v.state='idle';return;}
  if(route(v,b.cell,b.id))v.state='toWork';else{v.carry=null;v.state='wait';v.timer=3;}
}
function closeStall(v){
  const st=buildings.get(v.stall),h=buildings.get(v.home);
  if(st){st.open=false;st.keeper=null;}
  v.stall=null;v.cargo=null;
  if(h&&route(v,h.cell,h.id))v.state='toHomeT';else v.state='idle';
}
function abortTask(v){
  const h=v.home&&buildings.get(v.home);
  switch(v.state){
    case 'toMarket':dropMarket(v);break;
    case 'toHomeT':{const c=v.cargo;if(c&&h){h.goods[c.t]=Math.min(12,h.goods[c.t]+c.q);if(!c.pay)S.barters++;}break;}
    case 'toCollect':{const c=v.cargo;if(c){const p=buildings.get(c.from);if(p)p.buf+=c.q;S.inflight[c.res]-=c.q;}break;}
    case 'toStoreC':{const c=v.cargo;if(c){S.stock[c.res]+=Math.min(c.q,stockRoom(c.res));S.inflight[c.res]-=c.q;}break;}
    case 'toLoot':v.loot=0;break;
    case 'toLootBack':lootDeliver(v,v.cargo);break;
    case 'toStore':{const t=v.task;if(t){const n=t.n||1,st=buildings.get(t.site);S.stock[t.res]+=n;if(st)st.fly[t.res]=Math.max(0,st.fly[t.res]-n);}break;}
    case 'toSite':{const t=v.task,n=(t&&t.n)||1,st=t&&buildings.get(t.site);if(st&&isSite(st)){st.got[t.res]+=n;st.fly[t.res]=Math.max(0,st.fly[t.res]-n);}else if(t)S.stock[t.res]+=n;break;}
    case 'toHomeErr':{if(h&&v.err){const key=(v.err.kind==='merc'||v.err.kind==='fbuy')?v.err.g:ERRKEY[v.err.kind],cp=key==='firewood'?fwCap(h):12;h.goods[key]=Math.min(cp,h.goods[key]+(v.cq||1));}break;}
    case 'toHomeF':{if(h)h.goods.grain=Math.min(12,h.goods.grain+(v.cq||1));break;}
    case 'toGranary':S.stock.grain+=Math.min(v.cq||1,stockRoom('grain'));break;
    case 'toStockG':{const c=v.cargo;if(c){const fb=buildings.get(c.from);if(fb&&fb.out)fb.out[c.g]+=c.q;}break;}
    case 'toSupW':{const c=v.cargo,b=c&&buildings.get(c.w);if(c)for(const k in c.sup){if(b&&b.state==='done'){b.sup=b.sup||{};b.sup[k]=(b.sup[k]||0)+c.sup[k];}else S.stock[k]+=c.sup[k];}break;}
    case 'toMSell':{const c=v.cargo;if(c)S.stock[c.g]+=c.q;break;}
    case 'toWork':{const b=v.job&&buildings.get(v.job);if(b&&b.buf!==undefined)b.buf=Math.min(BUFCAP+2,b.buf+1);break;}
    case 'toInnSup':{const b=v.job&&buildings.get(v.job);if(b&&b.type==='inn')b.pantry=Math.min(20,b.pantry+(v.cq||1));break;}
    case 'toSupply':break;
    case 'toTax':case 'tax':{const th=buildings.get(v.taxH);if(th&&th.taxRes===v.id)th.taxRes=null;v.taxH=null;break;}
    case 'toRetting':{const c=v.cargo,r=c&&buildings.get(c.ret);if(r&&r.inp)r.inp[c.k]=(r.inp[c.k]|0)+1;break;}
    case 'toRepair':case 'repair':{const rb=v.rep&&buildings.get(v.rep.id);S.stock.tools++;if(v.rep&&v.rep.rope)S.stock.rope++;if(rb)rb.fixUntil=0;break;}
    case 'toDeliver':{const c=v.cargo;if(c){const fb=buildings.get(c.from);if(fb&&fb.out)fb.out[c.g]+=c.q-(c.stk|0);S.stock[c.g]+=c.stk|0;}break;}
    case 'shop':v.inside=false;break;
    case 'toCenterT':case 'toWhT':if(v.xr){S.xf[v.xr]=Math.max(0,S.xf[v.xr]-1);v.xr=null;}break;
    case 'toTree':case 'chop':resv.delete(v.target);break;
    case 'toPlant':case 'plant':plantResv.delete(v.target);break;
    case 'toStall':case 'keep':{const st=buildings.get(v.stall);if(st){st.open=false;st.keeper=null;}v.stall=null;break;}
  }
  v.carry=null;v.cargo=null;v.err=null;v.task=null;v.sup=null;v.rep=null;v.path=[];v.moving=false;v.state='idle';
}
function updV(v,dt){
  // bisogno critico (sotto il 6%): lascia ciò che sta facendo
  if(!v.inside&&!LIFEST.has(v.state)&&(v.n.rest<6||v.n.food<6||v.n.water<6))abortTask(v);
  if(v.day!==S.day){v.day=S.day;v.sd=false;}
  v.cool=Math.max(0,v.cool-dt);
  switch(v.state){
    case 'idle':v.moving=false;decide(v);break;
    case 'toSchool':case 'toCenterT':case 'toWhT':case 'toStore':case 'toSite':case 'toTree':case 'toRock':case 'toWork':case 'toField':case 'toHomeF':case 'toGarden':case 'toStall':case 'toMarket':case 'toHomeT':
    case 'toHomeLife':case 'toWell':case 'toChurch':case 'toPlaza':case 'toHelp':case 'toCollect':case 'toStoreC':case 'toErr':case 'toHomeErr':case 'toPlant':case 'toMill':case 'toShop':case 'toShore':case 'toDeliver':case 'toSupS':case 'toSupW':case 'toStockG':case 'toHut':case 'toMSell':case 'toGranary':case 'toGraze':case 'toBuild':case 'toStoreSleep':case 'toSupply':case 'toInnSup':case 'toFest':case 'toRepair':case 'toRetting':case 'toTax':case 'toTaxDep':case 'toLoot':case 'toLootBack':
      if(moveV(v,dt))onArrive(v);break;
    case 'tax':v.moving=false;v.timer-=dt;if(v.timer<=0)taxCollectAt(v);break;
    case 'war':{v.moving=false;if(!guests.some(x=>x.id===v.fid&&x.hp>0)){v.inside=false;v.state='idle';v.fid=0;}break;}
    case 'away':{v.moving=false;if(!aidHas(v.id)){v.inside=false;v.state='idle';}break;} // v139: in missione per un paese vicino
    case 'fest':{v.moving=false;v.timer-=dt;const fb=buildings.get(v.festB);if(v.timer<=0||!fb||!fb.fest||fb.fest.st!=='on')v.state='idle';break;}
    case 'chop':case 'mine':case 'till':
      v.timer-=dt*workRate(v);if(v.timer<=0)endGather(v);break;
    case 'build':{v.moving=false;const bb=buildings.get(v.target);
      if(!bb||!isSite(bb)){v.state='idle';v.bw=0;break;}
      if(siteIdle(bb)){
        // niente da costruire con i materiali arrivati: il costruttore va al magazzino a prendere quelli per il suo cantiere
        if(haulTo(v,bb,true)){v.bw=0;break;}
        // niente in magazzino e niente in arrivo: dopo un po' lascia il posto (si riprende il cantiere quando c'è materiale)
        v.bw=(v.bw||0)+dt;if(v.bw>8&&siteFly(bb)===0){v.state='idle';v.bw=0;}
      }else v.bw=0;
      break;}
    case 'graze':v.timer-=dt*workRate(v);if(v.timer<=0){const b=buildings.get(v.job);if(b&&b.buf!==undefined){b.buf=Math.min(BUFCAP+2,b.buf+2);if(b.type==='sheepfold')b.milk=Math.min(MILK_CAP,(b.milk|0)+1);}v.state='idle';}break;
    case 'plant':v.timer-=dt*workRate(v);if(v.timer<=0){const i=v.target;if(!tree[i]&&!sap[i]&&!occ[i]){sap[i]=1;sapT[i]=0;hooks.saps();}plantResv.delete(i);v.state='idle';}break;
    case 'shop':v.timer-=dt*workRate(v);if(v.timer<=0)endShop(v);break;
    case 'mill':v.timer-=dt*workRate(v);if(v.timer<=0){if(S.stock.grain>=2){S.stock.grain-=2;S.stock.flour=Math.min(capFlour(),S.stock.flour+2);}v.inside=false;v.state='idle';}break;
    case 'doErr':v.timer-=dt;if(v.timer<=0){
      const h=buildings.get(v.home),k=v.err&&v.err.kind;
      if(k==='berry'){const c=v.err.cell;if(!berryRipeAt(c)){v.carry=null;v.err=null;v.state='idle';break;}   // un altro ha già colto il cespuglio
        bT[c]=S.t;S.berries=(S.berries|0)+3;hooks.trees();v.carry='berries';v.cq=3;
        if(h&&route(v,h.cell,h.id))v.state='toHomeErr';else{v.carry=null;v.err=null;v.state='idle';}break;}
      v.carry=k==='fish'?'fish':k==='hunt'?'game':'wood';v.cq=k==='fish'?FAM_FISH_Q:k==='wood'?3:1;
      if(h&&route(v,h.cell,h.id))v.state='toHomeErr';else{v.carry=null;v.err=null;v.state='idle';}
    }break;
    case 'tend':
      v.moving=false;v.timer-=dt;if(v.timer<=0)v.state='idle';break;
    case 'learn':{v.moving=false;const sc=v.sch&&buildings.get(v.sch);{const tc=sc&&sc.workers.length?vmap.get(sc.workers[0]):null;v.edu+=dt*(S.edicts.schoolMandatory?1.6:1)*(tc?skMul(tc,'school'):1)*(1+WRITE_EDU*writeCover())*(1+CODEX_EDU*Math.min(CODEX_CAP,S.stock.codices|0));}if(!inClass()||!sc||sc.state!=='done'||!sc.workers.length){v.inside=false;v.sd=!(S.edicts.schoolMandatory&&S.ph==='meal');v.sch=null;v.state='idle';}break;}
    case 'draw':v.timer-=dt;if(v.timer<=0){v.n.water=100;v.carry='water';goHomeAfter(v);}break;
    case 'chat':v.moving=false;v.timer-=dt;if(v.timer<=0){v.n.social=100;v.state='idle';}break;
    case 'pray':v.timer-=dt;if(v.timer<=0){v.n.church=100;v.prayT=S.t;goHomeAfter(v);}break;
    case 'repair':v.moving=false;v.timer-=dt;if(v.timer<=0)endRepair(v);break;
    case 'helpTend':v.timer-=dt;if(v.timer<=0){const h=buildings.get(v.helpH);if(h){if(h.crop!=='wood'){const k=gardenGood(h.crop);h.goods[k]=Math.min(gardenCap(h.crop),h.goods[k]+2);}S.helps++;}v.state='idle';}break;
    case 'eat':v.timer-=dt;if(v.timer<=0){v.inside=false;v.state='idle';}break;
    case 'sleep':v.n.rest=Math.min(100,v.n.rest+dt*REST_REC);if(!v.ill&&((v.n.rest>=100&&S.ph!=='night'&&S.ph!=='evening')||v.n.food<8||v.n.water<8)){v.inside=false;v.state='idle';}break;
    case 'keep':{
      v.moving=false;v.timer-=dt;
      const st=buildings.get(v.stall),h=buildings.get(v.home);
      if(!st||!h||v.timer<=0||S.ph!=='work'||S.f>=DUSK||S.edicts.quarantine||!TRADE.some(tp=>h.goods[tp]>=KEEP+1))closeStall(v);
      break;}
    case 'wait':
      v.moving=false;v.timer-=dt;if(v.timer<=0)v.state='idle';break;
  }
}

// ---- economia, famiglie, mercato ----
function setJob(v,b){
  v.job=b.id;
  // v62: chi è in prestito (eccedenza della sua merce) conserva il mestiere di base
  if(v.loan){if(v.loan===b.type)v.loan=null;else return;}
  if(v.trade!==b.type){v.trade=b.type;v.inh=false;logV(v,'Inizia a lavorare come '+TRADENAME[b.type]+'.');}
}
// ---- v62: il lavoro resta fisso; si cambia solo per eccedenza di merce ----
// Chi lavora in un edificio produttivo tiene il suo mestiere. Se la scorta della merce che produce supera il fabbisogno + 50%,
// gli addetti di quell'edificio vanno a lavorare altrove (in prestito: `v.loan` = mestiere di base, che non cambia) e tornano
// al loro edificio appena la scorta scende sotto la soglia. Per non far cambiare lavoro a ogni istante, l'edificio può cambiare
// stato (`b.sur`) al massimo ogni JOB_DWELL secondi. Vale per tutti i mestieri che producono una merce con scorta (non per
// maestro, oste, muratore, magazziniere, contadini di famiglia e simili, che non hanno una scorta da pareggiare).
const JOBRES={wood:'wood',forester:'wood',quarry:'stone',mine:'iron',carpenter:'planks',smithy:'tools',bakery:'bread',weaver:'cloth',tailor:'clothes',fisher:'fish',hunter:'game',ropewalk:'rope',charcoal:'charcoal',smelter:'bars',armory:'weapons',bowyer:'weapons'};
const JOB_MARGIN=1.5,JOB_DWELL=DAY*2;
// v87.1: posto perso. Un edificio che era al completo (`b.full`) e scende sotto i posti voluti (morte, malattia, incursione) ha un posto
// vuoto per perdita (`b.vacT` = istante della perdita). Per VAC_DAYS giorni conta come mestiere scoperto in `dutyPass`: ogni casa lascia
// libero un adulto che lo riempie, anche se resta un solo posto vuoto (prima il rilascio scattava solo a edificio senza addetti).
// Chi non ha mai avuto il personale al completo (paese a corto di braccia) non è toccato: niente rilasci permanenti.
const VAC_DAYS=3;
function trackVacancies(){
  for(const b of buildings.values()){
    if(b.state!=='done'||BT[b.type].slots<1||b.type==='store')continue;
    if(b.sur||b.want<1){b.full=false;b.vacT=undefined;continue;}
    if(b.workers.length>=b.want){b.full=true;b.vacT=undefined;}
    else if(b.full){b.full=false;b.vacT=S.t;}
  }
}
const vacancyOpen=b=>b.vacT!==undefined&&S.t-b.vacT<DAY*VAC_DAYS&&b.workers.length<b.want;
// fabbisogno = riserva del paese (T_KEEP, la stessa che il commercio non vende) + ciò che manca ai cantieri + ciò che chiedono le case
function jobNeed(r){
  let n=r==='charcoal'?6:(T_KEEP[r]||0);
  for(const b of buildings.values())if(b.state==='site'){const c=costRes(b);n+=Math.max(0,(c[r]||0)-((b.got&&b.got[r])||0)-((b.fly&&b.fly[r])||0));}
  return n+needAll(r);
}
const jobStock=r=>S.stock[r]||0; // v76: gli scaffali non contano come scorta
const jobSurplus=r=>jobStock(r)>jobNeed(r)*JOB_MARGIN;
function rebalanceJobs(){
  // prestito senza più edifici del mestiere di base: il lavoro attuale diventa il mestiere
  for(const v of villagers)if(v.loan&&!countDone(v.loan)){v.loan=null;const jb=v.job&&buildings.get(v.job);if(jb&&v.trade!==jb.type){v.trade=jb.type;v.inh=false;}}
  const sur={};
  for(const b of buildings.values()){
    const r=JOBRES[b.type];if(!r||b.state!=='done')continue;
    if(S.t-(b.surT===undefined?-1e9:b.surT)<JOB_DWELL)continue;
    if(sur[r]===undefined)sur[r]=jobSurplus(r);
    if(sur[r]===!!b.sur)continue;
    b.sur=sur[r];b.surT=S.t;
    if(b.sur){
      for(const id of b.workers.slice()){const v=vmap.get(id);if(v){v.loan=b.type;release(id);logV(v,'Troppa merce in paese: lavora altrove finché serve.');}}
      b.workers=[];b.why='Scorte oltre il fabbisogno: gli addetti lavorano altrove';
    }else b.why='';
  }
  // l'eccedenza è finita: chi era in prestito torna al suo edificio (il più vicino ottiene i primi posti)
  for(const b of buildings.values()){
    const r=JOBRES[b.type];if(!r||b.state!=='done'||b.sur)continue;
    while(b.workers.length<b.want){
      let best=null,bd=1e9;
      for(const v of villagers){
        if(v.loan!==b.type||v.child||v.ill)continue;
        // chi è senza posto finisce ciò che sta facendo e poi va al lavoro; chi lavora altrove lascia solo a mani vuote
        if(v.job&&v.carry)continue;
        const d=(v.x-cx2w(b.cell%N))**2+(v.z-cy2w((b.cell/N)|0))**2;if(d<bd){bd=d;best=v;}
      }
      if(!best)break;
      const old=best.job&&buildings.get(best.job);
      if(old)old.workers=old.workers.filter(id=>id!==best.id);
      if(best.job)release(best.id);
      best.loan=null;best.job=b.id;b.workers.push(best.id);
      logV(best,'Torna al suo mestiere: '+TRADENAME[b.type]+'.');
    }
  }
  // chi è in prestito ma nel suo mestiere non c'è più posto (edificio al completo o posti tolti) non resta in prestito per sempre:
  // il lavoro che ha adesso (o la disoccupazione) diventa la sua condizione normale
  const stay={};
  for(const b of buildings.values()){const r=JOBRES[b.type];if(r&&b.state==='done'&&(b.sur||b.workers.length<b.want))stay[b.type]=true;}
  for(const v of villagers)if(v.loan&&!stay[v.loan]){
    v.loan=null;const jb=v.job&&buildings.get(v.job);
    if(jb&&v.trade!==jb.type){v.trade=jb.type;v.inh=false;logV(v,'Inizia a lavorare come '+TRADENAME[jb.type]+'.');}
  }
}
// costo di assegnare l'abitante v all'edificio b (più basso = preferito): distanza, mestiere, istruzione, bravura nel mestiere (v182: i punti pesano SK_PRIO), livello
function jobCost(v,b){return (v.x-cx2w(b.cell%N))**2+(v.z-cy2w((b.cell/N)|0))**2-(v.trade===b.type?1500:0)-(EDU_JOBS.has(b.type)?(v.schooled?2000:-2000):0)-skPts(v,b.type)*SK_PRIO+(()=>{const d=(WORKLV[b.type]||lvOf(v))-lvOf(v);return d>0?d*700:-d*2200;})()+(v.trade&&v.trade!==b.type?skPts(v,v.trade)*SK_PRIO*0.4:0);}
function assignJobs(){
  const all=[...buildings.values()].filter(b=>b.state==='done'&&BT[b.type].slots>0);
  const order=all.filter(b=>b.type==='store').concat(all.filter(b=>b.type!=='store'));
  let free=villagers.filter(v=>!v.job&&!v.duty&&!v.child&&!v.ill&&!v.cleric&&lvOf(v)<LVMAX);
  const reserve=0;
  const wantOf=b=>b.sur?0:(b.type==='store'&&b.center&&villagers.length<9)?Math.min(b.want,Math.max(1,Math.floor(villagers.length/3))):b.want;
  for(const b of order){const wn=wantOf(b);while(b.workers.length>wn){const id=b.workers.pop();release(id);}}
  // v65: negli edifici per istruiti non può restare chi non ha studiato (salvataggi vecchi, eredità)
  for(const b of order)if(EDUREQ[b.type])for(const id of b.workers.slice()){const w=vmap.get(id);if(w&&!canWorkAt(w,b.type)){b.workers=b.workers.filter(x=>x!==id);release(id);}}
  // un addetto per edificio alla volta, cosi' con pochi abitanti nessun mestiere resta scoperto
  // v113: i passaggi arrivano fino al numero di posti più alto (prima si fermavano a 3: un Magazzino da 6 posti restava a metà anche con abitanti liberi)
  let maxWant=3;for(const b of order)maxWant=Math.max(maxWant,wantOf(b));
  for(let pass=1;pass<=maxWant;pass++)for(const b of order){
    if(CLERIC_BLD[b.type])continue;
    const isStore=b.type==='store',wn=Math.min(wantOf(b),pass);
    while(b.workers.length<wn&&(isStore||free.length>reserve)){
      const cand=free.filter(v=>(v.state==='idle'||v.state==='sleep'||v.state==='eat'||v.state==='wait')&&!v.carry&&canWorkAt(v,b.type));if(!cand.length)break;
      // chi ha già il mestiere (o lo ha ereditato dalla famiglia) ha la precedenza
      let best=null,bd=1e9;for(const v of cand){const d=jobCost(v,b);if(d<bd){bd=d;best=v;}}
      setJob(best,b);b.workers.push(best.id);free=free.filter(v=>v!==best);
    }
  }
  for(const b of order){
    if(b.workers.length>0||wantOf(b)<1||free.length>0||b.type==='surgeon'||CLERIC_BLD[b.type])continue;
    let donor=null;for(const d of order)if(d!==b&&d.type!=='store'&&!CLERIC_BLD[d.type]&&d.workers.length>=2&&(!donor||d.workers.length>donor.workers.length))donor=d;
    if(!donor)break;
    const di=donor.workers.findLastIndex(x=>{const w=vmap.get(x);return w&&canWorkAt(w,b.type);});if(di<0)continue;
    const id=donor.workers.splice(di,1)[0];release(id);const v=vmap.get(id);if(v){setJob(v,b);b.workers.push(id);}
  }
  // v93: il clero (monaco della carovana, sacerdoti della Diocesi) va a chiesa e monastero, prima le chiese. Se una chiesa viene demolita o il suo prete muore, chi resta libero prende il posto vuoto di un'altra.
  const freeCl=villagers.filter(v=>v.cleric&&!v.job&&!v.child&&!v.ill&&!v.carry&&!v.cargo&&!v.task);
  for(const b of order.filter(x=>CLERIC_BLD[x.type]).sort((a,c)=>SAC[a.type].tier-SAC[c.type].tier)){
    const wn=wantOf(b);
    while(b.workers.length<wn&&freeCl.length){
      let best=null,bd=1e9;for(const v of freeCl){const d=(v.x-cx2w(b.cell%N))**2+(v.z-cy2w((b.cell/N)|0))**2;if(d<bd){bd=d;best=v;}}
      freeCl.splice(freeCl.indexOf(best),1);
      release(best.id);best.path=[];best.moving=false;best.inside=false;best.state='idle'; // lascia le faccende di casa
      setJob(best,b);b.workers.push(best.id);
      logV(best,(best.cleric==='monk'?'Il monaco':'Il prete')+' prende servizio: '+BT[b.type].name+'.');
    }
  }
  for(const b of buildings.values())if(b.workers.length){b.workers=b.workers.filter(id=>{const v=vmap.get(id);return v&&v.job===b.id;});}
  trackVacancies();
}
const fibreCrop=b=>b.crop==='flax'||b.crop==='hemp';
const cellFree=(i,dt)=>cen[i]!==2&&!occ[i]&&!tree[i]&&!rock[i]&&!ore[i]&&!road[i]&&!field[i]&&!door[i]&&!water[i]&&!sap[i]&&plev[i]<2&&dist[i]===dt;
const GX=[1,-1,0,0],GY=[0,0,1,-1];
const doorFree=i=>!(occ[i]||tree[i]||rock[i]||ore[i]||field[i]||door[i]||water[i]||sap[i]||cen[i]===2);
// v44: tra due lotti resta sempre almeno una cella libera (passaggio per gli abitanti)
function foreignNear(i,id){const x=i%N,y=(i/N)|0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=N||ny>=N)continue;const o=occ[ny*N+nx];if(o>0&&o!==id)return true;}return false;}
const GMAX=24; // il giardino di base arriva al massimo a 24 celle; fino alla strada può arrivare a ROADMAX
const ROADMAX=36;
// v32: forme organiche dei lotti. La casa è un rettangolo hw×hh in (0,0); il giardino è un insieme di celle "dietro" (y>=hh), ai lati o intorno.
// Poi tutto viene specchiato/ruotato a caso e riportato nel riquadro minimo. Ritorna anche le celle libere attorno al lotto (candidati ingresso).
const SHAPE_NAME={organic:'organica (segue gli spazi tra i sentieri)',rect:'a lato',L:'a L',U:'a ferro di cavallo',ring:'intorno alla casa',tri:'triangolare'};
function lotShape(hw,hh,r){
  const kr=r(0),want=kr<.1?'rect':kr<.34?'L':kr<.54?'U':kr<.66?'ring':'tri';
  const build=(kind,v)=>{
    const g=[],add=(x0,y0,w,h)=>{for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)g.push([x,y]);};
    if(kind==='rect'){const gw=3+(v&1),gh=3+((v>>1)&1);add((hw-gw)>>1,hh,gw,gh);}
    else if(kind==='L'){const ts=1+(v&1),tb=3-((v>>1)&1);add(0,hh,hw+ts,tb);add(hw,0,ts,hh);}
    else if(kind==='U'){const tb=2+(v&1);add(-1,hh,hw+2,tb);add(-1,0,1,hh);add(hw,0,1,hh);}
    else if(kind==='ring'){const tb=1+(v&1);add(-1,-1,hw+2,1);add(-1,hh,hw+2,tb);add(-1,0,1,hh);add(hw,0,1,hh);}
    else{const bs=5+(v&1);for(let i=0;i<bs;i++)add(0,hh+i,bs-i,1);g.diag=[bs,hh,0,hh+bs];}
    return g;
  };
  const ok=g=>g.length>=9&&g.length<=GMAX;
  let kind=want,g=null;const v0=(r(1)*4)|0;
  for(const k of [want,want==='ring'?'U':want,'L','rect']){for(let t=0;t<4&&!g;t++){const c=build(k,(v0+t)&3);if(ok(c)){g=c;kind=k;}}if(g)break;}
  if(!g){g=build('rect',0);kind='rect';}
  // trasformazione: specchio + rotazione
  const mir=r(2)<.5,rot=(r(3)*4)|0;
  const tf=([x,y])=>{if(mir)x=-x;for(let k=0;k<rot;k++){const t=x;x=-y;y=t;}return [x,y];};
  const hc=[];for(let y=0;y<hh;y++)for(let x=0;x<hw;x++)hc.push(tf([x,y]));
  const gt=g.map(tf);
  // v35.1: nel triangolo il bordo è un taglio diagonale della griglia (angoli di cella: specchio X→1-X, rotazione (X,Y)→(1-Y,X))
  let dg=null;if(g.diag){const tc=([X,Y])=>{if(mir)X=1-X;for(let k=0;k<rot;k++){const t=X;X=1-Y;Y=t;}return [X,Y];};dg=[tc([g.diag[0],g.diag[1]]),tc([g.diag[2],g.diag[3]])];}
  const all=hc.concat(gt),mx=Math.min(...all.map(c=>c[0])),my=Math.min(...all.map(c=>c[1]));
  const H=hc.map(c=>[c[0]-mx,c[1]-my]),G=gt.map(c=>[c[0]-mx,c[1]-my]);
  const hx=Math.min(...H.map(c=>c[0])),hy=Math.min(...H.map(c=>c[1]));
  const set=new Set(H.concat(G).map(c=>c[0]+','+c[1])),hset=new Set(H.map(c=>c[0]+','+c[1]));
  const dc=[],seen=new Set();
  for(const [x,y] of H.concat(G))for(let k=0;k<4;k++){const nx=x+GX[k],ny=y+GY[k],key=nx+','+ny;if(set.has(key)||seen.has(key))continue;seen.add(key);dc.push({x:nx,y:ny,house:hset.has(x+','+y)});}
  if(dg)dg=[dg[0][0]-mx,dg[0][1]-my,dg[1][0]-mx,dg[1][1]-my];
  return {kind,diag:dg,hx,hy,hw:Math.max(...H.map(c=>c[0]))-hx+1,hh:Math.max(...H.map(c=>c[1]))-hy+1,g:G,w:Math.max(...all.map(c=>c[0]))-mx+1,h:Math.max(...all.map(c=>c[1]))-my+1,dc};
}
// v45.1: contorno del giardino (gcells+ext) come poligoni in coordinate d'angolo di cella. Dove il bordo è a scaletta (almeno due gradini 1×1) diventa un taglio diagonale
// che passa per gli angoli rientranti: la staccionata e il terreno seguono la diagonale. Ritorna {loops:[[{x0,y0,x1,y1,skip,diag}]], cut:Map(cella -> [dx,dy] verso l'angolo tagliato)}.
const outlineCache=new WeakMap();
function lotOutline(b){
  const key=b.gcells.length+':'+b.ext.length+':'+b.door;
  const c0=outlineCache.get(b);if(c0&&c0.key===key)return c0.v;
  const Gs=new Set(b.gcells.concat(b.ext)),sk=new Set([b.door]);
  for(let yy=b.hy;yy<b.hy+b.hh;yy++)for(let xx=b.hx;xx<b.hx+b.hw;xx++)sk.add(yy*N+xx);
  const out=new Map(),E=[];
  const add=(x0,y0,x1,y1,skip)=>{const e={x0,y0,x1,y1,skip};E.push(e);const k=x0+','+y0;let l=out.get(k);if(!l){l=[];out.set(k,l);}l.push(e);};
  for(const c of Gs){const x=c%N,y=(c/N)|0;
    if(!Gs.has(c-N))add(x,y,x+1,y,sk.has(c-N));
    if(!Gs.has(c+1))add(x+1,y,x+1,y+1,sk.has(c+1));
    if(!Gs.has(c+N))add(x+1,y+1,x,y+1,sk.has(c+N));
    if(!Gs.has(c-1))add(x,y+1,x,y,sk.has(c-1));}
  const used=new Set(),raw=[];
  for(const e0 of E){if(used.has(e0))continue;
    const loop=[];let e=e0;
    while(e&&!used.has(e)){used.add(e);loop.push(e);
      const cand=(out.get(e.x1+','+e.y1)||[]).filter(f=>!used.has(f));
      if(!cand.length)break;
      if(cand.length===1)e=cand[0];
      else{const dx=e.x1-e.x0,dy=e.y1-e.y0;let best=cand[0],bs=-9;
        for(const f of cand){const fx=f.x1-f.x0,fy=f.y1-f.y0,cr=dx*fy-dy*fx,dt=dx*fx+dy*fy,sc=cr>0?2:dt>0?1:0;if(sc>bs){bs=sc;best=f;}}
        e=best;}
    }
    if(loop.length>=4)raw.push(loop);}
  const cut=new Map(),loops=[];
  const dirOf=e=>[e.x1-e.x0,e.y1-e.y0],crs=(a,b2)=>{const [ax,ay]=dirOf(a),[bx,by]=dirOf(b2);return ax*by-ay*bx;};
  const isU=e=>!e.skip&&Math.abs(e.x1-e.x0)+Math.abs(e.y1-e.y0)===1;
  for(const loop of raw){
    const n=loop.length;let st=-1;
    for(let i=0;i<n;i++){const a=loop[(i+n-1)%n],b2=loop[i];if(!(isU(a)&&isU(b2)&&crs(a,b2)!==0)){st=i;break;}}
    if(st<0){loops.push(loop.map(e=>({...e,diag:false})));continue;}
    const res=[];let cnt=0;
    while(cnt<n){
      const idx=(st+cnt)%n;let len=1,last=0;
      while(cnt+len<n){const a=loop[(idx+len-1)%n],b2=loop[(idx+len)%n];if(!(isU(a)&&isU(b2)))break;const c=crs(a,b2);if(c===0)break;const sg=c>0?1:-1;if(last!==0&&sg===last)break;last=sg;len++;}
      if(len>=4){
        const es=[];for(let k=0;k<len;k++)es.push(loop[(idx+k)%n]);
        const pts=[[es[0].x0,es[0].y0]];
        for(let k=1;k<len;k++){const a=es[k-1],b2=es[k],c=crs(a,b2),vx=a.x1,vy=a.y1;
          if(c<0)pts.push([vx,vy]); // angolo rientrante: resta
          else{ // angolo sporgente: tagliato; la cella d'angolo sposta dentro i suoi oggetti
            const [ax,ay]=dirOf(a),[bx,by]=dirOf(b2),cx=Math.floor(vx+0.5*(-ax+bx)),cy=Math.floor(vy+0.5*(-ay+by));
            cut.set(cy*N+cx,[ax-bx,ay-by]);}}
        pts.push([es[len-1].x1,es[len-1].y1]);
        for(let k=0;k<pts.length-1;k++){const dx=pts[k+1][0]-pts[k][0],dy=pts[k+1][1]-pts[k][1];res.push({x0:pts[k][0],y0:pts[k][1],x1:pts[k+1][0],y1:pts[k+1][1],skip:false,diag:dx!==0&&dy!==0});}
      }else for(let k=0;k<len;k++){const e=loop[(idx+k)%n];res.push({...e,diag:false});}
      cnt+=len;
    }
    loops.push(res);
  }
  const v={loops,cut};outlineCache.set(b,{key,v});return v;
}
const gardenFail=new Set();let gfStamp=-1;
function expandGarden(b){
  if(b.work)return false;
  // il giardino si allarga dalle sue celle di bordo (non da quelle verso la casa) fino alla strada/sentiero (meno di 3 tile = 9 celle) o al giardino di un vicino:
  // con una strada diagonale il bordo segue la diagonale. Dalla v32 funziona su giardini di forma qualsiasi e non supera 24 celle in tutto.
  const room=ROADMAX-b.gcells.length-b.ext.length;if(room<=0)return false;
  const G=b.gcells.concat(b.ext),lot=new Set(b.cells.concat(b.ext));
  const cands=[];
  for(let d=0;d<4;d++){
    const ux=GX[d],uy=GY[d],add=new Set();let minD=99;
    for(const c of G){
      const cx=c%N,cy=(c/N)|0;
      if(lot.has((cy+uy)*N+cx+ux)&&cx+ux>=0&&cx+ux<N)continue;
      if(b.diag&&diagVal(b,cx+ux+.5,cy+uy+.5)>0)continue;
      const walk=[];let hit=0;
      for(let s2=1;s2<=6;s2++){
        const x=cx+ux*s2,y=cy+uy*s2;
        if(x<0||y<0||x>=N||y>=N)break;
        const i=y*N+x;
        if(road[i]||plev[i]>=PATH){if(s2>1)hit=s2-1;break;}
        if(dist[i]!==1)break; // il giardino non esce dalla zona residenziale
        if(!road[i]&&plev[i]<PATH&&doorFree(i)&&foreignNear(i,b.id))break; // lascia una cella di passaggio verso gli altri lotti
        if(!doorFree(i)){
          if(occ[i]>0&&s2>1){const ob=buildings.get(occ[i]);if(ob&&ob.type==='house'&&ob.id!==b.id)hit=s2-1;}
          break;
        }
        walk.push(i);
      }
      if(hit){for(let k=0;k<hit;k++)add.add(walk[k]);minD=Math.min(minD,hit);}
    }
    if(add.size)cands.push({cells:[...add],sc:minD});
  }
  cands.sort((a,c)=>a.sc-c.sc);
  for(const c of cands){
    let cells=c.cells.filter(i=>!lot.has(i));
    if(cells.length>room)cells=cells.slice(0,room);
    if(!cells.length)continue;
    // v208: ogni prova di ampliamento è un flood-fill dell'intera mappa. Se è già fallita e gli edifici non sono cambiati (stesso occStamp), fallirebbe di nuovo: si salta.
    if(gfStamp!==occStamp){gardenFail.clear();gfStamp=occStamp;}
    const fkey=b.id+':'+cells.join(',');if(gardenFail.has(fkey))continue;
    if(!gardenThick(G.concat(cells))&&gardenThick(G))continue; // v86.2: l'ampliamento non deve trasformare il giardino in una striscia (controllo economico: prima del flood)
    if(!reachable(b.door,cells)){gardenFail.add(fkey);continue;}
    const xs=cells.map(i=>i%N),ys=cells.map(i=>(i/N)|0);
    if(centerCell()>=0&&!doorsAfterFlood(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys),cells)){gardenFail.add(fkey);continue;} // stesso flood appena fatto da reachable
    if(beginGardenWork(b,'ext',cells))return true;
  }
  return false;
}
// v43: il giardino cresce dalla casa cella per cella, come toft e croft medievali: la casa sta sul fronte (verso il sentiero, dove si apre la porta), l'orto/giardino
// si allunga DIETRO la casa con fronte stretto (poco oltre la larghezza della casa), il cortile davanti è piccolo. Si appoggia ai sentieri vicini e non tocca altri lotti.
// v83.1: un giardino è accettabile se quasi tutte le sue celle fanno parte di un blocco 2x2 di giardino (niente strisce sottili)
function gardenThick(g){
  const set=new Set(g);let ok=0;
  for(const c of g){const x=c%N,y=(c/N)|0;let in2=false;
    for(const[sx,sy]of[[0,0],[-1,0],[0,-1],[-1,-1]]){const x0=x+sx,y0=y+sy;if(x0<0||y0<0||x0+1>=N||y0+1>=N)continue;if(set.has(y0*N+x0)&&set.has(y0*N+x0+1)&&set.has((y0+1)*N+x0)&&set.has((y0+1)*N+x0+1)){in2=true;break;}}
    if(in2)ok++;}
  return ok>=g.length*0.75;
}
function growGarden(hcs,doorCell,hx,hy,hw,hh,target,seed,pp,start,minLen,selfId){
  for(let tr=0;tr<5;tr++){const r=growGarden1(hcs,doorCell,hx,hy,hw,hh,target,seed+tr*977,pp,start,minLen,selfId);if(r)return r;}
  return null;
}
function growGarden1(hcs,doorCell,hx,hy,hw,hh,target,seed,pp,start,minLen,selfId){
  let growSet=null;const g=start?start.slice():[],lot=new Set(hcs.concat(g)),cx=hx+(hw-1)/2,cy=hy+(hh-1)/2;
  const dxr=doorCell%N-cx,dyr=((doorCell/N)|0)-cy,horiz=Math.abs(dxr)>Math.abs(dyr);
  const ux=horiz?Math.sign(dxr):0,uy=horiz?0:Math.sign(dyr);        // verso il fronte (la porta)
  const hd=(horiz?hw:hh)/2,hwid=(horiz?hh:hw)/2;                  // mezza profondità e mezza larghezza della casa rispetto al fronte
  const nbr=(c,k)=>{const x=c%N;if(k===0)return x<N-1?c+1:-1;if(k===1)return x>0?c-1:-1;if(k===2)return c+N<N*N?c+N:-1;return c-N>=0?c-N:-1;};
  const okc=i=>{if(i<0||lot.has(i)||i===doorCell||!cellFree(i,1))return false;
    return !foreignNear(i,selfId||-1);};
  while(g.length<target){
    let best=-1,bs=1e9;const seen=new Set();
    for(const c of (g.length?g:hcs))for(let k=0;k<4;k++){ // il giardino resta in un pezzo solo: parte dalla casa e poi cresce da se stesso
      const i=nbr(c,k);if(i<0||seen.has(i))continue;seen.add(i);if(!okc(i))continue;
      const x=i%N,y=(i/N)|0,rx=x-cx,ry=y-cy,f=rx*ux+ry*uy,a=Math.abs(horiz?ry:rx);
      let nb=0;for(let m=0;m<4;m++){const j=nbr(i,m);if(j>=0&&lot.has(j))nb++;}
      // v83.1: niente strisce larghe una cella: si preferiscono le celle che si appoggiano al giardino già fatto e quelle che chiudono un blocco 2x2
      const gset=growSet||(growSet=new Set(g));let gn=0;for(let m=0;m<4;m++){const j=nbr(i,m);if(j>=0&&gset.has(j))gn++;}
      let sq=0;for(const[sx,sy]of[[1,1],[1,-1],[-1,1],[-1,-1]]){const xa=x+sx,ya=y+sy;if(xa<0||ya<0||xa>=N||ya>=N)continue;if(gset.has(y*N+xa)&&gset.has(ya*N+x)&&gset.has(ya*N+xa))sq=1;}
      const sc=hash(i,seed)*1.0-0.7*Math.min(2,gn)-(sq?1.6:0)+0.9*Math.max(0,a-(hwid+0.5))+(f>hd?2.6*(f-hd):0)+0.25*Math.max(0,-f-hd)+0.3*Math.hypot(rx,ry)-(nb-1)*0.55-(rect(pp,x-2,y-2,5,5)>0?1.2:0);
      if(sc<bs){bs=sc;best=i;}
    }
    if(best<0)break;
    lot.add(best);g.push(best);growSet.add(best);
  }
  return g.length>=(minLen||9)&&gardenThick(g)?g:null;
}
// v86.2: giardino sottile (case già salvate o ampliamenti passati): si allarga con celle libere affiancate alla striscia finché diventa largo almeno due celle
function thickenGarden(b){
  if(b.work||b.dens)return false;
  const G=b.gcells.concat(b.ext||[]),gs=new Set(G),lot=new Set(b.cells.concat(b.ext||[]));
  const room=Math.max(0,ROADMAX+6-G.length);if(room<=0)return false;
  const free=new Set();
  for(const c of G)for(let k=0;k<4;k++){const x=c%N+GX[k],y=((c/N)|0)+GY[k];if(x<0||y<0||x>=N||y>=N)continue;const i=y*N+x;
    if(lot.has(i)||dist[i]!==1||road[i]||plev[i]>=PATH||!doorFree(i)||i===b.door||foreignNear(i,b.id))continue;free.add(i);}
  const out=new Set();
  for(const i of free)for(let k=0;k<4;k++){const x=i%N+GX[k],y=((i/N)|0)+GY[k];if(x<0||y<0||x>=N||y>=N)continue;const j=y*N+x;
    if(!free.has(j))continue;
    for(const[px,py]of[[GY[k],GX[k]],[-GY[k],-GX[k]]]){const a2=(((i/N)|0)+py)*N+i%N+px,b2=(((j/N)|0)+py)*N+j%N+px;if(gs.has(a2)&&gs.has(b2)){out.add(i);out.add(j);}}}
  const cells=[...out].slice(0,Math.min(room,4));
  if(cells.length<2||!reachable(b.door,cells))return false;
  const xs=cells.map(i=>i%N),ys=cells.map(i=>(i/N)|0);
  if(!doorsOK(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys),cells))return false;
  return beginGardenWork(b,'ext',cells);
}
// v44: le celle di passaggio tra due lotti (a contatto con l'altro lotto) che per un anno intero nessuno ha calpestato diventano giardino
function claimLane(b){
  if(b.work)return false;
  const room=ROADMAX-b.gcells.length-b.ext.length;if(room<=0||S.t<YEARL)return false;
  const lot=new Set(b.cells.concat(b.ext)),cand=new Set();
  for(const c of b.gcells.concat(b.ext))for(let k=0;k<4;k++){
    const x=c%N+GX[k],y=((c/N)|0)+GY[k];if(x<0||y<0||x>=N||y>=N)continue;const i=y*N+x;
    if(lot.has(i)||dist[i]!==1||road[i]||plev[i]>=PATH||!doorFree(i)||!foreignNear(i,b.id))continue;
    if(S.t-lastStep[i]<YEARL)continue;
    cand.add(i);
  }
  const cells=[...cand].slice(0,Math.min(room,3));
  if(!cells.length)return false;
  if(!gardenThick(b.gcells.concat(b.ext,cells))&&gardenThick(b.gcells.concat(b.ext)))return false;
  if(gfStamp!==occStamp){gardenFail.clear();gfStamp=occStamp;}
  const fkey='L'+b.id+':'+cells.join(',');if(gardenFail.has(fkey))return false; // v208: stessa cache dei fallimenti di expandGarden
  if(!reachable(b.door,cells)){gardenFail.add(fkey);return false;}
  const xs=cells.map(i=>i%N),ys=cells.map(i=>(i/N)|0);
  if(centerCell()>=0&&!doorsAfterFlood(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys),cells)){gardenFail.add(fkey);return false;}
  return beginGardenWork(b,'ext',cells);
}
// v55: tende. I cittadini senza casa si costruiscono da soli una tenda (2 per tenda) vicino al centro del villaggio: la tenda è un cantiere come gli altri (il materiale lo porta chi costruisce).
// Appena tutti i suoi occupanti hanno una casa la tenda viene smontata e metà del materiale torna in magazzino.
const TENT_CAP=2;
// v177: il clero con un posto in un edificio sacro (cappella, chiesa, pieve, abbazia, cattedrale) vive e dorme lì, non in tenda né in una casa.
const sacredLodging=v=>{if(!v.cleric||!v.job)return null;const b=buildings.get(v.job);return b&&b.state==='done'&&CLERIC_BLD[b.type]?b:null;};
// v177: chi è senza casa (e non è del clero né sta ancora arrivando a piedi) prende il posto libero nella casa migliore per lui (vicina al lavoro, con i familiari): non resta in tenda se una casa ha posto.
function housePlace(){
  for(const v of villagers){
    if(v.home||v.cleric||v.newc||v.state==='away'||v.state==='war')continue;
    let best=null,bs=-1e9;
    for(const h of buildings.values()){
      if(h.type!=='house'||h.state!=='done'||h.members.length>=capMax(h)||h.attr<=-4.5)continue;
      let fam=0;for(const id of h.members){const o=vmap.get(id);if(o&&o.fam===v.fam)fam=3;}
      const sc=fitScore(h,v)+fam;if(sc>bs){bs=sc;best=h;}
    }
    if(!best)continue;
    v.home=best.id;best.members.push(v.id);v.tentId=0;v.duty=false;acc.attr=99;
    logV(v,'Trova posto in una casa e lascia la tenda.');
  }
}
function tentTick(){
  housePlace();
  const tents=[...buildings.values()].filter(b=>b.type==='tent');
  for(const t of tents){
    t.members=(t.members||[]).filter(id=>{const v=vmap.get(id);return v&&!v.home&&v.tentId===t.id&&!sacredLodging(v);});
    if(!t.members.length){
      const was=t.state==='done';
      for(const v of villagers)if(v.tentId===t.id)v.tentId=0;
      removeBuilding(t.id);
      if(was)tell('tentDown','Una famiglia ha lasciato la tenda per una casa: la tenda è stata smontata e metà del legno è tornato al magazzino.');
    }
  }
  const homeless=villagers.filter(v=>!v.home&&!sacredLodging(v)&&(!v.tentId||!buildings.get(v.tentId))).sort((a,b)=>(a.child?1:0)-(b.child?1:0)); // v79: anche i bambini senza casa (con la famiglia)
  if(!homeless.length)return;
  const adultsIn=t=>t.members.reduce((n,id)=>{const m=vmap.get(id);return n+(m&&!m.child?1:0);},0);
  const open=[...buildings.values()].filter(b=>b.type==='tent'&&adultsIn(b)<TENT_CAP);
  let pending=false;for(const b of buildings.values())if(b.type==='tent'&&b.state==='site')pending=true;
  for(const v of homeless){
    let t=v.child?(open.find(b=>b.members.some(id=>{const m=vmap.get(id);return m&&m.fam===v.fam;}))||open.find(b=>b.members.length)||[...buildings.values()].find(b=>b.type==='tent'&&b.members.length)):open.find(b=>adultsIn(b)<TENT_CAP);
    if(v.child&&!t)continue; // un bambino senza tenda aspetta che i genitori ne abbiano una
    if(!t){
      if(pending||uncommitted('wood')<BT.tent.cost.wood)break;
      const c=centerCell();if(c<0)break;
      const best=siteSearch('tent',0,{cell:c});if(!best)break;
      t=addBuilding('tent',best.x,best.y,false,{rot:best.r});t.members=[];open.push(t);pending=true;
    }
    t.members.push(v.id);v.tentId=t.id;
  }
}
// v61: zona ALTA DENSITÀ: case di mattoni addossate l'una all'altra (muri in comune), senza giardino; il cibo e la legna si prendono al magazzino
function trySpawnDense(){
  const t=BT.house;if(uncommitted('wood')<t.cost.wood||uncommitted('stone')<t.cost.stone)return false;
  let n=0,sx=0,sy=0;for(let i=0;i<N*N;i++)if(dist[i]===6){n++;sx+=i%N;sy+=(i/N)|0;}
  if(n<9)return false;
  const cc=centerCell(),cx0=cc>=0?cc%N:sx/n,cy0=cc>=0?(cc/N)|0:sy/n;
  const pp=buildSAT(i=>(road[i]||plev[i]>=PATH)?1:0),dn=buildSAT(i=>{const o=occ[i];if(o>0){const b2=buildings.get(o);return b2&&b2.dens?1:0;}return 0;});
  const HS=[[3,3],[4,3],[3,4],[4,4]];
  let [hw0,hh0]=HS[Math.floor(hash(S.t|0,31)*HS.length)];
  const top=[];
  for(let y=1;y<N-hh0-1;y++)for(let x=1;x<N-hw0-1;x++){
    if(((x*5+y*11+(S.t|0))%2)!==0)continue;
    let ok=true;for(let yy=0;yy<hh0&&ok;yy++)for(let xx=0;xx<hw0;xx++)if(!cellFree((y+yy)*N+x+xx,6)){ok=false;break;}
    if(!ok)continue;
    if(attr[(y+(hh0>>1))*N+x+(hw0>>1)]<-6)continue;
    let dr=-1,ds=-1e9;
    const per=[];for(let i2=0;i2<hw0;i2++)per.push([x+i2,y-1],[x+i2,y+hh0]);for(let j2=0;j2<hh0;j2++)per.push([x-1,y+j2],[x+hw0,y+j2]);
    for(const [dx,dy] of per){const i=dy*N+dx;if(!doorFree(i))continue;const adj=rect(pp,dx,dy,1,1)*3+rect(pp,dx-1,dy-1,3,3);const sc=adj*2+hash(dx,dy)*0.5;if(sc>ds){ds=sc;dr=i;}}
    if(dr<0)continue;
    const nbD=rect(dn,x-1,y-1,hw0+2,hh0+2),rdn=rect(pp,x-2,y-2,hw0+4,hh0+4);
    if(!nbD&&!rdn&&n>9&&top.length)continue;
    const sc=nbD*1.5+rdn*0.3-Math.hypot(x+hw0/2-cx0,y+hh0/2-cy0)*0.15+hash(x*3,y+(S.t|0))*2;
    if(top.length<8||sc>top[top.length-1].sc){top.push({sc,x,y,dr});top.sort((a,c)=>c.sc-a.sc);if(top.length>8)top.pop();}
  }
  for(const cd of top){
    const hcs=[];for(let yy=0;yy<hh0;yy++)for(let xx=0;xx<hw0;xx++)hcs.push((cd.y+yy)*N+cd.x+xx);
    if(!flood(hcs)||rs[cd.dr]!==rstamp||!doorsAfterFlood(cd.x,cd.y,cd.x+hw0-1,cd.y+hh0-1,hcs))continue;
    addBuilding('house',cd.x,cd.y,false,{w:hw0,h:hh0,hx:cd.x,hy:cd.y,hw:hw0,hh:hh0,gcells:[hcs[hcs.length-1]],gfull:true,shape:'rect',diag:null,door:cd.dr,crop:'dens',side:'none',pure:false,dens:true,variant:(hash(cd.x*11,cd.y*7)*4)|0});
    return true;
  }
  return false;
}
// v61: dal Borgo fortificato, in centro (zona iniziale) due case vicine possono fondersi: la famiglia dell'una si trasferisce in un'altra casa libera e il suo terreno va ad allargare il giardino dell'altra
const MERGE_COST={wood:8,stone:6};
function mergeTick(){
  const c=centerCell();if(c<0)return false;const cx=c%N,cy=(c/N)|0;
  const hs=[...buildings.values()].filter(b=>b.type==='house'&&!b.dens&&b.state==='done'&&!b.work&&b.gfull!==false&&Math.hypot(b.cell%N-cx,((b.cell/N)|0)-cy)<=28);
  if(hs.length<4)return false;
  const ord=hs.slice().sort((a,b2)=>hash(a.id,S.t|0)-hash(b2.id,S.t|0));
  for(const A of ord){
    const lotA=new Set(A.cells.concat(A.ext||[]));
    for(const B of ord){
      if(B===A||B.level>A.level)continue;
      const cb=B.cells.concat(B.ext||[]);let touch=false;
      for(const i of cb){const x=i%N,y=(i/N)|0;for(let k=0;k<4&&!touch;k++){const nx=x+GX[k],ny=y+GY[k];if(nx>=0&&ny>=0&&nx<N&&ny<N&&lotA.has(ny*N+nx))touch=true;}if(touch)break;}
      // v83.1: bastano anche lotti separati da una sola cella libera (la corsia di passaggio): quella cella viene annessa al giardino unico
      const bridge=[];
      if(!touch){const lotB=new Set(cb);
        for(const i of cb)for(let k=0;k<4;k++){const x=i%N+GX[k],y=((i/N)|0)+GY[k];if(x<0||y<0||x>=N||y>=N)continue;const j=y*N+x;
          if(lotA.has(j)||lotB.has(j)||occ[j]||dist[j]!==1||road[j]||plev[j]>=PATH||bridge.includes(j))continue;
          for(let m=0;m<4;m++){const x2=x+GX[m],y2=y+GY[m];if(x2>=0&&y2>=0&&x2<N&&y2<N&&lotA.has(y2*N+x2)){bridge.push(j);break;}}}
        if(!bridge.length)continue;}
      const mem=B.members.map(id=>vmap.get(id)).filter(Boolean);
      let tgt=null;
      if(mem.length){
        const head=mem.find(v=>v.id===B.head)||mem[0],base=fitScore(B,head);
        for(const h2 of buildings.values()){
          if(h2.type!=='house'||h2.state!=='done'||h2===A||h2===B||h2.work||h2.attr<=-4.5)continue;
          if(capOf(h2)-h2.members.length<mem.length)continue;
          const sc=fitScore(h2,head);if(sc>=base&&(!tgt||sc>tgt.sc))tgt={h:h2,sc};
        }
        if(!tgt)continue;
      }
      if(uncommitted('wood')<MERGE_COST.wood||uncommitted('stone')<MERGE_COST.stone)return false; // senza materiali non si parte
      for(const v of mem)transfer(v,B,tgt.h,'La sua casa sta per essere unita a quella accanto: si trasferisce.');
      const wing={x:B.hx,y:B.hy,w:B.hw,h:B.hh},cells=cb.filter(i=>!(i%N>=wing.x&&i%N<wing.x+wing.w&&((i/N)|0)>=wing.y&&((i/N)|0)<wing.y+wing.h)&&dist[i]===1).concat(bridge);
      removeBuilding(B.id,true);
      const gcells=cells.filter(i=>!occ[i]);
      for(let yy=wing.y;yy<wing.y+wing.h;yy++)for(let xx=wing.x;xx<wing.x+wing.w;xx++)occ[yy*N+xx]=A.id;
      for(const i of gcells)occ[i]=A.id;
      occStamp++;stCache=null;acc.attr=99;
      startHouseWork(A,'merge',MERGE_COST,26+4*(wing.w*wing.h>>2),{wing,cells:gcells});
      tell('mergeStart','Due case del centro si uniranno: i costruttori portano i materiali per costruire la nuova ala.');
      hooks.ground();
      return true;
    }
  }
  return false;
}
function trySpawnHouse(){
  const t=BT.house;if(uncommitted('wood')<t.cost.wood||uncommitted('stone')<t.cost.stone)return;
  let sx=0,sy=0,n=0,mk=0;for(let i=0;i<N*N;i++){if(dist[i]===3)mk++;if(dist[i]===1){sx+=i%N;sy+=(i/N)|0;n++;}}
  if(!n)return;sx/=n;sy/=n;
  let veg=0,eggs=0;
  let nh=0,nw=0,np=0;
  for(const b of buildings.values())if(b.type==='house'){nh++;if(b.dens)continue;if(b.crop==='eggs')eggs++;else if(b.crop!=='wood')veg++;if(b.crop==='wood')nw++;if(b.pure)np++;}
  const blk=buildSAT(i=>cellFree(i,1)?0:1),oc=buildSAT(i=>occ[i]>0?1:0),pp=buildSAT(i=>(road[i]||plev[i]>=PATH)?1:0);
  const picky=-1-hash(S.t|0,7)*5;
  const rnd=hash(S.t|0,11)*3;
  // v32: dimensioni e forma casuali. Casa da 3×3 a 6×4 (e ruotata); giardino di 9-24 celle: a lato, a L, a ferro di cavallo, intorno alla casa o triangolare
  const HS=[[3,3],[4,3],[4,4],[5,3],[5,4],[6,3],[6,4]];
  let [hw0,hh0]=HS[Math.min(HS.length-1,Math.floor(Math.pow(hash(S.t|0,23),1.4)*HS.length))];
  if(hw0!==hh0&&hash(S.t|0,29)<0.5)[hw0,hh0]=[hh0,hw0];
  const roadAt=(x,y,w,h)=>rect(pp,x,y,w,h);
  // v43: placement organico. La casa si appoggia a un sentiero con la porta verso di esso; il giardino non ha una forma predefinita: "cresce" dalla casa
  // riempiendo le celle libere vicine (preferisce quelle accanto ai sentieri, evita i vicini), così prende la forma dello spazio tra sentieri, alberi e altre case.
  // v58: le prime case stanno più distanti (3 celle libere intorno, NON riservate al giardino futuro); se non c'è posto ci si accontenta di 1
  for(const mg of [3,1])for(const tol of [picky,-6]){
    const top=[];
    for(let y=0;y<=N-hh0;y++)for(let x=0;x<=N-hw0;x++){
      if(((x*7+y*13+(S.t|0))%3)!==0)continue;
      if(attr[(y+(hh0>>1))*N+x+(hw0>>1)]<tol)continue;
      if(rect(blk,x,y,hw0,hh0))continue;
      if(rect(oc,x-mg,y-mg,hw0+2*mg,hh0+2*mg))continue;
      const A=(hw0+6)*(hh0+6);if(A-rect(blk,x-3,y-3,hw0+6,hh0+6)-hw0*hh0<14)continue; // spazio libero per il giardino
      let dr=-1,ds=-1e9,dadj=0;
      const per=[];for(let i2=0;i2<hw0;i2++){per.push([x+i2,y-1,Math.abs(i2-(hw0-1)/2)],[x+i2,y+hh0,Math.abs(i2-(hw0-1)/2)]);}
      for(let j2=0;j2<hh0;j2++){per.push([x-1,y+j2,Math.abs(j2-(hh0-1)/2)],[x+hw0,y+j2,Math.abs(j2-(hh0-1)/2)]);}
      for(const [dx,dy,off] of per){
        if(dx<0||dy<0||dx>=N||dy>=N)continue;
        const i=dy*N+dx;if(!doorFree(i))continue;
        const adj=roadAt(dx,dy,1,1)*3+rect(pp,dx-1,dy-1,3,3)+rect(pp,dx-2,dy-2,5,5)*0.3;
        const sc=-Math.hypot(dx-sx,dy-sy)*0.02+adj*2-off*0.25+hash(dx,dy)*0.5;
        if(sc>ds){ds=sc;dr=i;dadj=adj;}
      }
      if(dr<0)continue;
      const p=rect(pp,x-6,y-6,15,15)/3,q=rect(oc,x-6,y-6,15,15)/9;
      const sc=p*2+q-Math.hypot(x+hw0/2-sx,y+hh0/2-sy)/3*0.15+attr[(y+(hh0>>1))*N+x+(hw0>>1)]*1.5+hash(x*3,y+(S.t|0))*3+(dadj>0?4:0);
      if(top.length<10||sc>top[top.length-1].sc){top.push({sc,x,y,dr});top.sort((a,c)=>c.sc-a.sc);if(top.length>10)top.pop();}
    }
    for(const cd of top){
      const hcs=[];for(let yy=0;yy<hh0;yy++)for(let xx=0;xx<hw0;xx++)hcs.push((cd.y+yy)*N+cd.x+xx);
      let fullG0=S.rank>=4; // v61: dal Borgo fortificato le case nascono già col giardino completo...
      let gcs=growGarden(hcs,cd.dr,cd.x,cd.y,hw0,hh0,fullG0?9+Math.floor(hash(cd.x,cd.y+7)*10):4,(S.t|0)+cd.x*3,pp,null,fullG0?9:4); // v57: all'inizio solo un piccolo orto di 4 celle; v58: l'area del giardino futuro NON viene riservata
      if(!gcs&&fullG0){fullG0=false;gcs=growGarden(hcs,cd.dr,cd.x,cd.y,hw0,hh0,4,(S.t|0)+cd.x*3,pp,null,4);} // v173: ...se c'è spazio; altrimenti nasce una casa piccola con un orto di 4 celle
      if(!gcs)continue;
      const marks=hcs.concat(gcs),mxs=marks.map(i=>i%N),mys=marks.map(i=>(i/N)|0);
      const bx0=Math.min(...mxs),by0=Math.min(...mys),bx1=Math.max(...mxs),by1=Math.max(...mys);
      if(!flood(marks))continue;
      if(rs[cd.dr]!==rstamp||!doorsAfterFlood(bx0,by0,bx1,by1,marks))continue;
      // v23: circa il 12% delle case (una ogni 8) ha il giardino della legna: la sua coltura è la legna da ardere, al posto di ortaggi, uova o allevamento. La domanda di legna è piccola (1 al giorno per casa, solo d'inverno): con più giardini della legna non troverebbero chi baratta il cibo.
      // Serve una zona mercato (la famiglia baratta la legna con il cibo) e le prime due case coltivano cibo.
      const wood=mk>0&&nh>=2&&nw<Math.ceil((nh+1)*0.12)&&woodOK(cd.x,cd.y); // v81: la legna da ardere si raccoglie solo vicino a un bosco
      let crop=wood?'wood':veg<eggs?'veg':eggs<veg?'eggs':(hash(cd.x,cd.y)<.5?'veg':'eggs');
      // attività secondaria (indipendente dal giardino): pesca vicino all'acqua, caccia vicino a un bosco tranquillo; altrimenti nessuna
      const r=hash(cd.x*5,cd.y*3),r2=hash(cd.x*13,cd.y*5);let side='none';
      if(wood){/* v173: la casa della legna ha solo la sua specializzazione (nessuna pesca/caccia/bacche) */}
      else if(fishOK(cd.x,cd.y))side='fish';
      else if(huntOK(cd.x,cd.y)&&r<0.7)side='hunt';
      else if(r2<0.3&&berrySpot(cd.dr,36)>=0)side='berry'; // v122: circa il 30% delle altre case si specializza nella raccolta di bacche (se ci sono cespugli vicini)
      // circa il 35% dei giardini di cibo è "puro": non diventa mai allevamento né bottega (il giardino della legna è già fisso)
      const pt=(nh-nw+1)*0.35;
      const pure=!wood&&(np<pt-0.5||(np<pt+0.5&&hash(cd.x*3,cd.y*7)<0.5));
      if(pure&&crop==='eggs')crop='veg'; // un giardino fisso non ha galline né uova: solo orto e fiori
      addBuilding('house',bx0,by0,false,{w:bx1-bx0+1,h:by1-by0+1,hx:cd.x,hy:cd.y,hw:hw0,hh:hh0,gcells:gcs,gfull:fullG0,shape:'organic',diag:null,door:cd.dr,crop,side,pure,variant:(hash(cd.x*11,cd.y*7)*4)|0})
      return;
    }
  }
}
function nearDone(type,cell,r){
  const cx=cell%N,cy=(cell/N)|0;
  for(const b of buildings.values()){if(!isT(b,type)||b.state!=='done'||(type==='church'&&!b.workers.length))continue;if(Math.hypot(b.cell%N-cx,(b.cell/N|0)-cy)<=(type==='church'?SAC[b.type].r:r))return true;}
  return false;
}
function chooseTier(b,shopOnly){
  // v21: i giardini "puri" restano sempre orto o galline: niente allevamento e niente bottega
  if(b.pure||b.crop==='wood')return;
  const hs=[...buildings.values()].filter(h=>h.type==='house'&&h.state==='done'&&h!==b);
  const n=hs.length+1;
  const cnt=k=>hs.filter(h=>k==='herd'?h.crop==='herd':h[k]).length;
  const cap={herd:n*0.4+1,weave:Math.max(1,n*0.25),craft:Math.max(1,n*0.3),tailor:Math.max(1,n*0.2),bake:Math.max(1,n*0.25)};
  const pre={weave:b.level>=3&&countDone('sheepfold')>0,craft:b.level>=3&&countDone('mine')>0,tailor:b.level>=4&&hs.some(h=>h.weave),bake:b.level>=4&&countDone('mill')>0};
  const SHOP=['weave','craft','tailor','bake'];
  const MSG={weave:'Una famiglia ha messo su un telaio: il tessitore trasforma la lana in tessuto.',craft:'Una famiglia ha aperto una bottega di artigianato: lavora il ferro e consuma legna da ardere.',tailor:'Una famiglia ha aperto una sartoria: cuce abiti con il tessuto dei tessitori.',bake:'Una famiglia ha aperto un panificio: usa farina e legna da ardere.'};
  // il giardino (e le sue espansioni) segue sempre la coltura della casa
  if(shopOnly){}
  else if(b.crop==='herd'&&cnt('herd')+1>cap.herd){b.crop='veg';b.goods.veg=Math.max(b.goods.veg,2);tell('backveg','Troppi allevamenti: una famiglia è tornata a coltivare verdure.');}
  else if(b.crop!=='herd'&&b.level>=2){
    const c=cnt('herd');
    if((c===0&&Math.random()<0.8)||(c+1<=cap.herd&&Math.random()<0.4)){b.crop='herd';b.goods.meat=Math.max(b.goods.meat,2);tell('herd','Una famiglia ha trasformato il giardino in un piccolo allevamento di maiali e pecore.');}
  }
  // bottega: si lascia se mancano i presupposti o ce ne sono troppe uguali
  let cur=SHOP.find(k=>b[k])||null;
  if(cur&&(!pre[cur]||cnt(cur)+1>cap[cur])){b[cur]=false;tell('backgard','Troppe botteghe uguali: una famiglia è tornata a lavorare il giardino.');cur=null;}
  const needed=SHOP.filter(k=>k!==cur&&pre[k]&&cnt(k)===0);
  const free=SHOP.filter(k=>k!==cur&&pre[k]&&cnt(k)>0&&cnt(k)+1<=cap[k]);
  let pick=null;
  if(cur){if(needed.length&&Math.random()<0.4)pick=needed[(Math.random()*needed.length)|0];}
  else if(Math.random()>=0.25){
    if(needed.length)pick=needed[(Math.random()*needed.length)|0];
    else if(free.length&&Math.random()<0.6)pick=free[(Math.random()*free.length)|0];
  }
  if(pick){if(cur)b[cur]=false;b[pick]=true;tell(pick,MSG[pick]);}
}
function roomFor(b){return b.members.length<capOf(b);}
function adultsIn(b){let n=0;for(const id of b.members){const v=vmap.get(id);if(v&&!v.child)n++;}return n;}
// una famiglia con un solo adulto (vedovo, giovane) è più attraente per chi cerca casa: può nascere una nuova coppia
const lone=b=>adultsIn(b)===1?0.8:0;
function schooledIn(b){for(const id of b.members){const v=vmap.get(id);if(v&&v.schooled)return true;}return false;}
// felicità/benessere della casa (0-100) = quattro bisogni: cibo (30), casa (25: caldo, legna, quiete, spazio), acqua (25),
// chiesa (20, solo dal livello 2 in poi: ai livelli bassi non conta e il punteggio si calcola sugli altri tre)
function needsOf(b){
  const f=b.flags,ch=b.level>=2;
  // v93: con l'elemosina della chiesa (albero sacerdotale) chi ha una chiesa servita vicino riceve pane anche quando il cibo scarseggia
  const food=(f.food?20:0)+(b.hungry<10?10:0)+(!f.food&&f.church&&owns('c_alms')?8:0);
  const home=(f.heat?10:0)+8*Math.min(1,b.goods.firewood/fuelNeed())+(f.attr?4:0)+(b.members.length<=capOf(b)?3:0);
  const water=f.water?25:0,church=ch&&f.church?20:0;
  return {food,home,water,church,hasChurch:ch,max:ch?100:80};
}
function wellOf(b){const n=needsOf(b);return Math.round((n.food+n.home+n.water+n.church)/n.max*100);}
// felicità del singolo: quella della casa, corretta da malattia e carattere
// distanza casa-lavoro (v31): oltre COMMUTE_OK celle il lavoratore è scontento (COMMUTE_PEN punti per cella, al massimo COMMUTE_MAX)
const COMMUTE_OK=30,COMMUTE_PEN=0.4,COMMUTE_MAX=25;
const cellDist=(a,b)=>Math.hypot(a%N-b%N,((a/N)|0)-((b/N)|0));
function commuteOf(v){const h=v.home&&buildings.get(v.home),j=v.job&&buildings.get(v.job);return h&&j?cellDist(h.cell,j.cell):0;}
// quanto una casa conviene a chi la cerca: vicinanza al lavoro, pozzo, chiesa (dal livello 2), qualità
function fitScore(h,v){
  let s=h.well*0.05+h.attr*0.3;
  const jb=v&&v.job&&buildings.get(v.job);
  if(jb)s-=Math.min(80,cellDist(h.cell,jb.cell))*0.12;
  if(h.flags.water)s+=3;
  if(h.level>=2&&h.flags.church)s+=2.5;
  if(v&&!v.child){const lv=lvOf(v);if(h.level<lv)s-=2.5*(lv-h.level);else if(h.level===lv)s+=0.8;} // v175: casa all'altezza del rango
  return s;
}
function joyOf(v){
  const h=v.home&&buildings.get(v.home);
  let s=(!h||h.state!=='done')?(sacredLodging(v)?55:20):h.well; // v177: chi dorme nel suo edificio sacro ha un tetto
  if(v.ill)s-=15;
  {const cd=commuteOf(v);if(cd>COMMUTE_OK)s-=Math.min(COMMUTE_MAX,(cd-COMMUTE_OK)*COMMUTE_PEN);}
  if(h&&h.level>=2&&h.flags.church&&v.n.church>=40)s+=6+Math.round(STAIN_JOY*Math.min(1,(S.stock.stained|0)/STAIN_CAP)); // andare in chiesa consola
  for(const k of NK)if(v.n[k]<25)s-=(25-v.n[k])*0.4; // bisogni insoddisfatti pesano (fino a 10 punti ciascuno)
  {const lv=lvOf(v);if(lv>1){ // v175: il rango chiede una casa all'altezza e bisogni in più
    if(h&&h.state==='done'&&h.level<lv)s-=Math.min(14,7*(lv-h.level));
    s-=AMEN_PEN*lvLacks(v).length;}}
  if(h&&h.state==='done'){s+=LV_JOY[Math.min(5,Math.max(1,h.level|0))-1];s+=h.fun||0;s+=festJoy(h);if(h.level>=3&&h.goods.clothes>=1)s+=3;if(h.level>=3)s+=Math.round(TAP_JOY*tapCover());if(h.level>=2&&h.bath)s+=BATH_JOY;if((S.tourneyD|0)>0)s+=TOURN_JOY;if(h.level>=2&&h.walled)s+=WALL_JOY;s+=h.cj|0;s+=Math.round(SWEET_JOY*sweetCover());if(S.season===1)s+=Math.round(ICE_JOY*iceCover());s+=Math.round(SHOE_JOY*shoeCover())+Math.round(POT_JOY*potCover())+Math.round(CANDLE_JOY*candleCover());if(h.glazed)s+=GLASS_JOY;} // v32: taverna e sala delle feste vicine, abiti in casa
  s+=TAX_JOY[S.taxRate]||0; // v80: editto delle tasse (v127: vale anche quando riscuote il Centro)
  if(h&&(h.owed|0)>0&&wagePayer()==='town')s-=h.owed>=WAGE_OWE_CAP?15:h.owed>=11?10:4; // v80: stipendi arretrati
  if((v.sepD|0)>=SEP_GRACE)s-=Math.min(SEP_PEN,4+((v.sepD|0)-SEP_GRACE)*2); // v180: lontano dalla propria famiglia
  if(h&&(h.guestD|0)>=HOST_GRACE)s-=Math.min(HOST_PEN,2+((h.guestD|0)-HOST_GRACE)); // v180: ospitare a lungo chi non è di famiglia
  if(S.edicts.banalities)s-=BANAL_JOY; // v110: il canone pesa su tutti
  if(S.edicts.court)s-=COURT_UNEASE;   // v110: la gogna mette a disagio
  if(v.trait==='brontolone')s-=S.edicts.court?10:18; // v110: la gogna tempera i brontoloni
  else if(v.trait==='litigioso')s-=S.edicts.court?3:6;
  if(h){let q=0;for(const id of h.members){if(id===v.id)continue;const o=vmap.get(id);if(o&&o.trait==='litigioso')q++;}s-=Math.min(3,q)*(S.edicts.court?2:5);}
  return Math.max(0,Math.min(100,Math.round(s)));
}
// chi sa leggere e scrivere (scuola) lavora meglio (+25%) e a tavola consuma meno cibo (25% dei pasti non toglie nulla dalla scorta)
const EDU_WORK=1.25,EDU_SAVE=0.25;
// bravura (v32, rifatta nella v182): ogni abitante ha, per ogni mestiere (tipo di edificio) in cui ha lavorato, un valore da 0 a 100 (v.sk[tipo]).
// Cresce con le ore di lavoro: da incompetente a maestro in SK_DAYS giorni di lavoro. Se per SK_GRACE giorni non lo esercita scende piano (SK_DECAY punti al giorno),
// ma mai sotto l'ultima soglia raggiunta (v.skf[tipo]: 20, 40, 60, 80): chi è arrivato a 40 può salire fino a 59 e poi tornare a 40, non scendere sotto. Gli assunti da fuori partono da 100.
// La resa cresce con i punti: +SK_BONUS al massimo (continua, non più a gradini). Il livello (0-4) è la fascia di 20 punti: SKNAME.
const SK_DAYS=48,SK_STEP=20,SK_GRACE=DAY*6,SK_BONUS=0.48,SK_DECAY=20/(12*DAY),SK_UP=100/(SK_DAYS*DAY),SKMAX=4,SK_WORK=SK_BONUS/SKMAX;
const XPL=SK_STEP; // (nome mantenuto) punti per livello
const SKNAME=['Incompetente','Apprendista','Esperto','Provetto','Maestro'];
const skPts=(v,type)=>Math.min(100,Math.max(0,(v.sk&&v.sk[type])||0));
const skLevel=(v,type)=>Math.min(SKMAX,Math.floor(skPts(v,type)/SK_STEP));
const skMul=(v,type)=>1+SK_BONUS*skPts(v,type)/100;
const skFloorOf=pts=>Math.min(SK_STEP*SKMAX,Math.floor(pts/SK_STEP)*SK_STEP);
function skSet(v,type,pts){ // porta il mestiere almeno a pts (eredità, assunti da fuori) e alza la soglia minima
  if(!v.sk)v.sk={};if(!v.skf)v.skf={};if(!v.sku)v.sku={};
  v.sk[type]=Math.max(v.sk[type]||0,Math.min(100,pts));v.skf[type]=Math.max(v.skf[type]||0,skFloorOf(v.sk[type]));v.sku[type]=S.t;
}
function skConv(sk){const o={};if(sk)for(const k in sk)o[k]=Math.min(100,(sk[k]||0)/(SK_DAYS*DAY)*100);return o;} // salvataggi vecchi: secondi di lavoro -> punti

// v175: LIVELLI DELL'ABITANTE (ceti). Ogni adulto ha un livello 1-5 (v.lv): Contadino, Artigiano, Mercante, Notabile, Imprenditore.
// Il livello aggiunge bisogni (AMEN) oltre a quelli base (acqua, cibo, riposo, tetto; chiesa e compagnia dal 2). Ogni luogo di lavoro ha il suo livello (WORKLV):
// si rende al meglio nel luogo del proprio livello, meno in uno di livello diverso. Il livello 5 non lavora: spende nelle botteghe e incassa dalle filiere.
// REGOLA DI LAVORO: ogni edificio nuovo va registrato in WORKLV (se ha addetti), in AMEN (se soddisfa un bisogno di ceto) o in LV_OTHER; tests/ceti.js lo verifica.
const CETO=['Contadino','Artigiano','Mercante','Notabile','Imprenditore'],LVMAX=5;
const WORKLV={};
for(const [lv,list] of [
  [1,'wood quarry mine forester sheepfold fisher hunter claypit charcoal saltworks orchard apiary fishpond dovecote retting store granary'],
  [2,'mill carpenter mason smithy bakery weaver tailor ropewalk dyehouse shipyard smelter brickworks limekiln butcher smokehouse dairy chandler soapery distillery windmill oilpress papermill parchmenter fullery potter glassworks stable spinnery hammer blastfurnace brewery tannery cobbler sawmill cooper wheelwright winery cheesecave creamery jamhouse basketmaker saddlery furrier nailery stonecarver pastry netmaker icehouse noria weir aqueduct paver mortarworks beammaker palisader farrier tilemaker alumworks gravecarver bowyer armory plasterer gatesmith bridgewright'],
  [3,'inn tavern mercery herbalist surgeon infirmary tapestry stainedglass illuminator clockmaker bellfoundry'],
  [4,'taxoffice hall school chapel church parish abbey cathedral mint barracks']])for(const t of list.split(' '))WORKLV[t]=lv;
WORKLV.guildhall=4;
WORKLV.tilt=4;
WORKLV.poststation=3;
WORKLV.bathhouse=3;
// bisogni aggiuntivi per livello: coperti se entro r celle dalla casa c'è un edificio finito (e, se ha addetti, almeno uno al lavoro)
const AMEN={
  chiesa:{lv:2,n:'Chiesa vicina (con un prete)',types:'church chapel parish abbey cathedral'.split(' '),r:54},
  svago:{lv:2,n:'Piazza, lavatoio o giochi per ritrovarsi',types:'plaza washhouse swing games'.split(' '),r:60},
  goods:{lv:3,n:'Beni lavorati (merceria, forno, sartoria…)',types:'mercery tailor bakery cobbler weaver stall'.split(' '),r:50},
  ritrovo:{lv:4,n:'Locanda o taverna',types:'inn tavern brewery winery distillery'.split(' '),r:55},
  cura:{lv:4,n:'Cure (erborista, cerusico, ospizio, bagni)',types:'herbalist surgeon infirmary bathhouse'.split(' '),r:60},
  sicurezza:{lv:4,n:'Sicurezza (torre, caserma o mura)',types:'watchtower barracks walls keep'.split(' '),r:70},
  culto:{lv:5,n:'Cattedrale, abbazia o pieve',types:'cathedral abbey parish'.split(' '),r:90},
  fasto:{lv:5,n:"Statue, feste, tornei e opere d'arte",types:'statue hall carousel tapestry stainedglass clockmaker tilt'.split(' '),r:70}
};
// edifici che non danno lavoro né bisogni di ceto: servizi già contati altrove (pozzo, chiesa, piazza…) o strutture di base
const LV_OTHER=new Set('house tent well farm cemetery flowers plaza swing washhouse games curtain cornertower castlegate'.split(' '));
const AMEN_PEN=5,LV_XP=[0,DAY*2,DAY*3,DAY*4,DAY*5],LV_FIT=[1,0.85,0.7,0.55,0.45],LORD_PER=0.25,LORD_CAP=8,LORD_SPEND=5,LORD_RATIO=14;
const lvOf=v=>(v.lv>=1?v.lv|0:1);
function nearTypes(types,cell,r){
  const cx=cell%N,cy=(cell/N)|0;
  for(const o of buildings.values()){
    if(o.state!=='done'||!types.includes(o.type))continue;
    if(BT[o.type].slots>0&&!o.workers.length)continue;
    if(Math.hypot(o.cell%N-cx,(o.cell/N|0)-cy)<=r)return true;
  }
  return false;
}
function amenOf(b){const r={};for(const k in AMEN)r[k]=nearTypes(AMEN[k].types,b.cell,AMEN[k].r);return r;}
// bisogni di ceto non soddisfatti per un abitante (nomi)
function lvLacks(v){
  const h=v.home&&buildings.get(v.home),lv=lvOf(v),out=[];
  if(!h||h.state!=='done'||!h.am)return out;
  for(const k in AMEN)if(AMEN[k].lv<=lv&&h.am[k]===false)out.push(AMEN[k].n);
  return out;
}
// resa del lavoro: 100% nel luogo del proprio livello, meno in uno di livello diverso
function lvFit(v){
  const b=v.job&&buildings.get(v.job);if(!b||v.cleric)return 1;
  const w=WORKLV[b.type];if(!w)return 1;
  return LV_FIT[Math.min(LV_FIT.length-1,Math.abs(lvOf(v)-w))];
}
function lvChange(v,n,msg){
  v.lv=n;v.lx=0;v.lowT=0;logV(v,msg+' Ora è '+CETO[n-1].toLowerCase()+' (livello '+n+').');
  S.lvMoves=(S.lvMoves|0)+1;acc.attr=99;
}
// catena di progresso (v176): lavoro migliore -> stipendio più alto -> casa migliore -> nuovi bisogni da soddisfare -> livello.
// Lavorare in un posto di livello superiore NON alza il livello: lo rende un aspirante (paga di più, la famiglia può puntare a una casa migliore).
const jobLvOf=v=>{const jb=v.job&&buildings.get(v.job);return jb&&jb.state==='done'?(WORKLV[jb.type]||0):0;};
const isAspirant=v=>!v.child&&!v.cleric&&lvOf(v)<LVMAX-1&&jobLvOf(v)>lvOf(v);
// stato dei requisiti per salire al livello successivo
function lvNext(v){
  const lv=lvOf(v),h=v.home&&buildings.get(v.home),t=lv+1,r={lv,target:t,job:true,house:true,needs:[],ok:false};
  if(v.child||lv>=LVMAX)return r;
  r.job=t>=LVMAX?true:jobLvOf(v)>=t;                         // lavoro migliore (e quindi paga migliore)
  r.house=!!h&&h.state==='done'&&h.level>=t;                  // casa del livello nuovo
  if(h&&h.state==='done'&&h.am)for(const k in AMEN)if(AMEN[k].lv===t&&h.am[k]===false)r.needs.push(AMEN[k].n); // bisogni nuovi
  r.ok=r.job&&r.house&&r.needs.length===0&&v.joy>=60;
  return r;
}
function lvTick(v){
  if(v.child||v.cleric)return;
  if(!(v.lv>=1)){const h0=v.home&&buildings.get(v.home);v.lv=Math.max(1,Math.min(4,(h0?h0.level:1)-1));v.lx=0;} // salvataggi precedenti: il rango segue la casa
  if(v.joy<30)v.lowT=(v.lowT|0)+1;else v.lowT=Math.max(0,(v.lowT|0)-1);
  if(v.lowT>=DAY*3&&v.lv>1){lvChange(v,v.lv-1,'Scontento da troppo tempo: rinuncia al suo rango.');return;}
  if(v.lv>=LVMAX)return;
  if(v.ill||v.inside)return;
  const r=lvNext(v);
  if(!r.ok){v.lx=Math.max(0,(v.lx||0)-0.5);return;}          // se i requisiti vengono meno il progresso cala piano
  v.lx=(v.lx||0)+1;
  if(v.lx<LV_XP[v.lv])return;                                 // i nuovi bisogni vanno soddisfatti per un po'
  const h=v.home&&buildings.get(v.home);
  if(r.target>=LVMAX){
    let lords=0,ad=0;for(const o of villagers){if(o.child)continue;ad++;if(lvOf(o)>=LVMAX)lords++;}
    if(lords>=Math.floor(ad/LORD_RATIO))return; // pochi imprenditori: uno ogni LORD_RATIO adulti
    lvChange(v,LVMAX,'Ha fatto fortuna: smette di lavorare e vive delle sue imprese.');
    if(v.job){abortTask(v);release(v.id);v.job=null;v.state='idle';v.moving=false;}
    tell('lord',"Un abitante è diventato imprenditore (livello 5): non lavora più, spende nelle botteghe e incassa dalle filiere del paese, ma pretende un palazzo, una cattedrale e un po' di fasto.","good");
    return;
  }
  lvChange(v,r.target,'Ha un lavoro migliore, una casa migliore e i nuovi bisogni soddisfatti: sale di rango.');
  tell('lvUp','Un abitante è salito di livello: aveva un lavoro migliore (paga più alta), una casa migliore e i suoi nuovi bisogni soddisfatti. Ora ne ha altri (chiesa, beni lavorati, locande…).','good');
}
// incassi e spese giornaliere degli imprenditori: guadagnano dalle filiere (botteghe con addetti) e spendono nelle botteghe del paese
function lordDayTick(n){
  let chains=0;
  for(const b of buildings.values())if(b.state==='done'&&(WORKLV[b.type]===2||WORKLV[b.type]===3)&&b.workers.length)chains++;
  for(const v of villagers){
    if(v.child||lvOf(v)<LVMAX)continue;
    const h=v.home&&buildings.get(v.home);if(!h||h.state!=='done')continue;
    const inc=Math.min(LORD_CAP,Math.ceil(chains*LORD_PER))*n;
    h.cash=(h.cash|0)+inc;
    const sp=Math.min(h.cash|0,LORD_SPEND*n);h.cash-=sp;S.coins+=sp;
    if(!S.fin)S.fin=mkFin();
    S.fin.lordInc=(S.fin.lordInc|0)+inc;S.fin.lux=(S.fin.lux|0)+sp;
  }
}
// una famiglia in una casa di livello più basso del proprio abitante di rango più alto: o la casa sale, o lui si trasferisce
function lvHousing(b,m){
  if(Math.random()>0.003)return;
  const want=v=>isAspirant(v)?lvOf(v)+1:lvOf(v);   // livello di casa a cui punta: l'aspirante vuole quella del livello successivo
  const cand=m.filter(v=>!v.child&&!v.cleric&&want(v)>b.level&&!v.ill&&(v.moveT||0)<S.t&&(v.state==='idle'||v.state==='wait'||v.state==='tend')&&!v.carry);
  if(!cand.length)return;
  cand.sort((a,c)=>want(c)-want(a));const v=cand[0],w=want(v);
  // a) convince la famiglia a migliorare la casa (costa di più): se ha già quasi tutti i requisiti la spinta accelera i lavori
  if(b.okUp&&b.level<MAXLV&&!b.work&&w>=b.level+1){b.up=Math.min(24,b.up+4);tell('lvPush',"Un abitante con un lavoro migliore o di rango più alto convince la famiglia a migliorare la casa: costa di più, ma la casa deve essere all'altezza.");return;}
  // b/c) cerca una casa all'altezza, meglio se ci vivono già abitanti dello stesso livello
  let best=null,bs=-1e9;
  for(const h2 of buildings.values()){
    if(h2.type!=='house'||h2.state!=='done'||h2===b||h2.level<w||h2.members.length>=capOf(h2)||h2.attr<=-4.5)continue;
    const d=cellDist(h2.cell,b.cell);if(d>120)continue;
    let peers=0;for(const id of h2.members){const o=vmap.get(id);if(o&&!o.child&&lvOf(o)>=w-1)peers++;}
    const sc=peers*3+fitScore(h2,v)*0.3-d*0.01-(h2.level-w)*0.5;
    if(sc>bs){bs=sc;best=h2;}
  }
  if(!best)return;
  v.moveT=S.t+DAY*4;transfer(v,b,best,"Si trasferisce in una casa all'altezza del suo lavoro e del suo rango.");
  S.moves++;tell('lvMove','Un abitante con un lavoro migliore o di rango alto lascia una casa troppo modesta e si trasferisce dove vive gente del suo livello.');
}
function skillTick(v){
  if(v.child)return;
  if(!v.sk)v.sk={};if(!v.skf)v.skf={};if(!v.sku)v.sku={};
  const jb=v.job&&buildings.get(v.job);
  if(jb&&!v.ill&&!LIFEST.has(v.state)&&!v.inside){  // pratica il mestiere: la bravura sale
    const t=jb.type,before=skLevel(v,t);
    v.sk[t]=Math.min(100,(v.sk[t]||0)+SK_UP);v.sku[t]=S.t;
    const f=skFloorOf(v.sk[t]);if(f>(v.skf[t]||0))v.skf[t]=f;
    const after=skLevel(v,t);
    if(after>before){logV(v,'Diventa '+SKNAME[after].toLowerCase()+' come '+TRADENAME[t]+' ('+Math.round(v.sk[t])+' punti su 100).');if(after>=SKMAX)tell('master','Un abitante è diventato maestro del suo mestiere: lavora molto meglio e chi ha quel mestiere lo riprende volentieri.');}
  }
  // i mestieri non esercitati da troppo tempo calano, ma non sotto l'ultima soglia raggiunta
  for(const k in v.sk){
    if(jb&&jb.type===k)continue;
    const fl=v.skf[k]||0;if(v.sk[k]<=fl)continue;
    if(S.t-(v.sku[k]||0)>SK_GRACE)v.sk[k]=Math.max(fl,v.sk[k]-SK_DECAY);
  }
}
const SK_PRIO=120; // v182: peso di un punto di bravura nella scelta di chi lavora in un edificio (100 punti = 12000, come una distanza molto grande)
const jobSkill=v=>{const jb=v.job&&buildings.get(v.job);return jb?skLevel(v,jb.type):0;};
const jobMul=v=>{const jb=v.job&&buildings.get(v.job);return jb?skMul(v,jb.type):1;}; // v182: resa continua con i punti
// ---- bisogni per abitante (v58) ----
// Ogni abitante ha indicatori 0-100 che calano nel tempo, ciascuno con un proprio decadimento: giorni (di DAY secondi) per scendere da 100 a 20.
// Sotto NEED_LOW cerca di soddisfare il bisogno; completato, torna a 100. Acqua, cibo e riposo sono quotidiani; chiesa e compagnia hanno ritmi più lunghi.
const NEEDS={water:{days:0.8,n:'Acqua'},food:{days:1.0,n:'Cibo'},rest:{days:0.75,n:'Riposo'},church:{days:4,n:'Chiesa'},social:{days:6,n:'Compagnia'}};
const NEED_LOW=20,BEDTIME=65,NK=Object.keys(NEEDS),REST_REC=100/(0.4*DAY);
const LIFEST=new Set(['toHomeLife','sleep','eat','toWell','draw','toChurch','pray','toPlaza','chat','toStoreSleep','wait','idle']);
function needsTick(v,hasPlaza){
  if(v.state==='away')return; // v139: in missione i bisogni sono a carico del paese che aiuta
  const n=v.n,h=v.home&&buildings.get(v.home),sl=v.state==='sleep',c=80/DAY*v.nv;
  const act=(v.state==='chop'||v.state==='mine'||v.state==='till'||v.state==='build')?1.3:1;
  const circ=S.ph==='night'?2.2:S.ph==='evening'?1.5:S.ph==='meal'?1:0.8; // di notte si è più stanchi
  n.food=Math.max(0,n.food-c/NEEDS.food.days*(sl?0.5:1)*act);
  n.water=Math.max(0,n.water-c/NEEDS.water.days*(sl?0.5:1)*act);
  if(!sl)n.rest=Math.max(0,n.rest-c/NEEDS.rest.days*circ*act);
  if(h&&h.state==='done'&&(h.level>=2||lvOf(v)>=2))n.church=Math.max(0,n.church-c/(NEEDS.church.days*(1+ALTAR_HOLD*altarCover())));else n.church=100; // la chiesa conta dal livello 2
  if(hasPlaza&&lvOf(v)>=2)n.social=Math.max(0,n.social-c/NEEDS.social.days);else n.social=100;
  if(!h||h.state!=='done'){n.food=Math.max(n.food,30);n.water=Math.max(n.water,30);} // chi non ha casa si arrangia
}
function pickNeed(v,onlyHome){
  // la sera e la notte si va a letto già a riposo medio (65%): è l'ora di dormire; di giorno solo quando si è davvero stanchi (20%)
  const bed=S.ph==='night'||S.ph==='evening';
  let bk=null,bm=1e9;
  for(const k of NK){
    if(onlyHome&&k!=='food'&&k!=='rest')continue;
    const lim=k==='rest'&&bed?BEDTIME:NEED_LOW,val=v.n[k];
    if(val<lim&&((v.nc&&v.nc[k])||0)<=S.t&&val-lim<bm){bm=val-lim;bk=k;}
  }
  return bk;
}
const needCool=(v,k,sec)=>{if(!v.nc)v.nc={};v.nc[k]=S.t+sec;};
function nearTo(v,type,cell,maxd,state){
  const t=nearestOf(type,cell,maxd);if(!t||!route(v,t.cell,t.id))return false;v.state=state;return true;
}
// prova a soddisfare un bisogno; true se ha iniziato un'azione
function doNeed(v,k,h){
  const home=h&&h.state==='done';
  switch(k){
    case 'food':if(home&&goHome(v,'eat'))return true;needCool(v,k,DAY*0.15);return false;
    case 'rest':
      if(home&&goHome(v,'sleep'))return true;
      {const sb=sacredLodging(v);if(sb&&(v.cell===sb.entrance||route(v,sb.cell,sb.id))){v.state='toStoreSleep';if(v.cell===sb.entrance){v.inside=true;v.state='sleep';}return true;} // v177: il clero dorme nel suo edificio sacro
       const tn=v.tentId&&buildings.get(v.tentId);if(tn&&tn.state==='done'&&route(v,tn.cell,tn.id)){v.state='toStoreSleep';return true;}
       const st=nearestStore(v.cell);if(st&&route(v,st.cell,st.id)){v.state='toStoreSleep';return true;}}
      v.inside=false;v.state='sleep';v.moving=false;return true; // dorme dove si trova
    case 'water':if(nearTo(v,'well',home?h.cell:v.cell,105,'toWell'))return true;v.n.water=Math.max(v.n.water,45);return false; // senza pozzo: acqua di botte
    case 'church':if(home&&h.level>=2&&nearTo(v,'church',h.cell,105,'toChurch'))return true;needCool(v,k,DAY*0.5);return false;
    case 'social':
      if(castleOn()&&Math.random()<0.5){const kp=buildings.get(S.castle.keep);if(kp&&kp.state==='done'&&cellDist(v.cell,kp.cell)<=105){const c=courtSpot(kp);if(c>=0&&route(v,c,0)){v.state='toPlaza';return true;}}} // v207: il cortile del castello è aperto: si va a chiacchierare anche lì
      if(nearTo(v,'plaza',home?h.cell:v.cell,105,'toPlaza'))return true;needCool(v,k,DAY*0.5);return false;
  }
  return false;
}
// v65: in una bottega con almeno un addetto istruito tutti rendono il 30% in più (EDU_BLD); fuori dalle botteghe (famiglia, giardino) resta il +25% personale
function eduBld(b){if(!b)return 1;if(!b.workers.length)return 0;for(const id of b.workers){const w=vmap.get(id);if(w&&w.schooled)return EDU_BLD;}return 1;}
const eduMul=v=>{const b=v.job&&buildings.get(v.job),e=b?eduBld(b):0;return e?e:v.schooled?EDU_WORK:1;};
const hpOf=v=>v.hp===undefined?100:v.hp;
const workRate=v=>(S.stock.clock?1+CLOCK_WORK:1)*(hpOf(v)<100?0.6+0.4*hpOf(v)/100:1)*(v.trait==='pigro'?0.6:1)*(v.joy<35?0.8:1)*eduMul(v)*jobMul(v)*lvFit(v)*(v.job?condF(buildings.get(v.job)):1);
const BIRTH_AGE=42,BIRTH_KIDS=4,BIRTH_OVER=1;
function birthTick(b){
  if(S.t<b.birthT)return;
  const bonus=S.edicts.birthBonus;
  b.birthT=S.t+DAY*(bonus?(1+Math.random()*2):(2+Math.random()*3));
  // v205.1: i figli nascono solo se in casa c'è posto (al massimo BIRTH_OVER=1 oltre i posti, prima +2), solo finché la coppia è fertile
  // (BIRTH_AGE) e sempre più di rado quanti più figli ci sono già (al massimo BIRTH_KIDS contemporaneamente)
  if(b.members.length>=capOf(b)+BIRTH_OVER||b.hungry>=30||!b.flags.heat||b.well<30)return;
  const ad=b.members.map(id=>vmap.get(id)).filter(v=>v&&!v.child&&v.age>=17&&v.age<BIRTH_AGE&&!v.ill&&!v.cleric);
  const kidsN=b.members.reduce((n,id)=>{const m=vmap.get(id);return n+(m&&m.child?1:0);},0);
  if(ad.length<2||kidsN>=BIRTH_KIDS||Math.random()>(bonus?0.9:0.7)*(1-kidsN/BIRTH_KIDS))return;
  const hd=b.head&&vmap.get(b.head);
  const pt=[ad[0].trait,ad[1].trait].filter(Boolean);
  const c=addVillager(cx2w(b.door%N),cy2w((b.door/N)|0),0,hd?hd.fam:undefined,pt.length&&Math.random()<0.35?pt[(Math.random()*pt.length)|0]:rollTrait());c.home=b.id;b.members.push(c.id);S.births++;
  const r=reg.get(c.id);r.par=[ad[0].id,ad[1].id];
  for(const p of [ad[0],ad[1]]){const pr=reg.get(p.id);if(pr)pr.kids.push(c.id);}
  logV(c,'Nato da '+ad[0].name+' e '+ad[1].name+'.'+(c.trait?' Carattere: '+TRAITS[c.trait].n.toLowerCase()+'.':''));
  tell('birth','È nato un bambino! I figli crescono, vanno a scuola (se c\'è un maestro) e a 14 anni diventano adulti.','good');
}
function transfer(v,from,to,msg){
  abortTask(v);
  from.members=from.members.filter(id=>id!==v.id);
  to.members.push(v.id);v.home=to.id;v.duty=false;
  if(from.head===v.id)from.head=null;
  logV(v,msg);acc.attr=99;v.sepD=0;
}
// i giovani adulti lasciano una casa affollata per cercarne un'altra: così nascono nuove famiglie
function tryMoveOut(b,m){
  if(Math.random()>0.006)return;
  const ad=m.filter(v=>!v.child);
  if(b.members.length<=capMax(b)&&ad.length<3)return;
  const cand=ad.filter(v=>v.age>=18&&v.age<40&&v.id!==b.head&&!v.ill&&(v.moveT||0)<S.t&&(v.state==='idle'||v.state==='wait'||v.state==='tend')&&!v.carry);
  if(!cand.length)return;
  cand.sort((a,c)=>a.age-c.age);const v=cand[0];
  let best=null,bs=-1e9;
  for(const h2 of buildings.values()){
    if(h2.type!=='house'||h2.state!=='done'||h2===b||h2.members.length>=capOf(h2)||h2.attr<=-4.5)continue;
    const d=Math.hypot(h2.cell%N-b.cell%N,(h2.cell/N|0)-(b.cell/N|0));if(d>110)continue;
    const nad=adultsIn(h2),sc=(nad===1?3:nad===0?1:0.3)-d*0.01+fitScore(h2,v)*0.3;
    if(sc>bs){bs=sc;best=h2;}
  }
  if(!best)return;
  v.moveT=S.t+DAY*4;v.indep=true;transfer(v,b,best,'Lascia la casa di famiglia e si trasferisce in un\'altra casa.');
  S.moves++;tell('moveout','Un giovane adulto ha lasciato la casa di famiglia per cercarne un\'altra: così nascono nuove famiglie.');
}
// chi lavora lontano da casa (o vive senza pozzo/chiesa vicini) cerca una casa più comoda con posto libero
function tryCloser(b,m){
  if(Math.random()>0.004||adultsIn(b)<2)return;
  const needy=!b.flags.water||(b.level>=2&&!b.flags.church);
  const cand=m.filter(v=>!v.child&&!v.ill&&v.id!==b.head&&(v.moveT||0)<S.t&&(v.state==='idle'||v.state==='wait'||v.state==='tend')&&!v.carry&&(commuteOf(v)>COMMUTE_OK||needy));
  if(!cand.length)return;
  cand.sort((a,c)=>commuteOf(c)-commuteOf(a));const v=cand[0];
  let best=null,bs=fitScore(b,v)+2.5;
  for(const h2 of buildings.values()){
    if(h2.type!=='house'||h2.state!=='done'||h2===b||h2.members.length>=capOf(h2)||h2.attr<=-4.5)continue;
    const sc=fitScore(h2,v);if(sc>bs){bs=sc;best=h2;}
  }
  if(!best)return;
  v.moveT=S.t+DAY*4;v.indep=true;transfer(v,b,best,'Si trasferisce in una casa più comoda'+(v.job?', più vicina al lavoro':'')+'.');
  S.moves++;tell('closer','Una famiglia si è trasferita in una casa più vicina al lavoro e ai servizi (pozzo, chiesa): chi lavora lontano da casa è scontento.');
}
function orphanCare(b,m){
  let best=null,bs=1e9;
  for(const h2 of buildings.values()){
    if(h2.type!=='house'||h2.state!=='done'||h2===b)continue;
    if(adultsIn(h2)<1||h2.members.length+m.length>capOf(h2)+2)continue;
    const d=Math.hypot(h2.cell%N-b.cell%N,(h2.cell/N|0)-(b.cell/N|0));if(d<bs){bs=d;best=h2;}
  }
  if(!best)return;
  for(const v of m)transfer(v,b,best,'Rimasto senza adulti in casa, è accolto da un\'altra famiglia.');
  tell('orphan','Dei bambini sono rimasti senza adulti: un\'altra famiglia li ha accolti.');
}
// mestiere di famiglia: quello degli adulti di casa (o del defunto, se non ce ne sono)
function famTrade(h){
  const cnt={};let best=null,bn=0;
  for(const id of h.members){const x=vmap.get(id);if(x&&!x.child&&x.trade){cnt[x.trade]=(cnt[x.trade]||0)+1;if(cnt[x.trade]>bn){bn=cnt[x.trade];best=x.trade;}}}
  return best||h.legacy||null;
}
// eredità: capofamiglia, posto di lavoro e mestiere passano a un familiare adulto
function inherit(v,h,jobId,wasHead){
  if(!h)return;
  const ms=h.members.map(id=>vmap.get(id)).filter(x=>x&&!x.child).sort((a,b)=>b.age-a.age);
  if(v.trade&&!v.child)h.legacy=v.trade;
  const heir=ms.find(x=>!x.ill)||ms[0]||null;
  if(!heir)return;
  if(wasHead){h.head=heir.id;S.inherits++;logV(heir,'Diventa capofamiglia dopo la morte di '+v.name+'.');tell('heirhead','Il capofamiglia è morto: il ruolo passa al più anziano degli adulti di casa.');}
  const jb=jobId&&buildings.get(jobId);
  const jh=jb&&CLERIC_BLD[jb.type]?null:jb&&EDUREQ[jb.type]&&!heir.schooled?ms.find(x=>!x.ill&&!x.job&&x.schooled):heir;
  if(jb&&jh&&jb.state==='done'&&BT[jb.type].slots>0&&!jh.job&&!jh.ill){
    setJob(jh,jb);jh.duty=false;jh.inh=true;jb.workers.push(jh.id);S.inherits++;
    logV(jh,'Eredita il posto di '+TRADENAME[jb.type]+' di '+v.name+'.');
    tell('heirjob','Il posto di lavoro di un defunto è passato a un familiare: il mestiere resta in famiglia.');
  }
}
function killV(v,cause){
  const h=v.home&&buildings.get(v.home),jobId=v.job,wasHead=!!(h&&h.head===v.id);
  const illk=v.ill?v.ill.k:null;
  abortTask(v);release(v.id);
  if(h)h.members=h.members.filter(id=>id!==v.id);
  const j=jobId&&buildings.get(jobId);if(j)j.workers=j.workers.filter(id=>id!==v.id);
  villagers=villagers.filter(x=>x!==v);vmap.delete(v.id);hooks.gone(v);
  const left=cause==='left';
  if(left)S.left++;else{S.deaths++;S.deathsBy[cause]=(S.deathsBy[cause]||0)+1;}
  if(illk==='plague'&&!left)S.plague.dead++;
  const r=reg.get(v.id);if(r){r.died=S.t;r.cause=cause;r.ageD=v.age|0;r.trade=v.trade;r.inh=v.inh;r.schooled=v.schooled;r.sk=Object.assign({},v.sk);}
  logV(v,left?'Infelice, lascia il paese in cerca di una vita migliore.':cause==='ill'&&illk?'Muore di '+DIS[illk].n.toLowerCase()+'.':CAUSETXT[cause]);
  inherit(v,h,jobId,wasHead);
  if(left){tell('left','Un abitante infelice ha lasciato il paese. Cibo, una casa calda, acqua vicina e (dal livello 2) una chiesa vicina tengono la gente contenta.');acc.attr=99;return;}
  if(cause==='ill')tell('deathill','Una malattia ha ucciso un abitante: un ospizio con un erborista, un pozzo e la legna in casa riducono il rischio.');
  if([...buildings.values()].some(b=>b.type==='cemetery'&&b.state==='done')){S.buried++;tell('death1','Un abitante è morto ed è stato sepolto nel cimitero della chiesa.','bad');}
  else{S.unburied++;tell('death0','Un abitante è morto. Senza un cimitero accanto alla chiesa i morti sono sepolti nei campi, e la gente ne soffre.','bad');}
  acc.attr=99;
}
function lifeTick(){
  const dead=[],leavers=[];
  let hasPlaza=false;for(const b of buildings.values())if(b.type==='plaza'&&b.state==='done'){hasPlaza=true;break;}
  for(const v of villagers){
    v.age+=1/AGEY;
    const h=v.home&&buildings.get(v.home);
    needsTick(v,hasPlaza);v.joy=joyOf(v);skillTick(v);lvTick(v);wageTick(v);
    // chi resta a lungo molto infelice se ne va (mai sotto gli 8 abitanti)
    if(!v.child&&v.joy<25)v.sad++;else v.sad=Math.max(0,v.sad-2);
    if(v.sad>=DAY*1.5&&villagers.length-leavers.length>8&&!v.cleric)leavers.push(v); // v93: il clero ha giurato di restare
    if(v.child&&v.age>=14){
      v.child=false;v.schooled=v.edu>=300;
      {let pm=1;if(h)for(const id of h.members){const o=vmap.get(id);if(o&&!o.child)pm=Math.max(pm,lvOf(o));}v.lv=Math.max(1,Math.min(3,pm-1));if(v.schooled&&v.lv<3&&Math.random()<0.4)v.lv++;v.lx=0;}
      const ft0=h?famTrade(h):null,ft=ft0&&canWorkAt(v,ft0)?ft0:null;
      if(ft){v.trade=ft;v.inh=true;S.inherits++;skSet(v,ft,25);}
      logV(v,'Compie 14 anni: '+(v.schooled?'sa leggere e scrivere.':'lascia la scuola senza saper leggere e scrivere.')+(ft?' Eredita il mestiere di famiglia: '+TRADENAME[ft]+'.':''));
      tell('grown','Un bambino è diventato adulto'+(v.schooled?' e sa leggere e scrivere: una persona istruita lavora meglio, consuma meno cibo e fa migliorare la casa più in fretta.':'.')+(ft?' Ha ereditato il mestiere di famiglia.':''));
    }
    let a=0,bc=0,c=0,d=0,e=0;
    if(v.age>55)a=Math.pow((v.age-55)/22,2)*0.0006;
    if(S.season===3&&h&&h.state==='done'&&!h.warm&&(v.age>45||v.age<3))bc=0.0006;
    if(h&&h.hungry>=250)c=0.0004;
    if(v.ill)d=DIS[v.ill.k].mort*(v.age>55?2:1)*(v.age<4?2:1)*(h&&careNear(h.cell)?0.4:h&&herbNear(h.cell)?HERB_MORT:1)*(h&&h.hungry>=30?1.5:1);
    if(v.age>=v.life)e=0.05;
    a*=TK;bc*=TK;c*=TK;d*=TK;
    const p=a+bc+c+d+e;
    if(p>0&&Math.random()<p){
      let r=Math.random()*p,cause;
      if((r-=e)<0||(r-=a)<0)cause='age';else if((r-=bc)<0)cause='cold';else if((r-=c)<0)cause='hunger';else cause='ill';
      dead.push([v,cause]);
    }
  }
  for(const [v,cause] of dead)killV(v,cause);
  for(const v of leavers)if(vmap.has(v.id))killV(v,'left');
}

// ---- malattie ed epidemie ----
// v128: la bottega dell'erborista (Vita, titolo 2, senza istruzione) è il medico dei primi livelli: solo per le malattie. Entro HERB_R celle dalla bottega
// col suo erborista il rischio di ammalarsi scende a HERB_RISK, la malattia dura meno (HERB_CURE) e si muore meno (HERB_MORT); l'ospizio resta più forte.
const HERB_R=32,HERB_RISK=0.8,HERB_CURE=1.4,HERB_MORT=0.7,HERB_SPREAD=0.85;
function herbNear(cell){
  const cx=cell%N,cy=(cell/N)|0;
  for(const b of buildings.values()){
    if(b.type!=='herbalist'||b.state!=='done'||!b.workers.length)continue;
    if(Math.hypot(b.cell%N-cx,(b.cell/N|0)-cy)<=HERB_R)return true;
  }
  return false;
}
// un ospizio con un erborista entro HEAL_R celle accelera la guarigione e dimezza il rischio di morte
function careNear(cell){
  const cx=cell%N,cy=(cell/N)|0;
  for(const b of buildings.values()){
    if((b.type!=='infirmary'&&b.type!=='abbey')||b.state!=='done'||!b.workers.length)continue; // v99: l'infermeria dell'abbazia cura anche gli esterni
    if(Math.hypot(b.cell%N-cx,(b.cell/N|0)-cy)<=HEAL_R)return true;
  }
  return false;
}
function fallIll(v,k){
  if(v.ill||v.immT>S.t)return false;
  const d=DIS[k];v.ill={k,left:(d.dur[0]+Math.random()*(d.dur[1]-d.dur[0]))*DK};
  S.sickTot++;v.duty=false;abortTask(v);release(v.id);
  logV(v,'Si ammala: '+d.n.toLowerCase()+'.');
  if(k==='fever')tell('ill_fever','Un abitante ha la febbre: resta a letto finché non guarisce. Il freddo in casa e la mancanza di legna aumentano il rischio.');
  else if(k==='flux')tell('ill_flux','Dissenteria: colpisce soprattutto dove manca un pozzo vicino e dove restano morti insepolti.');
  return true;
}
function startPlague(src){
  const hs=[...buildings.values()].filter(b=>b.type==='house'&&b.state==='done'&&b.members.length);
  if(!hs.length)return;
  let pk=null;for(let k=0;k<3;k++){const c=hs[(Math.random()*hs.length)|0];if(!pk||c.well<pk.well)pk=c;}
  const m=pk.members.map(id=>vmap.get(id)).filter(v=>v&&!v.ill&&v.immT<=S.t);
  if(!m.length)return;
  const v=m[(Math.random()*m.length)|0];
  if(!fallIll(v,'plague'))return;
  S.plague={on:true,since:S.t,dead:0};
  hooks.toast((src==='viandante'?'Un viandante malato è passato dalla locanda: ':'')+'scoppia un\'epidemia di peste! I malati restano a letto e il contagio passa di casa in casa. Ospizio, pozzo, chiesa e la quarantena riducono i danni.');
}
function outbreakP(hs){
  let f=1+0.5*Math.min(6,S.unburied),crowd=0,hung=0;
  for(const h of hs){if(h.members.length>capOf(h))crowd++;if(h.hungry>=30)hung++;}
  if(crowd*3>hs.length)f+=0.5;
  if(hung*3>hs.length)f+=0.5;
  if(staffed('church'))f*=0.6;
  if(countDone('infirmary'))f*=0.6;else if(staffed('herbalist'))f*=HERB_SPREAD;
  if(S.edicts.quarantine)f*=0.5;
  return 0.00015*f;
}
function diseaseTick(){
  const q=S.edicts.quarantine;
  const hs=[];for(const b of buildings.values())if(b.type==='house'&&b.state==='done')hs.push(b);
  // guarigioni
  for(const v of villagers){
    if(!v.ill)continue;
    const h=v.home&&buildings.get(v.home),care=!!(h&&careNear(h.cell));
    v.ill.left-=care?2.2:(h&&herbNear(h.cell)?HERB_CURE:1);
    if(v.ill.left<=0){
      const nm=DIS[v.ill.k].n.toLowerCase();v.ill=null;v.immT=S.t+YEARL*0.6;S.cured++;
      logV(v,'Guarisce da '+nm+(care?', curato all\'ospizio':(h&&herbNear(h.cell)?', con le erbe dell\'erborista':''))+'.');
      tell('cured','Un malato è guarito: per un po\' sarà immune.');
    }
  }
  let plague=0;const ps=new Map();
  for(const v of villagers)if(v.ill&&v.ill.k==='plague'){plague++;ps.set(v.home,(ps.get(v.home)||0)+1);}
  if(!S.plague.on){
    if(villagers.length>=14&&S.t>YEARL*0.8&&Math.random()<outbreakP(hs)*TK)startPlague('');
  }else if(plague===0){
    S.plague.on=false;
    hooks.toast('L\'epidemia di peste è finita'+(S.plague.dead?': '+S.plague.dead+' vittime.':'.'));
  }
  // contagio: nella stessa casa e tra case vicine
  const sickHouses=[...ps.keys()].map(id=>buildings.get(id)).filter(Boolean);
  const expo=new Map();
  const exposure=h=>{
    if(expo.has(h.id))return expo.get(h.id);
    let e=Math.min(3,ps.get(h.id)||0)*0.012;
    for(const o of sickHouses){if(o===h)continue;if(Math.hypot(o.cell%N-h.cell%N,(o.cell/N|0)-(h.cell/N|0))<=14)e+=Math.min(3,ps.get(o.id)||0)*0.00035;}
    e*=TK*(q?0.25:1)*(careNear(h.cell)?0.6:1)*(h.flags.church?0.85:1);
    expo.set(h.id,e);return e;
  };
  // nuovi malati
  for(const v of villagers){
    if(v.ill||v.immT>S.t)continue;
    const h=v.home&&buildings.get(v.home);if(!h||h.state!=='done')continue;
    const wf=1+Math.max(0,60-h.well)/60,crowd=h.members.length>capOf(h)?1.4:1,frail=(v.age>55||v.age<4)?1.6:1,k=wf*crowd*frail*(v.trait==='cagionevole'?2:1)*(1-SOAP_RED*soapCover())*(herbNear(h.cell)?HERB_RISK:1)*(h.bath?1-BATH_RED:1);
    if(S.plague.on&&Math.random()<exposure(h)*k){fallIll(v,'plague');continue;}
    const p1=S.season===3?0.00012*TK*(h.warm?1:4)*(h.glazed?0.6:1)*(h.tiled?TILE_COLD:1)*(1-FUR_COLD*furCover()):0;
    if(p1&&Math.random()<p1*k){fallIll(v,'fever');continue;}
    const p2=((S.season===3?0.00002:(h.flags.water?0.00001:0.00008))+0.00004*Math.min(5,S.unburied))*TK;
    if(Math.random()<p2*k)fallIll(v,'flux');
  }
}
// v56: lavori su una casa già abitata. kind 'up' = miglioramento di livello (la casa resta abitata mentre i costruttori lavorano).
function startHouseWork(b,kind,cost,time,extra){
  if(kind==='up'&&(S.stock.beams|0)>=1){S.stock.beams--;time=Math.round(time*BEAM_TIME);}
  b.work=Object.assign({kind,time,st:0},extra||{});
  b.cost=Object.assign(mkMat(),{wood:cost.wood||0,stone:cost.stone||0,planks:cost.planks||0});b.got=mkMat();b.fly=mkMat();b.prog=0;
  hooks.regarden(b);
}
function endWork(b){b.work=null;b.cost=null;b.prog=1;b.got=mkMat();b.fly=mkMat();}
function workDone(b){
  const w=b.work;endWork(b);
  if(w.kind==='fix'){b.cond=70;b.warn=false;b.evacWait=0;S.repairs=(S.repairs|0)+1;acc.attr=99;tell('fixed','Una casa in rovina è stata riparata dai costruttori: può di nuovo ospitare una famiglia.');}
  else if(w.kind==='up'){
    b.level++;b.up=0;chooseTier(b);hooks.upgraded(b);acc.attr=99;
    tell('upg','Una casa è stata migliorata dai costruttori: più spazio per la famiglia e nuove attività nel giardino.');
  }
  else if(w.kind==='merge'){ // v121: la casa unita è finita: l'ala nuova resta come parte della casa, il giardino dell'altra casa si aggiunge al suo
    b.wing=(b.wing||[]).concat([w.wing]);b.ext=b.ext.concat(w.cells);b.merged=(b.merged|0)+1;b.cells=lotCells(b);
    occStamp++;acc.attr=99;hooks.ground();hooks.regarden(b);
    tell('merged','Due case del centro sono state unite: i costruttori hanno finito la nuova ala e il giardino è diventato uno solo, più grande.');
  }
  else if(w.kind==='garden'||w.kind==='ext'){
    if(w.kind==='garden'){b.gcells=b.gcells.concat(w.cells);b.gfull=true;setGardenBox(b);b.cells=lotCells(b);}
    else b.ext=b.ext.concat(w.cells);
    occStamp++;hooks.ground();
    tell(w.kind==='garden'?'gardenBuilt':'gardenExt',w.kind==='garden'?'Una famiglia ha costruito il suo giardino: i costruttori hanno portato il legno e hanno steccato il terreno.':'Un giardino è stato ampliato dai costruttori.');
  }
  hooks.regarden(b);
}
// v57: produzione in proporzione alla grandezza: un orto iniziale (4 celle, nessun giardino costruito) rende il 75%; un giardino costruito 100% a 9 celle, +25% per ogni cella oltre (tetto 24)
// v63: fertilità del suolo: media sulle celle del giardino (con gli ampliamenti); il giardino cresce più o meno in fretta
function soilOf(b){let s=0,n=0;for(const c of b.gcells){s+=soilF(fert[c]);n++;}if(b.ext)for(const c of b.ext){s+=soilF(fert[c]);n++;}return n?s/n:1;}
const gardenFactor=b=>b.gfull===false?0.75:1+0.25*Math.max(0,Math.min(GMAX,b.gcells.length+b.ext.length)-9);
function setGardenBox(b){const xs=b.gcells.map(i=>i%N),ys=b.gcells.map(i=>(i/N)|0);b.gx=Math.min(...xs);b.gy=Math.min(...ys);b.gw=Math.max(...xs)-b.gx+1;b.gh=Math.max(...ys)-b.gy+1;}
// v57: ogni ampliamento del giardino è un lavoro: celle prenotate, il costruttore porta il legno e costruisce (staccionata e piante compaiono a fine lavori)
function beginGardenWork(b,kind,cells){
  if(b.work||!cells.length)return false;
  const n=cells.length,cost={wood:1+Math.ceil(n/4),stone:0};
  if(uncommitted('wood')<cost.wood)return false;
  for(const i of cells)occ[i]=b.id;
  occStamp++;
  startHouseWork(b,kind,cost,10+3*n,{cells:cells.slice()});
  return true;
}
// dal livello 2 la casa si costruisce il giardino vero (9-18 celle in tutto) intorno all'orto iniziale
function planGarden(b){
  const house=[];for(let yy=b.hy;yy<b.hy+b.hh;yy++)for(let xx=b.hx;xx<b.hx+b.hw;xx++)house.push(yy*N+xx);
  const pp=buildSAT(i=>(road[i]||plev[i]>=PATH)?1:0);
  const target=9+Math.floor(hash(b.x,b.y+7)*10);
  const full=growGarden(house,b.door,b.hx,b.hy,b.hw,b.hh,target,(S.t|0)+b.id*3,pp,b.gcells,b.gcells.length+3,b.id);
  if(!full){b.gfull=true;return false;} // niente spazio libero: l'orto resta com'è
  const have=new Set(b.gcells),cells=full.filter(i=>!have.has(i));
  const xs=cells.map(i=>i%N),ys=cells.map(i=>(i/N)|0);
  if(!reachable(b.door,cells)||!doorsOK(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys),cells))return false;
  return beginGardenWork(b,'garden',cells);
}
function houseTick(b){
  const m=b.members.map(id=>vmap.get(id)).filter(Boolean);b.members=m.map(v=>v.id);
  if(!(b.head&&m.some(v=>v.id===b.head&&!v.child))){const c=m.filter(v=>!v.child).sort((a,c2)=>c2.age-a.age)[0];b.head=c?c.id:null;}
  if(m.length&&m.every(v=>v.child))orphanCare(b,m);
  if(S.ph==='work'){
    let tenders=0,kids=0;
    for(const v of m){
      if(v.duty&&!v.job&&(v.state==='idle'||v.state==='toGarden'||v.state==='tend'||v.state==='wait'||v.state==='toErr'||v.state==='doErr'||v.state==='toHomeErr'))tenders+=workRate(v);
      else if(v.child&&v.age>=9&&(v.state==='toGarden'||v.state==='tend'))kids++;
    }
    tenders=Math.min(3*EDU_WORK,tenders)+Math.min(1,kids*0.4);
    const canCraft=b.craft&&b.goods.iron>=1&&b.goods.firewood>=1,canBake=b.bake&&b.goods.flour>=1&&b.goods.firewood>=1;
    const canWeave=b.weave&&b.goods.wool>=1,canTail=b.tailor&&b.goods.cloth>=1;
    const share=TK*tenders/(1+(canCraft?1:0)+(canBake?1:0)+(canWeave?1:0)+(canTail?1:0))*(S.edicts.woodDuty?0.85:1);
    const sf=S.season===3?(b.crop==='veg'?0.35:b.crop==='eggs'?0.6:0.8):S.season===2?1.25:1;
    if(b.crop!=='wood'&&!b.dens)b.pa.g+=share/(b.crop==='herd'?26:16)*(b.level>=3?1.5:1)*sf*gardenFactor(b)*soilOf(b)*(b.goods.tools>=1?1.1:1);
    const gk=gardenGood(b.crop),gcap=gardenCap(b.crop);
    while(b.pa.g>=1){b.pa.g-=1;if(b.goods[gk]<gcap)b.goods[gk]++;}
    if(canCraft){b.pa.c+=share/20;while(b.pa.c>=1&&b.goods.iron>=1&&b.goods.firewood>=1){b.pa.c-=1;b.goods.iron--;b.goods.firewood--;b.goods.tools=Math.min(12,b.goods.tools+1);}}
    if(canWeave){b.pa.w+=share/18;while(b.pa.w>=1&&b.goods.wool>=1){b.pa.w-=1;b.goods.wool--;b.goods.cloth=Math.min(12,b.goods.cloth+1);}}
    if(canTail){b.pa.t+=share/22;while(b.pa.t>=1&&b.goods.cloth>=1){b.pa.t-=1;b.goods.cloth--;b.goods.clothes=Math.min(12,b.goods.clothes+1);}}
    if(canBake){b.pa.b+=share/25;while(b.pa.b>=1&&b.goods.flour>=1&&b.goods.firewood>=1){b.pa.b-=1;b.goods.flour--;b.goods.firewood--;b.goods.bread=Math.min(12,b.goods.bread+2);}}
    tryMoveOut(b,m);tryCloser(b,m);lvHousing(b,m);
  }
  if(b.heatDay!==S.day){b.heatDay=S.day;
    { // v180: famiglie divise e ospiti. Un ospite è un adulto di un'altra famiglia in una casa oltre i suoi posti; chi ha parenti altrove cerca di riunirsi.
      const hf=b.head&&vmap.get(b.head);let guests=0;
      for(const v of m){
        const hasKin=m.some(o=>o!==v&&o.fam===v.fam);
        if(!v.child&&hf&&v.fam!==hf.fam&&!hasKin&&m.length>capOf(b))guests++;
        let sep=false,kinHome=null;
        if(!hasKin&&!v.indep){for(const o of villagers){if(o!==v&&o.fam===v.fam&&o.home&&o.home!==b.id){const k=buildings.get(o.home);if(k&&k.type==='house'&&k.state==='done'){sep=true;if(k.members.length<capMax(k))kinHome=k;}}}}
        v.sepD=sep?(v.sepD|0)+1:0;
        if(sep&&kinHome&&(v.state==='idle'||v.state==='wait'||v.state==='tend')&&!v.carry){v.indep=false;transfer(v,b,kinHome,'Si riunisce alla sua famiglia.');S.moves++;}
      }
      b.guestD=guests>0?(b.guestD|0)+1:0;
    }
    // v27: un giardino normale può diventare bottega anche dopo, appena ha il livello e la filiera (miniera, ovile, mulino)
    if(b.level>=3&&!b.pure&&!b.dens&&b.crop!=='wood'&&Math.random()<0.25){const had=b.craft||b.bake||b.weave||b.tailor;if(!had){chooseTier(b,true);if(b.craft||b.bake||b.weave||b.tailor){hooks.upgraded(b);}}}
    if(b.dens){ // v61: se in famiglia nessuno ha fatto la spesa (tutti al lavoro), un carrettiere del magazzino porta una razione: 2 pezzi a persona per tipo di cibo, fino a 3 tipi; e 2 legni se servono
      const fc=TYPES.reduce((a2,t2)=>a2+b.goods[t2],0);
      if(fc<b.members.length*6){const ks=TYPES.filter(t2=>Math.floor(S.stock[t2]||0)>=2).sort((a2,c2)=>b.ate[a2]-b.ate[c2]).slice(0,3);for(const k of ks){const q=Math.min(Math.floor(S.stock[k]),Math.max(2,Math.ceil(b.members.length*2)),12-b.goods[k]);if(q>0){S.stock[k]-=q;b.goods[k]+=q;S.fetched=(S.fetched|0)+q;}}}
      if(b.goods.firewood<fuelNeed()&&S.stock.wood>=30){S.stock.wood-=2;b.goods.firewood+=2;}
    }
    if(S.season===3){if(b.goods.firewood>=1){if(Math.random()>=PLASTER_FUEL*plasterCover())b.goods.firewood--;b.warm=true;}else{b.warm=false;if(b.crop!=='wood')tell('cold','Una casa è rimasta senza legna da ardere: solo le famiglie con il giardino della legna la producono, le altre la comprano al banco del mercato. Disegna una zona mercato.');}}else{b.warm=true;if(S.day%2===0&&b.goods.firewood>=1)b.goods.firewood--;}}  // v23: cucina tutto l'anno: fuori dall'inverno 1 legna ogni 2 giorni
  b.attr=attr[b.cell];b.fun=funOf(b);
  // v36.1: il giardino cresce piano piano verso la strada più vicina (non solo al salto di livello)
  if(!b.work&&!b.dens){
    if(b.gfull===false){if(b.level>=2&&hash(S.t|0,b.id*7)<0.6)planGarden(b);}
    else if(!gardenThick(b.gcells.concat(b.ext))){if(hash(S.t|0,b.id*17)<0.5)thickenGarden(b);}
    else if(b.gcells.length+b.ext.length<ROADMAX){
      if(hash(S.t|0,b.id*13)<0.25)expandGarden(b);
      else if(hash(S.t|0,b.id*29)<0.2)claimLane(b);
    }
  }
  birthTick(b);
  const f=b.flags;f.heat=b.warm;
  f.food=TYPES.filter(tp=>S.t-b.ate[tp]<DAY*2).length>=(b.level>=3?3:2)&&b.hungry<30;
  f.water=nearDone('well',b.cell,wellReach());f.church=nearDone('church',b.cell,CHURCH_R);
  if(S.t>=(b.amT||0)){b.amT=S.t+6+Math.random()*3;b.am=amenOf(b);}
  f.attr=b.level<2||b.attr>=(b.level>=3?0.5:-2);
  f.tools=b.level<3||b.goods.tools>=1;
  f.fuel=b.goods.firewood>=fuelNeed();
  // v24: requisiti per salire di livello (cumulativi). Livello 1: cibo, acqua, legna. Livello 2: + chiesa e 2 tipi di cibo. Livello 3: + scuola vicina e 3 tipi di cibo.
  f.school=nearDone('school',b.cell,SCHOOL_R);
  f.foodUp=TYPES.filter(tp=>S.t-b.ate[tp]<DAY*2).length>=Math.min(3,b.level)&&b.hungry<30;
  f.quality=b.attr>=QUAL5;
  b.well=wellOf(b);
  if(b.level<MAXLV){
    const ok0=f.foodUp&&f.water&&f.fuel&&(b.level<2||f.church)&&(b.level<3||f.school)&&(b.level<4||f.quality);
    // v175: la casa sale solo se dentro vive un abitante del livello verso cui vuole progredire
    f.lv=b.members.some(id=>{const m=vmap.get(id);return m&&!m.child&&(lvOf(m)>=b.level+1||isAspirant(m)&&lvOf(m)+1>=b.level+1);}); // v176: anche chi ha un lavoro migliore (stipendio più alto) può puntare a una casa migliore
    b.okUp=ok0;const ok=ok0&&f.lv;
    const uc=UPC[b.level+1];f.mat=!uc||(uncommitted('wood')>=uc.wood&&uncommitted('stone')>=uc.stone&&uncommitted('planks')>=(uc.planks|0));
    if(ok&&S.edicts.noUpgrade){b.up=Math.min(b.up,24);}
    else if(ok&&taxRefuses(b)){b.up=Math.min(b.up,24);b.noUp=true;}
    else if(ok){b.noUp=false;b.up=Math.min(25,b.up+(schooledIn(b)?2:1)+(b.well>=90?1:0));
      if(b.up>=25&&!b.work){
        if(f.mat){
          // v56: il miglioramento è un lavoro vero: il costruttore porta il materiale alla casa e la costruisce; il livello sale a fine lavori
          startHouseWork(b,'up',uc||{wood:0,stone:0},20+8*b.level);
          tell('upgStart','Una famiglia ha i requisiti per migliorare la casa: un costruttore deve portare il materiale e costruire. Servono abitanti liberi e scorte nel magazzino.');
        }else if(uc&&uc.planks>0&&uncommitted('planks')<uc.planks)tell('needPlanks','Dal livello 3 in poi per migliorare le case servono anche le assi: servono una segheria e assi nel magazzino.');
        else if(uc&&uc.stone>0)tell('needStone','Le case di livello 3 e 4 hanno bisogno anche di pietra per essere migliorate: servono cave attive e scorte nel magazzino.');
        else tell('needWood','Per migliorare le case serve legno nel magazzino.');
      }
    }
    else b.up=Math.max(0,b.up-1);
  }
}
const freeMember=h=>{for(const id of h.members){const v=vmap.get(id);if(v&&!v.child&&!v.job&&!v.duty&&!v.ill&&v.state==='idle'&&!v.carry)return v;}return null;};
const dutyIdle=h=>{for(const id of h.members){const v=vmap.get(id);if(v&&!v.child&&!v.job&&v.duty&&!v.ill&&(v.state==='idle'||v.state==='tend'||v.state==='wait')&&!v.carry)return v;}return null;};
const marketMember=h=>freeMember(h)||dutyIdle(h);
function dutyPass(){
  // se un mestiere produttivo (taglialegna, cava...) è senza addetti, o ha perso da poco un addetto (v87.1, `vacancyOpen`), ogni casa lascia almeno un adulto libero per il lavoro
  let unmet=0;for(const b of buildings.values())if(b.state==='done'&&BT[b.type].slots>0&&b.type!=='store'&&!CLERIC_BLD[b.type]&&!b.sur&&b.want>=1&&(b.workers.length<1||vacancyOpen(b)))unmet++;
  for(const h of buildings.values()){
    if(h.type!=='house'||h.state!=='done')continue;
    const m=h.members.map(id=>vmap.get(id)).filter(v=>v&&!v.child&&!v.ill&&!v.cleric);
    const extras=(h.craft?1:0)+(h.bake?1:0)+(h.weave?1:0)+(h.tailor?1:0);
    let want=Math.min(m.length,2+extras);if(unmet>0)want=Math.min(want,Math.max(1,m.length-1));let have=0;
    for(const v of m)if(v.duty)have++;
    for(const v of m){if(have>=want)break;if(!v.duty&&!v.job&&v.state!=='toStall'&&v.state!=='keep'&&!(S.t<(v.noDutyT||0))){v.duty=true;have++;}}
    for(let i=m.length-1;i>=0&&have>want;i--)if(m[i].duty){m[i].duty=false;have--;}
  }
}
function spawnStall(h,shop){
  if(S.t<(h.stallTry||0))return;
  let cx=0,cy=0,n=0;
  for(const b of buildings.values())if(b.type==='stall'){cx+=b.x;cy+=b.y;n++;}
  if(!n)for(let i=0;i<N*N;i++)if(dist[i]===3){cx+=i%N;cy+=(i/N)|0;n++;}
  if(!n){h.stallTry=S.t+DAY*0.5;return;}cx/=n;cy/=n;
  // v31.1: banchi 2×2, posati cella per cella e molto vicini tra loro (mercato affollato)
  // v208: prima si guardava tutta la mappa (somma cumulata su N×N e ordinamento di decine di migliaia di posizioni) a ogni tentativo, per ogni casa e ogni secondo di gioco:
  // era il 58% del tempo della simulazione in un paese grande. Ora si guarda solo attorno al mercato (se nulla, una finestra più larga) e, se non si trova posto,
  // la casa riprova dopo mezza giornata. Le 14 posizioni più vicine al mercato sono le stesse di prima.
  for(const R of [22,60]){
    const x0=Math.max(0,Math.floor(cx)-R),x1=Math.min(N-2,Math.floor(cx)+R),y0=Math.max(0,Math.floor(cy)-R),y1=Math.min(N-2,Math.floor(cy)+R),c=[];
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const i=y*N+x;if(!cellFree(i,3)||!cellFree(i+1,3)||!cellFree(i+N,3)||!cellFree(i+N+1,3))continue;
      c.push([(x+0.5-cx)**2+(y+0.5-cy)**2+hash(x,y+(S.t|0))*6,x,y]);
    }
    c.sort((a,b)=>a[0]-b[0]);
    for(const [,x,y] of c.slice(0,14)){
      if(connectMsg(2,2,x,y,-1))continue;
      const st=addBuilding('stall',x,y,true,{owner:h.id,shop:!!shop});if(shop)h.shopStall=st.id;else h.stall=st.id;return;
    }
  }
  h.stallTry=S.t+DAY*0.5;
}
const keepOf=tp=>tp==='tools'?1:KEEP;
// v204: le famiglie con una bottega in casa (fabbro, panettiere, tessitore, sarto) non barattano ciò che producono: lo vendono al banco per denaro (MKT_PRICE in monete d'argento al pezzo).
// Il banco di bottega (stall con shop:true) è distinto dal banco del baratto: vende solo i prodotti di bottega, e paga la famiglia che compra dalla propria cassa (h.cash). Legna, cibo e prodotti del giardino restano al baratto (banco normale);
// chi ha una bottega non usa i propri prodotti come moneta di baratto e, se non ha nulla da barattare, compra a denaro.
const OWN_GOOD={craft:'tools',bake:'bread',weave:'cloth',tailor:'clothes'};
const MKT_PRICE={veg:1,eggs:1,grain:1,berries:1,bread:1,firewood:1,fish:FOOD_P.fish,meat:FOOD_P.meat,game:FOOD_P.game,tools:3,cloth:2,clothes:5};
const isArtisan=h=>!!(h.craft||h.bake||h.weave||h.tailor);
const makesGood=(h,g)=>(g==='tools'&&!!h.craft)||(g==='bread'&&!!h.bake)||(g==='cloth'&&!!h.weave)||(g==='clothes'&&!!h.tailor);
function marketTick(){
  if(S.ph!=='work'||S.edicts.quarantine)return;
  const houses=[...buildings.values()].filter(b=>b.type==='house'&&b.state==='done');
  for(const h of houses){
    // v204: due banchi distinti: quello del baratto (legna, cibo e prodotti del giardino) e, per le famiglie con bottega, il banco di bottega che vende per denaro ciò che la bottega produce
    const sur=TRADE.some(tp=>!makesGood(h,tp)&&h.goods[tp]>=keepOf(tp)+3),shopSur=TRADE.some(tp=>makesGood(h,tp)&&h.goods[tp]>=keepOf(tp)+3);
    for(const [shop,need] of [[false,sur],[true,shopSur]]){
      const st=(shop?h.shopStall:h.stall)&&buildings.get(shop?h.shopStall:h.stall);
      if(!st){if(need&&h.members.length)spawnStall(h,shop);continue;}
      if(!st.open&&st.keeper===null&&need){
        const m=marketMember(h);
        if(m&&route(m,st.cell,st.id)){m.stall=st.id;st.keeper=m.id;m.state='toStall';}
      }
    }
  }
  for(const h of houses){
    if(S.t<h.tradeCool)continue;const m=marketMember(h);if(!m)continue;
    const wants=TYPES.filter(tp=>h.goods[tp]<2&&S.t-h.ate[tp]>40).sort((a,b)=>h.ate[a]-h.ate[b]);
    if((h.craft||h.bake)&&h.goods.firewood<2)wants.unshift('firewood');
    if(h.level>=3&&h.goods.tools<1)wants.unshift('tools');
    if(h.goods.firewood<fuelTarget()&&!wants.includes('firewood'))wants.unshift('firewood');
    if(h.tailor&&h.goods.cloth<2)wants.unshift('cloth');
    else if(h.level>=4&&!h.tailor&&h.goods.clothes<1)wants.unshift('clothes');
    if(!wants.length)continue;
    let pickS=null,bd=1e9;
    for(const st of buildings.values()){
      if(st.type!=='stall'||!st.open)continue;const o=buildings.get(st.owner);if(!o||o===h)continue;
      const d=(st.cell%N-h.cell%N)**2+((st.cell/N|0)-(h.cell/N|0))**2;
      for(const want of wants){
        if(o.goods[want]-keepOf(want)<1)continue;
        const price=MKT_PRICE[want]||1;
        // v204: il banco di bottega vende solo ciò che la bottega produce, e solo per denaro; il banco del baratto non offre mai i prodotti di bottega
        if(st.shop){if(makesGood(o,want)&&(h.cash|0)>=price&&d<bd){bd=d;pickS={st,o,s:null,want,price};}continue;}
        if(makesGood(o,want))continue;
        for(const s of TRADE){
          if(s===want||wants.includes(s)||makesGood(h,s)||h.goods[s]<keepOf(s)+2||o.goods[s]>=8)continue;
          if(d<bd){bd=d;pickS={st,o,s,want};}
        }
      }
    }
    if(!pickS&&isArtisan(h)){ // chi ha una bottega e non ha nulla da barattare compra a denaro dal banco del baratto
      for(const st of buildings.values()){
        if(st.type!=='stall'||!st.open||st.shop)continue;const o=buildings.get(st.owner);if(!o||o===h)continue;
        const d=(st.cell%N-h.cell%N)**2+((st.cell/N|0)-(h.cell/N|0))**2;
        for(const want of wants){const price=MKT_PRICE[want]||1;if(o.goods[want]-keepOf(want)>=1&&!makesGood(o,want)&&(h.cash|0)>=price&&d<bd){bd=d;pickS={st,o,s:null,want,price};}}
      }
    }
    if(!pickS)continue;
    if(pickS.s===null){ // acquisto a denaro: i soldi partono subito, il bottegaio li incassa quando arriva il compratore
      const q=Math.min(3,pickS.o.goods[pickS.want]-keepOf(pickS.want),Math.floor((h.cash|0)/pickS.price));if(q<1)continue;
      if(!route(m,pickS.st.cell,pickS.st.id)){h.tradeCool=S.t+10;continue;}
      const pay=q*pickS.price;h.cash=(h.cash|0)-pay;pickS.o.goods[pickS.want]-=q;
      m.cargo={t:pickS.want,s:null,q,owner:pickS.o.id,stall:pickS.st.id,pay};m.carry=null;m.state='toMarket';h.tradeCool=S.t+15;continue;
    }
    const q=Math.min(3,pickS.o.goods[pickS.want]-keepOf(pickS.want),h.goods[pickS.s]-keepOf(pickS.s));if(q<1)continue;
    if(!route(m,pickS.st.cell,pickS.st.id)){h.tradeCool=S.t+10;continue;}
    h.goods[pickS.s]-=q;pickS.o.goods[pickS.want]-=q;
    m.cargo={t:pickS.want,s:pickS.s,q,owner:pickS.o.id,stall:pickS.st.id};m.carry=pickS.s==='firewood'?'wood':pickS.s==='tools'?'iron':pickS.s;m.state='toMarket';h.tradeCool=S.t+15;
  }
}
function siteSearch(type,dt,ref){
  const t=BT[type],fr=buildSAT(i=>cellFree(i,dt)?0:1),bx=ref.cell%N,by=(ref.cell/N)|0,c=[];
  for(let y=0;y<=N-t.h;y+=2)for(let x=0;x<=N-t.w;x+=2){if(rect(fr,x,y,t.w,t.h))continue;c.push([(x-bx)**2+(y-by)**2,x,y]);}
  c.sort((a,b)=>a[0]-b[0]);
  for(const [,x,y] of c.slice(0,10)){const r=autoRot(type,x,y);if(r>=0)return {x,y,r};}
  return null;
}
function farmTick(){
  for(const b of buildings.values())if(b.type==='farm'&&b.state==='site')return;
  if(uncommitted('wood')<BT.farm.cost.wood||Math.random()>0.5)return;
  let hh=null,hm=2;
  for(const h of buildings.values())if(h.type==='house'&&h.state==='done'&&!h.farm&&h.members.length>hm){hh=h;hm=h.members.length;}
  if(!hh)return;
  const best=siteSearch('farm',2,hh);
  if(!best)return;
  const f=addBuilding('farm',best.x,best.y,false,{owner:hh.id,rot:best.r});hh.farm=f.id;
}
// v36: il recinto dell'ovile è la zona Pascolo contigua all'ovile (impronta compresa): la staccionata ne segue il contorno e le pecore restano dentro
const PEN_FREE=90;
// v205.2: con più ovili nello stesso pascolo ognuno si calcolava il suo recinto da solo: le 90 celle di pascolo si sovrapponevano e la staccionata di un ovile passava dentro il recinto dell'altro.
// Ora il pascolo si divide tra tutti gli ovili finiti: ognuno parte dalla sua impronta e conquista una cella alla volta (a giri), mai una già presa da un altro; ogni recinto è un'unica zona connessa e non si sovrappone agli altri.
function buildPens(){
  const owner=new Set(),st=[];
  for(const b of [...buildings.values()].filter(o=>o.type==='sheepfold'&&o.state==='done').sort((x,y)=>x.id-y.id)){
    const s={b,q:[],pen:[],free:[],k:0,d:0};
    for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++){const i=y*N+x;owner.add(i);s.q.push(i);s.pen.push(i);}
    st.push(s);
  }
  const claim=s=>{
    while(s.k<s.q.length){
      const i=s.q[s.k],x=i%N,y=(i/N)|0;
      while(s.d<4){
        const d=s.d++,nx=x+GX[d],ny=y+GY[d];if(nx<0||ny<0||nx>=N||ny>=N)continue;
        const j=ny*N+nx;if(owner.has(j)||!cellFree(j,5))continue;
        owner.add(j);s.pen.push(j);s.free.push(j);s.q.push(j);return true;
      }
      s.k++;s.d=0;
    }
    return false;
  };
  for(let any=true;any;){any=false;for(const s of st)if(s.free.length<PEN_FREE&&claim(s))any=true;}
  for(const s of st){s.b.pen=s.pen;s.b.fields=s.free;}
  hooks.pens();
}
function sheepTick(){
  for(const b of buildings.values())if(b.type==='sheepfold'&&b.state==='site')return;
  if(uncommitted('wood')<BT.sheepfold.cost.wood||Math.random()>0.5)return;
  const hs=[...buildings.values()].filter(h=>h.type==='house'&&h.state==='done');
  const n=countDone('sheepfold');if(n>=Math.max(1,Math.floor(hs.length/8)))return;
  let hh=null,hm=1;for(const h of hs)if(!h.ovile&&h.level>=2&&h.members.length>hm){hh=h;hm=h.members.length;}
  if(!hh)return;
  const best=siteSearch('sheepfold',5,hh);
  if(!best)return;
  const f=addBuilding('sheepfold',best.x,best.y,false,{owner:hh.id,rot:best.r});hh.ovile=f.id;
}
// ---- ospiti della locanda ----
function endGuest(g){
  if(g.res){const inn=buildings.get(g.inn);if(inn){inn.guestsIn=Math.max(0,inn.guestsIn-1);if(g.horse)inn.horses=Math.max(0,inn.horses-1);}g.res=false;}
  const i=guests.indexOf(g);if(i>=0)guests.splice(i,1);hooks.gone(g);
}
function settleG(g){
  if(S.edicts.noImmig||S.edicts.quarantine)return false;
  let pk=null,ps=-1e9;
  for(const b of buildings.values())if(b.type==='house'&&b.state==='done'&&roomFor(b)&&b.attr>-4.5){const sc=b.attr+(capOf(b)-b.members.length)*0.3+lone(b)+b.well*0.01;if(sc>ps){ps=sc;pk=b;}}
  if(!pk)return false;
  const v=addVillager(g.x,g.z,22+Math.random()*16);arrivalLit(v);v.home=pk.id;pk.members.push(v.id);S.settled++;
  logV(v,'Viandante ospitato alla locanda: ha deciso di fermarsi in paese.');
  tell('settle','Un viandante ospitato alla locanda ha deciso di fermarsi in paese: una nuova famiglia!','good');
  endGuest(g);return true;
}
function startLeave(g,mayStay){
  const inn=buildings.get(g.inn);
  if(g.res){if(inn){inn.guestsIn=Math.max(0,inn.guestsIn-1);if(g.horse)inn.horses=Math.max(0,inn.horses-1);}g.res=false;}
  if(mayStay&&Math.random()<(g.kind==='pilgrim'?0.4:g.kind==='craftsman'?0.3:0.1)&&settleG(g))return;
  const p=astar(g.cell,g.exit,0);if(!p){endGuest(g);return;}
  g.path=p;g.state='gLeave';g.inside=false;
}
function payG(g){
  if(g.kind==='merchant'){const r=['wood','stone','iron'][(Math.random()*3)|0];S.stock[r]+=Math.min(3,stockRoom(r));tell('merch','Un mercante ha pagato il pasto con merci: legno, pietra o ferro per il villaggio.');}
  else if(g.kind==='craftsman'){S.stock.stone+=Math.min(2,stockRoom('stone'));}
}
function updG(g,dt){
  if(g.mil){updMil(g,dt);return;}
  const inn=buildings.get(g.inn);
  if(!inn&&g.state!=='gLeave'){startLeave(g,false);return;}
  switch(g.state){
    case 'gToInn':if(moveV(g,dt)){g.inside=true;g.state='gEat';g.timer=6;if(inn.pantry>=1)inn.pantry--;else g.hungry=true;if(g.sick&&!S.plague.on&&!S.edicts.quarantine&&villagers.length>=8)startPlague('viandante');}break;
    case 'gEat':g.timer-=dt;if(g.timer<=0){if(g.hungry){tell('hungryG','Un viandante è ripartito a stomaco vuoto: la dispensa della locanda è vuota.');startLeave(g,false);break;}S.visits++;payG(g);g.state='gStay';g.timer=g.stay==='meal'?14:0;}break;
    case 'gStay':
      if(g.stay==='meal'){g.timer-=dt;if(g.timer<=0)startLeave(g,true);}
      else{if(S.ph==='night')g.slept=true;if(g.slept&&S.ph==='work')startLeave(g,true);}
      break;
    case 'gLeave':if(moveV(g,dt))endGuest(g);break;
    case 'cToPost':if(moveV(g,dt)){g.inside=true;g.state='cTrade';g.timer=TRADE_STAY;}break;
    case 'cTrade':g.timer-=dt;if(g.timer<=0){g.inside=false;if(tradeStatus().ok)doTrade(g);startLeave(g,false);}break;
  }
}
function spawnGuest(){
  if(S.edicts.quarantine)return;
  if(guests.filter(x=>!x.caravan&&!x.mil).length>=5||(S.ph!=='work'&&S.ph!=='evening'))return;
  const inns=[...buildings.values()].filter(b=>b.type==='inn'&&b.state==='done'&&b.pantry>=2&&b.guestsIn<4);
  if(!inns.length)return;
  const inn=inns[(Math.random()*inns.length)|0];
  const r=Math.random(),kind=r<0.45?'merchant':r<0.75?'pilgrim':'craftsman';
  const horse=kind==='merchant'&&inn.horses<3;
  let cell=-1;for(let k=0;k<8&&cell<0;k++){const y=((14+Math.random()*36)*SC)|0,c=y*N;if(!water[c]&&!occ[c])cell=c;}
  if(cell<0)return;
  const path=astar(cell,inn.cell,inn.id);if(!path)return;
  const g={id:nextId++,guest:true,kind,horse,inn:inn.id,x:cx2w(0),z:cy2w((cell/N)|0),cell,exit:cell,path,state:'gToInn',stay:S.ph==='evening'?'night':'meal',timer:0,moving:false,inside:false,fa:0,carry:null,res:true,hungry:false,slept:false,sick:villagers.length>=14&&Math.random()<0.05};
  inn.guestsIn++;if(horse)inn.horses++;
  guests.push(g);hooks.villager(g);
}
// ---- v44: commercio, carovane e rotte (tramite la Merceria) ----
// Il merciaio tratta con le carovane: vende ciò che il paese ha in più e compra ciò che manca, a denari. Attrezzi, pane, tessuto e abiti passano dagli scaffali della merceria
// (e dalle scorte dei magazzini); legno, pietra, ferro e assi dal magazzino; pesce e carne dalle scorte del granaio.
const TRADE_STOCK={wood:1,stone:1,iron:1,planks:1,rope:1,bars:1,weapons:1,salt:1,cured:1,cheese:1,beer:1,wine:1,hides:1,leather:1,shoes:1,barrels:1,carts:1,pots:1},TRADE_FOOD={fish:1,meat:1,game:1};
const heldOf=g=>g==='wood'||g==='stone'||g==='iron'?heldCenter(g):S.stock[g];
const openMerceries=()=>{const r=[];for(const o of buildings.values())if(merceryOpen(o))r.push(o);return r;};
// v127: le carovane arrivano alla Merceria aperta oppure, se non c'è, a un Magazzino con il magazziniere
const storeOpen=o=>o.type==='store'&&o.state==='done'&&o.workers.length>0;
const tradeHubs=()=>{const m=openMerceries();if(m.length)return m;const r=[];for(const o of buildings.values())if(storeOpen(o))r.push(o);return r;};
function needAll(g){let n=0;for(const h of buildings.values())if(h.type==='house'&&h.state==='done'&&h.members.length)n+=Math.ceil(needOfGood(h,g));return n;}
const shelfTotal=g=>{let n=0;for(const o of openMerceries())n+=o.shelf[g]||0;return n;};
const shelfRoom=g=>{let n=0;for(const o of openMerceries())n+=Math.max(0,SHELFCAP-(o.shelf[g]||0));return n;};
// v190: scelte del giocatore per ogni merce: «vendi sopra N» (sell) e «compra fino a N» (buy); assente = automatico, -1 = mai
const TRADE_MAX=999;
const tradeGoodsAll=()=>{const o={};for(const T of Object.values(TOWNS)){for(const k in T.sells)o[k]=1;for(const k in T.buys)o[k]=1;}return Object.keys(o);};
function cleanTradeSet(x){const o={};if(x&&typeof x==='object')for(const k of Object.keys(x)){if(!TOWNS.w||!tradeGoodsAll().includes(k))continue;const e={};for(const d of ['sell','buy']){const v=x[k]&&x[k][d];if(Number.isFinite(v)&&v>=-1)e[d]=Math.min(TRADE_MAX,Math.floor(v));}if('sell' in e||'buy' in e)o[k]=e;}return o;}
const tradeCfg=(g,d)=>{const e=S.tradeSet&&S.tradeSet[g];return e&&Number.isFinite(e[d])?e[d]:null;};
function setTradeGood(g,d,v){
  if((d!=='sell'&&d!=='buy')||!tradeGoodsAll().includes(g))return false;
  if(!S.tradeSet)S.tradeSet={};
  const e=S.tradeSet[g]||(S.tradeSet[g]={});
  if(v===null||v===undefined||!Number.isFinite(v))delete e[d];else e[d]=Math.max(-1,Math.min(TRADE_MAX,Math.floor(v)));
  if(!('sell' in e)&&!('buy' in e))delete S.tradeSet[g];
  return true;
}
const tradeKeep=g=>{const c=tradeCfg(g,'sell');return (c!==null&&c>=0?c:T_KEEP[g])+(TRADE_STOCK[g]?0:needAll(g));};
const tradeTarget=g=>{const c=tradeCfg(g,'buy');return c!==null&&c>=0?c:T_TARGET[g];};
function poolOf(g){
  if(TRADE_STOCK[g])return Math.min(heldOf(g),uncommitted(g));
  if(TRADE_FOOD[g])return Math.floor(S.stock[g]||0);
  return Math.floor(S.stock[g]||0);
}
// quanto il paese può vendere senza restare a corto / quanto comprerebbe volentieri
function surplusOf(g){if(tradeCfg(g,'sell')===-1)return 0;return Math.max(0,Math.floor(poolOf(g)-tradeKeep(g)));}
function demandOf(g){
  const c=tradeCfg(g,'buy');if(c===-1)return 0; // v190: «mai comprare»
  const own=c!==null,tg=tradeTarget(g); // scelta del giocatore: vale anche senza falegnameria, caserma o bisogno delle case
  if(TRADE_STOCK[g]){if(!own&&g==='planks'&&!countDone('carpenter'))return 0;if(!own&&g==='weapons'&&!countDone('barracks'))return 0;return Math.max(0,Math.min(tg-S.stock[g],stockRoom(g)));}
  const need=needAll(g);
  if(TRADE_FOOD[g]){if(need<=0)return 0;return Math.max(0,Math.min(tg-poolOf(g),need));}
  if(!openMerceries().length)return 0; // v127: senza Merceria niente scaffali per i beni da bottega
  if(own)return Math.max(0,Math.min(tg-poolOf(g),stockRoom(g)));
  if(need<=0)return 0;
  return Math.max(0,Math.min(tg-poolOf(g),stockRoom(g),need));
}
function takeGood(g,q){
  q=Math.min(q,surplusOf(g));if(q<=0)return 0;
  if(TRADE_STOCK[g]||TRADE_FOOD[g]){S.stock[g]-=q;return q;}
  const st=Math.min(Math.floor(S.stock[g]||0),q);S.stock[g]-=st;return st;
}
function receiveGood(g,q){
  q=Math.min(q,demandOf(g));if(q<=0)return 0;
  if(TRADE_STOCK[g]){S.stock[g]+=q;return q;}
  let left=q;
  if(!TRADE_FOOD[g]){const n=Math.min(q,stockRoom(g));S.stock[g]+=n;return n;}
  if(TRADE_FOOD[g]){
    const hs=[...buildings.values()].filter(h=>h.type==='house'&&h.state==='done'&&h.members.length&&needOfGood(h,g)>0).sort((a,b)=>needOfGood(b,g)-needOfGood(a,g));
    for(const h of hs){const n=Math.min(left,Math.ceil(needOfGood(h,g)));h.goods[g]+=n;left-=n;if(left<=0)break;}
  }else{
    for(const o of openMerceries().sort((a,b)=>(a.shelf[g]||0)-(b.shelf[g]||0))){const n=Math.min(left,SHELFCAP-(o.shelf[g]||0));if(n>0){o.shelf[g]+=n;left-=n;}if(left<=0)break;}
  }
  return q-left;
}
function logTrade(e){S.tlog.unshift(e);if(S.tlog.length>12)S.tlog.length=12;}
// la carovana arriva alla merceria: vende le eccedenze del paese (prezzi della città, ±10%) e compra il necessario con i denari in cassa
function doTrade(g){
  const T=TOWNS[g.route],r=S.routes.find(x=>x.id===g.route);if(!T||!r)return null;
  const jit=()=>0.9+Math.random()*0.2;
  const sold=[],bought=[];let earned=0,spent=0;
  if(S.tradeOpt.sell){
    for(const k of Object.keys(T.buys).sort((a,b)=>T.buys[b]-T.buys[a])){
      const p=Math.max(1,Math.round(T.buys[k]*jit())),q=takeGood(k,visitCap());if(q<=0)continue;
      S.coins+=q*p;earned+=q*p;sold.push({k,q,p});
    }
  }
  if(S.tradeOpt.buy){
    let budget=Math.floor(S.coins*BUY_SHARE);
    for(const k of Object.keys(T.sells).sort((a,b)=>demandOf(b)*T.sells[b]-demandOf(a)*T.sells[a])){
      const p=Math.max(1,Math.round(T.sells[k]*jit())),aff=Math.floor(budget/p),q=receiveGood(k,Math.min(visitCap(),aff));if(q<=0)continue;
      S.coins-=q*p;budget-=q*p;spent+=q*p;bought.push({k,q,p});
    }
  }
  if((S.stock.barges|0)>=1){S.bargeTrips=(S.bargeTrips|0)+1;if(S.bargeTrips>=BARGE_TRIPS){S.bargeTrips=0;S.stock.barges--;}}
  r.visits++;r.earned+=earned;r.spent+=spent;r.last=S.t;S.trade.visits++;S.trade.sold+=earned;S.trade.bought+=spent;
  const e={t:S.t,route:g.route,sold,bought,earned,spent};logTrade(e);
  if(sold.length||bought.length)tell('trade1','La prima carovana di '+T.name+' ha commerciato alla Merceria: guarda il registro delle rotte (clic sui Denari) per i dettagli.');
  return e;
}
// una cella percorribile sul bordo della mappa, nella fascia centrale del lato della città
function edgeCell(id){
  for(let k=0;k<14;k++){
    const t=((CT-18+Math.random()*36)*SC)|0;let x,y;
    if(id==='w'){x=0;y=t;}else if(id==='e'){x=N-1;y=t;}else if(id==='n'){x=t;y=0;}else{x=t;y=N-1;}
    const c=y*N+x;if(!water[c]&&!occ[c]&&!tree[c]&&!rock[c])return c;
  }
  return -1;
}
// stato del commercio, per pannelli e test: perché le carovane non arrivano
function tradeStatus(){
  const hs=[...buildings.values()].filter(b=>b.type==='mercery'||b.type==='store');
  if(!hs.length)return {ok:false,why:"Costruisci un Magazzino (o una Merceria): senza di essi nessuna carovana arriva."};
  if(!hs.some(b=>b.state==='done'))return {ok:false,why:'Il Magazzino è ancora in costruzione.'};
  if(!tradeHubs().length)return {ok:false,why:"Il Magazzino non ha un magazziniere: servono abitanti liberi che ci lavorino."};
  if(S.edicts.quarantine)return {ok:false,why:'Quarantena in vigore: il commercio è fermo.'};
  return {ok:true,why:''};
}
function routeCostTxt(T){return T.mat?Object.entries(T.mat).map(([k,q])=>q+' '+(TGN[k]||k)).join(', '):money(T.cost)+' ('+T.cost+' monete)';}
// v127: le rotte si aprono con materiali (solo l'ultima, Campomaggio, con le monete) e si possono aprire dal titolo di Casale, insieme al Magazzino
function unlockRoute(id){
  const r=S.routes.find(x=>x.id===id),T=TOWNS[id];
  if(!r||!T)return {ok:false,msg:'Rotta sconosciuta.'};
  if(r.open)return {ok:false,msg:'Questa rotta è già aperta.'};
  if(S.story&&S.rank<1)return {ok:false,msg:'Le rotte commerciali si aprono dal titolo di Casale.'};
  if(T.mat){
    const miss=Object.keys(T.mat).filter(k=>uncommitted(k)<T.mat[k]);
    if(miss.length)return {ok:false,msg:'Per aprire la rotta di '+T.name+' servono '+routeCostTxt(T)+' (mancano: '+miss.map(k=>(TGN[k]||k)).join(', ')+').'};
    for(const k of Object.keys(T.mat))S.stock[k]-=T.mat[k];
  }else{
    if(S.coins<T.cost)return {ok:false,msg:'Servono '+money(T.cost)+' per aprire la rotta di '+T.name+' (ne hai '+money(S.coins)+').'};
    S.coins-=T.cost;
  }
  r.open=true;r.next=15;r.blocked=false;
  return {ok:true,msg:'Rotta aperta: le carovane di '+T.name+' (da '+T.side+') arriveranno presto al Magazzino o alla Merceria.'};
}
function tradeSetGet(g){return {sell:tradeCfg(g,'sell'),buy:tradeCfg(g,'buy'),keep:T_KEEP[g]|0,target:T_TARGET[g]|0};}
function setTradeOpt(k,v){if(k in S.tradeOpt)S.tradeOpt[k]=!!v;}
function tradeTick(){
  {const dec=postOn()?POST_FAST:1;for(const r of S.routes)if(r.open&&r.next>0)r.next=Math.max(0,r.next-dec);}
  if(!S.routes.some(r=>r.open))return;
  if(!tradeStatus().ok)return;
  if(S.ph!=='work'&&S.ph!=='evening')return;
  const hubs=tradeHubs();if(!hubs.length)return;
  let live=0;for(const g of guests)if(g.caravan)live++;
  if(live>=MAXCARAV)return;
  for(const r of S.routes){
    if(!r.open||r.next>0)continue;
    if(guests.some(g=>g.caravan&&g.route===r.id))continue;
    const c=edgeCell(r.id);if(c<0){r.blocked=true;r.next=20;continue;}
    const hub=hubs[(Math.random()*hubs.length)|0];
    const path=astar(c,hub.cell,hub.id);if(!path){r.blocked=true;r.next=20;continue;}
    r.blocked=false;r.next=Math.round(CARAVAN_GAP*(0.8+Math.random()*0.5));
    const g={id:nextId++,guest:true,caravan:true,kind:'merchant',horse:true,route:r.id,inn:hub.id,x:cx2w(c%N),z:cy2w((c/N)|0),cell:c,exit:c,path,state:'cToPost',stay:'meal',timer:0,moving:false,inside:false,fa:0,carry:null,res:false,hungry:false,slept:false,sick:false};
    guests.push(g);hooks.villager(g);return;
  }
}
// ---- v48: il Regno. Titoli (da Accampamento a Capitale del Regno), progetti del Re, predoni e guerra ----
// In modalità storia (S.story) si parte con pochi strumenti: gli altri sono "progetti" che il Re concede a ogni nuovo titolo e che si comprano con risorse e, più avanti, anche con denari.
// Fuori dalla modalità storia (test) tutto è disponibile e non arrivano né messi né nemici. S.msgs è la coda delle pergamene del messo (le legge l'interfaccia).
const RANK_NAMES=['Accampamento','Casale','Villaggio','Borgo','Borgo fortificato','Terra murata','Città','Capitale del Regno'];
// v52: albero della conoscenza. Ogni progetto sta in un ramo (br) e può avere prerequisiti (req): per comprarlo bisogna già possedere quei progetti oltre ad avere il titolo giusto.
const BRANCHES=[{id:'vita',n:'Vita e comunità'},{id:'legno',n:'Legno, pietra e ferro'},{id:'campi',n:'Campi e cibo'},{id:'tessile',n:'Tessile e cuoio'},{id:'commercio',n:'Commercio e ospitalità'},{id:'difesa',n:'Difesa'},{id:'chiesa',n:'Chiesa e Curia'},{id:'editti',n:'Editti del Re'}];
const PROJ=[
  {id:'well',br:'vita',rank:1,cost:{wood:10,stone:6}},{id:'aqueduct',br:'vita',rank:5,req:['well'],cost:{wood:20,stone:24,coins:60}},{id:'bathhouse',br:'vita',rank:6,req:['washhouse','aqueduct'],cost:{wood:24,stone:26,coins:70}},{id:'dowse',br:'vita',rank:1,cost:{wood:6}},{id:'d3',br:'commercio',rank:1,cost:{wood:12}},{id:'store',br:'commercio',rank:1,cost:{wood:18,stone:8}},{id:'d4',br:'legno',rank:1,cost:{wood:8}},{id:'forester',br:'legno',rank:1,req:['d4'],cost:{wood:10}},{id:'palisader',br:'legno',rank:5,req:['forester'],cost:{wood:16,stone:4,coins:30}},{id:'basketmaker',br:'legno',rank:3,req:['forester'],cost:{wood:14,stone:4}},
  {id:'chapel',br:'chiesa',rank:2,cost:{wood:10,stone:8}},{id:'gravecarver',br:'chiesa',rank:6,req:['chapel'],cost:{wood:16,stone:16,coins:50,favors:3}},{id:'church',br:'chiesa',rank:3,req:['chapel'],cost:{wood:20,stone:30,favors:2}},{id:'d2',br:'campi',rank:2,cost:{wood:14}},{id:'granary',br:'campi',rank:2,req:['d2'],cost:{wood:16,stone:8}},{id:'nocut',br:'legno',rank:2,req:['d4'],cost:{wood:6}},{id:'carpenter',br:'legno',rank:2,req:['d4'],cost:{wood:16,stone:8}},{id:'mason',br:'legno',rank:2,cost:{wood:12,stone:16}},{id:'stonecarver',br:'legno',rank:4,req:['mason'],cost:{wood:16,stone:14,coins:40}},{id:'paver',br:'legno',rank:4,req:['mason'],cost:{wood:14,stone:12,coins:30}},{id:'road',br:'legno',rank:2,req:['mason'],cost:{wood:8,stone:12}},{id:'claypit',br:'legno',rank:2,req:['mason'],cost:{wood:10,stone:6}},{id:'potter',br:'legno',rank:3,req:['claypit'],cost:{wood:14,stone:6}},{id:'tilemaker',br:'legno',rank:5,req:['brickworks'],cost:{wood:16,stone:10,coins:30}},{id:'glassworks',br:'legno',rank:5,req:['potter','charcoal'],cost:{wood:20,stone:14,coins:40}},{id:'fisher',br:'campi',rank:2,cost:{wood:12}},{id:'netmaker',br:'campi',rank:4,req:['fisher'],cost:{wood:14,stone:4,coins:20}},{id:'hunter',br:'campi',rank:2,cost:{wood:12}},
  {id:'watchtower',br:'difesa',rank:3,cost:{wood:22,stone:18}},{id:'brickworks',br:'legno',rank:3,req:['claypit'],cost:{wood:16,stone:12}},{id:'limekiln',br:'legno',rank:3,req:['mason'],cost:{wood:14,stone:14}},{id:'mortarworks',br:'legno',rank:5,req:['limekiln'],cost:{wood:16,stone:14,coins:40}},{id:'plasterer',br:'legno',rank:6,req:['mortarworks'],cost:{wood:18,stone:16,coins:50}},{id:'mine',br:'legno',rank:3,req:['mason'],cost:{wood:20,stone:14}},{id:'mill',br:'campi',rank:3,req:['granary'],cost:{wood:20,stone:20}},{id:'noria',br:'campi',rank:5,req:['mill'],cost:{wood:20,stone:12,coins:40}},{id:'school',br:'vita',rank:3,cost:{wood:24,stone:16}},{id:'infirmary',br:'chiesa',rank:3,req:['church'],cost:{wood:22,stone:16}},{id:'soapery',br:'chiesa',rank:4,req:['infirmary'],cost:{wood:16,stone:8,coins:30}},{id:'surgeon',br:'vita',rank:3,req:['school'],cost:{wood:20,stone:12}},{id:'smithy',br:'legno',rank:3,req:['mine','brickworks'],cost:{wood:20,stone:20}},{id:'nailery',br:'legno',rank:4,req:['smithy'],cost:{wood:16,stone:8,coins:30}},{id:'cemetery',br:'chiesa',rank:3,req:['church'],cost:{wood:12,stone:16}},
  {id:'bowyer',br:'difesa',rank:4,req:['watchtower'],cost:{wood:20,stone:8,coins:30}},
  {id:'keep',br:'difesa',rank:5,req:['armory'],cost:{wood:36,stone:50,coins:90}},{id:'curtain',br:'difesa',rank:5,req:['keep'],cost:{wood:10,stone:16,coins:30}},{id:'cornertower',br:'difesa',rank:5,req:['curtain'],cost:{wood:12,stone:20,coins:40}},{id:'castlegate',br:'difesa',rank:5,req:['curtain'],cost:{wood:12,stone:20,coins:40}},
  {id:'shipyard',br:'legno',rank:6,req:['sawmill','charcoal'],cost:{wood:24,stone:12,coins:50}},
  {id:'saltworks',br:'campi',rank:3,req:['fisher'],cost:{wood:14,stone:10}},{id:'butcher',br:'campi',rank:4,req:['hunter','saltworks'],cost:{wood:16,stone:10}},{id:'smokehouse',br:'campi',rank:4,req:['fisher','saltworks'],cost:{wood:16,stone:12}},{id:'icehouse',br:'campi',rank:5,req:['smokehouse'],cost:{wood:16,stone:16,coins:30}},{id:'bakery',br:'campi',rank:4,req:['mill','well'],cost:{wood:20,stone:20}},{id:'pastry',br:'campi',rank:5,req:['bakery'],cost:{wood:18,stone:10,coins:30}},{id:'d5',br:'campi',rank:4,cost:{wood:12}},{id:'d6',br:'vita',rank:4,cost:{wood:20,stone:12}},{id:'sheepfold',br:'campi',rank:4,req:['d5'],cost:{wood:16,stone:4}},{id:'apiary',br:'campi',rank:4,req:['sheepfold'],cost:{wood:16,stone:4,coins:30}},{id:'chandler',br:'campi',rank:5,req:['apiary'],cost:{wood:14,stone:6,coins:30}},{id:'inn',br:'commercio',rank:4,req:['store'],cost:{wood:26,stone:18}},{id:'tavern',br:'commercio',rank:4,req:['inn'],cost:{wood:24,stone:16}},{id:'mercery',br:'commercio',rank:4,req:['store','d3'],cost:{wood:22,stone:16}},{id:'taxoffice',br:'commercio',rank:5,req:['mercery'],cost:{wood:20,stone:14}},{id:'poststation',br:'commercio',rank:6,req:['inn'],cost:{wood:24,stone:16,coins:60}},{id:'guildhall',br:'commercio',rank:6,req:['taxoffice','mercery'],cost:{wood:28,stone:24,coins:80}},{id:'mint',br:'commercio',rank:5,req:['taxoffice'],cost:{wood:20,stone:16,coins:60}},{id:'barracks',br:'difesa',rank:4,req:['watchtower'],cost:{wood:30,stone:28}},{id:'armory',br:'difesa',rank:4,req:['barracks'],cost:{wood:24,stone:20,coins:40}},{id:'gatesmith',br:'difesa',rank:6,req:['armory'],cost:{wood:20,stone:18,coins:60}},{id:'walls',br:'difesa',rank:6,req:['gatesmith'],cost:{wood:30,stone:40,coins:80}},{id:'tilt',br:'difesa',rank:6,req:['stable','armory'],cost:{wood:28,stone:16,coins:70}},{id:'stable',br:'difesa',rank:5,req:['barracks'],cost:{wood:24,stone:12,coins:60}},{id:'illuminator',br:'chiesa',rank:6,req:['c_scriptorium'],cost:{wood:16,stone:10,favors:3}},{id:'farrier',br:'difesa',rank:6,req:['stable'],cost:{wood:16,stone:8,coins:40}},{id:'saddlery',br:'difesa',rank:6,req:['stable'],cost:{wood:14,stone:6,coins:40}},
  {id:'charcoal',br:'legno',rank:3,req:['forester'],cost:{wood:14,stone:4}},{id:'smelter',br:'legno',rank:4,req:['mine','charcoal','brickworks'],cost:{wood:16,stone:24}},{id:'hammer',br:'legno',rank:6,req:['smithy'],cost:{wood:24,stone:16,coins:50}},{id:'blastfurnace',br:'legno',rank:6,req:['smelter','limekiln'],cost:{wood:24,stone:30,coins:60}},{id:'bellfoundry',br:'legno',rank:6,req:['blastfurnace'],cost:{wood:24,stone:20,coins:60}},{id:'clockmaker',br:'legno',rank:6,req:['bellfoundry'],cost:{wood:24,stone:16,coins:80}},
  {id:'retting',br:'tessile',rank:5,cost:{wood:16,stone:6,coins:20}},{id:'ropewalk',br:'tessile',rank:5,req:['retting'],cost:{wood:18,stone:6,coins:30}},
  {id:'weaver',br:'tessile',rank:5,cost:{wood:20,stone:10,coins:30}},{id:'spinnery',br:'tessile',rank:5,req:['weaver'],cost:{wood:14,stone:4,coins:20}},{id:'tailor',br:'tessile',rank:5,req:['weaver'],cost:{wood:20,stone:10,coins:30}},{id:'plaza',br:'vita',rank:5,cost:{stone:30,coins:40}},{id:'hall',br:'vita',rank:5,req:['plaza'],cost:{wood:30,stone:30,coins:60}},
  {id:'dairy',br:'campi',rank:5,req:['sheepfold'],cost:{wood:18,stone:8,coins:30}},{id:'orchard',br:'campi',rank:4,req:['granary'],cost:{wood:14,stone:4,coins:20}},{id:'dovecote',br:'campi',rank:4,req:['sheepfold'],cost:{wood:12,stone:6,coins:25}},{id:'fishpond',br:'campi',rank:4,req:['fisher'],cost:{wood:12,stone:14,coins:25}},{id:'windmill',br:'campi',rank:4,req:['mill'],cost:{wood:20,stone:10,coins:30}},{id:'oilpress',br:'campi',rank:5,req:['windmill'],cost:{wood:14,stone:8,coins:30}},{id:'brewery',br:'campi',rank:5,req:['mill'],cost:{wood:20,stone:10,coins:30}},{id:'winery',br:'campi',rank:6,req:['brewery'],cost:{wood:22,stone:12,coins:40}},{id:'distillery',br:'campi',rank:6,req:['winery'],cost:{wood:20,stone:12,coins:50}},{id:'cheesecave',br:'campi',rank:6,req:['dairy'],cost:{wood:14,stone:16,coins:40}},{id:'creamery',br:'campi',rank:6,req:['dairy'],cost:{wood:16,stone:8,coins:40}},{id:'jamhouse',br:'campi',rank:6,req:['orchard','apiary'],cost:{wood:16,stone:8,coins:40}},
  {id:'tannery',br:'tessile',rank:5,cost:{wood:16,stone:8,coins:30}},{id:'furrier',br:'tessile',rank:6,req:['tannery'],cost:{wood:16,stone:6,coins:40}},{id:'cobbler',br:'tessile',rank:6,req:['tannery'],cost:{wood:14,stone:6,coins:40}},
  {id:'sawmill',br:'legno',rank:5,req:['carpenter'],cost:{wood:20,stone:10,coins:30}},{id:'weir',br:'legno',rank:6,req:['sawmill'],cost:{wood:24,stone:24,coins:50}},{id:'cooper',br:'legno',rank:6,req:['sawmill'],cost:{wood:16,stone:6,coins:30}},{id:'wheelwright',br:'legno',rank:6,req:['sawmill'],cost:{wood:16,stone:8,coins:40}},{id:'beammaker',br:'legno',rank:6,req:['wheelwright'],cost:{wood:24,stone:12,coins:60}},{id:'bridgewright',br:'legno',rank:6,req:['paver','beammaker'],cost:{wood:28,stone:24,coins:60}},
  {id:'dyehouse',br:'tessile',rank:6,req:['retting','weaver'],cost:{wood:20,stone:10,coins:40}},{id:'tapestry',br:'tessile',rank:6,req:['dyehouse'],cost:{wood:18,stone:8,coins:60}},{id:'alumworks',br:'tessile',rank:6,req:['dyehouse'],cost:{wood:18,stone:12,coins:40}},{id:'papermill',br:'tessile',rank:6,req:['weaver'],cost:{wood:18,stone:8,coins:30}},{id:'parchmenter',br:'tessile',rank:6,req:['tannery'],cost:{wood:14,stone:6,coins:25}},{id:'fullery',br:'tessile',rank:6,req:['weaver'],cost:{wood:20,stone:10,coins:40}},
  {id:'swing',br:'vita',rank:2,cost:{wood:8}},{id:'herbalist',br:'vita',rank:2,req:['well'],cost:{wood:10,stone:4}},{id:'washhouse',br:'vita',rank:2,req:['well'],cost:{wood:8,stone:6}},
  {id:'games',br:'vita',rank:3,req:['swing'],cost:{wood:16,stone:8}},{id:'carousel',br:'vita',rank:5,req:['games'],cost:{wood:30,stone:12,coins:50}},
  {id:'flowers',br:'vita',rank:6,req:['plaza'],cost:{wood:4,coins:10}},{id:'statue',br:'vita',rank:6,req:['plaza'],cost:{stone:16,coins:50}},
  // v88: ramo «Chiesa e Curia». Dalla Chiesa in su i progetti costano Favori, che la Curia concede in proporzione alla Fede.
  {id:'parish',br:'chiesa',rank:4,req:['church'],cost:{wood:30,stone:40,favors:4}},
  {id:'abbey',br:'chiesa',rank:5,req:['parish'],cost:{wood:40,stone:60,coins:40,favors:8}},{id:'stainedglass',br:'chiesa',rank:6,req:['abbey'],cost:{wood:18,stone:12,coins:60,favors:3}},
  {id:'cathedral',br:'chiesa',rank:6,req:['abbey'],cost:{wood:60,stone:100,coins:150,favors:16}},
  // v99: attività della chiesa (si comprano coi Favori): elemosina, birra della festa, pellegrini, scriptorium
  {id:'c_alms',br:'chiesa',rank:3,req:['church'],cost:{wood:6,favors:1}},
  {id:'c_ale',br:'chiesa',rank:4,req:['c_alms'],cost:{wood:10,favors:2}},
  {id:'c_portico',br:'chiesa',rank:3,req:['church'],cost:{wood:8,favors:1}},
  {id:'c_refuge',br:'chiesa',rank:4,req:['church'],cost:{wood:20,stone:30,favors:2}},
  {id:'c_fair',br:'chiesa',rank:4,req:['c_ale'],cost:{wood:12,favors:2}},
  {id:'c_pilgrim',br:'chiesa',rank:5,req:['abbey'],cost:{wood:12,favors:2}},
  {id:'c_scriptorium',br:'chiesa',rank:5,req:['abbey'],cost:{wood:14,stone:10,favors:2}},
  // v87: gli editti si sbloccano nell'albero (ramo «Editti del Re»). Restano sempre disponibili il divieto di avanzamento delle case (`noUpgrade`) e il blocco dell'immigrazione (`noImmig`).
  {id:'e_woodDuty',ed:'woodDuty',br:'editti',rank:2,cost:{wood:8}},
  {id:'e_birthBonus',ed:'birthBonus',br:'editti',rank:3,cost:{wood:10,stone:6}},{id:'e_schoolMandatory',ed:'schoolMandatory',br:'editti',rank:3,cost:{wood:12,stone:8}},
  {id:'e_quarantine',ed:'quarantine',br:'editti',rank:4,cost:{wood:14,stone:10}},
  // v110: governo del villaggio. Banalità: il signore fa pagare l'uso del mulino e del forno; corte e gogna: le liti si giudicano in piazza.
  {id:'e_court',ed:'court',br:'editti',rank:3,cost:{wood:10,stone:6}},
  {id:'e_banalities',ed:'banalities',br:'editti',rank:4,cost:{wood:12,stone:8}},
  {id:'e_hosting',ed:'hosting',br:'editti',rank:3,cost:{wood:10,stone:4}} // v180: ospitalità obbligatoria
];
const EXTRA_NAMES={dowse:'Rabdomante',road:'Strade selciate',nocut:'Bosco protetto',e_woodDuty:'Editto: obbligo di legna',e_birthBonus:'Editto: incentivo nascite',e_schoolMandatory:'Editto: istruzione obbligatoria',e_quarantine:'Editto: quarantena',e_hosting:'Editto: ospitalità obbligatoria',e_court:'Editto: corte del villaggio e gogna',e_banalities:'Editto: banalità del forno e del mulino',c_alms:'Elemosina della chiesa',c_ale:'Birra della chiesa alla festa',c_fair:'Fiera del patrono e mercato sul sagrato',c_portico:'Scuola nel portico',c_refuge:'Torre-rifugio',c_pilgrim:'Foresteria dei pellegrini',c_scriptorium:'Scriptorium e biblioteca'};
const PROJ_BY=Object.fromEntries(PROJ.map(p=>[p.id,p]));
const PROJ_NAMES=Object.fromEntries(PROJ.map(p=>[p.id,EXTRA_NAMES[p.id]||({d2:'Zona agricola',d3:'Zona di mercato',d4:'Zona forestale',d5:'Zona di pascolo',d6:'Zona ad alta densità'})[p.id]||(BT[p.id]?BT[p.id].name:p.id)]));
// v202.5: il vantaggio di ogni mestiere, dichiarato in un posto solo e mostrato in ogni scheda dei Progetti del Re.
// Categorie: dove si vede il beneficio. borgo = effetto diretto sugli abitanti, sul lavoro o sulle scorte · commercio = denari e mercanti ·
// fede = Fede e Favori della Curia · difesa = briganti, lupi, feriti · filiera = anello di una catena: serve ad altri mestieri (e sblocca i successivi).
// Ogni edificio dell'albero (e ogni attività della chiesa) deve avere la sua riga: tests/vantaggi.js lo verifica.
const GAIN_CATS={borgo:'Borgo',commercio:'Commercio',fede:'Fede',difesa:'Difesa',filiera:'Filiera'};
const PROJ_GAIN={
  // — Vita —
  well:['borgo',"Acqua alle case entro 30 celle e zona più piacevole."],
  aqueduct:['borgo',"Con 8 condotte posate dal fontaniere i pozzi portano l'acqua il 50% più lontano."],
  bathhouse:['borgo',"Nei giorni caldi le case entro 45 celle si ammalano il 30% in meno; +3 di gioia nelle case di livello 2 o più."],
  school:['borgo',"I bambini imparano a leggere: le case migliorano più in fretta e le botteghe rendono di più. Serve per il livello 4."],
  surgeon:['difesa',"Dopo ogni scontro i feriti (guerrieri, lupi, briganti) delle case entro 45 celle guariscono molto più in fretta."],
  plaza:['borgo',"Piazza con fontana: la zona diventa molto più piacevole."],
  hall:['borgo',"Con un musicante: +6 di felicità a chi abita entro 45 celle."],
  swing:['borgo',"+2 di felicità a chi abita entro 30 celle, senza addetti."],
  herbalist:['borgo',"Entro 32 celle: malattie −20%, guarigioni +40%, morti −30%; frena un po' il contagio."],
  washhouse:['borgo',"+2 di felicità a chi abita entro 30 celle, senza addetti."],
  games:['borgo',"+3 di felicità a chi abita entro 42 celle, senza addetti."],
  carousel:['borgo',"+5 di felicità a chi abita entro 54 celle: l'attrazione più amata."],
  flowers:['borgo',"Piccola decorazione: più attrattiva nei dintorni."],
  statue:['borgo',"Monumento: aumenta l'attrattiva della zona."],
  // — Commercio —
  store:['borgo',"Tiene fino a 1000 pezzi (100 per merce) e le assi: senza magazzino falegnameria e segheria restano ferme."],
  inn:['commercio',"Ospita mercanti, pellegrini e artigiani di passaggio (senza locanda non ne arrivano); qualcuno si ferma a vivere in paese."],
  tavern:['borgo',"Con un taverniere: +4 di felicità a chi abita entro 36 celle; attrae nuovi abitanti."],
  mercery:['commercio',"Le botteghe consegnano qui attrezzi, pane, tessuto e abiti (fino a 40 per merce) e le famiglie entro 135 celle vengono a ritirarli."],
  taxoffice:['commercio',"Entrate fisse: ogni casa paga ogni 7 giorni 1, 3, 5, 10 o 20 monete d'argento secondo il livello."],
  poststation:['commercio',"Le carovane dei mercanti arrivano il doppio più in fretta e portano più visitatori (serve un cavallo con la sella)."],
  guildhall:['borgo',"Cantieri il 30% più veloci e nuovi edifici −10% di legno e pietra, finché lo statuto è rinnovato (ogni 6 giorni)."],
  mint:['commercio',"Conia fino a 12 monete d'argento al giorno (3 per barra di ferro e carbone) per le casse del Centro Cittadino."],
  // — Chiesa e Curia —
  chapel:['fede',"Serve le case entro 36 celle per salire dal livello 2; con la Fede degli abitanti la Curia concede Favori."],
  church:['fede',"Serve le case entro 54 celle dal livello 2; molto attraente; fa crescere Fede e Favori."],
  parish:['fede',"Serve le case entro 66 celle; più Fede e più Favori della chiesa."],
  abbey:['fede',"Serve le case entro 78 celle; molta Fede e Favori più frequenti."],
  cathedral:['fede',"Serve le case entro 96 celle e fa fiorire la Fede del borgo."],
  gravecarver:['fede',"Ogni altare dà alla Curia più Favori e, con tutti, la fede dura di più (fino a 6)."],
  illuminator:['fede',"Ogni codice miniato dà alla Curia più Favori e rende la scuola un po' più veloce (fino a 6)."],
  stainedglass:['fede',"Ogni vetrata istoriata dà alla Curia più Favori e rende più dolce andare in chiesa (fino a 6)."],
  infirmary:['borgo',"Un erborista cura i malati entro 45 celle: guariscono prima, rischiano meno; frena le epidemie."],
  soapery:['borgo',"Con sapone per il 25% degli abitanti il rischio di ammalarsi scende fino al 40%."],
  cemetery:['borgo',"I defunti ricevono sepoltura: senza cimitero i morti rendono la zona meno piacevole."],
  c_alms:['fede',"Chi ha una chiesa servita vicino riceve pane anche quando il cibo scarseggia: conta come cibo per i bisogni della casa."],
  c_ale:['fede',"A ogni festa di paese la chiesa vende la sua birra: +10 monete alle casse."],
  c_portico:['borgo',"Le chiese fanno anche da scuola, con un religioso come maestro: 4 posti (chiesa), 6 (pieve), 8 (abbazia), 10 (cattedrale)."],
  c_refuge:['difesa',"I cittadini entro 48 celle non sono chiamati alle armi e metà del bottino dei briganti è messo in salvo tra le mura della chiesa."],
  c_fair:['fede',"A ogni festa il mercato sul sagrato rende 6 monete più 2 per titolo, 1 Favore e porta 3 forestieri alla locanda."],
  c_pilgrim:['fede',"Con l'abbazia servita arrivano il 50% di visitatori in più alla locanda."],
  c_scriptorium:['fede',"I Favori dei monaci raddoppiano e salgono ancora se il borgo ha carta o pergamena."],
  // — Legno e pietra —
  forester:['borgo',"Pianta alberi nelle zone forestali: il bosco ricresce e il legno non finisce."],
  carpenter:['borgo',"2 assi per legno: senza falegnameria le assi di scuola, chiesa, taverna e altri edifici si pagano 2 legni l'una."],
  mason:['borgo',"I muratori portano i materiali ai cantieri e costruiscono il 60% più in fretta degli altri operai."],
  claypit:['filiera',"Argilla (3 ogni 8 s per addetto) per fornace, vasaio, tegolaio e follone."],
  mine:['filiera',"Il ferro dei filoni serve a fucina, fonderia e altoforno; i filoni più ricchi sono le zone rosse della mappa del suolo."],
  brickworks:['filiera',"Mattoni per fucina, fonderia, forno e caserma: senza fornace si paga in pietra, più cara."],
  limekiln:['filiera',"Calce per fonderia, mulino, chiesa e caserma."],
  charcoal:['filiera',"Carbone per fonderia, fornace e calcinaio; dà anche potassa (vetro, sapone) e pece (cantiere navale)."],
  smithy:['borgo',"Attrezzi dal ferro (3 per ferro); con la priorità «Armi grezze» forgia prima armi più scadenti di quelle dell'armaiolo (bonus dimezzato, si spezzano più spesso): con gli attrezzi i giardini rendono il 10% in più."],
  smelter:['commercio',"Barre di ferro che i mercanti pagano a caro prezzo; il fabbro ne ricava 5 attrezzi invece di 3 dal ferro."],
  hammer:['borgo',"Il fabbro ricava il doppio di attrezzi da ogni barra o ferro."],
  blastfurnace:['filiera',"Fonde 3 ferri in 5 barre (la fonderia: 2 in 2): più barre dallo stesso ferro. Serve alla fonderia di campane."],
  nailery:['borgo',"Con chiodi per metà degli abitanti gli edifici si logorano il 20% in meno."],
  stonecarver:['commercio',"Capitelli e statue fanno del borgo una meta: i mercanti in visita trattano più pezzi."],
  paver:['borgo',"Con 20 lastre in magazzino le strade selciate sono il 12% più veloci e si consumano la metà."],
  potter:['borgo',"Con stoviglie per metà degli abitanti il paese guadagna fino a +2 di benessere; si vendono anche alle città."],
  tilemaker:['borgo',"Fino a 3 case al giorno ricevono un tetto di tegole: si logora la metà e d'inverno si soffre meno il freddo."],
  glassworks:['borgo',"Vetrate alle case di livello 2 o più: +2 di benessere e meno febbre d'inverno."],
  mortarworks:['borgo',"Ogni cantiere che chiede almeno 8 pietre usa 2 malte e costa il 15% di pietra in meno."],
  plasterer:['borgo',"Le case intonacate d'inverno bruciano fino al 40% di legna da ardere in meno."],
  palisader:['difesa',"Ogni 6 pali fanno un tratto di palizzata: +5% di difesa contro i predoni."],
  basketmaker:['borgo',"Con ceste per un quinto degli abitanti si porta un pezzo in più a viaggio anche senza carro e la frutta marcisce il 30% in meno."],
  shipyard:['borgo',"Barche da pesca: +1 pesce per ciclo al pescatore. Chiatte: +2 pezzi per merce a ogni visita di carovana."],
  bellfoundry:['difesa',"Ogni campana (al massimo 3): +5% di difesa contro i briganti e più Favori dalla Curia."],
  clockmaker:['borgo',"L'orologio della torre: finché c'è, tutti lavorano il 5% più in fretta."],
  sawmill:['borgo',"3 assi per legno invece delle 2 del falegname: più assi con meno legname."],
  weir:['borgo',"Mulino, segheria, follone e cartiera entro 40 celle lavorano il 25% più in fretta."],
  cooper:['borgo',"Ogni botte in magazzino dà +1 a ciclo a birrificio, cantina, macelleria e affumicatoio."],
  wheelwright:['borgo',"Con un carro in magazzino gli abitanti trasportano 2 pezzi a viaggio invece di 1."],
  beammaker:['borgo',"Ogni miglioramento di una casa usa 1 trave e i costruttori finiscono in tre quinti del tempo."],
  bridgewright:['borgo',"I fiumi non gelati si attraversano entro 16 celle dal cantiere, a velocità di strada."],
  // — Campi e allevamenti —
  granary:['filiera',"Conserva il grano in eccedenza delle fattorie e le scorte di cibo; il mulino lo macina."],
  fisher:['borgo',"Pesce per le famiglie (2 ogni 7 s per pescatore): cibo che non dipende dai campi."],
  netmaker:['borgo',"Con 2 reti per capanna di pescatori ogni uscita rende il 25% di pesce in più."],
  hunter:['borgo',"Selvaggina per le famiglie (2 ogni 8 s per cacciatore): un cibo a sé, scarso d'inverno."],
  saltworks:['filiera',"Sale (+3 ogni 8 s per addetto) per macellaio, affumicatoio, caseificio e pellicciaio."],
  butcher:['borgo',"Conserve di carne che sfamano le case quando manca il cibo fresco (4 conserve da 2 carni)."],
  smokehouse:['borgo',"Conserve di pesce che sfamano le case quando manca il cibo fresco (4 da 2 pesci)."],
  icehouse:['borgo',"Con ghiaccio per il 15% degli abitanti la frutta marcisce la metà e le bevande fresche rallegrano."],
  bakery:['borgo',"Pane per le famiglie (3 pagnotte per farina): il cibo più diffuso del borgo."],
  pastry:['borgo',"I dolci si mangiano prima di ogni altra scorta, saziano di più e rallegrano le case."],
  sheepfold:['filiera',"Lana per il tessitore e latte per caseificio e burrificio; le pecore pascolano nel recinto."],
  apiary:['borgo',"Miele (cibo di riserva) e cera per candele e codici; il birrificio ne fa idromele."],
  chandler:['borgo',"Con candele per il 30% degli abitanti il paese guadagna fino a +2 di benessere."],
  mill:['filiera',"Trasforma il grano in farina per panettieri, birrificio e pasticcere."],
  noria:['borgo',"Irriga i campi entro 24 celle: il contadino ricava un terzo di grano in più a ogni raccolto."],
  dairy:['borgo',"Il formaggio sfama le case come le conserve (serve un ovile con i pastori)."],
  cheesecave:['commercio',"Il formaggio stagionato sazia di più (25 invece di 15) e vale molto ai mercanti."],
  creamery:['borgo',"Il burro salato nutre come il formaggio, si conserva bene (fino a 30) e si vende ai mercanti."],
  jamhouse:['borgo',"Conserve di frutta che non marciscono: nutrono tutto l'anno, anche d'inverno, e si vendono bene."],
  orchard:['borgo',"Frutta fresca (3 per ciclo in estate e autunno): più cibo per le famiglie, che marcisce piano."],
  dovecote:['borgo',"Ogni 2 raccolti un contadino sparge 1 concime e porta 1 grano in più."],
  fishpond:['borgo',"1 pesce a ciclo in ogni stagione, anche col ghiaccio."],
  windmill:['borgo',"Macina senza acqua (3 grano → 2 farina) e aumenta la scorta di farina."],
  oilpress:['borgo',"L'olio alimenta le lampade come le candele e conta per la luce del paese."],
  brewery:['borgo',"La taverna serve un boccale al giorno e rende più contento il vicinato."],
  winery:['commercio',"Il vino rende la taverna ancora più allegra e si vende bene in città."],
  distillery:['commercio',"L'acquavite vale molto ai mercanti e disinfetta: con il cerusico le ferite guariscono il 50% più in fretta."],
  // — Tessile e cuoio —
  retting:['filiera',"Fibra di lino e canapa per il telaio e il cordaio."],
  ropewalk:['commercio',"Corde che i mercanti comprano e che rinforzano le riparazioni degli edifici."],
  weaver:['filiera',"Tessuto da lana o lino per sartoria, tintoria, cartiera e follone."],
  spinnery:['filiera',"Dal filo il telaio ricava 3 pezze invece di 2: +50% di tessuto."],
  tailor:['borgo',"Abiti alle case dal livello 3: +3 di felicità."],
  tannery:['filiera',"Cuoio dalle pelli per calzolaio, pellicciaio, pergamenaio e sellaio."],
  furrier:['borgo',"Con pellicce per un quarto degli abitanti il freddo fa ammalare il 30% in meno."],
  cobbler:['borgo',"Con scarpe per il 40% degli abitanti tutto il paese è più contento (fino a +3)."],
  parchmenter:['borgo',"La pergamena vale come la carta: scuola più veloce e scriptorium più generoso."],
  dyehouse:['filiera',"Pezze tinte: il sarto ne ricava 3 abiti invece di 2."],
  fullery:['filiera',"Panno follato: il sarto ne ricava 3 abiti invece di 2."],
  tapestry:['borgo',"Nelle case di livello 3 o più gli arazzi alle pareti rallegrano la famiglia (fino a 8)."],
  alumworks:['commercio',"L'allume si vende bene ai mercanti e raddoppia il ciclo della tintoria."],
  papermill:['borgo',"Con fogli per il 20% degli abitanti la scuola insegna fino al 40% più in fretta e lo scriptorium dà il 50% di Favori in più."],
  // — Difesa —
  watchtower:['difesa',"Gli arcieri tirano ai predoni entro 24 celle; il 30% più forte se una caserma presidia il lato."],
  bowyer:['difesa',"Fornisce alla caserma archi con frecce (da asse e corda)."],
  barracks:['difesa',"Due abitanti diventano guerrieri e escono incontro ai nemici."],
  armory:['difesa',"Lance e spade per la caserma: il doppio del fabbro per ciclo."],
  gatesmith:['difesa',"Con le ferrate montate i predoni portano via fino al 50% di bottino in meno."],
  walls:['difesa',"Più difesa contro le razzie (fino a 2 tratti) e +2 di gioia entro 60 celle nelle case di livello 2 o più."],
  keep:['difesa',"Il Mastio è il cuore del castello: con la cinta chiusa dà difesa contro le razzie (+20%), rifugio ai cittadini entro 48 celle e +2 di gioia alle case di livello 2 o più entro 60 celle."],
  curtain:['difesa',"Tratto di mura 6×2: i pezzi si trascinano in linea retta. Con torri d'angolo e porta chiudono la cinta attorno al Mastio."],
  cornertower:['difesa',"Torre 4×4 per gli angoli della cinta: la cortina si appoggia a un suo lato."],
  castlegate:['difesa',"Porta 6×2 con corsia libera al centro: è l'unico passaggio della cinta (i pezzi vanno finiti perché la cinta sia chiusa)."],
  stable:['difesa',"Cavalli (fino a 6): con un cavallo e un carro tutti i trasporti portano 3 pezzi; ogni cavallo rinforza la difesa."],
  farrier:['difesa',"Coi cavalli ferrati il carro tira un viaggio in più e la cavalleria vale il 50% di più in difesa."],
  saddlery:['difesa',"Ogni cavallo sellato rende la cavalleria più forte in difesa (fino a 6 selle)."],
  tilt:['difesa',"Torneo ogni 10 giorni: per 2 giorni +4 di gioia a tutti e mezzo Favore dalla Curia."]
};
// ciò che si sblocca dopo questo progetto (chi lo ha tra i prerequisiti): lo mostra la scheda dei mestieri «Filiera»
const projUnlocks=id=>PROJ.filter(p=>(p.req||[]).includes(id)&&!p.ed).map(p=>p.id);
// strumenti che si possiedono insieme a un altro progetto (togliere la protezione dal bosco si può se si può metterla)
const OWN_VIA={cutok:'nocut'};
const owns=id=>{const k=OWN_VIA[id]||id;return !S.story||!PROJ_BY[k]||!!S.proj[k];};
const dwHint=()=>owns('dowse')?' (B)':' (è un progetto del Re: compralo nell\'albero, 🏛️)';
const TOWER_R=24,TOWER_DPS=6,TOWER_POST=1.3,SIEGE_HOLD=90,SIDE_TXT={w:'ovest',n:'nord',e:'est',s:'sud'};
// v62: forza relativa ai predoni (un predone = 1): cittadino 1/3, guerriero 1, guerriero armato 5/3 (sia punti ferita sia danno al secondo).
// I valori qui sono quelli di un predone di forza 1 (24 pf, 4 danni/s): la banda del momento ha un moltiplicatore `pow` e i difensori scendono in campo con lo stesso moltiplicatore, così i rapporti restano sempre quelli.
const FRATIO={wolf:1/6,citizen:1/3,warrior:1,armed:5/3,soldier:5/3,crude:4/3}; // v205: crude = arma grezza del fabbro (bonus metà di quella dell'armaiolo)
const ENEMY={raider:{hp:24,dps:4,spd:0.9},royal:{hp:90,dps:6,spd:0.9},soldier:{hp:40,dps:7,spd:1.1},
  wolf:{hp:24*FRATIO.wolf,dps:4*FRATIO.wolf,spd:1.15},
  citizen:{hp:24*FRATIO.citizen,dps:4*FRATIO.citizen,spd:1},warrior:{hp:24*FRATIO.warrior,dps:4*FRATIO.warrior,spd:1.1},armed:{hp:24*FRATIO.armed,dps:4*FRATIO.armed,spd:1.1}};
const WOUND_WAR=35,WOUND_CIT=60,HEAL_HOME=0.05,HEAL_CER=0.35,PREY_R=14; // v65: sotto WOUND_WAR/WOUND_CIT di salute guerrieri e cittadini non scendono in campo; guarigione al secondo a casa e vicino a un cerusico; raggio di caccia dei lupi (celle)
const DRAFT_R=28,DRAFT_MAX=8,DRAFT_SHARE=0.2; // v62: tetto ai cittadini chiamati alle armi per ogni banda (non solo in campo insieme): così un assalto non svuota il paese
const wolf0=()=>({next:0,seq:0,arm:0,killed:0,lost:0,eaten:0,bitten:0,dead:0,bands:{}});
const raid0=()=>({next:0,repelled:0,killed:0,lost:0,stolen:0,bands:{},seq:0,pow:1,fallen:0,drafted:0,arm:0,last:null,saved:0,spoils:[],sid:0,recovered:0,lostLoot:0});
// v109: torre-rifugio. Col progetto «Torre-rifugio» (ramo Chiesa e Curia) un edificio sacro servito, dalla chiesa in su, ha un campanile fortificato: i cittadini entro REFUGE_R celle
// ci si rifugiano (non sono chiamati alle armi, quindi non cadono in combattimento) e metà del bottino dei briganti viene messo al sicuro tra le sue mura (`S.raid.saved`).
const REFUGE_R=48,REFUGE_LOOT=0.5;
const refugeBuildings=()=>{const r=owns('c_refuge')?[...buildings.values()].filter(b=>b.state==='done'&&SAC[b.type]&&SAC[b.type].tier>=2&&b.workers.length):[];if(castleOn()){const k=buildings.get(S.castle.keep);if(k&&k.state==='done')r.push(k);}return r;}; // v206: il mastio di un castello a cinta chiusa è un rifugio
const refugeAt=cell=>refugeBuildings().some(b=>cellDist(b.cell,cell)<=REFUGE_R);
const war0=()=>({phase:'none',at:0,wave:0,hold:0,defeats:0,killed:0});
const nd=(t,cur,n,h)=>({t,cur:Math.min(cur,n),n,h});
const openRoutes=()=>S.routes.filter(r=>r.open).length;
// v174: il titolo non dipende più solo da quanti abitanti ci sono e da qualche edificio. Con 113 edifici e tanti sistemi, la popolazione cresce molto più in fretta del resto (3 → 78 abitanti in 7 giorni) e i titoli arrivavano prima che si fosse usato quanto il titolo precedente aveva concesso.
// Ora il Re guarda anche come sta il borgo (felicità, case migliorate, scuola) e soprattutto da quanto tempo regge: i «giorni di buon governo» (`S.gov`).
// Un giorno è di buon governo se meno di una casa su dieci ha fame, i malati sono meno del 15% e la felicità media è almeno 45. Si accumula in tempo reale di gioco; una giornata storta ne cancella una buona (GOV_BAD).
// (Prima misura con un bot: con «nessuna casa con fame» e -2 per giornata storta, in un borgo di 130 abitanti bastava una casa affamata per azzerare il contatore e il titolo restava fermo per 50 giorni; lo stesso con un solo malato di peste.)
// v179: i giorni contano solo da quando il borgo ha già tutti gli altri requisiti del titolo successivo: prima si costruisce, poi il Re sta a guardare se regge.
// `S.gov` è quindi il periodo di prova del titolo in corso: sale di un giorno per ogni giorno buono mentre gli altri requisiti sono soddisfatti, scende di un giorno per ogni giorno storto,
// resta fermo se gli altri requisiti mancano, e si azzera quando il titolo arriva. Il titolo ottenuto non si perde mai (il rango non scende), quindi non serve alcun pavimento.
const GOV_NEED=[0,0,2,2,2,3,4]; // giorni di buon governo da accumulare, a requisiti soddisfatti, per ottenere il titolo r (indice = titolo; il Casale non ne chiede, è il primo passo)
const GOV_WAR=4; // idem per la guerra del Re, che non scoppia subito dopo il titolo di Città
const GOV_OLD=[0,0,3,5,9,14,20]; // v174-v177: giorni cumulati dall'inizio della partita richiesti dal titolo r; serve solo a leggere i salvataggi di quelle versioni
const GOV_JOY=45,GOV_SICK=0.15,GOV_HUNGER=0.1,GOV_BAD=1,GOV_POP=3;
// (nessuna condizione sull'epidemia in sé: un solo malato di peste non fa un borgo mal governato; conta quanti sono i malati)
const govGood=st=>st.pop>=GOV_POP&&st.hungry<=st.houses*GOV_HUNGER&&st.avgJoy>=GOV_JOY&&st.sick<=st.pop*GOV_SICK;
const GOV_HINT='Il periodo di prova parte quando hai tutti gli altri requisiti. Conta un giorno per ogni giorno di buon governo: meno di una casa su dieci ha fame, malati sotto il 15% e felicità media di almeno 45. Un giorno storto ne cancella uno buono.';
const govNd=n=>Object.assign(nd('Giorni di buon governo',Math.floor(S.gov||0),n,GOV_HINT),{gov:true}); // gov: la voce che conta solo a requisiti soddisfatti
const housesFrom=(st,k)=>{let n=0;for(let i=k;i<st.levels.length;i++)n+=st.levels[i];return n;}; // case di livello k o più
// requisiti per il titolo successivo: RANK_NEEDS[r+1] = ciò che il Re vuole vedere per concedere il titolo r+1
const RANK_NEEDS=[null,
  st=>[nd('Abitanti',st.pop,8),nd('Taglialegna',st.built.wood||0,1),nd('Cava di pietra',st.built.quarry||0,1),nd('Case',st.houses,3)],
  st=>[nd('Abitanti',st.pop,16),nd('Pozzo',st.built.well||0,1),nd('Lotti di mercato',st.dc[3],4),govNd(GOV_NEED[2])],
  st=>[nd('Abitanti',st.pop,30),nd('Chiesa o cappella',st.built.sacred||0,1),nd('Fattoria',st.farms,1),nd('Felicità media',Math.round(st.avgJoy),50),govNd(GOV_NEED[3])],
  st=>[nd('Abitanti',st.pop,44),nd('Torre di guardia',st.built.watchtower||0,1),nd('Assalti respinti',S.raid.repelled,2),nd('Case di livello 2 o più',housesFrom(st,2),6),govNd(GOV_NEED[4])],
  st=>[nd('Abitanti',st.pop,64),nd('Merceria',st.built.mercery||0,1),nd('Locanda',st.built.inn||0,1),nd('Caserma',st.built.barracks||0,1),nd('Scuola',st.built.school||0,1),nd('Alfabetizzati',st.schooled,4),nd('Felicità media',Math.round(st.avgJoy),55),govNd(GOV_NEED[5])],
  st=>[nd('Abitanti',st.pop,90),nd('Sala delle feste',st.built.hall||0,1),nd('Piazza',st.built.plaza||0,1),nd('Rotte aperte',openRoutes(),2),nd('Case di livello 3 o più',housesFrom(st,3),8),nd('Felicità media',Math.round(st.avgJoy),60),govNd(GOV_NEED[6])]];
const WAR_NEEDS=st=>[nd('Abitanti',st.pop,110),nd('Case signorili',st.levels[4]+st.levels[5],3),nd('Rotte aperte',openRoutes(),3),govNd(GOV_WAR)];
const needsMet=a=>a.every(x=>x.cur>=x.n);
const othersMet=a=>needsMet(a.filter(x=>!x.gov)); // tutti i requisiti tranne i giorni di buon governo: da quando valgono, parte il periodo di prova
const nextNeeds=st=>S.rank<6?RANK_NEEDS[S.rank+1](st):WAR_NEEDS(st); // requisiti del prossimo passo: il titolo successivo o, dalla Città, la guerra
// v88: Fede (0-100) = devozione media di chi vive in case di livello 2 o più (da lì si prega), contando 0 chi non ha un edificio sacro a portata.
// La Curia concede un Favore ogni tanto: più spesso con la Fede alta (da 20 in su) e con più gradini sacri costruiti.
const FAV_BASE=0.25,FAITH_MIN=20; // favori al giorno con Fede 100 e un solo gradino
function faithTarget(){
  let sum=0,n=0;
  for(const v of villagers){const h=v.home&&buildings.get(v.home);if(!h||h.state!=='done'||h.level<2)continue;n++;if(h.flags.church)sum+=v.n.church;}
  return n?sum/n:0;
}
function sacredTiers(){const t=new Set();for(const b of buildings.values())if(b.state==='done'&&SAC[b.type])t.add(b.type);return t.size;}
function curiaRate(){ // favori per giorno
  const tiers=sacredTiers();if(!tiers||S.faith<=FAITH_MIN)return 0;
  return FAV_BASE*Math.pow((S.faith-FAITH_MIN)/(100-FAITH_MIN),1.5)*(1+0.2*(tiers-1))*(1+BELL_FAVOR*Math.min(BELL_CAP,S.stock.bells|0))*(1+CODEX_FAVOR*Math.min(CODEX_CAP,S.stock.codices|0))*(1+STAIN_FAVOR*Math.min(STAIN_CAP,S.stock.stained|0))*(1+ALTAR_FAVOR*Math.min(ALTAR_CAP,S.stock.altars|0));
}
function faithTick(){
  S.faith+=(faithTarget()-S.faith)/(DAY*0.5);
  S.faith=Math.max(0,Math.min(100,S.faith));
  S.favM+=curiaRate()/DAY;
  while(S.favM>=1){S.favM-=1;S.favors++;hooks.toast('⛪ La Curia vi concede un Favore: spendetelo nel ramo «Chiesa e Curia» dell\'albero (🏛️).');}
}
function faithInfo(){
  const rate=curiaRate();
  return {faith:S.faith,favors:S.favors|0,rate,daysToNext:rate>0?(1-S.favM)/rate:null,tiers:sacredTiers(),sacred:countDone('church'),active:sacredTiers()>0};
}
function regnoTick(){
  if(!S.story)return;
  faithTick();
  S.rk=(S.rk|0)+1;
  if(S.rk%4===0){
    // v174: giorni di buon governo. Si contano finché c'è un titolo (o la guerra) da meritare; dt in secondi di gioco, limitato per non regalare giorni dopo una pausa o un caricamento.
    // v179: salgono solo se gli altri requisiti del passo successivo sono già soddisfatti; un giorno storto li fa scendere comunque; a titolo ottenuto (o guerra dichiarata) si ricomincia da zero.
    const track=S.rank<6||(S.rank===6&&S.war.phase==='none'),dt=Math.max(0,Math.min(20,S.t-(S.govT||S.t)));S.govT=S.t;
    const st=track?stats():null;
    if(track){
      if(!govGood(st))S.gov=Math.max(0,(S.gov||0)-GOV_BAD*dt/DAY);
      else if(othersMet(nextNeeds(st)))S.gov=(S.gov||0)+dt/DAY;
    }
    if(S.rank<6){
      if(needsMet(nextNeeds(st))){S.rank++;S.gov=0;S.msgs.push({k:'rank',r:S.rank});if(S.rank===3)S.raid.next=Math.round(DAY*1.5);}
    }else if(track&&needsMet(nextNeeds(st))){
      S.gov=0;S.war.phase='warn';S.war.at=S.t+3*DAY;S.msgs.push({k:'war'});
    }
  }
  raidTick();wolfTick();spoilsTick();warTick();deployTick();aidTick();
  if(S.aqRule&&S.t>25)tell('aq0','Acqua: sotto il Centro Cittadino passa una falda già nota (zone azzurre sulla mappa del suolo, tasto L). Per scavare altri pozzi cerca le falde con il Rabdomante'+dwHint()+'.');
}
// progetti del Re
function projectState(id){
  const p=PROJ_BY[id];if(!p)return {known:false};
  const owned=!!S.proj[id]||!S.story,locked=S.rank<p.rank,miss=[];
  for(const r of ['wood','stone','iron'])if(p.cost[r]&&uncommitted(r)<p.cost[r])miss.push(r);
  if(p.cost.coins&&S.coins<p.cost.coins)miss.push('coins');
  if(p.cost.favors&&(S.favors|0)<p.cost.favors)miss.push('favors');
  const need=(p.req||[]).filter(q=>!(S.proj[q]||!S.story));
  return {known:true,owned,locked,need,afford:!miss.length,miss,rank:p.rank,br:p.br,ed:p.ed||null,req:p.req||[],cost:p.cost};
}
function buyProject(id){
  const p=PROJ_BY[id];if(!p)return {ok:false,msg:'Progetto sconosciuto.'};
  const ps=projectState(id);
  if(ps.owned)return {ok:false,msg:'Questo progetto è già tuo.'};
  if(ps.locked)return {ok:false,msg:'Il Re concede questo progetto solo al titolo di '+RANK_NAMES[p.rank]+'.'};
  if(ps.need.length)return {ok:false,msg:'Prima serve il progetto precedente nell\'albero: '+ps.need.map(q=>PROJ_NAMES[q]||q).join(' e ')+'.',need:ps.need};
  if(!ps.afford){const nm={wood:'legno',stone:'pietra',iron:'ferro',coins:'denari',favors:'Favori'};return {ok:false,msg:'Non basta: servono '+ps.miss.map(r=>p.cost[r]+' di '+nm[r]).join(' e ')+' (parte del materiale è già destinata ai cantieri).'};}
  for(const r of ['wood','stone','iron'])if(p.cost[r])S.stock[r]-=p.cost[r];
  if(p.cost.coins)S.coins-=p.cost.coins;
  if(p.cost.favors)S.favors-=p.cost.favors;
  S.proj[id]=true;
  return {ok:true,msg:p.ed?'Il Re ti concede questo editto: puoi emanarlo e ritirarlo quando vuoi dal pannello degli editti (📜).':'Progetto acquistato: ora puoi costruirlo.'};
}
const msgCount=()=>S.msgs.length,peekMsg=()=>S.msgs[0]||null,takeMsg=()=>S.msgs.shift()||null;
function regnoInfo(st0){
  const st=st0||stats(),nx=(S.rank<6||(S.rank===6&&S.war.phase==='none'))?nextNeeds(st):null;
  return {story:S.story,rank:S.rank,name:RANK_NAMES[S.rank],nextName:S.rank<6?RANK_NAMES[S.rank+1]:S.rank===6?RANK_NAMES[7]:null,needs:nx,warNeeds:S.rank===6,war:S.war,raid:S.raid,raiders:enemiesOf('raid').length,wolves:enemiesOf('wolf').length,wolf:S.wolf,royals:enemiesOf('royal').length};
}
// truppe: predoni (side 'raid'), esercito del Re ('royal') e soldati della caserma ('mine') vivono in `guests` con mil:true, così si salvano e si disegnano come i viandanti
function enemiesOf(side){const r=[];for(const g of guests)if(g.mil&&g.side===side)r.push(g);return r;}
function newMil(side,kind,cell,path,target,mult){
  const E=ENEMY[kind],m=mult||1;
  return {id:nextId++,guest:true,mil:true,side,kind,hp:E.hp*m,mhp:E.hp*m,dps:E.dps*m,pw:m,spd:E.spd,target,x:cx2w(cell%N),z:cy2w((cell/N)|0),cell,exit:cell,path,state:'mGo',timer:0,hold:0,moving:false,inside:false,fa:0,carry:null,res:false,horse:false,caravan:false,band:0,loot:0,home:0,tgt:0};
}
function pickTarget(){
  const c=[];for(const b of buildings.values())if(b.state==='done'&&(b.type==='store'||b.type==='granary'||b.type==='mercery'))c.push(b);
  return c.length?c[(Math.random()*c.length)|0]:null;
}
function pickCenter(){let c=null;for(const b of buildings.values())if(b.type==='store'&&b.state==='done'){if(b.center)return b;c=b;}return c;}
function raidTick(){
  const R=S.raid;
  if(S.rank<3||S.war.phase==='warn'||S.war.phase==='fight')return;
  if(enemiesOf('raid').length)return;
  if(!R.seq&&!R.next&&!R.arm){R.arm=1;R.next=Math.round(DAY*1.5);} // v62: il primo timer si arma una volta sola (ora che si attacca di notte scade spesso di giorno)
  R.next=Math.max(0,R.next-1);
  if(R.next>0||S.ph!=='night')return; // v62: i briganti attaccano di notte
  if(!spawnRaid())R.next=15;
}
// v62: forza della banda. Cresce con il benessere (felicità media: un borgo ricco fa gola) e con le difese (torri, guerrieri, armi: i briganti si organizzano).
// pow va da 0,7 a 1,7 e moltiplica punti ferita e danno dei predoni; dv (0-1) aggiunge anche qualche predone in più.
function raidPower(){
  let tw=0;for(const b of buildings.values())if(b.state==='done'&&b.type==='watchtower')tw++;
  const dv=Math.min(1,tw*0.15+warriorPosts()*0.1+Math.min(S.stock.weapons||0,10)*0.02+Math.min(S.stock.horses||0,HORSE_CAP)*HORSE_DEF*(1+HSHOE_DEF*shodCover())+Math.min(S.stock.saddles||0,S.stock.horses||0,SADDLE_CAP)*SADDLE_DEF+Math.min(WALL_MAX,countDone('walls'))*WALL_DEF+castleDef()+Math.floor(Math.min(S.stock.stakes||0,STAKE_CAP)/STAKE_PER)*STAKE_DEF+Math.min(S.stock.bells||0,BELL_CAP)*BELL_DEF);
  let js=0;for(const v of villagers)js+=v.joy;
  const joy=villagers.length?js/villagers.length:50;
  return {pow:0.7+0.5*joy/100+0.5*dv,dv,joy};
}
function spawnRaid(){
  const t=pickTarget();if(!t)return false;
  const P=raidPower(),side=pickRaidSide(),n=Math.max(2,Math.min(8,S.rank+Math.round(2*P.dv))),R=S.raid,bid=++R.seq;let made=0;
  for(let k=0;k<n;k++){
    const c=edgeCell(side);if(c<0)continue;
    const path=astar(c,t.cell,t.id);if(!path)continue;
    const g=newMil('raid','raider',c,path,t.id,P.pow);g.band=bid;guests.push(g);hooks.villager(g);made++;
  }
  if(!made)return false;
  R.bands[bid]={n:made,k:0,l:0};R.pow=P.pow;R.drafted=0;R.last={n:made,pow:P.pow,side};
  R.next=Math.round(DAY*(1.6+Math.random()*1.4));
  const how=P.pow>=1.35?'molto forti':P.pow>=1.05?'agguerriti':'male in arnese';
  hooks.toast('Briganti nella notte! Sono '+made+', '+how+', e arrivano da '+SIDE_TXT[side]+' verso '+BT[t.type].name.toLowerCase()+'. Guerrieri armati e torri di guardia difendono il borgo; i cittadini combattono solo se serve, ma rischiano la vita.','alarm');
  return true;
}
// ---- v65: i lupi. Di notte arrivano in branco (almeno 4), forza 1/6 di un brigante ciascuno (metà di un cittadino). Cercano allevamenti e pascoli (giardini con
// allevamento o galline, ovili) e azzannano chi si è attardato fuori di sera e di notte. Torri e guerrieri li combattono come i briganti; un guerriero da solo li batte, ma si ferisce.
function pickWolfTarget(){
  const c=[];
  for(const b of buildings.values()){
    if(b.state!=='done')continue;
    if(b.type==='sheepfold'||(b.type==='house'&&!b.pure&&(b.crop==='herd'||b.crop==='eggs')))c.push(b);
  }
  if(!c.length)for(const b of buildings.values())if(b.state==='done'&&b.type==='house')c.push(b);
  return c.length?c[(Math.random()*c.length)|0]:null;
}
function wolfTick(){
  const Wf=S.wolf;
  if(S.rank<2||S.war.phase==='warn'||S.war.phase==='fight')return;
  if(enemiesOf('wolf').length||enemiesOf('raid').length)return;
  if(!Wf.seq&&!Wf.next&&!Wf.arm){Wf.arm=1;Wf.next=Math.round(DAY*2);}
  Wf.next=Math.max(0,Wf.next-1);
  if(Wf.next>0||S.ph!=='night')return; // i lupi arrivano di notte
  if(!spawnWolves())Wf.next=15;
}
// v94: i lupi escono dal bosco più vicino al borgo (non dal bordo della mappa): così arrivano durante la notte
const WOLF_MIN_D=7,WOLF_DEN_R=5;
function wolfDens(t){
  const tx=t.cell%N,ty=(t.cell/N)|0,list=[];
  for(let c=0;c<N*N;c++){
    if(!tree[c]||occ[c]||water[c]||rock[c])continue;
    const d=Math.hypot(c%N-tx,((c/N)|0)-ty);if(d>=WOLF_MIN_D)list.push([d,c]);
  }
  list.sort((a,b)=>a[0]-b[0]);
  return list.slice(0,24).map(x=>x[1]);
}
function denCells(den,n){
  const dx=den%N,dy=(den/N)|0,out=[];
  for(let y=Math.max(0,dy-WOLF_DEN_R);y<=Math.min(N-1,dy+WOLF_DEN_R);y++)for(let x=Math.max(0,dx-WOLF_DEN_R);x<=Math.min(N-1,dx+WOLF_DEN_R);x++){
    const c=y*N+x;if(tree[c]&&!occ[c]&&!water[c]&&!rock[c])out.push(c);
  }
  for(let i=out.length-1;i>0;i--){const j=(Math.random()*(i+1))|0;[out[i],out[j]]=[out[j],out[i]];}
  return out.slice(0,n);
}
function spawnWolves(){
  const t=pickWolfTarget();if(!t)return false;
  const R=S.raid,Wf=S.wolf,pow=enemiesOf('raid').length?(R.pow||1):raidPower().pow;
  const n=4+((Math.random()*3)|0)+(S.rank>=4?1:0),bid=++Wf.seq;let made=0,side='w',forest=false;
  const add=(c,path)=>{const g=newMil('wolf','wolf',c,path,t.id,pow);g.band=bid;g.prey=0;g.eat=0;guests.push(g);hooks.villager(g);made++;};
  const dens=wolfDens(t);
  for(let a=0;a<3&&dens.length&&made<4;a++){ // un covo nel bosco vicino; se non basta (poca foresta, nessun passaggio) si prova il successivo
    for(const g of guests.filter(x=>x.mil&&x.side==='wolf'&&x.band===bid))endGuest(g);made=0;
    const den=dens[(Math.random()*Math.min(dens.length,8))|0];
    for(const c of denCells(den,n)){const path=astar(c,t.cell,t.id);if(path)add(c,path);}
    forest=made>=4;
  }
  if(!forest){ // senza bosco vicino escono dal bordo della mappa, come prima
    for(const g of guests.filter(x=>x.mil&&x.side==='wolf'&&x.band===bid))endGuest(g);made=0;
    side=['w','n','e','s'][(Math.random()*4)|0];
    for(let k=0;k<n;k++){const c=edgeCell(side);if(c<0)continue;const path=astar(c,t.cell,t.id);if(path)add(c,path);}
  }
  if(made<4){ // un branco ha almeno 4 lupi: se non c'è posto per tutti il branco non esce
    for(const g of guests.filter(x=>x.mil&&x.side==='wolf'&&x.band===bid))endGuest(g);
    return false;
  }
  Wf.bands[bid]={n:made,k:0,l:0};R.pow=pow;R.drafted=0;Wf.forest=forest;
  Wf.next=Math.round(DAY*(2.2+Math.random()*2.5));
  hooks.toast('Ululati nella notte! Un branco di '+made+' lupi '+(forest?'esce dal bosco':'arriva da '+SIDE_TXT[side])+': cerca '+(t.type==='sheepfold'?"l'ovile":'gli animali delle case')+' e azzanna chi è rimasto fuori. Un guerriero li batte da solo, ma ne esce ferito: serve un cerusico.');
  return true;
}
// la preda: l'abitante più vicino rimasto fuori di sera o di notte (non chi è in casa, al lavoro dentro un edificio o già in battaglia)
function preyFor(g){
  if(S.ph!=='night'&&S.ph!=='evening')return null;
  let best=null,bd=PREY_R*CS;
  for(const v of villagers){
    if(v.inside||v.state==='war')continue;
    const d=Math.hypot(v.x-g.x,v.z-g.z);if(d<bd){bd=d;best=v;}
  }
  return best;
}
function wolfRepath(g){
  const t=buildings.get(g.target);
  if(!t){milLeave(g);return;}
  const p=astar(g.cell,t.cell,t.id);
  if(p){g.path=p;g.state='mGo';}else milLeave(g);
}
function wolfMaul(g,t){
  let n=0;
  if(t.type==='house'){const k=t.crop==='eggs'?'eggs':'meat';n=Math.min(t.goods[k]||0,2);t.goods[k]=(t.goods[k]||0)-n;}
  else if(t.type==='sheepfold'){n=Math.min(t.buf||0,3);t.buf=(t.buf||0)-n;}
  S.wolf.eaten+=n;
  if(n>0)tell('wolf1','I lupi hanno sbranato degli animali: torri di guardia e guerrieri vicino agli allevamenti e ai pascoli li tengono lontani.','bad');
}
function wolfBite(g,v,dt){
  const hpMax=ENEMY.citizen.hp*(g.pw||1);
  v.hp=hpOf(v)-100*g.dps*dt/hpMax;
  if(!v.child)g.hp-=ENEMY.citizen.dps*(g.pw||1)*dt; // l'adulto si difende con la forza di un cittadino (1/3 di un brigante)
  v.cool=Math.max(v.cool,1);
  if(!v.bitten||S.t-v.bitten>20){v.bitten=S.t;S.wolf.bitten++;tell('wolf2','Un lupo ha azzannato un abitante rimasto fuori di notte: chi si attarda rischia la vita.','alarm');}
  if(v.hp<=0){S.wolf.dead++;g.prey=0;killV(v,'wolf');wolfRepath(g);}
}
function updWolf(g,dt){
  if(g.hp<=0){milGone(g,'dead');return;}
  if(g.hold>0){g.hold-=dt;g.moving=false;return;}
  if(g.state==='mFlee'){if(moveV(g,dt))milGone(g,'fled');return;}
  if(g.state==='mEat'){g.moving=false;g.eat+=dt;if(g.eat>=5)milLeave(g);return;}
  g.timer-=dt;
  if(g.timer<=0){
    g.timer=1.4;
    const v=preyFor(g);
    if(v){g.prey=v.id;const p=astar(g.cell,v.cell,0);if(p){g.path=p;g.state='mPrey';}}
    else if(g.state==='mPrey'){g.prey=0;wolfRepath(g);}
  }
  if(g.state==='mPrey'){
    const v=g.prey&&vmap.get(g.prey);
    if(!v||v.inside||v.state==='war'){g.prey=0;wolfRepath(g);return;}
    if(Math.hypot(v.x-g.x,v.z-g.z)>1.4){moveV(g,dt);return;}
    g.moving=false;wolfBite(g,v,dt);return;
  }
  if(g.state==='mGo'){
    if(!buildings.get(g.target)){const nt=pickWolfTarget();if(!nt){milLeave(g);return;}g.target=nt.id;wolfRepath(g);return;}
    if(moveV(g,dt)){g.state='mEat';g.eat=0;wolfMaul(g,buildings.get(g.target));}
  }
}
// ---- v65: ferite. La salute degli abitanti (v.hp, 100 se sano) cala in battaglia e per i morsi; guarisce piano a casa e in fretta entro HEAL_R celle da un cerusico (addetto istruito)
function surgeonOpen(b){
  if(b.type!=='surgeon'||b.state!=='done')return false;
  for(const id of b.workers){const w=vmap.get(id);if(w&&w.schooled)return true;}
  return false;
}
function surgeonFor(v){
  const hb=v.home&&buildings.get(v.home),cell=hb?hb.cell:v.cell,cx=cell%N,cy=(cell/N)|0;
  let best=null,bd=1e9;
  for(const b of buildings.values()){
    if(!surgeonOpen(b))continue;
    const d=Math.hypot(b.cell%N-cx,(b.cell/N|0)-cy);if(d<=HEAL_R&&d<bd){bd=d;best=b;}
  }
  return best;
}
function healTick(){
  for(const v of villagers){
    const h=hpOf(v);if(h>=100||v.state==='war'||v.state==='away')continue;
    const sg=surgeonFor(v),sp=!!sg&&S.stock.spirits>=1,r=sg?HEAL_CER*(sp?SPIRIT_HEAL:1):HEAL_HOME,nh=Math.min(100,h+r);
    if(sg)sg.healed=(sg.healed||0)+(nh-h);
    if(sp){S.spirAcc=(S.spirAcc||0)+(nh-h);if(S.spirAcc>=SPIRIT_HP){S.spirAcc-=SPIRIT_HP;S.stock.spirits--;}}
    v.hp=nh>=100?100:nh;
  }
}
// v96: un predone che cade con il bottino addosso lo lascia a terra: il popolo lo va a recuperare e lo riporta al magazzino
const LOOT_CHUNK=8,LOOT_R=70,LOOT_LIFE=3;
const resSum=o=>{let t=0;for(const k in o)t+=o[k]||0;return t;};
// dove va ciò che si recupera: monete al Centro, cibo al granaio più vicino, materiali al magazzino più vicino
function lootDest(v,k){
  if(k==='coins')return pickCenter()||nearestStore(v.cell);
  if(GRAN_KEYS.includes(k)){let b=null,bd=1e9;for(const x of buildings.values())if(x.type==='granary'&&x.state==='done'){const d=cellDist(v.cell,x.cell);if(d<bd){bd=d;b=x;}}if(b)return b;}
  return nearestStore(v.cell);
}
function dropLoot(g){
  const R=S.raid,r=g.lootR;if(!r||!(g.loot>0))return;
  const q=R.spoils.find(x=>cellDist(x.cell,g.cell)<=2);
  if(q){for(const k in r)q.res[k]=(q.res[k]||0)+r[k];q.t=S.t;}
  else R.spoils.push({id:++R.sid,cell:g.cell,res:Object.assign({},r),go:0,t:S.t});
  g.lootR=null;
  hooks.toast('Un predone è caduto con il bottino: la refurtiva è a terra e il popolo andrà a recuperarla, quando i briganti se ne sono andati.');
}
function spoilsTick(){
  const R=S.raid;if(!R.spoils.length)return;
  for(const q of R.spoils)q.go=0;
  for(const v of villagers)if(v.state==='toLoot'){const q=R.spoils.find(x=>x.id===v.loot);if(q)q.go++;}
  for(let i=R.spoils.length-1;i>=0;i--){
    const q=R.spoils[i],left=resSum(q.res);
    if(left<=0&&q.go===0){R.spoils.splice(i,1);hooks.toast('Il bottino dei briganti è stato recuperato e riportato al magazzino.');}
    else if(S.t-q.t>LOOT_LIFE*DAY&&q.go===0){R.lostLoot+=left;R.spoils.splice(i,1);hooks.toast('Nessuno ha recuperato il bottino dei briganti: è andato perduto.');}
  }
}
function goLoot(v){
  const R=S.raid;
  if(!R.spoils.length||v.child||v.ill||v.cool>0||S.ph==='night')return false;
  if(enemiesOf('raid').length||enemiesOf('wolf').length)return false;
  let best=null,bd=LOOT_R;
  for(const q of R.spoils){
    const left=resSum(q.res);if(left<=0||q.go>=Math.ceil(left/LOOT_CHUNK))continue;
    const d=cellDist(v.cell,q.cell);if(d<bd){bd=d;best=q;}
  }
  if(!best||!(nearestStore(v.cell)||pickCenter()))return false;
  if(!route(v,best.cell,0)){v.cool=3;return false;}
  best.go++;v.loot=best.id;v.state='toLoot';return true;
}
function lootDeliver(v,c){
  if(!c)return;
  if(c.res==='coins')S.coins+=c.q;else S.stock[c.res]=(S.stock[c.res]||0)+Math.min(c.q,stockRoom(c.res));
  S.raid.recovered+=c.q;
}
function milGone(g,why){
  if(g.exp){endGuest(g);return;} // v139: figura in uscita per una missione, nessun effetto sull'abitante
  if(g.side==='raid'){
    const R=S.raid,bd=R.bands[g.band];
    if(why==='dead')dropLoot(g);
    if(why==='dead'){R.killed++;if(bd)bd.k++;}else{R.lost++;if(bd)bd.l++;}
    if(bd&&bd.k+bd.l>=bd.n){
      delete R.bands[g.band];
      if(bd.k>=Math.ceil(bd.n/2)){R.repelled++;hooks.toast('Assalto respinto: i briganti sono stati cacciati!');}
      else hooks.toast('I briganti sono fuggiti col bottino. Servono più guerrieri armati e torri di guardia.');
    }
  }else if(g.side==='royal'&&why==='dead')S.war.killed++;
  else if(g.side==='wolf'){
    const Wf=S.wolf,bd=Wf.bands[g.band];
    if(why==='dead'){Wf.killed++;if(bd)bd.k++;}else{Wf.lost++;if(bd)bd.l++;}
    if(bd&&bd.k+bd.l>=bd.n){
      delete Wf.bands[g.band];
      hooks.toast(bd.k>=Math.ceil(bd.n/2)?'Il branco di lupi è stato messo in fuga.':'Il branco di lupi si è ritirato nel bosco con la preda.');
    }
  }else if(g.side==='mine'){
    // un'arma torna in magazzino se il guerriero sopravvive; se muore va perduta
    if(g.armed&&why!=='dead')giveBackWeapon(g.crude);
    if(g.armor&&why!=='dead')S.stock.armor=(S.stock.armor|0)+1;
    const v=g.vid&&vmap.get(g.vid);
    if(v&&why!=='dead'&&g.kind!=='citizen')v.bt=(v.bt|0)+1; // v135: battaglia superata, vale come giorni di servizio
    if(v){
      if(why==='dead'){
        S.raid.fallen=(S.raid.fallen|0)+1;
        hooks.toast((g.kind==='citizen'?'Un cittadino':'Un guerriero')+' è caduto in combattimento: '+v.name+'.');
        killV(v,'raid');
      }else{
        // v65: le ferite restano: la salute in battaglia diventa la salute dell'abitante (guarisce piano a casa, in fretta dal cerusico)
        const f=Math.max(0,g.hp)/g.mhp;v.hp=f>=0.99?100:Math.max(1,Math.round(100*f));
        v.inside=false;v.state='idle';v.fid=0;v.x=g.x;v.z=g.z;v.cell=g.cell;v.path=[];v.moving=false;
      }
    }
  }
  endGuest(g);
}
function milLeave(g){
  const p=astar(g.cell,g.exit,0);
  if(!p){milGone(g,'fled');return;}
  g.path=p;g.state='mFlee';g.spd=(g.spd||1)*1.05;
}
// v203: cosa si ruba dipende da cosa si attacca. Granaio: solo cibo. Centro Cittadino: solo oro. Magazzino (e merceria): solo materiali.
function lootKind(t){return t&&t.type==='granary'?'food':t&&t.type==='store'&&t.center?'coins':'mat';}
function loot(g,forceKind){
  const k=Math.max(1,S.rank),kind=forceKind||lootKind(buildings.get(g.target)),m=(refugeBuildings().length?REFUGE_LOOT:1)*(1-GRILLE_SAVE*grilleCover());let got=0,full=0;
  const lr={};
  if(kind==='mat'){
    const take={wood:8+2*k,stone:5+k};
    for(const r of ['wood','stone']){const q=Math.max(0,Math.min(S.stock[r],take[r]));const t=Math.round(q*m);S.stock[r]-=t;got+=t;full+=q;lr[r]=t;}
  }else if(kind==='coins'){
    const cq=Math.min(S.coins,10*k),ct=Math.round(cq*m);S.coins-=ct;got+=ct;full+=cq;lr.coins=ct;
  }else{ // cibo: dalle scorte più grandi, fino a FOOD_LOOT pezzi in tutto
    let want=12+3*k;
    for(const r of GRAN_KEYS.filter(x=>S.stock[x]>=1).sort((a,b)=>S.stock[b]-S.stock[a])){
      if(want<=0)break;const q=Math.min(Math.floor(S.stock[r]),want),t=Math.round(q*m);
      S.stock[r]-=t;lr[r]=t;got+=t;full+=q;want-=q;
    }
  }
  g.lootR=lr;g.lootKind=kind;g.loot=got;S.raid.stolen+=got;if(m<1){S.raid.saved=(S.raid.saved|0)+(full-got);}
}
// v147: presidio. Ogni Caserma ha un lato di guardia (`b.post`: 'c' = centro, come prima; 'w','n','e','s'). Contro nemici che arrivano da quel lato i suoi guerrieri partono già sul posto e valgono POST_BONUS volte;
// i briganti, se il lato che hanno scelto è presidiato, ne scelgono un altro una volta (lo evitano più spesso, ma non sempre): presidiare un lato ne lascia scoperto un altro.
const POSTS=['w','n','e','s'],POST_BONUS=1.15,POST_NAMES={c:'Centro',w:'Ovest',n:'Nord',e:'Est',s:'Sud'};
function sideOfCell(c){const x=c%N,y=(c/N)|0,d=[x,N-1-x,y,N-1-y];let k=0;for(let i=1;i<4;i++)if(d[i]<d[k])k=i;return ['w','e','n','s'][k];}
function postGuard(side){let n=0;for(const b of buildings.values())if(b.type==='barracks'&&b.state==='done'&&b.post===side)n+=b.workers.length;return n;}
// v165: una torre sul lato che una Caserma presidia ha gli arcieri rinforzati dai guerrieri di guardia: tira ×TOWER_POST
const towerManned=b=>postGuard(sideOfCell(Math.min(N-1,Math.floor(b.y+b.h/2))*N+Math.min(N-1,Math.floor(b.x+b.w/2))))>0;
function pickRaidSide(){const pick=()=>['w','n','e','s'][(Math.random()*4)|0];let s=pick();if(postGuard(s)>0)s=pick();return s;}
function setPost(id,side){
  const b=buildings.get(id);if(!b||b.type!=='barracks')return 'Non è una Caserma.';
  if(side!=='c'&&!POSTS.includes(side))return 'Lato non valido.';
  b.post=side;return 'ok';
}
function nearestEnemy(g){
  let best=null,bd=1e9;
  for(const e of guests){if(!e.mil||e.side==='mine'||e.hp<=0)continue;const d=Math.hypot(e.x-g.x,e.z-g.z);if(d<bd){bd=d;best=e;}}
  return best;
}
function goHomeMil(g){
  const b=buildings.get(g.home);if(!b){milGone(g,'home');return;}
  const p=astar(g.cell,b.entrance>=0?b.entrance:b.cell,0);if(!p){milGone(g,'home');return;}
  g.path=p;g.state='mHome';
}
// v194: i difensori non vanno incontro ai nemici in campo aperto (morivano da soli): aspettano alla caserma finché un nemico non arriva a CHARGE_R celle dalle case, cioè quando le frecce
// delle torri (raggio TOWER_R, più ampio) hanno già cominciato; poi, e solo contro chi è entro ZONE_R celle dal borgo, escono a combattere. Vale per guerrieri e cittadini; il presidio (v147) resta dov'è.
const CHARGE_R=9,CIT_DELAY=3,ZONE_R=14,FLEE_ZONE_R=30,INNER_R=4,TOWNB=new Set(['house','store','barracks','watchtower','plaza','granary','inn','well']);
let charge=false,inner=false,chargeT=0; // inner: un nemico è già dentro il borgo (a INNER_R celle dalle case): solo allora si chiamano i cittadini
function townDist(e){let d=1e9;for(const b of buildings.values()){if(b.state!=='done'||!TOWNB.has(b.type))continue;const k=cellDist(e.cell,b.cell);if(k<d)d=k;}return d;}
function nearestThreat(g){
  let best=null,bd=1e9;
  for(const e of guests){if(!e.mil||e.side==='mine'||e.hp<=0||(e.td===undefined?0:e.td)>(e.state==='mFlee'?FLEE_ZONE_R:ZONE_R))continue;const d=Math.hypot(e.x-g.x,e.z-g.z);if(d<bd){bd=d;best=e;}}
  return best;
}
function anyEnemy(){for(const e of guests)if(e.mil&&e.side!=='mine'&&e.hp>0)return true;return false;}
function updMil(g,dt){
  if(g.side==='wolf'){updWolf(g,dt);return;}
  if(g.hp<=0){milGone(g,'dead');return;}
  if(g.hold>0){g.hold-=dt;g.moving=false;return;}
  switch(g.state){
    case 'mGo':{
      let t=buildings.get(g.target);
      if(!t){const nt=g.side==='royal'?pickCenter():pickTarget();if(!nt){milLeave(g);break;}g.target=nt.id;const p=astar(g.cell,nt.cell,nt.id);if(p)g.path=p;else milLeave(g);break;}
      if(moveV(g,dt)){
        if(g.side==='raid'){loot(g);milLeave(g);}
        else{g.state='mSiege';g.moving=false;}
      }
      break;}
    case 'mOut':if(moveV(g,dt))endGuest(g);break; // v139: solo la figura che esce dal borgo, l'abitante è già in missione
    case 'mSiege':g.moving=false;break;
    case 'mFlee':if(moveV(g,dt))milGone(g,'fled');break;
    case 'mMuster':{ // v194: va alla caserma ad aspettare
      if(charge){g.state='mHunt';g.timer=0;break;}
      if(!g.path.length||moveV(g,dt)){g.state='mWait';g.moving=false;g.timer=0;}
      break;}
    case 'mWait':{
      g.moving=false;g.timer-=dt;
      if(charge){g.state='mHunt';g.timer=0;break;}
      if(g.timer<=0){g.timer=1;if(!anyEnemy())goHomeMil(g);}
      break;}
    case 'mHunt':{
      g.timer-=dt;
      let e=g.tgt?guests.find(x=>x.id===g.tgt&&x.hp>0):null;
      if(e&&!g.post&&(e.td===undefined?0:e.td)>(e.state==='mFlee'?FLEE_ZONE_R:ZONE_R))e=null;
      if(!e||g.timer<=0){
        e=g.post?nearestEnemy(g):nearestThreat(g);g.tgt=e?e.id:0;g.timer=1.4;
        if(!e){if(!g.post&&anyEnemy()){g.state='mWait';g.moving=false;g.timer=1;break;}goHomeMil(g);break;}
        const p=astar(g.cell,e.cell,0);if(p)g.path=p;
      }
      if(e&&Math.hypot(e.x-g.x,e.z-g.z)>1.5)moveV(g,dt);else g.moving=false;
      break;}
    case 'mHome':{if(!buildings.get(g.home)){milGone(g,'home');break;}if(moveV(g,dt))milGone(g,'home');break;}
  }
}
// v62: i difensori sono abitanti veri. Il guerriero (mestiere della caserma) e il cittadino chiamato alle armi escono come figure militari e il loro abitante resta 'in guerra' (invisibile, fermo)
// finché la figura è in campo; se la figura cade, l'abitante muore. Il guerriero prende un'arma dal magazzino se c'è (poi vale 5/3 di un predone), il cittadino combatte a mani nude (1/3).
function sendFighter(v,homeId,kind,pow){
  const job=v.job; // release() toglie il posto di lavoro: chi va in battaglia lo mantiene (v63: senza questo la caserma si riempiva di nuovi guerrieri a ogni secondo)
  abortTask(v);release(v.id);v.job=job;
  let crude=false;if(kind==='warrior'){const w=takeWeapon();if(w){kind='armed';crude=w==='crude';}}
  const lv=kind==='citizen'?0:milRank(v),arm=kind!=='citizen'&&(S.stock.armor|0)>=1;
  if(arm)S.stock.armor--;
  // v147: presidio. Se la Caserma ha un lato di guardia e il nemico più vicino arriva proprio da lì, il guerriero parte già sul posto (bordo di quel lato) e vale POST_BONUS volte
  let at=-1;
  if(kind!=='citizen'){const hb=buildings.get(homeId);if(hb&&POSTS.includes(hb.post)){const e=nearestEnemy(v);if(e&&sideOfCell(e.cell)===hb.post)at=edgeCell(hb.post);}}
  const pb=at>=0?POST_BONUS:1;
  const g=newMil('mine',kind,at>=0?at:v.cell,[],0,pow);
  const lm=MIL_LV[lv]*(arm?ARMOR_HP:1)*pb;g.lv=lv;g.armor=arm;g.post=at>=0?1:0;g.mhp*=lm;g.dps*=MIL_LV[lv]*pb;g.str=((crude?FRATIO.crude:FRATIO[kind])||1)*lm;g.crude=crude; // v135: grado e armatura
  g.home=homeId;g.vid=v.id;g.armed=kind==='armed';if(at<0){g.x=v.x;g.z=v.z;}g.state='mHunt';g.timer=0;g.hp=g.mhp*hpOf(v)/100; // chi è già ferito scende in campo con la salute che ha
  if(at<0&&kind!=='citizen'&&!charge){ // v194: il guerriero raggiunge la caserma e aspetta
    const ne=nearestEnemy(v),tb=ne&&buildings.get(ne.target),hb=tb&&tb.state==='done'?tb:buildings.get(homeId); // si aspetta dove il nemico sta andando (il magazzino, il centro, l'ovile), non in caserma
    const toB=b=>b?astar(v.cell,b.entrance>=0?b.entrance:b.cell,b.entrance>=0?0:b.id):null;
    const p=toB(hb)||toB(buildings.get(homeId));
    if(p){g.path=p;g.state='mMuster';tell('wait1','I guerrieri aspettano vicino all\'edificio che il nemico vuole raggiungere: prima tirano le frecce delle torri, poi escono a combattere quando i nemici sono vicini al borgo.');}
  }
  v.state='war';v.inside=true;v.moving=false;v.fid=g.id;
  guests.push(g);hooks.villager(g);
  return g;
}
function deployTick(){
  const en=[];for(const g of guests)if(g.mil&&g.side!=='mine'&&g.hp>0)en.push(g);
  if(!en.length){charge=false;inner=false;chargeT=0;return;}
  const R=S.raid,hostile=enemiesOf('raid').length>0||enemiesOf('wolf').length>0,pow=hostile?(R.pow||1):1;
  charge=false;inner=false;for(const e of en){e.td=townDist(e);if(e.td<=CHARGE_R)charge=true;if(e.td<=INNER_R)inner=true;}
  chargeT=charge?chargeT+1:0;
  // 1) i guerrieri della caserma escono tutti (di giorno e di notte)
  for(const b of buildings.values()){
    if(b.type!=='barracks'||b.state!=='done')continue;
    for(const id of b.workers){const v=vmap.get(id);if(!v||v.state==='war'||v.state==='away'||v.ill||v.child||hpOf(v)<WOUND_WAR)continue;sendFighter(v,b.id,'warrior',pow);}
  }
  // 2) i cittadini vengono chiamati solo se i difensori in campo non bastano (forza dei nemici: un predone = 1, un soldato del Re = 3) e solo quelli vicini al nemico
  let E=0;for(const e of en)E+=(e.kind==='royal'?3:e.kind==='wolf'?FRATIO.wolf:1)*Math.max(0,Math.min(1,e.hp/e.mhp)); // v194: contano le forze che restano (le frecce delle torri e i primi scontri le riducono)
  let D=0,cit=0,Dw=0,Dwc=0;for(const g of guests)if(g.mil&&g.side==='mine'&&g.hp>0&&!g.exp){const st=g.str||FRATIO[g.kind]||1,hf=Math.max(0,Math.min(1,g.hp/g.mhp));D+=st*hf;if(g.kind==='citizen')cit++;else{Dw+=st;Dwc+=st*hf;}}
  let adults=0;for(const v of villagers)if(!v.child)adults++;
  const cap=Math.min(DRAFT_MAX,Math.floor(adults*DRAFT_SHARE)),left=hostile?cap-(R.drafted|0):cap,refuge=refugeBuildings();
  const tired=Dw===0||Dwc<0.67*Dw; // i cittadini sono l'ultima risorsa: si chiamano se non c'è nessun guerriero o se i guerrieri hanno già perso un terzo delle forze
  for(let k=0;k<3&&inner&&chargeT>=CIT_DELAY&&tired&&D<E&&cit<cap&&k<left;k++){ // v194: i cittadini si chiamano solo quando i nemici sono alle case
    let best=null,bd=DRAFT_R*CS;
    for(const v of villagers){
      if(v.child||v.ill||v.state==='war'||v.state==='away'||!v.home||hpOf(v)<WOUND_CIT||refuge.some(b=>cellDist(b.cell,v.cell)<=REFUGE_R))continue;
      for(const e of en){const d=Math.hypot(e.x-v.x,e.z-v.z);if(d<bd){bd=d;best=v;}}
    }
    if(!best)break;
    sendFighter(best,best.home,'citizen',pow);D+=FRATIO.citizen;cit++;if(hostile)R.drafted=(R.drafted|0)+1;
  }
}
// v139: soccorso ai paesi vicini. Dal titolo 4 un paese con la rotta aperta chiede aiuto contro i briganti: se accetti, i guerrieri della Caserma escono dal borgo (le figure camminano fino al bordo, dal lato di quel paese),
// restano via 2-3 giorni e tornano con la ricompensa (denari oppure fama nel Regno), feriti, o non tornano. Il successo dipende da grado, armi e armature. Intanto il borgo è meno difeso: gli assenti non scendono in campo.
// La fama (`S.fame`, massimo FAME_MAX) richiama più famiglie (+1% per punto, al più +30%). I bisogni degli assenti sono a carico del paese che aiutano.
const AID_RANK=4,AID_LIFE=DAY*2,AID_GAP=[5,9],AID_BASE=1.6,AID_DIFF=[0.8,1,1.3],AID_DIFF_N=['facile','media','dura'],FAME_MAX=100;
const AID_WOLF_P=0.33,AID_WOLF_DIFF=1.25;
const aid0=()=>({seq:0,next:0,calls:[],away:[],done:0,won:0,lost:0,fell:0,coins:0});
const fameBonus=()=>Math.min(0.3,Math.max(0,S.fame|0)*0.01);
const aidHas=id=>!!(S.aid&&S.aid.away.some(m=>m.recs.some(r=>r.vid===id)));
const aidBusy=()=>enemiesOf('raid').length>0||enemiesOf('wolf').length>0||enemiesOf('royal').length>0||S.war.phase==='warn'||S.war.phase==='fight';
const recStr=r=>((r.crude?FRATIO.crude:FRATIO[r.kind])||1)*MIL_LV[r.lv]*(r.armor?ARMOR_HP:1);
// guerrieri della Caserma in forze: non feriti gravi, non malati, non già in battaglia o in missione
function aidWarriors(){
  const r=[];
  for(const b of buildings.values()){
    if(b.type!=='barracks'||b.state!=='done')continue;
    for(const id of b.workers){const v=vmap.get(id);if(v&&v.state!=='war'&&v.state!=='away'&&!v.ill&&!v.child&&hpOf(v)>=WOUND_WAR)r.push({v,b});}
  }
  return r;
}
// una figura militare 'mine' con grado, armi e armatura di un guerriero (per la missione, in uscita o al rientro)
function fighterFor(v,rec,cell,path,state,hpf){
  const g=newMil('mine',rec.kind,cell,path,0,1),lm=MIL_LV[rec.lv]*(rec.armor?ARMOR_HP:1);
  g.lv=rec.lv;g.armor=rec.armor;g.armed=rec.armed;g.crude=!!rec.crude;g.mhp*=lm;g.dps*=MIL_LV[rec.lv];g.str=recStr(rec);
  g.home=rec.home;g.vid=v.id;g.hp=g.mhp*hpf;g.state=state;
  return g;
}
function aidCall(){
  const A=S.aid,towns=S.routes.filter(r=>r.open&&TOWNS[r.id]).map(r=>r.id),w=aidWarriors();
  if(!towns.length||!w.length||aidBusy())return null;
  const town=towns[(Math.random()*towns.length)|0],need=Math.min(w.length,1+(S.rank>=5?1:0)+(S.rank>=6?1:0)),di=(Math.random()*3)|0,days=2+((Math.random()*2)|0);
  const fameRew=Math.random()<0.5;
  const c={id:++A.seq,town,need,days,dif:di,diff:+(need*AID_BASE*AID_DIFF[di]).toFixed(2),coins:fameRew?0:Math.round((20+10*need*days)*AID_DIFF[di]),fame:fameRew?2+di+need:0,exp:S.t+AID_LIFE};
  // v155: una chiamata su tre è una battuta contro i lupi: più dura, ma si torna con le pelli degli animali (invece di monete o fama) e un po' di fama
  if(Math.random()<AID_WOLF_P){c.kind='wolves';c.diff=+(c.diff*AID_WOLF_DIFF).toFixed(2);c.coins=0;c.hides=Math.round((2+2*need)*(days-1)*AID_DIFF[di]);c.fame=1;}
  A.calls.push(c);return c;
}
function aidText(c){
  if(c.kind==='wolves')return TOWNS[c.town].name+' è assediata dai lupi e chiede '+(c.need===1?'1 guerriero':c.need+' guerrieri')+' per una battuta di '+c.days+' giorni (impresa '+AID_DIFF_N[c.dif]+'). Ricompensa: '+c.hides+' pelli e '+c.fame+' di fama nel Regno.';
  return TOWNS[c.town].name+' chiede '+(c.need===1?'1 guerriero':c.need+' guerrieri')+' per '+c.days+' giorni (impresa '+AID_DIFF_N[c.dif]+'). Ricompensa: '+(c.coins?c.coins+' monete':c.fame+' di fama nel Regno')+'.';
}
function aidStatus(){
  const A=S.aid||aid0(),n=A.away.reduce((a,m)=>a+m.recs.length,0);
  return (n?' In missione: '+n+(n===1?' guerriero.':' guerrieri.'):'')+((S.fame|0)>0?' Fama nel Regno: '+(S.fame|0)+' (+'+Math.round(fameBonus()*100)+'% famiglie in arrivo).':'');
}
function aidTick(){
  const A=S.aid;if(!A)return;
  for(const c of A.calls.slice())if(S.t>=c.exp){A.calls=A.calls.filter(x=>x!==c);hooks.toast(TOWNS[c.town].name+' non ha avuto risposta e ha cercato aiuto altrove.');}
  for(const m of A.away.slice())if(S.t>=m.ret)aidReturn(m);
  if((S.story?S.rank:0)<AID_RANK||A.calls.length>=1)return;
  const gap=()=>DAY*(AID_GAP[0]+Math.random()*(AID_GAP[1]-AID_GAP[0]));
  if(!A.next){A.next=S.t+gap();return;}
  if(S.t<A.next)return;
  const c=aidCall();
  if(!c){A.next=S.t+DAY*0.5;return;}
  A.next=S.t+gap();
  tell('aid1','Un paese vicino chiede aiuto (riquadro in alto a sinistra): se mandi dei guerrieri escono dal borgo per qualche giorno e tornano con una ricompensa. Con più grado, armi e armature rischiano meno, ma finché sono via il borgo è meno difeso.');
  hooks.toast('Un messo di '+TOWNS[c.town].name+' chiede aiuto.');
}
function aidDepart(v,b,town){
  const job=v.job;abortTask(v);release(v.id);v.job=job;
  const wk=takeWeapon(),armed=!!wk;
  const armor=(S.stock.armor|0)>=1;if(armor)S.stock.armor--;
  const rec={vid:v.id,home:b.id,kind:armed?'armed':'warrior',armed,crude:wk==='crude',armor,lv:milRank(v)};
  const ex=edgeCell(town),path=ex>=0?astar(v.cell,ex,0):null;
  v.state='away';v.inside=true;v.moving=false;v.fid=0;
  if(path){const g=fighterFor(v,rec,v.cell,path,'mOut',hpOf(v)/100);g.exp=1;g.x=v.x;g.z=v.z;guests.push(g);hooks.villager(g);}
  return rec;
}
function acceptAid(id){
  const A=S.aid,c=A&&A.calls.find(x=>x.id===id);
  if(!c)return {ok:false,msg:'La richiesta di aiuto è scaduta.'};
  if(aidBusy())return {ok:false,msg:'Il borgo è sotto attacco: i guerrieri non possono partire adesso.'};
  const w=aidWarriors();
  if(w.length<c.need)return {ok:false,msg:'Servono '+c.need+' guerrieri in forze (ne hai '+w.length+'): assumine in Caserma o aspetta che guariscano.'};
  w.sort((a,b)=>aidStr(b.v)-aidStr(a.v)); // partono i più forti, con armi e armature
  A.calls=A.calls.filter(x=>x!==c);
  const recs=w.slice(0,c.need).map(x=>aidDepart(x.v,x.b,c.town));
  A.away.push({id:c.id,town:c.town,ret:S.t+c.days*DAY,diff:c.diff,coins:c.coins,fame:c.fame,hides:c.hides|0,kind:c.kind,recs});
  return {ok:true,msg:(c.need===1?'Un guerriero parte':c.need+' guerrieri partono')+' per '+TOWNS[c.town].name+': tornano fra '+c.days+' giorni.'};
}
const aidStr=v=>(milRank(v)+1)*10+((S.stock.weapons||0)>=1?1:0)+Math.max(0,hpOf(v))/1000;
function refuseAid(id){
  const A=S.aid,c=A&&A.calls.find(x=>x.id===id);
  if(!c)return {ok:false,msg:'La richiesta di aiuto è scaduta.'};
  A.calls=A.calls.filter(x=>x!==c);
  return {ok:true,msg:'Hai rifiutato: '+TOWNS[c.town].name+' cercherà altrove.'};
}
// la missione finisce: esito, ricompensa o perdite, e i superstiti rientrano a piedi dal bordo del lato di quel paese
function aidReturn(m){
  const A=S.aid;A.away=A.away.filter(x=>x!==m);
  let str=0;for(const r of m.recs)if(vmap.get(r.vid))str+=recStr(r);
  const ratio=str/Math.max(0.1,m.diff),win=Math.random()<Math.max(0.1,Math.min(0.97,0.2+0.7*ratio)),T=TOWNS[m.town];
  const back=[];let fell=0;
  for(const r of m.recs){
    const v=vmap.get(r.vid);if(!v)continue;
    const pDie=win?Math.min(0.15,0.04/Math.max(0.5,ratio)):Math.min(0.6,0.25/Math.max(0.4,ratio));
    if(Math.random()<pDie){fell++;A.fell++;hooks.toast('Un guerriero non è tornato da '+T.name+': '+v.name+'.');killV(v,'raid');continue;}
    const hpf=Math.random()<(win?0.3:0.8)?(win?0.55+Math.random()*0.35:0.3+Math.random()*0.3):1;
    back.push({v,r,hpf});
  }
  A.done++;
  if(win){
    A.won++;A.coins+=m.coins;S.coins+=m.coins;S.fame=Math.min(FAME_MAX,(S.fame|0)+m.fame);
    if(m.hides){S.stock.hides=(S.stock.hides|0)+m.hides;A.hides=(A.hides|0)+m.hides;}
    hooks.toast('Missione riuscita a '+T.name+': '+(m.hides?m.hides+' pelli di lupo in magazzino e un po\' di fama':m.coins?m.coins+' monete in cassa':'la fama del borgo cresce di '+m.fame)+(fell?' ('+fell+(fell===1?' caduto)':' caduti)'):'.'));
  }else{
    A.lost++;S.fame=Math.max(0,(S.fame|0)-1);
    hooks.toast('Missione fallita a '+T.name+': nessuna ricompensa'+(fell?' e '+fell+(fell===1?' caduto.':' caduti.'):'.'));
  }
  for(const {v,r,hpf} of back){
    const ex=edgeCell(m.town),b=buildings.get(r.home),cell=ex>=0?ex:v.cell;
    const g=fighterFor(v,r,cell,[],'mHome',hpf);
    if(!b){const o=[...buildings.values()].find(x=>x.type==='barracks'&&x.state==='done');if(o)g.home=o.id;}
    guests.push(g);hooks.villager(g);goHomeMil(g); // se non c'è più una Caserma o la strada, milGone lo rimette comunque in paese e restituisce armi e armatura
  }
}
// v158: grazie del Re. La fama (`S.fame`) si spende: l'udienza concede un beneficio per un certo numero di punti, al più una ogni GRACE_CD; spendere fama toglie anche parte del bonus famiglie.
const GRACE_RANK=4,GRACE_CD=DAY*3,GRACE_PAY_DAYS=5;
const grace0=()=>({next:0,n:0,kingUntil:0,last:''});
const addStock=(k,n)=>{const q=Math.max(0,Math.min(n,Math.floor(stockRoom(k))));S.stock[k]=(S.stock[k]|0)+q;return q;};
const GRACES=[
  {k:'purse',t:'Sovvenzione della corona',cost:4,fx:()=>'Il Re manda '+(25*S.rank)+' monete alla cassa.',ok:()=>'',run:()=>{const x=25*S.rank;S.coins+=x;return x+' monete in cassa.';}},
  {k:'wares',t:'Carovana reale',cost:6,fx:()=>'Un carro del Re porta 40 legno, 30 pietra e 10 ferro (fin dove c\'è posto nei magazzini).',ok:()=>'',run:()=>{const a=addStock('wood',40),b=addStock('stone',30),c=addStock('iron',10);return a+' legno, '+b+' pietra, '+c+' ferro nei magazzini.';}},
  {k:'arms',t:'Armeria regia',cost:8,fx:()=>'Il Re dona 4 armi e 2 armature alla Caserma (fin dove c\'è posto).',ok:()=>[...buildings.values()].some(b=>b.type==='barracks'&&b.state==='done')?'':'Serve una Caserma.',run:()=>{const a=addStock('weapons',4),b=addStock('armor',2);return a+' armi e '+b+' armature nei magazzini.';}},
  {k:'wages',t:'Stipendi a carico del Re',cost:10,fx:()=>'Per '+GRACE_PAY_DAYS+' giorni gli stipendi li paga di nuovo il Re, non la cassa.',ok:()=>S.rank>=CITY_RANK?'':'Il Re già paga gli stipendi finché non sei una Città.',run:()=>{S.grace.kingUntil=Math.max(S.t,S.grace.kingUntil)+GRACE_PAY_DAYS*DAY;return 'stipendi a carico del Re per '+GRACE_PAY_DAYS+' giorni.';}}
];
function graceList(){
  const G=S.grace||grace0(),wait=G.next>S.t?G.next-S.t:0;
  return GRACES.map(g=>{
    let why=(S.story?'':'Serve la partita con i titoli.')||(S.rank<GRACE_RANK?'Dal titolo '+GRACE_RANK+'.':'')||g.ok()||((S.fame|0)<g.cost?'Servono '+g.cost+' di fama (ne hai '+(S.fame|0)+').':'')||(wait>0?'Il Re ti riceverà di nuovo fra '+Math.ceil(wait/DAY)+' giorni.':'');
    return {k:g.k,t:g.t,cost:g.cost,fx:g.fx(),ok:!why,why};
  });
}
function askGrace(k){
  const g=graceList().find(x=>x.k===k);if(!g)return {ok:false,msg:'Il Re non conosce questa richiesta.'};
  if(!g.ok)return {ok:false,msg:g.why};
  const def=GRACES.find(x=>x.k===k);S.fame=Math.max(0,(S.fame|0)-def.cost);
  S.grace.next=S.t+GRACE_CD;S.grace.n++;S.grace.last=k;
  const r=def.run();
  return {ok:true,msg:'Il Re concede: '+def.t+' ('+r+')'};
}
// combattimento: le torri tirano sul nemico più vicino entro TOWER_R celle; i difensori vengono alle mani con chi hanno a 1,7 passi (ognuno col proprio danno al secondo)
function milTick(dt){
  let any=false;for(const g of guests)if(g.mil){any=true;break;}
  if(!any)return;
  const en=[],sol=[];
  for(const g of guests){if(!g.mil||g.hp<=0)continue;(g.side==='mine'?sol:en).push(g);}
  if(en.length)for(const b of buildings.values()){
    if(b.state!=='done')continue;
    if(b.type==='watchtower'){
      b.shotT=(b.shotT||0)-dt;
      const bx=(b.x+b.w/2)*CS-W/2,bz=(b.y+b.h/2)*CS-W/2;let best=null,bd=TOWER_R*CS;
      for(const e of en){const d=Math.hypot(e.x-bx,e.z-bz);if(d<bd){bd=d;best=e;}}
      if(best){best.hp-=TOWER_DPS*dt*(towerManned(b)?TOWER_POST:1);if(b.shotT<=0){b.shotT=0.7;hooks.shot(bx,bz,best.x,best.z);}}
    }
  }
  for(const s of sol){
    let best=null,bd=1.7;for(const e of en){const d=Math.hypot(e.x-s.x,e.z-s.z);if(d<bd){bd=d;best=e;}}
    if(best){best.hp-=(s.dps||ENEMY[s.kind].dps)*dt;
      // i lupi circondano: tutti quelli a portata mordono il difensore; degli altri nemici colpisce solo quello che affronta
      if(best.kind==='wolf'){for(const e of en)if(e.kind==='wolf'&&Math.hypot(e.x-s.x,e.z-s.z)<1.7)s.hp-=e.dps*dt;}
      else s.hp-=(best.dps||ENEMY[best.kind].dps)*dt;best.hold=Math.max(best.hold,0.25);s.hold=Math.max(s.hold,0.25);}
  }
}
// guerra del Re: tre giorni dopo la dichiarazione arriva l'esercito; se tiene il centro per SIEGE_HOLD punti d'assedio il borgo perde parte delle scorte e il Re ritorna dopo due giorni
function spawnArmy(){
  const t=pickCenter();if(!t)return false;
  const side=['w','n','e','s'][(Math.random()*4)|0],n=10+2*S.war.wave;let made=0;
  for(let k=0;k<n;k++){
    const c=edgeCell(side);if(c<0)continue;
    const path=astar(c,t.cell,t.id);if(!path)continue;
    const g=newMil('royal','royal',c,path,t.id);guests.push(g);hooks.villager(g);made++;
  }
  if(!made)return false;
  hooks.toast('L\'esercito del Re è alle porte, da '+SIDE_TXT[side]+': difendi il centro del borgo!');
  return true;
}
function warTick(){
  const Wr=S.war;
  if(Wr.phase==='warn'&&S.t>=Wr.at){if(spawnArmy()){Wr.phase='fight';Wr.hold=0;}else Wr.at=S.t+20;}
  if(Wr.phase!=='fight')return;
  const roy=enemiesOf('royal');
  let sieging=0;for(const g of roy)if(g.state==='mSiege')sieging++;
  if(sieging)Wr.hold+=Math.min(sieging,8)*0.5;else Wr.hold=Math.max(0,Wr.hold-1);
  if(!roy.length){Wr.phase='done';S.rank=7;S.msgs.push({k:'victory'});return;}
  if(Wr.hold>=SIEGE_HOLD){
    Wr.defeats++;Wr.wave++;Wr.phase='warn';Wr.at=S.t+2*DAY;Wr.hold=0;
    for(const r of ['wood','stone','iron','planks','tools'])S.stock[r]=Math.floor((S.stock[r]||0)*0.6);
    S.coins=Math.floor(S.coins*0.5);
    for(const g of roy)milLeave(g);
    S.msgs.push({k:'defeat'});
  }
}
// salvataggi precedenti alla v48: niente titolo né messi; si parte dal titolo che il borgo merita già, con tutti i progetti relativi e quelli degli edifici già costruiti
function regnoNormalize(){
  const legacy=S.story===undefined;
  if(legacy){S.story=true;S.rank=0;S.proj={};S.gov=99;S.govV=2;} // v174: per calcolare il titolo meritato si suppone un borgo che regge da sempre (sotto, il periodo di prova riparte da zero)
  S.story=!!S.story;S.rank=Number.isFinite(S.rank)?Math.max(0,Math.min(7,S.rank|0)):0;
  S.proj=(S.proj&&typeof S.proj==='object')?S.proj:{};
  S.msgs=Array.isArray(S.msgs)?S.msgs:[];
  S.raid=Object.assign(raid0(),S.raid||{});S.raid.bands=Object.assign({},S.raid.bands);S.raid.spoils=Array.isArray(S.raid.spoils)?S.raid.spoils.map(q=>Object.assign({},q,{res:Object.assign({},q.res)})):[];
  S.wolf=Object.assign(wolf0(),S.wolf||{});S.wolf.bands=Object.assign({},S.wolf.bands);
  S.war=Object.assign(war0(),S.war||{});S.rk=S.rk|0;
  // v179: `S.gov` è il periodo di prova del titolo in corso (`S.govV`=2). Nei salvataggi della v174-v177 contava i giorni dall'inizio della partita: quelli già richiesti dal titolo ottenuto (GOV_OLD) sono spesi,
  // il resto resta come anticipo sul prossimo passo. Un salvataggio precedente alla v174 non ha il contatore e riparte da zero. Nessuno perde il titolo.
  if(S.govV!==2){S.gov=Math.max(0,(Number.isFinite(S.gov)?S.gov:0)-GOV_OLD[Math.min(6,S.rank)]);S.govV=2;}
  S.gov=Number.isFinite(S.gov)?Math.max(0,S.gov):0;S.govT=Number.isFinite(S.govT)?S.govT:0; // govT non si riallinea qui: riesportare uno stato appena importato deve dare lo stesso testo; il primo tick lo allinea senza regalare giorni (dt=0 se govT è 0)
  S.aid=Object.assign(aid0(),S.aid||{});S.aid.calls=Array.isArray(S.aid.calls)?S.aid.calls:[];S.aid.away=Array.isArray(S.aid.away)?S.aid.away:[];S.fame=Math.max(0,Math.min(FAME_MAX,+S.fame||0)); // v139
  S.grace=Object.assign(grace0(),S.grace||{}); // v158
  // salvataggi precedenti alla v87: gli editti erano tutti disponibili. Restano tuoi quelli in vigore e quelli dei titoli già raggiunti; gli altri vanno comprati nell'albero.
  // (e il Rabdomante e il bosco protetto, che prima erano sempre disponibili)
  S.faith=Math.max(0,Math.min(100,+S.faith||0));S.favors=Math.max(0,S.favors|0);S.favM=Math.max(0,Math.min(0.999,+S.favM||0));
  // salvataggi precedenti alla v88: la chiesa era un solo edificio; chi ne ha già una (progetto o edificio) tiene anche la cappella
  if(!S.chv){S.chv=1;let sac=!!S.proj.church;for(const b of buildings.values())if(SAC[b.type]){S.proj[b.type]=true;sac=true;}if(sac)S.proj.chapel=true;}
  if(!S.edp){S.edp=1;S.proj.dowse=true;S.proj.nocut=true;for(const p of PROJ)if(p.ed&&(p.rank<=S.rank||(S.edicts&&S.edicts[p.ed])))S.proj[p.id]=true;}
  if(legacy){
    while(S.rank<6&&needsMet(RANK_NEEDS[S.rank+1](stats())))S.rank++;
    S.gov=0;
    for(const p of PROJ)if(p.rank<=S.rank)S.proj[p.id]=true;
    const have={};for(const b of buildings.values())have[b.type]=1;
    for(const p of PROJ)if(have[p.id])S.proj[p.id]=true;
    S.raid.next=S.rank>=3?DAY*3:0;
  }
}
function finish(b){
  b.state='done';b.prog=1;acc.attr=99;stCache=null;
  if(b.type==='keep'||CASTLE_T.has(b.type))castleDirty=true; // v206: un pezzo del castello finito: si ricontrolla subito se la cinta è chiusa
  if(b.type==='house')for(const v of villagers)if(!v.home&&!v.cleric&&!v.newc&&b.members.length<capOf(b)){v.home=b.id;b.members.push(v.id);v.tentId=0;} // v177: anche chi ha già un lavoro prende la casa (prima restava in tenda e se ne andava)
  if(b.type==='farm'){
    const cand=[];
    for(let y=b.y-6;y<b.y+b.h+6;y++)for(let x=b.x-6;x<b.x+b.w+6;x++){
      if(x<0||y<0||x>=N||y>=N)continue;const i=y*N+x;if(cellFree(i,2))cand.push([Math.hypot(x-b.x-b.w/2,y-b.y-b.h/2)-0.066*fert[i],i]); // v63: i campi preferiscono la terra fertile
    }
    cand.sort((a,c)=>a[0]-c[0]);
    for(const [,i] of cand.slice(0,81)){field[i]=b.id;b.fields.push(i);}
    tell('farm','Una famiglia ha fondato una fattoria nella zona agricola.');
  }
  if(b.type==='sheepfold'){
    buildPens();
    tell('sheep',b.owner?'Una famiglia ha fondato un ovile nella zona di pascolo: la zona è chiusa da un recinto e la lana serve ai tessitori.':'L\'ovile è pronto: la zona Pascolo intorno è chiusa da un recinto e le pecore restano lì dentro.');
  }
  if(b.type==='inn')tell('inn0','La locanda è pronta: serve un oste, e le famiglie con cibo in più lo porteranno alla dispensa. Arriveranno viandanti.');
  if(b.type==='store')tell('store','Il nuovo magazzino ha bisogno di tre addetti.');
  if(b.type==='forester')tell('forester','Il guardaboschi pianta alberi nelle zone forestali: tra poco saranno pronti da tagliare.');
  if(b.type==='mill'&&!countDone('granary'))tell('mill','Il mulino macina il grano del granaio: serve un granaio perché le fattorie portino il grano in eccedenza.');
  if(b.type==='surgeon')tell('cer0','La bottega del cerusico è pronta: serve una persona istruita (che ha frequentato la scuola). Cura i feriti entro '+HEAL_R+' celle molto più in fretta che a casa.');
  if(b.type==='herbalist')tell('herb0','La bottega dell\'erborista è pronta: serve una persona (non serve la scuola). Entro '+HERB_R+' celle le malattie sono meno frequenti, durano meno e uccidono meno (l\'ospizio cura meglio).');
  if(b.type==='infirmary')tell('inf0','L\'ospizio è pronto: serve un erborista. Cura i malati entro 45 celle: guariscono prima e rischiano meno.');
  if(SAC[b.type]){
    if(villagers.some(v=>v.cleric&&!v.job))tell('ch0','L\'edificio sacro è pronto: il monaco che ha condotto la carovana prende servizio. Gli altri religiosi li manda la Diocesi (a pagamento: potrai accettare o rifiutare).');
    else tell('ch1','L\'edificio sacro è pronto ma è vuoto: serve un prete. La Diocesi te ne proporrà uno (a pagamento: puoi accettare o rifiutare). Senza prete non conta per le case.');
  }
  if(b.type==='cemetery'&&S.unburied>0){S.buried+=S.unburied;S.unburied=0;tell('burial','Il cimitero accoglie i defunti rimasti nei campi: la zona torna più serena.');}
  hooks.done(b);
}
// CAP (v29) = posti delle case + bonus di attrattiva. Attrattiva A = (felicità media/100) / (1 + adulti senza lavoro/ATT_U):
// direttamente proporzionale alla felicità, inversamente al numero di adulti non impiegati (né in un mestiere né in servizio). Bonus = A * ATT_K * posti delle case.
const ATT_U=10,ATT_K=0.3;
function attractTick(capD){
  let n=0,js=0,un=0;
  for(const v of villagers){n++;js+=v.joy;if(!v.child&&!v.ill&&!v.job&&!v.duty&&!v.loan&&!v.cleric)un++;} // v93: il clero senza chiesa non è disoccupazione
  const joy=n?js/n:50,a=(joy/100)/(1+un/ATT_U);
  S.att={joy,unemp:un,a,bonus:Math.floor(a*ATT_K*capD)};
}
// ---- v64: tasse e paghe ----
// Valuta: S.coins è in monete d'argento (1 denaro = 1 moneta d'argento); 10 d'argento = 1 d'oro.
// Paghe: chi ha un posto in un edificio della città (non nella fattoria o nell'ovile di una famiglia) riceve WAGE (1 d'argento) per ogni giorno di lavoro vero,
// cioè con almeno WAGE_SEC secondi di lavoro quel giorno. Paga il Re (non la cassa del giocatore) e i soldi vanno alla cassa della famiglia (b.cash).
// Tasse: ogni casa ha un contatore di TAX_WEEK giorni (b.taxT); a zero è da riscuotere. L'esattore dell'Ufficio delle Tasse la visita di persona, incassa
// taxOf(livello) = 1, 3, 5, 10, 20 d'argento a settimana (TAX_TABLE) (quanto ha in cassa, se meno), porta il gruzzolo all'ufficio e lo versa nelle casse del paese.
// Le case che l'esattore non riesce a visitare non pagano. Senza ufficio aperto non c'è tassazione e le case salgono di livello come prima.
// Chi non lavora per il Re può vendere alla Merceria ciò che produce (attrezzi, pane, tessuto, abiti): la Merceria lo rifiuta se ne ha già in abbondanza.
const WAGE_SEC=DAY*0.2,TAX_MARGIN=1.5,TAX_THRIFT=0.2;
// v65: stipendio al giorno secondo il mestiere. Lavori manuali 1 d'argento (WAGE), artigiani e servizi 2, lavori che richiedono istruzione 3:
// chi non sa leggere e scrivere (non ha fatto la scuola) in un lavoro da istruiti prende lo stipendio da artigiano. Finché il paese non è una Città paga il Re;
// dal titolo di Città (CITY_RANK) pagano gli stipendi le casse del paese; se non bastano il resto diventa un arretrato della famiglia (b.owed, al massimo WAGE_OWE_CAP).
const WAGE_JOB={wood:1,quarry:1,mine:1,forester:1,farm:1,sheepfold:1,fisher:1,hunter:1,store:1,mill:1,charcoal:1,retting:1,claypit:1,limekiln:1,saltworks:1,
  carpenter:2,mason:2,butcher:2,hammer:2,blastfurnace:2,spinnery:2,stable:2,glassworks:2,potter:2,fullery:2,soapery:2,distillery:2,herbalist:1,cheesecave:2,creamery:2,jamhouse:2,orchard:1,farrier:2,guildhall:2,tilt:2,poststation:2,walls:2,bathhouse:2,bridgewright:2,gatesmith:2,plasterer:2,gravecarver:2,palisader:2,beammaker:2,mortarworks:2,paver:2,aqueduct:2,weir:2,noria:2,icehouse:2,netmaker:2,pastry:2,stonecarver:2,stainedglass:2,tapestry:2,nailery:2,clockmaker:2,illuminator:2,furrier:2,saddlery:2,basketmaker:2,bellfoundry:2,mint:2,tilemaker:2,alumworks:2,dovecote:1,fishpond:1,windmill:1,oilpress:2,papermill:2,parchmenter:2,apiary:2,chandler:2,shipyard:2,armory:2,bowyer:2,sawmill:2,cooper:2,wheelwright:2,tannery:2,cobbler:2,smokehouse:2,dairy:2,brewery:2,winery:2,brickworks:2,smithy:2,bakery:2,weaver:2,tailor:2,ropewalk:2,dyehouse:2,smelter:2,inn:2,tavern:2,hall:2,barracks:2,
  school:3,infirmary:3,mercery:3,taxoffice:3,chapel:3,church:3,parish:3,abbey:3,cathedral:3};
const EDU_JOBS=new Set(['school','infirmary','mercery','taxoffice','chapel','church','parish','abbey','cathedral']),WAGE_UNLETTERED=2,CITY_RANK=6,WAGE_OWE_CAP=21;
const wageJob=type=>WAGE_JOB[type]||WAGE;
// v176: un luogo di livello più alto paga di più
const wageOf=(v,jb)=>{const w=Math.max(wageJob(jb.type),WORKLV[jb.type]||1);return EDU_JOBS.has(jb.type)&&!v.schooled?Math.min(w,WAGE_UNLETTERED):w;};
const wagePayer=()=>S.story&&S.rank>=CITY_RANK&&!(S.grace&&S.grace.kingUntil>S.t)?'town':'king'; // v158: con la grazia «stipendi» il Re paga ancora per qualche giorno
const MSELL={tools:3,bread:1,cloth:2,clothes:5},MSELL_KEEP={tools:2,bread:3,cloth:2,clothes:1},MSELL_PROD={tools:'smithy',bread:'bakery',cloth:'weaver',clothes:'tailor'},MSELL_LIM=[12,30],MSELL_LOT=4;
function mkFin(){return {fees:0,fines:0,wages:0,king:0,town:0,unpaid:0,bill:0,tax:0,due:0,short:0,visits:0,bought:0,refused:0,sold:0};}
// v110: banalità e corte. Con l'editto delle banalità ogni giorno mulino e forno con addetti rendono un canone alla cassa (BANAL_FEE), ma tutti ne sono scontenti (BANAL_JOY).
// Con la corte del villaggio i litigiosi e i brontoloni (adulti) pagano una multa al giorno (COURT_FINE) e la gogna ne attenua gli effetti sul vicinato; ma la vista della gogna mette a disagio tutti (COURT_UNEASE).
const BANAL_FEE={mill:4,bakery:3},BANAL_JOY=4,COURT_FINE=1,COURT_UNEASE=1;
const banalityFee=()=>{let f=0;for(const b of buildings.values())if(b.state==='done'&&BANAL_FEE[b.type]&&b.workers.length)f+=BANAL_FEE[b.type];return f;};
const courtFines=()=>{let n=0;for(const v of villagers)if(!v.child&&(v.trait==='litigioso'||v.trait==='brontolone'))n++;return n*COURT_FINE;};
function govDayTick(n){
  if(!S.fin)S.fin=mkFin();
  if(S.edicts.banalities){const f=banalityFee()*n;if(f>0){S.coins+=f;S.fin.fees=(S.fin.fees|0)+f;}}
  if(S.edicts.court){const f=courtFines()*n;if(f>0){S.coins+=f;S.fin.fines=(S.fin.fines|0)+f;}}
}
// v77: tassa settimanale per livello della casa (d'argento): il raddoppio 1, 2, 4, 8, 16 più 25% (arrotondato), così con l'aliquota normale le tasse coprono circa 3/4 degli stipendi di una Città media
const TAX_TABLE=[1,3,5,10,20];
// v80: editto delle tasse. Aliquota bassa (la gente è più contenta), normale (copre circa 3/4 degli stipendi), alta (doppia, scontenta e fa rinunciare a migliorare la casa)
const TAX_RATES={low:[0,1,2,5,10],normal:TAX_TABLE,high:[2,6,10,20,40]},TAX_JOY={low:2,normal:0,high:-6};
const taxOf=lv=>(TAX_RATES[S.taxRate]||TAX_TABLE)[Math.min(TAX_TABLE.length,Math.max(1,lv|0))-1];
function setTaxRate(k){if(!TAX_RATES[k])return {ok:false};S.taxRate=k;taxAct=taxActive();return {ok:true};}
// v80: registro settimanale della cassa (ultime 8 settimane): entrate e uscite ricavate dai contatori
const LEDGER_KEEP=8;
const ledgerSnap=()=>({day:S.day,coins:S.coins,tax:S.fin.tax,sold:S.trade.sold,tbought:S.trade.bought,town:S.fin.town,mbought:S.fin.bought,hired:S.fin.hired|0});
function ledgerTick(){
  if(!S.ledger)S.ledger={snap:null,rows:[]};const L=S.ledger;
  if(!L.snap){L.snap=ledgerSnap();return;}
  if(S.day-L.snap.day<TAX_WEEK)return;
  const a=L.snap,b=ledgerSnap();
  const r={wk:L.rows.length?L.rows[0].wk+1:1,day:b.day,tax:b.tax-a.tax,trade:b.sold-a.sold,wages:b.town-a.town,buy:b.mbought-a.mbought,spent:b.tbought-a.tbought,hired:b.hired-a.hired,rate:S.taxRate};
  r.in=r.tax+r.trade;r.out=r.wages+r.buy+r.spent+r.hired;r.net=Math.round(b.coins-a.coins);r.other=r.net-(r.in-r.out);
  L.rows.unshift(r);if(L.rows.length>LEDGER_KEEP)L.rows.length=LEDGER_KEEP;L.snap=b;
}
// previsione: tasse attese (circa 78% di quanto dovuto) contro il conto degli stipendi di una settimana
function taxForecast(){
  let weekly=0;for(const o of buildings.values())if(o.type==='house'&&o.state==='done')weekly+=taxOf(o.level);
  const exp=Math.round(weekly*(taxActive()?0.78:0.78*CENTER_SHARE*TAX_WEEK/CENTER_WEEK)),wages=((S.fin&&S.fin.bill)|0)*TAX_WEEK;
  return {weekly,expect:exp,wages,cover:wages>0?exp/wages:null};
}
const money=n=>{n=Math.max(0,Math.floor(n)|0);const g=Math.floor(n/SILVER_GOLD),a=n%SILVER_GOLD;return g?g+' oro'+(a?' '+a+' arg':''):a+' arg';};
const taxOpen=o=>o.type==='taxoffice'&&o.state==='done'&&o.workers.length>0;
const taxActive=()=>{for(const o of buildings.values())if(taxOpen(o))return true;return false;};
const taxDue=h=>h.type==='house'&&h.state==='done'&&(Number.isFinite(h.taxT)?h.taxT:TAX_WEEK)<=0;
function wageTick(v){
  const jb=v.job&&buildings.get(v.job);
  if(!jb||jb.state!=='done'||jb.owner||!v.home||v.child||v.ill||v.state==='war'||v.state==='away'||LIFEST.has(v.state))return;
  v.wsec=(v.wsec|0)+1;
}
let taxAct=false;
// v135: ogni giorno in caserma è un giorno di addestramento per i guerrieri in servizio (non bambini né malati)
function milDayTick(n){for(const b of buildings.values()){if(b.type!=='barracks'||b.state!=='done')continue;for(const id of b.workers){const v=vmap.get(id);if(v&&!v.child&&!v.ill)v.svc=(v.svc|0)+n;}}}
function taxDayTick(){
  taxAct=taxActive();
  if(!Number.isFinite(S.taxDay)||S.taxDay<0){S.taxDay=S.day;S.payer=wagePayer();return;}
  const n=S.day-S.taxDay;if(n<=0)return;S.taxDay=S.day;
  if(!S.fin)S.fin=mkFin();
  ledgerTick();
  govDayTick(n);milDayTick(n);lordDayTick(n);
  const town=wagePayer()==='town';
  if(S.payer!==undefined&&S.payer!==wagePayer()&&town)tell('cityPays',"Siete diventati una Città: il Re non paga più gli stipendi, d'ora in poi li paga la cassa del paese con le tasse e il commercio. Se la cassa non basta, gli stipendi restano arretrati.");
  S.payer=wagePayer();
  const due=new Map();let bill=0;
  for(const v of villagers){
    const worked=(v.wsec|0)>=WAGE_SEC&&!v.child;v.wsec=0;
    if(!worked)continue;
    const jb=v.job&&buildings.get(v.job),h=v.home&&buildings.get(v.home);
    if(!jb||!h||h.state!=='done'||jb.owner)continue;
    const w=wageOf(v,jb);v.wd=(v.wd|0)+1;v.pay=(v.pay|0)+w;
    due.set(h.id,(due.get(h.id)|0)+w);bill+=w;
  }
  S.fin.bill=bill;
  const credit=(h,x)=>{h.cash=(h.cash|0)+x;h.wk=(h.wk|0)+x;S.fin.wages+=x;};
  if(!town){for(const [id,w] of due){credit(buildings.get(id),w);S.fin.king+=w;}}
  else{
    // prima gli arretrati, poi gli stipendi di oggi, sempre nello stesso ordine; paga la cassa del paese
    let short=0;
    for(const h of buildings.values()){const o=h.owed|0;if(h.type!=='house'||o<=0)continue;const x=Math.min(o,Math.max(0,Math.floor(S.coins)));if(x>0){S.coins-=x;h.owed=o-x;credit(h,x);S.fin.town+=x;}}
    for(const id of [...due.keys()].sort((a,b)=>a-b)){
      const h=buildings.get(id),w=due.get(id),x=Math.min(w,Math.max(0,Math.floor(S.coins)));
      if(x>0){S.coins-=x;credit(h,x);S.fin.town+=x;}
      if(x<w){h.owed=Math.min(WAGE_OWE_CAP,(h.owed|0)+(w-x));S.fin.unpaid+=w-x;short+=w-x;}
    }
    if(short>0)tell('noWages','La cassa del paese non basta a pagare gli stipendi: le famiglie restano in credito. Vendi le eccedenze ai mercanti o riscuoti più tasse.');
  }
  for(const b of buildings.values())if(b.type==='house'&&b.state==='done'){
    if(!Number.isFinite(b.taxT))b.taxT=TAX_WEEK;
    b.taxT=Math.max(0,b.taxT-n);
  }
  centerCollect();
}
// v127: senza ufficio delle tasse è il Centro cittadino a riscuotere dalle famiglie: ogni CENTER_WEEK giorni e solo CENTER_SHARE del dovuto.
// L'esattore dell'ufficio passa ogni TAX_WEEK giorni e riscuote tutto ciò che la famiglia ha in cassa fino al dovuto.
const CENTER_WEEK=14,CENTER_SHARE=0.6;
function centerCollect(){
  const act=taxActive();
  for(const h of buildings.values()){
    if(h.type!=='house'||h.state!=='done')continue;
    if(act){if(h.taxT>TAX_WEEK)h.taxT=TAX_WEEK;continue;} // aperto l'ufficio, il contatore torna a 7 giorni
    if(!taxDue(h))continue;
    const due=taxOf(h.level),pay=Math.min(Math.floor(due*CENTER_SHARE),h.cash|0);
    h.cash=(h.cash|0)-pay;S.coins+=pay;
    h.lastInc=h.wk|0;h.wk=0;h.taxT=CENTER_WEEK;h.lastTax={day:S.day,due,pay};
    S.fin.tax+=pay;S.fin.due+=due;S.fin.short+=due-pay;S.fin.center=(S.fin.center|0)+pay;
  }
}
// una famiglia può decidere di non migliorare la casa se con la tassa del livello dopo non ci starebbe dentro, o per carattere
function taxRefuses(b){
  if(!taxActive())return false;
  const next=taxOf(b.level+1);
  if(Number.isFinite(b.lastInc)&&b.lastInc<TAX_MARGIN*next)return true;
  return hash(b.id*13,b.level*7+1)<TAX_THRIFT;
}
function startCollect(v,b){
  b.why='';
  let best=null,bd=1e9;
  for(const h of buildings.values()){
    if(!taxDue(h)||S.t<(h.taxSkip||0))continue;
    if(h.taxRes&&h.taxRes!==v.id&&vmap.has(h.taxRes))continue;
    if(cellDist(h.cell,b.cell)>BAND)continue;
    const d=cellDist(h.cell,v.cell);if(d<bd){bd=d;best=h;}
  }
  const pouch=v.pouch|0;
  if(best&&pouch<TAX_POUCH){
    if(route(v,best.cell,best.id)){best.taxRes=v.id;v.taxH=best.id;v.state='toTax';return;}
    best.taxSkip=S.t+60;
  }
  if(pouch>0){
    if(v.cell===b.entrance){taxDeposit(v);}
    else if(route(v,b.cell,b.id)){v.state='toTaxDep';return;}
  }
  b.why=best?'':'Nessuna casa da visitare: il contatore di ogni casa conta 7 giorni';
  v.state='wait';v.timer=3;
}
function taxCollectAt(v){
  const h=buildings.get(v.taxH),b=v.job&&buildings.get(v.job);v.taxH=null;v.state='idle';
  if(!h)return;
  if(h.taxRes===v.id)h.taxRes=null;
  if(!taxDue(h))return;
  const due=taxOf(h.level),pay=Math.min(due,h.cash|0);
  h.cash=(h.cash|0)-pay;v.pouch=(v.pouch|0)+pay;
  h.lastInc=h.wk|0;h.wk=0;h.taxT=TAX_WEEK;h.lastTax={day:S.day,due,pay};
  if(!S.fin)S.fin=mkFin();
  S.fin.visits++;S.fin.due+=due;S.fin.short+=due-pay;
  if(b&&b.type==='taxoffice')b.visits=(b.visits|0)+1;
}
function taxDeposit(v){
  const n=v.pouch|0;v.pouch=0;if(n<=0)return;
  S.coins+=n;if(!S.fin)S.fin=mkFin();S.fin.tax+=n;
  const b=v.job&&buildings.get(v.job);if(b&&b.type==='taxoffice')b.collected=(b.collected|0)+n;
}
function taxStats(){
  let houses=0,due=0,weekly=0,offices=0;
  for(const o of buildings.values()){
    if(o.type==='taxoffice'&&o.state==='done')offices++;
    if(o.type==='house'&&o.state==='done'){houses++;weekly+=taxOf(o.level);if(taxDue(o))due++;}
  }
  let owed=0;for(const o of buildings.values())if(o.type==='house')owed+=o.owed|0;
  return Object.assign({active:taxActive(),offices,houses,due,weekly,payer:wagePayer(),owed},S.fin||mkFin());
}
// Merceria che compra dalle famiglie: rifiuta ciò che ha già in abbondanza (meno quando la città lo produce con le sue botteghe)
const kingJob=v=>{const jb=v.job&&buildings.get(v.job);return !!jb&&jb.state==='done'&&!jb.owner;};
const jobless=h=>{for(const id of h.members){const v=vmap.get(id);if(v&&!v.child&&kingJob(v))return false;}return true;};
const cityMakes=g=>{const t=MSELL_PROD[g];for(const o of buildings.values())if(o.type===t&&o.state==='done'&&o.workers.length>0)return true;return false;};
const merceryTakes=(m,g)=>Math.max(0,Math.min(MSELL_LIM[cityMakes(g)?0:1],SHELFCAP)-(m.shelf[g]|0));
function merceryBuyer(h){
  if(S.edicts.quarantine||S.t<(h.msTry||0)||!jobless(h))return null;
  let pick=null,bs=0;
  for(const o of buildings.values()){
    if(!merceryOpen(o)||cellDist(o.cell,h.cell)>BAND)continue;
    for(const g of MERC){
      const sur=(h.goods[g]|0)-MSELL_KEEP[g];
      if(sur<1||merceryTakes(o,g)<1||S.coins<MSELL[g])continue;
      const sc=sur*MSELL[g]-cellDist(o.cell,h.cell)*0.02;if(!pick||sc>bs){bs=sc;pick={b:o,g};}
    }
  }
  return pick;
}
// la vendita al banco: restituisce quanti pezzi la Merceria ha preso (0 = rifiutato)
function merceryBuy(m,h,g){
  if(!S.fin)S.fin=mkFin();
  const sur=(h.goods[g]|0)-MSELL_KEEP[g];
  let q=Math.min(sur,MSELL_LOT,merceryTakes(m,g),Math.floor(S.coins/MSELL[g]));
  if(q<=0){S.fin.refused++;h.msTry=S.t+DAY*0.5;return 0;}
  h.goods[g]-=q;m.shelf[g]+=q;S.stocked=(S.stocked|0)+q;
  const pay=q*MSELL[g];S.coins-=pay;h.cash=(h.cash|0)+pay;h.wk=(h.wk|0)+pay;S.fin.bought+=pay;S.fin.sold+=q;h.msTry=S.t+20;
  return q;
}
// v69: chi si trasferisce non compare dal nulla: arriva a piedi dal bordo della mappa (dal lato più vicino alla casa scelta) e cammina fino alla porta
function arriveNewcomer(pk,lit){
  const hx=pk.door%N,hy=(pk.door/N)|0,dist={w:hx,e:N-1-hx,n:hy,s:N-1-hy};
  const sides=['w','e','n','s'].sort((a,b)=>dist[a]-dist[b]);
  let c=-1,path=null;
  for(const sd of sides){const e=edgeCell(sd);if(e<0)continue;const p=astar(e,pk.cell,pk.id);if(p&&p.length){c=e;path=p;break;}}
  const age=18+Math.random()*18;
  if(!path){ // nessun cammino dal bordo (mappa chiusa): compare alla porta come prima
    const v=addVillager(cx2w(pk.door%N),cy2w((pk.door/N)|0),age);arrivalLit(v,lit);v.home=pk.id;pk.members.push(v.id);logV(v,'Arriva in paese in cerca di casa e lavoro.');return v;
  }
  const v=addVillager(cx2w(c%N),cy2w((c/N)|0),age);arrivalLit(v,lit);
  v.home=pk.id;pk.members.push(v.id);v.newc=true;v.path=path;v.state='toHomeLife';v.moving=true;v.next='sleep';
  logV(v,'Arriva in paese dalla strada in cerca di casa e lavoro.');
  if(!lit)tell('newcomer','I nuovi abitanti arrivano a piedi dai confini della mappa e raggiungono le case libere: più il paese è felice e ha lavoro, più gente arriva.');
  return v;
}
// v79: famiglie in arrivo. Ogni tanto una famiglia (1-2 adulti e 0-3 bambini) si presenta ai confini e chiede di fermarsi: il giocatore sceglie se accettarla.
// Arrivano anche se non ci sono case libere: chi non trova posto si accampa in una tenda (tentTick) e, se la casa non arriva, prima o poi se ne va.
// Più il paese è felice e ha lavoro (S.att.a), più spesso arrivano. Se nessuno risponde entro PET_LIFE la famiglia riparte.
const PET_LIFE=DAY*3,PET_MAX=2,PET_MINPOP=8;
function petitionRate(){return Math.max(0.25,Math.min(2,0.4+S.att.a*1.6))*(1+fameBonus());} // v139: la fama nel Regno richiama famiglie
function newPetition(){
  const ad=Math.random()<0.6?2:1,kids=Math.random()<0.25?0:1+((Math.random()*3)|0);
  const p={id:(S.petSeq=(S.petSeq|0)+1),fam:pick(FAMS),ad,kids:Math.min(kids,5-ad),t:S.t,exp:S.t+PET_LIFE};
  S.pet.push(p);return p;
}
function petitionTick(){
  if(!Array.isArray(S.pet))S.pet=[];
  for(const p of S.pet.slice())if(S.t>=p.exp){S.pet=S.pet.filter(x=>x!==p);S.petLate=(S.petLate|0)+1;hooks.toast('La famiglia '+p.fam+' non ha avuto risposta e si è rimessa in cammino.','bad');}
  if(S.edicts.noImmig||S.edicts.quarantine||villagers.length<PET_MINPOP||S.pet.length>=PET_MAX)return;
  if(!S.petNext){S.petNext=S.t+DAY*(1+Math.random()*2);return;}
  if(S.t<S.petNext)return;
  S.petNext=S.t+DAY*(4+Math.random()*4)/petitionRate();
  const p=newPetition();
  tell('petition1','Una famiglia chiede di fermarsi in paese (riquadro in alto a sinistra): accettala o rifiutala. Arrivano anche se non hai case libere, ma senza casa vivono in tenda e, se stanno male, se ne vanno.','none');
  hooks.toast('La famiglia '+p.fam+' ('+famText(p)+') bussa alle porte del paese.','knock');
}
function famText(p){return (p.ad===1?'1 adulto':p.ad+' adulti')+(p.kids?' e '+(p.kids===1?'1 bambino':p.kids+' bambini'):'');}
function refusePetition(id){
  const p=(S.pet||[]).find(x=>x.id===id);if(!p)return {ok:false,msg:'La famiglia è già ripartita.'};
  S.pet=S.pet.filter(x=>x!==p);S.petNo=(S.petNo|0)+1;
  return {ok:true,msg:'Hai rifiutato la famiglia '+p.fam+': riprende la strada.'};
}
function acceptPetition(id){
  const p=(S.pet||[]).find(x=>x.id===id);if(!p)return {ok:false,msg:'La famiglia è già ripartita.'};
  S.pet=S.pet.filter(x=>x!==p);S.petOk=(S.petOk|0)+1;
  const ms=arriveFamily(p);
  const homed=ms.filter(v=>v.home).length;
  return {ok:true,msg:'La famiglia '+p.fam+' è la benvenuta: '+(homed===ms.length?'ha trovato casa.':homed?'solo una parte trova casa, gli altri dormiranno in tenda.':'non ci sono case libere: dormiranno in tenda finché non ne costruisci una.'),members:ms};
}
function bestHouseFor(n,lv){
  let pk=null,ps=-1e9;
  for(const b of buildings.values())if(b.type==='house'&&b.state==='done'&&b.attr>-4.5&&capOf(b)-b.members.length>=n){
    const sc=b.attr+(capOf(b)-b.members.length)*0.3+lone(b)+b.well*0.01-Math.abs(b.level-(lv||1))*0.8+(b.flags.water?0.8:0)+(b.level>=2&&b.flags.church?0.6:0);if(sc>ps){ps=sc;pk=b;}
  }
  return pk;
}
function centerStore(){for(const b of buildings.values())if(b.type==='store'&&b.state==='done'&&b.center)return b;for(const b of buildings.values())if(b.type==='store'&&b.state==='done')return b;return null;}
function arriveFamily(p){
  const flv=(()=>{const r=Math.random();return r<0.8?1:r<0.95?2:3;})();
  const whole=bestHouseFor(p.ad+p.kids,flv);
  const st=centerStore();
  const ref=whole||st;
  let sides=['w','e','n','s'];
  if(ref){const hx=ref.cell%N,hy=(ref.cell/N)|0,dd={w:hx,e:N-1-hx,n:hy,s:N-1-hy};sides.sort((a,b)=>dd[a]-dd[b]);}
  else sides.sort(()=>Math.random()-0.5);
  let e=-1;for(const sd of sides){e=edgeCell(sd);if(e>=0)break;}
  const ms=[];const adults=[],kids=[];
  for(let i=0;i<p.ad+p.kids;i++){
    const child=i>=p.ad,age=child?1+Math.random()*11:20+Math.random()*18;
    const x=e>=0?cx2w(e%N):cx2w(CEN),z=e>=0?cy2w((e/N)|0):cy2w(CEN);
    const v=addVillager(x+(Math.random()-0.5)*0.6,z+(Math.random()-0.5)*0.6,age,p.fam);
    if(e<0&&st){v.x=cx2w(st.door%N);v.z=cy2w((st.door/N)|0);v.cell=w2cell(v.x,v.z);}
    arrivalLit(v);if(!child)v.lv=flv;
    (child?kids:adults).push(v);ms.push(v);
  }
  for(const v of ms){
    const h=whole&&roomFor(whole)?whole:bestHouseFor(1,flv);
    if(h){v.home=h.id;h.members.push(v.id);}
    let path=null;
    if(e>=0){const tgt=h||st;if(tgt)path=astar(e,tgt.cell,tgt.id);}
    if(path&&path.length){v.newc=true;v.path=path;v.state='toHomeLife';v.moving=true;v.next='sleep';}
    else if(h){v.x=cx2w(h.door%N);v.z=cy2w((h.door/N)|0);v.cell=w2cell(v.x,v.z);}
    logV(v,h?'Arriva in paese con la sua famiglia e trova casa.':'Arriva in paese con la sua famiglia ma non c\'è una casa libera: dormirà in tenda.');
    const r=reg.get(v.id);if(r){if(v.child)r.par=adults.map(a=>a.id);else r.kids=kids.map(k=>k.id);}
  }
  S.arrivedFam=(S.arrivedFam|0)+ms.length;
  acc.attr=99;
  return ms;
}
// v74: assunzione da fuori. Per HIRE_COST argento arriva a piedi una persona che sa leggere e scrivere, già destinata a questo edificio
// (utile per gli edifici solo per istruiti e per il +30% delle botteghe). Serve una casa con un posto libero. Se l'edificio è al completo,
// l'istruito prende il posto di un addetto non istruito, che torna libero.
const hireNeeded=b=>!!b&&b.state==='done'&&BT[b.type].slots>0&&b.type!=='store'&&!CLERIC_BLD[b.type]&&!(b.owner&&(b.type==='farm'||b.type==='sheepfold'))&&!b.sur;
function hireEducated(bid){
  const b=buildings.get(bid);
  if(!hireNeeded(b))return {ok:false,msg:'In questo edificio non si assume.'};
  for(const id of b.workers){const w=vmap.get(id);if(w&&w.schooled)return {ok:false,msg:'Qui lavora già una persona istruita.'};}
  if(S.coins<HIRE_COST)return {ok:false,msg:'Servono '+money(HIRE_COST)+' per far venire una persona istruita da fuori (ne hai '+money(S.coins)+').'};
  let pk=null,pd=1e9;
  for(const h of buildings.values())if(h.type==='house'&&h.state==='done'&&roomFor(h)){const d=cellDist(h.cell,b.cell);if(d<pd){pd=d;pk=h;}}
  if(!pk)return {ok:false,msg:'Nessuna casa ha un posto libero: costruisci o amplia le case.'};
  S.coins-=HIRE_COST;S.fin.hired=(S.fin.hired|0)+HIRE_COST;
  const v=arriveNewcomer(pk,true);
  if(b.workers.length>=b.want&&b.want<BT[b.type].slots)b.want++;
  if(b.workers.length>=b.want){const oi=b.workers.findLastIndex(id=>{const w=vmap.get(id);return w&&!w.schooled;});if(oi>=0){const id=b.workers.splice(oi,1)[0];release(id);}}
  setJob(v,b);b.workers.push(v.id);v.hired=true;skSet(v,b.type,100);
  logV(v,'Assunto da fuori come '+TRADENAME[b.type]+': sa leggere e scrivere e conosce il mestiere (bravura 100 su 100).');
  tell('hire','Una persona istruita è stata chiamata da fuori: arriverà a piedi e prenderà subito servizio.');
  return {ok:true,v};
}

// ---- v99: Chiesa, Diocesi e Favore ----
// Il primo posto in chiesa lo prende il monaco della carovana; i sacerdoti delle altre chiese (e i monaci del monastero) arrivano da fuori, mandati dalla Diocesi,
// istruiti, a pagamento (PRIEST_COST): il giocatore accetta o rifiuta la proposta (`S.dio.off`). Se la chiesa viene demolita il religioso passa a un'altra chiesa con un posto libero;
// se muore, il posto vuoto riceve una nuova proposta. Una chiesa senza prete non conta per le case (nearDone/nearestOf) né per le epidemie.
// I messi della diocesi vicina (`S.dio.req`) chiedono aiuto con richieste coerenti con le dimensioni del paese (legno e pietra a un villaggio, più avanti assi, pane, ferro e armi):
// chi li aiuta riceve Favore (valuta unica, `S.dio.favor`). I Favori si spendono o in materiali (`favorExchange`) o nel ramo «Chiesa e Curia» dell'albero.
// I Favori arrivano anche dalla Curia (Fede, v94) e dai monaci dell'abbazia (MONK_FAVOR al giorno ciascuno, doppio con lo scriptorium).
const PRIEST_COST=25,OFFER_LIFE=DAY*3,REQ_LIFE=DAY*5,MONK_FAVOR=0.25,SCRIPT_MULT=2,FEST_ALE=10,FAVOR_SHOP={wood:10,stone:8,planks:2}; // v100.1: mai più merce di quanta ne chieda un messo per lo stesso Favore, così non si guadagna a ciclare
const BISHOP_FIRST=DAY*8,BISHOP_EVERY=DAY*12;
const dio0=()=>({off:[],req:[],seq:0,pNext:0,rNext:0,cold:0,refused:0,helped:0,priests:0,ale:0,fairs:0,spent:0,bNext:0,bVisits:0,bFav:0,bLast:null});
const staffed=type=>{for(const b of buildings.values())if(b.state==='done'&&b.workers.length&&(type==='church'?!!SAC[b.type]:b.type===type))return true;return false;}; // 'church' = un edificio sacro qualsiasi
const REQ_POOL=[
  {k:'wood',r:0,q:[10,18],f:1,why:'rifare il tetto della sua chiesa'},{k:'stone',r:0,q:[8,14],f:1,why:'riparare il campanile'},
  {k:'planks',r:3,q:[4,8],f:2,why:'le panche e le porte della pieve'},{k:'bread',r:3,q:[6,10],f:2,why:'sfamare i poveri dopo una carestia'},
  {k:'cured',r:4,q:[6,10],f:2,why:'i pellegrini della sua abbazia'},{k:'bars',r:4,q:[3,6],f:3,why:'le campane e gli attrezzi del suo monastero'},
  {k:'weapons',r:4,q:[2,4],f:3,why:'difendere i suoi pellegrini dai briganti'}];
const reqHave=k=>(k==='wood'||k==='stone'||k==='planks')?uncommitted(k):(S.stock[k]||0);
function dioNeed(){
  let avail=villagers.filter(v=>v.cleric&&!v.job).length;const out=[];
  const bs=[...buildings.values()].filter(b=>CLERIC_BLD[b.type]&&b.state==='done'&&!b.sur).sort((a,c)=>SAC[a.type].tier-SAC[c.type].tier);
  for(const b of bs){
    let miss=b.want-b.workers.length-S.dio.off.filter(o=>o.ch===b.id).length;
    while(miss>0&&avail>0){miss--;avail--;}
    if(miss>0)out.push(b);
  }
  return out;
}
function newRequest(){
  const D=S.dio,rk=S.story?S.rank:0,pool=REQ_POOL.filter(p=>p.r<=rk&&!D.req.some(q=>q.k===p.k));if(!pool.length)return null;
  const p=pick(pool),sc=1+0.2*Math.max(0,rk-1),qty=Math.max(2,Math.round((p.q[0]+Math.random()*(p.q[1]-p.q[0]))*sc));
  const fav=p.f+(rk>=6?1:0);
  const q={id:++D.seq,k:p.k,qty,fav,why:p.why,from:pick(Object.values(TOWNS)).name,exp:S.t+REQ_LIFE};
  D.req.push(q);return q;
}
const reqText=q=>'La diocesi di '+q.from+' chiede '+q.qty+' di '+(TGN[q.k]||q.k)+' per '+q.why+'.';
// v111: fiera del patrono e mercato sul sagrato. Col progetto, ogni festa di paese con una chiesa servita diventa anche una fiera: i mercanti allestiscono i banchi sul sagrato
// (pedaggio alla cassa: FAIR_COIN_BASE + FAIR_COIN_RANK per titolo), arrivano fino a FAIR_GUESTS forestieri alla locanda e le offerte del giorno del patrono valgono un Favore.
const FAIR_GUESTS=3,FAIR_FAVOR=1,FAIR_COIN_BASE=6,FAIR_COIN_RANK=2;
function festFair(){
  if(!owns('c_fair')||!staffed('church')||S.edicts.quarantine)return null;
  const coins=FAIR_COIN_BASE+FAIR_COIN_RANK*Math.max(1,S.rank|0);
  S.coins+=coins;S.favors=(S.favors|0)+FAIR_FAVOR;S.dio.fairs=(S.dio.fairs|0)+1;
  let n=0;for(let i=0;i<FAIR_GUESTS;i++){const g0=guests.length;spawnGuest();if(guests.length>g0)n++;}
  hooks.toast('Fiera del patrono: i banchi del mercato sul sagrato rendono '+money(coins)+' alla cassa, le offerte '+FAIR_FAVOR+' Favore'+(n?' e arrivano '+n+(n===1?' forestiero':' forestieri')+' alla locanda.':'.'));
  return {coins,favors:FAIR_FAVOR,guests:n};
}
function festAle(){
  if(!owns('c_ale')||!staffed('church'))return;
  S.coins+=FEST_ALE;S.dio.ale=(S.dio.ale|0)+1;
  hooks.toast('La chiesa vende la sua birra alla festa: '+money(FEST_ALE)+' per le casse del paese.');
}
function dioTick(){
  if(!S.dio||typeof S.dio!=='object')S.dio=dio0();
  const D=S.dio;
  // scadenze
  for(const o of D.off.slice()){
    const b=buildings.get(o.ch);
    if(!b||b.state!=='done'||b.workers.length>=b.want){D.off=D.off.filter(x=>x!==o);continue;}
    if(S.t>=o.exp){D.off=D.off.filter(x=>x!==o);D.pNext=Math.max(D.pNext,S.t+DAY);hooks.toast('La Diocesi ritira la proposta: il religioso non ha avuto risposta.');}
  }
  for(const q of D.req.slice())if(S.t>=q.exp){D.req=D.req.filter(x=>x!==q);D.cold=Math.min(3,D.cold+1);hooks.toast('Il messo di '+q.from+' è ripartito senza risposta.');}
  // proposte di sacerdoti e monaci per i posti vuoti
  if(!S.edicts.quarantine&&S.t>=D.pNext&&D.off.length<2){
    const need=dioNeed();
    if(need.length){
      const b=need[0],kind=(b.type==='abbey'||b.type==='cathedral')?'monk':'priest';
      const o={id:++D.seq,ch:b.id,kind,cost:PRIEST_COST,exp:S.t+OFFER_LIFE};D.off.push(o);
      tell('dio1','La Diocesi propone di mandarti '+(kind==='priest'?'un prete istruito':'un monaco istruito')+' (riquadro in alto a sinistra): costa '+money(PRIEST_COST)+' e puoi accettare o rifiutare. Senza prete la chiesa non conta per le case.');
      hooks.toast('La Diocesi propone '+(kind==='priest'?'un prete':'un monaco')+' per '+BT[b.type].name.toLowerCase()+' ('+money(PRIEST_COST)+').');
    }
  }
  bishopTick();
  // messi della diocesi vicina: solo se in paese c'è una chiesa servita (la diocesi ha un referente)
  if(staffed('church')){
    if(!D.rNext)D.rNext=S.t+DAY*(2+Math.random()*2);
    else if(S.t>=D.rNext&&D.req.length<2){
      const q=newRequest();
      D.rNext=S.t+DAY*(5+Math.random()*3)*(1+0.4*Math.min(3,D.cold)); // v100.1: ogni 5-8 giorni, come le famiglie in cerca di casa
      if(q){tell('dio2','Un messo della diocesi vicina chiede aiuto per altri paesi (riquadro in alto a sinistra): chi aiuta guadagna Favore, che si spende in materiali o in progetti dell\'albero sacerdotale. Le richieste sono sempre proporzionate alle forze del tuo paese.');hooks.toast('Un messo di '+q.from+' bussa al paese: '+reqText(q));}
    }
  }
  // Favori dei monaci dell'abbazia: si sommano alla frazione della Curia (`S.favM`, v94)
  {let monks=0;for(const b of buildings.values())if(b.type==='abbey'&&b.state==='done')monks+=b.workers.length;
   if(monks){S.favM+=monks*MONK_FAVOR*(owns('c_scriptorium')?SCRIPT_MULT*(1+WRITE_MONK*writeCover()):1)/DAY;while(S.favM>=1){S.favM-=1;S.favors++;}}}
}
// v108: ogni 12 giorni (due volte l'anno) il vescovo visita il paese se c'è un edificio sacro servito. Giudica tre cose: ogni edificio sacro ha il suo religioso,
// i morti sono sepolti (S.unburied===0) e la Fede è almeno 30. Ogni voto positivo vale 1 Favore (+1 con tutti e tre al titolo 5 o più); con un solo voto la Diocesi si raffredda.
function bishopVerdict(){
  const sac=[...buildings.values()].filter(b=>SAC[b.type]&&b.state==='done');
  const served=sac.length>0&&sac.every(b=>b.workers.length>=1);
  const buried=S.unburied===0,devout=S.faith>=30;
  const score=(served?1:0)+(buried?1:0)+(devout?1:0);
  return {served,buried,devout,score};
}
function bishopVisit(){
  const D=S.dio,v=bishopVerdict(),bonus=(v.score===3&&S.story&&S.rank>=5)?1:0,fav=v.score+bonus;
  D.bVisits++;D.bLast={score:v.score,fav,served:v.served,buried:v.buried,devout:v.devout,t:S.t};
  S.favors=(S.favors|0)+fav;D.bFav+=fav;
  const bad=[];if(!v.served)bad.push('un edificio sacro è senza religioso');if(!v.buried)bad.push('ci sono morti non sepolti');if(!v.devout)bad.push('la fede del popolo è tiepida');
  if(v.score<=1)D.cold=Math.min(3,D.cold+1);else if(v.score===3)D.cold=0;
  hooks.toast(fav?('Il vescovo visita il paese e porta '+fav+(fav===1?' Favore':' Favori')+(bad.length?' (ma nota che '+bad.join(' e ')+')':'.')):'Il vescovo visita il paese e riparte scontento: '+bad.join(', ')+'.',!fav);
  tell('dio3','Due volte l\'anno il vescovo visita il paese: premia con Favori i religiosi presenti, i morti sepolti e la fede del popolo. Se trova trascuratezza la Diocesi si raffredda e i messi vengono più di rado.');
  return {fav,...v};
}
function bishopTick(){
  const D=S.dio;
  if(!S.story||!staffed('church')){D.bNext=0;return;}
  if(!D.bNext){D.bNext=S.t+BISHOP_FIRST;return;}
  if(S.t>=D.bNext){D.bNext=S.t+BISHOP_EVERY;bishopVisit();}
}
function acceptOffer(id){
  const D=S.dio,o=D.off.find(x=>x.id===id);if(!o)return {ok:false,msg:'La proposta è scaduta.'};
  const b=buildings.get(o.ch);if(!b||b.state!=='done'){D.off=D.off.filter(x=>x!==o);return {ok:false,msg:'L\'edificio non c\'è più.'};}
  if(S.coins<o.cost)return {ok:false,msg:'Servono '+money(o.cost)+' per il viaggio e l\'offerta alla Diocesi (ne hai '+money(S.coins)+').'};
  let pk=null,pd=1e9;
  for(const h of buildings.values())if(h.type==='house'&&h.state==='done'&&roomFor(h)){const d=cellDist(h.cell,b.cell);if(d<pd){pd=d;pk=h;}}
  if(!pk)return {ok:false,msg:'Nessuna casa ha un posto libero per ospitare il religioso: costruisci o amplia le case.'};
  S.coins-=o.cost;S.fin.hired=(S.fin.hired|0)+o.cost;D.off=D.off.filter(x=>x!==o);D.priests++;
  const v=arriveNewcomer(pk,true);
  makeCleric(v,o.kind,'Mandato dalla Diocesi come '+(o.kind==='priest'?'prete':'monaco')+': sa leggere e scrivere.');
  v.hired=true;
  if(b.workers.length<b.want){setJob(v,b);b.workers.push(v.id);skSet(v,b.type,100);}
  return {ok:true,v,msg:'La Diocesi manda '+v.name+': arriverà a piedi e prenderà servizio.'};
}
function refuseOffer(id){
  const D=S.dio,o=D.off.find(x=>x.id===id);if(!o)return {ok:false,msg:'La proposta è scaduta.'};
  D.off=D.off.filter(x=>x!==o);D.pNext=S.t+DAY*2;D.refused++;
  return {ok:true,msg:'Hai rifiutato: la Diocesi riproverà tra un paio di giorni.'};
}
function acceptRequest(id){
  const D=S.dio,q=D.req.find(x=>x.id===id);if(!q)return {ok:false,msg:'Il messo è già ripartito.'};
  if(reqHave(q.k)<q.qty)return {ok:false,msg:'Non basta: servono '+q.qty+' di '+(TGN[q.k]||q.k)+' (parte del materiale è destinata ai cantieri).'};
  S.stock[q.k]-=q.qty;D.req=D.req.filter(x=>x!==q);S.favors=(S.favors|0)+q.fav;D.helped++;D.cold=0;
  return {ok:true,msg:'Aiuti la diocesi di '+q.from+': guadagni '+q.fav+(q.fav===1?' Favore.':' Favori.')};
}
function refuseRequest(id){
  const D=S.dio,q=D.req.find(x=>x.id===id);if(!q)return {ok:false,msg:'Il messo è già ripartito.'};
  D.req=D.req.filter(x=>x!==q);D.cold=Math.min(3,D.cold+1);
  return {ok:true,msg:'Il messo riparte a mani vuote: la Diocesi se ne ricorderà e verrà più di rado.'};
}
function favorExchange(k){
  const D=S.dio,n=FAVOR_SHOP[k];if(!n)return {ok:false,msg:'Merce sconosciuta.'};
  if((S.favors|0)<1)return {ok:false,msg:'Serve almeno 1 Favore.'};
  const room=stockRoom(k);if(room<1)return {ok:false,msg:'Non c\'è spazio in magazzino per '+TGN[k]+'.'};
  const add=Math.min(n,room);S.stock[k]+=add;S.favors=(S.favors|0)-1;D.spent++;
  return {ok:true,msg:'La Diocesi ti dà '+add+' di '+TGN[k]+' in cambio di 1 Favore.'};
}

function tick1(){
  updClock();
  taxDayTick();
  if(acc.attr>=3){acc.attr=0;computeAttr();}
  for(let i=0;i<N*N;i++)if(sap[i]&&S.season!==3){sapT[i]+=soilF(fert[i]);if(sapT[i]>=SAPLING_T){sap[i]=0;tree[i]=1;hooks.trees();hooks.saps();}}
  lifeTick();
  diseaseTick();
  dutyPass();
  festTick();
  rebalanceJobs();
  assignJobs();
  enrolPass();
  for(const b of buildings.values())if(b.type==='school'||PORTICO_CAP[b.type])b.pupils=0;
  for(const v of villagers)if(v.sch&&(v.state==='learn'||v.state==='toSchool')){const sb=buildings.get(v.sch);if(sb)sb.pupils=(sb.pupils|0)+1;}
  reconcileStock();
  for(const r of ['wood','stone','iron'])S.wh[r]=Math.max(0,Math.min(S.wh[r],S.stock[r],capSec(r)));
  let capD=0,capP=0,pend=0,hungry=0,nh=0;
  for(const b of buildings.values()){
    if(b.type==='house'){
      if(b.state==='done'){capD+=capOf(b);houseTick(b);nh++;if(b.hungry>=30)hungry++;}else{capP+=3;pend++;}
    }
    if(b.type==='farm'&&b.state==='done'&&b.owner){
      const h=buildings.get(b.owner);
      if(h)farmStaff(b,h); // v188: squadra per stagione (famiglia + braccianti), d'inverno nessuno
    }
    if(b.type==='sheepfold'&&b.state==='done'&&b.owner){
      const h=buildings.get(b.owner);
      if(h){let cur=0;for(const id of h.members){const v=vmap.get(id);if(v&&v.job===b.id)cur++;}
        if(cur<1){const m=freeMember(h);if(m)setJob(m,b);}}
    }
  }
  for(const b of buildings.values())if(b.type==='store'&&b.center&&b.state==='done'){
    const st=nh>=12?2:nh>=5?1:0;if(st!==b.stage){b.stage=st;hooks.upgraded(b);}
  }
  if(capD+capP<villagers.length+3&&pend<2){if(!(hash(S.t|0,41)<0.6&&trySpawnDense()))trySpawnHouse();if(S.rank>=4&&S.t>=(S.mergeT||0)){S.mergeT=S.t+DAY*0.5;mergeTick();}}
  marketTick();
  if(countDone('inn')&&Math.random()<0.06*(owns('c_pilgrim')&&staffed('abbey')?1.5:1))spawnGuest(); // v99: foresteria dei pellegrini
  tradeTick();
  regnoTick();healTick();
  acc.farm+=1;if(acc.farm>=5){acc.farm=0;farmTick();sheepTick();tentTick();seasonStaff();}
  S.grow+=TK;
  let openSlots=0;for(const b of buildings.values())if(b.state==='done'&&!b.sur&&!CLERIC_BLD[b.type])openSlots+=b.want-b.workers.length; // v93: i posti del clero li manda la Diocesi, non attirano immigrati
  attractTick(capD);
  petitionTick();
  dioTick();
  if(!S.edicts.noImmig&&!S.edicts.quarantine&&villagers.length<capD+S.att.bonus&&hungry*2<=nh&&S.grow>=(openSlots>0?9:16)){
    let pk=null,ps=-1e9;
    // chi arriva preferisce le case vicine ai posti di lavoro liberi e ai servizi
    const openB=[...buildings.values()].filter(x=>x.state==='done'&&BT[x.type].slots>0&&!x.sur&&x.workers.length<x.want);
    const imm=b=>{let d=80;for(const o of openB){const q=cellDist(b.cell,o.cell);if(q<d)d=q;}return -d*0.04+(b.flags.water?0.8:0)+(b.level>=2&&b.flags.church?0.6:0);};
    for(const b of buildings.values())if(b.type==='house'&&b.state==='done'&&roomFor(b)&&b.attr>-4.5){
      const sc=b.attr+(capOf(b)-b.members.length)*0.3+lone(b)+b.well*0.01+imm(b);if(sc>ps){ps=sc;pk=b;}
    }
    // case piene: chi arriva per attrattiva si adatta come ospite in una casa già occupata solo con l'editto di ospitalità (+1)
    if(!pk&&villagers.length>=capD)for(const b of buildings.values())if(b.type==='house'&&b.state==='done'&&b.members.length<capMax(b)&&b.attr>-4.5){
      const sc=b.attr+(capOf(b)-b.members.length)*0.3+lone(b)+b.well*0.01+imm(b);if(sc>ps){ps=sc;pk=b;}
    }
    if(pk){S.grow=0;arriveNewcomer(pk);}
    else tell('noisy','Nessuno vuole trasferirsi nelle case più rumorose: costruisci pozzi, mercati o chiese per rendere le zone più attraenti.');
  }
}
// Ogni mezzo secondo: i livelli dei sentieri scaduti scendono di uno (e ripartono con la durata del livello inferiore). Le strade tracciate dal giocatore si consumano molto lentamente e, esaurite, tornano sentiero di livello 4.
function decay(){
  let any=false;const now=S.t;
  for(let i=0;i<N*N;i++){
    if(road[i]){const nw=wear[i]-0.0015*(1-SLAB_WEAR*slabCover());wear[i]=nw;if(nw<ROADT){road[i]=0;wear[i]=0;plev[i]=MAXP;phit[i]=0;pexp[i]=now+DUR[MAXP];any=true;}continue;}
    const L=plev[i];
    if(L>0&&now>=pexp[i]){const nl=L-1;plev[i]=nl;phit[i]=0;pexp[i]=nl>0?now+DUR[nl]:0;any=true;}
  }
  if(any)hooks.ground();
  maintTick();drinkTick();shoeTick();candleTick();soapTick();bathTick();wallTick();castleTick();tourneyTick();guildTick();basketTick();iceTick();netTick();nailTick();furTick();writeTick();fruitTick();potTick();glassTick();tileTick();horseTick();
}
function step(dt){
  S.t+=dt;countBuilders();
  const bc={},bm={};for(const v of villagers)if(v.state==='build'){bc[v.target]=(bc[v.target]||0)+1;const jb=v.job&&buildings.get(v.job);if(jb&&jb.type==='mason')bm[v.target]=1;}
  for(const b of buildings.values()){
    if(!isSite(b))continue;const t=b.work?{time:b.work.time}:BT[b.type];
    const nb=bc[b.id]||0;
    // v32: i muratori (addetti della bottega del muratore) costruiscono il 60% più in fretta
    if(nb>0){
      const lim=siteCap(b);
      if(b.prog<lim)b.prog=Math.min(lim,b.prog+dt/t.time*[0,1,1.7,2.2][Math.min(3,nb)]*(bm[b.id]?1.6:1)*(guildOn()?1+GUILD_FAST:1));
      if(b.work){const st=Math.floor(b.prog*4);if(st!==b.work.st){b.work.st=st;hooks.regarden(b);}}
      if(b.prog>=1&&siteReady(b)){if(b.work)workDone(b);else finish(b);}
    }
  }
  for(const v of villagers)updV(v,dt);
  for(const g of guests.slice())updG(g,dt);
  milTick(dt);
  acc.a05+=dt;if(acc.a05>=0.5){acc.a05-=0.5;decay();}
  acc.a1+=dt;if(acc.a1>=1){acc.a1-=1;acc.attr+=1;tick1();}
}
const RESNAME={wood:'il legno',stone:'la pietra',planks:'le assi',bricks:'i mattoni',lime:'la calce'};
function roleText(v){
  if(v.ill&&(v.state==='sleep'||v.state==='eat'||v.state==='wait'||v.state==='idle'))return 'Malato ('+DIS[v.ill.k].n.toLowerCase()+'): a letto';
  switch(v.state){
    case 'war':return 'Combatte contro i nemici';
    case 'away':return 'In missione: aiuta un paese vicino';
    case 'sleep':return 'Riposa a casa';
    case 'eat':return 'Mangia a casa';
    case 'toHomeLife':return v.newc?'Sta arrivando in paese, in cerca di casa e lavoro':v.ill?'Torna a casa, malato':v.next==='eat'?'Torna a casa per il pasto':'Torna a casa';
    case 'toWell':case 'draw':return "Prende l'acqua al pozzo";
    case 'toPlaza':case 'chat':return 'Si ferma a chiacchierare in piazza';
    case 'toChurch':case 'pray':return 'Prega in chiesa';
    case 'toFest':case 'fest':return 'Alla festa di paese';
    case 'toHelp':case 'helpTend':return "Aiuta un'altra famiglia";
    case 'toRepair':case 'repair':return 'Ripara un edificio con gli attrezzi';
    case 'toRetting':return v.cargo&&v.cargo.k==='vine'?"Porta l'uva alla cantina":v.cargo&&v.cargo.k==='dye'?'Porta le piante tintorie alla tintoria':'Porta gli steli al maceratoio';
    case 'toCollect':case 'toStoreC':return 'Porta i materiali al magazzino';
    case 'toLoot':return 'Va a recuperare il bottino lasciato dai briganti';
    case 'toLootBack':return 'Riporta al magazzino il bottino recuperato';
    case 'toStore':return v.task?'Va al magazzino a prendere '+RESNAME[v.task.res]+(v.task.n>1?' (col carretto, '+v.task.n+' pezzi)':' (a mano, 1 pezzo)')+(v.task.own?' per il suo cantiere':' per un cantiere'):'Va al magazzino a prendere i materiali';
    case 'toSite':return v.task?'Porta '+RESNAME[v.task.res]+(v.task.n>1?' ('+v.task.n+' pezzi, col carretto)':' (1 pezzo, a mano)')+(v.task.own?' al suo cantiere':' al cantiere'):'Porta i materiali al cantiere';
    case 'toBuild':return 'Va al cantiere';
    case 'build':{const tb=buildings.get(v.target);return tb&&isSite(tb)&&siteIdle(tb)?'Aspetta i materiali al cantiere':'Costruisce';}
    case 'toStall':case 'keep':return 'Mercante al banco';
    case 'toMarket':return v.cargo&&v.cargo.pay?'Compra al banco del mercato':'Baratta al mercato';
    case 'toHomeT':return v.cargo?(v.cargo.pay?'Torna con gli acquisti':'Torna col baratto'):'Torna dal mercato';
    case 'toErr':case 'doErr':case 'toHomeErr':{const k=v.err&&v.err.kind;
      return k==='msell'?('Vende '+(GN[v.err.g]||'merce')+' alla merceria'):k==='merc'?('Compra '+(GN[v.err.g]||'merce')+' alla merceria'):k==='wool'?'Ritira la lana all\'ovile':k==='cloth'?'Compra tessuto dal tessitore':k==='berry'?(v.state==='toErr'?'Va nel bosco a raccogliere le bacche':v.state==='toHomeErr'?'Porta le bacche a casa':'Raccoglie le bacche'):k==='fish'?'Pesca':k==='hunt'?'Va a caccia':k==='iron'?'Ritira il ferro al magazzino':k==='flour'?'Ritira la farina al mulino':v.state==='toErr'?'Va nel bosco a raccogliere la legna':v.state==='toHomeErr'?'Porta la legna a casa':'Raccoglie legna da ardere';}
    case 'toPlant':case 'plant':return 'Pianta alberi';
    case 'toTax':return 'Va a riscuotere le tasse';
    case 'tax':return 'Riscuote le tasse in una casa';
    case 'toTaxDep':return "Porta le tasse all'ufficio";
    case 'toMill':case 'mill':return 'Macina il grano';
    case 'toShore':{const jb=v.job&&buildings.get(v.job);return jb&&jb.type==='hunter'?'Va a caccia nel bosco':'Va a pescare sulla riva';}
    case 'shop':if(!v.inside){const fb=v.job&&buildings.get(v.job);if(fb&&fb.type==='fisher')return 'Pesca sulla riva';}
    case 'toShop':{const jb=v.job&&buildings.get(v.job);return jb&&TRADENAME[jb.type]?TRADENAME[jb.type][0].toUpperCase()+TRADENAME[jb.type].slice(1)+' al lavoro':'Al lavoro in bottega';}
    case 'toDeliver':{const mh=v.cargo&&buildings.get(v.cargo.h);return mh&&mh.type==='mercery'?'Porta la merce alla merceria':'Porta la merce alle famiglie';}
    case 'toHut':return 'Va a prendere il pescato e la caccia con la cariola';
    case 'toMSell':return 'Porta il cibo in eccedenza alla merceria';
    case 'toSupS':return 'Va al magazzino a prendere la materia prima per la bottega';
    case 'toSupW':return 'Porta la materia prima alla bottega';
    case 'toStockG':{const sb=v.cargo&&buildings.get(v.cargo.s);return sb&&sb.type==='granary'?'Porta le scorte al granaio':'Porta le scorte al magazzino';}
    case 'toGranary':return 'Porta il grano al granaio';
    case 'toGraze':case 'graze':return 'Porta le pecore al pascolo';
    case 'toSupply':return 'Compra cibo per la locanda';
    case 'toInnSup':return 'Porta il cibo alla locanda';
    case 'toStoreSleep':return 'Cerca un riparo per la notte';
    case 'toSchool':case 'learn':return 'A scuola';
    case 'toCenterT':case 'toWhT':return 'Porta i materiali dal centro al magazzino';
  }
  if(v.child)return v.age<6?'Gioca in giardino':'Gioca';
  const b=v.job&&buildings.get(v.job);
  if(b){const R={granary:'Granaiolo',school:'Maestro',inn:'Oste',sheepfold:'Pastore',wood:'Taglialegna',quarry:'Cavatore',mine:'Minatore',forester:'Guardaboschi',mill:'Mugnaio',farm:'Contadino',store:'Magazziniere',infirmary:'Erborista',carpenter:'Falegname',mason:'Muratore',smithy:'Fabbro',bakery:'Panettiere',weaver:'Tessitore',tailor:'Sarto',fisher:'Pescatore',hunter:'Cacciatore',tavern:'Taverniere',hall:'Musicante',mercery:'Merciaio',retting:'Maceratore',ropewalk:'Cordaio',dyehouse:'Tintore',charcoal:'Carbonaio',smelter:'Fonditore',claypit:'Argillaio',brickworks:'Fornaciaio',limekiln:'Calcinaio',saltworks:'Salinaro',tannery:'Conciatore',hammer:'Magliatore',blastfurnace:'Fonditore',spinnery:'Filatore',stable:'Maniscalco',glassworks:'Vetraio',potter:'Vasaio',fullery:'Follatore',soapery:'Saponaio',distillery:'Distillatore',cheesecave:'Stagionatore',creamery:'Burraio',jamhouse:'Confettiere',orchard:'Frutticoltore',farrier:'Maniscalco',guildhall:'Capomastro',tilt:'Maestro d’armi',poststation:'Corriere',walls:'Muratore di mura',bathhouse:'Bagnino',bridgewright:'Ponteggiatore',gatesmith:'Ferraio di cancelli',plasterer:'Intonacatore',gravecarver:'Lapicida',palisader:'Palificatore',beammaker:'Travatore',mortarworks:'Impastatore',paver:'Lastricatore',aqueduct:'Fontaniere',weir:'Guardachiuse',noria:'Norista',icehouse:'Ghiacciaiolo',netmaker:'Reteiaio',pastry:'Pasticcere',stonecarver:'Scalpellino',stainedglass:'Vetrario',tapestry:'Arazziere',nailery:'Chiodaio',clockmaker:'Orologiaio',illuminator:'Miniatore',furrier:'Pellicciaio',saddlery:'Sellaio',basketmaker:'Cestaio',bellfoundry:'Campanaro',mint:'Monetiere',tilemaker:'Tegolaio',alumworks:'Allumaio',herbalist:'Erborista',dovecote:'Colombaio',fishpond:'Piscicoltore',windmill:'Mugnaio del vento',oilpress:'Frantoiano',papermill:'Cartaio',parchmenter:'Pergamenaio',apiary:'Apicoltore',chandler:'Ceraiolo',shipyard:'Calafato',armory:'Armaiolo',bowyer:'Arcaio',sawmill:'Segantino',cooper:'Bottaio',wheelwright:'Carradore',cobbler:'Calzolaio',butcher:'Macellaio',smokehouse:'Affumicatore',dairy:'Casaro',brewery:'Birraio',winery:'Vinaio',barracks:'Guerriero',surgeon:'Cerusico',taxoffice:'Esattore',chapel:'Prete',church:'Prete',parish:'Prete',abbey:'Monaco',cathedral:'Prete'};if(R[b.type])return R[b.type]+(b.type==='barracks'&&milRank(v)>0?' ('+MIL_NAMES[milRank(v)]+')':'')+(v.loan?' (in prestito)':'');}
  if(v.cleric&&!b)return (v.cleric==='monk'?'Monaco':'Prete')+' in attesa di un edificio sacro';
  if(v.loan)return 'Senza posto: troppa merce ('+TRADENAME[v.loan]+')';
  const h=v.home&&buildings.get(v.home);
  if(h){if(h.tailor)return 'Sarto';if(h.weave)return 'Tessitore';if(h.bake)return 'Panettiere';if(h.craft)return 'Artigiano';return h.dens?'Fa la spesa e le faccende di casa':h.crop==='veg'?"Cura l'orto":h.crop==='eggs'?'Alleva galline':h.crop==='wood'?'Raccoglie legna da ardere':'Alleva maiali e pecore';}
  return 'In cerca di una casa';
}
// v197: censimento degli edifici del borgo (sola lettura): per ogni tipo quanti sono finiti e quanti in cantiere; le case a parte, per livello.
// «Edificio» = ogni voce di BT presente nella mappa degli edifici (comprese le dipendenze delle famiglie: banchi, fattorie, ovili).
function census(){
  const byType={},houses={done:0,site:0,byLevel:[0,0,0,0,0,0]};let done=0,site=0;
  for(const b of buildings.values()){
    if(!BT[b.type])continue;
    const fin=b.state==='done';
    if(fin)done++;else site++;
    if(b.type==='house'){if(fin){houses.done++;houses.byLevel[Math.max(0,Math.min(5,(b.level|0)))]++;}else houses.site++;continue;}
    const o=byType[b.type]||(byType[b.type]={type:b.type,name:BT[b.type].name,done:0,site:0,ids:[]});
    if(fin)o.done++;else o.site++;
    o.ids.push(b.id);
  }
  return {total:done+site,done,site,houses,byType};
}
function stats(){
  let houses=0,sites=0,slots=0,cap=0,food=0,farms=0,stalls=0,hungry=0,asum=0,amax=-99,herds=0,crafters=0,bakers=0,fishers=0,hunters=0,tools=0,weavers=0,tailors=0,clothes=0,wsum=0,fire=0,fireNeed=0;const built={},levels=[0,0,0,0,0,0];
  for(const b of buildings.values()){
    if(b.state==='done'){
      built[b.type]=(built[b.type]||0)+1;if(SAC[b.type])built.sacred=(built.sacred||0)+1;
      if(b.type==='house'){houses++;cap+=capOf(b);levels[b.level]++;if(b.hungry>=30)hungry++;asum+=b.attr;if(b.attr>amax)amax=b.attr;wsum+=b.well;fire+=b.goods.firewood;fireNeed+=fuelNeed();
        if(b.crop==='herd')herds++;if(b.craft)crafters++;if(b.bake)bakers++;if(b.side==='fish')fishers++;if(b.side==='hunt')hunters++;tools+=b.goods.tools;if(b.weave)weavers++;if(b.tailor)tailors++;clothes+=b.goods.clothes;}
      else if(b.type==='sheepfold'){slots+=1;}
      else if(b.type==='farm'){farms++;slots+=farmCrew(b);}
      else if(b.type==='stall'){if(b.open)stalls++;}
      else slots+=b.sur?0:b.want;
    }else sites++;
  }
  let masters=0,skSum=0,skN=0;for(const v of villagers){const l=jobSkill(v);if(v.job){skN++;skSum+=l;if(l>=SKMAX)masters++;}}
  let far=0,cdSum=0,cdN=0;for(const v of villagers){const cd=commuteOf(v);if(cd>0){cdN++;cdSum+=cd;if(cd>COMMUTE_OK)far++;}}
  let kids=0,schooled=0,sick=0,plagueN=0,pupils=0;for(const v of villagers){if(v.child)kids++;if(v.schooled)schooled++;if(v.ill){sick++;if(v.ill.k==='plague')plagueN++;}if(v.state==='learn')pupils++;}
  let roads=0,saps=0;const dc=[0,0,0,0,0,0,0];for(let i=0;i<N*N;i++){roads+=road[i];dc[dist[i]]++;saps+=sap[i];}
  for(let k=0;k<7;k++)dc[k]=Math.round(dc[k]/9);roads=Math.round(roads/SC);
  let jobs=0;for(const v of villagers)if(v.job)jobs++;
  // v149: chi sta lavorando davvero adesso (ha un posto e non sta dormendo, mangiando, curandosi o andando al lavoro) e l'elenco dei posti per mestiere
  let working=0;const act={};for(const v of villagers)if(v.job&&!v.ill&&!REST_ST.has(v.state)){working++;act[v.job]=(act[v.job]||0)+1;}
  const jobList=[];{const by={};for(const b of buildings.values()){if(b.state!=='done'||!BT[b.type]||BT[b.type].slots<1||b.sur)continue;const o=by[b.type]||(by[b.type]={type:b.type,name:BT[b.type].name,n:0,want:0,workers:0,active:0});o.n++;o.want+=b.want||0;o.workers+=b.workers.length;o.active+=act[b.id]||0;}
    for(const k in by)if(by[k].want>0||by[k].workers>0)jobList.push(by[k]);jobList.sort((a,b)=>b.want-a.want||a.name.localeCompare(b.name));}
  food=Math.floor((S.stock.bread||0)+(S.stock.fish||0)+(S.stock.meat||0)+(S.stock.game||0)+(S.stock.cured||0)+(S.stock.cheese||0)); // v53: viveri pronti nei Granai (il grano e la farina hanno il loro contatore)
  return {pop:villagers.length,jobs,slots,working,jobList,masters,avgSkill:skN?skSum/skN:0,far,avgCommute:cdN?cdSum/cdN:0,commuters:cdN,houses,cap:cap+S.att.bonus,capHouses:cap,capBonus:S.att.bonus,att:S.att,sites,roads,dc,built,levels,food,farms,stalls,hungry,barters:S.barters,marketSales:S.mktSales|0,marketCash:S.mktCash|0,helps:S.helps,stock:S.stock,extra:extraTotal(),capRes:capTotal(),capStone:capRes('stone'),capGrain:capGrain(),capFlour:capFlour(),
    avgAttr:houses?asum/houses:0,maxAttr:houses?amax:0,day:S.day,ph:S.ph,f:S.f,herds,crafters,bakers,fishers,hunters,tools,saps,weavers,tailors,clothes,season:S.season,year:S.year,visits:S.visits,settled:S.settled,guests:guests.length,children:kids,schooled,births:S.births,deaths:S.deaths,buried:S.buried,
    sick,plagueN,plague:S.plague.on,avgWell:houses?wsum/houses:0,avgJoy:villagers.length?villagers.reduce((a,v)=>a+v.joy,0)/villagers.length:0,unhappy:villagers.filter(v=>v.joy<35).length,left:S.left,fire,fireNeed,inherits:S.inherits,cured:S.cured,moves:S.moves,deathsBy:S.deathsBy,pupils,coins:S.coins,routesOpen:S.routes.filter(r=>r.open).length};
}
// ---- v40: salvataggio e caricamento della partita ----
// exportState() restituisce un oggetto pronto per JSON.stringify (da serializzare subito: contiene riferimenti allo stato vivo).
// importState(d) ricostruisce la partita: valida e decodifica tutto PRIMA di toccare lo stato, così un salvataggio rovinato non rovina la partita in corso.
// Compatibilità: SAVE_FMT cambia solo se il formato diventa illeggibile dalle versioni precedenti; i campi nuovi si aggiungono con un valore di riserva in importState.
const SAVE_FMT=1;
const SAVE_GRIDS={tree,rock,ore,water,sap,road,dist,occ,field,door,cen,gate,wear,sapT,plev,phit,pexp};
// v63: suolo e falde si salvano a parte e sono facoltativi: un salvataggio precedente non li ha e li ricostruisce dal seme
const SOIL_GRIDS={aq,aqK,prot};
function b64enc(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s);}
function b64dec(str){const s=atob(str),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}
// griglie: compressione a run (lunghezza,byte) sui byte grezzi, poi base64
function packGrid(a){const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),out=[];let i=0;while(i<u.length){const v=u[i];let r=1;while(r<255&&i+r<u.length&&u[i+r]===v)r++;out.push(r,v);i+=r;}return b64enc(Uint8Array.from(out));}
function unpackGrid(a,str){const p=b64dec(str),u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let o=0;for(let i=0;i+1<p.length;i+=2){const r=p[i];if(r===0||o+r>u.length)throw new Error('griglia rovinata');u.fill(p[i+1],o,o+r);o+=r;}if(o!==u.length)throw new Error('griglia rovinata');}
function exportState(){
  const grids={};for(const k in SAVE_GRIDS)grids[k]=packGrid(SAVE_GRIDS[k]);for(const k in SOIL_GRIDS)grids[k]=packGrid(SOIL_GRIDS[k]);
  return {fmt:SAVE_FMT,n:N,seed,nextId,S,acc,told,gated:[...gatedSet],reg:[...reg.entries()],resv:[...resv.entries()],plantResv:[...plantResv],guests,buildings:[...buildings.values()],villagers,grids};
}
function importState(d){
  const bad=m=>{throw new Error('Salvataggio non valido: '+m);};
  if(!d||typeof d!=='object')bad('dati assenti');
  if((d.n||192)!==N)bad('è di una mappa di altre dimensioni ('+((d.n||192)/SC)+'×'+((d.n||192)/SC)+' tile contro '+MT+'×'+MT+'): dalla v77 la mappa è più grande e i vecchi salvataggi non si possono caricare');
  if(d.fmt!==SAVE_FMT)bad(d.fmt>SAVE_FMT?'creato da una versione più recente del gioco':'formato sconosciuto');
  for(const k of ['buildings','villagers','guests','gated','reg','resv','plantResv'])if(!Array.isArray(d[k]))bad('manca '+k);
  if(!d.S||typeof d.S!=='object'||!d.acc||!d.told||!d.grids||typeof d.grids!=='object')bad('struttura incompleta');
  if(!Number.isFinite(d.seed)||!Number.isFinite(d.nextId))bad('numeri non validi');
  const tmp={};
  for(const k in SAVE_GRIDS){if(typeof d.grids[k]!=='string')bad('manca la griglia '+k);tmp[k]=new SAVE_GRIDS[k].constructor(N*N);try{unpackGrid(tmp[k],d.grids[k]);}catch(e){bad('griglia '+k+' rovinata');}}
  const sg={};for(const k in SOIL_GRIDS)if(typeof d.grids[k]==='string'){sg[k]=new Uint8Array(N*N);try{unpackGrid(sg[k],d.grids[k]);}catch(e){sg[k]=null;}}
  const cp=x=>JSON.parse(JSON.stringify(x));
  const bl=cp(d.buildings),vl=cp(d.villagers),gl=cp(d.guests),Sx=cp(d.S),ac=cp(d.acc),tl=cp(d.told),ga=cp(d.gated),rg=cp(d.reg),rv=cp(d.resv),pr=cp(d.plantResv);
  const ids=new Set();
  for(const b of bl){if(!b||!Number.isInteger(b.id)||!BT[b.type]||!Number.isFinite(b.x)||!Number.isFinite(b.y)||ids.has(b.id))bad('edificio non valido');ids.add(b.id);}
  for(const v of vl){if(!v||!Number.isInteger(v.id)||!Number.isFinite(v.x)||!Number.isFinite(v.z)||ids.has(v.id))bad('abitante non valido');ids.add(v.id);}
  // v74: la selvaggina è un cibo a sé. Nei salvataggi vecchi la caccia dava carne: la carne dei cacciatori diventa selvaggina, le case ricevono la voce nuova
  for(const b of bl){
    // v97: le bacche sono un cibo a sé: le case dei salvataggi precedenti ricevono la voce nuova
    if(b.goods&&typeof b.goods==='object'&&!Number.isFinite(b.goods.berries))b.goods.berries=0;
    if(b.ate&&typeof b.ate==='object'&&!Number.isFinite(b.ate.berries))b.ate.berries=-999;
    if(b.goods&&typeof b.goods==='object'&&!Number.isFinite(b.goods.game)){b.goods.game=0;if(b.type==='house'&&b.side==='hunt'&&b.crop!=='herd'){b.goods.game=b.goods.meat|0;b.goods.meat=0;}}
    if(b.ate&&typeof b.ate==='object'&&!Number.isFinite(b.ate.game))b.ate.game=-999;
    if(b.out&&typeof b.out==='object'&&!Number.isFinite(b.out.game)){b.out.game=0;if(b.type==='hunter'){b.out.game=b.out.meat|0;b.out.meat=0;}}
  }
  // v60.1: i salvataggi precedenti alla v59 non hanno i bisogni dell'abitante (n, nv, nc): si danno valori di riserva, altrimenti il gioco si ferma a ogni passo
  for(const v of vl){
    if(!v.n||typeof v.n!=='object')v.n={};
    for(const [k,lo,sp] of [['water',55,45],['food',55,45],['rest',60,40],['church',50,50],['social',50,50]])if(!Number.isFinite(v.n[k]))v.n[k]=lo+Math.random()*sp;
    if(!Number.isFinite(v.nv))v.nv=0.85+Math.random()*0.3;
    if(v.nc===undefined)v.nc=null;
  }
  for(const g of gl){if(!g||!Number.isInteger(g.id)||!Number.isFinite(g.x)||!Number.isFinite(g.z)||ids.has(g.id))bad('viandante non valido');ids.add(g.id);}
  for(const i of ids)if(i>=d.nextId)bad('numerazione incoerente');
  if(typeof Sx.stock!=='object'||!Sx.stock||!Number.isFinite(Sx.t))bad('stato del borgo incompleto');
  // --- da qui lo stato cambia: la grafica viene svuotata e poi ricostruita dagli hook
  for(const b of buildings.values())hooks.removed(b);
  for(const v of villagers)hooks.gone(v);
  for(const g of guests)hooks.gone(g);
  for(const k in SAVE_GRIDS)SAVE_GRIDS[k].set(tmp[k]);
  seed=d.seed;for(let i=0;i<N*N;i++){const x=i%N,y=(i/N)|0;jit[i]=hash(x,y+500)*0.15;}genUnder();bT.fill(-1e9);
  if(sg.prot)prot.set(sg.prot);else prot.fill(0);   // v85: i salvataggi precedenti non hanno il bosco protetto
  if(sg.aq&&sg.aqK){aq.set(sg.aq);aqK.set(sg.aqK);}
  else{const R2=mulberry((Math.imul(d.seed|0,2246822519)^0x9e3779b9)>>>0);genAquifers(R2);aqK.set(aq);} // salvataggio precedente alla v76: le falde si ricreano dal seme (la fertilità si ricava da sola, v69); le falde sono tutte note e i pozzi già costruiti restano dove sono
  for(const k of Object.keys(S))delete S[k];
  Object.assign(S,Sx);lastStep.fill(S.t||0);castleDirty=true;inCastle.fill(0);
  S.extra=(S.extra&&typeof S.extra==='object')?S.extra:{};S.edicts=Object.assign(EDICT0(),S.edicts);S.stock=Object.assign({wood:0,stone:0,iron:0,grain:0,flour:0,planks:0,tools:0,cloth:0,clothes:0,bread:0,fish:0,meat:0,game:0,rope:0,charcoal:0,bars:0,weapons:0,clay:0,bricks:0,lime:0,salt:0,cured:0,cheese:0,beer:0,wine:0,hides:0,leather:0,shoes:0,barrels:0,carts:0,pitch:0,boats:0,barges:0,wax:0,candles:0,honey:0,mead:0,potash:0,tallow:0,soap:0,pots:0,glass:0,horses:0,paper:0,parchment:0,oil:0,manure:0,spirits:0,alum:0,tiles:0,bells:0,hshoes:0,armor:0,grilles:0,plaster:0,altars:0,stakes:0,beams:0,mortar:0,slabs:0,pipes:0,ice:0,nets:0,sweets:0,carvings:0,stained:0,tapestries:0,nails:0,fruit:0,preserves:0,butter:0,aged:0,baskets:0,saddles:0,furs:0,codices:0,clock:0},S.stock);
  for(const k of ['wh','xf','inflight'])S[k]=Object.assign({wood:0,stone:0,iron:0},S[k]);
  S.mktSales=S.mktSales|0;S.mktCash=S.mktCash|0;  S.coins=Number.isFinite(S.coins)?S.coins:COINS0;S.fin=Object.assign(mkFin(),S.fin);if(!TAX_RATES[S.taxRate])S.taxRate='normal';if(!S.ledger||!Array.isArray(S.ledger.rows))S.ledger={snap:null,rows:[]};S.taxDay=Number.isFinite(S.taxDay)?S.taxDay:-1;{const rt=Array.isArray(S.routes)?S.routes:[];S.routes=mkRoutes().map(r=>Object.assign(r,rt.find(x=>x&&x.id===r.id)||{}));}S.tradeOpt=Object.assign({sell:true,buy:true},S.tradeOpt);S.tradeSet=cleanTradeSet(S.tradeSet);S.tlog=Array.isArray(S.tlog)?S.tlog:[];S.trade=Object.assign({sold:0,bought:0,visits:0},S.trade);
  {const d0=dio0();if(!S.dio||typeof S.dio!=='object')S.dio=d0;else for(const k in d0)if(S.dio[k]===undefined)S.dio[k]=d0[k];
   S.dio.off=Array.isArray(S.dio.off)?S.dio.off.filter(o=>o&&Number.isFinite(o.id)&&Number.isFinite(o.exp)):[];S.dio.req=Array.isArray(S.dio.req)?S.dio.req.filter(q=>q&&Number.isFinite(q.id)&&Number.isFinite(q.exp)):[];
  }
  S.pet=Array.isArray(S.pet)?S.pet.filter(p=>p&&Number.isFinite(p.id)&&Number.isFinite(p.exp)):[];S.petNext=S.petNext||0;S.petSeq=S.petSeq|0;S.petOk=S.petOk|0;S.petNo=S.petNo|0;S.petLate=S.petLate|0;S.arrivedFam=S.arrivedFam|0;
  S.mode=S.mode==='river'?'river':'lake';S.diff=DIFFS[S.diff]?S.diff:'facile';S.repairs=S.repairs|0;S.ruined=S.ruined|0;
  windP=null;computeEnv(naturalTerrain());   // v64: fertilità e corrente si ricavano dall'acqua e dal seme, il vento dal seme: niente da salvare
  for(const k of Object.keys(acc))delete acc[k];Object.assign(acc,{a1:0,a05:0,farm:0,attr:99},ac);
  for(const k of Object.keys(told))delete told[k];Object.assign(told,tl);
  gatedSet.clear();for(const i of ga)gatedSet.add(i);
  reg.clear();for(const [k,r] of rg)reg.set(k,r);
  resv.clear();for(const [k,r] of rv)resv.set(k,r);
  plantResv.clear();for(const i of pr)plantResv.add(i);
  buildings.clear();for(const b of bl)buildings.set(b.id,b);
  for(const b of buildings.values()){if(b.type==='sheepfold')b.milk=b.milk|0;if(b.inp)b.inp.vine=b.inp.vine|0;}
  // v57: i salvataggi vecchi non hanno mattoni e calce nei cantieri
  for(const b of buildings.values()){if(b.got)for(const k of MATS)b.got[k]=b.got[k]|0;if(b.fly)for(const k of MATS)b.fly[k]=b.fly[k]|0;}
  villagers=vl;vmap.clear();for(const v of vl)vmap.set(v.id,v);
  if(!(S.skv>=2)){for(const v of vl){v.sk=skConv(v.sk);v.skf={};v.sku={};for(const k in v.sk){v.skf[k]=skFloorOf(v.sk[k]);v.sku[k]=S.t;}}for(const r of reg.values())if(r.sk)r.sk=skConv(r.sk);S.skv=2;} // v182: salvataggi vecchi
  guests.length=0;for(const g of gl)guests.push(g);
  nextId=d.nextId;stCache=null;connCache.clear();connStamp=-1;occStamp++;
  festSeq=0;for(const b of buildings.values())if(b.fest&&b.fest.seq>festSeq)festSeq=b.fest.seq;for(const v of villagers)if(v.festSeq>festSeq)festSeq=v.festSeq;
  computeAttr();regnoNormalize();buildPens();
  for(const b of buildings.values())hooks.building(b);
  for(const v of villagers)hooks.villager(v);
  for(const g of guests)hooks.villager(g);
  hooks.trees();hooks.rocks();hooks.saps();hooks.ground();
}
return {CASTLE_LV,keepLv,upgradeKeep,castleDef,courtSpot,wallPath,CASTLE_NEAR,CASTLE_T,CASTLE_CAP,CASTLE_DEF,castleScan,castleOn,castleAt,castleTick,gateLane,BIRTH_AGE,BIRTH_KIDS,BIRTH_OVER,PRIO,prioOf,setPrio,takeWeapon,giveBackWeapon,CRUDE_BREAK,FINE_BREAK,RUIN_AT,ruinCost,repairRuin,capMax,SEP_GRACE,HOST_GRACE,lvNext,isAspirant,jobLvOf,LVNAME,WORKLV,AMEN,LV_OTHER,CETO,LVMAX,LV_XP,LV_FIT,lvOf,lvFit,lvTick,lvLacks,amenOf,lordDayTick,lvHousing,MERGE_COST,capOf,MERGE_CAP,LV_JOY,FAIR_GUESTS,FAIR_FAVOR,FAIR_COIN_BASE,FAIR_COIN_RANK,banalityFee,courtFines,BANAL_FEE,BANAL_JOY,COURT_FINE,COURT_UNEASE,refugeAt,REFUGE_R,REFUGE_LOOT,bishopVisit,bishopVerdict,PORTICO_CAP,isSchoolB,schoolCapOf,BISHOP_EVERY,BISHOP_FIRST,acceptOffer,refuseOffer,acceptRequest,refuseRequest,favorExchange,reqText,staffed,dioNeed,CLERIC_BLD,PRIEST_COST,FAVOR_SHOP,REQ_POOL,MONK_FAVOR,FEST_ALE,SAC,faithInfo,curiaRate,faithTarget,FAV_BASE,FAITH_MIN,EXTRA_NAMES,OWN_VIA,paintNoCut,under,berriesRipe,berryRipeAt,capOf,PET_LIFE,petitionTick,acceptPetition,refusePetition,arriveFamily,famText,newPetition,MT,CT,CEN,dowse,soilOf,soilF,soilName,AQ_FIND_R,AQ_COST,TL,hpOf,surgeonOpen,HEAL_R,HEAL_CER,HEAL_HOME,FRATIO,raidPower,weaponsWanted,WEAPON_PER_POST,MIL_LV,MIL_NAMES,MIL_AT,milRank,ARMOR_HP,ARMOR_PER_POST,armorWanted,acceptAid,refuseAid,askGrace,graceList,GRACE_CD,GRACE_PAY_DAYS,GRACE_RANK,aidText,aidStatus,fameBonus,setPost,postGuard,towerManned,TOWER_POST,POST_BONUS,POST_NAMES,AID_RANK,AID_LIFE,AID_BASE,FAME_MAX,startHouseWork,mergeTick,trySpawnDense,owns,PROJ,BRANCHES,PROJ_NAMES,GAIN_CATS,PROJ_GAIN,projUnlocks,RANK_NAMES,RANK_NEEDS,WAR_NEEDS,GOV_NEED,GOV_WAR,GOV_JOY,GOV_SICK,GOV_HUNGER,GOV_BAD,GOV_POP,GOV_OLD,govGood,othersMet,projectState,buyProject,regnoInfo,msgCount,peekMsg,takeMsg,TOWER_R,TOWER_DPS,SIEGE_HOLD,lotOutline,claimLane,SAVE_FMT,exportState,importState,SHAPE_NAME,diagVal,setEdict,addCemetery,AGEY,YEARL,setZone,ZONED,SC,ROTD,dimsOf,entranceOf,inHouse,UPC,SEASONS,SEASON_DAYS,canDemolish,N,CS,W,BT,PATH,ROADT,S,GN,TYPES,TRADE,CAPS,LVNAME,MAXLV,QUAL5,WELL_R,CHURCH_R,SCHOOL_R,HEAL_R,DAY,STORE_CAP,BUFCAP,SAPLING_T,SCHOOL_CAP,EDUREQ,EDU_BLD,IMM_LIT,HIRE_COST,canWorkAt,eduBld,hireEducated,hireNeeded,hooks,init,step,canPlace,afford,place,demolishAt,removeBuilding,paintDistrict,paintRoad,ROAD_STONE,setWant,stats,census,roleText,attrLabel,hash,cx2w,cy2w,
  skillTick,jobCost,reg,DIS,TRADENAME,TRAITS,needsOf,commuteOf,COMMUTE_OK,NEEDS,NEED_LOW,skLevel,skPts,skMul,skSet,skFloorOf,SK_BONUS,SK_GRACE,SK_DECAY,SK_UP,SK_DAYS,SK_STEP,SKNAME,XPL,SKMAX,fuelNeed,dateStr,
  WS,PROD,FUN,OUTCAP,OUTK,workshopInfo,PLANK_CAP,SHELFCAP,MERC,costOf,siteReady,FEST,callFest,cancelFest,
  MKT_PRICE,TOWNS,setTradeGood,tradeSetGet,tradeGoodsAll,TRADE_MAX,routeCostTxt,tradeHubs,ROUTE_IDS,TGN,T_KEEP,T_TARGET,VISIT_CAP,CARAVAN_GAP,COINS0,BUY_SHARE,WAGE_JOB,EDU_JOBS,CITY_RANK,WAGE_OWE_CAP,wageJob,wageOf,wagePayer,TAX_TABLE,TAX_WEEK,TAX_POUCH,WAGE,WAGE_SEC,SILVER_GOLD,TAX_MARGIN,MSELL,MSELL_KEEP,MSELL_LIM,taxOf,joyOf,CENTER_WEEK,CENTER_SHARE,centerCollect,TAX_RATES,TAX_JOY,setTaxRate,taxForecast,ledgerTick,money,taxActive,taxStats,taxDue,taxRefuses,merceryTakes,merceryBuy,merceryBuyer,jobless,kingJob,cityMakes,unlockRoute,setTradeOpt,tradeStatus,surplusOf,demandOf,needAll,
  fieldAdvice,MEALS_DAY,FIELD_SHARE,FIELD_YIELD,FALLOW_EXTRA,setFarmCrop,setFarmRot,setFarmPlan,fieldCrop,farmCrew,farmInfo,seasonStaff,soleOf,FARM_SF,FARM_HANDS,FARM_PER_HAND,PLAN_OPT,SEASON_STAFF,fibreCrop,sinkOf,CHAR_CAP,BAR_CAP,CLAY_CAP,BRICK_CAP,LIME_CAP,MATS,BAND,HORSE_CAP,HORSE_FEED,HORSE_DEF,GLASS_CAP,GLASS_PER_DAY,GLASS_JOY,POT_CAP,POT_PER,POT_COVER,POT_JOY,potCover,POTASH_CAP,TALLOW_CAP,SOAP_CAP,SOAP_PER,SOAP_COVER,SOAP_RED,soapCover,AGED_CAP,AGED_FOOD,CHEESE_KEEP,BUTTER_CAP,PRES_CAP,FRUIT_CAP,FRUIT_ROT,BASKET_CAP,BASKET_PER,BASKET_COVER,BASKET_ROT,basketCover,CODEX_CAP,CODEX_FAVOR,CODEX_EDU,curiaRate,CLOCK_WORK,workRate,GUILD_DAYS,GUILD_FAST,GUILD_SAVE,guildOn,TOURN_GAP,TOURN_DAYS,TOURN_JOY,TOURN_FAVOR,tiltReady,POST_FAST,POST_VISIT,postOn,WALL_DEF,WALL_MAX,WALL_R,WALL_JOY,BATH_R,BATH_WOOD,BATH_RED,BATH_JOY,BRIDGE_R,bridgeOn,GRILLE_CAP,GRILLE_SAVE,grilleCover,PLASTER_CAP,PLASTER_FUEL,plasterCover,ALTAR_CAP,ALTAR_FAVOR,ALTAR_HOLD,altarCover,STAKE_CAP,STAKE_PER,STAKE_DEF,BEAM_CAP,BEAM_TIME,MORTAR_CAP,MORTAR_PER,MORTAR_MIN,MORTAR_SAVE,mortarApplies,SLAB_CAP,SLAB_FULL,SLAB_SPEED,SLAB_WEAR,slabCover,PIPE_CAP,PIPE_FULL,AQ_REACH,pipeCover,wellReach,WEIR_R,WEIR_SPEED,WEIR_TYPES,NORIA_R,NORIA_YIELD,noriaNear,ICE_CAP,ICE_PER,ICE_COVER,ICE_ROT,ICE_JOY,iceCover,NET_CAP,NET_USE,NET_COVER,NET_FISH,netCover,SWEET_CAP,SWEET_FOOD,SWEET_COVER,SWEET_JOY,sweetCover,CARVE_CAP,CARVE_PER,visitCap,STAIN_CAP,STAIN_FAVOR,STAIN_JOY,TAP_CAP,TAP_POP,TAP_JOY,tapCover,NAIL_CAP,NAIL_PER,NAIL_COVER,NAIL_REP,nailCover,SADDLE_CAP,SADDLE_DEF,FUR_CAP,FUR_PER,FUR_COVER,FUR_COLD,furCover,HSHOE_CAP,HSHOE_SET,HSHOE_DAYS,HSHOE_DEF,shodCover,BELL_CAP,BELL_DEF,BELL_FAVOR,MINT_COINS,MINT_DAY,mintToday,TILE_CAP,TILE_ROOF,TILE_PER_DAY,TILE_DECAY,TILE_COLD,ALUM_CAP,HERB_R,HERB_RISK,HERB_CURE,HERB_MORT,HERB_SPREAD,herbNear,OIL_CAP,SPIRIT_CAP,SPIRIT_KEEP,SPIRIT_HEAL,SPIRIT_HP,MANURE_CAP,MANURE_PER,POND_FISH,PAPER_CAP,PARCH_CAP,WRITE_PER,WRITE_COVER,WRITE_EDU,WRITE_MONK,writeCover,HONEY_CAP,WAX_CAP,CANDLE_CAP,MEAD_CAP,CANDLE_PER,CANDLE_JOY,CANDLE_COVER,candleCover,PITCH_CAP,BOAT_CAP,BARGE_CAP,BOAT_FISH,BOAT_TRIPS,BARGE_VISIT,BARGE_TRIPS,BARREL_CAP,CART_CAP,CART_AUX,CART_TRIPS,haulCap,HIDE_CAP,LEATHER_CAP,SHOE_CAP,shoeCover,SALT_CAP,CURED_CAP,CHEESE_CAP,BEER_CAP,WINE_CAP,MILK_CAP,MEAT_KEEP,FISH_KEEP,GRAIN_KEEP,retInfo,RET_CAP,DIFFS,diffOf,maintStats,condOf,condLabel,maintainable,REPAIR_BELOW,WORN_AT,
  STORE_KEYS,GRAN_KEYS,GRAN_TOTAL,CENTER_CAP,setPolicy,storeInfo,stockRoom,capRes,reconcileStock,extraTotal,festTakeFood,
  _t:{festJoy,festSync,occAt:i=>occ[i],weaponsWanted,warriorPosts,stockRoom,dropMarket,charcoalWanted,charge:()=>charge,guildTick,tourneyTick,wallTick,bathTick,regnoTick,pickRaidSide,sideOfCell,aidTick,aidCall,aidWarriors,aidReturn,festFair,govDayTick,loot,dropLoot,spoilsTick,deployTick,newMil,horseTick,glassTick,potTick,funOf,finish,dioTick,makeCleric,dio0,WS,haulCap,maintTick,fruitTick,basketTick,startHouseWork,weirMul,noriaBonus,iceTick,netTick,netBonus,nailTick,furTick,tileTick,healTick,soapTick,writeTick,candleTick,boatBonus,visitCap,useCart,wt,BARROW_LOAD,HUTCAP,FOOD_P,MERC_PAY,GRAN_PRICE,FOOD_RES,foodSurplus,gPrice,granaryOpen,joyOf,eatOne,drinkTick,shoeTick,FISH_CYCLE,FAM_FISH_RATE,FAM_FISH_Q,famFishTime,jobNeed,jobSurplus,rebalanceJobs,dutyPass,vacancyOpen,VAC_DAYS,JOBRES,JOB_MARGIN,JOB_DWELL,tradeTick,doTrade,chooseTier,startPlague,fallIll,killV,tick1,addVillager,addBuilding,vmap,buildings:()=>buildings},
  env:{fert,flowS,flowX,flowY,FERT_HIGH,flowSeason,riverInfo,windNow,windAt,flowLabel,windLabel,COMPASS8,WIND_NAME,FLOW_MS},
  grids:{prot,undP,aq,aqK,tree,rock,ore,water,sap,sapT,road,dist,occ,wear,plev,field,door,attr,cen},guests:()=>guests,buildings:()=>buildings,villagers:()=>villagers};
})();
if(typeof module!=='undefined')module.exports=Sim;
