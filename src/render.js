(function(){
'use strict';
const {N,CS,W,BT,PATH,S,SC}=Sim;
const NOGATE={house:1,stall:1,flowers:1,statue:1,swing:1,washhouse:1,games:1,carousel:1,plaza:1,well:1,cemetery:1};
const {tree,rock,ore,water,sap,road,dist,occ,wear,plev,field,door,attr,aq,aqK}=Sim.grids;const fert=Sim.env.fert; // v76: la fertilità 0-100 è quella dell'ambiente (v69)
let attrOn=false,capNow=80,capStoneNow=80;
let cenOn=false,cenSel='',cenIdx=0,cenSig='',cenBld=[];   // v197: vista «Censimento degli edifici»
// v63: mappa del suolo (tasto L): 0 spenta, 1 fertilità, 2 giacimenti, 3 falde. Si accende da sola con gli strumenti che c'entrano (zone, guardaboschi, cava, miniera, pozzo, rabdomante)
let ovMode=0;
const OV_CTX={d1:1,d2:1,d4:1,d5:1,forester:1,quarry:2,mine:2,well:3,dowse:3};
const COARSE=!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches);
// v201: grafica leggera (opzioni) e rilevamento delle ricariche inattese del browser (su iPad Safari ricarica la pagina quando finisce la memoria)
let LITE=false,CRASHED=false,crashN=0;
try{LITE=localStorage.getItem('bv_lite')==='1';if(sessionStorage.getItem('bv_run')==='1'){CRASHED=true;crashN=(+localStorage.getItem('bv_crash')||0)+1;localStorage.setItem('bv_crash',String(crashN));localStorage.setItem('bv_crashT',sessionStorage.getItem('bv_runT')||'');if(crashN>=2&&!LITE){LITE=true;localStorage.setItem('bv_lite','1');}}sessionStorage.setItem('bv_run','1');}catch(e){}
addEventListener('pagehide',()=>{try{sessionStorage.removeItem('bv_run');}catch(e){}});
setInterval(()=>{try{sessionStorage.setItem('bv_runT',String(Math.round(performance.now()/1000)));}catch(e){}},5000);
if(COARSE)document.body.classList.add('touch');
const $=id=>document.getElementById(id);
const cv=$('cv');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:cv,antialias:!LITE&&(window.devicePixelRatio||1)<2});}
catch(e){const d=document.createElement('div');d.id='nogl';d.className='panel';d.textContent='Il tuo browser non supporta WebGL: il gioco 3D non può partire.';$('app').appendChild(d);return;}
let PR=LITE?1:Math.min(window.devicePixelRatio||1,COARSE?1.5:2);
renderer.setPixelRatio(PR);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
// v200 (lag): la camera d'ombra è fissa, quindi la mappa delle ombre si ridisegna solo ogni SH_EVERY frame invece che a ogni frame (ogni mesh con ombra costava due passaggi)
renderer.shadowMap.autoUpdate=false;let shN=0,SH_EVERY=LITE?6:3;
// v200 (lag): risoluzione adattiva. Se il frame resta lento (media oltre 30 ms per 90 frame) scende il pixel ratio a gradini di 0,25 fino a 1; poi le ombre si aggiornano più di rado. Non risale mai (niente oscillazioni)
let perfEma=16,perfSlow=0;
const SKY=0xbcd0de;
const scene=new THREE.Scene();scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,170,420);
const camera=new THREE.PerspectiveCamera(46,1,1,800);
const hemi=new THREE.HemisphereLight(0xdfeaff,0x6f5d3d,0.85);scene.add(hemi);
const NIGHT=new THREE.Color(0x1a2338),DAYC=new THREE.Color(SKY),skyC=new THREE.Color();
const sun=new THREE.DirectionalLight(0xfff1d2,0.85);sun.position.set(-50,90,35);sun.castShadow=true;
sun.shadow.mapSize.set(LITE?512:COARSE?1024:2048,LITE?512:COARSE?1024:2048);const sc=sun.shadow.camera;sc.left=-82;sc.right=82;sc.top=82;sc.bottom=-82;sc.near=10;sc.far=260;sun.shadow.bias=-0.0006;scene.add(sun);

// ---------- neve ----------
const SNOWN=700,snowP=new Float32Array(SNOWN*3);
for(let i=0;i<SNOWN;i++){snowP[i*3]=(Math.random()-.5)*130;snowP[i*3+1]=Math.random()*55;snowP[i*3+2]=(Math.random()-.5)*130;}
const snowG=new THREE.BufferGeometry();snowG.setAttribute('position',new THREE.BufferAttribute(snowP,3));
const snow=new THREE.Points(snowG,new THREE.PointsMaterial({color:0xffffff,size:.45,transparent:true,opacity:.9}));snow.frustumCulled=false;snow.visible=false;scene.add(snow);
// ---------- terreno ----------
const TEX=LITE?1024:N>200?(COARSE?2048:3072):2048,PX=TEX/N,TK2=TEX/1024;   // v77: mappa 128×128 tile: texture più grande (8 px a cella)
const base=document.createElement('canvas');base.width=base.height=TEX;
(function(){
  const g=base.getContext('2d');g.fillStyle='#6f8f45';g.fillRect(0,0,TEX,TEX);
  let s=12345;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  for(let k=0;k<2400;k++){g.fillStyle=r()<.5?`rgba(150,176,84,${.05+r()*.07})`:`rgba(52,84,38,${.05+r()*.08})`;g.beginPath();g.arc(r()*TEX,r()*TEX,(14+r()*46)*TK2,0,7);g.fill();}
  for(let k=0;k<14000;k++){g.fillStyle=r()<.5?'rgba(190,210,120,.25)':'rgba(40,70,30,.25)';g.fillRect(r()*TEX,r()*TEX,2*TK2,3*TK2);}
})();
const gc=document.createElement('canvas');gc.width=gc.height=TEX;const g=gc.getContext('2d');
// strato di lavoro per i sentieri: ogni livello si disegna opaco qui e poi si sovrappone al terreno con la sua trasparenza, così gli incroci non si scuriscono
const plc=document.createElement('canvas');plc.width=plc.height=TEX;const pg=plc.getContext('2d');
const gtex=new THREE.CanvasTexture(gc);gtex.anisotropy=8;
const ground=new THREE.Mesh(new THREE.PlaneGeometry(W,W),new THREE.MeshLambertMaterial({map:gtex}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const outer=new THREE.Mesh(new THREE.PlaneGeometry(900,900),new THREE.MeshLambertMaterial({color:0x56743a}));
outer.rotation.x=-Math.PI/2;outer.position.y=-0.04;scene.add(outer);
let groundDirty=true,lastGround=0;
const SKYS=[0xbcd0de,0xa9cde8,0xd2c4a8,0xcfd8e0],OUTS=[0x56743a,0x66833a,0x7d6a35,0xdfe7ec];
const DFILL=[null,'rgba(222,176,70,0.20)','rgba(150,196,70,0.22)','rgba(214,106,58,0.24)','rgba(40,120,70,0.28)','rgba(236,232,214,0.34)','rgba(176,98,74,0.30)'];
const DLINE=[null,'rgba(240,200,100,0.95)','rgba(170,220,90,0.95)','rgba(238,130,80,0.95)','rgba(90,190,120,0.95)','rgba(246,244,230,0.98)','rgba(214,128,98,0.98)'];
// livelli dei sentieri: 1-3 il terreno si scolorisce verso il giallino, 4 è il sentiero vero (terra battuta)
const PLC=[null,'rgb(176,192,100)','rgb(196,188,92)','rgb(208,178,96)','rgb(122,92,56)'],PLA=[0,0.40,0.58,0.76,0.9],PLW=[0,0.55,0.65,0.75,0.82];
let zonesOn=true;
let advKey=''; // v189: ultima area per cui è stata calcolata la stima della zona agricola
// v36.1: al posto delle bandiere, icone esplicative sempre rivolte alla camera (arco e freccia = caccia, pesce = pesca)
function zoneIconTex(kind){
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  x.fillStyle=kind===1?'#e0701c':'#2f86d6';x.strokeStyle='#fff';x.lineWidth=5;
  x.beginPath();x.arc(64,64,58,0,7);x.fill();x.stroke();
  x.fillStyle='#fff';x.lineCap='round';x.lineJoin='round';
  if(kind===1){
    x.lineWidth=7;x.beginPath();x.arc(46,64,38,-1.15,1.15);x.stroke();
    x.lineWidth=3;x.beginPath();x.moveTo(46+38*Math.cos(-1.15),64+38*Math.sin(-1.15));x.lineTo(46+38*Math.cos(1.15),64+38*Math.sin(1.15));x.stroke();
    x.lineWidth=6;x.beginPath();x.moveTo(30,64);x.lineTo(104,64);x.stroke();
    x.beginPath();x.moveTo(108,64);x.lineTo(92,53);x.lineTo(92,75);x.closePath();x.fill();
    x.beginPath();x.moveTo(30,64);x.lineTo(21,55);x.moveTo(30,64);x.lineTo(21,73);x.lineWidth=4;x.stroke();
  }else{
    x.beginPath();x.ellipse(60,64,34,20,0,0,7);x.fill();
    x.beginPath();x.moveTo(90,64);x.lineTo(112,46);x.lineTo(112,82);x.closePath();x.fill();
    x.fillStyle='#2f86d6';x.beginPath();x.arc(44,58,4.5,0,7);x.fill();
  }
  const t=new THREE.CanvasTexture(c);return t;
}
const zoneTex=[null,zoneIconTex(1),zoneIconTex(2)];
const zoneIcons=new THREE.Group();scene.add(zoneIcons);
const zonePool=[];
function zoneIcon(i,kind,wx,wz){
  let sp=zonePool[i];
  if(!sp){sp=new THREE.Sprite(new THREE.SpriteMaterial({map:zoneTex[1],transparent:true,depthWrite:false}));sp.scale.set(2.6,2.6,1);sp.frustumCulled=false;zonePool[i]=sp;zoneIcons.add(sp);}
  sp.material.map=zoneTex[kind];sp.position.set(wx,2.2,wz);sp.visible=true;
}
function hideZoneIcons(from){for(let i=from;i<zonePool.length;i++)zonePool[i].visible=false;}
// v202: contorni morbidi. Si prende il bordo delle celle che passano la prova, lo si concatena in anelli, si irregolarizza un poco ogni vertice
// (rumore deterministico dal seme) e si arrotondano gli angoli (Chaikin): zone, sponde e impronte non hanno più i bordi a blocchetti.
// La simulazione resta a celle: il disegno si scosta dal bordo vero di meno di mezza cella.
function softLoops(test,amp,iters){
  amp=amp===undefined?.16:amp;iters=iters===undefined?2:iters;
  if(LITE)iters=Math.min(iters,1);   // grafica leggera: metà dei punti, il contorno resta morbido
  const W1=N+1,out=new Map();
  const add=(x0,y0,x1,y1)=>{const k=y0*W1+x0;let l=out.get(k);if(!l){l=[];out.set(k,l);}l.push(y1*W1+x1);};
  for(let i=0;i<N*N;i++){
    if(!test(i))continue;const x=i%N,y=(i/N)|0;
    // senso orario sullo schermo: l'interno sta a destra del percorso (i buchi vengono col senso opposto)
    if(y===0||!test(i-N))add(x,y,x+1,y);
    if(x===N-1||!test(i+1))add(x+1,y,x+1,y+1);
    if(y===N-1||!test(i+N))add(x+1,y+1,x,y+1);
    if(x===0||!test(i-1))add(x,y+1,x,y);
  }
  const loops=[];
  for(const [s,l0] of out){
    while(l0.length){
      const pts=[];let cur=s,guard=0;
      do{
        const l=out.get(cur);if(!l||!l.length)break;
        const x=cur%W1,y=(cur/W1)|0;
        pts.push([x+(Sim.hash(cur,7)-.5)*2*amp,y+(Sim.hash(cur,8)-.5)*2*amp]);
        cur=l.pop();
      }while(cur!==s&&++guard<400000);
      if(pts.length<3)continue;
      let P=pts;
      for(let it=0;it<iters;it++){
        const Q=[];
        for(let k=0;k<P.length;k++){const a=P[k],b=P[(k+1)%P.length];
          Q.push([.75*a[0]+.25*b[0],.75*a[1]+.25*b[1]],[.25*a[0]+.75*b[0],.25*a[1]+.75*b[1]]);}
        P=Q;
      }
      loops.push(P);
    }
  }
  return loops;
}
function traceLoops(c,loops){
  c.beginPath();
  for(const L of loops){c.moveTo(L[0][0]*PX,L[0][1]*PX);for(let k=1;k<L.length;k++)c.lineTo(L[k][0]*PX,L[k][1]*PX);c.closePath();}
}
function drawZones(){
  const noisy=[];for(const b of Sim.buildings().values())if(b.type==='wood'||b.type==='quarry'||b.type==='mine')noisy.push(b);
  let n=0;const kd=new Uint8Array(N*N);
  for(let i=0;i<N*N;i++){
    const x=i%N,y=(i/N)|0;
    let kind=0;
    if(tree[i]){
      let c=0;for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const nx=x+dx,ny=y+dy;if(nx>=0&&ny>=0&&nx<N&&ny<N&&tree[ny*N+nx])c++;}
      if(c>=5){let q=true;for(const nb of noisy)if(Math.hypot(nb.x-x,nb.y-y)<=36){q=false;break;}if(q)kind=1;}
    }else if(!S.frozen&&!water[i]&&!occ[i]){
      outer:for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const nx=x+dx,ny=y+dy;if(nx>=0&&ny>=0&&nx<N&&ny<N&&water[ny*N+nx]===1){kind=2;break outer;}}
    }
    if(!kind)continue;
    kd[i]=kind;   // v202: il colore si stende dopo, a contorno morbido
    if(n<400&&((kind===1&&x%12===1&&y%12===1)||(kind===2&&(x*3+y*5)%15===0))){
      zoneIcon(n,kind,Sim.cx2w(x)+(kind===1?.5:0),Sim.cy2w(y)+(kind===1?.5:0));n++;
    }
  }
  hideZoneIcons(n);
  for(let k=1;k<=2;k++){
    const lp=softLoops(i=>kd[i]===k,.2,2);if(!lp.length)continue;
    g.fillStyle=k===1?'rgba(224,112,28,0.34)':'rgba(60,150,230,0.42)';traceLoops(g,lp);g.fill();
  }
}
// strisce che seguono le celle collegate: cerchio per cella e segmento verso i vicini
const NB=[[1,0],[0,1],[1,1],[-1,1]];
function stripOn(c,test,w,style){
  c.lineCap='round';c.lineJoin='round';
  c.strokeStyle=style;c.fillStyle=style;c.lineWidth=w;
  for(let i=0;i<N*N;i++){
    if(!test(i))continue;const x=i%N,y=(i/N)|0,cx=(x+.5)*PX,cy=(y+.5)*PX;
    c.beginPath();c.arc(cx,cy,w/2,0,7);c.fill();
    for(const [dx,dy] of NB){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=N||ny>=N)continue;if(!test(ny*N+nx))continue;
      c.beginPath();c.moveTo(cx,cy);c.lineTo((nx+.5)*PX,(ny+.5)*PX);c.stroke();}
  }
}
// sentieri morbidi: le celle consecutive si ammorbidiscono (media coi vicini) e ogni cella disegna una curva da metà del tratto precedente a metà del successivo, con tangente continua; incroci e capi restano segmenti
const N8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
function curveOn(c,test,w,style){
  const m=new Uint8Array(N*N);let any=false;
  for(let i=0;i<N*N;i++)if(test(i)){m[i]=1;any=true;}
  if(!any)return;
  const nb=new Map(),px=new Float32Array(N*N),py=new Float32Array(N*N);
  for(let i=0;i<N*N;i++){
    if(!m[i])continue;const x=i%N,y=(i/N)|0,l=[];
    for(const [dx,dy] of N8){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=N||ny>=N||!m[ny*N+nx])continue;
      // la diagonale è inutile se i due lati ortogonali sono già collegati
      if(dx&&dy&&m[y*N+nx]&&m[ny*N+x])continue;
      l.push(ny*N+nx);}
    nb.set(i,l);px[i]=(x+.5)*PX;py[i]=(y+.5)*PX;
  }
  // due passate di rilassamento sulle celle con due vicini (i capi e gli incroci restano fermi)
  for(let k=0;k<2;k++){
    const qx=px.slice(),qy=py.slice();
    for(const [i,l] of nb)if(l.length===2){qx[i]=.5*px[i]+.25*(px[l[0]]+px[l[1]]);qy[i]=.5*py[i]+.25*(py[l[0]]+py[l[1]]);}
    px.set(qx);py.set(qy);
  }
  c.lineCap='round';c.lineJoin='round';c.strokeStyle=style;c.fillStyle=style;c.lineWidth=w;
  const seen=new Set();
  for(const [i,l] of nb){
    const cx=px[i],cy=py[i];
    if(l.length===0){c.beginPath();c.arc(cx,cy,w/2,0,7);c.fill();continue;}
    if(l.length===2){
      const a=l[0],b=l[1];
      c.beginPath();c.moveTo((cx+px[a])/2,(cy+py[a])/2);c.quadraticCurveTo(cx,cy,(cx+px[b])/2,(cy+py[b])/2);c.stroke();
    }else{
      c.beginPath();for(const a of l){c.moveTo(cx,cy);c.lineTo((cx+px[a])/2,(cy+py[a])/2);}c.stroke();
      c.beginPath();c.arc(cx,cy,w/2,0,7);c.fill();
    }
  }
}
// v63: mappa del suolo. Le falde si vedono solo dove sono state scoperte (aqK): il resto resta nascosto.
const OV_FERT=['rgba(168,112,64,.46)','rgba(206,190,86,.34)','rgba(120,196,76,.36)','rgba(24,150,64,.58)'];
function ovEff(){return ovMode||OV_CTX[tool]||0;}
// v197: censimento. Colori per categoria del menu di costruzione (le case e il resto hanno il loro).
const CEN_COL={home:'#e8d9a8',tools:'#b9c4cf',zone:'#d6ad4e',prod:'#8fbf6a',shop:'#d9a05b',serv:'#6fb0d6',sacred:'#d8cdf0',deco:'#e49ac0',fun:'#f0c05a',def:'#c9694f',other:'#a9a9a0'};
const cenCat=t=>t==='house'?'home':CATOF[t]||'other';
function cenRect(b){return b.type==='house'?[b.hx,b.hy,b.hw||3,b.hh||3]:[b.x,b.y,b.w,b.h];}
// a terra: velo scuro, impronta colorata di ogni edificio (tratteggiata se è un cantiere); col tipo scelto gli altri sbiadiscono e lui prende un contorno oro
function drawCensusGround(){
  g.fillStyle='rgba(18,14,8,.38)';g.fillRect(0,0,TEX,TEX);
  const B=Sim.buildings();
  for(let pass=0;pass<2;pass++)for(const b of B.values()){
    if(!BT[b.type])continue;const hot=!!cenSel&&b.type===cenSel;if(hot!==(pass===1))continue;
    const [x,y,w,h]=cenRect(b);if(x===undefined||x!==x)continue;
    const px=x*PX,py=y*PX,pw=w*PX,ph=h*PX,site=b.state!=='done';
    g.globalAlpha=cenSel?(hot?.95:.28):.7;g.fillStyle=CEN_COL[cenCat(b.type)];g.fillRect(px,py,pw,ph);g.globalAlpha=1;
    g.strokeStyle=hot?'#ffd23f':'rgba(20,14,8,.8)';g.lineWidth=hot?4:2;g.setLineDash(site?[8,6]:[]);g.strokeRect(px,py,pw,ph);g.setLineDash([]);
  }
}
// v202.1: livelli informativi senza quadratini. Il valore di ogni cella diventa un pixel di una piccola immagine N×N (colore e trasparenza), si sfuma con un filtro 3×3
// (sul colore premoltiplicato, così i colori vicini si fondono) e si ingrandisce con interpolazione: niente gradini né fughe tra le celle. fn(i) dà [r,g,b,a 0-1] o null.
let smallCv=null;
function smoothLayer(fn,blur){
  if(!smallCv){smallCv=document.createElement('canvas');smallCv.width=smallCv.height=N;}
  const sc=smallCv.getContext('2d'),img=sc.createImageData(N,N),n=N*N;
  let P=new Float32Array(n*4),any=false;
  for(let i=0;i<n;i++){const c=fn(i);if(!c)continue;const a=c[3];P[i*4]=c[0]*a;P[i*4+1]=c[1]*a;P[i*4+2]=c[2]*a;P[i*4+3]=a;any=true;}
  if(!any)return;
  for(let it=0;it<(blur===undefined?1:blur);it++){
    const Q=new Float32Array(n*4);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const o=(y*N+x)*4;let w=0;
      for(let dy=-1;dy<=1;dy++){const yy=y+dy;if(yy<0||yy>=N)continue;
        for(let dx=-1;dx<=1;dx++){const xx=x+dx;if(xx<0||xx>=N)continue;
          const k=(dy?1:2)*(dx?1:2),q=(yy*N+xx)*4;w+=k;
          Q[o]+=P[q]*k;Q[o+1]+=P[q+1]*k;Q[o+2]+=P[q+2]*k;Q[o+3]+=P[q+3]*k;}}
      Q[o]/=w;Q[o+1]/=w;Q[o+2]/=w;Q[o+3]/=w;
    }
    P=Q;
  }
  const d=img.data;
  for(let i=0;i<n;i++){const a=P[i*4+3];if(a<.002)continue;d[i*4]=P[i*4]/a;d[i*4+1]=P[i*4+1]/a;d[i*4+2]=P[i*4+2]/a;d[i*4+3]=Math.min(255,a*255);}
  sc.putImageData(img,0,0);
  g.imageSmoothingEnabled=true;try{g.imageSmoothingQuality='high';}catch(e){}
  g.drawImage(smallCv,0,0,TEX,TEX);
}
const OV_FERT_C=[[168,112,64,.46],[206,190,86,.34],[120,196,76,.36],[24,150,64,.58]];
function drawSoilOverlay(m){
  if(!m)return;
  g.fillStyle='rgba(18,14,8,.14)';g.fillRect(0,0,TEX,TEX);
  if(m===1){smoothLayer(i=>water[i]?null:OV_FERT_C[fert[i]<25?0:fert[i]<45?1:fert[i]<Sim.env.FERT_HIGH?2:3],2);}   // v202.1: campo morbido, non più quadratini
  else if(m===3){const A=[66,148,242,.46];smoothLayer(i=>aqK[i]&&!water[i]?A:null,2);}
  else if(m===2){
    for(let i=0;i<N*N;i++){const r=rock[i],o=ore[i];if(!r&&!o)continue;
      g.fillStyle=r?(r<=6?'rgba(176,176,170,.85)':r>=13?'rgba(255,214,66,.96)':'rgba(238,238,228,.92)'):(o<=6?'rgba(150,104,72,.88)':o>=13?'rgba(255,52,44,.96)':'rgba(226,116,50,.92)');
      g.beginPath();g.arc(((i%N)+.5)*PX,(((i/N)|0)+.5)*PX,PX*(r||o>=13?1.15:1),0,7);g.fill();}
  }
}
function ovLegend(){
  const el=$('ovLeg'),m=ovEff(),sw=c=>`<i class="sw" style="background:${c}"></i>`;
  el.hidden=!m;if(!m)return;
  el.innerHTML=m===1?`<b>Fertilità del suolo</b> (giardini, campi, boschi)<br>${sw('#a87040')}arida ×0,6-0,8 ${sw('#cebe56')}povera ×0,8-0,95<br>${sw('#78c44c')}buona ×0,95-1,15 ${sw('#189640')}ottima ×1,15-1,4<br>Stessa fertilità del layer 🗺️.`
   :m===2?`<b>Giacimenti</b> (quantità per cella)<br>${sw('#eeeee4')}roccia ${sw('#e27432')}ferro: normale<br>${sw('#b0b0aa')}${sw('#966848')}povero ${sw('#ffd642')}${sw('#ff342c')}ricco (dura di più)`
   :`<b>Falde acquifere</b><br>${sw('#4294f2')}falda scoperta: qui si scava il pozzo<br>Le altre falde si trovano con il Rabdomante (B).`;
}
// qualità del suolo in parole: f è il moltiplicatore medio (0,6 arido … 1,4 fertile)
const soilTxt=f=>`${f>=1.16?'ottimo':f>=0.96?'buono':f>=0.8?'povero':'arido'} (${f>=1?'+':''}${Math.round((f-1)*100)}% di resa)`;
function setOv(n){ovMode=n;$('ovBtn').classList.toggle('on',ovMode>0);ovLegend();groundDirty=true;}
function toggleOv(){setOv((ovMode+1)%4);}
function drawGround(){
  if(!zonesOn)hideZoneIcons(0);
  g.drawImage(base,0,0);
  const SN=S.season;
  if(SN===3){g.fillStyle='rgba(238,245,251,0.66)';g.fillRect(0,0,TEX,TEX);}
  else if(SN===2){g.fillStyle='rgba(196,120,40,0.22)';g.fillRect(0,0,TEX,TEX);}
  else if(SN===1){g.fillStyle='rgba(214,196,64,0.12)';g.fillRect(0,0,TEX,TEX);}
  else{g.fillStyle='rgba(120,220,120,0.10)';g.fillRect(0,0,TEX,TEX);}
  // v202: sponde morbide. Prima tutta l'acqua nel colore del lago, poi il guado e il mare sopra, con lo stesso contorno (stesso rumore sui vertici: niente fessure)
  {const wl=softLoops(i=>water[i]>0,.2,2);
   if(wl.length){g.fillStyle=S.frozen?'rgb(190,218,234)':'rgb(52,96,128)';traceLoops(g,wl);g.fill();}
   for(const wv of [2,3]){const l2=softLoops(i=>water[i]===wv,.2,2);if(!l2.length)continue;
     g.fillStyle=wv===3?'rgb(34,78,122)':'rgba(120,150,150,0.95)';traceLoops(g,l2);g.fill();}}   // v77: il mare (3) è più scuro e non gela
  for(let i=0;i<N*N;i++){const w=water[i];if(!w)continue;const x0=(i%N)*PX,y0=((i/N)|0)*PX;
    if(w===1&&S.frozen&&Sim.hash(i,43)<.12){g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=2;g.beginPath();g.moveTo(x0+2,y0+Sim.hash(i,44)*PX);g.lineTo(x0+PX*3,y0+Sim.hash(i,45)*PX);g.stroke();}
    else if(w===1&&!S.frozen&&Sim.hash(i,41)<.07){g.fillStyle='rgba(170,210,230,.35)';g.fillRect(x0+3,y0+PX*0.4,PX*2.2,3);}
    if(w===2&&Sim.hash(i,46)<.25){g.fillStyle='rgba(160,140,100,.8)';g.fillRect(x0+1,y0+2,PX*1.6,PX*.7);}}
  // v202: zone a contorno morbido (prima blocchetti e bordo a scaletta)
  {const hasD=[];for(let i=0;i<N*N;i++)if(dist[i]>=1&&dist[i]<=6)hasD[dist[i]]=true;
   for(let t=1;t<=6;t++){
    if(!hasD[t])continue;const lp=softLoops(i=>dist[i]===t,.22,2);if(!lp.length)continue;
    g.fillStyle=DFILL[t];traceLoops(g,lp);g.fill();
    g.strokeStyle=DLINE[t];g.lineWidth=3;g.setLineDash([12,9]);g.stroke();g.setLineDash([]);
   }}
  // v202.1: terra dei campi con contorno morbido; i solchi (strisce di coltura) si accorciano ai bordi esterni
  {const fk0=new Uint8Array(N*N),bB=Sim.buildings();
   for(let i=0;i<N*N;i++){if(!field[i])continue;const fb=bB.get(field[i]),k=fb&&(fb.type==='farm'?Sim.fieldCrop(fb,i):fb.crop);fk0[i]=k==='fallow'?2:1;}
   for(let k=1;k<=2;k++){const lp=softLoops(i=>fk0[i]===k,.18,2);if(!lp.length)continue;g.fillStyle=k===2?'rgba(118,112,60,0.92)':'rgba(122,88,48,0.92)';traceLoops(g,lp);g.fill();}}
  for(let i=0;i<N*N;i++){
    if(!field[i])continue;let x0=(i%N)*PX,y0=((i/N)|0)*PX,wS=PX+.5;
    const fb=Sim.buildings().get(field[i]),fk=fb&&(fb.type==='farm'?Sim.fieldCrop(fb,i):fb.crop);
    if((i%N)===0||!field[i-1]){x0+=PX*.25;wS-=PX*.25;}if((i%N)===N-1||!field[i+1])wS-=PX*.25;
    g.fillStyle=fk==='fallow'?'rgba(104,150,64,.6)':((i/N|0)%2)?'rgba(84,60,32,.55)':fk==='flax'?'rgba(110,140,196,.55)':fk==='hemp'?'rgba(96,150,70,.55)':fk==='dye'?'rgba(150,70,110,.55)':fk==='vine'?'rgba(110,60,120,.55)':'rgba(206,178,86,.4)';g.fillRect(x0,y0+PX*.2,wS,PX*.35);
  }
  if(zonesOn)drawZones();
  g.fillStyle='rgba(88,66,40,0.5)';
  // v45.1: il terreno dei giardini segue il contorno (diagonale dove il bordo era a scaletta); le altre celle occupate restano quadrate
  const gard=new Set(),hv=[];for(const b of Sim.buildings().values())if(b.type==='house'&&b.gcells&&!b.dens){hv.push(b);for(const c of b.gcells)gard.add(c);for(const c of (b.ext||[]))gard.add(c);}
  {const ol0=softLoops(i=>occ[i]&&!gard.has(i),.12,1);if(ol0.length){traceLoops(g,ol0);g.fill();}}   // v202: impronta morbida sotto gli edifici
  for(const b of hv){const ol=Sim.lotOutline(b);g.beginPath();
    for(const loop of ol.loops){g.moveTo(loop[0].x0*PX,loop[0].y0*PX);for(const e of loop)g.lineTo(e.x1*PX,e.y1*PX);g.closePath();}
    g.fill();}
  // sentieri a quattro livelli: dal terreno appena calpestato (livello 1) al sentiero di terra battuta (livello 4); i livelli bassi si disegnano per primi e più larghi sotto quelli alti
  const lc=[0,0,0,0,0];
  for(let i=0;i<N*N;i++){const L=plev[i];if(L>0&&!road[i]&&!occ[i])lc[L]++;}
  for(let L=1;L<=4;L++){
    if(!lc[L]&&!lc.slice(L).some(n=>n>0))continue;
    pg.clearRect(0,0,TEX,TEX);
    curveOn(pg,i=>plev[i]>=L&&!road[i]&&!occ[i],PX*PLW[L],PLC[L]);
    g.globalAlpha=PLA[L];g.drawImage(plc,0,0);g.globalAlpha=1;
  }
  g.lineCap='round';g.lineJoin='round';
  // strade tracciate dal giocatore: tre quarti di tile
  // v202: le strade seguono curve morbide (come i sentieri) con un orlo più scuro, non più spezzate sui centri delle celle
  curveOn(g,i=>road[i]===1,PX*1.5,'rgb(116,105,88)');
  curveOn(g,i=>road[i]===1,PX*1.15,'rgb(141,128,108)');
  for(let i=0;i<N*N;i++){
    if(!road[i])continue;const x0=(i%N)*PX,y0=((i/N)|0)*PX;
    for(let k=0;k<2;k++){g.fillStyle=Sim.hash(i,k+10)<.5?'rgba(180,168,146,.8)':'rgba(96,86,70,.7)';g.fillRect(x0+Sim.hash(i,k+20)*PX*.8,y0+Sim.hash(i,k+30)*PX*.8,2,2);}
  }
  g.fillStyle='rgba(150,118,76,.8)';
  for(let i=0;i<N*N;i++)if(door[i]&&!road[i]){g.beginPath();g.arc((i%N+.5)*PX,((i/N|0)+.5)*PX,PX*0.55,0,7);g.fill();}
  if(attrOn)smoothLayer(i=>{const a=attr[i];if(Math.abs(a)<0.2)return null;return a>0?[70,190,90,Math.min(.5,a*.09)]:[225,70,50,Math.min(.55,-a*.1)];},2);   // v202.1: morbido
  if(cenOn)drawCensusGround();
  {const pr=Sim.grids.prot;g.fillStyle='rgba(40,160,100,0.26)';const pl=softLoops(i=>pr[i]&&!water[i],.2,2);if(pl.length){traceLoops(g,pl);g.fill();}}   // v85: bosco protetto (velo verde); v202: contorno morbido
  drawSoilOverlay(ovEff());
  g.strokeStyle='rgba(60,45,25,.55)';g.lineWidth=10;g.strokeRect(0,0,TEX,TEX);
  gtex.needsUpdate=true;
}

// ---------- alberi e rocce ----------
const dummy=new THREE.Object3D();
const rn=(i,k)=>Sim.hash(i*7+k,k*13+5);
const trunkGeo=new THREE.CylinderGeometry(.12,.2,.9,6);trunkGeo.translate(0,.45,0);
const crownGeo=new THREE.ConeGeometry(.78,2.0,7);crownGeo.translate(0,1.75,0);
const MAXI=N*N;
const trunks=new THREE.InstancedMesh(trunkGeo,new THREE.MeshLambertMaterial({color:0x5b3d22}),MAXI);
const crowns=new THREE.InstancedMesh(crownGeo,new THREE.MeshLambertMaterial({color:0xffffff}),MAXI);
trunks.castShadow=crowns.castShadow=true;scene.add(trunks);scene.add(crowns);
trunks.frustumCulled=crowns.frustumCulled=false;
const rocksM=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.85,0),new THREE.MeshLambertMaterial({color:0xffffff}),MAXI);
rocksM.castShadow=true;rocksM.receiveShadow=true;scene.add(rocksM);
rocksM.frustumCulled=false;
const oresM=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.8,0),new THREE.MeshLambertMaterial({color:0xffffff}),MAXI);
oresM.castShadow=true;scene.add(oresM);
oresM.frustumCulled=false;
const sapM=new THREE.InstancedMesh(new THREE.ConeGeometry(.28,.8,5),new THREE.MeshLambertMaterial({color:0x7bb04a}),MAXI);sapM.count=0;scene.add(sapM);
sapM.frustumCulled=false;
// v85: sottobosco (cespugli) e bacche sotto gli alberi: un cespuglio per ogni albero che ha il sottobosco (Sim.under), con i frutti in estate e in autunno
const MAXB=Math.ceil(N*N*0.4),MAXBER=Math.ceil(N*N*0.6);
const bushM=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.42,0),new THREE.MeshLambertMaterial({color:0xffffff}),MAXB);bushM.count=0;scene.add(bushM);bushM.frustumCulled=false;
const berM=new THREE.InstancedMesh(new THREE.SphereGeometry(.11,5,4),new THREE.MeshLambertMaterial({color:0xffffff}),MAXBER);berM.count=0;scene.add(berM);berM.frustumCulled=false;
const col=new THREE.Color();
let sapsDirty=true;
// v98: setColorAt crea il buffer dei colori lungo `count`: con count=0 il buffer era vuoto e le istanze restavano nere. Si crea a piena capienza, poi si azzera il conteggio.
bushM.count=MAXB;berM.count=MAXBER;bushM.setColorAt(0,col.set(0x3f7a3a));berM.setColorAt(0,col.set(0xb02020));bushM.count=0;berM.count=0;
crowns.setColorAt(0,col.set(0x4f8a3a));rocksM.setColorAt(0,col.set(0x9a9a92));oresM.setColorAt(0,col.set(0x6a4a3a));
function rebuildSaps(){let n=0;
  for(let i=0;i<N*N;i++){if(!sap[i])continue;
    dummy.position.set(Sim.cx2w(i%N)+(rn(i,2)-.5)*.6,.4,Sim.cy2w((i/N)|0)+(rn(i,3)-.5)*.6);dummy.rotation.set(0,rn(i,4)*6,0);const sc=.7+rn(i,5)*.4;dummy.scale.set(sc,sc,sc);dummy.updateMatrix();sapM.setMatrixAt(n++,dummy.matrix);}
  sapM.count=n;sapM.instanceMatrix.needsUpdate=true;sapsDirty=false;}
// v96: il bottino dei briganti caduti sulla via del ritorno resta a terra (sacco, legna, sassi, monete) finché il popolo non lo riporta al magazzino
const spoilsG=new THREE.Group();scene.add(spoilsG);let spoilsKey='';
const SP_MAT={sack:new THREE.MeshLambertMaterial({color:0x8a6a3c}),gold:new THREE.MeshLambertMaterial({color:0xd8b030}),food:new THREE.MeshLambertMaterial({color:0xc9a15a})};
function syncSpoils(){
  const L=Sim.S.raid.spoils||[],key=L.map(p=>p.id+':'+Object.keys(p.res).map(k=>k+p.res[k]).join(',')).join('|');
  if(key===spoilsKey)return;spoilsKey=key;
  while(spoilsG.children.length)spoilsG.remove(spoilsG.children[0]);
  for(const p of L){
    const g=new THREE.Group();g.position.set(Sim.cx2w(p.cell%N),0.05,Sim.cy2w((p.cell/N)|0));
    const sk=new THREE.Mesh(new THREE.SphereGeometry(.32,7,6),SP_MAT.sack);sk.scale.set(1,.8,1);sk.position.set(0,.26,0);g.add(sk);
    if(p.res.wood>0)for(let i=0;i<2;i++){const l=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,.8,6),MAT.log);l.rotation.z=Math.PI/2;l.position.set(.1,.1+i*.14,.45);g.add(l);}
    if(p.res.stone>0){const r=new THREE.Mesh(new THREE.DodecahedronGeometry(.2,0),MAT.stoneD);r.position.set(-.5,.18,.15);g.add(r);}
    if(Object.keys(p.res).some(k=>k!=='wood'&&k!=='stone'&&k!=='coins'&&p.res[k]>0)){const f=new THREE.Mesh(new THREE.BoxGeometry(.4,.2,.3),SP_MAT.food);f.position.set(-.35,.1,-.4);g.add(f);}
    if(p.res.coins>0){const c=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.1,10),SP_MAT.gold);c.position.set(.4,.06,-.35);g.add(c);}
    spoilsG.add(g);
  }
}
let treesDirty=true,rocksDirty=true;
function rebuildTrees(){
  let n=0,nb=0,ne=0;const SNB=S.season;
  for(let i=0;i<N*N;i++){
    if(!tree[i])continue;
    if(Sim.under(i)&&nb<MAXB){ // v83: sottobosco ai piedi dell'albero
      const bx=Sim.cx2w(i%N)+(rn(i,12)-.5)*1.1+.35,bz=Sim.cy2w((i/N)|0)+(rn(i,13)-.5)*1.1+.35,bs=.7+rn(i,14)*.5;
      dummy.position.set(bx,.2*bs,bz);dummy.rotation.set(0,rn(i,15)*6.28,0);dummy.scale.set(bs*1.2,bs*.8,bs*1.2);dummy.updateMatrix();bushM.setMatrixAt(nb,dummy.matrix);
      if(SNB===3)col.setHSL(0.09,0.12,0.42+rn(i,16)*0.08);else if(SNB===2)col.setHSL(0.08+rn(i,16)*0.08,0.5,0.3);else col.setHSL(0.28+rn(i,16)*0.05,0.5,0.24+rn(i,17)*0.08);
      bushM.setColorAt(nb,col);nb++;
      if(Sim.berryRipeAt(i))for(let k=0;k<2&&ne<MAXBER;k++){
        dummy.position.set(bx+(rn(i,20+k)-.5)*.5,.28*bs+rn(i,22+k)*.12,bz+(rn(i,24+k)-.5)*.5);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();berM.setMatrixAt(ne,dummy.matrix);
        if(rn(i,26)<.6)col.setHSL(0.99,0.75,0.42);else col.setHSL(0.74,0.45,0.3);   // rosse o more (a macchie)
        berM.setColorAt(ne,col);ne++;}
    }
    const sc=0.8+rn(i,1)*0.55;
    dummy.position.set(Sim.cx2w(i%N)+(rn(i,2)-.5)*0.9,0,Sim.cy2w((i/N)|0)+(rn(i,3)-.5)*0.9);
    dummy.rotation.set(0,rn(i,4)*6.28,0);dummy.scale.set(sc,sc*(0.9+rn(i,5)*.35),sc);dummy.updateMatrix();
    trunks.setMatrixAt(n,dummy.matrix);crowns.setMatrixAt(n,dummy.matrix);
    const SN=S.season;
    if(SN===3)col.setHSL(0.45,0.08,0.78+rn(i,8)*0.1);
    else if(SN===2)col.setHSL(0.04+rn(i,6)*0.09,0.65,0.38+rn(i,8)*0.12);
    else if(SN===0)col.setHSL(0.25+rn(i,6)*0.05,0.5,0.32+rn(i,8)*0.1);
    else col.setHSL(0.27+rn(i,6)*0.06,0.38+rn(i,7)*0.12,0.22+rn(i,8)*0.1);
    crowns.setColorAt(n,col);n++;
  }
  bushM.count=nb;bushM.instanceMatrix.needsUpdate=true;if(bushM.instanceColor)bushM.instanceColor.needsUpdate=true;
  berM.count=ne;berM.instanceMatrix.needsUpdate=true;if(berM.instanceColor)berM.instanceColor.needsUpdate=true;
  trunks.count=crowns.count=n;trunks.instanceMatrix.needsUpdate=crowns.instanceMatrix.needsUpdate=true;
  if(crowns.instanceColor)crowns.instanceColor.needsUpdate=true;treesDirty=false;
}
function rebuildRocks(){
  let n=0;
  for(let i=0;i<N*N;i++){
    if(rock[i]<=0)continue;
    const sc=0.45+Math.min(rock[i],18)*0.075;
    dummy.position.set(Sim.cx2w(i%N)+(rn(i,2)-.5)*0.6,sc*0.45,Sim.cy2w((i/N)|0)+(rn(i,3)-.5)*0.6);
    dummy.rotation.set(rn(i,4)*3,rn(i,5)*6.28,rn(i,6)*3);dummy.scale.set(sc*(1+rn(i,7)*.4),sc*0.8,sc*(1+rn(i,8)*.3));dummy.updateMatrix();
    rocksM.setMatrixAt(n,dummy.matrix);col.setHSL(0.1,0.04+rn(i,9)*0.05,0.5+rn(i,10)*0.14);rocksM.setColorAt(n,col);n++;
  }
  rocksM.count=n;rocksM.instanceMatrix.needsUpdate=true;if(rocksM.instanceColor)rocksM.instanceColor.needsUpdate=true;
  let m=0;
  for(let i=0;i<N*N;i++){if(ore[i]<=0)continue;const sc=0.45+Math.min(ore[i],18)*0.06;
    dummy.position.set(Sim.cx2w(i%N)+(rn(i,2)-.5)*.6,sc*.5,Sim.cy2w((i/N)|0)+(rn(i,3)-.5)*.6);dummy.rotation.set(rn(i,4)*2,rn(i,5)*6.28,rn(i,6)*2);dummy.scale.set(sc,sc*.9,sc);dummy.updateMatrix();
    oresM.setMatrixAt(m,dummy.matrix);col.setHSL(0.04+rn(i,9)*.04,0.35,0.3+rn(i,10)*0.1);oresM.setColorAt(m,col);m++;}
  oresM.count=m;oresM.instanceMatrix.needsUpdate=true;if(oresM.instanceColor)oresM.instanceColor.needsUpdate=true;rocksDirty=false;
}

// ---------- edifici ----------
const L=c=>new THREE.MeshLambertMaterial({color:c});
const MAT={plaster:L(0xd9c9a2),wattle:L(0xb99a68),timber:L(0x5b3f26),thatch:L(0xb9924b),tile:L(0xa8492e),slate:L(0x4b5560),stone:L(0xa3a39b),stoneD:L(0x77776f),
  log:L(0x8d5d32),logD:L(0x6a4524),gold:L(0xd6ad4e),door:L(0x35230f),glass:L(0x2c3a46),soil:L(0x5d4128),leaf:L(0x4f8a3a),leaf2:L(0x6ea04a),carrot:L(0xd9822b),
  hen:L(0xf2ede0),henR:L(0xb5472e),hay:L(0xd2b45a),water:L(0x35566e),veg:L(0x6ea04a),egg:L(0xf3ead2),grain:L(0xd6b24e),red:L(0xa8362a),cream:L(0xe8dcb8),blue:L(0x3a5f8a),iron:L(0x55575c),rust:L(0x8a4a2c),fire:L(0xe0732a),flour:L(0xf0ead8),fishM:L(0x9fb7c4),meatM:L(0xb04a3e),fw:L(0xa8793f),wool:L(0xe9e4d4),cloth:L(0xb8434a),sand:L(0xcfc3a2),fount:L(0x5d93b5),flower1:L(0xd94f6a),flower2:L(0xf0c040),flower3:L(0x9a6ad0),horse:L(0x6b4426),sick:L(0x8fb06a),brick:L(0xa4553b),brickD:L(0x86432d)};
function bx(grp,w,h,d,mat,x,y,z,ry){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);if(ry)m.rotation.y=ry;m.castShadow=m.receiveShadow=true;grp.add(m);return m;}
function cone(grp,r,h,seg,mat,x,y,z,ry){const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,seg),mat);m.position.set(x,y,z);m.rotation.y=ry||0;m.castShadow=true;grp.add(m);return m;}
function cyl(grp,rt,rb,h,seg,mat,x,y,z,rx,rz){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat);m.position.set(x,y,z);m.rotation.x=rx||0;m.rotation.z=rz||0;m.castShadow=true;grp.add(m);return m;}
function sph(grp,r,mat,x,y,z,sx,sy,sz){const m=new THREE.Mesh(new THREE.SphereGeometry(r,8,6),mat);m.position.set(x,y,z);m.scale.set(sx||1,sy||1,sz||1);m.castShadow=true;grp.add(m);return m;}
function gable(grp,w,d,rise,mat,y){
  const half=w/2,len=Math.hypot(half,rise)+0.15,ang=Math.atan2(rise,half);
  bx(grp,len,0.14,d+0.3,mat,-half/2,y+rise/2,0).rotation.z=ang;
  bx(grp,len,0.14,d+0.3,mat,half/2,y+rise/2,0).rotation.z=-ang;
}
function footCenter(b){return [(b.x+b.w/2)*CS-W/2,(b.y+b.h/2)*CS-W/2];}
function cellW(c){return [Sim.cx2w(c%N),Sim.cy2w((c/N)|0)];}
function gab(g,w,d,rise,mat,y,x,z,ry){const s2=new THREE.Group();gable(s2,w,d,rise,mat,0);s2.position.set(x||0,y,z||0);s2.rotation.y=ry||0;g.add(s2);return s2;}
function chim(g,x,y,z,hh){hh=hh||.6;bx(g,.22,hh,.22,MAT.stoneD,x,y,z);bx(g,.3,.05,.3,MAT.stone,x,y+hh/2,z);}
// v196: INSEGNE. Ogni mestiere ha una insegna sul davanti con il suo simbolo (pagnotta, botte, incudine, pesce…) e una bandierina del colore del suo ramo dell'albero:
// da lontano si riconosce il tipo di bottega. withSign() la aggiunge al modello senza toccare i modelli esistenti; SIGN_OF dice quale simbolo ha ogni edificio.
const SM={bread:L(0xc98a3c),breadD:L(0x8a5524),barrel:L(0x8a5a2b),hoop:L(0x3b3b3f),fish:L(0x7fa3b8),fishD:L(0x4f7389),cheese:L(0xe8c14a),jar:L(0xc7742f),honey:L(0xe3a21d),
  thread:L(0xb7455f),thread2:L(0x4f7fb3),coin:L(0xe2b93b),mug:L(0xb98a4a),foam:L(0xf3efe3),saw:L(0xb9bcc2),clay:L(0xb4633f),brickR:L(0xb4503a),lime:L(0xe9e6dc),tile:L(0xb8452e),
  book:L(0x7a2f2f),page:L(0xf0e6c8),hide:L(0x9b6a43),fur:L(0x6e4a32),bellM:L(0xb98a3a),glassB:L(0x6fc0d8),glassP:L(0xc47fd0),green:L(0x4f9a56),candle:L(0xf2e6c4),flame:L(0xf6b338),
  ice:L(0xbfe3f0),board:L(0xd8c49a),boardD:L(0x5a3f26),steel:L(0x8c9199),red:L(0xb23a2e),blue:L(0x3e63a6),dark:L(0x2b2b2e),cloth:L(0xc9823b),slab:L(0xa9a9a1)};
const BR_COL={legno:0xc9782b,campi:0x5aa13c,tessile:0x8a4fb0,chiesa:0xf0e0a0,difesa:0xb53a2f,commercio:0xe0b13a,vita:0x3a9ec9};
const FLAGM={};const flagMat=br=>FLAGM[br]||(FLAGM[br]=L(BR_COL[br]||0x999999));
const GLY={
  loaf(g){sph(g,.3,SM.bread,0,0,.1,1.45,.72,.7);for(const x of[-.2,0,.2])bx(g,.05,.22,.04,SM.breadD,x,.1,.4).rotation.z=.5;},
  cake(g){cyl(g,.3,.3,.2,14,SM.bread,0,-.1,.1);cyl(g,.28,.28,.1,14,SM.foam,0,.05,.1);sph(g,.07,SM.red,0,.16,.1);},
  barrel(g){cyl(g,.25,.25,.52,12,SM.barrel,0,0,.1);for(const y of[-.17,.17])cyl(g,.27,.27,.05,12,SM.hoop,0,y,.1);},
  mug(g){cyl(g,.2,.2,.42,12,SM.mug,-.05,-.03,.1);sph(g,.19,SM.foam,-.05,.2,.1,1,.5,1);bx(g,.1,.26,.06,SM.mug,.2,0,.1);},
  anvil(g){bx(g,.5,.14,.3,SM.dark,0,-.2,.1);bx(g,.26,.22,.26,SM.dark,0,-.05,.1);bx(g,.78,.14,.26,SM.steel,0,.1,.1);bx(g,.22,.1,.2,SM.steel,.46,.1,.1);},
  ingot(g){for(let i=0;i<3;i++)bx(g,.5,.14,.28,SM.steel,(i-1)*.04,-.2+i*.15,.1);bx(g,.5,.14,.28,SM.steel,0,.25,.1);},
  boot(g){bx(g,.22,.52,.2,SM.hide,-.1,.04,.1);bx(g,.55,.2,.2,SM.hide,.08,-.2,.1);bx(g,.58,.05,.22,SM.dark,.08,-.31,.1);},
  fish(g){sph(g,.26,SM.fish,-.05,0,.1,1.5,.8,.4);const t=bx(g,.08,.32,.06,SM.fishD,.42,0,.1);t.rotation.z=.6;const t2=bx(g,.08,.32,.06,SM.fishD,.42,0,.1);t2.rotation.z=-.6;sph(g,.04,SM.dark,-.22,.04,.28);},
  cheese(g){cyl(g,.3,.3,.2,16,SM.cheese,0,0,.12,Math.PI/2,0);bx(g,.22,.22,.1,SM.board,.17,-.02,.24);sph(g,.04,SM.honey,-.1,.1,.24);},
  jar(g){cyl(g,.2,.22,.38,12,SM.jar,0,-.04,.1);cyl(g,.22,.22,.07,12,SM.boardD,0,.19,.1);sph(g,.12,SM.honey,0,.08,.32,1,1.2,.3);},
  spool(g){cyl(g,.12,.12,.5,10,SM.thread,0,0,.1);for(const y of[-.26,.26])cyl(g,.26,.26,.06,12,SM.boardD,0,y,.1);cyl(g,.04,.04,.4,6,SM.thread2,.3,-.05,.1,0,.5);},
  cloth(g){bx(g,.62,.5,.05,SM.thread2,0,0,.1);for(const x of[-.2,0,.2])bx(g,.07,.5,.06,SM.cloth,x,0,.12);bx(g,.7,.05,.08,SM.boardD,0,.28,.1);},
  coin(g){cyl(g,.3,.3,.07,16,SM.coin,0,0,.1,Math.PI/2,0);cyl(g,.2,.2,.09,16,SM.mug,0,0,.1,Math.PI/2,0);},
  key(g){cyl(g,.15,.15,.06,10,SM.coin,-.2,0,.1,Math.PI/2,0);bx(g,.5,.07,.06,SM.coin,.08,0,.1);bx(g,.07,.16,.06,SM.coin,.22,-.1,.1);bx(g,.07,.12,.06,SM.coin,.34,-.08,.1);},
  saw(g){bx(g,.8,.14,.04,SM.saw,0,.05,.1);for(let i=0;i<8;i++)bx(g,.05,.07,.04,SM.saw,-.35+i*.1,-.05,.1);bx(g,.1,.22,.08,SM.boardD,-.42,.1,.1);},
  beams(g){for(let i=0;i<3;i++)bx(g,.7,.14,.14,SM.barrel,0,-.2+i*.16,.1);bx(g,.7,.14,.14,SM.barrel,0,.28,.1);},
  stakes(g){for(let i=0;i<5;i++){bx(g,.1,.55,.1,SM.barrel,-.3+i*.15,0,.1);cone(g,.07,.14,4,SM.barrel,-.3+i*.15,.34,.1);}},
  basket(g){cyl(g,.3,.22,.3,12,SM.bread,0,-.1,.1);bx(g,.5,.05,.05,SM.bread,0,.2,.1).rotation.z=0;bx(g,.05,.3,.05,SM.bread,-.24,.07,.1);bx(g,.05,.3,.05,SM.bread,.24,.07,.1);},
  chisel(g){bx(g,.2,.55,.12,SM.slab,-.1,-.05,.1);bx(g,.08,.5,.08,SM.steel,.22,.0,.1).rotation.z=.4;bx(g,.12,.12,.1,SM.boardD,.34,.26,.1);},
  slab(g){for(let i=0;i<3;i++)bx(g,.6,.1,.4,SM.slab,(i-1)*.03,-.2+i*.13,.1);},
  trowel(g){bx(g,.5,.34,.05,SM.steel,-.05,-.05,.1).rotation.z=.3;bx(g,.3,.08,.08,SM.boardD,.3,.2,.1);sph(g,.2,SM.lime,-.15,-.25,.2,1.5,.5,.5);},
  brick(g){for(let r=0;r<3;r++)for(let c=0;c<2;c++)bx(g,.34,.14,.2,SM.brickR,-.19+c*.38+(r%2)*.1,-.2+r*.17,.1);},
  limeheap(g){cone(g,.38,.5,8,SM.lime,0,-.02,.1);},
  tile(g){for(let i=0;i<3;i++)bx(g,.5,.1,.3,SM.tile,0,-.2+i*.17,.1+i*.02).rotation.x=-.3;},
  pot(g){sph(g,.26,SM.clay,0,-.06,.1,1,.9,1);cyl(g,.12,.17,.16,10,SM.clay,0,.18,.1);bx(g,.06,.2,.04,SM.clay,.3,-.02,.1);bx(g,.06,.2,.04,SM.clay,-.3,-.02,.1);},
  flask(g){sph(g,.22,SM.glassB,0,-.1,.1);cyl(g,.07,.07,.3,8,SM.glassB,0,.14,.1);cyl(g,.09,.09,.05,8,SM.boardD,0,.31,.1);},
  flaskP(g){sph(g,.22,SM.glassP,0,-.1,.1);cyl(g,.07,.07,.3,8,SM.glassP,0,.14,.1);cyl(g,.09,.09,.05,8,SM.boardD,0,.31,.1);},
  flaskG(g){sph(g,.22,SM.green,0,-.1,.1);cyl(g,.07,.07,.3,8,SM.green,0,.14,.1);cyl(g,.09,.09,.05,8,SM.boardD,0,.31,.1);},
  wheel(g){cyl(g,.32,.32,.07,14,SM.barrel,0,0,.1,Math.PI/2,0);cyl(g,.08,.08,.12,8,SM.boardD,0,0,.1,Math.PI/2,0);for(const a of[0,.785,1.57,2.36])bx(g,.6,.05,.05,SM.boardD,0,0,.16).rotation.z=a;},
  bell(g){cone(g,.28,.42,12,SM.bellM,0,0,.1);sph(g,.07,SM.dark,0,-.2,.1);cyl(g,.05,.05,.12,6,SM.dark,0,.26,.1);},
  clock(g){cyl(g,.3,.3,.06,16,SM.page,0,0,.1,Math.PI/2,0);bx(g,.04,.22,.04,SM.dark,0,.08,.14);bx(g,.16,.04,.04,SM.dark,.06,0,.14);},
  book(g){bx(g,.55,.42,.12,SM.book,0,0,.1);bx(g,.5,.36,.1,SM.page,.03,0,.14);bx(g,.04,.42,.14,SM.coin,-.26,0,.1);},
  tablet(g){bx(g,.5,.62,.07,SM.boardD,0,0,.1);bx(g,.4,.52,.05,SM.dark,0,0,.14);for(const y of[.14,0,-.14])bx(g,.28,.03,.04,SM.page,-.02,y,.18);bx(g,.08,.2,.04,SM.page,.14,-.17,.18);},
  paper(g){for(let i=0;i<4;i++)bx(g,.55,.05,.4,SM.page,(i%2)*.03,-.24+i*.07,.1);bx(g,.1,.5,.1,SM.barrel,.28,.1,.1);bx(g,.42,.04,.3,SM.boardD,.0,.34,.1);},
  scroll(g){cyl(g,.1,.1,.6,8,SM.page,0,0,.1,0,Math.PI/2);cyl(g,.12,.12,.08,8,SM.boardD,-.3,0,.1,0,Math.PI/2);cyl(g,.12,.12,.08,8,SM.boardD,.3,0,.1,0,Math.PI/2);},
  candle(g){cyl(g,.09,.09,.45,8,SM.candle,0,-.05,.1);cone(g,.06,.16,6,SM.flame,0,.25,.1);cyl(g,.18,.18,.05,8,SM.coin,0,-.3,.1);},
  soap(g){bx(g,.52,.28,.26,SM.lime,0,0,.1);bx(g,.4,.04,.28,SM.green,0,.1,.1);sph(g,.05,SM.glassB,.3,.2,.2);},
  hide(g){bx(g,.6,.5,.04,SM.hide,0,0,.1);for(const [x,y] of[[-.34,.24],[.34,.24],[-.3,-.26],[.3,-.26]])bx(g,.14,.14,.04,SM.hide,x,y,.1);},
  fur(g){bx(g,.6,.5,.05,SM.fur,0,0,.1);for(const x of[-.2,0,.2])bx(g,.06,.4,.06,SM.hide,x,0,.13);},
  shoe(g){for(const a of[-.9,0.9]){bx(g,.5,.1,.1,SM.steel,0,0,.1).rotation.z=a;}bx(g,.14,.14,.1,SM.steel,0,0,.1);},
  horseshoe(g){bx(g,.12,.5,.1,SM.steel,-.24,0,.1);bx(g,.12,.5,.1,SM.steel,.24,0,.1);bx(g,.5,.12,.1,SM.steel,0,-.25,.1);for(const x of[-.24,.24])sph(g,.04,SM.dark,x,.08,.17);},
  shield(g){bx(g,.5,.55,.08,SM.red,0,.02,.1);bx(g,.16,.16,.1,SM.page,0,.1,.12);cone(g,.25,.22,4,SM.red,0,-.35,.1,.785).rotation.z=Math.PI;},
  bow(g){for(let i=-2;i<=2;i++)bx(g,.07,.2,.05,SM.barrel,.1-Math.abs(i)*.04,i*.18,.1).rotation.z=i*.1;bx(g,.015,.9,.015,SM.page,-.0,0,.1);},
  cross(g){bx(g,.16,.6,.08,SM.red,0,0,.1);bx(g,.5,.16,.08,SM.red,0,.06,.1);},
  ice(g){bx(g,.5,.45,.4,SM.ice,0,0,.1);bx(g,.3,.3,.3,SM.ice,.1,.3,.1);},
  net(g){for(let i=-2;i<=2;i++){bx(g,.03,.6,.03,SM.thread2,i*.12,0,.1);bx(g,.6,.03,.03,SM.thread2,0,i*.12,.1);}sph(g,.06,SM.board,.3,.28,.12);},
  tub(g){bx(g,.7,.26,.4,SM.barrel,0,-.15,.1);bx(g,.62,.04,.34,SM.glassB,0,-.03,.1);for(const x of[-.15,.1])sph(g,.08,SM.foam,x,.15,.1,1,.8,.6);},
  horn(g){cone(g,.2,.5,10,SM.coin,.05,0,.1).rotation.z=-Math.PI/2;cyl(g,.06,.06,.2,8,SM.coin,-.28,0,.1,0,Math.PI/2);sph(g,.05,SM.red,.3,.15,.14);},
  square(g){bx(g,.1,.6,.07,SM.steel,-.2,0,.1);bx(g,.55,.1,.07,SM.steel,.05,-.25,.1);cyl(g,.2,.2,.06,12,SM.coin,.2,.12,.1,Math.PI/2,0);},
  pipe(g){cyl(g,.12,.12,.7,10,SM.slab,0,.1,.1,0,Math.PI/2);cyl(g,.12,.12,.5,10,SM.slab,.3,-.08,.1);sph(g,.05,SM.glassB,.3,-.34,.16,.7,1.3,.7);},
  charcoal(g){for(const [x,y,s] of[[-.2,-.15,.2],[.15,-.15,.22],[0,.08,.2]])sph(g,s,SM.dark,x,y,.1);},
  gate(g){for(let i=-2;i<=2;i++)bx(g,.05,.55,.05,SM.steel,i*.11,0,.1);bx(g,.62,.05,.06,SM.steel,0,.26,.1);bx(g,.62,.05,.06,SM.steel,0,-.12,.1);},
  stained(g){bx(g,.5,.62,.05,SM.dark,0,0,.1);for(const [x,y,m] of[[-.12,.12,SM.red],[.12,.12,SM.glassB],[-.12,-.12,SM.coin],[.12,-.12,SM.green]])bx(g,.2,.22,.06,m,x,y,.12);},
  hammer(g){bx(g,.07,.6,.07,SM.boardD,0,0,.1).rotation.z=.5;bx(g,.34,.2,.14,SM.steel,-.18,.22,.1);},
  lance(g){bx(g,.05,.9,.05,SM.boardD,0,0,.1).rotation.z=.25;cone(g,.07,.2,4,SM.steel,-.12,.5,.1).rotation.z=.25;},
  meat(g){sph(g,.26,SM.red,0,-.04,.1,1.3,.9,.8);bx(g,.08,.3,.08,SM.page,.3,.14,.1).rotation.z=-.5;sph(g,.06,SM.page,.36,.28,.1);bx(g,.5,.05,.06,SM.hoop,0,.3,.1);},
  horse(g){bx(g,.5,.24,.2,SM.fur,0,0,.1);bx(g,.14,.3,.16,SM.fur,.22,.2,.1);bx(g,.1,.3,.1,SM.fur,-.18,-.2,.1);bx(g,.1,.3,.1,SM.fur,.16,-.2,.1);},
};
const SIGN_OF={bakery:'loaf',pastry:'cake',cooper:'barrel',brewery:'mug',winery:'barrel',distillery:'flask',tavern:'mug',inn:'key',smithy:'anvil',nailery:'anvil',hammer:'hammer',gatesmith:'gate',blastfurnace:'ingot',smelter:'ingot',
  cobbler:'boot',fisher:'fish',netmaker:'net',smokehouse:'fish',fishpond:'fish',dairy:'cheese',cheesecave:'cheese',creamery:'jar',jamhouse:'jar',apiary:'jar',weaver:'spool',spinnery:'spool',tailor:'shoe',ropewalk:'spool',retting:'spool',
  dyehouse:'flaskP',fullery:'cloth',tapestry:'cloth',taxoffice:'coin',mint:'coin',mercery:'cloth',carpenter:'saw',sawmill:'saw',beammaker:'beams',palisader:'stakes',basketmaker:'basket',stonecarver:'chisel',paver:'slab',mortarworks:'trowel',
  plasterer:'trowel',limekiln:'limeheap',brickworks:'brick',tilemaker:'tile',claypit:'pot',potter:'pot',glassworks:'flask',mason:'chisel',wheelwright:'wheel',charcoal:'charcoal',bellfoundry:'bell',clockmaker:'clock',illuminator:'book',
  parchmenter:'scroll',papermill:'paper',chandler:'candle',soapery:'soap',alumworks:'flaskG',tannery:'hide',furrier:'fur',saddlery:'horseshoe',farrier:'horseshoe',stable:'horse',armory:'shield',bowyer:'bow',herbalist:'flaskG',infirmary:'cross',
  surgeon:'cross',school:'tablet',icehouse:'ice',bathhouse:'tub',poststation:'horn',guildhall:'square',aqueduct:'pipe',stainedglass:'stained',gravecarver:'chisel',tilt:'lance',saltworks:'jar',shipyard:'beams',oilpress:'jar',butcher:'meat'};
const BR_OF={};for(const p of Sim.PROJ)BR_OF[p.id]=p.br;
function withSign(g,b){
  const gl=SIGN_OF[b.type];if(!gl||!GLY[gl]||b.state==='site'||b.work)return g;
  const bb=new THREE.Box3().setFromObject(g);if(!bb||!isFinite(bb.max.x))return g;
  const px=bb.max.x+.35,pz=bb.max.z-.25,s=new THREE.Group();
  bx(s,.1,3.1,.1,MAT.timber,0,1.55,0);bx(s,1.3,.07,.07,MAT.timber,-.62,2.85,0);
  const bd=new THREE.Group();bd.position.set(-.62,2.25,0);bx(bd,1.05,.9,.08,SM.board,0,0,0);bx(bd,1.1,.06,.1,SM.boardD,0,.48,0);bx(bd,1.1,.06,.1,SM.boardD,0,-.48,0);
  const gg=new THREE.Group();GLY[gl](gg);gg.scale.set(1.05,1.05,1.05);gg.position.z=.03;bd.add(gg);s.add(bd);
  bx(s,.62,.34,.04,flagMat(BR_OF[b.type]),.36,3.2,0);
  s.position.set(px,0,pz);g.add(s);return g;
}
function houseLevel(g,b){
  if(b.tiled){const th=MAT.thatch;MAT.thatch=MAT.tile;try{return houseLevel0(g,b);}finally{MAT.thatch=th;}}
  return houseLevel0(g,b);
}
function houseLevel0(g,b){
  const lv=b.level,v=(b.variant|0)%4;
  if(lv===1){
    if(v===0){bx(g,1.25,.75,1.15,MAT.wattle,0,.375,0);cone(g,1.1,.9,4,MAT.thatch,0,1.2,0,Math.PI/4);bx(g,.28,.5,.06,MAT.door,0,.25,.59);}
    else if(v===1){bx(g,1.3,.75,1.1,MAT.log,0,.375,0);for(const y of[.18,.42,.66])bx(g,1.36,.05,1.16,MAT.logD,0,y,0);gab(g,1.3,1.1,.55,MAT.thatch,.75);bx(g,.26,.5,.06,MAT.door,0,.25,.56);bx(g,.18,.18,.05,MAT.glass,.4,.5,.56);chim(g,.42,1.05,-.25,.5);}
    else if(v===2){cyl(g,.62,.68,.8,10,MAT.wattle,0,.4,0);cone(g,.95,.95,10,MAT.thatch,0,1.27,0,0);bx(g,.26,.5,.06,MAT.door,0,.25,.66);bx(g,.16,.16,.05,MAT.glass,.36,.55,.6).rotation.y=.5;}
    else{bx(g,1.3,.4,1.2,MAT.stoneD,0,.2,0);bx(g,1.2,.45,1.1,MAT.wattle,0,.62,0);gab(g,1.35,1.15,.45,MAT.leaf2,.85);bx(g,.26,.5,.06,MAT.door,0,.25,.61);bx(g,.16,.16,.05,MAT.glass,-.4,.62,.56);}
  }else if(lv===2){
    if(v===0){bx(g,1.5,1.0,1.4,MAT.plaster,0,.5,0);
      for(const sx of[-1,1])for(const sz of[-1,1])bx(g,.1,1.0,.1,MAT.timber,sx*.72,.5,sz*.67);
      bx(g,1.56,.1,1.46,MAT.timber,0,1.0,0);cone(g,1.3,.95,4,(b.id%2)?MAT.tile:MAT.thatch,0,1.5,0,Math.PI/4);
      bx(g,.32,.55,.06,MAT.door,0,.28,.71);bx(g,.2,.2,.06,MAT.glass,.45,.62,.71);bx(g,.2,.45,.2,MAT.stoneD,.45,1.6,-.3);}
    else if(v===1){bx(g,1.5,.9,1.3,MAT.plaster,0,.45,0);bx(g,1.56,.08,1.36,MAT.timber,0,.9,0);gab(g,1.56,1.36,.75,MAT.tile,.9);
      bx(g,.34,.55,.06,MAT.door,0,.28,.66);bx(g,.7,.06,.45,MAT.timber,0,.62,.9);for(const sx of[-.3,.3])bx(g,.06,.6,.06,MAT.timber,sx,.3,1.08);
      bx(g,.2,.22,.05,MAT.glass,-.5,.55,.66);bx(g,.2,.22,.05,MAT.glass,.5,.55,.66);chim(g,.55,1.35,-.3,.7);}
    else if(v===2){bx(g,1.5,.95,1.4,MAT.log,0,.475,0);for(const x of[-.55,-.18,.18,.55])bx(g,.04,.95,1.42,MAT.logD,x,.475,0);
      gab(g,1.4,1.5,.7,MAT.thatch,.95,0,0,Math.PI/2);bx(g,.3,.55,.06,MAT.door,-.2,.28,.71);bx(g,.22,.22,.06,MAT.glass,.4,.58,.71);
      bx(g,.4,.6,.9,MAT.logD,.88,.3,-.1);bx(g,.46,.06,1.0,MAT.thatch,.88,.65,-.1).rotation.z=.2;chim(g,-.5,1.5,-.2,.6);}
    else{bx(g,1.5,1.0,1.4,MAT.plaster,0,.5,0);for(const x of[-.6,0,.6]){bx(g,.07,1.0,.07,MAT.timber,x,.5,.72);}
      for(const x of[-.3,.3]){bx(g,.05,.7,.05,MAT.timber,x,.5,.73).rotation.z=.7;}bx(g,1.56,.08,1.46,MAT.timber,0,1.0,0);
      cone(g,1.32,.9,4,MAT.tile,0,1.47,0,Math.PI/4);bx(g,.32,.28,.26,MAT.plaster,0,1.38,.45);gab(g,.34,.3,.16,MAT.tile,1.52,0,.45);
      bx(g,.32,.55,.06,MAT.door,0,.28,.71);bx(g,.2,.22,.05,MAT.glass,.5,.62,.71);bx(g,.2,.22,.05,MAT.glass,-.5,.62,.71);}
  }else if(lv===3){
    if(v===0){bx(g,1.5,1.0,1.4,MAT.plaster,0,.5,0);bx(g,1.62,.85,1.52,MAT.plaster,0,1.42,0);
      for(const sx of[-1,1])for(const sz of[-1,1]){bx(g,.1,1.0,.1,MAT.timber,sx*.72,.5,sz*.67);bx(g,.1,.85,.1,MAT.timber,sx*.79,1.42,sz*.73);}
      bx(g,1.7,.1,1.6,MAT.timber,0,1.0,0);bx(g,1.7,.1,1.6,MAT.timber,0,1.88,0);cone(g,1.45,1.0,4,MAT.tile,0,2.4,0,Math.PI/4);
      bx(g,.32,.6,.06,MAT.door,0,.3,.71);bx(g,.22,.3,.06,MAT.glass,.5,.65,.71);bx(g,.22,.3,.06,MAT.glass,-.5,1.45,.77);bx(g,.22,.3,.06,MAT.glass,.5,1.45,.77);bx(g,.24,.6,.24,MAT.stoneD,.5,2.5,-.3);}
    else if(v===1){bx(g,1.6,1.0,1.4,MAT.stone,0,.5,0);bx(g,1.76,.85,1.58,MAT.plaster,0,1.42,0);bx(g,1.8,.1,1.62,MAT.timber,0,1.0,0);bx(g,1.8,.1,1.62,MAT.timber,0,1.88,0);
      for(const x of[-.7,-.25,.25,.7])bx(g,.07,.85,.07,MAT.timber,x,1.42,.8);gab(g,1.8,1.62,.85,MAT.tile,1.93);
      bx(g,.34,.62,.06,MAT.door,0,.31,.71);bx(g,.2,.3,.05,MAT.glass,-.55,.62,.71);bx(g,.2,.3,.05,MAT.glass,.55,.62,.71);bx(g,.2,.3,.05,MAT.glass,-.45,1.45,.81);bx(g,.2,.3,.05,MAT.glass,.45,1.45,.81);
      chim(g,-.65,2.5,-.3,.7);chim(g,.65,2.5,-.3,.7);}
    else if(v===2){bx(g,1.5,1.0,1.0,MAT.plaster,0,.5,-.3);bx(g,1.4,.85,.9,MAT.plaster,0,1.42,-.3);bx(g,.8,1.0,.8,MAT.plaster,.55,.5,.55);bx(g,.9,.1,1.0,MAT.timber,0,1.0,-.3);
      gab(g,1.5,1.0,.8,MAT.tile,1.85,0,-.3,0);cone(g,.75,.8,4,MAT.tile,.55,1.4,.55,Math.PI/4);
      bx(g,.6,.06,.4,MAT.timber,-.4,1.0,.35);for(const x of[-.65,-.15])bx(g,.05,.35,.05,MAT.timber,x,1.2,.52);bx(g,.6,.05,.05,MAT.timber,-.4,1.38,.52);
      bx(g,.3,.55,.06,MAT.door,.55,.28,.96);bx(g,.2,.3,.05,MAT.glass,-.4,.62,.2);bx(g,.2,.3,.05,MAT.glass,0,1.45,.16);chim(g,-.55,2.3,-.5,.6);}
    else{bx(g,1.5,1.0,1.4,MAT.stone,0,.5,0);bx(g,1.4,.9,1.3,MAT.plaster,0,1.45,0);bx(g,1.56,.08,1.46,MAT.timber,0,1.0,0);
      gab(g,1.5,1.4,.8,MAT.slate,1.9,0,0,Math.PI/2);cyl(g,.34,.36,2.1,8,MAT.stone,.7,1.05,.55);cone(g,.46,.8,8,MAT.slate,.7,2.5,.55,0);
      bx(g,.32,.6,.06,MAT.door,-.2,.3,.71);bx(g,.2,.3,.05,MAT.glass,-.6,1.45,.66);bx(g,.2,.3,.05,MAT.glass,.1,1.45,.66);bx(g,.1,.3,.05,MAT.glass,.7,1.6,.9);}
  }else if(lv===4){
    if(v===0){bx(g,1.7,1.1,1.6,MAT.stone,0,.55,0);bx(g,1.6,.9,1.5,MAT.plaster,0,1.55,0);
      for(const sx of[-1,1])for(const sz of[-1,1])bx(g,.1,.9,.1,MAT.timber,sx*.77,1.55,sz*.72);
      bx(g,1.66,.1,1.56,MAT.timber,0,1.1,0);bx(g,1.66,.1,1.56,MAT.timber,0,2.0,0);cone(g,1.5,1.25,4,MAT.slate,0,2.6,0,Math.PI/4);
      bx(g,.38,.7,.06,MAT.door,0,.35,.81);bx(g,.1,.1,.08,MAT.gold,.1,.35,.85);
      for(const sx of[-.55,.55]){bx(g,.24,.34,.06,MAT.glass,sx,.75,.81);bx(g,.24,.34,.06,MAT.glass,sx,1.6,.77);}
      bx(g,.26,.7,.26,MAT.stoneD,.55,2.65,-.35);bx(g,.26,.7,.26,MAT.stoneD,-.55,2.65,-.35);
      cyl(g,.02,.02,1.2,4,MAT.timber,0,3.45,0);bx(g,.4,.22,.03,MAT.red,.2,3.8,0);}
    else if(v===1){bx(g,1.8,1.1,1.5,MAT.stone,0,.55,0);bx(g,1.7,.9,1.4,MAT.plaster,0,1.55,0);bx(g,1.76,.1,1.46,MAT.timber,0,1.1,0);bx(g,1.76,.1,1.46,MAT.timber,0,2.0,0);
      gab(g,1.76,1.46,.95,MAT.slate,2.0);bx(g,.4,.75,.06,MAT.door,0,.38,.76);bx(g,.1,.1,.08,MAT.gold,.12,.38,.8);
      for(const sx of[-.6,.6]){bx(g,.24,.34,.06,MAT.glass,sx,.75,.76);bx(g,.24,.34,.06,MAT.glass,sx,1.6,.72);}
      for(const x of[-.2,.2])bx(g,.07,.9,.07,MAT.timber,x,1.55,.72);
      chim(g,-.7,2.75,-.3,.8);chim(g,.7,2.75,-.3,.8);cyl(g,.02,.02,.9,4,MAT.timber,0,3.3,0);bx(g,.36,.2,.03,MAT.gold,.18,3.55,0);}
    else if(v===2){bx(g,1.8,1.0,1.7,MAT.stone,0,.5,0);bx(g,1.7,1.0,1.6,MAT.plaster,0,1.5,0);bx(g,1.76,.1,1.66,MAT.timber,0,1.0,0);
      bx(g,1.8,.1,1.7,MAT.stoneD,0,2.05,0);
      for(let k=-3;k<=3;k++){if(k%2===0){bx(g,.2,.2,.1,MAT.stone,k*.26,2.2,.82);bx(g,.2,.2,.1,MAT.stone,k*.26,2.2,-.82);}}
      for(const sx of[-.9,.9])for(const sz of[-.82,.82]){cyl(g,.2,.22,2.4,8,MAT.stone,sx,1.2,sz);cone(g,.3,.55,8,MAT.slate,sx,2.65,sz,0);}
      bx(g,.4,.75,.06,MAT.door,0,.38,.86);bx(g,.24,.34,.05,MAT.glass,-.5,1.55,.81);bx(g,.24,.34,.05,MAT.glass,.5,1.55,.81);bx(g,.24,.3,.05,MAT.glass,-.55,.7,.86);
      cyl(g,.02,.02,1.0,4,MAT.timber,0,2.5,0);bx(g,.4,.24,.03,MAT.red,.2,2.85,0);}
    else{bx(g,.6,1.5,1.7,MAT.plaster,-.65,.75,0);bx(g,.6,1.5,1.7,MAT.plaster,.65,.75,0);bx(g,1.9,1.5,.55,MAT.plaster,0,.75,-.6);bx(g,1.9,.12,1.8,MAT.stone,0,.06,0);
      gab(g,.7,1.8,.65,MAT.tile,1.5,-.65,0,0);gab(g,.7,1.8,.65,MAT.tile,1.5,.65,0,0);gab(g,.7,1.9,.65,MAT.tile,1.5,0,-.6,Math.PI/2);
      bx(g,.5,1.0,.1,MAT.stone,0,.5,.8);bx(g,.3,.6,.12,MAT.door,0,.3,.82);bx(g,.5,.12,.14,MAT.stoneD,0,1.0,.8);
      for(const sx of[-.65,.65]){bx(g,.2,.3,.05,MAT.glass,sx,.9,.86);bx(g,.2,.3,.05,MAT.glass,sx,1.2,-.86);}
      cyl(g,.18,.22,.2,8,MAT.stoneD,0,.2,0);cyl(g,.12,.12,.04,8,MAT.fount,0,.31,0);chim(g,-.7,1.95,-.4,.6);cyl(g,.02,.02,.9,4,MAT.timber,0,2.2,-.6);bx(g,.34,.2,.03,MAT.gold,.17,2.5,-.6);}
  }else{
    // livello 5: palazzo
    if(v%2===0){
      bx(g,1.95,1.2,1.85,MAT.stone,0,.6,0);bx(g,1.85,.95,1.75,MAT.plaster,0,1.68,0);
      bx(g,2.0,.1,1.9,MAT.timber,0,1.2,0);bx(g,2.0,.12,1.9,MAT.stoneD,0,2.2,0);
      for(let k=-3;k<=3;k++){bx(g,.2,.2,.1,MAT.stone,k*.28,2.36,.9);bx(g,.2,.2,.1,MAT.stone,k*.28,2.36,-.9);}
      for(const sx of[-1,1])for(const sz of[-1,1]){cyl(g,.24,.27,2.8,9,MAT.stone,sx*.98,1.4,sz*.92);cone(g,.36,.8,9,MAT.slate,sx*.98,3.2,sz*.92,0);sph(g,.06,MAT.gold,sx*.98,3.65,sz*.92);}
      bx(g,.9,.85,.9,MAT.stone,0,2.6,-.1);cone(g,.8,.9,4,MAT.slate,0,3.5,-.1,Math.PI/4);cyl(g,.02,.02,1.0,4,MAT.timber,0,4.4,-.1);bx(g,.42,.26,.03,MAT.gold,.21,4.75,-.1);
      bx(g,.5,.8,.08,MAT.door,0,.4,.93);bx(g,.62,.12,.12,MAT.gold,0,.88,.93);bx(g,.12,.12,.1,MAT.gold,.14,.4,.97);
      for(const sx of[-.55,.55]){bx(g,.24,.36,.06,MAT.glass,sx,.8,.93);bx(g,.24,.4,.06,MAT.glass,sx,1.72,.88);}
      bx(g,.3,.45,.06,MAT.glass,0,1.72,.88);bx(g,.8,.06,.3,MAT.stoneD,0,1.3,1.0);
      for(const sx of[-.98,.98])bx(g,.4,.7,.03,MAT.red,sx,2.2,.0).rotation.y=Math.PI/2;
    }else{
      bx(g,.75,1.3,1.8,MAT.stone,-.62,.65,0);bx(g,.75,1.3,1.8,MAT.stone,.62,.65,0);bx(g,.62,1.0,1.7,MAT.plaster,-.62,1.8,0);bx(g,.62,1.0,1.7,MAT.plaster,.62,1.8,0);
      gab(g,.8,1.8,.7,MAT.slate,2.3,-.62,0,0);gab(g,.8,1.8,.7,MAT.slate,2.3,.62,0,0);
      bx(g,.9,1.9,1.0,MAT.stone,0,.95,.1);bx(g,.8,.9,.9,MAT.plaster,0,2.35,.1);gab(g,1.0,1.0,.9,MAT.slate,2.8,0,.1,0);
      bx(g,.42,.9,.1,MAT.door,0,.45,.62);bx(g,.58,.1,.12,MAT.gold,0,.95,.62);cyl(g,.16,.16,.05,10,MAT.gold,0,2.5,.6).rotation.x=Math.PI/2;
      for(const sx of[-.62,.62]){bx(g,.22,.36,.06,MAT.glass,sx,.8,.9);bx(g,.22,.36,.06,MAT.glass,sx,1.85,.86);}
      for(const sx of[-1.05,1.05]){cyl(g,.2,.22,2.0,8,MAT.stone,sx,1.0,.0);cone(g,.3,.6,8,MAT.slate,sx,2.3,0,0);}
      chim(g,-.62,3.2,-.4,.8);chim(g,.62,3.2,-.4,.8);cyl(g,.02,.02,1.0,4,MAT.timber,0,3.8,.1);bx(g,.4,.24,.03,MAT.gold,.2,4.1,.1);
    }
  }
}
// v23: giardino fisso (b.pure) = staccionata chiara, bordo fiorito e alberello da frutta; giardino della legna (b.crop==='wood') = coltura al posto di orto, galline o allevamento: catasta con tettoia, ceppo con ascia, tronchi sparsi e alberelli da ceduo
function woodPile(g,x,z){
  for(let L=0;L<3;L++)for(let k=0;k<4-L;k++)cyl(g,.095,.095,.9,7,(k+L)%2?MAT.logD:MAT.log,x+(k-(3-L)/2)*.21,.11+L*.17,z,0,Math.PI/2);
  for(const sx of[-.5,.5])bx(g,.06,.7,.06,MAT.timber,x+sx,.35,z-.17);
  bx(g,1.15,.06,.5,MAT.thatch,x,.72,z-.08).rotation.x=.18;
  cyl(g,.16,.18,.26,8,MAT.log,x+.95,.13,z+.05);
  bx(g,.04,.32,.04,MAT.timber,x+.95,.42,z+.05).rotation.z=.9;bx(g,.11,.07,.03,MAT.iron,x+1.04,.5,z+.05);
}
// staccionata che segue il contorno di tutte le celle del giardino (base + ampliamenti): stessi materiali, nessun tratto interno
function fenceCells(g,cells,fx,fz,mat,skip,diag){
  const h=CS/2-.1,has=(x,y)=>cells.has(y*N+x),posts=new Set();
  const post=(px,pz)=>{const k=px.toFixed(2)+','+pz.toFixed(2);if(posts.has(k))return;posts.add(k);bx(g,.08,.4,.08,mat,px,.2,pz);};
  for(const key of cells){
    const x=key%N,y=(key/N)|0,cx=Sim.cx2w(x)-fx,cz=Sim.cy2w(y)-fz;
    for(const [nx,ny] of [[0,-1],[0,1],[-1,0],[1,0]]){
      if(has(x+nx,y+ny))continue;
      if(skip&&skip.has((y+ny)*N+x+nx))continue;
      if(diag&&diag(x+nx+.5,y+ny+.5,x+.5+nx*.5,y+.5+ny*.5))continue;
      const tx=ny!==0?1:0,ty=nx!==0?1:0,ends=[];
      for(const sg of[-1,1]){
        const wx=x+tx*sg,wy=y+ty*sg;let e;
        if(!has(wx,wy))e=h;else if(has(wx+nx,wy+ny))e=CS-h;else e=CS/2;
        ends.push(e*sg);
        if(e!==CS/2)post(cx+nx*h+tx*e*sg,cz+ny*h+ty*e*sg);
      }
      const len=ends[1]-ends[0],mid=(ends[0]+ends[1])/2;
      bx(g,tx?len:.05,.05,ty?len:.05,mat,cx+nx*h+tx*mid,.28,cz+ny*h+ty*mid);
    }
  }
}
// v35.1: staccionata diagonale lungo il taglio del triangolo (angoli di cella -> mondo)
// v45.1: staccionata lungo il contorno del giardino (Sim.lotOutline): tratti dritti uniti in una sola asse, diagonale dove il bordo era a scaletta; si interrompe lungo la casa e davanti al cancello
function fenceLoops(g,ol,fx,fz,mat){
  const w=(X,Y)=>[Sim.cx2w(0)-CS/2+X*CS-fx,Sim.cy2w(0)-CS/2+Y*CS-fz],ins=.16,posts=new Set();
  const nOf=e=>{const dx=e.x1-e.x0,dy=e.y1-e.y0,L=Math.hypot(dx,dy);return [-dy/L,dx/L];};
  const sameDir=(a,b)=>{const [ax,ay]=nOf(a),[bx,by]=nOf(b);return Math.abs(ax-bx)<1e-6&&Math.abs(ay-by)<1e-6;};
  const post=(px,pz)=>{const k=px.toFixed(2)+','+pz.toFixed(2);if(posts.has(k))return;posts.add(k);bx(g,.08,.4,.08,mat,px,.2,pz);};
  for(const loop of ol.loops){
    const n=loop.length;let st=0;
    for(let i=0;i<n;i++){const a=loop[(i+n-1)%n],b=loop[i];if(a.skip!==b.skip||!sameDir(a,b)){st=i;break;}}
    let cnt=0;
    while(cnt<n){
      const i0=(st+cnt)%n,first=loop[i0];let len=1;
      while(cnt+len<n){const nx=loop[(i0+len)%n];if(nx.skip!==first.skip||!sameDir(nx,first))break;len++;}
      cnt+=len;
      if(first.skip)continue;
      const last=loop[(i0+len-1)%n],prev=loop[(i0+n-1)%n],next=loop[(i0+len)%n];
      const nA=nOf(first),miter=(nb,v)=>{ // punto d'estremità spostato verso l'interno: se il tratto vicino è recintato si usa l'intersezione tra le due rette
        if(!nb||nb.skip)return [v[0]+nA[0]*ins,v[1]+nA[1]*ins];
        const nB=nOf(nb),d=1+nA[0]*nB[0]+nA[1]*nB[1];return [v[0]+(nA[0]+nB[0])*ins/d,v[1]+(nA[1]+nB[1])*ins/d];};
      const p0=miter(prev,[first.x0,first.y0]),p1=miter(next,[last.x1,last.y1]);
      const [ax,az]=w(p0[0],p0[1]),[bx2,bz]=w(p1[0],p1[1]);
      const L=Math.hypot(bx2-ax,bz-az),m=bx(g,L,.05,.05,mat,(ax+bx2)/2,.28,(az+bz)/2);m.rotation.y=-Math.atan2(bz-az,bx2-ax);
      post(ax,az);post(bx2,bz);
      const k=Math.floor(L/(CS*3));for(let q=1;q<=k;q++)post(ax+(bx2-ax)*q/(k+1),az+(bz-az)*q/(k+1));
    }
  }
}
function fenceDiag(g,b,fx,fz,mat){
  const w=(X,Y)=>[Sim.cx2w(0)-CS/2+X*CS-fx,Sim.cy2w(0)-CS/2+Y*CS-fz],[x0,z0]=w(b.diag.p[0],b.diag.p[1]),[x1,z1]=w(b.diag.p[2],b.diag.p[3]);
  const len=Math.hypot(x1-x0,z1-z0),m=bx(g,len,.05,.05,mat,(x0+x1)/2,.28,(z0+z1)/2);m.rotation.y=-Math.atan2(z1-z0,x1-x0);
  const n=Math.max(2,Math.round(len/CS));for(let k=0;k<=n;k++)bx(g,.08,.4,.08,mat,x0+(x1-x0)*k/n,.2,z0+(z1-z0)*k/n);
}
// v27: le botteghe del giardino (fabbro, panettiere, tessitore, sarto) sono piccoli laboratori ben visibili, con tettoia e insegna colorata
function shopSign(g,x,z,col){cyl(g,.04,.05,1.25,6,MAT.timber,x,.62,z);bx(g,.34,.04,.04,MAT.timber,x-.15,1.2,z);bx(g,.42,.24,.04,col,x-.2,1.02,z);bx(g,.46,.04,.06,MAT.timber,x-.2,1.16,z);}
function shopRoof(g,hh,col){for(const sx of[-.72,.72])for(const sz of[.34,.9])bx(g,.07,hh,.07,MAT.timber,sx,hh/2,sz);bx(g,1.7,.07,.7,col,0,hh+.04,.62).rotation.x=.14;}
// v86.2: attrezzi della specializzazione (pesca, caccia, bacche) in una cella del giardino lontana dalla porta, a scala piena della cella (prima stavano nel blocco centrale, piccoli e coperti dalle aiuole)
function sideProps(g,b,kind){
  if(kind==='fish'){ // v74: la casa che pesca ha un'asta con la rete, pesce che essicca sul graticcio e un cesto
    const z0=0;
    for(const sx of[-.7,.1])bx(g,.06,.95,.06,MAT.timber,sx,.48,z0);
    bx(g,.9,.05,.05,MAT.timber,-.3,.93,z0);
    for(let k=0;k<7;k++){const ln=.55-Math.abs(k-3)*.07;bx(g,.03,ln,.02,MAT.cream,-.67+k*.12,.9-ln/2,z0+.02);} // rete appesa
    bx(g,.8,.04,.06,MAT.cream,-.3,.52,z0+.02);
    for(const sx of[.45,.95])bx(g,.05,.55,.05,MAT.timber,sx,.28,z0+.1);bx(g,.62,.04,.05,MAT.timber,.7,.5,z0+.1);
    for(let k=0;k<4;k++){bx(g,.05,.2,.03,MAT.fishM,.5+k*.12,.38,z0+.1);sph(g,.04,MAT.fishM,.5+k*.12,.28,z0+.1,1,1,.6);}
    cyl(g,.16,.13,.14,8,MAT.fw,.1,.07,z0+.42);cyl(g,.15,.15,.02,8,MAT.fishM,.1,.15,z0+.42);
  }
  if(kind==='berry'){ // v73.2: la casa che raccoglie bacche ha cespugli carichi di frutti, un cesto colmo e un ripiano con bacche ad essiccare
    const z0=0,bc=[MAT.red,MAT.blue,MAT.flower1];
    for(let k=0;k<3;k++){const sx=-.7+k*.38;sph(g,.2,MAT.leaf,sx,.2,z0,1.2,.9,1);for(let j=0;j<6;j++){const a2=j*1.05+k;sph(g,.04,bc[(k+j)%3],sx+Math.cos(a2)*.17,.2+Math.sin(a2*1.7)*.08+.06,z0+Math.sin(a2)*.15+.1);}}
    cyl(g,.17,.13,.16,8,MAT.wattle,.6,.08,z0+.05);for(let j=0;j<7;j++)sph(g,.045,bc[j%3],.6+Math.cos(j*0.9)*.09,.18,z0+.05+Math.sin(j*0.9)*.09);
    for(const sx of[.82,1.12])bx(g,.05,.4,.05,MAT.timber,sx,.2,z0+.12);bx(g,.4,.04,.22,MAT.timber,.97,.4,z0+.12);for(let j=0;j<5;j++)sph(g,.04,bc[j%3],.85+j*.06,.45,z0+.12);
  }
  if(kind==='hunt'){ // v74: la casa che caccia ha pelli tese su un telaio, un arco appeso e selvaggina appesa a un palo
    const z0=0;
    for(const sx of[-.75,-.15])bx(g,.06,.8,.06,MAT.timber,sx,.4,z0);
    bx(g,.7,.05,.05,MAT.timber,-.45,.78,z0);bx(g,.7,.05,.05,MAT.timber,-.45,.25,z0);
    bx(g,.52,.46,.03,MAT.rust,-.45,.52,z0+.02);bx(g,.2,.2,.035,MAT.wattle,-.52,.58,z0+.03);
    for(const sx of[.45,.95])bx(g,.05,.9,.05,MAT.timber,sx,.45,z0);bx(g,.62,.05,.05,MAT.timber,.7,.88,z0);
    for(let k=0;k<2;k++){const sx=.55+k*.3;bx(g,.03,.12,.03,MAT.cream,sx,.8,z0);sph(g,.1,MAT.meatM,sx,.64,z0,.8,1.2,.8);sph(g,.05,MAT.wattle,sx,.5,z0,1,1,1);}
    const bw=bx(g,.03,.5,.03,MAT.timber,.1,.32,z0+.35);bw.rotation.z=.4;bx(g,.015,.52,.015,MAT.cream,.04,.32,z0+.35).rotation.z=.4;
  }
}
function shopProps(g,b){
  if(b.craft){
    bx(g,1.6,.04,.62,MAT.stoneD,0,.02,.62);shopRoof(g,.95,MAT.thatch);
    bx(g,.55,.42,.42,MAT.stoneD,-.4,.21,.55);bx(g,.4,.08,.3,MAT.fire,-.4,.44,.55);cyl(g,.08,.1,.85,7,MAT.stoneD,-.4,.85,.4);
    cyl(g,.15,.17,.3,8,MAT.log,.32,.15,.62);bx(g,.4,.1,.16,MAT.iron,.32,.35,.62);bx(g,.16,.07,.1,MAT.iron,.58,.36,.62);bx(g,.28,.12,.14,MAT.iron,.32,.43,.62);
    bx(g,.04,.3,.04,MAT.timber,.08,.4,.8).rotation.z=.7;bx(g,.12,.07,.05,MAT.iron,.0,.52,.8);
    shopSign(g,.8,.9,MAT.rust);bx(g,.2,.06,.05,MAT.iron,.6,1.02,.93);
  }
  if(b.bake){
    bx(g,1.6,.04,.62,MAT.sand,0,.02,.62);shopRoof(g,.95,MAT.tile);
    const o=new THREE.Mesh(new THREE.SphereGeometry(.5,12,9,0,6.3,0,1.6),MAT.stone);o.position.set(-.35,.12,.6);o.castShadow=true;g.add(o);
    bx(g,.26,.2,.08,MAT.fire,-.35,.3,.97);cyl(g,.07,.09,.8,7,MAT.stoneD,-.35,.8,.5);
    bx(g,.6,.08,.42,MAT.timber,.42,.46,.65);for(const sx of[.18,.66])bx(g,.06,.46,.06,MAT.timber,sx,.23,.65);
    for(let k=0;k<4;k++)sph(g,.1,MAT.hay,.24+k*.14,.58,.65,1.3,.8,1);
    shopSign(g,.8,.9,MAT.hay);
  }
  if(b.weave){
    bx(g,1.6,.04,.62,MAT.sand,0,.02,.62);shopRoof(g,.95,MAT.thatch);
    for(const sx of[-.55,.15])bx(g,.07,.85,.07,MAT.timber,sx,.45,.55);bx(g,.8,.07,.07,MAT.timber,-.2,.88,.55);bx(g,.8,.07,.07,MAT.timber,-.2,.2,.55);
    const cs=[MAT.cloth,MAT.blue,MAT.cream,MAT.red];for(let k=0;k<7;k++)bx(g,.08,.6,.03,cs[k%4],-.52+k*.11,.55,.55);
    bx(g,.34,.3,.3,MAT.wool,.58,.15,.7);bx(g,.28,.24,.28,MAT.wool,.58,.4,.7);
    shopSign(g,.8,.9,MAT.blue);
  }
  if(b.tailor){
    bx(g,1.6,.04,.62,MAT.sand,0,.02,.62);
    for(const sx of[-.72,.72])for(const sz of[.34,.9])bx(g,.07,.9,.07,MAT.timber,sx,.45,sz);
    for(let k=0;k<6;k++)bx(g,.29,.05,.7,k%2?MAT.cream:MAT.red,-.72+k*.29+.14,.96-k*0,.62).rotation.x=.14;
    cyl(g,.04,.04,.9,6,MAT.timber,-.35,.45,.6);cone(g,.28,.7,8,MAT.cloth,-.35,.55,.6,0);sph(g,.1,MAT.cream,-.35,1.0,.6);
    bx(g,.6,.08,.4,MAT.timber,.35,.4,.65);for(const sx of[.1,.6])bx(g,.06,.4,.06,MAT.timber,sx,.2,.65);
    const cs=[MAT.cloth,MAT.blue,MAT.leaf2];for(let k=0;k<3;k++)cyl(g,.07,.07,.34,8,cs[k],.2+k*.18,.52,.65,0,Math.PI/2);
    shopSign(g,.8,.9,MAT.red);
  }
}
// v122: giardino di specializzazione (pesca, caccia, bacche): al posto del disegno generico (aiuole, galline, legna...) si vede solo l'attività
const specOf=b=>(!b.dens&&b.crop!=='wood'&&(b.side==='fish'||b.side==='hunt'||b.side==='berry'))?b.side:null;
function specBlock(g,b,kind){
  const a=new THREE.Group();a.position.set(-.1,0,-.45);a.scale.setScalar(1);sideProps(a,b,kind);g.add(a);
  const c2=new THREE.Group();c2.position.set(.15,0,.5);c2.rotation.y=Math.PI;c2.scale.setScalar(.85);sideProps(c2,b,kind);g.add(c2);
}
function specCell(e,kind,c,b){
  const q=new THREE.Group(),r=(c*7+b.id)%4;q.rotation.y=r*Math.PI/2;q.scale.setScalar(.38);q.position.set(-.05,0,0);sideProps(q,b,kind);e.add(q);
}
function garden(g,b){
  {const sp=specOf(b);if(sp){specBlock(g,b,sp);return;}}
  if(b.pure){
    const fl=[MAT.flower1,MAT.flower2,MAT.flower3];
    for(let k=0;k<7;k++){sph(g,.075,fl[(k+b.id)%3],-.78+k*.26,.13,-.8,1,1,1);sph(g,.075,fl[(k+b.id+1)%3],-.84,.13,-.55+k*.2,1,1,1);sph(g,.075,fl[(k+b.id+2)%3],.84,.13,-.55+k*.2,1,1,1);}
    cyl(g,.05,.07,.55,6,MAT.timber,-.62,.28,-.6);sph(g,.3,MAT.leaf2,-.62,.78,-.6,1,.9,1);
    for(let k=0;k<5;k++)sph(g,.045,MAT.red,-.62+Math.cos(k*1.3)*.24,.78+Math.sin(k*2.1)*.12,-.6+Math.sin(k*1.3)*.24);
  }
  if(b.crop==='herd'){
    for(const [px,pz] of[[-.45,-.4],[.2,b.craft||b.bake||b.weave||b.tailor?-.1:.4],[.45,-.35]]){bx(g,.45,.28,.28,MAT.wool,px,.3,pz,(px+pz)*2);sph(g,.12,MAT.timber,px+.26,.34,pz);}
    bx(g,.7,.5,.6,MAT.log,.5,.25,-.5);bx(g,.9,.07,.8,MAT.thatch,.5,.58,-.5).rotation.z=.15;
  }else if(b.crop==='veg'){
    const shop=b.craft||b.bake||b.weave||b.tailor;
    for(let r=-1;r<=(shop?0:1);r++){bx(g,1.5,.1,.22,MAT.soil,0,.05,r*.5);
      for(let k=-2;k<=2;k++){const m=(k+r+b.id)%3===0?MAT.carrot:(k%2?MAT.leaf:MAT.leaf2);sph(g,.11,m,k*.3,.2,r*.5,1,1.1,1);}}
  }else if(b.crop==='wood'){
    woodPile(g,-.3,-.45);
    for(const [px,pz,rx,rz] of[[-.4,.3,0,Math.PI/2],[.05,.55,Math.PI/2,0],[.45,.2,0,Math.PI/2]])cyl(g,.08,.08,.55,7,MAT.logD,px,.09,pz,rx,rz);
    for(const [px,pz] of[[.62,.55],[-.68,.58]]){cyl(g,.04,.06,.5,6,MAT.timber,px,.25,pz);sph(g,.22,MAT.leaf2,px,.62,pz,1,.9,1);}
  }else{
    bx(g,.7,.5,.6,MAT.log,.45,.25,-.45);bx(g,.9,.07,.8,MAT.thatch,.45,.58,-.45).rotation.z=.15;bx(g,.2,.25,.04,MAT.door,.45,.18,-.14);
    for(let k=0;k<4;k++){const hx=-.5+((b.id*7+k*5)%9)*.1,hz=.1+((b.id*3+k*7)%8)*.08-.1*k*.2;{const sh=(b.craft||b.bake||b.weave||b.tailor)?-.5:0;sph(g,.12,MAT.hen,hx,.18,hz+k*.12-.1+sh,1,.9,1.3);sph(g,.06,MAT.henR,hx,.32,hz+k*.12-.02+sh);}}
  }
}
// v61: casa ad alta densità: mattoni, muri in comune con le vicine (nessuno spazio tra una e l'altra), nessun giardino
function densHouse(b){
  const g=new THREE.Group(),[fx,fz]=footCenter(b),W2=b.hw*CS,D2=b.hh*CS,lv=Math.min(3,b.level),H=.9+.75*lv;
  const dxw=Sim.cx2w(b.door%N)-fx,dzw=Sim.cy2w((b.door/N)|0)-fz,fX=Math.abs(dxw)*1>Math.abs(dzw)*(D2>0?W2/D2:1)?true:false;
  const front=fX?(dxw>0?[1,0]:[-1,0]):(dzw>0?[0,1]:[0,-1]);
  bx(g,W2,.25,D2,MAT.stoneD,0,.125,0);
  bx(g,W2-.04,H,D2-.04,(b.id%2)?MAT.brick:MAT.brickD,0,.25+H/2,0);
  for(let f=1;f<=lv;f++)bx(g,W2,.07,D2,MAT.timber,0,.25+f*(H/lv),0); // cordoli dei piani
  const long=W2>=D2;
  gab(g,long?W2:D2,long?D2:W2,.5+.12*lv,MAT.tile,.25+H,0,0,long?0:Math.PI/2);
  const fw=fX?D2:W2; // larghezza della facciata
  const place=(sx,y,t)=>{const o=.5*(fX?W2:D2)+.02;const px=front[0]*o+(fX?0:sx),pz=front[1]*o+(fX?sx:0);return [px,y,pz];};
  const n=Math.max(2,Math.floor(fw/1.2));
  for(let k=0;k<n;k++){const sx=-fw/2+(k+.5)*fw/n;
    for(let f=0;f<lv;f++){if(f===0&&k===Math.floor(n/2)){const [px,py,pz]=place(sx,.55);const d=bx(g,fX?.06:.34,.6,fX?.34:.06,MAT.door,px,py,pz);continue;}
      const [px,py,pz]=place(sx,.25+f*(H/lv)+H/lv*.55);bx(g,fX?.05:.22,.3,fX?.22:.05,MAT.glass,px,py,pz);}}
  chim(g,(b.id%3-1)*.35,.25+H+.5,(b.id%2?.2:-.2),.7);
  return g;
}
const BUILD={
  house(b){
    if(b.dens)return densHouse(b);
    const g=new THREE.Group(),[fx,fz]=footCenter(b);
    // v29: casa da 3×3 a 6×4 e giardino da 3×3 a 4×6: il modello 3D (pensato per 3×3) si allunga su un lato (due moduli affiancati se la lunghezza è 5-6) e il giardino fisso sta nell'angolo; le altre celle sono come gli ampliamenti
    const hx=Sim.cx2w(b.hx)+(b.hw-1)*CS/2-fx,hz=Sim.cy2w(b.hy)+(b.hh-1)*CS/2-fz;
    // v32: il giardino ha una forma libera: il blocco 3×3 (o 2×2, in scala) più vicino al centro regge orto/animali/bottega; le altre celle sono come gli ampliamenti
    const OL=Sim.lotOutline(b),gset=new Set(b.gcells);let mx=0,mz=0;for(const c of b.gcells){mx+=c%N;mz+=(c/N)|0;}mx/=b.gcells.length;mz/=b.gcells.length;
    let anc=null,asz=0,abd=1e9;
    for(const sz of[3,2]){
      for(const c of b.gcells){const x0=c%N,y0=(c/N)|0;let ok=true;for(let yy=0;yy<sz&&ok;yy++)for(let xx=0;xx<sz;xx++)if(!gset.has((y0+yy)*N+x0+xx)||OL.cut.has((y0+yy)*N+x0+xx)){ok=false;break;}
        if(!ok)continue;const d=Math.hypot(x0+(sz-1)/2-mx,y0+(sz-1)/2-mz);if(d<abd){abd=d;anc=[x0,y0];asz=sz;}}
      if(anc)break;
    }
    if(!anc){let bd=1e9;for(const c of b.gcells){const d=Math.hypot(c%N-mx,((c/N)|0)-mz);if(d<bd){bd=d;anc=[c%N,(c/N)|0];}}asz=1;}
    const gx=Sim.cx2w(anc[0])+(asz-1)*CS/2-fx,gz=Sim.cy2w(anc[1])+(asz-1)*CS/2-fz;
    const dxw=Sim.cx2w(b.door%N)-fx,dzw=Sim.cy2w((b.door/N)|0)-fz;
    const fX=Math.abs(dxw-hx)>Math.abs(dzw-hz),rotY=fX?(dxw>hx?Math.PI/2:-Math.PI/2):(dzw>hz?0:Math.PI);
    const lW=fX?b.hh:b.hw,lD=fX?b.hw:b.hh,alongX=lW>=lD,len=Math.max(lW,lD),nMod=len>=5?2:1;
    const sLong=len/(3*nMod),sShort=Math.min(lW,lD)/3;
    for(let m=0;m<nMod;m++){
      const off=(m-(nMod-1)/2)*(len/nMod)*CS;
      const h=new THREE.Group();h.position.set(hx+(alongX?off*Math.cos(rotY):off*Math.sin(rotY)),0,hz+(alongX?-off*Math.sin(rotY):off*Math.cos(rotY)));
      h.rotation.y=rotY+((b.id*37)%100/100-.5)*.22;h.scale.set(alongX?sLong:sShort,1,alongX?sShort:sLong);houseLevel(h,b);g.add(h);
    }
    if(b.work&&b.work.kind!=='up'&&b.work.kind!=='fix'){ // v57: lavori al giardino: picchetti sulle celle in cantiere e legname accatastato
      for(const c of (b.work.cells||[])){const px=Sim.cx2w(c%N)-fx,pz=Sim.cy2w((c/N)|0)-fz;for(const[dx,dz]of[[-.25,-.25],[.25,.25]])bx(g,.05,.45,.05,MAT.timber,px+dx,.22,pz+dz);bx(g,.5,.03,.03,MAT.timber,px,.34,pz-.25).rotation.y=.8;}
      const nw2=Math.min(5,b.got.wood),dxw2=Sim.cx2w(b.door%N)-fx,dzw2=Sim.cy2w((b.door/N)|0)-fz;
      for(let k=0;k<nw2;k++)bx(g,.5,.08,.1,MAT.timber,dxw2+.5,.06+Math.floor(k/3)*.1,dzw2+(k%3)*.14);
    }
    { // v121: fusione di due case: cantiere dell'ala nuova (muri che salgono, materiali accatastati) e, a fine lavori, l'ala resta come parte della casa
      const wp=r=>({x:Sim.cx2w(r.x)+(r.w-1)*CS/2-fx,z:Sim.cy2w(r.y)+(r.h-1)*CS/2-fz,W:r.w*CS,D:r.h*CS});
      if(b.work&&b.work.kind==='merge'&&b.work.wing){
        const q=wp(b.work.wing),pr=Math.max(0,Math.min(1,b.prog||0)),H2=1.5;
        bx(g,q.W,.12,q.D,MAT.stoneD,q.x,.06,q.z);
        for(const[sx,sz]of[[-1,-1],[1,-1],[-1,1],[1,1]])bx(g,.07,H2+.2,.07,MAT.timber,q.x+sx*(q.W/2-.04),.12+(H2+.2)/2,q.z+sz*(q.D/2-.04));
        const wh=Math.max(.05,pr*H2);bx(g,q.W-.14,wh,q.D-.14,MAT.cream,q.x,.12+wh/2,q.z);
        for(let k=1;k<=3;k++)if(pr*3>=k-.2)bx(g,q.W+.04,.05,.05,MAT.timber,q.x,.12+k*H2/3,q.z-q.D/2);
        if(pr>.8)gab(g,q.W>=q.D?q.W:q.D,q.W>=q.D?q.D:q.W,.5,MAT.tile,.12+H2,q.x,q.z,q.W>=q.D?0:Math.PI/2);
        const nw=Math.min(6,b.got.wood|0),ns=Math.min(6,b.got.stone|0);
        for(let k=0;k<nw;k++)bx(g,.5,.08,.1,MAT.timber,q.x+q.W/2+.45,.06+Math.floor(k/3)*.1,q.z-.2+(k%3)*.14);
        for(let k=0;k<ns;k++)bx(g,.2,.14,.2,MAT.stoneD,q.x-q.W/2-.4+(k%3)*.18,.07+Math.floor(k/3)*.14,q.z+.1);
      }
      for(const r of (b.wing||[])){const q=wp(r),H2=1.5;
        bx(g,q.W,.12,q.D,MAT.stoneD,q.x,.06,q.z);bx(g,q.W-.14,H2,q.D-.14,MAT.cream,q.x,.12+H2/2,q.z);
        gab(g,q.W>=q.D?q.W:q.D,q.W>=q.D?q.D:q.W,.5,MAT.tile,.12+H2,q.x,q.z,q.W>=q.D?0:Math.PI/2);
        for(const sx of[-.28,.28])bx(g,.2,.26,.04,MAT.glass,q.x+sx*q.W*.5,.12+H2*.6,q.z+q.D/2-.06);
      }
    }
    if(b.work&&(b.work.kind==='up'||b.work.kind==='fix')){ // v56: impalcatura attorno alla casa mentre i costruttori lavorano: più traverse con l'avanzare dei lavori, e il materiale consegnato accatastato
      const hxw=b.hw*CS/2+.14,hzw=b.hh*CS/2+.14,pr=b.prog||0;
      for(const sx of[-1,1])for(const sz of[-1,1])bx(g,.07,1.5,.07,MAT.timber,hx+sx*hxw,.75,hz+sz*hzw);
      for(let k=0;k<=Math.min(3,Math.floor(pr*4));k++){const y=.4+k*.36;for(const sz of[-1,1])bx(g,hxw*2,.05,.05,MAT.timber,hx,y,hz+sz*hzw);for(const sx of[-1,1])bx(g,.05,.05,hzw*2,MAT.timber,hx+sx*hxw,y,hz);}
      const nw=Math.min(5,b.got.wood),ns=Math.min(5,b.got.stone);
      for(let k=0;k<nw;k++)bx(g,.5,.08,.1,MAT.timber,hx+hxw+.45,.06+Math.floor(k/3)*.1,hz-.3+(k%3)*.14);
      for(let k=0;k<ns;k++)bx(g,.16,.12,.16,MAT.stoneD,hx-hxw-.4+(k%3)*.18,.08+Math.floor(k/3)*.12,hz+.2);
    }
    const gg=new THREE.Group();gg.position.set(gx,0,gz);gg.scale.setScalar(asz===3?1:asz===2?.667:.36);garden(gg,b);
    const used=new Set();if(asz>1)for(let yy=0;yy<asz;yy++)for(let xx=0;xx<asz;xx++)used.add((anc[1]+yy)*N+anc[0]+xx);else used.add(anc[1]*N+anc[0]);
    const cells=new Set(b.gcells),extra=[];
    for(const c of b.gcells)if(!used.has(c))extra.push(c);
    for(const c of (b.ext||[])){cells.add(c);extra.push(c);}
    // la staccionata ricalca il giardino ma si interrompe lungo la casa e davanti al cancello
    const skip=new Set([b.door]);for(let yy=b.hy;yy<b.hy+b.hh;yy++)for(let xx=b.hx;xx<b.hx+b.hw;xx++)skip.add(yy*N+xx);
    const fm=b.pure?MAT.cream:MAT.timber;
    if(b.gfull!==false)fenceLoops(g,OL,fx,fz,fm);
    shopProps(gg,b);
    const sp=specOf(b);
    for(const c of extra){const e2=new THREE.Group();e2.position.set(Sim.cx2w(c%N)-fx,0,Sim.cy2w((c/N)|0)-fz);{const ct=OL.cut.get(c);if(ct){e2.position.x-=Math.sign(ct[0])*CS*.2;e2.position.z-=Math.sign(ct[1])*CS*.2;}}if(sp)specCell(e2,sp,c,b);else if(b.pure){const q=(c*7+b.id)%5;if(q===0){cyl(e2,.04,.06,.4,6,MAT.timber,0,.2,0);sph(e2,.22,MAT.leaf2,0,.55,0,1,.9,1);}else if(q<3)sph(e2,.15,MAT.leaf2,0,.14,0,1.2,.8,1.2);}else if(b.crop==='herd'){sph(e2,.12,MAT.wool,0,.2,0,1.2,.9,1);}else if(b.crop==='eggs'){sph(e2,.12,MAT.hen,0,.18,0,1,.9,1.3);sph(e2,.06,MAT.henR,0,.3,.08);}else if(b.crop==='wood'){cyl(e2,.09,.09,.5,7,MAT.log,-.1,.1,0,0,Math.PI/2);cyl(e2,.09,.09,.5,7,MAT.logD,.1,.1,.05,0,Math.PI/2);cyl(e2,.09,.09,.5,7,MAT.log,0,.26,.02,0,Math.PI/2);}else{for(const rz of[-.15,.15]){bx(e2,.5,.1,.14,MAT.soil,0,.05,rz);for(let k=-1;k<=1;k++){const m=(k+(rz>0?1:0)+b.id+c)%3===0?MAT.carrot:(k%2?MAT.leaf:MAT.leaf2);sph(e2,.09,m,k*.18,.18,rz,1,1.1,1);}}}
      if(b.pure&&!sp){const fl=[MAT.flower1,MAT.flower2,MAT.flower3];sph(e2,.07,fl[(c+b.id)%3],-.24,.13,-.24);sph(e2,.07,fl[(c+b.id+1)%3],.24,.13,.24);}g.add(e2);}
    g.add(gg);return g;},
  wood(b){const g=new THREE.Group();
    bx(g,3,1.3,2.6,MAT.log,-.2,.65,-.2);gable(g,3.2,2.6,1.0,MAT.thatch,1.3);g.children[g.children.length-1].position.x+=-.2;g.children[g.children.length-2].position.x+=-.2;
    bx(g,.5,.8,.06,MAT.door,-.2,.4,1.12);
    for(let i=0;i<3;i++)for(let j=0;j<=i;j++)cyl(g,.16,.16,1.5,7,MAT.logD,1.3+(j-i*.5)*.34,.17+i*.29,.9,Math.PI/2,0);
    cyl(g,.35,.4,.45,8,MAT.log,1.2,.22,-1.2);bx(g,.08,.5,.08,MAT.timber,1.2,.7,-1.2);return g;},
  quarry(b){const g=new THREE.Group();
    bx(g,3.6,.2,3.6,MAT.stoneD,0,.1,0);
    bx(g,1.4,.9,1.1,MAT.stone,-.8,.65,-.6,.2);bx(g,1.0,.6,1.2,MAT.stone,.6,.5,-.9,-.3);bx(g,1.2,.5,.9,MAT.stoneD,-.5,.45,.9,.1);bx(g,.7,.5,.7,MAT.stone,-.8,1.35,-.6,.5);
    bx(g,.15,2.3,.15,MAT.timber,1.2,1.25,1.0);bx(g,2.1,.15,.15,MAT.timber,.3,2.3,1.0);cyl(g,.02,.02,1.2,4,MAT.timber,-.6,1.7,1.0);bx(g,.4,.4,.4,MAT.stone,-.6,1.0,1.0);return g;},
  store(b){const g=new THREE.Group();
    if(b.center){
      for(const x of[-1.9,-.95,0,.95,1.9]){bx(g,.1,.9,.1,MAT.timber,x,.45,-1.9);if(Math.abs(x)>1.5)bx(g,.1,.9,.1,MAT.timber,x,.45,1.9);bx(g,.1,.9,.1,MAT.timber,-1.9,.45,x);bx(g,.1,.9,.1,MAT.timber,1.9,.45,x);}
      for(const y of[.35,.7]){bx(g,3.9,.07,.07,MAT.timber,0,y,-1.9);bx(g,.4,.07,.07,MAT.timber,-1.7,y,1.9);bx(g,.4,.07,.07,MAT.timber,1.7,y,1.9);bx(g,.07,.07,3.9,MAT.timber,-1.9,y,0);bx(g,.07,.07,3.9,MAT.timber,1.9,y,0);}
      const logs=new THREE.Group();logs.position.set(-1.0,0,1.0);
      for(let i=0;i<3;i++)for(let j=0;j<=i;j++)cyl(logs,.16,.16,1.3,7,MAT.logD,(j-i*.5)*.34,.17+i*.29,0,Math.PI/2,0);
      g.add(logs);
      const stones=new THREE.Group();stones.position.set(1.0,0,1.0);
      bx(stones,.6,.4,.5,MAT.stone,0,.2,0,.3);bx(stones,.5,.35,.5,MAT.stoneD,.5,.17,.2,.8);bx(stones,.5,.4,.4,MAT.stone,-.1,.55,.05,.1);bx(stones,.4,.3,.4,MAT.stoneD,.3,.5,-.1,.5);
      g.add(stones);g.userData.logs=logs;g.userData.stones=stones;
      if(b.stage===0){
        for(const q of[-1,1])bx(g,.08,1.0,.08,MAT.timber,q*.8,.5,-1.1);
        bx(g,1.9,.08,1.2,MAT.thatch,0,1.05,-1.2).rotation.x=.2;bx(g,1.5,.3,.5,MAT.log,0,.2,-1.4);
      }else{
        const w=b.stage===2?2.8:1.9,d=b.stage===2?1.5:1.2,hh=b.stage===2?1.6:1.2;
        bx(g,w,hh,d,MAT.plaster,0,hh/2,-1.1);bx(g,w+.08,.1,d+.08,MAT.timber,0,hh,-1.1);
        gable(g,w+.2,d,.8,b.stage===2?MAT.tile:MAT.thatch,hh);
        g.children[g.children.length-1].position.z+=-1.1;g.children[g.children.length-2].position.z+=-1.1;
        bx(g,.35,.6,.06,MAT.door,0,.3,-.48);
        if(b.stage===2){bx(g,.7,2.4,.7,MAT.stone,1.5,1.2,-1.5);cone(g,.6,.9,4,MAT.slate,1.5,2.85,-1.5,Math.PI/4);}
      }
      cyl(g,.03,.03,2.0,5,MAT.timber,0,1.0,1.9);bx(g,.5,.3,.03,MAT.red,.28,1.8,1.9);
      return g;}
    // v177.3: capannone aperto sul davanti: pavimento, parete di fondo e pareti basse ai lati, tettoia sul retro; le merci stanno dentro (vedi animYard)
    bx(g,3.5,.1,3.0,MAT.stoneD,0,.05,0);
    bx(g,3.5,1.7,.12,MAT.logD,0,.95,-1.45);
    for(const sx of[-1,1]){bx(g,.12,.9,3.0,MAT.logD,sx*1.68,.55,0);bx(g,.14,1.8,.14,MAT.timber,sx*1.68,.95,1.45);bx(g,.14,1.6,.14,MAT.timber,sx*1.68,.85,.1);}
    bx(g,3.8,.12,1.6,MAT.tile,0,1.8,-.65).rotation.x=.16;
    bx(g,3.6,.12,.14,MAT.timber,0,1.7,.1);
    bx(g,3.6,.1,.1,MAT.timber,0,1.5,1.45);
    cyl(g,.03,.03,1.0,5,MAT.timber,1.68,2.3,1.45);bx(g,.4,.26,.03,MAT.red,1.9,2.55,1.45);
    return g;},
  chapel(b){const g=new THREE.Group();
    bx(g,2.2,1.7,2.8,MAT.stone,0,.85,.1);bx(g,2.4,.18,3.0,MAT.stoneD,0,.09,.1);
    gab(g,2.4,2.8,1.1,MAT.tile,1.7,0,.1);
    bx(g,.9,.9,.5,MAT.stone,0,2.9,-1.1);gab(g,1.0,.5,.35,MAT.tile,3.35,0,-1.1);
    bx(g,.34,.36,.06,MAT.glass,0,2.95,-.84);bx(g,.06,.45,.06,MAT.gold,0,4.0,-1.1);bx(g,.3,.06,.06,MAT.gold,0,4.12,-1.1);
    bx(g,.6,1.0,.06,MAT.door,0,.5,1.53);for(const sx of[-1,1])bx(g,.06,.6,.3,MAT.glass,sx*1.12,1.1,.2);
    return g;},
  parish(b){const g=new THREE.Group();
    bx(g,3.2,2.6,5.6,MAT.stone,0,1.3,.4);bx(g,3.4,.2,5.8,MAT.stoneD,0,.1,.4);
    gab(g,3.5,5.6,1.6,MAT.slate,2.6,0,.4);
    cyl(g,1.1,1.2,2.4,8,MAT.stone,0,1.2,-3.1);cone(g,1.35,1.2,8,MAT.slate,0,3.0,-3.1);
    bx(g,2.0,5.0,2.0,MAT.stone,-2.7,2.5,2.2);cone(g,1.6,3.0,4,MAT.slate,-2.7,6.5,2.2,Math.PI/4);
    bx(g,.1,.9,.1,MAT.gold,-2.7,8.45,2.2);bx(g,.45,.1,.1,MAT.gold,-2.7,8.6,2.2);
    bx(g,.5,.8,.06,MAT.glass,-2.7,4.2,3.22);
    bx(g,1.0,1.6,.06,MAT.door,0,.8,3.23);
    for(const sx of[-1,1])for(const z of[-.8,.6,2.0])bx(g,.06,1.0,.4,MAT.glass,sx*1.62,1.6,z);
    for(const sx of[-1,1])for(const z of[-1.6,.2,2.0])bx(g,.3,1.5,.3,MAT.stoneD,sx*1.7,.75,z);
    return g;},
  abbey(b){const g=new THREE.Group();
    // chiesa abbaziale (asse z), transetto, campanile alla crociera, chiostro a est
    bx(g,3.6,3.2,8.4,MAT.stone,0,1.6,-.4);bx(g,3.8,.22,8.6,MAT.stoneD,0,.11,-.4);
    gab(g,3.9,8.4,1.8,MAT.slate,3.2,0,-.4);
    bx(g,8.6,3.0,3.0,MAT.stone,0,1.5,-1.6);gab(g,3.3,8.8,1.5,MAT.slate,3.0,0,-1.6).rotation.y=Math.PI/2;
    bx(g,2.2,6.2,2.2,MAT.stone,0,3.1,-1.6);cone(g,1.8,3.4,4,MAT.slate,0,7.9,-1.6,Math.PI/4);
    bx(g,.1,1.0,.1,MAT.gold,0,10.1,-1.6);bx(g,.5,.1,.1,MAT.gold,0,10.3,-1.6);
    cyl(g,1.5,1.7,3.0,8,MAT.stone,0,1.5,-5.6);cone(g,1.8,1.4,8,MAT.slate,0,3.7,-5.6);
    bx(g,1.2,2.0,.08,MAT.door,0,1.0,3.85);bx(g,.9,.9,.06,MAT.glass,0,2.7,3.82);
    for(const sx of[-1,1])for(const z of[-2.8,-.5,1.8,3.0])bx(g,.06,1.2,.4,MAT.glass,sx*1.82,2.0,z);
    // chiostro
    const cx=4.0,cz=1.6;
    bx(g,.2,1.6,4.2,MAT.plaster,cx+2.2,.8,cz);bx(g,4.6,1.6,.2,MAT.plaster,cx,.8,cz+2.1);bx(g,4.6,1.6,.2,MAT.plaster,cx,.8,cz-2.1);
    bx(g,.2,1.6,4.2,MAT.plaster,cx-2.2,.8,cz);
    bx(g,4.6,.12,4.4,MAT.tile,cx,1.7,cz);bx(g,3.8,.14,3.4,MAT.leaf,cx,.08,cz);
    cyl(g,.35,.4,.5,8,MAT.stone,cx,.25,cz);cyl(g,.25,.25,.1,8,MAT.fount,cx,.5,cz);
    // dormitorio a nord-est
    bx(g,3.0,2.4,6.0,MAT.plaster,5.6,1.2,-3.6);gab(g,3.3,6.0,1.2,MAT.tile,2.4,5.6,-3.6);
    for(const z of[-5.5,-4,-2.5])bx(g,.4,.5,.06,MAT.glass,4.1,1.5,z);
    return g;},
  cathedral(b){const g=new THREE.Group();
    // navata (asse z, porta a +z), transetto, abside, due torri a ovest, guglia alla crociera
    bx(g,4.6,4.6,12.6,MAT.stone,0,2.3,-.4);bx(g,4.8,.25,12.8,MAT.stoneD,0,.12,-.4);
    for(const sx of[-1,1])bx(g,1.6,2.8,12.6,MAT.stone,sx*3.1,1.4,-.4);
    for(const sx of[-1,1])gab(g,1.7,12.6,.7,MAT.slate,2.8,sx*3.1,-.4);
    gab(g,5.0,12.6,2.4,MAT.slate,4.6,0,-.4);
    bx(g,13.0,4.4,3.6,MAT.stone,0,2.2,-3.2);gab(g,3.9,13.2,2.2,MAT.slate,4.4,0,-3.2).rotation.y=Math.PI/2;
    cyl(g,2.4,2.6,4.4,10,MAT.stone,0,2.2,-8.6);cone(g,2.7,2.4,10,MAT.slate,0,5.6,-8.6);
    for(let i=0;i<5;i++){const a=i*Math.PI/4;cyl(g,.45,.5,2.8,6,MAT.stoneD,Math.cos(a)*2.9,1.4,-8.6-Math.sin(a)*2.9);}
    // torri di facciata
    for(const sx of[-1,1]){bx(g,2.8,9.0,2.8,MAT.stone,sx*3.0,4.5,7.4);bx(g,3.0,.25,3.0,MAT.stoneD,sx*3.0,9.0,7.4);
      bx(g,1.8,2.6,1.8,MAT.stone,sx*3.0,10.3,7.4);cone(g,1.55,5.0,4,MAT.slate,sx*3.0,13.1,7.4,Math.PI/4);
      bx(g,.12,1.0,.12,MAT.gold,sx*3.0,16.1,7.4);bx(g,.5,.12,.12,MAT.gold,sx*3.0,16.3,7.4);
      bx(g,.5,1.5,.06,MAT.glass,sx*3.0,6.5,8.83);bx(g,.5,1.1,.06,MAT.glass,sx*3.0,10.3,8.33);}
    // facciata: portali e rosone
    bx(g,2.6,5.4,1.4,MAT.stone,0,2.7,7.6);bx(g,1.4,2.8,.1,MAT.door,0,1.4,8.35);
    for(const sx of[-1,1])bx(g,.9,2.0,.1,MAT.door,sx*3.0,1.0,8.83);
    cyl(g,.9,.9,.1,16,MAT.glass,0,5.0,8.35,Math.PI/2);cyl(g,.35,.35,.12,10,MAT.gold,0,5.0,8.36,Math.PI/2);
    gab(g,2.9,1.6,1.5,MAT.slate,5.4,0,7.6);
    // guglia centrale
    bx(g,2.0,3.2,2.0,MAT.stone,0,6.2,-3.2);cone(g,1.55,7.0,4,MAT.slate,0,11.3,-3.2,Math.PI/4);
    bx(g,.14,1.2,.14,MAT.gold,0,15.4,-3.2);bx(g,.6,.14,.14,MAT.gold,0,15.6,-3.2);
    // contrafforti
    for(const sx of[-1,1])for(const z of[-5,-2.5,0,2.5,5])bx(g,.4,2.4,.5,MAT.stoneD,sx*4.1,1.2,z);
    for(const sx of[-1,1])for(const z of[-3.5,-1.2,1.0,3.2,5.4])bx(g,.06,1.6,.5,MAT.glass,sx*3.92,1.5,z);
    return g;},
  church(b){const g=new THREE.Group();
    bx(g,3.4,2.6,5.0,MAT.stone,0,1.3,.5);gable(g,3.4,5.0,1.5,MAT.slate,2.6);g.children[g.children.length-1].position.z+=.5;g.children[g.children.length-2].position.z+=.5;
    bx(g,1.8,4.6,1.8,MAT.stone,0,2.3,-2.4);cone(g,1.4,2.6,4,MAT.slate,0,5.9,-2.4,Math.PI/4);
    bx(g,.1,.8,.1,MAT.gold,0,7.5,-2.4);bx(g,.45,.1,.1,MAT.gold,0,7.65,-2.4);
    bx(g,.8,1.3,.06,MAT.door,0,.65,3.02);for(const sx of[-1,1])for(const z of[0.2,1.8])bx(g,.06,.9,.35,MAT.glass,sx*1.72,1.5,z);
    bx(g,.4,.9,.06,MAT.glass,0,3.4,-1.48);return g;},
  school(b){const g=new THREE.Group();
    bx(g,3.2,1.5,2.4,MAT.plaster,0,.75,.2);bx(g,3.3,.22,2.5,MAT.stoneD,0,.11,.2);
    gable(g,3.4,2.5,1.1,MAT.tile,1.5);g.children[g.children.length-1].position.z+=.2;g.children[g.children.length-2].position.z+=.2;
    bx(g,.7,1.0,.7,MAT.timber,-1.1,2.1,-.4);cone(g,.55,.6,4,MAT.tile,-1.1,3.0,-.4,Math.PI/4);bx(g,.16,.2,.16,MAT.gold,-1.1,2.25,-.4);
    bx(g,.55,1.0,.06,MAT.door,0,.5,1.43);for(const sx of[-1,1])bx(g,.4,.45,.06,MAT.glass,sx*1.0,.95,1.43);
    for(const sx of[-.9,.9]){bx(g,.9,.07,.3,MAT.timber,sx,.3,1.85);bx(g,.07,.3,.07,MAT.timber,sx-.4,.15,1.85);bx(g,.07,.3,.07,MAT.timber,sx+.4,.15,1.85);}
    bx(g,.06,.7,.06,MAT.timber,1.5,.35,1.7);bx(g,.5,.3,.05,MAT.cloth,1.5,.8,1.7);
    return g;},
  surgeon(b){const g=new THREE.Group();
    bx(g,3.0,1.3,2.3,MAT.plaster,0,.65,.1);bx(g,3.1,.2,2.4,MAT.stoneD,0,.1,.1);
    gable(g,3.2,2.4,1.0,MAT.slate,1.3);g.children[g.children.length-1].position.z+=.1;g.children[g.children.length-2].position.z+=.1;
    bx(g,.55,1.0,.06,MAT.door,-.5,.5,1.28);
    for(const sx of[.6,1.1])bx(g,.4,.45,.06,MAT.glass,sx,.95,1.28);
    chim(g,1.0,2.0,-.5,.6);
    // palo del barbiere-cerusico: strisce rosse e bianche, come l'insegna di chi curava le ferite
    for(let k=0;k<7;k++)cyl(g,.09,.09,.2,8,k%2?MAT.red:(MAT.white||MAT.cream),1.75,.28+k*.2,1.5);
    sph(g,.13,MAT.red,1.75,1.75,1.5,1,1,1);
    // panca con bende e un catino
    bx(g,.9,.12,.4,MAT.timber,-1.0,.3,1.7);cyl(g,.16,.12,.14,10,MAT.stoneD,-.8,.44,1.7);bx(g,.3,.06,.18,MAT.white||MAT.cream,-1.2,.38,1.7);
    return g;},
  herbalist(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.7,MAT.plaster,0,.55,0);bx(g,2.1,.1,1.8,MAT.timber,0,1.1,0);gab(g,2.3,1.5,.7,MAT.thatch,1.1,0,0);bx(g,.5,.8,.06,MAT.door,0,.4,.88);
    bx(g,.35,.4,.06,MAT.glass,.65,.8,.88);chim(g,.3,1.9,-.4,.4);
    // mazzi d'erbe appesi ad essiccare sotto la gronda, orto di erbe medicinali e mortaio
    for(const x of[-.7,-.3,.4])bx(g,.12,.4,.1,MAT.leaf,x,.95,.95);bx(g,2.0,.06,.06,MAT.timber,0,1.1,.95);
    for(const sx of[-.6,.6]){bx(g,.7,.12,.5,MAT.soil,sx,.08,1.5);for(let k=0;k<3;k++)sph(g,.1,k%2?MAT.leaf2:MAT.leaf,sx-.22+k*.22,.22,1.5,1,1.1,1);}
    cyl(g,.18,.14,.15,8,MAT.stone,1.6,.15,1.4);
    return g;},
  infirmary(b){const g=new THREE.Group();
    bx(g,3.2,1.4,2.4,MAT.plaster,0,.7,.2);bx(g,3.3,.2,2.5,MAT.stoneD,0,.1,.2);
    gable(g,3.4,2.5,1.0,MAT.slate,1.4);g.children[g.children.length-1].position.z+=.2;g.children[g.children.length-2].position.z+=.2;
    bx(g,.55,1.0,.06,MAT.door,0,.5,1.43);bx(g,.16,.7,.05,MAT.red,0,1.7,1.45);bx(g,.6,.16,.05,MAT.red,0,1.7,1.45);
    for(const sx of[-1,1])bx(g,.4,.45,.06,MAT.glass,sx*1.0,.95,1.43);
    chim(g,1.1,2.1,-.5,.6);
    for(const sx of[-1,0,1]){bx(g,.7,.12,.5,MAT.soil,sx*.9,.08,1.95);for(let k=0;k<3;k++)sph(g,.11,k%2?MAT.leaf2:MAT.leaf,sx*.9-.22+k*.22,.24,1.95,1,1.1,1);}
    bx(g,.06,.7,.06,MAT.timber,1.7,.35,1.9);bx(g,.5,.3,.05,MAT.white||MAT.cream,1.7,.8,1.9);bx(g,.1,.22,.06,MAT.red,1.7,.8,1.93);bx(g,.22,.08,.06,MAT.red,1.7,.8,1.93);
    return g;},
  cemetery(b){const g=new THREE.Group();
    const dw=b.w*CS,dh=b.h*CS,hw=dw/2-.1,hh=dh/2-.1;
    for(let x=-hw;x<=hw+.01;x+=.7){bx(g,.08,.5,.08,MAT.timber,x,.25,-hh);bx(g,.08,.5,.08,MAT.timber,x,.25,hh);}
    for(let z=-hh;z<=hh+.01;z+=.7){bx(g,.08,.5,.08,MAT.timber,-hw,.25,z);bx(g,.08,.5,.08,MAT.timber,hw,.25,z);}
    for(const y of[.2,.4]){bx(g,dw-.2,.05,.05,MAT.timber,0,y,-hh);bx(g,dw-.2,.05,.05,MAT.timber,0,y,hh);bx(g,.05,.05,dh-.2,MAT.timber,-hw,y,0);bx(g,.05,.05,dh-.2,MAT.timber,hw,y,0);}
    bx(g,.1,1.1,.1,MAT.stoneD,0,.55,0);bx(g,.5,.1,.1,MAT.stoneD,0,.85,0);
    const gv=[];const cols=Math.max(2,Math.floor((dw-.8)/.7)),rows=Math.max(1,Math.floor((dh-.8)/.7));
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const x=-dw/2+.55+i*((dw-1.1)/Math.max(1,cols-1)),z=-dh/2+.55+j*((dh-1.1)/Math.max(1,rows-1));
      if(Math.abs(x)<.45&&Math.abs(z)<.45)continue;
      const st=new THREE.Group();st.position.set(x,0,z);
      const cross=(i+j*3+b.id)%3===0;
      if(cross){bx(st,.08,.45,.08,MAT.stone,0,.22,0);bx(st,.3,.08,.08,MAT.stone,0,.34,0);}else{bx(st,.28,.4,.09,MAT.stone,0,.2,0);}
      bx(st,.34,.04,.5,MAT.soil,0,.02,.3);
      st.visible=false;g.add(st);gv.push(st);}
    cone(g,.3,1.5,6,MAT.leaf2,-dw/2+.3,.75,-dh/2+.3);cone(g,.3,1.5,6,MAT.leaf2,dw/2-.3,.75,-dh/2+.3);
    g.userData.gv=gv;return g;},
  well(b){const g=new THREE.Group();
    cyl(g,.6,.66,.6,12,MAT.stone,0,.3,0);cyl(g,.45,.45,.05,12,MAT.water,0,.58,0);
    bx(g,.1,1.3,.1,MAT.timber,-.55,.95,0);bx(g,.1,1.3,.1,MAT.timber,.55,.95,0);bx(g,1.3,.1,.1,MAT.timber,0,1.6,0);
    gable(g,1.1,1.0,.4,MAT.thatch,1.62);cyl(g,.015,.015,.5,4,MAT.timber,0,1.3,0);cyl(g,.1,.08,.14,8,MAT.logD,0,1.02,0);return g;},
  stall(b){const g0=new THREE.Group(),g=new THREE.Group();g.scale.setScalar(.86);g0.add(g);  // v31.1: il banco sta in 2×2 celle, più piccolo delle case
    bx(g,1.4,.1,.8,MAT.log,0,.55,0);bx(g,1.3,.5,.1,MAT.logD,0,.25,.3);bx(g,1.3,.5,.1,MAT.logD,0,.25,-.3);
    for(const sx of[-1,1])for(const sz of[-1,1])bx(g,.07,1.35,.07,MAT.timber,sx*.65,.68,sz*.4);
    const aw=b.shop?MAT.gold:(b.id%2)?MAT.red:MAT.blue;  // v204: il banco di bottega ha il telo dorato e sul bancone i prodotti della bottega
    for(let k=0;k<4;k++)bx(g,.36,.05,1.0,k%2?MAT.cream:aw,-.54+k*.36,1.42-k*0,0).rotation.x=0;
    if(b.shop){bx(g,.3,.2,.3,MAT.iron,-.4,.7,0);bx(g,.3,.2,.3,MAT.cloth,0,.7,0);bx(g,.3,.2,.3,MAT.flour,.4,.7,0);bx(g,.5,.2,.04,MAT.gold,0,1.15,.52);return g0;}
    bx(g,.3,.2,.3,MAT.veg,-.4,.7,0);bx(g,.3,.2,.3,MAT.egg,0,.7,0);bx(g,.3,.2,.3,MAT.grain,.4,.7,0);return g0;},
  mine(b){const g=new THREE.Group();
    bx(g,3.6,.18,3.6,MAT.stoneD,0,.09,0);
    bx(g,2.0,1.6,1.4,MAT.stone,-.4,.8,-1.0);bx(g,1.0,1.0,.2,MAT.door,-.4,.5,-.28);
    bx(g,.12,1.2,.12,MAT.timber,-.95,.7,-.2);bx(g,.12,1.2,.12,MAT.timber,.15,.7,-.2);bx(g,1.4,.12,.14,MAT.timber,-.4,1.3,-.2);
    for(let k=0;k<3;k++)bx(g,.6,.3,.5,MAT.rust,1.1+k*.15,.18+k*.3,.9-k*.2,k);
    bx(g,.8,.3,.5,MAT.log,1.0,.2,-.2);cyl(g,.18,.18,.08,8,MAT.iron,1.0,.38,-.2);
    bx(g,.1,2.0,.1,MAT.timber,1.4,1.0,-1.2);bx(g,.6,.1,.1,MAT.timber,1.2,2.0,-1.2);return g;},
  forester(b){const g=new THREE.Group();
    bx(g,2.2,1.2,1.8,MAT.log,-.2,.6,-.3);gable(g,2.4,1.8,.9,MAT.thatch,1.2);for(const k of[1,2]){const sl=g.children[g.children.length-k];sl.position.x+=-.2;sl.position.z+=-.3;}
    bx(g,.45,.8,.06,MAT.door,-.2,.4,.62);
    for(let k=0;k<4;k++){cone(g,.28,.7,5,MAT.leaf2,1.0+k*.28,.35,.9+(k%2)*.3,0);bx(g,.07,.18,.07,MAT.timber,1.0+k*.28,.1,.9+(k%2)*.3);}
    bx(g,.7,.2,.5,MAT.soil,1.2,.1,1.2);cyl(g,.03,.03,1.1,4,MAT.timber,1.9,.55,.2);bx(g,.4,.08,.08,MAT.iron,1.95,1.05,.2);return g;},
  granary(b){const g=new THREE.Group();
    // v177.3: granaio su palafitte, aperto sul davanti: piattaforma con pareti basse di graticcio e tetto di paglia; i sacchi stanno sul tavolato (vedi animYard)
    for(const sx of[-1.1,1.1])for(const sz of[-1.0,1.0])cyl(g,.12,.14,.55,6,MAT.stoneD,sx,.28,sz);
    bx(g,2.7,.1,2.5,MAT.timber,0,.58,0);
    bx(g,2.7,.75,.08,MAT.wattle,0,.98,-1.2);for(const sx of[-1,1])bx(g,.08,.75,2.5,MAT.wattle,sx*1.31,.98,0);
    for(const sx of[-1.3,1.3])for(const sz of[-1.15,1.15])bx(g,.1,1.45,.1,MAT.timber,sx,1.3,sz);
    gable(g,3.0,2.7,.9,MAT.thatch,2.0);
    bx(g,.8,.06,.7,MAT.timber,0,.3,1.55).rotation.x=.45;return g;},
  mill(b){const g=new THREE.Group();
    cyl(g,.9,1.2,2.6,10,MAT.plaster,0,1.3,0);cone(g,1.15,1.1,10,MAT.thatch,0,3.1,0,0);
    bx(g,.5,.8,.06,MAT.door,0,.4,1.18);
    const sails=new THREE.Group();sails.position.set(0,2.4,1.25);
    for(let k=0;k<4;k++){const arm=new THREE.Group();arm.rotation.z=k*Math.PI/2;bx(arm,.12,2.8,.08,MAT.timber,0,1.4,0);bx(arm,.7,1.7,.04,MAT.cream,.4,1.8,0);sails.add(arm);}
    g.add(sails);g.userData.sails=sails;
    bx(g,.5,.4,.5,MAT.flour,1.5,.2,.9);bx(g,.5,.4,.5,MAT.flour,1.7,.2,1.4);return g;},
  inn(b){const g=new THREE.Group();
    bx(g,3.4,1.4,2.2,MAT.plaster,-1.0,.7,0);bx(g,3.5,.1,2.3,MAT.timber,-1.0,1.4,0);bx(g,3.0,1.0,1.9,MAT.plaster,-1.0,1.95,0);
    for(const x of[-2.6,-1.0,.6]){bx(g,.1,2.4,.1,MAT.timber,x,1.2,1.15);}
    gable(g,3.6,2.4,1.0,MAT.tile,2.5);for(const k of[1,2]){g.children[g.children.length-k].position.x+=-1.0;}
    bx(g,.55,.9,.06,MAT.door,-1.0,.45,1.12);bx(g,.3,.35,.06,MAT.glass,-1.9,.8,1.12);bx(g,.3,.35,.06,MAT.glass,-.1,.8,1.12);bx(g,.3,.35,.06,MAT.glass,-1.5,1.9,.97);bx(g,.3,.35,.06,MAT.glass,-.5,1.9,.97);
    bx(g,.4,.9,.4,MAT.stoneD,-2.0,2.9,-.5);
    cyl(g,.03,.03,1.0,4,MAT.timber,.2,1.5,1.3);bx(g,.5,.4,.05,MAT.gold,.45,1.7,1.3);
    // stalla con cavalli
    bx(g,1.5,1.0,2.0,MAT.logD,2.7,.5,0);bx(g,1.7,.1,2.2,MAT.thatch,2.7,1.1,0).rotation.z=.12;bx(g,.9,.8,.06,MAT.door,2.7,.4,1.02);
    bx(g,.9,.5,.5,MAT.horse,2.7,.55,-.2);sph(g,.2,MAT.horse,3.2,.8,-.2);bx(g,.4,.35,.4,MAT.hay,2.2,.2,.7);return g;},
  sheepfold(b){const g=new THREE.Group();
    // v205.2: finito, intorno all'ovile c'è già la staccionata del recinto (mountPen) e le pecore del recinto: il modello non ripete né l'una né le altre
    const pen=b.state==='done'&&b.pen&&b.pen.length>0;
    if(!pen){
      for(const sx of[-1.7,1.7])for(let k=-1.7;k<=1.7;k+=.85){bx(g,.08,.5,.08,MAT.timber,sx,.25,k);bx(g,.08,.5,.08,MAT.timber,k,.25,sx);}
      for(const y of[.2,.4]){bx(g,3.5,.05,.05,MAT.timber,0,y,-1.7);bx(g,3.5,.05,.05,MAT.timber,0,y,1.7);bx(g,.05,.05,3.5,MAT.timber,-1.7,y,0);bx(g,.05,.05,3.5,MAT.timber,1.7,y,0);}
    }
    bx(g,1.3,.9,1.0,MAT.log,-.7,.45,-1.0);bx(g,1.5,.1,1.2,MAT.thatch,-.7,1.0,-1.0).rotation.z=.12;
    if(pen){bx(g,1.1,.16,.34,MAT.log,.7,.1,.9);bx(g,.9,.08,.26,MAT.hay,.7,.2,.9);bx(g,.5,.3,.4,MAT.hay,-1.2,.15,.1);}
    else for(const [px,pz,r] of[[.7,.3,.5],[-.3,.9,2],[1.0,-.6,1],[.1,.2,3],[-1.1,.3,.2]]){bx(g,.5,.32,.32,MAT.wool,px,.33,pz,r);sph(g,.12,MAT.timber,px+Math.cos(r)*.3,.38,pz-Math.sin(r)*.3);}
    return g;},
  plaza(b){const g=new THREE.Group();
    bx(g,5.8,.1,5.8,MAT.sand,0,.05,0);bx(g,4.6,.12,4.6,MAT.stone,0,.1,0);
    cyl(g,1.25,1.3,.5,16,MAT.stoneD,0,.35,0);cyl(g,1.05,1.05,.06,16,MAT.fount,0,.6,0);
    cyl(g,.18,.22,1.2,8,MAT.stone,0,1.1,0);cyl(g,.55,.45,.12,12,MAT.stone,0,1.7,0);cyl(g,.3,.3,.04,10,MAT.fount,0,1.78,0);
    for(const [x,z] of[[-2.2,-2.2],[2.2,2.2],[-2.2,2.2],[2.2,-2.2]]){bx(g,.5,.4,.5,MAT.stoneD,x,.3,z);sph(g,.22,MAT.flower1,x,.6,z);}
    for(const [x,z] of[[0,2.3],[0,-2.3]])bx(g,1.2,.25,.3,MAT.log,x,.25,z);return g;},
  flowers(b){const g=new THREE.Group();
    bx(g,1.5,.2,1.5,MAT.log,0,.1,0);bx(g,1.3,.1,1.3,MAT.soil,0,.22,0);
    const cols=[MAT.flower1,MAT.flower2,MAT.flower3];
    for(let k=0;k<7;k++)sph(g,.1,cols[(k+b.id)%3],-.45+(k%3)*.45,.35,-.4+((k/3)|0)*.4,1,1,1);return g;},
  swing(b){const g=new THREE.Group();
    bx(g,4.0,.12,3.4,MAT.leaf,0,.06,0);
    for(const sx of[-1,1]){bx(g,.14,2.2,.14,MAT.timber,sx*.9-.55,1.1,-.9,0).rotation.z=sx*.18;bx(g,.14,2.2,.14,MAT.timber,sx*.9-.55,1.1,-.9,0).rotation.z=-sx*.18;}
    bx(g,2.0,.14,.14,MAT.timber,-.55,2.15,-.9);
    for(const x of[-1.0,-.1]){bx(g,.04,1.6,.04,MAT.log,x,1.3,-.9);bx(g,.5,.07,.3,MAT.fw,x,.5,-.9);}
    bx(g,2.0,.08,.3,MAT.timber,.9,.45,.8).rotation.z=.12;cyl(g,.12,.16,.4,6,MAT.stoneD,.9,.2,.8);
    bx(g,1.2,.16,1.2,MAT.sand,-1.2,.1,1.0);bx(g,1.3,.1,.1,MAT.timber,-1.2,.2,.38);
    return g;},
  washhouse(b){const g=new THREE.Group();
    bx(g,3.0,.45,1.8,MAT.stone,0,.22,0);bx(g,2.6,.12,1.4,MAT.water,0,.46,0);
    for(const sx of[-1,1])for(const sz of[-1,1])bx(g,.14,1.6,.14,MAT.timber,sx*1.4,.8,sz*.85);
    gab(g,3.2,2.0,.7,MAT.tile,1.6,0,0);
    bx(g,.1,.1,2.0,MAT.timber,0,1.7,0);
    for(const x of[-.8,0,.8])bx(g,.4,.06,.7,MAT.stoneD,x,.5,-1.15);
    bx(g,.5,.35,.4,MAT.wattle,1.05,.2,1.2);cyl(g,.18,.14,.3,8,MAT.timber,-1.1,.15,1.2);
    return g;},
  games(b){const g=new THREE.Group();
    bx(g,6.0,.1,5.8,MAT.sand,0,.05,0);
    cyl(g,.12,.16,5.2,6,MAT.timber,-1.8,2.6,-1.2);bx(g,.5,.28,.3,MAT.meatM,-1.8,5.3,-1.2);bx(g,.7,.05,.7,MAT.timber,-1.8,5.1,-1.2);
    bx(g,.1,.9,.1,MAT.timber,1.3,.5,1.3);bx(g,.1,.9,.1,MAT.timber,2.6,.5,1.3);bx(g,2.2,.06,.06,MAT.cloth,1.95,.9,1.3);
    cyl(g,.04,.04,4.0,5,MAT.hay,0,.25,1.2,0,Math.PI/2);bx(g,.16,.5,.16,MAT.red,-1.4,.35,1.2);bx(g,.16,.5,.16,MAT.blue,1.4,.35,1.2);
    for(let i=0;i<6;i++){bx(g,.5,.35,.04,i%2?MAT.red:MAT.cream,-2.5+i*1.0,1.9,2.6);}bx(g,5.2,.04,.04,MAT.log,0,2.1,2.6);
    bx(g,.1,2.2,.1,MAT.timber,-2.7,1.1,2.6);bx(g,.1,2.2,.1,MAT.timber,2.7,1.1,2.6);
    bx(g,1.4,.5,.7,MAT.timber,2.0,.25,-2.0);bx(g,1.6,.1,.9,MAT.cloth,2.0,.55,-2.0);
    return g;},
  carousel(b){const g=new THREE.Group();
    cyl(g,2.4,2.5,.3,16,MAT.timber,0,.15,0);cyl(g,2.2,2.2,.1,16,MAT.cream,0,.33,0);
    cyl(g,.18,.18,3.4,8,MAT.gold,0,1.9,0);
    cyl(g,2.5,2.5,.18,16,MAT.red,0,3.55,0);cone(g,2.7,1.4,16,MAT.cloth,0,4.35,0);
    bx(g,.08,.5,.08,MAT.gold,0,5.3,0);sph(g,.12,MAT.gold,0,5.6,0);
    for(let i=0;i<6;i++){const a=i*Math.PI/3,x=Math.cos(a)*1.5,z=Math.sin(a)*1.5;
      cyl(g,.03,.03,2.9,5,MAT.gold,x,1.95,z);
      const hs=new THREE.Group();bx(hs,.7,.38,.22,i%2?MAT.horse:MAT.hen,0,0,0);bx(hs,.2,.45,.2,i%2?MAT.horse:MAT.hen,.35,.25,0);bx(hs,.22,.2,.2,MAT.horse,.5,.4,0);bx(hs,.08,.35,.08,MAT.timber,-.2,-.3,.06);bx(hs,.08,.35,.08,MAT.timber,.2,-.3,.06);
      hs.position.set(x,1.1+(i%2)*.35,z);hs.rotation.y=-a+Math.PI/2;g.add(hs);}
    for(let i=0;i<8;i++){const a=i*Math.PI/4;bx(g,.06,.35,.06,i%2?MAT.red:MAT.cream,Math.cos(a)*2.45,3.25,Math.sin(a)*2.45);}
    return g;},
  statue(b){const g=new THREE.Group();
    bx(g,1.2,.4,1.2,MAT.stoneD,0,.2,0);bx(g,.8,.8,.8,MAT.stone,0,.8,0);
    cyl(g,.2,.3,.9,8,MAT.stone,0,1.65,0);sph(g,.2,MAT.stone,0,2.25,0);bx(g,.1,.8,.1,MAT.stone,.3,1.9,0).rotation.z=-.5;
    bx(g,.6,.02,.35,MAT.gold,0,.62,.41);return g;},
  farm(b){const g=new THREE.Group();
    bx(g,3.0,1.5,2.3,MAT.logD,-.2,.75,-.5);gable(g,3.2,2.3,1.2,MAT.tile,1.5);for(const k of[1,2]){const sl=g.children[g.children.length-k];sl.position.x+=-.2;sl.position.z+=-.5;}
    bx(g,.9,1.1,.06,MAT.door,-.2,.55,.68);cyl(g,.5,.55,2.0,10,MAT.plaster,1.35,1.0,-1.0);cone(g,.65,.7,10,MAT.tile,1.35,2.35,-1.0,0);
    cone(g,.45,.9,8,MAT.hay,-1.2,.45,1.2,0);cone(g,.4,.8,8,MAT.hay,-.6,.4,1.45,0);return g;},
  // v32: edifici lavorativi
  carpenter(b){const g=new THREE.Group();
    bx(g,2.8,1.4,2.0,MAT.logD,-.2,.7,-.6);for(const y of[.35,.7,1.05])bx(g,2.88,.05,2.08,MAT.timber,-.2,y,-.6);
    gab(g,3.0,2.2,.9,MAT.thatch,1.4,-.2,-.6);bx(g,.8,1.0,.06,MAT.door,-.2,.5,.42);bx(g,.22,.22,.06,MAT.glass,.85,.85,.42);
    for(const sx of[-1.2,1.1])bx(g,.1,1.1,.1,MAT.timber,sx,.55,1.55);
    bx(g,2.6,.08,1.1,MAT.thatch,-.05,1.15,1.3).rotation.x=-.14;
    for(let k=0;k<6;k++)bx(g,1.2,.07,.36,MAT.hay,.7,.1+k*.09,1.4);
    bx(g,.9,.08,.4,MAT.log,-.8,.55,1.45);for(const sx of[-1.15,-.45])bx(g,.07,.55,.07,MAT.timber,sx,.28,1.45);
    bx(g,.5,.05,.2,MAT.iron,-.8,.62,1.45);
    for(let i=0;i<3;i++)cyl(g,.17,.17,1.2,7,MAT.log,1.65,.17+(i===2?.28:0),-.2+(i%2)*.33-.15*(i===2?1:0),0,Math.PI/2);
    return g;},
  mason(b){const g=new THREE.Group();
    bx(g,3.0,.2,3.4,MAT.stoneD,0,.1,0);
    bx(g,2.4,1.3,1.6,MAT.stone,-.4,.85,-1.0);bx(g,2.5,.12,1.7,MAT.stoneD,-.4,1.5,-1.0);gab(g,2.6,1.7,.7,MAT.slate,1.56,-.4,-1.0);
    bx(g,.7,.95,.06,MAT.door,-.4,.58,-.18);
    for(const [x,z,s] of[[1.1,.4,.6],[1.35,.45,.5],[1.2,.3,.55],[-1.2,.9,.5],[-.6,1.0,.45]])bx(g,s,s*.8,s,MAT.stone,x,.2+s*.4,z,x);
    for(const sx of[-.3,.9]){bx(g,.1,2.0,.1,MAT.timber,sx,1.1,.9).rotation.z=sx<0?.18:-.18;}
    bx(g,1.3,.1,.1,MAT.timber,.3,2.0,.9);cyl(g,.015,.015,.8,4,MAT.timber,.5,1.55,.9);bx(g,.4,.3,.4,MAT.stone,.5,1.05,.9);
    bx(g,.8,.5,.5,MAT.stone,-1.3,.45,1.2);bx(g,.06,.5,.06,MAT.iron,-1.1,.9,1.2);bx(g,.3,.06,.06,MAT.iron,-1.1,1.15,1.2);
    return g;},
  smithy(b){const g=new THREE.Group();
    bx(g,2.7,1.45,2.0,MAT.stone,-.1,.72,-.6);bx(g,2.8,.1,2.1,MAT.timber,-.1,1.45,-.6);gab(g,2.9,2.2,.8,MAT.slate,1.5,-.1,-.6);
    bx(g,.9,.9,.06,MAT.door,-.9,.45,.42);
    bx(g,.8,2.5,.8,MAT.stoneD,.9,1.25,-.9);bx(g,.95,.14,.95,MAT.stone,.9,2.55,-.9);
    bx(g,.8,.7,.7,MAT.stoneD,1.0,.35,.2);bx(g,.5,.16,.4,MAT.fire,1.0,.78,.2);
    bx(g,.55,.3,.35,MAT.iron,.1,.58,1.0);bx(g,.24,.25,.24,MAT.logD,.1,.28,1.0);bx(g,.12,.12,.12,MAT.iron,.38,.7,1.0);
    bx(g,.8,.4,.55,MAT.iron,-1.1,.2,1.25);bx(g,.3,.25,.3,MAT.rust,-.5,.15,1.3);
    for(const sx of[-.4,-.1])bx(g,.04,.6,.04,MAT.timber,sx,.8,.9);
    return g;},
  bakery(b){const g=new THREE.Group();
    bx(g,2.6,1.3,2.0,MAT.plaster,-.2,.65,-.6);for(const sx of[-1.4,.95])bx(g,.1,1.3,2.1,MAT.timber,sx,.65,-.6);
    bx(g,2.7,.1,2.1,MAT.timber,-.2,1.3,-.6);gab(g,2.8,2.2,.85,MAT.tile,1.35,-.2,-.6);
    bx(g,.6,.95,.06,MAT.door,-.7,.48,.42);bx(g,.4,.4,.06,MAT.glass,.2,.8,.42);
    sph(g,.8,MAT.stoneD,1.45,.6,.4,1.1,.85,1.1);bx(g,.36,.3,.06,MAT.fire,1.45,.42,1.1);chim(g,1.45,1.5,.35,.8);
    bx(g,1.3,.08,.6,MAT.log,-.4,.62,1.2);for(const sx of[-.95,.15])bx(g,.07,.62,.07,MAT.timber,sx,.31,1.2);
    for(let k=0;k<4;k++)sph(g,.13,MAT.hay,-.8+k*.32,.78,1.2,1.3,.7,.9);
    bx(g,.5,.35,.05,MAT.gold,-.7,1.15,.45);
    for(const sx of[1.1,1.7])bx(g,.4,.4,.4,MAT.flour,sx,.2,-1.5);
    return g;},
  hammer(b){const g=new THREE.Group();
    bx(g,2.6,1.2,2.0,MAT.stone,-.8,.6,-1.0);bx(g,2.7,.1,2.1,MAT.timber,-.8,1.2,-1.0);gab(g,2.9,1.8,.8,MAT.tile,1.1,-.8,-1.0);bx(g,.6,.9,.06,MAT.door,-1.2,.45,.02);
    // ruota ad acqua, albero a camme, maglio di legno e incudine
    cyl(g,.9,.9,.2,14,MAT.timber,1.2,.9,-.6,0,Math.PI/2);cyl(g,.12,.12,.9,8,MAT.iron,1.2,.9,-.6,0,Math.PI/2);
    bx(g,1.6,.14,.14,MAT.timber,.3,1.3,1.1);bx(g,.4,.3,.3,MAT.iron,-.5,1.3,1.1);bx(g,.06,1.1,.06,MAT.timber,.9,.55,1.1);bx(g,.6,.4,.4,MAT.iron,-.5,.2,1.1);
    return g;},
  blastfurnace(b){const g=new THREE.Group();
    bx(g,2.2,2.4,2.2,MAT.stone,-.4,1.2,-1.1);bx(g,1.2,.3,1.2,MAT.stone,-.4,2.55,-1.1);chim(g,.5,3.3,-.4,-1.1);bx(g,.5,.5,.06,MAT.iron,-.4,.6,.05);
    // mantici azionati da una ruota ad acqua e barre di ferro in fila
    cyl(g,.8,.8,.2,14,MAT.timber,1.4,.8,-.6,0,Math.PI/2);bx(g,1.0,.6,.7,MAT.timber,.9,.4,.8);for(let i=0;i<4;i++)bx(g,1.2,.08,.1,MAT.iron,2.0,.15+i*.1,1.4);
    return g;},
  spinnery(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.6,MAT.plaster,-.5,.5,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.5,1.0,-.8);gab(g,2.3,1.6,.65,MAT.thatch,1.1,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);
    // ruote da filare, matasse di filo sulle pertiche e balle di lana
    for(const x of[.5,1.4]){cyl(g,.35,.35,.06,12,MAT.timber,x,.55,1.1,0,Math.PI/2);cyl(g,.04,.04,.5,6,MAT.timber,x,.3,1.1);bx(g,.5,.06,.06,MAT.timber,x,.2,1.1);}
    bx(g,.06,1.1,.06,MAT.timber,2.3,.55,1.0);bx(g,.06,1.1,.06,MAT.timber,3.1,.55,1.0);bx(g,1.0,.05,.05,MAT.timber,2.7,1.1,1.0);
    for(let i=0;i<4;i++)cyl(g,.1,.1,.4,6,MAT.plaster,2.4+i*.2,.85,1.0);sph(g,.35,MAT.plaster,2.6,.3,1.9,1.2,.8,1);
    return g;},
  weaver(b){const g=new THREE.Group();
    bx(g,2.7,1.2,2.0,MAT.wattle,-.2,.6,-.6);for(const x of[-1.1,-.4,.3,1.0])bx(g,.07,1.2,2.04,MAT.timber,x-.0,.6,-.6);
    gab(g,2.9,2.2,.85,MAT.thatch,1.2,-.2,-.6);bx(g,.6,.95,.06,MAT.door,-.9,.48,.42);bx(g,.4,.4,.06,MAT.glass,.3,.75,.42);
    // telaio all'aperto con tessuti a strisce
    for(const sx of[.9,1.9])bx(g,.1,1.5,.1,MAT.timber,sx,.75,1.2);bx(g,1.2,.1,.1,MAT.timber,1.4,1.5,1.2);bx(g,1.2,.1,.1,MAT.timber,1.4,.3,1.2);
    for(let k=0;k<6;k++)bx(g,.14,1.1,.04,k%2?MAT.red:MAT.blue,1.0+k*.18,.9,1.2);
    for(const [x,z] of[[-1.5,1.0],[-1.0,1.3],[-1.35,1.5]])sph(g,.3,MAT.wool,x,.3,z,1,.8,1);
    return g;},
  retting(b){const g=new THREE.Group();
    bx(g,2.2,1.1,1.8,MAT.wattle,-.6,.55,-.9);for(const x of[-1.4,-.6,.2])bx(g,.07,1.1,1.84,MAT.timber,x,.55,-.9);
    gab(g,2.4,1.9,.75,MAT.thatch,1.1,-.6,-.9);bx(g,.55,.85,.06,MAT.door,-.9,.42,.02);
    // vasca per la macerazione, steli in fascio e fibra stesa ad asciugare
    bx(g,1.7,.35,1.1,MAT.logD,1.0,.18,1.0);bx(g,1.5,.05,.9,MAT.water,1.0,.33,1.0);
    for(let k=0;k<5;k++)cyl(g,.05,.05,1.0,5,MAT.hay,.5+k*.08,.4,1.0,0,Math.PI/2);
    for(const sx of[-1.9,-1.1])bx(g,.07,1.1,.07,MAT.timber,sx,.55,.9);bx(g,.9,.05,.05,MAT.timber,-1.5,1.05,.9);
    for(let k=0;k<5;k++)bx(g,.08,.6,.03,MAT.cream,-1.8+k*.16,.74,.9);
    return g;},
  ropewalk(b){const g=new THREE.Group();
    bx(g,2.2,1.2,1.7,MAT.log,-.9,.6,-.8);for(const y of[.2,.5,.8,1.1])bx(g,2.26,.05,1.76,MAT.logD,-.9,y,-.8);
    gab(g,2.4,1.8,.75,MAT.thatch,1.2,-.9,-.8);bx(g,.55,.85,.06,MAT.door,-.9,.42,.08);
    // lunga corsia con pali: la corda si torce camminando all'indietro
    for(let k=0;k<4;k++){bx(g,.08,.9,.08,MAT.timber,.5+k*.7,.45,1.1);}
    bx(g,2.2,.04,.04,MAT.cream,1.55,.8,1.1);bx(g,2.2,.04,.04,MAT.hay,1.55,.7,1.1);
    for(let k=0;k<3;k++)cyl(g,.22,.22,.14,10,MAT.cream,-.2+k*.4,.15,1.3,Math.PI/2,0);
    bx(g,.5,.35,.4,MAT.timber,2.6,.2,1.1);cyl(g,.12,.12,.4,8,MAT.hay,2.6,.5,1.1);
    return g;},
  claypit(b){const g=new THREE.Group();
    bx(g,1.8,1.0,1.5,MAT.logD,-1.1,.5,-.9);for(const y of[.2,.5,.8])bx(g,1.86,.05,1.56,MAT.timber,-1.1,y,-.9);
    gab(g,2.0,1.7,.65,MAT.thatch,1.0,-1.1,-.9);bx(g,.5,.8,.06,MAT.door,-1.1,.4,-.12);
    // buca d'argilla con acqua, mucchi di argilla e carriola
    bx(g,2.0,.12,1.6,MAT.soil,1.0,.06,.6);bx(g,1.4,.04,1.0,MAT.water,1.0,.14,.6);
    for(const [x,z] of[[2.0,-.6],[2.4,.0],[2.2,.8]])sph(g,.45,MAT.rust,x,.15,z,1.2,.6,1);
    bx(g,.6,.2,.4,MAT.log,-.1,.3,1.3);cyl(g,.14,.14,.06,8,MAT.timber,.3,.14,1.3,0,Math.PI/2);
    return g;},
  brickworks(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.7,MAT.plaster,-1.0,.5,-.9);bx(g,2.1,.1,1.8,MAT.timber,-1.0,1.0,-.9);gab(g,2.3,1.8,.7,MAT.tile,1.1,-1.0,-.9);bx(g,.5,.8,.06,MAT.door,-1.2,.4,-.04);
    // fornace a cupola di mattoni con la bocca accesa e cataste di mattoni
    cyl(g,.8,1.0,1.6,10,MAT.rust,.9,.8,-.7);cyl(g,.45,.8,.5,10,MAT.rust,.9,1.85,-.7);chim(g,.9,2.3,-.7,.8);bx(g,.4,.4,.06,MAT.fire,.9,.35,-.02);
    for(let k=0;k<3;k++)for(let m=0;m<3;m++)bx(g,.5,.16,.25,MAT.tile,-1.4+k*.6,.1+m*.17,1.2);
    for(let k=0;k<2;k++)bx(g,.5,.16,.25,MAT.rust,1.1+k*.6,.1,1.2);
    return g;},
  limekiln(b){const g=new THREE.Group();
    bx(g,1.8,1.0,1.5,MAT.stoneD,-1.2,.5,-.9);gab(g,2.0,1.7,.65,MAT.slate,1.0,-1.2,-.9);bx(g,.5,.8,.06,MAT.door,-1.2,.4,-.12);
    // forno a pozzo di pietra con camino e sacchi di calce
    cyl(g,.7,.9,1.8,10,MAT.stone,.8,.9,-.7);cyl(g,.5,.6,.2,10,MAT.stoneD,.8,1.9,-.7);bx(g,.45,.35,.06,MAT.fire,.8,.3,-.02);
    for(const [x,z] of[[.5,1.2],[1.0,1.3],[1.5,1.1]])sph(g,.3,MAT.flour,x,.25,z,1,1.1,1);
    for(let k=0;k<3;k++)bx(g,.4,.14,.3,MAT.stone,-1.6+k*.45,.08,1.3);
    return g;},
  charcoal(b){const g=new THREE.Group();
    bx(g,1.8,1.0,1.5,MAT.logD,-1.0,.5,-.9);for(const y of[.2,.5,.8])bx(g,1.86,.05,1.56,MAT.timber,-1.0,y,-.9);
    gab(g,2.0,1.7,.65,MAT.thatch,1.0,-1.0,-.9);bx(g,.5,.8,.06,MAT.door,-1.0,.4,-.12);
    // tre cataste di legna coperte di terra (carbonaie), fumo e fascine
    for(const [x,z] of[[.6,.4],[1.6,.6],[1.1,-.9]]){sph(g,.8,MAT.soil,x,.15,z,1,.8,1);cyl(g,.08,.08,.3,6,MAT.stoneD,x,.9,z);}
    for(let k=0;k<5;k++)cyl(g,.08,.08,.9,5,MAT.log,-1.9+k*.14,.12,.8,0,Math.PI/2);
    return g;},
  smelter(b){const g=new THREE.Group();
    bx(g,2.4,.9,2.0,MAT.stoneD,-.4,.45,-.6);bx(g,2.5,.1,2.1,MAT.stone,-.4,.95,-.6);
    // alto forno di pietra con camino e bocca incandescente
    bx(g,1.2,2.3,1.2,MAT.stoneD,.2,1.15,-.7);bx(g,1.3,.12,1.3,MAT.stone,.2,2.35,-.7);chim(g,.2,2.5,-.7,.8);
    bx(g,.5,.5,.06,MAT.fire,.2,.5,-.08);bx(g,.35,.3,.06,MAT.fire,.2,1.2,-.08);
    bx(g,.6,.95,.06,MAT.door,-1.2,.48,.42);
    for(let k=0;k<3;k++)bx(g,.5,.14,.2,MAT.iron,-1.2+k*.55,.1,1.3);
    for(const sx of[.9,1.3])bx(g,.4,.3,.4,MAT.rust,sx,.15,1.2);
    return g;},
  saltworks(b){const g=new THREE.Group();
    bx(g,1.8,1.0,1.5,MAT.logD,-1.2,.5,-.9);for(const y of[.2,.5,.8])bx(g,1.86,.05,1.56,MAT.timber,-1.2,y,-.9);
    gab(g,2.0,1.6,.65,MAT.thatch,1.0,-1.2,-.9);bx(g,.5,.8,.06,MAT.door,-1.2,.4,-.12);
    // vasche basse di evaporazione con il sale in mucchietti
    for(const [x,z] of[[.8,.5],[2.0,.5],[.8,1.5],[2.0,1.5]]){bx(g,1.0,.1,.9,MAT.brick,x,.05,z);bx(g,.88,.05,.78,MAT.water,x,.11,z);}
    for(const [x,z] of[[1.3,-.5],[2.2,-.4]])cone(g,.38,.55,8,MAT.flour,x,.28,z);
    return g;},
  butcher(b){const g=new THREE.Group();
    bx(g,2.4,1.1,1.9,MAT.plaster,-.4,.55,-.9);bx(g,2.5,.1,2.0,MAT.timber,-.4,1.1,-.9);gab(g,2.7,1.8,.75,MAT.tile,1.1,-.4,-.9);bx(g,.5,.8,.06,MAT.door,-.9,.4,.07);
    // tettoia con la trave e i prosciutti appesi, ceppo del macellaio
    bx(g,1.6,.08,.1,MAT.timber,1.6,1.5,.8);for(const x of[1.0,1.4,1.8,2.2])sph(g,.2,MAT.meatM,x,1.2,.8,.8,1.3,.8);
    for(const x of[.8,2.4])bx(g,.1,1.6,.1,MAT.timber,x,.8,.8);bx(g,.5,.4,.5,MAT.log,2.4,.2,1.5);
    return g;},
  smokehouse(b){const g=new THREE.Group();
    bx(g,1.9,1.5,1.7,MAT.logD,-.6,.75,-.8);for(const y of[.3,.7,1.1])bx(g,1.96,.05,1.76,MAT.timber,-.6,y,-.8);
    gab(g,2.1,1.9,.7,MAT.thatch,1.5,-.6,-.8);bx(g,.5,.9,.06,MAT.door,-.6,.45,.07);
    // comignolo alto che fuma e pesci appesi ad affumicare
    chim(g,-.1,2.0,-.9,.9);bx(g,1.2,.08,.1,MAT.timber,1.6,1.3,.9);for(const x of[1.2,1.6,2.0])sph(g,.14,MAT.fishM,x,1.05,.9,.6,2.2,.6);
    bx(g,.8,.4,.6,MAT.log,2.1,.2,1.5);
    return g;},
  dairy(b){const g=new THREE.Group();
    bx(g,2.2,1.0,1.8,MAT.cream,-.6,.5,-.9);bx(g,2.3,.1,1.9,MAT.timber,-.6,1.0,-.9);gab(g,2.5,1.7,.7,MAT.thatch,1.1,-.6,-.9);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);
    // ruote di formaggio su un banco e secchi del latte
    bx(g,1.8,.4,.8,MAT.log,1.8,.2,.9);for(const [x,y] of[[1.3,.5],[1.8,.5],[2.3,.5],[1.55,.72],[2.05,.72]])cyl(g,.26,.26,.2,10,MAT.hay,x,y,.9);
    for(const x of[.6,.95])cyl(g,.16,.2,.34,8,MAT.timber,x,.17,1.5);
    return g;},
  basketmaker(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.6,MAT.log,-.4,.5,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.4,1.0,-.8);gab(g,2.3,1.4,.7,MAT.thatch,1.0,-.4,-.8);bx(g,.5,.7,.06,MAT.door,-.8,.35,.02);
    // ceste intrecciate impilate fuori, fasci di vimini appoggiati al muro
    for(const [x,z] of [[1.0,.5],[1.5,.7],[1.25,1.1]]){cyl(g,.28,.22,.4,10,MAT.timber,x,.2,z);cyl(g,.3,.3,.04,10,MAT.log,x,.42,z);}
    cyl(g,.2,.18,.3,10,MAT.timber,1.3,.55,.85);
    for(const x of[.2,.4,.6])cyl(g,.04,.04,1.2,5,MAT.log,x,.6,.1,0,.2);
    return g;},
  saddlery(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.6,MAT.log,-.4,.55,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.4,1.1,-.8);gab(g,2.3,1.5,.7,MAT.thatch,1.0,-.4,-.8);bx(g,.5,.8,.06,MAT.door,-.8,.4,.02);chim(g,.35,1.8,-1.1,.6);
    // cavalletto con la sella appesa, rotoli di cuoio e un banco da lavoro
    bx(g,.9,.5,.5,MAT.timber,1.2,.25,.9);bx(g,.6,.2,.3,MAT.door,1.2,.6,.9);bx(g,.25,.3,.3,MAT.door,1.55,.8,.9);bx(g,.25,.3,.3,MAT.door,.85,.75,.9);
    for(const x of[2.2,2.5])cyl(g,.14,.14,.7,8,MAT.door,x,.4,.8,Math.PI/2,0);
    return g;},
  furrier(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.6,MAT.log,-.4,.55,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.4,1.1,-.8);gab(g,2.3,1.5,.7,MAT.thatch,1.0,-.4,-.8);bx(g,.5,.8,.06,MAT.door,-.8,.4,.02);
    // pelli stese su telai, mantelli di pelliccia appesi a una trave
    for(const x of[1.3,1.9,2.5]){bx(g,.06,1.0,.06,MAT.log,x,.5,.8);bx(g,.06,1.0,.06,MAT.log,x+.5,.5,.8);bx(g,.5,.75,.05,MAT.door,x+.25,.55,.8);}
    bx(g,1.2,.08,.08,MAT.log,1.0,1.5,.3);bx(g,.4,.6,.08,MAT.door,.8,1.15,.3);bx(g,.4,.6,.08,MAT.door,1.3,1.15,.3);
    return g;},
  illuminator(b){const g=new THREE.Group();
    bx(g,2.2,1.2,1.8,MAT.stone,-.4,.6,-.9);bx(g,2.3,.1,1.9,MAT.timber,-.4,1.2,-.9);gab(g,2.5,1.6,.8,MAT.thatch,1.1,-.4,-.9);bx(g,.5,.85,.06,MAT.door,-.8,.42,.02);
    // leggio inclinato con il codice aperto, finestrella luminosa e libri sul banco
    bx(g,.9,.4,.6,MAT.timber,1.4,.2,.9);bx(g,.8,.06,.5,MAT.door,1.4,.5,.9);bx(g,.35,.04,.4,MAT.gold,1.25,.56,.9);bx(g,.35,.04,.4,MAT.gold,1.6,.56,.9);
    bx(g,.45,.5,.06,MAT.gold,-.2,.7,.02);
    return g;},
  clockmaker(b){const g=new THREE.Group();
    bx(g,2.0,1.2,1.7,MAT.stone,-.4,.6,-.85);bx(g,2.1,.1,1.8,MAT.timber,-.4,1.2,-.85);gab(g,2.3,1.5,.7,MAT.thatch,1.0,-.4,-.85);bx(g,.5,.85,.06,MAT.door,-.8,.42,.02);
    // torrino con il quadrante dell'orologio e i pesi appesi
    bx(g,.9,2.4,.9,MAT.stone,1.6,1.2,.8);bx(g,1.1,.15,1.1,MAT.timber,1.6,2.45,.8);cyl(g,.32,.32,.06,16,MAT.gold,1.6,1.9,1.27,Math.PI/2,0);
    bx(g,.05,.3,.04,MAT.iron,1.6,1.95,1.31);bx(g,.2,.05,.04,MAT.iron,1.68,1.9,1.31);
    cyl(g,.1,.1,.35,8,MAT.iron,.9,.5,.9);
    return g;},
  nailery(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.7,MAT.log,-.4,.55,-.8);bx(g,2.1,.1,1.8,MAT.timber,-.4,1.1,-.8);gab(g,2.3,1.5,.7,MAT.thatch,1.0,-.4,-.8);bx(g,.5,.8,.06,MAT.door,-.8,.4,.02);chim(g,.4,1.9,-1.1,.8);
    // incudine, barilotto di chiodi e chiodi appesi a una trave
    bx(g,.8,.45,.5,MAT.stoneD,1.2,.22,.9);bx(g,.45,.3,.3,MAT.iron,2.1,.15,.9);cyl(g,.3,.28,.5,10,MAT.timber,2.4,.25,.2);
    bx(g,1.0,.08,.08,MAT.log,.9,1.4,.4);for(const x of[.55,.75,.95,1.15,1.35])bx(g,.03,.3,.03,MAT.iron,x,1.2,.4);
    return g;},
  tapestry(b){const g=new THREE.Group();
    bx(g,2.2,1.1,1.7,MAT.log,-.4,.55,-.85);bx(g,2.3,.1,1.8,MAT.timber,-.4,1.1,-.85);gab(g,2.5,1.6,.7,MAT.thatch,1.1,-.4,-.85);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);
    // telaio alto con un arazzo a righe colorate, rotolo di filo
    bx(g,.08,1.8,.08,MAT.timber,1.3,.9,.9);bx(g,.08,1.8,.08,MAT.timber,2.5,.9,.9);bx(g,1.3,.08,.08,MAT.timber,1.9,1.8,.9);
    bx(g,1.1,.5,.04,MAT.red,1.9,1.3,.9);bx(g,1.1,.25,.04,MAT.gold,1.9,.95,.9);bx(g,1.1,.3,.04,MAT.leaf2,1.9,.65,.9);
    cyl(g,.12,.12,.4,8,MAT.red,.7,.2,1.0);
    return g;},
  stainedglass(b){const g=new THREE.Group();
    bx(g,2.2,1.2,1.8,MAT.stone,-.4,.6,-.9);bx(g,2.3,.1,1.9,MAT.timber,-.4,1.2,-.9);gab(g,2.5,1.6,.8,MAT.slate,1.1,-.4,-.9);bx(g,.5,.85,.06,MAT.door,-.8,.42,.02);chim(g,.4,1.9,-1.2,.8);
    // bancone con una vetrata a colori appoggiata e finestra a pannelli rossi, blu e dorati sulla facciata
    bx(g,.9,.5,.5,MAT.timber,1.4,.25,.9);bx(g,.08,.9,.7,MAT.timber,1.7,.95,.9);
    bx(g,.06,.3,.2,MAT.red,1.75,1.15,.7);bx(g,.06,.3,.2,MAT.glass,1.75,1.15,1.0);bx(g,.06,.3,.2,MAT.gold,1.75,.8,.7);bx(g,.06,.3,.2,MAT.leaf2,1.75,.8,1.0);
    bx(g,.3,.5,.06,MAT.red,.1,.75,.02);bx(g,.3,.5,.06,MAT.gold,.5,.75,.02);
    return g;},
  stonecarver(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.7,MAT.stoneD,-.4,.5,-.85);bx(g,2.1,.1,1.8,MAT.timber,-.4,1.0,-.85);gab(g,2.3,1.4,.7,MAT.thatch,.9,-.4,-.85);bx(g,.5,.8,.06,MAT.door,-.8,.4,.02);
    // blocchi grezzi, una statuetta in lavorazione su un cavalletto e un capitello finito
    bx(g,.8,.5,.6,MAT.stone,1.3,.25,.9);bx(g,.5,.4,.5,MAT.stone,2.2,.2,.7);bx(g,.4,.8,.4,MAT.stone,1.9,.6,1.4);sph(g,.18,MAT.stone,1.9,1.15,1.4);
    cyl(g,.25,.22,.5,10,MAT.stone,.9,.25,1.3);cyl(g,.32,.25,.12,10,MAT.stone,.9,.56,1.3);
    return g;},
  pastry(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.7,MAT.plaster,-.4,.55,-.85);bx(g,2.1,.1,1.8,MAT.timber,-.4,1.1,-.85);gab(g,2.3,1.5,.7,MAT.tile,1.1,-.4,-.85);bx(g,.5,.8,.06,MAT.door,-.8,.4,.02);chim(g,.4,1.9,-1.1,.8);
    // banco con vassoi di dolci, forno a cupola e un'insegna a forma di focaccia
    bx(g,1.0,.5,.5,MAT.timber,1.4,.25,.9);for(const x of[1.1,1.4,1.7])cyl(g,.14,.14,.05,10,MAT.hay,x,.55,.9);
    sph(g,.4,MAT.stoneD,2.4,.4,.6,1,.8,1);bx(g,.4,.04,.4,MAT.gold,.1,1.5,.1);
    return g;},
  netmaker(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.6,MAT.log,-.4,.5,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.4,1.0,-.8);gab(g,2.3,1.4,.7,MAT.thatch,.9,-.4,-.8);bx(g,.5,.7,.06,MAT.door,-.8,.35,.02);
    // pali con una rete stesa ad asciugare, galleggianti di sughero e una matassa di corda
    bx(g,.07,1.7,.07,MAT.timber,1.2,.85,.9);bx(g,.07,1.7,.07,MAT.timber,2.6,.85,.9);bx(g,1.4,.04,.04,MAT.timber,1.9,1.65,.9);
    for(let i=0;i<6;i++)bx(g,.03,.9,.03,MAT.rope||MAT.hay,1.3+i*.2,1.15,.9);for(let j=0;j<4;j++)bx(g,1.3,.03,.03,MAT.rope||MAT.hay,1.9,.8+j*.25,.9);
    for(let i=0;i<4;i++)sph(g,.06,MAT.wattle,1.4+i*.35,.75,.93);cyl(g,.18,.18,.2,10,MAT.rope||MAT.hay,.8,.1,1.1);
    return g;},
  icehouse(b){const g=new THREE.Group();
    bx(g,2.4,.8,2.0,MAT.stoneD,-.4,.4,-.9);cone(g,1.9,1.1,4,MAT.thatch,-.4,1.35,-.9,Math.PI/4);bx(g,.6,.8,.1,MAT.door,-.4,.4,.15);
    // blocchi di ghiaccio azzurri accatastati davanti, sega e uncino
    for(const [x,y,z] of [[1.3,.2,.9],[1.75,.2,.9],[1.5,.55,.9],[1.3,.2,1.35]])bx(g,.4,.35,.4,MAT.glass,x,y,z);
    bx(g,.04,.9,.04,MAT.log,2.3,.45,.9);bx(g,.4,.04,.04,MAT.iron,2.15,.9,.9);
    return g;},
  noria(b){const g=new THREE.Group();
    cyl(g,1.7,1.7,.25,20,MAT.timber,-.4,1.9,.2,Math.PI/2,0);cyl(g,1.5,1.5,.28,20,MAT.wattle,-.4,1.9,.2,Math.PI/2,0);cyl(g,.25,.25,.5,10,MAT.log,-.4,1.9,.2,Math.PI/2,0);
    for(let i=0;i<8;i++){const a=i*Math.PI/4;bx(g,.06,.06,1.7,MAT.timber,-.4+Math.sin(a)*.85,1.9+Math.cos(a)*.85,.2).rotation.z=-a;bx(g,.3,.25,.3,MAT.log,-.4+Math.sin(a)*1.6,1.9+Math.cos(a)*1.6,.2);}
    bx(g,.3,1.9,.3,MAT.stoneD,-1.75,.95,.2);bx(g,.3,1.9,.3,MAT.stoneD,.95,.95,.2);bx(g,2.8,.3,.9,MAT.stoneD,-.4,.15,-.2);
    return g;},
  weir(b){const g=new THREE.Group();
    bx(g,3.4,.7,.5,MAT.stoneD,-.4,.35,.4);bx(g,3.5,.15,.6,MAT.timber,-.4,.75,.4);
    for(const x of[-1.6,-.9,-.2,.5,1.0])bx(g,.55,.55,.12,MAT.timber,x,.5,.72);
    bx(g,2.2,.1,1.2,MAT.glass,-.4,.12,-.4);bx(g,.9,.9,.8,MAT.log,-2.3,.45,-.3);gab(g,1.0,.9,.4,MAT.thatch,.9,-2.3,-.3);bx(g,.5,.3,.3,MAT.iron,.8,.9,.4);
    return g;},
  aqueduct(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.7,MAT.stone,-.4,.55,-.85);bx(g,2.1,.1,1.8,MAT.timber,-.4,1.1,-.85);gab(g,2.3,1.5,.7,MAT.slate,1.0,-.4,-.85);bx(g,.5,.8,.06,MAT.door,-.8,.4,.02);
    // tubi di terracotta e condotte di pietra impilati, un tratto d'arco d'acquedotto e una vasca
    for(const [x,y] of [[1.3,.15],[1.7,.15],[1.5,.4]])cyl(g,.18,.18,.9,10,MAT.tile,x,y,.9,0,Math.PI/2);
    bx(g,.35,1.2,.35,MAT.stone,2.4,.6,.5);bx(g,.35,1.2,.35,MAT.stone,3.2,.6,.5);bx(g,1.2,.3,.4,MAT.stone,2.8,1.35,.5);bx(g,.5,.3,.6,MAT.glass,2.8,.35,1.4);
    return g;},
  paver(b){const g=new THREE.Group();
    bx(g,2.0,.9,1.6,MAT.stoneD,-.4,.45,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.4,.95,-.8);gab(g,2.3,1.3,.7,MAT.thatch,.9,-.4,-.8);bx(g,.5,.7,.06,MAT.door,-.8,.35,.02);
    // pile di lastre piatte, una lastra in lavorazione e mazzuolo e scalpello
    for(let i=0;i<4;i++)bx(g,1.0,.12,.7,MAT.stone,1.5,.07+i*.13,.9);for(let i=0;i<3;i++)bx(g,.8,.12,.6,MAT.stone,2.6,.07+i*.13,.6);
    bx(g,.9,.1,.6,MAT.stone,1.5,.8,1.6);bx(g,.2,.1,.1,MAT.timber,1.0,.9,1.6);bx(g,.04,.2,.04,MAT.iron,1.9,.9,1.6);
    return g;},
  mortarworks(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.6,MAT.stone,-.4,.5,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.4,1.0,-.8);gab(g,2.3,1.4,.7,MAT.slate,.9,-.4,-.8);bx(g,.5,.7,.06,MAT.door,-.8,.35,.02);
    // vasca di malta con un badile, sacchi di calce e una carriola
    bx(g,1.1,.35,.7,MAT.timber,1.6,.18,.9);bx(g,.95,.08,.55,MAT.plaster,1.6,.36,.9);bx(g,.04,.8,.04,MAT.log,2.3,.4,.6);bx(g,.3,.25,.04,MAT.iron,2.3,.1,.6);
    for(const [x,z] of [[2.8,1.0],[3.1,1.2],[2.9,1.5]])cyl(g,.18,.2,.45,8,MAT.plaster,x,.22,z);
    return g;},
  beammaker(b){const g=new THREE.Group();
    bx(g,2.8,1.3,2.0,MAT.log,-.4,.65,-1.0);bx(g,2.9,.1,2.1,MAT.timber,-.4,1.3,-1.0);gab(g,3.1,1.8,.9,MAT.thatch,1.1,-.4,-1.0);bx(g,.6,.9,.06,MAT.door,-1.2,.45,.02);
    // grosse travi squadrate impilate su cavalletti e una sega a telaio
    for(let i=0;i<3;i++)bx(g,2.4,.28,.28,MAT.timber,1.0,.15+i*.29,1.2);bx(g,2.4,.28,.28,MAT.log,1.0,.15,1.55);bx(g,2.4,.28,.28,MAT.log,1.0,.44,1.55);
    bx(g,.14,.7,.14,MAT.timber,2.6,.35,.7);bx(g,.14,.7,.14,MAT.timber,3.2,.35,.7);bx(g,.8,.05,.05,MAT.iron,2.9,.85,.7);
    return g;},
  palisader(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.6,MAT.log,-.4,.5,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.4,1.0,-.8);gab(g,2.3,1.4,.7,MAT.thatch,.9,-.4,-.8);bx(g,.5,.7,.06,MAT.door,-.8,.35,.02);
    // fascio di pali appuntiti, un tratto di palizzata e un ceppo con l'ascia
    for(let i=0;i<7;i++)cone(g,.07,.35,6,MAT.timber,1.2+i*.2,1.25,1.0);for(let i=0;i<7;i++)bx(g,.14,1.2,.14,MAT.timber,1.2+i*.2,.6,1.0);
    bx(g,1.5,.06,.1,MAT.log,1.8,.5,1.0);cyl(g,.25,.25,.35,10,MAT.log,3.1,.18,.9);bx(g,.05,.4,.05,MAT.timber,3.1,.5,.9);bx(g,.2,.12,.04,MAT.iron,3.18,.65,.9);
    return g;},
  gravecarver(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.7,MAT.stone,-.4,.5,-.85);bx(g,2.1,.1,1.8,MAT.timber,-.4,1.0,-.85);gab(g,2.3,1.4,.7,MAT.slate,.9,-.4,-.85);bx(g,.5,.7,.06,MAT.door,-.8,.35,.02);
    // altare in pietra con una croce incisa, lapidi in fila e un blocco in lavorazione
    bx(g,1.0,.5,.55,MAT.stone,1.5,.25,.9);bx(g,.9,.08,.5,MAT.stoneD,1.5,.54,.9);bx(g,.08,.45,.08,MAT.stoneD,1.5,.82,.9);bx(g,.3,.08,.08,MAT.stoneD,1.5,.9,.9);
    for(let i=0;i<3;i++){bx(g,.3,.55,.1,MAT.stone,2.5+i*.4,.28,1.1);sph(g,.15,MAT.stone,2.5+i*.4,.58,1.1);}bx(g,.5,.4,.4,MAT.stone,2.8,.2,.4);
    return g;},
  plasterer(b){const g=new THREE.Group();
    bx(g,3.4,1.5,2.4,MAT.plaster,-.3,.75,-.4);gab(g,3.6,2.6,.8,MAT.tile,1.5,-.3,-.4);bx(g,.5,.8,.06,MAT.door,-.8,.4,.82);bx(g,.5,.4,.06,MAT.glass,.6,1.0,.82);
    // sacchi d'intonaco, un truogolo con la cazzuola e una scala appoggiata alla parete
    for(let i=0;i<4;i++)bx(g,.45,.35,.3,MAT.flour,2.0+(i%2)*.5,.18+Math.floor(i/2)*.34,.9);
    bx(g,1.0,.3,.6,MAT.timber,2.1,.15,-.9);bx(g,.8,.08,.45,MAT.plaster,2.1,.34,-.9);bx(g,.08,.08,.5,MAT.iron,2.5,.4,-.9);
    bx(g,.08,2.0,.08,MAT.timber,-2.05,1.0,.9);bx(g,.08,2.0,.08,MAT.timber,-1.65,1.0,.9);for(let i=0;i<4;i++)bx(g,.45,.05,.06,MAT.timber,-1.85,.4+i*.45,.9);
    return g;},
  gatesmith(b){const g=new THREE.Group();
    bx(g,2.2,1.1,1.9,MAT.stone,-.8,.55,-.5);gab(g,2.4,2.1,.7,MAT.slate,1.1,-.8,-.5);bx(g,.5,.7,.06,MAT.door,-1.0,.35,.47);bx(g,.4,.5,.9,MAT.stoneD,-.8,1.4,-.5);
    // cancello a sbarre ferrato, una inferriata appoggiata e l'incudine
    bx(g,.1,1.6,.1,MAT.iron,1.1,.8,.9);bx(g,.1,1.6,.1,MAT.iron,2.5,.8,.9);bx(g,1.5,.1,.1,MAT.iron,1.8,1.55,.9);
    for(let i=0;i<5;i++)bx(g,.06,1.3,.06,MAT.iron,1.3+i*.25,.7,.9);bx(g,1.2,.08,.08,MAT.iron,1.9,.5,.9);
    bx(g,.8,.06,.8,MAT.iron,1.8,.5,-1.2);bx(g,.8,.06,.06,MAT.iron,1.8,.7,-1.2);bx(g,.5,.35,.4,MAT.iron,.4,.18,.9);
    return g;},
  bridgewright(b){const g=new THREE.Group();
    bx(g,1.8,1.1,1.8,MAT.log,-1.8,.55,-.6);gab(g,2.0,2.0,.7,MAT.thatch,1.1,-1.8,-.6);bx(g,.5,.7,.06,MAT.door,-1.8,.35,.32);
    // tratto di ponte in legno su due piedritti in pietra, con parapetto, e cataste di travi
    bx(g,.6,1.0,.8,MAT.stoneD,.7,.5,1.4);bx(g,.6,1.0,.8,MAT.stoneD,2.9,.5,1.4);bx(g,3.0,.15,.9,MAT.timber,1.8,1.05,1.4);
    for(let i=0;i<5;i++){bx(g,.08,.45,.08,MAT.timber,.5+i*.55,1.35,1.0);bx(g,.08,.45,.08,MAT.timber,.5+i*.55,1.35,1.8);}bx(g,2.6,.07,.07,MAT.timber,1.8,1.55,1.0);bx(g,2.6,.07,.07,MAT.timber,1.8,1.55,1.8);
    for(let i=0;i<3;i++)bx(g,1.4,.2,.2,MAT.log,-.6,.1+i*.2,-1.2);
    return g;},
  bathhouse(b){const g=new THREE.Group();
    bx(g,3.6,1.6,2.6,MAT.stone,-.4,.8,-.2);gab(g,3.8,2.8,.9,MAT.tile,1.6,-.4,-.2);bx(g,.6,.9,.06,MAT.door,-.4,.45,1.12);bx(g,.5,.4,.06,MAT.glass,-1.4,1.0,1.12);bx(g,.5,.4,.06,MAT.glass,.6,1.0,1.12);
    // vasca di pietra con l'acqua, camino della caldaia e legna accatastata
    bx(g,1.8,.35,1.2,MAT.stoneD,2.3,.17,.4);bx(g,1.5,.05,.9,MAT.glass,2.3,.36,.4);
    bx(g,.5,2.6,.5,MAT.stone,-1.8,1.3,-1.3);bx(g,.62,.12,.62,MAT.stoneD,-1.8,2.65,-1.3);
    for(let i=0;i<3;i++)bx(g,1.2,.2,.2,MAT.log,2.2,.1+i*.2,-1.0);
    return g;},
  walls(b){const g=new THREE.Group();
    for(let i=-3;i<=3;i++)if(i!==0&&Math.abs(i)!==1){bx(g,.9,2.4,1.1,MAT.stone,i*1.8,1.2,0);for(let k=-1;k<=1;k++)bx(g,.22,.3,1.1,MAT.stone,i*1.8+k*.32,2.55,0);}
    bx(g,1.2,2.4,1.1,MAT.stone,-1.5,1.2,0);bx(g,1.2,2.4,1.1,MAT.stone,1.5,1.2,0);bx(g,3.8,.4,1.1,MAT.stoneD,0,2.45,0);
    // due torri di porta con tetto a cono e il portale ferrato
    for(const sx of [-2.5,2.5]){bx(g,1.4,3.6,1.6,MAT.stoneD,sx,1.8,0);gab(g,1.6,1.4,1.8,MAT.slate,3.9,sx,0);}
    bx(g,2.2,.2,1.2,MAT.timber,0,2.7,0);bx(g,1.8,2.1,.14,MAT.door,0,1.05,.5);for(let k=-3;k<=3;k++)bx(g,.06,1.9,.06,MAT.iron,k*.25,1.0,.62);
    return g;},
  poststation(b){const g=new THREE.Group();
    bx(g,3.6,1.5,2.4,MAT.timber,-.6,.75,-.2);gab(g,3.9,2.8,.9,MAT.tile,1.5,-.6,-.2);bx(g,.6,.9,.06,MAT.door,-.6,.45,1.02);bx(g,.5,.4,.06,MAT.glass,.5,1.0,1.02);
    // insegna col corno da postiglione, stalla aperta con rastrelliera e un carretto della posta
    bx(g,.08,1.6,.08,MAT.timber,-2.7,.8,1.1);bx(g,.8,.5,.06,MAT.timber,-2.3,1.5,1.1);bx(g,.4,.12,.08,MAT.iron,-2.3,1.5,1.16);
    bx(g,1.6,1.1,1.6,MAT.timber,2.3,.55,-.6);gab(g,1.8,1.6,.7,MAT.thatch,1.1,2.3,-.6);bx(g,1.2,.06,.06,MAT.timber,2.3,.55,.3);
    bx(g,1.3,.5,.8,MAT.timber,1.0,.45,1.6);bx(g,.1,.5,.1,MAT.timber,.5,.2,2.1);bx(g,.1,.5,.1,MAT.timber,1.5,.2,2.1);bx(g,.1,.5,.1,MAT.timber,.5,.2,1.1);bx(g,.1,.5,.1,MAT.timber,1.5,.2,1.1);
    return g;},
  tilt(b){const g=new THREE.Group();
    bx(g,6.4,.25,3.2,MAT.dirt||MAT.stoneD,0,.12,0);bx(g,6.6,.5,.12,MAT.timber,0,.5,-1.7);bx(g,6.6,.5,.12,MAT.timber,0,.5,1.7);bx(g,.12,.5,3.4,MAT.timber,-3.3,.5,0);bx(g,.12,.5,3.4,MAT.timber,3.3,.5,0);
    // tribuna coperta con gli stendardi e la barriera centrale della lizza
    bx(g,2.4,.8,1.0,MAT.timber,-1.8,.4,-2.4);bx(g,2.4,.08,1.2,MAT.timber,-1.8,1.5,-2.4);gab(g,2.6,.7,1.4,MAT.thatch,1.6,-1.8,-2.4);bx(g,.08,1.1,.08,MAT.timber,-2.9,1.0,-1.9);bx(g,.08,1.1,.08,MAT.timber,-.7,1.0,-1.9);
    for(let i=0;i<3;i++){bx(g,.05,.9,.4,[MAT.cloth||MAT.door,MAT.door,MAT.slate][i],-2.6+i*.9,2.2,-2.4);}
    bx(g,5.4,.2,.1,MAT.timber,0,.6,0);for(let i=0;i<6;i++)bx(g,.08,.6,.08,MAT.timber,-2.5+i,.3,0);
    return g;},
  guildhall(b){const g=new THREE.Group();
    bx(g,4.2,1.8,3.2,MAT.stone,-.4,.9,-.2);bx(g,4.4,.3,3.4,MAT.stoneD,-.4,1.95,-.2);gab(g,4.4,3.0,1.0,MAT.tile,2.1,-.4,-.2);bx(g,.7,1.1,.06,MAT.door,-.4,.55,1.42);
    bx(g,.5,.5,.06,MAT.glass,-1.6,1.1,1.42);bx(g,.5,.5,.06,MAT.glass,.8,1.1,1.42);
    // insegna della gilda con squadra e compasso, pietre squadrate e travi pronte sul davanti
    bx(g,.08,1.8,.08,MAT.timber,2.3,.9,1.6);bx(g,.9,.7,.06,MAT.timber,2.75,1.7,1.6);bx(g,.5,.08,.08,MAT.iron,2.75,1.8,1.66);bx(g,.08,.5,.08,MAT.iron,2.55,1.7,1.66);
    for(let i=0;i<3;i++)bx(g,.6,.35,.5,MAT.stoneD,-2.9+i*.7,.18,1.9);for(let i=0;i<3;i++)bx(g,1.6,.18,.18,MAT.log,2.6,.1+i*.2,-1.4);
    return g;},
  farrier(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.7,MAT.log,-.5,.55,-.8);bx(g,2.1,.1,1.8,MAT.timber,-.5,1.1,-.8);gab(g,2.3,1.6,.7,MAT.thatch,1.1,-.5,-.8);bx(g,.6,.8,.06,MAT.door,-.9,.4,.02);chim(g,.4,2.0,-1.1,.8);
    // fucina aperta sotto la tettoia, incudine, trave di ferratura e ferri da cavallo appesi
    bx(g,.9,.5,.6,MAT.stoneD,1.2,.25,.9);bx(g,.5,.35,.35,MAT.iron,2.2,.18,.9);bx(g,.3,.3,.3,MAT.iron,2.2,.5,.9);
    bx(g,.08,1.2,.08,MAT.log,2.9,.6,.4);bx(g,.08,1.2,.08,MAT.log,3.7,.6,.4);bx(g,.9,.08,.08,MAT.log,3.3,1.2,.4);
    for(const x of[.1,.4,.7])cyl(g,.12,.12,.04,10,MAT.iron,x,.9,.95,Math.PI/2,0);
    return g;},
  stable(b){const g=new THREE.Group();
    bx(g,3.2,1.2,1.8,MAT.log,-.4,.6,-.9);bx(g,3.3,.1,1.9,MAT.timber,-.4,1.2,-.9);gab(g,3.5,1.8,.8,MAT.thatch,1.1,-.4,-.9);
    // box dei cavalli con mezze porte, recinto, fienile e abbeveratoio
    for(const x of[-1.4,-.4,.6])bx(g,.8,.7,.06,MAT.door,x,.35,.03);
    for(let i=0;i<7;i++)bx(g,.08,.8,.08,MAT.timber,-1.8+i*.7,.4,2.3);bx(g,4.2,.08,.08,MAT.timber,.3,.7,2.3);bx(g,4.2,.08,.08,MAT.timber,.3,.4,2.3);
    bx(g,1.2,.3,.4,MAT.timber,1.8,.15,1.2);bx(g,.8,.5,.6,MAT.thatch,2.3,.25,.4);
    return g;},
  bellfoundry(b){const g=new THREE.Group();
    bx(g,2.6,1.3,2.0,MAT.stone,-.6,.65,-1.0);bx(g,2.7,.1,2.1,MAT.timber,-.6,1.3,-1.0);gab(g,2.9,1.8,.8,MAT.slate,1.1,-.6,-1.0);bx(g,.6,.9,.06,MAT.door,-1.0,.45,.02);chim(g,.5,2.4,-1.2,.9);
    // fossa di fusione con la forma della campana, campana di bronzo su un cavalletto e crogiolo
    cyl(g,.7,.8,.35,12,MAT.stoneD,2.0,.18,.9);cyl(g,.35,.55,.7,12,MAT.iron,2.0,.7,.9);sph(g,.35,MAT.iron,2.0,1.05,.9,1,.6,1);
    bx(g,.08,1.4,.08,MAT.log,3.0,.7,.9);bx(g,.08,1.4,.08,MAT.log,3.8,.7,.9);bx(g,.9,.08,.08,MAT.log,3.4,1.4,.9);cyl(g,.15,.3,.45,10,MAT.iron,3.4,1.15,.9);
    cyl(g,.22,.2,.3,8,MAT.timber,.4,.15,1.3);
    return g;},
  mint(b){const g=new THREE.Group();
    bx(g,2.2,1.3,1.8,MAT.stone,-.4,.65,-.8);bx(g,2.3,.1,1.9,MAT.timber,-.4,1.3,-.8);gab(g,2.5,1.7,.7,MAT.slate,1.1,-.4,-.8);bx(g,.5,.8,.06,MAT.door,-.8,.4,.02);
    bx(g,.3,.4,.06,MAT.iron,.3,.8,.02);bx(g,.3,.4,.06,MAT.iron,-1.5,.8,.02);chim(g,.4,2.2,-1.1,.8);
    // incudine con il conio, cassa ferrata e mucchietti di monete d'argento
    bx(g,.5,.35,.35,MAT.iron,1.7,.18,.9);bx(g,.3,.3,.3,MAT.iron,1.7,.5,.9);bx(g,.8,.5,.5,MAT.timber,2.7,.25,.8);bx(g,.8,.1,.5,MAT.iron,2.7,.55,.8);
    for(let k=0;k<4;k++)cyl(g,.12,.12,.04,10,MAT.cream,.4+k*.25,.05+k*.04,1.2);
    return g;},
  tilemaker(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.7,MAT.plaster,-.5,.55,-.8);bx(g,2.1,.1,1.8,MAT.timber,-.5,1.1,-.8);gab(g,2.3,1.6,.7,MAT.tile,1.1,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);chim(g,.4,2.1,-1.1,.8);
    // fornace a cupola, pile di tegole cotte e di coppi a seccare sul tavolato
    cyl(g,.55,.65,.7,10,MAT.stoneD,1.9,.35,.9);sph(g,.5,MAT.stoneD,1.9,.75,.9,1,.6,1);
    for(let k=0;k<4;k++)bx(g,.9,.1,.5,MAT.tile,.2,.1+k*.12,1.3);bx(g,1.2,.1,.7,MAT.timber,.2,.05,1.3);
    for(let k=0;k<3;k++)bx(g,.7,.1,.4,MAT.tile,2.9,.1+k*.12,.6);
    return g;},
  glassworks(b){const g=new THREE.Group();
    bx(g,2.6,1.3,2.0,MAT.stone,-.7,.65,-1.0);bx(g,2.7,.1,2.1,MAT.timber,-.7,1.3,-1.0);gab(g,2.9,1.9,.8,MAT.tile,1.1,-.7,-1.0);bx(g,.6,.9,.06,MAT.door,-1.1,.45,.02);
    // fornace di mattoni con il camino alto, bocche di fuoco e lastre di vetro appoggiate
    bx(g,1.2,1.1,1.2,MAT.brick,1.7,.55,.8);chim(g,.4,2.6,1.7,.8);bx(g,.5,.4,.06,MAT.iron,1.7,.5,1.42);
    for(let i=0;i<4;i++)bx(g,.5,.9,.04,MAT.water||MAT.fw,.2+i*.3,.5,1.5+i*.08);
    return g;},
  potter(b){const g=new THREE.Group();
    bx(g,2.2,1.1,1.8,MAT.plaster,-.6,.55,-.9);bx(g,2.3,.1,1.9,MAT.timber,-.6,1.1,-.9);gab(g,2.5,1.7,.7,MAT.tile,1.1,-.6,-.9);bx(g,.5,.8,.06,MAT.door,-1.0,.4,.02);
    // forno di mattoni con il camino, tornio e vasi di terracotta
    bx(g,1.0,.9,1.0,MAT.brick,1.6,.45,.8);cyl(g,.35,.4,.5,10,MAT.brick,1.6,1.15,.8);chim(g,.3,1.6,1.6,.8);
    bx(g,.6,.4,.6,MAT.timber,.4,.2,1.2);cyl(g,.2,.2,.1,10,MAT.timber,.4,.45,1.2);
    for(const [x,z] of[[.4,2.0],[.9,2.1],[1.4,2.0],[2.3,1.6]])cyl(g,.18,.14,.3,8,MAT.brick,x,.15,z);
    return g;},
  fullery(b){const g=new THREE.Group();
    bx(g,2.6,1.2,2.0,MAT.log,-.8,.6,-1.0);bx(g,2.7,.1,2.1,MAT.timber,-.8,1.2,-1.0);gab(g,2.9,1.8,.8,MAT.thatch,1.1,-.8,-1.0);bx(g,.6,.9,.06,MAT.door,-1.2,.45,.02);
    // ruota ad acqua, magli di legno, vasche del follone e panni stesi sui tiratoi
    cyl(g,.8,.8,.2,14,MAT.timber,1.0,.8,-.6,0,Math.PI/2);cyl(g,.12,.12,.4,8,MAT.iron,1.0,.8,-.6,0,Math.PI/2);
    for(const x of[.2,.9])bx(g,.5,.35,.5,MAT.timber,x,.2,1.0);for(const x of[.2,.9])bx(g,.12,.7,.12,MAT.log,x,.65,1.0);
    for(const x of[1.9,2.4,2.9]){bx(g,.06,1.0,.06,MAT.timber,x,.5,1.7);bx(g,.4,.7,.04,MAT.plaster,x,.65,1.7);}
    return g;},
  distillery(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.7,MAT.stone,-.5,.55,-.8);bx(g,2.1,.1,1.8,MAT.timber,-.5,1.1,-.8);gab(g,2.3,1.6,.7,MAT.tile,1.1,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);chim(g,.35,2.0,-1.0,.7);
    // alambicco di rame con il collo a cigno, serpentina e botticelle di acquavite
    sph(g,.5,MAT.iron,1.7,.7,.9,1,1.1,1);cyl(g,.18,.3,.5,10,MAT.iron,1.7,1.35,.9);bx(g,.8,.1,.1,MAT.iron,2.1,1.65,.9);
    cyl(g,.25,.25,.9,10,MAT.timber,2.6,.45,.9);
    for(const x of[.2,.7])cyl(g,.25,.28,.4,10,MAT.timber,x,.2,1.3,0,Math.PI/2);
    return g;},
  dovecote(b){const g=new THREE.Group();
    // torre quadrata di pietra con la cella dei colombi, tetto a falde e piccole aperture
    bx(g,1.8,2.6,1.8,MAT.stone,0,1.3,0);cone(g,1.5,1.0,4,MAT.tile,0,3.1,0,Math.PI/4);
    for(let i=0;i<3;i++)bx(g,.18,.18,.06,MAT.door,-.5+i*.5,2.2,.92);bx(g,.5,.8,.06,MAT.door,0,.4,.92);
    bx(g,1.9,.1,.1,MAT.timber,0,1.6,.95);
    return g;},
  fishpond(b){const g=new THREE.Group();
    // vasca d'acqua con argine di terra e pietre, una piccola chiusa e la capanna dell'addetto
    bx(g,3.6,.2,2.6,MAT.water||MAT.glass,-.4,.12,.4);
    for(const[x,z,w,d]of[[-2.2,.4,.3,2.9],[1.4,.4,.3,2.9],[-.4,-1.0,3.9,.3],[-.4,1.8,3.9,.3]])bx(g,w,.4,d,MAT.stone,x,.2,z);
    bx(g,.1,.5,.4,MAT.timber,1.4,.45,.4);
    bx(g,1.2,.9,1.0,MAT.plaster,-.2,.45,-1.8);gab(g,1.4,1.2,.6,MAT.thatch,.4,-.2,-1.8);bx(g,.4,.6,.06,MAT.door,-.2,.3,-1.28);
    return g;},
  windmill(b){const g=new THREE.Group();
    // torre di pietra alta, cappello di paglia e quattro grandi pale che girano al vento
    cyl(g,.9,1.3,3.4,10,MAT.stone,0,1.7,0);cone(g,1.1,1.0,10,MAT.thatch,0,3.9,0,0);
    bx(g,.5,.8,.06,MAT.door,0,.4,1.28);
    const sails=new THREE.Group();sails.position.set(0,3.2,1.2);
    for(let k=0;k<4;k++){const arm=new THREE.Group();arm.rotation.z=k*Math.PI/2;bx(arm,.12,3.6,.08,MAT.timber,0,1.8,0);bx(arm,.8,2.2,.04,MAT.cream,.45,2.3,0);sails.add(arm);}
    g.add(sails);g.userData.sails=sails;
    bx(g,.5,.4,.5,MAT.flour,1.6,.2,.9);bx(g,.5,.4,.5,MAT.flour,1.8,.2,1.4);return g;},
  oilpress(b){const g=new THREE.Group();
    bx(g,2.4,1.2,1.9,MAT.plaster,-.7,.6,-.9);bx(g,2.5,.1,2.0,MAT.timber,-.7,1.2,-.9);gab(g,2.7,1.7,.75,MAT.tile,1.1,-.7,-.9);bx(g,.55,.9,.06,MAT.door,-1.1,.45,.02);chim(g,.35,1.9,-1.0,.7);
    // torchio a vite con la grande trave, anfore e orci d'olio
    bx(g,.12,1.4,.12,MAT.log,1.2,.7,1.0);bx(g,.12,1.4,.12,MAT.log,1.9,.7,1.0);bx(g,.9,.14,.14,MAT.log,1.55,1.4,1.0);bx(g,2.0,.12,.14,MAT.log,1.1,1.0,1.0);
    cyl(g,.35,.4,.3,10,MAT.timber,1.55,.15,1.0);
    cyl(g,.22,.28,.55,10,MAT.stone,2.7,.28,.6);cyl(g,.22,.28,.55,10,MAT.stone,2.7,.28,1.2);cyl(g,.2,.26,.5,10,MAT.stone,.4,.25,1.3);
    return g;},
  papermill(b){const g=new THREE.Group();
    bx(g,2.6,1.2,2.0,MAT.plaster,-.8,.6,-1.0);bx(g,2.7,.1,2.1,MAT.timber,-.8,1.2,-1.0);gab(g,2.9,1.8,.8,MAT.tile,1.1,-.8,-1.0);bx(g,.6,.9,.06,MAT.door,-1.2,.45,.02);
    // ruota ad acqua, pila degli stracci e fogli di carta stesi ad asciugare
    cyl(g,.8,.8,.2,14,MAT.timber,1.0,.8,-.6,0,Math.PI/2);cyl(g,.12,.12,.4,8,MAT.iron,1.0,.8,-.6,0,Math.PI/2);
    bx(g,.8,.4,.6,MAT.timber,.3,.2,1.1);for(const x of[1.7,2.2,2.7]){bx(g,.06,1.0,.06,MAT.timber,x,.5,1.7);bx(g,.4,.5,.03,MAT.plaster,x,.7,1.7);}
    return g;},
  parchmenter(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.6,MAT.plaster,-.5,.5,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.5,1.0,-.8);gab(g,2.3,1.6,.65,MAT.thatch,1.1,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);
    // telai con la pelle tesa a seccare e rotoli di pergamena
    for(const x of[1.4,2.0,2.6]){bx(g,.7,.06,.06,MAT.timber,x,1.1,1.2);bx(g,.7,.06,.06,MAT.timber,x,.3,1.2);bx(g,.06,.8,.06,MAT.timber,x-.32,.7,1.2);bx(g,.06,.8,.06,MAT.timber,x+.32,.7,1.2);bx(g,.55,.65,.03,MAT.plaster,x,.7,1.2);}
    cyl(g,.1,.1,.6,8,MAT.plaster,.4,.15,1.2,0,Math.PI/2);cyl(g,.1,.1,.6,8,MAT.plaster,.4,.35,1.2,0,Math.PI/2);
    return g;},
  soapery(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.6,MAT.plaster,-.5,.5,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.5,1.0,-.8);gab(g,2.3,1.6,.65,MAT.tile,1.1,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);chim(g,.35,1.8,-1.0,.7);
    // caldaia della liscivia, pani di sapone ad asciugare e sacchi di cenere
    cyl(g,.45,.4,.5,10,MAT.iron,1.6,.28,.9);for(let i=0;i<5;i++)bx(g,.3,.12,.2,MAT.plaster,.5+i*.25,.45+(i%2)*.12,1.2);bx(g,1.5,.1,.5,MAT.timber,.8,.35,1.2);
    sph(g,.3,MAT.stone,2.6,.25,.4,1,.9,1);sph(g,.28,MAT.stone,2.9,.22,.9,1,.9,1);
    return g;},
  cheesecave(b){const g=new THREE.Group();
    // ingresso in pietra scavato nella collina, porta di legno e assi con le forme di formaggio che maturano
    sph(g,2.2,MAT.leaf2,-.3,.2,-1.8,1.5,.8,1);bx(g,1.8,1.5,.5,MAT.stone,-.3,.75,-.2);bx(g,.7,1.1,.1,MAT.door,-.3,.55,.1);bx(g,2.0,.2,.6,MAT.stoneD,-.3,1.55,-.2);
    for(let r=0;r<3;r++)for(let c=0;c<3;c++)cyl(g,.22,.22,.12,10,MAT.cream,1.6+c*.5,.35+r*.5,.9,0,0);
    bx(g,.06,1.6,.5,MAT.timber,1.4,.8,.9);bx(g,.06,1.6,.5,MAT.timber,3.1,.8,.9);for(let r=0;r<3;r++)bx(g,1.8,.05,.5,MAT.timber,2.25,.28+r*.5,.9);
    return g;},
  creamery(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.7,MAT.plaster,-.5,.55,-.8);bx(g,2.1,.1,1.8,MAT.timber,-.5,1.1,-.8);gab(g,2.3,1.6,.7,MAT.thatch,1.1,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);
    // zangola di legno con la pala, secchi del latte e panetti di burro sul bancone
    cyl(g,.28,.34,.9,10,MAT.timber,1.7,.45,.9);bx(g,.06,1.1,.06,MAT.log,1.7,1.0,.9);cyl(g,.1,.1,.04,8,MAT.timber,1.7,1.55,.9);
    cyl(g,.2,.17,.35,8,MAT.timber,2.5,.18,.7);cyl(g,.2,.17,.35,8,MAT.timber,2.5,.18,1.2);
    bx(g,1.3,.1,.5,MAT.timber,.1,.55,1.4);for(let k=0;k<4;k++)bx(g,.2,.12,.2,MAT.cream,-.3+k*.3,.66,1.4);
    return g;},
  jamhouse(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.7,MAT.plaster,-.5,.55,-.8);bx(g,2.1,.1,1.8,MAT.timber,-.5,1.1,-.8);gab(g,2.3,1.6,.7,MAT.tile,1.1,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);chim(g,.4,2.0,-1.1,.8);
    // paiolo di rame sul fuoco, vasi di conserve sigillati con la cera e scaffale di frutta candita
    cyl(g,.45,.35,.4,12,MAT.iron,1.8,.3,.9);cyl(g,.38,.38,.05,12,MAT.red,1.8,.52,.9);
    bx(g,1.4,.08,.4,MAT.timber,.3,.5,1.5);bx(g,1.4,.08,.4,MAT.timber,.3,.9,1.5);
    for(let k=0;k<4;k++){cyl(g,.12,.12,.25,8,MAT.glass,-.2+k*.35,.66,1.5);cyl(g,.12,.12,.25,8,MAT.red,-.2+k*.35,1.06,1.5);}
    return g;},
  orchard(b){const g=new THREE.Group();
    // filari di meli e peri con i frutti, un capanno per le ceste e la scala a pioli
    bx(g,1.2,.9,1.0,MAT.log,-2.2,.45,-1.6);gab(g,1.4,1.2,.6,MAT.thatch,.4,-2.2,-1.6);bx(g,.35,.6,.06,MAT.door,-2.2,.3,-1.08);
    for(let r=0;r<2;r++)for(let c=0;c<3;c++){const x=-1.0+c*1.4,z=.2+r*1.5;cyl(g,.08,.1,.7,6,MAT.logD,x,.35,z);sph(g,.55,MAT.leaf,x,1.0,z,1,.9,1);sph(g,.4,MAT.leaf2,x+.2,1.25,z-.1,1,.9,1);for(let k=0;k<3;k++)sph(g,.07,MAT.red,x-.3+k*.3,.95+k*.05,z+.4,1,1,1);}
    bx(g,.1,1.3,.04,MAT.timber,1.9,.65,1.4);bx(g,.1,1.3,.04,MAT.timber,2.2,.65,1.4);
    return g;},
  apiary(b){const g=new THREE.Group();
    bx(g,1.8,.9,1.4,MAT.plaster,-.6,.45,-.8);bx(g,1.9,.1,1.5,MAT.timber,-.6,.9,-.8);gab(g,2.1,1.4,.6,MAT.thatch,1.0,-.6,-.8);bx(g,.45,.7,.06,MAT.door,-1.0,.35,-.08);
    // arnie di paglia su ceppi e fiori attorno
    for(const [x,z] of[[.6,.7],[1.5,.7],[2.4,.7],[1.0,1.7],[1.95,1.7]]){bx(g,.5,.25,.5,MAT.log,x,.12,z);cyl(g,.24,.28,.4,10,MAT.thatch,x,.45,z);sph(g,.2,MAT.thatch,x,.72,z,1,.8,1);}
    for(let i=0;i<6;i++)sph(g,.1,MAT.leaf2,.3+i*.45,.1,2.4,1,1,1);
    return g;},
  chandler(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.6,MAT.plaster,-.5,.5,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.5,1.0,-.8);gab(g,2.3,1.6,.65,MAT.tile,1.1,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);
    // calderone per la cera e candele appese ad asciugare su un'asta
    cyl(g,.4,.35,.45,10,MAT.iron,1.6,.25,.9);bx(g,.06,1.0,.06,MAT.timber,.5,.5,1.1);bx(g,.06,1.0,.06,MAT.timber,2.6,.5,1.1);bx(g,2.2,.05,.05,MAT.timber,1.55,1.0,1.1);
    for(let i=0;i<7;i++)cyl(g,.04,.04,.4,6,MAT.plaster,.75+i*.28,.78,1.1);
    return g;},
  brewery(b){const g=new THREE.Group();
    bx(g,2.6,1.3,2.0,MAT.plaster,-.5,.65,-.9);bx(g,2.7,.1,2.1,MAT.timber,-.5,1.3,-.9);gab(g,2.9,2.0,.8,MAT.tile,1.1,-.5,-.9);bx(g,.5,.8,.06,MAT.door,-1.0,.4,.12);
    // grandi botti e caldaia con il comignolo
    chim(g,.4,2.2,-1.0,.9);cyl(g,.45,.45,.8,10,MAT.timber,2.2,.4,.8);cyl(g,.45,.45,.8,10,MAT.timber,2.2,.4,-.7,0,0);cyl(g,.4,.4,.7,10,MAT.timber,1.4,.35,1.4);
    for(const y of[.2,.6])cyl(g,.47,.47,.04,10,MAT.iron,2.2,y,.8);
    return g;},
  tannery(b){const g=new THREE.Group();
    bx(g,1.8,1.0,1.5,MAT.logD,-1.2,.5,-.9);for(const y of[.2,.5,.8])bx(g,1.86,.05,1.56,MAT.timber,-1.2,y,-.9);
    gab(g,2.0,1.6,.65,MAT.thatch,1.0,-1.2,-.9);bx(g,.5,.8,.06,MAT.door,-1.2,.4,-.12);
    // vasche di concia rivestite di mattoni, telai con le pelli tese e mucchio di corteccia
    for(const [x,z] of[[.6,.6],[1.8,.6],[.6,1.6],[1.8,1.6]]){bx(g,1.0,.2,.9,MAT.brick,x,.1,z);bx(g,.86,.05,.76,MAT.soil,x,.22,z);}
    for(const x of[1.2,1.8,2.4]){bx(g,.06,1.1,.06,MAT.timber,x,.55,-.5);bx(g,.5,.7,.04,MAT.log,x,.8,-.5);}
    sph(g,.4,MAT.fw,2.5,.18,1.1,1.3,.5,1);
    return g;},
  cobbler(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.6,MAT.plaster,-.5,.5,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.5,1.0,-.8);gab(g,2.3,1.6,.65,MAT.tile,1.1,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);
    // banco con scarpe e rotoli di cuoio, insegna con lo stivale
    bx(g,1.4,.5,.6,MAT.log,1.5,.25,.9);for(const x of[1.1,1.5,1.9])bx(g,.3,.15,.14,MAT.door,x,.58,.9);
    cyl(g,.18,.18,.5,8,MAT.fw,2.6,.25,.8,0,Math.PI/2);bx(g,.06,1.3,.06,MAT.timber,.6,.65,1.1);bx(g,.4,.3,.05,MAT.fw,.6,1.3,1.1);
    return g;},
  shipyard(b){const g=new THREE.Group();
    bx(g,2.8,1.3,2.0,MAT.log,-.8,.65,-1.0);bx(g,2.9,.1,2.1,MAT.timber,-.8,1.3,-1.0);gab(g,3.1,1.9,.8,MAT.thatch,1.1,-.8,-1.0);bx(g,.6,.9,.06,MAT.door,-1.2,.45,.02);
    // scalo di costruzione con lo scafo in cantiere, ordinate e barile di pece
    bx(g,3.4,.12,1.2,MAT.timber,1.5,.1,1.6);for(let i=0;i<6;i++){bx(g,.08,.8,1.0,MAT.fw,.2+i*.5,.55,1.6);}bx(g,3.2,.1,.2,MAT.timber,1.5,.95,1.6);
    for(const z of[1.0,2.2])bx(g,.06,1.2,.06,MAT.timber,3.0,.6,z);cyl(g,.3,.3,.6,10,MAT.timber,-.6,.3,1.5);cyl(g,.31,.31,.05,10,MAT.soil,-.6,.62,1.5);
    return g;},
  sawmill(b){const g=new THREE.Group();
    bx(g,3.0,1.2,2.0,MAT.log,-.6,.6,-1.0);bx(g,3.1,.1,2.1,MAT.timber,-.6,1.2,-1.0);gab(g,3.3,1.8,.8,MAT.thatch,1.1,-.6,-1.0);bx(g,.6,.9,.06,MAT.door,-1.2,.45,.02);
    // ruota ad acqua, carrello della sega e cataste di tronchi e assi
    cyl(g,.8,.8,.2,14,MAT.timber,1.2,.8,-.6,0,Math.PI/2);cyl(g,.12,.12,.4,8,MAT.iron,1.2,.8,-.6,0,Math.PI/2);
    bx(g,2.2,.12,.5,MAT.timber,-.4,.55,1.0);bx(g,.1,.7,.1,MAT.iron,-.4,.9,1.0);
    for(const y of[.2,.5])cyl(g,.25,.25,1.6,8,MAT.log,2.3,y,1.1,0,Math.PI/2);for(const y of[.1,.22,.34])bx(g,1.2,.1,.5,MAT.fw,-1.8,y,1.5);
    return g;},
  cooper(b){const g=new THREE.Group();
    bx(g,2.2,1.1,1.7,MAT.plaster,-.5,.55,-.85);bx(g,2.3,.1,1.8,MAT.timber,-.5,1.1,-.85);gab(g,2.5,1.7,.7,MAT.tile,1.1,-.5,-.85);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);
    // botti finite, cerchi di ferro e fasce di doghe
    for(const [x,z] of[[1.5,.9],[2.3,.9],[1.9,1.6]]){cyl(g,.38,.38,.7,10,MAT.timber,x,.35,z);for(const y of[.15,.55])cyl(g,.4,.4,.04,10,MAT.iron,x,y,z);}
    for(let i=0;i<6;i++)bx(g,.08,.9,.04,MAT.fw,-.3+i*.12,.45,1.0);
    return g;},
  armory(b){const g=new THREE.Group();
    bx(g,2.6,1.3,2.0,MAT.stone,-.6,.65,-1.0);bx(g,2.7,.1,2.1,MAT.timber,-.6,1.3,-1.0);gab(g,2.9,1.9,.8,MAT.tile,1.1,-.6,-1.0);bx(g,.6,.9,.06,MAT.door,-1.0,.45,.02);chim(g,.4,2.0,-1.4,.8);
    // rastrelliera con lance e spade, incudine e scudo alla parete
    bx(g,2.0,.06,.1,MAT.timber,1.4,1.0,1.0);bx(g,2.0,.06,.1,MAT.timber,1.4,.4,1.0);for(let i=0;i<5;i++){bx(g,.05,1.6,.05,MAT.log,.7+i*.35,.8,1.0);bx(g,.1,.18,.05,MAT.iron,.7+i*.35,1.68,1.0);}
    bx(g,.5,.3,.3,MAT.iron,-.3,.15,1.2);bx(g,.4,.5,.05,MAT.fw,-1.9,.8,-.1);
    return g;},
  bowyer(b){const g=new THREE.Group();
    bx(g,2.0,1.0,1.6,MAT.log,-.5,.5,-.8);bx(g,2.1,.1,1.7,MAT.timber,-.5,1.0,-.8);gab(g,2.3,1.6,.65,MAT.thatch,1.0,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);
    // archi appesi, fascio di frecce e bersaglio di paglia
    for(const x of[.5,.9,1.3]){bx(g,.05,1.0,.05,MAT.timber,x,.7,1.0);bx(g,.02,1.0,.02,MAT.rope||MAT.fw,x+.08,.7,1.0);}
    cyl(g,.15,.15,.7,8,MAT.fw,1.9,.35,.9);cyl(g,.45,.45,.1,12,MAT.thatch,2.4,.7,1.7,0,Math.PI/2);bx(g,.06,.7,.06,MAT.timber,2.4,.35,1.6);
    return g;},
  wheelwright(b){const g=new THREE.Group();
    bx(g,2.4,1.1,1.8,MAT.log,-.6,.55,-.9);bx(g,2.5,.1,1.9,MAT.timber,-.6,1.1,-.9);gab(g,2.7,1.7,.75,MAT.thatch,1.1,-.6,-.9);bx(g,.6,.85,.06,MAT.door,-.9,.42,.02);
    // carro con le ruote cerchiate e ruota appoggiata
    bx(g,1.6,.2,.9,MAT.timber,1.6,.55,1.3);bx(g,1.6,.4,.08,MAT.fw,1.6,.8,1.74);for(const x of[1.1,2.1])cyl(g,.4,.4,.1,12,MAT.iron,x,.4,.8,0,Math.PI/2);for(const x of[1.1,2.1])cyl(g,.4,.4,.1,12,MAT.timber,x,.4,1.8,0,Math.PI/2);
    cyl(g,.5,.5,.1,14,MAT.timber,-1.7,.5,.2,0,0);
    return g;},
  winery(b){const g=new THREE.Group();
    bx(g,2.4,1.2,1.9,MAT.stone,-.6,.6,-.9);bx(g,2.5,.1,2.0,MAT.timber,-.6,1.2,-.9);gab(g,2.7,1.8,.75,MAT.tile,1.1,-.6,-.9);bx(g,.6,.9,.06,MAT.door,-.8,.45,.07);
    // filari di vite davanti e botti all'ingresso
    for(const z of[.9,1.7]){for(let x=.4;x<=2.8;x+=.55){bx(g,.08,.7,.08,MAT.timber,x,.35,z);}bx(g,2.6,.35,.18,MAT.leaf2,1.6,.55,z);}
    cyl(g,.35,.35,.6,10,MAT.timber,-1.0,.3,.9,0,Math.PI/2);cyl(g,.35,.35,.6,10,MAT.timber,-1.0,.3,1.5,0,Math.PI/2);
    return g;},
  alumworks(b){const g=new THREE.Group();
    bx(g,2.0,1.1,1.7,MAT.stone,-.5,.55,-.8);bx(g,2.1,.1,1.8,MAT.timber,-.5,1.1,-.8);gab(g,2.3,1.6,.7,MAT.tile,1.1,-.5,-.8);bx(g,.5,.8,.06,MAT.door,-.9,.4,.02);chim(g,.4,2.1,-1.1,.8);
    // forno d'arrostimento, cumuli di pietra alunifera e cristalli bianchi d'allume nelle ceste
    cyl(g,.5,.6,.9,10,MAT.stoneD,1.7,.45,.9);for(let k=0;k<4;k++)sph(g,.18,MAT.stone,.2+k*.28,.18,1.3+(k%2)*.25,1,.9,1);
    for(const x of[2.6,3.0]){cyl(g,.22,.2,.3,8,MAT.timber,x,.15,.6);sph(g,.16,MAT.plaster,x,.38,.6,1,.8,1);}
    return g;},
  dyehouse(b){const g=new THREE.Group();
    bx(g,2.2,1.2,1.8,MAT.plaster,-.7,.6,-.9);for(const x of[-1.5,-.7,.1])bx(g,.07,1.2,1.84,MAT.timber,x,.6,-.9);
    gab(g,2.4,1.9,.75,MAT.tile,1.2,-.7,-.9);bx(g,.55,.85,.06,MAT.door,-1.0,.42,.02);chim(g,-.2,1.6,-1.3,.7);
    // tre tini di tintura e tessuti stesi ad asciugare
    for(const [x,c] of[[.7,MAT.red],[1.4,MAT.blue],[2.1,MAT.leaf]]){cyl(g,.32,.3,.5,10,MAT.logD,x,.25,.9);cyl(g,.26,.26,.04,10,c,x,.5,.9);}
    for(const sx of[-1.9,-.3])bx(g,.07,1.3,.07,MAT.timber,sx,.65,1.0);bx(g,1.8,.05,.05,MAT.timber,-1.1,1.3,1.0);
    for(const [x,c] of[[-1.7,MAT.red],[-1.3,MAT.blue],[-.9,MAT.red],[-.5,MAT.blue]])bx(g,.3,.7,.03,c,x,.9,1.0);
    return g;},
  tailor(b){const g=new THREE.Group();
    bx(g,2.6,1.35,2.0,MAT.plaster,-.2,.68,-.6);bx(g,2.7,.1,2.1,MAT.timber,-.2,1.35,-.6);gab(g,2.8,2.2,.8,MAT.tile,1.4,-.2,-.6);
    bx(g,.6,.95,.06,MAT.door,-.6,.48,.42);bx(g,.5,.5,.06,MAT.glass,.5,.85,.42);
    for(let k=0;k<5;k++)bx(g,.28,.05,.9,k%2?MAT.red:MAT.cream,-1.0+k*.28,1.0,1.0).rotation.x=-.4;
    for(const sx of[-1.1,.3])bx(g,.06,.75,.06,MAT.timber,sx,.5,1.45);
    cyl(g,.1,.16,.8,7,MAT.timber,1.3,.4,1.1);sph(g,.16,MAT.plaster,1.3,.95,1.1);bx(g,.4,.5,.25,MAT.cloth,1.3,.62,1.1);
    for(const [x,c] of[[-.7,MAT.blue],[-.4,MAT.red],[-.1,MAT.cloth]])cyl(g,.13,.13,.7,8,c,x,.14,1.25,0,Math.PI/2);
    return g;},
  fisher(b){const g=new THREE.Group();
    bx(g,2.2,1.2,1.7,MAT.log,-.3,.6,-.8);for(const y of[.2,.5,.8,1.1])bx(g,2.26,.05,1.76,MAT.logD,-.3,y,-.8);
    gab(g,2.4,1.8,.75,MAT.thatch,1.2,-.3,-.8);bx(g,.55,.85,.06,MAT.door,-.3,.42,.08);
    for(const sx of[.9,1.9])bx(g,.07,1.2,.07,MAT.timber,sx,.6,.5);bx(g,1.2,.06,.06,MAT.timber,1.4,1.2,.5);
    for(let k=0;k<4;k++){bx(g,.07,.3,.05,MAT.fishM,1.05+k*.25,1.0,.5);}
    // barca e rete
    bx(g,1.5,.25,.6,MAT.logD,-1.0,.14,1.4);bx(g,1.2,.06,.4,MAT.log,-1.0,.3,1.4);cyl(g,.03,.03,1.1,4,MAT.timber,-1.0,.85,1.4);
    bx(g,.9,.04,.7,MAT.cream,.9,.05,1.3);bx(g,.06,.4,.06,MAT.timber,.5,.2,1.0);bx(g,.06,.4,.06,MAT.timber,1.3,.2,1.0);
    return g;},
  hunter(b){const g=new THREE.Group();
    bx(g,2.2,1.2,1.8,MAT.logD,-.3,.6,-.7);for(const y of[.2,.5,.8,1.1])bx(g,2.26,.05,1.86,MAT.timber,-.3,y,-.7);
    gab(g,2.4,1.9,.8,MAT.thatch,1.2,-.3,-.7);bx(g,.55,.85,.06,MAT.door,-.3,.42,.22);
    for(const sx of[-.1,.1]){bx(g,.05,.35,.05,MAT.cream,sx,1.55,.25).rotation.z=sx*3;}bx(g,.35,.08,.08,MAT.timber,0,1.4,.25);
    // pelli stese e carne appesa
    for(const sx of[.9,1.9])bx(g,.07,1.3,.07,MAT.timber,sx,.65,.9);bx(g,1.2,.06,.06,MAT.timber,1.4,1.3,.9);
    bx(g,.4,.7,.04,MAT.horse,1.1,.9,.9);bx(g,.4,.6,.04,MAT.wool,1.7,.95,.9);
    for(const x of[1.25,1.55])bx(g,.12,.3,.1,MAT.meatM,x,1.1,.55);
    // bersaglio e ceppo
    cyl(g,.4,.4,.06,10,MAT.cream,-1.4,.7,1.1,Math.PI/2,0);cyl(g,.18,.18,.06,10,MAT.red,-1.4,.7,1.14,Math.PI/2,0);bx(g,.07,.7,.07,MAT.timber,-1.4,.35,1.05);
    return g;},
  tavern(b){const g=new THREE.Group();
    bx(g,3.6,1.3,2.2,MAT.plaster,-.2,.65,-.2);bx(g,3.7,.1,2.3,MAT.timber,-.2,1.3,-.2);bx(g,3.2,1.0,2.0,MAT.plaster,-.2,1.85,-.2);
    for(const x of[-1.7,-.5,.7,1.3])bx(g,.1,2.3,.1,MAT.timber,x,1.15,.95);
    gab(g,3.8,2.3,1.0,MAT.tile,2.35,-.2,-.2);
    bx(g,.6,.95,.06,MAT.door,-.2,.48,.92);for(const x of[-1.2,.8])bx(g,.4,.4,.06,MAT.glass,x,.8,.92);for(const x of[-1.0,-.2,.6])bx(g,.3,.35,.06,MAT.glass,x,1.85,.82);
    chim(g,1.1,2.9,-.7,.7);
    // insegna con boccale e botti
    bx(g,.08,.08,.7,MAT.timber,1.75,1.7,1.25);bx(g,.5,.4,.05,MAT.gold,1.75,1.4,1.55);cyl(g,.1,.1,.18,8,MAT.logD,1.75,1.4,1.59,Math.PI/2,0);
    for(const [x,z] of[[-1.9,1.2],[-1.5,1.35],[-1.7,.95]])cyl(g,.26,.26,.5,10,MAT.logD,x,.25,z);
    bx(g,.8,.06,.4,MAT.log,.9,.5,1.35);for(const sx of[.6,1.2])bx(g,.06,.5,.06,MAT.timber,sx,.25,1.35);
    return g;},
  mercery(b){const g=new THREE.Group();
    bx(g,3.4,1.2,2.2,MAT.plaster,-.2,.6,-.2);bx(g,3.5,.1,2.3,MAT.timber,-.2,1.2,-.2);bx(g,3.0,.9,2.0,MAT.wattle,-.2,1.7,-.2);
    for(const x of[-1.7,-.5,.9,1.3])bx(g,.09,2.15,.09,MAT.timber,x,1.07,.93);
    gab(g,3.6,2.1,1.0,MAT.tile,2.15,-.2,-.2);
    bx(g,.55,.9,.06,MAT.door,.6,.46,.92);bx(g,1.3,.6,.06,MAT.glass,-.9,.8,.92);for(const x of[-.9,.3])bx(g,.4,.4,.06,MAT.glass,x,1.75,.82);
    chim(g,1.0,2.7,-.7,.7);
    // tettoia rossa sul banco e pezze di stoffa colorate
    bx(g,2.6,.07,.9,MAT.red,-.5,1.1,1.4).rotation.x=.3;
    for(const x of[-1.75,.75])bx(g,.06,1.1,.06,MAT.timber,x,.55,1.8);
    bx(g,2.2,.5,.45,MAT.log,-.5,.25,1.45);
    for(const [c,x] of[[MAT.cloth,-1.3],[MAT.blue,-.95],[MAT.cream,-.6],[MAT.gold,-.25],[MAT.leaf,.1]])bx(g,.28,.3,.32,c,x,.65,1.45);
    // insegna a bandiera con rocchetto d'oro
    bx(g,.08,.08,.7,MAT.timber,1.75,1.7,1.25);bx(g,.45,.45,.05,MAT.plaster,1.75,1.38,1.58);cyl(g,.12,.12,.16,8,MAT.gold,1.75,1.38,1.64,Math.PI/2,0);
    // balle di tessuto e cassette accanto alla porta
    cyl(g,.2,.2,.5,10,MAT.cloth,1.3,.25,1.4);bx(g,.4,.3,.4,MAT.fw,1.45,.15,1.0);
    return g;},
  taxoffice(b){const g=new THREE.Group();
    bx(g,3.2,1.4,2.2,MAT.stone,-.2,.7,-.2);bx(g,3.3,.1,2.3,MAT.stoneD,-.2,1.4,-.2);bx(g,2.8,.9,2.0,MAT.plaster,-.2,1.9,-.2);
    for(const x of[-1.6,-.4,.8,1.2])bx(g,.09,2.3,.09,MAT.timber,x,1.15,.93);
    gab(g,3.4,2.3,1.0,MAT.slate,2.35,-.2,-.2);
    bx(g,.55,.95,.06,MAT.door,.5,.48,.92);for(const x of[-.9,-.1])bx(g,.4,.45,.06,MAT.glass,x,1.9,.82);bx(g,.9,.5,.06,MAT.glass,-.9,.8,.92);
    chim(g,1.0,2.8,-.7,.7);
    // sportello con le sbarre, cassa e insegna con una moneta d'oro
    bx(g,1.2,.08,.5,MAT.log,-1.0,.6,1.35);for(const x of[-1.5,-1.2,-.9,-.6])bx(g,.04,.5,.04,MAT.stoneD,x,.88,1.58);
    bx(g,.5,.35,.35,MAT.logD,-1.45,.18,1.35);bx(g,.54,.08,.38,MAT.gold,-1.45,.38,1.35);
    bx(g,.08,.08,.7,MAT.timber,1.75,1.7,1.25);bx(g,.45,.45,.05,MAT.plaster,1.75,1.38,1.58);cyl(g,.15,.15,.06,10,MAT.gold,1.75,1.38,1.64,Math.PI/2,0);
    return g;},
  hall(b){const g=new THREE.Group();
    bx(g,4.6,.18,5.0,MAT.stoneD,0,.09,0);
    bx(g,4.0,1.9,2.4,MAT.plaster,0,1.1,-1.1);for(const x of[-1.9,-.95,0,.95,1.9])bx(g,.12,1.9,2.5,MAT.timber,x,1.1,-1.1);
    bx(g,4.1,.12,2.5,MAT.timber,0,2.05,-1.1);gab(g,4.3,2.6,1.4,MAT.tile,2.1,0,-1.1);
    bx(g,.9,1.3,.06,MAT.door,0,.8,.12);for(const x of[-1.4,1.4])bx(g,.5,.7,.06,MAT.glass,x,1.2,.12);
    // stendardi, falò e tavolate
    for(const [x,c] of[[-2.2,MAT.red],[2.2,MAT.blue]]){bx(g,.07,2.6,.07,MAT.timber,x,1.3,.5);bx(g,.5,.8,.04,c,x+.28,2.1,.5);bx(g,.2,.2,.05,MAT.gold,x+.28,2.1,.53);}
    for(let k=0;k<4;k++)bx(g,.16,.12,.16,MAT.log,-.1+(k%2)*.2,.2+(k>>1)*.1,1.5);bx(g,.3,.35,.3,MAT.fire,.0,.46,1.5);
    for(const sx of[-1.5,1.5]){bx(g,1.2,.07,.45,MAT.log,sx,.55,1.5);bx(g,.06,.5,.06,MAT.timber,sx-.5,.27,1.5);bx(g,.06,.5,.06,MAT.timber,sx+.5,.27,1.5);bx(g,1.2,.05,.2,MAT.logD,sx,.3,1.9);bx(g,1.2,.05,.2,MAT.logD,sx,.3,1.1);}
    cyl(g,.05,.05,2.2,6,MAT.timber,-.1,1.1,-2.0);return g;}
};
BUILD.tent=function(b){const g=new THREE.Group();
  gable(g,1.25,1.15,.75,MAT.cream,0);bx(g,.34,.5,.04,MAT.door,0,.25,.6);
  for(const sx of[-.62,.62])cyl(g,.03,.03,.9,5,MAT.timber,sx,.45,.55);bx(g,.05,.05,1.15,MAT.timber,0,.82,0);
  bx(g,.4,.12,.4,MAT.timber,.9,.06,.4);return g;};
BUILD.watchtower=function(b){const g=new THREE.Group();
  bx(g,1.9,.5,1.9,MAT.stoneD,0,.25,0);bx(g,1.5,3.6,1.5,MAT.stone,0,2.3,0);bx(g,2.1,.4,2.1,MAT.timber,0,4.3,0);
  for(const sx of[-.95,.95])for(const sz of[-.95,.95])bx(g,.14,.7,.14,MAT.timber,sx,4.8,sz);
  for(const sx of[-.95,.95])bx(g,.08,.14,1.9,MAT.timber,sx,5.05,0);
  for(const sz of[-.95,.95])bx(g,1.9,.14,.08,MAT.timber,0,5.05,sz);
  cone(g,1.6,1.3,4,MAT.slate,0,5.7,0,Math.PI/4);bx(g,.5,.9,.06,MAT.door,0,.45,.77);
  cyl(g,.03,.03,1.1,5,MAT.timber,.9,6.3,.9);bx(g,.6,.35,.03,MAT.red,1.2,6.6,.9);return g;};
// v206: il castello a moduli. Unità del modello = unità di mondo (1 cella = CS ≈ 0,67). Cortina 6×2 celle = 4,0 × 1,33; torre d'angolo 4×4 = 2,67²; porta 6×2 con corsia libera al centro; mastio 10×10 = 6,67².
BUILD.keep=function(b){const g=new THREE.Group(),lv=Math.min(3,Math.max(1,b.lv|0||1)),up=lv>=2?2.4:0; // v207: il Mastio cresce col livello: dal 2 un piano in più, dal 3 stendardi sulle torrette
  bx(g,6.0,.5,6.0,MAT.stoneD,0,.25,0);
  bx(g,5.2,6.0,5.2,MAT.stone,0,3.5,0);
  bx(g,5.4,.25,5.4,MAT.stoneD,0,3.0,0);bx(g,5.4,.25,5.4,MAT.stoneD,0,5.4,0);
  bx(g,5.9,.4,5.9,MAT.stoneD,0,6.7,0);
  for(let i=-2;i<=2;i++)for(const sd of[-2.8,2.8]){bx(g,.5,.55,.35,MAT.stone,i*1.15,7.2,sd);bx(g,.35,.55,.5,MAT.stone,sd,7.2,i*1.15);}
  for(const sx of[-2.6,2.6])for(const sz of[-2.6,2.6]){cyl(g,.62,.72,8.0,10,MAT.stone,sx,4.0,sz);cyl(g,.8,.66,.35,10,MAT.stoneD,sx,7.9,sz);cone(g,.9,1.4,10,MAT.slate,sx,8.8,sz);}
  if(lv>=2){bx(g,3.8,2.4,3.8,MAT.stone,0,8.7,0);bx(g,4.1,.25,4.1,MAT.stoneD,0,9.95,0);for(const sx of[-1,1]){bx(g,.4,.7,.08,MAT.glass,sx,8.8,1.92);bx(g,.08,.7,.4,MAT.glass,1.92*sx,8.8,0);}}
  cone(g,3.3,1.8,4,MAT.slate,0,8.4+up,0,Math.PI/4);
  cyl(g,.04,.04,1.6,5,MAT.timber,0,10.1+up,0);bx(g,.9,.5,.04,MAT.red,.46,10.5+up,0);
  if(lv>=3)for(const sx of[-2.6,2.6])for(const sz of[-2.6,2.6]){cyl(g,.03,.03,1.1,5,MAT.timber,sx,10.0,sz);bx(g,.55,.32,.03,MAT.red,sx+.3,10.3,sz);}
  // portale con stipite di pietra e scala davanti
  bx(g,1.6,2.3,.14,MAT.stoneD,0,1.65,2.62);bx(g,1.1,1.9,.12,MAT.door,0,1.55,2.68);bx(g,1.8,.3,.8,MAT.stoneD,0,.15,3.4);
  for(const sx of[-1.5,1.5]){bx(g,.5,.8,.08,MAT.glass,sx,3.9,2.62);bx(g,.5,.8,.08,MAT.glass,sx,5.9,2.62);}
  for(const sx of[-1.2,1.2])bx(g,.12,.8,.08,MAT.door,sx,4.4,-2.62);
  for(const sz of[-1.2,1.2]){bx(g,.08,.8,.12,MAT.door,-2.62,4.4,sz);bx(g,.08,.8,.12,MAT.door,2.62,4.4,sz);}
  return g;};
BUILD.curtain=function(b){const g=new THREE.Group();
  bx(g,4.0,.35,1.3,MAT.stoneD,0,.17,0);
  bx(g,4.0,2.7,1.0,MAT.stone,0,1.7,0);
  bx(g,4.0,.18,1.3,MAT.stoneD,0,3.1,0);
  for(let i=0;i<6;i++){const x=-1.667+i*.667;for(const z of[-.52,.52])bx(g,.4,.5,.2,MAT.stone,x,3.45,z);}
  for(const x of[-1,1])for(const z of[-.51,.51])bx(g,.1,.55,.08,MAT.door,x,2.0,z);
  return g;};
BUILD.cornertower=function(b){const g=new THREE.Group();
  bx(g,2.6,.4,2.6,MAT.stoneD,0,.2,0);
  cyl(g,1.12,1.3,5.2,14,MAT.stone,0,3.0,0);
  cyl(g,1.45,1.3,.5,14,MAT.stoneD,0,5.85,0);
  cone(g,1.65,2.3,14,MAT.slate,0,7.25,0);
  for(let k=0;k<4;k++){const a=k*Math.PI/2+.4;bx(g,.1,.7,.1,MAT.door,Math.cos(a)*1.17,3.6,Math.sin(a)*1.17);}
  cyl(g,.03,.03,1.0,5,MAT.timber,0,8.9,0);bx(g,.5,.3,.03,MAT.red,.28,9.1,0);
  return g;};
BUILD.castlegate=function(b){const g=new THREE.Group();
  for(const sx of[-1.33,1.33]){
    bx(g,1.34,.35,1.34,MAT.stoneD,sx,.17,0);
    bx(g,1.2,5.2,1.2,MAT.stone,sx,3.0,0);
    bx(g,1.5,.35,1.5,MAT.stoneD,sx,5.75,0);
    cone(g,1.15,1.7,4,MAT.slate,sx,6.8,0,Math.PI/4);
    bx(g,.1,.7,.08,MAT.door,sx,3.6,.62);bx(g,.1,.7,.08,MAT.door,sx,3.6,-.62);
    cyl(g,.03,.03,1.0,5,MAT.timber,sx,8.1,0);bx(g,.5,.3,.03,MAT.red,sx+.28,8.3,0);
  }
  bx(g,1.34,2.7,1.0,MAT.stone,0,4.25,0);bx(g,1.34,.3,1.3,MAT.stoneD,0,5.75,0);
  for(const x of[-.45,.45])bx(g,.4,.5,.2,MAT.stone,x,6.15,.52);
  for(const x of[-.45,.45])bx(g,.4,.5,.2,MAT.stone,x,6.15,-.52);
  // saracinesca alzata sotto l'architrave e pedana di legno sulla corsia
  for(let k=-2;k<=2;k++)bx(g,.05,1.1,.05,MAT.iron,k*.24,2.45,0);bx(g,1.2,.05,.05,MAT.iron,0,2.75,0);bx(g,1.3,.06,1.34,MAT.timber,0,.03,0);
  return g;};
BUILD.barracks=function(b){const g=new THREE.Group();
  bx(g,3.6,.4,3.4,MAT.stoneD,0,.2,0);bx(g,3.4,1.6,3.0,MAT.stone,0,1.2,0);gable(g,3.6,3.0,1.2,MAT.slate,2.0);
  bx(g,.9,1.2,.06,MAT.door,0,.8,1.52);for(const sx of[-1.1,1.1])bx(g,.4,.5,.06,MAT.glass,sx,1.5,1.52);
  cyl(g,.04,.04,2.4,5,MAT.timber,1.7,1.6,1.5);bx(g,.7,.5,.03,MAT.red,2.05,2.5,1.5);
  cyl(g,.05,.05,.9,5,MAT.timber,-1.4,.5,2.2);bx(g,.5,.08,.08,MAT.timber,-1.4,.85,2.2);return g;};
// ---------- v113: animazioni degli edifici ----------
// Ogni edificio costruito dal giocatore (non le case) ha una piccola scena viva: artigiani al lavoro, bambini che giocano,
// ruote, fiamme, fumo, insegne al vento. Il montaggio avviene in mountBody (ANIM[tipo]); il movimento in animTick, solo a edificio
// finito e vicino alla camera. Si animano solo quando qualcuno ci sta lavorando davvero (stato di lavoro dell'addetto, non il solo
// posto assegnato): vedi actTick/animOn. Giochi e aiuole: solo con abitanti vicini, di giorno. Ruote e fiamme riposano a vuoto.
// I pezzi del modello che si muovono si trovano per coordinate (A.pk), così i modelli restano intatti.
const FSK=L(0xe0b48c),FMC={},fmat=c=>FMC[c]||(FMC[c]=L(c));
const sm01=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const PUFG=new THREE.SphereGeometry(.12,6,5),SPKG=new THREE.BoxGeometry(.06,.06,.06);
const ANIM={};
function mkFig(par,x,z,ry,col,sc){
  const g=new THREE.Group(),t=new THREE.Group(),m=fmat(col);
  cyl(t,.16,.25,.62,8,m,0,.31,0);sph(t,.16,FSK,0,.76,0);cone(t,.17,.24,8,fmat(col^0x303030),0,.95,0);
  const arm=sx=>{const a=new THREE.Group();a.position.set(sx*.22,.56,0);bx(a,.08,.34,.08,m,0,-.17,0);sph(a,.05,FSK,0,-.36,0);t.add(a);return a;};
  const F={g,t,aL:arm(-1),aR:arm(1)};
  g.add(t);g.position.set(x,0,z);g.rotation.y=ry||0;g.scale.setScalar(sc||.8);par.add(g);return F;
}
function figTool(F,k){
  const h=new THREE.Group();h.position.y=-.36;F.aR.add(h);
  const T={
    axe:()=>{bx(h,.04,.5,.04,MAT.timber,0,-.25,0);bx(h,.05,.14,.16,MAT.iron,0,-.5,.06);},
    hammer:()=>{bx(h,.04,.38,.04,MAT.timber,0,-.19,0);bx(h,.1,.1,.2,MAT.iron,0,-.4,0);},
    pick:()=>{bx(h,.04,.5,.04,MAT.timber,0,-.25,0);bx(h,.04,.05,.36,MAT.iron,0,-.5,0);},
    spade:()=>{bx(h,.04,.55,.04,MAT.timber,0,-.27,0);bx(h,.16,.2,.03,MAT.iron,0,-.6,0);},
    ladle:()=>{bx(h,.03,.5,.03,MAT.timber,0,-.25,0);cyl(h,.07,.05,.08,6,MAT.iron,0,-.52,0);},
    broom:()=>{bx(h,.03,.55,.03,MAT.timber,0,-.27,0);bx(h,.2,.14,.06,MAT.hay,0,-.58,0);},
    plane:()=>{bx(h,.12,.06,.3,MAT.timber,0,-.04,.1);},
    mug:()=>{cyl(h,.06,.05,.1,6,MAT.logD,0,-.04,.06);},
    bow:()=>{bx(h,.03,.6,.03,MAT.timber,0,-.1,.12);bx(h,.01,.6,.01,MAT.cream,0,-.1,.08);},
    stick:()=>{bx(h,.03,.7,.03,MAT.timber,0,-.3,0);}
  };
  (T[k]||T.hammer)();return h;
}
const POSE={
  idle(){},
  swing(F,T,ph){const p=(T*.85+ph)%1;let a;if(p<.55)a=-.25-2.3*sm01(p/.55);else if(p<.68)a=-2.55+2.3*sm01((p-.55)/.13);else a=-.25;F.aR.rotation.x=a;F.aL.rotation.x=a*.8;F.t.rotation.x=p>.55&&p<.72?.3:0;},
  plane(F,T,ph){const s=Math.sin(T*3.4+ph);F.aR.rotation.x=F.aL.rotation.x=-1.3+.28*s;F.t.rotation.x=.3+.1*s;},
  stir(F,T,ph){F.aR.rotation.x=-1.15+.12*Math.sin(T*4+ph);F.aR.rotation.z=.3*Math.cos(T*4+ph);F.aL.rotation.x=-.5;},
  scrub(F,T,ph){const s=Math.sin(T*7+ph);F.aR.rotation.x=-1+.4*s;F.aL.rotation.x=-1-.4*s;F.t.rotation.x=.25;},
  dig(F,T,ph){const p=(T*.7+ph)%1,u=p<.5?sm01(p*2):1-sm01((p-.5)*2);F.aR.rotation.x=F.aL.rotation.x=-.3-1*u;F.t.rotation.x=.45*(1-u);},
  push(F,T,ph){const s=Math.sin(T*1.8+ph)*.5+.5;F.aR.rotation.x=F.aL.rotation.x=-1-.5*s;F.t.rotation.x=.12*s;},
  offer(F,T,ph){F.aR.rotation.x=-1.4+.5*Math.sin(T*2.2+ph);F.aL.rotation.x=-.2;},
  wave(F,T,ph){F.aR.rotation.z=2.5+.4*Math.sin(T*6+ph);},
  drink(F,T,ph){const p=(T*.5+ph)%1;F.aR.rotation.x=p<.5?-.3-1.9*sm01(p*2):-2.2+1.9*sm01((p-.5)*2);},
  carry(F){F.aR.rotation.x=F.aL.rotation.x=-1.25;F.aR.rotation.z=F.aL.rotation.z=0;F.t.rotation.x=0;},
  pull(F,T,ph){F.aR.rotation.x=F.aL.rotation.x=-1.1;F.t.rotation.x=-.3-.15*Math.sin(T*2.4+ph);},
  hop(F,T,ph){F.g.position.y=Math.abs(Math.sin(T*5+ph))*.18;F.aR.rotation.z=1.2;F.aL.rotation.z=-1.2;}
};
function mkAnim(g){
  const R=new THREE.Group();g.add(R);
  const A={R,L:[]};
  A.pk=(x,y,z,par)=>{for(const c of (par||g).children)if(c.position&&Math.abs(c.position.x-x)<.004&&Math.abs(c.position.y-y)<.004&&Math.abs(c.position.z-z)<.004)return c;return null;};
  A.adopt=(ms,x,y,z)=>{const p=new THREE.Group();p.position.set(x,y,z);for(const m of ms){if(!m)continue;g.remove(m);m.position.set(m.position.x-x,m.position.y-y,m.position.z-z);p.add(m);}g.add(p);return p;};
  A.pivot=(m,x,y,z)=>m?A.adopt([m],x,y,z):null;
  A.fx=f=>{A.L.push(f);};
  A.sway=(m,ax,amp,sp,ph)=>{if(m)A.fx((dt,T)=>{m.rotation[ax]=amp*Math.sin(T*sp+(ph||0));});};
  A.spin=(m,ax,sp,w)=>{if(m)A.fx((dt,T,on)=>{if(on||!w)m.rotation[ax]+=sp*dt;});};
  A.bob=(m,y0,amp,sp,ph,w)=>{if(m)A.fx((dt,T,on)=>{m.position.y=y0+(on||!w?amp*Math.sin(T*sp+(ph||0)):0);});};
  A.flick=m=>{if(m)A.fx((dt,T,on)=>{m.scale.set(1,on?1+.22*Math.sin(T*13+(m.id|0)%7)+.12*Math.sin(T*23):.45,1);});};
  A.fig=(x,z,ry,col,o)=>{o=o||{};const F=mkFig(o.par||R,x,z,ry,col,o.sc);F.g.position.y=o.y||0;if(o.tool)figTool(F,o.tool);
    const P=POSE[o.pose||'idle'],ph=o.ph||0;
    A.fx((dt,T,on)=>{F.g.visible=on;if(on)P(F,T,ph);});return F;};
  A.walk=(x,z,col,pts,v,wait,o)=>{o=o||{};const F=mkFig(R,x,z,0,col,o.sc),y0=o.y||0;F.g.position.y=y0;if(o.tool)figTool(F,o.tool);
    if(o.load)o.load(F);
    let i=0,dir=1,w=0;
    A.fx((dt,T,on)=>{F.g.visible=on;if(!on)return;const gp=F.g.position;
      if(w>0){w-=dt;gp.y=y0;POSE[o.stop||'idle'](F,T,o.ph||0);return;}
      const q=pts[i],dx=q[0]-gp.x,dz=q[1]-gp.z,d=Math.hypot(dx,dz);
      if(d<.05){if(i+dir<0||i+dir>=pts.length)dir=-dir;i=Math.max(0,Math.min(pts.length-1,i+dir));w=wait||0;if(o.face!==undefined)F.g.rotation.y=o.face;return;}
      const s=Math.min(d,v*dt);gp.x+=dx/d*s;gp.z+=dz/d*s;gp.y=y0+Math.abs(Math.sin(T*11))*.05;
      F.g.rotation.y=o.back?Math.atan2(-dx,-dz):Math.atan2(dx,dz);POSE[o.go||'carry'](F,T,0);});return F;};
  A.emit=(x,y,z,o)=>{const ps=[];
    for(let k=0;k<(o.n||4);k++){const m=new THREE.Mesh(o.sq?SPKG:PUFG,new THREE.MeshBasicMaterial({color:o.col||0xd8d4cc,transparent:true,opacity:0,depthWrite:false}));m.visible=false;m.raycast=()=>{};R.add(m);ps.push({m,a:-1,vx:0,vy:0,vz:0});}
    let st=Math.random();
    A.fx((dt,T,on)=>{st-=dt;
      for(const p of ps){const m=p.m;
        if(p.a<0){if(on&&st<=0){st=(o.gap||1)*(.7+Math.random()*.6);p.a=0;p.vx=(o.vx||0)+(Math.random()-.5)*(o.sp||0);p.vy=o.vy||.5;p.vz=(Math.random()-.5)*(o.sp||0);m.position.set(x+(Math.random()-.5)*(o.w||0),y,z);m.visible=true;}continue;}
        p.a+=dt;p.vy-=(o.g||0)*dt;m.position.x+=p.vx*dt;m.position.y+=p.vy*dt;m.position.z+=p.vz*dt;
        m.scale.setScalar((o.s0||1)+p.a*(o.grow||0));m.material.opacity=Math.max(0,(o.op||.5)*(1-p.a/o.life));
        if(p.a>=o.life){p.a=-1;m.visible=false;}}});};
  A.smoke=(x,y,z,o)=>A.emit(x,y,z,Object.assign({gap:.9,vy:.55,vx:.12,sp:.1,grow:1.4,life:3,op:.5,n:4,col:0xd8d4cc},o||{}));
  A.steam=(x,y,z,o)=>A.emit(x,y,z,Object.assign({gap:.5,vy:.7,sp:.15,grow:1.2,life:1.5,op:.4,n:4,s0:.6,col:0xf2f2f2,w:.2},o||{}));
  A.sparks=(x,y,z,o)=>A.emit(x,y,z,Object.assign({gap:.55,vy:1.3,sp:1.4,g:5,life:.6,op:1,n:6,sq:1,col:0xffb040},o||{}));
  A.birds=(cx,cy,cz,r,n,col)=>{for(let k=0;k<n;k++){const b=new THREE.Group(),c=fmat(col||0xf2ede0),w1=new THREE.Group(),w2=new THREE.Group();
      bx(b,.16,.05,.06,c,0,0,0);bx(w1,.05,.01,.2,c,0,0,.1);bx(w2,.05,.01,.2,c,0,0,-.1);b.add(w1);b.add(w2);R.add(b);
      const ph=k*6.283/n,sp=.5+.1*k,rr=r*(1+.15*k);
      A.fx((dt,T)=>{b.visible=S.ph!=='night';const a=T*sp+ph;b.position.set(cx+Math.cos(a)*rr,cy+.3*Math.sin(T*1.3+ph),cz+Math.sin(a)*rr);b.rotation.y=Math.atan2(-Math.cos(a),-Math.sin(a));const f=Math.sin(T*14+ph)*.7;w1.rotation.x=f;w2.rotation.x=-f;});}};
  return A;
}
function animSetup(e){
  e.an=null;const b=e.b,fn=ANIM[b.type];if(!fn||b.type==='house')return;
  const A=mkAnim(e.body);fn(e.body,A,b);A.R.visible=false;e.an=A;
}
// chi sta lavorando davvero, calcolato una volta per fotogramma da actTick (frame2)
const WORKST=new Set(['shop','mill','tax']); // il lavoro fuori dall'edificio (bosco, cava, campo, riva) si anima sull'abitante: workScene
// edifici di presidio: non hanno un ciclo di lavoro, l'addetto sta al suo posto (fermo o in attesa) e questo conta come lavoro
const POSTS=new Set(['store','granary','inn','taxoffice','school','infirmary','herbalist','chapel','church','parish','abbey','cathedral']);
let actW=new Set(),drawC=[],pplC=[];
const ctrCell=b=>(b.y+(b.h>>1))*N+b.x+(b.w>>1);
function nearCell(c,r,list){const cx=c%N,cy=(c/N)|0;for(const q of list)if(Math.abs(q%N-cx)<=r&&Math.abs(((q/N)|0)-cy)<=r)return true;return false;}
function actTick(){
  actW=new Set();drawC=[];pplC=[];const bs=Sim.buildings();
  for(const v of Sim.villagers()){
    if(v.job){if(WORKST.has(v.state))actW.add(v.job);
      else if((v.state==='idle'||v.state==='wait')&&!v.moving){const jb=bs.get(v.job);if(jb&&POSTS.has(jb.type)&&nearCell(ctrCell(jb),Math.max(jb.w,jb.h)/2+2,[v.cell]))actW.add(v.job);}}
    if(v.state==='keep'&&v.stall)actW.add(v.stall);
    if(v.state==='learn'&&v.sch)actW.add(v.sch);
    if(v.state==='draw')drawC.push(v.cell);
    if(!v.inside)pplC.push(v.cell);
  }
}
function animOn(b){
  if(b.type==='well')return nearCell(ctrCell(b),3,drawC);
  if((b.want|0)>0||b.type==='stall')return actW.has(b.id);
  return S.ph!=='night'&&nearCell(ctrCell(b),Math.max(b.w,b.h)/2+3,pplC);
}
function animTick(e,dt){
  const A=e.an,b=e.b;if(!A)return;
  const done=b.state==='done';A.R.visible=done;if(!done)return;
  if(Math.hypot(e.root.position.x-cam.x,e.root.position.z-cam.z)>60+cam.dist*1.5)return;
  const on=animOn(b);
  for(const f of A.L)f(dt,clock,on);
}
// colori degli abiti e piccoli carichi
const FCL={bro:0x7a5a3a,blu:0x3a5f8a,ros:0xa8362a,ver:0x4f7a3a,ocr:0x8a6a2c,vio:0x6b4a6e,gri:0x5a6a72,nero:0x2a2a2a,bia:0xe8dcb8};
const ldSack=F=>sph(F.t,.18,MAT.hay,0,.55,.22,1,.8,1),ldBox=F=>bx(F.t,.34,.2,.22,MAT.log,0,.5,.22),ldBrick=F=>bx(F.t,.34,.16,.2,MAT.brick,0,.5,.22),ldFlour=F=>sph(F.t,.18,MAT.flour,0,.55,.22,1,.8,1);
// gallina che becchetta
function animHen(A,x,z,ry,ph){const h=new THREE.Group();bx(h,.2,.14,.12,MAT.hen,0,0,0);bx(h,.08,.1,.08,MAT.hen,.12,.08,0);bx(h,.04,.03,.04,MAT.carrot,.17,.07,0);h.position.set(x,.12,z);h.rotation.y=ry||0;A.R.add(h);
  A.fx((dt,T)=>{h.visible=S.ph!=='night';h.rotation.z=-.55*Math.max(0,Math.sin(T*3+(ph||0)));});}
// fune del gancio (cava, miniera): il blocco sale e scende e la fune si accorcia
function animHoist(A,m,rope,x,top,y0,amp,sp,rl){if(!m)return;A.fx((dt,T,on)=>{const y=y0+(on?amp*(.5+.5*Math.sin(T*sp)):0);m.position.y=y;if(rope){const len=Math.max(.1,top-(y+.2));rope.scale.y=len/(rl||1.2);rope.position.y=top-len/2;}});}
// cavallo che passeggia nel recinto, con le gambe che si muovono; si ferma a brucare
function animHorse(A,x0,x1,z){const h=new THREE.Group(),m=MAT.horse;
  bx(h,.7,.36,.28,m,0,.55,0);bx(h,.14,.4,.14,m,.4,.72,0).rotation.z=-.5;const hd=bx(h,.26,.13,.13,m,.58,.9,0);bx(h,.3,.05,.05,MAT.logD,-.42,.6,0).rotation.z=.6;
  const legs=[];for(const [lx,lz] of[[.28,.1],[.28,-.1],[-.28,.1],[-.28,-.1]]){const l=new THREE.Group();l.position.set(lx,.4,lz);bx(l,.08,.4,.08,m,0,-.2,0);h.add(l);legs.push(l);}
  const sad=new THREE.Group();bx(sad,.3,.07,.26,MAT.red,0,.76,0);bx(sad,.06,.1,.26,MAT.door,-.14,.8,0);bx(sad,.06,.1,.26,MAT.door,.14,.8,0);h.add(sad);
  h.position.set(x0,0,z);A.R.add(h);let x=x0,dir=1,w=1;
  A.fx((dt,T,on)=>{h.visible=on;sad.visible=(S.stock.saddles|0)>=1;if(!on)return;
    if(w>0){w-=dt;hd.position.y=.7;for(const l of legs)l.rotation.z=0;return;}
    x+=dir*.5*dt;if((dir>0&&x>=x1)||(dir<0&&x<=x0)){x=Math.max(x0,Math.min(x1,x));dir=-dir;w=2.5;}
    h.position.x=x;h.rotation.y=dir>0?0:Math.PI;hd.position.y=.9;
    const s=Math.sin(T*7);legs[0].rotation.z=legs[3].rotation.z=s*.5;legs[1].rotation.z=legs[2].rotation.z=-s*.5;h.position.y=Math.abs(s)*.03;});}
// legna, cava: si lavora fuori (workScene), nell'edificio non si anima nulla
ANIM.store=function(g,A,b){
  if(b.center){const f=A.pivot(A.pk(.28,1.8,1.9),0,1.8,1.9);A.sway(f,'y',.4,3);A.walk(-.5,2.4,FCL.ocr,[[-.5,2.4],[.7,2.4]],.5,1.2,{load:ldSack});}
  else A.walk(-.8,2.3,FCL.ocr,[[-.8,2.3],[.8,2.3]],.5,1.2,{load:ldBox});};
function animDoves(A,cx,cy,cz,r,n){A.birds(cx,cy,cz,r,n,0xf2ede0);}
// v149: campane e orologio sui campanili. La campana (fonderia) compare in un'apertura laterale del campanile, il quadrante dell'orologio (orologiaio) sulla facciata.
function belfryFx(A,x,z,hw,yBell,yDial,s){s=s||1;
  const op=bx(A.R,.34*s,.5*s,.05,MAT.door,x+hw+.02,yBell,z);const bell=new THREE.Group();cone(bell,.17*s,.3*s,10,MAT.gold,0,0,0);sph(bell,.04*s,MAT.gold,0,-.17*s,0);bell.position.set(x+hw+.07,yBell-.02,z);A.R.add(bell);
  const dial=new THREE.Group();cyl(dial,.3*s,.3*s,.05,16,MAT.gold,0,0,0,Math.PI/2,0);cyl(dial,.24*s,.24*s,.06,16,MAT.plaster,0,0,0,Math.PI/2,0);bx(dial,.03*s,.2*s,.03,MAT.iron,0,.07*s,.04);bx(dial,.14*s,.03*s,.03,MAT.iron,.05*s,0,.04);dial.position.set(x,yDial,z+hw+.03);A.R.add(dial);
  A.fx((dt,T)=>{const hb=(S.stock.bells|0)>=1;op.visible=bell.visible=hb;if(hb)bell.rotation.z=Math.sin(T*1.7)*.12;dial.visible=!!S.stock.clock;});}
ANIM.chapel=function(g,A){belfryFx(A,0,-1.1,.45,2.9,3.4,.7);A.fig(.9,2.1,0,FCL.nero,{tool:'broom',pose:'scrub'});animDoves(A,0,4.3,-1.1,1.5,2);};
ANIM.church=function(g,A){belfryFx(A,0,-2.4,.9,3.9,4.2);A.fig(-1.0,3.5,0,FCL.nero,{tool:'broom',pose:'scrub'});animDoves(A,0,7.6,-2.4,2.2,3);};
ANIM.parish=function(g,A){belfryFx(A,-2.7,2.2,1.0,3.4,3.0);A.fig(1.0,3.9,0,FCL.nero,{tool:'broom',pose:'scrub'});animDoves(A,-2.7,8.7,2.2,2.4,3);};
ANIM.abbey=function(g,A){belfryFx(A,0,-1.6,1.1,5.4,5.9);A.walk(-1.8,4.6,FCL.bro,[[-1.8,4.6],[1.8,4.6]],.35,2,{go:'carry',sc:.8});animDoves(A,0,10.4,-1.6,3,3);};
ANIM.cathedral=function(g,A){A.walk(-2,9.6,FCL.nero,[[-2,9.6],[2,9.6]],.4,2.5,{go:'carry'});animDoves(A,0,15.7,-3.2,3,3);animDoves(A,-3,16.4,7.4,1.8,2);animDoves(A,3,16.4,7.4,1.8,2);};
ANIM.school=function(g,A){
  A.sway(A.pk(1.5,.8,1.7),'y',.35,3);
  A.walk(-.4,2.5,FCL.bro,[[-.4,2.5],[.6,2.5]],.4,2.5,{go:'carry',stop:'offer'});
  A.fig(-1.5,2.4,.6,FCL.ros,{sc:.6,pose:'hop',ph:0});A.fig(-1.1,2.7,-.5,FCL.blu,{sc:.6,pose:'hop',ph:1.6});};
ANIM.surgeon=function(g,A){
  for(let k=0;k<7;k++){const m=A.pk(1.75,.28+k*.2,1.5);if(m)A.fx((dt,T)=>{m.position.y=.28+((k*.2+T*.1)%1.4);});}
  A.fig(-.9,2.3,Math.PI,FCL.bia,{tool:'ladle',pose:'stir'});A.smoke(1.0,2.4,-.5);};
ANIM.herbalist=function(g,A){A.fig(-.9,1.3,0,FCL.ver,{tool:'ladle',pose:'stir'});A.smoke(-.4,1.9,-.4);};
ANIM.infirmary=function(g,A){
  A.sway(A.pk(1.7,.8,1.9),'y',.3,3);
  A.walk(-.9,2.5,FCL.bia,[[-.9,2.5],[.9,2.5]],.3,2.5,{go:'carry',stop:'stir'});A.smoke(1.1,2.4,-.5);};
ANIM.cemetery=function(g,A,b){A.fig(0,b.h*CS/2+.7,Math.PI,FCL.gri,{tool:'spade',pose:'dig'});A.birds(0,3,0,2.4,1,0x222222);};
ANIM.well=function(g,A){
  const bk=A.pk(0,1.02,0),rp=A.pk(0,1.3,0);
  if(bk)A.fx((dt,T,on)=>{const y=on?.75+.3*Math.sin(T*.9):1.02,len=Math.max(.1,1.55-(y+.07));bk.position.y=y;if(rp){rp.scale.y=len/.5;rp.position.y=1.55-len/2;}});};
ANIM.stall=function(g,A){A.fig(0,-.62,0,FCL.ocr,{pose:'offer',ph:(g.id|0)%5});};
ANIM.mine=function(g,A){ // si scava altrove (workScene): all'ingresso resta la lanterna accesa
  const lan=bx(A.R,.12,.16,.12,MAT.fire,-.95,1.35,-.15);A.fx((dt,T)=>{lan.scale.set(1,1+.2*Math.sin(T*13)+.1*Math.sin(T*23),1);});};
ANIM.forester=function(g,A){
  for(let k=0;k<4;k++)A.sway(A.pk(1.0+k*.28,.35,.9+(k%2)*.3),'z',.1,1.6,k);
};
ANIM.granary=function(g,A){A.walk(-1.0,2.1,FCL.ocr,[[-1.0,2.1],[1.2,2.1]],.5,1.5,{load:ldSack});animHen(A,-1.3,1.9,.5,0);animHen(A,-.9,2.0,2,1.3);};
ANIM.mill=function(g,A){A.walk(0,1.7,FCL.bia,[[0,1.7],[1.1,1.9]],.45,1.5,{load:ldFlour});};
ANIM.inn=function(g,A){
  A.sway(A.pivot(A.pk(.45,1.7,1.3),.2,1.7,1.3),'y',.35,2);
  A.smoke(-2.0,3.4,-.5);A.fig(-.3,1.75,0,FCL.ros,{tool:'broom',pose:'scrub'});};
ANIM.sheepfold=function(g,A){
  [[.7,.3,.5],[-.3,.9,2],[1.0,-.6,1],[.1,.2,3],[-1.1,.3,.2]].forEach(([px,pz,r],k)=>{const h=A.pk(px+Math.cos(r)*.3,.38,pz-Math.sin(r)*.3);if(h)A.fx((dt,T)=>{h.position.y=.38-.12*Math.max(0,Math.sin(T*1.3+k*1.7));});});};
ANIM.farm=function(g,A){
  animHen(A,.6,1.9,1,0);animHen(A,1.0,2.1,3,1);
  const v=new THREE.Group();bx(v,.5,.04,.04,MAT.iron,0,0,0);bx(v,.14,.14,.03,MAT.iron,-.25,0,0);v.position.set(1.35,2.8,-1.0);A.R.add(v);A.fx((dt,T)=>{v.rotation.y=.8*Math.sin(T*.7)+.5*Math.sin(T*1.9);});};
const ldIron=F=>bx(F.t,.4,.1,.2,MAT.iron,0,.5,.22);
ANIM.carpenter=function(g,A){A.fig(-.8,1.95,Math.PI,FCL.bro,{tool:'plane',pose:'plane'});A.emit(-.8,.75,1.45,{sq:1,col:0xe8dcb8,vy:.8,sp:.6,g:3,life:.7,op:1,gap:.4,n:5});};
ANIM.mason=function(g,A){
  animHoist(A,A.pk(.5,1.05,.9),A.pk(.5,1.55,.9),.5,1.95,.85,.5,1,.8);
  A.fig(-1.3,1.8,Math.PI,FCL.gri,{tool:'hammer',pose:'swing'});A.sparks(-1.3,.8,1.2,{col:0xcfcfc8,gap:.9,n:4,vy:.8,sp:1});};
ANIM.smithy=function(g,A){
  A.flick(A.pk(1.0,.78,.2));A.fig(.1,1.55,Math.PI,FCL.ros,{tool:'hammer',pose:'swing'});A.sparks(.1,.85,1.0);A.smoke(.9,2.75,-.9,{vy:.7,n:5});};
ANIM.bakery=function(g,A){
  A.flick(A.pk(1.45,.42,1.1));A.fig(1.45,1.85,Math.PI,FCL.bia,{tool:'stick',pose:'push'});A.smoke(1.45,1.85,.35);};
ANIM.weaver=function(g,A){
  const s=bx(A.R,.2,.06,.06,MAT.cream,1.0,1.0,1.28);A.fx((dt,T,on)=>{s.visible=on;if(on)s.position.x=1.4+.45*Math.sin(T*2.6);});
  A.fig(1.4,1.8,Math.PI,FCL.vio,{pose:'push'});};
ANIM.retting=function(g,A){
  for(let k=0;k<5;k++)A.sway(A.pk(-1.8+k*.16,.74,.9),'z',.08,1.7,k);
  A.fig(1.0,1.95,Math.PI,FCL.ver,{tool:'stick',pose:'stir'});};
ANIM.ropewalk=function(g,A){A.walk(.6,1.5,FCL.ocr,[[.6,1.5],[2.6,1.5]],.25,2,{back:true,go:'carry'});};
ANIM.claypit=function(g,A){A.fig(1.0,1.65,Math.PI,FCL.bro,{tool:'spade',pose:'dig'});};
ANIM.brickworks=function(g,A){
  A.flick(A.pk(.9,.35,-.02));A.smoke(.9,2.65,-.7,{vy:.7,n:5});A.walk(-1.0,1.8,FCL.ros,[[-1.0,1.8],[.9,.65]],.5,1.5,{load:ldBrick});};
ANIM.limekiln=function(g,A){A.flick(A.pk(.8,.3,-.02));A.smoke(.8,2.1,-.7,{vy:.7,n:5,col:0xe8e4da});A.fig(1.0,1.9,Math.PI,FCL.bia,{tool:'spade',pose:'dig'});};
ANIM.charcoal=function(g,A){
  for(const [x,z] of[[.6,.4],[1.6,.6],[1.1,-.9]])A.smoke(x,1.1,z,{n:5,op:.6,vy:.45,col:0x9a9a9a});
  A.walk(.1,1.5,FCL.gri,[[.1,1.5],[2.2,1.5]],.3,3,{go:'carry',stop:'dig',tool:'spade'});};
ANIM.smelter=function(g,A){
  A.flick(A.pk(.2,.5,-.08));A.flick(A.pk(.2,1.2,-.08));A.smoke(.2,2.85,-.7,{vy:.8,n:5,op:.6,col:0xb8b4ac});
  A.walk(-1.0,1.9,FCL.gri,[[-1.0,1.9],[1.1,1.9]],.45,1.5,{load:ldIron});};
ANIM.saltworks=function(g,A){A.fig(1.4,2.45,Math.PI,FCL.bia,{tool:'stick',pose:'scrub'});A.steam(1.4,.3,1.0,{w:1.6});};
ANIM.butcher=function(g,A){
  [1.0,1.4,1.8,2.2].forEach((x,k)=>A.sway(A.pivot(A.pk(x,1.2,.8),x,1.5,.8),'x',.12,1.8,k));
  A.fig(2.4,2.1,Math.PI,FCL.ros,{tool:'axe',pose:'swing'});};
ANIM.smokehouse=function(g,A){
  A.smoke(-.1,2.5,-.9,{vy:.6,n:5,op:.6,gap:.7});
  [1.2,1.6,2.0].forEach((x,k)=>A.sway(A.pivot(A.pk(x,1.05,.9),x,1.3,.9),'x',.15,1.5,k));};
ANIM.dairy=function(g,A){
  const st=cyl(A.R,.02,.02,.7,5,MAT.timber,.6,.5,1.5);A.bob(st,.5,.12,6,0,true);
  A.fig(.8,2.0,Math.PI,FCL.bia,{pose:'push'});};
ANIM.stable=function(g,A){animHorse(A,-1.5,1.8,1.75);};
// ruota ad acqua: pale e raggi che girano sopra il disco di legno del modello
function animWheel(A,x,y,z){const W=new THREE.Group();W.position.set(x,y,z);
  for(let k=0;k<8;k++){const a=k*Math.PI/4;bx(W,.3,.1,.26,MAT.timber,0,Math.cos(a)*.82,Math.sin(a)*.82).rotation.x=a;}
  bx(W,.24,1.6,.07,MAT.logD,0,0,0);bx(W,.24,.07,1.6,MAT.logD,0,0,0);A.R.add(W);A.spin(W,'x',1.3,true);}
// arciere: tende l'arco, la freccia vola fino al bersaglio che trema
function animShoot(A,x,z,tx,tz,ry,col,target){
  const F=mkFig(A.R,x,z,ry,col);figTool(F,'bow');const ar=bx(A.R,.5,.02,.02,MAT.timber,x,.8,z);ar.visible=false;ar.rotation.y=Math.atan2(-(tz-z),tx-x);
  let t0=0;
  A.fx((dt,T,on)=>{F.g.visible=on;if(!on){ar.visible=false;return;}t0+=dt;const c=t0%3.2;
    F.aR.rotation.x=-1.5;F.aL.rotation.x=-1.5-(c<1.2?.4*sm01(c/1.2):0);
    if(c>=1.2&&c<1.55){const u=(c-1.2)/.35;ar.visible=true;ar.position.set(x+(tx-x)*u,.8,z+(tz-z)*u);}else ar.visible=false;
    if(target)target.rotation.y=c>=1.55&&c<2.2?.25*Math.sin((c-1.55)*30)*(1-(c-1.55)/.65):0;});}
ANIM.glassworks=function(g,A){
  const fr=bx(A.R,.4,.3,.04,MAT.fire,1.7,.5,1.46);A.flick(fr);A.smoke(.4,3.05,1.7,{vy:.8,n:5});
  const F=A.fig(1.7,2.05,Math.PI,FCL.ros,{tool:'stick',pose:'push'}),orb=sph(F.aR,.1,MAT.fire,0,-1.1,0);A.fx((dt,T)=>{orb.scale.setScalar(.7+.5*Math.sin(T*2));});};
ANIM.potter=function(g,A){
  const W=new THREE.Group();W.position.set(.4,.52,1.2);bx(W,.34,.03,.06,MAT.timber,0,0,0);cyl(W,.1,.12,.16,8,MAT.brick,0,.08,0);A.R.add(W);A.spin(W,'y',2.5,true);
  A.fig(.4,1.75,Math.PI,FCL.bro,{pose:'push'});A.smoke(1.6,1.5,.8);};
ANIM.fullery=function(g,A){
  animWheel(A,1.0,.8,-.6);[.2,.9].forEach((x,k)=>A.bob(A.pk(x,.65,1.0),.65,.12,5,k*Math.PI,true));
  [1.9,2.4,2.9].forEach((x,k)=>A.sway(A.pk(x,.65,1.7),'z',.05,1.5,k));};
ANIM.soapery=function(g,A){A.fig(1.6,1.65,Math.PI,FCL.bia,{tool:'ladle',pose:'stir'});A.steam(1.6,.6,.9);A.smoke(.35,2.2,-1.0);};
ANIM.apiary=function(g,A){
  [[.6,.7],[1.5,.7],[2.4,.7],[1.0,1.7],[1.95,1.7]].forEach(([hx,hz],k)=>{for(let j=0;j<2;j++){const bee=bx(A.R,.05,.04,.05,MAT.flower2,hx,.55,hz),ph=k*1.3+j*3.1;
    A.fx((dt,T)=>{bee.visible=S.ph!=='night';const a=T*3+ph;bee.position.set(hx+Math.cos(a)*.45,.55+.15*Math.sin(2*a),hz+Math.sin(a)*.45);});}});
  A.walk(.3,2.15,FCL.bia,[[.3,2.15],[2.3,2.15]],.3,2.5,{go:'carry',stop:'stir'});};
ANIM.chandler=function(g,A){A.fig(1.6,1.6,Math.PI,FCL.ocr,{tool:'ladle',pose:'stir'});A.steam(1.6,.55,.9);};
ANIM.brewery=function(g,A){A.fig(2.2,1.45,Math.PI,FCL.ros,{tool:'stick',pose:'stir'});A.smoke(.4,2.55,-1.0);A.steam(2.2,.85,.8);};
ANIM.tannery=function(g,A){A.fig(1.8,2.45,Math.PI,FCL.bro,{tool:'stick',pose:'stir'});[1.2,1.8,2.4].forEach((x,k)=>A.sway(A.pk(x,.8,-.5),'y',.15,1.4,k));};
ANIM.cobbler=function(g,A){A.fig(1.5,1.6,Math.PI,FCL.bro,{tool:'hammer',pose:'swing',sc:.75});A.sway(A.pk(.6,1.3,1.1),'y',.3,2);};
ANIM.shipyard=function(g,A){A.fig(1.5,2.65,Math.PI,FCL.bro,{tool:'hammer',pose:'swing'});A.fig(2.6,2.65,Math.PI,FCL.blu,{tool:'hammer',pose:'swing',ph:.5});A.steam(-.6,.7,1.5);};
ANIM.sawmill=function(g,A){
  animWheel(A,1.2,.8,-.6);A.bob(A.pk(-.4,.9,1.0),.9,.15,9,0,true);
  const lg=cyl(A.R,.12,.12,1.4,6,MAT.log,-.4,.74,1.0,0,Math.PI/2);A.fx((dt,T,on)=>{lg.position.x=-.4+(on?.4*Math.sin(T*.8):0);});
  A.emit(-.4,.7,1.0,{sq:1,col:0xe8dcb8,vy:.5,sp:.5,g:2,life:.7,op:1,gap:.35,n:5});A.fig(.2,1.75,Math.PI,FCL.bro,{pose:'push'});};
ANIM.cooper=function(g,A){A.fig(.8,1.5,Math.PI/2,FCL.bro,{tool:'hammer',pose:'swing'});};
ANIM.armory=function(g,A){A.fig(-.3,1.8,Math.PI,FCL.gri,{tool:'hammer',pose:'swing'});A.sparks(-.3,.4,1.2);A.smoke(.4,2.35,-1.4);};
ANIM.bowyer=function(g,A){animShoot(A,.3,1.7,2.4,1.7,Math.PI/2,FCL.ver,A.pk(2.4,.7,1.7));};
ANIM.wheelwright=function(g,A){
  const W=new THREE.Group();W.position.set(-1.7,.57,.2);bx(W,.9,.04,.08,MAT.logD,0,0,0);bx(W,.08,.04,.9,MAT.logD,0,0,0);A.R.add(W);A.spin(W,'y',.5,true);
  A.fig(-1.7,1.1,Math.PI,FCL.bro,{tool:'hammer',pose:'swing'});};
ANIM.winery=function(g,A){A.walk(.5,1.3,FCL.ver,[[.5,1.3],[2.7,1.3]],.3,2,{go:'carry',stop:'offer',load:ldSack});};
ANIM.dyehouse=function(g,A){
  A.fig(1.4,1.65,Math.PI,FCL.vio,{tool:'stick',pose:'stir'});A.smoke(-.2,2.0,-1.3);
  [-1.7,-1.3,-.9,-.5].forEach((x,k)=>A.sway(A.pivot(A.pk(x,.9,1.0),x,1.25,1.0),'x',.12,1.4,k));};
ANIM.tailor=function(g,A){A.fig(1.3,1.7,Math.PI,FCL.blu,{pose:'push'});};
ANIM.fisher=function(g,A){ // si pesca sulla riva (workScene): qui la barca dondola, il pesce asciuga e volano i gabbiani
  const P=A.adopt([A.pk(-1.0,.14,1.4),A.pk(-1.0,.3,1.4),A.pk(-1.0,.85,1.4)],-1.0,.14,1.4);
  A.fx((dt,T)=>{P.rotation.z=.05*Math.sin(T*1.4);P.position.y=.14+.02*Math.sin(T*2);});
  [1.05,1.3,1.55,1.8].forEach((x,k)=>A.sway(A.pivot(A.pk(x,1.0,.5),x,1.2,.5),'x',.15,1.6,k));
  A.birds(0,3.5,1.0,2.3,2,0xe8e8e8);};
ANIM.hunter=function(g,A){ // si caccia nel bosco (workScene): qui le pelli e la carne ondeggiano
  [1.1,1.7].forEach((x,k)=>A.sway(A.pivot(A.pk(x,k?.95:.9,.9),x,1.3,.9),'x',.08,1.3,k));};
ANIM.tavern=function(g,A){
  A.sway(A.adopt([A.pk(1.75,1.4,1.55),A.pk(1.75,1.4,1.59)],1.75,1.7,1.55),'z',.2,2);
  A.smoke(1.1,3.25,-.7);A.fig(.9,1.9,Math.PI,FCL.ros,{tool:'mug',pose:'drink'});};
ANIM.mercery=function(g,A){
  A.sway(A.adopt([A.pk(1.75,1.38,1.58),A.pk(1.75,1.38,1.64)],1.75,1.7,1.6),'z',.2,2);
  const aw=A.pk(-.5,1.1,1.4);if(aw)A.fx((dt,T)=>{aw.rotation.x=.3+.04*Math.sin(T*2.5);});
  A.smoke(1.0,3.05,-.7);A.fig(-.5,1.02,0,FCL.blu,{pose:'offer'});};
ANIM.taxoffice=function(g,A){
  A.spin(A.adopt([A.pk(1.75,1.38,1.58),A.pk(1.75,1.38,1.64)],1.75,1.38,1.6),'y',1.4);
  A.smoke(1.0,3.15,-.7);A.fig(-1.0,1.0,0,FCL.ocr,{pose:'offer'});};
ANIM.hall=function(g,A){
  A.flick(A.pk(0,.46,1.5));A.smoke(0,.9,1.5,{n:3,vy:.8,op:.35});
  for(const x of[-2.2,2.2])A.sway(A.adopt([A.pk(x+.28,2.1,.5),A.pk(x+.28,2.1,.53)],x,2.1,.5),'y',.4,2.5,x);
  const D=[0,Math.PI].map(ph=>({F:mkFig(A.R,0,1.5,0,ph?FCL.ros:FCL.blu,.7),ph}));
  A.fx((dt,T,on)=>{for(const d of D){d.F.g.visible=on;if(!on)continue;const a=T*.9+d.ph;
    d.F.g.position.set(Math.cos(a)*.75,Math.abs(Math.sin(T*5+d.ph))*.1,1.5+Math.sin(a)*.75);d.F.g.rotation.y=Math.atan2(-Math.sin(a),Math.cos(a));d.F.aR.rotation.z=2.2;d.F.aL.rotation.z=-2.2;}});};
ANIM.plaza=function(g,A){
  for(let k=0;k<6;k++){const d=sph(A.R,.05,MAT.fount,0,1.8,0),a=k*Math.PI/3;A.fx((dt,T)=>{const u=(T*.8+k/6)%1,r=.15+.7*u;d.position.set(Math.cos(a)*r,1.8-1.15*u*u,Math.sin(a)*r);});}
  animDoves(A,0,3.2,0,3,2);};
ANIM.flowers=function(g,A){
  for(let k=0;k<7;k++)A.bob(A.pk(-.45+(k%3)*.45,.35,-.4+((k/3)|0)*.4),.35,.03,2.2,k);
  A.birds(0,.9,0,.6,1,0xf0c040);};
ANIM.statue=function(g,A){animDoves(A,0,3,0,1.6,2);};
ANIM.swing=function(g,A){
  [-1.0,-.1].forEach((x,k)=>{const P=A.adopt([A.pk(x,1.3,-.9),A.pk(x,.5,-.9)],x,2.1,-.9);let s=0;
    A.fig(0,0,0,k?FCL.blu:FCL.ros,{par:P,y:-1.565,sc:.55,pose:'carry'});
    A.fx((dt,T,on)=>{s+=((on?1:0)-s)*Math.min(1,dt*2);P.rotation.x=.5*s*Math.sin(T*1.8+k*1.2);});});
  const pl=A.pk(.9,.45,.8);if(pl)pl.rotation.z=0;const S2=A.adopt([pl],.9,.45,.8);let s2=0;
  A.fig(-.8,0,0,FCL.vio,{par:S2,y:.04,sc:.55,pose:'idle'});A.fig(.8,0,0,FCL.ver,{par:S2,y:.04,sc:.55,pose:'idle'});
  A.fx((dt,T,on)=>{s2+=((on?1:0)-s2)*Math.min(1,dt*2);S2.rotation.z=.22*s2*Math.sin(T*1.6);});
  A.fig(-1.2,1.0,0,FCL.ocr,{y:.17,sc:.5,tool:'spade',pose:'dig'});};
ANIM.washhouse=function(g,A){A.fig(-.4,-1.6,0,FCL.ros,{pose:'scrub'});A.fig(.6,-1.7,0,FCL.blu,{pose:'scrub',ph:1});};
ANIM.games=function(g,A){
  const rope=A.pk(0,.25,1.2);if(rope)A.fx((dt,T,on)=>{rope.position.x=on?.15*Math.sin(T*1.7):0;});
  [[-1.9,1],[-2.35,1],[1.9,-1],[2.35,-1]].forEach(([x,s],k)=>A.fig(x,1.2,s*Math.PI/2,k<2?FCL.ros:FCL.blu,{sc:.6,pose:'pull',ph:k}));
  for(let i=0;i<6;i++)A.sway(A.pk(-2.5+i*1.0,1.9,2.6),'z',.15,2,i);};
ANIM.carousel=function(g,A){
  const ride=new THREE.Group(),kids=g.children.slice(2);for(const k of kids){g.remove(k);ride.add(k);}g.add(ride);
  A.spin(ride,'y',.8,true);
  for(let i=0;i<6;i++){const a=i*Math.PI/3,x=Math.cos(a)*1.5,z=Math.sin(a)*1.5,y=1.1+(i%2)*.35,hs=A.pk(x,y,z,ride);
    const F=i%3===0?A.fig(x,z,-a+Math.PI/2,i?FCL.blu:FCL.ros,{par:ride,y:y+.2,sc:.5,pose:'carry'}):null;
    if(hs)A.fx((dt,T,on)=>{const h=y+(on?.12*Math.sin(T*3+i):0);hs.position.y=h;if(F)F.g.position.y=h+.2;});}};
ANIM.watchtower=function(g,A){
  {const bell=new THREE.Group();cone(bell,.2,.34,10,MAT.gold,0,0,0);sph(bell,.045,MAT.gold,0,-.2,0);bell.position.set(0,5.0,0);A.R.add(bell);
   const dial=new THREE.Group();cyl(dial,.28,.28,.05,16,MAT.gold,0,0,0,Math.PI/2,0);cyl(dial,.22,.22,.06,16,MAT.plaster,0,0,0,Math.PI/2,0);bx(dial,.03,.18,.03,MAT.iron,0,.06,.04);bx(dial,.12,.03,.03,MAT.iron,.04,0,.04);dial.position.set(0,3.5,.78);A.R.add(dial);
   A.fx((dt,T)=>{const hb=(S.stock.bells|0)>=1;bell.visible=hb;if(hb)bell.rotation.z=Math.sin(T*1.3)*.1;dial.visible=!!S.stock.clock;});}

  A.sway(A.pivot(A.pk(1.2,6.6,.9),.9,6.6,.9),'y',.35,3);
  A.walk(-.9,1.6,FCL.gri,[[-.9,1.6],[.9,1.6]],.35,2.5,{go:'idle',tool:'stick'});};
ANIM.barracks=function(g,A){
  A.sway(A.pivot(A.pk(2.05,2.5,1.5),1.7,2.5,1.5),'y',.35,3);
  A.fig(-1.4,2.85,Math.PI,FCL.gri,{tool:'hammer',pose:'swing'});A.fig(-.7,2.85,Math.PI,FCL.blu,{tool:'hammer',pose:'swing',ph:.5});
  A.walk(.5,2.6,FCL.gri,[[.5,2.6],[1.5,2.6]],.35,2.5,{go:'idle',tool:'stick'});};
// ---- lavoro fuori dall'edificio: la scena è sull'abitante, dove lavora davvero (albero, roccia, campo, riva, bosco) ----
// Taglialegna e famiglie nel bosco: ascia e schegge. Cava e miniera: piccone e scintille. Guardaboschi e campi: vanga.
// Pescatore sulla riva: canna e galleggiante. Cacciatore nel bosco: arco e freccia. L'abitante si volta verso il bersaglio.
function offKind(v){
  const s=v.state;
  if(s==='chop')return 'chop';if(s==='mine')return 'mine';if(s==='plant')return 'plant';if(s==='till')return 'till';
  if(s==='shop'&&v.job&&!v.inside){const jb=Sim.buildings().get(v.job);if(jb&&jb.type==='fisher')return 'fish';if(jb&&jb.type==='hunter')return 'hunt';}
  return null;
}
function workAngle(v,k){
  if(k==='fish'){const cx=v.cell%N,cy=(v.cell/N)|0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(water[(cy+dy)*N+cx+dx]===1)return Math.atan2(dx,dy);return v.fa||0;}
  if(k==='hunt')return (v.id*2.399)%6.283;
  if(v.target>=0){const [tx,tz]=cellW(v.target);if(Math.hypot(tx-v.x,tz-v.z)>.05)return Math.atan2(tx-v.x,tz-v.z);}
  return v.fa||0;
}
function mkWork(m,k){
  const A=mkAnim(m.gp),col=fmat(0x7a5a3a);
  const arm=sx=>{const a=new THREE.Group();a.position.set(sx*.22,.56,.04);bx(a,.08,.34,.08,col,0,-.17,0);sph(a,.05,FSK,0,-.36,0);A.R.add(a);return a;};
  const F={aL:arm(-1),aR:arm(1),t:{rotation:{x:0}},g:{position:{y:0}}};
  const show=on=>{F.aL.visible=F.aR.visible=on;};
  if(k==='chop'||k==='mine'||k==='plant'||k==='till'){
    figTool(F,k==='chop'?'axe':k==='mine'?'pick':'spade');const P=k==='plant'||k==='till'?POSE.dig:POSE.swing;
    A.fx((dt,T,on)=>{show(on);if(on)P(F,T,0);});
    if(k==='chop')A.emit(0,.25,.6,{sq:1,col:0xd2b45a,vy:1,sp:.8,g:4,life:.6,op:1,gap:.9,n:4});
    if(k==='mine')A.sparks(0,.3,.6,{col:0xcfcfc8,gap:.8,n:4,vy:.8});
    if(k==='till')A.emit(0,.15,.55,{sq:1,col:0x8a6a3c,vy:.6,sp:.6,g:3,life:.5,op:.9,gap:1.1,n:3});
  }else if(k==='fish'){
    figTool(F,'stick');const bob=sph(A.R,.05,MAT.red,0,.06,1.5);
    A.fx((dt,T,on)=>{show(on);bob.visible=on;if(!on)return;const c=T%6;F.aR.rotation.x=-1.25+(c<.6?-.6*Math.sin(c/.6*Math.PI):.06*Math.sin(T*1.3));F.aL.rotation.x=-.5;bob.position.y=.06+.025*Math.sin(T*2.2);});
  }else{
    figTool(F,'bow');const ar=bx(A.R,.02,.02,.5,MAT.timber,0,.85,.5);let t0=0;
    A.fx((dt,T,on)=>{show(on);ar.visible=false;if(!on)return;t0+=dt;const c=t0%3.2;F.aR.rotation.x=-1.5;F.aL.rotation.x=-1.5-(c<1.2?.4*sm01(c/1.2):0);
      if(c>=1.2&&c<1.55){ar.visible=true;ar.position.z=.5+(c-1.2)/.35*3;}});
  }
  return {A,k,cool:0,key:'',ang:0};
}
function workScene(v,m,dt){
  const k=offKind(v);let w=m.wk;
  if(!k){if(w&&w.cool>0){w.cool-=dt;for(const f of w.A.L)f(dt,clock,false);if(w.cool<=0)w.A.R.visible=false;}return;}
  if(Math.hypot(v.x-cam.x,v.z-cam.z)>60+cam.dist*1.5)return;
  if(!w||w.k!==k){if(w)m.gp.remove(w.A.R);w=m.wk=mkWork(m,k);}
  w.cool=3;w.A.R.visible=true;
  const key=v.cell+':'+v.target;if(w.key!==key){w.key=key;w.ang=workAngle(v,k);}
  m.gp.rotation.y=w.ang;
  for(const f of w.A.L)f(dt,clock,true);
}
// @@ANIM-FINE
const ents=new Map(),pickables=[];
// v202: edifici non più incollati agli assi. Ogni edificio ordinario prende una piccola rotazione propria (stabile: dipende dal seme e dal numero dell'edificio),
// come una costruzione fatta a mano. Solo grafica: occupazione, ingresso e cantiere restano sulle celle. Restano dritti i pezzi che devono combaciare
// con altri (mura, acquedotto, chiusa, ruota, giardini e piazze) e le costruzioni molto grandi.
const NOFREE=new Set(['walls','curtain','cornertower','castlegate','keep','aqueduct','weir','noria','plaza','flowers','statue','well','stall','tent','orchard','fishpond','cemetery','tilt','games','carousel','swing','washhouse','watchtower','church','chapel','parish','abbey','cathedral','hall','guildhall','poststation','inn','tavern','bathhouse']);
function freeYaw(b){
  if(NOFREE.has(b.type)||Math.max(b.w|0,b.h|0)>7)return 0;
  return (Sim.hash((b.id|0)*3+1,91)-.5)*2*(b.type==='house'?.03:.07);
}
function mountBody(e){
  const b=e.b;if(e.body)e.root.remove(e.body);
  e.body=withSign(BUILD[b.type](b),b);if(b.type!=='house'&&b.rot)e.body.rotation.y=-b.rot*Math.PI/2;e.body.rotation.y+=freeYaw(b);e.root.add(e.body);animSetup(e);
  for(let i=pickables.length-1;i>=0;i--)if(pickables[i].userData.bid===b.id&&pickables[i]!==e.hit)pickables.splice(i,1);
  e.body.traverse(o=>{if(o.isMesh){o.userData.bid=b.id;pickables.push(o);}});
  // v202.3: una casa unita a un'altra ha l'ala nuova accanto: l'area di clic copre casa + ali, così si seleziona da qualunque parte
  if(b.type==='house'&&e.hit&&!b.dens){let x0=b.hx,y0=b.hy,x1=b.hx+b.hw,y1=b.hy+b.hh;for(const r of (b.wing||[])){x0=Math.min(x0,r.x);y0=Math.min(y0,r.y);x1=Math.max(x1,r.x+r.w);y1=Math.max(y1,r.y+r.h);}
    if(b.work&&b.work.wing){const r=b.work.wing;x0=Math.min(x0,r.x);y0=Math.min(y0,r.y);x1=Math.max(x1,r.x+r.w);y1=Math.max(y1,r.y+r.h);}
    const [fx,fz]=footCenter(b);e.hit.geometry.dispose();e.hit.geometry=new THREE.BoxGeometry((x1-x0)*CS,3,(y1-y0)*CS);e.hit.position.set(((x0+x1)/2)*CS-W/2-fx,1.5,((y0+y1)/2)*CS-W/2-fz);}
}
// v36: recinto dell'ovile = staccionata lungo il contorno della zona Pascolo contigua; le pecore passeggiano di cella in cella restando dentro
function mountPen(e){
  const b=e.b;
  if(e.pen){scene.remove(e.pen);e.pen=null;e.sheep=null;}
  if(b.type!=='sheepfold'||b.state!=='done'||!b.pen||!b.pen.length)return;
  const g=new THREE.Group(),[ex,ey]=Sim.entranceOf(b.x,b.y,b.w,b.h,b.rot|0);
  fenceCells(g,new Set(b.pen),0,0,MAT.timber,new Set([ey*N+ex]));
  const free=new Set(b.fields),sheep=[];
  const n=free.size?Math.min(9,2+((free.size/10)|0)):0,arr=[...free];
  for(let k=0;k<n;k++){
    const c=arr[(Math.random()*arr.length)|0],sg=new THREE.Group();
    bx(sg,.5,.32,.32,MAT.wool,0,.33,0);sph(sg,.12,MAT.timber,.3,.38,0);
    const x=Sim.cx2w(c%N),z=Sim.cy2w((c/N)|0);sg.position.set(x,0,z);sg.rotation.y=Math.random()*6.28;g.add(sg);
    sheep.push({g:sg,c,x,z,tx:x,tz:z,nc:c,wait:Math.random()*4});
  }
  e.pen=g;e.sheep={list:sheep,free};scene.add(g);
}
function animSheep(e,dt){
  const {list,free}=e.sheep;
  for(const s of list){
    if(s.wait>0){s.wait-=dt;continue;}
    if(s.nc===s.c){
      const opts=[];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=s.c%N+dx,ny=((s.c/N)|0)+dy;if(nx<0||ny<0||nx>=N||ny>=N)continue;const j=ny*N+nx;if(free.has(j))opts.push(j);}
      if(!opts.length){s.wait=3;continue;}
      s.nc=opts[(Math.random()*opts.length)|0];s.tx=Sim.cx2w(s.nc%N);s.tz=Sim.cy2w((s.nc/N)|0);
      s.g.rotation.y=Math.atan2(-(s.tz-s.z),s.tx-s.x);
    }
    const dx=s.tx-s.x,dz=s.tz-s.z,d=Math.hypot(dx,dz),st=0.35*dt;
    if(d<=st){s.x=s.tx;s.z=s.tz;s.c=s.nc;s.wait=1.5+Math.random()*4;s.g.position.set(s.x,0,s.z);}
    else{s.x+=dx/d*st;s.z+=dz/d*st;s.g.position.set(s.x,Math.abs(Math.sin(clock*6+s.x))*0.03,s.z);}
  }
}
Sim.hooks.building=function(b){
  const root=new THREE.Group(),[cx,cz]=footCenter(b);root.position.set(cx,0,cz);
  const scaf=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(b.w*CS*.96,2.6,b.h*CS*.96)),new THREE.LineBasicMaterial({color:0x6b4a2b}));
  scaf.position.y=1.3;root.add(scaf);
  const hit=new THREE.Mesh(new THREE.BoxGeometry(b.w*CS,3,b.h*CS),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
  hit.position.y=1.5;hit.userData.bid=b.id;root.add(hit);pickables.push(hit);
  if(b.state==='done')scaf.visible=false;
  const e={b,root,body:null,scaf,hit};ents.set(b.id,e);mountBody(e);scene.add(root);mountPen(e);
};
Sim.hooks.done=function(b){const e=ents.get(b.id);if(!e)return;e.scaf.visible=false;if(b.type==='sheepfold')mountBody(e);e.body.scale.y=1;e.pop=0.35;mountPen(e);};
// v205.2: il pascolo si divide tra gli ovili: quando il riparto cambia (nuovo ovile finito, ovile demolito, partita caricata) si rifanno recinti e pecore di tutti
Sim.hooks.pens=function(){for(const e of ents.values())if(e.b.type==='sheepfold')mountPen(e);};
// v40.2: quando il giardino si allarga si ricostruisce il modello: la staccionata e le piante seguono la nuova forma
Sim.hooks.regarden=function(b){const e=ents.get(b.id);if(e)mountBody(e);};
Sim.hooks.upgraded=function(b){const e=ents.get(b.id);if(!e)return;mountBody(e);e.pop=0.5;};
Sim.hooks.removed=function(b){
  const e=ents.get(b.id);if(!e)return;scene.remove(e.root);if(e.pen)scene.remove(e.pen);ents.delete(b.id);
  for(let i=pickables.length-1;i>=0;i--)if(pickables[i].userData.bid===b.id)pickables.splice(i,1);
  if(sel===b.id)select(null);
};
Sim.hooks.trees=()=>{treesDirty=true;};
Sim.hooks.rocks=()=>{rocksDirty=true;};
Sim.hooks.saps=()=>{sapsDirty=true;};
Sim.hooks.ground=()=>{groundDirty=true;};
Sim.hooks.toast=(m,k)=>{toast(m);try{Music.sfx(k);}catch(e){}}; // v178: ogni messaggio del paese ha il suo suono (k: knock, alarm, good, bad, none; altrimenti un tocco leggero)

// ---------- abitanti ----------
const TUN=[0x8c2f23,0x2f5d73,0x6a7a3b,0x7c5a2c,0x6b4a7a,0x5d5d5d,0xb0802e],tunMats={};
const skin=L(0xe0b48c);
const CARRY={wood:MAT.log,stone:MAT.stoneD,veg:MAT.veg,eggs:MAT.egg,grain:MAT.grain,water:MAT.water,iron:MAT.iron,flour:MAT.flour,fish:MAT.fishM,meat:MAT.meatM,game:MAT.meatM,berries:MAT.veg,firewood:MAT.fw,bread:MAT.hay,tools:MAT.iron,wool:MAT.wool,cloth:MAT.cloth,clothes:MAT.cloth,planks:MAT.hay};
const vms=new Map(),vpick=[];
// v34: carichi visibili. Asse e tronco sulla spalla, sasso in braccio, carretto spinto davanti per pietre, tronchi e minerale.
// Costruttori e magazzinieri usano gli stessi modelli: li sceglie loadKind() dal carico e da quello che l'abitante sta facendo.
MAT.plank=L(0xd9b97c);MAT.wheel=L(0x4a3520);
const LG={
  plank:new THREE.BoxGeometry(.07,.035,.95),
  log:(()=>{const g=new THREE.CylinderGeometry(.075,.075,.95,7);g.rotateX(Math.PI/2);return g;})(),
  rock:new THREE.DodecahedronGeometry(.15,0),
  bed:new THREE.BoxGeometry(.62,.1,.7),
  side:new THREE.BoxGeometry(.05,.16,.7),
  wheel:(()=>{const g=new THREE.CylinderGeometry(.19,.19,.05,10);g.rotateZ(Math.PI/2);return g;})(),
  handle:new THREE.BoxGeometry(.04,.04,.55),
  stone:new THREE.DodecahedronGeometry(.13,0),
  board:new THREE.BoxGeometry(.5,.045,.62),
  clog:(()=>{const g=new THREE.CylinderGeometry(.07,.07,.55,6);g.rotateZ(Math.PI/2);return g;})()
};
const isWhWorker=v=>{const jb=v.job&&Sim.buildings().get(v.job);return !!jb&&jb.type==='store';};
const CART_AT=['toSite','toStoreC','toWhT','toCenterT'],CARTR=['toStoreC','toWhT','toCenterT'];
// v47: col carretto si portano 3 pezzi (si vedono tutti quelli portati), a mano 1 (un'asse, un tronco, un sasso)
// v39: i carretti sono solo dei magazzinieri (wh = l'abitante lavora in un Magazzino o nel centro); gli altri portano assi e tronchi sulla spalla, sassi in braccio, il resto a blocchetto
function loadKind(v,wh){
  const c=v.carry,s=v.state;
  if(!c)return null;
  if(c==='wood'){
    if(s==='toSite')return wh?'cartWood':'log';
    if(s==='toStoreC')return wh&&(v.cq|0)>=3?'cartWood':'log';
    if(s==='toWhT'||s==='toCenterT')return wh?'cartWood':'log';
    if(s==='toWork')return 'log';
    return 'box';
  }
  if(c==='planks')return s==='toSite'?(wh?'cartPlanks':'plank'):'box';
  if(c==='stone')return s==='toWork'?'rock':CART_AT.includes(s)?(wh?'cartStone':'rock'):'box';
  if(c==='iron')return wh&&CARTR.includes(s)?'cartOre':'box';
  if(c==='flax'||c==='hemp'||c==='dye'||c==='vine')return 'plank';
  return 'box';
}
// quanti pezzi si vedono nel carretto: quanto raccolto (1-4); per un cantiere o un trasferimento, un carico pieno
const loadQty=v=>v.state==='toStoreC'?Math.max(1,Math.min(4,(v.cq|0)||1)):v.state==='toSite'?Math.max(1,Math.min(3,(v.cq|0)||3)):3;
function makeRig(gp){
  const root=new THREE.Group();
  const plank=new THREE.Group();
  for(let i=0;i<3;i++){const p=new THREE.Mesh(LG.plank,MAT.plank);p.position.set((i-1)*.06,i===1?.04:0,0);plank.add(p);}
  plank.position.set(.15,.82,0);plank.rotation.x=-.18;plank.visible=false;root.add(plank);
  const log=new THREE.Mesh(LG.log,MAT.log);log.position.set(-.15,.8,0);log.rotation.x=-.12;log.visible=false;root.add(log);
  const rock=new THREE.Mesh(LG.rock,MAT.stoneD);rock.position.set(0,.5,.26);rock.visible=false;root.add(rock);
  const cart=new THREE.Group();cart.position.set(0,0,1.0);cart.visible=false;
  const bed=new THREE.Mesh(LG.bed,MAT.timber);bed.position.set(0,.32,0);bed.castShadow=true;cart.add(bed);
  for(const sx of[-.3,.3]){const s=new THREE.Mesh(LG.side,MAT.timber);s.position.set(sx,.42,0);cart.add(s);}
  const wheels=[];
  for(const sx of[-.34,.34]){const w=new THREE.Mesh(LG.wheel,MAT.wheel);w.position.set(sx,.19,.08);cart.add(w);wheels.push(w);}
  for(const sx of[-.2,.2]){const h=new THREE.Mesh(LG.handle,MAT.timber);h.position.set(sx,.4,-.5);h.rotation.x=.08;cart.add(h);}
  const pos=[[-.14,-.16],[.14,-.12],[-.1,.16],[.15,.17]];
  const mk=(geo,mats,y)=>pos.map((p,i)=>{const o=new THREE.Mesh(geo,mats[i%mats.length]);o.position.set(p[0],y+(i%2)*.03,p[1]);o.rotation.y=i*1.3;o.visible=false;cart.add(o);return o;});
  const stones=mk(LG.stone,[MAT.stoneD,MAT.stone],.45),ores=mk(LG.stone,[MAT.iron,MAT.rust],.45);
  const clogs=[[0,.43,-.17],[0,.43,.17],[0,.56,0],[0,.56,.3]].map(p=>{const o=new THREE.Mesh(LG.clog,MAT.log);o.position.set(p[0],p[1],p[2]);o.visible=false;cart.add(o);return o;});
  const boards=[0,1,2].map(i=>{const o=new THREE.Mesh(LG.board,MAT.plank);o.position.set(0,.4+i*.05,0);o.rotation.y=(i-1)*.12;o.visible=false;cart.add(o);return o;});
  root.add(cart);gp.add(root);
  return {root,plank,log,rock,cart,wheels,stones,ores,clogs,boards};
}
function applyLoad(m,v,kind,qty){
  m.load.visible=kind==='box';
  if(kind==='box')m.load.material=CARRY[v.carry]||MAT.log;
  if(!m.rig){if(!kind||kind==='box')return;m.rig=makeRig(m.gp);}
  const r=m.rig;
  r.plank.visible=kind==='plank';r.log.visible=kind==='log';r.rock.visible=kind==='rock';
  // a mano un'asse sola (le assi del magazzino); gli altri carichi 'plank' (lino, canapa, tinture) restano un fascio
  const one=kind==='plank'&&v.carry==='planks';r.plank.children.forEach((c,i)=>{c.visible=!one||i===1;});
  r.cart.visible=kind==='cartStone'||kind==='cartWood'||kind==='cartOre'||kind==='cartPlanks';
  r.boards.forEach((o,i)=>{o.visible=kind==='cartPlanks'&&i<qty;});
  r.stones.forEach((o,i)=>{o.visible=kind==='cartStone'&&i<qty;});
  r.ores.forEach((o,i)=>{o.visible=kind==='cartOre'&&i<qty;});
  r.clogs.forEach((o,i)=>{o.visible=kind==='cartWood'&&i<qty;});
}
Sim.hooks.gone=function(v){const m=vms.get(v.id);if(m){scene.remove(m.gp);vms.delete(v.id);}const i=vpick.findIndex(o=>o.userData.vid===v.id);if(i>=0)vpick.splice(i,1);if(typeof cardId!=='undefined'&&cardId===v.id)setTimeout(renderCard,0);};
Sim.hooks.villager=function(v){
  const c=TUN[v.id%TUN.length];const mat=tunMats[c]||(tunMats[c]=L(c));
  const gp=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.16,.25,.62,8),mat);body.position.y=.31;body.castShadow=true;gp.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),skin);head.position.y=.76;head.castShadow=true;gp.add(head);
  const hood=new THREE.Mesh(new THREE.ConeGeometry(.17,.24,8),mat);hood.position.y=.95;gp.add(hood);
  const load=new THREE.Mesh(new THREE.BoxGeometry(.36,.2,.2),MAT.log);load.position.set(0,.5,-.2);load.visible=false;gp.add(load);
  gp.scale.setScalar(0.8);gp.position.set(v.x,0,v.z);
  if(v.guest){hood.material=L(v.kind==='merchant'?0x2f5a3c:v.kind==='pilgrim'?0x6b5a3a:0x4a4a68);
    if(v.caravan){const ct=new THREE.Group();bx(ct,.7,.1,1.0,MAT.log,0,.38,0);for(const sx of[-.4,.4])cyl(ct,.24,.24,.06,10,MAT.logD,sx,.26,0,0,Math.PI/2);bx(ct,.55,.34,.6,MAT.cloth,0,.62,-.05);bx(ct,.3,.22,.3,MAT.hay,.1,.86,.1);bx(ct,.05,.05,.8,MAT.timber,0,.45,.75);ct.position.set(0,0,-1.55);gp.add(ct);gp.userData.cart=ct;}
    if(v.horse){const hs=new THREE.Group();bx(hs,.5,.5,1.1,MAT.horse,0,.55,-.2);bx(hs,.22,.5,.25,MAT.horse,0,.95,.45);for(const sx of[-.16,.16])for(const sz of[-.55,.15])bx(hs,.1,.35,.1,MAT.horse,sx,.18,sz);bx(hs,.55,.1,.5,MAT.cloth,0,.82,-.2);gp.add(hs);gp.userData.horse=hs;}}
  let hpb=null;
  if(v.mil){
    body.material=L(v.kind==='raider'?0x3a1d1d:v.kind==='royal'?0x4a2a6b:v.kind==='citizen'?0x7a5a3a:v.kind==='armed'?0x1f4f9a:0x2f5d9a);hood.material=L(v.kind==='raider'?0x1a0f0f:v.kind==='royal'?0xb0802e:v.kind==='citizen'?0x4a3a28:v.kind==='armed'?0xc9d3df:0x6a7a8c);
    if(v.kind==='wolf'){
      // lupo: figura bassa e grigia, con muso e coda
      body.material=L(0x6b6b70);hood.material=L(0x3a3a3f);gp.scale.set(.62,.46,.85);
      bx(gp,.22,.2,.4,MAT.stoneD,0,.45,.55);bx(gp,.1,.1,.5,MAT.stoneD,0,.5,-.5);
    }else{bx(gp,.05,.05,.95,MAT.timber,.24,.6,.18);bx(gp,.07,.18,.07,MAT.iron,.24,.6,.7);}
    hpb=new THREE.Sprite(new THREE.SpriteMaterial({color:v.side==='mine'?0x5fae5f:0xd9553f}));hpb.scale.set(.55,.09,1);hpb.position.y=1.5;gp.add(hpb);
  }
  if(!v.guest){const vh=new THREE.Mesh(new THREE.SphereGeometry(.6,6,5),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));vh.position.y=.55;vh.userData.vid=v.id;gp.add(vh);vpick.push(vh);}
  scene.add(gp);vms.set(v.id,{gp,load,carry:null,body,mat,ill:false,hpb});
};

// v48: frecce delle torri di guardia (una linea che dura un attimo)
const shots=[];
Sim.hooks.shot=function(x0,z0,x1,z1){
  const ln=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x0,5.4,z0),new THREE.Vector3(x1,.9,z1)]),new THREE.LineBasicMaterial({color:0xffe6a0,transparent:true,opacity:.9}));
  scene.add(ln);shots.push({ln,t:.25});
};
// ---------- ghost e selezione ----------
const ghost=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0x66cc66,transparent:true,opacity:.45,depthWrite:false}));
ghost.visible=false;scene.add(ghost);
const ghost2=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0x66cc66,transparent:true,opacity:.45,depthWrite:false}));ghost2.visible=false;scene.add(ghost2); // v207: secondo riquadro per il secondo tratto della cinta a gomito
function setGhost2(x0,y0,w,h,ok,tall){ghost2.visible=true;ghost2.scale.set(w*CS,tall,h*CS);ghost2.position.set((x0+w/2)*CS-W/2,tall/2+0.05,(y0+h/2)*CS-W/2);ghost2.material.color.setHex(ok?0x66cc66:0xd9553f);}
const ring=new THREE.Mesh(new THREE.RingGeometry(.9,1,40),new THREE.MeshBasicMaterial({color:0xd6ad4e,side:THREE.DoubleSide,transparent:true,opacity:.95}));
ring.rotation.x=-Math.PI/2;ring.position.y=.12;ring.visible=false;scene.add(ring);
const arrow=new THREE.Group();
{const cn=new THREE.Mesh(new THREE.ConeGeometry(.32,.9,3),new THREE.MeshBasicMaterial({color:0xffd34d}));cn.rotation.z=-Math.PI/2;cn.position.y=.25;arrow.add(cn);}
arrow.visible=false;scene.add(arrow);
let rot=0;
function showArrow(type,x,y,r,ok){
  if(NOGATE[type]){arrow.visible=false;return;}
  const [w,h]=Sim.dimsOf(BT[type],r),[ex,ey]=Sim.entranceOf(x,y,w,h,r),f=Sim.ROTD[r];
  arrow.visible=true;arrow.position.set(Sim.cx2w(ex),0.05,Sim.cy2w(ey));arrow.rotation.y=Math.atan2(f[1],-f[0]);
  arrow.children[0].material.color.setHex(ok?0xffd34d:0xff6a4d);
}
// v202.1: l'anteprima non salta di cella in cella ma scivola verso la posizione (se è ferma da più di un attimo riparte da lì)
let ghostT=0;
function setGhost(x0,y0,w,h,ok,tall,color){
  const now=performance.now(),snap=now-ghostT>120;ghostT=now;
  const tx=(x0+w/2)*CS-W/2,tz=(y0+h/2)*CS-W/2,k=snap?1:.4;
  ghost.visible=true;
  ghost.scale.set(snap?w*CS:ghost.scale.x+(w*CS-ghost.scale.x)*k,tall,snap?h*CS:ghost.scale.z+(h*CS-ghost.scale.z)*k);
  ghost.position.set(snap?tx:ghost.position.x+(tx-ghost.position.x)*k,tall/2+0.05,snap?tz:ghost.position.z+(tz-ghost.position.z)*k);
  ghost.material.color.setHex(color||(ok?0x66cc66:0xd9553f));
}

// ---------- telecamera ----------
const ZMAX=Sim.MT>64?230:150;   // v77: su una mappa doppia si può allontanare di più
const cam={x:0,z:0,yaw:Math.PI*0.25,pitch:0.85,dist:62,goal:62};
function updateCam(dt){
  const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),sp=cam.dist*0.9*dt;
  let mx=0,mz=0;
  if(keys.w||keys.arrowup){mx+=-sy;mz+=-cy;} if(keys.s||keys.arrowdown){mx+=sy;mz+=cy;}
  if(keys.a||keys.arrowleft){mx+=-cy;mz+=sy;} if(keys.d||keys.arrowright){mx+=cy;mz+=-sy;}
  cam.x+=mx*sp;cam.z+=mz*sp;
  if(keys.q)cam.yaw+=1.4*dt;if(keys.e)cam.yaw-=1.4*dt;
  cam.x=Math.max(-W/2,Math.min(W/2,cam.x));cam.z=Math.max(-W/2,Math.min(W/2,cam.z));
  cam.dist+=(cam.goal-cam.dist)*Math.min(1,dt*10);
  const cp=Math.cos(cam.pitch);
  camera.position.set(cam.x+cam.dist*cp*Math.sin(cam.yaw),cam.dist*Math.sin(cam.pitch),cam.z+cam.dist*cp*Math.cos(cam.yaw));
  camera.lookAt(cam.x,0,cam.z);
}
function resize(){
  const w=$('app').clientWidth,h=$('app').clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe($('app'));resize();

// ---------- strumenti ----------
const TOOLS=[
  {id:'select',label:'Osserva',key:'1',hint:'Clicca un edificio o una casa per vedere famiglia, mestieri e bisogni. Trascina con il tasto sinistro per spostarti sulla mappa.'},
  {id:'d1',label:'Residenziale',key:'2',dt:1,col:0xe3b84a,hint:'Trascina: qui nascono case con giardino, anche lontano dal magazzino.'},
  {id:'d2',label:'Agricolo',key:'3',dt:2,col:0x9ccf4a,hint:'Trascina: gli abitanti fonderanno qui le fattorie e i campi, di preferenza sulla terra fertile (tasto L: mappa del suolo). Mentre trascini compare la stima: quanti abitanti nutre la zona e se è piccola o grande rispetto a quelli di oggi.'},
  {id:'d3',label:'Mercato',key:'4',dt:3,col:0xe0773f,hint:'Trascina: qui le famiglie apriranno i banchi per il baratto.'},
  {id:'d4',label:'Forestale',key:'f',dt:4,col:0x3f9a5d,hint:'Trascina: i guardaboschi pianteranno qui alberi che crescono e si possono tagliare di nuovo.'},
  {id:'d5',label:'Pascolo',key:'p',dt:5,col:0xe8e4d0,hint:'Trascina: l\'ovile nasce solo dentro il pascolo. La zona intorno all\'ovile viene chiusa da un recinto e le pecore restano lì dentro. La lana serve ai tessitori.'},
  {id:'d6',label:'Alta densità',key:'h',dt:6,col:0xb0624a,hint:'Trascina: case di mattoni addossate l\'una all\'altra, senza giardino. Le famiglie prendono cibo e legna dal magazzino, quindi servono scorte.'},
  {id:'nocut',label:'Bosco protetto',key:'j',nc:1,col:0x2f8f6a,hint:'Trascina: gli alberi di questa zona non vengono tagliati dai taglialegna (la zona si vede con un velo verde). Il sottobosco con le bacche resta finché ci sono gli alberi.'},
  {id:'cutok',label:'Togli protezione',nc:0,col:0xd9a03f,hint:'Trascina per togliere la protezione: gli alberi tornano tagliabili.'},
  {id:'undistrict',label:'Togli zona',key:'5',dt:0,col:0xd9553f,hint:'Trascina per cancellare un quartiere.'},
  {id:'road',label:'Strada',key:'6',hint:'Trascina per selciare una strada: ogni cella costa pietra. Resta a lungo anche senza passaggi, poi torna sentiero e sparisce. Puoi demolirla (la pietra non torna).'},
  {id:'wood',label:'Taglialegna',key:'7',hint:'Vicino a un bosco. Rumoroso: le case vicine perdono attrattiva. Non taglia i boschi protetti (Zone e strade: Bosco protetto).'},
  {id:'quarry',label:'Cava',key:'8',hint:'Vicino alle rocce. Molto rumorosa: tienila lontana dalle case. I massi più grossi (e le zone gialle della mappa del suolo, tasto L) sono giacimenti ricchi: durano di più.'},
  {id:'forester',label:'Guardaboschi',key:'g',hint:'Pianta alberi nelle zone forestali. Servono circa 2 minuti perché crescano.'},
  {id:'mine',label:'Miniera',key:'m',hint:'Vicino ai filoni di ferro (rocce scure). Molto rumorosa. Il ferro va al magazzino. Le zone rosse della mappa del suolo (tasto L) sono filoni ricchi.'},
  {id:'carpenter',label:'Falegnameria',key:'n',hint:'Gli addetti trasformano il legno del magazzino in assi (2 assi per legno). Scuola, ospizio, chiesa, mulino, locanda, fabbro, forno, telaio, sartoria, taverna e sala delle feste richiedono assi; senza falegnameria si pagano in legno (2 legni per asse). Le assi si conservano solo in un Magazzino che le accetti: senza, la falegnameria resta ferma. Un po\' rumorosa.'},
  {id:'mason',label:'Bottega del muratore',key:'y',hint:'I muratori portano i materiali ai cantieri e costruiscono il 60% più in fretta degli altri operai.'},
  {id:'smithy',label:'Fucina del fabbro',key:'',hint:'Trasforma il ferro del magazzino in attrezzi (3 per ferro ogni 10 s) e li porta alle case: con gli attrezzi il giardino rende il 10% in più. Molto più produttiva della bottega di un giardino. Rumorosa.'},
  {id:'bakery',label:'Forno del panettiere',key:'',hint:'Trasforma la farina del mulino in pane (3 pagnotte per farina ogni 8 s) e lo porta alle famiglie.'},
  {id:'weaver',label:'Telaio del tessitore',key:'',hint:'Trasforma la lana degli ovili in tessuto (2 per lana ogni 9 s) o la fibra di lino del maceratoio (3 per fibra). Serve un ovile con i pastori, oppure lino e maceratoio.'},
  {id:'spinnery',label:'Filatoio',key:'',hint:"Dopo il tessitore (Tessile e cuoio, titolo 5). Il filatore trasforma la lana degli ovili vicini in filo (1 lana → 1 filo ogni 7 s). Il telaio dal filo ricava 3 pezze di tessuto, come dal lino, invece delle 2 che ricava dalla lana grezza."},
  {id:'hammer',label:'Maglio idraulico',key:'',hint:"Sulla riva di un lago o di un fiume (Legno, titolo 6, dopo la fucina). Con un addetto muove i magli ad acqua della fucina vicina: il fabbro ricava il doppio di attrezzi da ogni barra o ferro."},
  {id:'blastfurnace',label:'Altoforno',key:'',hint:"Sulla riva di un lago o di un fiume (Legno, titolo 6, dopo fonderia e fornace). Con i mantici ad acqua fonde 3 ferri + 2 carboni in 5 barre (la fonderia: 2 ferri + 1 carbone in 2 barre)."},
  {id:'retting',label:'Maceratoio',key:'',hint:'Sulla riva di un lago o di un fiume. Macera gli steli di lino e canapa portati dalle fattorie (1 fibra per stelo ogni 8 s). La coltura si sceglie nel pannello della fattoria.'},
  {id:'claypit',label:"Cava d'argilla",key:'',hint:"Sulla riva di un lago o di un fiume. Scava argilla (3 ogni 8 s per addetto) per la fornace dei mattoni."},
  {id:'brickworks',label:'Fornace',key:'',hint:"Cuoce 2 argilla con carbone (o 3 legni, se il legno è abbondante) in 3 mattoni. I mattoni servono a costruire fucina, fonderia, forno e caserma: senza fornace si pagano in pietra, più cara."},
  {id:'limekiln',label:'Calcinaio',key:'',hint:"Cuoce 3 pietre con carbone (o 3 legni) in 2 calce. La calce serve a costruire fonderia, mulino, chiesa e caserma. Lavora quando la pietra è abbondante o un cantiere chiede calce."},
  {id:'charcoal',label:'Carbonaia',key:'',hint:'Vicino a un bosco fitto. Trasforma il legno del magazzino in carbone (2 ogni 3 legni, ogni 10 s). Lavora quando il legno è abbondante (30 o più) o quando la fonderia ha bisogno di carbone.'},
  {id:'smelter',label:'Fonderia',key:'',hint:'Fonde 2 ferro della miniera con 1 carbone in 2 barre di ferro (ogni 11 s). Il fabbro ricava 5 attrezzi da una barra invece di 3 da un ferro. Le barre si vendono a caro prezzo ai mercanti.'},
  {id:'ropewalk',label:'Cordaio',key:'',hint:'Torce la fibra di canapa del maceratoio in corde (3 per fibra ogni 9 s). Le corde si vendono ai mercanti e rinforzano le riparazioni degli edifici.'},
  {id:'saltworks',label:'Salina',key:'',hint:"Sulla riva di un lago o di un fiume. Vasche di evaporazione: +3 sale ogni 8 s per addetto. Il sale serve a macellaio, affumicatoio e caseificio. Le vasche sono rivestite di mattoni."},
  {id:'butcher',label:'Bottega del macellaio',key:'',hint:"Con la carne e la selvaggina in eccedenza nei Granai (oltre alla riserva fresca) e il sale fa 4 conserve da 2 carni. Le conserve sfamano le case quando manca il cibo fresco."},
  {id:'smokehouse',label:'Affumicatoio',key:'',hint:"Con il pesce in eccedenza, sale e legna in abbondanza fa 4 conserve da 2 pesci. Il fumo richiede un comignolo di mattoni."},
  {id:'dairy',label:'Caseificio',key:'',hint:"Serve un ovile con i pastori vicino: il latte e il sale diventano formaggio. Il formaggio sfama le case come le conserve."},
  {id:'brewery',label:'Birrificio',key:'',hint:"Con il grano in eccedenza (oltre la riserva del mulino) e legna fa 3 birre da 2 grani. La taverna serve un boccale al giorno e rende più contento il vicinato."},
  {id:'cheesecave',label:'Grotta di stagionatura',key:'',hint:"Dopo il caseificio (Campi, titolo 6). Nella grotta fresca il formaggio matura: 3 formaggi + 1 sale diventano 3 formaggi stagionati (lenti da fare; lascia sempre 4 formaggi freschi). Il formaggio stagionato sazia di più (25 invece di 15) e vale molto ai mercanti."},
  {id:'creamery',label:'Burrificio',key:'',hint:"Dopo il caseificio (Campi, titolo 6). Il burraio zangola 2 latte degli ovili vicini con 1 sale in 2 burro salato. Il burro si tiene bene (massimo 30), nutre come il formaggio e si vende ai mercanti. Latte e ovili sono in comune con il casaro: più ovili, più latte."},
  {id:'jamhouse',label:'Conservificio',key:'',hint:"Dopo il frutteto e l'apiario (Campi, titolo 6). Il confettiere cuoce 2 frutta + 1 miele in 3 conserve di frutta (marmellate e frutta candita). Le conserve non marciscono: nutrono tutto l'anno, anche d'inverno, e si vendono bene ai mercanti. Si mangiano subito dopo la frutta fresca."},
  {id:'orchard',label:'Frutteto',key:'',hint:"Campi, titolo 4 (dopo il granaio). Il frutticoltore raccoglie frutta fresca: in primavera 1 per ciclo, in estate e autunno 3, d'inverno niente. La frutta va nei Granai e si mangia prima delle conserve, ma marcisce piano (4% al giorno, di più d'estate). Con le conserve (frutta + miele) dura tutto l'anno."},
  {id:'apiary',label:'Apiario',key:'',hint:"Dopo l'ovile (Campi, titolo 4). Le arnie danno 2 miele e 1 cera per ciclo (non con il gelo). Il miele è cibo di riserva e il birrificio ne fa idromele."},
  {id:'distillery',label:'Distilleria',key:'',hint:"Dopo la cantina (Campi, titolo 6). Il distillatore ricava 2 acquaviti da 3 vino in eccedenza (oltre le 6 di riserva) e carbone (o 3 legni). L'acquavite vale molto ai mercanti e disinfetta: con il cerusico le ferite guariscono il 50% più in fretta (1 acquavite ogni 60 punti di salute curati)."},
  {id:'dovecote',label:'Colombaia',key:'',hint:"Campi, titolo 4 (dopo l'ovile). I colombi danno 2 concime a ciclo. Ogni 2 raccolti dei campi un contadino sparge 1 concime e porta 1 grano in più."},
  {id:'fishpond',label:'Peschiera',key:'',hint:"Sulla riva di un lago o di un fiume (Campi, titolo 4, dopo la capanna del pescatore). Allevamento di pesci: 1 pesce a ciclo in ogni stagione, anche col ghiaccio, ma più lento della pesca."},
  {id:'windmill',label:'Mulino a vento',key:'',hint:"Campi, titolo 4 (dopo il mulino). Macina senza acqua: 3 grano → 2 farina (il mulino ad acqua non spreca nulla, ma va sul fiume). Aumenta anche la scorta di farina."},
  {id:'oilpress',label:'Frantoio',key:'',hint:"Campi, titolo 5 (dopo il mulino a vento). Il frantoiano spreme 3 grano in eccedenza (semi di lino e colza dai campi) e ne ricava 2 olio. L'olio alimenta le lampade come le candele: conta per la luce del paese (si consuma 1 ogni 8 abitanti al giorno, dopo le candele)."},
  {id:'papermill',label:'Cartiera',key:'',hint:"Sulla riva di un lago o di un fiume (Tessile e cuoio, titolo 6, dopo il tessitore). Il cartaio pesta gli stracci (1 tessuto) con la ruota ad acqua e ne ricava 3 fogli di carta. I fogli (carta e pergamena) si consumano (1 ogni 15 abitanti al giorno): con fogli per il 20% degli abitanti la scuola insegna fino al 40% più in fretta e lo scriptorium dà il 50% di Favori in più."},
  {id:'parchmenter',label:'Pergamenaio',key:'',hint:"Dopo la conceria (Tessile e cuoio, titolo 6). Il pergamenaio fa 3 fogli di pergamena da 2 pelli + 1 calce del calcinaio. La pergamena vale come la carta per la scuola e lo scriptorium (si consuma prima la carta)."},
  {id:'soapery',label:'Bottega del saponaio',key:'',hint:"Dopo l'ospizio (Chiesa e Curia, titolo 4). Il saponaio fa 3 saponi da 1 potassa (la cenere della carbonaia, 1 ogni 3 cicli) + 1 sego (macellaio). Il sapone si consuma (1 ogni 12 abitanti al giorno): con sapone per il 25% degli abitanti il rischio di ammalarsi scende fino al 40%."},
  {id:'fullery',label:'Follone',key:'',hint:"Sulla riva di un lago o di un fiume (Tessile e cuoio, titolo 6, dopo il tessitore). Il follatore batte il tessuto con i magli ad acqua e la terra da follone (1 argilla): 1 tessuto + 1 argilla → 1 panno follato. Il sarto ne ricava 3 abiti invece di 2. Puzza (urina e lisciva): abbassa l'attrattiva attorno."},
  {id:'potter',label:'Bottega del vasaio',key:'',hint:"Dopo la cava d'argilla (Legno, titolo 3). Il vasaio cuoce 3 stoviglie con 2 argilla + 1 carbone (o 3 legni con legno in abbondanza). Le stoviglie si rompono (1 ogni 10 abitanti al giorno): con stoviglie per metà degli abitanti il paese guadagna fino a +2 di benessere. Si vendono alle città."},
  {id:'bellfoundry',label:'Fonderia di campane',key:'',hint:"Dopo l'altoforno (Legno e pietra, titolo 6). Il campanaro fonde 1 campana da 4 barre di ferro + 2 carbone (lavora piano; al massimo 3 campane in tutto il paese, per sempre). Ogni campana dà +5% di difesa contro i briganti (a suon di campana il popolo si raduna) e +10% di Favori dalla Curia."},
  {id:'mint',label:'Zecca',key:'',hint:"Dopo l'ufficio delle tasse (Commercio, titolo 5). Il monetiere batte 3 monete d'argento da 1 barra di ferro + 1 carbone, ma al giorno non più di 12 monete: affianca tasse e commercio senza far gonfiare la moneta. Le monete vanno nelle casse del Centro Cittadino."},
  {id:'tilemaker',label:'Tegolaio',key:'',hint:"Dopo la fornace dei mattoni (Legno e pietra, titolo 5). Il tegolaio cuoce 4 tegole da 2 argille + 1 carbone (o 3 legni). Ogni giorno fino a 3 case abitate ricevono un tetto di tegole (4 a casa): si logora la metà e d'inverno si soffre meno il freddo."},
  {id:'glassworks',label:'Vetreria',key:'',hint:"Dopo il vasaio e la carbonaia (Legno, titolo 5). Il vetraio fonde 2 pietra + 1 potassa + 1 carbone (o 3 legni) in 2 vetri. Ogni giorno fino a 2 vetri diventano vetrate delle case abitate di livello 2 o più: +2 di benessere e meno febbre d'inverno."},
  {id:'basketmaker',label:'Cestaio',key:'',hint:"Dopo il guardaboschi (Legno, titolo 3). Il cestaio intreccia 3 ceste da 2 legni. Le ceste si consumano piano: con ceste per un quinto degli abitanti si porta un pezzo in più a viaggio anche senza carro e la frutta marcisce il 30% in meno."},
  {id:'saddlery',label:'Sellaio',key:'',hint:"Dopo la scuderia (Difesa, titolo 6). Il sellaio cuce 1 sella da 2 cuoio + 1 asse (al massimo 6, durano). Ogni cavallo sellato rende la cavalleria più forte in difesa."},
  {id:'furrier',label:'Pellicciaio',key:'',hint:"Dopo la conceria (Tessuti, titolo 6). Il pellicciaio concia 1 pelliccia da 2 pelli + 1 sale. D'inverno le pellicce si consumano; con pellicce per un quarto degli abitanti il freddo fa ammalare il 30% in meno."},
  {id:'illuminator',label:'Miniatore',key:'',hint:"Dopo lo scriptorium (Chiesa, titolo 6). Il miniatore orna 1 codice da 2 pergamene + 1 cera + 1 allume (al massimo 6, durano). Ogni codice dà alla Curia più Favori e rende la scuola un po' più veloce."},
  {id:'clockmaker',label:'Orologiaio',key:'',hint:"Dopo la fonderia di campane (Legno, titolo 6). L'orologiaio costruisce l'orologio della torre da 8 barre + 2 carboni; serve una campana già fusa (non si consuma). Ne basta uno: finché c'è tutti lavorano il 5% più in fretta."},
  {id:'nailery',label:'Chiodaio',key:'',hint:"Dopo il fabbro (Legno, titolo 4). Il chiodaio forgia 6 chiodi da 1 barra di ferro + 1 carbone. I chiodi si consumano piano: con chiodi per metà degli abitanti gli edifici si logorano il 20% in meno."},
  {id:'tapestry',label:'Arazziere',key:'',hint:"Dopo la tintoria (Tessuti, titolo 6). L'arazziere tesse 1 arazzo da 4 tessuti + 1 corda (al massimo 8, durano). Nelle case di livello 3 o più gli arazzi alle pareti rallegrano la famiglia."},
  {id:'stainedglass',label:'Vetrario',key:'',hint:"Dopo l'abbazia (Chiesa, titolo 6). Il vetrario assembla 1 vetrata istoriata da 3 vetri + 1 carbone (al massimo 6, durano). Ogni vetrata dà alla Curia più Favori e rende più dolce andare in chiesa."},
  {id:'stonecarver',label:'Scalpellino',key:'',hint:"Dopo il muratore (Legno, titolo 4). Lo scalpellino scolpisce 1 scultura da 3 pietre + 1 attrezzo (al massimo 10, durano). Capitelli e statue fanno del borgo una meta: i mercanti in visita trattano più pezzi."},
  {id:'pastry',label:'Pasticcere',key:'',hint:"Dopo il forno (Campi, titolo 5). Il pasticcere cuoce 3 dolci da 2 farine + 1 miele. I dolci si mangiano prima di ogni altra scorta, saziano più del solito e, con dolci per un decimo degli abitanti, rallegrano le case."},
  {id:'netmaker',label:'Reteiaio',key:'',hint:"Dopo il pescatore (Campi, titolo 4). Il reteiaio annoda 2 reti da pesca da 2 corde. Le reti si consumano piano: con 2 reti per capanna di pescatori ogni uscita rende il 25% di pesce in più."},
  {id:'icehouse',label:'Ghiacciaia',key:'',hint:"Dopo l'affumicatoio (Campi, titolo 5). D'inverno, quando il lago gela, il ghiacciaiolo taglia ghiaccio (3 a ciclo, al massimo 20); d'estate si scioglie. Con ghiaccio per il 15% degli abitanti la frutta marcisce la metà e le bevande fresche rallegrano."},
  {id:'noria',label:'Noria',key:'',hint:"Dopo il mulino (Campi, titolo 5). La noria è una ruota sull'acqua con una persona che la tiene in ordine: irriga i campi entro 24 celle e il contadino ricava un terzo di grano in più a ogni raccolto. Col gelo si ferma."},
  {id:'weir',label:'Chiusa e gora',key:'',hint:"Dopo la segheria (Legno, titolo 6). La chiusa è una diga con paratoie e un canale, sull'acqua, con un guardachiuse: mulino, segheria, follone e cartiera entro 40 celle lavorano il 25% più in fretta. Col gelo si ferma."},
  {id:'aqueduct',label:'Acquedotto',key:'',hint:"Dopo il pozzo (Vita, titolo 5). Il fontaniere posa 1 tratto di condotta da 4 pietre + 2 assi + 1 barra (al massimo 12, durano). Con 8 condotte i pozzi portano l'acqua il 50% più lontano."},
  {id:'paver',label:'Lastricatore',key:'',hint:"Dopo il muratore (Legno, titolo 4). Il lastricatore taglia 3 lastre piatte da 4 pietre (al massimo 30, durano). Con 20 lastre in magazzino le strade selciate sono il 12% più veloci e si consumano la metà."},
  {id:'mortarworks',label:'Malteria',key:'',hint:"Dopo il calcinaio (Legno, titolo 5). L'impastatore prepara 3 malte da 2 calce + 2 pietre (al massimo 20). Ogni cantiere di un edificio che chiede almeno 8 pietre usa 2 malte, se ci sono, e costa il 15% di pietra in meno."},
  {id:'beammaker',label:'Bottega delle travi',key:'',hint:"Dopo il carradore (Legno, titolo 6). Il travatore squadra 1 trave maestra da 6 assi + 2 chiodi (al massimo 10). Ogni miglioramento di una casa usa 1 trave, se c'è, e i costruttori finiscono in tre quinti del tempo."},
  {id:'palisader',label:'Palificatore',key:'',hint:"Dopo il guardaboschi (Legno, titolo 5). Il palificatore appuntisce 2 pali da 3 legni (al massimo 30, durano). Ogni 6 pali fanno un tratto di palizzata: +5% di difesa contro i predoni."},
  {id:'gravecarver',label:'Lapicida',key:'',hint:"Dopo la cappella (Chiesa, titolo 6). Il lapicida scolpisce 1 altare o lapide da 3 pietre + 1 attrezzo (al massimo 6, durano). Ogni altare dà alla Curia più Favori e, con tutti, la fede dura di più."},
  {id:'plasterer',label:'Intonacatore',key:'',hint:"Dopo la malteria (Legno, titolo 6). L'intonacatore impasta 4 sacchi d'intonaco da 1 malta + 1 calce (al massimo 24, durano). Le case intonacate tengono il caldo: d'inverno bruciano fino al 40% di legna da ardere in meno."},
  {id:'gatesmith',label:'Fabbro di ferrate',key:'',hint:"Dopo l'armeria (Difesa, titolo 6). Il fabbro forgia 1 ferrata (cancello o inferriata) da 2 barre di ferro + 2 chiodi (al massimo 8, durano). Con le ferrate montate i predoni portano via fino al 50% di bottino in meno."},
  {id:'bridgewright',label:'Costruttore di ponti',key:'',hint:"Dopo il lastricatore e la bottega delle travi (Legno, titolo 6; sulla riva). Con un ponteggiatore al lavoro i fiumi non gelati si possono attraversare entro 16 celle dal cantiere, a velocità di strada. Il mare no."},
  {id:'bathhouse',label:'Bagni pubblici',key:'',hint:"Dopo il lavatoio e l'acquedotto (Vita, titolo 6; vicino a un lago o fiume). Il bagnino scalda l'acqua: ogni giorno brucia 3 legni e usa 1 sapone. Nei giorni caldi le case entro 45 celle si ammalano il 30% in meno e chi vive in una casa di livello 2 o più ha 3 di gioia in più. Conta tra le cure del livello 4."},
  {id:'walls',label:'Cinta muraria',key:'',hint:"Dopo il fabbro di ferrate (Difesa, titolo 6). Un tratto di mura con porta ferrata: si costruisce con pietra, calce e assi. Alza la difesa contro le razzie (fino a 2 tratti), e chi vive entro 60 celle ha 2 di gioia in più nelle case di livello 2 o più. Conta come bisogno di sicurezza del livello 4."},
  {id:'keep',label:'Mastio',key:'',hint:"Dopo l'armeria (Difesa, titolo 5). Il cuore del castello: una grande torre di pietra 10×10. Poi si traccia la cinta intorno con cortine, torri d'angolo e porta: con la cinta chiusa il Mastio dà difesa contro le razzie (+20%), rifugio ai cittadini e +2 di gioia alle case di livello 2 o più vicine. Conta come bisogno di sicurezza del livello 4."},
  {id:'curtain',label:'Cortina muraria',key:'',hint:"Dopo il Mastio (Difesa, titolo 5). Un tratto di mura 6×2: trascina per posare più tratti di fila: in linea retta fai un muro dritto, in diagonale la mura gira a gomito e all'angolo compare da sola una torre (con R si ruota il singolo pezzo). Le torri d'angolo e la porta si appoggiano alle sue estremità. Non si può chiudere fuori il Mastio: lascia sempre la porta."},
  {id:'cornertower',label:"Torre d'angolo",key:'',hint:"Dopo la cortina (Difesa, titolo 5). Torre 4×4 per gli angoli della cinta: le cortine si appoggiano a un suo lato, a metà."},
  {id:'castlegate',label:'Porta del castello',key:'',hint:"Dopo la cortina (Difesa, titolo 5). Due torrette con una corsia libera in mezzo: è l'unico passaggio della cinta (ruota con R). La cinta è chiusa solo con la porta finita."},
  {id:'poststation',label:'Stazione di posta',key:'',hint:"Dopo la locanda (Commercio, titolo 6). Con un corriere al lavoro e almeno un cavallo e una sella nel magazzino (restano della posta) le carovane dei mercanti arrivano il doppio più in fretta e arrivano più visitatori. Dà lavoro al livello 3."},
  {id:'tilt',label:'Lizza per i tornei',key:'',hint:"Dopo la scuderia e l'armeria (Difesa, titolo 6). Con un maestro d'armi al lavoro e in magazzino un cavallo, un'armatura e un arazzo (non si consumano) ogni 10 giorni si tiene un torneo: per 2 giorni tutti hanno 4 di gioia in più e la Curia concede mezzo Favore. Dà lavoro al livello 4; è un'opera di fasto del livello 5."},
  {id:'guildhall',label:'Gilda dei mastri',key:'',hint:"Dopo la merceria e l'ufficio delle tasse (Commercio, titolo 6). Con un capomastro al lavoro la gilda rinnova ogni 6 giorni il suo statuto usando 1 scultura e 1 trave: finché vale i cantieri avanzano il 30% più in fretta e i nuovi edifici costano il 10% in meno di legno e pietra. Dà lavoro al livello 4."},
  {id:'farrier',label:'Maniscalco',key:'',hint:"Dopo la scuderia (Difesa, titolo 6). Il maniscalco forgia 4 ferri da cavallo da 1 barra di ferro + 1 carbone. Ogni cavallo porta 4 ferri che si consumano in 8 giorni: coi cavalli ferrati il carro tira un viaggio in più e la cavalleria vale il 50% di più in difesa."},
  {id:'stable',label:'Scuderia',key:'',hint:"Dopo la caserma (Difesa, titolo 5). Il maniscalco alleva 1 cavallo da 3 grano (oltre la riserva dei Granai) + 1 barra di ferro (i ferri) + 1 cuoio (la sella), fino a 6. Un cavallo mangia mezzo grano al giorno. Con un cavallo e un carro tutti i trasporti portano 3 pezzi per viaggio; ogni cavallo rinforza la difesa."},
  {id:'chandler',label:'Bottega del ceraiolo',key:'',hint:"Dopo l'apiario (Campi, titolo 5). Fa 3 candele da 1 cera. Le candele si consumano (1 ogni 8 abitanti al giorno): con candele per almeno il 30% degli abitanti il paese guadagna fino a +2 di benessere."},
  {id:'tannery',label:'Conceria',key:'',hint:"Sulla riva di un lago o di un fiume (la concia puzza: abbassa l'attrattiva attorno). 2 pelli di cacciatore e macellaio + 1 calce + 1 legno → 2 cuoio. Vasche di mattoni e calce."},
  {id:'cobbler',label:'Bottega del calzolaio',key:'',hint:"Dal cuoio della conceria fa 2 scarpe per cuoio. Le scarpe si consumano (1 ogni 10 abitanti al giorno); con scarpe per almeno il 40% degli abitanti tutto il paese è più contento (fino a +3)."},
  {id:'winery',label:'Cantina',key:'',hint:"Spremi l'uva delle fattorie con la coltura vigna: 3 uve diventano 2 vini. Il vino rende la taverna ancora più allegra e si vende bene in città. Volta di mattoni e calce."},
  {id:'sawmill',label:'Segheria',key:'',hint:"Sulla riva di un lago o di un fiume (ruota ad acqua). Un segantino ricava 3 assi per 1 legno, contro le 2 del falegname: più assi per i cantieri con meno legname. Come il falegname, tiene le assi solo in un Magazzino che le accetti. Titolo 5, dopo il falegname."},
  {id:'shipyard',label:'Cantiere navale',key:'',hint:"Sulla riva di un lago o di un fiume (Legno, titolo 6, dopo segheria e carbonaia). Il calafato fa barche da pesca (3 assi + 1 corda + 1 pece): +1 pesce per ciclo al pescatore, una barca ogni 40 cicli si consuma. Poi chiatte da fiume (6 assi + 2 corde + 2 pece + 1 barra): +2 pezzi per merce a ogni visita di carovana, una chiatta ogni 8 visite si consuma. La pece la dà la carbonaia."},
  {id:'cooper',label:'Bottega del bottaio',key:'',hint:"Con 2 assi (non quelle dei cantieri) e 1 barra di ferro (o 1 ferro) fa 2 botti. Ogni botte in magazzino dà +1 a ciclo a birrificio, cantina, macelleria e affumicatoio. Titolo 6, dopo la segheria."},
  {id:'wheelwright',label:'Bottega del carradore',key:'',hint:"Con 3 assi (non quelle dei cantieri) e 1 barra di ferro (o 1 ferro) fa 1 carro. Con almeno un carro in magazzino gli abitanti trasportano 2 pezzi a viaggio invece di 1 (chi lavora al Magazzino ha già il carretto); un carro si consuma ogni 12 viaggi. Titolo 6, dopo la segheria."},
  {id:'alumworks',label:'Allumiera',key:'',hint:"Dopo la tintoria (Tessile e cuoio, titolo 6). L'allumaio arrostisce 3 pietre con 1 carbone (o 3 legni) e ne cava 2 allume. La tintoria che trova allume nelle scorte lo usa come mordente: 1 allume raddoppia il ciclo (2 pezze tinte invece di 1). L'allume si vende bene ai mercanti."},
  {id:'dyehouse',label:'Tintoria',key:'',hint:'Sulla riva di un lago o di un fiume. Tinge il tessuto del telaio con le piante tintorie delle fattorie (1 pezza per pianta ogni 10 s). Il sarto ricava 3 abiti da una pezza tinta, invece di 2.'},
  {id:'tailor',label:'Sartoria',key:'',hint:'Cuce abiti (2 per tessuto ogni 10 s) con il tessuto del telaio e li porta alle case dal livello 3: +3 di felicità. Serve un telaio.'},
  {id:'fisher',label:'Capanna del pescatore',key:'',hint:'Sulla riva di un lago o di un fiume. Pesce per le famiglie (2 ogni 7 s per pescatore); con il ghiaccio non si pesca.'},
  {id:'hunter',label:'Capanna del cacciatore',key:'',hint:'Vicino a un bosco fitto. Porta selvaggina alle famiglie (2 ogni 8 s per cacciatore): è un cibo a sé, diverso dalla carne degli allevamenti. D\'inverno è scarsa.'},
  {id:'sheepfold',label:'Ovile',key:'',hint:'Costruisci l\'ovile dentro una zona Pascolo (tasto P): la zona intorno si chiude con un recinto, i pastori portano le pecore a brucare lì dentro e producono la lana per il tessitore.'},
  {id:'mercery',label:'Merceria',key:'',hint:'Con un merciaio istruito (ci lavora solo chi ha studiato): le botteghe portano qui attrezzi, pane, tessuto e abiti (fino a 40 per merce) e le famiglie entro 135 celle vengono a ritirare ciò che manca. Se è chiusa o lo scaffale è pieno, le botteghe consegnano alle case.'},
  {id:'taxoffice',label:'Ufficio delle Tasse',key:'',hint:'Con un esattore istruito (ci lavora solo chi ha studiato): ogni casa ha un contatore di 7 giorni; quando scade l\'esattore passa a riscuotere la tassa (1 moneta d\'argento a settimana al livello 1, poi 3, 5, 10 e 20) e porta tutto all\'ufficio. Le case che non riesce a visitare non pagano. Chi paga troppo può decidere di non migliorare la casa.'},
  {id:'tavern',label:'Taverna',key:'',hint:'Con un taverniere: chi abita entro 36 celle ha +4 di felicità. Attrae nuovi abitanti.'},
  {id:'hall',label:'Sala delle feste',key:'',hint:'Con un musicante: chi abita entro 45 celle ha +6 di felicità. Molto piacevole.'},
  {id:'granary',label:'Granaio',key:'b',hint:'Le fattorie portano qui il grano in eccedenza. Il mulino lo macina.'},
  {id:'mill',label:'Mulino',key:'l',hint:'Trasforma il grano del granaio in farina per i panettieri.'},
  {id:'inn',label:'Locanda',key:'i',hint:'Dà da mangiare ai viandanti e ha una stalla per i cavalli. Serve un oste; le famiglie portano il cibo. Qualcuno può fermarsi in paese.'},
  {id:'plaza',label:'Piazza',key:'z',hint:'Piazza con fontana: abbellimento che rende molto più piacevole la zona.'},
  {id:'flowers',label:'Aiuola',key:'u',hint:'Piccola decorazione: più attrattiva nei dintorni.'},
  {id:'statue',label:'Statua',key:'t',hint:'Monumento: aumenta l\'attrattiva della zona.'},
  {id:'swing',label:'Altalena e giochi',key:'',hint:'Altalene, dondolo e sabbia per i bambini: chi abita entro 30 celle ha +2 di felicità. Non servono addetti.'},
  {id:'washhouse',label:'Lavatoio',key:'',hint:'Vasca comune dove si lava e si chiacchiera: chi abita entro 30 celle ha +2 di felicità. Va vicino a un pozzo. Non servono addetti.'},
  {id:'games',label:'Campo dei giochi',key:'',hint:'Palo della cuccagna, tiro alla fune e giochi di paese: chi abita entro 42 celle ha +3 di felicità. Non servono addetti.'},
  {id:'carousel',label:'Giostra',key:'',hint:'Cavalli di legno e musicanti: l\'attrazione più amata. Chi abita entro 54 celle ha +5 di felicità. Non servono addetti.'},
  {id:'store',label:'Magazzino',key:'9',hint:'Deposito con 6 addetti: tiene fino a 1000 pezzi in tutto (al massimo 100 per merce, regolabile nella scheda). È l\'unico posto dove si conservano le assi; si costruisce sempre con soli legno e pietra. Un po\' rumoroso.'},
  {id:'well',label:'Pozzo',key:'0',hint:'Dà acqua alle case entro 30 celle e rende la zona più piacevole. Si scava solo su una falda scoperta (zone azzurre): le altre si cercano con il Rabdomante.'},
  {id:'dowse',label:'Rabdomante',key:'b',hint:'Clicca un punto: cerca acqua sotto terra in un raggio di 27 celle e scopre le falde (2 legni). Il pozzo si scava sulle zone azzurre.'},
  {id:'school',label:'Scuola',key:'k',hint:'I bambini dai 6 anni vengono qui al mattino (serve un maestro istruito). Ha 10 posti: chi non trova posto non studia, per gli altri serve un\'altra scuola. Chi sa leggere e scrivere fa migliorare la casa più in fretta e fa rendere di più la bottega. Serve alle case entro 45 celle per salire al livello 4.'},
  {id:'surgeon',label:'Cerusico',key:'',hint:'Bottega del cerusico (il barbiere-chirurgo del Medioevo): chi ne ha cura deve aver frequentato la scuola. Cura i feriti delle case entro 45 celle molto più in fretta che a casa: ferite di guerrieri, lupi e briganti.'},
  {id:'herbalist',label:"Bottega dell'erborista",key:'',hint:"Vita, titolo 2 (dopo il pozzo). È il medico dei primi livelli, solo per le malattie e senza bisogno di scuola. Entro 32 celle le case si ammalano meno (-20%), guariscono prima (+40%) e rischiano meno di morire (-30%); frena un po' il contagio. L'Ospizio, che viene dopo la Chiesa, cura molto meglio."},
  {id:'infirmary',label:'Ospizio',key:'o',hint:'Un erborista cura i malati delle case entro 45 celle: guariscono prima e rischiano meno. Frena le epidemie.'},
  {id:'chapel',label:'Cappella',key:'',hint:'Piccola cappella: serve le case entro 36 celle per salire dal livello 2 in su. È l\'inizio del ramo «Chiesa e Curia»: con la Fede degli abitanti la Curia concede Favori.'},
  {id:'church',label:'Chiesa',key:'c',hint:'Serve alle case entro 54 celle per salire dal livello 2 in su. Molto attraente. Fa crescere la Fede e i Favori della Curia.'},
  {id:'parish',label:'Pieve',key:'',hint:'Grande chiesa di campagna con campanile e abside: serve le case entro 66 celle. Più Fede, più Favori.'},
  {id:'abbey',label:'Abbazia',key:'',hint:'Chiesa con transetto, chiostro e dormitorio: serve le case entro 78 celle. Molta Fede, Favori più frequenti.'},
  {id:'cathedral',label:'Cattedrale',key:'',hint:'L\'opera di una città intera: navata, transetto, due torri e guglia. Serve le case entro 96 celle e fa fiorire la Fede.'},
  {id:'watchtower',label:'Torre di guardia',key:'',hint:'Gli arcieri tirano ai predoni e ai soldati nemici entro 24 celle. Mettila vicino ai magazzini e al centro: i predoni cercano le scorte. Se una Caserma presidia il lato dove sorge, tira il 30% più forte.'},
  {id:'barracks',label:'Caserma',key:'',hint:'Dà il mestiere di guerriero a 2 abitanti. Quando arrivano i nemici escono incontro a loro: a mani nude valgono quanto un brigante, con un\'arma (la forgia il fabbro o si importa) 5/3.'},
  {id:'armory',label:'Armeria',key:'',hint:"Dopo la caserma (Difesa, titolo 4). Quando la caserma ha bisogno di armi, l'armaiolo fa 2 lance da 1 asse + 1 barra (o 2 ferri) oppure 1 spada da 1 barra + 1 carbone + 1 cuoio: il doppio del fabbro per ciclo."},
  {id:'bowyer',label:"Bottega dell'arcaio",key:'',hint:"Dopo la torre di guardia (Difesa, titolo 4). Quando la caserma ha bisogno di armi, l'arcaio fa 2 archi con frecce da 1 asse + 1 corda."},
  {id:'demolish',label:'Demolisci',key:'x',hint:'Clicca un edificio, una casa, una strada o un sentiero.'},
  {id:'pan',label:'Muovi',key:'h',hint:'Trascina per spostare la mappa.'}
];
const TOOL=Object.fromEntries(TOOLS.map(t=>[t.id,t]));
const CATS=[
  {id:'tools',label:'Strumenti',ids:['select','pan','demolish']},
  {id:'zone',label:'Zone e strade',ids:['d1','d2','d3','d4','nocut','cutok','d5','d6','undistrict','road']},
  {id:'prod',label:'Produzione',ids:['wood','quarry','mine','forester','granary','mill']},
  {id:'shop',label:'Botteghe',subs:[['Cibo',['noria','icehouse','netmaker','pastry','orchard','jamhouse','creamery','cheesecave','butcher','smokehouse','dairy','brewery','winery','bakery','fisher','hunter','apiary','sheepfold','windmill','oilpress','dovecote','fishpond','distillery']],['Legno e pietra',['guildhall','tilt','poststation','walls','bathhouse','bridgewright','plasterer','gravecarver','palisader','beammaker','mortarworks','paver','aqueduct','weir','stonecarver','basketmaker','carpenter','tilemaker','sawmill','shipyard','cooper','wheelwright','mason','claypit','brickworks','limekiln','saltworks','charcoal']],['Metalli',['gatesmith','nailery','clockmaker','smithy','mint','hammer','smelter','blastfurnace','bellfoundry','farrier']],['Tessuti e cuoio',['tapestry','illuminator','furrier','saddlery','spinnery','weaver','tailor','retting','ropewalk','dyehouse','alumworks','fullery','papermill','parchmenter','tannery','cobbler','mercery']],['Vetro e vasi',['stainedglass','potter','glassworks','chandler','soapery']]],ids:['guildhall','tilt','poststation','walls','bathhouse','bridgewright','gatesmith','plasterer','gravecarver','palisader','beammaker','mortarworks','paver','aqueduct','weir','noria','icehouse','netmaker','pastry','stonecarver','stainedglass','tapestry','nailery','clockmaker','illuminator','furrier','saddlery','basketmaker','cheesecave','creamery','jamhouse','orchard','farrier','bellfoundry','mint','tilemaker','alumworks','distillery','dovecote','fishpond','windmill','oilpress','papermill','parchmenter','hammer','blastfurnace','spinnery','potter','glassworks','carpenter','sawmill','shipyard','apiary','chandler','soapery','fullery','cooper','wheelwright','mason','claypit','brickworks','limekiln','saltworks','butcher','smokehouse','dairy','brewery','winery','tannery','cobbler','smithy','bakery','sheepfold','charcoal','smelter','retting','ropewalk','dyehouse','weaver','tailor','fisher','hunter','mercery']},
  {id:'serv',label:'Servizi',ids:['store','well','dowse','school','herbalist','infirmary','surgeon','inn','tavern','hall','taxoffice']},
  {id:'sacred',label:'Chiesa',ids:['chapel','church','parish','abbey','cathedral']},
  {id:'deco',label:'Decorazioni',ids:['plaza','flowers','statue']},
  {id:'fun',label:'Svago',ids:['swing','washhouse','games','carousel']},
  {id:'def',label:'Difesa',ids:['watchtower','barracks','armory','bowyer','stable','farrier','saddlery','keep','curtain','cornertower','castlegate']}];
const SUBOF={};CATS.forEach(c=>(c.subs||[]).forEach(sb=>sb[1].forEach(i=>{SUBOF[i]=sb[0];})));
const CATOF={};CATS.forEach(c=>c.ids.forEach(i=>{CATOF[i]=c.id;}));
// v112: disegni accanto al nome di ogni edificio e zona del menu di costruzione (SVG piccoli, 32x32: contorno chiaro + riempimento del colore della categoria)
const ICG={
house:'<path class="a" d="M6 15 16 7 26 15V26H6Z"/><path class="s" d="M13 26V19H19V26"/>',
houses:'<path class="a" d="M3 27V13L9 9 15 13V27Z"/><path class="a" d="M15 27V9L21 5 28 9V27Z"/><path class="s" d="M6 18h3M18 14h4M18 20h4"/>',
wheat:'<path class="s" d="M16 28V9M16 24 11 20M16 24 21 20M16 18 11 14M16 18 21 14M16 12 12 8M16 12 20 8"/><ellipse class="a" cx="16" cy="6" rx="2" ry="3"/>',
stall:'<path class="a" d="M4 12 7 6H25L28 12Z"/><path class="s" d="M4 12v2h24v-2M7 14v12M25 14v12M5 26h22"/><rect class="a" x="9" y="19" width="14" height="4"/>',
tree:'<path class="s" d="M16 28V19"/><circle class="a" cx="16" cy="12" r="8"/>',
treeno:'<path class="s" d="M16 28V19"/><circle class="a" cx="16" cy="12" r="7"/><circle class="s" cx="16" cy="16" r="13"/><path class="s" d="M7 25 25 7"/>',
sheep:'<ellipse class="a" cx="16" cy="16" rx="9" ry="6.5"/><circle class="a" cx="26" cy="15" r="3"/><path class="s" d="M10 22v5M14 22v5M20 22v5M23 22v5"/>',
x:'<path class="s" d="M8 8 24 24M24 8 8 24"/>',
road:'<path class="a" d="M12 4h8l6 24H6Z"/><path class="s" d="M16 7v3M16 14v4M16 22v4"/>',
axe:'<path class="s" d="M10 28 21 8"/><path class="a" d="M17 7C21 4 27 6 27 6 28 11 25 15 21 14Z"/>',
pick:'<path class="s" d="M8 28 20 10"/><path class="a" d="M6 12C10 6 20 5 27 9 21 8 14 9 11 15Z"/>',
rocks:'<path class="a" d="M3 26 10 11l6 6 5-9 8 18Z"/><path class="s" d="M10 11l2 8M21 8l-2 10"/>',
anvil:'<path class="a" d="M4 10h20c0 4-3 5-6 5v3h4v4H10v-4h4v-3C10 15 8 14 4 10Z"/>',
loaf:'<path class="a" d="M5 20C4 12 10 8 16 8s12 4 11 12c0 3-3 4-5 4H10c-3 0-5-1-5-4Z"/><path class="s" d="M11 12l2 5M16 11l2 5M21 12l2 5"/>',
cheese:'<path class="a" d="M4 22 28 22 28 14 4 22Z"/><path class="a" d="M4 22v4h24v-4"/><circle class="s" cx="21" cy="21" r="1.2"/>',
bell:'<path class="a" d="M16 4a2 2 0 0 1 2 2c5 2 7 7 7 13l3 4H4l3-4c0-6 2-11 7-13a2 2 0 0 1 2-2Z"/><circle class="s" cx="16" cy="27" r="2"/>',
fruit:'<path class="a" d="M16 10c5-4 11 0 10 8-1 7-6 11-10 9-4 2-9-2-10-9-1-8 5-12 10-8Z"/><path class="s" d="M16 10c0-3 1-5 4-6"/>',
barrel:'<path class="a" d="M8 6c-3 6-3 14 0 20h16c3-6 3-14 0-20Z"/><path class="s" d="M8.5 11h15M8 16h16M8.5 21h15"/>',
mug:'<path class="a" d="M7 8h14v16a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3Z"/><path class="s" d="M21 11h3c3 0 3 8 0 8h-3"/>',
fish:'<path class="a" d="M3 16c5-7 13-8 19-1l6-5v12l-6-5c-6 7-14 6-19-1Z"/><circle class="s" cx="9" cy="14" r=".8"/>',
bow:'<path class="s" d="M10 5c12 4 12 18 0 22M10 5v22M10 16h18M24 13l4 3-4 3"/>',
meat:'<path class="a" d="M6 20c0-8 8-12 15-10 5 2 6 7 2 9l5 5-3 3-5-4c-5 3-14 2-14-3Z"/>',
hammer:'<path class="s" d="M8 28 18 14"/><path class="a" d="M12 6h14v6H12Z" transform="rotate(30 19 9)"/>',
saw:'<path class="a" d="M4 12h24v6H4Z"/><path class="s" d="M5 18l2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3M26 12v-4h3v4"/>',
ship:'<path class="a" d="M4 20h24l-4 6H8Z"/><path class="s" d="M16 20V5M16 6l9 11H16M16 8 9 17h7"/>',
wheel:'<circle class="a" cx="16" cy="16" r="11"/><circle class="s" cx="16" cy="16" r="3"/><path class="s" d="M16 5v8M16 19v8M5 16h8M19 16h8M8 8l5 5M19 19l5 5M24 8l-5 5M13 19l-5 5"/>',
bricks:'<rect class="a" x="4" y="6" width="11" height="6"/><rect class="a" x="17" y="6" width="11" height="6"/><rect class="a" x="9" y="14" width="14" height="6"/><rect class="a" x="4" y="22" width="11" height="6"/><rect class="a" x="17" y="22" width="11" height="6"/>',
flame:'<path class="a" d="M16 4c3 6 9 9 9 16a9 9 0 0 1-18 0c0-4 3-6 4-10 2 2 3 3 5-6Z"/>',
salt:'<path class="a" d="M4 26 12 12l5 8 4-5 7 11Z"/>',
pot:'<path class="a" d="M10 8h12v3c5 3 5 14-2 17h-8c-7-3-7-14-2-17Z"/>',
glass:'<path class="a" d="M10 5h12l-2 10c0 3-2 4-4 4s-4-1-4-4Z"/><path class="s" d="M16 19v8M11 27h10"/>',
candle:'<rect class="a" x="12" y="13" width="8" height="15"/><path class="a" d="M16 4c3 3 3 6 0 8-3-2-3-5 0-8Z"/>',
drop:'<path class="a" d="M16 4c6 8 9 12 9 17a9 9 0 0 1-18 0c0-5 3-9 9-17Z"/>',
leaf:'<path class="a" d="M6 26C6 12 14 6 27 5c0 13-6 21-19 21Z"/><path class="s" d="M6 26 20 12"/>',
scroll:'<path class="a" d="M8 6h14a3 3 0 0 1 3 3v15H11a3 3 0 0 1-3-3Z"/><path class="s" d="M12 12h9M12 17h9M25 24a3 3 0 0 1-3 3H8"/>',
soap:'<rect class="a" x="5" y="12" width="22" height="12" rx="3"/><circle class="s" cx="10" cy="7" r="2.5"/><circle class="s" cx="17" cy="5" r="2"/>',
cloth:'<path class="a" d="M6 6h20v20H6Z"/><path class="s" d="M6 12h20M6 18h20M6 24h20M12 6v20M18 6v20"/>',
needle:'<path class="s" d="M6 26 26 6"/><circle class="s" cx="24" cy="8" r="2"/><path class="s" d="M5 27c4-2 1-6 6-6"/>',
rope:'<path class="s" d="M6 10c6-6 8 6 14 0s6 6 6 6M6 18c6-6 8 6 14 0s6 6 6 6"/>',
shoe:'<path class="a" d="M5 12h8l3 4h9c3 0 3 8 0 8H5Z"/>',
hide:'<path class="a" d="M4 10l6-4 4 3h4l4-3 6 4-3 6 1 10H8l1-10Z"/>',
drop:'<path class="a" d="M16 4C22 12 25 16 25 20a9 9 0 0 1-18 0c0-4 3-8 9-16Z"/>',
smoke:'<path class="a" d="M7 28V14h18v14Z"/><path class="s" d="M12 11c-2-3 2-4 0-8M18 11c-2-3 2-4 0-8"/>',
hive:'<path class="a" d="M16 4 26 10v12L16 28 6 22V10Z"/><path class="s" d="M6 16h20"/>',
coins:'<ellipse class="a" cx="16" cy="22" rx="10" ry="4"/><ellipse class="a" cx="16" cy="16" rx="10" ry="4"/><ellipse class="a" cx="16" cy="10" rx="10" ry="4"/>',
hall:'<path class="a" d="M3 14 16 6l13 8v12H3Z"/><path class="s" d="M8 26V18h5v8M19 26V18h5v8M3 14h26"/>',
bed:'<path class="a" d="M4 14h24v8H4Z"/><path class="s" d="M4 8v20M28 14v14M4 22h24"/>',
fountain:'<ellipse class="a" cx="16" cy="24" rx="12" ry="4"/><path class="s" d="M16 24V10M16 10c-5-2-8 1-8 5M16 10c5-2 8 1 8 5"/>',
flowers:'<path class="s" d="M16 28V16M16 22l-5-4M16 22l5-4"/><circle class="a" cx="16" cy="11" r="4"/><circle class="a" cx="9" cy="16" r="3"/><circle class="a" cx="23" cy="16" r="3"/>',
statue:'<rect class="a" x="9" y="23" width="14" height="5"/><circle class="a" cx="16" cy="8" r="4"/><path class="a" d="M11 23l1-10h8l1 10Z"/>',
swing:'<path class="s" d="M5 28 10 5h12l5 23M13 5v15M19 5v15"/><rect class="a" x="11" y="20" width="10" height="3"/>',
tub:'<path class="a" d="M4 14h24l-3 12H7Z"/><path class="s" d="M8 10c3-4 5 0 8-4s5 2 8-2"/>',
dice:'<rect class="a" x="5" y="5" width="22" height="22" rx="4"/><circle cx="11" cy="11" r="1.8" fill="#f0e2b0"/><circle cx="16" cy="16" r="1.8" fill="#f0e2b0"/><circle cx="21" cy="21" r="1.8" fill="#f0e2b0"/>',
carousel:'<path class="a" d="M4 12 16 4l12 8Z"/><path class="s" d="M8 12v14M16 12v14M24 12v14M4 27h24"/>',
chest:'<path class="a" d="M4 13c0-5 24-5 24 0v13H4Z"/><path class="s" d="M4 16h24M14 16v4h4v-4"/>',
well:'<path class="a" d="M7 18h18v10H7Z"/><path class="s" d="M9 18V8h14v10M6 8h20M16 8v7"/>',
dowse:'<path class="s" d="M16 28V16M16 16 8 6M16 16 24 6"/><circle class="a" cx="16" cy="28" r="1.5"/>',
book:'<path class="a" d="M4 7c5-2 9-1 12 2 3-3 7-4 12-2v18c-5-2-9-1-12 2-3-3-7-4-12-2Z"/><path class="s" d="M16 9v18"/>',
cross:'<path class="a" d="M12 4h8v8h8v8h-8v8h-8v-8H4v-8h8Z"/>',
chapel:'<path class="a" d="M7 28V14l9-6 9 6v14Z"/><path class="s" d="M16 2v6M13 4.5h6M13 28v-7h6v7"/>',
church:'<path class="a" d="M4 28V16h12v12ZM16 28V8l5-4 5 4v20Z"/><path class="s" d="M21 0v4M19 2h4"/>',
abbey:'<path class="a" d="M3 28V14l8-5 8 5v14ZM19 28V18h10v10Z"/><path class="s" d="M11 2v4M9 4h4"/>',
cathedral:'<path class="a" d="M3 28V16l5-4 5 4v12ZM13 28V8l3-5 3 5v20ZM19 28V16l5-4 5 4v12Z"/><path class="s" d="M16 0v3"/>',
tower:'<path class="a" d="M9 28V10h14v18Z"/><path class="s" d="M7 10V5h3v3h4V5h4v3h4V5h3v5M14 28v-6h4v6"/>',
swords:'<path class="s" d="M6 26 22 6M26 26 10 6M5 22l5 5M27 22l-5 5"/>',
shield:'<path class="a" d="M6 6h20v10c0 6-5 10-10 12C11 26 6 22 6 16Z"/><path class="s" d="M16 6v22M6 14h20"/>',
flag:'<path class="s" d="M8 28V5"/><path class="a" d="M8 6h17l-4 5 4 5H8Z"/>',
tablet:'<rect class="a" x="6" y="5" width="20" height="22" rx="2"/><path class="s" d="M10 11h12M10 16h12M10 21h7"/>',
horseshoe:'<path class="s" d="M9 27c-8-10-3-22 7-22s15 12 7 22M9 27h4M19 27h4"/>',
windmill:'<path class="a" d="M12 28 14 14h4l2 14Z"/><path class="s" d="M16 14 6 8M16 14 26 20M16 14 22 4M16 14 10 24"/>',
silo:'<path class="a" d="M8 28V12c0-5 16-5 16 0v16Z"/><path class="s" d="M8 17h16M8 22h16"/>',
cursor:'<path class="a" d="M8 4 8 24 13 19 17 28 20 27 16 18 23 18Z"/>',
hand:'<path class="a" d="M10 16V8h3v7V5h3v9V6h3v9V9h3v13l-4 5h-7l-5-8Z"/>'};
ICG.log='<ellipse class="a" cx="16" cy="9" rx="10" ry="4"/><path class="a" d="M6 9v12c0 2 4.5 4 10 4s10-2 10-4V9"/><path class="s" d="M12 9c1-1 7-1 8 0"/>';
ICG.ingot='<path class="a" d="M3 22 8 10h16l5 12Z"/><path class="s" d="M8 10l-2 12M24 10l2 12"/>';
ICG.smile='<circle class="a" cx="16" cy="16" r="12"/><circle cx="11.5" cy="13" r="1.5" fill="#f0e2b0"/><circle cx="20.5" cy="13" r="1.5" fill="#f0e2b0"/><path class="s" d="M10 19c3 4 9 4 12 0"/>';
ICG.sun='<circle class="a" cx="16" cy="16" r="6"/><path class="s" d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3"/>';
ICG.people='<circle class="a" cx="11" cy="10" r="4"/><path class="a" d="M3 27c0-7 4-10 8-10s8 3 8 10Z"/><circle class="a" cx="22" cy="12" r="3.2"/><path class="a" d="M20 27c0-5 1-8 4-8s5 3 5 8Z"/>';
ICG.coin='<circle class="a" cx="16" cy="16" r="12"/><circle class="s" cx="16" cy="16" r="8"/><path class="s" d="M16 11v10M13 14h6M13 18h6"/>';
ICG.skull='<path class="a" d="M6 14c0-6 4-10 10-10s10 4 10 10c0 3-2 5-4 6v6H10v-6c-2-1-4-3-4-6Z"/><circle cx="12" cy="14" r="2.4" fill="#2b2118"/><circle cx="20" cy="14" r="2.4" fill="#2b2118"/>';
ICG.swap='<path class="s" d="M5 11h20M20 6l5 5-5 5M27 21H7M12 16l-5 5 5 5"/>';
const ICMAP={spinnery:'rope',hammer:'hammer',blastfurnace:'flame',select:'cursor',pan:'hand',demolish:'hammer',d1:'house',d2:'wheat',d3:'stall',d4:'tree',d5:'sheep',d6:'houses',nocut:'treeno',cutok:'axe',undistrict:'x',road:'road',
wood:'axe',quarry:'rocks',forester:'tree',mine:'pick',granary:'silo',mill:'windmill',
potter:'pot',claypit:'pot',glassworks:'glass',carpenter:'hammer',sawmill:'saw',shipyard:'ship',apiary:'hive',chandler:'candle',soapery:'soap',distillery:'drop',dovecote:'wheat',fishpond:'fish',windmill:'wheat',oilpress:'drop',papermill:'scroll',parchmenter:'scroll',fullery:'tub',cooper:'barrel',wheelwright:'wheel',mason:'bricks',brickworks:'bricks',limekiln:'flame',saltworks:'salt',butcher:'meat',smokehouse:'smoke',dairy:'cheese',brewery:'mug',winery:'barrel',tannery:'hide',cobbler:'shoe',smithy:'anvil',bakery:'loaf',sheepfold:'sheep',charcoal:'flame',smelter:'flame',retting:'wheat',ropewalk:'rope',dyehouse:'drop',weaver:'cloth',tailor:'needle',fisher:'fish',hunter:'bow',mercery:'cloth',
store:'chest',well:'well',dowse:'dowse',school:'tablet',infirmary:'cross',herbalist:'leaf',alumworks:'flame',tilemaker:'bricks',mint:'coins',bellfoundry:'bell',farrier:'horseshoe',guildhall:'hammer',tilt:'flag',poststation:'road',walls:'shield',bathhouse:'drop',bridgewright:'road',gatesmith:'shield',plasterer:'tub',gravecarver:'scroll',palisader:'shield',beammaker:'hammer',mortarworks:'bricks',paver:'bricks',aqueduct:'drop',weir:'drop',noria:'drop',icehouse:'drop',netmaker:'fish',pastry:'fruit',stonecarver:'chest',stainedglass:'glass',tapestry:'cloth',nailery:'hammer',clockmaker:'bell',illuminator:'scroll',furrier:'cloth',saddlery:'shield',basketmaker:'chest',orchard:'fruit',jamhouse:'fruit',creamery:'drop',cheesecave:'flame',surgeon:'cross',inn:'bed',tavern:'mug',hall:'hall',taxoffice:'coins',
chapel:'chapel',church:'church',parish:'church',abbey:'abbey',cathedral:'cathedral',plaza:'fountain',flowers:'flowers',statue:'statue',swing:'swing',washhouse:'tub',games:'dice',carousel:'carousel',
watchtower:'tower',barracks:'swords',armory:'shield',bowyer:'bow',stable:'horseshoe',keep:'tower',curtain:'shield',cornertower:'tower',castlegate:'shield'};
const ICTINT={tools:'#b9c4cf',zone:'#d6ad4e',prod:'#8fbf6a',shop:'#d9a05b',serv:'#6fb0d6',sacred:'#d8cdf0',deco:'#e49ac0',fun:'#f0c05a',def:'#c9694f'};
// v113: la barra delle risorse in alto: un disegno per ogni voce
const CHIPIC={rWood:['log','#9a6a37'],rStone:['rocks','#9c9c94'],rIron:['ingot','#7b8089'],rPlanks:['bricks','#d2b45a'],rGrain:['wheat','#d6b24e'],rFood:['loaf','#7fae4e'],rFire:['flame','#d9773f'],rPop:['people','#e3b84a'],rSick:['skull','#a8c07a'],rFaith:['chapel','#d8cdf0'],rWell:['smile','#f0c05a'],rJobs:['hammer','#d9a05b'],rWork:['pick','#e3b84a'],rCoins:['coin','#d6ad4e'],rBarter:['swap','#e0773f'],rDay:['sun','#f0c05a']};
for(const id in CHIPIC){const b=$(id),chip=b&&b.parentNode;if(!chip||!chip.insertBefore)continue;const [g,col]=CHIPIC[id];const d=document.createElement('span');d.innerHTML=`<svg class="ic" viewBox="0 0 32 32" aria-hidden="true" style="--ic:${col}">${ICG[g]}</svg>`;const sv=d.firstChild;if(sv)chip.insertBefore(sv,chip.firstChild);
  // v123: solo il disegno e il numero; il nome della risorsa sta nel suggerimento (e nel nome per i lettori di schermo)
  let lab='';const kids=chip.childNodes?[...chip.childNodes]:[];for(const n of kids){if(n.nodeType===3){lab+=n.textContent;chip.removeChild(n);}else if(n.tagName==='SPAN'&&!n.id&&!(n.children&&n.children.length)&&/^[A-Za-zÀ-ÿ·\s]+$/.test(n.textContent||'')){lab+=n.textContent;chip.removeChild(n);}}
  lab=lab.replace(/\s+/g,' ').trim();if(lab&&chip.setAttribute){const old=chip.getAttribute('title');chip.setAttribute('title',old&&old!==lab?(old.toLowerCase().includes(lab.toLowerCase())?old:lab+' — '+old):lab);chip.setAttribute('aria-label',lab);}}
// v119: i gruppi della barra mostrano le voci principali; il resto si apre con un clic sull'etichetta del gruppo (si chiude cliccando fuori o con Esc)
{const closeRg=()=>{document.querySelectorAll('.rg.open').forEach(g=>{g.classList.remove('open');const h=g.querySelector('.rgh');if(h)h.setAttribute('aria-expanded','false');});};
 document.querySelectorAll('.rgh').forEach(h=>{const g=h.parentNode,tog=ev=>{ev.stopPropagation();const was=g.classList.contains('open');closeRg();if(!was){g.classList.add('open');h.setAttribute('aria-expanded','true');if(typeof renderGroupDetails==='function')renderGroupDetails();}};
  h.addEventListener('click',tog);h.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();tog(ev);}});});
 document.addEventListener&&document.addEventListener('click',ev=>{if(!(ev.target&&ev.target.closest&&ev.target.closest('.rgx')))closeRg();});
 document.addEventListener&&document.addEventListener('keydown',ev=>{if(ev.key==='Escape')closeRg();});}
// v123: l'utente sceglie quali risorse restano sempre in barra e quali stanno nel menu a tendina del gruppo (⚙ in fondo alla barra; la scelta si ricorda)
{const PIN_DEF=['rWood','rStone','rFood','rPop','rSick','rWell','rJobs','rWork','rCoins','rDay'],ORDER=Object.keys(CHIPIC);
 let pins=null;try{const v=JSON.parse(localStorage.getItem('bv_pins')||'null');if(Array.isArray(v))pins=v.filter(x=>ORDER.includes(x));}catch(e){}
 if(!pins)pins=PIN_DEF.slice();
 const save=()=>{try{localStorage.setItem('bv_pins',JSON.stringify(pins));}catch(e){}};
 const chipOf=id=>{const b=document.getElementById(id);return b&&b.parentNode;};
 const layout=()=>{document.querySelectorAll('.rg').forEach(g=>{if(!g.querySelector)return;const x=g.querySelector('.rgx');if(!x)return;
   const mine=ORDER.map(id=>({id,c:chipOf(id)})).filter(o=>o.c&&(o.c.parentNode===g||o.c.parentNode===x));
   const link=x.querySelector('[data-nopin]');
   for(const o of mine){const on=pins.includes(o.id);o.c.classList.toggle('pin',on);if(on)g.insertBefore(o.c,x);else x.insertBefore(o.c,link||null);}
   const h=g.querySelector('.rgh');if(h)h.classList.toggle('noext',!x.querySelector('.chip'));});};
 const bar=document.getElementById('statsBar'),btn=document.getElementById('rgEdit');
 const setEdit=on=>{if(!bar||!bar.classList)return;bar.classList.toggle('edit',on);if(btn)btn.setAttribute('aria-pressed',String(on));const hh=document.getElementById('rgHint');if(hh)hh.hidden=!on;document.querySelectorAll('.rg.open').forEach(g=>g.classList.remove('open'));};
 if(btn&&btn.addEventListener)btn.addEventListener('click',ev=>{ev.stopPropagation();setEdit(!(bar&&bar.classList.contains('edit')));});
 document.addEventListener&&document.addEventListener('click',ev=>{
   if(!bar||!bar.classList||!bar.classList.contains('edit'))return;const c=ev.target&&ev.target.closest&&ev.target.closest('.rg .chip');if(!c||c.hasAttribute('data-nopin'))return;
   const id=ORDER.find(i=>chipOf(i)===c);if(!id)return;ev.preventDefault();ev.stopPropagation();
   pins=pins.includes(id)?pins.filter(x=>x!==id):pins.concat(id);save();layout();},true);
 layout();}
// v149: pannelli spostabili: si trascinano dal titolo (doppio clic = posizione originale); la posizione si ricorda
{const KEY='bv_panelpos';let pos={};try{pos=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){}
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(pos));}catch(e){}};
 const clamp=(el,x,y)=>{const r=el.getBoundingClientRect(),W=window.innerWidth||1000,H=window.innerHeight||700;return [Math.max(4,Math.min(W-Math.min(r.width,W)-4,x)),Math.max(4,Math.min(H-40,y))];};
 const place=(el,x,y)=>{[x,y]=clamp(el,x,y);const z=(typeof uiZoom==='function'&&uiZoom(el))||1;el.classList.add('moved');el.style.left=(x/z)+'px';el.style.top=(y/z)+'px';};
 const reset=el=>{el.classList.remove('moved');el.style.left='';el.style.top='';};
 for(const [pid,hsel] of [['lvl','h2'],['layers','h3'],['sel','h3'],['popBox','h2']]){const el=document.getElementById(pid);const h=el&&el.querySelector&&el.querySelector(hsel);if(!h||!h.addEventListener)continue;
   h.classList.add('dragH');h.title=(h.title?h.title+' · ':'')+'Trascina per spostare; doppio clic per rimettere a posto';
   h.addEventListener('pointerdown',ev=>{if(ev.button>0||(ev.target&&ev.target.closest&&ev.target.closest('button')))return;const r=el.getBoundingClientRect(),ox=ev.clientX-r.left,oy=ev.clientY-r.top;let moved=false;
     const mm=e=>{moved=true;place(el,e.clientX-ox,e.clientY-oy);};
     const up=()=>{removeEventListener('pointermove',mm);removeEventListener('pointerup',up);if(moved){const r2=el.getBoundingClientRect();pos[pid]=[Math.round(r2.left),Math.round(r2.top)];save();}};
     addEventListener('pointermove',mm);addEventListener('pointerup',up);ev.preventDefault();});
   h.addEventListener('dblclick',()=>{reset(el);delete pos[pid];save();});
   if(pos[pid]&&el.classList)place(el,pos[pid][0],pos[pid][1]);
   el.__restore=()=>{if(pos[pid])place(el,pos[pid][0],pos[pid][1]);};}
 addEventListener('resize',()=>{for(const pid in pos){const el=document.getElementById(pid);if(el&&el.classList&&el.classList.contains('moved'))place(el,pos[pid][0],pos[pid][1]);}});}
function toolIcon(t,cat){const g=ICG[ICMAP[t.id]]||ICG.house;const col=t.col!==undefined?'#'+t.col.toString(16).padStart(6,'0'):ICTINT[cat]||ICTINT.shop;
  return `<svg class="ic" viewBox="0 0 32 32" aria-hidden="true" style="--ic:${col}">${g}</svg>`;}
const catBtns={};
let curCat='tools';
let curSub='';   // v112: sottocategoria scelta dentro la categoria corrente ('' = tutte)
function setCat(c){if(c!==curCat)curSub='';curCat=c;for(const k in toolBtns)toolBtns[k].style.display=CATOF[k]===c&&Sim.owns(k)&&(!curSub||SUBOF[k]===curSub)?'':'none';for(const k in catBtns)catBtns[k].classList.toggle('on',k===c);renderSubs();}
function renderSubs(){const box=$('subs'),cat=CATS.find(x=>x.id===curCat);box.innerHTML='';if(!cat||!cat.subs){box.hidden=true;return;}box.hidden=false;
  for(const n of ['',...cat.subs.map(x=>x[0])]){const b=document.createElement('button');b.type='button';b.className='btn sm'+(n===curSub?' on':'');b.textContent=n||'Tutte';b.addEventListener('click',()=>{curSub=n;setCat(curCat);});box.appendChild(b);}}
for(const c of CATS){const b=document.createElement('button');b.className='btn sm';b.type='button';b.textContent=c.label;b.addEventListener('click',()=>setCat(c.id));$('catBtns').appendChild(b);catBtns[c.id]=b;}
let tool='select';const toolBtns={};let drag=null,hover=null,pend=false;
// v201: opzioni del gioco: dimensione dei pannelli (non la barra in alto) e grafica leggera
const UI_V={normal:1,compact:.78,min:.62};
let uiMode='auto';try{uiMode=localStorage.getItem('bv_ui')||'auto';}catch(e){}
if(!UI_V[uiMode])uiMode='auto';
function uiVal(){if(uiMode!=='auto')return UI_V[uiMode];const w=window.innerWidth||1000,hh=window.innerHeight||700,sh=Math.min(w,hh);
  if(COARSE)return sh<520?UI_V.compact:.85;return w<640?.85:1;}
function uiZoom(el){const bs=document.body&&document.body.style;const z=bs&&bs.getPropertyValue?parseFloat(bs.getPropertyValue('--ui')):1;return (el&&el.id&&z>0)?z:1;}
function applyUi(){
  const bs=document.body&&document.body.style;if(bs&&bs.setProperty)bs.setProperty('--ui',String(uiVal()));
  for(const b of (document.querySelectorAll?document.querySelectorAll('#optUi [data-ui]'):[]))if(b.getAttribute)b.setAttribute('aria-pressed',String(b.getAttribute('data-ui')===uiMode));
  const nt=$('optUiNote');if(nt)nt.textContent='Ora: '+Math.round(uiVal()*100)+'% della grandezza normale'+(uiMode==='auto'?' (scelta in base allo schermo)':'')+'.';
  for(const id of ['lvl','layers','sel']){const el=document.getElementById(id);if(el&&el.__restore)el.__restore();}
}
function applyLite(){
  const b=$('optLite');if(b){b.textContent='Grafica leggera: '+(LITE?'sì':'no');b.setAttribute('aria-pressed',String(LITE));}
  PR=LITE?1:Math.min(window.devicePixelRatio||1,COARSE?1.5:2);renderer.setPixelRatio(PR);if(typeof resize==='function')resize();
  SH_EVERY=LITE?6:3;
  try{const m=LITE?512:COARSE?1024:2048;if(sun.shadow.mapSize.x!==m){sun.shadow.mapSize.set(m,m);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}renderer.shadowMap.needsUpdate=true;}catch(e){}
}
function openOpts(v){
  $('opts').hidden=!v;if(!v)return;applyUi();
  const t=+(localStorage.getItem('bv_crash')||0),s=localStorage.getItem('bv_crashT');
  $('optCrash').textContent=t?`Il browser ha ricaricato la pagina da solo ${t} volt${t===1?'a':'e'}${s?' (l\'ultima dopo circa '+s+' secondi di gioco)':''}. Di solito succede quando finisce la memoria: la grafica leggera aiuta.`:'';
}
$('optBtn').addEventListener('click',()=>openOpts($('opts').hidden));
$('optClose').addEventListener('click',()=>openOpts(false));
$('opts').addEventListener('click',ev=>{if(ev.target===$('opts'))openOpts(false);const b=ev.target.closest&&ev.target.closest('[data-ui]');if(b){uiMode=b.getAttribute('data-ui');try{localStorage.setItem('bv_ui',uiMode);}catch(e){}applyUi();}});
$('optLite').addEventListener('click',()=>{LITE=!LITE;try{localStorage.setItem('bv_lite',LITE?'1':'0');}catch(e){}applyLite();toast(LITE?'Grafica leggera attiva. Ricarica la pagina per rimpicciolire anche il terreno.':'Grafica normale: ricarica la pagina per rimettere il terreno nitido.');});
addEventListener('resize',()=>{if(uiMode==='auto')applyUi();});
applyUi();
// v173: i materiali di cantiere si riconoscono dal disegno (non solo dal colore): legno = tronco, pietra = massi, assi = tavole, mattoni = muro, calce = sacco
const MATGL={wood:['log','Legno'],stone:['rocks','Pietra'],planks:['pl','Assi'],bricks:['bricks','Mattoni'],lime:['sk','Calce']};
const MATSVG={pl:'<rect class="a" x="3" y="6" width="26" height="5"/><rect class="a" x="3" y="13" width="26" height="5"/><rect class="a" x="3" y="20" width="26" height="5"/>',sk:'<path class="a" d="M11 6h10l-2 4c6 3 8 9 7 15H6c-1-6 1-12 7-15Z"/><path class="s" d="M11 10h10"/>'};
const matChip=(k,n)=>{const [g,nm]=MATGL[k];return `<span title="${n} ${nm.toLowerCase()}" aria-label="${n} ${nm.toLowerCase()}"><svg class="mi m-${k}" viewBox="0 0 32 32" aria-hidden="true">${MATSVG[g]||ICG[g]}</svg>${n}</span>`;};
const costHTML=c=>Sim.MATS.filter(k=>c[k]&&MATGL[k]).map(k=>matChip(k,c[k])).join('');
// v172.6: il menu mostra il costo VERO (Sim.costOf), non quello base: senza Magazzino le assi si pagano in legno, quindi il primo Magazzino costa 20 legni e 4 pietre, non 4 assi
// (prima il menu faceva credere in un ciclo: assi per il Magazzino, ma le assi vogliono un Magazzino). Si aggiorna in partita da updateHUD.
const costEls={},costShown={};
function updCosts(){for(const k in costEls){const el=costEls[k];if(!el||!BT[k])continue;const h=costHTML(Sim.costOf(k));if(costShown[k]!==h){costShown[k]=h;el.innerHTML=h;}}}
for(const t of TOOLS){
  const b=document.createElement('button');b.className='btn';b.type='button';
  b.title=t.label;b.innerHTML=toolIcon(t,CATOF[t.id])+`<span class="tx"><span class="nm">${t.label}${t.key?`<kbd>${t.key.toUpperCase()}</kbd>`:''}</span><span class="cs">${BT[t.id]?costHTML(BT[t.id].cost):t.id==='road'?costHTML({stone:Sim.ROAD_STONE})+'<span>/cella</span>':''}</span></span>`;
  b.addEventListener('click',()=>setTool(t.id));$('tools').appendChild(b);toolBtns[t.id]=b;
  costEls[t.id]=BT[t.id]&&b.querySelector?b.querySelector('.cs'):null;
}
function setTool(id){if(!Sim.owns(id)){toast('Questo progetto non è ancora tuo: compralo tra i Progetti del Re (🏛️).',true);return;}pend=false;hover=null;$('pbar').hidden=true;if(CATOF[id]&&CATOF[id]!==curCat)setCat(CATOF[id]);tool=id;ghost.visible=false;arrow.visible=false;$('rotBtn').style.display=(BT[id]&&!NOGATE[id])?'':'none';for(const k in toolBtns)toolBtns[k].classList.toggle('on',k===id);$('hint').textContent=(TOOL[id].hint||'')+((BT[id]&&!NOGATE[id])?' R = ruota: la freccia gialla è l\'ingresso.':'');if(id!=='select')select(null);ovLegend();groundDirty=true;if(document.body.classList.contains('touch')&&id!=='select')toast(TOOL[id].hint+(BT[id]?' Tocca o trascina sulla mappa, poi conferma con ✓.':''));}
setCat('tools');setTool('select');
let toastT=0;
function toast(msg,bad){const t=$('toast');t.textContent=msg;t.classList.toggle('bad',!!bad);t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),5600);}

// ---------- selezione ----------
let sel=null,zoneEdit=null,selCacheList=null;const hsOpen={};
const zoneRing=new THREE.Mesh(new THREE.RingGeometry(.975,1,72),new THREE.MeshBasicMaterial({color:0xff9a3c,side:THREE.DoubleSide,transparent:true,opacity:.9}));
zoneRing.rotation.x=-Math.PI/2;zoneRing.position.y=.14;zoneRing.visible=false;scene.add(zoneRing);
const zoneDot=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,1.2,10),new THREE.MeshBasicMaterial({color:0xff9a3c}));zoneDot.visible=false;scene.add(zoneDot);
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function select(id){sel=id;zoneEdit=null;selCacheList=null;const b=id&&Sim.buildings().get(id);
  if(!b){zoneRing.visible=false;zoneDot.visible=false;$('sel').hidden=true;ring.visible=false;return;}
  $('sel').hidden=false;ring.visible=true;const [cx,cz]=footCenter(b);ring.position.set(cx,.12,cz);const r=Math.max(b.w,b.h)*CS*.78;ring.scale.set(r,r,1);
  refreshSel();}
// v202: cosa manca al completamento di un cantiere (edificio in costruzione o lavoro su una casa): materiali consegnati/serve, in viaggio, % lavori e operai
function siteHtml(b){
  const sc=b.cost||Sim.costOf(b.type),ks=Sim.MATS.filter(k=>sc[k]);
  let need=0,got=0;const miss=[];
  const rows=ks.map(k=>{const n=sc[k],g=Math.min(b.got[k]|0,n),fl=Math.min((b.fly&&b.fly[k])|0,Math.max(0,n-g)),m=n-g;need+=n;got+=g;if(m)miss.push(`${m} ${MATGL[k][1].toLowerCase()}`);
    const ic=`<svg class="mi m-${k}" viewBox="0 0 32 32" aria-hidden="true">${MATSVG[MATGL[k][0]]||ICG[MATGL[k][0]]}</svg>`;
    return `<div class="sRow${m?' no':' ok'}">${ic}<span class="sN">${MATGL[k][1]}</span><span class="sQ">${g}/${n}${m?'':' ✓'}</span><span class="sB"><i style="width:${Math.round(g/n*100)}%"></i></span>${m?`<small>mancano ${m}${fl?` · ${fl} in viaggio`:''}</small>`:''}</div>`;}).join('');
  const nb=Sim.villagers().filter(v=>v.state==='build'&&v.target===b.id).length,pm=need?Math.round(got/need*100):100,pw=Math.round((b.prog||0)*100);
  return `<div class="sBars"><div>Materiali <b>${pm}%</b><span class="sB"><i style="width:${pm}%"></i></span></div><div>Lavori <b>${pw}%</b><span class="sB w"><i style="width:${pw}%"></i></span></div></div>${rows}`
    +(miss.length?`<div class="sMiss"><b>Mancano:</b> ${miss.join(', ')}</div>`:'<div class="sMiss ok">Materiali completi: restano solo i lavori.</div>')
    +(miss.length&&pw>=pm?'<div class="sNote">I lavori si fermano finché non arrivano altri materiali.</div>':'')
    +`<div class="sNote">Operai al lavoro: ${nb}${nb?'':' (servono operai)'}</div>`;
}
function refreshSel(){
  const b=sel&&Sim.buildings().get(sel);if(!b)return;const t=BT[b.type];
  let name=t.name,info='',list='';
  const VM=id=>Sim.villagers().find(v=>v.id===id);
  const stt=Sim.stats();
  if(b.state==='site'){const sc=b.cost||Sim.costOf(b.type),need=Sim.MATS.reduce((a,k)=>a+(sc[k]||0),0),got=Sim.MATS.reduce((a,k)=>a+Math.min(b.got[k]|0,sc[k]||0),0);info=`${b.prog>0?'In costruzione':'Cantiere'}: lavori al ${Math.round(b.prog*100)}% · materiali al ${need?Math.round(got/need*100):100}%`+(S.ph==='work'?'':' · i lavori riprendono al mattino');list=siteHtml(b);}
  else if(b.type==='house'){
    name=Sim.LVNAME[b.level-1];let gtxt='';const cap=Sim.capOf(b),fl=b.flags,gd=b.goods,fn=Sim.fuelNeed();
    const hd=b.head&&VM(b.head);
    const gkind=specOf(b)?({fish:'pesca (reti e graticci)',hunt:'caccia (pelli e selvaggina)',berry:'bacche (cespugli e cesti)'})[specOf(b)]:b.crop==='veg'?'orto':b.crop==='eggs'?'galline':b.crop==='wood'?'legna da ardere (catasta, ceppo e alberelli)':'allevamento';
    gtxt=b.dens?'nessuno: casa di mattoni ad alta densità, cibo e legna dal magazzino':`${gkind}${b.pure?' (fisso: staccionata chiara e fiori, resta sempre così)':(b.crop==='wood'||specOf(b)?' (specializzazione fissa)':'')} · ${b.gcells.length+b.ext.length} celle (max 24) · forma ${Sim.SHAPE_NAME[b.shape]||'a lato'} · suolo ${soilTxt(Sim.soilOf(b))}${b.merged?' · due case unite: giardino unico':''}`;
    info=`Famiglia ${hd?esc(hd.fam):''} · livello ${b.level}/${Sim.MAXLV} · casa ${b.hw}×${b.hh}${b.craft?' · fabbro':''}${b.bake?' · panificio':''}${b.weave?' · tessitore':''}${b.tailor?' · sarto':''} · rendita ${Sim.money(Sim.taxOf(b.level))} a settimana`;
    const memV=b.members.map(id=>VM(id)).filter(Boolean);
    const isGuest=v=>!v.child&&hd&&v.fam!==hd.fam&&!memV.some(o=>o!==v&&o.fam===v.fam)&&b.members.length>cap;
    const nG=memV.filter(isGuest).length,nK=memV.filter(v=>v.child).length,nI=memV.filter(v=>v.ill).length,over=b.members.length-cap;
    let ovTxt='';
    if(over>0)ovTxt='<div><small>Oltre i posti ('+over+'): '+[nK?nK+(nK>1?' bambini':' bambino'):'',nI?nI+(nI>1?' malati':' malato'):'',nG?nG+(nG>1?' ospiti':' ospite')+(S.edicts&&S.edicts.hosting?' (editto)':''):''].filter(Boolean).join(', ')+'</small></div>';
    if((b.guestD|0)>=Sim.HOST_GRACE)ovTxt+='<div><small>Ospitare a lungo chi non è di famiglia pesa sulla felicità della casa.</small></div>';
    const rows=b.members.map(id=>{const v=VM(id);return v?`<div><span class="lk" data-v="${v.id}">${esc(v.name)}</span>${v.id===b.head?' ★':''} (${v.age|0} anni${v.schooled?', istruito':''}${isGuest(v)?', ospite':''}${(v.sepD|0)>=Sim.SEP_GRACE?', lontano dalla famiglia':''}${v.ill?', malato':''}): ${esc(Sim.roleText(v))}</div>`:'';}).join('');
    const need=b.level>=Sim.MAXLV?'':('Per migliorare: '+Math.min(3,b.level)+(b.level>1?' tipi':' tipo')+' di cibo, acqua, legna'+(b.level>=2?', chiesa':'')+(b.level>=3?', scuola vicina':'')+(b.level>=4?', zona di qualità ottima (attrattiva 3 o più)':'')+(()=>{const u=Sim.UPC[b.level+1];return u?`, materiali (legno ${u.wood}${u.stone?`, pietra ${u.stone}`:''}${u.planks?`, assi ${u.planks}`:''})`:'';})()+` (${Math.min(25,b.up)}/25)`);
    const shopTxt=b.craft?'Fabbro: lavora il ferro del magazzino e consuma legna.':b.bake?'Panettiere: cuoce il pane con farina e legna.':b.weave?'Tessitore: trasforma la lana in tessuto.':b.tailor?'Sarto: cuce abiti con il tessuto.':(b.pure?'Giardino fisso: non diventerà mai una bottega.':(b.crop==='wood'||b.level<3?(b.crop==='wood'?(specOf(b)?'Giardino di specializzazione: non diventa una bottega.':'Giardino della legna: non diventa una bottega.'):'Da livello 3 il giardino può diventare bottega: fabbro (serve una miniera) o tessitore (serve un ovile); da livello 4 sarto o panettiere (serve un mulino).'):'Può ancora diventare bottega salendo di livello o quando ci sono miniera, ovile o mulino.'));
    const wk=b.work?`<div><b>Lavori in corso</b>: ${b.work.kind==='merge'?'nuova ala per unire due case':b.work.kind==='fix'?'riparazione della casa in rovina':b.work.kind==='up'?'ampliamento della casa':b.work.kind==='garden'?'nuovo giardino':'ampliamento del giardino'}</div>`+siteHtml(b):(b.gfull===false?'<div>Orto piccolo: dal livello 2 potrà farsi un giardino recintato (serve legna e un costruttore).</div>':'');
        {const det=(k,t,body)=>`<details class="hs" data-hs="${k}"${hsOpen[k]?' open':''}><summary>${t}</summary>${body}</details>`;
        const stocks=[['ortaggi',gd.veg],['uova',gd.eggs],['grano',gd.grain],['pesce',gd.fish],['carne',gd.meat],['selvaggina',gd.game|0],['bacche',gd.berries|0],['pane',gd.bread],['farina',gd.flour],['ferro',gd.iron],['attrezzi',gd.tools],['lana',gd.wool],['tessuto',gd.cloth],['abiti',gd.clothes]].filter(a=>a[1]>0).map(a=>`${a[0]} ${a[1]}`).join(' · ');
        const RQ=[['Cibo',fl.foodUp],['Acqua',fl.water],['Legna',fl.fuel]];if(b.level>=2)RQ.push(['Chiesa',fl.church]);if(b.level>=3)RQ.push(['Scuola',fl.school]);if(b.level>=4)RQ.push(['Zona',fl.quality]);RQ.push(['Abitante di rango',fl.lv]);const RQmiss=RQ.filter(r=>!r[1]).map(r=>r[0]);
        list=wk+`<div><b>Giardino</b>: ${gtxt}</div>`
        +det('ab',`Abitanti (${b.members.length}/${cap})${b.members.length>cap?' · sovraffollata (+'+(b.members.length-cap)+')':''}`,rows+ovTxt)
        +`<div>Legna da ardere: ${gd.firewood}/${fn} ${gd.firewood>=fn?'(scorta sufficiente)':'(scorta scarsa)'}</div>`
        +det('up',b.level>=Sim.MAXLV?'Livello massimo':`Per salire di livello · requisiti ${RQ.length-RQmiss.length}/${RQ.length}`,needsHtml(b)+(()=>{const miss=RQmiss;return `<div>Requisiti soddisfatti: ${RQ.length-miss.length}/${RQ.length}`+(miss.length?` · mancano: ${miss.join(', ')}`:' · tutti!')+(fl.mat?'':' · materiali non ancora in magazzino')+`</div><div>Avanzamento: <b>${Math.min(25,b.up)}/25</b> controlli. ${miss.length||!fl.mat?'Resta fermo finché mancano dei requisiti.':'Sale a ogni controllo: a 25 la casa viene ampliata.'}</div>`;})()+`<div class="flags"><span class="${fl.foodUp?'ok':'no'}">Cibo ${b.level}+</span><span class="${fl.water?'ok':'no'}">Acqua</span><span class="${fl.church?'ok':'no'}">Chiesa</span>${b.level>=3?`<span class="${fl.school?'ok':'no'}">Scuola</span>`:''}${b.level>=4?`<span class="${fl.quality?'ok':'no'}">Zona</span>`:''}<span class="${fl.attr?'ok':'no'}">Quiete</span><span class="${fl.heat?'ok':'no'}">Caldo</span><span class="${fl.fuel?'ok':'warn'}">Legna</span><span class="${fl.lv?'ok':'no'}" title="In casa deve vivere un adulto di livello più alto (o con un lavoro meglio pagato) che spinge la famiglia a migliorare">Abitante di rango</span><span class="${fl.mat?'ok':'no'}">Materiali</span></div>`+(need?`<div>${need}</div>`:''))
        +det('sc','Scorte, tassa e dintorni',`<div>Scorte in casa: ${stocks||'nessuna'}</div><div>${shopTxt}</div>${taxHtml(b)}<div>Attività secondaria: ${b.side==='fish'?'pesca (casa vicino all\'acqua)':b.side==='hunt'?'caccia (casa vicino a un bosco tranquillo)':'nessuna'}. ${b.crop==='wood'?'Niente orto né galline: la famiglia va nel bosco a raccogliere la legna e quella in più la baratta al mercato con il cibo.':'Non produce legna: la compra al mercato.'}</div><div>Attrattiva della zona: ${Sim.attrLabel(b.attr)} (${b.attr.toFixed(1)})</div>`)
        +(S.edicts&&S.edicts.noUpgrade?'<div>Editto in vigore: le case non migliorano.</div>':'');}
  }
  else if(b.type==='stall'){const o=Sim.buildings().get(b.owner);info=b.shop?(b.open?'Banco di bottega aperto: vende per denaro ciò che la bottega produce.':'Banco di bottega chiuso.'):(b.open?'Banco aperto: si accettano baratti.':'Banco chiuso.');
    if(o&&b.shop)list=`<div>Merce di bottega: attrezzi ${o.goods.tools|0} · pane ${o.goods.bread|0} · tessuto ${o.goods.cloth|0} · abiti ${o.goods.clothes|0}</div><div>Prezzi (arg): attrezzi ${Sim.MKT_PRICE.tools} · pane ${Sim.MKT_PRICE.bread} · tessuto ${Sim.MKT_PRICE.cloth} · abiti ${Sim.MKT_PRICE.clothes}</div>`;
    else if(o)list=`<div>Merce: ortaggi ${o.goods.veg} · uova ${o.goods.eggs} · pesce ${o.goods.fish} · carne ${o.goods.meat} · selvaggina ${o.goods.game|0} · bacche ${o.goods.berries|0} · pane ${o.goods.bread} · legna ${o.goods.firewood} · attrezzi ${o.goods.tools}</div>`;}
  else if(b.type==='farm'){const w=Sim.villagers().filter(v=>v.job===b.id);const fc=b.crop||'grain',CN={grain:'grano',flax:'lino',hemp:'canapa',dye:'tintorie',vine:'vigna'},ri=Sim.retInfo(fc==='vine'?'winery':fc==='dye'?'dyehouse':'retting');const sf=b.fields.length?b.fields.reduce((a,i)=>a+Sim.soilF(fert[i]),0)/b.fields.length:1;const fi=Sim.farmInfo(b),PN={grain:'grano',flax:'lino',hemp:'canapa',dye:'tintorie',fallow:'maggese'},SW=['semina','cura dei campi','raccolto','riposo'];
    info=`Campi: ${b.fields.length} (${fi.worked} lavorati, ${fi.fallow} a maggese) · lavorano ${w.length}/${fi.crew} · ${fi.rot?'rotazione triennale':'coltura: '+CN[fc]} · suolo ${soilTxt(sf)} · ${Sim.SEASONS[S.season]}: ${SW[S.season]}`;
    list='<div class="sh">Sistema dei campi</div><div><button class="btn sm'+(fi.rot?'':' on')+'" type="button" data-rot="0">Coltura fissa</button> <button class="btn sm'+(fi.rot?' on':'')+'" type="button" data-rot="1">Rotazione triennale</button></div>'+
      (fi.rot?'<div class="sh">Piano: ogni striscia di campi passa tutte e tre le voci, una per annata (la voce «maggese» fa riposare la terra)</div>'+[0,1,2].map(n=>`<div>Voce ${n+1}: `+Sim.PLAN_OPT.map(k=>`<button class="btn sm${k===fi.plan[n]?' on':''}" type="button" data-plan="${n}:${k}">${PN[k][0].toUpperCase()+PN[k].slice(1)}</button>`).join(' ')+'</div>').join('')+`<div>Quest'annata: ${fi.crops.map(c=>PN[c]).join(' · ')} · fertilità delle strisce: ${fi.vig.join('% · ')}%</div>`
      :'<div class="sh">Coltura dei campi</div><div>'+['grain','flax','hemp','dye','vine'].map(k=>`<button class="btn sm${k===fc?' on':''}" type="button" data-crop="${k}">${CN[k][0].toUpperCase()+CN[k].slice(1)}</button>`).join(' ')+`</div><div>Fertilità delle strisce: ${fi.vig.join('% · ')}% (la stessa coltura ogni anno impoverisce la terra)</div>`)+
      (S.season===3?"<div>Inverno: i campi non producono e i contadini sono liberi per altri lavori.</div>":'<div>Raccolto di stagione: '+Math.round(fi.sf*100)+'% (primavera 80%, estate 120%, autunno 150%, inverno nulla). I contadini servono in proporzione ai campi lavorati; se la famiglia non basta lavorano a giornata i disoccupati vicini.</div>')+
      w.map((v,i)=>`<div>Contadino ${i+1}: ${esc(Sim.roleText(v))}</div>`).join('')+(fc==='grain'?"<div>Il grano raccolto va alla famiglia che l'ha fondata.</div>":(fc==='vine'?"<div>L'uva va alla cantina: la famiglia non riceve grano da questa fattoria.</div>":fc==='dye'?'<div>Le piante tintorie vanno alla tintoria: la famiglia non riceve grano da questa fattoria.</div>':`<div>Gli steli di ${CN[fc]} vanno al maceratoio: la famiglia non riceve grano da questa fattoria.</div>`)+(ri.any?'':`<div>Senza ${fc==='vine'?'una cantina':fc==='dye'?'una tintoria':'un maceratoio'} i contadini raccolgono grano.</div>`));}
  else if(b.type==='store'){
    name=b.center?'Centro cittadino':'Magazzino';
    const w=Sim.villagers().filter(v=>v.job===b.id);
    const si=b.state==='done'?Sim.storeInfo(b):null;
    info=b.center?`Addetti: ${w.length}/${b.want} · scorte: legno ${S.stock.wood}/${Sim.CENTER_CAP}, pietra ${S.stock.stone}/${Sim.CENTER_CAP}, ferro ${S.stock.iron}/${Sim.CENTER_CAP}`:`Addetti: ${w.length}/${b.want}`+(si?` · contiene ${si.tot}/${si.total}`:'');
    list=w.map((v,i)=>`<div>Addetto ${i+1}: ${esc(Sim.roleText(v))}</div>`).join('')+'<div>Portano i materiali ai cantieri e ritirano quanto prodotto da taglialegna e cave.</div>'+(b.center?'':`<div>Accetta materiali da costruzione e i prodotti di fabbro, tessitore e sarto (le botteghe dei giardini non vi consegnano). Le merci che qui sono spente non vengono accolte.</div><div>Se il centro contiene materiali, gli addetti li portano qui: legno ${S.wh.wood}, pietra ${S.wh.stone}, ferro ${S.wh.iron}.</div>`)+(b.center?`<div>Il centro cresce con il numero di case. Si può demolire solo quando è vuoto.</div>`:'');
  }
  else if(b.type==='mason'){
    const w=Sim.villagers().filter(v=>v.job===b.id);
    info=`Muratori: ${w.length}/${b.want} · assi nel magazzino: ${S.stock.planks}`;
    list=w.map((v,i)=>`<div>Muratore ${i+1}: ${esc(Sim.roleText(v))}</div>`).join('')+'<div>Portano i materiali ai cantieri e costruiscono il 60% più in fretta. Senza lavori aiutano le famiglie e portano i materiali ai magazzini.</div>'+(w.length===0?`<div>Nessun muratore: servono abitanti liberi.</div>`:'');
  }
  else if(b.type==='mercery'){
    const w=Sim.villagers().filter(v=>v.job===b.id),GLM={tools:'attrezzi',bread:'pane',cloth:'tessuto',clothes:'abiti'};
    info=`Addetti: ${w.length}/${b.want} · scaffali: `+Object.keys(GLM).map(k=>`${GLM[k]} ${b.shelf[k]}/${Sim.SHELFCAP}`).join(', ')+` · denari ${S.coins}`;
    list=w.map((v,i)=>`<div>Merciaio ${i+1}: ${esc(Sim.roleText(v))}</div>`).join('')+'<div>Fucina, forno, telaio e sartoria portano qui i loro prodotti; le famiglie entro 135 celle mandano qualcuno a ritirare ciò che manca. Il sarto prende qui il tessuto.</div>'+(w.length===0?'<div>Nessun merciaio: la merceria è chiusa e le botteghe consegnano direttamente alle case. Servono abitanti liberi.</div>':'')+`<div>Commercio: con un merciaio le carovane delle città di cui hai aperto la rotta vengono qui a comprare e vendere a denari (rotte aperte ${S.routes.filter(r=>r.open).length}/4). <span class="lk" data-trade="1">Apri il registro delle rotte</span></div>`;
  }
  else if(Sim.WS[b.type]){
    const w=Sim.villagers().filter(v=>v.job===b.id),g=Sim.PROD[b.type],spec=Sim.WS[b.type];
    const GL={tools:'attrezzi',bread:'pane',cloth:'tessuto',clothes:'abiti',fish:'pesce',meat:'carne',game:'selvaggina',rope:'corde'};
    const DESC={
      carpenter:`Trasforma il legno che gli porta l'addetto del Magazzino in assi (2 per legno ogni ${spec.t} s per falegname) e le tiene nel proprio deposito finché non le ritira chi lavora in Magazzino. Nel Magazzino della città: legno ${S.stock.wood} · assi ${S.stock.planks}/${Sim.PLANK_CAP} (la bottega produce finché il totale è sotto il livello). Le assi servono ai cantieri di scuola, ospizio, chiesa, mulino, locanda e botteghe.`,
      smithy:`Un fabbro trasforma 1 ferro in 3 attrezzi ogni ${spec.t} s e li porta alle case (con gli attrezzi il giardino rende il 10% in più). Ferro nel magazzino: ${S.stock.iron}. Se c'è una caserma che ha bisogno di armi e la priorità è «Armi grezze», il fabbro forgia prima quelle (1 barra o 2 ferri per un'arma): sono più scadenti di quelle dell'armaiolo (bonus da armato dimezzato, il ${Math.round(Sim.CRUDE_BREAK*100)}% si spezza a ogni battaglia contro il ${Math.round(Sim.FINE_BREAK*100)}%). Armi nel magazzino ${S.stock.weapons|0}, di cui grezze ${Math.min(S.wcrude|0,S.stock.weapons|0)}.`,
      bakery:`Un panettiere trasforma 1 farina in 3 pagnotte ogni ${spec.t} s e le porta alle famiglie. Farina nei mulini: ${S.stock.flour}.`,
      hammer:`Il maglio ad acqua muove i magli della fucina vicina: ${Sim.buildings&&[...Sim.buildings().values()].some(x=>x.type==='smithy'&&x.state==='done')?'il fabbro ricava il doppio di attrezzi da ogni barra o ferro':'costruisci una fucina vicina'} (serve un addetto al maglio).`,
      blastfurnace:`Un fonditore fonde 3 ferri + 2 carboni in 5 barre ogni ${spec.t} s. Ferro ${S.stock.iron|0} · carbone ${S.stock.charcoal|0} · barre ${S.stock.bars|0}.`,
      spinnery:`Un filatore trasforma 1 lana degli ovili vicini in 1 filo ogni ${spec.t} s. Filo pronto ${b.out&&b.out.yarn|0}. Il tessitore dal filo ricava 3 pezze invece di 2.`,
      weaver:`Un tessitore trasforma 1 lana in 2 pezze di tessuto ogni ${spec.t} s, o 1 fibra di lino in 3 pezze. La lana viene dagli ovili vicini, la fibra dal maceratoio. Le pezze vanno ai sarti e alle case con il telaio.`,
      retting:`Un maceratore trasforma 1 stelo di lino o canapa in 1 fibra ogni ${spec.t} s. Steli in attesa: lino ${(b.inp||{}).flax|0}, canapa ${(b.inp||{}).hemp|0} (max ${Sim.RET_CAP}) · fibra pronta: lino ${b.out.flaxf|0}, canapa ${b.out.hempf|0}. Il lino va ai telai, la canapa ai cordai. Gli steli li portano i contadini delle fattorie che coltivano lino o canapa.`,
      claypit:`Un argillaio scava 3 argille ogni ${spec.t} s. Argilla nel magazzino: ${S.stock.clay|0}/${Sim.CLAY_CAP}. Serve alla fornace.`,
      brickworks:`Un fornaciaio cuoce 2 argille e 1 carbone (o 3 legni se il legno è almeno 30) in 3 mattoni ogni ${spec.t} s. Argilla ${S.stock.clay|0} · mattoni ${S.stock.bricks|0}/${Sim.BRICK_CAP}. I mattoni sono materiale di cantiere di fucina, fonderia, forno e caserma.`,
      limekiln:`Un calcinaio cuoce 3 pietre e 1 carbone (o 3 legni) in 2 calce ogni ${spec.t} s, quando la pietra è almeno 25 o un cantiere chiede calce. Calce ${S.stock.lime|0}/${Sim.LIME_CAP}. La calce è materiale di cantiere di fonderia, mulino, chiesa e caserma.`,
      charcoal:`Un carbonaio trasforma 3 legni del magazzino in 2 carboni ogni ${spec.t} s. Legno ${S.stock.wood} · carbone ${S.stock.charcoal|0}/${Sim.CHAR_CAP}. Con meno di 30 legni lavora solo se una fonderia ha bisogno di carbone, così i cantieri non restano senza legno.`,
      smelter:`Un fonditore fonde 2 ferro e 1 carbone in 2 barre ogni ${spec.t} s. Ferro ${S.stock.iron} · carbone ${S.stock.charcoal|0} · barre ${S.stock.bars|0}/${Sim.BAR_CAP}. Il fabbro usa le barre per fare 5 attrezzi ciascuna; senza barre torna al ferro grezzo (3 attrezzi).`,
      saltworks:`Un salinaro ricava 3 sali ogni ${spec.t} s dalle vasche. Sale nei magazzini: ${S.stock.salt|0}/${Sim.SALT_CAP}. Serve a macellaio, affumicatoio e caseificio; senza salina lo si compra in città.`,
      butcher:`Un macellaio fa 4 conserve con 2 carni e 1 sale ogni ${spec.t} s, ma solo con almeno ${Sim.MEAT_KEEP+2} tra carni e selvaggina nei Granai (la riserva fresca resta alle case). Carne ${S.stock.meat|0} · selvaggina ${S.stock.game|0} · sale ${S.stock.salt|0} · conserve ${S.stock.cured|0}/${Sim.CURED_CAP}.`,
      smokehouse:`Un affumicatore fa 4 conserve con 2 pesci, 1 sale e 1 legno ogni ${spec.t} s, con almeno ${Sim.FISH_KEEP+2} pesci nei Granai e 20 legni. Pesce ${S.stock.fish|0} · sale ${S.stock.salt|0} · conserve ${S.stock.cured|0}/${Sim.CURED_CAP}.`,
      dairy:`Un casaro fa 2 formaggi con 2 latte e 1 sale ogni ${spec.t} s. Il latte lo danno gli ovili vicini (entro ${Sim.BAND} celle). Sale ${S.stock.salt|0} · formaggi ${S.stock.cheese|0}/${Sim.CHEESE_CAP}.`,
      stable:`Un maniscalco alleva 1 cavallo con 3 grano, 1 barra e 1 cuoio ogni ${spec.t} s. Cavalli ${S.stock.horses|0}/${Sim.HORSE_CAP} (mangiano ${Sim.HORSE_FEED} grano al giorno ciascuno) · carri ${S.stock.carts|0}. Con un cavallo e un carro i trasporti portano 3 pezzi; difesa +${(Sim.HORSE_DEF*100).toFixed(0)}% per cavallo.`,
      glassworks:`Un vetraio fonde 2 pietra + 1 potassa + 1 carbone (o 3 legni) in 2 vetri ogni ${spec.t} s. Vetri ${S.stock.glass|0}/${Sim.GLASS_CAP} · potassa ${S.stock.potash|0}. Case con vetrate: ${[...Sim.buildings().values()].filter(x=>x.glazed).length}.`,
      potter:`Un vasaio cuoce 3 stoviglie con 2 argilla e 1 carbone (o 3 legni) ogni ${spec.t} s. Argilla ${S.stock.clay|0} · stoviglie ${S.stock.pots|0}/${Sim.POT_CAP}. Copertura del paese: ${Math.round(Sim.potCover()*100)}% (benessere fino a +${Sim.POT_JOY}).`,
      fullery:`Un follatore trasforma 1 tessuto + 1 argilla in 1 panno follato ogni ${spec.t} s (il sarto ne ricava 3 abiti invece di 2). Panni pronti ${b.out&&b.out.fulled|0} · argilla ${S.stock.clay|0}.`,
      distillery:`Un distillatore ricava 2 acquaviti da 3 vino e 1 carbone (o 3 legni) ogni ${spec.t} s; lascia sempre ${Sim.SPIRIT_KEEP} vini di riserva. Vino ${S.stock.wine|0} · acquavite ${S.stock.spirits|0}/${Sim.SPIRIT_CAP}. Col cerusico cura le ferite il 50% più in fretta; i mercanti la pagano bene.`,
      cheesecave:`Lo stagionatore fa maturare 3 formaggi con 1 sale in 3 formaggi stagionati ogni ${spec.t} s (lascia sempre ${Sim.CHEESE_KEEP} formaggi freschi). Formaggi ${S.stock.cheese|0} · sale ${S.stock.salt|0} · stagionati ${S.stock.aged|0}/${Sim.AGED_CAP}. Sazia di più e i mercanti lo pagano bene.`,
      creamery:`Un burraio zangola 2 latte e 1 sale in 2 burro ogni ${spec.t} s. Il latte lo danno gli ovili vicini (entro ${Sim.BAND} celle), in comune con il casaro. Sale ${S.stock.salt|0} · burro ${S.stock.butter|0}/${Sim.BUTTER_CAP}.`,
      jamhouse:`Un confettiere cuoce 3 conserve da 2 frutta e 1 miele ogni ${spec.t} s. Frutta ${S.stock.fruit|0} · miele ${S.stock.honey|0} · conserve ${S.stock.preserves|0}/${Sim.PRES_CAP}. Non marciscono: nutrono tutto l'anno e i mercanti le pagano bene.`,
      orchard:`Un frutticoltore raccoglie frutta: ${S.season===3?'d\'inverno non matura nulla':(S.season===1||S.season===2)?'ora 3 per ciclo (estate e autunno)':'ora 1 per ciclo (fioritura)'} ogni ${spec.t} s. Frutta ${S.stock.fruit|0}/${Sim.FRUIT_CAP}; marcisce il ${Math.round(Sim.FRUIT_ROT*100)}% al giorno.`,
      basketmaker:`Un cestaio intreccia 3 ceste da 2 legni ogni ${spec.t} s. Legno ${S.stock.wood|0} · ceste ${S.stock.baskets|0}/${Sim.BASKET_CAP}. Copertura: ${Math.round(Sim.basketCover()*100)}% (da metà in su: +1 pezzo a viaggio senza carro; frutta −${Math.round((1-Sim.BASKET_ROT)*100)}% marcio).`,
      saddlery:`Un sellaio cuce 1 sella da 2 cuoio + 1 asse ogni ${spec.t} s. Cuoio ${S.stock.leather|0} · selle ${S.stock.saddles|0}/${Sim.SADDLE_CAP}. Cavalli sellati: ${Math.min(S.stock.saddles|0,S.stock.horses|0)}/${S.stock.horses|0} (+${Math.round(Sim.SADDLE_DEF*100)}% di difesa ciascuno).`,
      furrier:`Un pellicciaio concia 1 pelliccia da 2 pelli + 1 sale ogni ${spec.t} s. Pelli ${S.stock.hides|0} · pellicce ${S.stock.furs|0}/${Sim.FUR_CAP}. Copertura: ${Math.round(Sim.furCover()*100)}% (con tutti coperti: −${Math.round(Sim.FUR_COLD*100)}% di malattie da freddo; d'inverno si consumano).`,
      illuminator:`Un miniatore orna 1 codice da 2 pergamene + 1 cera + 1 allume ogni ${spec.t} s. Pergamene ${S.stock.parchment|0} · cera ${S.stock.wax|0} · allume ${S.stock.alum|0} · codici ${S.stock.codices|0}/${Sim.CODEX_CAP} (ognuno: +${Math.round(Sim.CODEX_FAVOR*100)}% Favori, +${Math.round(Sim.CODEX_EDU*100)}% velocità della scuola).`,
      clockmaker:`Un orologiaio costruisce l'orologio della torre da 8 barre + 2 carboni (serve una campana già fusa, non si consuma) in ${spec.t} s. Barre ${S.stock.bars|0} · campane ${S.stock.bells|0} · orologio ${S.stock.clock?'costruito':'non ancora'} (con l'orologio: lavoro +${Math.round(Sim.CLOCK_WORK*100)}%).`,
      nailery:`Un chiodaio forgia 6 chiodi da 1 barra e 1 carbone ogni ${spec.t} s. Barre ${S.stock.bars|0} · chiodi ${S.stock.nails|0}/${Sim.NAIL_CAP}. Copertura: ${Math.round(Sim.nailCover()*100)}% (piena: edifici −${Math.round(Sim.NAIL_REP*100)}% di logorio).`,
      tapestry:`Un arazziere tesse 1 arazzo da 4 tessuti + 1 corda ogni ${spec.t} s. Tessuto ${S.stock.cloth|0} · corde ${S.stock.rope|0} · arazzi ${S.stock.tapestries|0}/${Sim.TAP_CAP}. Copertura: ${Math.round(Sim.tapCover()*100)}% (piena: +${Sim.TAP_JOY} Contentezza nelle case di livello 3+).`,
      stainedglass:`Un vetrario assembla 1 vetrata istoriata da 3 vetri + 1 carbone ogni ${spec.t} s. Vetri ${S.stock.glass|0} · carbone ${S.stock.charcoal|0} · vetrate ${S.stock.stained|0}/${Sim.STAIN_CAP} (ognuna: +${Math.round(Sim.STAIN_FAVOR*100)}% Favori; con tutte: +${Sim.STAIN_JOY} Contentezza in chiesa).`,
      stonecarver:`Uno scalpellino scolpisce 1 scultura da 3 pietre + 1 attrezzo ogni ${spec.t} s. Pietra ${S.stock.stone|0} · attrezzi ${S.stock.tools|0} · sculture ${S.stock.carvings|0}/${Sim.CARVE_CAP}. Ogni ${Sim.CARVE_PER} sculture i mercanti in visita trattano un pezzo in più per merce (ora +${Math.floor(Math.min(S.stock.carvings|0,Sim.CARVE_CAP)/Sim.CARVE_PER)}).`,
      pastry:`Un pasticcere cuoce 3 dolci da 2 farine + 1 miele ogni ${spec.t} s. Farina ${S.stock.flour|0} · miele ${S.stock.honey|0} · dolci ${S.stock.sweets|0}/${Sim.SWEET_CAP}. Copertura: ${Math.round(Sim.sweetCover()*100)}% (piena: +${Sim.SWEET_JOY} Contentezza; saziano ${Sim.SWEET_FOOD} invece di 15).`,
      netmaker:`Un reteiaio annoda 2 reti da pesca da 2 corde ogni ${spec.t} s. Corde ${S.stock.rope|0} · reti ${S.stock.nets|0}/${Sim.NET_CAP}. Copertura dei pescatori: ${Math.round(Sim.netCover()*100)}% (piena: +${Math.round(Sim.NET_FISH*100)}% di pesce).`,
      icehouse:`Un ghiacciaiolo taglia 3 blocchi di ghiaccio ogni ${spec.t} s, ma solo quando il lago gela. Ghiaccio ${S.stock.ice|0}/${Sim.ICE_CAP}. Copertura: ${Math.round(Sim.iceCover()*100)}% (piena: frutta −${Math.round(Sim.ICE_ROT*100)}% di marcio; d'estate +${Sim.ICE_JOY} Contentezza). D'estate si scioglie.`,
      noria:`La noria irriga i campi entro ${Sim.NORIA_R} celle: ogni raccolto rende +${Math.round(Sim.NORIA_YIELD*100)}% di grano (a frazioni). Serve una persona che la tenga in ordine; col gelo si ferma. Stato: ${b.workers.length?'in funzione':'senza addetto'}.`,
      weir:`La chiusa porta l'acqua in un canale: mulino, segheria, follone e cartiera entro ${Sim.WEIR_R} celle lavorano il ${Math.round(Sim.WEIR_SPEED*100)}% più in fretta. Serve un guardachiuse; col gelo si ferma. Stato: ${b.workers.length?'in funzione':'senza addetto'}.`,
      aqueduct:`Un fontaniere posa 1 tratto di condotta da 4 pietre + 2 assi + 1 barra ogni ${spec.t} s. Pietra ${S.stock.stone|0} · assi ${S.stock.planks|0} · barre ${S.stock.bars|0} · condotte ${S.stock.pipes|0}/${Sim.PIPE_CAP}. Raggio dei pozzi: ${Math.round(Sim.wellReach())} celle (con ${Sim.PIPE_FULL} condotte +${Math.round(Sim.AQ_REACH*100)}%).`,
      paver:`Un lastricatore taglia 3 lastre da 4 pietre ogni ${spec.t} s. Pietra ${S.stock.stone|0} · lastre ${S.stock.slabs|0}/${Sim.SLAB_CAP}. Copertura: ${Math.round(Sim.slabCover()*100)}% (piena: strade +${Math.round(Sim.SLAB_SPEED*100)}% di velocità e −${Math.round(Sim.SLAB_WEAR*100)}% di usura).`,
      mortarworks:`Un impastatore prepara 3 malte da 2 calce + 2 pietre ogni ${spec.t} s. Calce ${S.stock.lime|0} · pietra ${S.stock.stone|0} · malta ${S.stock.mortar|0}/${Sim.MORTAR_CAP}. Ogni cantiere con almeno ${Sim.MORTAR_MIN} pietre di costo usa ${Sim.MORTAR_PER} malte e −${Math.round(Sim.MORTAR_SAVE*100)}% di pietra.`,
      beammaker:`Un travatore squadra 1 trave maestra da 6 assi + 2 chiodi ogni ${spec.t} s. Assi ${S.stock.planks|0} · chiodi ${S.stock.nails|0} · travi ${S.stock.beams|0}/${Sim.BEAM_CAP}. Ogni miglioramento di casa ne usa 1: lavori in ${Math.round(Sim.BEAM_TIME*100)}% del tempo.`,
      palisader:`Un palificatore appuntisce 2 pali da 3 legni ogni ${spec.t} s. Legno ${S.stock.wood|0} · pali ${S.stock.stakes|0}/${Sim.STAKE_CAP}. Palizzata: ${Math.floor(Math.min(S.stock.stakes|0,Sim.STAKE_CAP)/Sim.STAKE_PER)} tratti (+${Math.round(Sim.STAKE_DEF*100)}% di difesa ciascuno).`,
      gravecarver:`Un lapicida scolpisce 1 altare da 3 pietre + 1 attrezzo ogni ${spec.t} s. Pietra ${S.stock.stone|0} · attrezzi ${S.stock.tools|0} · altari ${S.stock.altars|0}/${Sim.ALTAR_CAP} (ognuno: +${Math.round(Sim.ALTAR_FAVOR*100)}% Favori; con tutti: il bisogno di chiesa cala ${Math.round(Sim.ALTAR_HOLD*100)}% più piano).`,
      plasterer:`Un intonacatore impasta 4 sacchi d'intonaco da 1 malta + 1 calce ogni ${spec.t} s. Malta ${S.stock.mortar|0} · calce ${S.stock.lime|0} · intonaco ${S.stock.plaster|0}/${Sim.PLASTER_CAP} (a scorta piena: ${Math.round(Sim.PLASTER_FUEL*100)}% di legna da ardere in meno d'inverno).`,
      gatesmith:`Un fabbro di ferrate forgia 1 ferrata da 2 barre + 2 chiodi ogni ${spec.t} s. Barre ${S.stock.bars|0} · chiodi ${S.stock.nails|0} · ferrate ${S.stock.grilles|0}/${Sim.GRILLE_CAP} (a scorta piena: ${Math.round(Sim.GRILLE_SAVE*100)}% di bottino in meno ai predoni).`,
      bridgewright:`Il costruttore di ponti rende attraversabile il fiume entro ${Sim.BRIDGE_R} celle (non il mare), a velocità di strada. Serve un ponteggiatore al lavoro. Stato: ${b.workers.length?'ponte in uso':'senza addetto'}.`,
      bathhouse:`I bagni pubblici ${b.workers.length?'hanno il bagnino':'sono senza bagnino'}: ogni giorno bruciano ${Sim.BATH_WOOD} legni e usano 1 sapone (legno ${S.stock.wood|0} · sapone ${S.stock.soap|0}). Case entro ${Sim.BATH_R} celle: ${Math.round(Sim.BATH_RED*100)}% di malattie in meno e +${Sim.BATH_JOY} gioia dal livello 2. ${S.bathOn?'Oggi sono caldi.':'Oggi sono freddi.'}`,
      walls:`Mura e porte ferrate, senza addetti: difesa contro le razzie +${Math.round(Sim.WALL_DEF*100)}% per tratto (fino a ${Sim.WALL_MAX}). Case entro ${Sim.WALL_R} celle: +${Sim.WALL_JOY} gioia dal livello 2. Bisogno di sicurezza del livello 4.`,
      poststation:`La stazione di posta ${Sim.postOn()?'è attiva: carovane il doppio più rapide, +'+Sim.POST_VISIT+' visitatori':'non è attiva: servono un corriere, un cavallo e una sella in magazzino'} (cavalli ${S.stock.horses|0} · selle ${S.stock.saddles|0}).`,
      tilt:`Una lizza ${Sim.tiltReady()?'pronta: ogni '+Sim.TOURN_GAP+' giorni un torneo':'non pronta: servono un maestro d\'armi e in magazzino un cavallo, un\'armatura e un arazzo'} (cavalli ${S.stock.horses|0} · armature ${S.stock.armor|0} · arazzi ${S.stock.tapestries|0}). Torneo: +${Sim.TOURN_JOY} gioia per ${Sim.TOURN_DAYS} giorni, +${Sim.TOURN_FAVOR} Favore.`,
      guildhall:`La gilda dei mastri ${Sim.guildOn()?'ha lo statuto in vigore: cantieri +'+Math.round(Sim.GUILD_FAST*100)+'% più veloci, costi −'+Math.round(Sim.GUILD_SAVE*100)+'%':'non ha lo statuto: servono un capomastro, 1 scultura e 1 trave nel magazzino'} (sculture ${S.stock.carvings|0} · travi ${S.stock.beams|0}). Lo statuto dura ${Sim.GUILD_DAYS} giorni.`,
      farrier:`Un maniscalco forgia 4 ferri da cavallo da 1 barra e 1 carbone ogni ${spec.t} s. Barre ${S.stock.bars|0} · ferri ${S.stock.hshoes|0}/${Sim.HSHOE_CAP}. Cavalli ferrati: ${Math.round(Sim.shodCover()*100)}% (con tutti i cavalli ferrati: carri +1 viaggio, cavalleria +${Math.round(Sim.HSHOE_DEF*100)}% in difesa).`,
      bellfoundry:`Un campanaro fonde 1 campana da 4 barre e 2 carboni ogni ${spec.t} s. Barre ${S.stock.bars|0} · carbone ${S.stock.charcoal|0} · campane ${S.stock.bells|0}/${Sim.BELL_CAP}. Ogni campana: +${Math.round(Sim.BELL_DEF*100)}% di difesa e +${Math.round(Sim.BELL_FAVOR*100)}% di Favori dalla Curia.`,
      mint:`Un monetiere batte ${Sim.MINT_COINS} monete da 1 barra di ferro e 1 carbone ogni ${spec.t} s, al massimo ${Sim.MINT_DAY} monete al giorno. Barre ${S.stock.bars|0} · carbone ${S.stock.charcoal|0} · monete battute finora ${S.minted|0}.`,
      tilemaker:`Un tegolaio cuoce 4 tegole da 2 argille e 1 carbone (o 3 legni) ogni ${spec.t} s. Argilla ${S.stock.clay|0} · tegole ${S.stock.tiles|0}/${Sim.TILE_CAP}. Le case abitate ricevono un tetto (${Sim.TILE_ROOF} tegole, fino a ${Sim.TILE_PER_DAY} al giorno): si logorano la metà e soffrono meno il freddo. Case col tetto: ${[...Sim.buildings().values()].filter(h=>h.type==='house'&&h.tiled).length}.`,
      alumworks:`Un allumaio ricava 2 allume da 3 pietre e 1 carbone (o 3 legni) ogni ${spec.t} s. Pietra ${S.stock.stone|0} · allume ${S.stock.alum|0}/${Sim.ALUM_CAP}. La tintoria lo usa come mordente: raddoppia le pezze tinte di ogni ciclo.`,
      dovecote:`I colombi danno 2 concime ogni ${spec.t} s. Concime ${S.stock.manure|0}/${Sim.MANURE_CAP}. Ogni ${Sim.MANURE_PER} raccolti dei campi si sparge 1 concime per +1 grano.`,
      fishpond:`La peschiera dà ${Sim.POND_FISH} pesce ogni ${spec.t} s in ogni stagione, anche col ghiaccio. Pesce ${S.stock.fish|0}.`,
      windmill:`Il mulino a vento macina 3 grano in 2 farina ogni ${spec.t} s, senza bisogno d'acqua. Grano ${S.stock.grain|0} · farina ${S.stock.flour|0}.`,
      oilpress:`Un frantoiano spreme 3 grano in eccedenza in 2 olio ogni ${spec.t} s. Grano ${S.stock.grain|0} · olio ${S.stock.oil|0}/${Sim.OIL_CAP}. Luce del paese (candele e olio): ${Math.round(Sim.candleCover()*100)}%.`,
      papermill:`Un cartaio fa 3 fogli di carta da 1 tessuto ogni ${spec.t} s. Carta ${S.stock.paper|0}/${Sim.PAPER_CAP} · pergamena ${S.stock.parchment|0}. Copertura del paese: ${Math.round(Sim.writeCover()*100)}% (scuola più rapida, più Favori dallo scriptorium).`,
      parchmenter:`Un pergamenaio fa 3 fogli di pergamena da 2 pelli e 1 calce ogni ${spec.t} s. Pelli ${S.stock.hides|0} · calce ${S.stock.lime|0} · pergamena ${S.stock.parchment|0}/${Sim.PARCH_CAP}. Copertura del paese: ${Math.round(Sim.writeCover()*100)}%.`,
      soapery:`Un saponaio fa 3 saponi con 1 potassa e 1 sego ogni ${spec.t} s. Potassa ${S.stock.potash|0} · sego ${S.stock.tallow|0} · sapone ${S.stock.soap|0}/${Sim.SOAP_CAP}. Copertura del paese: ${Math.round(Sim.soapCover()*100)}% (rischio di malattia fino a −${Math.round(Sim.SOAP_RED*100)}%).`,
      apiary:`Un apicoltore raccoglie 2 miele e 1 cera ogni ${spec.t} s (non con il gelo). Miele ${S.stock.honey|0}/${Sim.HONEY_CAP} · cera ${S.stock.wax|0}/${Sim.WAX_CAP}. Il miele nutre in caso di fame e il birrificio ne fa idromele.`,
      chandler:`Un ceraiolo fa 3 candele con 1 cera ogni ${spec.t} s. Cera ${S.stock.wax|0} · candele ${S.stock.candles|0}/${Sim.CANDLE_CAP}. Copertura del paese: ${Math.round(Sim.candleCover()*100)}% (benessere fino a +${Sim.CANDLE_JOY}).`,
      brewery:`Un birraio fa 3 birre con 2 grani e 1 legno ogni ${spec.t} s, con almeno ${Sim.GRAIN_KEEP+2} grani nei Granai e 20 legni. Grano ${S.stock.grain|0} · birra ${S.stock.beer|0}/${Sim.BEER_CAP}. La taverna ne serve una al giorno.`,
      tannery:`Un conciatore ricava 2 cuoio da 2 pelli, 1 calce e 1 legno ogni ${spec.t} s (con almeno 20 legni). Pelli ${S.stock.hides|0} · calce ${S.stock.lime|0} · cuoio ${S.stock.leather|0}/${Sim.LEATHER_CAP}. Le pelli le danno il cacciatore e il macellaio.`,
      cobbler:`Un calzolaio fa 2 scarpe con 1 cuoio ogni ${spec.t} s. Cuoio ${S.stock.leather|0} · scarpe ${S.stock.shoes|0}/${Sim.SHOE_CAP}. Copertura del paese: ${Math.round(Sim.shoeCover()*100)}% (benessere fino a +3 a copertura piena).`,
      shipyard:`Un calafato costruisce una barca (3 assi + 1 corda + 1 pece) ogni ${spec.t} s finché ce n'è una per pescatore, poi chiatte (6 assi + 2 corde + 2 pece + 1 barra, max ${Sim.BARGE_CAP}). Barche ${S.stock.boats|0}/${Sim.BOAT_CAP} (+${Sim.BOAT_FISH} pesce per ciclo) · chiatte ${S.stock.barges|0}/${Sim.BARGE_CAP} (+${Sim.BARGE_VISIT} pezzi per merce a visita) · pece ${S.stock.pitch|0}/${Sim.PITCH_CAP}. Assi ${S.stock.planks|0} · corde ${S.stock.rope|0}.`,
      sawmill:`Un segantino ricava 3 assi da 1 legno ogni ${spec.t} s. Legno ${S.stock.wood|0} · assi ${S.stock.planks|0}/${Sim.PLANK_CAP||24}.`,
      cooper:`Un bottaio fa 2 botti con 2 assi e 1 barra (o 1 ferro) ogni ${spec.t} s. Assi ${S.stock.planks|0} · barre ${S.stock.bars|0} · botti ${S.stock.barrels|0}/${Sim.BARREL_CAP}. Ogni botte dà +1 a birra, vino e conserve.`,
      armory:`Un armaiolo fa 2 lance (1 asse + 1 barra o 2 ferri) o 1 spada (1 barra + 1 carbone + 1 cuoio) ogni ${spec.t} s, solo se la caserma ha bisogno di armi. Armi ${S.stock.weapons|0} (lance ${(Sim._t.wt().spear)|0} · spade ${(Sim._t.wt().sword)|0} · archi ${(Sim._t.wt().bow)|0}). Quando ogni guerriero ha un'arma forgia anche armature (2 barre + 1 cuoio, ${Sim.ARMOR_HP}× punti ferita): ${S.stock.armor|0} in magazzino.`,
      bowyer:`Un arcaio fa 2 archi con frecce da 1 asse + 1 corda ogni ${spec.t} s, solo se la caserma ha bisogno di armi. Assi ${S.stock.planks|0} · corde ${S.stock.rope|0} · armi ${S.stock.weapons|0}.`,
      wheelwright:`Un carradore fa 1 carro con 3 assi e 1 barra (o 1 ferro) ogni ${spec.t} s. Assi ${S.stock.planks|0} · barre ${S.stock.bars|0} · carri ${S.stock.carts|0}/${Sim.CART_CAP}. Con un carro si trasportano ${Sim.CART_AUX} pezzi a viaggio.`,
      winery:`Un vinaio spreme 3 uve in 2 vini ogni ${spec.t} s. Uva in attesa: ${(b.inp||{}).vine|0} (max ${Sim.RET_CAP}) · vino ${S.stock.wine|0}/${Sim.WINE_CAP}. Scegli la coltura vigna in una fattoria; la taverna serve il vino prima della birra.`,
      dyehouse:`Un tintore tinge 1 pezza di tessuto con 1 pianta tintoria ogni ${spec.t} s. Piante in attesa: ${(b.inp||{}).dye|0} (max ${Sim.RET_CAP}) · pezze tinte pronte: ${b.out.dyed|0}. Il tessuto lo prende dal telaio vicino; il sarto con una pezza tinta cuce 3 abiti invece di 2. Le piante le portano i contadini delle fattorie con la coltura tintorie.`,
      ropewalk:`Un cordaio trasforma 1 fibra di canapa in 3 corde ogni ${spec.t} s. Corde nel magazzino: ${S.stock.rope|0}. Le corde si vendono ai mercanti e rinforzano le riparazioni (+50%).`,
      tailor:`Un sarto trasforma 1 pezza di tessuto in 2 abiti ogni ${spec.t} s; le case dal livello 3 che li ricevono hanno +3 di felicità. Il tessuto viene dai telai.`,
      fisher:`Un pescatore porta 2 pesci ogni ${spec.t} s. Con il ghiaccio non si pesca.`,
      hunter:`Un cacciatore porta 2 pezzi di selvaggina ogni ${spec.t} s; d'inverno la selvaggina è scarsa.`,
      tavern:`Con almeno un taverniere, chi abita entro ${Sim.FUN.tavern.r} celle ha +${Sim.FUN.tavern.joy} di felicità.`,
      hall:`Con almeno un musicante, chi abita entro ${Sim.FUN.hall.r} celle ha +${Sim.FUN.hall.joy} di felicità.`}[b.type];
    info=`Al lavoro: ${w.length} su ${b.want}`+(g?` · pronti: ${GL[g]} ${b.out[g]}/${Sim.OUTCAP}`:'')+(()=>{const wi=Sim.workshopInfo(b),f=o=>Object.keys(o).filter(k=>k!==g).map(k=>`${Sim.TGN[k]} ${o[k]}`).join(', ');
      const si=f(wi.sup),oi=Object.keys(wi.out).filter(k=>k!==g).map(k=>`${Sim.TGN[k]} ${wi.out[k]}/${wi.cap}`).join(', ');
      return (si?` · in dispensa: ${si}`:'')+(oi?` · prodotti da ritirare: ${oi}`:'');})();
    list=w.map((v,i)=>`<div>Addetto ${i+1}: ${esc(Sim.roleText(v))}</div>`).join('')+(Sim.PRIO[b.type]?`<div class="sh">Produci con priorità</div><div>`+Object.keys(Sim.PRIO[b.type].opts).map(k=>`<button class="btn sm${k===Sim.prioOf(b)?' on':''}" type="button" data-prio="${k}">${Sim.PRIO[b.type].opts[k]}</button>`).join(' ')+`</div>`:'')+`<div>${DESC}</div>`+(g?`<div>Resa più alta della bottega di un giardino: la merce è portata alle famiglie che ne hanno più bisogno.</div>`:'')+(b.sur?`<div>${esc(b.why)}: tornano al mestiere quando la scorta scende sotto il fabbisogno + 50%.</div>`:w.length===0?`<div>Nessun addetto: servono abitanti liberi.</div>`:'')+(b.why&&w.length?`<div>${esc(b.why)}</div>`:'');
  }
  else if(b.type==='taxoffice'){
    const w=Sim.villagers().filter(v=>v.job===b.id),ts=Sim.taxStats();
    info=`Esattori: ${w.length}/${b.want} · case da visitare ora: ${ts.due}/${ts.houses} · incassato qui: ${Sim.money(b.collected|0)} (${b.visits|0} visite)`;
    list=w.map((v,i)=>`<div>Esattore ${i+1}: ${esc(Sim.roleText(v))}</div>`).join('')
      +`<div>Ogni casa ha un contatore di ${Sim.TAX_WEEK} giorni. A zero l'esattore la visita, incassa la tassa (livello 1: 1 arg, livello 2: 3, livello 3: 5, livello 4: 10, livello 5: 20 a settimana) e porta il gruzzolo all'ufficio, che lo versa nella cassa del paese.</div>`
      +`<div>Tasse dovute in una settimana: ${Sim.money(ts.weekly)} · riscosse in tutto: ${Sim.money(ts.tax)} · mancate per cassa vuota: ${Sim.money(ts.short)}.</div>`
      +(w.length===0?'<div>Nessun esattore: servono abitanti liberi. Senza esattore non si pagano tasse.</div>':'');
  }
  else if(t.slots&&b.type!=='inn'&&b.type!=='school'&&b.type!=='infirmary'&&b.type!=='herbalist'&&b.type!=='surgeon'&&b.type!=='sheepfold'&&!Sim.CLERIC_BLD[b.type]){
    const res=b.type==='wood'?'wood':b.type==='mine'?'iron':'stone';
    const prod=b.buf!==undefined;
    const full=prod&&(b.buf>=Sim.BUFCAP||(S.stock[res]>=Sim.capRes(res)*0.9&&b.buf>=2));
    info=prod?`Al lavoro: ${b.workers.length} su ${b.want} · scorta nell'edificio ${b.buf}/${Sim.BUFCAP}`:b.type==='forester'?`Al lavoro: ${b.workers.length} su ${b.want} · alberelli in crescita: ${Sim.stats().saps}`:`Al lavoro: ${b.workers.length} su ${b.want} · grano ${S.stock.grain}, farina ${S.stock.flour}`;
    list=Sim.villagers().filter(v=>v.job===b.id).map((v,i)=>`<div>Addetto ${i+1}: ${esc(Sim.roleText(v))}</div>`).join('')+(full?'<div>Il villaggio ne ha già abbastanza: gli addetti aiutano gli altri.</div>':'')+(b.sur?`<div>${esc(b.why)}: tornano al mestiere quando la scorta scende sotto il fabbisogno + 50%.</div>`:'')+(b.workers.length===0&&b.want>0&&!b.sur?`<div>Nessun addetto: servono abitanti liberi (${Sim.villagers().length} in paese). Disegna un quartiere residenziale abbastanza grande, almeno 8×5 celle libere, perché nascano case e famiglie.</div>`:'')+(b.why&&!full?`<div>${esc(b.why)}</div>`:'');
  }
  else if(b.type==='inn'){const w=Sim.villagers().filter(v=>v.job===b.id);info=`Dispensa ${b.pantry}/20 · ospiti ${b.guestsIn}/4 · cavalli in stalla ${b.horses}/3`;
    list=w.map(v=>`<div>Oste: ${esc(Sim.roleText(v))}</div>`).join('')+`<div>Pasti serviti: ${S.visits} · viandanti diventati abitanti: ${S.settled}</div><div>L'oste compra il cibo in eccedenza dalle famiglie.</div>`;}
  else if(b.type==='sheepfold'){const w=Sim.villagers().filter(v=>v.job===b.id);info=`Lana pronta: ${b.buf}/${Sim.BUFCAP} · pascolo: ${b.fields.length} celle`+(b.owner?'':` · pastori ${w.length}/${b.want}`);list=w.map(v=>`<div>Pastore: ${esc(Sim.roleText(v))}</div>`).join('')+'<div>Il telaio del tessitore e le case con il telaio ritirano la lana qui.</div>'+(!b.fields.length?'<div>Nessun pascolo libero dentro il recinto: allarga la zona Pascolo intorno all\'ovile.</div>':'')+(b.why&&w.length?`<div>${esc(b.why)}</div>`:'');}
  else if(b.type==='plaza'){
    const f=b.fest,F=Sim.FEST,st=f&&f.st;
    info='Abbellimento: rende più piacevole la zona e attira nuovi abitanti.';
    const dl=f?Math.max(0,Math.ceil((f.due-S.t)/Sim.DAY)):0,prog=f?`legno ${f.have.wood}/${F.need.wood} · cibo ${f.have.food}/${F.need.food}`:'';
    if(st==='prep'){info=`Festa di paese in preparazione: mancano ${dl} giorni · ${prog}`;list=`<div>Il paese raccoglie il legno dal magazzino e il cibo in eccesso delle case. Più si raccoglie, più la festa sarà bella${f.ext?' (i preparativi sono in ritardo)':''}.</div>`;}
    else if(st==='ready'){info=`Festa di paese: tutto pronto, comincia dopopranzo · ${prog}`;}
    else if(st==='on'){info=`Festa di paese in corso · ${f.att} partecipanti · ${prog}`;list=`<div>Chi abita entro ${F.r} celle ha +${Math.round(F.joy*f.q)} di felicità.</div>`;}
    else if(st==='cool'&&S.t<f.coolT)info=`Il paese ha festeggiato: tra ${Math.ceil((f.coolT-S.t)/Sim.DAY)} giorni si potrà indire un'altra festa.`;
    else if(b.state==='done')list=`<div>Clicca "Indici la festa di paese": dopo ${Math.round(F.prep/Sim.DAY)} giorni di preparativi (legno ${F.need.wood}, cibo ${F.need.food}) tutto il borgo si raduna in piazza e la felicità sale.</div>`;
  }
  else if(Sim.FUN[b.type]&&Sim.FUN[b.type].free)info=`Svago di paese: chi abita entro ${Sim.FUN[b.type].r} celle ha +${Sim.FUN[b.type].joy} di felicità. Non servono addetti.`;
  else if(b.type==='flowers'||b.type==='statue')info='Abbellimento: rende più piacevole la zona e attira nuovi abitanti.';
  else if(b.type==='granary'){const si=b.state==='done'?Sim.storeInfo(b):null;
    info=si?`Contiene ${si.tot}/${si.total} · grano ${S.stock.grain} · farina ${S.stock.flour} · pane ${S.stock.bread} · pesce ${S.stock.fish} · carne ${S.stock.meat} · selvaggina ${S.stock.game|0}`:'Granaio in costruzione.';
    list='<div>Accoglie il cibo che non viene dai giardini: grano delle fattorie, farina del mulino, pane del forno, pesce dei pescatori, selvaggina dei cacciatori e carne. Il raccolto dei giardini resta alle case. Il mugnaio ritira il grano.</div>';}
  else if(b.type==='well')info=`Acqua per le case entro ${Sim.WELL_R} celle. Luogo piacevole.`;
  else if(b.type==='keep'){
    const c=Sim.S.castle||{},lv=Sim.keepLv(b),L=Sim.CASTLE_LV[lv],f=b.fest,st=f&&f.st,F=Sim.FEST;
    const dl=f?Math.max(0,Math.ceil((f.due-S.t)/Sim.DAY)):0,prog=f?`legno ${f.have.wood}/${F.need.wood} · cibo ${f.have.food}/${F.need.food}`:'';
    info=`${L.name} (livello ${lv}/3). `+(c.closed?`Cinta chiusa: ${c.area} celle al sicuro (massimo ${L.cap}; ${c.walls} cortine, ${c.towers} torri, ${c.gates} porta). Difesa contro le razzie +${Math.round(L.def*100)}%, rifugio per i cittadini entro ${Sim.REFUGE_R} celle, +${L.inJ} di gioia alle case dentro le mura e +${L.nearJ} a quelle a meno di ${Sim.CASTLE_NEAR} celle dalle mura.`:c.big?`La cinta racchiude ${c.area} celle, più di quante un ${L.name} ne protegga (${L.cap}): restringila o amplia il Mastio.`:`Cinta aperta (finiti: ${c.walls|0} cortine, ${c.towers|0} torri, ${c.gates|0} porte). Chiudila attorno al Mastio con cortine e torri d'angolo, lasciando la porta: finché non è chiusa il castello non dà difesa, rifugio né gioia. Il Mastio conta come bisogno di sicurezza del livello 4.`);
    if(st==='prep')list=`<div>Festa del castello in preparazione: mancano ${dl} giorni · ${prog}. Il cortile è aperto a tutti.</div>`;
    else if(st==='ready')list=`<div>Festa del castello: tutto pronto, comincia dopopranzo · ${prog}</div>`;
    else if(st==='on')list=`<div>Festa del castello in corso nel cortile · ${f.att} partecipanti. Chi abita entro ${L.festR} celle ha +${Math.round(F.joy*1.25*f.q)} di felicità.</div>`;
    else if(st==='cool'&&S.t<f.coolT)list=`<div>Il castello ha festeggiato: tra ${Math.ceil((f.coolT-S.t)/Sim.DAY)} giorni si potrà indire un'altra festa.</div>`;
    else if(c.closed)list=`<div>Il cortile è aperto: gli abitanti ci passano a chiacchierare. "Indici la festa del castello": dopo ${Math.round(F.prep/Sim.DAY)} giorni di preparativi tutto il borgo si raduna nel cortile.</div>`;
    if(lv<3){const n=Sim.CASTLE_LV[lv+1],cs=n.cost;list+=`<div>Prossimo livello: ${n.name} (titolo ${n.rank}): cinta fino a ${n.cap} celle, difesa +${Math.round(n.def*100)}%, gioia +${n.inJ}/+${n.nearJ}. Costo: legno ${cs.wood}, pietra ${cs.stone}, assi ${cs.planks}, ${Sim.money(cs.coins)}.</div>`;}
  }
  else if(b.type==='curtain'||b.type==='cornertower'||b.type==='castlegate'){const c=Sim.S.castle||{};info=(b.type==='castlegate'?'La corsia libera in mezzo è l\'unico passaggio. ':'Pezzo della cinta del castello. ')+(c.closed?'La cinta è chiusa.':c.keep?'La cinta del castello è ancora aperta: servono tutti i pezzi finiti attorno al Mastio.':'Serve un Mastio: la cinta si traccia intorno a lui.');}
  else if(b.type==='watchtower')info=`Arcieri: tirano al nemico più vicino entro ${Sim.TOWER_R} celle (${Sim.TOWER_DPS} colpi al secondo). Predoni uccisi finora: ${S.raid.killed}.`;
  else if(b.type==='barracks'){const w=Sim.villagers().filter(v=>v.job===b.id);info=`Guerrieri: ${w.length}/${b.want}. Escono quando arrivano i nemici: senza arma valgono quanto un brigante, con un'arma 5/3 (ne usano una ciascuno, torna in magazzino se sopravvivono). Armi nel magazzino: ${S.stock.weapons|0} · armature: ${S.stock.armor|0}. Coi giorni di servizio e le battaglie superate i guerrieri passano da recluta a fante (dopo ${Sim.MIL_AT[1]} giorni) e a veterano (${Sim.MIL_AT[2]}): forza ×${Sim.MIL_LV[1]} e ×${Sim.MIL_LV[2]}; l'armatura dà ${Sim.ARMOR_HP}× punti ferita. Se un guerriero non basta, i cittadini vicini combattono con 1/3 della forza di un brigante e rischiano di morire. Presidio: contro chi arriva dal lato scelto i guerrieri partono già sul posto e valgono ×${Sim.POST_BONUS}; i briganti evitano più spesso un lato presidiato (e ne scelgono un altro).${Sim.aidStatus()}`;
    list='<div class="sh">Presidio</div><div>'+['c','n','e','s','w'].map(k=>`<button class="btn sm${k===(b.post||'c')?' on':''}" type="button" data-post="${k}">${Sim.POST_NAMES[k]}</button>`).join(' ')+'</div>';}
  else if(Sim.SAC[b.type]){
    const fi=Sim.faithInfo(),w=Sim.villagers().filter(v=>v.job===b.id),D=S.dio||{off:[],req:[]};
    info=`Le case entro ${Sim.SAC[b.type].r} celle possono salire oltre il livello 2. Luogo molto attraente.`+` Fede ${Math.round(fi.faith)}/100 · ${fi.favors} Favori.`+(b.cem?' Il cimitero sorge accanto.':'')+(w.length?'':' Senza un prete l\'edificio è chiuso: non conta per le case, per la preghiera né per le epidemie.');
    list=w.map(v=>`<div>${v.cleric==='monk'?'Monaco':'Prete'}: ${esc(v.name)}</div>`).join('')
      +(b.state==='done'&&w.length<b.want?(D.off||[]).some(o=>o.ch===b.id)?'<div>La Diocesi ha proposto un religioso: accettalo o rifiutalo nel riquadro in alto a sinistra.</div>':'<div>Posto vacante: la Diocesi manderà presto un religioso istruito (a pagamento, puoi rifiutare).</div>':'')
      +'<div>Il primo posto è del monaco che ha condotto la carovana; se l\'edificio viene demolito il religioso passa a un altro edificio sacro con un posto libero, se muore la Diocesi ne manda un altro.</div>'
      +`<div>Aiuti dati ai messi della diocesi vicina: ${D.helped|0}.</div>`
      +(Sim.PORTICO_CAP[b.type]&&Sim.owns('c_portico')?`<div>Scuola nel portico: iscritti ${b.enr|0}/${Sim.PORTICO_CAP[b.type]} · a lezione ora: ${b.pupils|0}${w.length?'':' (chiusa senza religioso)'}.</div>`:'')
      +(Sim.owns('c_fair')?`<div>Fiera del patrono: a ogni festa di paese il mercato sul sagrato rende alla cassa e porta forestieri e Favori. Fiere tenute: ${D.fairs|0}.</div>`:'')
      +(Sim.owns('c_refuge')&&Sim.SAC[b.type].tier>=2?`<div>Torre-rifugio: i cittadini entro ${Sim.REFUGE_R} celle non sono chiamati alle armi e metà del bottino dei briganti è messo in salvo tra le sue mura${w.length?'':' (serve un religioso che apra le porte)'}. Bottino salvato finora: ${S.raid.saved|0}.</div>`:'')
      +(D.bNext?`<div>Visita del vescovo tra ${Math.max(0,Math.ceil((D.bNext-S.t)/Sim.DAY))} giorni${D.bLast?` · l'ultima ha portato ${D.bLast.fav} Favori`:''}.</div>`:'');
  }
  else if(b.type==='school'){const w=Sim.villagers().filter(v=>v.job===b.id);info=`Maestri: ${w.length}/${b.want} · iscritti: ${b.enr|0}/${Sim.SCHOOL_CAP} · a lezione ora: ${b.pupils|0} · persone istruite: ${stt.schooled}`;
    list=w.map(v=>`<div>Maestro: ${esc(Sim.roleText(v))}</div>`).join('')+'<div>I bambini dai 6 anni vengono al mattino (con l\'editto sull\'istruzione obbligatoria anche al pomeriggio). A 14 anni chi ha studiato abbastanza sa leggere e scrivere: la sua casa migliora più in fretta.</div>'+(w.length===0?'<div>Senza maestro la scuola resta chiusa.</div>':'')+((b.enr|0)>=Sim.SCHOOL_CAP?'<div>Aula piena: i bambini senza posto non studiano. Costruisci un\'altra scuola.</div>':'');}
  else if(b.type==='herbalist'){const w=Sim.villagers().filter(v=>v.job===b.id);const near=Sim.villagers().filter(v=>{if(!v.ill)return false;const hb=Sim.buildings().get(v.home);return hb&&Math.hypot(hb.cell%N-b.cell%N,(hb.cell/N|0)-(b.cell/N|0))<=Sim.HERB_R;}).length;
    info=`Erboristi: ${w.length}/${b.want} · malati nel raggio: ${near} · guariti finora: ${S.cured}`;
    list=w.map(v=>`<div>Erborista: ${esc(Sim.roleText(v))}</div>`).join('')+'<div>Entro '+Sim.HERB_R+' celle: -20% di rischio di ammalarsi, guarigione +40%, -30% di rischio di morte. Non serve la scuola.</div>'+(w.length===0?'<div>Senza erborista la bottega non cura.</div>':'');}
  else if(b.type==='infirmary'){const w=Sim.villagers().filter(v=>v.job===b.id);const near=Sim.villagers().filter(v=>{if(!v.ill)return false;const hb=Sim.buildings().get(v.home);return hb&&Math.hypot(hb.cell%N-b.cell%N,(hb.cell/N|0)-(b.cell/N|0))<=Sim.HEAL_R;}).length;
    info=`Erboristi: ${w.length}/${b.want} · malati nel raggio di cura: ${near} · guariti finora: ${S.cured}`;
    list=w.map(v=>`<div>Erborista: ${esc(Sim.roleText(v))}</div>`).join('')+'<div>Cura i malati delle case entro 45 celle: guariscono più in fretta e rischiano meno di morire. Frena anche il contagio.</div>'+(w.length===0?'<div>Senza erborista l\'ospizio non cura.</div>':'');}
  else if(b.type==='surgeon'){const w=Sim.villagers().filter(v=>v.job===b.id);const hurt=Sim.villagers().filter(v=>{if(Sim.hpOf(v)>=100)return false;const hb=Sim.buildings().get(v.home);return hb&&Math.hypot(hb.cell%N-b.cell%N,(hb.cell/N|0)-(b.cell/N|0))<=Sim.HEAL_R;}).length;
    info=`Cerusico: ${w.length}/${b.want} · feriti nel raggio di cura: ${hurt} · punti di salute curati finora: ${Math.round(b.healed||0)}`;
    list=w.map(v=>`<div>Cerusico: ${esc(Sim.roleText(v))}${v.schooled?'':' (non istruito)'}</div>`).join('')+'<div>Il cerusico deve essere una persona istruita, che ha frequentato la scuola: senza una scuola e abitanti che sanno leggere la bottega resta vuota.</div><div>Cura i feriti delle case entro '+Sim.HEAL_R+' celle: guariscono in circa un giorno invece che in una settimana.</div>'+(Sim.surgeonOpen(b)?'':'<div>Per ora non cura: manca un addetto istruito.</div>');}
  else if(b.type==='cemetery'){info=`Sepolti: ${S.buried} · defunti senza sepoltura: ${S.unburied||0}`;list='<div>I defunti ricevono sepoltura qui: senza un cimitero i morti rendono la zona meno piacevole.</div>';}
  // v65: istruzione. Edifici per istruiti: serve chi ha studiato. Le altre botteghe: con un addetto istruito rendono il 30% in più.
  if(b.state==='done'&&t.slots>0&&b.type!=='store'&&!Sim.CLERIC_BLD[b.type]&&!(b.owner&&(b.type==='sheepfold'||b.type==='farm'))){
    const lit=b.workers.some(id=>{const w=VM(id);return w&&w.schooled;});
    list+=Sim.EDUREQ[b.type]?`<div>Ci lavora solo chi ha studiato.${b.workers.length===0?' Nessuna persona istruita libera: i figli del paese devono prima andare a scuola.':''}</div>`
      :`<div>${lit?`C'è un addetto istruito: la bottega rende il ${Math.round((Sim.EDU_BLD-1)*100)}% in più.`:`Con un addetto istruito (che ha studiato a scuola) la bottega rende il ${Math.round((Sim.EDU_BLD-1)*100)}% in più.`}</div>`;
  }
  if(b.state==='done'&&Sim.maintainable(b)){const cv=Math.round(Sim.condOf(b));info+=` · condizione ${cv}/100 (${Sim.condLabel(b)})`+(cv<Sim.REPAIR_BELOW?(S.stock.tools>0?' · in attesa di riparazione':' · servono attrezzi nel Magazzino'):'');}
  if(b.state==='done'&&!b.owner&&Sim.WAGE_JOB[b.type])info+=` · stipendio ${Sim.wageJob(b.type)} arg/giorno${Sim.EDU_JOBS.has(b.type)?' (istruiti; senza scuola 2)':''}`;
  $('selName').textContent=name;$('selInfo').textContent=info;if(selCacheList!==list){selCacheList=list;$('selList').innerHTML=list;}
  updStoreCfg((b.type==='granary'||(b.type==='store'&&!b.center))&&b.state==='done'?b:null);
  $('selJobs').hidden=!(b.state==='done'&&t.slots>0&&!(b.type==='sheepfold'&&b.owner)&&!Sim.SAC[b.type]);
  $('selZone').hidden=!(Sim.ZONED[b.type]&&b.state==='done');if(!$('selZone').hidden){$('zR').textContent=b.zone?b.zone.r:(b.type==='forester'?72:39);$('zSet').textContent=zoneEdit===b.id?'Clicca sulla mappa…':(b.zone?'Sposta zona':'Scegli sulla mappa');}$('wCount').textContent=b.want;
  $('selCem').hidden=!(Sim.SAC[b.type]&&b.state==='done'&&!b.cem&&Sim.owns('cemetery'));
  {const sf=$('selFav');sf.hidden=!(Sim.SAC[b.type]&&b.state==='done');if(!sf.hidden){const f=S.favors|0;$('favN').textContent=f;for(const bt of sf.querySelectorAll('[data-fav]'))bt.disabled=f<1;}}
  {const rb=$('selFix');if(rb){const ru=b.type==='house'&&b.state==='done'&&b.cond<Sim.RUIN_AT&&!b.work;rb.hidden=!ru;if(ru){const c=Sim.ruinCost(b);rb.textContent='Ripara la casa in rovina (legno '+c.wood+(c.stone?', pietra '+c.stone:'')+(c.planks?', assi '+c.planks:'')+')';}}}
  $('selFest').hidden=!((b.type==='plaza'||b.type==='keep')&&b.state==='done');$('selUp').hidden=!(b.type==='keep'&&b.state==='done'&&Sim.keepLv(b)<3);if(!$('selUp').hidden){const nl=Sim.CASTLE_LV[Sim.keepLv(b)+1];$('selUp').textContent='Amplia a '+nl.name+' ('+Sim.money(nl.cost.coins)+')';}
  // v74: assunzione da fuori di una persona istruita (solo se in edificio non c'è già un istruito)
  {const can=Sim.hireNeeded(b)&&!b.workers.some(id=>{const w=VM(id);return w&&w.schooled;});
   $('selHire').hidden=!can;if(can){$('selHire').textContent='Assumi un istruito da fuori ('+Sim.money(Sim.HIRE_COST)+')';$('selHire').disabled=S.coins<Sim.HIRE_COST;}}
  if(!$('selFest').hidden){const fs=b.fest&&b.fest.st;$('selFest').textContent=(fs==='prep'||fs==='ready')?'Annulla la festa':fs==='on'?'Festa in corso…':b.type==='keep'?'Indici la festa del castello':'Indici la festa di paese';$('selFest').disabled=fs==='on';}
  $('selDemo').hidden=b.type==='stall';
  $('selDemo').textContent=b.state==='site'?'Annulla cantiere':'Demolisci';
}
function selB(){return sel&&Sim.buildings().get(sel);}
// v36: pannello di accettazione e massimali di Magazzino e Granaio (le righe si creano una volta per edificio, poi si aggiornano solo i numeri)
const STKNAME={weapons:'Armi',armor:'Armature',wood:'Legno',stone:'Pietra',iron:'Ferro',planks:'Assi',tools:'Attrezzi',cloth:'Tessuto',clothes:'Abiti',rope:'Corde',charcoal:'Carbone',bars:'Barre di ferro',clay:'Argilla',bricks:'Mattoni',lime:'Calce',salt:'Sale',hides:'Pelli',leather:'Cuoio',shoes:'Scarpe',barrels:'Botti',pitch:'Pece',wax:'Cera',potash:'Potassa',pots:'Stoviglie',glass:'Vetro',horses:'Cavalli',tallow:'Sego',soap:'Sapone',oil:'Olio',manure:'Concime',alum:'Allume',tiles:'Tegole',bells:'Campane',hshoes:'Ferri da cavallo',grilles:'Ferrate',plaster:'Intonaco',altars:'Altari e lapidi',stakes:'Pali',beams:'Travi maestre',mortar:'Malta',slabs:'Lastre',pipes:'Condotte',ice:'Ghiaccio',nets:'Reti da pesca',sweets:'Dolci',carvings:'Sculture in pietra',stained:'Vetrate istoriate',tapestries:'Arazzi',nails:'Chiodi',baskets:'Ceste',saddles:'Selle',furs:'Pellicce',codices:'Codici miniati',clock:'Orologio',fruit:'Frutta',preserves:'Conserve di frutta',butter:'Burro',aged:'Formaggio stagionato',spirits:'Acquavite',paper:'Carta',parchment:'Pergamena',candles:'Candele',honey:'Miele',mead:'Idromele',boats:'Barche',barges:'Chiatte',carts:'Carri',cured:'Conserve',cheese:'Formaggio',beer:'Birra',wine:'Vino',grain:'Grano',flour:'Farina',bread:'Pane',fish:'Pesce',meat:'Carne'};
// v172: il pannello di Magazzino e Granaio ripensato: merci a riquadri con disegno (non più 70 righe di casella e numero), gruppi chiusi di base con riepilogo,
// filtro (tutte / con scorte / accettate), azioni «tutte/nessuna» per gruppo e una sola barra di modifica (accettazione e massimale) per la merce toccata
const STK_GROUPS=[
['Materiali da costruzione',['wood','stone','planks','beams','stakes','clay','bricks','tiles','lime','mortar','slabs','pipes','nails','plaster']],
['Metalli e armi',['iron','bars','tools','weapons','armor','hshoes','bells','clock','grilles']],
['Tessuti, pelli e corde',['cloth','clothes','rope','hides','leather','shoes','furs','tapestries','saddles','nets','baskets']],
['Cibo',['grain','flour','bread','fish','meat','game','cured','cheese','aged','butter','fruit','preserves','honey','sweets','oil','salt']],
['Bevande',['beer','wine','spirits','mead']],
['Vasellame e prodotti',['pots','glass','soap','candles','wax','tallow','pitch','potash','alum','manure','ice','charcoal']],
['Carta e arte sacra',['paper','parchment','codices','stained','carvings','altars']],
['Trasporti e animali',['horses','barrels','boats','barges','carts']]];
ICG.planks='<rect class="a" x="3" y="6" width="26" height="5"/><rect class="a" x="3" y="13" width="26" height="5"/><rect class="a" x="3" y="20" width="26" height="5"/>';
ICG.sack='<path class="a" d="M11 6h10l-2 4c6 3 8 9 7 15H6c-1-6 1-12 7-15Z"/><path class="s" d="M11 10h10"/>';
ICG.roof='<path class="a" d="M3 22 16 8l13 14Z"/><path class="s" d="M8 22l8-9 8 9M12 22l4-5 4 5"/>';
ICG.bell='<path class="a" d="M8 24c0-8 2-15 8-15s8 7 8 15Z"/><path class="s" d="M5 24h22M16 5v4"/><circle class="a" cx="16" cy="27" r="2"/>';
ICG.nail='<path class="a" d="M10 5h12v4H10Z"/><path class="s" d="M16 9v19"/>';
ICG.basket='<path class="a" d="M5 14h22l-3 13H8Z"/><path class="s" d="M9 14c0-8 14-8 14 0M10 19h12M9 23h14"/>';
ICG.clock='<circle class="a" cx="16" cy="16" r="12"/><path class="s" d="M16 8v8l5 3"/>';
ICG.net='<path class="s" d="M4 8h24M4 16h24M4 24h24M8 4v24M16 4v24M24 4v24"/>';
ICG.ice='<path class="a" d="M16 3l11 8v10l-11 8-11-8V11Z"/><path class="s" d="M16 3v26M5 11l22 10M27 11 5 21"/>';
ICG.pipe='<path class="a" d="M4 12h24v8H4Z"/><path class="s" d="M9 12v8M23 12v8"/>';
ICG.apple='<path class="a" d="M16 9c-6-4-13 1-10 9 2 6 6 9 10 7 4 2 8-1 10-7 3-8-4-13-10-9Z"/><path class="s" d="M16 9c0-3 1-5 4-6"/>';
ICG.cart='<path class="a" d="M4 8h18v11H4Z"/><circle class="a" cx="9" cy="24" r="3"/><circle class="a" cx="19" cy="24" r="3"/><path class="s" d="M22 12h6"/>';
ICG.scroll='<path class="a" d="M7 6h18v18c0 3-3 3-5 3H9c-3 0-3-3-3-5V8"/><path class="s" d="M11 11h10M11 15h10M11 19h6"/>';
ICG.horse='<path class="a" d="M5 25c0-9 3-14 9-16l3-4 2 4c5 1 8 5 8 10v6h-4v-5l-3-2-4 3v4h-4v-4l-3 4Z"/>';
ICG.wax='<path class="a" d="M9 10h14l-2 16H11Z"/><path class="s" d="M9 15h14"/>';
ICG.honey='<path class="a" d="M16 4 26 10v12L16 28 6 22V10Z"/><path class="s" d="M6 16h20M11 7l10 18"/>';
const GOODIC={charcoal:'flame',plaster:'sack',grilles:'nail',wood:'log',stone:'rocks',planks:'planks',beams:'planks',stakes:'nail',clay:'pot',bricks:'bricks',tiles:'roof',lime:'sack',mortar:'bricks',slabs:'rocks',pipes:'pipe',nails:'nail',
iron:'ingot',bars:'ingot',tools:'hammer',weapons:'swords',armor:'shield',hshoes:'horseshoe',bells:'bell',clock:'clock',
cloth:'cloth',clothes:'needle',rope:'rope',hides:'hide',leather:'hide',shoes:'shoe',furs:'hide',tapestries:'cloth',saddles:'horseshoe',nets:'net',baskets:'basket',
grain:'wheat',flour:'sack',bread:'loaf',fish:'fish',meat:'meat',game:'bow',cured:'smoke',cheese:'cheese',aged:'cheese',butter:'cheese',fruit:'apple',preserves:'pot',honey:'honey',sweets:'apple',oil:'drop',salt:'salt',
beer:'mug',wine:'barrel',spirits:'glass',mead:'mug',pots:'pot',glass:'glass',soap:'soap',candles:'candle',wax:'wax',tallow:'candle',pitch:'drop',potash:'sack',alum:'salt',manure:'sack',ice:'ice',
paper:'scroll',parchment:'scroll',codices:'book',stained:'glass',carvings:'statue',altars:'chapel',horses:'horse',barrels:'barrel',boats:'ship',barges:'ship',carts:'cart'};
const goodIcon=k=>`<svg class="ic" viewBox="0 0 32 32" aria-hidden="true">${ICG[GOODIC[k]]||ICG.chest}</svg>`;
const stkClosed={};       // gruppi aperti: di base tutti chiusi (stkClosed[n]===false = aperto)
let stkFilter='all',stkSel=null,stkCfgFor=null;
function stkGroupOf(k){for(const [n,ks] of STK_GROUPS)if(ks.includes(k))return n;return 'Altro';}
function updStoreCfg(b){
  const box=$('selStore');
  if(!b){box.hidden=true;stkCfgFor=null;return;}
  box.hidden=false;
  const si=Sim.storeInfo(b);
  if(stkCfgFor!==b.id){
    stkCfgFor=b.id;stkSel=null;
    const tile=p=>`<div class="gt" data-r="${p.k}" role="button" tabindex="0" title="${STKNAME[p.k]}"><input type="checkbox" class="tk" data-k="${p.k}" aria-label="Accetta ${STKNAME[p.k]}" ${p.on?'checked':''}>${goodIcon(p.k)}<b class="held">0</b><span class="gn">${STKNAME[p.k]}</span><i class="gbar"></i></div>`;
    const gn=[...STK_GROUPS.map(g=>g[0]),'Altro'];
    let h=`<div class="sh">Scorte e cosa accettare</div><div class="cap"><i id="stkCap"></i><span id="stkCapT"></span></div>`;
    h+=`<div class="flt" role="group" aria-label="Mostra"><button type="button" class="btn sm" data-f="all">Tutte</button><button type="button" class="btn sm" data-f="stock">Con scorte</button><button type="button" class="btn sm" data-f="on">Accettate</button></div>`;
    for(const n of gn){const ps=si.pol.filter(p=>stkGroupOf(p.k)===n);if(!ps.length)continue;
      const open=stkClosed[n]===false;
      h+=`<div class="sg" data-g="${n}"><button type="button" class="sgh" data-gh="${n}" aria-expanded="${open}"><span class="car">${open?'▾':'▸'}</span> ${n} <span class="sgn"></span></button><div class="sgb" ${open?'':'hidden'}><div class="sga"><button type="button" class="lnk" data-ga="all">accetta tutte</button><button type="button" class="lnk" data-ga="none">nessuna</button></div><div class="gg">${ps.map(tile).join('')}</div></div></div>`;}
    h+=`<div class="edit" id="stkEdit" hidden><b id="stkEdN"></b><label><input type="checkbox" id="stkEdOn"> accettata</label><span class="mx">massimale <button type="button" class="btn sm" id="stkMm" aria-label="Meno">−</button><input type="number" id="stkEdM" min="0" max="${si.total}" step="50"><button type="button" class="btn sm" id="stkMp" aria-label="Più">+</button></span></div><div class="hintx" id="stkHint">Tocca una merce per cambiarne il massimale; la casella in alto a sinistra la accetta o la esclude.</div><div class="sn" id="stkNote"></div>`;
    box.innerHTML=h;
  }
  for(const f of box.querySelectorAll('[data-f]'))f.classList.toggle('on',f.getAttribute('data-f')===stkFilter);
  for(const p of si.pol){
    const t=box.querySelector(`[data-r="${p.k}"]`);if(!t)continue;
    const cb=t.querySelector('.tk');if(document.activeElement!==cb)cb.checked=p.on;
    t.classList.toggle('off',!p.on);t.classList.toggle('sel',stkSel===p.k);t.classList.toggle('empty',!p.held);
    t.querySelector('.held').textContent=p.held;
    t.style.setProperty('--f',(p.max>0?Math.min(100,Math.round(p.held/p.max*100)):0)+'%');
    t.title=`${STKNAME[p.k]}: ${p.held} in scorta, massimale ${p.max}${p.on?'':' (non accettata)'}`;
    t.hidden=stkFilter==='stock'?!p.held:stkFilter==='on'?!p.on:false;
  }
  for(const g of box.querySelectorAll('.sg')){let held=0,on=0,n=0,vis=0;for(const t of g.querySelectorAll('.gt')){n++;held+=+(t.querySelector('.held').textContent)||0;if(t.querySelector('.tk').checked)on++;if(!t.hidden)vis++;}
    const c=g.querySelector('.sgn');if(c)c.textContent=`${on}/${n} accettate${held?' · '+held+' in scorta':''}`;g.hidden=!vis;}
  const cap=$('stkCap');if(cap){cap.style.width=Math.min(100,Math.round(si.tot*100/Math.max(1,si.total)))+'%';$('stkCapT').textContent=`Posto: ${si.tot}/${si.total}`;}
  const ed=$('stkEdit'),pol=stkSel&&si.pol.find(p=>p.k===stkSel);
  ed.hidden=!pol;$('stkHint').hidden=!!pol;
  if(pol){$('stkEdN').textContent=`${STKNAME[pol.k]} · ${pol.held} in scorta`;if(document.activeElement!==$('stkEdOn'))$('stkEdOn').checked=pol.on;if(document.activeElement!==$('stkEdM'))$('stkEdM').value=pol.max;}
  const ex=Sim.S.extra||{},exl=Object.keys(ex).filter(k=>ex[k]>0).map(k=>STKNAME[k]+' '+ex[k]);
  $('stkNote').textContent=`Il posto è condiviso fra le merci accettate; ogni massimale limita la singola merce. Conta solo ciò che è nei Granai, nei Magazzini e nel Centro.`+(exl.length?` Senza posto (non conta): ${exl.join(', ')}.`:'');
}
$('selStore').addEventListener('click',ev=>{
  const T=ev.target&&ev.target.closest?ev.target:null;if(!T)return;
  const gh=T.closest('[data-gh]');
  if(gh){const n=gh.getAttribute('data-gh'),g=gh.parentNode,body=g&&g.querySelector('.sgb');if(!body)return;
    const open=body.hidden;stkClosed[n]=!open;body.hidden=!open;gh.setAttribute('aria-expanded',String(open));const car=gh.querySelector('.car');if(car)car.textContent=open?'▾':'▸';return;}
  const f=T.closest('[data-f]');if(f){stkFilter=f.getAttribute('data-f');refreshSel();return;}
  const ga=T.closest('[data-ga]');if(ga){const g=ga.closest('.sg');if(g&&sel){for(const t of g.querySelectorAll('.gt'))Sim.setPolicy(sel,t.getAttribute('data-r'),{on:ga.getAttribute('data-ga')==='all'});refreshSel();}return;}
  if(T.closest('.tk'))return;                       // la casella ha il suo evento «change»
  const t=T.closest('.gt');if(t){stkSel=stkSel===t.getAttribute('data-r')?null:t.getAttribute('data-r');refreshSel();return;}
  if(T.closest('#stkMm')||T.closest('#stkMp')){const b=selB(),i=$('stkEdM');if(!b||!stkSel)return;const v=Math.max(0,(+i.value||0)+(T.closest('#stkMp')?50:-50));Sim.setPolicy(sel,stkSel,{max:v});refreshSel();}
});
$('selStore').addEventListener('keydown',ev=>{if((ev.key==='Enter'||ev.key===' ')&&ev.target&&ev.target.classList&&ev.target.classList.contains('gt')){ev.preventDefault();ev.target.click();}});
$('selStore').addEventListener('change',ev=>{
  const t=ev.target;if(!sel||!t||!t.getAttribute)return;
  if(t.id==='stkEdOn'){if(stkSel)Sim.setPolicy(sel,stkSel,{on:t.checked});}
  else if(t.id==='stkEdM'){if(stkSel)Sim.setPolicy(sel,stkSel,{max:t.value});}
  else{const k=t.getAttribute('data-k');if(k)Sim.setPolicy(sel,k,{on:t.checked});}
  refreshSel();
});
{const rb=$('selFix');if(rb)rb.addEventListener('click',()=>{const b=selB();if(!b)return;const r=Sim.repairRuin(b.id);toast(r.msg,!r.ok);refreshSel();});}
$('selCem').addEventListener('click',()=>{const b=selB();if(!b||!Sim.SAC[b.type])return;const res=Sim.addCemetery(b.id);toast(res.ok?'Cantiere del cimitero avviato accanto alla chiesa.':(res.msg||'Non c\'è spazio per il cimitero'));refreshSel();});
$('selList').addEventListener('toggle',ev=>{const d=ev.target;if(d&&d.dataset&&d.dataset.hs)hsOpen[d.dataset.hs]=d.open;},true);
$('selFav').addEventListener('click',ev=>{const bt=ev.target.closest&&ev.target.closest('[data-fav]');if(!bt)return;const r=Sim.favorExchange(bt.getAttribute('data-fav'));toast(r.msg,!r.ok);refreshSel();});
$('selHire').addEventListener('click',()=>{const b=selB();if(!b)return;const r=Sim.hireEducated(b.id);toast(r.ok?'Una persona istruita arriva da fuori e prenderà servizio qui.':r.msg,!r.ok);refreshSel();});
$('selUp').addEventListener('click',()=>{const b=selB();if(!b||b.type!=='keep')return;const r=Sim.upgradeKeep(b.id);if(!r.ok)toast(r.msg,true);refreshSel();});
$('selFest').addEventListener('click',()=>{const b=selB();if(!b||(b.type!=='plaza'&&b.type!=='keep'))return;const st=b.fest&&b.fest.st;
  if(st==='prep'||st==='ready'){Sim.cancelFest(b.id);toast('Festa annullata: il legno raccolto torna al magazzino.');}
  else{const r=Sim.callFest(b.id);if(!r.ok)toast(r.msg,true);}
  refreshSel();});
// v37: addobbi della festa di paese (pali con ghirlande, tavoli col cibo, catasta di legna, falò)
function mountFest(e){
  const g=new THREE.Group(),pile=new THREE.Group(),bunt=new THREE.Group(),tables=new THREE.Group(),food=new THREE.Group(),fire=new THREE.Group();
  const P=[[-2.7,-2.7],[2.7,-2.7],[2.7,2.7],[-2.7,2.7]],cols=[MAT.red,MAT.flower2,MAT.blue,MAT.cloth,MAT.leaf2];
  for(const [x,z] of P)cyl(g,.07,.07,2.4,6,MAT.timber,x,1.2,z);
  for(let s=0;s<4;s++){const [x0,z0]=P[s],[x1,z1]=P[(s+1)%4];
    for(let k=1;k<9;k++){const t=k/9;bx(bunt,.22,.3,.03,cols[(k+s)%5],x0+(x1-x0)*t,2.2-Math.sin(t*Math.PI)*.35,z0+(z1-z0)*t,s%2?Math.PI/2:0);}}
  for(const [x,z] of [[-2.2,.0],[2.2,.0]]){
    bx(tables,.6,.08,1.6,MAT.timber,x,.55,z+.8);
    for(const [lx,lz] of [[-.25,.05],[.25,.05],[-.25,1.55],[.25,1.55]])bx(tables,.08,.5,.08,MAT.logD,x+lx,.27,z+lz);
    [MAT.grain,MAT.carrot,MAT.egg,MAT.meatM,MAT.flour,MAT.veg].forEach((m,i)=>bx(food,.18,.12,.18,m,x+(i%2?.14:-.14),.65,z+.25+((i/2)|0)*.45));
  }
  for(let i=0;i<5;i++)cyl(pile,.13,.13,1.1,6,MAT.log,-2.3,.15+((i/3)|0)*.24,-1.4+(i%3)*.26-((i/3)|0)*.13,0,Math.PI/2);
  pile.position.set(0,0,0);
  cyl(fire,.5,.6,.15,8,MAT.stoneD,2.3,.08,-1.4);
  for(let k=0;k<3;k++){const l=cyl(fire,.07,.07,.8,6,MAT.logD,2.3,.3,-1.4,0,Math.PI/2);l.rotation.y=k*1.05;}
  const flame=cone(fire,.3,.9,7,MAT.fire,2.3,.7,-1.4,0);
  if(e.b.type==='keep'){g.position.set(0,0,6.3);g.scale.set(1.5,1.5,1.5);} // v207: nel cortile, davanti al portale del Mastio
  g.add(bunt,tables,food,pile,fire);e.root.add(g);e.fest={g,pile,bunt,tables,food,fire,flame};
}
function animFest(e){
  const b=e.b,f=b.fest,st=f?f.st:'';
  if(!e.fest){if(!st||b.state!=='done')return;mountFest(e);}
  const F=e.fest,show=st==='prep'||st==='ready'||st==='on'||(st==='cool'&&S.t<f.glowT);
  F.g.visible=show;if(!show)return;
  const prog=st==='prep'?Math.min(1,(S.t-f.t0)/(f.due-f.t0)):1,N0=Sim.FEST.need;
  F.pile.visible=st==='prep'||st==='ready';F.pile.scale.setScalar(.3+.7*Math.min(1,f.have.wood/N0.wood));
  F.bunt.visible=prog>=.5;F.tables.visible=prog>=.7;
  F.food.visible=prog>=.7&&f.have.food>0;F.food.scale.setScalar(.4+.6*Math.min(1,f.have.food/N0.food));
  F.fire.visible=st==='on';
  if(st==='on')F.flame.scale.set(1+.15*Math.sin(clock*13),1+.3*Math.sin(clock*9+1),1+.15*Math.sin(clock*11));
}

// v156: grafica del contenuto di Magazzini e Granai: nel cortile compaiono cumuli, sacchi e casse delle merci davvero stoccate (più merce = cumulo più grande)
// slot dentro all'edificio (x,z) e quota del pavimento: Magazzino 4x2 a terra, Granaio 2x3 sul tavolato
const YARD_SPOT={
  store:{y:.1,sc:.52,pts:[[-1.05,-.6],[-.35,-.6],[.35,-.6],[1.05,-.6],[-1.05,.6],[-.35,.6],[.35,.6],[1.05,.6]]},
  granary:{y:.63,sc:.46,pts:[[-.6,-.75],[.6,-.75],[-.6,0],[.6,0],[-.6,.75],[.6,.75]]}
};
const YARD_KIND={wood:['log',MAT.log],stone:['block',MAT.stoneD],iron:['bar',MAT.iron],bars:['bar',MAT.iron],planks:['plank',MAT.timber],
  clay:['block',MAT.tile],bricks:['block',MAT.tile],lime:['sack',MAT.cream],salt:['sack',MAT.cream],grain:['sack',MAT.grain],flour:['sack',MAT.flour],
  bread:['crate',MAT.hay],fish:['crate',MAT.fishM],meat:['crate',MAT.meatM],cloth:['bolt',MAT.cloth],clothes:['bolt',MAT.cloth],rope:['log',MAT.hay],
  charcoal:['block',MAT.logD],tools:['bar',MAT.rust||MAT.iron]};
function yardItem(g,kind,mat,i){
  const c=i%3,r=(i/3)|0,x=(c-1)*.5,z=(r-.5)*.5;
  if(kind==='log')cyl(g,.13,.13,.9,6,mat,x*.8,.14+(r%2)*.24,z*.4,0,Math.PI/2);
  else if(kind==='block')bx(g,.42,.3,.42,mat,x,.15+(r%2)*.3,z,.2*i);
  else if(kind==='bar')bx(g,.7,.1,.14,mat,x*.4,.07+r*.11,z*.5,0);
  else if(kind==='plank')bx(g,.9,.07,.34,mat,x*.2,.04+i*.08,z*.2,0);
  else if(kind==='sack')sph(g,.27,mat,x,.22+(r%2)*.1,z,1,.8,1);
  else if(kind==='bolt')cyl(g,.14,.14,.6,8,mat,x,.16+(r%2)*.28,z*.4,0,Math.PI/2);
  else{bx(g,.42,.28,.42,MAT.timber,x,.14+(r%2)*.28,z,0);bx(g,.34,.06,.34,mat,x,.3+(r%2)*.28,z,0);}
}
function animYard(e,dt){
  const b=e.b;if(b.state!=='done'||!(b.type==='granary'||(b.type==='store'&&!b.center)))return;
  if(Math.hypot(e.root.position.x-cam.x,e.root.position.z-cam.z)>60+cam.dist*1.5){if(e.yard)e.yard.g.visible=false;return;}
  if(!e.yard){const g=new THREE.Group();e.root.add(g);e.yard={g,t:0,sig:'',spots:[]};}
  const Y=e.yard;Y.g.visible=true;Y.t-=dt;if(Y.t>0)return;Y.t=.8;
  const SP=YARD_SPOT[b.type],si=Sim.storeInfo(b),items=si.pol.filter(p=>p.held>0).sort((a,c)=>c.held-a.held).slice(0,SP.pts.length);
  const sig=items.map(p=>p.k+Math.min(6,Math.ceil(p.held/Math.max(1,p.max)*6))).join(',');
  if(sig===Y.sig)return;Y.sig=sig;
  while(Y.g.children.length)Y.g.remove(Y.g.children[0]);
  items.forEach((p,si2)=>{const sp=SP.pts[si2],[kind,mat]=YARD_KIND[p.k]||['crate',MAT.timber];
    const n=Math.max(1,Math.min(6,Math.ceil(p.held/Math.max(1,p.max)*6))),g=new THREE.Group();
    for(let i=0;i<n;i++)yardItem(g,kind,mat,i);
    g.position.set(sp[0],SP.y,sp[1]);g.scale.setScalar(SP.sc);Y.g.add(g);});
}
const EDICTS=[
  {k:'noUpgrade',ic:'🏚️',t:'Vieta l\'avanzamento delle Case',d:'Le famiglie non potranno più migliorare la propria casa: i livelli restano come sono.',fx:'Utile per tenere basso il livello del borgo.'},
  {k:'noImmig',ic:'🚧',t:'Blocca l\'immigrazione',d:'I viandanti non si fermeranno più in paese e nessun nuovo abitante arriverà da fuori.',fx:'La popolazione crescerà solo con le nascite.'},
  {k:'birthBonus',ic:'👶',t:'Incentivo alle nascite',d:'Le famiglie con una coppia in salute hanno figli più spesso: la comunità promette doni e aiuto ai genitori.',fx:'Più bambini = più bocche da sfamare e più legna da scaldare.'},
  {k:'schoolMandatory',ic:'📖',t:'Istruzione obbligatoria',d:'I bambini dai 6 anni frequentano la scuola anche il pomeriggio e imparano più in fretta.',fx:'Meno aiuto in giardino, ma più persone istruite. Serve una scuola con maestro.'},
  {k:'quarantine',ic:'🚷',t:'Quarantena',d:'Si chiudono porte e mercati: niente viandanti né nuovi arrivi, niente banchi e baratti. Il contagio rallenta molto.',fx:'Il commercio si ferma finché resta in vigore.'},
  {k:'court',ic:'⚖️',t:'Corte del villaggio e gogna',d:'Il siniscalco giudica le liti in piazza: i litigiosi e i brontoloni pagano una multa di 1 argento al giorno e la gogna ne attenua gli effetti sul vicinato.',fx:'Meno attriti tra i vicini, ma tutti stanno un po\' più a disagio.'},
  {k:'banalities',ic:'🥖',t:'Banalità del forno e del mulino',d:'Chi usa il mulino e il forno del borgo paga un canone alla cassa: 4 argenti al giorno per ogni mulino e 3 per ogni forno con addetti.',fx:'Entrate sicure, ma la gente ne è scontenta.'},
  {k:'hosting',ic:'🛏️',t:'Ospitalità obbligatoria',d:'Ogni casa deve accogliere un adulto in più oltre ai suoi posti: chi non trova casa viene ospitato da una famiglia.',fx:'Meno gente senza tetto. Gli ospiti restano legati alla loro famiglia: se non la raggiungono in pochi giorni perdono felicità, e anche chi li ospita a lungo ne perde.'},
  {k:'woodDuty',ic:'🪵',t:'Obbligo di legna da ardere',d:'Ogni famiglia deve tenere in casa il doppio della scorta di legna e comprarla al mercato in ogni stagione; le case col giardino della legna ne tengono fino a 32.',fx:'Case più calde e sane, ma i giardini rendono un po\' meno.'}];
// v158: udienza dal Re: la fama si spende in benefici
function graceHtml(){
  if(!Sim.regnoInfo().story)return '';
  const L=Sim.graceList();
  return '<div class="edC lock"><div class="ic">👑</div><div><b>Udienza dal Re</b><span class="d">La fama che il borgo si è guadagnato aiutando i paesi vicini si spende qui: il Re concede un beneficio ogni '+Math.round(Sim.GRACE_CD/Sim.DAY)+' giorni al massimo. Fama: <b>'+(S.fame|0)+'</b>. Spenderla riduce anche il bonus di famiglie in arrivo.</span></div></div>'
    +L.map(g=>`<div class="edC${g.ok?' on':''}"><div class="ic">🎁</div><div><b>${esc(g.t)} <small>· ${g.cost} di fama</small></b><span class="d">${esc(g.fx)}</span>${g.ok?'':`<span class="fx">${esc(g.why)}</span>`}</div><button class="btn" type="button" data-grace="${g.k}"${g.ok?'':' disabled'}>Chiedi</button><div class="seal">✠</div></div>`).join('');
}
function renderEdicts(){
  const E=S.edicts||{},inf=Sim.regnoInfo();
  $('edList').innerHTML=EDICTS.map(e=>{
    const pid='e_'+e.k,q=Sim.PROJ.some(x=>x.id===pid)?Sim.projectState(pid):null;
    if(q&&!q.owned){
      const why=q.locked?`Il Re concede questo editto al titolo di ${esc(Sim.RANK_NAMES[q.rank])}`:q.need.length?`Prima serve: ${q.need.map(prName).join(', ')}`:'Puoi acquistarlo nell\'albero dei progetti';
      return `<div class="edC lock"><div class="ic">🔒</div><div><b>${e.t}</b><span class="d">${e.d}</span><span class="fx">${why}.</span></div><button class="btn" type="button" data-edp="${pid}">Nell'albero</button><div class="seal">✠</div></div>`;
    }
    return `<div class="edC${E[e.k]?' on':''}"><div class="ic">${e.ic}</div><div><b>${e.t}</b><span class="d">${e.d}</span><span class="fx">${E[e.k]?'In vigore · ':''}${e.fx}</span></div><button class="btn" type="button" data-ed="${e.k}">${E[e.k]?'Ritira':'Emana'}</button><div class="seal">✠</div></div>`;
  }).join('')+graceHtml()+(inf.story?'<div class="edC lock"><div class="ic">🏛️</div><div><b>Gli altri editti</b><span class="d">Si sbloccano nell\'albero dei progetti del Re (🏛️), ramo «Editti del Re». Il divieto di avanzamento delle case e il blocco dell\'immigrazione sono sempre a tua disposizione.</span></div></div>':'');
}
function openEdicts(v){$('edicts').hidden=!v;$('edictBtn').classList.toggle('on',!!v);if(v)renderEdicts();}
$('edictBtn').addEventListener('click',()=>openEdicts($('edicts').hidden));
$('edClose').addEventListener('click',()=>openEdicts(false));
$('edicts').addEventListener('click',ev=>{if(ev.target===$('edicts')){openEdicts(false);return;}const gp=ev.target.closest&&ev.target.closest('[data-edp]');if(gp){openEdicts(false);prSel=gp.getAttribute('data-edp');openProjects(true);return;}const bt=ev.target.closest&&ev.target.closest('[data-ed]');if(!bt)return;const k=bt.getAttribute('data-ed');const on=!(S.edicts&&S.edicts[k]);if(!Sim.setEdict(k,on)){toast('Questo editto non è ancora tuo: compralo tra i Progetti del Re (🏛️).',true);return;}const e=EDICTS.find(x=>x.k===k);toast(on?`Editto emanato: ${e.t}`:`Editto ritirato: ${e.t}`);renderEdicts();});
$('edicts').addEventListener('click',ev=>{const bt=ev.target.closest&&ev.target.closest('[data-grace]');if(!bt)return;const r=Sim.askGrace(bt.getAttribute('data-grace'));toast(r.msg,!r.ok);renderEdicts();});
addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!$('edicts').hidden)openEdicts(false);});

// ---------- commercio: registro delle rotte (v44) ----------
let tradeCache='',tradeSetOpen=false;
const TDIR={w:'⬅',n:'⬆',e:'➡',s:'⬇'};
const tgood=(k,q,p)=>`${Sim.TGN[k]}${q?' ×'+q:''}${p?' ('+p+')':''}`;
// v179.2: ogni merce è un gettone con icona, nome e prezzo; in ordine di valore, quelle più pregiate per prime
const tprices=(o,cls)=>Object.keys(o).sort((a,b)=>o[b]-o[a]).map(k=>`<span class="trChip ${cls}${o[k]>=12?' rich':''}" title="${Sim.TGN[k]}: ${o[k]} denari al pezzo"><svg class="tgi" viewBox="0 0 32 32" aria-hidden="true">${ICG[GOODIC[k]]||ICG.chest}</svg>${Sim.TGN[k]}<b>${o[k]}</b></span>`).join('');
const tierStars=n=>'<span class="trTier" title="Livello del paese: più è alto, più compra merci pregiate e meglio paga">'+'★'.repeat(n)+'<i>'+'★'.repeat(4-n)+'</i></span>';
const daysTxt=sec=>{const d=sec/Sim.DAY;return d<0.5?'poche ore':d<1.5?'circa 1 giorno':'circa '+Math.round(d)+' giorni';};
function tradeRule(){
  const K=Sim.T_KEEP,T=Sim.T_TARGET;
  return `Il paese vende ciò che supera la scorta da tenere (legno ${K.wood}, pietra ${K.stone}, ferro ${K.iron}, assi ${K.planks}; per cibo, attrezzi e abiti il fabbisogno delle case più ${K.tools}-${K.bread} pezzi) e compra ciò che manca (legno sotto ${T.wood}, pietra ${T.stone}, ferro ${T.iron}, assi ${T.planks} e solo con una falegnameria; attrezzi, pane, tessuto e abiti per gli scaffali della merceria, pesce e carne per le case secondo il bisogno). Le scelte che fai in «Cosa commerciare» hanno la precedenza su queste regole. Al massimo ${Sim.VISIT_CAP} pezzi per merce a visita, e spende al massimo metà della cassa.`;
}
// v190: «Cosa commerciare»: per ogni merce il giocatore può indicare da che quantità vendere e fino a quale comprare; senza scelta decide il paese
const trStep=(v,up)=>{const a=up?v:v-1;return a>=50?10:a>=10?5:1;};
function trCtl(g,d,cfg,def,can){
  if(!can)return '<span class="trNo">—</span>';
  const v=cfg[d],lab=v===null?`<b class="auto" title="Decide il paese (${d==='sell'?'vende sopra':'compra fino a'} ${def})">auto ${def}</b>`:v===-1?'<b class="no">mai</b>':`<b class="set">${v}</b>`;
  const at=`data-tg="${g}" data-td="${d}"`;
  return `<span class="trCt"><button type="button" ${at} data-ta="-" title="Meno">−</button>${lab}<button type="button" ${at} data-ta="+" title="Più">+</button><button type="button" ${at} data-ta="auto" title="Torna all'automatico"${v===null?' disabled':''}>⟲</button></span>`;
}
function tradeSetHtml(){
  const goods=Sim.tradeGoodsAll(),T=Object.values(Sim.TOWNS);
  const buyer=k=>T.some(t=>k in t.buys),seller=k=>T.some(t=>k in t.sells);
  const nSet=goods.filter(k=>{const c=Sim.tradeSetGet(k);return c.sell!==null||c.buy!==null;}).length;
  let h=`<div class="trSet"><button class="btn${tradeSetOpen?'':' off'}" type="button" data-tset="1">Cosa commerciare: ${nSet?nSet+' scelte tue':'tutto automatico'} ${tradeSetOpen?'▲':'▼'}</button>`;
  if(tradeSetOpen){
    const ord=goods.sort((a,b)=>(seller(b)?1:0)-(seller(a)?1:0)||Sim.TGN[a].localeCompare(Sim.TGN[b]));
    h+=`<p class="trRule">Per ogni merce scrivi tu da quanti pezzi il paese <b>vende</b> (tiene almeno quel numero) e fino a quanti <b>compra</b>. «auto» lascia decidere al paese; «mai» la esclude; ⟲ torna all'automatico. Per cibo, attrezzi e abiti il fabbisogno delle case resta sempre da parte.</p><div class="trSetG"><div class="h"></div><div class="h">In scorta</div><div class="h">Vendi sopra</div><div class="h">Compra fino a</div>`;
    for(const k of ord){
      const c=Sim.tradeSetGet(k),own=Math.floor(S.stock[k]||0);
      h+=`<div class="n"><svg class="tgi" viewBox="0 0 32 32" aria-hidden="true">${ICG[GOODIC[k]]||ICG.chest}</svg>${Sim.TGN[k]}</div><div class="q">${own}</div><div>${trCtl(k,'sell',c,c.keep,buyer(k))}</div><div>${trCtl(k,'buy',c,c.target,seller(k))}</div>`;
    }
    h+='</div>';
  }
  return h+'</div>';
}
function renderTrade(force){
  if($('trade').hidden)return;
  const st=Sim.tradeStatus(),O=S.tradeOpt,live=Sim.guests().filter(g=>g.caravan);
  const hasHub=[...Sim.buildings().values()].some(b=>(b.type==='mercery'||b.type==='store')&&b.state==='done');
  let h=`<div class="trTop"><div class="trPurse">Denari in cassa: <b>${Sim.money(S.coins)}</b></div><div class="trOpt"><button class="btn${O.sell?'':' off'}" type="button" data-topt="sell">Vendi eccedenze: ${O.sell?'sì':'no'}</button><button class="btn${O.buy?'':' off'}" type="button" data-topt="buy">Compra il necessario: ${O.buy?'sì':'no'}</button></div></div>`;
  {const ts=Sim.taxStats();h+=`<p class="trRule">${ts.payer==='king'?'Gli stipendi li paga il Re finché il paese non diventa una Città; poi li paga la cassa del paese.':'Gli stipendi li paga la cassa del paese.'} Stipendi di ieri: ${Sim.money(ts.bill)}${ts.owed?` · arretrati dovuti alle famiglie: ${Sim.money(ts.owed)}`:''} · tasse di una settimana: ${Sim.money(ts.weekly)}.</p>`;}
  {const R=S.taxRate||'normal',N={low:'Bassa',normal:'Normale',high:'Alta'},D={low:'tasse ridotte, gli abitanti sono un po\' più contenti',normal:'copre circa i 3/4 degli stipendi',high:'tasse doppie: più entrate, ma gli abitanti sono scontenti e rinunciano a migliorare la casa'};
    h+=`<div class="trTax"><b>Aliquota delle tasse</b> `+['low','normal','high'].map(k=>`<button class="btn${R===k?'':' off'}" type="button" data-trate="${k}" title="${Sim.TAX_RATES[k].join(', ')} d'argento a settimana per livello">${N[k]}</button>`).join('')+` <small>${D[R]}</small></div>`;
    const fc=Sim.taxForecast(),rows=(S.ledger&&S.ledger.rows)||[];
    h+=`<div class="trLedger"><h4>Bilancio settimanale della cassa</h4><p class="trRule">Previsione: tasse attese ${Sim.money(fc.expect)} a settimana contro stipendi per ${Sim.money(fc.wages)}${fc.cover!==null?` (copertura ${Math.round(fc.cover*100)}%)`:''}.</p>`+(rows.length?`<table><tr><th>Sett.</th><th>Tasse</th><th>Commercio</th><th>Stipendi</th><th>Altre spese</th><th>Saldo</th></tr>`+rows.map(r=>`<tr><td>${r.wk}</td><td>+${r.tax}</td><td>+${r.trade-r.spent}</td><td>−${r.wages}</td><td>−${r.buy+r.hired+Math.max(0,-r.other)}</td><td><b>${r.net>=0?'+':'−'}${Math.abs(r.net)}</b></td></tr>`).join('')+`</table>`:'<p class="trRule">Il primo bilancio arriva dopo una settimana.</p>')+`</div>`;}
  h+=tradeSetHtml();
  h+=`<p class="trRule">${tradeRule()}</p>`;
  if(!st.ok)h+=`<div class="trWarn">${esc(st.why)}</div>`;
  h+=Sim.ROUTE_IDS.map(id=>{
    const T=Sim.TOWNS[id],r=S.routes.find(x=>x.id===id);
    let state='';
    if(r.open){
      const coming=live.some(g=>g.route===id);
      state=`<span class="fx">Rotta aperta · ${r.visits} visite · incassati ${r.earned} · spesi ${r.spent} · `+(!st.ok?'carovane ferme':coming?'una carovana è in arrivo':r.blocked?'la carovana non trova la strada fino alla Merceria: libera un passaggio dal bordo della mappa':'prossima carovana tra '+daysTxt(r.next))+`</span>`;
    }else state=`<span class="fx">${hasHub?`Rotta chiusa: per aprirla servono ${Sim.routeCostTxt(T)}.`:'Rotta chiusa: serve prima un Magazzino.'}</span>`;
    const btn=r.open?'':`<button class="btn" type="button" data-route="${id}" title="Costo: ${Sim.routeCostTxt(T)}">Apri · ${T.mat?Sim.routeCostTxt(T):Sim.money(T.cost)}</button>`;
    return `<div class="edC${r.open?' on':''}"><div class="ic">${TDIR[id]}</div><div><b>${T.name} <small>· a ${T.side}</small> ${tierStars(T.tier)}</b><span class="d">${T.desc}</span><div class="trP"><em class="in">Ti vende</em><div class="trG">${tprices(T.sells,'sell')}</div></div><div class="trP"><em class="out">Ti compra</em><div class="trG">${tprices(T.buys,'buy')}</div></div>${state}</div>${btn}<div class="seal">✠</div></div>`;
  }).join('');
  const lg=(S.tlog||[]).slice(0,8);
  h+=`<div class="trLog"><h4>Ultime carovane · incassati ${S.trade.sold} · spesi ${S.trade.bought}</h4>`+(lg.length?lg.map(e=>{const T=Sim.TOWNS[e.route];
    const sv=e.sold.length?'vendute: '+e.sold.map(x=>tgood(x.k,x.q,x.p)).join(', ')+' = +'+e.earned:'',bg=e.bought.length?'comprate: '+e.bought.map(x=>tgood(x.k,x.q,x.p)).join(', ')+' = −'+e.spent:'';
    return `<div><b>${T.name}</b> · ${Sim.dateStr(e.t)} — ${[sv,bg].filter(Boolean).join(' · ')||'nessuno scambio'}</div>`;}).join(''):'<div>Nessuna carovana è ancora passata.</div>')+`</div>`;
  if(force||h!==tradeCache){tradeCache=h;$('trList').innerHTML=h;}
}
function taxHtml(b){
  const tx=Sim.taxOf(b.level),left=Number.isFinite(b.taxT)?b.taxT:Sim.TAX_WEEK;
  const st=!Sim.taxActive()?`riscuote il Centro cittadino: ogni ${Sim.CENTER_WEEK} giorni il ${Math.round(Sim.CENTER_SHARE*100)}% del dovuto, più veloce e completo con un ufficio delle tasse`:(left>0?`prossima visita dell'esattore fra ${Math.ceil(left)} giorni`:'in attesa dell\'esattore');
  const lt=b.lastTax?` · ultima: ${Sim.money(b.lastTax.pay)} su ${Sim.money(b.lastTax.due)}`:'';
  return `<div>Tassa: ${Sim.money(tx)} a settimana (${st})${lt}</div>`+((b.owed|0)>0&&Sim.wagePayer()==='town'?`<div>La cassa del paese le deve ${Sim.money(b.owed)} di stipendi: la famiglia è scontenta.</div>`:'')+(b.noUp?'<div>La famiglia non vuole migliorare la casa: la tassa sarebbe troppo alta.</div>':'');
}
function openTrade(v){$('trade').hidden=!v;$('tradeBtn').classList.toggle('on',!!v);if(v)renderTrade(true);}
$('tradeBtn').addEventListener('click',()=>openTrade($('trade').hidden));
$('trClose').addEventListener('click',()=>openTrade(false));
{const el=$('chipCoins');el.addEventListener('click',()=>openTrade(true));el.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();ev.stopPropagation();openTrade(true);}});}
$('trade').addEventListener('click',ev=>{
  if(ev.target===$('trade')){openTrade(false);return;}
  const rt=ev.target.closest&&ev.target.closest('[data-route]');
  if(rt){const res=Sim.unlockRoute(rt.getAttribute('data-route'));toast(res.msg,!res.ok);renderTrade(true);return;}
  const tr=ev.target.closest&&ev.target.closest('[data-trate]');
  if(tr){Sim.setTaxRate(tr.getAttribute('data-trate'));renderTrade(true);return;}
  const op=ev.target.closest&&ev.target.closest('[data-topt]');
  if(op){const k=op.getAttribute('data-topt');Sim.setTradeOpt(k,!S.tradeOpt[k]);renderTrade(true);return;}
  if(ev.target.closest&&ev.target.closest('[data-tset]')){tradeSetOpen=!tradeSetOpen;renderTrade(true);return;}
  const tg=ev.target.closest&&ev.target.closest('[data-tg]');
  if(tg&&!tg.disabled){
    const g=tg.getAttribute('data-tg'),d=tg.getAttribute('data-td'),a=tg.getAttribute('data-ta'),c=Sim.tradeSetGet(g);
    const cur=c[d],base=cur===null?(d==='sell'?c.keep:c.target):cur;
    if(a==='auto')Sim.setTradeGood(g,d,null);
    else if(a==='+')Sim.setTradeGood(g,d,cur===-1?0:Math.min(Sim.TRADE_MAX,base+trStep(base,true)));
    else Sim.setTradeGood(g,d,cur===-1?-1:base<=0?-1:Math.max(0,base-trStep(base,false)));
    renderTrade(true);
    return;
  }
});
addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!$('trade').hidden)openTrade(false);});

// ---------- v171: Libro del Borgo, guida con ricerca ----------
// Voci scritte a mano per i temi che attraversano più edifici (i numeri sono quelli di sim.js: se cambiano le regole vanno aggiornati qui)
// e, in automatico, una voce per ogni edificio o zona, ricavata dai testi del gioco (TOOLS), con costo e progetto da sbloccare.
const LIBRO_TEMI=[
  {t:'Conserve: come si fanno',k:'conserve conserva conservare conservazione salumi salume sotto sale affumicato affumicatura carne selvaggina pesce marmellata marmellate frutta candita inverno scorte dispensa macellaio affumicatoio conservificio botte botti',
   h:`<p>Le conserve sono cibo di scorta: sfamano le case quando manca il cibo fresco, soprattutto d'inverno, e i mercanti le pagano bene. Si fanno <b>solo con l'eccedenza</b>: ai Granai resta una riserva fresca (6 tra carne e selvaggina, 6 pesci) e le conserve nascono da quello che avanza.</p>
<ul>
<li><b>Carne e selvaggina → Bottega del macellaio.</b> 2 tra selvaggina e carne (prima si usa la selvaggina) + 1 sale danno 4 conserve, più qualche pelle e un po' di sego. Lavora quando nei Granai ci sono almeno 8 tra carne e selvaggina.</li>
<li><b>Pesce → Affumicatoio.</b> 2 pesci + 1 sale + 1 legno danno 4 conserve. Servono almeno 8 pesci nei Granai e 20 legni di scorta. Il fumo richiede un comignolo, per questo si costruisce con i mattoni.</li>
<li><b>Frutta e miele → Conservificio.</b> 2 frutta + 1 miele danno 3 conserve di frutta (marmellate e frutta candita). Non servono né sale né legna. Si sblocca dopo Frutteto e Apiario (Campi e cibo, titolo 6).</li>
<li><b>Latte → formaggio e burro:</b> sono cibi di scorta come le conserve (voce «Formaggio, burro e stagionati»).</li>
</ul>
<p><b>Cosa serve a monte.</b> Il sale della Salina (voce «Sale») per carne e pesce. Carne e selvaggina dai cacciatori, pesce dai pescatori, frutta dal Frutteto, miele dall'Apiario. Una botte del Bottaio fa rendere di più macellaio e affumicatoio: ne usano una per ciclo, se c'è.</p>
<p><b>Quanto durano.</b> Le conserve di frutta non marciscono; la frutta fresca sì (4% al giorno, di più d'estate). Le conserve di carne e pesce durano a lungo. In ogni caso il magazzino ne tiene al massimo 40: quando è pieno i laboratori aspettano.</p>
<p class="lbF">Se un laboratorio non parte, selezionalo con Osserva: il pannello dice cosa manca (materia prima, sale, posto nei Granai o addetti). Le scorte si vedono nelle schede Cibo e Risorse, in alto.</p>`},
  {t:'Formaggio, burro e stagionati',k:'formaggio formaggi latte caseificio burro burrificio grotta stagionatura stagionato stagionati ovile pecore pastori sale',
   h:`<p>Sono cibi di scorta come le conserve: tutti vogliono sale e il latte degli ovili.</p>
<ul>
<li><b>Caseificio.</b> Serve un ovile con i pastori vicino. 2 latte + 1 sale danno 2 formaggi (massimo 30 nei Granai).</li>
<li><b>Grotta di stagionatura</b> (Campi e cibo, titolo 6, dopo il caseificio). 3 formaggi + 1 sale diventano 3 formaggi stagionati, che saziano di più. Lavora quando nei Granai ci sono almeno 7 formaggi (4 restano di riserva); il ciclo è più lungo.</li>
<li><b>Burrificio</b> (Campi e cibo, titolo 6, dopo il caseificio). 2 latte + 1 sale danno 2 burro salato (massimo 30).</li>
</ul>`},
  {t:'Sale',k:'sale salina saline salare salatura vasche evaporazione',
   h:`<p>Il sale serve a macellaio, affumicatoio, caseificio, grotta di stagionatura e burrificio: senza sale non nascono le conserve di carne e pesce, né formaggio e burro.</p>
<ul>
<li><b>Salina.</b> Si costruisce sulla riva di un lago o di un fiume. Ogni addetto porta 3 sale ogni 8 secondi circa.</li>
<li>Il magazzino del sale tiene al massimo 40: quando è pieno la salina aspetta.</li>
</ul>`},
  {t:'Cibo: cosa mangiano le famiglie',k:'cibo mangiare mangiano fame affamati affamato scorte dispensa varieta carestia inverno granai',
   h:`<p>Ogni famiglia mangia prima il cibo fresco della sua dispensa. Gli abitanti stanno meglio se mangiano cibi diversi (carne, pesce, ortaggi, selvaggina, bacche, uova, pane…).</p>
<p>Quando in casa non c'è più cibo fresco, la famiglia prende dai Granai un pezzo alla volta, in quest'ordine: dolci, frutta, conserve di frutta, burro, conserve di carne e pesce, formaggio, miele, formaggio stagionato.</p>
<p>Per non patire la fame d'inverno, quando la frutta non matura e i campi riposano, servono scorte che durano: conserve, formaggio, burro.</p>
<p class="lbF">La scheda Cibo (in alto) mostra cosa c'è nei Granai e cosa nelle case.</p>`}
];
const libNorm=s=>String(s==null?'':s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const libStem=w=>w.length>4?w.replace(/[aeio]$/,''):w; // conserva/conserve, pesce/pesci/pescatore
const LIB_STOP=new Set('come si fa fanno fare faccio il lo la le gli un una uno di del della delle dei degli per con che cosa cos ed al alla in da dove quando quanto quale quali mi ti ci non sono'.split(' '));
let libroCache=null;
function libroEntries(){
  if(libroCache)return libroCache;
  const out=LIBRO_TEMI.map(e=>({...e,tema:true,tag:'Guida',txt:e.h.replace(/<[^>]+>/g,' ')}));
  for(const t of TOOLS){
    if(!t.hint||t.id==='select')continue;
    const b=BT[t.id];
    out.push({id:t.id,t:t.label,k:'',tag:b?'Edificio':(t.dt!==undefined||t.nc!==undefined)?'Zona':'Strumento',txt:t.hint,cost:b&&b.cost||null,proj:Sim.PROJ.find(q=>q.id===t.id)||null});
  }
  for(const e of out){e.tn=libNorm(e.t);e.kn=libNorm(e.k);e.hay=e.tn+' '+e.kn+' '+libNorm(e.txt);}
  libroCache=out;return out;
}
function libroSearch(q){
  const all=libroEntries();
  const ws=libNorm(q).split(/[^a-z0-9]+/).filter(w=>w.length>=2&&!LIB_STOP.has(w)).map(libStem);
  if(!ws.length)return all.filter(e=>e.tema).concat(all.filter(e=>!e.tema).sort((a,b)=>a.t.localeCompare(b.t,'it')));
  const score=(e,need)=>{let n=0,s=e.tema?3:0;for(const w of ws){if(e.hay.includes(w)){n++;if(e.tn.includes(w))s+=10;if(e.kn.includes(w))s+=4;}}return n>=need?s+n*20:-1;};
  let res=all.map(e=>[score(e,ws.length),e]).filter(r=>r[0]>=0);
  if(!res.length&&ws.length>1)res=all.map(e=>[score(e,1),e]).filter(r=>r[0]>=0); // frase lunga: basta una parola
  res.sort((a,b)=>b[0]-a[0]||a[1].t.localeCompare(b[1].t,'it'));
  return res.map(r=>r[1]);
}
function libroBody(e){
  if(e.h)return e.h;
  let h=`<p>${esc(e.txt)}</p>`;
  const nm=k=>k==='coins'?'denari':k==='favors'?'Favori':(STKNAME[k]||k).toLowerCase();
  const list=o=>Object.entries(o).map(([k,v])=>`${nm(k)} ${v}`).join(', ');
  // v172.6: costo reale adesso (senza Magazzino le assi si pagano in legno), non quello base
  const cost=BT[e.id]?Object.fromEntries(Object.entries(Sim.costOf(e.id)).filter(([k,v])=>v)):e.cost;
  if(cost&&Object.keys(cost).length)h+=`<p><b>Costo di costruzione:</b> ${esc(list(cost))}.</p>`;
  if(e.proj){
    const br=Sim.BRANCHES.find(x=>x.id===e.proj.br),own=Sim.owns(e.id);
    const req=(e.proj.req||[]).map(id=>{const t=TOOLS.find(x=>x.id===id);return '«'+(t?t.label:id)+'»';});
    h+=`<p><b>Progetto del Re:</b> ${own?'già tuo':'da comprare tra i Progetti del Re (🏛️)'} · ${br?esc(br.n)+', ':''}titolo ${e.proj.rank}${req.length?', dopo '+esc(req.join(' e ')):''}${e.proj.cost&&!own?` · prezzo: ${esc(list(e.proj.cost))}`:''}.</p>`;
  }
  return h;
}
function renderLibro(){
  const q=($('libroQ').value||'').trim(),r=libroSearch(q),shown=r.slice(0,40);
  $('libroN').textContent=q?(r.length?`${r.length} ${r.length===1?'voce':'voci'}${r.length>shown.length?' (le prime '+shown.length+')':''}`:''):`${r.length} voci · scrivi per cercare`;
  $('libroList').innerHTML=shown.length?shown.map((e,i)=>`<details class="lbC${e.tema?' tema':''}"${q&&(shown.length<=3||(i===0&&e.tema))?' open':''}><summary>${esc(e.t)}<small>${e.tag}</small></summary><div class="lbB">${libroBody(e)}</div></details>`).join(''):`<p style="text-align:center;opacity:.75">Nessuna voce trovata. Prova con una sola parola: un cibo, un mestiere o il nome di un edificio.</p>`;
}
function openLibro(v,q){
  $('libro').hidden=!v;$('libroBtn').classList.toggle('on',!!v);
  if(!v)return;
  if(q!==undefined)$('libroQ').value=q;
  renderLibro();
  if(!document.body.classList.contains('touch')){try{$('libroQ').focus();}catch(e){}} // su touch la tastiera coprirebbe l'elenco
}
$('libroBtn').addEventListener('click',()=>openLibro($('libro').hidden));
$('libroClose').addEventListener('click',()=>openLibro(false));
$('libroQ').addEventListener('input',renderLibro);
$('libro').addEventListener('click',ev=>{if(ev.target===$('libro'))openLibro(false);});
addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!$('libro').hidden)openLibro(false);});
// i pulsanti «📖 …» dentro le schede (data-libro="cosa cercare") aprono il Libro già filtrato
document.addEventListener&&document.addEventListener('click',ev=>{
  const lb=ev.target&&ev.target.closest&&ev.target.closest('[data-libro]');if(!lb)return;
  if(popOpen)closePop();openLibro(true,lb.getAttribute('data-libro'));
});
$('zSet').addEventListener('click',()=>{const b=selB();if(!b)return;zoneEdit=zoneEdit===b.id?null:b.id;if(zoneEdit)toast(document.body.classList.contains('touch')?'Tocca la mappa dove vuoi il centro della zona di lavoro. Ritocca il pulsante per annullare.':'Clicca sulla mappa il centro della zona di lavoro. Tasto destro per annullare.');refreshSel();});
$('zMinus').addEventListener('click',()=>{const b=selB();if(!b)return;const r=(b.zone?b.zone.r:(b.type==='forester'?72:39))-6;Sim.setZone(b.id,b.zone?b.zone.c:b.cell,r);refreshSel();});
$('zPlus').addEventListener('click',()=>{const b=selB();if(!b)return;const r=(b.zone?b.zone.r:(b.type==='forester'?72:39))+6;Sim.setZone(b.id,b.zone?b.zone.c:b.cell,r);refreshSel();});
$('zReset').addEventListener('click',()=>{const b=selB();if(!b)return;Sim.setZone(b.id,-1,0);refreshSel();});
$('wMinus').addEventListener('click',()=>{if(sel){const b=Sim.buildings().get(sel);if(b)Sim.setWant(sel,b.want-1);refreshSel();}});
$('wPlus').addEventListener('click',()=>{if(sel){const b=Sim.buildings().get(sel);if(b)Sim.setWant(sel,b.want+1);refreshSel();}});
$('selDemo').addEventListener('click',()=>{if(!sel)return;const b=Sim.buildings().get(sel);if(!b)return;
  const dm=Sim.canDemolish(b);if(dm){toast(dm,true);return;}
  if(b.type==='store'&&!b.center&&b.state==='done'&&[...Sim.buildings().values()].filter(q=>q.type==='store'&&q.state==='done').length<=1){toast('Serve almeno un magazzino.',true);return;}
  Sim.removeBuilding(sel);});

// ---------- input ----------
const ray=new THREE.Raycaster(),mouse=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0),hitP=new THREE.Vector3();
function setRay(e){const r=cv.getBoundingClientRect();mouse.x=((e.clientX-r.left)/r.width)*2-1;mouse.y=-((e.clientY-r.top)/r.height)*2+1;ray.setFromCamera(mouse,camera);}
function cellAt(e,off){setRay(off?{clientX:e.clientX,clientY:e.clientY-off}:e);if(!ray.ray.intersectPlane(plane,hitP))return null;
  const cx=Math.floor((hitP.x+W/2)/CS),cy=Math.floor((hitP.z+W/2)/CS);if(cx<0||cy<0||cx>=N||cy>=N)return null;return {cx,cy};}
const anchor=(type,c)=>{const [w,h]=Sim.dimsOf(BT[type],rot);return {x:c.cx-Math.floor((w-1)/2),y:c.cy-Math.floor((h-1)/2)};};
const isDist=id=>TOOL[id]&&(TOOL[id].dt!==undefined||TOOL[id].nc!==undefined);   // v85: anche il bosco protetto si disegna a rettangoli
const keys={};
const ptrs=new Map(),TOFF=64;let gest=null,lockPtr=false;
function updPbar(){const on=pend&&BT[tool]&&!zoneEdit;$('pbar').hidden=!on;if(!on)return;const c=Sim.costOf(tool),p=[];if(c.wood)p.push('legno '+c.wood);if(c.stone)p.push('pietra '+c.stone);if(c.planks)p.push('assi '+c.planks);if(c.bricks)p.push('mattoni '+c.bricks);if(c.lime)p.push('calce '+c.lime);$('pName').textContent=BT[tool].name+(p.length?' · '+p.join(', '):'');$('pRot').style.display=NOGATE[tool]?'none':'';}
$('pOk').addEventListener('click',()=>{if(!hover||!BT[tool])return;const a=anchor(tool,hover),r=Sim.place(tool,a.x,a.y,rot);if(!r.ok)toast(r.msg,true);});
$('pRot').addEventListener('click',()=>rotate());
$('pNo').addEventListener('click',()=>{pend=false;hover=null;updPbar();});
// gesti a due dita: pizzico = zoom, torsione = rotazione, trascinamento = spostamento
function gInfo(){const a=[...ptrs.values()],p=a[0],q=a[1];return {d:Math.hypot(q.x-p.x,q.y-p.y)||1,ang:Math.atan2(q.y-p.y,q.x-p.x),mx:(p.x+q.x)/2,my:(p.y+q.y)/2};}
function startGest(){const g=gInfo();gest={d:g.d,ang:g.ang,mx:g.mx,my:g.my,goal:cam.goal,yaw:cam.yaw};}
function moveGest(){
  if(!gest||ptrs.size<2)return;const g=gInfo();
  cam.goal=Math.max(16,Math.min(ZMAX,gest.goal*gest.d/g.d));
  cam.yaw=gest.yaw+(g.ang-gest.ang);
  const dx=g.mx-gest.mx,dy=g.my-gest.my;gest.mx=g.mx;gest.my=g.my;
  const k=cam.dist*0.0019,sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),kf=k/Math.max(.5,Math.sin(cam.pitch));
  cam.x+=-cy*dx*k-sy*dy*kf;cam.z+=sy*dx*k-cy*dy*kf;
}
function ptrUp(e){
  const t=e.pointerType==='touch';
  if(t){ptrs.delete(e.pointerId);
    if(gest){if(ptrs.size<2){gest=null;lockPtr=ptrs.size>0;}drag=null;return;}
    if(lockPtr){if(!ptrs.size)lockPtr=false;drag=null;return;}}
  const wasPlace=drag&&drag.m==='place';
  endDrag();
  if(t&&!(wasPlace||pend))hover=null;
}
cv.addEventListener('contextmenu',e=>e.preventDefault());
// v102: la strada costa pietra; se la pietra finisce (o il progetto non è tuo) il tracciato si ferma e il motivo compare una volta ogni due secondi
let roadMsgT=0;
function paintRoadCell(x,y){
  const r=Sim.paintRoad(x,y);
  if(r==='ok'||r==='skip')return true;
  const now=performance.now();if(now-roadMsgT>2000){toast(r,true);roadMsgT=now;}
  return false;
}
cv.addEventListener('pointerdown',e=>{
  cv.focus();cv.setPointerCapture(e.pointerId);const touch=e.pointerType==='touch';
  if(touch){document.body.classList.add('touch');ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});if(ptrs.size>=2){drag=null;startGest();return;}if(lockPtr)return;}
  const c=cellAt(e,touch&&BT[tool]&&!zoneEdit?TOFF:0);
  if(e.button===2){drag={m:'rot',x:e.clientX,y:e.clientY,acc:0};return;}
  if(e.button===1){e.preventDefault();drag={m:'pan',x:e.clientX,y:e.clientY};return;}
  if(e.button!==0)return;
  if(zoneEdit&&c){const b=Sim.buildings().get(zoneEdit);if(b){Sim.setZone(b.id,c.cy*N+c.cx,b.zone?b.zone.r:(b.type==='forester'?60:39));toast('Zona di lavoro impostata.');}zoneEdit=null;refreshSel();return;}
  if(tool==='pan'){drag={m:'pan',x:e.clientX,y:e.clientY};return;}
  if(tool==='select'){drag={m:'selpan',x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false};return;}
  if(!c)return;
  if(isDist(tool)){drag={m:tool,a:c,b:c};return;}
  if(tool==='road'){drag={m:'road',last:c};paintRoadCell(c.cx,c.cy);return;}
  if(tool==='demolish'){const r=Sim.demolishAt(c.cx,c.cy);if(r&&r!=='ok')toast(r,true);return;}
  if(tool==='dowse'){const r=Sim.dowse(c.cx,c.cy);toast(r.msg,!r.ok);return;}
  if(tool==='curtain'){drag={m:'wall',a:c,b:c};return;}
  if(BT[tool]){if(touch){hover=c;pend=true;drag={m:'place'};updPbar();return;}const a=anchor(tool,c),r=Sim.place(tool,a.x,a.y,rot);if(!r.ok)toast(r.msg,true);}
});
cv.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'){const p=ptrs.get(e.pointerId);if(p){p.x=e.clientX;p.y=e.clientY;}if(gest){moveGest();return;}if(lockPtr)return;}
  if(drag&&drag.m==='selpan'){
    if(!drag.moved&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<(e.pointerType==='touch'?10:5))return;
    drag.moved=true;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
    const k=cam.dist*0.0019,sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),kf=k/Math.max(.5,Math.sin(cam.pitch));
    cam.x+=-cy*dx*k-sy*dy*kf;cam.z+=sy*dx*k-cy*dy*kf;return;
  }
  if(drag&&(drag.m==='rot'||drag.m==='pan')){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.acc=(drag.acc||0)+Math.abs(dx)+Math.abs(dy);
    if(drag.m==='rot'){cam.yaw-=dx*0.006;cam.pitch=Math.max(0.35,Math.min(1.35,cam.pitch+dy*0.005));}
    else{const k=cam.dist*0.0019,sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),kf=k/Math.max(.5,Math.sin(cam.pitch));
      cam.x+=-cy*dx*k-sy*dy*kf;cam.z+=sy*dx*k-cy*dy*kf;}
    return;
  }
  const c=cellAt(e,e.pointerType==='touch'&&drag&&(drag.m==='place'||drag.m==='wall')?TOFF:0);hover=c;
  if(drag&&c){
    if(isDist(drag.m)||drag.m==='wall')drag.b=c;
    else if(drag.m==='road'){let x=drag.last.cx,y=drag.last.cy;const dx=Math.abs(c.cx-x),dy=Math.abs(c.cy-y),sx=x<c.cx?1:-1,sy=y<c.cy?1:-1;let er=dx-dy;
      while(true){if(!paintRoadCell(x,y))break;if(x===c.cx&&y===c.cy)break;const e2=2*er;if(e2>-dy){er-=dy;x+=sx;}if(e2<dx){er+=dx;y+=sy;}}drag.last=c;}
  }
});
// v206: la cortina si posa trascinando: una fila di tratti 6×2 in linea retta (asse dominante); con un clic solo, un pezzo con la rotazione scelta (R)
const wallPieces=(a,b)=>Sim.wallPath(a.cx,a.cy,b.cx,b.cy,rot);
function endDrag(){
  if(drag&&drag.m==='wall'){
    const ps=wallPieces(drag.a,drag.b);let n=0,msg='';
    for(const p of ps){const r=Sim.place(p.t,p.x,p.y,p.r);if(!r.ok){msg=r.msg;break;}n++;}
    if(n&&!msg)toast(n===1?'Pezzo della cinta posato.':n+' pezzi della cinta posati.');
    else if(n)toast(n+' pezzi posati; il successivo no: '+msg,true);
    else if(msg)toast(msg,true);
    drag=null;return;
  }
  if(drag&&drag.m==='rot'&&(drag.acc||0)<6){setTool('select');select(null);toast('Modalità Osserva.');}
  if(drag&&drag.m==='selpan'&&!drag.moved){setRay({clientX:drag.sx,clientY:drag.sy});const vh=ray.intersectObjects(vpick,false),h=ray.intersectObjects(pickables,false);
    if(vh.length&&(!h.length||vh[0].distance<=h[0].distance+3))openCard(vh[0].object.userData.vid);else select(h.length?h[0].object.userData.bid:null);}
  if(drag&&isDist(drag.m)){
    const t=TOOL[drag.m];
    if(t.nc!==undefined){const n=Sim.paintNoCut(drag.a.cx,drag.a.cy,drag.b.cx,drag.b.cy,t.nc);toast(n?(t.nc?'Bosco protetto: qui gli alberi non si tagliano.':'Protezione tolta: gli alberi tornano tagliabili.'):(t.nc?'Quella zona è già protetta.':'Nessuna protezione da togliere qui.'),!n);drag=null;return;}
    const n=Sim.paintDistrict(drag.a.cx,drag.a.cy,drag.b.cx,drag.b.cy,t.dt);
    if(t.dt===2){const ad=Sim.fieldAdvice(drag.a.cx,drag.a.cy,drag.b.cx,drag.b.cy);advKey='';$('hint').textContent=TOOL[drag.m].hint;toast(advText(ad,true),ad.ratio<0.6);}
    if(t.dt===1&&(Math.abs(drag.a.cx-drag.b.cx)<9||Math.abs(drag.a.cy-drag.b.cy)<9))toast('Zona residenziale piccola: una casa con giardino richiede circa 8×5 celle libere. Disegna un rettangolo più ampio (1 lotto = 3×3 celle).',true);
    if(n===0&&t.dt)toast('Quella zona è già di questo tipo.');
  }
  drag=null;
}
cv.addEventListener('pointerup',ptrUp);cv.addEventListener('pointercancel',ptrUp);
cv.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hover=null;});
cv.addEventListener('wheel',e=>{e.preventDefault();cam.goal=Math.max(16,Math.min(ZMAX,cam.goal*Math.exp(e.deltaY*0.0012)));},{passive:false});
const TK={};TOOLS.forEach(t=>{if(t.key)TK[t.key]=t.id;});
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&k==='s'){e.preventDefault();quickSave();return;}
  // v171: quando si scrive in un campo di testo (ricerca del Libro, email dei salvataggi) le lettere non sono scorciatoie di gioco
  {const tg=e.target&&e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT')return;}
  keys[k]=true;
  if(TK[k])setTool(TK[k]);
  if(k==='r'&&BT[tool]&&!NOGATE[tool]){rotate();}
  if(k==='v')toggleAttr();
  if(k==='l')toggleOv();
  if(k==='j')toggleZones();
  if(k==='escape'){setTool('select');select(null);}
  if(k===' '){e.preventDefault();setSpeed(speed===0?1:0);}
  if(k.startsWith('arrow'))e.preventDefault();
});
// v189: stima della zona agricola (Sim.fieldAdvice): quanti abitanti nutre e se è piccola o grande rispetto a quelli di oggi e previsti
function advText(a,short){
  const fb=a.needFallow>0?`${a.need} celle senza maggese, ${a.needFallow} con il maggese`:'';
  if(short)return `Zona agricola: ${a.tot} celle coltivabili in tutto, bastano per ~${a.fed} abitanti (~${a.fedFallow} con il maggese). Ne servono ${a.need} per ${a.pop} abitanti: ${a.verdict}.`;
  return `Selezione ${a.w}×${a.h}: ${a.rectUse} celle coltivabili, terra ${soilTxt(a.rectSoil)}. Zona agricola in tutto: ${a.tot} celle, nutre ~${a.fed} abitanti (~${a.fedFallow} con il maggese, ${a.workers} contadini d'autunno). Abitanti ora ${a.popNow}, previsti ${a.pop}: servono ${fb} → ${a.verdict}.`;
}
function rotate(){rot=(rot+1)%4;}
$('rotBtn').addEventListener('click',rotate);
function toggleZones(){zonesOn=!zonesOn;$('zoneBtn').classList.toggle('on',zonesOn);groundDirty=true;if(zonesOn)toast('Zone segnalate: icona arco e freccia (arancione) = caccia nei boschi fitti e tranquilli, icona pesce (azzurra) = pesca su rive di lago e fiume (in inverno ghiacciate).');}
$('zoneBtn').addEventListener('click',toggleZones);
function toggleAttr(){attrOn=!attrOn;$('attrBtn').classList.toggle('on',attrOn);groundDirty=true;}
$('attrBtn').addEventListener('click',toggleAttr);
$('ovBtn').addEventListener('click',toggleOv);
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;});
$('camL').addEventListener('click',()=>{cam.yaw+=0.4;});$('camR').addEventListener('click',()=>{cam.yaw-=0.4;});
$('camIn').addEventListener('click',()=>{cam.goal=Math.max(16,cam.goal*0.8);});$('camOut').addEventListener('click',()=>{cam.goal=Math.min(ZMAX,cam.goal*1.25);});

// ---------- v64: bussola e layer ambientali (fertilità, vento, corrente del fiume) ----------
// Il nord è l'alto della mappa (riga 0 della griglia, -z nel mondo). Con la vista iniziale (yaw 45°) il nord sta in alto a destra.
const TAU2=Math.PI*2;
let layFert=false,layWind=false,layFlow=false,layOpen=false,compYaw=1e9,envKey='',fertDirty=true,dynT=0;
const OVT=N>200?2048:1024,OPX=OVT/N;
function mkOverlay(y,order){
  const c=document.createElement('canvas');c.width=c.height=OVT;const x=c.getContext('2d'),t=new THREE.CanvasTexture(c);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(W,W),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.position.y=y;m.renderOrder=order;m.visible=false;scene.add(m);return {c,x,t,m};
}
const ovF=mkOverlay(0.07,2),ovD=mkOverlay(0.09,3);
// colori: fertilità (magra = bruno spento, media = paglia, ottima = verde intenso) e forza della corrente (debole = azzurro, forte = arancio)
const FC=[];for(let v=0;v<=100;v++){const t=v/100;FC.push(`hsla(${(30+66*t).toFixed(0)},${(40+30*t).toFixed(0)}%,${(40-7*t).toFixed(0)}%,${(0.2+0.45*Math.max(0,(v-40)/60)+0.12*(1-t)).toFixed(2)})`);}
const FLC=[];for(let q=0;q<=20;q++){const s=q/20;FLC.push(`hsla(${(196-170*s).toFixed(0)},85%,${(62-8*s).toFixed(0)}%,${(0.38+0.3*s).toFixed(2)})`);}
function drawFert(){
  const sc=document.createElement('canvas');sc.width=sc.height=N;const sg=sc.getContext('2d'),f=Sim.env.fert;
  for(let i=0;i<N*N;i++){if(water[i])continue;sg.fillStyle=FC[f[i]];sg.fillRect(i%N,(i/N)|0,1,1);}
  const g2=ovF.x;g2.clearRect(0,0,OVT,OVT);g2.imageSmoothingEnabled=true;g2.drawImage(sc,0,0,OVT,OVT);ovF.t.needsUpdate=true;
}
function drawDyn(now){
  const g2=ovD.x,t=now/1000,env=Sim.env;g2.clearRect(0,0,OVT,OVT);g2.lineCap='round';g2.lineJoin='round';
  if(layFlow&&S.mode==='river'){
    const fs=env.flowSeason(),fl=env.flowS,fx=env.flowX,fy=env.flowY;
    for(let i=0;i<N*N;i++){
      if(!water[i])continue;
      g2.fillStyle=fs===0?'rgba(214,236,255,.5)':FLC[Math.round(Math.min(1,fl[i]*fs)*20)];
      g2.fillRect((i%N)*OPX,((i/N)|0)*OPX,OPX+.5,OPX+.5);
    }
    if(fs>0)for(let gy=1;gy<N;gy+=4)for(let gx=1;gx<N;gx+=4){
      // segni a "V" che scivolano a valle: più veloci e più grandi dove la corrente è forte
      const i=gy*N+gx;if(!water[i])continue;
      const s=Math.min(1,fl[i]*fs),ph=(t*(0.18+0.75*s)+Sim.hash(gx,gy))%1,off=(ph-0.5)*4,dx=fx[i],dy=fy[i];
      const px=gx+0.5+dx*off,py=gy+0.5+dy*off;if(!water[(py|0)*N+(px|0)])continue;
      const sz=OPX*(1.1+s),cx=px*OPX,cy=py*OPX,nx=-dy,ny=dx;
      g2.strokeStyle=`rgba(255,255,255,${(Math.sin(ph*Math.PI)*0.95).toFixed(2)})`;g2.lineWidth=2.4;
      g2.beginPath();g2.moveTo(cx-dx*sz-nx*sz*.7,cy-dy*sz-ny*sz*.7);g2.lineTo(cx+dx*sz*.3,cy+dy*sz*.3);g2.lineTo(cx-dx*sz+nx*sz*.7,cy-dy*sz+ny*sz*.7);g2.stroke();
    }
  }
  if(layWind){
    // frecce su un reticolo di 10 celle: lunghezza = forza locale (i boschi la frenano), onde di luce che corrono nel verso del vento
    const w=env.windNow();
    for(let cy=5;cy<N;cy+=10)for(let cx=5;cx<N;cx+=10){
      const l=env.windAt(cx,cy,w),px=(cx+.5)*OPX,py=(cy+.5)*OPX,len=14+34*l.sp,hx=l.vx,hy=l.vy,hs=5+4*l.sp;
      const x0=px-hx*len/2,y0=py-hy*len/2,x1=px+hx*len/2,y1=py+hy*len/2;
      const al=0.55+0.4*Math.sin((cx*hx+cy*hy)*0.45-t*(1.6+3.2*l.sp));
      for(const [col,lw] of [[`rgba(12,28,48,${(al*0.6).toFixed(2)})`,5.5],[`rgba(238,248,255,${al.toFixed(2)})`,2.6]]){
        g2.beginPath();g2.moveTo(x0,y0);g2.lineTo(x1,y1);
        g2.moveTo(x1-hx*hs-hy*hs*.6,y1-hy*hs+hx*hs*.6);g2.lineTo(x1,y1);g2.lineTo(x1-hx*hs+hy*hs*.6,y1-hy*hs-hx*hs*.6);
        g2.strokeStyle=col;g2.lineWidth=lw;g2.stroke();
      }
    }
  }
  ovD.t.needsUpdate=true;
}
// ogni fotogramma: bussola, visibilità dei layer, ridisegno (la fertilità solo quando cambia la valle, vento e corrente ~6 volte al secondo)
function envFrame(now){
  if(Math.abs(cam.yaw-compYaw)>1e-4){
    compYaw=cam.yaw;$('compRose').style.transform=`rotate(${(cam.yaw*180/Math.PI).toFixed(2)}deg)`;
    $('compN').style.left=(50+Math.sin(cam.yaw)*37.5).toFixed(1)+'%';$('compN').style.top=(50-Math.cos(cam.yaw)*37.5).toFixed(1)+'%';
  }
  const ek=S.seed+'/'+S.mode+'/'+S.mapTries;if(ek!==envKey){envKey=ek;fertDirty=true;}
  ovF.m.visible=layFert;ovD.m.visible=layWind||(layFlow&&S.mode==='river');
  if(layFert&&fertDirty){drawFert();fertDirty=false;}
  if(ovD.m.visible&&now-dynT>160){dynT=now;drawDyn(now);}
}
$('compass').addEventListener('click',()=>{cam.yaw=Math.round(cam.yaw/TAU2)*TAU2;});
$('compass').addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();ev.stopPropagation();cam.yaw=Math.round(cam.yaw/TAU2)*TAU2;}});
const FERT_HTML=`<div class="bar" style="background:linear-gradient(90deg,${[5,25,50,70,95].map(v=>FC[v]).join(',')})"></div><div class="scale"><span>magra</span><span>media</span><span>ottima</span></div>Verde intenso: terra ottima per le colture (circa un quinto della valle). Più ricca vicino ai fiumi, magra vicino a rocce e minerali.`;
const LAYMSG={fert:'Fertilità: verde intenso = terra ottima per le colture, bruno = suolo magro.',wind:'Vento: le frecce mostrano da dove soffia e quanto forte (più lunghe = più forte). I boschi lo frenano.',flow:'Corrente: azzurro = debole, arancio = forte; i segni a V scorrono a valle. In primavera il disgelo gonfia il fiume, d\'inverno il ghiaccio lo ferma.'};
function refreshLayers(){
  if(!layOpen)return;
  const e=Sim.env,w=e.windNow(),ri=e.riverInfo();
  if($('lgFert').innerHTML!==FERT_HTML)$('lgFert').innerHTML=FERT_HTML;
  $('lgWind').innerHTML=`<b>Da ${w.fromName}</b> (${w.trad})<br>${w.label} · ${w.kmh} km/h`;
  $('lgFlow').innerHTML=!ri.on?'Nessuna corrente: in questa valle c\'è un lago calmo.':ri.frozen?'<b>Ferma</b>: il fiume è ghiacciato.':`<b>Corrente ${ri.label}</b> · ${ri.ms} m/s`+(ri.factor>1.15?'<br>Piena di disgelo':ri.factor<0.8?'<br>Fiume magro':'');
}
function setLayer(k){
  if(k==='flow'&&S.mode!=='river'){toast('Nessuna corrente: in questa valle c\'è un lago calmo. La corrente c\'è solo sulle mappe con il fiume.');return;}
  if(k==='fert')layFert=!layFert;else if(k==='wind')layWind=!layWind;else layFlow=!layFlow;
  const on=k==='fert'?layFert:k==='wind'?layWind:layFlow;
  $(k==='fert'?'layFert':k==='wind'?'layWind':'layFlow').classList.toggle('on',on);
  if(on){toast(LAYMSG[k]);dynT=0;if(k==='fert')fertDirty=true;}
}
function toggleLayers(){if(!layOpen&&cenOn)toggleCensus();layOpen=!layOpen;$('layers').hidden=!layOpen;$('layBtn').classList.toggle('on',layOpen);refreshLayers();}
$('layBtn').addEventListener('click',toggleLayers);
$('layFert').addEventListener('click',()=>setLayer('fert'));$('layWind').addEventListener('click',()=>setLayer('wind'));$('layFlow').addEventListener('click',()=>setLayer('flow'));
// ---------- v197: Censimento degli edifici ----------
// Pannello 🏘️: quanti edifici ci sono nel borgo, per categoria e per tipo (finiti e in cantiere), con le case a parte per livello.
// Un clic su una riga evidenzia quel tipo sulla mappa (impronta oro + freccia sospesa) e porta la telecamera sul primo; altri clic passano al successivo.
const cenGrp=new THREE.Group();scene.add(cenGrp);
const cenMat=new THREE.MeshBasicMaterial({color:0xffd23f,depthTest:false,transparent:true,opacity:.95}),cenGeo=new THREE.ConeGeometry(.6,1.5,10);
let cenBeaconN=0;
function cenSetBeacons(ids){
  while(cenGrp.children.length)cenGrp.remove(cenGrp.children[0]);cenBeaconN=0;
  for(const id of ids){const e=ents.get(id);if(!e)continue;cenBeaconN++;const [cx,cz]=footCenter(e.b),m=new THREE.Mesh(cenGeo,cenMat);m.rotation.x=Math.PI;m.position.set(cx,5.4,cz);m.renderOrder=20;m.userData.y0=5.4;cenGrp.add(m);}
}
function cenAnim(){if(!cenGrp.children.length)return;const k=Math.sin(clock*4)*.35;for(const m of cenGrp.children)m.position.y=m.userData.y0+k;}
function cenLevelTxt(h){const nm=Sim.LVNAME;const a=[];for(let l=1;l<h.byLevel.length;l++)if(h.byLevel[l])a.push(`${h.byLevel[l]} ${(nm[l-1]||'livello '+l).toLowerCase()}`);return a.join(', ');}
function refreshCensus(force){
  if(!cenOn)return;
  const c=Sim.census();
  // se il tipo scelto non esiste più (demolito) l'evidenziazione cade
  if(cenSel&&!(cenSel==='house'?c.houses.done+c.houses.site:(c.byType[cenSel]||{done:0,site:0}).done+(c.byType[cenSel]||{done:0,site:0}).site)){cenSel='';cenIdx=0;}
  const groups={};
  const put=(cat,row)=>{(groups[cat]||(groups[cat]=[])).push(row);};
  if(c.houses.done+c.houses.site)put('home',{type:'house',name:'Case',done:c.houses.done,site:c.houses.site,note:cenLevelTxt(c.houses)});
  for(const t in c.byType){const o=c.byType[t];put(cenCat(t),{type:t,name:o.name,done:o.done,site:o.site,note:''});}
  const order=['home'].concat(CATS.map(x=>x.id),['other']);
  const label=id=>id==='home'?'Abitazioni':id==='other'?'Altri edifici':CATS.find(x=>x.id===id).label;
  const sig=JSON.stringify([c.total,c.done,groups,cenSel]);
  if(sig===cenSig&&!force)return;
  cenSig=sig;groundDirty=true;
  const nCat=order.filter(k=>groups[k]).length;
  const nTypes=Object.values(groups).reduce((a,r)=>a+r.length,0);
  $('cenSum').innerHTML=c.total?`<b>${c.total}</b> edifici in tutto (${c.done} finiti${c.site?`, ${c.site} in cantiere`:''}) in <b>${nTypes}</b> tipi.<br><b>${c.houses.done}</b> case abitate o pronte${c.houses.site?`, ${c.houses.site} in costruzione`:''}.`:'Nel borgo non c\'è ancora nessun edificio.';
  const list=$('cenList'),keep=list.scrollTop;let h='';
  for(const cat of order){const rows=groups[cat];if(!rows)continue;rows.sort((a,b)=>(b.done+b.site)-(a.done+a.site)||a.name.localeCompare(b.name,'it'));
    const tot=rows.reduce((a,r)=>a+r.done+r.site,0);
    h+=`<div class="cg"><div><i style="background:${CEN_COL[cat]}"></i>${esc(label(cat))}</div><span>${tot}</span></div>`;
    for(const r of rows){const tl=TOOL[r.type];const ic=tl?toolIcon(tl,CATOF[r.type]):'';
      h+=`<button class="cr${cenSel===r.type?' sel':''}" type="button" data-t="${esc(r.type)}" aria-pressed="${cenSel===r.type}">${ic}<span class="nm">${esc(r.name)}${r.note?`<br><span class="w">${esc(r.note)}</span>`:''}</span><span class="n">${r.done}</span>${r.site?`<span class="w" title="in cantiere">+${r.site}</span>`:''}</button>`;}
  }
  list.innerHTML=h;list.scrollTop=keep;
  $('cenClr').hidden=!cenSel;
  // le frecce seguono gli edifici del tipo scelto
  cenBld=cenSel?(cenSel==='house'?[...Sim.buildings().values()].filter(b=>b.type==='house').map(b=>b.id):(c.byType[cenSel]||{ids:[]}).ids):[];
  cenSetBeacons(cenBld);
}
function cenPick(t){
  if(cenSel===t){cenIdx=(cenIdx+1)%Math.max(1,cenBld.length);}else{cenSel=t;cenIdx=0;}
  refreshCensus(true);
  const id=cenBld[cenIdx%Math.max(1,cenBld.length)],b=id&&Sim.buildings().get(id);
  if(b){const [cx,cz]=footCenter(b);cam.x=cx;cam.z=cz;cam.goal=Math.min(cam.goal,46);}
  groundDirty=true;
}
function toggleCensus(){
  cenOn=!cenOn;$('census').hidden=!cenOn;$('cenBtn').classList.toggle('on',cenOn);
  if(cenOn&&layOpen)toggleLayers();
  if(!cenOn){cenSel='';cenBld=[];cenSetBeacons([]);}
  cenSig='';groundDirty=true;refreshCensus(true);
}
$('cenBtn').addEventListener('click',toggleCensus);
$('cenClr').addEventListener('click',()=>{cenSel='';cenIdx=0;refreshCensus(true);});
$('cenList').addEventListener('click',ev=>{const r=ev.target.closest&&ev.target.closest('.cr');if(r)cenPick(r.dataset.t);});


// ---------- velocità ----------
let speed=1;
function setSpeed(s){speed=s;document.querySelectorAll('#speed .btn[data-s]').forEach(b=>b.classList.toggle('on',+b.dataset.s===s));}
document.querySelectorAll('#speed .btn[data-s]').forEach(b=>b.addEventListener('click',()=>setSpeed(+b.dataset.s)));

// ---------- il Regno: guida della storia, messo del Re, progetti (v48) ----------
// Niente più obiettivi a livelli: gli abitanti dicono cosa serve e il Re concede un nuovo titolo (con nuovi progetti) quando il borgo è cresciuto.
const ZONE_PRJ={d2:'Zona agricola',d3:'Zona di mercato',d4:'Zona forestale',d5:'Zona di pascolo'};
const prName=id=>(Sim.EXTRA_NAMES&&Sim.EXTRA_NAMES[id])||ZONE_PRJ[id]||(BT[id]?BT[id].name:id);
const prHint=id=>{const t=TOOL[id];if(t)return t.hint;const e=EDICTS.find(x=>'e_'+x.k===id);return e?e.d+' '+e.fx:'';};
const owns=id=>Sim.owns(id);
// v174: i titoli dipendono anche da felicità, case migliorate, scuola e giorni di buon governo (Sim.RANK_NEEDS): ogni gradino di GUIDE ha i passi dei suoi requisiti, con le stesse soglie.
const housesFrom=(s,k)=>(s.levels||[]).slice(k).reduce((a,b)=>a+b,0);
// v179: è l'ultimo passo di ogni gradino, quindi quando compare gli altri requisiti ci sono e il periodo di prova sta correndo (Sim.S.gov è del titolo in corso).
const govStep=r=>[s=>Sim.S.gov>=Sim.GOV_NEED[r],'Abbiamo tutto ciò che il Re chiede: ora vuole vedere che il borgo regge, senza fame, con pochi malati e con la gente contenta. Servono ancora giorni di buon governo.'];
// consigli degli abitanti: il primo passo non ancora fatto è la frase letta nel pannello (GUIDE[titolo])
const GUIDE=[
  [[s=>(s.built.wood||0)>=1,'Servono legno e pietra, e ne abbiamo poco. Indicaci dove costruire il taglialegna, vicino a un bosco.'],
   [s=>(s.built.quarry||0)>=1,'Ora la pietra: costruisci una cava vicino alle rocce.'],
   [s=>s.dc[1]>=4,'Dove costruiamo le case? Disegna un quartiere residenziale (tasto 2).'],
   [s=>s.pop>=8&&s.houses>=3,'Le famiglie arrivano dove ci sono case, cibo e lavoro: lascia crescere il borgo.']],
  [[s=>owns('well')&&owns('d3'),'Il messo ci ha lasciato dei progetti: apri i Progetti del Re (🏛️) e compra il pozzo e la zona di mercato.'],
   [s=>(s.built.well||0)>=1,'Costruisci il pozzo: con l\'acqua vicina la gente sta meglio.'],
   [s=>s.dc[3]>=4,'Disegna una zona di mercato: qui le famiglie scambieranno i prodotti dei loro giardini.'],
   [s=>s.pop>=16,'Più case e più braccia: il borgo deve crescere ancora.'],
   govStep(2)],
  [[s=>owns('chapel')&&owns('d2'),'Nuovi progetti dal Re: compra la cappella e la zona agricola (🏛️).'],
   [s=>(s.built.sacred||0)>=1,'Costruisci la cappella: le case di livello più alto ne hanno bisogno, e la gente vuole pregare.'],
   [s=>s.farms>=1,'Disegna una zona agricola: le famiglie vi fonderanno le fattorie.'],
   [s=>s.pop>=30,'Servono ancora abitanti: cibo, acqua e una chiesa vicina li tengono contenti.'],
   [s=>s.avgJoy>=50,'La gente non è abbastanza contenta (serve una felicità media di 50): acqua, cibo, una chiesa vicina e le case migliori la rendono felice. Il pannello Felicità dice cosa manca.'],
   govStep(3)],
  [[s=>owns('watchtower'),'Con il titolo di Borgo arrivano i predoni. Compra il progetto della torre di guardia (🏛️).'],
   [s=>(s.built.watchtower||0)>=1,'Costruisci una torre di guardia vicino ai magazzini: i predoni cercano le nostre scorte.'],
   [s=>Sim.S.raid.repelled>=1,'Resisti ai predoni: più torri vicino alle scorte significano meno furti.'],
   [s=>s.pop>=44,'Il borgo deve crescere ancora.'],
   [s=>housesFrom(s,2)>=6,'Le case devono migliorarsi: almeno 6 di livello 2. Servono pozzo, chiesa vicina, legno e pietra per i costruttori (non fermare l\'avanzamento delle case).'],
   govStep(4)],
  [[s=>owns('barracks')&&owns('mercery')&&owns('inn'),'Compra la caserma, la merceria e la locanda (🏛️): servono a difendere e a commerciare.'],
   [s=>(s.built.mercery||0)>=1,'Costruisci la Merceria: con lei arrivano le carovane e i denari.'],
   [s=>(s.built.inn||0)>=1,'Costruisci la locanda: i viandanti portano notizie e merci.'],
   [s=>(s.built.barracks||0)>=1,'Costruisci una caserma: i suoi guerrieri escono quando ci sono nemici (con le armi del fabbro valgono di più). I briganti attaccano di notte.'],
   [s=>owns('school')&&(s.built.school||0)>=1,'Compra il progetto della scuola (🏛️) e costruiscila: un borgo che sa leggere e far di conto ha mestieri migliori.'],
   [s=>s.schooled>=4,'La scuola ha bisogno di bambini e di un maestro istruito: almeno 4 abitanti devono averla frequentata.'],
   [s=>s.pop>=64,'Il borgo cresce: ancora un po\' di gente e il Re se ne accorgerà.'],
   [s=>s.avgJoy>=55,'Per diventare Terra murata la gente deve essere più contenta (felicità media 55): feste, vestiti, case migliori e una taverna vicina aiutano.'],
   govStep(5)],
  [[s=>owns('hall')&&owns('plaza'),'Nuovi progetti, ma ora costano anche denari: commercia con le città e compra la sala delle feste e la piazza (🏛️).'],
   [s=>(s.built.hall||0)>=1,'Costruisci la sala delle feste.'],
   [s=>(s.built.plaza||0)>=1,'Costruisci la piazza con la fontana.'],
   [s=>Sim.S.routes.filter(r=>r.open).length>=2,'Apri almeno due rotte commerciali (💰): servono denari.'],
   [s=>s.pop>=90,'Ancora un po\' di gente e saremo una Città.'],
   [s=>housesFrom(s,3)>=8,'Una Città ha case di pregio: servono almeno 8 case di livello 3, con vetri, arazzi e legna in abbondanza.'],
   [s=>s.avgJoy>=60,'Per essere una Città la gente deve essere davvero contenta (felicità media 60).'],
   govStep(6)],
  [[s=>false,'Siamo una Città. Il Re ci osserva con sospetto: più cresciamo, più ci teme. Prepariamo le difese.']],
  [[s=>false,'Sei il Re. La capitale del regno è nata da una carovana di sette carri.']]
];
// allarmi: guerra e predoni si leggono sempre, anche con i consigli spenti
function alertLine(inf){
  const W=inf.war;
  if(W.phase==='warn'){const d=Math.max(1,Math.ceil((W.at-S.t)/Sim.DAY));return {t:`Il Re ci ha dichiarato guerra! L'esercito arriverà tra ${d} ${d===1?'giorno':'giorni'}: torri di guardia e caserme intorno al centro del borgo!`,war:true};}
  if(W.phase==='fight')return {t:'L\'esercito del Re assedia il centro del borgo: difendilo!',war:true};
  if(inf.raiders)return {t:'Briganti! Guerrieri e torri difendono i magazzini.',war:true};
  if(inf.wolves)return {t:'Lupi! Un branco cerca gli allevamenti e chi è rimasto fuori. Guerrieri e torri lo respingono.',war:true};
  return null;
}
// consigli urgenti: la prima condizione vera vince (ordine = priorità)
const ADVICE=[
  [(st)=>st.pop>=4&&st.hungry>=2,'Molte famiglie hanno fame. Servono ortaggi, uova, pesce o grano: i giardini delle case, una zona agricola o un pescatore aiutano.'],
  [(st)=>st.houses>=3&&st.fireNeed>0&&st.fire<st.fireNeed*0.4,'La legna da ardere scarseggia e le case al freddo si ammalano. Un giardino della legna, o il mercato, ne danno.'],
  [(st)=>st.plague,'Epidemia! I malati restano a letto. Un pozzo e legna in casa frenano il contagio'+(owns('infirmary')?', e un ospizio con un erborista cura i malati.':'.')],
  [(st)=>owns('surgeon')&&!(st.built.surgeon)&&Sim.villagers().filter(v=>Sim.hpOf(v)<60).length>=2,'Ci sono dei feriti: una bottega del cerusico, con una persona istruita, li cura in fretta.'],
  [(st)=>owns('infirmary')&&st.sick>=3&&!(st.built.infirmary),'Ci sono troppi malati. Un ospizio con un erborista li cura più in fretta.'],
  [(st)=>st.unhappy>=3,'Alcuni sono scontenti. Apri il pannello della gente (clic su Abitanti, poi Felicità): dice cosa manca, tra cibo, casa, acqua e chiesa.'],
  [(st)=>st.sites>0&&S.stock.wood<8,'Il legno è finito e i cantieri aspettano. Servono più taglialegna: costruiscine un altro vicino a un bosco.'],
  [(st)=>st.sites>0&&S.stock.stone<5,'La pietra è finita e i cantieri aspettano. Una seconda cava, vicino alle rocce, risolve.'],
  [(st)=>st.houses>0&&st.pop>=st.cap-1&&st.pop>=8,'Nelle case non c\'è più posto. Disegna altri lotti residenziali.'],
  [(st)=>st.pop>=8&&st.att.unemp>=3,'Troppi adulti senza lavoro. Servono nuove botteghe, cave o fattorie per dar loro un mestiere.'],
  [(st)=>st.pop>=8&&st.att.unemp===0&&st.slots-st.jobs>=5,'Molti posti di lavoro restano vuoti. Servono più famiglie: più case e più attrattiva (pozzo, mercato, chiesa).'],
  [(st)=>{const m=Sim.maintStats();return owns('smithy')&&m.worn>=2&&S.stock.tools<1&&!(st.built.smithy);},'Gli edifici si logorano. Senza attrezzi non si ripara nulla: serve un fabbro con la sua fucina.'],
  [(st)=>{const m=Sim.maintStats();return owns('smithy')&&m.worn>=2&&S.stock.tools<1;},'Gli edifici logori aspettano gli attrezzi: la fucina deve avere ferro e lavoratori.'],
  [(st)=>{const m=Sim.maintStats();return owns('smithy')&&m.worn>=2&&S.stock.tools>=1;},'Gli edifici logori verranno riparati: servono muratori o gente libera che porti gli attrezzi.'],
  [(st)=>S.stock.wood>=(st.capRes||80)*0.97&&st.pop>=8,'Il legno si accumula e rischia di andare sprecato: costruisci edifici che lo usino.'],
  [(st)=>S.coins>=300&&Sim.S.routes.some(r=>!r.open)&&owns('mercery')&&(st.built.mercery||0)>=1,'Abbiamo denari da parte: apri una nuova rotta commerciale (💰).']
];
// quando non c'è nulla di urgente e i passi del titolo sono fatti, a rotazione (cambia ogni due giorni)
const TIPS=[
  ['Il lavoro non finisce: più famiglie arrivano se il paese è tranquillo e ha da mangiare.','Le strade nascono dai passi: costruisci i lavori vicino alle case e i sentieri si formeranno da soli.','Un taglialegna e una cava vicino alle case lavorano meglio, ma fanno rumore: la gente non ama abitarci accanto.'],
  ['Un pozzo e un mercato tra le case rendono la zona più piacevole: le famiglie ci arrivano volentieri.','Taglia gli alberi vicino alle case ma non tutti: senza boschi il legno finisce.','Frate Anselmo dice che una chiesa non è lontana: gente che prega è gente che resta.'],
  ['Ogni casa ha il suo giardino: qui nascono ortaggi, galline, legna da ardere. Lascia spazio tra i lotti.','Le fattorie nutrono il borgo: cresci insieme ai campi, non prima.','Gli abitanti nuovi arrivano dove c\'è da mangiare e un tetto sicuro.'],
  ['Le torri di guardia vicino ai magazzini fermano i predoni: ne servono almeno due vicine.','Non lasciare le scorte lontane dalla torre: i predoni cercano ciò che è indifeso.','Legna da ardere in ogni casa: d\'inverno salva molte vite.'],
  ['La merceria porta le carovane: apri le rotte con le città vicine per vendere le eccedenze.','Una locanda attira viandanti, e qualcuno resta a vivere in paese.','Soldati e torri attorno al centro: così si difende un borgo.'],
  ['La sala delle feste e la piazza rendono felici le case intorno: la gente festeggia nei giorni di mercato.','Telai e sartorie vestono la gente: chi è ben vestito è più contento.','Le rotte commerciali fruttano denari: spendili per i progetti del Re.'],
  ['Una città ricca attira l\'attenzione del Re. Torri e caserme intorno al centro non sono mai troppe.','Tieni scorte di legno, pietra e attrezzi: se il Re ci assedierà, serviranno per ricostruire.','Più case signorili, più rotte e più abitanti: il Re ci osserva e non è tranquillo.'],
  ['Il regno è tuo. Costruisci, abbellisci e fai crescere la tua capitale.','Le feste di paese, le piazze e le statue rendono memorabile una capitale.','I predoni arrivano ancora: tieni in ordine le difese.']
];
const SEASON_TIP=['In primavera il ghiaccio si scioglie: i giardini tornano a produrre.','L\'estate è la stagione dei raccolti: fai scorta di cibo per l\'inverno.','L\'autunno è l\'ultimo raccolto: fate scorta di cibo e di legna da ardere.','È inverno: i laghi gelano, la pesca si ferma e serve legna in ogni casa.'];
function adviceLine(st,inf){
  for(const [c,t] of ADVICE)if(c(st))return {t};
  const list=GUIDE[Math.min(inf.rank,GUIDE.length-1)]||[];
  for(const [done,txt] of list)if(!done(st))return {t:txt};
  if(inf.rank>=1&&newProjects())return {t:'Il Re ci concede dei progetti e possiamo permetterceli: apri i Progetti del Re (🏛️).'};
  const tips=(TIPS[Math.min(inf.rank,TIPS.length-1)]||[]).concat([SEASON_TIP[S.season|0]||'']);
  const k=Math.floor((S.day|0)/2)%tips.length;
  return {t:(inf.rank<6?'Il borgo è pronto: attendiamo il messo del Re. ':'')+tips[k]};
}
function guideLine(st,inf){
  const a=alertLine(inf);if(a)return a;
  return adviceOn?adviceLine(st,inf):{t:''};
}
let guideKey='',guideN=0,adviceOn=true;
function setAdvice(v){adviceOn=!!v;guideKey='';const b=$('advBtn');b.textContent=adviceOn?'💬 Consigli: sì':'💬 Consigli: no';b.classList.toggle('on',adviceOn);}
function refreshGuide(st){
  guideN++;const inf=Sim.regnoInfo(st);
  $('lvl').hidden=!inf.story;if(!inf.story)return;
  $('lvlTitle').textContent=`${inf.name}`;
  const g=guideLine(st,inf);
  const needs=inf.needs||[];
  const head=inf.rank<6?`Il Re concederà il titolo di ${inf.nextName} quando:`:(inf.warNeeds&&inf.needs?'Il Re ti dichiarerà guerra quando il borgo avrà:':'');
  const wait=needs.some(x=>!x.gov&&x.cur<x.n); // v179: finché mancano gli altri requisiti i giorni di buon governo non corrono (voce attenuata)
  const key=g.t+'|'+head+'|'+wait+'|'+needs.map(x=>x.cur+'/'+x.n).join(',');
  if(key===guideKey)return;guideKey=key;
  const gd=$('guide');gd.textContent=g.t;gd.classList.toggle('war',!!g.war);
  $('goalsH').textContent=head;
  const ul=$('goals');ul.innerHTML='';
  for(const x of needs){const li=document.createElement('li');li.className=x.cur>=x.n?'done':(x.gov&&wait?'wait':'');li.innerHTML=`<span>${esc(x.t)}</span><em>${x.cur}/${x.n}</em>`;if(x.h)li.title=x.h;ul.appendChild(li);}
}
function showLevel(){guideKey='';refreshGuide(Sim.stats());}
$('advBtn').addEventListener('click',()=>{setAdvice(!adviceOn);showLevel();});
setAdvice(true);
$('lvlTitle').addEventListener('click',()=>$('lvl').classList.toggle('collapsed'));
if(window.innerWidth<640||COARSE)$('lvl').classList.add('collapsed');

// ---- messo del Re: pergamene ----
const INTRO={t:'Il nostro insediamento',f:'La tua gente',btn:'Al lavoro',x:[
  'Eccoci arrivati. Questa è la nostra terra.',
  'Abbiamo parlato a lungo, durante il viaggio, e abbiamo deciso: sarai tu a guidarci. Ogni scelta spetterà a te, e noi ti seguiremo.',
  'Ci servono presto dei tetti sopra la testa, ma non abbiamo quasi nulla. Prima bisogna procurarsi legno e pietra: indicaci dove tagliare gli alberi e dove cavare la roccia.',
  'Poi mostraci dove costruire le case.']};
const RANK_MSG=[null,
  ['Il Re ha udito che in questa valle si lavora con ordine. Per suo volere il vostro accampamento è riconosciuto come CASALE.','Sua Maestà concede ai vostri capimastri di acquistare i progetti di nuovi edifici: pozzi, magazzini e le prime zone di lavoro.'],
  ['Le vostre case sono ormai tante e il fumo dei camini si vede da lontano. Il Re vi riconosce il titolo di VILLAGGIO.','Concede i progetti della chiesa e delle prime botteghe: Frate Anselmo dice che sarebbe ora di una campana.'],
  ['Mercato, chiesa e campi: ora avete tutto ciò che fa di un villaggio un BORGO, e il Re ve ne dà il titolo.','Ma un borgo ricco attira anche cattive attenzioni: dai boschi giungono voci di predoni. Il Re vi esorta a costruire torri di guardia e a difendere le scorte.'],
  ['Avete respinto i predoni: il Re vi riconosce come BORGO FORTIFICATO.','Concede i progetti della caserma, della merceria e della locanda. Chi ha una guarnigione può permettersi di commerciare.'],
  ['Le vostre difese hanno fatto parlare tutto il regno. Il Re vi eleva a TERRA MURATA.','I progetti dei telai, della sala delle feste e della piazza si pagano ora anche con denari: i mercanti delle città vicine sapranno come procurarveli.'],
  ['Il Re vi concede il titolo di CITTÀ, la più alta dignità che un suo suddito possa ricevere.','Ma si dice a corte che il Re non sia sereno: una città tanto ricca e tanto forte potrebbe un giorno non aver più bisogno di lui.']];
const MSGS={
  war:{t:'Dichiarazione di guerra',f:'Il messo del Re',btn:'Prepariamoci',x:['Il Re, che un tempo vi concesse i titoli, ora teme la vostra forza e non può più tollerare una città che non gli appartiene.','Tra tre giorni il suo esercito marcerà sul vostro borgo. Chi tiene il centro del borgo resterà padrone di ciò che ha costruito; chi lo perde, perderà scorte e denari.','Torri di guardia e caserme intorno al centro: questo è il momento.']},
  victory:{t:'Il Re sei tu',f:'Il popolo del borgo',btn:'Lunga vita al Re',x:['L\'esercito del Re è stato respinto e i suoi stendardi giacciono nel fango.','Il popolo ti acclama: il regno non ha più un sovrano, e la tua città è ora la CAPITALE DEL REGNO.','Dalla carovana di sette carri di Rocca Nera a questo trono: la storia di Borgo Vivo comincia adesso. Puoi continuare a costruire liberamente.']},
  defeat:{t:'Il borgo è stato saccheggiato',f:'Il messo del Re',btn:'Resistiamo',x:['L\'esercito del Re ha tenuto il centro del borgo e ha portato via parte delle scorte e dei denari.','Si è ritirato, ma tra due giorni tornerà. Rafforza le difese: più torri vicino al centro, più caserme.']}
};
const CITIZEN=[null,
  {t:'Le parole della gente',x:[
    'Il messo è ripartito e ora ti parliamo noi, la tua gente. Lo diciamo con rispetto: da quando siamo qui, ogni giorno ci tocca andare fino a {acqua} con i secchi, e l\'acqua arriva sporca, o ne arriva poca.',
    'Un pozzo qui tra le case ci darebbe acqua fresca e pulita, e meno malanni. È la prima cosa che ti chiediamo.',
    'Poi c\'è un\'altra cosa. Ora che siamo in tanti ognuno ha il suo orto, le sue uova, la sua legna, ma non possiamo scambiarli. Vorremmo un mercato dove le famiglie si incontrino a barattare.',
    'Il Re ti ha dato i progetti: compra il pozzo e la zona di mercato, il resto può aspettare.']},
  {t:'Le parole della gente',x:['Frate Anselmo dice che il villaggio ha bisogno di una chiesa, e noi con lui: la gente vuole un posto dove pregare e le case migliori non crescono senza.','E ci servono campi: più famiglie vogliono più cibo. Compra la chiesa e la zona agricola.']},
  {t:'Le parole della gente',x:['Qualcuno ha visto fuochi nel bosco, di notte. Sono predoni: cercano le nostre scorte.','Ci serve almeno una torre di guardia vicino ai magazzini. Compra il progetto e costruiscila.']},
  {t:'Le parole della gente',x:['Abbiamo respinto i predoni, ma torneranno. Una caserma ci darà dei guerrieri; una merceria e una locanda ci porteranno carovane e viandanti.','Sono queste le tre cose che ti chiediamo.']},
  {t:'Le parole della gente',x:['Il commercio ci ha arricchiti. Ora vorremmo una piazza con la fontana e una sala per le feste: sono i luoghi dove un borgo si riconosce.','Ci serviranno denari: apri qualche rotta con le città vicine.']},
  {t:'Le parole della gente',x:['Il Re ci teme. Non chiediamo nulla di nuovo: rinforziamo le torri e le caserme intorno al centro, e teniamo scorte per ricostruire.']}];
function citizenMsg(r){
  const c=CITIZEN[r];if(!c)return null;
  const acq=S.mode==='river'?'al fiume':'al lago';
  return {t:c.t,f:'I tuoi abitanti',x:c.x.map(p=>p.replace('{acqua}',acq)),proj:0,btn:'Continua',openProj:r<=5};
}
let envBusy=false,envPrev=1;
function projNames(r){return Sim.PROJ.filter(p=>p.rank===r).map(p=>prName(p.id)).join(', ');}
function openEnvoy(o){
  envBusy=true;envPrev=speed;setSpeed(0);try{Music.sfx('envoy');}catch(e){}
  $('evTitle').textContent=o.t;$('evFrom').textContent=o.f;
  $('evText').innerHTML=o.x.map(p=>`<p>${esc(p)}</p>`).join('');
  const lp=o.list||o.proj;$('evNew').innerHTML=lp?`<b>Nuovi progetti concessi:</b> ${esc(projNames(lp))}.`:'';
  const bt=$('evBtns');bt.innerHTML='';
  const mk=(txt,fn)=>{const b=document.createElement('button');b.className='btn';b.type='button';b.textContent=txt;b.addEventListener('click',fn);bt.appendChild(b);};
  if(o.proj)mk('Vedi i progetti',()=>{closeEnvoy();openProjects(true);});
  if(o.openProj)mk('Apri i progetti',()=>{closeEnvoy();openProjects(true);});
  mk(o.btn||'Continua',()=>{closeEnvoy();if(o.next)openEnvoy(o.next);});
  $('envoy').hidden=false;
}
function closeEnvoy(){$('envoy').hidden=true;envBusy=false;setSpeed(envPrev===0?1:envPrev);}
function showMsg(m){
  if(m.k==='rank'){openEnvoy({t:`Titolo di ${Sim.RANK_NAMES[m.r]}`,f:'Il messo del Re',x:RANK_MSG[m.r]||[],proj:(adviceOn&&citizenMsg(m.r))?0:(m.r<=6?m.r:0),list:m.r<=6?m.r:0,next:adviceOn?citizenMsg(m.r):null,btn:'Continua'});return;}
  const o=MSGS[m.k];if(o)openEnvoy(o);
}
function pollEnvoy(){
  if(envBusy||!$('envoy').hidden||!Sim.msgCount())return;
  const m=Sim.takeMsg();if(m)showMsg(m);
}

// ---- progetti del Re: si comprano con risorse e, dai titoli alti, anche con denari ----
let prSel=null,prKey='',prSelFromChip=false;
function openProjects(v){
  $('projects').hidden=!v;
  if(v){
    if(!prSel||!Sim.projectState(prSel).known){
      const all=Sim.PROJ.map(p=>[p,Sim.projectState(p.id)]);
      const pick=all.find(([p,q])=>!q.owned&&!q.locked&&!q.need.length&&q.afford)||all.find(([p,q])=>!q.owned&&!q.locked&&!q.need.length)||all[0];
      prSel=pick[0].id;
    }
    {const sp=Sim.PROJ.find(x=>x.id===prSel);if(prSel&&sp&&prSelFromChip){prBr=sp.br;}else if(!Sim.PROJ.some(x=>{const q=Sim.projectState(x.id);return !q.owned&&!q.locked&&!q.need.length&&q.afford;})&&prBr==='now'&&sp)prBr=sp.br;prSelFromChip=false;}
    prKey='';renderProjects(true);
  }
}
const prChip=(k,n,q)=>{const no=q.miss.includes(k)?' no':'';if(k==='favors')return `<span class="${no.trim()}"><i class="sw" style="background:#8a6ad0"></i>${n} ${n===1?'Favore':'Favori'}</span>`;return k==='coins'?`<span class="${no.trim()}"><i class="sw" style="background:#d6ad4e"></i>${n} denari</span>`:`<span class="${no.trim()}"><svg class="mi m-${k}" viewBox="0 0 32 32" aria-hidden="true">${ICG[k==='wood'?'log':k==='stone'?'rocks':'ingot']}</svg>${n} ${k==='wood'?'legno':k==='stone'?'pietra':'ferro'}</span>`;};
// v177.3: schermata ridisegnata. A sinistra i rami (con quanti progetti hai e quanti puoi comprare), a destra l'elenco del ramo per titolo del Re,
// con una scheda per progetto: disegno, nome, a cosa serve, costo (in rosso ciò che manca) e il bottone Acquista. «Da comprare ora» raccoglie tutto.
let prBr='now';
const prBuyable=(q)=>!q.owned&&!q.locked&&!q.need.length;
function prCard(p,sts){
  const q=sts[p.id],t=TOOL[p.id]||{id:p.id},hint=prHint(p.id),br=Sim.BRANCHES.find(x=>x.id===p.br);
  const cls=q.owned?'own':q.locked?'lk':q.need.length?'rq':q.afford?'ok':'av';
  const cost=Object.keys(p.cost).map(k=>prChip(k,p.cost[k],q)).join('');
  let st='';
  if(q.owned)st='<span class="prSt own">✓ Tuo</span>';
  else if(q.locked)st=`<span class="prSt">🔒 Si sblocca col titolo di ${esc(Sim.RANK_NAMES[p.rank])}</span>`;
  else if(q.need.length)st=`<span class="prSt">⛓ Prima serve: ${q.need.map(id=>`<a href="#" data-go="${id}">${esc(prName(id))}</a>`).join(', ')}</span>`;
  const btn=q.owned?'':`<button class="btn" type="button" data-p="${p.id}"${(q.afford&&!q.need.length&&!q.locked)?'':' disabled'}>Acquista</button>`;
  const short=hint.length>130?hint.slice(0,127).replace(/\s+\S*$/,'')+'…':hint;
  // v202.5: il vantaggio del mestiere è sempre scritto per intero (Sim.PROJ_GAIN), con l'etichetta di dove si vede; i mestieri «Filiera» dicono anche cosa sbloccano.
  const g=Sim.PROJ_GAIN[p.id],un=g&&g[0]==='filiera'?Sim.projUnlocks(p.id):[];
  const gain=g?`<span class="prG"><em class="gc gc-${g[0]}">${esc(Sim.GAIN_CATS[g[0]])}</em><b>Vantaggio:</b> ${esc(g[1])}${un.length?`<span class="un"><b>Sblocca:</b> ${esc(un.map(prName).join(', '))}</span>`:''}</span>`:'';
  return `<div class="prK ${cls}${prSel===p.id?' sel':''}" data-n="${p.id}">${p.ed?'<div class="ic prEd">📜</div>':toolIcon(t,CATOF[p.id])}<div class="prB"><b>${esc(prName(p.id))}</b>${(!br||prBr!=='now')?'':`<small class="prBr">${esc(br.n)}</small>`}${gain}${short?`<span class="d${g?' dim':''}" title="${esc(hint)}">${esc(short)}</span>`:''}${st}${q.owned?'':`<div class="prCost">${cost}</div>`}</div><div class="prA">${btn}</div></div>`;
}
function renderProjects(force){
  const inf=Sim.regnoInfo(),sts={};
  for(const p of Sim.PROJ)sts[p.id]=Sim.projectState(p.id);
  const fi=Sim.faithInfo(),br0=Sim.BRANCHES;
  const key=inf.rank+'|'+prSel+'|'+prBr+'|'+Math.floor(S.stock.wood)+','+Math.floor(S.stock.stone)+','+Math.floor(S.coins)+','+(S.favors|0)+'|'+Sim.PROJ.map(p=>{const q=sts[p.id];return(q.owned?'o':q.locked?'l':q.need.length?'r':q.afford?'a':'n')+q.miss.join('');}).join(',');
  if(!force&&key===prKey)return;prKey=key;
  const have={wood:Math.floor(S.stock.wood),stone:Math.floor(S.stock.stone),coins:Math.floor(S.coins)};
  $('prTop').innerHTML=`<div class="prTit">Titolo del Re: <b>${esc(inf.name)}</b>${inf.nextName?` <span>→ prossimo: ${esc(inf.nextName)}</span>`:''}</div><div class="prRes">Hai: ${prChip('wood',have.wood,{miss:[]})} ${prChip('stone',have.stone,{miss:[]})} ${prChip('coins',have.coins,{miss:[]})}${fi.active?` ${prChip('favors',fi.favors,{miss:[]})}`:''}</div>`+(fi.active?'':'<div class="prNote">I Favori della Curia (ramo «Chiesa e Curia») arrivano con una chiesa e la Fede degli abitanti.</div>');
  const nowL=Sim.PROJ.filter(p=>prBuyable(sts[p.id])&&sts[p.id].afford),waitL=Sim.PROJ.filter(p=>prBuyable(sts[p.id])&&!sts[p.id].afford);
  let nav=`<button type="button" class="prNv${prBr==='now'?' on':''}" data-br="now"><span>Da comprare ora</span><i class="${nowL.length?'hot':''}">${nowL.length}</i></button>`;
  for(const br of br0){const all=Sim.PROJ.filter(p=>p.br===br.id),own=all.filter(p=>sts[p.id].owned).length,can=all.filter(p=>prBuyable(sts[p.id])&&sts[p.id].afford).length;
    nav+=`<button type="button" class="prNv${prBr===br.id?' on':''}" data-br="${br.id}"><span>${esc(br.n)}</span><i class="${can?'hot':''}" title="${own} tuoi su ${all.length}${can?`, ${can} acquistabili`:''}">${can?can+' ✦':own+'/'+all.length}</i></button>`;}
  $('prNav').innerHTML=nav;
  let h='';
  if(prBr==='now'){
    h+=`<h3>Puoi comprare adesso</h3>`+(nowL.length?nowL.map(p=>prCard(p,sts)).join(''):'<p class="prEmpty">Per ora niente: guarda qui sotto cosa manca, oppure scegli un ramo a sinistra.</p>');
    if(waitL.length)h+=`<h3>Sbloccati, ma mancano risorse</h3>`+waitL.map(p=>prCard(p,sts)).join('');
  }else{
    const br=br0.find(x=>x.id===prBr)||br0[0],all=Sim.PROJ.filter(p=>p.br===br.id);
    h+=`<h3>${esc(br.n)} <small>${all.filter(p=>sts[p.id].owned).length} tuoi su ${all.length}</small></h3>`;
    for(let r=1;r<=6;r++){const L=all.filter(p=>p.rank===r);if(!L.length)continue;
      h+=`<div class="prRk${inf.rank<r?' lock':''}">${esc(Sim.RANK_NAMES[r])}${inf.rank<r?' 🔒':''}</div>`+L.map(p=>prCard(p,sts)).join('');}
  }
  const sc=$('prMain'),stp=sc.scrollTop;$('prMain').innerHTML=h;sc.scrollTop=stp;
}
$('projects').addEventListener('click',ev=>{
  const t=ev.target,bt=t.closest&&t.closest('[data-p]');
  if(bt){const res=Sim.buyProject(bt.getAttribute('data-p'));toast(res.msg,!res.ok);renderProjects(true);refreshPalette();showLevel();return;}
  const go=t.closest&&t.closest('[data-go]');
  if(go){ev.preventDefault();const id=go.getAttribute('data-go'),p=Sim.PROJ.find(x=>x.id===id);if(p){prBr=p.br;prSel=id;renderProjects(true);const e=$('prMain').querySelector(`[data-n="${id}"]`);if(e&&e.scrollIntoView)e.scrollIntoView({block:'center'});}return;}
  const nv=t.closest&&t.closest('[data-br]');
  if(nv){prBr=nv.getAttribute('data-br');$('prMain').scrollTop=0;renderProjects(true);return;}
  const n=t.closest&&t.closest('[data-n]');
  if(n){prSel=n.getAttribute('data-n');renderProjects(true);return;}
  if(t===$('projects'))openProjects(false);
});
$('prClose').addEventListener('click',()=>openProjects(false));
$('projBtn').addEventListener('click',()=>openProjects($('projects').hidden));
// la palette mostra solo gli strumenti posseduti
let palKey='';
function refreshPalette(){
  const key=CATS.map(c=>c.ids.filter(owns).join()).join('|');
  if(key===palKey)return;palKey=key;
  for(const c of CATS)catBtns[c.id].style.display=c.ids.some(owns)?'':'none';
  if(!CATS.find(c=>c.id===curCat)||!CATS.find(c=>c.id===curCat).ids.some(owns))curCat='tools';
  setCat(curCat);if(!owns(tool))setTool('select');
}
function newProjects(){return Sim.PROJ.some(p=>{if(p.ed)return false;const q=Sim.projectState(p.id);return !q.owned&&!q.locked&&!q.need.length&&q.afford;});}

// ---------- bisogni di una casa (felicità) ----------
function needsHtml(b){
  const n=Sim.needsOf(b),row=(t,v,m)=>`<div class="need"><span>${v>=m?'✓':'✗'} ${t}</span><b>${v}/${m}</b></div>`;
  const top=(()=>{let m=0;for(const id of b.members){const o=Sim.villagers().find(x=>x.id===id);if(o&&!o.child)m=Math.max(m,Sim.lvOf(o));}return m;})();
  const lvr=b.level<Sim.MAXLV?`<div class="need"><span>${b.flags.lv?'✓':'✗'} Per salire serve un abitante di livello ${b.level+1} (o con un lavoro migliore)</span><b>${top?'oggi '+top:'–'}</b></div>`:'';
  return row('Cibo',n.food,30)+row('Casa (caldo, legna, quiete, spazio)',Math.round(n.home),25)+row('Acqua (pozzo vicino)',n.water,25)+(n.hasChurch?row('Chiesa vicina',n.church,20):'<div class="need"><span>• Chiesa: serve dal livello 2</span><b>–</b></div>')+lvr;
}
// v175: livello (ceto) dell'abitante, rendimento sul lavoro e bisogni in più
function cetoHtml(v){
  if(v.child)return '';
  const lv=Sim.lvOf(v),h=v.home&&Sim.buildings().get(v.home),jb=v.job&&Sim.buildings().get(v.job);
  let t2='';let t=`<h4>Ceto</h4><div class="need"><span><b>${Sim.CETO[lv-1]}</b> (livello ${lv} di ${Sim.LVMAX})</span><b>${lv>=Sim.LVMAX?'non lavora':Math.min(100,Math.round((v.lx||0)/Sim.LV_XP[lv]*100))+'%'}</b></div>`;
  if(lv<Sim.LVMAX){const r=Sim.lvNext(v),tn=Sim.CETO[r.target-1].toLowerCase(),row=(ok,x)=>`<div class="need"><span>${ok?'✓':'✗'} ${x}</span><b></b></div>`;
    t2=`<div class="need"><span>Per diventare ${tn}:</span><b></b></div>`+(r.target>=Sim.LVMAX?'':row(r.job,'un lavoro migliore (livello '+r.target+', paga più alta)'))+row(r.house,'una casa migliore ('+Sim.LVNAME[r.target-1]+')')+row(r.needs.length===0,r.needs.length?'i nuovi bisogni: '+r.needs.join(', '):'i nuovi bisogni soddisfatti');
    t+=t2;}
  if(jb&&Sim.WORKLV[jb.type]){const w=Sim.WORKLV[jb.type];t+=`<p>${Sim.BT[jb.type].name} è un luogo di livello ${w}: ${w===lv?'è il suo livello, rende al massimo':'rende al '+Math.round(Sim.lvFit(v)*100)+'%'}.</p>`;}
  if(h&&h.state==='done'&&h.level<lv)t+=`<p><span class="tag bad">Casa troppo modesta</span> ${Sim.LVNAME[h.level-1]} per un ${Sim.CETO[lv-1].toLowerCase()}: è scontento. Può convincere la famiglia a migliorarla, trasferirsi o chiamare gente del suo livello.</p>`;
  const lk=Sim.lvLacks(v);if(lk.length)t+='<p><span class="tag bad">Gli mancano</span> '+lk.join(', ')+'</p>';
  return t;
}
function villagerNeedsHtml(v){
  if(!v.n)return '';
  const hb=v.home&&Sim.buildings().get(v.home);
  return '<h4>Bisogni</h4>'+Object.keys(Sim.NEEDS).map(k=>{
    if(k==='church'&&!(hb&&hb.level>=2))return '';
    const m=Math.round(v.n[k]),low=m<Sim.NEED_LOW;
    return `<div class="need"><span>${Sim.NEEDS[k].n}${low?' · lo cerca':''}</span><b>${m}%</b></div><div class="bar"><i style="width:${m}%${low?';background:var(--blood,#a33)':''}"></i></div>`;
  }).join('');
}
function skillHtml(sk,skf,jobType){
  const ks=Object.keys(sk||{}).filter(k=>sk[k]>=1).sort((a,b)=>sk[b]-sk[a]);if(!ks.length)return '';
  return '<h4>Bravura</h4>'+ks.map(k=>{const pts=Math.min(100,sk[k]),l=Sim.skLevel({sk},k),fl=(skf&&skf[k])||0,bonus=Math.round(Sim.SK_BONUS*pts);
    return `<div class="need"><span>${Sim.TRADENAME[k]||k}: ${Sim.SKNAME[l]}${k===jobType?' · lo esercita':''}${fl?' · non scende sotto '+fl:''}${k===jobType&&bonus?' · +'+bonus+'% di resa':''}</span><b>${Math.round(pts)}/100</b></div><div class="bar"><i style="width:${Math.round(pts)}%"></i></div>`;}).join('');
}
// ---------- scheda abitante ----------
let cardId=null,cardHtml='';
function relLink(id){const r=Sim.reg.get(id);if(!r)return '?';return `<span class="lk" data-v="${id}">${esc(r.name)} ${esc(r.fam)}</span>${r.died!==null&&r.cause!=='left'?' †':''}`;}
function openCard(id){cardId=id;cardHtml='';$('card').hidden=false;renderCard();}
function closeCard(){cardId=null;$('card').hidden=true;}
function renderCard(){
  if(cardId===null)return;
  const r=Sim.reg.get(cardId);if(!r){closeCard();return;}
  const v=Sim.villagers().find(x=>x.id===cardId),dead=r.died!==null;
  const age=dead?r.ageD:Math.floor(v.age),child=v?v.child:age<14;
  const sexT=r.sex==='M'?'Uomo':'Donna',ageT=child?(r.sex==='M'?'Bambino':'Bambina'):sexT;
  let h=`<h2>${esc(r.name)} ${esc(r.fam)}</h2><div class="sub">${ageT}, ${age} anni${dead?(r.cause==='left'?' · partito/a dal paese ':' · morto/a ')+Sim.dateStr(r.died):''}</div>`;
  h+='<h4>Mestiere</h4>';
  if(dead)h+=`<p>${r.trade?Sim.TRADENAME[r.trade]:'Nessun mestiere'}${r.inh?' <span class="tag">ereditato</span>':''}</p><p>${r.cause?({age:'Morto di vecchiaia.',cold:'Morto di freddo.',hunger:'Morto di fame.',ill:'Morto di malattia.',raid:'Caduto difendendo il borgo dai briganti.',wolf:'Sbranato dai lupi.',left:'Ha lasciato il paese perché infelice.'})[r.cause]||'':''}</p>`;
  else{h+=`<p>${child?(age<6?'Gioca in giardino':'Gioca e studia'):esc(Sim.roleText(v))}${v.hp!==undefined&&v.hp<100?' · ferito ('+Math.round(v.hp)+'%)':''}${v.trade&&!child?` · mestiere: ${Sim.TRADENAME[v.trade]}`:''}${v.inh?' <span class="tag">ereditato</span>':''}</p>`;}
  if(!dead&&v.job){const jb=Sim.buildings().get(v.job);if(jb&&!jb.owner&&!v.child)h+=`<p>Stipendio: ${Sim.wageOf(v,jb)} d'argento al giorno${Sim.EDU_JOBS.has(jb.type)?(v.schooled?' (lavoro da istruiti)':' (lavoro da istruiti, ma non sa leggere e scrivere: stipendio da artigiano)'):''} · guadagnato in tutto: ${Sim.money(v.pay|0)}</p>`;}
  if(!dead&&v.job){const cd=Math.round(Sim.commuteOf(v));h+=`<p>Casa-lavoro: ${cd} celle${cd>Sim.COMMUTE_OK?' <span class="tag bad">troppo lontano: scontento</span>':''}</p>`;}
  if(!dead)h+=villagerNeedsHtml(v);
  if(!dead)h+=cetoHtml(v);
  {const jb0=!dead&&v.job&&Sim.buildings().get(v.job);h+=skillHtml(dead?r.sk:v.sk,dead?null:v.skf,jb0?jb0.type:null);}
  h+='<h4>Istruzione</h4>';
  const sch=dead?r.schooled:v.schooled;
  if(!dead&&child){const p=Math.min(100,Math.round(v.edu/3));h+=`<p>${age<6?'Troppo piccolo per la scuola.':'Frequenta la scuola, se c\'è un maestro.'}</p><div class="bar"><i style="width:${p}%"></i></div><p>Apprendimento: ${p}%</p>`;}
  else h+=`<p>${sch?'Sa leggere e scrivere: lavora meglio (+25%) e a tavola consuma meno cibo (-25%).':'Non sa leggere né scrivere.'}</p>`;
  if(!dead){
    h+='<h4>Salute</h4>';
    if(v.ill)h+=`<p>Malato: ${Sim.DIS[v.ill.k].n} <span class="tag bad">a letto</span></p>`;
    else h+=`<p>In salute${v.immT>S.t?' · immune per un po\'':''}.</p>`;
    const hb=v.home&&Sim.buildings().get(v.home),tr=v.trait&&Sim.TRAITS[v.trait];
    h+='<h4>Carattere e felicità</h4>'+(tr?`<p><span class="tag bad">${tr.n}</span> ${tr.d}</p>`:'<p>Nessun difetto particolare.</p>')+`<div class="bar"><i style="width:${v.joy}%"></i></div><p>Felicità: ${v.joy}/100${v.joy<25?' · pensa di andarsene':v.joy<35?' · scontento, lavora meno':''}</p>`+(hb?needsHtml(hb):'');
    h+='<h4>Casa</h4>'+(hb?`<p>${Sim.LVNAME[hb.level-1]} · felicità ${hb.well}/100 · legna ${hb.goods.firewood}/${Sim.fuelNeed()}</p>`:'<p>Senza casa.</p>');
  }
  if(dead&&r.trait)h+=`<h4>Carattere</h4><p>${Sim.TRAITS[r.trait].n}: ${Sim.TRAITS[r.trait].d}</p>`;
  h+='<h4>Parenti</h4>';
  const par=r.par.map(relLink).join(', ')||'sconosciuti (arrivato da fuori)',kids=r.kids.map(relLink).join(', ')||'nessuno';
  h+=`<p>Genitori: ${par}</p><p>Figli: ${kids}</p>`;
  if(!dead){const hb=v.home&&Sim.buildings().get(v.home);if(hb){const oth=hb.members.filter(i=>i!==cardId&&!r.kids.includes(i)&&!r.par.includes(i));if(oth.length)h+=`<p>In casa con: ${oth.map(relLink).join(', ')}</p>`;}}
  h+='<h4>Storia</h4><ul class="log">'+r.log.slice().reverse().map(e=>`<li>${esc(e.txt)}<em>${Sim.dateStr(e.t)}</em></li>`).join('')+'</ul>';
  if(h!==cardHtml){cardHtml=h;$('cardBody').innerHTML=h;}
  $('cardHome').disabled=dead||!(v&&v.home);$('cardHome').style.opacity=$('cardHome').disabled?.5:1;
}
$('cardClose').addEventListener('click',closeCard);
$('card').addEventListener('click',ev=>{if(ev.target===$('card')){closeCard();return;}const l=ev.target.closest&&ev.target.closest('[data-v]');if(l)openCard(+l.getAttribute('data-v'));});
$('cardHome').addEventListener('click',()=>{const v=Sim.villagers().find(x=>x.id===cardId);const b=v&&v.home&&Sim.buildings().get(v.home);if(!b)return;closeCard();const [cx,cz]=footCenter(b);cam.x=cx;cam.z=cz;cam.goal=Math.min(cam.goal,34);select(b.id);});
$('selList').addEventListener('click',ev=>{const pbt=ev.target.closest&&ev.target.closest('[data-post]');const prb=ev.target.closest&&ev.target.closest('[data-prio]');if(prb&&sel){Sim.setPrio(sel,prb.getAttribute('data-prio'));selCacheList=null;refreshSel();return;}if(pbt&&sel){Sim.setPost(sel,pbt.getAttribute('data-post'));selCacheList=null;refreshSel();return;}const cbt=ev.target.closest&&ev.target.closest('[data-crop]');if(cbt&&sel){Sim.setFarmCrop(sel,cbt.getAttribute('data-crop'));groundDirty=true;selCacheList=null;refreshSel();return;}const rbt=ev.target.closest&&ev.target.closest('[data-rot]');if(rbt&&sel){Sim.setFarmRot(sel,rbt.getAttribute('data-rot')==='1');groundDirty=true;selCacheList=null;refreshSel();return;}const pbt2=ev.target.closest&&ev.target.closest('[data-plan]');if(pbt2&&sel){const pp=pbt2.getAttribute('data-plan').split(':');Sim.setFarmPlan(sel,+pp[0],pp[1]);groundDirty=true;selCacheList=null;refreshSel();return;}if(ev.target.closest&&ev.target.closest('[data-trade]')){openTrade(true);return;}const l=ev.target.closest&&ev.target.closest('[data-v]');if(l)openCard(+l.getAttribute('data-v'));});
addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!$('card').hidden)closeCard();});

// ---------- v27: pannello dettagli Abitanti e Felicità ----------
// Si apre cliccando i chip Abitanti o Felicità del cruscotto; si aggiorna da solo (updateHUD → renderPop).
let popOpen=false,popTab='pop',popHtml='';
const AGEB=[['0–5 anni',0,6],['6–13 anni (età scolare)',6,14],['14–39 anni',14,40],['40–54 anni',40,55],['55 anni e oltre',55,999]];
// etichetta stabile (non cambia a ogni passo dell'abitante: la lista non si ridisegna di continuo)
function stableRole(v){
  if(v.child)return v.age<6?'piccolo':'in età scolare';
  const b=v.job&&Sim.buildings().get(v.job);
  return b?(Sim.TRADENAME[b.type]||BT[b.type].name).toLowerCase():'a casa';
}
function whyV(v){
  const b=v.home&&Sim.buildings().get(v.home),r=[];
  if(!b||b.state!=='done')r.push('senza casa');
  else{const f=b.flags;
    if(!f.food)r.push('cibo scarso');if(!f.water)r.push('niente acqua');
    if(!f.heat)r.push('al freddo');else if(!f.fuel)r.push('poca legna');
    if(!f.attr)r.push('zona rumorosa');if(b.level>=2&&!f.church)r.push('chiesa lontana');
    if(b.members.length>Sim.capOf(b))r.push('casa affollata');}
  if(v.ill)r.push('malato');
  if(v.trait==='brontolone'||v.trait==='litigioso')r.push(Sim.TRAITS[v.trait].n.toLowerCase());
  return r;
}
const popRow=(a,b)=>`<div class="row"><span>${a}</span><b>${b}</b></div>`;
function popPeople(st){
  const vs=Sim.villagers(),S2=Sim.S,adults=vs.filter(v=>!v.child);
  let h=`<div class="kv"><div>Abitanti<b>${st.pop}/${st.cap}</b></div><div>Bambini<b>${st.children}</b></div><div>Adulti<b>${adults.length}</b></div><div>Istruiti<b>${st.schooled}</b></div><div>Malati<b>${st.sick}${st.plague?' ☣':''}</b></div><div>Al lavoro<b>${st.jobs}/${st.slots}</b></div>${(()=>{const m=Sim.maintStats();return `<div>Edifici logori<b>${m.worn}/${m.total}</b></div><div>Riparazioni<b>${m.repairs}</b></div><div>Difficoltà<b>${Sim.DIFFS[m.diff]?Sim.DIFFS[m.diff].n:'-'}</b></div>`;})()}</div>`;
  const at=st.att;
  h+='<h4>Capacità e attrattiva</h4>'+popRow('Posti nelle case',st.capHouses)+popRow('Bonus di attrattiva',`+${st.capBonus}`)+popRow('Adulti senza lavoro',at.unemp)+popRow('Attrattiva (felicità ÷ disoccupati)',Math.round(at.a*100)+'%');
  h+='<p style="opacity:.75;font-size:12px">Più gli abitanti sono felici e meno adulti sono senza lavoro, più gente vuole trasferirsi, anche oltre i posti delle case (in case un po\' affollate).</p>';
  {const cnt=[0,0,0,0,0];for(const o of Sim.villagers())if(!o.child)cnt[Sim.lvOf(o)-1]++;h+='<h4>Ceti</h4>'+Sim.CETO.map((n,i)=>popRow(n+' (livello '+(i+1)+')',cnt[i])).join('');}
  h+='<h4>Casa e lavoro</h4>'+popRow('Distanza media casa-lavoro',Math.round(st.avgCommute)+' celle')+popRow(`Lavorano lontano (oltre ${Sim.COMMUTE_OK} celle): scontenti`,`${st.far}/${st.commuters}`)+popRow('Bravura media nel mestiere',st.avgSkill.toFixed(1)+' / '+Sim.SKMAX)+popRow('Maestri (livello massimo)',st.masters);
  h+='<h4>Per età</h4>'+AGEB.map(([t,a,b])=>popRow(t,vs.filter(v=>v.age>=a&&v.age<b).length)).join('');
  const jc={};let home=0;
  for(const v of adults){const b=v.job&&Sim.buildings().get(v.job);if(b)jc[b.type]=(jc[b.type]||0)+1;else home++;}
  h+='<h4>Mestieri degli adulti</h4>'+Object.keys(jc).sort((a,b)=>jc[b]-jc[a]).map(k=>popRow(Sim.TRADENAME[k]||BT[k].name,jc[k])).join('')+popRow('A casa (giardino, bottega, commissioni)',home);
  h+='<h4>Case</h4>'+[1,2,3,4,5].filter(l=>st.levels[l]).map(l=>popRow(Sim.LVNAME[l-1],st.levels[l])).join('');
  const d=S2.deathsBy;
  h+='<h4>Nascite, arrivi e partenze</h4>'+popRow('Nati in paese',S2.births)+popRow('Viandanti diventati abitanti',S2.settled)+popRow('Partiti perché infelici',S2.left)+popRow('Morti in tutto',S2.deaths)+popRow('di vecchiaia · freddo · fame · malattia · in battaglia',`${d.age} · ${d.cold} · ${d.hunger} · ${d.ill} · ${d.raid||0}`)+popRow('sbranati dai lupi',d.wolf||0)+popRow('Trasferimenti tra case',S2.moves);
  const list=vs.slice().sort((a,b)=>a.fam.localeCompare(b.fam)||b.age-a.age);
  h+=`<h4>Tutti gli abitanti (${vs.length}) · a destra la felicità</h4><div class="popList">`+(list.map(v=>popRow(`<span class="lk" data-v="${v.id}">${esc(v.name)} ${esc(v.fam)}</span> · ${v.age|0} anni · ${esc(stableRole(v))}`,v.joy)).join('')||'<div class="row"><span>Nessun abitante.</span></div>')+'</div>';
  return h;
}
function popJoy(st){
  const vs=Sim.villagers(),hs=[...Sim.buildings().values()].filter(b=>b.type==='house'&&b.state==='done');
  const n=vs.length,cnt=k=>vs.filter(v=>v.trait===k).length;
  let h=`<div class="kv"><div>Felicità media<b>${Math.round(st.avgJoy)}/100</b></div><div>Scontenti (sotto 35)<b>${st.unhappy}</b></div><div>Malati<b>${st.sick}</b></div><div>Brontoloni<b>${cnt('brontolone')}</b></div><div>Litigiosi<b>${cnt('litigioso')}</b></div></div>`;
  const BK=[['Pensano di andarsene (sotto 25)',0,25,'bad'],['Scontenti, lavorano meno (25–34)',25,35,'bad'],['Così così (35–59)',35,60,'mid'],['Contenti (60–79)',60,80,''],['Felici (80–100)',80,101,'']];
  h+='<h4>Come stanno gli abitanti</h4>'+BK.map(([t,a,b,c])=>{const k=vs.filter(v=>v.joy>=a&&v.joy<b).length;return popRow(t,k)+`<div class="bar ${c}"><i style="width:${n?Math.round(k/n*100):0}%"></i></div>`;}).join('');
  if(!hs.length)return h+'<p>Nessuna casa ancora: la felicità dipende da cibo, casa, acqua e (dal livello 2) chiesa.</p>';
  const mean=(arr,f)=>arr.length?arr.reduce((a,x)=>a+f(x),0)/arr.length:0;
  const hc=hs.filter(b=>b.level>=2),nd=hs.map(b=>Sim.needsOf(b)),ndc=hc.map(b=>Sim.needsOf(b));
  const over=b=>b.members.length>Sim.capOf(b);
  const NEED=[
    {t:'Cibo',max:30,v:mean(nd,x=>x.food),tip:'Servono più tipi di cibo: orti, galline, pesca, caccia e baratti al mercato.'},
    {t:'Casa (caldo, legna, quiete, spazio)',max:25,v:mean(nd,x=>x.home),tip:'Controlla la legna da ardere (giardini della legna e mercato), il rumore di cave e taglialegna vicino alle case, il sovraffollamento.'},
    {t:'Acqua',max:25,v:mean(nd,x=>x.water),tip:'Costruisci pozzi: ognuno serve le case entro '+Sim.WELL_R+' celle.'},
    {t:'Chiesa (case dal livello 2)',max:20,v:mean(ndc,x=>x.church),tip:'Costruisci una chiesa: serve le case entro '+Sim.CHURCH_R+' celle.',skip:!hc.length}
  ];
  h+='<h4>I bisogni delle case (media)</h4>';
  let worst=null,wp=2;
  for(const x of NEED){
    if(x.skip){h+=popRow(x.t,'–');continue;}
    const p=x.v/x.max;if(p<wp){wp=p;worst=x;}
    h+=popRow(x.t,`${Math.round(x.v)}/${x.max}`)+`<div class="bar ${p<.5?'bad':p<.8?'mid':''}"><i style="width:${Math.round(p*100)}%"></i></div>`;
  }
  const P=(t,k)=>popRow(t,k?`${k} / ${hs.length} case`:'✓ nessuna');
  const farc=hc.filter(b=>!b.flags.church).length;
  h+='<h4>Problemi nelle case</h4>'+P('Cibo scarso o fame',hs.filter(b=>!b.flags.food).length)+P('Senza acqua vicina',hs.filter(b=>!b.flags.water).length)+P('Al freddo (senza legna)',hs.filter(b=>!b.flags.heat).length)+P('Legna sotto scorta',hs.filter(b=>b.flags.heat&&!b.flags.fuel).length)+P('Zona rumorosa',hs.filter(b=>!b.flags.attr).length)+P('Case affollate',hs.filter(over).length)+(hc.length?popRow('Chiesa lontana (livello 2+)',farc?`${farc} / ${hc.length} case`:'✓ nessuna'):'');
  if(worst&&wp<.85)h+=`<div class="popTip"><b>Il punto debole è: ${esc(worst.t)}.</b> ${worst.tip}</div>`;
  const low=vs.slice().sort((a,b)=>a.joy-b.joy).slice(0,10);
  h+='<h4>I più scontenti</h4><div class="popList">'+low.map(v=>{const w=whyV(v);return popRow(`<span class="lk" data-v="${v.id}">${esc(v.name)} ${esc(v.fam)}</span> · ${v.age|0} anni${w.length?' · '+esc(w.join(', ')):''}`,v.joy);}).join('')+'</div>';
  return h;
}
// v74: scheda del Cibo: che cibi ci sono nel borgo, nei Granai/Magazzini (scorte comuni) e nelle case (dispense delle famiglie)
const FOOD_LIST=[['meat','Carne'],['fish','Pesce'],['veg','Ortaggi'],['game','Selvaggina'],['berries','Bacche'],['eggs','Uova'],['bread','Pane'],['grain','Grano'],['flour','Farina'],['cured','Conserve'],['cheese','Formaggio'],['beer','Birra'],['wine','Vino']];
function foodCounts(){
  const S2=Sim.S,st={},ho={};let nh=0;
  for(const [k] of FOOD_LIST){st[k]=Math.max(0,Math.floor(S2.stock[k]||0));ho[k]=0;}
  for(const b of Sim.buildings().values()){if(b.type!=='house'||b.state!=='done'||!b.goods)continue;nh++;for(const [k] of FOOD_LIST)ho[k]+=Math.max(0,Math.floor(b.goods[k]||0));}
  return {st,ho,nh};
}
function popFood(st){
  const c=foodCounts();let h='';
  const tS=FOOD_LIST.reduce((a,[k])=>a+c.st[k],0),tH=FOOD_LIST.reduce((a,[k])=>a+c.ho[k],0);
  h+=`<div class="kv"><div>Nei Granai e Magazzini<b>${tS}</b></div><div>Nelle case<b>${tH}</b></div><div>Tipi di cibo<b>${FOOD_LIST.filter(([k])=>c.st[k]+c.ho[k]>0).length}/${FOOD_LIST.length}</b></div></div>`;
  h+='<h4>Che cibi abbiamo</h4><div class="row"><span><i>Cibo</i></span><b><i>Granai · Case</i></b></div>';
  for(const [k,n] of FOOD_LIST){const tot=c.st[k]+c.ho[k];h+=popRow(`<span style="opacity:${tot?1:.45}">${n}</span>`,`<span style="opacity:${tot?1:.45}">${c.st[k]} · ${c.ho[k]}</span>`);}
  const kinds=['meat','fish','veg','game','berries','eggs'].filter(k=>c.st[k]+c.ho[k]>0).length;
  h+=`<div class="popTip"><b>Varietà.</b> Gli abitanti stanno meglio se mangiano cibi diversi (carne, pesce, ortaggi, selvaggina, bacche, uova, pane…): ${kinds} dei 6 cibi freschi sono presenti. La selvaggina arriva dai cacciatori e dalle case che cacciano; la carne viene dagli allevamenti; le bacche le raccolgono le famiglie nel sottobosco in estate e in autunno.</div>`;
  h+=`<p style="opacity:.75;font-size:12px">La farina diventa pane al forno. Le conserve (carne e pesce sotto sale) durano a lungo. Il cibo nelle case è la dispensa delle famiglie (${c.nh} case).</p>`;
  h+=`<p><button class="btn sm" type="button" data-libro="conserve">📖 Come si fanno le conserve?</button></p>`;
  return h;
}
// v113: scheda Risorse: tutte le scorte dei Magazzini e Granai a categorie (le stesse dell'elenco di Magazzino e Granaio); le merci nuove di STKNAME compaiono da sole
function popRes(st){
  const S2=Sim.S;let h='';const cap=Sim.stats();
  const seen=new Set();
  let hasCharcoal=false;for(const b of Sim.buildings().values())if(b.type==='charcoal'&&b.state==='done'){hasCharcoal=true;break;} // v202.4: con una Carbonaia il Carbone si vede sempre, anche a zero
  for(const [n,ks] of STK_GROUPS){
    const rows=ks.filter(k=>STKNAME[k]&&((S2.stock[k]||0)>0||['wood','stone','iron','planks','clay','bricks','bars'].includes(k)||(k==='charcoal'&&hasCharcoal)));
    if(!rows.length)continue;let tot=0;let body='';
    for(const k of rows){seen.add(k);const v=Math.floor(S2.stock[k]||0);tot+=v;body+=popRow(`<span style="opacity:${v?1:.45}">${STKNAME[k]}</span>`,`<span style="opacity:${v?1:.45}">${v}</span>`);}
    h+=`<h4>${n} · ${tot}</h4>`+body;
  }
  const rest=Object.keys(S2.stock).filter(k=>!seen.has(k)&&STKNAME[k]&&!STK_GROUPS.some(g=>g[1].includes(k))&&(S2.stock[k]||0)>0);
  if(rest.length){h+='<h4>Altro</h4>';for(const k of rest)h+=popRow(STKNAME[k],Math.floor(S2.stock[k]));}
  h+=`<p style="opacity:.75;font-size:12px">Sono le scorte nei Magazzini e nei Granai. Il cibo nelle case si vede nella scheda Cibo.</p>`;
  return h;
}
// v149: i gruppi della barra si espandono con più informazioni (si aggiornano mentre sono aperti)
function popJobs(st){
  let h=`<div class="kv"><div>Posti<b>${st.slots}</b></div><div>Occupati<b>${st.jobs}</b></div><div>All'opera<b>${st.working}</b></div><div>Liberi<b>${Math.max(0,st.slots-st.jobs)}</b></div></div>`;
  h+='<h4>Lavori per mestiere</h4><div class="row"><span><i>mestiere (edifici)</i></span><b><i>opera · addetti · posti</i></b></div>';
  for(const j of st.jobList||[])h+=popRow(`${j.name}${j.n>1?' ×'+j.n:''}`,`${j.active} · ${j.workers} · ${j.want}`)+`<div class="bar"><i style="width:${j.want?Math.min(100,Math.round(j.workers*100/j.want)):0}%"></i></div>`;
  if(!(st.jobList||[]).length)h+='<p>Nessun edificio ha ancora posti di lavoro.</p>';
  h+=`<h4>Popolo</h4>`+popRow('Abitanti',`${st.pop}/${st.cap}`)+popRow('Bambini',st.children||0)+popRow('Malati',st.sick||0)+popRow('Affamati (case)',st.hungry||0);
  h+=`<p>«All'opera» non conta chi dorme, mangia, è malato o sta andando al lavoro. Chi ha un posto ma non è all'opera è in pausa o sta raggiungendo il lavoro.</p>`;
  return h;
}
function popLand(st){
  return `<div class="kv"><div>Cassa<b>${Sim.money(st.coins)}</b></div><div>Baratti<b>${st.barters}</b></div><div>Vendite al banco<b>${st.marketSales||0}</b></div><div>Aiuti tra vicini<b>${st.helps||0}</b></div></div>`+
    popRow('Stagione',Sim.SEASONS[st.season])+popRow('Giorno',`${st.day%Sim.SEASON_DAYS+1}/${Sim.SEASON_DAYS}`)+popRow('Annata',st.year)+popRow('Momento',PHN[st.ph])+
    `<p>Il commercio con le altre città si gestisce dal bottone 💰.</p>`;
}
function renderGroupDetails(){
  const open=document.querySelectorAll?document.querySelectorAll('.rg.open .rgd'):[];if(!open.length)return;const st=Sim.stats();
  for(const d of open){const k=d.getAttribute('data-d');d.innerHTML=k==='res'?popRes(st):k==='food'?popFood(st):k==='pop'?popJobs(st):k==='land'?popLand(st):'';}
}
function renderPop(st){
  if(!popOpen)return;
  st=st||Sim.stats();
  document.querySelectorAll('#pop .popTabs .btn').forEach(b=>b.classList.toggle('on',b.dataset.tab===popTab));
  const h=popTab==='joy'?popJoy(st):popTab==='food'?popFood(st):popTab==='res'?popRes(st):popPeople(st);
  if(h===popHtml)return;
  // conserva la posizione di scorrimento quando il contenuto si aggiorna
  const box=$('popBox'),body=$('popBody'),ql=e=>e.querySelector?e.querySelector('.popList'):null,bs=box.scrollTop,ol=ql(body),ls=ol?ol.scrollTop:0;
  popHtml=h;body.innerHTML=h;
  box.scrollTop=bs;const nl=ql(body);if(nl)nl.scrollTop=ls;
}
function openPop(tab){popTab=tab;popHtml='';popOpen=true;$('pop').hidden=false;renderPop();$('popBox').scrollTop=0;}
function closePop(){popOpen=false;popHtml='';$('pop').hidden=true;}
$('pop').addEventListener('click',ev=>{
  if(ev.target===$('pop')){closePop();return;}
  const t=ev.target.closest&&ev.target.closest('[data-tab]');
  if(t){popTab=t.getAttribute('data-tab');popHtml='';renderPop();$('popBox').scrollTop=0;return;}
  const l=ev.target.closest&&ev.target.closest('[data-v]');if(l)openCard(+l.getAttribute('data-v'));
});
$('popClose').addEventListener('click',closePop);
// Esc chiude prima la scheda dell'abitante, se aperta (capture: gira prima dell'altro gestore)
addEventListener('keydown',ev=>{if(ev.key==='Escape'&&popOpen&&$('card').hidden)closePop();},true);
for(const [id,tab] of [['chipPop','pop'],['chipJoy','joy'],['chipFood','food'],['chipRes','res']]){
  const el=$(id);
  el.addEventListener('click',()=>openPop(tab));
  el.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();ev.stopPropagation();openPop(tab);}});
}

{const cf=$('chipFaith');if(cf){const go=()=>{prSel='church';prSelFromChip=true;openProjects(true);};cf.addEventListener('click',go);cf.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();ev.stopPropagation();go();}});}}

// v79: famiglie che chiedono di fermarsi (accetta / rifiuta)
let petSig='';
function renderPets(){
  const box=$('petBox');if(!box)return;
  const L=(S.pet||[]),O=(S.dio&&S.dio.off)||[],Q=(S.dio&&S.dio.req)||[],A=(S.aid&&S.aid.calls)||[];
  const sig=L.map(p=>p.id).join(',')+'|'+O.map(o=>o.id).join(',')+'|'+Q.map(q=>q.id).join(',')+'|'+A.map(c=>c.id).join(',');
  if(sig!==petSig){
    petSig=sig;
    box.hidden=!(L.length||O.length||Q.length||A.length);
    box.innerHTML=L.map(p=>`<div class="pet" data-pid="${p.id}"><b>Famiglia ${p.fam}</b><div class="pt">${Sim.famText(p)} chiedono di fermarsi in paese<span class="pl"></span></div><div class="pb"><button class="btn" type="button" data-pa="1">Accetta</button><button class="btn" type="button" data-pa="0">Rifiuta</button></div></div>`).join('')
      +O.map(o=>`<div class="pet dio" data-oid="${o.id}"><b>La Diocesi manda ${o.kind==='priest'?'un prete':'un monaco'}</b><div class="pt">Istruito, per ${esc(BT[(Sim.buildings().get(o.ch)||{type:'church'}).type].name.toLowerCase())} · costa ${Sim.money(o.cost)}<span class="pl"></span></div><div class="pb"><button class="btn" type="button" data-oa="1">Accetta</button><button class="btn" type="button" data-oa="0">Rifiuta</button></div></div>`).join('')
      +Q.map(q=>`<div class="pet dio" data-qid="${q.id}"><b>Un messo di ${esc(q.from)}</b><div class="pt">${esc(Sim.reqText(q))} Ricompensa: ${q.fav} Favore<span class="pl"></span></div><div class="pb"><button class="btn" type="button" data-qa="1">Aiuta</button><button class="btn" type="button" data-qa="0">Rifiuta</button></div></div>`).join('')
      +A.map(c=>`<div class="pet dio" data-yid="${c.id}"><b>Un paese vicino chiede aiuto</b><div class="pt">${esc(Sim.aidText(c))}<span class="pl"></span></div><div class="pb"><button class="btn" type="button" data-ya="1">Invia</button><button class="btn" type="button" data-ya="0">Rifiuta</button></div></div>`).join('');
  }
  for(const el of box.querySelectorAll('.pet')){
    const p=L.find(x=>x.id===+el.getAttribute('data-pid'))||O.find(x=>x.id===+el.getAttribute('data-oid'))||Q.find(x=>x.id===+el.getAttribute('data-qid'))||A.find(x=>x.id===+el.getAttribute('data-yid'));const sp=el.querySelector('.pl');
    if(p&&sp)sp.textContent=' · restano '+Math.max(0,Math.ceil((p.exp-S.t)/Sim.DAY*10)/10).toFixed(1).replace('.',',')+' giorni';
  }
}
if($('petBox'))$('petBox').addEventListener('click',ev=>{
  const t=ev.target.closest&&ev.target.closest('[data-pa],[data-oa],[data-qa],[data-ya]');if(!t)return;
  const el=t.closest('.pet');let r;
  if(t.hasAttribute('data-pa')){const id=+el.getAttribute('data-pid');r=t.getAttribute('data-pa')==='1'?Sim.acceptPetition(id):Sim.refusePetition(id);}
  else if(t.hasAttribute('data-oa')){const id=+el.getAttribute('data-oid');r=t.getAttribute('data-oa')==='1'?Sim.acceptOffer(id):Sim.refuseOffer(id);}
  else if(t.hasAttribute('data-ya')){const id=+el.getAttribute('data-yid');r=t.getAttribute('data-ya')==='1'?Sim.acceptAid(id):Sim.refuseAid(id);}
  else{const id=+el.getAttribute('data-qid');r=t.getAttribute('data-qa')==='1'?Sim.acceptRequest(id):Sim.refuseRequest(id);}
  toast(r.msg,!r.ok);petSig='';renderPets();
});
// ---------- HUD ----------
let hudT=0;const PHN={work:'lavoro',meal:'pasto',evening:'sera',night:'notte'};
function updateHUD(){
  updCosts();
  const st=Sim.stats();
  capNow=st.capRes||80;capStoneNow=st.capStone||80;if(attrOn)groundDirty=true;
  $('rWood').textContent=`${S.stock.wood}/${capNow}`;$('rStone').textContent=`${S.stock.stone}/${capStoneNow}`;$('rFood').textContent=st.food;$('rIron').textContent=`${S.stock.iron}`;$('rPlanks').textContent=`${S.stock.planks}`;$('rCoins').textContent=Sim.money(st.coins);$('rGrain').textContent=`${S.stock.grain}·${S.stock.flour}`;
  $('rDay').textContent=`${Sim.SEASONS[st.season]} ${st.day%Sim.SEASON_DAYS+1}/${Sim.SEASON_DAYS} · annata ${st.year} · ${PHN[st.ph]}`;
  $('rPop').textContent=`${st.pop}/${st.cap}`+(st.children?` (👶${st.children})`:'');$('rJobs').textContent=`${st.jobs}/${st.slots}`;$('rWork').textContent=`${st.working}/${st.jobs}`;$('rBarter').textContent=st.barters;
  $('rFire').textContent=`${st.fire}/${st.fireNeed}`;$('rSick').textContent=st.sick+(st.plague?' ☣':'');$('chipSick').classList.toggle('alert',st.sick>0);{const fi=Sim.faithInfo(),cf=$('chipFaith');if(cf){cf.hidden=!fi.active;if(fi.active)$('rFaith').textContent=Math.round(fi.faith)+' · '+fi.favors+(fi.favors===1?' Favore':' Favori');}}$('rWell').textContent=Math.round(st.avgJoy)+(st.unhappy?' · '+st.unhappy+' tristi':'');$('chipJoy').classList.toggle('alert',st.unhappy>0&&st.avgJoy<45);
  refreshCensus();renderPets();refreshLayers();refreshGuide(st);pollEnvoy();refreshPalette();if(!$('projects').hidden)renderProjects();else $('projBtn').classList.toggle('on',newProjects());refreshSel();if(cardId)renderCard();renderPop(st);renderTrade();renderGroupDetails();
  for(const t of TOOLS)if(BT[t.id])toolBtns[t.id].classList.toggle('poor',!Sim.afford(t.id));
}

// v57: fumo dal comignolo quando qualcuno è in casa
const SMK_G=new THREE.SphereGeometry(.12,6,5);
function smokeTick(e,dt,on){
  const b=e.b,sm=e.sm||(e.sm={t:Math.random()*1.5,p:[]});
  sm.t-=dt;
  if(on&&sm.t<=0&&sm.p.length<5){sm.t=.9+Math.random()*.6;
    const [fx,fz]=footCenter(b),hx=Sim.cx2w(b.hx)+(b.hw-1)*CS/2,hz=Sim.cy2w(b.hy)+(b.hh-1)*CS/2;
    const m=new THREE.Mesh(SMK_G,new THREE.MeshBasicMaterial({color:0xd8d4cc,transparent:true,opacity:.55,depthWrite:false}));
    m.position.set(hx+.35*(1+(b.id%3)*.2)-.3,b.dens?1.4+.75*Math.min(3,b.level):.8+.45*b.level+.4,hz-.25);m.userData.a=0;scene.add(m);sm.p.push(m);}
  for(let i=sm.p.length-1;i>=0;i--){const m=sm.p[i];m.userData.a+=dt;const a=m.userData.a;
    m.position.y+=dt*.55;m.position.x+=dt*.12;m.scale.setScalar(1+a*1.4);m.material.opacity=Math.max(0,.55*(1-a/3));
    if(a>=3){scene.remove(m);m.material.dispose();sm.p.splice(i,1);}}
}
function hiddenIn(v){
  const id=occ[v.cell];if(!(id>0))return false;
  const b=Sim.buildings().get(id);if(!b||b.state!=='done')return false;
  return b.type==='house'&&Sim.inHouse(b,v.cell);
}
// ---------- ciclo principale ----------
let started=false;
// ---------- colonna sonora (WebAudio, nessun file esterno) ----------
// Sei brani generati al volo: ognuno ha il suo modo (scala), tempo, strumenti e giri melodici.
// I pulsanti ⏮ ⏭ passano da un brano all'altro; dopo AUTO_NEXT secondi si passa al successivo da soli.
const Music=(function(){
  let ac=null,master=null,on=true,vol=0.5,nextT=0,beat=0,timer=0,drone=[],cur=0,t0=0,onChange=null;
  const AUTO_NEXT=150;
  const MODES={dorian:[0,2,3,5,7,9,10],mixo:[0,2,4,5,7,9,10],aeol:[0,2,3,5,7,8,10],ion:[0,2,4,5,7,9,11],phryg:[0,1,3,5,7,8,10],lyd:[0,2,4,6,7,9,11]};
  // name: titolo · mode/root: scala e nota base (Hz) · bpm: tempo di giornata · pats: giri di 4 gradi · alt: grado su cui si sposta ogni 32 colpi
  // oct: ottava della melodia · g: volume pizzicato · dec: durata pizzicato · br: luminosità · busy: pizzica anche i controtempi
  // flute: probabilità del flauto · fo: salto del flauto in gradi (7 = un'ottava) · bell: ogni quanti colpi la campana (0 = mai) · bf: nota della campana (Hz) · bellEve: solo di sera
  // pad: accordo lungo ogni 16 colpi (0 = no) · drum: tamburello · drone: due note basse
  const TR=[
    {name:'Sera al borgo',mode:'dorian',root:146.83,bpm:84,pats:[[0,2,4,2],[0,4,2,4],[0,2,4,6],[-1,2,4,2]],alt:-1,oct:0,g:0.1,dec:1.1,br:2600,busy:0,flute:0.5,fo:7,bell:64,bf:392,bellEve:1,pad:0,drum:0,drone:[73.42,110],dg:0.035},
    {name:'Giorno di mercato',mode:'mixo',root:196,bpm:100,pats:[[0,2,4,5],[4,2,0,2],[0,4,5,4],[2,4,7,4]],alt:3,oct:0,g:0.1,dec:0.8,br:3400,busy:1,flute:0.7,fo:7,bell:0,bf:0,bellEve:0,pad:0,drum:1,drone:[98,147],dg:0.03},
    {name:'Vespro all\'abbazia',mode:'aeol',root:110,bpm:54,pats:[[0,2,4,2],[0,3,4,2],[-1,1,3,1],[0,2,4,7]],alt:-2,oct:1,g:0.07,dec:1.8,br:1800,busy:0,flute:0.8,fo:7,bell:32,bf:220,bellEve:0,pad:1,drum:0,drone:[55,82.41],dg:0.04,sparse:1},
    {name:'Danza di primavera',mode:'ion',root:130.81,bpm:108,pats:[[0,2,4,5],[4,5,4,2],[0,4,7,4],[2,4,5,7]],alt:3,oct:1,g:0.09,dec:0.7,br:3800,busy:1,flute:0.6,fo:7,bell:32,bf:392,bellEve:0,pad:0,drum:1,drone:[65.41,98],dg:0.025},
    {name:'Notte sulla valle',mode:'phryg',root:164.81,bpm:48,pats:[[0,1,4,1],[0,4,1,0],[-2,0,1,4],[0,1,3,1]],alt:-1,oct:0,g:0.06,dec:2.2,br:1500,busy:0,flute:0.35,fo:7,bell:48,bf:329.63,bellEve:0,pad:1,drum:0,drone:[82.41,123.47],dg:0.04,sparse:1},
    {name:'Cantico dei campi',mode:'lyd',root:174.61,bpm:72,pats:[[0,2,4,6],[4,2,0,2],[0,4,6,4],[2,6,4,2]],alt:1,oct:0,g:0.09,dec:1.3,br:2800,busy:0,flute:0.5,fo:7,bell:64,bf:261.63,bellEve:0,pad:1,drum:0,drone:[87.31,130.81],dg:0.03}
  ];
  const deg=(d,o)=>{const T=TR[cur],m=MODES[T.mode],n=((d%7)+7)%7;return T.root*Math.pow(2,m[n]/12+Math.floor(d/7)+(o||0));};
  function pluck(t,f,g,dur,br){const o=ac.createOscillator(),e=ac.createGain(),fl=ac.createBiquadFilter();o.type='triangle';o.frequency.value=f;fl.type='lowpass';fl.frequency.setValueAtTime(br||2600,t);fl.frequency.exponentialRampToValueAtTime(500,t+dur);
    e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+0.008);e.gain.exponentialRampToValueAtTime(0.0008,t+dur);o.connect(fl);fl.connect(e);e.connect(master);o.start(t);o.stop(t+dur+0.05);}
  function flute(t,f,g,dur){const o=ac.createOscillator(),lf=ac.createOscillator(),lg=ac.createGain(),e=ac.createGain();o.type='sine';o.frequency.value=f;lf.frequency.value=5;lg.gain.value=f*0.012;lf.connect(lg);lg.connect(o.frequency);
    e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+0.12);e.gain.linearRampToValueAtTime(g*0.7,t+dur*0.7);e.gain.linearRampToValueAtTime(0,t+dur);o.connect(e);e.connect(master);o.start(t);lf.start(t);o.stop(t+dur+0.05);lf.stop(t+dur+0.05);}
  function bell(t,f,g){for(const [m,k] of[[1,1],[2.76,.5],[5.4,.25]]){const o=ac.createOscillator(),e=ac.createGain();o.type='sine';o.frequency.value=f*m;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g*k,t+0.01);e.gain.exponentialRampToValueAtTime(0.0005,t+3.5);o.connect(e);e.connect(master);o.start(t);o.stop(t+3.6);}}
  // tamburello: un colpo sordo che scende di tono
  function thump(t,g){const o=ac.createOscillator(),e=ac.createGain();o.type='sine';o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(48,t+0.12);e.gain.setValueAtTime(g,t);e.gain.exponentialRampToValueAtTime(0.0008,t+0.25);o.connect(e);e.connect(master);o.start(t);o.stop(t+0.3);}
  // accordo lungo e morbido (due sega leggermente stonate per nota, filtrate)
  function pad(t,fs,g,dur){for(const f of fs)for(const dt of[-4,4]){const o=ac.createOscillator(),fl=ac.createBiquadFilter(),e=ac.createGain();o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;fl.type='lowpass';fl.frequency.value=700;
    e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+dur*0.35);e.gain.linearRampToValueAtTime(0,t+dur);o.connect(fl);fl.connect(e);e.connect(master);o.start(t);o.stop(t+dur+0.05);}}
  function startDrone(){const T=TR[cur];drone=[];for(const f of T.drone){const o=ac.createOscillator(),fl=ac.createBiquadFilter(),e=ac.createGain();o.type='sawtooth';o.frequency.value=f;fl.type='lowpass';fl.frequency.value=260;e.gain.value=on?T.dg:0;o.connect(fl);fl.connect(e);e.connect(master);o.start();drone.push({o,e});}}
  function stopDrone(){for(const d of drone){d.e.gain.setTargetAtTime(0,ac.currentTime,0.15);d.o.stop(ac.currentTime+1.2);}drone=[];}
  let pat=TR[0].pats[0];
  function go(i){
    cur=((i%TR.length)+TR.length)%TR.length;beat=0;pat=TR[cur].pats[0];
    if(ac){stopDrone();startDrone();nextT=ac.currentTime+0.15;t0=nextT;}
    if(onChange)onChange(cur,TR[cur].name);
  }
  function tick(){
    if(!ac||!on)return;
    const T=TR[cur],mood=S.ph;
    const bpm=T.bpm*(mood==='night'?0.667:mood==='evening'?0.786:mood==='meal'?0.929:1),sp=60/bpm/2;
    while(nextT<ac.currentTime+0.6){
      const t=nextT,st=beat%8;
      if(st===0&&beat>0&&t-t0>AUTO_NEXT){go(cur+1);continue;}
      if(st===0){pat=T.pats[(beat/8|0)%T.pats.length]; if(Math.random()<.4)pat=T.pats[(Math.random()*T.pats.length)|0];}
      const root=(((beat/32)|0)%2)?T.alt:0;
      const gap=T.sparse?st%4===0:(st%2===0||mood==='work'||T.busy);
      if(gap){const d=pat[(st>>1)%4]+root+(st%2?2:0);if(!(mood==='night'&&st%4)){pluck(t,deg(d,T.oct),mood==='night'?T.g*0.7:T.g,T.dec,T.br);}}
      if(st===0)pluck(t,deg(root,T.oct-1),0.12,1.6,T.br);
      if(st===4&&mood!=='night'&&Math.random()<T.flute)flute(t,deg(pat[(Math.random()*4)|0]+T.fo,T.oct),0.05,sp*(T.pad?6:3.5));
      if(T.drum&&mood!=='night'&&(st===0||st===4||(st===6&&T.busy)))thump(t,st===0?0.1:0.06);
      if(T.pad&&beat%16===0)pad(t,[deg(root,T.oct-1),deg(root+2,T.oct-1),deg(root+4,T.oct-1)],mood==='night'?0.008:0.012,sp*16);
      if(T.bell&&beat%T.bell===0&&(!T.bellEve||mood==='evening'))bell(t,T.bf,0.04);
      beat++;nextT+=sp;
    }
  }
  // ---- v178: suoni dei messaggi (stessi strumenti della musica, passano dal volume e dal pulsante ♪) ----
  // knock: una famiglia bussa alle porte · alarm: corno di pericolo (briganti, lupi) · good: tre note che salgono (nascita, festa, nuova famiglia)
  // bad: due note che scendono (morti, crolli) · envoy: squillo del messo del Re · note: tocco leggero (tutto il resto) · none: silenzio
  function horn(t,f,g,dur,br){for(const dt of[-5,5]){const o=ac.createOscillator(),fl=ac.createBiquadFilter(),e=ac.createGain();o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;fl.type='lowpass';fl.frequency.value=br;
    e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+0.06);e.gain.setValueAtTime(g,t+dur*0.7);e.gain.linearRampToValueAtTime(0,t+dur);o.connect(fl);fl.connect(e);e.connect(master);o.start(t);o.stop(t+dur+0.05);}}
  function knock(t,g){const o=ac.createOscillator(),e=ac.createGain();o.type='sine';o.frequency.setValueAtTime(210,t);o.frequency.exponentialRampToValueAtTime(75,t+0.08);e.gain.setValueAtTime(g,t);e.gain.exponentialRampToValueAtTime(0.0008,t+0.16);o.connect(e);e.connect(master);o.start(t);o.stop(t+0.2);}
  const SFX={
    knock:t=>{knock(t,0.24);knock(t+0.19,0.2);pluck(t+0.62,523.25,0.12,1.1,3000);pluck(t+0.77,659.25,0.12,1.4,3000);},
    alarm:t=>{horn(t,146.83,0.13,0.55,800);horn(t+0.6,110,0.13,0.9,700);},
    good:t=>{pluck(t,523.25,0.12,0.9,3400);pluck(t+0.12,659.25,0.12,0.9,3400);pluck(t+0.24,783.99,0.12,1.4,3400);},
    bad:t=>{pluck(t,329.63,0.12,1.1,1100);pluck(t+0.28,246.94,0.12,1.8,900);},
    envoy:t=>{horn(t,392,0.08,0.22,2200);horn(t+0.26,392,0.08,0.22,2200);horn(t+0.52,523.25,0.09,0.3,2400);horn(t+0.86,659.25,0.1,0.8,2600);},
    note:t=>{pluck(t,880,0.08,0.7,3000);}
  };
  const SFX_GAP={knock:0.6,alarm:0.6,envoy:0.6},sfxLast={};let sfxAny=-9;
  function sfx(kind){
    if(!ac||!on||kind==='none')return;
    const k=SFX[kind]?kind:'note',now=ac.currentTime,urgent=!!SFX_GAP[k];
    if(now-(sfxLast[k]===undefined?-9:sfxLast[k])<(SFX_GAP[k]||2.5))return;   // lo stesso suono non si ripete di continuo
    if(!urgent&&now-sfxAny<1.2)return;                                          // un messaggio qualunque non copre quello di prima
    sfxLast[k]=now;sfxAny=now;SFX[k](now+0.02);
  }
  function start(){
    if(ac){if(ac.state==='suspended')ac.resume();return;}
    try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ac=new C();master=ac.createGain();master.gain.value=vol*0.8;
      const cp=ac.createDynamicsCompressor();master.connect(cp);cp.connect(ac.destination);startDrone();nextT=ac.currentTime+0.2;t0=nextT;timer=setInterval(tick,200);}catch(e){ac=null;}
  }
  function set(v){on=v;if(master)master.gain.setTargetAtTime(v?vol*0.8:0,ac.currentTime,0.1);const dg=TR[cur].dg;drone.forEach(d=>d.e.gain.setTargetAtTime(v?dg:0,ac.currentTime,0.2));}
  function setVol(v){vol=v;if(master&&on)master.gain.setTargetAtTime(v*0.8,ac.currentTime,0.05);}
  function toast_(){return on;}
  return {start,set,setVol,isOn:toast_,sfx,sfxKinds:()=>Object.keys(SFX),go,next:()=>go(cur+1),prev:()=>go(cur-1),index:()=>cur,name:()=>TR[cur].name,count:()=>TR.length,names:()=>TR.map(t=>t.name),setOnChange:f=>{onChange=f;},_tick:tick,_tracks:TR};
})();
$('musBtn').addEventListener('click',()=>{Music.start();const o=!Music.isOn();Music.set(o);$('musBtn').classList.toggle('on',o);$('musBtn').textContent=o?'♪':'♪̸';});
$('musVol').addEventListener('input',e=>{Music.start();Music.setVol(+e.target.value);});
function showTrack(i,n){const el=$('musName');el.textContent=n;el.title='Brano '+(i+1)+' di '+Music.count()+': '+n;}
Music.setOnChange(showTrack);showTrack(Music.index(),Music.name());
$('musPrev').addEventListener('click',()=>{Music.start();Music.prev();});
$('musNext').addEventListener('click',()=>{Music.start();Music.next();});
$('musBtn').classList.add('on');

// ---------- storia iniziale e scelta del terreno ----------
const STORY=[
 {t:'Anno 1187 · Rocca Nera',x:'Tre estati di grandine e un signore che ha raddoppiato la decima. I granai di Rocca Nera sono vuoti, e chi non può pagare perde la terra. Una sera, a lume di candela, sette famiglie decidono di partire.'},
 {t:'La carovana',x:"Sette carri, qualche gallina, un sacco di sementi e frate Anselmo, che porta con sé una cassa sigillata. «Esiste una valle dimenticata, dove un tempo sorgeva un'abbazia. Là l'acqua è buona e nessun conte reclama la terra.»"},
 {t:'La valle',x:"Dopo undici giorni di strada la nebbia si apre. Boschi fitti, rocce, e qualche vena di ferro che luccica nelle pendici. Il capocarovana, che sei tu, sa che la primavera è appena cominciata: se si danno da fare, il primo raccolto arriverà prima del gelo."},
 {t:'Dove ci fermiamo?',x:"Anselmo ricorda due valli sulla sua mappa. Una ha un lago tranquillo, ricco di pesce. L'altra è attraversata da un fiume che si guada soltanto in due punti. Scegli dove piantare i pali del primo recinto.",choice:true}
];
// ---------- salvataggi (v40) ----------
// Posti: 'auto' (automatico, ogni minuto e quando la pagina si chiude) e 1-3 (manuali), nella memoria del browser (localStorage).
// Ogni salvataggio contiene lo stato della simulazione (Sim.exportState) e quello dell'interfaccia (livello, telecamera, velocità).
// Si può anche esportare in un file .json e importarlo su un altro dispositivo.
const SAVE_PFX='borgovivo.slot.',SAVE_SLOTS=['auto','1','2','3'],SAVE_APP='borgo-vivo',GAME_VER=($('ver').textContent||'').replace(/^v/,'');
let lastAuto=performance.now(),saveErrShown=false;
function makeSave(){
  return {app:SAVE_APP,ver:GAME_VER,at:Date.now(),
    meta:{pop:Sim.villagers().length,date:Sim.dateStr(S.t),day:S.day,lvl:S.rank+1,mode:S.mode},
    ui:{lvl:S.rank,advice:adviceOn,speed,cam:{x:cam.x,z:cam.z,yaw:cam.yaw,pitch:cam.pitch,dist:cam.dist,goal:cam.goal}},
    sim:Sim.exportState()};
}
function writeSlot(k,quiet){
  try{localStorage.setItem(SAVE_PFX+k,JSON.stringify(makeSave()));saveErrShown=false;return true;}
  catch(e){console.error(e);if(!quiet||!saveErrShown){saveErrShown=true;toast('Salvataggio non riuscito: lo spazio del browser è pieno o bloccato. Elimina un salvataggio, oppure usa "Esporta in un file".',true);}return false;}
}
function readSlot(k){
  try{const t=localStorage.getItem(SAVE_PFX+k);if(!t)return null;const w=JSON.parse(t);return w&&w.app===SAVE_APP&&w.sim?w:null;}catch(e){return null;}
}
function newestSave(){let best=null;for(const k of SAVE_SLOTS){const w=readSlot(k);if(w&&(!best||w.at>best.at))best=w;}return best;}
function applySave(w){
  if(!w||w.app!==SAVE_APP||!w.sim)throw new Error('Questo file non è un salvataggio di Borgo Vivo.');
  // v80: il salvataggio ha la dimensione della mappa in cui è stato giocato; se è diversa dalla mappa attuale si può ricaricare il gioco con quella
  const sn=(w.sim&&w.sim.n)||192;
  if(sn!==Sim.N){const mt=sn/Sim.SC;
    if(askOk('Questo salvataggio è di una mappa '+(mt<=64?'normale':'grande')+' ('+mt+'×'+mt+' tile), quella attuale è '+(Sim.MT<=64?'normale':'grande')+'. Ricaricare il gioco con la mappa '+(mt<=64?'normale':'grande')+'? Poi caricalo di nuovo.')){setMapSize(mt);return;}
    throw new Error('Salvataggio di una mappa '+mt+'×'+mt+': scegli quella dimensione nel menu di nuova partita.');}
  Sim.importState(w.sim); // se il salvataggio è rovinato lancia un errore prima di toccare la partita in corso
  const u=w.ui||{};
  started=true;$('story').hidden=true;$('modal').hidden=true;
  closeCard();closePop();select(null);openEdicts(false);openSaves(false);
  $('envoy').hidden=true;envBusy=false;openProjects(false);palKey='';refreshPalette();setAdvice(u.advice!==false);showLevel();
  const c=u.cam;if(c&&['x','z','yaw','pitch','dist','goal'].every(k=>Number.isFinite(c[k])))Object.assign(cam,{x:c.x,z:c.z,yaw:c.yaw,pitch:c.pitch,dist:c.dist,goal:c.goal});
  Music.start();setSpeed(u.speed===0?0:u.speed===3?3:1);
  if(treesDirty)rebuildTrees();if(rocksDirty)rebuildRocks();if(sapsDirty)rebuildSaps();groundDirty=true;
  lastAuto=performance.now();
}
const askOk=m=>typeof confirm!=='function'||confirm(m);
function saveInfo(w){
  const m=w.meta||{},d=new Date(w.at),when=isNaN(d)?'':d.toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  return `${esc(m.date||'')} · ${m.pop|0} abitanti · titolo ${esc(Sim.RANK_NAMES[(m.lvl|0)-1]||'')}<br>salvato ${esc(when)}`;
}
function renderSaves(){
  $('svList').innerHTML=SAVE_SLOTS.map(k=>{
    const w=readSlot(k),name=k==='auto'?'Salvataggio automatico':'Posto '+k;
    const btns=(k==='auto'?'':`<button class="btn" type="button" data-sv="save" data-k="${k}"${started?'':' disabled'}>Salva</button>`)+(w?`<button class="btn" type="button" data-sv="load" data-k="${k}">Carica</button>`:'')+(w&&k!=='auto'?`<button class="btn danger" type="button" data-sv="del" data-k="${k}">Elimina</button>`:'');
    return `<div class="svC${w?'':' empty'}"><div><b>${name}</b><span class="d">${w?saveInfo(w):'Vuoto'}</span></div><div class="svB">${btns}</div></div>`;
  }).join('');
  $('svExport').disabled=!started;
  renderCloud();
}
function openSaves(v){$('saves').hidden=!v;$('saveBtn').classList.toggle('on',!!v);if(v)renderSaves();}
function saveTo(k){
  if(!started)return;
  if(readSlot(k)&&!askOk('Sovrascrivere il salvataggio nel posto '+k+'?'))return;
  if(writeSlot(k)){toast('Partita salvata nel posto '+k+'.');if(cloudUser)cloudPushManual(k,readSlot(k));}
  renderSaves();
}
function quickSave(){if(started)saveTo('1');}
function loadFrom(k){
  const w=readSlot(k);if(!w){toast('Salvataggio non trovato o rovinato.',true);renderSaves();return;}
  if(started&&!askOk('Caricare questo salvataggio? La partita in corso andrà persa se non l\'hai salvata.'))return;
  try{applySave(w);toast('Partita caricata.');}catch(e){console.error(e);toast(e.message||'Caricamento non riuscito.',true);}
}
function exportFile(){
  if(!started)return;
  try{
    const blob=new Blob([JSON.stringify(makeSave())],{type:'application/json'}),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=`borgo-vivo-annata${S.year}-giorno${S.day+1}.json`;
    document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    toast('Salvataggio esportato in un file.');
  }catch(e){console.error(e);toast('Esportazione non riuscita.',true);}
}
function importFile(){
  const inp=document.createElement('input');inp.type='file';inp.accept='.json,application/json';
  inp.addEventListener('change',()=>{
    const f=inp.files&&inp.files[0];if(!f)return;
    const rd=new FileReader();
    rd.onload=()=>{
      let w;try{w=JSON.parse(rd.result);}catch(e){toast('Il file non è un salvataggio valido.',true);return;}
      if(started&&!askOk('Caricare questo file? La partita in corso andrà persa se non l\'hai salvata.'))return;
      try{applySave(w);toast('Partita caricata dal file.');}catch(e){console.error(e);toast(e.message||'Caricamento non riuscito.',true);}
    };
    rd.onerror=()=>toast('Impossibile leggere il file.',true);
    rd.readAsText(f);
  });
  inp.click();
}
$('saveBtn').addEventListener('click',()=>openSaves($('saves').hidden));
$('svClose').addEventListener('click',()=>openSaves(false));
$('svExport').addEventListener('click',exportFile);
$('svImport').addEventListener('click',importFile);
$('svList').addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-sv]');if(!b||b.disabled)return;
  const k=b.dataset.k,a=b.dataset.sv;
  if(a==='save')saveTo(k);else if(a==='load')loadFrom(k);
  else if(a==='del'&&askOk('Eliminare il salvataggio nel posto '+k+'?')){try{localStorage.removeItem(SAVE_PFX+k);}catch(err){}renderSaves();}
});
// salvataggio automatico: ogni minuto, quando la scheda va in secondo piano e quando la pagina si chiude
// v133: con l'account, il salvataggio automatico va anche nel cloud (al massimo ogni 5 minuti, e subito quando la scheda va in secondo piano o si chiude)
function autoSave(urgent){if(started){writeSlot('auto',true);cloudAuto(!!urgent);}}
addEventListener('pagehide',()=>autoSave(true));
if(document.addEventListener)document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')autoSave(true);});

// ---------- salvataggi nel cloud (v133) ----------
// Account con link via email (Supabase, server in Irlanda, piano gratuito) e copia nel cloud dei posti 'auto', 1, 2, 3: la stessa partita da qualunque dispositivo o browser.
// La chiave pubblica è fatta per stare nella pagina: i dati sono protetti dalle regole di accesso della tabella `saves` (ognuno vede e scrive solo le proprie righe).
// Il gioco funziona uguale senza account e senza rete: il salvataggio sul dispositivo resta sempre la copia di sicurezza.
// Ogni riga ha `at_ms` (data del salvataggio): si aggiorna solo se è ancora quella che questo dispositivo ha visto per ultima; altrimenti c'è un conflitto e decide il giocatore.
// Il file salvato è lo stesso di makeSave(), compresso con gzip e messo in base64 nella colonna `data`; `meta` resta in chiaro per l'elenco.
const CLOUD_URL='https://ltswvimiiureqfcaacvz.supabase.co',CLOUD_KEY='sb_publishable_vAU2M_m0JpHKbvV_PbeyUg_2HVIWTdF',CLOUD_SITE='https://grelde.github.io/borgo-vivo/',CLOUD_EVERY=300000,CLOUD_MAX=3000000,SEEN_PFX='borgovivo.cloud.';
let cloud=null,cloudUser=null,cloudRows=null,cloudQ=Promise.resolve(),cloudLastT=-1,cloudAt=-1e9,cloudHold=false,cloudFromLink=false,cloudState='';
// v172.3: «permesso negato» dal database (42501, 401/403) non è un problema di rete: si dice in modo diverso
const cloudDenied=e=>!!e&&(e.code==='42501'||e.status===401||e.status===403||/permission denied/i.test(e.message||''));
const cloudErrMsg=(e,tail)=>cloudDenied(e)?'Il cloud ha rifiutato l\'accesso ai salvataggi (permessi del database): '+tail:'Cloud non raggiungibile: '+tail;
function cloudQueue(f){const p=cloudQ.then(f);cloudQ=p.catch(()=>{});return p;} // le operazioni di scrittura vanno una alla volta
function cloudClient(){
  if(cloud)return cloud;
  try{
    const sb=typeof supabase!=='undefined'?supabase:null;
    if(!sb||typeof sb.createClient!=='function'||typeof CompressionStream==='undefined'||typeof DecompressionStream==='undefined'||typeof Response==='undefined')return null;
    cloud=sb.createClient(CLOUD_URL,CLOUD_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  }catch(e){console.error(e);cloud=null;}
  return cloud;
}
const cloudB64={enc(u){let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s);},dec(t){const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}};
async function cloudPack(w){
  const out=await new Response(new Blob([new TextEncoder().encode(JSON.stringify(w))]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  return cloudB64.enc(new Uint8Array(out));
}
async function cloudUnpack(t){
  return JSON.parse(await new Response(new Blob([cloudB64.dec(t)]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}
// ultima versione del salvataggio cloud che QUESTO dispositivo ha scritto o scaricato (per posto e per utente)
const seenKey=k=>SEEN_PFX+(cloudUser?cloudUser.id:'x')+'.'+k;
function cloudSeen(k){try{const v=localStorage.getItem(seenKey(k));return v===null?null:+v;}catch(e){return null;}}
function cloudSetSeen(k,v){try{if(v===null)localStorage.removeItem(seenKey(k));else localStorage.setItem(seenKey(k),String(v));}catch(e){}}
function cloudDesc(m,at){const mm=m||{},d=new Date(at),when=isNaN(d)?'':d.toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});return (mm.date||'')+' · '+(mm.pop|0)+' abitanti · salvato '+when;}
async function cloudRemote(c,k){
  const r=await c.from('saves').select('slot,at_ms,fmt,meta').eq('user_id',cloudUser.id).eq('slot',k).maybeSingle();
  if(r.error)throw r.error;
  return r.data||null;
}
// Scrive il posto k nel cloud. Risultati: ok · conflict (nel cloud c'è un'altra partita; remote la descrive) · newer (nel cloud c'è un formato più recente del gioco: non si tocca) · big · off.
// force = il giocatore ha confermato di sovrascrivere la partita del cloud.
async function cloudPushSlot(k,w,force){
  const c=cloudClient();if(!c||!cloudUser)return {st:'off'};
  const row={user_id:cloudUser.id,slot:k,at_ms:w.at,ver:String(w.ver||''),fmt:((w.sim&&w.sim.fmt)|0),map_size:Math.round(((w.sim&&w.sim.n)||0)/Sim.SC),meta:w.meta||{},data:await cloudPack(w),updated_at:new Date().toISOString()};
  if(row.data.length>CLOUD_MAX)return {st:'big',kb:Math.round(row.data.length/1024)};
  const {user_id,slot,...upd}=row;
  for(let tries=0;tries<2;tries++){
    let wrote=false;
    if(force){
      const rem=await cloudRemote(c,k);
      if(rem&&(rem.fmt|0)>Sim.SAVE_FMT)return {st:'newer',remote:rem};
      if(rem){const r=await c.from('saves').update(upd).eq('user_id',user_id).eq('slot',k).eq('at_ms',rem.at_ms).select('slot');if(r.error)throw r.error;wrote=!!(r.data&&r.data.length);}
      else{const r=await c.from('saves').insert(row);if(r.error&&r.error.code!=='23505')throw r.error;wrote=!r.error;}
    }else if(cloudSeen(k)===null){
      const r=await c.from('saves').insert(row);   // 23505 = nel cloud il posto è già occupato
      if(r.error&&r.error.code!=='23505')throw r.error;
      wrote=!r.error;
    }else{
      const r=await c.from('saves').update(upd).eq('user_id',user_id).eq('slot',k).eq('at_ms',cloudSeen(k)).lte('fmt',Sim.SAVE_FMT).select('slot');
      if(r.error)throw r.error;
      wrote=!!(r.data&&r.data.length);
    }
    if(wrote){cloudSetSeen(k,w.at);return {st:'ok'};}
    const rem=await cloudRemote(c,k);
    if(!rem){cloudSetSeen(k,null);continue;}                                  // la riga non c'è più: si riprova come nuova
    if((rem.fmt|0)>Sim.SAVE_FMT)return {st:'newer',remote:rem};
    if(rem.at_ms===w.at){cloudSetSeen(k,w.at);return {st:'ok'};}              // è già la stessa partita
    if(force)continue;                                                        // qualcuno ha scritto nel frattempo: si rilegge e si riprova
    return {st:'conflict',remote:rem};
  }
  return {st:'conflict',remote:null};
}
// salvataggio automatico nel cloud: solo se la partita è andata avanti, al massimo ogni 5 minuti (urgent = scheda che si chiude o va in secondo piano)
function cloudAuto(urgent){
  if(!started||!cloudUser||cloudHold||!cloudClient())return;
  const now=performance.now();
  if(S.t===cloudLastT)return;
  if(!urgent&&now-cloudAt<CLOUD_EVERY)return;
  cloudAt=now;
  const w=makeSave(),t=S.t;
  cloudQueue(async()=>{
    const r=await cloudPushSlot('auto',w,false);
    if(r.st==='ok')cloudLastT=t;
    else if(r.st==='conflict'){cloudHold=true;toast('Nel cloud c\'è una partita diversa dal salvataggio automatico di questo dispositivo: apri 💾 Salvataggi e scegli quale tenere.',true);renderSaves();}
    else if(r.st==='newer'){cloudHold=true;toast('Nel cloud ci sono salvataggi di una versione più recente del gioco: ricarica la pagina (Ctrl+F5).',true);renderSaves();}
  }).catch(e=>console.error(e));
}
// salvataggio voluto dal giocatore (posto 1-3 o «Salva ora nel cloud»): con un conflitto mostra le due partite e chiede
async function cloudPushManual(k,w){
  if(!w||!cloudUser||!cloudClient())return;
  let r;
  try{
    r=await cloudQueue(()=>cloudPushSlot(k,w,false));
    if(r.st==='conflict'){
      const theirs=r.remote?cloudDesc(r.remote.meta,r.remote.at_ms):'(non leggibile)';
      if(!askOk('Nel cloud, nel posto '+(k==='auto'?'automatico':k)+', c\'è una partita diversa:\n'+theirs+'\n\nQuesta è la partita che stai salvando:\n'+cloudDesc(w.meta,w.at)+'\n\nSovrascrivere quella del cloud?')){toast('Il cloud non è stato toccato: la partita è salvata solo su questo dispositivo.');return;}
      r=await cloudQueue(()=>cloudPushSlot(k,w,true));
    }
  }catch(e){console.error(e);toast(cloudErrMsg(e,'la partita è salvata su questo dispositivo.'),true);return;}
  if(r.st==='ok'){toast(k==='auto'?'Partita salvata anche nel cloud.':'Partita salvata anche nel cloud (posto '+k+').');if(k==='auto'){cloudHold=false;cloudLastT=S.t;}}
  else if(r.st==='newer')toast('Nel cloud c\'è un salvataggio di una versione più recente del gioco: ricarica la pagina (Ctrl+F5) e riprova.',true);
  else if(r.st==='big')toast('Il salvataggio è troppo grande per il cloud ('+r.kb+' KB): è rimasto solo su questo dispositivo.',true);
  else if(r.st==='conflict')toast('Il salvataggio nel cloud è cambiato mentre lo scrivevi: riprova.',true);
  cloudRefresh();
}
function cloudRefresh(){
  const c=cloudClient();
  if(!c||!cloudUser){cloudRows=null;renderSaves();return Promise.resolve();}
  return cloudQueue(async()=>{
    const r=await c.from('saves').select('slot,at_ms,ver,fmt,map_size,meta').eq('user_id',cloudUser.id);
    if(r.error)console.error(r.error);
    cloudRows=r.error?null:(r.data||[]);cloudState=r.error?(cloudDenied(r.error)?'denied':'err'):'';
  }).catch(e=>{console.error(e);cloudRows=null;cloudState=cloudDenied(e)?'denied':'err';}).then(()=>renderSaves());
}
async function cloudPull(k){
  const c=cloudClient();if(!c||!cloudUser)return;
  let row;
  try{const r=await c.from('saves').select('slot,at_ms,fmt,data').eq('user_id',cloudUser.id).eq('slot',k).maybeSingle();if(r.error)throw r.error;row=r.data;}
  catch(e){console.error(e);toast(cloudErrMsg(e,'riprova tra poco.'),true);return;}
  if(!row){toast('Salvataggio non trovato nel cloud.',true);cloudRefresh();return;}
  if((row.fmt|0)>Sim.SAVE_FMT){toast('Questo salvataggio è di una versione più recente del gioco: ricarica la pagina (Ctrl+F5) e riprova.',true);return;}
  if(started&&!askOk('Caricare questo salvataggio dal cloud? La partita in corso andrà persa se non l\'hai salvata.'))return;
  let w;try{w=await cloudUnpack(row.data);}catch(e){console.error(e);toast('Il salvataggio nel cloud è rovinato.',true);return;}
  const sameMap=((w&&w.sim&&w.sim.n)||192)===Sim.N;
  try{
    applySave(w);   // controlla tutto prima di toccare la partita; se la mappa è di un'altra misura chiede di ricaricare il gioco
    if(sameMap){toast('Partita caricata dal cloud.');cloudSetSeen(k,row.at_ms);cloudLastT=S.t;if(k==='auto')cloudHold=false;}
  }catch(e){console.error(e);toast(e.message||'Caricamento non riuscito.',true);}
}
async function cloudDel(k){
  if(!cloudUser||!cloudClient()||!askOk('Eliminare dal cloud il salvataggio del posto '+(k==='auto'?'automatico':k)+'?'))return;
  try{await cloudQueue(async()=>{const r=await cloud.from('saves').delete().eq('user_id',cloudUser.id).eq('slot',k);if(r.error)throw r.error;});cloudSetSeen(k,null);toast('Eliminato dal cloud.');}
  catch(e){console.error(e);toast('Eliminazione non riuscita.',true);}
  cloudRefresh();
}
async function cloudDelAll(){
  if(!cloudUser||!cloudClient()||!askOk('Eliminare dal cloud TUTTI i tuoi salvataggi? Quelli su questo dispositivo restano. Non si può annullare.'))return;
  try{await cloudQueue(async()=>{const r=await cloud.from('saves').delete().eq('user_id',cloudUser.id);if(r.error)throw r.error;});for(const k of SAVE_SLOTS)cloudSetSeen(k,null);cloudHold=false;toast('Salvataggi del cloud eliminati.');}
  catch(e){console.error(e);toast('Eliminazione non riuscita.',true);}
  cloudRefresh();
}
async function cloudSignIn(){
  const c=cloudClient();if(!c)return;
  const em=String($('svEmail').value||'').trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){toast('Scrivi un indirizzo email valido.',true);return;}
  $('svSend').disabled=true;
  try{
    const r=await c.auth.signInWithOtp({email:em,options:{emailRedirectTo:CLOUD_SITE}});
    if(r.error)throw r.error;
    cloudState='sent:'+em;toast('Link inviato a '+em+': aprilo da questo dispositivo o da un altro.');
  }catch(e){
    console.error(e);
    toast(e&&(e.status===429||/rate/i.test(e.code||''))?'Troppe richieste di accesso: aspetta qualche minuto e riprova (il servizio gratuito invia pochissime email all\'ora).':'Invio del link non riuscito: controlla la rete e riprova.',true);
  }
  $('svSend').disabled=false;renderCloud();
}
function renderCloud(){
  const c=cloudClient(),acc=$('svAccTxt'),form=$('svAccForm'),on=$('svAccOn'),list=$('svCloudList');
  const showLogin=v=>{form.hidden=!v;$('svAccG').hidden=!v;$('svOr').hidden=!v;};
  if(!c){acc.textContent='Il cloud non è disponibile ora (sei offline o il browser è troppo vecchio). I salvataggi su questo dispositivo funzionano come sempre.';showLogin(false);on.hidden=true;list.innerHTML='';return;}
  if(!cloudUser){
    acc.innerHTML=(cloudState.startsWith('sent:')?`Ti ho scritto a <b>${esc(cloudState.slice(5))}</b>: apri il link nell'email per entrare. `:'')+'Con un account riprendi la partita da qualunque dispositivo o browser: entra con Google, oppure scrivi la tua email e ricevi un link di accesso, senza password. L\'email e le partite sono conservate su un server in Irlanda (UE) e puoi eliminarle da qui.';
    showLogin(true);on.hidden=true;list.innerHTML='';return;
  }
  acc.innerHTML='Accesso eseguito come <b>'+esc(cloudUser.email||'')+'</b>.'+(cloudHold?' <b>Attenzione:</b> il salvataggio automatico nel cloud è fermo perché lì c\'è una partita diversa: scegli sotto quale tenere (Carica dal cloud, oppure «Salva ora nel cloud» per sostituirla).':'');
  showLogin(false);on.hidden=false;$('svNow').disabled=!started;
  if(cloudRows===null){list.innerHTML='<p class="sub">'+(cloudState==='denied'?'Il cloud ha rifiutato l\'accesso ai salvataggi (permessi del database). La partita resta salvata su questo dispositivo.':cloudState==='err'?'Cloud non raggiungibile.':'Carico i salvataggi del cloud…')+'</p>';return;}
  list.innerHTML=SAVE_SLOTS.map(k=>{
    const r=cloudRows.find(x=>x&&x.slot===k),name=k==='auto'?'Cloud · automatico':'Cloud · posto '+k,newer=!!r&&(r.fmt|0)>Sim.SAVE_FMT;
    const btns=r?`<button class="btn" type="button" data-cl="load" data-k="${k}"${newer?' disabled':''}>Carica</button><button class="btn danger" type="button" data-cl="del" data-k="${k}">Elimina</button>`:'';
    return `<div class="svC${r?'':' empty'}"><div><b>${name}</b><span class="d">${r?saveInfo({meta:r.meta,at:r.at_ms})+(newer?'<br>di una versione più recente del gioco: ricarica la pagina':''):'Vuoto'}</span></div><div class="svB">${btns}</div></div>`;
  }).join('');
}
// Accesso con Google: la pagina va da Google e poi torna al gioco. Prima di partire la partita si salva nel posto automatico del dispositivo
// e si lascia un segno in sessionStorage: al ritorno, se l'accesso è riuscito e non si sta già giocando, la partita riprende da sola.
const RESUME_KEY='bv_cloud_resume';
async function cloudGoogle(){
  const c=cloudClient();if(!c)return;
  if(started){
    if(!askOk('Per entrare con Google la pagina si sposta su Google e poi torna al gioco. La partita viene salvata su questo dispositivo e riprende da sola al ritorno. Continuare?'))return;
    if(!writeSlot('auto'))return;   // senza salvataggio non si parte: la partita andrebbe persa
    try{sessionStorage.setItem(RESUME_KEY,String(readSlot('auto').at));}catch(e){}
  }
  $('svGoogle').disabled=true;
  try{
    const r=await c.auth.signInWithOAuth({provider:'google',options:{redirectTo:CLOUD_SITE}});
    if(r&&r.error)throw r.error;
  }catch(e){
    console.error(e);try{sessionStorage.removeItem(RESUME_KEY);}catch(err){}
    $('svGoogle').disabled=false;toast('Accesso con Google non riuscito: controlla la rete e riprova.',true);
  }
}
// al ritorno da Google riprende la partita salvata prima di partire (solo se è ancora quella e non si sta già giocando)
function cloudResume(){
  let at=null;try{at=sessionStorage.getItem(RESUME_KEY);sessionStorage.removeItem(RESUME_KEY);}catch(e){}
  if(at===null||started)return false;
  const w=readSlot('auto');if(!w||String(w.at)!==at)return false;
  try{applySave(w);return true;}catch(e){console.error(e);return false;}
}
function cloudInit(){
  try{
    if(typeof location!=='undefined'){
      const h=(location.hash||'')+(location.search||'');
      cloudFromLink=/access_token=|error_code=|[?&#]code=|[?&#]error=/.test(h);
      if(/error_code=otp_expired/.test(h))toast('Il link è scaduto o è già stato usato: chiedine uno nuovo dal pannello Salvataggi.',true);
      else if(/[?&#]error=/.test(h)){
        const m=h.match(/error_description=([^&]*)/);let why='';try{why=m?decodeURIComponent(m[1].replace(/\+/g,' ')):'';}catch(e){}
        toast('Accesso non riuscito'+(why?': '+why.slice(0,120):'')+'. Riprova dal pannello Salvataggi.',true);
        try{sessionStorage.removeItem(RESUME_KEY);}catch(e){}
      }
    }
  }catch(e){}
  const c=cloudClient();
  if(!c){renderCloud();return;}
  c.auth.onAuthStateChange((ev,session)=>{
    const u=(session&&session.user)||null,was=cloudUser;
    cloudUser=u;
    if(!u){cloudRows=null;cloudHold=false;}
    setTimeout(()=>{   // dentro la funzione di ascolto non si chiamano altri metodi di Supabase
      if(u&&(!was||was.id!==u.id)){
        cloudRefresh();
        if(ev==='SIGNED_IN'&&cloudFromLink){cloudFromLink=false;const back=cloudResume();openSaves(true);toast(back?'Accesso eseguito: la partita è ripresa da dove l\'avevi lasciata. Ora puoi salvare e caricare dal cloud.':'Accesso eseguito: ora puoi salvare e caricare dal cloud.');}
      }else renderSaves();
    },0);
  });
}
$('svSend').addEventListener('click',cloudSignIn);
$('svGoogle').addEventListener('click',cloudGoogle);
// nella casella dell'email i tasti non devono comandare il gioco (scorciatoie, telecamera)
for(const t of ['keydown','keyup'])$('svEmail').addEventListener(t,e=>{e.stopPropagation();if(t==='keydown'&&e.key==='Enter')cloudSignIn();});
$('svOut').addEventListener('click',()=>{const c=cloudClient();if(c)c.auth.signOut().catch(e=>console.error(e));});
$('svNow').addEventListener('click',()=>{if(started)cloudPushManual('auto',makeSave());});
$('svWipe').addEventListener('click',cloudDelAll);
$('svCloudList').addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-cl]');if(!b||b.disabled)return;
  if(b.dataset.cl==='load')cloudPull(b.dataset.k);else if(b.dataset.cl==='del')cloudDel(b.dataset.k);
});
if(document.readyState==='complete')cloudInit();else addEventListener('load',cloudInit);
let sIdx=0,curDiff='normale';
// v80: dimensione della mappa a scelta (grande 128×128, normale 64×64): le griglie hanno la misura fissa, quindi si salva la scelta e si ricarica la pagina
function setMapSize(mt){try{localStorage.setItem('bv_mt',String(mt));sessionStorage.setItem('bv_menu','1');}catch(e){toast('Il browser non permette di salvare la scelta: la mappa non cambia.',true);return;}location.reload();}
try{if(sessionStorage.getItem('bv_menu')==='1'){sessionStorage.removeItem('bv_menu');sIdx=Math.max(0,STORY.findIndex(x=>x.choice));}}catch(e){}
function showStory(){
  const sc=STORY[sIdx];$('sTitle').textContent=sc.t;$('sText').textContent=sc.x;$('sBtns').innerHTML='';
  if(sc.choice){
    // v47: livello di difficoltà (decide quanto in fretta si logorano gli edifici)
    const dw=document.createElement('div');dw.style.cssText='width:100%;margin-bottom:8px';
    const dd=document.createElement('p');dd.style.cssText='margin:6px 0;font-size:14px';
    const dbs=[];
    const showD=()=>{dbs.forEach(([k,bt])=>bt.classList.toggle('on',k===curDiff));dd.textContent='Manutenzione degli edifici — '+Sim.DIFFS[curDiff].d;};
    for(const k of ['facile','normale','difficile']){const bt=document.createElement('button');bt.className='btn';bt.type='button';bt.textContent=Sim.DIFFS[k].n;bt.addEventListener('click',()=>{curDiff=k;showD();});dbs.push([k,bt]);dw.appendChild(bt);dw.appendChild(document.createTextNode(' '));}
    dw.appendChild(dd);$('sBtns').appendChild(dw);showD();
    // v49: i cittadini possono suggerire cosa fare (sempre, non solo all'inizio); si può cambiare in partita con il tasto 💬
    const aw=document.createElement('div');aw.style.cssText='width:100%;margin-bottom:8px';
    const ad=document.createElement('p');ad.style.cssText='margin:6px 0;font-size:14px';
    const abs=[];
    const showA=()=>{abs.forEach(([k,bt])=>bt.classList.toggle('on',k===adviceOn));ad.textContent=adviceOn?'I cittadini ti suggeriscono cosa fare a ogni passo, per tutta la partita.':'Nessun suggerimento: i cittadini parlano solo di guerra e predoni. Restano visibili i requisiti del Re.';};
    for(const [k,l] of [[true,'Consigli dei cittadini: sì'],[false,'No, decido io']]){const bt=document.createElement('button');bt.className='btn';bt.type='button';bt.textContent=l;bt.addEventListener('click',()=>{setAdvice(k);showA();});abs.push([k,bt]);aw.appendChild(bt);}
    aw.appendChild(ad);$('sBtns').appendChild(aw);showA();
    // v80: grandezza della mappa
    const zw=document.createElement('div');zw.style.cssText='width:100%;margin-bottom:8px';
    const zd=document.createElement('p');zd.style.cssText='margin:6px 0;font-size:14px';
    zd.textContent=Sim.MT>64?'Mappa grande: 128×128 tile, molto spazio per crescere (più pesante per il telefono).':'Mappa normale: 64×64 tile, più raccolta e leggera.';
    for(const [mt,l] of [[128,'Mappa grande'],[64,'Mappa normale']]){const bt=document.createElement('button');bt.className='btn'+(Sim.MT===mt?' on':'');bt.type='button';bt.textContent=l;bt.addEventListener('click',()=>{if(Sim.MT!==mt)setMapSize(mt);});zw.appendChild(bt);zw.appendChild(document.createTextNode(' '));}
    zw.appendChild(zd);$('sBtns').appendChild(zw);
    for(const [m,l,sea] of[['lake','Il lago',0],['river','Il fiume',0],['lake','Mare e lago',1],['river','Mare e fiume',1]]){const b=document.createElement('button');b.className='btn';b.type='button';b.textContent=l;b.addEventListener('click',()=>begin(m,sea));$('sBtns').appendChild(b);}
  }else{
    const mk=(txt,fn)=>{const b=document.createElement('button');b.className='btn';b.type='button';b.textContent=txt;b.addEventListener('click',fn);$('sBtns').appendChild(b);};
    mk(sIdx===0?'Inizia':'Avanti',()=>{Music.start();sIdx++;showStory();});
    if(sIdx===0){
      const best=newestSave();
      if(best)mk('Continua la partita',()=>{try{applySave(best);}catch(e){console.error(e);toast(e.message||'Caricamento non riuscito.',true);}});
      mk('Salvataggi',()=>openSaves(true));
    }
  }
}
function begin(mode,sea){
  if(readSlot('auto')&&!askOk('Esiste già un salvataggio automatico: una nuova partita lo sostituirà entro un minuto (i posti 1-3 non cambiano). Iniziare comunque?'))return;
  Music.start();$('story').hidden=true;lastAuto=performance.now();
  // v42: ogni partita ha una mappa nuova; con ?seme=1234 nell'indirizzo si rivede una mappa già giocata
  let sd=0;try{if(typeof location!=='undefined'){const q=new URLSearchParams(location.search).get('seme');if(q&&/^\d{1,9}$/.test(q))sd=+q;}}catch(e){}
  if(!sd)sd=1+((Math.random()*999999999)|0);
  Sim.init(sd,mode,curDiff,{story:true,aquifers:true,sea:!!sea});started=true;setTimeout(()=>toast('Valle n. '+sd+'. Per rivederla: aggiungi ?seme='+sd+' all\'indirizzo'+(sea?' (e scegli di nuovo il mare)':'')+'.'),1500);if(COARSE)setTimeout(()=>toast('Un dito: sposta la mappa. Due dita: pizzica per zoomare, ruota per girare. Scegli una categoria e uno strumento in basso.'),7000);
  if(treesDirty)rebuildTrees();if(rocksDirty)rebuildRocks();if(sapsDirty)rebuildSaps();groundDirty=true;
  palKey='';refreshPalette();showLevel();openEnvoy(INTRO);
}
showStory();
if(LITE)applyLite();
if(CRASHED){const best=newestSave();if(best){try{applySave(best);setTimeout(()=>toast('Il browser ha ricaricato la pagina da solo: ho ripreso dall\'ultimo salvataggio automatico.'+(crashN>=2?' Ho acceso la grafica leggera (⚙ Opzioni).':''),true),700);}catch(e){console.error(e);}}}
let last=performance.now(),clock=0;
// v208: pannello prestazioni (Maiusc+P, oppure ?perf nell'indirizzo; toccandolo copia i numeri). Misura dove va il tempo di ogni fotogramma:
// simulazione, aggiornamento della scena (modelli, abitanti), invio al disegno (CPU), e quanto dura davvero il fotogramma. Se il fotogramma dura molto
// più della somma, il limite è la scheda grafica (GPU), non il codice. Serve solo a misurare: spento non costa nulla.
const PF={on:false,t:0,n:0,fr:[],sim:0,simMax:0,steps:0,scn:0,scnMax:0,rnd:0,rndMax:0,long:0,worst:0,txt:''};
try{if(/(^|[?&#])perf(=|&|$)/.test((location.search||'')+(location.hash||'')))PF.on=true;}catch(e){}
const pfNow=()=>performance.now();
function pfToggle(){PF.on=!PF.on;$('perf').hidden=!PF.on;if(PF.on){PF.t=pfNow();PF.fr=[];PF.n=0;}}
function pfReport(now){
  const el=$('perf');el.hidden=false;
  const fr=PF.fr.slice().sort((a,b)=>a-b),n=fr.length||1,avg=fr.reduce((a,b)=>a+b,0)/n,p95=fr[Math.floor(n*0.95)]||0,mx=fr[n-1]||0;
  const ri=renderer.info,rr=ri.render,m=ri.memory,ws=PF.n||1;
  const sim=PF.sim/ws,scn=PF.scn/ws,rnd=PF.rnd/ws,cpu=sim+scn+rnd;
  let verdict;
  if(avg<=17.5)verdict='Fluido (60 fps): niente da correggere.';
  else if(cpu>avg*0.7)verdict=sim>=scn&&sim>=rnd?'Limite: SIMULAZIONE (CPU).':scn>=rnd?'Limite: AGGIORNAMENTO SCENA (CPU, abitanti/modelli).':'Limite: INVIO AL DISEGNO (CPU, troppe chiamate di disegno).';
  else verdict='Limite: SCHEDA GRAFICA (GPU): il codice è veloce ma il disegno no (ombre, pixel, poligoni).';
  PF.txt=['PRESTAZIONI v208  '+'  '+Math.round(window.innerWidth*renderer.getPixelRatio())+'×'+Math.round(window.innerHeight*renderer.getPixelRatio())+'  PR '+renderer.getPixelRatio().toFixed(2)+'  ombre ogni '+SH_EVERY,
    'fotogramma  medio '+avg.toFixed(1)+' ms ('+(1000/avg).toFixed(0)+' fps)  p95 '+p95.toFixed(1)+'  peggiore '+mx.toFixed(1)+'  >33ms: '+PF.long,
    'CPU  sim '+sim.toFixed(1)+' (picco '+PF.simMax.toFixed(1)+', '+(PF.steps/ws).toFixed(1)+' passi)  scena '+scn.toFixed(1)+' (picco '+PF.scnMax.toFixed(1)+')  disegno '+rnd.toFixed(1)+' (picco '+PF.rndMax.toFixed(1)+')',
    'chiamate di disegno '+rr.calls+'  triangoli '+(rr.triangles/1000).toFixed(0)+'k  geometrie '+m.geometries+'  texture '+m.textures,
    'abitanti '+Sim.villagers().length+'  edifici '+Sim.buildings().size+'  modelli '+ents.size+'  velocità '+speed+'×',
    verdict].join('\n');
  el.textContent=PF.txt;
  PF.t=now;PF.n=0;PF.fr=[];PF.sim=PF.simMax=PF.steps=PF.scn=PF.scnMax=PF.rnd=PF.rndMax=PF.long=0;
}
try{addEventListener('keydown',ev=>{if(ev.key==='P'&&ev.shiftKey&&!/INPUT|TEXTAREA/.test((ev.target&&ev.target.tagName)||''))pfToggle();});
  const pe=$('perf');if(pe)pe.addEventListener('click',()=>{try{navigator.clipboard.writeText(PF.txt);pe.style.outline='2px solid #8f8';setTimeout(()=>{pe.style.outline='';},600);}catch(e){}});
  if(PF.on)$('perf').hidden=false;}catch(e){}
function frame(now){requestAnimationFrame(frame);try{frame2(now);}catch(e){console.error(e);}}
function frame2(now){
  const raw=now-last;const dt=Math.min(0.1,raw/1000);last=now;clock+=dt;
  if(raw<250){perfEma+=(raw-perfEma)*0.05;if(perfEma>30){if(++perfSlow>=90){perfSlow=0;if(PR>1.01){PR=Math.max(1,PR-0.25);renderer.setPixelRatio(PR);resize();}else if(SH_EVERY<6)SH_EVERY=6;perfEma=22;}}else perfSlow=0;}
  const pf0=PF.on?pfNow():0;let pfS=0;
  if(started&&speed>0){let rem=dt*speed;while(rem>0){const d=Math.min(0.05,rem);Sim.step(d);rem-=d;pfS++;}}
  const pf1=PF.on?pfNow():0;
  if(started&&now-lastAuto>(COARSE?20000:60000)){lastAuto=now;autoSave(false);}
  updateCam(dt);
  if(treesDirty)rebuildTrees();if(rocksDirty)rebuildRocks();if(sapsDirty)rebuildSaps();
  syncSpoils();
  if(groundDirty&&now-lastGround>350){drawGround();groundDirty=false;lastGround=now;}
  envFrame(now);cenAnim();
  actTick();
  for(const e of ents.values()){
    const b=e.b,ud=e.body.userData;
    if(e.sheep)animSheep(e,dt);
    if(b.type==='plaza'||b.type==='keep')animFest(e);
    if(b.type==='granary'||b.type==='store')animYard(e,dt);
    if(e.an)animTick(e,dt);
    if(ud&&ud.sails)ud.sails.rotation.z-=dt*0.7;
    if(ud&&ud.gv){const n=Math.min(ud.gv.length,S.buried|0);if(ud.shown!==n){ud.shown=n;ud.gv.forEach((m,i)=>{m.visible=i<n;});}}
    if(ud&&ud.logs){ud.logs.scale.y=0.15+0.85*Math.min(1,S.stock.wood/Math.min(capNow,160));ud.stones.scale.y=0.2+0.8*Math.min(1,S.stock.stone/Math.min(capStoneNow,160));}
    if(b.state==='site'){const sc2=b.cost||Sim.costOf(b.type),tot=Sim.MATS.reduce((a,k)=>a+(sc2[k]||0),0),fr=Sim.MATS.reduce((a,k)=>a+(b.got[k]|0),0)/Math.max(1,tot);e.body.scale.y=0.1+0.9*(fr*0.25+b.prog*0.75);}
    else if(e.pop>0){e.pop-=dt;e.body.scale.y=1+Math.sin(Math.max(0,e.pop)/0.4*Math.PI)*0.08;if(e.pop<=0)e.body.scale.y=1;}
  }
  const homeIn=new Map();for(const v of Sim.villagers()){if(v.home&&(v.inside||hiddenIn(v))){const hb=Sim.buildings().get(v.home);if(hb&&hb.type==='house')homeIn.set(v.home,(homeIn.get(v.home)||0)+1);}}
  for(const e of ents.values()){const b=e.b;if(b.type!=='house'||b.state!=='done')continue;smokeTick(e,dt,homeIn.get(b.id)>0);}
  for(const v of Sim.villagers().concat(Sim.guests())){
    const m=vms.get(v.id);if(!m)continue;
    // v202: andatura libera. Chi cammina si sposta di lato rispetto alla direzione (corsia propria + lieve ondeggiare), così non marciano tutti sul centro delle celle.
    // Ferma o al lavoro lo scarto rientra a zero: ingressi e postazioni restano al loro posto. Solo grafica.
    const latT=v.moving&&!v.guest?((Sim.hash(v.id|0,61)-.5)*.34+Math.sin(clock*1.3+(v.id|0))*.04):0;
    m.lat=(m.lat||0)+(latT-(m.lat||0))*Math.min(1,dt*5);
    const fa0=v.fa||0,lx=Math.cos(fa0)*m.lat,lz=-Math.sin(fa0)*m.lat;
    m.gp.visible=!v.inside&&!hiddenIn(v);m.gp.position.set(v.x+lx,v.moving?Math.abs(Math.sin(clock*11+v.id))*0.07:0,v.z+lz);m.gp.rotation.y=v.fa;
    if(!v.guest&&!v.mil)workScene(v,m,dt);
    if(v.age!==undefined&&!v.guest){const k=0.8*(0.62+0.38*Math.min(1,v.age/14));if(m.k!==k){m.k=k;m.gp.scale.setScalar(k);}}
    if(v.mil&&m.hpb)m.hpb.scale.x=.55*Math.max(.03,v.hp/v.mhp);
    if(!v.guest){const ill=!!v.ill;if(m.ill!==ill){m.ill=ill;m.body.material=ill?MAT.sick:m.mat;}}
    const lk=loadKind(v,isWhWorker(v)),lq=lk&&lk.startsWith('cart')?loadQty(v):0,lkey=lk?lk+':'+(lk==='box'||lk==='plank'?v.carry:lq):'';
    if(lkey!==m.lk){m.lk=lkey;m.carry=v.carry||null;applyLoad(m,v,lk,lq);}
    if(m.rig&&m.rig.cart.visible&&v.moving){const a=dt*7.5;for(const w of m.rig.wheels)w.rotation.x+=a;}
  }
  for(let i=shots.length-1;i>=0;i--){const sh=shots[i];sh.t-=dt;if(sh.t<=0){scene.remove(sh.ln);if(sh.ln.geometry&&sh.ln.geometry.dispose)sh.ln.geometry.dispose();shots.splice(i,1);}}
  ghost.visible=false;ghost2.visible=false;arrow.visible=false;
  if(hover&&(!drag||drag.m==='place')){
    if(BT[tool]){const a=anchor(tool,hover),ok=!Sim.canPlace(tool,a.x,a.y,rot)&&Sim.afford(tool),[gw,gh]=Sim.dimsOf(BT[tool],rot);setGhost(a.x,a.y,gw,gh,ok,1.2);showArrow(tool,a.x,a.y,rot,ok);}
    else if(isDist(tool)||tool==='road')setGhost(hover.cx,hover.cy,1,1,true,0.2,isDist(tool)?TOOL[tool].col:0xcfc5ae);
    else if(tool==='demolish')setGhost(hover.cx,hover.cy,1,1,false,0.3);
    else if(tool==='dowse'){const R=Sim.AQ_FIND_R;setGhost(hover.cx-R,hover.cy-R,2*R+1,2*R+1,true,0.1,0x4f9bff);}
  }
  if(drag&&drag.m==='wall'){
    const ps=wallPieces(drag.a,drag.b),ti=ps.findIndex(p=>p.t==='cornertower'),grp=[ti<0?ps:ps.slice(0,ti+1),ti<0?[]:ps.slice(ti+1)];
    grp.forEach((g,gi)=>{if(!g.length)return;let X0=1e9,Y0=1e9,X1=-1,Y1=-1,all=true;
      for(const p of g){const [gw,gh]=Sim.dimsOf(BT[p.t],p.r);X0=Math.min(X0,p.x);Y0=Math.min(Y0,p.y);X1=Math.max(X1,p.x+gw);Y1=Math.max(Y1,p.y+gh);if(Sim.canPlace(p.t,p.x,p.y,p.r))all=false;}
      (gi?setGhost2:setGhost)(X0,Y0,X1-X0,Y1-Y0,all&&Sim.afford('curtain'),1.6);});
  }
  if(drag&&isDist(drag.m)){
    const x0=Math.min(drag.a.cx,drag.b.cx),y0=Math.min(drag.a.cy,drag.b.cy),x1=Math.max(drag.a.cx,drag.b.cx),y1=Math.max(drag.a.cy,drag.b.cy);
    setGhost(x0,y0,x1-x0+1,y1-y0+1,true,0.25,TOOL[drag.m].col);
    if(drag.m==='d2'){const k=x0+','+y0+','+x1+','+y1;if(k!==advKey){advKey=k;$('hint').textContent=advText(Sim.fieldAdvice(x0,y0,x1,y1));}}
  }
  {const zb=sel&&Sim.buildings().get(sel);if(zb&&Sim.ZONED[zb.type]&&zb.state==='done'){const zc=zb.zone?zb.zone.c:zb.cell,zr=(zb.zone?zb.zone.r:(zb.type==='forester'?72:39))*CS,zx=Sim.cx2w(zc%N),zz=Sim.cy2w((zc/N)|0);zoneRing.visible=true;zoneRing.position.set(zx,.14,zz);zoneRing.scale.set(zr,zr,1);zoneDot.visible=!!zb.zone;zoneDot.position.set(zx,.6,zz);}else{zoneRing.visible=false;zoneDot.visible=false;}}
  hudT+=dt;if(hudT>0.3){hudT=0;if(started)updateHUD();}
  DAYC.setHex(SKYS[S.season]);outer.material.color.setHex(OUTS[S.season]);
  snow.visible=S.season===3;
  if(snow.visible){const pa=snowG.attributes.position.array;for(let i=0;i<SNOWN;i++){pa[i*3+1]-=dt*(5+(i%5));pa[i*3]+=Math.sin(clock+i)*dt*0.6;if(pa[i*3+1]<0)pa[i*3+1]=55;}snowG.attributes.position.needsUpdate=true;snow.position.set(cam.x,0,cam.z);}
  {const f=((S.t+6)%Sim.DAY)/Sim.DAY;const T=Sim.TL;let Lh;if(f<T.nAm)Lh=0;else if(f<T.dawn)Lh=(f-T.nAm)/(T.dawn-T.nAm);else if(f<T.eve)Lh=1;else if(f<T.nPm)Lh=1-(f-T.eve)/(T.nPm-T.eve);else Lh=0;
   hemi.intensity=0.32+0.53*Lh;sun.intensity=0.08+0.77*Lh;skyC.copy(NIGHT).lerp(DAYC,Lh);scene.background.copy(skyC);scene.fog.color.copy(skyC);}
  if(shN++%SH_EVERY===0)renderer.shadowMap.needsUpdate=true;
  const pf2=PF.on?pfNow():0;
  renderer.render(scene,camera);
  if(PF.on){const pf3=pfNow(),ds=pf1-pf0,dc=pf2-pf1,dr=pf3-pf2;PF.n++;PF.sim+=ds;PF.steps+=pfS;PF.scn+=dc;PF.rnd+=dr;PF.simMax=Math.max(PF.simMax,ds);PF.scnMax=Math.max(PF.scnMax,dc);PF.rndMax=Math.max(PF.rndMax,dr);if(raw<1000){PF.fr.push(raw);if(raw>33)PF.long++;}if(now-PF.t>1500)pfReport(now);}
}
requestAnimationFrame(frame);
})();
