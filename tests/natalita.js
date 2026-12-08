// v205.1: la natalità è limitata da posti in casa, età fertile e numero di figli
const Sim=require('../src/sim.js');const S=Sim.S;Sim.init(7,'lake');
Sim.paintDistrict(70,70,110,100,1);Sim.paintDistrict(60,110,95,130,2);Sim.paintDistrict(100,110,120,125,3);Sim.paintDistrict(40,60,56,75,4);
function tryP(t,x,y){for(let r=0;r<4;r++){const q=Sim.place(t,x,y,r);if(q.ok)return q.b;}return null;}
function run(sec){for(let i=0;i<sec*20;i++)Sim.step(0.05);}
S.stock.wood=400;S.stock.stone=300;
for(const [t,x,y] of [['wood',60,40],['quarry',130,60],['well',88,96],['school',100,110],['infirmary',74,110],['church',84,84]]){let b=null;for(let dx=0;dx<30&&!b;dx+=3)for(let dy=0;dy<30&&!b;dy+=3)b=tryP(t,x+dx,y+dy);}
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL',m);}else console.log('ok  ',m);};
let maxKids=0,maxOver=0;
for(let i=0;i<8;i++){run(Sim.YEARL/8);
 for(const b of Sim.buildings().values())if(b.type==='house'&&b.state==='done'){const vs=b.members.map(id=>Sim.villagers().find(v=>v.id===id)).filter(Boolean);const k=vs.filter(v=>v.child).length;maxKids=Math.max(maxKids,k);}}
const st=Sim.stats();
console.log('pop',st.pop,'bambini',st.children,'nascite',st.births,'figli max per casa',maxKids);
ok(maxKids<=Sim.BIRTH_KIDS+2,'mai più di '+(Sim.BIRTH_KIDS+2)+' figli in una casa (nascite+arrivi)');
ok(st.children/Math.max(1,st.pop)<0.42,'i bambini sono meno del 42% della popolazione ('+Math.round(100*st.children/Math.max(1,st.pop))+'%)');
ok(st.births>0,'nascono comunque dei bambini');
process.exit(fail?1:0);
