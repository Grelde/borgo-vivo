// v177: il clero che serve in un edificio sacro dorme lì (non in tenda): vale per cappella, chiesa, pieve, abbazia e cattedrale
const Sim=require('../src/sim.js');
const S=Sim.S;let fails=0;
const chk=(c,m)=>{if(!c){fails++;console.log('  KO:',m);}else console.log('  ok:',m);};
const run=s=>{for(let i=0;i<s*20;i++)Sim.step(0.05);};
function tryP(t,x,y){for(let r=0;r<4;r++){const q=Sim.place(t,x,y,r);if(q.ok)return q.b;}return null;}
Sim.init(7,'lake');Sim.paintDistrict(70,70,110,100,1);S.stock.wood=600;S.stock.stone=300;
const monk=()=>Sim.villagers().find(v=>v.cleric);
chk(!!monk(),'c\'è il monaco iniziale');
run(60);
const tents=()=>[...Sim.buildings().values()].filter(b=>b.type==='tent');
chk(tents().some(t=>t.members.includes(monk().id)),'senza una chiesa il monaco dorme in tenda');
let ch=null;for(let dx=0;dx<30&&!ch;dx+=3)for(let dy=0;dy<30&&!ch;dy+=3)ch=tryP('church',84+dx,84+dy);
chk(!!ch,'costruita una chiesa');
let g=0;while((ch.state!=='done'||!monk().job)&&g++<60)run(30);
chk(ch.state==='done'&&monk().job===ch.id,'il monaco prende servizio nella chiesa');
run(10);
chk(!tents().some(t=>t.members.includes(monk().id))&&!monk().tentId,'lascia la tenda: il clero dorme nella chiesa');
// durante la notte lo si trova dentro la chiesa a dormire
let slept=0,seen=0;
for(let i=0;i<Sim.DAY*2;i++){run(1);const m=monk();if(S.ph==='night'){seen++;if(m.state==='sleep'&&m.inside&&Sim.buildings().get(m.job)===ch)slept++;}}
console.log('notte: campioni',seen,'dormito in chiesa',slept);
chk(seen>0&&slept>=seen*0.5,'di notte il clero dorme in chiesa');
chk(monk().joy>20,'chi ha un tetto nella chiesa non è nella tristezza dei senza casa (felicità '+monk().joy+')');
console.log(fails?'PRETI_FAIL':'PRETI_OK');
