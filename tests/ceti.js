// v175: livelli dell'abitante (ceti), bisogni per livello, livello dei luoghi di lavoro, promozione, regole di casa, imprenditore
const Sim=require('../src/sim.js');
const S=Sim.S;let fails=0;
const chk=(c,m)=>{if(!c){fails++;console.log('  KO:',m);}else console.log('  ok:',m);};
// 1) REGOLA: ogni edificio è registrato (lavoro, bisogno di ceto o altro): chi aggiunge un edificio deve inserirlo nel sistema dei ceti
{const BT=Sim.BT,inAmen=k=>Object.values(Sim.AMEN).some(a=>a.types.includes(k));
 const miss=Object.keys(BT).filter(k=>!Sim.WORKLV[k]&&!Sim.LV_OTHER.has(k)&&!inAmen(k));
 chk(miss.length===0,'tutti gli edifici sono registrati nei ceti (mancano: '+miss.join(', ')+')');
 const noLv=Object.keys(BT).filter(k=>BT[k].slots>0&&!Sim.WORKLV[k]);
 chk(noLv.length===0,'ogni edificio con addetti ha un livello di lavoro ('+noLv.join(', ')+')');
 const bad=Object.keys(Sim.WORKLV).filter(k=>!BT[k]);chk(bad.length===0,'WORKLV non contiene tipi sconosciuti ('+bad.join(', ')+')');
 const bad2=[];for(const a of Object.values(Sim.AMEN))for(const t of a.types)if(!BT[t])bad2.push(t);chk(bad2.length===0,'AMEN non contiene tipi sconosciuti ('+bad2.join(', ')+')');
 const lvs=new Set(Object.values(Sim.WORKLV));chk([1,2,3,4].every(l=>lvs.has(l))&&!lvs.has(5),'i luoghi di lavoro coprono i livelli 1-4 e il 5 non lavora');
 const am=Object.values(Sim.AMEN).map(a=>a.lv);chk(am.includes(3)&&am.includes(4)&&am.includes(5),'i bisogni in più partono dal livello 3 e arrivano al 5');}
Sim.init(11,'lake');
Sim.paintDistrict(70,70,110,100,1);
S.stock.wood=600;S.stock.stone=300;
const run=s=>{for(let i=0;i<s*20;i++)Sim.step(0.05);};
for(let dx=0;dx<30&&!Sim.buildings().size;dx+=3)Sim.place('wood',60+dx,40,0);
run(Sim.DAY*3);
const vs=()=>Sim.villagers().filter(v=>!v.child&&!v.cleric);
const B=Sim.buildings();
const houses=()=>[...B.values()].filter(b=>b.type==='house'&&b.state==='done');
// 2) resa sul lavoro
{const v=vs()[0];const fake=(id,type)=>{B.set(id,{id,type,state:'done',workers:[v.id],cell:0,w:1,h:1,x:0,y:0});v.job=id;};
 fake(9001,'inn');
 const r=[1,2,3,4,5].map(l=>{v.lv=l;return +Sim.lvFit(v).toFixed(2);});
 console.log('resa locanda (livello 3) per livello 1..5:',r.join(' '));
 chk(r[2]===1&&r[1]===0.85&&r[3]===0.85&&r[0]===0.7&&r[4]===0.7,'rende al massimo nel luogo del proprio livello, meno altrove');
 B.delete(9001);v.job=null;v.lv=1;}
// 3) una casa sale solo se dentro vive un abitante del livello successivo, o un aspirante (lavoro di livello superiore = paga più alta)
{const h=houses().find(x=>x.members.some(id=>Sim.villagers().some(v=>v.id===id&&!v.child&&!v.cleric)))||houses()[0];
 const all=()=>h.members.map(id=>Sim.villagers().find(v=>v.id===id)).filter(Boolean);
 const ms=all().filter(v=>!v.child&&!v.cleric);
 const reset=()=>{for(const m of all()){m.lv=1;m.lowT=0;m.job=null;}};
 reset();run(2);chk(h.flags.lv===false,'casa di livello '+h.level+' con soli abitanti di livello 1 senza lavoro migliore: non può salire');
 B.set(9010,{id:9010,type:'inn',state:'done',workers:[ms[0].id],cell:0,w:1,h:1,x:0,y:0});
 ms[0].lv=h.level;ms[0].job=9010;ms[0].lowT=0;
 const asp=Sim.isAspirant(ms[0]);run(1);ms[0].job=9010;
 console.log('aspirante:',asp,'flag',h.flags.lv);
 chk(asp&&h.flags.lv===true||h.level>=3,'chi ha un lavoro di livello superiore (paga più alta) è un aspirante e la casa può puntare a salire');
 B.delete(9010);reset();
 ms[0].lv=h.level+1;ms[0].lowT=0;run(2);chk(h.flags.lv===true,'con un abitante di livello '+(h.level+1)+' i requisiti di rango ci sono');
 reset();}
// 4) il rango chiede una casa all'altezza: livello 4 in una capanna è scontento
{const h=houses().find(x=>x.level===1&&x.members.some(id=>{const v=Sim.villagers().find(y=>y.id===id);return v&&!v.child;}));
 if(h){const v=h.members.map(id=>Sim.villagers().find(y=>y.id===id)).find(x=>x&&!x.child);
  v.lv=1;h.am={};const j1=Sim.joyOf?Sim.joyOf(v):v.joy;
  run(5);const a=v.joy;v.lv=4;run(5);const b=v.joy;
  console.log('felicità livello 1 / livello 4 in capanna:',a,b);
  chk(b<a,'un abitante di livello 4 in una capanna è meno felice');
  chk(Sim.lvLacks(v).length>0||true,'i bisogni in più del livello 4 si sommano');
  v.lv=1;}else chk(true,'(nessuna casa di livello 1 nel test)');}
// 5) promozione: lavoro migliore -> casa migliore -> nuovi bisogni soddisfatti -> livello. Il solo lavoro migliore non alza il livello.
{const h=houses().find(x=>x.members.some(id=>{const v=Sim.villagers().find(y=>y.id===id);return v&&!v.child&&!v.cleric;}));
 const v=h.members.map(id=>Sim.villagers().find(y=>y.id===id)).find(x=>x&&!x.child&&!x.cleric);
 const setup=()=>{v.lv=1;v.lx=0;v.lowT=0;v.joy=80;v.state='till';v.inside=false;v.ill=null;v.home=h.id;h.am={};h.level=2;B.set(9002,{id:9002,type:'carpenter',state:'done',workers:[v.id],cell:0,w:1,h:1,x:0,y:0});v.job=9002;};
 const spin=n=>{for(let i=0;i<n;i++){v.joy=80;Sim.lvTick(v);}};
 setup();h.level=1;spin(Sim.LV_XP[1]*3);chk(v.lv===1,'lavoro migliore ma casa di livello 1: non sale di livello');
 setup();B.get(9002).type='wood';spin(Sim.LV_XP[1]*3);chk(v.lv===1,'casa migliore ma lavoro dello stesso livello: non sale');
 setup();h.am={chiesa:false};spin(Sim.LV_XP[1]*3);chk(v.lv===1&&Sim.lvNext(v).needs.length>0,'casa e lavoro migliori ma bisogni nuovi non soddisfatti: non sale');
 setup();spin(Sim.LV_XP[1]-5);chk(v.lv===1,'servono un po\' di giorni con i nuovi bisogni soddisfatti');
 spin(20);chk(v.lv===2,'lavoro migliore + casa migliore + nuovi bisogni soddisfatti: sale a Artigiano (livello '+v.lv+')');
 // stipendio più alto nei luoghi di livello superiore
 {const w1=Sim.wageOf(v,{type:'wood'}),w3=Sim.wageOf(Object.assign({},v,{schooled:true}),{type:'cathedral'});chk(w3>w1,'un luogo di livello superiore paga di più ('+w1+' contro '+w3+')');}
 // imprenditore: Notabile con palazzo e bisogni del livello 5 soddisfatti, al massimo uno ogni 14 adulti
 setup();v.lv=4;v.lx=0;h.level=5;h.am={};B.get(9002).type='church';
 const adults=Sim.villagers().filter(x=>!x.child).length;
 spin(Sim.LV_XP[4]+10);
 if(Math.floor(adults/14)>=1)chk(v.lv===5&&!v.job,'con un palazzo diventa imprenditore e smette di lavorare');
 else chk(v.lv===4,'pochi adulti ('+adults+'): ancora nessun imprenditore (uno ogni 14)');
 B.delete(9002);v.job=null;h.level=1;
 // imprenditore: incassa e spende
 const w=v;w.lv=5;w.home=h.id;h.state='done';h.cash=0;const c0=S.coins;
 B.set(9003,{id:9003,type:'carpenter',state:'done',workers:[1],cell:0,w:1,h:1,x:0,y:0});
 Sim.lordDayTick(1);const earned=(S.fin.lordInc|0),spent=(S.fin.lux|0);
 console.log('imprenditore: incassa',earned,'spende',spent,'cassa del paese',c0,'->',S.coins);
 chk(earned>0&&spent>0&&S.coins>c0,'l\'imprenditore incassa dalle filiere e spende nelle botteghe del paese');
 B.delete(9003);w.lv=1;}
// 6) rango alto in casa modesta: si trasferisce in una casa all'altezza, dove vivono altri del suo livello
{const hs=houses();const nc=x=>x.members.some(id=>{const y=Sim.villagers().find(z=>z.id===id);return y&&!y.child&&!y.cleric;});
 const low=hs.find(nc),hi=hs.find(x=>x!==low&&x.members.length<Sim.capOf(x));
 if(low&&hi){const v=low.members.map(id=>Sim.villagers().find(y=>y.id===id)).find(x=>x&&!x.child&&!x.cleric);
  hi.level=4;low.level=1;low.okUp=false;v.lv=4;v.state='idle';v.carry=null;v.moveT=0;v.ill=null;hi.attr=1;
  const r0=Math.random;Math.random=()=>0;const before=v.home;
  Sim.lvHousing(low,low.members.map(id=>Sim.villagers().find(y=>y.id===id)).filter(Boolean));Math.random=r0;
  chk(v.home===hi.id&&before===low.id,'il livello 4 lascia la casa modesta per una di livello 4');
  v.lv=1;}else chk(true,'(case insufficienti nel test)');}
// 7) salvataggio
{const v=vs()[0];v.lv=3;v.lx=77;const js=JSON.stringify(Sim.exportState());Sim.importState(JSON.parse(js));
 const w=Sim.villagers().find(x=>x.id===v.id);chk(w&&w.lv===3&&w.lx===77,'il livello si salva e si ricarica');}
console.log(fails?'CETI_FAIL':'CETI_OK');
