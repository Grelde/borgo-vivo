// v101: cenere e sapone. Potassa dalla carbonaia, sego (macellaio, qui fornito), saponaio, copertura che abbassa le malattie.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('bars',6);top('planks',22);top('tallow',6);top('potash',6);};
const run=d=>{for(let i=0;i<d*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}};
const B=()=>[...Sim.buildings().values()];
const done=t=>B().filter(b=>b.type===t&&b.state==='done');
function put1(type,x0,y0){
  for(let r=0;r<70;r+=3)for(let dy=-r;dy<=r;dy+=3)for(let dx=-r;dx<=r;dx+=3){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    for(const rot of [0,1,2,3]){const res=Sim.place(type,x0+dx,y0+dy,rot);if(res.ok)return res.b;}
  }
  return null;
}
const put=(type,x0,y0)=>put1(type,x0,y0)||[[90,125],[115,80],[75,100],[120,115],[65,115],[95,70],[110,135]].map(o=>put1(type,o[0],o[1])).find(Boolean)||null;
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['church',90,108],['store',96,98]])Sim.place(t,x,y,0);
const stM=put('store',96,125);
const so=put('soapery',108,112),ca=put('charcoal',70,78);
S.stock.wood=Math.min(S.stock.wood,60);S.stock.stone=Math.min(S.stock.stone,30);S.extra={};
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.soapery&&by.soapery.br==='chiesa'&&by.soapery.rank===4&&by.soapery.req.includes('infirmary'),'saponaio: Chiesa e Curia, titolo 4, dopo l\'ospizio');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].br===p.br&&by[q].rank<=p.rank)),'prerequisiti nello stesso ramo e di titolo non successivo');
console.log('2) piazzamento');
ok(!!stM,'piazzato: secondo Magazzino');for(const [n,b] of [['saponaio',so],['carbonaia',ca]])ok(!!b,'piazzato: '+n);
console.log('3) produzione');
run(40);
ok(done('soapery').length>=1&&done('soapery')[0].workers.length>=1,'saponaio al lavoro');ok(done('charcoal').length>=1,'carbonaia costruita');
console.log('   scorte',JSON.stringify({potash:S.stock.potash,tallow:S.stock.tallow,soap:S.stock.soap}),'cicli',JSON.stringify(S.made));
S.stock.potash=0;S.stock.wood=60;S.ashN=0;S.stock.charcoal=0;for(let i=0;i<3;i++)Sim._t.WS.charcoal.run(null);
ok(S.stock.potash===1,'la carbonaia dà 1 potassa ogni 3 cicli: '+S.stock.potash);
ok((S.made.soapery|0)>0&&(S.stock.soap|0)>0,'il saponaio ha fatto sapone: '+S.stock.soap);
console.log('4) effetti');
S.stock.soap=0;ok(Sim.soapCover()===0,'senza sapone copertura 0');
S.stock.soap=Sim.villagers().length*Sim.SOAP_COVER+1;ok(Sim.soapCover()===1,'con sapone per il 25% copertura piena');
S.stock.soap=10;S.soapT=0;S.soapAcc=0;S.t+=Sim.DAY*2;Sim._t.soapTick();ok(S.stock.soap<10||Sim.villagers().length<Sim.SOAP_PER,'il sapone si consuma');
ok(Sim.STORE_KEYS.includes('soap')&&Sim.STORE_KEYS.includes('potash')&&Sim.STORE_KEYS.includes('tallow'),'chiavi di magazzino presenti');
// malattie: con tutto il paese coperto di sapone si ammalano meno persone
function sick(cover){Sim.init(11,'lake','facile');Sim.paintDistrict(60,100,125,128,1);for(const [t,x,y] of [['plaza',90,90],['well',84,96],['church',90,108],['store',96,98]])Sim.place(t,x,y,0);
  let n=0;for(let i=0;i<60*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0){S.stock.soap=cover?1000:0;top('wood',60);top('stone',30);}if(i%50===0)n=Math.max(n,Sim.villagers().filter(v=>v.ill).length);}
  return {n,tot:S.sickTot};}
const a=sick(false),b=sick(true);console.log('   malati senza sapone',JSON.stringify(a),'con sapone',JSON.stringify(b));
ok(b.tot<=a.tot||a.tot<3,'con il sapone non si ammala più gente (campione piccolo, solo controllo di coerenza)');
console.log(fails?'SAPONE_FALLITO '+fails:'SAPONE_OK');process.exit(fails?1:0);
