// v196: insegne dei mestieri. Ogni edificio con addetti, tranne i monumenti e le strutture già inconfondibili, ha un simbolo sull'insegna (SIGN_OF) disegnato da un glifo (GLY).
// Un edificio nuovo con addetti deve avere un simbolo oppure stare nell'elenco delle eccezioni qui sotto.
const fs=require('fs');const Sim=require('../src/sim.js');
const r=fs.readFileSync(__dirname+'/../src/render.js','utf8');
let fails=0,n=0;const ok=(c,m)=>{n++;console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
const so=Object.fromEntries(r.match(/const SIGN_OF=\{([^}]*)\}/)[1].split(',').map(x=>x.split(':').map(s=>s.trim().replace(/'/g,''))));
const gl=new Set([...r.slice(r.indexOf('const GLY={')).matchAll(/\n  (\w+)\(g\)\{/g)].map(m=>m[1]));
const EXC='wood quarry mine forester store granary mill sheepfold butcher dovecote windmill hunter hall orchard noria weir bridgewright chapel church parish abbey cathedral barracks walls'.split(' ');
console.log('1) simboli');
ok(Object.entries(so).every(([t,g])=>gl.has(g)),'ogni simbolo ha il suo glifo');
ok(Object.keys(so).every(t=>Sim.BT[t]),'le insegne sono solo di edifici che esistono');
const miss=Object.keys(Sim.BT).filter(k=>Sim.BT[k].slots>0&&!so[k]&&!EXC.includes(k));
ok(miss.length===0,'ogni edificio con addetti ha un\'insegna o è un\'eccezione'+(miss.length?': '+miss.join(', '):''));
console.log('2) riconoscibilità');
ok(new Set(Object.values(so)).size>=40,'almeno 40 simboli diversi ('+new Set(Object.values(so)).size+')');
const by={};for(const t in so)(by[so[t]]=by[so[t]]||[]).push(t);
const BR={};for(const p of Sim.PROJ)BR[p.id]=p.br;
const mixed=Object.entries(by).filter(([g,ts])=>ts.length>1&&new Set(ts.map(t=>BR[t])).size>2).map(([g,ts])=>g+': '+ts.join('/'));
ok(mixed.length===0,'lo stesso simbolo non è condiviso tra più di due rami'+(mixed.length?' — '+mixed.join('; '):''));
console.log('3) bandierine');
const cols=r.match(/const BR_COL=\{([^}]*)\}/)[1];
ok(['legno','campi','tessile','chiesa','difesa','commercio','vita'].every(b=>cols.includes(b+':')),'un colore per ogni ramo dell\'albero');
console.log(fails?'INSEGNE_FALLITO '+fails:'INSEGNE_OK '+n);process.exit(fails?1:0);
