// v112.2: posti di lavoro dopo una demolizione.
// 1) i posti voluti si riempiono anche oltre il terzo (un Magazzino da 6 posti arriva a 6/6 se ci sono abitanti liberi)
// 2) chi perde il posto per la demolizione di un edificio resta libero (non va subito di turno in casa) e il totale dei posti scende solo dei posti dell'edificio demolito
let fail=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fail++;};
const Sim=require('../src/sim.js');const S=Sim.S;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let hold=()=>{S.stock.wood=Math.max(S.stock.wood,150);S.stock.stone=Math.max(S.stock.stone,80);};
const run=d=>{for(let i=0;i<d*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}};
const put=(type,x0,y0)=>{for(let r=0;r<70;r+=2)for(let dy=-r;dy<=r;dy+=2)for(let dx=-r;dx<=r;dx+=2){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;const q=Sim.place(type,x0+dx,y0+dy,0);if(q.ok)return q.b;}return null;};
const B=()=>[...Sim.buildings().values()];
const stat=()=>{let slots=0,emp=0;for(const b of B())if(b.state==='done'&&b.type!=='store'&&b.want>0&&!b.sur){slots+=b.want;emp+=b.workers.length;}
  const vs=Sim.villagers();const adults=vs.filter(v=>!v.child&&!v.cleric);
  return {slots,emp,adults:adults.length,job:adults.filter(v=>v.job).length,duty:adults.filter(v=>!v.job&&v.duty).length,free:adults.filter(v=>!v.job&&!v.duty&&!v.ill).length,ill:adults.filter(v=>v.ill).length};};
Math.random=mulberry(+process.argv[2]||7);Sim.init(+process.argv[2]||7,'lake');S.stock.wood=300;S.stock.stone=150;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(60,60,90,92,5);
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['church',90,108],['store',96,96]])put(t,x,y);
run(10);
for(const t of ['wood','quarry','wood','mine','carpenter','smithy','bakery','fisher','hunter','granary'])put(t,80,80);
run(22);
const low=()=>{S.stock.wood=0;S.stock.stone=0;};
for(let i=0;i<10*Sim.DAY/0.2;i++){Sim.step(0.2);low();}
const stores=B().filter(b=>b.type==='store'&&b.state==='done');
ok(stores.length>0&&stores.every(b=>b.workers.length===b.want),'i Magazzini hanno tutti i posti coperti: '+stores.map(b=>b.workers.length+'/'+b.want).join(' '));
const wc=B().filter(b=>b.type==='wood'&&b.state==='done'&&b.workers.length>0).sort((a,b)=>b.workers.length-a.workers.length)[0];
ok(!!wc,'taglialegna con addetti');
if(wc){
  const before=stat(),crew=wc.workers.slice(),lost=crew.length;
  Sim.demolishAt(wc.x,wc.y);
  let duty=0;
  for(let k=0;k<12;k++){for(let i=0;i<10;i++){Sim.step(0.2);low();}for(const id of crew){const v=Sim.villagers().find(q=>q.id===id);if(v&&!v.job&&v.duty)duty++;}}
  ok(duty===0,'chi perde il posto resta libero nei primi 12 secondi (visti di turno: '+duty+')');
  const after=stat();
  ok(after.emp>=before.emp-lost,'gli occupati scendono solo dei posti demoliti ('+before.emp+' → '+after.emp+', persi '+lost+')');
}
console.log(fail?'POSTI_LIBERI_FAIL ('+fail+')':'POSTI_LIBERI_OK');process.exit(fail?1:0);
