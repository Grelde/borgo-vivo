// v107: scuderia. Grano + barra + cuoio -> cavalli; cavallo + carro: carico 3; mangiano; rinforzano la difesa.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('bars',6);top('planks',22);top('grain',20);top('bars',6);top('leather',6);};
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
const stM=put('store',96,125),gr=put('granary',80,45);
const st=put('stable',108,112);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.stable&&by.stable.br==='difesa'&&by.stable.rank===4&&by.stable.req.includes('barracks'),'scuderia: Difesa, titolo 4, dopo la caserma');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) piazzamento e produzione');
ok(!!stM&&!!gr&&!!st,'piazzati: Magazzino, Granaio e scuderia');
run(45);
ok(done('stable').length>=1&&done('stable')[0].workers.length>=1,'maniscalco al lavoro');
console.log('   scorte',JSON.stringify({horses:S.stock.horses,grain:S.stock.grain}),'cicli',JSON.stringify(S.made));
ok((S.made.stable|0)>0&&(S.stock.horses|0)>0,'la scuderia ha allevato cavalli: '+S.stock.horses);
console.log('3) effetti');
const v=Sim.villagers().find(x=>x.job&&Sim.buildings().get(x.job)&&Sim.buildings().get(x.job).type!=='store');
S.stock.carts=2;S.stock.horses=0;ok(Sim.haulCap(v)===Sim.CART_AUX,'carro senza cavallo: '+Sim.CART_AUX+' pezzi');
S.stock.horses=1;ok(Sim.haulCap(v)===3,'carro con cavallo: 3 pezzi');
S.stock.carts=0;ok(Sim.haulCap(v)===1,'cavallo senza carro: 1 pezzo a mano');
S.stock.horses=0;const d0=Sim.raidPower().dv;S.stock.horses=3;const d1=Sim.raidPower().dv;
ok(d1>d0||d0>=1,'i cavalli rinforzano la difesa ('+d0.toFixed(2)+' → '+d1.toFixed(2)+')');
S.stock.horses=2;S.stock.grain=0;S.horseT=0;S.horseHungry=0;for(let i=0;i<4;i++){S.t+=Sim.DAY*1.1;Sim._t.horseTick();}
ok(S.stock.horses===1,'senza grano un cavallo muore dopo 4 giorni (cavalli '+S.stock.horses+')');
ok(Sim.STORE_KEYS.includes('horses')&&Sim.HORSE_CAP===6,'chiavi e costanti presenti');
console.log(fails?'SCUDERIA_FALLITO '+fails:'SCUDERIA_OK');process.exit(fails?1:0);
