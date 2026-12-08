// v204: la famiglia con bottega continua a barattare la legna (e il resto del giardino) al banco del baratto: solo i prodotti di bottega si vendono per denaro.
// Un panettiere senza denari che ha bisogno di legna la ottiene barattando le sue verdure col banco (del baratto) di un fabbro di casa; il fabbro non offre mai attrezzi al baratto.
const Sim=require('../src/sim.js');const S=Sim.S;
Sim.init(7,'lake');S.stock.wood=500;S.stock.stone=300;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['church',90,108],['school',96,100]])Sim.place(t,x,y,0);
const step=()=>{Sim.step(0.2);S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,200);};
for(let i=0;i<20*Sim.DAY/0.2;i++)step();
const H=[...Sim.buildings().values()].filter(b=>b.type==='house'&&b.state==='done'&&b.members.length>0);
if(H.length<3){console.log('poche case');console.log('LEGNA_FAIL');process.exit(1);}
const [A,,C]=H;for(const h of H)for(const k of['craft','bake','weave','tailor'])h[k]=false;
let fw=0,toolsBarter=0;
for(let i=0;i<8*Sim.DAY/0.2;i++){
  A.craft=true;C.bake=true;C.cash=0;
  for(const h of H)if(h!==A&&h!==C)for(const k of ['veg','eggs','grain','fish','meat','game','berries','bread','firewood','tools','cloth','clothes'])h.goods[k]=0;
  A.goods.firewood=10;A.goods.tools=8;for(const k of ['veg','eggs','grain','berries'])A.goods[k]=0;C.goods.firewood=0;C.goods.veg=8;C.goods.eggs=8;
  step();
  for(const v of Sim.villagers())if(v.cargo&&v.cargo.owner===A.id&&!v.cargo.pay){if(v.cargo.t==='firewood'&&v.home===C.id)fw++;if(v.cargo.t==='tools')toolsBarter++;}
}
console.log('passi con legna barattata da C ad A',fw,'attrezzi barattati',toolsBarter);
const ok=fw>0&&toolsBarter===0;
console.log(ok?'LEGNA_OK':'LEGNA_FAIL');process.exit(ok?0:1);
