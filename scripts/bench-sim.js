// Misura il costo della sola simulazione (Sim.step) al crescere del paese. Uso: node scripts/bench-sim.js [anni] [seme]
// Stampa, per ogni anno di gioco: abitanti, edifici e millisecondi per passo (media e picco), e quanti passi da 50 ms
// il browser dovrebbe fare per tenere la velocità 1×/2×/4× a 60 fps (un passo costa dt=0.05 s di gioco).
const Sim=require('../src/sim.js');const S=Sim.S;
const anni=+process.argv[2]||4,seme=+process.argv[3]||7;
Sim.init(seme,'lake');
Sim.paintDistrict(70,70,110,100,1);Sim.paintDistrict(60,110,95,130,2);Sim.paintDistrict(100,110,120,125,3);Sim.paintDistrict(40,60,56,75,4);
const tryP=(t,x,y)=>{for(let r=0;r<4;r++){const q=Sim.place(t,x,y,r);if(q.ok)return q.b;}return null;};
S.stock.wood=400;S.stock.stone=300;Sim.hooks.toast=()=>{};
for(const [t,x,y] of [['wood',60,40],['quarry',130,60],['well',88,96],['school',100,110],['infirmary',74,110],['church',84,84]]){let b=null;for(let dx=0;dx<30&&!b;dx+=3)for(let dy=0;dy<30&&!b;dy+=3)b=tryP(t,x+dx,y+dy);}
const DT=0.05,hr=()=>Number(process.hrtime.bigint())/1e6;
console.log('anno  abitanti edifici  ms/passo(media) picco  p99   passi/s a 1× 4×  costo a 4× (ms per fotogramma a 60 fps)');
const per=Math.round(Sim.YEARL/DT);
// paese grande: più quartieri, strade, pozzi, e scorte sempre piene (come densita.js) così la popolazione cresce davvero
Sim.paintDistrict(60,100,100,128,1);Sim.paintDistrict(102,100,125,128,6);Sim.paintDistrict(130,70,170,100,1);
for(let y=96;y<=132;y++)Sim.paintRoad(101,y);for(let x=56;x<=170;x++)Sim.paintRoad(x,114);
for(const [x,y] of [[84,96],[120,96],[150,104]])Sim.place('well',x,y,0);
const refill=()=>{for(const k of ['wood','stone','bread','fish','meat','grain','flour','planks','tools','cloth','clothes','firewood'])S.stock[k]=Math.max(S.stock[k]||0,k==='wood'||k==='stone'?300:150);};
S.rank=Math.max(S.rank,4);
const insp=require('inspector'),fs=require('fs'),ses=new insp.Session();ses.connect();
const PA=+process.env.PROFANNO||0,PF=+process.env.PROFFRAZ||0.25;
for(let a=1;a<=anni;a++){
  if(a===PA){ses.post('Profiler.enable');ses.post('Profiler.start');}
  const ts=new Float64Array(per);
  const lim=a===PA?Math.round(per*PF):per;
  for(let i=0;i<lim;i++){if(i%20===0)refill();const t0=hr();Sim.step(DT);ts[i]=hr()-t0;}
  if(a===PA){ses.post('Profiler.stop',(e,{profile})=>{fs.writeFileSync('/tmp/prof2.cpuprofile',JSON.stringify(profile));console.log('profilo scritto');process.exit(0);});}
  const s=[...ts].sort((x,y)=>x-y),avg=ts.reduce((x,y)=>x+y,0)/per,p99=s[Math.floor(per*0.99)],mx=s[per-1];
  // a velocità k il gioco fa k*20/60 passi per fotogramma a 60 fps
  console.log(String(a).padStart(4),String(Sim.villagers().length).padStart(9),String(Sim.buildings().size).padStart(7),'  ',avg.toFixed(3).padStart(8),mx.toFixed(2).padStart(7),p99.toFixed(2).padStart(6),'   ',(avg*20).toFixed(1).padStart(6),'ms/s ',(avg*20*4/60).toFixed(2).padStart(6));
}
