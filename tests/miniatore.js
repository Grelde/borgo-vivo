// v145: miniatore (codici miniati)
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
const il=put('illuminator',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.illuminator&&by.illuminator.br==='chiesa'&&by.illuminator.rank===6&&by.illuminator.req.includes('c_scriptorium'),'miniatore: Chiesa, titolo 6, dopo lo scriptorium');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!il,'piazzati: Magazzino e miniatore');
run(25);ok(done('illuminator').length>=1,'miniatore costruito');
const W=Sim._t.WS;
S.stock.parchment=5;S.stock.wax=5;S.stock.alum=5;S.stock.codices=0;ok(!!W.illuminator.can(il),'con pergamene, cera e allume può miniare');
W.illuminator.run(il);ok(S.stock.parchment===3&&S.stock.wax===4&&S.stock.alum===4&&S.stock.codices===1,'2 pergamene + 1 cera + 1 allume -> 1 codice');
S.stock.codices=Sim.CODEX_CAP;ok(!W.illuminator.can(il),'con i codici al completo non lavora');
S.stock.codices=0;S.stock.parchment=1;ok(!W.illuminator.can(il),'con 1 sola pergamena non lavora');
S.stock.parchment=4;S.stock.wax=0;ok(!W.illuminator.can(il),'senza cera non lavora');
S.stock.wax=3;S.stock.alum=0;ok(!W.illuminator.can(il),'senza allume non lavora');
console.log('3) effetti');
S.faith=90;S.stock.codices=0;const c0=Sim.curiaRate();S.stock.codices=Sim.CODEX_CAP;const c1=Sim.curiaRate();
ok(c1>c0||c0===0,'i codici aumentano i Favori ('+c0.toFixed(3)+' -> '+c1.toFixed(3)+')');
if(c0>0)ok(Math.abs(c1/c0-(1+Sim.CODEX_FAVOR*Sim.CODEX_CAP))<1e-6,'+8% per codice');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('codices')&&Sim.TGN.codices==='codici miniati','codici nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.codices!==undefined,'codici sopravvivono al caricamento');
console.log(fails?'MINIATORE_FALLITO '+fails:'MINIATORE_OK');process.exit(fails?1:0);
