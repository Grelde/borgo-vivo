// v174: l'avanzamento dei titoli non dipende più solo da abitanti ed edifici: contano felicità, case migliorate, scuola e i giorni di buon governo.
// v179: i giorni di buon governo sono il periodo di prova del titolo in corso: partono quando il borgo ha già tutti gli altri requisiti, si azzerano a ogni titolo.
// Deterministico: Math.random è sostituito da un generatore a seme fisso.
const Sim=require('../src/sim.js');const S=Sim.S;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const run=(sec,dt=0.2)=>{for(let i=0;i<sec/dt;i++)Sim.step(dt);};
const built=(type,cx,cy)=>{for(let d=0;d<=30;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d&&Sim.canPlace(type,cx+dx,cy+dy,0)===''){return Sim._t.addBuilding(type,cx+dx,cy+dy,true,{rot:0});}return null;};
const story=seed=>{Math.random=mulberry(seed*7919+13);Sim.init(seed,'lake',undefined,{story:true});S.stock.wood=400;S.stock.stone=400;};
const met=a=>a.every(x=>x.cur>=x.n);
const GOV=Sim.GOV_NEED,DAY=Sim.DAY;
// il borgo «sta bene»: gente contenta
const calm=()=>{for(const v of Sim.villagers())v.joy=80;};
const grow=k=>{const v0=Sim.villagers()[0];for(let i=0;i<k;i++)Sim._t.addVillager(v0.x,v0.z,25);};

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
ok(GOV.slice(2).every(g=>g>0&&Number.isInteger(g)),'dal Villaggio ogni titolo chiede qualche giorno interi di prova: '+GOV.join(','));
ok(Sim.GOV_WAR>0&&Number.isInteger(Sim.GOV_WAR),'anche la guerra del Re vuole la sua prova ('+Sim.GOV_WAR+' giorni)');
ok(Sim.GOV_OLD.length===7&&Sim.GOV_OLD[6]===20,'la tabella cumulata della v174-v177 resta, per leggere i salvataggi');
story(5);
const fake=o=>Object.assign({pop:999,houses:99,farms:9,hungry:0,sick:0,plague:false,avgJoy:99,schooled:99,dc:[0,99,99,99,99,99,99],levels:[0,0,9,9,9,9],built:{wood:1,quarry:1,well:1,sacred:1,watchtower:1,mercery:1,inn:1,barracks:1,school:1,hall:1,plaza:1}},o||{});
const need=(r,st)=>Sim.RANK_NEEDS[r](st||fake());
S.raid.repelled=9;S.routes.forEach(r=>{r.open=true;});
for(let r=1;r<=6;r++){S.gov=GOV[r];ok(met(need(r)),`titolo ${r}: un borgo che ha tutto lo ottiene (${Sim.RANK_NAMES[r]})`);}
for(let r=2;r<=6;r++){
  const g=need(r).find(x=>/buon governo/.test(x.t));
  ok(g&&g.n===GOV[r]&&g.gov===true&&g.h&&g.h.length>20,`titolo ${r}: chiede ${GOV[r]} giorni di buon governo, li segna e li spiega`);
  ok(/requisiti/.test(g.h),`titolo ${r}: la spiegazione dice che la prova parte con gli altri requisiti`);
  S.gov=GOV[r]-0.5;ok(!met(need(r)),`titolo ${r}: mezzo giorno in meno e il Re aspetta`);
  S.gov=0;ok(Sim.othersMet(need(r)),`titolo ${r}: gli altri requisiti ci sono anche con zero giorni (parte il periodo di prova)`);
  ok(need(r).filter(x=>x.gov).length===1,`titolo ${r}: una sola voce di giorni di buon governo`);
}
ok(!need(1).some(x=>/buon governo/.test(x.t)),'il Casale non li chiede');
ok(!need(1).some(x=>x.gov),'e non ha voci di prova');
ok(Sim.othersMet(need(1)),'senza voci di prova, gli altri requisiti sono tutti i requisiti');
S.gov=GOV[3];ok(met(need(3,fake({avgJoy:50}))),'Borgo: felicità 50 basta');
ok(!met(need(3,fake({avgJoy:49}))),'Borgo: felicità 49 non basta');
ok(!met(need(3,fake({pop:29}))),'Borgo: servono 30 abitanti, non 28');
S.gov=999;ok(!Sim.othersMet(need(3,fake({pop:29}))),'Borgo: con 29 abitanti la prova non parte, anche se i giorni fossero già tanti');
ok(!met(need(3,fake({pop:29}))),'e senza gli altri requisiti non basta nemmeno un contatore enorme');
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
S.gov=0;ok(Sim.othersMet(Sim.WAR_NEEDS(fake({levels:[0,0,0,0,3,0]}))),'guerra: la prova parte quando il borgo ha gli altri requisiti');
ok(!Sim.othersMet(Sim.WAR_NEEDS(fake({levels:[0,0,0,0,2,0]}))),'guerra: con 2 case signorili la prova non parte');

console.log('3) il contatore corre solo a requisiti soddisfatti');
// Il tick del Regno si chiama direttamente (un secondo di gioco a chiamata) con uno stato controllato: la simulazione, che ricalcola la felicità ogni secondo, non disturba.
const tick=(sec,pre)=>{for(let i=0;i<sec;i++){S.t+=1;if(pre)pre();Sim._t.regnoTick();}};
const village=(seed,k=16)=>{story(seed);S.rank=1;Sim.paintDistrict(100,110,120,125,3);built('well',90,90);grow(k);calm();}; // un borgo con acqua, mercato e 3+k abitanti (di norma 19): gli altri requisiti del Villaggio ci sono
story(7);S.rank=2; // prossimo passo: Borgo (30 abitanti, chiesa, fattoria, felicità 50): un borgo di tre persone non ce l'ha
ok(S.gov===0&&S.govV===2,'una partita nuova parte da zero giorni di buon governo');
calm();tick(2*DAY,calm);
ok(Sim.govGood(Sim.stats()),'premessa: sono due giorni di buon governo (gente contenta, nessun malato, nessuna fame)');
ok(!Sim.othersMet(Sim.regnoInfo().needs),'premessa: mancano ancora gli altri requisiti del Borgo');
ok(S.gov===0,'due giorni buoni ma senza gli altri requisiti: il contatore non si muove ('+S.gov+')');
ok(S.rank===2,'e il titolo non arriva');
village(7);
ok(Sim.othersMet(Sim.regnoInfo().needs)&&Sim.govGood(Sim.stats()),'premessa: il borgo ha tutti gli altri requisiti del Villaggio (abitanti '+Sim.stats().pop+', lotti '+Sim.stats().dc[3]+') e il giorno è buono');
tick(DAY/2,calm);
ok(Math.abs(S.gov-0.5)<0.05,'a requisiti soddisfatti sale di un giorno per ogni giorno buono (mezzo giorno: '+S.gov.toFixed(3)+')');
tick(DAY/2,calm);
ok(Math.abs(S.gov-1)<0.05&&S.rank===1,'dopo un giorno: un giorno di prova e nessun titolo ancora ('+S.gov.toFixed(3)+', titolo '+S.rank+')');
let spent=1;while(S.rank===1&&spent<GOV[2]+2){tick(10,calm);spent+=10/DAY;}
ok(S.rank===2,'passati i giorni richiesti il Re concede il titolo (giorni di prova '+GOV[2]+')');
ok(spent>=GOV[2]-0.05&&spent<=GOV[2]+0.1,'ma non prima: ci sono voluti '+spent.toFixed(2)+' giorni (richiesti '+GOV[2]+')');
ok(S.gov===0,'e il contatore riparte da zero per il titolo seguente ('+S.gov+')');
// il periodo di prova non parte per merito di un contatore già pieno: se gli altri requisiti mancano, niente titolo
village(7,8);S.gov=GOV[2]+3; // 11 abitanti, sotto i 16: mancano gli altri requisiti
ok(!Sim.othersMet(Sim.regnoInfo().needs),'premessa: con 11 abitanti il Villaggio non è alla portata');
tick(20,calm);ok(S.rank===1,'un contatore già alto non basta senza gli altri requisiti (titolo '+S.rank+')');
// se gli altri requisiti ci sono e i giorni già bastano, il titolo arriva subito
village(7);S.gov=GOV[2];tick(8,calm);ok(S.rank===2&&S.gov===0,'a requisiti soddisfatti e giorni completi il titolo arriva subito (titolo '+S.rank+', giorni '+S.gov+')');

console.log('4) un giorno storto cancella un giorno buono; il titolo non si perde mai');
village(11);tick(DAY,calm);const gb=S.gov;
ok(Math.abs(gb-1)<0.05,'premessa: un giorno di prova ('+gb.toFixed(3)+')');
const sickAll=()=>{for(const v of Sim.villagers())v.ill={k:'flux',left:1e6};}; // tutti malati a lungo: più del 15%
sickAll();ok(Sim.stats().sick>Sim.stats().pop*Sim.GOV_SICK&&!Sim.govGood(Sim.stats()),'tanti malati ('+Sim.stats().sick+' su '+Sim.stats().pop+'): il giorno è storto');
tick(60,calm);
ok(S.gov<gb&&S.gov>=0,'con troppi malati i giorni calano ('+gb.toFixed(2)+' → '+S.gov.toFixed(2)+')');
ok(Math.abs((gb-S.gov)-60*Sim.GOV_BAD/DAY)<0.03,'di un giorno buono per ogni giorno storto (60 s di malattia: '+(gb-S.gov).toFixed(3)+')');
tick(2*DAY,calm);ok(S.gov===0,'e non scende sotto zero ('+S.gov+')');
ok(S.rank===1,'il titolo ottenuto resta, qualunque cosa accada');
story(13);S.rank=2;S.gov=1.5;calm();sickAll(); // altri requisiti mancanti (borgo di tre persone) e giorni storti: cala comunque
tick(2*DAY,calm);ok(S.gov===0&&S.rank===2,'anche senza gli altri requisiti i giorni storti si scontano; il titolo resta ('+S.gov+', titolo '+S.rank+')');
const inf=Sim.regnoInfo();ok(inf.needs.every(x=>x.t&&x.n>0&&x.cur>=0&&x.cur<=x.n),'regnoInfo: ogni requisito ha nome, soglia e valore');

console.log('5) salvataggi');
story(9);S.rank=4;S.gov=3.5;
const json=JSON.stringify(Sim.exportState());
Sim.init(1,'river');ok(S.gov===0&&S.govV===2,'una nuova partita azzera i giorni');
Sim.importState(JSON.parse(json));ok(S.rank===4&&S.gov===3.5&&S.govV===2,'il salvataggio riporta titolo e giorni di prova ('+S.gov+')');
ok(JSON.stringify(Sim.exportState())===json,'esportare uno stato appena importato dà lo stesso testo');
const O=Sim.GOV_OLD;
let old=JSON.parse(json);delete old.S.govV;old.S.gov=O[4]+4.5;
Sim.importState(old);ok(S.rank===4&&S.gov===4.5&&S.govV===2,'un salvataggio della v174-v177 (giorni dall\'inizio) tiene l\'avanzo oltre quelli del titolo ('+S.gov+')');
old=JSON.parse(json);delete old.S.govV;old.S.gov=O[4];
Sim.importState(old);ok(S.rank===4&&S.gov===0,'appena promosso: il periodo di prova riparte da zero ('+S.gov+')');
old=JSON.parse(json);delete old.S.govV;old.S.gov=1;
Sim.importState(old);ok(S.rank===4&&S.gov===0,'un contatore vecchio sotto il titolo diventa zero, non negativo ('+S.gov+')');
old=JSON.parse(json);delete old.S.gov;delete old.S.govT;delete old.S.govV;
Sim.importState(old);ok(S.rank===4&&S.gov===0&&S.govV===2,'un salvataggio precedente alla v174 tiene il titolo e parte da zero ('+S.gov+')');
old=JSON.parse(json);old.S.rank=7;delete old.S.gov;delete old.S.govV;
Sim.importState(old);ok(S.rank===7&&S.gov===0,'Capitale del Regno: nessun periodo di prova');
old=JSON.parse(json);delete old.S.story;delete old.S.rank;delete old.S.proj;delete old.S.raid;delete old.S.war;delete old.S.msgs;delete old.S.gov;delete old.S.govV;old.guests=old.guests.filter(g=>!g.mil);
Sim.importState(old);ok(S.story===true&&S.gov===0&&S.govV===2,'un salvataggio precedente alla v48: il titolo si ricalcola, la prova riparte da zero (titolo '+S.rank+', giorni '+S.gov+')');
old=JSON.parse(json);old.S.gov=-3;Sim.importState(old);ok(S.gov===0,'un valore negativo si porta a zero');
old=JSON.parse(json);old.S.gov='x';Sim.importState(old);ok(S.gov===0,'un valore rovinato riparte da zero');
old=JSON.parse(json);old.S.gov=7;Sim.importState(old);ok(S.gov===7,'un contatore nel formato nuovo non viene toccato (anche oltre quanto serve)');

console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
