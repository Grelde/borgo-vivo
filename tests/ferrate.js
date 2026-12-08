// v186: fabbro di ferrate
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
const ps=put('gatesmith',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.gatesmith&&by.gatesmith.br==='difesa'&&by.gatesmith.rank===6&&by.gatesmith.req.includes('armory'),'fabbro di ferrate: Difesa, titolo 6, dopo l\'armeria');
ok(by.gatesmith.rank>=by.nailery.rank&&by.gatesmith.rank>=by.smelter.rank,'consuma chiodi e barre: titolo non inferiore a chiodaio ('+by.nailery.rank+') e fonderia ('+by.smelter.rank+')');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!ps,'piazzati: Magazzino e fabbro di ferrate');
run(25);ok(done('gatesmith').length>=1,'fabbro di ferrate costruito');
const W=Sim._t.WS;
S.stock.bars=5;S.stock.nails=5;S.stock.grilles=0;ok(!!W.gatesmith.can(ps),'con barre e chiodi può forgiare');
W.gatesmith.run(ps);ok(S.stock.bars===3&&S.stock.nails===3&&S.stock.grilles===1,'2 barre + 2 chiodi -> 1 ferrata');
S.stock.grilles=Sim.GRILLE_CAP;ok(!W.gatesmith.can(ps),'ferrate al completo: non lavora');
S.stock.grilles=0;S.stock.nails=1;ok(!W.gatesmith.can(ps),'con 1 chiodo non lavora');
console.log('3) effetti');
const raid=()=>{S.stock.wood=200;S.stock.stone=200;S.coins=200;const g={},h={};Sim._t.loot(g,'mat');Sim._t.loot(h,'coins');return g.loot+h.loot;};
S.stock.grilles=0;const l0=raid();S.stock.grilles=Sim.GRILLE_CAP;const l1=raid();
ok(l0>0&&Math.abs(l1/l0-(1-Sim.GRILLE_SAVE))<0.12,'a 8 ferrate il bottino è circa la metà ('+l0+' -> '+l1+')');
S.stock.grilles=Sim.GRILLE_CAP/2;const l2=raid();ok(l2<l0&&l2>l1,'a 4 ferrate è a metà strada ('+l2+')');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('grilles')&&Sim.TGN.grilles==='ferrate','ferrate nel Magazzino con il loro nome');
console.log('5) salvataggio');
S.stock.grilles=5;const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.grilles===5,'ferrate sopravvivono al caricamento');
console.log(fails?'FERRATE_FALLITO '+fails:'FERRATE_OK');process.exit(fails?1:0);
