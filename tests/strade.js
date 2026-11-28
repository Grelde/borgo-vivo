// v102: le strade selciate sono un progetto dell'albero (ramo «Legno, pietra e ferro», dopo il Muratore) e ogni cella costa pietra.
// Deterministico: Math.random è sostituito da un generatore a seme fisso.
const Sim=require('../src/sim.js');const S=Sim.S,G=Sim.grids,N=Sim.N;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}};
const story=seed=>{Math.random=mulberry(seed*7919+13);Sim.init(seed,'lake',undefined,{story:true});S.stock.wood=400;S.stock.stone=400;};
const roads=()=>{let r=0;for(let i=0;i<N*N;i++)r+=G.road[i];return r;};
// una riga di celle libere (niente alberi, rocce, acqua, edifici) da usare come tracciato di prova
const freeRow=len=>{for(let y=4;y<N-4;y++)for(let x=4;x<N-len-4;x++){let good=true;for(let k=0;k<len&&good;k++){const i=y*N+x+k;if(G.occ[i]||G.tree[i]||G.rock[i]||G.ore[i]||G.road[i]||G.field[i]||G.water[i]||G.sap[i])good=false;}if(good)return {x,y};}return null;};

console.log('1) il progetto sta nell\'albero');
const p=Sim.PROJ.find(q=>q.id==='road');
ok(p&&p.br==='legno'&&p.rank===2&&p.req&&p.req[0]==='mason','«road» è nel ramo Legno, titolo Villaggio, dopo il Muratore');
ok(p&&p.cost.stone>0,'il progetto costa anche pietra');
ok(Sim.PROJ_NAMES.road==='Strade selciate','si chiama «Strade selciate»');
ok(Sim.ROAD_STONE>0,'ogni cella di strada costa pietra ('+Sim.ROAD_STONE+')');

console.log('2) in modalità storia senza il progetto non si traccia nessuna strada');
story(31);const spot=freeRow(12);ok(!!spot,'trovata una riga libera');
ok(!Sim.owns('road'),'all\'inizio le strade non sono tue');
const st0=S.stock.stone;let r=Sim.paintRoad(spot.x,spot.y);
ok(typeof r==='string'&&r!=='ok'&&r!=='skip'&&/progetto/.test(r),'il rifiuto spiega che è un progetto: '+r);
ok(roads()===0&&S.stock.stone===st0,'nessuna strada e nessuna pietra spesa');

console.log('3) comprato il progetto, ogni cella consuma pietra');
S.rank=2;r=Sim.buyProject('road');ok(!r.ok&&r.need&&r.need[0]==='mason','prima serve il Muratore: '+r.msg);
Sim.buyProject('mason');
S.stock.stone=100;r=Sim.buyProject('road');ok(r.ok&&Sim.owns('road')&&S.stock.stone===100-p.cost.stone,'acquisto: paga '+p.cost.stone+' pietra');
const s1=S.stock.stone;r=Sim.paintRoad(spot.x,spot.y);
ok(r==='ok'&&G.road[spot.y*N+spot.x]===1&&S.stock.stone===s1-Sim.ROAD_STONE,'una cella: strada posata e pietra scalata');
r=Sim.paintRoad(spot.x,spot.y);ok(r==='skip'&&S.stock.stone===s1-Sim.ROAD_STONE,'su una cella già strada non si paga di nuovo');
const sAlb=S.stock.stone;let laid=0;for(let k=1;k<10;k++)if(Sim.paintRoad(spot.x+k,spot.y)==='ok')laid++;
ok(laid===9&&S.stock.stone===sAlb-9*Sim.ROAD_STONE,'nove celle: nove cellette di pietra ('+laid+')');
{ // cella occupata: nessun costo
  const i=(spot.y+1)*N+spot.x;const s2=S.stock.stone;G.occ[i]=1;r=Sim.paintRoad(spot.x,spot.y+1);G.occ[i]=0;
  ok(r==='skip'&&S.stock.stone===s2&&!G.road[i],'su una cella occupata non si posa nulla e non si paga');
}

console.log('4) senza pietra la strada si ferma');
{
  const row=freeRow(14);S.stock.stone=3*Sim.ROAD_STONE;const r0=roads();let res=[];
  for(let k=0;k<6;k++)res.push(Sim.paintRoad(row.x+k,row.y));
  ok(res.slice(0,3).every(x=>x==='ok'),'finché c\'è pietra si posa');
  ok(res.slice(3).every(x=>typeof x==='string'&&/pietra/.test(x)),'poi: «Non basta la pietra»: '+res[3]);
  ok(roads()===r0+3&&S.stock.stone===0,'esattamente tre celle e pietra a zero ('+(roads()-r0)+', '+S.stock.stone+')');
}

console.log('5) la pietra già destinata ai cantieri non si può spendere in strade');
{
  const row=freeRow(14);S.stock.wood=400;
  const b=Sim._t.addBuilding('mason',row.x,row.y,false,{rot:0}); // cantiere aperto: vuole la sua pietra (16 per il muratore)
  const need=Sim.BT.mason.cost.stone;
  ok(b&&b.state==='site'&&need>0,'cantiere aperto che impegna '+need+' pietra');
  const row2=freeRow(14);
  S.stock.stone=need;let r5=Sim.paintRoad(row2.x,row2.y);
  ok(typeof r5==='string'&&/pietra/.test(r5)&&S.stock.stone===need&&!G.road[row2.y*N+row2.x],'con tutta la pietra impegnata dal cantiere la strada è rifiutata: '+r5);
  S.stock.stone=need+Sim.ROAD_STONE;r5=Sim.paintRoad(row2.x,row2.y);
  ok(r5==='ok'&&S.stock.stone===need,'con una cella di pietra libera in più si posa, e il cantiere conserva la sua');
  r5=Sim.paintRoad(row2.x+1,row2.y);ok(typeof r5==='string'&&r5!=='ok'&&r5!=='skip','la cella dopo è di nuovo rifiutata');
}

console.log('6) fuori dalla modalità storia le strade restano disponibili (costano comunque pietra)');
Math.random=mulberry(9);Sim.init(9,'lake');S.stock.stone=50;
{
  const row=freeRow(6);const s3=S.stock.stone;let ok6=0;for(let k=0;k<5;k++)if(Sim.paintRoad(row.x+k,row.y)==='ok')ok6++;
  ok(Sim.owns('road')&&ok6===5&&S.stock.stone===s3-5*Sim.ROAD_STONE,'owns(road) vero e 5 celle pagate');
}

console.log('7) salvataggio: il progetto delle strade viaggia con la partita');
story(33);S.rank=2;S.stock.stone=400;S.stock.wood=400;Sim.buyProject('mason');Sim.buyProject('road');
{
  const st=JSON.parse(JSON.stringify(Sim.exportState()));Math.random=mulberry(99);Sim.init(33,'lake',undefined,{story:true});
  ok(!Sim.owns('road'),'prima del caricamento non le hai');
  Sim.importState(st);ok(Sim.owns('road'),'dopo il caricamento le strade restano tue');
}

console.log(fail?`FALLITI ${fail} su ${n}`:`OK: ${n} controlli`);
process.exit(fail?1:0);
