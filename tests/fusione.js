// v121: la fusione di due case è un cantiere con materiali portati dai costruttori
let sd=4242;Math.random=()=>{sd=(sd*1664525+1013904223)%4294967296;return sd/4294967296;};
const Sim=require('../src/sim.js');const S=Sim.S;
Sim.init(7,'lake');let remount=0;Sim.hooks.regarden=()=>{remount++;};S.rank=4;S.stock.wood=600;S.stock.stone=300;
Sim.paintDistrict(60,100,125,128,1);
for(let y=96;y<=132;y++)Sim.paintRoad(92,y);for(let x=56;x<=130;x++)Sim.paintRoad(x,114);Sim.place('well',84,96,0);
let started=0,A=null,seenGot=false,bad=0;
for(let i=0;i<45*Sim.DAY/0.2&&!(A&&!A.work);i++){Sim.step(0.2);
  if(i%10===0){S.stock.wood=Math.max(S.stock.wood,400);S.stock.stone=Math.max(S.stock.stone,200);S.stock.bread=Math.max(S.stock.bread,300);}
  if(!A&&i>12*Sim.DAY/0.2&&i%50===0){if(Sim.mergeTick()){A=[...Sim.buildings().values()].find(h=>h.work&&h.work.kind==='merge');started++;}}
  if(A&&A.work){if((A.got.wood|0)+(A.got.stone|0)>0)seenGot=true;}
}
console.log('fusione avviata',started,'completata',!!(A&&!A.work),'materiali visti in cantiere',seenGot);
if(!A){console.log('NESSUN candidato alla fusione in questa prova');process.exit(0);}
if(A.work){bad++;console.log('lavori non finiti');}
else{if(!A.wing||!A.wing.length){bad++;console.log('manca l\'ala');}if(!(A.merged>=1)){bad++;console.log('merged non aggiornato');}
  for(const i of A.ext)if(Sim.grids.occ[i]!==A.id){bad++;console.log('cella ext non occupata');break;}}
if(!seenGot){bad++;console.log('i costruttori non hanno portato materiali');}
console.log(bad?'FUSIONE_FAIL':'FUSIONE_OK');process.exit(bad?1:0);
