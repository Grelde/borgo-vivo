// v126: distilleria. Vino -> acquavite; cura più in fretta col cerusico; merce di pregio.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('bars',6);top('planks',22);top('charcoal',6);top('clay',12);top('planks',22);top('charcoal',6);top('clay',12);};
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
const tm=put('tilemaker',108,112);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.tilemaker&&by.tilemaker.br==='legno'&&by.tilemaker.rank===5&&by.tilemaker.req.includes('brickworks'),'tegolaio: Legno, titolo 5, dopo la fornace dei mattoni');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!tm,'piazzati: Magazzino e tegolaio');
S.stock.tiles=0;run(40);
ok(done('tilemaker').length>=1&&done('tilemaker')[0].workers.length>=1,'tegolaio al lavoro');
console.log('   cicli',JSON.stringify(S.made),'tegole',S.stock.tiles,'case col tetto',B().filter(b=>b.type==='house'&&b.tiled).length);
ok((S.made.tilemaker|0)>0,'il tegolaio ha cotto tegole');
const W=Sim._t.WS;
S.stock.clay=5;S.stock.charcoal=2;S.stock.tiles=0;ok(!!W.tilemaker.can(tm),'con argilla e carbone può lavorare');
W.tilemaker.run(tm);ok(S.stock.clay===3&&S.stock.charcoal===1&&S.stock.tiles===4,'2 argille + 1 carbone -> 4 tegole');
S.stock.clay=1;ok(!W.tilemaker.can(tm),'senza argilla non lavora');
console.log('3) tetti');
const hs=B().filter(b=>b.type==='house'&&b.state==='done'&&b.members.length);
ok(hs.length>=2,'ci sono case abitate ('+hs.length+')');
for(const h of hs)h.tiled=false;
S.stock.tiles=100;S.tileT=0;S.t+=Sim.DAY*2;Sim._t.tileTick();
const tiledN=hs.filter(h=>h.tiled).length;
ok(tiledN>0&&tiledN<=Sim.TILE_PER_DAY,'al giorno al massimo '+Sim.TILE_PER_DAY+' case ricevono il tetto: '+tiledN);
ok(S.stock.tiles===100-tiledN*Sim.TILE_ROOF,'ogni tetto costa '+Sim.TILE_ROOF+' tegole');
S.stock.tiles=Sim.TILE_ROOF-1;for(const h of hs)h.tiled=false;S.tileT=0;S.t+=Sim.DAY*2;Sim._t.tileTick();
ok(hs.every(h=>!h.tiled),'senza tegole a sufficienza nessun tetto');
ok(Sim.TILE_DECAY<1&&Sim.TILE_COLD<1,'logorio e freddo ridotti per la casa col tetto di tegole');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('tiles')&&Sim.T_KEEP.tiles>0&&Sim.TOWNS.n.buys.tiles>0&&Sim.TGN.tiles==='tegole','merce commerciabile');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.tiles!==undefined,'tegole sopravvivono al caricamento');
console.log(fails?'TEGOLAIO_FALLITO '+fails:'TEGOLAIO_OK');process.exit(fails?1:0);
