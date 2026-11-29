// v113: barra delle risorse in alto, a gruppi e con disegni, e scheda Risorse. Prova in un DOM vero (Chromium headless):
// ogni voce ha il suo disegno, gli id che il gioco aggiorna restano, i gruppi ci sono, la scheda Risorse elenca le scorte per categoria.
// Con --shot file.png salva un'immagine della barra.
const fs=require('fs');const {chromium}=require('playwright');
const src=fs.readFileSync(__dirname+'/../src/render.js','utf8'),head=fs.readFileSync(__dirname+'/../src/head.html','utf8');
const cut=(a,b,from)=>{const i=src.indexOf(a,from||0),j=src.indexOf(b,i);if(i<0||j<0)throw new Error('blocco non trovato '+a);return src.slice(i,j);};
const icons0=cut("const ICG={","const catBtns");
const stk=cut("const STKNAME=","const stkClosed");
const res=cut("function popRes(","function renderPop(");
const popRow=cut("const popRow=","\n");
const tog=cut("{const closeRg=","function toolIcon");
const icons=icons0.replace(tog,'');
const css=head.slice(head.indexOf('<style>')+7,head.indexOf('</style>'));
const bar=head.slice(head.indexOf('<div class="panel stats"'),head.indexOf('<div class="panel speed"'));
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
(async()=>{
  const br=await chromium.launch(),pg=await br.newPage({viewport:{width:1500,height:140}});const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  const html=`<style>${css}</style><body style="background:#2b2118"><div id="top" style="position:static">${bar}</div></body>`;
  await pg.route('http://t.test/**',r=>r.fulfill({body:html,contentType:'text/html; charset=utf-8'}));   // un indirizzo vero, così localStorage funziona
  await pg.goto('http://t.test/');
  const r=await pg.evaluate(({icons,stk,res,popRow,tog})=>{
    const $=id=>document.getElementById(id);
    new Function('$',icons.replace(/function toolIcon[\s\S]*$/,'')+';'+tog)($);
    const out={};
    const ids0=['rWood','rStone','rIron','rPlanks','rGrain','rFood','rFire','rPop','rSick','rFaith','rWell','rJobs','rWork','rCoins','rBarter','rDay'];
    out.withText=ids0.filter(i=>/[A-Za-zÀ-ÿ]{3,}/.test($(i).parentNode.textContent.replace(/Tutte le scorte/,''))&&false);
    out.noTitle=ids0.filter(i=>!($(i).parentNode.getAttribute('title')||'').length);
    out.title=$('rWood').parentNode.getAttribute('title')+'|'+$('rIron').parentNode.getAttribute('aria-label');
    out.pinned0=ids0.filter(i=>$(i).parentNode.parentNode.classList.contains('rg'));
    const g0=document.querySelector('.rg'),h0=g0.querySelector('.rgh'),x0=g0.querySelector('.rgx');
    out.h0=document.querySelector('.stats').getBoundingClientRect().height;
    out.hidden=getComputedStyle(x0).display;
    h0.click();out.open=getComputedStyle(x0).display+'/'+g0.classList.contains('open')+'/'+h0.getAttribute('aria-expanded');
    const h1=document.querySelectorAll('.rgh')[1];h1.click();out.switch=document.querySelectorAll('.rg.open').length+'/'+document.querySelectorAll('.rg')[1].classList.contains('open');
    document.body.click();out.outside=document.querySelectorAll('.rg.open').length;
    h0.click();document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));out.esc=document.querySelectorAll('.rg.open').length;
    h0.click();out.shotOpen=1;
    out.groups=[...document.querySelectorAll('.rg')].map(g=>(g.querySelector('.rgh')||{}).textContent+':'+g.querySelectorAll('.chip').length);
    const ids=['rWood','rStone','rIron','rPlanks','rGrain','rFood','rFire','rPop','rSick','rFaith','rWell','rJobs','rWork','rCoins','rBarter','rDay'];
    out.missingId=ids.filter(i=>!$(i));out.noIcon=ids.filter(i=>$(i)&&!$(i).parentNode.querySelector('svg.ic'));
    out.chips=['chipRes','chipFood','chipPop','chipJoy','chipCoins'].filter(i=>!$(i));
    // scheda Risorse
    const S2={stock:{wood:12,stone:3,iron:0,planks:5,clay:0,bricks:2,bars:1,cloth:4,bread:6,meat:2,game:1,glass:2}};
    const Sim={S:S2,stats:()=>({})};
    const f=new Function('Sim','const ICG={};'+stk+';'+popRow+';'+res+';return popRes;');
    out.res=f(Sim)({});
    return out;
  },{icons,stk,res,popRow,tog});
  console.log(JSON.stringify({groups:r.groups,missing:r.missingId,noIcon:r.noIcon}));
  ok(r.missingId.length===0,'tutti gli id aggiornati dal gioco ci sono'+(r.missingId.length?': '+r.missingId:''));
  ok(r.noIcon.length===0,'ogni voce ha il suo disegno'+(r.noIcon.length?': '+r.noIcon:''));
  ok(r.chips.length===0,'le voci cliccabili restano (Risorse, Cibo, Abitanti, Felicità, Cassa)'+(r.chips.length?': '+r.chips:''));
  ok(r.groups.length===4&&/Risorse/.test(r.groups[0])&&/Dispensa/.test(r.groups[1])&&/Popolo/.test(r.groups[2])&&/Paese/.test(r.groups[3]),'quattro gruppi: Risorse, Dispensa, Popolo, Paese ('+r.groups.join(' ')+')');
  ok(/Materiali da costruzione/.test(r.res)&&/Metalli e armi/.test(r.res)&&/Cibo/.test(r.res),'la scheda Risorse ha le categorie');
  ok(/Legno[\s\S]{0,80}12/.test(r.res),'la scheda mostra le quantità (legno 12)');
  ok(r.hidden==='none','di base il resto del gruppo è nascosto');
  ok(r.open==='flex/true/true','un clic sull\'etichetta apre il resto del gruppo');
  ok(r.switch==='1/true','aprendone un altro, il primo si chiude');
  ok(r.outside===0,'un clic fuori chiude');
  ok(r.esc===0,'Esc chiude');
  ok(r.h0<70,'la barra sta su una riga ('+Math.round(r.h0)+' px di altezza a 1500 px di larghezza)');
  ok(r.noTitle.length===0&&/Legno/.test(r.title)&&/Ferro/.test(r.title),'niente nome scritto: ogni risorsa ha il nome nel suggerimento ('+r.title+')');
  ok(r.pinned0.join()==='rWood,rStone,rFood,rPop,rSick,rWell,rJobs,rWork,rCoins,rDay','di base restano in barra le voci principali: '+r.pinned0.join());
  const labels=await pg.evaluate(()=>[...document.querySelectorAll('.rg .chip:not([data-nopin])')].map(c=>c.textContent.replace(/\s+/g,'')).join(','));
  ok(!/[A-Za-z]{3,}/.test(labels),'le voci mostrano solo il numero (nessun nome scritto): '+labels);
  // scelta dell'utente: modalità ⚙, clic su una risorsa nel menu la fissa alla barra; resta dopo il ricaricamento
  await pg.evaluate(()=>{try{localStorage.clear();}catch(e){}});await pg.reload();
  await pg.evaluate(({icons,tog})=>{const $=id=>document.getElementById(id);new Function('$',icons.replace(/function toolIcon[\s\S]*$/,'')+';'+tog)($);},{icons,tog});
  const st=async()=>pg.evaluate(()=>({pin:['rIron','rWood'].map(i=>document.getElementById(i).parentNode.parentNode.classList.contains('rg')),edit:document.querySelector('.stats').classList.contains('edit'),hint:document.getElementById('rgHint').hidden,saved:localStorage.getItem('bv_pins')}));
  await pg.click('#rgEdit');let a=await st();ok(a.edit&&!a.hint,'⚙ apre la modalità di scelta (con il suggerimento)');
  await pg.click('#rIron');a=await st();ok(a.pin[0]===true&&/rIron/.test(a.saved||''),'clic su Ferro: ora sta in barra e la scelta è salvata');
  await pg.click('#rWood');a=await st();ok(a.pin[1]===false,'clic su Legno: va nel menu del gruppo');
  await pg.click('#rgEdit');a=await st();ok(!a.edit,'⚙ chiude la modalità');
  await pg.reload();await pg.evaluate(({icons,tog})=>{const $=id=>document.getElementById(id);new Function('$',icons.replace(/function toolIcon[\s\S]*$/,'')+';'+tog)($);},{icons,tog});
  a=await st();ok(a.pin[0]===true&&a.pin[1]===false,'dopo il ricaricamento la scelta è ricordata');
  ok(errs.length===0,'nessun errore nella pagina '+errs.join(';'));
  const i=process.argv.indexOf('--shot');if(i>0){await pg.screenshot({path:process.argv[i+1]});console.log('immagine salvata');}
  await br.close();console.log(fails?'FALLITO: '+fails:'BARRA_RISORSE_OK');process.exit(fails?1:0);
})();
