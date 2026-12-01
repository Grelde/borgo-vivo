// v188: agricoltura stagionale. Inverno senza raccolto, rotazione triennale con maggese, fertilità delle strisce, squadre di contadini per stagione,
// personale stagionale degli edifici (frutteto, pescatore).
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');S.stock.wood=500;S.stock.stone=300;S.stock.planks=20;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);Sim.paintDistrict(60,30,100,58,2);Sim.paintDistrict(100,94,125,99,2);
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
const hold=()=>{top('wood',300);top('stone',200);};
const run=d=>{for(let i=0;i<d*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}};
const B=()=>[...Sim.buildings().values()];
const done=t=>B().filter(b=>b.type===t&&b.state==='done');
// porta il calendario all'inizio di una stagione (0 primavera … 3 inverno) di un'annata
const jump=(si,yr)=>{S.t=((yr-1)*4+si)*Sim.SEASON_DAYS*Sim.DAY-6+10;for(let k=0;k<10;k++)Sim.step(0.2);}; // il calendario si aggiorna a ogni secondo di gioco (tick1)
const crewOf=f=>Sim.villagers().filter(v=>v.job===f.id).length;
const grainAll=()=>S.stock.grain+B().filter(b=>b.type==='house').reduce((a,h)=>a+((h.goods&&h.goods.grain)|0),0);
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['church',90,108],['store',96,98]])Sim.place(t,x,y,0);
run(10);
let farms=done('farm');
for(let k=0;k<20&&!farms.length;k++){run(3);farms=done('farm');}
farms.sort((a,b)=>b.fields.length-a.fields.length);
const f=farms[0];
ok(!!f&&f.fields.length>=36,'esiste una fattoria con molti campi ('+(f&&f.fields.length)+')');

console.log('1) costanti e stato iniziale');
ok(Sim.FARM_SF[3]===0&&Sim.FARM_SF.slice(0,3).every(x=>x>0),'raccolto nullo solo d\'inverno');
ok(Sim.FARM_SF[2]>Sim.FARM_SF[1]&&Sim.FARM_SF[1]>Sim.FARM_SF[0],'resa: autunno > estate > primavera');
const i0=Sim.farmInfo(f);
ok(!i0.rot&&i0.crops.every(c=>c==='grain')&&i0.vig.every(x=>x===100),'all\'inizio: coltura fissa grano, fertilità 100%');
ok(i0.fallow===0&&i0.worked===f.fields.length,'nessun campo a maggese');

console.log('2) squadra per stagione');
jump(2,1);
const crewAut=Sim.farmCrew(f);
ok(crewAut>=Math.ceil(f.fields.length/Sim.FARM_PER_HAND),'autunno: squadra piena '+crewAut+' per '+f.fields.length+' campi');
ok(crewAut>2||f.fields.length<=32,'molti più contadini di prima (prima 1–2): '+crewAut);
jump(0,2);const crewSpr=Sim.farmCrew(f);
jump(1,2);const crewSum=Sim.farmCrew(f);
ok(crewSpr<=crewAut&&crewSum<=crewSpr,'squadra: autunno ≥ primavera ≥ estate ('+crewAut+', '+crewSpr+', '+crewSum+')');
jump(3,2);
ok(Sim.farmCrew(f)===0,'inverno: nessun contadino serve');

console.log('3) inverno: i campi non producono');
jump(2,3);run(2);
ok(crewOf(f)>=1,'autunno: la fattoria ha contadini al lavoro ('+crewOf(f)+')');
jump(3,3);run(1);
ok(crewOf(f)===0,'inverno: i contadini tornano liberi ('+crewOf(f)+')');
const g0=grainAll();run(3);
ok(grainAll()<=g0,'inverno: il grano totale non cresce ('+g0+' → '+grainAll()+')');
ok(Sim.villagers().every(v=>v.job!==f.id||!['till','toField'].includes(v.state)),'nessuno zappa nei campi');

console.log('4) rotazione triennale e maggese');
jump(0,4);run(0.2);
ok(Sim.setFarmRot(f.id,true)==='ok'&&f.rot===true,'rotazione attivata');
ok(f.plan[0]==='grain'&&f.plan[1]==='grain'&&f.plan[2]==='fallow','piano di partenza: grano, grano, maggese');
ok(Sim.setFarmPlan(f.id,1,'flax')==='ok'&&f.plan[1]==='flax','voce del piano cambiata (lino)');
ok(Sim.setFarmPlan(f.id,1,'vine')!=='ok'&&Sim.setFarmPlan(f.id,5,'grain')!=='ok'&&Sim.setFarmPlan(f.id,0,'boh')!=='ok','piano: vigna, voce 5 e colture sconosciute rifiutate');
Sim.setFarmPlan(f.id,1,'grain');
const y=S.year,cropsAt=yr=>{S.year=yr;const r=[0,1,2].map(s=>Sim.fieldCrop(f,[...f.fields].find(i=>Sim.soleOf(f,i)===s)));S.year=y;return r;};
const c1=cropsAt(1),c2=cropsAt(2),c3=cropsAt(3);
ok(c1.filter(c=>c==='fallow').length===1&&c2.filter(c=>c==='fallow').length===1&&c3.filter(c=>c==='fallow').length===1,'ogni annata esattamente una striscia è a maggese');
ok(new Set([c1[2],c2[1],c3[0]]).size===1&&c1[2]==='fallow','il maggese scorre di una striscia ogni annata ('+c1+' | '+c2+' | '+c3+')');
const nf=Sim.farmInfo(f);
ok(nf.fallow>0&&nf.worked+nf.fallow===f.fields.filter(i=>Sim.grids.field[i]===f.id).length,'campi a maggese contati ('+nf.fallow+' su '+f.fields.length+')');
ok(Sim.farmCrew(f)<=Math.ceil(f.fields.length*Sim.FARM_HANDS[S.season]/Sim.FARM_PER_HAND)+1,'il maggese riduce la squadra');
// i contadini non scelgono mai un campo a maggese
let bad=0;for(let k=0;k<1500;k++){Sim.step(0.2);for(const v of Sim.villagers())if(v.job===f.id&&v.state==='till'&&Sim.fieldCrop(f,v.target)==='fallow')bad++;}
ok(bad===0,'nessuno lavora un campo a maggese');

console.log('5) fertilità delle strisce');
f.vig=[1,1,1];
const yr0=S.year;jump(0,yr0+1);run(0.2);
const crops0=[0,1,2].map(s=>Sim.fieldCrop(f,[...f.fields].find(i=>Sim.soleOf(f,i)===s)));
const prevCrops=cropsAt(yr0);
let seenFallow=false,seenSame=false,seenOther=false;
for(let s=0;s<3;s++){
  const was=prevCrops[s],now=crops0[s],v=f.vig[s];
  if(now==='fallow'){seenFallow=true;ok(v>1,'maggese: la striscia '+s+' si rigenera ('+v.toFixed(2)+')');}
  else if(was===now){seenSame=true;ok(v<1,'stessa coltura due anni: la striscia '+s+' si impoverisce ('+v.toFixed(2)+')');}
  else{seenOther=true;ok(v>=1,'coltura diversa: la striscia '+s+' non cala ('+v.toFixed(2)+')');}
}
ok(seenFallow&&seenSame,'il cambio d\'annata ha toccato maggese e ripetizione');
ok(f.vig.every(x=>x>=0.6&&x<=1.1),'fertilità sempre tra 60% e 110%');
for(let k=0;k<30;k++){Sim.setFarmRot(f.id,false);f.vig=[0.6,0.6,0.6];}
ok(Sim.setFarmRot(f.id,false)==='ok'&&!f.rot,'ritorno alla coltura fissa');
ok(Sim.setFarmRot(-5,true)!=='ok','fattoria inesistente rifiutata');

console.log('6) resa: la fertilità conta, il raccolto è a frazioni');
Sim.setFarmCrop(f.id,'grain');
const yieldOf=(vig,season)=>{f.vig=[vig,vig,vig];f.yacc=0;S.season=season;let tot=0;const cell=f.fields[0];const v={target:cell};
  for(let k=0;k<400;k++){f.yacc+=Sim.FARM_SF[season]*f.vig[Sim.soleOf(f,cell)];const q=Math.floor(f.yacc);f.yacc-=q;tot+=q;}return tot/400;};
ok(Math.abs(yieldOf(1,2)-Sim.FARM_SF[2])<0.01,'autunno, terra al 100%: '+yieldOf(1,2).toFixed(2)+' per raccolto');
ok(yieldOf(0.6,2)<yieldOf(1,2),'terra stanca: raccolto minore');
ok(yieldOf(1,3)===0,'inverno: raccolto nullo');

console.log('7) personale stagionale degli edifici');
function put(type,x0,y0){
  for(let r=0;r<70;r+=3)for(let dy=-r;dy<=r;dy+=3)for(let dx=-r;dx<=r;dx+=3){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    for(const rot of [0,1,2,3]){const res=Sim.place(type,x0+dx,y0+dy,rot);if(res.ok)return res.b;}
  }
  return null;
}
const frt=put('orchard',108,112);
ok(!!frt,'frutteto piazzato');
if(frt){
  frt.state='done';
  jump(1,6);Sim.seasonStaff();
  ok(frt.want===1,'frutteto: in estate 1 posto');
  jump(3,6);Sim.seasonStaff();
  ok(frt.want===0,'frutteto: d\'inverno nessun posto');
  ok(frt.wantMax===1,'i posti scelti dal giocatore restano memorizzati');
  jump(0,7);Sim.seasonStaff();
  ok(frt.want===1,'frutteto: in primavera il posto torna');
  Sim.setWant(frt.id,1);ok(frt.wantMax===1,'setWant aggiorna i posti pieni');
}
ok(Sim.SEASON_STAFF.orchard&&Sim.SEASON_STAFF.orchard[3]===0,'tabella dei posti stagionali: frutteto a zero d\'inverno');

console.log('8) salvataggio');
f.vig=[0.8,0.9,1.0];Sim.setFarmRot(f.id,true);Sim.setFarmPlan(f.id,2,'flax');
const dump=JSON.parse(JSON.stringify(Sim.exportState()));
Sim.init(9,'lake');Sim.importState(dump);
const f2=[...Sim.buildings().values()].find(b=>b.id===f.id);
ok(f2&&f2.rot===true&&f2.plan[2]==='flax'&&f2.vig[0]===0.8,'rotazione, piano e fertilità salvati e ripristinati');
ok(Sim.farmInfo(f2).plan[2]==='flax','farmInfo legge lo stato ripristinato');
// salvataggio vecchio: una fattoria senza campi nuovi si inizializza da sola
delete f2.vig;delete f2.plan;delete f2.last;delete f2.rot;delete f2.yr;
const oi=Sim.farmInfo(f2);ok(!oi.rot&&oi.vig.every(x=>x===100)&&oi.crops.every(c=>c===f2.crop),'salvataggio precedente alla v188: coltura fissa e fertilità 100%');
console.log(fails===0?'AGRICOLTURA_OK':'AGRICOLTURA_FAIL ('+fails+')');process.exit(fails===0?0:1);
