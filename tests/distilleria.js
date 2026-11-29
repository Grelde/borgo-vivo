// v126: distilleria. Vino -> acquavite; cura più in fretta col cerusico; merce di pregio.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('bars',6);top('planks',22);top('wine',30);top('charcoal',6);top('planks',22);top('wine',30);top('charcoal',6);};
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
const gr=put('granary',80,45),di=put('distillery',108,112),sg=put('surgeon',100,100);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.distillery&&by.distillery.br==='campi'&&by.distillery.rank===6&&by.distillery.req.includes('winery'),'distilleria: Campi, titolo 6, dopo la cantina');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) piazzamento e produzione');
ok(!!gr&&!!stM&&!!di,'piazzati: granaio, Magazzino, distilleria');
S.stock.spirits=0;run(30);
ok(done('distillery').length>=1&&done('distillery')[0].workers.length>=1,'distilleria al lavoro');
console.log('   scorte',JSON.stringify({wine:S.stock.wine,spirits:S.stock.spirits}),'cicli',JSON.stringify(S.made));
ok((S.made.distillery|0)>0&&(S.stock.spirits|0)>0,'acquavite distillata: '+S.stock.spirits);
const W=Sim._t.WS;
S.stock.wine=9;S.stock.spirits=0;S.stock.charcoal=2;ok(!!W.distillery.can(di),'con 9 vino (3 oltre la riserva) può distillare');
W.distillery.run(di);ok(S.stock.wine===6&&S.stock.spirits===2&&S.stock.charcoal===1,'3 vino + 1 carbone -> 2 acquaviti');
S.stock.wine=8;ok(!W.distillery.can(di),'la riserva di vino non si tocca');
S.stock.wine=9;S.stock.charcoal=0;S.stock.wood=10;ok(!W.distillery.can(di),'senza combustibile non distilla');
console.log('3) commercio');
ok(Sim.STORE_KEYS.includes('spirits')&&Sim.T_KEEP.spirits>0&&Sim.TOWNS.n.buys.spirits>0&&Sim.TOWNS.e.buys.spirits>0&&Sim.TGN.spirits==='acquavite','merce commerciabile: nome, scorta da tenere, città che comprano');
ok(Sim.TOWNS.n.buys.spirits>Sim.TOWNS.n.buys.wine,'l\'acquavite si vende più cara del vino');
console.log('4) cura');
S.stock.spirits=5;S.spirAcc=0;const vs=Sim.villagers().slice(0,6);let tested=0,okFast=0;
for(const v of vs){v.hp=10;S.stock.spirits=5;const before=v.hp;Sim._t.healTick();if(v.hp>before+0.2){tested++;if(Math.abs((v.hp-before)-0.35*Sim.SPIRIT_HEAL)<1e-6)okFast++;}}
console.log('   curati dal cerusico',tested,'con acquavite',okFast);
ok(tested>0&&okFast===tested,'con acquavite il cerusico cura '+Sim.SPIRIT_HEAL+' volte più in fretta');
const v0=vs.find(v=>v.hp>10);if(v0){S.stock.spirits=0;v0.hp=10;Sim._t.healTick();ok(Math.abs((v0.hp-10)-0.35)<1e-6,'senza acquavite la cura è quella normale');}
S.stock.spirits=5;S.spirAcc=Sim.SPIRIT_HP-0.1;vs[0].hp=10;Sim._t.healTick();ok(S.stock.spirits<5||tested===0,'ogni '+Sim.SPIRIT_HP+' punti curati si consuma 1 acquavite');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.spirits!==undefined,'acquavite sopravvive al caricamento');
console.log(fails?'DISTILLERIA_FALLITO '+fails:'DISTILLERIA_OK');process.exit(fails?1:0);
