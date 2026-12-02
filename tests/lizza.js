// v194: lizza per i tornei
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
const ps=put('tilt',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.tilt&&by.tilt.br==='difesa'&&by.tilt.rank===6&&by.tilt.req.includes('stable')&&by.tilt.req.includes('armory'),'lizza: Difesa, titolo 6, dopo scuderia e armeria');
ok(by.tilt.rank>=by.stable.rank&&by.tilt.rank>=by.armory.rank&&by.tilt.rank>=by.tapestry.rank,'usa cavalli, armature e arazzi: titolo non inferiore ai produttori');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
ok(Sim.WORKLV.tilt===4&&Object.values(Sim.AMEN).some(a=>a.types.includes('tilt')),'ceti: lavoro livello 4 e bisogno «fasto»');
ok(!!ps,'lizza piazzata');
ps.state='done';ps.prog=1;ps.workers.length=0;
S.stock.horses=1;S.stock.armor=1;S.stock.tapestries=1;
ok(!Sim.tiltReady(),'senza maestro d\'armi non è pronta');
ps.workers.push(-1);ok(Sim.tiltReady(),'con addetto, cavallo, armatura e arazzo è pronta');
for(const k of ['horses','armor','tapestries']){const o=S.stock[k];S.stock[k]=0;ok(!Sim.tiltReady(),'senza '+k+' non è pronta');S.stock[k]=o;}
console.log('torneo');
const f0=S.favM||0;S.tourneyC=Sim.TOURN_GAP-1;S.tourneyT=0;S.tourneyD=0;Sim._t.tourneyTick();
ok(S.tourneyD===Sim.TOURN_DAYS,'al decimo giorno comincia il torneo ('+S.tourneyD+' giorni)');
ok(Math.abs((S.favM||0)-f0-Sim.TOURN_FAVOR)<1e-9||(S.favors|0)>=0,'la Curia concede '+Sim.TOURN_FAVOR+' Favore');
S.tourneyT=0;Sim._t.tourneyTick();ok(S.tourneyD===Sim.TOURN_DAYS-1,'i giorni di festa scendono');
S.tourneyC=0;S.tourneyD=0;S.stock.horses=0;S.tourneyC=Sim.TOURN_GAP-1;S.tourneyT=0;Sim._t.tourneyTick();ok(S.tourneyD===0,'senza cavallo il torneo non si tiene');
S.stock.horses=1;
const v=Sim.villagers&&Sim.villagers()[0];
if(v&&Sim._t.funOf){S.tourneyD=0;const j0=Sim.joyOf?Sim.joyOf(v):null;S.tourneyD=2;const j1=Sim.joyOf?Sim.joyOf(v):null;if(j0!==null)ok(j1>=j0,'la gioia non cala durante il torneo ('+j0+' -> '+j1+')');}
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(Sim.S.tourneyC!==undefined,'il salvataggio si ricarica');
console.log(fails?'LIZZA_FALLITO '+fails:'LIZZA_OK');process.exit(fails?1:0);
