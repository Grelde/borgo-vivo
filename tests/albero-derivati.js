// v184: i livelli dell'albero condizionano ciò che ne deriva: chi consuma un prodotto sta a un titolo non inferiore a chi lo produce.
// Si legge la tabella dei laboratori (WS) di src/sim.js: per ogni bene si trova chi lo produce e chi lo consuma.
const fs=require('fs');const src=fs.readFileSync(__dirname+'/../src/sim.js','utf8');
let fails=0,n=0;const ok=(c,m)=>{n++;console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
const a=src.indexOf('const PROJ=[');const b=src.indexOf('\n];',a);
const PROJ=eval('('+src.slice(a+'const PROJ='.length,b+2)+')');const P={};for(const p of PROJ)P[p.id]=p;
const w0=src.indexOf('\nconst WS={');const w1=src.indexOf('\n};',w0);
const prod={},cons={};
for(const line of src.slice(w0,w1).split('\n')){const m=line.match(/^\s*(\w+):\{t:/);if(!m)continue;const id=m[1];
  for(const x of line.matchAll(/S\.stock\.(\w+)(?:-=|--)/g))(cons[id]=cons[id]||new Set()).add(x[1]);
  for(const x of line.matchAll(/S\.stock\.(\w+)=Math\.min\([^;]*?S\.stock\.\1\+/g))(prod[x[1]]=prod[x[1]]||new Set()).add(id);}
console.log('1) chi consuma un prodotto non sta sotto chi lo produce');
const bad=[];let pairs=0;
for(const [id,s] of Object.entries(cons))for(const g of s){if(!prod[g]||!P[id])continue;const pr=[...prod[g]].filter(q=>P[q]&&q!==id);if(!pr.length)continue;pairs++;
  const minr=Math.min(...pr.map(q=>P[q].rank));if(P[id].rank<minr)bad.push(id+' (titolo '+P[id].rank+') consuma '+g+' prodotto da '+pr.join()+' (titolo '+minr+')');}
ok(bad.length===0,pairs+' legami produttore→consumatore controllati'+(bad.length?': '+bad.join('; '):''));
console.log('2) le filiere nuove consumano da rami più bassi');
const need=[['plasterer','mortar'],['plasterer','lime'],['gatesmith','nails'],['gatesmith','bars'],['beammaker','nails'],['beammaker','planks']];
for(const [c,g] of need){if(!P[c])continue;const pr=[...(prod[g]||[])].filter(q=>P[q]);ok(cons[c]&&cons[c].has(g)&&pr.every(q=>P[c].rank>=P[q].rank),c+' usa '+g+' (produttori: '+pr.map(q=>q+' '+P[q].rank).join(', ')+') dal titolo '+P[c].rank);}
console.log(fails?'DERIVATI_FALLITO '+fails:'DERIVATI_OK');process.exit(fails?1:0);
