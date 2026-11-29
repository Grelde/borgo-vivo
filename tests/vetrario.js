// v152: vetrario (vetrate istoriate)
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
const sg=put('stainedglass',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.stainedglass&&by.stainedglass.br==='chiesa'&&by.stainedglass.rank===6&&by.stainedglass.req.includes('abbey'),'vetrario: Chiesa, titolo 6, dopo l\'abbazia');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!sg,'piazzati: Magazzino e vetrario');
run(25);ok(done('stainedglass').length>=1,'vetrario costruito');
const W=Sim._t.WS;
S.stock.glass=6;S.stock.charcoal=3;S.stock.stained=0;ok(!!W.stainedglass.can(sg),'con vetri e carbone può assemblare');
W.stainedglass.run(sg);ok(S.stock.glass===3&&S.stock.charcoal===2&&S.stock.stained===1,'3 vetri + 1 carbone -> 1 vetrata');
S.stock.stained=Sim.STAIN_CAP;ok(!W.stainedglass.can(sg),'con le vetrate al completo non lavora');
S.stock.stained=0;S.stock.glass=2;ok(!W.stainedglass.can(sg),'con 2 vetri non lavora');
S.stock.glass=6;S.stock.charcoal=0;ok(!W.stainedglass.can(sg),'senza carbone non lavora');
console.log('3) effetti');
S.faith=90;S.stock.stained=0;const c0=Sim.curiaRate();S.stock.stained=Sim.STAIN_CAP;const c1=Sim.curiaRate();
ok(c1>c0||c0===0,'le vetrate aumentano i Favori ('+c0.toFixed(3)+' -> '+c1.toFixed(3)+')');
if(c0>0)ok(Math.abs(c1/c0-(1+Sim.STAIN_FAVOR*Sim.STAIN_CAP))<1e-6,'+6% per vetrata');
const v=Sim.villagers().find(x=>x.home);const h=Sim.buildings().get(v.home);const lv=h.level,fl=h.flags.church,nc=v.n.church,wl=h.well;h.well=10;
h.level=2;h.flags.church=true;v.n.church=80;S.stock.stained=0;const j0=Sim._t.joyOf(v);S.stock.stained=Sim.STAIN_CAP;const j1=Sim._t.joyOf(v);
ok(j1>j0,'chi va in chiesa è più contento ('+j0.toFixed(1)+' -> '+j1.toFixed(1)+')');
v.n.church=0;S.stock.stained=0;const k0=Sim._t.joyOf(v);S.stock.stained=Sim.STAIN_CAP;ok(Sim._t.joyOf(v)===k0,'chi non va in chiesa: nessun effetto');
h.level=lv;h.flags.church=fl;v.n.church=nc;h.well=wl;
console.log('4) commercio');
ok(Sim.STORE_KEYS.includes('stained')&&Sim.TGN.stained==='vetrate istoriate','vetrate nel Magazzino con il loro nome');
console.log('5) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.stained!==undefined,'vetrate sopravvivono al caricamento');
console.log(fails?'VETRARIO_FALLITO '+fails:'VETRARIO_OK');process.exit(fails?1:0);
