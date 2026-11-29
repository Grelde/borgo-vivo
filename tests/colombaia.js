// v125: colombaia, concimazione e peschiera. Concime dai colombi che i contadini spargono (+1 grano); pesce in ogni stagione.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('bars',6);top('planks',22);top('planks',22);};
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
const gr=put('granary',80,45),fa=put('farm',70,100),fa2=put('farm',70,110),dv=put('dovecote',108,112),fp=put('fishpond',112,100);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.dovecote&&by.dovecote.br==='campi'&&by.dovecote.rank===4&&by.dovecote.req.includes('sheepfold'),'colombaia: Campi, titolo 4, dopo l\'ovile');
ok(by.fishpond&&by.fishpond.br==='campi'&&by.fishpond.rank===4&&by.fishpond.req.includes('fisher'),'peschiera: Campi, titolo 4, dopo il pescatore');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) piazzamento e produzione');
ok(!!gr&&!!stM&&!!fa&&!!dv&&!!fp,'piazzati: granaio, Magazzino, fattoria, colombaia, peschiera');
S.stock.fish=0;S.stock.manure=0;run(30);
ok(done('dovecote').length>=1&&done('dovecote')[0].workers.length>=1,'colombaia al lavoro');
ok(done('fishpond').length>=1&&done('fishpond')[0].workers.length>=1,'peschiera al lavoro');
console.log('   scorte',JSON.stringify({manure:S.stock.manure,fish:S.stock.fish}),'cicli',JSON.stringify(S.made));
ok((S.made.dovecote|0)>0,'la colombaia ha prodotto concime (o i campi lo hanno già sparso)');
ok((S.made.fishpond|0)>0,'la peschiera ha dato pesce');
const W=Sim._t.WS;
S.stock.manure=0;W.dovecote.run(dv);ok(S.stock.manure===2,'1 ciclo = 2 concime');
S.stock.fish=0;W.fishpond.run(fp);ok(S.stock.fish===1,'1 ciclo = 1 pesce');
const wasFrozen=S.frozen;S.frozen=true;ok(!!W.fishpond.can(fp),'la peschiera lavora col ghiaccio');S.frozen=wasFrozen;
console.log('3) concimazione');
// niente colombaia al lavoro: si parte da una scorta e si conta quanto ne spargono i contadini
for(const b of done('dovecote'))b.workers.splice(0);
S.stock.manure=20;let used=0,prev=20;
for(let i=0;i<40*Sim.DAY/0.2;i++){Sim.step(0.2);const m=S.stock.manure;if(m<prev)used+=prev-m;prev=Math.min(prev,m);if(i%10===0)hold();}
console.log('   concime sparso',used,'rimasto',S.stock.manure);
ok(used>0,'i contadini spargono il concime sui campi');
ok(Sim.STORE_KEYS.includes('manure'),'concime nel Magazzino');
console.log('4) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.manure!==undefined,'concime sopravvive al caricamento');
console.log(fails?'COLOMBAIA_FALLITO '+fails:'COLOMBAIA_OK');process.exit(fails?1:0);
