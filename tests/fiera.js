// v111: fiera del patrono e mercato sul sagrato. Progetto dell'albero (ramo Chiesa e Curia, titolo 4, richiede la birra della chiesa, 2 Favori):
// ogni festa di paese con una chiesa servita rende alla cassa (6 + 2 per titolo), vale 1 Favore e porta fino a 3 forestieri alla locanda.
const Sim=require('../src/sim.js');const S=Sim.S;const T=Sim._t;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const run=sec=>{const k=Math.round(sec/0.2);for(let i=0;i<k;i++)Sim.step(0.2);};
const tick=()=>Sim.step(1.05);
const put=(type,cx,cy)=>{for(let d=0;d<=40;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d){const q=Sim.place(type,cx+dx,cy+dy,0);if(q.ok){T.finish(q.b);return q.b;}}return null;};
const rich=()=>{S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,300);S.stock.planks=Math.max(S.stock.planks,80);S.stock.lime=Math.max(S.stock.lime,80);S.coins=Math.max(S.coins,500);};
const finishHouses=()=>{for(const b of [...Sim.buildings().values()])if(b.type==='house'&&b.state==='site')T.finish(b);};

Math.random=mulberry(9);Sim.init(7,'lake',undefined,{story:true});rich();S.edicts.noImmig=true;
Sim.paintDistrict(80,80,112,108,1);run(1);for(let k=0;k<5;k++){run(150);finishHouses();}
S.rank=4;
{const p=Sim.PROJ.find(x=>x.id==='c_fair');ok(p&&p.br==='chiesa'&&p.rank===4&&(p.req||[]).join()==='c_ale'&&p.cost.favors===2,'progetto nel ramo Chiesa e Curia, titolo 4, richiede la birra, 2 Favori');}
// senza progetto e senza chiesa: niente
ok(T.festFair()===null,'senza progetto la festa non è una fiera');
const ch=put('church',100,100);run(40);for(let i=0;i<4;i++)tick();
ok(ch&&ch.workers.length===1,'la chiesa è servita dal monaco');
ok(T.festFair()===null,'con la chiesa ma senza progetto: nessuna fiera');
// compra la catena fino alla fiera
S.proj.chapel=S.proj.church=S.proj.c_alms=true;S.favors=10;rich();
ok(!Sim.buyProject('c_fair').ok,'la fiera chiede prima la birra della chiesa');
ok(Sim.buyProject('c_ale').ok,'birra della chiesa comprata');
const f0=S.favors,rb=Sim.buyProject('c_fair');ok(rb.ok&&S.favors===f0-2&&Sim.owns('c_fair'),'fiera comprata con 2 Favori ('+(rb.msg||'')+')');
// la fiera
{const c0=S.coins,v0=S.favors,d0=S.dio.fairs|0;const r=T.festFair();
 ok(r&&r.coins===Sim.FAIR_COIN_BASE+Sim.FAIR_COIN_RANK*4&&S.coins===c0+r.coins,'il pedaggio dei banchi entra in cassa ('+(r&&r.coins)+')');
 ok(S.favors===v0+Sim.FAIR_FAVOR&&(S.dio.fairs|0)===d0+1,'le offerte valgono 1 Favore e la fiera è contata');
 S.edicts.quarantine=true;ok(T.festFair()===null,'in quarantena niente fiera');S.edicts.quarantine=false;
 const w=ch.workers.slice();ch.workers.length=0;ok(T.festFair()===null,'senza religioso la chiesa è chiusa: niente fiera');ch.workers.push(...w);}
// forestieri: con una locanda con scorte
{const inn=put('inn',90,110);ok(!!inn,'locanda piazzata');inn.pantry=9;
 let t=0;while(S.ph!=='work'&&t++<4000)Sim.step(0.2);
 const g0=Sim.guests().filter(g=>!g.caravan&&!g.mil).length;const r=T.festFair();const g1=Sim.guests().filter(g=>!g.caravan&&!g.mil).length;
 ok(r&&r.guests>=1&&g1-g0===r.guests&&r.guests<=Sim.FAIR_GUESTS,'arrivano forestieri alla locanda ('+(r&&r.guests)+')');}
// integrazione: l'inizio vero della festa fa la fiera
{S.favors=0;const pl=put('plaza',100,120);ok(!!pl,'piazza piazzata');
 const d0=S.dio.fairs|0,c0=S.coins;pl.fest={st:'ready',seq:99,t0:S.t,due:S.t,have:{wood:8,food:16},ext:0,q:1,att:0,warned:false};
 let t=0;while(pl.fest.st==='ready'&&t++<4000){Sim.step(0.2);}
 ok(pl.fest.st==='on'&&(S.dio.fairs|0)===d0+1,'quando la festa comincia si tiene anche la fiera');
 ok(S.favors>=1,'e porta un Favore ('+S.favors+')');}
// salvataggio
{S.dio.fairs=5;const d=JSON.parse(JSON.stringify(Sim.exportState()));Sim.init(3,'lake');Sim.importState(d);
 ok(Sim.S.dio.fairs===5&&Sim.owns('c_fair'),'le fiere tenute e il progetto sopravvivono al salvataggio');
 delete d.S.dio.fairs;Sim.importState(d);ok(Sim.S.dio.fairs===0,'un vecchio salvataggio parte da 0');}

console.log(fail?('FALLITI '+fail+' su '+n):('OK: '+n+' controlli'));process.exit(fail?1:0);
