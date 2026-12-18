// v206: i modelli e le schede del castello (Mastio, cortina, torre d'angolo, porta) si creano e si selezionano senza errori (THREE finto, come smoke-render).
const mk=()=>new Proxy(function(){},{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k==='then')return undefined;return mk();},apply:()=>mk(),construct:()=>mk(),set:()=>true});
global.THREE=new Proxy({},{get:(t,k)=>mk()});
const els={};
const el=(id)=>els[id]||(els[id]={id,hidden:false,style:{},classList:{toggle(){},add(){},remove(){}},dataset:{s:'1'},appendChild(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],setPointerCapture(){},focus(){},innerHTML:'',textContent:'',clientWidth:900,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0,width:900,height:600}),lastChild:{textContent:''},getContext:()=>mk()});
global.document={getElementById:el,createElement:()=>el('x'+Math.random()),querySelectorAll:()=>[el('b1')]};
global.window={innerWidth:900,devicePixelRatio:1,matchMedia:()=>({matches:false})};
global.matchMedia=()=>({matches:false});
global.document.body={classList:{contains(){return false},add(){},remove(){},toggle(){}}};
global.addEventListener=()=>{};
let frames=0;global.__frames=0;
global.requestAnimationFrame=(f)=>{if(frames++<300)setTimeout(()=>f(performance.now()+frames*16),0);};
global.performance=require('perf_hooks').performance;
global.ResizeObserver=class{observe(){}};
global.setTimeout=setTimeout;
process.on('uncaughtException',e=>{console.log('ERRORE',e.stack);process.exit(1)});
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__select=select;global.__begin=begin;requestAnimationFrame(frame);\n})();')+';global.Sim=Sim;');

__begin('river');
const mkp=(t,x,y,r,done)=>Sim._t.addBuilding(t,x,y,done,{rot:r});
const ids=[];
// pezzi in cantiere e finiti, in tutte le rotazioni della porta e della cortina
let x=60;for(const r of [0,1,2,3]){for(const [t,w] of [['castlegate',8],['curtain',8],['cornertower',6]]){ids.push(mkp(t,x,60,r,r%2===0).id);ids.push(mkp(t,x,72,r,r%2===1).id);x+=10;}}
ids.push(mkp('keep',60,90,0,true).id);ids.push(mkp('keep',90,90,0,false).id);
// v207: Mastio ai livelli 2 e 3 (modello, scheda, bottoni Amplia e festa)
for(const [lv,xx] of [[2,120],[3,150]]){const kb=mkp('keep',xx,90,0,true);kb.lv=lv;ids.push(kb.id);}
Sim.castleScan();
let k=0;const iv=setInterval(()=>{if(k<ids.length)__select(ids[k++]);},5);
setTimeout(()=>{console.log('CASTELLO_RENDER_OK frames',frames,'selezionati',ids.length);process.exit(0)},1500);
