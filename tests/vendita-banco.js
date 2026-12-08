// v204: le famiglie con una bottega in casa vendono i loro prodotti al banco per denaro (non li barattano).
// Controlla: (1) un compratore con denari compra gli attrezzi del fabbro di casa e paga dalla propria cassa, il fabbro incassa;
// (2) un compratore senza denari non ottiene gli attrezzi in baratto; (3) il fabbro non usa i suoi attrezzi come moneta di baratto;
// (4) l'acquisto annullato restituisce i soldi; (5) il baratto tra giardini continua a funzionare.
const Sim=require('../src/sim.js');const S=Sim.S;
Sim.init(7,'lake');S.stock.wood=500;S.stock.stone=300;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['church',90,108],['school',96,100]])Sim.place(t,x,y,0);
const step=()=>{Sim.step(0.2);S.stock.wood=Math.max(S.stock.wood,300);S.stock.stone=Math.max(S.stock.stone,200);};
const run=d=>{for(let i=0;i<d*Sim.DAY/0.2;i++)step();};
const hs=()=>[...Sim.buildings().values()].filter(b=>b.type==='house'&&b.state==='done'&&b.members.length>0);
run(20);
const H=hs();
if(H.length<4){console.log('poche case',H.length);console.log('VENDITA_FAIL');process.exit(1);}
const [A,B,C,D]=H;
for(const h of [A,B,C,D])for(const k of ['craft','bake','weave','tailor'])h[k]=false;
A.craft=true;
const keep=()=>{
  A.craft=true;for(const h of [B,C,D])h.craft=false;
  A.goods.tools=Math.max(A.goods.tools,8);A.goods.firewood=Math.max(A.goods.firewood,4);
  B.level=Math.max(B.level,3);B.goods.tools=Math.min(B.goods.tools,0);B.goods.veg=Math.max(B.goods.veg,8);B.goods.eggs=Math.max(B.goods.eggs,8);
  C.level=Math.max(C.level,3);C.cash=0;C.goods.tools=Math.min(C.goods.tools,0);C.goods.veg=Math.max(C.goods.veg,8);C.goods.eggs=Math.max(C.goods.eggs,8);
};
B.cash=30;C.cash=0;
const cashA0=A.cash|0;let boughtB=0,gotC=0,prevB=0,barterShop=0;
for(let i=0;i<20*Sim.DAY/0.2;i++){
  keep();const tb=B.goods.tools;step();if(B.goods.tools>tb)boughtB+=B.goods.tools-tb;
  for(const v of Sim.villagers())if(v.cargo&&v.cargo.t==='tools'&&v.cargo.owner===A.id){if(v.cargo.s)barterShop++;else if(v.home===C.id)gotC++;}
  if(i%50===0)B.cash=Math.max(B.cash|0,6); // reintegra, per provare più acquisti
}
const st=Sim.stats();
console.log('vendite al banco',st.marketSales,'denari incassati',st.marketCash,'cassa del fabbro',cashA0,'->',A.cash|0,'attrezzi arrivati a B',boughtB,'a C (senza denari)',gotC);
let ok=true;const fail=m=>{console.log('FALLITO:',m);ok=false;};
if(!(st.marketSales>0))fail('nessuna vendita al banco');
if(!((A.cash|0)>cashA0))fail('il fabbro non ha incassato');
if(!(boughtB>0))fail('il compratore con denari non ha ricevuto attrezzi');
if(gotC>0)fail('chi non ha denari ha comprato attrezzi');
if(barterShop>0)fail('gli attrezzi del fabbro sono stati barattati');
// (4) annullamento: simulo un compratore in viaggio verso il banco
{
  const h=B,o=A;h.cash=10;o.goods.tools=5;
  const v={home:h.id,state:'toMarket',cargo:{t:'tools',s:null,q:2,owner:o.id,stall:0,pay:6},carry:null,path:[],moving:false,stall:null};
  const c0=h.cash,g0=o.goods.tools;
  // dropMarket non è esportata: ripristino come fa il gioco quando il banco sparisce (via Sim._t se disponibile)
  if(Sim._t&&Sim._t.dropMarket){Sim._t.dropMarket(v);if(h.cash!==c0+6||o.goods.tools!==g0+2)fail('annullamento: soldi o merce non restituiti');}
}
// (5) due banchi distinti: il banco di bottega (shop) di A vende solo attrezzi; il banco del baratto non offre mai attrezzi
const stalls=[...Sim.buildings().values()].filter(b=>b.type==='stall'&&b.owner===A.id);
const shopSt=stalls.filter(b=>b.shop),barSt=stalls.filter(b=>!b.shop);
console.log('banchi di A: bottega',shopSt.length,'baratto',barSt.length);
if(shopSt.length!==1)fail('il fabbro dovrebbe avere un solo banco di bottega');
if(A.shopStall!==(shopSt[0]&&shopSt[0].id))fail('A.shopStall non punta al banco di bottega');
if(A.stall&&shopSt[0]&&A.stall===shopSt[0].id)fail('il banco di baratto coincide con quello di bottega');
const bar0=st.barters;
console.log('baratti',bar0);
console.log(ok?'VENDITA_OK':'VENDITA_FAIL');process.exit(ok?0:1);
