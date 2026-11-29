// v126: distilleria. Vino -> acquavite; cura più in fretta col cerusico; merce di pregio.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('planks',22);top('charcoal',6);top('planks',22);top('charcoal',6);};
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
const gr=put('granary',80,45),orc=put('orchard',108,112);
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
ok(by.orchard&&by.orchard.br==='campi'&&by.orchard.rank===4&&by.orchard.req.includes('granary'),'frutteto: Campi, titolo 4, dopo il granaio');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!gr&&!!orc,'piazzati: Magazzino, granaio, frutteto');
S.stock.fruit=0;run(50);
ok(done('orchard').length>=1&&done('orchard')[0].workers.length>=1,'frutteto al lavoro');
console.log('   cicli',JSON.stringify(S.made),'frutta',S.stock.fruit,'marcita',S.fruitRot|0);
ok((S.made.orchard|0)>0,'il frutticoltore ha raccolto');
const W=Sim._t.WS;
S.season=1;S.stock.fruit=0;ok(!!W.orchard.can(orc),'in estate può raccogliere');W.orchard.run(orc);ok(S.stock.fruit===3,'estate: 3 frutti per ciclo');
S.season=2;S.stock.fruit=0;W.orchard.run(orc);ok(S.stock.fruit===3,'autunno: 3 frutti per ciclo');
S.season=0;S.stock.fruit=0;W.orchard.run(orc);ok(S.stock.fruit===1,'primavera: 1 frutto per ciclo');
S.season=3;ok(!W.orchard.can(orc),'d\'inverno la frutta non matura');
console.log('3) marcio e cibo');
S.season=0;S.stock.fruit=30;S.fruitAcc=0;S.fruitT=0;S.t+=Sim.DAY*2;Sim._t.fruitTick();
ok(S.stock.fruit<30&&S.stock.fruit>=28,'la frutta marcisce piano ('+S.stock.fruit+')');
const h=[...Sim.buildings().values()].find(b=>b.type==='house'&&b.state==='done');
for(const k in h.goods)if(typeof h.goods[k]==='number')h.goods[k]=0;
S.stock.fruit=5;S.stock.cured=5;const ok1=Sim._t.eatOne(h,null);
ok(ok1&&S.stock.fruit===4&&S.stock.cured===5,'una famiglia senza cibo in casa mangia prima la frutta, poi le conserve');
console.log('4) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.fruit!==undefined,'frutta sopravvive al caricamento');
console.log(fails?'FRUTTETO_FALLITO '+fails:'FRUTTETO_OK');process.exit(fails?1:0);
