// v122: cartiera e pergamenaio. Carta da stracci, pergamena da pelli+calce; copertura che accelera la scuola e dà più Favori.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('bars',6);top('planks',22);top('hides',10);top('lime',6);top('charcoal',6);};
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
const pm=put('papermill',108,112),pg=put('parchmenter',112,100),we=put('weaver',100,112);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.papermill&&by.papermill.br==='tessile'&&by.papermill.rank===6&&by.papermill.req.includes('weaver'),'cartiera: Tessile, titolo 6, dopo il tessitore');
ok(by.parchmenter&&by.parchmenter.br==='tessile'&&by.parchmenter.rank===6&&by.parchmenter.req.includes('tannery'),'pergamenaio: Tessile, titolo 6, dopo la conceria');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank))&&['papermill','parchmenter'].every(i=>by[i].req.every(q=>by[q].br==='tessile')),'prerequisiti nello stesso ramo e di titolo non superiore');
console.log('2) piazzamento e produzione');
ok(!!stM&&!!pm&&!!pg&&!!we,'piazzati: secondo Magazzino, cartiera, pergamenaio, tessitore');
run(40);
ok(done('parchmenter').length>=1&&done('parchmenter')[0].workers.length>=1,'pergamenaio al lavoro');
ok((S.made.parchmenter|0)>0&&(S.stock.parchment|0)>0,'pergamena prodotta: '+S.stock.parchment);
console.log('   cicli',JSON.stringify(S.made),'carta',S.stock.paper);
const W=Sim._t.WS,T=done('papermill')[0]||pm;
const wv=done('weaver')[0]||we;wv.out.cloth=3;S.stock.paper=0;
ok(!!W.papermill.can(T),'la cartiera può lavorare con tessuto vicino');
W.papermill.run(T);ok(S.stock.paper===3&&wv.out.cloth===2,'1 tessuto -> 3 fogli di carta');
wv.out.cloth=0;ok(!W.papermill.can(T),'senza tessuto la cartiera non lavora');
console.log('3) effetti');
S.stock.paper=0;S.stock.parchment=0;ok(Sim.writeCover()===0,'senza fogli copertura 0');
S.stock.paper=Sim.villagers().length*Sim.WRITE_COVER+1;ok(Sim.writeCover()===1,'con fogli per il 20% degli abitanti copertura piena');
S.stock.paper=5;S.stock.parchment=5;S.writeT=0;S.writeAcc=0;S.t+=Sim.DAY*2;Sim.villagers().length>=Sim.WRITE_PER&&Sim._t.writeTick();
ok(S.stock.paper<5||Sim.villagers().length<Sim.WRITE_PER,'i fogli si consumano (prima la carta)');ok(S.stock.parchment===5||S.stock.paper===0,'la pergamena dopo la carta');
ok(Sim.STORE_KEYS.includes('paper')&&Sim.STORE_KEYS.includes('parchment'),'carta e pergamena nel Magazzino');
console.log('4) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.paper!==undefined&&Sim.S.stock.parchment!==undefined,'carta e pergamena sopravvivono al caricamento');
console.log(fails?'CARTIERA_FALLITO '+fails:'CARTIERA_OK');process.exit(fails?1:0);
