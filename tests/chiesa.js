// v93: Chiesa, Diocesi e Favore.
// 1) all'inizio c'è un monaco istruito, senza famiglia; la prima chiesa lo accoglie
// 2) una chiesa senza prete non conta per le case; la seconda chiesa riceve dalla Diocesi un'offerta di prete a pagamento (accetta/rifiuta)
// 3) chiesa demolita: il monaco passa a un'altra chiesa con un posto; morto il prete: nuova proposta della Diocesi
// 4) messi della diocesi vicina: richieste proporzionate al titolo del paese; aiutarli dà Favore; rifiutare allunga i tempi
// 5) il Favore si spende in materiali o nell'albero sacerdotale (ramo «Chiesa e monasteri»); decima e monaci lo producono
// 6) salvataggio e caricamento mantengono clero, proposte e Favore
const Sim=require('../src/sim.js');const S=Sim.S;const T=Sim._t;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const run=(sec)=>{const k=Math.round(sec/0.2);for(let i=0;i<k;i++)Sim.step(0.2);};
const day=d=>run(Sim.DAY*d);
const put=(type,cx,cy)=>{for(let d=0;d<=40;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d){const q=Sim.place(type,cx+dx,cy+dy,0);if(q.ok){T.finish(q.b);return q.b;}}return null;};
const rich=()=>{S.stock.wood=Math.max(S.stock.wood,80);S.stock.stone=Math.max(S.stock.stone,80);S.stock.planks=Math.max(S.stock.planks,40);S.stock.lime=Math.max(S.stock.lime,40);S.coins=Math.max(S.coins,500);};
const clergy=()=>Sim.villagers().filter(v=>v.cleric);
const done=t=>[...Sim.buildings().values()].filter(b=>b.type===t&&b.state==='done');
const fresh=seed=>{Math.random=mulberry(seed*7919+3);Sim.init(seed,'lake');rich();S.edicts.noImmig=true;};
const tick=()=>Sim.step(1.05);   // un tick1
const finishHouses=()=>{for(const b of [...Sim.buildings().values()])if(b.type==='house'&&b.state==='site')T.finish(b);};

// 1) monaco iniziale
fresh(7);
{const c=clergy();ok(c.length===1,'un solo religioso all\'inizio ('+c.length+')');
 const m=c[0];ok(m&&m.cleric==='monk'&&m.schooled&&m.sex==='M'&&/^Fra /.test(m.name),'il monaco è istruito, uomo, "Fra …"');
 ok(Sim.villagers().length===3,'restano tre abitanti in tutto');}

// 2) prima chiesa: il monaco prende servizio; senza prete la chiesa non conta
fresh(7);
Sim.paintDistrict(80,80,112,108,1);run(1);
for(let k=0;k<6;k++){run(Sim.DAY*0.5);finishHouses();}
const ch1=put('church',100,100);ok(!!ch1,'prima chiesa piazzata');
run(3);
ok(ch1.workers.length===1,'il monaco prende servizio nella prima chiesa ('+ch1.workers.length+')');
{const m=clergy()[0];ok(m&&m.job===ch1.id&&m.trade==='church','il monaco ha il mestiere di prete');}
ok(Sim.staffed('church'),'chiesa servita');
ok(S.dio.off.length===0,'nessuna offerta finché il monaco basta');

// seconda chiesa: arriva un'offerta della Diocesi
const ch2=put('church',120,100);ok(!!ch2,'seconda chiesa piazzata');
for(let i=0;i<4;i++)tick();
ok(ch2.workers.length===0,'la seconda chiesa è vuota (niente clero libero)');
ok(S.dio.off.length===1&&S.dio.off[0].kind==='priest'&&S.dio.off[0].ch===ch2.id&&S.dio.off[0].cost===Sim.PRIEST_COST,'la Diocesi propone un prete a pagamento per la seconda chiesa');
// rifiuto: il prete non arriva e la Diocesi riprova dopo un po'
{const id=S.dio.off[0].id;const r=Sim.refuseOffer(id);ok(r.ok&&S.dio.off.length===0&&S.dio.refused===1,'rifiutare è possibile');
 for(let i=0;i<4;i++)tick();ok(S.dio.off.length===0,'subito dopo il rifiuto non arriva una nuova offerta');
 day(2.2);for(let i=0;i<3;i++)tick();ok(S.dio.off.length===1,'dopo un paio di giorni la Diocesi riprova');}
// accetta senza soldi: rifiutato; poi con i soldi: il prete arriva ed è istruito
{const o=S.dio.off[0];const c0=S.coins;S.coins=5;const r1=Sim.acceptOffer(o.id);ok(!r1.ok,'senza soldi non si accetta');S.coins=c0;
 ok(done('house').some(h=>h.members.length<Sim.capOf(h)),'c\'è una casa con un posto libero');
 const r=Sim.acceptOffer(o.id);ok(r.ok,'accettando il prete arriva ('+(r.msg||'')+')');
 ok(S.coins===c0-Sim.PRIEST_COST,'costo di '+Sim.PRIEST_COST+' scalato');
 ok(ch2.workers.length===1,'il prete prende subito servizio nella seconda chiesa');
 const p=r.v;ok(p&&p.cleric==='priest'&&p.schooled&&/^Don /.test(p.name),'prete istruito, "Don …"');
 ok(clergy().length===2,'ora i religiosi sono due');}

// 3) demolizione della prima chiesa: il monaco passa a un'altra chiesa con posto libero
{const monk=clergy().find(v=>v.cleric==='monk');
 const priest=clergy().find(v=>v.cleric==='priest');
 T.killV(priest,'ill');                       // il prete della seconda chiesa muore
 ok(ch2.workers.length===0,'morto il prete la seconda chiesa è vuota');
 Sim.demolishAt(ch1.cell%Sim.N,(ch1.cell/Sim.N)|0);
 ok(!Sim.buildings().get(ch1.id),'prima chiesa demolita');
 for(let i=0;i<6;i++)tick();
 ok(ch2.workers.length===1&&ch2.workers[0]===monk.id,'il monaco ha preso il posto vacante nell\'altra chiesa (workers '+ch2.workers+', monaco '+monk.id+' job '+monk.job+' stato '+monk.state+' in vita '+Sim.villagers().includes(monk)+')');
 ok(S.dio.off.length===0,'nessuna offerta superflua: il posto è già coperto');}
// morto il monaco (unico religioso): posto vuoto → nuova proposta
{const monk=clergy()[0];T.killV(monk,'ill');ok(clergy().length===0,'nessun religioso rimasto');
 for(let i=0;i<4;i++)tick();
 ok(S.dio.off.length===1&&S.dio.off[0].ch===ch2.id,'posto vuoto: la Diocesi propone un nuovo prete');
 ok(!Sim.staffed('church'),'chiesa vuota: non conta');
 // una proposta non accettata scade
 day(3.2);for(let i=0;i<2;i++)tick();ok(S.dio.off.length<=1,'la proposta scaduta viene ritirata (o rinnovata, mai due insieme)');}

// 4) messi: richieste coerenti con il titolo
{const rankOf=(rank,N)=>{const ks=new Set();S.story=true;S.rank=rank;
   for(let i=0;i<N;i++){S.dio.req=[];S.dio.rNext=0.5;S.dio.off=[];tick();for(const q of S.dio.req)ks.add(q.k);}
   S.story=false;S.rank=0;return ks;};
 // serve una chiesa servita perché arrivino i messi
 const a=Sim.acceptOffer(S.dio.off[0]?S.dio.off[0].id:-1);
 if(!Sim.staffed('church')){S.dio.off=[{id:999,ch:ch2.id,kind:'priest',cost:Sim.PRIEST_COST,exp:S.t+1e6}];Sim.acceptOffer(999);}
 ok(Sim.staffed('church'),'chiesa di nuovo servita');
 const k1=rankOf(1,25);ok([...k1].every(k=>k==='wood'||k==='stone'),'a un piccolo villaggio chiedono solo legname e pietra: '+[...k1].join(','));
 const k5=rankOf(5,60);ok(k5.has('weapons')||k5.has('bars')||k5.has('cured'),'a un paese grande chiedono anche cose più impegnative: '+[...k5].join(','));
 const k3=rankOf(3,60);ok(!k3.has('weapons')&&!k3.has('bars'),'ma niente armi né ferro prima del titolo giusto: '+[...k3].join(','));
 // accettare dà Favore e toglie la merce
 S.dio.req=[];S.dio.rNext=0.5;tick();
 const q=S.dio.req[0];ok(!!q,'un messo bussa');
 S.stock[q.k]=q.qty-1;const r0=Sim.acceptRequest(q.id);ok(!r0.ok,'senza la merce non si aiuta');
 S.stock[q.k]=q.qty+5;const f0=S.dio.favor,s0=S.stock[q.k];const r1=Sim.acceptRequest(q.id);
 ok(r1.ok&&S.dio.favor===f0+q.fav&&S.stock[q.k]===s0-q.qty,'aiutare dà '+q.fav+' Favore e toglie '+q.qty+' '+q.k);
 // rifiutare allunga i tempi
 S.dio.req=[];S.dio.rNext=0.5;tick();const q2=S.dio.req[0];const c0=S.dio.cold;Sim.refuseRequest(q2.id);ok(S.dio.cold===c0+1,'rifiutare raffredda la Diocesi');
 S.dio.cold=0;}

// 5) Favore: materiali e albero
{S.dio.favor=3;S.stock.wood=10;const f=S.dio.favor;const r=Sim.favorExchange('wood');ok(r.ok&&S.dio.favor===f-1&&S.stock.wood>10,'1 Favore → legno');
 ok(!Sim.favorExchange('iron').ok,'merce non in vendita rifiutata');
 S.dio.favor=0;ok(!Sim.favorExchange('stone').ok,'senza Favore niente scambio');
 // albero sacerdotale
 S.story=true;S.rank=2;S.proj={};S.stock.wood=50;S.dio.favor=1;
 ok(Sim.projectState('c_alms').miss.includes('favor'),'manca il Favore');
 ok(!Sim.buyProject('c_alms').ok,'senza Favore non si compra');
 S.dio.favor=2;const rb=Sim.buyProject('c_alms');ok(rb.ok&&S.dio.favor===0&&S.proj.c_alms,'elemosina comprata con 2 Favore');
 S.dio.favor=3;ok(!Sim.buyProject('monastery').ok,'il monastero chiede il titolo di Borgo');
 S.rank=3;S.stock.stone=50;ok(Sim.buyProject('monastery').ok&&S.proj.monastery,'monastero comprato a titolo 3 con il suo prerequisito');
 ok(Sim.BRANCHES.some(b=>b.id==='clero')&&Sim.PROJ.filter(p=>p.br==='clero').length>=5,'ramo "Chiesa e monasteri" presente');
 S.story=false;S.rank=0;}

// monastero: monaci a pagamento, Favore al giorno, infermeria
{rich();S.dio.pNext=0;const mon=put('monastery',100,120);ok(!!mon,'monastero piazzato');
 for(let i=0;i<4;i++)tick();
 ok(S.dio.off.some(o=>o.ch===mon.id&&o.kind==='monk'),'la Diocesi propone monaci per il monastero');
 const o=S.dio.off.find(x=>x.ch===mon.id);S.coins=500;
 ok(Sim.acceptOffer(o.id).ok&&mon.workers.length===1,'monaco assunto dal monastero');
 const f0=S.dio.favor;day(1.1);ok(S.dio.favor>f0,'il monastero porta Favore ogni giorno ('+f0+' → '+S.dio.favor+')');}

// decima: una chiesa servita + paese di almeno 8 abitanti, ogni 7 giorni
{fresh(11);Sim.paintDistrict(80,80,112,108,1);
 const c=put('church',100,100);for(let i=0;i<5;i++)for(const v of Sim.villagers())void v;
 S.edicts.noImmig=false;day(10);
 ok(Sim.villagers().length>=8,'il paese è cresciuto ('+Sim.villagers().length+')');
 ok(c.workers.length===1,'la chiesa è servita');
 day(8);ok(S.dio.tithe>=1&&S.dio.favor>=1,'la decima ha dato Favore ('+S.dio.tithe+')');}

// 6) salvataggio
{fresh(5);Sim.paintDistrict(80,80,112,108,1);put('church',100,100);run(3);
 S.dio.favor=4.5;S.dio.off=[{id:7,ch:1,kind:'priest',cost:25,exp:S.t+100}];S.dio.req=[{id:8,k:'wood',qty:12,fav:1,why:'x',from:'Valmora',exp:S.t+100}];
 const d=JSON.parse(JSON.stringify(Sim.exportState()));
 Sim.init(9,'lake');ok(Sim.S.dio.favor===0,'init azzera il Favore');
 Sim.importState(d);
 ok(Sim.S.dio.favor===4.5&&Sim.S.dio.off.length===1&&Sim.S.dio.req.length===1,'Favore, offerte e messi sopravvivono al salvataggio');
 ok(clergy().length===1&&clergy()[0].cleric==='monk','il monaco sopravvive al salvataggio');
 // vecchio salvataggio senza S.dio
 delete d.S.dio;Sim.importState(d);ok(Sim.S.dio&&Sim.S.dio.favor===0&&Array.isArray(Sim.S.dio.off),'un salvataggio vecchio riceve uno stato Diocesi vuoto');}

console.log(fail?'FALLITI '+fail+' su '+n:'OK: '+n+' controlli');
process.exit(fail?1:0);
