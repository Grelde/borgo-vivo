// v177: chi è senza casa (anche se ha già un lavoro) prende il posto libero in una casa; non resta in tenda finché non se ne va
const Sim=require('../src/sim.js');
const S=Sim.S;let fails=0;
const chk=(c,m)=>{if(!c){fails++;console.log('  KO:',m);}else console.log('  ok:',m);};
const run=s=>{for(let i=0;i<s*20;i++)Sim.step(0.05);};
for(const seed of [7,3,11]){
  Sim.init(seed,'lake');Sim.paintDistrict(70,70,110,100,1);
  run(120);
  const lay=()=>Sim.villagers().filter(v=>!v.cleric&&!v.home&&!v.newc);
  const room=()=>[...Sim.buildings().values()].some(b=>b.type==='house'&&b.state==='done'&&b.members.length<Sim.capOf(b));
  console.log('seed',seed,'abitanti',Sim.villagers().length,'case',[...Sim.buildings().values()].filter(b=>b.type==='house'&&b.state==='done').length,'senza casa (laici)',lay().length,'posto libero',room());
  chk(!(room()&&lay().length),'seed '+seed+': nessun laico resta senza casa se una casa ha posto');
  // forza il caso: un lavoratore perde la casa
  const w=Sim.villagers().find(v=>!v.child&&!v.cleric&&v.home&&v.job)||Sim.villagers().find(v=>!v.child&&!v.cleric&&v.home);
  const h=Sim.buildings().get(w.home);h.members=h.members.filter(id=>id!==w.id);w.home=null;
  run(30);
  chk(!!w.home&&!w.tentId,'seed '+seed+': chi ha un lavoro e perde la casa ne trova un\'altra con posto (home '+w.home+')');
}
console.log(fails?'SENZACASA_FAIL':'SENZACASA_OK');
