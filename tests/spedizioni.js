// v139: Soccorso ai paesi vicini. Richieste di aiuto dal titolo 4, guerrieri che escono dal borgo, ritorno con ricompensa o perdite, fama.
// Deterministico: Math.random è sostituito da un generatore a seme fisso (o da una sequenza scritta a mano dove serve).
const Sim=require('../src/sim.js');const S=Sim.S;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const run=(sec,dt=0.2)=>{for(let i=0;i<sec/dt;i++)Sim.step(dt);};
const mil=side=>Sim.guests().filter(g=>g.mil&&(!side||g.side===side));
const built=(type,cx,cy)=>{for(let d=0;d<=30;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d&&Sim.canPlace(type,cx+dx,cy+dy,0)===''){return Sim._t.addBuilding(type,cx+dx,cy+dy,true,{rot:0});}return null;};
// borgo di prova: un vero villaggio fatto crescere una volta sola (distretto, magazzino, qualche giorno), poi ricaricato identico a ogni prova
let BASE=null;
const hold=()=>{S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,200);};
const baseTown=()=>{
  if(BASE)return BASE;
  Math.random=mulberry(77);Sim.init(7,'lake',undefined,{story:true});S.rank=4;S.stock.wood=500;S.stock.stone=300;
  Sim.paintDistrict(78,78,111,108,1);built('store',93,70);
  for(let i=0;i<10*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}
  BASE=JSON.stringify(Sim.exportState());
  return BASE;
};
const adultsN=()=>Sim.villagers().filter(v=>!v.child).length;
const town=seed=>{
  const j=baseTown();Math.random=mulberry(seed*7919+13);Sim.init(1,'river');Sim.importState(JSON.parse(j));
  S.rank=4;S.stock.wood=500;S.stock.stone=300;S.raid.next=0;S.raid.seq=0;S.raid.arm=1;
  for(const g of Sim.guests().filter(g=>g.mil))Sim.guests().splice(Sim.guests().indexOf(g),1);
};
// aspetta la notte e la prima banda di briganti; ritorna quando ci sono briganti in campo
const waitBand=(max=Sim.DAY*3)=>{let t=0;while(!mil('raid').length&&t<max){Sim.step(0.2);t+=0.2;}return mil('raid').length>0;};
// aspetta che ogni scontro già in corso finisca (il borgo di prova può avere una banda in arrivo) e che la caserma sia di nuovo al completo
const calm=(b,k=2)=>{let g=0;while((mil().length||Sim.villagers().some(v=>v.state==='war')||b.workers.length<k)&&g++<9000)Sim.step(0.2);S.raid.next=Sim.DAY*400;for(const id of b.workers){const v=Sim.villagers().find(x=>x.id===id);if(v){v.hp=100;v.ill=null;}}}; // a fine calma i guerrieri sono in forze (un'incursione precedente può averli feriti)

// sequenza di numeri "casuali" scritta a mano; finita la sequenza ripete l'ultimo
const seq=(...a)=>{let i=0;return()=>a[Math.min(i++,a.length-1)];};
const openRoute=id=>{const r=S.routes.find(x=>x.id===id);r.open=true;return r;};

console.log('1) costanti e stato iniziale');
ok(Sim.AID_RANK===4,'le richieste di aiuto cominciano dal titolo 4');
ok(Sim.fameBonus()===0,'senza fama nessun bonus');
S.fame=10;ok(near(Sim.fameBonus(),0.1),'10 di fama = +10% famiglie');S.fame=1000;ok(near(Sim.fameBonus(),0.3),'il bonus ha un tetto (+30%)');S.fame=0;

console.log('2) una richiesta arriva solo con titolo, Caserma con guerrieri e una rotta aperta');
town(41);
const b1=built('barracks',72,93);
let wk=0;while(b1.workers.length<2&&wk<150){Sim.step(0.2);wk+=0.2;}
calm(b1);S.aid.calls.length=0;S.aid.next=1;
openRoute('n');
S.rank=3;Sim._t.aidTick();ok(!S.aid.calls.length,'sotto il titolo 4 nessuna richiesta');
S.rank=4;for(const r of S.routes)r.open=false;Sim._t.aidTick();ok(!S.aid.calls.length,'senza rotte aperte nessuna richiesta');
openRoute('n');S.aid.next=1;Sim._t.aidTick();
ok(S.aid.calls.length===1,'con titolo, guerrieri e rotta aperta arriva una richiesta');
const c1=S.aid.calls[0];
ok(c1.town==='n'&&c1.need>=1&&c1.need<=b1.workers.length&&c1.days>=2&&c1.days<=3&&(c1.coins>0)!==(c1.fame>0),'richiesta ben formata: '+Sim.aidText(c1));
Sim._t.aidTick();ok(S.aid.calls.length===1,'una sola richiesta alla volta');
S.t=c1.exp+1;Sim._t.aidTick();ok(!S.aid.calls.length,'senza risposta la richiesta scade');

console.log('3) rifiutare non costa nulla; accettare porta via i guerrieri più forti');
S.aid.calls.length=0;S.aid.next=1;Sim._t.aidTick();
const c2=S.aid.calls[0];ok(Sim.refuseAid(c2.id).ok&&!S.aid.calls.length,'rifiuto');
ok(!Sim.refuseAid(c2.id).ok,'rifiutare di nuovo dà errore');
const [wa,wb]=b1.workers.map(id=>Sim.villagers().find(v=>v.id===id));
wa.svc=Sim.MIL_AT[2]+1;wb.svc=0;S.stock.weapons=1;S.stock.armor=1;
S.aid.calls.length=0;const call={id:99,town:'n',need:1,days:2,dif:1,diff:1.6,coins:50,fame:0,exp:S.t+Sim.DAY};S.aid.calls.push(call);
const w0=S.stock.weapons,ar0=S.stock.armor;
const r3=Sim.acceptAid(99);ok(r3.ok,'accettata: '+r3.msg);
ok(wa.state==='away'&&wb.state!=='away','parte il veterano (il più forte), resta la recluta');
ok(S.stock.weapons===w0-1&&S.stock.armor===ar0-1,'prende con sé arma e armatura');
ok(S.aid.away.length===1&&!S.aid.calls.length,'la missione è in corso');
ok(b1.workers.length===2&&wa.job===b1.id,'il posto in Caserma resta suo');
ok(/missione/i.test(Sim.roleText(wa)),'il mestiere dice che è in missione: '+Sim.roleText(wa));
ok(Sim.aidStatus().includes('In missione: 1'),'la scheda della Caserma lo mostra');
const outs=mil('mine').filter(g=>g.exp);ok(outs.length===1,'una figura esce dal borgo');
run(60);
ok(!mil('mine').some(g=>g.exp),'la figura sparisce al bordo del borgo');
ok(wa.state==='away'&&wa.inside,'l\'abitante resta in missione (invisibile)');

console.log('4) in missione non scende in campo; non parte se il borgo è sotto attacco o mancano guerrieri');
S.raid.next=1;ok(waitBand(),'arrivano i briganti');run(3);
ok(wa.state==='away'&&!mil('mine').some(g=>g.vid===wa.id),'l\'assente non combatte');
S.aid.calls.push({id:100,town:'n',need:1,days:2,dif:1,diff:1.6,coins:20,fame:0,exp:S.t+Sim.DAY});
ok(!Sim.acceptAid(100).ok&&/attacco/.test(Sim.acceptAid(100).msg),'sotto attacco nessuno parte');
guard=0;var guard;while((mil().length||Sim.villagers().some(v=>v.state==='war'))&&guard++<9000)Sim.step(0.2);
S.aid.calls.length=0;S.aid.calls.push({id:101,town:'n',need:5,days:2,dif:1,diff:8,coins:20,fame:0,exp:S.t+Sim.DAY});
ok(!Sim.acceptAid(101).ok,'senza abbastanza guerrieri non si parte ('+Sim.acceptAid(101).msg+')');
S.aid.calls.length=0;

console.log('5) rientro con successo: ricompensa, esperienza, equipaggiamento di ritorno');
const m=S.aid.away[0];m.ret=S.t-1;const coins0=S.coins,bt0=wa.bt|0;
Math.random=seq(0.01,0.99,0.99,0.5,0.5,0.5); // vittoria, nessun morto, nessun ferito
Sim._t.aidTick();Sim.step(0.2);
ok(S.aid.won===1&&S.aid.away.length===0,'la missione è conclusa con successo');
ok(S.coins===coins0+50,'le monete della ricompensa sono in cassa ('+(S.coins-coins0)+')');
ok(mil('mine').some(g=>g.vid===wa.id&&!g.exp),'il guerriero rientra a piedi');
guard=0;while(mil('mine').length&&guard++<6000)Sim.step(0.2);
ok(wa.state!=='away'&&!wa.inside,'è di nuovo in paese ('+wa.state+')');
ok((wa.bt|0)===bt0+1,'la missione vale come battaglia superata');
ok(S.stock.weapons>=w0&&S.stock.armor>=ar0,'arma e armatura tornano in magazzino (armi '+S.stock.weapons+', erano '+w0+'; armature '+S.stock.armor+', erano '+ar0+'; il fabbro del borgo può forgiarne altre)');
ok(wa.job===b1.id,'ha ancora il suo posto in Caserma');
Math.random=mulberry(77);

console.log('6) ricompensa in fama; fallimento: nessuna ricompensa, fama -1, feriti o caduti');
S.aid.calls.push({id:102,town:'n',need:1,days:2,dif:0,diff:1,coins:0,fame:4,exp:S.t+Sim.DAY});
ok(Sim.acceptAid(102).ok,'seconda missione');
S.aid.away[0].ret=S.t-1;
const fame0=S.fame;Math.random=seq(0.01,0.99,0.99,0.5);Sim._t.aidTick();Sim.step(0.2);
ok(S.fame===fame0+4,'la fama cresce ('+S.fame+')');
ok(Sim.fameBonus()>0,'e dà un bonus alle famiglie in arrivo');
guard=0;while(mil('mine').length&&guard++<6000)Sim.step(0.2);
S.aid.calls.push({id:103,town:'n',need:1,days:2,dif:2,diff:9,coins:80,fame:0,exp:S.t+Sim.DAY});
ok(Sim.acceptAid(103).ok,'terza missione, difficilissima');
const coins1=S.coins,fame1=S.fame;S.aid.away[0].ret=S.t-1;
Math.random=seq(0.99,0.99,0.01,0.5,0.5); // sconfitta, nessun morto, ferito
Sim._t.aidTick();Sim.step(0.2);
ok(S.aid.lost===1&&S.coins===coins1&&S.fame===fame1-1,'fallita: niente monete, fama -1');
guard=0;while(mil('mine').length&&guard++<6000)Sim.step(0.2);
ok(Sim.villagers().filter(v=>v.id===wa.id).length===1&&wa.hp<100,'il guerriero è tornato ferito (salute '+wa.hp+')');
S.aid.calls.push({id:104,town:'n',need:1,days:2,dif:2,diff:9,coins:80,fame:0,exp:S.t+Sim.DAY});
Math.random=mulberry(78);wa.hp=100;
ok(Sim.acceptAid(104).ok,'quarta missione');
S.aid.away[0].ret=S.t-1;const pop0=Sim.villagers().length,fell0=S.aid.fell;
Math.random=seq(0.99,0.01); // sconfitta e caduto
Sim._t.aidTick();Sim.step(0.2);
ok(Sim.villagers().length===pop0-1&&S.aid.fell===fell0+1,'il guerriero caduto non torna e muore davvero');
Math.random=mulberry(79);

console.log('7) salvataggio in missione e perdita della Caserma');
town(43);
const b2=built('barracks',72,93);wk=0;while(b2.workers.length<2&&wk<150){Sim.step(0.2);wk+=0.2;}
calm(b2);S.rank=4;S.aid.calls.length=0;
S.aid.calls.push({id:200,town:'e',need:1,days:2,dif:1,diff:1.6,coins:30,fame:0,exp:S.t+Sim.DAY});
ok(Sim.acceptAid(200).ok,'missione prima del salvataggio');
const away1=Sim.villagers().find(v=>v.state==='away'),aid1=away1.id;
const js=JSON.stringify(Sim.exportState());Sim.init(1,'river');Sim.importState(JSON.parse(js));
const v1=Sim.villagers().find(v=>v.id===aid1);
ok(v1&&v1.state==='away'&&S.aid.away.length===1,'il salvataggio conserva la missione');
S.aid.away[0].ret=S.t-1;Math.random=seq(0.01,0.99,0.99,0.5);Sim._t.aidTick();Math.random=mulberry(80);
run(2);guard=0;while(Sim.guests().some(g=>g.mil)&&guard++<6000)Sim.step(0.2);
ok(S.aid.won===1&&v1.state!=='away'&&v1.state!=='war','la partita ricaricata riporta a casa il guerriero ('+v1.state+')');
{const old=JSON.parse(js);delete old.S.aid;delete old.S.fame;Sim.init(1,'river');Sim.importState(old);ok(S.fame===0&&S.aid&&Array.isArray(S.aid.calls)&&Array.isArray(S.aid.away),'un vecchio salvataggio senza spedizioni riparte pulito');
 run(2);const orphan=Sim.villagers().find(v=>v.state==='away');ok(!orphan,'nessun abitante resta bloccato in missione');}
// un abitante "in missione" senza missione registrata (salvataggio rovinato) viene liberato
{town(45);const bb=built('barracks',72,93);let w2=0;while(bb.workers.length<1&&w2<150){Sim.step(0.2);w2+=0.2;}
 calm(bb,1);const v=Sim.villagers().find(x=>x.id===bb.workers[0]);v.state='away';v.inside=true;run(1);
 ok(v.state!=='away','un "in missione" orfano viene liberato ('+v.state+')');}

console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
