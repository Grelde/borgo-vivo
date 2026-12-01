// v187: costruttore di ponti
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
const ps=put('bridgewright',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.bridgewright&&by.bridgewright.br==='legno'&&by.bridgewright.rank===6&&by.bridgewright.req.includes('paver')&&by.bridgewright.req.includes('beammaker'),'costruttore di ponti: Legno, titolo 6, dopo lastricatore e bottega delle travi');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) piazzamento');
ok(!!ps,'piazzato sulla riva');
const W=Sim.grids.water;
if(ps){
  ps.state='done';
  const cx=ps.cell%Sim.N,cy=(ps.cell/Sim.N)|0;
  let near=-1,far=-1;
  for(let i=0;i<W.length;i++){if(W[i]!==1)continue;const d=Math.hypot(i%Sim.N-cx,((i/Sim.N)|0)-cy);if(d<Sim.BRIDGE_R-1&&near<0)near=i;if(d>Sim.BRIDGE_R+4&&far<0)far=i;}
  ok(near>=0&&far>=0,'trovate celle di fiume vicine e lontane');
  const w0=ps.workers.slice();ps.workers.length=0;S.t+=2;
  ok(!Sim.bridgeOn(near),'senza ponteggiatore il fiume blocca come prima');
  ps.workers.push(-1);S.t+=2;
  ok(Sim.bridgeOn(near),'con il ponteggiatore il fiume vicino si attraversa');
  ok(!Sim.bridgeOn(far),'oltre '+Sim.BRIDGE_R+' celle il fiume blocca ancora');
  ps.workers.length=0;ps.workers.push(...w0);
}
console.log('3) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock!==undefined,'il salvataggio si ricarica');
console.log(fails?'PONTI_FALLITO '+fails:'PONTI_OK');process.exit(fails?1:0);
