// v159: reteiaio (reti da pesca)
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
const fi=put('fisher',100,100),nm=put('netmaker',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.netmaker&&by.netmaker.br==='campi'&&by.netmaker.rank===4&&by.netmaker.req.includes('fisher'),'reteiaio: Campi, titolo 4, dopo il pescatore');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!fi&&!!nm,'piazzati: Magazzino, pescatore e reteiaio');
run(25);ok(done('netmaker').length>=1&&done('fisher').length>=1,'reteiaio e pescatore costruiti');
const W=Sim._t.WS;
S.stock.rope=6;S.stock.nets=0;ok(!!W.netmaker.can(nm),'con corde può annodare');
W.netmaker.run(nm);ok(S.stock.rope===4&&S.stock.nets===2,'2 corde -> 2 reti');
S.stock.nets=Sim.NET_CAP-1;ok(!W.netmaker.can(nm),'con le reti quasi al completo non lavora');
S.stock.nets=0;S.stock.rope=1;ok(!W.netmaker.can(nm),'con 1 corda non lavora');
console.log('3) effetti');
S.frozen=false;S.stock.nets=0;ok(Sim.netCover()===0,'senza reti copertura 0');
let b0=0;S.netFrac=0;for(let i=0;i<8;i++)b0+=Sim._t.netBonus();ok(b0===0,'senza reti nessun pesce in più');
S.stock.nets=Sim.NET_CAP;ok(Sim.netCover()===1,'reti in abbondanza: copertura piena');
let b1=0;S.netFrac=0;for(let i=0;i<8;i++)b1+=Sim._t.netBonus();ok(b1===Math.floor(8*Sim.NET_FISH*2),'con le reti ogni uscita rende di più ('+b1+' pesci in più su 8 uscite)');
S.stock.nets=10;S.netAcc=0;S.netT=0;S.t+=Sim.DAY*3;Sim._t.netTick();ok(S.stock.nets<10||S.netAcc>0,'le reti si consumano col tempo');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('nets')&&Sim.TGN.nets==='reti da pesca','reti nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.nets!==undefined,'reti sopravvivono al caricamento');
console.log(fails?'RETEIAIO_FALLITO '+fails:'RETEIAIO_OK');process.exit(fails?1:0);
