// v171: Libro del Borgo (guida con ricerca). Il testo delle voci scritte a mano deve dire il vero:
// i numeri citati sono confrontati con le regole di sim.js, così se cambiano le conserve il test lo segnala.
const mk=()=>new Proxy(function(){},{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k==='then')return undefined;return mk();},apply:()=>mk(),construct:()=>mk(),set:()=>true});
global.THREE=new Proxy({},{get:(t,k)=>mk()});
const els={};
const el=(id)=>els[id]||(els[id]={id,hidden:false,value:'',style:{},classList:{toggle(){},add(){},remove(){},contains(){return false}},dataset:{s:'1'},appendChild(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],setPointerCapture(){},focus(){},innerHTML:'',textContent:'',clientWidth:900,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0,width:900,height:600}),lastChild:{textContent:''},getContext:()=>mk()});
global.document={getElementById:el,createElement:()=>el('x'+Math.random()),querySelectorAll:()=>[el('b1')]};
global.window={innerWidth:900,devicePixelRatio:1,matchMedia:()=>({matches:false})};
global.matchMedia=()=>({matches:false});
global.document.body={classList:{contains(){return false},add(){},remove(){},toggle(){}}};
const KD=[];global.addEventListener=(t,f)=>{if(t==='keydown')KD.push(f);};
let frames=0;global.__frames=0;
global.requestAnimationFrame=(f)=>{if(frames++<50)setTimeout(()=>f(performance.now()+frames*16),0);};
global.performance=require('perf_hooks').performance;
global.ResizeObserver=class{observe(){}};
global.setTimeout=setTimeout;
process.on('uncaughtException',e=>{console.log('ERRORE',e.stack);process.exit(1)});
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__g={libroSearch,libroEntries,libroBody,renderLibro,LIBRO_TEMI,TOOLS,attr:()=>attrOn};global.__begin=begin;requestAnimationFrame(frame);\n})();')+';global.Sim=Sim;');

let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FALLITO:',m);}};
const G=global.__g,S=Sim.S;
__begin('river');
const first=q=>{const r=G.libroSearch(q);return r.length?r[0].t:'';};
const txt=t=>{const e=G.LIBRO_TEMI.find(x=>x.t===t);return e?e.h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '):'';};

console.log('1) ricerca');
ok(G.LIBRO_TEMI.length>=4,'ci sono le voci scritte a mano');
for(const q of ['conserve','conserva','come si fanno le conserve?','marmellata','marmellate','salumi','sotto sale','CONSERVE'])ok(first(q)==='Conserve: come si fanno',`«${q}» porta alla voce delle conserve: ${first(q)}`);
// «affumicato» è anche nel nome dell'Affumicatoio: può venire prima, ma la voce delle conserve deve essere tra le prime due
ok(G.libroSearch('affumicato').slice(0,2).some(e=>e.t==='Conserve: come si fanno'),'«affumicato»: la voce delle conserve è tra le prime due');
ok(first('formaggio')==='Formaggio, burro e stagionati','formaggio: '+first('formaggio'));
ok(first('burro')==='Formaggio, burro e stagionati','burro: '+first('burro'));
ok(first('sale')==='Sale','sale: '+first('sale'));
ok(first('fame')==='Cibo: cosa mangiano le famiglie','fame: '+first('fame'));
ok(G.libroSearch('xyzzyqwerty').length===0,'una parola assurda non trova nulla');
const all=G.libroSearch('');
ok(all.length>=G.LIBRO_TEMI.length&&all.slice(0,G.LIBRO_TEMI.length).every(e=>e.tema),'senza ricerca prima le voci scritte a mano');
ok(G.libroSearch('affumicatoio').some(e=>e.id==='smokehouse'),'l\'Affumicatoio ha la sua voce');
ok(G.libroSearch('conservificio').some(e=>e.id==='jamhouse'),'il Conservificio ha la sua voce');

console.log('2) ogni edificio e zona con testo ha una voce');
const withHint=G.TOOLS.filter(t=>t.hint&&t.id!=='select');
const auto=G.libroEntries().filter(e=>!e.tema);
ok(auto.length===withHint.length&&withHint.every(t=>auto.some(e=>e.id===t.id)),`voci automatiche ${auto.length} su ${withHint.length} strumenti`);
for(const id of ['butcher','smokehouse','jamhouse','saltworks']){
  const e=auto.find(x=>x.id===id);const b=e&&G.libroBody(e);
  ok(b&&/Costo di costruzione/.test(b),id+': mostra il costo');
  ok(b&&/Progetto del Re/.test(b)&&/titolo \d/.test(b),id+': mostra dove si sblocca');
}
const jb=G.libroBody(auto.find(x=>x.id==='jamhouse'));
ok(/Campi e cibo/.test(jb)&&/titolo 6/.test(jb)&&/Frutteto/.test(jb)&&/Apiario/.test(jb),'Conservificio: ramo, titolo e requisiti: '+jb.replace(/<[^>]+>/g,' '));
ok(/Costo di costruzione/.test(G.libroBody(auto.find(x=>x.id==='well'))),'anche il pozzo ha il costo');
G.renderLibro();ok(true,'renderLibro non solleva errori');

console.log('3) i numeri della guida sono quelli della simulazione');
const c=txt('Conserve: come si fanno'),f=txt('Formaggio, burro e stagionati'),sl=txt('Sale'),W=Sim._t.WS;
ok(Sim.MEAT_KEEP===6&&Sim.FISH_KEEP===6&&/6 tra carne e selvaggina, 6 pesci/.test(c),'riserva fresca 6 e 6');
ok(Sim.MEAT_KEEP+2===8&&/almeno 8 tra carne e selvaggina/.test(c),'macellaio: soglia 8');
ok(Sim.FISH_KEEP+2===8&&/almeno 8 pesci/.test(c),'affumicatoio: soglia 8 pesci');
ok(Sim.CURED_CAP===40&&Sim.PRES_CAP===40&&/al massimo 40/.test(c),'tetto 40 conserve');
S.stock.cured=0;S.stock.game=0;S.stock.meat=10;S.stock.salt=2;S.stock.barrels=0;
W.butcher.run({});
ok(S.stock.meat===8&&S.stock.salt===1&&S.stock.cured===4&&/2 tra selvaggina e carne.*1 sale danno 4 conserve/.test(c),'macellaio: 2 carni + 1 sale -> 4 conserve');
S.stock.game=5;S.stock.meat=10;W.butcher.run({});
ok(S.stock.game===3&&S.stock.meat===10,'macellaio: prima si usa la selvaggina');
S.stock.cured=0;S.stock.fish=10;S.stock.salt=2;S.stock.wood=30;S.stock.barrels=0;
W.smokehouse.run({});
ok(S.stock.fish===8&&S.stock.salt===1&&S.stock.wood===29&&S.stock.cured===4&&/2 pesci \+ 1 sale \+ 1 legno danno 4 conserve/.test(c)&&/20 legni/.test(c),'affumicatoio: 2 pesci + 1 sale + 1 legno -> 4 conserve, 20 legni di scorta');
S.stock.cured=0;S.stock.meat=10;S.stock.game=0;S.stock.salt=2;S.stock.barrels=1;W.butcher.run({});
ok(S.stock.cured>4&&S.stock.barrels===0&&/botte/.test(c),'una botte fa rendere di più il macellaio');
S.stock.fruit=5;S.stock.honey=2;S.stock.preserves=0;W.jamhouse.run({});
ok(S.stock.fruit===3&&S.stock.honey===1&&S.stock.preserves===3&&/2 frutta \+ 1 miele danno 3 conserve di frutta/.test(c),'conservificio: 2 frutta + 1 miele -> 3 conserve');
ok(Sim.FRUIT_ROT===0.04&&/4% al giorno/.test(c),'frutta fresca: 4% al giorno');
ok(Sim.CHEESE_CAP===30&&Sim.BUTTER_CAP===30&&Sim.AGED_CAP===30&&/massimo 30 nei Granai/.test(f)&&/massimo 30/.test(f),'tetti di formaggio e burro 30');
ok(Sim.CHEESE_KEEP===4&&3+Sim.CHEESE_KEEP===7&&/almeno 7 formaggi \(4 restano di riserva\)/.test(f),'grotta: lavora da 7 formaggi, 4 di riserva');
ok(Sim.SALT_CAP===40&&/al massimo 40/.test(sl),'sale: tetto 40');
const P=id=>Sim.PROJ.find(p=>p.id===id);
ok(P('jamhouse').br==='campi'&&P('jamhouse').rank===6&&/Campi e cibo, titolo 6/.test(c),'conservificio: Campi e cibo, titolo 6');
ok(['cheesecave','creamery'].every(id=>P(id).br==='campi'&&P(id).rank===6&&P(id).req.includes('dairy'))&&/Campi e cibo, titolo 6, dopo il caseificio/.test(f),'grotta e burrificio: Campi e cibo, titolo 6, dopo il caseificio');
ok(Sim.BRANCHES.find(b=>b.id==='campi').n==='Campi e cibo','il ramo Campi si chiama «Campi e cibo»');

console.log('4) scrivere nel campo di ricerca non attiva le scorciatoie di gioco');
const press=(key,target)=>{for(const h of KD)h({key,target,ctrlKey:false,metaKey:false,preventDefault(){}});};
const a0=G.attr();
press('v',{tagName:'INPUT'});ok(G.attr()===a0,'«v» digitata in un campo di testo non cambia la mappa');
press('v',{tagName:'TEXTAREA'});ok(G.attr()===a0,'«v» in una textarea nemmeno');
press('v',{tagName:'CANVAS'});ok(G.attr()!==a0,'«v» fuori dai campi funziona ancora');
press('v',undefined);ok(G.attr()===a0,'e senza bersaglio funziona come prima');

console.log(fails?`${fails} FALLITI su ${n}`:`LIBRO_OK ${n} controlli`);process.exit(fails?1:0);
