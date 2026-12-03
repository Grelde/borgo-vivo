// v202.4: la carbonaia lavora anche con poco legno quando serve carbone (fonderia), pece (cantiere navale) o potassa (saponificio, vetreria)
const Sim=require('../src/sim.js');const S=Sim.S;const T=Sim._t;
let fail=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fail++;};
Sim.init(7,'lake');
const bs=Sim.buildings();
const add=t=>{const id=900000+bs.size;bs.set(id,{id,type:t,state:'done',workers:[],cell:0});return id;};
const rm=id=>bs.delete(id);
S.stock.wood=10;S.stock.charcoal=0;S.stock.pitch=0;S.stock.potash=0;
ok(!T.charcoalWanted(),'senza nessun cliente e con 10 legni la carbonaia resta ferma');
let id=add('smelter');ok(T.charcoalWanted(),'con una fonderia serve carbone');S.stock.charcoal=6;ok(!T.charcoalWanted(),'con 6 carboni la fonderia è servita');rm(id);S.stock.charcoal=0;
id=add('shipyard');ok(T.charcoalWanted(),'con un cantiere navale serve pece');S.stock.pitch=4;ok(!T.charcoalWanted(),'con 4 pece il cantiere navale è servito');rm(id);S.stock.pitch=0;
id=add('soapery');ok(T.charcoalWanted(),'con un saponificio serve potassa');S.stock.potash=4;ok(!T.charcoalWanted(),'con 4 potassa il saponificio è servito');rm(id);S.stock.potash=0;
id=add('glassworks');ok(T.charcoalWanted(),'con una vetreria serve potassa');rm(id);
ok(!T.charcoalWanted(),'tolti i clienti la carbonaia torna ferma');
console.log(fail?'CARBONAIA_FAIL ('+fail+')':'CARBONAIA_OK');process.exit(fail?1:0);
