// v135: Esercito. Grado dei guerrieri (recluta, fante, veterano) coi giorni di servizio e le battaglie superate; armature forgiate dall'armaiolo; difesa disponibile dal titolo 4.
// Deterministico: Math.random è sostituito da un generatore a seme fisso.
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

console.log('1) costanti e titolo');
ok(Sim.MIL_LV[0]===1&&Sim.MIL_LV[1]>1&&Sim.MIL_LV[2]>Sim.MIL_LV[1],'la forza cresce col grado: '+Sim.MIL_LV.join(' · '));
ok(Sim.ARMOR_HP>1,'l\'armatura dà più punti ferita ('+Sim.ARMOR_HP+')');
const rankOf=id=>Sim.PROJ.find(p=>p.id===id).rank;
ok(['watchtower','barracks','armory','bowyer','stable'].every(id=>rankOf(id)<=4),'tutta la difesa è disponibile dal titolo 4 (armeria '+rankOf('armory')+', arcaio '+rankOf('bowyer')+', scuderia '+rankOf('stable')+')');
ok(Sim.milRank({})===0&&Sim.milRank({svc:Sim.MIL_AT[1]})===1&&Sim.milRank({svc:Sim.MIL_AT[2]})===2,'il grado segue i giorni di servizio');
ok(Sim.milRank({bt:3})===1&&Sim.milRank({bt:100})===1,'le battaglie contano ma solo fino a un tetto (bt 100 → grado '+Sim.milRank({bt:100})+')');

console.log('2) ogni giorno in caserma è un giorno di addestramento');
town(31);
const b1=built('barracks',72,93);S.stock.weapons=0;S.stock.armor=0;
let wk=0;while(b1.workers.length<2&&wk<150){Sim.step(0.2);wk+=0.2;}
ok(b1.workers.length===2,'la caserma ha 2 guerrieri: '+b1.workers.length);
const ws=()=>b1.workers.map(id=>Sim.villagers().find(v=>v.id===id));
const d0=S.day;run(Sim.DAY*3);
ok(S.day>=d0+2&&ws().every(v=>v&&(v.svc|0)>=2),'dopo qualche giorno i guerrieri hanno giorni di servizio ('+ws().map(v=>v.svc|0).join(',')+')');
ok(Sim.villagers().filter(v=>!b1.workers.includes(v.id)).every(v=>!v.svc),'chi non è in caserma non accumula servizio');

console.log('3) in battaglia il grado conta: veterano ×'+Sim.MIL_LV[2]+', fante ×'+Sim.MIL_LV[1]);
calm(b1);const [wa,wb]=ws();wa.svc=Sim.MIL_AT[2]+2;wb.svc=Sim.MIL_AT[1]+1;wb.bt=0;wa.bt=0;
ok(Sim.milRank(wa)===2&&Sim.milRank(wb)===1,'un veterano e un fante');
S.raid.next=1;ok(waitBand(),'arrivano i briganti');run(3);
const rd=mil('raid')[0],mine=mil('mine').filter(g=>g.kind==='warrior');
ok(mine.length===2&&rd,'escono i due guerrieri a mani nude ('+mil('mine').map(g=>g.kind).join()+')');
for(const g of mine){
  const v=Sim.villagers().find(x=>x.id===g.vid),lv=Sim.milRank(v);
  ok(g.lv===lv&&near(g.mhp/rd.mhp,Sim.MIL_LV[lv])&&near(g.dps/rd.dps,Sim.MIL_LV[lv]),'grado '+lv+': forza '+(g.mhp/rd.mhp).toFixed(2)+' (attesa '+Sim.MIL_LV[lv]+')');
}
// fine dello scontro: chi sopravvive guadagna esperienza
let guard=0;const seen=new Map(mine.map(g=>[g.id,g.vid]));const survivors=[];
while((mil('raid').length||mil('mine').length)&&guard++<6000){
  Sim.step(0.2);
  for(const [id,vid] of [...seen])if(!Sim.guests().some(g=>g.id===id)){seen.delete(id);if(Sim.villagers().some(v=>v.id===vid))survivors.push(vid);}
}
ok(!mil().length,'lo scontro finisce');
ok(survivors.every(vid=>(Sim.villagers().find(v=>v.id===vid).bt|0)>=1),'chi sopravvive ha una battaglia in più ('+survivors.length+' sopravvissuti)');

console.log('4) l\'armatura: più punti ferita, torna in magazzino se il guerriero sopravvive');
town(33);
const b2=built('barracks',72,93);S.stock.weapons=2;S.stock.armor=1;
wk=0;while(b2.workers.length<2&&wk<150){Sim.step(0.2);wk+=0.2;}
calm(b2);S.stock.weapons=2;S.stock.armor=1;
S.raid.next=1;ok(waitBand(),'arrivano i briganti');run(3);
const rd2=mil('raid')[0],mm=mil('mine').filter(g=>g.kind==='armed');
const ar=mm.filter(g=>g.armor);
ok(rd2&&mm.length===2&&ar.length===1,'due guerrieri armati, uno solo con armatura ('+mm.length+' armati, '+ar.length+' armati di armatura)');
if(ar.length&&rd2){const v=Sim.villagers().find(x=>x.id===ar[0].vid);
  ok(near(ar[0].mhp/rd2.mhp,5/3*Sim.MIL_LV[Sim.milRank(v)]*Sim.ARMOR_HP),'forza armato × grado × armatura (pf '+(ar[0].mhp/rd2.mhp).toFixed(2)+')');
  ok(near(ar[0].str,5/3*Sim.MIL_LV[Sim.milRank(v)]*Sim.ARMOR_HP),'la forza usata per decidere se chiamare i cittadini tiene conto dell\'armatura');}
ok(S.stock.armor===0,'l\'armatura esce dal magazzino con il guerriero');
guard=0;const arSeen=ar.length?[ar[0].id,ar[0].vid]:null;let arDied=0;
while((mil('raid').length||mil('mine').length)&&guard++<6000){
  Sim.step(0.2);
  if(arSeen&&!Sim.guests().some(g=>g.id===arSeen[0])&&!arSeen.done){arSeen.done=1;if(!Sim.villagers().some(v=>v.id===arSeen[1]))arDied=1;}
}
ok(!mil().length,'lo scontro finisce');
ok(S.stock.armor===1-arDied,'l\'armatura torna in magazzino solo se il guerriero è vivo (in magazzino '+S.stock.armor+', persa '+arDied+')');

console.log('5) l\'armaiolo forgia armature solo quando ogni guerriero ha un\'arma');
town(35);
const b3=built('barracks',72,93),ay=built('armory',72,80);
wk=0;while((b3.workers.length<2||ay.workers.length<1)&&wk<200){Sim.step(0.2);wk+=0.2;}
ok(b3.workers.length===2&&ay.workers.length>=1,'caserma e armeria hanno gli addetti');
S.stock.weapons=0;S.stock.bars=10;S.stock.leather=5;S.stock.planks=0;S.stock.iron=0;S.stock.charcoal=0;S.stock.armor=0;
const keep=()=>{S.stock.planks=0;S.stock.iron=0;S.stock.charcoal=0;};
for(let i=0;i<150;i++){Sim.step(0.2);keep();}
ok(S.stock.armor===0&&S.stock.bars===10,'senza armi per tutti i guerrieri non si forgiano armature (armature '+S.stock.armor+')');
S.stock.weapons=b3.want*2;
for(let i=0;i<300;i++){Sim.step(0.2);keep();S.stock.weapons=Math.max(S.stock.weapons,b3.want*2);}
ok(S.stock.armor===b3.want*Sim.ARMOR_PER_POST,'con le armi pronte l\'armaiolo forgia un\'armatura per posto ('+S.stock.armor+' su '+b3.want+')');
const pant=ay.sup||{};ok(10-S.stock.bars-(pant.bars|0)===2*S.stock.armor&&5-S.stock.leather-(pant.leather|0)===S.stock.armor,'ogni armatura costa 2 barre e 1 cuoio (barre '+(S.stock.bars+(pant.bars|0))+' su 10, cuoio '+(S.stock.leather+(pant.leather|0))+' su 5, armature '+S.stock.armor+')');
ok(!Sim.armorWanted(),'a posti pieni non ne vuole altre');

console.log('6) salvataggio e testo del mestiere');
const w3=Sim.villagers().find(v=>v.id===b3.workers[0]);w3.svc=Sim.MIL_AT[2]+1;S.stock.armor=3;w3.state='idle';w3.fid=0;
ok(/veterano/.test(Sim.roleText(w3)),'il mestiere mostra il grado: '+Sim.roleText(w3));
const js=JSON.stringify(Sim.exportState());Sim.init(1,'river');Sim.importState(JSON.parse(js));
ok(S.stock.armor===3&&Sim.villagers().find(v=>v.id===w3.id).svc===Sim.MIL_AT[2]+1,'il salvataggio conserva armature e giorni di servizio');
{const old=JSON.parse(js);delete old.S.stock.armor;Sim.init(1,'river');Sim.importState(old);ok(S.stock.armor===0,'un vecchio salvataggio senza armature riparte a zero');}

console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
