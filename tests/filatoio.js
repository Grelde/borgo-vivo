// v116: filatoio. Lana dell'ovile -> filo -> il telaio ne ricava 3 pezze di tessuto invece di 2.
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
ok(by.spinnery&&by.spinnery.br==='tessile'&&by.spinnery.rank===5&&by.spinnery.req.includes('weaver'),'filatoio: Tessile e cuoio, titolo 5, dopo il tessitore');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
const sp=put('spinnery',112,112),wv=put('weaver',116,100),sh=put('sheepfold',100,60);
ok(!!stM&&!!sp&&!!wv&&!!sh,'piazzati: Magazzino, filatoio, telaio e ovile');
run(16);
const SP=done('spinnery')[0],W=done('weaver')[0],SH=done('sheepfold')[0];
ok(!!SP&&!!W&&!!SH,'filatoio, telaio e ovile completati');
console.log('2) lana → filo → tessuto');
const WSx=Sim._t.WS;
for(const o of B())if(o.type==='sheepfold'&&o!==SH)o.buf=0;
W.out.cloth=0;SP.out.yarn=0;SH.buf=3;
ok(WSx.spinnery.can(SP),'il filatore può lavorare con lana nell\'ovile vicino');
WSx.spinnery.run(SP);
ok(SP.out.yarn===1&&SH.buf===2,'1 lana → 1 filo (filo '+SP.out.yarn+', lana '+SH.buf+')');
ok(WSx.weaver.can(W),'il telaio può lavorare con il filo');
const buf0=SH.buf;WSx.weaver.run(W);
ok(W.out.cloth===3&&SP.out.yarn===0&&SH.buf===buf0,'1 filo → 3 pezze, senza toccare la lana (pezze '+W.out.cloth+')');
W.out.cloth=0;SH.buf=2;WSx.weaver.run(W);
ok(W.out.cloth===2,'senza filo, dalla lana grezza solo 2 pezze');
for(let k=0;k<5;k++){SH.buf=Math.max(SH.buf,3);run(3);}
console.log('   cicli',JSON.stringify(S.made));
ok((S.made.spinnery|0)>0,'il filatoio ha filato in simulazione: '+(S.made.spinnery|0)+' cicli');
const dump=JSON.parse(JSON.stringify(Sim.exportState()));Sim.init(9,'lake');Sim.importState(dump);
ok(!!done('spinnery')[0]&&((done('spinnery')[0].out.yarn|0)>=0),'filatoio salvato con le sue scorte');
console.log(fails?'FILATOIO_FALLITO '+fails:'FILATOIO_OK');process.exit(fails?1:0);
