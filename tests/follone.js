// v104: follone. Tessuto del telaio + argilla -> panno follato -> il sarto cuce 3 abiti invece di 2.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=20;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const hold=()=>{S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,200);S.stock.clay=Math.max(S.stock.clay,12);};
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
ok(by.fullery&&by.fullery.br==='tessile'&&by.fullery.rank===6&&by.fullery.req.includes('weaver'),'follone: Tessile e cuoio, titolo 6, dopo il tessitore');
ok(Sim.place('fullery',20,20,0).ok===false,'il follone lontano dall\'acqua è rifiutato');
const fu=put('fullery',118,138),wv=put('weaver',112,112),tl=put('tailor',116,100);
ok(!!stM&&!!fu&&!!wv&&!!tl,'secondo Magazzino, follone, telaio e sartoria piazzati');
run(14);
const F=done('fullery')[0],W=done('weaver')[0],T=done('tailor')[0];
ok(!!F&&F.workers.length>=1,'follatore al lavoro');ok(!!W&&!!T,'telaio e sartoria completati');
console.log('2) il follone lavora');
for(let k=0;k<6;k++){W.out.cloth=Math.max(W.out.cloth,10);run(3);}
console.log('   panni follati',F.out.fulled,'cicli',JSON.stringify(S.made));
ok((S.made.fullery|0)>0,'il follone ha follato tessuto: '+(S.made.fullery|0)+' cicli');
console.log('3) il sarto usa i panni follati');
W.out.cloth=0;T.out.clothes=0;S.stock.cloth=0;for(const o of B())if(o.type==='mercery')o.shelf.cloth=0;
for(const o of B())if(o.type==='dyehouse')o.out.dyed=0;
F.out.fulled=4;const WSx=Sim._t.WS;
ok(WSx.tailor.can(T),'il sarto può lavorare con soli panni follati');
WSx.tailor.run(T);
ok(T.out.clothes===3&&F.out.fulled===3,'1 panno follato → 3 abiti (abiti '+T.out.clothes+', panni '+F.out.fulled+')');
console.log('4) salvataggio');
const dump=JSON.parse(JSON.stringify(Sim.exportState()));
Sim.init(9,'lake');Sim.importState(dump);
const F2=done('fullery')[0];ok(!!F2&&F2.out&&(F2.out.fulled|0)>=0,'follone salvato con le sue scorte');
console.log(fails?'FOLLONE_FALLITO '+fails:'FOLLONE_OK');process.exit(fails?1:0);
