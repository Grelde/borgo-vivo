// v112: menu di costruzione con disegni e sottocategorie. Controlla che ogni voce (edificio, zona, strumento) abbia il suo disegno,
// che stia in una categoria, che le sottocategorie delle Botteghe coprano tutte le botteghe, e che i disegni siano SVG validi in un DOM vero.
// Con l'argomento --shot <file.png> salva anche un'immagine della barra (per guardarla a occhio).
const fs=require('fs');const {chromium}=require('playwright');
const src=fs.readFileSync(__dirname+'/../src/render.js','utf8');
const head=fs.readFileSync(__dirname+'/../src/head.html','utf8');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<0)throw new Error('blocco non trovato '+a);return src.slice(i,j);};
const icons=cut("const ICG={","const catBtns").replace(/\/\/ v113: la barra[\s\S]*?(?=function toolIcon)/,'');
const cats=cut("const CATS=[","const SUBOF").replace(/^const CATS=/,'var CATS=');
const toolsSrc=cut("const TOOLS=[","const TOOL=");
const css=head.slice(head.indexOf('<style>')+7,head.indexOf('</style>'));
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
(async()=>{
  const br=await chromium.launch(),pg=await br.newPage({viewport:{width:1500,height:420}});const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.setContent(`<style>${css}</style><body style="background:#2b2118"><div id="tools" class="panel" style="position:static;flex-wrap:wrap"></div></body>`);
  const r=await pg.evaluate(({icons,cats,toolsSrc})=>{
    const BT={};
    const f=new Function(toolsSrc.replace(/^const TOOLS=/,'var TOOLS=')+';'+cats+';var CATOF={};CATS.forEach(function(c){c.ids.forEach(function(i){CATOF[i]=c.id;});});'+icons+';return {TOOLS:TOOLS,CATS:CATS,CATOF:CATOF,ICMAP:ICMAP,ICG:ICG,toolIcon:toolIcon};');
    const m=f();const out={noIcon:[],noCat:[],badGlyph:[],n:m.TOOLS.length,svgs:0,subMiss:[],subDup:[]};
    const box=document.getElementById('tools');
    for(const t of m.TOOLS){
      if(!m.ICMAP[t.id]||!m.ICG[m.ICMAP[t.id]])out.noIcon.push(t.id);
      if(!m.CATOF[t.id])out.noCat.push(t.id);
      const b=document.createElement('button');b.className='btn';b.innerHTML=m.toolIcon(t,m.CATOF[t.id])+'<span class="tx"><span class="nm">'+t.label+'</span><span class="cs"></span></span>';box.appendChild(b);
    }
    out.svgs=box.querySelectorAll('svg.ic').length;
    out.emptySvg=[...box.querySelectorAll('svg.ic')].filter(s=>s.children.length===0).length;
    for(const g in m.ICG){const d=document.createElementNS('http://www.w3.org/2000/svg','svg');d.innerHTML=m.ICG[g];if(!d.children.length)out.badGlyph.push(g);}
    const shop=m.CATS.find(c=>c.id==='shop'),seen={};
    for(const sb of shop.subs)for(const i of sb[1]){if(seen[i])out.subDup.push(i);seen[i]=1;}
    for(const i of shop.ids)if(!seen[i])out.subMiss.push(i);
    for(const i in seen)if(!shop.ids.includes(i))out.subMiss.push('extra:'+i);
    return out;
  },{icons,cats,toolsSrc});
  console.log(JSON.stringify(r));
  ok(r.n>=70,'voci del menu lette: '+r.n);
  ok(r.noIcon.length===0,'ogni voce ha il suo disegno'+(r.noIcon.length?': '+r.noIcon.join(','):''));
  ok(r.noCat.length===0,'ogni voce sta in una categoria'+(r.noCat.length?': '+r.noCat.join(','):''));
  ok(r.svgs===r.n&&r.emptySvg===0,'un disegno SVG non vuoto per ogni pulsante');
  ok(r.badGlyph.length===0,'tutti i disegni sono SVG validi'+(r.badGlyph.length?': '+r.badGlyph.join(','):''));
  ok(r.subMiss.length===0&&r.subDup.length===0,'le sottocategorie delle Botteghe coprono ogni bottega una volta sola'+(r.subMiss.concat(r.subDup).length?': '+r.subMiss.concat(r.subDup).join(','):''));
  ok(errs.length===0,'nessun errore nella pagina '+errs.join(';'));
  const i=process.argv.indexOf('--shot');if(i>0){await pg.screenshot({path:process.argv[i+1]});console.log('immagine salvata in',process.argv[i+1]);}
  await br.close();console.log(fails?'FALLITO: '+fails:'MENU_COSTRUZIONE_OK');process.exit(fails?1:0);
})();
