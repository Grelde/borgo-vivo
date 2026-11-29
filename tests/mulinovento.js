// v124: mulino a vento e frantoio. Farina senza acqua; olio dai semi che conta come luce.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('bars',6);top('planks',22);top('grain',80);top('planks',22);};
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
const gr=put('granary',80,45),ml=put('mill',104,108),wm=put('windmill',108,112),op=put('oilpress',112,100);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.windmill&&by.windmill.br==='campi'&&by.windmill.rank===4&&by.windmill.req.includes('mill'),'mulino a vento: Campi, titolo 4, dopo il mulino');
ok(by.oilpress&&by.oilpress.br==='campi'&&by.oilpress.rank===5&&by.oilpress.req.includes('windmill'),'frantoio: Campi, titolo 5, dopo il mulino a vento');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) piazzamento e produzione');
ok(!!gr&&!!stM&&!!ml&&!!wm&&!!op,'piazzati: granaio, Magazzino, mulino, mulino a vento, frantoio');
run(40);
ok(done('windmill').length>=1&&done('windmill')[0].workers.length>=1,'mulino a vento al lavoro');
ok(done('oilpress').length>=1&&done('oilpress')[0].workers.length>=1,'frantoio al lavoro');
console.log('   scorte',JSON.stringify({grain:S.stock.grain,flour:S.stock.flour,oil:S.stock.oil}),'cicli',JSON.stringify(S.made));
ok((S.made.windmill|0)>0,'il mulino a vento ha macinato');
ok((S.made.oilpress|0)>0&&(S.stock.oil|0)>0,'il frantoio ha spremuto olio: '+S.stock.oil);
const W=Sim._t.WS;
S.stock.grain=10;S.stock.flour=0;W.windmill.run(wm);ok(S.stock.grain===7&&S.stock.flour===2,'3 grano -> 2 farina');
S.stock.grain=2;ok(!W.windmill.can(wm),'senza grano il mulino a vento non lavora');
S.stock.grain=10;S.stock.oil=0;W.oilpress.run(op);ok(S.stock.grain===7&&S.stock.oil===2,'3 grano -> 2 olio');
console.log('3) effetti');
S.stock.candles=0;S.stock.oil=0;ok(Sim.candleCover()===0,'senza luci copertura 0');
S.stock.oil=Sim.villagers().length+5;ok(Sim.candleCover()===1,'con olio per metà degli abitanti la luce è piena');
S.stock.candles=3;S.stock.oil=4;S.candleT=0;S.candleAcc=0;S.t+=Sim.DAY*2;Sim.villagers().length>=8&&Sim._t.candleTick();
ok(S.stock.candles<3||Sim.villagers().length<8,'si consumano prima le candele');ok(S.stock.oil===4||S.stock.candles===0,'poi l\'olio');
ok(Sim.STORE_KEYS.includes('oil'),'olio nel Magazzino');
console.log('4) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.oil!==undefined,'olio sopravvive al caricamento');
console.log(fails?'MULINOVENTO_FALLITO '+fails:'MULINOVENTO_OK');process.exit(fails?1:0);
