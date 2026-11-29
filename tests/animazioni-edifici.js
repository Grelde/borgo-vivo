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
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__mount=mountBody;global.__tick=(e,dt)=>{clock+=dt;animTick(e,dt);};global.__ANIM=ANIM;global.__BUILD=BUILD;global.__CS=CS;global.__setAct=(ids,draw,ppl)=>{actW=new Set(ids);drawC=draw;pplC=ppl;};global.__work=(v,m,dt)=>{clock+=dt;workScene(v,m,dt);};global.__cw=cellW;global.__camset=(x,z)=>{cam.x=x;cam.z=z;};\n})();')+';global.Sim=Sim;');

let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
const S=Sim.S,ANIM=global.__ANIM,BUILD=global.__BUILD;
const types=Object.keys(Sim.BT||{});
const skip=new Set(['house','tent','wood','quarry']); // legna e cava: si lavora fuori, la scena è sull'abitante

// 1) copertura: ogni edificio del giocatore ha modello e animazione
const senza=types.filter(t=>!skip.has(t)&&!ANIM[t]);
ok(types.length>60,'tipi di edificio noti: '+types.length);
ok(senza.length===0,'ogni edificio costruito dal giocatore ha un\'animazione'+(senza.length?' (mancano: '+senza.join(', ')+')':''));
ok(Object.keys(ANIM).every(t=>BUILD[t]),'ogni animazione ha il suo modello');

const snap=body=>{const a=[];body.traverse(o=>{a.push(o.id,o.position.x,o.position.y,o.position.z,o.rotation.x,o.rotation.y,o.rotation.z,o.scale.x,o.scale.y,o.scale.z,o.visible?1:0);});return a;};
const differs=(a,b)=>a.length!==b.length||a.some((v,i)=>Math.abs(v-b[i])>1e-6);
const finite=a=>a.every(Number.isFinite);
const ctr=b=>(b.y+(b.h>>1))*192+b.x+(b.w>>1);
function mkEnt(type,state){
  const d=Sim.BT[type]||{w:6,h:6};
  const b={id:1000+ID,type,x:0,y:0,w:d.w,h:d.h,rot:0,state,cell:0,workers:(d.want|0)>0?[1]:[],want:d.want|0,center:false,stage:0};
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
  const e=mkEnt(t,'done');global.__setAct([e.b.id],[ctr(e.b)],[ctr(e.b)]); // qualcuno ci lavora davvero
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

// 2) gli artigiani si vedono solo mentre qualcuno ci lavora davvero (non basta il posto assegnato)
const figs=e=>e.an.R.children.filter(isFig);
{S.ph='work';const e=mkEnt('carpenter','done');
 global.__setAct([],[],[]);for(let i=0;i<20;i++)global.__tick(e,.05);
 ok(figs(e).length>0&&figs(e).every(o=>!o.visible),'falegnameria: addetto assegnato ma non al lavoro → nessun artigiano in vista');
 const fermo=snap(e.body);for(let i=0;i<40;i++)global.__tick(e,.05);ok(!differs(fermo,snap(e.body)),'falegnameria: a riposo nulla si muove');
 global.__setAct([e.b.id],[],[]);for(let i=0;i<20;i++)global.__tick(e,.05);
 ok(figs(e).some(o=>o.visible),'falegnameria: l\'addetto lavora → l\'artigiano è in vista');
 global.__setAct([],[],[]);for(let i=0;i<20;i++)global.__tick(e,.05);
 ok(figs(e).every(o=>!o.visible),'falegnameria: finito il lavoro l\'artigiano sparisce');}
// 3) giochi e aiuole: solo con abitanti vicini e di giorno
{S.ph='work';const e=mkEnt('swing','done');
 global.__setAct([],[],[]);for(let i=0;i<20;i++)global.__tick(e,.05);
 let vis=0;e.body.traverse(o=>{if(isFig(o)&&o.visible)vis++;});ok(vis===0,'altalena: senza abitanti vicini nessun bambino');
 global.__setAct([],[],[ctr(e.b)]);for(let i=0;i<20;i++)global.__tick(e,.05);
 vis=0;e.body.traverse(o=>{if(isFig(o)&&o.visible)vis++;});ok(vis>=3,'altalena: con abitanti vicini di giorno i bambini giocano ('+vis+')');
 S.ph='night';for(let i=0;i<20;i++)global.__tick(e,.05);vis=0;e.body.traverse(o=>{if(isFig(o)&&o.visible)vis++;});ok(vis===0,'altalena: di notte nessun bambino');}
// 3b) pozzo: il secchio si muove solo mentre qualcuno attinge; banco: solo col mercante al banco
{S.ph='work';const e=mkEnt('well','done');
 global.__setAct([],[],[]);for(let i=0;i<40;i++)global.__tick(e,.05);const v0=snap(e.body);for(let i=0;i<40;i++)global.__tick(e,.05);
 ok(!differs(v0,snap(e.body)),'pozzo: senza nessuno che attinge il secchio sta fermo');
 global.__setAct([],[ctr(e.b)],[]);for(let i=0;i<40;i++)global.__tick(e,.05);ok(differs(v0,snap(e.body)),'pozzo: mentre qualcuno attinge il secchio si muove');
 const st=mkEnt('stall','done');global.__setAct([],[],[ctr(st.b)]);for(let i=0;i<20;i++)global.__tick(st,.05);
 ok(figs(st).every(o=>!o.visible),'banco: abitanti vicini ma nessun mercante al banco → nessuna figurina');
 global.__setAct([st.b.id],[],[]);for(let i=0;i<20;i++)global.__tick(st,.05);ok(figs(st).some(o=>o.visible),'banco: il mercante è al banco → figurina in vista');}
// 3c) lavori fuori sede: nell'edificio nessuna figurina, la scena è sull'abitante dove lavora
for(const t of ['wood','quarry','mine','forester','fisher','hunter','farm','sheepfold']){
 if(!Sim.BT[t])continue;S.ph='work';const e=mkEnt(t,'done');global.__setAct([e.b.id],[ctr(e.b)],[ctr(e.b)]);
 for(let i=0;i<40;i++)global.__tick(e,.05);
 let vis=0;e.body.traverse(o=>{if(isFig(o)&&o.visible)vis++;});
 ok(vis===0,t+': nessuna figurina nell\'edificio (si lavora fuori)');}
ok(!ANIM.wood&&!ANIM.quarry,'legna e cava non hanno animazione nell\'edificio');
{const mkV=(state,extra)=>Object.assign({id:5,x:global.__cw(96*192+96)[0],z:global.__cw(96*192+96)[1],cell:96*192+96,target:96*192+97,state,fa:0,inside:false,moving:false},extra||{});
 const mm=()=>({gp:new Group()});global.__camset(...global.__cw(96*192+96));
 for(const [st,name] of [['chop','taglio'],['mine','miniera/cava'],['plant','semina'],['till','aratura']]){
  const m=mm(),v=mkV(st);const r0=[];
  for(let i=0;i<60;i++){global.__work(v,m,.05);if(i===5)m.wk.A.R.traverse(o=>r0.push(o.rotation.x));}
  const r1=[];m.wk.A.R.traverse(o=>r1.push(o.rotation.x));
  ok(m.wk&&m.wk.A.R.visible,name+': l\'abitante ha la scena di lavoro');
  ok(r0.some((x,i)=>Math.abs(x-r1[i])>1e-6),name+': le braccia si muovono');
  ok(r1.every(Number.isFinite),name+': nessun valore non valido');
  ok(Math.abs(m.gp.rotation.y-Math.PI/2)<.2,name+': si volta verso il bersaglio');
  v.state='idle';for(let i=0;i<30;i++)global.__work(v,m,.05);ok(m.wk.A.R.visible,name+': subito dopo la fine resta un attimo');
  for(let i=0;i<80;i++)global.__work(v,m,.05);ok(!m.wk.A.R.visible,name+': finito il lavoro la scena sparisce');}
 {const m=mm(),v=mkV('chop');global.__work(v,m,.05);ok(Math.abs(m.gp.rotation.y-Math.PI/2)<.2,'taglio: si volta verso l\'albero');}
 const bs=Sim.buildings();
 for(const [t,name] of [['fisher','pesca'],['hunter','caccia']]){bs.set(777,{type:t});
  const m=mm(),v=mkV('shop',{job:777});for(let i=0;i<60;i++)global.__work(v,m,.05);
  ok(m.wk&&m.wk.A.R.visible,name+': scena sull\'abitante');
  const m2=mm(),v2=mkV('shop',{job:777,inside:true});global.__work(v2,m2,.05);ok(!m2.wk,name+': dentro l\'edificio nessuna scena');bs.delete(777);}
 const far=mm(),vf=mkV('chop');global.__camset(5000,5000);global.__work(vf,far,.05);ok(!far.wk,'lontano dalla camera: nessuna scena');global.__camset(...global.__cw(96*192+96));
 const mg=mm(),vg=mkV('chop',{guest:true});global.__work(vg,mg,.05);}
// 4) le case (organiche) non hanno animazioni
ok(!ANIM.house&&!ANIM.tent,'le case e le tende non hanno animazioni');
console.log(fails?'FALLITI '+fails:'ANIMAZIONI_OK edifici animati '+mosse);
process.exit(fails?1:0);
