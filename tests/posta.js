// v193: stazione di posta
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
const ps=put('poststation',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.poststation&&by.poststation.br==='commercio'&&by.poststation.rank===6&&by.poststation.req.includes('inn'),'posta: Commercio, titolo 6, dopo la locanda');
ok(by.poststation.rank>=by.stable.rank&&by.poststation.rank>=by.saddlery.rank,'usa cavalli e selle: titolo non inferiore a scuderia ('+by.stable.rank+') e sellaio ('+by.saddlery.rank+')');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
ok(Sim.WORKLV.poststation===3,'ceti: luogo di lavoro del livello 3');
ok(!!ps,'posta piazzata');
ps.state='done';ps.prog=1;const w0=ps.workers.slice();ps.workers.length=0;
S.stock.horses=2;S.stock.saddles=1;
ok(!Sim.postOn(),'senza corriere non è attiva');
ps.workers.push(-1);ok(Sim.postOn(),'con corriere, cavallo e sella è attiva');
S.stock.saddles=0;ok(!Sim.postOn(),'senza sella non è attiva');
S.stock.saddles=1;S.stock.horses=0;ok(!Sim.postOn(),'senza cavallo non è attiva');
S.stock.horses=2;
const v1=Sim.visitCap();ps.workers.length=0;const v0=Sim.visitCap();
ok(v1-v0===Sim.POST_VISIT,'afflusso visitatori +'+Sim.POST_VISIT+' ('+v0+' -> '+v1+')');
ps.workers.push(-1);
S.routes.push({id:'x',open:true,next:10});const r=S.routes[S.routes.length-1];
Sim._t.tradeTick();ok(r.next===10-Sim.POST_FAST,'le carovane contano alla rovescia più in fretta ('+r.next+')');S.routes.pop();
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(typeof Sim.postOn()==='boolean','il salvataggio si ricarica');
console.log(fails?'POSTA_FALLITO '+fails:'POSTA_OK');process.exit(fails?1:0);
