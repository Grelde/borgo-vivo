// v201: interfaccia su telefono e tablet. La colonna dei pulsanti a destra deve stare TUTTA nello schermo (telefono in piedi e in orizzontale, iPad),
// anche nelle tre dimensioni dei pannelli (normale, compatta, minima); i pannelli rimpiccioliscono, la barra in alto no. DOM vero in Chromium.
const fs=require('fs');const {chromium,devices}=require('playwright');
const head=fs.readFileSync(__dirname+'/../src/head.html','utf8');
const body='<body>'+head.slice(head.indexOf('<div id="app">'),head.indexOf('<script src="https://cdnjs')).replace('__VERSION__','0');
const css=head.slice(head.indexOf('<style>')+7,head.indexOf('</style>'));
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
const VIEW=[['telefono in piedi',412,915,true],['telefono in orizzontale',915,412,true],['iPad in piedi',820,1180,true],['iPad in orizzontale',1180,820,true],['schermo grande',1440,900,false]];
(async()=>{
  const br=await chromium.launch();const shots=process.argv.indexOf('--shot')>0?process.argv[process.argv.indexOf('--shot')+1]:null;
  for(const [nome,W,H,touch] of VIEW){
    for(const [ui,v] of [['normale',1],['compatta',.78],['minima',.62]]){
      const ctx=await br.newContext({viewport:{width:W,height:H},hasTouch:touch,isMobile:touch,deviceScaleFactor:1});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
      await pg.route('http://t.test/**',r=>r.fulfill({body:`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>${css}</style></head>${body.replace('<body','<body class="'+(touch?'touch':'')+'" style="--ui:'+v+'"')}</html>`,contentType:'text/html; charset=utf-8'}));
      await pg.goto('http://t.test/');
      const r=await pg.evaluate(()=>{const vw=innerWidth,vh=innerHeight,c=document.getElementById('camctl');const bs=[...c.querySelectorAll('.btn,#compass')].filter(b=>getComputedStyle(b).display!=='none');
        const rr=bs.map(b=>b.getBoundingClientRect());const top=document.getElementById('top').getBoundingClientRect();
        const tools=document.getElementById('tools').getBoundingClientRect();
        return {n:bs.length,minL:Math.min(...rr.map(x=>x.left)),maxR:Math.max(...rr.map(x=>x.right)),minT:Math.min(...rr.map(x=>x.top)),maxB:Math.max(...rr.map(x=>x.bottom)),w:rr[1]?rr[1].width:0,topB:top.bottom,toolsT:tools.top,vw,vh};});
      const tag=`${nome} · ${ui}`;
      ok(r.minL>=0&&r.maxR<=r.vw+0.5&&r.minT>=0&&r.maxB<=r.vh+0.5,`${tag}: tutti i ${r.n} pulsanti dentro lo schermo (x ${Math.round(r.minL)}–${Math.round(r.maxR)} di ${r.vw}, y ${Math.round(r.minT)}–${Math.round(r.maxB)} di ${r.vh})`);
      ok(r.minT>=r.topB-2,`${tag}: la colonna non copre la barra in alto (${Math.round(r.minT)} ≥ ${Math.round(r.topB)})`);
      if(touch)ok(r.maxB<=r.toolsT+2||r.minL>=0,`${tag}: pulsante ≈ ${Math.round(r.w)}px`);
      if(touch&&v===.78&&shots&&nome!=='schermo grande')await pg.screenshot({path:shots.replace('.png','-'+nome.replace(/ /g,'_')+'.png')});
      const d=await pg.evaluate(()=>{document.getElementById('projects').hidden=false;const t=document.getElementById('toast');t.textContent='Messaggio di prova abbastanza lungo da andare a capo su uno schermo stretto';t.classList.add('show');const e=document.querySelector('#projects .edBox').getBoundingClientRect(),q=t.getBoundingClientRect(),l=document.getElementById('lvl').getBoundingClientRect();return {ew:e.width,eh:e.height,el:e.left,et:e.top,tl:q.left,tr:q.right,tw:q.width,lw:l.width,vw:innerWidth,vh:innerHeight};});
      ok(d.el>=-0.5&&d.et>=-0.5&&d.ew<=d.vw+0.5&&d.eh<=d.vh+0.5,`${tag}: la finestra dei progetti sta nello schermo (${Math.round(d.ew)}×${Math.round(d.eh)} su ${d.vw}×${d.vh})`);
      ok(d.tl>=-0.5&&d.tr<=d.vw+0.5,`${tag}: il messaggio sta nello schermo (${Math.round(d.tw)}px), scheda dei livelli ${Math.round(d.lw)}px`);
      ok(!errs.length,tag+': nessun errore '+errs.join('|'));
      await ctx.close();
    }
  }
  await br.close();console.log(fails?'MOBILE_UI_FALLITO':'MOBILE_UI_OK');process.exit(fails?1:0);
})();
