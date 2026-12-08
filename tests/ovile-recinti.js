// v205.2: più ovili nello stesso pascolo: ogni recinto è suo (nessuna cella in comune), connesso, con l'impronta dentro; demolire un ovile libera il pascolo ai vicini; un salvataggio vecchio con recinti sovrapposti viene rimesso in ordine; nella grafica le pecore restano nel recinto del proprio ovile e il modello finito non ripete la staccionata.
const mk=()=>new Proxy(function(){},{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k==='then')return undefined;return mk();},apply:()=>mk(),construct:()=>mk(),set:()=>true});
global.THREE=new Proxy({},{get:(t,k)=>mk()});
const els={};
const el=(id)=>els[id]||(els[id]={id,hidden:false,style:{},classList:{toggle(){},add(){},remove(){}},dataset:{s:'1'},appendChild(){},addEventListener(){},setPointerCapture(){},focus(){},innerHTML:'',textContent:'',clientWidth:900,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0,width:900,height:600}),lastChild:{textContent:''},getContext:()=>mk()});
global.document={getElementById:el,createElement:()=>el('x'+Math.random()),querySelectorAll:()=>[el('b1')]};
global.window={innerWidth:900,devicePixelRatio:1,matchMedia:()=>({matches:false})};
global.matchMedia=()=>({matches:false});
global.document.body={classList:{contains(){return false},add(){},remove(){},toggle(){}}};
global.addEventListener=()=>{};
let frames=0;
global.requestAnimationFrame=(f)=>{if(frames++<300)setTimeout(()=>f(performance.now()+frames*16),0);};
global.performance=require('perf_hooks').performance;
global.ResizeObserver=class{observe(){}};
process.on('uncaughtException',e=>{console.log('ERRORE',e.stack);process.exit(1)});
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__begin=begin;global.__ents=ents;global.__animSheep=animSheep;requestAnimationFrame(frame);\n})();')+';global.Sim=Sim;');
__begin('lake');
const S=Sim.S,N=Sim.N,CS=Sim.CS,W=Sim.W;let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
const hold=()=>{S.stock.wood=Math.max(S.stock.wood,500);S.stock.stone=Math.max(S.stock.stone,300);};
// cerca un'area libera dove entrano 4 ovili vicini dentro un pascolo
let base=null,folds=[];
outer:for(let y0=8;y0<N-30;y0+=4)for(let x0=8;x0<N-44;x0+=4){
  for(const b of [...Sim.buildings().values()].filter(b=>b.type==='sheepfold'))Sim.removeBuilding(b.id,true);
  hold();Sim.paintDistrict(x0,y0,x0+24,y0+16,5);
  const got=[];for(const [dx,dy] of [[1,1],[8,1],[1,9],[8,9]]){const r=Sim.place('sheepfold',x0+dx,y0+dy,0);if(r.ok)got.push(r.b);}
  if(got.length===4){base=[x0,y0];folds=got;break outer;}
}
ok(!!base,'quattro ovili piazzati vicini nello stesso pascolo');
if(!base){console.log('FALLITO');process.exit(1);}
for(let i=0;i<20000&&folds.some(f=>f.state!=='done');i++){Sim.step(0.05);if(i%20===0)hold();}
ok(folds.every(f=>f.state==='done'),'ovili completati');
const cells=b=>new Set(b.pen);
const overlap=(a,b)=>{const B=cells(b);for(const i of a.pen)if(B.has(i))return true;return false;};
let ov=0;for(let i=0;i<folds.length;i++)for(let j=i+1;j<folds.length;j++)if(overlap(folds[i],folds[j]))ov++;
ok(ov===0,'nessuna cella di recinto in comune tra due ovili ('+ov+' coppie sovrapposte)');
for(const f of folds){
  const pen=cells(f);
  let fp=true;for(let y=f.y;y<f.y+f.h;y++)for(let x=f.x;x<f.x+f.w;x++)if(!pen.has(y*N+x))fp=false;
  const seen=new Set([f.pen[0]]),q=[f.pen[0]];
  for(let k=0;k<q.length;k++){const i=q[k],x=i%N,y=(i/N)|0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=N||ny>=N)continue;const j=ny*N+nx;if(pen.has(j)&&!seen.has(j)){seen.add(j);q.push(j);}}}
  ok(fp&&seen.size===pen.size&&f.fields.length<=90,'ovile '+f.id+': impronta dentro, recinto connesso ('+f.pen.length+' celle), pascolo libero '+f.fields.length+' ≤ 90');
}
ok(folds.every(f=>f.fields.every(i=>Sim.grids.dist[i]===5)),'ogni cella di pascolo libero è zona Pascolo');
// grafica: modello finito senza staccionata propria, pecore solo nel proprio recinto
let stay=0;
for(const f of folds){
  const e=__ents.get(f.id);ok(!!e&&!!e.pen&&!!e.sheep,'ovile '+f.id+': recinto grafico e pecore');
  const pen=cells(f),cellOf=(x,z)=>Math.floor((z+W/2)/CS)*N+Math.floor((x+W/2)/CS);
  for(let i=0;i<3000;i++){__animSheep(e,0.1);for(const s of e.sheep.list)if(!pen.has(cellOf(s.x,s.z))||!e.sheep.free.has(s.c))stay++;}
}
ok(stay===0,'in 3000 passi nessuna pecora esce dal recinto del proprio ovile (violazioni '+stay+')');
// demolizione: i vicini si riprendono il pascolo liberato e i recinti grafici si rifanno
const [gone,...rest]=folds,before=rest.map(f=>f.pen.length),scarce=rest.some(f=>f.fields.length<90);
Sim.removeBuilding(gone.id,true);
const after=rest.map(f=>f.pen.length);
ok(after.every((n,k)=>n>=before[k])&&(!scarce||after.some((n,k)=>n>before[k])),'demolito un ovile, i vicini non perdono celle e, se il pascolo era scarso, uno si allarga ('+before+' → '+after+')');
ok(rest.every(f=>{const e=__ents.get(f.id);return e&&e.sheep&&e.sheep.free.size===f.fields.length;}),'le pecore dei vicini seguono il nuovo recinto');
let ov2=0;for(let i=0;i<rest.length;i++)for(let j=i+1;j<rest.length;j++)if(overlap(rest[i],rest[j]))ov2++;
ok(ov2===0,'dopo la demolizione ancora nessuna sovrapposizione');
// salvataggio vecchio: recinti sovrapposti → rimessi in ordine al caricamento
for(const f of rest){f.pen=f.pen.concat(rest[0].pen);f.fields=f.fields.concat(rest[0].fields).slice(0,90);}
const snap=JSON.parse(JSON.stringify(Sim.exportState()));
Sim.importState(snap);
const R=[...Sim.buildings().values()].filter(b=>b.type==='sheepfold');
let ov3=0;for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++)if(overlap(R[i],R[j]))ov3++;
ok(R.length===rest.length&&ov3===0,'un salvataggio con recinti sovrapposti viene rimesso in ordine ('+ov3+' sovrapposizioni)');
console.log(fails?('FALLITI '+fails):'OVILE_RECINTI_OK');process.exit(fails?1:0);
