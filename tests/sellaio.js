// v142: sellaio (selle: difesa)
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
const sd=put('saddlery',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.saddlery&&by.saddlery.br==='difesa'&&by.saddlery.rank===6&&by.saddlery.req.includes('stable'),'sellaio: Difesa, titolo 6, dopo la scuderia');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!sd,'piazzati: Magazzino e sellaio');
run(25);ok(done('saddlery').length>=1,'sellaio costruito');
const W=Sim._t.WS;
S.stock.leather=5;S.stock.planks=5;S.stock.saddles=0;ok(!!W.saddlery.can(sd),'con cuoio e assi può cucire');
W.saddlery.run(sd);ok(S.stock.leather===3&&S.stock.planks===4&&S.stock.saddles===1,'2 cuoio + 1 asse -> 1 sella');
S.stock.saddles=Sim.SADDLE_CAP;ok(!W.saddlery.can(sd),'con le selle al completo non lavora');
S.stock.saddles=0;S.stock.leather=1;ok(!W.saddlery.can(sd),'con 1 solo cuoio non lavora');
S.stock.leather=4;S.stock.planks=0;ok(!W.saddlery.can(sd),'senza assi non lavora');
console.log('3) effetti');
S.stock.horses=3;S.stock.saddles=0;const d0=Sim.raidPower().dv;S.stock.saddles=2;const d1=Sim.raidPower().dv;
ok(d1>d0||d0>=1,'cavalli sellati più forti in difesa ('+d0.toFixed(3)+' -> '+d1.toFixed(3)+')');
S.stock.saddles=6;S.stock.horses=0;const d2=Sim.raidPower().dv;S.stock.saddles=0;ok(Math.abs(Sim.raidPower().dv-d2)<1e-9,'selle senza cavalli non contano');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('saddles')&&Sim.TGN.saddles==='selle','selle nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.saddles!==undefined,'selle sopravvivono al caricamento');
console.log(fails?'SELLAIO_FALLITO '+fails:'SELLAIO_OK');process.exit(fails?1:0);
