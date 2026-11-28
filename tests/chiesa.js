// v93: ramo «Chiesa e Curia». Catena Cappella→Chiesa→Pieve→Abbazia→Cattedrale, Fede, Favori della Curia, migrazione.
const Sim=require('../src/sim.js');const S=Sim.S;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const built=(type,cx,cy)=>{for(let d=0;d<=40;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d&&Sim.canPlace(type,cx+dx,cy+dy,0)===''){return Sim._t.addBuilding(type,cx+dx,cy+dy,true,{rot:0});}return null;};
const story=seed=>{Math.random=mulberry(seed*7919+13);Sim.init(seed,'lake',undefined,{story:true});S.stock.wood=400;S.stock.stone=400;S.stock.planks=100;S.stock.lime=100;};
const CH=['chapel','church','parish','abbey','cathedral'];

console.log('1) tabella degli edifici sacri e categoria «chiesa»');
story(4);
ok(CH.every(t=>Sim.SAC[t]&&Sim.BT[t]),'tutti e cinque i gradini esistono');
const rs=CH.map(t=>Sim.SAC[t].r),ts=CH.map(t=>Sim.SAC[t].tier);
ok(rs.every((r,i)=>!i||r>rs[i-1]),'il raggio cresce a ogni gradino: '+rs);
ok(ts.every((t,i)=>t===i+1),'i gradini vanno da 1 a 5');
ok(Sim.BT.chapel.w<Sim.BT.church.w&&Sim.BT.church.w<Sim.BT.parish.w&&Sim.BT.parish.w<Sim.BT.abbey.w&&Sim.BT.abbey.w<Sim.BT.cathedral.w,'la cappella è più piccola della chiesa, la cattedrale la più grande');
ok(Sim.BT.chapel.w*Sim.BT.chapel.h<=30,'la cappella è piccola (~5x5)');
ok(!Sim.stats().built.sacred,'all\'inizio nessun edificio sacro');
const cp=built('chapel',93,93);cp.state='done';
ok(Sim.stats().built.sacred===1,'la cappella conta come edificio sacro');

console.log('2) albero: catena e Favori');
story(5);S.rank=6;S.coins=1000;
const need={chapel:[],church:['chapel'],parish:['church'],abbey:['parish'],cathedral:['abbey']};
for(const t of CH){const p=Sim.PROJ.find(x=>x.id===t);ok(p&&p.br==='chiesa',t+' sta nel ramo Chiesa e Curia');ok(JSON.stringify(p.req||[])===JSON.stringify(need[t]),t+' richiede '+need[t]);}
const fav=CH.map(t=>Sim.PROJ.find(x=>x.id===t).cost.favors||0);
ok(fav[0]===0&&fav[1]>0&&fav.every((f,i)=>!i||f>fav[i-1]),'i Favori richiesti crescono: '+fav);
let r=Sim.buyProject('parish');ok(!r.ok,'la pieve non si compra senza la chiesa');
r=Sim.buyProject('chapel');ok(r.ok,'la cappella si compra solo con risorse');
r=Sim.buyProject('church');ok(!r.ok&&/Favori/.test(r.msg),'la chiesa chiede Favori: '+r.msg);
S.favors=fav[1]+fav[2]+fav[3]+fav[4];
for(const t of CH.slice(1)){r=Sim.buyProject(t);ok(r.ok,'acquisto '+t+': '+(r.msg||''));}
ok(S.favors===0,'i Favori spesi sono scalati');

console.log('3) rango 3 si raggiunge anche con una cappella');
story(6);S.rank=2;
let n3=Sim.regnoInfo(Sim.stats()).needs.find(x=>/Chiesa/.test(x.t));
ok(n3&&n3.cur===0&&/cappella/.test(n3.t),'il requisito parla di «chiesa o cappella»: '+(n3&&n3.t));
built('chapel',93,93).state='done';
n3=Sim.regnoInfo(Sim.stats()).needs.find(x=>/Chiesa/.test(x.t));
ok(n3.cur>=n3.n,'una cappella soddisfa il requisito del titolo');

console.log('4) cimitero accanto a qualsiasi edificio sacro');
story(7);S.proj.cemetery=true;
for(const t of CH){const b=built(t,93,93);b.state='done';const res=Sim.addCemetery(b.id);ok(res&&res.ok,'cimitero accanto a '+t+': '+(res&&res.msg));Sim.removeBuilding(b.id);}

console.log('5) Fede e Curia');
story(8);
ok(Sim.curiaRate()===0&&!Sim.faithInfo().active,'senza edifici sacri la Curia non concede nulla');
built('church',93,93).state='done';
ok(Sim.faithInfo().active&&Sim.faithInfo().tiers===1,'con una chiesa il ramo è attivo');
const rate=f=>{S.faith=f;return Sim.curiaRate();};
ok(rate(10)===0&&rate(20)===0,'Fede ≤ 20: nessun Favore');
ok(rate(40)>0&&rate(60)>rate(40)&&rate(100)>rate(60),'più Fede, più Favori: '+[40,60,100].map(rate).map(x=>x.toFixed(3)));
const r1=rate(80);
built('parish',60,60).state='done';
ok(Sim.faithInfo().tiers===2&&rate(80)>r1,'più gradini sacri, più Favori');
S.faith=100;S.favM=.9999;S.favors=0;let toasts=0;Sim.hooks.toast=()=>{toasts++;};
for(let i=0;i<60*4;i++){S.faith=100;S.favM+=0;Sim.step(.2);if(S.favors>0)break;}
ok(S.favors>=1&&toasts>=1,'quando il contatore è pieno la Curia concede un Favore (toast)');
S.faith=0;for(let i=0;i<20;i++)Sim.step(.2);
ok(S.faith>=0&&S.faith<=100,'la Fede resta tra 0 e 100');

console.log('6) migrazione dei salvataggi');
story(9);built('church',93,93).state='done';
const ex=Sim.exportState();const copy=JSON.parse(JSON.stringify(ex));
delete copy.chv;if(copy.S)delete copy.S.chv;
try{Sim.importState(copy);}catch(e){}
ok(S.proj.chapel&&S.proj.church,'un salvataggio vecchio con una chiesa ottiene cappella e chiesa nell\'albero');
ok(Number.isFinite(S.faith)&&Number.isFinite(S.favors)&&Number.isFinite(S.favM),'Fede e Favori sono numeri validi');

console.log(fail?fail+' FALLITI su '+n:'CHIESA_OK '+n+' controlli');process.exit(fail?1:0);
