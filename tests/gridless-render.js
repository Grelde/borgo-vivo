// v202: aspetto organico («gridless»). La simulazione resta a celle; a schermo contorni morbidi (zone, sponde, impronte), strade curve, edifici con piccola rotazione propria, andatura libera.
// Con il finto DOM: softLoops dà anelli chiusi e stabili, la rotazione libera è piccola e deterministica (e non tocca mura e simili), drawGround non produce coordinate non valide.
const mk=()=>new Proxy(function(){},{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k==='then')return undefined;return mk();},apply:()=>mk(),construct:()=>mk(),set:()=>true});
global.THREE=new Proxy({},{get:(t,k)=>mk()});
// contesto 2D che registra i tracciati: conta i segmenti e le coordinate non valide
let lastImg=null,imgDraws=0;
const rec={moves:0,lines:0,bad:0,fills:0,strokes:0,minX:1e9,maxX:-1e9,minY:1e9,maxY:-1e9};
const note=(x,y)=>{if(!isFinite(x)||!isFinite(y)){rec.bad++;return;}rec.minX=Math.min(rec.minX,x);rec.maxX=Math.max(rec.maxX,x);rec.minY=Math.min(rec.minY,y);rec.maxY=Math.max(rec.maxY,y);};
const ctx2d=new Proxy({},{get:(t,k)=>{
  if(k==='moveTo')return(x,y)=>{rec.moves++;note(x,y);};
  if(k==='lineTo')return(x,y)=>{rec.lines++;note(x,y);};
  if(k==='fill')return()=>{rec.fills++;};
  if(k==='createImageData')return(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h});
  if(k==='putImageData')return(im)=>{lastImg=im;};
  if(k==='drawImage')return()=>{imgDraws++;};
  if(k==='stroke')return()=>{rec.strokes++;};
  if(k===Symbol.toPrimitive)return()=>0;if(k==='then')return undefined;
  return()=>mk();},set:()=>true});
const els={};
const el=(id)=>els[id]||(els[id]={id,hidden:false,style:{},classList:{_on:{},toggle(c,f){this._on[c]=f===undefined?!this._on[c]:!!f;},add(){},remove(){}},dataset:{s:'1'},appendChild(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],setPointerCapture(){},focus(){},innerHTML:'',textContent:'',clientWidth:900,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0,width:900,height:600}),lastChild:{textContent:''},getContext:()=>ctx2d});
global.document={getElementById:el,createElement:()=>el('x'+Math.random()),querySelectorAll:()=>[el('b1')]};
global.window={innerWidth:900,devicePixelRatio:1,matchMedia:()=>({matches:false})};
global.matchMedia=()=>({matches:false});
global.document.body={classList:{contains(){return false},add(){},remove(){},toggle(){}}};
global.addEventListener=()=>{};
global.requestAnimationFrame=()=>{};
global.performance=require('perf_hooks').performance;
global.ResizeObserver=class{observe(){}};
process.on('uncaughtException',e=>{console.log('ERRORE',e.stack);process.exit(1)});
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__begin=begin;global.__soft=softLoops;global.__free=freeYaw;global.__ents=ents;global.__draw=drawGround;global.__tex=()=>TEX;global.__layer=smoothLayer;global.__NOFREE=NOFREE;\n})();')+';global.Sim=Sim;');
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
const area=L=>{let a=0;for(let k=0;k<L.length;k++){const p=L[k],q=L[(k+1)%L.length];a+=p[0]*q[1]-q[0]*p[1];}return a/2;};
__begin('river');
const N=Sim.N||Math.sqrt(Sim.grids.dist.length);

// 1) softLoops su una maschera sintetica
console.log('contorni morbidi');
{
  const mask=new Set();const bx=20,by=20;
  for(let y=0;y<3;y++)for(let x=0;x<3;x++)mask.add((by+y)*N+bx+x);
  const lp=__soft(i=>mask.has(i),.2,2);
  ok(lp.length===1,'un blocco 3×3 dà un solo anello');
  const L=lp[0],a=Math.abs(area(L));
  ok(a>6&&a<9.9,'l\'area è vicina a quella del blocco ma con angoli arrotondati ('+a.toFixed(2)+' di 9)');
  const xs=L.map(p=>p[0]),ys=L.map(p=>p[1]);
  ok(Math.min(...xs)>bx-.4&&Math.max(...xs)<bx+3.4&&Math.min(...ys)>by-.4&&Math.max(...ys)<by+3.4,'il contorno resta a meno di mezza cella dal bordo vero');
  ok(L.length>=12*4,'il bordo ha molti più punti dei quattro angoli ('+L.length+')');
  const lp2=__soft(i=>mask.has(i),.2,2);
  ok(JSON.stringify(lp)===JSON.stringify(lp2),'stesso input, stesso contorno (stabile)');
  ok(L.every(p=>isFinite(p[0])&&isFinite(p[1])),'nessuna coordinata non valida');
  // anello con buco
  const ring=new Set(mask);ring.delete((by+1)*N+bx+1);
  const lr=__soft(i=>ring.has(i),.2,2);
  ok(lr.length===2,'un blocco con un buco dà due anelli ('+lr.length+')');
  ok(lr.length===2&&area(lr[0])*area(lr[1])<0,'il buco ha il senso opposto (si riempie bene)');
  // celle che si toccano solo in diagonale: deve terminare
  const dg=new Set([30*N+30,31*N+31]);
  const ld=__soft(i=>dg.has(i),.2,2);
  ok(ld.length>=1&&ld.every(l=>l.length>=3),'celle in diagonale: termina e dà anelli ('+ld.length+')');
  ok(__soft(()=>false).length===0,'maschera vuota: nessun anello');
  // due blocchi lontani
  const two=new Set([5*N+5,5*N+6,60*N+60]);
  ok(__soft(i=>two.has(i),.2,2).length===2,'due blocchi separati: due anelli');
}

// 2) rotazione libera degli edifici
console.log('rotazione libera');
{
  const fake=(type,id,w,h)=>({type,id,w,h});
  const a=__free(fake('smithy',7,6,6)),b=__free(fake('smithy',7,6,6)),c=__free(fake('smithy',8,6,6));
  ok(a===b,'la rotazione di un edificio è stabile');
  ok(a!==c,'edifici diversi ruotano in modo diverso');
  let mx=0;for(let id=1;id<400;id++)mx=Math.max(mx,Math.abs(__free(fake('smithy',id,6,6))));
  ok(mx<=.07+1e-9&&mx>.03,'la rotazione dei laboratori resta sotto 0,07 rad (max '+mx.toFixed(3)+')');
  let mh=0;for(let id=1;id<400;id++)mh=Math.max(mh,Math.abs(__free(fake('house',id,3,3))));
  ok(mh<=.03+1e-9&&mh>.01,'quella delle case resta sotto 0,03 rad (max '+mh.toFixed(3)+')');
  for(const t of ['walls','aqueduct','weir','noria','plaza','well','church'])ok(__free(fake(t,9,6,6))===0,t+' resta dritto');
  ok(__free(fake('smithy',9,24,30))===0,'le costruzioni molto grandi restano dritte');
  ok(Object.keys(Sim.BT).filter(k=>__NOFREE.has(k)&&!Sim.BT[k]).length===0,'la lista dei pezzi dritti non ha tipi sconosciuti');
}

// 2b) livelli informativi morbidi (fertilità, falde, attrattiva)
console.log('livelli morbidi');
{
  const g=Sim.grids,n=Math.sqrt(g.dist.length);
  const A=[24,150,64,.58],on=new Set();for(let y=40;y<46;y++)for(let x=40;x<46;x++)on.add(y*n+x);
  const d0=imgDraws;__layer(i=>on.has(i)?A:null,2);
  ok(imgDraws===d0+1,'il livello si ingrandisce con un solo drawImage');
  const d=lastImg.data,al=(x,y)=>d[(y*n+x)*4+3];
  ok(Math.abs(al(43,43)-.58*255)<6,'dentro la macchia l\'opacità resta quella del livello, 0,58 ('+al(43,43)+' su 255)');
  ok(al(30,30)===0,'lontano dalla macchia è trasparente');
  const e=[al(39,43),al(40,43),al(41,43),al(42,43)];
  ok(e[0]>0&&e[0]<e[1]&&e[1]<e[2]&&e[2]<=e[3],'al bordo la trasparenza sale a gradini sfumati, non di colpo ('+e.join(',')+')');
  ok(d[(43*n+43)*4]===24&&d[(43*n+43)*4+1]===150,'il colore resta quello giusto (non scurito dalla sfumatura)');
  const before=imgDraws;__layer(()=>null);ok(imgDraws===before,'livello vuoto: non disegna nulla');
  // le celle di fertilità/attrattiva reali non danno errori
  __layer(i=>({0:null}[0]));ok(true,'funzione che dà sempre null accettata');
}

// 3) disegno del terreno con zone, sponde e impronte
console.log('terreno');
{
  const g=Sim.grids;
  // una zona a L e una macchia di bosco protetto
  const set=(arr,v,cells)=>cells.forEach(([x,y])=>{arr[y*N+x]=v;});
  const cells=[];for(let y=70;y<76;y++)for(let x=70;x<80;x++)cells.push([x,y]);for(let y=76;y<84;y++)for(let x=70;x<74;x++)cells.push([x,y]);
  const keep=g.dist.slice();set(g.dist,1,cells);
  rec.moves=rec.lines=rec.bad=rec.fills=rec.strokes=0;rec.minX=rec.minY=1e9;rec.maxX=rec.maxY=-1e9;
  __draw();
  ok(rec.bad===0,'drawGround non produce coordinate non valide');
  ok(rec.lines>200,'il terreno ha molti segmenti curvi ('+rec.lines+')');
  ok(rec.fills>0&&rec.strokes>0,'riempimento e bordo delle zone disegnati');
  const T=__tex();
  ok(rec.minX>-.5*T/N&&rec.maxX<T*1.0+.5*T/N&&rec.minY>-.5*T/N&&rec.maxY<T+.5*T/N,'tutto resta dentro il terreno (±mezza cella)');
  const lz=__soft(i=>g.dist[i]===1,.22,2);
  ok(lz.length===1,'la zona a L è un solo anello');
  const az=Math.abs(area(lz[0]));
  ok(az>cells.length*.8&&az<cells.length*1.12,'l\'area della zona è vicina a quella delle celle ('+az.toFixed(1)+' di '+cells.length+')');
  g.dist.set(keep);
}

console.log(fails?('FALLITI '+fails):'GRIDLESS_OK');
process.exit(fails?1:0);
