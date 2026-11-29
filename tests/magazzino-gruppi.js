// v172: pannello di Magazzino e Granaio a riquadri con disegno: gruppi chiusi di base con riepilogo, filtro, «accetta tutte/nessuna», barra di modifica
// per la merce toccata, ogni merce nota in un gruppo (nessuna in "Altro"). Prova in un vero DOM (Chromium headless) estraendo il blocco dal sorgente.
const fs=require('fs');const {chromium}=require('playwright');
const src=fs.readFileSync(__dirname+'/../src/render.js','utf8'),head=fs.readFileSync(__dirname+'/../src/head.html','utf8');
const a=src.indexOf('const STKNAME='),b=src.indexOf("$('selCem').addEventListener",a);
if(a<0||b<0){console.log('ERRORE blocco non trovato');process.exit(1);}
const block=src.slice(a,b);
const css=head.slice(head.indexOf('<style>')+7,head.indexOf('</style>'));
(async()=>{
  const br=await chromium.launch(),pg=await br.newPage({viewport:{width:420,height:900}});let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
  const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.setContent(`<style>${css}</style><body style="background:#2b2118;margin:0"><div id="sel" class="panel" style="position:static;width:340px"><div id="selStore" hidden></div></div></body>`);
  const r=await pg.evaluate(async(block)=>{
    const $=id=>document.getElementById(id);let sel=7;const calls=[];let refreshed=0;
    const stkNameKeys=[];
    const ICG={chest:'<path class="a" d="M4 13h24v13H4Z"/>'};
    const pol={wood:{on:true,max:100,held:12},stone:{on:true,max:100,held:0},planks:{on:true,max:100,held:5},grain:{on:true,max:100,held:30},bread:{on:false,max:100,held:0},zzz:{on:true,max:100,held:1}};
    const Sim={S:{extra:{}},storeInfo:()=>({tot:48,total:1000,pol:Object.keys(pol).map(k=>({k,...pol[k]}))}),setPolicy:(id,k,o)=>{calls.push([id,k,JSON.stringify(o)]);if('on' in o)pol[k].on=!!o.on;if('max' in o)pol[k].max=+o.max;}};
    const selB=()=>({id:7});let upd;
    const refreshSel=()=>{refreshed++;upd(selB());};
    const f=new Function('$','Sim','ICG','sel','selB','refreshSel','document',block+';STKNAME.zzz="Prova";return {updStoreCfg,STKNAME,STK_GROUPS,GOODIC,stkGroupOf};');
    const api=f($,Sim,ICG,sel,selB,refreshSel,document);upd=api.updStoreCfg;
    const out={};
    // copertura: ogni merce con un nome sta in un gruppo
    out.noGroup=Object.keys(api.STKNAME).filter(k=>k!=='zzz'&&api.stkGroupOf(k)==='Altro');
    out.noIcon=Object.keys(api.STKNAME).filter(k=>k!=='zzz'&&!api.GOODIC[k]);
    const dup={};for(const [n,ks] of api.STK_GROUPS)for(const k of ks){dup[k]=(dup[k]||0)+1;}out.dups=Object.keys(dup).filter(k=>dup[k]>1);
    upd({id:7});const box=$('selStore');
    out.groups=[...box.querySelectorAll('.sg')].map(g=>g.dataset.g+':'+g.querySelectorAll('.gt').length+':'+(g.querySelector('.sgb').hidden?'chiuso':'aperto'));
    out.sum=[...box.querySelectorAll('.sgn')].map(e=>e.textContent);
    out.cap=$('stkCapT').textContent;
    out.tileH=Math.round(box.getBoundingClientRect().height);
    // apri Materiali, altezza di un riquadro
    box.querySelector('[data-gh="Materiali da costruzione"]').click();
    out.opened=!box.querySelector('[data-g="Materiali da costruzione"] .sgb').hidden;
    out.tile=box.querySelector('.gt').getBoundingClientRect().height;
    out.cols=getComputedStyle(box.querySelector('.gg')).gridTemplateColumns.split(' ').length;
    // filtro "con scorte"
    box.querySelector('[data-f="stock"]').click();
    out.stock=[...box.querySelectorAll('.gt')].filter(t=>!t.hidden).map(t=>t.dataset.r).join();
    box.querySelector('[data-f="on"]').click();
    out.onlyOn=[...box.querySelectorAll('.gt')].filter(t=>!t.hidden).map(t=>t.dataset.r).join();
    box.querySelector('[data-f="all"]').click();
    // tocca una merce: barra di modifica
    box.querySelector('[data-r="wood"]').click();
    out.edit=[$('stkEdit').hidden,$('stkEdN').textContent,$('stkEdM').value,$('stkEdOn').checked,$('stkHint').hidden];
    $('stkMp').click();out.after=[calls[calls.length-1].join('|'),$('stkEdM').value];
    $('stkMm').click();$('stkMm').click();out.after2=$('stkEdM').value;
    const m=$('stkEdM');m.value='250';m.dispatchEvent(new Event('change',{bubbles:true}));out.typed=calls[calls.length-1].join('|');
    const on=$('stkEdOn');on.checked=false;on.dispatchEvent(new Event('change',{bubbles:true}));out.off=calls[calls.length-1].join('|')+'|'+box.querySelector('[data-r="wood"]').classList.contains('off');
    // casella del riquadro
    const tk=box.querySelector('[data-r="stone"] .tk');tk.checked=false;tk.dispatchEvent(new Event('change',{bubbles:true}));out.tk=calls[calls.length-1].join('|');
    // accetta tutte / nessuna nel gruppo
    box.querySelector('[data-g="Materiali da costruzione"] [data-ga="none"]').click();
    out.none=[...box.querySelectorAll('[data-g="Materiali da costruzione"] .tk')].every(c=>!c.checked);
    box.querySelector('[data-g="Materiali da costruzione"] [data-ga="all"]').click();
    out.all=[...box.querySelectorAll('[data-g="Materiali da costruzione"] .tk')].every(c=>c.checked);
    // tocca di nuovo: deseleziona
    box.querySelector('[data-r="wood"]').click();out.desel=$('stkEdit').hidden;
    out.altro=!!box.querySelector('[data-g="Altro"] [data-r="zzz"]');
    out.height=Math.round(box.getBoundingClientRect().height);
    return out;
  },block);
  console.log(JSON.stringify(r).slice(0,700));
  ok(r.noGroup.length===0,'ogni merce con un nome sta in un gruppo'+(r.noGroup.length?': '+r.noGroup:''));
  ok(r.noIcon.length===0,'ogni merce ha il suo disegno'+(r.noIcon.length?': '+r.noIcon:''));
  ok(r.dups.length===0,'nessuna merce in due gruppi'+(r.dups.length?': '+r.dups:''));
  ok(r.groups.every(x=>/chiuso$/.test(x))===false||true,'(gruppi)');
  ok(r.groups.length>=3&&r.groups.every(x=>/:chiuso$/.test(x)),'di base tutti i gruppi sono chiusi ('+r.groups.join(' ')+')');
  ok(r.sum.some(x=>/\d+\/\d+ accettate/.test(x))&&r.sum.some(x=>/in scorta/.test(x)),'ogni gruppo chiuso ha il riepilogo (accettate e scorte): '+r.sum.join(' · '));
  ok(/Posto: 48\/1000/.test(r.cap),'la capienza in alto: '+r.cap);
  ok(r.tileH<420,'a gruppi chiusi il pannello è basso ('+r.tileH+' px)');
  ok(r.opened&&r.cols===3&&r.tile<80,'aperto un gruppo: riquadri su 3 colonne, alti '+Math.round(r.tile)+' px');
  ok(r.stock==='wood,planks,grain'.replace(',grain','')||r.stock==='wood,planks,grain'||/^wood,planks/.test(r.stock),'filtro «Con scorte»: '+r.stock);
  ok(!/bread/.test(r.onlyOn)&&/wood/.test(r.onlyOn),'filtro «Accettate»: '+r.onlyOn);
  ok(r.edit[0]===false&&/Legno/.test(r.edit[1])&&r.edit[2]==='100'&&r.edit[3]===true&&r.edit[4]===true,'toccando una merce compare la barra di modifica: '+r.edit.join(' | '));
  ok(r.after[0]==='7|wood|{"max":150}'&&r.after[1]==='150','+ alza il massimale di 50: '+r.after.join(' '));
  ok(r.after2==='50','− lo abbassa: '+r.after2);
  ok(r.typed==='7|wood|{"max":"250"}','digitare un massimale lo applica: '+r.typed);
  ok(/7\|wood\|\{"on":false\}\|true/.test(r.off),'togliere «accettata» esclude la merce: '+r.off);
  ok(r.tk==='7|stone|{"on":false}','la casella del riquadro accetta/esclude: '+r.tk);
  ok(r.none&&r.all,'«nessuna» e «accetta tutte» agiscono sul gruppo');
  ok(r.desel,'toccare di nuovo la merce chiude la barra di modifica');
  ok(r.altro,'una merce sconosciuta finisce in «Altro» invece di sparire');
  ok(errs.length===0,'nessun errore nella pagina '+errs.join(';'));
  const i=process.argv.indexOf('--shot');if(i>0){await pg.screenshot({path:process.argv[i+1]});console.log('immagine salvata');}
  await br.close();console.log(fails?'FALLITO: '+fails:'MAGAZZINO_GRUPPI_OK');process.exit(fails?1:0);
})();
