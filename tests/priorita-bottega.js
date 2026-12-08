// v205: priorità di produzione (fabbro: armi/attrezzi, armeria: armi/armature) e armi grezze del fabbro.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['church',90,108],['store',96,98]])Sim.place(t,x,y,0);
const B=()=>[...Sim.buildings().values()];
console.log('1) selettore');
ok(Sim.PRIO.smithy&&Sim.PRIO.armory,'fabbro e armeria hanno la priorità');
const fake=t=>({id:9990,type:t,out:{tools:0}});
ok(Sim.prioOf(fake('smithy'))==='weapons','predefinito del fabbro = comportamento storico (armi prima)');
ok(Sim.prioOf({type:'smithy',prio:'xx'})==='weapons'&&Sim.prioOf({type:'smithy',prio:'tools'})==='tools','valore non valido -> predefinito');
ok(Sim.setPrio(123456,'tools')===false,'setPrio su edificio inesistente non fa nulla');
console.log('2) produzione secondo la priorità');
// una caserma che chiede armi: la creo con un blueprint saltato (stato finito) per far scattare weaponsWanted
const mk=t=>{for(let x=60;x<125;x+=3)for(let y=60;y<130;y+=3)for(const rot of [0,1,2,3]){const r=Sim.place(t,x,y,rot);if(r.ok){r.b.state='done';return r.b;}}return null;};
const bk=mk('barracks'),sm=mk('smithy'),ar=mk('armory');mk('store');for(const b of B())if(b.type==='store'||b.type==='barracks'||b.type==='plaza'||b.type==='armory')b.state='done';bk.want=4;S.stock.wood=5;S.stock.stone=0;S.stock.planks=0;S.stock.iron=0;S.stock.bars=0;for(let i=0;i<5;i++)Sim.step(0.2);S.stock.bars=10;S.stock.iron=10;
ok(!!bk&&!!sm,'piazzati caserma e fucina');
S.stock.bars=10;S.stock.iron=10;S.stock.weapons=0;S.wcrude=0;sm.out.tools=0;
const WS=Sim.WS.smithy;
ok(WS.can(sm),'il fabbro può lavorare');
sm.prio='weapons';WS.run(sm);
ok(S.stock.weapons===1&&sm.out.tools===0,'priorità armi: forgia un\'arma ('+S.stock.weapons+', attrezzi '+sm.out.tools+')');
ok((S.wcrude|0)===1,'l\'arma del fabbro è grezza (wcrude='+S.wcrude+')');
sm.prio='tools';const w0=S.stock.weapons;WS.run(sm);
ok(sm.out.tools>0&&S.stock.weapons===w0,'priorità attrezzi: fa attrezzi, non armi ('+sm.out.tools+')');
sm.out.tools=Sim.OUTCAP;WS.run(sm);
ok(S.stock.weapons===w0+1,'attrezzi pieni: passa alle armi anche con priorità attrezzi');
console.log('3) qualità e durata');
S.stock.weapons=20;S.wcrude=20;
let crude=0;for(let i=0;i<20;i++){if(Sim.takeWeapon()==='crude')crude++;}
ok(crude===20&&S.stock.weapons===0&&S.wcrude===0,'20 armi tutte grezze prese: contatori a zero ('+crude+')');
S.stock.weapons=10;S.wcrude=0;ok(Sim.takeWeapon()==='fine','arma dell\'armaiolo = buona');
S.stock.weapons=4;S.wcrude=9;ok(S.stock.weapons>=1&&Sim.takeWeapon()==='crude'&&S.wcrude===3,'wcrude non supera mai il totale');
let backC=0,backF=0;const N=4000;
for(let i=0;i<N;i++){S.stock.weapons=0;S.wcrude=0;if(Sim.giveBackWeapon(true))backC++;S.stock.weapons=0;if(Sim.giveBackWeapon(false))backF++;}
console.log('   ritorno: grezze',backC/N,'buone',backF/N);
ok(backC/N<backF/N-0.2,'le armi grezze tornano molto meno spesso di quelle dell\'armaiolo');
ok(Math.abs(backC/N-(1-Sim.CRUDE_BREAK))<0.04&&Math.abs(backF/N-(1-Sim.FINE_BREAK))<0.03,'le probabilità di rottura sono quelle dichiarate');
console.log('4) armeria: priorità armature');
ok(!!ar,'piazzata armeria');
S.stock.bars=10;S.stock.leather=10;S.stock.weapons=0;S.stock.armor=0;S.stock.planks=10;S.stock.charcoal=5;
ar.prio='armor';Sim.WS.armory.run(ar);
ok((S.stock.armor|0)===1&&S.stock.weapons===0,'priorità armature: forgia un\'armatura anche senza armi sufficienti');
ar.prio='weapons';S.stock.armor=0;S.wcrude=0;S.stock.weapons=0;Sim.WS.armory.run(ar);
ok((S.stock.armor|0)===0&&S.stock.weapons>0,'priorità armi: prima le armi');
ok((S.wcrude|0)===0||S.wcrude<S.stock.weapons,'le armi dell\'armaiolo non sono grezze');
console.log(fails?'PRIORITA_FALLITO '+fails:'PRIORITA_OK');process.exit(fails?1:0);
