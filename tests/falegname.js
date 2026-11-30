// v172.5: la falegnameria ferma dice la causa vera (prima sempre «Serve legno»). Senza un Magazzino completato che accetti le assi
// (il centro cittadino tiene solo materie prime) non produce: il pannello deve dirlo, non parlare di legno che c'è.
const Sim=require('../src/sim.js');const S=Sim.S;const W=Sim._t.WS;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=0;S.extra={};
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const B=()=>[...Sim.buildings().values()];
function put1(type,x0,y0){
  for(let r=0;r<70;r+=3)for(let dy=-r;dy<=r;dy+=3)for(let dx=-r;dx<=r;dx+=3){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    for(const rot of [0,1,2,3]){const res=Sim.place(type,x0+dx,y0+dy,rot);if(res.ok)return res.b;}
  }
  return null;
}
const run=d=>{for(let i=0;i<d*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)S.stock.wood=Math.max(S.stock.wood,60);}};
Sim.place('well',84,96,0); // niente chiesa: il suo cantiere chiederebbe assi e falserebbe il caso «poco legno»
const carp=put1('carpenter',108,112);
console.log('1) senza Magazzino');
ok(!!carp,'piazzata la falegnameria');Sim._t.finish(carp);
ok(!B().some(b=>b.type==='store'&&!b.center&&b.state==='done'),'nessun Magazzino completato (solo il centro)');
ok(Sim.stockRoom('planks')===0,'le assi non hanno posto nel centro');
ok(W.carpenter.can(carp)===false,'la falegnameria non può lavorare');
ok(/Magazzino completato/.test(W.carpenter.whyNow(carp)),'il motivo parla del Magazzino, non del legno: «'+W.carpenter.whyNow(carp)+'»');
ok(/Magazzino completato/.test(W.sawmill.whyNow(null)),'idem per la segheria');
console.log('2) la causa vera arriva al pannello (addetti veri, simulazione)');
run(8);
ok(carp.workers.length>0,'la falegnameria ha addetti ('+carp.workers.length+')');
ok(/Magazzino completato/.test(carp.why||''),'il pannello dice «'+carp.why+'»');
ok((S.made.carpenter|0)===0&&S.stock.planks===0,'senza Magazzino non fa assi (cicli '+(S.made.carpenter|0)+')');
console.log('3) con un Magazzino lavora');
const st=put1('store',96,98);ok(!!st,'piazzato il Magazzino');Sim._t.finish(st);
ok(Sim.stockRoom('planks')>=2,'ora le assi hanno posto ('+Sim.stockRoom('planks')+')');
run(8);
ok((S.made.carpenter|0)>0&&S.stock.planks>0,'produce assi (cicli '+(S.made.carpenter|0)+', assi '+S.stock.planks+')');
ok(carp.why===''||!/Magazzino/.test(carp.why),'il messaggio sul Magazzino sparisce');
console.log('4) ogni causa ha il suo motivo');
const sid=st.id;
const reset=()=>{S.stock.wood=60;S.stock.planks=0;Sim.setPolicy(sid,'planks',{on:true,max:100});};
reset();Sim.setPolicy(sid,'planks',{on:false});
ok(/accetta le assi/.test(W.carpenter.whyNow(carp)),'regola «Assi» spenta: «'+W.carpenter.whyNow(carp)+'»');
reset();Sim.setPolicy(sid,'planks',{max:0});
ok(/accetta le assi/.test(W.carpenter.whyNow(carp)),'massimale 0: stesso motivo');
reset();Sim.setPolicy(sid,'planks',{max:1});
ok(/non hanno posto/.test(W.carpenter.whyNow(carp)),'massimale quasi raggiunto: «'+W.carpenter.whyNow(carp)+'»');
reset();S.stock.planks=Sim.PLANK_CAP||24;
ok(/al massimo/.test(W.carpenter.whyNow(carp)),'assi al massimo: «'+W.carpenter.whyNow(carp)+'»');
reset();S.stock.wood=0;
ok(/Serve legno/.test(W.carpenter.whyNow(carp)),'senza legno: «'+W.carpenter.whyNow(carp)+'»');
reset();S.stock.wood=5;
ok(/poco/.test(W.carpenter.whyNow(carp)),'poco legno e nessun cantiere che chiede assi: «'+W.carpenter.whyNow(carp)+'»');
reset();ok(W.carpenter.whyNow(carp)==='','tutto a posto: nessun motivo di blocco');
console.log('5) il motivo è vuoto se e solo se la bottega può lavorare (falegnameria e segheria)');
let n=0,bad=0;
for(const on of [true,false])for(const max of [0,1,2,3,100])for(const wood of [0,1,5,9,10,60])for(const planks of [0,10,22,23,24]){
  reset();Sim.setPolicy(sid,'planks',{on,max});S.stock.wood=wood;S.stock.planks=planks;
  for(const k of ['carpenter','sawmill']){n++;const can=!!W[k].can(carp),why=W[k].whyNow(carp);if(can!==(why===''))bad++;}
}
ok(bad===0,n+' combinazioni coerenti ('+bad+' discordanze)');
console.log(fails?'FALEGNAME_FALLITO '+fails:'FALEGNAME_OK');process.exit(fails?1:0);
