// v143: pellicciaio (pellicce: freddo)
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
const fu=put('furrier',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.furrier&&by.furrier.br==='tessile'&&by.furrier.rank===6&&by.furrier.req.includes('tannery'),'pellicciaio: Tessuti, titolo 6, dopo la conceria');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!fu,'piazzati: Magazzino e pellicciaio');
run(25);ok(done('furrier').length>=1,'pellicciaio costruito');
const W=Sim._t.WS;
S.stock.hides=5;S.stock.salt=5;S.stock.furs=0;ok(!!W.furrier.can(fu),'con pelli e sale può conciare');
W.furrier.run(fu);ok(S.stock.hides===3&&S.stock.salt===4&&S.stock.furs===1,'2 pelli + 1 sale -> 1 pelliccia');
S.stock.furs=Sim.FUR_CAP;ok(!W.furrier.can(fu),'con le pellicce al completo non lavora');
S.stock.furs=0;S.stock.hides=1;ok(!W.furrier.can(fu),'con 1 sola pelle non lavora');
S.stock.hides=4;S.stock.salt=0;ok(!W.furrier.can(fu),'senza sale non lavora');
console.log('3) effetti');
S.stock.furs=0;ok(Sim.furCover()===0,'senza pellicce copertura 0');
S.stock.furs=Math.ceil(Sim.villagers().length*Sim.FUR_COVER);ok(Sim.furCover()===1,'pellicce per un quarto degli abitanti: copertura piena');
S.stock.furs=20;S.furAcc=0;S.furT=0;S.season=0;S.t+=Sim.DAY;Sim._t.furTick();ok(S.stock.furs===20,'fuori dall\'inverno le pellicce non si consumano');
S.furT=0;S.season=3;S.t+=Sim.DAY;Sim._t.furTick();ok(S.stock.furs<20,'d\'inverno si consumano ('+S.stock.furs+')');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('furs')&&Sim.TGN.furs==='pellicce','pellicce nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.furs!==undefined,'pellicce sopravvivono al caricamento');
console.log(fails?'PELLICCIAIO_FALLITO '+fails:'PELLICCIAIO_OK');process.exit(fails?1:0);
