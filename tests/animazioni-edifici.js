// v113: animazioni degli edifici. Usa un THREE minimo con trasformazioni vere (il resto resta finto) per controllare che
// ogni edificio costruito dal giocatore abbia un'animazione, che si muova davvero, che non produca numeri non validi,
// che resti nascosta in cantiere e che le figurine non finiscano dentro i muri del modello.
let ID=1;
const mk=()=>new Proxy(function(){},{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k==='then')return undefined;return mk();},apply:()=>mk(),construct:()=>mk(),set:()=>true});

class V{constructor(){this.x=0;this.y=0;this.z=0;}set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}setScalar(s){return this.set(s,s,s);}}
class O{constructor(){this.id=ID++;this.position=new V();this.rotation=new V();this.scale=new V().set(1,1,1);this.children=[];this.parent=null;this.visible=true;this.userData={};return new Proxy(this,{get:(t,k)=>k in t?t[k]:mk()});}
  add(c){c.parent=this;this.children.push(c);return this;}
  remove(c){const i=this.children.indexOf(c);if(i>=0){this.children.splice(i,1);c.parent=null;}return this;}
  traverse(f){f(this);for(const c of this.children)c.traverse(f);}}
class Group extends O{}
class Mesh extends O{constructor(g,m){super();this.geometry=g;this.material=m;this.isMesh=true;this.castShadow=false;}}
const geo=n=>function(...a){return new Proxy({t:n,p:a},{get:(t,k)=>k in t?t[k]:mk()});};
const Mat=function(o){return new Proxy(Object.assign({},o||{}),{get:(t,k)=>k in t?t[k]:mk(),set:(t,k,v)=>{t[k]=v;return true;}});};
const real={Group,Mesh,BoxGeometry:geo('box'),CylinderGeometry:geo('cyl'),ConeGeometry:geo('cone'),SphereGeometry:geo('sph'),MeshLambertMaterial:Mat,MeshBasicMaterial:Mat};
global.THREE=new Proxy(real,{get:(t,k)=>k in t?t[k]:mk()});
const els={};
const el=id=>els[id]||(els[id]={id,hidden:false,style:{},classList:{toggle(){},add(){},remove(){}},dataset:{s:'1'},appendChild(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],setPointerCapture(){},focus(){},innerHTML:'',textContent:'',clientWidth:900,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0,width:900,height:600}),getContext:()=>mk()});
global.document={getElementById:el,createElement:()=>el('x'+Math.random()),querySelectorAll:()=>[el('b1')]};
global.window={innerWidth:900,devicePixelRatio:1,matchMedia:()=>({matches:false})};
global.matchMedia=()=>({matches:false});
global.document.body={classList:{contains(){return false},add(){},remove(){},toggle(){}}};
global.addEventListener=()=>{};
global.localStorage={getItem:()=>null,setItem(){},removeItem(){}};global.location={search:'?seme=7'};
global.requestAnimationFrame=()=>{};
global.performance=require('perf_hooks').performance;
global.ResizeObserver=class{observe(){}};
process.on('uncaughtException',e=>{console.log('ERRORE',e.stack);process.exit(1)});
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__mount=mountBody;global.__tick=(e,dt)=>{clock+=dt;animTick(e,dt);};global.__ANIM=ANIM;global.__BUILD=BUILD;global.__CS=CS;\n})();')+';global.Sim=Sim;');

let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
const S=Sim.S,ANIM=global.__ANIM,BUILD=global.__BUILD;
const types=Object.keys(Sim.BT||{});
const skip=new Set(['house','tent']);

// 1) copertura: ogni edificio del giocatore ha modello e animazione
const senza=types.filter(t=>!skip.has(t)&&!ANIM[t]);
ok(types.length>60,'tipi di edificio noti: '+types.length);
ok(senza.length===0,'ogni edificio costruito dal giocatore ha un\'animazione'+(senza.length?' (mancano: '+senza.join(', ')+')':''));
ok(Object.keys(ANIM).every(t=>BUILD[t]),'ogni animazione ha il suo modello');

const snap=body=>{const a=[];body.traverse(o=>{a.push(o.id,o.position.x,o.position.y,o.position.z,o.rotation.x,o.rotation.y,o.rotation.z,o.scale.x,o.scale.y,o.scale.z,o.visible?1:0);});return a;};
const differs=(a,b)=>a.length!==b.length||a.some((v,i)=>Math.abs(v-b[i])>1e-6);
const finite=a=>a.every(Number.isFinite);
function mkEnt(type,state){
  const d=Sim.BT[type]||{w:6,h:6};
  const b={id:1000+ID,type,x:0,y:0,w:d.w,h:d.h,rot:0,state,workers:(d.want|0)>0?[1]:[],want:d.want|0,center:false,stage:0};
  const e={b,root:new Group(),body:null};global.__mount(e);return e;
}
const solids=body=>{const r=[];for(const c of body.children)if(c.isMesh&&c.geometry&&c.geometry.t==='box'&&!c.rotation.x&&!c.rotation.y&&!c.rotation.z){const [w,h,d]=c.geometry.p;if(c.position.y+h/2>.3&&c.position.y-h/2<.9&&h>.3)r.push({x:c.position.x,z:c.position.z,w,d,y:c.position.y,h});}return r;};
const isFig=o=>o.children&&o.children.length>0&&o.children[0].children&&o.children[0].children.some(c=>c.isMesh&&c.geometry.t==='cyl'&&Math.abs(c.geometry.p[2]-.62)<1e-9);

let mosse=0;
for(const t of types.filter(x=>ANIM[x])){
  // cantiere: nulla di visibile e nulla in movimento
  const site=mkEnt(t,'site');
  for(let i=0;i<10;i++)global.__tick(site,.05);
  const hiddenInSite=site.an&&site.an.R.visible===false;
  // edificio finito, orario di lavoro
  S.ph='work';
  const e=mkEnt(t,'done');
  const sol=solids(e.body),start=snap(e.body);
  let moved=false,bad=false,hit=null,seen=0;
  for(let i=0;i<2400;i++){
    global.__tick(e,.05);
    if(i%40===0){const s=snap(e.body);if(!finite(s))bad=true;if(differs(start,s))moved=true;}
    if(i%20===0)for(const o of e.an.R.children){if(!isFig(o)||!o.visible)continue;seen++;
      for(const q of sol)if(Math.abs(o.position.x-q.x)<q.w/2-.02&&Math.abs(o.position.z-q.z)<q.d/2-.02&&o.position.y<.3){hit=hit||`(${o.position.x.toFixed(2)},${o.position.z.toFixed(2)}) dentro il muro ${q.x},${q.z} ${q.w}x${q.d}`;}}
  }
  ok(!!e.an&&e.an.L.length>0,t+': animazione montata ('+(e.an?e.an.L.length:0)+' elementi)');
  ok(hiddenInSite,t+': in cantiere gli extra sono nascosti');
  ok(moved,t+': qualcosa si muove');
  ok(!bad,t+': nessun valore non valido');
  ok(!hit,t+': figurine fuori dai muri'+(hit?' → '+hit:''));
  mosse++;
}

// 2) di notte gli artigiani spariscono; senza addetti non lavorano
S.ph='night';
{const e=mkEnt('carpenter','done');for(let i=0;i<20;i++)global.__tick(e,.05);
 ok(e.an.R.children.filter(isFig).every(o=>!o.visible),'falegnameria: di notte nessun artigiano in vista');
 S.ph='work';e.b.workers=[];for(let i=0;i<20;i++)global.__tick(e,.05);
 ok(e.an.R.children.filter(isFig).every(o=>!o.visible),'falegnameria: senza addetti nessun artigiano in vista');
 e.b.workers=[1];for(let i=0;i<20;i++)global.__tick(e,.05);
 ok(e.an.R.children.filter(isFig).some(o=>o.visible),'falegnameria: con addetti e di giorno l\'artigiano è in vista');}
// 3) giochi dei bambini: senza addetti, ma solo di giorno
{S.ph='work';const e=mkEnt('swing','done');for(let i=0;i<20;i++)global.__tick(e,.05);
 let vis=0;e.body.traverse(o=>{if(isFig(o)&&o.visible)vis++;});ok(vis>=3,'altalena: di giorno i bambini giocano ('+vis+')');
 S.ph='night';for(let i=0;i<20;i++)global.__tick(e,.05);vis=0;e.body.traverse(o=>{if(isFig(o)&&o.visible)vis++;});ok(vis===0,'altalena: di notte nessun bambino');}
// 4) le case (organiche) non hanno animazioni
ok(!ANIM.house&&!ANIM.tent,'le case e le tende non hanno animazioni');
console.log(fails?'FALLITI '+fails:'ANIMAZIONI_OK edifici animati '+mosse);
process.exit(fails?1:0);
