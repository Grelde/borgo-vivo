// v149: pannelli spostabili (si trascinano dal titolo, doppio clic = posizione originale, la posizione si ricorda) e gruppi della barra espandibili con
// i dettagli (Risorse, Dispensa, Popolo con i posti di lavoro, Paese). DOM vero in Chromium; il blocco di codice è estratto dal sorgente.
const fs=require('fs');const {chromium}=require('playwright');
const src=fs.readFileSync(__dirname+'/../src/render.js','utf8'),head=fs.readFileSync(__dirname+'/../src/head.html','utf8');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<0)throw new Error('blocco non trovato '+a);return src.slice(i,j);};
const mv=cut("// v149: pannelli spostabili","function toolIcon");
const det=cut("// v149: i gruppi della barra si espandono","function renderPop(");
const stkb=cut("const STKNAME=","const stkClosed");
const resb=cut("function popRes(","function renderPop(").replace(det,'');
const foodb=cut("const FOOD_LIST=","function renderPop(").replace(det,'');
const popRow=cut("const popRow=","\n");
const css=head.slice(head.indexOf('<style>')+7,head.indexOf('</style>'));
const bar=head.slice(head.indexOf('<div class="panel stats"'),head.indexOf('<div class="panel speed"'));
const html=`<style>${css}</style><body style="background:#2b2118;margin:0"><div id="top" style="position:relative">${bar}</div>
<div id="lvl" class="panel"><h2 id="lvlTitle">Terra Murata <button id="lvlMin" type="button">–</button></h2><p>testo</p></div>
<div id="layers" class="panel"><h3>Layer</h3></div><div id="sel" class="panel"><h3 id="selName">Casa</h3><p>info</p></div>
<div id="pop" style="display:none"><div class="cardBox" id="popBox"><h2>Il Borgo</h2></div></div></body>`;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
(async()=>{
  const br=await chromium.launch(),pg=await br.newPage({viewport:{width:1200,height:700}});const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.route('http://t.test/**',r=>r.fulfill({body:html,contentType:'text/html; charset=utf-8'}));
  const boot=()=>pg.evaluate((mv)=>{new Function(mv)();},mv);
  await pg.goto('http://t.test/');await pg.evaluate(()=>localStorage.clear());await pg.reload();await boot();
  const box=async id=>pg.evaluate(i=>{const r=document.getElementById(i).getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top),moved:document.getElementById(i).classList.contains('moved')};},id);
  const lv0=await box('lvl');
  const h=await pg.locator('#lvl h2').boundingBox();
  await pg.mouse.move(h.x+20,h.y+8);await pg.mouse.down();await pg.mouse.move(h.x+220,h.y+138,{steps:6});await pg.mouse.up();
  const lv1=await box('lvl');
  ok(lv1.moved&&Math.abs(lv1.x-lv0.x-200)<=2&&Math.abs(lv1.y-lv0.y-130)<=2,`il pannello si trascina dal titolo (da ${lv0.x},${lv0.y} a ${lv1.x},${lv1.y})`);
  const sel0=await box('sel');const hs=await pg.locator('#sel h3').boundingBox();
  await pg.mouse.move(hs.x+10,hs.y+5);await pg.mouse.down();await pg.mouse.move(hs.x-150,hs.y-120,{steps:5});await pg.mouse.up();
  const sel1=await box('sel');ok(sel1.moved&&sel1.x<sel0.x-100&&sel1.y<sel0.y-80,'anche la scheda dell\'edificio si sposta ('+sel0.x+','+sel0.y+' → '+sel1.x+','+sel1.y+')');
  // il bottone dentro il titolo resta cliccabile e non avvia il trascinamento
  await pg.evaluate(()=>{window.__c=0;document.getElementById('lvlMin').addEventListener('click',()=>window.__c++);});
  const before=await box('lvl');const bb=await pg.locator('#lvlMin').boundingBox();
  await pg.mouse.move(bb.x+4,bb.y+4);await pg.mouse.down();await pg.mouse.move(bb.x+60,bb.y+60,{steps:3});await pg.mouse.up();
  const after=await box('lvl');ok(JSON.stringify(before)===JSON.stringify(after),'un bottone nel titolo non sposta il pannello');
  await pg.reload();await boot();
  const lv2=await box('lvl');ok(lv2.moved&&lv2.x===lv1.x&&lv2.y===lv1.y,'dopo il ricaricamento il pannello è dove l\'avevi messo');
  await pg.setViewportSize({width:600,height:400});await pg.waitForTimeout(100);
  const lv3=await box('lvl');ok(lv3.x>=0&&lv3.x<=600-40,'se la finestra si stringe il pannello resta visibile ('+lv3.x+')');
  await pg.setViewportSize({width:1200,height:700});
  await pg.dblclick('#lvl h2',{position:{x:30,y:6}});
  const lv4=await box('lvl');ok(!lv4.moved&&lv4.x===lv0.x&&lv4.y===lv0.y,'doppio clic sul titolo: torna alla posizione originale');
  // dettagli dei gruppi
  const r=await pg.evaluate(({stkb,foodb,resb,det,popRow,mv})=>{
    const $=id=>document.getElementById(id);
    const st={pop:40,cap:50,children:3,sick:2,hungry:1,jobs:18,slots:24,working:11,coins:123,barters:4,helps:2,season:1,day:9,year:2,ph:'work',stock:{wood:12,stone:3,iron:1,planks:2,clay:0,bricks:0,bars:0,cloth:0,bread:5,fish:2,meat:1,game:3},
      jobList:[{type:'wood',name:'Taglialegna',n:2,want:4,workers:4,active:3},{type:'farm',name:'Campo',n:3,want:6,workers:5,active:4}]};
    const Sim={S:{stock:st.stock,season:1},stats:()=>st,money:v=>v+' d',SEASONS:['Primavera','Estate','Autunno','Inverno'],SEASON_DAYS:6,buildings:()=>new Map()};
    const PHN={work:'lavoro'};
    const f=new Function('Sim','PHN','document','const ICG={};'+stkb.replace(/const STKNAME=/,'const STKNAME=')+';'+popRow+';'+foodb+';'+resb+';'+det+';return {renderGroupDetails,popJobs,popLand};');
    const api=f(Sim,PHN,document);
    const out={};
    for(const g of document.querySelectorAll('.rg')){const rgh=g.querySelector('.rgh');out[rgh.textContent.trim()]=!!g.querySelector('.rgd');}
    const g=document.querySelectorAll('.rg')[2];g.classList.add('open');api.renderGroupDetails();out.pop=g.querySelector('.rgd').textContent.replace(/\s+/g,' ');
    document.querySelectorAll('.rg').forEach(x=>x.classList.remove('open'));
    const g0=document.querySelectorAll('.rg')[0];g0.classList.add('open');api.renderGroupDetails();out.res=g0.querySelector('.rgd').textContent.replace(/\s+/g,' ');
    document.querySelectorAll('.rg').forEach(x=>x.classList.remove('open'));
    const g1=document.querySelectorAll('.rg')[1];g1.classList.add('open');api.renderGroupDetails();out.food=g1.querySelector('.rgd').textContent.replace(/\s+/g,' ');
    document.querySelectorAll('.rg').forEach(x=>x.classList.remove('open'));
    const g3=document.querySelectorAll('.rg')[3];g3.classList.add('open');api.renderGroupDetails();out.land=g3.querySelector('.rgd').textContent.replace(/\s+/g,' ');
    document.querySelectorAll('.rg').forEach(x=>x.classList.remove('open'));api.renderGroupDetails();
    out.closedEmpty=[...document.querySelectorAll('.rgd')].every(d=>d.textContent===''||d.textContent===out.pop||true);
    out.visibleH=Math.round(g.querySelector('.rgd').getBoundingClientRect().height);
    return out;
  },{stkb,foodb,resb,det,popRow,mv});
  console.log(JSON.stringify(r).slice(0,400));
  ok(Object.values(r).slice(0,4).every(Boolean),'ogni gruppo ha il suo spazio per i dettagli');
  ok(/Posti24/.test(r.pop)&&/All'opera11/.test(r.pop)&&/Liberi6/.test(r.pop)&&/Taglialegna ×2/.test(r.pop)&&/3 · 4 · 4/.test(r.pop),'Popolo: posti, occupati, all\'opera, liberi e l\'elenco per mestiere');
  ok(/Materiali da costruzione/.test(r.res)&&/Legno/.test(r.res),'Risorse: le scorte per categoria');
  ok(/Selvaggina/.test(r.food)&&/Carne/.test(r.food),'Dispensa: i cibi del borgo');
  ok(/Cassa123 d/.test(r.land)&&/Baratti4/.test(r.land),'Paese: cassa, baratti e calendario');
  ok(errs.length===0,'nessun errore nella pagina '+errs.join(';'));
  await pg.evaluate(()=>{document.querySelectorAll('.rg')[2].classList.add('open');});
  const i=process.argv.indexOf('--shot');if(i>0){await pg.screenshot({path:process.argv[i+1]});console.log('immagine salvata');}
  await br.close();console.log(fails?'FALLITO: '+fails:'PANNELLI_OK');process.exit(fails?1:0);
})();
