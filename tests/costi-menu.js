// v172.6: il menu di costruzione e il Libro del Borgo mostrano il costo VERO (Sim.costOf), non quello base.
// v173: il Magazzino costa sempre 20 legni e 4 pietre, mai assi (le assi si conservano solo nei Magazzini: non possono servire a costruirne uno), con o senza falegnameria.
// Gli edifici che chiedono assi (la scuola) restano in legno finché non ci sono un Magazzino e la falegnameria, poi passano alle assi: il menu li segue.
const mk=()=>new Proxy(function(){},{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k==='then')return undefined;return mk();},apply:()=>mk(),construct:()=>mk(),set:()=>true});
global.THREE=new Proxy({},{get:(t,k)=>mk()});
const els={};
const el=(id)=>els[id]||(els[id]={id,hidden:false,value:'',style:{},classList:{toggle(){},add(){},remove(){},contains(){return false}},dataset:{s:'1'},appendChild(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],setPointerCapture(){},focus(){},innerHTML:'',textContent:'',clientWidth:900,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0,width:900,height:600}),lastChild:{textContent:''},getContext:()=>mk()});
// ogni bottone del menu ha il suo span .cs (come nel DOM vero), così si vede cosa mostra
global.document={getElementById:el,createElement:()=>{const o=el('x'+Math.random());const cs={innerHTML:''};o.cs=cs;o.querySelector=s=>s==='.cs'?cs:null;return o;},querySelectorAll:()=>[el('b1')]};
global.window={innerWidth:900,devicePixelRatio:1,matchMedia:()=>({matches:false})};
global.matchMedia=()=>({matches:false});
global.document.body={classList:{contains(){return false},add(){},remove(){},toggle(){}}};
global.addEventListener=()=>{};
let frames=0;global.__frames=0;
global.requestAnimationFrame=(f)=>{if(frames++<50)setTimeout(()=>f(performance.now()+frames*16),0);};
global.performance=require('perf_hooks').performance;
global.ResizeObserver=class{observe(){}};
global.setTimeout=setTimeout;
process.on('uncaughtException',e=>{console.log('ERRORE',e.stack);process.exit(1)});
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__g={updCosts,costEls,libroEntries,libroBody,TOOLS};global.__begin=begin;requestAnimationFrame(frame);\n})();')+';global.Sim=Sim;');

let fails=0,n=0;const ok=(c,m)=>{n++;console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
const G=global.__g,S=Sim.S,W=Sim._t;
__begin('river');
const B=()=>[...Sim.buildings().values()];
// i costi nel menu sono disegni con titolo («20 legno»): qui diventano w:20 s:4 p:2 b:… l:… per leggerli
const LET={legno:'w',pietra:'s',assi:'p',mattoni:'b',calce:'l'};
const strip=h=>String(h).replace(/<span title="(\d+) (\w+)"[^>]*>.*?<\/span>/g,(m,n,k)=>' '+(LET[k]||k)+': '+n+' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
function put1(type,x0,y0){
  for(let r=0;r<70;r+=3)for(let dy=-r;dy<=r;dy+=3)for(let dx=-r;dx<=r;dx+=3){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    for(const rot of [0,1,2,3]){const res=Sim.place(type,x0+dx,y0+dy,rot);if(res.ok)return res.b;}
  }
  return null;
}
S.stock.wood=Math.max(S.stock.wood,200);S.stock.stone=Math.max(S.stock.stone,100);
const store=B().find(b=>b.type==='store'&&!b.center&&b.state==='done');
ok(!store,'la partita parte senza un Magazzino completato (solo il centro)');

console.log('1) senza Magazzino il menu mostra il costo vero');
const cs=Sim.costOf('store');
ok(cs.planks===0&&cs.wood===20&&cs.stone===4,'costOf(Magazzino) = 20 legni, 4 pietre, 0 assi: '+JSON.stringify(cs));
G.updCosts();
const t1=strip(G.costEls.store.innerHTML);
ok(/w:\s*20/.test(t1)&&/s:\s*4/.test(t1)&&!/p:/.test(t1),'il menu del Magazzino mostra «'+t1+'» (nessuna asse)');
const e1=G.libroEntries().find(e=>e.id==='store'),b1=G.libroBody(e1).replace(/<[^>]+>/g,' ');
ok(/Costo di costruzione:\s*legno 20, pietra 4\./.test(b1)&&!/assi/.test(b1.split('Costo di costruzione')[1]||''),'il Libro dice: '+(b1.match(/Costo di costruzione:[^.]*\./)||[''])[0]);

console.log('2) nessun valore anomalo per nessun edificio');
let bad=[];for(const k of Object.keys(Sim.BT)){let c;try{c=Sim.costOf(k);}catch(e){bad.push(k+' (errore)');continue;}for(const r of ['wood','stone','planks','bricks','lime'])if(!Number.isFinite(c[r])||c[r]<0)bad.push(k+'.'+r+'='+c[r]);}
ok(bad.length===0,'costOf finito e non negativo per tutti gli edifici '+(bad.length?bad.slice(0,5).join(', '):''));
let shown=0,nan=0;for(const k in G.costEls){if(!G.costEls[k])continue;shown++;if(/NaN|undefined/.test(G.costEls[k].innerHTML))nan++;}
ok(shown>50&&nan===0,'il menu aggiorna '+shown+' voci senza NaN');

console.log('3) il Magazzino resta uguale anche con Magazzino e falegnameria; la scuola passa da legno ad assi');
// prima di costruire: la scuola si paga tutta in legno (niente assi senza Magazzino)
const sc0=Sim.costOf('school');ok(sc0.planks===0&&sc0.wood===22,'senza Magazzino la scuola costa 22 legni, 8 pietre... e 0 assi: '+JSON.stringify(sc0));
G.updCosts();const s0=strip(G.costEls.school.innerHTML);ok(/w:\s*22/.test(s0)&&!/p:/.test(s0),'il menu della scuola: «'+s0+'»');
const st=put1('store',96,98),ca=put1('carpenter',108,112);
ok(!!st&&!!ca,'piazzati Magazzino e falegnameria');W.finish(st);W.finish(ca);
const c2=Sim.costOf('store');
ok(c2.planks===0&&c2.wood===20&&c2.stone===4,'il Magazzino costa ancora 20 legni e 4 pietre, senza assi: '+JSON.stringify(c2));
const st2=put1('store',96,125);ok(!!st2,'si può piazzare un secondo Magazzino');
ok(st2&&st2.cost&&st2.cost.planks===0&&st2.cost.wood===20,'il secondo Magazzino ha lo stesso costo del primo: '+JSON.stringify(st2&&st2.cost));
G.updCosts();
const t2=strip(G.costEls.store.innerHTML);
ok(/w:\s*20/.test(t2)&&/s:\s*4/.test(t2)&&!/p:/.test(t2),'il menu del Magazzino non cambia: «'+t2+'»');
const sc1=Sim.costOf('school');ok(sc1.planks===4&&sc1.wood===14,'ora la scuola chiede assi: '+JSON.stringify(sc1));
const s1=strip(G.costEls.school.innerHTML);ok(/p:\s*4/.test(s1)&&/w:\s*14/.test(s1),'il menu della scuola si aggiorna da solo: «'+s1+'»');
const b2=G.libroBody(G.libroEntries().find(e=>e.id==='school')).replace(/<[^>]+>/g,' ');
ok(/legno 14, pietra 8, assi 4/.test(b2),'anche il Libro: '+(b2.match(/Costo di costruzione:[^.]*\./)||[''])[0]);
const hint=G.TOOLS.find(t=>t.id==='store').hint;
ok(/6 addetti/.test(hint)&&/1000/.test(hint)&&!/scorte fino a 80/.test(hint),'l\'aiuto del Magazzino dice il vero: '+hint.slice(0,60)+'…');
ok(!/locanda, magazzino/.test(G.TOOLS.find(t=>t.id==='carpenter').hint),'l\'aiuto della falegnameria non elenca il Magazzino tra chi chiede assi');
console.log(fails?'COSTI_MENU_FALLITO '+fails:'COSTI_MENU_OK '+n+' controlli');process.exit(fails?1:0);
