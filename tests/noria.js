// v161: ghiacciaia (ghiaccio)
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
const nr=put('noria',100,100);
const farm=nr&&put('farm',nr.cell%Sim.N,(nr.cell/Sim.N)|0);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.noria&&by.noria.br==='campi'&&by.noria.rank===5&&by.noria.req.includes('mill'),'noria: Campi, titolo 5, dopo il mulino');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) funzionamento');
ok(!!stM&&!!nr&&!!farm,'piazzati: Magazzino, noria e campo');
run(25);ok(done('noria').length>=1&&done('noria')[0].workers.length>=1,'noria costruita e con addetto');
const N0=done('noria')[0],F0=done('farm')[0]||farm;
console.log('3) effetti');
S.frozen=false;
const cells=[...Sim.buildings().values()].filter(b=>b.type==='farm'&&b.state==='done');
const near=cells.find(b=>Math.hypot(b.cell%Sim.N-N0.cell%Sim.N,((b.cell/Sim.N)|0)-((N0.cell/Sim.N)|0))<=Sim.NORIA_R);
ok(!!near,'un campo entro il raggio della noria');
if(near){ok(Sim.noriaNear(near.cell),'campo irrigato dalla noria');
 S.noriaAcc=0;let tot=0;for(let i=0;i<6;i++)tot+=Sim._t.noriaBonus(near);ok(tot===Math.floor(6*Sim.NORIA_YIELD),'un terzo di grano in più a frazioni ('+tot+' su 6 raccolti)');
 S.frozen=true;ok(!Sim.noriaNear(near.cell),'col gelo la ruota si ferma');S.frozen=false;
 const w=N0.workers.slice();N0.workers.length=0;ok(!Sim.noriaNear(near.cell),'senza addetto non irriga');N0.workers.push(...w);
 ok(Sim.noriaNear(near.cell),'con l\'addetto di nuovo irriga');}
console.log('4) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.buildings().size>0,'partita ricaricata con la noria');
console.log(fails?'NORIA_FALLITO '+fails:'NORIA_OK');process.exit(fails?1:0);
