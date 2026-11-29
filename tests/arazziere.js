// v151: arazziere (arazzi: contentezza)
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
const tp=put('tapestry',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.tapestry&&by.tapestry.br==='tessile'&&by.tapestry.rank===6&&by.tapestry.req.includes('dyehouse'),'arazziere: Tessuti, titolo 6, dopo la tintoria');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!tp,'piazzati: Magazzino e arazziere');
run(25);ok(done('tapestry').length>=1,'arazziere costruito');
const W=Sim._t.WS;
S.stock.cloth=10;S.stock.rope=5;S.stock.tapestries=0;ok(!!W.tapestry.can(tp),'con tessuto e corde può tessere');
W.tapestry.run(tp);ok(S.stock.cloth===6&&S.stock.rope===4&&S.stock.tapestries===1,'4 tessuti + 1 corda -> 1 arazzo');
S.stock.tapestries=Sim.TAP_CAP;ok(!W.tapestry.can(tp),'con gli arazzi al completo non tesse');
S.stock.tapestries=0;S.stock.cloth=3;ok(!W.tapestry.can(tp),'con 3 tessuti non tesse');
S.stock.cloth=8;S.stock.rope=0;ok(!W.tapestry.can(tp),'senza corde non tesse');
console.log('3) effetti');
S.stock.tapestries=0;ok(Sim.tapCover()===0,'senza arazzi copertura 0');
S.stock.tapestries=Sim.TAP_CAP;const pop=Sim.villagers().length;
ok(Sim.tapCover()===Math.min(1,Sim.TAP_CAP/Math.max(1,pop/Sim.TAP_POP)),'copertura = arazzi / (abitanti/'+Sim.TAP_POP+')');
const v=Sim.villagers().find(x=>x.home);const h=Sim.buildings().get(v.home);const lv=h.level;
h.level=3;S.stock.tapestries=0;const j0=Sim._t.joyOf(v);S.stock.tapestries=Sim.TAP_CAP;const j1=Sim._t.joyOf(v);
ok(j1>j0,'case di livello 3: più Contentezza con gli arazzi ('+j0.toFixed(1)+' -> '+j1.toFixed(1)+')');
h.level=2;S.stock.tapestries=0;const k0=Sim._t.joyOf(v);S.stock.tapestries=Sim.TAP_CAP;const k1=Sim._t.joyOf(v);
ok(k1===k0,'case di livello 2: nessun effetto');h.level=lv;
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('tapestries')&&Sim.TGN.tapestries==='arazzi','arazzi nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.tapestries!==undefined,'arazzi sopravvivono al caricamento');
console.log(fails?'ARAZZIERE_FALLITO '+fails:'ARAZZIERE_OK');process.exit(fails?1:0);
