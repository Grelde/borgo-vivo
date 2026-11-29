// v150: chiodaio (chiodi: meno logorio)
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('bars',10);top('charcoal',6);top('planks',22);top('charcoal',6);top('bars',10);top('charcoal',6);top('planks',22);top('charcoal',6);top('bars',10);top('charcoal',6);};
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
const nl=put('nailery',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.nailery&&by.nailery.br==='legno'&&by.nailery.rank===4&&by.nailery.req.includes('smithy'),'chiodaio: Legno, titolo 4, dopo il fabbro');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!nl,'piazzati: Magazzino e chiodaio');
run(25);ok(done('nailery').length>=1,'chiodaio costruito');
const W=Sim._t.WS;
S.stock.bars=5;S.stock.charcoal=5;S.stock.nails=0;ok(!!W.nailery.can(nl),'con barre e carbone può forgiare');
W.nailery.run(nl);ok(S.stock.bars===4&&S.stock.charcoal===4&&S.stock.nails===6,'1 barra + 1 carbone -> 6 chiodi');
S.stock.nails=Sim.NAIL_CAP-3;ok(!W.nailery.can(nl),'con i chiodi quasi al completo non forgia');
S.stock.nails=0;S.stock.bars=0;ok(!W.nailery.can(nl),'senza barre non forgia');
console.log('3) effetti');
S.stock.nails=0;ok(Sim.nailCover()===0,'senza chiodi copertura 0');
S.stock.nails=Math.ceil(Sim.villagers().length*Sim.NAIL_COVER);ok(Sim.nailCover()===1,'chiodi per metà degli abitanti: copertura piena');
const tgt=[...Sim.buildings().values()].find(b=>b.state==='done'&&Sim.maintainable(b));ok(!!tgt,'edificio da logorare trovato');
const loss=n=>{S.stock.nails=n;tgt.cond=100;Sim._t.maintTick();return 100-tgt.cond;};
const l0=loss(0),l1=loss(Sim.NAIL_CAP);
ok(l1<l0,'con i chiodi gli edifici si logorano meno ('+l0.toFixed(8)+' -> '+l1.toFixed(8)+')');
S.stock.nails=20;S.nailAcc=0;S.nailT=0;S.t+=Sim.DAY;Sim._t.nailTick();ok(S.stock.nails<20,'i chiodi si consumano col tempo ('+S.stock.nails+')');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('nails')&&Sim.TGN.nails==='chiodi','chiodi nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.nails!==undefined,'chiodi sopravvivono al caricamento');
console.log(fails?'CHIODAIO_FALLITO '+fails:'CHIODAIO_OK');process.exit(fails?1:0);
