// v174: l'avanzamento dei titoli non dipende più solo da abitanti ed edifici: contano felicità, case migliorate, scuola e i giorni di buon governo.
// Deterministico: Math.random è sostituito da un generatore a seme fisso.
const Sim=require('../src/sim.js');const S=Sim.S;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const run=(sec,dt=0.2)=>{for(let i=0;i<sec/dt;i++)Sim.step(dt);};
const built=(type,cx,cy)=>{for(let d=0;d<=30;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d&&Sim.canPlace(type,cx+dx,cy+dy,0)===''){return Sim._t.addBuilding(type,cx+dx,cy+dy,true,{rot:0});}return null;};
const story=seed=>{Math.random=mulberry(seed*7919+13);Sim.init(seed,'lake',undefined,{story:true});S.stock.wood=400;S.stock.stone=400;};
const met=a=>a.every(x=>x.cur>=x.n);
const GOV=Sim.GOV_NEED;

console.log('1) quando un giorno è di buon governo');
const base={pop:20,houses:10,hungry:0,plague:false,avgJoy:60,sick:1};
ok(Sim.govGood(base),'borgo sano: giorno buono');
ok(Sim.govGood({...base,hungry:1}),'una casa affamata su dieci: ancora buono (in un borgo grande c\'è sempre qualcuno che ha fame)');
ok(!Sim.govGood({...base,hungry:2}),'due case affamate su dieci: no');
ok(Sim.govGood({...base,houses:40,hungry:4}),'4 case affamate su 40: sì');
ok(!Sim.govGood({...base,houses:40,hungry:5}),'5 case affamate su 40: no');
ok(Sim.govGood({...base,plague:true}),'un solo caso di peste non basta a rovinare il giorno: conta quanti sono i malati');
ok(!Sim.govGood({...base,avgJoy:Sim.GOV_JOY-1}),'gente scontenta: no');
ok(Sim.govGood({...base,avgJoy:Sim.GOV_JOY}),'felicità appena sufficiente: sì');
ok(!Sim.govGood({...base,sick:4}),'malati sopra il 15% (4 su 20): no');
ok(Sim.govGood({...base,sick:2}),'malati sotto il 15% (2 su 20): sì');
ok(!Sim.govGood({...base,pop:Sim.GOV_POP-1}),'borgo quasi vuoto: no');

console.log('2) i requisiti dei titoli');
ok(GOV.length===7&&GOV[0]===0&&GOV[1]===0,'il Casale non chiede giorni di buon governo');
ok(GOV.slice(2).every((g,i,a)=>g>0&&(i===0||g>a[i-1])),'dal Villaggio i giorni richiesti crescono a ogni titolo: '+GOV.join(','));
ok(Sim.GOV_WAR===GOV[6]+5,'la guerra del Re chiede altri 5 giorni dopo il titolo di Città (GOV_WAR '+Sim.GOV_WAR+')');
story(5);
const fake=o=>Object.assign({pop:999,houses:99,farms:9,hungry:0,sick:0,plague:false,avgJoy:99,schooled:99,dc:[0,99,99,99,99,99,99],levels:[0,0,9,9,9,9],built:{wood:1,quarry:1,well:1,sacred:1,watchtower:1,mercery:1,inn:1,barracks:1,school:1,hall:1,plaza:1}},o||{});
const need=(r,st)=>Sim.RANK_NEEDS[r](st||fake());
S.raid.repelled=9;S.routes.forEach(r=>{r.open=true;});
for(let r=1;r<=6;r++){S.gov=GOV[r];ok(met(need(r)),`titolo ${r}: un borgo che ha tutto lo ottiene (${Sim.RANK_NAMES[r]})`);}
for(let r=2;r<=6;r++){
  const g=need(r).find(x=>/buon governo/.test(x.t));
  ok(g&&g.n===GOV[r]&&g.h&&g.h.length>20,`titolo ${r}: chiede ${GOV[r]} giorni di buon governo e li spiega`);
  S.gov=GOV[r]-0.5;ok(!met(need(r)),`titolo ${r}: mezzo giorno in meno e il Re aspetta`);
}
ok(!need(1).some(x=>/buon governo/.test(x.t)),'il Casale non li chiede');
S.gov=GOV[3];ok(met(need(3,fake({avgJoy:50}))),'Borgo: felicità 50 basta');
ok(!met(need(3,fake({avgJoy:49}))),'Borgo: felicità 49 non basta');
ok(!met(need(3,fake({pop:29}))),'Borgo: servono 30 abitanti, non 28');
S.gov=GOV[4];ok(!met(need(4,fake({levels:[0,0,5,0,0,0]}))),'Borgo fortificato: 5 case di livello 2 non bastano');
ok(met(need(4,fake({levels:[0,0,2,2,1,1]}))),'Borgo fortificato: 6 case di livello 2 o più bastano (anche se migliori)');
S.raid.repelled=1;ok(!met(need(4)),'Borgo fortificato: un solo assalto respinto non basta più');S.raid.repelled=9;
S.gov=GOV[5];ok(!met(need(5,fake({built:{mercery:1,inn:1,barracks:1}}))),'Terra murata: senza scuola no');
ok(!met(need(5,fake({schooled:3}))),'Terra murata: 3 alfabetizzati non bastano');
ok(met(need(5,fake({schooled:4}))),'Terra murata: 4 alfabetizzati bastano');
ok(!met(need(5,fake({avgJoy:54}))),'Terra murata: felicità 54 non basta');
S.gov=GOV[6];ok(!met(need(6,fake({levels:[0,0,9,7,0,0]}))),'Città: 7 case di livello 3 o più non bastano');
ok(met(need(6,fake({levels:[0,0,9,4,3,1]}))),'Città: 8 case di livello 3 o più bastano');
ok(!met(need(6,fake({avgJoy:59}))),'Città: felicità 59 non basta');
S.gov=Sim.GOV_WAR;ok(met(Sim.WAR_NEEDS(fake({levels:[0,0,0,0,3,0]}))),'guerra: borgo maturo e GOV_WAR giorni');
S.gov=Sim.GOV_WAR-0.5;ok(!met(Sim.WAR_NEEDS(fake({levels:[0,0,0,0,3,0]}))),'guerra: mezzo giorno in meno e non scoppia');

console.log('3) il contatore avanza con il tempo e solo con il borgo in ordine');
story(7);Sim.paintDistrict(78,78,111,108,1);
built('wood',72,78);built('quarry',132,90);built('well',92,92);
ok(S.gov===0,'una partita nuova parte da zero giorni di buon governo');
const t0=S.t;
for(let d=0;d<3;d++){S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,200);run(Sim.DAY);}
const el=(S.t-t0)/Sim.DAY;
ok(S.gov>0.5,'un borgo ordinato accumula giorni ('+S.gov.toFixed(2)+' in '+el.toFixed(1)+')');
ok(S.gov<=el+0.05,'ma mai più del tempo trascorso ('+S.gov.toFixed(2)+' ≤ '+el.toFixed(2)+')');
ok(S.rank<=2,'in 3 giorni non si va oltre il Villaggio, qualunque sia la popolazione (titolo '+S.rank+', abitanti '+Sim.stats().pop+')');
const sickAll=()=>{for(const v of Sim.villagers())v.ill={k:'flux',left:1e6};}; // tutti malati a lungo: più del 15%
S.gov=Sim.govFloor()+2;sickAll();ok(Sim.stats().sick>Sim.stats().pop*Sim.GOV_SICK,'tanti malati ('+Sim.stats().sick+' su '+Sim.stats().pop+')');
const g0=S.gov;run(60);
ok(S.gov<g0&&S.gov>=Sim.govFloor(),'con troppi malati i giorni calano ('+g0.toFixed(2)+' → '+S.gov.toFixed(2)+')');
ok(Math.abs((g0-S.gov)-60*Sim.GOV_BAD/Sim.DAY)<0.05,'di un giorno buono per ogni giorno storto (60 s di malattia: '+(g0-S.gov).toFixed(3)+')');
const inf=Sim.regnoInfo();ok(inf.needs.every(x=>x.t&&x.n>0&&x.cur>=0&&x.cur<=x.n),'regnoInfo: ogni requisito ha nome, soglia e valore');

console.log('4) il Re non toglie quel che ha concesso: i giorni non scendono sotto quelli del titolo già ottenuto');
story(11);Sim.paintDistrict(78,78,111,108,1);built('wood',72,78);built('quarry',132,90);
S.rank=2;S.gov=GOV[2];ok(Sim.govFloor()===GOV[2],'il pavimento è quello del titolo (titolo 2: '+GOV[2]+' giorni)');
run(20);sickAll();
S.gov=GOV[2]+0.01;run(180);ok(S.gov===GOV[2],'con troppi malati si perde solo il tempo guadagnato dopo il titolo ('+S.gov+')');
S.rank=0;ok(Sim.govFloor()===0,'senza titolo il pavimento è zero');

console.log('5) salvataggi');
story(9);S.rank=4;S.gov=13.5;
const json=JSON.stringify(Sim.exportState());
Sim.init(1,'river');ok(S.gov===0,'una nuova partita azzera i giorni');
Sim.importState(JSON.parse(json));ok(S.rank===4&&S.gov===13.5,'il salvataggio riporta titolo e giorni di buon governo ('+S.gov+')');
let old=JSON.parse(json);delete old.S.gov;delete old.S.govT;
Sim.importState(old);ok(S.rank===4&&S.gov===GOV[4],'un salvataggio della v173 tiene il titolo e parte dai giorni che quel titolo richiede ('+S.gov+')');
old=JSON.parse(json);old.S.rank=7;delete old.S.gov;
Sim.importState(old);ok(S.rank===7&&S.gov===GOV[6],'Capitale del Regno: giorni del titolo massimo');
old=JSON.parse(json);delete old.S.story;delete old.S.rank;delete old.S.proj;delete old.S.raid;delete old.S.war;delete old.S.msgs;delete old.S.gov;old.guests=old.guests.filter(g=>!g.mil);
Sim.importState(old);ok(S.story===true&&S.gov===GOV[Math.min(6,S.rank)],'un salvataggio precedente alla v48: i giorni seguono il titolo trovato (titolo '+S.rank+', giorni '+S.gov+')');
old=JSON.parse(json);old.S.gov=-3;Sim.importState(old);ok(S.gov===GOV[4],'un valore negativo si porta al minimo del titolo');
old=JSON.parse(json);old.S.gov='x';Sim.importState(old);ok(S.gov===GOV[4],'un valore rovinato riparte dal titolo');
old=JSON.parse(json);old.S.gov=1;Sim.importState(old);ok(S.gov===GOV[4],'un valore sotto il titolo si porta al minimo del titolo');

console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
