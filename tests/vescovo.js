// v108: visita del vescovo e scuola nel portico.
// 1) il vescovo viene solo se c'è un edificio sacro servito (story), la prima volta dopo 8 giorni, poi ogni 12
// 2) il verdetto: religiosi presenti, morti sepolti, fede ≥ 30; ogni voto positivo vale 1 Favore, +1 con tutti e tre dal titolo 5; con ≤1 voto la Diocesi si raffredda
// 3) scuola nel portico: serve il progetto; la chiesa servita iscrive fino a 4 bambini (dai 6 anni); senza religioso resta chiusa
// 4) salvataggio e caricamento mantengono la visita e le iscrizioni
const Sim=require('../src/sim.js');const S=Sim.S;const T=Sim._t;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const run=sec=>{const k=Math.round(sec/0.2);for(let i=0;i<k;i++)Sim.step(0.2);};
const day=d=>run(Sim.DAY*d);
const tick=()=>Sim.step(1.05);
const put=(type,cx,cy)=>{for(let d=0;d<=40;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d){const q=Sim.place(type,cx+dx,cy+dy,0);if(q.ok){T.finish(q.b);return q.b;}}return null;};
const rich=()=>{S.stock.wood=Math.max(S.stock.wood,200);S.stock.stone=Math.max(S.stock.stone,200);S.stock.planks=Math.max(S.stock.planks,80);S.stock.lime=Math.max(S.stock.lime,80);S.coins=Math.max(S.coins,500);};
const finishHouses=()=>{for(const b of [...Sim.buildings().values()])if(b.type==='house'&&b.state==='site')T.finish(b);};
const fresh=(seed,story)=>{Math.random=mulberry(seed*7919+3);Sim.init(seed,'lake',undefined,{story:!!story});rich();S.edicts.noImmig=true;};

// 1) quando viene il vescovo
fresh(7,true);
Sim.paintDistrict(80,80,112,108,1);run(1);for(let k=0;k<6;k++){run(Sim.DAY*0.5);finishHouses();}
for(let i=0;i<3;i++)tick();
ok(S.dio.bNext===0&&S.dio.bVisits===0,'senza edifici sacri il vescovo non è in programma');
const ch=put('church',100,100);ok(!!ch,'chiesa piazzata');
run(3);for(let i=0;i<3;i++)tick();
ok(ch.workers.length===1&&Sim.staffed('church'),'la chiesa è servita dal monaco');
ok(S.dio.bNext>S.t&&Math.abs(S.dio.bNext-(S.t+Sim.BISHOP_FIRST))<Sim.DAY,'la prima visita è fissata dopo circa 8 giorni');
{const f0=S.favors;S.dio.bNext=S.t+1;S.faith=50;run(3);for(let i=0;i<3;i++)tick();
 ok(S.dio.bVisits===1,'il vescovo è venuto ('+S.dio.bVisits+')');
 ok(S.favors>=f0+3&&S.dio.bFav>=3,'con tutto in ordine porta 3 Favori ('+(S.favors-f0)+')');
 ok(Math.abs(S.dio.bNext-(S.t+Sim.BISHOP_EVERY))<Sim.DAY,'la prossima visita è tra circa 12 giorni');}

// 2) il verdetto
{S.unburied=0;S.faith=50;let v=Sim.bishopVerdict();ok(v.served&&v.buried&&v.devout&&v.score===3,'tutto in ordine: 3 voti');
 S.unburied=2;v=Sim.bishopVerdict();ok(!v.buried&&v.score===2,'morti non sepolti: -1');
 S.faith=10;v=Sim.bishopVerdict();ok(!v.devout&&v.score===1,'fede tiepida: -1');
 S.unburied=0;S.faith=50;const w=ch.workers.slice();ch.workers.length=0;v=Sim.bishopVerdict();ok(!v.served&&v.score===2,'edificio sacro senza religioso: -1');ch.workers.push(...w);
 // visita brutta: Diocesi più fredda, nessun Favore
 S.unburied=3;S.faith=5;S.dio.cold=0;ch.workers.length=0;const f0=S.favors;const r=Sim.bishopVisit();
 ok(r.fav===0&&S.favors===f0&&S.dio.cold===1,'con zero voti: nessun Favore e la Diocesi si raffredda');
 ch.workers.push(...w);S.unburied=0;S.faith=60;S.story=true;S.rank=5;S.dio.cold=2;const f1=S.favors;const r2=Sim.bishopVisit();
 ok(r2.fav===4&&S.favors===f1+4&&S.dio.cold===0,'dal titolo 5, con tutti e tre i voti: 4 Favori e la Diocesi si scalda');
 S.rank=0;}

// 3) scuola nel portico
fresh(7,true);
Sim.paintDistrict(80,80,112,108,1);run(1);for(let k=0;k<6;k++){run(Sim.DAY*0.5);finishHouses();}
const c2=put('church',100,100);run(3);for(let i=0;i<3;i++)tick();
ok(c2.workers.length===1,'chiesa servita');
const kids=()=>{for(let i=0;i<2;i++)Sim.arriveFamily({id:90+i,fam:'Prova',ad:1,kids:3,t:S.t,exp:S.t+99});const a=Sim.villagers().filter(v=>v.child);a.forEach(v=>{v.age=7;v.seat=null;});return a;};
ok(Sim.PORTICO_CAP.church===4&&Sim.PORTICO_CAP.cathedral>Sim.PORTICO_CAP.church,'capienze del portico: 4 alla chiesa, più alla cattedrale');
ok(Sim.PROJ.find(p=>p.id==='c_portico'&&p.br==='chiesa'&&p.cost.favors>=1),'il progetto «Scuola nel portico» sta nel ramo Chiesa e Curia e costa Favori');
{const ks=kids();ok(ks.length>=5,'abbastanza adulti per fare i bambini di prova ('+ks.length+')');
 for(let i=0;i<3;i++)tick();
 ok(ks.every(v=>!v.seat),'senza il progetto la chiesa non fa scuola');
 S.story=true;S.rank=3;S.proj=S.proj||{};S.proj.chapel=true;S.proj.church=true;S.favors=1;S.stock.wood=50;const rb=Sim.buyProject('c_portico');
 ok(rb.ok&&Sim.owns('c_portico'),'progetto comprato con 1 Favore ('+(rb.msg||'')+')');
 for(let i=0;i<3;i++)tick();
 const seated=ks.filter(v=>v.seat===c2.id).length;
 ok(seated===4&&c2.enr===4,'la chiesa iscrive 4 bambini e non di più ('+seated+', enr '+c2.enr+')');
 const w=c2.workers.slice();c2.workers.length=0;for(const v of ks)v.sch=null;
 ok(!Sim.villagers().some(v=>v.child&&v.state==='toSchool'&&v.sch===c2.id),'senza religioso nessuno va a lezione');
 c2.workers.push(...w);}

// 4) salvataggio
{S.dio.bVisits=2;S.dio.bFav=5;S.dio.bNext=S.t+777;
 const j2=JSON.stringify(Sim.exportState());Sim.init(3,'lake');Sim.importState(JSON.parse(j2));
 ok(Sim.S.dio.bVisits===2&&Sim.S.dio.bFav===5&&Math.abs(Sim.S.dio.bNext-(Sim.S.t+777))<1&&Sim.owns('c_portico'),'visite del vescovo e progetto del portico sopravvivono al salvataggio');
 // vecchio salvataggio senza i campi del vescovo
 const old=JSON.parse(j2);delete old.S.dio.bNext;delete old.S.dio.bVisits;delete old.S.dio.bFav;delete old.S.dio.bLast;Sim.init(3,'lake');Sim.importState(old);
 ok(Sim.S.dio.bVisits===0&&Sim.S.dio.bNext===0&&Sim.S.dio.bFav===0,'un salvataggio della v100 riceve i valori di default');}

console.log(fail?('FALLITI '+fail+' su '+n):('OK: '+n+' controlli'));process.exit(fail?1:0);
