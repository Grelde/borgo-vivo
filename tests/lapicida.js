// v170: lapicida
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
const ps=put('gravecarver',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.gravecarver&&by.gravecarver.br==='chiesa'&&by.gravecarver.rank===6&&by.gravecarver.req.includes('chapel'),'lapicida: Chiesa, titolo 6, dopo la cappella');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!ps,'piazzati: Magazzino e lapicida');
run(25);ok(done('gravecarver').length>=1,'lapicida costruito');
const W=Sim._t.WS;
S.stock.stone=10;S.stock.tools=2;S.stock.altars=0;ok(!!W.gravecarver.can(ps),'con pietra e attrezzi può scolpire');
W.gravecarver.run(ps);ok(S.stock.stone===7&&S.stock.tools===1&&S.stock.altars===1,'3 pietre + 1 attrezzo -> 1 altare');
S.stock.altars=Sim.ALTAR_CAP;ok(!W.gravecarver.can(ps),'altari al completo: non lavora');
S.stock.altars=0;S.stock.tools=0;ok(!W.gravecarver.can(ps),'senza attrezzi non lavora');
console.log('3) effetti');
S.faith=80;S.stock.altars=0;const c0=Sim.curiaRate();S.stock.altars=Sim.ALTAR_CAP;const c1=Sim.curiaRate();
ok(c0>0&&Math.abs(c1/c0-(1+Sim.ALTAR_FAVOR*Sim.ALTAR_CAP))<1e-6,'6 altari: Favori ×'+(1+Sim.ALTAR_FAVOR*Sim.ALTAR_CAP).toFixed(2)+' ('+c0.toFixed(3)+' -> '+c1.toFixed(3)+')');
S.stock.altars=3;ok(Math.abs(Sim.altarCover()-0.5)<1e-9,'copertura altari 3/6 = 0.5');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('altars')&&Sim.TGN.altars==='altari e lapidi','altari nel Magazzino con il loro nome');
console.log('5) salvataggio');
S.stock.altars=4;const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.altars===4,'altari sopravvivono al caricamento');
console.log(fails?'LAPICIDA_FALLITO '+fails:'LAPICIDA_OK');process.exit(fails?1:0);
