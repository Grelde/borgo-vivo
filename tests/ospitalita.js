// v180: sovraffollamento solo per bambini o ospiti (editto di ospitalità); famiglie divise e ospiti a lungo pesano sulla felicità
const Sim=require('../src/sim.js');const S=Sim.S;
Sim.init(7,'lake');S.stock.wood=400;S.stock.stone=200;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['wood',30,60]])Sim.place(t,x,y,0);
const VM=id=>Sim.villagers().find(v=>v.id===id);let bad=0;const chk=(c,m)=>{if(!c){bad++;console.log('KO',m);}};
const h0={level:2,merged:0};
chk(Sim.capMax(h0)===Sim.capOf(h0),'senza editto nessun posto in più');
S.edicts.hosting=true;chk(Sim.capMax(h0)===Sim.capOf(h0)+1,'con l\'editto un posto in più');S.edicts.hosting=false;
chk(Sim.PROJ.some(p=>p.ed==='hosting'),'l\'editto ha il suo progetto');
for(let i=0;i<4*Sim.DAY/0.2;i++)Sim.step(0.2);
const hs=[...Sim.buildings().values()].filter(b=>b.type==='house'&&b.state==='done');
let over=0;for(const b of hs)if(b.members.length>Sim.capOf(b)){const ad=b.members.map(id=>VM(id)).filter(v=>v&&!v.child);if(ad.length>Sim.capOf(b))over++;}
console.log('case',hs.length,'con adulti oltre i posti (senza editto):',over);
chk(over<=Math.ceil(hs.length*0.15),'senza editto gli adulti non superano i posti (salvo il passaggio all\'età adulta)');
// felicità: famiglia divisa e ospitalità lunga
const b=hs.find(x=>x.members.length>=2);
if(b){const v=VM(b.members[0]);v.sepD=0;b.guestD=0;const j0=Sim.joyOf(v);
  v.sepD=Sim.SEP_GRACE+3;const j1=Sim.joyOf(v);chk(j1<j0,'lontano dalla famiglia scende la felicità '+j0+'->'+j1);
  v.sepD=0;b.guestD=Sim.HOST_GRACE+3;const j2=Sim.joyOf(v);chk(j2<j0,'ospitare a lungo scende la felicità '+j0+'->'+j2);
  b.guestD=0;}
console.log(bad?'OSPITALITA_FAIL':'OSPITALITA_OK');process.exit(bad?1:0);
