// v156: grafica del contenuto di Magazzini e Granai (cumuli nel cortile). Prova senza WebGL: il blocco animYard gira con finti Three/Sim.
const fs=require('fs');
const src=fs.readFileSync(__dirname+'/../src/render.js','utf8');
const i=src.indexOf('const YARD_SPOT='),j=src.indexOf('const EDICTS=[');
if(i<0||j<0)throw new Error('blocco non trovato');
const block=src.slice(i,j);
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
class G{constructor(){this.children=[];this.position={set(){}};this.scale={setScalar(){}};this.visible=true;this.parent=null;}add(c){this.children.push(c);c.parent=this;}remove(c){this.children=this.children.filter(x=>x!==c);}}
let meshes=0;const mk=()=>{meshes++;};
const MAT=new Proxy({},{get:(t,k)=>({m:k})});
const fakeSim={storeInfo:()=>({pol:fakeSim.pol})};
const f=new Function('THREE','MAT','cyl','bx','sph','cam','Sim',block+';return {animYard,YARD_KIND};');
const {animYard,YARD_KIND}=f({Group:G},MAT,(g)=>{g.add(new G());mk();},(g)=>{g.add(new G());mk();},(g)=>{g.add(new G());mk();},{x:0,z:0,dist:50},fakeSim);
const e={b:{state:'done',type:'store',center:false},root:Object.assign(new G(),{position:{x:0,z:0,set(){}}})};
fakeSim.pol=[{k:'wood',held:0,max:100},{k:'grain',held:50,max:100},{k:'stone',held:100,max:100}];
animYard(e,1);
ok(e.yard&&e.yard.g.children.length===2,'due merci presenti = due cumuli ('+(e.yard&&e.yard.g.children.length)+')');
const small=meshes;
fakeSim.pol=[{k:'wood',held:100,max:100},{k:'grain',held:50,max:100},{k:'stone',held:100,max:100},{k:'fish',held:3,max:100}];
animYard(e,.1);ok(meshes===small,'entro 0,8 s non ridisegna');
animYard(e,1);ok(e.yard.g.children.length===4,'quattro merci = quattro cumuli');
fakeSim.pol=[];e.yard.t=0;animYard(e,1);ok(e.yard.g.children.length===0,'magazzino vuoto = cortile vuoto');
const c={b:{state:'done',type:'store',center:true},root:e.root};animYard(c,1);ok(!c.yard,'il Centro Cittadino non ha il cortile');
ok(['wood','stone','iron','planks','grain','flour','bread','fish','meat','bricks','cloth'].every(k=>YARD_KIND[k]),'ogni merce principale ha il suo aspetto');
console.log(fails?'GRAFICA_FALLITO':'GRAFICA_OK');process.exit(fails?1:0);
