// v161: ghiacciaia (ghiaccio)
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
const pv=put('paver',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.paver&&by.paver.br==='legno'&&by.paver.rank===4&&by.paver.req.includes('mason'),'lastricatore: Legno, titolo 4, dopo il muratore');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!pv,'piazzati: Magazzino e lastricatore');
run(25);ok(done('paver').length>=1,'lastricatore costruito');
const W=Sim._t.WS;
S.stock.stone=10;S.stock.slabs=0;ok(!!W.paver.can(pv),'con pietra può tagliare');
W.paver.run(pv);ok(S.stock.stone===6&&S.stock.slabs===3,'4 pietre -> 3 lastre');
S.stock.slabs=Sim.SLAB_CAP-2;ok(!W.paver.can(pv),'con le lastre quasi al completo non lavora');
S.stock.slabs=0;S.stock.stone=3;ok(!W.paver.can(pv),'con 3 pietre non lavora');
console.log('3) effetti');
S.stock.slabs=0;ok(Sim.slabCover()===0,'senza lastre copertura 0');
S.stock.slabs=Sim.SLAB_FULL;ok(Sim.slabCover()===1,'con '+Sim.SLAB_FULL+' lastre copertura piena');
S.stock.slabs=Sim.SLAB_FULL/2;ok(Math.abs(Sim.slabCover()-0.5)<1e-9,'a metà: copertura 0,5');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('slabs')&&Sim.TGN.slabs==='lastre','lastre nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.slabs!==undefined,'lastre sopravvivono al caricamento');
console.log(fails?'LASTRICATORE_FALLITO '+fails:'LASTRICATORE_OK');process.exit(fails?1:0);
