// v178: schermata dei Progetti del Re ridisegnata (rami a sinistra, schede a destra, «Da comprare ora»). DOM vero in Chromium (come pannelli.js):
// il codice della schermata è estratto da src/render.js e gira con un Sim finto riempito con i dati veri del gioco. Con --shot file.png salva un'immagine.
const fs=require('fs');const {chromium}=require('playwright');
const Sim=require('../src/sim.js'),S=Sim.S;
Sim.init(7,'lake',undefined,{story:true});S.stock.wood=60;S.stock.stone=40;S.coins=30;S.rank=3;
const src=fs.readFileSync(__dirname+'/../src/render.js','utf8'),head=fs.readFileSync(__dirname+'/../src/head.html','utf8');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<0)throw new Error('blocco non trovato '+a);return src.slice(i,j);};
const tog=cut("{const closeRg=","function toolIcon");
const icons=cut("const ICG={","const catBtns").replace(tog,'');
const code=cut("// ---- progetti del Re","// la palette mostra");
const css=head.slice(head.indexOf('<style>')+7,head.indexOf('</style>'));
const pj=head.slice(head.indexOf('<div id="projects"'),head.indexOf('<div id="libro"'));
const data={PROJ:Sim.PROJ,BRANCHES:Sim.BRANCHES,RANK_NAMES:Sim.RANK_NAMES,inf:Sim.regnoInfo(),sts:Object.fromEntries(Sim.PROJ.map(p=>[p.id,Sim.projectState(p.id)])),fi:Sim.faithInfo(),GAIN:Sim.PROJ_GAIN,CATS:Sim.GAIN_CATS,UNL:Object.fromEntries(Sim.PROJ.map(p=>[p.id,Sim.projUnlocks(p.id)]))};
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
(async()=>{
  const br=await chromium.launch(),pg=await br.newPage({viewport:{width:1000,height:760}});const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.route('http://t.test/**',r=>r.fulfill({body:`<style>${css}</style><body style="background:#2b2118"><button id="projBtn" hidden></button>${pj.replace('hidden','')}</body>`,contentType:'text/html; charset=utf-8'}));
  await pg.goto('http://t.test/');
  const r=await pg.evaluate(({icons,code,data})=>{
    const $=id=>document.getElementById(id),toasts=[];
    const Sim={PROJ:data.PROJ,BRANCHES:data.BRANCHES,RANK_NAMES:data.RANK_NAMES,PROJ_GAIN:data.GAIN,GAIN_CATS:data.CATS,projUnlocks:id=>data.UNL[id]||[],regnoInfo:()=>data.inf,faithInfo:()=>data.fi,projectState:id=>data.sts[id]||{known:false},
      buyProject:id=>{const q=data.sts[id];if(!q||q.owned||q.locked||q.need.length||!q.afford)return {ok:false,msg:'no'};q.owned=true;return {ok:true,msg:'ok'};}};
    const S={stock:{wood:60,stone:40,iron:0},coins:30,favors:0};
    const F=new Function('$','Sim','S','toast','refreshPalette','showLevel','TOOL','CATOF','EDICTS','prName','prHint','esc',icons.replace(/function toolIcon[\s\S]*$/,'')+';function toolIcon(t,cat){const g=ICG[ICMAP[t.id]]||ICG.house;return `<svg class="ic" viewBox="0 0 32 32">${g}</svg>`;}'+code+';return {openProjects,renderProjects};');
    const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
    const f=F($,Sim,S,(m)=>toasts.push(m),()=>{},()=>{},{},{},[],id=>id,id=>'Un edificio che serve a qualcosa di utile per il borgo.',esc);
    window.__f=f;window.__t=toasts;f.openProjects(true);
    const nav=[...document.querySelectorAll('.prNv')].map(b=>b.textContent);
    return {nav,cards:document.querySelectorAll('.prK').length,now:document.querySelectorAll('.prK.ok').length,top:$('prTop').textContent};
  },{icons,code,data});
  ok(r.nav.length===1+Sim.BRANCHES.length,'un pulsante per ogni ramo più «Da comprare ora» ('+r.nav.length+')');
  ok(/Titolo del Re/.test(r.top),'in alto il titolo del Re e le risorse: '+r.top.slice(0,70));
  ok(r.cards>=0,'schede nella vista «ora» ('+r.cards+')');
  await pg.click('[data-br="vita"]');
  const v=await pg.evaluate(()=>({cards:document.querySelectorAll('.prK').length,ranks:document.querySelectorAll('.prRk').length,btn:document.querySelectorAll('.prK .btn').length,h3:document.querySelector('#prMain h3').textContent}));
  ok(v.cards===Sim.PROJ.filter(p=>p.br==='vita').length,'il ramo mostra tutti i suoi progetti ('+v.cards+')');
  ok(v.ranks>=1,'i progetti sono divisi per titolo del Re');
  ok(/tuoi su/.test(v.h3),'il titolo del ramo dice quanti sono tuoi: '+v.h3);
  // v202.5: ogni mestiere mostra il suo vantaggio (con la categoria) e i mestieri «Filiera» dicono cosa sbloccano
  await pg.click('[data-br="legno"]');
  const gv=await pg.evaluate(()=>{const card=id=>document.querySelector('.prK[data-n="'+id+'"]');const cs=card('basketmaker'),cl=card('claypit'),cf=card('forester');
    const all=[...document.querySelectorAll('.prK')].map(k=>({id:k.getAttribute('data-n'),g:!!k.querySelector('.prG')}));
    return {cest:cs?cs.querySelector('.prG').textContent:'',cestTag:cs?cs.querySelector('.gc').textContent:'',clay:cl?cl.querySelector('.prG').textContent:'',clayTag:cl?cl.querySelector('.gc').textContent:'',noG:all.filter(x=>!x.g).map(x=>x.id),n:all.length};});
  ok(/Vantaggio:.*frutta marcisce il 30% in meno/.test(gv.cest)&&gv.cestTag==='Borgo','il Cestaio mostra il suo vantaggio senza troncarlo, con etichetta Borgo: '+gv.cest.slice(0,60));
  ok(gv.clayTag==='Filiera'&&/Sblocca:/.test(gv.clay),'la Cava d\'argilla è «Filiera» e dice cosa sblocca: '+gv.clay.slice(0,90));
  ok(gv.noG.length===0||gv.noG.every(id=>!Sim.BT[id]&&!/^c_/.test(id)),'nel ramo Legno ogni edificio ha la riga Vantaggio (senza: '+gv.noG.join(',')+')');
  const g=await pg.evaluate(()=>{const a=document.querySelector('.prK .btn:not([disabled])');return a?a.getAttribute('data-p'):null;});
  if(g){await pg.click(`[data-p="${g}"]`);const o=await pg.evaluate(id=>document.querySelector(`[data-n="${id}"]`).classList.contains('own'),g);ok(o,'dopo Acquista la scheda diventa «Tuo» ('+g+')');}
  else ok(true,'nessun progetto acquistabile nel ramo di prova (salto)');
  const lk=await pg.evaluate(()=>{const e=document.querySelector('.prK [data-go]');return e?e.getAttribute('data-go'):null;});
  if(lk){await pg.click(`[data-go="${lk}"]`);const sel=await pg.evaluate(id=>!!document.querySelector('.prK.sel[data-n="'+id+'"]'),lk);ok(sel,'il link «Prima serve» porta al progetto richiesto ('+lk+')');}
  const sh=process.argv.indexOf('--shot');if(sh>0)await pg.screenshot({path:process.argv[sh+1]});
  ok(!errs.length,'nessun errore nella pagina '+errs.join('|'));
  await br.close();console.log(fails?'PROGETTI_RE_FALLITO':'PROGETTI_RE_OK');process.exit(fails?1:0);
})();
