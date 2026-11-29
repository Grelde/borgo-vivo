// v126: distilleria. Vino -> acquavite; cura più in fretta col cerusico; merce di pregio.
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
const fr=put('farrier',108,112);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.farrier&&by.farrier.br==='difesa'&&by.farrier.rank===6&&by.farrier.req.includes('stable'),'maniscalco: Difesa, titolo 6, dopo la scuderia');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!fr,'piazzati: Magazzino e maniscalco');
S.stock.hshoes=0;run(25);
ok(done('farrier').length>=1&&done('farrier')[0].workers.length>=1,'maniscalco al lavoro');
console.log('   cicli',JSON.stringify(S.made),'ferri',S.stock.hshoes);
ok((S.made.farrier|0)>0&&(S.stock.hshoes|0)>0,'ferri forgiati: '+S.stock.hshoes);
const W=Sim._t.WS;
S.stock.bars=5;S.stock.charcoal=2;S.stock.hshoes=0;ok(!!W.farrier.can(fr),'con barre e carbone può forgiare');
W.farrier.run(fr);ok(S.stock.bars===4&&S.stock.charcoal===1&&S.stock.hshoes===4,'1 barra + 1 carbone -> 4 ferri');
S.stock.bars=5;S.stock.hshoes=Sim.HSHOE_CAP;ok(!W.farrier.can(fr),'con i ferri al completo non forgia');S.stock.hshoes=Sim.HSHOE_CAP-2;W.farrier.run(fr);ok(S.stock.hshoes===Sim.HSHOE_CAP,'non si supera il massimo di ferri');
S.stock.bars=0;S.stock.hshoes=0;ok(!W.farrier.can(fr),'senza barre non forgia');
console.log('3) effetti');
S.stock.horses=2;S.stock.hshoes=0;ok(Sim.shodCover()===0,'cavalli senza ferri: copertura 0');
S.stock.hshoes=2*Sim.HSHOE_SET;ok(Sim.shodCover()===1,'ferri per tutti i cavalli: copertura piena');
S.stock.hshoes=Sim.HSHOE_SET;ok(Math.abs(Sim.shodCover()-0.5)<1e-9,'ferri per metà: copertura 0.5');
const v=Sim.villagers()[0];v.cell=0;S.stock.carts=1;
S.stock.hshoes=0;const h0=Sim._t.haulCap(v);S.stock.hshoes=2*Sim.HSHOE_SET;const h1=Sim._t.haulCap(v);
ok(h1===h0+1,'con i cavalli ferrati il carro carica una volta in più ('+h0+' -> '+h1+')');
S.stock.hshoes=0;const d0=Sim.raidPower().dv;S.stock.hshoes=2*Sim.HSHOE_SET;const d1=Sim.raidPower().dv;
ok(d1>d0||d0>=1,'cavalleria ferrata più forte in difesa ('+d0.toFixed(3)+' -> '+d1.toFixed(3)+')');
S.stock.hshoes=8;S.shoeAcc=0;S.horseT=0;S.t+=Sim.DAY*2;Sim._t.horseTick();
ok(S.stock.hshoes<8,'i ferri si consumano col tempo ('+S.stock.hshoes+')');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('hshoes')&&Sim.TGN.hshoes==='ferri da cavallo','ferri nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.hshoes!==undefined,'ferri sopravvivono al caricamento');
console.log(fails?'MANISCALCO_FALLITO '+fails:'MANISCALCO_OK');process.exit(fails?1:0);
