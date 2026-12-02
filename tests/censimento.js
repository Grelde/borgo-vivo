// v197: censimento degli edifici (Sim.census): conteggi per tipo (finiti e in cantiere), case a parte per livello, edifici demoliti non contati.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=900;S.stock.stone=400;S.stock.planks=60;
const c0=Sim.census();
ok(c0.total===c0.done+c0.site,'totale = finiti + cantieri');
ok(c0.houses&&Array.isArray(c0.houses.byLevel)&&c0.houses.byLevel.length===6,'le case hanno la tabella per livello');
const baseWood=(c0.byType.wood||{done:0,site:0}).done+(c0.byType.wood||{done:0,site:0}).site;
const put=(type,x0,y0)=>{for(let r=0;r<70;r+=3)for(let dy=-r;dy<=r;dy+=3)for(let dx=-r;dx<=r;dx+=3){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;for(const rot of [0,1,2,3]){const res=Sim.place(type,x0+dx,y0+dy,rot);if(res.ok)return res.b;}}return null;};
const a=put('wood',60,60),b=put('wood',90,60),s=put('store',64,90);
ok(a&&b&&s,'tre edifici piazzati (2 taglialegna, 1 magazzino)');
let c=Sim.census();
const w=c.byType.wood;
ok(w&&w.done+w.site===baseWood+2,'due taglialegna in più nel censimento ('+(w&&w.done+w.site)+')');
ok(w.ids.includes(a.id)&&w.ids.includes(b.id),'gli id dei taglialegna sono elencati');
ok(w.name==='Taglialegna','il nome viene da BT');
ok(c.byType.store&&c.byType.store.ids.includes(s.id),'il magazzino compare');
ok(c.total===c0.total+3,'il totale cresce di 3 ('+c.total+' contro '+c0.total+')');
// i cantieri si contano a parte, poi diventano finiti
const siteBefore=c.site;
for(let i=0;i<Sim.DAY*4/0.2;i++){S.stock.wood=Math.max(S.stock.wood,200);S.stock.stone=Math.max(S.stock.stone,100);Sim.step(0.2);}
const c2=Sim.census();
ok(c2.total>=c.total,'dopo qualche giorno il totale non cala');
ok(c2.done+c2.site===c2.total,'finiti + cantieri = totale anche dopo la simulazione');
// demolire toglie dal conteggio
const before=Sim.census().byType.wood.ids.length;
Sim.removeBuilding(a.id);
const after=Sim.census().byType.wood.ids.length;
ok(after===before-1,'un edificio demolito esce dal censimento');
// le case non finiscono tra i tipi: stanno a parte
ok(!Sim.census().byType.house,'le case non sono tra i tipi ma a parte');
const hh=Sim.census().houses;
ok(hh.byLevel.reduce((x,y)=>x+y,0)===hh.done,'le case finite sono distribuite sui livelli');
console.log(fails?'CENSIMENTO: '+fails+' FALLIMENTI':'CENSIMENTO OK');process.exit(fails?1:0);
