// Strumento: disegna in ASCII la sagoma (fronte x-y e pianta x-z) dei modelli 3D di render.js, senza WebGL.
// Uso: node scripts/sagome.js [tipo ...]   (senza argomenti: elenco riassuntivo di tutti i tipi)
const mkp=()=>new Proxy(function(){},{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k==='then')return undefined;return mkp();},apply:()=>mkp(),construct:()=>mkp(),set:()=>true});
class V3{constructor(){this.x=0;this.y=0;this.z=0;}set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}copy(o){this.x=o.x;this.y=o.y;this.z=o.z;return this;}setScalar(s){this.x=this.y=this.z=s;}}
class Obj{constructor(){this.position=new V3();this.rotation=new V3();this.scale=new V3().set(1,1,1);this.children=[];this.material=null;}add(...c){for(const x of c)this.children.push(x);return this;}remove(){}traverse(f){f(this);for(const c of this.children)c.traverse&&c.traverse(f);}}
const geo=(kind)=>function(...a){this.kind=kind;this.a=a;return new Proxy(this,{get:(t,k)=>k in t?t[k]:(()=>t)});};
const T=new Proxy({},{get:(t,k)=>{
  if(k==='Group'||k==='Object3D')return Obj;
  if(k==='Mesh')return class extends Obj{constructor(g,m){super();this.geometry=g;this.material=m;}};
  if(k==='BoxGeometry')return geo('box');if(k==='CylinderGeometry')return geo('cyl');if(k==='ConeGeometry')return geo('cone');if(k==='SphereGeometry')return geo('sph');
  if(k==='Vector3')return V3;
  if(k==='Box3')return class{constructor(){this.min=new V3();this.max=new V3();}setFromObject(o){const out=[];boxes(o,0,0,0,out);let a=[1e9,1e9,1e9],c=[-1e9,-1e9,-1e9];for(const q of out){a=[Math.min(a[0],q.x-q.w/2),Math.min(a[1],q.y-q.h/2),Math.min(a[2],q.z-q.d/2)];c=[Math.max(c[0],q.x+q.w/2),Math.max(c[1],q.y+q.h/2),Math.max(c[2],q.z+q.d/2)];}this.min.set(...a);this.max.set(...c);return this;}};
  return mkp();}});
global.THREE=T;
const els={};const el=id=>els[id]||(els[id]={id,hidden:false,style:{},classList:{toggle(){},add(){},remove(){}},dataset:{s:'1'},appendChild(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],getContext:()=>mkp(),setAttribute(){},getAttribute(){return null}});
global.document={getElementById:el,createElement:()=>el('x'+Math.random()),querySelectorAll:()=>[el('b1')]};
global.window={innerWidth:900,devicePixelRatio:1,matchMedia:()=>({matches:false})};global.matchMedia=()=>({matches:false});
global.document.body={classList:{contains(){return false},add(){},remove(){},toggle(){}}};
global.addEventListener=()=>{};global.requestAnimationFrame=()=>{};global.ResizeObserver=class{observe(){}};
global.performance=require('perf_hooks').performance;
process.on('uncaughtException',e=>{console.log('ERRORE',e.message);process.exit(1)});
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/../dist/all.js','utf8').replace('requestAnimationFrame(frame);\n})();','global.__BUILD=BUILD;global.__MAT=MAT;global.__SIGN=withSign;\n})();')+';global.Sim=Sim;');
// estensioni di ogni pezzo (approssimate, senza rotazioni tranne il tetto a falde)
function boxes(o,ox,oy,oz,out){
  const px=ox+o.position.x,py=oy+o.position.y,pz=oz+o.position.z;
  if(o.geometry&&o.geometry.kind){const g=o.geometry,a=g.a,s=o.scale;let w,h,d;
    if(g.kind==='box'){[w,h,d]=a;if(Math.abs(o.rotation.z)>0.05){const c=Math.cos(o.rotation.z),sn=Math.sin(o.rotation.z);const W=Math.abs(w*c)+Math.abs(h*sn),H=Math.abs(w*sn)+Math.abs(h*c);w=W;h=H;}}
    else if(g.kind==='cyl'){const r=Math.max(a[0],a[1]);w=d=2*r;h=a[2];if(Math.abs(o.rotation.z)>0.7||Math.abs(o.rotation.x)>0.7){[h,w]=[w,h];if(Math.abs(o.rotation.z)>0.7)d=h<w?d:d;}}
    else if(g.kind==='cone'){w=d=2*a[0];h=a[1];}
    else{w=h=d=2*a[0];}
    out.push({x:px,y:py,z:pz,w:w*(s.x||1),h:h*(s.y||1),d:d*(s.z||1),m:o.material});}
  for(const c of o.children)boxes(c,px,py,pz,out);
}
const fake=t=>({id:1,type:t,cell:0,x:10,y:10,w:Sim.BT[t]?Sim.BT[t].w:6,h:Sim.BT[t]?Sim.BT[t].h:6,rot:0,state:'done',workers:[],work:null,goods:{},level:1,flags:{},dens:0,hx:10,hy:10,hw:3,hh:3,gcells:[]});
function shape(t){const b=fake(t);const g=__SIGN(__BUILD[t](b),b);const out=[];boxes(g,0,0,0,out);return out;}
function ascii(out,ax,ay,sc){ // ax,ay: 'x'|'y'|'z'
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;const R=[];
  for(const q of out){const cx=q[ax],cy=ay==='y'?q.y:q[ay];const wx=ax==='x'?q.w:q.d,wy=ay==='y'?q.h:q.d;R.push([cx-wx/2,cx+wx/2,cy-wy/2,cy+wy/2]);}
  for(const r of R){x0=Math.min(x0,r[0]);x1=Math.max(x1,r[1]);y0=Math.min(y0,r[2]);y1=Math.max(y1,r[3]);}
  const cols=Math.min(70,Math.ceil((x1-x0)/sc)+1),rows=Math.min(32,Math.ceil((y1-y0)/(sc*2))+1);
  const grid=Array.from({length:rows},()=>Array(cols).fill(' '));
  for(const r of R)for(let j=Math.floor((r[2]-y0)/(sc*2));j<=Math.ceil((r[3]-y0)/(sc*2))-1||j===Math.floor((r[2]-y0)/(sc*2));j++)for(let i=Math.floor((r[0]-x0)/sc);i<=Math.max(Math.floor((r[0]-x0)/sc),Math.ceil((r[1]-x0)/sc)-1);i++)if(grid[j]&&i<cols)grid[j][i]='#';
  return {lines:grid.reverse().map(l=>l.join('').replace(/\s+$/,'')),w:x1-x0,h:y1-y0};
}
if(require.main===module){
  const args=process.argv.slice(2);const types=args.length?args:Object.keys(__BUILD).filter(k=>k!=='house');
  for(const t of types){let out;try{out=shape(t);}catch(e){console.log(t,'ERRORE',e.message);continue;}
    if(!out.length){console.log(t,'(vuoto)');continue;}
    if(args.length){const f=ascii(out,'x','y',0.2),p=ascii(out,'x','z',0.2);console.log('== '+t+' — '+out.length+' pezzi, largo '+f.w.toFixed(1)+' alto '+f.h.toFixed(1)+' (fronte; sotto la pianta)');console.log(f.lines.join('\n'));console.log('-- pianta');console.log(p.lines.join('\n'));}
    else{let w=0,h=0;const xs=out.map(q=>q.x),ys=out.map(q=>q.y+q.h/2);console.log(t.padEnd(14),String(out.length).padStart(3),'pezzi  alto',Math.max(...ys).toFixed(1));}
  }
}
module.exports={shape,ascii};
