// v206: il castello a moduli. Mastio + cortine + torri d'angolo + porta: la cinta è chiusa solo con tutti i pezzi FINITI e la porta; la corsia della porta resta libera.
const Sim=require('../src/sim.js');const S=Sim.S,N=Sim.N;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}else console.log('  ok:',m);};
Math.random=mulberry(9);
Sim.init(7,'lake');
S.stock.wood=2000;S.stock.stone=2000;S.stock.planks=200;S.stock.lime=200;
const B=Sim._t.addBuilding;
// disegno: cinta di 32×32 celle. Torri 4×4 agli angoli, 4 cortine per lato (6×2), nel lato sud la terza è una porta. Mastio 10×10 dentro, ingresso a sud.
const W=32,K=4;
function plan(X,Y){
  const L=[];
  L.push(['keep',X+11,Y+8,0]);
  for(const [tx,ty] of [[0,0],[W-4,0],[0,W-4],[W-4,W-4]])L.push(['cornertower',X+tx,Y+ty,0]);
  for(let k=0;k<K;k++){
    L.push(['curtain',X+4+6*k,Y+1,0]);                                   // nord
    L.push([k===2?'castlegate':'curtain',X+4+6*k,Y+W-3,0]);             // sud (porta al posto del terzo tratto)
    L.push(['curtain',X+1,Y+4+6*k,1]);                                   // ovest
    L.push(['curtain',X+W-3,Y+4+6*k,1]);                                 // est
  }
  return L;
}
function build(X,Y,skip){
  const made=[];
  for(const [t,x,y,r] of plan(X,Y)){
    if(skip&&skip(t,x,y)){continue;}
    const m=Sim.canPlace(t,x,y,r);
    if(m){for(const b of made)Sim.removeBuilding(b.id,true);return {err:t+' '+x+','+y+': '+m};}
    made.push(B(t,x,y,true,{rot:r}));
  }
  return {made};
}
// cerca un'area libera: i primi tentativi attorno al centro
let X0=-1,Y0=-1,res=null;
outer:for(let d=20;d<=70;d+=2)for(const [dx,dy] of [[d,0],[-d,0],[0,d],[0,-d],[d,d],[-d,-d],[d,-d],[-d,d]]){
  const X=Sim.CT*Sim.SC+dx-16,Y=Sim.CT*Sim.SC+dy-16;if(X<2||Y<2||X+W>N-2||Y+W>N-2)continue;
  const r=build(X,Y,(t,x,y)=>t==='castlegate'); // senza la porta
  if(r.made){X0=X;Y0=Y;res=r;break outer;}
}
ok(res&&res.made,'trovata un\'area libera e posati tutti i pezzi tranne la porta ('+(res?res.made&&res.made.length:'?')+' pezzi, origine '+X0+','+Y0+')');
if(!res||!res.made){console.log(fail+' FALLITI');process.exit(1);}
Sim.castleScan();
ok(!S.castle.closed&&S.castle.leak,'senza la porta (un tratto mancante) la cinta è aperta');
ok(S.castle.walls===K*4-1&&S.castle.towers===4&&S.castle.gates===0,'conteggio pezzi: '+S.castle.walls+' cortine, '+S.castle.towers+' torri, '+S.castle.gates+' porte');
// il tratto mancante non si può riempire con una cortina: chiuderebbe fuori il mastio (la porta si)
const gx=X0+4+6*2,gy=Y0+W-3;
const mc=Sim.canPlace('curtain',gx,gy,0);
ok(/Mastio/.test(mc),'una cortina nel varco chiuderebbe fuori il Mastio: «'+mc+'»');
ok(Sim.canPlace('castlegate',gx,gy,0)==='','la porta, con la corsia libera, si può posare nel varco');
// cantiere: la porta non ancora finita non chiude la cinta
const gs=B('castlegate',gx,gy,false,{rot:0});
Sim.castleScan();ok(!S.castle.closed,'la porta in cantiere non chiude la cinta');
const lane=Sim.gateLane(gx,gy,0);
ok(lane.length===4&&lane.every(i=>Sim._t.occAt(i)===0),'la corsia della porta (4 celle) resta libera da occupazione');
ok(Sim._t.occAt(gy*N+gx)===gs.id&&Sim._t.occAt((gy+1)*N+gx+5)===gs.id,'le torri della porta occupano le celle laterali');
// porta finita: cinta chiusa
const dv0=Sim.raidPower().dv;
gs.state='done';Sim.castleScan();
ok(S.castle.closed&&!S.castle.leak,'con la porta finita la cinta è chiusa');
ok(S.castle.area>400&&S.castle.area<700,'area racchiusa plausibile: '+S.castle.area+' celle');
ok(S.castle.gates===1,'una porta');
const kp=[...Sim.buildings().values()].find(b=>b.type==='keep');
ok(S.castle.keep===kp.id,'il castello riconosce il suo Mastio');
ok(Math.abs(Sim.raidPower().dv-dv0-Sim.castleDef())<1e-9||Sim.raidPower().dv===1,'la difesa contro le razzie sale di castleDef() ('+dv0.toFixed(2)+' → '+Sim.raidPower().dv.toFixed(2)+')');
ok(Sim.refugeAt(kp.cell),'il mastio è un rifugio per i cittadini vicini');
ok(Sim.castleAt(kp.cell),'il mastio è dentro la cinta');
// salvataggio: la corsia resta libera e il castello si riconosce da solo
const saved=JSON.parse(JSON.stringify(Sim.exportState()));
Sim.init(3,'lake');Sim.importState(saved);
ok(Sim.S.castle&&Sim.S.castle.closed,'dopo il caricamento lo stato del castello è quello salvato');
Sim.step(0.2);
ok(Sim.S.castle.closed&&Sim.S.castle.area>400,'dopo il caricamento il castello viene ricalcolato: chiuso');
const gb=[...Sim.buildings().values()].find(b=>b.type==='castlegate');
ok(gb&&gb.lane&&gb.lane.every(i=>Sim._t.occAt(i)===0),'la corsia della porta salvata è ancora libera');
// demolire una cortina riapre la cinta
const cu=[...Sim.buildings().values()].find(b=>b.type==='curtain');
Sim.removeBuilding(cu.id);Sim.castleScan();
ok(!Sim.S.castle.closed,'demolita una cortina la cinta torna aperta');
// castello senza mastio: nessun effetto
for(const b of [...Sim.buildings().values()])if(b.type==='keep')Sim.removeBuilding(b.id,true);
Sim.castleScan();ok(!Sim.S.castle.closed&&Sim.S.castle.keep===null,'senza Mastio non c\'è castello');
console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
