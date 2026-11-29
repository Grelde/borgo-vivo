// v126: distilleria. Vino -> acquavite; cura più in fretta col cerusico; merce di pregio.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('planks',22);top('salt',20);top('cheese',20);top('charcoal',6);top('planks',22);top('salt',20);top('cheese',20);top('charcoal',6);};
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
const gr=put('granary',80,45),cv=put('cheesecave',108,112);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.cheesecave&&by.cheesecave.br==='campi'&&by.cheesecave.rank===6&&by.cheesecave.req.includes('dairy'),'grotta di stagionatura: Campi, titolo 6, dopo il caseificio');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!gr&&!!cv,'piazzati: Magazzino, granaio, grotta');
S.stock.aged=0;run(40);
ok(done('cheesecave').length>=1&&done('cheesecave')[0].workers.length>=1,'grotta al lavoro');
console.log('   cicli',JSON.stringify(S.made),'stagionati',S.stock.aged);
ok((S.made.cheesecave|0)>0&&(S.stock.aged|0)>0,'formaggio stagionato: '+S.stock.aged);
const W=Sim._t.WS;
S.stock.cheese=10;S.stock.salt=3;S.stock.aged=0;ok(!!W.cheesecave.can(cv),'con formaggi e sale può lavorare');
W.cheesecave.run(cv);ok(S.stock.cheese===7&&S.stock.salt===2&&S.stock.aged===3,'3 formaggi + 1 sale -> 3 stagionati');
S.stock.cheese=Sim.CHEESE_KEEP+2;ok(!W.cheesecave.can(cv),'la riserva di formaggi freschi non si tocca');
S.stock.cheese=10;S.stock.salt=0;ok(!W.cheesecave.can(cv),'senza sale non lavora');
console.log('3) cibo e commercio');
const h=[...Sim.buildings().values()].find(b=>b.type==='house'&&b.state==='done');
for(const k in h.goods)if(typeof h.goods[k]==='number')h.goods[k]=0;
for(const k of ['fruit','preserves','butter','cured','cheese','honey'])S.stock[k]=0;
S.stock.aged=3;h.hungry=100;const e1=Sim._t.eatOne(h,null);
ok(e1&&S.stock.aged===2&&h.hungry===100-Sim.AGED_FOOD,'il formaggio stagionato sazia di più ('+(100-h.hungry)+' invece di 15)');
ok(Sim.GRAN_KEYS.includes('aged')&&Sim.T_KEEP.aged>0&&Sim.TOWNS.e.buys.aged>Sim.TOWNS.e.buys.cheese&&Sim.TOWNS.s.buys.aged>0&&Sim.TGN.aged==='formaggio stagionato','merce di pregio: più cara del formaggio fresco');
console.log('4) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.aged!==undefined,'stagionati sopravvivono al caricamento');
console.log(fails?'STAGIONATO_FALLITO '+fails:'STAGIONATO_OK');process.exit(fails?1:0);
