// v127: senza ufficio delle tasse riscuote il Centro cittadino (ogni 14 giorni, 60% del dovuto); con l'ufficio è più completo e più frequente.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake');S.stock.wood=500;S.stock.stone=300;
Sim.paintDistrict(60,100,100,124,1);
const run=d=>{for(let i=0;i<d*Sim.DAY/0.5;i++){Sim.step(0.5);if(i%10===0)S.stock.wood=Math.max(S.stock.wood,300);}};
for(const [t,x,y] of [['plaza',90,90],['well',84,96]])Sim.place(t,x,y,0);
run(10);
const hs=()=>[...Sim.buildings().values()].filter(b=>b.type==='house'&&b.state==='done');
ok(hs().length>0&&!Sim.taxActive(),'ci sono case e nessun ufficio');
ok(Sim.CENTER_WEEK===14&&Sim.CENTER_SHARE===0.6,'Centro: ogni 14 giorni, 60%');
// prova diretta: una casa scaduta con cassa piena
const h=hs()[0];h.level=3;h.cash=100;h.taxT=0;h.wk=9;
const c0=S.coins,t0=S.fin.tax;Sim.centerCollect();
ok(S.coins-c0===3&&S.fin.tax-t0===3,'il Centro riscuote il 60% di 5 = 3 (incassati '+(S.coins-c0)+')');
ok(h.cash===97&&h.taxT===14&&h.lastInc===9&&h.wk===0,'cassa della casa, contatore a 14 giorni, reddito registrato');
h.taxT=3;Sim.centerCollect();ok(S.coins-c0===3,'non riscuote prima della scadenza');
h.cash=1;h.taxT=0;const c1=S.coins;Sim.centerCollect();ok(S.coins-c1===1,'non prende più di quanto la famiglia ha in cassa');
// con l'ufficio aperto il Centro non riscuote e il contatore torna a 7
const o=Sim.place('taxoffice',104,112,0);
if(o.ok){const b=o.b;b.state='done';b.workers.push(-1);}
ok(Sim.taxActive()||!o.ok,'ufficio aperto (o piazzamento non riuscito: '+(o.ok?'ok':o.msg||'?')+')');
if(Sim.taxActive()){h.taxT=14;h.cash=50;const c2=S.coins;Sim.centerCollect();ok(S.coins===c2&&h.taxT===7,'con l\'ufficio il Centro non riscuote e il contatore torna a 7 giorni');}
console.log(fails?('FALLITI '+fails):'TUTTO OK');process.exit(fails?1:0);
