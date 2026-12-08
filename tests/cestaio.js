// v141: cestaio (ceste: trasporto a mano e frutta)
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
const bk=put('basketmaker',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.basketmaker&&by.basketmaker.br==='legno'&&by.basketmaker.rank===3&&by.basketmaker.req.includes('forester'),'cestaio: Legno, titolo 3, dopo il guardaboschi');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!bk,'piazzati: Magazzino e cestaio');
S.stock.baskets=0;run(25);
ok(done('basketmaker').length>=1&&done('basketmaker')[0].workers.length>=1,'cestaio al lavoro');
ok((S.made.basketmaker|0)>0&&(S.stock.baskets|0)>0,'ceste intrecciate: '+S.stock.baskets);
const W=Sim._t.WS;
S.stock.wood=5;S.stock.baskets=0;ok(!!W.basketmaker.can(bk),'con legno può intrecciare');
W.basketmaker.run(bk);ok(S.stock.wood===3&&S.stock.baskets===3,'2 legni -> 3 ceste');
S.stock.wood=5;S.stock.baskets=Sim.BASKET_CAP;ok(!W.basketmaker.can(bk),'con le ceste al completo non lavora');
S.stock.baskets=Sim.BASKET_CAP-2;W.basketmaker.run(bk);ok(S.stock.baskets===Sim.BASKET_CAP,'non si supera il massimo');
S.stock.wood=0;S.stock.baskets=0;ok(!W.basketmaker.can(bk),'senza legno non lavora');
console.log('3) effetti');
const v=Sim.villagers()[0];v.cell=0;v.job=null;S.stock.carts=0;S.stock.baskets=0; // v202.5: chi lavora al Magazzino ha già il carretto (3 pezzi): il bonus delle ceste si prova su chi non ci lavora
ok(Sim.basketCover()===0,'senza ceste copertura 0');
const h0=Sim._t.haulCap(v);S.stock.baskets=Math.ceil(Sim.villagers().length*Sim.BASKET_COVER);ok(Sim.basketCover()===1,'ceste in abbondanza: copertura piena');
const h1=Sim._t.haulCap(v);ok(h1===h0+1,'con le ceste si porta un pezzo in più ('+h0+' -> '+h1+')');
S.stock.fruit=30;S.fruitAcc=0;S.fruitRot=0;S.stock.baskets=0;S.fruitT=0;S.t+=Sim.DAY;Sim._t.fruitTick();const a=S.fruitAcc+(S.fruitRot|0);
S.stock.fruit=30;S.fruitAcc=0;S.fruitRot=0;S.stock.baskets=5;S.fruitT=0;S.t+=Sim.DAY;Sim._t.fruitTick();const c=S.fruitAcc+(S.fruitRot|0);
ok(c<a,'la frutta nelle ceste marcisce meno ('+a.toFixed(2)+' -> '+c.toFixed(2)+')');
S.stock.baskets=10;S.basketAcc=0;S.basketT=0;S.t+=Sim.DAY;Sim._t.basketTick();ok(S.stock.baskets<10||S.basketAcc>0,'le ceste si consumano col tempo');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('baskets')&&Sim.TGN.baskets==='ceste','ceste nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.baskets!==undefined,'ceste sopravvivono al caricamento');
console.log(fails?'CESTAIO_FALLITO '+fails:'CESTAIO_OK');process.exit(fails?1:0);
