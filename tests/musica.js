// v113: colonna sonora a più brani. Con un AudioContext finto (nessun suono) controlla che ci siano sei brani con nomi diversi,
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
const M=global.__Music,S=global.__S;
const n=M.count(),names=M.names();
ok(n>=6,'ci sono almeno sei brani ('+n+')');
ok(new Set(names).size===n&&names.every(s=>s&&s.length<=24),'nomi tutti diversi e abbastanza corti per la barra: '+names.join(' | '));
ok(M.index()===0&&M.name()===names[0]&&els.musName.textContent===names[0],'si parte dal primo brano e il titolo è mostrato');
// pulsanti nel DOM
ok(typeof handlers['musPrev:click']==='function'&&typeof handlers['musNext:click']==='function','i pulsanti ⏮ e ⏭ sono collegati');
// avanti e indietro, in tondo
handlers['musNext:click']();ok(M.index()===1&&els.musName.textContent===names[1],'avanti passa al secondo brano e cambia il titolo');
handlers['musPrev:click']();handlers['musPrev:click']();ok(M.index()===n-1&&els.musName.textContent===names[n-1],'indietro dal primo torna all\'ultimo (giro completo)');
for(let i=0;i<n;i++)handlers['musNext:click']();ok(M.index()===n-1,'n volte avanti riporta allo stesso brano');
handlers['musNext:click']();ok(M.index()===0,'dall\'ultimo si riparte dal primo');
ok(els.musName.title.includes('1 di '+n),'il suggerimento dice quale brano è ('+els.musName.title+')');
// ogni brano suona: note valide, strumenti propri
const stats=[];
for(let i=0;i<n;i++){
  M.go(i);S.ph='work';log.osc.length=0;
  for(let k=0;k<400;k++){clock+=0.2;M._tick();}
  const fr=log.osc.map(o=>o.frequency.value).filter(f=>f>=20); // sotto i 20 Hz c'è solo il vibrato del flauto, non una nota
  const bad=log.osc.filter(o=>!isFinite(o.frequency.value)||o.frequency.value<0||o.frequency.value>8000).length;
  const types={};for(const o of log.osc)types[o.type]=(types[o.type]||0)+1;
  stats.push({i,count:log.osc.length,min:Math.min(...fr),max:Math.max(...fr),types,saw:types.sawtooth||0,sine:types.sine||0});
  ok(log.osc.length>100&&bad===0,'brano '+(i+1)+' «'+names[i]+'»: '+log.osc.length+' voci, note da '+Math.round(Math.min(...fr))+' a '+Math.round(Math.max(...fr))+' Hz, nessuna non valida');
  ok(Math.min(...fr)>=40&&Math.max(...fr)<4500,'brano '+(i+1)+': frequenze nella gamma udibile e non stridula');
}
// i brani non sono tutti uguali: tempo, strumenti e note cambiano
const sig=new Set(stats.map(s=>s.count+'/'+Math.round(s.min)+'/'+Math.round(s.max)));
ok(sig.size===n,'ogni brano ha una firma sua (numero di voci e gamma di note diversi)');
ok(stats.some(s=>s.saw>0&&M._tracks[s.i].pad),'i brani con accordo lungo (pad) usano davvero le voci morbide');
ok(M._tracks.some(t=>t.drum)&&M._tracks.some(t=>!t.drum),'solo alcuni brani hanno il tamburello');
// di notte tutto rallenta e si dirada
M.go(0);S.ph='work';log.osc.length=0;for(let k=0;k<200;k++){clock+=0.2;M._tick();}const dayN=log.osc.length;
M.go(0);S.ph='night';log.osc.length=0;for(let k=0;k<200;k++){clock+=0.2;M._tick();}const nightN=log.osc.length;
ok(nightN<dayN,'di notte il brano è più rado che di giorno ('+nightN+' < '+dayN+')');
// cambio brano: il bordone vecchio si ferma
M.go(0);const before=log.stopped;M.go(1);ok(log.stopped-before>=2,'cambiando brano il bordone precedente viene fermato ('+(log.stopped-before)+' oscillatori)');
// passaggio automatico dopo AUTO_NEXT
M.go(2);S.ph='work';const startIdx=M.index();let changed=-1;
for(let k=0;k<1200;k++){clock+=0.2;M._tick();if(M.index()!==startIdx){changed=k*0.2;break;}}
ok(changed>=140&&changed<=170,'dopo circa 150 secondi si passa da soli al brano successivo (a '+changed.toFixed(1)+' s)');
ok(M.index()===(startIdx+1)%n,'e il successivo è proprio il seguente');
// con la musica spenta non avanza né suona
M.set(false);const idx=M.index();log.osc.length=0;for(let k=0;k<1500;k++){clock+=0.2;M._tick();}
ok(M.index()===idx&&log.osc.length===0,'con la musica spenta non suona e non cambia brano da sola');
console.log(fails?'FALLITI '+fails:'MUSICA_OK');process.exit(fails?1:0);
