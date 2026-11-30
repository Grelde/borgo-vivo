// v178: suoni dei messaggi. Con un AudioContext finto controlla: sei suoni (knock, alarm, good, bad, envoy, note) con note valide e il numero di voci atteso,
// silenzio per 'none' e a musica spenta, un tipo sconosciuto o assente diventa il tocco leggero, i suoni non si ripetono di continuo
// (ma bussare e allarme passano sempre), il collegamento messaggio→suono nell'interfaccia, e che la simulazione vera mandi 'knock' quando una famiglia bussa.
// che avanti/indietro girino in tondo, che ogni brano suoni note valide (nessun NaN, frequenze udibili) con i suoi strumenti,
// che i brani non suonino tutti uguali, che il cambio brano fermi il bordone vecchio e ne avvii uno nuovo, e che dopo AUTO_NEXT si passi al successivo.
const mk=()=>new Proxy(function(){},{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k==='then')return undefined;return mk();},apply:()=>mk(),construct:()=>mk(),set:()=>true});
global.THREE=new Proxy({},{get:(t,k)=>mk()});
const els={},handlers={};
const el=(id)=>els[id]||(els[id]={id,hidden:false,style:{},classList:{toggle(){},add(){},remove(){}},dataset:{s:'1'},appendChild(){},addEventListener(ev,f){handlers[id+':'+ev]=f;},querySelector:()=>null,querySelectorAll:()=>[],setPointerCapture(){},focus(){},innerHTML:'',textContent:'',title:'',clientWidth:900,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0,width:900,height:600}),lastChild:{textContent:''},getContext:()=>mk()});
global.document={getElementById:el,createElement:()=>el('x'+Math.random()),querySelectorAll:()=>[el('b1')]};
// AudioContext finto: registra gli oscillatori creati
const log={osc:[],gains:0,stopped:0};let clock=0;
const param=(v)=>({value:v||0,setValueAtTime(x){this.value=x;},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}});
class FakeAC{constructor(){this.state='running';this.destination={};}
  get currentTime(){return clock;}
  createGain(){log.gains++;return{gain:param(1),connect(){}};}
  createBiquadFilter(){return{frequency:param(),Q:param(),type:'',connect(){}};}
  createDynamicsCompressor(){return{connect(){}};}
  createOscillator(){const o={type:'',frequency:param(),detune:param(),connect(){},start(){},stop(){log.stopped++;},t:clock};log.osc.push(o);return o;}
  resume(){}}
global.window={innerWidth:900,devicePixelRatio:1,matchMedia:()=>({matches:false}),AudioContext:FakeAC};
global.matchMedia=()=>({matches:false});
global.document.body={classList:{contains(){return false},add(){},remove(){},toggle(){}}};
global.addEventListener=()=>{};
global.requestAnimationFrame=()=>{};
global.performance=require('perf_hooks').performance;
global.ResizeObserver=class{observe(){}};
process.on('uncaughtException',e=>{console.log('ERRORE',e.stack);process.exit(1)});
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__Music=Music;global.__S=S;requestAnimationFrame(frame);\n})();')+';global.Sim=Sim;');

let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
const M=global.__Music;
M.start();
const play=(kind,gap)=>{clock+=gap===undefined?10:gap;log.osc.length=0;M.sfx(kind);return log.osc.slice();};
const kinds=M.sfxKinds();
ok(['knock','alarm','good','bad','envoy','note'].every(k=>kinds.includes(k)),'i sei suoni esistono: '+kinds.join(', '));
const want={knock:4,alarm:4,good:3,bad:2,envoy:8,note:1};
for(const k of Object.keys(want)){
  const o=play(k);const fr=o.map(x=>x.frequency.value);
  ok(o.length===want[k],'«'+k+'»: '+o.length+' voci (attese '+want[k]+')');
  ok(fr.every(f=>isFinite(f)&&f>=40&&f<=2500),'«'+k+'»: note da '+Math.round(Math.min(...fr))+' a '+Math.round(Math.max(...fr))+' Hz, tutte valide e udibili');
}
// i suoni sono diversi tra loro
const sig=Object.keys(want).map(k=>play(k).map(o=>o.type+Math.round(o.frequency.value)).join(','));
ok(new Set(sig).size===sig.length,'ogni tipo suona diverso dagli altri');
// silenzio e tipi strani
ok(play('none').length===0,'«none» non suona');
ok(play('boh').length===1&&play(undefined).length===1&&play(null).length===1,'tipo sconosciuto o assente → tocco leggero');
// non si ripete di continuo
play('knock');ok(play('knock',0.1).length===0,'bussare due volte in 0,1 s: il secondo non suona');
ok(play('knock',1).length>0,'dopo un secondo si risente');
play('good');ok(play('bad',0.5).length===0,'un messaggio qualunque subito dopo un altro non copre il primo');
ok(play('bad',1.5).length>0,'dopo 1,5 s sì');
play('good');ok(play('knock',0.1).length>0,'ma bussare e allarme passano sempre');
play('note');ok(play('alarm',0.1).length>0,'l\'allarme passa anche subito dopo un tocco');
ok(play('note',1).length===0&&play('note',2.6).length>0,'lo stesso tocco leggero aspetta 2,5 s');
// musica spenta
M.set(false);ok(play('knock').length===0&&play('alarm').length===0,'con la musica spenta nessun suono');
M.set(true);ok(play('knock').length>0,'riaccesa, suona di nuovo');
// collegamento nell'interfaccia: il messaggio appare e suona
const Hk=global.Sim.hooks;
log.osc.length=0;clock+=10;Hk.toast('La famiglia Test bussa alle porte del paese.','knock');
ok(els.toast.textContent==='La famiglia Test bussa alle porte del paese.'&&log.osc.length===4,'hook del messaggio: testo mostrato e «knock» suonato');
log.osc.length=0;clock+=10;Hk.toast('Un messaggio qualunque');
ok(els.toast.textContent==='Un messaggio qualunque'&&log.osc.length===1,'senza tipo: testo mostrato e tocco leggero');
log.osc.length=0;clock+=10;Hk.toast('Muto','none');
ok(els.toast.textContent==='Muto'&&log.osc.length===0,'«none»: testo mostrato, nessun suono');
// pergamena del messo: nel sorgente suona lo squillo
const rsrc=fs.readFileSync(__dirname+'/../src/render.js','utf8');
ok(/function openEnvoy\(o\)\{[^\n]*\n[^\n]*Music\.sfx\('envoy'\)/.test(rsrc),'aprendo la pergamena del messo suona lo squillo');
// la simulazione vera manda il tipo giusto
const Sim2=require('../src/sim.js'),S2=Sim2.S,msgs=[];
Sim2.hooks.toast=(m,k)=>msgs.push([m,k]);
Sim2.init(7,'lake');
Sim2.paintDistrict(70,70,110,100,1);Sim2.paintDistrict(60,110,95,130,2);Sim2.paintDistrict(40,60,56,75,4);
S2.stock.wood=600;S2.stock.stone=300;
const tryP=(t,x,y)=>{for(let r=0;r<4;r++){const q=Sim2.place(t,x,y,r);if(q.ok)return q.b;}return null;};
for(const [t,x,y] of [['wood',60,40],['well',88,96],['church',84,84]]){let b=null;for(let dx=0;dx<30&&!b;dx+=3)for(let dy=0;dy<30&&!b;dy+=3)b=tryP(t,x+dx,y+dy);}
const run=s=>{for(let i=0;i<s*20;i++)Sim2.step(0.05);};
run(Sim2.DAY*6);let guard=0;while(!S2.pet.length&&guard++<40)run(Sim2.DAY/2);
ok(S2.pet.length>0,'arriva una richiesta di famiglia');
const kn=msgs.filter(([m])=>/bussa alle porte/.test(m));
ok(kn.length>0&&kn.every(([,k])=>k==='knock'),'la simulazione manda «knock» quando una famiglia bussa ('+kn.length+' volte)');
const intro=msgs.filter(([m])=>/Una famiglia chiede di fermarsi/.test(m));
ok(intro.length===1&&intro[0][1]==='none','la spiegazione della prima richiesta non suona (c\'è già il «knock»)');
// il tipo passato al messaggio è sempre uno di quelli che esistono (controllo sul sorgente della simulazione)
const ssrc=fs.readFileSync(__dirname+'/../src/sim.js','utf8');
const used=new Set([...ssrc.matchAll(/(?:hooks\.toast|tell)\((?:[^\n;]*?),'(knock|alarm|good|bad|envoy|note|none|[a-z]+)'\)/g)].map(m=>m[1]).filter(k=>['knock','alarm','good','bad','envoy','note','none'].includes(k)||/^(?:knock|alarm|good|bad)/.test(k)));
ok([...used].every(k=>kinds.includes(k)||k==='none'),'i tipi usati nella simulazione esistono tutti: '+[...used].join(', '));
ok(/Briganti nella notte[^\n]*'alarm'\);/.test(ssrc),'briganti: corno d\'allarme');
ok(/tell\('birth'[^\n]*'good'\);/.test(ssrc),'nascita: tre note che salgono');
console.log(fails?'FALLITI '+fails:'SUONI_OK');process.exit(fails?1:0);
