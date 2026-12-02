// v190: il giocatore indica cosa commerciare (vendi sopra N / compra fino a N / mai); senza scelta decide il paese. Test senza grafica, rapido.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake');
const T={surplusOf:Sim.surplusOf,demandOf:Sim.demandOf,doTrade:Sim._t.doTrade};
ok(S.tradeSet&&Object.keys(S.tradeSet).length===0,'di partenza tutto automatico');
ok(Sim.tradeGoodsAll().includes('wood')&&Sim.tradeGoodsAll().includes('spirits')&&!Sim.tradeGoodsAll().includes('xx'),'le merci scelte sono quelle dei paesi');
ok(!Sim.setTradeGood('xx','sell',3)&&!Sim.setTradeGood('wood','boh',3),'merce o verso sconosciuti: rifiutati');
// vendita: automatico = sopra la scorta da tenere
S.stock.wood=Sim.T_KEEP.wood+20;
const auto=T.surplusOf('wood');
ok(auto>0&&auto<=20,'automatico: vende solo sopra la scorta da tenere ('+auto+')');
Sim.setTradeGood('wood','sell',S.stock.wood-5);
ok(T.surplusOf('wood')===5,'«vendi sopra N»: restano N pezzi, ne vende '+T.surplusOf('wood'));
Sim.setTradeGood('wood','sell',0);
ok(T.surplusOf('wood')>=auto+Sim.T_KEEP.wood-1,'«vendi sopra 0»: vende anche la scorta da tenere ('+T.surplusOf('wood')+')');
Sim.setTradeGood('wood','sell',-1);
ok(T.surplusOf('wood')===0,'«mai»: non vende nulla');
Sim.setTradeGood('wood','sell',null);
ok(T.surplusOf('wood')===auto&&!S.tradeSet.wood,'⟲ automatico: torna alla regola del paese, scelta cancellata');
// acquisto
S.stock.iron=0;
const dAuto=T.demandOf('iron');
ok(dAuto>0&&dAuto<=Sim.T_TARGET.iron,'automatico: compra fino al fabbisogno ('+dAuto+')');
Sim.setTradeGood('iron','buy',Sim.T_TARGET.iron+30);
ok(T.demandOf('iron')>Sim.T_TARGET.iron,'«compra fino a N» oltre l\'automatico: '+T.demandOf('iron'));
S.stock.iron=Sim.T_TARGET.iron+30;ok(T.demandOf('iron')===0,'raggiunto N: non compra più');
Sim.setTradeGood('iron','buy',-1);S.stock.iron=0;ok(T.demandOf('iron')===0,'«mai»: non compra');
Sim.setTradeGood('iron','buy',null);
// le assi senza falegnameria: automatico no, scelta del giocatore sì
S.stock.planks=0;ok(T.demandOf('planks')===0,'assi senza falegnameria: automatico non compra');
// (le assi scelte dal giocatore si comprano anche senza falegnameria, ma solo se c'è posto in un Magazzino: qui non ce n'è)
// una carovana rispetta le scelte
S.routes.find(r=>r.id==='n').open=true;S.coins=500;S.stock.wood=Sim.T_KEEP.wood+30;S.stock.iron=0;
Sim.setTradeGood('wood','sell',-1);
const e=T.doTrade({route:'n'});
ok(e&&!e.sold.some(x=>x.k==='wood'),'carovana: il legno escluso non si vende');
Sim.setTradeGood('wood','sell',null);Sim.setTradeGood('iron','buy',-1);
const e2=T.doTrade({route:'n'});
ok(!e2.bought.some(x=>x.k==='iron'),'carovana: il ferro escluso non si compra');
// salvataggio e caricamento
Sim.setTradeGood('stone','sell',12);Sim.setTradeGood('stone','buy',-1);
const d=JSON.parse(JSON.stringify(Sim.exportState()));
Sim.importState(d);
ok(S.tradeSet.stone&&S.tradeSet.stone.sell===12&&S.tradeSet.stone.buy===-1&&S.tradeSet.iron.buy===-1,'le scelte si salvano e si ricaricano');
const old=JSON.parse(JSON.stringify(Sim.exportState()));delete old.S.tradeSet;
Sim.importState(old);
ok(S.tradeSet&&typeof S.tradeSet==='object'&&Object.keys(S.tradeSet).length===0,'vecchio salvataggio senza scelte: tutto automatico');
const bad=JSON.parse(JSON.stringify(Sim.exportState()));bad.S.tradeSet={wood:{sell:'x',buy:-5},zzz:{sell:3},stone:{sell:99999}};
Sim.importState(bad);
ok(!S.tradeSet.wood&&!S.tradeSet.zzz&&S.tradeSet.stone.sell===Sim.TRADE_MAX,'valori sbagliati nel salvataggio: ripuliti');
console.log(fails?fails+' ERRORI':'SCELTE_OK');process.exit(fails?1:0);
