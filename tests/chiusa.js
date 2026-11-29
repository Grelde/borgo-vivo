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
const wr=put('weir',100,100);const sw=wr&&put('sawmill',wr.cell%Sim.N,(wr.cell/Sim.N)|0);const bk=wr&&put('bakery',wr.cell%Sim.N,(wr.cell/Sim.N)|0);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.weir&&by.weir.br==='legno'&&by.weir.rank===6&&by.weir.req.includes('sawmill'),'chiusa: Legno, titolo 6, dopo la segheria');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) funzionamento');
ok(!!stM&&!!wr&&!!sw,'piazzati: Magazzino, chiusa e segheria');
run(25);const W0=done('weir')[0];ok(!!W0&&W0.workers.length>=1,'chiusa costruita e con addetto');
console.log('3) effetti');
S.frozen=false;
const near=sw&&Math.hypot(sw.cell%Sim.N-W0.cell%Sim.N,((sw.cell/Sim.N)|0)-((W0.cell/Sim.N)|0))<=Sim.WEIR_R;
ok(!!near,'segheria entro il raggio della chiusa');
ok(Math.abs(Sim._t.weirMul(sw)-1/(1+Sim.WEIR_SPEED))<1e-9,'la segheria vicina lavora il 25% più in fretta (x'+Sim._t.weirMul(sw).toFixed(3)+')');
if(bk)ok(Sim._t.weirMul(bk)===1,'il forno non usa l\'acqua: nessun effetto');
S.frozen=true;ok(Sim._t.weirMul(sw)===1,'col gelo la chiusa si ferma');S.frozen=false;
const w=W0.workers.slice();W0.workers.length=0;ok(Sim._t.weirMul(sw)===1,'senza addetto nessun effetto');W0.workers.push(...w);
ok(Sim._t.weirMul(sw)<1,'con l\'addetto di nuovo più veloce');
console.log('4) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.buildings().size>0,'partita ricaricata con la chiusa');
console.log(fails?'CHIUSA_FALLITO '+fails:'CHIUSA_OK');process.exit(fails?1:0);
