// v109: torre-rifugio. Progetto dell'albero «Torre-rifugio» (ramo Chiesa e Curia, titolo 4, richiede la chiesa):
// con una chiesa (o più in alto) servita da un religioso, i cittadini entro REFUGE_R celle non sono chiamati alle armi
// e metà del bottino dei briganti è messo in salvo (S.raid.saved). La cappella non basta; senza religioso non apre.
const Sim=require('../src/sim.js');const S=Sim.S;const T=Sim._t;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const run=sec=>{const k=Math.round(sec/0.2);for(let i=0;i<k;i++)Sim.step(0.2);};
const tick=()=>Sim.step(1.05);
const put=(type,cx,cy)=>{for(let d=0;d<=40;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d){const q=Sim.place(type,cx+dx,cy+dy,0);if(q.ok){T.finish(q.b);return q.b;}}return null;};
const rich=()=>{S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,300);S.stock.planks=Math.max(S.stock.planks,80);S.stock.lime=Math.max(S.stock.lime,80);S.coins=Math.max(S.coins,500);};
const finishHouses=()=>{for(const b of [...Sim.buildings().values()])if(b.type==='house'&&b.state==='site')T.finish(b);};

Math.random=mulberry(11);Sim.init(7,'lake',undefined,{story:true});rich();S.edicts.noImmig=true;
Sim.paintDistrict(80,80,112,108,1);run(1);for(let k=0;k<6;k++){run(150);finishHouses();}
for(let i=0;i<4;i++)Sim.arriveFamily({id:70+i,fam:'Prova',ad:2,kids:0,t:S.t,exp:S.t+99});
S.rank=4;S.proj.chapel=true;S.proj.church=true;

ok(Sim.PROJ.find(p=>p.id==='c_refuge'&&p.br==='chiesa'&&p.rank===4&&(p.req||[]).join()==='church'&&p.cost.favors>=1),'progetto «Torre-rifugio» nel ramo Chiesa e Curia, titolo 4, richiede la chiesa');
// la cappella (tier 1) non è un rifugio, nemmeno col progetto
const cap=put('chapel',96,96);run(3);for(let i=0;i<3;i++)tick();
ok(cap&&cap.workers.length===1,'il monaco serve la cappella');
const far=0,near=cap.cell;
S.favors=5;rich();const rb=Sim.buyProject('c_refuge');ok(rb.ok&&Sim.owns('c_refuge'),'progetto comprato ('+(rb.msg||'')+')');
ok(!Sim.refugeAt(near),'la cappella non basta: serve almeno una chiesa');
S.proj.c_refuge=false;S.favors=5;

// bottino senza torre: pieno
{S.stock.wood=100;S.stock.stone=100;S.coins=200;const g={};T.loot(g,'mat');
 ok(g.loot===16+9&&S.raid.saved===0,'senza torre il bottino è pieno ('+g.loot+')');}
// con la chiesa e il progetto
Sim.demolishAt(cap.cell%Sim.N,(cap.cell/Sim.N)|0);const ch=put('church',116,96);S.coins=500;run(40);for(let i=0;i<6;i++)tick();
ok(ch&&ch.workers.length===1,'la chiesa ha il suo religioso');
rich();S.favors=5;S.proj.c_refuge=false;const rb2=Sim.buyProject('c_refuge');ok(rb2.ok,'progetto comprato');
ok(Sim.refugeAt(ch.cell)&&Sim.refugeAt(ch.cell+3),'chi vive vicino alla chiesa è al riparo');
ok(!Sim.refugeAt(far),'fuori dal raggio non c\'è riparo (cella 0)');
{S.stock.wood=100;S.stock.stone=100;S.coins=200;const s0=S.raid.saved|0,g={};T.loot(g,'mat');
 ok(g.loot===8+5,'con la torre il bottino è dimezzato ('+g.loot+')');
 ok(S.raid.saved-s0===(16+9)-g.loot,'il bottino messo in salvo è contato ('+(S.raid.saved-s0)+')');}
// senza religioso la torre non apre
{const w=ch.workers.slice();ch.workers.length=0;ok(!Sim.refugeAt(ch.cell),'senza religioso la torre è chiusa');ch.workers.push(...w);}

// chiamata alle armi: i cittadini vicini alla torre non sono arruolati, gli altri sì
const adults=()=>Sim.villagers().filter(v=>!v.child&&!v.ill&&v.home&&!v.cleric);
const draft=()=>{for(const g of [...Sim.guests()])if(g.mil)g.hp=0;
 const v=adults()[0];const e=T.newMil('raid','raider',v.cell,[],0,1);e.x=v.x;e.z=v.z;e.state='mSiege';Sim.guests().push(e);
 const R=S.raid;R.drafted=0;for(let i=0;i<3;i++)T.deployTick();/*v194: i cittadini si chiamano dopo CIT_DELAY secondi di carica*/ const cit=Sim.guests().filter(g=>g.mil&&g.side==='mine'&&g.kind==='citizen').length;
 for(const g of [...Sim.guests()])if(g.mil&&g.side==='mine'){const vv=g.vid&&Sim.villagers().find(q=>q.id===g.vid);if(vv){vv.state='idle';vv.inside=false;vv.fid=0;}}
 Sim.guests().splice(0,Sim.guests().length,...Sim.guests().filter(g=>!g.mil));return cit;};
{S.proj.c_refuge=true;const near=adults().filter(v=>Sim.refugeAt(v.cell)).length;ok(near>=1,'ci sono cittadini al riparo della torre ('+near+')');
 S.proj.c_refuge=false;const c0=draft();
 S.proj.c_refuge=true;const c1=draft();
 ok(c0>=1,'senza la torre i cittadini vengono chiamati alle armi ('+c0+')');
 ok(c1<c0,'con la torre i cittadini vicini restano al riparo ('+c1+' invece di '+c0+')');}

// salvataggio: il bottino salvato resta
{S.raid.saved=33;const d=JSON.parse(JSON.stringify(Sim.exportState()));Sim.init(3,'lake');Sim.importState(d);
 ok(Sim.S.raid.saved===33,'il bottino salvato sopravvive al salvataggio');
 delete d.S.raid.saved;Sim.importState(d);ok(Sim.S.raid.saved===0,'un vecchio salvataggio parte da 0');}

console.log(fail?('FALLITI '+fail+' su '+n):('OK: '+n+' controlli'));process.exit(fail?1:0);
