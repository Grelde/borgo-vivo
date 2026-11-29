// v165: una torre sul lato presidiato da una Caserma tira più forte (×TOWER_POST).
const Sim=require('../src/sim.js');const S=Sim.S;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const built=(type,cx,cy)=>{for(let d=0;d<=30;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===d&&Sim.canPlace(type,cx+dx,cy+dy,0)===''){return Sim._t.addBuilding(type,cx+dx,cy+dy,true,{rot:0});}return null;};
Math.random=mulberry(5);Sim.init(7,'lake',undefined,{story:true});S.rank=4;S.stock.wood=500;S.stock.stone=300;
Sim.paintDistrict(78,78,111,108,1);
const tw=built('watchtower',80,93),bk=built('barracks',72,93);
for(let i=0;i<400;i++)Sim.step(0.2);
const side=Sim._t.sideOfCell(Math.floor(tw.y+tw.h/2)*Sim.N+Math.floor(tw.x+tw.w/2));
console.log('torre sul lato',side,'caserma con',bk.workers.length,'guerrieri');
ok(Sim.TOWER_POST>1,'bonus > 1');
bk.post='c';ok(!Sim.towerManned(tw),'caserma sul centro: la torre non è rinforzata');
bk.post=['w','n','e','s'].find(x=>x!==side);ok(!Sim.towerManned(tw),'presidio su un altro lato: nessun bonus');
bk.post=side;ok(bk.workers.length>0,'la caserma ha guerrieri');ok(Sim.towerManned(tw),'presidio sul lato della torre: rinforzata');
// danno: un nemico fermo vicino alla torre
const hit=()=>{const c=Math.floor(tw.y+tw.h/2)*Sim.N+Math.floor(tw.x+tw.w/2);const e=Sim._t.newMil('raid','raider',c,[],0);e.hp=e.mhp=1000;e.hold=999;Sim.guests().push(e);for(let i=0;i<10;i++)Sim.step(0.2);const lost=e.mhp-e.hp;Sim.guests().splice(Sim.guests().indexOf(e),1);return lost;};
const l1=hit();bk.post='c';const l0=hit();
ok(l1>l0*1.15,'danno con presidio '+l1.toFixed(1)+' contro '+l0.toFixed(1)+' senza');
console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
