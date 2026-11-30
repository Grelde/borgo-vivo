// v182: bravura 0-100 per mestiere: cresce lavorando, cala se non si usa ma non sotto l'ultima soglia, assunti da fuori a 100, resa continua, priorità ai più bravi
const Sim=require('../src/sim.js');
const S=Sim.S;let fails=0;
const chk=(c,m)=>{if(!c){fails++;console.log('  KO:',m);}else console.log('  ok:',m);};
const run=s=>{for(let i=0;i<s*20;i++)Sim.step(0.05);};
Sim.init(7,'lake');Sim.paintDistrict(70,70,110,100,1);run(60);
const B=Sim.buildings();
const v=Sim.villagers().find(x=>!x.child&&!x.cleric);
const fake=(id,type)=>{B.set(id,{id,type,state:'done',workers:[v.id],cell:0,w:1,h:1,x:0,y:0});v.job=id;v.state='chop';v.inside=false;v.ill=null;};
fake(9001,'wood');v.sk={};v.skf={};v.sku={};
// 1) cresce con il lavoro: da incompetente a maestro in SK_DAYS giorni
chk(Sim.SKNAME[Sim.skLevel(v,'wood')]==='Incompetente','all\'inizio è incompetente');
const day=Sim.DAY;
for(let i=0;i<day*10;i++){v.state='chop';Sim.skillTick(v);}
const p10=Sim.skPts(v,'wood');console.log('dopo 10 giorni di lavoro:',p10.toFixed(1),'punti');
chk(Math.abs(p10-10/Sim.SK_DAYS*100)<0.5,'dopo 10 giorni il valore è ~'+(10/Sim.SK_DAYS*100).toFixed(1)+' ('+p10.toFixed(1)+')');
for(let i=0;i<day*Sim.SK_DAYS;i++){v.state='chop';Sim.skillTick(v);}
chk(Sim.skPts(v,'wood')===100&&Sim.SKNAME[Sim.skLevel(v,'wood')]==='Maestro','dopo '+Sim.SK_DAYS+' giorni è Maestro (100/100)');
chk(v.skf.wood===80,'la soglia minima di un maestro è 80');
// 2) la resa cresce con i punti
{const m=p=>{v.sk.wood=p;return Sim.skMul(v,'wood');};
 chk(m(0)===1&&m(100)>1.4&&m(20)<m(40)&&m(40)<m(60)&&m(60)<m(80),'la resa cresce con i punti (0: '+m(0)+', 50: '+m(50).toFixed(2)+', 100: '+m(100).toFixed(2)+')');}
// 3) soglie: arrivato a 40 non scende sotto 40, anche se sale fino a 59 e poi non usa più il mestiere
v.job=null;v.state='idle';
v.sk={wood:59.5};v.skf={wood:40};v.sku={wood:S.t};
const t0=S.t;
S.t=t0+Sim.SK_GRACE-10;for(let i=0;i<500;i++)Sim.skillTick(v);
chk(v.sk.wood===59.5,'entro il periodo di tolleranza (6 giorni) la bravura non cala');
S.t=t0+Sim.SK_GRACE+10;let prev=v.sk.wood;
for(let i=0;i<day*60;i++){Sim.skillTick(v);S.t+=1;}
chk(v.sk.wood===40,'senza usarlo torna a 40 e si ferma lì (valore '+v.sk.wood.toFixed(2)+')');
chk(v.sk.wood>=39,'non scende mai sotto la soglia di 40');
// 39 -> la soglia è 20
v.sk={wood:39};v.skf={wood:20};v.sku={wood:S.t-Sim.SK_GRACE-1};
for(let i=0;i<day*60;i++){Sim.skillTick(v);S.t+=1;}
chk(v.sk.wood===20,'chi non ha raggiunto 40 scende fino a 20, non sotto');
// salendo oltre una soglia la soglia sale
fake(9002,'wood');v.sk={wood:39.999};v.skf={wood:20};v.sku={};
for(let i=0;i<30;i++){v.state='chop';Sim.skillTick(v);}
chk(v.skf.wood===40,'superati i 40 punti la soglia minima passa a 40');
// 4) un altro mestiere non intacca il primo; cambiare lavoro fa crescere quello nuovo
fake(9003,'carpenter');v.sk={wood:70};v.skf={wood:60};v.sku={wood:S.t};
for(let i=0;i<day*2;i++){v.state='chop';Sim.skillTick(v);S.t+=1;}
chk(v.sk.wood===70&&v.sk.carpenter>0&&v.sku.wood<S.t,'con un nuovo mestiere cresce quello e il vecchio resta (70)');
B.delete(9001);B.delete(9002);B.delete(9003);v.job=null;
// 5) assunti da fuori: bravura 100
{const w=Sim.villagers().find(x=>x!==v&&!x.child&&!x.cleric);w.sk={};Sim.skSet(w,'carpenter',100);
 chk(w.sk.carpenter===100&&w.skf.carpenter===80,'chi viene da fuori ha già 100 e soglia 80');}
// 6) priorità a chi è più bravo nel mestiere tra i liberi
{const b={id:9100,type:'wood',state:'done',workers:[],cell:5000,w:1,h:1,x:0,y:0};
 const A={id:1e6,x:10,z:10,sk:{wood:90},skf:{},sku:{},trade:null,schooled:true,lv:1},C={id:1e6+1,x:10,z:10,sk:{wood:5},skf:{},sku:{},trade:null,schooled:true,lv:1};
 chk(Sim.jobCost(A,b)<Sim.jobCost(C,b),'a parità di distanza è preferito chi è più bravo ('+Math.round(Sim.jobCost(A,b))+' contro '+Math.round(Sim.jobCost(C,b))+')');
 const D={id:1e6+2,x:10,z:10,sk:{},skf:{},sku:{},trade:null,schooled:true,lv:1};
 chk(Sim.jobCost(A,b)<Sim.jobCost(D,b),'chi ha già bravura nel mestiere batte chi non ne ha');}
// 7) salvataggio: i punti e le soglie restano; i salvataggi vecchi (secondi di lavoro) si convertono
{const w=Sim.villagers().find(x=>!x.child&&!x.cleric);w.sk={wood:42.5};w.skf={wood:40};
 const js=JSON.stringify(Sim.exportState());Sim.importState(JSON.parse(js));
 const w2=Sim.villagers().find(x=>x.id===w.id);chk(w2.sk.wood===42.5&&w2.skf.wood===40,'punti e soglie si salvano e si ricaricano');
 const old=JSON.parse(JSON.stringify(Sim.exportState()));old.S.skv=undefined;delete old.S.skv;
 const wo=old.villagers.find(x=>x.id===w.id);wo.sk={wood:Sim.DAY*12};delete wo.skf;delete wo.sku;
 Sim.importState(old);const w3=Sim.villagers().find(x=>x.id===w.id);
 console.log('vecchio salvataggio: 12 giorni di lavoro ->',w3.sk.wood.toFixed(1),'punti, soglia',w3.skf.wood);
 chk(Math.abs(w3.sk.wood-25)<0.5&&w3.skf.wood===20,'salvataggio vecchio: 12 giorni di lavoro diventano 25 punti (soglia 20)');}
console.log(fails?'BRAVURA_FAIL':'BRAVURA_OK');
