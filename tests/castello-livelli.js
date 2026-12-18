// v207: percorso a gomito delle mura, livelli del Mastio, gioia dentro/vicino alle mura, festa del castello nel cortile.
const Sim=require('../src/sim.js');const S=Sim.S,N=Sim.N;
const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('FALLITO:',m);}else console.log('  ok:',m);};
Math.random=mulberry(9);
Sim.init(7,'lake');S.stock.wood=2000;S.stock.stone=2000;S.stock.planks=200;S.stock.lime=200;
const B=Sim._t.addBuilding,BT=Sim.BT;
const dims=p=>{const t=BT[p.t];return (p.r&1)?[t.h,t.w]:[t.w,t.h];};
const cells=p=>{const [w,h]=dims(p),o=new Set();for(let y=p.y;y<p.y+h;y++)for(let x=p.x;x<p.x+w;x++)o.add(x+','+y);return o;};
const touch=(a,b)=>{const A=cells(a),Bc=cells(b);for(const c of A){const [x,y]=c.split(',').map(Number);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(Bc.has((x+dx)+','+(y+dy)))return true;}return false;};
// 1) percorso a gomito: 4 direzioni, ogni pezzo a filo del successivo, torre al gomito, nessuna sovrapposizione
for(const [a,b] of [[[20,20],[60,50]],[[60,50],[20,20]],[[20,50],[45,20]],[[45,20],[20,50]],[[30,30],[40,70]],[[70,30],[30,45]]]){
  const ps=Sim.wallPath(a[0],a[1],b[0],b[1],0),ti=ps.findIndex(p=>p.t==='cornertower');
  let good=ti>0&&ti<ps.length-1,reason='';
  for(let i=0;i+1<ps.length&&good;i++)if(!touch(ps[i],ps[i+1])){good=false;reason='pezzi '+i+'-'+(i+1)+' non si toccano';}
  const all=new Set();for(const p of ps)for(const c of cells(p)){if(all.has(c))good=false;all.add(c);}
  ok(good,'gomito '+a+'→'+b+': '+ps.length+' pezzi, torre al posto '+ti+', pezzi a filo e senza sovrapposizioni'+(reason?' ('+reason+')':''));
}
ok(Sim.wallPath(10,10,40,10,0).every(p=>p.t==='curtain'&&p.r===0)&&Sim.wallPath(10,10,10,40,0).every(p=>p.r===1),'su un asse solo: file di cortine dritte (senza torre)');
ok(Sim.wallPath(10,10,12,12,1).length===1&&Sim.wallPath(10,10,12,12,1)[0].r===1,'vicino: un solo pezzo con la rotazione scelta');
// 2) cinta chiusa (come in castello.js)
const W=32,K=4;
function plan(X,Y){const L=[['keep',X+11,Y+8,0]];
  for(const [tx,ty] of [[0,0],[W-4,0],[0,W-4],[W-4,W-4]])L.push(['cornertower',X+tx,Y+ty,0]);
  for(let k=0;k<K;k++){L.push(['curtain',X+4+6*k,Y+1,0]);L.push([k===2?'castlegate':'curtain',X+4+6*k,Y+W-3,0]);L.push(['curtain',X+1,Y+4+6*k,1]);L.push(['curtain',X+W-3,Y+4+6*k,1]);}return L;}
let X0=-1,Y0=-1,made=null;
outer:for(let d=20;d<=70;d+=2)for(const [dx,dy] of [[d,0],[-d,0],[0,d],[0,-d],[d,d],[-d,-d],[d,-d],[-d,d]]){
  const X=Sim.CT*Sim.SC+dx-16,Y=Sim.CT*Sim.SC+dy-16;if(X<2||Y<2||X+W>N-2||Y+W>N-2)continue;
  const L=plan(X,Y);if(!L.every(([t,x,y,r])=>t==='castlegate'||!Sim.canPlace(t,x,y,r)))continue;
  X0=X;Y0=Y;made=L.map(([t,x,y,r])=>B(t,x,y,true,{rot:r}));break outer;}
ok(!!made,'cinta di 32×32 costruita ('+X0+','+Y0+')');
if(!made){console.log('IMPOSSIBILE');process.exit(1);}
const keep=made[0];
// una casa dentro le mura, una a ridosso fuori, una lontana
const spot=(x0,y0,r0)=>{for(let r=0;r<=r0;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;if(Sim.canPlace('house',x0+dx,y0+dy,0)==='')return [x0+dx,y0+dy];}return null;};
const pin=spot(X0+8,Y0+22,6),pnear=spot(X0+W+3,Y0+10,6),pfar=spot(Sim.CT*Sim.SC-60>2?Sim.CT*Sim.SC-60:Sim.CT*Sim.SC+60,Sim.CT*Sim.SC-60>2?Sim.CT*Sim.SC-60:Sim.CT*Sim.SC+60,10);
ok(pin&&pnear&&pfar,'trovati posti per tre case (dentro, a ridosso, lontana)');
const mkH=p=>B('house',p[0],p[1],true,{w:3,h:3,hx:p[0],hy:p[1],hw:3,hh:2,gcells:[(p[1]+2)*N+p[0]+1],gfull:true,shape:'rect',diag:null,door:(p[1]+2)*N+p[0]+1,crop:'dens',side:'none',pure:false,variant:0});
const hin=mkH(pin),hnear=mkH(pnear),hfar=mkH(pfar);
const gx=X0+4+6*2,gy=Y0+W-3,gate=made.find(b=>b.type==='castlegate');
Sim.castleScan();
ok(S.castle.closed&&S.castle.lv===1,'cinta chiusa, castello di livello 1 ('+Sim.CASTLE_LV[1].name+')');
ok(Sim.castleAt(hin.cell)&&hin.cj>=Sim.CASTLE_LV[1].inJ&&hin.cj<=Sim.CASTLE_LV[1].inJ+Sim.CASTLE_LV[1].nearJ,'casa dentro le mura: gioia +'+hin.cj+' (almeno +'+Sim.CASTLE_LV[1].inJ+', +'+Sim.CASTLE_LV[1].nearJ+' se anche a ridosso delle mura)');
ok(!Sim.castleAt(hnear.cell)&&hnear.cj===Sim.CASTLE_LV[1].nearJ,'casa a ridosso fuori dalle mura: gioia +'+hnear.cj+' (livello 1 = +'+Sim.CASTLE_LV[1].nearJ+')');
ok(hfar.cj===0,'casa lontana: nessun bonus');
// la gioia entra nel calcolo (house joy)
const joy=h=>Sim.houseJoy?Sim.houseJoy(h):null;
// 3) cinta più vasta del livello: non chiusa
const cap0=Sim.CASTLE_LV[1].cap;Sim.CASTLE_LV[1].cap=300;Sim.castleScan();
ok(!S.castle.closed&&S.castle.big&&S.castle.area>300,'cinta più vasta del livello (300 < '+S.castle.area+'): non è chiusa e dice «troppo vasta»');
ok(hin.cj===0,'senza cinta chiusa niente gioia dalle mura');
Sim.CASTLE_LV[1].cap=cap0;Sim.castleScan();ok(S.castle.closed,'ripristinato il limite: di nuovo chiusa');
// 4) ampliamento del Mastio
S.stock.wood=0;S.stock.stone=0;S.stock.planks=0;
let r=Sim.upgradeKeep(keep.id);ok(!r.ok&&/Non basta/.test(r.msg),'ampliare senza materiali: «'+r.msg.slice(0,60)+'…»');
S.stock.wood=500;S.stock.stone=500;S.stock.planks=100;S.coins=0;
r=Sim.upgradeKeep(keep.id);ok(!r.ok,'ampliare senza denari non si può');
S.coins=1000;S.story=true;S.rank=5;
r=Sim.upgradeKeep(keep.id);ok(!r.ok&&/titolo/.test(r.msg),'in partita a storia serve il titolo: «'+r.msg.slice(0,70)+'…»');
S.rank=6;const st0=S.stock.stone,c0=S.coins;
r=Sim.upgradeKeep(keep.id);ok(r.ok&&Sim.keepLv(keep)===2,'ampliato al livello 2 ('+Sim.CASTLE_LV[2].name+')');
ok(S.stock.stone===st0-Sim.CASTLE_LV[2].cost.stone&&S.coins===c0-Sim.CASTLE_LV[2].cost.coins,'pagati pietra e denari');
Sim.castleScan();
ok(S.castle.lv===2&&hin.cj>=Sim.CASTLE_LV[2].inJ&&hnear.cj===Sim.CASTLE_LV[2].nearJ,'livello 2: gioia dentro +'+hin.cj+' e vicino +'+hnear.cj);
ok(Math.abs(Sim.castleDef()-Sim.CASTLE_LV[2].def)<1e-9,'difesa del livello 2: +'+Math.round(Sim.castleDef()*100)+'%');
S.rank=6;r=Sim.upgradeKeep(keep.id);ok(!r.ok&&/titolo/.test(r.msg),'il livello 3 aspetta il titolo di Capitale');
S.rank=7;r=Sim.upgradeKeep(keep.id);ok(r.ok&&Sim.keepLv(keep)===3,'ampliato al livello 3');
r=Sim.upgradeKeep(keep.id);ok(!r.ok&&/già/.test(r.msg),'oltre il livello 3 no');
S.story=false;
// 5) cortile: posti liberi dentro le mura e festa del castello
const cs=Sim.courtSpot(keep);ok(cs>=0&&Sim.castleAt(cs),'il cortile ha posti liberi dentro la cinta');
r=Sim.callFest(keep.id);ok(!r.ok&&/abitanti/.test(r.msg),'senza abitanti a sufficienza niente festa');Sim.FEST.minPop=0;
r=Sim.callFest(keep.id);ok(r.ok&&keep.fest.st==='prep','si può indire la festa del castello dal Mastio: '+JSON.stringify(r).slice(0,160));
r=Sim.callFest(keep.id);ok(!r.ok,'non si indice due volte');
keep.fest={st:'on',seq:99,t0:S.t,due:S.t,have:{wood:8,food:16},ext:0,q:1,att:0};Sim._t.festSync();
const fj=Sim._t.festJoy(hin);ok(fj>Sim.FEST.joy,'festa del castello: gioia '+fj+' alle case vicine (più della festa di piazza, '+Sim.FEST.joy+')');
ok(Sim._t.festJoy(hfar)===0||cellFar(hfar),'una casa oltre il raggio ('+Sim.CASTLE_LV[3].festR+' celle) non festeggia');
function cellFar(h){return Math.hypot(h.cell%N-keep.cell%N,((h.cell/N)|0)-((keep.cell/N)|0))<=Sim.CASTLE_LV[3].festR;}
keep.fest={st:''};Sim._t.festSync();
// con la cinta aperta la festa non si indice
Sim.removeBuilding(made.find(b=>b.type==='curtain').id);Sim.castleScan();
r=Sim.callFest(keep.id);ok(!r.ok&&/cinta/.test(r.msg),'con la cinta aperta non si fa festa nel cortile: «'+r.msg+'»');
console.log(fail?`${fail} FALLITI su ${n}`:`OK: ${n} controlli`);process.exit(fail?1:0);
