// v153: scalpellino (sculture: più commercio)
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
const sc=put('stonecarver',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.stonecarver&&by.stonecarver.br==='legno'&&by.stonecarver.rank===4&&by.stonecarver.req.includes('mason'),'scalpellino: Legno, titolo 4, dopo il muratore');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!sc,'piazzati: Magazzino e scalpellino');
run(25);ok(done('stonecarver').length>=1,'scalpellino costruito');
const W=Sim._t.WS;
S.stock.stone=10;S.stock.tools=5;S.stock.carvings=0;ok(!!W.stonecarver.can(sc),'con pietra e attrezzi può scolpire');
W.stonecarver.run(sc);ok(S.stock.stone===7&&S.stock.tools===4&&S.stock.carvings===1,'3 pietre + 1 attrezzo -> 1 scultura');
S.stock.carvings=Sim.CARVE_CAP;ok(!W.stonecarver.can(sc),'con le sculture al completo non lavora');
S.stock.carvings=0;S.stock.stone=2;ok(!W.stonecarver.can(sc),'con 2 pietre non lavora');
S.stock.stone=9;S.stock.tools=0;ok(!W.stonecarver.can(sc),'senza attrezzi non lavora');
console.log('3) effetti');
S.stock.carvings=0;const c0=Sim.visitCap();S.stock.carvings=Sim.CARVE_CAP;const c1=Sim.visitCap();
ok(c1===c0+Math.floor(Sim.CARVE_CAP/Sim.CARVE_PER),'le sculture aumentano i pezzi trattati dai mercanti ('+c0+' -> '+c1+')');
S.stock.carvings=Sim.CARVE_PER-1;ok(Sim.visitCap()===c0,'sotto la soglia nessun effetto');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('carvings')&&Sim.TGN.carvings==='sculture in pietra','sculture nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.carvings!==undefined,'sculture sopravvivono al caricamento');
console.log(fails?'SCALPELLINO_FALLITO '+fails:'SCALPELLINO_OK');process.exit(fails?1:0);
