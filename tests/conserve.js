// v126: distilleria. Vino -> acquavite; cura più in fretta col cerusico; merce di pregio.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('planks',22);top('fruit',30);top('honey',20);top('charcoal',6);top('planks',22);top('fruit',30);top('honey',20);top('charcoal',6);};
const run=d=>{for(let i=0;i<d*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}};
const B=()=>[...Sim.buildings().values()];
const done=t=>B().filter(b=>b.type===t&&b.state==='done');
function put1(type,x0,y0){
  for(let r=0;r<70;r+=3)for(let dy=-r;dy<=r;dy+=3)for(let dx=-r;dx<=r;dx+=3){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    for(const rot of [0,1,2,3]){const res=Sim.place(type,x0+dx,y0+dy,rot);if(res.ok)return res.b;}
  }
  return null;
}
const put=(type,x0,y0)=>put1(type,x0,y0)||[[90,125],[115,80],[75,100],[120,115],[65,115],[95,70],[110,135]].map(o=>put1(type,o[0],o[1])).find(Boolean)||null;
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['church',90,108],['store',96,98]])Sim.place(t,x,y,0);
const stM=put('store',96,125);
const gr=put('granary',80,45),jm=put('jamhouse',108,112);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.jamhouse&&by.jamhouse.br==='campi'&&by.jamhouse.rank===6&&by.jamhouse.req.includes('orchard')&&by.jamhouse.req.includes('apiary'),'conservificio: Campi, titolo 6, dopo frutteto e apiario');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!gr&&!!jm,'piazzati: Magazzino, granaio, conservificio');
S.stock.preserves=0;run(30);
ok(done('jamhouse').length>=1&&done('jamhouse')[0].workers.length>=1,'conservificio al lavoro');
console.log('   cicli',JSON.stringify(S.made),'conserve',S.stock.preserves);
ok((S.made.jamhouse|0)>0&&(S.stock.preserves|0)>0,'conserve prodotte: '+S.stock.preserves);
const W=Sim._t.WS;
S.stock.fruit=5;S.stock.honey=2;S.stock.preserves=0;ok(!!W.jamhouse.can(jm),'con frutta e miele può lavorare');
W.jamhouse.run(jm);ok(S.stock.fruit===3&&S.stock.honey===1&&S.stock.preserves===3,'2 frutta + 1 miele -> 3 conserve');
S.stock.honey=0;ok(!W.jamhouse.can(jm),'senza miele non lavora');
S.stock.honey=2;S.stock.fruit=1;ok(!W.jamhouse.can(jm),'con meno di 2 frutta non lavora');
console.log('3) cibo e commercio');
S.stock.fruit=30;S.fruitAcc=0;S.fruitT=0;S.season=1;S.stock.preserves=20;S.t+=Sim.DAY*2;Sim._t.fruitTick();
ok(S.stock.preserves===20,'le conserve non marciscono');
const h=[...Sim.buildings().values()].find(b=>b.type==='house'&&b.state==='done');
for(const k in h.goods)if(typeof h.goods[k]==='number')h.goods[k]=0;
S.stock.fruit=0;S.stock.preserves=5;S.stock.cured=5;const e1=Sim._t.eatOne(h,null);
ok(e1&&S.stock.preserves===4&&S.stock.cured===5,'senza frutta fresca si mangiano le conserve di frutta prima delle altre');
ok(Sim.GRAN_KEYS.includes('preserves')&&Sim.T_KEEP.preserves>0&&Sim.TOWNS.n.buys.preserves>0&&Sim.TGN.preserves==='conserve di frutta','merce commerciabile e chiave del Granaio');
console.log('4) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.preserves!==undefined,'conserve sopravvivono al caricamento');
console.log(fails?'CONSERVE_FALLITO '+fails:'CONSERVE_OK');process.exit(fails?1:0);
