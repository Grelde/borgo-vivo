// v155: richieste d aiuto contro i lupi: più dure, ricompensa in pelli (non monete) e un po' di fama.
const Sim=require('../src/sim.js');const S=Sim.S;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const seq=(...a)=>{let i=0;return()=>a[Math.min(i++,a.length-1)];};
const mil=side=>Sim.guests().filter(g=>g.mil&&(!side||g.side===side));
const built=(type,cx,cy)=>{for(let d=0;d<=30;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d&&Sim.canPlace(type,cx+dx,cy+dy,0)===''){return Sim._t.addBuilding(type,cx+dx,cy+dy,true,{rot:0});}return null;};
let BASE=null;
const hold=()=>{S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,200);};
const baseTown=()=>{if(BASE)return BASE;Math.random=mulberry(77);Sim.init(7,'lake',undefined,{story:true});S.rank=4;S.stock.wood=500;S.stock.stone=300;Sim.paintDistrict(78,78,111,108,1);built('store',93,70);for(let i=0;i<10*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}BASE=JSON.stringify(Sim.exportState());return BASE;};
const town=seed=>{const j=baseTown();Math.random=mulberry(seed*7919+13);Sim.init(1,'river');Sim.importState(JSON.parse(j));S.rank=4;S.stock.wood=500;S.stock.stone=300;S.raid.next=0;S.raid.seq=0;for(const g of Sim.guests().filter(g=>g.mil))Sim.guests().splice(Sim.guests().indexOf(g),1);};
const calm=(b,k=2)=>{let g=0;while((mil().length||Sim.villagers().some(v=>v.state==='war')||b.workers.length<k)&&g++<9000)Sim.step(0.2);S.raid.next=Sim.DAY*400;for(const id of b.workers){const v=Sim.villagers().find(x=>x.id===id);if(v){v.hp=100;v.ill=null;}}};

town(41);const b1=built('barracks',72,93);let wk=0;while(b1.workers.length<2&&wk<150){Sim.step(0.2);wk+=0.2;}
calm(b1);S.aid.calls.length=0;S.routes.find(x=>x.id==='n').open=true;

console.log('1) la chiamata dei lupi è ben formata');
Math.random=seq(0.1,0.5,0.5,0.5,0.9,0.5,0.1); // paese, difficoltà, giorni, ricompensa, ... poi un tiro sotto 0,33 = lupi
let c=null;for(let i=0;i<60&&!(c&&c.kind==='wolves');i++){S.aid.calls.length=0;c=Sim._t.aidCall();Math.random=mulberry(i+5);}
ok(c&&c.kind==='wolves','prima o poi arriva una chiamata contro i lupi');
ok(c.coins===0&&c.hides>=1&&c.fame===1,'ricompensa: pelli, nessuna moneta, 1 di fama ('+c.hides+' pelli)');
ok(Sim.aidText(c).includes('lupi')&&Sim.aidText(c).includes('pelli'),'il testo parla di lupi e pelli: '+Sim.aidText(c));
let w=0,h=0;for(let i=0;i<200;i++){Math.random=mulberry(i+900);S.aid.calls.length=0;const x=Sim._t.aidCall();if(x){h++;if(x.kind==='wolves')w++;}}
ok(w>h*0.15&&w<h*0.55,'circa un terzo delle chiamate sono lupi ('+w+' su '+h+')');

console.log('2) la missione dei lupi: successo = pelli in magazzino');
town(41);const b2=built('barracks',72,93);wk=0;while(b2.workers.length<2&&wk<150){Sim.step(0.2);wk+=0.2;}calm(b2);S.aid.calls.length=0;S.routes.find(x=>x.id==='n').open=true;
S.aid.calls.push({id:50,kind:'wolves',town:'n',need:1,days:2,dif:1,diff:2,coins:0,hides:6,fame:1,exp:S.t+Sim.DAY});
ok(Sim.acceptAid(50).ok,'parte');ok(S.aid.away[0].hides===6&&S.aid.away[0].kind==='wolves','la missione porta con sé le pelli');
const h0=S.stock.hides,c0=S.coins,f0=S.fame;S.aid.away[0].ret=S.t-1;Math.random=seq(0.01,0.99,0.99,0.5);Sim._t.aidTick();Sim.step(0.2);
ok(S.aid.won===1,'vinta');ok(S.stock.hides===h0+6,'6 pelli in magazzino ('+(S.stock.hides-h0)+')');
ok(S.coins===c0&&S.fame===f0+1,'nessuna moneta, +1 fama');ok((S.aid.hides|0)===6,'contate nelle statistiche');

console.log('3) fallita: niente pelli');
town(41);const b3=built('barracks',72,93);wk=0;while(b3.workers.length<2&&wk<150){Sim.step(0.2);wk+=0.2;}calm(b3);S.aid.calls.length=0;S.routes.find(x=>x.id==='n').open=true;
S.aid.calls.push({id:51,kind:'wolves',town:'n',need:1,days:2,dif:2,diff:9,coins:0,hides:6,fame:1,exp:S.t+Sim.DAY});Sim.acceptAid(51);
const h1=S.stock.hides;S.aid.away[0].ret=S.t-1;Math.random=seq(0.99,0.99,0.99,0.5);Sim._t.aidTick();Sim.step(0.2);
ok(S.aid.lost===1&&S.stock.hides===h1,'fallita: nessuna pelle');

console.log('4) salvataggio');
const j=JSON.stringify(Sim.exportState());Sim.init(1,'river');Sim.importState(JSON.parse(j));ok(S.aid.lost===1,'statistiche salvate');
console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
