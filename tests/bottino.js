// v96: se i briganti cadono sulla via del ritorno con il bottino, il popolo lo recupera e lo riporta al magazzino.
const Sim=require('../src/sim.js');const S=Sim.S;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const run=(sec,dt=0.2)=>{for(let i=0;i<sec/dt;i++)Sim.step(dt);};
const mil=side=>Sim.guests().filter(g=>g.mil&&(!side||g.side===side));
const hold=()=>{S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,200);};
let BASE=null;
const baseTown=()=>{
  if(BASE)return BASE;
  Math.random=mulberry(77);Sim.init(7,'lake',undefined,{story:true});S.rank=3;S.stock.wood=500;S.stock.stone=300;
  Sim.paintDistrict(78,78,111,108,1);
  const st=(()=>{for(let d=0;d<=30;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d&&Sim.canPlace('store',93+dx,70+dy,0)==='')return Sim._t.addBuilding('store',93+dx,70+dy,true,{rot:0});})();
  for(let i=0;i<10*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}
  BASE=JSON.stringify(Sim.exportState());return BASE;
};
const town=seed=>{
  const j=baseTown();Math.random=mulberry(seed*7919+13);Sim.init(1,'river');Sim.importState(JSON.parse(j));
  S.rank=3;S.raid.next=99999;S.raid.arm=1;S.raid.seq=1;S.wolf.next=99999;S.wolf.arm=1;
  const gs=Sim.guests();for(let i=gs.length-1;i>=0;i--)if(gs[i].mil)gs.splice(i,1);
  S.raid.spoils=[];S.f=0.5;S.ph='work';
};
const stores=()=>[...Sim.buildings().values()].filter(b=>b.type==='store'&&b.state==='done');
const raider=(dc)=>{ // un predone a dc celle dal magazzino, su una cella libera
  const st=stores()[0],N=Sim.N;let c=-1;
  for(let d=dc;d<dc+20&&c<0;d++)for(let dx=-d;dx<=d&&c<0;dx++){const x=(st.cell%N)+dx,y=((st.cell/N)|0)+d;const cc=y*N+x;if(x>0&&y>0&&x<N-1&&y<N-1){if(Sim.canPlace('flowers',x,y,0)==='')c=cc;}}
  const g=Sim._t.newMil('raid','raider',c,[],st.id,1);g.band=0;Sim.guests().push(g);return g;
};

console.log('1) il predone cade con il bottino addosso: lo lascia a terra');
town(51);S.stock.wood=120;S.stock.stone=80;S.coins=60;
const w0=S.stock.wood,s0=S.stock.stone,c0=S.coins;
const g1=raider(14);Sim._t.loot(g1);
const stolen=g1.loot;ok(stolen>0&&S.stock.wood<w0&&S.coins<c0,'il bottino è stato rubato ('+stolen+' pezzi)');
g1.state='mFlee';g1.hp=0;Sim.step(0.2);
ok(!mil('raid').length,'il predone è caduto');
ok(S.raid.spoils.length===1,'il bottino è a terra');
const q=S.raid.spoils[0];
ok(q&&q.res.wood+q.res.stone+q.res.coins===stolen,'a terra c\'è tutto quello che aveva rubato ('+(q?q.res.wood+q.res.stone+q.res.coins:0)+' su '+stolen+')');
console.log('2) il popolo lo recupera e lo riporta al magazzino');
let seenGo=0,seenBack=0,carried=0;
for(let i=0;i<600/0.2&&S.raid.spoils.length;i++){Sim.step(0.2);for(const v of Sim.villagers()){if(v.state==='toLoot')seenGo++;if(v.state==='toLootBack'){seenBack++;if(v.carry)carried++;}}}
run(20);
ok(seenGo>0&&seenBack>0,'gli abitanti vanno al bottino e lo riportano (andata '+seenGo+', ritorno '+seenBack+')');
ok(carried>0,'chi riporta il bottino porta un carico visibile');
ok(!S.raid.spoils.length,'il bottino non è più a terra');
ok(S.raid.recovered===stolen,'è stato recuperato tutto ('+S.raid.recovered+' su '+stolen+')');
ok(S.stock.wood>=w0-1&&S.stock.stone>=s0-1&&S.coins>=c0-1,'legno, pietre e monete sono tornati (legno '+S.stock.wood+'/'+w0+', pietre '+S.stock.stone+'/'+s0+', monete '+S.coins+'/'+c0+')');
ok(Sim.villagers().every(v=>v.state!=='toLoot'&&v.state!=='toLootBack'),'nessuno resta bloccato nel recupero');

console.log('3) finché i briganti sono in campo (o è notte) nessuno esce a recuperare');
town(53);S.stock.wood=120;S.coins=60;
const g3=raider(14);Sim._t.loot(g3);g3.state='mFlee';g3.hp=0;
const alive=raider(20);alive.state='mSiege'; // un altro predone ancora in campo
Sim.step(0.2);ok(S.raid.spoils.length===1,'bottino a terra');
let goes=0;for(let i=0;i<30/0.2;i++){S.f=0.5;S.ph='work';Sim.step(0.2);if(Sim.villagers().some(v=>v.state==='toLoot'))goes++;}
ok(goes===0&&S.raid.spoils.length===1,'con i briganti in campo nessuno va');
Sim.guests().splice(Sim.guests().indexOf(alive),1);
S.f=0.95;S.ph='night';let ng=0;for(let i=0;i<10/0.2;i++){S.ph='night';Sim.step(0.2);if(Sim.villagers().some(v=>v.state==='toLoot'))ng++;}
ok(ng===0,'di notte nessuno va');
S.f=0.5;S.ph='work';run(300);
ok(!S.raid.spoils.length&&S.raid.recovered>0,'il giorno dopo, finiti i briganti, il bottino è recuperato');

console.log('4) un predone che cade prima di arrivare non lascia niente');
town(55);const g4=raider(14);g4.state='mGo';g4.hp=0;Sim.step(0.2);
ok(!S.raid.spoils.length,'senza bottino non resta niente a terra');

console.log('5) se nessuno riesce a recuperarlo, dopo tre giorni è perduto');
town(57);S.stock.wood=120;S.coins=60;
const g5=raider(14);Sim._t.loot(g5);g5.state='mFlee';g5.hp=0;Sim.step(0.2);
const tot5=S.raid.spoils[0].res.wood+S.raid.spoils[0].res.stone+S.raid.spoils[0].res.coins;
const hostile=raider(22);hostile.state='mSiege';
S.raid.spoils[0].t=S.t-4*Sim.DAY;S.f=0.5;S.ph='work';Sim.step(0.2);Sim.step(1);run(2);
ok(!S.raid.spoils.length&&S.raid.lostLoot===tot5,'il bottino perduto è contato ('+S.raid.lostLoot+' su '+tot5+')');

console.log('6) salvataggio con il bottino a terra e con chi lo sta riportando');
town(59);S.stock.wood=120;S.coins=60;
const g6=raider(14);Sim._t.loot(g6);g6.state='mFlee';g6.hp=0;Sim.step(0.2);
let t6=0;while(!Sim.villagers().some(v=>v.state==='toLootBack')&&t6<200){Sim.step(0.2);t6+=0.2;}
const sp=JSON.stringify(S.raid.spoils),json=JSON.stringify(Sim.exportState());
Sim.init(1,'river');Sim.importState(JSON.parse(json));
ok(JSON.stringify(S.raid.spoils)===sp,'il bottino a terra torna dopo il caricamento');
S.f=0.5;S.ph='work';run(400);
ok(!S.raid.spoils.length&&Sim.villagers().every(v=>v.state!=='toLoot'&&v.state!=='toLootBack'),'dopo il caricamento il recupero finisce');

console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
