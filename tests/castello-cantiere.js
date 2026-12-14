// v206: i pezzi del castello si costruiscono davvero con la simulazione: gli operai raggiungono mastio, cortine (senza ingresso), torre e porta (corsia libera) e li finiscono.
const Sim=require('../src/sim.js');const S=Sim.S,N=Sim.N;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}else console.log('  ok:',m);};
Math.random=mulberry(21);
Sim.init(7,'river');S.stock.wood=600;S.stock.stone=400;
Sim.paintDistrict(60,100,100,128,1);Sim.paintDistrict(100,70,130,92,3);
const hold=()=>{S.stock.wood=Math.max(S.stock.wood,3000);S.stock.stone=Math.max(S.stock.stone,3000);S.stock.planks=Math.max(S.stock.planks,200);S.stock.lime=Math.max(S.stock.lime,200);};
const run=d=>{for(let i=0;i<d*Sim.DAY/0.2;i++){Sim.step(0.2);if(i%10===0)hold();}};
function put(type,x0,y0,rot){
  const why={};
  for(let r=0;r<60;r+=2)for(let dy=-r;dy<=r;dy+=2)for(let dx=-r;dx<=r;dx+=2){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    const res=Sim.place(type,x0+dx,y0+dy,rot);if(res.ok)return res.b;why[res.msg]=(why[res.msg]||0)+1;
  }
  console.log('   nessun posto per',type,JSON.stringify(why),'pietra',S.stock.stone,'legno',S.stock.wood);
  return null;
}
// le scorte sono limitate dalla capienza dei magazzini: ne servono alcuni (già costruiti) perché il Mastio (pietra, legno, assi, calce) sia pagabile
for(let k=0;k<4;k++){let done=false;for(let r=8;r<60&&!done;r+=3)for(let dy=-r;dy<=r&&!done;dy+=3)for(let dx=-r;dx<=r&&!done;dx+=3){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;if(Sim.canPlace('store',96+dx,96+dy,0)===''){Sim._t.addBuilding('store',96+dx,96+dy,true,{rot:0});done=true;}}}
hold();run(6); // qualche abitante in più e un po' di operai
ok(Sim.villagers().length>=10,'ci sono abitanti per costruire ('+Sim.villagers().length+')');
const keep=put('keep',70,60,0);ok(!!keep,'Mastio posato (cantiere)');
// pezzi attorno al Mastio: due torri d'angolo, due cortine in fila e la porta, tutti vicino
const kx=keep.x,ky=keep.y;
let lay=null;
search:for(const dy of [-8,-10,-12,-14,-6,12,14])for(let dx=-24;dx<=24;dx+=2){
  const L=[['cornertower',dx,dy,0],['curtain',dx+4,dy+1,0],['curtain',dx+10,dy+1,0],['castlegate',dx+16,dy+1,0],['cornertower',dx+22,dy,0]];
  if(L.every(([t,x,y,r])=>Sim.canPlace(t,kx+x,ky+y,r)===''))lay=L;
  if(lay)break search;
}
ok(!!lay,'trovato un posto per la fila di pezzi');
const res=lay.map(([t,x,y,r])=>Sim.place(t,kx+x,ky+y,r));
ok(res.every(r=>r.ok),'posati torre, due cortine, porta e seconda torre ('+res.map(r=>r.ok?'ok':r.msg).join(' | ')+')');
const g=res[3];
const pieces=[keep,...res.map(r=>r.b)].filter(Boolean);
let days=0;while(days<40&&pieces.some(b=>b.state!=='done')){run(1);days++;}
console.log('   giorni di costruzione:',days,'— stati:',pieces.map(b=>b.type+':'+b.state+(b.state==='done'?'':'('+Math.round(b.prog*100)+'%)')).join(' '));
ok(pieces.every(b=>b.state==='done'),'tutti i pezzi sono stati costruiti dagli operai');
const gate=g.b;
ok(gate.lane.every(i=>Sim._t.occAt(i)===0),'la corsia della porta è rimasta libera');
console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
