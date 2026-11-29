// v117: maglio idraulico (attrezzi x2 dal fabbro vicino) e altoforno (3 ferri + 2 carboni -> 5 barre).
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=20;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const hold=()=>{S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,200);};
const run=d=>{for(let i=0;i<d*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}};
const B=()=>[...Sim.buildings().values()];
const done=t=>B().filter(b=>b.type===t&&b.state==='done');
function put(type,x0,y0){
  for(let r=0;r<70;r+=3)for(let dy=-r;dy<=r;dy+=3)for(let dx=-r;dx<=r;dx+=3){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    for(const rot of [0,1,2,3]){const res=Sim.place(type,x0+dx,y0+dy,rot);if(res.ok)return res.b;}
  }
  return null;
}
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['church',90,108],['store',96,98]])Sim.place(t,x,y,0);
const stM=put('store',96,125);
console.log('1) albero e piazzamento');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.hammer&&by.hammer.br==='legno'&&by.hammer.rank===6&&by.hammer.req.includes('smithy'),'maglio: Legno, titolo 6, dopo la fucina');
ok(by.blastfurnace&&by.blastfurnace.br==='legno'&&by.blastfurnace.rank===6&&by.blastfurnace.req.includes('smelter')&&by.blastfurnace.req.includes('limekiln'),'altoforno: Legno, titolo 6, dopo fonderia e fornace');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
ok(Sim.place('hammer',20,20,0).ok===false&&Sim.place('blastfurnace',24,24,0).ok===false,'maglio e altoforno lontani dall\'acqua sono rifiutati');
const sm=put('smithy',112,112),ha=put('hammer',118,138),bf=put('blastfurnace',104,140);
ok(!!stM&&!!sm&&!!ha&&!!bf,'piazzati: Magazzino, fucina, maglio e altoforno');
run(25);
const SM=done('smithy')[0],HA=done('hammer')[0],BF=done('blastfurnace')[0];
ok(!!SM&&!!HA&&!!BF,'fucina, maglio e altoforno completati');
console.log('2) il maglio raddoppia gli attrezzi');
const WSx=Sim._t.WS;
if(HA&&SM){
  const saved=HA.workers.slice();
  HA.workers.length=0;SM.out.tools=0;S.stock.bars=2;WSx.smithy.run(SM);
  const base=SM.out.tools;
  HA.workers.push(...(saved.length?saved:[{}]));SM.out.tools=0;S.stock.bars=2;WSx.smithy.run(SM);
  console.log('   attrezzi senza maglio',base,'con maglio',SM.out.tools);
  ok(base===5&&SM.out.tools===10,'senza maglio 5 attrezzi per barra, con maglio 10');
  HA.workers.length=0;HA.workers.push(...saved);
}
console.log('3) altoforno');
S.stock.iron=3;S.stock.charcoal=2;S.stock.bars=0;
ok(!!BF&&WSx.blastfurnace.can(BF),'l\'altoforno può lavorare con 3 ferri e 2 carboni');
WSx.blastfurnace.run(BF);
ok(S.stock.bars===5&&S.stock.iron===0&&S.stock.charcoal===0,'3 ferri + 2 carboni → 5 barre (barre '+S.stock.bars+')');
const dump=JSON.parse(JSON.stringify(Sim.exportState()));Sim.init(9,'lake');Sim.importState(dump);
ok(!!done('hammer')[0]&&!!done('blastfurnace')[0],'maglio e altoforno si salvano');
console.log(fails?'MAGLIO_FALLITO '+fails:'MAGLIO_OK');process.exit(fails?1:0);
