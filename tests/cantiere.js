// v202: la scheda di un cantiere dice cosa manca (materiali consegnati/serve, in viaggio, % materiali e lavori). Si usa lo smoke di render con un cantiere vero.
const fs=require('fs'),cp=require('child_process'),path=require('path');
let t=fs.readFileSync(path.join(__dirname,'smoke-render.js'),'utf8');
const mark="setTimeout(()=>{console.log('SMOKE_OK";
if(!t.includes(mark)){console.log('ERRORE marcatore non trovato');process.exit(1);}
t=t.replace(mark,`setTimeout(()=>{
  const all=[...Sim.buildings().values()];let site=all.find(b=>b.state==='site'&&b.type!=='house');
  if(!site){console.log('CANTIERE_SALTATO nessun cantiere nello smoke');process.exit(0);}
  site.got.wood=1;site.fly.wood=1;site.prog=0.1;__select(site.id);
  const L=els.selList.innerHTML,I=els.selInfo.textContent;
  const bad=[];if(!/Mancano:/.test(L))bad.push('manca la riga «Mancano»');if(!/sRow/.test(L))bad.push('mancano le righe dei materiali');
  if(!/Materiali <b>\\d+%/.test(L)||!/Lavori <b>\\d+%/.test(L))bad.push('mancano le percentuali');if(!/lavori al \\d+%/.test(I))bad.push('info senza %: '+I);
  if(!/in viaggio/.test(L))bad.push('non dice cosa è in viaggio');
  const c=site.cost||Sim.costOf(site.type);for(const k of Sim.MATS)site.got[k]=c[k]||0;__select(site.id);
  if(!/Materiali completi/.test(els.selList.innerHTML))bad.push('con materiali completi non lo dice');
  console.log(bad.length?'CANTIERE_FALLITO '+bad.join('; '):'CANTIERE_OK '+site.type);process.exit(bad.length?1:0);
  console.log('SMOKE_OK`);
fs.writeFileSync(path.join(__dirname,'_tmp_cantiere.js'),t);
const r=cp.spawnSync('node',[path.join(__dirname,'_tmp_cantiere.js')],{encoding:'utf8',timeout:150000});
fs.unlinkSync(path.join(__dirname,'_tmp_cantiere.js'));
const out=(r.stdout||'')+(r.stderr||'');console.log(out.split('\n').filter(l=>/CANTIERE|Error|at /.test(l)).slice(0,6).join('\n'));process.exit(r.status||0);
