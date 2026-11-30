// v173.1: controllo su TUTTI gli edifici: dalla prima costruzione il costo contiene solo materiali che si possono avere in quel momento.
// 1) nessun edificio chiede più assi, mattoni o calce di quanti i produttori ne accumulano (PLANK_CAP, BRICK_CAP, LIME_CAP): prima la Cattedrale chiedeva 50 assi e 60 calce.
// 2) assi, mattoni e calce compaiono nel costo solo da quando chi li produce si può sbloccare (falegnameria al Villaggio, fornace e calcinaio al Borgo): la Cappella chiedeva calce al Villaggio.
// 3) nessun giro vizioso: il Magazzino e i produttori non chiedono materiali che dipendono da loro (o da produttori che si sbloccano dopo).
// 4) senza Magazzino ogni edificio si paga solo con legno e pietra, alla pari (2 legni per asse, 1,5 pietre per mattone o calce).
// 5) il messaggio di piazzamento dice cosa manca e, per assi, mattoni e calce, anche il perché.
const Sim=require('../src/sim.js');
const fs=require('fs');
const src=fs.readFileSync(__dirname+'/../src/sim.js','utf8');
const a=src.indexOf('const PROJ=[');const b=src.indexOf('\n];',a);
const PROJ=eval('('+src.slice(a+'const PROJ='.length,b+2)+')');
const P={};for(const p of PROJ)P[p.id]=p;
const rk=id=>P[id]?P[id].rank:0;

let fails=0,n=0;const ok=(c,m)=>{n++;console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake','facile');
const BT=Sim.BT,S=Sim.S;
const DER=['planks','bricks','lime'];
const CAP={planks:Sim.PLANK_CAP,bricks:Sim.BRICK_CAP,lime:Sim.LIME_CAP};
const MAKER={planks:'carpenter',bricks:'brickworks',lime:'limekiln'}; // il produttore che si sblocca per primo
const WOOD_PER_PLANK=2,STONE_PER_BRICK=1.5;
const all=Object.keys(BT);

console.log('1) niente costi oltre il massimo che i produttori accumulano');
const over=[];for(const k of all)for(const m of DER)if((BT[k].cost[m]||0)>CAP[m])over.push(k+' '+m+' '+BT[k].cost[m]+'>'+CAP[m]);
ok(over.length===0,'nessun edificio chiede più di '+JSON.stringify(CAP)+(over.length?': '+over.join(', '):''));
const cc=BT.cathedral.cost;
ok(cc.planks===CAP.planks&&cc.lime===CAP.lime,'la Cattedrale chiede '+cc.planks+' assi e '+cc.lime+' calce (il massimo che si accumula)');
// vale come prima: 50 assi = 100 legni e 60 calce = 90 pietre, sopra 60 legni e 100 pietre
const cw=cc.wood+WOOD_PER_PLANK*cc.planks,cs=cc.stone+STONE_PER_BRICK*cc.lime;
ok(cw===160&&cs===190,'la Cattedrale vale come prima: '+cw+' legni e '+cs+' pietre equivalenti');

console.log('2) assi, mattoni e calce solo da quando il produttore si sblocca');
const early=[];for(const k of all)for(const m of DER)if((BT[k].cost[m]||0)>0&&rk(k)<rk(MAKER[m]))early.push(k+' (titolo '+rk(k)+') chiede '+m+' ma '+MAKER[m]+' è al titolo '+rk(MAKER[m]));
ok(early.length===0,'nessun edificio chiede un derivato prima che si possa produrre'+(early.length?': '+early.join('; '):''));
const ch=BT.chapel.cost;ok(!ch.lime&&ch.wood===6&&ch.stone===13&&ch.planks===3,'la Cappella: '+JSON.stringify(ch)+' (la calce è diventata pietra: 3 calci = 5 pietre)');

console.log('3) il Magazzino e i produttori non creano giri viziosi');
const prod=['store','carpenter','claypit','mason','brickworks','limekiln','sawmill','mortarworks','forester','charcoal','quarry','wood'];
const cyc=[];for(const k of prod)for(const m of DER){const q=BT[k].cost[m]||0;if(q>0&&!(rk(MAKER[m])<rk(k)))cyc.push(k+' chiede '+m+' che si produce solo dal titolo '+rk(MAKER[m]));}
ok(cyc.length===0,'ogni produttore chiede derivati solo di produttori di titolo più basso'+(cyc.length?': '+cyc.join('; '):''));
const st=BT.store.cost;ok(st.wood===20&&st.stone===4&&!DER.some(m=>st[m]),'il Magazzino costa 20 legni e 4 pietre, nessun derivato');
for(const k of ['carpenter','claypit','mason','limekiln']){const c=BT[k].cost;ok(!DER.some(m=>c[m]),k+' si paga solo in legno e pietra: '+JSON.stringify(c));}

console.log('4) dalla prima costruzione, senza Magazzino: solo legno e pietra, alla pari');
const bad=[],notRaw=[],loss=[];
for(const k of all){
  const c=BT[k].cost,r=Sim.costOf(k);
  for(const m of ['wood','stone',...DER])if(!Number.isFinite(r[m])||r[m]<0)bad.push(k+'.'+m+'='+r[m]);
  if(DER.some(m=>r[m]>0))notRaw.push(k);
  const w=c.wood+WOOD_PER_PLANK*(c.planks||0),s=c.stone+Math.ceil(STONE_PER_BRICK*(c.bricks||0))+Math.ceil(STONE_PER_BRICK*(c.lime||0));
  if(r.wood!==w||r.stone!==s)loss.push(k+' '+JSON.stringify(r)+' attesi legno '+w+' pietra '+s);
}
ok(bad.length===0,'costOf finito e non negativo per tutti i '+all.length+' edifici'+(bad.length?': '+bad.slice(0,4).join(', '):''));
ok(notRaw.length===0,'senza Magazzino nessun edificio chiede assi, mattoni o calce'+(notRaw.length?': '+notRaw.slice(0,6).join(', '):''));
ok(loss.length===0,'il cambio in legno e pietra è sempre alla pari'+(loss.length?': '+loss.slice(0,4).join('; '):''));
S.stock.wood=Math.max(S.stock.wood,800);S.stock.stone=Math.max(S.stock.stone,800);
const poor=all.filter(k=>!Sim.afford(k));
ok(poor.length===0,'con 800 legni e 800 pietre ogni edificio è alla portata del cantiere'+(poor.length?': '+poor.slice(0,5).join(', '):''));

console.log('5) il messaggio di piazzamento dice cosa manca');
S.stock.wood=1;S.stock.stone=0;
let res=null;
for(let r=0;r<70&&!res;r+=2)for(let dy=-r;dy<=r&&!res;dy+=2)for(let dx=-r;dx<=r&&!res;dx+=2){
  if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
  const q=Sim.place('school',96+dx,98+dy,0);
  if(q.ok||/insufficienti/.test(q.msg||''))res=q;
}
ok(res&&!res.ok&&/mancano legno \d+, pietra \d+/.test(res.msg),'senza legno né pietra: «'+(res&&res.msg)+'»');
ok(res&&!/assi|mattoni|calce/.test(res.msg.split('mancano')[1]||''),'senza Magazzino il messaggio non nomina assi, mattoni o calce');
console.log('6) con Magazzino e produttori pronti la Cattedrale si può davvero pagare');
const W=Sim._t;
function put1(type,x0,y0){for(let r=0;r<70;r+=3)for(let dy=-r;dy<=r;dy+=3)for(let dx=-r;dx<=r;dx+=3){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;for(const rot of [0,1,2,3]){const q=Sim.place(type,x0+dx,y0+dy,rot);if(q.ok)return q.b;}}return null;}
S.stock.wood=800;S.stock.stone=800;
const made=['store','carpenter','limekiln'].map((t,i)=>put1(t,96+i*12,98));
ok(made.every(Boolean),'piazzati Magazzino, falegnameria e calcinaio');
for(const m of made)if(m)W.finish(m);
const cat=Sim.costOf('cathedral');
ok(cat.planks===24&&cat.lime===30&&cat.wood===112&&cat.stone===145,'con i produttori la Cattedrale costa '+JSON.stringify(cat));
// produttori all'opera: le scorte arrivano al massimo e il costo è alla portata
S.stock.planks=Sim.PLANK_CAP;S.stock.lime=Sim.LIME_CAP;
ok(Sim.afford('cathedral'),'con le assi e la calce al massimo di produzione (24 e 30) la Cattedrale è alla portata');
ok(Sim.afford('abbey'),'anche l\'Abbazia (24 assi, 30 calce) è alla portata');
console.log(fails?'COSTI_CATENA_FALLITO '+fails:'COSTI_CATENA_OK '+n+' controlli');process.exit(fails?1:0);
