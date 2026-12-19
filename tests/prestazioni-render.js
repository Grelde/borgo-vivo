// v208: il pannello prestazioni (Maiusc+P / ?perf) si accende, misura i fotogrammi e scrive il rapporto senza errori (THREE finto, come smoke-render).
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
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__select=select;global.__begin=begin;global.__pf=()=>({PF,pfToggle});requestAnimationFrame(frame);\n})();')+';global.Sim=Sim;');

__begin('river');
const {PF,pfToggle}=__pf();
pfToggle();
setTimeout(()=>{
  const t=PF.txt,ok=(c,m)=>{if(!c){console.log('FALLITO:',m);process.exit(1);}else console.log('  ok:',m);};
  ok(PF.on,'il pannello è acceso');
  ok(/PRESTAZIONI v208/.test(t)&&/fotogramma/.test(t)&&/CPU\s+sim/.test(t)&&/chiamate di disegno/.test(t)&&/abitanti/.test(t),'il rapporto contiene fotogramma, CPU, chiamate di disegno e conteggi');
  ok(/Fluido|Limite:/.test(t),'il rapporto dà un verdetto: '+t.split('\n').pop());
  pfToggle();ok(!PF.on,'si spegne');
  console.log('PRESTAZIONI_RENDER_OK frames',frames);process.exit(0);
},2500);
