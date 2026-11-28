// v110: governo del villaggio. Due editti nel ramo «Editti del Re»:
//  - Banalità del forno e del mulino (titolo 4): un canone al giorno per ogni mulino/forno con addetti, ma tutti -4 di contentezza.
//  - Corte del villaggio e gogna (titolo 3): litigiosi e brontoloni adulti pagano 1 argento al giorno; gli effetti del loro carattere sul vicinato si attenuano; tutti -1 per il disagio.
const Sim=require('../src/sim.js');const S=Sim.S;const T=Sim._t;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const run=sec=>{const k=Math.round(sec/0.2);for(let i=0;i<k;i++)Sim.step(0.2);};
const put=(type,cx,cy)=>{for(let d=0;d<=40;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d){const q=Sim.place(type,cx+dx,cy+dy,0);if(q.ok){T.finish(q.b);return q.b;}}return null;};
const rich=()=>{S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,300);S.stock.planks=Math.max(S.stock.planks,80);S.stock.lime=Math.max(S.stock.lime,80);S.coins=Math.max(S.coins,500);};
const finishHouses=()=>{for(const b of [...Sim.buildings().values()])if(b.type==='house'&&b.state==='site')T.finish(b);};

// 1) editti nell'albero
{const e1=Sim.PROJ.find(p=>p.id==='e_court'),e2=Sim.PROJ.find(p=>p.id==='e_banalities');
 ok(e1&&e1.br==='editti'&&e1.rank===3&&e1.ed==='court','la corte è un editto del titolo 3');
 ok(e2&&e2.br==='editti'&&e2.rank===4&&e2.ed==='banalities','le banalità sono un editto del titolo 4');
 Math.random=mulberry(5);Sim.init(7,'lake',undefined,{story:true});
 ok(S.edicts.banalities===false&&S.edicts.court===false,'all\'inizio gli editti sono ritirati');
 ok(!Sim.setEdict('court',true)&&!Sim.setEdict('banalities',true),'finché non sono comprati non si emanano');
 S.rank=4;rich();const r1=Sim.buyProject('e_court'),r2=Sim.buyProject('e_banalities');
 ok(r1.ok&&r2.ok,'si comprano con legno e pietra ('+(r1.msg||'')+' '+(r2.msg||'')+')');
 ok(Sim.setEdict('court',true)&&S.edicts.court&&Sim.setEdict('court',false)&&!S.edicts.court,'la corte si emana e si ritira');}

// 2) canone: solo mulino e forno con addetti
Sim.init(7,'lake');rich();
Sim.paintDistrict(80,80,112,108,1);run(1);for(let k=0;k<4;k++){run(150);finishHouses();}
ok(Sim.banalityFee()===0,'senza mulino né forno il canone è 0');
const mill=put('mill',96,96),bak=put('bakery',110,96);
ok(mill&&bak,'mulino e forno piazzati');
mill.workers.length=0;bak.workers.length=0;
ok(Sim.banalityFee()===0,'senza addetti il canone è 0');
mill.workers.push(Sim.villagers()[1].id);ok(Sim.banalityFee()===Sim.BANAL_FEE.mill,'mulino con addetti: '+Sim.BANAL_FEE.mill);
bak.workers.push(Sim.villagers()[2].id);ok(Sim.banalityFee()===Sim.BANAL_FEE.mill+Sim.BANAL_FEE.bakery,'più il forno: '+(Sim.BANAL_FEE.mill+Sim.BANAL_FEE.bakery));
{const c0=S.coins,f0=S.fin.fees|0;S.edicts.banalities=false;T.govDayTick(2);ok(S.coins===c0&&(S.fin.fees|0)===f0,'senza l\'editto nessun canone');
 S.edicts.banalities=true;T.govDayTick(2);const fee=2*(Sim.BANAL_FEE.mill+Sim.BANAL_FEE.bakery);
 ok(S.coins===c0+fee&&S.fin.fees-f0===fee,'con l\'editto il canone di 2 giorni entra in cassa e nel registro ('+(S.coins-c0)+')');}

// 3) corte: multe ai caratteri difficili (solo adulti)
{S.edicts.banalities=false;const vs=Sim.villagers();vs.forEach(v=>{v.trait=null;});
 ok(Sim.courtFines()===0,'senza litigiosi né brontoloni niente multe');
 vs[0].trait='litigioso';vs[1].trait='brontolone';vs[2].trait='litigioso';vs[2].child=true;
 ok(Sim.courtFines()===2*Sim.COURT_FINE,'due adulti difficili, il bambino non paga ('+Sim.courtFines()+')');
 const c0=S.coins,f0=S.fin.fines|0;S.edicts.court=false;T.govDayTick(1);ok(S.coins===c0,'senza corte nessuna multa');
 S.edicts.court=true;T.govDayTick(1);ok(S.coins===c0+2*Sim.COURT_FINE&&S.fin.fines-f0===2*Sim.COURT_FINE,'con la corte le multe entrano in cassa');
 vs[2].child=false;vs[2].trait=null;}

// 4) contentezza (joyOf)
{const vs=Sim.villagers(),v=vs.find(x=>!x.child&&x.home);vs.forEach(x=>{x.trait=null;});
 S.edicts.banalities=false;S.edicts.court=false;const j0=Sim.joyOf?Sim.joyOf(v):T.joyOf(v);const J=T.joyOf;
 const base=J(v);
 S.edicts.banalities=true;const jb=J(v);S.edicts.banalities=false;
 S.edicts.court=true;const jc=J(v);S.edicts.court=false;
 ok(base-jb===Sim.BANAL_JOY||base<=Sim.BANAL_JOY,'banalità: -'+Sim.BANAL_JOY+' a tutti ('+base+' → '+jb+')');
 ok(base-jc===Sim.COURT_UNEASE||base<=Sim.COURT_UNEASE,'corte: -'+Sim.COURT_UNEASE+' di disagio ('+base+' → '+jc+')');
 // un brontolone sta meglio (meno scontento) con la corte; un litigioso pure
 v.trait='brontolone';const b0=J(v);S.edicts.court=true;const b1=J(v);S.edicts.court=false;
 ok(b1>b0||b0<=18,'il brontolone con la corte pesa meno su se stesso ('+b0+' → '+b1+')');
 v.trait='litigioso';const l0=J(v);S.edicts.court=true;const l1=J(v);S.edicts.court=false;
 ok(l1>=l0||l0<=6,'il litigioso con la corte pesa meno ('+l0+' → '+l1+')');
 v.trait=null;
 // il vicinato di un litigioso soffre meno: due abitanti della stessa casa
 const h=Sim.buildings().get(v.home);const mate=h&&h.members.map(id=>Sim.villagers().find(q=>q.id===id)).find(q=>q&&q.id!==v.id);
 if(mate){mate.trait='litigioso';const n0=J(v);S.edicts.court=true;const n1=J(v);S.edicts.court=false;mate.trait=null;
  ok(n1-n0>=-Sim.COURT_UNEASE+3-0||n0<=6,'chi vive con un litigioso soffre meno con la corte ('+n0+' → '+n1+')');}
 else ok(true,'(nessun coabitante per il controllo sul vicinato)');}

// 5) salvataggio
{S.edicts.banalities=true;S.edicts.court=true;S.fin.fees=40;S.fin.fines=7;const d=JSON.parse(JSON.stringify(Sim.exportState()));
 Sim.init(3,'lake');Sim.importState(d);
 ok(Sim.S.edicts.banalities&&Sim.S.edicts.court&&Sim.S.fin.fees===40&&Sim.S.fin.fines===7,'editti e registro sopravvivono al salvataggio');
 delete d.S.edicts.banalities;delete d.S.edicts.court;delete d.S.fin.fees;delete d.S.fin.fines;Sim.importState(d);
 ok(Sim.S.edicts.banalities===false&&Sim.S.edicts.court===false&&Sim.S.fin.fees===0&&Sim.S.fin.fines===0,'un vecchio salvataggio riceve i valori di default');}

console.log(fail?('FALLITI '+fail+' su '+n):('OK: '+n+' controlli'));process.exit(fail?1:0);
