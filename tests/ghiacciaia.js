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
const ih=put('icehouse',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.icehouse&&by.icehouse.br==='campi'&&by.icehouse.rank===5&&by.icehouse.req.includes('smokehouse'),'ghiacciaia: Campi, titolo 5, dopo l\'affumicatoio');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!ih,'piazzati: Magazzino e ghiacciaia');
run(25);ok(done('icehouse').length>=1,'ghiacciaia costruita');
const W=Sim._t.WS;
S.frozen=false;S.stock.ice=0;ok(!W.icehouse.can(ih),'senza gelo non si taglia ghiaccio');
S.frozen=true;ok(!!W.icehouse.can(ih),'col lago gelato si taglia ghiaccio');
W.icehouse.run(ih);ok(S.stock.ice===3,'3 blocchi a ciclo');
S.stock.ice=Sim.ICE_CAP-2;ok(!W.icehouse.can(ih),'con la ghiacciaia quasi piena non taglia');
console.log('3) effetti');
S.frozen=false;S.stock.ice=0;ok(Sim.iceCover()===0,'senza ghiaccio copertura 0');
S.stock.ice=Math.ceil(Sim.villagers().length*Sim.ICE_COVER);ok(Sim.iceCover()===1,'ghiaccio per il 15% degli abitanti: copertura piena');
const rot=ice=>{S.stock.fruit=30;S.fruitAcc=0;S.fruitRot=0;S.stock.baskets=0;S.stock.ice=ice;S.fruitT=0;S.t+=Sim.DAY;Sim._t.fruitTick();return S.fruitAcc+(S.fruitRot|0);};
const a=rot(0),c=rot(Sim.ICE_CAP);S.stock.ice=Sim.ICE_CAP;
ok(c<a,'la frutta con il ghiaccio marcisce meno ('+a.toFixed(2)+' -> '+c.toFixed(2)+')');
const v=Sim.villagers().find(x=>x.home);const h=Sim.buildings().get(v.home);const wl=h.well;h.well=10;
S.season=1;S.stock.ice=0;const j0=Sim._t.joyOf(v);S.stock.ice=Sim.ICE_CAP;const j1=Sim._t.joyOf(v);
S.season=0;const j2=Sim._t.joyOf(v);h.well=wl;
ok(j1>j0,'d\'estate le bevande fresche rallegrano ('+j0.toFixed(1)+' -> '+j1.toFixed(1)+')');
ok(j2<=j0+0.001,'fuori dall\'estate il ghiaccio non rallegra');
S.stock.ice=10;S.iceAcc=0;S.iceT=0;S.season=1;S.t+=Sim.DAY;Sim._t.iceTick();ok(S.stock.ice<10||S.iceAcc>0,'d\'estate il ghiaccio si scioglie ('+S.stock.ice+')');
S.stock.ice=10;S.iceT=0;S.season=2;S.t+=Sim.DAY;Sim._t.iceTick();ok(S.stock.ice===10,'in autunno non si scioglie');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('ice')&&Sim.TGN.ice==='ghiaccio','ghiaccio nel Magazzino con il suo nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.ice!==undefined,'ghiaccio sopravvive al caricamento');
console.log(fails?'GHIACCIAIA_FALLITO '+fails:'GHIACCIAIA_OK');process.exit(fails?1:0);
