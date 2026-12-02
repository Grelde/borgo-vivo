// v190: bagni pubblici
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
const ps=put('bathhouse',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.bathhouse&&by.bathhouse.br==='vita'&&by.bathhouse.rank===6&&by.bathhouse.req.includes('washhouse')&&by.bathhouse.req.includes('aqueduct'),'bagni: Vita, titolo 6, dopo lavatoio e acquedotto');
ok(by.bathhouse.rank>=by.soapery.rank,'consuma sapone: titolo non inferiore al saponificio ('+by.soapery.rank+')');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
ok(Sim.WORKLV.bathhouse===3&&Object.values(Sim.AMEN).some(a=>a.types.includes('bathhouse')),'ceti: lavoro livello 3 e bisogno «cure»');
ok(!!ps,'bagni piazzati vicino all\'acqua');
run(25);
const bh=done('bathhouse');ok(bh.length>=1,'bagni costruiti');
const b0=bh[0];const w0=b0.workers.slice();if(!b0.workers.length)b0.workers.push(-1);
const houses=done('house');ok(houses.length>0,'ci sono case');
S.bathT=0;S.stock.wood=50;S.stock.soap=3;Sim._t.bathTick();
ok(S.stock.wood===50-Sim.BATH_WOOD&&S.stock.soap===2,'ogni giorno 3 legni + 1 sapone ('+S.stock.wood+', '+S.stock.soap+')');
const near=houses.filter(h=>Math.hypot(h.cell%Sim.N-b0.cell%Sim.N,(h.cell/Sim.N|0)-(b0.cell/Sim.N|0))<=Sim.BATH_R);
ok(near.length>0&&near.every(h=>h.bath)&&houses.filter(h=>!near.includes(h)).every(h=>!h.bath),'solo le case entro '+Sim.BATH_R+' celle sono servite ('+near.length+'/'+houses.length+')');
ok(S.bathOn===1,'un bagno caldo oggi');
S.bathT=0;S.stock.soap=0;Sim._t.bathTick();
ok(houses.every(h=>!h.bath)&&S.bathOn===0,'senza sapone i bagni restano freddi');
S.bathT=0;S.stock.soap=3;S.stock.wood=2;Sim._t.bathTick();
ok(houses.every(h=>!h.bath),'senza legna restano freddi');
S.bathT=0;S.stock.wood=50;b0.workers.length=0;Sim._t.bathTick();
ok(houses.every(h=>!h.bath),'senza bagnino restano freddi');
console.log('salvataggio');
b0.workers.push(-1);S.bathT=0;S.stock.soap=3;Sim._t.bathTick();
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.bathOn===1,'lo stato sopravvive al caricamento');
console.log(fails?'BAGNI_FALLITO '+fails:'BAGNI_OK');process.exit(fails?1:0);
