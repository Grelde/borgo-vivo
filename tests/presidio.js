// v147: Presidio. Ogni Caserma ha un lato di guardia: contro chi arriva da lì i guerrieri partono già sul posto e valgono di più; i briganti evitano più spesso un lato presidiato.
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

const seq=(...a)=>{let i=0;return()=>a[Math.min(i++,a.length-1)];};

console.log('1) costanti, validazione e lati');
ok(Sim.POST_BONUS>1,'il presidio dà un bonus ('+Sim.POST_BONUS+')');
const NN=Sim.N,mid=(NN/2)|0;
ok(Sim._t.sideOfCell(mid*NN+0)==='w'&&Sim._t.sideOfCell(mid*NN+NN-1)==='e'&&Sim._t.sideOfCell(0*NN+mid)==='n'&&Sim._t.sideOfCell((NN-1)*NN+mid)==='s','il lato di una cella è il bordo più vicino');
ok(Sim._t.sideOfCell(mid*NN+3)==='w','vicino al bordo ovest è ovest');

console.log('2) un borgo di prova con una Caserma al completo');
town(51);
const b1=built('barracks',72,93);S.stock.weapons=0;S.stock.armor=0;
let wk=0;while(b1.workers.length<2&&wk<150){Sim.step(0.2);wk+=0.2;}
calm(b1);S.stock.weapons=0;S.stock.armor=0;
ok(b1.workers.length===2,'la Caserma ha 2 guerrieri');
ok(Sim.setPost(b1.id,'x')!=='ok'&&Sim.setPost(999999,'w')!=='ok','lato non valido e Caserma inesistente: errore');
ok(Sim.setPost(b1.id,'w')==='ok'&&b1.post==='w','si sceglie il lato ovest');
ok(Sim.postGuard('w')===2&&Sim.postGuard('e')===0,'due guerrieri presidiano l\'ovest, nessuno l\'est');
ok(Sim.setPost(b1.id,'c')==='ok'&&Sim.postGuard('w')===0,'il centro non presidia nessun lato');
const js=JSON.stringify(Sim.exportState());

console.log('3) i briganti evitano più spesso un lato presidiato');
Sim.setPost(b1.id,'w');
Math.random=seq(0,0.9);ok(Sim._t.pickRaidSide()==='s','scelto l\'ovest (presidiato), rilanciato: sud');
Math.random=seq(0,0.1);ok(Sim._t.pickRaidSide()==='w','se esce di nuovo l\'ovest, ci vanno comunque');
Math.random=seq(0.5,0.1);ok(Sim._t.pickRaidSide()==='e','un lato non presidiato non si rilancia');
Sim.setPost(b1.id,'c');Math.random=seq(0,0.9);ok(Sim._t.pickRaidSide()==='w','senza presidio nessun rilancio');
Math.random=mulberry(51);

console.log('4) contro chi arriva dal lato presidiato i guerrieri partono già sul posto e valgono di più');
const scenario=(post,enemyCell)=>{
  Sim.init(1,'river');Sim.importState(JSON.parse(js));S.stock.weapons=0;S.stock.armor=0;S.raid.next=Sim.DAY*400;
  for(const g of Sim.guests().filter(g=>g.mil))Sim.guests().splice(Sim.guests().indexOf(g),1);
  const b=[...Sim._t.buildings().values()].find(x=>x.type==='barracks');b.post=post;
  const e=Sim._t.newMil('raid','raider',enemyCell,[],0,1);Sim.guests().push(e);
  Sim._t.deployTick();
  return {mine:mil('mine').filter(g=>g.kind==='warrior'||g.kind==='armed'),e,b};
};
const west=mid*NN+1,east=mid*NN+NN-2;
const A=scenario('w',west),B=scenario('c',west),C=scenario('w',east);
ok(A.mine.length===2&&B.mine.length===2&&C.mine.length===2,'in ogni caso escono i 2 guerrieri ('+A.mine.length+','+B.mine.length+','+C.mine.length+')');
ok(A.mine.every(g=>g.post===1&&Sim._t.sideOfCell(g.cell)==='w'&&g.cell%NN<=2),'presidio ovest, nemico da ovest: i guerrieri partono dal bordo ovest');
ok(B.mine.every(g=>!g.post&&g.cell%NN>3),'con il centro partono dalla Caserma (come prima)');
ok(C.mine.every(g=>!g.post&&g.cell%NN>3),'presidio ovest ma nemico da est: partono dalla Caserma, senza bonus');
ok(near(A.mine[0].mhp/B.mine[0].mhp,Sim.POST_BONUS,1e-6)&&near(A.mine[0].dps/B.mine[0].dps,Sim.POST_BONUS,1e-6),'sul posto valgono ×'+Sim.POST_BONUS+' (pf '+(A.mine[0].mhp/B.mine[0].mhp).toFixed(3)+')');
ok(near(A.mine[0].str/B.mine[0].str,Sim.POST_BONUS,1e-6),'e la forza per la leva dei cittadini lo tiene in conto');
// il presidio non cambia che l'abitante resta "in guerra" e poi torna a casa
ok(A.mine.every(g=>{const v=Sim.villagers().find(x=>x.id===g.vid);return v&&v.state==='war'&&v.inside;}),'gli abitanti sono "in guerra" come sempre');

console.log('5) salvataggio e Caserme con lati diversi');
{const sc=scenario('n',west);const j2=JSON.stringify(Sim.exportState());Sim.init(1,'river');Sim.importState(JSON.parse(j2));
 const b=[...Sim._t.buildings().values()].find(x=>x.type==='barracks');ok(b.post==='n','il lato di guardia si salva con la partita');}
{Sim.init(1,'river');Sim.importState(JSON.parse(js));const b=[...Sim._t.buildings().values()].find(x=>x.type==='barracks');
 ok(b.post==='c','nel salvataggio di prova il lato era il centro');}

console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
