// v126: distilleria. Vino -> acquavite; cura più in fretta col cerusico; merce di pregio.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('bars',6);top('planks',22);top('charcoal',6);top('planks',22);top('charcoal',6);};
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
const al=put('alumworks',108,112),dh=put('dyehouse',100,112),we=put('weaver',112,100);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.alumworks&&by.alumworks.br==='tessile'&&by.alumworks.rank===6&&by.alumworks.req.includes('dyehouse'),'allumiera: Tessile, titolo 6, dopo la tintoria');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!al&&!!dh&&!!we,'piazzati: Magazzino, allumiera, tintoria, tessitore');
S.stock.alum=0;run(25);
ok(done('alumworks').length>=1&&done('alumworks')[0].workers.length>=1,'allumiera al lavoro');
console.log('   cicli',JSON.stringify(S.made),'allume',S.stock.alum);
ok((S.made.alumworks|0)>0&&(S.stock.alum|0)>0,'allume prodotto: '+S.stock.alum);
const W=Sim._t.WS;
S.stock.stone=10;S.stock.charcoal=2;S.stock.alum=0;ok(!!W.alumworks.can(al),'con pietra e carbone può lavorare');
W.alumworks.run(al);ok(S.stock.stone===7&&S.stock.charcoal===1&&S.stock.alum===2,'3 pietre + 1 carbone -> 2 allume');
S.stock.stone=2;ok(!W.alumworks.can(al),'senza pietra non lavora');
console.log('3) mordente');
const dye=done('dyehouse')[0]||dh,wv=done('weaver')[0]||we;
dye.inp.dye=3;dye.out.dyed=0;wv.out.cloth=5;S.stock.alum=1;
ok(!!W.dyehouse.can(dye),'la tintoria può lavorare');
W.dyehouse.run(dye);ok(dye.out.dyed===2&&S.stock.alum===0&&wv.out.cloth===4,'con allume: 1 pezza + 1 tintoria + 1 allume -> 2 pezze tinte');
W.dyehouse.run(dye);ok(dye.out.dyed===3&&wv.out.cloth===3,'senza allume resta 1 pezza tinta per ciclo (la tintoria non si blocca)');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('alum')&&Sim.T_KEEP.alum>0&&Sim.TOWNS.n.buys.alum>0&&Sim.TOWNS.e.buys.alum>0&&Sim.TGN.alum==='allume','merce commerciabile: nome, scorta da tenere, città che comprano');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.alum!==undefined,'allume sopravvive al caricamento');
console.log(fails?'ALLUME_FALLITO '+fails:'ALLUME_OK');process.exit(fails?1:0);
