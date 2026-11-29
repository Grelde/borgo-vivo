// v154: pasticceria (dolci)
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
const gr=put('granary',96,142);const pa=put('pastry',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.pastry&&by.pastry.br==='campi'&&by.pastry.rank===5&&by.pastry.req.includes('bakery'),'pasticceria: Campi, titolo 5, dopo il forno');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!gr&&!!pa,'piazzati: Magazzino e pasticceria');
run(25);ok(done('pastry').length>=1,'pasticceria costruita');
const W=Sim._t.WS;
S.stock.flour=6;S.stock.honey=3;S.stock.sweets=0;ok(!!W.pastry.can(pa),'con farina e miele può cuocere');
W.pastry.run(pa);ok(S.stock.flour===4&&S.stock.honey===2&&S.stock.sweets===3,'2 farine + 1 miele -> 3 dolci');
S.stock.sweets=Sim.SWEET_CAP-1;ok(!W.pastry.can(pa),'con i dolci quasi al completo non cuoce');
S.stock.sweets=0;S.stock.flour=1;ok(!W.pastry.can(pa),'con 1 farina non cuoce');
S.stock.flour=6;S.stock.honey=0;ok(!W.pastry.can(pa),'senza miele non cuoce');
console.log('3) effetti');
const v=Sim.villagers().find(x=>x.home);const h=Sim.buildings().get(v.home);
for(const k of Object.keys(h.goods))h.goods[k]=0;
S.stock.sweets=2;S.stock.fruit=2;h.hungry=100;const f0=S.stock.fruit;Sim._t.eatOne(h,v);
ok(S.stock.sweets===1&&S.stock.fruit===f0&&Math.abs(h.hungry-80)<1e-9,'i dolci si mangiano per primi e saziano 20 (fame '+h.hungry+')');
S.stock.sweets=0;S.stock.fruit=0;ok(Sim.sweetCover()===0,'senza dolci copertura 0');
S.stock.sweets=Sim.SWEET_CAP;const wl=h.well;h.well=10;const j1=Sim._t.joyOf(v);S.stock.sweets=0;const j0=Sim._t.joyOf(v);h.well=wl;
ok(j1>j0,'con i dolci le case sono più allegre ('+j0.toFixed(1)+' -> '+j1.toFixed(1)+')');
console.log('4) commercio');
ok(Sim.GRAN_KEYS.includes('sweets')&&Sim.TGN.sweets==='dolci','dolci nei Granai con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.sweets!==undefined,'dolci sopravvivono al caricamento');
console.log(fails?'PASTICCERIA_FALLITO '+fails:'PASTICCERIA_OK');process.exit(fails?1:0);
