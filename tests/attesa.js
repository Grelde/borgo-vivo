// v194: i difensori (guerrieri e cittadini) non escono incontro ai nemici in campo aperto: aspettano che i nemici arrivino vicino alle case,
// quando le frecce delle torri sono già partite, e solo allora combattono.
const Sim=require('../src/sim.js');const S=Sim.S;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const run=(sec,dt=0.2)=>{for(let i=0;i<sec/dt;i++)Sim.step(dt);};
const mil=side=>Sim.guests().filter(g=>g.mil&&(!side||g.side===side));
const built=(type,cx,cy)=>{for(let d=0;d<=30;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d&&Sim.canPlace(type,cx+dx,cy+dy,0)===''){return Sim._t.addBuilding(type,cx+dx,cy+dy,true,{rot:0});}return null;};
const hold=()=>{S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,200);};
let BASE=null;
const baseTown=()=>{
  if(BASE)return BASE;
  Math.random=mulberry(77);Sim.init(7,'lake',undefined,{story:true});S.rank=4;S.stock.wood=500;S.stock.stone=300;
  Sim.paintDistrict(78,78,111,108,1);built('store',93,70);
  for(let i=0;i<10*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}
  BASE=JSON.stringify(Sim.exportState());return BASE;
};
const TOWNB=['house','store','barracks','watchtower','plaza','granary','inn','well'];
const core=()=>[...Sim.buildings().values()].filter(b=>b.state==='done'&&TOWNB.includes(b.type));
const dTown=c=>Math.min(...core().map(b=>Math.hypot(b.cell%Sim.N-c%Sim.N,((b.cell/Sim.N)|0)-((c/Sim.N)|0))));
// una cella libera a distanza [lo,hi] dalle case e al massimo `tw` dalla torre
const spot=(lo,hi,tower,tw)=>{const N=Sim.N;let best=-1;for(let y=4;y<N-4;y+=2)for(let x=4;x<N-4;x+=2){const c=y*N+x,d=dTown(c);if(d<lo||d>hi)continue;if(tower&&Math.hypot(tower.cell%N-x,((tower.cell/N)|0)-y)>tw)continue;if(Sim.canPlace('flowers',x,y,0)!=='')continue;best=c;}return best;};
const place=(g,c)=>{const N=Sim.N;g.cell=c;g.x=Sim.cx2w(c%N);g.z=Sim.cy2w((c/N)|0);g.path=[];};
const raiders=(c,k)=>{const st=core().find(b=>b.type==='store'),out=[];for(let i=0;i<k;i++){const g=Sim._t.newMil('raid','raider',c,[],st.id,1);g.band=0;g.state='mSiege';Sim.guests().push(g);out.push(g);}return out;};
const town=seed=>{
  const j=baseTown();Math.random=mulberry(seed*7919+13);Sim.init(1,'river');Sim.importState(JSON.parse(j));
  S.rank=4;S.raid.next=99999;S.raid.arm=1;S.raid.seq=1;S.raid.drafted=0;S.wolf.next=99999;S.wolf.arm=1;S.f=0.5;S.ph="work";
  const gs=Sim.guests();for(let i=gs.length-1;i>=0;i--)if(gs[i].mil)gs.splice(i,1);
};

console.log('1) con il nemico lontano i guerrieri aspettano vicino all\'edificio che i briganti vogliono raggiungere, le torri sparano');
town(61);
const bar=built('barracks',72,93),tw=built('watchtower',100,60);S.stock.weapons=0;
let wk=0;while(bar.workers.length<2&&wk<200){Sim.step(0.2);wk+=0.2;}
ok(bar.workers.length===2,'la caserma ha 2 guerrieri ('+bar.workers.length+')');
const far=spot(12,16,tw,22);ok(far>=0,'c\'è un punto a 12-16 celle dalle case e a portata della torre');
const rs=raiders(far,4);
run(6);
const fighters=mil('mine');
ok(fighters.length>=2,'i guerrieri sono usciti ('+fighters.length+')');
ok(fighters.every(g=>g.state==='mMuster'||g.state==='mWait'),'ma restano in attesa: '+fighters.map(g=>g.state).join());
ok(!Sim._t.charge(),'nessuna carica finché il nemico è lontano dalle case');
ok(rs.some(r=>r.hp<r.mhp),'intanto le frecce della torre hanno colpito ('+rs.map(r=>Math.round(r.hp)).join(',')+')');
ok(fighters.every(g=>Math.hypot(g.x-rs[0].x,g.z-rs[0].z)>8),'nessun guerriero è andato incontro ai briganti');
ok(!mil('mine').some(g=>g.kind==='citizen'),'e nessun cittadino è stato chiamato');
for(const r of rs)r.hp=r.mhp; // si ricomincia con i briganti sani

console.log('2) quando arrivano vicino alle case: prima i guerrieri, poi anche i cittadini');
const near=spot(2,4,null,0);ok(near>=0,'c\'è un punto a 2-4 celle dalle case (dentro il borgo)');
for(const r of rs){place(r,near);r.mhp=r.hp=400;r.dps=0.3;} // briganti robusti e poco pericolosi: serve solo vedere chi viene chiamato
run(3);
ok(Sim._t.charge(),'carica: i briganti sono vicini alle case');
ok(mil('mine').some(g=>g.state==='mHunt'),'i guerrieri combattono');
run(5);ok(!mil('mine').some(g=>g.kind==='citizen'),'i cittadini sono l\'ultima risorsa: finché i guerrieri reggono non vengono chiamati');
for(const g of mil('mine'))g.hp=g.mhp*0.3; // i guerrieri sono stanchi e feriti
let cit=0,t=0;while(!cit&&t<30){Sim.step(0.2);t+=0.2;cit=mil('mine').filter(g=>g.kind==='citizen').length;}
ok(cit>0,'quando i guerrieri sono provati vengono chiamati anche i cittadini: '+cit);

console.log('3) se i nemici si allontanano o cadono, i difensori tornano a casa senza restare bloccati');
for(const r of rs)r.hp=0;
run(60);
ok(!mil().length,'nessuna figura militare resta in campo');
ok(Sim.villagers().every(v=>v.state!=='war'),'nessun abitante resta "in guerra"');

console.log('4) un nemico che esce dalla zona non viene inseguito');
town(63);
const bar4=built('barracks',72,93);S.stock.weapons=0;let w4=0;while(bar4.workers.length<2&&w4<200){Sim.step(0.2);w4+=0.2;}
const r4=raiders(spot(4,7,null,0),1)[0];run(3);
ok(mil('mine').some(g=>g.state==='mHunt'),'i guerrieri attaccano il brigante vicino');
const away=spot(20,30,null,0);place(r4,away);run(4);
ok(!mil('mine').some(g=>g.state==='mHunt'),'quando il brigante è lontano smettono di inseguirlo: '+mil('mine').map(g=>g.state).join());

console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
