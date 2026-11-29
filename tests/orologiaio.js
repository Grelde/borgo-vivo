// v146: orologiaio (orologio della torre)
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
const ck=put('clockmaker',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.clockmaker&&by.clockmaker.br==='legno'&&by.clockmaker.rank===6&&by.clockmaker.req.includes('bellfoundry'),'orologiaio: Legno, titolo 6, dopo la fonderia di campane');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!ck,'piazzati: Magazzino e orologiaio');
run(25);ok(done('clockmaker').length>=1,'orologiaio costruito');
const W=Sim._t.WS;
S.stock.bars=10;S.stock.charcoal=5;S.stock.bells=1;S.stock.clock=0;ok(!!W.clockmaker.can(ck),'con barre, carbone e una campana può costruire');
W.clockmaker.run(ck);ok(S.stock.bars===2&&S.stock.charcoal===3&&S.stock.clock===1&&S.stock.bells===1,'8 barre + 2 carboni -> orologio, campana intatta');
S.stock.bars=10;ok(!W.clockmaker.can(ck),'con l\'orologio già fatto non ne costruisce un altro');
S.stock.clock=0;S.stock.bells=0;ok(!W.clockmaker.can(ck),'senza campana non costruisce');
S.stock.bells=1;S.stock.bars=7;ok(!W.clockmaker.can(ck),'con 7 barre non costruisce');
console.log('3) effetti');
const v=Sim.villagers()[0];S.stock.clock=0;const w0=Sim.workRate(v);S.stock.clock=1;const w1=Sim.workRate(v);
ok(Math.abs(w1/w0-(1+Sim.CLOCK_WORK))<1e-9,'con l\'orologio si lavora il 5% più in fretta ('+w0.toFixed(3)+' -> '+w1.toFixed(3)+')');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('clock')&&Sim.TGN.clock==='orologio','orologio nel Magazzino con il suo nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.clock!==undefined,'orologio sopravvive al caricamento');
console.log(fails?'OROLOGIAIO_FALLITO '+fails:'OROLOGIAIO_OK');process.exit(fails?1:0);
