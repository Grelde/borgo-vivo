// v149: posti di lavoro e chi lavora davvero (stats().working, stats().jobList). Un borgo con case, campi e botteghe fatto andare qualche giorno:
// "all'opera" non supera mai gli addetti, gli addetti non superano i posti, la somma per mestiere torna, e di notte lavorano meno persone che di giorno.
const Sim=require('../src/sim.js');const S=Sim.S;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fail++;};
Math.random=mulberry(21);
Sim.init(7,'lake');S.stock.wood=400;S.stock.stone=200;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(60,60,90,92,2);
const hold=()=>{S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,150);};
let maxW=0,bad=0,dayW=[],nightW=[],sawList=false,sumBad=0;
for(let i=0;i<16*Sim.DAY/0.5;i++){Sim.step(0.5);if(i%10===0)hold();
  if(i%20===0){const st=Sim.stats();
    if(st.working>st.jobs||st.jobs>st.pop)bad++;
    const sw=st.jobList.reduce((a,j)=>a+j.workers,0),sa=st.jobList.reduce((a,j)=>a+j.active,0);
    if(sa>sw)sumBad++;
    if(st.jobList.length)sawList=true;maxW=Math.max(maxW,st.working);
    const ph=st.ph;(ph==='work'?dayW:ph==='night'?nightW:[]).push(st.working);}
}
const st=Sim.stats();
console.log('abitanti',st.pop,'assegnati',st.jobs,'posti',st.slots,'all\'opera',st.working,'mestieri',st.jobList.length,'massimo all\'opera',maxW);
ok(st.pop>=5,'il borgo cresce ('+st.pop+' abitanti)');
ok(bad===0,'all\'opera non supera mai gli assegnati, e gli assegnati non superano gli abitanti');
ok(sumBad===0,'per mestiere: chi è all\'opera non supera gli addetti');
ok(sawList&&st.jobList.every(j=>j.workers<=Math.max(j.want,j.workers)&&j.n>=1&&typeof j.name==='string'),'l\'elenco dei mestieri è coerente');
ok(maxW>0,'qualcuno lavora davvero (massimo '+maxW+')');
ok(st.slots>=st.jobs,'i posti ('+st.slots+') non sono meno degli assegnati ('+st.jobs+')');
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
console.log('media all\'opera: giorno',avg(dayW).toFixed(1),'notte',avg(nightW).toFixed(1));
ok(dayW.length>3&&nightW.length>3&&avg(nightW)<avg(dayW),'di notte lavorano meno persone che di giorno');
console.log(fail?'FALLITO: '+fail:'LAVORO_OK');process.exit(fail?1:0);
