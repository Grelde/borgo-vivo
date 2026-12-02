// v199: casa sotto il 10% = inagibile; la famiglia si trasferisce o lascia il villaggio; la riparazione costa più di una casa nuova
const Sim=require('../src/sim.js');const S=Sim.S;
Sim.init(7,'lake');S.stock.wood=400;S.stock.stone=200;S.stock.planks=40;
Sim.paintDistrict(60,100,125,128,1);
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['wood',30,60]])Sim.place(t,x,y,0);
let bad=0;const chk=(c,m)=>{if(!c){bad++;console.log('KO',m);}};
for(let i=0;i<3*Sim.DAY/0.2;i++)Sim.step(0.2);
const hs=()=>[...Sim.buildings().values()].filter(b=>b.type==='house'&&b.state==='done');
const A=hs().find(b=>b.members.length>=1);
if(!A){console.log('nessuna casa abitata');process.exit(1);}
chk(Sim.capOf(Object.assign({},A,{cond:5}))===0,'una casa sotto il 10% non ha posti');
chk(Sim.capOf(Object.assign({},A,{cond:50}))>0,'sopra il 10% ha posti');
chk(Sim.ruinCost(A).wood>Sim.costOf('house').wood,'la riparazione costa più di una casa nuova');
// con un'altra casa con posto: si trasferiscono
const n=A.members.length;A.cond=5;
for(let i=0;i<2*Sim.DAY/0.2&&A.members.length;i++)Sim.step(0.2);
console.log('abitanti rimasti nella casa in rovina:',A.members.length,'su',n);
chk(A.members.length===0,'la famiglia lascia la casa in rovina (si trasferisce o se ne va)');
const r=Sim.repairRuin(A.id);chk(r.ok&&A.work&&A.work.kind==='fix','la riparazione parte come cantiere: '+r.msg);
chk(!Sim.repairRuin(hs().find(b=>b!==A).id).ok,'una casa in buone condizioni non si ripara');
console.log(bad?'ROVINA_FAIL':'ROVINA_OK');process.exit(bad?1:0);
