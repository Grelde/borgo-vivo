// v115: la capienza cresce solo fino al livello 3; dopo, solo con la fusione; il livello alto dà più benessere
const Sim=require('../src/sim.js');Sim.init(7,'lake');
let bad=0;const chk=(c,m)=>{if(!c){bad++;console.log('KO',m);}};
const h={level:1,merged:0};const cap=l=>{h.level=l;return Sim.capOf(h);};
chk(cap(1)===3&&cap(2)===4&&cap(3)===5,'capienza 3,4,5 fino al livello 3');
chk(cap(4)===5&&cap(5)===5,'livelli 4 e 5 non aumentano la capienza');
h.merged=1;chk(cap(4)===5+Sim.MERGE_CAP&&cap(1)===3+Sim.MERGE_CAP,'ogni fusione aggiunge posti');
chk(Sim.LV_JOY[4]>Sim.LV_JOY[2]&&Sim.LV_JOY[2]>Sim.LV_JOY[0],'più livello, più benessere');
console.log(bad?'CAPIENZA_FAIL':'CAPIENZA_OK');process.exit(bad?1:0);
