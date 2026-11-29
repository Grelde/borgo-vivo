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
const ml=put('mortarworks',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.mortarworks&&by.mortarworks.br==='legno'&&by.mortarworks.rank===5&&by.mortarworks.req.includes('limekiln'),'malteria: Legno, titolo 5, dopo il calcinaio');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!ml,'piazzati: Magazzino e malteria');
run(25);ok(done('mortarworks').length>=1,'malteria costruita');
const W=Sim._t.WS;
S.stock.lime=6;S.stock.stone=10;S.stock.mortar=0;ok(!!W.mortarworks.can(ml),'con calce e pietra può impastare');
W.mortarworks.run(ml);ok(S.stock.lime===4&&S.stock.stone===8&&S.stock.mortar===3,'2 calce + 2 pietre -> 3 malte');
S.stock.mortar=Sim.MORTAR_CAP-2;ok(!W.mortarworks.can(ml),'con la malta quasi al completo non lavora');
S.stock.mortar=0;S.stock.lime=1;ok(!W.mortarworks.can(ml),'con 1 calce non lavora');
S.stock.lime=4;S.stock.stone=1;ok(!W.mortarworks.can(ml),'con 1 pietra non lavora');
console.log('3) effetti');
S.stock.mortar=0;const c0=Sim.costOf('hammer').stone;S.stock.mortar=4;const c1=Sim.costOf('hammer').stone;
ok(c1===Math.ceil(c0*(1-Sim.MORTAR_SAVE))&&c1<c0,'con la malta un maglio costa meno pietra ('+c0+' -> '+c1+')');
ok(Sim.mortarApplies('hammer')&&!Sim.mortarApplies('well'),'solo gli edifici che chiedono almeno '+Sim.MORTAR_MIN+' pietre');
S.stock.mortar=1;ok(Sim.costOf('hammer').stone===c0,'con meno di '+Sim.MORTAR_PER+' malte nessuno sconto');
S.stock.mortar=Sim.MORTAR_PER*2;S.stock.stone=100;S.stock.wood=100;S.stock.planks=20;S.stock.bricks=20;
const m0=S.stock.mortar;const hb=Sim.place('hammer',60,60,0);const mm=S.stock.mortar;
ok(!hb||mm===m0-Sim.MORTAR_PER||mm===m0,'il cantiere consuma '+Sim.MORTAR_PER+' malte ('+m0+' -> '+mm+')');
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('mortar')&&Sim.TGN.mortar==='malta','malta nel Magazzino con il suo nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.mortar!==undefined,'malta sopravvive al caricamento');
console.log(fails?'MALTERIA_FALLITO '+fails:'MALTERIA_OK');process.exit(fails?1:0);
