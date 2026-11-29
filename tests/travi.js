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
const bm=put('beammaker',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.beammaker&&by.beammaker.br==='legno'&&by.beammaker.rank===6&&by.beammaker.req.includes('wheelwright'),'bottega delle travi: Legno, titolo 6, dopo il carradore');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!bm,'piazzati: Magazzino e bottega delle travi');
run(25);ok(done('beammaker').length>=1,'bottega delle travi costruita');
const W=Sim._t.WS;
S.stock.planks=10;S.stock.nails=5;S.stock.beams=0;ok(!!W.beammaker.can(bm),'con assi e chiodi può squadrare');
W.beammaker.run(bm);ok(S.stock.planks===4&&S.stock.nails===3&&S.stock.beams===1,'6 assi + 2 chiodi -> 1 trave maestra');
S.stock.beams=Sim.BEAM_CAP;ok(!W.beammaker.can(bm),'con le travi al completo non lavora');
S.stock.beams=0;S.stock.planks=5;ok(!W.beammaker.can(bm),'con 5 assi non lavora');
S.stock.planks=10;S.stock.nails=1;ok(!W.beammaker.can(bm),'con 1 chiodo non lavora');
console.log('3) effetti');
const h=[...Sim.buildings().values()].find(b=>b.type==='house'&&b.state==='done'&&!b.work);
ok(!!h,'una casa da migliorare');
S.stock.beams=2;Sim._t.startHouseWork(h,'up',{wood:0,stone:0},100);
ok(h.work.time===Math.round(100*Sim.BEAM_TIME)&&S.stock.beams===1,'con la trave i lavori durano '+h.work.time+' invece di 100; trave usata');
h.work=null;h.cost=null;h.prog=1;
S.stock.beams=0;Sim._t.startHouseWork(h,'up',{wood:0,stone:0},100);
ok(h.work.time===100&&S.stock.beams===0,'senza travi: tempo normale');
h.work=null;h.cost=null;h.prog=1;
S.stock.beams=2;Sim._t.startHouseWork(h,'merge',{wood:0,stone:0},100);
ok(h.work.time===100&&S.stock.beams===2,'le unioni di case non usano travi');
h.work=null;h.cost=null;h.prog=1;
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('beams')&&Sim.TGN.beams==='travi maestre','travi nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.beams!==undefined,'travi sopravvivono al caricamento');
console.log(fails?'TRAVI_FALLITO '+fails:'TRAVI_OK');process.exit(fails?1:0);
