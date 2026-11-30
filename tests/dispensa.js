// v90: le botteghe producono solo con materia prima portata dall'addetto dal Magazzino; la scorta scende al ritiro.
const Sim=require('../src/sim.js');const S=Sim.S;
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
Sim.init(7,'lake');S.stock.wood=500;S.stock.stone=300;
Sim.paintDistrict(60,100,125,128,1);Sim.paintDistrict(100,70,130,92,3);Sim.paintDistrict(60,60,90,92,5);
const B=()=>[...Sim.buildings().values()];
const done=t=>B().filter(b=>b.type===t&&b.state==='done');
const top=(k,n)=>{S.stock[k]=Math.max(S.stock[k],Math.min(n,Sim.capRes(k)));};
const hold=()=>{top('wood',300);top('stone',200);};
const run=d=>{for(let i=0;i<d*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}};
function put(type,x0,y0){for(let r=0;r<70;r+=3)for(let dy=-r;dy<=r;dy+=3)for(let dx=-r;dx<=r;dx+=3){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;for(const rot of [0,1,2,3]){const res=Sim.place(type,x0+dx,y0+dy,rot);if(res.ok)return res.b;}}return null;}
for(const [t,x,y] of [['plaza',90,90],['well',84,96],['church',90,108]])Sim.place(t,x,y,0);
put('store',96,112);put('granary',112,116);
run(12);
const cp=put('carpenter',104,112);ok(!!cp,'falegnameria piazzata');
run(8);
const c=done('carpenter')[0];ok(!!c,'falegnameria completata');
if(c){
  // senza legno in magazzino non si producono assi
  S.stock.wood=0;S.extra={};S.stock.planks=0;c.sup={};const m0=S.made.carpenter|0;
  for(let i=0;i<3*Sim.DAY/0.2;i++)Sim.step(0.2);
  ok((S.made.carpenter|0)===m0,'senza legno nessun ciclo ('+((S.made.carpenter|0)-m0)+')');
  // con legno: il legno scende e la dispensa si riempie solo dopo il viaggio
  S.stock.wood=60;S.extra={};c.sup={};const w0=S.stock.wood,mm=S.made.carpenter|0;let sawSup=false;
  for(let i=0;i<4*Sim.DAY/0.2;i++){Sim.step(0.2);if((c.sup.wood|0)>0)sawSup=true;}
  const cycles=(S.made.carpenter|0)-mm,used=w0-S.stock.wood;
  ok(cycles>0,'con legno la falegnameria lavora: '+cycles+' cicli');
  ok(sawSup,'il legno passa dalla dispensa della bottega');
  ok(Math.abs(used-(cycles+(c.sup.wood|0)))<=2||used>=cycles,'il legno in magazzino scende quanto serve: '+used+' (cicli '+cycles+', in dispensa '+(c.sup.wood|0)+')');
  ok(S.stock.wood+(c.sup.wood|0)+(S.extra.wood|0)<=w0,'nulla si crea dal nulla');
  // v178: le assi restano nel deposito della bottega (b.out) finché non le ritira un addetto del Magazzino
  S.stock.wood=80;S.extra={};S.stock.planks=0;c.sup={};c.out.planks=0;let maxOwn=0,ownSeen=false,carried=false;
  for(let i=0;i<5*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)S.stock.wood=Math.max(S.stock.wood,40);const o=c.out.planks|0;if(o>0)ownSeen=true;maxOwn=Math.max(maxOwn,o);
    if(Sim.villagers().some(v=>v.state==='toHut'&&v.cargo&&v.cargo.g==='planks'))carried=true;}
  ok(ownSeen,'la falegnameria tiene le assi nel proprio deposito (max '+maxOwn+')');
  ok(maxOwn<=Sim.OUTCAP,'il deposito non supera '+Sim.OUTCAP);
  ok(carried,'un addetto del Magazzino va a ritirare le assi');
  ok(S.stock.planks>0,'le assi ritirate finiscono nel Magazzino ('+S.stock.planks+')');
  const wi=Sim.workshopInfo(c);ok(wi.out.planks===(c.out.planks|0)&&'wood' in wi.sup,'workshopInfo mostra i valori propri della bottega');
}
console.log(fails?'DISPENSA_FALLITO '+fails:'DISPENSA_OK');process.exit(fails?1:0);
