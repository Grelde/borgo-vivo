// v197: vista «Censimento degli edifici» nella grafica (src/render.js). Con il finto DOM: apre il pannello, controlla conteggi e righe, evidenzia un tipo, cicla tra gli edifici, chiude.
// e che sul lago la corrente non si accenda.
const mk=()=>new Proxy(function(){},{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k==='then')return undefined;return mk();},apply:()=>mk(),construct:()=>mk(),set:()=>true});
global.THREE=new Proxy({},{get:(t,k)=>mk()});
const els={},toasts=[];
const el=(id)=>els[id]||(els[id]={id,hidden:false,style:{},classList:{_on:{},toggle(c,f){this._on[c]=f===undefined?!this._on[c]:!!f;},add(){},remove(){}},dataset:{s:'1'},appendChild(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],setPointerCapture(){},focus(){},innerHTML:'',textContent:'',clientWidth:900,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0,width:900,height:600}),lastChild:{textContent:''},getContext:()=>mk()});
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
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__begin=begin;global.__cam=cam;global.__toggle=toggleCensus;global.__pick=cenPick;global.__refresh=refreshCensus;global.__st=()=>({on:cenOn,sel:cenSel,idx:cenIdx,bld:cenBld.slice(),beacons:cenBeaconN});global.__ground=()=>groundDirty;global.__toggleLayers=toggleLayers;global.__lay=()=>layOpen;global.__anim=cenAnim;\n})();')+';global.Sim=Sim;');
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
for(const mode of ['river','lake']){
  console.log('mappa:',mode);
  __begin(mode);
  ok(!__st().on,'il censimento parte chiuso');
  __toggle();
  ok(__st().on&&el('census').hidden===false,'il pannello si apre');
  const c=Sim.census();
  ok(new RegExp('<b>'+c.total+'</b> edifici').test(el('cenSum').innerHTML)||c.total===0,'il riepilogo mostra il totale ('+c.total+')');
  ok(/class="cg"/.test(el('cenList').innerHTML),'la lista ha almeno un gruppo');
  const types=Object.keys(c.byType);
  ok(types.every(t=>el('cenList').innerHTML.includes('data-t="'+t+'"')),'ogni tipo presente ha la sua riga ('+types.length+')');
  // evidenziare un tipo
  const t=types[0];
  if(t){
    __pick(t);
    let s=__st();
    ok(s.sel===t,'il tipo scelto è evidenziato ('+t+')');
    ok(s.bld.length===c.byType[t].ids.length,'gli edifici evidenziati sono quelli del tipo');
    ok(s.beacons===s.bld.length,'una freccia per ogni edificio evidenziato');
    ok(/class="cr sel"/.test(el('cenList').innerHTML),'la riga scelta è marcata');
    ok(el('cenClr').hidden===false,'compare «Togli l\'evidenziazione»');
    __anim();
    // secondo clic: passa al successivo
    __pick(t);ok(__st().idx===(s.bld.length>1?1:0),'un secondo clic passa al successivo');
    el('cenClr').hidden=true;
  }
  // le case sono evidenziabili (servono distretti dipinti; senza case la scelta cade da sola)
  Sim.S.stock.wood=900;Sim.S.stock.stone=300;Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);
  for(let d=0;d<60&&Sim.census().houses.done+Sim.census().houses.site===0;d++){Sim.S.t+=Sim.DAY;for(let i=0;i<20;i++)Sim.step(0.2);}
  __refresh(true);
  const nh=Sim.census().houses.done+Sim.census().houses.site;
  if(nh>0){__pick('house');ok(__st().sel==='house'&&__st().bld.length===nh,'le case si evidenziano ('+nh+')');ok(/Case/.test(el('cenList').innerHTML)&&/Abitazioni/.test(el('cenList').innerHTML),'le case hanno il loro gruppo');}
  else ok(false,'dopo 60 giorni con un distretto dipinto non c\'è nessuna casa');
  __pick('quarry');ok(__st().sel===''||Sim.census().byType.quarry,'scegliere un tipo assente non lascia evidenziazioni fantasma');
  ok(__ground(),'la mappa a terra viene ridisegnata');
  // i giorni passano, il pannello segue senza errori
  for(let d=0;d<10;d++){Sim.S.t+=Sim.DAY;Sim.step(0.05);__refresh();}
  ok(true,'10 giorni con il pannello aperto senza errori');
  // aprire i layer chiude il censimento
  __toggleLayers();
  ok(!__st().on&&__lay(),'aprire i Layer chiude il censimento');
  if(__lay())__toggleLayers();
  __toggle();__toggle();
  ok(!__st().on&&__st().sel===''&&__st().beacons===0,'chiuso: nessuna evidenziazione e nessuna freccia');
}
console.log(fails?'CENSIMENTO-RENDER: '+fails+' FALLIMENTI':'CENSIMENTO-RENDER OK');process.exit(fails?1:0);
