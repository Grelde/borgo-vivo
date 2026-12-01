// v185: intonacatore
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
const ps=put('plasterer',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.plasterer&&by.plasterer.br==='legno'&&by.plasterer.rank===6&&by.plasterer.req.includes('mortarworks'),'intonacatore: Legno, titolo 6, dopo la malteria');
ok(by.plasterer.rank>=by.mortarworks.rank,'consuma malta: sta a un titolo non inferiore a chi la produce ('+by.mortarworks.rank+')');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!ps,'piazzati: Magazzino e intonacatore');
run(25);ok(done('plasterer').length>=1,'intonacatore costruito');
const W=Sim._t.WS;
S.stock.mortar=3;S.stock.lime=3;S.stock.plaster=0;ok(!!W.plasterer.can(ps),'con malta e calce può impastare');
W.plasterer.run(ps);ok(S.stock.mortar===2&&S.stock.lime===2&&S.stock.plaster===4,'1 malta + 1 calce -> 4 intonaco');
S.stock.plaster=Sim.PLASTER_CAP-2;ok(!W.plasterer.can(ps),'intonaco quasi al completo: non lavora');
S.stock.plaster=0;S.stock.mortar=0;ok(!W.plasterer.can(ps),'senza malta non lavora');
console.log('3) effetti');
S.stock.plaster=0;ok(Sim.plasterCover()===0,'senza intonaco copertura 0');
S.stock.plaster=Sim.PLASTER_CAP/2;ok(Math.abs(Sim.plasterCover()-0.5)<1e-9,'metà scorta = copertura 0.5');
S.stock.plaster=Sim.PLASTER_CAP;ok(Math.abs(Sim.PLASTER_FUEL*Sim.plasterCover()-0.4)<1e-9,'a scorta piena 40% di legna in meno');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('plaster')&&Sim.TGN.plaster==='intonaco','intonaco nel Magazzino con il suo nome');
console.log('5) salvataggio');
S.stock.plaster=9;const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.plaster===9,'intonaco sopravvive al caricamento');
console.log(fails?'INTONACATORE_FALLITO '+fails:'INTONACATORE_OK');process.exit(fails?1:0);
