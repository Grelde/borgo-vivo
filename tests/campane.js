// v126: distilleria. Vino -> acquavite; cura più in fretta col cerusico; merce di pregio.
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
const bf=put('bellfoundry',108,112);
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
ok(by.bellfoundry&&by.bellfoundry.br==='legno'&&by.bellfoundry.rank===6&&by.bellfoundry.req.includes('blastfurnace'),'fonderia di campane: Legno, titolo 6, dopo l\'altoforno');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
console.log('2) produzione');
ok(!!stM&&!!bf,'piazzati: Magazzino e fonderia di campane');
S.stock.bells=0;run(40);
ok(done('bellfoundry').length>=1&&done('bellfoundry')[0].workers.length>=1,'fonderia al lavoro');
console.log('   cicli',JSON.stringify(S.made),'campane',S.stock.bells);
ok((S.made.bellfoundry|0)>0&&(S.stock.bells|0)>0,'campane fuse: '+S.stock.bells);
ok(S.stock.bells<=Sim.BELL_CAP,'mai più di '+Sim.BELL_CAP+' campane');
const W=Sim._t.WS;
S.stock.bars=10;S.stock.charcoal=4;S.stock.bells=0;ok(!!W.bellfoundry.can(bf),'con barre e carbone può fondere');
W.bellfoundry.run(bf);ok(S.stock.bars===6&&S.stock.charcoal===2&&S.stock.bells===1,'4 barre + 2 carbone -> 1 campana');
S.stock.bells=Sim.BELL_CAP;ok(!W.bellfoundry.can(bf),'al massimo di campane non fonde più');
S.stock.bells=0;S.stock.bars=3;ok(!W.bellfoundry.can(bf),'con meno di 4 barre non fonde');
console.log('3) effetti');
S.stock.bells=0;const d0=Sim.raidPower().dv;S.stock.bells=2;const d2=Sim.raidPower().dv;
ok(Math.abs((d2-d0)-2*Sim.BELL_DEF)<1e-9||d0>=1-2*Sim.BELL_DEF,'ogni campana aggiunge '+Sim.BELL_DEF+' alla difesa ('+d0.toFixed(2)+' -> '+d2.toFixed(2)+')');
S.stock.bells=0;S.faith=100;const r0=Sim.curiaRate();S.stock.bells=3;const r3=Sim.curiaRate();
ok(r0===0||Math.abs(r3/r0-(1+3*Sim.BELL_FAVOR))<1e-9,'3 campane: Favori +'+Math.round(3*Sim.BELL_FAVOR*100)+'% (tasso '+r0.toFixed(3)+' -> '+r3.toFixed(3)+')');
console.log('4) salvataggio');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.stock.bells!==undefined,'campane sopravvivono al caricamento');
console.log(fails?'CAMPANE_FALLITO '+fails:'CAMPANE_OK');process.exit(fails?1:0);
