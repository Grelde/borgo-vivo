// v195: gilda dei mastri costruttori
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=30;S.stock.iron=20;S.stock.bars=10;S.stock.rope=10;S.stock.charcoal=10;S.stock.leather=10;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
let feedHoney=false;const hold=()=>{top('wood',60);top('stone',30);top('iron',20);top('bars',10);top('charcoal',6);top('planks',22);top('charcoal',6);top('bars',10);top('charcoal',6);top('planks',22);top('charcoal',6);top('bars',10);top('charcoal',6);};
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
const ps=put('guildhall',108,112);
console.log('1) albero');
const by=Object.fromEntries(Sim.PROJ.map(p=>[p.id,p]));
ok(by.guildhall&&by.guildhall.br==='commercio'&&by.guildhall.rank===6&&by.guildhall.req.includes('taxoffice')&&by.guildhall.req.includes('mercery'),'gilda: Commercio, titolo 6, dopo ufficio delle tasse e merceria');
ok(by.guildhall.rank>=by.stonecarver.rank&&by.guildhall.rank>=by.beammaker.rank,'usa sculture e travi: titolo non inferiore a scalpellino ('+by.stonecarver.rank+') e bottega delle travi ('+by.beammaker.rank+')');
ok(Sim.PROJ.every(p=>(p.req||[]).every(q=>by[q].rank<=p.rank)),'nessun blueprint dipende da uno di titolo più alto');
ok(Sim.WORKLV.guildhall===4,'ceti: luogo di lavoro del livello 4');
ok(!!ps,'gilda piazzata');
ps.state='done';ps.prog=1;ps.workers.length=0;
S.stock.carvings=2;S.stock.beams=2;S.guildD=0;S.guildT=0;
const c0=Sim.costOf('mason');
Sim._t.guildTick();ok(S.stock.carvings===2&&!Sim.guildOn(),'senza capomastro lo statuto non si rinnova');
ps.workers.push(-1);S.guildT=0;Sim._t.guildTick();
ok(Sim.guildOn()&&S.guildD===Sim.GUILD_DAYS&&S.stock.carvings===1&&S.stock.beams===1,'con capomastro: statuto in vigore, usate 1 scultura e 1 trave');
const c1=Sim.costOf('mason');
ok(c1.wood<=c0.wood&&c1.stone<=c0.stone&&(c1.wood<c0.wood||c1.stone<c0.stone),'i nuovi edifici costano meno ('+c0.wood+'/'+c0.stone+' -> '+c1.wood+'/'+c1.stone+')');
ok(Math.abs(c1.wood-c0.wood*(1-Sim.GUILD_SAVE))<=1,'legno −'+Math.round(Sim.GUILD_SAVE*100)+'%');
S.guildT=0;Sim._t.guildTick();ok(S.guildD===Sim.GUILD_DAYS-1&&S.stock.carvings===1,'lo statuto dura: nessun consumo finché vale');
S.guildD=1;S.stock.beams=0;S.guildT=0;Sim._t.guildTick();ok(!Sim.guildOn(),'senza travi non si rinnova e scade');
const st=Sim.exportState();Sim.importState(JSON.parse(JSON.stringify(st)));
ok(typeof Sim.guildOn()==='boolean','il salvataggio si ricarica');
console.log(fails?'GILDA_FALLITA '+fails:'GILDA_OK');process.exit(fails?1:0);
